// =====================================================================
// นับสต๊อกรายวัน (0164) — ใช้ร่วม /api/pos/count-days · /api/admin/count-days · /api/share/count (ลิงก์สรุปรายวัน)
//   loadDays  แถวละวัน (pos_count_days) + ชื่อผู้นับ/ผู้อนุมัติ · มูลค่าผลต่างเฉพาะผู้มีสิทธิ์ดูต้นทุน
//   loadDay   สรุปวันเดียว: ทุกรอบของวันนั้น (ไม่รวมยกเลิก) · รายสินค้า ควรมี/นับได้/ต่าง · SN ควรมี/เจอ/ขาด/เกิน · เหตุผล · ไฟล์แนบ · ผู้นับ/เวลา
//             + สรุป AI ที่วิเคราะห์ไว้แล้วของแต่ละรอบ (count-ai · ไม่มีข้อมูลส่วนบุคคล) · Blind ระหว่างนับ = ไม่แสดงควรมี/ผลต่าง
//   ผู้เรียกตรวจสิทธิ์/ขอบเขตสาขาก่อนเสมอ
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { cachedCountAi, type CountAi } from "@/lib/server/count-ai";

export type DayRow = {
  day: string; planned: number; started: number; missed: number; sessions: number; kinds: string[]; counting: number; review: number; approved: number;
  list: { id: string; count_no: string; status: string; kind: string; run_id: string | null }[];
  counters: { id: string; name: string }[]; approvers: { id: string; name: string }[];
  lines: number; counted: number; sn_expected: number; sn_found: number; var_lines: number; var_minus: number; var_plus: number; var_value: number | null; reasons: number; files: number;
  status: "missed" | "counting" | "review" | "approved" | "planned" | "cancelled";
  /** ทุกรอบนับของวันนั้น (ตามตาราง + เปิดเอง + ยกเลิก) — แสดงตอนกางแถว */
  items: DaySessionRow[];
};
export type DaySessionRow = { id: string; count_no: string; status: string; kind: string; blind: boolean; mode: string; scheduled: boolean; plan_name: string; created_at: string; opened_by: string;
  total: number; done: number; var_lines: number; minus: number; plus: number; value: number | null; cancel_reason: string | null };
export type DayLine = {
  session_id: string; count_no: string; product_id: string; sku: string; name: string; track_serial: boolean; hidden: boolean;
  expected: number | null; counted: number | null; diff: number | null; value: number | null; skipped: boolean; skip_reason: string | null; needs_recount: boolean;
  sn: { expected: number; found: number; missing: string[]; extra: { sn: string; verdict: string; ref?: string | null }[] } | null;
  reason: { code: string; text: string } | null; by: string | null; at: string | null; files: number; scans: number;
  /** 0164b หน้าสรุปวันแบบตาราง Excel: รูปสินค้า · SN ที่สแกนแล้ว · SN ที่ควรเจอ (โหมดมีรายการให้ตรวจ) · แก้ได้ไหม (รอบยังนับอยู่) · รอบนับซ้ำต้องนับรายการนี้ไหม */
  image: string | null; cur: number | null; edited: boolean; sns: string[]; sn_expected_list: string[]; editable: boolean; session_status: string; round2: boolean;
};
export type DaySession = { correction_no?: string | null; corrects_no?: string | null; reopen_reason?: string | null; id: string; count_no: string; status: string; kind: string; blind: boolean; mode: string; created_at: string; submitted_at: string | null; submitted_by_name: string | null;
  approved_at: string | null; approved_by_name: string | null; plan_name: string; counters: string[]; counter_ids: string[]; hidden: boolean };
export type DayFile = { id: string; session_id: string; product_id: string | null; mime: string | null; file_name: string | null; size_bytes: number | null; url: string | null; taken_by_name: string | null; taken_at: string };
export type DaySummary = {
  branch: { id: string; name: string }; day: string; sessions: DaySession[]; lines: DayLine[]; files: DayFile[];
  kpi: { lines: number; counted: number; var_lines: number; minus: number; plus: number; value: number | null; sn_expected: number; sn_found: number; reasons: number; files: number; missed: number; planned: number };
  ai: { session_id: string; count_no: string; generated_at: string; stale: boolean; summary: [string, string, string]; next_steps: [string, string, string][];
    top: { sku: string | null; name: string | null; diff: number; cause: [string, string, string]; likelihood: number }[] }[];
};

