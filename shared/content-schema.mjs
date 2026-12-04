// What the kiosk and the phone page accept as content. One file, used three ways:
// by tools/build-content.mjs (before every commit), by the CMS's API (before it
// saves anything) and by the CMS's editing screens (to show a problem as soon as
// it is typed). It only looks at data, so it runs in Node, a Worker and a browser.
//
// validateContent({ programs, copy }, { fileExists }) -> { errors: [], warnings: [] }
//   errors   would break a screen or leave it blank: the CMS refuses to save them
//   warnings are worth a look (a very long paragraph, an icon that does not exist)

export const PILLARS = ['community', 'arts', 'leadership', 'bigbets', 'support'];
export const PILLAR_LABELS = { community: 'Community Development', arts: 'Arts and Culture', leadership: 'Leadership Development', bigbets: 'Education', support: 'Corporate Citizenship and Volunteerism' };
export const SECTION_TYPES = ['stats', 'features', 'results', 'packages', 'list', 'about', 'cycle'];
export const SECTION_LABELS = { stats: 'Impact figures', features: 'Features', results: 'Pilot results', packages: 'Packages', list: 'List', about: 'About', cycle: 'Three-step cycle' };
// Icon names project-view.js can draw (anything else shows a picture icon).
export const ICONS = ['users', 'smile', 'pres', 'lap', 'heart', 'hand', 'book', 'gem', 'image', 'briefcase', 'stethoscope', 'sun', 'lightbulb', 'eye', 'map', 'medal', 'trending', 'pin', 'check', 'home', 'medkit', 'utensils', 'shirt', 'store'];
// Charts project-view.js can draw for a results section.
export const CHARTS = ['centexDE'];
// Every key of the interface text. All must be present (a missing one prints "undefined").
export const COPY_KEYS = ['title', 'projects', 'partOf', 'more', 'partner', 'take', 'takeBody', 'startOver', 'allPrograms', 'tap', 'p1', 'p2', 'p3', 'p0', 'homeTitle', 'homeLine', 'touch', 'touchHint', 'home', 'tagPillar', 'tagBet', 'supportedBy', 'ccvName', 'ccvLine', 'pSupport', 'featured', 'visit', 'still', 'stillBody', 'keep', 'allTitle', 'pillarsIntro', 'hint', 'learnMore', 'd0', 'd1', 'd2', 'd3', 'thanks', 'fromLobby', 'mobileCta'];

export const LIMITS = { id: 40, title: 120, short: 200, paragraph: 1200, long: 2000 };
const ID = /^[a-z][a-zA-Z0-9_-]*$/;
// A link may open a web page, an email or a phone call; never script.
const LINK = /^(https?:\/\/|mailto:|tel:)/i;
// An image lives in the site's assets folder.
const IMAGE = /^assets\/[A-Za-z0-9._\-\/]+\.(jpe?g|png|webp|svg)$/i;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const str = (v) => typeof v === 'string' && v.trim() !== '';

