"use client";
// กรอบแบบฝึกหัดจำลอง: หัว (โจทย์) · หน้าจอจำลอง · ส่งงาน → ตรวจทีละข้อ (✓/✗ + คำแนะนำ) · คะแนน · ทำใหม่ (สุ่มโจทย์ใหม่) · บันทึกผล
//   ทุกอย่างอยู่ในเบราว์เซอร์ ไม่แตะข้อมูลจริง — บันทึกแค่คะแนนฝึก (guide_attempts kind='practice')
import { useCallback, useEffect, useState } from "react";
import { X, Dumbbell, Check, XCircle, RotateCcw, Award, Loader2, BookOpen } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { exerciseById } from "@/lib/guide/practice/registry";
import { useLearning } from "@/lib/guide/learning";
import { useGuide } from "@/lib/guide/store";
import type { T3 } from "@/lib/guide/types";
import { SellSim } from "./sell";
import { CustomerSim } from "./customer";
import { PriceSim } from "./price";
import { ReceiveSim } from "./receive";
import { AiPromptSim } from "./ai-prompt";
import { AiDashSim } from "./ai-dash";
import { TeamSim } from "./team";

export type Task = { label: T3; ok: boolean; hint?: T3 };
export type SimProps = { seed: number; onFinish: (tasks: Task[]) => void };

