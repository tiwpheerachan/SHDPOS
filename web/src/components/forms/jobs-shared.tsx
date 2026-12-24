"use client";
// งานสาขา = แบบฟอร์มประเมิน (0181) + รอบนับสต๊อก (0144) ในรายการเดียว — แปลงสองแหล่งเป็นรูปเดียวกัน
import type { CountRun } from "@/lib/server/count-runs";
import type { FormRun, RunPhase } from "@/lib/forms";
import type { Lx } from "./form-text";

export type Job = { key: string; kind: "form" | "count"; id: string; title: string; branch_id: string; branch_name: string; date: string; starts_at: string; due_at: string; phase: RunPhase; label: string | null; pct: number | null; passed: boolean | null; fails: number; by: string | null; form?: FormRun; count?: CountRun };
const COUNT_PHASE: Record<CountRun["phase"], RunPhase> = { upcoming: "upcoming", open: "open", overdue: "overdue", counting: "open", recount: "returned", review: "submitted", done: "reviewed", cancelled: "cancelled" };
export const formJob = (r: FormRun): Job => ({ key: `f${r.id}`, kind: "form", id: r.id, title: r.plan_name || r.form_name, branch_id: r.branch_id, branch_name: r.branch_name, date: r.run_date, starts_at: r.starts_at, due_at: r.due_at, phase: r.phase, label: null, pct: r.pct, passed: r.passed, fails: r.fails, by: r.by, form: r });
export const countJob = (r: CountRun, L: Lx): Job => ({ key: `c${r.id}`, kind: "count", id: r.id, title: r.plan_name, branch_id: r.branch_id, branch_name: r.branch_name, date: r.run_date, starts_at: r.starts_at, due_at: r.due_at, phase: r.phase === "counting" && Date.now() > Date.parse(r.due_at) ? "overdue" : COUNT_PHASE[r.phase],
  label: r.phase === "counting" ? L("กำลังนับ", "Counting", "盘点中") : r.phase === "recount" ? L("นับซ้ำ", "Recount", "复盘") : null, pct: null, passed: null, fails: r.diff?.lines ?? 0, by: r.claimed_by_name, count: r });
/** หน้าร้าน: รอบที่เริ่มแล้วเปิดรอบนั้น ยังไม่เริ่มไปหน้านับสต๊อก (เลือกวิธีนับที่นั่น) */
export const countHref = (r: CountRun, admin = false) => (admin ? `/admin/work?view=counts&run=${r.id}` : r.session_id ? `/pos/count/${r.session_id}` : "/pos/count");
