import { json, requireAdmin, safeMethod } from "../_auth.js";

export async function onRequestGet(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  const rows = await context.env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
  return json({ orders: rows.results || [] });
}

// Public customer checkout. Prices and stock are always re-read from D1; never trust browser totals.
export async function onRequestPost(context) {
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const b = await context.request.json().catch(() => ({}));
  const customer = String(b.customer_name || "").trim().slice(0, 100);
  const phone = String(b.phone || "").trim();
  const delivery = String(b.delivery_method || "pickup");
  const address = String(b.address || "").trim().slice(0, 500);
  const customerNotes = String(b.customer_notes || "").trim().slice(0, 500);
  const items = Array.isArray(b.items) ? b.items : [];
  if (customer.length < 2 || !/^\+?[0-9 ()-]{7,20}$/.test(phone) || !["pickup", "delivery"].includes(delivery) || (delivery === "delivery" && address.length < 8) || !items.length || items.length > 20) {
    return json({ error: "Please enter your name, a valid phone number, delivery details and at least one item." }, 400);
  }
  const clean = [];
  let total = 0;
  for (const item of items) {
    const id = String(item.product_id || "");
    const quantity = Number(item.quantity);
    const size = String(item.size || "").trim().slice(0, 30);
    if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return json({ error: "One of the item quantities is invalid." }, 400);
    const product = await context.env.DB.prepare("SELECT id,name,price_ngn,sizes,stock,active FROM products WHERE id=?").bind(id).first();
    if (!product || product.active !== 1) return json({ error: "A selected product is no longer available. Please refresh the shop." }, 409);
    if (!Number.isInteger(Number(product.stock)) || Number(product.stock) < quantity) return json({ error: product.name + " does not have enough stock for that quantity." }, 409);
    let availableSizes = [];
    try { availableSizes = JSON.parse(product.sizes || "[]"); } catch {}
    if (availableSizes.length && (!size || !availableSizes.includes(size))) return json({ error: "Please select an available size for " + product.name + "." }, 400);
    const unitPrice = Number(product.price_ngn);
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 1) return json({ error: product.name + " does not have a valid price yet." }, 409);
    total += unitPrice * quantity;
    if (!Number.isSafeInteger(total)) return json({ error: "Order total is too large." }, 400);
    clean.push({ product_id: product.id, name: product.name, unit_price_ngn: unitPrice, quantity, size });
  }
  const id = "JCS-" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  const notes = JSON.stringify({ delivery_method: delivery, address: delivery === "delivery" ? address : "", customer_notes: customerNotes, payment_note: "Payment and delivery fee to be confirmed by the store." });
  await context.env.DB.prepare("INSERT INTO orders (id,customer_name,phone,items_json,total_ngn,status,notes) VALUES (?,?,?,?,?,'pending',?)")
    .bind(id, customer, phone, JSON.stringify(clean), total, notes).run();
  return json({ ok: true, order_id: id, total_ngn: total, message: "Your order has been received. Juliana will contact you to confirm availability, delivery fee and payment." }, 201);
}

export async function onRequestPut(context) {
  if (!await requireAdmin(context)) return json({ error: "Unauthorized" }, 401);
  if (!safeMethod(context.request)) return json({ error: "Request rejected" }, 403);
  const id = context.params.id, b = await context.request.json().catch(() => ({}));
  if (!id || !["pending","confirmed","shipped","completed","cancelled"].includes(b.status)) return json({error:"Invalid order status."},400);
  await context.env.DB.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(b.status,id).run();
  return json({ok:true});
}