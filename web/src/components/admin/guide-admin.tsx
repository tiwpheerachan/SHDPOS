"use client";
// =====================================================================
// ผู้ใช้ › การเรียน & สอบ (สิทธิ์ guide.manage)
//   ผลการเรียน: รายคน (ต้องเรียนกี่บท · เรียนแล้ว · สอบผ่าน · คะแนนเฉลี่ย · ค้าง/เลยกำหนด) และรายบท · กดคน = รายละเอียดรายบท + ประวัติสอบ · Excel
//   กำหนดผู้ต้องเรียน: ทุกคน / ตามตำแหน่ง / รายคน × บทที่ต้องเรียน × เกณฑ์ผ่าน % × ต้องสอบไหม × กำหนดส่ง
//   คลังข้อสอบ: ข้อสอบมาตรฐาน (อ่านอย่างเดียว) + เพิ่ม/แก้/ปิดใช้ข้อสอบของเราเอง 3 ภาษา
//   คนที่ไม่ได้ถูกกำหนด ใช้คู่มือได้ตามปกติ (ไม่บังคับ)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Search, Download, Plus, Trash2, Pencil, X, Check, Users, BookOpen, ClipboardCheck, AlertTriangle, Award, Share2, Save, CalendarClock } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { downloadExcel, stampFilename } from "@/lib/export";
import { Drawer } from "@/components/ui";
import { GUIDE_TOPICS, topicById } from "@/lib/guide/registry";
import { GROUP_LABEL, type T3 } from "@/lib/guide/types";
import { ROLE_LABEL } from "@/lib/permissions";
import type { EmployeeRole } from "@/lib/types";

type Person = { key: string; name: string; role: string; branch: string; active: boolean };
type Prog = { person_key: string; person_name: string | null; topic_id: string; status: string; last_step: number; steps: number; views: number; completed_at: string | null; updated_at: string };
type Best = { pct: number; passed: boolean; attempts: number; at: string };
type Assignment = { id?: string; title: string; target_type: "all" | "role" | "person"; targets: string[]; topics: string[]; pass_pct: number; require_quiz: boolean; due_date: string | null; active: boolean; created_by?: string | null; created_at?: string };
type CQ = { id?: string; topic_id: string; q: T3; choices: T3[]; answer: number; explain: T3 | null; active: boolean; created_by?: string | null };
type Data = { people: Person[]; progress: Prog[]; best: Record<string, Record<string, Best>>; assignments: Assignment[]; questions: CQ[]; qcount: Record<string, { builtin: number; custom: number }> };

const ROLES: EmployeeRole[] = ["staff", "supervisor", "manager", "brand_admin", "auditor", "owner"];
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export function GuideAdmin() {
  const { L, locale } = useI18n();
  const tx = useCallback((t: T3 | null | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
  const [tab, setTab] = useState<"results" | "assign" | "bank">("results");
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(""), [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true; setErr("");
    void fetch("/api/guide?kind=admin", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setD(j); }).catch((e) => alive && setErr(String(e instanceof Error ? e.message : e)));
    return () => { alive = false; };
  }, [tick]);
  const reload = () => setTick((x) => x + 1);
  const roleL = (r: string) => (ROLE_LABEL[r as EmployeeRole] ? ROLE_LABEL[r as EmployeeRole][locale] : r || "—");
  const tabBtn = (k: typeof tab, icon: React.ReactNode, t: string) => <button onClick={() => setTab(k)} className={`h-9 px-3.5 rounded-xl text-[13px] inline-flex items-center gap-1.5 ${tab === k ? "bg-brand text-white shadow-sm font-semibold" : "text-muted hover:bg-surface2"}`}>{icon}{t}</button>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1">
          {tabBtn("results", <Users size={14} />, L("ผลการเรียน & สอบ", "Learning results", "学习与测验结果"))}
          {tabBtn("assign", <CalendarClock size={14} />, L("กำหนดผู้ต้องเรียน", "Assign training", "分配培训"))}
          {tabBtn("bank", <ClipboardCheck size={14} />, L("คลังข้อสอบ", "Question bank", "题库"))}
        </div>
        {!d && !err ? <Loader2 size={16} className="animate-spin text-muted" /> : null}
        <p className="text-[12px] text-muted ml-auto max-w-[460px]">{L("คนที่ไม่ได้ถูกกำหนด ใช้คู่มือได้ตามปกติ — ระบบบังคับเฉพาะบทที่กำหนดให้", "People without an assignment use guides freely — only assigned chapters are required", "未被分配的人可自由使用指南 — 仅分配的章节为必修")}</p>
      </div>
      {err ? <p className="rounded-xl bg-danger/8 text-danger text-sm px-3 py-2">{err}</p> : null}
      {d && tab === "results" ? <Results d={d} tx={tx} roleL={roleL} /> : null}
      {d && tab === "assign" ? <Assignments d={d} tx={tx} roleL={roleL} onSaved={reload} /> : null}
      {d && tab === "bank" ? <Bank d={d} tx={tx} onSaved={reload} /> : null}
    </div>
  );
}

