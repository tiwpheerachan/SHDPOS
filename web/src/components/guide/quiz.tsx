"use client";
// แบบทดสอบท้ายบท: เริ่ม → ตอบทีละข้อ → ส่ง (ตรวจที่เซิร์ฟเวอร์) → คะแนน ผ่าน/ไม่ผ่าน + เฉลยรายข้อ · ทำใหม่ · แชร์คะแนน · แชร์ข้อสอบ
import { useCallback, useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { X, Loader2, ClipboardCheck, ChevronLeft, ChevronRight, Award, RotateCcw, Share2, Link2, Check, XCircle, BookOpen, Dumbbell, Volume2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { topicById } from "@/lib/guide/registry";
import { exercisesForTopic } from "@/lib/guide/practice/registry";
import { speakQuiz, stopVoice } from "@/lib/guide/voice";
import { useGuide } from "@/lib/guide/store";
import { useLearning } from "@/lib/guide/learning";
import type { T3 } from "@/lib/guide/types";

type Q = { id: string; type?: "single" | "order" | "written"; q: T3; choices: T3[]; points?: number };
export type Review = { id: string; type?: "single" | "order" | "written"; written?: string; max?: number; points?: number | null; comment?: string | null; q: T3; choices: T3[]; answer: number; picked: number; picked_order?: number[]; correct: boolean; explain: T3 };
type Result = { attempt_id: string; score: number; total: number; pct: number; pass_pct: number; min_correct?: number | null; passed: boolean; pending?: boolean; review: Review[] };

export function QuizModal({ topicId, onClose }: { topicId: string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const tx = useCallback((t: T3 | undefined | null) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
  const topic = topicById(topicId)!;
  const { start } = useGuide();
  const lr = useLearning();
  const [stage, setStage] = useState<"intro" | "q" | "result">("intro");
  const [qs, setQs] = useState<Q[] | null>(null), [pass, setPass] = useState(80), [err, setErr] = useState(""), [code, setCode] = useState("");
  const [session, setSession] = useState<{ id: string; expires: string | null; limit: number | null; max: number | null; used: number; relearn: boolean; minCorrect: number | null } | null>(null), [left, setLeft] = useState<number | null>(null);
  const [i, setI] = useState(0), [ans, setAns] = useState<Record<string, number | number[] | string>>({}), [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null), [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    setQs(null); setErr(""); setCode(""); setAns({}); setI(0); setRes(null); setSession(null); setLeft(null);
    try {
      const r = await fetch(`/api/guide?kind=quiz&topic=${encodeURIComponent(topicId)}`, { cache: "no-store" });
      const j = await r.json();
      if (r.status === 401) throw Error(L("ต้องเข้าสู่ระบบก่อนจึงจะทำแบบทดสอบได้", "Please sign in to take the quiz", "请先登录再测验"));
      if (!r.ok) { setCode(j.code ?? ""); throw Error(j.error); }
      setQs(j.questions); setPass(j.pass_pct);
      setSession({ id: j.session_id, expires: j.expires_at, limit: j.time_limit_min, max: j.max_attempts, used: j.attempts_used ?? 0, relearn: !!j.relearn_on_fail, minCorrect: j.min_correct ?? null });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [topicId, L]);
  useEffect(() => { void load(); }, [load]);
  // จับเวลา: เริ่มนับเมื่อกด "เริ่มทำ" (เวลาหมด = ส่งอัตโนมัติ) — เวลาจริงนับจากตอนสร้างรอบสอบที่เซิร์ฟเวอร์
  useEffect(() => {
    if (stage !== "q" || !session?.expires) return;
    const tick = () => { const s = Math.max(0, Math.round((Date.parse(session.expires!) - Date.now()) / 1000)); setLeft(s); if (s <= 0) void submitRef.current(true); };
    tick(); const iv = setInterval(tick, 1000); return () => clearInterval(iv);
  }, [stage, session?.expires]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => { window.removeEventListener("keydown", k); stopVoice(); }; }, [onClose]);

  const submit = async (auto = false) => {
    if (!qs || busy) return;
    const unanswered = qs.filter((q) => ans[q.id] == null || (q.type === "written" && !String(ans[q.id]).trim())).length;
    if (!auto && unanswered && !window.confirm(L(`ยังไม่ได้ตอบ ${unanswered} ข้อ — ส่งเลยไหม? (ข้อที่ไม่ตอบนับเป็นผิด)`, `${unanswered} unanswered — submit anyway? (counted wrong)`, `还有 ${unanswered} 题未答 — 仍要提交？（按错误计）`))) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "submit", session_id: session?.id, answers: Object.fromEntries(qs.map((q) => [q.id, ans[q.id] ?? (q.type === "order" ? q.choices.map((_, k) => k) : q.type === "written" ? "" : -1)])) }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setRes(j); setStage("result"); void lr.load();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const submitRef = useRef(submit); submitRef.current = submit;
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(""), 2500); } catch { window.prompt(L("คัดลอกลิงก์", "Copy link", "复制链接"), text); } };
  const shareScore = async () => {
    if (!res) return;
    try { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "share", attempt_id: res.attempt_id }) }); const j = await r.json(); if (!r.ok) throw Error(j.error); await copy(`${window.location.origin}${j.path}`, "score"); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  const shareQuiz = () => copy(`${window.location.origin}${topic.start.split("?")[0]}?quiz=${encodeURIComponent(topicId)}`, "quiz");

  const q = qs?.[i];
  return (
    <div className="fixed inset-0 z-[96] grid place-items-center p-3 sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative w-full max-w-[620px] max-h-[92vh] flex flex-col rounded-[24px] bg-surface border border-line shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-br from-brand to-[#9B7BEA] text-white flex items-start gap-3">
          <span className="h-10 w-10 rounded-2xl bg-white/15 grid place-items-center shrink-0"><ClipboardCheck size={20} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-white/80">{L("แบบทดสอบท้ายบท", "Chapter quiz", "章节测验")}</p>
            <p className="text-[16px] font-bold leading-snug">{tx(topic.title)}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15" aria-label="close"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {err ? <div className="mb-3 rounded-xl bg-danger/8 text-danger text-[13px] px-3 py-2.5">
            <p>{err}</p>
            {code === "relearn" ? <button onClick={() => { onClose(); start(topicId, 0); }} className="mt-2 h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><BookOpen size={14} />{L("เรียนบทนี้ใหม่", "Relearn this chapter", "重新学习本章")}</button> : null}
          </div> : null}
          {!qs && !err ? <div className="py-12 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : null}

          {qs && stage === "intro" ? (
            <div className="text-center py-3">
              <p className="text-[15px] font-semibold">{L("พร้อมทดสอบความเข้าใจไหม?", "Ready to check what you learned?", "准备好检验所学了吗？")}</p>
              <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
                {[[L("จำนวนข้อ", "Questions", "题数"), qs.length], [L("เกณฑ์ผ่าน", "Pass mark", "及格线"), `${pass}%`], [L("ผลดีสุด", "Best", "最佳"), lr.best[topicId] ? `${Math.round(lr.best[topicId].pct)}%` : "—"],
                  ...(session?.minCorrect ? [[L("ต้องถูกอย่างน้อย", "Min correct", "至少答对"), L(`${session.minCorrect} ข้อ`, `${session.minCorrect}`, `${session.minCorrect} 题`)]] : []),
                  ...(session?.limit ? [[L("เวลา", "Time limit", "时限"), L(`${session.limit} นาที`, `${session.limit} min`, `${session.limit} 分钟`)]] : []),
                  ...(session?.max ? [[L("สอบได้อีก", "Attempts left", "剩余次数"), Math.max(0, session.max - session.used)]] : [])].map(([k, v]) => (
                  <div key={String(k)} className="rounded-2xl bg-surface2/70 py-3"><p className="text-[11px] text-muted">{k}</p><p className="text-[20px] font-bold tnum">{v}</p></div>))}
              </div>
              <p className="mt-4 text-[12.5px] text-muted">{L("ตอบทีละข้อ ย้อนกลับแก้ได้ก่อนส่ง · ลำดับข้อ/ตัวเลือกอาจสลับทุกครั้ง · ระบบเก็บคะแนนดีที่สุด", "Answer one by one, go back before submitting · question/choice order may be shuffled · best score counts", "逐题作答，提交前可修改 · 题目/选项顺序可能打乱 · 取最高分")}{session?.limit ? L(` · หมดเวลาแล้วระบบส่งให้อัตโนมัติ`, ` · auto-submits when time runs out`, ` · 时间到自动提交`) : ""}{session?.relearn ? L(" · ถ้าไม่ผ่าน ต้องกลับไปเรียนบทนี้ใหม่ก่อนสอบอีกครั้ง", " · if you fail, relearn the chapter before retrying", " · 未通过需先重学本章") : ""}</p>
              <div className="mt-5 flex justify-center gap-2">
                <button onClick={() => { onClose(); start(topicId, 0); }} className="h-10 px-4 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5"><BookOpen size={14} />{L("ทบทวนบทนี้ก่อน", "Review chapter first", "先复习本章")}</button>
                <button data-guide="quiz-start" onClick={() => void (async () => {
                  if (session) { try { const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "begin", session_id: session.id }) }); const j = await r.json(); if (r.ok) setSession((x) => (x ? { ...x, expires: j.expires_at } : x)); } catch { /* เริ่มได้แม้เครือข่ายสะดุด */ } }
                  setStage("q");
                })()} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold">{L("เริ่มทำแบบทดสอบ", "Start quiz", "开始测验")}</button>
              </div>
            </div>
          ) : null}

          {qs && q && stage === "q" ? (
            <div>
              <div className="flex items-center gap-2 text-[12px] text-muted">
                <span className="font-semibold text-brand tnum">{L(`ข้อ ${i + 1} / ${qs.length}`, `Question ${i + 1} of ${qs.length}`, `第 ${i + 1} / ${qs.length} 题`)}</span>
                <span className="flex-1" />{left != null ? <span className={`tnum font-semibold px-2 py-0.5 rounded-full ${left <= 60 ? "bg-danger/12 text-danger" : "bg-surface2"}`}>⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span> : null}<span className="tnum">{L(`ตอบแล้ว ${Object.keys(ans).length}`, `${Object.keys(ans).length} answered`, `已答 ${Object.keys(ans).length}`)}</span>
              </div>
              <div className="mt-2 flex gap-1">{qs.map((x, k) => <button key={x.id} onClick={() => setI(k)} className={`h-1.5 flex-1 rounded-full ${k === i ? "bg-brand" : ans[x.id] != null ? "bg-brand/40" : "bg-surface2"}`} aria-label={`${k + 1}`} />)}</div>
              <p className="mt-4 text-[16px] font-semibold leading-snug flex items-start gap-2"><span className="flex-1">{tx(q.q)}</span>
                <button onClick={() => void speakQuiz(q.id, [tx(q.q), ...(q.type === "written" || q.type === "order" ? [] : q.choices.map((c, k) => `${"ABCDE"[k]}. ${tx(c)}`))].join(". "), locale as "th" | "en" | "zh")} title={L("อ่านโจทย์ให้ฟัง", "Read aloud", "朗读题目")} className="shrink-0 p-1.5 rounded-lg hover:bg-surface2 text-muted hover:text-brand"><Volume2 size={16} /></button></p>
              {q.type === "written" ? (
                <div className="mt-3">
                  <p className="text-[12px] text-muted mb-1.5">{L(`ข้อเขียน · ${q.points ?? 1} คะแนน — หัวหน้าจะตรวจและให้คะแนนภายหลัง`, `Written · ${q.points ?? 1} pts — your leader grades it later`, `问答 · ${q.points ?? 1} 分 — 组长稍后批改`)}</p>
                  <textarea value={(ans[q.id] as string | undefined) ?? ""} onChange={(e) => setAns((a) => ({ ...a, [q.id]: e.target.value }))} rows={7} maxLength={4000} placeholder={L("พิมพ์คำตอบของคุณ…", "Type your answer…", "输入你的答案…")} className="w-full rounded-2xl border border-line bg-bg px-3.5 py-3 text-[13.5px] leading-relaxed" />
                  <p className="mt-1 text-right text-[11px] text-muted tnum">{String(ans[q.id] ?? "").length}/4000</p>
                </div>
              ) : q.type === "order" ? (() => {
                const cur = (ans[q.id] as number[] | undefined) ?? q.choices.map((_, k) => k);
                const move = (from: number, to: number) => { if (to < 0 || to >= cur.length) return; const n = [...cur]; const [x] = n.splice(from, 1); n.splice(to, 0, x); setAns((a) => ({ ...a, [q.id]: n })); };
                return (
                  <div className="mt-3">
                    <p className="text-[12px] text-muted mb-2">{L("เรียงขั้นตอนให้ถูกลำดับ: กดลูกศร ▲ ▼ เพื่อย้าย (บนสุด = ทำก่อน)", "Put the steps in order: use ▲ ▼ to move (top = first)", "将步骤排序：用 ▲ ▼ 移动（最上=最先）")}</p>
                    <div className="space-y-2">{cur.map((ci, pos) => (
                      <div key={ci} className="rounded-2xl border border-line px-3 py-2.5 flex items-center gap-3">
                        <span className="h-6 w-6 shrink-0 rounded-full bg-brand text-white grid place-items-center text-[12px] font-semibold tnum">{pos + 1}</span>
                        <span className="flex-1 text-[13.5px] leading-relaxed">{tx(q.choices[ci])}</span>
                        <span className="flex flex-col">
                          <button onClick={() => move(pos, pos - 1)} disabled={pos === 0} className="h-6 w-7 rounded-md hover:bg-surface2 text-muted disabled:opacity-25" aria-label="up">▲</button>
                          <button onClick={() => move(pos, pos + 1)} disabled={pos === cur.length - 1} className="h-6 w-7 rounded-md hover:bg-surface2 text-muted disabled:opacity-25" aria-label="down">▼</button>
                        </span>
                      </div>))}</div>
                    {ans[q.id] == null ? <button onClick={() => setAns((a) => ({ ...a, [q.id]: cur }))} className="mt-2 text-[12px] text-brand underline">{L("ยืนยันลำดับนี้", "Confirm this order", "确认此顺序")}</button> : null}
                  </div>);
              })() : (
              <div className="mt-3 space-y-2">
                {q.choices.map((c, k) => {
                  const on = ans[q.id] === k;
                  return (
                    <button key={k} onClick={() => setAns((a) => ({ ...a, [q.id]: k }))} className={`w-full text-left rounded-2xl border px-4 py-3 flex items-start gap-3 transition-colors ${on ? "border-brand bg-brand/[0.07]" : "border-line hover:border-brand/40"}`}>
                      <span className={`h-6 w-6 shrink-0 rounded-full border grid place-items-center text-[12px] font-semibold ${on ? "bg-brand border-brand text-white" : "border-line text-muted"}`}>{"ABCDE"[k]}</span>
                      <span className="text-[13.5px] leading-relaxed">{tx(c)}</span>
                    </button>);
                })}
              </div>)}
            </div>
          ) : null}

          {res && stage === "result" ? (
            <div>
              <div className={`rounded-2xl p-5 text-center ${res.passed ? "bg-ok/10" : "bg-warn/10"}`}>
                {res.passed ? <Award size={34} className="mx-auto text-ok" /> : <RotateCcw size={30} className="mx-auto text-warn" />}
                {res.pending ? <p className="mt-2 text-[15px] font-semibold text-warn">⏳ {L("ส่งแล้ว — รอหัวหน้าตรวจข้อเขียน", "Submitted — waiting for your leader to grade the written answers", "已提交 — 等待组长批改问答题")}</p> : null}
                <p className="mt-2 text-[44px] font-black leading-none tnum">{Math.round(res.pct)}%{res.pending ? <span className="text-[14px] font-semibold text-muted"> {L("(เฉพาะข้อตัวเลือก)", "(multiple choice only)", "（仅选择题）")}</span> : null}</p>
                <p className="mt-1 text-[13px] tnum">{L(`ถูก ${res.score} จาก ${res.total} ข้อ`, `${res.score} of ${res.total} correct`, `答对 ${res.score}/${res.total} 题`)}</p>
                {!res.passed && session?.relearn ? <button onClick={() => { onClose(); start(topicId, 0); }} className="mt-3 h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><BookOpen size={14} />{L("กลับไปเรียนบทนี้ใหม่ (ต้องเรียนก่อนสอบอีกครั้ง)", "Relearn the chapter (required before retrying)", "重新学习本章（重考前必须）")}</button> : null}
                {res.pending ? <p className="mt-2 text-[12.5px] text-muted">{L("คะแนนรวมและผ่าน/ไม่ผ่าน จะขึ้นในหน้าการเรียนของฉันเมื่อหัวหน้าตรวจเสร็จ", "Your final score and pass/fail appear in My learning once graded", "批改完成后，总分与是否通过将显示在「我的学习」")}</p> : null}
                <p className={`mt-2 text-[14px] font-semibold ${res.pending ? "hidden" : res.passed ? "text-ok" : "text-warn"}`}>{res.passed ? L(`ผ่านเกณฑ์ ${res.pass_pct}%${res.min_correct ? ` และถูก ≥${res.min_correct} ข้อ` : ""} 🎉`, `Passed (${res.pass_pct}%${res.min_correct ? `, ≥${res.min_correct} correct` : ""}) 🎉`, `已通过（${res.pass_pct}%${res.min_correct ? `，答对≥${res.min_correct}` : ""}）🎉`) : L(`ยังไม่ผ่าน — ต้องได้ ${res.pass_pct}%${res.min_correct ? ` และถูกอย่างน้อย ${res.min_correct} ข้อ` : ""} ลองทบทวนแล้วทำใหม่`, `Not yet — need ${res.pass_pct}%${res.min_correct ? ` and ≥${res.min_correct} correct` : ""}. Review and retry`, `未通过 — 需 ${res.pass_pct}%${res.min_correct ? `且答对≥${res.min_correct}` : ""}，复习后再试`)}</p>
              </div>
              <AnswerReview review={res.review} />
            </div>
          ) : null}
        </div>

        <div className="px-5 py-3 border-t border-line flex flex-wrap items-center gap-2">
          {stage === "q" && qs ? <>
            <button onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} className="h-10 px-3 rounded-xl border border-line text-[13px] inline-flex items-center gap-1 disabled:opacity-40"><ChevronLeft size={15} />{L("ก่อนหน้า", "Previous", "上一题")}</button>
            <span className="flex-1" />
            {i < qs.length - 1 ? <button onClick={() => setI((x) => x + 1)} className="h-10 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1">{L("ข้อถัดไป", "Next", "下一题")}<ChevronRight size={15} /></button>
              : <button onClick={() => void submit()} data-guide="quiz-submit" disabled={busy} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={15} />}{L("ส่งคำตอบ", "Submit", "提交")}</button>}
          </> : null}
          {stage === "result" ? <>
            <button onClick={() => { void load(); setStage("intro"); }} className="h-10 px-3 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5"><RotateCcw size={14} />{L("ทำใหม่", "Retake", "重做")}</button>
            {exercisesForTopic(topicId)[0] ? <button onClick={() => { onClose(); lr.openPractice(exercisesForTopic(topicId)[0].id); }} className="h-10 px-3 rounded-xl border border-ok/40 text-ok text-[13px] inline-flex items-center gap-1.5"><Dumbbell size={14} />{L("ฝึกทำจริงต่อ", "Hands-on practice", "实操练习")}</button> : null}
            <button onClick={() => void shareScore()} className="h-10 px-3 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5"><Share2 size={14} />{copied === "score" ? L("คัดลอกลิงก์คะแนนแล้ว ✓", "Score link copied ✓", "已复制成绩链接 ✓") : L("แชร์คะแนน", "Share score", "分享成绩")}</button>
            <span className="flex-1" />
            <button onClick={onClose} className="h-10 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold">{L("เสร็จสิ้น", "Done", "完成")}</button>
          </> : null}
          {stage !== "q" ? <button onClick={() => void shareQuiz()} className="h-10 px-3 rounded-xl text-[12.5px] text-muted hover:text-brand inline-flex items-center gap-1.5 order-last sm:order-none"><Link2 size={13} />{copied === "quiz" ? L("คัดลอกลิงก์ข้อสอบแล้ว ✓", "Quiz link copied ✓", "已复制测验链接 ✓") : L("แชร์ข้อสอบนี้", "Share this quiz", "分享此测验")}</button> : null}
        </div>
      </div>
    </div>
  );
}


