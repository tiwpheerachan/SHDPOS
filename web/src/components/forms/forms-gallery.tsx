"use client";
// หน้ารวมแบบฟอร์ม — แบบสำเร็จเรียงเป็นคอลัมน์ (เห็นคำถามจริงข้างใน) + ตารางแบบฟอร์มของทีม
import { useMemo } from "react";
import { BarChart3, CalendarClock, Copy, FileCheck2, Globe, Lock, Pencil, Plus, Power, Send, Users } from "lucide-react";
import { Button } from "@/components/ui";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { useL } from "@/lib/i18n/provider";
import { asks, type FieldType, type FormField, type FormTpl } from "@/lib/forms";
import { isOpen } from "@/lib/form-access";
import { accessText, type Person } from "./access-editor";
import { TypeIcon } from "./form-types";
import { starters, visText, type Starter } from "./form-text";
import { BrandLogo, type JBrand } from "./jobs-week";

export const countAsks = (f: { fields: FormField[] }) => f.fields.filter((x) => asks(x) || x.type === "auto").length;
const TONE: Record<string, string> = { daily: "--viz-7", visit: "--viz-1", open: "--viz-4", close: "--viz-3" };

/** แบบสำเร็จ: คอลัมน์ละ 1 แบบ แสดงคำถามจริงข้างใน */
export function StarterColumns({ pick, blank, busy }: { pick: (s: Starter) => void; blank: () => void; busy?: string | null }) {
  const L = useL(), list = useMemo(() => starters(L), [L]);
  return (
    <div data-guide="form-starters" className="grid grid-flow-col auto-cols-[minmax(230px,1fr)] gap-3 overflow-x-auto pb-2 snap-x">
      {list.map((t) => { const v = `var(${TONE[t.key] ?? "--viz-1"})`, n = countAsks(t), show = t.fields.filter((f) => f.type !== "section").slice(0, 6); return (
        <button key={t.key} type="button" disabled={!!busy} onClick={() => pick(t)} className="snap-start group flex flex-col text-left rounded-2xl border border-line bg-surface overflow-hidden hover:border-brand/50 hover:shadow-md transition-shadow">
          <span aria-hidden className="block h-1.5 w-full" style={{ background: `rgb(${v})` }} />
          <span className="block px-4 pt-3.5 pb-3 min-h-[104px]"><span className="block text-[14.5px] font-semibold leading-snug">{t.name}</span><span className="block text-[12.5px] text-muted mt-1 leading-snug">{t.about}</span></span>
          <span className="block flex-1 border-t border-line px-4 py-2.5 space-y-1.5">{show.map((f) => <span key={f.id} className="flex items-center gap-2 text-[12.5px]"><span style={{ color: `rgb(${v})` }} className="shrink-0"><TypeIcon t={f.type as FieldType} size={13} /></span><span className="truncate">{f.label}</span></span>)}</span>
          <span className="flex items-center border-t border-line px-4 h-10 text-[12.5px]"><span className="text-muted tnum">{L(`${n} ข้อ`, `${n} questions`, `${n} 题`)}</span><span className="ml-auto text-brand font-medium">{L("ใช้แบบนี้", "Use this", "使用")}</span></span>
        </button>); })}
      <button type="button" disabled={!!busy} onClick={blank} className="snap-start flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line min-h-[220px] px-5 text-center hover:border-brand/50"><Plus size={24} className="text-brand" /><span className="text-[14.5px] font-semibold">{L("หน้าว่าง", "Blank form", "空白表单")}</span><span className="text-[12.5px] text-muted">{L("ตั้งคำถามเองทั้งหมด", "Write every question yourself", "自行设置所有问题")}</span></button>
    </div>
  );
}