// ── สถานะรายคน ──────────────────────────────────────────────────────
function useStatus(d: Data) {
  return useMemo(() => {
    const prog = new Map<string, Map<string, Prog>>();
    for (const p of d.progress) { const m = prog.get(p.person_key) ?? new Map(); m.set(p.topic_id, p); prog.set(p.person_key, m); }
    const applies = (a: Assignment, p: Person) => a.active && (a.target_type === "all" || (a.target_type === "role" && a.targets.includes(p.role)) || (a.target_type === "person" && a.targets.includes(p.key)));
    const t0 = today();
    const rows = d.people.map((p) => {
      const mine = d.assignments.filter((a) => applies(a, p));
      const req = new Map<string, { pass: number; quiz: boolean; due: string | null }>();
      for (const a of mine) for (const t of a.topics) { if (!topicById(t)) continue; const x = req.get(t); req.set(t, { pass: Math.max(x?.pass ?? 0, a.pass_pct), quiz: (x?.quiz ?? false) || a.require_quiz, due: [x?.due, a.due_date].filter(Boolean).sort()[0] ?? null }); }
      const pr = prog.get(p.key) ?? new Map<string, Prog>(), best = d.best[p.key] ?? {};
      const topics = [...req.entries()].map(([id, r]) => { const learned = pr.get(id)?.status === "completed"; const b = best[id]; const passed = !!b && b.pct >= r.pass; const done = learned && (!r.quiz || passed); return { id, ...r, learned, best: b, passed, done, overdue: !done && !!r.due && r.due < t0 }; });
      const studied = [...pr.values()];
      const scores = Object.values(best).map((b) => b.pct);
      const last = [...studied.map((x) => x.updated_at), ...Object.values(best).map((b) => b.at)].sort().pop() ?? null;
      return { p, topics, required: topics.length, learned: topics.filter((t) => t.learned).length, passed: topics.filter((t) => t.passed).length, done: topics.filter((t) => t.done).length, overdue: topics.filter((t) => t.overdue).length,
        studiedAll: studied.filter((x) => x.status === "completed").length, quizzes: Object.values(best).reduce((s, b) => s + b.attempts, 0), avg: scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : null, last, best, prog: pr };
    });
    return rows;
  }, [d]);
}
type Row = ReturnType<typeof useStatus>[number];

