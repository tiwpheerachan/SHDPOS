// =====================================================================
// แบ่งค่าคอมลง "บรรทัดบิล" — ผลของตัวคิด (engine.computePlan) × รายบรรทัด (SQL pos_commission_fact_lines 0155)
//   ทุกการจ่าย (payout) ถูกกระจายลงบรรทัดบิลที่ทำให้เกิดเงินก้อนนั้น ตามน้ำหนักเดียวกับตัวคิด → รวมกลับได้เท่ากับ payout ทุกสตางค์
//     คนขาย  : บรรทัดที่คนนั้นขายในหน่วยนับเป้า · ทีม: ทุกบรรทัดของหน่วย · ผู้จัดการ/หัวหน้า: บรรทัดของสาขานั้นในหน่วย
//     บุคคล  : ทุกบรรทัดของหน่วยที่ถึงขั้น (ก้อน % = ตามส่วนของก้อนแต่ละหน่วย)
//     น้ำหนัก: % ของก้อน / เงินก้อน = ยอด (บาท/ชิ้น = จำนวนชิ้น · ยอดรวมหน่วยเป็น 0 = จำนวนชิ้น) · % ของยอด = ยอดสุทธิ
//   ปัดเป็นสตางค์แบบเศษเหลือไปบรรทัดที่ใหญ่สุด (ผลรวมลูก = พ่อเสมอ) · ฟังก์ชันล้วน ไม่แตะฐานข้อมูล
// =====================================================================
import { lineFactKey, type Plan, type PlanResult } from "./engine";

/** แถวจาก pos_commission_fact_lines */
export type FactLine = {
  k: string; item: string; bill: string; bill_no: string | null; at: string; branch: string | null; seller: string; lname: string | null;
  product_id: string | null; sku_key: string | null; sku_name: string | null; qty: number; net: number; margin: number | null; legacy: boolean;
};
export function parseFactLines(j: unknown): FactLine[] {
  const n = (x: unknown) => (x == null || x === "" ? 0 : Number(x) || 0);
  const s = (x: unknown) => (x == null ? null : String(x));
  return ((j ?? []) as unknown[][]).map((r) => ({ k: String(r[0]), item: String(r[1]), bill: String(r[2]), bill_no: s(r[3]), at: String(r[4]), branch: s(r[5]), seller: String(r[6]), lname: s(r[7]),
    product_id: s(r[8]), sku_key: s(r[9]), sku_name: s(r[10]), qty: n(r[11]), net: n(r[12]), margin: r[13] == null ? null : n(r[13]), legacy: r[14] === true }));
}

/** ค่าคอมของผู้รับ 1 คน จาก 1 บรรทัดบิล ภายใต้รายการของแผน */
export type Attr = { item: string; k: string; plan: string; line: string; person: string; name: string; role: string; share: string; amount: number; unit: string; tier: number; rate: number | null };

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100);
/** กระจาย amount ตามน้ำหนัก (ปัดสตางค์ · เศษไปตัวที่ใหญ่สุด) */
export function spread(amount: number, weights: number[]): number[] {
  if (!weights.length) return [];
  let W = weights.reduce((a, w) => a + w, 0);
  let ws = weights;
  if (Math.abs(W) < 1e-12) { ws = weights.map(() => 1); W = ws.length; }
  const total = cents(amount);
  const raw = ws.map((w) => (total * w) / W);
  const out = raw.map((x) => Math.round(x));
  const diff = total - out.reduce((a, x) => a + x, 0);
  if (diff) { let bi = 0; for (let i = 1; i < raw.length; i++) if (Math.abs(raw[i]) > Math.abs(raw[bi])) bi = i; out[bi] += diff; }
  return out.map((c) => c / 100);
}

/** แบ่งผลของแผนหนึ่งลงบรรทัดบิล (prefix = คีย์รุ่นเดียวกับที่ใช้ตอนคิด) */
export function attributePlan(plan: Plan, res: PlanResult, lines: FactLine[], sellerPerson: (k: string) => string, prefix = ""): Attr[] {
  const out: Attr[] = [];
  for (const pl of plan.lines) {
    const lk = lineFactKey(plan.code, pl.key, prefix);
    const rows = lines.filter((d) => d.k === lk);
    if (!rows.length) continue;
    const lr = res.lines.find((x) => x.key === pl.key);
    const unitOf = (d: FactLine) => (pl.credit === "seller" ? `s:${d.seller}` : pl.credit === "branch" ? `b:${d.branch ?? ""}` : "all");
    const byUnit = new Map<string, FactLine[]>();
    for (const d of rows) { const u = unitOf(d); byUnit.set(u, [...(byUnit.get(u) ?? []), d]); }
    const unitInfo = new Map((lr?.units ?? []).map((u) => [u.unit, u]));
    const wPool = (g: FactLine[]) => { const S = g.reduce((a, d) => a + d.net, 0); return (d: FactLine) => (pl.pay === "per_unit" ? d.qty : S !== 0 ? d.net : d.qty); };
    const push = (p: PlanResult["payouts"][number], set: FactLine[], ws: number[]) => {
      const amts = spread(p.amount, ws);
      set.forEach((d, i) => {
        if (!amts[i]) return;
        const ui = unitInfo.get(unitOf(d));
        out.push({ item: d.item, k: lk, plan: plan.code, line: pl.key, person: p.person, name: p.name, role: p.role, share: p.share, amount: amts[i], unit: unitOf(d), tier: ui?.tier ?? -1, rate: ui?.rate ?? null });
      });
    };
    for (const p of res.payouts.filter((x) => x.line === pl.key)) {
      if (p.role === "person") {
        // ทุกหน่วยที่ถึงขั้น
        const set: FactLine[] = [], ws: number[] = [];
        for (const [u, g] of byUnit) {
          const ui = unitInfo.get(u); if (!ui?.reached) continue;
          const wf = wPool(g), W = g.reduce((a, d) => a + wf(d), 0);
          for (const d of g) { set.push(d); ws.push(p.share === "pool_pct" ? (W ? (ui.pool * wf(d)) / W : 0) : d.net); }
        }
        push(p, set, ws);
        continue;
      }
      const g = byUnit.get(p.unit) ?? [];
      const wf = wPool(g);
      const set = p.role === "seller" ? g.filter((d) => sellerPerson(d.seller) === p.person)
        : p.role === "manager" || p.role === "supervisor" ? g.filter((d) => (d.branch ?? "") === (p.branch ?? ""))
        : g;
      push(p, set, set.map((d) => (p.share === "sales_pct" ? d.net : wf(d))));
    }
  }
  return out;
}
