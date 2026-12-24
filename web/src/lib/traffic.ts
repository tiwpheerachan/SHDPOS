// ลูกค้าเข้าร้าน × ยอดขาย (0181) — นิยามกลาง ใช้ร่วมหน้าร้าน/หลังบ้าน/เซิร์ฟเวอร์
//   ผู้ซื้อของวัน = ค่าที่มากกว่าระหว่าง "บิลในระบบ" กับ "กลุ่มที่พนักงานกดว่าซื้อ"  → พนักงานลืมกดก็ไม่หาย และไม่นับซ้ำสองทาง
//   โอกาสขาย     = ผู้ซื้อ + เดินดู + สนใจ   (มารับของ/ซ่อม/สอบถามบริการ แยกออก ไม่ถ่วงอัตราซื้อ)
//   อัตราซื้อ     = ผู้ซื้อ ÷ โอกาสขาย  คิดเฉพาะวัน-สาขาที่มีการบันทึก (วันที่มีแต่บิล ไม่บันทึกคนเข้า จะได้ 100% หลอก ๆ จึงไม่นับ)
export const SOURCES = ["walk_by", "intent", "online", "returning", "referral", "appointment"] as const;
export const OUTCOMES = ["bought", "looking", "interested", "service"] as const;
export const REASONS = ["price", "no_stock", "no_model", "comparing", "thinking", "no_installment", "no_time", "other"] as const;
export type Source = (typeof SOURCES)[number]; export type Outcome = (typeof OUTCOMES)[number]; export type Reason = (typeof REASONS)[number];
type Lx = (th: string, en: string, zh: string) => string;
export const sourceText = (s: string | null, L: Lx) => ({ walk_by: L("เดินผ่านมา", "Walked by", "路过"), intent: L("ตั้งใจมาซื้อ", "Came to buy", "专程来买"), online: L("เห็นจากออนไลน์", "Saw us online", "线上看到"), returning: L("ลูกค้าเก่า", "Returning", "老顾客"), referral: L("มีคนแนะนำ", "Referred", "他人推荐"), appointment: L("นัดไว้", "Appointment", "已预约") } as Record<string, string>)[s ?? ""] ?? L("ไม่ได้ระบุ", "Not recorded", "未填写");
export const outcomeText = (s: string, L: Lx) => ({ bought: L("ซื้อ", "Bought", "购买"), looking: L("มาดู", "Just looking", "随便看看"), interested: L("สนใจ จะกลับมา", "Interested, may return", "有意向，会再来"), service: L("รับของ / บริการ", "Pickup / service", "取货 / 售后") } as Record<string, string>)[s] ?? s;
export const reasonText = (s: string | null, L: Lx) => ({ price: L("ราคาสูงไป", "Price too high", "价格偏高"), no_stock: L("ของหมด", "Out of stock", "缺货"), no_model: L("ไม่มีรุ่น/สีที่หา", "No such model or colour", "没有想要的型号/颜色"), comparing: L("กำลังเทียบร้านอื่น", "Comparing shops", "正在比较"), thinking: L("ขอคิดดูก่อน", "Thinking about it", "再考虑"), no_installment: L("ผ่อนไม่ได้", "No instalment option", "无法分期"), no_time: L("รีบ / ไม่มีเวลา", "In a hurry", "赶时间"), other: L("อื่น ๆ", "Other", "其他") } as Record<string, string>)[s ?? ""] ?? L("ไม่ได้ระบุ", "Not recorded", "未填写");

