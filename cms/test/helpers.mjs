// Test doubles: an in-memory GitHub (just the Git Data API calls the CMS uses) and
// Cloudflare Access tokens signed with a throwaway key.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sha1 = (s) => createHash('sha1').update(s).digest('hex');
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

export function fakeGithub({ extraFiles = {} } = {}) {
  const blobs = new Map(), trees = new Map(), commits = new Map();
  const addBlob = (base64) => { const sha = sha1('blob' + base64); blobs.set(sha, base64); return sha; };
  // Every photo the real site has (contents don't matter here), so real content validates.
  const assetFiles = {};
  const walk = (dir) => { for (const n of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const rel = `${dir}/${n.name}`; if (n.isDirectory()) walk(rel); else assetFiles[rel] = 'x'; } };
  walk('assets');
  const files = {
    ...assetFiles,
    'data/copy.json': fs.readFileSync(path.join(root, 'data/copy.json'), 'utf8'),
    'data/programs.json': fs.readFileSync(path.join(root, 'data/programs.json'), 'utf8'),
    'copy.js': fs.readFileSync(path.join(root, 'copy.js'), 'utf8'),
    'programs.js': fs.readFileSync(path.join(root, 'programs.js'), 'utf8'),
    'data/impact.json': fs.readFileSync(path.join(root, 'data/impact.json'), 'utf8'),
    'impact.js': fs.readFileSync(path.join(root, 'impact.js'), 'utf8'),
    ...extraFiles
  };
  const entries = Object.entries(files).map(([p, text]) => ({ path: p, type: 'blob', mode: '100644', sha: addBlob(b64(text)) }));
  const addTree = (list) => { const sha = sha1('tree' + JSON.stringify(list)); trees.set(sha, list); return sha; };
  const addCommit = (c) => { const sha = sha1('commit' + JSON.stringify(c) + commits.size); commits.set(sha, { ...c, sha }); return sha; };
  const first = addCommit({ tree: addTree(entries), parents: [], message: 'Initial', author: { name: 'dev', date: '2026-01-01T00:00:00Z' } });
  const state = { head: first, calls: [], login: 'alice', perms: { push: true, admin: false }, rejectToken: false };

  const handler = async (url, init = {}) => {
    const u = new URL(url);
    const method = (init.method || 'GET').toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    state.calls.push(`${method} ${u.pathname}`);
    const reply = (status, data) => ({ ok: status < 400, status, json: async () => data });
    if (state.rejectToken) return reply(401, { message: 'Bad credentials' });
    if (u.pathname === '/user') return reply(200, { login: state.login });
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return reply(200, { permissions: state.perms });
    const m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)$/);
    if (!m) return reply(404, { message: 'Not Found' });
    const p = m[1];
    if (!init.headers || !String(init.headers.Authorization || '').startsWith('Bearer ')) return reply(401, { message: 'Bad credentials' });
    let r;
    if (method === 'GET' && (r = p.match(/^\/git\/ref\/heads\/(.+)$/))) return reply(200, { object: { sha: state.head } });
    if (method === 'GET' && (r = p.match(/^\/git\/commits\/([0-9a-f]+)$/))) { const c = commits.get(r[1]); return c ? reply(200, { sha: c.sha, tree: { sha: c.tree }, message: c.message }) : reply(404, { message: 'Not Found' }); }
    if (method === 'GET' && (r = p.match(/^\/git\/trees\/([0-9a-f]+)$/))) { const t = trees.get(r[1]); return t ? reply(200, { tree: t, truncated: false }) : reply(404, { message: 'Not Found' }); }
    if (method === 'GET' && (r = p.match(/^\/git\/blobs\/([0-9a-f]+)$/))) { const b = blobs.get(r[1]); return b ? reply(200, { content: b, encoding: 'base64' }) : reply(404, { message: 'Not Found' }); }
    if (method === 'POST' && p === '/git/blobs') return reply(201, { sha: addBlob(body.encoding === 'base64' ? body.content : b64(body.content)) });
    if (method === 'POST' && p === '/git/trees') {
      const base = [...trees.get(commits.get(state.head).tree).filter(() => true)];
      const merged = new Map(trees.get(body.base_tree) ? trees.get(body.base_tree).map((e) => [e.path, e]) : base.map((e) => [e.path, e]));
      for (const e of body.tree) merged.set(e.path, { path: e.path, type: 'blob', mode: e.mode, sha: e.sha });
      return reply(201, { sha: addTree([...merged.values()].sort((a, b) => a.path.localeCompare(b.path))) });
    }
    if (method === 'POST' && p === '/git/commits') return reply(201, { sha: addCommit({ tree: body.tree, parents: body.parents, message: body.message, author: body.author }) });
    if (method === 'PATCH' && (r = p.match(/^\/git\/refs\/heads\/(.+)$/))) {
      const c = commits.get(body.sha);
      if (!c || !c.parents.includes(state.head)) return reply(422, { message: 'Update is not a fast forward' });
      state.head = body.sha; return reply(200, { object: { sha: state.head } });
    }
    if (method === 'GET' && p === '/commits') {
      const out = []; let cur = state.head;
      while (cur) { const c = commits.get(cur); out.push({ sha: c.sha, commit: { message: c.message, author: c.author } }); cur = c.parents[0]; }
      return reply(200, out);
    }
    return reply(404, { message: `unhandled ${method} ${p}` });
  };
  const fileAtHead = (p) => { const e = trees.get(commits.get(state.head).tree).find((x) => x.path === p); return e ? Buffer.from(blobs.get(e.sha), 'base64').toString('utf8') : null; };
  const fileAtCommit = (sha, p) => { const e = trees.get(commits.get(sha).tree).find((x) => x.path === p); return e ? Buffer.from(blobs.get(e.sha), 'base64').toString('utf8') : null; };
  return { fetch: handler, state, fileAtHead, fileAtCommit, commits, treeAtHead: () => trees.get(commits.get(state.head).tree) };
}

// A throwaway Cloudflare Access: signs tokens, publishes the matching keys.
export async function fakeAccess({ team = 'ayala.cloudflareaccess.com', aud = 'aud-123' } = {}) {
  const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = async (claims = {}, { kid = 'k1', key = privateKey } = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const head = enc({ alg: 'RS256', kid }), payload = enc({ aud: [aud], iss: `https://${team}`, exp: now + 600, iat: now, email: 'editor@ayalafoundation.org', ...claims });
    const sig = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${payload}`))).toString('base64url');
    return `${head}.${payload}.${sig}`;
  };
  return { team, aud, jwks: JSON.stringify({ keys: [jwk] }), token, other: (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])).privateKey };
}

export const tinyPng = () => Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
