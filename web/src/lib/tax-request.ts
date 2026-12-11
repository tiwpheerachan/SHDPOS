// =====================================================================
// คำขอใบกำกับภาษี — กติกา/ตัวคำนวณที่ใช้ร่วม (หน้าร้าน + หลังบ้าน + สคริปต์ทดสอบ)
//   • ลูกค้าต้องขอภายใน 7 วันนับวันสั่งซื้อเป็นวันแรก (รวม ส-อา) → เส้นตายขอ = วันสั่งซื้อ + 6 วัน
//   • เอกสารจัดส่งภายใน 15 วันทำการหลังวันสั่งซื้อ (ไม่นับ ส-อา และวันหยุดนักขัตฤกษ์ใน pos_holidays)
//   ตัวจริงที่บันทึกคิดซ้ำฝั่งฐานข้อมูล (pos_taxinv_upsert · 0168) — ที่นี่ใช้แสดงผล/ตรวจก่อนส่ง
// =====================================================================

export const REQUEST_DAYS = 7;
export const SLA_BUSINESS_DAYS = 15;

export type TaxReqStatus = "pending" | "in_progress" | "issued" | "cancelled" | "rejected";
export type LateMode = "warn" | "block";

/** วันที่แบบ YYYY-MM-DD (ตามปฏิทิน ไม่ขึ้นกับเขตเวลา) */
export type Ymd = string;

const pad = (n: number) => String(n).padStart(2, "0");
const toDate = (d: Ymd) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd)); };
const toYmd = (d: Date): Ymd => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

export function addDays(d: Ymd, n: number): Ymd { const x = toDate(d); x.setUTCDate(x.getUTCDate() + n); return toYmd(x); }
export function diffDays(a: Ymd, b: Ymd): number { return Math.round((toDate(a).getTime() - toDate(b).getTime()) / 86400000); }
export const isWeekend = (d: Ymd) => { const w = toDate(d).getUTCDay(); return w === 0 || w === 6; };

/** วันนี้ตามเวลาไทย */
export function todayBkk(now = new Date()): Ymd { return toYmd(new Date(now.getTime() + 7 * 3600000)); }
/** ISO timestamp → วันที่ตามเวลาไทย */
export function ymdBkk(iso: string): Ymd { return todayBkk(new Date(iso)); }

/** วันทำการที่ n หลังวันเริ่ม (ไม่นับวันเริ่ม · ข้าม ส-อา + วันหยุด) — ตรงกับ pos_taxinv_add_business_days */
export function addBusinessDays(start: Ymd, n: number, holidays: Iterable<Ymd>): Ymd {
  const hol = holidays instanceof Set ? (holidays as Set<Ymd>) : new Set(holidays);
  if (n <= 0) return start;
  let d = start, count = 0, guard = 0;
  while (count < n && guard++ < 400) { d = addDays(d, 1); if (!isWeekend(d) && !hol.has(d)) count++; }
  return d;
}
/** จำนวนวันทำการจาก a ถึง b (ไม่นับ a, นับ b) · b ก่อน a = ติดลบ */
export function businessDaysBetween(a: Ymd, b: Ymd, holidays: Iterable<Ymd>): number {
  const hol = holidays instanceof Set ? (holidays as Set<Ymd>) : new Set(holidays);
  if (a === b) return 0;
  const sign = b > a ? 1 : -1;
  let d = a, n = 0, guard = 0;
  while (d !== b && guard++ < 800) { d = addDays(d, sign); if (!isWeekend(d) && !hol.has(d)) n++; }
  return n * sign;
}

/** เส้นตายที่ลูกค้าต้องแจ้งขอ (วันสั่งซื้อ = วันแรก) */
export const requestDeadline = (orderDate: Ymd): Ymd => addDays(orderDate, REQUEST_DAYS - 1);
/** กำหนดส่งใบกำกับ (15 วันทำการหลังวันสั่งซื้อ) */
export const deliveryDue = (orderDate: Ymd, holidays: Iterable<Ymd>): Ymd => addBusinessDays(orderDate, SLA_BUSINESS_DAYS, holidays);

