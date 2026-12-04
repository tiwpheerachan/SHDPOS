// =====================================================================
// คู่มือในแอป — ประวัติการเรียน · ข้อสอบ · ผลสอบ · การกำหนดผู้ต้องเรียน
//   ผู้ใช้ (guide.view):
//     GET  ?kind=me                         → ความคืบหน้าของฉัน + คะแนนดีสุด + งานที่ต้องเรียน
//     GET  ?kind=quiz&topic=<id>            → ข้อสอบ (สุ่ม ≤10 ข้อ ไม่มีเฉลย) + เกณฑ์ผ่าน
//     POST {action:"progress", topic_id, step, steps, completed}
//     POST {action:"submit", topic_id, answers:{qid:index}} → คะแนน + เฉลย
//     POST {action:"share", attempt_id}     → ลิงก์แชร์คะแนน /share/quiz/<token>
//   ผู้ดูแล (guide.manage):
//     GET  ?kind=admin                      → คน · ความคืบหน้า · คะแนน · งานที่กำหนด · ข้อสอบที่เพิ่มเอง
//     GET  ?kind=attempts&person=<key>      → ประวัติสอบรายคน (มีคำตอบ)
//     GET  ?kind=questions&topic=<id>       → ข้อสอบทั้งหมดของบท (มีเฉลย)
//     POST assignment_save / assignment_delete / question_save / question_delete
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isSameOrigin } from "@/lib/server/same-origin";
import { activeAssignments, appliesTo, drawQuiz, gradeQuiz, listPeople, passFor, personOf, questionsFor, type Assignment } from "@/lib/server/guide";
import { topicById, GUIDE_TOPICS } from "@/lib/guide/registry";
import { builtinQuestions } from "@/lib/guide/quiz";

export const dynamic = "force-dynamic";
const reply = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
const T3OK = (x: unknown): x is [string, string, string] => Array.isArray(x) && x.length === 3 && x.every((s) => typeof s === "string") && !!(x[0] as string).trim();
const clip = (x: [string, string, string]) => x.map((s) => s.trim().slice(0, 600)) as [string, string, string];

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return { err: reply({ error: "กรุณาเข้าสู่ระบบ" }, 401) } as const;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "guide.view")) return { err: reply({ error: "ไม่มีสิทธิ์ใช้คู่มือ" }, 403) } as const;
  const me = personOf(profile);
  if (!me) return { err: reply({ error: "ไม่พบตัวตนผู้ใช้" }, 400) } as const;
  return { profile, authz, me, manage: hasPerm(profile.email, authz, "guide.manage"), sb: supabaseAdmin() } as const;
}

