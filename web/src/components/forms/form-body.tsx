"use client";
// ตัวแบบฟอร์ม — ใช้ทั้งตอนกรอก ตอนดูผล และตัวอย่างในหน้าสร้างแม่แบบ (ข้อเดียวกัน หน้าตาเดียวกัน)
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Check, ImagePlus, Loader2, MessageSquarePlus, Minus, Plus, UserRound, X } from "lucide-react";
import { Lightbox } from "@/components/ui/lightbox";
import { useL } from "@/lib/i18n/provider";
import { CONTENT, PHOTO_MAX, badFormat, given, missing, photoNeed, takesPhoto, visible, wantsPhoto, type Answer, type Answers, type FormField, type FormFile } from "@/lib/forms";
import { answerText, assetUrl, formatText, metricText, type Lx } from "./form-text";
import { autoText } from "./daily-text";
import { packRows } from "@/lib/form-result";

/** ค่าของข้อที่พนักงานไม่ต้องกรอก */
export const givenText = (f: FormField, v: string | number, L: Lx) => (f.type === "auto" ? autoText(f.metric, Number(v)) : f.type === "calc" && !f.pct ? `${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}${f.unit ? ` ${f.unit}` : ""}` : answerText(f, { v }, L));

export function FormBody({ fields, answers, auto = {}, files = [], onAnswer, onUpload, onRemove, readOnly, failed = [], showMissing, busyField, people, token, from = 0, still, noNote = !!token, grid }: {
  fields: FormField[]; answers: Answers; auto?: Record<string, number | string | null>; files?: FormFile[]; onAnswer?: (id: string, a: Answer) => void; onUpload?: (id: string, f: File[]) => void; onRemove?: (f: FormFile) => void;
  readOnly?: boolean; failed?: string[]; showMissing?: boolean; busyField?: string | null;
  /** ตัวเลือกของข้อชนิดพนักงาน */ people?: { id: string; name: string }[]; /** รหัสลิงก์สาธารณะ (โหลดรูปประกอบโดยไม่ล็อกอิน) */ token?: string; /** เลขข้อเริ่มต่อจาก */ from?: number; /** การ์ดในหน้าสร้างฟอร์ม: แสดงเฉย ๆ ไม่มีปุ่มเสริม */ still?: boolean; /** ไม่มีช่องหมายเหตุ (ฟอร์มสาธารณะ) */ noNote?: boolean; /** แบบตารางช่อง (0186): แถวละ 6 ส่วน จอแคบเรียงลงมา */ grid?: boolean;
}) {
  const L = useL(), [box, setBox] = useState<{ list: FormFile[]; i: number } | null>(null);
  let n = from;
  const none = <span className="text-[12.5px] font-normal text-muted">{L("ยังไม่มีข้อมูล", "No data yet", "暂无数据")}</span>, seen = grid ? fields.filter((f) => visible(f, answers)) : [], span = new Map(packRows(seen.map((f) => f.w ?? 6)).map((x, i) => [seen[i].id, x.w]));
  const cell = (f: FormField, body: React.ReactNode, tone = "bg-surface p-4") => <div key={f.id} className={`min-w-0 sm:[grid-column:span_var(--w)] ${tone}`} style={{ "--w": span.get(f.id) ?? 6 } as React.CSSProperties}>{body}</div>;
  return (
    <div className={still ? "" : grid ? "grid grid-cols-1 sm:grid-cols-6 gap-px bg-line border border-line rounded-2xl overflow-hidden" : "space-y-9"}>
      {fields.map((f, i) => {
        if (!visible(f, answers)) return null;
        if (grid && f.type === "section") return cell(f, <h3 id={`s-${f.id}`} className="scroll-mt-6 text-[14.5px] font-semibold">{f.label}{f.help ? <span className="ml-2 font-normal text-[12.5px] text-muted">{f.help}</span> : null}</h3>, "bg-surface2 px-4 py-2.5");
        if (grid && given(f)) return cell(f, <><p className="text-[12.5px] text-muted">{f.label || (f.metric ? metricText(f.metric, L) : "")}</p><p className="tnum text-[17px] font-semibold mt-0.5 break-words">{auto[f.id] == null || auto[f.id] === "" ? none : givenText(f, auto[f.id]!, L)}</p></>, "bg-surface2/45 px-4 py-3");
        const wrap = (x: React.ReactElement) => (grid ? cell(f, x) : x);
        if (CONTENT.includes(f.type)) return wrap(
          <div key={f.id} id={still ? undefined : `s-${f.id}`} className={f.type === "section" && !still ? "scroll-mt-6 pt-8 border-t border-line first:pt-0 first:border-0" : ""}>
            {f.type === "section" ? <h3 className="text-[20px] font-semibold tracking-[-.01em] leading-tight">{f.label}</h3> : f.type === "note" && f.label ? <p className="text-[15px] font-medium">{f.label}</p> : null}
            {f.help ? <p className={`whitespace-pre-wrap break-words mt-1 ${f.type === "note" ? "text-[14px] leading-relaxed" : "text-[13.5px] text-muted"}`}>{f.help}</p> : null}
            {f.image ? <Pic name={f.image} alt={f.label} token={token} /> : null}
            {f.type === "image" && f.label ? <p className="text-[12.5px] text-muted mt-1.5">{f.label}</p> : null}
          </div>);
        if (given(f)) {
          if (fields[i - 1] && given(fields[i - 1])) return null; // ข้อที่ระบบเติมติดกัน รวมเป็นกล่องเดียว
          const run: FormField[] = []; for (let k = i; fields[k] && given(fields[k]); k++) if (visible(fields[k], answers)) run.push(fields[k]);
          return <dl key={f.id} className={`grid ${run.length > 1 ? "grid-cols-2" : ""} gap-x-6 gap-y-4 rounded-2xl bg-surface2/50 px-5 py-4`}>{run.map((x) => <div key={x.id} className="min-w-0"><dt className="text-[12.5px] text-muted">{x.label || (x.metric ? metricText(x.metric, L) : "")}</dt><dd className={`tnum font-semibold break-words ${x.words ? "text-[15px]" : "text-[18px]"}`}>{auto[x.id] == null || auto[x.id] === "" ? none : givenText(x, auto[x.id]!, L)}</dd></div>)}</dl>;
        }
        n++;
        return wrap(<Question key={f.id} n={n} slim={grid} still={still} noNote={noNote} people={people} token={token} f={f} a={answers[f.id] ?? {}} files={files.filter((x) => (answers[f.id]?.files ?? []).includes(x.id))} set={(p) => onAnswer?.(f.id, { ...(answers[f.id] ?? {}), ...p })} onUpload={onUpload && (!token || takesPhoto(f)) ? (l) => onUpload(f.id, l) : undefined} onRemove={onRemove} onOpen={(list, i) => setBox({ list, i })}
          readOnly={!!readOnly} bad={failed.includes(f.id)} lack={showMissing ? missing(f, answers) : null} busy={busyField === f.id} />);
      })}
      {box ? <Lightbox items={box.list.map((x) => ({ url: x.url, name: x.name ?? L("รูปหลักฐาน", "Evidence photo", "凭证照片"), type: "image/jpeg" }))} index={box.i} onClose={() => setBox(null)} /> : null}
    </div>
  );
}

