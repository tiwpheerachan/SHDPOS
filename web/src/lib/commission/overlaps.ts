// =====================================================================
// ตรวจ "จ่ายซ้ำ / ซ้อนกัน" ของค่าคอม — ใช้ทั้งหน้ารวมค่าคอม (แผงคำเตือน + ป้ายในแถว) และตอนนำชีตไปใช้ / เปิดใช้แผน (ต้องยืนยันก่อน)
//   ตรวจจากนิยามแผน (ไม่ต้องมียอด):
//     plan_overlap    แผนแบรนด์เดียวกัน ช่วงเวลาทับ ขอบเขตสินค้าทับ (ข้ามแผน = จ่ายซ้ำ · ในแผนเดียว = เจาะจงสุดชนะ ไม่ซ้ำ)
//     cross_brand     รายการเลือก SKU ของแบรนด์อื่นที่มีแผนครอบอยู่แล้ว
//     legacy_overlap  กฎค่าคอมแบบเดิม (0082) ยังใช้งาน + แผนใหม่ครอบสินค้าเดียวกัน ช่วงเดียวกัน (คิดทั้งสองทาง)
//     split_over_100  ส่วนแบ่ง % ของก้อนรวมเกิน 100% · branch_dup สาขาซ้ำในรายการ · brand_plus_sku (ข้อมูล: ในแผนเดียว เจาะจงสุดชนะ)
//   ตรวจจากยอดจริง (attribute.ts): double_pay บรรทัดบิลเดียวได้ค่าคอมจาก 2 แผน (ประมาณเงินที่จ่ายเกิน) · same_person_two_lines
//     unassigned ก้อนที่ไม่มีผู้รับ · lark_unmapped คนขาย Lark ยังไม่จับคู่พนักงาน
//   ฟังก์ชันล้วน — ข้อมูลมาจากเซิร์ฟเวอร์ตามสิทธิ์ผู้ใช้
// =====================================================================
import type { Plan, PlanLine, PlanResult } from "./engine";
import type { Attr } from "./attribute";

export type T3 = { th: string; en: string; zh: string };
export type OverlapKind = "plan_overlap" | "cross_brand" | "legacy_overlap" | "split_over_100" | "branch_dup" | "brand_plus_sku" | "double_pay" | "same_person_two_lines" | "unassigned" | "lark_unmapped";
export type Overlap = { id: string; level: "error" | "warn" | "info"; kind: OverlapKind; brand_id: string | null; plans: string[]; lines: string[]; amount: number | null; text: T3 };
/** ชนิดที่ต้อง “ยืนยันว่าจ่ายซ้ำได้ตามตั้งใจ” ก่อนนำไปใช้/เปิดใช้ */
export const ACK_KINDS: OverlapKind[] = ["plan_overlap", "cross_brand", "legacy_overlap", "double_pay"];

export type PlanDef = Pick<Plan, "code" | "name" | "brand_id" | "starts_at" | "ends_at" | "status" | "lines" | "splits" | "branch_ids">;
export type LegacyDef = { id: string; name: string; scope: "sku" | "category" | "brand"; brand_id: string | null; category_id: string | null; product_ids: string[]; starts_at: string; ends_at: string; status: string };
export type ProdInfo = (id: string) => { brand_id: string | null; category_id: string | null } | undefined;

const L3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const live = (s: string) => s === "active" || s === "closed";
const timeHit = (a: { starts_at: string; ends_at: string }, b: { starts_at: string; ends_at: string }) => Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(b.starts_at) < Date.parse(a.ends_at);

