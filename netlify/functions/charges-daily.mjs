// Kjører hver dag: oppretter månedlige trekk i Vipps og oppdaterer status.
// Vipps krever at et trekk opprettes minst to dager før forfall.
import { allUsers, saveUser } from '../lib/store.mjs';
import { createCharge, getAgreement } from '../lib/vipps.mjs';
import { missingConfig, cfg } from '../lib/config.mjs';
import { addMonths, ymd } from '../lib/http.mjs';

const DAY = 864e5;

export async function runCharges(now = new Date()) {
  const result = { created: 0, synced: 0, errors: 0 };
  for (const u of await allUsers()) {
    if (!u.agreementId || !['ACTIVE', 'PENDING'].includes(u.status)) continue;
    try {
      const a = await getAgreement(u.agreementId);
      if (a.status !== u.status) {
        await saveUser(u.sub, { status: a.status, accessUntil: a.status === 'STOPPED' ? u.nextDue || null : null });
        result.synced++;
        if (a.status !== 'ACTIVE') continue;
      }
      if (!u.nextDue) continue;
      const daysLeft = (new Date(u.nextDue + 'T00:00:00Z') - now) / DAY;
      if (daysLeft > 3 || u.lastChargeDue === u.nextDue) continue;
      // Er vi for sent ute, flyttes forfall til tidligste lovlige dato
      const due = daysLeft < 2 ? ymd(new Date(now.getTime() + 2 * DAY)) : u.nextDue;
      await createCharge(u.agreementId, { due, description: `${cfg.productName} – ${due.slice(0, 7)}` });
      await saveUser(u.sub, { lastChargeDue: u.nextDue, nextDue: ymd(addMonths(u.nextDue + 'T00:00:00Z', 1)) });
      result.created++;
    } catch (e) {
      result.errors++;
      console.error('charge', u.sub?.slice(0, 6), e.message, JSON.stringify(e.body));
    }
  }
  return result;
}

export default async () => {
  if (missingConfig().length) { console.log('Vipps er ikke satt opp ennå'); return new Response('not configured'); }
  const r = await runCharges();
  console.log('trekk', r);
  return new Response(JSON.stringify(r));
};
export const config = { schedule: '0 6 * * *' }; // hver dag kl. 06 UTC
