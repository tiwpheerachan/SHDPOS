// npx tsx scripts/test-serial-journey.ts — กฎวิเคราะห์เส้นทาง SN
import { activeSale, serialFindings, tidyEvents, type JEvent, type JSerial } from "../src/lib/serial-journey";
let bad = 0;
const t = (n: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? "PASS" : "FAIL", n, ok ? "" : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
const e = (day: number, kind: JEvent["kind"], x: Partial<JEvent> = {}): JEvent => ({ at: `2026-12-${String(day).padStart(2, "0")}T03:00:00.000Z`, kind, branch_id: "a", ref: null, ...x });
const s = (status: string, x: Partial<JSerial> = {}): JSerial => ({ status, received_at: null, sold_at: null, age_days: 5, warranty_start: null, warranty_end: null, ...x });
const now = Date.parse("2026-12-22T03:00:00Z"), F = (a: JSerial, ev: JEvent[]) => serialFindings(a, ev, now).map((f) => f.code);
{ const r = tidyEvents([e(3, "sync", { status: "in_stock" }), e(1, "sync", { status: "in_stock" }), e(2, "sync", { status: "in_stock" }), e(4, "sync", { status: "sold" })]); t("ยุบยืนยันซ้ำ แยกเมื่อสถานะเปลี่ยน", r.map((x) => [x.status, x.count ?? 1]), [["in_stock", 3], ["sold", 1]]); t("จำเวลาแรก-ล่าสุด", [r[0].at.slice(8, 10), r[0].until?.slice(8, 10)], ["01", "03"]); }
t("ไม่ยุบข้ามเหตุการณ์อื่น", tidyEvents([e(1, "sync", { status: "in_stock" }), e(2, "out"), e(3, "sync", { status: "in_stock" })]).length, 3);
t("ปกติ แต่ไม่มีใบรับ", F(s("in_stock"), [e(1, "sync")]), ["clean", "no_receipt_doc"]);
t("รับจากใบโอน = ปกติ", F(s("in_stock"), [e(1, "in", { ref: "TF-1" })]), ["clean"]);
t("ขายแล้ว ประกันเหลือ", F(s("sold", { warranty_end: "2027-12-03" }), [e(3, "sale", { ref: "B1", status: "completed" })]), ["warranty_active", "clean"]);
t("ขายแล้วไม่มีบิล", F(s("sold"), [e(1, "sync")]), ["sold_no_bill"]);
t("ยกเลิกบิลแล้ว รอ JST", F(s("sold"), [e(1, "sale", { ref: "B1", status: "voided" }), e(2, "void", { ref: "R1", status: "completed", jst_state: "pending" })]), ["void_pending"]);
t("ยกเลิกบิลแล้วแต่ยังขึ้นว่าขาย", F(s("sold"), [e(1, "sale", { ref: "B1", status: "voided" })]), ["void_still_sold"]);
t("ในคลังแต่มีบิล", F(s("in_stock"), [e(1, "in", { ref: "TF-1" }), e(2, "sale", { ref: "B1", status: "completed" })])[0], "stock_but_billed");
t("ใบโอนปิดแล้วแต่ไม่ถูกรับ", F(s("transferred"), [e(1, "out", { ref: "TF-1", transfer_status: "completed" })]), ["lost_in_transfer"]);
t("ระหว่างทาง 1 วัน = ปกติ", F(s("transferred"), [e(21, "out", { ref: "TF-1", transfer_status: "in_transit" })]), ["clean", "in_transit"]);
t("ระหว่างทาง 10 วัน = เตือน", serialFindings(s("transferred"), [e(12, "out", { ref: "TF-1", transfer_status: "in_transit" })], now)[0], { code: "in_transit", tone: "warn", ref: "TF-1", days: 10 });
t("นับไม่พบ", F(s("in_stock"), [e(1, "in", { ref: "TF-1" }), e(2, "count", { found: "missing", status: "approved" })]), ["count_missing"]);
t("ใบนับที่ยกเลิกไม่นับ", F(s("in_stock"), [e(1, "in", { ref: "TF-1" }), e(2, "count", { found: "missing", status: "cancelled" })]), ["clean"]);
t("คืนรออนุมัติ = บิลยังมีผล", activeSale([e(1, "sale", { ref: "B1", status: "completed" }), e(2, "return", { status: "pending_approval" })])?.ref, "B1");
t("คืนบิลเก่า แล้วขายใหม่", activeSale([e(1, "sale", { ref: "B1", status: "partially_refunded" }), e(2, "return", { status: "completed" }), e(3, "sale", { ref: "B2", status: "completed" })])?.ref, "B2");
t("ค้างนาน", F(s("in_stock", { age_days: 120 }), [e(1, "in", { ref: "TF-1" })]), ["aging"]);
console.log(bad ? `✗ ${bad} FAIL` : "✓ all pass"); process.exit(bad ? 1 : 0);
