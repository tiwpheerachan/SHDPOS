"use client";
// =====================================================================
// บังคับสอบภาคปฏิบัติ — มีงานที่หัวหน้ากำหนด "ต้องผ่านแบบฝึกจำลอง" แต่ยังไม่ผ่าน → เด้งหน้าต่างให้ทำ
//   ก่อนครบกำหนด: เลื่อนได้ครั้งละ 3 ชม. · เลยกำหนดแล้ว: ปิดไม่ได้ ต้องเริ่มสอบ (ปิดหน้าสอบกลางคัน = เด้งกลับมาใหม่)
//   ผ่านแล้วหายเอง (โหลดผลใหม่หลังส่ง) · ไม่แสดงในหน้าเอกสาร/ลิงก์แชร์/จอลูกค้า/หน้าเข้าสู่ระบบ
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ClipboardCheck, Clock, AlertTriangle, PlayCircle, Timer } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useLearning } from "@/lib/guide/learning";
import { exercisesForTopic, pxKey, type Exercise } from "@/lib/guide/practice/registry";
import type { T3 } from "@/lib/guide/types";

const SNOOZE_KEY = "shd.exam-gate.snooze";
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
  const [snooze, setSnooze] = useState(0);
  useEffect(() => { try { setSnooze(Number(localStorage.getItem(SNOOZE_KEY)) || 0); } catch { /* โหมดส่วนตัว */ } const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const today = new Date(now).toISOString().slice(0, 10);
  const overdue = pending.some((p) => p.due && p.due < today);
  if (!lr.loaded || !lr.online || !pending.length || lr.practiceId || HIDDEN.test(pathname)) return null;
  if (!overdue && snooze > now) return null;
  const later = () => { const t = Date.now() + 3 * 3600_000; setSnooze(t); try { localStorage.setItem(SNOOZE_KEY, String(t)); } catch { /* ไม่เป็นไร */ } };
  const dueTxt = (d: string | null) => {
    if (!d) return L("ไม่มีกำหนดส่ง", "No due date", "无截止日期");
    const days = Math.round((Date.parse(`${d}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / 86400_000);
    return days < 0 ? L(`เลยกำหนด ${-days} วัน`, `${-days} day(s) overdue`, `逾期 ${-days} 天`) : days === 0 ? L("ครบกำหนดวันนี้", "Due today", "今天截止") : L(`เหลือ ${days} วัน`, `${days} day(s) left`, `剩 ${days} 天`);
  };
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
          {overdue
            ? <p className="text-[11.5px] text-danger flex items-center gap-1"><AlertTriangle size={12} />{L("เลยกำหนดแล้ว — ต้องสอบให้ผ่านก่อนจึงจะปิดหน้าต่างนี้ได้", "Overdue — pass the exam to dismiss this", "已逾期 — 通过考试后才能关闭")}</p>
            : <><p className="text-[11.5px] text-muted flex-1">{L("หัวหน้าเห็นผลและสิ่งที่คุณทำทุกขั้น", "Your leader sees your result and every step", "组长可查看你的成绩与每一步")}</p>
              <button onClick={later} className="h-9 px-3 rounded-xl border border-line text-[12.5px]">{L("ทำทีหลัง (3 ชม.)", "Later (3 h)", "稍后（3 小时）")}</button></>}
        </div>
      </div>
    </div>
  );
}
