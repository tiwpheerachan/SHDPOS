// สิทธิ์ฟีเจอร์ คืน/เปลี่ยนสินค้า (0156/0157) — ทดสอบด้วย authz สังเคราะห์ (ไม่สร้างพนักงาน · ไม่สวมสิทธิ์ใคร · ไม่แตะฐานข้อมูล)
//   npx tsx --tsconfig tsconfig.json scripts/test-return-perms.ts
import assert from "node:assert/strict";
import { hasPerm } from "../src/lib/sso/guard";
import { PERMISSION_KEYS } from "../src/lib/permissions";
import type { AppAuthz } from "../src/lib/sso/types";

const A = (role: string, overrides: Record<string, string> = {}): AppAuthz => ({ allowed: true, isSuperadmin: false, employee_id: "00000000-0000-4000-8000-000000000001", role, data_scope: "branch", branch_ids: [], brand_ids: [], max_discount_percent: 0, permission_overrides: overrides });
const E = "synthetic@example.invalid";
for (const k of ["return.view", "return.policy_manage", "return.paperwork"]) assert.ok((PERMISSION_KEYS as readonly string[]).includes(k), `key ${k}`);
// พนักงานขาย: ขอคืนได้ (ตามบทบาท) แต่ไม่เห็นรายงาน ไม่ตั้งนโยบาย ไม่ทำเอกสาร
assert.equal(hasPerm(E, A("staff"), "return.view"), false);
assert.equal(hasPerm(E, A("staff"), "return.policy_manage"), false);
assert.equal(hasPerm(E, A("staff"), "return.paperwork"), false);
// หัวหน้า/ผู้จัดการ: เห็นรายงาน + ทำเอกสาร · นโยบาย = ต้องติ๊กรายคน
for (const r of ["supervisor", "manager"]) {
  assert.equal(hasPerm(E, A(r), "return.view"), true, `${r} view`);
  assert.equal(hasPerm(E, A(r), "return.paperwork"), true, `${r} paperwork`);
  assert.equal(hasPerm(E, A(r), "return.policy_manage"), false, `${r} policy default off`);
}
// ติ๊กรายคน: allow/deny ชนะบทบาท
assert.equal(hasPerm(E, A("staff", { "return.policy_manage": "allow" }), "return.policy_manage"), true);
assert.equal(hasPerm(E, A("manager", { "return.paperwork": "deny" }), "return.paperwork"), false);
assert.equal(hasPerm(E, A("manager", { "return.view": "approval" }), "return.view"), false);
// ไม่ได้รับอนุญาตเข้าแอป = ไม่มีสิทธิ์ใด ๆ
assert.equal(hasPerm(E, { ...A("manager"), allowed: false }, "return.view"), false);
console.log("PASS return permissions (synthetic authz): keys · role defaults · per-person overrides · disallowed");