export function useT() {
  const { locale } = useI18n();
  return useCallback((t: T3 | undefined | null) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}
/** การ์ดโจทย์ (ใช้ร่วมทุกแบบฝึก) */
export function Brief({ title, lines }: { title: T3; lines: T3[] }) {
  const tx = useT();
  return (
    <div className="rounded-2xl border border-brand/30 bg-brand/[0.05] p-3.5">
      <p className="text-[12.5px] font-semibold text-brand">📋 {tx(title)}</p>
      <ul className="mt-1.5 space-y-1 text-[13px] leading-relaxed">{lines.map((l, i) => <li key={i}>• {tx(l)}</li>)}</ul>
    </div>);
}

export function PracticeModal({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  const { L } = useI18n();
  const tx = useT();
  const ex = exerciseById(exerciseId)!;
  const lr = useLearning();
  const { start } = useGuide();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [res, setRes] = useState<Task[] | null>(null), [saving, setSaving] = useState(false), [saved, setSaved] = useState<"" | "ok" | "offline">("");
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const finish = async (tasks: Task[]) => {
    setRes(tasks); setSaving(true); setSaved("");
    const score = tasks.filter((t) => t.ok).length;
    try {
      const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "practice_submit", exercise_id: ex.id, score, total: tasks.length, details: tasks.map((t) => ({ label: t.label[0], ok: t.ok })) }) });
      setSaved(r.ok ? "ok" : "offline"); if (r.ok) void lr.load();
    } catch { setSaved("offline"); } finally { setSaving(false); }
  };
  const pct = res ? Math.round((res.filter((t) => t.ok).length / res.length) * 100) : 0;
  const passed = pct >= ex.pass_pct;
  const Sim = { sell: SellSim, customer: CustomerSim, price: PriceSim, receive: ReceiveSim, "ai-prompt": AiPromptSim, "ai-dash": AiDashSim, team: TeamSim }[ex.kind];
  return (
    <div className="fixed inset-0 z-[96] grid place-items-center p-2 sm:p-5" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} />
      <div className="relative w-full max-w-[1100px] h-[94vh] flex flex-col rounded-[24px] bg-bg border border-line shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-br from-[#2FA27B] to-brand text-white flex items-center gap-3">
          <span className="h-10 w-10 rounded-2xl bg-white/15 grid place-items-center shrink-0"><Dumbbell size={19} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] text-white/80">{L("แบบฝึกหัดจำลอง — ไม่บันทึกข้อมูลจริง ลองผิดได้เต็มที่", "Simulation — nothing real is saved, mistakes are fine", "模拟练习 — 不保存真实数据，可放心尝试")}</p>
            <p className="text-[16px] font-bold leading-snug">{tx(ex.title)}</p>
          </div>
          {lr.best[`px:${ex.id}`] ? <span className="text-[12px] bg-white/15 rounded-full px-2.5 py-1">{L("ดีสุด", "Best", "最佳")} {Math.round(lr.best[`px:${ex.id}`].pct)}%</span> : null}
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15" aria-label="close"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {!res ? <Sim key={seed} seed={seed} onFinish={(t) => void finish(t)} /> : (
            <div className="max-w-[720px] mx-auto">
              <div className={`rounded-2xl p-5 text-center ${passed ? "bg-ok/10" : "bg-warn/10"}`}>
                {passed ? <Award size={34} className="mx-auto text-ok" /> : <RotateCcw size={30} className="mx-auto text-warn" />}
                <p className="mt-2 text-[44px] font-black leading-none tnum">{pct}%</p>
                <p className="mt-1 text-[13px]">{L(`ทำถูก ${res.filter((t) => t.ok).length} จาก ${res.length} ขั้น`, `${res.filter((t) => t.ok).length} of ${res.length} steps correct`, `正确 ${res.filter((t) => t.ok).length}/${res.length} 步`)} · {L(`เกณฑ์ผ่าน ${ex.pass_pct}%`, `pass mark ${ex.pass_pct}%`, `及格 ${ex.pass_pct}%`)}</p>
                <p className={`mt-2 text-[14px] font-semibold ${passed ? "text-ok" : "text-warn"}`}>{passed ? L("ผ่าน! พร้อมทำงานจริงแล้ว 🎉", "Passed — ready for the real thing 🎉", "通过！可以实际操作了 🎉") : L("ยังไม่ผ่าน — ดูข้อที่พลาด แล้วลองโจทย์ใหม่", "Not yet — check the misses and try a new scenario", "未通过 — 查看错误后换新题再试")}</p>
                <p className="mt-1 text-[11px] text-muted">{saving ? <Loader2 size={11} className="inline animate-spin" /> : saved === "ok" ? L("บันทึกคะแนนฝึกแล้ว", "Practice score saved", "已保存练习成绩") : saved === "offline" ? L("ไม่ได้บันทึกคะแนน (ยังไม่ได้เข้าสู่ระบบ)", "Score not saved (not signed in)", "未保存（未登录）") : ""}</p>
              </div>
              <p className="mt-5 mb-2 text-[12.5px] font-semibold text-muted">{L("ตรวจทีละขั้น", "Step-by-step check", "逐步检查")}</p>
              <div className="space-y-2">{res.map((t, i) => (
                <div key={i} className={`rounded-xl border px-3.5 py-2.5 ${t.ok ? "border-ok/30" : "border-danger/30 bg-danger/[0.03]"}`}>
                  <p className="text-[13px] font-medium flex gap-2">{t.ok ? <Check size={16} className="text-ok shrink-0 mt-0.5" /> : <XCircle size={16} className="text-danger shrink-0 mt-0.5" />}<span>{tx(t.label)}</span></p>
                  {!t.ok && t.hint ? <p className="mt-1 ml-6 text-[12px] text-muted">💡 {tx(t.hint)}</p> : null}
                </div>))}</div>
            </div>)}
        </div>
        <div className="px-5 py-3 border-t border-line bg-surface flex flex-wrap items-center gap-2">
          <button onClick={() => { onClose(); start(ex.topics[0], 0); }} className="h-10 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><BookOpen size={14} />{L("ดูคู่มือบทนี้", "Open the guide", "查看本章指南")}</button>
          <span className="flex-1" />
          {res ? <button onClick={() => { setRes(null); setSaved(""); setSeed(Math.floor(Math.random() * 1e9)); }} className="h-10 px-4 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5"><RotateCcw size={14} />{L("ลองโจทย์ใหม่", "New scenario", "换新题")}</button> : null}
          <button onClick={onClose} className="h-10 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold">{res ? L("เสร็จสิ้น", "Done", "完成") : L("ปิด", "Close", "关闭")}</button>
        </div>
      </div>
    </div>
  );
}

/** สุ่มแบบกำหนดเมล็ด (โจทย์เดิมเมื่อ seed เดิม) */
export function rng(seed: number) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];
