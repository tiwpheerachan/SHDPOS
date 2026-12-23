// =====================================================================
// คู่มือ & การเรียนรู้ — ฝั่งเซิร์ฟเวอร์
//   ผู้เรียน = person_key: อีเมลตัวเล็ก หรือ "emp:<employee_id>" (เข้าด้วย PIN)
//   กลุ่มการเรียน: หัวหน้าหลายคน × สมาชิกหลายคน · กลุ่มผูกแบรนด์ได้
//   ขอบเขตการมองเห็น: เจ้าของกิจการ/ซูเปอร์แอดมิน = ทุกกลุ่ม · guide.manage = ทุกกลุ่มในแบรนด์ที่ตัวเองดูได้ · หัวหน้า = กลุ่มที่ตัวเองเป็นหัวหน้า
//   งานที่กำหนด (assignment): ทั้งบริษัท (all/role/person — guide.manage) หรือของกลุ่ม (ทั้งกลุ่ม/บางคน — หัวหน้ากลุ่ม)
//   ตั้งค่าสอบต่องาน: เกณฑ์ผ่าน · จำนวนข้อ · สลับข้อ/ตัวเลือก · จับเวลา · จำกัดครั้ง · ไม่ผ่านต้องเรียนใหม่ · ช่วงวันเริ่ม-สิ้นสุด
//   รอบสอบ (session) เก็บลำดับข้อ/ตัวเลือกไว้ฝั่งเซิร์ฟเวอร์ — เบราว์เซอร์ไม่เห็นเฉลยจนส่ง
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SsoSessionProfile, AppAuthz } from "@/lib/sso/types";
import { builtinQuestions } from "@/lib/guide/quiz";
import { topicById } from "@/lib/guide/registry";
import { exercisesForTopic, pxKey } from "@/lib/guide/practice/registry";
import type { T3 } from "@/lib/guide/types";

type SB = SupabaseClient;
export const DEFAULT_PASS = 80;
/** จำนวนข้อต่อครั้ง: null = ทุกข้อในบท */
export const DEFAULT_COUNT: number | null = null;
export const todayTH = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export function personOf(profile: SsoSessionProfile): { key: string; name: string } | null {
  const key = profile.email ? profile.email.trim().toLowerCase() : profile.pin_employee_id ? `emp:${profile.pin_employee_id}` : "";
  return key ? { key, name: profile.name || profile.email || key } : null;
}

export type Group = { id: string; name: string; description: string | null; brand_id: string | null; active: boolean; created_by: string | null; created_at: string };
export type Member = { group_id: string; person_key: string; role: "leader" | "member"; added_by: string | null; added_at: string };
export type Assignment = {
  id: string; title: string; group_id: string | null; target_type: "all" | "role" | "person" | "group"; targets: string[]; topics: string[];
  pass_pct: number; require_quiz: boolean; start_date: string | null; due_date: string | null; active: boolean;
  question_count: number | null; shuffle_questions: boolean; shuffle_choices: boolean; time_limit_min: number | null; max_attempts: number | null; relearn_on_fail: boolean; require_practice: boolean;
  /** เกณฑ์รายบท (ทับเกณฑ์ภาพรวม) */
  topic_rules?: Record<string, { pass_pct?: number | null; min_correct?: number | null }> | null;
  created_by: string | null; created_at: string; updated_at: string;
};

// ── ขอบเขตของผู้ใช้ ──────────────────────────────────────────────
export type Scope = {
  manageAll: boolean; owner: boolean; brandScope: string[] | null;
  groups: Group[]; members: Member[];
  led: Set<string>; memberOf: Set<string>; visible: Set<string>;
  canManageGroup: (gid: string | null) => boolean;
  /** คนที่ฉันเป็นผู้ประเมิน (0172) */
  evaluees: Set<string>;
  /** ฉันดูผลการเรียน/สอบ/ภาคปฏิบัติของคนนี้ได้ไหม: ตัวเอง · เจ้าของ · ผู้ดูแลทั้งบริษัท · หัวหน้ากลุ่มของเขา · ผู้ประเมินของเขา */
  canSee: (person: string) => boolean;
  /** ตรวจข้อเขียนของคนนี้ได้ไหม (ไม่รวมตัวเอง ยกเว้นเจ้าของ) */
  canGrade: (person: string) => boolean;
};
export async function scopeFor(sb: SB, key: string, authz: AppAuthz, manage: boolean): Promise<Scope> {
  const [g, m, ev] = await Promise.all([sb.from("guide_groups").select("*").order("name"), sb.from("guide_group_members").select("*"), sb.from("guide_evaluators").select("learner_key").eq("evaluator_key", key)]);
  if (g.error) throw Error(g.error.message);
  const groups = (g.data ?? []) as Group[], members = (m.data ?? []) as Member[];
  const owner = !!authz.isSuperadmin || authz.role === "owner";
  const brandScope = owner || (authz.data_scope !== "brand" && !authz.brand_ids?.length) ? null : authz.brand_ids ?? [];
  const led = new Set(members.filter((x) => x.person_key === key && x.role === "leader").map((x) => x.group_id));
  const memberOf = new Set(members.filter((x) => x.person_key === key).map((x) => x.group_id));
  const visible = new Set<string>(led);
  if (manage) for (const gr of groups) if (!brandScope || (gr.brand_id && brandScope.includes(gr.brand_id))) visible.add(gr.id);
  const evaluees = new Set<string>((ev.data ?? []).map((x) => x.learner_key as string));
  const inMyGroups = (p: string, memberOnly = false) => members.some((x) => x.person_key === p && visible.has(x.group_id) && (!memberOnly || x.role === "member"));
  const all = owner || (manage && !brandScope);
  return { manageAll: manage, owner, brandScope, groups, members, led, memberOf, visible, evaluees,
    canManageGroup: (gid) => (gid ? visible.has(gid) : manage),
    canSee: (p) => p === key || all || inMyGroups(p) || evaluees.has(p),
    canGrade: (p) => (p === key ? owner : all || inMyGroups(p, true) || evaluees.has(p)) };
}

