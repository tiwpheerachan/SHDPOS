"use client";
// งานสาขา (หน้าร้าน) — ฟอร์มประเมิน + รอบนับสต๊อก + ลูกค้าเข้าร้าน อยู่ที่เดียว
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, ClipboardCheck, FileCheck2, Plus } from "lucide-react";
import { Badge, Button, Modal, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { NOW_PHASES, type FormRun } from "@/lib/forms";
import type { CountRun } from "@/lib/server/count-runs";
import { PHASE_TONE, NotReady, api, dayText, errText, phaseText, runLink, slotText } from "./form-text";
import { countHref, countJob, countNote, formJob, type Job } from "./jobs-shared";
import { useCountDeepLink } from "@/components/work/count-shared";
import { lazyPanel } from "@/components/ui/lazy-view";
import { TrafficQuick } from "./traffic-quick";

const CountRunDetail = lazyPanel(() => import("@/components/work/count-run-detail").then((m) => m.CountRunDetail));
type Payload = { ready: boolean; today: string; runs: FormRun[]; forms: { id: string; name: string; description: string }[] };
export function JobsStore() {
  const L = useL(), toast = useToast(), router = useRouter(), { employee, branchId } = useSession();
  const okForm = can(employee, "form.fill"), okCount = can(employee, "inventory.count"), okLog = can(employee, "traffic.log"), okTraffic = okLog || can(employee, "traffic.view");
  const [f, setF] = useState<Payload | null>(null), [counts, setCounts] = useState<CountRun[] | null>(null), [err, setErr] = useState(""), [pick, setPick] = useState(false), [busy, setBusy] = useState(""), [more, setMore] = useState(false), [run, setRun] = useState<CountRun | null>(null);
  useCountDeepLink({ api: "/api/pos/count-runs", run, setRun });
  const load = useCallback(async () => {
    if (!branchId) return; const bad: string[] = [];
    await Promise.all([
      okForm ? api<Payload>(`/api/forms?part=store&branch_id=${branchId}`).then(setF).catch((e) => bad.push(errText(e))) : null,
      okCount ? api<{ runs: CountRun[] }>(`/api/pos/count-runs?branch_id=${branchId}`).then((j) => setCounts(j.runs)).catch((e) => bad.push(errText(e))) : null,
    ]); setErr(bad.join(" · "));
  }, [branchId, okForm, okCount]);
  useEffect(() => { setF(null); setCounts(null); void load(); const t = setInterval(() => { if (!document.hidden) void load(); }, 60_000); return () => clearInterval(t); }, [load]);
  const groups = useMemo(() => {
    const all = [...(f?.ready ? f.runs.map(formJob) : []), ...(counts ?? []).map((r) => countJob(r, L))], by = (a: Job, b: Job) => a.starts_at.localeCompare(b.starts_at), mine = (j: Job) => Number(j.people.some((p) => p.id === employee?.id)), late = (j: Job) => Number(j.phase === "overdue");
    return { now: all.filter((j) => NOW_PHASES.includes(j.phase)).sort((a, b) => mine(b) - mine(a) || late(b) - late(a) || by(a, b)), next: all.filter((j) => j.phase === "upcoming").sort(by), done: all.filter((j) => ["submitted", "reviewed", "cancelled"].includes(j.phase)).sort((a, b) => by(b, a)) };
  }, [f, counts, L, employee?.id]);
  if (!branchId) return <p className="rounded-2xl border border-line bg-surface p-6 text-center text-[13.5px] text-muted">{L("เลือกสาขาจากแถบด้านบนก่อน งานของสาขาจะขึ้นที่นี่", "Pick a branch in the top bar to see its tasks", "请先在顶部选择门店")}</p>;
  // รอบที่ต้องนับตอนนี้ = ไปนับ · รอบที่นับแล้วหรือยังไม่ถึง = ดูรายละเอียดผลนับรายสินค้า
  const openJob = (j: Job) => (j.count && !NOW_PHASES.includes(j.phase) ? setRun(j.count) : router.push(j.count ? countHref(j.count) : runLink(j.id)));
  const start = async (id: string) => { setBusy(id); try { const r = await api<{ id: string }>("/api/forms", { action: "run_new", branch_id: branchId, form_id: id }); router.push(runLink(r.id)); } catch (e) { toast.push({ tone: "danger", title: L("เปิดแบบฟอร์มไม่สำเร็จ", "Couldn't open form", "无法打开表单"), body: errText(e) }); setBusy(""); } };
  const loading = (okForm && !f) || (okCount && !counts);
  const row = (j: Job) => (
    <li key={j.key}><button type="button" onClick={() => openJob(j)} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface2/60">
      {j.kind === "count" ? <ClipboardCheck size={18} className="text-muted shrink-0" /> : <FileCheck2 size={18} className="text-muted shrink-0" />}
      <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium truncate">{j.title}</span><span className="block text-[12px] text-muted">{j.kind === "count" ? L("นับสต๊อก", "Stock count", "盘点") : L(`แบบฟอร์ม ${j.form!.questions} ข้อ`, `Form, ${j.form!.questions} questions`, `表单 ${j.form!.questions} 题`)} · {dayText(j.date, L)} {slotText(j, L)}{j.by ? ` · ${j.by}` : ""}{countNote(j, L) ? <> · <span className={j.count!.diff?.lines ? "text-warn font-medium" : ""}>{countNote(j, L)}</span></> : null}</span>{j.people.length ? <span className={`block text-[12px] ${j.people.some((p) => p.id === employee?.id) ? "text-brand font-medium" : "text-muted"}`}>{j.people.some((p) => p.id === employee?.id) ? L("มอบให้คุณ", "Assigned to you", "分派给您") : L("มอบให้", "Assigned to", "分派给")}{j.people.filter((p) => p.id !== employee?.id).length ? ` ${j.people.filter((p) => p.id !== employee?.id).map((p) => p.name).join(", ")}` : ""}</span> : null}</span>
      {j.pct !== null ? <b className={`tnum text-[14px] ${j.passed === false ? "text-danger" : ""}`}>{j.pct}%</b> : null}
      <Badge tone={PHASE_TONE[j.phase]}>{j.label ?? phaseText(j.phase, L)}</Badge><ChevronRight size={15} className="text-muted shrink-0" />
    </button></li>);
  const block = (t: string, list: Job[], guide?: string) => list.length ? <section data-guide={guide}><h2 className="text-[13px] font-medium text-muted mb-1.5">{t} {list.length}</h2><ul className="rounded-2xl border border-line bg-surface divide-y divide-line overflow-hidden">{list.map(row)}</ul></section> : null;
  return (
    <div data-guide="jobs-store" className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      <div className="space-y-4 min-w-0">
        <div className="flex items-center gap-2"><h2 className="text-[16px] font-semibold flex-1">{L("งานตามตาราง", "Scheduled tasks", "计划任务")}</h2>{okCount ? <Button data-guide="jobs-count-page" size="sm" variant="ghost" onClick={() => router.push("/pos/count")}><ClipboardCheck size={14} />{L("หน้านับสต๊อก", "Stock count page", "盘点页")}</Button> : null}{okForm && f?.ready && f.forms.length ? <Button data-guide="jobs-adhoc" size="sm" onClick={() => setPick(true)}><Plus size={14} />{L("กรอกแบบฟอร์มเอง", "Fill in a form", "自行填写表单")}</Button> : null}</div>
        {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}
        {loading && !err ? <Skeleton className="h-40" /> : null}
        {f && !f.ready ? <NotReady /> : null}
        {!loading && !groups.now.length ? <p className="rounded-2xl border border-line bg-surface px-4 py-5 text-[13.5px] text-muted">{groups.next.length ? L("ตอนนี้ไม่มีงานค้าง งานถัดไปอยู่ด้านล่าง", "Nothing due now. Next tasks are below.", "目前没有待办，后续任务见下方") : L("ยังไม่มีงานที่หัวหน้าตั้งไว้ให้สาขานี้", "No tasks scheduled for this branch yet", "主管尚未为本门店安排任务")}</p> : null}
        {block(L("ต้องทำตอนนี้", "Due now", "现在要做"), groups.now, "jobs-now")}
        {block(L("ใกล้ถึง", "Coming up", "即将开始"), more ? groups.next : groups.next.slice(0, 5))}
        {block(L("ส่งแล้ว", "Submitted", "已提交"), more ? groups.done : groups.done.slice(0, 5))}
        {groups.next.length > 5 || groups.done.length > 5 ? <Button size="sm" variant="ghost" onClick={() => setMore((v) => !v)}>{more ? L("แสดงน้อยลง", "Show less", "收起") : L("แสดงทั้งหมด", "Show all", "显示全部")}</Button> : null}
      </div>
      {okTraffic ? <TrafficQuick key={branchId} branchId={branchId} canLog={okLog} /> : null}
      <CountRunDetail run={run} mode="store" onClose={() => setRun(null)} onPrimary={() => router.push("/pos/count")} />
      <Modal open={pick} onClose={() => setPick(false)} title={L("เลือกแบบฟอร์ม", "Choose a form", "选择表单")}><ul className="divide-y divide-line">{f?.forms?.map((x) => <li key={x.id}><button type="button" disabled={!!busy} onClick={() => void start(x.id)} className="w-full text-left px-2 py-3 hover:bg-surface2 rounded-lg disabled:opacity-50"><span className="block text-[14px] font-medium">{x.name}</span>{x.description ? <span className="block text-[12px] text-muted">{x.description}</span> : null}</button></li>)}</ul></Modal>
    </div>
  );
}
