"use client";
// =====================================================================
// นับสต๊อกรายวัน (0164) — ใช้ร่วมหน้าร้าน (/pos/count แท็บ "รายวัน") · หลังบ้าน (ศูนย์งาน › รอบนับสต๊อก › รายวัน) · ลิงก์แชร์ (/share/count/<token>)
//   <CountDaysTable/>   ตารางแถวละวัน (ไม่มีแถวย่อย): รอบ · แบบนับ · นับแล้ว/ทั้งหมด · SN · ผลต่าง (รายการ/ชิ้น/มูลค่า*) · สถานะ · ผู้นับ · ผู้อนุมัติ · ไฟล์
//                       กดแถว/“สรุปทั้งวัน” = เปิดหน้าวัน · เลข SC + Enter = ไปหน้าวันของรอบนั้นพร้อมไฮไลต์ · แถบเครื่องมือแถวเดียว (*มูลค่าเฉพาะผู้ดูต้นทุนได้)
//   <CountDaySummary/>  หน้าวัน: กล่องสรุปตัวเลข | AI วิเคราะห์ (คู่กัน) · แท็บ "สรุป/นับ" (ช่องสแกน + ตารางแบบ Excel แก้ในช่องได้) · แท็บ "ประวัติ" (รอบนับของวัน)
//                       ตาราง Excel: ควรมี · นับได้ (พิมพ์เลข · Enter/ลูกศรเลื่อนแถว · วางทั้งคอลัมน์) · ต่าง · SN (ขยายดูรายชิ้น) · เหตุผล (ตัวเลือก) · หมายเหตุ · ไฟล์/รูป (ไม่จำกัด) · ผู้นับ
//                       แก้ได้เฉพาะรอบที่ยังนับอยู่ + หน้าร้าน (สิทธิ์ inventory.count ที่สาขานั้น — เซิร์ฟเวอร์ตรวจ) · ส่งตรวจแล้ว/หลังบ้าน/ลิงก์แชร์ = ดูอย่างเดียว
//                       mode public = หน้าแชร์: ปุ่มอนุมัติ (แท็บประวัติ) เฉพาะผู้ล็อกอินที่ผ่านด่าน (สิทธิ์ + สาขา + ไม่ใช่ผู้นับ) — เซิร์ฟเวอร์ตรวจซ้ำทุกครั้ง
// =====================================================================
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ArrowLeft, Sparkles, Share2, Copy, CheckCircle2, XCircle, RefreshCw, Paperclip, MessageSquareWarning, ChevronDown, ChevronRight, ScanLine, Package, Search, LogIn, Store, ExternalLink, FileDown, Barcode, History, LayoutGrid, Camera, WifiOff } from "lucide-react";
import { Button, Modal, Field, Input, Select, Skeleton, EmptyState, Drawer } from "@/components/ui";
import { CountChip } from "@/components/pos/transfers-grid";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { copyText } from "@/components/admin/xgrid";
import { downloadExcel } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { FileBox } from "@/components/pos/count-session";
import { GlassTabs } from "./count-shared";
import type { DayRow, DaySummary, DayLine } from "@/lib/server/count-days";
import type { ApprovalGate } from "@/lib/count-approval";

