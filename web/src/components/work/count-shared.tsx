"use client";
// ส่วนกลางของหน้ารอบนับสต๊อก (0144) — ใช้ร่วมหลังบ้าน (CountPlansAdmin) และหน้าร้าน (CountRunsBoard)
//   วันที่/เวลาไทย · สีสถานะ · ป้ายสถานะ 3 ภาษา · ข้อความผลต่าง
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { dayNum, dayStr, WD_EN, WD_TH, WD_ZH, type SchedulePlan } from "@/lib/count-schedule";
import type { CountRun, RunPhase } from "@/lib/server/count-runs";

export type Lx = (th: string, en: string, zh: string) => string;
export type Tone = "ok" | "diff" | "miss" | "active" | "up" | "ghost" | "off";
/** ตารางนับแบบย่อที่ปฏิทินต้องใช้ (คำนวณวัน "ตามแผน" + ชื่อสั้น) */
export type CalPlan = SchedulePlan & { id: string; name: string; count_kind: "qty" | "sn" | "choose"; active: boolean; branch_ids: string[] };

const BKK = 7 * 3600_000;
export const hm = (iso: string) => new Date(Date.parse(iso) + BKK).toISOString().slice(11, 16);
export const bdate = (iso: string) => new Date(Date.parse(iso) + BKK).toISOString().slice(0, 10);
export const dow = (d: string) => new Date(dayNum(d) * 86400_000).getUTCDay();
export const toLocal = (iso: string) => new Date(Date.parse(iso) + BKK).toISOString().slice(0, 16);
export const fromLocal = (v: string) => new Date(Date.parse(`${v}:00+07:00`)).toISOString();

/** ตาราง 6 สัปดาห์ เริ่มวันจันทร์ ของเดือน ym ("YYYY-MM") */
export function gridOf(ym: string) {
  const first = `${ym}-01`, f = dayNum(first);
  const start = f - ((dow(first) + 6) % 7);
  const [y, m] = ym.split("-").map(Number);
  const last = dayNum(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10));
  const weeks = Math.ceil((last - start + 1) / 7);
  return { from: dayStr(start), to: dayStr(start + 41), days: Array.from({ length: weeks * 7 }, (_, i) => dayStr(start + i)), first, last: dayStr(last) };
}
export const addMonth = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

export const isSubmitted = (r: CountRun) => r.phase === "review" || r.phase === "recount" || r.phase === "done";
export const hasDiff = (r: CountRun) => !!r.diff && r.diff.lines > 0;
export const pctOf = (r: CountRun) => (r.progress && r.progress.total ? Math.round((r.progress.done / r.progress.total) * 100) : null);
export const baht = (v: number) => `${v < 0 ? "−" : v > 0 ? "+" : ""}฿${Math.abs(v).toLocaleString("th-TH", { maximumFractionDigits: 0 })}`;

/** สีของรอบเดียว */
export function runTone(r: CountRun): Tone {
  if (r.phase === "cancelled") return "off";
  if (r.phase === "overdue") return "miss";
  if (r.phase === "done") return hasDiff(r) ? "diff" : "ok";
  if (r.phase === "upcoming") return "up";
  return "active";
}
export const TONE_CLS: Record<Tone, string> = {
  ok: "bg-ok/[0.08] border-ok/25 text-ink",
  diff: "bg-warn/[0.10] border-warn/30 text-ink",
  miss: "bg-danger/[0.08] border-danger/30 text-ink",
  active: "bg-brand/[0.06] border-brand/25 text-ink",
  up: "bg-surface border-line text-ink",
  ghost: "bg-transparent border-dashed border-line text-muted",
  off: "bg-surface2/60 border-line text-muted line-through",
};
/** จุดสีสถานะ (ทึบ) — สีใช้บอกความหมายเท่านั้น */
export const TONE_DOT: Record<Tone, string> = {
  ok: "bg-ok", diff: "bg-warn", miss: "bg-danger", active: "bg-brand", up: "border border-muted/60", ghost: "border border-dashed border-muted/60", off: "bg-muted/40",
};
/** ป้ายแบบนับ (สีอ่อนทึบ) — กล่อง = mint · SN = lavender · ให้เลือก = peach */
export const kindTag = (k: string | null | undefined) => (k === "qty" ? "bg-mint/80 text-ink" : k === "sn" ? "bg-lavender text-ink" : "bg-peach/70 text-ink");

