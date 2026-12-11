"use client";
// =====================================================================
// งานของฉัน › รอบนับสต๊อก (หน้าร้าน · 0144)
//   หัวหน้าตั้งตารางนับ → รอบของวันนั้นขึ้นที่นี่ให้ทุกคนในสาขา · ใครกด "เริ่มนับ" ก่อน = ผู้รับผิดชอบ (คนอื่นเห็นชื่อ + ช่วยนับต่อได้)
//   กลุ่ม: ตอนนี้ (ถึงเวลา/เลยเวลา/กำลังนับ/นับซ้ำ) · รออนุมัติ · ใกล้ถึง · เสร็จแล้ว
//   เริ่มนับ → เลือกวิธีนับ (กล่อง = กรอกจำนวน · SN = สแกนทุกเครื่อง) ถ้าตารางให้เลือก → /pos/count?session=<id>
//   มุมมอง: ปฏิทิน (ค่าเริ่มต้น · <CountCalendar/> ร่วมกับหลังบ้าน — เห็นเฉพาะสาขาในขอบเขต) | วันนี้ (การ์ดเดิม)
//     กดวัน → <CountDayPanel mode="store"/> (ดูอย่างเดียว + ปุ่มเริ่ม/นับต่อ) · กดแถว → <CountRunDetail mode="store"/> รายสินค้า + รูป
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { Select } from "@/components/ui";
import { CountCalendar, useGhosts, type Focus } from "./count-calendar";
import { CountDayPanel } from "./count-day-panel";
import { CountRunDetail } from "./count-run-detail";
import { bdate, GlassTabs, gridOf, kindTag, useCountDeepLink, type CalPlan } from "./count-shared";
import { bkkToday } from "@/lib/count-schedule";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Package, ScanLine, Clock3, Camera, RefreshCw, CheckCircle2, AlertTriangle, CalendarClock, Users, XCircle, Play, Eye, CalendarDays, LayoutGrid } from "lucide-react";
import { Button, Modal, Badge } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import type { CountRun, RunPhase } from "@/lib/server/count-runs";

type Kind = "qty" | "sn";
type Payload = { runs: CountRun[]; can_approve: boolean; me: string | null; now: string };

const NOW_PHASES: RunPhase[] = ["open", "overdue", "counting", "recount"];
const EARLY_MS = 12 * 3600_000; // เริ่มได้ก่อนเวลา 12 ชม. (ตรงกับ pos_count_run_start)

/** ระยะเวลาแบบอ่านง่าย (นาที / ชม. / วัน) */
export function useDuration() {
  const L = useL();
  return (ms: number) => {
    const m = Math.max(1, Math.round(Math.abs(ms) / 60000));
    if (m < 60) return L(`${m} นาที`, `${m} min`, `${m} 分钟`);
    const h = Math.floor(m / 60), r = m % 60;
    if (h < 48) return r ? L(`${h} ชม. ${r} นาที`, `${h}h ${r}m`, `${h} 小时 ${r} 分`) : L(`${h} ชม.`, `${h}h`, `${h} 小时`);
    const d = Math.round(h / 24);
    return L(`${d} วัน`, `${d} days`, `${d} 天`);
  };
}

/** รอบที่ต้องทำตอนนี้ (ป้ายแจ้งเตือน) */
export const runIsNow = (r: Pick<CountRun, "phase">) => NOW_PHASES.includes(r.phase);

/** embedded = ฝังในหน้า /pos/count (ค่าเริ่มต้นมุมมอง "วันนี้" · ไม่แสดงกลุ่มเสร็จแล้ว เพราะมีตารางประวัติด้านล่าง)
 *  onOpenSession = เปิดรอบนับในหน้าเดียวกัน (แทนการเปลี่ยนหน้าไป /pos/count?session=) */
