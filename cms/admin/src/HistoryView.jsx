import React, { useEffect, useState } from 'react';
import { api } from './api.js';

export default function HistoryView({ isAdmin, onRestored, dirty }) {
  const [state, setState] = useState({ loading: true, commits: [], error: '' });
  const [busy, setBusy] = useState('');
  useEffect(() => { api.history().then((r) => setState({ loading: false, commits: r.commits, error: '' })).catch((e) => setState({ loading: false, commits: [], error: e.message })); }, []);
  const restore = async (c) => {
    if (dirty && !window.confirm('You have unsaved changes. Restoring will replace them. Continue?')) return;
    if (!window.confirm(`Put the content back as it was after:\n"${c.message}"?\n\nThis is saved as a new change, so nothing is lost.`)) return;
    setBusy(c.sha);
    try { await api.restore(c.sha); await onRestored(); } catch (e) { setState((s) => ({ ...s, error: e.message })); } finally { setBusy(''); }
  };
  return (
    <div className="editor">
      <header className="editor__head"><h2>History</h2></header>
      <p className="hint">Every save is kept. {isAdmin ? 'As an administrator you can put an earlier version back.' : 'An administrator can put an earlier version back.'}</p>
      {state.error && <p className="note note--error" role="alert">{state.error}</p>}
      {state.loading ? <p>Loading…</p> : (
        <ul className="history">
          {state.commits.map((c) => (
            <li key={c.sha}>
              <div><strong>{c.message.replace(/^Content: /, '')}</strong><span>{c.by} · {c.date ? new Date(c.date).toLocaleString() : ''}</span></div>
              {isAdmin && <button type="button" className="btn btn--ghost" disabled={!!busy} onClick={() => restore(c)}>{busy === c.sha ? 'Restoring…' : 'Restore this version'}</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
