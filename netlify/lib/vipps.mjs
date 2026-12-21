// Kall mot Vipps MobilePay: Login (OIDC), Access Token, Recurring API v3.
import { randomUUID } from 'node:crypto';
import { cfg, base } from './config.mjs';

const system = {
  'Vipps-System-Name': 'den-indre-reisen',
  'Vipps-System-Version': '1.0.0',
  'Vipps-System-Plugin-Name': 'netlify-functions',
  'Vipps-System-Plugin-Version': '1.0.0',
};

async function call(url, opts, what) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const err = new Error(`${what} feilet (${res.status})`);
    err.status = res.status; err.body = body;
    throw err;
  }
  return body;
}

// ----- Login -----
export function authorizeUrl(state, redirectUri) {
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    response_type: 'code',
    scope: 'openid name phoneNumber email',
    state,
    redirect_uri: redirectUri,
  });
  return `${base()}/access-management-1.0/access/oauth2/auth?${q}`;
}

export async function exchangeCode(code, redirectUri) {
  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
  return call(`${base()}/access-management-1.0/access/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${basic}`, 'Merchant-Serial-Number': cfg.msn, ...system },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }),
  }, 'Vipps-innlogging');
}

export async function loginUserinfo(accessToken) {
  return call(`${base()}/vipps-userinfo-api/userinfo/`, {
    headers: { Authorization: `Bearer ${accessToken}`, 'Ocp-Apim-Subscription-Key': cfg.subscriptionKey, 'Merchant-Serial-Number': cfg.msn, ...system },
  }, 'Henting av brukerinfo');
}

// ----- Access token for Recurring -----
let cached = { token: null, until: 0 };
export async function accessToken() {
  if (cached.token && Date.now() < cached.until) return cached.token;
  const r = await call(`${base()}/accesstoken/get`, {
    method: 'POST',
    headers: { client_id: cfg.clientId, client_secret: cfg.clientSecret, 'Ocp-Apim-Subscription-Key': cfg.subscriptionKey, 'Merchant-Serial-Number': cfg.msn, ...system },
  }, 'Tilgangsnøkkel');
  cached = { token: r.access_token, until: Date.now() + 50 * 60 * 1000 };
  return cached.token;
}

async function recurring(path, { method = 'GET', body, idempotencyKey } = {}) {
  const headers = {
    Authorization: `Bearer ${await accessToken()}`,
    'Ocp-Apim-Subscription-Key': cfg.subscriptionKey,
    'Merchant-Serial-Number': cfg.msn,
    'Content-Type': 'application/json',
    ...system,
  };
  if (method !== 'GET') headers['Idempotency-Key'] = idempotencyKey || randomUUID();
  return call(`${base()}/recurring/v3${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }, `Vipps ${method} ${path.split('/')[1]}`);
}

// Avtale: 590 kr per måned. Første måned gratis (periodekampanje) hvis brukeren ikke har hatt den før.
export function agreementBody({ phoneNumber, withTrial, redirectUrl, agreementUrl }) {
  const body = {
    pricing: { amount: cfg.priceOre, currency: 'NOK' },
    interval: { unit: 'MONTH', count: 1 },
    merchantRedirectUrl: redirectUrl,
    merchantAgreementUrl: agreementUrl,
    productName: cfg.productName,
    productDescription: cfg.productDescription,
  };
  if (phoneNumber) body.phoneNumber = phoneNumber;
  if (withTrial) body.campaign = { type: 'PERIOD_CAMPAIGN', price: 0, period: { unit: 'MONTH', count: 1 } };
  return body;
}

export const createAgreement = (body, key) => recurring('/agreements', { method: 'POST', body, idempotencyKey: key });
export const getAgreement = id => recurring(`/agreements/${encodeURIComponent(id)}`);
export const stopAgreement = id => recurring(`/agreements/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status: 'STOPPED' } });
export const createCharge = (id, { due, description }) => recurring(`/agreements/${encodeURIComponent(id)}/charges`, {
  method: 'POST',
  idempotencyKey: `${id}-${due}`,
  body: { amount: cfg.priceOre, description, due, retryDays: 5, transactionType: 'DIRECT_CAPTURE' },
});
