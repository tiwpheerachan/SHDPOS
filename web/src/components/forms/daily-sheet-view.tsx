"use client";
// ใบ DAILY SALES REPORT บนจอ (โครงเดียวกับ Excel — lib/daily-sheet.ts) + ปุ่มโหลด รูป / PDF / Excel
import { useL } from "@/lib/i18n/provider";
import { reportFile, type DailyReport } from "@/lib/daily-report";
import { COLS, FILL, INK, fmtCell, reportsXlsx, sheetRows, type Cell } from "@/lib/daily-sheet";
import { A4Frame } from "./a4-frame";

export async function saveXlsx(list: DailyReport[]) {
  const x = await reportsXlsx(list), a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([x.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = x.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const DAILY_W = COLS.reduce((a, b) => a + b, 0);
/** ใบรายงานเป็นเอกสาร จึงเป็นพื้นขาวเสมอ ไม่ตามธีมมืด · put = วาดช่องเอง (ตอนกรอก/ตั้งค่าช่อง) คืน null = ช่องปกติ */
export function DailySheet({ r, put, edit }: { r: DailyReport; put?: (x: Cell) => { node: React.ReactNode; bg?: string } | null; /** กำลังกรอก: กว้างตามจอ และมีบรรทัดว่างให้พิมพ์ต่อ */ edit?: boolean }) {
  return (
    <table style={{ width: edit ? "100%" : DAILY_W, minWidth: edit ? 760 : undefined, tableLayout: "fixed", borderCollapse: "collapse", background: "#fff", color: "#111", fontFamily: "Tahoma, 'Noto Sans Thai', sans-serif", fontSize: 13, lineHeight: 1.35 }}>
      <colgroup>{COLS.map((w, i) => <col key={i} style={{ width: edit ? `${(w / DAILY_W) * 100}%` : w }} />)}</colgroup>
      <tbody>{sheetRows(r, edit).map((row, i) => <tr key={i} style={{ height: row.h }}>{row.cells.map((x) => { const p = x.k ? put?.(x) : null; return (
        <td key={x.c} colSpan={x.cs} rowSpan={x.rs} style={{ border: "1.5px solid #111", padding: p ? 0 : "2px 6px", height: p ? row.h : undefined, background: p?.bg ?? (x.fill ? `#${FILL[x.fill]}` : "#fff"), fontWeight: x.b ? 700 : 400, fontSize: x.size, textAlign: x.al === "c" ? "center" : x.al === "r" ? "right" : "left", color: x.ink ? `#${INK[x.ink]}` : undefined, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums" }}>{p ? p.node : fmtCell(x)}</td>); })}</tr>)}</tbody>
    </table>
  );
}
export function DailySheetCard({ r, actions, shared }: { r: DailyReport; actions?: React.ReactNode; /** เปิดจากลิงก์แชร์: คนอ่านไม่ใช่คนที่มีสิทธิ์ในระบบ */ shared?: boolean }) {
  const L = useL();
  const notes = <>
    {!r.sales ? <p className="text-[12.5px] text-warn">{shared ? L("ใบนี้ไม่ได้รวมยอดขาย ช่องยอดขายจึงเป็นขีด", "Sales aren't included, so those cells show a dash", "此单不含销售额，相关单元格显示为横线") : L("คุณไม่มีสิทธิ์ดูยอดขายของสาขานี้ ช่องยอดขายจึงเป็นขีด", "You can't see this branch's sales, so those cells show a dash", "您无权查看该门店销售额，相关单元格显示为横线")}</p>
      : r.partial ? <p className="text-[12.5px] text-warn">{shared ? L("ยอดในใบนี้นับเฉพาะบางแบรนด์ของสาขา แต่เป้าเป็นของทั้งสาขา", "Sales here cover only some of the branch's brands, but the target is for the whole branch", "此处销售仅含门店部分品牌，目标为整家门店") : L("ยอดในใบนี้นับเฉพาะแบรนด์ที่คุณดูแล แต่เป้าเป็นของทั้งสาขา", "Sales here cover only your brands, but the target is for the whole branch", "此处销售仅含您负责的品牌，目标为整家门店")}</p>
        : r.sales.target === null ? <p className="text-[12.5px] text-muted">{L("สาขานี้ยังไม่ได้ตั้งเป้าเดือนนี้ ช่องที่เทียบกับเป้าจึงเป็นขีด", "No target is set for this month, so target cells show a dash", "本月尚未设置目标，相关单元格显示为横线")}</p> : null}
    {r.walkins_auto ? <p className="text-[12.5px] text-muted">{L("จำนวนลูกค้ามาจากที่พนักงานแตะบันทึกหน้าร้าน", "Visitor numbers come from the store's traffic log", "客流来自门店登记")}</p> : null}
  </>;
  return <A4Frame margin={7} width={DAILY_W + 24} file={reportFile(r)} excel={() => saveXlsx([r])} actions={actions} notes={notes}><div style={{ padding: 12 }}><DailySheet r={r} /></div></A4Frame>;
}
