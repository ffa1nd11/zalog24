import { json, fail, bodyJson, rateLimit } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return fail('Database is not connected yet. Bind Cloudflare D1 as DB.', 503);
  if (await rateLimit(request, env, 'contact', 8)) {
    return fail('Too many requests from this connection. Please try again later.', 429);
  }

  const d = await bodyJson(request);
  const name = String(d?.name || '').trim();
  const phone = String(d?.phone || '').trim();
  const interest = String(d?.interest || '').trim();
  const message = String(d?.message || '').trim();

  if (name.length < 2 || name.length > 120 || phone.length < 7 || phone.length > 40) {
    return fail('Please enter your name and a valid US phone number.');
  }
  if (/[<>]/.test(name + phone + interest + message)) {
    return fail('Please remove angle brackets (< or >) from your input.');
  }

  await env.DB.prepare(
    'INSERT INTO inquiries (id, name, contact, interest, message, language, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(crypto.randomUUID(), name, phone, interest.slice(0, 120), message.slice(0, 3000), 'en', Date.now()).run();

  return json({ ok: true, message: 'Request saved. Check D1 inquiries for incoming submissions.' }, 201);
}