// ── งานที่ใช้กับคนนี้ ────────────────────────────────────────────
export function appliesTo(a: Assignment, key: string, role: string, members: Member[]) {
  if (!a.active) return false;
  if (a.group_id) {
    const inGroup = members.some((m) => m.group_id === a.group_id && m.person_key === key && m.role === "member");
    if (!inGroup) return false;
    return a.target_type === "group" || (a.target_type === "person" && a.targets.includes(key));
  }
  return a.target_type === "all" || (a.target_type === "role" && a.targets.includes(role)) || (a.target_type === "person" && a.targets.includes(key));
}
export const started = (a: Assignment, today = todayTH()) => !a.start_date || a.start_date <= today;

export async function allAssignments(sb: SB): Promise<Assignment[]> {
  const r = await sb.from("guide_assignments").select("*").order("created_at", { ascending: false });
  if (r.error) throw Error(r.error.message);
  return (r.data ?? []) as Assignment[];
}

/** ตั้งค่าสอบของบทนี้สำหรับคนนี้ = รวมงานที่กำหนดให้ (เข้มสุด) · ไม่มีงาน = ค่าเริ่มต้น (เรียนเอง) */
export function settingsFor(assigns: Assignment[], topicId: string) {
  const a = assigns.filter((x) => x.topics.includes(topicId) && started(x));
  const nn = (v: (number | null)[]) => { const f = v.filter((x): x is number => x != null); return f.length ? Math.min(...f) : null; };
  return {
    assigned: a.length > 0,
    pass_pct: a.length ? Math.max(...a.map((x) => x.topic_rules?.[topicId]?.pass_pct ?? x.pass_pct)) : DEFAULT_PASS,
    min_correct: (() => { const v = a.map((x) => x.topic_rules?.[topicId]?.min_correct).filter((n): n is number => typeof n === "number" && n > 0); return v.length ? Math.max(...v) : null; })(),
    // งานใดงานหนึ่งให้สอบทุกข้อ (null) → ทุกข้อ · ไม่งั้นใช้จำนวนมากที่สุดที่ตั้งไว้
    question_count: !a.length || a.some((x) => x.question_count == null) ? null : Math.max(...a.map((x) => x.question_count as number)),
    shuffle_questions: a.length ? a.some((x) => x.shuffle_questions) : true,
    shuffle_choices: a.length ? a.some((x) => x.shuffle_choices) : true,
    time_limit_min: nn(a.map((x) => x.time_limit_min)),
    max_attempts: nn(a.map((x) => x.max_attempts)),
    relearn_on_fail: a.some((x) => x.relearn_on_fail),
    due_date: a.map((x) => x.due_date).filter(Boolean).sort()[0] ?? null,
  };
}

/** ผ่านเกณฑ์ไหม: % ถึงเกณฑ์ และ (ถ้าตั้ง) ตอบถูกอย่างน้อย min_correct ข้อ (ไม่เกินจำนวนข้อที่สอบ) */
export function meets(st: { pass_pct: number; min_correct?: number | null }, pct: number, score: number, total?: number) {
  const need = st.min_correct ? Math.min(st.min_correct, total ?? st.min_correct) : 0;
  return pct >= st.pass_pct && score >= need;
}

