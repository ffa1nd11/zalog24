import { json, fail, secureCookie, sha256, passwordHash, randomToken, bodyJson, rateLimit } from '../../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return fail('Database is not connected yet. Bind Cloudflare D1 as DB.', 503);
  if (await rateLimit(request, env, 'register', 8)) {
    return fail('Too many registration attempts. Please wait 15 minutes and try again.', 429);
  }

  const data = await bodyJson(request);
  const email = String(data?.email || '').trim().toLowerCase();
  const password = String(data?.password || '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return fail('Please enter a valid email address.');
  }
  if (password.length < 8 || password.length > 128) {
    return fail('Password must be between 8 and 128 characters.');
  }

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return fail('This email is already registered. Please sign in instead.', 409);
  }

  const id = randomToken(16);
  const salt = randomToken(16);
  const hash = await passwordHash(password, salt);

  try {
    await env.DB.prepare('INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, email, hash, salt, Date.now())
      .run();
  } catch {
    return fail('Could not create account. Please check your D1 database setup.', 500);
  }

  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), id, Date.now() + 14 * 24 * 60 * 60 * 1000, Date.now())
    .run();

  return json({ user: { id, email } }, 201, { 'set-cookie': secureCookie(token) });
}
