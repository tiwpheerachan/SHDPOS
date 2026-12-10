// =====================================================================
// แถวตัวอย่างของชีต (ทุกแม่แบบ + ชีตทั่วไปที่ตั้งชนิดคอลัมน์) — ไม่ใช่ข้อมูลจริง
//   ช่องในแถวตัวอย่างติด ex: true → ตัวตรวจแม่แบบ/พรีวิว/นำไปใช้ข้ามทั้งแถว (templateRecords · validateAgainstTemplate · templateFingerprint)
//   แสดงตัวเอียงสีเทา + ป้าย “ตัวอย่าง” ที่หัวแถว · แก้ช่องใดในแถว = แถวนั้นกลายเป็นข้อมูลจริง (ป้ายหาย) · ลบทั้งหมดได้คลิกเดียว
// =====================================================================
import { addr, exampleRows, type Cell, type ColKind, type Workbook } from "./model";
import { colExample, templateSheetsOf, type SheetTemplate, type T3, type TemplateBinding } from "./templates";

export const EX_STYLE = { i: true, fc: "#6b7280" } as const;
/** ทำช่องเป็นช่องตัวอย่าง */
export const asExample = (c: Cell): Cell => ({ ...c, ex: true, st: { ...(c.st ?? {}), ...EX_STYLE } });

/** แถวตัวอย่าง 1 แถวต่อชีตของแม่แบบ (จากตัวอย่างค่ารายคอลัมน์) — ต่อท้ายข้อมูลเดิม */
export function addTemplateExamples(wb: Workbook, t: SheetTemplate, b: TemplateBinding, lang: keyof T3 = "th"): Workbook {
  let next = wb;
  for (const x of templateSheetsOf(wb, t, b)) {
    const i = next.sheets.findIndex((s) => s.name === x.b.sheet); if (i < 0) continue;
    let last = x.t.headerRow;
    for (const [k, c] of Object.entries(next.sheets[i].cells)) { const m = /^([A-Z]+)(\d+)$/.exec(k); if (m && Number(m[2]) - 1 > last && c.v != null && c.v !== "") last = Number(m[2]) - 1; }
    const cells: Record<string, Cell> = {};
    x.t.columns.forEach((col, ci) => { const v = colExample(x.t, col, lang); if (v) cells[addr(last + 1, ci)] = asExample({ v }); });
    if (Object.keys(cells).length) next = { ...next, sheets: next.sheets.map((s, k) => (k === i ? { ...s, cells: { ...s.cells, ...cells } } : s)) };
  }
  return next;
}
/** ลบแถวตัวอย่างทั้งหมดทุกชีต (เฉพาะช่องของแถวตัวอย่าง) */
export function withoutExamples(wb: Workbook): Workbook {
  return { ...wb, sheets: wb.sheets.map((s) => { const rs = exampleRows(s); if (!rs.size) return s; return { ...s, cells: Object.fromEntries(Object.entries(s.cells).filter(([k]) => { const m = /^[A-Z]+(\d+)$/.exec(k); return !(m && rs.has(Number(m[1]) - 1)); })) }; }) };
}
/** แก้ช่องในแถวตัวอย่าง → แถวนั้นเป็นข้อมูลจริง (เอาป้าย/ตัวเอียงออก) */
export function realizeRow(wb: Workbook, si: number, r: number): Workbook {
  const s = wb.sheets[si]; if (!s || !exampleRows(s).has(r)) return wb;
  const cells: Record<string, Cell> = { ...s.cells };
  for (const [k, c] of Object.entries(cells)) { const m = /^[A-Z]+(\d+)$/.exec(k); if (!m || Number(m[1]) - 1 !== r || !c.ex) continue; const { ex: _e, ...rest } = c; void _e; const st = { ...(rest.st ?? {}) }; delete st.i; if (st.fc === EX_STYLE.fc) delete st.fc; if (st.bg === "#fef9c3") delete st.bg; cells[k] = { ...rest, ...(Object.keys(st).length ? { st } : { st: undefined }) }; if (!cells[k].st) delete cells[k].st; }
  return { ...wb, sheets: wb.sheets.map((x, i) => (i === si ? { ...x, cells } : x)) };
}
/** ตัวอย่างตามชนิดคอลัมน์ (ชีตทั่วไปที่ตั้งชนิดไว้) */
export function kindExample(t: ColKind, be: boolean | undefined, lang: keyof T3 = "th"): string | null {
  const L = (th: string, en: string, zh: string) => ({ th, en, zh })[lang];
  switch (t) {
    case "date": return be ? "31/12/2569" : "31/12/2026";
    case "datetime": return be ? "31/12/2569 13:30" : "31/12/2026 13:30";
    case "time": return "13:30";
    case "money": return "฿1,490.00";
    case "number": return "12";
    case "percent": case "progress": return "15%";
    case "person": return L("@ชื่อคน", "@name", "@姓名");
    case "check": return "✓";
    case "email": return "name@example.com";
    case "phone": return "081-234-5678";
    case "url": return "https://…";
    case "rating": return "★★★★";
    case "product": return "D1202H21";
    default: return null;
  }
}
