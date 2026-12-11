// =====================================================================
// เพดานจำนวนช่องของชีตงาน (0166) — ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์ (ไม่มี import ฝั่งเดียว)
//   • ไฟล์ทั่วไป (สร้างเอง / นำเข้า / ที่มาที่ไม่รู้จัก) = SHEET_CELL_CAP (ค่าเริ่ม 200,000 ช่อง)
//     เกิน = ปฏิเสธพร้อมข้อความ "แจ้ง<ผู้ดูแล> เพื่อขยายเพดานให้" (ชื่อตั้งได้: NEXT_PUBLIC_SHEET_ADMIN_NAME · ค่าเริ่ม "ทิว")
//   • รายงานสำคัญจากระบบ (เปิดจากปุ่ม "เปิดใน Excel ของแอป" ของหน้าที่ลงทะเบียนใน lib/sheets/source-policy — snapshot /
//     editable-fields / template) + ไฟล์ผูกแม่แบบ = เกิน 200,000 ได้ถึงเพดานทางเทคนิค SHEET_HARD_CAP (ค่าเริ่ม 1,000,000)
//   • รายไฟล์: ผู้มีสิทธิ์ sheet.limit_manage ตั้ง app_sheets.cell_limit ได้ (ขยาย/ลด · ไม่เกิน SHEET_HARD_CAP) — ปลายทางของ "แจ้งทิวให้ขยาย"
//   • แก้ไฟล์ที่เกินเพดานอยู่แล้วได้ ตราบใดที่จำนวนช่องไม่เพิ่ม (ลบ/แก้ค่าได้ · เพิ่มช่องใหม่ไม่ได้)
//   เซิร์ฟเวอร์บังคับทุกทาง (สร้าง/นำเข้า/คำสั่งแก้/บันทึก/ย้อน/ทำสำเนา) — หน้าเว็บเช็กก่อนเพื่อบอกผู้ใช้เร็ว ๆ เท่านั้น
// =====================================================================
import { SOURCE_POLICIES, sourceDef } from "./source-policy";

const envInt = (v: string | undefined, d: number, min: number, max: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : d;
};
/** เพดานทางเทคนิค (หน่วยความจำเซิร์ฟเวอร์ + ฐานข้อมูล) — รายงานระบบ/เพดานรายไฟล์ไม่เกินนี้ · ฐานข้อมูลกันซ้ำที่ 2,000,000 */
export const SHEET_HARD_CAP = envInt(process.env.NEXT_PUBLIC_SHEET_HARD_CAP, 1_000_000, 10_000, 2_000_000);
/** เพดานปกติของไฟล์ทั่วไป */
export const SHEET_CELL_CAP = Math.min(SHEET_HARD_CAP, envInt(process.env.NEXT_PUBLIC_SHEET_CELL_CAP, 200_000, 1_000, 2_000_000));
/** เพดานรายไฟล์ที่ตั้งได้ต่ำสุด */
export const SHEET_LIMIT_MIN = 1_000;
/** ผู้ดูแลที่ให้ผู้ใช้ติดต่อเมื่อเกินเพดาน */
export const SHEET_ADMIN_NAME = (process.env.NEXT_PUBLIC_SHEET_ADMIN_NAME || "ทิว").slice(0, 40);

export type LimitKind = "default" | "system" | "custom";
export type LimitRow = { source?: string | null; template?: unknown; cell_limit?: number | null };

/** ที่มาเป็นรายงาน/ข้อมูลจากระบบ (ลงทะเบียนใน SOURCE_POLICIES และไม่ใช่ไฟล์ของผู้ใช้) — ชื่อไฟล์ที่นำเข้า/ที่มาไม่รู้จัก = ไม่ใช่ */
export function isSystemSource(source: string | null | undefined): boolean {
  const d = sourceDef(source);
  return d.kind !== "free" && SOURCE_POLICIES.includes(d);
}
const hasTemplate = (t: unknown) => !!t && typeof t === "object" && typeof (t as { id?: unknown }).id === "string";

