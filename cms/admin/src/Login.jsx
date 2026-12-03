import React, { useState } from 'react';

// GitHub-only mode: each editor pastes their own fine-grained token once.
export default function Login({ repo, onToken, problem }) {
  const [token, setToken] = useState(''), [remember, setRemember] = useState(false);
  return (
    <main className="center">
      <h1>Lobby content</h1>
      <p>Sign in with your GitHub access token to edit the kiosk and phone page content.</p>
      {problem && <p className="note note--error" role="alert">{problem}</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (token.trim()) onToken(token.trim(), remember); }} className="card">
        <label htmlFor="tok" className="label">GitHub access token</label>
        <input id="tok" type="password" autoComplete="off" spellCheck="false" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" />
        <div className="check"><input id="rem" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /><label htmlFor="rem">Remember it on this computer</label><p className="hint">Off: you sign in again each time you open this page. Only tick this on your own computer.</p></div>
        <button className="btn" type="submit" disabled={!token.trim()}>Sign in</button>
      </form>
      <details>
        <summary>How do I get a token?</summary>
        <ol>
          <li>Be signed in to GitHub with an account that has write access to <code>{repo}</code>.</li>
          <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token</a>.</li>
          <li>Give it a name, choose an expiry, and under <em>Repository access</em> pick <em>Only select repositories</em> and choose <code>{repo}</code>.</li>
          <li>Under <em>Permissions → Repository permissions</em>, set <strong>Contents</strong> to <strong>Read and write</strong>.</li>
          <li>Generate it, copy it, and paste it above. GitHub shows it only once.</li>
        </ol>
        <p className="hint">The token stays in this browser and is sent only to GitHub.</p>
      </details>
    </main>
  );
}