export async function GET(req: NextRequest) {
  try {
    const c = await ctx(req); if ("err" in c) return c.err;
    const { sb, me, authz, manage } = c;
    const sp = req.nextUrl.searchParams, kind = sp.get("kind") ?? "me";

    if (kind === "me") {
      const [prog, att, assigns] = await Promise.all([
        sb.from("guide_progress").select("topic_id,status,last_step,steps,views,started_at,completed_at,updated_at").eq("person_key", me.key),
        sb.from("guide_attempts").select("id,topic_id,score,total,pct,pass_pct,passed,created_at").eq("person_key", me.key).order("created_at", { ascending: false }).limit(500),
        activeAssignments(sb),
      ]);
      const best: Record<string, { pct: number; passed: boolean; at: string; attempts: number; attempt_id: string }> = {};
      for (const a of att.data ?? []) {
        const b = best[a.topic_id as string];
        if (!b) best[a.topic_id as string] = { pct: Number(a.pct), passed: !!a.passed, at: a.created_at as string, attempts: 1, attempt_id: a.id as string };
        else { b.attempts++; if (Number(a.pct) > b.pct) Object.assign(b, { pct: Number(a.pct), passed: b.passed || !!a.passed, at: a.created_at, attempt_id: a.id }); else if (a.passed) b.passed = true; }
      }
      const mine = assigns.filter((a) => appliesTo(a, me.key, authz.role)).map((a) => ({ id: a.id, title: a.title, topics: a.topics.filter((t) => topicById(t)), pass_pct: a.pass_pct, require_quiz: a.require_quiz, due_date: a.due_date }));
      const counts = await customCounts(sb);
      const qcount = Object.fromEntries(GUIDE_TOPICS.map((t) => [t.id, builtinQuestions(t.id).length + (counts[t.id] ?? 0)]));
      return reply({ person: me, progress: prog.data ?? [], best, required: mine, qcount, manage });
    }

    if (kind === "quiz") {
      const topic = sp.get("topic") ?? "";
      if (!topicById(topic)) return reply({ error: "ไม่พบบทนี้" }, 404);
      const questions = await drawQuiz(sb, topic);
      if (!questions.length) return reply({ error: "บทนี้ยังไม่มีข้อสอบ" }, 404);
      return reply({ topic, questions, pass_pct: passFor(await activeAssignments(sb), me.key, authz.role, topic) });
    }

    if (!manage) return reply({ error: "ไม่มีสิทธิ์จัดการคู่มือ/ข้อสอบ" }, 403);

    if (kind === "admin") {
      const [people, prog, att, assigns, qs] = await Promise.all([
        listPeople(sb),
        sb.from("guide_progress").select("person_key,person_name,topic_id,status,last_step,steps,views,completed_at,updated_at").limit(50000),
        sb.from("guide_attempts").select("person_key,person_name,topic_id,pct,passed,created_at").order("created_at", { ascending: false }).limit(50000),
        sb.from("guide_assignments").select("*").order("created_at", { ascending: false }),
        sb.from("guide_questions").select("id,topic_id,q,choices,answer,explain,active,created_by,created_at").order("created_at", { ascending: false }),
      ]);
      // คนที่เคยเรียน/สอบแต่ไม่อยู่ในรายชื่อ (เช่น บัญชีที่ถูกลบ) — ยังแสดงผลได้
      const known = new Set(people.map((p) => p.key));
      for (const r of [...(prog.data ?? []), ...(att.data ?? [])]) if (!known.has(r.person_key as string)) { known.add(r.person_key as string); people.push({ key: r.person_key as string, name: (r.person_name as string) || (r.person_key as string), role: "", branch: "", active: true }); }
      const best: Record<string, Record<string, { pct: number; passed: boolean; attempts: number; at: string }>> = {};
      for (const a of att.data ?? []) {
        const p = (best[a.person_key as string] ??= {}); const b = p[a.topic_id as string];
        if (!b) p[a.topic_id as string] = { pct: Number(a.pct), passed: !!a.passed, attempts: 1, at: a.created_at as string };
        else { b.attempts++; b.passed ||= !!a.passed; if (Number(a.pct) > b.pct) b.pct = Number(a.pct); }
      }
      const counts = await customCounts(sb);
      return reply({ people, progress: prog.data ?? [], best, assignments: assigns.data ?? [], questions: qs.data ?? [],
        qcount: Object.fromEntries(GUIDE_TOPICS.map((t) => [t.id, { builtin: builtinQuestions(t.id).length, custom: counts[t.id] ?? 0 }])) });
    }
    if (kind === "attempts") {
      const person = (sp.get("person") ?? "").toLowerCase();
      const r = await sb.from("guide_attempts").select("id,topic_id,score,total,pct,pass_pct,passed,answers,created_at,share_token").eq("person_key", person).order("created_at", { ascending: false }).limit(300);
      if (r.error) throw Error(r.error.message);
      return reply({ attempts: r.data ?? [] });
    }
    if (kind === "questions") {
      const topic = sp.get("topic") ?? "";
      if (!topicById(topic)) return reply({ error: "ไม่พบบทนี้" }, 404);
      const r = await sb.from("guide_questions").select("id,topic_id,q,choices,answer,explain,active,created_by,created_at").eq("topic_id", topic).order("created_at");
      return reply({ builtin: builtinQuestions(topic), custom: r.data ?? [] });
    }
    return reply({ error: "kind ไม่ถูกต้อง" }, 400);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : String(e) }, 500); }
}

async function customCounts(sb: ReturnType<typeof supabaseAdmin>) {
  const r = await sb.from("guide_questions").select("topic_id").eq("active", true).limit(10000);
  const m: Record<string, number> = {}; for (const x of r.data ?? []) m[x.topic_id as string] = (m[x.topic_id as string] ?? 0) + 1; return m;
}

