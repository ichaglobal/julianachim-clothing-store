import { json, requireAdmin } from "../_auth.js";
export async function onRequestGet(context) {
  return await requireAdmin(context) ? json({ authenticated: true }) : json({ authenticated: false }, 401);
}