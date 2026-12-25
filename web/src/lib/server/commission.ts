// =====================================================================
// แผนค่าคอมมิชชัน (0154) ฝั่งเซิร์ฟเวอร์ — โหลดบริบทตามสิทธิ์ · ยอดจริง (pos_commission_facts) · คิดผล (lib/commission/engine) · นำชีตไปใช้
//   แบรนด์ที่เห็น = ACL รายแบรนด์ (sales.view) ∩ ขอบเขตแบรนด์ · สาขาที่เห็น = visibleBranchIds · ต้นทุน/กำไร = costAccess (report.cost + แบรนด์)
//   ใช้ร่วม: /api/admin/commission (หน้าดู + นำไปใช้) · พรีวิวชีต (sheet-preview) · ตัวตรวจในชีต (sheet-lint) · สร้างชีตจากแผน (sheet-templates)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { permAnyBrand } from "@/lib/sso/access";
import { visibleBranchIds } from "@/lib/sso/scope";
import { brandsFor, costAccess, type Who } from "@/lib/server/cost-access";
import { PEOPLE_EMP_COLS, PEOPLE_GRANT_COLS, peopleFromRows } from "@/lib/server/guide";
import { reqMemo } from "@/lib/req-memo";
import type { Workbook } from "@/lib/sheets/model";
import type { SheetTemplate, TemplateBinding } from "@/lib/sheets/templates";
import { bkkToday } from "@/lib/count-schedule";
import { goalMonths, goalSum } from "@/lib/commission/goals";
import { computePlan, factLinesOf, lineFactKey, parseFacts, type Facts, type Plan, type PlanResult, type Staff } from "@/lib/commission/engine";
import { commissionSheetSkus, type CBranch, type CExisting, type CPerson, type CProduct, type CRef, type CommissionCtx } from "@/lib/commission/sheet";

const NONE = "00000000-0000-0000-0000-000000000000";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any, cap = 50_000): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < cap; f += 1000) { const r = (await q(f, f + 999)) as { data: T[] | null; error: { message: string } | null }; if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}

export type PlanRow = Plan & { id: string; version: number; is_current: boolean; content_hash: string; source_sheet_id: string | null; source_sheet_version: number | null; batch_id: string | null; change_reason: string | null; created_by_key: string | null; created_by_name: string | null; created_at: string; superseded_at: string | null };
export const PLAN_COLS = "id,code,version,is_current,brand_id,name,period_type,starts_at,ends_at,status,owner_key,owner_name,approvers,branch_ids,include_legacy,lines,splits,note,content_hash,source_sheet_id,source_sheet_version,batch_id,change_reason,created_by_key,created_by_name,created_at,superseded_at";
export const asPlan = (r: Record<string, unknown>): PlanRow => ({ ...(r as unknown as PlanRow), approvers: (r.approvers as Plan["approvers"]) ?? [], branch_ids: (r.branch_ids as string[]) ?? [], lines: (r.lines as Plan["lines"]) ?? [], splits: (r.splits as Plan["splits"]) ?? [] });

const andB = (a: string[] | null, b: string[] | null) => (a === null ? b : b === null ? a : a.filter((x) => b.includes(x)));
const orB = (a: string[] | null, b: string[] | null) => (a === null || b === null ? null : [...new Set([...a, ...b])]);
/** แบรนด์ที่ผู้ใช้เห็นแผนค่าคอม (null = ทุกแบรนด์) = เห็นยอดขาย ∩ (ดูค่าคอม ∪ ตั้งค่าคอม) ของแบรนด์นั้น (ตั้งรายแบรนด์ได้ที่ ผู้ใช้ & สิทธิ์ › สิทธิ์รายแบรนด์) */
export async function commissionBrands(w: Who): Promise<string[] | null> {
  const [s, v, m] = await Promise.all([brandsFor(w, "sales.view"), brandsFor(w, "commission.view"), brandsFor(w, "commission.manage")]);
  return andB(s, orB(v, m));
}
/** แบรนด์ที่ผู้ใช้ตั้งค่าคอมได้ (ผู้ตั้งค่ารายแบรนด์) */
export async function commissionManageBrands(w: Who): Promise<string[] | null> {
  const [s, m] = await Promise.all([brandsFor(w, "sales.view"), brandsFor(w, "commission.manage")]);
  return andB(s, m);
}

