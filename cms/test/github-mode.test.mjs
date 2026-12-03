// The GitHub-only mode: the editing app's browser backend, run against a pretend GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { githubApi } from '../admin/src/github-backend.js';
import { fakeGithub, tinyPng } from './helpers.mjs';

const make = (over = {}) => { const gh = fakeGithub(); Object.assign(gh.state, over); return { gh, api: githubApi('github_pat_x', { repo: 'svcict/projectlobby', fetchImpl: gh.fetch, siteUrl: 'https://site.example' }) }; };

test('signing in reads the GitHub name and role; read-only accounts are turned away', async () => {
  const { api } = make();
  assert.deepEqual(await api.me(), { email: 'alice', role: 'editor', siteUrl: 'https://site.example' });
  assert.equal((await make({ perms: { push: true, admin: true } }).api.me()).role, 'admin');
  await assert.rejects(make({ perms: { push: false, admin: false } }).api.me(), (e) => e.status === 403 && /not allowed to save/.test(e.message));
});

test('a rejected token is reported as an expired sign-in', async () => {
  const { api } = make({ rejectToken: true });
  await assert.rejects(api.me(), (e) => e.expired === true || e.badToken === true);
  await assert.rejects(api.content(), (e) => e.expired === true);
});

test('editing from the browser: load, save as one commit credited to the GitHub name, refuse bad content', async () => {
  const { api, gh } = make();
  await api.me();
  const c = await api.content();
  assert.ok(c.programs.museum && c.assets.length > 5);
  c.copy.homeLine = 'Edited straight from GitHub mode.';
  const out = await api.save({ copy: c.copy, programs: c.programs, base: c.commit, note: 'home line' });
  const commit = gh.commits.get(out.commit);
  assert.match(commit.message, /^Content: home line \(edited in the CMS by alice\)$/);
  assert.equal(commit.author.name, 'alice (CMS)');
  assert.match(gh.fileAtHead('copy.js'), /Edited straight from GitHub mode\./);
  const bad = await api.content(); bad.programs.museum.title = '';
  await assert.rejects(api.save({ copy: bad.copy, programs: bad.programs, base: bad.commit }), (e) => e.status === 422 && e.data.errors.some((x) => x.path === 'programs.museum.title'));
});

test('photos, history and restore (administrators only) work the same way', async () => {
  const { api, gh } = make();
  await api.me();
  const up = await api.upload('Team.PNG', tinyPng().toString('base64'));
  assert.match(up.path, /^assets\/uploads\/\d{8}-team-[0-9a-f]{6}\.png$/);
  await assert.rejects(api.upload('x.svg', Buffer.from('<svg onload=alert(1)>').toString('base64')), (e) => e.status === 415);
  const c = await api.content(); c.copy.homeLine = 'Second version.';
  await api.save({ copy: c.copy, programs: c.programs, base: c.commit });
  const h = await api.history(); assert.ok(h.commits.length >= 3);
  await assert.rejects(api.restore(c.commit), (e) => e.status === 403);
  const admin = make({ perms: { push: true, admin: true } });
  await admin.api.me();
  const ac = await admin.api.content(); ac.copy.homeLine = 'Admin edit.';
  await admin.api.save({ copy: ac.copy, programs: ac.programs, base: ac.commit });
  await admin.api.restore(ac.commit);
  assert.ok(!admin.gh.fileAtHead('data/copy.json').includes('Admin edit.'));
});
