// GET /api/callback – Vipps sender brukeren tilbake hit etter innlogging
import { exchangeCode, loginUserinfo } from '../lib/vipps.mjs';
import { readCookie, sessionCookie, cookie } from '../lib/session.mjs';
import { getUser, saveUser } from '../lib/store.mjs';
import { appUrl, notConfigured, redirect } from '../lib/http.mjs';

export default async req => {
  const nc = notConfigured(); if (nc) return nc;
  const url = new URL(req.url), app = appUrl(req);
  const state = url.searchParams.get('state'), code = url.searchParams.get('code');
  if (url.searchParams.get('error') || !code) return redirect(`${app}/#vipps-avbrutt`, [cookie('dir_state', '', 0)]);
  if (!state || state !== readCookie(req, 'dir_state')) return redirect(`${app}/#vipps-feil`, [cookie('dir_state', '', 0)]);
  try {
    const tok = await exchangeCode(code, `${app}/api/callback`);
    const info = await loginUserinfo(tok.access_token);
    const name = info.name || [info.given_name, info.family_name].filter(Boolean).join(' ');
    const phone = String(info.phone_number || '').replace(/\D/g, '');
    const prev = await getUser(info.sub);
    await saveUser(info.sub, { name, phone, email: info.email || null, firstLogin: prev?.firstLogin || new Date().toISOString() });
    return redirect(`${app}/#innlogget`, [cookie('dir_state', '', 0), sessionCookie({ sub: info.sub, name, phone })]);
  } catch (e) {
    console.error('callback', e.message, e.body);
    return redirect(`${app}/#vipps-feil`, [cookie('dir_state', '', 0)]);
  }
};
export const config = { path: '/api/callback' };
