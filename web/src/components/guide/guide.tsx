"use client";
// =====================================================================
// คู่มือในแอป (Guided tour)
//   <GuideButton/>  ปุ่ม "คู่มือ" บนแถบหัว (หลังบ้าน + หน้าขาย) — จุดสีกระพริบเมื่อหน้านี้มีคู่มือที่ยังไม่เคยเปิด
//   <GuideHost/>    ติดตั้งครั้งเดียว: แผงเลือกเรื่อง (หน้านี้ / ทุกเรื่อง ค้นหาได้) + ตัวสอนทีละขั้น
//   ตัวสอน: ไฮไลต์จุดจริงบนจอ (data-guide="…") + กล่องคำอธิบาย ขั้นที่ n/N · ถัดไป/ย้อนกลับ/ออก · ← → Enter Esc
//           ขั้นที่ต้องอยู่หน้าอื่น → พาไปเอง · หาจุดไม่เจอ (ไม่มีสิทธิ์/ไม่มีข้อมูล) → การ์ดกลางจอพร้อมคำอธิบาย
//   เปิดจากลิงก์: ?guide=<topicId> · ความคืบหน้าจำในเครื่อง (เรียนแล้ว ✓)
// =====================================================================
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, X, ChevronLeft, ChevronRight, Check, Search, Lightbulb, RotateCcw, PlayCircle, Clock, ListChecks, GraduationCap, ClipboardCheck, Dumbbell, Volume2, VolumeX, Gauge, ChevronDown, Play, BookOpenText, Hand, FlaskConical, Maximize2, Minimize2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can, type PermissionKey } from "@/lib/permissions";
import { useGuide } from "@/lib/guide/store";
import { GUIDE_TOPICS, topicById, topicsForPage } from "@/lib/guide/registry";
import { GROUP_LABEL, type GuideTopic, type T3 } from "@/lib/guide/types";
import { useLearning, reportProgress, topicStatus } from "@/lib/guide/learning";
import { QuizModal, AttemptReviewHost } from "@/components/guide/quiz";
import { DEMOS } from "@/components/guide/demos";
import { enterSandbox, exitSandbox, setSandboxMessage, useSandbox } from "@/lib/guide/sandbox";
import { needsSellSetup, prepareSellPractice, cleanupStalePractice, practiceHints } from "@/lib/guide/practice-setup";
import { speakGuideStep, prefetchGuideSteps, stopVoice, voiceFor, onVoicesReady, useVoiceState } from "@/lib/guide/voice";
import { PracticeModal } from "@/components/guide/practice/shell";
import { ExamGate } from "@/components/guide/exam-gate";
import { EXERCISES, exerciseById, exercisesForTopic } from "@/lib/guide/practice/registry";

