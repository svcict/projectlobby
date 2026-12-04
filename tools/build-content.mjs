#!/usr/bin/env node
// Content lives in data/copy.json and data/programs.json (edited in the CMS, or by
// hand). The kiosk and the phone page load them as plain scripts, so this turns
// the data files into copy.js, programs.js and impact.js, after checking them
// (shared/content-schema.mjs). The git hook runs it before every commit.
//
//   node tools/build-content.mjs           check, then write copy.js and programs.js
//   node tools/build-content.mjs --check   check; exit 1 if the data is invalid or the scripts are out of date

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContent } from '../shared/content-schema.mjs';
import { renderCopyJs, renderProgramsJs, renderImpactJs } from '../shared/render-content.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

let copy, programs, impact;
try { copy = read('data/copy.json'); programs = read('data/programs.json'); impact = read('data/impact.json'); }
catch (e) { console.error(`Cannot read the content data: ${e.message}`); process.exit(1); }

const { errors, warnings } = validateContent({ copy, programs, impact }, { fileExists: (f) => fs.existsSync(path.join(root, f)) });
for (const w of warnings) console.log(`warning  ${w.path}: ${w.msg}`);
for (const e of errors) console.error(`ERROR    ${e.path}: ${e.msg}`);
if (errors.length) { console.error(`${errors.length} content error${errors.length > 1 ? 's' : ''}: nothing written.`); process.exit(1); }

const outputs = { 'copy.js': renderCopyJs(copy), 'programs.js': renderProgramsJs(programs), 'impact.js': renderImpactJs(impact) };
let stale = 0;
for (const [file, body] of Object.entries(outputs)) {
  const p = path.join(root, file);
  const now = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  if (now === body) continue;
  stale += 1;
  if (check) console.error(`${file} is out of date: run node tools/build-content.mjs`);
  else { fs.writeFileSync(p, body); console.log(`${file}: written`); }
}
if (check && stale) process.exit(1);
if (!check && !stale) console.log('Content scripts already up to date.');
