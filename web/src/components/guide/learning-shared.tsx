"use client";
// ชนิดข้อมูล + ตัวช่วยที่ใช้ร่วมกันในหน้าการเรียนรู้ (learning-center · learning-dashboard · learning-groups)
import { useCallback } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Face, type Found } from "@/components/guide/people";
import type { T3 } from "@/lib/guide/types";
import type { Report } from "@/components/guide/learning-report";

export type Person = { key: string; name: string; role: string; branch: string; active: boolean; avatar?: string | null; title?: string | null };
export type Member = { group_id: string; person_key: string; role: "leader" | "member" };
export type Group = { id: string; name: string; description: string | null; brand_id: string | null; active: boolean; members: Member[]; canEdit: boolean; isLeader: boolean };
export type Assignment = { id?: string; title: string; group_id: string | null; target_type: "all" | "role" | "person" | "group"; targets: string[]; topics: string[]; pass_pct: number; require_quiz: boolean; start_date: string | null; due_date: string | null; active: boolean; question_count: number | null; shuffle_questions: boolean; shuffle_choices: boolean; time_limit_min: number | null; max_attempts: number | null; relearn_on_fail: boolean; require_practice?: boolean; topic_rules?: Record<string, { pass_pct?: number | null; min_correct?: number | null }> };
export type CQ = { id?: string; topic_id: string; group_id: string | null; type?: "single" | "written"; points?: number; rubric?: T3 | null; q: T3; choices: T3[]; answer: number; explain: T3 | null; active: boolean };
export type Share = { token: string; group_id: string | null; title: string | null; expires_at: string | null; created_at: string; created_by: string | null };
export type Admin = { groups: Group[]; report: Report; assignments: Assignment[]; questions: CQ[]; people: Person[]; /** สมาชิกที่ยังไม่มีบัญชีในแอป (ข้อมูลจากระบบกลาง) */ guests?: Found[]; shares: Share[]; manageAll: boolean; owner: boolean; brandScope: string[] | null; qcount: Record<string, { builtin: number; custom: number }> };

export const post = async (body: unknown) => { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Error(j.error); return j; };
export function useTx() {
  const { locale } = useI18n();
  return useCallback((t: T3 | null | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}

/** วงแหวนความคืบหน้า (0–100 · null = ยังไม่มีบทที่กำหนด) */
export function Ring({ pct, size = 64, stroke = 7, children }: { pct: number | null; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <span className="relative grid place-items-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface2" />
        {v ? <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} className={v >= 100 ? "stroke-ok" : "stroke-brand"} style={{ transition: "stroke-dasharray .5s ease-out" }} /> : null}
      </svg>
      <span className="absolute text-center leading-tight">{children ?? <b className="tnum" style={{ fontSize: size / 4.2 }}>{pct == null ? "—" : `${v}%`}</b>}</span>
    </span>);
}

/** รูปคนซ้อนกัน + จำนวนที่เหลือ */
export function FaceStack({ people, max = 5, size = 28 }: { people: { key: string; name: string; avatar?: string | null }[]; max?: number; size?: number }) {
  if (!people.length) return null;
  return (
    <span className="inline-flex items-center shrink-0">
      {people.slice(0, max).map((p, i) => <span key={p.key} title={p.name} className="rounded-full ring-2 ring-surface bg-surface" style={{ marginLeft: i ? -size / 3.5 : 0 }}><Face src={p.avatar} name={p.name} size={size} /></span>)}
      {people.length > max ? <span className="rounded-full ring-2 ring-surface bg-surface2 text-muted text-[11px] font-semibold grid place-items-center tnum" style={{ marginLeft: -size / 3.5, width: size, height: size }}>+{people.length - max}</span> : null}
    </span>);
}
