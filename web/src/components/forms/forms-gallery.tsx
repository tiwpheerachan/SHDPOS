"use client";
// หน้ารวมแบบฟอร์ม — ตารางแบบฟอร์มของทีม (แถวละฟอร์ม เห็นรายละเอียดครบ) + แบบสำเร็จเป็นแถวด้านล่าง
import { useMemo } from "react";
import { BarChart3, CalendarClock, Camera, Link2, LayoutTemplate, UsersRound, FileCheck2, Globe, Lock, Pencil, Plus, Power, Send, Users } from "lucide-react";
import { Button } from "@/components/ui";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { useL } from "@/lib/i18n/provider";
import { asks, given, wantsPhoto, type FormField, type FormTpl } from "@/lib/forms";
import { isOpen } from "@/lib/form-access";
import { accessText, type Person } from "./access-editor";
import { starters, visText, type Lx, type Starter } from "./form-text";
import { BrandLogo, type JBrand } from "./jobs-week";

export const countAsks = (f: { fields: FormField[] }) => f.fields.filter((x) => asks(x) || given(x)).length;

/** จำนวนข้อที่ต้องถ่ายรูป / ข้อที่ขอรูปเฉพาะตอนไม่ผ่าน */
const pics = (f: { fields: FormField[] }) => ({ must: f.fields.filter(wantsPhoto).length, fail: f.fields.filter((x) => x.photo_on_fail).length });
const picText = (f: { fields: FormField[] }, L: Lx) => { const p = pics(f); return p.must ? L(`${p.must} ข้อ`, `${p.must} items`, `${p.must} 题`) : p.fail ? L("เมื่อไม่ผ่าน", "If it fails", "不合格时") : ""; };
const inside = (f: { fields: FormField[] }) => { const h = f.fields.filter((x) => x.type === "section"); return (h.length > 1 ? h : f.fields.filter(asks)).map((x) => x.label).filter(Boolean).join(" · "); };

/** แบบสำเร็จ: แถวละ 1 แบบ */
export function StarterRows({ pick, blank, busy }: { pick: (s: Starter) => void; blank: () => void; busy?: string | null }) {
  const L = useL(), list = useMemo(() => starters(L), [L]), G = "grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(220px,1.1fr)_minmax(200px,1.4fr)_70px_110px_96px] items-center gap-x-6";
  return (
    <div className="rounded-[22px] bg-surface overflow-hidden">
      <div aria-hidden className={`${G} hidden md:grid px-5 h-10 text-[12px] text-muted`}><span>{L("แบบสำเร็จ", "Ready-made form", "现成表单")}</span><span>{L("ข้างในมีอะไร", "What's inside", "内容")}</span><span className="text-right">{L("จำนวนข้อ", "Questions", "题数")}</span><span>{L("ต้องถ่ายรูป", "Photos", "需拍照")}</span><span /></div>
      <div data-guide="form-starters" className="divide-y divide-line md:border-t border-line">
        {list.map((t) => { const p = picText(t, L); return (
          <button key={t.key} type="button" disabled={!!busy} onClick={() => pick(t)} className={`${G} group w-full px-5 py-3.5 text-left hover:bg-surface2/50 outline-none focus-visible:bg-surface2/70`}>
            <span className="min-w-0"><span className="block text-[14.5px] font-medium">{t.name}</span><span className="block text-[12.5px] text-muted leading-snug mt-0.5">{t.about}</span><span className="md:hidden block text-[12.5px] text-muted mt-1 tnum">{L(`${countAsks(t)} ข้อ`, `${countAsks(t)} questions`, `${countAsks(t)} 题`)}{p ? ` · ${L("ถ่ายรูป", "Photos", "拍照")} ${p}` : ""}</span></span>
            <span className="hidden md:block text-[13px] text-muted line-clamp-2">{inside(t)}</span><span className="hidden md:block text-right text-[13.5px] tnum">{countAsks(t)}</span><span className="hidden md:block text-[13px]">{p}</span>
            <span className="justify-self-end text-[13px] font-medium text-brand group-hover:underline">{L("ใช้แบบนี้", "Use this", "使用")}</span>
          </button>); })}
        <button type="button" disabled={!!busy} onClick={blank} className="w-full flex items-center gap-2.5 px-5 h-14 text-left text-[14px] font-medium hover:bg-surface2/50 outline-none focus-visible:bg-surface2/70"><Plus size={17} className="text-brand" />{L("หน้าว่าง", "Blank form", "空白表单")}<span className="font-normal text-[12.5px] text-muted">{L("ตั้งคำถามเองทั้งหมด", "Write every question yourself", "自行设置所有问题")}</span></button>
      </div>
    </div>
  );
}

