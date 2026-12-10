// =====================================================================
// สร้างชีตจากแม่แบบ — ฝั่งเซิร์ฟเวอร์: ใครสร้างแม่แบบไหนได้ · แหล่งข้อมูลตั้งต้น (รอบนับ/แคมเปญ/แบรนด์) · เติมข้อมูลตั้งต้น
//   รอบนับที่ยังไม่เริ่ม: เริ่ม/รับงานผ่าน /api/pos/count-runs {start} (ext.startRun) เมื่อผู้ใช้ติ๊กเริ่มเอง — สิทธิ์ inventory.count + สาขา
//   ตรวจสิทธิ์ทุกครั้งด้วยคีย์เดิมของระบบปลายทาง (TEMPLATES[].access) + สิทธิ์รายแบรนด์ (aclFor) + ขอบเขตสาขา
//   ต้นทุน: ต้องมี report.cost + product.cost_manage · แบรนด์ = ACL report.cost ∩ ขอบเขตแบรนด์ · ซ่อนคอลัมน์ต้นทุน (field_access.pricing) = ไม่เติมให้
//   ถูกจำกัดแบรนด์ → ไม่เห็นสินค้าที่ไม่มีแบรนด์ (ตรงกับ /api/admin/catalog)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppAuthz } from "@/lib/sso/types";
import type { PermissionKey } from "@/lib/permissions";
import { hasPerm } from "@/lib/sso/guard";
import { aclBrands, aclFor } from "@/lib/sso/access";
import { visibleBranchIds, visibleBrandIds } from "@/lib/sso/scope";
import { PosError } from "@/lib/server/pos-context";
import { loadRunDetail, loadRuns, runBranch } from "@/lib/server/count-runs";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { TEMPLATES, templateAllowed, templateById, type SheetTemplate } from "@/lib/sheets/templates";
import { effectivePrices } from "@/lib/server/effective-prices";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONE = "00000000-0000-0000-0000-000000000000";
export type Who = { email: string; authz: AppAuthz };
type Lang = "th" | "en" | "zh";

const has = (w: Who) => (k: string) => hasPerm(w.email, w.authz, k as PermissionKey);
export const allowedTemplates = (w: Who) => TEMPLATES.filter((t) => templateAllowed(t, has(w))).map((t) => t.id);
export function requireTemplate(w: Who, id: unknown): SheetTemplate {
  const t = templateById(typeof id === "string" ? id : null);
  if (!t) throw new PosError("ไม่พบแม่แบบ");
  if (!templateAllowed(t, has(w))) throw new PosError(`ไม่มีสิทธิ์สร้างชีตแม่แบบ "${t.th}" (ต้องมี ${t.access.perms.join(t.access.mode === "all" ? " + " : " หรือ ")})`, 403);
  return t;
}

