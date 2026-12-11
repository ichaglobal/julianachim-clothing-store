import { requireAdmin, json } from "../_auth.js";
export async function onRequestGet(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  const { results } = await context.env.DB.prepare("SELECT COUNT(*) AS unique_visitors FROM (SELECT visitor_hash FROM analytics_visitors_daily GROUP BY visitor_hash)").all();
  const total = await context.env.DB.prepare("SELECT page_views FROM analytics_totals WHERE id = 1").first();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const todayStats = await context.env.DB.prepare("SELECT COUNT(*) AS unique_visitors FROM analytics_visitors_daily WHERE visit_date = ?").bind(today).first();
  return json({ page_views: total?.page_views || 0, unique_visitors: results?.[0]?.unique_visitors || 0, today_visitors: todayStats?.unique_visitors || 0, date: today });
}
