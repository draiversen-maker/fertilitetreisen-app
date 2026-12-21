// Lagring av abonnement per Vipps-bruker (sub). Lagrer bare det som trengs for betaling:
// navn, agreementId, status og datoer. Ingen helsedata.
// Bruker Netlify Blobs. Utenfor Netlify (lokal test) brukes minnet.
const mem = new Map();
let blobs = null;

async function store() {
  if (blobs !== null) return blobs;
  try {
    const { getStore } = await import('@netlify/blobs');
    blobs = getStore({ name: 'abonnement', consistency: 'strong' });
  } catch { blobs = false; }
  return blobs;
}

export async function getUser(sub) {
  const s = await store();
  if (!s) return mem.get(sub) ?? null;
  return (await s.get(sub, { type: 'json' })) ?? null;
}

export async function saveUser(sub, data) {
  const s = await store();
  const rec = { ...(await getUser(sub)), ...data, sub, updatedAt: new Date().toISOString() };
  if (!s) mem.set(sub, rec); else await s.setJSON(sub, rec);
  return rec;
}

export async function allUsers() {
  const s = await store();
  if (!s) return [...mem.values()];
  const { blobs: list } = await s.list();
  const out = [];
  for (const b of list) { const r = await s.get(b.key, { type: 'json' }); if (r) out.push(r); }
  return out;
}
