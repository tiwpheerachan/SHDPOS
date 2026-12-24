"use client";
// สร้าง/แก้แม่แบบฟอร์มของแบรนด์ — ซ้าย: คำถาม · ขวา: ตัวอย่างที่พนักงานเห็น (ลองตอบแล้วเห็นคะแนนจริง)
import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button, Field, Input, Select } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { FIELD_TYPES, METRICS, SCORED, cleanFields, scoreOf, type Answers, type FieldType, type FormField, type FormLayout, type FormTpl } from "@/lib/forms";
import { COUNT_SLOTS, SLOTS, type Slot } from "@/lib/daily-report";
import { cleanAccess, type FormAccess } from "@/lib/form-access";
import { AccessEditor, type Person } from "./access-editor";
import { slotText } from "./daily-text";
import { FormBody } from "./form-body";
import { api, cloneField, errText, metricText, newField, starters, typeText } from "./form-text";

export type Draft = { id: string | null; version: number; brand_id: string; name: string; description: string; pass_pct: number; fields: FormField[]; layout: FormLayout; access: FormAccess };
export const blankDraft = (brand: string): Draft => ({ id: null, version: 0, brand_id: brand, name: "", description: "", pass_pct: 80, fields: [], layout: "standard", access: cleanAccess(null) });
export const toDraft = (f: FormTpl, copy = false): Draft => ({ id: copy ? null : f.id, version: f.version, brand_id: f.brand_id ?? "", name: copy ? `${f.name} 2`.slice(0, 120) : f.name, description: f.description, pass_pct: f.pass_pct, layout: f.layout ?? "standard", access: cleanAccess(f.access), fields: f.fields.map((x) => ({ ...x })) });

