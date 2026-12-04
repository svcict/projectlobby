import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PILLARS, PILLAR_LABELS, validateContent } from '@shared/content-schema.mjs';
import { api, MODE, setBackend } from './api.js';
import { githubApi } from './github-backend.js';
import Login from './Login.jsx';
import { Ctx } from './fields.jsx';
import { clone, same } from './util.js';
import CopyView from './CopyView.jsx';
import PillarView from './PillarView.jsx';
import ProgramEditor from './ProgramEditor.jsx';
import HistoryView from './HistoryView.jsx';
import ImpactView from './ImpactView.jsx';

const REPO = import.meta.env.VITE_GITHUB_REPO || 'svcict/projectlobby';
const KEY = 'lobby-cms-token';
const storedToken = () => { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ''; } catch { return ''; } };
const forget = () => { try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
const siteRoot = () => new URL('..', window.location.href).href.replace(/\/$/, '');

export default function App() {
  const [token, setToken] = useState(MODE === 'github' ? storedToken() : 'n/a');
  const [loginProblem, setLoginProblem] = useState('');
  const [boot, setBoot] = useState({ state: 'loading', error: '' });
  const [me, setMe] = useState(null);
  const [saved, setSaved] = useState(null), [draft, setDraft] = useState(null);
  const [commit, setCommit] = useState(''), [assets, setAssets] = useState([]);
  const [view, setView] = useState({ kind: 'copy' });
  const [note, setNote] = useState(''), [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);   // { kind: 'ok' | 'error' | 'conflict', text, errors? }

  const load = useCallback(async () => {
    setBoot({ state: 'loading', error: '' });
    try {
      if (MODE === 'github') setBackend(githubApi(token, { repo: REPO, siteUrl: siteRoot() }));
      const [who, c] = await Promise.all([api.me(), api.content()]);
      setMe(who); setCommit(c.commit); setAssets(c.assets);
      const data = { copy: c.copy, programs: c.programs, impact: c.impact || null };
      setSaved(data); setDraft(clone(data)); setBanner(null);
      setBoot({ state: 'ready', error: '' });
    } catch (e) {
      if (MODE === 'github' && (e.expired || e.status === 403)) { forget(); setToken(''); setLoginProblem(e.message); return; }
      setBoot({ state: 'error', error: e.message, expired: e.expired });
    }
  }, [token]);
  useEffect(() => { if (token) load(); }, [load, token]);

  const dirty = !!draft && !same(draft, saved);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const check = useMemo(() => (draft ? validateContent({ copy: draft.copy, programs: draft.programs, ...(draft.impact ? { impact: draft.impact } : {}) }, { fileExists: (p) => assets.includes(p) }) : { errors: [], warnings: [] }), [draft, assets]);
  const ctx = useMemo(() => ({ errors: check.errors, warnings: check.warnings, assets, siteUrl: (me && me.siteUrl) || '', onUploaded: (p) => setAssets((a) => (a.includes(p) ? a : [...a, p].sort())) }), [check, assets, me]);

  const go = (v) => { setView(v); window.scrollTo(0, 0); };

  async function save() {
    setSaving(true); setBanner(null);
    try {
      const out = await api.save({ copy: draft.copy, programs: draft.programs, ...(draft.impact ? { impact: draft.impact } : {}), base: commit, note: note.trim() || 'edit' });
      if (out.unchanged) setBanner({ kind: 'ok', text: 'Nothing had changed.' });
      else {
        setBanner({ kind: 'ok', text: 'Saved. The lobby screen picks up the change within about 5 minutes; phones see it as soon as the site refreshes (usually a minute or two).' });
        const c = await api.content(); setCommit(c.commit); setAssets(c.assets);
      }
      setSaved(clone(draft)); setNote('');
    } catch (e) {
      if (e.status === 409) setBanner({ kind: 'conflict', text: e.message });
      else if (e.status === 422 && e.data && e.data.errors) setBanner({ kind: 'error', text: 'Some things need fixing before this can be saved.', errors: e.data.errors });
      else if (e.expired) setBanner({ kind: 'error', text: e.message });
      else setBanner({ kind: 'error', text: `${e.message} Nothing was saved.` });
    } finally { setSaving(false); }
  }

  if (MODE === 'github' && !token) return <Login repo={REPO} problem={loginProblem} onToken={(t, remember) => { try { (remember ? localStorage : sessionStorage).setItem(KEY, t); } catch { /* storage blocked: stays for this visit */ } setLoginProblem(''); setToken(t); }} />;
  if (boot.state === 'loading') return <main className="center"><p>Loading the content…</p></main>;
  if (boot.state === 'error') return <main className="center"><h1>Lobby content</h1><p className="note note--error" role="alert">{boot.error}</p><button className="btn" onClick={() => (boot.expired ? window.location.reload() : load())}>{boot.expired ? 'Sign in again' : 'Try again'}</button></main>;

  const { copy, programs } = draft;
  const errCount = (prefix) => check.errors.filter((e) => e.path.startsWith(prefix)).length;
  const current = view.kind === 'program' && programs[view.id] ? view : view.kind === 'program' ? { kind: 'copy' } : view;

  return (
    <Ctx.Provider value={ctx}>
      <div className="shell">
        <header className="topbar">
          <strong>Lobby content</strong>
          <span className="topbar__who">{me.email} · {me.role === 'admin' ? 'administrator' : 'editor'}{MODE === 'github' && <> · <button type="button" className="linklike" onClick={() => { if (!dirty || window.confirm('You have unsaved changes. Sign out anyway?')) { forget(); window.location.reload(); } }}>Sign out</button></>}</span>
        </header>

        <nav className="side" aria-label="Sections">
          <button type="button" className={`side__link${current.kind === 'copy' ? ' side__link--on' : ''}`} onClick={() => go({ kind: 'copy' })}>Home screen and text{errCount('copy') > 0 && <span className="badge">{errCount('copy')}</span>}</button>
          {draft.impact && <button type="button" className={`side__link${current.kind === 'impact' ? ' side__link--on' : ''}`} onClick={() => go({ kind: 'impact' })}>65 years of impact{errCount('impact') > 0 && <span className="badge">{errCount('impact')}</span>}</button>}
          {PILLARS.map((p) => (
            <div key={p} className="side__group">
              <button type="button" className={`side__link side__link--pillar${current.kind === 'pillar' && current.id === p ? ' side__link--on' : ''}`} onClick={() => go({ kind: 'pillar', id: p })}>{PILLAR_LABELS[p]}</button>
              {Object.keys(programs).filter((id) => programs[id].pillar === p).map((id) => (
                <button type="button" key={id} className={`side__link side__link--program${current.kind === 'program' && current.id === id ? ' side__link--on' : ''}`} onClick={() => go({ kind: 'program', id })}>{programs[id].title || id}{errCount(`programs.${id}`) > 0 && <span className="badge">{errCount(`programs.${id}`)}</span>}</button>
              ))}
            </div>
          ))}
          <button type="button" className={`side__link${current.kind === 'history' ? ' side__link--on' : ''}`} onClick={() => go({ kind: 'history' })}>History</button>
        </nav>

        <main className="main">
          {banner && (
            <div className={`banner banner--${banner.kind}`} role={banner.kind === 'ok' ? 'status' : 'alert'}>
              <p>{banner.text}</p>
              {banner.errors && <ul>{banner.errors.slice(0, 12).map((e, i) => <li key={i}><code>{e.path}</code> {e.msg}</li>)}</ul>}
              {banner.kind === 'conflict' && <button type="button" className="btn" onClick={load}>Load the latest (my unsaved edits will be lost)</button>}
              <button type="button" className="icon-btn banner__close" aria-label="Dismiss" onClick={() => setBanner(null)}>×</button>
            </div>
          )}
          {current.kind === 'copy' && <CopyView copy={copy} onChange={(c) => setDraft({ ...draft, copy: c })} />}
          {current.kind === 'pillar' && <PillarView pillar={current.id} copy={copy} programs={programs} onCopy={(c) => setDraft({ ...draft, copy: c })} onPrograms={(p) => setDraft({ ...draft, programs: p })} open={(id) => go({ kind: 'program', id })} />}
          {current.kind === 'program' && <ProgramEditor key={current.id} id={current.id} program={programs[current.id]} errors={check.errors} onChange={(p) => setDraft({ ...draft, programs: { ...programs, [current.id]: p } })} onDelete={() => { const { [current.id]: gone, ...rest } = programs; setDraft({ ...draft, programs: rest }); go({ kind: 'pillar', id: gone.pillar }); }} />}
          {current.kind === 'impact' && draft.impact && <ImpactView impact={draft.impact} onChange={(i) => setDraft({ ...draft, impact: i })} />}
          {current.kind === 'history' && <HistoryView isAdmin={me.role === 'admin'} dirty={dirty} onRestored={async () => { await load(); setBanner({ kind: 'ok', text: 'The earlier version is back. It is saved as a new change.' }); }} />}
        </main>

        <footer className="savebar">
          <input type="text" aria-label="What did you change? (optional)" placeholder="What did you change? (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
          <span className="savebar__status" aria-live="polite">{check.errors.length ? `${check.errors.length} to fix` : dirty ? 'Unsaved changes' : 'All saved'}</span>
          <button type="button" className="btn btn--ghost" disabled={!dirty || saving} onClick={() => { if (window.confirm('Discard all your unsaved changes?')) setDraft(clone(saved)); }}>Discard changes</button>
          <button type="button" className="btn" disabled={!dirty || saving || check.errors.length > 0} onClick={save}>{saving ? 'Saving…' : 'Save and publish'}</button>
        </footer>
      </div>
    </Ctx.Provider>
  );
}
