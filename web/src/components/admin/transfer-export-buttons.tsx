"use client";
// =====================================================================
// ปุ่ม "เปิดใน Excel ของแอป (ครบ)" + "ดาวน์โหลด .xlsx (ครบ)" ของใบโอนย้าย — ใช้ทั้ง /admin/transfers และ /pos/transfers
//   ไฟล์หลายแท็บจาก lib/transfer/sheet-export (รายการ · SN · ผลต่าง · ใบส่งคืน) — ดาวน์โหลดกับชีตในแอปเป็นข้อมูลชุดเดียวกัน
//   ต้นทุน/มูลค่า เฉพาะผู้มีสิทธิ์ report.cost (ทั้งสองทาง) · ชีตที่เปิด = ภาพนิ่ง (ที่มา /admin/transfers)
// =====================================================================
import { LIMITS } from "@/lib/sheets/model";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileDown, FileText, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { Button } from "@/components/ui";
import { can } from "@/lib/permissions";
import { canUseSheets } from "@/lib/sheets-client";
import { transferWorkbook } from "@/lib/transfer/sheet-export";
import { db } from "@/lib/offline/db";
import type { Branch, Employee, Product, Transfer } from "@/lib/types";

export function TransferExportButtons({ transfers, branches, employees, products, carriers, statusLabel, source = "/admin/transfers", compact }: {
  transfers: Transfer[]; branches: Branch[]; /** ไม่ส่ง = โหลดจากเครื่องตอนกด */ employees?: Employee[]; products?: Product[]; carriers?: { id: string; name: string }[];
  statusLabel: (t: Transfer) => string; source?: string; compact?: boolean;
}) {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const { employee } = useSession();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "open" | "xlsx">("");
  async function run(mode: "open" | "xlsx") {
    if (!transfers.length || busy) return;
    setBusy(mode);
    try {
      const d = db();
      const repo = await import("@/lib/data/repo");
      const [emps, prods] = await Promise.all([employees ?? repo.listEmployees(), products ?? repo.listProducts()]);
      const [brands, cats] = await Promise.all([d.brands.toArray().catch(() => []), d.categories.toArray().catch(() => [])]);
      const bn = new Map(brands.map((b) => [b.id, b.name]));
      const cn = new Map((cats as { id: string; name_th?: string; name?: string }[]).map((x) => [x.id, x.name_th ?? x.name ?? ""]));
      const { wb, truncated, counts } = transferWorkbook(transfers, {
        L, branches, employees: emps, products: prods, statusLabel, canCost: can(employee, "report.cost"), origin: window.location.origin,
        brandName: (id) => (id ? bn.get(id) ?? "" : ""), categoryName: (id) => (id ? cn.get(id) ?? "" : ""),
        carrierName: (id) => (id ? carriers?.find((x) => x.id === id)?.name ?? id : ""),
      });
      const title = `${L("ใบโอนย้าย", "Transfers", "调拨单")} · ${new Date().toISOString().slice(0, 10)}`;
      if (truncated) toast.push({ tone: "warn", title: L(`ข้อมูลเกินเพดานของชีต (${LIMITS.cells.toLocaleString()} ช่อง) — ตัดแถวท้าย ๆ ออก (กรองให้แคบลง)`, `Over the sheet limit (${LIMITS.cells.toLocaleString()} cells) — trailing rows cut (narrow the filter)`, `超过工作表上限（${LIMITS.cells.toLocaleString()} 个单元格）— 已截断`), body: Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(" · ") });
      if (mode === "xlsx") { const io = await import("@/lib/sheets/io"); io.saveBlob(await io.exportXlsx(title, wb), `${io.safeFileName(title)}.xlsx`); return; }
      const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", title, source, data: wb }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      router.push(`/admin/sheets/${j.id}`);
    } catch (e) { toast.push({ tone: "danger", title: L("ส่งออกไม่สำเร็จ", "Export failed", "导出失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(""); }
  }
  const h = compact ? "h-10 px-3 text-[12.5px]" : "h-10";
  return (
    <>
      {canUseSheets(employee) ? <Button data-guide="tf-lines-sheet" variant="ghost" className={h} disabled={!transfers.length || !!busy} onClick={() => void run("open")}>{busy === "open" ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />} {L("เปิดใน Excel ของแอป (ครบ)", "Open in app Excel (full)", "在应用 Excel 打开（完整）")}</Button> : null}
      <Button data-guide="tf-xlsx-full" variant="ghost" className={h} disabled={!transfers.length || !!busy} onClick={() => void run("xlsx")}>{busy === "xlsx" ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />} {L("ดาวน์โหลด .xlsx (ครบ)", "Download .xlsx (full)", "下载 .xlsx（完整）")}</Button>
    </>
  );
}
