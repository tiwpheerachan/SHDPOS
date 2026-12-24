// คัดลอกงานสาขาจากช่วงวันหนึ่งไปอีกช่วง + เก็บเป็นเทมเพลต (0185) — สร้างงานจริงผ่าน assignJobs จึงใช้กฎสิทธิ์/สาขา/แบรนด์เดียวกับการมอบงาน และกดซ้ำไม่เบิ้ล
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "@/lib/server/pos-context";
import { UUID, object } from "@/lib/server/sale-validation";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { cleanAccess, mayFill } from "@/lib/form-access";
import { ensureFormRuns, loadFormRuns, must, scopeIds, seesBranch, seesTpl, type StoreCtx } from "@/lib/server/forms";
import { peopleOf, staffOf } from "@/lib/server/job-people";
import { loadTasks } from "@/lib/server/board-tasks";
import { assignJobs, rights } from "@/lib/server/job-assign";
import { AHEAD_DAYS, COPY_DAYS, mins, worksAt, type AssignCell, type AssignResult, type AssignTask, type CopyPreview, type SkipWhy, type TplItem } from "@/lib/jobs";

const DATE = /^\d{4}-\d{2}-\d{2}$/, KINDS = ["form", "count", "task"] as const;
const isDay = (d: string) => DATE.test(d) && !Number.isNaN(dayNum(d));
const hm = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(11, 16);
/** เวลาในวันเดียวกัน ห่างกันอย่างน้อย 15 นาที (งานที่ข้ามวันตัดจบที่ 23:59) */
function clock(day: string, starts: string | null, due: string | null): { start: string; end: string } {
  const end = !due ? "18:00" : bkkToday(Date.parse(due)) === day ? hm(due) : "23:59", start = starts && bkkToday(Date.parse(starts)) === day ? hm(starts) : "00:00";
  return mins(end) - mins(start) >= 15 ? { start, end } : mins(end) >= 15 ? { start: "00:00", end } : { start: "00:00", end: "23:59" };
}
export type Source = { from: string; to: string; branches: string[]; kinds: string[]; people: boolean };
export function readSource(raw: unknown): Source {
  const o = object(raw), from = String(o.from ?? ""), to = String(o.to ?? "");
  if (!isDay(from) || !isDay(to) || to < from) throw new PosError("เลือกช่วงวันที่จะคัดลอก");
  if (dayNum(to) - dayNum(from) >= COPY_DAYS) throw new PosError(`คัดลอกได้ครั้งละไม่เกิน ${COPY_DAYS} วัน`);
  const ids = (v: unknown) => [...new Set(Array.isArray(v) ? v.map(String) : [])], branches = ids(o.branches), kinds = ids(o.kinds);
  if (branches.some((b) => !UUID.test(b)) || kinds.some((k) => !(KINDS as readonly string[]).includes(k))) throw new PosError("ตัวเลือกไม่ถูกต้อง");
  return { from, to, branches, kinds, people: o.people !== false };
}
const tally = (m: Map<SkipWhy, number>) => [...m].map(([why, n]) => ({ why, n }));

