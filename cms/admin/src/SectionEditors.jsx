import React from 'react';
import { CHARTS } from '@shared/content-schema.mjs';
import { Text, Area, Select, IconSelect, PhotoPicker, ListEditor, Check } from './fields.jsx';

// Each editor gets the tab (section) and a function that replaces it. Empty optional
// fields are removed rather than saved as "".
const clean = (obj, key, val) => { const next = { ...obj }; if (val === '' || val == null || (Array.isArray(val) && !val.length)) delete next[key]; else next[key] = val; return next; };
const para = (v) => (Array.isArray(v) ? v.join('\n\n') : v || '');
const unpara = (t) => { const parts = t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean); return parts.length > 1 ? parts : parts[0]; };

function Figure({ value, onChange, path }) {
  const up = (k, v) => onChange(clean(value, k, v));
  return (
    <div className="grid">
      <IconSelect value={value.icon} onChange={(v) => up('icon', v)} path={`${path}.icon`} />
      <Text label="Figure" value={value.value} onChange={(v) => up('value', v)} path={`${path}.value`} hint="For example 92,833 or 98% or 1st" />
      <Text label="What it measures" value={value.label} onChange={(v) => up('label', v)} path={`${path}.label`} />
    </div>
  );
}
const blankFigure = () => ({ icon: 'users', value: '', label: '' });

function Figures({ items, onChange, path, title = 'Figures' }) {
  return <ListEditor title={title} itemLabel="Figure" items={items} onChange={onChange} blank={blankFigure} addLabel="Add a figure" path={path} min={1}
    render={(f, i, p) => <Figure value={f} path={p} onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} />} />;
}

