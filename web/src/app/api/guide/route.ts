// =====================================================================
// คู่มือ & การเรียนรู้แบบกลุ่ม
//   ผู้เรียน (guide.view):
//     GET  ?kind=me                         → ความคืบหน้า · คะแนน · งานที่ต้องเรียน (พร้อมตั้งค่าสอบ) · กลุ่มของฉัน · สิทธิ์จัดการ
//     GET  ?kind=quiz&topic=<id>            → เริ่มรอบสอบ (สุ่ม/สลับตามตั้งค่า · จับเวลา) — 409 relearn / max_attempts
//     POST {action:"progress", topic_id, step, start?, completed?}
//     POST {action:"submit", session_id, answers:{qid: ตำแหน่งที่แสดง}}
//     POST {action:"share", attempt_id}     → ลิงก์ใบผลสอบ /share/quiz/<token>
//   หัวหน้ากลุ่ม (กลุ่มที่ตัวเองนำ) / guide.manage (ทุกกลุ่มในแบรนด์ที่ดูได้ · เจ้าของ = ทั้งหมด):
//     GET  ?kind=admin[&group=<id>]          → กลุ่ม · สมาชิก · รายงานความคืบหน้า · งานที่กำหนด · ข้อสอบที่เพิ่มเอง
//     GET  ?kind=attempts&person=<key>      → ประวัติสอบรายคน (เฉพาะคนในกลุ่มที่เห็น)
//     GET  ?kind=questions&topic=<id>[&group=] → ข้อสอบของบท (มีเฉลย)
//     POST group_save / group_delete (guide.manage) · members_save (หัวหน้า: เพิ่มหัวหน้า/สมาชิก · guide.manage: รวมถึงถอดหัวหน้า)
//     POST assignment_save / assignment_delete · question_save / question_delete
//     POST report_share / report_unshare · GET ?kind=report_shares
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/server/same-origin";
import { allAssignments, appliesTo, gradeAttempt, reviewAttempt, groupReport, listPeople, meets, mergeMembers, personOf, quizGate, scopeFor, beginSession, settingsFor, startSession, started, submitSession, type Assignment } from "@/lib/server/guide";
import { topicById, GUIDE_TOPICS } from "@/lib/guide/registry";
import { builtinQuestions } from "@/lib/guide/quiz";
import { searchDirectory } from "@/lib/sso/central";
import { centralProfile } from "@/lib/server/person-photo";
import { EXERCISES, exerciseById, pxKey } from "@/lib/guide/practice/registry";
import { withCompression } from "@/lib/server/with-compression";

export const dynamic = "force-dynamic";
const reply = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
const T3OK = (x: unknown): x is [string, string, string] => Array.isArray(x) && x.length === 3 && x.every((s) => typeof s === "string") && !!(x[0] as string).trim();
const clip = (x: [string, string, string]) => x.map((s) => s.trim().slice(0, 600)) as [string, string, string];
const UUID = /^[0-9a-f-]{36}$/i;
const int = (v: unknown, lo: number, hi: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return { err: reply({ error: "กรุณาเข้าสู่ระบบ" }, 401) } as const;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "guide.view")) return { err: reply({ error: "ไม่มีสิทธิ์ใช้คู่มือ" }, 403) } as const;
  const me = personOf(profile);
  if (!me) return { err: reply({ error: "ไม่พบตัวตนผู้ใช้" }, 400) } as const;
  const sb = supabaseAdmin();
  const scope = await scopeFor(sb, me.key, authz, hasPerm(profile.email, authz, "guide.manage"));
  return { profile, authz, me, sb, scope } as const;
}

