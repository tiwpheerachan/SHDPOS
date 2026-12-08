"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check, Clock, X, AlertTriangle } from "lucide-react";

type Lf = (th: string, en: string, zh: string) => string;

export type Urgency = "ok" | "warn" | "danger";
export const HOUR = 3600000;

/** ระดับความเร่งด่วนตามอายุรายการ: เกิน 24 ชม. = แดง · เกิน 4 ชม. = เหลือง */
export function urgencyOf(ageMs: number): Urgency {
  return ageMs > 24 * HOUR ? "danger" : ageMs > 4 * HOUR ? "warn" : "ok";
}

/** อายุแบบสั้น: 12 นาที · 5 ชม. · 2 วัน */
export function ageShort(ageMs: number, L: Lf): string {
  const m = Math.max(0, Math.floor(ageMs / 60000));
  if (m < 1) return L("เพิ่งพัก", "just now", "刚刚");
  if (m < 60) return L(`${m} นาที`, `${m} min`, `${m} 分钟`);
  const h = Math.floor(m / 60);
  if (h < 24) return L(`${h} ชม.`, `${h} h`, `${h} 小时`);
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh && d < 3 ? L(`${d} วัน ${rh} ชม.`, `${d}d ${rh}h`, `${d} 天 ${rh} 小时`) : L(`${d} วัน`, `${d} days`, `${d} 天`);
}

/** เวลาที่ผ่านมาแบบประโยค: 5 นาทีที่แล้ว */
export function relTime(iso: string, now: number, L: Lf): string {
  const ms = now - Date.parse(iso);
  if (ms < 60000) return L("เมื่อสักครู่", "just now", "刚刚");
  return L(`${ageShort(ms, L)}ที่แล้ว`, `${ageShort(ms, L)} ago`, `${ageShort(ms, L)}前`);
}

/** นาฬิกาที่เดินทุก 30 วิ เพื่อให้อายุรายการอัปเดตเองโดยไม่ต้องโหลดใหม่ */
export function useNow(intervalMs = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

const URG_CHIP: Record<Urgency, string> = {
  ok: "bg-ok/12 text-ok",
  warn: "bg-warn/15 text-warn",
  danger: "bg-danger/12 text-danger",
};
const URG_BAR: Record<Urgency, string> = { ok: "bg-ok/60", warn: "bg-warn", danger: "bg-danger" };

/** ป้ายอายุตัวใหญ่ (สีตามความเร่งด่วน) */
export function AgeChip({ ageMs, L, className }: { ageMs: number; L: Lf; className?: string }) {
  const u = urgencyOf(ageMs);
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 h-7 text-xs font-semibold tnum shrink-0", URG_CHIP[u], className)}>
      {u === "danger" ? <AlertTriangle size={12} /> : <Clock size={12} />}
      {ageShort(ageMs, L)}
    </span>
  );
}

/** แถบสีด้านซ้ายการ์ดตามความเร่งด่วน */
export function UrgencyBar({ ageMs }: { ageMs: number }) {
  return <span aria-hidden className={clsx("absolute left-0 top-3 bottom-3 w-1 rounded-r-full", URG_BAR[urgencyOf(ageMs)])} />;
}

export interface CheckItem {
  key: string;
  label: string;
  done: boolean;
  /** แค่แนะนำ ไม่ได้บล็อกการปิดบิล */
  soft?: boolean;
}

/** รายการ "ขาดอะไร" — ✓ ครบแล้ว / ✗ ยังขาด */
export function MissingChecklist({ items, L }: { items: CheckItem[]; L: Lf }) {
  const missing = items.filter((i) => !i.done);
  return (
    <div className="rounded-xl bg-surface2/70 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted mb-1.5">
        {missing.length ? L(`ขาดอะไร · ${missing.length} ข้อ`, `Missing · ${missing.length}`, `缺少 · ${missing.length} 项`) : L("ข้อมูลครบ พร้อมดำเนินการ", "All set — ready", "资料齐全")}
      </p>
      <ul className="grid grid-cols-1 gap-1">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-1.5 text-xs min-w-0">
            <span
              className={clsx(
                "w-4 h-4 rounded-full grid place-items-center shrink-0",
                i.done ? "bg-ok/15 text-ok" : i.soft ? "bg-surface text-muted border border-line" : "bg-danger/12 text-danger",
              )}
            >
              {i.done ? <Check size={10} strokeWidth={3} /> : <X size={10} strokeWidth={3} />}
            </span>
            <span className={clsx("truncate", i.done ? "text-muted" : i.soft ? "text-muted" : "text-ink font-medium")}>{i.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** ปุ่มตัวกรองแบบชิป (สัมผัสง่าย สูง 36–40px) */
export function FilterChip({
  active, onClick, children, tone = "neutral", count,
}: { active: boolean; onClick: () => void; children: React.ReactNode; tone?: "neutral" | "danger" | "warn"; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "inline-flex items-center gap-1.5 h-10 px-2.5 rounded-full border text-xs font-medium transition-colors whitespace-nowrap",
        active ? "bg-ink text-surface border-ink" : "bg-surface border-line text-ink hover:border-brand/40",
      )}
    >
      {children}
      {typeof count === "number" ? (
        <span
          className={clsx(
            "min-w-[20px] h-5 px-1.5 rounded-full grid place-items-center text-[10px] tnum font-semibold",
            active ? "bg-surface/20 text-surface" : tone === "danger" && count ? "bg-danger/12 text-danger" : tone === "warn" && count ? "bg-warn/15 text-warn" : "bg-surface2 text-muted",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