/** แผนปัจจุบันตามสิทธิ์แบรนด์ */
export async function currentPlans(sb: SupabaseClient, w: Who | null, o: { code?: string; brand?: string } = {}): Promise<PlanRow[]> {
  const brands = w ? await commissionBrands(w) : null;
  if (brands !== null && !brands.length) return [];
  let q = sb.from("pos_commission_plans").select(PLAN_COLS).eq("is_current", true).order("starts_at", { ascending: false }).limit(500);
  if (brands !== null) q = q.in("brand_id", brands);
  if (o.code) q = q.ilike("code", o.code.replace(/[%_\\]/g, (m) => `\\${m}`));
  if (o.brand) q = q.eq("brand_id", o.brand);
  const r = await q;
  if (r.error) throw Error(r.error.message);
  return (r.data ?? []).map((x) => asPlan(x as Record<string, unknown>));
}

export type People = { people: CPerson[]; staff: Staff[]; empKey: Map<string, string>; empName: Map<string, string>; dvNames: Map<string, string>; branchRows: { id: string; code: string; name: string | null; name_th: string | null; brand_id: string | null; is_active: boolean | null }[] };
/** คน (คีย์ = อีเมลตัวเล็ก / emp:<id>) + สาขา + บทบาท · แผนที่คนขาย e:<employee_id> → คีย์บุคคล
 *  ถามฐานข้อมูลรอบเดียวแบบขนาน (พนักงาน · สิทธิ์ผู้ใช้ · สาขาเสริม · สาขา · ชื่อคนขาย Lark) · memo = ออบเจกต์ของคำขอ (จำผลทั้งคำขอ) */
export function loadPeople(sb: SupabaseClient, memo?: object | null): Promise<People> {
  return reqMemo(memo, "commission:people", () => loadPeople0(sb));
}
async function loadPeople0(sb: SupabaseClient): Promise<People> {
  const [emps, grants, eb, brs, dv] = await Promise.all([
    sb.from("employees").select(PEOPLE_EMP_COLS).limit(5000),
    sb.from("app_user_grants").select(PEOPLE_GRANT_COLS).limit(5000),
    sb.from("employee_branches").select("employee_id,branch_id").limit(20000),
    sb.from("branches").select("id,code,name,name_th,brand_id,is_active").order("code").limit(2000),
    sb.from("dv_salesperson_map").select("name_key,sample_name").limit(5000),
  ]);
  const ppl = peopleFromRows(emps.data ?? [], grants.data ?? [], brs.data ?? []);
  const codeToId = new Map((brs.data ?? []).map((b) => [String(b.code), String(b.id)]));
  const extra = new Map<string, string[]>(); for (const x of eb.data ?? []) extra.set(String(x.employee_id), [...(extra.get(String(x.employee_id)) ?? []), String(x.branch_id)]);
  const empKey = new Map<string, string>(), empName = new Map<string, string>(), branchesOf = new Map<string, string[]>(), roleOf = new Map<string, string>();
  for (const e of (emps.data ?? []) as Record<string, unknown>[]) {
    const key = e.email ? String(e.email).toLowerCase() : `emp:${e.id}`;
    const full = [e.first_name, e.last_name].filter(Boolean).join(" "), nick = String(e.nickname ?? "").trim();
    empKey.set(String(e.id), key); empName.set(String(e.id), (nick && full && nick !== full && !full.includes(nick) ? `${nick} · ${full}` : nick || full) || key);
    branchesOf.set(key, [...new Set([...(e.home_branch_id ? [String(e.home_branch_id)] : []), ...(extra.get(String(e.id)) ?? [])])]);
    roleOf.set(key, String(e.role ?? "staff"));
  }
  const people: CPerson[] = ppl.map((p) => ({ key: p.key, name: p.name, role: roleOf.get(p.key) ?? p.role, active: p.active, branches: branchesOf.get(p.key) ?? (p.branch ? [codeToId.get(p.branch)].filter((x): x is string => !!x) : []) }));
  const staff: Staff[] = people.filter((p) => p.active && (p.role === "manager" || p.role === "supervisor")).map((p) => ({ key: p.key, name: p.name, role: p.role, branches: p.branches }));
  return { people, staff, empKey, empName, dvNames: new Map((dv.data ?? []).map((x) => [String(x.name_key), String(x.sample_name)])), branchRows: (brs.data ?? []) as People["branchRows"] };
}

