// /api/admin/dataverse/catalog — แคตตาล็อก Dataverse + แบรนด์ (สิทธิ์ integration.manage)
//   GET  → สภาพสินค้า (ที่ใช้/ที่มา/เกรด) · แบรนด์ + ที่มา (สร้างเอง / สร้างอัตโนมัติจาก Dataverse) · รายการที่ต้องแก้ต้นทาง · ประวัติดึง · สถานะ publish
//   POST {action:"sync"} → ดึงแคตตาล็อกทั้งหมดใหม่ (ใช้หลังทีม Dataverse แจ้ง publish ด้วย)
//   POST {action:"brand_origin", brand_id, origin:"manual"|"dataverse_auto"} → ยืนยันแบรนด์ (ตรวจแล้ว = manual) / คืนเป็นอัตโนมัติ
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { syncDvCatalog } from "@/lib/server/dv-catalog";
import { dataverseReady } from "@/lib/server/dataverse";
import { dvWebhookStatus } from "@/lib/server/dv-events";
import { requireSameOrigin } from "@/lib/server/pos-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

async function guard(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  return hasPerm(profile.email, authz, "integration.manage") ? { profile, authz } : null;
}

async function readAll<T>(q: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let p = 0; ; p++) { const r = await q(p * 1000, p * 1000 + 999); if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}

