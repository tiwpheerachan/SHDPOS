"use client";
// สร้าง/แก้แบบฟอร์ม (0185) — คำถามเป็นการ์ดเรียงลงมา กดการ์ดไหนแก้การ์ดนั้น · แถบเพิ่มด้านข้าง · แท็บคำตอบและตั้งค่า · ลองตอบในแผงขวา
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Camera, Copy, Eye, FileText, GripVertical, Heading, Image as ImageIcon, Loader2, Lock, Globe, Plus, Trash2, Type, Users, X } from "lucide-react";
import { Button, Drawer } from "@/components/ui";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { lazyView } from "@/components/ui/lazy-view";
import { useToast } from "@/components/toast-host";
import { GlassTabs } from "@/components/work/count-shared";
import { useL } from "@/lib/i18n/provider";
import { CONTENT, METRICS, SCORED, TEXT_FORMATS, asks, cleanFields, photoable, scoreOf, wantsPhoto, WIDTHS, given, type Answers, type FieldType, type FormField, type FormFile, type FormStyle, type TextFormat, type Visibility } from "@/lib/forms";
import { unset } from "@/lib/form-calc";
import { sampleAuto, sampleFields, sampleReport } from "@/lib/form-result";
import { bkkToday } from "@/lib/count-schedule";
import { FixedEditor, FormulaEditor, type BranchRef } from "./formula-editor";
import { DailyFill, belowSheet } from "./daily-fill";
import { COUNT_SLOTS, SLOTS, type Slot } from "@/lib/daily-report";
import type { Person } from "./access-editor";
import { slotText } from "./daily-text";
import { FormBody } from "./form-body";
import { formBody, type BuilderTab, type Draft } from "./form-draft";
import { FormSettings } from "./form-settings";
import { StarterRows } from "./forms-gallery";
import { TypeIcon, TypeMenu, TypePicker } from "./form-types";
import { uuidv4 } from "@/lib/uuid";
import { api, assetUrl, cloneField, errText, formatText, guessType, metricText, newField, shrink, typeText, visText } from "./form-text";

const ResultPreview = lazyView(() => import("./result-preview").then((m) => m.ResultPreview));
const CellSetup = lazyView(() => import("./cell-setup").then((m) => m.CellSetup));
const FormPeople = lazyView(() => import("./form-people").then((m) => m.FormPeople));
const FormResponses = lazyView(() => import("./form-responses").then((m) => m.FormResponses));

const VIS_ICON = { me: Lock, team: Users, public: Globe };
/** ข้อรูปรวมของทั้งงาน (ตั้งจากการ์ดหัวฟอร์ม) */
const JOB_PHOTOS = "job_photos";
/** เงื่อนไขการแสดง (รวมรูปแบบเดิม "เมื่อไม่ผ่าน") */
const condOf = (f: FormField) => (f.show_if_fail ? { id: f.show_if_fail, v: "fail" } : f.show_if);
const uncond = (f: FormField): FormField => ({ ...f, show_if: undefined, show_if_fail: undefined });