/** สถานะกติกา 7 วัน: ok · near (2 วันสุดท้าย) · last (วันสุดท้าย) · late (เกินแล้ว) */
export type DeadlineState = { state: "ok" | "near" | "last" | "late"; daysLeft: number; deadline: Ymd; dayNo: number };
export function deadlineState(orderDate: Ymd, today: Ymd): DeadlineState {
  const deadline = requestDeadline(orderDate);
  const daysLeft = diffDays(deadline, today);
  const dayNo = diffDays(today, orderDate) + 1;
  return { deadline, daysLeft, dayNo, state: daysLeft < 0 ? "late" : daysLeft === 0 ? "last" : daysLeft <= 1 ? "near" : "ok" };
}

/** สถานะกำหนดส่ง 15 วันทำการ (คิวหลังบ้าน) */
export type SlaState = "done" | "ontime" | "near" | "overdue" | "cancelled";
export function slaState(status: TaxReqStatus, due: Ymd | null, today: Ymd, holidays: Iterable<Ymd>, issuedDate?: Ymd | null): SlaState {
  if (status === "cancelled" || status === "rejected") return "cancelled";
  if (status === "issued") return issuedDate && due && issuedDate > due ? "overdue" : "done";
  if (!due) return "ontime";
  if (today > due) return "overdue";
  return businessDaysBetween(today, due, holidays) <= 3 ? "near" : "ontime";
}

/** เลขประจำตัวผู้เสียภาษี 13 หลัก + หลักตรวจสอบ (mod 11) */
export function taxIdValid(raw: string): boolean {
  const d = raw.replace(/\D/g, "");
  if (!/^\d{13}$/.test(d)) return false;
  let s = 0;
  for (let i = 0; i < 12; i++) s += Number(d[i]) * (13 - i);
  return (11 - (s % 11)) % 10 === Number(d[12]);
}
export const fmtTaxId = (raw: string) => { const d = raw.replace(/\D/g, "").slice(0, 13); return [d.slice(0, 1), d.slice(1, 5), d.slice(5, 10), d.slice(10, 12), d.slice(12)].filter(Boolean).join("-"); };
export const emailValid = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim()) && s.trim().length <= 200;
export const postcodeValid = (s: string) => /^[1-9]\d{4}$/.test(s.trim());

/** รหัสไปรษณีย์ 2 หลักแรก → จังหวัด (ใช้เตือนเมื่อไม่ตรง ไม่บล็อก — บางพื้นที่ใช้รหัสข้ามจังหวัด) */
export const POSTCODE_PREFIX: Record<string, string> = {
  "10": "กรุงเทพมหานคร", "11": "นนทบุรี", "12": "ปทุมธานี", "13": "พระนครศรีอยุธยา", "14": "อ่างทอง", "15": "ลพบุรี", "16": "สิงห์บุรี", "17": "ชัยนาท", "18": "สระบุรี",
  "20": "ชลบุรี", "21": "ระยอง", "22": "จันทบุรี", "23": "ตราด", "24": "ฉะเชิงเทรา", "25": "ปราจีนบุรี", "26": "นครนายก", "27": "สระแก้ว",
  "30": "นครราชสีมา", "31": "บุรีรัมย์", "32": "สุรินทร์", "33": "ศรีสะเกษ", "34": "อุบลราชธานี", "35": "ยโสธร", "36": "ชัยภูมิ", "37": "อำนาจเจริญ", "38": "บึงกาฬ", "39": "หนองบัวลำภู",
  "40": "ขอนแก่น", "41": "อุดรธานี", "42": "เลย", "43": "หนองคาย", "44": "มหาสารคาม", "45": "ร้อยเอ็ด", "46": "กาฬสินธุ์", "47": "สกลนคร", "48": "นครพนม", "49": "มุกดาหาร",
  "50": "เชียงใหม่", "51": "ลำพูน", "52": "ลำปาง", "53": "อุตรดิตถ์", "54": "แพร่", "55": "น่าน", "56": "พะเยา", "57": "เชียงราย", "58": "แม่ฮ่องสอน",
  "60": "นครสวรรค์", "61": "อุทัยธานี", "62": "กำแพงเพชร", "63": "ตาก", "64": "สุโขทัย", "65": "พิษณุโลก", "66": "พิจิตร", "67": "เพชรบูรณ์",
  "70": "ราชบุรี", "71": "กาญจนบุรี", "72": "สุพรรณบุรี", "73": "นครปฐม", "74": "สมุทรสาคร", "75": "สมุทรสงคราม", "76": "เพชรบุรี", "77": "ประจวบคีรีขันธ์",
  "80": "นครศรีธรรมราช", "81": "กระบี่", "82": "พังงา", "83": "ภูเก็ต", "84": "สุราษฎร์ธานี", "85": "ระนอง", "86": "ชุมพร",
  "90": "สงขลา", "91": "สตูล", "92": "ตรัง", "93": "พัทลุง", "94": "ปัตตานี", "95": "ยะลา", "96": "นราธิวาส",
};
export const PROVINCES_TH = [...new Set(Object.values(POSTCODE_PREFIX).concat("สมุทรปราการ"))].sort((a, b) => a.localeCompare(b, "th"));
/** จังหวัดกับรหัสไปรษณีย์ตรงกันไหม (สมุทรปราการใช้ 10xxx ร่วมกับกรุงเทพฯ) · null = ยังตรวจไม่ได้ */
export function postcodeMatchesProvince(postcode: string, province: string): boolean | null {
  if (!postcodeValid(postcode) || !province.trim()) return null;
  const p = POSTCODE_PREFIX[postcode.slice(0, 2)];
  if (!p) return null;
  const prov = province.trim().replace(/^จังหวัด|^จ\./, "");
  if (prov.includes("กรุงเทพ") || /bangkok/i.test(prov)) return p === "กรุงเทพมหานคร";
  if (prov === "สมุทรปราการ") return postcode.startsWith("10");
  return p === prov;
}
export const isBangkok = (province: string) => /กรุงเทพ|bangkok/i.test(province);

