// =====================================================================
// POST /api/pos/approvals — หัวหน้าอนุมัติที่หน้าร้านด้วย PIN (0177) · ตรวจ PIN ที่ฐานข้อมูลเท่านั้น
//   body { branch_id, approver_id, pin, kind: "discount"|"pending_item", percent?, amount?, reason?, payload? }
//   ผล { id } = หลักฐานอนุมัติ (อายุ 12 ชม.) ส่งต่อให้ checkout / ขายก่อน ตรวจซ้ำที่เซิร์ฟเวอร์
//   สิทธิ์ผู้ขอ: pos.sell ของสาขานั้น · ผิด 5 ครั้งใน 15 นาที = พัก
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID } from "@/lib/server/sale-validation";

export const runtime = "nodejs";
const ERR: Record<string, string> = {
  approval_kind: "ประเภทคำขอไม่ถูกต้อง", approval_percent: "เปอร์เซ็นต์ส่วนลดไม่ถูกต้อง", approver_self: "อนุมัติให้ตัวเองไม่ได้",
  approver_not_found: "ไม่พบผู้อนุมัติ หรือบัญชีถูกปิด", approver_no_pin: "ผู้อนุมัติคนนี้ยังไม่ได้ตั้ง PIN — ให้ผู้ดูแลตั้งที่หน้า PIN พนักงาน",
  approver_locked: "ใส่ PIN ผิดหลายครั้ง กรุณารอ 15 นาทีหรือให้หัวหน้าคนอื่นอนุมัติ", approver_rank: "ผู้อนุมัติคนนี้ระดับไม่พอสำหรับส่วนลดนี้",
  approver_branch: "ผู้อนุมัติไม่ได้ดูแลสาขานี้",
};
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b || !UUID.test(String(b.branch_id)) || !UUID.test(String(b.approver_id))) throw new PosError("ข้อมูลไม่ถูกต้อง");
    if (typeof b.pin !== "string" || !/^\d{4,6}$/.test(b.pin)) throw new PosError("PIN ต้องเป็นตัวเลข 4-6 หลัก");
    const ctx = await posContext(req, "pos.sell", String(b.branch_id));
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
    const p = b.payload && typeof b.payload === "object" && JSON.stringify(b.payload).length < 4000 ? b.payload : {};
    const pct = num(b.percent);
    const r = await supabaseAdmin().rpc("pos_approve_with_pin", {
      p_actor: ctx.actorId, p_branch: b.branch_id, p_approver: b.approver_id, p_pin: b.pin, p_kind: String(b.kind),
      p_amount: num(b.amount), p_percent: pct === null ? null : Math.ceil(pct * 100 - 1e-6) / 100, p_reason: String(b.reason ?? ""), p_payload: p,
    });
    if (r.error) throw new PosError("ตรวจ PIN ไม่สำเร็จ กรุณาลองใหม่", 503);
    const d = r.data as { id?: string; error?: string; left?: number };
    if (d.error === "wrong_pin") return NextResponse.json({ error: d.left ? `PIN ไม่ถูกต้อง (เหลือ ${d.left} ครั้ง)` : "PIN ไม่ถูกต้อง ครบจำนวนครั้งแล้ว กรุณารอ 15 นาที", code: "wrong_pin" }, { status: 403 });
    if (d.error) throw new PosError(ERR[d.error] ?? "อนุมัติไม่สำเร็จ", 403);
    return NextResponse.json({ id: d.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "อนุมัติไม่สำเร็จ" }, { status: e instanceof PosError ? e.status : 400 });
  }
}
