"use client";
// ตัวแบบฟอร์ม — ใช้ทั้งตอนกรอก ตอนดูผล และตัวอย่างในหน้าสร้างแม่แบบ (ข้อเดียวกัน หน้าตาเดียวกัน)
import { useRef, useState } from "react";
import { AlertTriangle, Camera, Check, Loader2, MessageSquarePlus, Minus, UserRound, X } from "lucide-react";
import { Lightbox } from "@/components/ui/lightbox";
import { useL } from "@/lib/i18n/provider";
import { CONTENT, badFormat, missing, visible, type Answer, type Answers, type FormField, type FormFile } from "@/lib/forms";
import { answerText, assetUrl, formatText, metricText } from "./form-text";
import { autoText } from "./daily-text";

export function FormBody({ fields, answers, auto = {}, files = [], onAnswer, onUpload, onRemove, readOnly, failed = [], showMissing, busyField, people, token, from = 0, still, noNote = !!token }: {
  fields: FormField[]; answers: Answers; auto?: Record<string, number | null>; files?: FormFile[]; onAnswer?: (id: string, a: Answer) => void; onUpload?: (id: string, f: File[]) => void; onRemove?: (f: FormFile) => void;
  readOnly?: boolean; failed?: string[]; showMissing?: boolean; busyField?: string | null;
  /** ตัวเลือกของข้อชนิดพนักงาน */ people?: { id: string; name: string }[]; /** รหัสลิงก์สาธารณะ (โหลดรูปประกอบโดยไม่ล็อกอิน) */ token?: string; /** เลขข้อเริ่มต่อจาก */ from?: number; /** การ์ดในหน้าสร้างฟอร์ม: ไม่มีกรอบและปุ่มเสริม */ still?: boolean; /** ไม่มีช่องหมายเหตุ (ฟอร์มสาธารณะ) */ noNote?: boolean;
}) {
  const L = useL(), [box, setBox] = useState<{ list: FormFile[]; i: number } | null>(null);
  let n = from;
  return (
    <div className="space-y-2.5">
      {fields.map((f, i) => {
        if (!visible(f, answers)) return null;
        if (CONTENT.includes(f.type)) return (
          <div key={f.id} className={f.type === "section" ? "pt-4 first:pt-0" : "py-1"}>
            {f.type === "section" ? <h3 className="text-[15px] font-semibold">{f.label}</h3> : f.type === "note" && f.label ? <p className="text-[14px] font-medium">{f.label}</p> : null}
            {f.help ? <p className={`whitespace-pre-wrap break-words ${f.type === "note" ? "text-[13.5px] leading-relaxed" : "text-[12.5px] text-muted"}`}>{f.help}</p> : null}
            {f.image ? <Pic name={f.image} alt={f.label} token={token} /> : null}
            {f.type === "image" && f.label ? <p className="text-[12.5px] text-muted mt-1.5">{f.label}</p> : null}
          </div>);
        if (f.type === "auto") {
          if (fields[i - 1]?.type === "auto") return null; // ข้อที่ระบบเติมติดกัน รวมเป็นกล่องเดียว
          const run: FormField[] = []; for (let k = i; fields[k]?.type === "auto"; k++) run.push(fields[k]);
          return <dl key={f.id} className={`grid ${run.length > 1 ? "grid-cols-2" : ""} gap-x-5 gap-y-2 rounded-2xl bg-surface2/60 px-3.5 py-3`}>{run.map((x) => <div key={x.id} className="min-w-0"><dt className="text-[12px] text-muted">{x.label || metricText(x.metric!, L)}</dt><dd className="tnum text-[15px] font-semibold">{auto[x.id] == null ? <span className="text-[12px] font-normal text-muted">{L("ยังไม่มีข้อมูล", "No data yet", "暂无数据")}</span> : autoText(x.metric, auto[x.id]!)}</dd></div>)}</dl>;
        }
        n++;
        return <Question key={f.id} n={n} still={still} noNote={noNote} people={people} token={token} f={f} a={answers[f.id] ?? {}} files={files.filter((x) => (answers[f.id]?.files ?? []).includes(x.id))} set={(p) => onAnswer?.(f.id, { ...(answers[f.id] ?? {}), ...p })} onUpload={onUpload ? (l) => onUpload(f.id, l) : undefined} onRemove={onRemove} onOpen={(list, i) => setBox({ list, i })}
          readOnly={!!readOnly} bad={failed.includes(f.id)} lack={showMissing ? missing(f, answers) : null} busy={busyField === f.id} />;
      })}
      {box ? <Lightbox items={box.list.map((x) => ({ url: x.url, name: x.name ?? L("รูปหลักฐาน", "Evidence photo", "凭证照片"), type: "image/jpeg" }))} index={box.i} onClose={() => setBox(null)} /> : null}
    </div>
  );
}