export function FormBuilder({ draft: d, set, brands, branches, people, central, share, canPublish, tab: tab0 = "questions", onClose, onSaved }: {
  branches: BranchRef[]; people: Person[]; draft: Draft; set: (d: Draft) => void; brands: { id: string; name: string }[]; central: boolean; /** ฐานลง 0185 แล้ว */ share: boolean; canPublish: boolean; tab?: BuilderTab; onClose: () => void;
  /** stay = อยู่หน้านี้ต่อ (เพิ่งเปิดเป็นสาธารณะ ต้องได้ลิงก์) */ onSaved: (id: string, stay: boolean) => Promise<void> | void;
}) {
  const L = useL(), toast = useToast(), [tab, setTab] = useState<BuilderTab>(tab0 === "questions" && d.layout === "daily_sales" ? "cells" : tab0), [on, setOn] = useState<string | null>("title"), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [tryOn, setTryOn] = useState(false), [seeOn, setSeeOn] = useState(false), [wide, setWide] = useState(false), [tryA, setTryA] = useState<Answers>({}), [tryF, setTryF] = useState<FormFile[]>([]), [leave, setLeave] = useState(false), [up, setUp] = useState<string | null>(null);
  const [saved, setSaved] = useState(() => JSON.stringify(formBody(d, d.fields))), dirty = JSON.stringify(formBody(d, d.fields)) !== saved, file = useRef<HTMLInputElement>(null), into = useRef<string>("new"), addBtn = useRef<HTMLButtonElement>(null), [menu, setMenu] = useState(false), [drag, setDrag] = useState<{ id: string; over: number } | null>(null);
  useEffect(() => { setSaved(JSON.stringify(formBody(d, d.fields))); /* โหลดฉบับที่บันทึกแล้วเข้ามาใหม่ */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.id, d.version]);
  // จอกว้าง: ตัวอย่างผลลัพธ์อยู่ข้างคำถาม · จอแคบ: เปิดเป็นแผงขวา (สร้างครั้งละที่เดียว)
  useEffect(() => { const q = window.matchMedia("(min-width: 1280px)"), go = () => { setWide(q.matches); if (q.matches) setSeeOn(false); }; go(); q.addEventListener("change", go); return () => q.removeEventListener("change", go); }, []);
  const fields = d.fields, put = (list: FormField[]) => set({ ...d, fields: list }), at = fields.findIndex((f) => f.id === on);
  const edit = (id: string, p: Partial<FormField>) => put(fields.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const focus = (id: string) => { setOn(id); setTimeout(() => { const e = document.getElementById(`fb-${id}`); e?.focus({ preventScroll: true }); e?.closest("li")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 40); };
  const able = fields.filter(photoable), allPhoto = able.length > 0 && able.every((f) => f.photo_must), jobPhoto = fields.find((f) => f.id === JOB_PHOTOS);
  const add = (t: FieldType, more: Partial<FormField> = {}) => { const f = { ...newField(t), ...(allPhoto && photoable({ type: t }) ? { photo_must: true } : {}), ...more, ...(t === "auto" ? { label: metricText("sales", L) } : {}) }, i = at < 0 ? fields.length : at + 1, a = [...fields]; a.splice(i, 0, f); put(a); focus(f.id); };
  const move = (from: number, to: number) => { if (to < 0 || to >= fields.length || from === to) return; const a = [...fields], [x] = a.splice(from, 1); a.splice(to, 0, x); put(a); };
  const remove = (id: string) => { const i = fields.findIndex((f) => f.id === id); put(fields.filter((f) => f.id !== id).map((f) => (condOf(f)?.id === id ? uncond(f) : f))); setOn(fields[i + 1]?.id ?? fields[i - 1]?.id ?? "title"); };
  const change = (id: string, t: FieldType, format?: TextFormat) => put(fields.map((f) => {
    if (f.id !== id) return condOf(f)?.id === id ? uncond(f) : f;
    const n = newField(t), numeric = ["number", "fixed", "calc"].includes(t), keep = { w: f.w, ...(f.cell && numeric ? { cell: f.cell, pct: f.pct } : {}), ...(f.slot && (COUNT_SLOTS.includes(f.slot) ? numeric : ["text", "list", "choice", "fixed"].includes(t)) ? { slot: f.slot, ...(t === "fixed" && !COUNT_SLOTS.includes(f.slot) ? { words: true } : {}) } : {}) }, opts = ["choice", "multi"].includes(t) && ["choice", "multi"].includes(f.type);
    return { ...n, ...keep, id, label: f.label || n.label, help: f.help, image: f.image, show_if: f.show_if, show_if_fail: f.show_if_fail, ...(opts ? { options: f.options, other: f.other } : {}), ...(asks({ type: t }) ? { required: f.required ?? true } : {}), ...(photoable({ type: t }) && f.photo_must ? { photo_must: true, photo_min: f.photo_min } : {}), ...(format ? { format } : {}), ...(t === "auto" ? { label: metricText("sales", L) } : {}) };
  }));
  const pickImage = (target: string) => { into.current = target; file.current?.click(); };
  const upload = async (f: File) => {
    const t = into.current; setUp(t);
    try { const fd = new FormData(); fd.set("file", await shrink(f)); const { name } = await api<{ name: string }>("/api/forms/asset", fd); if (t === "cover") set({ ...d, cover: name }); else if (t === "new") add("image", { image: name }); else edit(t, { image: name }); }
    catch (e) { toast.push({ tone: "danger", title: L("ใส่รูปไม่สำเร็จ", "Couldn't add image", "图片添加失败"), body: errText(e) }); } finally { setUp(null); }
  };
  const day = bkkToday(), known = useMemo(() => sampleAuto(sampleFields(fields), tryA, day), [fields, tryA, day]), lacking = fields.filter(unset), brandName = brands.find((b) => b.id === d.brand_id)?.name ?? "";
  const s = useMemo(() => scoreOf(fields, tryA, d.pass_pct), [fields, d.pass_pct, tryA]);
  const save = async () => {
    setErr("");
    try {
      if (d.name.trim().length < 2) { setTab("questions"); setOn("title"); throw new Error(L("ตั้งชื่อแบบฟอร์มก่อน", "Name the form first", "请先命名表单")); }
      const list = cleanFields(fields, d.layout, d.visibility); setBusy(true);
      const r = await api<{ id: string }>("/api/forms", { action: "form_save", form: formBody(d, list) }), stay = d.visibility === "public" && !d.public_token;
      toast.push({ tone: "ok", title: L("บันทึกแบบฟอร์มแล้ว", "Form saved", "表单已保存") }); await onSaved(r.id, stay); if (stay) setTab("settings");
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const back = <button type="button" onClick={() => (dirty && (d.id || fields.length) ? setLeave(true) : onClose())} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink h-9"><ArrowLeft size={15} />{L("แบบฟอร์มทั้งหมด", "All forms", "全部表单")}</button>;
  if (!d.id && !fields.length) return (
    <div className="space-y-4">{back}
      <div><h2 className="text-[18px] font-semibold">{L("เริ่มจากแบบไหน", "Start from", "从哪里开始")}</h2><p className="text-[13px] text-muted">{L("เลือกแล้วแก้ได้ทุกข้อ", "Everything can be changed afterwards", "选择后每项均可修改")}</p></div>
      <StarterRows pick={(t) => { set({ ...d, name: t.name, description: "", fields: t.fields, layout: t.layout ?? "standard", style: t.style ?? "form" }); setOn("title"); setTab(t.layout === "daily_sales" ? "cells" : "questions"); }} blank={() => add("text", { format: "short" })} />
    </div>
  );
  const V = VIS_ICON[d.visibility], tools = [
    { k: "text", label: L("เพิ่มข้อความหรือคำอธิบาย", "Add a text block", "添加说明文字"), icon: <Type size={17} />, go: () => add("note") },
    { k: "image", label: L("เพิ่มรูปภาพ", "Add an image", "添加图片"), icon: up === "new" ? <Loader2 size={17} className="animate-spin" /> : <ImageIcon size={17} />, go: () => pickImage("new") },
    { k: "section", label: L("เพิ่มหัวข้อ", "Add a heading", "添加标题"), icon: <Heading size={17} />, go: () => add("section") },
  ];
  const result = <ResultPreview d={d} answers={tryA} files={tryF} brand={brandName} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {back}
        <GlassTabs size="sm" value={tab} onChange={setTab} items={[...(d.layout === "daily_sales" ? [{ key: "cells" as const, label: L("จัดช่องบนใบ", "Cells on the sheet", "单元格设置"), "data-guide": "form-tab-cells" }] : []), { key: "questions", label: L("คำถาม", "Questions", "问题"), "data-guide": "form-tab-questions" }, ...(d.id ? [{ key: "responses" as const, label: L("คำตอบ", "Responses", "回复"), "data-guide": "form-tab-responses" }, { key: "people" as const, label: L("คนที่เกี่ยวข้อง", "People", "相关人员"), "data-guide": "form-tab-people" }] : []), { key: "settings", label: L("ตั้งค่าและแชร์", "Settings and sharing", "设置与分享"), "data-guide": "form-tab-settings" }]} />
        <span className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => setTab("settings")} title={L("ใครใช้ฟอร์มนี้ได้", "Who can use this form", "谁可使用此表单")} className="inline-flex items-center gap-1.5 h-9 rounded-full border border-line bg-surface px-3 text-[12.5px] hover:bg-surface2"><V size={14} aria-hidden />{visText(d.visibility, L)}</button>
          {tab === "questions" && !wide ? <Button size="sm" data-guide="form-result-preview" onClick={() => setSeeOn(true)}><FileText size={14} />{L("ดูผลลัพธ์", "See result", "查看结果")}</Button> : null}
          <Button size="sm" data-guide="form-preview" onClick={() => setTryOn(true)}><Eye size={14} />{L("ลองตอบ", "Try it", "试答")}</Button>
          <Button size="sm" variant="primary" data-guide="form-save" loading={busy} disabled={!dirty && !!d.id} onClick={() => void save()}>{dirty || !d.id ? L("บันทึก", "Save", "保存") : L("บันทึกแล้ว", "Saved", "已保存")}</Button>
        </span>
      </div>
      {leave ? <div role="alert" className="flex flex-wrap items-center gap-2 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-[13.5px]"><span className="flex-1 min-w-[200px]">{L("ยังไม่ได้บันทึกที่แก้ไว้", "You have unsaved changes", "有未保存的修改")}</span><Button size="sm" onClick={() => setLeave(false)}>{L("แก้ต่อ", "Keep editing", "继续编辑")}</Button><Button size="sm" variant="danger" onClick={onClose}>{L("ออกโดยไม่บันทึก", "Leave without saving", "不保存并离开")}</Button></div> : null}
      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[13px] text-danger">{err}</p> : null}
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />

      {d.from && !d.id ? <p className="text-[13px]">{L("ทำจากเทมเพลต", "Based on the template", "基于模板")} <b className="font-medium">{d.from.name}</b> <span className="text-muted">{L("แก้ได้ทุกอย่างโดยเทมเพลตเดิมไม่เปลี่ยน", "Change anything; the template stays as it is", "可随意修改，原模板不变")}</span></p> : null}
      {lacking.length && (tab === "cells" || tab === "questions") ? <p data-guide="form-unset" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]"><span className="text-warn">{L(`ยังไม่ได้ใส่ค่าที่หัวหน้าตั้ง ${lacking.length} ช่อง`, `${lacking.length} manager value(s) not entered yet`, `还有 ${lacking.length} 个主管值未填`)}:</span>{lacking.slice(0, 6).map((f) => <button key={f.id} type="button" onClick={() => { setTab("questions"); focus(f.id); }} className="underline underline-offset-2 hover:text-brand">{f.label || "—"}</button>)}</p> : null}
      {tab === "cells" || tab === "questions" ? <StylePick d={d} set={set} /> : null}
      {tab === "cells" ? <CellSetup d={d} set={set} brand={brandName} branches={branches} openQuestion={(id) => { setTab("questions"); focus(id); }} /> : null}
      {tab === "people" && d.id ? <FormPeople id={d.id} setup={() => setTab("settings")} /> : null}
      {tab === "settings" ? <FormSettings d={d} set={set} brands={brands} people={people} central={central} share={share} canPublish={canPublish} dirty={dirty} /> : null}
      {tab === "responses" && d.id ? <FormResponses id={d.id} name={d.name} version={d.version} dirty={dirty} /> : null}
      {tab === "questions" ? (
        <div className="xl:grid xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-7 xl:items-start">
        <div className="mx-auto max-w-[830px] w-full min-w-0 flex items-start gap-3 pb-20 sm:pb-6">
          <ol data-guide="form-questions" className="flex-1 min-w-0 space-y-2.5">
            <li className={`rounded-[22px] bg-surface overflow-hidden transition-shadow ${on === "title" ? "shadow-[0_14px_36px_-20px_rgb(var(--c-ink)/.4)] ring-1 ring-ink/[.08]" : ""}`} onFocusCapture={() => setOn("title")} onClick={() => setOn("title")}>
              {d.cover ? <div className="relative">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={assetUrl(d.cover)} alt="" className="w-full aspect-[4/1] object-cover" /><button type="button" aria-label={L("เอารูปหัวฟอร์มออก", "Remove header image", "移除页眉图片")} onClick={() => set({ ...d, cover: null })} className="absolute top-2 right-2 w-9 h-9 grid place-items-center rounded-full bg-black/55 text-white"><X size={15} /></button></div> : null}
              <div className="px-5 py-4 space-y-1">
                <input value={d.name} maxLength={120} onChange={(e) => set({ ...d, name: e.target.value })} aria-label={L("ชื่อแบบฟอร์ม", "Form name", "表单名称")} placeholder={L("ชื่อแบบฟอร์ม", "Form name", "表单名称")} className="w-full bg-transparent outline-none text-[24px] font-semibold border-b border-transparent focus:border-brand pb-1" />
                <Grow value={d.description} max={500} set={(description) => set({ ...d, description })} label={L("คำอธิบายให้คนกรอก", "Instructions", "填写说明")} className="text-[14px]" />
                {share && !d.cover ? <button type="button" onClick={() => pickImage("cover")} className="inline-flex items-center gap-1.5 h-9 text-[12.5px] text-muted hover:text-ink">{up === "cover" ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}{L("ใส่รูปหัวฟอร์ม", "Add a header image", "添加页眉图片")}</button> : null}
                <fieldset data-guide="form-photo-all" disabled={d.visibility === "public"} className="flex flex-wrap items-center gap-x-6 gap-y-1 pt-2 text-[13px]"><legend className="sr-only">{L("รูปถ่ายของทั้งฟอร์ม", "Photos for the whole form", "整份表单的照片")}</legend>
                  <Switch on={!!jobPhoto} set={(v) => put(v ? [...fields, { ...newField("photo"), id: JOB_PHOTOS, label: L("รูปภาพของงานนี้", "Photos of this job", "本次任务照片") }] : fields.filter((f) => f.id !== JOB_PHOTOS))}>{L("งานนี้ต้องถ่ายรูป", "This job needs photos", "此任务需拍照")}</Switch>
                  {jobPhoto ? <MinPhotos value={jobPhoto.photo_min} set={(photo_min) => edit(JOB_PHOTOS, { photo_min, required: true })} /> : null}
                  <Switch on={allPhoto} disabled={!able.length} set={(v) => put(fields.map((f) => (photoable(f) ? { ...f, photo_must: v || undefined, photo_min: v ? f.photo_min : undefined } : f)))}>{L("ทุกข้อต้องถ่ายรูป", "Every question needs a photo", "每题都需拍照")}</Switch>
                  {d.visibility === "public" ? <span className="basis-full text-[12.5px] text-muted">{L("ฟอร์มสาธารณะแนบรูปไม่ได้", "Public forms can't take photos", "公开表单不支持照片")}</span> : null}
                </fieldset>
                {d.layout === "daily_sales" ? <p className="text-[12.5px] text-muted">{L("ส่งแล้วได้ใบ Daily Sales Report โหลดเป็นรูป PDF หรือ Excel", "Submitting creates a Daily Sales Report to download as image, PDF or Excel", "提交后生成每日销售报告，可下载图片、PDF 或 Excel")}</p> : null}
              </div>
            </li>
            {fields.map((f, i) => {
              const active = on === f.id, no = fields.slice(0, i).filter(asks).length;
              return (
                <li key={f.id} onDragOver={(e) => { if (drag) { e.preventDefault(); if (drag.over !== i) setDrag({ ...drag, over: i }); } }} onDrop={(e) => { if (drag) { e.preventDefault(); move(fields.findIndex((x) => x.id === drag.id), i); setDrag(null); } }}
                  className={`group relative rounded-[22px] bg-surface transition-shadow ${active ? "shadow-[0_14px_36px_-20px_rgb(var(--c-ink)/.4)] ring-1 ring-ink/[.08]" : drag?.over === i && drag.id !== f.id ? "ring-2 ring-brand" : "hover:ring-1 hover:ring-ink/[.08]"} ${drag?.id === f.id ? "opacity-40" : ""}`}>
                  <span draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", f.id); setDrag({ id: f.id, over: i }); }} onDragEnd={() => setDrag(null)} title={L("ลากเพื่อย้าย", "Drag to move", "拖动排序")} className={`absolute left-1/2 -translate-x-1/2 top-0.5 cursor-grab text-muted/60 ${active ? "" : "opacity-0 group-hover:opacity-100"}`}><GripVertical size={15} className="rotate-90" aria-hidden /></span>
                  {active ? <Editor f={f} i={i} d={d} branches={branches} edit={(p) => edit(f.id, p)} setAll={put} change={(t, fm) => change(f.id, t, fm)} image={() => pickImage(f.id)} uploading={up === f.id} move={(k) => move(i, i + k)} copy={() => { const a = [...fields], c = cloneField(f); a.splice(i + 1, 0, c); put(a); focus(c.id); }} remove={() => remove(f.id)} />
                    : <div role="button" tabIndex={0} aria-label={L(`แก้ข้อ ${f.label || typeText(f.type, L)}`, `Edit ${f.label || typeText(f.type, L)}`, `编辑 ${f.label || typeText(f.type, L)}`)} onClick={() => focus(f.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focus(f.id); } }} className="block w-full text-left cursor-pointer rounded-[22px] px-5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-brand">
                      <div className="pointer-events-none select-none" aria-hidden ref={(e) => e?.setAttribute("inert", "")}><Still f={f} n={no} auto={known} /></div></div>}
                </li>);
            })}
            <li data-guide="form-add"><button ref={addBtn} type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => { setOn(fields[fields.length - 1]?.id ?? "title"); setMenu((v) => !v); }} className="w-full h-12 rounded-2xl border border-dashed border-line text-[13.5px] text-muted hover:text-ink hover:border-brand/50 inline-flex items-center justify-center gap-2"><Plus size={16} />{L("เพิ่มคำถาม", "Add a question", "添加问题")}</button>
              <AnchoredPopover open={menu} anchor={addBtn} onClose={() => setMenu(false)} width={300} label={L("เพิ่มคำถาม", "Add a question", "添加问题")}><TypeMenu vis={d.visibility} pick={(t) => { setMenu(false); if (t === "image") pickImage("new"); else add(t); }} /></AnchoredPopover></li>
          </ol>
          <div role="toolbar" aria-label={L("เพิ่มลงในฟอร์ม", "Add to form", "添加到表单")} className="fixed bottom-3 inset-x-3 z-20 flex justify-center sm:static sm:block sm:sticky sm:top-4 sm:shrink-0"><div className="flex sm:flex-col gap-1 rounded-2xl border border-line bg-surface shadow-lg sm:shadow-sm p-1">
            <ToolBtn label={L("เพิ่มคำถามต่อจากข้อนี้", "Add a question below", "在下方添加问题")} onClick={() => add("text", { format: "short" })}><Plus size={18} /></ToolBtn>
            {tools.map((t) => <ToolBtn key={t.k} label={t.label} disabled={t.k === "image" && (!share || !!up)} onClick={t.go}>{t.icon}</ToolBtn>)}
          </div></div>
        </div>
        {wide ? <aside data-guide="form-result-preview" aria-label={L("ตัวอย่างผลลัพธ์", "Result preview", "结果预览")} className="sticky top-4 min-w-0 max-h-[calc(100dvh-2rem)] overflow-y-auto space-y-3 pb-4"><h3 className="text-[15px] font-semibold">{L("ผลลัพธ์หลังส่งฟอร์ม", "What you get after submitting", "提交后的结果")}</h3>{result}</aside> : null}
        </div>) : null}
      <Drawer open={seeOn && !wide} onClose={() => setSeeOn(false)} width="xl" sizeKey="form-sheet" title={L("ผลลัพธ์หลังส่งฟอร์ม", "What you get after submitting", "提交后的结果")}><div className="p-4 sm:p-5">{seeOn ? result : null}</div></Drawer>

      <Drawer open={tryOn} onClose={() => setTryOn(false)} width={d.style === "sheet" ? "xl" : "lg"} sizeKey={d.style === "sheet" ? "form-sheet" : "form"} title={L("ลองตอบ", "Try it", "试答")} subtitle={L("เห็นเหมือนคนกรอก คำตอบและรูปไม่ถูกบันทึก", "What people will see. Nothing is saved.", "与填写者所见相同，答案不会保存")} footer={<div className="flex w-full items-center gap-3 text-[13px]">{s.pct !== null ? <b className={`tnum ${s.passed ? "text-ok" : "text-danger"}`}>{s.pct}% {s.passed ? L("ผ่าน", "pass", "合格") : L("ไม่ผ่าน", "fail", "不合格")}</b> : null}<Button size="sm" className="ml-auto" onClick={() => { tryF.forEach((x) => x.url && URL.revokeObjectURL(x.url)); setTryF([]); setTryA({}); }}>{L("ล้างคำตอบ", "Clear answers", "清空答案")}</Button></div>}>
        <div className="p-5 sm:p-7 space-y-3">{d.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={assetUrl(d.cover)} alt="" className="w-full aspect-[4/1] object-cover rounded-2xl" /> : null}<p className="text-[19px] font-semibold">{d.name || "—"}</p>{d.description ? <p className="text-[13.5px] whitespace-pre-wrap">{d.description}</p> : null}
          <div className="pt-5 space-y-6">{d.layout === "daily_sales" && d.style === "sheet" ? <DailyFill fields={sampleFields(fields)} answers={tryA} base={sampleReport(day, brandName, L)} onAnswer={(k, a) => setTryA((x) => ({ ...x, [k]: a }))} /> : null}<FormBody auto={known} grid={d.style === "sheet" && d.layout === "standard"} fields={(d.layout === "daily_sales" && d.style === "sheet" ? fields.filter(belowSheet) : fields).map((f) => ({ ...f, label: f.label || (CONTENT.includes(f.type) ? "" : "…") }))} answers={tryA} files={tryF} people={people} noNote={d.visibility === "public"}
            onUpload={d.visibility === "public" ? undefined : (k, l) => { const x = l.map((f) => ({ id: uuidv4(), field_id: k, url: URL.createObjectURL(f), name: f.name, by: null, at: "", mine: true })); setTryF((y) => [...y, ...x]); setTryA((y) => ({ ...y, [k]: { ...y[k], files: [...(y[k]?.files ?? []), ...x.map((z) => z.id)] } })); }}
            onRemove={(x) => { if (x.url) URL.revokeObjectURL(x.url); setTryF((y) => y.filter((z) => z.id !== x.id)); setTryA((y) => ({ ...y, [x.field_id]: { ...y[x.field_id], files: y[x.field_id]?.files?.filter((z) => z !== x.id) } })); }} onAnswer={(k, a) => setTryA((x) => ({ ...x, [k]: a }))} /></div></div>
      </Drawer>
    </div>
  );
}

