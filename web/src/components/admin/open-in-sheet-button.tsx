"use client";
// =====================================================================
// ปุ่ม "เปิดใน Excel ของแอป" ใช้ร่วมได้ทุกหน้าที่มีปุ่มดาวน์โหลด Excel/CSV เอง (ไม่ได้ใช้ ExportShareBar)
//   <OpenInSheetButton title="..." columns={cols} rows={rows} />  ← columns/rows ชุดเดียวกับ downloadExcel()
//   • แปลง ExcelCol (key/label/map) → ค่าในช่อง ด้วย excelCellValue ตัวเดียวกับไฟล์ที่ดาวน์โหลด (ตัวเลขตรงกัน)
//   • เพดานช่องตามที่มา (lib/sheets/limits): รายงานระบบเปิดได้ถึงเพดานทางเทคนิค · ไฟล์ทั่วไป 200,000 ช่อง — เกิน = ถามก่อน
//     (เปิดเฉพาะ N แถวแรก / ดาวน์โหลด .xlsx ทั้งหมด) · ตารางใหญ่แบ่งส่ง · เปิดหน้าแก้ทันทีระหว่างบันทึก (lib/sheets-client)
//   • ซ่อนเมื่อไม่มีสิทธิ์ sheet.use · ปิดปุ่มเมื่อไม่มีแถว · เซิร์ฟเวอร์ตรวจสิทธิ์ซ้ำ
//   • useOpenInSheet() — สำหรับเมนูดาวน์โหลดที่อยากใส่เป็นรายการในเมนูแทนปุ่ม
// =====================================================================
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sheet, Loader2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { captureExcel, downloadExcel, tableFromExcel, type ExcelCol } from "@/lib/export";
import { useSession } from "@/lib/store/session";
import { canUseSheets, openTableInSheet } from "@/lib/sheets-client";
import { useToast } from "@/components/toast-host";
import { askSheetLimit } from "@/components/admin/sheet-limit-dialog";
import { sheetCellLimit } from "@/lib/sheets/limits";

/** คอลัมน์แบบ downloadExcel → ชีตในแอป: เกินเพดานช่องของที่มานี้ = ถามก่อน (เปิดแถวแรก / ดาวน์โหลดทั้งหมด) แล้วเปิดหน้าแก้ทันที
 *  ค่าในช่องมาจาก excelCellValue ตัวเดียวกับไฟล์ดาวน์โหลด (lib/export · tableFromExcel) — ไม่มีทางต่างกัน */
export async function openExcelInSheet<T>(p: { title: string; source?: string; columns: ExcelCol<T>[]; rows: T[]; filename?: string; navigate?: (href: string) => void }): Promise<boolean> {
  try { performance.mark("sheet-open:start"); } catch { /* */ }
  const source = p.source ?? (typeof window !== "undefined" ? window.location.pathname : null);
  const cap = sheetCellLimit({ source });
  const t = tableFromExcel(p.columns, p.rows, undefined, cap.limit);
  try { performance.mark("sheet-open:table"); } catch { /* */ }
  if (t.total > t.maxRows) {
    const choice = await askSheetLimit({ total: t.total, max: t.maxRows, cols: t.payload.columns.length, canDownload: true, limit: cap.limit, kind: cap.kind });
    if (choice === "cancel") return false;
    if (choice === "download") { downloadExcel(p.filename || p.title || "sheet", p.columns, p.rows, p.title); return false; }
  }
  await openTableInSheet({ title: p.title || "Sheet", source: source ?? undefined, payload: t.payload, total: t.total }, { navigate: p.navigate });
  return true;
}

