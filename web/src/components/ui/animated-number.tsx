"use client";
// ตัวเลขเลื่อนนุ่ม ๆ เมื่อค่าเปลี่ยน (@number-flow/react) — ใช้กับยอดเงิน/จำนวนที่เปลี่ยนระหว่างดู
//   • เคารพ "ลดการเคลื่อนไหว" ของเครื่องอัตโนมัติ
//   • ตัวเลขอยู่ใน shadow DOM → html2canvas มองไม่เห็น จึงมีข้อความธรรมดาสำหรับไฟล์ PDF/PNG (data-export-only)
import NumberFlow from "@number-flow/react";

export function AnimatedNumber({ value, money, decimals = 0, suffix, className }: { value: number; money?: boolean; decimals?: number; suffix?: string; className?: string }) {
  const v = Number.isFinite(value) ? Number(value.toFixed(decimals)) : 0;
  const format = { minimumFractionDigits: decimals, maximumFractionDigits: decimals } as const;
  const prefix = money ? "฿" : undefined;
  const text = `${v < 0 ? "-" : ""}${prefix ?? ""}${Math.abs(v).toLocaleString("en-US", format)}${suffix ?? ""}`;
  return (
    <span className={className}>
      <span data-export-hide aria-hidden><NumberFlow value={v} locales="en-US" format={money ? { ...format, style: "currency", currency: "THB", currencyDisplay: "narrowSymbol" } : format} suffix={suffix} willChange /></span>
      <span data-export-only className="sr-only select-none">{text}</span>
    </span>
  );
}