/** การ์ดที่ไม่ได้แก้อยู่: หน้าตาเดียวกับตอนกรอก */
function Still({ f, n, auto }: { f: FormField; n: number; auto: Record<string, number | string | null> }) {
  const L = useL(), c = condOf(f);
  return <div><FormBody fields={[{ ...uncond(f), label: f.label || (f.type === "note" && f.help ? "" : f.type === "image" && f.image ? "" : L(`(ยังไม่ได้พิมพ์${CONTENT.includes(f.type) ? "ข้อความ" : "คำถาม"})`, "(untitled)", "（未填写）")) }]} answers={{}} auto={auto} from={n} still />{c ? <p className="pt-2 text-[12px] text-muted">{L("แสดงเมื่อตอบข้อก่อนหน้าตามเงื่อนไข", "Shown only when an earlier answer matches", "仅在前面答案符合条件时显示")}</p> : null}</div>;
}

function Editor({ f, i, d, branches, edit, setAll, change, image, uploading, move, copy, remove }: { f: FormField; i: number; d: Draft; branches: BranchRef[]; edit: (p: Partial<FormField>) => void; setAll: (l: FormField[]) => void; change: (t: FieldType, fm?: TextFormat) => void; image: () => void; uploading: boolean; move: (k: 1 | -1) => void; copy: () => void; remove: () => void }) {
  const L = useL(), content = CONTENT.includes(f.type), [seen, setSeen] = useState(""), g = !content && !given(f) ? guessType(f.label) : null, fmNow = f.type === "text" ? f.format : undefined;
  // แนะนำเฉพาะตอนยังเป็นข้อความธรรมดา (ยังไม่ได้เลือกชนิดเอง)
  const tip = g && f.type === "text" && (!f.format || f.format === "short") && !(g.type === f.type && g.format === fmNow) && seen !== `${g.type}${g.format ?? ""}` && !(d.visibility === "public" && ["person", "photo", "auto"].includes(g.type)) ? g : null;
  const prev = d.fields.slice(0, i).filter((x) => x.type === "check" || ((x.type === "choice" || x.type === "multi") && x.options?.some(Boolean))), c = condOf(f), rename = (k: number, v: string) => { const old = f.options![k], options = f.options!.map((o, j) => (j === k ? v : o)); setAll(d.fields.map((x) => (x.id === f.id ? { ...x, options } : x.show_if?.id === f.id && x.show_if.v === old ? { ...x, show_if: { id: f.id, v } } : x))); };
  return (
    <div className="px-4 pt-5 pb-2.5 space-y-3">
      <div className="flex flex-wrap items-start gap-2">
        <input id={`fb-${f.id}`} value={f.label} maxLength={200} onChange={(e) => edit({ label: e.target.value })} placeholder={f.type === "section" ? L("ชื่อหัวข้อ", "Heading", "标题") : f.type === "note" ? L("หัวเรื่อง (ไม่บังคับ)", "Title (optional)", "标题（可选）") : f.type === "image" ? L("คำบรรยายรูป (ไม่บังคับ)", "Caption (optional)", "图片说明（可选）") : L("พิมพ์คำถาม", "Type your question", "输入问题")} aria-label={L(`ข้อ ${i + 1}`, `Item ${i + 1}`, `第 ${i + 1} 项`)}
          className={`flex-1 min-w-[200px] h-10 px-3 rounded-t-lg bg-surface2/70 border-b-2 border-line focus:border-brand outline-none ${f.type === "section" ? "text-[16px] font-semibold" : "text-[15px]"}`} />
        {f.type !== "image" ? <IconBtn label={f.image ? L("เปลี่ยนรูปประกอบ", "Change image", "更换图片") : L("ใส่รูปประกอบ", "Add an image", "添加图片")} disabled={uploading} onClick={image}>{uploading ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}</IconBtn> : null}
        {f.type !== "image" ? <TypePicker value={f.type} vis={d.visibility} onChange={(t) => change(t)} /> : null}
      </div>
      {tip ? <p className="flex flex-wrap items-center gap-2 text-[12.5px]"><span className="text-muted">{L("คำถามนี้น่าจะตอบเป็น", "This looks like a", "此问题适合")}</span><button type="button" data-guide="form-suggest" onClick={() => change(tip.type, tip.format)} className="inline-flex items-center gap-1.5 h-8 rounded-full border border-brand/50 px-3 text-brand hover:bg-brand/5"><TypeIcon t={tip.type} size={14} />{tip.format ? formatText(tip.format, L) : typeText(tip.type, L)}</button><button type="button" onClick={() => setSeen(`${tip.type}${tip.format ?? ""}`)} className="h-8 px-1.5 text-muted hover:text-ink">{L("ไม่ใช่", "No", "不是")}</button></p> : null}
      {f.image ? <div className="relative inline-block">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={assetUrl(f.image)} alt="" className="max-h-[260px] max-w-full rounded-xl border border-line" />{f.type === "image" ? <button type="button" onClick={image} disabled={uploading} className="absolute bottom-2 right-2 h-9 px-3 rounded-full bg-black/60 text-white text-[12.5px]">{L("เปลี่ยนรูป", "Change", "更换")}</button> : <button type="button" aria-label={L("เอารูปออก", "Remove image", "移除图片")} onClick={() => edit({ image: undefined })} className="absolute top-2 right-2 w-8 h-8 grid place-items-center rounded-full bg-black/55 text-white"><X size={14} /></button>}</div> : null}
      {f.type !== "auto" && f.type !== "image" ? <Grow value={f.help ?? ""} max={f.type === "note" ? 2000 : 300} set={(help) => edit({ help })} label={f.type === "note" ? L("ข้อความที่อยากบอกคนกรอก", "What people should read", "想告诉填写者的内容") : L("คำอธิบายเพิ่มเติม (ไม่บังคับ)", "More detail (optional)", "补充说明（可选）")} className="text-[13.5px]" /> : null}

      {f.type === "choice" || f.type === "multi" ? <OptionList f={f} rename={rename} set={(options) => edit({ options })} /> : null}
      {f.type === "fixed" ? <FixedEditor key={f.id} f={f} set={edit} branches={branches} brand={d.brand_id} /> : null}
      {f.type === "calc" ? <FormulaEditor key={f.id} f={f} fields={d.fields} set={edit} /> : null}
      {!content ? <div className="grid sm:grid-cols-2 gap-x-5 gap-y-2.5 text-[13px]">
        {f.type === "choice" ? <Tick on={!!f.dropdown} set={(v) => edit({ dropdown: v || undefined })}>{L("แสดงเป็นรายการเลื่อนลง", "Show as a dropdown", "显示为下拉列表")}</Tick> : null}
        {f.type === "choice" || f.type === "multi" ? <Tick on={!!f.other} set={(v) => edit({ other: v || undefined })}>{L("ให้พิมพ์คำตอบอื่นได้", "Allow “Other”", "允许填写「其他」")}</Tick> : null}
        {f.type === "text" ? <label className="flex items-center gap-2">{L("รูปแบบ", "Format", "格式")}<select value={f.format ?? ""} onChange={(e) => edit({ format: (e.target.value || undefined) as TextFormat | undefined })} className="input h-9 flex-1 min-w-0"><option value="">{formatText(undefined, L)}</option>{TEXT_FORMATS.map((k) => <option key={k} value={k}>{formatText(k, L)}</option>)}</select></label> : null}
        {f.type === "date" ? <Tick on={f.prefill === "today"} set={(v) => edit({ prefill: v ? "today" : undefined })}>{L("ใส่วันของงานให้ก่อน", "Start with the task's date", "默认填入任务日期")}</Tick> : null}
        {f.type === "person" ? <Tick on={f.prefill === "me"} set={(v) => edit({ prefill: v ? "me" : undefined })}>{L("ใส่ชื่อคนกรอกให้ก่อน", "Start with the person filling it in", "默认填入填写人")}</Tick> : null}
        {f.type === "check" ? <Tick on={!!f.critical} set={(v) => edit({ critical: v })}>{L("ข้อสำคัญ ไม่ผ่านข้อนี้ = ไม่ผ่านทั้งฟอร์ม", "Critical: failing it fails the form", "关键项：不合格则整表不合格")}</Tick> : null}
        {SCORED.includes(f.type) ? <label className="flex items-center gap-2">{L("น้ำหนักคะแนน", "Weight", "权重")}<input type="number" min={0} max={100} value={f.weight ?? 1} onChange={(e) => edit({ weight: Number(e.target.value) })} className="input h-9 w-20 tnum" /></label> : null}
        {f.type === "score" ? <label className="flex items-center gap-2">{L("คะแนนเต็ม", "Out of", "满分")}<select value={f.max ?? 5} onChange={(e) => edit({ max: Number(e.target.value) })} className="input h-9 w-20">{[3, 4, 5, 10].map((v) => <option key={v}>{v}</option>)}</select></label> : null}
        {f.type === "number" ? <label className="flex items-center gap-2">{L("หน่วย", "Unit", "单位")}<input value={f.unit ?? ""} maxLength={20} onChange={(e) => edit({ unit: e.target.value })} className="input h-9 w-28" /></label> : null}
        {d.style === "sheet" && d.layout === "standard" ? <label className="flex items-center gap-2">{L("ความกว้างช่อง", "Cell width", "单元格宽度")}<select data-guide="form-width" value={f.w ?? 6} onChange={(e) => edit({ w: Number(e.target.value) === 6 ? undefined : Number(e.target.value) })} className="input h-9 flex-1 min-w-0">{WIDTHS.map((w) => <option key={w} value={w}>{({ 2: L("1 ใน 3 ของแถว", "A third of the row", "三分之一行"), 3: L("ครึ่งแถว", "Half the row", "半行"), 4: L("2 ใน 3 ของแถว", "Two thirds of the row", "三分之二行"), 6: L("เต็มแถว", "Full row", "整行") })[w]}</option>)}</select></label> : null}
        {d.layout === "daily_sales" && !f.cell && ["number", "text", "list", "choice", "fixed", "calc"].includes(f.type) ? <label className="flex items-center gap-2">{L("ช่องในใบรายงาน", "Report cell", "报告单元格")}<select value={f.slot ?? ""} onChange={(e) => edit({ slot: (e.target.value || undefined) as Slot | undefined })} className="input h-9 flex-1 min-w-0"><option value="">{L("ต่อท้ายใบ", "At the end", "放在末尾")}</option>{SLOTS.filter((s) => (COUNT_SLOTS.includes(s) ? f.type === "number" || f.type === "calc" || (f.type === "fixed" && !f.words) : f.type !== "calc" && (f.type !== "fixed" || f.words)) && !d.fields.some((x) => x.id !== f.id && x.slot === s)).map((s) => <option key={s} value={s}>{slotText(s, L)}</option>)}</select></label> : null}
        {f.type === "number" && d.visibility !== "public" ? <label className="flex items-center gap-2">{L("ตั้งต้นจาก", "Start with", "初始值")}<select value={f.prefill ?? ""} onChange={(e) => edit({ prefill: (e.target.value || undefined) as FormField["prefill"] })} className="input h-9 flex-1 min-w-0"><option value="">{L("ว่าง", "Blank", "空白")}</option><option value="visits">{L("ลูกค้าที่แตะบันทึกวันนั้น", "Visitors logged that day", "当日登记客流")}</option><option value="looking">{L("คนที่มาดูเฉย ๆ", "Just looking", "随便看看")}</option></select></label> : null}
        {f.type === "list" && d.visibility !== "public" ? <Tick on={f.prefill === "lost"} set={(v) => edit({ prefill: v ? "lost" : undefined })}>{L("ตั้งต้นจากเหตุผลที่แตะบันทึกไว้", "Start with the reasons logged that day", "以当日登记原因为初始值")}</Tick> : null}
        {f.type === "auto" ? <label className="flex items-center gap-2 sm:col-span-2">{L("ให้ระบบเติม", "Fill in", "自动填写")}<select value={f.metric} onChange={(e) => edit({ metric: e.target.value as FormField["metric"], label: metricText(e.target.value as (typeof METRICS)[number], L) })} className="input h-9">{METRICS.map((m) => <option key={m} value={m}>{metricText(m, L)}</option>)}</select></label> : null}
      </div> : null}
      {prev.length ? <label data-guide="form-condition" className="flex flex-wrap items-center gap-2 text-[13px]">{L("แสดงข้อนี้", "Show this", "显示条件")}<select value={c ? `${c.id}|${c.v}` : ""} onChange={(e) => { const [id, ...v] = e.target.value.split("|"); edit({ show_if_fail: undefined, show_if: id ? { id, v: v.join("|") } : undefined }); }} className="input h-9 flex-1 min-w-[200px]"><option value="">{L("เสมอ", "Always", "始终")}</option>{prev.map((p) => <optgroup key={p.id} label={L(`เมื่อ “${p.label || "—"}” ตอบว่า`, `When “${p.label || "—"}” is`, `当「${p.label || "—"}」为`)}>{(p.type === "check" ? [["fail", L("ไม่ผ่าน", "Fail", "不合格")], ["pass", L("ผ่าน", "Pass", "合格")], ["na", L("ไม่เกี่ยว", "N/A", "不适用")]] : (p.options ?? []).filter((o) => o.trim()).map((o) => [o, o])).map(([v, t]) => <option key={v} value={`${p.id}|${v}`}>{t} ({p.label.slice(0, 40) || "—"})</option>)}</optgroup>)}</select></label> : null}
      <div className="flex flex-wrap items-center justify-end gap-0.5 border-t border-line pt-2">
        {asks(f) && d.visibility !== "public" ? <span className="mr-auto flex flex-wrap items-center gap-2 text-[13px]"><Camera size={16} className={wantsPhoto(f) || f.photo_on_fail ? "text-brand" : "text-muted"} aria-hidden />
          {f.type === "photo" ? null : <select data-guide="form-photo" aria-label={L("รูปถ่ายของข้อนี้", "Photo for this question", "此题照片")} value={f.photo_must ? "must" : f.photo_on_fail ? "fail" : ""} onChange={(e) => { const v = e.target.value; edit({ photo_must: v === "must" || undefined, photo_on_fail: v === "fail" || undefined, photo_min: v === "must" ? f.photo_min : undefined, ...(v === "must" ? { required: true } : {}) }); }} className="input h-9 w-auto text-[13px]"><option value="">{L("แนบรูปได้ ไม่บังคับ", "Photo optional", "照片选填")}</option>{f.type === "check" ? <option value="fail">{L("ต้องถ่ายรูปเมื่อไม่ผ่าน", "Photo required if it fails", "不合格时必须拍照")}</option> : null}<option value="must">{L("ข้อนี้ต้องถ่ายรูป", "Photo required", "此题必须拍照")}</option></select>}
          {wantsPhoto(f) ? <MinPhotos value={f.photo_min} set={(photo_min) => edit({ photo_min })} /> : null}</span> : null}
        <IconBtn label={L("เลื่อนขึ้น", "Move up", "上移")} disabled={!i} onClick={() => move(-1)}><ArrowUp size={16} /></IconBtn><IconBtn label={L("เลื่อนลง", "Move down", "下移")} disabled={i === d.fields.length - 1} onClick={() => move(1)}><ArrowDown size={16} /></IconBtn>
        <IconBtn label={L("ทำซ้ำ", "Duplicate", "复制")} onClick={copy}><Copy size={16} /></IconBtn><IconBtn label={L("ลบ", "Delete", "删除")} onClick={remove}><Trash2 size={16} /></IconBtn>
        {asks(f) ? <span className="ml-2 pl-4 border-l border-line"><Switch on={!!f.required} set={(required) => edit({ required })}>{f.type === "photo" ? L("ต้องถ่ายรูป", "Photo required", "必须拍照") : L("ต้องตอบ", "Required", "必答")}</Switch></span> : null}
      </div>
    </div>
  );
}

