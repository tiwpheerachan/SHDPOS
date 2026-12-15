// =====================================================================
// แม่แบบใบเสร็จรายแบรนด์ (0171) — ใช้ทั้งหน้าจอ (ตัวอย่าง/ใบเสร็จบนจอ) และสลิปเครื่องพิมพ์ (ESC/POS)
//   ลำดับการเลือก: แม่แบบของแบรนด์ (ของสาขา) → แม่แบบกลาง (ไม่ผูกแบรนด์) → ค่าเริ่มต้นในโค้ด
//   แม่แบบกลางเก็บข้อมูลบริษัท (ชื่อ เลขผู้เสียภาษี ที่อยู่ โทร) — แบรนด์ override ได้เฉพาะช่องที่กรอก
// =====================================================================

/** การจัดหน้า (แท็บ "ออกแบบ") — สลิป (จอ/พิมพ์) และใบเสร็จออนไลน์ A4 แยกกัน */
export type ReceiptDesign = {
  slip_logos: "brand" | "company" | "both";   // โลโก้บนหัวสลิป
  slip_logo_w: number;                        // ความกว้างโลโก้แบรนด์ (% ของกระดาษ)
  slip_company_logo_w: number;                // ความกว้างโลโก้บริษัท (%)
  slip_align: "center" | "left";              // จัดหัวสลิป
  slip_font: number;                          // ตัวอักษรเนื้อหา (px บนจอ)
  slip_name_size: number;                     // ชื่อบริษัท (px)
  slip_total_size: number;                    // ยอดสุทธิ (px)
  slip_spacing: "tight" | "normal" | "loose"; // ระยะบรรทัด
  slip_divider: "dashed" | "dotted" | "solid" | "none";
  doc_logos: "brand" | "company" | "both";    // โลโก้บนใบเสร็จออนไลน์ A4
  doc_layout: "split" | "center";             // หัวเอกสาร: แยกซ้าย-ขวา / จัดกลาง
  doc_brand_logo_h: number;                   // ความสูงโลโก้แบรนด์ (px บน A4)
  doc_company_logo_h: number;                 // ความสูงโลโก้บริษัท (px)
  doc_accent: string;                         // สีเส้นหัว + หัวตาราง
  doc_font: number;                           // ตัวอักษรเนื้อหา A4 (px)
  doc_name_size: number;                      // ชื่อบริษัทบน A4 (px)
};
export const DEFAULT_DESIGN: ReceiptDesign = {
  slip_logos: "brand", slip_logo_w: 45, slip_company_logo_w: 35, slip_align: "center", slip_font: 12, slip_name_size: 13, slip_total_size: 16, slip_spacing: "normal", slip_divider: "dashed",
  doc_logos: "both", doc_layout: "split", doc_brand_logo_h: 56, doc_company_logo_h: 46, doc_accent: "#111827", doc_font: 11.5, doc_name_size: 15,
};
const DESIGN_RANGE: Partial<Record<keyof ReceiptDesign, [number, number]>> = {
  slip_logo_w: [15, 100], slip_company_logo_w: [10, 90], slip_font: [10, 15], slip_name_size: [11, 22], slip_total_size: [13, 28],
  doc_brand_logo_h: [24, 120], doc_company_logo_h: [20, 100], doc_font: [9.5, 14], doc_name_size: [12, 24],
};
const DESIGN_ENUM: Partial<Record<keyof ReceiptDesign, string[]>> = {
  slip_logos: ["brand", "company", "both"], doc_logos: ["brand", "company", "both"], slip_align: ["center", "left"], doc_layout: ["split", "center"],
  slip_spacing: ["tight", "normal", "loose"], slip_divider: ["dashed", "dotted", "solid", "none"],
};
/** ทำความสะอาดค่าการจัดหน้า — ตัวเลขถูกบีบให้อยู่ในช่วง · ค่าตัวเลือกต้องรู้จัก · สีต้องเป็น #rrggbb */
export function sanitizeDesign(raw: unknown): Partial<ReceiptDesign> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, [lo, hi]] of Object.entries(DESIGN_RANGE) as [string, [number, number]][]) {
    const v = Number(r[k]); if (r[k] !== undefined && r[k] !== null && Number.isFinite(v)) out[k] = Math.round(Math.min(hi, Math.max(lo, v)) * 2) / 2;
  }
  for (const [k, ok] of Object.entries(DESIGN_ENUM) as [string, string[]][]) if (typeof r[k] === "string" && ok.includes(r[k] as string)) out[k] = r[k];
  if (typeof r.doc_accent === "string" && /^#[0-9a-f]{6}$/i.test(r.doc_accent)) out.doc_accent = r.doc_accent.toLowerCase();
  return out as Partial<ReceiptDesign>;
}