/** สินค้าเฉพาะที่ชีตอ้างถึง (+ สินค้าในแผนเดิม) แทนการโหลดทั้งแคตตาล็อก — ผลเท่าเดิมกับตัวตรวจ:
 *  ต่อ SKU ใช้ ilike แบบ "ตัวอักษรตามลำดับ" (ครอบทั้งตรงตัว ไม่สนตัวพิมพ์/ช่องว่าง และแบบตัดขีด/จุด ที่ตัวตรวจใช้แนะนำ) แล้วโหลดแถวจริงครั้งเดียวเรียงแบบเดียวกับฐานข้อมูล
 *  SKU เยอะ/ว่าง/ผลเยอะเกิน → กลับไปโหลดทั้งหมดของแบรนด์ที่เห็น (ปลอดภัย) */
const PROD_COLS = "id,sku,name_th,brand_id,category_id";
async function productsFor(sb: SupabaseClient, brands: string[] | null, skus: string[] | null, extraIds: string[]): Promise<CProduct[]> {
  if (brands !== null && !brands.length) return [];
  const all = () => pageAll<CProduct>((f, t) => { let q = sb.from("products").select(PROD_COLS).order("sku").order("id").range(f, t); if (brands !== null) q = q.in("brand_id", brands); return q; });
  if (skus === null || skus.length > 60) return all();
  const pats = skus.map((s) => s.replace(/[\s\-_./]/g, "").toUpperCase()).filter((v, i, a) => a.indexOf(v) === i);
  if (pats.some((p) => !p)) return all();
  const esc = (c: string) => (c === "*" ? "_" : c === "%" || c === "\\" ? `\\${c}` : c); // * = ตัวแทนของ PostgREST → ใช้ _ (กว้างกว่าได้ ไม่ตกหล่น)
  const hits = await Promise.all(pats.map(async (p) => { let q = sb.from("products").select("id").ilike("sku", `%${[...p].map(esc).join("%")}%`).limit(201); if (brands !== null) q = q.in("brand_id", brands); const r = await q; if (r.error) throw Error(r.error.message); return (r.data ?? []).map((x) => String(x.id)); }));
  if (hits.some((h) => h.length > 200)) return all();
  const ids = [...new Set([...hits.flat(), ...extraIds])];
  if (!ids.length) return [];
  if (ids.length > 400) return all();
  let q = sb.from("products").select(PROD_COLS).in("id", ids).order("sku").order("id");
  if (brands !== null) q = q.in("brand_id", brands);
  const r = await q;
  if (r.error) throw Error(r.error.message);
  return (r.data ?? []) as CProduct[];
}

export type CommissionCtxFull = CommissionCtx & { _people: People; _plans: PlanRow[] };
/** บริบทตัวตรวจชีต/นำไปใช้ — ตามสิทธิ์ของผู้ใช้
 *  sheet = ชีตที่จะตรวจ → โหลดเฉพาะสินค้าที่ชีตอ้าง (ไม่ส่ง = ทั้งแคตตาล็อกของแบรนด์ที่เห็น)
 *  จำผลต่อคำขอ (ผูกกับ w) → ตัวตรวจชีต + พรีวิวในคำขอเดียวกันใช้บริบทชุดเดียว */