// ── ข้อสอบ ───────────────────────────────────────────────────────
type DbQ = { id: string; topic_id: string; group_id: string | null; type: "single" | "written" | null; points: number | null; rubric: T3 | null; q: T3; choices: T3[]; answer: number; explain: T3 | null; active: boolean };
export type FullQ = { id: string; type: "single" | "order" | "written"; q: T3; choices: T3[]; answer: number; explain: T3; source: "builtin" | "custom"; group_id: string | null; points: number; rubric: T3 | null };
/** ข้อสอบของบท: มาตรฐาน + ของบริษัท (ไม่มีกลุ่ม) + ของกลุ่มที่คนนี้อยู่ — มีเฉลย ใช้ฝั่งเซิร์ฟเวอร์เท่านั้น */
export async function questionPool(sb: SB, topicId: string, groupIds: string[]): Promise<FullQ[]> {
  const r = await sb.from("guide_questions").select("id,topic_id,group_id,type,points,rubric,q,choices,answer,explain,active").eq("topic_id", topicId).eq("active", true).order("created_at");
  if (r.error) throw Error(r.error.message);
  const custom = ((r.data ?? []) as DbQ[]).filter((q) => !q.group_id || groupIds.includes(q.group_id));
  return [
    ...builtinQuestions(topicId).map((q): FullQ => q.type === "order"
      ? { id: q.id, type: "order", q: q.q, choices: q.items, answer: -1, explain: q.explain, source: "builtin", group_id: null, points: 1, rubric: null }
      : { id: q.id, type: "single", q: q.q, choices: q.choices, answer: q.answer, explain: q.explain, source: "builtin", group_id: null, points: 1, rubric: null }),
    ...custom.map((q): FullQ => ({ id: q.id, type: q.type === "written" ? "written" : "single", points: q.type === "written" ? Math.max(1, q.points ?? 1) : 1, rubric: q.rubric ?? null, q: q.q, choices: q.choices, answer: q.answer, explain: q.explain ?? (["", "", ""] as unknown as T3), source: "custom" as const, group_id: q.group_id })),
  ];
}
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export type QuizGate = { ok: true } | { ok: false; code: "relearn" | "max_attempts" | "no_questions" | "pending"; message: string };
/** ตรวจก่อนเริ่มสอบ: ครบจำนวนครั้ง · ไม่ผ่านต้องเรียนใหม่ก่อน */
export async function quizGate(sb: SB, key: string, topicId: string, st: ReturnType<typeof settingsFor>): Promise<QuizGate> {
  const [att, prog] = await Promise.all([
    sb.from("guide_attempts").select("passed,pct,score,total,created_at,status").eq("person_key", key).eq("topic_id", topicId).eq("kind", "quiz").order("created_at", { ascending: false }).limit(200),
    sb.from("guide_progress").select("completed_at").eq("person_key", key).eq("topic_id", topicId).maybeSingle(),
  ]);
  if ((att.data ?? []).some((a) => a.status === "pending")) return { ok: false, code: "pending", message: "ครั้งก่อนมีข้อเขียนรอหัวหน้าตรวจ — รอผลตรวจก่อนแล้วจึงสอบใหม่" };
  const list = att.data ?? [];
  const everPassed = list.some((a) => meets(st, Number(a.pct), Number(a.score), Number(a.total)));
  if (st.max_attempts != null && !everPassed && list.length >= st.max_attempts)
    return { ok: false, code: "max_attempts", message: `สอบครบ ${st.max_attempts} ครั้งแล้ว — ติดต่อหัวหน้าเพื่อเปิดสอบเพิ่ม` };
  const last = list[0];
  if (st.relearn_on_fail && last && !meets(st, Number(last.pct), Number(last.score), Number(last.total))) {
    const done = prog.data?.completed_at as string | null | undefined;
    if (!done || done < (last.created_at as string)) return { ok: false, code: "relearn", message: "ครั้งก่อนยังไม่ผ่าน — กลับไปเรียนบทนี้ใหม่ให้จบก่อน แล้วจึงสอบอีกครั้ง" };
  }
  return { ok: true };
}

/** เริ่มรอบสอบ: สุ่ม/สลับตามตั้งค่า เก็บลำดับไว้ฝั่งเซิร์ฟเวอร์ — คืนข้อสอบที่ไม่มีเฉลย */
export async function startSession(sb: SB, key: string, topicId: string, groupIds: string[], st: ReturnType<typeof settingsFor>) {
  const pool = await questionPool(sb, topicId, groupIds);
  if (!pool.length) return null;
  const picked = (st.shuffle_questions ? shuffle(pool) : pool).slice(0, st.question_count == null ? pool.length : Math.max(1, st.question_count));
  // ข้อเรียงลำดับ: สลับเสมอ (ไม่ให้ออกมาเรียงถูกอยู่แล้ว)
  const scramble = (n: number) => { let o = shuffle([...Array(n).keys()]); for (let k = 0; k < 5 && o.every((v, i) => v === i); k++) o = shuffle(o); return o; };
  const qs = picked.map((q) => ({ q, order: q.type === "written" ? [] : q.type === "order" ? scramble(q.choices.length) : st.shuffle_choices ? shuffle(q.choices.map((_, i) => i)) : q.choices.map((_, i) => i) }));
  const ins = await sb.from("guide_quiz_sessions").insert({ person_key: key, topic_id: topicId, questions: qs.map((x) => ({ id: x.q.id, order: x.order })), pass_pct: st.pass_pct, time_limit_min: st.time_limit_min, min_correct: st.min_correct ? Math.min(st.min_correct, qs.length) : null }).select("id,started_at").single();
  if (ins.error) throw Error(ins.error.message);
  return { session_id: ins.data.id as string, started_at: ins.data.started_at as string, expires_at: null as string | null, questions: qs.map((x) => ({ id: x.q.id, type: x.q.type, q: x.q.q, choices: x.order.map((i) => x.q.choices[i]), points: x.q.points })) };
}

