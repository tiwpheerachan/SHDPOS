// เส้นทาง SN รายชิ้น — ชนิดข้อมูล + กฎวิเคราะห์ (ไม่แตะฐานข้อมูล · ทดสอบด้วย scripts/test-serial-journey.ts)
export type JKind = "sync" | "in" | "out" | "status" | "sale" | "void" | "return" | "count" | "fix" | "request";
export type JEvent = {
  at: string; kind: JKind; branch_id: string | null; ref: string | null;
  /** สถานะ SN หลังเหตุการณ์ (จากคลังกลาง/ใบโอน) หรือสถานะเอกสาร */ status?: string | null;
  by?: string | null;
  /** เหตุการณ์ยืนยันซ้ำที่ยุบรวมกัน */ count?: number; until?: string | null;
  from?: string | null; to?: string | null; carrier?: string | null; tracking?: string | null; jst_no?: string | null;
  transfer_status?: string | null; amount?: number | null; customer?: string | null; seller?: string | null;
  reason?: string | null; condition?: string | null; jst_state?: string | null; approved_by?: string | null; note?: string | null;
  /** ผลนับ: พบ / ไม่พบ / เกินจากระบบ */ found?: "found" | "missing" | "extra"; link?: string | null;
  /** แก้ SN ในบิล: ชิ้นนี้ถูกเอาออก หรือถูกใส่เข้าแทน */ side?: "removed" | "added"; other?: string | null;
};
export type JSerial = { status: string; received_at: string | null; sold_at: string | null; age_days: number | null; warranty_start: string | null; warranty_end: string | null };
export type Finding = { code: "sold_no_bill" | "void_pending" | "void_still_sold" | "stock_but_billed" | "lost_in_transfer" | "in_transit" | "defective" | "count_missing" | "count_extra" | "aging" | "no_receipt_doc" | "warranty_active" | "warranty_ended" | "warranty_missing" | "clean"; tone: "ok" | "info" | "warn" | "error"; ref?: string | null; days?: number; date?: string | null };

const DAY = 86400_000;
/** เรียงตามเวลา + ยุบ "ยืนยันกับคลังกลาง" ที่ติดกันและได้ผลเหมือนเดิมให้เหลือรายการเดียว */
export function tidyEvents(list: JEvent[]): JEvent[] {
  const out: JEvent[] = [];
  for (const e of [...list].sort((a, b) => a.at.localeCompare(b.at))) {
    const p = out[out.length - 1];
    if (e.kind === "sync" && p?.kind === "sync" && p.branch_id === e.branch_id && p.status === e.status) { p.count = (p.count ?? 1) + 1; p.until = e.at; continue; }
    out.push({ ...e });
  }
  return out;
}

/** บิลที่ยังมีผลกับชิ้นนี้ = ขายครั้งล่าสุด ที่ไม่ถูกยกเลิก และไม่มีการรับคืนที่เสร็จแล้วตามหลัง */
export function activeSale(ev: JEvent[]): JEvent | null {
  const s = ev.filter((e) => e.kind === "sale").at(-1);
  if (!s || s.status === "voided" || s.status === "refunded") return null;
  return ev.some((e) => (e.kind === "return" || e.kind === "void") && e.status === "completed" && e.at >= s.at) ? null : s;
}

/** สิ่งที่ควรรู้/ควรทำของชิ้นนี้ — เรียงจากด่วนที่สุด · ทุกข้อมาจากเอกสารจริงเท่านั้น */
export function serialFindings(s: JSerial, ev: JEvent[], now = Date.now()): Finding[] {
  const out: Finding[] = [], sale = activeSale(ev);
  const lastSale = ev.filter((e) => e.kind === "sale").at(-1) ?? null, undo = ev.filter((e) => e.kind === "void" || e.kind === "return").at(-1) ?? null;
  if (s.status === "sold" && !sale) {
    if (undo && undo.status === "completed" && undo.jst_state === "pending") out.push({ code: "void_pending", tone: "error", ref: undo.ref });
    else if (lastSale) out.push({ code: "void_still_sold", tone: "error", ref: undo?.ref ?? lastSale.ref });
    else out.push({ code: "sold_no_bill", tone: "error" });
  }
  if (sale && ["in_stock", "reserved"].includes(s.status)) out.push({ code: "stock_but_billed", tone: "error", ref: sale.ref });
  if (s.status === "transferred") {
    const o = ev.filter((e) => e.kind === "out").at(-1) ?? null;
    const days = o ? Math.floor((now - Date.parse(o.at)) / DAY) : undefined;
    const closed = !!o?.transfer_status && ["completed", "received", "cancelled", "rejected"].includes(o.transfer_status);
    out.push(closed ? { code: "lost_in_transfer", tone: "error", ref: o!.ref, days } : { code: "in_transit", tone: (days ?? 0) >= 3 ? "warn" : "info", ref: o?.ref ?? null, days });
  }
  if (s.status === "defective") out.push({ code: "defective", tone: "warn" });
  const cnt = ev.filter((e) => e.kind === "count" && e.status !== "cancelled").at(-1);
  if (cnt?.found === "missing" && ["in_stock", "reserved", "defective"].includes(s.status)) out.push({ code: "count_missing", tone: "error", ref: cnt.ref });
  if (cnt?.found === "extra") out.push({ code: "count_extra", tone: "warn", ref: cnt.ref });
  if (["in_stock", "reserved", "defective"].includes(s.status)) {
    if ((s.age_days ?? 0) >= 90) out.push({ code: "aging", tone: "warn", days: s.age_days! });
    if (!ev.some((e) => e.kind === "in" && e.ref)) out.push({ code: "no_receipt_doc", tone: "info" });
  }
  if (sale) {
    if (!s.warranty_end) out.push({ code: "warranty_missing", tone: "info" });
    else { const left = Math.ceil((Date.parse(`${s.warranty_end}T23:59:59+07:00`) - now) / DAY); out.push(left > 0 ? { code: "warranty_active", tone: "ok", days: left, date: s.warranty_end } : { code: "warranty_ended", tone: "info", date: s.warranty_end }); }
  }
  if (!out.some((f) => f.tone === "error" || f.tone === "warn")) out.push({ code: "clean", tone: "ok" });
  const rank = { error: 0, warn: 1, ok: 2, info: 3 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
