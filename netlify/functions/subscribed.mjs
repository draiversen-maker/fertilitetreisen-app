// GET /api/subscribed – Vipps sender brukeren hit etter at avtalen er godkjent eller avvist
import { getSession } from '../lib/session.mjs';
import { getUser, saveUser } from '../lib/store.mjs';
import { getAgreement } from '../lib/vipps.mjs';
import { addMonths, appUrl, redirect, ymd } from '../lib/http.mjs';

export default async req => {
  const app = appUrl(req);
  const s = getSession(req);
  if (!s) return redirect(`${app}/#idag`);
  const u = await getUser(s.sub);
  if (!u?.agreementId) return redirect(`${app}/#idag`);
  try {
    const a = await getAgreement(u.agreementId);
    if (a.status === 'ACTIVE') {
      const start = new Date();
      // Med gratis måned: første trekk om én måned. Uten: første trekk så snart Vipps tillater (om to dager).
      const firstDue = u.trial ? ymd(addMonths(start, 1)) : ymd(new Date(Date.now() + 2 * 864e5));
      await saveUser(s.sub, { status: 'ACTIVE', startedAt: start.toISOString(), firstDue, nextDue: firstDue, trialUsed: true, accessUntil: null });
      return redirect(`${app}/#abonnement-ok`);
    }
    await saveUser(s.sub, { status: a.status });
    return redirect(`${app}/#abonnement-avbrutt`);
  } catch (e) {
    console.error('subscribed', e.message);
    return redirect(`${app}/#abonnement-avbrutt`);
  }
};
export const config = { path: '/api/subscribed' };