function useT3() {
  const { locale } = useI18n();
  return useCallback((t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}
/** หัวข้อที่คนนี้ดูได้ (ตามสิทธิ์ของแต่ละหน้า) */
export function useVisibleTopics() {
  const { employee } = useSession();
  return useMemo(() => GUIDE_TOPICS.filter((t) => !t.perm || can(employee, t.perm as PermissionKey)), [employee]);
}
const pageKey = (p: string) => p.split("?")[0].replace(/\/$/, "") || "/";

/** ปุ่ม "คู่มือ" บนแถบหัว */
export function GuideButton({ compact, className = "" }: { compact?: boolean; className?: string }) {
  const { L } = useI18n();
  const { employee } = useSession();
  const pathname = usePathname() ?? "/";
  const { setPicker, seenPages } = useGuide();
  const lr = useLearning();
  const vis = useVisibleTopics();
  const here = useMemo(() => topicsForPage(pathname, vis), [pathname, vis]);
  const fresh = here.length > 0 && !seenPages[pageKey(pathname)];
  // บทที่ถูกกำหนดให้เรียน/สอบ แต่ยังไม่ครบ
  const pending = useMemo(() => [...new Set(lr.required.flatMap((r) => r.topics))].filter((id) => !topicStatus(id, lr).done).length, [lr]);
  if (!can(employee, "guide.view")) return null;
  return (
    <button onClick={() => setPicker(true)} data-guide="guide-button" title={L("คู่มือการใช้งาน — เลือกเรื่องที่อยากเรียน", "How-to guides — pick what to learn", "使用指南")}
      className={`relative inline-flex items-center gap-1.5 h-9 rounded-xl px-2.5 text-[12.5px] font-medium hover:bg-surface2 text-muted hover:text-ink ${className}`}>
      <GraduationCap size={17} />{compact ? null : <span className="hidden md:inline">{L("คู่มือ", "Guide", "指南")}</span>}
      {pending ? <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-danger text-white text-[10px] font-bold grid place-items-center tnum" title={L(`ต้องเรียน/สอบอีก ${pending} บท`, `${pending} required chapters left`, `还需学习/测验 ${pending} 章`)}>{pending}</span>
        : fresh ? <><span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-brand animate-ping" /><span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-brand" /></> : null}
    </button>
  );
}

/** ติดตั้งครั้งเดียว (providers) */
export function GuideHost() {
  const { topicId, pickerOpen } = useGuide();
  const pathname = usePathname();
  const { start } = useGuide();
  const { employee } = useSession();
  const { load, quizTopic, openQuiz, practiceId, practiceExam, openPractice } = useLearning();
  // โหลดประวัติการเรียน/งานที่ต้องเรียนของฉัน (ล็อกอินแล้ว)
  useEffect(() => { if (employee) void load(); }, [employee?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps
  // กะฝึก/สาขาฝึกค้างจากการปิดแท็บกลางโหมดพาทำ → คืนค่าเดิม (ถ้าตอนนี้ไม่ได้อยู่ในโหมดพาทำ)
  useEffect(() => { const id = setTimeout(cleanupStalePractice, 1500); return () => clearTimeout(id); }, []);
  // ลิงก์ ?guide=<id> → เริ่มสอนเรื่องนั้น · ?quiz=<id> → เปิดข้อสอบบทนั้น (ลิงก์แชร์ข้อสอบ)
  useEffect(() => {
    try {
      const u = new URL(window.location.href); const id = u.searchParams.get("guide"), qz = u.searchParams.get("quiz"), px = u.searchParams.get("practice");
      if (px && exerciseById(px)) { openPractice(px); u.searchParams.delete("practice"); window.history.replaceState(null, "", u.toString()); }
      if (id && topicById(id)) { start(id, 0); u.searchParams.delete("guide"); window.history.replaceState(null, "", u.toString()); }
      if (qz && topicById(qz)) { openQuiz(qz); u.searchParams.delete("quiz"); window.history.replaceState(null, "", u.toString()); }
    } catch { /* ไม่มี URL */ }
  }, [pathname, start, openQuiz, openPractice]);
  // ตัวช่วยตรวจคู่มือแบบอัตโนมัติ (scripts/audit-guide-runtime.ts) — เริ่มบทโดยไม่รีโหลดหน้า · เฉพาะตอนพัฒนา
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const w = window as unknown as { __guideStart?: (id: string) => boolean };
    w.__guideStart = (id: string) => { if (!topicById(id)) return false; start(id, 0); return true; };
    return () => { delete w.__guideStart; };
  }, [start]);
  return <>{pickerOpen ? <GuidePicker /> : null}{topicId && topicById(topicId) ? <GuideTour key={topicId} /> : null}{quizTopic && topicById(quizTopic) ? <QuizModal topicId={quizTopic} onClose={() => openQuiz(null)} /> : null}{practiceId && exerciseById(practiceId) ? <PracticeModal key={`${practiceId}|${practiceExam}`} exerciseId={practiceId} exam={practiceExam} onClose={() => openPractice(null)} /> : null}<ExamGate /><AttemptReviewHost /></>;
}

// ── แผงเลือกเรื่อง ─────────────────────────────────────────────────
function GuidePicker() {
  const { L } = useI18n();
  const tx = useT3();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const { setPicker, start, done, markSeen, reset } = useGuide();
  const vis = useVisibleTopics();
  const here = useMemo(() => topicsForPage(pathname, vis), [pathname, vis]);
  const [q, setQ] = useState(""), [group, setGroup] = useState<GuideTopic["group"] | "all">("all");
  useEffect(() => { markSeen(pageKey(pathname)); }, [pathname, markSeen]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setPicker(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [setPicker]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return vis.filter((x) => (group === "all" || x.group === group) && (!t || [...x.title, ...x.summary, ...x.steps.flatMap((s) => [...s.title])].join(" ").toLowerCase().includes(t)));
  }, [vis, q, group]);
  const groups = [...new Set(vis.map((x) => x.group))];
  // ความกว้างแผง: ลากขอบซ้าย / ปุ่มขยาย · จำไว้ในเครื่อง · กว้างพอ = เรียงการ์ด 2–3 คอลัมน์
  const maxW = typeof window !== "undefined" ? Math.round(window.innerWidth * 0.96) : 1200;
  const [pw, setPwRaw] = useState(() => { try { return Math.max(380, Number(localStorage.getItem("shdpos.guide.pw")) || 460); } catch { return 460; } });
  const setPw = (w: number) => { const v = Math.max(380, Math.min(maxW, Math.round(w))); setPwRaw(v); try { localStorage.setItem("shdpos.guide.pw", String(v)); } catch { /* ignore */ } };
  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const move = (ev: PointerEvent) => setPw(window.innerWidth - ev.clientX);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.style.userSelect = ""; };
    document.body.style.userSelect = "none"; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const listCls = `grid gap-2 ${pw >= 1100 ? "sm:grid-cols-3" : pw >= 720 ? "sm:grid-cols-2" : ""}`;
  const begin = (t: GuideTopic) => {
    start(t.id, 0);
    if (pageKey(pathname) !== pageKey(t.start) || (t.start.includes("?") && !window.location.search.includes(t.start.split("?")[1]))) router.push(t.start);
  };
  const lr = useLearning();
  const isDone = (id: string) => !!done[id] || lr.progress[id]?.status === "completed";
  const doneN = vis.filter((t) => isDone(t.id)).length;
  const reqIds = [...new Set(lr.required.flatMap((r) => r.topics))].filter((id) => vis.some((t) => t.id === id));
  const reqDone = reqIds.filter((id) => topicStatus(id, lr).done).length;
  const quizBtn = (t: GuideTopic) => (lr.qcount[t.id] ?? 0) > 0 ? (
    <button onClick={() => { setPicker(false); lr.openQuiz(t.id); }} className="shrink-0 h-8 px-2.5 rounded-xl border border-line text-[12px] inline-flex items-center gap-1 hover:border-brand/50 hover:text-brand"><ClipboardCheck size={13} />{L("แบบทดสอบ", "Quiz", "测验")}</button>) : null;
  const card = (t: GuideTopic) => {
    const st = topicStatus(t.id, lr);
    return (
    <div key={t.id} className="rounded-2xl border border-line bg-surface p-3.5 hover:border-brand/40 transition-colors">
      <div className="flex items-start gap-3">
        <span className={`h-9 w-9 shrink-0 rounded-xl grid place-items-center ${isDone(t.id) ? "bg-ok/12 text-ok" : "bg-brand/10 text-brand"}`}>{isDone(t.id) ? <Check size={17} /> : <BookOpen size={16} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold leading-snug">{tx(t.title)}</p>
          <p className="text-[12px] text-muted mt-0.5 leading-relaxed">{tx(t.summary)}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><ListChecks size={12} />{L(`${t.steps.length} ขั้นตอน`, `${t.steps.length} steps`, `${t.steps.length} 步`)}</span>
            {t.minutes ? <span className="inline-flex items-center gap-1"><Clock size={12} />{L(`~${t.minutes} นาที`, `~${t.minutes} min`, `约 ${t.minutes} 分钟`)}</span> : null}
            {isDone(t.id) ? <span className="text-ok">{L("เรียนแล้ว", "Completed", "已完成")}</span> : null}
            {st.best ? <span className={st.passed ? "text-ok font-semibold" : "text-warn font-semibold"}>{L(`สอบ ${Math.round(st.best.pct)}%`, `Quiz ${Math.round(st.best.pct)}%`, `测验 ${Math.round(st.best.pct)}%`)}{st.passed ? " ✓" : ""}</span> : null}
            {st.required ? <span className="px-1.5 rounded-full bg-danger/10 text-danger font-semibold">{L("ต้องเรียน", "Required", "必修")}{st.pass ? ` · ${L("ผ่าน", "pass", "及格")} ${st.pass}%` : ""}{st.minCorrect ? ` · ${L(`ถูก ≥${st.minCorrect} ข้อ`, `≥${st.minCorrect} correct`, `答对≥${st.minCorrect}`)}` : ""}{st.due ? ` · ${L("ภายใน", "by", "截止")} ${new Date(st.due).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}</span> : null}
          </p>
          {st.started && !isDone(t.id) ? <div className="mt-1.5 flex items-center gap-2"><div className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${st.stepPct}%` }} /></div><span className="text-[10.5px] text-muted tnum">{st.stepPct}%</span></div> : null}
          <div className="mt-2 flex flex-wrap gap-1.5">{quizBtn(t)}{exercisesForTopic(t.id).slice(0, 2).map((e) => <button key={e.id} onClick={() => { setPicker(false); lr.openPractice(e.id); }} className="shrink-0 h-8 px-2.5 rounded-xl border border-line text-[12px] inline-flex items-center gap-1 hover:border-ok/50 hover:text-ok"><Dumbbell size={13} />{L("ฝึกทำ", "Practice", "练习")}{lr.best[`px:${e.id}`] ? ` ${Math.round(lr.best[`px:${e.id}`].pct)}%` : ""}</button>)}</div>
        </div>
        <button onClick={() => begin(t)} className={`shrink-0 h-9 px-3 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1.5 ${isDone(t.id) ? "border border-line" : "bg-brand text-white"}`}>
          {isDone(t.id) ? <RotateCcw size={13} /> : <PlayCircle size={14} />}{isDone(t.id) ? L("เรียนอีกครั้ง", "Again", "再学一次") : L("เริ่ม", "Start", "开始")}
        </button>
      </div>
    </div>);
  };
  return (
    <div className="fixed inset-0 z-[90] flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={() => setPicker(false)} />
      <div className="relative w-full sm:w-[var(--gp-w)] h-full bg-bg border-l border-line shadow-2xl flex flex-col transition-[width] duration-200" style={{ ["--gp-w" as string]: `${pw}px` }}>
        {/* ลากขอบซ้ายเพื่อปรับความกว้าง (ดับเบิลคลิก = ขนาดเดิม) */}
        <div onPointerDown={startDrag} onDoubleClick={() => setPw(460)} title={L("ลากเพื่อขยาย/ย่อ · ดับเบิลคลิก = ขนาดเดิม", "Drag to resize · double-click to reset", "拖动调整宽度 · 双击还原")}
          className="hidden sm:block absolute left-0 top-0 bottom-0 w-2 -ml-1 cursor-col-resize z-10 group"><span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-12 w-1 rounded-full bg-line group-hover:bg-brand transition-colors" /></div>
        <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-brand to-[#9B7BEA] text-white">
          <div className="flex items-start gap-3">
            <span className="h-11 w-11 rounded-2xl bg-white/15 grid place-items-center"><GraduationCap size={22} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[18px] font-bold">{L("คู่มือการใช้งาน", "How-to guides", "使用指南")}</p>
              <p className="text-[12.5px] text-white/80">{L("เลือกเรื่องที่อยากเรียน แล้วระบบจะพาทำทีละขั้นบนหน้าจอจริง", "Pick a topic and we'll walk you through it step by step on the real screen", "选择主题，系统将在真实界面上逐步带你操作")}</p>
            </div>
            <button onClick={() => setPw(pw >= maxW - 8 ? 460 : pw >= 760 ? maxW : 760)} className="hidden sm:inline-flex p-1.5 rounded-lg hover:bg-white/15" title={pw >= maxW - 8 ? L("ย่อกลับ", "Restore", "还原") : L("ขยาย", "Expand", "展开")}>{pw >= maxW - 8 ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
            <button onClick={() => setPicker(false)} className="p-1.5 rounded-lg hover:bg-white/15" aria-label="close"><X size={18} /></button>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[12px]">
            <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-white rounded-full" style={{ width: `${vis.length ? (doneN / vis.length) * 100 : 0}%` }} /></div>
            <span className="tnum">{L(`เรียนแล้ว ${doneN}/${vis.length}`, `${doneN}/${vis.length} done`, `已完成 ${doneN}/${vis.length}`)}</span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {reqIds.length && !q ? (
            <section className="rounded-2xl border border-danger/25 bg-danger/[0.04] p-3">
              <div className="flex items-center gap-2 mb-2">
                <p className="text-[12.5px] font-semibold text-danger flex-1">{L("บทที่ต้องเรียนและสอบ", "Required chapters", "必修章节")}</p>
                <span className="text-[11.5px] tnum text-muted">{L(`ครบ ${reqDone}/${reqIds.length}`, `${reqDone}/${reqIds.length} done`, `完成 ${reqDone}/${reqIds.length}`)}</span>
              </div>
              <p className="text-[11.5px] text-muted mb-2">{L("ผู้ดูแลกำหนดให้เรียนบทเหล่านี้ เรียนจนจบแล้วทำแบบทดสอบให้ผ่านเกณฑ์", "An admin assigned these. Finish each chapter, then pass its quiz.", "管理员指定的章节：学完后通过测验")}</p>
              <div className={listCls}>{reqIds.map((id) => vis.find((t) => t.id === id)!).map(card)}</div>
            </section>
          ) : null}
          {!q ? (
            <section>
              <p className="text-[12px] font-semibold text-ok mb-2 flex items-center gap-1"><Dumbbell size={13} />{L("ฝึกทำจริงบนหน้าจอจำลอง (ไม่กระทบข้อมูลจริง)", "Hands-on practice in a simulator (no real data touched)", "模拟器实操练习（不影响真实数据）")}</p>
              <div className="grid grid-cols-2 gap-1.5">{EXERCISES.map((e) => (
                <button key={e.id} onClick={() => { setPicker(false); lr.openPractice(e.id); }} className="text-left rounded-xl border border-line bg-surface px-3 py-2 hover:border-ok/50">
                  <p className="text-[12.5px] font-semibold leading-snug">{tx(e.title)}</p>
                  <p className="text-[11px] text-muted mt-0.5">{L(`~${e.minutes} นาที`, `~${e.minutes} min`, `约 ${e.minutes} 分钟`)}{lr.best[`px:${e.id}`] ? <span className={lr.best[`px:${e.id}`].pct >= e.pass_pct ? "text-ok font-semibold" : "text-warn font-semibold"}> · {Math.round(lr.best[`px:${e.id}`].pct)}%</span> : null}</p>
                </button>))}</div>
            </section>
          ) : null}
          {here.length && !q ? (
            <section>
              <p className="text-[12px] font-semibold text-brand mb-2">{L("สำหรับหน้านี้", "For this page", "本页相关")}</p>
              <div className={listCls}>{here.map(card)}</div>
            </section>
          ) : null}
          <section>
            <p className="text-[12px] font-semibold text-muted mb-2">{L("ทุกเรื่อง", "All topics", "全部主题")}</p>
            <div className="relative mb-2"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา เช่น เพิ่มสินค้า แชร์ โอน คืนสินค้า", "Search e.g. add product, share, transfer, return", "搜索，如 添加商品、分享、调拨")} className="w-full h-10 pl-9 pr-3 rounded-xl border border-line bg-surface text-[13px]" /></div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              <button onClick={() => setGroup("all")} className={`h-7 px-2.5 rounded-full text-[11.5px] ${group === "all" ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{L("ทั้งหมด", "All", "全部")}</button>
              {groups.map((g) => <button key={g} onClick={() => setGroup(g)} className={`h-7 px-2.5 rounded-full text-[11.5px] ${group === g ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{tx(GROUP_LABEL[g])}</button>)}
            </div>
            <div className={listCls}>{list.map(card)}</div>
            {!list.length ? <p className="py-8 text-center text-[13px] text-muted">{L("ไม่พบเรื่องที่ค้นหา", "No matching topics", "没有匹配的主题")}</p> : null}
          </section>
        </div>
        <div className="px-4 py-2.5 border-t border-line flex items-center justify-between text-[11.5px] text-muted">
          <span>{L("ปุ่มลัดระหว่างสอน: ← → Enter Esc", "Shortcuts while guiding: ← → Enter Esc", "快捷键：← → Enter Esc")}</span>
          {doneN ? <button onClick={reset} className="hover:text-brand">{L("ล้างความคืบหน้า", "Reset progress", "重置进度")}</button> : null}
        </div>
      </div>
    </div>
  );
}

// ── ตัวสอนทีละขั้น ────────────────────────────────────────────────
type Rect = { x: number; y: number; w: number; h: number };
const sized = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
/** มองเห็นตามสไตล์ (ไม่ display:none / visibility:hidden / โปร่งใสทั้งหมด ทั้งตัวเองและตัวห่อ) */
function styleShown(el: Element) {
  for (let p: Element | null = el; p && p !== document.documentElement; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
  }
  return true;
}
/** ส่วนของจุดที่ "เห็นจริง": ตัดด้วยขอบจอ + กล่องเลื่อน/overflow ที่ห่ออยู่ (ตาราง xgrid ที่เลื่อนข้าง, ลิ้นชัก, แผงที่เลื่อนได้)
 *  หยุดที่ตัวห่อ position:fixed (ป๊อปอัป/ลิ้นชัก/portal ไม่ถูกตัดโดยหน้าหลัก) */
/** ตัวห่อที่ตัดจุดนี้ได้ (overflow ไม่ใช่ visible) — คำนวณตอนหาจุด แล้วใช้ซ้ำทุกเฟรม (ไม่เรียก getComputedStyle ทุกเฟรม) */
function clipChain(el: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  let fixed = getComputedStyle(el).position === "fixed";
  for (let p = el.parentElement; p && p !== document.body && !fixed; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") out.push(p);
    if (cs.position === "fixed") fixed = true;
  }
  return out;
}
function visibleRect(el: HTMLElement, chain: HTMLElement[] = clipChain(el)): Rect | null {
  const r = el.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) return null;
  let l = Math.max(0, r.left), t = Math.max(0, r.top), rr = Math.min(window.innerWidth, r.right), b = Math.min(window.innerHeight, r.bottom);
  for (const p of chain) { const q = p.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); rr = Math.min(rr, q.right); b = Math.min(b, q.bottom); }
  return rr - l > 0 && b - t > 0 ? { x: l, y: t, w: rr - l, h: b - t } : null;
}
const visFrac = (el: HTMLElement) => { const r = el.getBoundingClientRect(), v = visibleRect(el); return v && r.width > 0 && r.height > 0 ? (v.w * v.h) / (r.width * r.height) : 0; };
/** หาจุดของขั้นนี้: ตัวที่มีขนาด + มองเห็นตามสไตล์ (แท็บ/ลิ้นชักที่ปิด = ไม่นับ) · มีหลายตัว → ตัวในหน้าต่าง (dialog) บนสุดก่อน แล้วตัวที่อยู่ในจอมากที่สุด */
function findTarget(name: string): HTMLElement | null {
  const any = Array.from(document.querySelectorAll<HTMLElement>(`[data-guide="${CSS.escape(name)}"]`)).filter((e) => sized(e) && styleShown(e));
  // จุดบนหน้าจริงก่อน · ไม่มี → จุดในกล่องคู่มือเอง (บทสอนใช้คู่มือ: ปุ่มโหมด/ภาษา/ลำโพง)
  const outside = any.filter((e) => !e.closest("[data-guide-card]"));
  const els = outside.length ? outside : any;
  if (els.length <= 1) return els[0] ?? null;
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"],[aria-modal="true"]')).filter((d) => !d.hasAttribute("data-guide-card") && sized(d));
  const top = dialogs[dialogs.length - 1];
  let best: HTMLElement | null = null, score = -1;
  for (const e of els) { const sc = (top && top.contains(e) ? 2 : 0) + visFrac(e); if (sc > score) { score = sc; best = e; } }
  return best;
}
/** สิ่งที่บังจุดนี้อยู่ (ป๊อปอัป/ลิ้นชัก/ฉากหลังของหน้าต่างอื่นที่ค้างเปิด) — ไม่นับกล่องคู่มือเอง */
function occluderOf(el: HTMLElement, v: Rect): HTMLElement | null {
  const hit = document.elementFromPoint(v.x + v.w / 2, v.y + v.h / 2) as HTMLElement | null;
  if (!hit || el === hit || el.contains(hit) || hit.contains(el) || hit.closest("[data-guide-card],[data-guide-overlay]")) return null;
  return hit;
}
/** ปิดชั้นที่บังอยู่: Esc จากในชั้นนั้น + กดที่ว่าง (ตัวปิดแบบ "คลิกข้างนอก") — คู่มือเองไม่ปิดเพราะเห็นเครื่องหมาย __guide */
function dismissLayer(from: HTMLElement) {
  const ev = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }) as KeyboardEvent & { __guide?: boolean };
  ev.__guide = true; from.dispatchEvent(ev);
  for (const type of ["pointerdown", "mousedown"]) { const m = new MouseEvent(type, { bubbles: true, clientX: 1, clientY: 1 }) as MouseEvent & { __guide?: boolean }; m.__guide = true; document.body.dispatchEvent(m); }
  // ลิ้นชักที่ปิดเมื่อกด "ฉากหลัง" (ตัวห่อ fixed เต็มจอ เช่น แผงตรวจและเปิดขาย) → กดที่ฉากหลังนั้นตรง ๆ
  for (let p: HTMLElement | null = from; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).position !== "fixed") continue;
    const r = p.getBoundingClientRect();
    if (r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9) {
      for (const type of ["mousedown", "mouseup", "click"]) p.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 2, clientY: 2 }));
    }
    break;
  }
}
/** ตัวเปิดของขั้น (กดให้แล้วคืน true): "ชื่อจุด" = ปุ่มนั้น/ปุ่มแรกข้างใน · "ชื่อจุด@n" = ปุ่มที่ n (เริ่ม 0) ในกลุ่ม เช่น สวิตช์ภาพรวม|ตาราง → "fin-view-switch@1"
 *  "ชื่อจุด>dbl" = ดับเบิลคลิกแถวแรกของตาราง (ตารางที่เปิดแผงด้วยดับเบิลคลิก เช่น ตารางสินค้า → แผงตั้งราคา) */
function openerAct(spec: string): boolean {
  const dbl = spec.endsWith(">dbl");
  const [name, idx] = spec.replace(/>dbl$/, "").split("@");
  const op = findTarget(name); if (!op) return false;
  if (dbl) { const cell = op.querySelector<HTMLElement>("tbody td:not(:first-child)") ?? op.querySelector<HTMLElement>("tbody td") ?? op; cell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true })); return true; }
  let b: HTMLElement | null;
  if (idx == null) b = clickableOf(op, true);
  else { const all = Array.from(op.querySelectorAll<HTMLElement>("button,[role=button],[role=tab],a[href]")); b = all[Number(idx)] ?? null; if (b && (b as HTMLButtonElement).disabled) b = null; }
  if (!b) return false;
  b.click(); return true;
}
function scrollToTarget(el: HTMLElement, smooth: boolean) {
  const r = el.getBoundingClientRect();
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // สูงเกินจอ → ชิดบน (เว้นแถบหัวที่ติดอยู่ด้วย scroll-margin) · ปกติ → กลางจอ · แนวนอนเลื่อนเท่าที่จำเป็น (ตารางกว้างไม่กระโดด)
  const tall = r.height > window.innerHeight * 0.7;
  const prev = el.style.scrollMarginTop; if (tall) el.style.scrollMarginTop = "72px";
  el.scrollIntoView({ block: tall ? "start" : "center", inline: "nearest", behavior: smooth && !reduce ? "smooth" : "auto" });
  if (tall) el.style.scrollMarginTop = prev;
}
function pathMatches(want: string) {
  const [p, qs] = want.split("?");
  if (pageKey(window.location.pathname) !== pageKey(p)) return false;
  if (!qs) return true;
  const cur = new URLSearchParams(window.location.search);
  return [...new URLSearchParams(qs)].every(([k, v]) => cur.get(k) === v);
}

function GuideTour() {
  const { L } = useI18n();
  const tx = useT3();
  const router = useRouter();
  const pathname = usePathname();
  const { topicId, step, go, stop, setPicker, voice, setVoice, rate, setRate, mode, setMode } = useGuide();
  const { locale, setLocale } = useI18n();
  const practice = mode === "practice";
  // โหมดพาทำ: เปิด sandbox ตลอดที่คู่มือเปิดอยู่ · ปิดคู่มือ/สลับเป็นอธิบาย = ปิด sandbox
  useEffect(() => { setSandboxMessage(L("โหมดพาทำ: ระบบจำลองให้ดู — ไม่ได้บันทึกจริง ✓", "Practice mode: simulated — nothing was really saved ✓", "练习模式：仅模拟 — 未真正保存 ✓")); if (practice) enterSandbox(); else exitSandbox(); }, [practice, L]);
  useEffect(() => () => exitSandbox(), []);
  const [hasVoice, setHasVoice] = useState(true);
  const topic = topicById(topicId!)!;
  const s = topic.steps[Math.min(step, topic.steps.length - 1)];
  const last = step >= topic.steps.length - 1;
  // พาทำ + บทหน้าร้าน: เตรียมสาขา + สินค้าตัวอย่างในตะกร้าให้ (อยู่ในเครื่อง ออกโหมดแล้วล้าง)
  const [setupNote, setSetupNote] = useState<{ branch?: string; product?: string } | null>(null);
  useEffect(() => { if (practice && needsSellSetup(topic)) void prepareSellPractice().then((o) => { if (o && (o.branch || o.product)) setSetupNote(o); }).catch(() => {}); if (!practice) setSetupNote(null); }, [practice, topic]);
  // หน้าที่ขั้นนี้ต้องอยู่ = path ของขั้นนี้ หรือขั้นก่อนหน้าล่าสุดที่ระบุ หรือหน้าเริ่มของเรื่อง
  const wantPath = useMemo(() => { for (let i = step; i >= 0; i--) if (topic.steps[i]?.path) return topic.steps[i].path!; return topic.start; }, [topic, step]);
  const [rect, setRect] = useState<Rect | null>(null), [missing, setMissing] = useState(false);
  const elRef = useRef<HTMLElement | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 360, h: 220 });

  const navPending = useRef(0);
  // เข้าขั้นใหม่: อยู่ผิดหน้า → พาไป (ครั้งเดียวต่อขั้น)
  //   ขั้นที่ไม่ระบุ path เอง (สืบจากขั้นก่อน) และตอนนี้อยู่ "หน้าย่อย" ของหน้านั้น (เช่น กดแถวแล้วเข้า /pos/count/<รอบ> · /admin/sheets/<ไฟล์> · /pos/count/day/<วัน>)
  //   → อยู่ต่อ ไม่ดึงกลับ (หน้าย่อยที่มี id ใส่เป็น path ในคู่มือไม่ได้ จึงพาไปด้วยการกดในขั้นก่อนหน้า)
  useEffect(() => {
    if (pathMatches(wantPath)) return;
    const base = pageKey(wantPath.split("?")[0]);
    if (!s.path && step > 0 && !["/", "/admin", "/pos"].includes(base) && pageKey(window.location.pathname).startsWith(base + "/")) return;
    navPending.current = performance.now();
    // เปลี่ยนแค่ ?tab=… ในหน้าเดิม: บางหน้าอ่านแท็บจาก URL ตอนเปิดหน้าครั้งแรกเท่านั้น (สต๊อก ลูกค้า คลังกลาง Lark)
    //   → จำไว้ ถ้าจุดยังไม่โผล่ ตัวติดตามจะโหลดหน้านี้ใหม่ 1 ครั้ง (URL มีแท็บที่ถูกแล้ว)
    softQuery.current = pageKey(window.location.pathname) === base ? performance.now() : 0;
    router.push(wantPath);
  }, [step, wantPath]); // eslint-disable-line react-hooks/exhaustive-deps
  const softQuery = useRef(0);
  // กำลังเปลี่ยนหน้า (dev/หน้าใหญ่โหลดนาน) → ยังไม่นับเวลา "หาไม่เจอ" จนกว่าจะถึงหน้า (สูงสุด 20 วิ)
  useEffect(() => { if (navPending.current && pathMatches(wantPath)) navPending.current = 0; }, [pathname, wantPath]); // eslint-disable-line react-hooks/exhaustive-deps

  // หาจุดบนจอแล้ว "ตามติด" ทุกเฟรม (requestAnimationFrame) — กรอบไฮไลต์ไม่หลุดเมื่อเลื่อนจอ/ตารางเลื่อนข้าง/ลิ้นชักเลื่อนเข้า/ฟอนต์-รูปโหลดเสร็จ/ขนาดจอเปลี่ยน
  //   • จุดถูกแทนด้วย element ใหม่ (render ใหม่) → หาใหม่เอง · จุดอยู่ในกล่องเลื่อน → ตัดกรอบเท่าส่วนที่เห็น
  //   • ยังไม่อยู่ในจอ → เลื่อนให้ (ซ้ำได้ ≤3 ครั้งใน ~4 วิแรก เผื่อเนื้อหาโหลดทีหลังดันตำแหน่ง)
  //   • ขั้นที่ประกาศ open: [...] → กดตัวเปิด (แท็บ/ลิ้นชัก/เมนู) ให้ตามลำดับเมื่อยังหาจุดไม่เจอ (ทั้งโหมดอธิบายและพาทำ)
  //   • มีป๊อปอัป/ลิ้นชักอื่นค้างบังจุด → ปิดชั้นนั้นให้ครั้งเดียว · หาไม่เจอเกิน ~4 วิ → แจ้งว่ายังไม่เห็นจุด
  useEffect(() => {
    setRect(null); setMissing(false); elRef.current = null;
    if (!s.target) return;
    const name = s.target, openers = s.open ?? [];
    let chain: HTMLElement[] = [];
    let alive = true, raf = 0, lastFind = -1e9, scrolls = 0, lastScroll = -1e9, opened = 0, lastOpen = -1e9, lastOcc = -1e9, dismissed = false, seen = false;
    let t0 = performance.now();
    const same = (p: Rect | null, r: Rect) => !!p && Math.abs(p.x - r.x) < 0.5 && Math.abs(p.y - r.y) < 0.5 && Math.abs(p.w - r.w) < 0.5 && Math.abs(p.h - r.h) < 0.5;
    const loop = (now: number) => {
      if (!alive) return;
      let el = elRef.current;
      if (!el || !el.isConnected || now - lastFind > 250) { lastFind = now; el = findTarget(name); elRef.current = el; chain = el ? clipChain(el) : []; }
      if (el) {
        const full = el.getBoundingClientRect();
        const v = visibleRect(el, chain);
        const frac = v && full.width > 0 && full.height > 0 ? (v.w * v.h) / (full.width * full.height) : 0;
        const fitsView = full.height <= window.innerHeight * 0.7 && full.width <= window.innerWidth * 0.9;
        if ((!seen || (frac < 0.6 && fitsView)) && scrolls < 3 && now - lastScroll > 900 && now - t0 < 4500) { scrollToTarget(el, !seen); scrolls++; lastScroll = now; }
        seen = true;
        const r: Rect = v && frac < 0.999 && v.w > 4 && v.h > 4 ? v : { x: full.left, y: full.top, w: full.width, h: full.height };
        setRect((p) => (same(p, r) ? p : r)); setMissing(false);
        if (!dismissed && v && now - lastOcc > 250 && now - lastScroll > 450) {
          lastOcc = now; const o = occluderOf(el, v);
          if (o) { dismissed = true; dismissLayer(o); }
        }
      } else {
        setRect((p) => (p ? null : p));
        if (opened < openers.length && now - t0 > 300 && now - lastOpen > 700) {
          if (openerAct(openers[opened])) { opened++; lastOpen = now; }
        }
        const navWait = navPending.current && now - navPending.current < 20000 && !pathMatches(wantPath);
        if (navWait) t0 = now;
        else if (softQuery.current && now - softQuery.current > 2500 && pathMatches(wantPath)) {
          softQuery.current = 0;
          const key = `shdpos.guide-reload:${topic.id}:${step}`;
          try { if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); window.location.reload(); return; } } catch { /* ignore */ }
        } else if (now - t0 > 5000) setMissing(true);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [s, pathname]);

  const finish = useCallback(() => {
    stopVoice(); reportProgress(topic.id, step, { completed: true }); stop(true);
    if ((useLearning.getState().qcount[topic.id] ?? 0) > 0) useLearning.getState().openQuiz(topic.id); // จบบท → แบบทดสอบท้ายบท
  }, [topic.id, step, stop]);
  // ขั้นฝึกพิมพ์: ช่อง input/textarea ในจุดที่ชี้ — ตรวจตาม expect ทุกครั้งที่พิมพ์
  const [typed, setTyped] = useState<{ value: string; ok: boolean } | null>(null);
  // ตัวอย่างหน้าจอ: แสดงเองเมื่อขั้นไม่มีจุดชี้ หรือหาจุดไม่เจอ (ยังไม่มีข้อมูล) · มีจุดแล้วกดดูได้
  const [demoOpen, setDemoOpen] = useState(false);
  useEffect(() => setDemoOpen(false), [step]);
  const Demo = s.demo ? DEMOS[s.demo] : undefined;
  const showDemo = !!Demo && (!s.target || missing || demoOpen);
  const fieldOf = useCallback((): HTMLInputElement | HTMLTextAreaElement | null => { const el = elRef.current; if (!el) return null; return (el.matches("input,textarea") ? el : el.querySelector("input:not([type=checkbox]):not([type=radio]),textarea")) as HTMLInputElement | HTMLTextAreaElement | null; }, []);
  const baseExample = s.expect?.example == null ? "" : typeof s.expect.example === "string" ? s.expect.example : tx(s.expect.example);
  // พาทำที่หน้าขาย: ช่องค้นหาสินค้า (ขั้นค้นทั่วไป ไม่ใช่ขั้นยิง SN) ใช้ SKU ของสินค้าตัวอย่างที่มีจริงในสาขา (ตัวอย่างตายตัวอาจค้นไม่เจอ)
  const exampleText = practice && practiceHints.query && /^pos-search$|^pos-.*search/.test(s.target ?? "") && !s.expect?.pattern && (s.expect?.minLength ?? 1) <= 3 ? practiceHints.query : baseExample;
  const checkVal = useCallback((v: string) => {
    const e = s.expect ?? {}; let ok = v.trim().length >= (e.minLength ?? 1);
    if (ok && e.pattern) { try { ok = new RegExp(e.pattern, "i").test(v); } catch { /* pattern เสีย = ไม่ตรวจ */ } }
    return ok;
  }, [s.expect]);
  useEffect(() => {
    setTyped(null);
    if (s.action !== "input" || !rect) return;
    const f = fieldOf(); if (!f) return;
    const h = () => setTyped({ value: f.value, ok: checkVal(f.value) });
    if (f.value) h();
    try { f.focus({ preventScroll: true }); } catch { /* ignore */ }
    f.addEventListener("input", h); return () => f.removeEventListener("input", h);
  }, [s, !!rect, fieldOf, checkVal]); // eslint-disable-line react-hooks/exhaustive-deps
  const fillExample = () => {
    const f = fieldOf(); const ex = exampleText; if (!f || !ex) return;
    const proto = f instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(f, ex);
    f.dispatchEvent(new Event("input", { bubbles: true })); f.focus();
  };

  // ขั้นแบบ "กดจริง" → กดจุดนั้นแล้วไปต่อ
  useEffect(() => {
    if (s.action !== "click" || !rect) return;
    const el = elRef.current; if (!el) return;
    const h = () => setTimeout(() => (last ? finish() : go(step + 1)), 250);
    el.addEventListener("click", h, { once: true });
    return () => el.removeEventListener("click", h);
  }, [s, rect, step, last, go, finish]);

  const advance = useCallback(() => (last ? finish() : go(step + 1)), [last, step, go, finish]);
  // ถัดไป: ขั้นฝึกกรอกที่ยังไม่กรอก → โหมดพาทำใส่ตัวอย่างให้เห็นก่อนแล้วค่อยไปต่อ (ไม่บังคับให้พิมพ์เอง)
  const [autoFilling, setAutoFilling] = useState(false);
  const next = useCallback(() => {
    if (practice && s.action === "input" && rect && exampleText && !typed?.ok && fieldOf()) { setAutoFilling(true); fillExample(); setTimeout(() => { setAutoFilling(false); advance(); }, 900); return; }
    // พาทำ: ขั้น click → กดให้จริง (ตัวดักไปขั้นถัดไปเอง) · ขั้นที่ชี้ปุ่ม/แท็บอื่น ๆ → กดให้ "เฉพาะเมื่อจำเป็น" คือจุดของขั้นถัดไปยังไม่โผล่
    //   (เดิมกดทุกขั้น → ป๊อปอัปช่วงวันที่/ลิ้นชักตัวกรองค้างเปิดบังจุดของขั้นถัด ๆ ไป = "กรอบครอบไม่ตรง")
    if (practice && rect && elRef.current) {
      // ขั้น click ที่ชี้กล่องหลายปุ่ม (เช่น การ์ดตัวเลขหลายใบ) → กดปุ่มแรกให้ดู
      const b = clickableOf(elRef.current, s.action === "click");
      // ช่องติ๊กที่ติ๊กอยู่แล้ว (เช่น เปิดโหมดแก้ไขไว้แล้ว) → ไม่กดซ้ำ (กดซ้ำ = ปิด)
      if (b && b.matches("input[type=checkbox]") && (b as HTMLInputElement).checked) { advance(); return; }
      if (b && s.action === "click") { b.click(); return; }
      if (b && needClickToReveal()) { b.click(); setTimeout(advance, 450); return; }
    }
    advance();
  }, [practice, s.action, rect, exampleText, typed?.ok, fieldOf, advance]); // eslint-disable-line react-hooks/exhaustive-deps
  /** ขั้นถัดไปต้องให้กดจุดนี้ก่อนไหม: จุดถัดไป (ในหน้าเดียวกัน) ยังไม่อยู่บนจอ = ต้องกด (เปิดแท็บ/ลิ้นชัก/ฟอร์ม) */
  function needClickToReveal() {
    for (let j = step + 1; j < Math.min(topic.steps.length, step + 4); j++) {
      const ns = topic.steps[j];
      if (ns.path && !pathMatches(ns.path)) return false; // ขั้นถัดไปอยู่อีกหน้า — คู่มือพาไปเอง
      if (ns.open?.length) return false; // ขั้นถัดไปเปิดตัวเองได้
      if (ns.target) { if (ns.target === s.target) return false; return !findTarget(ns.target); }
    }
    return false; // ไม่มีจุดถัดไปที่ต้องเปิด — ไม่กด (กันเปิดอะไรค้างไว้)
  }
  // ขั้นกดปุ่ม: โหมดพาทำกด "ทำให้ดู" ได้ (ปลอดภัยเพราะไม่บันทึกจริง)
  const doIt = () => { const el = elRef.current; const b = el ? clickableOf(el, true) : null; b?.click(); };
  // พาทำ: หาจุดไม่เจอ (ลิ้นชัก/แท็บยังไม่เปิด) → ย้อนหาขั้นก่อนหน้าที่ชี้ปุ่มซึ่งยังอยู่บนจอ แล้วกดให้ (ครั้งเดียวต่อขั้น)
  const recovered = useRef(-1);
  useEffect(() => {
    if (!practice || !missing || recovered.current === step || s.open?.length) return; // ขั้นที่ประกาศตัวเปิดเอง — ตัวติดตามกดให้แล้ว
    recovered.current = step;
    for (let i = step - 1; i >= 0 && i >= step - 4; i--) {
      const t = topic.steps[i]?.target; if (!t) continue;
      const el = findTarget(t); const b = el ? clickableOf(el) : null;
      if (b) { b.click(); break; }
    }
  }, [practice, missing, step, topic]); // eslint-disable-line react-hooks/exhaustive-deps
  // โหมดลำโพง: อ่านหัวข้อ + คำอธิบาย + เคล็ดลับของขั้นนี้ ด้วยเสียงของเครื่อง (ฟรี ไม่เรียก AI)
  const readStep = useCallback(() => {
    const text = [tx(s.title), tx(s.body), s.tip ? `${L("เคล็ดลับ", "Tip", "提示")}: ${tx(s.tip)}` : ""].filter(Boolean).join(". ");
    void speakGuideStep({ topic: topic.id, step }, text, locale as "th" | "en" | "zh", rate).then((src) => setHasVoice(src !== "none"));
  }, [s, tx, L, locale, rate, topic.id, step]);
  useEffect(() => { if (voice) readStep(); return () => stopVoice(); }, [voice, step, topic.id, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  // เปิดลำโพงอยู่ → เตรียมเสียง 2 ขั้นถัดไปไว้ก่อน (กดถัดไปแล้วอ่านทันที · ไม่เตรียมทั้งเรื่องเพื่อไม่เปลืองเครดิต)
  useEffect(() => { if (voice) prefetchGuideSteps(topic.id, [step + 1, step + 2].filter((x) => x < topic.steps.length), locale as "th" | "en" | "zh"); }, [voice, step, topic.id, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onVoicesReady(() => setHasVoice(!!voiceFor(locale as "th" | "en" | "zh"))), [locale]);
  useEffect(() => { reportProgress(topic.id, step, step === 0 ? { start: true } : {}); }, [topic.id, step]);
  const back = useCallback(() => step > 0 && go(step - 1), [step, go]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if ((e as KeyboardEvent & { __guide?: boolean }).__guide) return; // Esc ที่คู่มือส่งเองเพื่อปิดป๊อปอัปที่บังจุด
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") { if (e.key === "Escape") stop(); return; }
      if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); next(); } else if (e.key === "ArrowLeft") back(); else if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [next, back, stop]);

  useLayoutEffect(() => { const b = boxRef.current; if (b) setBox({ w: b.offsetWidth, h: b.offsetHeight }); }, [step, rect, missing, s]);

  // ตำแหน่งกล่องคำอธิบาย
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200, vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const mobile = vw < 640, pad = 8, gap = 14;
  let pos: React.CSSProperties;
  // จุดอยู่ในกล่องคู่มือเอง → กล่องอยู่กับที่ (กลางจอ) ไม่วิ่งหนีจุด (เดิมกล่องขยับตามกรอบ กรอบขยับตามกล่อง = กรอบเพี้ยน)
  const inCard = !!rect && !!elRef.current?.closest("[data-guide-card]");
  // มือถือ: กล่องเต็มความกว้าง — จุดอยู่ครึ่งล่างของจอ → กล่องไปไว้ด้านบน (ไม่บังจุด) · ไม่งั้นไว้ด้านล่าง
  const cardTop = mobile && !!rect && rect.y + rect.h / 2 > vh * 0.5 && !inCard;
  if (mobile || !rect || inCard) pos = mobile ? (cardTop ? { left: 12, right: 12, top: 12 } : { left: 12, right: 12, bottom: 12 }) : { left: (vw - box.w) / 2, top: Math.max(16, (vh - box.h) / 2) };
  else {
    const r = { l: rect.x - pad, t: rect.y - pad, r: rect.x + rect.w + pad, b: rect.y + rect.h + pad };
    const room = { bottom: vh - r.b - gap - box.h, top: r.t - gap - box.h, right: vw - r.r - gap - box.w, left: r.l - gap - box.w };
    const fits = { bottom: room.bottom >= 0, top: room.top >= 0, right: room.right >= 0, left: room.left >= 0 };
    const order = s.placement && s.placement !== "auto" ? [s.placement, "bottom", "top", "right", "left"] : ["bottom", "top", "right", "left"];
    // ไม่มีด้านไหนพอดี (จุดใหญ่) → ด้านที่มีที่ว่างมากที่สุด แทนการทับจุดด้านล่างเสมอ
    const roomiest = (Object.keys(room) as (keyof typeof room)[]).sort((a, b) => room[b] - room[a])[0];
    const side = (order.find((o) => fits[o as keyof typeof fits]) ?? roomiest) as keyof typeof fits;
    const clampX = (x: number) => Math.max(12, Math.min(vw - box.w - 12, x)), clampY = (y: number) => Math.max(12, Math.min(vh - box.h - 12, y));
    const cx = rect.x + rect.w / 2 - box.w / 2, cy = rect.y + rect.h / 2 - box.h / 2;
    pos = side === "bottom" ? { left: clampX(cx), top: clampY(r.b + gap) } : side === "top" ? { left: clampX(cx), top: clampY(r.t - gap - box.h) }
      : side === "right" ? { left: clampX(r.r + gap), top: clampY(cy) } : { left: clampX(r.l - gap - box.w), top: clampY(cy) };
  }

  // แถบ "โหมดพาทำ" ด้านบนกลางจอ: ถ้าทับจุดที่ชี้ (เช่น แถบกรองด้านบน) → ย้ายลงล่าง (มือถือ: เหนือกล่องคำอธิบาย)
  // แถบ "โหมดพาทำ": เลือกตำแหน่งที่ไม่ทับจุดที่ชี้และไม่ทับกล่องคำอธิบาย — บน · ล่าง · ชิดกล่องคำอธิบาย · ไม่มีที่ว่าง = ซ่อน (กล่องมีป้าย "พาทำ" อยู่แล้ว)
  const bannerSlots: { css: React.CSSProperties; y1: number; y2: number }[] = [
    { css: {}, y1: 0, y2: 120 },
    { css: { top: "auto", bottom: 12 }, y1: vh - 64, y2: vh },
    ...(mobile ? [cardTop ? { css: { top: box.h + 20 }, y1: box.h + 12, y2: box.h + 76 } : { css: { top: "auto", bottom: box.h + 24 }, y1: vh - box.h - 84, y2: vh - box.h - 12 }] : []),
  ];
  const hitsY = (a1: number, a2: number, b1: number, b2: number) => a1 < b2 && b1 < a2;
  const xHits = !rect || mobile || (rect.x < vw / 2 + 260 && rect.x + rect.w > vw / 2 - 260);
  const cardY = mobile ? (cardTop ? [0, box.h + 12] : [vh - box.h - 12, vh]) : [-1, -1];
  const slot = bannerSlots.find((b) => !(rect && xHits && hitsY(b.y1, b.y2, rect.y - pad, rect.y + rect.h + pad)) && !(mobile && hitsY(b.y1, b.y2, cardY[0], cardY[1])));
  const bannerStyle = slot?.css;
  return (
    // z-[125]: อยู่เหนือป๊อปอัป/เมนูคอลัมน์ของตาราง (z-120/121) — กล่องคู่มือกดได้เสมอ · ม่านมืดเป็นเงารอบกรอบ จุดที่ชี้ (แม้อยู่ในป๊อปอัป) ยังเห็นชัด
    <div data-guide-overlay className="fixed inset-0 z-[125] pointer-events-none" aria-live="polite">
      {practice && slot ? <SandboxBanner onExit={() => setMode("explain")} style={bannerStyle} compact={mobile} /> : null}
      {rect ? (
        // กรอบไม่มี transition ตำแหน่ง (เดิม 300ms + ตรวจทุก 150ms = กรอบไหล/ค้างตอนเลื่อนจอ) — ตามจุดทุกเฟรมแทน
        <div data-guide-spot className="absolute rounded-xl" style={{ left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2, boxShadow: "0 0 0 9999px rgba(15,23,42,.55)" }}>
          <div className="absolute inset-0 rounded-xl ring-2 ring-white/90" />
          <div className="absolute inset-0 rounded-xl ring-4 ring-brand/60 animate-pulse" />
        </div>
      ) : <div className="absolute inset-0 bg-slate-900/45" />}
      <div ref={boxRef} data-guide-card data-guide-step={step} data-guide-total={topic.steps.length} data-guide-state={!s.target ? "none" : rect ? "found" : missing ? "missing" : "searching"} className={`absolute pointer-events-auto ${mobile ? "" : showDemo ? "w-[440px]" : "w-[360px]"} rounded-2xl bg-surface border border-line shadow-2xl transition-[left,top] duration-150`} style={pos} role="dialog" aria-label={tx(s.title)}
        // กดในกล่องคู่มือ (ถัดไป/ย้อนกลับ) ไม่นับเป็น "คลิกข้างนอก" ของเมนู/ป๊อปอัปบนหน้า — เมนูที่ขั้นก่อนเปิดไว้จึงไม่ปิดเองตอนกดถัดไป
        onMouseDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()}>
        <div className="px-4 pt-3.5 flex items-center gap-2">
          <span className="text-[11px] font-semibold text-brand tnum">{L(`ขั้นที่ ${step + 1} / ${topic.steps.length}`, `Step ${step + 1} of ${topic.steps.length}`, `第 ${step + 1} / ${topic.steps.length} 步`)}</span>
          <span className="text-[11px] text-muted truncate flex-1">· {tx(topic.title)}</span>
          <VoiceToggle on={voice} onToggle={() => { if (voice) { setVoice(false); stopVoice(); } else { setVoice(true); } }} />
          <LangPills locale={locale} onPick={(l) => setLocale(l)} />

          <button onClick={() => stop()} className="p-1 -mr-1 rounded-lg hover:bg-surface2 text-muted" title={L("ออกจากคู่มือ (Esc)", "Exit guide (Esc)", "退出指南 (Esc)")}><X size={15} /></button>
        </div>
        <ModeSwitch mode={mode} onMode={setMode} />
        {practice && setupNote ? <p className="mx-4 mt-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 px-2.5 py-1.5 text-[11.5px] text-emerald-800 dark:text-emerald-300">🧪 {L("เตรียมให้ฝึกแล้ว", "Practice setup ready", "已准备练习")}{setupNote.branch ? ` · ${L("สาขา", "branch", "门店")} ${setupNote.branch}` : ""}{setupNote.product ? ` · ${L("ใส่สินค้าตัวอย่างในตะกร้า", "sample item in cart", "购物车示例商品")}: ${setupNote.product}` : ""} — {L("ออกจากโหมดพาทำแล้วจะล้างให้", "cleared when you exit practice", "退出练习后自动清除")}</p> : null}
        <div className="px-4 mt-1.5 flex gap-1">{topic.steps.map((_, i) => <button key={i} onClick={() => go(i)} className={`h-1.5 flex-1 rounded-full transition-colors ${i < step ? "bg-brand/50" : i === step ? "bg-brand" : "bg-surface2"}`} aria-label={`${i + 1}`} />)}</div>
        <div className="px-4 pt-3 pb-1">
          <p className="text-[15.5px] font-bold leading-snug flex items-start gap-2"><span className="h-6 min-w-6 px-1.5 rounded-full bg-brand text-white text-[12px] grid place-items-center tnum mt-[1px]">{step + 1}</span><span>{tx(s.title)}</span></p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink/85 whitespace-pre-line">{tx(s.body)}</p>
          {s.tip ? <p className="mt-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 px-3 py-2 text-[12px] leading-relaxed flex gap-2"><Lightbulb size={14} className="text-amber-500 shrink-0 mt-0.5" /><span>{tx(s.tip)}</span></p> : null}
          {s.action === "click" && rect ? <p className="mt-2 text-[12px] text-brand font-medium flex items-center gap-2 flex-wrap">👆 {L("ลองกดที่จุดที่ไฮไลต์ได้เลย", "Try clicking the highlighted spot", "试着点击高亮处")}{practice && elRef.current && clickableOf(elRef.current, true) ? <button onClick={doIt} className="h-6 px-2 rounded-lg bg-brand/10 text-brand text-[11px] font-semibold inline-flex items-center gap-1"><Play size={11} />{L("ทำให้ดู", "Show me", "演示")}</button> : null}</p> : null}
          {s.action === "click" && rect && !practice ? <p className="mt-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 px-2.5 py-1.5 text-[11.5px] text-amber-800 dark:text-amber-300 flex items-center gap-2 flex-wrap">⚠️ {L("โหมดอธิบาย: ถ้ากดปุ่มบันทึก/ยืนยัน จะทำงานจริง", "Explain mode: save/confirm buttons act for real", "讲解模式：保存/确认按钮会真实执行")}<button onClick={() => setMode("practice")} className="h-6 px-2 rounded-md bg-emerald-500 text-white text-[11px] font-semibold">{L("สลับเป็นพาทำ (ปลอดภัย)", "Switch to Practice (safe)", "切换到实操（安全）")}</button></p> : null}
          {s.action === "input" && rect ? (
            <div className={`mt-2.5 rounded-xl border px-3 py-2 text-[12px] ${typed?.ok ? "border-ok/40 bg-ok/8 text-ok" : "border-brand/30 bg-brand/[0.05]"}`}>
              <p className="font-medium">{typed?.ok ? L("✓ ถูกต้อง — กดถัดไปได้เลย", "✓ Looks right — press Next", "✓ 正确 — 可点下一步") : (autoFilling ? L("✍️ กำลังใส่ตัวอย่างให้ดู…", "✍️ Filling in the example…", "✍️ 正在填入示例…") : L("⌨️ ลองพิมพ์ในช่องที่ไฮไลต์ (ไม่บังคับ — กดถัดไปแล้วระบบใส่ตัวอย่างให้)", "⌨️ Try typing in the highlighted field (optional — press Next and we'll fill it)", "⌨️ 可在高亮处输入（非必填 — 点下一步自动填入）"))}</p>
              {s.expect?.example && !typed?.ok ? <p className="mt-1 text-muted">{L("ตัวอย่าง", "Example", "示例")}: <span className="font-mono text-ink">{exampleText}</span> <button onClick={fillExample} className="ml-1 text-brand underline">{L("ใส่ตัวอย่างให้", "Fill it in", "填入示例")}</button></p> : null}
              {typed && !typed.ok && typed.value ? <p className="mt-1 text-warn">{L("ยังไม่ครบตามที่บอก ลองดูตัวอย่างอีกครั้ง", "Not quite — check the example", "还不完整，请参考示例")}</p> : null}
            </div>) : null}
          {voice && !hasVoice ? <p className="mt-2 text-[11.5px] text-warn">{L("เครื่องนี้ยังไม่มีเสียงอ่านภาษานี้ — ใช้ Chrome หรือเพิ่มเสียงภาษาในตั้งค่าเครื่อง (iPhone: การตั้งค่า › การช่วยการเข้าถึง › เนื้อหาที่พูด)", "No voice for this language on this device — use Chrome or add a voice in system settings", "本设备暂无此语言语音 — 请用 Chrome 或在系统设置中添加语音")}</p> : null}
          {voice ? <VoiceBar rate={rate} onRate={(r) => { setRate(r); }} onReplay={readStep} /> : null}
          {showDemo && Demo ? (
            <div className="mt-2.5">
              <p className="text-[10.5px] font-semibold text-brand mb-1">🖼 {L("ตัวอย่างหน้าจอเมื่อมีข้อมูลจริง (ข้อมูลสมมติ)", "What it looks like with real data (sample)", "有真实数据时的界面示例（模拟数据）")}</p>
              <div className="max-h-[260px] overflow-y-auto"><Demo /></div>
            </div>) : s.demo && Demo && rect ? <button onClick={() => setDemoOpen(true)} className="mt-2 text-[11.5px] text-brand underline">🖼 {L("ดูตัวอย่างหน้าจอ", "Show a sample screen", "查看示例界面")}</button> : null}
          {missing && !showDemo ? <p className="mt-2 text-[11.5px] text-muted">{L("ยังไม่เห็นจุดนี้บนหน้าจอ (อาจต้องมีข้อมูล/สิทธิ์ หรืออยู่ในเมนูที่ยังไม่เปิด) — อ่านคำอธิบายแล้วกดถัดไปได้", "This spot isn't on screen yet (may need data/permission or an open menu) — read and continue", "此处暂未显示（可能需要数据/权限或先打开菜单）— 阅读后可继续")}</p> : null}
        </div>
        <div className="px-4 py-3 flex items-center gap-2">
          <button onClick={() => { stop(); setPicker(true); }} className="text-[11.5px] text-muted hover:text-brand">{L("เลือกเรื่องอื่น", "Other topics", "其他主题")}</button>
          <span className="flex-1" />
          {step > 0 ? <button onClick={back} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1"><ChevronLeft size={14} />{L("ย้อนกลับ", "Back", "上一步")}</button> : null}
          <button data-guide-next onClick={next} autoFocus className="h-9 px-4 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1">
            {last ? <><Check size={14} />{L("เสร็จสิ้น", "Finish", "完成")}</> : <>{L("ถัดไป", "Next", "下一步")}<ChevronRight size={14} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}


// ── ปุ่มลำโพง (เปิด = เปลี่ยนสีไล่เฉด + คลื่นเสียงขยับขณะพูด) ─────────────────
const EQ_CSS = `@keyframes gv-eq{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}@keyframes gv-pop{0%{transform:scale(.85)}60%{transform:scale(1.12)}100%{transform:scale(1)}}@keyframes gv-ring{0%{box-shadow:0 0 0 0 rgba(121,80,216,.45)}100%{box-shadow:0 0 0 10px rgba(121,80,216,0)}}`;
function Eq({ n = 4, className = "" }: { n?: number; className?: string }) {
  return <span className={`inline-flex items-end gap-[2px] h-3 ${className}`}>{Array.from({ length: n }, (_, i) => <i key={i} className="w-[2.5px] h-full rounded-full bg-current origin-bottom" style={{ animation: `gv-eq ${0.7 + i * 0.13}s ease-in-out ${i * 0.09}s infinite` }} />)}</span>;
}
function VoiceToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const { L } = useI18n();
  const speaking = useVoiceState((v) => v.speaking);
  const [pop, setPop] = useState(0);
  return (
    <>
      <style>{EQ_CSS}</style>
      <button key={pop} onClick={() => { setPop((x) => x + 1); onToggle(); }} data-guide="guide-voice" aria-pressed={on}
        title={on ? L("ปิดโหมดลำโพง", "Turn off speaker mode", "关闭朗读") : L("เปิดโหมดลำโพง — อ่านทุกขั้นให้ฟัง", "Speaker mode — read each step aloud", "开启朗读模式")}
        style={{ animation: `gv-pop .35s ease-out${on && speaking ? ", gv-ring 1.4s ease-out infinite" : ""}` }}
        className={`h-7 rounded-full inline-flex items-center gap-1.5 transition-all duration-300 ${on ? "px-2.5 bg-gradient-to-r from-brand to-[#9B7BEA] text-white shadow-md shadow-brand/30" : "w-7 justify-center text-muted hover:bg-surface2 hover:text-brand"}`}>
        {on ? <Volume2 size={14} /> : <VolumeX size={14} />}
        {on ? (speaking ? <Eq /> : <span className="text-[10.5px] font-semibold">{L("เปิด", "On", "开")}</span>) : null}
      </button>
    </>);
}
const RATES = [0.75, 0.85, 1, 1.15, 1.25, 1.5];
/** แถบควบคุมเสียง: ฟังอีกครั้ง · สถานะกำลังพูด · ความเร็ว (dropdown) */
function VoiceBar({ rate, onRate, onReplay }: { rate: number; onRate: (r: number) => void; onReplay: () => void }) {
  const { L } = useI18n();
  const { speaking, source } = useVoiceState();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, [open]);
  const label = (r: number) => (r === 1 ? L("ปกติ", "Normal", "正常") : r < 1 ? L("ช้า", "Slow", "慢") : L("เร็ว", "Fast", "快"));
  return (
    <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-brand/20 bg-gradient-to-r from-brand/[0.06] to-transparent px-2 py-1.5" data-guide="guide-voice-bar">
      <button onClick={onReplay} className="h-7 px-2.5 rounded-lg bg-surface border border-line text-[11.5px] font-medium inline-flex items-center gap-1.5 hover:border-brand/50 hover:text-brand transition-colors">
        <RotateCcw size={12} />{L("ฟังอีกครั้ง", "Play again", "再听一遍")}
      </button>
      <span className="flex-1 min-w-0 text-[11px] text-muted inline-flex items-center gap-1.5 truncate">
        {speaking ? <><Eq n={5} className="text-brand" /><span className="text-brand font-medium">{L("กำลังอ่าน…", "Reading…", "朗读中…")}</span>{source === "ai" ? <span className="px-1.5 rounded-full bg-brand/10 text-brand text-[10px]">AI</span> : null}</> : L("พร้อม", "Ready", "就绪")}
      </span>
      <div ref={ref} className="relative">
        <button onClick={() => setOpen((v) => !v)} className="h-7 pl-2 pr-1.5 rounded-lg bg-surface border border-line text-[11.5px] font-semibold inline-flex items-center gap-1 tnum hover:border-brand/50">
          <Gauge size={12} className="text-brand" />{rate}x<ChevronDown size={12} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open ? (
          <div className="absolute right-0 bottom-full mb-1.5 w-40 rounded-xl border border-line bg-surface shadow-xl p-1 z-10">
            <p className="px-2 pt-1 pb-1.5 text-[10.5px] font-semibold text-muted">{L("ความเร็วเสียง", "Speech speed", "语速")}</p>
            {RATES.map((r) => (
              <button key={r} onClick={() => { onRate(r); setOpen(false); }} className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-[12px] ${r === rate ? "bg-brand/10 text-brand font-semibold" : "hover:bg-surface2"}`}>
                <span className="w-10 tnum">{r}x</span><span className="flex-1 text-left text-muted text-[11px]">{label(r)}</span>{r === rate ? <Check size={13} /> : null}
              </button>))}
          </div>) : null}
      </div>
    </div>);
}


