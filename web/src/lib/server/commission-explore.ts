// =====================================================================
// ตัวเจาะค่าคอม (หน้า /admin/commission) — แบรนด์ › สาขา › คน › สินค้า › บรรทัดบิล · มองจาก คน | สินค้า | สาขา · เส้นใย (Sankey)
//   ตัวเลขชุดเดียวกับหน้าแผน: ตัวคิด engine.computePlan บน pos_commission_facts + แบ่งลงบรรทัดบิล (attribute.ts บน pos_commission_fact_lines 0155)
//   ผลคำนวณ (ไม่ขึ้นกับผู้ใช้) เก็บแคช 30 วินาที → คลิกเจาะต่อเร็ว · สิทธิ์ตัดทีหลังเสมอ: แบรนด์ (ACL) · สาขาที่เห็น · own/ของตัวเอง
//   ผลรวมลูก = พ่อ: ค่าคอมแบ่งลงบรรทัดแบบสตางค์ลงตัว · ยอดของ "คน" = ยอดที่ขายเอง (แบ่งบรรทัดตามคนขาย) · ยอดของสินค้า/สาขา = แบ่งบรรทัดตามสินค้า/สาขา
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { computePlan, type Plan, type PlanResult, factLinesOf } from "@/lib/commission/engine";
import { attributePlan, parseFactLines, type Attr, type FactLine } from "@/lib/commission/attribute";
import { factsFor, loadPeople, namesFor, type PlanRow, type People } from "@/lib/server/commission";

export type Win = { from: string; to: string };
type Bundle = { at: number; facts: import("@/lib/commission/engine").Facts; plans: PlanRow[]; wins: Map<string, Win>; results: Map<string, PlanResult>; lines: FactLine[]; attrs: Attr[]; people: People; products: Map<string, { sku: string; name: string; category_id: string | null }> };
const cache = new Map<string, Bundle>();

/** ช่วงที่คิด: ช่วงแผน ∩ [from, to) · ไม่เกินตอนนี้ */
export function clampWin(p: Plan, from?: string | null, to?: string | null): Win {
  const f = from && Date.parse(from) > Date.parse(p.starts_at) ? from : p.starts_at;
  const end = to && Date.parse(to) < Date.parse(p.ends_at) ? to : p.ends_at;
  const t = Date.parse(end) > Date.now() ? new Date().toISOString() : end;
  return { from: f, to: Date.parse(t) > Date.parse(f) ? t : f };
}

/** คำนวณ (หรือใช้แคช) ผล + รายบรรทัด + การแบ่งลงบรรทัด ของหลายแผน */
export async function exploreBundle(sb: SupabaseClient, plans: PlanRow[], range: { from?: string | null; to?: string | null }, memo?: object | null): Promise<Bundle> {
  const wins = new Map(plans.map((p) => [p.code, clampWin(p, range.from, range.to)]));
  // ปัดเวลา "ตอนนี้" เป็นนาที → คลิกเจาะติดกันใช้ผลชุดเดียวกัน
  const minute = (iso: string) => (Date.parse(iso) > Date.now() - 120_000 ? iso.slice(0, 16) : iso);
  const key = JSON.stringify(plans.map((p) => [p.code, p.version, minute(wins.get(p.code)!.from), minute(wins.get(p.code)!.to)]));
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30_000) return hit;
  const items = plans.map((p) => ({ plan: p as Plan, window: wins.get(p.code)! }));
  const lineArgs = items.flatMap((x) => factLinesOf(x.plan, "", x.window));
  const fromAll = Math.min(...items.map((x) => Date.parse(x.window.from))), toAll = Math.max(...items.map((x) => Date.parse(x.window.to)));
  const [facts, detail, people] = await Promise.all([
    factsFor(sb, items),
    lineArgs.length && Number.isFinite(fromAll) ? sb.rpc("pos_commission_fact_lines", { p_lines: lineArgs, p_from: new Date(fromAll).toISOString(), p_to: new Date(toAll).toISOString() }) : Promise.resolve({ data: [], error: null }),
    loadPeople(sb, memo),
  ]);
  if (detail.error) throw Error(`โหลดรายบรรทัดค่าคอมไม่สำเร็จ — ${detail.error.message}`);
  const lines = parseFactLines(detail.data);
  const names = namesFor(people);
  const results = new Map<string, PlanResult>(), attrs: Attr[] = [];
  for (const p of plans) {
    const r = computePlan(p, facts, { staff: people.staff, ...names });
    results.set(p.code, r);
    attrs.push(...attributePlan(p, r, lines, names.sellerPerson));
  }
  const pids = [...new Set(lines.map((d) => d.product_id).filter(Boolean))] as string[];
  const products = new Map<string, { sku: string; name: string; category_id: string | null }>();
  for (let i = 0; i < pids.length; i += 300) {
    const r = await sb.from("products").select("id,sku,name_th,category_id").in("id", pids.slice(i, i + 300));
    for (const x of r.data ?? []) products.set(String(x.id), { sku: String(x.sku), name: String(x.name_th ?? ""), category_id: (x.category_id as string | null) ?? null });
  }
  const b: Bundle = { at: Date.now(), facts, plans, wins, results, lines, attrs, people, products };
  cache.set(key, b);
  if (cache.size > 30) cache.delete(cache.keys().next().value as string);
  return b;
}

