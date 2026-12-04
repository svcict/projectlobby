import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
import { fakeGithub, fakeAccess, tinyPng } from './helpers.mjs';

const ORIGIN = 'https://cms.example.org';
async function setup(extra = {}, wrap = (f) => f) {
  const gh = fakeGithub();
  const access = await fakeAccess();
  const env = { GITHUB_REPO: 'svcict/projectlobby', GITHUB_TOKEN: 't', ACCESS_TEAM_DOMAIN: access.team, ACCESS_AUD: access.aud, ACCESS_JWKS_OVERRIDE: access.jwks, ADMINS: 'boss@ayalafoundation.org', ...extra };
  const call = async (method, path, { body, claims, token, headers = {} } = {}) => {
    const t = token === undefined ? await access.token(claims) : token;
    const init = { method, headers: { ...(t ? { 'Cf-Access-Jwt-Assertion': t } : {}), ...(method !== 'GET' ? { 'X-CMS': '1', 'Content-Type': 'application/json' } : {}), ...headers } };
    if (body !== undefined) init.body = JSON.stringify(body);
    const res = await worker.fetch(new Request(ORIGIN + path, init), env, {}, wrap(gh.fetch));
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  return { gh, access, env, call };
}
const load = async (call) => (await call('GET', '/api/content')).body;

test('sign-in: no token, wrong audience, expired, forged signature and a foreign key are all refused', async () => {
  const { call, access } = await setup();
  assert.equal((await call('GET', '/api/me', { token: null })).status, 401);
  assert.equal((await call('GET', '/api/me', { claims: { aud: ['someone-else'] } })).status, 401);
  assert.equal((await call('GET', '/api/me', { claims: { exp: 1000 } })).status, 401);
  assert.equal((await call('GET', '/api/me', { claims: { iss: 'https://evil.cloudflareaccess.com' } })).status, 401);
  assert.equal((await call('GET', '/api/me', { token: await access.token({}, { key: access.other }) })).status, 401);
  const ok = await call('GET', '/api/me');
  assert.equal(ok.status, 200); assert.deepEqual([ok.body.email, ok.body.role], ['editor@ayalafoundation.org', 'editor']);
  assert.equal((await call('GET', '/api/me', { claims: { email: 'Boss@AyalaFoundation.org' } })).body.role, 'admin');
});

test('an unconfigured service refuses everyone instead of letting anyone in', async () => {
  const { call } = await setup({ ACCESS_TEAM_DOMAIN: '', ACCESS_AUD: '' });
  assert.equal((await call('GET', '/api/me')).status, 503);
});

test('GET /api/content returns the content, the commit and the photos on the site', async () => {
  const { call } = await setup();
  const c = await load(call);
  assert.ok(c.commit && c.programs.museum && c.copy.homeTitle);
  assert.ok(['assets/arts-card.jpg', 'assets/ccv-hero.jpg', 'assets/ugo-hero.jpg'].every((p) => c.assets.includes(p)));
  assert.ok(c.assets.every((p) => /\.(jpe?g|png|webp|svg|ico)$/i.test(p)), 'only images are listed');
});

test('saving: one commit, every changed file, public history shows no staff email', async () => {
  const { call, gh } = await setup();
  const c = await load(call);
  c.copy.homeLine = 'A new line for the home screen.';
  c.programs.museum.en.sections[0].stats[0].value = '99,999';
  const res = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, base: c.commit, note: 'update the visitor count' } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const commit = gh.commits.get(res.body.commit);
  assert.deepEqual(commit.parents, [c.commit]);
  assert.match(commit.message, /^Content: update the visitor count \(edited in the CMS by editor\)$/);
  assert.equal(commit.author.name, 'editor (CMS)'); assert.ok(!JSON.stringify(commit).includes('ayalafoundation.org'));
  assert.match(gh.fileAtHead('data/copy.json'), /A new line for the home screen\./);
  assert.match(gh.fileAtHead('copy.js'), /A new line for the home screen\./);
  assert.match(gh.fileAtHead('programs.js'), /99,999/);
  assert.match(gh.fileAtHead('data/programs.json'), /99,999/);
  assert.equal(gh.state.head, res.body.commit);
});