// ── โหมด: อธิบาย / พาทำ (ไม่บันทึกจริง) ─ สลับได้ทุกขั้น ─────────────────────────
function ModeSwitch({ mode, onMode }: { mode: "explain" | "practice"; onMode: (m: "explain" | "practice") => void }) {
  const { L } = useI18n();
  const opt = (m: "explain" | "practice", icon: React.ReactNode, label: string, hint: string) => (
    <button onClick={() => onMode(m)} title={hint} aria-pressed={mode === m}
      className={`flex-1 h-7 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${mode === m ? (m === "practice" ? "bg-emerald-500 text-white shadow-sm" : "bg-surface text-brand shadow-sm") : "text-muted hover:text-ink"}`}>{icon}{label}</button>);
  return (
    <div className="mx-4 mt-2 p-0.5 rounded-xl bg-surface2 flex gap-0.5" data-guide="guide-mode">
      {opt("explain", <BookOpenText size={13} />, L("อธิบาย", "Explain", "讲解"), L("อ่านทีละขั้น ชี้ให้ดูว่าอะไรอยู่ตรงไหน", "Read step by step with highlights", "逐步讲解并高亮"))}
      {opt("practice", <Hand size={13} />, L("พาทำ (ไม่บันทึกจริง)", "Practice (not saved)", "实操（不保存）"), L("ลองกด/กรอกบนหน้าจริงได้เลย ระบบจำลองให้ ไม่มีอะไรถูกบันทึก", "Click and type on the real page — simulated, nothing is saved", "在真实页面操作 — 仅模拟，不会保存"))}
    </div>);
}
/** เปลี่ยนภาษาระหว่างเรียนได้ทันที */
function LangPills({ locale, onPick }: { locale: string; onPick: (l: "th" | "en" | "zh") => void }) {
  return (
    <span className="inline-flex rounded-lg bg-surface2 p-0.5" data-guide="guide-lang">
      {(["th", "en", "zh"] as const).map((l) => (
        <button key={l} onClick={() => onPick(l)} aria-pressed={locale === l} className={`h-6 px-1.5 rounded-md text-[10.5px] font-semibold ${locale === l ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-ink"}`}>{l === "th" ? "ไทย" : l === "en" ? "EN" : "中"}</button>))}
    </span>);
}
/** แถบบนจอขณะอยู่โหมดพาทำ + แจ้งทุกครั้งที่ระบบกันการบันทึก */
function SandboxBanner({ onExit, style, compact }: { onExit: () => void; style?: React.CSSProperties; compact?: boolean }) {
  const { L } = useI18n();
  const { hits, last } = useSandbox();
  const [flash, setFlash] = useState(false);
  useEffect(() => { if (!last) return; setFlash(true); const t = setTimeout(() => setFlash(false), 3200); return () => clearTimeout(t); }, [last]);
  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-1.5 z-10 max-w-[calc(100vw-24px)]" style={style}>
      <div className="h-9 pl-3 pr-1.5 rounded-full bg-emerald-600 text-white shadow-lg flex items-center gap-2 text-[12px] font-semibold">
        <FlaskConical size={14} />{compact ? L("โหมดพาทำ · ไม่บันทึกจริง", "Practice · not saved", "练习 · 不保存") : L("โหมดพาทำ — ลองได้เต็มที่ ไม่มีอะไรถูกบันทึกจริง", "Practice mode — try anything, nothing is really saved", "练习模式 — 随意操作，不会真正保存")}
        {hits ? <span className="px-1.5 rounded-full bg-white/20 text-[10.5px] tnum">{L(`จำลองแล้ว ${hits} ครั้ง`, `${hits} simulated`, `已模拟 ${hits} 次`)}</span> : null}
        <button onClick={onExit} className="h-6 px-2 rounded-full bg-white/15 hover:bg-white/25 text-[11px]">{L("ออกจากโหมดนี้", "Exit", "退出")}</button>
      </div>
      {flash ? <div className="rounded-xl bg-surface border border-emerald-300 shadow-lg px-3 py-2 text-[12px] text-emerald-700 max-w-[360px] text-center">✓ {L("จำลองการบันทึกเรียบร้อย — ในการใช้งานจริงข้อมูลจะถูกบันทึกตอนกดปุ่มนี้", "Save simulated — in real use, this button saves the data", "已模拟保存 — 实际使用时按此按钮即保存")}</div> : null}
    </div>);
}

