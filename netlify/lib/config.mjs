// Innstillinger fra miljøvariabler i Netlify (Site configuration → Environment variables).
const env = (k, d) => process.env[k] ?? d;

export const cfg = {
  vippsEnv: env('VIPPS_ENV', 'test'),               // "test" eller "prod"
  clientId: env('VIPPS_CLIENT_ID', ''),
  clientSecret: env('VIPPS_CLIENT_SECRET', ''),
  subscriptionKey: env('VIPPS_SUBSCRIPTION_KEY', ''),
  msn: env('VIPPS_MSN', ''),                         // Merchant Serial Number
  sessionSecret: env('SESSION_SECRET', ''),
  appUrl: (env('APP_URL', '') || env('URL', '')).replace(/\/$/, ''), // Netlify setter URL selv
  priceOre: Number(env('PRICE_ORE', '59000')),       // 590 kr
  productName: env('PRODUCT_NAME', 'Den indre reisen'),
  productDescription: env('PRODUCT_DESCRIPTION', 'Månedlig abonnement. Første måned gratis.'),
};

export const base = () => (cfg.vippsEnv === 'prod' ? 'https://api.vipps.no' : 'https://apitest.vipps.no');

export function missingConfig() {
  const need = { VIPPS_CLIENT_ID: cfg.clientId, VIPPS_CLIENT_SECRET: cfg.clientSecret, VIPPS_SUBSCRIPTION_KEY: cfg.subscriptionKey, VIPPS_MSN: cfg.msn, SESSION_SECRET: cfg.sessionSecret };
  return Object.entries(need).filter(([, v]) => !v).map(([k]) => k);
}
