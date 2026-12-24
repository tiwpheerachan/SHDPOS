"use client";
// ตัวแบบฟอร์ม — ใช้ทั้งตอนกรอก ตอนดูผล และตัวอย่างในหน้าสร้างแม่แบบ (ข้อเดียวกัน หน้าตาเดียวกัน)
import { useRef, useState } from "react";
import { AlertTriangle, Camera, Check, Loader2, MessageSquarePlus, Minus, X } from "lucide-react";
import { Lightbox } from "@/components/ui/lightbox";
import { useL } from "@/lib/i18n/provider";
import { missing, visible, type Answer, type Answers, type FormField, type FormFile } from "@/lib/forms";
import { metricText } from "./form-text";
import { autoText } from "./daily-text";

export function FormBody({ fields, answers, auto = {}, files = [], onAnswer, onUpload, onRemove, readOnly, failed = [], showMissing, busyField }: {
  fields: FormField[]; answers: Answers; auto?: Record<string, number | null>; files?: FormFile[]; onAnswer?: (id: string, a: Answer) => void; onUpload?: (id: string, f: File[]) => void; onRemove?: (f: FormFile) => void;
  readOnly?: boolean; failed?: string[]; showMissing?: boolean; busyField?: string | null;
}) {
  const L = useL(), [box, setBox] = useState<{ list: FormFile[]; i: number } | null>(null);
  let n = 0;
  return (
    <div className="space-y-2.5">
      {fields.map((f, i) => {
        if (!visible(f, answers)) return null;
        if (f.type === "section") return <h3 key={f.id} className="pt-4 first:pt-0 text-[15px] font-semibold">{f.label}{f.help ? <span className="block text-[12.5px] font-normal text-muted">{f.help}</span> : null}</h3>;
        if (f.type === "auto") {
          if (fields[i - 1]?.type === "auto") return null; // ข้อที่ระบบเติมติดกัน รวมเป็นกล่องเดียว
          const run: FormField[] = []; for (let k = i; fields[k]?.type === "auto"; k++) run.push(fields[k]);
          return <dl key={f.id} className={`grid ${run.length > 1 ? "grid-cols-2" : ""} gap-x-5 gap-y-2 rounded-2xl bg-surface2/60 px-3.5 py-3`}>{run.map((x) => <div key={x.id} className="min-w-0"><dt className="text-[12px] text-muted">{x.label || metricText(x.metric!, L)}</dt><dd className="tnum text-[15px] font-semibold">{auto[x.id] == null ? <span className="text-[12px] font-normal text-muted">{L("ยังไม่มีข้อมูล", "No data yet", "暂无数据")}</span> : autoText(x.metric, auto[x.id]!)}</dd></div>)}</dl>;
        }
        n++;
        return <Question key={f.id} n={n} f={f} a={answers[f.id] ?? {}} files={files.filter((x) => (answers[f.id]?.files ?? []).includes(x.id))} set={(p) => onAnswer?.(f.id, { ...(answers[f.id] ?? {}), ...p })} onUpload={onUpload ? (l) => onUpload(f.id, l) : undefined} onRemove={onRemove} onOpen={(list, i) => setBox({ list, i })}
          readOnly={!!readOnly} bad={failed.includes(f.id)} lack={showMissing ? missing(f, answers) : null} busy={busyField === f.id} />;
      })}
      {box ? <Lightbox items={box.list.map((x) => ({ url: x.url, name: x.name ?? L("รูปหลักฐาน", "Evidence photo", "凭证照片"), type: "image/jpeg" }))} index={box.i} onClose={() => setBox(null)} /> : null}
    </div>
  );
}

