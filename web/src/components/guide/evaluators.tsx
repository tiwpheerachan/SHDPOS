"use client";
// =====================================================================
// ผู้ประเมินการเรียนรู้รายคน (0172) — "คนนี้ประเมินคนนี้" นอกเหนือจากหัวหน้ากลุ่ม
//   MyEvaluees      : ผู้ประเมินเห็นคนที่ตัวเองประเมิน — ความคืบหน้า · ผลสอบรายบท (กดดูเฉลย) · ผลภาคปฏิบัติ (กดดูตอบอะไร/ไทม์ไลน์) · ข้อเขียนรอตรวจ
//   EvaluatorsAdmin : หัวหน้ากลุ่ม/ผู้ดูแลกำหนดว่าใครประเมินใคร (หัวหน้ากลุ่ม = เฉพาะสมาชิกกลุ่มที่ดูแล)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, UserCheck, Plus, X, BookOpen, ClipboardCheck, Dumbbell, PencilLine, ChevronRight, Users, Search, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { topicById } from "@/lib/guide/catalog";
import { EXERCISES } from "@/lib/guide/practice/registry";
import { useAttemptReview } from "@/components/guide/quiz-review-host";
import { PracticeReview } from "@/components/guide/practice-board";
import { Face, PersonSearch, type Found } from "@/components/guide/people";
import type { T3 } from "@/lib/guide/types";

type Res = { topic_id: string; best_pct: number; passed: boolean; best_id: string; last_id: string; attempts: number; last_at: string };
type Evaluee = { person_key: string; name: string; avatar: string | null; title: string | null; branch: string; learned: number; started: number; quizzes: Res[]; practice: Res[]; pending_written: number; last_at: string | null };
type Pair = { id: string; evaluator_key: string; learner_key: string; created_by: string | null; created_at: string; evaluator: { name: string; avatar: string | null; title: string | null }; learner: { name: string; avatar: string | null; title: string | null } };