/** กด "เริ่มทำ" → เริ่มจับเวลา (ครั้งเดียว) */
export async function beginSession(sb: SB, key: string, sessionId: string) {
  const s = await sb.from("guide_quiz_sessions").select("person_key,time_limit_min,begun_at,expires_at,submitted_at").eq("id", sessionId).maybeSingle();
  if (!s.data || s.data.person_key !== key || s.data.submitted_at) return null;
  if (s.data.begun_at) return { expires_at: s.data.expires_at as string | null };
  const now = Date.now(); const lim = s.data.time_limit_min as number | null;
  const expires_at = lim ? new Date(now + lim * 60_000).toISOString() : null;
  await sb.from("guide_quiz_sessions").update({ begun_at: new Date(now).toISOString(), expires_at }).eq("id", sessionId);
  return { expires_at };
}

/** ส่งคำตอบ (ตำแหน่งตามที่แสดง) → ตรวจ + บันทึก · เกินเวลา 60 วินาทีขึ้นไป = ไม่รับ */
export async function submitSession(sb: SB, key: string, name: string, sessionId: string, answers: Record<string, number | number[] | string>, groupIds: string[]) {
  const s = await sb.from("guide_quiz_sessions").select("*").eq("id", sessionId).maybeSingle();
  if (!s.data || s.data.person_key !== key) return { error: "ไม่พบรอบสอบนี้", status: 404 } as const;
  if (s.data.submitted_at) return { error: "รอบสอบนี้ส่งไปแล้ว", status: 409 } as const;
  if (s.data.time_limit_min && !s.data.begun_at) return { error: "ยังไม่ได้เริ่มจับเวลา", status: 409 } as const;
  if (s.data.expires_at && Date.now() > Date.parse(s.data.expires_at as string) + 60_000) return { error: "หมดเวลาสอบแล้ว — เริ่มรอบใหม่", status: 409 } as const;
  const topic = s.data.topic_id as string;
  const pool = new Map((await questionPool(sb, topic, groupIds)).map((q) => [q.id, q]));
  const review = (s.data.questions as { id: string; order: number[] }[]).filter((x) => pool.has(x.id)).map((x) => {
    const q = pool.get(x.id)!;
    if (q.type === "written") {
      // ข้อเขียน: เก็บคำตอบไว้ให้หัวหน้าตรวจ (ยังไม่มีคะแนน)
      const ans = typeof answers[x.id] === "string" ? String(answers[x.id]).trim().slice(0, 4000) : "";
      return { id: q.id, type: "written" as const, q: q.q, choices: [] as T3[], answer: -1, picked: -1, picked_order: [] as number[], correct: false, explain: q.explain, written: ans, max: q.points, rubric: q.rubric };
    }
    if (q.type === "order") {
      // คำตอบ = ลำดับตำแหน่งที่แสดง ตามที่ผู้สอบเรียง → แปลงเป็นลำดับเดิม ต้องได้ 0,1,2,… ครบ
      const raw = answers[x.id]; const arr = Array.isArray(raw) ? raw.map(Number) : [];
      const valid = arr.length === x.order.length && new Set(arr).size === arr.length && arr.every((v) => Number.isInteger(v) && v >= 0 && v < x.order.length);
      const orig = valid ? arr.map((v) => x.order[v]) : [];
      const correct = valid && orig.every((v, i) => v === i);
      return { id: q.id, type: "order" as const, q: q.q, choices: q.choices, answer: -1, picked: -1, picked_order: valid ? orig : [], correct, explain: q.explain };
    }
    const shown = Number(answers[x.id]); const picked = Number.isInteger(shown) && shown >= 0 && shown < x.order.length ? shown : -1;
    const correctShown = x.order.indexOf(q.answer);
    return { id: q.id, type: "single" as const, q: q.q, choices: x.order.map((i) => q.choices[i]), answer: correctShown, picked, picked_order: [] as number[], correct: picked === correctShown, explain: q.explain };
  });
  if (!review.length) return { error: "ข้อสอบในรอบนี้ถูกลบไปแล้ว — เริ่มรอบใหม่", status: 409 } as const;
  // คะแนนแบบมีน้ำหนัก: ปรนัย/เรียงลำดับ ข้อละ 1 · ข้อเขียนตามคะแนนเต็มที่ตั้ง (รอหัวหน้าตรวจ)
  const writtenItems = review.filter((x) => x.type === "written") as (typeof review[number] & { written: string; max: number; rubric: T3 | null })[];
  const autoCorrect = review.filter((x) => x.correct).length, autoPts = autoCorrect;
  const maxPts = review.reduce((a, x) => a + (x.type === "written" ? (x as { max: number }).max : 1), 0);
  const pending = writtenItems.length > 0;
  const score = autoCorrect, total = review.length, pct = Math.round((autoPts / maxPts) * 1000) / 10;
  const pass_pct = Number(s.data.pass_pct), min_correct = (s.data.min_correct as number | null) ?? null;
  const passed = !pending && meets({ pass_pct, min_correct }, pct, score, total);
  const seconds = Math.round((Date.now() - Date.parse((s.data.begun_at ?? s.data.started_at) as string)) / 1000);
  const [ins] = await Promise.all([
    sb.from("guide_attempts").insert({ person_key: key, person_name: name, topic_id: topic, score, total, pct, pass_pct, min_correct, passed, status: pending ? "pending" : "final", points: autoPts, max_points: maxPts,
      written: writtenItems.map((x) => ({ id: x.id, q: x.q, answer: x.written, max: x.max, rubric: x.rubric, points: null, comment: null })),
      answers: { ...Object.fromEntries(review.filter((x) => x.type !== "written").map((x) => [x.id, x.type === "order" ? x.picked_order : x.picked])), __auto: autoPts, __auto_correct: autoCorrect,
        // ภาพนิ่งของโจทย์/ตัวเลือก/คำตอบ ณ ตอนสอบ — ใช้แสดงเฉลยย้อนหลังให้ตรงเสมอ แม้คลังข้อสอบจะถูกแก้/เพิ่มทีหลัง
        __review: review.filter((x) => x.type !== "written").map((x) => ({ id: x.id, type: x.type, q: x.q, choices: x.choices, answer: x.answer, picked: x.picked, picked_order: x.picked_order, correct: x.correct, explain: x.explain })),
        __order: review.map((x) => x.id) }, session_id: sessionId, started_at: s.data.begun_at ?? s.data.started_at, seconds }).select("id").single(),
    sb.from("guide_quiz_sessions").update({ submitted_at: new Date().toISOString() }).eq("id", sessionId),
  ]);
  if (ins.error) throw Error(ins.error.message);
  // แนวคำตอบ (rubric) ของข้อเขียนให้ผู้ตรวจเห็นเท่านั้น — ไม่ส่งกลับให้ผู้สอบ
  return { attempt_id: ins.data.id as string, topic_id: topic, score, total, pct, pass_pct, min_correct, passed, pending, seconds, review: review.map((x) => { const { rubric: _r, ...rest } = x as typeof x & { rubric?: unknown }; void _r; return rest; }) };
}

