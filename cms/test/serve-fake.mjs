// A complete local CMS for trying the editing app without Cloudflare or GitHub:
//   npm run build && node test/serve-fake.mjs      then open http://127.0.0.1:8790/
// It signs you in as editor@example.org, keeps the "repository" in memory, and serves the
// site's photos so previews show them. Nothing here touches the real site.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/index.mjs';
import { fakeGithub } from './helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../dist'), siteRoot = path.resolve(here, '../..');
const port = Number(process.env.PORT || 8790);
export const gh = fakeGithub();
const env = { GITHUB_REPO: 'demo/demo', GITHUB_TOKEN: 'demo', INSECURE_DEV_EMAIL: process.env.DEV_EMAIL || 'editor@example.org', ADMINS: process.env.DEV_ADMINS || 'editor@example.org', SITE_URL: `http://127.0.0.1:${port}/site` };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const send = (res, file) => { if (!file.startsWith(dist) && !file.startsWith(siteRoot + '/assets') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('not found'); return; } res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(fs.readFileSync(file)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  if (url.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env, {}, gh.fetch);
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  } else if (url.pathname.startsWith('/site/assets/')) send(res, path.join(siteRoot, url.pathname.slice(5)));
  else send(res, path.join(dist, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
}).listen(port, '127.0.0.1', () => console.log(`Fake CMS on http://127.0.0.1:${port}/`));
