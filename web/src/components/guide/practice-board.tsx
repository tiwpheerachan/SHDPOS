"use client";
// =====================================================================
// ผลภาคปฏิบัติ (หัวหน้า) — ใครทำแบบฝึก/สอบภาคปฏิบัติอะไร ได้กี่ % ผ่านในครั้งที่เท่าไร ใช้เวลาเท่าไร
//   กดแถว → PracticeReview: ตอบอะไรรายขั้น เทียบคำตอบที่ถูก + ไทม์ไลน์ทุกการกระทำ (พิมพ์/เลือก/กด) + ประวัติทุกครั้ง
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, ClipboardCheck, Dumbbell, Check, XCircle, Clock, Keyboard, MousePointerClick, ListChecks, Trophy, AlertTriangle, Users } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Drawer } from "@/components/ui";
import type { T3 } from "@/lib/guide/types";

type Row = { person_key: string; person_name: string; exercise_id: string; attempts: number; exams: number; fails: number; best_pct: number; passed: boolean; last_pct: number; last_at: string; last_id: string; best_id: string; avg_seconds: number | null; first_pass_try: number | null };
type Ex = { id: string; title: T3; pass_pct: number; minutes: number };
type Detail = { label: string; ok: boolean; answer: string | null; expect: string | null; hint: string | null };
type Ev = { s: number; k: "type" | "pick" | "click"; t: string; v?: string };
type Attempt = { id: string; person_key: string; person_name: string; topic_id: string; score: number; total: number; pct: number; pass_pct: number; passed: boolean; seconds: number | null; created_at: string; answers: { details?: Detail[]; events?: Ev[]; mode?: string } };

const mmss = (s: number | null | undefined) => (s == null ? "—" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);

