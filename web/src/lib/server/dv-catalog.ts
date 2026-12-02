// =====================================================================
// แคตตาล็อก Dataverse → ระบบเรา (0116) — ผูกด้วย sku_id ที่ไม่เปลี่ยน
//   ดึง /v1/master/skus (category_scheme=shd_master) · /products · /categories?scheme=shd_master ทั้งหมด แล้ว upsert
//   สภาพสินค้าที่ใช้ (cond): ค่า condition จาก Dataverse ก่อน — ถ้า "unreviewed" อ่านจากรหัส (ตัวโชว์+เกรด / ชำรุด / อะไหล่) และบอกว่ามาจากรหัส
//   เกรด: grade จาก Dataverse (ยืนยันแล้ว) ก่อน ไม่งั้นอ่านจากรหัส · base_sku_id = SKU ของใหม่รุ่นเดียวกัน (ตัดคำนำหน้าออกแล้วหารหัสที่ตรง)
//   ทีม Dataverse: ขายเป็นของใหม่ได้เฉพาะ condition = normal · grade/spare จากรหัสเป็นแค่ข้อเสนอจนกว่าทีมจะยืนยันใน MDM
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { dvGet } from "@/lib/server/dataverse";

export type Cond = "normal" | "display" | "damaged" | "spare" | "sample" | "unreviewed";
type DvSku = { sku_id: string; sku_code: string | null; jst_sku_id: string | null; product_id: string | null; variant_id: string | null; brand_id: string | null; unit: string | null; status: string | null;
  serial_tracking: boolean | null; condition: string | null; grade: string | null; attributes: { name: string; value: string }[] | null; category_ids: string[] | null; category_path_ids: string[] | null };

const PREFIX = /^\s*(?:[A-Z0-9]{6,}\s+)?(ตัวโชว์\s*เกรด\s*([A-Za-z])|ตัวโชว์|ชำรุด|อะไหล่|ตัวอย่าง|瑕疵|trade show)\s*-\s*/i;
/** อ่านสภาพสินค้าจากรหัส SKU (ใช้เมื่อ Dataverse ยังเป็น unreviewed) */
export function condFromCode(code: string | null | undefined): { cond: Cond; grade: string | null } | null {
  const c = code ?? "";
  if (/ชำรุด|瑕疵|\bdamaged\b/i.test(c)) return { cond: "damaged", grade: null };
  if (/อะไหล่/.test(c)) return { cond: "spare", grade: null };
  if (/ตัวโชว์|โชว์|trade show|display case/i.test(c)) { const m = /เกรด\s*([A-Za-z])/.exec(c); return { cond: "display", grade: m ? m[1].toLowerCase() : null }; }
  if (/ตัวอย่าง|\bsample\b/i.test(c)) return { cond: "sample", grade: null };
  return null;
}
/** รหัสของใหม่ที่ตรงกับตัวโชว์/ชำรุด: ตัดคำนำหน้าออก (และรหัสโรงงานที่นำหน้า) */
export const baseCode = (code: string) => code.replace(PREFIX, "").trim();

const CONDS: Cond[] = ["normal", "display", "damaged", "spare", "sample", "unreviewed"];
/** สภาพที่ใช้ = ค่าจาก MDM ตรง ๆ (ทีม Dataverse: ไม่ต้องทำกฎแมปเองฝั่ง POS) · ค่าว่าง/ไม่รู้จัก = unreviewed (ห้ามถือเป็นของใหม่)
 *  คำใบ้จากรหัส (ตัวโชว์/ชำรุด/อะไหล่) เก็บแยกไว้แสดงหลังบ้านเท่านั้น ไม่ใช้ตัดสินการขาย */
export function deriveCond(s: Pick<DvSku, "condition" | "grade" | "sku_code">): { cond: Cond; grade: string | null; source: "dataverse"; hint: Cond | null; hintGrade: string | null } {
  const dv = (s.condition ?? "").toLowerCase() as Cond;
  const h = dv === "normal" ? null : condFromCode(s.sku_code);
  return { cond: CONDS.includes(dv) ? dv : "unreviewed", grade: s.grade ?? null, source: "dataverse", hint: h?.cond ?? null, hintGrade: h?.grade ?? null };
}

async function all<T>(path: string, params: Record<string, string | number | undefined>) {
  const out: T[] = []; let cursor: string | undefined; let rid = "";
  for (let i = 0; i < 200; i++) {
    const r = await dvGet<T>(path, { ...params, limit: 500, cursor });
    out.push(...r.data); rid = r.requestId ?? rid;
    if (!r.next) break; cursor = r.next;
  }
  return { out, rid };
}

async function upsertChunks(sb: SupabaseClient, table: string, rows: Record<string, unknown>[], onConflict: string) {
  for (let i = 0; i < rows.length; i += 1000) {
    const r = await sb.from(table).upsert(rows.slice(i, i + 1000), { onConflict });
    if (r.error) throw Error(`${table}: ${r.error.message}`);
  }
}