/** ขอบเขตสินค้าของ 2 รายการทับกันไหม (ตามแบรนด์ของแผน) */
export function scopeHit(a: Pick<PlanLine, "scope" | "category_id" | "product_ids"> & { brand_id: string | null }, b: Pick<PlanLine, "scope" | "category_id" | "product_ids"> & { brand_id: string | null }, prod: ProdInfo): boolean {
  const prodIn = (pid: string, x: typeof a) => { const p = prod(pid); if (x.scope === "brand") return !!p && p.brand_id === x.brand_id; if (x.scope === "category") return !!p && p.category_id === x.category_id && (!x.brand_id || p.brand_id === x.brand_id); return x.product_ids.includes(pid); };
  if (a.scope === "sku") return a.product_ids.some((pid) => prodIn(pid, b));
  if (b.scope === "sku") return b.product_ids.some((pid) => prodIn(pid, a));
  if (a.brand_id !== b.brand_id) return false;
  if (a.scope === "brand" || b.scope === "brand") return true;
  return a.category_id === b.category_id;
}

/** ตรวจจากนิยาม (plans = แผนที่จะเทียบ · focus = เฉพาะคู่ที่มีแผนนี้ ถ้าระบุ) */
export function staticOverlaps(plans: PlanDef[], legacy: LegacyDef[], prod: ProdInfo, focus?: Set<string>): Overlap[] {
  const out: Overlap[] = [];
  const lineOf = (p: PlanDef, l: PlanLine) => ({ ...l, brand_id: l.brand_id ?? p.brand_id });
  for (let i = 0; i < plans.length; i++) for (let j = i + 1; j < plans.length; j++) {
    const a = plans[i], b = plans[j];
    if (a.code.toUpperCase() === b.code.toUpperCase() || a.status === "cancelled" || b.status === "cancelled") continue;
    if (focus && !focus.has(a.code.toUpperCase()) && !focus.has(b.code.toUpperCase())) continue;
    if (!timeHit(a, b)) continue;
    // 1 คำเตือนต่อคู่แผน (รวมทุกคู่รายการที่ทับ) — เงินที่ประเมินเป็นของทั้งคู่แผน ไม่นับซ้ำรายรายการ
    const hits: [PlanLine, PlanLine][] = [];
    for (const la of a.lines) for (const lb of b.lines) if (scopeHit(lineOf(a, la), lineOf(b, lb), prod)) hits.push([la, lb]);
    if (!hits.length) continue;
    const cross = a.brand_id !== b.brand_id, both = live(a.status) && live(b.status);
    const [la, lb] = hits[0], more = hits.length > 1 ? ` (+${hits.length - 1})` : "";
    out.push({ id: `${cross ? "cross" : "ov"}:${a.code}:${b.code}`, level: both ? "warn" : "info", kind: cross ? "cross_brand" : "plan_overlap", brand_id: a.brand_id, plans: [a.code, b.code], lines: [...new Set(hits.flatMap(([x, y]) => [`${a.code}|${x.key}`, `${b.code}|${y.key}`]))], amount: null,
      text: L3(`“${la.name}” (${a.code}) กับ “${lb.name}” (${b.code})${more} ครอบสินค้าเดียวกันในช่วงเวลาที่ทับกัน — ยอดเดียวกันได้ค่าคอมจากทั้งสองแผน${both ? "" : " (เมื่อเปิดใช้ทั้งคู่)"}`, `“${la.name}” (${a.code}) and “${lb.name}” (${b.code})${more} cover the same items in overlapping periods — the same sale pays from both plans${both ? "" : " (once both are live)"}`, `“${la.name}”(${a.code}) 与“${lb.name}”(${b.code})${more} 范围与时间重叠 — 同一笔销售两边都计佣`) });
  }
  for (const p of plans) {
    if (focus && !focus.has(p.code.toUpperCase())) continue;
    if (p.status === "cancelled") continue;
    for (const r of legacy.filter((x) => x.status === "active" && timeHit(x, p))) for (const l of p.lines) {
      if (!scopeHit(lineOf(p, l), { scope: r.scope, category_id: r.category_id, product_ids: r.product_ids, brand_id: r.brand_id }, prod)) continue;
      out.push({ id: `legacy:${r.id}:${p.code}|${l.key}`, level: "warn", kind: "legacy_overlap", brand_id: p.brand_id, plans: [p.code], lines: [`${p.code}|${l.key}`], amount: null,
        text: L3(`กฎค่าคอมแบบเดิม “${r.name}” ยังใช้งานอยู่และครอบ “${l.name}” (${p.code}) — คิดค่าคอมทั้งสองทาง (ปิดกฎเดิมถ้าไม่ตั้งใจ)`, `Legacy rule “${r.name}” is still active and covers “${l.name}” (${p.code}) — both pay (turn off the legacy rule if unintended)`, `旧规则“${r.name}”仍生效且覆盖“${l.name}”— 两边都计佣`) });
      break;
    }
    // ส่วนแบ่งเกิน 100% · สาขาซ้ำ · ทั้งแบรนด์ + SKU ในแผนเดียว (ข้อมูล)
    for (const l of p.lines) {
      const sum = p.splits.filter((s) => s.share === "pool_pct" && (s.line == null || s.line === "" || s.line === l.key || s.line.trim().toLowerCase() === l.name.trim().toLowerCase())).reduce((a, s) => a + s.value, 0);
      if (sum > 100 + 1e-9) out.push({ id: `split:${p.code}|${l.key}`, level: "error", kind: "split_over_100", brand_id: p.brand_id, plans: [p.code], lines: [`${p.code}|${l.key}`], amount: null, text: L3(`ส่วนแบ่งของ “${l.name}” (${p.code}) รวม ${sum}% เกิน 100% — จ่ายเกินก้อน`, `Splits of “${l.name}” (${p.code}) total ${sum}% (> 100%)`, `“${l.name}”分配合计 ${sum}% 超过 100%`) });
      const dup = l.branch_ids.filter((b, i) => l.branch_ids.indexOf(b) !== i);
      if (dup.length) out.push({ id: `brdup:${p.code}|${l.key}`, level: "warn", kind: "branch_dup", brand_id: p.brand_id, plans: [p.code], lines: [`${p.code}|${l.key}`], amount: null, text: L3(`สาขาซ้ำในรายการ “${l.name}” (${p.code})`, `Branch listed twice in “${l.name}” (${p.code})`, `门店重复`) });
    }
    if (p.lines.some((l) => l.scope === "brand") && p.lines.some((l) => l.scope !== "brand")) out.push({ id: `bps:${p.code}`, level: "info", kind: "brand_plus_sku", brand_id: p.brand_id, plans: [p.code], lines: [], amount: null,
      text: L3(`${p.code} มีทั้งรายการทั้งแบรนด์และรายการเฉพาะสินค้า/หมวด — ในแผนเดียวกัน สินค้า 1 ชิ้นเข้ารายการที่เจาะจงที่สุดเท่านั้น (ไม่จ่ายซ้ำ)`, `${p.code} has a whole-brand line and product/category lines — within one plan an item only counts in the most specific line (no double pay)`, `${p.code} 同时有全品牌与商品条目 — 同一计划内取最具体条目，不重复`) });
  }
  return out;
}

