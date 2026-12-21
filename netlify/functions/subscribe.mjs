// POST /api/subscribe – lager en fast betalingsavtale i Vipps og returnerer lenken brukeren godkjenner i
import { randomUUID } from 'node:crypto';
import { getSession } from '../lib/session.mjs';
import { getUser, saveUser } from '../lib/store.mjs';
import { agreementBody, createAgreement } from '../lib/vipps.mjs';
import { appUrl, json, notConfigured, sameOrigin } from '../lib/http.mjs';

export default async req => {
  if (req.method !== 'POST' || !sameOrigin(req)) return json({ error: 'not_allowed' }, 405);
  const nc = notConfigured(); if (nc) return nc;
  const s = getSession(req);
  if (!s) return json({ error: 'not_logged_in' }, 401);
  const u = await getUser(s.sub);
  if (u?.status === 'ACTIVE') return json({ error: 'already_active' }, 409);
  const app = appUrl(req);
  const withTrial = !u?.trialUsed; // én gratis måned per person
  const ref = randomUUID();
  try {
    const r = await createAgreement(agreementBody({
      phoneNumber: s.phone || undefined,
      withTrial,
      redirectUrl: `${app}/api/subscribed?ref=${ref}`,
      agreementUrl: `${app}/#innstillinger`,
    }), ref);
    await saveUser(s.sub, { agreementId: r.agreementId, status: 'PENDING', ref, trial: withTrial });
    return json({ url: r.vippsConfirmationUrl });
  } catch (e) {
    console.error('subscribe', e.message, JSON.stringify(e.body));
    return json({ error: 'vipps_error' }, 502);
  }
};
export const config = { path: '/api/subscribe' };
