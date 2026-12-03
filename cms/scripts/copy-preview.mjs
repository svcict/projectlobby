// The preview draws a tab with the site's own renderer and stylesheet, so copy them
// next to the editing app whenever it is built (they are not committed twice).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '../..'), out = path.resolve(here, '../admin/public/preview');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'assets/fonts'), { recursive: true });
for (const f of ['project-view.js', 'mobile.css']) fs.copyFileSync(path.join(site, f), path.join(out, f));
for (const f of fs.readdirSync(path.join(site, 'assets/fonts'))) fs.copyFileSync(path.join(site, 'assets/fonts', f), path.join(out, 'assets/fonts', f));
console.log('preview files copied');
