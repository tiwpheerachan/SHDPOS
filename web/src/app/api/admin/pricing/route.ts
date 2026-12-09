// /api/admin/pricing — สินค้าและราคา (ราคาหลัก + ราคาช่วงเวลา)
//   GET  ?view=products              → สินค้า (ตามขอบเขตแบรนด์) + ราคาที่ใช้ขายตอนนี้ (กฎทุกสาขา) + ข้อมูลกฎ · แบรนด์/หมวด/สาขา
//   GET  ?view=rules&from=&to=       → กฎที่ทับช่วงเวลา (ตามขอบเขตแบรนด์)
//   POST {action:"save_rule", rule}  → สร้าง/แก้กฎ (สิทธิ์ price.period + ต้องอยู่ในแบรนด์ของตัวเอง)
//   POST {action:"set_list_price", product_id, price, reason} → ตั้งราคาหลัก (สิทธิ์ price.list + แบรนด์ของตัวเอง)
import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/server/same-origin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBrandIds, visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { effectivePrices } from "@/lib/server/effective-prices";
import { aiJson, aiProvider } from "@/lib/server/ai-text";
import { aclFor, aclBrands } from "@/lib/sso/access";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { priceTypeCodes } from "@/lib/server/price-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_BRANCH = "00000000-0000-0000-0000-000000000000"; // = เฉพาะกฎที่ใช้ทุกสาขา
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const ERR: [string, string][] = [
  ["price_rule_version_conflict", "มีคนแก้กฎนี้ไปก่อนแล้ว — รีเฟรชแล้วลองใหม่"], ["price_rule_products_required", "เลือกสินค้าอย่างน้อย 1 รายการ"],
  ["price_rule_product_not_found", "ไม่พบสินค้าบางรายการ"], ["price_rule_not_found", "ไม่พบกฎราคา"],
  ["pos_price_rules_price_type_fkey", "ไม่มีประเภทราคานี้ในระบบ (หรือถูกปิดใช้งาน) — เพิ่มที่ \"ประเภทราคา\" ก่อน"], ["pos_price_rules_check", "ข้อมูลกฎไม่ถูกต้อง (ช่วงวันที่/ค่าที่ลด/ขอบเขต)"], ["violates check constraint", "ข้อมูลกฎไม่ถูกต้อง (ช่วงวันที่ต้องถูกลำดับ · ลด % ต้องน้อยกว่า 100 · ต้องเลือกขอบเขต)"],
  ["price_revert_reason_required", "กรุณาระบุเหตุผลที่ย้อนกลับ"], ["price_import_", "ข้อมูลนำเข้าไม่ถูกต้อง"],
  ["list_price_reason_required", "กรุณาระบุเหตุผลที่เปลี่ยนราคาหลัก"], ["list_price_invalid", "ราคาไม่ถูกต้อง"], ["list_schedule_too_far", "ตั้งล่วงหน้าได้ไม่เกิน 1 ปี"], ["list_schedule_duplicate", "มีราคาที่ตั้งไว้เวลาเดียวกันอยู่แล้ว"], ["list_schedule_already_due", "ถึงเวลาใช้ราคานี้แล้ว — ยกเลิกไม่ได้ ให้ตั้งราคาใหม่แทน"], ["list_schedule_not_pending", "รายการนี้ใช้แล้วหรือยกเลิกแล้ว"], ["dv_sku_conflict", "SKU นี้ใน POS ผูกกับสินค้าคลังกลางตัวอื่นอยู่ — ตรวจที่หน้าเชื่อมคลังกลาง"], ["dv_sku_not_found", "ไม่พบสินค้าในคลังกลาง"], ["employee_access_revoked", "บัญชีถูกระงับ"],
];
/** ดึงครบทุกแถว (PostgREST จำกัด 1,000 แถวต่อครั้ง) */
async function allRows<T>(mk: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, max = 100_000): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < max; f += 1000) { const { data, error } = await mk(f, f + 999); if (error) throw Error(error.message); out.push(...(data ?? [])); if (!data || data.length < 1000) break; }
  return out;
}
const friendly = (m: string) => ERR.find(([k]) => m.includes(k))?.[1] ?? m;

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return null;
  // แบรนด์ที่เห็น/แก้ได้ = สิทธิ์รายแบรนด์ (brand_access) ∩ ขอบเขตแบรนด์หลัก — กันบัญชีที่จำกัดแบรนด์เห็นสินค้า/ราคาแบรนด์อื่น
  const aclB = aclBrands(await aclFor(profile.email, authz, "sales.view")), scopeB = visibleBrandIds(authz);
  return { profile, authz, brands: aclB === null ? scopeB : scopeB === null ? aclB : aclB.filter((b) => scopeB.includes(b)) };
}

