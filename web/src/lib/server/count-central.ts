// ยอดคลังกลาง OneWarehouse/JST รายสินค้าของรอบนับ (อ่านอย่างเดียว) — ใช้ร่วม /api/pos/count?ow=1 และหน้ารายละเอียดรอบนับ
//   Blind ระหว่างนับ (counting/recount) = ไม่ส่งยอด (เว้นแต่ผู้เรียกบอก reveal=true — ผู้อนุมัติที่ไม่ได้นับรอบนั้น)
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owWarehouseOf } from "@/lib/server/ow-branch";
import { owCall } from "@/lib/server/ow-write";
import { owConfig } from "@/lib/server/ow-gateway";
import { pendingSaleQty } from "@/lib/server/ow-reconcile";

export async function owCentral(sessionId: string, branch: string, reveal = false) {
  const sb = supabaseAdmin();
  const sess = (await sb.from("pos_count_sessions").select("blind,status").eq("id", sessionId).single()).data;
  // Blind ระหว่างนับ: ยอดคลังกลางก็เป็น "ยอดระบบ" — ไม่ส่งออกไปเหมือนยอด POS
  if (!reveal && sess?.blind && ["counting", "recount"].includes(sess.status)) return { linked: true, hidden: true, items: [] };
  let wh: string | null;
  try { wh = await owWarehouseOf(branch); } catch { return { linked: true, ok: false, reason: "อ่านการผูกคลังไม่ได้", items: [] }; }
  if (!wh) return { linked: false, items: [] };
  const lines = (await sb.from("pos_count_lines").select("product_id,sku").eq("session_id", sessionId)).data ?? [];
  const skus = [...new Set(lines.map((l) => String(l.sku ?? "").trim()).filter(Boolean))];
  const bySku = new Map<string, { qty: number; on_hand: number }>();
  const chunks: string[][] = [];
  for (let i = 0; i < skus.length; i += 50) chunks.push(skus.slice(i, i + 50));
  let failed = 0, reason = "";
  for (let i = 0; i < chunks.length; i += 4) {
    await Promise.all(chunks.slice(i, i + 4).map(async (c) => {
      const r = await owCall<{ sku: string; qty: number; onHandQty?: number }[]>("GET", `/stock?warehouseId=${encodeURIComponent(wh!)}&skus=${encodeURIComponent(c.join(","))}`, undefined, 10_000);
      if (!r.ok || !Array.isArray(r.data)) { failed++; reason = r.error?.message ?? "คลังกลางไม่ตอบ"; return; }
      for (const x of r.data) bySku.set(String(x.sku).trim().toUpperCase(), { qty: Number(x.qty) || 0, on_hand: Number(x.onHandQty ?? x.qty) || 0 });
    }));
  }
  if (failed && failed === chunks.length) return { linked: true, ok: false, warehouse_id: wh, reason, items: [] };
  let pending = new Map<string, number>();
  try { pending = await pendingSaleQty(branch, owConfig().source); } catch { /* อ่านไม่ได้ = ไม่หัก */ }
  const items = lines.map((l) => {
    const o = bySku.get(String(l.sku ?? "").trim().toUpperCase());
    const pend = pending.get(l.product_id as string) ?? 0;
    return o ? { product_id: l.product_id, sku: l.sku, on_hand: o.on_hand, sellable: o.qty, pending: pend, central: o.on_hand - pend } : { product_id: l.product_id, sku: l.sku, central: null };
  });
  return { linked: true, ok: true, partial: failed > 0, warehouse_id: wh, checked_at: new Date().toISOString(), items };
}

