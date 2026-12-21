// GET /api/me – hvem er logget inn, og hvordan står det til med abonnementet
import { getSession } from '../lib/session.mjs';
import { getUser, saveUser } from '../lib/store.mjs';
import { getAgreement } from '../lib/vipps.mjs';
import { cfg, missingConfig } from '../lib/config.mjs';
import { json } from '../lib/http.mjs';

export default async req => {
  const configured = missingConfig().length === 0;
  const s = getSession(req);
  if (!s) return json({ api: true, configured, user: null, sub: null, price: cfg.priceOre / 100 });
  let u = await getUser(s.sub);
  // Sjekk med Vipps hvis avtalen venter på godkjenning
  if (u?.agreementId && u.status === 'PENDING') {
    try { const a = await getAgreement(u.agreementId); if (a.status !== u.status) u = await saveUser(s.sub, { status: a.status }); }
    catch (e) { console.error('me', e.message); }
  }
  const masked = s.phone ? `+${s.phone.slice(0, 2)} ••• •• ${s.phone.slice(-3)}` : '';
  return json({
    api: true, configured,
    user: { name: s.name, phone: masked },
    trialAvailable: !u?.trialUsed,
    sub: u?.agreementId ? { status: u.status, startedAt: u.startedAt, firstDue: u.firstDue, nextDue: u.nextDue, trial: !!u.trial, accessUntil: u.accessUntil || null } : null,
    price: cfg.priceOre / 100,
  });
};
export const config = { path: '/api/me' };
