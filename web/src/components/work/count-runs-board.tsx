"use client";
// =====================================================================
// รอบนับสต๊อกของสาขา (หน้าร้าน · 0144) — ใช้ในหน้านับสต๊อก /pos/count
//   หัวหน้าตั้งตารางนับ → ใครกด "เริ่มนับ" ก่อน = ผู้รับผิดชอบ (คนอื่นเห็นชื่อ + ช่วยนับต่อได้)
//   เริ่มนับ → เลือกวิธีนับ (กล่อง = กรอกจำนวน · SN = สแกนทุกเครื่อง) ถ้าตารางให้เลือก → /pos/count/<session>
//   ปฏิทิน: กดวัน → <CountDayPanel mode="store"/> · กดแถว → <CountRunDetail mode="store"/> รายสินค้า + รูป
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { Select } from "@/components/ui";
import { CountCalendar, useGhosts, type Focus } from "./count-calendar";
import { CountDayPanel } from "./count-day-panel";
import { CountRunDetail } from "./count-run-detail";
import { bdate, gridOf, kindTag, useCountDeepLink, type CalPlan } from "./count-shared";
import { bkkToday } from "@/lib/count-schedule";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Package, ScanLine } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import type { CountRun } from "@/lib/server/count-runs";
import { runIsNow } from "./run-now";

type Kind = "qty" | "sn";
type Payload = { runs: CountRun[]; can_approve: boolean; me: string | null; now: string };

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

/** ส่วนของหน้านับสต๊อก /pos/count (รายการงานอยู่ที่ งานของฉัน › งานสาขา)
 *  part "strip" = แถบ "ต้องทำตอนนี้" บรรทัดเดียว (เริ่มนับ/นับต่อ/ตรวจ-อนุมัติ) · "calendar" = ปฏิทินรอบนับของสาขา
 *  onOpenSession = เปิดรอบนับในหน้าเดียวกัน (แทนการเปลี่ยนหน้าไป /pos/count/<id>) */
export function CountRunsBoard({ branchId, onOpenSession, part }: { branchId: string | null; onOpenSession?: (sessionId: string) => void; part: "strip" | "calendar" }) {
  const L = useL();
  const toast = useToast();
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [choose, setChoose] = useState<CountRun | null>(null);
  const [tick, setTick] = useState(() => Date.now());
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

  const time = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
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
    if (!now.length) return <>{error ? <p role="alert" className="text-xs text-danger bg-danger/5 rounded-xl p-3">{error}</p> : null}{overlays}</>;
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
  return (
    <div data-guide="count-run-board">
      <StoreCalendar branchId={branchId} onPrimary={onPrimary} busyId={busy} canApprove={!!data?.can_approve} me={data?.me ?? null} onOpenRun={setDetail} />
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