const VIS = { me: Lock, team: Users, public: Globe };
export function FormsGallery({ forms, brands, people, can, open, start, blank, send, plan, copy, toggle, link }: { link: (f: FormTpl) => void; forms: FormTpl[]; brands: JBrand[]; people: Person[]; can: { manage: boolean; plan: boolean }; open: (f: FormTpl, tab: "questions" | "responses" | "people") => void; start: (s: Starter) => void; blank: () => void; send: (f: FormTpl) => void; plan: (f: FormTpl) => void; copy: (f: FormTpl) => void; toggle: (f: FormTpl) => void }) {
  const L = useL(), all = L("ทุกแบรนด์", "All brands", "全部品牌"), day = (s: string) => new Date(s).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short", year: "2-digit" });
  const cols: StoreCol<FormTpl>[] = [
    { key: "name", label: L("แบบฟอร์ม", "Form", "表单"), w: 280, text: (f) => f.name, render: (f) => <span className="flex items-center gap-2.5 min-w-0">{f.brand_id ? <BrandLogo b={brands.find((b) => b.id === f.brand_id) ?? null} size={24} /> : <FileCheck2 size={17} className="text-muted shrink-0" aria-hidden />}<b className="truncate font-medium">{f.name}</b></span> },
    { key: "about", label: L("รายละเอียด", "Details", "说明"), w: 300, text: (f) => f.description || inside(f) },
    { key: "n", label: L("จำนวนข้อ", "Questions", "题数"), w: 95, type: "number", right: true, text: (f) => String(countAsks(f)) },
    { key: "asked", label: L("พนักงานกรอก", "Staff fill in", "员工填写"), w: 115, type: "number", right: true, text: (f) => String(f.fields.filter(asks).length) },
    { key: "style", label: L("รูปแบบ", "Style", "样式"), w: 120, text: (f) => (f.style === "sheet" ? (f.layout === "daily_sales" ? L("กรอกบนใบ", "On the sheet", "单据填写") : L("ตารางช่อง", "Grid", "表格")) : L("เรียงเป็นข้อ", "Questions", "逐题")) },
    { key: "pics", label: L("ต้องถ่ายรูป", "Photos", "需拍照"), w: 115, text: (f) => picText(f, L), render: (f) => { const t = picText(f, L); return t ? <span className="inline-flex items-center gap-1.5"><Camera size={14} className="text-muted" aria-hidden />{t}</span> : null; } },
    { key: "vis", label: L("ใครใช้ได้", "Shared with", "使用范围"), w: 130, text: (f) => visText(f.visibility, L), render: (f) => { const I = VIS[f.visibility]; return <span className="inline-flex items-center gap-1.5"><I size={14} className={f.visibility === "public" ? "text-info" : "text-muted"} aria-hidden />{visText(f.visibility, L)}</span>; } },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 130, text: (f) => f.brand_name ?? all },
    { key: "fill", label: L("ใครกรอก", "Filled in by", "填写人"), w: 170, text: (f) => (f.visibility === "me" ? f.owner ?? "" : f.access && !isOpen(f.access.fill) ? accessText(f.access.fill, people, L) : L("ทุกคนที่มีสิทธิ์", "Everyone with permission", "所有有权限的人")) },
    { key: "send", label: L("ส่งผลให้", "Result goes to", "结果发送给"), w: 180, text: (f) => { const s = f.access?.send; return s ? [...(s.assigner ? [L("คนที่มอบงาน", "Whoever assigned it", "分派人")] : []), ...s.people.map((p) => people.find((x) => x.id === p)?.name ?? "—")].join(", ") : ""; } },
    { key: "view", label: L("ใครดูผล", "Who sees results", "谁可查看"), w: 170, text: (f) => (f.visibility === "me" ? f.owner ?? "" : f.access && !isOpen(f.access.view) ? accessText(f.access.view, people, L) : L("ทุกคนที่มีสิทธิ์", "Everyone with permission", "所有有权限的人")) },
    { key: "plans", label: L("ตารางที่ใช้", "Schedules", "使用计划"), w: 105, type: "number", right: true, text: (f) => (f.used ? String(f.used) : "") },
    { key: "resp", label: L("คำตอบจากลิงก์", "Link answers", "链接回复"), w: 120, type: "number", right: true, text: (f) => (f.responses ? String(f.responses) : "") },
    { key: "owner", label: L("คนสร้าง", "Made by", "创建人"), w: 140, text: (f) => f.owner ?? "" },
    { key: "from", label: L("ทำจากเทมเพลต", "From template", "来自模板"), w: 160, text: (f) => f.from ?? "" },
    { key: "at", label: L("แก้ล่าสุด", "Updated", "更新时间"), w: 115, text: (f) => f.updated_at.slice(0, 10), render: (f) => day(f.updated_at) },
    { key: "on", label: L("สถานะ", "Status", "状态"), w: 95, text: (f) => (f.active ? L("เปิดใช้", "On", "启用") : L("ปิดอยู่", "Off", "停用")) },
  ];
  return (
    <div className="space-y-5">
      <section className="space-y-2.5" data-guide="jobs-forms"><h3 className="text-[14.5px] font-semibold">{L("แบบฟอร์มทั้งหมด", "All forms", "全部表单")} <span className="font-normal text-muted tnum">{forms.length}</span></h3>
        <StoreGrid<FormTpl> id="store-forms" cols={cols} rows={forms} rowKey={(f) => f.id} onRowClick={(f) => open(f, f.editable ? "questions" : "responses")} rowClass={(f) => (f.active ? "" : "opacity-60")} defaultHidden={can.manage ? [] : ["resp"]}
          primary={can.plan || can.manage ? { label: "", w: can.plan && can.manage ? 365 : 260, render: (f) => <span className="flex justify-end gap-1.5">{f.active && f.visibility !== "me" ? <Button size="sm" variant="ghost" data-guide="form-link" onClick={() => link(f)}><Link2 size={13} />{L("แชร์ลิงก์", "Share link", "分享链接")}</Button> : null}{can.manage ? <Button size="sm" variant="ghost" data-guide="form-as-template" onClick={() => copy(f)}><LayoutTemplate size={13} />{L("ใช้เป็นเทมเพลต", "Use as template", "用作模板")}</Button> : null}{can.plan && f.active && f.visibility !== "me" ? <Button size="sm" onClick={() => send(f)}><Send size={13} />{L("มอบงาน", "Assign", "分派")}</Button> : null}</span> } : undefined}
          actions={(f) => [
            ...(f.editable ? [{ label: L("แก้ไข", "Edit", "编辑"), icon: <Pencil size={14} />, onClick: () => open(f, "questions") }] : []), { label: L("ดูคำตอบ", "See answers", "查看回复"), icon: <BarChart3 size={14} />, onClick: () => open(f, "responses") }, { label: L("ใครใช้ ใครดูผล", "Who uses it and sees results", "使用人与查看人"), icon: <UsersRound size={14} />, onClick: () => open(f, "people") },
            ...(f.active && f.visibility !== "me" ? [{ label: L("แชร์ลิงก์ให้กรอก", "Share a link to fill in", "分享填写链接"), icon: <Link2 size={14} />, onClick: () => link(f) }] : []),
            ...(can.plan && f.active && f.visibility !== "me" ? [{ label: L("ตั้งตารางทำซ้ำ", "Schedule repeats", "设置重复计划"), icon: <CalendarClock size={14} />, onClick: () => plan(f) }] : []),
            ...(f.editable ? [{ label: f.active ? L("ปิดใช้", "Turn off", "停用") : L("เปิดใช้", "Turn on", "启用"), icon: <Power size={14} />, onClick: () => toggle(f) }] : [])]}
          exportName="store-forms" exportTitle={L("แบบฟอร์ม", "Forms", "表单")} empty={L("ยังไม่มีแบบฟอร์ม เลือกแบบสำเร็จด้านล่างเพื่อเริ่ม", "No forms yet. Pick a ready-made one below.", "暂无表单，请从下方选择")} /></section>
      {can.manage ? <section className="space-y-2.5"><h3 className="text-[14.5px] font-semibold">{L("สร้างใหม่จากแบบสำเร็จ", "Create from a ready-made form", "从现成表单新建")}</h3><StarterRows pick={start} blank={blank} /></section> : null}
    </div>
  );
}
