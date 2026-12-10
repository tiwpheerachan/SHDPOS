"use client";
// =====================================================================
// ปุ่ม "เปิดใน Excel ของแอป" ใช้ร่วมได้ทุกหน้าที่มีปุ่มดาวน์โหลด Excel/CSV เอง (ไม่ได้ใช้ ExportShareBar)
//   <OpenInSheetButton title="..." columns={cols} rows={rows} />  ← columns/rows ชุดเดียวกับ downloadExcel()
//   • แปลง ExcelCol (key/label/map) → ค่าในช่อง ด้วย map() แบบเดียวกับไฟล์ที่ดาวน์โหลด (ตัวเลขตรงกัน)
//   • ซ่อนเมื่อไม่มีสิทธิ์ sheet.use · ปิดปุ่มเมื่อไม่มีแถว · เซิร์ฟเวอร์ตรวจสิทธิ์ซ้ำ
//   • useOpenInSheet() — สำหรับเมนูดาวน์โหลดที่อยากใส่เป็นรายการในเมนูแทนปุ่ม
// =====================================================================
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet, Loader2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { captureExcel, type ExcelCol } from "@/lib/export";
import type { TableRef } from "@/lib/sheets/table-types";
import { useSession } from "@/lib/store/session";
import { canUseSheets, openInSheet } from "@/lib/sheets-client";
import { useToast } from "@/components/toast-host";

/** แปลงคอลัมน์แบบ downloadExcel → ข้อมูลสำหรับ openInSheet (ค่าเดียวกับในไฟล์) */
export function excelToSheet<T>(columns: ExcelCol<T>[], rows: T[]) {
  // ชนิดคอลัมน์ + ข้อมูลอ้างอิงต่อแถว (เลขบิล → เปิดบิลได้ · ชื่อพนักงาน → ป้ายคน @) — ค่าในช่องยังเป็นค่าเดียวกับไฟล์ดาวน์โหลด
  const refs: Record<string, (TableRef | null | undefined)[]> = {};
  for (const c of columns) if (c.ref) refs[c.key] = rows.map((r) => { try { return c.ref!(r); } catch { return null; } });
  return {
    columns: columns.map((c) => ({ key: c.key, label: c.label, ...(c.type ? { type: c.type } : {}) })),
    rows: rows.map((r) => Object.fromEntries(columns.map((c) => [c.key, c.map ? c.map(r) : (r as Record<string, unknown>)[c.key]]))),
    ...(Object.keys(refs).length ? { refs } : {}),
  };
}

/** ตัวช่วยแบบ hook: { can, opening, open(title, columns, rows, source?) } */
export function useOpenInSheet() {
  const { employee } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [opening, setOpening] = useState(false);
  async function open<T>(title: string, columns: ExcelCol<T>[], rows: T[], source?: string) {
    if (!rows.length || opening) return;
    setOpening(true);
    try {
      await openInSheet({ title: title || "Sheet", source, ...excelToSheet(columns, rows) }, { navigate: (href) => router.push(href) });
    } catch (e) {
      toast.push({ tone: "danger", title: tr("เปิดใน Excel ของแอปไม่สำเร็จ", "Couldn't open in app Excel", "无法在应用 Excel 中打开"), body: e instanceof Error ? e.message : String(e) });
      setOpening(false);
    }
  }
  /** เรียกฟังก์ชันดาวน์โหลด Excel เดิม แบบจับข้อมูล (ไม่สร้างไฟล์) แล้วเปิดเป็นชีต */
  function openFrom(run: () => unknown, source?: string, title?: string) {
    const c = captureExcel(run);
    if (c) void open(title || c.title || c.filename.replace(/\.(xls|xlsx|csv)$/i, ""), c.columns, c.rows, source);
  }
  return { can: canUseSheets(employee), opening, open, openFrom };
}

export type SheetPayload<T> = { title: string; columns: ExcelCol<T>[]; rows: T[] };

export function OpenInSheetButton<T>({ title, source, columns, rows, build, from, disabled, size = "md", label, className, iconOnly }: {
  title?: string;
  source?: string;
  /** คอลัมน์ชุดเดียวกับ downloadExcel */
  columns?: ExcelCol<T>[];
  rows?: T[];
  /** หรือส่งตัวสร้างชุดข้อมูล (ฟังก์ชันเดียวกับที่ดาวน์โหลดใช้) — คำนวณตอนกด */
  build?: () => SheetPayload<T> | null | undefined;
  /** หรือส่งฟังก์ชันดาวน์โหลด Excel เดิมของหน้า — ระบบจับคอลัมน์/แถว/ชื่อที่จะดาวน์โหลด (ไม่สร้างไฟล์) */
  from?: () => unknown;
  disabled?: boolean;
  size?: "xs" | "sm" | "md";
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  const s = useOpenInSheet();
  if (!s.can) return null;
  const hasRows = build || from ? !disabled : !disabled && !!rows?.length;
  const h = size === "xs" ? "h-8 px-2.5 text-[12px]" : size === "sm" ? "h-9 px-3 text-[12.5px]" : "h-10 px-3 text-sm";
  const text = label ?? tr("เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开");
  return (
    <button type="button" data-guide="open-in-sheet" disabled={!hasRows || s.opening}
      onClick={() => {
        if (from) { s.openFrom(from, source, title); return; }
        const p = build ? build() : { title: title ?? "", columns: columns ?? [], rows: rows ?? [] };
        if (p) void s.open(p.title, p.columns, p.rows, source);
      }}
      title={tr("เปิดข้อมูลชุดนี้เป็นชีตงาน แก้ไข ใส่สูตร แชร์ และดาวน์โหลดได้", "Open this data as an editable sheet", "将此数据作为可编辑工作表打开")}
      aria-label={text}
      className={className ?? `${h} rounded-xl border border-line bg-surface inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-40 transition-colors shrink-0`}>
      {s.opening ? <Loader2 size={size === "md" ? 15 : 14} className="animate-spin" /> : <Sheet size={size === "md" ? 15 : 14} />}
      {iconOnly ? null : <span className="whitespace-nowrap">{text}</span>}
    </button>
  );
}