export function commissionCtx(sb: SupabaseClient, w: Who, sheet?: { wb: Workbook; t: SheetTemplate; b: TemplateBinding }): Promise<CommissionCtxFull> {
  const skus = sheet ? commissionSheetSkus(sheet.wb, sheet.t, sheet.b) : null;
  return reqMemo(w, `commission:ctx:${skus === null ? "*" : JSON.stringify([...skus].sort())}`, () => commissionCtx0(sb, w, skus));
}
async function commissionCtx0(sb: SupabaseClient, w: Who, skus: string[] | null): Promise<CommissionCtxFull> {
  // แบรนด์ในชีต: ผู้ตั้งค่า = แบรนด์ที่ตั้งค่าคอมได้ · ผู้ดูอย่างเดียว = แบรนด์ที่ดูได้
  const brandsP = permAnyBrand(w.email, w.authz, "commission.manage") ? commissionManageBrands(w) : commissionBrands(w);
  const [brands, vb, bn, cn, pe, cost, existing, bbr, allCodes, storeTargets] = await Promise.all([
    brandsP,
    visibleBranchIds(w.authz),
    sb.from("brands").select("id,name").order("name").limit(2000),
    sb.from("categories").select("id,name_th").limit(5000),
    loadPeople(sb, w),
    costAccess(w),
    currentPlans(sb, w),
    sb.from("branch_brands").select("branch_id,brand_id").limit(20000),
    sb.from("pos_commission_plans").select("code").eq("is_current", true).limit(5000),
    branchTargets(sb, null),
  ]);
  const branchBrands: Record<string, string[]> = {};
  for (const x of bbr.data ?? []) (branchBrands[String(x.branch_id)] ??= []).push(String(x.brand_id));
  const prods = await productsFor(sb, brands, skus, [...new Set(existing.flatMap((p) => p.lines.flatMap((l) => l.product_ids ?? [])))]);
  const allBrands: CRef[] = (bn.data ?? []).map((x) => ({ id: String(x.id), name: String(x.name) }));
  const allBr: (CBranch & { active: boolean })[] = pe.branchRows.map((x) => ({ id: String(x.id), code: String(x.code), name: String(x.name_th || x.name), brand_id: (x.brand_id as string | null) ?? null, active: x.is_active !== false }));
  const inB = (id: string) => brands === null || brands.includes(id), inBr = (id: string) => vb === null || vb.includes(id);
  const exAll: CExisting[] = existing.map((p) => ({ code: p.code, version: p.version, name: p.name, brand_id: p.brand_id, starts_at: p.starts_at, ends_at: p.ends_at, status: p.status, lines: p.lines }));
  return {
    today: bkkToday(),
    brands: allBrands.filter((b) => inB(b.id)), brandsOutside: allBrands.filter((b) => !inB(b.id)),
    categories: (cn.data ?? []).map((x) => ({ id: String(x.id), name: String(x.name_th ?? "") })).filter((x) => x.name),
    products: prods,
    branches: allBr.filter((b) => b.active && inBr(b.id)), branchesOutside: allBr.filter((b) => !(b.active && inBr(b.id))),
    people: pe.people, existing: exAll,
    costOk: cost.any ? cost.ok : () => false, branchBrands,
    codesOutside: (allCodes.data ?? []).map((x) => String(x.code)).filter((c) => !existing.some((e) => e.code.toUpperCase() === c.toUpperCase())),
    storeTargets: storeTargets ?? undefined,
    _people: pe, _plans: existing,
  };
}

/** ยอดที่เข้าเงื่อนไข (pos_commission_facts) ของหลายแผน — key prefix แยกรุ่น · window = ช่วงจำลอง */
export async function factsFor(sb: SupabaseClient, items: { plan: Plan; prefix?: string; window?: { from: string; to: string } }[]): Promise<Facts> {
  const lines = items.flatMap((x) => factLinesOf(x.plan, x.prefix ?? "", x.window));
  if (!lines.length) return { rows: [], billsBranch: new Map(), billsLine: new Map() };
  const fromAll = lines.map((l) => Date.parse(String(l.f))).filter(Number.isFinite), toAll = lines.map((l) => Date.parse(String(l.t))).filter(Number.isFinite);
  if (!fromAll.length || !toAll.length) return { rows: [], billsBranch: new Map(), billsLine: new Map() };
  const [{ data, error }, goals] = await Promise.all([sb.rpc("pos_commission_facts", { p_lines: lines, p_from: new Date(Math.min(...fromAll)).toISOString(), p_to: new Date(Math.max(...toAll)).toISOString() }), goalsFor(sb, items)]);
  if (error) throw Error(`คำนวณยอดค่าคอมไม่สำเร็จ — ${error.message}`);
  return { ...parseFacts(data), ...(goals ? { goals } : {}) };
}

