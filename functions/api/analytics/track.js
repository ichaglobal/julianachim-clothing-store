function lagosDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
async function hash(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function onRequestPost({ request, env }) {
  try {
    const cookie = request.headers.get("Cookie") || "";
    let visitor = cookie.split(";").map(v => v.trim()).find(v => v.startsWith("jcs_visitor="))?.slice(12);
    const isNew = !visitor;
    if (isNew) visitor = crypto.randomUUID();
    const visitorHash = await hash(visitor);
    const today = lagosDate();
    await env.DB.prepare("UPDATE analytics_totals SET page_views = page_views + 1 WHERE id = 1").run();
    await env.DB.prepare("INSERT OR IGNORE INTO analytics_visitors_daily (visit_date, visitor_hash) VALUES (?, ?)").bind(today, visitorHash).run();
    const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
    if (isNew) headers["Set-Cookie"] = "jcs_visitor=" + visitor + "; Max-Age=31536000; Path=/; Secure; HttpOnly; SameSite=Lax";
    return new Response(JSON.stringify({ ok: true }), { headers });
  } catch {
    return new Response(JSON.stringify({ ok: false }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}
