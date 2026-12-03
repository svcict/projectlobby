import React, { useState } from 'react';
import { PILLARS, PILLAR_LABELS, SECTION_TYPES, SECTION_LABELS } from '@shared/content-schema.mjs';
import { Text, Area, Select, PhotoPicker, ListEditor, Notes, Check } from './fields.jsx';
import { SectionEditor, BLANK_SECTION } from './SectionEditors.jsx';
import Preview from './Preview.jsx';
import { clone } from './util.js';

export default function ProgramEditor({ id, program, onChange, errors, onDelete }) {
  const base = `programs.${id}`;
  const [tab, setTab] = useState(0);
  const [adding, setAdding] = useState('stats');
  const en = program.en || null;
  const up = (patch) => onChange({ ...program, ...patch });
  const upEn = (patch) => onChange({ ...program, en: { ...en, ...patch } });
  const secs = (en && en.sections) || [];
  const t = Math.min(tab, Math.max(0, secs.length - 1));
  const count = (prefix) => errors.filter((e) => e.path.startsWith(prefix)).length;

  return (
    <div className="editor">
      <header className="editor__head">
        <h2>{program.title || 'Untitled program'}</h2>
        <button type="button" className="btn btn--danger" onClick={() => { if (window.confirm(`Delete "${program.title}" and everything on its page? You can still bring it back from the history.`)) onDelete(); }}>Delete this program</button>
      </header>

      <section className="card">
        <h3>The program</h3>
        <div className="grid">
          <Text label="Name" value={program.title} onChange={(v) => up({ title: v })} path={`${base}.title`} />
          <Select label="Shown under" value={program.pillar} onChange={(v) => up({ pillar: v })} path={`${base}.pillar`} options={PILLARS.map((p) => ({ value: p, label: PILLAR_LABELS[p] }))} />
        </div>
        <PhotoPicker label="Main photo" value={program.hero && program.hero.src} onChange={(v) => up({ hero: v ? { ...(program.hero || { ph: program.title }), src: v } : undefined })} path={`${base}.hero.src`} hint="Fills the left of the program page. A wide photo, 1600×1200 or larger, works best." />
        {program.hero && (
          <div className="grid">
            <Text label="Describe the photo (for screen readers)" value={program.hero.ph} onChange={(v) => up({ hero: { ...program.hero, ph: v } })} />
            <Text label="Keep this part in view (optional)" value={program.hero.pos} onChange={(v) => up({ hero: { ...program.hero, pos: v || undefined } })} path={`${base}.hero.pos`} hint='Where to keep faces when the photo is cropped, for example "50% 20%" (across, down).' />
          </div>
        )}
        <Check label="This program opens its own page" checked={!!en} onChange={(on) => up({ en: on ? { lead: '', body: [''], sections: [BLANK_SECTION.stats()] } : undefined })} hint="Switch off to list the program under its pillar without a page behind it (the 'coming soon' state)." />
      </section>

      {en && (
        <>
          <section className="card">
            <h3>Introduction</h3>
            <Text label="Lead line" value={en.lead} onChange={(v) => upEn({ lead: v })} path={`${base}.en.lead`} hint="The bold line at the top of the page." />
            <ListEditor title="Paragraphs" itemLabel="Paragraph" items={en.body || []} onChange={(v) => upEn({ body: v })} blank="" addLabel="Add a paragraph" path={`${base}.en.body`}
              render={(b, i, p) => Array.isArray(b)
                ? <Area label="Bullets (one per line)" rows={4} value={b.join('\n')} onChange={(v) => upEn({ body: en.body.map((x, j) => (j === i ? v.split('\n').map((l) => l.trim()).filter(Boolean) : x)) })} path={p} />
                : <Area label="Text" rows={4} value={b} onChange={(v) => upEn({ body: en.body.map((x, j) => (j === i ? v : x)) })} path={p} />} />
          </section>

          <section className="card">
            <h3>Tabs</h3>
            <p className="hint">Each tab is a page of the program: impact figures, how it works, packages and so on. Tabs show in this order.</p>
            <div className="tabs" role="tablist" aria-label="Tabs of this program">
              {secs.map((s, i) => (
                <button key={i} role="tab" type="button" aria-selected={i === t} className={`tab${i === t ? ' tab--on' : ''}`} onClick={() => setTab(i)}>
                  {s.tab || `Tab ${i + 1}`}{count(`${base}.en.sections[${i}]`) > 0 && <span className="badge" title="Needs attention">{count(`${base}.en.sections[${i}]`)}</span>}
                </button>
              ))}
            </div>
            {secs[t] && (
              <div className="tabpane">
                <div className="tabpane__tools">
                  <Text label="Tab name" value={secs[t].tab} onChange={(v) => upEn({ sections: secs.map((x, j) => (j === t ? { ...x, tab: v } : x)) })} path={`${base}.en.sections[${t}].tab`} hint="Short: it sits on a button." />
                  <div className="tabpane__buttons">
                    <button type="button" className="btn btn--ghost" disabled={t === 0} onClick={() => { const a = secs.slice(); [a[t - 1], a[t]] = [a[t], a[t - 1]]; upEn({ sections: a }); setTab(t - 1); }}>Move left</button>
                    <button type="button" className="btn btn--ghost" disabled={t === secs.length - 1} onClick={() => { const a = secs.slice(); [a[t + 1], a[t]] = [a[t], a[t + 1]]; upEn({ sections: a }); setTab(t + 1); }}>Move right</button>
                    <button type="button" className="btn btn--danger" disabled={secs.length <= 1} onClick={() => { if (window.confirm(`Delete the "${secs[t].tab}" tab?`)) { upEn({ sections: secs.filter((_, j) => j !== t) }); setTab(Math.max(0, t - 1)); } }}>Delete tab</button>
                  </div>
                </div>
                <p className="hint">Kind of tab: <strong>{SECTION_LABELS[secs[t].type] || secs[t].type}</strong></p>
                <div className="split">
                  <div className="split__form"><SectionEditor section={secs[t]} path={`${base}.en.sections[${t}]`} onChange={(next) => upEn({ sections: secs.map((x, j) => (j === t ? next : x)) })} /></div>
                  <aside className="split__preview"><h4>How it looks on a phone</h4><Preview section={secs[t]} /></aside>
                </div>
              </div>
            )}
            <div className="addtab">
              <Select label="Add a tab" value={adding} onChange={setAdding} options={SECTION_TYPES.map((k) => ({ value: k, label: SECTION_LABELS[k] }))} />
              <button type="button" className="btn" onClick={() => { upEn({ sections: [...secs, BLANK_SECTION[adding]()] }); setTab(secs.length); }}>Add this tab</button>
            </div>
            <Notes path={`${base}.en.sections`} />
          </section>

          <section className="card">
            <h3>Partner with us box</h3>
            <p className="hint">The contact box at the bottom of the page. Leave it off to hide the box.</p>
            <Check label="Show a contact box" checked={!!en.contact} onChange={(on) => upEn({ contact: on ? { icon: 'hand', title: 'Partner with us', lines: [{ text: 'partnerships@ayalafoundation.org', href: 'mailto:partnerships@ayalafoundation.org' }] } : undefined })} />
            {en.contact && (<>
              <Text label="Box title" value={en.contact.title} onChange={(v) => upEn({ contact: { ...en.contact, title: v } })} path={`${base}.en.contact.title`} />
              <ListEditor title="Lines" itemLabel="Line" items={en.contact.lines} onChange={(v) => upEn({ contact: { ...en.contact, lines: v } })} blank={() => ({ text: '', href: '' })} addLabel="Add a line" path={`${base}.en.contact.lines`} min={1}
                render={(l, i, p) => (<div className="grid">
                  <Text label="What people see" value={l.text} onChange={(v) => upEn({ contact: { ...en.contact, lines: en.contact.lines.map((x, j) => (j === i ? { ...l, text: v } : x)) } })} path={`${p}.text`} />
                  <Text label="Where it goes" value={l.href} onChange={(v) => upEn({ contact: { ...en.contact, lines: en.contact.lines.map((x, j) => (j === i ? { ...l, href: v } : x)) } })} path={`${p}.href`} hint="mailto:name@example.org or https://…" />
                </div>)} />
            </>)}
          </section>
        </>
      )}
    </div>
  );
}
