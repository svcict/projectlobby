// What the CMS does, independent of where it runs: in the Cloudflare service (worker/) or
// straight from the editor's browser (admin/src/github-backend.js). Everything takes a Repo
// (core/github.mjs) and `who` = { name, role: 'admin' | 'editor' }, and throws an Error with
// .status (and .extra for details the editing app shows).
import { validateContent } from '../../shared/content-schema.mjs';
import { renderCopyJs, renderProgramsJs, renderImpactJs } from '../../shared/render-content.mjs';

export const MAX_PHOTO = 4 * 1024 * 1024;
export const bad = (status, message, extra = {}) => Object.assign(new Error(message), { status, extra });
const isImageAsset = (p) => /^assets\/.+\.(jpe?g|png|webp|svg|ico)$/i.test(p);
const pretty = (v) => JSON.stringify(v, null, 2) + '\n';
export const authorFor = (name) => ({ name: `${name} (CMS)`, email: 'cms-noreply@users.noreply.github.com' });   // never a staff email, the history is public

// The files that make up the content (six, with the 65-year impact scenes).
export const contentFiles = (copy, programs, impact) => [
  { path: 'data/copy.json', text: pretty(copy) },
  { path: 'data/programs.json', text: pretty(programs) },
  { path: 'copy.js', text: renderCopyJs(copy) },
  { path: 'programs.js', text: renderProgramsJs(programs) },
  ...(impact ? [{ path: 'data/impact.json', text: pretty(impact) }, { path: 'impact.js', text: renderImpactJs(impact) }] : [])
];

async function readContent(repo, head) {
  const entries = await repo.tree(head.tree);
  const [copy, programs, impact] = await Promise.all(['data/copy.json', 'data/programs.json', 'data/impact.json'].map((p) => repo.fileAt(entries, p)));
  if (!copy || !programs) throw bad(500, 'The content files are missing from the repository.');
  return { entries, copy: JSON.parse(copy.text), programs: JSON.parse(programs.text), impact: impact ? JSON.parse(impact.text) : null, blobs: { 'data/copy.json': copy.sha, 'data/programs.json': programs.sha, ...(impact ? { 'data/impact.json': impact.sha } : {}) } };
}

async function commitContent(repo, head, entries, copy, programs, impact, message, who) {
  const { errors, warnings } = validateContent({ copy, programs, ...(impact ? { impact } : {}) }, { fileExists: (p) => entries.some((e) => e.path === p && e.type === 'blob') });
  if (errors.length) throw bad(422, 'The content has problems that must be fixed first.', { errors, warnings });
  const changed = [];
  for (const f of contentFiles(copy, programs, impact)) {
    const now = await repo.fileAt(entries, f.path);
    if (!now || now.text !== f.text) changed.push(f);
  }
  if (!changed.length) return { unchanged: true, warnings };
  return { commit: await repo.commit(changed, message, authorFor(who.name), head), warnings };
}

export async function loadContent(repo) {
  const head = await repo.head();
  const c = await readContent(repo, head);
  return { commit: head.commit, copy: c.copy, programs: c.programs, impact: c.impact, assets: c.entries.filter((e) => e.type === 'blob' && isImageAsset(e.path)).map((e) => e.path).sort() };
}

export async function saveContent(repo, body, who) {
  if (!body || typeof body.copy !== 'object' || typeof body.programs !== 'object' || !body.copy || !body.programs) throw bad(400, 'Send { copy, programs, base }.');
  const head = await repo.head();
  const now = await readContent(repo, head);
  if (body.base && body.base !== head.commit) {
    // Someone saved since this editor loaded: refuse only if they changed the content itself.
    const base = await repo.call('GET', `/git/commits/${encodeURIComponent(body.base)}`);
    const baseEntries = await repo.tree(base.tree.sha);
    for (const p of Object.keys(now.blobs)) {
      const was = baseEntries.find((e) => e.path === p);
      if (!was || was.sha !== now.blobs[p]) throw bad(409, 'Someone else saved changes while you were editing. Reload to see them, then make your edit again.', { latest: head.commit });
    }
  }
  const note = String(body.note || 'edit').replace(/[\r\n]+/g, ' ').slice(0, 120);
  const impact = body.impact !== undefined ? body.impact : now.impact;   // an older editing screen may not send it
  return commitContent(repo, head, now.entries, body.copy, body.programs, impact, `Content: ${note} (edited in the CMS by ${who.name})`, who);
}

export async function uploadPhoto(repo, body, who) {
  const name = String(body.filename || 'photo').toLowerCase();
  let bytes;
  try { bytes = Uint8Array.from(atob(String(body.base64 || '')), (c) => c.charCodeAt(0)); } catch { throw bad(400, 'The photo could not be read.'); }
  if (!bytes.length || bytes.length > MAX_PHOTO) throw bad(413, 'Photos can be up to 4 MB.');
  const is = (...sig) => sig.every((b, i) => bytes[i] === b);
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
  await repo.commit([{ path, base64: String(body.base64) }], `Photo: add ${path} (uploaded in the CMS by ${who.name})`, authorFor(who.name), head);
  return { path };
}

export async function getHistory(repo) { return { commits: await repo.history('data', 30) }; }

export async function restoreVersion(repo, sha, who) {
  if (who.role !== 'admin') throw bad(403, 'Only an administrator can restore an earlier version.');
  if (!/^[0-9a-f]{40}$/.test(String(sha))) throw bad(400, 'Bad version.');
  const old = await repo.call('GET', `/git/commits/${sha}`);
  const oldEntries = await repo.tree(old.tree.sha);
  const [copy, programs, oldImpact] = await Promise.all(['data/copy.json', 'data/programs.json', 'data/impact.json'].map((p) => repo.fileAt(oldEntries, p)));
  if (!copy || !programs) throw bad(404, 'That version has no content files.');
  const head = await repo.head();
  const now = await readContent(repo, head);
  return commitContent(repo, head, now.entries, JSON.parse(copy.text), JSON.parse(programs.text), oldImpact ? JSON.parse(oldImpact.text) : now.impact, `Content: restore the version from ${sha.slice(0, 7)} (CMS, ${who.name})`, who);
}