/** dd/mm/yyyy (ค.ศ.) ↔ YYYY-MM-DD */
export function fmtDmy(d: Ymd | null | undefined): string { if (!d) return ""; const [y, m, dd] = d.slice(0, 10).split("-"); return `${dd}/${m}/${y}`; }
export function parseDmy(s: string): Ymd | null {
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2200) return null; // ค.ศ. เท่านั้น (พ.ศ. 25xx ไม่รับ)
  const ymd = `${y}-${pad(mo)}-${pad(d)}`;
  return toYmd(toDate(ymd)) === ymd ? ymd : null;
}

/** ช่องทาง/แพลตฟอร์ม (ค่าเริ่ม = หน้าร้าน · ชื่อสาขา) */
export const PLATFORMS: { v: string; th: string; en: string; zh: string }[] = [
  { v: "หน้าร้าน", th: "หน้าร้าน", en: "In-store", zh: "门店" },
  { v: "Shopee", th: "Shopee", en: "Shopee", zh: "Shopee" },
  { v: "Lazada", th: "Lazada", en: "Lazada", zh: "Lazada" },
  { v: "TikTok Shop", th: "TikTok Shop", en: "TikTok Shop", zh: "TikTok Shop" },
  { v: "เว็บไซต์", th: "เว็บไซต์", en: "Website", zh: "官网" },
  { v: "LINE", th: "LINE", en: "LINE", zh: "LINE" },
  { v: "อีเวนต์", th: "อีเวนต์ / บูธ", en: "Event / booth", zh: "活动" },
  { v: "B2B", th: "B2B / องค์กร", en: "B2B", zh: "B2B" },
  { v: "อื่นๆ", th: "อื่นๆ", en: "Other", zh: "其他" },
];
export const CHANNEL_PLATFORM: Record<string, string> = { offline: "หน้าร้าน", online_shopee: "Shopee", online_lazada: "Lazada", online_tiktok: "TikTok Shop", online_website: "เว็บไซต์", event: "อีเวนต์", b2b: "B2B", other: "อื่นๆ" };

export type TaxBuyerForm = {
  buyer_type: "person" | "company"; name: string; tax_id: string; head_office: boolean; branch_no: string;
  address_line: string; subdistrict: string; district: string; province: string; postcode: string;
  email: string; phone: string; note: string; order_date: Ymd; store_name: string; platform: string; late_reason: string;
};

