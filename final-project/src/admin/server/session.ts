// Admin sign-in: one password (ADMIN_PASSWORD) and a signed, http-only session cookie.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { env } from './env';

export const COOKIE = 'mm_admin';
const HOURS = 12;

const secret = () => env('ADMIN_SESSION_SECRET') || createHash('sha256').update(`mercymed-admin:${env('ADMIN_PASSWORD')}:${env('GITHUB_TOKEN')}`).digest('hex');
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');

/** The password to compare against. Locally (no GitHub token, dev server) it defaults to "admin". */
export function expectedPassword(local: boolean) {
  return env('ADMIN_PASSWORD') || (local ? 'admin' : '');
}

export function passwordMatches(given: string, expected: string) {
  if (!expected) return false;
  const a = createHash('sha256').update(String(given)).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export function makeToken() {
  const payload = b64url(JSON.stringify({ v: 1, exp: Date.now() + HOURS * 3600_000 }));
  return `${payload}.${sign(payload)}`;
}

export function tokenValid(token: string | undefined | null) {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const good = sign(payload);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof exp === 'number' && exp > Date.now();
  } catch { return false; }
}

export function cookieHeader(value: string, secure: boolean, maxAge = HOURS * 3600) {
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function readCookie(header: string | null) {
  if (!header) return null;
  for (const part of header.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === COOKIE) return part.slice(i + 1);
  }
  return null;
}

// A few wrong passwords from one address slow it down (per server instance; good enough against guessing by hand)
const fails = new Map<string, { n: number; t: number }>();
export function tooManyAttempts(ip: string) {
  const f = fails.get(ip);
  return !!f && f.n >= 6 && Date.now() - f.t < 10 * 60_000;
}
export function noteFailure(ip: string) {
  const f = fails.get(ip);
  const fresh = !f || Date.now() - f.t > 10 * 60_000;
  fails.set(ip, { n: fresh ? 1 : f!.n + 1, t: Date.now() });
}
export function clearFailures(ip: string) { fails.delete(ip); }
