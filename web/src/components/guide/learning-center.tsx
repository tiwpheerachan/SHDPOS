"use client";
// =====================================================================
// การเรียนรู้ & สอบ (/admin/learning)
//   ทุกคน: การเรียนของฉัน — บทที่ต้องเรียน (เกณฑ์ · กำหนดส่ง · คะแนน · ต้องเรียนใหม่) · กลุ่มของฉัน · ที่เรียนเอง
//   หัวหน้ากลุ่ม (กลุ่มที่ตัวเองนำ) / guide.manage (ทุกกลุ่มในแบรนด์ที่ดูได้ · เจ้าของ = ทั้งหมด):
//     ความคืบหน้าทีม (รายคน × รายบท · Excel · แชร์เป็นเว็บ) · กำหนดการเรียน (บท · เกณฑ์ · ช่วงเวลา · ตั้งค่าสอบ) · ข้อสอบของกลุ่ม · กลุ่ม & สมาชิก
// =====================================================================
import { useAttemptReview } from "@/components/guide/quiz";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Search, Plus, Trash2, Pencil, X, Check, Users, BookOpen, ClipboardCheck, CalendarClock, Save, Share2, Link2, GraduationCap, PlayCircle, RotateCcw, AlertTriangle, Clock, Shuffle, Timer, Repeat, Crown, UserMinus, Dumbbell } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Drawer } from "@/components/ui";
import { GUIDE_TOPICS, topicById } from "@/lib/guide/registry";
import { GROUP_LABEL, type T3 } from "@/lib/guide/types";
import { ROLE_LABEL } from "@/lib/permissions";
import { listBrands } from "@/lib/data/repo";
import { useGuide } from "@/lib/guide/store";
import { useLearning, topicStatus } from "@/lib/guide/learning";
import { useVisibleTopics } from "@/components/guide/guide";
import { LearningReport, type Report, type ReportRow } from "@/components/guide/learning-report";
import { PracticeBoard } from "@/components/guide/practice-board";
import type { EmployeeRole } from "@/lib/types";

type Person = { key: string; name: string; role: string; branch: string; active: boolean; avatar?: string | null; title?: string | null };
type Found = { key: string; name: string; email: string | null; avatar: string | null; title: string | null; dept: string | null; branch: string; role: string; in_app: boolean };

/** รูปโปรไฟล์ (ไม่มีรูป = ตัวอักษรแรกของชื่อ) */
function Face({ src, name, size = 34 }: { src?: string | null; name: string; size?: number }) {
  const [bad, setBad] = useState(false);
  const init = (name.replace(/^(คุณ|นาย|นาง|น\.ส\.)\s*/, "").trim()[0] ?? "?").toUpperCase();
  // eslint-disable-next-line @next/next/no-img-element
  return src && !bad ? <img src={src} alt="" onError={() => setBad(true)} style={{ width: size, height: size }} className="rounded-full object-cover ring-1 ring-line shrink-0" />
    : <span style={{ width: size, height: size }} className="rounded-full bg-brand/12 text-brand grid place-items-center text-[13px] font-semibold shrink-0">{init}</span>;
}