function Pic({ name, alt, token }: { name: string; alt: string; token?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={assetUrl(name, token)} alt={alt} loading="lazy" className="mt-3 max-h-[420px] max-w-full rounded-2xl" />;
}

function Question({ slim, still, noNote, people, token, n, f, a, files, set, onUpload, onRemove, onOpen, readOnly, bad, lack, busy }: { /** อยู่ในช่องตาราง */ slim?: boolean; still?: boolean; noNote?: boolean; people?: { id: string; name: string }[]; token?: string; n: number; f: FormField; a: Answer; files: FormFile[]; set: (p: Partial<Answer>) => void; onUpload?: (f: File[]) => void; onRemove?: (f: FormFile) => void; onOpen: (l: FormFile[], i: number) => void; readOnly: boolean; bad: boolean; lack: "answer" | "photo" | null; busy: boolean }) {
  const L = useL(), [more, setMore] = useState(false);
  const failNow = a.v === "fail", need = photoNeed(f, a), plain = ["check", "score", "choice", "number"].includes(f.type), note = plain && (failNow || more || !!a.note), ask = !readOnly && wantsPhoto(f), min = f.photo_min ?? 1;
  const opt = (on: boolean, tone = "bg-brand text-brandInk") => `h-12 rounded-xl text-[14px] font-medium transition-colors disabled:cursor-default outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${on ? tone : "bg-surface2/70 text-ink enabled:hover:bg-surface2"} ${readOnly && !on ? "opacity-40" : ""}`;
  const val = <span className="text-[15px] whitespace-pre-wrap break-words">{a.v === undefined || a.v === null || a.v === "" ? <span className="text-muted">{L("ไม่ได้ตอบ", "No answer", "未回答")}</span> : f.type === "text" && f.format === "link" && /^https?:/i.test(String(a.v)) ? <a href={String(a.v)} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline break-all">{a.v}</a> : answerText(f, a, L)}</span>;
  return (
    <div id={still ? undefined : `q-${f.id}`} className={`scroll-mt-6 ${slim ? "space-y-2" : "space-y-3"} ${bad ? `rounded-2xl bg-danger/[.06] p-4 ${slim ? "" : "-mx-4"}` : ""}`}>
      <div>
        <p className={`${slim ? "text-[13.5px]" : "text-[15.5px]"} font-medium leading-snug`}>{still || readOnly ? <span className="tnum font-normal text-muted">{n}. </span> : null}{f.label}{f.required && !readOnly ? <span className="text-danger" aria-label={L("ต้องตอบ", "Required", "必答")}> *</span> : null}</p>
        {f.help ? <p className="text-[13.5px] text-muted mt-1 whitespace-pre-wrap">{f.help}</p> : null}
        {f.critical ? <p className="text-[12.5px] text-warn mt-1">{L("ข้อสำคัญ ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม", "Critical: failing this fails the whole form", "关键项：不合格则整表不合格")}</p> : null}
        {ask && f.type !== "photo" ? <p className="mt-1 inline-flex items-center gap-1.5 text-[12.5px] text-muted"><Camera size={13} aria-hidden />{min > 1 ? L(`ข้อนี้ต้องถ่ายรูป อย่างน้อย ${min} รูป`, `Needs at least ${min} photos`, `此题至少需 ${min} 张照片`) : L("ข้อนี้ต้องถ่ายรูป", "Needs a photo", "此题需拍照")}</p> : null}
        {still && f.photo_on_fail ? <p className="mt-1 inline-flex items-center gap-1.5 text-[12.5px] text-muted"><Camera size={13} aria-hidden />{L("ต้องถ่ายรูปเมื่อไม่ผ่าน", "Photo required if it fails", "不合格时必须拍照")}</p> : null}
        {f.image ? <Pic name={f.image} alt={f.label} token={token} /> : null}
      </div>
      {f.type === "check" ? (
        <div className="grid grid-cols-3 gap-2 max-w-[520px]" role="radiogroup" aria-label={f.label}>
          {([["pass", L("ผ่าน", "Pass", "合格"), "bg-ok text-white", <Check key="i" size={16} />], ["fail", L("ไม่ผ่าน", "Fail", "不合格"), "bg-danger text-white", <X key="i" size={16} />], ["na", L("ไม่เกี่ยว", "N/A", "不适用"), "bg-muted text-surface", <Minus key="i" size={16} />]] as const).map(([k, t, tone, icon]) => <button key={k} type="button" role="radio" aria-checked={a.v === k} disabled={readOnly} onClick={() => set({ v: k })} className={`${opt(a.v === k, tone)} inline-flex items-center justify-center gap-1.5`}>{icon}{t}</button>)}
        </div>
      ) : f.type === "score" ? (
        <div className="flex gap-2 max-w-[520px]" role="radiogroup" aria-label={f.label}>{Array.from({ length: f.max ?? 5 }, (_, i) => i + 1).map((v) => <button key={v} type="button" role="radio" aria-checked={a.v === v} disabled={readOnly} onClick={() => set({ v })} className={`${opt(a.v === v)} flex-1 min-w-0 tnum`}>{v}</button>)}</div>
      ) : readOnly && ["choice", "multi", "date", "time", "person"].includes(f.type) ? val
        : f.type === "choice" || f.type === "multi" ? <Options f={f} value={String(a.v ?? "")} set={(v) => set({ v })} />
        : f.type === "date" || f.type === "time" ? <input type={f.type} aria-label={f.label} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className={`input h-12 ${slim ? "w-full" : "w-auto min-w-[190px]"} text-[15px] tnum`} />
        : f.type === "person" ? <PersonBox label={f.label} people={people} value={String(a.v ?? "")} set={(v) => set({ v })} />
        : f.type === "number" ? (readOnly ? val : <label className="flex items-center gap-2.5"><input aria-label={f.label} inputMode="decimal" value={a.v ?? ""} onChange={(e) => { const s = e.target.value.replace(/[^\d.-]/g, ""); set({ v: s }); }} className={`input h-12 ${slim ? "w-full min-w-0" : "w-44"} text-[16px] tnum`} />{f.unit || f.pct ? <span className="text-[14px] text-muted">{f.unit ?? "%"}</span> : null}</label>)
          : f.type === "list" ? (readOnly ? (a.v ? <ol className="list-decimal pl-5 text-[15px] space-y-0.5">{String(a.v).split("\n").map((x, i) => <li key={i}>{x}</li>)}</ol> : val) : <Lines label={f.label} value={String(a.v ?? "")} set={(v) => set({ v })} />)
          : f.type === "text" ? (readOnly ? val : f.format ? <><input aria-label={f.label} type={f.format === "phone" ? "tel" : f.format === "email" ? "email" : f.format === "link" ? "url" : "text"} maxLength={300} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className="input h-12 w-full text-[15px]" />{a.v && badFormat(f.format, String(a.v).trim()) ? <p className="text-[12.5px] text-warn">{L("ยังไม่ใช่รูปแบบ", "This doesn't look like a valid", "格式不正确：")} {formatText(f.format, L)}</p> : null}</> : <textarea aria-label={f.label} rows={3} maxLength={2000} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className="input w-full !h-auto min-h-[92px] py-3 text-[15px] resize-y" />) : null}
      {note ? (readOnly ? (a.note ? <p className="text-[14px] whitespace-pre-wrap break-words"><span className="text-muted">{L("หมายเหตุ", "Note", "备注")}: </span>{a.note}</p> : null) : <input aria-label={L("หมายเหตุ", "Note", "备注")} value={a.note ?? ""} maxLength={500} onChange={(e) => set({ note: e.target.value })} placeholder={failNow ? L("เกิดอะไรขึ้น แก้อย่างไร", "What happened? What was done?", "出了什么问题？如何处理？") : L("หมายเหตุ", "Note", "备注")} className="input h-12 w-full text-[14.5px]" />) : null}
      <Photos label={f.label} need={need} zone={f.type === "photo" || need > 0} given={a.files?.length ?? 0} files={files} busy={busy} readOnly={readOnly} still={still} onUpload={onUpload} onRemove={onRemove} onOpen={onOpen}
        extra={!note && plain && !still && !noNote && !readOnly ? <button type="button" onClick={() => setMore(true)} className="inline-flex items-center gap-1.5 h-9 text-muted hover:text-ink"><MessageSquarePlus size={15} />{L("หมายเหตุ", "Note", "备注")}</button> : null} />
      {lack ? <p role="alert" className="text-[13px] text-danger inline-flex items-center gap-1.5"><AlertTriangle size={14} />{lack === "photo" ? L(`ต้องมีรูปอย่างน้อย ${need} รูป ตอนนี้มี ${a.files?.length ?? 0}`, `Needs at least ${need} photo(s); ${a.files?.length ?? 0} added`, `至少需 ${need} 张照片，现有 ${a.files?.length ?? 0} 张`) : L("ยังไม่ได้ตอบข้อนี้", "Not answered yet", "尚未回答")}</p> : null}
    </div>
  );
}

/** จอสัมผัส (มือถือ/แท็บเล็ต): แยกปุ่มถ่ายรูปกับเลือกจากเครื่อง เพราะ Android บางรุ่นเปิดแต่คลังรูป · แอปบน Sunmi เปิดกล้องจากเว็บไม่ได้ จึงมีแต่ปุ่มเลือกรูป */
function useTouch() { const [t, setT] = useState(false); useEffect(() => setT(window.matchMedia("(pointer: coarse)").matches && !("SHDShell" in window)), []); return t; }
/** รูปของข้อ — ข้อที่ต้องถ่ายเป็นช่องใหญ่ ลากมาวางได้ · ข้ออื่นเป็นปุ่ม "เพิ่มรูป" เล็ก ๆ */
function Photos({ label, need, zone, given, files, busy, readOnly, still, onUpload, onRemove, onOpen, extra }: { label: string; need: number; zone: boolean; given: number; files: FormFile[]; busy: boolean; readOnly: boolean; still?: boolean; onUpload?: (f: File[]) => void; onRemove?: (f: FormFile) => void; onOpen: (l: FormFile[], i: number) => void; extra: React.ReactNode }) {
  const L = useL(), touch = useTouch(), pick = useRef<HTMLInputElement>(null), snap = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), can = !readOnly && !!onUpload && !busy && files.length < PHOTO_MAX, add = (l: File[]) => { const x = l.filter((f) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name)).slice(0, PHOTO_MAX - files.length); if (x.length) onUpload?.(x); };
  const drop = can ? { onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }, onDragLeave: () => setOver(false), onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); } } : {};
  const cta = <span className="inline-flex items-center gap-2 text-[14px] font-medium">{busy ? <Loader2 size={18} className="animate-spin text-muted" /> : <Camera size={18} aria-hidden />}{busy ? L("กำลังอัปโหลด", "Uploading", "正在上传") : L("ถ่ายหรือเลือกรูป", "Take or choose photos", "拍照或选择照片")}</span>;
  const line = `border-[1.5px] border-dashed transition-colors ${over ? "border-brand bg-brand/5" : "border-muted/35 enabled:hover:border-brand/60 enabled:hover:bg-surface2/50"}`;
  if (readOnly) return files.length ? <Tiles files={files} onOpen={onOpen} /> : given ? <p className="text-[13px] text-muted">{L(`มี ${given} รูป เปิดใบเต็มเพื่อดู`, `${given} photo(s); open the full result to view`, `有 ${given} 张照片，请打开完整结果查看`)}</p> : zone ? <p className="text-[13.5px] text-muted">{L("ไม่มีรูป", "No photo", "无照片")}</p> : null;
  if (!onUpload && !zone) return extra ? <div className="text-[13px]">{extra}</div> : null;
  return (
    <div {...drop}>
      {zone && !files.length && touch && !still ? (
        <div className={`min-h-[128px] rounded-2xl flex flex-col items-center justify-center gap-2.5 px-4 py-5 text-center ${line}`}>
          {busy ? cta : <div className="flex flex-wrap justify-center gap-2.5"><button type="button" disabled={!can} aria-label={`${L("ถ่ายรูป", "Take a photo", "拍照")}: ${label}`} onClick={() => snap.current?.click()} className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-[15px] font-medium text-brandInk"><Camera size={18} aria-hidden />{L("ถ่ายรูป", "Take a photo", "拍照")}</button><button type="button" disabled={!can} aria-label={`${L("เลือกจากเครื่อง", "Choose photos", "从相册选择")}: ${label}`} onClick={() => pick.current?.click()} className="inline-flex h-12 items-center gap-2 rounded-full bg-surface2 px-5 text-[15px] font-medium"><ImagePlus size={18} aria-hidden />{L("เลือกจากเครื่อง", "Choose photos", "从相册选择")}</button></div>}
          <span className="text-[12.5px] text-muted">{need ? L(`ต้องมีอย่างน้อย ${need} รูป`, `At least ${need} photo(s)`, `至少 ${need} 张`) : L("ไม่บังคับ", "Optional", "选填")}</span></div>
      ) : zone && !files.length ? (
        <button type="button" disabled={!can} aria-label={`${L("ถ่ายหรือเลือกรูป", "Take or choose photos", "拍照或选择照片")}: ${label}`} onClick={() => pick.current?.click()} className={`w-full ${still ? "min-h-[72px]" : "min-h-[128px]"} rounded-2xl flex flex-col items-center justify-center gap-1 px-4 text-center ${line}`}>{cta}<span className="text-[12.5px] text-muted">{need > 1 ? L(`ต้องมีอย่างน้อย ${need} รูป`, `At least ${need} photos`, `至少 ${need} 张`) : need ? L("ต้องมีอย่างน้อย 1 รูป", "At least 1 photo", "至少 1 张") : L("ไม่บังคับ", "Optional", "选填")}<span className="hidden sm:inline"> · {L("ลากรูปมาวางตรงนี้ได้", "or drop them here", "也可拖放到此处")}</span></span></button>
      ) : files.length || busy ? (
        <Tiles files={files} onOpen={onOpen} onRemove={onRemove}>{touch && !busy && files.length < PHOTO_MAX ? <button type="button" disabled={!can} aria-label={L("ถ่ายรูปเพิ่ม", "Take another photo", "再拍一张")} onClick={() => snap.current?.click()} className={`aspect-square rounded-2xl grid place-items-center content-center gap-1 text-[12.5px] text-muted ${line}`}><Camera size={20} />{L("ถ่ายเพิ่ม", "Camera", "拍照")}</button> : null}{files.length < PHOTO_MAX ? <button type="button" disabled={!can} aria-label={L("เพิ่มรูป", "Add photo", "添加照片")} onClick={() => pick.current?.click()} className={`aspect-square rounded-2xl grid place-items-center content-center gap-1 text-[12.5px] text-muted ${line}`}>{busy ? <Loader2 size={18} className="animate-spin" /> : <Plus size={20} />}{need > files.length ? L(`ขาดอีก ${need - files.length}`, `${need - files.length} more`, `还差 ${need - files.length}`) : L("เพิ่มรูป", "Add", "添加")}</button> : null}</Tiles>
      ) : null}
      {extra || (!zone && !files.length && onUpload) ? <div className={`flex flex-wrap gap-5 text-[13px] ${zone || files.length ? "mt-1" : ""}`}>{!zone && !files.length && !busy && touch ? <button type="button" disabled={!can} onClick={() => snap.current?.click()} className="inline-flex items-center gap-1.5 h-9 text-muted hover:text-ink"><Camera size={15} />{L("ถ่ายรูป", "Take a photo", "拍照")}</button> : null}{!zone && !files.length && !busy ? <button type="button" disabled={!can} onClick={() => pick.current?.click()} className={`inline-flex items-center gap-1.5 h-9 ${over ? "text-brand" : "text-muted hover:text-ink"}`}><ImagePlus size={15} />{L("เพิ่มรูป", "Add photo", "添加照片")}</button> : null}{extra}</div> : null}
      <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; add(l); }} />
      {touch ? <input ref={snap} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; add(l); }} /> : null}
    </div>
  );
}
function Tiles({ files, onOpen, onRemove, children }: { files: FormFile[]; onOpen: (l: FormFile[], i: number) => void; onRemove?: (f: FormFile) => void; children?: React.ReactNode }) {
  const L = useL();
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2.5">{files.map((x, i) => (
    <span key={x.id} className="relative aspect-square">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <button type="button" aria-label={L(`ดูรูป ${i + 1}`, `View photo ${i + 1}`, `查看照片 ${i + 1}`)} onClick={() => onOpen(files, i)} className="grid place-items-center w-full h-full rounded-2xl overflow-hidden bg-surface2 outline-none focus-visible:ring-2 focus-visible:ring-brand">{x.url ? <img src={x.url} alt={x.name ?? ""} className="w-full h-full object-cover" /> : <Camera size={20} className="text-muted" />}</button>
      {x.mine && onRemove ? <button type="button" aria-label={L(`ลบรูป ${i + 1}`, `Remove photo ${i + 1}`, `删除照片 ${i + 1}`)} onClick={() => onRemove(x)} className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/55 text-white grid place-items-center hover:bg-black/75"><X size={14} /></button> : null}
    </span>))}{children}</div>;
}