const nameOf = (e: { first_name?: string | null; last_name?: string | null; nickname?: string | null }) => e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ") || "—";
async function names(sb: SupabaseClient, ids: string[]) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length) return new Map<string, string>();
  const r = (await sb.from("employees").select("id,first_name,last_name,nickname").in("id", u)).data ?? [];
  return new Map(r.map((e) => [e.id as string, nameOf(e)]));
}

export async function loadDays(sb: SupabaseClient, branch: string, from: string, to: string, cost: boolean): Promise<DayRow[]> {
  const r = await sb.rpc("pos_count_days", { p_branch: branch, p_from: from, p_to: to });
  if (r.error) throw new Error("อ่านสรุปรายวันไม่สำเร็จ — ตรวจ migration 0164");
  const rows = (r.data ?? []) as (Omit<DayRow, "counters" | "approvers" | "status" | "items"> & { counters: string[]; approvers: string[] })[];
  // รอบนับทุกสถานะ (รวมยกเลิก/เปิดเอง) ในช่วงนี้ + ความคืบหน้า/ผลต่าง — สำหรับกางแถวและค้นหาเลข SC
  const fromTs = new Date(`${from}T00:00:00+07:00`).toISOString(), toTs = new Date(Date.parse(`${to}T00:00:00+07:00`) + 86400_000).toISOString();
  const ss = (await sb.from("pos_count_sessions").select("id,count_no,status,count_kind,blind,mode,run_id,created_by,created_at,cancel_reason").eq("branch_id", branch).gte("created_at", fromTs).lt("created_at", toTs).order("created_at", { ascending: false }).limit(1000)).data ?? [];
  const sids = ss.map((x) => x.id as string);
  const prog = new Map<string, { total: number; done: number; var_lines: number; minus: number; plus: number; value: number }>();
  for (let i = 0; i < sids.length; i += 100) {
    const ls = (await sb.from("pos_count_lines").select("session_id,count1,count2,skipped,variance,variance_value").in("session_id", sids.slice(i, i + 100)).limit(100000)).data ?? [];
    for (const l of ls) {
      const p = prog.get(l.session_id as string) ?? { total: 0, done: 0, var_lines: 0, minus: 0, plus: 0, value: 0 };
      p.total++; if (l.skipped || l.count1 != null || l.count2 != null) p.done++;
      const v = Number(l.variance ?? 0); if (!l.skipped && v) { p.var_lines++; if (v < 0) p.minus -= v; else p.plus += v; p.value += Number(l.variance_value ?? 0); }
      prog.set(l.session_id as string, p);
    }
  }
  const runIds = [...new Set(ss.map((x) => x.run_id).filter(Boolean))] as string[];
  const rr = runIds.length ? ((await sb.from("pos_count_runs").select("id,plan_id").in("id", runIds)).data ?? []) : [];
  const pl = rr.length ? ((await sb.from("pos_count_plans").select("id,name").in("id", [...new Set(rr.map((r) => r.plan_id as string))])).data ?? []) : [];
  const PN = new Map(pl.map((p) => [p.id as string, p.name as string])), RP = new Map(rr.map((r) => [r.id as string, PN.get(r.plan_id as string) ?? ""]));
  const N = await names(sb, [...rows.flatMap((x) => [...x.counters, ...x.approvers]), ...ss.map((x) => x.created_by as string)]);
  const dayOf = (t: string) => new Date(Date.parse(t) + 7 * 3600_000).toISOString().slice(0, 10);
  const items = new Map<string, DaySessionRow[]>();
  for (const x of ss) {
    const p = prog.get(x.id as string) ?? { total: 0, done: 0, var_lines: 0, minus: 0, plus: 0, value: 0 };
    const it: DaySessionRow = { id: x.id as string, count_no: x.count_no as string, status: x.status as string, kind: (x.count_kind as string) ?? "sn", blind: !!x.blind, mode: x.mode as string, scheduled: !!x.run_id,
      plan_name: x.run_id ? RP.get(x.run_id as string) ?? "" : "", created_at: x.created_at as string, opened_by: N.get(x.created_by as string) ?? "—",
      total: p.total, done: p.done, var_lines: x.blind && ["counting", "recount"].includes(x.status as string) ? 0 : p.var_lines, minus: p.minus, plus: p.plus, value: cost ? p.value : null, cancel_reason: (x.cancel_reason as string) ?? null };
    const d = dayOf(x.created_at as string);
    items.set(d, [...(items.get(d) ?? []), it]);
  }
  const have = new Set(rows.map((x) => x.day));
  for (const [d, its] of items) if (!have.has(d)) rows.push({ day: d, planned: 0, started: 0, missed: 0, sessions: 0, kinds: [...new Set(its.map((i) => i.kind))], counting: 0, review: 0, approved: 0, list: [], counters: [], approvers: [],
    lines: 0, counted: 0, sn_expected: 0, sn_found: 0, var_lines: 0, var_minus: 0, var_plus: 0, var_value: 0, reasons: 0, files: 0 } as unknown as (typeof rows)[number]);
  rows.sort((a, b) => b.day.localeCompare(a.day));
  return rows.map((x) => ({
    ...x, items: items.get(x.day) ?? [], var_value: cost ? Number(x.var_value) : null,
    counters: x.counters.map((id) => ({ id, name: N.get(id) ?? "—" })), approvers: x.approvers.map((id) => ({ id, name: N.get(id) ?? "—" })),
    status: !x.sessions && !x.planned && items.get(x.day)?.length ? "cancelled" : x.missed > 0 && !x.sessions ? "missed" : x.counting > 0 ? "counting" : x.review > 0 ? "review" : x.sessions > 0 && x.approved === x.sessions ? (x.missed > 0 ? "missed" : "approved") : x.sessions ? "review" : x.missed ? "missed" : "planned",
  }));
}