function Question({ n, f, a, files, set, onUpload, onRemove, onOpen, readOnly, bad, lack, busy }: { n: number; f: FormField; a: Answer; files: FormFile[]; set: (p: Partial<Answer>) => void; onUpload?: (f: File[]) => void; onRemove?: (f: FormFile) => void; onOpen: (l: FormFile[], i: number) => void; readOnly: boolean; bad: boolean; lack: "answer" | "photo" | null; busy: boolean }) {
  const L = useL(), pick = useRef<HTMLInputElement>(null), [more, setMore] = useState(false);
  const failNow = a.v === "fail", wantsPhoto = f.type === "photo" || (!!f.photo_on_fail && failNow), note = f.type !== "text" && f.type !== "list" && (failNow || more || !!a.note);
  const opt = (on: boolean, tone = "border-brand bg-brand text-brandInk") => `h-11 rounded-xl border text-[13.5px] font-medium transition-colors disabled:cursor-default ${on ? tone : "border-line bg-surface text-ink enabled:hover:bg-surface2"} ${readOnly && !on ? "opacity-40" : ""}`;
  const val = <span className="text-[14px] whitespace-pre-wrap break-words">{a.v === undefined || a.v === null || a.v === "" ? <span className="text-muted">{L("ไม่ได้ตอบ", "No answer", "未回答")}</span> : typeof a.v === "number" ? `${a.v.toLocaleString("th-TH")} ${f.unit ?? ""}` : a.v}</span>;
  return (
    <div id={`q-${f.id}`} className={`rounded-2xl border bg-surface px-3.5 py-3 space-y-2.5 ${lack ? "border-danger/50" : bad ? "border-danger/30 bg-danger/5" : "border-line"}`}>
      <div className="flex items-start gap-2">
        <span className="tnum text-[12.5px] text-muted pt-0.5 w-5 shrink-0">{n}.</span>
        <div className="min-w-0 flex-1"><p className="text-[14px] font-medium leading-snug">{f.label}{f.required && !readOnly ? <span className="text-danger" aria-label={L("ต้องตอบ", "Required", "必答")}> *</span> : null}</p>
          {f.help ? <p className="text-[12px] text-muted mt-0.5">{f.help}</p> : null}
          {f.critical ? <p className="text-[11.5px] text-warn mt-0.5">{L("ข้อสำคัญ ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม", "Critical: failing this fails the whole form", "关键项：不合格则整表不合格")}</p> : null}</div>
      </div>
      {f.type === "check" ? (
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={f.label}>
          {([["pass", L("ผ่าน", "Pass", "合格"), "border-ok bg-ok text-white", <Check key="i" size={15} />], ["fail", L("ไม่ผ่าน", "Fail", "不合格"), "border-danger bg-danger text-white", <X key="i" size={15} />], ["na", L("ไม่เกี่ยว", "N/A", "不适用"), "border-muted bg-surface2 text-ink", <Minus key="i" size={15} />]] as const).map(([k, t, tone, icon]) => <button key={k} type="button" role="radio" aria-checked={a.v === k} disabled={readOnly} onClick={() => set({ v: k })} className={`${opt(a.v === k, tone)} inline-flex items-center justify-center gap-1.5`}>{icon}{t}</button>)}
        </div>
      ) : f.type === "score" ? (
        <div className="flex gap-1.5" role="radiogroup" aria-label={f.label}>{Array.from({ length: f.max ?? 5 }, (_, i) => i + 1).map((v) => <button key={v} type="button" role="radio" aria-checked={a.v === v} disabled={readOnly} onClick={() => set({ v })} className={`${opt(a.v === v)} flex-1 min-w-0 tnum`}>{v}</button>)}</div>
      ) : f.type === "choice" ? (readOnly ? val : <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={f.label}>{(f.options ?? []).filter(Boolean).map((o) => <button key={o} type="button" role="radio" aria-checked={a.v === o} onClick={() => set({ v: o })} className={`${opt(a.v === o)} px-3.5`}>{o}</button>)}</div>)
        : f.type === "number" ? (readOnly ? val : <label className="flex items-center gap-2"><input aria-label={f.label} inputMode="decimal" value={a.v ?? ""} onChange={(e) => { const s = e.target.value.replace(/[^\d.-]/g, ""); set({ v: s }); }} className="input h-11 w-40 text-[15px] tnum" />{f.unit ? <span className="text-[13px] text-muted">{f.unit}</span> : null}</label>)
          : f.type === "list" ? (readOnly ? (a.v ? <ol className="list-decimal pl-5 text-[14px] space-y-0.5">{String(a.v).split("\n").map((x, i) => <li key={i}>{x}</li>)}</ol> : val) : <Lines label={f.label} value={String(a.v ?? "")} set={(v) => set({ v })} />)
          : f.type === "text" ? (readOnly ? val : <textarea aria-label={f.label} rows={2} maxLength={2000} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className="input w-full !h-auto min-h-[64px] py-2 text-[14px] resize-y" />) : null}
      {note ? (readOnly ? (a.note ? <p className="text-[13px] whitespace-pre-wrap break-words"><span className="text-muted">{L("หมายเหตุ", "Note", "备注")}: </span>{a.note}</p> : null) : <input aria-label={L("หมายเหตุ", "Note", "备注")} value={a.note ?? ""} maxLength={500} onChange={(e) => set({ note: e.target.value })} placeholder={failNow ? L("เกิดอะไรขึ้น แก้อย่างไร", "What happened? What was done?", "出了什么问题？如何处理？") : L("หมายเหตุ", "Note", "备注")} className="input h-10 w-full text-[13.5px]" />) : null}
      {files.length || busy ? <div className="flex flex-wrap gap-2">{files.map((x, i) => (
        <span key={x.id} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <button type="button" onClick={() => onOpen(files, i)} className="block w-[72px] h-[72px] rounded-xl overflow-hidden border border-line bg-surface2">{x.url ? <img src={x.url} alt={x.name ?? ""} className="w-full h-full object-cover" /> : <Camera size={18} className="m-auto text-muted" />}</button>
          {!readOnly && x.mine && onRemove ? <button type="button" aria-label={L("ลบรูป", "Remove photo", "删除照片")} onClick={() => onRemove(x)} className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-ink text-surface grid place-items-center"><X size={12} /></button> : null}
        </span>))}{busy ? <span className="w-[72px] h-[72px] rounded-xl border border-dashed border-line grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></span> : null}</div> : null}
      {readOnly && f.type === "photo" && !files.length ? <p className="text-[13px] text-muted">{L("ไม่มีรูป", "No photo", "无照片")}</p> : null}
      {!readOnly ? (
        <div className="flex flex-wrap gap-3 text-[12.5px]">
          {onUpload ? <button type="button" disabled={busy} onClick={() => pick.current?.click()} className={`inline-flex items-center gap-1.5 ${wantsPhoto ? "h-10 px-3.5 rounded-xl border border-brand/40 text-brand font-medium" : "text-muted hover:text-ink"}`}><Camera size={14} />{wantsPhoto && !files.length ? L("ถ่ายหรือเลือกรูป (จำเป็น)", "Take or choose a photo (required)", "拍照或选择照片（必填）") : L("เพิ่มรูป", "Add photo", "添加照片")}</button> : wantsPhoto ? <span className="text-muted">{L("พนักงานแนบรูปตรงนี้", "Staff attach photos here", "员工在此附照片")}</span> : null}
          {!note && f.type !== "text" && f.type !== "list" && f.type !== "photo" ? <button type="button" onClick={() => setMore(true)} className="inline-flex items-center gap-1.5 text-muted hover:text-ink"><MessageSquarePlus size={14} />{L("หมายเหตุ", "Note", "备注")}</button> : null}
          <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; if (l.length) onUpload?.(l); }} />
        </div>
      ) : null}
      {lack ? <p className="text-[12px] text-danger inline-flex items-center gap-1"><AlertTriangle size={13} />{lack === "photo" ? L("ต้องแนบรูป", "Photo required", "需附照片") : L("ยังไม่ได้ตอบข้อนี้", "Not answered yet", "尚未回答")}</p> : null}
    </div>
  );
}

/** รายการทีละบรรทัด — Enter เพิ่มบรรทัด · วางหลายบรรทัดได้ · เก็บเป็นข้อความคั่นด้วยขึ้นบรรทัดใหม่ */
function Lines({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  const L = useL(), box = useRef<HTMLDivElement>(null), rows = value.split("\n"), put = (a: string[]) => set(a.slice(0, 20).join("\n"));
  const focus = (i: number) => setTimeout(() => box.current?.querySelectorAll("input")[i]?.focus(), 20);
  return (
    <div ref={box} className="space-y-1.5">
      {rows.map((x, i) => <div key={i} className="flex items-center gap-1.5"><span className="tnum text-[12.5px] text-muted w-5 text-right shrink-0">{i + 1}.</span><input aria-label={`${label} ${i + 1}`} value={x} maxLength={300} onChange={(e) => put(rows.map((y, k) => (k === i ? e.target.value : y)))}
        onPaste={(e) => { const t = e.clipboardData.getData("text").split(/\r?\n/).filter((y) => y.trim()); if (t.length > 1) { e.preventDefault(); put([...rows.slice(0, i).concat(x ? [x] : []), ...t, ...rows.slice(i + 1)]); } }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (x.trim() && rows.length < 20) { put([...rows.slice(0, i + 1), "", ...rows.slice(i + 1)]); focus(i + 1); } } }} className="input h-10 flex-1 min-w-0 text-[14px]" />
        {rows.length > 1 ? <button type="button" aria-label={L(`ลบบรรทัด ${i + 1}`, `Remove line ${i + 1}`, `删除第 ${i + 1} 行`)} onClick={() => put(rows.filter((_, k) => k !== i))} className="w-9 h-9 grid place-items-center rounded-lg text-muted hover:bg-surface2"><X size={14} /></button> : null}</div>)}
      {rows.length < 20 ? <button type="button" onClick={() => { put([...rows, ""]); focus(rows.length); }} className="ml-6 h-9 px-2 text-[13px] text-brand">{L("+ เพิ่มบรรทัด", "+ Add line", "+ 添加一行")}</button> : null}
    </div>
  );
}