/** งานทั้งหมดในช่วง (ไม่รวมที่ยกเลิก) ในรูปที่สร้างใหม่ได้ + ป้ายสำหรับหน้าตัวอย่าง */
export async function collect(sb: SupabaseClient, c: StoreCtx, s: Source): Promise<{ items: TplItem[]; preview: CopyPreview }> {
  const scope = scopeIds(c), ids = s.branches.length ? s.branches.filter((b) => seesBranch(c, b)) : scope, can = rights(c), want = (k: (typeof KINDS)[number]) => (!s.kinds.length || s.kinds.includes(k)) && can[k];
  await ensureFormRuns(sb);
  const range = { branches: ids, from: s.from, to: s.to }, skip = new Map<SkipWhy, number>(), miss = (w: SkipWhy) => skip.set(w, (skip.get(w) ?? 0) + 1);
  const readCounts = async () => {
    const out: { id: string; branch_id: string; plan_id: string; run_date: string; starts_at: string; due_at: string; status: string }[] = [];
    for (let off = 0; off < 10_000; off += 1000) {
      let q = sb.from("pos_count_runs").select("id,branch_id,plan_id,run_date,starts_at,due_at,status").gte("run_date", s.from).lte("run_date", s.to).neq("status", "cancelled").order("id").range(off, off + 999);
      if (ids) q = q.in("branch_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
      const d = must(await q, "อ่านรอบนับ") as unknown as typeof out; out.push(...d); if (d.length < 1000) break;
    }
    return out;
  };
  const [runs, counts, tasks] = await Promise.all([want("form") ? loadFormRuns(sb, c, range) : [], want("count") ? readCounts() : [], want("task") ? loadTasks(sb, { ...range, manualOnly: true }) : []]);
  const planIds = [...new Set(counts.map((r) => r.plan_id))], formIds = [...new Set(runs.map((r) => r.form_id))], plans = new Map<string, { id: string; name: string; count_kind: "qty" | "sn" | "choose"; scope_type: string; scope: Record<string, string> | null }>();
  for (let i = 0; i < planIds.length; i += 200) for (const p of must(await sb.from("pos_count_plans").select("id,name,count_kind,scope_type,scope").in("id", planIds.slice(i, i + 200)), "อ่านตารางนับ") as unknown as { id: string }[]) plans.set(p.id, p as never);
  const [crew, F] = await Promise.all([peopleOf(sb, "count", counts.map((r) => r.id)), formIds.length ? sb.from("pos_forms").select("*").in("id", formIds) : Promise.resolve({ data: [], error: null })]);
  const usable = new Set((must(F, "อ่านแบบฟอร์ม") as unknown as { id: string; active: boolean; visibility?: string }[]).filter((f) => f.active && f.visibility !== "me").map((f) => f.id));
  const items: TplItem[] = [], names = new Map<string, string>(), titles = new Map<string, string>(), b0 = dayNum(s.from);
  const put = (day: string, branch_id: string, task: AssignTask, who: { id: string; name: string }[]) => { who.forEach((p) => names.set(p.id, p.name)); items.push({ offset: dayNum(day) - b0, branch_id, task }); };
  for (const r of runs) {
    if (r.phase === "cancelled") continue; if (!usable.has(r.form_id)) { miss("form"); continue; }
    titles.set(r.form_id, r.form_name); const who = s.people ? r.people ?? [] : [];
    put(r.run_date, r.branch_id, { kind: "form", form_id: r.form_id, people: who.map((p) => p.id), ...clock(r.run_date, r.starts_at, r.due_at) }, who);
  }
  for (const r of counts) {
    const p = plans.get(r.plan_id), id = p ? Object.values(p.scope ?? {})[0] : undefined, full = p?.scope_type === "full";
    if (!p || !(full || ((p.scope_type === "brand" || p.scope_type === "category") && UUID.test(String(id))))) { miss("kind"); continue; }
    const who = s.people ? crew.get(r.id) ?? [] : [];
    put(r.run_date, r.branch_id, { kind: "count", count_kind: p.count_kind, scope_type: p.scope_type as "full", scope_id: full ? "" : String(id), title: p.name, people: who.map((x) => x.id), ...clock(r.run_date, r.starts_at, r.due_at) }, who);
  }
  // งานทั่วไป: หนึ่งงานต่อหนึ่งคน → รวมเป็นงานเดียวหลายคน · งานที่คนอื่นสร้างให้ตัวเองไม่คัดลอก
  const group = new Map<string, { day: string; branch: string; task: AssignTask; who: { id: string; name: string }[] }>();
  for (const t of tasks) {
    if (t.status === "cancelled" || (t.own && t.people[0].by !== c.actor)) continue;
    const at = clock(t.day, null, t.due_at), k = JSON.stringify([t.day, t.branch_id, t.title, t.description, t.priority, at.end]), g = group.get(k);
    if (g) g.who.push(t.people[0]); else group.set(k, { day: t.day, branch: t.branch_id, who: [t.people[0]], task: { kind: "task", title: t.title, description: t.description, priority: t.priority, people: [], ...at } });
  }
  for (const g of group.values()) put(g.day, g.branch, { ...g.task, people: [...new Set(g.who.map((p) => p.id))].slice(0, 30) }, g.who);
  items.sort((a, b) => a.offset - b.offset || a.task.start.localeCompare(b.task.start));
  const bn = await branchNames(sb, items);
  return { items, preview: { days: dayNum(s.to) - b0 + 1, skipped: tally(skip), items: items.map((x) => ({ offset: x.offset, branch_id: x.branch_id, branch_name: bn.get(x.branch_id) ?? "—", kind: x.task.kind, title: x.task.kind === "form" ? titles.get(x.task.form_id) ?? "—" : x.task.title, start: x.task.start, end: x.task.end, people: x.task.people.map((p) => names.get(p) ?? "—") })) } };
}
export async function branchNames(sb: SupabaseClient, items: { branch_id: string }[]) {
  const ids = [...new Set(items.map((x) => x.branch_id))], m = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) for (const b of must(await sb.from("branches").select("id,name,name_th").in("id", ids.slice(i, i + 200)), "อ่านสาขา") as { id: string; name: string; name_th: string | null }[]) m.set(b.id, b.name_th || b.name);
  return m;
}