function Results({ d, tx, roleL }: { d: Data; tx: (t: T3 | null | undefined) => string; roleL: (r: string) => string }) {
  const { L, locale } = useI18n();
  const rows = useStatus(d);
  const [q, setQ] = useState(""), [f, setF] = useState<"assigned" | "pending" | "overdue" | "done" | "active" | "all">("assigned"), [role, setRole] = useState(""), [view, setView] = useState<"people" | "topics">("people");
  const [open, setOpen] = useState<Row | null>(null);
  const list = rows.filter((r) => {
    const t = q.trim().toLowerCase(); if (t && !`${r.p.name} ${r.p.key} ${r.p.branch}`.toLowerCase().includes(t)) return false;
    if (role && r.p.role !== role) return false;
    return f === "all" ? true : f === "assigned" ? r.required > 0 : f === "pending" ? r.required > r.done : f === "overdue" ? r.overdue > 0 : f === "done" ? r.required > 0 && r.done === r.required : r.studiedAll > 0 || r.quizzes > 0;
  }).sort((a, b) => b.overdue - a.overdue || (b.required - b.done) - (a.required - a.done) || a.p.name.localeCompare(b.p.name));
  const assigned = rows.filter((r) => r.required > 0);
  const kpi = [
    [L("คนที่ต้องเรียน", "People assigned", "需学习人数"), assigned.length, ""],
    [L("ครบแล้ว", "Completed", "已完成"), assigned.filter((r) => r.done === r.required).length, "text-ok"],
    [L("ยังค้าง", "In progress", "进行中"), assigned.filter((r) => r.done < r.required).length, "text-warn"],
    [L("เลยกำหนด", "Overdue", "已逾期"), assigned.filter((r) => r.overdue > 0).length, "text-danger"],
    [L("คนที่เคยเรียน/สอบ", "Active learners", "学习过的人"), rows.filter((r) => r.studiedAll > 0 || r.quizzes > 0).length, "text-brand"],
  ] as const;
  const chip = (v: typeof f, t: string) => <button onClick={() => setF(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${f === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t}</button>;
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const xls = () => downloadExcel(stampFilename("guide-learning"), [
    { key: "name", label: L("ชื่อ", "Name", "姓名"), map: (r: Row) => r.p.name }, { key: "key", label: L("บัญชี", "Account", "账号"), map: (r: Row) => r.p.key }, { key: "role", label: L("ตำแหน่ง", "Role", "角色"), map: (r: Row) => roleL(r.p.role) }, { key: "branch", label: L("สาขา", "Branch", "门店"), map: (r: Row) => r.p.branch },
    { key: "required", label: L("ต้องเรียน (บท)", "Required", "必修") }, { key: "learned", label: L("เรียนจบ", "Learned", "已学完") }, { key: "passed", label: L("สอบผ่าน", "Passed", "已通过") }, { key: "done", label: L("ครบเงื่อนไข", "Done", "已完成") }, { key: "overdue", label: L("เลยกำหนด", "Overdue", "逾期") },
    { key: "studiedAll", label: L("บทที่เรียนจบทั้งหมด", "All chapters learned", "已学完章节") }, { key: "quizzes", label: L("ครั้งที่สอบ", "Quiz attempts", "测验次数") }, { key: "avg", label: L("คะแนนเฉลี่ย %", "Avg score %", "平均分%"), map: (r: Row) => (r.avg == null ? "" : r.avg.toFixed(1)) }, { key: "last", label: L("ล่าสุด", "Last activity", "最近"), map: (r: Row) => fmt(r.last) },
  ], list);
  // รายบท
  const byTopic = useMemo(() => GUIDE_TOPICS.map((t) => {
    const asg = rows.filter((r) => r.topics.some((x) => x.id === t.id));
    const learned = rows.filter((r) => r.prog.get(t.id)?.status === "completed").length;
    const tried = rows.filter((r) => r.best[t.id]); const avg = tried.length ? tried.reduce((s, r) => s + r.best[t.id].pct, 0) / tried.length : null;
    return { t, assigned: asg.length, assignedDone: asg.filter((r) => r.topics.find((x) => x.id === t.id)?.done).length, learned, tested: tried.length, passed: tried.filter((r) => r.best[t.id].passed).length, avg, q: (d.qcount[t.id]?.builtin ?? 0) + (d.qcount[t.id]?.custom ?? 0) };
  }).sort((a, b) => b.assigned - a.assigned || b.learned - a.learned), [rows, d.qcount]);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">{kpi.map(([k, v, tone]) => <div key={k} className="rounded-2xl border border-line bg-surface px-4 py-3"><p className="text-[11.5px] text-muted">{k}</p><p className={`text-[22px] font-bold tnum ${tone}`}>{v}</p></div>)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{(["people", "topics"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${view === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{v === "people" ? L("รายคน", "By person", "按人") : L("รายบท", "By chapter", "按章节")}</button>)}</div>
        {view === "people" ? <>
          <div className="relative w-60"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / อีเมล / สาขา", "Search name / email / branch", "搜索")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
          <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">{chip("assigned", L("ถูกกำหนด", "Assigned", "已分配"))}{chip("pending", L("ยังค้าง", "Pending", "未完成"))}{chip("overdue", L("เลยกำหนด", "Overdue", "逾期"))}{chip("done", L("ครบแล้ว", "Done", "已完成"))}{chip("active", L("เคยเรียน/สอบ", "Learned anything", "学习过"))}{chip("all", L("ทุกคน", "Everyone", "全部"))}</div>
          <select value={role} onChange={(e) => setRole(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]"><option value="">{L("ทุกตำแหน่ง", "All roles", "全部角色")}</option>{ROLES.map((r) => <option key={r} value={r}>{roleL(r)}</option>)}</select>
          <button onClick={xls} className="ml-auto h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5"><Download size={13} />Excel</button>
        </> : null}
      </div>
      {view === "people" ? (
        <div className="rounded-2xl border border-line bg-surface overflow-auto max-h-[64vh]">
          <table className="w-full min-w-[980px] text-[12.5px] border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-brand text-white"><tr>{[L("ชื่อ", "Name", "姓名"), L("ตำแหน่ง", "Role", "角色"), L("สาขา", "Branch", "门店"), L("บทที่ต้องเรียน", "Required progress", "必修进度"), L("เรียนจบ", "Learned", "学完"), L("สอบผ่าน", "Passed", "通过"), L("คะแนนเฉลี่ย", "Avg", "平均"), L("ครั้งที่สอบ", "Attempts", "次数"), L("ล่าสุด", "Last", "最近")].map((h, i) => <th key={i} className={`px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap ${i >= 4 && i <= 7 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.p.key} onClick={() => setOpen(r)} className="cursor-pointer hover:bg-surface2/60">
                <td className="px-3 py-2 border-b border-line/60"><p className="font-medium truncate max-w-[220px]">{r.p.name}</p><p className="text-[10.5px] text-muted truncate max-w-[220px]">{r.p.key}</p></td>
                <td className="px-3 py-2 border-b border-line/60 whitespace-nowrap">{roleL(r.p.role)}</td>
                <td className="px-3 py-2 border-b border-line/60">{r.p.branch || "—"}</td>
                <td className="px-3 py-2 border-b border-line/60 min-w-[170px]">{r.required ? <div className="flex items-center gap-2"><div className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full ${r.done === r.required ? "bg-ok" : r.overdue ? "bg-danger" : "bg-brand"}`} style={{ width: `${(r.done / r.required) * 100}%` }} /></div><span className="tnum text-[11.5px] whitespace-nowrap">{r.done}/{r.required}</span>{r.overdue ? <span className="text-[10.5px] text-danger font-semibold whitespace-nowrap inline-flex items-center gap-0.5"><AlertTriangle size={10} />{r.overdue}</span> : null}</div> : <span className="text-muted text-[11.5px]">{L("ไม่ได้กำหนด", "Not assigned", "未分配")}</span>}</td>
                <td className="px-3 py-2 border-b border-line/60 text-right tnum">{r.studiedAll || "—"}</td>
                <td className="px-3 py-2 border-b border-line/60 text-right tnum">{Object.values(r.best).filter((b) => b.passed).length || "—"}</td>
                <td className="px-3 py-2 border-b border-line/60 text-right tnum">{r.avg == null ? "—" : `${Math.round(r.avg)}%`}</td>
                <td className="px-3 py-2 border-b border-line/60 text-right tnum">{r.quizzes || "—"}</td>
                <td className="px-3 py-2 border-b border-line/60 text-muted whitespace-nowrap">{fmt(r.last)}</td>
              </tr>))}</tbody>
          </table>
          {!list.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มีรายชื่อตามเงื่อนไข — ลองเลือก \"ทุกคน\" หรือกำหนดผู้ต้องเรียนก่อน", "No one matches — try \"Everyone\" or create an assignment", "无匹配 — 试试「全部」或先分配培训")}</p> : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface overflow-auto max-h-[64vh]">
          <table className="w-full min-w-[900px] text-[12.5px] border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-brand text-white"><tr>{[L("บท", "Chapter", "章节"), L("หมวด", "Group", "分类"), L("ถูกกำหนด (ครบ)", "Assigned (done)", "分配（完成）"), L("เรียนจบ", "Learned", "学完"), L("สอบ (ผ่าน)", "Tested (passed)", "测验（通过）"), L("คะแนนเฉลี่ย", "Avg", "平均"), L("ข้อสอบ", "Questions", "题数")].map((h, i) => <th key={i} className={`px-3 py-2 text-[11.5px] font-semibold ${i >= 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody>{byTopic.map((x) => (
              <tr key={x.t.id} className="hover:bg-surface2/60">
                <td className="px-3 py-2 border-b border-line/60 font-medium">{tx(x.t.title)}</td><td className="px-3 py-2 border-b border-line/60 text-muted">{tx(GROUP_LABEL[x.t.group])}</td>
                <td className="px-3 py-2 border-b border-line/60 text-right tnum">{x.assigned ? `${x.assigned} (${x.assignedDone})` : "—"}</td><td className="px-3 py-2 border-b border-line/60 text-right tnum">{x.learned || "—"}</td>
                <td className="px-3 py-2 border-b border-line/60 text-right tnum">{x.tested ? `${x.tested} (${x.passed})` : "—"}</td><td className="px-3 py-2 border-b border-line/60 text-right tnum">{x.avg == null ? "—" : `${Math.round(x.avg)}%`}</td>
                <td className={`px-3 py-2 border-b border-line/60 text-right tnum ${x.q ? "" : "text-danger"}`}>{x.q || L("ไม่มี", "none", "无")}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      {open ? <PersonDrawer r={open} tx={tx} roleL={roleL} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function PersonDrawer({ r, tx, roleL, onClose }: { r: Row; tx: (t: T3 | null | undefined) => string; roleL: (r: string) => string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const [att, setAtt] = useState<{ id: string; topic_id: string; score: number; total: number; pct: number; pass_pct: number; passed: boolean; created_at: string; share_token: string | null }[] | null>(null);
  const [copied, setCopied] = useState("");
  useEffect(() => { void fetch(`/api/guide?kind=attempts&person=${encodeURIComponent(r.p.key)}`, { cache: "no-store" }).then((x) => x.json()).then((j) => setAtt(j.attempts ?? [])).catch(() => setAtt([])); }, [r.p.key]);
  const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const ids = [...new Set([...r.topics.map((t) => t.id), ...r.prog.keys(), ...Object.keys(r.best)])].filter((id) => topicById(id));
  const share = async (id: string) => {
    const res = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "share", attempt_id: id }) }); const j = await res.json();
    if (res.ok) { try { await navigator.clipboard.writeText(`${window.location.origin}${j.path}`); } catch { window.prompt("", `${window.location.origin}${j.path}`); } setCopied(id); setTimeout(() => setCopied(""), 2500); }
  };
  return (
    <Drawer open onClose={onClose} width="lg" title={r.p.name} subtitle={`${r.p.key} · ${roleL(r.p.role)}${r.p.branch ? ` · ${r.p.branch}` : ""}`}>
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[[L("บทที่ต้องเรียน", "Required", "必修"), r.required ? `${r.done}/${r.required}` : "—"], [L("เรียนจบทั้งหมด", "Learned", "已学完"), r.studiedAll], [L("คะแนนเฉลี่ย", "Avg score", "平均分"), r.avg == null ? "—" : `${Math.round(r.avg)}%`]].map(([k, v]) => <div key={String(k)} className="rounded-2xl bg-surface2/70 py-3"><p className="text-[11px] text-muted">{k}</p><p className="text-[20px] font-bold tnum">{v}</p></div>)}
        </div>
        <div className="rounded-2xl border border-line overflow-hidden">
          <table className="w-full text-[12.5px]">
            <thead className="bg-surface2/80"><tr>{[L("บท", "Chapter", "章节"), L("เรียน", "Learned", "学习"), L("สอบดีสุด", "Best", "最佳"), L("สถานะ", "Status", "状态")].map((h, i) => <th key={i} className="px-3 py-2 text-left text-[11.5px] font-semibold">{h}</th>)}</tr></thead>
            <tbody>{ids.map((id) => {
              const req = r.topics.find((t) => t.id === id), pr = r.prog.get(id), b = r.best[id];
              return (
                <tr key={id} className="border-t border-line/60 align-top">
                  <td className="px-3 py-2"><p className="font-medium">{tx(topicById(id)!.title)}</p>{req ? <p className="text-[10.5px] text-danger">{L("ต้องเรียน", "Required", "必修")} · {L("ผ่าน", "pass", "及格")} {req.pass}%{req.quiz ? "" : ` · ${L("ไม่บังคับสอบ", "quiz optional", "测验可选")}`}{req.due ? ` · ${L("ภายใน", "by", "截止")} ${req.due}` : ""}</p> : null}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{pr?.status === "completed" ? <span className="text-ok">✓ {fmt(pr.completed_at)}</span> : pr ? <span className="text-warn">{L(`ถึงขั้น ${pr.last_step + 1}/${pr.steps}`, `step ${pr.last_step + 1}/${pr.steps}`, `第 ${pr.last_step + 1}/${pr.steps} 步`)}</span> : <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2 tnum">{b ? `${Math.round(b.pct)}% · ${b.attempts} ${L("ครั้ง", "tries", "次")}` : "—"}</td>
                  <td className="px-3 py-2">{req ? (req.done ? <span className="px-2 py-0.5 rounded-full bg-ok/12 text-ok text-[11px]">{L("ครบ", "Done", "完成")}</span> : req.overdue ? <span className="px-2 py-0.5 rounded-full bg-danger/12 text-danger text-[11px]">{L("เลยกำหนด", "Overdue", "逾期")}</span> : <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn text-[11px]">{L("ค้าง", "Pending", "未完成")}</span>) : <span className="text-[11px] text-muted">{L("เรียนเอง", "Self-study", "自学")}</span>}</td>
                </tr>);
            })}</tbody>
          </table>
          {!ids.length ? <p className="py-6 text-center text-[13px] text-muted">{L("ยังไม่มีประวัติการเรียน", "No learning history yet", "暂无学习记录")}</p> : null}
        </div>
        <div>
          <p className="text-[12.5px] font-semibold text-muted mb-2">{L("ประวัติการสอบ", "Quiz history", "测验记录")}</p>
          {!att ? <Loader2 size={16} className="animate-spin text-muted" /> : !att.length ? <p className="text-[12.5px] text-muted">—</p> : (
            <div className="space-y-1.5">{att.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[12.5px]">
                {a.passed ? <Award size={14} className="text-ok shrink-0" /> : <X size={14} className="text-danger shrink-0" />}
                <span className="flex-1 min-w-0 truncate">{tx(topicById(a.topic_id)?.title)}</span>
                <span className="tnum font-semibold">{Math.round(Number(a.pct))}%</span><span className="tnum text-muted">{a.score}/{a.total}</span>
                <span className="text-muted whitespace-nowrap">{fmt(a.created_at)}</span>
                <button onClick={() => void share(a.id)} title={L("คัดลอกลิงก์แชร์คะแนน", "Copy score link", "复制成绩链接")} className="p-1 rounded-md hover:bg-surface2 text-muted hover:text-brand">{copied === a.id ? <Check size={13} /> : <Share2 size={13} />}</button>
              </div>))}</div>)}
        </div>
      </div>
    </Drawer>
  );
}

// ── กำหนดผู้ต้องเรียน ──────────────────────────────────────────────
function Assignments({ d, tx, roleL, onSaved }: { d: Data; tx: (t: T3 | null | undefined) => string; roleL: (r: string) => string; onSaved: () => void }) {
  const { L } = useI18n();
  const [edit, setEdit] = useState<Assignment | null>(null);
  const blank: Assignment = { title: "", target_type: "role", targets: ["staff"], topics: [], pass_pct: 80, require_quiz: true, due_date: null, active: true };
  const del = async (a: Assignment) => {
    if (!a.id || !window.confirm(L(`ลบ "${a.title}"? ประวัติการเรียน/คะแนนยังอยู่`, `Delete "${a.title}"? History and scores are kept`, `删除「${a.title}」？学习记录与成绩保留`))) return;
    await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "assignment_delete", id: a.id }) }); onSaved();
  };
  const who = (a: Assignment) => a.target_type === "all" ? L("ทุกคน", "Everyone", "所有人") : a.target_type === "role" ? a.targets.map(roleL).join(", ") : L(`${a.targets.length} คน`, `${a.targets.length} people`, `${a.targets.length} 人`);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <p className="text-[12.5px] text-muted flex-1">{L("กำหนดว่าใครต้องเรียนบทไหน ต้องสอบผ่านกี่ % และภายในวันไหน — ผู้เรียนจะเห็นในปุ่มคู่มือ (ตัวเลขสีแดง) และในแผง \"บทที่ต้องเรียนและสอบ\"", "Set who must learn which chapters, the pass mark and deadline — learners see it on the Guide button (red count) and in \"Required chapters\"", "设置谁必须学习哪些章节、及格线和截止日期 — 学员会在指南按钮（红色数字）和「必修章节」中看到")}</p>
        <button onClick={() => setEdit(blank)} className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Plus size={14} />{L("กำหนดการเรียนใหม่", "New assignment", "新建分配")}</button>
      </div>
      {!d.assignments.length ? <div className="rounded-2xl border border-dashed border-line p-10 text-center text-[13px] text-muted">{L("ยังไม่ได้กำหนด — ตอนนี้ทุกคนใช้คู่มือแบบเรียนเองได้ตามปกติ", "No assignments — everyone can self-study as usual", "暂无分配 — 所有人可照常自学")}</div> : null}
      <div className="grid gap-2 md:grid-cols-2">{d.assignments.map((a) => (
        <div key={a.id} className={`rounded-2xl border bg-surface p-4 ${a.active ? "border-line" : "border-line opacity-60"}`}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-semibold">{a.title}{!a.active ? <span className="ml-2 text-[11px] text-muted">({L("ปิดใช้", "inactive", "停用")})</span> : null}</p>
              <p className="text-[12px] text-muted mt-0.5">{who(a)} · {L(`${a.topics.length} บท`, `${a.topics.length} chapters`, `${a.topics.length} 章`)} · {L("ผ่าน", "pass", "及格")} {a.pass_pct}%{a.require_quiz ? "" : ` · ${L("ไม่บังคับสอบ", "quiz optional", "测验可选")}`}{a.due_date ? ` · ${L("ภายใน", "due", "截止")} ${a.due_date}` : ""}</p>
            </div>
            <button onClick={() => setEdit(a)} className="p-1.5 rounded-lg hover:bg-surface2 text-muted"><Pencil size={14} /></button>
            <button onClick={() => void del(a)} className="p-1.5 rounded-lg hover:bg-surface2 text-muted hover:text-danger"><Trash2 size={14} /></button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">{a.topics.slice(0, 8).map((t) => <span key={t} className="px-2 py-0.5 rounded-full bg-surface2 text-[11px]">{tx(topicById(t)?.title)}</span>)}{a.topics.length > 8 ? <span className="text-[11px] text-muted">+{a.topics.length - 8}</span> : null}</div>
        </div>))}</div>
      {edit ? <AssignDrawer a={edit} d={d} tx={tx} roleL={roleL} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); onSaved(); }} /> : null}
    </div>
  );
}

function AssignDrawer({ a, d, tx, roleL, onClose, onSaved }: { a: Assignment; d: Data; tx: (t: T3 | null | undefined) => string; roleL: (r: string) => string; onClose: () => void; onSaved: () => void }) {
  const { L } = useI18n();
  const [f, setF] = useState<Assignment>(a), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [pq, setPq] = useState(""), [tq, setTq] = useState("");
  const set = (p: Partial<Assignment>) => setF((x) => ({ ...x, ...p }));
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const groups = [...new Set(GUIDE_TOPICS.map((t) => t.group))];
  const people = d.people.filter((p) => p.active && (!pq.trim() || `${p.name} ${p.key} ${p.branch}`.toLowerCase().includes(pq.trim().toLowerCase()))).slice(0, 80);
  const save = async () => {
    setBusy(true); setErr("");
    try { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "assignment_save", assignment: f }) }); const j = await r.json(); if (!r.ok) throw Error(j.error); onSaved(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const lbl = "text-[12px] font-semibold text-muted";
  return (
    <Drawer open onClose={onClose} width="lg" title={a.id ? L("แก้การกำหนดการเรียน", "Edit assignment", "编辑分配") : L("กำหนดการเรียนใหม่", "New assignment", "新建分配")}
      footer={<div className="flex items-center gap-2 w-full">{err ? <p className="text-[12px] text-danger flex-1">{err}</p> : <span className="flex-1" />}<button onClick={onClose} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={() => void save()} disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{L("บันทึก", "Save", "保存")}</button></div>}>
      <div className="p-5 space-y-5">
        <div><p className={lbl}>{L("ชื่อ", "Title", "名称")}</p><input value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={L("เช่น พนักงานขายใหม่ ต้องเรียนก่อนขาย", "e.g. New sales staff onboarding", "如：新销售员入职培训")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
        <div>
          <p className={lbl}>{L("ใครต้องเรียน", "Who must learn", "谁需要学习")}</p>
          <div className="mt-1 inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{(["all", "role", "person"] as const).map((v) => <button key={v} onClick={() => set({ target_type: v, targets: v === "role" ? ["staff"] : [] })} className={`h-8 px-3 rounded-[10px] text-[12.5px] ${f.target_type === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{v === "all" ? L("ทุกคน", "Everyone", "所有人") : v === "role" ? L("ตามตำแหน่ง", "By role", "按角色") : L("เลือกรายคน", "Pick people", "指定人员")}</button>)}</div>
          {f.target_type === "role" ? <div className="mt-2 flex flex-wrap gap-1.5">{ROLES.map((r) => <button key={r} onClick={() => set({ targets: toggle(f.targets, r) })} className={`h-8 px-3 rounded-full text-[12px] border ${f.targets.includes(r) ? "bg-brand text-white border-brand" : "border-line"}`}>{roleL(r)}</button>)}</div> : null}
          {f.target_type === "person" ? (
            <div className="mt-2 rounded-xl border border-line">
              <div className="p-2 border-b border-line flex items-center gap-2"><Search size={13} className="text-muted" /><input value={pq} onChange={(e) => setPq(e.target.value)} placeholder={L("ค้นหาชื่อ / อีเมล / สาขา", "Search name / email / branch", "搜索")} className="flex-1 bg-transparent text-[12.5px] outline-none" /><span className="text-[11.5px] text-brand tnum">{L(`เลือก ${f.targets.length}`, `${f.targets.length} picked`, `已选 ${f.targets.length}`)}</span></div>
              <div className="max-h-56 overflow-y-auto">{people.map((p) => <label key={p.key} className="flex items-center gap-2 px-3 py-1.5 hover:bg-surface2 text-[12.5px] cursor-pointer"><input type="checkbox" checked={f.targets.includes(p.key)} onChange={() => set({ targets: toggle(f.targets, p.key) })} /><span className="flex-1 truncate">{p.name}</span><span className="text-[11px] text-muted">{roleL(p.role)}{p.branch ? ` · ${p.branch}` : ""}</span></label>)}</div>
            </div>) : null}
        </div>
        <div>
          <div className="flex items-center gap-2"><p className={`${lbl} flex-1`}>{L(`บทที่ต้องเรียน (${f.topics.length})`, `Chapters (${f.topics.length})`, `章节（${f.topics.length}）`)}</p><input value={tq} onChange={(e) => setTq(e.target.value)} placeholder={L("ค้นหาบท", "Search", "搜索")} className="h-8 w-40 rounded-lg border border-line bg-surface px-2 text-[12px]" /></div>
          <div className="mt-1 rounded-xl border border-line max-h-72 overflow-y-auto">{groups.map((g) => {
            const ts = GUIDE_TOPICS.filter((t) => t.group === g && (!tq.trim() || [...t.title].join(" ").toLowerCase().includes(tq.trim().toLowerCase()))); if (!ts.length) return null;
            const all = ts.every((t) => f.topics.includes(t.id));
            return (
              <div key={g} className="border-b border-line/60 last:border-0">
                <label className="flex items-center gap-2 px-3 py-1.5 bg-surface2/60 text-[12px] font-semibold cursor-pointer"><input type="checkbox" checked={all} onChange={() => set({ topics: all ? f.topics.filter((x) => !ts.some((t) => t.id === x)) : [...new Set([...f.topics, ...ts.map((t) => t.id)])] })} />{tx(GROUP_LABEL[g])}</label>
                {ts.map((t) => { const n = (d.qcount[t.id]?.builtin ?? 0) + (d.qcount[t.id]?.custom ?? 0); return <label key={t.id} className="flex items-center gap-2 px-6 py-1.5 hover:bg-surface2 text-[12.5px] cursor-pointer"><input type="checkbox" checked={f.topics.includes(t.id)} onChange={() => set({ topics: toggle(f.topics, t.id) })} /><span className="flex-1">{tx(t.title)}</span><span className={`text-[11px] ${n ? "text-muted" : "text-danger"}`}>{n ? L(`${n} ข้อสอบ`, `${n} Qs`, `${n} 题`) : L("ไม่มีข้อสอบ", "no quiz", "无试题")}</span></label>; })}
              </div>);
          })}</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><p className={lbl}>{L("เกณฑ์ผ่าน (%)", "Pass mark (%)", "及格线（%）")}</p><input type="number" min={1} max={100} value={f.pass_pct} onChange={(e) => set({ pass_pct: Number(e.target.value) })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] tnum" /></div>
          <div><p className={lbl}>{L("ต้องเสร็จภายใน (ไม่บังคับ)", "Due date (optional)", "截止日期（可选）")}</p><input type="date" value={f.due_date ?? ""} onChange={(e) => set({ due_date: e.target.value || null })} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /></div>
        </div>
        <label className="flex items-start gap-2 text-[13px] cursor-pointer"><input type="checkbox" className="mt-1" checked={f.require_quiz} onChange={(e) => set({ require_quiz: e.target.checked })} /><span>{L("ต้องสอบผ่านด้วย", "Must also pass the quiz", "必须通过测验")}<span className="block text-[11.5px] text-muted">{L("ปิด = แค่เรียนจนจบบทก็นับว่าครบ (บทที่ไม่มีข้อสอบนับจากการเรียนจบ)", "Off = finishing the chapter is enough (chapters without a quiz count on completion)", "关闭 = 学完即可（无试题章节按学完计）")}</span></span></label>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} />{L("เปิดใช้", "Active", "启用")}</label>
      </div>
    </Drawer>
  );
}

// ── คลังข้อสอบ ─────────────────────────────────────────────────────
function Bank({ d, tx, onSaved }: { d: Data; tx: (t: T3 | null | undefined) => string; onSaved: () => void }) {
  const { L } = useI18n();
  const [topic, setTopic] = useState(GUIDE_TOPICS[0]?.id ?? ""), [list, setList] = useState<{ builtin: { q: T3; choices: T3[]; answer: number; explain: T3 }[]; custom: CQ[] } | null>(null), [edit, setEdit] = useState<CQ | null>(null), [tick, setTick] = useState(0);
  useEffect(() => { setList(null); void fetch(`/api/guide?kind=questions&topic=${encodeURIComponent(topic)}`, { cache: "no-store" }).then((r) => r.json()).then(setList).catch(() => setList({ builtin: [], custom: [] })); }, [topic, tick]);
  const groups = [...new Set(GUIDE_TOPICS.map((t) => t.group))];
  const blank: CQ = { topic_id: topic, q: ["", "", ""], choices: [["", "", ""], ["", "", ""], ["", "", ""], ["", "", ""]], answer: 0, explain: ["", "", ""], active: true };
  const post = async (body: unknown) => { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Error(j.error); };
  const refresh = () => { setTick((x) => x + 1); onSaved(); };
  const qcard = (q: { q: T3; choices: T3[]; answer: number; explain: T3 | null }, tag: React.ReactNode, actions?: React.ReactNode, dim?: boolean) => (
    <div className={`rounded-2xl border border-line bg-surface p-3.5 ${dim ? "opacity-55" : ""}`}>
      <div className="flex items-start gap-2"><p className="text-[13.5px] font-semibold flex-1">{tx(q.q)}</p>{tag}{actions}</div>
      <ul className="mt-2 space-y-1">{q.choices.map((c, k) => <li key={k} className={`text-[12.5px] flex gap-2 ${k === q.answer ? "text-ok font-medium" : "text-ink/80"}`}><span className="w-4">{"ABCDE"[k]}.</span><span>{tx(c)}</span>{k === q.answer ? <Check size={13} className="mt-0.5" /> : null}</li>)}</ul>
      {tx(q.explain) ? <p className="mt-2 text-[12px] text-muted">💡 {tx(q.explain)}</p> : null}
    </div>);
  return (
    <div className="grid gap-3 lg:grid-cols-[300px_1fr]">
      <div className="rounded-2xl border border-line bg-surface max-h-[70vh] overflow-y-auto">{groups.map((g) => (
        <div key={g}><p className="px-3 py-1.5 bg-surface2/60 text-[11.5px] font-semibold text-muted sticky top-0">{tx(GROUP_LABEL[g])}</p>
          {GUIDE_TOPICS.filter((t) => t.group === g).map((t) => { const n = (d.qcount[t.id]?.builtin ?? 0) + (d.qcount[t.id]?.custom ?? 0); return <button key={t.id} onClick={() => setTopic(t.id)} className={`w-full text-left px-3 py-2 text-[12.5px] flex items-center gap-2 border-l-2 ${topic === t.id ? "border-brand bg-brand/5 font-semibold" : "border-transparent hover:bg-surface2"}`}><span className="flex-1 min-w-0 truncate">{tx(t.title)}</span><span className={`text-[11px] tnum ${n ? "text-muted" : "text-danger"}`}>{n}</span></button>; })}
        </div>))}</div>
      <div className="space-y-3">
        <div className="flex items-center gap-2"><p className="text-[15px] font-semibold flex-1">{tx(topicById(topic)?.title)}</p><button onClick={() => setEdit(blank)} className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Plus size={14} />{L("เพิ่มข้อสอบ", "Add question", "添加试题")}</button></div>
        <p className="text-[12px] text-muted">{L("แต่ละครั้งที่สอบ ระบบสุ่มสูงสุด 10 ข้อจากข้อสอบมาตรฐาน + ข้อที่เพิ่มเอง (ที่เปิดใช้)", "Each attempt draws up to 10 questions from standard + your active questions", "每次测验从标准题与启用的自定义题中随机抽取最多 10 题")}</p>
        {!list ? <Loader2 size={16} className="animate-spin text-muted" /> : <>
          {list.custom.length ? <p className="text-[12px] font-semibold text-brand">{L("ข้อสอบที่เพิ่มเอง", "Your questions", "自定义试题")}</p> : null}
          {list.custom.map((q) => <div key={q.id}>{qcard(q, <span className="px-2 py-0.5 rounded-full bg-brand/10 text-brand text-[10.5px]">{L("เพิ่มเอง", "custom", "自定义")}</span>, <>
            <button title={q.active ? L("ปิดใช้", "Disable", "停用") : L("เปิดใช้", "Enable", "启用")} onClick={() => void post({ action: "question_save", question: { ...q, active: !q.active } }).then(refresh)} className="p-1 rounded-md hover:bg-surface2 text-muted text-[11px]">{q.active ? L("ปิด", "Off", "停") : L("เปิด", "On", "启")}</button>
            <button onClick={() => setEdit(q)} className="p-1 rounded-md hover:bg-surface2 text-muted"><Pencil size={13} /></button>
            <button onClick={() => window.confirm(L("ลบข้อนี้?", "Delete this question?", "删除此题？")) && void post({ action: "question_delete", id: q.id }).then(refresh)} className="p-1 rounded-md hover:bg-surface2 text-muted hover:text-danger"><Trash2 size={13} /></button>
          </>, !q.active)}</div>)}
          <p className="text-[12px] font-semibold text-muted">{L(`ข้อสอบมาตรฐาน (${list.builtin.length})`, `Standard questions (${list.builtin.length})`, `标准试题（${list.builtin.length}）`)}</p>
          {list.builtin.map((q, i) => <div key={i}>{qcard(q, <span className="px-2 py-0.5 rounded-full bg-surface2 text-muted text-[10.5px]">{L("มาตรฐาน", "standard", "标准")}</span>)}</div>)}
          {!list.builtin.length && !list.custom.length ? <div className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-muted"><BookOpen size={20} className="mx-auto mb-2" />{L("บทนี้ยังไม่มีข้อสอบ — กด \"เพิ่มข้อสอบ\"", "No questions yet — click \"Add question\"", "本章暂无试题 — 点击「添加试题」")}</div> : null}
        </>}
      </div>
      {edit ? <QuestionDrawer q={edit} tx={tx} onClose={() => setEdit(null)} onSave={async (q) => { await post({ action: "question_save", question: q }); setEdit(null); refresh(); }} /> : null}
    </div>
  );
}