export function FormBuilder({ draft: d, set, brands, people, central, onClose, onSaved }: { people: Person[]; draft: Draft; set: (d: Draft) => void; brands: { id: string; name: string }[]; central: boolean; onClose: () => void; onSaved: (id: string) => void }) {
  const L = useL(), toast = useToast(), [open, setOpen] = useState<string | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [tryA, setTryA] = useState<Answers>({}), [pane, setPane] = useState<"edit" | "preview">("edit");
  const up = (i: number, p: Partial<FormField>) => set({ ...d, fields: d.fields.map((f, k) => (k === i ? { ...f, ...p } : f)) });
  const move = (i: number, to: number) => { const a = [...d.fields], [x] = a.splice(i, 1); a.splice(to, 0, x); set({ ...d, fields: a }); };
  const add = (t: FieldType) => { const f = newField(t); set({ ...d, fields: [...d.fields, f] }); setOpen(SCORED.includes(t) || t === "choice" || t === "auto" ? f.id : null); setTimeout(() => document.getElementById(`fb-${f.id}`)?.focus(), 30); };
  const changeType = (i: number, t: FieldType) => { const o = d.fields[i], n = newField(t); set({ ...d, fields: d.fields.map((f, k) => (k === i ? { ...n, id: o.id, label: o.label, help: o.help, ...(t !== "section" && t !== "auto" ? { required: o.required ?? true } : {}) } : f.show_if_fail === o.id && t !== "check" ? { ...f, show_if_fail: undefined } : f)) }); };
  const s = useMemo(() => scoreOf(d.fields, tryA, d.pass_pct), [d.fields, d.pass_pct, tryA]);
  const save = async () => {
    setErr("");
    try {
      if (d.name.trim().length < 2) throw new Error(L("ตั้งชื่อแบบฟอร์มก่อน", "Name the form first", "请先命名表单"));
      const fields = cleanFields(d.fields, d.layout); setBusy(true);
      const r = await api<{ id: string }>("/api/forms", { action: "form_save", form: { id: d.id, version: d.version, brand_id: d.brand_id || null, name: d.name, description: d.description, pass_pct: d.pass_pct, fields, layout: d.layout, access: d.access } });
      toast.push({ tone: "ok", title: L("บันทึกแบบฟอร์มแล้ว", "Form saved", "表单已保存") }); onSaved(r.id);
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  if (!d.id && !d.fields.length) return (
    <div className="space-y-4">
      <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink h-9"><ArrowLeft size={15} />{L("แบบฟอร์มทั้งหมด", "All forms", "全部表单")}</button>
      <h2 className="text-[18px] font-semibold">{L("เริ่มจากแบบไหน", "Start from", "从哪里开始")}</h2>
      <div data-guide="form-starters" className="grid sm:grid-cols-2 gap-2.5 max-w-3xl">
        {starters(L).map((t) => <button key={t.key} type="button" onClick={() => set({ ...d, name: t.name, description: "", fields: t.fields, layout: t.layout ?? "standard" })} className="text-left rounded-2xl border border-line bg-surface p-4 hover:border-brand/40"><p className="text-[14.5px] font-semibold">{t.name}</p><p className="text-[12.5px] text-muted mt-0.5">{t.about}</p><p className="text-[12px] text-muted mt-2">{L(`${t.fields.filter((f) => f.type !== "section").length} ข้อ แก้ได้ทุกข้อ`, `${t.fields.filter((f) => f.type !== "section").length} questions, all editable`, `${t.fields.filter((f) => f.type !== "section").length} 题，均可修改`)}</p></button>)}
        <button type="button" onClick={() => add("check")} className="text-left rounded-2xl border border-dashed border-line p-4 hover:border-brand/40"><p className="text-[14.5px] font-semibold">{L("เริ่มจากหน้าว่าง", "Blank form", "空白表单")}</p><p className="text-[12.5px] text-muted mt-0.5">{L("ตั้งหัวข้อและคำถามเองทั้งหมด", "Write every heading and question yourself", "自行设置所有标题与问题")}</p></button>
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink h-9"><ArrowLeft size={15} />{L("แบบฟอร์มทั้งหมด", "All forms", "全部表单")}</button>
        <div className="lg:hidden inline-flex rounded-xl border border-line p-0.5 ml-auto">{(["edit", "preview"] as const).map((k) => <button key={k} type="button" onClick={() => setPane(k)} className={`h-8 px-3 rounded-lg text-[12.5px] ${pane === k ? "bg-brand text-brandInk" : "text-muted"}`}>{k === "edit" ? L("แก้ไข", "Edit", "编辑") : L("ตัวอย่าง", "Preview", "预览")}</button>)}</div>
        <Button variant="primary" className="lg:ml-auto" loading={busy} onClick={() => void save()}>{L("บันทึกแบบฟอร์ม", "Save form", "保存表单")}</Button>
      </div>
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}
      {d.id ? <p className="text-[12.5px] text-muted">{L("งานที่ยังไม่ส่งจะใช้คำถามใหม่ทันที ผลที่ส่งแล้วไม่เปลี่ยน", "Unsent tasks use the new questions right away; submitted results don't change", "未提交的任务立即使用新问题；已提交结果不变")}</p> : null}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <div className={`space-y-4 ${pane === "preview" ? "hidden lg:block" : ""}`}>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={L("ชื่อแบบฟอร์ม", "Form name", "表单名称")}><Input value={d.name} maxLength={120} onChange={(e) => set({ ...d, name: e.target.value })} /></Field>
            <Field label={L("ใช้กับแบรนด์", "Brand", "适用品牌")}><Select value={d.brand_id} onChange={(e) => set({ ...d, brand_id: e.target.value })}>{central ? <option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option> : null}{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
            <Field label={L("คำอธิบายให้พนักงาน (ไม่บังคับ)", "Instructions for staff (optional)", "给员工的说明（可选）")}><Input value={d.description} maxLength={500} onChange={(e) => set({ ...d, description: e.target.value })} /></Field>
            {d.layout === "daily_sales" ? <div className="text-[12.5px] text-muted self-end pb-2">{L("ส่งแล้วได้ใบ Daily Sales Report โหลดเป็นรูป PDF หรือ Excel", "Submitting creates a Daily Sales Report to download as image, PDF or Excel", "提交后生成每日销售报告，可下载图片、PDF 或 Excel")}</div> : <Field label={L(`ผ่านเมื่อได้ ${d.pass_pct}% ขึ้นไป`, `Pass at ${d.pass_pct}% or more`, `达到 ${d.pass_pct}% 即合格`)}><input type="range" min={0} max={100} step={5} value={d.pass_pct} onChange={(e) => set({ ...d, pass_pct: Number(e.target.value) })} className="w-full h-11 accent-[rgb(var(--c-brand))]" /></Field>}
          </div>
          <AccessEditor value={d.access} set={(access) => set({ ...d, access })} people={people} />
          <ol data-guide="form-questions" className="space-y-2">
            {d.fields.map((f, i) => {
              const on = open === f.id, checks = d.fields.slice(0, i).filter((x) => x.type === "check");
              return (
                <li key={f.id} className={`rounded-2xl border border-line ${f.type === "section" ? "bg-surface2/60" : "bg-surface"}`}>
                  <div className="flex flex-wrap items-center gap-2 p-2.5">
                    <input id={`fb-${f.id}`} value={f.label} maxLength={200} onChange={(e) => up(i, { label: e.target.value })} placeholder={f.type === "section" ? L("ชื่อหัวข้อ", "Heading", "标题") : L("คำถาม", "Question", "问题")} aria-label={L(`ข้อ ${i + 1}`, `Item ${i + 1}`, `第 ${i + 1} 项`)} className={`flex-1 min-w-[180px] h-10 px-2.5 rounded-lg bg-transparent outline-none focus:bg-surface2/60 ${f.type === "section" ? "text-[15px] font-semibold" : "text-[14px]"}`} />
                    <select aria-label={L("ชนิดคำถาม", "Question type", "题型")} value={f.type} onChange={(e) => changeType(i, e.target.value as FieldType)} className="h-9 rounded-lg border border-line bg-surface px-2 text-[12.5px]">{FIELD_TYPES.map((t) => <option key={t} value={t}>{typeText(t, L)}</option>)}</select>
                    <span className="inline-flex">
                      {f.type !== "section" ? <IconBtn label={L("ตั้งค่าข้อนี้", "Settings", "设置")} on={on} onClick={() => setOpen(on ? null : f.id)}><SlidersHorizontal size={14} /></IconBtn> : null}
                      <IconBtn label={L("เลื่อนขึ้น", "Move up", "上移")} disabled={!i} onClick={() => move(i, i - 1)}><ArrowUp size={14} /></IconBtn><IconBtn label={L("เลื่อนลง", "Move down", "下移")} disabled={i === d.fields.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={14} /></IconBtn>
                      <IconBtn label={L("ทำซ้ำ", "Duplicate", "复制")} onClick={() => { const a = [...d.fields]; a.splice(i + 1, 0, cloneField(f)); set({ ...d, fields: a }); }}><Copy size={14} /></IconBtn>
                      <IconBtn label={L("ลบ", "Delete", "删除")} onClick={() => set({ ...d, fields: d.fields.filter((x) => x.id !== f.id).map((x) => (x.show_if_fail === f.id ? { ...x, show_if_fail: undefined } : x)) })}><Trash2 size={14} /></IconBtn>
                    </span>
                  </div>
                  {on ? (
                    <div className="border-t border-line px-3.5 py-3 grid sm:grid-cols-2 gap-x-5 gap-y-3 text-[13px]">
                      {f.type !== "auto" ? <Tick on={!!f.required} set={(v) => up(i, { required: v })}>{f.type === "photo" ? L("ต้องแนบรูป", "Photo required", "必须附照片") : L("ต้องตอบ", "Required", "必答")}</Tick> : null}
                      {f.type === "check" ? <><Tick on={!!f.photo_on_fail} set={(v) => up(i, { photo_on_fail: v })}>{L("ถ้าไม่ผ่าน ต้องแนบรูป", "Photo required if it fails", "不合格时必须附照片")}</Tick><Tick on={!!f.critical} set={(v) => up(i, { critical: v })}>{L("ข้อสำคัญ ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม", "Critical: failing it fails the form", "关键项：不合格则整表不合格")}</Tick></> : null}
                      {SCORED.includes(f.type) ? <label className="flex items-center gap-2">{L("น้ำหนักคะแนน", "Weight", "权重")}<input type="number" min={0} max={100} value={f.weight ?? 1} onChange={(e) => up(i, { weight: Number(e.target.value) })} className="input h-9 w-20 tnum" /></label> : null}
                      {f.type === "score" ? <label className="flex items-center gap-2">{L("คะแนนเต็ม", "Out of", "满分")}<select value={f.max ?? 5} onChange={(e) => up(i, { max: Number(e.target.value) })} className="input h-9 w-20">{[3, 4, 5, 10].map((v) => <option key={v}>{v}</option>)}</select></label> : null}
                      {f.type === "number" ? <label className="flex items-center gap-2">{L("หน่วย", "Unit", "单位")}<input value={f.unit ?? ""} maxLength={20} onChange={(e) => up(i, { unit: e.target.value })} className="input h-9 w-28" /></label> : null}
                      {d.layout === "daily_sales" && (f.type === "number" || f.type === "text" || f.type === "list" || f.type === "choice") ? <label className="flex items-center gap-2">{L("ช่องในใบรายงาน", "Report cell", "报告单元格")}<select value={f.slot ?? ""} onChange={(e) => up(i, { slot: (e.target.value || undefined) as Slot | undefined })} className="input h-9 flex-1 min-w-0"><option value="">{L("ต่อท้ายใบ", "At the end", "放在末尾")}</option>{SLOTS.filter((s) => (!COUNT_SLOTS.includes(s) || f.type === "number") && !d.fields.some((x) => x.id !== f.id && x.slot === s)).map((s) => <option key={s} value={s}>{slotText(s, L)}</option>)}</select></label> : null}
                      {f.type === "number" ? <label className="flex items-center gap-2">{L("ตั้งต้นจาก", "Start with", "初始值")}<select value={f.prefill ?? ""} onChange={(e) => up(i, { prefill: (e.target.value || undefined) as FormField["prefill"] })} className="input h-9 flex-1 min-w-0"><option value="">{L("ว่าง", "Blank", "空白")}</option><option value="visits">{L("ลูกค้าที่แตะบันทึกวันนั้น", "Visitors logged that day", "当日登记客流")}</option><option value="looking">{L("คนที่มาดูเฉย ๆ", "Just looking", "随便看看")}</option></select></label> : null}
                      {f.type === "list" ? <Tick on={f.prefill === "lost"} set={(v) => up(i, { prefill: v ? "lost" : undefined })}>{L("ตั้งต้นจากเหตุผลที่แตะบันทึกไว้", "Start with the reasons logged that day", "以当日登记原因为初始值")}</Tick> : null}
                      {f.type === "auto" ? <label className="flex items-center gap-2">{L("ให้ระบบเติม", "Fill in", "自动填写")}<select value={f.metric} onChange={(e) => up(i, { metric: e.target.value as FormField["metric"], label: metricText(e.target.value as (typeof METRICS)[number], L) })} className="input h-9">{METRICS.map((m) => <option key={m} value={m}>{metricText(m, L)}</option>)}</select></label> : null}
                      {f.type === "choice" ? <label className="sm:col-span-2">{L("ตัวเลือก บรรทัดละ 1 ตัวเลือก", "Choices, one per line", "选项，每行一个")}<textarea rows={4} value={(f.options ?? []).join("\n")} onChange={(e) => up(i, { options: e.target.value.split("\n") })} className="input w-full !h-auto py-2 mt-1" /></label> : null}
                      {checks.length ? <label className="sm:col-span-2 flex flex-wrap items-center gap-2">{L("แสดงข้อนี้", "Show this", "显示条件")}<select value={f.show_if_fail ?? ""} onChange={(e) => up(i, { show_if_fail: e.target.value || undefined })} className="input h-9 flex-1 min-w-[180px]"><option value="">{L("เสมอ", "Always", "始终")}</option>{checks.map((c) => <option key={c.id} value={c.id}>{L("เมื่อไม่ผ่าน:", "When this fails:", "当不合格时：")} {c.label || "—"}</option>)}</select></label> : null}
                      {f.type !== "auto" ? <label className="sm:col-span-2">{L("คำอธิบายใต้คำถาม", "Help text", "问题说明")}<input value={f.help ?? ""} maxLength={300} onChange={(e) => up(i, { help: e.target.value })} className="input h-9 w-full mt-1" /></label> : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <div data-guide="form-add" className="flex flex-wrap items-center gap-1.5"><span className="text-[13px] text-muted mr-1 inline-flex items-center gap-1"><Plus size={14} />{L("เพิ่ม", "Add", "添加")}</span>{FIELD_TYPES.map((t) => <button key={t} type="button" onClick={() => add(t)} className="h-9 px-3 rounded-xl border border-line bg-surface text-[12.5px] hover:bg-surface2">{typeText(t, L)}</button>)}</div>
        </div>
        <aside data-guide="form-preview" className={`lg:sticky lg:top-4 rounded-[26px] border border-line bg-bg p-4 max-h-[calc(100dvh-7rem)] overflow-y-auto ${pane === "edit" ? "hidden lg:block" : ""}`}>
          <div className="flex items-baseline justify-between gap-2 mb-3"><p className="text-[12.5px] text-muted">{L("ตัวอย่างหน้าร้าน ลองตอบได้", "Store preview, try answering", "门店预览，可试答")}</p>{s.pct !== null ? <p className={`text-[13px] font-semibold tnum ${s.passed ? "text-ok" : "text-danger"}`}>{s.pct}% {s.passed ? L("ผ่าน", "pass", "合格") : L("ไม่ผ่าน", "fail", "不合格")}</p> : null}</div>
          <p className="text-[17px] font-semibold mb-3">{d.name || "—"}</p>
          <FormBody fields={d.fields.map((f) => ({ ...f, label: f.label || "…" }))} answers={tryA} onAnswer={(k, a) => setTryA((x) => ({ ...x, [k]: a }))} />
        </aside>
      </div>
    </div>
  );
}
const IconBtn = ({ label, on, ...p }: { label: string; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-label={label} title={label} {...p} className={`w-9 h-9 grid place-items-center rounded-lg disabled:opacity-25 ${on ? "bg-brand/10 text-brand" : "text-muted hover:text-ink hover:bg-surface2"}`} />;
const Tick = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) => <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{children}</label>;
