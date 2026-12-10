// =====================================================================
// ชนิดคอลัมน์ตอน "เปิดใน Excel ของแอป" (รายงาน → ชีต) — ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์ (ไม่มี import ฝั่งเดียว)
//   หน้ารายงานบอกชนิดเองได้ (ExcelCol.type + ref) · ไม่บอก = เดาจากหัวคอลัมน์ + ค่า (detectHint)
//   bill   = เลขบิล → ช่องมีปุ่มเปิดบิล (เซิร์ฟเวอร์ตรวจสิทธิ์/สาขาแล้วผูก ref ให้ · ไม่มีสิทธิ์ = เลขอย่างเดียว)
//   person = ชื่อพนักงาน → ป้ายคน @ (จับคู่ด้วยรหัสพนักงาน/อีเมล/ตารางจับคู่ Lark/ชื่อตรงตัว · ไม่พบ = ข้อความ + "ยังไม่จับคู่")
//   date/datetime/money/number/branch/brand = จัดรูปแบบช่อง (ถูกที่สุด ไม่แตะค่า)
//   ค่าในช่องยังเป็นข้อความ/ตัวเลขเดิมเสมอ → ดาวน์โหลด .xlsx ได้ค่าเดิมทุกตัว
// =====================================================================

/** url = ลิงก์ (ค่า = https://… · ช่องกดเปิดได้ เช่น ลิงก์ใบโอนที่เปิดลิ้นชักใบโอน) */
export type SheetHint = "bill" | "person" | "date" | "datetime" | "money" | "number" | "branch" | "brand" | "text" | "url";
export const SHEET_HINTS: SheetHint[] = ["bill", "person", "date", "datetime", "money", "number", "branch", "brand", "text", "url"];

/** ที่มาของบิลในช่อง: s = pos | lark · u = client_uuid (POS) · d = วันที่ขาย YYYY-MM-DD (ใช้เปิดในหน้ายอดขาย/หาบิลระบบเดิม) */
export type BillRef = { s: "pos" | "lark"; u?: string; d?: string };
/** ข้อมูลอ้างอิงต่อช่องที่หน้ารายงานส่งมา (ไม่เก็บในไฟล์ — เซิร์ฟเวอร์ใช้จับคู่แล้วทิ้ง ยกเว้นบิลที่ผ่านการตรวจ)
 *  บิล: s/u/d · คน: emp = employee id · k = อีเมล/คีย์คน · lark = คีย์ชื่อพนักงานขายระบบเดิม (dv_salesperson_map.name_key) */
export type TableRef = { s?: "pos" | "lark"; u?: string; d?: string; emp?: string; k?: string; lark?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
export const isUuid = (s: unknown): s is string => typeof s === "string" && UUID.test(s);

/** ทำความสะอาด ref ที่มาจากหน้าเว็บ */
export function sanitizeRef(x: unknown): TableRef | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>, r: TableRef = {};
  if (o.s === "pos" || o.s === "lark") r.s = o.s;
  if (isUuid(o.u)) r.u = o.u.toLowerCase();
  if (typeof o.d === "string" && YMD.test(o.d)) r.d = o.d;
  if (typeof o.emp === "string" && o.emp.length <= 80) r.emp = o.emp;
  if (typeof o.k === "string" && o.k.length <= 200) r.k = o.k.toLowerCase();
  if (typeof o.lark === "string" && o.lark.length <= 200) r.lark = o.lark;
  return Object.keys(r).length ? r : null;
}
/** ref บิลที่เก็บในช่อง (หลังเซิร์ฟเวอร์ตรวจแล้ว) */
export function sanitizeBillRef(x: unknown): BillRef | undefined {
  if (!x || typeof x !== "object" || Array.isArray(x)) return undefined;
  const o = x as Record<string, unknown>;
  if (o.s !== "pos" && o.s !== "lark") return undefined;
  return { s: o.s, ...(isUuid(o.u) ? { u: o.u.toLowerCase() } : {}), ...(typeof o.d === "string" && YMD.test(o.d) ? { d: o.d } : {}) };
}
/** employee id (รวม larkp:<key> ของหน้ายอดขาย) → ref คน */
export function personRefOf(id: string | null | undefined, email?: string | null): TableRef | null {
  if (email) return { k: email.toLowerCase() };
  if (!id) return null;
  if (id.startsWith("larkp:")) return { lark: id.slice(6) };
  return { emp: id };
}

