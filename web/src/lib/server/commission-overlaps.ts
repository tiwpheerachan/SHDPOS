// =====================================================================
// ตรวจจ่ายซ้ำ/ซ้อนก่อน “นำชีตไปใช้” หรือ “เปิดใช้/ย้อนแผน” (ฝั่งเซิร์ฟเวอร์ — ตัดสินจริง)
//   เทียบแผนที่จะเกิดขึ้นกับแผนปัจจุบันทั้งหมด (ทุกแบรนด์ · ต้องรู้ทั้งระบบจึงกันจ่ายซ้ำข้ามแบรนด์ได้) + กฎค่าคอมแบบเดิมที่ยังใช้งาน
//   ประเมินเงินที่จ่ายซ้ำ: จำลองรอบเต็มล่าสุดของทั้งสองแผน → บรรทัดบิลที่ได้จากทั้งคู่ → ส่วนที่เกิน = ยอดที่น้อยกว่าของสองแผน
//   ต้องยืนยัน (ack) เมื่อมีชนิด ACK_KINDS ระดับ warn — ผู้ใช้ไม่มีสิทธิ์เห็นแผนอีกฝั่ง: บอกแค่รหัสแผน ไม่บอกตัวเลข
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, computePlan, factLinesOf, lastFullPeriod, type Plan } from "@/lib/commission/engine";
import { attributePlan, parseFactLines } from "@/lib/commission/attribute";
import { ACK_KINDS, staticOverlaps, type LegacyDef, type Overlap, type PlanDef } from "@/lib/commission/overlaps";
import { currentPlans, factsFor, loadPeople, namesFor } from "@/lib/server/commission";

const ymd = (iso: string, endExcl = false) => new Date(Date.parse(iso) + 7 * 3600_000 - (endExcl ? 1 : 0)).toISOString().slice(0, 10);

/** ประเมินเงินที่จ่ายซ้ำของ 2 แผน บนรอบเต็มล่าสุดของแผน a (ยอดจริง) */
async function estimateExtra(sb: SupabaseClient, a: Plan, b: Plan, today: string): Promise<number | null> {
  try {
    const lp = lastFullPeriod(a.period_type, ymd(a.starts_at), ymd(a.ends_at, true), today);
    const win = { from: `${lp.from}T00:00:00+07:00`, to: `${addDays(lp.to, 1)}T00:00:00+07:00` };
    const items = [{ plan: a, prefix: "a:", window: win }, { plan: b, prefix: "b:", window: win }];
    const args = items.flatMap((x) => factLinesOf(x.plan, x.prefix, x.window));
    const [facts, det, pe] = await Promise.all([factsFor(sb, items), sb.rpc("pos_commission_fact_lines", { p_lines: args, p_from: win.from, p_to: win.to }), loadPeople(sb)]);
    if (det.error) return null;
    const lines = parseFactLines(det.data), nm = namesFor(pe);
    const ra = computePlan(a, facts, { prefix: "a:", staff: pe.staff, ...nm }), rb = computePlan(b, facts, { prefix: "b:", staff: pe.staff, ...nm });
    const sum = (atr: ReturnType<typeof attributePlan>) => { const m = new Map<string, number>(); for (const x of atr) m.set(x.item, (m.get(x.item) ?? 0) + x.amount); return m; };
    const ma = sum(attributePlan(a, ra, lines, nm.sellerPerson, "a:")), mb = sum(attributePlan(b, rb, lines, nm.sellerPerson, "b:"));
    let extra = 0; for (const [k, v] of ma) { const w = mb.get(k); if (w != null) extra += Math.min(v, w); }
    return Math.round(extra * 100) / 100;
  } catch { return null; }
}

/** คำเตือนจ่ายซ้ำของแผนที่จะนำไปใช้/เปิดใช้ (candidates = แผนใหม่หรือรุ่นใหม่) · visibleBrands = แบรนด์ที่ผู้ใช้เห็น (null = ทั้งหมด) */
export async function overlapCheck(sb: SupabaseClient, candidates: Plan[], visibleBrands: string[] | null): Promise<{ all: Overlap[]; needAck: Overlap[] }> {
  if (!candidates.length) return { all: [], needAck: [] };
  const focus = new Set(candidates.map((p) => p.code.toUpperCase()));
  const [existing, lg] = await Promise.all([currentPlans(sb, null), sb.from("pos_commission_rules").select("id,name,scope,brand_id,category_id,product_ids,starts_at,ends_at,status").eq("status", "active").limit(500)]);
  const others = existing.filter((e) => !focus.has(e.code.toUpperCase()));
  const all: PlanDef[] = [...candidates, ...others];
  const pids = [...new Set([...all.flatMap((p) => p.lines.flatMap((l) => l.product_ids)), ...((lg.data ?? []) as { product_ids: string[] | null }[]).flatMap((r) => r.product_ids ?? [])])];
  const prod = new Map<string, { brand_id: string | null; category_id: string | null }>();
  for (let i = 0; i < pids.length; i += 300) { const r = await sb.from("products").select("id,brand_id,category_id").in("id", pids.slice(i, i + 300)); for (const x of r.data ?? []) prod.set(String(x.id), { brand_id: (x.brand_id as string | null) ?? null, category_id: (x.category_id as string | null) ?? null }); }
  const legacy = ((lg.data ?? []) as unknown as LegacyDef[]).map((r) => ({ ...r, product_ids: r.product_ids ?? [] }));
  // ผู้สมัครนับเป็น “ใช้งาน” เมื่อสถานะใช้งาน (ร่าง = แจ้งเพื่อทราบ)
  const ov = staticOverlaps(all, legacy, (id) => prod.get(id), focus);
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const byCode = new Map(all.map((p) => [p.code.toUpperCase(), p as Plan]));
  for (const o of ov) {
    if (o.kind !== "plan_overlap" && o.kind !== "cross_brand") continue;
    const [a, b] = o.plans.map((c) => byCode.get(c.toUpperCase()));
    const hidden = (p?: Plan) => !!p && visibleBrands !== null && !!p.brand_id && !visibleBrands.includes(p.brand_id);
    if (a && b && !hidden(a) && !hidden(b)) o.amount = await estimateExtra(sb, a, b, today);
  }
  const needAck = ov.filter((o) => ACK_KINDS.includes(o.kind) && o.level === "warn");
  return { all: ov, needAck };
}