export async function GET(req: NextRequest) {
  if (!(await guard(req))) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  try {
    type S = { sku_id: string; sku_code: string | null; brand_dv: string | null; brand_id: string | null; cond: string; cond_grade: string | null; cond_source: string; cond_hint: string | null; base_sku_id: string | null; serial_tracking: boolean | null; unit: string | null; variant_id: string | null; product_id: string | null; category_ids: string[] };
    const [skus, brands, map, runs, prodMerged, cats, sales, webhook, logos, places] = await Promise.all([
      readAll<S>((a, b) => sb.from("dv_skus").select("sku_id,sku_code,brand_dv,brand_id,cond,cond_grade,cond_source,cond_hint,base_sku_id,serial_tracking,unit,variant_id,product_id,category_ids").range(a, b)),
      sb.from("brands").select("id,code,name,origin,origin_note,is_active,created_at").order("name"),
      sb.from("dv_brand_map").select("dv_brand_id,brand_id,source,note"),
      sb.from("dv_catalog_runs").select("*").order("started_at", { ascending: false }).limit(8),
      sb.from("dv_products").select("product_id", { count: "exact", head: true }).eq("status", "merged"),
      sb.from("dv_categories").select("category_id", { count: "exact", head: true }).eq("scheme", "shd_master"),
      sb.rpc("dv_brand_sales"),
      dvWebhookStatus().catch(() => null),
      sb.from("dv_brands").select("brand_id", { count: "exact", head: true }).not("logo_url", "is", null),
      sb.from("dv_places").select("dv_place_id", { count: "exact", head: true }),
    ]);
    const k = (c: string, src?: string, g?: string | null) => skus.filter((s) => s.cond === c && (!src || s.cond_source === src) && (g === undefined || s.cond_grade === g)).length;
    const conds = ["normal", "display", "damaged", "spare", "sample", "unreviewed"].map((c) => ({
      cond: c, n: k(c), from_code: k(c, "code"), linked: skus.filter((s) => s.cond === c && s.base_sku_id).length,
      grades: c === "display" ? ["a", "b", "c"].map((g) => ({ g, n: k(c, undefined, g) })) : [],
      // คำใบ้จากรหัส (ไม่ใช้ตัดสิน — ทีม Dataverse แมปใน MDM ให้)
      hints: c === "unreviewed" ? ["display", "damaged", "spare", "sample"].map((h) => ({ h, n: skus.filter((s) => s.cond === c && s.cond_hint === h).length })).filter((x) => x.n) : [],
    }));
    const salesBy = new Map(((sales.data ?? []) as { brand_id: string; lines: number; amount: number }[]).map((r) => [r.brand_id, r]));
    const brandRows = (brands.data ?? []).map((b) => ({
      ...b, dv: (map.data ?? []).filter((m) => m.brand_id === b.id).map((m) => ({ id: m.dv_brand_id, source: m.source, note: m.note })),
      skus: skus.filter((s) => s.brand_id === b.id).length, normal: skus.filter((s) => s.brand_id === b.id && s.cond === "normal").length,
      lark_lines: salesBy.get(b.id)?.lines ?? 0, lark_amount: Number(salesBy.get(b.id)?.amount ?? 0),
    }));
    const unmappedBrands = [...new Set(skus.filter((s) => !s.brand_id).map((s) => s.brand_dv ?? "(ไม่มีแบรนด์)"))].map((b) => ({ dv: b, n: skus.filter((s) => (s.brand_dv ?? "(ไม่มีแบรนด์)") === b && !s.brand_id).length }));
    const issues = [
      { key: "no_brand", n: skus.filter((s) => !s.brand_dv).length, sample: skus.filter((s) => !s.brand_dv).slice(0, 15).map((s) => s.sku_code) },
      { key: "unreviewed", n: k("unreviewed"), sample: skus.filter((s) => s.cond === "unreviewed").slice(0, 15).map((s) => s.sku_code) },
      { key: "display_unlinked", n: skus.filter((s) => (s.cond === "display" || s.cond === "damaged") && !s.base_sku_id).length, sample: skus.filter((s) => (s.cond === "display" || s.cond === "damaged") && !s.base_sku_id).slice(0, 15).map((s) => s.sku_code) },
      { key: "no_unit", n: skus.filter((s) => !s.unit).length, sample: skus.filter((s) => !s.unit).slice(0, 15).map((s) => s.sku_code) },
      { key: "serial_null", n: skus.filter((s) => s.serial_tracking == null).length, sample: [] },
    ];
    const groups = new Map<string, number>(); for (const s of skus) if (s.product_id) groups.set(s.product_id, (groups.get(s.product_id) ?? 0) + 1);
    return reply({
      ready: dataverseReady(), total: skus.length, webhook, logos: logos.count ?? 0, places: places.count ?? 0, conds, brands: brandRows, unmapped_brands: unmappedBrands, issues, runs: runs.data ?? [],
      publish: { merged_products: prodMerged.count ?? 0, categories: cats.count ?? 0, multi_sku_products: [...groups.values()].filter((n) => n > 1).length,
        with_attributes: 0, with_category: skus.filter((s) => s.category_ids?.length).length },
    });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านไม่สำเร็จ" }, 503); }
}

export async function POST(req: NextRequest) {
  try { requireSameOrigin(req); } catch { return reply({ error: "ไม่อนุญาต" }, 403); }
  const g = await guard(req);
  if (!g) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const b = (await req.json().catch(() => ({}))) as { action?: string; brand_id?: string; origin?: string };
  const sb = supabaseAdmin();
  try {
    if (b.action === "sync") {
      if (!dataverseReady()) return reply({ error: "ยังไม่ได้ตั้งค่า DATAVERSE_API_KEY" }, 503);
      return reply(await syncDvCatalog(sb, { kind: "manual", actor: g.profile.email }));
    }
    if (b.action === "brand_origin") {
      if (!b.brand_id || !["manual", "dataverse_auto"].includes(b.origin ?? "")) return reply({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
      const r = await sb.from("brands").update({ origin: b.origin, origin_note: b.origin === "manual" ? `ยืนยันโดย ${g.profile.email} ${new Date().toISOString().slice(0, 10)}` : "คืนเป็นสร้างอัตโนมัติจาก Dataverse", updated_at: new Date().toISOString() }).eq("id", b.brand_id);
      if (r.error) throw Error(r.error.message);
      const au = await sb.from("audit_logs").insert({ action: "brand_origin", actor_id: g.authz.employee_id ?? null, actor_name: g.profile.email, ref_table: "brands", ref_id: b.brand_id, after_data: { origin: b.origin } });
      if (au.error) console.error("[brand_origin:audit]", au.error.message);
      return reply({ ok: true });
    }
    return reply({ error: "action ไม่ถูกต้อง" }, 400);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, 503); }
}