/** เฉลยย้อนหลังของการสอบครั้งหนึ่ง — สร้างจากคำตอบที่บันทึกไว้ + ลำดับตัวเลือกที่สลับในรอบนั้น (เก็บในรอบสอบ)
 *  ข้อที่ถูกลบจากคลังภายหลัง = ข้าม · ข้อเขียน = คำตอบ + คะแนน/คอมเมนต์หัวหน้า (ไม่ส่งแนวคำตอบ) */
export async function reviewAttempt(sb: SB, attemptId: string, groupIds: string[]) {
  const a = await sb.from("guide_attempts").select("id,person_key,person_name,topic_id,kind,score,total,pct,pass_pct,min_correct,passed,status,answers,written,session_id,created_at,seconds,grader_name,graded_at").eq("id", attemptId).maybeSingle();
  if (!a.data) return { error: "ไม่พบผลสอบนี้", status: 404 } as const;
  if (a.data.kind && a.data.kind !== "quiz") return { error: "รายการนี้ไม่ใช่แบบทดสอบ", status: 400 } as const;
  const topic = a.data.topic_id as string;
  const ses = a.data.session_id ? await sb.from("guide_quiz_sessions").select("questions").eq("id", a.data.session_id as string).maybeSingle() : null;
  const order = new Map(((ses?.data?.questions ?? []) as { id: string; order: number[] }[]).map((x) => [x.id, x.order]));
  const pool = new Map((await questionPool(sb, topic, groupIds)).map((q) => [q.id, q]));
  const ans = (a.data.answers ?? {}) as Record<string, unknown>;
  const written = new Map(((a.data.written ?? []) as { id: string; q: T3; answer: string; max: number; points: number | null; comment: string | null }[]).map((w) => [w.id, w]));
  // มีภาพนิ่ง (สอบหลังเพิ่มฟีเจอร์นี้) → ใช้ตามนั้นตรง ๆ
  if (Array.isArray(ans.__review)) {
    const snap = new Map((ans.__review as { id: string }[]).map((x) => [x.id, x]));
    const ord = Array.isArray(ans.__order) ? (ans.__order as string[]) : [...snap.keys(), ...written.keys()];
    const review = ord.flatMap((id) => {
      const w = written.get(id);
      if (w) return [{ id, type: "written" as const, q: w.q, choices: [] as T3[], answer: -1, picked: -1, picked_order: [] as number[], correct: w.points != null && w.points === w.max, explain: ["", "", ""] as T3, written: w.answer, max: w.max, points: w.points, comment: w.comment }];
      const x = snap.get(id); return x ? [x] : [];
    });
    const { answers: _a, written: _w, ...meta } = a.data; void _a; void _w;
    return { attempt: meta, review, exact: true };
  }
  // ผลสอบเก่า (ก่อนมีภาพนิ่ง): สร้างจากคลังปัจจุบัน — ถ้าคลังถูกแก้หลังสอบ อาจไม่ตรง → แจ้งเตือน
  const ids = order.size ? [...order.keys()] : [...Object.keys(ans).filter((k) => !k.startsWith("__")), ...written.keys()];
  type RV = { id: string; type: "single" | "order" | "written"; q: T3; choices: T3[]; answer: number; picked: number; picked_order: number[]; correct: boolean; explain: T3; written?: string; max?: number; points?: number | null; comment?: string | null };
  const review = ids.flatMap((id): RV[] => {
    const w = written.get(id);
    if (w) return [{ id, type: "written" as const, q: w.q, choices: [] as T3[], answer: -1, picked: -1, picked_order: [] as number[], correct: w.points != null && w.points === w.max, explain: (pool.get(id)?.explain ?? ["", "", ""]) as T3, written: w.answer, max: w.max, points: w.points, comment: w.comment }];
    const q = pool.get(id); if (!q || q.type === "written") return [];
    const ord = order.get(id) ?? q.choices.map((_, i) => i);
    if (q.type === "order") {
      const po = Array.isArray(ans[id]) ? (ans[id] as unknown[]).map(Number) : [];
      return [{ id, type: "order" as const, q: q.q, choices: q.choices, answer: -1, picked: -1, picked_order: po, correct: po.length === q.choices.length && po.every((v, i) => v === i), explain: q.explain }];
    }
    const picked = Number.isInteger(Number(ans[id])) ? Number(ans[id]) : -1, correctShown = ord.indexOf(q.answer);
    return [{ id, type: "single" as const, q: q.q, choices: ord.map((i) => q.choices[i]), answer: correctShown, picked, picked_order: [] as number[], correct: picked === correctShown, explain: q.explain }];
  });
  const { answers: _a, written: _w, ...meta } = a.data; void _a; void _w;
  const autoCorrect = Number(ans.__auto_correct ?? NaN);
  const mismatch = Number.isFinite(autoCorrect) && review.filter((x) => x.type !== "written" && x.correct).length !== autoCorrect;
  return { attempt: meta, review, exact: false, mismatch };
}

