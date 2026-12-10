"use client";
// =====================================================================
// ตัวช่วยฝั่งหน้าเว็บสำหรับ "เปิดใน Excel ของแอป" — เรียกได้จากทุกหน้าที่มีตาราง/ปุ่มดาวน์โหลด Excel
//   await openInSheet({ title: "ยอดขายรายสาขา", source: "/admin/sales", columns: [{ key, label }], rows })
//     → สร้างชีตงานใหม่ (POST /api/admin/sheets) แล้วพาไปหน้า /admin/sheets/<id>
//   ต้องมีสิทธิ์ sheet.use (เช็กด้วย canUseSheets(employee) ก่อนแสดงปุ่ม · เซิร์ฟเวอร์ตรวจซ้ำ)
//   ข้อมูลเกิน 50,000 ช่อง → ตัดแถวท้าย และแจ้งใน result.truncated
// =====================================================================
import { can } from "@/lib/permissions";
import type { Employee } from "@/lib/types";
import { SHEET_HINTS, sanitizeRef, type SheetHint, type TableRef } from "@/lib/sheets/table-types";

export type SheetColumn = { key: string; label: string; /** ชนิดคอลัมน์ (เลขบิล/คน/วันที่/เงิน…) — ไม่ใส่ = ระบบเดาจากหัวคอลัมน์ */ type?: SheetHint };
export type OpenInSheetInput = {
  title: string;
  /** หน้าที่เปิดมา (เช่น "/admin/sales") — แสดงในรายการไฟล์ */
  source?: string;
  columns: SheetColumn[];
  rows: Record<string, unknown>[];
  /** ชื่อแท็บชีต (ค่าเริ่มต้น = title) */
  sheetName?: string;
  /** ข้อมูลอ้างอิงต่อแถวของคอลัมน์ (บิล/คน) — refs[key][i] ตรงกับ rows[i] · เซิร์ฟเวอร์ตรวจสิทธิ์แล้วผูกให้ */
  refs?: Record<string, (TableRef | null | undefined)[]>;
};
export type OpenInSheetOptions = {
  /** เปิดแท็บใหม่แทนการเปลี่ยนหน้า */
  newTab?: boolean;
  /** ใช้ router.push ของ Next (ไม่โหลดหน้าใหม่ทั้งหน้า) */
  navigate?: (href: string) => void;
};

export const canUseSheets = (employee: Employee | null) => can(employee, "sheet.use");

const CELL_LIMIT = 50_000;

function plain(v: unknown): unknown {
  if (v == null) return null;
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.toISOString().slice(0, 10) : null;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") return v;
  if (Array.isArray(v)) return v.map((x) => String(x ?? "")).join(", ");
  if (typeof v === "object") { try { return JSON.stringify(v); } catch { return String(v); } }
  return String(v);
}

/** สร้างชีตจากตาราง แล้วคืน id (ไม่เปลี่ยนหน้า) */
export async function createSheetFromTable(input: OpenInSheetInput): Promise<{ id: string; truncated: boolean }> {
  const columns = input.columns.filter((c) => c && c.key).slice(0, 200).map((c) => ({ key: String(c.key), label: String(c.label ?? c.key), ...(c.type && SHEET_HINTS.includes(c.type) ? { type: c.type } : {}) }));
  if (!columns.length) throw new Error("ไม่มีคอลัมน์ข้อมูล");
  const maxRows = Math.max(1, Math.floor(CELL_LIMIT / columns.length) - 1);
  const rows = input.rows.slice(0, maxRows).map((r) => Object.fromEntries(columns.map((c) => [c.key, plain((r as Record<string, unknown>)[c.key])])));
  let refs: Record<string, (TableRef | null)[]> | undefined;
  for (const c of columns) {
    const src = input.refs?.[c.key];
    if (!src?.some(Boolean)) continue;
    (refs ??= {})[c.key] = rows.map((_, i) => sanitizeRef(src[i]));
  }
  const res = await fetch("/api/admin/sheets", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "create", title: input.title.slice(0, 200) || "Sheet", source: input.source ?? (typeof window !== "undefined" ? window.location.pathname : null), sheet_name: input.sheetName ?? input.title, columns, rows, ...(refs ? { refs } : {}) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `เปิดใน Excel ของแอปไม่สำเร็จ (${res.status})`);
  return { id: j.id as string, truncated: input.rows.length > maxRows };
}

/** สร้างชีตแล้วพาไปหน้าแก้ไข */
export async function openInSheet(input: OpenInSheetInput, opts: OpenInSheetOptions = {}): Promise<{ id: string; truncated: boolean }> {
  // เปิดแท็บเปล่ารอไว้ก่อน (เบราว์เซอร์บล็อก popup ที่เปิดหลัง await)
  const win = opts.newTab && typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
  try {
    const r = await createSheetFromTable(input);
    const href = `/admin/sheets/${r.id}${r.truncated ? "?truncated=1" : ""}`;
    if (win) win.location.href = href;
    else if (opts.navigate) opts.navigate(href);
    else window.location.assign(href);
    return r;
  } catch (e) { win?.close(); throw e; }
}