function QuestionDrawer({ q, tx, onClose, onSave }: { q: CQ; tx: (t: T3 | null | undefined) => string; onClose: () => void; onSave: (q: CQ) => Promise<void> }) {
  const { L } = useI18n();
  const [f, setF] = useState<CQ>(() => ({ ...q, explain: q.explain ?? ["", "", ""] })), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const t3 = (v: T3, on: (v: T3) => void, ph: string) => (
    <div className="grid gap-1.5">{(["TH", "EN", "中文"] as const).map((lng, i) => <div key={lng} className="flex items-center gap-2"><span className="w-9 text-[10.5px] font-semibold text-muted">{lng}</span><input value={v[i]} onChange={(e) => { const n = [...v] as unknown as [string, string, string]; n[i] = e.target.value; on(n); }} placeholder={i === 0 ? ph : L("ไม่ใส่ = ใช้ภาษาไทย/อังกฤษแทน", "optional", "可选")} className="flex-1 h-9 rounded-lg border border-line bg-surface px-2.5 text-[12.5px]" /></div>)}</div>);
  const save = async () => { setBusy(true); setErr(""); try { await onSave({ ...f, choices: f.choices.filter((c) => c[0].trim()) }); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  return (
    <Drawer open onClose={onClose} width="lg" title={q.id ? L("แก้ข้อสอบ", "Edit question", "编辑试题") : L("เพิ่มข้อสอบ", "Add question", "添加试题")} subtitle={tx(topicById(f.topic_id)?.title)}
      footer={<div className="flex items-center gap-2 w-full">{err ? <p className="text-[12px] text-danger flex-1">{err}</p> : <span className="flex-1" />}<button onClick={onClose} className="h-10 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button><button onClick={() => void save()} disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}{L("บันทึก", "Save", "保存")}</button></div>}>
      <div className="p-5 space-y-5">
        <div><p className="text-[12px] font-semibold text-muted mb-1.5">{L("คำถาม", "Question", "问题")}</p>{t3(f.q, (v) => setF({ ...f, q: v }), L("พิมพ์คำถาม", "Question", "问题"))}</div>
        <div>
          <p className="text-[12px] font-semibold text-muted mb-1.5">{L("ตัวเลือก (กดวงกลม = คำตอบที่ถูก)", "Choices (circle = correct answer)", "选项（圆圈 = 正确答案）")}</p>
          <div className="space-y-3">{f.choices.map((c, k) => (
            <div key={k} className={`rounded-xl border p-2.5 ${f.answer === k ? "border-ok bg-ok/5" : "border-line"}`}>
              <div className="flex items-center gap-2 mb-1.5"><button onClick={() => setF({ ...f, answer: k })} className={`h-5 w-5 rounded-full border-2 ${f.answer === k ? "border-ok bg-ok" : "border-line"}`} aria-label="correct" /><span className="text-[12px] font-semibold">{"ABCDE"[k]}</span>{f.answer === k ? <span className="text-[11px] text-ok">{L("คำตอบที่ถูก", "Correct", "正确")}</span> : null}<span className="flex-1" />{f.choices.length > 2 ? <button onClick={() => setF({ ...f, choices: f.choices.filter((_, j) => j !== k), answer: f.answer === k ? 0 : f.answer > k ? f.answer - 1 : f.answer })} className="p-1 text-muted hover:text-danger"><X size={13} /></button> : null}</div>
              {t3(c, (v) => setF({ ...f, choices: f.choices.map((x, j) => (j === k ? v : x)) }), L(`ตัวเลือก ${"ABCDE"[k]}`, `Choice ${"ABCDE"[k]}`, `选项 ${"ABCDE"[k]}`))}
            </div>))}</div>
          {f.choices.length < 5 ? <button onClick={() => setF({ ...f, choices: [...f.choices, ["", "", ""]] })} className="mt-2 h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Plus size={12} />{L("เพิ่มตัวเลือก", "Add choice", "添加选项")}</button> : null}
        </div>
        <div><p className="text-[12px] font-semibold text-muted mb-1.5">{L("เฉลย / เหตุผล (แสดงหลังส่งคำตอบ)", "Explanation (shown after submitting)", "解析（提交后显示）")}</p>{t3(f.explain ?? ["", "", ""], (v) => setF({ ...f, explain: v }), L("ทำไมข้อนี้ถูก", "Why it's correct", "为何正确"))}</div>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{L("เปิดใช้ในการสอบ", "Use in quizzes", "用于测验")}</label>
      </div>
    </Drawer>
  );
}
