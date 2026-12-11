// =====================================================================
// ส่งออกข้อมูล — CSV (exportCsv) และ Excel .xls (downloadExcel)
//   เปิดใน Excel/Sheets ได้ รองรับภาษาไทย (BOM) · ไม่ต้องลง library
// =====================================================================

import type { SheetHint, TableRef } from "@/lib/sheets/table-types";
import { cleanColumns, cleanRefColumn, plainCell, tableMaxRows, type TablePayload } from "@/lib/sheets/table-payload";

// ── จับชุดข้อมูลของ downloadExcel โดยไม่ดาวน์โหลด (ใช้กับ "เปิดใน Excel ของแอป" ให้ได้คอลัมน์/แถว/ค่าชุดเดียวกับไฟล์ทุกประการ) ──
export type CapturedExcel = { filename: string; columns: ExcelCol<unknown>[]; rows: unknown[]; title?: string };
let capturing: ((x: CapturedExcel) => void) | null = null;
/** เรียกฟังก์ชันส่งออกเดิม (ที่เรียก downloadExcel แบบ synchronous) แล้วคืนข้อมูลที่จะถูกดาวน์โหลด — ไม่สร้างไฟล์ */
export function captureExcel(run: () => unknown): CapturedExcel | null {
  let got: CapturedExcel | null = null;
  capturing = (x) => { if (!got) got = x; };
  try { run(); } finally { capturing = null; }
  return got;
}

export function exportCsv(filename: string, rows: Record<string, unknown>[], headers?: string[]): void {
  if (!rows.length) return;
  const cols = headers ?? Object.keys(rows[0]);
  if (capturing) { capturing({ filename, columns: cols.map((c) => ({ key: c, label: c })), rows }); return; }
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function stampFilename(base: string): string {
  return `${base}-${new Date().toISOString().slice(0, 10)}`;
}

// ── Excel (.xls) แบบจัดรูปแบบ (HTML-table blob) — ใช้ร่วมได้ทุกหน้า ──
export interface ExcelCol<T> {
  key: string; label: string; map?: (row: T) => string | number;
  /** ชนิดคอลัมน์เมื่อ "เปิดใน Excel ของแอป" (ไฟล์ดาวน์โหลดไม่สนใจ — ได้ข้อความเดิม): bill = เลขบิลกดเปิดได้ · person = ป้ายคน @ · date/money/branch/brand = จัดรูปแบบ */
  type?: SheetHint;
  /** ข้อมูลอ้างอิงต่อแถว (บิล: { s:"pos"|"lark", u: client_uuid, d } · คน: { emp: employee_id } / { k: อีเมล } / { lark: คีย์ชื่อ }) */
  ref?: (row: T) => TableRef | null | undefined;
}

const escHtml = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** ค่าของช่องในไฟล์ Excel — ตัวเดียวที่ทั้งไฟล์ดาวน์โหลดและ "เปิดใน Excel ของแอป" ใช้ (ค่าตรงกันทุกช่อง) */
export const excelCellValue = <T,>(c: ExcelCol<T>, r: T): unknown => (c.map ? c.map(r) : (r as Record<string, unknown>)[c.key]);

/** คอลัมน์/แถวแบบ downloadExcel → ข้อมูลสำหรับชีตในแอป (เฉพาะแถวที่ชีตรับได้ · ไม่แปลงแถวที่เกิน) */
export function tableFromExcel<T>(columns: ExcelCol<T>[], rows: T[], limit?: number, cellCap?: number): { payload: TablePayload; total: number; maxRows: number } {
  const valid = columns.filter((c) => c && c.key).slice(0, 200);
  const cols = cleanColumns(valid);
  const maxRows = tableMaxRows(cols.length || 1, cellCap);
  const n = Math.min(rows.length, maxRows, limit ?? Infinity);
  const out: TablePayload["rows"] = new Array(n);
  for (let i = 0; i < n; i++) { const r = rows[i]; const a = new Array(valid.length); for (let j = 0; j < valid.length; j++) a[j] = plainCell(excelCellValue(valid[j], r)); out[i] = a; }
  let refs: TablePayload["refs"];
  valid.forEach((c, j) => {
    if (!c.ref) return;
    const src = new Array<TableRef | null | undefined>(n);
    for (let i = 0; i < n; i++) { try { src[i] = c.ref(rows[i]); } catch { src[i] = null; } }
    const col = cleanRefColumn(src, n);
    if (col) (refs ??= {})[cols[j].key] = col;
  });
  return { payload: { v: 2, columns: cols, rows: out, ...(refs ? { refs } : {}) }, total: rows.length, maxRows };
}

export function downloadExcel<T>(filename: string, columns: ExcelCol<T>[], rows: T[], title?: string): void {
  if (capturing) { capturing({ filename, columns: columns as ExcelCol<unknown>[], rows: rows as unknown[], title }); return; }
  const cell = excelCellValue;
  const head = `<tr>${columns.map((c) => `<th style="background:#132436;color:#fff;padding:6px 10px;text-align:left">${escHtml(c.label)}</th>`).join("")}</tr>`;
  const body = rows.map((r, i) => `<tr style="background:${i % 2 ? "#f7f8fa" : "#fff"}">${columns.map((c) => `<td style="padding:5px 10px;border:1px solid #e5e7eb">${escHtml(cell(c, r))}</td>`).join("")}</tr>`).join("");
  const cap = title ? `<caption style="text-align:left;font-size:15px;font-weight:700;padding:8px 0">${escHtml(title)}</caption>` : "";
  const html = `<html><head><meta charset="utf-8"></head><body><table border="1" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12px">${cap}${head}${body}</table></body></html>`;
  const blob = new Blob(["﻿" + html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
