// ทดสอบด่านอนุมัติผลนับ (0164) ด้วยสิทธิ์จำลอง — รัน: npx tsx scripts/test-count-approval.ts
//   ฝั่งฐานข้อมูลตรวจซ้ำ (pos_count_approve: approver_must_differ_from_counter) — ทดสอบแยกใน transaction ที่ ROLLBACK
import { approvalGate, type ApproverCtx } from "../src/lib/count-approval";
const B1 = "11111111-1111-1111-1111-111111111111", B2 = "22222222-2222-2222-2222-222222222222", ME = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", OTHER = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const sup: ApproverCtx = { signedIn: true, employeeId: ME, canApprove: true, branches: [B1] };
const cases: [string, ApproverCtx, { branch_id: string; status: string; counters: (string | null)[] }, string][] = [
  ["หัวหน้าสาขาตัวเอง ไม่ได้นับ → อนุมัติได้", sup, { branch_id: B1, status: "review", counters: [OTHER] }, "ok"],
  ["ไม่ได้ล็อกอิน (ผู้เปิดลิงก์แชร์)", { signedIn: false, employeeId: null, canApprove: false, branches: [] }, { branch_id: B1, status: "review", counters: [OTHER] }, "sign_in"],
  ["ล็อกอินแต่ไม่ผูกพนักงาน", { ...sup, employeeId: null }, { branch_id: B1, status: "review", counters: [OTHER] }, "no_employee"],
  ["ไม่มีสิทธิ์อนุมัติ", { ...sup, canApprove: false }, { branch_id: B1, status: "review", counters: [OTHER] }, "no_permission"],
  ["สาขานอกขอบเขต", sup, { branch_id: B2, status: "review", counters: [OTHER] }, "out_of_scope"],
  ["ผู้นับอนุมัติเอง", sup, { branch_id: B1, status: "review", counters: [OTHER, ME] }, "is_counter"],
  ["รอบยังนับอยู่", sup, { branch_id: B1, status: "counting", counters: [OTHER] }, "not_in_review"],
  ["รอบอนุมัติแล้ว", sup, { branch_id: B1, status: "approved", counters: [OTHER] }, "not_in_review"],
  ["ผู้ดูแลทุกสาขา (branches=null)", { ...sup, branches: null }, { branch_id: B2, status: "review", counters: [null, OTHER] }, "ok"],
];
let bad = 0;
for (const [name, c, s, want] of cases) {
  const g = approvalGate(c, s); const got = g.ok ? "ok" : g.code;
  if (got !== want) bad++;
  console.log(`${got === want ? "✓" : "✕"} ${name} → ${got}${got === want ? "" : ` (ควรเป็น ${want})`}`);
}
console.log(bad ? `✕ ไม่ผ่าน ${bad}` : `✓ ผ่านทั้งหมด ${cases.length} กรณี`);
process.exit(bad ? 1 : 0);
