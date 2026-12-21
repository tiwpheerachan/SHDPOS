"use client";
// กรอบแบบฝึกหัดจำลอง: หัว (โจทย์) · หน้าจอจำลอง · ส่งงาน → ตรวจทีละข้อ (✓/✗ + คำแนะนำ) · คะแนน · ทำใหม่ (สุ่มโจทย์ใหม่) · บันทึกผล
//   ทุกอย่างอยู่ในเบราว์เซอร์ ไม่แตะข้อมูลจริง — บันทึกแค่คะแนนฝึก (guide_attempts kind='practice')
//   โหมดสอบ (exam): ทำเองทั้งหมด ไม่มีปุ่มคู่มือ · จับเวลา · ไม่ผ่าน = เริ่มใหม่ด้วยโจทย์ใหม่ (ทันที หรือกลับมาทีหลัง)
//   บันทึกการกระทำ (พิมพ์/เลือก/กด + เวลา) แบบอัตโนมัติจากหน้าจอจำลอง → หัวหน้าเห็นว่าทำอะไรไปบ้างทีละขั้น
import { useCallback, useEffect, useRef, useState } from "react";
import { X, Dumbbell, Check, XCircle, RotateCcw, Award, Loader2, BookOpen, Timer, ShieldAlert, ClipboardCheck } from "lucide-react";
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
import { OrderSim } from "./order";

/** ผลตรวจ 1 ขั้น · answer = สิ่งที่ผู้ทำตอบ · expect = คำตอบที่ถูก (หัวหน้าเห็นเทียบกัน) */
export type Task = { label: T3; ok: boolean; hint?: T3; answer?: string; expect?: string };
export type SimProps = { seed: number; onFinish: (tasks: Task[]) => void };
/** การกระทำบนหน้าจอจำลอง: s = วินาทีนับจากเริ่ม · k = พิมพ์/เลือก/กด · t = ช่อง/ปุ่ม · v = ค่า */
export type PracticeEvent = { s: number; k: "type" | "pick" | "click"; t: string; v?: string };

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

// ── บันทึกการกระทำอัตโนมัติ (ไม่ต้องแก้แต่ละแบบฝึก) ──
const nameOf = (el: HTMLElement): string => {
  const own = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("title");
  if (own) return own.trim().slice(0, 60);
  const lab = el.closest("label")?.textContent?.trim();
  if (lab) return lab.slice(0, 60);
  // หัวข้อของกล่องที่อยู่ (เช่น "พนักงานขาย", "รับชำระ")
  const head = el.closest(".rounded-2xl")?.querySelector("p")?.textContent?.trim();
  return (head || el.tagName.toLowerCase()).slice(0, 60);
};
function useActionLog(box: React.RefObject<HTMLDivElement>, runKey: number) {
  const events = useRef<PracticeEvent[]>([]), t0 = useRef(Date.now());
  useEffect(() => {
    events.current = []; t0.current = Date.now();
    const el = box.current; if (!el) return;
    const sec = () => Math.round((Date.now() - t0.current) / 100) / 10;
    const push = (e: PracticeEvent) => { if (events.current.length < 250) events.current.push(e); };
    const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    const onInput = (ev: Event) => {
      const t = ev.target as EventTarget | null; if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement)) return;
      if (t.type === "checkbox" || t.type === "radio") return;
      clearTimeout(timers.get(t)); // พิมพ์ต่อเนื่อง = บันทึกค่าสุดท้ายครั้งเดียว
      timers.set(t, setTimeout(() => push({ s: sec(), k: "type", t: nameOf(t), v: t.value.slice(0, 120) }), 900));
    };
    const onChange = (ev: Event) => {
      const t = ev.target as EventTarget | null;
      if (t instanceof HTMLSelectElement) push({ s: sec(), k: "pick", t: nameOf(t), v: t.selectedOptions[0]?.text?.slice(0, 80) ?? t.value });
      else if (t instanceof HTMLInputElement && (t.type === "checkbox" || t.type === "radio")) push({ s: sec(), k: "pick", t: nameOf(t), v: t.checked ? "✓" : "✗" });
    };
    const onClick = (ev: Event) => {
      const b = (ev.target as HTMLElement).closest("button"); if (!b || !el.contains(b)) return;
      const txt = (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (txt) push({ s: sec(), k: "click", t: txt });
    };
    el.addEventListener("input", onInput, true); el.addEventListener("change", onChange, true); el.addEventListener("click", onClick, true);
    return () => { el.removeEventListener("input", onInput, true); el.removeEventListener("change", onChange, true); el.removeEventListener("click", onClick, true); timers.forEach((x) => clearTimeout(x)); };
  }, [box, runKey]);
  return { events, seconds: () => Math.round((Date.now() - t0.current) / 1000) };
}