/** ตัวเลือก (ข้อเดียว/หลายข้อ/เลื่อนลง) + ช่อง "อื่น ๆ" */
function Options({ f, value, set }: { f: FormField; value: string; set: (v: string) => void }) {
  const L = useL(), multi = f.type === "multi", opts = (f.options ?? []).filter(Boolean), picked = value ? value.split("\n") : [], extra = picked.find((x) => !opts.includes(x)) ?? "", [other, setOther] = useState(!!extra);
  const put = (base: string[], o: string) => set([...base.filter((x) => opts.includes(x)), ...(o.trim() ? [o] : [])].join("\n")), name = L("อื่น ๆ", "Other", "其他"), typing = !!f.other && (other || !!extra);
  const row = (key: string, on: boolean, text: string, click: () => void) => <button key={key} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} onClick={click} className={`flex items-center gap-3 min-h-12 rounded-xl px-4 py-2.5 text-left text-[14.5px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand ${on ? "bg-brand/10 font-medium" : "bg-surface2/70 hover:bg-surface2"}`}><span aria-hidden className={`w-[18px] h-[18px] shrink-0 grid place-items-center border-[1.5px] ${multi ? "rounded-[5px]" : "rounded-full"} ${on ? "border-brand bg-brand text-brandInk" : "border-muted/60"}`}>{on ? (multi ? <Check size={12} strokeWidth={3} /> : <i className="w-2 h-2 rounded-full bg-brandInk" />) : null}</span><span className="min-w-0 break-words">{text}</span></button>;
  return (
    <div className="space-y-1.5">
      {f.dropdown && !multi ? <select aria-label={f.label} value={typing ? "\u0000" : value} onChange={(e) => { const o = e.target.value === "\u0000"; setOther(o); set(o ? "" : e.target.value); }} className="input h-12 w-full max-w-sm text-[15px]"><option value="">{L("เลือก", "Choose", "请选择")}</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}{f.other ? <option value={"\u0000"}>{name}</option> : null}</select>
        : <div role={multi ? "group" : "radiogroup"} aria-label={f.label} className={`grid gap-2 ${opts.every((o) => o.length < 24) && opts.length > 2 ? "sm:grid-cols-2" : ""}`}>
          {opts.map((o) => { const on = picked.includes(o); return row(o, on, o, () => { if (multi) put(on ? picked.filter((x) => x !== o) : opts.filter((x) => x === o || picked.includes(x)), extra); else { setOther(false); set(o); } }); })}
          {f.other ? row("other", typing, name, () => { const on = !typing; setOther(on); if (multi) put(picked, ""); else set(""); }) : null}
        </div>}
      {typing ? <input autoFocus={!extra} aria-label={name} value={extra} maxLength={200} onChange={(e) => put(multi ? picked : [], e.target.value)} placeholder={L("ระบุ", "Please specify", "请注明")} className="input h-12 w-full text-[15px]" /> : null}
    </div>
  );
}

