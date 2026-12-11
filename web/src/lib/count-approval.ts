// =====================================================================
// ใครอนุมัติผลนับได้ (0164) — ใช้ร่วม /api/admin/count-review · /api/share/count (หน้าแชร์รายวัน) · ทดสอบใน scripts/test-count-approval.ts
//   ต้องครบทุกข้อ: ล็อกอิน + ผูกพนักงาน · มีสิทธิ์ inventory.count_approve · สาขาของรอบอยู่ในขอบเขต (branches=null = ทุกสาขา)
//   · ไม่ใช่ผู้นับรายการในรอบนั้น (ฐานข้อมูลตรวจซ้ำใน pos_count_approve: approver_must_differ_from_counter) · รอบอยู่สถานะรอตรวจทาน
// =====================================================================
export type ApproverCtx = { signedIn: boolean; employeeId: string | null; canApprove: boolean; branches: string[] | null };
export type ApprovalGate = { ok: true } | { ok: false; code: "sign_in" | "no_employee" | "no_permission" | "out_of_scope" | "is_counter" | "not_in_review"; message: [string, string, string] };

export function approvalGate(c: ApproverCtx, s: { branch_id: string; status: string; counters: (string | null)[] }): ApprovalGate {
  if (!c.signedIn) return { ok: false, code: "sign_in", message: ["เข้าสู่ระบบก่อนจึงจะอนุมัติได้", "Sign in to approve", "请先登录再审批"] };
  if (!c.employeeId) return { ok: false, code: "no_employee", message: ["บัญชีนี้ยังไม่ผูกกับพนักงาน", "This account isn't linked to an employee", "此账号未关联员工"] };
  if (!c.canApprove) return { ok: false, code: "no_permission", message: ["ไม่มีสิทธิ์อนุมัติผลนับสต๊อก", "No permission to approve stock counts", "无盘点审批权限"] };
  if (c.branches !== null && !c.branches.includes(s.branch_id)) return { ok: false, code: "out_of_scope", message: ["สาขานี้อยู่นอกขอบเขตของคุณ", "This branch is outside your scope", "该门店不在您的范围内"] };
  if (s.counters.some((x) => x && x === c.employeeId)) return { ok: false, code: "is_counter", message: ["ผู้นับอนุมัติผลนับของตัวเองไม่ได้", "Counters can't approve their own count", "盘点人不能审批自己的盘点"] };
  if (s.status !== "review") return { ok: false, code: "not_in_review", message: ["รอบนี้ไม่ได้อยู่ระหว่างรอตรวจทาน", "This count isn't awaiting review", "该盘点不在待审核状态"] };
  return { ok: true };
}
