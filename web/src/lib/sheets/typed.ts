// =====================================================================
// ชีตงาน — ช่องแบบมีชนิด (Lark-style): วันที่ · เวลา · ถูก/ผิด · ตัวเลือกเดียว/หลายตัวเลือก · บุคคล · ตัวเลข/เงิน/% · ลิงก์ · ดาว · ความคืบหน้า · อีเมล/โทร
//   ตั้งต่อคอลัมน์ (sheet.colTypes) หรือต่อช่วง (sheet.rangeTypes — มีก่อน) · แถวหัวตารางไม่ถูกบังคับชนิด
//   ค่าเก็บเป็นค่าธรรมดาเสมอ (ตัวเลข/ข้อความ/TRUE-FALSE) → สูตร กรอง เรียง ส่งออก ทำงานเหมือนเดิม
// =====================================================================
import { cellFromInput, parseDateText, parseRange, parseTimeText, serialFromDate, type Cell, type ColKind, type NumFmt, type SelectOpt, type Sheet, type TypeDef } from "./model";
import { parseDateCell, parsePriceValue } from "../pricing/import-parse";

/** เลขไทย ๐–๙ · ตัวอักษร/ตัวเลขเต็มความกว้าง (１２３ / ＡＢＣ) · ช่องว่างแปลก ๆ → ตัวปกติ (ใช้ก่อนอ่านค่าที่พิมพ์/วางมา) */
export function normText(s: string): string {
  return s.replace(/[\u0E50-\u0E59]/g, (ch) => String(ch.charCodeAt(0) - 0x0e50))
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\u00A0\u2000-\u200A\u202F\u3000]/g, " ").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/[\u2212\u2013\u2014]/g, "-");
}

export const OPT_COLORS = ["#dbeafe", "#dcfce7", "#fef9c3", "#fee2e2", "#f3e8ff", "#ffedd5", "#cffafe", "#fce7f3", "#e5e7eb", "#d1fae5"];
export const OPT_INK: Record<string, string> = { "#dbeafe": "#1e40af", "#dcfce7": "#166534", "#fef9c3": "#854d0e", "#fee2e2": "#991b1b", "#f3e8ff": "#6b21a8", "#ffedd5": "#9a3412", "#cffafe": "#155e75", "#fce7f3": "#9d174d", "#e5e7eb": "#374151", "#d1fae5": "#065f46" };

