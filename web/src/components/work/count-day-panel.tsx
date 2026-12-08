"use client";
// แผงรายวันของปฏิทินรอบนับ — ใช้ร่วมหลังบ้าน (mode="admin") / หน้าร้าน (mode="store")
//   บน: แท็บสถานะพร้อมจำนวน (ทั้งหมด · ยังไม่เริ่ม · กำลังนับ · รออนุมัติ · ตรงครบ · มีผลต่าง · พลาด) + ตัวกรองตาราง (ถ้ามีหลายตาราง)
//   แถวละบรรทัด: สาขา · สถานะ · ผู้นับ+เวลา · ความคืบหน้า · ผลต่าง · รูป — กดแถว = รายละเอียดรอบนับ
//   admin: ⋯ / คลิกขวา = เลื่อน/ขยาย/ปรับเวลา/ยกเลิก/กู้คืน/ประวัติ · ติ๊กหลายแถว → ทำพร้อมกัน
//   store: ปุ่มเริ่มนับ/นับต่อ/ดูผล ตามสิทธิ์
//   0146: Excel ทั้งวัน (ทุกสาขา: สถานะ · ผู้นับ · เวลา · สรุปผลต่าง) + แชร์ลิงก์ในระบบ (&day=YYYY-MM-DD)
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Download, Share2, MoreHorizontal, Camera, Clock, XCircle, RotateCcw, History, CircleDashed, CalendarDays, Play, ClipboardCheck, Eye, CheckSquare, ChevronRight, CheckCircle2, AlertTriangle, ListChecks } from "lucide-react";
import { Badge, Drawer, EmptyState, Button } from "@/components/ui";
import { ContextMenu, type CtxItem } from "@/components/admin/xgrid";
import { describeSchedule } from "@/lib/count-schedule";
import type { CountRun } from "@/lib/server/count-runs";
import type { Ghost } from "./count-calendar";
import { KindIcon } from "./count-plan-form";
import { downloadExcel, stampFilename } from "@/lib/export";
import { bdate, hasDiff, hm, isSubmitted, kindTag, pctOf, useCountText } from "./count-shared";
import { CountShareDialog } from "./count-share";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type Tab = "all" | "notstarted" | "counting" | "review" | "match" | "diff" | "missed";
const TABS: Record<Tab, (r: CountRun) => boolean> = {
  all: () => true,
  notstarted: (r) => r.phase === "upcoming" || r.phase === "open",
  counting: (r) => r.phase === "counting" || r.phase === "recount",
  review: (r) => r.phase === "review",
  match: (r) => isSubmitted(r) && !!r.diff && !hasDiff(r),
  diff: (r) => isSubmitted(r) && hasDiff(r),
  missed: (r) => r.phase === "overdue",
};
export type AdminActions = {
  canPlan: boolean; busy: string | null;
  moveHour: (r: CountRun) => void; extend: (r: CountRun, min: number) => void; openResch: (r: CountRun) => void;
  cancel: (r: CountRun) => void; restore: (r: CountRun) => void; hist: (r: CountRun) => void;
  bulk: (rs: CountRun[], what: "extend" | "move") => Promise<void>;
};
export type StoreActions = { busyId: string | null; canApprove: boolean; me: string | null; onPrimary: (r: CountRun) => void };

