"use client";
// ใครกรอก / ใครดูผลแบบฟอร์มนี้ได้ (0183) — ว่าง = ทุกคนที่มีสิทธิ์ในสาขา · บังคับจริงที่เซิร์ฟเวอร์ (lib/form-access.ts)
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { useL } from "@/lib/i18n/provider";
import { ROLE_LABEL } from "@/lib/permissions";
import { FORM_ROLES, isOpen, type AccessList, type FormAccess } from "@/lib/form-access";
export type Person = { id: string; name: string; role: string };
type Lx = (th: string, en: string, zh: string) => string;
export const roleName = (r: string, L: Lx) => { const x = ROLE_LABEL[r as keyof typeof ROLE_LABEL]; return x ? L(x.th, x.en, x.zh) : r; };
/** สรุปสั้น ๆ เช่น "หัวหน้ากะ, ผู้จัดการร้าน และอีก 2 คน" */
export const accessText = (l: AccessList, people: Person[], L: Lx) => { if (isOpen(l)) return L("ทุกคนที่มีสิทธิ์", "Everyone with permission", "所有有权限的人"); const a = [...l.roles.map((r) => roleName(r, L)), ...l.people.map((p) => people.find((x) => x.id === p)?.name ?? "—")]; return a.length > 3 ? L(`${a.slice(0, 2).join(", ")} และอีก ${a.length - 2}`, `${a.slice(0, 2).join(", ")} +${a.length - 2}`, `${a.slice(0, 2).join("、")} 等 ${a.length}`) : a.join(", "); };
export function AccessEditor({ value, set, people }: { value: FormAccess; set: (v: FormAccess) => void; people: Person[] }) {
  const L = useL();
  const part = (k: "fill" | "view", title: string, help: string) => {
    const l = value[k], up = (p: Partial<AccessList>) => set({ ...value, [k]: { ...l, ...p } });
    return (
      <fieldset className="space-y-2.5 min-w-0"><legend className="text-[13.5px] font-medium">{title}</legend>
        <p className="text-[12.5px] text-muted">{isOpen(l) ? L("ทุกคนที่มีสิทธิ์ในสาขา เลือกตำแหน่งหรือชื่อถ้าต้องการจำกัด", "Everyone with permission at the branch. Pick roles or names to limit it.", "门店内所有有权限的人；如需限制请选择职位或姓名。") : help}</p>
        <div className="flex flex-wrap gap-1.5">{FORM_ROLES.map((r) => { const on = l.roles.includes(r); return <button key={r} type="button" aria-pressed={on} onClick={() => up({ roles: on ? l.roles.filter((x) => x !== r) : [...l.roles, r] })} className={`h-8 px-3 rounded-full border text-[12.5px] ${on ? "border-brand bg-brand text-brandInk" : "border-line bg-surface hover:bg-surface2"}`}>{roleName(r, L)}</button>; })}
          <DropdownFilter label={L("ระบุชื่อคน", "Pick people", "指定人员")} options={people.map((p) => ({ value: p.id, label: `${p.name} · ${roleName(p.role, L)}` }))} selected={l.people} onChange={(v) => up({ people: v })} /></div>
        {l.people.length ? <p className="text-[12.5px]">{l.people.map((p) => people.find((x) => x.id === p)?.name ?? "—").join(", ")}</p> : null}
      </fieldset>);
  };
  return (
    <section data-guide="form-access" className="rounded-2xl border border-line bg-surface p-4 grid sm:grid-cols-2 gap-5">
      {part("fill", L("ใครกรอกได้", "Who can fill it in", "谁可以填写"), L("เฉพาะตำแหน่งหรือคนที่เลือก และต้องมีสิทธิ์กรอกในสาขานั้นอยู่แล้ว", "Only the roles or people picked, who also need fill-in permission at that branch", "仅限所选职位或人员，且须拥有该门店填写权限"))}
      {part("view", L("ใครดูผลได้", "Who can see results", "谁可以查看结果"), L("คนอื่นไม่เห็นผล ส่วนคนกรอกเห็นเฉพาะใบที่ตัวเองส่ง", "Others can't see results; people who fill it in see only their own", "其他人看不到结果；填写人仅能看到自己提交的"))}
      <fieldset data-guide="form-send" className="sm:col-span-2 space-y-2.5 min-w-0 border-t border-line pt-4"><legend className="sr-only">{L("ส่งผลให้ใคร", "Who gets the result", "结果发送给谁")}</legend><p className="text-[13.5px] font-medium">{L("ส่งผลให้ใคร", "Who gets the result", "结果发送给谁")}</p>
        <p className="text-[12.5px] text-muted">{L("ได้แจ้งเตือนทันทีที่สาขาส่งฟอร์ม และเปิดดูผลได้ ต้องดูแลสาขานั้นอยู่แล้ว", "Notified as soon as a branch submits, and can open the result. They must already have access to that branch.", "门店提交后立即收到通知并可查看结果，须已有该门店权限")}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><DropdownFilter label={L("ระบุชื่อคน", "Pick people", "指定人员")} options={people.map((p) => ({ value: p.id, label: `${p.name} · ${roleName(p.role, L)}` }))} selected={value.send.people} onChange={(v) => set({ ...value, send: { ...value.send, people: v } })} />
          <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={value.send.assigner} onChange={(e) => set({ ...value, send: { ...value.send, assigner: e.target.checked } })} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L("ส่งให้คนที่มอบงานนั้นด้วย", "Also send to whoever assigned the task", "同时发送给分派该任务的人")}</label></div>
        {value.send.people.length ? <p className="text-[12.5px]">{value.send.people.map((p) => people.find((x) => x.id === p)?.name ?? "—").join(", ")}</p> : null}
      </fieldset>
      <p className="sm:col-span-2 text-[12px] text-muted">{L("คนที่แก้แบบฟอร์มนี้ได้ กรอกและดูผลได้เสมอ", "People who can edit this form can always fill it in and see results", "可编辑此表单的人始终可以填写和查看结果")}</p>
    </section>
  );
}