/** หัวหน้าให้คะแนนข้อเขียน (ตรวจครั้งแรกหรือแก้ย้อนหลัง) → คำนวณคะแนน/% ใหม่ · ผ่านตามเกณฑ์ที่บันทึกไว้ในรอบนั้น · ครบทุกข้อ = final */
export async function gradeAttempt(sb: SB, attemptId: string, grades: Record<string, { points?: unknown; comment?: unknown }>, grader: { key: string; name: string }) {
  const a = await sb.from("guide_attempts").select("*").eq("id", attemptId).maybeSingle();
  if (!a.data) return { error: "ไม่พบผลสอบนี้", status: 404 } as const;
  const written = (a.data.written ?? []) as { id: string; q: T3; answer: string; max: number; rubric: T3 | null; points: number | null; comment: string | null }[];
  if (!written.length) return { error: "ผลสอบนี้ไม่มีข้อเขียน", status: 400 } as const;
  const next = written.map((w) => {
    const g = grades[w.id]; if (!g) return w;
    const p = g.points === "" || g.points == null ? w.points : Number(g.points);
    return { ...w, points: p == null || !Number.isFinite(p) ? null : Math.max(0, Math.min(w.max, Math.round(p * 2) / 2)), comment: typeof g.comment === "string" ? g.comment.trim().slice(0, 1000) || null : w.comment };
  });
  const done = next.every((w) => w.points != null);
  const ans = (a.data.answers ?? {}) as Record<string, unknown>;
  const auto = Number(ans.__auto ?? 0), autoCorrect = Number(ans.__auto_correct ?? 0);
  const pts = auto + next.reduce((s, w) => s + (w.points ?? 0), 0), max = Number(a.data.max_points) || 1;
  const pct = Math.round((pts / max) * 1000) / 10;
  const score = autoCorrect + next.filter((w) => w.points === w.max).length;
  const passed = done && meets({ pass_pct: Number(a.data.pass_pct), min_correct: (a.data.min_correct as number | null) ?? null }, pct, score, Number(a.data.total));
  const u = await sb.from("guide_attempts").update({ written: next, points: pts, pct, score, passed, status: done ? "final" : "pending", graded_by: grader.key, grader_name: grader.name, graded_at: new Date().toISOString() }).eq("id", attemptId);
  if (u.error) throw Error(u.error.message);
  return { ok: true, status: done ? "final" : "pending", pct, points: pts, max_points: max, passed, person_key: a.data.person_key as string };
}