const VIS = { me: Lock, team: Users, public: Globe };
export function FormsGallery({ forms, brands, people, can, open, start, blank, send, plan, copy, toggle }: { forms: FormTpl[]; brands: JBrand[]; people: Person[]; can: { manage: boolean; plan: boolean }; open: (f: FormTpl, tab: "questions" | "responses") => void; start: (s: Starter) => void; blank: () => void; send: (f: FormTpl) => void; plan: (f: FormTpl) => void; copy: (f: FormTpl) => void; toggle: (f: FormTpl) => void }) {
  const L = useL(), all = L("ทุกแบรนด์", "All brands", "全部品牌"), day = (s: string) => new Date(s).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short", year: "2-digit" });
  const cols: StoreCol<FormTpl>[] = [
    { key: "name", label: L("แบบฟอร์ม", "Form", "表单"), w: 280, text: (f) => f.name, render: (f) => <span className="flex items-center gap-2.5 min-w-0">{f.brand_id ? <BrandLogo b={brands.find((b) => b.id === f.brand_id) ?? null} size={24} /> : <FileCheck2 size={17} className="text-muted shrink-0" aria-hidden />}<b className="truncate font-medium">{f.name}</b></span> },
    { key: "vis", label: L("ใครใช้ได้", "Shared with", "使用范围"), w: 130, text: (f) => visText(f.visibility, L), render: (f) => { const I = VIS[f.visibility]; return <span className="inline-flex items-center gap-1.5"><I size={14} className={f.visibility === "public" ? "text-info" : "text-muted"} aria-hidden />{visText(f.visibility, L)}</span>; } },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 130, text: (f) => f.brand_name ?? all },
    { key: "n", label: L("จำนวนข้อ", "Questions", "题数"), w: 95, type: "number", right: true, text: (f) => String(countAsks(f)) },
    { key: "fill", label: L("ใครกรอก", "Filled in by", "填写人"), w: 170, text: (f) => (f.visibility === "me" ? f.owner ?? "" : f.access && !isOpen(f.access.fill) ? accessText(f.access.fill, people, L) : L("ทุกคนที่มีสิทธิ์", "Everyone with permission", "所有有权限的人")) },
    { key: "plans", label: L("ตารางที่ใช้", "Schedules", "使用计划"), w: 105, type: "number", right: true, text: (f) => (f.used ? String(f.used) : "") },
    { key: "resp", label: L("คำตอบจากลิงก์", "Link answers", "链接回复"), w: 120, type: "number", right: true, text: (f) => (f.responses ? String(f.responses) : "") },
    { key: "owner", label: L("คนสร้าง", "Made by", "创建人"), w: 140, text: (f) => f.owner ?? "" },
    { key: "at", label: L("แก้ล่าสุด", "Updated", "更新时间"), w: 115, text: (f) => f.updated_at.slice(0, 10), render: (f) => day(f.updated_at) },
    { key: "on", label: L("สถานะ", "Status", "状态"), w: 95, text: (f) => (f.active ? L("เปิดใช้", "On", "启用") : L("ปิดอยู่", "Off", "停用")) },
  ];
  return (
    <div className="space-y-5">
      {can.manage ? <section className="space-y-2.5"><h3 className="text-[14.5px] font-semibold">{L("เริ่มจากแบบสำเร็จ", "Start from a ready-made form", "从现成表单开始")}</h3><StarterColumns pick={start} blank={blank} /></section> : null}
      <section className="space-y-2.5" data-guide="jobs-forms"><h3 className="text-[14.5px] font-semibold">{L("แบบฟอร์มทั้งหมด", "All forms", "全部表单")} <span className="font-normal text-muted tnum">{forms.length}</span></h3>
        <StoreGrid<FormTpl> id="store-forms" cols={cols} rows={forms} rowKey={(f) => f.id} onRowClick={(f) => open(f, f.editable ? "questions" : "responses")} rowClass={(f) => (f.active ? "" : "opacity-60")} defaultHidden={can.manage ? [] : ["resp"]}
          primary={can.plan ? { label: "", w: 112, render: (f) => (f.active && f.visibility !== "me" ? <Button size="sm" onClick={() => send(f)}><Send size={13} />{L("มอบงาน", "Assign", "分派")}</Button> : null) } : undefined}
          actions={(f) => [
            ...(f.editable ? [{ label: L("แก้ไข", "Edit", "编辑"), icon: <Pencil size={14} />, onClick: () => open(f, "questions") }] : []), { label: L("ดูคำตอบ", "See answers", "查看回复"), icon: <BarChart3 size={14} />, onClick: () => open(f, "responses") },
            ...(can.plan && f.active && f.visibility !== "me" ? [{ label: L("ตั้งตารางทำซ้ำ", "Schedule repeats", "设置重复计划"), icon: <CalendarClock size={14} />, onClick: () => plan(f) }] : []),
            ...(can.manage ? [{ label: L("ทำสำเนา", "Copy", "复制"), icon: <Copy size={14} />, onClick: () => copy(f) }] : []), ...(f.editable ? [{ label: f.active ? L("ปิดใช้", "Turn off", "停用") : L("เปิดใช้", "Turn on", "启用"), icon: <Power size={14} />, onClick: () => toggle(f) }] : [])]}
          exportName="store-forms" exportTitle={L("แบบฟอร์ม", "Forms", "表单")} empty={L("ยังไม่มีแบบฟอร์ม เลือกแบบสำเร็จด้านบนเพื่อเริ่ม", "No forms yet. Pick a ready-made one above.", "暂无表单，请从上方选择")} /></section>
    </div>
  );
}
