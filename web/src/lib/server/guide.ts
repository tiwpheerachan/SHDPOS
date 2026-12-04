// =====================================================================
// คู่มือในแอป — ฝั่งเซิร์ฟเวอร์: ประวัติการเรียน · ข้อสอบ (มาตรฐาน + ที่ผู้ดูแลเพิ่ม) · ตรวจคำตอบ · การกำหนดผู้ต้องเรียน
//   ผู้เรียน = person_key: อีเมลตัวเล็ก หรือ "emp:<employee_id>" (เข้าด้วย PIN)
//   เฉลยไม่ถูกส่งไปเบราว์เซอร์จนกว่าจะส่งคำตอบ — ตรวจที่นี่
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SsoSessionProfile, AppAuthz } from "@/lib/sso/types";
import { builtinQuestions } from "@/lib/guide/quiz";
import { topicById } from "@/lib/guide/registry";
import type { T3 } from "@/lib/guide/types";

type SB = SupabaseClient;
export const DEFAULT_PASS = 80;
export const MAX_QUESTIONS = 10;

export function personOf(profile: SsoSessionProfile): { key: string; name: string } | null {
  const key = profile.email ? profile.email.trim().toLowerCase() : profile.pin_employee_id ? `emp:${profile.pin_employee_id}` : "";
  return key ? { key, name: profile.name || profile.email || key } : null;
}

export type Assignment = { id: string; title: string; target_type: "all" | "role" | "person"; targets: string[]; topics: string[]; pass_pct: number; require_quiz: boolean; due_date: string | null; active: boolean; created_by: string | null; created_at: string; updated_at: string };

export function appliesTo(a: Assignment, key: string, role: string) {
  if (!a.active) return false;
  return a.target_type === "all" || (a.target_type === "role" && a.targets.includes(role)) || (a.target_type === "person" && a.targets.map((t) => t.toLowerCase()).includes(key));
}

/** เกณฑ์ผ่านของบทนี้สำหรับคนนี้ = สูงสุดของงานที่กำหนดให้ (ไม่มี = 80%) */
export function passFor(assigns: Assignment[], key: string, role: string, topicId: string) {
  const m = assigns.filter((a) => appliesTo(a, key, role) && a.topics.includes(topicId)).map((a) => a.pass_pct);
  return m.length ? Math.max(...m) : DEFAULT_PASS;
}

export async function activeAssignments(sb: SB): Promise<Assignment[]> {
  const r = await sb.from("guide_assignments").select("*").eq("active", true).order("created_at");
  if (r.error) throw Error(r.error.message);
  return (r.data ?? []) as Assignment[];
}

type DbQ = { id: string; topic_id: string; q: T3; choices: T3[]; answer: number; explain: T3 | null; active: boolean };
/** ข้อสอบทั้งหมดของบท (มาตรฐาน + ที่เพิ่มเอง ที่เปิดใช้) — มีเฉลย ใช้ฝั่งเซิร์ฟเวอร์เท่านั้น */
export async function questionsFor(sb: SB, topicId: string) {
  const r = await sb.from("guide_questions").select("id,topic_id,q,choices,answer,explain,active").eq("topic_id", topicId).eq("active", true).order("created_at");
  if (r.error) throw Error(r.error.message);
  return [...builtinQuestions(topicId).map((q) => ({ ...q, source: "builtin" as const })), ...((r.data ?? []) as DbQ[]).map((q) => ({ id: q.id, q: q.q, choices: q.choices, answer: q.answer, explain: q.explain ?? (["", "", ""] as unknown as T3), source: "custom" as const }))];
}

/** สุ่มข้อสอบ (สูงสุด 10 ข้อ) — ไม่ส่งเฉลย */
export async function drawQuiz(sb: SB, topicId: string) {
  const all = await questionsFor(sb, topicId);
  const pick = [...all].sort(() => Math.random() - 0.5).slice(0, MAX_QUESTIONS);
  return pick.map((q) => ({ id: q.id, q: q.q, choices: q.choices }));
}

export async function gradeQuiz(sb: SB, topicId: string, answers: Record<string, number>) {
  const all = new Map((await questionsFor(sb, topicId)).map((q) => [q.id, q]));
  const ids = Object.keys(answers).filter((id) => all.has(id)).slice(0, MAX_QUESTIONS);
  if (!ids.length) throw Error("ไม่มีคำตอบของข้อสอบบทนี้");
  const review = ids.map((id) => { const q = all.get(id)!; const pick = Number(answers[id]); return { id, q: q.q, choices: q.choices, answer: q.answer, picked: Number.isInteger(pick) ? pick : -1, correct: pick === q.answer, explain: q.explain }; });
  const score = review.filter((x) => x.correct).length;
  return { score, total: review.length, pct: Math.round((score / review.length) * 1000) / 10, review };
}

/** รายชื่อคนในระบบ (พนักงาน + บัญชีที่ได้รับสิทธิ์) → person_key */
export async function listPeople(sb: SB) {
  const [emps, grants, brs] = await Promise.all([
    sb.from("employees").select("id,email,first_name,last_name,nickname,role,home_branch_id,status").limit(5000),
    sb.from("app_user_grants").select("email,display_name,role,is_active").limit(5000),
    sb.from("branches").select("id,code"),
  ]);
  const code = new Map((brs.data ?? []).map((b) => [b.id as string, b.code as string]));
  const out = new Map<string, { key: string; name: string; role: string; branch: string; active: boolean }>();
  for (const e of emps.data ?? []) {
    const key = e.email ? String(e.email).toLowerCase() : `emp:${e.id}`;
    const name = [e.nickname ? `${e.nickname}` : "", [e.first_name, e.last_name].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || key;
    out.set(key, { key, name, role: String(e.role ?? "staff"), branch: e.home_branch_id ? code.get(e.home_branch_id as string) ?? "" : "", active: e.status !== "inactive" && e.status !== "terminated" });
  }
  for (const g of grants.data ?? []) {
    const key = String(g.email).toLowerCase();
    if (!out.has(key)) out.set(key, { key, name: (g.display_name as string) || key, role: String(g.role ?? "staff"), branch: "", active: g.is_active !== false });
  }
  return [...out.values()];
}

export const topicTitle = (id: string): T3 => topicById(id)?.title ?? [id, id, id];
export type { AppAuthz };