function Pic({ name, alt, token }: { name: string; alt: string; token?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={assetUrl(name, token)} alt={alt} loading="lazy" className="mt-2 max-h-[420px] max-w-full rounded-xl border border-line" />;
}

function Question({ still, noNote, people, token, n, f, a, files, set, onUpload, onRemove, onOpen, readOnly, bad, lack, busy }: { still?: boolean; noNote?: boolean; people?: { id: string; name: string }[]; token?: string; n: number; f: FormField; a: Answer; files: FormFile[]; set: (p: Partial<Answer>) => void; onUpload?: (f: File[]) => void; onRemove?: (f: FormFile) => void; onOpen: (l: FormFile[], i: number) => void; readOnly: boolean; bad: boolean; lack: "answer" | "photo" | null; busy: boolean }) {
  const L = useL(), pick = useRef<HTMLInputElement>(null), [more, setMore] = useState(false);
  const failNow = a.v === "fail", wantsPhoto = f.type === "photo" || (!!f.photo_on_fail && failNow), plain = ["check", "score", "choice", "number"].includes(f.type), note = plain && (failNow || more || !!a.note);
  const opt = (on: boolean, tone = "border-brand bg-brand text-brandInk") => `h-11 rounded-xl border text-[13.5px] font-medium transition-colors disabled:cursor-default ${on ? tone : "border-line bg-surface text-ink enabled:hover:bg-surface2"} ${readOnly && !on ? "opacity-40" : ""}`;
  const val = <span className="text-[14px] whitespace-pre-wrap break-words">{a.v === undefined || a.v === null || a.v === "" ? <span className="text-muted">{L("ไม่ได้ตอบ", "No answer", "未回答")}</span> : f.type === "text" && f.format === "link" && /^https?:/i.test(String(a.v)) ? <a href={String(a.v)} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline break-all">{a.v}</a> : answerText(f, a, L)}</span>;
  return (
    <div id={`q-${f.id}`} className={`rounded-2xl border bg-surface px-3.5 py-3 space-y-2.5 ${still ? "!border-transparent" : ""} ${lack ? "border-danger/50" : bad ? "border-danger/30 bg-danger/5" : "border-line"}`}>
      <div className="flex items-start gap-2">
        <span className="tnum text-[12.5px] text-muted pt-0.5 w-5 shrink-0">{n}.</span>
        <div className="min-w-0 flex-1"><p className="text-[14px] font-medium leading-snug">{f.label}{f.required && !readOnly ? <span className="text-danger" aria-label={L("ต้องตอบ", "Required", "必答")}> *</span> : null}</p>
          {f.help ? <p className="text-[12px] text-muted mt-0.5">{f.help}</p> : null}
          {f.image ? <Pic name={f.image} alt={f.label} token={token} /> : null}
          {f.critical ? <p className="text-[11.5px] text-warn mt-0.5">{L("ข้อสำคัญ ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม", "Critical: failing this fails the whole form", "关键项：不合格则整表不合格")}</p> : null}</div>
      </div>
      {f.type === "check" ? (
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={f.label}>
          {([["pass", L("ผ่าน", "Pass", "合格"), "border-ok bg-ok text-white", <Check key="i" size={15} />], ["fail", L("ไม่ผ่าน", "Fail", "不合格"), "border-danger bg-danger text-white", <X key="i" size={15} />], ["na", L("ไม่เกี่ยว", "N/A", "不适用"), "border-muted bg-surface2 text-ink", <Minus key="i" size={15} />]] as const).map(([k, t, tone, icon]) => <button key={k} type="button" role="radio" aria-checked={a.v === k} disabled={readOnly} onClick={() => set({ v: k })} className={`${opt(a.v === k, tone)} inline-flex items-center justify-center gap-1.5`}>{icon}{t}</button>)}
        </div>
      ) : f.type === "score" ? (
        <div className="flex gap-1.5" role="radiogroup" aria-label={f.label}>{Array.from({ length: f.max ?? 5 }, (_, i) => i + 1).map((v) => <button key={v} type="button" role="radio" aria-checked={a.v === v} disabled={readOnly} onClick={() => set({ v })} className={`${opt(a.v === v)} flex-1 min-w-0 tnum`}>{v}</button>)}</div>
      ) : readOnly && ["choice", "multi", "date", "time", "person"].includes(f.type) ? val
        : f.type === "choice" || f.type === "multi" ? <Options f={f} value={String(a.v ?? "")} set={(v) => set({ v })} />
        : f.type === "date" || f.type === "time" ? <input type={f.type} aria-label={f.label} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className="input h-11 w-auto min-w-[170px] text-[15px] tnum" />
        : f.type === "person" ? <PersonBox label={f.label} people={people} value={String(a.v ?? "")} set={(v) => set({ v })} />
        : f.type === "number" ? (readOnly ? val : <label className="flex items-center gap-2"><input aria-label={f.label} inputMode="decimal" value={a.v ?? ""} onChange={(e) => { const s = e.target.value.replace(/[^\d.-]/g, ""); set({ v: s }); }} className="input h-11 w-40 text-[15px] tnum" />{f.unit ? <span className="text-[13px] text-muted">{f.unit}</span> : null}</label>)
          : f.type === "list" ? (readOnly ? (a.v ? <ol className="list-decimal pl-5 text-[14px] space-y-0.5">{String(a.v).split("\n").map((x, i) => <li key={i}>{x}</li>)}</ol> : val) : <Lines label={f.label} value={String(a.v ?? "")} set={(v) => set({ v })} />)
          : f.type === "text" ? (readOnly ? val : f.format ? <><input aria-label={f.label} type={f.format === "phone" ? "tel" : f.format === "email" ? "email" : f.format === "link" ? "url" : "text"} maxLength={300} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className="input h-11 w-full text-[14px]" />{a.v && badFormat(f.format, String(a.v).trim()) ? <p className="text-[12px] text-warn">{L("ยังไม่ใช่รูปแบบ", "This doesn't look like a valid", "格式不正确：")} {formatText(f.format, L)}</p> : null}</> : <textarea aria-label={f.label} rows={2} maxLength={2000} value={String(a.v ?? "")} onChange={(e) => set({ v: e.target.value })} className="input w-full !h-auto min-h-[64px] py-2 text-[14px] resize-y" />) : null}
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
          {onUpload && (plain || f.type === "photo") ? <button type="button" disabled={busy} onClick={() => pick.current?.click()} className={`inline-flex items-center gap-1.5 ${wantsPhoto ? "h-10 px-3.5 rounded-xl border border-brand/40 text-brand font-medium" : "text-muted hover:text-ink"}`}><Camera size={14} />{wantsPhoto && !files.length ? L("ถ่ายหรือเลือกรูป (จำเป็น)", "Take or choose a photo (required)", "拍照或选择照片（必填）") : L("เพิ่มรูป", "Add photo", "添加照片")}</button> : wantsPhoto ? <span className="text-muted">{L("พนักงานแนบรูปตรงนี้", "Staff attach photos here", "员工在此附照片")}</span> : null}
          {!note && plain && !still && !noNote ? <button type="button" onClick={() => setMore(true)} className="inline-flex items-center gap-1.5 text-muted hover:text-ink"><MessageSquarePlus size={14} />{L("หมายเหตุ", "Note", "备注")}</button> : null}
          <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; if (l.length) onUpload?.(l); }} />
        </div>
      ) : null}
      {lack ? <p className="text-[12px] text-danger inline-flex items-center gap-1"><AlertTriangle size={13} />{lack === "photo" ? L("ต้องแนบรูป", "Photo required", "需附照片") : L("ยังไม่ได้ตอบข้อนี้", "Not answered yet", "尚未回答")}</p> : null}
    </div>
  );
}

