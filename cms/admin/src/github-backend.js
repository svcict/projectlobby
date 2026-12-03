// GitHub-only mode: the editing app talks to GitHub straight from the editor's browser with the
// editor's own personal access token. Same checks and same single commit per save as the
// Cloudflare service, because it runs the same code (core/cms-core.mjs).
import { Repo } from '../../core/github.mjs';
import * as core from '../../core/cms-core.mjs';

const API = 'https://api.github.com';
const shape = (e) => { if (e && e.badToken) e.expired = true; if (e && e.extra && !e.data) e.data = e.extra; return e; };

export function githubApi(token, { repo, branch = 'main', fetchImpl = (...a) => fetch(...a), siteUrl = '' } = {}) {
  const r = new Repo({ GITHUB_REPO: repo, GITHUB_TOKEN: token, GITHUB_BRANCH: branch }, fetchImpl);
  let who = null;
  const run = async (fn) => { try { return await fn(); } catch (e) { throw shape(e); } };
  const get = async (path) => {
    const res = await fetchImpl(`${API}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    if (res.status === 401) throw Object.assign(new Error('GitHub did not accept that token. Check that it was copied whole and has not expired.'), { badToken: true, status: 401 });
    if (!res.ok) throw Object.assign(new Error(res.status === 404 ? 'That token cannot see the website repository. Make sure it was created for it.' : `GitHub said ${res.status}.`), { status: res.status });
    return res.json();
  };
  return {
    me: () => run(async () => {
      const [user, repoInfo] = await Promise.all([get('/user'), get(`/repos/${repo}`)]);
      const perms = repoInfo.permissions || {};
      if (!perms.push) throw Object.assign(new Error('This GitHub account is not allowed to save to the website. Ask an owner to give it write access.'), { status: 403 });
      who = { name: user.login, role: perms.admin ? 'admin' : 'editor' };
      return { email: user.login, role: who.role, siteUrl };
    }),
    content: () => run(() => core.loadContent(r)),
    save: (body) => run(() => core.saveContent(r, body, who)),
    upload: (filename, base64) => run(() => core.uploadPhoto(r, { filename, base64 }, who)),
    history: () => run(() => core.getHistory(r)),
    restore: (sha) => run(() => core.restoreVersion(r, sha, who))
  };
}