/** รายชื่อคนในระบบ (พนักงาน + บัญชีที่ได้รับสิทธิ์) → person_key */
export const PEOPLE_EMP_COLS = "id,email,first_name,last_name,nickname,role,home_branch_id,status,photo_url,job_title";
export const PEOPLE_GRANT_COLS = "email,display_name,role,is_active,avatar_url";
export async function listPeople(sb: SB) {
  const [emps, grants, brs] = await Promise.all([
    sb.from("employees").select(PEOPLE_EMP_COLS).limit(5000),
    sb.from("app_user_grants").select(PEOPLE_GRANT_COLS).limit(5000),
    sb.from("branches").select("id,code"),
  ]);
  return peopleFromRows(emps.data ?? [], grants.data ?? [], brs.data ?? []);
}
/** รายชื่อคนจากแถวที่โหลดแล้ว (ใช้ร่วมกับผู้ที่โหลด employees/branches ไว้แล้ว — ไม่ต้องถามซ้ำ) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function peopleFromRows(emps: any[], grants: any[], brs: any[]) {
  const code = new Map(brs.map((b) => [b.id as string, b.code as string]));
  const out = new Map<string, { key: string; name: string; role: string; branch: string; active: boolean; avatar: string | null; title: string | null }>();
  for (const e of emps) {
    const key = e.email ? String(e.email).toLowerCase() : `emp:${e.id}`;
    const full = [e.first_name, e.last_name].filter(Boolean).join(" "), nick = String(e.nickname ?? "").trim();
    const name = (nick && full && nick !== full && !full.includes(nick) ? `${nick} · ${full}` : nick || full) || key;
    out.set(key, { key, name, role: String(e.role ?? "staff"), branch: e.home_branch_id ? code.get(e.home_branch_id as string) ?? "" : "", active: e.status !== "inactive" && e.status !== "terminated", avatar: (e.photo_url as string | null) ?? null, title: (e.job_title as string | null) ?? null });
  }
  for (const g of grants) {
    const key = String(g.email).toLowerCase();
    const cur = out.get(key);
    if (!cur) out.set(key, { key, name: (g.display_name as string) || key, role: String(g.role ?? "staff"), branch: "", active: g.is_active !== false, avatar: (g.avatar_url as string | null) ?? null, title: null });
    else if (!cur.avatar && g.avatar_url) cur.avatar = g.avatar_url as string;
  }
  return [...out.values()];
}

export const topicTitle = (id: string): T3 => topicById(id)?.title ?? [id, id, id];

/** อ่านครบทุกแถว (ฐานข้อมูลตัดที่ 1,000 แถวต่อคำขอ) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function pageAll<T>(q: (f: number, t: number) => any, cap = 60_000): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < cap; f += 1000) { const r = await q(f, f + 999); if (r.error) throw Error(r.error.message); out.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) break; }
  return out;
}

export type MemberIn = { person_key: string; role: "leader" | "member" };
/** รายชื่อใหม่ของกลุ่ม: ผู้ดูแล (guide.manage) แก้ได้ทั้งหมด · หัวหน้ากลุ่มเพิ่มได้ทั้งหัวหน้าและสมาชิก แต่ถอดหัวหน้าเดิมไม่ได้ */
export function mergeMembers(cur: MemberIn[], list: MemberIn[], manageAll: boolean): MemberIn[] {
  const leaders = cur.filter((m) => m.role === "leader");
  const next = new Map(list.map((m) => [m.person_key, m]));
  if (!manageAll || !list.some((m) => m.role === "leader")) for (const l of leaders) next.set(l.person_key, l);
  return [...next.values()];
}

