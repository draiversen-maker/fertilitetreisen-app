// GET /api/login – sender brukeren til Vipps for innlogging
import { authorizeUrl } from '../lib/vipps.mjs';
import { cookie, randomToken } from '../lib/session.mjs';
import { appUrl, notConfigured, redirect } from '../lib/http.mjs';

export default async req => {
  const nc = notConfigured(); if (nc) return nc;
  const state = randomToken();
  return redirect(authorizeUrl(state, `${appUrl(req)}/api/callback`), [cookie('dir_state', state, 600)]);
};
export const config = { path: '/api/login' };