/** part (หน้า /pos/count): "strip" = แถบ "ต้องทำตอนนี้" บรรทัดเดียว (เริ่มนับ/นับต่อ/ตรวจ-อนุมัติ) · "calendar" = ปฏิทินอย่างเดียว (ไม่มีการ์ด "วันนี้") */
export function CountRunsBoard({ branchId, embedded = false, onOpenSession, part }: { branchId: string | null; embedded?: boolean; onOpenSession?: (sessionId: string) => void; part?: "strip" | "calendar" }) {
  const L = useL();
  const toast = useToast();
  const router = useRouter();
  const dur = useDuration();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [choose, setChoose] = useState<CountRun | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const [view, setView] = useState<"calendar" | "today">(embedded ? "today" : "calendar");
  const [detail, setDetail] = useState<CountRun | null>(null);
  useCountDeepLink({ api: "/api/pos/count-runs", run: detail, setRun: setDetail });

  const load = useCallback(async () => {
    if (!branchId) return;
    try {
      const r = await fetch(`/api/pos/count-runs?branch_id=${branchId}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setData(j); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [branchId]);
  useEffect(() => {
    setData(null); void load();
    const t = setInterval(() => { if (!document.hidden) void load(); }, 30000);
    const c = setInterval(() => setTick(Date.now()), 30000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [load]);

  const runs = useMemo(() => data?.runs ?? [], [data]);
  const groups = useMemo(() => {
    const byStart = (a: CountRun, b: CountRun) => Date.parse(a.starts_at) - Date.parse(b.starts_at);
    return [
      { key: "now", label: L("ตอนนี้", "Now", "现在"), tone: "text-brand", dot: "bg-brand", items: runs.filter(runIsNow).sort((a, b) => Number(b.phase === "overdue") - Number(a.phase === "overdue") || byStart(a, b)) },
      { key: "review", label: L("รออนุมัติ", "Awaiting approval", "待审批"), tone: "text-warn", dot: "bg-warn", items: runs.filter((r) => r.phase === "review").sort(byStart) },
      { key: "upcoming", label: L("ใกล้ถึง", "Upcoming", "即将开始"), tone: "text-muted", dot: "border border-muted/60", items: runs.filter((r) => r.phase === "upcoming").sort(byStart) },
      { key: "done", label: L("เสร็จแล้ว", "Finished", "已完成"), tone: "text-ok", dot: "bg-ok", items: runs.filter((r) => r.phase === "done" || r.phase === "cancelled").sort((a, b) => byStart(b, a)) },
    ];
  }, [runs, L]);

  async function start(run: CountRun, kind: Kind | null) {
    setBusy(run.id);
    try {
      const r = await fetch("/api/pos/count-runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "start", run_id: run.id, kind }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setChoose(null);
      if (j.existing && !j.mine) toast.push({ tone: "info", title: L(`${j.claimed_by_name ?? "เพื่อนร่วมงาน"} เริ่มรอบนี้ไปแล้ว`, `${j.claimed_by_name ?? "A colleague"} already started this round`, `${j.claimed_by_name ?? "同事"} 已开始本轮`), body: L("คุณช่วยนับในรอบเดียวกันได้", "You can help count in the same round", "您可以协助盘点") });
      if (onOpenSession) onOpenSession(j.session_id); else router.push(`/pos/count/${j.session_id}`);
    } catch (e) {
      toast.push({ tone: "danger", title: L("เริ่มนับไม่สำเร็จ", "Couldn't start", "无法开始"), body: e instanceof Error ? e.message : String(e) });
      void load();
    } finally { setBusy(null); }
  }
  function onPrimary(run: CountRun) {
    if (run.session_id && run.phase !== "cancelled") { if (onOpenSession) onOpenSession(run.session_id); else router.push(`/pos/count/${run.session_id}`); return; }
    if (run.kind_allowed === "choose") setChoose(run);
    else void start(run, run.kind_allowed);
  }

  const kindLabel = (k: CountRun["kind_allowed"] | Kind | null) => k === "qty" ? L("นับแบบกล่อง", "Box count", "按箱盘点") : k === "sn" ? L("นับแบบ SN", "Serial count", "序列号盘点") : L("ให้เลือกตอนเริ่ม", "Choose at start", "开始时选择");
  const time = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  const day = (d: string) => new Date(d + "T12:00:00+07:00").toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" });

  function card(run: CountRun) {
    const starts = Date.parse(run.starts_at), due = Date.parse(run.due_at);
    const active = runIsNow(run);
    const late = tick > due && (run.phase === "open" || run.phase === "overdue" || run.phase === "counting" || run.phase === "recount");
    const pct = run.progress && run.progress.total ? Math.round((run.progress.done / run.progress.total) * 100) : 0;
    const canStartEarly = run.phase === "upcoming" && tick >= starts - EARLY_MS;
    const primary: { label: string; icon: React.ReactNode; strong: boolean; disabled?: boolean } | null =
      run.phase === "open" || run.phase === "overdue" ? { label: L("เริ่มนับ", "Start count", "开始盘点"), icon: <Play size={14} />, strong: true }
      : run.phase === "counting" ? { label: L("นับต่อ", "Continue", "继续盘点"), icon: <ClipboardCheck size={14} />, strong: true }
      : run.phase === "recount" ? { label: L("นับซ้ำ", "Recount", "复盘"), icon: <RefreshCw size={14} />, strong: true }
      : run.phase === "review" ? { label: data?.can_approve ? L("ตรวจ/อนุมัติ", "Review", "审核") : L("ดูผล", "View result", "查看结果"), icon: <Eye size={14} />, strong: !!data?.can_approve }
      : run.phase === "done" ? { label: L("ดูผล", "View result", "查看结果"), icon: <Eye size={14} />, strong: false }
      : run.phase === "upcoming" ? { label: canStartEarly ? L("เริ่มนับก่อนเวลา", "Start early", "提前开始") : L("ยังไม่ถึงเวลา", "Not yet", "未到时间"), icon: <Play size={14} />, strong: false, disabled: !canStartEarly }
      : null;
    const chipBase = "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12px] font-medium";
    const countdown =
      run.phase === "upcoming" ? <span className={`${chipBase} bg-aqua/50 text-ink`}><Clock3 size={13} />{L(`เริ่มในอีก ${dur(starts - tick)}`, `Starts in ${dur(starts - tick)}`, `${dur(starts - tick)} 后开始`)}</span>
      : active ? (late ? <span className={`${chipBase} bg-danger/12 text-danger font-semibold`}><AlertTriangle size={13} />{L(`เลยมา ${dur(tick - due)}`, `${dur(tick - due)} overdue`, `已超时 ${dur(tick - due)}`)}</span>
        : <span className={`${chipBase} ${due - tick < 30 * 60000 ? "bg-warn/15 text-warn font-semibold" : "bg-lavender/55 text-ink"}`}><Clock3 size={13} />{L(`เหลือ ${dur(due - tick)}`, `${dur(due - tick)} left`, `剩余 ${dur(due - tick)}`)}</span>)
      : run.phase === "review" ? <span className={`${chipBase} bg-info/12 text-ink`}><Clock3 size={13} />{L("ส่งตรวจแล้ว", "Submitted", "已提交")}{run.submitted_at ? ` · ${time(run.submitted_at)}` : ""}{run.late ? <span className="text-danger"> · {L("ช้ากว่ากำหนด", "late", "迟交")}</span> : null}</span>
      : run.phase === "done" ? <span className={`${chipBase} bg-ok/12 text-ok`}><CheckCircle2 size={13} />{L("อนุมัติแล้ว", "Approved", "已批准")}{run.approved_at ? ` · ${day(run.approved_at.slice(0, 10))}` : ""}</span>
      : run.phase === "cancelled" ? <span className={`${chipBase} bg-surface2 text-muted`}>{L("ยกเลิก", "Cancelled", "已取消")}{run.cancel_reason ? ` — ${run.cancel_reason}` : ""}</span> : null;
    const k = run.kind ?? run.kind_allowed;
    const tile = late ? "bg-danger/10 text-danger" : run.phase === "done" ? "bg-ok/10 text-ok" : run.phase === "review" || run.phase === "recount" ? "bg-warn/12 text-warn" : active ? "bg-brand/10 text-brand" : "bg-surface2 text-muted";
    return (
      <div key={run.id} className={`card p-4 flex flex-col gap-3 ${late ? "!border-danger/40" : active ? "!border-brand/30" : ""} ${run.phase === "cancelled" ? "opacity-60" : ""}`}>
        <div className="relative flex items-start gap-3">
          <span className={`w-10 h-10 rounded-2xl grid place-items-center shrink-0 ${tile}`}>
            {run.phase === "done" ? <CheckCircle2 size={19} /> : run.phase === "cancelled" ? <XCircle size={19} /> : late ? <AlertTriangle size={19} /> : <ClipboardCheck size={19} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug truncate" title={run.plan_name}>{run.plan_name}</p>
            <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1 flex-wrap">
              <CalendarClock size={11} />{day(run.run_date)} · {time(run.starts_at)}–{time(run.due_at)}
              {run.count_no ? <span className="font-mono">· {run.count_no}</span> : null}
            </p>
          </div>
          {run.phase === "overdue" ? <Badge tone="danger">{L("เลยเวลา", "Overdue", "逾期")}</Badge> : run.phase === "recount" ? <Badge tone="warn">{L("ต้องนับซ้ำ", "Recount", "需复盘")}</Badge> : run.phase === "counting" ? <Badge tone="info">{L("กำลังนับ", "Counting", "盘点中")}</Badge> : run.phase === "open" ? <Badge tone="brand">{L("ถึงเวลานับ", "Open", "可开始")}</Badge> : null}
        </div>

        <div className="relative flex items-center">{countdown}</div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg ${kindTag(k)}`}>
            <span className="inline-flex">{k === "sn" ? <ScanLine size={12} /> : k === "qty" ? <Package size={12} /> : <ClipboardCheck size={12} />}</span>
            {kindLabel(k)}
          </span>
          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg ${run.require_photo && !run.photos && run.session_id ? "bg-warn/12 text-warn" : "bg-surface2"}`}>
            <Camera size={12} />{run.photos} {L("รูป", "photos", "张")}{run.require_photo ? L(" · ต้องแนบรูป", " · photo required", " · 须附照片") : ""}
          </span>
          {run.mode === "freeze" ? <span className="px-2 py-1 rounded-lg bg-surface2">{L("ล็อกสต๊อกระหว่างนับ", "Freeze", "冻结")}</span> : null}
        </div>

        {run.claimed_by ? (
          <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
            <Users size={12} />
            <span className="truncate">{data?.me === run.claimed_by ? L("คุณรับรอบนี้", "You took this round", "您负责本轮") : L(`${run.claimed_by_name ?? "—"} รับรอบนี้`, `Taken by ${run.claimed_by_name ?? "—"}`, `${run.claimed_by_name ?? "—"} 负责`)}{run.claimed_at ? ` · ${time(run.claimed_at)}` : ""}</span>
            {active && data?.me !== run.claimed_by ? <span className="text-brand shrink-0">· {L("ช่วยนับได้", "you can help", "可协助")}</span> : null}
          </div>
        ) : active ? <p className="text-[11.5px] text-muted">{L("ยังไม่มีใครรับ — คนแรกที่กดเริ่มเป็นผู้รับผิดชอบ", "Nobody yet — first to start owns it", "尚无人负责 — 先开始者负责")}</p> : null}

        {run.progress ? (
          <div className="flex items-center gap-2">
            <span className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${pct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} /></span>
            <span className="text-[11px] tnum text-muted shrink-0">{run.progress.done}/{run.progress.total} · {pct}%</span>
          </div>
        ) : null}

        {primary ? (
          <Button data-guide="count-run-start" variant={primary.strong ? "primary" : "soft"} className="w-full !h-11 mt-auto" disabled={primary.disabled} loading={busy === run.id} onClick={() => onPrimary(run)}>
            {primary.icon}{primary.label}
          </Button>
        ) : null}
      </div>
    );
  }

  const overlays = (<>
      <CountRunDetail run={detail} mode="store" onClose={() => setDetail(null)} onPrimary={(r) => { setDetail(null); onPrimary(r); }} />

      <Modal open={!!choose} onClose={() => setChoose(null)} title={L("เลือกวิธีนับ", "Choose how to count", "选择盘点方式")} size="lg">
        <div data-guide="count-kind-choose" className="space-y-3">
          <p className="text-[12.5px] text-muted">{choose?.plan_name} · {choose ? `${time(choose.starts_at)}–${time(choose.due_at)}` : ""}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {([
              ["qty", <Package key="i" size={26} />, L("นับแบบกล่อง", "Box count", "按箱盘点"), L("เร็ว · กรอกจำนวนที่เหลือของแต่ละสินค้า (1 กล่อง = 1 ชิ้น) ไม่ต้องสแกน SN", "Fast · enter how many of each product are left (1 box = 1 unit), no SN scan", "快速 · 输入每个商品剩余数量（1箱=1件），无需扫SN"),
                L("สินค้ามี SN: เห็นผลต่างแต่ไม่ปรับยอดอัตโนมัติ (ต้องนับแบบ SN เพื่อรู้ว่าเครื่องไหน)", "Serial items: variance shown but not auto-posted (needs SN count to know which unit)", "序列号商品：显示差异但不自动调整")],
              ["sn", <ScanLine key="i" size={26} />, L("นับแบบ SN", "Serial count", "序列号盘点"), L("ละเอียด · สแกนทุกเครื่อง เห็นว่าเครื่องไหนหาย / เกิน / ขายไปแล้ว", "Detailed · scan every unit to see which are missing / extra / already sold", "详细 · 扫描每台，查看缺失/多出/已售"),
                L("สินค้าไม่มี SN ยังกรอกจำนวนเหมือนเดิม", "Non-serial items are still counted by quantity", "非序列号商品仍按数量")],
            ] as const).map(([k, icon, title, body, foot]) => (
              <button key={k} type="button" disabled={!!busy} onClick={() => choose && void start(choose, k)}
                className="text-left rounded-2xl border border-line hover:border-brand/50 hover:bg-brand/5 active:scale-[.99] transition p-4 min-h-[170px] flex flex-col gap-2 disabled:opacity-50">
                <span className={`w-12 h-12 rounded-2xl grid place-items-center ${kindTag(k)}`}>{icon}</span>
                <span className="text-base font-semibold">{title}</span>
                <span className="text-[12.5px] leading-relaxed">{body}</span>
                <span className="text-[11px] text-muted mt-auto">{foot}</span>
              </button>
            ))}
          </div>
          {busy ? <p className="text-[12px] text-muted">{L("กำลังเปิดรอบนับ…", "Opening count…", "正在开启盘点…")}</p> : null}
        </div>
      </Modal>
  </>);
  if (part === "strip") {
    const now = runs.filter((r) => runIsNow(r) || r.phase === "review").sort((a, b) => Number(b.phase === "overdue") - Number(a.phase === "overdue") || Date.parse(a.starts_at) - Date.parse(b.starts_at));
    if (!now.length) return <>{overlays}</>;
    return (
      <div data-guide="count-now-strip" className="rounded-2xl border border-brand/30 bg-brand/[0.05] px-3 py-2 flex items-center gap-2 overflow-x-auto">
        <span className="text-[12px] font-semibold text-brand shrink-0 flex items-center gap-1"><ClipboardCheck size={14} />{L("ต้องทำตอนนี้", "To do now", "现在要做")}</span>
        {now.map((r) => {
          const late = r.phase === "overdue" || (tick > Date.parse(r.due_at) && runIsNow(r));
          const lab = r.phase === "open" || r.phase === "overdue" ? L("เริ่มนับ", "Start", "开始") : r.phase === "counting" ? L("นับต่อ", "Continue", "继续") : r.phase === "recount" ? L("นับซ้ำ", "Recount", "复盘") : data?.can_approve ? L("ตรวจ/อนุมัติ", "Review", "审核") : L("รออนุมัติ", "Awaiting", "待审批");
          return (
            <span key={r.id} className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border bg-surface pl-2.5 pr-1 py-1 text-[12px] ${late ? "border-danger/40" : "border-line"}`}>
              <span className="max-w-[160px] truncate" title={r.plan_name}>{r.plan_name}</span>
              <span className={`text-[10.5px] ${late ? "text-danger font-medium" : "text-muted"}`}>{late ? L("เลยเวลา", "overdue", "逾期") : time(r.due_at)}</span>
              <Button size="sm" variant={r.phase === "review" && !data?.can_approve ? "ghost" : "primary"} loading={busy === r.id} disabled={r.phase === "review" && !data?.can_approve} onClick={() => onPrimary(r)}>{lab}</Button>
            </span>
          );
        })}
      </div>
    );
  }
  if (part === "calendar") return (
    <div data-guide="count-run-board">
      <StoreCalendar branchId={branchId} onPrimary={onPrimary} busyId={busy} canApprove={!!data?.can_approve} me={data?.me ?? null} onOpenRun={setDetail} />
      {overlays}
    </div>
  );
  return (
    <div data-guide="count-run-board" className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold flex items-center gap-1.5"><ClipboardCheck size={15} />{embedded ? L("รอบนับของสาขานี้ (ตามตาราง)", "Scheduled rounds for this branch", "本店排程盘点") : L("รอบนับสต๊อกของสาขา", "Branch stock-count rounds", "门店盘点轮次")}</h2>
          <p className="work-caption">{L("หัวหน้าตั้งตารางนับไว้ · ใครกดเริ่มก่อนเป็นผู้รับผิดชอบ คนอื่นช่วยนับในรอบเดียวกันได้", "Scheduled by leaders · first to start owns the round; others can help count", "由主管排程 · 先开始者负责，其他人可协助")}</p>
        </div>
        <GlassTabs size="sm" value={view} onChange={setView} items={[{ key: "calendar", icon: <CalendarDays size={14} />, label: L("ปฏิทิน", "Calendar", "日历") }, { key: "today", icon: <LayoutGrid size={14} />, label: L("วันนี้", "Today", "今天"), badge: runs.filter(runIsNow).length || null }]} />
        <Button size="sm" onClick={() => void load()} aria-label={L("รีเฟรช", "Refresh", "刷新")}><RefreshCw size={13} /> {L("รีเฟรช", "Refresh", "刷新")}</Button>
      </div>
      {view === "calendar" ? <StoreCalendar branchId={branchId} onPrimary={onPrimary} busyId={busy} canApprove={!!data?.can_approve} me={data?.me ?? null} onOpenRun={setDetail} /> : null}
      {view === "today" && !branchId ? <div className="card p-8 text-center text-sm text-muted">{L("เลือกสาขาก่อน เพื่อดูการ์ดรอบนับของวันนี้", "Pick a branch to see today's round cards", "请先选择门店")}</div> : null}
      {view === "today" && branchId ? <>
      {error ? <p role="alert" className="text-xs text-danger bg-danger/5 rounded-xl p-3">{error}</p> : null}
      {!data && !error ? <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-48 rounded-[22px]" />)}</div> : null}
      {data && embedded && runs.length && !runs.some((r) => r.phase !== "done" && r.phase !== "cancelled") ? (
        <p className="text-[12.5px] text-muted flex items-center gap-1.5 px-1"><CheckCircle2 size={14} className="text-ok" />{L("ไม่มีรอบตามตารางที่ต้องนับตอนนี้ — รอบที่เสร็จแล้วดูได้ในตารางด้านล่าง", "No scheduled rounds to count right now — finished rounds are in the table below", "目前没有需要盘点的排程 — 已完成的见下方表格")}</p>
      ) : null}
      {data && !runs.length ? (
        <div className={`card text-center ${embedded ? "py-6" : "py-14"}`}>
          <CalendarClock size={26} className="mx-auto text-muted/50 mb-3" />
          <p className="text-sm">{L("ยังไม่มีรอบนับตามตารางของสาขานี้", "No scheduled counts for this branch", "本门店暂无排程盘点")}</p>
          {embedded ? <p className="work-caption mt-1">{L("เปิดรอบนับเองได้ที่ปุ่ม “เปิดรอบนับเอง”", "You can still start a count yourself with “Start a count”", "仍可用「自行开盘点」开始")}</p> : null}
          <p className="work-caption mt-1">{L("หัวหน้าตั้งตารางนับได้ที่หลังบ้าน › งานของฉัน › รอบนับสต๊อก", "Leaders schedule counts in back office › My work › Stock counts", "主管可在后台排程")}</p>
        </div>
      ) : null}
      {data ? groups.filter((g) => g.items.length && !(embedded && g.key === "done")).map((g) => (
        <section key={g.key}>
          <p className={`text-[11px] uppercase tracking-wider font-semibold mb-2 flex items-center gap-1.5 ${g.tone}`}><span className={`w-2 h-2 rounded-full ${g.dot}`} />{g.label}<span className="min-w-[20px] h-5 px-1.5 rounded-full bg-surface2 text-muted text-[11px] tnum grid place-items-center normal-case tracking-normal">{g.items.length}</span></p>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{g.items.map(card)}</div>
        </section>
      )) : null}
      </> : null}
      {overlays}
    </div>
  );
}