/** แบรนด์ที่เห็นได้สำหรับฟีเจอร์ k = ACL รายแบรนด์ ∩ ขอบเขตแบรนด์หลัก · null = ทุกแบรนด์ */
async function brandsFor(w: Who, k: PermissionKey): Promise<string[] | null> {
  const a = aclBrands(await aclFor(w.email, w.authz, k)), s = visibleBrandIds(w.authz);
  return a === null ? s : s === null ? a : a.filter((b) => s.includes(b));
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any, cap = 20_000): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < cap; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}
type Prod = { id: string; sku: string; name_th: string; price: number | null; cost: number | null; is_active: boolean; brand_id: string | null; category_id?: string | null; track_serial: boolean | null; unit_condition: string | null };
async function products(sb: SupabaseClient, brands: string[] | null, cols: string, filter?: { active?: boolean; brand?: string; q?: string }): Promise<Prod[]> {
  return pageAll<Prod>((f, t) => {
    let q = sb.from("products").select(cols).order("sku").range(f, t);
    if (brands !== null) q = q.in("brand_id", brands.length ? brands : [NONE]);
    if (filter?.brand) q = q.eq("brand_id", filter.brand);
    if (filter?.active != null) q = q.eq("is_active", filter.active);
    if (filter?.q) { const s = filter.q.replace(/[,()*%\\:"]/g, "_"); q = q.or(`sku.ilike.*${s}*,name_th.ilike.*${s}*`); }
    return q;
  });
}
async function onHand(sb: SupabaseClient): Promise<Set<string>> {
  const lv = await pageAll<{ product_id: string }>((f, t) => sb.from("stock_levels").select("product_id").neq("qty_on_hand", 0).order("product_id").range(f, t), 200_000);
  return new Set(lv.map((l) => l.product_id));
}
const bkkDate = (iso: unknown) => (typeof iso === "string" && iso ? new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 10) : null);

/** แหล่งข้อมูลตั้งต้นของแม่แบบ (ให้เมนูเลือก) */
export async function templateSources(sb: SupabaseClient, w: Who, t: SheetTemplate): Promise<Record<string, unknown>> {
  if (t.prefill === "count_run") {
    const vb = await visibleBranchIds(w.authz), today = bkkToday();
    const runs = await loadRuns(sb, { branchIds: vb ?? undefined, from: dayStr(dayNum(today) - 45), to: today });
    // รอบที่ยังไม่เริ่ม (ถึงเวลาแล้ว/ก่อนเวลา ≤ 12 ชม.) → "เริ่มรอบนับ" ได้ถ้ามีสิทธิ์นับสาขานั้น (inventory.count + ผูกพนักงาน · ตรงกับ /api/pos/count-runs start)
    const canStart = !!w.authz.employee_id && hasPerm(w.email, w.authz, "inventory.count"), soon = Date.now() + 12 * 3600_000;
    const startable = (r: (typeof runs)[number]) => canStart && !r.session_id && (r.phase === "open" || r.phase === "overdue" || (r.phase === "upcoming" && Date.parse(r.starts_at) <= soon));
    return { can_start: canStart, runs: runs.filter((r) => r.session_id || startable(r)).sort((a, b) => b.run_date.localeCompare(a.run_date)).slice(0, 200)
      .map((r) => ({ id: r.id, plan_name: r.plan_name, branch_name: r.branch_name, run_date: r.run_date, phase: r.phase, count_no: r.count_no, lines: r.progress?.total ?? null, startable: !r.session_id, kind_allowed: r.kind_allowed, blind: r.blind, mode: r.mode })) };
  }
  if (t.prefill === "campaign") {
    const scope = visibleBrandIds(w.authz);
    const r = await sb.from("campaigns").select("id,name,code,starts_at,ends_at,active,brand_ids").is("archived_at", null).order("created_at", { ascending: false }).limit(300);
    if (r.error) throw Error(r.error.message);
    const ok = (b: string[] | null) => scope === null || !b?.length || b.some((x) => scope.includes(x));
    return { campaigns: (r.data ?? []).filter((c) => ok(c.brand_ids as string[] | null)).map((c) => ({ id: c.id, name: c.name, code: c.code, starts_at: c.starts_at, ends_at: c.ends_at, active: c.active })) };
  }
  if (t.id === "commission") {
    // แผนค่าคอม: แผนปัจจุบันตามแบรนด์ที่เห็น (เลือกแผน / ทั้งแบรนด์)
    const { currentPlans, commissionBrands } = await import("@/lib/server/commission");
    const [plans, cb] = await Promise.all([currentPlans(sb, w), commissionBrands(w)]);
    let qb = sb.from("brands").select("id,name").order("name").limit(500);
    if (cb !== null) qb = qb.in("id", cb.length ? cb : [NONE]);
    return { brands: (await qb).data ?? [], plans: plans.filter((p) => p.status !== "cancelled").map((p) => ({ code: p.code, name: p.name, version: p.version, status: p.status, brand_id: p.brand_id, starts_at: p.starts_at })) };
  }
  // ราคา/ต้นทุน/ข้อมูลสินค้า → แบรนด์ที่เลือกกรองได้
  const brands = await brandsFor(w, t.id === "cost" ? "report.cost" : "sales.view");
  let q = sb.from("brands").select("id,name").order("name").limit(500);
  if (brands !== null) q = q.in("id", brands.length ? brands : [NONE]);
  const r = await q;
  return { brands: r.data ?? [] };
}

/** เติมข้อมูลตั้งต้น → { rows (คีย์ตามคอลัมน์แม่แบบ), title } — ไม่เคยส่งค่าที่ผู้ใช้ไม่มีสิทธิ์เห็น */
/** ext.startRun = เริ่มรอบนับตามตาราง (รับงาน) ผ่านเส้นทางเดิม POST /api/pos/count-runs {start} — ผู้เรียก (route) ส่งให้ */
export type TemplateRowsExt = { startRun?: (runId: string, kind: "qty" | "sn" | null) => Promise<void> };
export async function templateRows(sb: SupabaseClient, w: Who, t: SheetTemplate, prefill: Record<string, unknown>, lang: Lang, ext: TemplateRowsExt = {}): Promise<{ rows: Record<string, unknown>[]; title: string | null; /** แม่แบบหลายชีต: แถวของชีตเพิ่มตามคีย์ส่วน */ parts?: Record<string, Record<string, unknown>[]> }> {
  const mode = String(prefill.mode ?? "blank");
  if (mode === "blank") return { rows: [], title: null };
  if (t.id === "commission" && mode === "current") return commissionRows(sb, w, prefill, lang);
  const L = (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
  const brandOpt = typeof prefill.brand_id === "string" && UUID.test(prefill.brand_id) ? prefill.brand_id : undefined;

  if ((t.id === "price" || t.id === "cost") && mode === "current") {
    const isCost = t.id === "cost";
    if (isCost && !w.authz.isSuperadmin && (w.authz.field_access?.pricing ?? []).includes("cost")) throw new PosError("คุณถูกซ่อนคอลัมน์ต้นทุน — เติมต้นทุนปัจจุบันให้ไม่ได้", 403);
    const brands = await brandsFor(w, isCost ? "report.cost" : "sales.view");
    if (brandOpt && brands !== null && !brands.includes(brandOpt)) throw new PosError("แบรนด์นี้อยู่นอกสิทธิ์ของคุณ", 403);
    const all = await products(sb, brands, "id,sku,name_th,price,cost,is_active,brand_id", { brand: brandOpt });
    const stocked = prefill.scope !== "all" ? await onHand(sb) : null;
    const list = stocked ? all.filter((p) => p.is_active || stocked.has(p.id)) : all;
    // ราคา: ราคาหลัก + ราคาขายตอนนี้ (ตัวคิดกลาง pos_effective_prices ทุกสาขา) ให้ดูเทียบ · ช่อง "ราคาหลักใหม่" เว้นว่าง = ไม่เปลี่ยน
    const eff = isCost ? null : await effectivePrices(sb, NONE, list.map((p) => p.id));
    const rows = list.map((p) => isCost
      ? { sku: p.sku, name: p.name_th, current: Number(p.cost ?? 0), cost: Number(p.cost ?? 0) }
      : { sku: p.sku, name: p.name_th, cur_list: p.price == null ? null : Number(p.price), cur_now: eff?.get(p.id)?.price ?? (p.price == null ? null : Number(p.price)) });
    return { rows, title: isCost ? L("ต้นทุนสินค้า", "Product costs", "商品成本") : L("ตั้งราคาสินค้า", "Product prices", "商品定价") };
  }

  if (t.id === "stock_count" && mode === "count_run") {
    const runId = String(prefill.run_id ?? "");
    if (!UUID.test(runId)) throw new PosError("เลือกรอบนับก่อน");
    const br = await runBranch(sb, runId);
    if (!br) throw new PosError("ไม่พบรอบนับ", 404);
    const vb = await visibleBranchIds(w.authz);
    if (vb !== null && !vb.includes(br)) throw new PosError("รอบนี้อยู่นอกสาขาที่คุณดูแล", 403);
    // Blind count: ยอดระบบ/ผลนับถูกซ่อนตามกฎเดิมของหน้านับ (loadRunDetail)
    const viewer = { actorId: w.authz.employee_id ?? null, canApprove: hasPerm(w.email, w.authz, "inventory.count_approve") };
    let d = await loadRunDetail(sb, runId, viewer);
    if (!d) throw new PosError("ไม่พบรอบนับ", 404);
    // ยังไม่มีใครเริ่ม → เริ่ม/รับงานก่อน (เส้นทางเดิมตรวจสิทธิ์นับ + สาขา + เวลา + ชนิดการนับ)
    if (!d.run.session_id && prefill.start === true) {
      if (!ext.startRun) throw new PosError("เริ่มรอบนับจากที่นี่ไม่ได้");
      const kind = prefill.kind === "qty" || prefill.kind === "sn" ? prefill.kind : null;
      if (d.run.kind_allowed === "choose" && !kind) throw new PosError("เลือกวิธีนับก่อน (นับแบบกล่อง หรือ นับแบบ SN)");
      await ext.startRun(runId, kind);
      d = await loadRunDetail(sb, runId, viewer);
      if (!d) throw new PosError("ไม่พบรอบนับ", 404);
    }
    if (!d.lines.length) throw new PosError(d.run.session_id ? "รอบนี้ไม่มีรายการสินค้า" : "รอบนี้ยังไม่เริ่มนับ — ติ๊ก “เริ่มรอบนับ (รับงาน)” หรือเริ่มที่หน้านับ");
    const rows = d.lines.map((l) => ({
      sku: l.sku, name: l.name, system: l.sys, counted: l.counted,
      note: l.skipped ? `${L("ข้าม", "Skipped", "跳过")}${l.skip_reason ? `: ${l.skip_reason}` : ""}` : l.needs_recount ? L("ต้องนับซ้ำ", "Needs recount", "需复盘") : null,
    }));
    return { rows, title: `${L("ผลนับสต๊อก", "Stock count", "盘点结果")} · ${d.run.branch_name} · ${d.run.run_date}${d.hidden ? ` (${L("นับแบบปิดยอด", "blind", "盲盘")})` : ""}` };
  }

  if (t.id === "campaign_sku" && mode === "campaign") {
    const cid = String(prefill.campaign_id ?? "");
    if (!UUID.test(cid)) throw new PosError("เลือกแคมเปญก่อน");
    const [c, ps] = await Promise.all([
      sb.from("campaigns").select("id,name,starts_at,ends_at,brand_ids").eq("id", cid).maybeSingle(),
      sb.from("campaign_products").select("sku,name,role,gift_qty,gift_group,gift_priority").eq("campaign_id", cid).order("role").order("gift_priority").limit(400),
    ]);
    if (!c.data) throw new PosError("ไม่พบแคมเปญ", 404);
    const scope = visibleBrandIds(w.authz), bids = (c.data.brand_ids as string[] | null) ?? [];
    if (scope !== null && bids.length && !bids.some((x) => scope.includes(x))) throw new PosError("แคมเปญนี้อยู่นอกแบรนด์ที่คุณดูแล", 403);
    // วันที่อยู่ระดับแคมเปญ (campaigns.starts_at/ends_at) ไม่ใช่รายแถว → ใส่ในชื่อไฟล์แทน · role เป็นค่าระบบ (ชีตแสดงป้ายตามภาษา)
    const rows = (ps.data ?? []).map((p) => ({
      sku: p.sku, name: p.name, role: p.role === "gift" ? "gift" : "eligible",
      qty: p.role === "gift" ? Number(p.gift_qty ?? 1) || 1 : null,
      gift_group: p.role === "gift" ? (p.gift_group as string | null) ?? null : null,
      gift_priority: p.role === "gift" && p.gift_group ? Number(p.gift_priority ?? 0) : null,
    }));
    const start = bkkDate(c.data.starts_at), end = bkkDate(c.data.ends_at);
    return { rows, title: `${L("สินค้าในแคมเปญ", "Campaign SKUs", "活动商品")} · ${c.data.name}${start || end ? ` (${start ?? "…"} – ${end ?? "…"})` : ""}` };
  }

  if (t.id === "product_bulk" && mode === "filter") {
    const brands = await brandsFor(w, "sales.view");
    if (brandOpt && brands !== null && !brands.includes(brandOpt)) throw new PosError("แบรนด์นี้อยู่นอกสิทธิ์ของคุณ", 403);
    const status = prefill.status === "active" ? true : prefill.status === "inactive" ? false : undefined;
    const q = typeof prefill.q === "string" ? prefill.q.trim().slice(0, 60) : "";
    const list = await products(sb, brands, "id,sku,name_th,price,is_active,brand_id,category_id,track_serial,unit_condition", { brand: brandOpt, active: status, q: q || undefined });
    const [bn, cn] = await Promise.all([sb.from("brands").select("id,name").limit(2000), sb.from("categories").select("id,name_th").limit(5000)]);
    const bName = new Map((bn.data ?? []).map((x) => [x.id as string, x.name as string])), cName = new Map((cn.data ?? []).map((x) => [x.id as string, x.name_th as string]));
    // ช่องแก้ = ค่าปัจจุบัน (แบรนด์/หมวด/SN/เปิดขาย) · ราคาขายใหม่เว้นว่าง = ไม่เปลี่ยน → พรีวิวเห็นเฉพาะที่แก้จริง
    const rows = list.slice(0, t.maxRows).map((p) => ({ sku: p.sku, name: p.name_th, cur_price: p.price == null ? null : Number(p.price), brand: p.brand_id ? bName.get(p.brand_id) ?? null : null,
      category: p.category_id ? cName.get(p.category_id) ?? null : null, track_serial: !!p.track_serial, activate: !!p.is_active, unit_condition: p.unit_condition || null }));
    return { rows, title: L("ข้อมูลสินค้าหลายรายการ", "Product bulk fields", "批量商品字段") };
  }
  throw new PosError("แม่แบบนี้เติมข้อมูลแบบนี้ไม่ได้");
}

/** แผนค่าคอมในระบบ → แถวของ 3 ชีต (เลือกแผนด้วย code · หรือทุกแผนของแบรนด์) — ตามแบรนด์ที่เห็นเท่านั้น */
async function commissionRows(sb: SupabaseClient, w: Who, prefill: Record<string, unknown>, lang: Lang) {
  const { currentPlans } = await import("@/lib/server/commission");
  const { planToRows } = await import("@/lib/commission/sheet");
  const code = typeof prefill.code === "string" ? prefill.code.trim().slice(0, 40) : "";
  const brand = typeof prefill.brand_id === "string" && UUID.test(prefill.brand_id) ? prefill.brand_id : undefined;
  const plans = (await currentPlans(sb, w, { code: code || undefined, brand })).filter((p) => code || p.status !== "cancelled");
  if (code && !plans.length) throw new PosError("ไม่พบแผน หรือแผนอยู่นอกแบรนด์ที่คุณเห็น", 404);
  if (!code && brand && !plans.length) return commissionStarter(sb, w, brand, lang); // แบรนด์ที่ยังไม่มีแผน → แผนตั้งต้น 1 แผน (กรอกต่อได้เลย)
  const ids = { b: [...new Set(plans.map((p) => p.brand_id).filter(Boolean))] as string[], c: [...new Set(plans.flatMap((p) => p.lines.map((l) => l.category_id)).filter(Boolean))] as string[], p: [...new Set(plans.flatMap((p) => p.lines.flatMap((l) => l.product_ids)))], br: [...new Set(plans.flatMap((p) => [...p.branch_ids, ...p.lines.flatMap((l) => l.branch_ids)]))] };
  const [bn, cn, pn, brn] = await Promise.all([
    ids.b.length ? sb.from("brands").select("id,name").in("id", ids.b) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    ids.c.length ? sb.from("categories").select("id,name_th").in("id", ids.c) : Promise.resolve({ data: [] as { id: string; name_th: string }[] }),
    ids.p.length ? sb.from("products").select("id,sku,name_th").in("id", ids.p.slice(0, 2000)) : Promise.resolve({ data: [] as { id: string; sku: string; name_th: string }[] }),
    ids.br.length ? sb.from("branches").select("id,code").in("id", ids.br) : Promise.resolve({ data: [] as { id: string; code: string }[] }),
  ]);
  const m = <T extends { id: string }>(rows: T[] | null, k: keyof T) => new Map((rows ?? []).map((x) => [x.id, String(x[k])]));
  const B = m(bn.data, "name"), C = m(cn.data, "name_th"), P = m(pn.data, "sku"), PN = m(pn.data, "name_th"), BR = m(brn.data, "code");
  const r = planToRows(plans, { brand: (id) => (id ? B.get(id) ?? "" : ""), category: (id) => (id ? C.get(id) ?? "" : ""), sku: (id) => P.get(id) ?? id, branch: (id) => BR.get(id) ?? id, product: (id) => PN.get(id) ?? "" });
  const L = (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
  return { rows: r.P, parts: { targets: r.T, splits: r.S }, title: code && plans[0] ? `${L("แผนค่าคอม", "Commission plan", "佣金计划")} · ${plans[0].code} ${plans[0].name}` : L("แผนค่าคอมมิชชัน", "Commission plans", "佣金计划") };
}

/** แผนตั้งต้นของแบรนด์ที่ยังไม่มีแผน (ปุ่ม "ตั้งค่าคอมแบรนด์นี้") — ร่าง · รายเดือนเริ่มต้นเดือนนี้ · ผู้รับผิดชอบ = ผู้สร้าง · รายการ "ทั้งแบรนด์" 1% · คนขาย 100%
 *  ตรวจสิทธิ์แบรนด์เหมือนแผนจริง (แบรนด์ที่เห็นแผนค่าคอม) */
async function commissionStarter(sb: SupabaseClient, w: Who, brand: string, lang: Lang) {
  const { commissionBrands } = await import("@/lib/server/commission");
  const cb = await commissionBrands(w);
  if (cb !== null && !cb.includes(brand)) throw new PosError("แบรนด์นี้อยู่นอกสิทธิ์ของคุณ", 403);
  const [b, me] = await Promise.all([
    sb.from("brands").select("id,name").eq("id", brand).maybeSingle(),
    sb.from("employees").select("first_name,last_name,nickname").ilike("email", w.email.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle(),
  ]);
  if (!b.data) throw new PosError("ไม่พบแบรนด์", 404);
  const L = (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), start = `${today.slice(0, 8)}01`;
  const code = `${String(b.data.name).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "PLAN"}-${start.slice(2, 4)}${start.slice(5, 7)}`;
  const nm = me.data ? (String(me.data.nickname ?? "").trim() || [me.data.first_name, me.data.last_name].filter(Boolean).join(" ")) : "";
  // แบบง่าย: คิดจากยอดขายทั้งแบรนด์ 1% (แก้ % ได้เลย) · อยากให้แต่ละสินค้าได้ต่างกัน → เปลี่ยน “คิดค่าคอมจาก” เป็นรายสินค้า แล้วเพิ่มแถวในแท็บเป้าและขั้น
  const P = [{ code, name: `${b.data.name} ${start.slice(0, 7)}`, brand: b.data.name, basis: "brand", rate: 1, period: "monthly", start, status: "draft", owner: [{ k: w.email.toLowerCase(), n: nm || w.email }], legacy: true }];
  const T: Record<string, unknown>[] = [];
  const S = [{ plan: code, role: "seller", share: "pool_pct", value: 100, stake: L("คนขายหน้าร้าน", "Store sellers", "门店销售") }];
  return { rows: P, parts: { targets: T, splits: S }, title: `${L("แผนค่าคอม", "Commission plan", "佣金计划")} · ${b.data.name}` };
}
