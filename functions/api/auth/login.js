import { json, fail, secureCookie, sha256, passwordHash, randomToken, bodyJson, rateLimit } from '../../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return fail('Database is not connected yet. Bind Cloudflare D1 as DB.', 503);
  if (await rateLimit(request, env, 'login', 12)) {
    return fail('Too many sign-in attempts. Please wait 15 minutes and try again.', 429);
  }

  const data = await bodyJson(request);
  const email = String(data?.email || '').trim().toLowerCase();
  const password = String(data?.password || '');

  const user = await env.DB.prepare('SELECT id, email, password_hash, password_salt FROM users WHERE email = ?')
    .bind(email)
    .first();

  if (!user || (await passwordHash(password, user.password_salt)) !== user.password_hash) {
    return fail('Invalid email or password.', 401);
  }

  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), user.id, Date.now() + 14 * 24 * 60 * 60 * 1000, Date.now())
    .run();

  return json({ user: { id: user.id, email: user.email } }, 200, { 'set-cookie': secureCookie(token) });
}