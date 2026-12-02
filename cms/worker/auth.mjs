// Who is calling? Staff sign in through Cloudflare Access (an email one-time code, or
// the organisation's single sign-on), so this service stores no passwords. Access
// puts a signed token in the Cf-Access-Jwt-Assertion header; it is checked here
// (signature, audience, issuer, expiry) before anything is read or saved.

const b64urlToBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const parseJson = (b64) => JSON.parse(new TextDecoder().decode(b64urlToBytes(b64)));

let jwksCache = { at: 0, keys: null };
async function getKeys(env, fetchImpl) {
  if (env.ACCESS_JWKS_OVERRIDE) return JSON.parse(env.ACCESS_JWKS_OVERRIDE).keys;   // tests only
  if (jwksCache.keys && Date.now() - jwksCache.at < 3600_000) return jwksCache.keys;
  const res = await fetchImpl(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error('could not load the Access keys');
  jwksCache = { at: Date.now(), keys: (await res.json()).keys };
  return jwksCache.keys;
}

export const adminList = (env) => String(env.ADMINS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

// -> { email, role: 'admin' | 'editor' } or throws an Error with .status
export async function identify(request, env, fetchImpl = fetch) {
  const fail = (status, message) => Object.assign(new Error(message), { status });
  if (env.INSECURE_DEV_EMAIL) {   // local development only; never set in production
    const email = env.INSECURE_DEV_EMAIL.toLowerCase();
    return { email, role: adminList(env).includes(email) ? 'admin' : 'editor' };
  }
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) throw fail(503, 'The CMS is not configured: set ACCESS_TEAM_DOMAIN and ACCESS_AUD (see cms/README.md).');
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) throw fail(401, 'Sign in required.');
  const parts = token.split('.');
  if (parts.length !== 3) throw fail(401, 'Bad token.');
  let header, claims;
  try { header = parseJson(parts[0]); claims = parseJson(parts[1]); } catch { throw fail(401, 'Bad token.'); }
  if (header.alg !== 'RS256') throw fail(401, 'Bad token.');
  const jwk = (await getKeys(env, fetchImpl)).find((k) => k.kid === header.kid);
  if (!jwk) throw fail(401, 'Unknown signing key.');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw fail(401, 'Bad signature.');
  const now = Math.floor(Date.now() / 1000);
  const aud = [].concat(claims.aud || []);
  if (!aud.includes(env.ACCESS_AUD)) throw fail(401, 'Wrong audience.');
  if (claims.iss !== `https://${env.ACCESS_TEAM_DOMAIN}`) throw fail(401, 'Wrong issuer.');
  if (typeof claims.exp !== 'number' || claims.exp < now) throw fail(401, 'Session expired.');
  if (typeof claims.nbf === 'number' && claims.nbf > now + 60) throw fail(401, 'Token not valid yet.');
  const email = String(claims.email || '').toLowerCase();
  if (!email) throw fail(401, 'No email in the token.');
  return { email, role: adminList(env).includes(email) ? 'admin' : 'editor' };
}
