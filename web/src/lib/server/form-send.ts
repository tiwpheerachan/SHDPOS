// ผู้รับผลฟอร์มที่พนักงานเลือกเอง + ชุดคนรับของสาขา (0187)
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "@/lib/server/pos-context";
import { UUID } from "@/lib/server/sale-validation";
import { cleanAccess, mayView } from "@/lib/form-access";
import { MAX_TO, sendHints, type SendHistory, type SendInfo } from "@/lib/form-send";
import { peopleOf, staffOf } from "@/lib/server/job-people";
import { makerOf, must, namesOf, resultTo, type StoreCtx } from "@/lib/server/forms";
import type { StaffRow } from "@/lib/jobs";

let up = false, upAt = 0;
/** ฐานลง 0187 แล้ว (ยังไม่ลง: ส่งตามที่ตั้งในฟอร์มเหมือนเดิม แค่ไม่มีให้เลือกเพิ่ม) */
export async function sendReady(sb: SupabaseClient): Promise<boolean> {
  if (up || Date.now() - upAt < 30_000) return up;
  up = !(await sb.from("pos_form_sends").select("id").limit(1)).error; upAt = Date.now();
  return up;
}
type Form = { id: string; access?: unknown; visibility?: string | null };
/** คนที่รับผลได้ = เข้าถึงสาขานี้ และฟอร์มอนุญาตให้ดูผล (เลือกเพิ่มเองไม่ทำให้ใครเห็นเกินสิทธิ์) */
export async function receivers(sb: SupabaseClient, f: Form, branch: string): Promise<StaffRow[]> {
  if (f.visibility === "me") return [];
  const a = cleanAccess(f.access);
  return (await staffOf(sb, [branch])).filter((p) => mayView(a, { id: p.id, role: p.role, manages: p.role === "owner" }));
}
/** ตรวจรายชื่อที่พนักงานเลือก ก่อนบันทึกผล */
export async function checkTo(sb: SupabaseClient, c: StoreCtx, f: Form, branch: string, raw: unknown): Promise<string[]> {
  const ids = [...new Set(Array.isArray(raw) ? raw.map(String) : [])].filter((x) => x !== c.actor); if (!ids.length) return [];
  if (!c.can.send) throw new PosError("บัญชีนี้ไม่มีสิทธิ์เลือกคนรับผล เอารายชื่อออกแล้วส่งได้ตามปกติ", 403);
  if (!(await sendReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้การเลือกคนรับผล (0187)", 503);
  if (ids.length > MAX_TO || ids.some((x) => !UUID.test(x))) throw new PosError(`เลือกคนรับผลได้ไม่เกิน ${MAX_TO} คน`);
  const ok = new Set((await receivers(sb, f, branch)).map((p) => p.id)), bad = ids.filter((x) => !ok.has(x));
  if (bad.length) { const n = await namesOf(sb, bad); throw new PosError(`${bad.map((x) => n.get(x) ?? "มีคนที่เลือกไว้").join(", ")} รับผลของสาขานี้ไม่ได้แล้ว เอาชื่อออกแล้วส่งอีกครั้ง`); }
  return ids;
}
/** คนรับตามที่ตั้งในฟอร์ม (รวมคนที่สั่งงานนี้ ถ้าตั้งไว้) */
export async function fixedTo(sb: SupabaseClient, access: unknown, run: { id: string; branch_id: string }) {
  const send = cleanAccess(access).send; if (!send.people.length && !send.assigner) return [];
  const by = send.assigner ? ((await peopleOf(sb, "form", [run.id])).get(run.id) ?? []).map((p) => p.by) : [];
  return resultTo(sb, access, run.branch_id, by.length || !send.assigner ? by : await makerOf(sb, run.id));
}
/** จำว่าใบนี้ส่งถึงใคร */
export async function logSends(sb: SupabaseClient, c: StoreCtx, o: { sub: string; form: string; branch: string; fixed: string[]; picked: string[] }) {
  if (!(await sendReady(sb))) return;
  const rows = [...new Set([...o.fixed, ...o.picked])].map((id) => ({ submission_id: o.sub, form_id: o.form, branch_id: o.branch, recipient_id: id, sent_by: c.actor, picked: o.picked.includes(id) }));
  if (rows.length) must(await sb.from("pos_form_sends").upsert(rows, { onConflict: "submission_id,recipient_id", ignoreDuplicates: true }).select("id"), "จำคนรับผล");
}
export async function sentTo(sb: SupabaseClient, sub: string): Promise<string[]> {
  if (!(await sendReady(sb))) return [];
  return (must(await sb.from("pos_form_sends").select("recipient_id").eq("submission_id", sub).order("created_at", { ascending: true }), "อ่านคนรับผล") as { recipient_id: string }[]).map((x) => x.recipient_id);
}
export async function sendInfo(sb: SupabaseClient, c: StoreCtx, f: Form, run: { id: string; branch_id: string }, sub: string | null): Promise<SendInfo> {
  if (!(await sendReady(sb))) return { ready: false, can: false, fixed: [], hints: [], sets: [], people: [], sent: [] };
  const since = new Date(Date.now() - 120 * 86_400_000).toISOString();
  const [people, fixed, H, S, crew, made, sent] = await Promise.all([receivers(sb, f, run.branch_id), fixedTo(sb, f.access, run),
    sb.from("pos_form_sends").select("recipient_id,sent_by,form_id,submission_id,created_at").eq("branch_id", run.branch_id).eq("picked", true).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    sb.from("pos_form_send_sets").select("id,name,people,updated_by").eq("branch_id", run.branch_id).is("archived_at", null).order("name").limit(50), peopleOf(sb, "form", [run.id]), makerOf(sb, run.id), sub ? sentTo(sb, sub) : Promise.resolve([] as string[])]);
  const sets = must(S, "อ่านชุดคนรับ") as { id: string; name: string; people: string[]; updated_by: string }[], names = await namesOf(sb, sets.map((s) => s.updated_by)), ok = new Set(people.map((p) => p.id)), fx = fixed.map((p) => p.id);
  const makers = [...new Set([...(crew.get(run.id) ?? []).map((p) => p.by), ...made])];
  return { ready: true, can: c.can.send && f.visibility !== "me", fixed: fx, sent, people: c.can.send ? people.filter((p) => p.id !== c.actor) : people.filter((p) => fx.includes(p.id) || sent.includes(p.id)),
    hints: c.can.send ? sendHints({ history: must(H, "อ่านประวัติส่งผล") as SendHistory[], people, skip: [...fx, ...sent], me: c.actor, form: f.id, branch: run.branch_id, makers, now: Date.now() }) : [],
    sets: c.can.send ? sets.map((s) => ({ id: s.id, name: s.name, people: s.people.filter((p) => ok.has(p) && p !== c.actor), by: names.get(s.updated_by) ?? null })) : [] };
}
