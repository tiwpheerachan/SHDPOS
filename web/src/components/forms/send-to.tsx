"use client";
// ส่งผลให้ใคร (0187) — พนักงานเลือกเองตอนกรอก · ระบบแนะนำคนที่สาขานี้ส่งให้บ่อย แต่ไม่เลือกให้ · เก็บเป็นชุดของสาขาไว้แตะครั้งเดียว
import { useCallback, useEffect, useState } from "react";
import { BookmarkPlus, Plus, Send, X } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { MAX_TO, type SendHint, type SendInfo } from "@/lib/form-send";
import { PeoplePick } from "./people-pick";
import { api, errText, type Lx } from "./form-text";

const dm = (s: string) => new Date(s).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
const why = (h: SendHint, L: Lx) => (h.why === "often" ? L(`เคยส่งให้ ${h.times} ครั้ง ล่าสุด ${dm(h.last!)}`, `Sent ${h.times}×, last ${dm(h.last!)}`, `已发送 ${h.times} 次，最近 ${dm(h.last!)}`) : h.why === "maker" ? L("คนสั่งงานนี้", "Assigned this task", "分派此任务") : L("หัวหน้าประจำสาขา", "Branch lead", "门店主管"));

export function useSendInfo(run: string, on: boolean, key: string | null) {
  const [info, setInfo] = useState<SendInfo | null>(null);
  const load = useCallback(() => { if (on) api<SendInfo>(`/api/forms/send?run=${run}`).then(setInfo).catch(() => setInfo(null)); }, [run, on]);
  useEffect(load, [load, key]);
  return { info, reload: load };
}