export function CountDayPanel({ day, today, runs, ghosts, mode, onClose, onOpenRun, admin, store }: {
  day: string | null; today: string; runs: CountRun[]; ghosts: Ghost[]; mode: "admin" | "store"; onClose: () => void; onOpenRun: (r: CountRun) => void;
  admin?: AdminActions; store?: StoreActions;
}) {
  const { L, PH, dayLabel, diffText, fmtDT, kindText } = useCountText();
  const [share, setShare] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [plan, setPlan] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ x: number; y: number; r: CountRun } | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ul, setUl] = useState<{ left: number; width: number } | null>(null);
  const [tabsEl, setTabsEl] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const measure = () => { const el = tabRefs.current[tab]; setUl(el ? { left: el.offsetLeft, width: el.offsetWidth } : null); };
    measure();
    if (!tabsEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure); ro.observe(tabsEl);
    return () => ro.disconnect();
  }, [tab, tabsEl, runs.length]);

  const plans = useMemo(() => [...new Map(runs.map((r) => [r.plan_id, r.plan_name])).entries()], [runs]);
  const base = runs.filter((r) => !plan || r.plan_id === plan);
  const counts = Object.fromEntries((Object.keys(TABS) as Tab[]).map((k) => [k, base.filter((r) => TABS[k](r) && (k === "all" || r.phase !== "cancelled")).length])) as Record<Tab, number>;
  const order = (r: CountRun) => ({ overdue: 0, recount: 1, review: 2, counting: 3, open: 4, done: hasDiff(r) ? 1.5 : 6, upcoming: 5, cancelled: 9 } as Record<string, number>)[r.phase];
  const rows = base.filter(TABS[tab]).sort((a, b) => order(a) - order(b) || a.branch_name.localeCompare(b.branch_name));
  const selRows = rows.filter((r) => sel.has(r.id));
  const canAct = mode === "admin" && !!admin?.canPlan;
  const started = (r: CountRun) => !!r.session_id;

  const actions = (r: CountRun): CtxItem[] => !admin ? [] : [
    { header: `${r.branch_name} · ${hm(r.starts_at)}–${hm(r.due_at)}` },
    { label: L("ดูรายละเอียดรอบนับ", "Open round detail", "查看轮次详情"), icon: <Eye size={14} />, onClick: () => onOpenRun(r) },
    "sep",
    { label: L("เลื่อน +1 ชม.", "Move +1 h", "顺延 1 小时"), icon: <Clock size={14} />, disabled: !admin.canPlan || started(r) || r.phase === "cancelled", onClick: () => admin.moveHour(r) },
    { label: L("ขยายเวลา +1 ชม.", "Extend +1 h", "延长 1 小时"), icon: <Clock size={14} />, disabled: !admin.canPlan || r.phase === "cancelled" || r.phase === "done", onClick: () => admin.extend(r, 60) },
    { label: L("ปรับเวลาเอง…", "Set time…", "调整时间…"), icon: <CalendarDays size={14} />, disabled: !admin.canPlan || r.phase === "cancelled" || r.phase === "done", onClick: () => admin.openResch(r) },
    r.phase === "cancelled"
      ? { label: L("กู้คืนรอบนี้", "Restore", "恢复"), icon: <RotateCcw size={14} />, disabled: !admin.canPlan, onClick: () => admin.restore(r) }
      : { label: L("ยกเลิกรอบนี้…", "Cancel round…", "取消本轮…"), icon: <XCircle size={14} />, danger: true, disabled: !admin.canPlan || started(r), onClick: () => admin.cancel(r) },
    "sep",
    { label: L("ประวัติการเปลี่ยน", "Change history", "变更历史"), icon: <History size={14} />, onClick: () => admin.hist(r) },
  ];
  const tabDefs: [Tab, string, string][] = [
    ["all", L("ทั้งหมด", "All", "全部"), ""], ["notstarted", L("ยังไม่เริ่ม", "Not started", "未开始"), ""], ["counting", L("กำลังนับ", "Counting", "盘点中"), ""],
    ["review", L("รออนุมัติ", "To approve", "待审批"), ""], ["match", L("ตรงครบ ✓", "Match ✓", "一致 ✓"), "text-ok"], ["diff", L("มีผลต่าง", "Differences", "有差异"), "text-warn"],
    ["missed", L("พลาด/เลยเวลา", "Missed", "漏盘"), "text-danger"],
  ];
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const notCounted = rows.filter((r) => !started(r) && r.phase !== "cancelled" && r.phase !== "done");

  const primary = (r: CountRun) => {
    if (!store) return null;
    const p = r.phase === "open" || r.phase === "overdue" ? { t: L("เริ่มนับ", "Start", "开始"), i: <Play size={13} />, strong: true }
      : r.phase === "counting" ? { t: L("นับต่อ", "Continue", "继续"), i: <ClipboardCheck size={13} />, strong: true }
      : r.phase === "recount" ? { t: L("นับซ้ำ", "Recount", "复盘"), i: <ClipboardCheck size={13} />, strong: true }
      : r.phase === "upcoming" && Date.now() >= Date.parse(r.starts_at) - 12 * 3600_000 ? { t: L("เริ่มก่อนเวลา", "Start early", "提前开始"), i: <Play size={13} />, strong: false }
      : null;
    return p ? <Button size="sm" variant={p.strong ? "primary" : "soft"} loading={store.busyId === r.id} onClick={(e) => { e.stopPropagation(); store.onPrimary(r); }}>{p.i}{p.t}</Button> : null;
  };

  const exportDay = () => downloadExcel(stampFilename(`count-day-${day ?? ""}`), [
    { key: "branch", label: L("สาขา", "Branch", "门店"), map: (r: CountRun) => r.branch_name },
    { key: "plan", label: L("ตารางนับ", "Schedule", "计划"), map: (r: CountRun) => r.plan_name },
    { key: "kind", label: L("แบบนับ", "Type", "类型"), map: (r: CountRun) => kindText(r.kind ?? r.kind_allowed) },
    { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: CountRun) => PH[r.phase].label },
    { key: "window", label: L("ช่วงเวลา", "Window", "时间窗"), map: (r: CountRun) => `${hm(r.starts_at)}–${hm(r.due_at)}` },
    { key: "no", label: L("เลขที่รอบนับ", "Count no.", "盘点单号"), map: (r: CountRun) => r.count_no ?? "" },
    { key: "who", label: L("ผู้เริ่มนับ", "Started by", "开始人"), map: (r: CountRun) => r.claimed_by_name ?? "" },
    { key: "start", label: L("เริ่ม", "Started", "开始"), map: (r: CountRun) => (r.claimed_at ? fmtDT(r.claimed_at) : "") },
    { key: "sub", label: L("ส่งตรวจ", "Submitted", "提交"), map: (r: CountRun) => (r.submitted_at ? fmtDT(r.submitted_at) : "") },
    { key: "appr", label: L("อนุมัติ", "Approved", "审批"), map: (r: CountRun) => (r.approved_at ? fmtDT(r.approved_at) : "") },
    { key: "late", label: L("ช้า", "Late", "迟"), map: (r: CountRun) => (r.late ? L("ช้า", "late", "迟") : "") },
    { key: "prog", label: L("ความคืบหน้า", "Progress", "进度"), map: (r: CountRun) => (r.progress ? `${r.progress.done}/${r.progress.total}` : "") },
    { key: "dl", label: L("รายการที่ต่าง", "Lines differing", "差异项"), map: (r: CountRun) => r.diff?.lines ?? "" },
    { key: "minus", label: L("ขาด (ชิ้น)", "Short (qty)", "短少（件）"), map: (r: CountRun) => r.diff?.minus ?? "" },
    { key: "plus", label: L("เกิน (ชิ้น)", "Over (qty)", "多出（件）"), map: (r: CountRun) => r.diff?.plus ?? "" },
    { key: "value", label: L("มูลค่าสุทธิ (บาท)", "Net value (THB)", "净额（泰铢）"), map: (r: CountRun) => r.diff?.value ?? "" },
    { key: "photos", label: L("รูป", "Photos", "照片"), map: (r: CountRun) => r.photos },
    { key: "note", label: L("หมายเหตุ", "Note", "备注"), map: (r: CountRun) => r.cancel_reason ?? "" },
  ], [...base].sort((a, b) => a.branch_name.localeCompare(b.branch_name)), `${L("รอบนับสต๊อก", "Stock count rounds", "盘点轮次")} · ${day ? dayLabel(day) : ""}`);
  const head = day ? `${dayLabel(day)}${day === today ? ` · ${L("วันนี้", "Today", "今天")}` : ""}` : "";
  return (
    <Drawer open={!!day} onClose={() => { setSel(new Set()); setTab("all"); setPlan(""); onClose(); }} width="xl" title={head}
      subtitle={day ? L(`${counts.all} รอบ · ตรงครบ ${counts.match} · มีผลต่าง ${counts.diff} · พลาด ${counts.missed}`, `${counts.all} rounds · ${counts.match} match · ${counts.diff} with diff · ${counts.missed} missed`, `${counts.all} 轮 · 一致 ${counts.match} · 差异 ${counts.diff} · 漏盘 ${counts.missed}`) : undefined}>
      <div className="p-4 sm:p-5 space-y-3" data-guide="count-day-panel">
        {ghosts.length ? (
          <div className="rounded-xl border border-dashed border-line p-3 space-y-1">
            <p className="text-[12.5px] font-medium flex items-center gap-1.5"><CircleDashed size={14} />{L("ตามแผน — ระบบจะสร้างรอบให้ล่วงหน้า 21 วันก่อนถึงวัน", "Planned — rounds are created 21 days ahead", "计划中 — 提前 21 天生成轮次")}</p>
            {ghosts.map((g) => <p key={g.plan.id} className="text-[12.5px]"><b>{g.plan.name}</b> <span className="text-muted">· {describeSchedule(g.plan, L)} · {g.branches} {L("สาขา", "branches", "门店")}</span></p>)}
          </div>
        ) : null}
        {runs.length ? <>
          <div className="flex flex-wrap items-center gap-1.5 justify-end [&>button]:whitespace-nowrap">
            <Button size="sm" variant="ghost" onClick={exportDay}><Download size={13} />{L("Excel ทั้งวัน", "Day Excel", "当日 Excel")}</Button>
            <OpenInSheetButton from={exportDay} source="count-day" size="sm" />
            <Button size="sm" variant="ghost" onClick={() => setShare(true)}><Share2 size={13} />{L("แชร์วันนี้", "Share day", "分享当日")}</Button>
          </div>
          {(() => {
            const live = counts.all - base.filter((r) => r.phase === "cancelled").length;
            const fin = base.filter((r) => isSubmitted(r)).length, pc = live ? Math.round((fin / live) * 100) : 0;
            const pills: [string, number, string, React.ReactNode][] = [
              [L("รอบทั้งหมด", "Rounds", "轮次"), counts.all, "bg-lavender/60 text-ink", <ListChecks key="a" size={15} />],
              [L("ตรงครบ", "Match", "一致"), counts.match, counts.match ? "bg-ok/12 text-ok" : "bg-surface2 text-muted", <CheckCircle2 key="b" size={15} />],
              [L("มีผลต่าง", "Differences", "差异"), counts.diff, counts.diff ? "bg-warn/15 text-warn" : "bg-surface2 text-muted", <AlertTriangle key="c" size={15} />],
              [L("พลาด", "Missed", "漏盘"), counts.missed, counts.missed ? "bg-danger/12 text-danger" : "bg-surface2 text-muted", <XCircle key="d" size={15} />],
            ];
            return (
              <div className="rounded-2xl border border-line bg-surface2/40 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {pills.map(([t, v, c, ic], i) => (
                    <span key={i} className="inline-flex items-center gap-2 h-10 pl-1.5 pr-3 rounded-xl bg-surface border border-line">
                      <span className={`w-7 h-7 rounded-full grid place-items-center ${c}`}>{ic}</span>
                      <span className="text-[11.5px] text-muted">{t}</span><b className="text-[15px] tnum">{v}</b>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${pc}%` }} />
                  </span>
                  <span className="text-[11.5px] tnum text-muted shrink-0">{L(`ส่งผลแล้ว ${fin}/${live} · ${pc}%`, `Submitted ${fin}/${live} · ${pc}%`, `已提交 ${fin}/${live} · ${pc}%`)}</span>
                </div>
              </div>
            );
          })()}
          <div ref={setTabsEl} data-guide="count-day-tabs" className="relative flex gap-0.5 overflow-x-auto border-b border-line/80 -mx-1 px-1">
            {tabDefs.map(([k, t, tone]) => (
              <button key={k} ref={(el) => { tabRefs.current[k] = el; }} type="button" onClick={() => setTab(k)} aria-pressed={tab === k}
                className={`h-10 px-3 text-[12.5px] whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${tab === k ? "text-ink font-semibold" : `hover:text-ink ${counts[k] ? tone || "text-muted" : "text-muted/70"}`}`}>
                {t}<span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] tnum grid place-items-center transition-colors ${tab === k ? "bg-brand text-brandInk" : "bg-surface2"}`}>{counts[k]}</span>
              </button>
            ))}
            {ul ? <span aria-hidden className="cnt-underline absolute bottom-0 h-[2px] rounded-full bg-brand" style={{ left: ul.left + 6, width: Math.max(0, ul.width - 12) }} /> : null}
          </div>
          {plans.length > 1 ? (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setPlan("")} className={`h-8 px-3 rounded-full border text-[12px] transition-colors ${!plan ? "border-brand text-brand bg-brand/[0.06]" : "border-line hover:bg-surface2"}`}>{L("ทุกตาราง", "All schedules", "全部计划")}</button>
              {plans.map(([id, n]) => { const k = runs.find((r) => r.plan_id === id)?.kind_allowed; return <button key={id} type="button" onClick={() => setPlan(id)} className={`h-8 px-3 rounded-full border text-[12px] max-w-[260px] truncate inline-flex items-center gap-1.5 transition-colors ${plan === id ? "border-brand text-brand bg-brand/[0.06]" : "border-line hover:bg-surface2"}`}><span className={`shrink-0 inline-flex px-1 rounded ${kindTag(k)}`}><KindIcon k={k ?? "choose"} size={12} /></span><span className="truncate">{n}</span></button>; })}
            </div>
          ) : null}
          {canAct ? (
            <div className={`flex flex-wrap items-center gap-1.5 min-h-[40px] rounded-[14px] px-2.5 py-1 transition-colors ${selRows.length ? "bg-brand/[0.06] border border-brand/25" : "bg-surface2/50 border border-transparent"}`}>
              {selRows.length ? <>
                <span className="text-[12px] font-medium">{L(`เลือก ${selRows.length} รอบ`, `${selRows.length} selected`, `已选 ${selRows.length}`)}</span>
                <Button size="sm" variant="soft" loading={bulkBusy} onClick={async () => { setBulkBusy(true); await admin!.bulk(selRows, "extend"); setBulkBusy(false); setSel(new Set()); }}><Clock size={13} />{L("ขยายเวลา +1 ชม.", "Extend +1 h", "延长 1 小时")}</Button>
                <Button size="sm" variant="soft" loading={bulkBusy} disabled={selRows.some(started)} onClick={async () => { setBulkBusy(true); await admin!.bulk(selRows, "move"); setBulkBusy(false); setSel(new Set()); }}><Clock size={13} />{L("เลื่อน +1 ชม.", "Move +1 h", "顺延 1 小时")}</Button>
                <button type="button" onClick={() => setSel(new Set())} className="text-[12px] text-muted hover:text-ink px-1">{L("ล้าง", "Clear", "清除")}</button>
              </> : <>
                <span className="text-[12px] text-muted">{L("ติ๊กหลายสาขาเพื่อทำพร้อมกัน", "Tick several rows to act on them together", "勾选多行可批量操作")}</span>
                {notCounted.length ? <button type="button" onClick={() => setSel(new Set(notCounted.map((r) => r.id)))} className="ml-auto h-8 px-2.5 rounded-lg text-[12px] text-brand hover:bg-surface inline-flex items-center gap-1"><CheckSquare size={13} />{L(`เลือกที่ยังไม่นับ (${notCounted.length})`, `Select not counted (${notCounted.length})`, `选择未盘点（${notCounted.length}）`)}</button> : null}
              </>}
            </div>
          ) : null}
          <ul key={`${tab}|${plan}`} className="rounded-[20px] border border-line/80 divide-y divide-line/60 overflow-hidden bg-surface shadow-card">
            {rows.map((r) => {
              const p = pctOf(r), dt = diffText(r);
              const bar = r.phase === "overdue" ? "bg-danger" : r.phase === "recount" ? "bg-warn" : r.phase === "done" ? (hasDiff(r) ? "bg-warn" : "bg-ok") : r.phase === "review" ? "bg-info" : r.phase === "counting" ? "bg-brand" : r.phase === "open" ? "bg-brand/40" : "bg-line";
              return (
                <li key={r.id} onClick={() => onOpenRun(r)} onContextMenu={(e) => { if (!canAct) return; e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, r }); }}                  className={`group relative flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 pl-4 pr-3 py-2.5 cursor-pointer transition-colors hover:bg-surface2/60 ${r.phase === "overdue" ? "bg-danger/[0.05]" : r.phase === "cancelled" ? "opacity-55" : ""} ${sel.has(r.id) ? "!bg-brand/[0.06]" : ""}`}>
                  <span aria-hidden className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full ${bar}`} />
                  {canAct ? <input type="checkbox" aria-label={r.branch_name} checked={sel.has(r.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(r.id)} className="w-4 h-4 shrink-0 accent-[rgb(var(--c-brand))]" /> : null}
                  <span className="min-w-0 sm:w-[200px] shrink-0 flex items-center gap-2">
                    <span className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${kindTag(r.kind ?? r.kind_allowed)}`}><KindIcon k={r.kind ?? r.kind_allowed} size={14} /></span>
                    <span className="min-w-0"><span className="block text-[13px] font-medium truncate">{r.branch_name}</span>
                      {plans.length > 1 && !plan ? <span className="block text-[10.5px] text-muted truncate">{r.plan_name}</span> : null}</span>
                  </span>
                  <span className="shrink-0 sm:w-[130px]"><Badge tone={PH[r.phase].tone}>{PH[r.phase].label}</Badge>{r.late && r.phase !== "overdue" ? <span className="ml-1 text-[10.5px] text-danger font-medium">{L("ช้า", "late", "迟")}</span> : null}</span>
                  <span className="text-[12px] min-w-0 sm:w-[150px] truncate">{r.claimed_by_name ? <>{r.claimed_by_name} <span className="text-muted tnum">{hm(r.claimed_at!)}{bdate(r.claimed_at!) !== bdate(r.starts_at) ? ` ${bdate(r.claimed_at!).slice(8, 10)}/${bdate(r.claimed_at!).slice(5, 7)}` : ""}</span></> : <span className="text-muted tnum">{hm(r.starts_at)}–{hm(r.due_at)}</span>}</span>
                  <span className="sm:w-[72px] shrink-0 flex items-center gap-1.5">
                    {p != null ? <><span className="w-10 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${p >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${p}%` }} /></span><span className="text-[11px] tnum text-muted">{p}%</span></> : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12px]">{dt ? <span className={`inline-flex max-w-full items-center gap-1 px-2 py-0.5 rounded-full border ${hasDiff(r) ? "bg-warn/12 border-warn/35 text-warn font-medium" : "bg-ok/10 border-ok/30 text-ok"}`}><span className="truncate">{dt}</span></span> : <span className="text-muted">{r.phase === "cancelled" ? r.cancel_reason ?? "" : ""}</span>}</span>
                  <span className={`text-[12px] tnum shrink-0 inline-flex items-center gap-0.5 ${r.require_photo && started(r) && !r.photos ? "text-danger" : "text-muted"}`}>{r.photos || r.require_photo ? <><Camera size={12} />{r.photos}</> : null}</span>
                  <span className="shrink-0 ml-auto sm:ml-0 flex items-center gap-1">
                    {primary(r)}
                    {canAct ? <button type="button" aria-label={L("เมนู", "Menu", "菜单")} onClick={(e) => { e.stopPropagation(); const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: b.right - 260, y: b.bottom + 4, r }); }} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><MoreHorizontal size={16} /></button>
                      : <ChevronRight size={15} className="text-muted transition-transform group-hover:translate-x-0.5" />}
                  </span>
                </li>
              );
            })}
            {!rows.length ? <li className="px-3 py-6 text-center text-[12.5px] text-muted">{L("ไม่มีรอบในแท็บนี้", "No rounds in this tab", "该标签下无轮次")}</li> : null}
          </ul>
          <p className="text-[11px] text-muted">{mode === "admin" ? L("กดแถวเพื่อดูรายสินค้า รูปหลักฐาน และผลต่าง · คลิกขวาหรือ ⋯ เพื่อเลื่อน/ขยาย/ยกเลิก", "Tap a row for products, photos and variance · right-click or ⋯ to move/extend/cancel", "点击行查看商品、照片与差异 · 右键或 ⋯ 改期/延长/取消")
            : L("กดแถวเพื่อดูรายสินค้าที่นับและรูปหลักฐาน", "Tap a row to see counted products and photos", "点击行查看盘点商品与照片")}</p>
        </> : !ghosts.length ? <EmptyState icon={<CalendarDays size={24} />} title={L("ไม่มีรอบนับวันนี้", "No rounds on this day", "当天无轮次")} body={L("ก่อนเริ่มตาราง หรือไม่ตรงความถี่ที่ตั้งไว้", "Before the schedule started, or not a scheduled day", "计划开始前，或非计划日")} /> : null}
      </div>
      {day ? <CountShareDialog open={share} onClose={() => setShare(false)} mode={mode} day={day} title={head} canPublic={false} /> : null}
      {menu ? <ContextMenu x={menu.x} y={menu.y} items={actions(menu.r)} onClose={() => setMenu(null)} /> : null}
    </Drawer>
  );
}