// ── ปฏิทินรอบนับของสาขา (หน้าร้าน) — ข้อมูลจาก /api/pos/count-runs?branch_id=all&from&to&plans=1 (เฉพาะสาขาในขอบเขต) ──
type CalPayload = { runs: CountRun[]; plans?: CalPlan[]; branches: { id: string; name: string }[] };
function StoreCalendar({ branchId, onPrimary, busyId, canApprove, me, onOpenRun }: {
  branchId: string | null; onPrimary: (r: CountRun) => void; busyId: string | null; canApprove: boolean; me: string | null; onOpenRun: (r: CountRun) => void;
}) {
  const L = useL();
  const [month, setMonth] = useState(() => bkkToday().slice(0, 7));
  const [d, setD] = useState<CalPayload | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [branch, setBranch] = useState(branchId ?? "");
  const [focus, setFocus] = useState<Focus>("all");
  const [day, setDay] = useState<string | null>(null);
  const grid = useMemo(() => gridOf(month), [month]);
  useCountDeepLink({ api: "/api/pos/count-runs", day, setDay, setMonth });
  const today = bkkToday();
  useEffect(() => setBranch(branchId ?? ""), [branchId]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      let r = await fetch(`/api/pos/count-runs?branch_id=all&from=${grid.from}&to=${grid.to}&plans=1`, { cache: "no-store" });
      if (r.status === 403 && branchId) r = await fetch(`/api/pos/count-runs?branch_id=${branchId}&from=${grid.from}&to=${grid.to}&plans=1`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setD(j); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [grid.from, grid.to, branchId]);
  useEffect(() => { void load(); }, [load]);
  const runs = useMemo(() => (d?.runs ?? []).filter((r) => !branch || r.branch_id === branch), [d, branch]);
  const plans = d?.plans ?? [];
  const ghosts = useGhosts(plans, runs, grid.days, today, branch);
  const branches = d?.branches ?? [];
  if (err && !d) return <p role="alert" className="text-xs text-danger bg-danger/5 rounded-xl p-3">{err}</p>;
  return (
    <div data-guide="count-store-calendar">
      <CountCalendar runs={runs} plans={plans} month={month} setMonth={setMonth} today={today} branch={branch} focus={focus} setFocus={setFocus} onDay={setDay} loading={loading || !d}
        controls={branches.length > 1 ? (
          <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="h-10 flex-1 sm:flex-none min-w-[140px] sm:w-auto max-w-[240px] text-[13px]" aria-label={L("สาขา", "Branch", "门店")}>
            <option value="">{L("ทุกสาขาที่ดูแล", "All my branches", "我负责的全部门店")}</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        ) : null} />
      <CountDayPanel day={day} today={today} runs={day ? runs.filter((r) => bdate(r.starts_at) === day) : []} ghosts={day ? ghosts.get(day) ?? [] : []} mode="store"
        onClose={() => setDay(null)} onOpenRun={onOpenRun} store={{ busyId, canApprove, me, onPrimary }} />
    </div>
  );
}
