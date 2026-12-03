// Saves files to the GitHub repository through its Git Data API, in ONE commit. Used by the
// Cloudflare service (with its own token) and by the browser (with the editor's token).
const API = 'https://api.github.com';

export class Repo {
  constructor(env, fetchImpl = fetch) {
    this.repo = env.GITHUB_REPO; this.branch = env.GITHUB_BRANCH || 'main'; this.token = env.GITHUB_TOKEN; this.f = fetchImpl;
    if (!this.repo || !this.token) throw Object.assign(new Error('The CMS is not configured: set GITHUB_REPO and GITHUB_TOKEN.'), { status: 503 });
  }
  async call(method, path, body) {
    const res = await this.f(`${API}/repos/${this.repo}${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'lobby-cms', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) throw Object.assign(new Error('GitHub did not accept the access token (it may have expired or been revoked).'), { status: 502, badToken: true });
    if (!res.ok) throw Object.assign(new Error(`GitHub ${res.status}: ${json.message || 'error'}`), { status: res.status === 409 || res.status === 422 ? 409 : 502 });
    return json;
  }
  async head() {
    const ref = await this.call('GET', `/git/ref/heads/${this.branch}`);
    const commit = await this.call('GET', `/git/commits/${ref.object.sha}`);
    return { commit: ref.object.sha, tree: commit.tree.sha };
  }
  async tree(treeSha) { return (await this.call('GET', `/git/trees/${treeSha}?recursive=1`)).tree; }
  async blobText(sha) {
    const b = await this.call('GET', `/git/blobs/${sha}`);
    return new TextDecoder().decode(Uint8Array.from(atob(b.content.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
  }
  async fileAt(treeEntries, path) {
    const e = treeEntries.find((t) => t.path === path && t.type === 'blob');
    return e ? { sha: e.sha, text: await this.blobText(e.sha) } : null;
  }
  // files: [{ path, text } | { path, base64 }] -> new commit sha (fast-forward only)
  async commit(files, message, author, parent) {
    const entries = [];
    for (const f of files) {
      const blob = await this.call('POST', '/git/blobs', f.base64 != null ? { content: f.base64, encoding: 'base64' } : { content: f.text, encoding: 'utf-8' });
      entries.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const tree = await this.call('POST', '/git/trees', { base_tree: parent.tree, tree: entries });
    const commit = await this.call('POST', '/git/commits', { message, tree: tree.sha, parents: [parent.commit], author: { ...author, date: new Date().toISOString() } });
    await this.call('PATCH', `/git/refs/heads/${this.branch}`, { sha: commit.sha, force: false });
    return commit.sha;
  }
  async history(path, n = 30) {
    const list = await this.call('GET', `/commits?sha=${encodeURIComponent(this.branch)}&path=${encodeURIComponent(path)}&per_page=${n}`);
    return list.map((c) => ({ sha: c.sha, message: String(c.commit.message).split('\n')[0], by: c.commit.author && c.commit.author.name, date: c.commit.author && c.commit.author.date }));
  }
}