/** เพดานของไฟล์นี้ */
export function sheetCellLimit(row: LimitRow): { limit: number; kind: LimitKind } {
  const own = Math.floor(Number(row.cell_limit));
  if (row.cell_limit != null && Number.isFinite(own) && own > 0) return { limit: Math.min(own, SHEET_HARD_CAP), kind: "custom" };
  if (isSystemSource(row.source) || hasTemplate(row.template)) return { limit: SHEET_HARD_CAP, kind: "system" };
  return { limit: SHEET_CELL_CAP, kind: "default" };
}

/** ค่าที่ผู้ดูแลตั้งรายไฟล์ → ค่าที่ใช้ได้ (null = กลับไปใช้ค่าเริ่มของที่มา) · ผิด = null พร้อม error */
export function cleanCellLimit(x: unknown): { value: number | null; error?: string } {
  if (x == null || x === "") return { value: null };
  const n = Math.floor(Number(x));
  if (!Number.isFinite(n) || n < SHEET_LIMIT_MIN || n > SHEET_HARD_CAP) return { value: null, error: `เพดานต้องอยู่ระหว่าง ${SHEET_LIMIT_MIN.toLocaleString()} – ${SHEET_HARD_CAP.toLocaleString()} ช่อง` };
  return { value: n };
}

/** ใช้ได้ไหม: ไม่เกินเพดาน หรือไม่ได้เพิ่มจำนวนช่อง (ไฟล์ที่เกินอยู่แล้วยังลบ/แก้ค่าได้) */
export const withinLimit = (cells: number, limit: number, before?: number | null) => cells <= limit || (before != null && cells <= before);

const fmt = (n: number) => n.toLocaleString("en-US");
type T3 = { th: string; en: string; zh: string };
/** ข้อความเมื่อเกินเพดาน (3 ภาษา) — ชื่อผู้ดูแลจาก SHEET_ADMIN_NAME */
export function limitText(limit: number, kind: LimitKind, cells?: number): T3 {
  const now = cells != null ? ` (${fmt(cells)})` : "";
  if (kind === "default" || kind === "custom") return {
    th: `ชีตนี้เกิน ${fmt(limit)} ช่อง${now} — แจ้ง${SHEET_ADMIN_NAME} (ผู้ดูแลระบบ) เพื่อขยายเพดานให้`,
    en: `This sheet is over ${fmt(limit)} cells${now} — ask ${SHEET_ADMIN_NAME} (system admin) to raise the limit`,
    zh: `此工作表超过 ${fmt(limit)} 个单元格${now} — 请联系 ${SHEET_ADMIN_NAME}（系统管理员）提高上限`,
  };
  return {
    th: `ชีตนี้เกินเพดานสูงสุดของชีตในแอป ${fmt(limit)} ช่อง${now} — กรองให้แคบลง หรือดาวน์โหลดเป็นไฟล์ Excel`,
    en: `This sheet is over the in-app maximum of ${fmt(limit)} cells${now} — narrow the filter or download the Excel file`,
    zh: `此工作表超过应用表格上限 ${fmt(limit)} 个单元格${now} — 请缩小筛选或下载 Excel 文件`,
  };
}

/** ข้อมูลที่ API ส่งกลับเมื่อเกินเพดาน (HTTP 413) — หน้าเว็บแสดงข้อความตามภาษา */
export type CellLimitInfo = { code: "cell_limit"; cells: number; limit: number; kind: LimitKind; contact: string; msg: T3 };
export function cellLimitInfo(cells: number, limit: number, kind: LimitKind): CellLimitInfo {
  return { code: "cell_limit", cells, limit, kind, contact: SHEET_ADMIN_NAME, msg: limitText(limit, kind, cells) };
}

/** แถวข้อมูลสูงสุด (ไม่รวมหัวตาราง) เมื่อมี n คอลัมน์ ภายใต้เพดาน cap ช่อง */
export const rowsWithin = (ncols: number, cap: number, maxRows: number) => Math.max(1, Math.min(Math.floor(cap / Math.max(1, ncols)) - 1, maxRows - 1));
