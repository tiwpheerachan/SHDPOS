// แม่แบบใบเสร็จ: จำนวนเงินเป็นตัวหนังสือ · ตรวจเลขผู้เสียภาษี · ทำความสะอาด/รวมชั้นแม่แบบ
import assert from "node:assert/strict";
import { bahtText, taxIdValid, sanitizeReceipt, mergeReceipt, DEFAULT_RECEIPT } from "../src/lib/receipt-template";
let n = 0;
const cases: [number, string][] = [
  [0, "ศูนย์บาทถ้วน"], [1, "หนึ่งบาทถ้วน"], [11, "สิบเอ็ดบาทถ้วน"], [21, "ยี่สิบเอ็ดบาทถ้วน"], [101, "หนึ่งร้อยเอ็ดบาทถ้วน"],
  [1250, "หนึ่งพันสองร้อยห้าสิบบาทถ้วน"], [5990.5, "ห้าพันเก้าร้อยเก้าสิบบาทห้าสิบสตางค์"], [0.25, "ยี่สิบห้าสตางค์"],
  [1_000_001, "หนึ่งล้านเอ็ดบาทถ้วน"], [21_000_000, "ยี่สิบเอ็ดล้านบาทถ้วน"], [12_345_678.9, "สิบสองล้านสามแสนสี่หมื่นห้าพันหกร้อยเจ็ดสิบแปดบาทเก้าสิบสตางค์"],
];
for (const [v, want] of cases) assert.equal(bahtText(v), want, String(v));
n++;
assert.equal(taxIdValid("0105563022918"), true); assert.equal(taxIdValid("0105563022919"), false); assert.equal(taxIdValid("123"), false); n++;
const s = sanitizeReceipt({ show_logo: false, tax_id: "0-1055-63022-91-8", title: "x".repeat(200), footer_lines: ["a", "", 5, " b "], logo_url: "javascript:alert(1)", bogus: 1, logo_size: "xl" });
assert.equal(s.show_logo, false); assert.equal(s.tax_id, "0105563022918"); assert.equal(s.title?.length, 80); assert.deepEqual(s.footer_lines, ["a", "b"]);
assert.equal("logo_url" in s, false, "ตัด URL อันตราย"); assert.equal("bogus" in s, false); assert.equal("logo_size" in s, false); n++;
const m = mergeReceipt({ company_name: "บริษัท ก", tax_id: "0105563022918", footer_lines: ["กลาง"] }, { company_name: "", footer_lines: ["แบรนด์"], show_qr: false });
assert.equal(m.company_name, "บริษัท ก", "ช่องบริษัทว่างในแบรนด์ = ใช้ของกลาง"); assert.deepEqual(m.footer_lines, ["แบรนด์"]); assert.equal(m.show_qr, false); assert.equal(m.title, DEFAULT_RECEIPT.title); n++;
console.log(`PASS: ${n} receipt-template checks (baht text incl. เอ็ด/ยี่สิบ/ล้าน/สตางค์, tax id checksum, sanitize, layered merge)`);

// สลิป ESC/POS ตามแม่แบบ: ช่องที่ปิดต้องไม่ออก · เงื่อนไข/ตัวหนังสือ/ชื่อเอกสารต้องออก
import { buildReceipt } from "../src/lib/printing/receipt";
const order = { order_no: "T-1", created_at: "2026-12-15T07:00:00Z", customer_name: "ลูกค้า ก", subtotal: 1000, discount_total: 0, vat_amount: 65.42, grand_total: 1000, paid_total: 1000, change_amount: 0, is_offline_origin: false,
  items: [{ id: "1", name: "สินค้า", qty: 1, unit_price: 1000, line_total: 1000, sku: "SKU-1", serials: ["SN-ABC"], discount_amount: 0, is_gift: false }],
  payments: [{ method: "credit_card", amount: 1000, card_last4: "4821", approval_code: "999" }] } as never;
const tpl = mergeReceipt({ company_name: "บริษัท ทดสอบ", tax_id: "0105563022918" }, { show_serials: false, show_payment_detail: false, show_amount_words: true, footer_title: "เงื่อนไขรับประกัน", footer_lines: ["ข้อ 1"], title: "ใบเสร็จ DREAME" });
const txt = (b: ReturnType<typeof buildReceipt>) => b.ops.map((o) => (o.t === "line" ? o.s : o.t === "row" ? `${o.l} ${o.r}` : "")).join("\n");
const out = txt(buildReceipt({ order, company: { name_th: "เดิม", tax_id: "0" }, template: tpl }));
for (const want of ["บริษัท ทดสอบ", "0105563022918", "ใบเสร็จ DREAME", "หนึ่งพันบาทถ้วน", "เงื่อนไขรับประกัน", "ข้อ 1"]) assert.ok(out.includes(want), `ต้องมี ${want}`);
for (const no of ["SN-ABC", "4821", "999"]) assert.ok(!out.includes(no), `ต้องไม่มี ${no}`);
const legacy = txt(buildReceipt({ order, company: { name_th: "เดิม", tax_id: "0" } }));
assert.ok(legacy.includes("SN: SN-ABC") && legacy.includes("ABB TAX INVOICE"), "ไม่มีแม่แบบ = หน้าตาเดิม");
console.log("PASS: ESC/POS slip follows template (hidden fields omitted, words/footer/title printed, legacy unchanged)");
