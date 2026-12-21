// Tester hele Vipps-flyten mot en falsk Vipps (ingen ekte kall).
import { test } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, {
  VIPPS_CLIENT_ID: 'cid', VIPPS_CLIENT_SECRET: 'sec', VIPPS_SUBSCRIPTION_KEY: 'key', VIPPS_MSN: '123456',
  SESSION_SECRET: 'test-hemmelighet', APP_URL: 'https://app.test', PRICE_ORE: '59000',
});

const calls = [];
let agreementStatus = 'PENDING';
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url), method = opts.method || 'GET';
  calls.push({ u, method, headers: opts.headers, body: opts.body });
  const ok = b => new Response(JSON.stringify(b), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (u.endsWith('/oauth2/token')) return ok({ access_token: 'login-token' });
  if (u.includes('/vipps-userinfo-api/userinfo')) return ok({ sub: 'sub-1', name: 'Kari Nordmann', phone_number: '4712345678', email: 'kari@example.no' });
  if (u.endsWith('/accesstoken/get')) return ok({ access_token: 'rec-token' });
  if (u.endsWith('/recurring/v3/agreements') && method === 'POST') return ok({ agreementId: 'agr_1', vippsConfirmationUrl: 'https://apitest.vipps.no/confirm/agr_1' });
  if (u.includes('/recurring/v3/agreements/agr_1/charges')) return ok({ chargeId: 'chr_1' });
  if (u.endsWith('/recurring/v3/agreements/agr_1') && method === 'PATCH') { agreementStatus = 'STOPPED'; return new Response(null, { status: 204 }); }
  if (u.endsWith('/recurring/v3/agreements/agr_1')) return ok({ status: agreementStatus });
  return new Response('ukjent', { status: 404 });
};

const fn = async name => (await import(`../netlify/functions/${name}.mjs`)).default;
const cookiesOf = res => res.headers.getSetCookie().map(c => c.split(';')[0]).filter(c => !c.endsWith('='));
let jar = [];
const req = (path, { method = 'GET', cookies = jar } = {}) =>
  new Request(`https://app.test${path}`, { method, headers: { cookie: cookies.join('; '), origin: 'https://app.test' }, body: method === 'POST' ? '{}' : undefined });

test('innlogging med Vipps gir innlogget bruker', async () => {
  const res = await (await fn('login'))(req('/api/login'));
  assert.equal(res.status, 302);
  const loc = new URL(res.headers.get('location'));
  assert.equal(loc.origin, 'https://apitest.vipps.no');
  assert.equal(loc.searchParams.get('redirect_uri'), 'https://app.test/api/callback');
  assert.match(loc.searchParams.get('scope'), /openid/);
  const state = loc.searchParams.get('state');
  jar = cookiesOf(res);

  const bad = await (await fn('callback'))(req(`/api/callback?code=x&state=feil`));
  assert.match(bad.headers.get('location'), /#vipps-feil$/);

  const cb = await (await fn('callback'))(req(`/api/callback?code=abc&state=${state}`));
  assert.match(cb.headers.get('location'), /#innlogget$/);
  jar = cookiesOf(cb);
  const me = await (await (await fn('me'))(req('/api/me'))).json();
  assert.equal(me.user.name, 'Kari Nordmann');
  assert.equal(me.user.phone, '+47 ••• •• 678');
  assert.equal(me.trialAvailable, true);
  assert.equal(me.price, 590);
});

test('abonnement med gratis første måned', async () => {
  const res = await (await fn('subscribe'))(req('/api/subscribe', { method: 'POST' }));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).url, 'https://apitest.vipps.no/confirm/agr_1');
  const c = calls.find(c => c.u.endsWith('/recurring/v3/agreements') && c.method === 'POST');
  const body = JSON.parse(c.body);
  assert.deepEqual(body.pricing, { amount: 59000, currency: 'NOK' });
  assert.deepEqual(body.interval, { unit: 'MONTH', count: 1 });
  assert.deepEqual(body.campaign, { type: 'PERIOD_CAMPAIGN', price: 0, period: { unit: 'MONTH', count: 1 } });
  assert.equal(body.phoneNumber, '4712345678');
  assert.ok(c.headers['Idempotency-Key']);
  assert.equal(c.headers['Merchant-Serial-Number'], '123456');

  agreementStatus = 'ACTIVE';
  const back = await (await fn('subscribed'))(req('/api/subscribed?ref=x'));
  assert.match(back.headers.get('location'), /#abonnement-ok$/);
  const me = await (await (await fn('me'))(req('/api/me'))).json();
  assert.equal(me.sub.status, 'ACTIVE');
  assert.equal(me.sub.trial, true);
  assert.equal(me.trialAvailable, false);
  const due = new Date(me.sub.firstDue);
  const days = (due - Date.now()) / 864e5;
  assert.ok(days > 26 && days < 32, `første trekk om ca. én måned, fikk ${me.sub.firstDue}`);
});

test('daglig jobb lager trekk to-tre dager før forfall, og bare én gang', async () => {
  const { runCharges } = await import('../netlify/functions/charges-daily.mjs');
  const me = await (await (await fn('me'))(req('/api/me'))).json();
  const due = new Date(me.sub.firstDue + 'T00:00:00Z');
  assert.equal((await runCharges(new Date(due - 10 * 864e5))).created, 0);
  const r = await runCharges(new Date(due - 3 * 864e5));
  assert.equal(r.created, 1);
  const c = calls.filter(c => c.u.includes('/charges'));
  assert.equal(c.length, 1);
  const body = JSON.parse(c[0].body);
  assert.equal(body.amount, 59000);
  assert.equal(body.due, me.sub.firstDue);
  assert.equal(body.transactionType, 'DIRECT_CAPTURE');
  assert.equal((await runCharges(new Date(due - 2 * 864e5))).created, 0);
  const after = await (await (await fn('me'))(req('/api/me'))).json();
  assert.notEqual(after.sub.nextDue, me.sub.firstDue);
});

test('stopp abonnement', async () => {
  const res = await (await fn('stop'))(req('/api/stop', { method: 'POST' }));
  assert.equal(res.status, 200);
  const me = await (await (await fn('me'))(req('/api/me'))).json();
  assert.equal(me.sub.status, 'STOPPED');
  assert.ok(me.sub.accessUntil);
});

test('ny avtale etter stopp gir ikke ny gratismåned', async () => {
  await (await fn('subscribe'))(req('/api/subscribe', { method: 'POST' }));
  const c = calls.filter(c => c.u.endsWith('/recurring/v3/agreements') && c.method === 'POST').at(-1);
  assert.equal(JSON.parse(c.body).campaign, undefined);
});

test('uten innlogging kan man ikke starte abonnement', async () => {
  const res = await (await fn('subscribe'))(req('/api/subscribe', { method: 'POST', cookies: [] }));
  assert.equal(res.status, 401);
});
