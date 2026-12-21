"use client";
// =====================================================================
// เตือนสอบภาคปฏิบัติ — มีงานที่หัวหน้ากำหนด "ต้องผ่านแบบฝึกจำลอง" แต่ยังไม่ผ่าน → ชวนให้ทำ (ไม่บังคับ ทำตอนไหนก็ได้)
//   หน้าร้าน (/pos): แถบเตือนเล็กมุมจอ ไม่ขวางการขาย · ซ่อนได้ (กลับมาเมื่อเปิดแอปครั้งใหม่)
//   หลังบ้าน: หน้าต่างชวนสอบ · กด "ทำทีหลัง" เลื่อนได้ครั้งละ 3 ชม. เสมอ (เลยกำหนดแค่ขึ้นสีแดงให้รู้)
//   ผ่านแล้วหายเอง (โหลดผลใหม่หลังส่ง) · ไม่แสดงในหน้าเอกสาร/ลิงก์แชร์/จอลูกค้า/หน้าเข้าสู่ระบบ
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ClipboardCheck, Clock, AlertTriangle, PlayCircle, Timer, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useLearning } from "@/lib/guide/learning";
import { exercisesForTopic, pxKey, type Exercise } from "@/lib/guide/practice/registry";
import type { T3 } from "@/lib/guide/types";

const SNOOZE_KEY = "shd.exam-gate.snooze";
const BANNER_KEY = "shd.exam-gate.banner-hidden";
const HIDDEN = /^\/(doc|share|login|sso|pos\/display)(\/|$)/;

/** แบบสอบภาคปฏิบัติที่ฉันยังต้องผ่าน (จากงานที่เริ่มแล้ว) + วันครบกำหนดที่เร็วสุด */
export function usePendingExams() {
  const lr = useLearning();
  return useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const out = new Map<string, { ex: Exercise; due: string | null; title: string }>();
    for (const r of lr.required) {
      if (!r.require_practice || (r.start_date && r.start_date > today)) continue;
      for (const t of r.topics) {
        const exs = exercisesForTopic(t); if (!exs.length) continue;
        if (exs.some((e) => lr.best[pxKey(e.id)]?.passed)) continue; // บทนี้ผ่านแบบฝึกใดแบบหนึ่งแล้ว
        const ex = exs[0], cur = out.get(ex.id);
        const due = [cur?.due, r.due_date].filter(Boolean).sort()[0] ?? null;
        out.set(ex.id, { ex, due, title: r.title });
      }
    }
    return [...out.values()].sort((a, b) => (a.due ?? "9") .localeCompare(b.due ?? "9"));
  }, [lr.required, lr.best]);
}