export async function GET(req: NextRequest) {
  const c = await ctx(req);
  if (!c) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!hasPerm(c.profile.email, c.authz, "product.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const sb = supabaseAdmin();
  const view = req.nextUrl.searchParams.get("view") ?? "products";
  try {
    if (view === "history") {
      // ไทม์ไลน์ราคาของสินค้า 1 ตัว (ราคาหลัก + กฎที่ครอบ) ล่าสุดก่อน
      const pid = req.nextUrl.searchParams.get("product_id") ?? "";
      if (!UUID.test(pid)) return reply({ error: "ระบุสินค้าไม่ถูกต้อง" }, 400);
      const prod = (await sb.from("products").select("id,brand_id").eq("id", pid).maybeSingle()).data;
      if (!prod || (c.brands !== null && !c.brands.includes(prod.brand_id as string))) return reply({ error: "ไม่มีสิทธิ์ดูสินค้านี้" }, 403);
      const { data, error } = await sb.from("pos_price_events").select("id,kind,rule_id,batch_id,before,after,actor_id,at").contains("product_ids", [pid]).order("id", { ascending: false }).limit(300);
      if (error) throw Error("อ่านประวัติราคาไม่สำเร็จ — ตรวจ migration 0084");
      const ids = [...new Set((data ?? []).map((e) => e.actor_id).filter(Boolean))] as string[];
      const bids = [...new Set((data ?? []).map((e) => e.batch_id).filter(Boolean))] as string[];
      const [emps, batches] = await Promise.all([
        ids.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids) : Promise.resolve({ data: [] as { id: string; first_name: string; last_name: string | null; nickname: string | null }[] }),
        bids.length ? sb.from("pos_price_batches").select("id,title,file_name,status").in("id", bids) : Promise.resolve({ data: [] as { id: string; title: string; file_name: string | null; status: string }[] }),
      ]);
      return reply({ events: data ?? [], names: Object.fromEntries((emps.data ?? []).map((e) => [e.id, [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname])), batches: Object.fromEntries((batches.data ?? []).map((b) => [b.id, b])) });
    }
    if (view === "list_schedules") {
      // ราคาปกติที่ตั้งล่วงหน้า (รอใช้) ของสินค้าชุดนี้
      const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter((x) => UUID.test(x)).slice(0, 200);
      if (!ids.length) return reply({ schedules: [] });
      const prods = (await sb.from("products").select("id,brand_id").in("id", ids)).data ?? [];
      const ok = prods.filter((p) => c.brands === null || c.brands.includes(p.brand_id as string)).map((p) => p.id as string);
      if (!ok.length) return reply({ schedules: [] });
      const { data, error } = await sb.from("price_list_schedules").select("id,product_id,price,effective_at,reason,status,created_by,created_at").in("product_id", ok).eq("status", "pending").order("effective_at");
      if (error) throw Error("อ่านราคาล่วงหน้าไม่สำเร็จ — ตรวจ migration 0126");
      return reply({ schedules: data ?? [] });
    }
    if (view === "batches") {
      const { data, error } = await sb.from("pos_price_batches").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw Error("อ่านประวัติการนำเข้าไม่สำเร็จ — ตรวจ migration 0084");
      const ids = [...new Set((data ?? []).flatMap((b) => [b.created_by, b.reverted_by]).filter(Boolean))] as string[];
      const emps = ids.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ids)).data ?? []) : [];
      return reply({ batches: data ?? [], names: Object.fromEntries(emps.map((e) => [e.id, [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname])) });
    }
    if (view === "product_rules") {
      // ราคาช่วงเวลาที่ใช้กับสินค้าชุดนี้ (ยังไม่ยกเลิก · ยังไม่หมด) — รายการ SKU / ทั้งแบรนด์ / ทั้งหมวด ที่ครอบสินค้าเหล่านี้
      const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter((x) => UUID.test(x)).slice(0, 200);
      if (!ids.length) return reply({ rules: [] });
      const prods = (await sb.from("products").select("id,brand_id,category_id").in("id", ids)).data ?? [];
      if (c.brands !== null && prods.some((p) => !c.brands!.includes(p.brand_id as string))) return reply({ error: "ไม่มีสิทธิ์ดูสินค้านี้" }, 403);
      const nowIso = new Date().toISOString();
      const { data, error } = await sb.from("pos_price_rules").select("*").neq("status", "cancelled").gt("ends_at", nowIso).order("starts_at").limit(300);
      if (error) throw Error(error.message);
      const rules = (data ?? []).filter((r) => r.scope === "sku" ? (r.product_ids as string[]).some((x) => ids.includes(x))
        : prods.some((p) => (r.scope === "brand" ? r.brand_id === p.brand_id : r.category_id === p.category_id && (!r.brand_id || r.brand_id === p.brand_id))));
      return reply({ rules });
    }
    if (view === "rule_templates") {
      // เทมเพลต = ราคาช่วงเวลาที่เคยตั้ง (ล่าสุดก่อน ไม่ซ้ำชื่อ+วิธี+ค่า) — นำกลับมาใช้ได้ (วันที่เลื่อนให้เริ่มวันนี้ ระยะเท่าเดิม)
      let q = sb.from("pos_price_rules").select("id,name,price_type,scope,brand_id,product_ids,mode,value,rounding,branch_ids,starts_at,ends_at,status,created_at").neq("status", "cancelled").order("created_at", { ascending: false }).limit(300); // โปรที่ถูกยกเลิกไม่นับเป็นเทมเพลต
      if (c.brands !== null) q = q.or(`brand_id.in.(${(c.brands.length ? c.brands : [NO_BRANCH]).join(",")}),scope.eq.sku`);
      const { data, error } = await q;
      if (error) throw Error(error.message);
      let list = data ?? [];
      if (c.brands !== null) {
        // กฎรายสินค้า: ต้องเป็นสินค้าในแบรนด์ที่เห็นได้ทุกตัว (ไม่ให้เห็นชื่อ/ค่าโปรของแบรนด์อื่น)
        const pids = [...new Set(list.filter((r) => r.scope === "sku").flatMap((r) => r.product_ids as string[]))];
        const pb = new Map(pids.length ? ((await sb.from("products").select("id,brand_id").in("id", pids.slice(0, 2000))).data ?? []).map((x) => [x.id as string, x.brand_id as string | null]) : []);
        list = list.filter((r) => r.scope !== "sku" ? c.brands!.includes(r.brand_id as string) : (r.product_ids as string[]).every((id) => c.brands!.includes(pb.get(id) as string)));
      }
      const seen = new Set<string>();
      const templates = list.filter((r) => { const k = `${r.name}|${r.mode}|${r.value}|${r.price_type}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40)
        .map((r) => ({ ...r, days: Math.max(1, Math.round((+new Date(r.ends_at) - +new Date(r.starts_at)) / 86400000)), product_count: (r.product_ids as string[]).length }));
      return reply({ templates });
    }
    if (view === "overview") {
      // ภาพรวมระบบราคา: สุขภาพข้อมูล · กฎโปรแต่ละสถานะ · ราคาล่วงหน้า · ความเชื่อมโยง (คลังกลาง → ราคา → ตัวคิดราคา → หน้าร้าน) แอคทีฟไหม
      const nowIso = new Date().toISOString(), d7 = new Date(Date.now() - 7 * 86400_000).toISOString(), d30 = new Date(Date.now() - 30 * 86400_000).toISOString();
      const prods = await allRows<{ id: string; brand_id: string | null; price: number; cost: number | null; is_active: boolean }>((f, t) => { let pq = sb.from("products").select("id,brand_id,price,cost,is_active").order("id").range(f, t); if (c.brands !== null) pq = pq.in("brand_id", c.brands.length ? c.brands : [NO_BRANCH]); return pq; });
      const ids = new Set(prods.map((p) => p.id as string));
      const showCost = hasPerm(c.profile.email, c.authz, "report.cost") && !(c.authz.field_access?.pricing ?? []).includes("cost");
      const vb = await visibleBranchIds(c.authz);
      let oq = sb.from("orders").select("id,created_at", { count: "exact" }).gte("created_at", d7).order("created_at", { ascending: false }).limit(1);
      if (vb !== null) oq = oq.in("branch_id", vb.length ? vb : [NO_BRANCH]);
      const [rulesR, schedR, ev7, ev30, evLast, lastOrder, cat, stat, drafts, links, eff, catRuns, legRuns] = await Promise.all([
        sb.from("pos_price_rules").select("id,status,starts_at,ends_at,scope,brand_id,product_ids,branch_ids").neq("status", "cancelled").gt("ends_at", d30),
        sb.from("price_list_schedules").select("id,product_id,price,effective_at,reason,created_by").eq("status", "pending").order("effective_at"),
        sb.from("pos_price_events").select("id", { count: "exact", head: true }).gte("at", d7),
        sb.from("pos_price_events").select("id", { count: "exact", head: true }).gte("at", d30),
        sb.from("pos_price_events").select("kind,product_ids,before,after,actor_id,at").in("kind", ["list_price", "list_schedule"]).order("id", { ascending: false }).limit(3000),
        oq,
        sb.from("dv_catalog_runs").select("finished_at,status").order("started_at", { ascending: false }).limit(1).maybeSingle(),
        sb.from("dv_sku_stats").select("refreshed_at").order("refreshed_at", { ascending: false }).limit(1).maybeSingle(),
        sb.from("price_sheet_drafts").select("id", { count: "exact", head: true }).neq("status", "archived"),
        sb.from("share_links").select("id", { count: "exact", head: true }).eq("target_kind", "price_sheet").is("disabled_at", null),
        effectivePrices(sb, NO_BRANCH, [...ids]),
        sb.from("dv_catalog_runs").select("id,kind,status,skus,products,error,started_at,finished_at").order("started_at", { ascending: false }).limit(10),
        sb.from("legacy_sync_runs").select("id,kind,status,fetched,upserted,error,date_from,date_to,started_at,finished_at").order("started_at", { ascending: false }).limit(10),
      ]);
      const inScope = (r: { scope: string; brand_id: string | null; product_ids: string[] }) => c.brands === null || (r.scope === "sku" ? r.product_ids.every((x) => ids.has(x)) : !!r.brand_id && c.brands.includes(r.brand_id));
      const rules = (rulesR.data ?? []).filter(inScope);
      const t = Date.now(), phase = (r: { status: string; starts_at: string; ends_at: string }) => r.status === "paused" ? "paused" : Date.parse(r.ends_at) <= t ? "ended" : Date.parse(r.starts_at) > t ? "upcoming" : "live";
      const sched = (schedR.data ?? []).filter((x) => ids.has(x.product_id as string));
      const lastChange: Record<string, { at: string; actor: string | null; kind: string; before: number | null; after: number | null; reason: string | null }> = {};
      for (const e of evLast.data ?? []) for (const pid of (e.product_ids as string[]) ?? []) if (ids.has(pid) && !lastChange[pid]) lastChange[pid] = { at: e.at as string, actor: e.actor_id as string | null, kind: e.kind as string, before: (e.before as { price?: number } | null)?.price ?? null, after: (e.after as { price?: number } | null)?.price ?? null, reason: (e.after as { reason?: string } | null)?.reason ?? null };
      const people = [...new Set([...Object.values(lastChange).map((x) => x.actor), ...sched.map((x) => x.created_by)].filter(Boolean))] as string[];
      const emps = people.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", people)).data ?? []) : [];
      let promoNow = 0; for (const p of prods) { const e = eff.get(p.id as string); if (e?.rule_id) promoNow++; }
      const priced = prods.filter((p) => Number(p.price) > 0);
      return reply({
        health: {
          total: prods.length, active: prods.filter((p) => p.is_active).length, priced: priced.length,
          active_noprice: prods.filter((p) => p.is_active && !(Number(p.price) > 0)).length, noprice: prods.length - priced.length,
          below_cost: showCost ? priced.filter((p) => Number(p.cost) > 0 && Number(p.price) / 1.07 < Number(p.cost)).length : null,
          promo_now: promoNow, schedules: sched.length, schedules_overdue: sched.filter((x) => Date.parse(x.effective_at as string) < t - 5 * 60_000).length,
          changes_7d: ev7.count ?? 0, changes_30d: ev30.count ?? 0,
        },
        rules: { live: rules.filter((r) => phase(r) === "live").length, upcoming: rules.filter((r) => phase(r) === "upcoming").length, paused: rules.filter((r) => phase(r) === "paused").length, ended_30d: rules.filter((r) => phase(r) === "ended").length, branch_only: rules.filter((r) => phase(r) === "live" && (r.branch_ids as string[]).length).length },
        schedules: sched, last_change: lastChange,
        connections: {
          catalog_at: cat.data?.finished_at ?? null, catalog_status: cat.data?.status ?? null, stats_at: stat.data?.refreshed_at ?? null,
          last_order_at: lastOrder.data?.[0]?.created_at ?? null, orders_7d: lastOrder.count ?? 0,
          ai: aiProvider(), drafts: drafts.count ?? 0, share_links: links.count ?? 0, now: nowIso,
        },
        sync_runs: { catalog: catRuns.data ?? [], legacy: legRuns.data ?? [] },
        names: Object.fromEntries(emps.map((e) => [e.id, [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname])),
      });
    }
    if (view === "log") {
      // ประวัติราคาทั้งระบบ (ทุกสินค้า) — กรองประเภท/คน/ช่วงวันที่/ค้นหา · แบ่งหน้า
      const sp = req.nextUrl.searchParams;
      const kinds = (sp.get("kinds") ?? "").split(",").filter((k) => ["list_price", "list_schedule", "list_schedule_cancel", "rule_create", "rule_update", "rule_status"].includes(k));
      const before = Number(sp.get("before")) || null;
      let q = sb.from("pos_price_events").select("id,kind,product_ids,rule_id,batch_id,before,after,actor_id,at").order("id", { ascending: false }).limit(200);
      if (kinds.length) q = q.in("kind", kinds);
      if (sp.get("actor") && UUID.test(sp.get("actor")!)) q = q.eq("actor_id", sp.get("actor")!);
      if (sp.get("from")) q = q.gte("at", sp.get("from")!);
      if (sp.get("to")) q = q.lt("at", sp.get("to")!);
      if (before) q = q.lt("id", before);
      const { data, error } = await q;
      if (error) throw Error("อ่านประวัติราคาไม่สำเร็จ");
      const pids = [...new Set((data ?? []).flatMap((e) => (e.product_ids as string[]) ?? []))];
      const prods = pids.length ? ((await sb.from("products").select("id,sku,name_th,brand_id").in("id", pids.slice(0, 5000))).data ?? []) : [];
      const pm = new Map(prods.map((p) => [p.id as string, p]));
      const term = (sp.get("q") ?? "").trim().toLowerCase();
      const events = (data ?? []).filter((e) => {
        const ps = ((e.product_ids as string[]) ?? []).map((id) => pm.get(id)).filter(Boolean);
        if (c.brands !== null && ps.some((p) => !c.brands!.includes(p!.brand_id as string))) return false;
        if (!term) return true;
        return ps.some((p) => `${p!.sku} ${p!.name_th}`.toLowerCase().includes(term)) || JSON.stringify(e.after ?? {}).toLowerCase().includes(term);
      });
      const actors = [...new Set(events.map((e) => e.actor_id).filter(Boolean))] as string[];
      const bids = [...new Set(events.map((e) => e.batch_id).filter(Boolean))] as string[];
      const [emps, batches, allActors] = await Promise.all([
        actors.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", actors) : Promise.resolve({ data: [] as { id: string; first_name: string; last_name: string | null; nickname: string | null }[] }),
        bids.length ? sb.from("pos_price_batches").select("id,title,status").in("id", bids) : Promise.resolve({ data: [] as { id: string; title: string; status: string }[] }),
        sb.from("pos_price_events").select("actor_id").not("actor_id", "is", null).order("id", { ascending: false }).limit(2000),
      ]);
      const ppl = [...new Set((allActors.data ?? []).map((x) => x.actor_id as string))];
      const pplE = ppl.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", ppl)).data ?? []) : [];
      const nm = (e: { first_name: string | null; last_name: string | null; nickname: string | null }) => [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname;
      return reply({
        events: events.map((e) => ({ ...e, products: ((e.product_ids as string[]) ?? []).slice(0, 20).map((id) => pm.get(id)).filter(Boolean), product_count: ((e.product_ids as string[]) ?? []).length })),
        names: Object.fromEntries((emps.data ?? []).map((e) => [e.id, nm(e)])), batches: Object.fromEntries((batches.data ?? []).map((b) => [b.id, b])),
        people: pplE.map((e) => ({ id: e.id, name: nm(e) })), next: (data ?? []).length === 200 ? (data ?? [])[199].id : null,
      });
    }
    if (view === "rules") {
      const from = req.nextUrl.searchParams.get("from"), to = req.nextUrl.searchParams.get("to");
      let q = sb.from("pos_price_rules").select("*").neq("status", "cancelled").order("starts_at", { ascending: false }).limit(500);
      if (from) q = q.gt("ends_at", from);
      if (to) q = q.lt("starts_at", to);
      const { data, error } = await q;
      if (error) throw Error("อ่านกฎราคาไม่สำเร็จ — ตรวจ migration 0081");
      let rules = data ?? [];
      if (c.brands !== null) {
        const ok = new Set(c.brands);
        const pb = rules.some((r) => r.scope === "sku") ? new Map(((await sb.from("products").select("id,brand_id").in("id", [...new Set(rules.flatMap((r) => r.product_ids as string[]))])).data ?? []).map((p) => [p.id, p.brand_id])) : new Map();
        rules = rules.filter((r) => r.scope === "sku" ? (r.product_ids as string[]).every((id) => ok.has(pb.get(id) as string)) : ok.has(r.brand_id));
      }
      const people = [...new Set(rules.flatMap((r) => [r.created_by, r.updated_by]).filter(Boolean))] as string[];
      const emps = people.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", people)).data ?? []) : [];
      // มีผลจริงไหม (0130) — สินค้าในขอบเขต · มีราคาหลัก · เปิดขาย · ตัวคิดราคาเลือกกฎนี้จริง + ตัวอย่าง
      const st = rules.length ? (await sb.rpc("pos_price_rule_stats", { p_ids: rules.map((r) => r.id) })).data ?? [] : [];
      const stats = Object.fromEntries((st as { rule_id: string }[]).map((x) => [x.rule_id, x]));
      const brIds = [...new Set(rules.flatMap((r) => r.branch_ids as string[]))];
      const brs = brIds.length ? ((await sb.from("branches").select("id,code,name_th,name").in("id", brIds)).data ?? []) : [];
      return reply({ rules, stats, branch_names: Object.fromEntries(brs.map((b) => [b.id, `${b.code} ${b.name_th ?? b.name}`])), names: Object.fromEntries(emps.map((e) => [e.id, [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname])) });
    }
    if (c.brands !== null && !c.brands.length) return reply({ products: [], brands: [], categories: [], branches: [], perms: {} });
    const prodsAll = allRows<Record<string, unknown> & { id: string }>((f, t) => { let q = sb.from("products").select("id,sku,name_th,name_en,brand_id,category_id,price,cost,is_active,track_serial,image_url,kind,updated_at").order("sku").order("id").range(f, t); if (c.brands !== null) q = q.in("brand_id", c.brands); return q; })
      .then((data) => ({ data, error: null as null | { message: string } }), (e: Error) => ({ data: null, error: { message: e.message } }));
    const [prods, brands, cats, branchesAllowed] = await Promise.all([prodsAll, sb.from("brands").select("id,name,origin").order("name"), sb.from("categories").select("id,name_th").order("name_th"), visibleBranchIds(c.authz)]);
    if (prods.error) throw Error("อ่านสินค้าไม่สำเร็จ");
    let bq = sb.from("branches").select("id,code,name,name_th,brand_id").eq("is_active", true).order("code");
    if (branchesAllowed !== null) bq = bq.in("id", branchesAllowed.length ? branchesAllowed : [NO_BRANCH]);
    const branchRows = (await bq).data ?? [];
    // แบรนด์ที่แต่ละสาขาขาย — ใช้เลือก "สาขานี้เอาแบรนด์ไหน" ตอนดาวน์โหลดเทมเพลต
    const bbm = await branchBrandMap(branchRows.map((b) => b.id));
    const branches = branchRows.map((b) => ({ ...b, brand_ids: bbm.map[b.id] ?? (b.brand_id ? [b.brand_id] : []) }));
    const eff = await effectivePrices(sb, NO_BRANCH, (prods.data ?? []).map((p) => p.id));
    // กฎที่จำกัดเฉพาะบางสาขา (ไม่โชว์ในราคากลาง) → บอกจำนวนไว้
    const now = new Date().toISOString();
    const branchRules = (await sb.from("pos_price_rules").select("scope,product_ids,category_id,brand_id").eq("status", "active").lte("starts_at", now).gt("ends_at", now).neq("branch_ids", "{}")).data ?? [];
    const cost = hasPerm(c.profile.email, c.authz, "report.cost");
    const products = (prods.data ?? []).map((p) => {
      const e = eff.get(p.id);
      const local = branchRules.filter((r) => r.scope === "sku" ? (r.product_ids as string[]).includes(p.id) : r.scope === "category" ? r.category_id === p.category_id && (!r.brand_id || r.brand_id === p.brand_id) : r.brand_id === p.brand_id).length;
      return { ...p, cost: cost ? p.cost : null, current_price: e?.price ?? Number(p.price), rule_id: e?.rule_id ?? null, rule_name: e?.rule_name ?? null, price_type: e?.price_type ?? null, rule_ends_at: e?.ends_at ?? null, branch_rules: local };
    });
    return reply({
      products, brands: c.brands === null ? brands.data ?? [] : (brands.data ?? []).filter((b) => c.brands!.includes(b.id)), categories: (cats.data ?? []).map((x) => ({ id: x.id, name: x.name_th })), branches,
      perms: { list: hasPerm(c.profile.email, c.authz, "price.list"), period: hasPerm(c.profile.email, c.authz, "price.period"), cost, review: hasPerm(c.profile.email, c.authz, "admin.product_manage") && cost && (c.authz.isSuperadmin || c.authz.data_scope === "company"), gift: hasPerm(c.profile.email, c.authz, "campaign.manage"), block: hasPerm(c.profile.email, c.authz, "product.sale_block"), hold: hasPerm(c.profile.email, c.authz, "inventory.hold"), bulk: hasPerm(c.profile.email, c.authz, "product.bulk_activate") && hasPerm(c.profile.email, c.authz, "admin.product_manage") && cost && (c.authz.isSuperadmin || c.authz.data_scope === "company"), commission: hasPerm(c.profile.email, c.authz, "commission.manage"), commission_view: hasPerm(c.profile.email, c.authz, "commission.view") },
    });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "ผิดพลาด" }, 503); }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const c = await ctx(req);
  if (!c || !c.authz.employee_id) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const sb = supabaseAdmin();
  const inScope = async (brandId: string | null, productIds: string[] = []) => {
    if (c.brands === null) return true;
    if (productIds.length) {
      const { data } = await sb.from("products").select("brand_id").in("id", productIds);
      return (data ?? []).length === productIds.length && (data ?? []).every((p) => c.brands!.includes(p.brand_id as string));
    }
    return !!brandId && c.brands.includes(brandId);
  };
  if (b?.action === "save_rule") {
    if (!hasPerm(c.profile.email, c.authz, "price.period")) return reply({ error: "ไม่มีสิทธิ์ตั้งราคาช่วงเวลา" }, 403);
    const r = (b.rule ?? {}) as Record<string, unknown>;
    const ids = Array.isArray(r.product_ids) ? (r.product_ids as unknown[]).filter((x): x is string => typeof x === "string" && UUID.test(x)) : [];
    if (!["sku", "category", "brand"].includes(String(r.scope))) return reply({ error: "เลือกขอบเขตของราคา" }, 400);
    if (r.scope !== "sku" && !(typeof r.brand_id === "string" && UUID.test(r.brand_id)) && c.brands !== null) return reply({ error: "เลือกแบรนด์" }, 400);
    if (!(await inScope((r.brand_id as string) ?? null, r.scope === "sku" ? ids : []))) return reply({ error: "ตั้งราคาได้เฉพาะสินค้าในแบรนด์ที่คุณดูแล" }, 403);
    // แก้กฎเดิม: กฎเดิมต้องอยู่ในขอบเขตด้วย
    if (typeof r.id === "string" && UUID.test(r.id) && c.brands !== null) {
      const old = (await sb.from("pos_price_rules").select("scope,brand_id,product_ids").eq("id", r.id).maybeSingle()).data;
      if (old && !(await inScope(old.brand_id, old.scope === "sku" ? old.product_ids : []))) return reply({ error: "กฎนี้อยู่นอกแบรนด์ที่คุณดูแล" }, 403);
    }
    const { data, error } = await sb.rpc("pos_save_price_rule", { p_actor: c.authz.employee_id, p_rule: { ...r, product_ids: ids } });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply({ rule: data });
  }
  if (b?.action === "import") {
    // นำเข้าราคาจากไฟล์ (ตรวจแล้วที่หน้าพรีวิว) — เซิร์ฟเวอร์ตรวจซ้ำ: สิทธิ์ + แบรนด์ + ค่า · ทั้งชุดหรือไม่มีเลย
    const rows = Array.isArray(b.rows) ? (b.rows as Record<string, unknown>[]) : [];
    if (!rows.length || rows.length > 5000) return reply({ error: "ไม่มีรายการที่จะนำเข้า (สูงสุด 5,000 แถว)" }, 400);
    const wantsList = rows.some((r) => typeof r.list_price === "number"), wantsRule = rows.some((r) => r.rule && typeof r.rule === "object");
    if (wantsList && !hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไฟล์มีการเปลี่ยนราคาหลัก แต่คุณไม่มีสิทธิ์ตั้งราคาหลัก" }, 403);
    if (wantsRule && !hasPerm(c.profile.email, c.authz, "price.period")) return reply({ error: "ไฟล์มีราคาช่วงเวลา แต่คุณไม่มีสิทธิ์ตั้งราคาช่วงเวลา" }, 403);
    const ids = rows.map((r) => String(r.product_id));
    if (ids.some((id) => !UUID.test(id)) || new Set(ids).size !== ids.length) return reply({ error: "สินค้าในไฟล์ซ้ำหรือไม่ถูกต้อง" }, 400);
    if (!(await inScope(null, ids))) return reply({ error: "มีสินค้านอกแบรนด์ที่คุณดูแลในไฟล์" }, 403);
    const ptypes = await priceTypeCodes(sb); // 6 ค่าเดิม + ประเภทที่เพิ่มเอง (0150)
    const clean = rows.map((r) => {
      const out: Record<string, unknown> = { product_id: r.product_id };
      if (typeof r.list_price === "number" && r.list_price > 0) out.list_price = Math.round(r.list_price * 100) / 100;
      const x = r.rule as Record<string, unknown> | undefined;
      if (x && ["price", "amount", "percent"].includes(String(x.mode)) && Number(x.value) > 0) out.rule = {
        name: String(x.name ?? "").slice(0, 120), price_type: ptypes.has(String(x.price_type)) ? x.price_type : "monthly",
        mode: x.mode, value: Number(x.value), rounding: ["none", "baht", "down10", "end9"].includes(String(x.rounding)) ? x.rounding : "baht",
        starts_at: x.starts_at, ends_at: x.ends_at, branch_ids: Array.isArray(x.branch_ids) ? (x.branch_ids as unknown[]).filter((v) => typeof v === "string" && UUID.test(v)) : [],
      };
      return out;
    }).filter((r) => r.list_price != null || r.rule);
    if (!clean.length) return reply({ error: "ไม่มีการเปลี่ยนแปลงในไฟล์" }, 400);
    const { data, error } = await sb.rpc("pos_import_prices", { p_actor: c.authz.employee_id, p_meta: { title: String(b.title ?? "").slice(0, 200), file_name: String(b.file_name ?? "").slice(0, 200) }, p_rows: clean });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply(data);
  }
  if (b?.action === "ai_review") {
    // AI ให้ความเห็นไฟล์ราคาก่อนนำเข้า — ส่งเฉพาะ SKU/ราคา/สถิติ (ไม่มีข้อมูลส่วนบุคคล) · ไม่มีคีย์/ล้ม → source "none" (หน้าจอใช้ผลตรวจจากกฎ)
    if (!hasPerm(c.profile.email, c.authz, "price.period") && !hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
    const sample = (Array.isArray(b.sample) ? b.sample : []).slice(0, 60) as { sku?: string }[];
    // ความรู้เพิ่มจากระบบ: ราคาอ้างอิง Dataverse · ราคาขายจริงเฉลี่ย 90 วัน · ชิ้นที่ขาย · ขายล่าสุด (ไม่มีข้อมูลลูกค้า)
    const skus = [...new Set(sample.map((r) => String(r.sku ?? "")).filter(Boolean))].slice(0, 60);
    const market: Record<string, unknown> = {};
    const hideP = c.authz.isSuperadmin ? [] : c.authz.field_access?.pricing ?? [];
    if (skus.length && !hideP.some((k) => ["ref_price", "actual_price", "sales"].includes(k))) { // ไม่มีสิทธิ์เห็นราคาอ้างอิง/ขายจริง/ยอดขาย → AI ไม่ได้ข้อมูลนี้ด้วย
      const prods = (await sb.from("products").select("sku,dv_sku_id,brand_id").in("sku", skus)).data ?? [];
      const okProds = prods.filter((x) => c.brands === null || c.brands.includes(x.brand_id as string));
      const ids = okProds.map((x) => x.dv_sku_id).filter(Boolean) as string[];
      const stats = ids.length ? ((await sb.from("dv_sku_stats").select("sku_id,ref_price,avg_price_90d,units_90d,last_sold,branches_90d").in("sku_id", ids)).data ?? []) : [];
      const sm = new Map(stats.map((x) => [x.sku_id, x]));
      for (const x of okProds) { const st = sm.get(x.dv_sku_id as string); if (st) market[x.sku as string] = { ref_price: st.ref_price, avg_sold_90d: st.avg_price_90d, units_90d: st.units_90d, last_sold: st.last_sold, branches_90d: st.branches_90d }; }
    }
    const system = `คุณคือผู้ตรวจราคาสินค้าก่อนนำเข้าระบบ POS ร้านค้าปลีกไทย ตรวจหา: ราคาพิมพ์ผิดหลัก, ใส่ราคาแทน %, ส่วนลดไม่สมเหตุผลเทียบสินค้าอื่น, ช่วงวันที่แปลก, สินค้าที่น่าจะตกหล่น, ราคาต่ำกว่าทุน
market = ความรู้จากยอดขายจริงของบริษัท ต่อ SKU: ref_price (ราคาอ้างอิง/ราคาป้ายในระบบเดิม), avg_sold_90d (ราคาที่ลูกค้าจ่ายจริงเฉลี่ย 90 วัน), units_90d (ชิ้นที่ขายได้), last_sold — ใช้เทียบว่าราคาใหม่สมเหตุผลไหม เช่น ราคาหลักใหม่ต่ำกว่าที่ขายได้จริงมาก = อาจตั้งต่ำเกิน, ราคาโปรสูงกว่าที่ขายจริงอยู่แล้ว = โปรไม่มีผล
ตอบเป็น JSON เท่านั้น: {"verdict":"ok|review|stop","summary":"สรุป 1-2 ประโยคภาษาไทย บอกว่าควรยืนยันหรือไม่ เพราะอะไร","findings":[{"severity":"high|medium|info","title":"หัวข้อสั้น","detail":"รายละเอียดสั้น","skus":["SKU"]}],"notes":[{"sku":"SKU","note":"อธิบายสั้นๆ ภาษาไทยว่าราคาใหม่แถวนี้คืออะไร เทียบกับที่เคยขายจริง เช่น 'ราคาโปรต่ำกว่าที่ขายจริงเฉลี่ย 8% · ระดับเดียวกับโปรเดือนก่อน'"}]}
วันนี้คือ today_bangkok — ช่วงวันที่ในเดือนถัดไปถือว่าปกติ · ราคาหลักเดิม 0 = สินค้าตั้งราคาครั้งแรก ไม่ใช่ความผิดปกติ · ห้ามซ้ำกับข้อสังเกตที่ระบบตรวจแล้ว (ให้เสริมเฉพาะที่เห็นเพิ่ม) · ถ้าไม่พบอะไรเพิ่ม findings เป็น [] · notes ใส่เฉพาะ SKU ที่มีข้อมูล market (สูงสุด 30) · verdict=stop เมื่อมีโอกาสสูงว่าพิมพ์ผิด`;
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    const user = JSON.stringify({ today_bangkok: today, stats: b.stats ?? {}, rule_findings: (Array.isArray(b.findings) ? b.findings : []).map((x: { title?: string }) => x.title).slice(0, 20), rows: sample, market });
    const out = await aiJson<{ verdict?: string; summary?: string; findings?: { severity?: string; title?: string; detail?: string; skus?: string[] }[]; notes?: { sku?: string; note?: string }[] }>(system, user, { timeoutMs: 25_000, maxTokens: 2200 });
    if (!out) return reply({ source: "none", market });
    return reply({ source: "ai", verdict: ["ok", "review", "stop"].includes(String(out.verdict)) ? out.verdict : "review", summary: String(out.summary ?? "").slice(0, 600),
      findings: (out.findings ?? []).slice(0, 10).map((x, i) => ({ id: `ai${i}`, severity: ["high", "medium", "info"].includes(String(x.severity)) ? x.severity : "info", title: String(x.title ?? "").slice(0, 160), detail: String(x.detail ?? "").slice(0, 400), skus: Array.isArray(x.skus) ? x.skus.map(String).slice(0, 50) : [] })),
      notes: Object.fromEntries((out.notes ?? []).filter((x) => x?.sku && x?.note).slice(0, 40).map((x) => [String(x.sku), String(x.note).slice(0, 240)])), market });
  }
  if (b?.action === "ai_map_columns") {
    // ไฟล์ที่ไม่ใช่เทมเพลตของระบบ (เช่น ใบราคาจากแบรนด์) → AI อ่านว่าแต่ละคอลัมน์คืออะไร (ราคาหลัก/ราคาโปร/ทุน/ไม่ใช้) — ส่งเฉพาะ 15 แถวแรก
    if (!hasPerm(c.profile.email, c.authz, "price.period") && !hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
    const grid = (Array.isArray(b.rows) ? b.rows : []).slice(0, 15).map((r) => (Array.isArray(r) ? r : []).slice(0, 30).map((x) => String(x ?? "").slice(0, 60)));
    if (!grid.length) return reply({ error: "ไฟล์ว่าง" }, 400);
    const ROLES = ["sku", "name", "new_list", "special", "start", "end", "branches", "type", "promo", "rounding", "cost", "ref", "ignore"];
    const system = `คุณช่วยอ่านไฟล์ราคาสินค้า (Excel/CSV) ของร้านค้าปลีกไทย ที่อาจมาจากแบรนด์หรือทีมขาย หัวตารางไม่ตรงรูปแบบ บอกว่าแต่ละคอลัมน์คืออะไร
role ที่ใช้ได้: sku (รหัสสินค้า/SKU/รหัส JST/Item code — คอลัมน์ที่ใช้จับคู่สินค้า), name (ชื่อสินค้า), new_list (ราคาขายปกติ/ราคาป้าย/RRP/SRP/ราคาตั้ง ที่จะเป็นราคาหลักใหม่), special (ราคาโปร/ราคาพิเศษ/ส่วนลด/ราคาหลังลด), start/end (วันเริ่ม/สิ้นสุดโปร), branches (สาขา), type (ประเภทราคา), promo (ชื่อโปร/แคมเปญ), rounding, cost (ทุน/dealer/ราคาส่ง — ระบบจะไม่นำเข้า), ref (ราคาเดิม/ราคาอ้างอิงเพื่อดูเฉยๆ), ignore
ระวัง: ถ้ามีหลายคอลัมน์ราคา ให้แยกให้ถูกว่าอันไหนคือราคาขายปกติ อันไหนคือราคาโปร อันไหนคือทุน · ถ้าไม่มั่นใจให้ ignore และเขียนใน cautions · ใช้ sku/new_list/special ได้อย่างละ 1 คอลัมน์
ตอบ JSON เท่านั้น: {"header_row":เลขแถวหัวตาราง (เริ่ม 0),"file_meaning":"ไฟล์นี้คืออะไร 1 ประโยค","percent_hint":true ถ้าคอลัมน์ special เป็นเปอร์เซ็นต์,"columns":[{"index":0,"role":"sku","meaning":"อธิบายสั้นๆ ว่าคอลัมน์นี้คืออะไร และทำไม"}],"cautions":["สิ่งที่ผู้ใช้ควรตรวจ"]}`;
    const out = await aiJson<{ header_row?: number; file_meaning?: string; percent_hint?: boolean; columns?: { index?: number; role?: string; meaning?: string }[]; cautions?: string[] }>(system, JSON.stringify({ rows: grid }), { timeoutMs: 25_000, maxTokens: 1500 });
    if (!out) return reply({ source: "none" });
    const hr = Number.isInteger(out.header_row) && out.header_row! >= 0 && out.header_row! < grid.length ? out.header_row! : 0;
    const used = new Set<string>();
    const columns = (out.columns ?? []).filter((x) => Number.isInteger(x.index) && x.index! >= 0 && x.index! < 30).map((x) => {
      let role = ROLES.includes(String(x.role)) ? String(x.role) : "ignore";
      if (["sku", "name", "new_list", "special", "start", "end", "branches", "type", "promo", "rounding"].includes(role)) { if (used.has(role)) role = "ignore"; else used.add(role); }
      return { index: x.index!, role, meaning: String(x.meaning ?? "").slice(0, 200) };
    });
    return reply({ source: "ai", header_row: hr, file_meaning: String(out.file_meaning ?? "").slice(0, 300), percent_hint: !!out.percent_hint, columns, cautions: (out.cautions ?? []).map(String).slice(0, 6) });
  }
  if (b?.action === "revert_batch") {
    if (!hasPerm(c.profile.email, c.authz, "price.period") && !hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
    if (!UUID.test(String(b.batch_id))) return reply({ error: "ระบุชุดไม่ถูกต้อง" }, 400);
    if (c.brands !== null) {
      const pids = [...new Set(((await sb.from("pos_price_events").select("product_ids").eq("batch_id", b.batch_id)).data ?? []).flatMap((e) => e.product_ids as string[]))];
      if (pids.length && !(await inScope(null, pids))) return reply({ error: "ชุดนี้มีสินค้านอกแบรนด์ที่คุณดูแล" }, 403);
    }
    const { data, error } = await sb.rpc("pos_revert_price_batch", { p_actor: c.authz.employee_id, p_batch: b.batch_id, p_reason: String(b.reason ?? "").slice(0, 500) });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply(data);
  }
  if (b?.action === "set_list_price") {
    if (!hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์ตั้งราคาหลัก" }, 403);
    if (!UUID.test(String(b.product_id))) return reply({ error: "ระบุสินค้าไม่ถูกต้อง" }, 400);
    if (!(await inScope(null, [String(b.product_id)]))) return reply({ error: "ตั้งราคาได้เฉพาะสินค้าในแบรนด์ที่คุณดูแล" }, 403);
    const { data, error } = await sb.rpc("pos_set_list_price", { p_actor: c.authz.employee_id, p_product: b.product_id, p_price: Number(b.price), p_reason: String(b.reason ?? "").slice(0, 500) });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply(data);
  }
  if (b?.action === "schedule_list_price") {
    // ราคาปกติแบบกำหนดวันเริ่ม (ถึงเวลาแล้ว = เปลี่ยนทันที)
    if (!hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์ตั้งราคาหลัก" }, 403);
    if (!UUID.test(String(b.product_id))) return reply({ error: "ระบุสินค้าไม่ถูกต้อง" }, 400);
    if (!(await inScope(null, [String(b.product_id)]))) return reply({ error: "ตั้งราคาได้เฉพาะสินค้าในแบรนด์ที่คุณดูแล" }, 403);
    const at = typeof b.effective_at === "string" && !Number.isNaN(Date.parse(b.effective_at)) ? new Date(b.effective_at).toISOString() : null;
    const { data, error } = await sb.rpc("pos_schedule_list_price", { p_actor: c.authz.employee_id, p_product: b.product_id, p_price: Number(b.price), p_effective_at: at, p_reason: String(b.reason ?? "").slice(0, 500) });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply(data);
  }
  if (b?.action === "cancel_list_schedule") {
    if (!hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์ตั้งราคาหลัก" }, 403);
    if (!UUID.test(String(b.id))) return reply({ error: "ระบุรายการไม่ถูกต้อง" }, 400);
    const s = (await sb.from("price_list_schedules").select("product_id").eq("id", String(b.id)).maybeSingle()).data;
    if (!s || !(await inScope(null, [s.product_id as string]))) return reply({ error: "ไม่พบรายการ หรืออยู่นอกแบรนด์ที่คุณดูแล" }, 403);
    const { data, error } = await sb.rpc("pos_cancel_list_schedule", { p_actor: c.authz.employee_id, p_id: b.id });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply(data);
  }
  if (b?.action === "prepare_dv_products") {
    // หลายรายการ (ตั้งราคาหลายรายการ/ตาราง Excel) — เฉพาะแบรนด์ที่ดูแล · สูงสุด 1,000 ต่อครั้ง
    if (!hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์ตั้งราคาหลัก — สร้างสินค้าใน POS ไม่ได้" }, 403);
    const ids = [...new Set((Array.isArray(b.sku_ids) ? b.sku_ids : []).map((x) => String(x).slice(0, 100)).filter(Boolean))].slice(0, 1000);
    if (!ids.length) return reply({ results: [] });
    const rows = (await sb.from("dv_skus").select("sku_id,brand_id").in("sku_id", ids)).data ?? [];
    const ok = rows.filter((d) => c.brands === null || (d.brand_id && c.brands.includes(d.brand_id as string))).map((d) => d.sku_id as string);
    const { data, error } = await sb.rpc("pos_prepare_dv_products", { p_actor: c.authz.employee_id, p_sku_ids: ok });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply({ results: data, skipped: ids.length - ok.length });
  }
  if (b?.action === "prepare_dv_product") {
    // สินค้าคลังกลางที่ยังไม่อยู่ใน POS → สร้างใน POS (ยังไม่เปิดขาย) เพื่อตั้งราคา
    if (!hasPerm(c.profile.email, c.authz, "price.list")) return reply({ error: "ไม่มีสิทธิ์ตั้งราคาหลัก" }, 403);
    const skuId = String(b.sku_id ?? "").slice(0, 100);
    const d = skuId ? (await sb.from("dv_skus").select("brand_id").eq("sku_id", skuId).maybeSingle()).data : null;
    if (!d) return reply({ error: "ไม่พบสินค้าในคลังกลาง" }, 404);
    if (c.brands !== null && !(d.brand_id && c.brands.includes(d.brand_id as string))) return reply({ error: "ตั้งราคาได้เฉพาะสินค้าในแบรนด์ที่คุณดูแล" }, 403);
    const { data, error } = await sb.rpc("pos_prepare_dv_product", { p_actor: c.authz.employee_id, p_sku_id: skuId });
    if (error) return reply({ error: friendly(error.message) }, 409);
    return reply(data);
  }
  return reply({ error: "คำสั่งไม่ถูกต้อง" }, 400);
}