/** คีย์สินค้า: p:<uuid> (POS/จับคู่แล้ว) · s:<sku ระบบเดิม> */
export const productKey = (d: Pick<FactLine, "product_id" | "sku_key" | "sku_name">) => (d.product_id ? `p:${d.product_id}` : `s:${d.sku_key ?? d.sku_name ?? "?"}`);

export type Filters = { branch?: string | null; person?: string | null; product?: string | null; role?: string | null; category?: string | null; plan?: string | null };
export type Scope = { own: boolean; me: string; vb: string[] | null };

/** บรรทัด (k|item) → แถว */
export function indexLines(b: Bundle) { return new Map(b.lines.map((d) => [`${d.k}|${d.item}`, d])); }

/** ตัดตามสิทธิ์ + ตัวกรอง → การแบ่ง (attrs) และบรรทัดที่เข้าเงื่อนไข (lines) */
export function slice(b: Bundle, f: Filters, s: Scope, sellerPerson: (k: string) => string) {
  const idx = indexLines(b);
  const planOf = (k: string) => k.slice(0, k.indexOf("|"));
  const lineOk = (d: FactLine) => (!f.plan || planOf(d.k) === f.plan) && (!f.branch || (d.branch ?? "") === (f.branch === "-" ? "" : f.branch)) && (!f.product || productKey(d) === f.product)
    && (!f.category || (d.product_id ? b.products.get(d.product_id)?.category_id === f.category : false))
    && (s.vb === null || (d.branch != null && s.vb.includes(d.branch)));
  const attrs = b.attrs.filter((a) => {
    const d = idx.get(`${a.k}|${a.item}`); if (!d) return false;
    if (s.own && a.person !== s.me) return false;
    if (s.vb !== null && !(a.person === s.me || (d.branch != null && s.vb.includes(d.branch)))) return false;
    if (f.person && a.person !== f.person) return false;
    if (f.role && a.role !== f.role) return false;
    return (!f.plan || a.plan === f.plan) && (!f.branch || (d.branch ?? "") === (f.branch === "-" ? "" : f.branch)) && (!f.product || productKey(d) === f.product) && (!f.category || (d.product_id ? b.products.get(d.product_id)?.category_id === f.category : false));
  });
  // บรรทัดฐาน: มีคน/บทบาท = บรรทัดที่คนนั้นได้ค่าคอม (หรือขายเอง) · ไม่มี = ทุกบรรทัดที่เข้าเงื่อนไข
  let lines = b.lines.filter(lineOk);
  if (s.own) lines = lines.filter((d) => sellerPerson(d.seller) === s.me || attrs.some((a) => a.item === d.item && a.k === d.k));
  if (f.person || f.role) { const keep = new Set(attrs.map((a) => `${a.k}|${a.item}`)); lines = lines.filter((d) => keep.has(`${d.k}|${d.item}`) || (!f.role && f.person != null && sellerPerson(d.seller) === f.person)); }
  return { attrs, lines, idx };
}
