"use client";
// =====================================================================
// แถบปุ่ม "ดาวน์โหลด Excel + แชร์ลิงก์" ใช้ร่วมได้ทุกหน้าหลังบ้าน
//   <ExportShareBar filename="..." columns={[...]} rows={list} shareUrl? title? />
//   shareUrl ไม่ระบุ → คัดลอก URL หน้าปัจจุบัน
//   ปุ่ม "เปิดใน Excel ของแอป" (สิทธิ์ sheet.use) → สร้างชีตงานจากข้อมูลชุดเดียวกับที่ดาวน์โหลด แล้วเปิดแก้ในแอป
// =====================================================================
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Share2, Check, Sheet, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { downloadExcel, type ExcelCol } from "@/lib/export";
import { useSession } from "@/lib/store/session";
import { canUseSheets, openInSheet } from "@/lib/sheets-client";
import { useToast } from "@/components/toast-host";

export function ExportShareBar<T>({ filename, columns, rows, title, shareUrl, share = true, size = "md", className }: {
  filename: string;
  columns: ExcelCol<T>[];
  rows: T[];
  title?: string;
  shareUrl?: string;
  share?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);
  const { employee } = useSession();
  const router = useRouter();
  const toast = useToast();
  const h = size === "sm" ? "h-9" : "h-10";

  async function openSheet() {
    setOpening(true);
    try {
      const cols = columns.map((c) => ({ key: c.key, label: c.label }));
      const recs = rows.map((r) => Object.fromEntries(columns.map((c) => [c.key, c.map ? c.map(r) : (r as Record<string, unknown>)[c.key]])));
      await openInSheet({ title: title || filename, columns: cols, rows: recs }, { navigate: (href) => router.push(href) });
    } catch (e) {
      toast.push({ tone: "danger", title: L("เปิดใน Excel ของแอปไม่สำเร็จ", "Couldn't open in app Excel", "无法在应用 Excel 中打开"), body: e instanceof Error ? e.message : String(e) });
      setOpening(false);
    }
  }

  function doShare() {
    const url = shareUrl ?? (typeof window !== "undefined" ? window.location.href : "");
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined);
  }

  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      {share ? (
        <button data-guide="share-copy-link" onClick={doShare} className={`${h} px-3 rounded-xl border border-line bg-surface text-sm inline-flex items-center gap-1.5 hover:bg-surface2 transition-colors`}>
          {copied ? <Check size={15} className="text-emerald-500" /> : <Share2 size={15} />} {copied ? L("คัดลอกแล้ว", "Copied", "已复制") : L("แชร์ลิงก์", "Share", "分享")}
        </button>
      ) : null}
      {canUseSheets(employee) ? (
        <button data-guide="share-open-sheet" onClick={() => void openSheet()} disabled={!rows.length || opening} title={L("เปิดข้อมูลชุดนี้เป็นชีตงาน แก้ไข ใส่สูตร แชร์ และดาวน์โหลดได้", "Open this data as an editable sheet", "将此数据作为可编辑工作表打开")}
          className={`${h} px-3 rounded-xl border border-line bg-surface text-sm inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-40 transition-colors`}>
          {opening ? <Loader2 size={15} className="animate-spin" /> : <Sheet size={15} />} {L("เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开")}
        </button>
      ) : null}
      <button data-guide="share-excel" onClick={() => downloadExcel(filename, columns, rows, title)} disabled={!rows.length} className={`${h} px-3 rounded-xl bg-ink text-surface text-sm inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity`}>
        <Download size={15} /> {L("ดาวน์โหลด Excel", "Export Excel", "导出")}
      </button>
    </div>
  );
}