function useTx() {
  const { locale } = useI18n();
  return useCallback((t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}
const exTitle = (id: string) => EXERCISES.find((e) => e.id === id.replace(/^px:/, ""))?.title;

/** แท็บ "ผู้ที่ฉันประเมิน" */
export function MyEvaluees({ reviews }: { reviews?: React.ReactNode }) {
  const { L, locale } = useI18n();
  const tx = useTx();
  const [rows, setRows] = useState<Evaluee[] | null>(null), [err, setErr] = useState(""), [q, setQ] = useState("");
  const [px, setPx] = useState<string | null>(null);
  useEffect(() => { void fetch("/api/guide?kind=my_evaluees", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setRows(j.rows ?? []); }).catch((e) => setErr(String(e instanceof Error ? e.message : e))); }, []);
  const list = useMemo(() => (rows ?? []).filter((r) => !q.trim() || `${r.name} ${r.title ?? ""} ${r.branch}`.toLowerCase().includes(q.trim().toLowerCase())), [rows, q]);
  const pend = (rows ?? []).reduce((s, r) => s + r.pending_written, 0);
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" }) : "—");
  if (err) return <p className="rounded-xl bg-danger/8 text-danger text-sm px-3 py-2">{err}</p>;
  if (!rows) return <p className="text-sm text-muted flex items-center gap-2"><Loader2 size={15} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p>;
  const chip = (r: Res, kind: "quiz" | "practice", person: string) => {
    const title = kind === "quiz" ? tx(topicById(r.topic_id)?.title) || r.topic_id : tx(exTitle(r.topic_id)) || r.topic_id;
    return (
      <button key={`${kind}${r.topic_id}`} onClick={() => (kind === "quiz" ? useAttemptReview.getState().open(r.best_id, person) : setPx(r.last_id))}
        title={L(`ทำ ${r.attempts} ครั้ง · กดดูรายละเอียด`, `${r.attempts} attempt(s) · click for details`, `${r.attempts} 次 · 点击查看`)}
        className={`max-w-full inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11.5px] hover:shadow-sm ${r.passed ? "border-ok/30 bg-ok/[0.05]" : "border-warn/40 bg-warn/[0.06]"}`}>
        {kind === "quiz" ? <ClipboardCheck size={11} className="shrink-0 text-muted" /> : <Dumbbell size={11} className="shrink-0 text-muted" />}
        <span className="truncate max-w-[180px]">{title}</span>
        <b className={`tnum ${r.passed ? "text-ok" : "text-warn"}`}>{Math.round(r.best_pct)}%</b>
        {r.attempts > 1 ? <span className="text-muted tnum">×{r.attempts}</span> : null}
      </button>);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[13px] text-muted flex-1 min-w-[220px]">{L(`คุณเป็นผู้ประเมินของ ${rows.length} คน — กดผลสอบ/แบบฝึกเพื่อดูว่าเขาตอบอะไร`, `You evaluate ${rows.length} people — click a result to see their answers`, `你负责评估 ${rows.length} 人 — 点击成绩查看作答`)}</p>
        <div className="relative"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ", "Search name", "搜索姓名")} className="h-9 w-48 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
      </div>
      {!rows.length ? <p className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-muted">{L("ยังไม่มีใครให้คุณประเมิน", "Nobody assigned to you yet", "暂无分配给你的人员")}</p> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((r) => (
          <div key={r.person_key} className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex items-center gap-2.5">
              <Face src={r.avatar} name={r.name} size={38} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold truncate">{r.name}</p>
                <p className="text-[11.5px] text-muted truncate">{[r.title, r.branch].filter(Boolean).join(" · ") || r.person_key}</p>
              </div>
              {r.pending_written ? <span className="rounded-full bg-danger/12 text-danger px-2 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"><PencilLine size={11} />{L(`รอตรวจ ${r.pending_written}`, `${r.pending_written} to grade`, `待批改 ${r.pending_written}`)}</span> : null}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
              {([[L("เรียนจบ", "Learned", "已学完"), `${r.learned}`, `/${r.started}`], [L("สอบผ่าน", "Quizzes", "测验通过"), `${r.quizzes.filter((x) => x.passed).length}`, `/${r.quizzes.length}`],
                [L("ปฏิบัติผ่าน", "Hands-on", "实操通过"), `${r.practice.filter((x) => x.passed).length}`, `/${r.practice.length}`], [L("ล่าสุด", "Last", "最近"), fmt(r.last_at), ""]] as const).map(([l, v, sub]) => (
                <div key={l} className="rounded-xl bg-surface2/70 py-1.5"><p className="text-[10.5px] text-muted">{l}</p><p className="text-[14px] font-bold tnum leading-tight">{v}<span className="text-[11px] font-normal text-muted">{sub}</span></p></div>))}
            </div>
            {r.quizzes.length || r.practice.length ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">{[...r.practice.map((x) => chip(x, "practice", r.person_key)), ...r.quizzes.map((x) => chip(x, "quiz", r.person_key))]}</div>
            ) : <p className="mt-2.5 text-[12px] text-muted flex items-center gap-1"><BookOpen size={12} />{L("ยังไม่ได้ทำแบบทดสอบ", "No tests taken yet", "尚未参加测试")}</p>}
          </div>))}
      </div>
      {pend && reviews ? <div className="pt-2"><p className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><PencilLine size={14} className="text-brand" />{L(`ข้อเขียนรอตรวจ (${pend})`, `Written answers to grade (${pend})`, `待批改问答（${pend}）`)}</p>{reviews}</div> : null}
      {px ? <PracticeReview attemptId={px} onClose={() => setPx(null)} exercises={new Map(EXERCISES.map((e) => [e.id, { id: e.id, title: e.title, pass_pct: e.pass_pct, minutes: e.minutes }]))} /> : null}
    </div>
  );
}

