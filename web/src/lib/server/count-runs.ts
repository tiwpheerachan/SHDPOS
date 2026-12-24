// =====================================================================
// รอบนับสต๊อกตามตาราง (0144) — ตัวอ่านกลาง ใช้ร่วมทั้งหลังบ้าน (/api/admin/count-plans) และหน้าร้าน (/api/pos/count-runs)
//   ensureRuns()  สร้างรอบล่วงหน้าแบบ idempotent (ไม่มี cron — เรียกตอนเปิดหน้า)
//   loadRuns()    รอบ + ตาราง + สถานะรอบนับจริง + ผู้นับ + จำนวนรูป → สถานะที่คำนวณแล้ว (phase)
//   phase:
//     upcoming     ยังไม่ถึงเวลาเริ่ม
//     open         ถึงเวลาแล้ว ยังไม่มีใครเริ่ม (อยู่ในช่วงเวลา)
//     overdue      เลยเวลาที่ต้องเสร็จ ยังไม่มีใครเริ่ม (ยังเริ่มได้ — ถือว่าช้า)
//     counting / recount / review   กำลังนับ / ต้องนับซ้ำ / รอหัวหน้าอนุมัติ
//     done         อนุมัติแล้ว
//     cancelled    หัวหน้ายกเลิกรอบนี้
//   diff  (รอบที่ส่งตรวจแล้ว: review / recount / done) ผลต่างจาก pos_count_lines.variance / variance_value
//         lines = จำนวนรายการที่ต่าง · plus = ชิ้นเกินรวม · minus = ชิ้นขาดรวม (ค่าบวก) · value = มูลค่าสุทธิ (บาท, ติดลบ = ของขาด)
//   match ส่งตรวจแล้ว และไม่มีรายการต่างเลย (นับตรงครบ)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { JobPerson } from "@/lib/jobs";
import { peopleOf } from "@/lib/server/job-people";

export type RunPhase = "upcoming" | "open" | "overdue" | "counting" | "recount" | "review" | "done" | "cancelled";
export type CountRun = {
  id: string; plan_id: string; plan_name: string; branch_id: string; branch_name: string; run_date: string;
  starts_at: string; due_at: string; phase: RunPhase; late: boolean;
  kind_allowed: "qty" | "sn" | "choose"; kind: "qty" | "sn" | null; require_photo: boolean; mode: "freeze" | "cutoff"; blind: boolean;
  scope_type: string; scope: Record<string, unknown>;
  claimed_by: string | null; claimed_by_name: string | null; claimed_at: string | null;
  session_id: string | null; count_no: string | null; submitted_at: string | null; approved_at: string | null;
  progress: { total: number; done: number } | null; photos: number;
  diff: { lines: number; plus: number; minus: number; value: number } | null; match: boolean;
  result: Record<string, unknown> | null; cancel_reason: string | null; history: unknown[];
  /** คนที่ได้รับมอบให้นับ (0184) */ people?: JobPerson[];
};

const BKK = 7 * 3600_000;
const bkkDate = (t: number) => new Date(t + BKK).toISOString().slice(0, 10);

/** สร้างรอบนับช่วง [วันนี้ − back, วันนี้ + ahead] (เรียกซ้ำได้ ไม่สร้างซ้ำ) */
export async function ensureRuns(sb: SupabaseClient, back = 7, ahead = 21) {
  const now = Date.now();
  const { error } = await sb.rpc("pos_count_generate", { p_from: bkkDate(now - back * 86400_000), p_to: bkkDate(now + ahead * 86400_000) });
  if (error) throw new Error(error.message);
}