/** ตัวเลือก (ข้อเดียว/หลายข้อ/เลื่อนลง) + ช่อง "อื่น ๆ" */
function Options({ f, value, set }: { f: FormField; value: string; set: (v: string) => void }) {
  const L = useL(), multi = f.type === "multi", opts = (f.options ?? []).filter(Boolean), picked = value ? value.split("\n") : [], extra = picked.find((x) => !opts.includes(x)) ?? "", [other, setOther] = useState(!!extra);
  const put = (base: string[], o: string) => set([...base.filter((x) => opts.includes(x)), ...(o.trim() ? [o] : [])].join("\n")), name = L("อื่น ๆ", "Other", "其他"), typing = !!f.other && (other || !!extra);
  const row = (key: string, on: boolean, text: string, click: () => void) => <button key={key} type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} onClick={click} className={`flex items-center gap-2.5 min-h-11 rounded-xl border px-3.5 py-2 text-left text-[13.5px] ${on ? "border-brand bg-brand/10 font-medium" : "border-line bg-surface hover:bg-surface2"}`}><span aria-hidden className={`w-[18px] h-[18px] shrink-0 grid place-items-center border-[1.5px] ${multi ? "rounded-[5px]" : "rounded-full"} ${on ? "border-brand bg-brand text-brandInk" : "border-muted/60"}`}>{on ? (multi ? <Check size={12} strokeWidth={3} /> : <i className="w-2 h-2 rounded-full bg-brandInk" />) : null}</span><span className="min-w-0 break-words">{text}</span></button>;
  return (
    <div className="space-y-1.5">
      {f.dropdown && !multi ? <select aria-label={f.label} value={typing ? "\u0000" : value} onChange={(e) => { const o = e.target.value === "\u0000"; setOther(o); set(o ? "" : e.target.value); }} className="input h-11 w-full max-w-sm text-[14px]"><option value="">{L("เลือก", "Choose", "请选择")}</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}{f.other ? <option value={"\u0000"}>{name}</option> : null}</select>
        : <div role={multi ? "group" : "radiogroup"} aria-label={f.label} className={`grid gap-1.5 ${opts.every((o) => o.length < 24) && opts.length > 2 ? "sm:grid-cols-2" : ""}`}>
          {opts.map((o) => { const on = picked.includes(o); return row(o, on, o, () => { if (multi) put(on ? picked.filter((x) => x !== o) : opts.filter((x) => x === o || picked.includes(x)), extra); else { setOther(false); set(o); } }); })}
          {f.other ? row("other", typing, name, () => { const on = !typing; setOther(on); if (multi) put(picked, ""); else set(""); }) : null}
        </div>}
      {typing ? <input autoFocus={!extra} aria-label={name} value={extra} maxLength={200} onChange={(e) => put(multi ? picked : [], e.target.value)} placeholder={L("ระบุ", "Please specify", "请注明")} className="input h-11 w-full text-[14px]" /> : null}
    </div>
  );
}

function PersonBox({ label, people, value, set }: { label: string; people?: { id: string; name: string }[]; value: string; set: (v: string) => void }) {
  const L = useL(), [q, setQ] = useState(""), hit = people?.find((p) => p.id === value), s = q.trim().toLowerCase();
  if (hit) return <span className="inline-flex items-center gap-2 h-10 rounded-full border border-brand/40 bg-brand/5 pl-3.5 pr-1 text-[13.5px]"><UserRound size={14} aria-hidden /><span translate="no">{hit.name}</span><button type="button" aria-label={L("เปลี่ยนคน", "Change person", "更换人员")} onClick={() => set("")} className="w-8 h-8 grid place-items-center rounded-full text-muted hover:text-ink"><X size={13} /></button></span>;
  return <div className="max-w-sm"><input aria-label={label} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ชื่อพนักงาน", "Type a name", "输入员工姓名")} className="input h-11 w-full text-[14px]" />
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