/** ค้นหาคนด้วยชื่อ/อีเมล/ตำแหน่ง/สาขา — คนในระบบ + ระบบกลาง (SSO/Lark) พร้อมรูปและตำแหน่ง (แบบเดียวกับ "เพิ่มผู้ใช้") */
function PersonSearch({ actions, exclude, roleL, autoFocus }: { actions: (p: Found) => React.ReactNode; exclude?: Set<string>; roleL: (r: string) => string; autoFocus?: boolean }) {
  const { L } = useI18n();
  const [q, setQ] = useState(""), [res, setRes] = useState<Found[]>([]), [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = q.trim(); if (t.length < 2) { setRes([]); return; }
    setBusy(true);
    const h = setTimeout(() => { void fetch(`/api/guide?kind=people_search&q=${encodeURIComponent(t)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setRes(j.items ?? [])).catch(() => setRes([])).finally(() => setBusy(false)); }, 300);
    return () => clearTimeout(h);
  }, [q]);
  const list = res.filter((p) => !exclude?.has(p.key));
  return (
    <div className="rounded-xl border border-line" data-guide="learn-person-search">
      <div className="p-2 border-b border-line flex items-center gap-2"><Search size={14} className="text-muted" />
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ชื่อ อีเมล ตำแหน่ง หรือสาขา เช่น Tiw", "Type a name, email, job title or branch, e.g. Tiw", "输入姓名、邮箱、职位或门店，如 Tiw")} className="flex-1 bg-transparent text-[13px] outline-none" />
        {busy ? <Loader2 size={13} className="animate-spin text-muted" /> : null}</div>
      <div className="max-h-72 overflow-y-auto">
        {q.trim().length < 2 ? <p className="p-3 text-[12px] text-muted">{L("พิมพ์อย่างน้อย 2 ตัวอักษร — ค้นทั้งคนในระบบและระบบกลาง (SSO/Lark)", "Type at least 2 characters — searches this app and the central directory", "至少输入 2 个字符 — 同时搜索本系统与中央目录")}</p> : null}
        {list.map((p) => (
          <div key={p.key} className="flex items-center gap-2.5 px-3 py-2 hover:bg-surface2 border-b border-line/50 last:border-0">
            <Face src={p.avatar} name={p.name} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium truncate">{p.name}{!p.in_app ? <span className="ml-1.5 text-[10.5px] px-1.5 rounded-full bg-surface2 text-muted font-normal">{L("ยังไม่มีบัญชีในแอป", "not in app yet", "尚无账号")}</span> : null}</p>
              <p className="text-[11.5px] text-muted truncate">{[p.title, p.dept, p.branch, p.role ? roleL(p.role) : ""].filter(Boolean).join(" · ") || "—"}</p>
              {p.email ? <p className="text-[11px] text-muted truncate">{p.email}</p> : null}
            </div>
            <span className="flex gap-1 shrink-0">{actions(p)}</span>
          </div>))}
        {!busy && q.trim().length >= 2 && !list.length ? <p className="p-4 text-center text-[12.5px] text-muted">{L("ไม่พบ (หรือเพิ่มไปแล้ว)", "No match (or already added)", "未找到（或已添加）")}</p> : null}
      </div>
    </div>);
}
type Member = { group_id: string; person_key: string; role: "leader" | "member" };
type Group = { id: string; name: string; description: string | null; brand_id: string | null; active: boolean; members: Member[]; canEdit: boolean; isLeader: boolean };
type Assignment = { id?: string; title: string; group_id: string | null; target_type: "all" | "role" | "person" | "group"; targets: string[]; topics: string[]; pass_pct: number; require_quiz: boolean; start_date: string | null; due_date: string | null; active: boolean; question_count: number | null; shuffle_questions: boolean; shuffle_choices: boolean; time_limit_min: number | null; max_attempts: number | null; relearn_on_fail: boolean; require_practice?: boolean; topic_rules?: Record<string, { pass_pct?: number | null; min_correct?: number | null }> };
type CQ = { id?: string; topic_id: string; group_id: string | null; type?: "single" | "written"; points?: number; rubric?: T3 | null; q: T3; choices: T3[]; answer: number; explain: T3 | null; active: boolean };
type Share = { token: string; group_id: string | null; title: string | null; expires_at: string | null; created_at: string; created_by: string | null };
type Admin = { groups: Group[]; report: Report; assignments: Assignment[]; questions: CQ[]; people: Person[]; shares: Share[]; manageAll: boolean; owner: boolean; brandScope: string[] | null; qcount: Record<string, { builtin: number; custom: number }> };

const ROLES: EmployeeRole[] = ["staff", "supervisor", "manager", "brand_admin", "auditor", "owner"];
const post = async (body: unknown) => { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Error(j.error); return j; };

function useTx() {
  const { locale } = useI18n();
  return useCallback((t: T3 | null | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}

export function LearningCenter() {
  const { L, locale } = useI18n();
  const lr = useLearning();
  const [tab, setTab] = useState<"me" | "team" | "practice" | "review" | "assign" | "bank" | "groups">(() => { try { const t = new URLSearchParams(window.location.search).get("tab"); return (["me", "team", "practice", "review", "assign", "bank", "groups"].includes(t ?? "") ? t : "me") as "me"; } catch { return "me"; } });

  const setT = (t: typeof tab) => { setTab(t); try { const u = new URL(window.location.href); u.searchParams.set("tab", t); window.history.replaceState(null, "", u.toString()); } catch { /* ไม่มี URL */ } };
  const [group, setGroup] = useState("all");
  const [d, setD] = useState<Admin | null>(null), [err, setErr] = useState(""), [tick, setTick] = useState(0);
  useEffect(() => { void lr.load(); }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!lr.canAdmin || tab === "me") return;
    let alive = true; setErr("");
    void fetch(`/api/guide?kind=admin&group=${encodeURIComponent(group)}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setD(j); }).catch((e) => alive && setErr(String(e instanceof Error ? e.message : e)));
    return () => { alive = false; };
  }, [lr.canAdmin, tab, group, tick]);
  const reload = () => setTick((x) => x + 1);
  // จำนวนข้อเขียนรอตรวจ (ตัวเลขแดงบนแท็บ)
  const [toReview, setToReview] = useState(0);
  useEffect(() => { if (!lr.canAdmin) return; void fetch("/api/guide?kind=reviews&status=pending", { cache: "no-store" }).then((r) => r.json()).then((j) => setToReview((j.items ?? []).length)).catch(() => {}); }, [lr.canAdmin, tick]);
  const roleL = (r: string) => (ROLE_LABEL[r as EmployeeRole] ? ROLE_LABEL[r as EmployeeRole][locale] : r || "—");
  const tabBtn = (k: typeof tab, icon: React.ReactNode, t: string) => <button onClick={() => setT(k)} className={`h-9 px-3.5 rounded-xl text-[13px] inline-flex items-center gap-1.5 ${tab === k ? "bg-brand text-white shadow-sm font-semibold" : "text-muted hover:bg-surface2"}`}>{icon}{t}</button>;
  const visGroups = d?.groups ?? [];
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="h-11 w-11 rounded-2xl bg-brand/10 text-brand grid place-items-center"><GraduationCap size={22} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold">{L("การเรียนรู้ & สอบ", "Learning & quizzes", "学习与测验")}</h1>
          <p className="text-[12.5px] text-muted">{L("เรียนคู่มือการใช้งานทีละบท ทำแบบทดสอบ และติดตามความคืบหน้าของทีม", "Learn the app chapter by chapter, take quizzes and track your team", "逐章学习、参加测验并跟踪团队进度")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1">
          <span data-guide="learn-tab-me" className="inline-flex">{tabBtn("me", <BookOpen size={14} />, L("การเรียนของฉัน", "My learning", "我的学习"))}</span>
          {lr.canAdmin ? <>
            <span data-guide="learn-tab-team" className="inline-flex">{tabBtn("team", <Users size={14} />, L("ความคืบหน้าทีม", "Team progress", "团队进度"))}</span>
            <span data-guide="learn-tab-practice" className="inline-flex">{tabBtn("practice", <Dumbbell size={14} />, L("ผลภาคปฏิบัติ", "Hands-on results", "实操结果"))}</span>
            <span data-guide="learn-tab-review" className="relative inline-flex">{tabBtn("review", <Pencil size={14} />, L("ตรวจข้อเขียน", "Grade written", "批改问答"))}{toReview ? <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold grid place-items-center tnum">{toReview}</span> : null}</span>
            <span data-guide="learn-tab-assign" className="inline-flex">{tabBtn("assign", <CalendarClock size={14} />, L("กำหนดการเรียน", "Assign chapters", "分配章节"))}</span>
            <span data-guide="learn-tab-bank" className="inline-flex">{tabBtn("bank", <ClipboardCheck size={14} />, L("ข้อสอบ", "Questions", "试题"))}</span>
            <span data-guide="learn-tab-groups" className="inline-flex">{tabBtn("groups", <Crown size={14} />, L("กลุ่ม & สมาชิก", "Groups & members", "小组与成员"))}</span>
          </> : null}
        </div>
        {lr.canAdmin && tab !== "me" ? (
          <select value={group} onChange={(e) => setGroup(e.target.value)} data-guide="learn-group-select" className="h-9 rounded-xl border border-line bg-surface px-2.5 text-[12.5px]">
            <option value="all">{d?.manageAll && !d.brandScope ? L("ทุกกลุ่ม + ทั้งบริษัท", "All groups + company", "全部小组+全公司") : L("ทุกกลุ่มที่ฉันดูแล", "All my groups", "我管理的全部小组")}</option>
            {visGroups.map((g) => <option key={g.id} value={g.id}>{g.name}{g.isLeader ? " ★" : ""}</option>)}
          </select>) : null}
        {lr.canAdmin && tab !== "me" && !d && !err ? <Loader2 size={16} className="animate-spin text-muted" /> : null}
      </div>
      {err ? <p className="rounded-xl bg-danger/8 text-danger text-sm px-3 py-2">{err}</p> : null}
      {tab === "me" ? <MyLearning /> : null}
      {d && tab === "team" ? <Team d={d} group={group} roleL={roleL} onChanged={reload} /> : null}
      {lr.canAdmin && tab === "practice" ? <PracticeBoard /> : null}
      {d && tab === "review" ? <Reviews group={group} roleL={roleL} onChanged={reload} /> : null}
      {d && tab === "assign" ? <Assignments d={d} group={group} roleL={roleL} onSaved={reload} /> : null}
      {d && tab === "bank" ? <Bank d={d} group={group} onSaved={reload} /> : null}
      {d && tab === "groups" ? <Groups d={d} roleL={roleL} onSaved={reload} /> : null}
    </div>
  );
}

// ── การเรียนของฉัน ─────────────────────────────────────────────────
function MyLearning() {
  const { L, locale } = useI18n();
  const tx = useTx();
  const lr = useLearning();
  const { start } = useGuide();
  const go = (id: string) => { const t = topicById(id); if (!t) return; start(id, 0); window.location.href = t.start; };
  const ids = [...new Set(lr.required.flatMap((r) => r.topics))].filter((id) => topicById(id));
  const sts = ids.map((id) => ({ id, ...topicStatus(id, lr) }));
  const done = sts.filter((s) => s.done).length;
  const fmtD = (s: string | null) => (s ? new Date(s).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "");
  if (!lr.loaded) return <Loader2 className="animate-spin text-muted" />;
  if (!lr.online) return <p className="rounded-2xl border border-line bg-surface p-6 text-[13px] text-muted">{L("โหมดนี้ไม่บันทึกประวัติการเรียน — เข้าสู่ระบบด้วยบัญชีจริงเพื่อเก็บความคืบหน้าและทำแบบทดสอบ", "Learning history isn't saved in this mode — sign in with a real account", "此模式不保存学习记录 — 请用正式账号登录")}</p>;
  const card = (s: (typeof sts)[number]) => {
    const t = topicById(s.id)!;
    const req = lr.required.filter((r) => r.topics.includes(s.id));
    return (
      <div key={s.id} className={`rounded-2xl border bg-surface p-4 ${s.done ? "border-ok/30" : s.overdue ? "border-danger/40" : "border-line"}`}>
        <div className="flex items-start gap-3">
          <span className={`h-10 w-10 shrink-0 rounded-xl grid place-items-center ${s.done ? "bg-ok/12 text-ok" : s.relearn ? "bg-warn/15 text-warn" : "bg-brand/10 text-brand"}`}>{s.done ? <Check size={18} /> : s.relearn ? <RotateCcw size={17} /> : <BookOpen size={17} />}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-semibold">{tx(t.title)}</p>
            <p className="text-[11.5px] text-muted mt-0.5">{req.map((r) => r.group ? `${r.title} · ${r.group}` : r.title).join(" / ")}</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11.5px]">
              <span className={`px-2 py-0.5 rounded-full ${s.learned ? "bg-ok/12 text-ok" : "bg-surface2"}`}>{s.learned ? L("เรียนจบแล้ว", "Learned", "已学完") : L("ยังเรียนไม่จบ", "Not finished", "未学完")}</span>
              {s.needQuiz ? <span className={`px-2 py-0.5 rounded-full ${s.passed ? "bg-ok/12 text-ok" : s.best ? "bg-warn/15 text-warn" : "bg-surface2"}`}>{s.best ? L(`สอบ ${Math.round(s.best.pct)}% (เกณฑ์ ${s.pass}%)`, `Quiz ${Math.round(s.best.pct)}% (pass ${s.pass}%)`, `测验 ${Math.round(s.best.pct)}%（及格 ${s.pass}%）`) : L(`ยังไม่สอบ · เกณฑ์ ${s.pass}%`, `No quiz yet · pass ${s.pass}%`, `未测验 · 及格 ${s.pass}%`)}{s.minCorrect ? L(` · ถูก ≥${s.minCorrect} ข้อ`, ` · ≥${s.minCorrect} correct`, ` · 答对≥${s.minCorrect}`) : ""}</span> : null}
              {s.best ? <span className="px-2 py-0.5 rounded-full bg-surface2">{L(`สอบ ${s.best.attempts} ครั้ง`, `${s.best.attempts} attempts`, `${s.best.attempts} 次`)}</span> : null}
              {s.due ? <span className={`px-2 py-0.5 rounded-full ${s.overdue ? "bg-danger/12 text-danger" : "bg-surface2"}`}><Clock size={10} className="inline mr-0.5" />{L("ภายใน", "Due", "截止")} {fmtD(s.due)}</span> : null}
              {s.needPractice ? <span className={`px-2 py-0.5 rounded-full ${s.practiced ? "bg-ok/12 text-ok" : "bg-surface2"}`}><Dumbbell size={10} className="inline mr-0.5" />{s.practice != null ? L(`ฝึกทำ ${Math.round(s.practice)}%`, `Practice ${Math.round(s.practice)}%`, `练习 ${Math.round(s.practice)}%`) : L("ยังไม่ฝึกทำ", "Practice pending", "未练习")}</span> : null}
              {lr.pending[s.id] ? <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn">⏳ {L("รอหัวหน้าตรวจข้อเขียน", "Waiting for leader to grade", "等待组长批改")}</span> : null}
              {s.relearn ? <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn">{L("ไม่ผ่าน — ต้องเรียนใหม่ก่อนสอบ", "Failed — relearn before retrying", "未通过 — 需重学后再考")}</span> : null}
              {s.best?.attempt_id ? <button onClick={() => useAttemptReview.getState().open(s.best!.attempt_id)} className="px-2 py-0.5 rounded-full border border-brand/30 text-brand hover:bg-brand/5">✓✗ {L("ดูว่าตอบถูก/ผิดข้อไหน", "See right/wrong answers", "查看对错")}</button> : null}
            </div>
            {!s.learned ? <div className="mt-2 flex items-center gap-2"><div className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${s.stepPct}%` }} /></div><span className="text-[10.5px] text-muted tnum">{L(`เรียนไป ${s.stepPct}%`, `${s.stepPct}% through`, `已学 ${s.stepPct}%`)}</span></div> : null}
          </div>
          <div className="flex flex-col gap-1.5 shrink-0">
            {!s.done || s.relearn ? <button onClick={() => go(s.id)} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] font-medium inline-flex items-center gap-1.5"><PlayCircle size={14} />{s.learned && !s.relearn ? L("ทบทวน", "Review", "复习") : L("เรียน", "Learn", "学习")}</button> : null}
            {s.exercises.length && (!s.practiced || !s.needPractice) ? <button onClick={() => lr.openPractice(s.exercises[0].id, s.needPractice && !s.practiced)} className="h-9 px-3 rounded-xl border border-ok/40 text-ok text-[12.5px] inline-flex items-center gap-1.5"><Dumbbell size={14} />{L("ฝึกทำ", "Practice", "练习")}</button> : null}
            {s.needQuiz && (lr.qcount[s.id] ?? 0) > 0 && !s.passed ? <button onClick={() => lr.openQuiz(s.id)} disabled={!s.learned || s.relearn} title={!s.learned ? L("เรียนให้จบก่อนสอบ", "Finish the chapter first", "请先学完") : undefined} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><ClipboardCheck size={14} />{L("ทำแบบทดสอบ", "Take quiz", "参加测验")}</button> : null}
          </div>
        </div>
      </div>);
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[[L("บทที่ต้องเรียน", "Required", "必修章节"), ids.length], [L("ครบแล้ว", "Done", "已完成"), done], [L("เลยกำหนด", "Overdue", "逾期"), sts.filter((s) => s.overdue).length], [L("กลุ่มของฉัน", "My groups", "我的小组"), lr.groups.length]].map(([k, v]) => <div key={String(k)} className="rounded-2xl border border-line bg-surface px-4 py-3"><p className="text-[11.5px] text-muted">{k}</p><p className="text-[22px] font-bold tnum">{v}</p></div>)}
      </div>
      {ids.length ? <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-brand to-ok" style={{ width: `${(done / ids.length) * 100}%` }} /></div> : null}
      {lr.groups.length ? <p className="text-[12.5px] text-muted">{L("กลุ่มของฉัน", "My groups", "我的小组")}: {lr.groups.map((g) => `${g.name}${g.role === "leader" ? ` (${L("หัวหน้า", "leader", "组长")})` : ""}`).join(" · ")}</p> : null}
      {ids.length ? <div className="grid gap-2 lg:grid-cols-2" data-guide="learn-my-required">{sts.sort((a, b) => Number(a.done) - Number(b.done) || Number(b.overdue) - Number(a.overdue)).map(card)}</div>
        : <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-muted">{L("ยังไม่มีบทที่ถูกกำหนดให้เรียน — เปิดปุ่ม \"คู่มือ\" เพื่อเรียนเรื่องที่สนใจได้เลย", "Nothing assigned yet — open the Guide button to learn anything you like", "暂无必修 — 可通过「指南」按钮自由学习")}</div>}
      {lr.upcoming.length ? <p className="text-[12.5px] text-muted">{L("จะเริ่มเร็ว ๆ นี้", "Starting soon", "即将开始")}: {lr.upcoming.map((u) => `${u.title} (${fmtD(u.start_date)})`).join(" · ")}</p> : null}
      {lr.reviewed.length ? (
        <div className="space-y-2" data-guide="learn-my-feedback">
          <p className="text-[13.5px] font-semibold">{L("ผลตรวจข้อเขียนจากหัวหน้า", "Written answers graded by your leader", "组长批改结果")}</p>
          {lr.reviewed.slice(0, 6).map((r) => (
            <details key={r.attempt_id} className="rounded-2xl border border-line bg-surface p-3.5">
              <summary className="cursor-pointer flex flex-wrap items-center gap-2 text-[13px]"><span className="font-semibold flex-1">{tx(topicById(r.topic_id)?.title)}</span><span className={`tnum font-bold ${r.passed ? "text-ok" : "text-warn"}`}>{Math.round(r.pct)}%</span><span className="text-[11.5px] text-muted">{r.passed ? L("ผ่าน", "Passed", "通过") : L("ไม่ผ่าน", "Not passed", "未通过")} · {L("ตรวจโดย", "by", "批改人")} {r.grader ?? "—"}</span></summary>
              <div className="mt-2 space-y-2">{r.items.map((w, i) => (
                <div key={i} className="rounded-xl bg-surface2/50 px-3 py-2 text-[12.5px]">
                  <p className="font-medium">✍️ {tx(w.q)}</p>
                  <p className="mt-1 whitespace-pre-wrap text-muted">{w.answer || "—"}</p>
                  <p className="mt-1"><b className="tnum">{w.points ?? "—"}/{w.max}</b>{w.comment ? <span className="ml-2">💬 {w.comment}</span> : null}</p>
                </div>))}</div>
            </details>))}
        </div>) : null}
      <AllTopics required={ids} go={go} />
    </div>
  );
}

/** คู่มือทุกเรื่องที่คนนี้ดูได้ (ตามสิทธิ์ของแต่ละหน้า) — ป้ายต้องเรียน · ความคืบหน้า · คะแนนของตัวเอง */
function AllTopics({ required, go }: { required: string[]; go: (id: string) => void }) {
  const { L } = useI18n();
  const tx = useTx();
  const lr = useLearning();
  const vis = useVisibleTopics();
  const [q, setQ] = useState(""), [g, setG] = useState<string>("all"), [f, setF] = useState<"all" | "req" | "doing" | "done" | "new">("all");
  const rows = vis.map((t) => ({ t, st: topicStatus(t.id, lr), req: required.includes(t.id) }));
  const isLearned = (id: string) => lr.progress[id]?.status === "completed";
  const list = rows.filter(({ t, st, req }) => (g === "all" || t.group === g) && (!q.trim() || [...t.title, ...t.summary].join(" ").toLowerCase().includes(q.trim().toLowerCase()))
    && (f === "all" || (f === "req" && req) || (f === "doing" && st.started && !isLearned(t.id)) || (f === "done" && isLearned(t.id)) || (f === "new" && !st.started)));
  const groups = [...new Set(vis.map((t) => t.group))];
  const chip = (v: typeof f, t: string, n: number) => <button onClick={() => setF(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${f === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t} <span className="tnum">{n}</span></button>;
  const learnedN = rows.filter((r) => isLearned(r.t.id)).length;
  return (
    <div className="space-y-2.5" data-guide="learn-all-topics">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[13.5px] font-semibold flex-1">{L("คู่มือทั้งหมดที่ฉันดูได้", "All guides I can open", "我可查看的全部指南")} <span className="text-[12px] text-muted font-normal">{L(`· เรียนจบ ${learnedN}/${vis.length} · ตามสิทธิ์ของแต่ละหน้า`, `· ${learnedN}/${vis.length} learned · based on your page permissions`, `· 已学完 ${learnedN}/${vis.length} · 依页面权限`)}</span></p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-56"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาเรื่อง", "Search topics", "搜索主题")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">{chip("all", L("ทั้งหมด", "All", "全部"), rows.length)}{chip("req", L("ต้องเรียน", "Required", "必修"), rows.filter((r) => r.req).length)}{chip("doing", L("กำลังเรียน", "In progress", "学习中"), rows.filter((r) => r.st.started && !isLearned(r.t.id)).length)}{chip("done", L("เรียนจบ", "Learned", "已学完"), learnedN)}{chip("new", L("ยังไม่เริ่ม", "Not started", "未开始"), rows.filter((r) => !r.st.started).length)}</div>
        <select value={g} onChange={(e) => setG(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]"><option value="all">{L("ทุกหมวด", "All groups", "全部分类")}</option>{groups.map((x) => <option key={x} value={x}>{tx(GROUP_LABEL[x])}</option>)}</select>
      </div>
      <div className="rounded-2xl border border-line bg-surface overflow-auto max-h-[60vh]">
        <table className="w-full min-w-[760px] text-[12.5px] border-separate border-spacing-0">
          <thead className="sticky top-0 bg-surface2/95 z-10"><tr>{[L("เรื่อง", "Topic", "主题"), L("หมวด", "Group", "分类"), L("ความคืบหน้า", "Progress", "进度"), L("คะแนนสอบ", "Quiz", "测验"), L("แบบฝึก", "Practice", "练习"), ""].map((h, i) => <th key={i} className="text-left px-3 py-2 text-[11.5px] font-semibold">{h}</th>)}</tr></thead>
          <tbody>{list.map(({ t, st, req }) => {
            const px = st.exercises.map((e) => lr.best[`px:${e.id}`]?.pct).filter((x): x is number => x != null);
            const pxBest = px.length ? Math.max(...px) : null;
            return (
              <tr key={t.id} className="hover:bg-surface2/50">
                <td className="px-3 py-2 border-b border-line/60"><p className="font-medium">{tx(t.title)}</p>
                  {req ? <span className="mt-0.5 inline-block px-1.5 rounded-full bg-danger/10 text-danger text-[10.5px] font-semibold">{L("ต้องเรียน", "Required", "必修")}{st.pass ? ` · ${L("ผ่าน", "pass", "及格")} ${st.pass}%` : ""}{st.minCorrect ? ` · ${L(`ถูก ≥${st.minCorrect}`, `≥${st.minCorrect} correct`, `答对≥${st.minCorrect}`)}` : ""}</span> : null}</td>
                <td className="px-3 py-2 border-b border-line/60 text-muted whitespace-nowrap">{tx(GROUP_LABEL[t.group])}</td>
                <td className="px-3 py-2 border-b border-line/60 min-w-[140px]"><div className="flex items-center gap-2"><div className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full ${isLearned(t.id) ? "bg-ok" : "bg-brand"}`} style={{ width: `${isLearned(t.id) ? 100 : st.stepPct}%` }} /></div><span className="text-[11px] tnum text-muted w-9 text-right">{isLearned(t.id) ? "✓" : `${st.stepPct}%`}</span></div></td>
                <td className={`px-3 py-2 border-b border-line/60 tnum ${st.best ? (st.passed || (!req && st.best.passed) ? "text-ok font-semibold" : "text-warn font-semibold") : "text-muted"}`}>{st.best ? `${Math.round(st.best.pct)}%` : "—"}</td>
                <td className="px-3 py-2 border-b border-line/60 tnum text-muted">{pxBest != null ? `${Math.round(pxBest)}%` : st.exercises.length ? L("ยังไม่ฝึก", "—", "—") : ""}</td>
                <td className="px-3 py-2 border-b border-line/60"><span className="flex gap-1 justify-end">
                  <button onClick={() => go(t.id)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><PlayCircle size={13} />{isLearned(t.id) ? L("ทบทวน", "Review", "复习") : st.started ? L("เรียนต่อ", "Continue", "继续") : L("เรียน", "Learn", "学习")}</button>
                  {(lr.qcount[t.id] ?? 0) > 0 ? <button onClick={() => lr.openQuiz(t.id)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><ClipboardCheck size={13} />{L("สอบ", "Quiz", "测验")}</button> : null}
                  {st.exercises[0] ? <button onClick={() => lr.openPractice(st.exercises[0].id)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Dumbbell size={13} /></button> : null}
                </span></td>
              </tr>); })}</tbody>
        </table>
        {!list.length ? <p className="py-8 text-center text-[13px] text-muted">{L("ไม่มีเรื่องตามตัวกรอง", "No topics match", "无匹配主题")}</p> : null}
      </div>
    </div>);
}

// ── ความคืบหน้าทีม + แชร์เว็บ ──────────────────────────────────────
function Team({ d, group, roleL, onChanged }: { d: Admin; group: string; roleL: (r: string) => string; onChanged: () => void }) {
  const { L, locale } = useI18n();
  const [open, setOpen] = useState<ReportRow | null>(null), [sharing, setSharing] = useState(false), [days, setDays] = useState(30), [copied, setCopied] = useState(""), [err, setErr] = useState("");
  const rows = d.report.rows;
  const total = rows.reduce((s, r) => s + r.required, 0), done = rows.reduce((s, r) => s + r.done, 0);
  const gid = group === "all" ? null : group;
  const shares = d.shares.filter((s) => (gid ? s.group_id === gid : true));
  const create = async () => {
    setErr("");
    try { const j = await post({ action: "report_share", group_id: gid, days: days || null, title: gid ? d.groups.find((g) => g.id === gid)?.name : L("ความคืบหน้าการเรียน", "Learning progress", "学习进度") }); const url = `${window.location.origin}${j.path}`; try { await navigator.clipboard.writeText(url); } catch { window.prompt("", url); } setCopied(j.token); onChanged(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  const fmt = (s: string | null) => (s ? new Date(s).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : L("ไม่หมดอายุ", "never", "永不"));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {[[L("ผู้เรียน", "Learners", "学员"), rows.length, ""], [L("ครบทุกบท", "All done", "全部完成"), rows.filter((r) => r.required && r.done === r.required).length, "text-ok"], [L("ยังค้าง", "Pending", "未完成"), rows.filter((r) => r.done < r.required).length, "text-warn"], [L("เลยกำหนด", "Overdue", "逾期"), rows.filter((r) => r.overdue).length, "text-danger"], [L("ความคืบหน้ารวม", "Overall", "总体"), total ? `${Math.round((done / total) * 100)}%` : "—", "text-brand"]].map(([k, v, tone]) => <div key={String(k)} className="rounded-2xl border border-line bg-surface px-4 py-3"><p className="text-[11.5px] text-muted">{k}</p><p className={`text-[22px] font-bold tnum ${tone}`}>{v}</p></div>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setSharing((v) => !v)} data-guide="learn-share-web" className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Share2 size={14} />{L("แชร์ผลเป็นเว็บ", "Share as web page", "分享为网页")}</button>
        <span className="text-[12px] text-muted">{L("ลิงก์เปิดได้โดยไม่ต้องล็อกอิน แสดงข้อมูลสด (ชื่อ สาขา บท คะแนน — ไม่มีอีเมล)", "Opens without login, live data (names, branches, chapters, scores — no emails)", "无需登录即可打开，实时数据（不含邮箱）")}</span>
      </div>
      {sharing ? (
        <div className="rounded-2xl border border-line bg-surface p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span>{L("ลิงก์ของ", "Link for", "链接范围")} <b>{gid ? d.groups.find((g) => g.id === gid)?.name : L("ทุกกลุ่มที่เลือกอยู่", "all groups shown", "当前所有小组")}</b> · {L("หมดอายุใน", "expires in", "有效期")}</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-8 rounded-lg border border-line bg-surface px-2">{[[7, L("7 วัน", "7 days", "7 天")], [30, L("30 วัน", "30 days", "30 天")], [90, L("90 วัน", "90 days", "90 天")], [0, L("ไม่หมดอายุ", "never", "永不")]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <button onClick={() => void create()} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] inline-flex items-center gap-1"><Link2 size={12} />{L("สร้างลิงก์ & คัดลอก", "Create & copy link", "创建并复制")}</button>
            {err ? <span className="text-danger">{err}</span> : null}
          </div>
          {shares.length ? <div className="space-y-1.5">{shares.map((s) => (
            <div key={s.token} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[12.5px]">
              <Link2 size={13} className="text-brand" /><span className="flex-1 truncate">{s.title ?? "—"} · {L("หมดอายุ", "expires", "到期")} {fmt(s.expires_at)}</span>
              <button onClick={() => { const u = `${window.location.origin}/share/learning/${s.token}`; void navigator.clipboard.writeText(u).catch(() => window.prompt("", u)); setCopied(s.token); }} className="h-7 px-2 rounded-lg border border-line text-[11.5px]">{copied === s.token ? L("คัดลอกแล้ว ✓", "Copied ✓", "已复制 ✓") : L("คัดลอก", "Copy", "复制")}</button>
              <a href={`/share/learning/${s.token}`} target="_blank" rel="noreferrer" className="h-7 px-2 rounded-lg border border-line text-[11.5px] grid place-items-center">{L("เปิด", "Open", "打开")}</a>
              <button onClick={() => void post({ action: "report_unshare", token: s.token }).then(onChanged)} className="h-7 px-2 rounded-lg border border-line text-[11.5px] text-danger">{L("ปิดลิงก์", "Revoke", "停用")}</button>
            </div>))}</div> : null}
        </div>) : null}
      <LearningReport rep={d.report} roleL={roleL} onPerson={(r) => setOpen(r)} />
      {open ? <PersonDrawer r={open} groups={d.groups} roleL={roleL} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function PersonDrawer({ r, groups, roleL, onClose }: { r: ReportRow; groups: Group[]; roleL: (r: string) => string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const tx = useTx();
  const [att, setAtt] = useState<{ id: string; topic_id: string; score: number; total: number; pct: number; pass_pct: number; passed: boolean; created_at: string; seconds: number | null }[] | null>(null), [copied, setCopied] = useState("");
  useEffect(() => { if (!r.key) return; void fetch(`/api/guide?kind=attempts&person=${encodeURIComponent(r.key)}`, { cache: "no-store" }).then((x) => x.json()).then((j) => setAtt(j.attempts ?? [])).catch(() => setAtt([])); }, [r.key]);
  const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const share = async (id: string) => { try { const j = await post({ action: "share", attempt_id: id }); const u = `${window.location.origin}${j.path}`; try { await navigator.clipboard.writeText(u); } catch { window.prompt("", u); } setCopied(id); setTimeout(() => setCopied(""), 2500); } catch { /* ไม่มีสิทธิ์ */ } };
  const gname = new Map(groups.map((g) => [g.id, g.name]));
  return (
    <Drawer open onClose={onClose} width="lg" title={r.name} subtitle={`${roleL(r.role)}${r.branch ? ` · ${r.branch}` : ""}${r.groups.length ? ` · ${r.groups.map((g) => gname.get(g)).filter(Boolean).join(", ")}` : ""}`}>
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-4 gap-2 text-center">
          {[[L("ครบ/ต้องเรียน", "Done", "完成"), `${r.done}/${r.required}`], [L("เรียนจบ", "Learned", "学完"), r.learned], [L("สอบผ่าน", "Passed", "通过"), r.passed], [L("เฉลี่ย", "Avg", "平均"), r.avg == null ? "—" : `${Math.round(r.avg)}%`]].map(([k, v]) => <div key={String(k)} className="rounded-2xl bg-surface2/70 py-3"><p className="text-[11px] text-muted">{k}</p><p className="text-[19px] font-bold tnum">{v}</p></div>)}
        </div>
        <LearningReport rep={{ groups: [], rows: [{ ...r, key: undefined }] }} roleL={roleL} compact />
        <div>
          <p className="text-[12.5px] font-semibold text-muted mb-2">{L("ประวัติการสอบทุกครั้ง", "Every quiz attempt", "全部测验记录")}</p>
          {!att ? <Loader2 size={16} className="animate-spin text-muted" /> : !att.length ? <p className="text-[12.5px] text-muted">—</p> : (
            <div className="space-y-1.5">{att.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[12.5px]">
                {a.passed ? <Check size={14} className="text-ok shrink-0" /> : <X size={14} className="text-danger shrink-0" />}
                <span className="flex-1 min-w-0 truncate">{tx(topicById(a.topic_id)?.title)}</span>
                <span className="tnum font-semibold">{Math.round(Number(a.pct))}%</span><span className="tnum text-muted">{a.score}/{a.total}</span>
                {a.seconds ? <span className="tnum text-muted">{Math.floor(a.seconds / 60)}:{String(a.seconds % 60).padStart(2, "0")}</span> : null}
                <span className="text-muted whitespace-nowrap">{fmt(a.created_at)}</span>
                <button onClick={() => useAttemptReview.getState().open(a.id, r.key ?? "me")} className="h-7 px-2 rounded-lg border border-line text-[11.5px] hover:border-brand/50 hover:text-brand">{L("เฉลย", "Review", "解析")}</button>
                <button onClick={() => void share(a.id)} title={L("คัดลอกลิงก์แชร์คะแนน", "Copy score link", "复制成绩链接")} className="p-1 rounded-md hover:bg-surface2 text-muted hover:text-brand">{copied === a.id ? <Check size={13} /> : <Share2 size={13} />}</button>
              </div>))}</div>)}
        </div>
      </div>
    </Drawer>
  );
}

// ── ตรวจข้อเขียน ────────────────────────────────────────────────
type RvItem = { id: string; person_key: string; display: string; avatar: string | null; title: string | null; branch: string; topic_id: string; score: number; total: number; pct: number; pass_pct: number; min_correct: number | null; passed: boolean; status: string; points: number; max_points: number; grader_name: string | null; graded_at: string | null; created_at: string;
  written: { id: string; q: T3; answer: string; max: number; rubric: T3 | null; points: number | null; comment: string | null }[] };
function Reviews({ group, roleL, onChanged }: { group: string; roleL: (r: string) => string; onChanged: () => void }) {
  const { L, locale } = useI18n();
  const tx = useTx();
  const [st, setSt] = useState<"pending" | "graded">("pending"), [items, setItems] = useState<RvItem[] | null>(null), [tick, setTick] = useState(0);
  useEffect(() => { setItems(null); void fetch(`/api/guide?kind=reviews&status=${st}&group=${encodeURIComponent(group)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setItems(j.items ?? [])).catch(() => setItems([])); }, [st, group, tick]);
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  void roleL;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{(["pending", "graded"] as const).map((v) => <button key={v} onClick={() => setSt(v)} className={`h-8 px-3 rounded-[10px] text-[12.5px] ${st === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{v === "pending" ? L("รอตรวจ", "To grade", "待批改") : L("ตรวจแล้ว (แก้คะแนนย้อนหลังได้)", "Graded (editable)", "已批改（可修改）")}</button>)}</div>
        <p className="text-[12px] text-muted flex-1">{L("อ่านคำตอบ เทียบกับแนวคำตอบ ให้คะแนน + คอมเมนต์ แล้วกด \"ส่งคะแนน\" — คะแนนจะขึ้นให้พนักงานทันที", "Read the answer, compare with the marking guide, score + comment, then \"Send score\" — it shows to the learner right away", "阅读答案、对照参考答案打分并评语，点「发送分数」后学员立即可见")}</p>
      </div>
      {!items ? <Loader2 size={16} className="animate-spin text-muted" /> : !items.length ? <div className="rounded-2xl border border-dashed border-line p-10 text-center text-[13px] text-muted">{st === "pending" ? L("ไม่มีข้อเขียนรอตรวจ 🎉", "Nothing to grade 🎉", "暂无待批改 🎉") : L("ยังไม่มีที่ตรวจแล้ว", "Nothing graded yet", "暂无已批改")}</div> : null}
      <div className="space-y-3">{(items ?? []).map((it) => <ReviewCard key={it.id} it={it} tx={tx} fmt={fmt} onDone={() => { setTick((x) => x + 1); onChanged(); }} />)}</div>
    </div>);
}
function ReviewCard({ it, tx, fmt, onDone }: { it: RvItem; tx: (t: T3 | null | undefined) => string; fmt: (s: string | null) => string; onDone: () => void }) {
  const { L } = useI18n();
  const [g, setG] = useState<Record<string, { points: string; comment: string }>>(() => Object.fromEntries(it.written.map((w) => [w.id, { points: w.points == null ? "" : String(w.points), comment: w.comment ?? "" }])));
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [res, setRes] = useState<{ pct: number; passed: boolean; status: string } | null>(null);
  const auto = it.status === "pending" ? Number(it.points) : Number(it.points) - it.written.reduce((s, w) => s + (w.points ?? 0), 0);
  const wSum = it.written.reduce((s, w) => s + (Number(g[w.id]?.points) || 0), 0);
  const preview = Math.round(((auto + wSum) / Math.max(1, Number(it.max_points))) * 1000) / 10;
  const allSet = it.written.every((w) => g[w.id]?.points !== "");
  const send = async () => {
    setBusy(true); setErr("");
    try { const j = await post({ action: "review_grade", attempt_id: it.id, grades: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { points: v.points === "" ? null : Number(v.points), comment: v.comment }])) }); setRes(j); onDone(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  return (
    <div className="rounded-2xl border border-line bg-surface p-4" data-guide="learn-review-card">
      <div className="flex flex-wrap items-center gap-3">
        <Face src={it.avatar} name={it.display} />
        <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold truncate">{it.display}</p><p className="text-[11.5px] text-muted truncate">{[it.title, it.branch].filter(Boolean).join(" · ")}</p></div>
        <div className="text-right"><p className="text-[13px] font-semibold">{tx(topicById(it.topic_id)?.title)}</p><p className="text-[11.5px] text-muted">{L("ส่งเมื่อ", "Submitted", "提交于")} {fmt(it.created_at)}{it.graded_at ? ` · ${L("ตรวจโดย", "graded by", "批改人")} ${it.grader_name ?? ""} ${fmt(it.graded_at)}` : ""}</p></div>
      </div>
      <p className="mt-2 text-[12px] text-muted">{L(`ข้อตัวเลือกได้ ${auto} คะแนน · ข้อเขียน ${it.written.length} ข้อ · คะแนนเต็มทั้งชุด ${it.max_points} · เกณฑ์ผ่าน ${it.pass_pct}%${it.min_correct ? ` + ถูก ≥${it.min_correct} ข้อ` : ""}`, `Multiple choice ${auto} pts · ${it.written.length} written · total ${it.max_points} · pass ${it.pass_pct}%${it.min_correct ? ` + ≥${it.min_correct} correct` : ""}`, `选择题 ${auto} 分 · 问答 ${it.written.length} 题 · 满分 ${it.max_points} · 及格 ${it.pass_pct}%`)}</p>
      <div className="mt-3 space-y-3">{it.written.map((w, i) => (
        <div key={w.id} className="rounded-xl border border-line p-3">
          <p className="text-[13.5px] font-semibold">✍️ {i + 1}. {tx(w.q)} <span className="text-[11.5px] font-normal text-muted">({L(`เต็ม ${w.max}`, `max ${w.max}`, `满分 ${w.max}`)})</span></p>
          {tx(w.rubric) ? <p className="mt-1 text-[12px] text-muted">📝 {L("แนวคำตอบ", "Marking guide", "参考答案")}: {tx(w.rubric)}</p> : null}
          <p className="mt-2 text-[13px] whitespace-pre-wrap rounded-xl bg-surface2/60 px-3 py-2.5 leading-relaxed">{w.answer || <span className="text-muted">{L("(ไม่ได้ตอบ)", "(no answer)", "（未作答）")}</span>}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="text-[12.5px] inline-flex items-center gap-1.5">{L("คะแนน", "Score", "得分")}<input type="number" min={0} max={w.max} step={0.5} value={g[w.id]?.points ?? ""} onChange={(e) => setG((x) => ({ ...x, [w.id]: { ...x[w.id], points: e.target.value } }))} className="w-20 h-9 rounded-lg border border-line bg-bg px-2 text-right tnum" />/ {w.max}</label>
            <div className="flex gap-1">{[0, Math.round(w.max / 2 * 2) / 2, w.max].filter((v, k, a) => a.indexOf(v) === k).map((v) => <button key={v} onClick={() => setG((x) => ({ ...x, [w.id]: { ...x[w.id], points: String(v) } }))} className="h-8 px-2 rounded-lg border border-line text-[11.5px] tnum">{v}</button>)}</div>
            <input value={g[w.id]?.comment ?? ""} onChange={(e) => setG((x) => ({ ...x, [w.id]: { ...x[w.id], comment: e.target.value } }))} placeholder={L("คอมเมนต์ถึงพนักงาน (ไม่บังคับ)", "Comment to the learner (optional)", "给学员的评语（可选）")} className="flex-1 min-w-[200px] h-9 rounded-lg border border-line bg-bg px-2.5 text-[12.5px]" />
          </div>
        </div>))}</div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px]">{L("คะแนนรวม", "Total", "总分")}: <b className="tnum">{preview}%</b> <span className={`text-[12px] ${preview >= it.pass_pct ? "text-ok" : "text-warn"}`}>{allSet ? (preview >= it.pass_pct ? L("→ ผ่าน", "→ pass", "→ 通过") : L("→ ไม่ผ่าน", "→ fail", "→ 未通过")) : ""}</span></span>
        {err ? <span className="text-[12px] text-danger">{err}</span> : null}
        {res ? <span className="text-[12px] text-ok">✓ {L(`ส่งคะแนนแล้ว ${res.pct}% ${res.passed ? "ผ่าน" : res.status === "final" ? "ไม่ผ่าน" : "(ยังตรวจไม่ครบ)"}`, `Sent ${res.pct}% ${res.passed ? "pass" : res.status === "final" ? "fail" : "(incomplete)"}`, `已发送 ${res.pct}%`)}</span> : null}
        <span className="flex-1" />
        <button onClick={() => void send()} disabled={busy} data-guide="learn-review-send" className="h-10 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}{it.status === "final" ? L("แก้คะแนน & ส่งใหม่", "Update & resend", "修改并重新发送") : L("ส่งคะแนน", "Send score", "发送分数")}</button>
      </div>
    </div>);
}

// ── กำหนดการเรียน ─────────────────────────────────────────────────
function Assignments({ d, group, roleL, onSaved }: { d: Admin; group: string; roleL: (r: string) => string; onSaved: () => void }) {
  const { L } = useI18n();
  const tx = useTx();
  const [edit, setEdit] = useState<Assignment | null>(null);
  const gid = group === "all" ? null : group;
  const list = d.assignments.filter((a) => (gid ? a.group_id === gid : true));
  const firstGroup = gid ?? d.groups.find((g) => g.isLeader || g.canEdit)?.id ?? null;
  const blank: Assignment = { title: "", group_id: firstGroup, target_type: firstGroup ? "group" : "all", targets: [], topics: [], pass_pct: 80, require_quiz: true, start_date: null, due_date: null, active: true, question_count: null, shuffle_questions: true, shuffle_choices: true, time_limit_min: null, max_attempts: null, relearn_on_fail: true, require_practice: false };
  const gname = new Map(d.groups.map((g) => [g.id, g.name]));
  const who = (a: Assignment) => a.group_id ? `${gname.get(a.group_id) ?? "?"} · ${a.target_type === "group" ? L("ทั้งกลุ่ม", "whole group", "全组") : L(`${a.targets.length} คน`, `${a.targets.length} people`, `${a.targets.length} 人`)}`
    : a.target_type === "all" ? L("ทั้งบริษัท", "Whole company", "全公司") : a.target_type === "role" ? a.targets.map(roleL).join(", ") : L(`${a.targets.length} คน`, `${a.targets.length} people`, `${a.targets.length} 人`);
  const del = async (a: Assignment) => { if (a.id && window.confirm(L(`ลบ "${a.title}"? ประวัติการเรียน/คะแนนยังอยู่`, `Delete "${a.title}"? History is kept`, `删除「${a.title}」？记录保留`))) { await post({ action: "assignment_delete", id: a.id }).catch(() => {}); onSaved(); } };
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <p className="text-[12.5px] text-muted flex-1">{L("เลือกว่าใครในกลุ่มต้องเรียนและสอบบทไหน ตั้งเกณฑ์ผ่าน ช่วงเวลา และรูปแบบการสอบ — ผู้เรียนเห็นในหน้า \"การเรียนของฉัน\" และตัวเลขแดงบนปุ่มคู่มือ", "Choose who must learn and pass which chapters, the pass mark, dates and quiz rules — learners see it under \"My learning\" and as a red count on the Guide button", "选择谁需学习并通过哪些章节、及格线、时间与测验规则")}</p>
        <button onClick={() => setEdit(blank)} data-guide="learn-assign-new" disabled={!d.manageAll && !d.groups.some((g) => g.isLeader)} className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"><Plus size={14} />{L("กำหนดการเรียนใหม่", "New assignment", "新建分配")}</button>
      </div>
      {!list.length ? <div className="rounded-2xl border border-dashed border-line p-10 text-center text-[13px] text-muted">{L("ยังไม่ได้กำหนด — สมาชิกยังเรียนเองได้ตามปกติ", "Nothing assigned — members can still self-study", "暂无分配 — 成员仍可自学")}</div> : null}
      <div className="grid gap-2 md:grid-cols-2">{list.map((a) => (
        <div key={a.id} className={`rounded-2xl border border-line bg-surface p-4 ${a.active ? "" : "opacity-60"}`}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-semibold">{a.title}{!a.active ? <span className="ml-2 text-[11px] text-muted">({L("ปิดใช้", "inactive", "停用")})</span> : null}</p>
              <p className="text-[12px] text-muted mt-0.5">{who(a)} · {L(`${a.topics.length} บท`, `${a.topics.length} chapters`, `${a.topics.length} 章`)}</p>
              <div className="mt-1.5 flex flex-wrap gap-1 text-[11px]">
                <span className="px-2 py-0.5 rounded-full bg-brand/10 text-brand">{L("ผ่าน", "pass", "及格")} {a.pass_pct}%</span>
                {Object.keys(a.topic_rules ?? {}).length ? <span className="px-2 py-0.5 rounded-full bg-brand/10 text-brand">{L(`+ เกณฑ์รายบท ${Object.keys(a.topic_rules ?? {}).length} บท`, `+ rules for ${Object.keys(a.topic_rules ?? {}).length} chapters`, `+ ${Object.keys(a.topic_rules ?? {}).length} 章单独规则`)}</span> : null}
                {a.start_date || a.due_date ? <span className="px-2 py-0.5 rounded-full bg-surface2"><CalendarClock size={10} className="inline mr-0.5" />{a.start_date ?? "…"} → {a.due_date ?? "…"}</span> : null}
                <span className="px-2 py-0.5 rounded-full bg-surface2">{a.question_count == null ? L("สอบทุกข้อ", "all questions", "全部题目") : L(`สุ่ม ${a.question_count} ข้อ/ครั้ง`, `${a.question_count} Qs per try`, `每次 ${a.question_count} 题`)}</span>
                {a.shuffle_questions || a.shuffle_choices ? <span className="px-2 py-0.5 rounded-full bg-surface2"><Shuffle size={10} className="inline mr-0.5" />{L("สลับ", "shuffle", "打乱")}</span> : null}
                {a.time_limit_min ? <span className="px-2 py-0.5 rounded-full bg-surface2"><Timer size={10} className="inline mr-0.5" />{a.time_limit_min} {L("นาที", "min", "分钟")}</span> : null}
                {a.max_attempts ? <span className="px-2 py-0.5 rounded-full bg-surface2"><Repeat size={10} className="inline mr-0.5" />{L(`≤${a.max_attempts} ครั้ง`, `≤${a.max_attempts} tries`, `≤${a.max_attempts} 次`)}</span> : null}
                {a.require_practice ? <span className="px-2 py-0.5 rounded-full bg-ok/12 text-ok"><Dumbbell size={10} className="inline mr-0.5" />{L("ต้องผ่านแบบฝึก", "practice required", "须通过练习")}</span> : null}
                {a.relearn_on_fail ? <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn">{L("ไม่ผ่าน = เรียนใหม่", "fail = relearn", "未过=重学")}</span> : null}
                {!a.require_quiz ? <span className="px-2 py-0.5 rounded-full bg-surface2">{L("ไม่บังคับสอบ", "quiz optional", "测验可选")}</span> : null}
              </div>
            </div>
            <button onClick={() => setEdit(a)} className="p-1.5 rounded-lg hover:bg-surface2 text-muted"><Pencil size={14} /></button>
            <button onClick={() => void del(a)} className="p-1.5 rounded-lg hover:bg-surface2 text-muted hover:text-danger"><Trash2 size={14} /></button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">{a.topics.slice(0, 8).map((t) => <span key={t} className="px-2 py-0.5 rounded-full border border-line text-[11px]">{tx(topicById(t)?.title)}</span>)}{a.topics.length > 8 ? <span className="text-[11px] text-muted">+{a.topics.length - 8}</span> : null}</div>
        </div>))}</div>
      {edit ? <AssignDrawer a={edit} d={d} roleL={roleL} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); onSaved(); }} /> : null}
    </div>
  );
}

function AssignDrawer({ a, d, roleL, onClose, onSaved }: { a: Assignment; d: Admin; roleL: (r: string) => string; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const tx = useTx();
  const [f, setF] = useState<Assignment>(a), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [tq, setTq] = useState("");
  const set = (p: Partial<Assignment>) => setF((x) => ({ ...x, ...p }));
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const editable = d.groups.filter((g) => g.isLeader || d.manageAll);
  const P = new Map(d.people.map((p) => [p.key, p]));
  const members = f.group_id ? (d.groups.find((g) => g.id === f.group_id)?.members ?? []).filter((m) => m.role === "member") : [];
  const groups = [...new Set(GUIDE_TOPICS.map((t) => t.group))];
  // คนที่ค้นเจอ (เก็บรูป/ตำแหน่งไว้แสดงในรายการที่เลือก)
  const [known, setKnown] = useState<Record<string, Found>>({});
  const info = (k: string) => known[k] ?? (P.get(k) ? { key: k, name: P.get(k)!.name, email: k.includes("@") ? k : null, avatar: P.get(k)!.avatar ?? null, title: P.get(k)!.title ?? null, dept: null, branch: P.get(k)!.branch, role: P.get(k)!.role, in_app: true } as Found : { key: k, name: k, email: null, avatar: null, title: null, dept: null, branch: "", role: "", in_app: false } as Found);
  const memberKeys = new Set(members.map((m) => m.person_key));
  const outsiders = f.group_id && f.target_type === "person" ? f.targets.filter((k) => !memberKeys.has(k)) : [];
  const save = async () => {
    setBusy(true); setErr("");
    try {
      // กำหนดรายคนในกลุ่ม: คนที่ยังไม่อยู่ในกลุ่ม → เพิ่มเป็นสมาชิกก่อน
      if (f.group_id && outsiders.length) {
        const g = d.groups.find((x) => x.id === f.group_id)!;
        await post({ action: "members_save", group_id: f.group_id, members: [...g.members.map((m) => ({ person_key: m.person_key, role: m.role })), ...outsiders.map((k) => ({ person_key: k, role: "member" }))] });
      }
      await post({ action: "assignment_save", assignment: f }); onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const lbl = "text-[12px] font-semibold text-muted";
  const num = (v: number | null, on: (n: number | null) => void, ph: string, min = 1, max = 240) => <input type="number" min={min} max={max} value={v ?? ""} placeholder={ph} onChange={(e) => on(e.target.value === "" ? null : Number(e.target.value))} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] tnum" />;
  const tog = (on: boolean, set1: (v: boolean) => void, t: string, sub: string, icon: React.ReactNode) => (
    <label className="flex items-start gap-2.5 text-[13px] cursor-pointer rounded-xl border border-line p-3"><input type="checkbox" className="mt-1" checked={on} onChange={(e) => set1(e.target.checked)} /><span className="flex-1"><span className="inline-flex items-center gap-1.5 font-medium">{icon}{t}</span><span className="block text-[11.5px] text-muted">{sub}</span></span></label>);
  return (
    <Drawer open onClose={onClose} width="xl" title={a.id ? L("แก้การกำหนดการเรียน", "Edit assignment", "编辑分配") : L("กำหนดการเรียนใหม่", "New assignment", "新建分配")}
      footer={<div className="flex items-center gap-2 w-full">{err ? <p className="text-[12px] text-danger flex-1">{err}</p> : <span className="flex-1" />}<button onClick={onClose} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={() => void save()} data-guide="learn-assign-save" disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{L("บันทึก", "Save", "保存")}</button></div>}>
      <div className="p-5 space-y-5">
        <div data-guide="learn-assign-title"><p className={lbl}>{L("ชื่อ", "Title", "名称")}</p><input value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={L("เช่น พนักงานใหม่ ต้องเรียนก่อนขาย", "e.g. New staff onboarding", "如：新员工入职")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
        <div data-guide="learn-assign-who">
          <p className={lbl}>{L("ใครต้องเรียน", "Who must learn", "谁需要学习")}</p>
          <select value={f.group_id ?? ""} onChange={(e) => { const g = e.target.value || null; set({ group_id: g, target_type: g ? "group" : "all", targets: [] }); }} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-2.5 text-[13px]">
            {editable.map((g) => <option key={g.id} value={g.id}>{L("กลุ่ม", "Group", "小组")}: {g.name}</option>)}
            {d.manageAll ? <option value="">{L("ระดับบริษัท (ไม่ผูกกลุ่ม)", "Company-wide (no group)", "全公司（不限小组）")}</option> : null}
          </select>
          <div className="mt-2 inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
            {(f.group_id ? (["group", "person"] as const) : (["all", "role", "person"] as const)).map((v) => <button key={v} onClick={() => set({ target_type: v, targets: v === "role" ? ["staff"] : [] })} className={`h-8 px-3 rounded-[10px] text-[12.5px] ${f.target_type === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{v === "group" ? L("ทั้งกลุ่ม", "Whole group", "全组") : v === "all" ? L("ทุกคน", "Everyone", "所有人") : v === "role" ? L("ตามตำแหน่ง", "By role", "按角色") : L("เลือกรายคน", "Pick people", "指定人员")}</button>)}
          </div>
          {f.target_type === "role" ? <div className="mt-2 flex flex-wrap gap-1.5">{ROLES.map((r) => <button key={r} onClick={() => set({ targets: toggle(f.targets, r) })} className={`h-8 px-3 rounded-full text-[12px] border ${f.targets.includes(r) ? "bg-brand text-white border-brand" : "border-line"}`}>{roleL(r)}</button>)}</div> : null}
          {f.target_type === "person" ? (
            <div className="mt-2 space-y-2">
              {f.targets.length ? <div className="rounded-xl border border-line divide-y divide-line/60">{f.targets.map((k) => { const p = info(k); return (
                <div key={k} className="flex items-center gap-2.5 px-3 py-2">
                  <Face src={p.avatar} name={p.name} size={30} />
                  <div className="min-w-0 flex-1"><p className="text-[13px] font-medium truncate">{p.name}</p><p className="text-[11px] text-muted truncate">{[p.title, p.dept, p.branch, p.role ? roleL(p.role) : "", p.email].filter(Boolean).join(" · ")}</p></div>
                  {f.group_id && !memberKeys.has(k) ? <span className="text-[10.5px] px-1.5 rounded-full bg-brand/10 text-brand shrink-0">{L("จะเพิ่มเข้ากลุ่ม", "will join group", "将加入小组")}</span> : null}
                  <button onClick={() => set({ targets: f.targets.filter((x) => x !== k) })} className="p-1 rounded-md text-muted hover:text-danger" title={L("เอาออก", "Remove", "移除")}><X size={14} /></button>
                </div>); })}</div> : null}
              {f.group_id && members.length ? <div className="flex flex-wrap gap-1.5"><span className="text-[11.5px] text-muted self-center">{L("สมาชิกในกลุ่ม:", "Group members:", "组内成员：")}</span>{members.filter((m) => !f.targets.includes(m.person_key)).slice(0, 12).map((m) => { const p = info(m.person_key); return <button key={m.person_key} onClick={() => set({ targets: [...f.targets, m.person_key] })} className="h-8 pl-1 pr-2.5 rounded-full border border-line text-[12px] inline-flex items-center gap-1.5 hover:border-brand/50"><Face src={p.avatar} name={p.name} size={24} />{p.name}</button>; })}</div> : null}
              <PersonSearch roleL={roleL} exclude={new Set(f.targets)} actions={(p) => <button onClick={() => { setKnown((x) => ({ ...x, [p.key]: p })); set({ targets: [...f.targets, p.key] }); }} className="h-8 px-2.5 rounded-lg bg-brand text-white text-[12px] inline-flex items-center gap-1"><Plus size={12} />{L("เพิ่ม", "Add", "添加")}</button>} />
              {outsiders.length ? <p className="text-[11.5px] text-muted">{L(`${outsiders.length} คนยังไม่อยู่ในกลุ่ม — กดบันทึกแล้วระบบเพิ่มเป็นสมาชิกกลุ่มให้อัตโนมัติ`, `${outsiders.length} not in the group yet — they'll be added as members when you save`, `${outsiders.length} 人尚不在组内 — 保存时自动加为成员`)}</p> : null}
            </div>) : null}
          {f.group_id && f.target_type === "group" ? <p className="mt-2 text-[12px] text-muted">{L(`สมาชิกในกลุ่มตอนนี้ ${members.length} คน (เพิ่มสมาชิกทีหลังก็ต้องเรียนด้วยอัตโนมัติ)`, `${members.length} members now (people added later are included automatically)`, `当前 ${members.length} 名成员（之后加入的成员自动包含）`)}</p> : null}
        </div>
        <div data-guide="learn-assign-topics">
          <div className="flex flex-wrap items-center gap-2"><p className={`${lbl} flex-1`}>{L(`บทที่ต้องเรียนและสอบ (${f.topics.length}/${GUIDE_TOPICS.length})`, `Chapters (${f.topics.length}/${GUIDE_TOPICS.length})`, `章节（${f.topics.length}/${GUIDE_TOPICS.length}）`)}</p>
            {(() => { const shown = GUIDE_TOPICS.filter((t) => !tq.trim() || [...t.title].join(" ").toLowerCase().includes(tq.trim().toLowerCase())); const allOn = shown.length > 0 && shown.every((t) => f.topics.includes(t.id));
              return <label data-guide="learn-assign-all" className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={allOn} onChange={() => set({ topics: allOn ? f.topics.filter((x) => !shown.some((t) => t.id === x)) : [...new Set([...f.topics, ...shown.map((t) => t.id)])] })} />{tq.trim() ? L(`ติ๊กทั้งหมดที่ค้นเจอ (${shown.length})`, `Tick all found (${shown.length})`, `全选搜索结果（${shown.length}）`) : L("ติ๊กทั้งหมด", "Tick all", "全选")}</label>; })()}
            <input value={tq} onChange={(e) => setTq(e.target.value)} placeholder={L("ค้นหาบท", "Search", "搜索")} className="h-8 w-40 rounded-lg border border-line bg-surface px-2 text-[12px]" /></div>
          <div className="mt-1 rounded-xl border border-line max-h-72 overflow-y-auto">{groups.map((g) => {
            const ts = GUIDE_TOPICS.filter((t) => t.group === g && (!tq.trim() || [...t.title].join(" ").toLowerCase().includes(tq.trim().toLowerCase()))); if (!ts.length) return null;
            const all = ts.every((t) => f.topics.includes(t.id));
            return (
              <div key={g} className="border-b border-line/60 last:border-0">
                <label className="flex items-center gap-2 px-3 py-1.5 bg-surface2/60 text-[12px] font-semibold cursor-pointer"><input type="checkbox" checked={all} onChange={() => set({ topics: all ? f.topics.filter((x) => !ts.some((t) => t.id === x)) : [...new Set([...f.topics, ...ts.map((t) => t.id)])] })} />{tx(GROUP_LABEL[g])}</label>
                {ts.map((t) => { const n = (d.qcount[t.id]?.builtin ?? 0) + (d.qcount[t.id]?.custom ?? 0); return <label key={t.id} className="flex items-center gap-2 px-6 py-1.5 hover:bg-surface2 text-[12.5px] cursor-pointer"><input type="checkbox" checked={f.topics.includes(t.id)} onChange={() => set({ topics: toggle(f.topics, t.id) })} /><span className="flex-1">{tx(t.title)}</span><span className="text-[11px] text-muted">{L(`${t.steps.length} ขั้น · ${n} ข้อสอบ`, `${t.steps.length} steps · ${n} Qs`, `${t.steps.length} 步 · ${n} 题`)}</span></label>; })}
              </div>);
          })}</div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" data-guide="learn-assign-rules">
          <div><p className={lbl}>{L("เกณฑ์ผ่าน (%)", "Pass mark (%)", "及格线（%）")}</p>{num(f.pass_pct, (n) => set({ pass_pct: n ?? 80 }), "80", 1, 100)}</div>
          <div><p className={lbl}>{L("จำนวนข้อต่อครั้ง", "Questions per quiz", "每次题数")}</p>{num(f.question_count, (n) => set({ question_count: n }), L("ทุกข้อในบท", "All in chapter", "全部"), 1, 100)}<p className="mt-1 text-[10.5px] text-muted leading-snug">{L("เว้นว่าง = สอบทุกข้อ · ใส่เลข = สุ่มเท่านั้นข้อต่อครั้ง (ใช้เมื่อคลังข้อสอบมีเยอะ)", "Blank = every question · a number = draw that many per try (for big banks)", "空=全部题目 · 数字=每次随机抽取")}</p></div>
          <div><p className={lbl}>{L("เวลาสอบ (นาที)", "Time limit (min)", "时限（分钟）")}</p>{num(f.time_limit_min, (n) => set({ time_limit_min: n }), L("ไม่จำกัด", "none", "不限"))}</div>
          <div><p className={lbl}>{L("สอบได้สูงสุด (ครั้ง)", "Max attempts", "最多次数")}</p>{num(f.max_attempts, (n) => set({ max_attempts: n }), L("ไม่จำกัด", "unlimited", "不限"), 1, 50)}</div>
          <div><p className={lbl}>{L("เริ่มเรียนได้ตั้งแต่", "Opens on", "开始日期")}</p><input type="date" value={f.start_date ?? ""} onChange={(e) => set({ start_date: e.target.value || null })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
          <div><p className={lbl}>{L("ต้องเสร็จภายใน", "Due date", "截止日期")}</p><input type="date" value={f.due_date ?? ""} onChange={(e) => set({ due_date: e.target.value || null })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
        </div>
        {f.topics.length ? (
          <div data-guide="learn-assign-topic-rules">
            <div className="flex items-center gap-2"><p className={`${lbl} flex-1`}>{L("เกณฑ์ผ่านรายบท (ไม่บังคับ — เว้นว่าง = ใช้เกณฑ์ภาพรวม)", "Per-chapter pass rules (optional — blank = overall rule)", "各章及格规则（可选 — 空=使用总体规则）")}</p>
              {Object.keys(f.topic_rules ?? {}).length ? <button onClick={() => set({ topic_rules: {} })} className="text-[12px] text-muted underline">{L("ล้างเกณฑ์รายบท", "Clear", "清除")}</button> : null}</div>
            <p className="text-[11.5px] text-muted mt-0.5">{L(`เกณฑ์ภาพรวม ${f.pass_pct}% · ตั้งรายบทได้ทั้ง % และ \"ตอบถูกอย่างน้อยกี่ข้อ\" (ต้องผ่านทั้งสองเงื่อนไข) · ${f.question_count == null ? "สอบทุกข้อในบท" : `สุ่ม ${f.question_count} ข้อต่อครั้ง`}`, `Overall ${f.pass_pct}% · per chapter you can set a % and/or \"at least N correct\" (both must be met) · ${f.question_count == null ? "every question in the chapter" : `${f.question_count} questions per try`}`, `总体 ${f.pass_pct}% · 各章可设百分比和/或「至少答对 N 题」（须同时满足）· ${f.question_count == null ? "全部题目" : `每次 ${f.question_count} 题`}`)}</p>
            <div className="mt-1.5 rounded-xl border border-line max-h-64 overflow-y-auto">
              <table className="w-full text-[12.5px]"><thead className="bg-surface2/70 sticky top-0"><tr><th className="text-left px-3 py-1.5 font-medium">{L("บท", "Chapter", "章节")}</th><th className="px-2 py-1.5 font-medium w-24">{L("ผ่าน %", "Pass %", "及格%")}</th><th className="px-2 py-1.5 font-medium w-28">{L("ถูกอย่างน้อย (ข้อ)", "Min correct", "至少答对")}</th></tr></thead>
                <tbody>{f.topics.map((t) => { const r = f.topic_rules?.[t] ?? {}; const n = (d.qcount[t]?.builtin ?? 0) + (d.qcount[t]?.custom ?? 0);
                  const setR = (p: { pass_pct?: number | null; min_correct?: number | null }) => set({ topic_rules: { ...(f.topic_rules ?? {}), [t]: { ...r, ...p } } });
                  return (
                    <tr key={t} className="border-t border-line/60">
                      <td className="px-3 py-1.5">{tx(topicById(t)?.title)}<span className="ml-1.5 text-[10.5px] text-muted">{L(`${n} ข้อในคลัง`, `${n} in bank`, `题库 ${n}`)}</span></td>
                      <td className="px-2 py-1"><input type="number" min={1} max={100} value={r.pass_pct ?? ""} placeholder={String(f.pass_pct)} onChange={(e) => setR({ pass_pct: e.target.value === "" ? null : Number(e.target.value) })} className="w-full h-8 rounded-lg border border-line bg-surface px-2 text-right tnum" /></td>
                      <td className="px-2 py-1"><input type="number" min={1} max={f.question_count ?? 100} value={r.min_correct ?? ""} placeholder="—" onChange={(e) => setR({ min_correct: e.target.value === "" ? null : Number(e.target.value) })} className="w-full h-8 rounded-lg border border-line bg-surface px-2 text-right tnum" /></td>
                    </tr>); })}</tbody></table>
            </div>
          </div>) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          {tog(f.require_quiz, (v) => set({ require_quiz: v }), L("ต้องสอบผ่าน", "Must pass the quiz", "必须通过测验"), L("ปิด = เรียนจบบทก็นับว่าครบ", "Off = finishing the chapter is enough", "关闭 = 学完即可"), <ClipboardCheck size={14} />)}
          {tog(!!f.require_practice, (v) => set({ require_practice: v }), L("ต้องผ่านแบบฝึกจำลองด้วย", "Must pass the hands-on practice", "须通过模拟练习"), L("บทที่มีแบบฝึก (ออกบิล ตั้งราคา ลูกค้า รับโอน AI ฯลฯ) ต้องฝึกทำให้ผ่านเกณฑ์", "Chapters with a simulator (bill, price, customer, receiving, AI…) need a passing practice score", "有模拟练习的章节须练习达标"), <Dumbbell size={14} />)}
          {tog(f.relearn_on_fail, (v) => set({ relearn_on_fail: v }), L("ไม่ผ่าน ต้องกลับไปเรียนใหม่", "Fail → must relearn", "未通过需重学"), L("สอบไม่ผ่าน → ต้องเรียนบทนั้นจนจบอีกรอบก่อนสอบใหม่", "After failing, the chapter must be finished again before retrying", "未通过后须重新学完才能再考"), <RotateCcw size={14} />)}
          {tog(f.shuffle_questions, (v) => set({ shuffle_questions: v }), L("สุ่มลำดับข้อ", "Shuffle questions", "打乱题序"), L("แต่ละคน/แต่ละครั้งได้ข้อไม่เหมือนกัน", "Each attempt gets a different order/selection", "每次题目顺序不同"), <Shuffle size={14} />)}
          {tog(f.shuffle_choices, (v) => set({ shuffle_choices: v }), L("สลับตัวเลือก (ช้อยส์)", "Shuffle choices", "打乱选项"), L("ตำแหน่ง A/B/C/D สลับทุกครั้ง กันจำตำแหน่งคำตอบ", "A/B/C/D positions change every time", "每次选项位置不同"), <Shuffle size={14} />)}
          {tog(f.active, (v) => set({ active: v }), L("เปิดใช้", "Active", "启用"), L("ปิด = เก็บไว้แต่ไม่บังคับ", "Off = kept but not required", "关闭 = 保留但不强制"), <Check size={14} />)}
        </div>
      </div>
    </Drawer>
  );
}

// ── ข้อสอบ (ของกลุ่ม / ของบริษัท) ─────────────────────────────────
function Bank({ d, group, onSaved }: { d: Admin; group: string; onSaved: () => void }) {
  const { L } = useI18n();
  const tx = useTx();
  const [topic, setTopic] = useState(GUIDE_TOPICS[0]?.id ?? ""), [list, setList] = useState<{ builtin: { type?: string; q: T3; choices?: T3[]; items?: T3[]; answer?: number; explain: T3 }[]; custom: CQ[] } | null>(null), [edit, setEdit] = useState<CQ | null>(null), [tick, setTick] = useState(0);
  useEffect(() => { setList(null); void fetch(`/api/guide?kind=questions&topic=${encodeURIComponent(topic)}`, { cache: "no-store" }).then((r) => r.json()).then(setList).catch(() => setList({ builtin: [], custom: [] })); }, [topic, tick]);
  const gid = group === "all" ? null : group;
  const editable = d.groups.filter((g) => g.isLeader || d.manageAll);
  const targetGroup = gid ?? (d.manageAll ? null : editable[0]?.id ?? null);
  const gname = new Map(d.groups.map((g) => [g.id, g.name]));
  const custom = (list?.custom ?? []).filter((q) => (gid ? q.group_id === gid || !q.group_id : true));
  const blank: CQ = { topic_id: topic, group_id: targetGroup, q: ["", "", ""], choices: [["", "", ""], ["", "", ""], ["", "", ""], ["", "", ""]], answer: 0, explain: ["", "", ""], active: true };
  const refresh = () => { setTick((x) => x + 1); onSaved(); };
  const groupsT = [...new Set(GUIDE_TOPICS.map((t) => t.group))];
  const canEdit = (q: CQ) => (q.group_id ? editable.some((g) => g.id === q.group_id) : d.manageAll);
  const qcard = (q: { q: T3; choices: T3[]; answer: number; explain: T3 | null; type?: string; points?: number; rubric?: T3 | null }, tag: React.ReactNode, actions?: React.ReactNode, dim?: boolean) => q.type === "written" ? (
    <div className={`rounded-2xl border border-line bg-surface p-3.5 ${dim ? "opacity-55" : ""}`}>
      <div className="flex items-start gap-2"><p className="text-[13.5px] font-semibold flex-1">✍️ {tx(q.q)}</p><span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn text-[10.5px]">{L(`ข้อเขียน · ${q.points ?? 1} คะแนน`, `Written · ${q.points ?? 1} pts`, `问答 · ${q.points ?? 1} 分`)}</span>{tag}{actions}</div>
      {tx(q.rubric) ? <p className="mt-2 text-[12px] text-muted">📝 {L("แนวคำตอบ", "Marking guide", "参考答案")}: {tx(q.rubric)}</p> : null}
    </div>) : (
    <div className={`rounded-2xl border border-line bg-surface p-3.5 ${dim ? "opacity-55" : ""}`}>
      <div className="flex items-start gap-2"><p className="text-[13.5px] font-semibold flex-1">{tx(q.q)}</p>{tag}{actions}</div>
      <ul className="mt-2 space-y-1">{q.choices.map((c, k) => <li key={k} className={`text-[12.5px] flex gap-2 ${k === q.answer ? "text-ok font-medium" : "text-ink/80"}`}><span className="w-4">{"ABCDE"[k]}.</span><span>{tx(c)}</span>{k === q.answer ? <Check size={13} className="mt-0.5" /> : null}</li>)}</ul>
      {tx(q.explain) ? <p className="mt-2 text-[12px] text-muted">💡 {tx(q.explain)}</p> : null}
    </div>);
  return (
    <div className="grid gap-3 lg:grid-cols-[300px_1fr]">
      <div className="rounded-2xl border border-line bg-surface max-h-[70vh] overflow-y-auto">{groupsT.map((g) => (
        <div key={g}><p className="px-3 py-1.5 bg-surface2/60 text-[11.5px] font-semibold text-muted sticky top-0">{tx(GROUP_LABEL[g])}</p>
          {GUIDE_TOPICS.filter((t) => t.group === g).map((t) => { const n = (d.qcount[t.id]?.builtin ?? 0) + (d.qcount[t.id]?.custom ?? 0); return <button key={t.id} onClick={() => setTopic(t.id)} className={`w-full text-left px-3 py-2 text-[12.5px] flex items-center gap-2 border-l-2 ${topic === t.id ? "border-brand bg-brand/5 font-semibold" : "border-transparent hover:bg-surface2"}`}><span className="flex-1 min-w-0 truncate">{tx(t.title)}</span><span className="text-[11px] tnum text-muted">{n}</span></button>; })}
        </div>))}</div>
      <div className="space-y-3">
        <div className="flex items-center gap-2"><p className="text-[15px] font-semibold flex-1">{tx(topicById(topic)?.title)}</p><button onClick={() => setEdit(blank)} data-guide="learn-bank-add" disabled={!d.manageAll && !editable.length} className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"><Plus size={14} />{L("เพิ่มข้อสอบ", "Add question", "添加试题")}</button></div>
        <p className="text-[12px] text-muted">{L("ข้อสอบของกลุ่ม = ใช้สอบเฉพาะสมาชิกกลุ่มนั้น · ข้อสอบของบริษัท = ทุกคน · ข้อสอบมาตรฐาน = มากับคู่มือ (อัปเดตเมื่อระบบเปลี่ยน)", "Group questions apply to that group only · company questions to everyone · standard ones ship with the guide (updated with the app)", "小组试题仅用于该组 · 公司试题用于所有人 · 标准试题随指南更新")}</p>
        {!list ? <Loader2 size={16} className="animate-spin text-muted" /> : <>
          {custom.map((q) => <div key={q.id}>{qcard(q, <span className={`px-2 py-0.5 rounded-full text-[10.5px] ${q.group_id ? "bg-brand/10 text-brand" : "bg-ok/12 text-ok"}`}>{q.group_id ? `${L("กลุ่ม", "Group", "小组")}: ${gname.get(q.group_id) ?? "?"}` : L("ของบริษัท", "Company", "公司")}</span>, canEdit(q) ? <>
            <button onClick={() => void post({ action: "question_save", question: { ...q, active: !q.active } }).then(refresh)} className="p-1 rounded-md hover:bg-surface2 text-muted text-[11px]">{q.active ? L("ปิด", "Off", "停") : L("เปิด", "On", "启")}</button>
            <button onClick={() => setEdit(q)} className="p-1 rounded-md hover:bg-surface2 text-muted"><Pencil size={13} /></button>
            <button onClick={() => window.confirm(L("ลบข้อนี้?", "Delete this question?", "删除此题？")) && void post({ action: "question_delete", id: q.id }).then(refresh)} className="p-1 rounded-md hover:bg-surface2 text-muted hover:text-danger"><Trash2 size={13} /></button>
          </> : null, !q.active)}</div>)}
          <p className="text-[12px] font-semibold text-muted">{L(`ข้อสอบมาตรฐาน (${list.builtin.length})`, `Standard (${list.builtin.length})`, `标准试题（${list.builtin.length}）`)}</p>
          {list.builtin.map((q, i) => <div key={i}>{q.type === "order"
            ? <div className="rounded-2xl border border-line bg-surface p-3.5"><div className="flex items-start gap-2"><p className="text-[13.5px] font-semibold flex-1">{tx(q.q)}</p><span className="px-2 py-0.5 rounded-full bg-lavender text-[#4B3A8C] text-[10.5px]">{L("เรียงลำดับ", "ordering", "排序")}</span></div><ol className="mt-2 space-y-1 list-decimal pl-5">{(q.items ?? []).map((c, k) => <li key={k} className="text-[12.5px] text-ok">{tx(c)}</li>)}</ol>{tx(q.explain) ? <p className="mt-2 text-[12px] text-muted">💡 {tx(q.explain)}</p> : null}</div>
            : qcard({ q: q.q, choices: q.choices ?? [], answer: q.answer ?? 0, explain: q.explain }, <span className="px-2 py-0.5 rounded-full bg-surface2 text-muted text-[10.5px]">{L("มาตรฐาน", "standard", "标准")}</span>)}</div>)}
        </>}
      </div>
      {edit ? <QuestionDrawer q={edit} groups={d.manageAll ? [{ id: "", name: L("ของบริษัท (ทุกคน)", "Company (everyone)", "公司（所有人）") }, ...editable] : editable} onClose={() => setEdit(null)} onSave={async (q) => { await post({ action: "question_save", question: q }); setEdit(null); refresh(); }} /> : null}
    </div>
  );
}

function QuestionDrawer({ q, groups, onClose, onSave }: { q: CQ; groups: { id: string; name: string }[]; onClose: () => void; onSave: (q: CQ) => Promise<void> }) {
  const { L } = useI18n();
  const tx = useTx();
  const [f, setF] = useState<CQ>(() => ({ ...q, explain: q.explain ?? ["", "", ""] })), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const t3 = (v: T3, on: (v: T3) => void, ph: string) => (
    <div className="grid gap-1.5">{(["TH", "EN", "中文"] as const).map((lng, i) => <div key={lng} className="flex items-center gap-2"><span className="w-9 text-[10.5px] font-semibold text-muted">{lng}</span><input value={v[i]} onChange={(e) => { const n = [...v] as unknown as [string, string, string]; n[i] = e.target.value; on(n); }} placeholder={i === 0 ? ph : L("ไม่ใส่ = ใช้ภาษาไทยแทน", "optional", "可选")} className="flex-1 h-9 rounded-lg border border-line bg-surface px-2.5 text-[12.5px]" /></div>)}</div>);
  const written = f.type === "written";
  const save = async () => { setBusy(true); setErr(""); try { await onSave({ ...f, group_id: f.group_id || null, choices: written ? [] : f.choices.filter((c) => c[0].trim()) }); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  return (
    <Drawer open onClose={onClose} width="lg" title={q.id ? L("แก้ข้อสอบ", "Edit question", "编辑试题") : L("เพิ่มข้อสอบ", "Add question", "添加试题")} subtitle={tx(topicById(f.topic_id)?.title)}
      footer={<div className="flex items-center gap-2 w-full">{err ? <p className="text-[12px] text-danger flex-1">{err}</p> : <span className="flex-1" />}<button onClick={onClose} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={() => void save()} disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{L("บันทึก", "Save", "保存")}</button></div>}>
      <div className="p-5 space-y-5">
        <div><p className="text-[12px] font-semibold text-muted mb-1.5">{L("ใช้กับ", "Applies to", "适用于")}</p><select value={f.group_id ?? ""} onChange={(e) => setF({ ...f, group_id: e.target.value || null })} className="w-full h-10 rounded-xl border border-line bg-surface px-2.5 text-[13px]">{groups.map((g) => <option key={g.id} value={g.id}>{g.id ? `${L("กลุ่ม", "Group", "小组")}: ${g.name}` : g.name}</option>)}</select></div>
        <div data-guide="learn-q-type">
          <p className="text-[12px] font-semibold text-muted mb-1.5">{L("ชนิดข้อสอบ", "Question type", "题型")}</p>
          <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{(["single", "written"] as const).map((t) => <button key={t} onClick={() => setF({ ...f, type: t, points: f.points ?? 5, choices: t === "single" && !f.choices.length ? [["", "", ""], ["", "", ""], ["", "", ""], ["", "", ""]] : f.choices })} className={`h-9 px-3.5 rounded-[10px] text-[12.5px] ${(f.type ?? "single") === t ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t === "single" ? L("ตัวเลือก (ตรวจอัตโนมัติ)", "Multiple choice (auto)", "选择题（自动）") : L("ข้อเขียน (หัวหน้าตรวจ)", "Written (leader grades)", "问答题（组长批改）")}</button>)}</div>
        </div>
        <div data-guide="learn-q-text"><p className="text-[12px] font-semibold text-muted mb-1.5">{written ? L("คำถาม / โจทย์ให้เขียนตอบ", "Question / writing prompt", "题目/作答要求") : L("คำถาม", "Question", "问题")}</p>{t3(f.q, (v) => setF({ ...f, q: v }), written ? L("เช่น อธิบายขั้นตอนรับคืนสินค้าที่ชำรุด", "e.g. Explain how to take back a damaged item", "如：说明退回损坏商品的步骤") : L("พิมพ์คำถาม", "Question", "问题"))}</div>
        {written ? <>
          <div><p className="text-[12px] font-semibold text-muted mb-1.5">{L("คะแนนเต็มข้อนี้", "Points for this question", "本题满分")}</p><input type="number" min={1} max={20} value={f.points ?? 5} onChange={(e) => setF({ ...f, points: Number(e.target.value) })} className="w-28 h-10 rounded-xl border border-line bg-surface px-3 text-[13px] tnum" /><p className="mt-1 text-[11.5px] text-muted">{L("ข้อตัวเลือกมีค่าข้อละ 1 คะแนน · ข้อเขียนให้คะแนนได้ 0 ถึงคะแนนเต็ม (ครึ่งคะแนนได้)", "Multiple choice = 1 point each · written can score 0 to max (halves allowed)", "选择题每题1分 · 问答题 0 至满分（可半分）")}</p></div>
          <div><p className="text-[12px] font-semibold text-muted mb-1.5">{L("แนวคำตอบ / เกณฑ์ให้คะแนน (ผู้ตรวจเห็นคนเดียว)", "Model answer / marking guide (graders only)", "参考答案/评分标准（仅批改者可见）")}</p>{t3(f.rubric ?? ["", "", ""], (v) => setF({ ...f, rubric: v }), L("เช่น ต้องมี: ตรวจสภาพ · สแกน SN · แจ้งหัวหน้า (ข้อละ 1–2 คะแนน)", "e.g. must mention: check condition · scan SN · notify supervisor", "如：须包含 检查状况·扫描SN·通知主管"))}</div>
        </> : <div>
          <p className="text-[12px] font-semibold text-muted mb-1.5">{L("ตัวเลือก (กดวงกลม = คำตอบที่ถูก)", "Choices (circle = correct answer)", "选项（圆圈 = 正确答案）")}</p>
          <div className="space-y-3">{f.choices.map((c, k) => (
            <div key={k} className={`rounded-xl border p-2.5 ${f.answer === k ? "border-ok bg-ok/5" : "border-line"}`}>
              <div className="flex items-center gap-2 mb-1.5"><button onClick={() => setF({ ...f, answer: k })} className={`h-5 w-5 rounded-full border-2 ${f.answer === k ? "border-ok bg-ok" : "border-line"}`} aria-label="correct" /><span className="text-[12px] font-semibold">{"ABCDE"[k]}</span>{f.answer === k ? <span className="text-[11px] text-ok">{L("คำตอบที่ถูก", "Correct", "正确")}</span> : null}<span className="flex-1" />{f.choices.length > 2 ? <button onClick={() => setF({ ...f, choices: f.choices.filter((_, j) => j !== k), answer: f.answer === k ? 0 : f.answer > k ? f.answer - 1 : f.answer })} className="p-1 text-muted hover:text-danger"><X size={13} /></button> : null}</div>
              {t3(c, (v) => setF({ ...f, choices: f.choices.map((x, j) => (j === k ? v : x)) }), L(`ตัวเลือก ${"ABCDE"[k]}`, `Choice ${"ABCDE"[k]}`, `选项 ${"ABCDE"[k]}`))}
            </div>))}</div>
          {f.choices.length < 5 ? <button onClick={() => setF({ ...f, choices: [...f.choices, ["", "", ""]] })} className="mt-2 h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Plus size={12} />{L("เพิ่มตัวเลือก", "Add choice", "添加选项")}</button> : null}
        </div>}
        <div><p className="text-[12px] font-semibold text-muted mb-1.5">{written ? L("คำอธิบายหลังตรวจ (ผู้สอบเห็นหลังได้คะแนน)", "Note shown to the learner after grading", "批改后给学员的说明") : L("เฉลย / เหตุผล (แสดงหลังส่งคำตอบ)", "Explanation (shown after submitting)", "解析（提交后显示）")}</p>{t3(f.explain ?? ["", "", ""], (v) => setF({ ...f, explain: v }), L("ทำไมข้อนี้ถูก", "Why it's correct", "为何正确"))}</div>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{L("เปิดใช้ในการสอบ", "Use in quizzes", "用于测验")}</label>
      </div>
    </Drawer>
  );
}

// ── กลุ่ม & สมาชิก ─────────────────────────────────────────────────
function Groups({ d, roleL, onSaved }: { d: Admin; roleL: (r: string) => string; onSaved: () => void }) {
  const { L } = useI18n();
  const [edit, setEdit] = useState<Group | null>(null), [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { void listBrands().then((bs) => setBrands([...new Map(bs.map((b) => [b.id, { id: b.id, name: b.name }])).values()].filter((b) => !d.brandScope || d.brandScope.includes(b.id)))).catch(() => {}); }, [d.brandScope]);
  const P = new Map(d.people.map((p) => [p.key, p]));
  const bname = new Map(brands.map((b) => [b.id, b.name]));
  const blank: Group = { id: "", name: "", description: null, brand_id: d.brandScope?.[0] ?? null, active: true, members: [], canEdit: true, isLeader: true };
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <p className="text-[12.5px] text-muted flex-1">{L("แต่ละกลุ่มมีหัวหน้าได้หลายคนและสมาชิกได้หลายคน · หัวหน้าเห็นและจัดการเฉพาะกลุ่มตัวเอง · เจ้าของกิจการ/ผู้มีสิทธิ์ทุกกลุ่มเห็นทั้งหมด (หรือตามแบรนด์ที่ดูแล)", "Each group can have several leaders and members · leaders see and manage only their groups · owners / all-group managers see everything (or within their brands)", "每组可有多名组长和成员 · 组长只看到并管理自己的小组 · 企业主/全组管理者可见全部（或其品牌范围）")}</p>
        {d.manageAll ? <button onClick={() => setEdit(blank)} data-guide="learn-group-new" className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Plus size={14} />{L("สร้างกลุ่ม", "New group", "新建小组")}</button> : null}
      </div>
      {!d.groups.length ? <div className="rounded-2xl border border-dashed border-line p-10 text-center text-[13px] text-muted">{d.manageAll ? L("ยังไม่มีกลุ่ม — กด \"สร้างกลุ่ม\" แล้วเลือกหัวหน้าและสมาชิก", "No groups yet — click \"New group\" and choose leaders and members", "暂无小组 — 点击「新建小组」") : L("คุณยังไม่ได้เป็นหัวหน้ากลุ่มใด", "You don't lead any group yet", "你尚未担任任何小组组长")}</div> : null}
      <div className="grid gap-2 md:grid-cols-2" data-guide="learn-groups-list">{d.groups.map((g) => {
        const leaders = g.members.filter((m) => m.role === "leader"), mem = g.members.filter((m) => m.role === "member");
        return (
          <div key={g.id} className={`rounded-2xl border border-line bg-surface p-4 ${g.active ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-semibold">{g.name}{g.isLeader ? <span className="ml-2 text-[11px] text-brand">★ {L("คุณเป็นหัวหน้า", "you lead", "你是组长")}</span> : null}</p>
                <p className="text-[12px] text-muted">{g.brand_id ? `${L("แบรนด์", "Brand", "品牌")}: ${bname.get(g.brand_id) ?? "—"} · ` : ""}{L(`หัวหน้า ${leaders.length} · สมาชิก ${mem.length}`, `${leaders.length} leaders · ${mem.length} members`, `组长 ${leaders.length} · 成员 ${mem.length}`)}</p>
                {g.description ? <p className="text-[12px] mt-1">{g.description}</p> : null}
              </div>
              <button onClick={() => setEdit(g)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Pencil size={12} />{d.manageAll ? L("แก้ไข", "Edit", "编辑") : L("จัดการสมาชิก", "Members", "成员")}</button>
            </div>
            <p className="mt-2 text-[12px]"><Crown size={11} className="inline text-warn mr-1" />{leaders.map((m) => P.get(m.person_key)?.name ?? m.person_key).join(", ") || "—"}</p>
            <p className="mt-1 text-[12px] text-muted line-clamp-2">{mem.map((m) => P.get(m.person_key)?.name ?? m.person_key).join(", ") || L("ยังไม่มีสมาชิก", "no members yet", "暂无成员")}</p>
          </div>);
      })}</div>
      {edit ? <GroupDrawer g={edit} d={d} brands={brands} roleL={roleL} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); onSaved(); }} /> : null}
    </div>
  );
}

function GroupDrawer({ g, d, brands, roleL, onClose, onSaved }: { g: Group; d: Admin; brands: { id: string; name: string }[]; roleL: (r: string) => string; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const [f, setF] = useState({ name: g.name, description: g.description ?? "", brand_id: g.brand_id ?? "", active: g.active });
  const [mem, setMem] = useState<Member[]>(g.members), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const P = new Map(d.people.map((p) => [p.key, p]));
  const isNew = !g.id;
  const canLeaders = d.manageAll;
  const roleOf = (k: string) => mem.find((m) => m.person_key === k)?.role;
  const setRole = (k: string, role: "leader" | "member" | null) => setMem((xs) => (role ? [...xs.filter((x) => x.person_key !== k), { group_id: g.id, person_key: k, role }] : xs.filter((x) => x.person_key !== k)));
  const [known, setKnown] = useState<Record<string, Found>>({});
  const save = async () => {
    setBusy(true); setErr("");
    try {
      let id = g.id;
      if (d.manageAll) { const j = await post({ action: "group_save", group: { id: g.id || undefined, ...f, brand_id: f.brand_id || null } }); id = j.id; }
      await post({ action: "members_save", group_id: id, members: mem.map((m) => ({ person_key: m.person_key, role: m.role })) });
      onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const del = async () => { if (window.confirm(L(`ลบกลุ่ม "${g.name}"? งานที่กำหนดและข้อสอบของกลุ่มจะถูกลบด้วย (ประวัติการเรียน/คะแนนรายคนยังอยู่)`, `Delete group "${g.name}"? Its assignments and questions are removed (personal history is kept)`, `删除小组「${g.name}」？其分配与试题将删除（个人记录保留）`))) { await post({ action: "group_delete", id: g.id }).catch(() => {}); onSaved(); } };
  const row = (k: string) => { const p = P.get(k), f2 = known[k]; const r = roleOf(k)!; const name = p?.name ?? f2?.name ?? k;
    const sub = [p?.title ?? f2?.title, f2?.dept, p?.branch || f2?.branch, p ? roleL(p.role) : ""].filter(Boolean).join(" · ");
    return (
    <div key={k} className="flex items-center gap-2.5 px-3 py-2 text-[12.5px] border-b border-line/50 last:border-0">
      <span className="relative"><Face src={p?.avatar ?? f2?.avatar} name={name} size={30} />{r === "leader" ? <Crown size={12} className="absolute -top-1 -right-1 text-warn bg-surface rounded-full" /> : null}</span>
      <span className="flex-1 min-w-0"><span className="block truncate font-medium">{name}{r === "leader" ? <span className="ml-1.5 text-[10.5px] text-warn">{L("หัวหน้า", "Leader", "组长")}</span> : null}</span><span className="block text-[11px] text-muted truncate">{sub || (k.includes("@") ? k : "")}</span></span>
      {canLeaders ? <button onClick={() => setRole(k, r === "leader" ? "member" : "leader")} className="h-7 px-2 rounded-lg border border-line text-[11px]">{r === "leader" ? L("เป็นสมาชิก", "Make member", "设为成员") : L("ตั้งเป็นหัวหน้า", "Make leader", "设为组长")}</button> : null}
      {canLeaders || r === "member" ? <button onClick={() => setRole(k, null)} className="p-1 rounded-md text-muted hover:text-danger" title={L("เอาออก", "Remove", "移除")}><UserMinus size={13} /></button> : null}
    </div>); };
  return (
    <Drawer open onClose={onClose} width="lg" title={isNew ? L("สร้างกลุ่มการเรียน", "New learning group", "新建学习小组") : g.name}
      footer={<div className="flex items-center gap-2 w-full">{!isNew && d.manageAll ? <button onClick={() => void del()} className="h-10 px-3 rounded-xl border border-line text-[13px] text-danger inline-flex items-center gap-1"><Trash2 size={13} />{L("ลบกลุ่ม", "Delete", "删除")}</button> : null}{err ? <p className="text-[12px] text-danger flex-1">{err}</p> : <span className="flex-1" />}<button onClick={onClose} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={() => void save()} disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{L("บันทึก", "Save", "保存")}</button></div>}>
      <div className="p-5 space-y-5">
        {d.manageAll ? <>
          <div data-guide="learn-group-name"><p className="text-[12px] font-semibold text-muted">{L("ชื่อกลุ่ม", "Group name", "小组名称")}</p><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={L("เช่น ทีมขาย MOVA ภาคกลาง", "e.g. MOVA central sales team", "如：MOVA 中部销售组")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><p className="text-[12px] font-semibold text-muted">{L("แบรนด์ (กำหนดว่าใครเห็นกลุ่มนี้)", "Brand (controls who can see it)", "品牌（决定可见范围）")}</p><select value={f.brand_id} onChange={(e) => setF({ ...f, brand_id: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-2.5 text-[13px]">{!d.brandScope ? <option value="">{L("ไม่ผูกแบรนด์ (เจ้าของเห็น)", "No brand (owners only)", "不限品牌（企业主可见）")}</option> : null}{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
            <label className="flex items-end gap-2 text-[13px] cursor-pointer pb-2"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{L("เปิดใช้", "Active", "启用")}</label>
          </div>
          <div><p className="text-[12px] font-semibold text-muted">{L("คำอธิบาย", "Description", "说明")}</p><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
        </> : <p className="text-[12.5px] text-muted">{L("หัวหน้ากลุ่มเพิ่ม/เอาสมาชิกออกได้ · การตั้งหัวหน้าทำได้โดยผู้มีสิทธิ์จัดการการเรียน", "Leaders can add/remove members · only learning managers can change leaders", "组长可增删成员 · 组长任命由学习管理员负责")}</p>}
        <div data-guide="learn-group-members">
          <p className="text-[12px] font-semibold text-muted mb-1.5">{L(`หัวหน้า & สมาชิก (${mem.length})`, `Leaders & members (${mem.length})`, `组长与成员（${mem.length}）`)}{isNew ? ` — ${L("คุณจะเป็นหัวหน้าอัตโนมัติ", "you'll be a leader automatically", "你将自动成为组长")}` : ""}</p>
          <div className="rounded-xl border border-line max-h-64 overflow-y-auto">{[...mem].sort((a, b) => (a.role === b.role ? 0 : a.role === "leader" ? -1 : 1)).map((m) => row(m.person_key))}{!mem.length ? <p className="p-4 text-center text-[12.5px] text-muted">—</p> : null}</div>
        </div>
        <div>
          <p className="text-[12px] font-semibold text-muted mb-1.5">{L("เพิ่มคน", "Add people", "添加人员")}</p>
          <PersonSearch roleL={roleL} exclude={new Set(mem.map((m) => m.person_key))} actions={(p) => <>
            <button onClick={() => { setKnown((x) => ({ ...x, [p.key]: p })); setRole(p.key, "member"); }} className="h-8 px-2.5 rounded-lg bg-brand text-white text-[12px]">+ {L("สมาชิก", "Member", "成员")}</button>
            {canLeaders ? <button onClick={() => { setKnown((x) => ({ ...x, [p.key]: p })); setRole(p.key, "leader"); }} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Crown size={11} className="text-warn" />{L("หัวหน้า", "Leader", "组长")}</button> : null}
          </>} />
        </div>
      </div>
    </Drawer>
  );
}