/** วางชุดงานตั้งแต่วัน start ซ้ำ times ครั้ง (ห่างกันเท่าความยาวของชุด) · branches ระบุ = ใช้งานชุดนี้กับสาขาเหล่านั้นแทนสาขาเดิม */
export async function place(sb: SupabaseClient, c: StoreCtx, items: TplItem[], days: number, o: { start: string; times: number; branches: string[] }): Promise<AssignResult> {
  const today = bkkToday(), t0 = dayNum(today), can = rights(c), skip = new Map<SkipWhy, number>(), miss = (w: SkipWhy, n = 1) => skip.set(w, (skip.get(w) ?? 0) + n);
  if (!isDay(o.start) || o.start < today) throw new PosError("วันที่เริ่มวางต้องเป็นวันนี้หรือหลังจากนี้");
  if (!Number.isInteger(o.times) || o.times < 1 || o.times > 12) throw new PosError("ทำซ้ำได้ 1–12 รอบ");
  if (dayNum(o.start) - t0 > AHEAD_DAYS) throw new PosError(`วางงานล่วงหน้าได้ไม่เกิน ${AHEAD_DAYS} วัน`);
  if (o.branches.some((b) => !UUID.test(b) || !seesBranch(c, b))) throw new PosError("มีสาขาที่อยู่นอกขอบเขตของคุณ", 403);
  const formIds = [...new Set(items.flatMap((x) => (x.task.kind === "form" ? [x.task.form_id] : [])))];
  const forms = new Map((formIds.length ? (must(await sb.from("pos_forms").select("*").in("id", formIds), "อ่านแบบฟอร์ม") as unknown as { id: string; brand_id: string | null; active: boolean; visibility?: string; created_by?: string | null; access?: unknown }[]) : []).map((f) => [f.id, f]));
  const targets = o.branches.length ? o.branches : [...new Set(items.map((x) => x.branch_id))].filter((b) => seesBranch(c, b)), staff = new Map((targets.length ? await staffOf(sb, targets) : []).map((p) => [p.id, p]));
  // งานเดียวกัน (ไม่นับคนทำ) รวมเป็นชุดเดียว แล้วมอบทีละชุด · คนทำแยกรายช่อง
  const nowHm = hm(new Date(Date.now() + 5 * 60_000).toISOString()), groups = new Map<string, { task: AssignTask; cells: Map<string, AssignCell>; crew: Map<string, Set<string>> }>();
  for (let r = 0; r < o.times; r++) for (const x of items) {
    const day = dayStr(dayNum(o.start) + r * days + x.offset), t = x.task, f = t.kind === "form" ? forms.get(t.form_id) : null, list = o.branches.length ? o.branches : [x.branch_id];
    if (!can[t.kind]) { miss("scope", list.length); continue; }
    if (dayNum(day) - t0 > AHEAD_DAYS) { miss("far", list.length); continue; }
    if (day === today && t.end <= nowHm) { miss("past", list.length); continue; }
    if (t.kind === "form" && (!f || !f.active || f.visibility === "me" || !seesTpl(c, f))) { miss("form", list.length); continue; }
    if (t.kind === "count" && t.scope_type === "brand" && c.brands !== null && !c.brands.includes(t.scope_id)) { miss("scope", list.length); continue; }
    const acc = f ? cleanAccess(f.access) : null, sig = JSON.stringify({ ...t, people: 0 }), g = groups.get(sig) ?? { task: t, cells: new Map<string, AssignCell>(), crew: new Map<string, Set<string>>() }; groups.set(sig, g);
    for (const b of list) {
      if (!seesBranch(c, b)) { miss("scope"); continue; }
      const who = t.people.filter((id) => { const p = staff.get(id); return !!p && worksAt(p, b) && (!acc || mayFill(acc, { id, role: p.role, manages: p.role === "owner" })); }), k = `${b}|${day}`;
      if (t.kind === "task" && !who.length) { miss("no_person"); continue; }
      g.cells.set(k, { branch_id: b, day }); const set = g.crew.get(k) ?? new Set<string>(); who.forEach((p) => set.add(p)); g.crew.set(k, set);
    }
  }
  if ([...groups.values()].reduce((a, g) => a + g.cells.size, 0) > 3000) throw new PosError("งานที่จะวางมากเกิน 3,000 ช่อง ลดจำนวนรอบหรือสาขาลง");
  let added = 0, joined = 0;
  for (const g of groups.values()) {
    const all = [...g.cells.values()];
    for (let i = 0; i < all.length; i += 300) {
      const cells = all.slice(i, i + 300), people = [...new Set(cells.flatMap((x) => [...(g.crew.get(`${x.branch_id}|${x.day}`) ?? [])]))];
      const r = await assignJobs(sb, c, cells, [{ ...g.task, people }], (_t, b, d) => [...(g.crew.get(`${b}|${d}`) ?? [])]);
      added += r.added; joined += r.joined; r.skipped.forEach((x) => miss(x.why, x.n));
    }
  }
  return { added, joined, skipped: tally(skip) };
}