/** ปุ่มที่กดได้ของจุดที่ชี้: ตัวมันเองเป็นปุ่ม/แท็บ/ลิงก์ · หรือ (loose) ปุ่มเดียวข้างใน — ไม่กดกล่องที่มีหลายปุ่ม/มีช่องกรอก */
function clickableOf(el: HTMLElement, loose = false): HTMLElement | null {
  const SEL = "button,[role=button],[role=tab],[role=link],a[href]";
  if (el.closest("[data-guide-card]")) return null; // ปุ่มในกล่องคู่มือเอง (ลำโพง/ภาษา/โหมด) — ห้ามกดอัตโนมัติ
  if (el.matches(SEL)) return (el as HTMLButtonElement).disabled ? null : el;
  if (el.matches("input[type=checkbox],input[type=radio]")) return (el as HTMLInputElement).disabled ? null : el;
  // สวิตช์/ช่องติ๊กเดี่ยว (เช่น <label> "เปิดโหมดแก้ไข") → กดช่องติ๊กนั้น
  const fields = el.querySelectorAll<HTMLInputElement>("input,textarea,select");
  if (fields.length === 1 && fields[0].matches("input[type=checkbox],input[type=radio]")) return fields[0].disabled ? null : fields[0];
  // แถวตาราง/การ์ดที่กดได้ทั้งแถว (มีตัวจับคลิกที่ตัวมันเอง)
  if (el.matches(".cursor-pointer") && !fields.length) return el;
  // ตาราง/รายการที่แถวกดเปิดได้ — ขั้น "กดแถวเพื่อเปิด" → แถวแรก
  if (loose) { const row = el.querySelector<HTMLElement>("[role=link], tbody tr.cursor-pointer"); if (row) return row; }
  if (fields.length) return null;
  const inner = el.querySelectorAll<HTMLElement>(SEL);
  return inner.length === 1 || (loose && inner.length) ? inner[0] : null;
}