test('saving the same content again changes nothing', async () => {
  const { call, gh } = await setup();
  const c = await load(call);
  const before = gh.state.head;
  const res = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, base: c.commit } });
  assert.equal(res.body.unchanged, true); assert.equal(gh.state.head, before);
});

test('content that would break a screen is refused, with the exact place, and nothing is saved', async () => {
  const { call, gh } = await setup();
  const c = await load(call);
  const before = gh.state.head;
  delete c.programs.museum.title;
  c.programs.museum.en.sections[0].stats[0].value = '';
  c.programs.ayl.hero.src = 'assets/not-there.jpg';
  c.copy.homeTitle = '';
  const res = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, base: c.commit } });
  assert.equal(res.status, 422);
  const paths = res.body.errors.map((e) => e.path);
  for (const p of ['programs.museum.title', 'programs.museum.en.sections[0].stats[0].value', 'programs.ayl.hero.src', 'copy.homeTitle']) assert.ok(paths.includes(p), `expected an error at ${p}; got ${paths}`);
  assert.equal(gh.state.head, before);
});

test('a link that is not https, mailto or tel is refused (no javascript: links)', async () => {
  const { call } = await setup();
  const c = await load(call);
  c.programs.museum.en.contact.lines[1].href = 'javascript:alert(1)';
  const res = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, base: c.commit } });
  assert.equal(res.status, 422); assert.ok(res.body.errors.some((e) => /contact\.lines\[1\]\.href/.test(e.path)));
});

test('two editors: the second is stopped only if the first changed the content', async () => {
  const { call } = await setup();
  const a = await load(call), b = await load(call);
  a.copy.homeLine = 'Editor A was here.';
  assert.equal((await call('PUT', '/api/content', { body: { copy: a.copy, programs: a.programs, base: a.commit } })).status, 200);
  b.copy.homeLine = 'Editor B was here.';
  const conflict = await call('PUT', '/api/content', { body: { copy: b.copy, programs: b.programs, base: b.commit } });
  assert.equal(conflict.status, 409); assert.match(conflict.body.error, /Someone else saved/);
  // Reloading and editing again works.
  const again = await load(call); again.copy.homeLine = 'Editor B, second try.';
  assert.equal((await call('PUT', '/api/content', { body: { copy: again.copy, programs: again.programs, base: again.commit } })).status, 200);
});

test('a photo upload in between does not count as a conflict', async () => {
  const { call } = await setup();
  const a = await load(call);
  const up = await call('POST', '/api/upload', { body: { filename: 'New Photo.PNG', base64: tinyPng().toString('base64') } });
  assert.equal(up.status, 200); assert.match(up.body.path, /^assets\/uploads\/\d{8}-new-photo-[0-9a-f]{6}\.png$/);
  a.programs.ayl.hero.src = up.body.path;
  const res = await call('PUT', '/api/content', { body: { copy: a.copy, programs: a.programs, base: a.commit } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
});

test('uploads: only real png, jpg and webp files, up to 4 MB', async () => {
  const { call } = await setup();
  const up = (name, bytes) => call('POST', '/api/upload', { body: { filename: name, base64: Buffer.from(bytes).toString('base64') } });
  assert.equal((await up('a.png', tinyPng())).status, 200);
  assert.equal((await up('a.jpg', [0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])).status, 200);
  assert.equal((await up('a.webp', Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 0, 0, 0]), Buffer.from('WEBPVP8 ')]))).status, 200);
  assert.equal((await up('logo.svg', Buffer.from('<svg onload="alert(1)"/>'))).status, 415);
  assert.equal((await up('evil.png', Buffer.from('<script>alert(1)</script>'))).status, 415);
  assert.equal((await up('big.png', Buffer.concat([tinyPng(), Buffer.alloc(4 * 1024 * 1024)]))).status, 413);
  assert.equal((await call('POST', '/api/upload', { body: { filename: 'x.png', base64: '%%%' } })).status, 400);
});