async function getHandler(req: NextRequest) {
  try {
    const c = await ctx(req); if ("err" in c) return c.err;
    const { sb, me, authz, scope } = c;
    const sp = req.nextUrl.searchParams, kind = sp.get("kind") ?? "me";
    const myGroups = [...scope.memberOf];

    if (kind === "me") {
      const [prog, att, assigns] = await Promise.all([
        sb.from("guide_progress").select("topic_id,status,last_step,steps,views,started_at,completed_at,updated_at").eq("person_key", me.key),
        sb.from("guide_attempts").select("id,topic_id,score,total,pct,pass_pct,passed,created_at,seconds,status,written,points,max_points,grader_name,graded_at").eq("person_key", me.key).order("created_at", { ascending: false }).limit(500),
        allAssignments(sb),
      ]);
      const best: Record<string, { pct: number; passed: boolean; at: string; attempts: number; attempt_id: string; last_pct: number; last_at: string }> = {};
      // ข้อเขียนที่รอหัวหน้าตรวจ (ยังไม่นับคะแนน) + ผลตรวจล่าสุดพร้อมคอมเมนต์
      const pending: Record<string, number> = {};
      const reviewed: { attempt_id: string; topic_id: string; pct: number; points: number; max_points: number; passed: boolean; grader: string | null; graded_at: string; items: { q: unknown; answer: string; points: number | null; max: number; comment: string | null }[] }[] = [];
      for (const a of att.data ?? []) {
        if (a.status === "pending") { pending[a.topic_id as string] = (pending[a.topic_id as string] ?? 0) + 1; continue; }
        if (a.graded_at && reviewed.length < 20) reviewed.push({ attempt_id: a.id as string, topic_id: a.topic_id as string, pct: Number(a.pct), points: Number(a.points), max_points: Number(a.max_points), passed: !!a.passed, grader: (a.grader_name as string) ?? null, graded_at: a.graded_at as string, items: ((a.written ?? []) as { q: unknown; answer: string; points: number | null; max: number; comment: string | null }[]).map((w) => ({ q: w.q, answer: w.answer, points: w.points, max: w.max, comment: w.comment })) });
      }
      for (const a of (att.data ?? []).filter((x) => x.status !== "pending")) {
        const t = a.topic_id as string, b = best[t], pct = Number(a.pct);
        if (!b) best[t] = { pct, passed: !!a.passed, at: a.created_at as string, attempts: 1, attempt_id: a.id as string, last_pct: pct, last_at: a.created_at as string };
        else { b.attempts++; b.passed ||= !!a.passed; if (pct > b.pct) Object.assign(b, { pct, at: a.created_at, attempt_id: a.id }); }
      }
      const mineAll = assigns.filter((a) => appliesTo(a, me.key, authz.role, scope.members));
      const mine = mineAll.filter((a) => started(a));
      const counts = await customCounts(sb, myGroups);
      const qcount = Object.fromEntries(GUIDE_TOPICS.map((t) => [t.id, builtinQuestions(t.id).length + (counts[t.id] ?? 0)]));
      // เกณฑ์ที่ใช้จริงต่อบท (ภาพรวม/รายบท · ข้อถูกขั้นต่ำ) และผ่านหรือยังตามเกณฑ์ปัจจุบัน
      const reqTopics = [...new Set(mine.flatMap((a) => a.topics))];
      const rules = Object.fromEntries(reqTopics.map((t) => { const st = settingsFor(mine, t); return [t, { pass_pct: st.pass_pct, min_correct: st.min_correct, question_count: st.question_count }]; }));
      for (const t of reqTopics) { const st = settingsFor(mine, t); const b = best[t]; if (b) b.passed = (att.data ?? []).some((x) => x.topic_id === t && meets(st, Number(x.pct), Number(x.score), Number(x.total))); }
      const gname = new Map(scope.groups.map((g) => [g.id, g.name]));
      return reply({
        person: me, progress: prog.data ?? [], best, qcount, rules, pending, reviewed,
        required: mine.map((a) => ({ id: a.id, title: a.title, group: a.group_id ? gname.get(a.group_id) ?? null : null, topics: a.topics.filter((t) => topicById(t)), pass_pct: a.pass_pct, require_quiz: a.require_quiz, require_practice: a.require_practice, start_date: a.start_date, due_date: a.due_date, time_limit_min: a.time_limit_min, max_attempts: a.max_attempts, relearn_on_fail: a.relearn_on_fail, question_count: a.question_count })),
        upcoming: mineAll.filter((a) => !started(a)).map((a) => ({ id: a.id, title: a.title, start_date: a.start_date, topics: a.topics.length })),
        groups: scope.groups.filter((g) => scope.memberOf.has(g.id)).map((g) => ({ id: g.id, name: g.name, role: scope.led.has(g.id) ? "leader" : "member" })),
        manage: scope.manageAll, lead: scope.led.size > 0, canAdmin: scope.manageAll || scope.led.size > 0, evaluator: scope.evaluees.size > 0,
      });
    }

    if (kind === "quiz") {
      const topic = sp.get("topic") ?? "";
      if (!topicById(topic)) return reply({ error: "ไม่พบบทนี้" }, 404);
      const mine = (await allAssignments(sb)).filter((a) => appliesTo(a, me.key, authz.role, scope.members));
      const st = settingsFor(mine, topic);
      const gate = await quizGate(sb, me.key, topic, st);
      if (!gate.ok) return reply({ error: gate.message, code: gate.code }, 409);
      const s = await startSession(sb, me.key, topic, myGroups, st);
      if (!s) return reply({ error: "บทนี้ยังไม่มีข้อสอบ", code: "no_questions" }, 404);
      const used = await sb.from("guide_attempts").select("id", { count: "exact", head: true }).eq("person_key", me.key).eq("topic_id", topic);
      return reply({ topic, ...s, pass_pct: st.pass_pct, min_correct: st.min_correct ? Math.min(st.min_correct, s.questions.length) : null, time_limit_min: st.time_limit_min, max_attempts: st.max_attempts, attempts_used: used.count ?? 0, relearn_on_fail: st.relearn_on_fail, assigned: st.assigned });
    }

    if (kind === "my_evaluees") {
      // คนที่ฉันเป็นผู้ประเมิน: ความคืบหน้า · ผลสอบดีสุดรายบท · ผลภาคปฏิบัติรายแบบฝึก · ข้อเขียนรอตรวจ
      const keys = [...scope.evaluees];
      if (!keys.length) return reply({ rows: [] });
      const [people, prog, att] = await Promise.all([
        listPeople(sb),
        sb.from("guide_progress").select("person_key,topic_id,status").in("person_key", keys),
        sb.from("guide_attempts").select("id,person_key,topic_id,kind,pct,passed,status,seconds,created_at").in("person_key", keys).order("created_at", { ascending: false }).limit(5000),
      ]);
      const pm = new Map(people.map((x) => [x.key, x]));
      const names = new Map(((await sb.from("guide_evaluators").select("learner_key,learner_name").eq("evaluator_key", me.key)).data ?? []).map((x) => [x.learner_key as string, x.learner_name as string | null]));
      const rows = keys.map((k) => {
        const mine = (att.data ?? []).filter((a) => a.person_key === k);
        const best = (kind: string) => {
          const m = new Map<string, { topic_id: string; best_pct: number; passed: boolean; best_id: string; last_id: string; attempts: number; last_at: string }>();
          for (const a of mine.filter((x) => x.kind === kind)) {
            const t = a.topic_id as string, cur = m.get(t);
            if (!cur) m.set(t, { topic_id: t, best_pct: Number(a.pct), passed: !!a.passed, best_id: a.id as string, last_id: a.id as string, attempts: 1, last_at: a.created_at as string });
            else { cur.attempts++; if (Number(a.pct) > cur.best_pct) { cur.best_pct = Number(a.pct); cur.best_id = a.id as string; } if (a.passed) cur.passed = true; }
          }
          return [...m.values()];
        };
        const p = pm.get(k);
        return {
          person_key: k, name: p?.name || names.get(k) || k, avatar: p?.avatar ?? null, title: p?.title ?? null, branch: p?.branch ?? "",
          learned: (prog.data ?? []).filter((x) => x.person_key === k && x.status === "completed").length,
          started: (prog.data ?? []).filter((x) => x.person_key === k).length,
          quizzes: best("quiz"), practice: best("practice"),
          pending_written: mine.filter((a) => a.kind === "quiz" && a.status === "pending").length,
          last_at: mine[0]?.created_at ?? null,
        };
      });
      return reply({ rows });
    }
    // ข้อมูลที่ตรวจสิทธิ์รายคนเองแล้ว (canSee) เปิดให้ทุกคน · ข้อเขียนรอตรวจเปิดให้ผู้ประเมินด้วย · ที่เหลือเฉพาะหัวหน้ากลุ่ม/ผู้ดูแล
    const selfChecked = ["attempts", "attempt_review", "practice_review", "practice_board"].includes(kind) || (kind === "reviews" && scope.evaluees.size > 0);
    if (!scope.manageAll && !scope.led.size && !selfChecked) return reply({ error: "เฉพาะหัวหน้ากลุ่มหรือผู้มีสิทธิ์จัดการการเรียน" }, 403);
    const gq = sp.get("group");
    const groupIds = gq && gq !== "all" ? (scope.visible.has(gq) ? [gq] : []) : [...scope.visible];

    if (kind === "admin") {
      const [rep, assigns, qs, people, shares] = await Promise.all([
        groupReport(sb, groupIds, { global: scope.manageAll && (!gq || gq === "all") && !scope.brandScope }), allAssignments(sb),
        sb.from("guide_questions").select("id,topic_id,group_id,q,choices,answer,explain,active,created_by,created_at").order("created_at", { ascending: false }),
        listPeople(sb),
        sb.from("guide_report_shares").select("token,group_id,title,created_by,expires_at,revoked_at,created_at").is("revoked_at", null).order("created_at", { ascending: false }),
      ]);
      const vis = (gid: string | null) => (gid ? groupIds.includes(gid) : scope.manageAll && (!gq || gq === "all"));
      const counts = await customCounts(sb, groupIds);
      // สมาชิกที่ยังไม่มีบัญชีในแอป: ชื่อ รูป ตำแหน่ง จากระบบกลาง (เฉพาะกลุ่มที่คนนี้เห็น)
      const inApp = new Set(people.map((p) => p.key));
      const outside = [...new Set(scope.members.filter((m) => scope.visible.has(m.group_id) && !inApp.has(m.person_key)).map((m) => m.person_key))].slice(0, 60);
      const guests = (await Promise.all(outside.map(async (key) => { const p = await centralProfile(key); return p ? { key, name: p.name || key, email: key, avatar: p.avatar_url ?? null, title: p.job_title ?? null, dept: p.departments?.[0] ?? null, branch: "", role: "", in_app: false } : null; }))).filter((x) => x !== null);
      const G = new Map(guests.map((x) => [x.key, x]));
      for (const row of rep.rows) { const x = row.key ? G.get(row.key) : undefined; if (x) { row.name = x.name; row.avatar = x.avatar; } }
      return reply({
        guests,
        groups: scope.groups.filter((g) => scope.visible.has(g.id)).map((g) => ({ ...g, members: scope.members.filter((m) => m.group_id === g.id), canEdit: scope.manageAll, isLeader: scope.led.has(g.id) })),
        report: rep, assignments: assigns.filter((a) => vis(a.group_id)), questions: (qs.data ?? []).filter((q) => vis(q.group_id as string | null)),
        people, shares: (shares.data ?? []).filter((s) => (s.group_id ? scope.visible.has(s.group_id as string) : scope.manageAll)),
        manageAll: scope.manageAll, owner: scope.owner, brandScope: scope.brandScope,
        qcount: Object.fromEntries(GUIDE_TOPICS.map((t) => [t.id, { builtin: builtinQuestions(t.id).length, custom: counts[t.id] ?? 0 }])),
      });
    }
    if (kind === "people_search") {
      // ค้นหาคนด้วยชื่อ/อีเมล/ตำแหน่ง/สาขา: คนในระบบ + ระบบกลาง (SSO/Lark) — มีรูปโปรไฟล์และตำแหน่ง (หัวหน้ากลุ่มใช้ได้ ไม่ต้องเป็นแอดมิน)
      const q = (sp.get("q") ?? "").trim().slice(0, 80);
      if (q.length < 2) return reply({ items: [] });
      const t = q.toLowerCase();
      const [people, dir] = await Promise.all([listPeople(sb), searchDirectory(q, 20).catch(() => [])]);
      const items = new Map<string, { key: string; name: string; email: string | null; avatar: string | null; title: string | null; dept: string | null; branch: string; role: string; in_app: boolean }>();
      for (const p of people) if (p.active && `${p.name} ${p.key} ${p.branch} ${p.title ?? ""}`.toLowerCase().includes(t))
        items.set(p.key, { key: p.key, name: p.name, email: p.key.includes("@") ? p.key : null, avatar: p.avatar, title: p.title, dept: null, branch: p.branch, role: p.role, in_app: true });
      for (const d of dir) {
        if (!d.email) continue; const key = d.email.toLowerCase(); const cur = items.get(key);
        const dept = d.departments?.[0] ?? null;
        if (cur) { cur.avatar ||= d.avatar_url ?? null; cur.title ||= d.job_title ?? null; cur.dept ||= dept; }
        else items.set(key, { key, name: d.name || key, email: d.email, avatar: d.avatar_url ?? null, title: d.job_title ?? null, dept, branch: "", role: "", in_app: people.some((p) => p.key === key) });
      }
      return reply({ items: [...items.values()].slice(0, 40) });
    }
    if (kind === "reviews") {
      // ข้อเขียนให้ตรวจ: คนในกลุ่มที่ดูแล (เจ้าของ/ผู้ดูแลไม่จำกัดแบรนด์ = ทุกคน) · status=pending (รอตรวจ) | graded (ตรวจแล้ว แก้ย้อนหลังได้)
      const want = sp.get("status") === "graded" ? "graded" : "pending";
      let q = sb.from("guide_attempts").select("id,person_key,person_name,topic_id,score,total,pct,pass_pct,min_correct,passed,status,points,max_points,written,grader_name,graded_at,created_at").eq("kind", "quiz").neq("written", "[]").order("created_at", { ascending: want === "pending" }).limit(300);
      q = want === "pending" ? q.eq("status", "pending") : q.eq("status", "final").not("graded_at", "is", null);
      const r = await q; if (r.error) throw Error(r.error.message);
      const all = scope.owner || (scope.manageAll && !scope.brandScope);
      const allowed = new Set([...scope.members.filter((m) => m.role === "member" && groupIds.includes(m.group_id)).map((m) => m.person_key), ...scope.evaluees]);
      const people = new Map((await listPeople(sb)).map((p) => [p.key, p]));
      return reply({ items: (r.data ?? []).filter((x) => all || allowed.has(x.person_key as string)).map((x) => ({ ...x, avatar: people.get(x.person_key as string)?.avatar ?? null, title: people.get(x.person_key as string)?.title ?? null, branch: people.get(x.person_key as string)?.branch ?? "", display: people.get(x.person_key as string)?.name ?? x.person_name })) });
    }
    if (kind === "attempts") {
      const rawP = (sp.get("person") ?? "").toLowerCase(), person = rawP === "me" ? me.key : rawP;
      const allowed = scope.canSee(person);
      if (!allowed) return reply({ error: "ไม่มีสิทธิ์ดูคนนี้" }, 403);
      const r = await sb.from("guide_attempts").select("id,topic_id,score,total,pct,pass_pct,passed,created_at,seconds,share_token").eq("person_key", person).eq("kind", "quiz").order("created_at", { ascending: false }).limit(300);
      const topicF = sp.get("topic");
      if (topicF && r.data) r.data = r.data.filter((x) => x.topic_id === topicF);
      if (r.error) throw Error(r.error.message);
      return reply({ attempts: r.data ?? [] });
    }
    if (kind === "evaluators") {
      // ใครประเมินใคร: ผู้ดูแลทั้งบริษัทเห็นทั้งหมด · หัวหน้ากลุ่มเห็นเฉพาะที่ผู้ถูกประเมินอยู่ในกลุ่มที่ดูแล
      const r = await sb.from("guide_evaluators").select("*").order("created_at", { ascending: false }).limit(2000);
      if (r.error) throw Error(r.error.message);
      const everyone = scope.owner || (scope.manageAll && !scope.brandScope);
      const mine = new Set(scope.members.filter((m) => scope.visible.has(m.group_id)).map((m) => m.person_key));
      const people = new Map((await listPeople(sb)).map((x) => [x.key, x]));
      const face = (k: string, n: string | null) => ({ name: people.get(k)?.name || n || k, avatar: people.get(k)?.avatar ?? null, title: people.get(k)?.title ?? null });
      return reply({ rows: (r.data ?? []).filter((x) => everyone || mine.has(x.learner_key as string)).map((x) => ({
        id: x.id, evaluator_key: x.evaluator_key, learner_key: x.learner_key, created_by: x.created_by, created_at: x.created_at,
        evaluator: face(x.evaluator_key as string, x.evaluator_name as string | null), learner: face(x.learner_key as string, x.learner_name as string | null) })) });
    }
    if (kind === "practice_board") {
      // ผลภาคปฏิบัติของคนที่ฉันดูได้ (เจ้าของ/ผู้ดูแลทั้งหมด = ทุกคน · หัวหน้ากลุ่ม = สมาชิกกลุ่มที่เห็น · คนทั่วไป = ของตัวเอง)
      const everyone = scope.owner || (scope.manageAll && !scope.brandScope);
      const people = new Set<string>([me.key, ...scope.members.filter((m) => scope.visible.has(m.group_id)).map((m) => m.person_key), ...scope.evaluees]);
      let q = sb.from("guide_attempts").select("id,person_key,person_name,topic_id,score,total,pct,pass_pct,passed,seconds,created_at,mode:answers->>mode").eq("kind", "practice").order("created_at", { ascending: false }).limit(5000);
      if (!everyone) q = q.in("person_key", [...people]);
      const r = await q;
      if (r.error) throw Error(r.error.message);
      type Row = { person_key: string; person_name: string; exercise_id: string; attempts: number; exams: number; fails: number; best_pct: number; passed: boolean; last_pct: number; last_at: string; last_id: string; best_id: string; avg_seconds: number | null; first_pass_try: number | null };
      const by = new Map<string, Row & { _secs: number[]; _order: { pct: number; passed: boolean }[] }>();
      for (const a of r.data ?? []) {
        const ex = String(a.topic_id).replace(/^px:/, ""); const k = `${a.person_key}|${ex}`;
        const x = by.get(k) ?? { person_key: a.person_key as string, person_name: (a.person_name as string) || (a.person_key as string), exercise_id: ex, attempts: 0, exams: 0, fails: 0, best_pct: -1, passed: false, last_pct: Number(a.pct), last_at: a.created_at as string, last_id: a.id as string, best_id: a.id as string, avg_seconds: null, first_pass_try: null, _secs: [], _order: [] };
        x.attempts++; if (a.mode === "exam") x.exams++; if (!a.passed) x.fails++;
        if (Number(a.pct) > x.best_pct) { x.best_pct = Number(a.pct); x.best_id = a.id as string; }
        if (a.passed) x.passed = true;
        if (a.seconds != null) x._secs.push(Number(a.seconds));
        x._order.unshift({ pct: Number(a.pct), passed: !!a.passed }); // เก่า → ใหม่
        by.set(k, x);
      }
      const rows = [...by.values()].map(({ _secs, _order, ...x }) => ({ ...x, avg_seconds: _secs.length ? Math.round(_secs.reduce((s, v) => s + v, 0) / _secs.length) : null,
        first_pass_try: (() => { const i = _order.findIndex((o) => o.passed); return i < 0 ? null : i + 1; })() }));
      return reply({ rows, exercises: EXERCISES.map((e) => ({ id: e.id, title: e.title, pass_pct: e.pass_pct, minutes: e.minutes })) });
    }
    if (kind === "practice_review") {
      // รายละเอียดการทำแบบฝึก 1 ครั้ง: ตอบอะไรรายขั้น + ไทม์ไลน์การกระทำ (เจ้าของเอง หรือหัวหน้าที่เห็นคนนี้)
      const id = sp.get("id") ?? "";
      const a = await sb.from("guide_attempts").select("id,person_key,person_name,topic_id,score,total,pct,pass_pct,passed,seconds,answers,created_at").eq("id", id).eq("kind", "practice").maybeSingle();
      if (!a.data) return reply({ error: "ไม่พบผลนี้" }, 404);
      const person = a.data.person_key as string;
      if (!scope.canSee(person)) return reply({ error: "ไม่มีสิทธิ์ดูผลนี้" }, 403);
      const hist = await sb.from("guide_attempts").select("id,pct,passed,seconds,created_at,mode:answers->>mode").eq("person_key", person).eq("topic_id", a.data.topic_id).eq("kind", "practice").order("created_at", { ascending: false }).limit(50);
      return reply({ attempt: a.data, history: hist.data ?? [] });
    }
    if (kind === "attempt_review") {
      // เฉลยรายข้อของการสอบย้อนหลัง: เจ้าของผลสอบเอง หรือหัวหน้าที่เห็นคนนี้ (สิทธิ์เดียวกับดูประวัติ)
      const id = sp.get("id") ?? "";
      const own = await sb.from("guide_attempts").select("person_key").eq("id", id).maybeSingle();
      if (!own.data) return reply({ error: "ไม่พบผลสอบนี้" }, 404);
      const person = own.data.person_key as string;
      const allowed = scope.canSee(person);
      if (!allowed) return reply({ error: "ไม่มีสิทธิ์ดูผลสอบนี้" }, 403);
      const out = await reviewAttempt(sb, id, [...new Set([...scope.memberOf, ...scope.visible])]);
      if ("error" in out) return reply({ error: out.error }, out.status);
      return reply(out);
    }
    if (kind === "questions") {
      const topic = sp.get("topic") ?? "";
      if (!topicById(topic)) return reply({ error: "ไม่พบบทนี้" }, 404);
      const r = await sb.from("guide_questions").select("id,topic_id,group_id,type,points,rubric,q,choices,answer,explain,active,created_by,created_at").eq("topic_id", topic).order("created_at");
      return reply({ builtin: builtinQuestions(topic), custom: (r.data ?? []).filter((q) => (q.group_id ? scope.visible.has(q.group_id as string) : true)) });
    }
    return reply({ error: "kind ไม่ถูกต้อง" }, 400);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : String(e) }, 500); }
}

