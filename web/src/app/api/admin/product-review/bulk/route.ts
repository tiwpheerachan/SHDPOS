// =====================================================================
// ตรวจและเปิดขายสินค้าหลายรายการ (สิทธิ์ product.bulk_activate + จัดการสินค้า/ต้นทุนระดับบริษัท)
//   1) ราคาที่กรอก → ชุดราคา pos_import_prices (มีประวัติ · ย้อนกลับทั้งชุดได้ที่ประวัติราคา) — ต้องมีสิทธิ์ตั้งราคาหลักด้วย
//   2) ทีละสินค้าผ่าน pos_review_product เดิม (ตัวตรวจเดียวกับการเปิดขายทีละตัว: ราคา>0 · แบรนด์ · หมวด · นโยบาย SN · VAT · สินค้าชุด)
//   ผลรายตัว: สำเร็จ/ไม่สำเร็จพร้อมเหตุผลภาษาคน — ตัวที่ไม่ผ่านไม่กระทบตัวอื่น
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { catalogAccess } from "@/lib/server/catalog-access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { UUID, object } from "@/lib/server/sale-validation";
import { hasPerm } from "@/lib/sso/guard";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX = 500;
const MSG: Record<string, string> = {
  product_version_conflict: "สินค้าถูกแก้โดยผู้อื่นระหว่างนี้ — โหลดใหม่แล้วลองอีกครั้ง",
  product_not_ready_price_brand_category_serial: "ยังขาดราคา / แบรนด์ / หมวดหมู่",
  serial_policy_has_existing_inventory: "มีสต๊อกหรือ SN อยู่แล้ว — เปลี่ยนการติดตาม SN ไม่ได้จนกว่าจะกระทบยอด",
  bundle_requires_approved_bom_checkout: "สินค้าชุด — ต้องตั้งส่วนประกอบ (BOM) ก่อนขาย",
  product_has_paid_checkout_review_required: "มีบิลรับเงินค้างอยู่ — ตรวจบิลก่อน",
  product_kind_not_confirmed: "ยังไม่ยืนยันประเภทสินค้า",
  unsupported_checkout_vat: "อัตรา VAT ไม่ใช่ 7% — หน้าร้านยังขายไม่ได้",
  invalid_product_values: "ชื่อหรือหน่วยสินค้าว่าง",
  product_not_found: "ไม่พบสินค้า",
};
const human = (m: string) => { const k = Object.keys(MSG).find((x) => m.includes(x)); return k ? MSG[k] : m.slice(0, 160); };

type Item = { product_id: string; price?: number; category_id?: string | null; brand_id?: string | null; track_serial?: boolean };

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const ctx = await catalogAccess(req);
    if (!hasPerm(ctx.profile.email, ctx.authz, "product.bulk_activate")) throw new PosError("ไม่มีสิทธิ์ตรวจและเปิดขายหลายรายการ", 403);
    const b = object(await req.json());
    const reason = typeof b.reason === "string" ? b.reason.trim() : "";
    if (reason.length < 3 || reason.length > 500) throw new PosError("กรุณาระบุเหตุผล (อย่างน้อย 3 ตัวอักษร)");
    const activate = b.activate === true;
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > MAX) throw new PosError(`เลือกได้ครั้งละ 1–${MAX} รายการ`);
    const items: Item[] = [], seen = new Set<string>();
    for (const raw of b.items) {
      const i = object(raw);
      if (!UUID.test(i.product_id) || seen.has(i.product_id)) throw new PosError("รหัสสินค้าไม่ถูกต้องหรือซ้ำ");
      seen.add(i.product_id);
      const it: Item = { product_id: i.product_id };
      if (i.price != null) { const p = Number(i.price); if (!Number.isFinite(p) || p <= 0 || p > 1e7 || Math.abs(p * 100 - Math.round(p * 100)) > 1e-6) throw new PosError("ราคาไม่ถูกต้อง"); it.price = p; }
      for (const k of ["category_id", "brand_id"] as const) if (k in i && i[k] !== undefined) { if (i[k] !== null && !UUID.test(i[k])) throw new PosError("แบรนด์หรือหมวดหมู่ไม่ถูกต้อง"); it[k] = i[k]; }
      if ("track_serial" in i && i.track_serial !== undefined) { if (typeof i.track_serial !== "boolean") throw new PosError("ค่าการติดตาม SN ไม่ถูกต้อง"); it.track_serial = i.track_serial; }
      items.push(it);
    }
    const sb = supabaseAdmin();
    const { data: prods, error: pe } = await sb.from("products").select("id,sku,price,review_version,track_serial").in("id", items.map((i) => i.product_id));
    if (pe) throw Error(pe.message);
    const byId = new Map((prods ?? []).map((p) => [p.id as string, p]));
    // 1) ราคา → ชุดราคาเดียว (ย้อนกลับได้)
    const priceRows = items.filter((i) => i.price != null && byId.has(i.product_id) && Number(byId.get(i.product_id)!.price) !== i.price).map((i) => ({ product_id: i.product_id, list_price: i.price }));
    let batch: string | null = null;
    if (priceRows.length) {
      if (!hasPerm(ctx.profile.email, ctx.authz, "price.list")) throw new PosError("ไม่มีสิทธิ์ตั้งราคาหลัก — เอาราคาออก หรือขอสิทธิ์ก่อน", 403);
      const r = await sb.rpc("pos_import_prices", { p_actor: ctx.actorId, p_meta: { title: `ตรวจและเปิดขาย: ${reason}`.slice(0, 200) }, p_rows: priceRows });
      if (r.error) throw new PosError("บันทึกราคาไม่สำเร็จ: " + human(r.error.message), 409);
      batch = (r.data as { batch_id?: string } | null)?.batch_id ?? null;
    }
    // 2) ตรวจ/เปิดขายทีละตัว ด้วยตัวตรวจเดิม (ขนาน 6)
    const results: { product_id: string; sku: string; ok: boolean; error?: string }[] = [];
    let k = 0;
    const work = async () => {
      while (k < items.length) {
        const it = items[k++], p = byId.get(it.product_id);
        if (!p) { results.push({ product_id: it.product_id, sku: "", ok: false, error: "ไม่พบสินค้า" }); continue; }
        const patch: Record<string, unknown> = { serial_policy_confirmed: true, kind_policy_confirmed: true };
        if (it.category_id !== undefined) patch.category_id = it.category_id;
        if (it.brand_id !== undefined) patch.brand_id = it.brand_id;
        if (it.track_serial !== undefined && it.track_serial !== p.track_serial) patch.track_serial = it.track_serial;
        if (activate) patch.is_active = true;
        const r = await sb.rpc("pos_review_product", { p_id: it.product_id, p_actor: ctx.actorId, p_version: p.review_version, p_patch: patch, p_reason: reason });
        results.push(r.error ? { product_id: it.product_id, sku: p.sku, ok: false, error: human(r.error.message) } : { product_id: it.product_id, sku: p.sku, ok: true });
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, items.length) }, work));
    const ok = results.filter((r) => r.ok).length;
    return NextResponse.json({ ok, failed: results.filter((r) => !r.ok), prices_changed: priceRows.length, batch_id: batch });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "ดำเนินการไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 503 });
  }
}
