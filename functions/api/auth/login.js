import { json, safeMethod } from "../_auth.js";
const enc = new TextEncoder();
async function hash(value) {
  const bytes = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function onRequestPost(context) {
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const body = await context.request.json().catch(() => ({}));
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!context.env.ADMIN_USERNAME || !context.env.ADMIN_PASSWORD) return json({ error: "Admin login is not configured yet." }, 503);
  if (username !== context.env.ADMIN_USERNAME || password !== context.env.ADMIN_PASSWORD) {
    await new Promise(resolve => setTimeout(resolve, 700));
    return json({ error: "Incorrect username or password." }, 401);
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");
  const tokenHash = await hash(token);
  const id = crypto.randomUUID();
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await context.env.DB.prepare("INSERT INTO admin_sessions (id, token_hash, expires_at) VALUES (?, ?, ?)").bind(id, tokenHash, expires).run();
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Set-Cookie": `jcs_admin=${token}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=604800` } });
}