/** หน้าตาตอนกรอกและในใบผลลัพธ์ (0186) */
function StylePick({ d, set }: { d: Draft; set: (d: Draft) => void }) {
  const L = useL(), daily = d.layout === "daily_sales", items: { k: FormStyle; t: string; a: string }[] = [
    { k: "form", t: L("เรียงเป็นข้อ", "One question at a time", "逐题排列"), a: L("แบบ Google Form", "Like a Google Form", "类似 Google 表单") },
    { k: "sheet", t: daily ? L("กรอกบนใบเลย", "Fill in on the sheet", "直接在单据上填写") : L("เป็นช่องแบบตาราง", "Boxes in a grid", "表格单元"), a: daily ? L("เหมือนใบ Daily Sales Report", "Looks like the report itself", "与报告外观一致") : L("หลายช่องต่อแถว เหมือนใบกระดาษ", "Several boxes per row, like paper", "每行多格，如纸质表") }];
  return <fieldset data-guide="form-style" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px]"><legend className="sr-only">{L("รูปแบบตอนกรอก", "How it's filled in", "填写方式")}</legend><span aria-hidden className="text-muted text-[13px]">{L("รูปแบบตอนกรอก", "How it's filled in", "填写方式")}</span>
    {items.map((x) => <label key={x.k} className="inline-flex items-center gap-2 cursor-pointer min-h-9"><input type="radio" name="form-style" checked={d.style === x.k} onChange={() => set({ ...d, style: x.k })} className="w-4 h-4 accent-[rgb(var(--c-brand))]" /><span className={d.style === x.k ? "font-medium" : ""}>{x.t}</span><span className="text-[12.5px] text-muted">{x.a}</span></label>)}</fieldset>;
}

