// Talks to the CMS service. A failed request throws an Error with a plain message.
async function call(method, path, body) {
  let res;
  try {
    res = await fetch(path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(method !== 'GET' ? { 'X-CMS': '1' } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  } catch { throw Object.assign(new Error('Could not reach the CMS. Check your connection.'), { network: true }); }
  if (res.type === 'opaqueredirect' || res.status === 401) throw Object.assign(new Error('Your sign-in has expired. Reload this page to sign in again.'), { expired: true });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Something went wrong (${res.status}).`), { status: res.status, data });
  return data;
}
// Two ways to save: through the Cloudflare service (default), or straight to GitHub from the
// browser (`npm run build:github`, signed in with the editor's own token).
export const MODE = import.meta.env.VITE_BACKEND === 'github' ? 'github' : 'service';
let impl = null;
export const setBackend = (b) => { impl = b; };
const use = (name) => (...a) => impl[name](...a);
export const api = MODE === 'github'
  ? { me: use('me'), content: use('content'), save: use('save'), upload: use('upload'), history: use('history'), restore: use('restore') }
  : {
      me: () => call('GET', '/api/me'),
      content: () => call('GET', '/api/content'),
      save: (body) => call('PUT', '/api/content', body),
      upload: (filename, base64) => call('POST', '/api/upload', { filename, base64 }),
      history: () => call('GET', '/api/history'),
      restore: (sha) => call('POST', '/api/restore', { sha })
    };

// A photo chosen from the computer, as base64 (after a size check).
export function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error('Choose a png, jpg or webp photo.'));
    if (file.size > 4 * 1024 * 1024) return reject(new Error('That photo is over 4 MB. Make it smaller and try again.'));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('The photo could not be read.'));
    r.readAsDataURL(file);
  });
}
