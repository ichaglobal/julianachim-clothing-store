import { json, requireAdmin, safeMethod } from "../_auth.js";
export async function onRequestGet(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  const rows = await context.env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
  return json({ orders: rows.results || [] });
}
export async function onRequestPut(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const id=context.params.id, b=await context.request.json().catch(()=>({}));
  if (!id || !["pending","confirmed","shipped","completed","cancelled"].includes(b.status)) return json({error:"Invalid order status."},400);
  await context.env.DB.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(b.status,id).run();
  return json({ok:true});
}