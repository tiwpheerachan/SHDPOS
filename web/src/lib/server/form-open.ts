// เปิดฟอร์มจากลิงก์ของทีม (/f/<ฟอร์ม>) — พนักงานกรอกได้เลย และผลลงที่เดียวกับที่กรอกในแอป (งาน → รูป → ผล)
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "@/lib/server/pos-context";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { asks, photoNeed, visible, wantsPhoto, type FormField, type FormLayout, type FormOpen, type FormRun } from "@/lib/forms";
import { ensureFormRuns, formAccess, loadFormRuns, must, needBranch, scopeIds, seesTpl, type StoreCtx } from "@/lib/server/forms";

type Form = { id: string; name: string; description: string; brand_id: string | null; fields: FormField[]; active: boolean; cover?: string | null; layout?: FormLayout; access?: unknown; visibility?: string; created_by?: string | null };
/** เปิดงานใหม่ให้ตัวเองกรอก (ปุ่ม "กรอกแบบฟอร์มเอง" และลิงก์ของทีม) — จดไว้ว่าใครเปิดเอง คนอื่นที่เปิดลิงก์เดียวกันจะได้ไม่ไปทับใบที่กำลังกรอก */
export async function newRun(sb: SupabaseClient, c: StoreCtx, form: string, branch: string): Promise<string> {
  const now = new Date().toISOString();
  return (must(await sb.from("pos_form_runs").insert({ form_id: form, branch_id: branch, run_date: bkkToday(), starts_at: now, due_at: new Date(Date.now() + 4 * 3600_000).toISOString(), created_by: c.actor, history: [{ at: now, by: c.actor, by_name: c.name, event: "self" }] }).select("id").single(), "เปิดแบบฟอร์ม") as { id: string }).id;
}
export async function linkForm(sb: SupabaseClient, c: StoreCtx, id: string): Promise<Form> {
  if (!c.can.fill || !c.actor) throw new PosError("บัญชีนี้ยังไม่มีสิทธิ์กรอกแบบฟอร์ม ขอสิทธิ์จากหัวหน้าหรือผู้ดูแลระบบ", 403);
  const f = (await sb.from("pos_forms").select("*").eq("id", id).maybeSingle()).data as unknown as Form | null;
  if (!f || !seesTpl(c, f)) throw new PosError("ไม่พบแบบฟอร์มนี้ หรือเป็นของแบรนด์ที่คุณไม่ได้ดูแล", 404);
  if (!f.active) throw new PosError("แบบฟอร์มนี้ปิดใช้แล้ว", 409);
  if (!formAccess(c, f).fill) throw new PosError("แบบฟอร์มนี้กำหนดคนกรอกไว้ และไม่มีชื่อคุณ", 403);
  return f;
}
/** งานที่ลิงก์ควรพาไปทำต่อ: ส่งกลับให้แก้ → มอบให้ฉัน → ถึงเวลาแล้ว → ของวันนี้ · ไม่รวมใบที่คนอื่นเปิดกรอกเอง */
function pickTodo(runs: FormRun[], today: string, me: string, others: Set<string>): FormRun | null {
  const rank = (r: FormRun) => (r.phase === "returned" ? 0 : r.people?.some((p) => p.id === me) ? 1 : r.phase === "open" ? 2 : r.phase === "overdue" ? 3 : 4);
  return runs.filter((r) => (!others.has(r.id) || r.people?.some((p) => p.id === me)) && (r.phase === "returned" || r.phase === "open" || (r.run_date === today && (r.phase === "overdue" || (r.phase === "upcoming" && Date.parse(r.starts_at) - Date.now() < 12 * 3600_000))))).sort((a, b) => rank(a) - rank(b) || b.starts_at.localeCompare(a.starts_at))[0] ?? null;
}
async function branchesOf(sb: SupabaseClient, c: StoreCtx, f: Form) {
  let q = sb.from("branches").select("id,name,name_th").eq("is_active", true).neq("branch_type", "warehouse").order("code").limit(2000); const ids = scopeIds(c); if (ids) q = q.in("id", ids);
  const rows = must(await q, "อ่านสาขา") as { id: string; name: string; name_th: string | null }[]; if (!f.brand_id || !rows.length) return rows;
  const m = (await branchBrandMap(rows.map((b) => b.id))).map; return rows.filter((b) => !m[b.id]?.length || m[b.id].includes(f.brand_id!));
}
async function todoOf(sb: SupabaseClient, c: StoreCtx, f: Form, branches: string[]) {
  const today = bkkToday(), runs = await loadFormRuns(sb, c, { branches, from: dayStr(dayNum(today) - 14), to: dayStr(dayNum(today) + 1), form: f.id }), live = runs.filter((r) => ["returned", "open", "overdue", "upcoming"].includes(r.phase)).map((r) => r.id), others = new Set<string>();
  for (let i = 0; i < live.length; i += 200) for (const r of must(await sb.from("pos_form_runs").select("id,created_by,history").in("id", live.slice(i, i + 200)), "อ่านงาน") as { id: string; created_by: string | null; history: { event?: string }[] | null }[]) if (r.created_by !== c.actor && r.history?.some((h) => h.event === "self")) others.add(r.id);
  const by = new Map<string, FormRun[]>(); for (const r of runs) by.set(r.branch_id, [...(by.get(r.branch_id) ?? []), r]);
  return (b: string) => { const l = by.get(b) ?? []; return { todo: pickTodo(l, today, c.actor!, others), done: l.filter((r) => r.run_date === today && r.at).sort((a, x) => x.at!.localeCompare(a.at!))[0] ?? null }; };
}
export async function openInfo(sb: SupabaseClient, c: StoreCtx, id: string): Promise<FormOpen> {
  const f = await linkForm(sb, c, id), B = await branchesOf(sb, c, f); await ensureFormRuns(sb); const at = await todoOf(sb, c, f, B.map((b) => b.id)), first = f.fields.filter((x) => visible(x, {}));
  return { me: { id: c.actor!, name: c.name }, form: { id: f.id, name: f.name, description: f.description, cover: f.cover ?? null, questions: first.filter(asks).length, photos: first.filter(wantsPhoto).reduce((n, x) => n + photoNeed(x, { v: "x" }), 0), daily: f.layout === "daily_sales" },
    branches: B.map((b) => { const { todo, done } = at(b.id); return { id: b.id, name: b.name_th || b.name, todo: todo ? { id: todo.id, phase: todo.phase, mine: !!todo.people?.some((p) => p.id === c.actor) } : null, done: done ? { id: done.mine.view ? done.id : null, by: done.by, at: done.at! } : null }; }) };
}
/** เริ่มกรอก: ทำงานที่ค้างอยู่ต่อ หรือเปิดใบใหม่ */
export async function startRun(sb: SupabaseClient, c: StoreCtx, id: string, branch: string): Promise<{ id: string; resumed: boolean }> {
  const f = await linkForm(sb, c, id); needBranch(c, branch);
  if (!(await branchesOf(sb, c, f)).some((b) => b.id === branch)) throw new PosError("สาขานี้ไม่ได้ขายแบรนด์ของแบบฟอร์มนี้ หรือปิดอยู่");
  await ensureFormRuns(sb); const { todo } = (await todoOf(sb, c, f, [branch]))(branch);
  return todo ? { id: todo.id, resumed: true } : { id: await newRun(sb, c, f.id, branch), resumed: false };
}