/** ตัวช่วยแบบ hook: { can, opening, open(title, columns, rows, source?) } */
export function useOpenInSheet() {
  const { employee } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [opening, setOpening] = useState(false);
  async function open<T>(title: string, columns: ExcelCol<T>[], rows: T[], source?: string, filename?: string) {
    if (!rows.length || opening) return;
    setOpening(true);
    try {
      // เปิดหน้าแก้ทันที (บันทึกต่อเบื้องหลัง) — ปุ่มหมุนจนหน้าเปลี่ยน · ยกเลิก/ดาวน์โหลดแทน = ปุ่มกลับมาใช้ได้
      const went = await openExcelInSheet({ title: title || "Sheet", source, columns, rows, filename, navigate: (href) => router.push(href) });
      if (!went) setOpening(false);
    } catch (e) {
      toast.push({ tone: "danger", title: tr("เปิดใน Excel ของแอปไม่สำเร็จ", "Couldn't open in app Excel", "无法在应用 Excel 中打开"), body: e instanceof Error ? e.message : String(e) });
      setOpening(false);
    }
  }
  /** เรียกฟังก์ชันดาวน์โหลด Excel เดิม แบบจับข้อมูล (ไม่สร้างไฟล์) แล้วเปิดเป็นชีต */
  function openFrom(run: () => unknown, source?: string, title?: string) {
    const c = captureExcel(run);
    if (c) void open(title || c.title || c.filename.replace(/\.(xls|xlsx|csv)$/i, ""), c.columns, c.rows, source, c.filename);
  }
  const fail = (e: unknown) => toast.push({ tone: "danger", title: tr("เปิดใน Excel ของแอปไม่สำเร็จ", "Couldn't open in app Excel", "无法在应用 Excel 中打开"), body: e instanceof Error ? e.message : String(e) });
  return { can: canUseSheets(employee), opening, open, openFrom, fail };
}

export type SheetPayload<T> = { title: string; columns: ExcelCol<T>[]; rows: T[] };

export function OpenInSheetButton<T>({ title, source, columns, rows, build, load, from, disabled, size = "md", label, className, iconOnly }: {
  title?: string;
  source?: string;
  /** คอลัมน์ชุดเดียวกับ downloadExcel */
  columns?: ExcelCol<T>[];
  rows?: T[];
  /** หรือส่งตัวสร้างชุดข้อมูล (ฟังก์ชันเดียวกับที่ดาวน์โหลดใช้) — คำนวณตอนกด */
  build?: () => SheetPayload<T> | null | undefined;
  /** หรือโหลดชุดข้อมูลเต็มก่อนเปิด (เช่น ไฟล์ดาวน์โหลดดึงทุกหน้า) — ให้ได้แถวเดียวกับไฟล์ดาวน์โหลด ไม่ใช่แค่หน้าที่โหลดอยู่ */
  load?: () => Promise<SheetPayload<T> | null | undefined>;
  /** หรือส่งฟังก์ชันดาวน์โหลด Excel เดิมของหน้า — ระบบจับคอลัมน์/แถว/ชื่อที่จะดาวน์โหลด (ไม่สร้างไฟล์) */
  from?: () => unknown;
  disabled?: boolean;
  size?: "xs" | "sm" | "md";
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  const s = useOpenInSheet();
  const [loading, setLoading] = useState(false);
  if (!s.can) return null;
  const hasRows = build || from || load ? !disabled : !disabled && !!rows?.length;
  const h = size === "xs" ? "h-8 px-2.5 text-[12px]" : size === "sm" ? "h-9 px-3 text-[12.5px]" : "h-10 px-3 text-sm";
  const text = label ?? tr("เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开");
  return (
    <button type="button" data-guide="open-in-sheet" disabled={!hasRows || s.opening || loading}
      onClick={() => {
        if (from) { s.openFrom(from, source, title); return; }
        if (load) { setLoading(true); void load().then((p) => { setLoading(false); if (p) void s.open(p.title, p.columns, p.rows, source); }, (e: unknown) => { setLoading(false); s.fail(e); }); return; }
        const p = build ? build() : { title: title ?? "", columns: columns ?? [], rows: rows ?? [] };
        if (p) void s.open(p.title, p.columns, p.rows, source);
      }}
      title={tr("เปิดข้อมูลชุดนี้เป็นชีตงาน แก้ไข ใส่สูตร แชร์ และดาวน์โหลดได้", "Open this data as an editable sheet", "将此数据作为可编辑工作表打开")}
      aria-label={text}
      className={className ?? `${h} rounded-xl border border-line bg-surface inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-40 transition-colors shrink-0`}>
      {s.opening || loading ? <Loader2 size={size === "md" ? 15 : 14} className="animate-spin" /> : <Sheet size={size === "md" ? 15 : 14} />}
      {iconOnly ? null : <span className="whitespace-nowrap">{text}</span>}
    </button>
  );
}