/** ตรวจจากยอดจริงที่แบ่งลงบรรทัดบิลแล้ว */
export function dynamicOverlaps(attrs: Attr[], results: Map<string, PlanResult>, brandOf: (code: string) => string | null): Overlap[] {
  const out: Overlap[] = [];
  // บรรทัดบิลเดียวได้ค่าคอมจากหลายแผน = จ่ายเกิน (ส่วนที่เกิน = ยอดรวม − แผนที่จ่ายมากสุด)
  const byItem = new Map<string, Map<string, number>>();
  for (const a of attrs) { const m = byItem.get(a.item) ?? new Map<string, number>(); m.set(a.plan, (m.get(a.plan) ?? 0) + a.amount); byItem.set(a.item, m); }
  const pairs = new Map<string, { plans: string[]; extra: number; items: number }>();
  for (const m of byItem.values()) { if (m.size < 2) continue; const vals = [...m.values()]; const k = [...m.keys()].sort().join("+"); const o = pairs.get(k) ?? { plans: [...m.keys()].sort(), extra: 0, items: 0 }; o.extra += vals.reduce((x, y) => x + y, 0) - Math.max(...vals); o.items++; pairs.set(k, o); }
  for (const [k, o] of pairs) out.push({ id: `dbl:${k}`, level: "warn", kind: "double_pay", brand_id: brandOf(o.plans[0]), plans: o.plans, lines: [], amount: r2(o.extra),
    text: L3(`${o.items} บรรทัดบิลได้ค่าคอมจาก ${o.plans.join(" + ")} พร้อมกัน — จ่ายเกินโดยประมาณ ฿${r2(o.extra).toLocaleString()}`, `${o.items} bill line(s) pay from ${o.plans.join(" + ")} — about ฿${r2(o.extra).toLocaleString()} paid twice`, `${o.items} 行同时从 ${o.plans.join(" + ")} 计佣 — 约多付 ฿${r2(o.extra).toLocaleString()}`) });
  // คนเดียวได้ 2 ทางจากบิลเดียว (เช่น เป็นทั้งคนขายและผู้จัดการ) — แจ้งให้รู้
  const pi = new Map<string, { roles: Set<string>; amt: number; name: string; plan: string }>();
  for (const a of attrs) { const k = `${a.item}|${a.person}`; const o = pi.get(k) ?? { roles: new Set(), amt: 0, name: a.name, plan: a.plan }; o.roles.add(`${a.k}:${a.role}`); o.amt += a.amount; pi.set(k, o); }
  const twice = new Map<string, { name: string; amt: number; n: number; plan: string }>();
  for (const [k, o] of pi) { if (o.roles.size < 2) continue; const person = k.slice(k.indexOf("|") + 1); const t = twice.get(person) ?? { name: o.name, amt: 0, n: 0, plan: o.plan }; t.amt += o.amt; t.n++; twice.set(person, t); }
  for (const [person, t] of twice) out.push({ id: `twice:${person}`, level: "info", kind: "same_person_two_lines", brand_id: brandOf(t.plan), plans: [t.plan], lines: [], amount: r2(t.amt),
    text: L3(`${t.name} ได้ค่าคอมมากกว่า 1 ทางจากบิลเดียวกัน ${t.n} บรรทัด (เช่น เป็นทั้งคนขายและผู้จัดการ) รวม ฿${r2(t.amt).toLocaleString()} — ตรวจว่าตั้งใจ`, `${t.name} earns more than one way from the same bill on ${t.n} line(s) (e.g. seller and manager) — ฿${r2(t.amt).toLocaleString()} total`, `${t.name} 同一单据多重计佣`) });
  for (const [code, r] of results) {
    if (r.unassigned > 0) out.push({ id: `unas:${code}`, level: "warn", kind: "unassigned", brand_id: brandOf(code), plans: [code], lines: [], amount: r2(r.unassigned), text: L3(`${code}: ไม่มีผู้รับ ฿${r.unassigned.toLocaleString()} (เช่น สาขาไม่มีผู้จัดการ/หัวหน้า) — ตั้งบุคคลในส่วนแบ่ง`, `${code}: ฿${r.unassigned.toLocaleString()} has no recipient (e.g. branch without manager) — name a person in Splits`, `${code}：฿${r.unassigned.toLocaleString()} 无人领取`) });
    const lark = r.byPerson.filter((x) => x.person.startsWith("lark:"));
    if (lark.length) out.push({ id: `lark:${code}`, level: "info", kind: "lark_unmapped", brand_id: brandOf(code), plans: [code], lines: [], amount: r2(lark.reduce((a, x) => a + x.amount, 0)), text: L3(`${code}: คนขาย Lark ${lark.length} คนยังไม่จับคู่พนักงาน (ค่าคอม ฿${r2(lark.reduce((a, x) => a + x.amount, 0)).toLocaleString()}) — จับคู่ที่ ยอดขาย › คนขาย`, `${code}: ${lark.length} Lark seller(s) not matched to employees — match under Sales › Sellers`, `${code}：${lark.length} 个 Lark 销售员未匹配`) });
  }
  return out;
}