type Lx = (th: string, en: string, zh: string) => string;
type Mode = "store" | "admin" | "public";
const API = (m: Mode) => (m === "admin" ? "/api/admin/count-days" : "/api/pos/count-days");
const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const bkk = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => bkk(new Date(Date.parse(`${iso}T12:00:00+07:00`) + n * 86400_000));
const dayLabel = (d: string) => new Date(`${d}T12:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
const wday = (d: string, L: Lx) => { const i = new Date(`${d}T12:00:00+07:00`).getDay(); return L(["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."][i], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i], ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][i]); };
const hm = (t: string | null) => (t ? new Date(t).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) : "");
export const REASON_LIST = (L: Lx): [string, string][] => [["damaged", L("ชำรุด", "Damaged", "损坏")], ["lost", L("หาย", "Missing", "丢失")], ["in_transfer", L("อยู่ระหว่างโอน", "In transfer", "调拨中")], ["display", L("ยืมโชว์", "On display/loan", "借展")],
  ["return_pending", L("ลูกค้าคืนรอตรวจ", "Return awaiting check", "退货待检")], ["record_error", L("บันทึกผิด", "Recording error", "记录错误")], ["other", L("อื่น ๆ", "Other", "其他")]];
const REASON = (L: Lx): Record<string, string> => Object.fromEntries(REASON_LIST(L));
const STATUS = (L: Lx): Record<DayRow["status"], { label: string; cls: string }> => ({
  missed: { label: L("พลาด", "Missed", "漏盘"), cls: "bg-danger/12 text-danger" }, counting: { label: L("กำลังนับ", "Counting", "盘点中"), cls: "bg-info/12 text-ink" },
  review: { label: L("รออนุมัติ", "To approve", "待审批"), cls: "bg-brand/12 text-brand" }, approved: { label: L("อนุมัติแล้ว", "Approved", "已批准"), cls: "bg-ok/12 text-ok" },
  planned: { label: L("ยังไม่ถึง", "Planned", "计划中"), cls: "bg-surface2 text-muted" }, cancelled: { label: L("ยกเลิก", "Cancelled", "已取消"), cls: "bg-surface2 text-muted" },
});
const SSTAT = (L: Lx): Record<string, [string, string]> => ({ counting: [L("กำลังนับ", "Counting", "盘点中"), "bg-info/12 text-ink"], recount: [L("นับซ้ำ", "Recount", "复盘"), "bg-warn/15 text-warn"], review: [L("รออนุมัติ", "To approve", "待审批"), "bg-brand/12 text-brand"],
  approved: [L("อนุมัติแล้ว", "Approved", "已批准"), "bg-ok/12 text-ok"], cancelled: [L("ยกเลิก", "Cancelled", "已取消"), "bg-surface2 text-muted"] });

// ═════ ตารางรายวัน (แถวละวัน) ═════
/** leading = ส่วนหน้าแถวเครื่องมือ (แท็บ รายวัน/ปฏิทิน) — ทุกอย่างอยู่แถวเดียว ประหยัดพื้นที่ */
export function CountDaysTable({ mode, branchId, branches, leading }: { mode: "store" | "admin"; branchId: string | null; branches?: { id: string; name: string }[]; leading?: React.ReactNode }) {
  const L = useL();
  const router = useRouter();
  const today = bkk(new Date());
  const [range, setRange] = useState(30);
  const [branch, setBranch] = useState(branchId ?? branches?.[0]?.id ?? "");
  const [st, setSt] = useState<"" | DayRow["status"] | "diff">("");
  const [kind, setKind] = useState<"" | "qty" | "sn">("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<DayRow[] | null>(null);
  const [cost, setCost] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { if (branchId) setBranch(branchId); }, [branchId]);
  useEffect(() => { if (!branch && branches?.length) setBranch(branches[0].id); }, [branches, branch]);
  const load = useCallback(async () => {
    if (!branch) return;
    setRows(null);
    try {
      const r = await fetch(`${API(mode)}?branch_id=${branch}&from=${addDays(today, -(range - 1))}&to=${addDays(today, 7)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      setRows(j.rows); setCost(!!j.can?.cost); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setRows([]); }
  }, [branch, range, mode, today]);
  useEffect(() => { void load(); }, [load]);
  const S = STATUS(L);
  const needle = q.trim().toLowerCase();
  const dayUrl = (d: string, sc?: string) => `${mode === "admin" ? `/admin/work/count/day/${branch}/${d}` : `/pos/count/day/${d}`}${sc ? `?sc=${encodeURIComponent(sc)}` : ""}`;
  const hit = (r: DayRow) => !needle || r.items.some((i) => `${i.count_no} ${i.plan_name} ${i.opened_by}`.toLowerCase().includes(needle)) || r.day.includes(needle);
  const shown = (rows ?? []).filter((r) => hit(r) && (!st || (st === "diff" ? r.var_lines > 0 : r.status === st)) && (!kind || r.kinds.includes(kind) || r.items.some((i) => i.kind === kind)));
  /** Enter ในช่องค้นหา = ไปหน้าวันของรอบที่ตรงเลข SC ทันที */
  function jump() {
    if (!needle) return;
    for (const r of rows ?? []) { const i = r.items.find((x) => x.count_no.toLowerCase().includes(needle)); if (i) { router.push(dayUrl(r.day, i.count_no)); return; } }
  }
  const xlsCols = [
    { key: "day", label: L("วันที่", "Date", "日期") }, { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: DayRow) => S[r.status].label },
    { key: "planned", label: L("รอบตามตาราง", "Scheduled", "排程") }, { key: "sessions", label: L("รอบนับ", "Counts", "盘点"), map: (r: DayRow) => String(r.items.length) },
    { key: "counted", label: L("นับแล้ว", "Counted", "已盘") }, { key: "lines", label: L("ทั้งหมด", "Items", "全部") }, { key: "sn_found", label: L("SN เจอ", "SN found", "SN 找到") }, { key: "sn_expected", label: L("SN ควรมี", "SN expected", "SN 应有") },
    { key: "var_lines", label: L("ต่าง (รายการ)", "Diff lines", "差异项") }, { key: "var_minus", label: L("ขาด", "Short", "短") }, { key: "var_plus", label: L("เกิน", "Over", "多") },
    ...(cost ? [{ key: "var_value", label: L("มูลค่าผลต่าง", "Variance ฿", "差异金额") }] : []),
    { key: "counters", label: L("ผู้นับ", "Counters", "盘点人"), map: (r: DayRow) => r.counters.map((x) => x.name).join(", ") }, { key: "approvers", label: L("ผู้อนุมัติ", "Approvers", "审批人"), map: (r: DayRow) => r.approvers.map((x) => x.name).join(", ") },
    { key: "sc", label: L("เลขรอบนับ", "Count nos.", "单号"), map: (r: DayRow) => r.items.map((i) => i.count_no).join(" ") },
  ];
  const xls = () => downloadExcel(`stock-count-days-${today}.xls`, xlsCols as never, shown, L("ผลนับสต๊อกรายวัน", "Daily stock counts", "每日盘点"));
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const sel = "!h-9 !py-0 !pl-2.5 !pr-7 text-[12px] sm:text-[12.5px] min-w-0 flex-1 sm:flex-none sm:w-auto";
  const cell = "px-2.5 py-2 text-[12px] whitespace-nowrap";
  return (
    <div data-guide="count-days-table" className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {leading}
        <div className="relative flex-1 min-w-[150px] sm:flex-none sm:w-56"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") jump(); }} placeholder={L("เลข SC แล้ว Enter = เปิดวันนั้น", "SC no. + Enter = open its day", "输入单号回车")} className="pl-8 !h-9 text-[12.5px]" aria-label={L("ค้นหาเลข SC", "Search SC no.", "搜索单号")} /></div>
        <div className="flex items-center gap-1.5 w-full sm:w-auto sm:flex-1 min-w-0">
          {branches && branches.length > 1 ? <Select value={branch} onChange={(e) => setBranch(e.target.value)} className={sel} aria-label={L("สาขา", "Branch", "门店")}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select> : null}
          <Select value={String(range)} onChange={(e) => setRange(Number(e.target.value))} className={sel} aria-label={L("ช่วงวัน", "Range", "范围")}>{[7, 30, 60, 90].map((n) => <option key={n} value={n}>{L(`${n} วัน`, `${n} days`, `${n} 天`)}</option>)}</Select>
          <Select value={st} onChange={(e) => setSt(e.target.value as typeof st)} className={sel} aria-label={L("สถานะ", "Status", "状态")}>
            <option value="">{L("สถานะ", "Status", "状态")}</option><option value="review">{S.review.label}</option><option value="approved">{S.approved.label}</option><option value="counting">{S.counting.label}</option><option value="missed">{S.missed.label}</option><option value="cancelled">{S.cancelled.label}</option><option value="diff">{L("มีผลต่าง", "Has variance", "有差异")}</option>
          </Select>
          <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={sel} aria-label={L("แบบนับ", "Kind", "方式")}><option value="">{L("แบบนับ", "Kind", "方式")}</option><option value="qty">{L("กล่อง", "Box", "按箱")}</option><option value="sn">SN</option></Select>
          <span className="ml-auto flex items-center gap-1.5 shrink-0">
            <OpenInSheetButton from={xls} disabled={!shown.length} size="sm" iconOnly />
            <button type="button" onClick={xls} disabled={!shown.length} title={L("ดาวน์โหลด Excel", "Download Excel", "下载 Excel")} aria-label={L("ดาวน์โหลด Excel", "Download Excel", "下载 Excel")} className="h-9 w-9 grid place-items-center rounded-xl border border-line hover:bg-surface2 disabled:opacity-50"><FileDown size={15} /></button>
          </span>
        </div>
      </div>
      {err ? <p role="alert" className="text-[12.5px] text-danger bg-danger/5 rounded-xl p-3">{err}</p> : null}
      {rows === null ? <Skeleton className="h-64" /> : !shown.length ? <EmptyState icon={<CalendarDays size={26} />} title={needle ? L("ไม่พบรอบนับที่ค้นหา", "No count matches", "无匹配") : L("ยังไม่มีการนับในช่วงนี้", "No counts in this range", "此期间无盘点")} body={L("แต่ละวันที่มีรอบนับ (ตามตารางหรือเปิดเอง) จะขึ้นเป็น 1 แถว กดแถวเพื่อดูสรุปและตารางนับของวันนั้น", "Each day with counts is one row; tap it for the day's summary and grid", "每天一行，点开查看当日汇总")} /> : (
        <>
          <div className="sm:hidden space-y-2">
            {shown.map((r) => (
              <button key={r.day} type="button" onClick={() => router.push(dayUrl(r.day))} className={`card p-3 w-full text-left ${r.day === today ? "!border-brand" : ""}`}>
                <span className="flex items-center gap-1.5"><b className={`tnum text-[14px] ${r.day === today ? "text-brand" : ""}`}>{dayLabel(r.day)}</b><span className="text-[12px] text-muted">{wday(r.day, L)}</span>{r.day === today ? <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-brand text-brandInk">{L("วันนี้", "Today", "今天")}</span> : null}<span className={`ml-auto text-[11px] px-2 py-0.5 rounded-full font-medium ${S[r.status].cls}`}>{S[r.status].label}</span><ChevronRight size={15} className="text-muted" /></span>
                <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-muted tnum">
                  <span>{L("รอบ", "Rounds", "轮次")} {r.items.filter((i) => i.status !== "cancelled").length}/{r.planned}</span>
                  {r.lines ? <span>{L("นับ", "Counted", "已盘")} {r.counted}/{r.lines}</span> : null}
                  {r.sn_expected ? <span>SN {r.sn_found}/{r.sn_expected}</span> : null}
                  <span className={r.var_lines ? "text-warn font-medium" : ""}>{L("ต่าง", "Diff", "差异")} {r.var_lines} (−{r.var_minus}/+{r.var_plus})</span>
                </span>
              </button>
            ))}
          </div>
          <div className="hidden sm:block rounded-2xl border border-line overflow-x-auto">
            <table className="w-full min-w-[820px] xl:min-w-[1080px] text-left">
              <thead className="bg-ink text-surface text-[11.5px]">
                <tr>
                  <th className={cell}>{L("วันที่", "Date", "日期")}</th><th className={cell}>{L("รอบ ตาราง/นับ/อนุมัติ", "Rounds plan/counts/done", "轮次")}</th><th className={`${cell} hidden xl:table-cell`}>{L("แบบนับ", "Kind", "方式")}</th>
                  <th className={`${cell} text-right`}>{L("นับแล้ว/ทั้งหมด", "Counted/items", "已盘/全部")}</th><th className={`${cell} text-right`}>{L("SN เจอ/ควรมี", "SN found/exp.", "SN")}</th>
                  <th className={`${cell} text-right`}>{L("ต่าง (รายการ)", "Diff lines", "差异项")}</th><th className={`${cell} text-right`}>{L("ขาด / เกิน", "Short / over", "短/多")}</th>
                  {cost ? <th className={`${cell} text-right`}>{L("มูลค่า (บาท)", "Value ฿", "金额")}</th> : null}
                  <th className={cell}>{L("สถานะ", "Status", "状态")}</th><th className={`${cell} hidden xl:table-cell`}>{L("ผู้นับ", "Counted by", "盘点人")}</th><th className={`${cell} hidden xl:table-cell`}>{L("ผู้อนุมัติ", "Approver", "审批人")}</th><th className={`${cell} text-center hidden xl:table-cell`}>{L("ไฟล์/เหตุผล", "Files/reasons", "附件/原因")}</th><th className={cell} />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr key={r.day} data-guide="pos-count-row" onClick={() => router.push(dayUrl(r.day))} className={`cursor-pointer hover:bg-surface2/60 ${r.day === today ? "bg-brand/[0.06]" : r.status === "missed" ? "bg-danger/[0.04]" : ""}`}>
                    <td className={cell}><span className={`tnum ${r.day === today ? "font-semibold text-brand" : "font-medium"}`}>{dayLabel(r.day)}</span> <span className="text-muted">{wday(r.day, L)}</span>{r.day === today ? <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-brand text-brandInk">{L("วันนี้", "Today", "今天")}</span> : null}</td>
                    <td className={`${cell} tnum`}>{r.planned} / {r.items.filter((i) => i.status !== "cancelled").length} / <b className="text-ok">{r.approved}</b>{r.missed ? <span className="ml-1 text-danger text-[10.5px]">{L(`พลาด ${r.missed}`, `${r.missed} missed`, `漏 ${r.missed}`)}</span> : null}</td>
                    <td className={`${cell} hidden xl:table-cell`}><span className="flex gap-1">{[...new Set(r.items.map((i) => i.kind))].map((k) => <span key={k} className={`text-[10.5px] px-1.5 py-0.5 rounded-md ${k === "qty" ? "bg-teal-500/12 text-teal-700 dark:text-teal-300" : "bg-info/12"}`}>{k === "qty" ? L("กล่อง", "Box", "按箱") : "SN"}</span>)}</span></td>
                    <td className={`${cell} text-right tnum`}>{r.lines ? <>{r.counted}/{r.lines} <span className="text-muted text-[10.5px]">{pct(r.counted, r.lines)}%</span></> : "—"}</td>
                    <td className={`${cell} text-right tnum ${r.sn_expected && r.sn_found < r.sn_expected ? "text-warn" : ""}`}>{r.sn_expected ? `${r.sn_found}/${r.sn_expected}` : "—"}</td>
                    <td className={`${cell} text-right tnum ${r.var_lines ? "text-warn font-semibold" : "text-muted"}`}>{r.var_lines}</td>
                    <td className={`${cell} text-right tnum`}><span className={r.var_minus ? "text-danger" : "text-muted"}>−{r.var_minus}</span> / <span className={r.var_plus ? "text-ok" : "text-muted"}>+{r.var_plus}</span></td>
                    {cost ? <td className={`${cell} text-right tnum ${(r.var_value ?? 0) < 0 ? "text-danger" : ""}`}>{r.var_value ? baht(r.var_value) : "—"}</td> : null}
                    <td className={cell}><span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${S[r.status].cls}`}>{S[r.status].label}</span>{r.sessions && !r.counting ? <span className={`ml-1 text-[10.5px] ${r.var_lines ? "text-warn" : "text-ok"}`}>{r.var_lines ? L("มีผลต่าง", "has diff", "有差异") : L("ครบ", "match", "一致")}</span> : null}</td>
                    <td className={`${cell} hidden xl:table-cell`}><span className="flex gap-1">{r.counters.slice(0, 3).map((x) => <span key={x.id} className="text-[10.5px] px-1.5 py-0.5 rounded-full bg-lavender/50 text-ink">@{x.name}</span>)}{r.counters.length > 3 ? <span className="text-[10.5px] text-muted">+{r.counters.length - 3}</span> : null}</span></td>
                    <td className={`${cell} max-w-[140px] truncate hidden xl:table-cell`}>{r.approvers.map((x) => x.name).join(", ") || <span className="text-muted/60">—</span>}</td>
                    <td className={`${cell} text-center text-muted text-[11px] hidden xl:table-cell`}><Paperclip size={11} className="inline" /> {r.files} · <MessageSquareWarning size={11} className="inline" /> {r.reasons}</td>
                    <td className={cell} onClick={(e) => e.stopPropagation()}><Button size="sm" variant={r.status === "review" || r.day === today ? "primary" : "soft"} onClick={() => router.push(dayUrl(r.day))}>{L("สรุปทั้งวัน", "Day summary", "当日汇总")}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ═════ หน้าวัน ═════
type Edit = { qty?: string; sns?: string[]; reason?: { code: string; text: string } | null };
type FileRowLite = { id: string; product_id: string | null; sku: string | null; product_name: string | null; note: string | null; mime: string | null; file_name: string | null; size_bytes: number | null; taken_by: string | null; taken_by_name: string | null; taken_by_photo: string | null; taken_at: string; url: string | null; can_delete: boolean };

export function CountDaySummary({ mode, branchId, date, initial, gates, onReload, back, highlight }: {
  mode: Mode; branchId: string; date: string; initial?: DaySummary; gates?: Record<string, ApprovalGate>; onReload?: () => Promise<void> | void; back?: () => void; highlight?: string | null;
}) {
  const L = useL();
  const toast = useToast();
  const [d, setD] = useState<DaySummary | null>(initial ?? null);
  const [can, setCan] = useState<{ cost: boolean; approve: boolean; ai: boolean; share: boolean }>({ cost: false, approve: false, ai: false, share: false });
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"grid" | "history">("grid");
  const [sideOpen, setSideOpen] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [reopen, setReopen] = useState<{ sid: string; reason: string; busy?: boolean } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [share, setShare] = useState<{ url?: string; busy: boolean; label: string; days: number } | null>(null);
  const [act, setAct] = useState<{ sid: string; kind: "approve" | "recount" | "reject" } | null>(null);
  const [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (mode === "public") { await onReload?.(); return; }
    try {
      const r = await fetch(`${API(mode)}?branch_id=${branchId}&date=${date}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      setD(j.day); setCan(j.can); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [mode, branchId, date, onReload]);
  useEffect(() => { if (mode !== "public") void load(); }, [load, mode]);
  useEffect(() => { if (initial) setD(initial); }, [initial]);
  if (err && !d) return <div className="p-4 sm:p-6"><p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{err}</p></div>;
  if (!d) return <div className="p-4 sm:p-6 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;
  const k = d.kpi;
  const snBad = (l: DayLine) => !!l.sn && (l.sn.missing.length > 0 || l.sn.extra.length > 0);
  const missingSn = d.lines.reduce((a, l) => a + (l.sn?.missing.length ?? 0), 0), extraSn = d.lines.reduce((a, l) => a + (l.sn?.extra.length ?? 0), 0);
  const noReason = d.lines.filter((l) => !l.hidden && ((l.diff ?? 0) !== 0 || snBad(l)) && !l.reason).length;
  const top = [...d.lines].filter((l) => (l.diff ?? 0) !== 0).sort((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0)).slice(0, 5);
  const submitted = d.sessions.some((s) => ["review", "recount", "approved"].includes(s.status));
  async function runAi() {
    setAiBusy(true);
    try {
      const r = await fetch(API(mode === "public" ? "admin" : mode), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "ai", branch_id: branchId, date }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
      toast.push({ tone: "ok", title: L(`วิเคราะห์แล้ว ${j.analyzed} รอบ`, `Analyzed ${j.analyzed} count(s)`, `已分析 ${j.analyzed} 轮`) });
      await load();
    } catch (e) { toast.push({ tone: "danger", title: L("วิเคราะห์ไม่สำเร็จ", "Analysis failed", "分析失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setAiBusy(false); }
  }
  async function makeShare() {
    if (!share) return;
    setShare({ ...share, busy: true });
    try {
      const r = await fetch(API(mode === "store" ? "store" : "admin"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "share", branch_id: branchId, date, label: share.label, days: share.days }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
      setShare({ ...share, busy: false, url: `${window.location.origin}${j.url}` });
    } catch (e) { setShare({ ...share, busy: false }); toast.push({ tone: "danger", title: L("สร้างลิงก์ไม่สำเร็จ", "Couldn't create link", "创建失败"), body: e instanceof Error ? e.message : String(e) }); }
  }
  async function decide() {
    if (!act) return;
    setBusy(true);
    try {
      const pids = act.kind === "recount" ? d!.lines.filter((l) => l.session_id === act.sid && ((l.diff ?? 0) !== 0 || snBad(l))).map((l) => l.product_id) : undefined;
      const r = await fetch("/api/admin/count-review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: act.kind, id: act.sid, note, product_ids: pids }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
      toast.push({ tone: "ok", title: act.kind === "approve" ? L("อนุมัติแล้ว — แจ้งผู้นับแล้ว", "Approved — counters notified", "已批准") : act.kind === "recount" ? L("ส่งกลับให้นับซ้ำแล้ว", "Sent back for recount", "已退回") : L("ไม่อนุมัติแล้ว", "Rejected", "已驳回") });
      setAct(null); setNote(""); await load();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  const SS = SSTAT(L);
  const reviewN = d.sessions.filter((s) => s.status === "review").length;
  const tile = (label: string, value: React.ReactNode, cls = "bg-surface2/70", sub?: React.ReactNode) => <div className={`rounded-xl p-2.5 ${cls}`}><p className="text-[10.5px] text-muted">{label}</p><p className="text-lg font-semibold tnum leading-tight">{value}</p>{sub}</div>;
  return (
    <div className="p-4 sm:p-6 space-y-4 w-full">
      <div className="flex items-start gap-3 flex-wrap">
        {back ? <button type="button" onClick={back} className="h-10 w-10 grid place-items-center rounded-xl border border-line hover:bg-surface2" aria-label={L("กลับ", "Back", "返回")}><ArrowLeft size={17} /></button> : null}
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-muted flex items-center gap-1.5"><Store size={13} />{d.branch.name}</p>
          <h1 className="text-lg sm:text-xl font-semibold">{wday(date, L)} {new Date(`${date}T12:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" })}</h1>
          <p className="text-[12px] text-muted">{L(`${d.sessions.length} รอบนับ · รอบตามตาราง ${k.planned}`, `${d.sessions.length} count(s) · ${k.planned} scheduled`, `${d.sessions.length} 轮 · 排程 ${k.planned}`)}{k.missed ? <span className="text-danger"> · {L(`พลาด ${k.missed}`, `${k.missed} missed`, `漏 ${k.missed}`)}</span> : null}{reviewN ? <span className="text-brand"> · {L(`รออนุมัติ ${reviewN}`, `${reviewN} to approve`, `待审批 ${reviewN}`)}</span> : null}</p>
        </div>
        {mode !== "public" && can.share ? <Button data-guide="count-day-share" variant="soft" onClick={() => setShare({ busy: false, label: "", days: 7 })}><Share2 size={15} /> <span className="hidden sm:inline">{L("แชร์เพื่ออนุมัติ", "Share for approval", "分享审批")}</span></Button> : null}
        {mode !== "public" ? <Button variant="ghost" onClick={() => void load()} aria-label={L("โหลดใหม่", "Reload", "刷新")}><RefreshCw size={15} /></Button> : null}
      </div>

      {/* มือถือ: ซ่อน/แสดงสรุป+AI */}
      <button type="button" onClick={() => setSideOpen((v) => !v)} className="md:hidden w-full h-10 rounded-xl border border-line text-[13px] inline-flex items-center justify-center gap-1.5" aria-expanded={sideOpen}><Sparkles size={14} className="text-brand" />{sideOpen ? L("ซ่อนสรุปผล / AI", "Hide summary / AI", "隐藏汇总/AI") : L(`แสดงสรุปผล / AI · ต่าง ${k.var_lines}`, `Show summary / AI · ${k.var_lines} differ`, `显示汇总/AI · 差异 ${k.var_lines}`)}<ChevronDown size={14} className={sideOpen ? "rotate-180" : ""} /></button>
      <div className="grid xl:grid-cols-[340px_minmax(0,1fr)] gap-4 items-start">
      {/* ซ้าย (แถบแคบ บน-ล่าง): สรุปผล · AI วิเคราะห์สาเหตุ — แท็บเล็ต = 2 การ์ดเล็กเหนือตาราง · มือถือ = ซ่อนได้ */}
      <aside data-guide="count-day-ai" className={`${sideOpen ? "grid" : "hidden"} md:grid md:grid-cols-2 xl:grid-cols-1 gap-3 xl:sticky xl:top-3 min-w-0`}>
        <div className="card p-4 space-y-3 min-w-0">
          <p className="text-sm font-semibold flex items-center gap-1.5"><LayoutGrid size={15} />{L("สรุปผลนับ", "Count summary", "盘点汇总")}</p>
          <div className="grid grid-cols-3 gap-2">
            {tile(L("นับแล้ว", "Counted", "已盘"), <>{k.counted}<span className="text-muted text-[12px]">/{k.lines}</span></>)}
            {tile(L("ตรง", "Match", "一致"), <span className="text-ok">{Math.max(0, k.counted - k.var_lines)}</span>, "bg-ok/10")}
            {tile(L("ต่าง", "Differ", "差异"), <span className="text-warn">{k.var_lines}</span>, "bg-warn/10")}
            {tile(L("ขาด / เกิน (ชิ้น)", "Short / over", "短/多"), <span className="text-[15px]"><span className="text-danger">−{k.minus}</span> / <span className="text-ok">+{k.plus}</span></span>)}
            {tile(L("SN เจอ/ควรมี", "SN found/exp.", "SN"), <span className="text-[15px]">{k.sn_expected ? `${k.sn_found}/${k.sn_expected}` : "—"}</span>, "bg-surface2/70", missingSn || extraSn ? <p className="text-[10px] text-warn">{L(`หาย ${missingSn} · นอกรายการ ${extraSn}`, `${missingSn} missing · ${extraSn} off-list`, `缺 ${missingSn} · 外 ${extraSn}`)}</p> : null)}
            {tile(L("ยังไม่มีเหตุผล", "No reason yet", "未填原因"), <span className={noReason ? "text-danger" : ""}>{noReason}</span>, noReason ? "bg-danger/10" : "bg-surface2/70")}
          </div>
          {k.value != null ? <p className="text-[12px] text-muted">{L("มูลค่าผลต่างสุทธิ", "Net variance value", "净差异金额")}: <b className={k.value < 0 ? "text-danger" : ""}>฿{baht(k.value)}</b></p> : null}
          {top.length ? (
            <div><p className="text-[12px] font-medium mb-1">{L("ต่างมากสุด", "Largest variances", "最大差异")}</p>
              <ul className="text-[12px] divide-y divide-line rounded-xl border border-line">{top.map((l) => <li key={`${l.session_id}:${l.product_id}`}><button type="button" onClick={() => { setTab("grid"); setFocusKey(`${l.session_id}:${l.product_id}`); }} className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left hover:bg-surface2/60" title={L("ไปที่แถวในตาราง", "Go to row", "定位到行")}><span className="font-mono text-[11px] text-muted w-[96px] truncate">{l.sku}</span><span className="flex-1 truncate">{l.name}</span>{l.reason ? <MessageSquareWarning size={12} className="text-info shrink-0" /> : null}<b className={`tnum ${(l.diff ?? 0) < 0 ? "text-danger" : "text-ok"}`}>{(l.diff ?? 0) > 0 ? "+" : ""}{l.diff}</b></button></li>)}</ul></div>
          ) : <p className="text-[12px] text-ok flex items-center gap-1"><CheckCircle2 size={13} />{L("ยังไม่มีรายการที่ต่าง", "No variances", "暂无差异")}</p>}
        </div>
        <div className="rounded-2xl border border-brand/25 bg-brand/[0.04] p-4 space-y-2 min-w-0 break-words [overflow-wrap:anywhere]">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold flex items-center gap-1.5 flex-1"><Sparkles size={15} className="text-brand" />{L("AI วิเคราะห์สาเหตุ", "AI cause analysis", "AI 原因分析")}</p>
            {mode !== "public" && can.ai && submitted ? <Button size="sm" variant={d.ai.length ? "soft" : "primary"} loading={aiBusy} onClick={() => void runAi()}><Sparkles size={13} /> {d.ai.length ? L("วิเคราะห์ใหม่", "Re-analyze", "重新分析") : L("วิเคราะห์ด้วย AI", "Analyze with AI", "AI 分析")}</Button> : null}
          </div>
          {d.ai.length ? d.ai.map((a) => (
            <div key={a.session_id} className="rounded-xl bg-surface/80 border border-line p-3 space-y-1.5">
              <p className="text-[11px] text-muted font-mono">{a.count_no}{a.stale ? <span className="ml-1 text-warn font-sans">{L("· ข้อมูลเปลี่ยนหลังวิเคราะห์", "· changed since analysis", "· 分析后有变化")}</span> : null}</p>
              <p className="text-[13px]">{L(a.summary[0], a.summary[1], a.summary[2])}</p>
              <details className="group" open={d.ai.length === 1}><summary className="text-[11.5px] text-brand cursor-pointer list-none">{L("ดูสาเหตุและสิ่งที่ควรทำ", "Causes & actions", "原因与建议")} ▾</summary>
              {a.top.length ? <div className="text-[12px] mt-1"><p className="font-medium">{L("สาเหตุที่เป็นไปได้", "Likely causes", "可能原因")}</p><ul className="space-y-0.5">{a.top.map((p, i) => <li key={i}><span className="font-mono">{p.sku}</span> {p.diff > 0 ? `+${p.diff}` : p.diff} — {L(p.cause[0], p.cause[1], p.cause[2])} <span className="text-muted">({Math.round(p.likelihood * 100)}%)</span></li>)}</ul></div> : null}
              {a.next_steps.length ? <div className="text-[12px]"><p className="font-medium">{L("ควรทำต่อ", "Recommended actions", "建议行动")}</p><ol className="list-decimal pl-5 space-y-0.5">{a.next_steps.map((s, i) => <li key={i}>{L(s[0], s[1], s[2])}</li>)}</ol></div> : null}
              </details>
            </div>
          )) : <p className="text-[12.5px] text-muted leading-relaxed">{submitted ? L("ยังไม่ได้วิเคราะห์ — AI ดูการขาย/รับ/โอน/คืนในสมุดสต๊อกช่วงที่นับ แล้วบอกสาเหตุที่เป็นไปได้และสิ่งที่ควรทำ (ไม่ส่งข้อมูลส่วนบุคคล)", "Not analyzed yet — the AI checks ledger sales/receipts/transfers/returns around the count, then suggests causes and actions (no personal data)", "尚未分析") : L("AI วิเคราะห์ได้หลังส่งตรวจ", "AI analysis is available after submission", "提交后可分析")}</p>}
        </div>
      </aside>
      <div className="min-w-0 space-y-3">
      <GlassTabs size="sm" value={tab} onChange={setTab} items={[
        { key: "grid", icon: <LayoutGrid size={14} />, label: L("สรุป / นับ", "Summary / count", "汇总/盘点") },
        { key: "history", icon: <History size={14} />, label: L("ประวัติ", "History", "历史"), badge: d.sessions.length || null, "data-guide": "count-day-history" },
      ]} />

      {tab === "grid" ? <DayGrid L={L} d={d} mode={mode} highlight={highlight ?? null} reload={load} focusKey={focusKey} canReopen={mode !== "public" && can.approve} onReopen={(sid) => { setReopen({ sid, reason: "" }); }} /> : (
        <div data-guide="count-day-history-list" className="rounded-2xl border border-line overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[12.5px]">
            <thead className="bg-surface2 text-[11.5px] text-muted"><tr>
              <th className="px-3 py-2">{L("เวลา", "Time", "时间")}</th><th className="px-3 py-2">{L("เลขรอบนับ", "Count no.", "单号")}</th><th className="px-3 py-2">{L("รอบ", "Round", "轮次")}</th><th className="px-3 py-2">{L("แบบนับ", "Kind", "方式")}</th>
              <th className="px-3 py-2">{L("ผู้นับ", "Counted by", "盘点人")}</th><th className="px-3 py-2">{L("สถานะ", "Status", "状态")}</th><th className="px-3 py-2" />
            </tr></thead>
            <tbody className="divide-y divide-line">
              {d.sessions.map((s) => {
                const g = gates?.[s.id], hl = highlight && s.count_no === highlight;
                return (
                  <tr key={s.id} className={hl ? "bg-brand/[0.08]" : ""}>
                    <td className="px-3 py-2 tnum">{hm(s.created_at)}</td>
                    <td className="px-3 py-2 font-mono">{s.count_no}</td>
                    <td className="px-3 py-2">{s.plan_name || <span className="text-muted">{L("เปิดเอง", "Ad-hoc", "自行开盘")}</span>}</td>
                    <td className="px-3 py-2">{s.kind === "qty" ? L("กล่อง", "Box", "按箱") : "SN"}{s.blind ? " · Blind" : ""}</td>
                    <td className="px-3 py-2 max-w-[220px] truncate">{s.counters.join(", ") || "—"}{s.approved_by_name ? <span className="block text-[11px] text-muted">{L("อนุมัติโดย", "Approved by", "审批")} {s.approved_by_name}</span> : null}</td>
                    <td className="px-3 py-2"><span className={`text-[11px] px-2 py-0.5 rounded-full ${SS[s.status]?.[1] ?? ""}`}>{SS[s.status]?.[0] ?? s.status}</span></td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {mode === "admin" ? <a href={`/admin/work/count/${s.id}`} className="h-8 px-3 rounded-lg bg-brand text-brandInk text-[12px] font-medium inline-flex items-center gap-1"><ExternalLink size={13} />{s.status === "review" ? L("ตรวจ/อนุมัติ", "Review", "审核") : L("ดู", "View", "查看")}</a> : null}
                      {mode === "store" ? <a href={`/pos/count/${s.id}`} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:bg-surface2"><ExternalLink size={13} />{["counting", "recount"].includes(s.status) ? L("นับต่อ", "Continue", "继续") : L("เปิด", "Open", "打开")}</a> : null}
                      {mode === "public" && s.status === "review" ? (g?.ok ? (
                        <span data-guide="count-share-approve" className="inline-flex gap-1.5">
                          <Button size="sm" variant="ok" onClick={() => { setAct({ sid: s.id, kind: "approve" }); setNote(""); }}><CheckCircle2 size={14} /> {L("อนุมัติ", "Approve", "批准")}</Button>
                          <Button size="sm" variant="soft" onClick={() => { setAct({ sid: s.id, kind: "recount" }); setNote(""); }} title={L("ให้นับซ้ำ", "Recount", "复盘")}><RefreshCw size={13} /></Button>
                          <Button size="sm" variant="ghost" onClick={() => { setAct({ sid: s.id, kind: "reject" }); setNote(""); }} title={L("ไม่อนุมัติ", "Reject", "驳回")}><XCircle size={13} /></Button>
                        </span>
                      ) : g && !g.ok ? (g.code === "sign_in" ? <a href={`/sso/login?next=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname : "/")}`} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:bg-surface2"><LogIn size={13} />{L("เข้าสู่ระบบเพื่ออนุมัติ", "Sign in to approve", "登录以审批")}</a>
                        : <span className="text-[11px] text-muted">{L(g.message[0], g.message[1], g.message[2])}</span>) : null) : null}
                    </td>
                  </tr>
                );
              })}
              {!d.sessions.length ? <tr><td colSpan={7} className="px-3 py-6 text-center text-muted">{L("ยังไม่มีรอบนับวันนี้", "No counts on this day", "当天无盘点")}</td></tr> : null}
            </tbody>
          </table>
        </div>
      )}
      {mode === "public" && d.sessions.some((s) => gates?.[s.id]?.ok) && tab === "grid" ? <button type="button" onClick={() => setTab("history")} className="text-[12.5px] text-brand underline">{L("ไปที่ปุ่มอนุมัติ (แท็บ “ประวัติ”)", "Go to approval buttons (“History” tab)", "前往审批（历史标签）")}</button> : null}
      </div>
      </div>

      <Modal open={!!reopen} onClose={() => setReopen(null)} size="sm" title={L("เปิดให้แก้ไขผลนับที่อนุมัติแล้ว", "Reopen an approved count", "重开已批准的盘点")}
        footer={<><Button variant="ghost" onClick={() => setReopen(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={reopen?.busy} disabled={(reopen?.reason.trim().length ?? 0) < 3} onClick={async () => {
          if (!reopen) return; setReopen({ ...reopen, busy: true });
          try {
            const r = await fetch("/api/admin/count-review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "reopen", id: reopen.sid, note: reopen.reason }) });
            const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
            toast.push({ tone: "ok", title: L(`สร้างรอบแก้ไข ${j.count_no ?? ""} แล้ว`, `Correction count ${j.count_no ?? ""} created`, `已创建更正盘点`), body: L("นับใหม่ในรอบแก้ไข — อนุมัติแล้วระบบปรับเฉพาะส่วนต่างจากยอดปัจจุบัน", "Count again in the correction — approval posts only the difference from current stock", "更正盘点批准后仅调整差额") });
            setReopen(null); await load();
          } catch (e) { setReopen({ ...reopen, busy: false }); toast.push({ tone: "danger", title: L("เปิดให้แก้ไขไม่สำเร็จ", "Couldn't reopen", "重开失败"), body: e instanceof Error ? e.message : String(e) }); }
        }}>{L("เปิดให้แก้ไข", "Reopen", "重开")}</Button></>}>
        <p className="text-[12.5px] mb-3 leading-relaxed">{L("ผลนับที่อนุมัติแล้วอาจปรับสต๊อกไปแล้ว ระบบจึงไม่แก้ของเดิม แต่สร้าง “รอบแก้ไข” ของสินค้าชุดเดิมให้นับใหม่ — เมื่ออนุมัติรอบแก้ไข ระบบปรับเฉพาะส่วนต่างจากยอดปัจจุบัน (สาขาผูกคลังกลาง = รายงานผลต่างฉบับใหม่) · บันทึกผู้เปิดและเหตุผลไว้", "An approved count may already have adjusted stock, so it isn't edited in place — a “correction count” of the same products is created; approving it posts only the difference from current stock (central-warehouse branches get a new variance report). Who reopened and why is logged.", "已批准的盘点不直接修改，而是创建更正盘点，批准后仅调整差额")}</p>
        <Field label={L("เหตุผล (บังคับ)", "Reason (required)", "原因（必填）")}><Input autoFocus value={reopen?.reason ?? ""} onChange={(e) => reopen && setReopen({ ...reopen, reason: e.target.value })} /></Field>
      </Modal>
      <Modal open={!!share} onClose={() => setShare(null)} size="sm" title={<span className="inline-flex items-center gap-2"><Share2 size={16} />{L("แชร์สรุปวันนี้เพื่ออนุมัติ", "Share this day for approval", "分享当日汇总以审批")}</span>}
        footer={share?.url ? <Button variant="primary" onClick={() => setShare(null)}>{L("เสร็จ", "Done", "完成")}</Button> : <><Button variant="ghost" onClick={() => setShare(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={share?.busy} onClick={() => void makeShare()}>{L("สร้างลิงก์", "Create link", "创建链接")}</Button></>}>
        {share ? (share.url ? (
          <div className="space-y-2">
            <div className="flex gap-2"><Input readOnly value={share.url} className="font-mono text-[12px]" /><Button variant="soft" onClick={() => void copyText(share.url!)} aria-label={L("คัดลอก", "Copy", "复制")}><Copy size={14} /></Button></div>
            <p className="text-[11.5px] text-muted">{L("ใครมีลิงก์ดูสรุปได้ (ไม่มีต้นทุน/มูลค่า) · ปุ่มอนุมัติขึ้นเฉพาะหัวหน้าที่ล็อกอินและมีสิทธิ์อนุมัติสาขานี้ และไม่ใช่ผู้นับ", "Anyone with the link can view (no cost/value) · approve buttons appear only for signed-in supervisors of this branch who didn't count", "持链接者可查看 · 仅有权限的主管可审批")}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <Field label={L("ชื่อลิงก์ (ไม่บังคับ)", "Label (optional)", "名称")}><Input value={share.label} onChange={(e) => setShare({ ...share, label: e.target.value })} placeholder={L("เช่น ส่งหัวหน้าเขต", "e.g. for area manager", "例如 给区域经理")} /></Field>
            <Field label={L("หมดอายุใน", "Expires in", "有效期")}><Select value={String(share.days)} onChange={(e) => setShare({ ...share, days: Number(e.target.value) })}>{[1, 3, 7, 30].map((n) => <option key={n} value={n}>{L(`${n} วัน`, `${n} days`, `${n} 天`)}</option>)}</Select></Field>
          </div>
        )) : null}
      </Modal>
      <Modal open={!!act} onClose={() => setAct(null)} size="sm" title={act?.kind === "approve" ? L("ยืนยันอนุมัติผลนับ", "Approve count", "确认批准") : act?.kind === "recount" ? L("ส่งกลับให้นับซ้ำ (รายการที่ต่าง)", "Recount differing lines", "退回复盘") : L("ไม่อนุมัติ", "Reject", "驳回")}
        footer={<><Button variant="ghost" onClick={() => setAct(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant={act?.kind === "reject" ? "danger" : act?.kind === "approve" ? "ok" : "primary"} loading={busy} disabled={act?.kind !== "approve" && note.trim().length < 3} onClick={() => void decide()}>{L("ยืนยัน", "Confirm", "确认")}</Button></>}>
        <Field label={act?.kind === "approve" ? L("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注") : L("เหตุผล (บังคับ)", "Reason (required)", "原因")}><Input autoFocus value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <p className="text-[11px] text-muted mt-2">{L("ระบบบันทึกชื่อผู้อนุมัติและเวลา และแจ้งผู้นับในศูนย์งาน", "Approver and time are recorded; counters are notified", "记录审批人与时间并通知盘点人")}</p>
      </Modal>
    </div>
  );
}

// ═════ ตารางแบบ Excel ของวัน ═════
//   แก้ได้จนกว่าจะอนุมัติ (นับอยู่/นับซ้ำ/รออนุมัติ · สินค้า SN ระหว่างรออนุมัติแก้ไม่ได้) — หน้าร้านเปิดมาในโหมดแก้ไขเลยถ้ามีสิทธิ์ · เซิร์ฟเวอร์ตรวจซ้ำ
//   ✓/✕ ในคอลัมน์ "ต่าง" · เลือกแถว (Shift = ช่วง) → ตรงทั้งหมด / เติมลง / ไฮไลต์ / คัดลอก · คลิกหัวคอลัมน์ = เรียง · ซ่อนคอลัมน์ · ความหนาแน่น · Ctrl+F ค้นหา · Ctrl+D เติมจากแถวบน
type ColKey = "sku" | "exp" | "qty" | "diff" | "sn" | "reason" | "note" | "files" | "by" | "sess";
const HL = { y: "bg-warn/25", r: "bg-danger/20", g: "bg-ok/20" } as const;
function DayGrid({ L, d, mode, highlight, reload, focusKey, canReopen, onReopen }: {
  L: Lx; d: DaySummary; mode: Mode; highlight: string | null; reload: () => Promise<void>; focusKey?: string | null; canReopen?: boolean; onReopen?: (sid: string) => void;
}) {
  const toast = useToast();
  const canCount = mode === "store" && d.lines.some((l) => l.editable);
  const [editing, setEditing] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const canEditMode = canCount && editing;
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [miss, setMiss] = useState<Record<string, boolean>>({});
  const [f, setF] = useState<"all" | "todo" | "diff" | "reason" | "edited">("all");
  const [sess, setSess] = useState<string>("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [filesFor, setFilesFor] = useState<DayLine | null>(null);
  const [uploading, setUploading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [last, setLast] = useState<{ tone: "ok" | "warn" | "danger"; text: string } | null>(null);
  const [scan, setScan] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const anchor = useRef<number | null>(null);
  const [sort, setSort] = useState<{ col: ColKey | "name"; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<Set<ColKey>>(new Set());
  const [dense, setDense] = useState(true);
  const [colsOpen, setColsOpen] = useState(false);
  const HLKEY = `shdpos.countday.hl.${d.branch.id}.${d.day}`;
  const [hl, setHl] = useState<Record<string, keyof typeof HL>>(() => { try { return JSON.parse(localStorage.getItem(HLKEY) || "{}"); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem(HLKEY, JSON.stringify(hl)); } catch { /* */ } }, [hl, HLKEY]);
  const [flash, setFlash] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (highlight) { const id = d.sessions.find((x) => x.count_no === highlight)?.id; if (id) setSess(id); } }, [highlight, d.sessions]);
  useEffect(() => {
    if (!focusKey) return;
    setF("all"); setQ(""); setSess(""); setFlash(focusKey);
    const t = setTimeout(() => document.getElementById(`cg-${focusKey}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    const u = setTimeout(() => setFlash(null), 2500);
    return () => { clearTimeout(t); clearTimeout(u); };
  }, [focusKey]);
  // Ctrl/⌘+F = ค้นหาในตาราง
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);
  const RL = REASON(L);
  const key = (l: DayLine) => `${l.session_id}:${l.product_id}`;
  const editable = (l: DayLine) => canEditMode && l.editable && !(l.skipped && l.session_status !== "review");
  const snsOf = (l: DayLine) => edits[key(l)]?.sns ?? l.sns;
  const qtyOf = (l: DayLine): number | null => { const e = edits[key(l)]; if (e?.sns) return e.sns.length; if (e?.qty !== undefined) return e.qty === "" ? null : Number(e.qty); return l.editable ? (l.track_serial ? (l.sns.length || l.cur) : l.cur) : l.counted; };
  const reasonOf = (l: DayLine) => { const e = edits[key(l)]; return e && "reason" in e ? e.reason ?? null : l.reason; };
  const expOf = (l: DayLine) => (l.track_serial && l.sn_expected_list.length ? l.sn_expected_list.length : l.expected);
  const snBadSrv = (l: DayLine) => !!l.sn && (l.sn.missing.length > 0 || l.sn.extra.length > 0);
  function snBadLine(l: DayLine) { if (!l.track_serial || l.hidden || !l.sn_expected_list.length) return snBadSrv(l); const got = snsOf(l); return got.some((x) => !l.sn_expected_list.includes(x)) || l.sn_expected_list.some((x) => !got.includes(x)); }
  const diffOf = (l: DayLine) => { if (l.hidden) return null; const c = qtyOf(l); if (c == null) return null; if (!edits[key(l)] && l.diff != null) return l.diff; const e = expOf(l); return e == null ? null : c - e; };
  const lines = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = d.lines.filter((l) => (!sess || l.session_id === sess) && (!t || l.sku.toLowerCase().includes(t) || l.name.toLowerCase().includes(t))
      && (f === "all" || (f === "todo" ? qtyOf(l) == null && !l.skipped : f === "diff" ? (diffOf(l) ?? 0) !== 0 || snBadLine(l) : f === "edited" ? l.edited : !!reasonOf(l))));
    if (sort) {
      const v = (l: DayLine): string | number => sort.col === "name" ? l.name : sort.col === "sku" ? l.sku : sort.col === "exp" ? expOf(l) ?? -1e9 : sort.col === "qty" ? qtyOf(l) ?? -1e9 : sort.col === "diff" ? diffOf(l) ?? 0 : sort.col === "reason" ? reasonOf(l)?.code ?? "" : sort.col === "files" ? l.files : sort.col === "by" ? l.by ?? "" : l.count_no;
      out.sort((a, b) => { const x = v(a), y = v(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "th")) * sort.dir; });
    }
    return out;
  }, [d, q, f, sess, edits, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  // ── บันทึกเป็นชุดทุก 2 วิ — นับอยู่: record · รออนุมัติ: review_edit (คงสถานะ + แจ้งหัวหน้า) · เหตุผล: annotate ──
  const pending = useRef(edits); pending.current = edits;
  const saving = useRef(false);
  const statusOf = (sid: string) => d.sessions.find((x) => x.id === sid)?.status ?? "";
  async function flush() {
    if (saving.current) return;
    const E = pending.current; const keys = Object.keys(E);
    if (!keys.length) return;
    saving.current = true;
    try {
      const by: Record<string, { rec: Record<string, unknown>[]; ann: Record<string, unknown>[] }> = {};
      for (const k2 of keys) {
        const [sid, pid] = k2.split(":"); const e = E[k2]; const g = (by[sid] ??= { rec: [], ann: [] });
        if (e.sns) g.rec.push({ product_id: pid, sns: e.sns }); else if (e.qty !== undefined && !(statusOf(sid) === "review" && e.qty === "")) g.rec.push({ product_id: pid, qty: e.qty === "" ? null : Number(e.qty) });
        if ("reason" in e) g.ann.push({ product_id: pid, reason: e.reason });
      }
      for (const [sid, g] of Object.entries(by)) {
        const rev = statusOf(sid) === "review";
        for (const [action, ls] of [[rev ? "review_edit" : "record", g.rec], ["annotate", g.ann]] as const) {
          if (!ls.length) continue;
          let r: Response;
          try { r = await fetch("/api/pos/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id: sid, lines: ls }) }); }
          catch { setOffline(true); return; }
          if (!r.ok) { const j = await r.json().catch(() => ({})); toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"), body: j.error }); return; }
        }
      }
      setOffline(false);
      setEdits((cur) => { const n: Record<string, Edit> = {}; for (const [k2, v] of Object.entries(cur)) if (E[k2] !== v) n[k2] = v; return n; });
      await reload();
    } finally { saving.current = false; }
  }
  useEffect(() => { if (!canEditMode) return; const t = setInterval(() => { if (Object.keys(pending.current).length) void flush(); }, 2000); return () => clearInterval(t); }, [canEditMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const setE = (l: DayLine, patch: Edit) => setEdits((cur) => ({ ...cur, [key(l)]: { ...cur[key(l)], ...patch } }));
  const countingSids = [...new Set(d.lines.filter((l) => l.editable && l.session_status !== "review").map((l) => l.session_id))];
  const reviewEditable = d.lines.some((l) => l.editable && l.session_status === "review");
  async function submitAll() {
    await flush();
    setSubmitting(true);
    try {
      for (const sid of countingSids) {
        let r: Response;
        try { r = await fetch("/api/pos/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "submit", id: sid }) }); }
        catch { setOffline(true); toast.push({ tone: "danger", title: L("ส่งตรวจไม่สำเร็จ — ไม่มีอินเทอร์เน็ต", "Submit failed — offline", "离线") }); return; }
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { if ((j.need_reason ?? []).length) setF("diff"); toast.push({ tone: "danger", title: L("ส่งตรวจไม่สำเร็จ", "Submit failed", "提交失败"), body: j.error }); return; }
      }
      toast.push({ tone: "ok", title: L("ส่งตรวจแล้ว — แจ้งหัวหน้าให้ตรวจแล้ว", "Submitted — supervisors notified", "已提交") });
      await reload();
    } finally { setSubmitting(false); }
  }
  // ── ✓ ตรง / ✕ ไม่ตรง ──
  const markOk = (l: DayLine) => { const e = expOf(l); if (e == null || l.track_serial) return; setE(l, { qty: String(e) }); setMiss((m) => ({ ...m, [key(l)]: false })); };
  const markMiss = (l: DayLine, row: number) => { setMiss((m) => ({ ...m, [key(l)]: true })); if (qtyOf(l) === expOf(l)) setE(l, { qty: "" }); setTimeout(() => { const el = gridRef.current?.querySelector<HTMLInputElement>(`[data-r="${row}"][data-c="qty"]`); el?.focus(); }, 30); };
  // ── เลือกแถว + งานหลายแถว ──
  function pick(i: number, e: React.MouseEvent) {
    const k2 = key(lines[i]); const from = anchor.current, shift = e.shiftKey;
    setSel((cur) => {
      const n = new Set(cur);
      if (shift && from != null) { const [a, b] = [Math.min(from, i), Math.max(from, i)]; for (let j = a; j <= b; j++) n.add(key(lines[j])); }
      else if (n.has(k2)) n.delete(k2); else n.add(k2);
      return n;
    });
    anchor.current = i;
  }
  const selLines = lines.filter((l) => sel.has(key(l)));
  function bulkOk() { let n = 0; for (const l of selLines) if (editable(l) && !l.track_serial && expOf(l) != null) { markOk(l); n++; } toast.push({ tone: "ok", title: L(`ตั้ง “ตรง” ${n} รายการ`, `Marked ${n} as matching`, `已标记 ${n} 项一致`) }); }
  function fillDown() {
    const [first, ...rest] = selLines; if (!first) return;
    const qv = qtyOf(first), r = reasonOf(first); let n = 0;
    for (const l of rest) if (editable(l)) { setE(l, { ...(l.track_serial || qv == null ? {} : { qty: String(qv) }), ...(r ? { reason: r } : {}) }); n++; }
    toast.push({ tone: "ok", title: L(`เติมลง ${n} แถว`, `Filled down ${n} rows`, `已向下填充 ${n} 行`) });
  }
  function copySel() {
    const rows = (selLines.length ? selLines : lines).map((l) => [l.sku, l.name, expOf(l) ?? "", qtyOf(l) ?? "", diffOf(l) ?? "", reasonOf(l) ? RL[reasonOf(l)!.code] ?? "" : "", reasonOf(l)?.text ?? ""].join("\t"));
    void copyText([[ "SKU", L("สินค้า", "Product", "商品"), L("ควรมี", "Expected", "应有"), L("นับได้", "Counted", "实盘"), L("ต่าง", "Diff", "差异"), L("เหตุผล", "Reason", "原因"), L("หมายเหตุ", "Note", "备注")].join("\t"), ...rows].join("\n"));
    toast.push({ tone: "ok", title: L(`คัดลอก ${rows.length} แถว — วางใน Excel ได้เลย`, `Copied ${rows.length} rows`, `已复制 ${rows.length} 行`) });
  }
  const setHlSel = (c: keyof typeof HL | null) => setHl((cur) => { const n = { ...cur }; for (const l of selLines) { if (c) n[key(l)] = c; else delete n[key(l)]; } return n; });
  // ── คีย์บอร์ดแบบ Excel ──
  const gridRef = useRef<HTMLTableSectionElement>(null);
  function move(row: number, col: string, dir: 1 | -1) { const el = gridRef.current?.querySelector<HTMLElement>(`[data-r="${row + dir}"][data-c="${col}"]`); if (el) { el.focus(); if (el instanceof HTMLInputElement) el.select(); } }
  function onKey(e: React.KeyboardEvent, row: number, col: string) {
    if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); move(row, col, 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(row, col, -1); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && row > 0) {
      e.preventDefault(); const up = lines[row - 1], me = lines[row];
      if (col === "qty" && editable(me) && !me.track_serial) { const v = qtyOf(up); if (v != null) setE(me, { qty: String(v) }); }
      if (col === "note" && editable(me)) { const r = reasonOf(up); if (r) setE(me, { reason: r }); }
    }
  }
  function onPasteQty(e: React.ClipboardEvent, row: number) {
    const txt = e.clipboardData.getData("text"); if (!/[\r\n]/.test(txt.trim())) return;
    e.preventDefault();
    const vals = txt.replace(/\s+$/, "").split(/\r?\n/).map((x) => x.trim().split("\t")[0]);
    let n = 0;
    vals.forEach((v, i) => { const l = lines[row + i]; if (l && editable(l) && !l.track_serial && /^\d+(\.\d+)?$/.test(v)) { setE(l, { qty: v }); n++; } });
    toast.push({ tone: "ok", title: L(`วาง ${n} ช่อง`, `Pasted ${n} cells`, `已粘贴 ${n} 格`) });
  }
  function onScan(raw: string) {
    const code = raw.trim().toUpperCase(); setScan(""); if (!code) return;
    const eds = d.lines.filter(editable);
    const dup = eds.find((l) => l.track_serial && snsOf(l).includes(code));
    if (dup) { setLast({ tone: "danger", text: L(`✕ ซ้ำ: ${code} (${dup.sku}) — ไม่นับเพิ่ม`, `✕ Duplicate ${code} (${dup.sku}) — ignored`, `✕ 重复 ${code}`) }); return; }
    const bySn = eds.find((l) => l.track_serial && l.sn_expected_list.includes(code));
    if (bySn) { setE(bySn, { sns: [code, ...snsOf(bySn)] }); setLast({ tone: "ok", text: `✓ ${code} → ${bySn.sku} (${snsOf(bySn).length + 1}/${bySn.sn_expected_list.length})` }); setOpen(key(bySn)); return; }
    const bySku = eds.find((l) => l.sku.toUpperCase() === code);
    if (bySku && !bySku.track_serial) { const c = (qtyOf(bySku) ?? 0) + 1; setE(bySku, { qty: String(c) }); setLast({ tone: "ok", text: `✓ ${bySku.sku} = ${c}` }); setFlash(key(bySku)); document.getElementById(`cg-${key(bySku)}`)?.scrollIntoView({ block: "center" }); return; }
    if (bySku) { setOpen(key(bySku)); setLast({ tone: "warn", text: L(`${bySku.sku} เป็นสินค้า SN — ยิง SN ของสินค้านี้ หรือเปิดหน้ารอบนับ`, `${bySku.sku} is serial-tracked — scan its SNs or open the count page`, `${bySku.sku} 为 SN 商品`) }); return; }
    setLast({ tone: "danger", text: L(`? ไม่พบ “${code}” ในรอบที่แก้ได้ของวันนี้`, `? “${code}” not in today's editable counts`, `? 未找到 ${code}`) });
  }
  async function upload(files: File[], l: DayLine) {
    if (!files.length) return;
    setUploading(true);
    let ok = 0; const bad: string[] = [];
    try {
      for (let i = 0; i < files.length; i += 10) {
        const fd = new FormData(); fd.set("session_id", l.session_id); fd.set("product_id", l.product_id);
        for (const f2 of files.slice(i, i + 10)) fd.append("file", f2);
        const r = await fetch("/api/pos/count-photos", { method: "POST", body: fd }); const j = await r.json().catch(() => ({}));
        ok += Number(j.uploaded ?? 0); for (const x of (j.skipped ?? []) as { name: string; reason: string }[]) bad.push(`${x.name}: ${x.reason}`); if (!r.ok && !j.skipped?.length) bad.push(j.error ?? `HTTP ${r.status}`);
      }
      toast.push({ tone: bad.length ? "warn" : "ok", title: L(`แนบแล้ว ${ok} ไฟล์`, `${ok} file(s) attached`, `已附 ${ok}`), body: bad.slice(0, 3).join(" · ") || undefined });
    } finally { setUploading(false); await reload(); }
  }
  const dirty = Object.keys(edits).length;
  const filesOfLine = (l: DayLine): FileRowLite[] => d.files.filter((x) => x.session_id === l.session_id && x.product_id === l.product_id).map((x) => ({ id: x.id, product_id: x.product_id, sku: l.sku, product_name: l.name, note: null, mime: x.mime, file_name: x.file_name, size_bytes: x.size_bytes, taken_by: null, taken_by_name: x.taken_by_name, taken_by_photo: null, taken_at: x.taken_at, url: x.url, can_delete: false }));
  const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleString("th-TH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const multi = d.sessions.length > 1;
  const COLS: [ColKey, string][] = [["sku", "SKU"], ["exp", L("ควรมี", "Expected", "应有")], ["qty", L("นับได้", "Counted", "实盘")], ["diff", L("ตรง/ไม่ตรง · ต่าง", "Match · diff", "一致·差异")], ["sn", "SN"], ["reason", L("เหตุผล", "Reason", "原因")], ["note", L("หมายเหตุ", "Note", "备注")], ["files", L("ไฟล์/รูป", "Files", "附件")], ["by", L("ผู้นับ · เวลา", "By · time", "盘点人")], ...(multi ? [["sess", L("รอบ", "Count", "轮次")] as [ColKey, string]] : [])];
  const show = (c: ColKey) => !hidden.has(c);
  const py = dense ? "py-0.5" : "py-1.5";
  // หน้าตาแบบสเปรดชีต: เส้นตารางทุกช่อง · หัวคอลัมน์สีเทาอ่อน + แถวตัวอักษร A B C · เลขแถวเป็นแถบเทา · กรอบโฟกัสรอบช่องที่เลือก
  const th = "px-2 py-1.5 text-[11.5px] font-semibold text-left whitespace-nowrap border-r border-b border-line bg-surface2 text-ink select-none";
  const td = `px-2 ${py} h-8 text-[12.5px] border-r border-b border-line align-middle focus-within:outline focus-within:outline-2 focus-within:outline-brand focus-within:-outline-offset-2`;
  const inputCls = `w-full ${dense ? "h-7" : "h-9"} rounded-md border border-transparent bg-transparent px-1.5 tnum outline-none hover:border-line focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/25`;
  const sortBy = (col: ColKey | "name") => setSort((s) => (s?.col === col ? (s.dir === 1 ? { col, dir: -1 } : null) : { col, dir: 1 }));
  const arrow = (col: ColKey | "name") => (sort?.col === col ? (sort.dir === 1 ? " ▲" : " ▼") : "");
  const approvedS = d.sessions.filter((s) => s.status === "approved");
  return (
    <div className="space-y-3">
      {/* แถบสถานะ */}
      {canCount ? (
        <div data-guide="count-day-editbar" className={`rounded-xl border px-3 py-2 flex items-center gap-2 flex-wrap ${editing ? "border-brand/40 bg-brand/[0.07]" : "border-line bg-surface2/50"}`}>
          <span className={`text-[13px] flex-1 min-w-[200px] ${editing ? "font-semibold text-brand" : "text-muted"}`}>
            {editing ? <>{L("กำลังแก้ไข", "Editing", "编辑中")} · <span className="font-normal">{offline ? L(`ออฟไลน์ — รอส่ง ${dirty}`, `offline — ${dirty} pending`, `离线 ${dirty}`) : dirty ? L(`กำลังบันทึก ${dirty}…`, `saving ${dirty}…`, `保存中…`) : L("บันทึกอัตโนมัติ", "autosaved", "已自动保存")}</span>{reviewEditable ? <span className="block text-[11.5px] font-normal text-ink/80">{L("รอบที่รออนุมัติแก้ได้จนกว่าหัวหน้าจะอนุมัติ — แก้แล้วระบบแจ้งหัวหน้าและติดป้าย “แก้ไขหลังส่งตรวจ”", "Counts awaiting approval stay editable until approved — edits notify the approver and are marked “edited after submit”", "待审批的盘点在批准前可修改，修改会通知主管")}</span> : null}</>
              : L("ดูอย่างเดียว", "View only", "只读")}
          </span>
          <Button size="sm" variant="ghost" onClick={() => { void flush(); setEditing(!editing); }}>{editing ? L("ดูอย่างเดียว", "View only", "只读") : L("แก้ไข", "Edit", "编辑")}</Button>
          {editing ? <Button size="sm" variant="soft" disabled={!dirty} onClick={() => void flush()}>{L("บันทึก", "Save", "保存")}{dirty ? ` (${dirty})` : ""}</Button> : null}
          {editing && countingSids.length ? <Button size="sm" variant="primary" loading={submitting} onClick={() => void submitAll()}>{d.sessions.some((s) => s.status === "recount") ? L("ส่งตรวจอีกครั้ง", "Resubmit", "重新提交") : L("ส่งตรวจ", "Submit", "提交")}</Button> : null}
        </div>
      ) : approvedS.length ? (
        <div className="rounded-xl border border-ok/30 bg-ok/5 px-3 py-2 flex items-center gap-2 flex-wrap text-[12.5px]">
          <span className="flex-1 min-w-[200px]">{L("อนุมัติแล้ว — อ่านอย่างเดียว", "Approved — read-only", "已批准 — 只读")}{approvedS.map((s) => s.correction_no ? <span key={s.id} className="block text-[11.5px] text-muted">{L(`${s.count_no} เปิดให้แก้ไขแล้ว → รอบแก้ไข ${s.correction_no}`, `${s.count_no} reopened → correction ${s.correction_no}`, `${s.count_no} 已重开 → ${s.correction_no}`)}{s.reopen_reason ? ` · ${s.reopen_reason}` : ""}</span> : null)}</span>
          {canReopen ? approvedS.filter((s) => !s.correction_no).map((s) => <Button key={s.id} data-guide="count-day-reopen" size="sm" variant="soft" onClick={() => onReopen?.(s.id)}>{L(`เปิดให้แก้ไข ${s.count_no}`, `Reopen ${s.count_no}`, `重开 ${s.count_no}`)}</Button>) : null}
        </div>
      ) : null}
      {canEditMode ? (
        <form data-guide="count-day-scanbar" onSubmit={(e) => { e.preventDefault(); onScan(scan); }} className="flex gap-2 items-center">
          <div className="relative flex-1"><Barcode size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={scan} onChange={(e) => setScan(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go" placeholder={L("ยิงบาร์โค้ด / SKU / SN ต่อเนื่อง — ตารางอัปเดตทันที", "Scan barcode / SKU / SN continuously — the grid updates live", "连续扫描，表格实时更新")} className="!h-10 pl-9 font-mono placeholder:font-sans" aria-label={L("ช่องสแกน", "Scan", "扫描")} /></div>
          <Button type="submit" variant="primary" className="!h-10" aria-label={L("ตกลง", "Enter", "确定")}><ScanLine size={15} /></Button>
          {last ? <p role="status" className={`hidden lg:block text-[12px] rounded-lg px-2.5 py-1 max-w-[45%] truncate ${last.tone === "ok" ? "bg-ok/10 text-ok" : last.tone === "warn" ? "bg-warn/12 text-warn" : "bg-danger/10 text-danger"}`}>{last.text}</p> : null}
        </form>
      ) : null}
      {last && canEditMode ? <p role="status" className={`lg:hidden text-[12px] rounded-lg px-2.5 py-1 ${last.tone === "ok" ? "bg-ok/10 text-ok" : last.tone === "warn" ? "bg-warn/12 text-warn" : "bg-danger/10 text-danger"}`}>{last.text}</p> : null}
      {/* แถบเครื่องมือตาราง */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative flex-1 min-w-[150px] sm:flex-none sm:w-56"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><Input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา (Ctrl+F)", "Find (Ctrl+F)", "查找 (Ctrl+F)")} className="pl-8 !h-9 text-[12.5px]" /></div>
        {multi ? <Select value={sess} onChange={(e) => setSess(e.target.value)} className="!h-9 !py-0 text-[12.5px] w-auto" aria-label={L("รอบนับ", "Count", "盘点")}><option value="">{L("ทุกรอบของวัน", "All counts", "全部")}</option>{d.sessions.map((s) => <option key={s.id} value={s.id}>{s.count_no}</option>)}</Select> : null}
        <div className="flex gap-1 overflow-x-auto">{([["all", L("ทั้งหมด", "All", "全部")], ["todo", L("ยังไม่นับ", "To count", "未盘")], ["diff", L("ต่าง", "Differs", "差异")], ["reason", L("มีเหตุผล", "Has reason", "有原因")], ["edited", L("แก้หลังส่งตรวจ", "Edited after submit", "提交后修改")]] as const).map(([k2, lab]) => <CountChip key={k2} active={f === k2} onClick={() => setF(k2)} label={lab} tone="brand" />)}</div>
        <span className="ml-auto flex items-center gap-1.5 relative">
          <button type="button" onClick={() => setDense(!dense)} className="h-9 px-2.5 rounded-xl border border-line text-[12px] hover:bg-surface2" title={L("ความหนาแน่น", "Density", "密度")}>{dense ? L("กระชับ", "Compact", "紧凑") : L("ปกติ", "Comfortable", "宽松")}</button>
          <button type="button" onClick={() => setColsOpen(!colsOpen)} className="h-9 px-2.5 rounded-xl border border-line text-[12px] hover:bg-surface2 inline-flex items-center gap-1" aria-expanded={colsOpen}><LayoutGrid size={13} />{L("คอลัมน์", "Columns", "列")}</button>
          {colsOpen ? <div className="absolute right-0 top-10 z-20 w-52 rounded-xl border border-line bg-surface shadow-lg p-2 space-y-0.5">{COLS.map(([c, lab]) => <label key={c} className="flex items-center gap-2 text-[12.5px] px-1.5 py-1 rounded-lg hover:bg-surface2"><input type="checkbox" checked={show(c)} onChange={() => setHidden((h) => { const n = new Set(h); if (n.has(c)) n.delete(c); else n.add(c); return n; })} className="accent-[rgb(var(--c-brand))]" />{lab}</label>)}</div> : null}
          <OpenInSheetButton size="sm" iconOnly from={() => downloadExcel(`count-day-${d.day}.xls`, [
            { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "exp", label: L("ควรมี", "Expected", "应有"), map: (l: DayLine) => (expOf(l) ?? "") as number },
            { key: "qty", label: L("นับได้", "Counted", "实盘"), map: (l: DayLine) => (qtyOf(l) ?? "") as number }, { key: "diff", label: L("ต่าง", "Diff", "差异"), map: (l: DayLine) => (diffOf(l) ?? "") as number },
            { key: "reason", label: L("เหตุผล", "Reason", "原因"), map: (l: DayLine) => (reasonOf(l) ? RL[reasonOf(l)!.code] ?? "" : "") }, { key: "note", label: L("หมายเหตุ", "Note", "备注"), map: (l: DayLine) => reasonOf(l)?.text ?? "" },
            { key: "by", label: L("ผู้นับ", "Counted by", "盘点人"), map: (l: DayLine) => l.by ?? "" }, { key: "count_no", label: L("รอบ", "Count", "轮次") },
          ], lines, `${d.branch.name} · ${d.day}`)} />
        </span>
      </div>
      {sel.size ? (
        <div data-guide="count-day-bulk" className="rounded-xl border border-brand/30 bg-brand/[0.05] px-3 py-1.5 flex items-center gap-1.5 flex-wrap text-[12.5px]">
          <b className="text-brand">{L(`เลือก ${sel.size} แถว`, `${sel.size} selected`, `已选 ${sel.size}`)}</b>
          {canEditMode ? <><Button size="sm" variant="ok" onClick={bulkOk}>✓ {L("ตรงทั้งหมด", "All match", "全部一致")}</Button><Button size="sm" variant="soft" onClick={fillDown}>{L("เติมลง", "Fill down", "向下填充")}</Button></> : null}
          <span className="inline-flex items-center gap-1 ml-1">{L("ไฮไลต์", "Highlight", "高亮")}{(["y", "r", "g"] as const).map((c) => <button key={c} type="button" onClick={() => setHlSel(c)} aria-label={`highlight ${c}`} className={`h-6 w-6 rounded-md border border-line ${HL[c]}`} />)}<button type="button" onClick={() => setHlSel(null)} className="h-6 px-1.5 rounded-md border border-line text-[11px]">{L("ล้าง", "Clear", "清除")}</button></span>
          <Button size="sm" variant="ghost" onClick={copySel}><Copy size={13} /> {L("คัดลอก", "Copy", "复制")}</Button>
          <button type="button" onClick={() => setSel(new Set())} className="ml-auto text-[12px] text-muted hover:text-ink">{L("ยกเลิกเลือก", "Clear selection", "取消选择")}</button>
        </div>
      ) : null}
      <div data-guide="count-day-grid" className="rounded-lg border border-line overflow-auto max-h-[calc(100dvh-11rem)] bg-surface">
        <table className="w-full min-w-[1100px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-[2]">
            <tr aria-hidden="true" className="text-[10px] text-muted">
              <th className="sticky left-0 z-[3] w-8 min-w-8 max-w-8 h-5 bg-surface2 border-r border-b border-line" /><th className="sticky left-8 z-[3] w-9 min-w-9 max-w-9 bg-surface2 border-r border-b border-line" />
              {["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"].slice(0, 1 + COLS.filter(([c]) => show(c)).length).map((x, i) => <th key={x} className={`font-normal bg-surface2 border-r border-b border-line ${i === 0 ? "sticky left-[68px] z-[3]" : ""}`}>{x}</th>)}
            </tr>
            <tr>
              <th className={`${th} !px-0 w-8 min-w-8 max-w-8 text-center sticky left-0 z-[3]`}><input type="checkbox" aria-label={L("เลือกทั้งหมด", "Select all", "全选")} checked={!!lines.length && lines.every((l) => sel.has(key(l)))} onChange={(e) => setSel(e.target.checked ? new Set(lines.map(key)) : new Set())} className="accent-[rgb(var(--c-brand))]" /></th>
              <th className={`${th} !px-0 w-9 min-w-9 max-w-9 text-center sticky left-8 z-[3]`}>#</th>
              <th className={`${th} sticky left-[68px] z-[3] w-[160px] min-w-[160px] max-w-[160px] sm:w-[300px] sm:min-w-[300px] sm:max-w-[300px] cursor-pointer shadow-[1px_0_0_rgb(var(--c-line))]`} onClick={() => sortBy("name")}>{L("สินค้า", "Product", "商品")}{arrow("name")}</th>
              {show("sku") ? <th className={`${th} cursor-pointer w-[124px] min-w-[124px]`} onClick={() => sortBy("sku")}>SKU{arrow("sku")}</th> : null}
              {show("exp") ? <th className={`${th} text-right cursor-pointer`} onClick={() => sortBy("exp")}>{L("ควรมี", "Expected", "应有")}{arrow("exp")}</th> : null}
              {show("qty") ? <th className={`${th} text-right w-[92px] cursor-pointer`} onClick={() => sortBy("qty")}>{L("นับได้", "Counted", "实盘")}{arrow("qty")}</th> : null}
              {show("diff") ? <th className={`${th} cursor-pointer`} onClick={() => sortBy("diff")}>{L("ตรง/ไม่ตรง · ต่าง", "Match · diff", "一致·差异")}{arrow("diff")}</th> : null}
              {show("sn") ? <th className={th}>SN</th> : null}
              {show("reason") ? <th className={`${th} w-[150px] cursor-pointer`} onClick={() => sortBy("reason")}>{L("เหตุผล", "Reason", "原因")}{arrow("reason")}</th> : null}
              {show("note") ? <th className={`${th} w-[200px]`}>{L("หมายเหตุ", "Note", "备注")}</th> : null}
              {show("files") ? <th className={`${th} text-center cursor-pointer`} onClick={() => sortBy("files")}>{L("ไฟล์/รูป", "Files", "附件")}{arrow("files")}</th> : null}
              {show("by") ? <th className={`${th} cursor-pointer`} onClick={() => sortBy("by")}>{L("ผู้นับ · เวลา", "By · time", "盘点人")}{arrow("by")}</th> : null}
              {multi && show("sess") ? <th className={`${th} cursor-pointer`} onClick={() => sortBy("sess")}>{L("รอบ", "Count", "轮次")}{arrow("sess")}</th> : null}
            </tr>
          </thead>
          <tbody ref={gridRef}>
            {lines.slice(0, 1500).map((l, row) => {
              const ed = editable(l), df = diffOf(l), r = reasonOf(l), isOpen = open === key(l), hlS = !!highlight && l.count_no === highlight;
              const sns = snsOf(l), exp = l.sn_expected_list, snDiff = snBadLine(l), k2 = key(l);
              const needR = ed && !l.hidden && df != null && (df !== 0 || snDiff) && !r;
              const needQ = ed && miss[k2] && (qtyOf(l) == null);
              const rowBg = flash === k2 ? "bg-brand/15" : hl[k2] ? HL[hl[k2]] : sel.has(k2) ? "bg-brand/[0.07]" : needR ? "bg-warn/[0.08]" : hlS ? "bg-brand/[0.05]" : "";
              return (
                <Fragment key={k2}>
                  <tr id={`cg-${k2}`} className={`${rowBg} hover:bg-brand/[0.04] transition-colors`}>
                    <td className={`${td} !px-0 w-8 min-w-8 max-w-8 text-center sticky left-0 z-[1] bg-surface2`}><input type="checkbox" aria-label={L(`เลือก ${l.sku}`, `Select ${l.sku}`, `选择 ${l.sku}`)} checked={sel.has(k2)} onClick={(e) => pick(row, e)} onChange={() => null} className="accent-[rgb(var(--c-brand))]" /></td>
                    <td className={`${td} !px-0 w-9 min-w-9 max-w-9 text-center text-[11px] text-muted tnum sticky left-8 z-[1] bg-surface2`}>{row + 1}</td>
                    <td className={`${td} sticky left-[68px] z-[1] bg-surface shadow-[1px_0_0_rgb(var(--c-line))] w-[160px] min-w-[160px] max-w-[160px] sm:w-[300px] sm:min-w-[300px] sm:max-w-[300px] overflow-hidden`}>
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={`${dense ? "w-6 h-6" : "w-9 h-9"} rounded bg-surface2 overflow-hidden shrink-0 grid place-items-center`}>{l.image ? <img src={l.image} alt="" className="w-full h-full object-cover" loading="lazy" /> : <Package size={13} className="text-muted" />}</span>
                        <span className="flex items-center gap-1 min-w-0"><span className="truncate max-w-[105px] sm:max-w-[240px]" title={l.name}>{l.name}</span>{l.track_serial ? <span className="text-[10px] px-1 rounded bg-surface2 text-muted">SN</span> : null}{l.needs_recount ? <span className="text-[10px] px-1 rounded bg-warn/15 text-warn">{L("นับซ้ำ", "Recount", "复盘")}</span> : null}{l.edited ? <span className="text-[10px] px-1 rounded bg-info/15 text-info" title={L("แก้ไขหลังส่งตรวจ", "Edited after submit", "提交后修改")}>{L("แก้หลังส่ง", "edited", "已改")}</span> : null}{l.skipped ? <span className="text-[10px] text-muted">{L("ไม่ได้นับ", "Not counted", "未盘")}</span> : null}</span>
                      </span>
                    </td>
                    {show("sku") ? <td className={`${td} font-mono text-[11px] text-muted whitespace-nowrap`}><span className="block max-w-[110px] truncate" title={l.sku}>{l.sku}</span></td> : null}
                    {show("exp") ? <td className={`${td} text-right tnum`}>{l.hidden ? <span className="text-muted text-[11px]">Blind</span> : l.track_serial && exp.length ? <span title={L(`ยอดสต๊อก ${l.expected ?? "—"}`, `stock qty ${l.expected ?? "—"}`, `库存 ${l.expected ?? "—"}`)}>{exp.length}</span> : l.expected ?? "—"}</td> : null}
                    {show("qty") ? <td className={`${td} text-right !p-0.5 ${needQ ? "bg-danger/[0.08]" : ""}`}>
                      {ed && !l.track_serial ? <input data-r={row} data-c="qty" inputMode="decimal" value={edits[k2]?.qty ?? (l.cur ?? "")} placeholder={needQ ? L("กรอก", "enter", "填写") : "—"} aria-label={L(`นับได้ ${l.sku}`, `Counted ${l.sku}`, `实盘 ${l.sku}`)}
                        onChange={(e) => setE(l, { qty: e.target.value.replace(/[^\d.]/g, "") })} onKeyDown={(e) => onKey(e, row, "qty")} onPaste={(e) => onPasteQty(e, row)} className={`${inputCls} text-right font-semibold ${needQ ? "!border-danger/60" : ""}`} />
                        : <span className="block px-1.5 tnum font-semibold">{qtyOf(l) ?? "—"}</span>}
                    </td> : null}
                    {show("diff") ? <td className={`${td} whitespace-nowrap`}>
                      <span className="inline-flex items-center gap-1.5">
                        {ed && !l.track_serial && !l.hidden && expOf(l) != null ? <span className="inline-flex rounded-md border border-line overflow-hidden" data-guide="count-day-check">
                          <button type="button" onClick={() => markOk(l)} title={L("ตรง (นับได้ = ควรมี)", "Match (counted = expected)", "一致")} className={`h-7 w-7 text-[13px] ${df === 0 && !miss[k2] ? "bg-ok text-white" : "hover:bg-ok/10 text-ok"}`}>✓</button>
                          <button type="button" onClick={() => markMiss(l, row)} title={L("ไม่ตรง — กรอกยอดจริง + เหตุผล", "Mismatch — enter actual count + reason", "不符")} className={`h-7 w-7 text-[13px] border-l border-line ${(df != null && df !== 0) || miss[k2] ? "bg-danger text-white" : "hover:bg-danger/10 text-danger"}`}>✕</button>
                        </span> : null}
                        <span className={`tnum font-semibold ${df == null ? "text-muted" : df < 0 ? "text-danger" : df > 0 ? "text-warn" : snDiff ? "text-warn" : "text-ok"}`}>{df == null ? "—" : df === 0 ? (snDiff ? <span className="text-[11px]">{L("SN ไม่ตรง", "SN differ", "SN 不符")}</span> : "0") : df > 0 ? `+${df}` : df}</span>
                      </span>
                    </td> : null}
                    {show("sn") ? <td className={`${td} whitespace-nowrap`}>{l.track_serial ? <button type="button" onClick={() => setOpen(isOpen ? null : k2)} className="inline-flex items-center gap-1 text-[12px] hover:text-brand" aria-expanded={isOpen}><ChevronDown size={13} className={isOpen ? "rotate-180" : ""} /><ScanLine size={12} />{l.hidden ? sns.length : `${sns.filter((x) => exp.includes(x)).length || l.sn?.found || 0}/${exp.length || l.sn?.expected || 0}`}</button> : <span className="text-muted/50">—</span>}</td> : null}
                    {show("reason") ? <td className={`${td} !p-0.5`}>
                      {ed ? <select data-r={row} data-c="reason" value={r?.code ?? ""} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); move(row, "reason", 1); } }} onChange={(e) => setE(l, { reason: e.target.value ? { code: e.target.value, text: r?.text ?? "" } : null })}
                        className={`${inputCls} ${needR ? "!border-warn/60" : ""}`} aria-label={L(`เหตุผล ${l.sku}`, `Reason ${l.sku}`, `原因 ${l.sku}`)}>
                        <option value="">{needR ? L("— ต้องเลือก —", "— required —", "— 必选 —") : "—"}</option>{REASON_LIST(L).map(([c, lab]) => <option key={c} value={c}>{lab}</option>)}
                      </select> : <span className="block px-1.5 text-[12px]">{r ? RL[r.code] ?? r.code : l.skip_reason ?? <span className="text-muted/50">—</span>}</span>}
                    </td> : null}
                    {show("note") ? <td className={`${td} !p-0.5`}>
                      {ed ? <input data-r={row} data-c="note" value={r?.text ?? ""} placeholder={r ? L("อธิบายเพิ่ม", "Details", "说明") : L("เลือกเหตุผลก่อน", "Pick a reason first", "先选原因")} disabled={!r} onKeyDown={(e) => onKey(e, row, "note")} onChange={(e) => setE(l, { reason: { code: r?.code ?? "other", text: e.target.value } })} className={`${inputCls} disabled:opacity-50`} aria-label={L(`หมายเหตุ ${l.sku}`, `Note ${l.sku}`, `备注 ${l.sku}`)} />
                        : <span className="block px-1.5 text-[12px] truncate max-w-[200px]" title={r?.text ?? ""}>{r?.text || <span className="text-muted/50">—</span>}</span>}
                    </td> : null}
                    {show("files") ? <td className={`${td} text-center`}><button type="button" onClick={() => setFilesFor(l)} className={`h-7 min-w-[44px] px-2 rounded-md inline-flex items-center justify-center gap-1 text-[12px] ${l.files ? "text-brand bg-brand/8" : "text-muted hover:bg-surface2"}`} aria-label={L(`ไฟล์ของ ${l.sku}`, `Files for ${l.sku}`, `${l.sku} 附件`)}>{ed ? <Camera size={13} /> : <Paperclip size={13} />}{l.files || (ed ? "+" : "—")}</button></td> : null}
                    {show("by") ? <td className={`${td} text-[11px] text-muted whitespace-nowrap`}><span className="block max-w-[180px] truncate" title={l.by ?? ""}>{l.by ?? "—"}{l.at ? ` · ${hm(l.at)}` : ""}</span></td> : null}
                    {multi && show("sess") ? <td className={`${td} font-mono text-[11px] text-muted whitespace-nowrap`}>{l.count_no}</td> : null}
                  </tr>
                  {isOpen && l.track_serial ? (
                    <tr className="bg-surface2/50"><td className={td} colSpan={2} /><td colSpan={12} className={`${td} py-2`}>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-mono items-center">
                        {l.hidden ? sns.map((x) => <span key={x} className="px-1.5 py-0.5 rounded bg-surface border border-line">{x}</span>) : <>
                          {exp.map((x) => { const got = sns.includes(x); return <span key={x} className={`px-1.5 py-0.5 rounded ${got ? "bg-ok/12 text-ok" : "border border-dashed border-line text-muted"}`}>{got ? "✓ " : ""}{x}</span>; })}
                          {sns.filter((x) => !exp.includes(x)).map((x) => <span key={x} className="px-1.5 py-0.5 rounded bg-warn/15 text-warn">⚠ {x}</span>)}
                          {!exp.length ? (l.sn?.missing ?? []).map((x) => <span key={x} className="px-1.5 py-0.5 rounded border border-dashed border-danger/40 text-danger">{x}</span>) : null}
                          {(l.sn?.extra ?? []).filter((x) => !sns.includes(x.sn)).map((x) => <span key={x.sn} className="px-1.5 py-0.5 rounded bg-warn/15 text-warn">⚠ {x.sn}{x.ref ? ` · ${x.ref}` : ""}</span>)}
                        </>}
                        {ed ? <a href={`/pos/count/${l.session_id}`} className="ml-auto font-sans text-brand inline-flex items-center gap-1 hover:underline"><ExternalLink size={12} />{L("สแกนเต็มรูปแบบในหน้ารอบนับ", "Full scanning on the count page", "在盘点页完整扫描")}</a> : null}
                      </div>
                    </td></tr>
                  ) : null}
                </Fragment>
              );
            })}
            {!lines.length ? <tr><td colSpan={14} className="px-3 py-8 text-center text-[12.5px] text-muted">{L("ไม่มีรายการตามตัวกรอง", "No lines match", "无匹配")}</td></tr> : null}
          </tbody>
        </table>
      </div>
      {lines.length > 1500 ? <p className="text-[11.5px] text-muted">{L(`แสดง 1,500 จาก ${lines.length} — ใช้ค้นหา/กรอง`, `Showing 1,500 of ${lines.length}`, `显示 1500/${lines.length}`)}</p> : null}
      <p className="text-[11px] text-muted">{L("ปุ่มลัด: Enter/↓ ลงแถว · ↑ ขึ้นแถว · Ctrl+D เติมจากแถวบน · Ctrl+F ค้นหา · วางตัวเลขหลายบรรทัดจาก Excel ลง “นับได้” · Shift+คลิก เลือกหลายแถว · คลิกหัวคอลัมน์เพื่อเรียง", "Shortcuts: Enter/↓ next row · ↑ previous · Ctrl+D fill from above · Ctrl+F find · paste a column into “Counted” · Shift+click selects a range · click a header to sort", "快捷键：Enter/↓ · ↑ · Ctrl+D 向下填充 · Ctrl+F 查找 · 整列粘贴 · Shift 多选 · 点表头排序")}</p>

      <Drawer open={!!filesFor} onClose={() => setFilesFor(null)} width="md" title={<span className="inline-flex items-center gap-2"><Paperclip size={16} />{L("ไฟล์/รูปของสินค้า", "Item files", "商品附件")}</span>} subtitle={filesFor ? `${filesFor.sku} · ${filesFor.name} · ${filesFor.count_no}` : undefined}>
        {filesFor ? <div data-guide="count-day-files" className="p-5"><FileBox L={L} files={filesOfLine(filesFor)} busy={uploading} canAdd={canEditMode && ["counting", "recount", "review"].includes(filesFor.session_status)} onAdd={(fs) => void upload(fs, filesFor)} onRemove={() => null} fmtDate={fmtDate} /></div> : null}
      </Drawer>
    </div>
  );
}
