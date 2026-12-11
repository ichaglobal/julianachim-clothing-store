import { json, requireAdmin, safeMethod } from "../_auth.js";
export async function onRequestPost(context) {
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const token = (context.request.headers.get("Cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith("jcs_admin="))?.slice(10);
  if (token) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const hash = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
    await context.env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(hash).run();
  }
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Set-Cookie": "jcs_admin=; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=0" } });
}