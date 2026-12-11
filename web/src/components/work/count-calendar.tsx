"use client";
// ปฏิทินรอบนับรายเดือน (จ.–อา.) — ใช้ร่วมหลังบ้าน/หน้าร้าน
//   ทุกสาขา: ชิปรวมต่อตารางนับ (เขียว ตรงครบ · เหลือง มีผลต่าง · แดง พลาด · ฟ้า กำลังนับ/รออนุมัติ · กรอบ ยังไม่ถึง · เส้นประ ตามแผน)
//   0146: ปุ่ม "ดาวน์โหลดผลนับ" = Excel สรุปทุกรอบของเดือน (ตามตัวกรองที่ใช้อยู่)
//   สาขาเดียว: ชิปต่อรอบพร้อมผลต่าง · มือถือ = รายการวัน (agenda) · แถบสรุปเดือนกดกรองได้
import { useMemo } from "react";
import { Download, CalendarDays, CheckCircle2, AlertTriangle, XCircle, CircleDashed, ChevronLeft, ChevronRight, Loader2, Filter } from "lucide-react";
import { dayNum, dayStr, matchesDate } from "@/lib/count-schedule";
import type { CountRun } from "@/lib/server/count-runs";
import { downloadExcel, stampFilename } from "@/lib/export";
import { KindIcon } from "./count-plan-form";
import { addMonth, bdate, dow, gridOf, hasDiff, hm, isSubmitted, kindTag, runTone, TONE_CLS, TONE_DOT, useCountText, type CalPlan, type Tone } from "./count-shared";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

export type Focus = "all" | "done" | "diff" | "missed" | "upcoming";
export type Ghost = { plan: CalPlan; branches: number };
type Chip = { key: string; tone: Tone; kind: string; icon: React.ReactNode; main: string; sub?: string; title: string; pct?: number | null };
const MONTH_TH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const focusOk = (focus: Focus) => (r: CountRun) => focus === "all" ? true : focus === "done" ? r.phase === "done" : focus === "diff" ? isSubmitted(r) && hasDiff(r)
  : focus === "missed" ? r.phase === "overdue" : r.phase === "upcoming";

/** วันที่ยังไม่มีรอบ (ล่วงหน้าเกินที่ระบบสร้าง) — "ตามแผน" · plans/runs ต้องผ่านตัวกรองสาขา/ตารางมาแล้ว */
export function useGhosts(plans: CalPlan[], runs: CountRun[], days: string[], today: string, branch: string) {
  return useMemo(() => {
    const out = new Map<string, Ghost[]>();
    const has = new Set(runs.map((r) => `${r.plan_id}|${r.run_date}`));
    for (const p of plans) {
      if (!p.active || (branch && !p.branch_ids.includes(branch))) continue;
      for (const d of days) {
        if (d <= today || has.has(`${p.id}|${d}`) || !matchesDate(p, d)) continue;
        const a = out.get(d) ?? []; a.push({ plan: p, branches: branch ? 1 : p.branch_ids.length }); out.set(d, a);
      }
    }
    return out;
  }, [plans, runs, days, today, branch]);
}