/** ตรวจฟอร์มก่อนส่ง — คืนรายการช่องที่ผิด (key → ข้อความ 3 ภาษา) */
export function validateForm(f: TaxBuyerForm, opts: { today: Ymd; late: boolean; lateMode: LateMode; correcting?: boolean }): Record<string, [string, string, string]> {
  const e: Record<string, [string, string, string]> = {};
  if (f.name.trim().length < 2) e.name = ["กรอกชื่อบุคคล/นิติบุคคล", "Enter the name", "请输入名称"];
  if (!/^\d{13}$/.test(f.tax_id.replace(/\D/g, ""))) e.tax_id = ["เลขผู้เสียภาษีต้องมี 13 หลัก", "Tax ID must be 13 digits", "税号须为13位"];
  else if (!taxIdValid(f.tax_id)) e.tax_id = ["เลขผู้เสียภาษีไม่ถูกต้อง (หลักตรวจสอบไม่ตรง)", "Invalid Tax ID (checksum)", "税号无效（校验位不符）"];
  if (!f.head_office && !/^\d{1,5}$/.test(f.branch_no.trim())) e.branch_no = ["ระบุเลขสาขา (ตัวเลข ไม่เกิน 5 หลัก)", "Enter branch no. (≤ 5 digits)", "请输入分支编号"];
  if (!f.address_line.trim()) e.address_line = ["กรอกที่อยู่", "Enter the address", "请输入地址"];
  if (f.district.trim().length < 2) e.district = ["กรอกอำเภอ/เขต", "Enter district", "请输入区/县"];
  if (f.province.trim().length < 2) e.province = ["เลือกจังหวัด", "Choose a province", "请选择府"];
  if (!postcodeValid(f.postcode)) e.postcode = ["รหัสไปรษณีย์ 5 หลัก", "5-digit postal code", "5位邮编"];
  if (!emailValid(f.email)) e.email = ["อีเมลไม่ถูกต้อง (ใช้ส่งใบกำกับ)", "Invalid email (used for delivery)", "邮箱无效"];
  if (f.phone.trim() && !/^[0-9+\-\s()]{9,20}$/.test(f.phone.trim())) e.phone = ["เบอร์โทรไม่ถูกต้อง", "Invalid phone", "电话无效"];
  if (!f.order_date || f.order_date > opts.today) e.order_date = ["วันสั่งซื้อต้องไม่เกินวันนี้ (วว/ดด/ปปปป ค.ศ.)", "Order date must not be in the future (dd/mm/yyyy)", "下单日期不能晚于今天"];
  if (opts.late && !opts.correcting) {
    if (opts.lateMode === "block") e.late = ["เกิน 7 วันนับจากวันสั่งซื้อ — ระบบตั้งให้ส่งคำขอไม่ได้", "Over 7 days since order — submission blocked by policy", "已超过7天 — 按政策不可提交"];
    else if (f.late_reason.trim().length < 3) e.late_reason = ["เกินกำหนด 7 วัน — ระบุเหตุผล", "Past 7 days — enter a reason", "已超期 — 请填写原因"];
  }
  return e;
}

/** ข้อความสำหรับวาง/ส่งออกให้ฝ่ายบัญชี (ตามแบบฟอร์มขอใบกำกับ) */
export function accountingText(r: {
  order_no: string; order_date: Ymd | null; store_name: string | null; platform: string | null; amount_total: number | null; amount_vat: number | null;
  buyer: { name?: string; tax_id?: string; branch_no?: string; address?: string; phone?: string | null; buyer_type?: string | null }; email: string | null; note?: string | null;
}): string {
  const b = r.buyer ?? {};
  const bno = (b.branch_no ?? "00000").padStart(5, "0");
  return [
    `เลขที่คำสั่งซื้อ/บิล: ${r.order_no}`,
    `วันที่สั่งซื้อ: ${fmtDmy(r.order_date)}`,
    `ร้านค้า: ${r.store_name ?? "-"}`,
    `แพลตฟอร์ม: ${r.platform ?? "-"}`,
    `ชื่อ${b.buyer_type === "company" ? "นิติบุคคล" : "บุคคล/นิติบุคคล"}: ${b.name ?? "-"}`,
    `เลขประจำตัวผู้เสียภาษี: ${b.tax_id ?? "-"}`,
    `สำนักงานใหญ่/สาขา: ${bno === "00000" ? "สำนักงานใหญ่" : `สาขาที่ ${bno}`}`,
    `ที่อยู่: ${b.address ?? "-"}`,
    `อีเมล: ${r.email ?? "-"}`,
    `เบอร์โทร: ${b.phone ?? "-"}`,
    `ยอดรวม: ${r.amount_total != null ? Number(r.amount_total).toFixed(2) : "-"} บาท (VAT ${r.amount_vat != null ? Number(r.amount_vat).toFixed(2) : "-"})`,
    r.note ? `หมายเหตุ: ${r.note}` : "",
  ].filter(Boolean).join("\n");
}
