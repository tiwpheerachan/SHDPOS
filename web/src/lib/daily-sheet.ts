// โครงใบ DAILY SALES REPORT — ที่เดียว ใช้ทั้งหน้าเว็บ/รูป/PDF และ Excel (แก้ที่นี่ เปลี่ยนทุกที่)
import { LIST_SLOTS, linesOf, reportFile, type DailyReport, type SheetCell, type Slot } from "./daily-report";
export type Cell = { c: number; cs?: number; rs?: number; v?: string | number | null; fill?: Fill; b?: boolean; al?: "l" | "c" | "r"; fmt?: "int" | "pct" | "pct0"; ink?: "red" | "blue"; size?: number; /** ช่องนี้คืออะไร: c:ยอดขาย s:ช่องที่สาขากรอก f:ข้อเพิ่มเติม · i = บรรทัดที่เท่าไรของรายการ */ k?: string; i?: number };
export type SheetRow = { h: number; cells: Cell[] };
export type Fill = "title" | "head" | "in" | "calc" | "fore";
export const FILL: Record<Fill, string> = { title: "E2EFDA", head: "D9E1F2", in: "FFF2CC", calc: "EDEDED", fore: "F8CBCB" };
export const INK = { red: "E03131", blue: "1F3FBF" };
/** ความกว้างคอลัมน์ (พิกเซล) */
export const COLS = [205, 180, 180, 180, 180, 178];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTH[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
export function fmtCell(x: Cell): string {
  if (x.v === null || x.v === undefined || x.v === "") return "";
  if (typeof x.v === "string") return x.v; if (!Number.isFinite(x.v)) return "-";
  return x.fmt === "pct" ? `${(x.v * 100).toFixed(2)}%` : x.fmt === "pct0" ? `${Math.round(x.v * 100)}%` : x.fmt === "int" ? (Math.round(x.v) === 0 ? "-" : Math.round(x.v).toLocaleString("en-US")) : String(x.v);
}
/** edit = กำลังกรอก: รายการแสดงบรรทัดว่างให้พิมพ์ต่อ */
export function sheetRows(r: DailyReport, edit = false): SheetRow[] {
  const m = r.sales, out: SheetRow[] = [], s = (k: Slot) => r.slots[k] ?? null, filled = r.status === "sent" || r.status === "reviewed";
  const row = (h: number, ...cells: Cell[]) => out.push({ h, cells }), bar = (t: string) => row(19, { c: 0, cs: 6, v: t, fill: "head", b: true, al: "c" });
  const txt = (k: Slot) => { const v = s(k); return v === null ? (filled ? "-" : "") : String(v); };
  // ยอดขาย: null = ไม่มีสิทธิ์/ยังไม่ตั้งเป้า → ขีด
  const kv = (key: SheetCell, t: string, v: number | null, o: Partial<Cell> & { lab?: Fill; h?: number } = {}, ...more: Cell[]) => { const { lab, h, ...c } = o; row(h ?? 19, { c: 0, v: t, b: true, fill: lab }, { c: 1, cs: 2, v: v ?? "-", al: "r", fmt: "int", fill: "calc", k: `c:${key}`, ...c }, ...more); };
  row(26, { c: 0, cs: 6, v: "DAILY SALES REPORT", fill: "title", b: true, al: "c", size: 17 });
  row(20, { c: 0, v: "STORE NAME:", b: true }, { c: 1, cs: 2, v: r.branch_name, fill: "in", b: true }, { c: 3, cs: 2, v: "DATE:", b: true }, { c: 5, v: longDate(r.day), fill: "calc", b: true, al: "c" });
  row(20, { c: 0, v: "LOCATION:", b: true }, { c: 1, cs: 2, v: r.location, fill: "in", b: true }, { c: 3, cs: 2, v: "BRAND:", b: true }, { c: 5, v: r.brand.toUpperCase(), fill: "in", b: true, al: "c" });
  kv("target", "MONTHLY TARGET", m?.target ?? null, { lab: "head", fill: "in" }, { c: 3, cs: 3, v: "FORECAST", fill: "fore", b: true, al: "c" });
  kv("mtd", "MTD S.O.", m?.mtd ?? null, { fill: "in" }, { c: 3, cs: 2, v: "S.O. End of Month", b: true, al: "c" }, { c: 5, v: "% ACH End of Month", b: true, al: "c" });
  kv("ach", "ACH%", m?.ach ?? null, { fmt: "pct", ink: "red", h: 24 }, { c: 3, cs: 2, v: m?.forecast ?? "-", fmt: "int", fill: "calc", al: "r", ink: "red", k: "c:forecast" }, { c: 5, v: m?.forecastAch ?? "-", fmt: "pct0", fill: "calc", al: "r", ink: "red", k: "c:forecast_ach" });
  kv("gap", "GAP", m?.gap ?? null, { ink: "red" }, { c: 3, cs: 3, rs: 9, v: null });
  kv("avg", "DAILY AVERAGE MTD S.O.", m?.avg ?? null, { ink: "red" });
  kv("today_target", "TODAY'S TARGET", m?.todayTarget ?? null, { lab: "head", fill: "in" });
  kv("today", "TODAY S.O. Total", m?.today ?? null, { b: true, size: 14 });
  kv("walkin", "TODAY S.O. Walk-in", m?.walkin ?? null, { fill: "in" });
  kv("col", "TODAY S.O. COL", m?.col ?? null, { fill: "in" });
  kv("today_ach", "ACH%", m?.todayAch ?? null, { fmt: "pct0", ink: "red" });
  kv("today_gap", "GAP", m?.todayGap ?? null, { ink: "blue" });
  // แถวว่างให้ช่องขวาครบ 9 แถว (โครงเดิมจบที่ GAP)
  const big = out.find((x) => x.cells.some((c) => c.rs)); if (big) big.cells.find((c) => c.rs)!.rs = out.length - out.indexOf(big);
  bar("CUSTOMER TRAFFIC");
  const wide = (k: Slot, t: string, v: string | number | null, h: number, b = false) => row(h, { c: 0, v: t, b }, { c: 1, cs: 5, v, fill: "in", al: "c", k: `s:${k}` });
  wide("walkins", "1. Store Traffic (Walk-in Customers):", r.walkins ?? (filled ? "-" : ""), 36, true); wide("traffic_reason", "Reasons for High / Low Traffic", txt("traffic_reason"), 58);
  wide("assisted", "2. Assisted Customers:", s("assisted") ?? txt("assisted"), 19, true); wide("unassisted", "3. Unassisted Customers:", s("unassisted") ?? txt("unassisted"), 19, true); wide("missed_reason", "Reasons for Missed Customer Engagements", txt("missed_reason"), 58);
  bar("CONVERSION RATE");
  row(38, ...["TOTAL WALK-INS", "PURCHASED", "PRODUCT PRESENTATIONS", "PRODUCT DEMONSTRATIONS", "BROWSING ONLY", "CONV. RATE%"].map((v, c): Cell => ({ c, v, b: true, al: "c" })));
  row(24, ...([["s:walkins", r.walkins], ["c:purchased", r.purchased], ["s:presented", s("presented")], ["s:demoed", s("demoed")], ["s:browsing", s("browsing")]] as const).map(([k, v], c): Cell => ({ c, k, v: v ?? "-", fill: "calc", b: true, al: "c", size: 14 })), { c: 5, k: "c:rate", v: r.rate ?? "-", fmt: "pct", fill: "calc", b: true, al: "c", ink: "red", size: 14 });
  bar("COMPETITIVE IMPACT"); row(28, { c: 0, cs: 6, k: "s:competitive", v: txt("competitive"), fill: "in", al: "c" });
  bar("MANPOWER CONCERNS");
  row(19, { c: 0, v: "PRESENT", b: true, al: "c" }, { c: 1, cs: 2, v: "DAYOFF", b: true, al: "c" }, { c: 3, cs: 2, v: "ABSENT", b: true, al: "c" }, { c: 5, v: "WHY ABSENT?", b: true, al: "c" });
  row(22, { c: 0, k: "s:present", v: txt("present"), fill: "in", al: "c" }, { c: 1, cs: 2, k: "s:dayoff", v: txt("dayoff"), fill: "in", al: "c" }, { c: 3, cs: 2, k: "s:absent", v: txt("absent"), fill: "in", al: "c" }, { c: 5, k: "s:absent_reason", v: txt("absent_reason"), fill: "in", al: "c" });
  for (const k of LIST_SLOTS) {
    bar(k === "nonpurchase" ? "REASONS FOR NON-PURCHASED" : "REASONS FOR COL Order"); const min = k === "nonpurchase" ? 5 : 3, l = edit ? String(s(k) ?? "").split("\n") : linesOf(s(k)), n = Math.max(min, Math.min(20, l.length + (edit && l[l.length - 1]?.trim() ? 1 : 0)));
    for (let i = 0; i < n; i++) row(20, { c: 0, cs: 6, k: `s:${k}`, i, v: edit ? l[i] ?? "" : l[i] ? `${i + 1}. ${l[i].replace(/^\d+\s*[.)]\s*/, "")}` : "", fill: "in" });
  }
  if (r.extra.length) { bar("ADDITIONAL"); for (const x of r.extra) row(20, { c: 0, cs: 2, v: x.label, b: true }, { c: 2, cs: 4, v: x.value, fill: "in", ...(x.id ? { k: `f:${x.id}` } : {}) }); }
  return out;
}

const ARGB = (h: string) => ({ argb: `FF${h}` });
/** Excel: แผ่นสรุปทุกใบ (ถ้ามากกว่า 1) + ใบละ 1 แผ่น หน้าตาเดียวกับบนจอ */
export async function reportsXlsx(list: DailyReport[]): Promise<{ data: ArrayBuffer; name: string }> {
  const ExcelJS = (await import("exceljs")).default, wb = new ExcelJS.Workbook(); wb.creator = "SHD POS";
  const thin = { style: "thin" as const, color: ARGB("000000") }, border = { top: thin, left: thin, right: thin, bottom: thin };
  if (list.length > 1) {
    const ws = wb.addWorksheet("Summary", { views: [{ state: "frozen", ySplit: 1, xSplit: 2 }] });
    ws.columns = [["DATE", 12], ["STORE", 30], ["BRAND", 14], ["MONTHLY TARGET", 16], ["MTD S.O.", 14], ["ACH%", 9], ["FORECAST", 14], ["% ACH EOM", 11], ["TODAY'S TARGET", 15], ["TODAY S.O.", 13], ["WALK-IN S.O.", 13], ["COL S.O.", 12], ["TRAFFIC", 9], ["ASSISTED", 10], ["PURCHASED", 11], ["CONV%", 9], ["REASONS FOR NON-PURCHASED", 60], ["SENT BY", 18]].map(([header, width]) => ({ header: header as string, width: width as number }));
    for (const r of list) { const m = r.sales; ws.addRow([r.day, r.branch_name, r.brand, m?.target ?? null, m?.mtd ?? null, m?.ach ?? null, m?.forecast ?? null, m?.forecastAch ?? null, m?.todayTarget ?? null, m?.today ?? null, m?.walkin ?? null, m?.col ?? null, r.walkins, r.slots.assisted ?? null, r.purchased, r.rate, linesOf(r.slots.nonpurchase).join("\n"), r.by]); }
    for (const c of [4, 5, 7, 9, 10, 11, 12]) ws.getColumn(c).numFmt = "#,##0"; for (const c of [6, 8, 16]) ws.getColumn(c).numFmt = "0.0%";
    ws.getColumn(17).alignment = { wrapText: true, vertical: "top" }; ws.getRow(1).eachCell((c) => { c.font = { bold: true }; c.fill = { type: "pattern", pattern: "solid", fgColor: ARGB(FILL.head) }; c.border = border; }); ws.autoFilter = { from: "A1", to: "R1" };
  }
  const used = new Set<string>();
  for (const r of list.slice(0, 200)) {
    let name = `${r.day.slice(8)}-${r.day.slice(5, 7)} ${r.branch_name}`.replace(/[\\/*?:[\]]/g, " ").slice(0, 31); for (let i = 2; used.has(name.toLowerCase()); i++) name = `${name.slice(0, 27)} (${i})`; used.add(name.toLowerCase());
    const ws = wb.addWorksheet(name, { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true } }); ws.columns = COLS.map((w) => ({ width: w / 7.2 }));
    sheetRows(r).forEach((row, i) => {
      const n = i + 1; ws.getRow(n).height = row.h * 0.8;
      for (const x of row.cells) {
        const a = ws.getCell(n, x.c + 1), cs = x.cs ?? 1, rs = x.rs ?? 1; if (cs > 1 || rs > 1) ws.mergeCells(n, x.c + 1, n + rs - 1, x.c + cs);
        a.value = typeof x.v === "number" && !Number.isFinite(x.v) ? "-" : x.v ?? null; if (typeof x.v === "number") a.numFmt = x.fmt === "pct" ? "0.00%" : x.fmt === "pct0" ? "0%" : '#,##0;-#,##0;"-"';
        a.font = { name: "Tahoma", size: (x.size ?? 12) * 0.8, bold: !!x.b, color: x.ink ? ARGB(INK[x.ink]) : undefined }; a.alignment = { vertical: "middle", horizontal: x.al === "c" ? "center" : x.al === "r" ? "right" : "left", wrapText: true };
        for (let q = 0; q < rs; q++) for (let k = 0; k < cs; k++) { const y = ws.getCell(n + q, x.c + 1 + k); y.border = border; if (x.fill) y.fill = { type: "pattern", pattern: "solid", fgColor: ARGB(FILL[x.fill]) }; }
      }
    });
  }
  return { data: (await wb.xlsx.writeBuffer()) as ArrayBuffer, name: list.length === 1 ? `${reportFile(list[0])}.xlsx` : `daily-sales-${list.map((r) => r.day).sort()[0]}_${list.map((r) => r.day).sort().at(-1)}.xlsx` };
}
