const encoder = new TextEncoder();
async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function requireAdmin(context) {
  const token = (context.request.headers.get("Cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith("jcs_admin="))?.slice(10);
  if (!token) return null;
  const tokenHash = await digest(token);
  const row = await context.env.DB.prepare("SELECT id FROM admin_sessions WHERE token_hash = ? AND expires_at > ?").bind(tokenHash, new Date().toISOString()).first();
  return row || null;
}
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
export function safeMethod(request) {
  const origin = request.headers.get("Origin");
  return !origin || new URL(origin).host === new URL(request.url).host;
}