export async function loadDay(sb: SupabaseClient, branch: string, day: string, o: { cost: boolean; viewer: string | null; canApprove: boolean; signMinutes?: number }): Promise<DaySummary> {
  const from = new Date(`${day}T00:00:00+07:00`).toISOString(), to = new Date(Date.parse(from) + 86400_000).toISOString();
  const [br, ss, runs] = await Promise.all([
    sb.from("branches").select("id,name,name_th").eq("id", branch).maybeSingle(),
    sb.from("pos_count_sessions").select("id,count_no,status,count_kind,blind,mode,run_id,created_at,submitted_at,submitted_by,approved_at,approved_by,correction_id,corrects,reopen_reason").eq("branch_id", branch).neq("status", "cancelled").gte("created_at", from).lt("created_at", to).order("created_at").limit(50),
    sb.from("pos_count_runs").select("id,plan_id,session_id,due_at,status,history").eq("branch_id", branch).eq("run_date", day).neq("status", "cancelled"),
  ]);
  if (ss.error) throw new Error("อ่านรอบนับไม่สำเร็จ");
  const sessions = ss.data ?? [];
  const ids = sessions.map((s) => s.id as string);
  const [lines, photos] = ids.length ? await Promise.all([
    sb.from("pos_count_lines").select("session_id,product_id,sku,name,track_serial,expected_sns,snapshot_qty,sys1,sys2,final_sys,count1,count2,final_qty,count1_sns,count2_sns,variance,variance_value,skipped,skip_reason,needs_recount,sn_check,reason,count1_by,count1_at,count2_by,count2_at,scan_log,edited_after_submit").in("session_id", ids).order("sku").limit(20000),
    sb.from("pos_count_photos").select("id,session_id,product_id,path,mime,file_name,size_bytes,taken_by,taken_at").in("session_id", ids).is("deleted_at", null).order("taken_at").limit(5000),
  ]) : [{ data: [] as Record<string, unknown>[] }, { data: [] as Record<string, unknown>[] }];
  const L = (lines.data ?? []) as Record<string, unknown>[];
  const P = (photos.data ?? []) as Record<string, unknown>[];
  const planIds = [...new Set((runs.data ?? []).map((r) => r.plan_id as string))];
  const plans = planIds.length ? ((await sb.from("pos_count_plans").select("id,name").in("id", planIds)).data ?? []) : [];
  const PN = new Map(plans.map((p) => [p.id as string, p.name as string]));
  const runPlan = new Map((runs.data ?? []).map((r) => [r.id as string, PN.get(r.plan_id as string) ?? ""]));
  const N = await names(sb, [...sessions.flatMap((s) => [s.submitted_by, s.approved_by] as string[]), ...L.flatMap((l) => [l.count1_by, l.count2_by] as string[]), ...P.map((p) => p.taken_by as string)]);
  const counterIds = new Map<string, string[]>();
  for (const l of L) { const a = counterIds.get(l.session_id as string) ?? []; for (const k of ["count1_by", "count2_by"]) if (l[k] && !a.includes(l[k] as string)) a.push(l[k] as string); counterIds.set(l.session_id as string, a); }
  const hiddenOf = (s: Record<string, unknown>) => !!s.blind && (s.status === "counting" || s.status === "recount");
  const S: DaySession[] = sessions.map((s) => ({
    id: s.id as string, count_no: s.count_no as string, status: s.status as string, kind: (s.count_kind as string) ?? "sn", blind: !!s.blind, mode: s.mode as string, created_at: s.created_at as string,
    submitted_at: (s.submitted_at as string) ?? null, submitted_by_name: s.submitted_by ? N.get(s.submitted_by as string) ?? null : null, approved_at: (s.approved_at as string) ?? null,
    approved_by_name: s.approved_by ? N.get(s.approved_by as string) ?? null : null, plan_name: s.run_id ? runPlan.get(s.run_id as string) ?? "" : "",
    reopen_reason: (s.reopen_reason as string) ?? null, correction_no: null, corrects_no: null,
    counter_ids: counterIds.get(s.id as string) ?? [], counters: (counterIds.get(s.id as string) ?? []).map((x) => N.get(x) ?? "—"), hidden: hiddenOf(s),
  }));
  // รอบแก้ไข (0165): ชื่อเลขรอบที่เชื่อมกัน
  const links = [...new Set(sessions.flatMap((x) => [x.correction_id, x.corrects]).filter(Boolean))] as string[];
  const LN = new Map(links.length ? ((await sb.from("pos_count_sessions").select("id,count_no").in("id", links)).data ?? []).map((x) => [x.id as string, x.count_no as string]) : []);
  for (const x of S) { const raw = sessions.find((y) => y.id === x.id)!; x.correction_no = raw.correction_id ? LN.get(raw.correction_id as string) ?? null : null; x.corrects_no = raw.corrects ? LN.get(raw.corrects as string) ?? null : null; }
  const SM = new Map(S.map((s) => [s.id, s]));
  const pids = [...new Set(L.map((l) => l.product_id as string))];
  const IMG = new Map<string, string>();
  for (let i = 0; i < pids.length; i += 500) for (const p of (await sb.from("products").select("id,image_url").in("id", pids.slice(i, i + 500))).data ?? []) if (p.image_url) IMG.set(p.id as string, p.image_url as string);
  const fileCount = new Map<string, number>();
  for (const p of P) if (p.product_id) { const k = `${p.session_id}:${p.product_id}`; fileCount.set(k, (fileCount.get(k) ?? 0) + 1); }
  const num = (v: unknown) => (v == null ? null : Number(v));
  const DL: DayLine[] = L.map((l) => {
    const sess = SM.get(l.session_id as string)!;
    const hidden = sess.hidden;
    const expected = num(l.final_sys ?? l.sys2 ?? l.sys1 ?? l.snapshot_qty);
    const counted = l.skipped ? null : num(l.final_qty ?? l.count2 ?? l.count1);
    let sn: DayLine["sn"] = null;
    if (l.track_serial) {
      const chk = (l.sn_check ?? null) as { sn: string; verdict: string; ref?: string }[] | null;
      if (chk && chk.length) {
        sn = { expected: chk.filter((c) => c.verdict === "match" || c.verdict === "missing").length, found: chk.filter((c) => c.verdict === "match").length,
          missing: chk.filter((c) => c.verdict === "missing").map((c) => c.sn), extra: chk.filter((c) => c.verdict !== "match" && c.verdict !== "missing").map((c) => ({ sn: c.sn, verdict: c.verdict, ref: c.ref ?? null })) };
      } else {
        const exp = (l.expected_sns ?? []) as string[], got = ((l.count2_sns ?? l.count1_sns ?? []) as string[]);
        sn = { expected: exp.length, found: got.filter((x) => exp.includes(x)).length, missing: exp.filter((x) => !got.includes(x)), extra: got.filter((x) => !exp.includes(x)).map((x) => ({ sn: x, verdict: "extra" })) };
      }
      if (hidden) sn = { expected: 0, found: sn.found, missing: [], extra: [] };
    }
    const diff = hidden || counted == null ? null : l.variance != null ? Number(l.variance) : expected != null ? counted - expected : null;
    const by = (l.count2_by ?? l.count1_by) as string | null;
    const round2 = sess.status === "recount";
    // แก้ได้จนกว่าจะอนุมัติ: นับอยู่ · นับซ้ำ (เฉพาะรายการที่ต้องนับซ้ำ) · รออนุมัติ (เฉพาะสินค้าไม่มี SN — 0165)
    const editable = sess.status === "counting" || (round2 && !!l.needs_recount) || (sess.status === "review" && !l.track_serial);
    const sns = ((round2 && l.needs_recount ? l.count2_sns : l.count2_sns ?? l.count1_sns) ?? []) as string[];
    return {
      image: IMG.get(l.product_id as string) ?? null, cur: num(sess.status === "review" ? (l.final_qty ?? l.count2 ?? l.count1) : round2 && l.needs_recount ? l.count2 : l.count1), edited: !!l.edited_after_submit, sns: l.track_serial ? sns : [], sn_expected_list: l.track_serial && !hidden ? ((l.expected_sns ?? []) as string[]) : [], editable, session_status: sess.status, round2,
      session_id: l.session_id as string, count_no: sess.count_no, product_id: l.product_id as string, sku: l.sku as string, name: l.name as string, track_serial: !!l.track_serial, hidden,
      expected: hidden ? null : expected, counted, diff, value: o.cost && !hidden && l.variance_value != null ? Number(l.variance_value) : null, skipped: !!l.skipped, skip_reason: (l.skip_reason as string) ?? null,
      needs_recount: !!l.needs_recount, sn, reason: l.reason ? { code: (l.reason as { code: string }).code, text: (l.reason as { text: string }).text } : null,
      by: by ? N.get(by) ?? null : null, at: ((l.count2_at ?? l.count1_at) as string) ?? null, files: fileCount.get(`${l.session_id}:${l.product_id}`) ?? 0, scans: ((l.scan_log ?? []) as unknown[]).length,
    };
  });
  const signed = P.length ? await sb.storage.from("count-evidence").createSignedUrls(P.map((p) => p.path as string), (o.signMinutes ?? 60) * 60) : { data: [] as { signedUrl: string }[] };
  const files: DayFile[] = P.map((p, i) => ({ id: p.id as string, session_id: p.session_id as string, product_id: (p.product_id as string) ?? null, mime: (p.mime as string) ?? null, file_name: (p.file_name as string) ?? null,
    size_bytes: p.size_bytes == null ? null : Number(p.size_bytes), url: (signed.data?.[i] as { signedUrl?: string } | undefined)?.signedUrl ?? null, taken_by_name: p.taken_by ? N.get(p.taken_by as string) ?? null : null, taken_at: p.taken_at as string }));
  const vis = DL.filter((l) => !l.hidden && !l.skipped);
  const missed = (runs.data ?? []).filter((r) => !r.session_id && Date.parse(r.due_at as string) < Date.now() && !((r.history ?? []) as { event?: string }[]).some((h) => h?.event === "auto_skip")).length;
  const ai: DaySummary["ai"] = [];
  for (const s of S) {
    if (s.hidden || !["review", "recount", "approved"].includes(s.status)) continue;
    const c: CountAi | null = await cachedCountAi(sb, s.id).catch(() => null);
    if (!c) continue;
    ai.push({ session_id: s.id, count_no: s.count_no, generated_at: c.generated_at, stale: !!c.stale, summary: c.summary, next_steps: c.next_steps,
      top: c.products.slice(0, 6).map((p) => ({ sku: p.sku, name: p.name, diff: p.diff, cause: p.cause, likelihood: p.likelihood })) });
  }
  return {
    branch: { id: branch, name: ((br.data?.name_th as string) || (br.data?.name as string)) ?? "" }, day, sessions: S, lines: DL, files, ai,
    kpi: { lines: DL.length, counted: DL.filter((l) => l.skipped || l.counted != null).length, var_lines: vis.filter((l) => (l.diff ?? 0) !== 0).length,
      minus: vis.reduce((a, l) => a + Math.max(0, -(l.diff ?? 0)), 0), plus: vis.reduce((a, l) => a + Math.max(0, l.diff ?? 0), 0),
      value: o.cost ? vis.reduce((a, l) => a + (l.value ?? 0), 0) : null, sn_expected: DL.reduce((a, l) => a + (l.sn?.expected ?? 0), 0), sn_found: DL.reduce((a, l) => a + (l.sn?.found ?? 0), 0),
      reasons: DL.filter((l) => l.reason).length, files: files.length, missed, planned: (runs.data ?? []).length },
  };
}