/** แถวสุดท้ายที่เป็นหัวตาราง (ชนิดคอลัมน์ไม่บังคับแถวนี้และแถวบนกว่า) */
export const headerRowOf = (sh: Sheet) => (sh.autoFilter ? sh.autoFilter.r : Math.max(0, (sh.frozen ?? 1) - 1));
export function typeAt(sh: Sheet, r: number, c: number): TypeDef | undefined {
  for (let i = (sh.rangeTypes?.length ?? 0) - 1; i >= 0; i--) { const t = sh.rangeTypes![i]; const g = parseRange(t.ref); if (g && r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2) return t; }
  const ct = sh.colTypes?.[c];
  if (!ct || r <= headerRowOf(sh)) return undefined;
  return ct === "person" ? { t: "person" } : ct;
}
/** รหัสรูปแบบตัวเลขของชนิด */
export function nfOfKind(d: TypeDef): { nf?: string; fmt?: NumFmt } {
  switch (d.t) {
    case "date": return { nf: d.be ? "dd/mm/bbbb" : "dd/mm/yyyy", fmt: "date" };
    case "time": return { nf: "hh:mm", fmt: "time" };
    case "datetime": return { nf: d.be ? "dd/mm/bbbb hh:mm" : "dd/mm/yyyy hh:mm", fmt: "datetime" };
    case "money": return { nf: '"฿"#,##0.00', fmt: "thb" };
    case "number": if (d.int) return { nf: "#,##0", fmt: "number" }; return { nf: "#,##0.##", fmt: "number" };
    case "percent": case "progress": return { nf: "0%", fmt: "percent" };
    default: return {};
  }
}
export const PICKER_KINDS: ColKind[] = ["person", "date", "time", "datetime", "select", "multi", "product", "lookup", "pricedisc"];
/** ชนิดที่พิมพ์ตัวอักษรแรกแล้วเปิดตัวเลือกพร้อมคำค้น */
export const TYPEAHEAD_KINDS: ColKind[] = ["select", "multi", "product", "lookup"];
const URL_RE = /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i, EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, PHONE_RE = /^\+?[\d\s()-]{6,20}$/;
/** แปลงข้อความที่พิมพ์ตามชนิด · คืน err เมื่อไม่ถูกชนิด */
export function parseTyped(d: TypeDef, text: string, old?: Cell): { cell: Cell | null } | { err: "date" | "time" | "number" | "url" | "email" | "phone" | "option" | "rating" | "range" | "int" | "pricedisc" | "readonly" } {
  const t = (d.t === "url" || d.t === "email" ? text : normText(text)).trim();
  if (d.ro || d.t === "info") return { err: "readonly" };
  const keep = (c: Cell): Cell => { if (old?.st) c.st = old.st; if (old?.note) c.note = old.note; return c; };
  if (t === "") return { cell: old?.st ? { v: null, st: old.st } : null };
  if (t.startsWith("=")) return { cell: keep({ ...(cellFromInput(t) as Cell), ...nfOfKind(d) }) };
  switch (d.t) {
    case "date": case "datetime": {
      // 31/12/2026 · 31/12/2569 (พ.ศ.) · 31/12/69 · 2026-12-31 · "31 ธ.ค. 69" · "Dec 31 2026" (ตัวอ่านเดียวกับหน้านำเข้าราคา)
      let v = parseDateText(t);
      if (v == null) { const iso = parseDateCell(t); if (typeof iso === "string") { const [y, m, dd] = iso.split("-").map(Number); v = serialFromDate(new Date(Date.UTC(y, m - 1, dd))); } }
      if (v == null) return { err: "date" };
      return { cell: keep({ v, ...nfOfKind(d) }) };
    }
    case "time": { const v = parseTimeText(t); if (v == null) return { err: "time" }; return { cell: keep({ v, ...nfOfKind(d) }) }; }
    case "number": case "money": case "percent": case "progress": {
      let n = Number(t.replace(/[,฿\s]|บาท/g, "").replace(/%$/, ""));
      if (!Number.isFinite(n)) return { err: "number" };
      if ((d.t === "percent" || d.t === "progress") && (t.endsWith("%") || n > 1)) n /= 100;
      if (d.t === "progress") n = Math.max(0, Math.min(1, n));
      if (d.int && !Number.isInteger(n)) return { err: "int" };
      if ((d.min != null && n < d.min) || (d.max != null && n > d.max)) return { err: "range" };
      return { cell: keep({ v: n, ...nfOfKind(d) }) };
    }
    case "check": return { cell: keep({ v: /^(true|1|yes|y|x|✓|✔|ใช่|ถูก)$/i.test(t) }) };
    case "rating": { const n = Math.round(Number(t)); if (!Number.isFinite(n) || n < 0 || n > 5) return { err: "rating" }; return { cell: keep({ v: n }) }; }
    case "url": { if (!URL_RE.test(t)) return { err: "url" }; return { cell: keep({ v: t, link: /^https?:/i.test(t) ? t : `https://${t}` }) }; }
    case "email": { if (!EMAIL_RE.test(t)) return { err: "email" }; return { cell: keep({ v: t, link: `mailto:${t}` }) }; }
    case "phone": { if (!PHONE_RE.test(t)) return { err: "phone" }; return { cell: keep({ v: t, link: `tel:${t.replace(/[^\d+]/g, "")}` }) }; }
    // เลขบิล: เก็บเป็นข้อความเสมอ (เลขล้วนของ Lark ไม่กลายเป็นตัวเลข) · แก้เลข = ตัดลิงก์บิลเดิม (ระบบผูกให้เฉพาะตอนสร้างจากรายงาน)
    case "bill": return { cell: keep({ v: t, ...(old?.bill && old.v === t ? { bill: old.bill } : {}) }) };
    case "product": return { cell: keep({ v: t.replace(/\s+/g, " ") }) };
    case "pricedisc": { const p = parsePriceValue(t); if (p && "error" in p) return { err: "pricedisc" }; return { cell: keep({ v: t }) }; }
    case "lookup": {
      // ค่าจากรายการของระบบ — เทียบไม่สนตัวพิมพ์ แล้วเก็บตามตัวสะกดในรายการ · ไม่อยู่ในรายการ: free = เก็บตามที่พิมพ์ / ไม่ free = ผิด (มีรายการแล้วเท่านั้น)
      const parts = d.many ? t.split(/\s*[,;\n]\s*/).filter(Boolean) : [t];
      const opts = d.opts ?? [];
      const fixed: string[] = [];
      for (const p of parts) { const o = opts.find((x) => x.v.toLowerCase() === p.toLowerCase()); if (o) fixed.push(o.v); else if (d.free || !opts.length || (d.src === "branch" && /^(ทุกสาขา|all|ทั้งหมด|\*)$/i.test(p))) fixed.push(p); else return { err: "option" }; }
      return { cell: keep({ v: fixed.join(", ") }) };
    }
    case "select": case "multi": {
      const parts = d.t === "multi" ? t.split(/\s*,\s*/).filter(Boolean) : [t];
      const opts = d.opts ?? [];
      if (opts.length) { const low = opts.map((o) => o.v.toLowerCase()); const fixed: string[] = []; for (const p of parts) { const i = low.indexOf(p.toLowerCase()); if (i < 0) return { err: "option" }; fixed.push(opts[i].v); } return { cell: keep({ v: fixed.join(", ") }) }; }
      return { cell: keep({ v: parts.join(", ") }) };
    }
    default: return { cell: keep(cellFromInput(t) ?? { v: t }) };
  }
}
export const optStyle = (opts: SelectOpt[] | undefined, v: string, i = 0): { bg: string; fg: string } => {
  const o = opts?.find((x) => x.v.toLowerCase() === v.toLowerCase());
  const idx = o && opts ? opts.indexOf(o) : i;
  const bg = o?.c ?? OPT_COLORS[Math.abs(idx) % OPT_COLORS.length];
  return { bg, fg: OPT_INK[bg] ?? "#1f2937" };
};
export const splitMulti = (v: unknown) => (v == null || v === "" ? [] : String(v).split(/\s*,\s*/).filter(Boolean));