export function ExamGate() {
  const { L, locale } = useI18n();
  const tx = (t: T3) => (locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
  const lr = useLearning();
  const pathname = usePathname() ?? "";
  const pending = usePendingExams();
  const [now, setNow] = useState(() => Date.now());
  const [snooze, setSnooze] = useState(0), [bannerHidden, setBannerHidden] = useState(false);
  useEffect(() => {
    try { setSnooze(Number(localStorage.getItem(SNOOZE_KEY)) || 0); setBannerHidden(sessionStorage.getItem(BANNER_KEY) === "1"); } catch { /* โหมดส่วนตัว */ }
    const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t);
  }, []);
  const today = new Date(now).toISOString().slice(0, 10);
  const overdue = pending.some((p) => p.due && p.due < today);
  const later = () => { const t = Date.now() + 3 * 3600_000; setSnooze(t); try { localStorage.setItem(SNOOZE_KEY, String(t)); } catch { /* ไม่เป็นไร */ } };
  const dueTxt = (d: string | null) => {
    if (!d) return L("ไม่มีกำหนดส่ง", "No due date", "无截止日期");
    const days = Math.round((Date.parse(`${d}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / 86400_000);
    return days < 0 ? L(`เลยกำหนด ${-days} วัน`, `${-days} day(s) overdue`, `逾期 ${-days} 天`) : days === 0 ? L("ครบกำหนดวันนี้", "Due today", "今天截止") : L(`เหลือ ${days} วัน`, `${days} day(s) left`, `剩 ${days} 天`);
  };
  if (!lr.loaded || !lr.online || !pending.length || lr.practiceId || HIDDEN.test(pathname)) return null;

  // หน้าร้าน: แถบเตือนเล็ก ไม่ขวางการขาย
  if (/^\/pos(\/|$)/.test(pathname)) {
    if (bannerHidden) return null;
    const first = pending[0];
    return (
      <div className="fixed bottom-3 left-3 z-[60] max-w-[min(420px,calc(100vw-24px))] rounded-2xl border border-[#7950d8]/30 bg-surface/95 backdrop-blur shadow-pop px-3 py-2.5 flex items-center gap-2.5" role="status">
        <span className={`h-8 w-8 rounded-xl grid place-items-center shrink-0 ${overdue ? "bg-danger/12 text-danger" : "bg-[#7950d8]/12 text-[#7950d8]"}`}><ClipboardCheck size={16} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold leading-tight">{L(`มีสอบภาคปฏิบัติ ${pending.length} รายการ`, `${pending.length} hands-on exam(s) to do`, `有 ${pending.length} 项实操考试`)}</p>
          <p className={`text-[11px] truncate ${overdue ? "text-danger" : "text-muted"}`}>{tx(first.ex.title)} · {dueTxt(first.due)} · {L("ว่างเมื่อไรค่อยทำ", "do it when you're free", "有空再做")}</p>
        </div>
        <button onClick={() => lr.openPractice(first.ex.id, true)} className="h-8 px-2.5 rounded-lg bg-[#7950d8] text-white text-[12px] font-semibold inline-flex items-center gap-1 shrink-0"><PlayCircle size={13} />{L("เริ่ม", "Start", "开始")}</button>
        <button onClick={() => { setBannerHidden(true); try { sessionStorage.setItem(BANNER_KEY, "1"); } catch { /* ไม่เป็นไร */ } }} aria-label={L("ซ่อน", "Hide", "隐藏")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2 shrink-0"><X size={15} /></button>
      </div>
    );
  }
  if (snooze > now) return null;
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center p-3" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-[520px] rounded-[24px] bg-bg border border-line shadow-2xl overflow-hidden">
        <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-[#3b3486] to-[#7950d8] text-white">
          <span className="h-11 w-11 rounded-2xl bg-white/15 grid place-items-center"><ClipboardCheck size={22} /></span>
          <p className="mt-3 text-[18px] font-bold leading-snug">{L("มีสอบภาคปฏิบัติที่ต้องทำ", "You have hands-on exams to complete", "你有实操考试待完成")}</p>
          <p className="mt-1 text-[12.5px] text-white/85">{L("ลองทำงานจริงบนหน้าจอจำลอง ไม่มีข้อมูลจริงถูกบันทึก · ทำเองทั้งหมดไม่มีตัวช่วย · ไม่ผ่านต้องเริ่มใหม่ด้วยโจทย์ใหม่",
            "Do the real task on a simulated screen — nothing real is saved · no hints · fail = start again with a new scenario",
            "在模拟界面上实际操作 — 不保存真实数据 · 无提示 · 未通过需用新题重来")}</p>
        </div>
        <div className="p-4 space-y-2 max-h-[50vh] overflow-y-auto">
          {pending.map(({ ex, due, title }) => {
            const late = !!due && due < today;
            const best = lr.best[pxKey(ex.id)];
            return (
              <div key={ex.id} className={`rounded-2xl border p-3 flex items-center gap-3 ${late ? "border-danger/40 bg-danger/[0.04]" : "border-line bg-surface"}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold leading-snug">{tx(ex.title)}</p>
                  <p className="text-[11.5px] text-muted mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span>{title}</span>
                    <span className="inline-flex items-center gap-0.5"><Timer size={11} />~{ex.minutes} {L("นาที", "min", "分钟")}</span>
                    <span>{L(`ผ่าน ${ex.pass_pct}%`, `pass ${ex.pass_pct}%`, `及格 ${ex.pass_pct}%`)}</span>
                    {best ? <span className="text-warn">{L(`ล่าสุด ${Math.round(best.last_pct)}%`, `last ${Math.round(best.last_pct)}%`, `最近 ${Math.round(best.last_pct)}%`)}</span> : null}
                  </p>
                  <p className={`text-[11.5px] mt-0.5 inline-flex items-center gap-1 ${late ? "text-danger font-semibold" : "text-muted"}`}>{late ? <AlertTriangle size={11} /> : <Clock size={11} />}{dueTxt(due)}</p>
                </div>
                <button onClick={() => lr.openPractice(ex.id, true)} className="h-10 px-3.5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"><PlayCircle size={15} />{L("เริ่มสอบ", "Start", "开始")}</button>
              </div>);
          })}
        </div>
        <div className="px-4 pb-4 flex items-center gap-2">
          <p className={`text-[11.5px] flex-1 flex items-center gap-1 ${overdue ? "text-danger" : "text-muted"}`}>{overdue ? <><AlertTriangle size={12} />{L("เลยกำหนดแล้ว — ว่างเมื่อไรรีบทำนะ", "Overdue — please do it when you can", "已逾期 — 有空请尽快完成")}</> : L("ทำตอนไหนก็ได้ ไม่ผ่านกลับมาทำใหม่ได้ · หัวหน้าเห็นผลทุกครั้ง", "Do it any time; retry if you don't pass · your leader sees each result", "随时可做，未过可重来 · 组长可查看每次结果")}</p>
          <button onClick={later} className="h-9 px-3 rounded-xl border border-line text-[12.5px] shrink-0">{L("ทำทีหลัง", "Later", "稍后")}</button>
        </div>
      </div>
    </div>
  );
}