/** แท็บแบบเม็ดยา + กรอบแก้วเลื่อนตามแท็บที่เลือก (ใช้แท็บย่อย "รอบนับ / ตารางนับ" และมุมมองหน้าร้าน) */
export function GlassTabs<T extends string>({ value, onChange, items, size = "md", className = "", label }: {
  value: T; onChange: (v: T) => void; className?: string; size?: "sm" | "md"; /** ชื่อแถบสำหรับโปรแกรมอ่านจอ */ label?: string;
  items: { key: T; label: React.ReactNode; icon?: React.ReactNode; badge?: React.ReactNode; /** ตัวเลขเร่งด่วน */ hot?: boolean; "data-guide"?: string }[];
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const box = wrap.current, el = refs.current[value];
    const measure = () => { if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth }); };
    measure();
    // จอแคบ: เลื่อนแถบให้เห็นแท็บที่เลือก (ไม่ขยับทั้งหน้า)
    if (box && el && box.scrollWidth > box.clientWidth) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) { if (box) ro.observe(box); for (const x of Object.values(refs.current)) if (x) ro.observe(x); }
    return () => ro?.disconnect();
  }, [value, items.length]);
  const h = size === "sm" ? "h-8 px-3.5 text-[13px]" : "h-9 px-4 text-[13.5px]";
  return (
    <div ref={wrap} role="tablist" aria-label={label} className={`relative inline-flex items-center rounded-full p-1 bg-ink/[.06] max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      {pill ? <span aria-hidden className="cnt-seg-ind absolute top-1 bottom-1 left-0 rounded-full pointer-events-none" style={{ transform: `translateX(${pill.left}px)`, width: pill.width }} /> : null}
      {items.map((it) => {
        const on = it.key === value;
        return (
          <button key={it.key} ref={(el) => { refs.current[it.key] = el; }} type="button" role="tab" aria-selected={on} aria-current={on ? "page" : undefined} data-guide={it["data-guide"]}
            onClick={() => onChange(it.key)}
            className={`relative z-[1] shrink-0 ${h} rounded-full font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset ${on ? "text-ink" : "text-ink/65 hover:text-ink"}`}>
            {it.icon ? <span>{it.icon}</span> : null}{it.label}
            {it.badge != null ? <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11.5px] tnum grid place-items-center transition-colors ${it.hot ? `${on ? "bg-danger/10" : "bg-surface/80"} text-danger` : on ? "bg-surface2 text-ink" : "bg-surface/80 text-ink/70"}`}>{it.badge}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** ป้าย/ข้อความกลาง 3 ภาษา */
export function useCountText() {
  const { L } = useI18n();
  const wd = (i: number) => L(WD_TH[i], WD_EN[i], WD_ZH[i]);
  const PH: Record<RunPhase, { label: string; tone: "neutral" | "info" | "warn" | "danger" | "brand" | "ok" }> = {
    upcoming: { label: L("ยังไม่ถึงเวลา", "Upcoming", "即将开始"), tone: "neutral" },
    open: { label: L("ยังไม่เริ่ม", "Not started", "未开始"), tone: "info" },
    overdue: { label: L("เลยเวลา ไม่มีคนนับ", "Missed", "逾期未盘"), tone: "danger" },
    counting: { label: L("กำลังนับ", "Counting", "盘点中"), tone: "brand" },
    recount: { label: L("ต้องนับซ้ำ", "Recount", "复盘"), tone: "warn" },
    review: { label: L("รออนุมัติ", "Awaiting approval", "待审批"), tone: "info" },
    done: { label: L("อนุมัติแล้ว", "Approved", "已审批"), tone: "ok" },
    cancelled: { label: L("ยกเลิก", "Cancelled", "已取消"), tone: "neutral" },
  };
  const fmtDT = (iso: string | null) => iso ? `${bdate(iso).slice(8, 10)}/${bdate(iso).slice(5, 7)} ${hm(iso)}` : "—";
  const dayLabel = (d: string) => `${wd(dow(d))} ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  const kindText = (k: string | null | undefined) => k === "qty" ? L("นับกล่อง", "Box count", "按箱盘点") : k === "sn" ? L("นับ SN", "SN count", "SN 盘点") : L("ให้พนักงานเลือก", "Staff choose", "员工选择");
  /** ผลต่างสั้น ๆ ของรอบ — "" ถ้ายังไม่ส่งตรวจ */
  const diffText = (r: CountRun) => !isSubmitted(r) || !r.diff ? "" : r.diff.lines
    ? L(`ต่าง ${r.diff.lines} รายการ −${r.diff.minus} +${r.diff.plus} · ${baht(r.diff.value)}`, `${r.diff.lines} lines differ −${r.diff.minus} +${r.diff.plus} · ${baht(r.diff.value)}`, `差异 ${r.diff.lines} 项 −${r.diff.minus} +${r.diff.plus} · ${baht(r.diff.value)}`)
    : L("✓ ตรงครบ", "✓ All match", "✓ 全部一致");
  return { L, wd, PH, fmtDT, dayLabel, kindText, diffText };
}

/** ลิงก์ในระบบ (0146): ?view=counts&run=<id> / &day=YYYY-MM-DD — เปิดรอบ/วันนั้นจาก URL ครั้งแรก แล้วเขียน URL ตามที่เปิด/ปิด (คัดลอกแชร์ได้)
 *  ใช้ได้ทั้ง day อย่างเดียว (ปฏิทินหน้าร้าน) หรือ run อย่างเดียว (บอร์ดหน้าร้าน) หรือทั้งคู่ (หลังบ้าน) */
export function useCountDeepLink(o: { api: string; day?: string | null; setDay?: (d: string) => void; run?: CountRun | null; setRun?: (r: CountRun) => void; setMonth?: (m: string) => void }) {
  const init = useRef(false);
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    let sp: URLSearchParams;
    try { sp = new URLSearchParams(window.location.search); } catch { return; }
    const dq = sp.get("day"), rq = sp.get("run");
    if (o.setDay && dq && /^\d{4}-\d{2}-\d{2}$/.test(dq)) { o.setMonth?.(dq.slice(0, 7)); o.setDay(dq); }
    if (o.setRun && rq && /^[0-9a-f-]{36}$/i.test(rq)) {
      fetch(`${o.api}?run_id=${rq}`, { cache: "no-store" }).then((x) => x.json()).then((j) => { if (j?.run) { o.setMonth?.(bdate(j.run.starts_at).slice(0, 7)); o.setRun!(j.run as CountRun); } }).catch(() => null);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const runId = o.run?.id ?? null, day = o.day ?? null;
  useEffect(() => {
    if (!init.current) return;
    try {
      const u = new URL(window.location.href);
      // เขียนเฉพาะตอนอยู่ในงานสาขา (หลังบ้าน = แท็บย่อยนับสต๊อก) · หน้านับสต๊อก /pos/count ใช้ URL ของตัวเอง
      if (u.searchParams.get("view") !== "jobs" || (!u.pathname.startsWith("/pos/") && u.searchParams.get("sub") !== "counts")) return;
      if (o.setRun) { if (runId) u.searchParams.set("run", runId); else u.searchParams.delete("run"); }
      if (o.setDay) { if (day) u.searchParams.set("day", day); else u.searchParams.delete("day"); }
      if (u.toString() !== window.location.href) window.history.replaceState(window.history.state, "", u.toString());
    } catch { /* ไม่สำคัญ */ }
  }, [runId, day]); // eslint-disable-line react-hooks/exhaustive-deps
}