function Stats({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  return (
    <>
      <div className="grid">
        <Text label="Small heading (optional)" value={s.label} onChange={(v) => up('label', v)} path={`${path}.label`} />
        <Text label="Place (optional)" value={s.location} onChange={(v) => up('location', v)} path={`${path}.location`} />
      </div>
      <Area label="Introduction (optional)" rows={3} value={s.sub} onChange={(v) => up('sub', v)} path={`${path}.sub`} />
      {s.groups
        ? <ListEditor title="Groups of figures" itemLabel="Group" items={s.groups} onChange={(v) => up('groups', v)} blank={() => ({ label: '', stats: [blankFigure()] })} addLabel="Add a group" path={`${path}.groups`} min={1}
            render={(g, i, p) => (<>
              <Text label="Group heading" value={g.label} onChange={(v) => up('groups', s.groups.map((x, j) => (j === i ? clean(g, 'label', v) : x)))} path={`${p}.label`} />
              <Area label="Group note (optional)" rows={2} value={g.sub} onChange={(v) => up('groups', s.groups.map((x, j) => (j === i ? clean(g, 'sub', v) : x)))} path={`${p}.sub`} />
              <Figures items={g.stats} path={`${p}.stats`} onChange={(v) => up('groups', s.groups.map((x, j) => (j === i ? { ...g, stats: v } : x)))} />
            </>)} />
        : <Figures items={s.stats} path={`${path}.stats`} onChange={(v) => up('stats', v)} />}
      {s.quote
        ? (<fieldset><legend>Quote</legend>
            <Area label="What was said" rows={5} value={s.quote.text} onChange={(v) => up('quote', { ...s.quote, text: v })} path={`${path}.quote.text`} hint="Leave a blank line between paragraphs." />
            <Text label="Who said it" value={s.quote.by} onChange={(v) => up('quote', clean(s.quote, 'by', v))} path={`${path}.quote.by`} />
            <PhotoPicker label="Photo of them (optional)" value={s.quote.photo} onChange={(v) => up('quote', clean(s.quote, 'photo', v))} path={`${path}.quote.photo`} />
            <button type="button" className="btn btn--ghost" onClick={() => window.confirm('Remove the quote?') && up('quote', undefined)}>Remove the quote</button>
          </fieldset>)
        : <button type="button" className="btn btn--ghost" onClick={() => up('quote', { text: '', by: '' })}>Add a quote</button>}
    </>
  );
}

function Features({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  const note = s.note && typeof s.note === 'object' ? s.note : null;
  return (
    <>
      <Text label="Heading (optional)" value={s.heading} onChange={(v) => up('heading', v)} path={`${path}.heading`} />
      <Area label="Introduction (optional)" rows={4} value={para(s.sub)} onChange={(v) => up('sub', unpara(v))} path={`${path}.sub`} hint="Leave a blank line to start a new paragraph." />
      <Text label="Highlighted line (optional)" value={s.highlight} onChange={(v) => up('highlight', v)} path={`${path}.highlight`} />
      <ListEditor title="Items" itemLabel="Item" items={s.items} onChange={(v) => up('items', v)} blank={() => ({ icon: 'heart', title: '', body: '' })} addLabel="Add an item" path={`${path}.items`} min={1}
        render={(it, i, p) => (
          <>
            <div className="grid">
              <IconSelect value={it.icon} onChange={(v) => up('items', s.items.map((x, j) => (j === i ? clean(it, 'icon', v) : x)))} path={`${p}.icon`} />
              <Text label="Title" value={it.title} onChange={(v) => up('items', s.items.map((x, j) => (j === i ? { ...it, title: v } : x)))} path={`${p}.title`} />
            </div>
            <Area label="Description" rows={3} value={it.body} onChange={(v) => up('items', s.items.map((x, j) => (j === i ? clean(it, 'body', v) : x)))} path={`${p}.body`} />
          </>
        )} />
      {typeof s.note === 'string' && <Text label="Note under the items" value={s.note} onChange={(v) => up('note', v)} path={`${path}.note`} />}
      {note && (<div className="grid"><Text label="Note under the items" value={note.text} onChange={(v) => up('note', { ...note, text: v })} path={`${path}.note.text`} /><Text label="Link text" value={note.link} onChange={(v) => up('note', clean(note, 'link', v))} path={`${path}.note.link`} /><Text label="Link address" value={note.href} onChange={(v) => up('note', clean(note, 'href', v))} path={`${path}.note.href`} hint="Starts with https://" /></div>)}
    </>
  );
}

function Results({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  const st = s.stat || { value: '', text: '' };
  const two = (key, i, v) => { const a = (s[key] || ['', '']).slice(); a[i] = v; up(key, a.every((x) => !x) ? undefined : a); };
  return (
    <>
      <div className="grid">
        <Text label="Small heading (optional)" value={s.label} onChange={(v) => up('label', v)} path={`${path}.label`} />
        <Text label="Place (optional)" value={s.location} onChange={(v) => up('location', v)} path={`${path}.location`} />
      </div>
      <fieldset><legend>Main figure</legend>
        <div className="grid">
          <Text label="Figure" value={st.value} onChange={(v) => up('stat', { ...st, value: v })} path={`${path}.stat.value`} />
          <Text label="What it means" value={st.text} onChange={(v) => up('stat', { ...st, text: v })} path={`${path}.stat.text`} />
          <Text label="Source note (optional)" value={st.note} onChange={(v) => up('stat', clean(st, 'note', v))} path={`${path}.stat.note`} />
        </div>
      </fieldset>
      <Area label="Call-out" rows={2} value={s.callout} onChange={(v) => up('callout', v)} path={`${path}.callout`} />
      <Select label="Chart" value={s.chart || ''} onChange={(v) => up('chart', v || undefined)} path={`${path}.chart`} options={[{ value: '', label: '(no chart)' }, ...CHARTS.map((c) => ({ value: c, label: c }))]} hint="The chart's drawing is built into the site; ask a developer for a new one." />
      <div className="grid">
        <Text label="Legend 1" value={(s.legend || [])[0]} onChange={(v) => two('legend', 0, v)} />
        <Text label="Legend 2" value={(s.legend || [])[1]} onChange={(v) => two('legend', 1, v)} />
        <Text label="Axis label 1" value={(s.axis || [])[0]} onChange={(v) => two('axis', 0, v)} />
        <Text label="Axis label 2" value={(s.axis || [])[1]} onChange={(v) => two('axis', 1, v)} />
      </div>
      <Text label="Highlighted result (optional)" value={s.highlight} onChange={(v) => up('highlight', v)} path={`${path}.highlight`} />
    </>
  );
}

function Packages({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  return (
    <>
      <Text label="Heading (optional)" value={s.heading} onChange={(v) => up('heading', v)} path={`${path}.heading`} />
      <ListEditor title="Packages" itemLabel="Package" items={s.cards} onChange={(v) => up('cards', v)} blank={() => ({ title: '', price: '', label: 'Inclusions', items: [] })} addLabel="Add a package" path={`${path}.cards`} min={1}
        render={(c, i, p) => {
          const upc = (k, v) => up('cards', s.cards.map((x, j) => (j === i ? clean(c, k, v) : x)));
          return (
            <>
              <div className="grid">
                <Text label="Name" value={c.title} onChange={(v) => upc('title', v)} path={`${p}.title`} />
                <Text label="Price" value={c.price} onChange={(v) => upc('price', v)} path={`${p}.price`} hint="For example ₱440,000" />
                <Text label="Small tag (optional)" value={c.tag} onChange={(v) => upc('tag', v)} path={`${p}.tag`} hint="For example Add-on" />
                <Text label="List heading" value={c.label} onChange={(v) => upc('label', v)} />
              </div>
              <Area label="What is included (one per line)" rows={4} value={(c.items || []).join('\n')} onChange={(v) => upc('items', v.split('\n').map((x) => x.trim()).filter(Boolean))} path={`${p}.items`} />
              <Text label="Impact line (optional)" value={c.impact} onChange={(v) => upc('impact', v)} />
              <Text label="Footnote (optional)" value={c.foot} onChange={(v) => upc('foot', v)} />
              <Check label="Show this package on a blue card" checked={c.dark} onChange={(v) => upc('dark', v || undefined)} />
            </>
          );
        }} />
      <Text label="Note under the packages (optional)" value={s.note} onChange={(v) => up('note', v)} path={`${path}.note`} />
    </>
  );
}

function Lines({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  return (
    <>
      <Text label="Heading (optional)" value={s.heading} onChange={(v) => up('heading', v)} path={`${path}.heading`} />
      <Area label="Introduction (optional)" rows={3} value={s.sub} onChange={(v) => up('sub', v)} />
      <Text label="Line before the list (optional)" value={s.intro} onChange={(v) => up('intro', v)} />
      <Area label="List (one item per line)" rows={8} value={(s.items || []).join('\n')} onChange={(v) => up('items', v.split('\n').map((x) => x.trim()).filter(Boolean))} path={`${path}.items`} />
    </>
  );
}

function About({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  const logo = s.logo || null;
  return (
    <>
      <Text label="Heading (optional)" value={s.heading} onChange={(v) => up('heading', v)} path={`${path}.heading`} />
      <Text label="Highlighted line (optional)" value={s.highlight} onChange={(v) => up('highlight', v)} />
      <PhotoPicker label="Logo (optional)" value={logo && logo.src} onChange={(v) => up('logo', v ? { src: v, alt: (logo && logo.alt) || '' } : undefined)} path={`${path}.logo.src`} />
      {logo && <Text label="Describe the logo (for screen readers)" value={logo.alt} onChange={(v) => up('logo', { ...logo, alt: v })} />}
      <Area label="Text (leave a blank line between paragraphs)" rows={8} value={(s.body || []).join('\n\n')} onChange={(v) => up('body', v.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean))} path={`${path}.body`} />
    </>
  );
}

function Cycle({ s, set, path }) {
  const up = (k, v) => set(clean(s, k, v));
  return (
    <>
      <Text label="Heading (optional)" value={s.heading} onChange={(v) => up('heading', v)} path={`${path}.heading`} />
      <Area label="Introduction (optional)" rows={3} value={s.sub} onChange={(v) => up('sub', v)} />
      <ListEditor title="Steps" itemLabel="Step" items={s.items} onChange={(v) => up('items', v)} blank={() => ({ icon: 'heart', title: '', body: '' })} addLabel="Add a step" path={`${path}.items`} min={1}
        render={(it, i, p) => (
          <>
            <div className="grid">
              {it.icons
                ? <p className="hint">This step shows a row of {it.icons.length} icons ({it.icons.join(', ')}); ask a developer to change them.</p>
                : <IconSelect value={it.icon} onChange={(v) => up('items', s.items.map((x, j) => (j === i ? clean(it, 'icon', v) : x)))} path={`${p}.icon`} />}
              <Text label="Title" value={it.title} onChange={(v) => up('items', s.items.map((x, j) => (j === i ? { ...it, title: v } : x)))} path={`${p}.title`} />
            </div>
            <Area label="Description" rows={3} value={it.body} onChange={(v) => up('items', s.items.map((x, j) => (j === i ? clean(it, 'body', v) : x)))} />
          </>
        )} />
    </>
  );
}

const BY_TYPE = { stats: Stats, features: Features, results: Results, packages: Packages, list: Lines, about: About, cycle: Cycle };
export function SectionEditor({ section, onChange, path }) {
  const Editor = BY_TYPE[section.type];
  return Editor ? <Editor s={section} set={onChange} path={path} /> : <p className="note note--error">Unknown tab type: {String(section.type)}</p>;
}

export const BLANK_SECTION = {
  stats: () => ({ tab: 'Our impact', type: 'stats', stats: [blankFigure()] }),
  features: () => ({ tab: 'Our approach', type: 'features', heading: '', items: [{ icon: 'heart', title: '', body: '' }] }),
  results: () => ({ tab: 'Results', type: 'results', stat: { value: '', text: '' }, callout: '' }),
  packages: () => ({ tab: 'Packages', type: 'packages', cards: [{ title: '', price: '', label: 'Inclusions', items: [] }] }),
  list: () => ({ tab: 'List', type: 'list', items: [''] }),
  about: () => ({ tab: 'About', type: 'about', body: [''] }),
  cycle: () => ({ tab: 'Our approach', type: 'cycle', items: [{ icon: 'heart', title: '', body: '' }] })
};