export async function loadRuns(sb: SupabaseClient, opt: { branchIds?: string[]; from?: string; to?: string; planId?: string; runId?: string; runIds?: string[] }): Promise<CountRun[]> {
  let q = sb.from("pos_count_runs").select("*").order("starts_at", { ascending: true }).limit(4000);
  if (opt.from) q = q.gte("run_date", opt.from);
  if (opt.to) q = q.lte("run_date", opt.to);
  if (opt.runId) q = q.eq("id", opt.runId);
  if (opt.runIds) q = q.in("id", opt.runIds.length ? opt.runIds : ["00000000-0000-0000-0000-000000000000"]);
  if (opt.branchIds) q = q.in("branch_id", opt.branchIds.length ? opt.branchIds : ["00000000-0000-0000-0000-000000000000"]);
  if (opt.planId) q = q.eq("plan_id", opt.planId);
  const runs = await q;
  if (runs.error) throw new Error(runs.error.message);
  // รอบที่ระบบข้ามเอง (ตั้งตารางหลังเวลาที่รอบวันนั้นต้องเสร็จไปแล้ว) ไม่ใช่รอบที่หัวหน้ายกเลิก → ไม่แสดง
  const rows = (runs.data ?? []).filter((r) => !(r.status === "cancelled" && Array.isArray(r.history) && (r.history as { event?: string }[]).some((h) => h?.event === "auto_skip")));
  if (!rows.length) return [];
  const planIds = [...new Set(rows.map((r) => r.plan_id as string))];
  const branchIds = [...new Set(rows.map((r) => r.branch_id as string))];
  const sessIds = rows.map((r) => r.session_id as string | null).filter(Boolean) as string[];
  const [plans, branches, sessions, lines, photos, crew] = await Promise.all([
    sb.from("pos_count_plans").select("id,name,count_kind,require_photo,mode,blind,scope_type,scope").in("id", planIds),
    sb.from("branches").select("id,name,name_th").in("id", branchIds),
    sessIds.length ? sb.from("pos_count_sessions").select("id,count_no,status,count_kind,submitted_at,approved_at,result").in("id", sessIds) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    loadLines(sb, sessIds),
    sessIds.length ? sb.from("pos_count_photos").select("session_id").in("session_id", sessIds).is("deleted_at", null) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    peopleOf(sb, "count", rows.map((r) => r.id as string)),
  ]);
  const P = new Map((plans.data ?? []).map((p) => [p.id as string, p]));
  const B = new Map((branches.data ?? []).map((b) => [b.id as string, (b.name_th as string) || (b.name as string)]));
  const S = new Map((sessions.data ?? []).map((s) => [s.id as string, s]));
  const prog = new Map<string, { total: number; done: number }>();
  const dif = new Map<string, { lines: number; plus: number; minus: number; value: number }>();
  for (const l of lines) {
    const k = l.session_id as string, p = prog.get(k) ?? { total: 0, done: 0 };
    p.total++; if (l.skipped || l.count1 != null) p.done++; prog.set(k, p);
    const d = dif.get(k) ?? { lines: 0, plus: 0, minus: 0, value: 0 };
    const v = Number(l.variance ?? 0) || 0;
    if (v !== 0) { d.lines++; if (v > 0) d.plus += v; else d.minus -= v; d.value += Number(l.variance_value ?? 0) || 0; }
    dif.set(k, d);
  }
  const ph = new Map<string, number>();
  for (const x of photos.data ?? []) ph.set(x.session_id as string, (ph.get(x.session_id as string) ?? 0) + 1);
  const empIds = [...new Set(rows.map((r) => r.claimed_by as string | null).filter(Boolean) as string[])];
  const emps = empIds.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", empIds)).data ?? []) : [];
  const E = new Map(emps.map((e) => [e.id as string, (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
  const now = Date.now();
  return rows.map((r) => {
    const pl = (P.get(r.plan_id as string) ?? {}) as Record<string, unknown>;
    const s = r.session_id ? S.get(r.session_id as string) : undefined;
    const sStatus = s?.status as string | undefined;
    const starts = Date.parse(r.starts_at as string), due = Date.parse(r.due_at as string);
    let phase: RunPhase;
    if (r.status === "cancelled") phase = "cancelled";
    else if (s && sStatus !== "cancelled") phase = sStatus === "approved" ? "done" : sStatus === "review" ? "review" : sStatus === "recount" ? "recount" : "counting";
    else phase = now < starts ? "upcoming" : now <= due ? "open" : "overdue";
    const startedAt = r.claimed_at ? Date.parse(r.claimed_at as string) : null;
    const finishedAt = s?.submitted_at ? Date.parse(s.submitted_at as string) : null;
    // Blind + ต้องนับซ้ำ: ยังไม่เปิดผลต่าง (กันคนนับซ้ำเห็นตัวเลขก่อน)
    const submitted = phase === "review" || phase === "done" || (phase === "recount" && pl.blind === false);
    const diff = submitted && r.session_id ? dif.get(r.session_id as string) ?? { lines: 0, plus: 0, minus: 0, value: 0 } : null;
    if (diff) diff.value = Math.round(diff.value * 100) / 100;
    const late = phase === "overdue" || (!!finishedAt && finishedAt > due) || (!finishedAt && !!startedAt && now > due && phase !== "done");
    return {
      id: r.id as string, plan_id: r.plan_id as string, plan_name: (pl.name as string) ?? "", branch_id: r.branch_id as string, branch_name: B.get(r.branch_id as string) ?? "",
      run_date: r.run_date as string, starts_at: r.starts_at as string, due_at: r.due_at as string, phase, late,
      kind_allowed: ((pl.count_kind as string) ?? "choose") as CountRun["kind_allowed"], kind: (s?.count_kind as "qty" | "sn" | undefined) ?? null,
      require_photo: !!pl.require_photo, mode: ((pl.mode as string) ?? "cutoff") as "freeze" | "cutoff", blind: pl.blind !== false,
      scope_type: (pl.scope_type as string) ?? "full", scope: (pl.scope as Record<string, unknown>) ?? {},
      claimed_by: (r.claimed_by as string | null) ?? null, claimed_by_name: r.claimed_by ? E.get(r.claimed_by as string) ?? null : null, claimed_at: (r.claimed_at as string | null) ?? null,
      session_id: s && sStatus !== "cancelled" ? (r.session_id as string) : null, count_no: s && sStatus !== "cancelled" ? (s.count_no as string) : null,
      submitted_at: (s?.submitted_at as string | null) ?? null, approved_at: (s?.approved_at as string | null) ?? null,
      progress: r.session_id ? prog.get(r.session_id as string) ?? null : null, photos: r.session_id ? ph.get(r.session_id as string) ?? 0 : 0,
      diff, match: !!diff && diff.lines === 0,
      result: (s?.result as Record<string, unknown> | null) ?? null, cancel_reason: (r.cancel_reason as string | null) ?? null, history: (r.history as unknown[]) ?? [], people: crew.get(r.id as string) ?? [],
    };
  });
}

/** บรรทัดรอบนับของทุก session ในช่วง — คำถามเดียว (แบ่งหน้า 1000 แถวตามเพดานของ PostgREST) */
async function loadLines(sb: SupabaseClient, sessIds: string[]) {
  const out: Record<string, unknown>[] = [];
  if (!sessIds.length) return out;
  const PAGE = 1000;
  for (let from = 0; from < 200_000; from += PAGE) {
    const r = await sb.from("pos_count_lines").select("session_id,product_id,count1,skipped,variance,variance_value")
      .in("session_id", sessIds).order("session_id").order("product_id").range(from, from + PAGE - 1);
    if (r.error) throw new Error(r.error.message);
    out.push(...(r.data ?? []));
    if ((r.data ?? []).length < PAGE) break;
  }
  return out;
}

// ── รายละเอียดรอบนับเดียว (หน้า "รายละเอียดรอบนับ" ใช้ทั้งหลังบ้านและหน้าร้าน) ──────────────────
//   Blind: ระหว่างนับ/นับซ้ำ (blind) ซ่อนยอดระบบ/ผลต่าง/SN check — ยกเว้นผู้มีสิทธิ์อนุมัติที่ไม่ได้นับรอบนั้นเอง
//   ผู้เรียกต้องตรวจสิทธิ์สาขาของรอบ (run.branch_id) ก่อนส่งข้อมูลออก — ดู runBranch()
export type DetailLine = {
  product_id: string; sku: string | null; name: string | null; track_serial: boolean; unit_cost: number;
  sys: number | null; counted: number | null; diff: number | null; diff_value: number | null;
  skipped: boolean; skip_reason: string | null; needs_recount: boolean; recounted: boolean;
  by: string | null; at: string | null; sn: { match: number; missing: number; sold: number; other: number } | null;
};
export type CountPhoto = { id: string; product_id: string | null; sku: string | null; product_name: string | null; note: string | null; taken_by_name: string | null; taken_at: string; url: string | null };
export type RunDetail = {
  run: CountRun; hidden: boolean; lines: DetailLine[]; photos: CountPhoto[];
  session: { id: string; count_no: string; status: string; count_kind: string | null; blind: boolean; mode: string; ow_linked: boolean;
    created_at: string; submitted_at: string | null; submitted_by_name: string | null; approved_at: string | null; approved_by_name: string | null; result: Record<string, unknown> | null } | null;
};

/** สาขาของรอบ (สำหรับตรวจสิทธิ์ก่อนโหลดรายละเอียด) — null = ไม่พบ */
export async function runBranch(sb: SupabaseClient, runId: string): Promise<string | null> {
  const r = await sb.from("pos_count_runs").select("branch_id").eq("id", runId).maybeSingle();
  if (r.error) throw new Error(r.error.message);
  return (r.data?.branch_id as string | undefined) ?? null;
}

export async function loadRunDetail(sb: SupabaseClient, runId: string, viewer: { actorId: string | null; canApprove: boolean }): Promise<RunDetail | null> {
  const [run] = await loadRuns(sb, { runId });
  if (!run) return null;
  if (!run.session_id) return { run, hidden: false, lines: [], photos: [], session: null };
  const [s, lines, ph] = await Promise.all([
    sb.from("pos_count_sessions").select("id,count_no,status,count_kind,blind,mode,ow_linked,created_at,submitted_at,submitted_by,approved_at,approved_by,result").eq("id", run.session_id).single(),
    sb.from("pos_count_lines").select("product_id,sku,name,track_serial,unit_cost,snapshot_qty,sys1,sys2,final_sys,count1,count2,final_qty,variance,variance_value,skipped,skip_reason,needs_recount,count1_by,count1_at,count2_by,count2_at,sn_check")
      .eq("session_id", run.session_id).order("sku").limit(5000),
    sb.from("pos_count_photos").select("id,product_id,path,note,taken_by,taken_at").eq("session_id", run.session_id).is("deleted_at", null).order("taken_at"),
  ]);
  if (s.error) throw new Error(s.error.message);
  if (lines.error) throw new Error(lines.error.message);
  const sess = s.data as Record<string, unknown>;
  const ls = (lines.data ?? []) as Record<string, unknown>[];
  const counted = ls.some((l) => viewer.actorId && (l.count1_by === viewer.actorId || l.count2_by === viewer.actorId));
  const hidden = !!sess.blind && (sess.status === "counting" || sess.status === "recount") && !(viewer.canApprove && !counted);
  const photos = (ph.data ?? []) as Record<string, unknown>[];
  const people = new Set<string>([sess.submitted_by, sess.approved_by, ...photos.map((p) => p.taken_by)].filter(Boolean) as string[]);
  for (const l of ls) { if (l.count1_by) people.add(l.count1_by as string); if (l.count2_by) people.add(l.count2_by as string); }
  const [emps, signed] = await Promise.all([
    people.size ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", [...people]) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    photos.length ? sb.storage.from("count-evidence").createSignedUrls(photos.map((p) => p.path as string), 3600) : Promise.resolve({ data: [] as { signedUrl: string }[] }),
  ]);
  const E = new Map(((emps.data ?? []) as Record<string, unknown>[]).map((e) => [e.id as string, (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
  const LN = new Map(ls.map((l) => [l.product_id as string, l]));
  const num = (v: unknown) => (v == null ? null : Number(v));
  const out: DetailLine[] = ls.map((l) => {
    const sys = hidden ? null : num(l.final_sys ?? l.sys2 ?? l.sys1 ?? l.snapshot_qty);
    const hideMine = hidden && sess.status === "recount" && !!l.needs_recount && l.count1_by !== viewer.actorId;
    const cnt = hideMine ? null : num(l.final_qty ?? l.count2 ?? l.count1);
    const cost = Number(l.unit_cost ?? 0) || 0;
    const diff = hidden ? null : l.variance != null ? Number(l.variance) : sys != null && cnt != null && !l.skipped ? cnt - sys : null;
    const dv = hidden || diff == null ? null : l.variance_value != null ? Number(l.variance_value) : Math.round(diff * cost * 100) / 100;
    const chk = Array.isArray(l.sn_check) && !hidden ? (l.sn_check as { verdict?: string }[]) : null;
    const sn = chk ? { match: chk.filter((x) => x.verdict === "match").length, missing: chk.filter((x) => x.verdict === "missing").length, sold: chk.filter((x) => x.verdict === "sold").length,
      other: chk.filter((x) => x.verdict && !["match", "missing", "sold"].includes(x.verdict)).length } : null;
    const by = (l.count2_by ?? l.count1_by) as string | null;
    return {
      product_id: l.product_id as string, sku: (l.sku as string) ?? null, name: (l.name as string) ?? null, track_serial: !!l.track_serial, unit_cost: cost,
      sys, counted: cnt, diff, diff_value: dv, skipped: !!l.skipped, skip_reason: (l.skip_reason as string) ?? null, needs_recount: !!l.needs_recount, recounted: l.count2 != null,
      by: by ? E.get(by) ?? null : null, at: ((l.count2_at ?? l.count1_at) as string) ?? null, sn,
    };
  });
  if (hidden) { run.diff = null; run.match = false; run.result = null; }
  return {
    run, hidden, lines: out,
    photos: photos.map((p, i) => {
      const pl = p.product_id ? LN.get(p.product_id as string) : undefined;
      return { id: p.id as string, product_id: (p.product_id as string) ?? null, sku: (pl?.sku as string) ?? null, product_name: (pl?.name as string) ?? null, note: (p.note as string) ?? null,
        taken_by_name: p.taken_by ? E.get(p.taken_by as string) ?? null : null, taken_at: p.taken_at as string, url: (signed.data?.[i] as { signedUrl?: string } | undefined)?.signedUrl ?? null };
    }),
    session: {
      id: sess.id as string, count_no: sess.count_no as string, status: sess.status as string, count_kind: (sess.count_kind as string) ?? null, blind: !!sess.blind, mode: sess.mode as string, ow_linked: !!sess.ow_linked,
      created_at: sess.created_at as string, submitted_at: (sess.submitted_at as string) ?? null, submitted_by_name: sess.submitted_by ? E.get(sess.submitted_by as string) ?? null : null,
      approved_at: (sess.approved_at as string) ?? null, approved_by_name: sess.approved_by ? E.get(sess.approved_by as string) ?? null : null,
      result: hidden ? null : (sess.result as Record<string, unknown>) ?? null,
    },
  };
}