export async function POST(req: NextRequest) {
  try {
    if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
    const c = await ctx(req); if ("err" in c) return c.err;
    const { sb, me, authz, manage, profile } = c;
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");

    if (action === "progress") {
      const topic = String(body.topic_id ?? ""); const t = topicById(topic);
      if (!t) return reply({ error: "ไม่พบบทนี้" }, 404);
      const step = Math.max(0, Math.min(t.steps.length - 1, Number(body.step) || 0)), completed = !!body.completed;
      const cur = await sb.from("guide_progress").select("status,last_step,views,completed_at").eq("person_key", me.key).eq("topic_id", topic).maybeSingle();
      const was = cur.data;
      const row = { person_key: me.key, topic_id: topic, person_name: me.name, steps: t.steps.length, updated_at: new Date().toISOString(),
        last_step: Math.max(step, was?.last_step ?? 0), status: completed || was?.status === "completed" ? "completed" : "started",
        completed_at: completed ? new Date().toISOString() : was?.completed_at ?? null, views: (was?.views ?? 0) + (body.start ? 1 : 0) || 1 };
      const r = await sb.from("guide_progress").upsert(row, { onConflict: "person_key,topic_id" });
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }

    if (action === "submit") {
      const topic = String(body.topic_id ?? "");
      if (!topicById(topic)) return reply({ error: "ไม่พบบทนี้" }, 404);
      const answers = body.answers && typeof body.answers === "object" ? (body.answers as Record<string, number>) : {};
      const g = await gradeQuiz(sb, topic, answers);
      const pass_pct = passFor(await activeAssignments(sb), me.key, authz.role, topic);
      const passed = g.pct >= pass_pct;
      const ins = await sb.from("guide_attempts").insert({ person_key: me.key, person_name: me.name, topic_id: topic, score: g.score, total: g.total, pct: g.pct, pass_pct, passed,
        answers: Object.fromEntries(g.review.map((x) => [x.id, x.picked])) }).select("id").single();
      if (ins.error) throw Error(ins.error.message);
      return reply({ attempt_id: ins.data.id, score: g.score, total: g.total, pct: g.pct, pass_pct, passed, review: g.review });
    }

    if (action === "share") {
      const id = String(body.attempt_id ?? "");
      const a = await sb.from("guide_attempts").select("id,person_key,share_token").eq("id", id).maybeSingle();
      if (!a.data || (a.data.person_key !== me.key && !manage)) return reply({ error: "ไม่พบผลสอบนี้" }, 404);
      let token = a.data.share_token as string | null;
      if (!token) { token = crypto.randomBytes(12).toString("base64url"); const u = await sb.from("guide_attempts").update({ share_token: token }).eq("id", id); if (u.error) throw Error(u.error.message); }
      return reply({ token, path: `/share/quiz/${token}` });
    }

    if (!manage) return reply({ error: "ไม่มีสิทธิ์จัดการคู่มือ/ข้อสอบ" }, 403);
    const by = profile.email || me.key;

    if (action === "assignment_save") {
      const a = body.assignment as Partial<Assignment>;
      const topics = (Array.isArray(a?.topics) ? a.topics : []).filter((t) => topicById(String(t))).map(String);
      const tt = a?.target_type;
      if (!a?.title?.trim() || !topics.length || !["all", "role", "person"].includes(String(tt))) return reply({ error: "กรอกชื่อ เลือกผู้เรียน และเลือกบทอย่างน้อย 1 บท" }, 400);
      const targets = tt === "all" ? [] : (Array.isArray(a.targets) ? a.targets : []).map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 1000);
      if (tt !== "all" && !targets.length) return reply({ error: "เลือกตำแหน่งหรือรายชื่อผู้ต้องเรียนอย่างน้อย 1" }, 400);
      const row = { title: a.title.trim().slice(0, 120), target_type: tt, targets, topics, pass_pct: Math.max(1, Math.min(100, Math.round(Number(a.pass_pct) || 80))),
        require_quiz: a.require_quiz !== false, due_date: a.due_date && /^\d{4}-\d{2}-\d{2}$/.test(a.due_date) ? a.due_date : null, active: a.active !== false, updated_at: new Date().toISOString() };
      const r = a.id ? await sb.from("guide_assignments").update(row).eq("id", a.id).select("id").single() : await sb.from("guide_assignments").insert({ ...row, created_by: by }).select("id").single();
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, id: r.data.id });
    }
    if (action === "assignment_delete") {
      const r = await sb.from("guide_assignments").delete().eq("id", String(body.id ?? ""));
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }
    if (action === "question_save") {
      const q = body.question ?? {};
      if (!topicById(String(q.topic_id ?? ""))) return reply({ error: "เลือกบท" }, 400);
      const choices = Array.isArray(q.choices) ? q.choices.filter(T3OK).map(clip) : [];
      if (!T3OK(q.q) || choices.length < 2 || choices.length > 5) return reply({ error: "กรอกคำถามและตัวเลือก 2–5 ข้อ (ภาษาไทยจำเป็น)" }, 400);
      const answer = Number(q.answer);
      if (!Number.isInteger(answer) || answer < 0 || answer >= choices.length) return reply({ error: "เลือกคำตอบที่ถูก" }, 400);
      const row = { topic_id: String(q.topic_id), q: clip(q.q), choices, answer, explain: T3OK(q.explain) ? clip(q.explain) : null, active: q.active !== false, updated_at: new Date().toISOString() };
      const r = q.id ? await sb.from("guide_questions").update(row).eq("id", q.id).select("id").single() : await sb.from("guide_questions").insert({ ...row, created_by: by }).select("id").single();
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true, id: r.data.id });
    }
    if (action === "question_delete") {
      const r = await sb.from("guide_questions").delete().eq("id", String(body.id ?? ""));
      if (r.error) throw Error(r.error.message);
      return reply({ ok: true });
    }
    return reply({ error: "action ไม่ถูกต้อง" }, 400);
  } catch (e) { return reply({ error: e instanceof Error ? e.message : String(e) }, 500); }
}