/** ดึงแคตตาล็อกทั้งหมด (full) — ใช้ทั้งกดเองและหลังทีม Dataverse แจ้ง publish (re-sync ครั้งเดียว) */
export async function syncDvCatalog(sb: SupabaseClient, opts: { kind?: "manual" | "auto"; actor?: string | null } = {}) {
  const run = await sb.from("dv_catalog_runs").insert({ kind: opts.kind ?? "manual", actor: opts.actor ?? null }).select("id").single();
  const runId = run.data?.id as string | undefined;
  try {
    const [skus, prods, cats] = await Promise.all([
      all<DvSku>("master/skus", { category_scheme: "shd_master" }),
      all<Record<string, unknown>>("master/products", {}),
      all<Record<string, unknown>>("master/categories", { scheme: "shd_master" }),
    ]);
    const map = new Map(((await sb.from("dv_brand_map").select("dv_brand_id,brand_id")).data ?? []).map((m) => [m.dv_brand_id as string, m.brand_id as string]));
    // ของใหม่ (normal) ต่อรหัส — ไว้ผูกตัวโชว์/ชำรุดกลับหารุ่นปกติ
    const normalByCode = new Map<string, string>();
    for (const s of skus.out) if ((s.condition ?? "") === "normal" && s.sku_code) normalByCode.set(s.sku_code.trim().toLowerCase(), s.sku_id);
    const now = new Date().toISOString();
    const skuRows = skus.out.map((s) => {
      const d = deriveCond(s);
      const base = (d.cond !== "normal" || d.hint) && s.sku_code ? normalByCode.get(baseCode(s.sku_code).toLowerCase()) ?? null : null;
      return {
        sku_id: s.sku_id, sku_code: s.sku_code, jst_sku_id: s.jst_sku_id, product_id: s.product_id, variant_id: s.variant_id,
        brand_dv: s.brand_id, brand_id: s.brand_id ? map.get(s.brand_id) ?? null : null, unit: s.unit, status: s.status, serial_tracking: s.serial_tracking,
        condition: s.condition, grade: s.grade, attributes: s.attributes ?? [], category_ids: s.category_ids ?? [], category_path_ids: s.category_path_ids ?? [],
        cond: d.cond, cond_grade: d.grade, cond_source: d.source, cond_hint: d.hint, cond_hint_grade: d.hintGrade, base_sku_id: base, synced_at: now,
      };
    });
    await upsertChunks(sb, "dv_skus", skuRows, "sku_id");
    await upsertChunks(sb, "dv_products", prods.out.map((p) => ({
      product_id: p.product_id, brand_dv: p.brand_id ?? null, name: p.name ?? null, name_th: p.name_th ?? null, name_en: p.name_en ?? null, name_zh: p.name_zh ?? null,
      status: p.status ?? null, merged_into_product_id: p.merged_into_product_id ?? null, synced_at: now })), "product_id");
    await upsertChunks(sb, "dv_categories", cats.out.map((c) => ({
      category_id: String(c.category_id), scheme: String(c.scheme ?? "shd_master"), parent_id: c.parent_id == null ? null : String(c.parent_id), level: c.level ?? null,
      code: c.code ?? null, name: c.name ?? null, name_th: c.name_th ?? null, name_en: c.name_en ?? null, name_zh: c.name_zh ?? null, synced_at: now })), "scheme,category_id");
    // SKU ที่หายไปจากต้นทาง → ลบ (ต้นทางไม่ลบ sku_id แต่กันข้อมูลค้าง) — เฉพาะเมื่อดึงได้ครบ (มีข้อมูล)
    if (skuRows.length > 1000) await sb.from("dv_skus").delete().lt("synced_at", now);
    // สภาพสินค้า → แคตตาล็อก POS (0117) — ป้ายตัวโชว์/ชำรุด/อะไหล่ในหน้าขาย
    const applied = await sb.rpc("pos_apply_dv_conditions");
    if (applied.error) throw Error(`pos_apply_dv_conditions: ${applied.error.message}`);
    // ยอดขาย/ราคาอ้างอิงต่อ SKU (หน้า "สินค้าทุกแบรนด์") — ไม่ให้งานล้มทั้งก้อนถ้าคำนวณไม่สำเร็จ
    const stats = await sb.rpc("refresh_dv_sku_stats");
    if (stats.error) console.error("[dv-catalog:stats]", stats.error.message);
    if (runId) await sb.from("dv_catalog_runs").update({ status: "ok", skus: skuRows.length, products: prods.out.length, categories: cats.out.length, request_id: skus.rid, finished_at: new Date().toISOString() }).eq("id", runId);
    return { skus: skuRows.length, products: prods.out.length, categories: cats.out.length, request_id: skus.rid, pos: applied.data };
  } catch (e) {
    if (runId) await sb.from("dv_catalog_runs").update({ status: "error", error: e instanceof Error ? e.message : String(e), finished_at: new Date().toISOString() }).eq("id", runId);
    throw e;
  }
}
