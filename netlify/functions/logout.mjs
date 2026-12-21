// POST /api/logout
import { clearSession } from '../lib/session.mjs';
export default async () => new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json', 'Set-Cookie': clearSession() } });
export const config = { path: '/api/logout' };
