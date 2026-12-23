// ตรวจหลักฐานอนุมัติ (approvals 0177) ก่อนใช้ — ไม่เชื่อชื่อผู้อนุมัติที่เบราว์เซอร์ส่งมา
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "./pos-context";
import { UUID } from "./sale-validation";

export type Approval = { id: string; approved_by: string; percent: number };
/** หลักฐานที่ยังใช้ได้ของผู้ขาย+สาขานี้ · ใช้กับบิลเดียว (useFor = รหัสบิล) */
export async function approvalEvidence(sb: SupabaseClient, id: unknown, w: { kind: "discount" | "pending_item"; actor: string; branch: string; useFor?: string }): Promise<Approval> {
  if (typeof id !== "string" || !UUID.test(id)) throw new PosError("ไม่พบหลักฐานอนุมัติ — ให้หัวหน้าใส่ PIN อีกครั้ง", 403);
  const { data: a, error } = await sb.from("approvals").select("id,kind,status,branch_id,requested_by,approved_by,payload,expires_at,ref_table,ref_id").eq("id", id).maybeSingle();
  if (error) throw new PosError("ตรวจหลักฐานอนุมัติไม่สำเร็จ", 503);
  if (!a || a.kind !== w.kind || a.status !== "approved" || a.branch_id !== w.branch || a.requested_by !== w.actor || !a.approved_by) throw new PosError("หลักฐานอนุมัติไม่ตรงกับบิลนี้ — ให้หัวหน้าใส่ PIN อีกครั้ง", 403);
  if (!a.expires_at || Date.parse(a.expires_at as string) < Date.now()) throw new PosError("การอนุมัติหมดอายุแล้ว — ให้หัวหน้าใส่ PIN อีกครั้ง", 403);
  if (w.useFor && a.ref_id && a.ref_id !== w.useFor) {
    const { data: h, error: he } = await sb.from("pos_checkout_holds").select("status").eq("id", a.ref_id).maybeSingle();
    if (he) throw new PosError("ตรวจหลักฐานอนุมัติไม่สำเร็จ", 503);
    if (h?.status === "committed") throw new PosError("การอนุมัตินี้ใช้กับบิลอื่นไปแล้ว — ให้หัวหน้าใส่ PIN อีกครั้ง", 403);
  }
  return { id: a.id as string, approved_by: a.approved_by as string, percent: Math.max(0, Math.min(100, Number((a.payload as { percent?: number } | null)?.percent) || 0)) };
}