/** เป้ายอดขายรายเดือนของสาขา: สาขา → { "YYYY-MM-01": เป้า } · null = ฐานข้อมูลยังไม่มีตารางเป้า (0183) */
export async function branchTargets(sb: SupabaseClient, months: string[] | null, branches?: string[]): Promise<Record<string, Record<string, number>> | null> {
  const out: Record<string, Record<string, number>> = {};
  if (months && !months.length) return out;
  for (let f = 0; ; f += 1000) {
    let q = sb.from("pos_sales_targets").select("branch_id,month,amount").order("month", { ascending: false }).order("branch_id").range(f, f + 999);
    if (months) q = q.in("month", months); if (branches) q = q.in("branch_id", branches);
    const r = await q;
    if (r.error) { if (/does not exist|schema cache/i.test(r.error.message)) return null; throw Error(`อ่านเป้ายอดขายสาขาไม่สำเร็จ — ${r.error.message}`); }
    for (const x of r.data ?? []) (out[String(x.branch_id)] ??= {})[String(x.month).slice(0, 10)] = Number(x.amount);
    if ((r.data ?? []).length < 1000) return out;
  }
}
/** เป้าของรายการที่เลือก "ใช้เป้าสาขา" (ทั้งช่วงแผน ไม่ใช่ช่วงที่เจาะดู) · ไม่มีรายการแบบนี้ = ไม่ถามฐานข้อมูล */
async function goalsFor(sb: SupabaseClient, items: { plan: Plan; prefix?: string }[]): Promise<Map<string, number> | null> {
  const use = items.filter((x) => x.plan.lines.some((l) => l.target_from === "branch")).map((x) => ({ ...x, months: goalMonths(x.plan.starts_at, x.plan.ends_at) }));
  if (!use.length) return null;
  const by = await branchTargets(sb, [...new Set(use.flatMap((x) => x.months.map((m) => m.month)))]) ?? {};
  const out = new Map<string, number>();
  for (const x of use) for (const l of x.plan.lines) if (l.target_from === "branch") for (const [b, m] of Object.entries(by)) { const g = goalSum(x.months, m); if (g != null) out.set(`${lineFactKey(x.plan.code, l.key, x.prefix ?? "")}|${b}`, g); }
  return out;
}

export type Names = { sellerName: (k: string, fallback?: string | null) => string; sellerPerson: (k: string) => string; branchName: (id: string | null) => string };
/** ชื่อคนขาย/สาขา สำหรับตัวคิด (ใช้สาขาที่ loadPeople โหลดไว้แล้ว — ไม่ถามซ้ำ) */
export function namesFor(pe: People): Names {
  const bName = new Map(pe.branchRows.map((b) => [String(b.id), String(b.name_th || b.name || b.code)]));
  return {
    sellerPerson: (k) => (k.startsWith("e:") ? pe.empKey.get(k.slice(2)) ?? k : k.startsWith("n:") ? `lark:${k.slice(2)}` : "?"),
    sellerName: (k, fb) => (k.startsWith("e:") ? pe.empName.get(k.slice(2)) ?? fb ?? k : k.startsWith("n:") ? `${pe.dvNames.get(k.slice(2)) ?? fb ?? k.slice(2)} (Lark)` : "ไม่ระบุคนขาย"),
    branchName: (id) => (id ? bName.get(id) ?? id : "—"),
  };
}

/** คิดผลหลายแผนในช่วงเวลาเดียวกัน (ช่วงจริงของแผน ∩ [from, to)) */
export async function computePlans(sb: SupabaseClient, plans: Plan[], o: { window?: (p: Plan) => { from: string; to: string } | undefined; prefix?: string; memo?: object | null } = {}): Promise<{ results: Map<string, PlanResult>; people: People }> {
  const [pe, facts] = await Promise.all([loadPeople(sb, o.memo), factsFor(sb, plans.map((p) => ({ plan: p, prefix: o.prefix, window: o.window?.(p) })))]);
  const names = namesFor(pe);
  const results = new Map<string, PlanResult>();
  for (const p of plans) results.set(p.code, computePlan(p, facts, { prefix: o.prefix, staff: pe.staff, ...names }));
  return { results, people: pe };
}

/** ผู้ใช้นี้แก้แผนของแบรนด์นี้ได้ไหม */
export async function canManageBrand(w: Who, brand: string | null): Promise<boolean> {
  if (!permAnyBrand(w.email, w.authz, "commission.manage")) return false;
  const b = await commissionManageBrands(w);
  return b === null || (!!brand && b.includes(brand));
}
export { NONE as COMMISSION_NONE };