export type TrafficRow = { id: string; branch_id: string; at: string; day: string; hr: number; groups: number; people: number; source: Source | null; outcome: Outcome; reason: Reason | null; brand_id: string | null; interest: string | null; note: string | null; by: string | null; mine?: boolean; /** มาจากรายงานขายประจำวัน ไม่ใช่การแตะบันทึก */ form?: boolean };
export type SalesCell = { branch_id: string; day: string; hr: number | null; bills: number; amount: number };
/** วัน-สาขา 1 ช่อง */
export type DayCell = { branch_id: string; day: string; logged: boolean; bought: number; bills: number; buyers: number; looking: number; interested: number; service: number; people: number; chances: number; amount: number };
export type Sum = { buyers: number; looking: number; interested: number; service: number; chances: number; people: number; bills: number; amount: number; rate: number | null; avg: number | null; perVisit: number | null; days: number; /** วัน-สาขาที่มีบิลแต่ไม่ได้บันทึกคนเข้า */ unlogged: number };

export function dayCells(rows: TrafficRow[], sales: SalesCell[], closed: { branch_id: string; day: string }[]): DayCell[] {
  const m = new Map<string, DayCell>();
  const cell = (b: string, d: string) => { const k = `${b}|${d}`; let c = m.get(k); if (!c) { c = { branch_id: b, day: d, logged: false, bought: 0, bills: 0, buyers: 0, looking: 0, interested: 0, service: 0, people: 0, chances: 0, amount: 0 }; m.set(k, c); } return c; };
  for (const r of rows) { const c = cell(r.branch_id, r.day); c.logged = true; c[r.outcome] += r.groups; c.people += r.people; }
  for (const x of closed) cell(x.branch_id, x.day).logged = true;
  for (const s of sales) { const c = cell(s.branch_id, s.day); c.bills += s.bills; c.amount += s.amount; }
  for (const c of m.values()) { c.buyers = Math.max(c.bills, c.bought); c.chances = c.buyers + c.looking + c.interested; }
  return [...m.values()];
}
export function sumCells(cells: DayCell[]): Sum {
  const s: Sum = { buyers: 0, looking: 0, interested: 0, service: 0, chances: 0, people: 0, bills: 0, amount: 0, rate: null, avg: null, perVisit: null, days: 0, unlogged: 0 };
  for (const c of cells) {
    if (!c.logged) { if (c.bills) s.unlogged++; continue; }
    s.days++; s.buyers += c.buyers; s.looking += c.looking; s.interested += c.interested; s.service += c.service; s.chances += c.chances; s.people += c.people; s.bills += c.bills; s.amount += c.amount;
  }
  s.rate = s.chances ? s.buyers / s.chances : null; s.avg = s.bills ? s.amount / s.bills : null; s.perVisit = s.chances ? s.amount / s.chances : null;
  return s;
}
/** รายชั่วโมง: ผู้ซื้อใช้แหล่งเดียวกับยอดของวันนั้น → รวมทุกชั่วโมงเท่ายอดวัน (บิลระบบเดิมไม่มีเวลา อยู่ในช่อง null) */
export function hourly(rows: TrafficRow[], sales: SalesCell[], cells: DayCell[]) {
  const out = new Map<number | null, { hr: number | null; buyers: number; others: number }>();
  const at = (h: number | null) => { let x = out.get(h); if (!x) { x = { hr: h, buyers: 0, others: 0 }; out.set(h, x); } return x; };
  const c = new Map(cells.map((x) => [`${x.branch_id}|${x.day}`, x])), useBills = (b: string, d: string) => { const x = c.get(`${b}|${d}`); return !!x && x.bills >= x.bought; };
  for (const r of rows) { if (r.outcome === "bought") { if (!useBills(r.branch_id, r.day)) at(r.hr).buyers += r.groups; } else if (r.outcome !== "service") at(r.hr).others += r.groups; }
  for (const s of sales) if (c.get(`${s.branch_id}|${s.day}`)?.logged && useBills(s.branch_id, s.day)) at(s.hr).buyers += s.bills;
  return [...out.values()].sort((a, b) => (a.hr ?? 99) - (b.hr ?? 99));
}
export const countBy = <K extends "source" | "reason" | "interest">(rows: TrafficRow[], k: K) => {
  const m = new Map<string, number>(); for (const r of rows) { const v = r[k] ?? ""; m.set(v, (m.get(v) ?? 0) + r.groups); }
  return [...m.entries()].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n);
};