function PersonBox({ label, people, value, set }: { label: string; people?: { id: string; name: string }[]; value: string; set: (v: string) => void }) {
  const L = useL(), [q, setQ] = useState(""), hit = people?.find((p) => p.id === value), s = q.trim().toLowerCase();
  if (hit) return <span className="inline-flex items-center gap-2 h-10 rounded-full border border-brand/40 bg-brand/5 pl-3.5 pr-1 text-[13.5px]"><UserRound size={14} aria-hidden /><span translate="no">{hit.name}</span><button type="button" aria-label={L("เปลี่ยนคน", "Change person", "更换人员")} onClick={() => set("")} className="w-8 h-8 grid place-items-center rounded-full text-muted hover:text-ink"><X size={13} /></button></span>;
  return <div className="max-w-sm"><input aria-label={label} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ชื่อพนักงาน", "Type a name", "输入员工姓名")} className="input h-12 w-full text-[15px]" />
    {people ? <ul className="mt-1.5 max-h-[190px] overflow-y-auto rounded-xl border border-line divide-y divide-line">{people.filter((p) => !s || p.name.toLowerCase().includes(s)).slice(0, 30).map((p) => <li key={p.id}><button type="button" onClick={() => { set(p.id); setQ(""); }} className="w-full px-3.5 py-2 text-left text-[13.5px] hover:bg-surface2" translate="no">{p.name}</button></li>)}{people.length ? null : <li className="px-3.5 py-3 text-[12.5px] text-muted">{L("ไม่มีรายชื่อในสาขานี้", "No staff at this branch", "该门店暂无员工")}</li>}</ul> : null}</div>;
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
