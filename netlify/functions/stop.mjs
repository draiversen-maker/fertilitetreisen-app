// POST /api/stop – stopper abonnementet. Brukeren beholder tilgang ut perioden som er betalt eller gratis.
import { getSession } from '../lib/session.mjs';
import { getUser, saveUser } from '../lib/store.mjs';
import { stopAgreement } from '../lib/vipps.mjs';
import { json, notConfigured, sameOrigin } from '../lib/http.mjs';

export default async req => {
  if (req.method !== 'POST' || !sameOrigin(req)) return json({ error: 'not_allowed' }, 405);
  const nc = notConfigured(); if (nc) return nc;
  const s = getSession(req);
  if (!s) return json({ error: 'not_logged_in' }, 401);
  const u = await getUser(s.sub);
  if (!u?.agreementId) return json({ error: 'no_agreement' }, 404);
  try {
    await stopAgreement(u.agreementId);
    const rec = await saveUser(s.sub, { status: 'STOPPED', accessUntil: u.nextDue || null });
    return json({ ok: true, accessUntil: rec.accessUntil });
  } catch (e) {
    console.error('stop', e.message);
    return json({ error: 'vipps_error' }, 502);
  }
};
export const config = { path: '/api/stop' };