// ── เฉลยรายข้อ: แถบเลขข้อ ✓/✗ (กดไปที่ข้อนั้น) · สรุปถูก/ผิด/รอตรวจ · ดูเฉพาะข้อที่ผิด ───────────
export function AnswerReview({ review }: { review: Review[] }) {
  const { L, locale } = useI18n();
  const tx = (t: T3 | undefined | null) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const state = (r: Review) => (r.type === "written" ? (r.points == null ? "wait" : r.correct ? "ok" : "bad") : r.correct ? "ok" : "bad");
  const nOk = review.filter((r) => state(r) === "ok").length, nBad = review.filter((r) => state(r) === "bad").length, nWait = review.filter((r) => state(r) === "wait").length;
  const go = (id: string) => { setOnlyWrong(false); setTimeout(() => document.getElementById(`ar-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 30); };
  const chip = { ok: "bg-ok text-white", bad: "bg-danger text-white", wait: "bg-warn/80 text-white" } as const;
  return (
    <div className="mt-5">
      <div className="rounded-2xl border border-line bg-surface2/40 p-3">
        <div className="flex items-center gap-2 flex-wrap text-[12.5px]">
          <span className="font-semibold">{L("ผลรายข้อ", "Question by question", "逐题结果")}</span>
          <span className="px-2 py-0.5 rounded-full bg-ok/12 text-ok font-semibold tnum">✓ {L(`ถูก ${nOk}`, `${nOk} right`, `对 ${nOk}`)}</span>
          <span className="px-2 py-0.5 rounded-full bg-danger/10 text-danger font-semibold tnum">✗ {L(`ผิด ${nBad}`, `${nBad} wrong`, `错 ${nBad}`)}</span>
          {nWait ? <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn font-semibold tnum">⏳ {L(`รอตรวจ ${nWait}`, `${nWait} to grade`, `待批 ${nWait}`)}</span> : null}
          <span className="flex-1" />
          {nBad ? <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} />{L("ดูเฉพาะข้อที่ผิด", "Wrong only", "只看错题")}</label> : null}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {review.map((r, k) => <button key={r.id} onClick={() => go(r.id)} title={tx(r.q)} className={`h-8 min-w-8 px-1.5 rounded-lg text-[12px] font-bold tnum ${chip[state(r)]}`}>{k + 1}</button>)}
        </div>
      </div>
      <div className="mt-3 space-y-2.5">
        {review.map((r, k) => onlyWrong && state(r) !== "bad" ? null : (
          <div key={r.id} id={`ar-${r.id}`} className={`rounded-2xl border p-3.5 scroll-mt-4 ${state(r) === "ok" ? "border-ok/30 bg-ok/[0.03]" : state(r) === "bad" ? "border-danger/30 bg-danger/[0.03]" : "border-warn/30"}`}>
            <p className="text-[13.5px] font-semibold flex gap-2">{state(r) === "ok" ? <Check size={16} className="text-ok shrink-0 mt-0.5" /> : state(r) === "bad" ? <XCircle size={16} className="text-danger shrink-0 mt-0.5" /> : <span className="shrink-0">⏳</span>}<span>{k + 1}. {tx(r.q)}</span>
              <span className={`ml-auto shrink-0 text-[11px] px-2 py-0.5 rounded-full h-fit ${state(r) === "ok" ? "bg-ok/12 text-ok" : state(r) === "bad" ? "bg-danger/10 text-danger" : "bg-warn/15 text-warn"}`}>{state(r) === "ok" ? L("ถูก", "Right", "对") : state(r) === "bad" ? L("ผิด", "Wrong", "错") : L("รอตรวจ", "Pending", "待批")}</span></p>
            {r.type === "written" ? <>
              <p className="mt-1.5 text-[12.5px] whitespace-pre-wrap rounded-xl bg-surface2/60 px-3 py-2">{r.written || L("(ไม่ได้ตอบ)", "(no answer)", "（未作答）")}</p>
              {r.points == null ? <p className="mt-1 text-[12px] text-warn">⏳ {L(`รอหัวหน้าตรวจ (${r.max ?? 1} คะแนน)`, `Waiting for your leader to grade (${r.max ?? 1} pts)`, `等待组长批改（${r.max ?? 1} 分）`)}</p>
                : <p className="mt-1 text-[12px]"><b className="tnum">{r.points}/{r.max}</b> {L("คะแนน", "pts", "分")}{r.comment ? <span className="text-muted"> · 💬 {r.comment}</span> : null}</p>}
            </> : r.type === "order" ? <>
              {!r.correct && r.picked_order?.length ? <div className="mt-1.5 text-[12.5px] text-danger"><p>{L("ลำดับที่คุณเรียง", "Your order", "你的顺序")}:</p><ol className="list-decimal pl-5">{r.picked_order.map((o) => <li key={o}>{tx(r.choices[o])}</li>)}</ol></div> : null}
              <div className="mt-1 text-[12.5px] text-ok"><p>{L("ลำดับที่ถูก", "Correct order", "正确顺序")}:</p><ol className="list-decimal pl-5">{r.choices.map((c, o) => <li key={o}>{tx(c)}</li>)}</ol></div>
            </> : <div className="mt-1.5 space-y-1">
              {r.choices.map((c, o) => (
                <p key={o} className={`text-[12.5px] rounded-lg px-2.5 py-1.5 flex items-start gap-2 ${o === r.answer ? "bg-ok/10 text-ok font-medium" : o === r.picked ? "bg-danger/10 text-danger line-through decoration-danger/40" : "text-muted"}`}>
                  <span className="shrink-0 font-semibold">{"ABCDE"[o]}.</span><span className="flex-1">{tx(c)}</span>
                  {o === r.picked ? <span className="shrink-0 text-[10.5px] no-underline">{L("← คุณตอบ", "← your answer", "← 你的答案")}</span> : null}
                  {o === r.answer && o !== r.picked ? <span className="shrink-0 text-[10.5px]">{L("✓ คำตอบที่ถูก", "✓ correct", "✓ 正确")}</span> : null}
                </p>))}
              {r.picked < 0 ? <p className="text-[12px] text-danger">{L("(ข้อนี้ไม่ได้ตอบ)", "(not answered)", "（未作答）")}</p> : null}
            </div>}
            {tx(r.explain) ? <p className="mt-1.5 text-[12px] text-muted leading-relaxed">💡 {tx(r.explain)}</p> : null}
          </div>))}
      </div>
    </div>);
}

/** ดูเฉลยของการสอบย้อนหลัง — เลือกครั้งที่สอบได้ (ของบทเดียวกัน) */
export function AttemptReviewModal({ attemptId, person = "me", onClose }: { attemptId: string; person?: string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const tx = (t: T3 | undefined | null) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
  const [id, setId] = useState(attemptId);
  const [data, setData] = useState<{ attempt: { topic_id: string; pct: number; score: number; total: number; passed: boolean; status: string; created_at: string; pass_pct: number }; review: Review[]; mismatch?: boolean } | null>(null), [err, setErr] = useState("");
  const [list, setList] = useState<{ id: string; pct: number; passed: boolean; created_at: string }[]>([]);
  useEffect(() => { setData(null); setErr(""); void fetch(`/api/guide?kind=attempt_review&id=${encodeURIComponent(id)}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setData(j); }).catch((e) => setErr(e instanceof Error ? e.message : String(e))); }, [id]);
  useEffect(() => { if (!data) return; void fetch(`/api/guide?kind=attempts&person=${encodeURIComponent(person)}&topic=${encodeURIComponent(data.attempt.topic_id)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setList(j.attempts ?? [])).catch(() => {}); }, [data?.attempt.topic_id, person]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const fmt = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const a = data?.attempt;
  return (
    <div className="fixed inset-0 z-[96] grid place-items-center bg-slate-900/50 p-3" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-surface border border-line shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold truncate">{L("เฉลยผลสอบ", "Answer review", "答案解析")}{a ? ` · ${tx(topicById(a.topic_id)?.title)}` : ""}</p>
            {a ? <p className="text-[12px] text-muted">{fmt(a.created_at)} · <b className={a.passed ? "text-ok" : "text-warn"}>{Math.round(Number(a.pct))}%</b> · {L(`ถูก ${a.score}/${a.total}`, `${a.score}/${a.total} correct`, `答对 ${a.score}/${a.total}`)} · {a.status === "pending" ? L("รอตรวจข้อเขียน", "written pending", "问答待批") : a.passed ? L("ผ่าน", "Passed", "通过") : L(`ไม่ผ่าน (เกณฑ์ ${a.pass_pct}%)`, `Not passed (need ${a.pass_pct}%)`, `未通过（需 ${a.pass_pct}%）`)}</p> : null}
          </div>
          {list.length > 1 ? <select value={id} onChange={(e) => setId(e.target.value)} className="h-9 rounded-xl border border-line bg-bg px-2 text-[12px]">{list.map((x, k) => <option key={x.id} value={x.id}>{L(`ครั้งที่ ${list.length - k}`, `Attempt ${list.length - k}`, `第 ${list.length - k} 次`)} · {Math.round(Number(x.pct))}% · {fmt(x.created_at)}</option>)}</select> : null}
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface2 text-muted"><XCircle size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">
          {err ? <p className="mt-5 text-[13px] text-danger">{err}</p> : !data ? <Loader2 size={18} className="mt-6 mx-auto animate-spin text-muted" /> : !data.review.length ? <p className="mt-5 text-[13px] text-muted">{L("ข้อสอบของครั้งนี้ถูกลบออกจากคลังแล้ว จึงแสดงเฉลยไม่ได้", "The questions of this attempt were removed from the bank", "该次题目已从题库删除")}</p> : <>{data.mismatch ? <p className="mt-4 rounded-xl bg-warn/10 border border-warn/30 px-3 py-2 text-[12px] text-warn">⚠️ {L("ข้อสอบบทนี้ถูกแก้ไขหลังจากสอบครั้งนี้ เฉลยด้านล่างแสดงตามคลังปัจจุบัน จึงอาจไม่ตรงกับที่เห็นตอนสอบ (คะแนนที่บันทึกไว้ถูกต้องตามเดิม) — การสอบครั้งต่อ ๆ ไปจะเก็บเฉลยไว้ตรงทุกข้อ", "This chapter's questions changed after this attempt, so the review below uses the current bank and may differ from what you saw (the saved score is unchanged). New attempts keep an exact copy.", "本章题目在此次测验后有修改，下方解析按当前题库显示，可能与当时不同（已保存分数不变）。之后的测验会保存准确副本。")}</p> : null}<AnswerReview review={data.review} /></>}
        </div>
      </div>
    </div>);
}

// เปิดเฉลยย้อนหลังได้จากทุกที่: openAttemptReview(id, person?) · แสดงโดย <AttemptReviewHost /> (อยู่ใน GuideHost)
export const useAttemptReview = create<{ id: string | null; person: string; open: (id: string, person?: string) => void; close: () => void }>((set) => ({
  id: null, person: "me", open: (id, person = "me") => set({ id, person }), close: () => set({ id: null }),
}));
export function AttemptReviewHost() {
  const { id, person, close } = useAttemptReview();
  return id ? <AttemptReviewModal key={id} attemptId={id} person={person} onClose={close} /> : null;
}