export function PracticeModal({ exerciseId, onClose, exam = false }: { exerciseId: string; onClose: () => void; exam?: boolean }) {
  const { L } = useI18n();
  const tx = useT();
  const ex = exerciseById(exerciseId)!;
  const lr = useLearning();
  const { start } = useGuide();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [res, setRes] = useState<Task[] | null>(null), [saving, setSaving] = useState(false), [saved, setSaved] = useState<"" | "ok" | "offline">("");
  const [passPct, setPassPct] = useState(ex.pass_pct), [elapsed, setElapsed] = useState(0), [tries, setTries] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const log = useActionLog(box, seed);
  useEffect(() => { if (res) return; const t = setInterval(() => setElapsed(log.seconds()), 1000); return () => clearInterval(t); }, [res, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && !exam && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose, exam]);
  const finish = async (tasks: Task[]) => {
    const seconds = log.seconds();
    setRes(tasks); setSaving(true); setSaved("");
    const score = tasks.filter((t) => t.ok).length;
    try {
      const r = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        action: "practice_submit", exercise_id: ex.id, score, total: tasks.length, mode: exam ? "exam" : "practice", seconds, seed,
        details: tasks.map((t) => ({ label: t.label[0], ok: t.ok, answer: t.answer ?? null, expect: t.expect ?? null, hint: t.hint?.[0] ?? null })),
        events: log.events.current,
      }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.pass_pct) setPassPct(j.pass_pct);
      setSaved(r.ok ? "ok" : "offline"); if (r.ok) void lr.load();
    } catch { setSaved("offline"); } finally { setSaving(false); }
  };
  const restart = () => { setRes(null); setSaved(""); setSeed(Math.floor(Math.random() * 1e9)); setElapsed(0); setTries((n) => n + 1); };
  const pct = res ? Math.round((res.filter((t) => t.ok).length / res.length) * 100) : 0;
  const passed = pct >= passPct;
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const Sim = { sell: SellSim, customer: CustomerSim, price: PriceSim, receive: ReceiveSim, "ai-prompt": AiPromptSim, "ai-dash": AiDashSim, team: TeamSim, order: OrderSim }[ex.kind];
  return (
    <div className="fixed inset-0 z-[96] grid place-items-center p-2 sm:p-5" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/55" onClick={exam ? undefined : onClose} />
      <div className="relative w-full max-w-[1100px] h-[94vh] flex flex-col rounded-[24px] bg-bg border border-line shadow-2xl overflow-hidden">
        <div className={`px-5 py-3.5 text-white flex items-center gap-3 ${exam ? "bg-gradient-to-br from-[#3b3486] to-[#7950d8]" : "bg-gradient-to-br from-[#2FA27B] to-brand"}`}>
          <span className="h-10 w-10 rounded-2xl bg-white/15 grid place-items-center shrink-0">{exam ? <ClipboardCheck size={19} /> : <Dumbbell size={19} />}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] text-white/80">{exam
              ? L(`สอบภาคปฏิบัติ · ทำเองทั้งหมด ไม่มีตัวช่วย · เกณฑ์ผ่าน ${passPct}% · ครั้งที่ ${tries}`, `Hands-on exam · on your own, no hints · pass ${passPct}% · attempt ${tries}`, `实操考试 · 独立完成，无提示 · 及格 ${passPct}% · 第 ${tries} 次`)
              : L("แบบฝึกหัดจำลอง — ไม่บันทึกข้อมูลจริง ลองผิดได้เต็มที่", "Simulation — nothing real is saved, mistakes are fine", "模拟练习 — 不保存真实数据，可放心尝试")}</p>
            <p className="text-[16px] font-bold leading-snug">{tx(ex.title)}</p>
          </div>
          {!res ? <span className="text-[12px] bg-white/15 rounded-full px-2.5 py-1 inline-flex items-center gap-1 tnum"><Timer size={12} />{mmss(elapsed)}<span className="text-white/60">/ ~{ex.minutes}:00</span></span> : null}
          {lr.best[`px:${ex.id}`] ? <span className="text-[12px] bg-white/15 rounded-full px-2.5 py-1">{L("ดีสุด", "Best", "最佳")} {Math.round(lr.best[`px:${ex.id}`].pct)}%</span> : null}
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15" aria-label="close"><X size={18} /></button>
        </div>
        {exam && !res ? (
          <div className="px-5 py-2 bg-[#f3efff] text-[#3b3486] text-[12px] flex items-center gap-2 border-b border-line">
            <ShieldAlert size={14} className="shrink-0" />
            {L("อ่านโจทย์แล้วทำเหมือนอยู่หน้าร้านจริง — ระบบบันทึกทุกขั้นที่คุณทำให้หัวหน้าดู · เป็นหน้าจอจำลอง ไม่มีข้อมูลจริงถูกบันทึก",
              "Read the brief and work as if at the real counter — every action is recorded for your leader · simulated, nothing real is saved",
              "阅读题目，像在真实柜台一样操作 — 每一步都会记录给组长 · 模拟环境，不保存真实数据")}
          </div>
        ) : null}
        <div ref={box} className="flex-1 overflow-y-auto p-4 sm:p-5">
          {!res ? <Sim key={seed} seed={seed} onFinish={(t) => void finish(t)} /> : (
            <div className="max-w-[720px] mx-auto">
              <div className={`rounded-2xl p-5 text-center ${passed ? "bg-ok/10" : "bg-warn/10"}`}>
                {passed ? <Award size={34} className="mx-auto text-ok" /> : <RotateCcw size={30} className="mx-auto text-warn" />}
                <p className="mt-2 text-[44px] font-black leading-none tnum">{pct}%</p>
                <p className="mt-1 text-[13px]">{L(`ทำถูก ${res.filter((t) => t.ok).length} จาก ${res.length} ขั้น`, `${res.filter((t) => t.ok).length} of ${res.length} steps correct`, `正确 ${res.filter((t) => t.ok).length}/${res.length} 步`)} · {L(`เกณฑ์ผ่าน ${passPct}%`, `pass mark ${passPct}%`, `及格线 ${passPct}%`)} · {L(`ใช้เวลา ${mmss(elapsed)}`, `time ${mmss(elapsed)}`, `用时 ${mmss(elapsed)}`)}</p>
                <p className={`mt-2 text-[14px] font-semibold ${passed ? "text-ok" : "text-warn"}`}>{passed
                  ? L("ผ่าน! พร้อมทำงานจริงแล้ว 🎉", "Passed — ready for the real thing 🎉", "通过！可以实际操作了 🎉")
                  : exam ? L("ยังไม่ผ่าน — เริ่มใหม่ด้วยโจทย์ใหม่ได้เลย หรือกลับมาทำทีหลังก็ได้", "Not passed — try a new scenario now or come back later", "未通过 — 可立即换新题重来，或稍后再做")
                    : L("ยังไม่ผ่าน — ดูข้อที่พลาด แล้วลองโจทย์ใหม่", "Not yet — check the misses and try a new scenario", "未通过 — 查看错误后换新题再试")}</p>
                <p className="mt-1 text-[11px] text-muted">{saving ? <Loader2 size={11} className="inline animate-spin" /> : saved === "ok" ? L("บันทึกผลแล้ว — หัวหน้าดูรายละเอียดได้", "Result saved — your leader can review it", "已保存 — 组长可查看") : saved === "offline" ? L("ไม่ได้บันทึกผล (ยังไม่ได้เข้าสู่ระบบ)", "Not saved (not signed in)", "未保存（未登录）") : ""}</p>
              </div>
              <p className="mt-5 mb-2 text-[12.5px] font-semibold text-muted">{L("ตรวจทีละขั้น", "Step-by-step check", "逐步检查")}</p>
              <div className="space-y-2">{res.map((t, i) => (
                <div key={i} className={`rounded-xl border px-3.5 py-2.5 ${t.ok ? "border-ok/30" : "border-danger/30 bg-danger/[0.03]"}`}>
                  <p className="text-[13px] font-medium flex gap-2">{t.ok ? <Check size={16} className="text-ok shrink-0 mt-0.5" /> : <XCircle size={16} className="text-danger shrink-0 mt-0.5" />}<span>{tx(t.label)}</span></p>
                  {!t.ok && t.answer != null ? <p className="mt-1 ml-6 text-[12px]"><span className="text-muted">{L("คุณตอบ:", "You:", "你的答案：")}</span> <b>{t.answer || "—"}</b></p> : null}
                  {!t.ok && t.hint ? <p className="mt-1 ml-6 text-[12px] text-muted">💡 {tx(t.hint)}</p> : null}
                </div>))}</div>
            </div>)}
        </div>
        <div className="px-5 py-3 border-t border-line bg-surface flex flex-wrap items-center gap-2">
          {!exam ? <button onClick={() => { onClose(); start(ex.topics[0], 0); }} className="h-10 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><BookOpen size={14} />{L("ดูคู่มือบทนี้", "Open the guide", "查看本章指南")}</button> : null}
          <span className="flex-1" />
          {res && (!exam || !passed) ? <button onClick={restart} className={`h-10 px-4 rounded-xl text-[13px] inline-flex items-center gap-1.5 ${exam ? "bg-brand text-white font-semibold" : "border border-line"}`}><RotateCcw size={14} />{exam ? L("เริ่มใหม่ (โจทย์ใหม่)", "Start again (new scenario)", "重新开始（新题目）") : L("ลองโจทย์ใหม่", "New scenario", "换新题目")}</button> : null}
          <button onClick={onClose} className={`h-10 px-4 rounded-xl text-[13px] font-semibold ${exam && (!res || !passed) ? "border border-line" : "bg-brand text-white"}`}>{res ? (exam && !passed ? L("ไว้ทำทีหลัง", "Later", "稍后再做") : L("เสร็จสิ้น", "Done", "完成")) : exam ? L("ออก (ยังไม่นับผล)", "Leave (not counted)", "退出（不计成绩）") : L("ปิด", "Close", "关闭")}</button>
        </div>
      </div>
    </div>
  );
}

/** สุ่มแบบกำหนดเมล็ด (โจทย์เดิมเมื่อ seed เดิม) */
export function rng(seed: number) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];
