import { cfg, missingConfig } from './config.mjs';

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

export const redirect = (location, cookies = []) => {
  const h = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers: h });
};

export const appUrl = req => cfg.appUrl || new URL(req.url).origin;

export function notConfigured() {
  const m = missingConfig();
  return m.length ? json({ error: 'not_configured', missing: m }, 503) : null;
}

// Godtar bare POST fra appens egen side
export function sameOrigin(req) {
  const o = req.headers.get('origin');
  return !o || o === new URL(req.url).origin || o === cfg.appUrl;
}

// Datoer: neste trekk én måned frem i tid, som YYYY-MM-DD
export function addMonths(date, n) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}
export const ymd = d => new Date(d).toISOString().slice(0, 10);