/** รายงานความคืบหน้าของกลุ่ม (ใช้ทั้งหน้าผู้ดูแลและลิงก์แชร์เว็บ) — ชื่อ + บท + สถานะ + คะแนน (ไม่มีอีเมลเมื่อ publicView) */
export async function groupReport(sb: SB, groupIds: string[], opts: { publicView?: boolean; global?: boolean } = {}) {
  if (!groupIds.length && !opts.global) return { groups: [], rows: [], activity: [] };
  const [g, m, assigns, people] = await Promise.all([
    sb.from("guide_groups").select("id,name,brand_id").in("id", groupIds),
    sb.from("guide_group_members").select("group_id,person_key,role").in("group_id", groupIds),
    allAssignments(sb), listPeople(sb),
  ]);
  const members = (m.data ?? []) as Member[];
  const learnerSet = new Set(members.filter((x) => x.role === "member").map((x) => x.person_key));
  // ทั้งบริษัท (เจ้าของ/ผู้ดูแลทุกแบรนด์): รวมคนที่ถูกกำหนดด้วยงานระดับบริษัท + คนที่เคยเรียน/สอบ
  if (opts.global) {
    for (const a of assigns.filter((x) => !x.group_id && x.active)) for (const p of people) if (p.active && appliesTo(a, p.key, p.role, [])) learnerSet.add(p.key);
    const [pp, aa] = await Promise.all([pageAll<{ person_key: string }>((f, t) => sb.from("guide_progress").select("person_key").order("person_key").order("topic_id").range(f, t)), pageAll<{ person_key: string }>((f, t) => sb.from("guide_attempts").select("person_key").order("id").range(f, t))]);
    for (const r of [...pp, ...aa]) learnerSet.add(r.person_key as string);
  }
  const learners = [...learnerSet];
  const [prog, att] = await Promise.all([
    learners.length ? pageAll<unknown>((f, t) => sb.from("guide_progress").select("person_key,topic_id,status,last_step,steps,completed_at,updated_at").in("person_key", learners).order("person_key").order("topic_id").range(f, t)).then((data) => ({ data })) : Promise.resolve({ data: [] as unknown[] }),
    learners.length ? pageAll<unknown>((f, t) => sb.from("guide_attempts").select("person_key,topic_id,pct,score,total,passed,created_at,kind,status").in("person_key", learners).order("created_at", { ascending: false }).order("id").range(f, t)).then((data) => ({ data })) : Promise.resolve({ data: [] as unknown[] }),
  ]);
  const P = new Map(people.map((p) => [p.key, p]));
  const today = todayTH();
  const rows = learners.map((key) => {
    const p = P.get(key); const role = p?.role ?? "staff";
    const mine = assigns.filter((a) => appliesTo(a, key, role, members) && started(a, today) && (a.group_id ? groupIds.includes(a.group_id) : true));
    const topics = [...new Set(mine.flatMap((a) => a.topics))].filter((t) => topicById(t));
    const pr = new Map(((prog.data ?? []) as { person_key: string; topic_id: string; status: string; last_step: number; steps: number; completed_at: string | null; updated_at: string }[]).filter((x) => x.person_key === key).map((x) => [x.topic_id, x]));
    const at = ((att.data ?? []) as { person_key: string; topic_id: string; pct: number; score: number; total: number; passed: boolean; created_at: string }[]).filter((x) => x.person_key === key);
    const chapters = topics.map((t) => {
      const st = settingsFor(mine, t); const all = at.filter((x) => x.topic_id === t && (x as { kind?: string }).kind !== "practice");
      const pendingN = all.filter((x) => (x as { status?: string }).status === "pending").length; const tries = all.filter((x) => (x as { status?: string }).status !== "pending");
      const best = tries.length ? Math.max(...tries.map((x) => Number(x.pct))) : null;
      const learned = pr.get(t)?.status === "completed"; const passed = tries.some((x) => meets(st, Number(x.pct), Number(x.score), Number(x.total)));
      const exs = exercisesForTopic(t); const needPx = exs.length > 0 && mine.some((a) => a.topics.includes(t) && a.require_practice);
      const pxTries = at.filter((x) => exs.some((e) => x.topic_id === pxKey(e.id)));
      const practice = pxTries.length ? Math.max(...pxTries.map((x) => Number(x.pct))) : null;
      const practiced = !needPx || (practice != null && practice >= Math.max(st.pass_pct, ...exs.map((e) => e.pass_pct)));
      const done = learned && (!mine.some((a) => a.topics.includes(t) && a.require_quiz) || passed) && practiced;
      return { topic_id: t, learned, practice, need_practice: needPx, practiced, step: pr.get(t) ? `${(pr.get(t)!.last_step ?? 0) + 1}/${pr.get(t)!.steps}` : null, best, attempts: tries.length, last_pct: tries[0] ? Number(tries[0].pct) : null, passed, pending: pendingN, pass_pct: st.pass_pct, min_correct: st.min_correct, due: st.due_date, done, overdue: !done && !!st.due_date && st.due_date < today };
    });
    const selfStudy = [...new Set([...pr.keys(), ...at.map((x) => x.topic_id)])].filter((t) => !topics.includes(t) && topicById(t)).map((t) => {
      const tries = at.filter((x) => x.topic_id === t); const best = tries.length ? Math.max(...tries.map((x) => Number(x.pct))) : null;
      return { topic_id: t, learned: pr.get(t)?.status === "completed", best, attempts: tries.length };
    });
    const groupsOf = members.filter((x) => x.person_key === key && x.role === "member").map((x) => x.group_id);
    return { key: opts.publicView ? undefined : key, avatar: opts.publicView ? undefined : p?.avatar ?? null, name: p?.name ?? key.split("@")[0], role, branch: p?.branch ?? "", groups: groupsOf, chapters, selfStudy,
      required: chapters.length, done: chapters.filter((c) => c.done).length, learned: chapters.filter((c) => c.learned).length, passed: chapters.filter((c) => c.passed).length,
      overdue: chapters.filter((c) => c.overdue).length, avg: (() => { const s = chapters.map((c) => c.best).filter((x): x is number => x != null); return s.length ? Math.round((s.reduce((a, b) => a + b, 0) / s.length) * 10) / 10 : null; })(),
      last: [...pr.values()].map((x) => x.updated_at).concat(at.map((x) => x.created_at)).sort().pop() ?? null };
  }).sort((a, b) => b.overdue - a.overdue || (b.required - b.done) - (a.required - a.done) || a.name.localeCompare(b.name));
  // กิจกรรมรายวัน 90 วันล่าสุด (เวลาไทย): บทที่เรียนจบ · ครั้งที่สอบ/ฝึก · คนที่เข้ามาเรียน — สำหรับกราฟแนวโน้ม
  const dayTH = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 10);
  const from = dayTH(new Date(Date.now() - 89 * 86400_000).toISOString());
  const act = new Map<string, { learned: number; tests: number; who: Set<string> }>();
  const bump = (iso: string | null, k: "learned" | "tests", who: string) => { if (!iso) return; const d = dayTH(iso); if (d < from) return; const x = act.get(d) ?? { learned: 0, tests: 0, who: new Set<string>() }; x[k]++; x.who.add(who); act.set(d, x); };
  for (const x of (prog.data ?? []) as { person_key: string; completed_at: string | null }[]) bump(x.completed_at, "learned", x.person_key);
  for (const x of (att.data ?? []) as { person_key: string; created_at: string }[]) bump(x.created_at, "tests", x.person_key);
  const activity = [...act].map(([d, x]) => ({ d, learned: x.learned, tests: x.tests, people: x.who.size })).sort((a, b) => a.d.localeCompare(b.d));
  return { groups: (g.data ?? []) as { id: string; name: string; brand_id: string | null }[], rows, activity };
}

export type { AppAuthz };