export type ReceiptTemplate = {
  // หัว
  show_logo: boolean;
  logo_url: string | null;          // ว่าง = ใช้โลโก้ของแบรนด์
  logo_size: "s" | "m" | "l";
  company_key: string;             // บริษัทผู้ออกเอกสาร (lib/companies) — ว่าง = กรอกเอง
  company_name: string;
  company_name_en: string;
  tax_id: string;
  company_address: string;
  company_phone: string;
  show_branch_name: boolean;
  show_branch_address: boolean;
  show_branch_phone: boolean;
  header_lines: string[];           // ข้อความเพิ่มใต้หัว เช่น เบอร์ร้าน/Line OA
  title: string;                    // ชื่อเอกสาร
  // เนื้อหา
  show_cashier: boolean;
  show_salesperson: boolean;
  show_customer: boolean;
  show_sku: boolean;
  show_unit_price: boolean;
  show_serials: boolean;
  show_line_discount: boolean;
  show_vat_breakdown: boolean;
  show_amount_words: boolean;       // ยอดชำระเป็นตัวหนังสือ (บาทถ้วน)
  show_payment_detail: boolean;     // เลขท้ายบัตร / เลขอนุมัติ / งวดผ่อน
  show_points: boolean;
  // ท้าย
  footer_title: string;             // หัวข้อเงื่อนไข เช่น "เงื่อนไขการรับประกันสินค้า"
  footer_lines: string[];           // เงื่อนไข/หมายเหตุทีละบรรทัด
  thank_you: string;
  show_qr: boolean;                 // QR ลิงก์ใบเสร็จออนไลน์/ขอใบกำกับเต็มรูป
  qr_caption: string;
  font_scale: "s" | "m";
  design: ReceiptDesign;
};

export const DEFAULT_RECEIPT: ReceiptTemplate = {
  show_logo: true, logo_url: null, logo_size: "m",
  company_key: "", company_name: "บริษัท เอส เอช ดี เทคโนโลยี จำกัด", company_name_en: "", tax_id: "", company_address: "", company_phone: "",
  show_branch_name: true, show_branch_address: false, show_branch_phone: true, header_lines: [],
  title: "ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ",
  show_cashier: true, show_salesperson: true, show_customer: true, show_sku: true, show_unit_price: true, show_serials: true,
  show_line_discount: true, show_vat_breakdown: true, show_amount_words: false, show_payment_detail: true, show_points: true,
  footer_title: "", footer_lines: ["กรุณาเก็บใบเสร็จไว้เป็นหลักฐานการรับประกัน"], thank_you: "ขอบคุณที่ใช้บริการ",
  show_qr: true, qr_caption: "สแกนดูใบเสร็จออนไลน์ · ขอใบกำกับภาษีเต็มรูป", font_scale: "m",
  design: DEFAULT_DESIGN,
};

const BOOL_KEYS = Object.keys(DEFAULT_RECEIPT).filter((k) => typeof DEFAULT_RECEIPT[k as keyof ReceiptTemplate] === "boolean") as (keyof ReceiptTemplate)[];
const TEXT_LIMIT: Partial<Record<keyof ReceiptTemplate, number>> = { company_key: 20, company_name: 120, company_name_en: 120, tax_id: 30, company_address: 240, company_phone: 60, title: 80, footer_title: 80, thank_you: 120, qr_caption: 120, logo_url: 1000 };