/** ตัวเลือกทีละบรรทัด — Enter เพิ่ม · วางหลายบรรทัดได้ */
function OptionList({ f, rename, set }: { f: FormField; rename: (k: number, v: string) => void; set: (o: string[]) => void }) {
  const L = useL(), box = useRef<HTMLDivElement>(null), o = f.options ?? [], focus = (i: number) => setTimeout(() => box.current?.querySelectorAll("input")[i]?.focus(), 30), low = o.map((x) => x.trim().toLowerCase());
  return <div ref={box} className="space-y-1">{o.map((x, k) => <div key={k} className="flex items-center gap-2.5"><span aria-hidden className={`w-[17px] h-[17px] shrink-0 border-[1.5px] border-muted/60 ${f.type === "multi" ? "rounded-[5px]" : "rounded-full"}`} />
    <input value={x} maxLength={80} aria-label={L(`ตัวเลือก ${k + 1}`, `Option ${k + 1}`, `选项 ${k + 1}`)} placeholder={L(`ตัวเลือก ${k + 1}`, `Option ${k + 1}`, `选项 ${k + 1}`)} onChange={(e) => rename(k, e.target.value)} onPaste={(e) => { const t = e.clipboardData.getData("text").split(/\r?\n/).map((y) => y.trim()).filter(Boolean); if (t.length > 1) { e.preventDefault(); set([...o.slice(0, k), ...(x ? [x] : []), ...t, ...o.slice(k + 1).filter((y) => y.trim())].slice(0, 50)); } }}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (o.length < 50) { set([...o.slice(0, k + 1), "", ...o.slice(k + 1)]); focus(k + 1); } } if (e.key === "Backspace" && !x && o.length > 1) { e.preventDefault(); set(o.filter((_, j) => j !== k)); focus(Math.max(0, k - 1)); } }} className="flex-1 min-w-0 h-10 bg-transparent outline-none text-[14px] border-b border-transparent hover:border-line focus:border-brand" />
    {x.trim() && low.indexOf(low[k]) !== k ? <span className="text-[12px] text-warn">{L("ซ้ำ", "Duplicate", "重复")}</span> : null}
    {o.length > 1 ? <button type="button" aria-label={L(`ลบตัวเลือก ${k + 1}`, `Remove option ${k + 1}`, `删除选项 ${k + 1}`)} onClick={() => set(o.filter((_, j) => j !== k))} className="w-9 h-9 grid place-items-center rounded-lg text-muted hover:bg-surface2"><X size={15} /></button> : null}</div>)}
    {o.length < 50 ? <button type="button" onClick={() => { set([...o, ""]); focus(o.length); }} className="ml-[27px] h-9 text-[13px] text-brand hover:underline">{L("เพิ่มตัวเลือก", "Add option", "添加选项")}</button> : null}</div>;
}
/** ช่องข้อความที่สูงตามเนื้อหา */
function Grow({ value, set, max, label, className = "" }: { value: string; set: (v: string) => void; max: number; label: string; className?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const e = ref.current; if (e) { e.style.height = "auto"; e.style.height = `${e.scrollHeight}px`; } }, [value]);
  return <textarea ref={ref} rows={1} value={value} maxLength={max} onChange={(e) => set(e.target.value)} aria-label={label} placeholder={label} className={`block w-full resize-none overflow-hidden bg-transparent outline-none border-b border-transparent hover:border-line focus:border-brand py-1.5 placeholder:text-muted ${className}`} />;
}
const Switch = ({ on, set, disabled, children }: { on: boolean; set: (v: boolean) => void; disabled?: boolean; children: React.ReactNode }) => <label className={`inline-flex items-center gap-2.5 h-9 text-[13px] ${disabled ? "opacity-45" : "cursor-pointer"}`}><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} className="peer sr-only" /><span aria-hidden className="relative w-10 h-6 shrink-0 rounded-full bg-muted/35 peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2 transition-colors after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4" />{children}</label>;
function MinPhotos({ value, set }: { value?: number; set: (n: number | undefined) => void }) {
  const L = useL(), v = value ?? 1;
  return <label className="inline-flex items-center gap-2 text-[13px]">{L("อย่างน้อย", "At least", "至少")}<select aria-label={L("จำนวนรูปอย่างน้อย", "Minimum photos", "最少照片数")} value={v} onChange={(e) => set(Number(e.target.value) > 1 ? Number(e.target.value) : undefined)} className="input h-9 w-auto tnum text-[13px]">{[...new Set([1, 2, 3, 4, 5, 6, 8, 10, v])].sort((a, b) => a - b).map((n) => <option key={n}>{n}</option>)}</select>{L("รูป", "photos", "张")}</label>;
}
const IconBtn = ({ label, ...p }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-label={label} title={label} {...p} className="w-10 h-10 grid place-items-center rounded-full text-muted hover:text-ink hover:bg-surface2 disabled:opacity-25" />;
const ToolBtn = ({ label, ...p }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-label={label} title={label} {...p} className="w-11 h-11 grid place-items-center rounded-xl text-muted hover:text-ink hover:bg-surface2 disabled:opacity-30" />;
const Tick = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: React.ReactNode }) => <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{children}</label>;
