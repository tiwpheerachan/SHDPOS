"use client";
// =====================================================================
// คู่มือในแอป (Guided tour)
//   <GuideButton/>  ปุ่ม "คู่มือ" บนแถบหัว (หลังบ้าน + หน้าขาย) — จุดสีกระพริบเมื่อหน้านี้มีคู่มือที่ยังไม่เคยเปิด
//   <GuideHost/>    ติดตั้งครั้งเดียว: แผงเลือกเรื่อง (หน้านี้ / ทุกเรื่อง ค้นหาได้) + ตัวสอนทีละขั้น
//   ตัวสอน: ไฮไลต์จุดจริงบนจอ (data-guide="…") + กล่องคำอธิบาย ขั้นที่ n/N · ถัดไป/ย้อนกลับ/ออก · ← → Enter Esc
//           ขั้นที่ต้องอยู่หน้าอื่น → พาไปเอง · หาจุดไม่เจอ (ไม่มีสิทธิ์/ไม่มีข้อมูล) → การ์ดกลางจอพร้อมคำอธิบาย
//   เปิดจากลิงก์: ?guide=<topicId> · ความคืบหน้าจำในเครื่อง (เรียนแล้ว ✓)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, X, Check, Search, RotateCcw, PlayCircle, Clock, ListChecks, GraduationCap, ClipboardCheck, Dumbbell, Maximize2, Minimize2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can, type PermissionKey } from "@/lib/permissions";
import { useGuide } from "@/lib/guide/store";
import { GUIDE_TOPICS, loadStepTitles, topicById, topicsForPage } from "@/lib/guide/catalog";
import { GROUP_LABEL, type GuideTopic, type GuideTopicInfo, type T3 } from "@/lib/guide/types";
import { useLearning, topicStatus } from "@/lib/guide/learning";
import { AttemptReviewHost } from "@/components/guide/quiz-review-host";
import { cleanupStalePractice } from "@/lib/guide/practice-setup";
import { ExamGate } from "@/components/guide/exam-gate";
import { EXERCISES, exerciseById, exercisesForTopic } from "@/lib/guide/practice/registry";

// ตัวสอน/ข้อสอบ/แบบฝึก โหลดเมื่อเปิด — ทุกหน้าติดตั้งแค่ปุ่มกับสารบัญ
const GuideTour = dynamic(() => import("./guide-tour").then((m) => m.GuideTour), { ssr: false });
const QuizModal = dynamic(() => import("./quiz").then((m) => m.QuizModal), { ssr: false });
const PracticeModal = dynamic(() => import("./practice/shell").then((m) => m.PracticeModal), { ssr: false });

export function useT3() {
  const { locale } = useI18n();
  return useCallback((t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}
/** หัวข้อที่คนนี้ดูได้ (ตามสิทธิ์ของแต่ละหน้า) */
export function useVisibleTopics() {
  const { employee } = useSession();
  return useMemo(() => GUIDE_TOPICS.filter((t) => !t.perm || can(employee, t.perm as PermissionKey)), [employee]);
}
export const pageKey = (p: string) => p.split("?")[0].replace(/\/$/, "") || "/";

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
  // ค้นถึงชื่อขั้นตอนข้างในด้วย — โหลดเมื่อเริ่มพิมพ์
  const [stepText, setStepText] = useState<Map<string, string> | null>(null), typing = !!q.trim();
  useEffect(() => { if (typing && !stepText) void loadStepTitles().then(setStepText).catch(() => undefined); }, [typing, stepText]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return vis.filter((x) => (group === "all" || x.group === group) && (!t || [...x.title, ...x.summary].join(" ").toLowerCase().includes(t) || !!stepText?.get(x.id)?.includes(t)));
  }, [vis, q, group, stepText]);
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
  const begin = (t: GuideTopicInfo) => {
    start(t.id, 0);
    if (pageKey(pathname) !== pageKey(t.start) || (t.start.includes("?") && !window.location.search.includes(t.start.split("?")[1]))) router.push(t.start);
  };
  const lr = useLearning();
  const isDone = (id: string) => !!done[id] || lr.progress[id]?.status === "completed";
  const doneN = vis.filter((t) => isDone(t.id)).length;
  const reqIds = [...new Set(lr.required.flatMap((r) => r.topics))].filter((id) => vis.some((t) => t.id === id));
  const reqDone = reqIds.filter((id) => topicStatus(id, lr).done).length;
  const quizBtn = (t: GuideTopicInfo) => (lr.qcount[t.id] ?? 0) > 0 ? (
    <button onClick={() => { setPicker(false); lr.openQuiz(t.id); }} className="shrink-0 h-8 px-2.5 rounded-xl border border-line text-[12px] inline-flex items-center gap-1 hover:border-brand/50 hover:text-brand"><ClipboardCheck size={13} />{L("แบบทดสอบ", "Quiz", "测验")}</button>) : null;
  const card = (t: GuideTopicInfo) => {
    const st = topicStatus(t.id, lr);
    return (
    <div key={t.id} className="rounded-2xl border border-line bg-surface p-3.5 hover:border-brand/40 transition-colors">
      <div className="flex items-start gap-3">
        <span className={`h-9 w-9 shrink-0 rounded-xl grid place-items-center ${isDone(t.id) ? "bg-ok/12 text-ok" : "bg-brand/10 text-brand"}`}>{isDone(t.id) ? <Check size={17} /> : <BookOpen size={16} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold leading-snug">{tx(t.title)}</p>
          <p className="text-[12px] text-muted mt-0.5 leading-relaxed">{tx(t.summary)}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><ListChecks size={12} />{L(`${t.step_count} ขั้นตอน`, `${t.step_count} steps`, `${t.step_count} 步`)}</span>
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