/** ทำความสะอาดค่าที่รับมา (จาก UI/ฐานข้อมูล) — เก็บเฉพาะคีย์ที่รู้จัก ตัดความยาว · คืนเฉพาะคีย์ที่ส่งมา (partial) */
export function sanitizeReceipt(raw: unknown): Partial<ReceiptTemplate> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Partial<ReceiptTemplate> = {};
  for (const k of BOOL_KEYS) if (typeof r[k] === "boolean") (out as Record<string, unknown>)[k] = r[k];
  for (const [k, n] of Object.entries(TEXT_LIMIT) as [keyof ReceiptTemplate, number][]) {
    if (typeof r[k] === "string") (out as Record<string, unknown>)[k] = (r[k] as string).trim().slice(0, n);
    else if (r[k] === null && k === "logo_url") out.logo_url = null;
  }
  if (typeof out.tax_id === "string") out.tax_id = out.tax_id.replace(/\D/g, "").slice(0, 13);
  if (typeof out.company_key === "string" && !/^[a-z0-9_-]*$/.test(out.company_key)) delete out.company_key;
  if (r.logo_size === "s" || r.logo_size === "m" || r.logo_size === "l") out.logo_size = r.logo_size;
  if (r.font_scale === "s" || r.font_scale === "m") out.font_scale = r.font_scale;
  for (const k of ["header_lines", "footer_lines"] as const) {
    if (Array.isArray(r[k])) out[k] = (r[k] as unknown[]).filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, 12);
  }
  if (typeof out.logo_url === "string" && out.logo_url && !/^(https:\/\/|\/)/.test(out.logo_url)) delete out.logo_url;
  if (r.design && typeof r.design === "object") { const d = sanitizeDesign(r.design); if (Object.keys(d).length) (out as Record<string, unknown>).design = d; }
  return out;
}

/** รวมชั้น: ค่าเริ่มต้น ← แม่แบบกลาง ← แม่แบบแบรนด์ (ข้อความว่างในแบรนด์ = ใช้ของกลาง) */
export function mergeReceipt(base: Partial<ReceiptTemplate> | null | undefined, brand: Partial<ReceiptTemplate> | null | undefined): ReceiptTemplate {
  const out: ReceiptTemplate = { ...DEFAULT_RECEIPT, ...(base ?? {}), design: { ...DEFAULT_DESIGN, ...(base?.design ?? {}) } };
  for (const [k, v] of Object.entries(brand ?? {}) as [keyof ReceiptTemplate, unknown][]) {
    if (v === undefined) continue;
    if (k === "design") { out.design = { ...out.design, ...(v as Partial<ReceiptDesign>) }; continue; }
    if (typeof v === "string" && v === "" && ["company_name", "company_name_en", "tax_id", "company_address", "company_phone"].includes(k)) continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** เลขประจำตัวผู้เสียภาษี 13 หลัก + หลักตรวจสอบ */
export function taxIdValid(t: string): boolean {
  if (!/^\d{13}$/.test(t)) return false;
  let s = 0;
  for (let i = 0; i < 12; i++) s += Number(t[i]) * (13 - i);
  return (11 - (s % 11)) % 10 === Number(t[12]);
}

// ── จำนวนเงินเป็นตัวหนังสือภาษาไทย (บาท/สตางค์) ──
const DIGIT = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const UNIT = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
function readGroup(n: number, higher = false): string {
  // n < 1,000,000
  const s = String(n);
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]), pos = s.length - i - 1;
    if (!d) continue;
    if (pos === 1 && d === 1) out += "สิบ";
    else if (pos === 1 && d === 2) out += "ยี่สิบ";
    else if (pos === 0 && d === 1 && (s.length > 1 || higher)) out += "เอ็ด";
    else out += DIGIT[d] + UNIT[pos];
  }
  return out;
}
function readNumber(n: number): string {
  if (n === 0) return "ศูนย์";
  let out = "", millions = Math.floor(n / 1_000_000), rest = n % 1_000_000;
  if (millions) out += readNumber(millions) + "ล้าน";
  if (rest) out += readGroup(rest, millions > 0);
  return out;
}
export function bahtText(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  const neg = amount < 0;
  const satangTotal = Math.round(Math.abs(amount) * 100);
  const baht = Math.floor(satangTotal / 100), satang = satangTotal % 100;
  let out = "";
  if (baht) out += readNumber(baht) + "บาท";
  if (satang) out += readNumber(satang) + "สตางค์";
  else out += baht ? "ถ้วน" : "ศูนย์บาทถ้วน";
  return (neg ? "ลบ" : "") + out;
}