/** แท็บ "ผู้ประเมิน" (หัวหน้ากลุ่ม/ผู้ดูแล) — ใครประเมินใคร */
export function EvaluatorsAdmin({ roleL }: { roleL: (r: string) => string }) {
  const { L } = useI18n();
  const [rows, setRows] = useState<Pair[] | null>(null), [err, setErr] = useState(""), [msg, setMsg] = useState(""), [tick, setTick] = useState(0);
  const [adding, setAdding] = useState<{ evaluator: Found | { key: string; name: string } | null; learners: { key: string; name: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void fetch("/api/guide?kind=evaluators", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setRows(j.rows ?? []); }).catch((e) => setErr(String(e instanceof Error ? e.message : e))); }, [tick]);
  const groups = useMemo(() => {
    const m = new Map<string, { key: string; face: Pair["evaluator"]; items: Pair[] }>();
    for (const r of rows ?? []) { const x = m.get(r.evaluator_key) ?? { key: r.evaluator_key, face: r.evaluator, items: [] }; x.items.push(r); m.set(r.evaluator_key, x); }
    return [...m.values()].sort((a, b) => a.face.name.localeCompare(b.face.name));
  }, [rows]);
  const post = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg("");
    try { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Error(j.error); setTick((t) => t + 1); return true; }
    catch (e) { setMsg(String(e instanceof Error ? e.message : e)); return false; } finally { setBusy(false); }
  };
  const save = async () => {
    if (!adding?.evaluator || !adding.learners.length) return;
    if (await post({ action: "evaluator_add", evaluator_key: adding.evaluator.key, evaluator_name: adding.evaluator.name, learners: adding.learners })) setAdding(null);
  };
  if (err) return <p className="rounded-xl bg-danger/8 text-danger text-sm px-3 py-2">{err}</p>;
  if (!rows) return <p className="text-sm text-muted flex items-center gap-2"><Loader2 size={15} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[13px] text-muted flex-1 min-w-[240px]">{L("กำหนดว่าใครเป็นผู้ประเมินการเรียนรู้ของใคร — ผู้ประเมินเห็นความคืบหน้า ผลสอบ ผลภาคปฏิบัติ (ตอบอะไรทีละขั้น) และตรวจข้อเขียนให้คนนั้นได้ แม้ไม่ได้เป็นหัวหน้ากลุ่ม",
          "Choose who evaluates whom — evaluators see progress, quiz and hands-on results (step-by-step answers) and can grade written answers, even if they don't lead the group",
          "设置谁评估谁 — 评估人可查看进度、测验与实操结果（逐步作答），并批改问答，即使不是组长")}</p>
        <button onClick={() => setAdding({ evaluator: null, learners: [] })} className="h-9 px-3.5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5"><Plus size={14} />{L("กำหนดผู้ประเมิน", "Assign an evaluator", "设置评估人")}</button>
      </div>
      {msg ? <p className="rounded-xl bg-danger/8 text-danger text-[12.5px] px-3 py-2">{msg}</p> : null}

      {adding ? (
        <div className="rounded-2xl border border-brand/40 bg-brand/[0.03] p-3.5 space-y-3">
          <div className="flex items-center gap-2"><UserCheck size={15} className="text-brand" /><p className="text-[13.5px] font-semibold flex-1">{L("กำหนดผู้ประเมินใหม่", "New evaluator assignment", "新的评估分配")}</p><button onClick={() => setAdding(null)} className="p-1 rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button></div>
          <div>
            <p className="text-[12px] text-muted mb-1.5">{L("1. ผู้ประเมิน", "1. Evaluator", "1. 评估人")}</p>
            {adding.evaluator ? (
              <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2"><Face src={(adding.evaluator as Found).avatar} name={adding.evaluator.name} size={28} /><span className="text-[13px] font-medium flex-1">{adding.evaluator.name}</span>
                <button onClick={() => setAdding({ ...adding, evaluator: null })} className="text-[12px] text-brand underline">{L("เปลี่ยน", "Change", "更换")}</button></div>
            ) : <PersonSearch roleL={roleL} autoFocus actions={(p) => <button onClick={() => setAdding({ ...adding, evaluator: p, learners: adding.learners.filter((x) => x.key !== p.key) })} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] font-semibold">{L("เลือก", "Select", "选择")}</button>} />}
          </div>
          {adding.evaluator ? (
            <div>
              <p className="text-[12px] text-muted mb-1.5">{L(`2. ผู้ถูกประเมิน (${adding.learners.length} คน)`, `2. People to evaluate (${adding.learners.length})`, `2. 被评估人（${adding.learners.length}）`)}</p>
              {adding.learners.length ? <div className="mb-2 flex flex-wrap gap-1.5">{adding.learners.map((x) => (
                <span key={x.key} className="inline-flex items-center gap-1 rounded-full bg-surface border border-line pl-2.5 pr-1 py-0.5 text-[12px]">{x.name}<button onClick={() => setAdding({ ...adding, learners: adding.learners.filter((y) => y.key !== x.key) })} className="p-0.5 rounded-full hover:bg-surface2 text-muted"><X size={11} /></button></span>))}</div> : null}
              <PersonSearch roleL={roleL} exclude={new Set([adding.evaluator.key, ...adding.learners.map((x) => x.key)])}
                actions={(p) => <button onClick={() => setAdding({ ...adding, learners: [...adding.learners, { key: p.key, name: p.name }] })} className="h-8 px-3 rounded-lg border border-brand/50 text-brand text-[12px] font-semibold">+ {L("เพิ่ม", "Add", "添加")}</button>} />
              <div className="mt-3 flex justify-end gap-2">
                <button onClick={() => setAdding(null)} className="h-9 px-3 rounded-xl border border-line text-[12.5px]">{L("ยกเลิก", "Cancel", "取消")}</button>
                <button onClick={() => void save()} disabled={busy || !adding.learners.length} className="h-9 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy ? <Loader2 size={13} className="animate-spin" /> : <UserCheck size={14} />}{L("บันทึก", "Save", "保存")}</button>
              </div>
            </div>) : null}
        </div>) : null}

      {!groups.length && !adding ? <p className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-muted">{L("ยังไม่มีการกำหนดผู้ประเมิน", "No evaluators assigned yet", "尚未设置评估人")}</p> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {groups.map((g) => (
          <div key={g.key} className="rounded-2xl border border-line bg-surface p-3.5">
            <div className="flex items-center gap-2.5">
              <Face src={g.face.avatar} name={g.face.name} size={36} />
              <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold truncate">{g.face.name}</p><p className="text-[11.5px] text-muted truncate">{g.face.title || g.key}</p></div>
              <span className="rounded-full bg-brand/10 text-brand px-2 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1"><Users size={11} />{L(`ประเมิน ${g.items.length} คน`, `evaluates ${g.items.length}`, `评估 ${g.items.length} 人`)}</span>
            </div>
            <div className="mt-2.5 space-y-1">
              {g.items.map((it) => (
                <div key={it.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-surface2/60">
                  <ChevronRight size={12} className="text-muted shrink-0" /><Face src={it.learner.avatar} name={it.learner.name} size={24} />
                  <span className="text-[12.5px] flex-1 truncate">{it.learner.name}{it.learner.title ? <span className="text-muted"> · {it.learner.title}</span> : null}</span>
                  <button onClick={() => void post({ action: "evaluator_remove", id: it.id })} disabled={busy} title={L("เลิกให้ประเมินคนนี้", "Remove", "移除")} className="p-1 rounded-lg text-muted hover:text-danger hover:bg-danger/10"><Trash2 size={13} /></button>
                </div>))}
            </div>
            <button onClick={() => setAdding({ evaluator: { key: g.key, name: g.face.name }, learners: [] })} className="mt-2 h-8 px-2.5 rounded-lg border border-dashed border-line text-[12px] inline-flex items-center gap-1 hover:border-brand hover:text-brand"><Plus size={12} />{L("เพิ่มผู้ถูกประเมิน", "Add people", "添加被评估人")}</button>
          </div>))}
      </div>
    </div>
  );
}