test('requests that could come from another website are refused', async () => {
  const { call } = await setup();
  const c = await load(call);
  const noHeader = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs }, headers: { 'X-CMS': '' } });
  assert.equal(noHeader.status, 403);
  const foreign = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs }, headers: { Origin: 'https://evil.example' } });
  assert.equal(foreign.status, 403);
});

test('history lists recent changes; only an admin can restore an earlier version', async () => {
  const { call, gh } = await setup();
  const a = await load(call);
  a.copy.homeLine = 'Version two.';
  const saved = await call('PUT', '/api/content', { body: { copy: a.copy, programs: a.programs, base: a.commit, note: 'v2' } });
  const hist = await call('GET', '/api/history');
  assert.equal(hist.status, 200); assert.ok(hist.body.commits.length >= 2); assert.match(hist.body.commits[0].message, /^Content: v2/);
  assert.equal((await call('POST', '/api/restore', { body: { sha: a.commit } })).status, 403);
  const back = await call('POST', '/api/restore', { body: { sha: a.commit }, claims: { email: 'boss@ayalafoundation.org' } });
  assert.equal(back.status, 200, JSON.stringify(back.body));
  assert.ok(!gh.fileAtHead('data/copy.json').includes('Version two.'));
  assert.ok(gh.fileAtCommit(saved.body.commit, 'data/copy.json').includes('Version two.'), 'the history keeps the edit');
  assert.equal((await call('POST', '/api/restore', { body: { sha: 'nope' }, claims: { email: 'boss@ayalafoundation.org' } })).status, 400);
});

test('GitHub refusing the final step is reported plainly and the site keeps its last good content', async () => {
  const refuse = (f) => async (url, init) => (init && init.method === 'PATCH') ? { ok: false, status: 422, json: async () => ({ message: 'Update is not a fast forward' }) } : f(url, init);
  const { call, gh } = await setup({}, refuse);
  const c = await load(call);
  c.copy.homeLine = 'This must not go live.';
  const before = gh.state.head;
  const res = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, base: c.commit } });
  assert.equal(res.status, 409); assert.match(res.body.error, /not a fast forward/);
  assert.equal(gh.state.head, before); assert.ok(!gh.fileAtHead('copy.js').includes('This must not go live.'));
});

test('the 65-year impact scenes are edited and saved like the rest', async () => {
  const { call, gh } = await setup();
  const c = await load(call);
  assert.equal(c.impact.scenes.length, 3); assert.equal(c.impact.scenes[0].value, '4.38M');
  c.impact.scenes[0].value = '5.1M';
  const res = await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, impact: c.impact, base: c.commit, note: 'new sales figure' } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.match(gh.fileAtHead('data/impact.json'), /5\.1M/); assert.match(gh.fileAtHead('impact.js'), /5\.1M/);
  assert.ok(gh.fileAtHead('impact.js').startsWith('// The 65 years of impact scene'));
  // a scene with no photo, a photo that is not on the site, or an empty figure is refused
  const bad = await load(call);
  delete bad.impact.scenes[1].photos; bad.impact.scenes[2].photo = 'assets/nope.jpg'; bad.impact.scenes[0].value = '';
  const refused = await call('PUT', '/api/content', { body: { copy: bad.copy, programs: bad.programs, impact: bad.impact, base: bad.commit } });
  assert.equal(refused.status, 422);
  const paths = refused.body.errors.map((e) => e.path);
  for (const p of ['impact.scenes[0].value', 'impact.scenes[1]', 'impact.scenes[2].photo']) assert.ok(paths.includes(p), `expected an error at ${p}; got ${paths}`);
});

test('a save from an older editing screen (no impact sent) keeps the impact scenes', async () => {
  const { call, gh } = await setup();
  const c = await load(call);
  c.copy.homeLine = 'Only the home line changed.';
  assert.equal((await call('PUT', '/api/content', { body: { copy: c.copy, programs: c.programs, base: c.commit } })).status, 200);
  assert.match(gh.fileAtHead('data/impact.json'), /4\.38M/);
});
