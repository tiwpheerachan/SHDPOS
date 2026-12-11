// ทดสอบกติกาคำขอใบกำกับภาษี — รัน: npx tsx --tsconfig tsconfig.json scripts/test-tax-request.ts
//   วันทำการ (ส-อา + วันหยุด) · กติกา 7 วัน · เลขผู้เสียภาษี · รหัสไปรษณีย์ · วันที่ dd/mm/yyyy
import assert from "node:assert/strict";
import {
  addBusinessDays, businessDaysBetween, deadlineState, deliveryDue, requestDeadline, slaState, taxIdValid,
  postcodeMatchesProvince, parseDmy, fmtDmy, validateForm, type TaxBuyerForm,
} from "../src/lib/tax-request";

const HOL = ["2026-12-05", "2026-12-07", "2026-12-10", "2026-12-31", "2027-01-01", "2026-04-13", "2026-04-14", "2026-04-15"];
let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log("✓", name); };

t("15 วันทำการ ข้ามเสาร์-อาทิตย์ + วันหยุด (ตรงกับ SQL 2026-12-24)", () => assert.equal(addBusinessDays("2026-12-01", 15, HOL), "2026-12-24"));
t("ศุกร์ก่อนสงกรานต์ +1 วันทำการ = พฤหัส 16 เม.ย.", () => assert.equal(addBusinessDays("2026-04-10", 1, HOL), "2026-04-16"));
t("ไม่มีวันหยุด: 15 วันทำการ = 3 สัปดาห์พอดี", () => assert.equal(addBusinessDays("2026-06-08", 15, []), "2026-06-29"));
t("สั่งวันเสาร์ → นับวันทำการแรกเป็นจันทร์", () => assert.equal(addBusinessDays("2026-06-06", 1, []), "2026-06-08"));
t("ข้ามปีใหม่ (31 ธ.ค. + 1 ม.ค. เป็นวันหยุด)", () => assert.equal(addBusinessDays("2026-12-30", 1, HOL), "2027-01-04"));
t("deliveryDue = addBusinessDays(…, 15)", () => assert.equal(deliveryDue("2026-12-01", HOL), "2026-12-24"));
t("businessDaysBetween นับถูก", () => { assert.equal(businessDaysBetween("2026-12-01", "2026-12-24", HOL), 15); assert.equal(businessDaysBetween("2026-12-24", "2026-12-01", HOL), -15); });

t("7 วันรวมวันสั่งซื้อ: สั่ง 1 ธ.ค. → ขอได้ถึง 7 ธ.ค.", () => assert.equal(requestDeadline("2026-12-01"), "2026-12-07"));
t("7 วันนับรวมเสาร์-อาทิตย์ (ข้ามเดือน)", () => assert.equal(requestDeadline("2026-11-28"), "2026-12-04"));
t("วันที่ 1 → ok", () => assert.equal(deadlineState("2026-12-01", "2026-12-01").state, "ok"));
t("วันที่ 6 → near (2 วันสุดท้าย)", () => { const s = deadlineState("2026-12-01", "2026-12-06"); assert.equal(s.state, "near"); assert.equal(s.dayNo, 6); });
t("วันที่ 7 → last", () => assert.equal(deadlineState("2026-12-01", "2026-12-07").state, "last"));
t("วันที่ 8 → late", () => { const s = deadlineState("2026-12-01", "2026-12-08"); assert.equal(s.state, "late"); assert.equal(s.daysLeft, -1); });

t("SLA: ยังไม่ครบ / ใกล้ครบ / เกิน / ออกแล้ว / ยกเลิก", () => {
  assert.equal(slaState("pending", "2026-12-24", "2026-12-02", HOL), "ontime");
  assert.equal(slaState("in_progress", "2026-12-24", "2026-12-21", HOL), "near");
  assert.equal(slaState("pending", "2026-12-24", "2026-12-25", HOL), "overdue");
  assert.equal(slaState("issued", "2026-12-24", "2026-12-30", HOL, "2026-12-20"), "done");
  assert.equal(slaState("issued", "2026-12-24", "2026-12-30", HOL, "2026-12-28"), "overdue");
  assert.equal(slaState("cancelled", "2026-12-24", "2026-12-30", HOL), "cancelled");
});

t("เลขผู้เสียภาษี checksum", () => {
  assert.ok(taxIdValid("0105536092641"));
  assert.ok(taxIdValid("1-1017-00207-03-0"));
  assert.ok(!taxIdValid("0105536092640"));
  assert.ok(!taxIdValid("123"));
});
t("รหัสไปรษณีย์ ↔ จังหวัด", () => {
  assert.equal(postcodeMatchesProvince("10500", "กรุงเทพมหานคร"), true);
  assert.equal(postcodeMatchesProvince("10270", "สมุทรปราการ"), true);
  assert.equal(postcodeMatchesProvince("50000", "จังหวัดเชียงใหม่"), true);
  assert.equal(postcodeMatchesProvince("50000", "ภูเก็ต"), false);
  assert.equal(postcodeMatchesProvince("5000", "ภูเก็ต"), null);
});
t("วันที่ dd/mm/yyyy ค.ศ.", () => {
  assert.equal(parseDmy("03/12/2026"), "2026-12-03");
  assert.equal(parseDmy("3/1/2027"), "2027-01-03");
  assert.equal(parseDmy("31/02/2026"), null);
  assert.equal(parseDmy("03/12/2569"), null); // พ.ศ. ไม่รับ
  assert.equal(fmtDmy("2026-12-03"), "03/12/2026");
});
t("ฟอร์ม: เกินกำหนดต้องมีเหตุผล (warn) / บล็อก (block) / แก้คำขอเดิมไม่บังคับ", () => {
  const f: TaxBuyerForm = { buyer_type: "company", name: "บริษัท ก จำกัด", tax_id: "0105536092641", head_office: true, branch_no: "", address_line: "1", subdistrict: "", district: "บางรัก", province: "กรุงเทพมหานคร", postcode: "10500", email: "a@b.co", phone: "", note: "", order_date: "2026-12-01", store_name: "", platform: "หน้าร้าน", late_reason: "" };
  assert.deepEqual(Object.keys(validateForm(f, { today: "2026-12-05", late: false, lateMode: "warn" })), []);
  assert.deepEqual(Object.keys(validateForm(f, { today: "2026-12-10", late: true, lateMode: "warn" })), ["late_reason"]);
  assert.deepEqual(Object.keys(validateForm(f, { today: "2026-12-10", late: true, lateMode: "block" })), ["late"]);
  assert.deepEqual(Object.keys(validateForm(f, { today: "2026-12-10", late: true, lateMode: "block", correcting: true })), []);
  assert.ok("tax_id" in validateForm({ ...f, tax_id: "0105536092640" }, { today: "2026-12-05", late: false, lateMode: "warn" }));
  assert.ok("email" in validateForm({ ...f, email: "x" }, { today: "2026-12-05", late: false, lateMode: "warn" }));
});
console.log(`\nผ่าน ${n} ชุดทดสอบ`);