export function validateContent({ programs, copy, impact }, { fileExists } = {}) {
  const errors = [], warnings = [];
  const err = (path, msg) => errors.push({ path, msg });
  const warn = (path, msg) => warnings.push({ path, msg });

  const text = (v, path, { max = LIMITS.long, required = true, label = 'text' } = {}) => {
    if (v == null || v === '') { if (required) err(path, `${label} is empty`); return; }
    if (typeof v !== 'string') { err(path, `${label} must be text`); return; }
    if (required && !v.trim()) err(path, `${label} is empty`);
    if (v.length > max) warn(path, `${label} is long (${v.length} characters; the screen fits about ${max})`);
  };
  const image = (v, path, required = false) => {
    if (v == null || v === '') { if (required) err(path, 'needs a photo'); return; }
    if (typeof v !== 'string' || !IMAGE.test(v) || v.includes('..')) { err(path, 'photo must be a file in assets/ (jpg, png, webp or svg)'); return; }
    if (fileExists && !fileExists(v)) err(path, `photo "${v}" is not in the site's assets folder`);
  };
  const link = (v, path) => { if (v != null && v !== '' && !(typeof v === 'string' && LINK.test(v))) err(path, 'link must start with https://, http://, mailto: or tel:'); };
  const icon = (v, path) => { if (v != null && v !== '' && !ICONS.includes(v)) warn(path, `icon "${v}" is not one of the drawn icons; a picture icon shows instead`); };
  const list = (v, path, { min = 0, label = 'list' } = {}) => {
    if (!Array.isArray(v)) { err(path, `${label} is missing`); return []; }
    if (v.length < min) err(path, `${label} needs at least ${min}`);
    return v;
  };

  // ---------- Interface text ----------
  if (!isObj(copy)) err('copy', 'interface text is missing');
  else {
    for (const k of COPY_KEYS) if (!str(copy[k])) err(`copy.${k}`, 'is empty or missing');
    for (const [k, v] of Object.entries(copy)) if (typeof v !== 'string') err(`copy.${k}`, 'must be text');
    for (const k of ['d0', 'd1', 'd2', 'd3', 'pillarsIntro']) if (typeof copy[k] === 'string' && copy[k].length > 520) warn(`copy.${k}`, `is long (${copy[k].length} characters); it may not fit its card`);
  }

  // ---------- The 65-year impact scene (optional: older callers omit it) ----------
  if (impact !== undefined) {
    if (!isObj(impact)) err('impact', 'the impact scene is missing');
    else {
      text(impact.title, 'impact.title', { max: 60, label: 'title' });
      const scenes = list(impact.scenes, 'impact.scenes', { min: 1, label: 'scenes' });
      if (scenes.length > 6) warn('impact.scenes', `has ${scenes.length} scenes; each takes about 7 seconds, so a visitor sees a long wait`);
      scenes.forEach((sc, i) => {
        const at = `impact.scenes[${i}]`;
        if (!isObj(sc)) { err(at, 'is not a scene'); return; }
        text(sc.value, `${at}.value`, { max: 12, label: 'figure' });
        text(sc.label, `${at}.label`, { max: 120, label: 'caption' });
        image(sc.photo, `${at}.photo`);
        if (sc.photos != null) { const ph = list(sc.photos, `${at}.photos`, { label: 'photos' }); if (ph.length > 4) err(`${at}.photos`, 'a scene shows at most 4 photos'); ph.forEach((p, k) => image(p, `${at}.photos[${k}]`, true)); }
        if (!sc.photo && !(Array.isArray(sc.photos) && sc.photos.length)) err(at, 'needs a photo');
        text(sc.caption, `${at}.caption`, { max: 90, required: false, label: 'photo caption' });
        if (sc.quote != null) { if (!isObj(sc.quote)) err(`${at}.quote`, 'quote is not an object'); else { text(sc.quote.text, `${at}.quote.text`, { max: 320, label: 'quote' }); text(sc.quote.by, `${at}.quote.by`, { max: 80, required: false, label: 'name' }); } }
      });
      if (!isObj(impact.finale)) err('impact.finale', 'the closing line is missing');
      else { text(impact.finale.value, 'impact.finale.value', { max: 6, label: 'figure' }); text(impact.finale.label, 'impact.finale.label', { max: 40, label: 'label' }); }
    }
  }

  // ---------- Programs ----------
  if (!isObj(programs)) { err('programs', 'programs are missing'); return { errors, warnings }; }
  const homeFigures = {};
  for (const [id, p] of Object.entries(programs)) {
    const at = `programs.${id}`;
    if (!ID.test(id) || id.length > LIMITS.id) err(at, 'the program id must start with a letter and use only letters, numbers, - or _');
    if (!isObj(p)) { err(at, 'is not a program'); continue; }
    if (!PILLARS.includes(p.pillar)) err(`${at}.pillar`, `must be one of ${PILLARS.join(', ')}`);
    text(p.title, `${at}.title`, { max: LIMITS.title, label: 'title' });
    if (p.hero != null) {
      if (!isObj(p.hero)) err(`${at}.hero`, 'is not a photo');
      else { image(p.hero.src, `${at}.hero.src`, true); text(p.hero.ph, `${at}.hero.ph`, { required: false, label: 'photo description' }); if (p.hero.pos != null && !/^\d{1,3}% \d{1,3}%$/.test(p.hero.pos)) err(`${at}.hero.pos`, 'position must look like "50% 20%"'); }
    }
    if (p.en == null) continue;   // listed under its pillar but does not open yet
    const en = p.en;
    if (!isObj(en)) { err(`${at}.en`, 'content is not an object'); continue; }
    text(en.lead, `${at}.en.lead`, { max: 220, label: 'lead line' });
    if (en.body != null) {
      list(en.body, `${at}.en.body`, { label: 'intro paragraphs' }).forEach((b, i) => {
        if (Array.isArray(b)) b.forEach((li, j) => text(li, `${at}.en.body[${i}][${j}]`, { max: LIMITS.paragraph, label: 'bullet' }));
        else text(b, `${at}.en.body[${i}]`, { max: LIMITS.paragraph, label: 'paragraph' });
      });
    }
    if (en.contact != null) {
      if (!isObj(en.contact)) err(`${at}.en.contact`, 'contact is not an object');
      else {
        text(en.contact.title, `${at}.en.contact.title`, { max: LIMITS.short, required: false, label: 'contact title' });
        icon(en.contact.icon, `${at}.en.contact.icon`);
        list(en.contact.lines, `${at}.en.contact.lines`, { label: 'contact lines' }).forEach((l, i) => { text(l && l.text, `${at}.en.contact.lines[${i}].text`, { max: LIMITS.short, label: 'contact line' }); link(l && l.href, `${at}.en.contact.lines[${i}].href`); });
      }
    }
    const secs = list(en.sections, `${at}.en.sections`, { label: 'tabs' });
    if (secs.length > 5) warn(`${at}.en.sections`, `has ${secs.length} tabs; the tab bar fits about 4`);
    secs.forEach((s, i) => {
      const sp = `${at}.en.sections[${i}]`;
      if (!isObj(s)) { err(sp, 'is not a tab'); return; }
      if (!SECTION_TYPES.includes(s.type)) { err(`${sp}.type`, `tab type must be one of ${SECTION_TYPES.join(', ')}`); return; }
      text(s.tab, `${sp}.tab`, { max: 28, label: 'tab name' });
      text(s.heading, `${sp}.heading`, { max: LIMITS.title, required: false, label: 'heading' });
      const stat = (x, path) => { if (!isObj(x)) { err(path, 'is not a figure'); return; } text(x.value, `${path}.value`, { max: 14, label: 'figure' }); text(x.label, `${path}.label`, { max: 160, label: 'caption' }); icon(x.icon, `${path}.icon`); if (x.home) homeFigures[p.pillar] = (homeFigures[p.pillar] || []).concat(id); };
      if (s.type === 'stats') {
        if (s.groups != null) list(s.groups, `${sp}.groups`, { min: 1, label: 'groups' }).forEach((g, gi) => { text(g && g.label, `${sp}.groups[${gi}].label`, { max: LIMITS.short, required: false, label: 'group label' }); list(g && g.stats, `${sp}.groups[${gi}].stats`, { min: 1, label: 'figures' }).forEach((x, xi) => stat(x, `${sp}.groups[${gi}].stats[${xi}]`)); });
        else list(s.stats, `${sp}.stats`, { min: 1, label: 'figures' }).forEach((x, xi) => stat(x, `${sp}.stats[${xi}]`));
        if (s.quote != null) { if (!isObj(s.quote)) err(`${sp}.quote`, 'quote is not an object'); else { text(s.quote.text, `${sp}.quote.text`, { label: 'quote' }); text(s.quote.by, `${sp}.quote.by`, { max: LIMITS.short, required: false, label: 'name' }); image(s.quote.photo, `${sp}.quote.photo`); } }
      } else if (s.type === 'features') {
        list(s.items, `${sp}.items`, { min: 1, label: 'items' }).forEach((it, k) => { if (!isObj(it)) { err(`${sp}.items[${k}]`, 'is not an item'); return; } text(it.title, `${sp}.items[${k}].title`, { max: LIMITS.short, label: 'title' }); text(it.body, `${sp}.items[${k}].body`, { max: 420, required: false, label: 'text' }); icon(it.icon, `${sp}.items[${k}].icon`); });
        if (s.note != null && isObj(s.note)) { text(s.note.text, `${sp}.note.text`, { label: 'note' }); link(s.note.href, `${sp}.note.href`); }
      } else if (s.type === 'results') {
        if (!isObj(s.stat)) err(`${sp}.stat`, 'main figure is missing'); else { text(s.stat.value, `${sp}.stat.value`, { max: 14, label: 'figure' }); text(s.stat.text, `${sp}.stat.text`, { max: 200, label: 'caption' }); }
        text(s.callout, `${sp}.callout`, { max: 260, required: false, label: 'callout' });
        if (s.chart != null && !CHARTS.includes(s.chart)) err(`${sp}.chart`, `chart must be one of ${CHARTS.join(', ')}`);
        if (s.homeFigure != null && !isObj(s.homeFigure)) err(`${sp}.homeFigure`, 'is not an object');
        else if (s.homeFigure) { text(s.homeFigure.value, `${sp}.homeFigure.value`, { max: 14, label: 'figure' }); text(s.homeFigure.label, `${sp}.homeFigure.label`, { max: 160, label: 'caption' }); homeFigures[p.pillar] = (homeFigures[p.pillar] || []).concat(id); }
      } else if (s.type === 'packages') {
        list(s.cards, `${sp}.cards`, { min: 1, label: 'packages' }).forEach((c, k) => { if (!isObj(c)) { err(`${sp}.cards[${k}]`, 'is not a package'); return; } text(c.title, `${sp}.cards[${k}].title`, { max: LIMITS.short, label: 'package name' }); text(c.price, `${sp}.cards[${k}].price`, { max: 24, required: false, label: 'price' }); if (c.items != null) list(c.items, `${sp}.cards[${k}].items`).forEach((it, m) => text(it, `${sp}.cards[${k}].items[${m}]`, { max: 200, label: 'inclusion' })); });
      } else if (s.type === 'list') {
        list(s.items, `${sp}.items`, { min: 1, label: 'items' }).forEach((it, k) => text(it, `${sp}.items[${k}]`, { max: 200, label: 'item' }));
      } else if (s.type === 'about') {
        list(s.body, `${sp}.body`, { min: 1, label: 'paragraphs' }).forEach((b, k) => text(b, `${sp}.body[${k}]`, { max: LIMITS.paragraph, label: 'paragraph' }));
        if (s.logo != null) { if (!isObj(s.logo)) err(`${sp}.logo`, 'logo is not an object'); else image(s.logo.src, `${sp}.logo.src`, true); }
      } else if (s.type === 'cycle') {
        list(s.items, `${sp}.items`, { min: 1, label: 'steps' }).forEach((it, k) => { if (!isObj(it)) { err(`${sp}.items[${k}]`, 'is not a step'); return; } text(it.title, `${sp}.items[${k}].title`, { max: LIMITS.short, label: 'title' }); [].concat(it.icons || it.icon || []).forEach((n, m) => icon(n, `${sp}.items[${k}].icon${m}`)); });
      }
    });
  }
  for (const [pillar, ids] of Object.entries(homeFigures)) if (ids.length > 1) warn(`programs`, `${pillar} has ${ids.length} home-screen figures (${ids.join(', ')}); only one per pillar is used`);
  return { errors, warnings };
}
