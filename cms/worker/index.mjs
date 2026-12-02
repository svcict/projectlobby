// The lobby CMS service: serves the editing app and a small API.
//   GET  /api/me        who is signed in
//   GET  /api/content   the content, the latest commit, and the photos already on the site
//   PUT  /api/content   check the content, then save it to GitHub in one commit
//   POST /api/upload    add a photo (png, jpg or webp)
//   GET  /api/history   recent content changes
//   POST /api/restore   (admins) put an earlier version back, as a new change
// Everything else is the editing app (static files, via the ASSETS binding).
import { identify } from './auth.mjs';
import { Repo } from './github.mjs';
import { validateContent } from '../../shared/content-schema.mjs';
import { renderCopyJs, renderProgramsJs } from '../../shared/render-content.mjs';

const MAX_BODY = 6 * 1024 * 1024;        // a 4 MB photo is about 5.4 MB as base64
const MAX_PHOTO = 4 * 1024 * 1024;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const bad = (status, message, extra = {}) => Object.assign(new Error(message), { status, extra });

const isImageAsset = (p) => /^assets\/.+\.(jpe?g|png|webp|svg|ico)$/i.test(p);
const pretty = (v) => JSON.stringify(v, null, 2) + '\n';

// The four files that make up the content.
function contentFiles(copy, programs) {
  return [
    { path: 'data/copy.json', text: pretty(copy) },
    { path: 'data/programs.json', text: pretty(programs) },
    { path: 'copy.js', text: renderCopyJs(copy) },
    { path: 'programs.js', text: renderProgramsJs(programs) }
  ];
}
const authorFor = (email) => ({ name: `${email.split('@')[0]} (CMS)`, email: 'cms-noreply@users.noreply.github.com' });   // no staff email in the public history

async function readContent(repo, head) {
  const entries = await repo.tree(head.tree);
  const [copy, programs] = await Promise.all(['data/copy.json', 'data/programs.json'].map((p) => repo.fileAt(entries, p)));
  if (!copy || !programs) throw bad(500, 'The content files are missing from the repository.');
  return { entries, copy: JSON.parse(copy.text), programs: JSON.parse(programs.text), blobs: { 'data/copy.json': copy.sha, 'data/programs.json': programs.sha } };
}

// Save checked content as one commit. Returns { commit } or { unchanged: true }.
async function saveContent(repo, head, entries, copy, programs, message, email) {
  const { errors, warnings } = validateContent({ copy, programs }, { fileExists: (p) => entries.some((e) => e.path === p && e.type === 'blob') });
  if (errors.length) throw bad(422, 'The content has problems that must be fixed first.', { errors, warnings });
  const changed = [];
  for (const f of contentFiles(copy, programs)) {
    const now = await repo.fileAt(entries, f.path);
    if (!now || now.text !== f.text) changed.push(f);
  }
  if (!changed.length) return { unchanged: true, warnings };
  const commit = await repo.commit(changed, message, authorFor(email), head);
  return { commit, warnings };
}

async function handleApi(request, url, env, fetchImpl) {
  const method = request.method;
  if (method !== 'GET') {   // a form on another site cannot set this header or send this origin
    if (request.headers.get('X-CMS') !== '1') throw bad(403, 'Missing X-CMS header.');
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) throw bad(403, 'Wrong origin.');
  }
  const who = await identify(request, env, fetchImpl);
  const route = `${method} ${url.pathname}`;

  if (route === 'GET /api/me') return json(200, { email: who.email, role: who.role, siteUrl: env.SITE_URL || '' });

  const repo = new Repo(env, fetchImpl);
  let body = null;
  if (method !== 'GET') {
    const raw = await request.text();
    if (raw.length > MAX_BODY) throw bad(413, 'That is too large.');
    try { body = raw ? JSON.parse(raw) : {}; } catch { throw bad(400, 'The request is not valid JSON.'); }
  }

  if (route === 'GET /api/content') {
    const head = await repo.head();
    const c = await readContent(repo, head);
    return json(200, { commit: head.commit, copy: c.copy, programs: c.programs, assets: c.entries.filter((e) => e.type === 'blob' && isImageAsset(e.path)).map((e) => e.path).sort() });
  }

  if (route === 'PUT /api/content') {
    if (!body || typeof body.copy !== 'object' || typeof body.programs !== 'object') throw bad(400, 'Send { copy, programs, base }.');
    const head = await repo.head();
    const now = await readContent(repo, head);
    if (body.base && body.base !== head.commit) {
      // Someone saved since this editor loaded: refuse only if they changed the content itself.
      const base = await repo.call('GET', `/git/commits/${encodeURIComponent(body.base)}`);
      const baseEntries = await repo.tree(base.tree.sha);
      for (const p of ['data/copy.json', 'data/programs.json']) {
        const was = baseEntries.find((e) => e.path === p);
        if (!was || was.sha !== now.blobs[p]) throw bad(409, 'Someone else saved changes while you were editing. Reload to see them, then make your edit again.', { latest: head.commit });
      }
    }
    const note = String(body.note || 'edit').replace(/[\r\n]+/g, ' ').slice(0, 120);
    const out = await saveContent(repo, head, now.entries, body.copy, body.programs, `Content: ${note} (edited in the CMS by ${who.email.split('@')[0]})`, who.email);
    return json(200, out);
  }

  if (route === 'POST /api/upload') {
    const name = String(body.filename || 'photo').toLowerCase();
    let bytes;
    try { bytes = Uint8Array.from(atob(String(body.base64 || '')), (c) => c.charCodeAt(0)); } catch { throw bad(400, 'The photo could not be read.'); }
    if (!bytes.length || bytes.length > MAX_PHOTO) throw bad(413, 'Photos can be up to 4 MB.');
    const is = (...sig) => sig.every((b, i) => b == null || bytes[i] === b);
    let ext = null;
    if (is(0x89, 0x50, 0x4e, 0x47)) ext = 'png';
    else if (is(0xff, 0xd8, 0xff)) ext = 'jpg';
    else if (is(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) ext = 'webp';
    if (!ext) throw bad(415, 'Only png, jpg or webp photos can be added.');
    const slug = name.replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'photo';
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, '0')).join('');
    const path = `assets/uploads/${stamp}-${slug}-${rand}.${ext}`;
    const head = await repo.head();
    await repo.commit([{ path, base64: String(body.base64) }], `Photo: add ${path} (uploaded in the CMS by ${who.email.split('@')[0]})`, authorFor(who.email), head);
    return json(200, { path });
  }

  if (route === 'GET /api/history') return json(200, { commits: await repo.history('data', 30) });

  if (route === 'POST /api/restore') {
    if (who.role !== 'admin') throw bad(403, 'Only an administrator can restore an earlier version.');
    const sha = String(body.sha || '');
    if (!/^[0-9a-f]{40}$/.test(sha)) throw bad(400, 'Bad version.');
    const old = await repo.call('GET', `/git/commits/${sha}`);
    const oldEntries = await repo.tree(old.tree.sha);
    const [copy, programs] = await Promise.all(['data/copy.json', 'data/programs.json'].map((p) => repo.fileAt(oldEntries, p)));
    if (!copy || !programs) throw bad(404, 'That version has no content files.');
    const head = await repo.head();
    const now = await readContent(repo, head);
    const out = await saveContent(repo, head, now.entries, JSON.parse(copy.text), JSON.parse(programs.text), `Content: restore the version from ${sha.slice(0, 7)} (CMS, ${who.email.split('@')[0]})`, who.email);
    return json(200, out);
  }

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