export function PracticeBoard() {
  const { L, locale } = useI18n();
  const tx = (t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
  const [data, setData] = useState<{ rows: Row[]; exercises: Ex[] } | null>(null), [err, setErr] = useState("");
  const [q, setQ] = useState(""), [ex, setEx] = useState("all"), [f, setF] = useState<"all" | "passed" | "failing">("all");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    void fetch("/api/guide?kind=practice_board", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setData(j); }).catch((e) => setErr(String(e instanceof Error ? e.message : e)));
  }, []);
  const exById = useMemo(() => new Map((data?.exercises ?? []).map((e) => [e.id, e])), [data]);
  const rows = useMemo(() => (data?.rows ?? []).filter((r) => (ex === "all" || r.exercise_id === ex) && (f === "all" || (f === "passed" ? r.passed : !r.passed))
    && (!q.trim() || r.person_name.toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => Number(a.passed) - Number(b.passed) || b.last_at.localeCompare(a.last_at)), [data, ex, f, q]);
  const people = new Set(rows.map((r) => r.person_key)).size;
  const passedN = rows.filter((r) => r.passed).length;
  const avgTry = (() => { const xs = rows.map((r) => r.first_pass_try).filter((x): x is number => x != null); return xs.length ? (xs.reduce((s, v) => s + v, 0) / xs.length).toFixed(1) : "—"; })();
  const fmt = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  if (err) return <p className="rounded-xl bg-danger/8 text-danger text-sm px-3 py-2">{err}</p>;
  if (!data) return <p className="text-sm text-muted flex items-center gap-2"><Loader2 size={15} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p>;
  const tile = (icon: React.ReactNode, label: string, value: string, sub?: string) => (
    <div className="rounded-2xl border border-line bg-surface p-3.5"><p className="text-[11.5px] text-muted flex items-center gap-1.5">{icon}{label}</p><p className="mt-1 text-[22px] font-bold tnum leading-none">{value}</p>{sub ? <p className="mt-1 text-[11px] text-muted">{sub}</p> : null}</div>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {tile(<Users size={13} />, L("คนที่ทำแล้ว", "People", "人数"), String(people))}
        {tile(<Trophy size={13} />, L("ผ่านแล้ว", "Passed", "已通过"), `${passedN}/${rows.length}`, L("คน × แบบฝึก", "person × exercise", "人 × 练习"))}
        {tile(<AlertTriangle size={13} />, L("ยังไม่ผ่าน", "Not yet passed", "未通过"), String(rows.length - passedN))}
        {tile(<ListChecks size={13} />, L("ผ่านในครั้งที่ (เฉลี่ย)", "Passed on try # (avg)", "平均第几次通过"), avgTry, L("ยิ่งน้อยยิ่งเข้าใจงานเร็ว", "lower = learns faster", "越少越快")) }
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ", "Search name", "搜索姓名")} className="h-9 w-48 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <select value={ex} onChange={(e) => setEx(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2.5 text-[12.5px]">
          <option value="all">{L("ทุกแบบฝึก", "All exercises", "全部练习")}</option>{data.exercises.map((e) => <option key={e.id} value={e.id}>{tx(e.title)}</option>)}</select>
        <div className="inline-flex rounded-xl bg-surface2 p-0.5 text-[12px]">{(["all", "failing", "passed"] as const).map((k) => <button key={k} onClick={() => setF(k)} className={`h-8 px-3 rounded-lg ${f === k ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{k === "all" ? L("ทั้งหมด", "All", "全部") : k === "failing" ? L("ยังไม่ผ่าน", "Not passed", "未通过") : L("ผ่านแล้ว", "Passed", "已通过")}</button>)}</div>
      </div>
      <div className="rounded-2xl border border-line bg-surface overflow-auto">
        <table className="w-full text-[12.5px]">
          <thead className="bg-surface2 text-muted"><tr>{[L("พนักงาน", "Person", "员工"), L("แบบฝึก", "Exercise", "练习"), L("สถานะ", "Status", "状态"), L("ดีสุด", "Best", "最佳"), L("ล่าสุด", "Last", "最近"), L("ทำไป", "Tries", "次数"), L("ผ่านครั้งที่", "Passed on", "第几次通过"), L("เวลาเฉลี่ย", "Avg time", "平均用时"), L("ทำล่าสุด", "Last at", "最近时间")].map((h, i) => <th key={i} className={`px-3 py-2 font-medium whitespace-nowrap ${i >= 3 && i <= 7 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line/60">
            {rows.map((r) => { const e = exById.get(r.exercise_id); return (
              <tr key={`${r.person_key}|${r.exercise_id}`} onClick={() => setOpen(r.last_id)} className="cursor-pointer hover:bg-surface2/60">
                <td className="px-3 py-2 font-medium whitespace-nowrap">{r.person_name}</td>
                <td className="px-3 py-2"><span className="inline-flex items-center gap-1">{r.exams ? <ClipboardCheck size={12} className="text-brand" /> : <Dumbbell size={12} className="text-muted" />}{tx(e?.title) || r.exercise_id}</span></td>
                <td className="px-3 py-2">{r.passed ? <span className="rounded-full bg-ok/12 text-ok px-2 py-0.5 text-[11px] font-semibold">{L("ผ่าน", "Passed", "通过")}</span> : <span className="rounded-full bg-warn/15 text-warn px-2 py-0.5 text-[11px] font-semibold">{L("ยังไม่ผ่าน", "Not yet", "未通过")}</span>}</td>
                <td className="px-3 py-2 text-right tnum font-semibold">{Math.round(r.best_pct)}%</td>
                <td className={`px-3 py-2 text-right tnum ${r.last_pct < (e?.pass_pct ?? 80) ? "text-danger" : ""}`}>{Math.round(r.last_pct)}%</td>
                <td className="px-3 py-2 text-right tnum">{r.attempts}{r.fails ? <span className="text-danger text-[11px]"> ({L(`พลาด ${r.fails}`, `${r.fails} failed`, `失败 ${r.fails}`)})</span> : null}</td>
                <td className="px-3 py-2 text-right tnum">{r.first_pass_try ?? "—"}</td>
                <td className="px-3 py-2 text-right tnum">{mmss(r.avg_seconds)}</td>
                <td className="px-3 py-2 whitespace-nowrap text-muted">{fmt(r.last_at)}</td>
              </tr>); })}
          </tbody>
        </table>
        {!rows.length ? <p className="text-center text-[12.5px] text-muted py-10">{L("ยังไม่มีผลภาคปฏิบัติ — กำหนดให้ทีม \"ต้องผ่านแบบฝึกจำลอง\" ในแท็บกำหนดการเรียน", "No hands-on results yet — require practice in the Assign tab", "暂无实操结果 — 在分配章节中设置须通过模拟练习")}</p> : null}
      </div>
      {open ? <PracticeReview attemptId={open} onClose={() => setOpen(null)} exercises={exById} /> : null}
    </div>
  );
}

/** รายละเอียด 1 ครั้ง: ตอบอะไรรายขั้น + ไทม์ไลน์ + เลือกดูครั้งอื่น */
export function PracticeReview({ attemptId, onClose, exercises }: { attemptId: string; onClose: () => void; exercises?: Map<string, Ex> }) {
  const { L, locale } = useI18n();
  const tx = (t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
  const [id, setId] = useState(attemptId);
  const [d, setD] = useState<{ attempt: Attempt; history: { id: string; pct: number; passed: boolean; mode: string | null; seconds: number | null; created_at: string }[] } | null>(null), [err, setErr] = useState("");
  const [view, setView] = useState<"steps" | "timeline">("steps");
  useEffect(() => { setD(null); setErr(""); void fetch(`/api/guide?kind=practice_review&id=${encodeURIComponent(id)}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); }).catch((e) => setErr(String(e instanceof Error ? e.message : e))); }, [id]);
  const a = d?.attempt;
  const ex = a ? exercises?.get(a.topic_id.replace(/^px:/, "")) : undefined;
  const details = a?.answers?.details ?? [], events = a?.answers?.events ?? [];
  const fmt = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  const ic = (k: Ev["k"]) => (k === "type" ? <Keyboard size={12} /> : k === "pick" ? <ListChecks size={12} /> : <MousePointerClick size={12} />);
  return (
    <Drawer open onClose={onClose} width="lg"
      title={a ? `${a.person_name || a.person_key} · ${tx(ex?.title) || a.topic_id}` : L("ผลภาคปฏิบัติ", "Hands-on result", "实操结果")}
      subtitle={a ? `${fmt(a.created_at)} · ${a.answers?.mode === "exam" ? L("สอบ", "Exam", "考试") : L("ฝึก", "Practice", "练习")} · ${L("ใช้เวลา", "time", "用时")} ${mmss(a.seconds)}` : undefined}
      badge={a ? <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${a.passed ? "bg-ok/12 text-ok" : "bg-warn/15 text-warn"}`}>{Math.round(Number(a.pct))}%</span> : undefined}>
      <div className="p-5 space-y-4">
        {err ? <p className="rounded-xl bg-danger/8 text-danger text-sm px-3 py-2">{err}</p> : null}
        {!d && !err ? <p className="text-sm text-muted flex items-center gap-2"><Loader2 size={15} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : null}
        {a && d ? <>
          {/* ประวัติทุกครั้ง */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {[...d.history].reverse().map((h, i) => (
              <button key={h.id} onClick={() => setId(h.id)} className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-left text-[11.5px] ${h.id === id ? "border-brand bg-brand/[0.07]" : "border-line hover:border-ink/30"}`}>
                <p className="font-semibold">{L(`ครั้งที่ ${i + 1}`, `Try ${i + 1}`, `第 ${i + 1} 次`)} {h.mode === "exam" ? <ClipboardCheck size={11} className="inline text-brand" /> : null}</p>
                <p className={`tnum ${h.passed ? "text-ok" : "text-danger"}`}>{Math.round(Number(h.pct))}% · {mmss(h.seconds)}</p>
              </button>))}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-surface2/70 py-2"><p className="text-[11px] text-muted">{L("ถูก", "Correct", "正确")}</p><p className="text-[18px] font-bold tnum">{a.score}/{a.total}</p></div>
            <div className="rounded-xl bg-surface2/70 py-2"><p className="text-[11px] text-muted">{L("เกณฑ์ผ่าน", "Pass mark", "及格线")}</p><p className="text-[18px] font-bold tnum">{a.pass_pct}%</p></div>
            <div className="rounded-xl bg-surface2/70 py-2"><p className="text-[11px] text-muted">{L("เวลา", "Time", "用时")}</p><p className="text-[18px] font-bold tnum">{mmss(a.seconds)}</p>{ex ? <p className="text-[10px] text-muted">{L(`เป้า ~${ex.minutes} นาที`, `target ~${ex.minutes} min`, `目标 ~${ex.minutes} 分`)}</p> : null}</div>
          </div>
          <div className="inline-flex rounded-xl bg-surface2 p-0.5 text-[12px]">
            <button onClick={() => setView("steps")} className={`h-8 px-3 rounded-lg ${view === "steps" ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L(`ตอบอะไรรายขั้น (${details.length})`, `Answers by step (${details.length})`, `逐步答案（${details.length}）`)}</button>
            <button onClick={() => setView("timeline")} className={`h-8 px-3 rounded-lg ${view === "timeline" ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L(`ทำอะไรไปบ้าง (${events.length})`, `What they did (${events.length})`, `操作记录（${events.length}）`)}</button>
          </div>
          {view === "steps" ? (
            <div className="space-y-2">{details.map((x, i) => (
              <div key={i} className={`rounded-xl border px-3.5 py-2.5 ${x.ok ? "border-ok/30" : "border-danger/30 bg-danger/[0.03]"}`}>
                <p className="text-[13px] font-medium flex gap-2">{x.ok ? <Check size={16} className="text-ok shrink-0 mt-0.5" /> : <XCircle size={16} className="text-danger shrink-0 mt-0.5" />}{x.label}</p>
                {x.answer != null || x.expect != null ? (
                  <div className="mt-1.5 ml-6 grid sm:grid-cols-2 gap-1.5 text-[12px]">
                    <div className="rounded-lg bg-surface2/70 px-2.5 py-1.5"><p className="text-[10.5px] text-muted">{L("ตอบ", "Answered", "作答")}</p><p className={`font-medium break-words ${x.ok ? "" : "text-danger"}`}>{x.answer || "—"}</p></div>
                    <div className="rounded-lg bg-ok/[0.06] px-2.5 py-1.5"><p className="text-[10.5px] text-muted">{L("ที่ถูก", "Correct", "正确答案")}</p><p className="font-medium break-words">{x.expect || "—"}</p></div>
                  </div>) : null}
                {!x.ok && x.hint ? <p className="mt-1 ml-6 text-[11.5px] text-muted">💡 {x.hint}</p> : null}
              </div>))}
              {!details.length ? <p className="text-[12.5px] text-muted">—</p> : null}
            </div>
          ) : (
            <ol className="relative border-l border-line ml-2 space-y-1.5">{events.map((e, i) => (
              <li key={i} className="ml-4 text-[12.5px]">
                <span className="absolute -left-[7px] mt-1 h-3.5 w-3.5 rounded-full bg-surface border border-line grid place-items-center text-muted">{ic(e.k)}</span>
                <span className="tnum text-[11px] text-muted mr-2 inline-flex items-center gap-0.5"><Clock size={10} />{mmss(e.s)}</span>
                <span className="text-muted">{e.k === "type" ? L("พิมพ์", "typed", "输入") : e.k === "pick" ? L("เลือก", "picked", "选择") : L("กด", "clicked", "点击")}</span> <b>{e.t}</b>{e.v != null && e.v !== "" ? <> → <span className="font-mono bg-surface2 rounded px-1">{e.v}</span></> : null}
              </li>))}
              {!events.length ? <li className="ml-4 text-[12.5px] text-muted">{L("ไม่มีบันทึกการกระทำ (ทำก่อนมีระบบบันทึก)", "No action log (done before logging existed)", "无操作记录")}</li> : null}
            </ol>
          )}
        </> : null}
      </div>
    </Drawer>
  );
}
