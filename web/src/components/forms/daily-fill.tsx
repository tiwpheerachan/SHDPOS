"use client";
// กรอก Daily Sales Report บนใบได้เลย (0186) — ช่องที่พนักงานกรอกพิมพ์ได้ ช่องอื่นคิดให้ทันที · ข้อที่ต้องถ่ายรูปหรือเลือกหลายข้ออยู่ใต้ใบ
import { useMemo } from "react";
import { useL } from "@/lib/i18n/provider";
import { COUNT_SLOTS, LIST_SLOTS, type DailyReport } from "@/lib/daily-report";
import { fmtCell, type Cell } from "@/lib/daily-sheet";
import { fillDaily } from "@/lib/daily-fill";
import { asks, missing, visible, wantsPhoto, type Answer, type Answers, type FormField } from "@/lib/forms";
import { DailySheet } from "./daily-sheet-view";
import { answerText } from "./form-text";

export const fieldOf = (fields: FormField[], k: string | undefined) => (k ? fields.find((f) => (k[0] === "c" ? f.cell === k.slice(2) : k[0] === "s" ? f.slot === k.slice(2) : f.id === k.slice(2))) : undefined);
const SIMPLE = ["number", "text", "list", "choice", "check", "score", "date", "time"];
/** ข้อที่กรอกบนใบไม่ได้หรือไม่ครบ (ต้องมีรูป เลือกหลายข้อ เลือกพนักงาน) */
export const belowSheet = (f: FormField) => asks(f) && (!SIMPLE.includes(f.type) || wantsPhoto(f) || !!f.photo_on_fail || !!f.other);
const EDIT = "#eaf2ff", LACK = "#ffe3e3", GIVEN = "#f1f1f3";

export function DailyFill({ fields, answers, base, onAnswer, showMissing }: { fields: FormField[]; answers: Answers; base: DailyReport; onAnswer: (id: string, a: Answer) => void; showMissing?: boolean }) {
  const L = useL(), r = useMemo(() => fillDaily(base, fields, answers, (f, a) => answerText(f, a, L), true), [base, fields, answers, L]);
  const put = (x: Cell) => {
    const f = fieldOf(fields, x.k); if (!x.k || (f && belowSheet(f))) return null;
    if (!f || !asks(f)) return { bg: GIVEN, node: <div className="px-1.5 py-0.5">{fmtCell(x)}</div> };
    const a = answers[f.id] ?? {}, v = String(a.v ?? ""), set = (s: string) => onAnswer(f.id, { ...a, v: s }), id = x.i ? undefined : `q-${f.id}`, name = f.label + (x.i === undefined ? "" : ` ${x.i + 1}`), al = x.al === "c" ? "text-center" : x.al === "r" ? "text-right" : "", bg = showMissing && missing(f, answers) ? LACK : EDIT;
    const cls = `block w-full h-full min-h-[24px] bg-transparent px-1.5 py-0.5 outline-none focus:bg-white focus:shadow-[inset_0_0_0_2px_#2f6fed] ${al}`, style = { font: "inherit", color: "inherit" } as const;
    if (x.i !== undefined && LIST_SLOTS.includes(f.slot!)) {
      const rows = v.split("\n"), i = x.i, line = (s: string) => { const n = [...rows]; while (n.length <= i) n.push(""); n[i] = s.replace(/\n/g, " "); while (n.length > 1 && !n[n.length - 1]) n.pop(); set(n.join("\n")); };
      return { bg: i ? EDIT : bg, node: <div id={id} className="flex items-center h-full"><span className="shrink-0 whitespace-nowrap pl-1.5 tnum text-[11px] text-[#777]">{i + 1}.</span><input data-line={`${f.id}-${i}`} aria-label={name} value={rows[i] ?? ""} maxLength={300} onChange={(e) => line(e.target.value)}
        onPaste={(e) => { const t = e.clipboardData.getData("text").split(/\r?\n/).filter((y) => y.trim()); if (t.length > 1) { e.preventDefault(); const n = [...rows]; while (n.length < i) n.push(""); set([...n.slice(0, i), ...t, ...n.slice(i + 1)].slice(0, 20).join("\n")); } }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); (document.querySelector(`[data-line="${f.id}-${i + 1}"]`) as HTMLElement | null)?.focus(); } }} className={cls} style={style} /></div> };
    }
    const opts = f.type === "check" ? [["pass", L("ผ่าน", "Pass", "合格")], ["fail", L("ไม่ผ่าน", "Fail", "不合格")], ["na", L("ไม่เกี่ยว", "N/A", "不适用")]] : f.type === "score" ? Array.from({ length: f.max ?? 5 }, (_, i) => [String(i + 1), String(i + 1)]) : f.type === "choice" ? (f.options ?? []).map((o) => [o, o]) : null;
    return { bg, node: <div id={id} className="h-full">{
      opts ? <select aria-label={name} value={v} onChange={(e) => onAnswer(f.id, { ...a, v: f.type === "score" ? Number(e.target.value) || "" : e.target.value })} className={cls} style={style}><option value="">{L("เลือก", "Choose", "请选择")}</option>{opts.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        : f.type === "number" ? <input aria-label={name} inputMode={f.slot && COUNT_SLOTS.includes(f.slot) ? "numeric" : "decimal"} value={v} placeholder={f.pct ? "%" : f.unit} onChange={(e) => set(e.target.value.replace(f.slot && COUNT_SLOTS.includes(f.slot) ? /\D/g : /[^\d.-]/g, ""))} className={cls} style={style} />
          : f.type === "date" || f.type === "time" ? <input type={f.type} aria-label={name} value={v} onChange={(e) => set(e.target.value)} className={cls} style={style} />
            : <textarea aria-label={name} rows={1} maxLength={2000} value={v} placeholder={f.help} onChange={(e) => set(e.target.value)} ref={(e) => { if (e) { e.style.height = "auto"; e.style.height = `${Math.max(e.scrollHeight, (e.parentElement?.clientHeight ?? 0) - 1)}px`; } }} className={`${cls} resize-none overflow-hidden`} style={style} />}</div> };
  };
  const mine = fields.filter((f) => asks(f) && visible(f, answers) && !belowSheet(f)).length;
  return (
    <div className="space-y-2.5" data-guide="sheet-fill">
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px]"><span className="inline-flex items-center gap-2"><i aria-hidden className="w-4 h-4 rounded-[4px] border border-line" style={{ background: EDIT }} />{L(`ช่องที่คุณกรอก ${mine} ช่อง`, `${mine} cells for you to fill in`, `您需填写 ${mine} 格`)}</span><span className="inline-flex items-center gap-2 text-muted"><i aria-hidden className="w-4 h-4 rounded-[4px] border border-line" style={{ background: GIVEN }} />{L("ช่องที่มีค่าให้แล้ว", "Already worked out for you", "已自动填好")}</span></p>
      <div className="overflow-x-auto rounded-xl border border-line bg-white p-2 sm:p-3"><DailySheet r={r} edit put={put} /></div>
    </div>
  );
}