async function customCounts(sb: ReturnType<typeof supabaseAdmin>, groupIds: string[]) {
  const r = await sb.from("guide_questions").select("topic_id,group_id").eq("active", true).limit(20000);
  const m: Record<string, number> = {};
  for (const x of r.data ?? []) if (!x.group_id || groupIds.includes(x.group_id as string)) m[x.topic_id as string] = (m[x.topic_id as string] ?? 0) + 1;
  return m;
}

export async function POST(req: NextRequest) {
  try {
    if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
    const c = await ctx(req); if ("err" in c) return c.err;
    const { sb, me, scope, profile } = c;
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    const by = profile.email || me.key;

    if (action === "progress") {
      const topic = String(body.topic_id ?? ""); const t = topicById(topic);
      if (!t) return reply({ error: "ไม่พบบทนี้" }, 404);
      const step = Math.max(0, Math.min(t.steps.length - 1, Number(body.step) || 0)), completed = !!body.completed;
      const cur = await sb.from("guide_progress").select("status,last_step,views,completed_at").eq("person_key", me.key).eq("topic_id", topic).maybeSingle();
      const was = cur.data;
      const row = { person_key: me.key, topic_id: topic, person_name: me.name, steps: t.steps.length, updated_at: new Date().toISOString(),
        last_step: completed ? t.steps.length - 1 : Math.max(step, was?.last_step ?? 0), status: completed || was?.status === "completed" ? "completed" : "started",
        completed_at: completed ? new Date().toISOString() : was?.completed_at ?? null, views: (was?.views ?? 0) + (body.start || !was ? 1 : 0) };
      const r = await sb.from("guide_progress").upsert(row, { onConflict: "person_key,topic_id" });
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }
    if (action === "begin") {
      const sid = String(body.session_id ?? "");
      if (!UUID.test(sid)) return reply({ error: "รอบสอบไม่ถูกต้อง" }, 400);
      const r = await beginSession(sb, me.key, sid);
      if (!r) return reply({ error: "ไม่พบรอบสอบนี้" }, 404);
      return reply(r);
    }
    if (action === "submit") {
      const sid = String(body.session_id ?? "");
      if (!UUID.test(sid)) return reply({ error: "รอบสอบไม่ถูกต้อง" }, 400);
      const answers = body.answers && typeof body.answers === "object" ? (body.answers as Record<string, number | number[] | string>) : {};
      const r = await submitSession(sb, me.key, me.name, sid, answers, [...scope.memberOf]);
      if ("error" in r) return reply({ error: r.error }, r.status);
      return reply(r);
    }
    if (action === "practice_submit") {
      // แบบฝึกจำลอง: ตรวจในเบราว์เซอร์ (ไม่มีข้อมูลจริง) — เก็บคะแนนเพื่อติดตามการฝึก
      const ex = exerciseById(String(body.exercise_id ?? ""));
      if (!ex) return reply({ error: "ไม่พบแบบฝึกนี้" }, 404);
      const total = int(body.total, 1, 200), score = int(body.score, 0, 200);
      if (total == null || score == null || score > total) return reply({ error: "คะแนนไม่ถูกต้อง" }, 400);
      const mine = (await allAssignments(sb)).filter((a) => appliesTo(a, me.key, c.authz.role, scope.members));
      const pass = Math.max(ex.pass_pct, ...mine.filter((a) => a.require_practice && a.topics.some((t) => ex.topics.includes(t))).map((a) => a.pass_pct));
      const pct = Math.round((score / total) * 1000) / 10;
      // คำตอบรายขั้น (ตอบอะไร/ที่ถูกคืออะไร) + การกระทำบนหน้าจอจำลอง (พิมพ์/เลือก/กด + เวลา) — ตัดความยาวกันข้อมูลบวม
      const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : v == null ? null : String(v).slice(0, n));
      const details = (Array.isArray(body.details) ? body.details.slice(0, 100) : []).map((d: Record<string, unknown>) => ({
        label: str(d?.label, 200), ok: !!d?.ok, answer: str(d?.answer, 300), expect: str(d?.expect, 300), hint: str(d?.hint, 300) }));
      const events = (Array.isArray(body.events) ? body.events.slice(0, 250) : []).map((e: Record<string, unknown>) => ({
        s: Math.max(0, Math.min(36000, Number(e?.s) || 0)), k: ["type", "pick", "click"].includes(String(e?.k)) ? String(e?.k) : "click", t: str(e?.t, 80) ?? "", v: str(e?.v, 120) ?? undefined }));
      const mode = body.mode === "exam" ? "exam" : "practice";
      const seconds = int(body.seconds, 0, 36000);
      const ins = await sb.from("guide_attempts").insert({ person_key: me.key, person_name: me.name, topic_id: pxKey(ex.id), kind: "practice", score, total, pct, pass_pct: pass, passed: pct >= pass, seconds, answers: { details, events, mode, seed: int(body.seed, 0, 2e9) } }).select("id").single();
      if (ins.error) throw Error(ins.error.message);
      return reply({ ok: true, attempt_id: ins.data.id, pct, passed: pct >= pass, pass_pct: pass });
    }
    if (action === "share") {
      const id = String(body.attempt_id ?? "");
      const a = await sb.from("guide_attempts").select("id,person_key,share_token").eq("id", id).maybeSingle();
      const canOther = a.data && scope.canSee(a.data.person_key as string);
      if (!a.data || (a.data.person_key !== me.key && !canOther)) return reply({ error: "ไม่พบผลสอบนี้" }, 404);
      let token = a.data.share_token as string | null;
      if (!token) { token = crypto.randomBytes(12).toString("base64url"); const u = await sb.from("guide_attempts").update({ share_token: token }).eq("id", id); if (u.error) throw Error(u.error.message); }
      return reply({ token, path: `/share/quiz/${token}` });
    }

    if (!scope.manageAll && !scope.led.size && !(action === "review_grade" && scope.evaluees.size)) return reply({ error: "เฉพาะหัวหน้ากลุ่ม ผู้ประเมิน หรือผู้มีสิทธิ์จัดการการเรียน" }, 403);

    // ── ผู้ประเมินรายคน (0172) ──
    if (action === "evaluator_add" || action === "evaluator_remove") {
      const everyone = scope.owner || (scope.manageAll && !scope.brandScope);
      const mine = new Set(scope.members.filter((m) => scope.visible.has(m.group_id)).map((m) => m.person_key));
      const canFor = (learner: string) => everyone || mine.has(learner);
      if (action === "evaluator_remove") {
        const id = String(body.id ?? ""); if (!UUID.test(id)) return reply({ error: "รายการไม่ถูกต้อง" }, 400);
        const row = await sb.from("guide_evaluators").select("learner_key").eq("id", id).maybeSingle();
        if (!row.data) return reply({ error: "ไม่พบรายการนี้" }, 404);
        if (!canFor(row.data.learner_key as string)) return reply({ error: "ไม่มีสิทธิ์แก้ผู้ประเมินของคนนี้" }, 403);
        const d = await sb.from("guide_evaluators").delete().eq("id", id); if (d.error) throw Error(d.error.message);
        return reply({ ok: true });
      }
      const KEY = /^(emp:[0-9a-f-]{36}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i;
      const ev = String(body.evaluator_key ?? "").trim().toLowerCase();
      if (!KEY.test(ev)) return reply({ error: "เลือกผู้ประเมินให้ถูกต้อง" }, 400);
      const learners = (Array.isArray(body.learners) ? body.learners : []).slice(0, 200)
        .map((x: { key?: unknown; name?: unknown }) => ({ key: String(x?.key ?? "").trim().toLowerCase(), name: typeof x?.name === "string" ? x.name.slice(0, 120) : null }))
        .filter((x: { key: string }) => KEY.test(x.key) && x.key !== ev);
      if (!learners.length) return reply({ error: "เลือกผู้ถูกประเมินอย่างน้อย 1 คน (ไม่ใช่ตัวผู้ประเมินเอง)" }, 400);
      const denied = learners.filter((x: { key: string }) => !canFor(x.key));
      if (denied.length) return reply({ error: `ไม่มีสิทธิ์กำหนดผู้ประเมินให้ ${denied.map((x: { name: string | null; key: string }) => x.name || x.key).join(", ")} (ต้องอยู่ในกลุ่มที่คุณดูแล)` }, 403);
      const evName = typeof body.evaluator_name === "string" ? body.evaluator_name.slice(0, 120) : null;
      const up = await sb.from("guide_evaluators").upsert(learners.map((x: { key: string; name: string | null }) => ({ evaluator_key: ev, evaluator_name: evName, learner_key: x.key, learner_name: x.name, created_by: by })),
        { onConflict: "evaluator_key,learner_key", ignoreDuplicates: true });
      if (up.error) throw Error(up.error.message);
      return reply({ ok: true, added: learners.length });
    }

    // ── ตรวจข้อเขียน ──
    if (action === "review_grade") {
      const id = String(body.attempt_id ?? "");
      if (!UUID.test(id)) return reply({ error: "ผลสอบไม่ถูกต้อง" }, 400);
      const a = await sb.from("guide_attempts").select("person_key").eq("id", id).maybeSingle();
      if (!a.data) return reply({ error: "ไม่พบผลสอบนี้" }, 404);
      const pk = a.data.person_key as string;
      if (pk === me.key && !scope.owner) return reply({ error: "ตรวจคำตอบของตัวเองไม่ได้" }, 403);
      if (!scope.canGrade(pk)) return reply({ error: "ไม่มีสิทธิ์ตรวจของคนนี้ (ต้องเป็นหัวหน้ากลุ่มหรือผู้ประเมินของเขา)" }, 403);
      const grades = body.grades && typeof body.grades === "object" ? (body.grades as Record<string, { points?: unknown; comment?: unknown }>) : {};
      const r = await gradeAttempt(sb, id, grades, { key: me.key, name: me.name });
      if ("error" in r) return reply({ error: r.error }, r.status as number);
      return reply(r);
    }

    // ── กลุ่ม & สมาชิก ──
    if (action === "group_save") {
      if (!scope.manageAll) return reply({ error: "สร้าง/แก้กลุ่มได้เฉพาะผู้มีสิทธิ์จัดการการเรียน" }, 403);
      const g = body.group ?? {};
      const name = String(g.name ?? "").trim().slice(0, 80);
      if (!name) return reply({ error: "ตั้งชื่อกลุ่ม" }, 400);
      const brand = g.brand_id && UUID.test(String(g.brand_id)) ? String(g.brand_id) : null;
      if (scope.brandScope && (!brand || !scope.brandScope.includes(brand))) return reply({ error: "เลือกแบรนด์ที่อยู่ในสิทธิ์ของคุณ" }, 403);
      if (g.id && !scope.visible.has(String(g.id))) return reply({ error: "ไม่มีสิทธิ์แก้กลุ่มนี้" }, 403);
      const row = { name, description: String(g.description ?? "").slice(0, 300) || null, brand_id: brand, active: g.active !== false, updated_at: new Date().toISOString() };
      const r = g.id ? await sb.from("guide_groups").update(row).eq("id", g.id).select("id").single() : await sb.from("guide_groups").insert({ ...row, created_by: by }).select("id").single();
      if (r.error) throw Error(r.error.message);
      if (!g.id) {
        // ผู้สร้างไม่ต้องเป็นหัวหน้าเอง: ใช้หัวหน้าที่เลือกมา · ไม่ได้เลือกใคร = ผู้สร้างเป็นหัวหน้าให้ก่อน (กลุ่มต้องมีหัวหน้าเสมอ)
        const ld = [...new Set((Array.isArray(g.leaders) ? g.leaders : []).map((x: unknown) => String(x ?? "").trim().toLowerCase()).filter(Boolean))].slice(0, 100) as string[];
        const m = await sb.from("guide_group_members").upsert((ld.length ? ld : [me.key]).map((k) => ({ group_id: r.data.id, person_key: k, role: "leader", added_by: by })), { onConflict: "group_id,person_key" });
        if (m.error) { await sb.from("guide_groups").delete().eq("id", r.data.id); throw Error(m.error.message); }
      }
      return reply({ ok: true, id: r.data.id });
    }
    if (action === "group_delete") {
      const id = String(body.id ?? "");
      if (!scope.manageAll || !scope.visible.has(id)) return reply({ error: "ไม่มีสิทธิ์ลบกลุ่มนี้" }, 403);
      const r = await sb.from("guide_groups").delete().eq("id", id); if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }
    if (action === "members_save") {
      // แทนที่รายชื่อของกลุ่ม: หัวหน้ากลุ่มเพิ่มหัวหน้า/สมาชิกและเอาสมาชิกออกได้ · ถอดหัวหน้าได้เฉพาะ guide.manage
      const gid = String(body.group_id ?? "");
      if (!scope.visible.has(gid)) return reply({ error: "ไม่มีสิทธิ์จัดการกลุ่มนี้" }, 403);
      const list = (Array.isArray(body.members) ? body.members : []).map((m: { person_key?: string; role?: string }) => ({ person_key: String(m.person_key ?? "").trim().toLowerCase(), role: m.role === "leader" ? "leader" : "member" }))
        .filter((m: { person_key: string }) => m.person_key).slice(0, 2000) as { person_key: string; role: "leader" | "member" }[];
      // อ่านหัวหน้าปัจจุบันจากฐานข้อมูล (กลุ่มที่เพิ่งสร้าง: ผู้สร้างเป็นหัวหน้าอัตโนมัติ)
      const fresh = await sb.from("guide_group_members").select("person_key,role,added_by").eq("group_id", gid);
      if (fresh.error) throw Error(fresh.error.message);
      const cur = (fresh.data ?? []) as { person_key: string; role: "leader" | "member"; added_by: string | null }[];
      const uniq = mergeMembers(cur, list, scope.manageAll);
      if (!uniq.some((m) => m.role === "leader")) return reply({ error: "กลุ่มต้องมีหัวหน้าอย่างน้อย 1 คน" }, 400);
      // บันทึกรายชื่อใหม่ก่อน แล้วค่อยเอาคนที่ไม่อยู่แล้วออก — ถ้าสะดุดกลางทาง กลุ่มจะไม่ว่าง
      const ins = await sb.from("guide_group_members").upsert(uniq.map((m) => ({ group_id: gid, person_key: m.person_key, role: m.role, added_by: cur.find((c) => c.person_key === m.person_key)?.added_by ?? by })), { onConflict: "group_id,person_key" });
      if (ins.error) throw Error(ins.error.message);
      const gone = cur.filter((c) => !uniq.some((m) => m.person_key === c.person_key)).map((c) => c.person_key);
      for (let i = 0; i < gone.length; i += 100) { const del = await sb.from("guide_group_members").delete().eq("group_id", gid).in("person_key", gone.slice(i, i + 100)); if (del.error) throw Error(del.error.message); }
      return reply({ ok: true, count: uniq.length });
    }

    // ── งานที่กำหนด ──
    if (action === "assignment_save") {
      const a = body.assignment as Partial<Assignment>;
      const gid = a?.group_id ? String(a.group_id) : null;
      if (!scope.canManageGroup(gid)) return reply({ error: gid ? "ไม่มีสิทธิ์กำหนดการเรียนของกลุ่มนี้" : "งานระดับบริษัทกำหนดได้เฉพาะผู้มีสิทธิ์จัดการการเรียน" }, 403);
      if (a?.id) { const old = await sb.from("guide_assignments").select("group_id").eq("id", a.id).maybeSingle(); if (!old.data || !scope.canManageGroup((old.data.group_id as string) ?? null)) return reply({ error: "ไม่มีสิทธิ์แก้งานนี้" }, 403); }
      const topics = (Array.isArray(a?.topics) ? a.topics : []).filter((t) => topicById(String(t))).map(String);
      const tt = String(a?.target_type ?? "");
      if (!a?.title?.trim() || !topics.length) return reply({ error: "กรอกชื่อและเลือกบทอย่างน้อย 1 บท" }, 400);
      if (gid ? !["group", "person"].includes(tt) : !["all", "role", "person"].includes(tt)) return reply({ error: "เลือกผู้ต้องเรียนไม่ถูกต้อง" }, 400);
      let targets = tt === "all" || tt === "group" ? [] : (Array.isArray(a.targets) ? a.targets : []).map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 2000);
      if (gid && tt === "person") { const mem = new Set(scope.members.filter((m) => m.group_id === gid && m.role === "member").map((m) => m.person_key)); targets = targets.filter((t) => mem.has(t)); }
      if ((tt === "role" || tt === "person") && !targets.length) return reply({ error: "เลือกตำแหน่งหรือรายชื่อผู้ต้องเรียนอย่างน้อย 1" }, 400);
      const d = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
      const row = { title: a.title.trim().slice(0, 120), group_id: gid, target_type: tt, targets, topics, pass_pct: int(a.pass_pct, 1, 100) ?? 80, require_quiz: a.require_quiz !== false,
        start_date: d(a.start_date), due_date: d(a.due_date), active: a.active !== false, question_count: a.question_count == null || (a.question_count as unknown) === "" ? null : int(a.question_count, 1, 100),
        shuffle_questions: a.shuffle_questions !== false, shuffle_choices: a.shuffle_choices !== false, time_limit_min: a.time_limit_min ? int(a.time_limit_min, 1, 240) : null,
        max_attempts: a.max_attempts ? int(a.max_attempts, 1, 50) : null, relearn_on_fail: a.relearn_on_fail !== false, require_practice: !!a.require_practice,
        // เกณฑ์รายบท: เฉพาะบทที่เลือก · % 1–100 · ข้อถูกขั้นต่ำ 1–50 (ว่าง = ใช้เกณฑ์ภาพรวม)
        topic_rules: Object.fromEntries(Object.entries((a.topic_rules ?? {}) as Record<string, { pass_pct?: unknown; min_correct?: unknown }>).filter(([t]) => topics.includes(t)).map(([t, r]) => [t, { pass_pct: r?.pass_pct != null && r.pass_pct !== "" ? int(r.pass_pct, 1, 100) : null, min_correct: r?.min_correct != null && r.min_correct !== "" ? int(r.min_correct, 1, 50) : null }]).filter(([, r]) => (r as { pass_pct: number | null; min_correct: number | null }).pass_pct != null || (r as { pass_pct: number | null; min_correct: number | null }).min_correct != null)),
        updated_at: new Date().toISOString() };
      if (row.start_date && row.due_date && row.start_date > row.due_date) return reply({ error: "วันเริ่มต้องไม่เกินวันกำหนดส่ง" }, 400);
      const r = a.id ? await sb.from("guide_assignments").update(row).eq("id", a.id).select("id").single() : await sb.from("guide_assignments").insert({ ...row, created_by: by }).select("id").single();
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, id: r.data.id });
    }
    if (action === "assignment_delete") {
      const old = await sb.from("guide_assignments").select("group_id").eq("id", String(body.id ?? "")).maybeSingle();
      if (!old.data || !scope.canManageGroup((old.data.group_id as string) ?? null)) return reply({ error: "ไม่มีสิทธิ์ลบงานนี้" }, 403);
      const r = await sb.from("guide_assignments").delete().eq("id", String(body.id)); if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }

    // ── ข้อสอบ (ของบริษัท = ไม่มีกลุ่ม · ของกลุ่ม = ใช้เฉพาะสมาชิกกลุ่มนั้น) ──
    if (action === "question_save") {
      const q = body.question ?? {};
      const gid = q.group_id ? String(q.group_id) : null;
      if (!scope.canManageGroup(gid)) return reply({ error: gid ? "ไม่มีสิทธิ์เพิ่มข้อสอบให้กลุ่มนี้" : "ข้อสอบระดับบริษัทเพิ่มได้เฉพาะผู้มีสิทธิ์จัดการการเรียน" }, 403);
      if (q.id) { const old = await sb.from("guide_questions").select("group_id").eq("id", q.id).maybeSingle(); if (!old.data || !scope.canManageGroup((old.data.group_id as string) ?? null)) return reply({ error: "ไม่มีสิทธิ์แก้ข้อนี้" }, 403); }
      if (!topicById(String(q.topic_id ?? ""))) return reply({ error: "เลือกบท" }, 400);
      const written = q.type === "written";
      const choices = written ? [] : Array.isArray(q.choices) ? q.choices.filter(T3OK).map(clip) : [];
      if (!T3OK(q.q)) return reply({ error: "กรอกคำถาม (ภาษาไทยจำเป็น)" }, 400);
      if (!written && (choices.length < 2 || choices.length > 5)) return reply({ error: "กรอกตัวเลือก 2–5 ข้อ" }, 400);
      const answer = written ? 0 : Number(q.answer);
      if (!written && (!Number.isInteger(answer) || answer < 0 || answer >= choices.length)) return reply({ error: "เลือกคำตอบที่ถูก" }, 400);
      const row = { topic_id: String(q.topic_id), group_id: gid, type: written ? "written" : "single", points: written ? int(q.points, 1, 20) ?? 5 : 1, rubric: written && T3OK(q.rubric) ? clip(q.rubric) : null, q: clip(q.q), choices, answer, explain: T3OK(q.explain) ? clip(q.explain) : null, active: q.active !== false, updated_at: new Date().toISOString() };
      const r = q.id ? await sb.from("guide_questions").update(row).eq("id", q.id).select("id").single() : await sb.from("guide_questions").insert({ ...row, created_by: by }).select("id").single();
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, id: r.data.id });
    }
    if (action === "question_delete") {
      const old = await sb.from("guide_questions").select("group_id").eq("id", String(body.id ?? "")).maybeSingle();
      if (!old.data || !scope.canManageGroup((old.data.group_id as string) ?? null)) return reply({ error: "ไม่มีสิทธิ์ลบข้อนี้" }, 403);
      const r = await sb.from("guide_questions").delete().eq("id", String(body.id)); if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }

    // ── แชร์รายงานความคืบหน้าเป็นเว็บ ──
    if (action === "report_share") {
      const gid = body.group_id ? String(body.group_id) : null;
      if (gid ? !scope.visible.has(gid) : !scope.manageAll) return reply({ error: "ไม่มีสิทธิ์แชร์รายงานนี้" }, 403);
      const days = int(body.days, 1, 365);
      const token = crypto.randomBytes(14).toString("base64url");
      const groups = gid ? [gid] : [...scope.visible];
      const r = await sb.from("guide_report_shares").insert({ token, group_id: gid, scope: { groups }, title: String(body.title ?? "").slice(0, 120) || null, created_by: by, expires_at: days ? new Date(Date.now() + days * 86400_000).toISOString() : null });
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, token, path: `/share/learning/${token}` });
    }
    if (action === "report_unshare") {
      const t = await sb.from("guide_report_shares").select("group_id").eq("token", String(body.token ?? "")).maybeSingle();
      if (!t.data || (t.data.group_id ? !scope.visible.has(t.data.group_id as string) : !scope.manageAll)) return reply({ error: "ไม่พบลิงก์" }, 404);
      const r = await sb.from("guide_report_shares").update({ revoked_at: new Date().toISOString() }).eq("token", String(body.token)); if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }
    return reply({ error: "action ไม่ถูกต้อง" }, 400);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : String(e) }, 500); }
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
