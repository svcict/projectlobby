// The lobby CMS service: serves the editing app and a small API.
//   GET  /api/me        who is signed in
//   GET  /api/content   the content, the latest commit, and the photos already on the site
//   PUT  /api/content   check the content, then save it to GitHub in one commit
//   POST /api/upload    add a photo (png, jpg or webp)
//   GET  /api/history   recent content changes
//   POST /api/restore   (admins) put an earlier version back, as a new change
// Everything else is the editing app (static files, via the ASSETS binding). The work itself is
// in core/cms-core.mjs, which the GitHub-only mode of the editing app uses too.
import { identify } from './auth.mjs';
import { Repo } from '../core/github.mjs';
import { bad, loadContent, saveContent, uploadPhoto, getHistory, restoreVersion } from '../core/cms-core.mjs';

const MAX_BODY = 6 * 1024 * 1024;        // a 4 MB photo is about 5.4 MB as base64
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function handleApi(request, url, env, fetchImpl) {
  const method = request.method;
  if (method !== 'GET') {   // a form on another site cannot set this header or send this origin
    if (request.headers.get('X-CMS') !== '1') throw bad(403, 'Missing X-CMS header.');
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) throw bad(403, 'Wrong origin.');
  }
  const ident = await identify(request, env, fetchImpl);
  const who = { name: ident.email.split('@')[0], role: ident.role };   // no staff email in the public history
  const route = `${method} ${url.pathname}`;

  if (route === 'GET /api/me') return json(200, { email: ident.email, role: ident.role, siteUrl: env.SITE_URL || '' });

  const repo = new Repo(env, fetchImpl);
  let body = null;
  if (method !== 'GET') {
    const raw = await request.text();
    if (raw.length > MAX_BODY) throw bad(413, 'That is too large.');
    try { body = raw ? JSON.parse(raw) : {}; } catch { throw bad(400, 'The request is not valid JSON.'); }
  }
  if (route === 'GET /api/content') return json(200, await loadContent(repo));
  if (route === 'PUT /api/content') return json(200, await saveContent(repo, body, who));
  if (route === 'POST /api/upload') return json(200, await uploadPhoto(repo, body, who));
  if (route === 'GET /api/history') return json(200, await getHistory(repo));
  if (route === 'POST /api/restore') return json(200, await restoreVersion(repo, body.sha, who));
  throw bad(404, 'Not found.');
}

export default {
  async fetch(request, env, ctx, fetchImpl = fetch) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    try { return await handleApi(request, url, env, fetchImpl); }
    catch (e) {
      const status = e.status || 500;
      if (status >= 500 && status !== 503) console.error('cms error', e && e.stack || e);
      return json(status, { error: status >= 500 && status !== 503 && status !== 502 ? 'Something went wrong. Nothing was saved.' : e.message, ...(e.extra || {}) });
    }
  }
};