export function SendTo({ info, branch, branchName, value, onChange, reload, sent }: { info: SendInfo; branch: string; branchName: string; value: string[]; onChange: (v: string[]) => void; reload: () => void; /** เลือกเพิ่มหลังส่งผลแล้ว */ sent?: boolean }) {
  const L = useL(), toast = useToast(), [name, setName] = useState<string | null>(null), [busy, setBusy] = useState(false), [drop, setDrop] = useState<string | null>(null);
  const got = new Set([...info.fixed, ...info.sent]), who = (id: string) => info.people.find((p) => p.id === id), list = info.people.filter((p) => !got.has(p.id));
  const add = (ids: string[]) => onChange([...new Set([...value, ...ids.filter((x) => !got.has(x) && who(x))])].slice(0, MAX_TO));
  const hints = info.hints.filter((h) => !value.includes(h.id) && who(h.id)), sets = info.sets.filter((s) => s.people.length), same = name !== null && info.sets.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const post = async (b: object, ok: string) => { setBusy(true); try { await api("/api/forms/send", b); toast.push({ tone: "ok", title: ok }); setName(null); setDrop(null); reload(); } catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Couldn't save", "保存失败"), body: errText(e) }); } finally { setBusy(false); } };
  const pill = "inline-flex items-center gap-2 min-h-9 rounded-full border border-line bg-surface pl-1 pr-3 py-0.5 text-left hover:border-brand/60 hover:bg-brand/5";
  return (
    <section data-guide="form-send-to" className="rounded-[22px] bg-surface px-5 py-5 space-y-4">
      <div><h3 className="text-[15px] font-semibold">{sent ? L("ส่งผลให้คนอื่นเพิ่ม", "Send to more people", "发送给更多人") : L("ส่งผลให้ใคร", "Who gets the result", "结果发送给谁")}</h3>
        {!sent && info.fixed.length ? <p className="text-[13px] text-muted mt-0.5">{L("ได้รับอยู่แล้วตามที่หัวหน้าตั้งไว้", "Already receiving it, set by your manager", "主管已设置接收")}: <span className="text-ink" translate="no">{info.fixed.map((x) => who(x)?.name).filter(Boolean).join(", ") || L(`${info.fixed.length} คน`, `${info.fixed.length} people`, `${info.fixed.length} 人`)}</span></p> : sent ? null : <p className="text-[13px] text-muted mt-0.5">{L("เลือกหรือไม่เลือกก็ได้ คนที่เลือกจะได้แจ้งเตือนพร้อมลิงก์ผล", "Optional. The people you choose get a notification with a link.", "可不选。所选人员会收到带链接的通知。")}</p>}</div>
      {sets.length ? <div data-guide="form-send-sets" className="space-y-1.5"><p className="text-[12.5px] text-muted">{L(`ชุดของ ${branchName}`, `${branchName} sets`, `${branchName} 的组合`)}</p><div className="flex flex-wrap gap-2">{sets.map((s) => { const all = s.people.every((x) => value.includes(x) || got.has(x)); return drop === s.id
        ? <span key={s.id} className="inline-flex items-center gap-1.5 text-[12.5px]">{L(`เอาชุด “${s.name}” ออก`, `Remove “${s.name}”?`, `移除「${s.name}」？`)}<Button size="sm" variant="danger" loading={busy} onClick={() => void post({ action: "set_remove", id: s.id }, L("เอาชุดออกแล้ว", "Set removed", "已移除组合"))}>{L("เอาออก", "Remove", "移除")}</Button><Button size="sm" variant="ghost" onClick={() => setDrop(null)}>{L("ไม่เอาออก", "Keep", "保留")}</Button></span>
        : <span key={s.id} className="inline-flex items-center rounded-full border border-line bg-surface hover:border-brand/60"><button type="button" disabled={all} title={s.people.map((x) => who(x)?.name).filter(Boolean).join(", ")} onClick={() => add(s.people)} className="inline-flex items-center gap-1.5 h-9 pl-3 pr-1.5 text-[13px] disabled:opacity-50"><Plus size={13} aria-hidden />{s.name}<span className="text-muted">{L(`${s.people.length} คน`, `${s.people.length}`, `${s.people.length} 人`)}</span></button><button type="button" aria-label={L(`เอาชุด ${s.name} ออก`, `Remove set ${s.name}`, `移除组合 ${s.name}`)} onClick={() => setDrop(s.id)} className="h-9 w-8 grid place-items-center text-muted hover:text-ink"><X size={12} /></button></span>; })}</div></div> : null}
      {hints.length ? <div data-guide="form-send-hints" className="space-y-1.5"><p className="text-[12.5px] text-muted">{L("คนที่อาจจะส่งให้ แตะเพื่อเพิ่ม", "People you may want to send to. Tap to add.", "可能的接收人，点击添加")}</p><div className="flex flex-wrap gap-2">{hints.map((h) => { const p = who(h.id)!; return <button key={h.id} type="button" onClick={() => add([h.id])} className={pill}><Avatar name={p.name} src={p.photo} size={28} /><span><span className="block text-[13px] leading-tight" translate="no">{p.name}</span><span className="block text-[11.5px] text-muted leading-tight">{why(h, L)}</span></span><Plus size={14} className="text-brand" aria-hidden /></button>; })}</div></div> : null}
      <div className="space-y-1.5">{value.length ? <p className="text-[12.5px] text-muted">{L(`เลือกไว้ ${value.length} คน`, `${value.length} chosen`, `已选 ${value.length} 人`)}</p> : null}
        <PeoplePick staff={list} branches={[branch]} value={value} onChange={(v) => onChange(v.slice(0, MAX_TO))} prompt={L("เลือกคนรับผล", "Choose recipients", "选择接收人")} /></div>
      {value.length ? name === null ? <button type="button" data-guide="form-send-save" onClick={() => setName("")} className="inline-flex items-center gap-1.5 text-[13px] text-brand hover:underline"><BookmarkPlus size={14} />{L("เก็บรายชื่อนี้เป็นชุดของสาขา", "Save these people as a branch set", "将此名单保存为门店组合")}</button>
        : <form onSubmit={(e) => { e.preventDefault(); void post({ action: "set_save", branch_id: branch, name, people: value }, L("เก็บเป็นชุดของสาขาแล้ว", "Saved for this branch", "已保存为门店组合")); }} className="flex flex-wrap items-center gap-2"><input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={L("ชื่อชุด เช่น รายงานประจำวัน", "Set name, e.g. Daily report", "组合名称，如：每日报告")} aria-label={L("ชื่อชุด", "Set name", "组合名称")} className="input h-9 flex-1 min-w-[200px] text-[13px]" /><Button size="sm" type="submit" variant="primary" loading={busy} disabled={name.trim().length < 2}>{same ? L("แทนชุดเดิม", "Replace set", "替换原组合") : L("เก็บ", "Save", "保存")}</Button><Button size="sm" type="button" variant="ghost" onClick={() => setName(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button></form> : null}
    </section>
  );
}

/** หลังส่งผลแล้ว: ส่งให้คนอื่นเพิ่ม */
export function SendMore({ run, info, branch, branchName, reload, done }: { run: string; info: SendInfo; branch: string; branchName: string; reload: () => void; done: () => void }) {
  const L = useL(), toast = useToast(), [open, setOpen] = useState(false), [to, setTo] = useState<string[]>([]), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await api("/api/forms", { action: "send", run_id: run, to }); toast.push({ tone: "ok", title: L(`ส่งให้ ${to.length} คนแล้ว`, `Sent to ${to.length}`, `已发送给 ${to.length} 人`) }); setTo([]); setOpen(false); reload(); done(); } catch (e) { toast.push({ tone: "danger", title: L("ส่งไม่สำเร็จ", "Couldn't send", "发送失败"), body: errText(e) }); } finally { setBusy(false); } };
  if (!open) return <Button size="sm" data-guide="form-send-more" onClick={() => setOpen(true)}><Send size={14} />{L("ส่งผลให้คนอื่นเพิ่ม", "Send to more people", "发送给更多人")}</Button>;
  return <div className="space-y-2.5"><SendTo sent info={info} branch={branch} branchName={branchName} value={to} onChange={setTo} reload={reload} /><div className="flex gap-2"><Button size="sm" variant="primary" loading={busy} disabled={!to.length} onClick={() => void go()}>{L("ส่งผล", "Send", "发送")}</Button><Button size="sm" variant="ghost" onClick={() => { setOpen(false); setTo([]); }}>{L("ยกเลิก", "Cancel", "取消")}</Button></div></div>;
}
