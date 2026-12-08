// =====================================================================
// สิทธิ์ต่อไฟล์ชีตงาน (ใช้ที่ /api/admin/sheets) — แยกไว้ให้ทดสอบได้
//   access: เจ้าของ = edit · แชร์ทั้งทีม/รายคน/กลุ่ม = edit หรือ view ตาม share_mode · อื่น ๆ = none
//   canHistory: ดูประวัติละเอียด = แก้ไฟล์นี้ได้ + sheet.history
//   canRevert : ย้อน/กู้คืน = แก้ไฟล์นี้ได้ + (เจ้าของไฟล์ หรือ sheet.revert) และไม่ถูกห้ามรายคน · ผู้ดูอย่างเดียวย้อนไม่ได้เสมอ
// =====================================================================
export type SheetAccessUser = { key: string; groups: string[]; can: { history: boolean; revert: boolean; revertDenied: boolean } };
export type SheetAccessRow = { owner_key: string; visibility: "private" | "team" | "people"; share_mode: "edit" | "view"; shared_with: string[] | null; shared_groups: string[] | null };

export function access(c: SheetAccessUser, r: SheetAccessRow): "none" | "view" | "edit" {
  if (r.owner_key === c.key) return "edit";
  const shared = r.visibility === "team" || (r.visibility === "people" && ((r.shared_with ?? []).includes(c.key) || (r.shared_groups ?? []).some((g) => c.groups.includes(g))));
  return shared ? (r.share_mode === "view" ? "view" : "edit") : "none";
}
export const canHistory = (c: SheetAccessUser, r: SheetAccessRow) => access(c, r) === "edit" && c.can.history;
export const canRevert = (c: SheetAccessUser, r: SheetAccessRow) => access(c, r) === "edit" && !c.can.revertDenied && (r.owner_key === c.key || c.can.revert);
