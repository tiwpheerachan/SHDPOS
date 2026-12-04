"use client";
// ชุดชิ้นส่วนสำหรับวาด "ตัวอย่างหน้าจอ" ในคู่มือ (ข้อมูลสมมติ ไม่ใช่ข้อมูลจริง) — เล็ก อ่านง่าย ใช้สีธีมเดียวกับแอป
//   เขียน demo ใหม่: สร้างคอมโพเนนต์ในไฟล์หมวด (เช่น transfer.tsx) แล้วลงทะเบียนใน ./index.tsx
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n/provider";
import type { T3 } from "@/lib/guide/types";

export function useTx() {
  const { locale } = useI18n();
  return (t: T3) => (locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
}
/** กรอบหน้าจอจำลอง */
export function Frame({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-bg overflow-hidden text-[11.5px] shadow-sm">
      {title ? <div className="px-2.5 py-1.5 bg-surface2/80 border-b border-line font-semibold text-[11px] flex items-center gap-1.5"><span className="flex gap-1"><i className="h-1.5 w-1.5 rounded-full bg-danger/60" /><i className="h-1.5 w-1.5 rounded-full bg-warn/60" /><i className="h-1.5 w-1.5 rounded-full bg-ok/60" /></span>{title}</div> : null}
      <div className="p-2.5 space-y-1.5">{children}</div>
    </div>);
}
/** ป้ายสถานะ */
export function Pill({ tone = "muted", children }: { tone?: "ok" | "warn" | "danger" | "brand" | "muted" | "sky"; children: ReactNode }) {
  const c = { ok: "bg-ok/12 text-ok", warn: "bg-warn/15 text-warn", danger: "bg-danger/12 text-danger", brand: "bg-brand/10 text-brand", muted: "bg-surface2 text-muted", sky: "bg-sky-100 text-sky-800" }[tone];
  return <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10.5px] font-medium ${c}`}>{children}</span>;
}
/** ปุ่มจำลอง (hl = ปุ่มที่ขั้นนี้สอนให้กด — มีวงไฮไลต์) */
export function Btn({ children, primary, hl }: { children: ReactNode; primary?: boolean; hl?: boolean }) {
  return <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-lg text-[10.5px] font-medium ${primary ? "bg-brand text-white" : "border border-line bg-surface"} ${hl ? "ring-2 ring-brand ring-offset-1 animate-pulse" : ""}`}>{children}</span>;
}
/** แถวในตาราง/รายการ */
export function Row({ children, hl }: { children: ReactNode; hl?: boolean }) {
  return <div className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${hl ? "border-brand bg-brand/[0.06]" : "border-line bg-surface"}`}>{children}</div>;
}
/** ขั้นตอน (stepper) — current = ขั้นปัจจุบัน (เริ่ม 0) */
export function Steps({ items, current }: { items: string[]; current: number }) {
  return (
    <div className="flex items-center gap-1">{items.map((t, i) => (
      <div key={i} className="flex items-center gap-1 min-w-0">
        <span className={`h-4 w-4 shrink-0 rounded-full grid place-items-center text-[9px] font-bold ${i < current ? "bg-ok text-white" : i === current ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{i < current ? "✓" : i + 1}</span>
        <span className={`truncate text-[10px] ${i === current ? "font-semibold" : "text-muted"}`}>{t}</span>
        {i < items.length - 1 ? <span className="text-muted/50">›</span> : null}
      </div>))}</div>);
}
