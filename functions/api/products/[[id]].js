import { json, requireAdmin, safeMethod } from "../_auth.js";
export async function onRequestGet(context) {
  const isAdmin = await requireAdmin(context);
  const rows = await context.env.DB.prepare(isAdmin ? "SELECT * FROM products ORDER BY created_at DESC" : "SELECT * FROM products WHERE active = 1 ORDER BY created_at DESC").all();
  return json({ products: rows.results || [] });
}
export async function onRequestPost(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const b = await context.request.json().catch(() => ({}));
  const name = String(b.name || "").trim(), category = String(b.category || "Women");
  const price = b.price_ngn === "" || b.price_ngn == null ? null : Number(b.price_ngn);
  const stock = Number(b.stock || 0);
  if (!name || !["Women","Men","Accessories"].includes(category) || price === null || !Number.isInteger(price) || price < 1 || !Number.isInteger(stock) || stock < 0) return json({ error: "Enter a product name, category, selling price above ₦0 and valid stock quantity." }, 400);
  const id = crypto.randomUUID();
  await context.env.DB.prepare("INSERT INTO products (id,name,category,description,price_ngn,sizes,stock,image_url,active) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,name,category,String(b.description||""),price,JSON.stringify(Array.isArray(b.sizes)?b.sizes:[]),stock,String(b.image_url||""),b.active === false ? 0 : 1).run();
  return json({ ok: true, id }, 201);
}
export async function onRequestPut(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const id = context.params.id, b = await context.request.json().catch(() => ({}));
  const name = String(b.name || "").trim(), category = String(b.category || "Women");
  const price = b.price_ngn === "" || b.price_ngn == null ? null : Number(b.price_ngn), stock = Number(b.stock || 0);
  if (!id || !name || !["Women","Men","Accessories"].includes(category) || price === null || !Number.isInteger(price) || price < 1 || !Number.isInteger(stock) || stock < 0) return json({ error: "Enter a product name, category, selling price above ₦0 and valid stock quantity." }, 400);
  const result = await context.env.DB.prepare("UPDATE products SET name=?,category=?,description=?,price_ngn=?,sizes=?,stock=?,image_url=?,active=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(name,category,String(b.description||""),price,JSON.stringify(Array.isArray(b.sizes)?b.sizes:[]),stock,String(b.image_url||""),b.active === false ? 0 : 1,id).run();
  return json({ ok: true, changes: result.meta.changes });
}
export async function onRequestDelete(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const id = context.params.id;
  if (!id) return json({ error: "Missing product ID" }, 400);
  await context.env.DB.prepare("DELETE FROM products WHERE id=?").bind(id).run();
  return json({ ok: true });
}