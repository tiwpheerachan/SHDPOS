// คนทำของงานสาขา (0184) — ใช้ร่วมกันทั้งแบบฟอร์ม รอบนับสต๊อก ตารางงาน และปฏิทินรายคน
//   ฐานยังไม่ลง 0184 → ทุกหน้าทำงานเหมือนเดิม เพียงไม่มีชื่อคนทำ (ถามซ้ำทุก 30 วินาที)
import type { SupabaseClient } from "@supabase/supabase-js";
import type { JobPerson, StaffRow } from "@/lib/jobs";

let up = false, upAt = 0;
export async function peopleReady(sb: SupabaseClient): Promise<boolean> {
  if (up || Date.now() - upAt < 30_000) return up;
  const r = await sb.from("pos_job_people").select("id").limit(1);
  up = !r.error; upAt = Date.now();
  return up;
}
type Row = { form_run_id: string | null; count_run_id: string | null; employee_id: string; assigned_by: string };
/** คนทำของแต่ละงาน (รหัสงาน → รายชื่อ) */
export async function peopleOf(sb: SupabaseClient, kind: "form" | "count", runs: string[]): Promise<Map<string, JobPerson[]>> {
  const out = new Map<string, JobPerson[]>(), col = kind === "form" ? "form_run_id" : "count_run_id";
  if (!runs.length || !(await peopleReady(sb))) return out;
  const parts = await Promise.all(Array.from({ length: Math.ceil(runs.length / 200) }, (_, i) => sb.from("pos_job_people").select("form_run_id,count_run_id,employee_id,assigned_by").in(col, runs.slice(i * 200, i * 200 + 200)).order("assigned_at", { ascending: true })));
  const rows = parts.flatMap((p) => { if (p.error) throw Error(p.error.message); return (p.data ?? []) as Row[]; });
  const who = await cards(sb, rows.flatMap((r) => [r.employee_id, r.assigned_by]));
  for (const r of rows) { const k = (r[col] as string), p = who.get(r.employee_id); out.set(k, [...(out.get(k) ?? []), { id: r.employee_id, name: p?.name ?? "—", photo: p?.photo ?? null, by: r.assigned_by, by_name: who.get(r.assigned_by)?.name ?? null }]); }
  return out;
}
export async function cards(sb: SupabaseClient, ids: string[]) {
  const u = [...new Set(ids.filter(Boolean))], m = new Map<string, { name: string; photo: string | null }>();
  for (let i = 0; i < u.length; i += 200) {
    const r = await sb.from("employees").select("id,first_name,last_name,nickname,photo_url").in("id", u.slice(i, i + 200));
    if (r.error) throw Error(r.error.message);
    for (const e of r.data ?? []) m.set(e.id as string, { name: (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ") || "—", photo: (e.photo_url as string | null) ?? null });
  }
  return m;
}
/** คนที่มอบงานในสาขาเหล่านี้ได้ (null = ทุกสาขา) */
export async function staffOf(sb: SupabaseClient, branches: string[] | null): Promise<StaffRow[]> {
  const rows: unknown[] = [];
  for (let off = 0; off < 20_000; off += 1000) {
    const r = await sb.rpc("pos_job_people_list", { p_branches: branches }).order("name").order("id").range(off, off + 999);
    if (r.error) throw Error(r.error.message);
    rows.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break;
  }
  return (rows as { id: string; name: string; role: string; photo_url: string | null; home_branch_id: string | null; everywhere: boolean; branch_ids: string[] }[]).map((e) => ({ id: e.id, name: e.name, role: e.role, photo: e.photo_url, home: e.home_branch_id, everywhere: e.everywhere, branches: e.branch_ids }));
}
/** รอบที่ถูกแตะแค่ "มอบคนทำ" ยังถือว่าเป็นรอบตามตาราง (เลื่อนเวลาตามตารางใหม่ได้ และหายไปเมื่อปิดตาราง) */
export const onlyAssigned = (h: unknown) => Array.isArray(h) && h.length > 0 && h.every((e) => (e as { event?: string })?.event === "assign");
