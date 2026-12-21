// Signert informasjonskapsel (cookie) med innlogget bruker. Ingen helsedata.
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { cfg } from './config.mjs';

const NAME = 'dir_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dager

const b64 = s => Buffer.from(s).toString('base64url');
const sign = data => createHmac('sha256', cfg.sessionSecret).update(data).digest('base64url');

export function readCookie(req, name) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

export function cookie(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function getSession(req) {
  const v = readCookie(req, NAME);
  if (!v || !cfg.sessionSecret) return null;
  const [data, sig] = v.split('.');
  if (!data || !sig) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(data));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(data, 'base64url').toString());
    return s.exp > Date.now() / 1000 ? s : null;
  } catch { return null; }
}

export function sessionCookie(payload) {
  const data = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + MAX_AGE }));
  return cookie(NAME, `${data}.${sign(data)}`, MAX_AGE);
}

export const clearSession = () => cookie(NAME, '', 0);
export const randomToken = () => randomBytes(24).toString('base64url');
