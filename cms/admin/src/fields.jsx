import React, { createContext, useContext, useRef, useState } from 'react';
import { ICONS } from '@shared/content-schema.mjs';
import { api, readPhoto } from './api.js';

// Problems found in the draft, the photos on the site, and a way to add a photo.
export const Ctx = createContext({ errors: [], warnings: [], assets: [], onUploaded: () => {}, siteUrl: '' });
const useCtx = () => useContext(Ctx);

export function Notes({ path }) {
  const { errors, warnings } = useCtx();
  const e = errors.filter((x) => x.path === path), w = warnings.filter((x) => x.path === path);
  if (!e.length && !w.length) return null;
  return <div className="notes">{e.map((x, i) => <p key={'e' + i} className="note note--error" role="alert">{x.msg}</p>)}{w.map((x, i) => <p key={'w' + i} className="note note--warn">{x.msg}</p>)}</div>;
}

let uid = 0;
const useId = () => { const r = useRef(null); if (r.current == null) r.current = `f${++uid}`; return r.current; };

export function Field({ label, hint, path, children, wide }) {
  const id = useId();
  return (
    <div className={`field${wide ? ' field--wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint">{hint}</p>}
      {React.cloneElement(children, { id })}
      {path && <Notes path={path} />}
    </div>
  );
}

export function Text({ label, value, onChange, path, hint, max, placeholder }) {
  return (
    <Field label={label} hint={hint} path={path}>
      <input type="text" value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-invalid={useCtx().errors.some((x) => x.path === path)} />
    </Field>
  );
}

export function Area({ label, value, onChange, path, hint, rows = 4, max }) {
  const len = (value || '').length;
  return (
    <Field label={label} hint={hint} path={path} wide>
      <textarea rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-invalid={useCtx().errors.some((x) => x.path === path)} />
    </Field>
  );
}

export function Check({ label, checked, onChange, hint }) {
  const id = useId();
  return <div className="check"><input id={id} type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} /><label htmlFor={id}>{label}</label>{hint && <p className="hint">{hint}</p>}</div>;
}

export function Select({ label, value, onChange, options, path, hint }) {
  return (
    <Field label={label} hint={hint} path={path}>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export const IconSelect = ({ label = 'Icon', value, onChange, path }) => (
  <Select label={label} value={value || ''} onChange={(v) => onChange(v || undefined)} path={path} options={[{ value: '', label: '(none)' }, ...ICONS.map((i) => ({ value: i, label: i }))]} />
);

// Pick a photo already on the site, or add one from the computer.
export function PhotoPicker({ label = 'Photo', value, onChange, path, hint }) {
  const { assets, onUploaded, siteUrl } = useCtx();
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const input = useRef(null);
  const add = async (file) => {
    if (!file) return;
    setBusy(true); setProblem('');
    try { const b64 = await readPhoto(file); const { path: p } = await api.upload(file.name, b64); onUploaded(p); onChange(p); }
    catch (e) { setProblem(e.message); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  const list = value && !assets.includes(value) ? [value, ...assets] : assets;
  return (
    <div className="field field--wide photo">
      <span className="label">{label}</span>
      {hint && <p className="hint">{hint}</p>}
      <div className="photo__row">
        {value ? <img className="photo__thumb" src={`${siteUrl}/${value}`} alt="" /> : <div className="photo__thumb photo__thumb--empty">No photo</div>}
        <div className="photo__controls">
          <select aria-label={`${label}: choose a photo on the site`} value={value || ''} onChange={(e) => onChange(e.target.value || undefined)}>
            <option value="">(none)</option>
            {list.map((a) => <option key={a} value={a}>{a.replace(/^assets\//, '')}</option>)}
          </select>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => add(e.target.files[0])} />
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => input.current.click()}>{busy ? 'Adding…' : 'Add a photo from this computer'}</button>
          {problem && <p className="note note--error" role="alert">{problem}</p>}
        </div>
      </div>
      {path && <Notes path={path} />}
    </div>
  );
}

// A list the editor can add to, reorder and remove from. render(item, index, itemPath) draws one item.
export function ListEditor({ title, items, onChange, render, blank, addLabel = 'Add', itemLabel = 'item', path, min = 0, collapsible }) {
  const list = items || [];
  const set = (next) => onChange(next);
  return (
    <div className="list">
      {title && <h4 className="list__title">{title}</h4>}
      {list.map((it, i) => (
        <div className="list__item" key={i}>
          <div className="list__bar">
            <strong>{itemLabel} {i + 1}</strong>
            <span className="list__tools">
              <button type="button" className="icon-btn" aria-label={`Move ${itemLabel} ${i + 1} up`} disabled={i === 0} onClick={() => { const a = list.slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; set(a); }}>↑</button>
              <button type="button" className="icon-btn" aria-label={`Move ${itemLabel} ${i + 1} down`} disabled={i === list.length - 1} onClick={() => { const a = list.slice(); [a[i + 1], a[i]] = [a[i], a[i + 1]]; set(a); }}>↓</button>
              <button type="button" className="icon-btn icon-btn--danger" aria-label={`Remove ${itemLabel} ${i + 1}`} disabled={list.length <= min} onClick={() => { if (window.confirm(`Remove ${itemLabel} ${i + 1}?`)) set(list.filter((_, j) => j !== i)); }}>Remove</button>
            </span>
          </div>
          <div className="list__body">{render(it, i, path ? `${path}[${i}]` : '')}</div>
        </div>
      ))}
      <button type="button" className="btn btn--ghost" onClick={() => set([...list, typeof blank === 'function' ? blank() : JSON.parse(JSON.stringify(blank))])}>{addLabel}</button>
      {path && <Notes path={path} />}
    </div>
  );
}