/** คีย์คนของระบบ (อีเมล · emp:<id> · lark:<คีย์> · larkp:<คีย์>) → ref คน */
export function personRefFromKey(key: string | null | undefined): TableRef | null {
  if (!key) return null;
  if (key.startsWith("lark:")) return { lark: key.slice(5) };
  if (key.startsWith("larkp:")) return { lark: key.slice(6) };
  if (key.startsWith("emp:")) return { emp: key.slice(4) };
  if (key.includes("@")) return { k: key.toLowerCase() };
  return isUuid(key) ? { emp: key } : null;
}

// ── เดาชนิดจากหัวคอลัมน์ + ค่า (ใช้เมื่อหน้ารายงานไม่ได้บอก) ──
export const BILL_HEAD_RE = /(เลข\s*(ที่)?\s*บิล|^บิล$|เลขที่ใบเสร็จ|เลขใบเสร็จ|order\s*(no|number|#)|^bill(\s*(no|number|#)\.?)?$|receipt\s*(no|number)|单号|订单号|账单号)/i;
export const BILL_HEAD_EXCL = /(จำนวน|count|ยอด|total|amount|%|เฉลี่ย|avg|อ้างอิง|ref)/i;
/** เลขบิล: ตัวอักษร/ตัวเลข/ขีด 5–40 ตัว มีตัวเลขอย่างน้อย 4 ตัว (UAT-33856-261124-0009 · 10537713 · INV2026-001) */
export const BILL_VAL_RE = /^(?=(?:.*\d){4})[A-Z0-9][A-Z0-9._/-]{4,39}$/i;
export const PERSON_HEAD_RE = /(พนักงาน|แคชเชียร์|ผู้ขาย|คนขาย|ผู้อนุมัติ|ผู้รับผิดชอบ|ผู้บันทึก|ผู้สร้าง|ผู้ทำรายการ|ผู้ดูแล|ผู้รับ\s*ของ|ผู้ส่ง\s*ของ|ผู้นับ|salesperson|sales\s*rep|cashier|seller|staff|employee|approver|assignee|recorded by|created by|收银|销售员|员工|审批人|负责人|经办人)/i;
export const PERSON_HEAD_EXCL = /(รหัส|code|\bid\b|จำนวน|count|ยอด|total|%|ค่าคอม|commission|amount|เบอร์|phone|อีเมล|email|สาขา|branch|ตำแหน่ง|position|title|ทีม|team|role|บทบาท|ประเภท|\btype\b|编号|数量|金额)/i;

const norm = (v: unknown) => (v == null ? "" : String(v).trim());
/** เดาชนิดคอลัมน์ · ต้องผ่านทั้งหัวคอลัมน์และค่า ≥ 80% ของค่าที่ไม่ว่าง (ดูไม่เกิน 300 ค่า) */
export function detectHint(label: string, values: unknown[]): SheetHint | undefined {
  const head = norm(label);
  if (!head) return undefined;
  const vals: string[] = [];
  for (const v of values) { if (typeof v === "boolean") return undefined; const s = norm(v); if (s && s !== "—" && s !== "-") vals.push(s); if (vals.length >= 300) break; }
  if (!vals.length) return undefined;
  const share = (fn: (s: string) => boolean) => vals.filter(fn).length / vals.length;
  if (BILL_HEAD_RE.test(head) && !BILL_HEAD_EXCL.test(head) && share((s) => BILL_VAL_RE.test(s)) >= 0.8) return "bill";
  if (PERSON_HEAD_RE.test(head) && !PERSON_HEAD_EXCL.test(head) && share((s) => s.length <= 80 && !/^[-+\d.,\s฿%]+$/.test(s) && !s.includes("@")) >= 0.8) return "person";
  return undefined;
}

// ── วันที่/เวลาจากข้อความที่หน้าเว็บจัดรูปแล้ว (2026-12-09 · 2026-12-09 13:45 · 9/12/2569 13:45:10 · 9/12/2026) → เลขลำดับแบบ Excel ──
const EPOCH = Date.UTC(1899, 11, 30);
export function parseLooseDateTime(s: string): { v: number; time: boolean } | null {
  const t = s.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(t);
  let y: number, mo: number, d: number, h = 0, mi = 0, se = 0, time = false;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; if (m[4] != null) { h = +m[4]; mi = +m[5]; se = +(m[6] ?? 0); time = true; } }
  else {
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(t);
    if (!m) return null;
    d = +m[1]; mo = +m[2]; y = +m[3]; if (y > 2400) y -= 543;
    if (m[4] != null) { h = +m[4]; mi = +m[5]; se = +(m[6] ?? 0); time = true; }
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || se > 59) return null;
  const ms = Date.UTC(y, mo - 1, d, h, mi, se);
  return Number.isFinite(ms) ? { v: (ms - EPOCH) / 86_400_000, time } : null;
}