export function CountCalendar({ runs, plans, month, setMonth, today, branch, focus, setFocus, onDay, loading, controls, view = "calendar", list }: {
  runs: CountRun[]; plans: CalPlan[]; month: string; setMonth: (m: string) => void; today: string; branch: string;
  focus: Focus; setFocus: (f: Focus) => void; onDay: (d: string) => void; loading?: boolean; controls?: React.ReactNode;
  view?: "calendar" | "list"; list?: React.ReactNode;
}) {
  const { L, wd, PH, diffText, fmtDT, kindText } = useCountText();
  const grid = useMemo(() => gridOf(month), [month]);
  const ghosts = useGhosts(plans, runs, grid.days, today, branch);
  const inMonth = (d: string) => d >= grid.first && d <= grid.last;
  const ok = focusOk(focus);
  const byDay = useMemo(() => {
    const m = new Map<string, CountRun[]>();
    for (const r of runs) { const d = bdate(r.starts_at); const a = m.get(d) ?? []; a.push(r); m.set(d, a); }
    return m;
  }, [runs]);
  // ชื่อสั้นบนชิป: แบบนับ (ถ้าแบบนับซ้ำกันหลายตาราง ใช้ชื่อตาราง)
  const short = useMemo(() => {
    const m = new Map<string, string>(), cnt = new Map<string, number>();
    const all = new Map<string, { id: string; name: string; kind: string }>();
    for (const p of plans) all.set(p.id, { id: p.id, name: p.name, kind: p.count_kind });
    for (const r of runs) if (!all.has(r.plan_id)) all.set(r.plan_id, { id: r.plan_id, name: r.plan_name, kind: r.kind_allowed });
    for (const p of all.values()) cnt.set(p.kind, (cnt.get(p.kind) ?? 0) + 1);
    for (const p of all.values()) m.set(p.id, cnt.get(p.kind) === 1 ? (p.kind === "qty" ? L("กล่อง", "Box", "按箱") : p.kind === "sn" ? "SN" : L("นับ", "Count", "盘点")) : p.name);
    return m;
  }, [plans, runs]); // eslint-disable-line react-hooks/exhaustive-deps

  const stat = useMemo(() => {
    const live = runs.filter((r) => r.phase !== "cancelled" && inMonth(bdate(r.starts_at)));
    let ghostN = 0; for (const [d, g] of ghosts) if (inMonth(d)) ghostN += g.reduce((s, x) => s + x.branches, 0);
    return {
      total: live.length + ghostN, done: live.filter((r) => r.phase === "done").length, diff: live.filter((r) => isSubmitted(r) && hasDiff(r)).length,
      missed: live.filter((r) => r.phase === "overdue").length, upcoming: live.filter((r) => r.phase === "upcoming").length + ghostN,
    };
  }, [runs, ghosts, grid]); // eslint-disable-line react-hooks/exhaustive-deps

  const chipsOf = (d: string): Chip[] => {
    const out: Chip[] = [];
    const rs = (byDay.get(d) ?? []).filter(ok);
    if (branch) {
      for (const r of [...rs].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))) {
        const sname = short.get(r.plan_id) ?? r.plan_name;
        let sub: string;
        if (isSubmitted(r) && r.diff) sub = r.phase === "done" ? diffText(r) : `${PH[r.phase].label} · ${diffText(r)}`;
        else if (r.phase === "counting" || r.phase === "recount") sub = `${PH[r.phase].label}${r.progress?.total ? ` ${Math.round((r.progress.done / r.progress.total) * 100)}%` : ""}`;
        else if (r.phase === "upcoming") sub = `${hm(r.starts_at)}–${hm(r.due_at)}`;
        else sub = PH[r.phase].label;
        out.push({ key: r.id, tone: runTone(r), kind: r.kind ?? r.kind_allowed, pct: r.phase === "counting" || r.phase === "recount" ? (r.progress?.total ? Math.round((r.progress.done / r.progress.total) * 100) : 0) : null, icon: <KindIcon k={r.kind ?? r.kind_allowed} size={12} />, main: sname, sub, title: `${r.plan_name} · ${PH[r.phase].label}` });
      }
    } else {
      const groups = new Map<string, CountRun[]>();
      for (const r of rs) { if (r.phase === "cancelled") continue; const a = groups.get(r.plan_id) ?? []; a.push(r); groups.set(r.plan_id, a); }
      for (const [pid, g] of groups) {
        const n = g.length;
        const done = g.filter((r) => r.phase === "done").length, diffN = g.filter((r) => isSubmitted(r) && hasDiff(r)).length;
        const missed = g.filter((r) => r.phase === "overdue").length, review = g.filter((r) => r.phase === "review" || r.phase === "recount").length;
        const counting = g.filter((r) => r.phase === "counting").length, open = g.filter((r) => r.phase === "open").length, up = g.filter((r) => r.phase === "upcoming").length;
        let tone: Tone, sub: string | undefined;
        if (missed) { tone = "miss"; sub = L(`พลาด ${missed} สาขา`, `${missed} missed`, `${missed} 店漏盘`); }
        else if (review || counting || open) {
          tone = "active";
          sub = review ? L(`รออนุมัติ ${review}`, `${review} to approve`, `${review} 待审批`) : counting ? L(`กำลังนับ ${counting}`, `${counting} counting`, `${counting} 盘点中`) : L(`ยังไม่เริ่ม ${open}`, `${open} not started`, `${open} 未开始`);
          if (diffN) sub += L(` · ต่าง ${diffN}`, ` · ${diffN} diff`, ` · 差异 ${diffN}`);
        } else if (up === n) { tone = "up"; sub = g[0] ? hm(g[0].starts_at) : undefined; }
        else if (diffN) { tone = "diff"; sub = L(`ต่าง ${diffN} สาขา`, `${diffN} with diff`, `${diffN} 店有差异`); }
        else if (done === n) { tone = "ok"; sub = L("ตรงครบทุกสาขา", "All match", "全部一致"); }
        else tone = "up";
        const main = up === n ? `${short.get(pid) ?? ""} · ${n} ${L("สาขา", "br.", "店")}` : `${short.get(pid) ?? ""} ${done}/${n}${tone === "ok" ? " ✓" : ""}`;
        out.push({ key: pid, tone, kind: g[0].kind_allowed, pct: tone === "active" ? Math.round((done / n) * 100) : null, icon: <KindIcon k={g[0].kind_allowed} size={12} />, main, sub, title: `${g[0].plan_name} · ${L(`เสร็จ ${done} จาก ${n} สาขา`, `${done} of ${n} done`, `完成 ${done}/${n}`)}` });
      }
    }
    if (focus === "all" || focus === "upcoming") for (const g of ghosts.get(d) ?? []) {
      out.push({ key: `g${g.plan.id}`, tone: "ghost", kind: g.plan.count_kind, icon: <CircleDashed size={12} />, main: branch ? `${short.get(g.plan.id) ?? g.plan.name} ${g.plan.start_time.slice(0, 5)}` : `${short.get(g.plan.id) ?? g.plan.name} · ${g.branches} ${L("สาขา", "br.", "店")}`, sub: L("ตามแผน", "Planned", "计划中"), title: g.plan.name });
    }
    return out;
  };

  const kpis: { key: Focus; label: string; value: number; icon: React.ReactNode; chip: string; ink: string; active: boolean; onClick: () => void }[] = [
    { key: "all", label: L("รอบเดือนนี้", "Rounds this month", "本月轮次"), value: stat.total, icon: <CalendarDays size={15} />, chip: "bg-lavender/60 text-ink", ink: "", active: focus === "all", onClick: () => setFocus("all") },
    { key: "done", label: L("อนุมัติแล้ว", "Approved", "已审批"), value: stat.done, icon: <CheckCircle2 size={15} />, chip: "bg-mint/55 text-ink", ink: "", active: focus === "done", onClick: () => setFocus(focus === "done" ? "all" : "done") },
    { key: "diff", label: L("มีผลต่าง", "With differences", "有差异"), value: stat.diff, icon: <AlertTriangle size={15} />, chip: stat.diff ? "bg-warn/15 text-warn" : "bg-surface2 text-muted", ink: stat.diff ? "text-warn" : "", active: focus === "diff", onClick: () => setFocus(focus === "diff" ? "all" : "diff") },
    { key: "missed", label: L("พลาด / เลยเวลา", "Missed", "漏盘"), value: stat.missed, icon: <XCircle size={15} />, chip: stat.missed ? "bg-danger/12 text-danger" : "bg-surface2 text-muted", ink: stat.missed ? "text-danger" : "", active: focus === "missed", onClick: () => setFocus(focus === "missed" ? "all" : "missed") },
    { key: "upcoming", label: L("รอถึงวัน", "Upcoming", "待进行"), value: stat.upcoming, icon: <CircleDashed size={15} />, chip: "bg-aqua/60 text-ink", ink: "", active: focus === "upcoming", onClick: () => setFocus(focus === "upcoming" ? "all" : "upcoming") },
  ];
  const monthName = (ym: string) => { const [y, m] = ym.split("-").map(Number); return L(`${MONTH_TH[m - 1]} ${y + 543}`, `${MONTH_EN[m - 1]} ${y}`, `${y}年${m}月`); };
  // solid = อยู่ในช่องวันนี้ (พื้นสีเต็ม) → ป้ายพื้นทึบให้อ่านได้ทั้งโหมดสว่าง/มืด
  const chipView = (c: Chip, solid = false) => (
    <span key={c.key} title={c.title} className={`block rounded-md border px-1.5 py-[3px] leading-tight min-w-0 ${TONE_CLS[c.tone]} ${solid ? "!bg-surface !border-transparent shadow-sm" : ""}`}>
      <span className="flex items-center gap-1 text-[11px] font-medium min-w-0">
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${TONE_DOT[c.tone]}`} />
        <span className={`shrink-0 inline-flex items-center px-1 rounded ${c.tone === "ghost" || c.tone === "off" ? "" : kindTag(c.kind)}`}>{c.icon}</span>
        <span className="truncate">{c.main}</span>
      </span>
      {c.sub ? <span className={`block text-[10.5px] truncate ${c.tone === "diff" ? "text-warn" : c.tone === "miss" ? "text-danger" : c.tone === "ok" ? "text-ok" : "text-muted"}`}>{c.sub}</span> : null}
    </span>
  );
  const exportMonth = () => {
    const rows = runs.filter((r) => inMonth(bdate(r.starts_at)) && ok(r)).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.branch_name.localeCompare(b.branch_name));
    downloadExcel(stampFilename(`count-results-${month}`), [
      { key: "date", label: L("วันที่", "Date", "日期"), map: (r: CountRun) => bdate(r.starts_at) },
      { key: "window", label: L("ช่วงเวลา", "Window", "时间窗"), map: (r: CountRun) => `${hm(r.starts_at)}–${hm(r.due_at)}` },
      { key: "branch", label: L("สาขา", "Branch", "门店"), map: (r: CountRun) => r.branch_name },
      { key: "plan", label: L("ตารางนับ", "Schedule", "计划"), map: (r: CountRun) => r.plan_name },
      { key: "kind", label: L("แบบนับ", "Type", "类型"), map: (r: CountRun) => kindText(r.kind ?? r.kind_allowed) },
      { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: CountRun) => PH[r.phase].label },
      { key: "no", label: L("เลขที่รอบนับ", "Count no.", "盘点单号"), map: (r: CountRun) => r.count_no ?? "" },
      { key: "who", label: L("ผู้เริ่มนับ", "Started by", "开始人"), map: (r: CountRun) => r.claimed_by_name ?? "" },
      { key: "sub", label: L("ส่งตรวจ", "Submitted", "提交"), map: (r: CountRun) => (r.submitted_at ? fmtDT(r.submitted_at) : "") },
      { key: "appr", label: L("อนุมัติ", "Approved", "审批"), map: (r: CountRun) => (r.approved_at ? fmtDT(r.approved_at) : "") },
      { key: "late", label: L("ช้า", "Late", "迟"), map: (r: CountRun) => (r.late ? L("ช้า", "late", "迟") : "") },
      { key: "prog", label: L("ความคืบหน้า", "Progress", "进度"), map: (r: CountRun) => (r.progress ? `${r.progress.done}/${r.progress.total}` : "") },
      { key: "result", label: L("ผล", "Result", "结果"), map: (r: CountRun) => diffText(r) },
      { key: "dl", label: L("รายการที่ต่าง", "Lines differing", "差异项"), map: (r: CountRun) => r.diff?.lines ?? "" },
      { key: "minus", label: L("ขาด (ชิ้น)", "Short (qty)", "短少（件）"), map: (r: CountRun) => r.diff?.minus ?? "" },
      { key: "plus", label: L("เกิน (ชิ้น)", "Over (qty)", "多出（件）"), map: (r: CountRun) => r.diff?.plus ?? "" },
      { key: "value", label: L("มูลค่าสุทธิ (บาท)", "Net value (THB)", "净额（泰铢）"), map: (r: CountRun) => r.diff?.value ?? "" },
      { key: "photos", label: L("รูป", "Photos", "照片"), map: (r: CountRun) => r.photos },
      { key: "note", label: L("หมายเหตุ", "Note", "备注"), map: (r: CountRun) => r.cancel_reason ?? "" },
    ], rows, `${L("ผลนับสต๊อก", "Stock count results", "盘点结果")} · ${monthName(month)}`);
  };
  const WEEK = [1, 2, 3, 4, 5, 6, 0];
  const tomorrow = dayStr(dayNum(today) + 1);
  const skeleton = !!loading && !runs.length;
  const btn = "h-10 rounded-xl border border-line bg-surface hover:bg-surface2 transition-colors";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button type="button" aria-label={L("เดือนก่อน", "Previous month", "上个月")} onClick={() => setMonth(addMonth(month, -1))} className={`${btn} w-10 grid place-items-center`}><ChevronLeft size={16} /></button>
          <span className="min-w-[150px] text-center text-[15px] font-semibold">{monthName(month)}</span>
          <button type="button" aria-label={L("เดือนถัดไป", "Next month", "下个月")} onClick={() => setMonth(addMonth(month, 1))} className={`${btn} w-10 grid place-items-center`}><ChevronRight size={16} /></button>
          <button type="button" onClick={() => setMonth(today.slice(0, 7))} className={`${btn} px-3 text-[13px]`}>{L("วันนี้", "Today", "今天")}</button>
          {loading ? <Loader2 size={15} className="animate-spin text-muted ml-1" /> : null}
        </div>
        {controls}
        {focus !== "all" ? <button type="button" onClick={() => setFocus("all")} className="h-10 px-3 rounded-xl border border-brand text-brand text-[12.5px] inline-flex items-center gap-1.5"><Filter size={13} />{kpis.find((k) => k.key === focus)?.label}<XCircle size={13} /></button> : null}
        <button type="button" data-guide="count-month-download" onClick={exportMonth} className={`${btn} px-3 text-[13px] inline-flex items-center gap-1.5`}><Download size={15} />{L("ดาวน์โหลดผลนับ", "Download results", "下载盘点结果")}</button>
        <OpenInSheetButton from={exportMonth} source="count-month" />
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((k, i) => (
          <button key={k.key} type="button" onClick={k.onClick} aria-pressed={k.active}
            className={`card px-4 py-3.5 text-left flex flex-col gap-2 min-w-0 transition-colors hover:border-brand/40 ${i === 0 ? "col-span-2 sm:col-span-1" : ""} ${k.active ? "!border-brand ring-1 ring-brand/30" : ""}`}>
            <span className="flex items-start justify-between gap-2"><span className="text-[12px] text-muted truncate">{k.label}</span><span className={`w-7 h-7 rounded-full grid place-items-center shrink-0 ${k.chip}`}>{k.icon}</span></span>
            <span className={`text-[26px] leading-none font-semibold tnum ${k.ink || "text-ink"}`}>{k.value.toLocaleString("th-TH")}</span>
          </button>
        ))}
      </div>

      {view === "list" ? list : (
        <section data-guide="count-calendar" className="space-y-2">
          <div className="hidden sm:block card overflow-hidden">
            <div className="grid grid-cols-7 bg-surface2/70 border-b border-line">
              {WEEK.map((d) => <div key={d} className={`px-2.5 py-2 text-[11.5px] font-medium ${d === 0 || d === 6 ? "text-muted" : ""}`}>{wd(d)}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {grid.days.map((d, i) => {
                const chips = skeleton ? [] : chipsOf(d), out = !inMonth(d), isToday = d === today, past = d < today, wkend = i % 7 >= 5;
                return (
                  <button key={d} type="button" onClick={() => onDay(d)}
                    className={`relative text-left min-h-[112px] p-1.5 border-line flex flex-col gap-1 transition-colors hover:bg-surface2/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 ${i % 7 !== 6 ? "border-r" : ""} ${i < grid.days.length - 7 ? "border-b" : ""} ${out ? "bg-surface2/50 opacity-55" : past || wkend ? "bg-surface2/30" : ""} ${isToday ? "!bg-brand !opacity-100 hover:!bg-brand/90" : ""}`}>
                    <span className="flex items-center gap-1">
                      <span className={`text-[12px] tnum w-6 h-6 grid place-items-center rounded-full ${isToday ? "bg-surface text-brand font-bold" : past ? "text-muted" : "font-medium"}`}>{Number(d.slice(8, 10))}</span>
                      {isToday ? <span className="text-[10.5px] font-semibold text-brandInk">{L("วันนี้", "Today", "今天")}</span> : d === tomorrow ? <span className="text-[10.5px] text-muted">{L("พรุ่งนี้", "Tomorrow", "明天")}</span> : null}
                    </span>
                    {skeleton && !out ? <><span className="skeleton h-7 rounded-md" /><span className="skeleton h-7 rounded-md w-2/3" /></> : null}
                    {chips.slice(0, 3).map((c) => chipView(c, isToday))}
                    {chips.length > 3 ? <span className={`text-[10.5px] px-1 ${isToday ? "text-brandInk" : "text-muted"}`}>+{chips.length - 3} {L("รายการ", "more", "更多")}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
          <ul className="sm:hidden space-y-1.5">
            {skeleton ? Array.from({ length: 5 }, (_, i) => <li key={i} className="skeleton h-16 rounded-2xl" />) : null}
            {skeleton ? null : grid.days.filter(inMonth).map((d) => {
              const chips = chipsOf(d); if (!chips.length && d !== today) return null;
              const isToday = d === today, past = d < today;
              return (
                <li key={d}>
                  <button type="button" onClick={() => onDay(d)} className={`w-full text-left rounded-2xl border p-2.5 flex gap-3 transition-colors ${isToday ? "border-brand bg-brand text-brandInk" : past ? "border-line bg-surface2/40" : "border-line bg-surface hover:bg-surface2/60"}`}>
                    <span className="w-11 shrink-0 text-center">
                      <span className={`block text-[11px] ${isToday ? "text-brandInk font-semibold" : "text-muted"}`}>{isToday ? L("วันนี้", "Today", "今天") : wd(dow(d))}</span>
                      <span className={`block text-[18px] font-semibold tnum leading-tight ${past ? "text-muted" : ""}`}>{Number(d.slice(8, 10))}</span>
                    </span>
                    <span className="flex-1 min-w-0 grid gap-1 content-center">{chips.length ? chips.map((c) => chipView(c, isToday)) : <span className={`text-[12px] self-center ${isToday ? "text-brandInk" : "text-muted"}`}>{L("ไม่มีรอบนับ", "No rounds", "无轮次")}</span>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted px-1">
            <span className={`inline-flex items-center gap-1 px-1.5 rounded ${kindTag("qty")}`}><KindIcon k="qty" size={12} />{L("นับกล่อง", "Box count", "按箱")}</span>
            <span className={`inline-flex items-center gap-1 px-1.5 rounded ${kindTag("sn")}`}><KindIcon k="sn" size={12} />{L("นับ SN", "SN count", "SN")}</span>
            <span className="w-px h-3.5 bg-line" />
            {([["ok", L("ตรงครบ", "All match", "全部一致")], ["diff", L("มีผลต่าง", "Differences", "有差异")], ["miss", L("พลาด/เลยเวลา", "Missed", "漏盘")], ["active", L("กำลังนับ/รออนุมัติ", "In progress / to approve", "进行中/待审批")], ["up", L("ยังไม่ถึง", "Upcoming", "未到")], ["ghost", L("ตามแผน (ยังไม่สร้างรอบ)", "Planned (not generated yet)", "计划中（尚未生成）")]] as [Tone, string][]).map(([t, s]) => (
              <span key={t} className="inline-flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${TONE_DOT[t]}`} />{s}</span>))}
            <span className="ml-auto">{L("กดวันเพื่อดูรายสาขาและผลนับ", "Tap a day for each branch and its results", "点击日期查看各门店与结果")}</span>
          </div>
        </section>
      )}
    </div>
  );
}
