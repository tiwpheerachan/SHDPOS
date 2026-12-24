"use client";
// คนที่เกี่ยวข้องกับแบบฟอร์ม (0186) — ใครสั่งงาน → ใครกรอก → ผลส่งไปให้ใคร → ใครดูได้ + งาน 60 วันรอบวันนี้
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button, Skeleton } from "@/components/ui";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { useL } from "@/lib/i18n/provider";
import type { FormPeople as Data } from "@/lib/forms";
import { roleName } from "./access-editor";
import { PHASE_TONE, api, dayText, errText, phaseText, runLink } from "./form-text";

type Job = Data["jobs"][number];
export function FormPeople({ id, setup }: { id: string; /** ไปตั้งค่าคนรับผล/คนดู */ setup?: () => void }) {
  const L = useL(), [d, setD] = useState<Data | null>(null), [err, setErr] = useState("");
  const load = useCallback(async () => { try { setD(await api<Data>(`/api/forms/people?form=${id}`)); setErr(""); } catch (e) { setErr(errText(e)); } }, [id]);
  useEffect(() => { void load(); }, [load]);
  const flow = useMemo(() => {
    if (!d) return []; const count = (l: string[]) => [...l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]), names = (l: [string, number][], unit: (n: number) => string) => l.map(([k, n]) => ({ name: k, more: unit(n) }));
    const limited = (x: { roles: string[]; people: string[] }) => [...x.roles.map((r) => ({ name: roleName(r, L), more: L("ทุกคนในตำแหน่งนี้", "Everyone in this role", "该职位所有人") })), ...x.people.map((p) => ({ name: p, more: "" }))], jobs = (n: number) => L(`${n} งาน`, `${n} tasks`, `${n} 项任务`);
    const to = count(d.jobs.flatMap((j) => j.to)), done = count(d.jobs.flatMap((j) => (j.done_by && !j.to.includes(j.done_by) ? [j.done_by] : []))), bare = d.jobs.filter((j) => !j.to.length).length;
    return [
      { key: "by", title: L("ใครสั่งงาน", "Who assigns it", "谁分派"), list: names(count([...d.jobs.flatMap((j) => j.by), ...d.plans.filter((p) => p.by && !d.jobs.some((j) => j.by.includes(p.by!))).map((p) => p.by!)]), jobs), none: L("ยังไม่มีใครมอบฟอร์มนี้เป็นงาน", "No one has assigned this form yet", "尚未有人分派此表单") },
      { key: "to", title: L("ใครถูกสั่งให้กรอก", "Who fills it in", "谁填写"), list: [...names(to, jobs), ...names(done, (n) => L(`กรอกเอง ${n} งาน`, `Filled in ${n}`, `自行填写 ${n} 项`)), ...(bare ? [{ name: L("ใครก็ได้ในสาขา", "Anyone at the branch", "门店任何人"), more: jobs(bare) }] : [])], none: d.visibility === "me" ? L("เฉพาะเจ้าของฟอร์ม", "Only the form's owner", "仅表单所有者") : L("ยังไม่มีงาน", "No tasks yet", "暂无任务") },
      { key: "send", title: L("ผลส่งไปให้ใคร", "Who gets the result", "结果发送给"), list: [...(d.send.assigner ? [{ name: L("คนที่มอบงานนั้น", "Whoever assigned the task", "分派该任务的人"), more: "" }] : []), ...d.send.people.map((p) => ({ name: p, more: "" }))], none: L("ยังไม่ได้ตั้งคนรับผล", "No one set to receive results", "尚未设置接收人") },
      { key: "view", title: L("ใครดูผลได้", "Who can see results", "谁可查看结果"), list: d.visibility === "me" ? [{ name: d.owner ?? "—", more: L("เจ้าของ", "Owner", "所有者") }] : limited(d.view), none: L("ทุกคนที่มีสิทธิ์ดูผลในสาขานั้น", "Everyone with results permission at that branch", "该门店所有有查看权限的人") },
    ];
  }, [d, L]);
  if (!d) return err ? <div role="alert" className="text-[13.5px]"><p className="text-danger">{err}</p><Button size="sm" className="mt-2" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div> : <Skeleton className="h-64" />;
  const cols: StoreCol<Job>[] = [
    { key: "day", label: L("วันที่", "Date", "日期"), w: 110, type: "date", text: (j) => j.day, render: (j) => dayText(j.day, L) },
    { key: "branch", label: L("สาขา", "Branch", "门店"), w: 220, text: (j) => j.branch },
    { key: "by", label: L("คนสั่งงาน", "Assigned by", "分派人"), w: 160, text: (j) => j.by.join(", ") },
    { key: "to", label: L("คนที่ถูกสั่ง", "Assigned to", "被分派人"), w: 190, text: (j) => j.to.join(", ") || L("ใครก็ได้ในสาขา", "Anyone at the branch", "门店任何人") },
    { key: "phase", label: L("สถานะ", "Status", "状态"), w: 130, text: (j) => phaseText(j.phase, L), render: (j) => <Badge tone={PHASE_TONE[j.phase]}>{phaseText(j.phase, L)}</Badge> },
    { key: "done", label: L("คนที่กรอก", "Filled in by", "填写人"), w: 150, text: (j) => j.done_by ?? "" },
    { key: "at", label: L("ส่งเมื่อ", "Sent", "提交时间"), w: 140, text: (j) => j.at ?? "", render: (j) => (j.at ? new Date(j.at).toLocaleString(L("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "") },
  ];
  return (
    <div className="space-y-6">
      <section data-guide="form-people" className="rounded-[22px] bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 pb-4"><h3 className="text-[16px] font-semibold">{L("ฟอร์มนี้ไปหาใครบ้าง", "Who this form reaches", "此表单涉及的人员")}</h3>{setup ? <Button size="sm" className="ml-auto" onClick={setup}>{L("ตั้งคนรับผลและคนดู", "Set who receives and sees results", "设置接收人与查看人")}</Button> : null}</div>
        <ol className="grid sm:grid-cols-2 xl:grid-cols-4 gap-y-6 xl:divide-x divide-line">{flow.map((x, i) => <li key={x.key} className={`min-w-0 ${i ? "xl:pl-6" : ""} pr-4`}><p className="text-[12.5px] text-muted">{x.title}</p>
          {x.list.length ? <ul className="mt-2 space-y-1.5">{x.list.slice(0, 8).map((p) => <li key={p.name + p.more} className="flex items-baseline gap-2 text-[14px]"><span className="min-w-0 truncate font-medium" translate="no">{p.name}</span>{p.more ? <span className="shrink-0 text-[12px] text-muted tnum">{p.more}</span> : null}</li>)}{x.list.length > 8 ? <li className="text-[12.5px] text-muted">{L(`และอีก ${x.list.length - 8} คน`, `and ${x.list.length - 8} more`, `另有 ${x.list.length - 8} 人`)}</li> : null}</ul> : <p className="mt-2 text-[13.5px]">{x.none}</p>}</li>)}</ol>
        <p className="mt-5 pt-4 border-t border-line text-[12.5px] text-muted">{L("สร้างโดย", "Made by", "创建人")} {d.owner ?? "—"}{d.from ? ` · ${L("ทำจากเทมเพลต", "Made from the template", "基于模板")} ${d.from}` : ""}{d.copies.length ? ` · ${L(`มีฟอร์มที่ใช้ฟอร์มนี้เป็นเทมเพลต ${d.copies.length} ฟอร์ม`, `Used as a template by ${d.copies.length} form(s)`, `有 ${d.copies.length} 个表单以此为模板`)}: ${d.copies.slice(0, 3).join(", ")}` : ""}</p>
      </section>
      {d.plans.length ? <section className="space-y-2"><h3 className="text-[14.5px] font-semibold">{L("ตารางที่ส่งฟอร์มนี้ซ้ำ", "Repeating schedules", "重复计划")}</h3><ul className="rounded-2xl bg-surface divide-y divide-line">{d.plans.map((p) => <li key={p.id} className="flex flex-wrap items-baseline gap-x-4 px-5 py-3 text-[13.5px]"><b className="font-medium">{p.name}</b><span className="text-muted">{L(`${p.branches} สาขา`, `${p.branches} branches`, `${p.branches} 家门店`)}</span><span className="text-muted">{L("ตั้งโดย", "Set by", "设置人")} {p.by ?? "—"}</span><span className="ml-auto">{p.active ? L("เปิดใช้", "On", "启用") : L("ปิดอยู่", "Off", "停用")}</span></li>)}</ul></section> : null}
      <section className="space-y-2"><h3 className="text-[14.5px] font-semibold">{L("งานของฟอร์มนี้ 30 วันก่อนถึง 30 วันหน้า", "Tasks from 30 days ago to 30 days ahead", "前后 30 天的任务")} <span className="font-normal text-muted tnum">{d.jobs.length}</span></h3>
        <StoreGrid<Job> id="form-people" cols={cols} rows={d.jobs} rowKey={(j) => j.id} onRowClick={(j) => window.open(runLink(j.id), "_blank", "noopener")} exportName="form-people" exportTitle={L("คนที่ใช้แบบฟอร์ม", "Form people", "表单人员")} empty={L("ยังไม่มีงาน กด “มอบงาน” ในหน้ารวมแบบฟอร์มเพื่อเริ่ม", "No tasks yet. Use Assign on the forms list.", "暂无任务，请在表单列表中点击「分派」")} /></section>
    </div>
  );
}
