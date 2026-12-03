// Paths use the same spelling the validator reports: programs.museum.en.sections[0].stats[1].value
export const join = (base, key) => (typeof key === 'number' ? `${base}[${key}]` : base ? `${base}.${key}` : String(key));
export const clone = (v) => JSON.parse(JSON.stringify(v));
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Change one value in a copy of the draft, by path array: setIn(draft, ['programs','museum','title'], 'x').
export function setIn(root, keys, value) {
  const next = clone(root);
  let cur = next;
  keys.slice(0, -1).forEach((k) => { if (cur[k] == null) cur[k] = typeof keys[keys.indexOf(k) + 1] === 'number' ? [] : {}; cur = cur[k]; });
  const last = keys[keys.length - 1];
  if (value === undefined) { if (Array.isArray(cur)) cur.splice(last, 1); else delete cur[last]; } else cur[last] = value;
  return next;
}
export const getIn = (root, keys) => keys.reduce((c, k) => (c == null ? undefined : c[k]), root);

export const move = (list, from, to) => { const a = list.slice(); if (to < 0 || to >= a.length) return a; const [x] = a.splice(from, 1); a.splice(to, 0, x); return a; };

// "Ayala Museum" -> "ayalaMuseum": a program's id, used in its address on the phone page.
export const idFrom = (title) => {
  const words = String(title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const id = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('');
  return /^[a-z]/.test(id) ? id.slice(0, 40) : `p${id}`.slice(0, 40);
};
