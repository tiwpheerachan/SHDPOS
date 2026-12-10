"use client";
// =====================================================================
// หน้าการเงิน → มุมมอง "ตาราง" — ตารางคอลัมน์ละเอียดแบบมาตรฐาน (XTable: หัวสีธีม · เมนูหัวคอลัมน์ เรียง/กรอง/ซ่อน/ปรับกว้าง · คลิกขวา · แถวรวม)
//   แท็บ: รับเงินรายวัน (วัน×สาขา) · รายสาขา · รายช่องทาง · รายวิธีรับเงิน · รายการรับเงิน · ค่าธรรมเนียมบัตร
//   ตัวเลขทุกตารางคิดจากแถวรับชำระชุดเดียวกับภาพรวม (lib/finance-table) → รวมแล้วเท่า KPI ด้านบนเสมอ
//   กดแถว = เจาะที่มา (SalesDrill) · กดตัวเลขในช่อง = ไปรายการรับเงินที่กรองตามช่องนั้น · กดเลขบิล = ที่มาของบิล/บิล Lark
//   ทุกแท็บ: ตาราง ↔ กราฟ · Excel · เปิดใน Excel ของแอป
// =====================================================================
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, CalendarDays, CreditCard, Download, Info, ListOrdered, Network, Store, Table2, Wallet, X, Filter } from "lucide-react";
import { Segmented } from "@/components/ui";
import { Sparkline } from "@/components/charts";
import { XTable, type XCol } from "@/components/admin/xtable";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { downloadExcel, stampFilename, type ExcelCol } from "@/lib/export";
import { personRefOf } from "@/lib/sheets/table-types";
import { formatTHB, formatCompact, formatInt } from "@/lib/money";
import { BUCKETS, BUCKET_COLOR, type Bucket, type PayRow, type RefundRow } from "@/lib/finance-calc";
import { dailyRows, pivotRows, feeRows, ledgerRows, daysBetween, type LedgerRow, type DailyRow, type PivotRow, type FeeRow, type MdrRate, type EdcTerminal, type ShiftDay } from "@/lib/finance-table";
import type { DrillFilter } from "@/components/admin/sales-drill";
import type { Order } from "@/lib/types";

type Lf = (th: string, en: string, zh: string) => string;
export type FinTab = "daily" | "branch" | "channel" | "method" | "ledger" | "fees";
export type LedgerPreset = { label: string; day?: string; branch?: string; bucket?: Bucket; channel?: string; feeKey?: { by: "terminal" | "bank" | "card"; key: string } };

const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (n: number | null | undefined) => (n == null ? "" : String(r2(n)));
const money = (n: number | null | undefined, muted = true) => (n == null ? <span className="text-muted/50">—</span> : n === 0 && muted ? <span className="text-muted/50">—</span> : formatTHB(n, false));

export function FinanceTables(p: {
  L: Lf; tab: FinTab; onTab: (t: FinTab) => void; mode: "table" | "chart"; onMode: (m: "table" | "chart") => void;
  rows: PayRow[]; prevRows: PayRow[]; refunds: RefundRow[]; range: { from: Date; to: Date }; cmpLabel: string; loading: boolean;
  rates: MdrRate[]; terminals: EdcTerminal[]; shiftDays: ShiftDay[]; edcLoaded: boolean;
  branchName: (id: string) => string; chanLabel: (c: string) => string; bucketLabel: (b: string) => string; payLabel: (m: string) => string; personName: (id: string) => string;
  onDrill: (title: string, f: (r: PayRow) => boolean, start?: DrillFilter[]) => void; onBill: (o: Order) => void;
}) {
  const { L, tab, mode } = p;
  const [preset, setPreset] = useState<LedgerPreset | null>(null);
  const [feeBy, setFeeBy] = useState<"terminal" | "bank" | "card">("bank");
  const termMap = useMemo(() => new Map(p.terminals.map((t) => [t.id, t])), [p.terminals]);
  const led = useMemo(() => ledgerRows(p.rows, p.rates, termMap), [p.rows, p.rates, termMap]);
  const days = useMemo(() => daysBetween(p.range.from, p.range.to), [p.range]);
  const daily = useMemo(() => dailyRows(led, p.refunds, p.shiftDays), [led, p.refunds, p.shiftDays]);
  const byBranch = useMemo(() => pivotRows(led, p.prevRows, p.refunds, (r) => r.branch, days, (r) => r.branch), [led, p.prevRows, p.refunds, days]);
  const byChannel = useMemo(() => pivotRows(led, p.prevRows, p.refunds, (r) => r.channel, days), [led, p.prevRows, p.refunds, days]);
  const byMethod = useMemo(() => pivotRows(led, p.prevRows, p.refunds, (r) => r.bucket, days), [led, p.prevRows, p.refunds, days]);
  const fees = useMemo(() => feeRows(led, feeBy), [led, feeBy]);
  const usedBuckets = BUCKETS.filter((b) => led.some((r) => r.bucket === b));
  const feeKeyOf = (r: LedgerRow, by: "terminal" | "bank" | "card") => by === "terminal" ? r.termLabel ?? r.tid ?? "—" : by === "bank" ? r.acquirer ?? "—" : (r.cardType ?? (r.bucket === "qr" ? "QR" : "—")).toUpperCase();
  const ledView = useMemo(() => !preset ? led : led.filter((r) => (!preset.day || r.day === preset.day) && (!preset.branch || r.branch === preset.branch) && (!preset.bucket || r.bucket === preset.bucket) && (preset.channel == null || r.channel === preset.channel)
    && (!preset.feeKey || ((r.bucket === "card" || r.bucket === "qr") && feeKeyOf(r, preset.feeKey.by) === preset.feeKey.key))), [led, preset]);
  const toLedger = (x: LedgerPreset) => { setPreset(x); p.onTab("ledger"); };
  // ช่องตัวเลขที่กดได้ → รายการรับเงินที่กรองตามช่องนั้น
  const cell = (v: number | null | undefined, x: LedgerPreset, opts: { cls?: string } = {}) => v ? (
    <button onClick={(e) => { e.stopPropagation(); toLedger(x); }} className={`tnum hover:text-brand hover:underline underline-offset-2 ${opts.cls ?? ""}`} title={L("ดูรายการรับเงินของช่องนี้", "See payments behind this cell", "查看此格的收款明细")}>{formatTHB(v, false)}</button>
  ) : <span className="text-muted/50">—</span>;
  const feeTxt = (r: { fee: number; feeEst?: number; feeUnknown?: number; estimated?: number; unknownAmt?: number }) => {
    const est = (r.feeEst ?? r.estimated ?? 0) > 0, unk = (r.feeUnknown ?? r.unknownAmt ?? 0) > 0;
    return <span className="inline-flex items-center gap-1">{r.fee ? formatTHB(r.fee, false) : unk ? <span className="text-muted/60">?</span> : <span className="text-muted/50">—</span>}{est ? <span className="text-[9.5px] px-1 rounded bg-warn/15 text-warn" title={L("ประมาณจากอัตรา MDR", "Estimated from MDR rates", "按 MDR 费率估算")}>{L("ประมาณ", "est.", "估")}</span> : null}{unk ? <span className="text-[9.5px] text-muted" title={L("ยอดบัตร/QR ที่ยังไม่มีอัตรา MDR — ค่าธรรมเนียมไม่ทราบ (ไม่ใช่ 0)", "Card/QR amount without an MDR rate — fee unknown (not 0)", "无 MDR 费率的刷卡/二维码金额 — 手续费未知（非 0）")}>+?</span> : null}</span>;
  };
  const Delta = ({ d }: { d: number | null }) => d == null ? <span className="text-muted/60">—</span> : <span className={`tnum ${d >= 0 ? "text-ok" : "text-danger"}`}>{d >= 0 ? "▲" : "▼"} {Math.abs(d).toFixed(1)}%</span>;
  const sum = <T,>(rs: T[], f: (r: T) => number | null | undefined) => rs.reduce((s, r) => s + (Number(f(r)) || 0), 0);

  // ── คอลัมน์: รับเงินรายวัน ──
  const dailyCols: XCol<DailyRow>[] = [
    { key: "day", label: L("วันที่", "Date", "日期"), type: "date", width: 96, text: (r) => r.day },
    { key: "branch", label: L("สาขา", "Branch", "门店"), width: 170, text: (r) => p.branchName(r.branch), render: (r) => <span translate="no">{p.branchName(r.branch)}{r.branch.startsWith("lark:") ? <span className="ml-1 text-[10px] text-warn">{L("ยังไม่จับคู่", "unmapped", "未匹配")}</span> : null}</span> },
    { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", right: true, width: 64, text: (r) => String(r.bills), render: (r) => formatInt(r.bills) },
    { key: "gross", label: L("ก่อนส่วนลด", "Gross", "折前"), type: "number", right: true, width: 110, text: (r) => num(r.gross), render: (r) => money(r.gross) },
    { key: "discount", label: L("ส่วนลด", "Discounts", "折扣"), type: "number", right: true, width: 96, text: (r) => num(r.discount), render: (r) => r.discount ? <span className="text-danger tnum">−{formatTHB(r.discount, false)}</span> : money(0) },
    { key: "received", label: L("รับชำระ", "Collected", "收款"), type: "number", right: true, width: 116, text: (r) => num(r.received), render: (r) => cell(r.received, { label: `${r.day} · ${p.branchName(r.branch)}`, day: r.day, branch: r.branch }, { cls: "font-semibold" }) },
    { key: "refunds", label: L("คืน/ยกเลิก", "Returns/voids", "退款/作废"), type: "number", right: true, width: 100, text: (r) => num(r.refunds), render: (r) => r.refunds ? <span className="text-danger tnum">−{formatTHB(r.refunds, false)}</span> : money(0) },
    { key: "net", label: L("สุทธิ", "Net", "净额"), type: "number", right: true, width: 110, text: (r) => num(r.net), render: (r) => formatTHB(r.net, false) },
    ...usedBuckets.map((b): XCol<DailyRow> => ({ key: `b_${b}`, label: p.bucketLabel(b), type: "number", right: true, width: 104, text: (r) => num(r.byBucket[b]), render: (r) => cell(r.byBucket[b], { label: `${r.day} · ${p.branchName(r.branch)} · ${p.bucketLabel(b)}`, day: r.day, branch: r.branch, bucket: b }) })),
    { key: "vat", label: L("VAT ขาย", "Output VAT", "销项税"), type: "number", right: true, width: 96, text: (r) => num(r.vat), render: (r) => money(r.vat) },
    { key: "fee", label: L("ค่าธรรมเนียมบัตร", "Card fees", "刷卡手续费"), type: "number", right: true, width: 120, text: (r) => num(r.fee), render: (r) => feeTxt(r) },
    { key: "nfee", label: L("สุทธิหลังค่าธรรมเนียม", "Net after fees", "扣费后净额"), type: "number", right: true, width: 130, text: (r) => num(r.netAfterFee), render: (r) => formatTHB(r.netAfterFee, false) },
    { key: "cnt", label: L("เงินสดนับจริง (ปิดกะ)", "Cash counted (shift)", "实点现金（交班）"), type: "number", right: true, width: 130, text: (r) => num(r.cashCounted), render: (r) => r.cashCounted == null ? <span className="text-muted/50" title={L("ไม่มีกะที่ปิดของสาขานี้ในวันนี้ (Lark ไม่มีข้อมูลกะ)", "No closed shift for this branch/day (Lark has no shifts)", "该门店当天无已交班次（Lark 无班次数据）")}>—</span> : <span className="tnum">{formatTHB(r.cashCounted, false)}<span className="text-[10px] text-muted ml-1">×{r.shifts}</span></span> },
    { key: "var", label: L("เงินสดขาด/เกิน", "Cash over/short", "现金长短款"), type: "number", right: true, width: 110, text: (r) => num(r.cashVariance), render: (r) => r.cashVariance == null ? <span className="text-muted/50">—</span> : <span className={`tnum font-medium ${r.cashVariance < -0.009 ? "text-danger" : r.cashVariance > 0.009 ? "text-warn" : "text-ok"}`}>{r.cashVariance > 0 ? "+" : ""}{formatTHB(r.cashVariance, false)}</span> },
  ];
  const dailyTot = (v: DailyRow[]) => ({
    day: L(`${new Set(v.map((r) => r.day)).size} วัน`, `${new Set(v.map((r) => r.day)).size} days`, `${new Set(v.map((r) => r.day)).size} 天`), branch: L(`${new Set(v.map((r) => r.branch)).size} สาขา`, `${new Set(v.map((r) => r.branch)).size} branches`, `${new Set(v.map((r) => r.branch)).size} 家`),
    bills: formatInt(sum(v, (r) => r.bills)), gross: formatTHB(sum(v, (r) => r.gross), false), discount: `−${formatTHB(sum(v, (r) => r.discount), false)}`, received: formatTHB(sum(v, (r) => r.received), false),
    refunds: `−${formatTHB(sum(v, (r) => r.refunds), false)}`, net: formatTHB(sum(v, (r) => r.net), false), vat: formatTHB(sum(v, (r) => r.vat), false), fee: formatTHB(sum(v, (r) => r.fee), false), nfee: formatTHB(sum(v, (r) => r.netAfterFee), false),
    cnt: formatTHB(sum(v, (r) => r.cashCounted), false), var: formatTHB(sum(v, (r) => r.cashVariance), false),
    ...Object.fromEntries(usedBuckets.map((b) => [`b_${b}`, formatTHB(sum(v, (r) => r.byBucket[b]), false)])),
  });

  // ── คอลัมน์: pivot ──
  const pivotCols = (kind: "branch" | "channel" | "method"): XCol<PivotRow>[] => {
    const label = (k: string) => kind === "branch" ? p.branchName(k) : kind === "channel" ? p.chanLabel(k) : p.bucketLabel(k);
    const pre = (r: PivotRow, b?: Bucket): LedgerPreset => ({ label: `${label(r.key)}${b ? ` · ${p.bucketLabel(b)}` : ""}`, ...(kind === "branch" ? { branch: r.key } : kind === "channel" ? { channel: r.key } : { bucket: r.key as Bucket }), ...(b ? { bucket: b } : {}) });
    return [
      { key: "key", label: kind === "branch" ? L("สาขา", "Branch", "门店") : kind === "channel" ? L("ช่องทาง", "Channel", "渠道") : L("วิธีรับเงิน", "Method", "收款方式"), width: kind === "branch" ? 190 : 150, text: (r) => label(r.key),
        render: (r) => <span className="inline-flex items-center gap-1.5" translate="no">{kind === "method" ? <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: BUCKET_COLOR[r.key as Bucket] }} /> : null}{label(r.key)}{r.key.startsWith("lark:") ? <span className="text-[10px] text-warn">{L("ยังไม่จับคู่", "unmapped", "未匹配")}</span> : null}</span> },
      { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", right: true, width: 70, text: (r) => String(r.bills), render: (r) => formatInt(r.bills) },
      ...(kind !== "method" ? usedBuckets.map((b): XCol<PivotRow> => ({ key: `b_${b}`, label: p.bucketLabel(b), type: "number", right: true, width: 104, text: (r) => num(r.byBucket[b]), render: (r) => cell(r.byBucket[b], pre(r, b)) })) : []),
      { key: "received", label: L("รับชำระ", "Collected", "收款"), type: "number", right: true, width: 120, text: (r) => num(r.received), render: (r) => cell(r.received, pre(r), { cls: "font-semibold" }) },
      ...(kind === "branch" ? [
        { key: "refunds", label: L("คืน/ยกเลิก", "Returns/voids", "退款/作废"), type: "number", right: true, width: 100, text: (r: PivotRow) => num(r.refunds), render: (r: PivotRow) => r.refunds ? <span className="text-danger tnum">−{formatTHB(r.refunds, false)}</span> : money(0) },
        { key: "net", label: L("สุทธิ", "Net", "净额"), type: "number", right: true, width: 112, text: (r: PivotRow) => num(r.net), render: (r: PivotRow) => formatTHB(r.net, false) },
      ] as XCol<PivotRow>[] : []),
      { key: "fee", label: L("ค่าธรรมเนียม", "Fees", "手续费"), type: "number", right: true, width: 100, text: (r) => num(r.fee), render: (r) => money(r.fee) },
      { key: "share", label: L("สัดส่วน %", "Share %", "占比 %"), type: "number", right: true, width: 110, text: (r) => r.share.toFixed(2),
        render: (r) => <span className="inline-flex items-center gap-1.5 justify-end w-full"><span className="h-1.5 w-12 rounded-full bg-surface2 overflow-hidden"><span className="block h-full bg-brand/70" style={{ width: `${Math.min(100, r.share)}%` }} /></span><span className="tnum">{r.share.toFixed(1)}</span></span> },
      { key: "prev", label: `${L("ช่วงเทียบ", "Compared", "对比期")} (${p.cmpLabel})`, type: "number", right: true, width: 120, text: (r) => num(r.prev), render: (r) => money(r.prev) },
      { key: "delta", label: "Δ ฿", type: "number", right: true, width: 104, text: (r) => num(r.delta), render: (r) => <span className={`tnum ${r.delta >= 0 ? "text-ok" : "text-danger"}`}>{r.delta >= 0 ? "+" : "−"}{formatCompact(Math.abs(r.delta))}</span> },
      { key: "dpct", label: "Δ %", type: "number", right: true, width: 84, text: (r) => (r.deltaPct == null ? "" : r.deltaPct.toFixed(2)), render: (r) => <Delta d={r.deltaPct} /> },
      { key: "spark", label: L("แนวโน้มรายวัน", "Daily trend", "每日趋势"), width: 120, text: (r) => r.spark.map((x) => Math.round(x)).join(" "), render: (r) => <div className="w-full pt-1"><Sparkline values={r.spark} height={22} color={kind === "method" ? BUCKET_COLOR[r.key as Bucket] : undefined} /></div> },
    ];
  };
  const pivotTot = (v: PivotRow[]) => {
    const rec = sum(v, (r) => r.received), prev = sum(v, (r) => r.prev);
    return { key: L(`รวม ${v.length} รายการ`, `Total ${v.length}`, `合计 ${v.length}`), bills: formatInt(sum(v, (r) => r.bills)), received: formatTHB(rec, false), refunds: `−${formatTHB(sum(v, (r) => r.refunds), false)}`, net: formatTHB(sum(v, (r) => r.net), false),
      fee: formatTHB(sum(v, (r) => r.fee), false), share: `${sum(v, (r) => r.share).toFixed(1)}`, prev: formatTHB(prev, false), delta: `${rec - prev >= 0 ? "+" : "−"}${formatCompact(Math.abs(rec - prev))}`, dpct: prev > 0 ? <Delta d={((rec - prev) / prev) * 100} /> : "—",
      ...Object.fromEntries(usedBuckets.map((b) => [`b_${b}`, formatTHB(sum(v, (r) => r.byBucket[b]), false)])) };
  };

  // ── คอลัมน์: รายการรับเงิน ──
  const statusLabel = (s: LedgerRow["status"]) => ({ cash: L("เงินสดในลิ้นชัก", "Cash in drawer", "钱箱现金"), pending: L("รอเงินเข้า", "Awaiting settlement", "待到账"), partial_refund: L("คืนบางส่วน", "Partly refunded", "部分退款"), unknown: L("ไม่ระบุ", "Unspecified", "未注明") })[s];
  const statusTone = (s: LedgerRow["status"]) => ({ cash: "bg-ok/12 text-ok", pending: "bg-[#7950D8]/12 text-[#7950D8] dark:text-[#B9A3F0]", partial_refund: "bg-danger/12 text-danger", unknown: "bg-surface2 text-muted" })[s];
  const hm = (iso: string | null) => (iso ? new Date(+new Date(iso) + 7 * 3600_000).toISOString().slice(11, 16) : "");
  const ledCols: XCol<LedgerRow>[] = [
    { key: "day", label: L("วันที่", "Date", "日期"), type: "date", width: 92, text: (r) => r.day },
    { key: "time", label: L("เวลา", "Time", "时间"), width: 58, text: (r) => hm(r.time), render: (r) => r.time ? <span className="tnum">{hm(r.time)}</span> : <span className="text-muted/50" title={L("ระบบเดิมไม่มีเวลาขาย", "Legacy has no sale time", "旧系统无销售时间")}>—</span> },
    { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), width: 150, text: (r) => r.o.order_no, render: (r) => <button onClick={(e) => { e.stopPropagation(); p.onBill(r.o); }} className="font-mono text-[12px] text-brand hover:underline" translate="no" title={L("ดูที่มาของบิล", "Open bill trace", "查看单据来源")}>{r.o.order_no}</button> },
    { key: "src", label: L("แหล่ง", "Source", "来源"), width: 64, text: (r) => (r.source === "lark" ? "Lark" : "POS"), render: (r) => <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md font-semibold ${r.source === "lark" ? "bg-[#2BB8A6]/15 text-[#16877A] dark:text-[#5FD6C6]" : "bg-brand/12 text-brand"}`}>{r.source === "lark" ? "Lark" : "POS"}</span> },
    { key: "branch", label: L("สาขา", "Branch", "门店"), width: 160, text: (r) => p.branchName(r.branch) },
    { key: "ch", label: L("ช่องทาง", "Channel", "渠道"), width: 100, text: (r) => p.chanLabel(r.channel) },
    { key: "staff", label: L("พนักงาน", "Staff", "员工"), width: 110, text: (r) => (r.staff ? p.personName(r.staff) : "") },
    { key: "bucket", label: L("วิธีรับเงิน", "Method", "收款方式"), width: 120, text: (r) => p.bucketLabel(r.bucket), render: (r) => <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: BUCKET_COLOR[r.bucket] }} />{p.bucketLabel(r.bucket)}</span> },
    { key: "method", label: L("วิธีชำระ (ละเอียด)", "Method (detail)", "支付明细"), width: 120, hidden: true, text: (r) => p.payLabel(r.method) + (r.months ? ` ${r.months}m` : "") },
    { key: "bank", label: L("ธนาคาร", "Bank", "银行"), width: 84, text: (r) => r.acquirer ?? r.bank ?? "" },
    { key: "edc", label: L("เครื่อง EDC / TID", "EDC / TID", "EDC / TID"), width: 130, text: (r) => [r.termLabel, r.tid].filter(Boolean).join(" · "), render: (r) => <span className="font-mono text-[11.5px]" translate="no">{[r.termLabel, r.tid].filter(Boolean).join(" · ") || <span className="text-muted/50">—</span>}</span> },
    { key: "card", label: L("บัตร", "Card", "卡"), width: 104, text: (r) => [r.cardType, (r.o.payments?.find((x) => x.method === r.method) as { card_last4?: string } | undefined)?.card_last4 ? `••${(r.o.payments?.find((x) => x.method === r.method) as { card_last4?: string }).card_last4}` : null].filter(Boolean).join(" ") },
    { key: "ref", label: L("เลขอ้างอิง", "Reference", "参考号"), width: 130, text: (r) => r.ref ?? "", render: (r) => <span className="font-mono text-[11.5px]" translate="no">{r.ref ?? <span className="text-muted/50">—</span>}</span> },
    { key: "amount", label: L("ยอด", "Amount", "金额"), type: "number", right: true, width: 110, text: (r) => num(r.amount), render: (r) => <span className="font-semibold tnum">{formatTHB(r.amount, false)}</span> },
    { key: "fee", label: L("ค่าธรรมเนียม", "Fee", "手续费"), type: "number", right: true, width: 110, text: (r) => num(r.fee),
      render: (r) => r.feeKind === "none" ? <span className="text-muted/50">—</span> : r.feeKind === "unknown" ? <span className="text-muted/60" title={L("ยังไม่มีอัตรา MDR ของธนาคาร/บริการนี้", "No MDR rate for this bank/service yet", "该银行/服务尚无 MDR 费率")}>?</span>
        : <span className="tnum inline-flex items-center gap-1">{formatTHB(r.fee ?? 0, false)}{r.feeKind === "estimated" ? <span className="text-[9.5px] px-1 rounded bg-warn/15 text-warn">{L("ประมาณ", "est.", "估")}</span> : null}</span> },
    { key: "net", label: L("สุทธิหลังค่าธรรมเนียม", "Net of fee", "扣费后"), type: "number", right: true, width: 120, text: (r) => num(r.amount - (r.fee ?? 0)), render: (r) => <span className="tnum">{formatTHB(r.amount - (r.fee ?? 0), false)}</span> },
    { key: "status", label: L("สถานะ", "Status", "状态"), width: 120, text: (r) => statusLabel(r.status), render: (r) => <span className={`text-[11px] px-1.5 py-0.5 rounded-md ${statusTone(r.status)}`}>{statusLabel(r.status)}</span> },
  ];
  const ledTot = (v: LedgerRow[]) => ({ day: L(`${formatInt(v.length)} รายการ`, `${formatInt(v.length)} rows`, `${formatInt(v.length)} 条`), bill: L(`${formatInt(new Set(v.map((r) => r.o.id)).size)} บิล`, `${formatInt(new Set(v.map((r) => r.o.id)).size)} bills`, `${formatInt(new Set(v.map((r) => r.o.id)).size)} 单`),
    amount: formatTHB(sum(v, (r) => r.amount), false), fee: formatTHB(sum(v, (r) => r.fee), false), net: formatTHB(sum(v, (r) => r.amount - (r.fee ?? 0)), false) });

  // ── คอลัมน์: ค่าธรรมเนียมบัตร ──
  const feeCols: XCol<FeeRow>[] = [
    { key: "key", label: feeBy === "terminal" ? L("เครื่อง EDC", "Terminal", "终端") : feeBy === "bank" ? L("ธนาคารผู้รับบัตร", "Acquirer", "收单行") : L("ประเภทบัตร / บริการ", "Card type / service", "卡类型 / 服务"), width: 170, text: (r) => (r.key === "—" ? L("ไม่ระบุ", "Unspecified", "未注明") : r.key), render: (r) => <span className="font-medium" translate="no">{r.key === "—" ? <span className="text-muted">{L("ไม่ระบุ", "Unspecified", "未注明")}</span> : r.key}</span> },
    ...(feeBy === "terminal" ? [{ key: "acq", label: L("ธนาคาร", "Bank", "银行"), width: 90, text: (r: FeeRow) => r.acquirer ?? "" }] as XCol<FeeRow>[] : []),
    { key: "bills", label: L("บิล", "Bills", "单数"), type: "number", right: true, width: 70, text: (r) => String(r.bills), render: (r) => formatInt(r.bills) },
    { key: "amount", label: L("ยอดบัตร/QR", "Card/QR amount", "刷卡/二维码金额"), type: "number", right: true, width: 130, text: (r) => num(r.amount), render: (r) => cell(r.amount, { label: `${L("ค่าธรรมเนียม", "Fees", "手续费")} · ${r.key}`, feeKey: { by: feeBy, key: r.key } }, { cls: "font-semibold" }) },
    { key: "recorded", label: L("บันทึกจริง (POS)", "Recorded (POS)", "实记（POS）"), type: "number", right: true, width: 120, text: (r) => num(r.recorded), render: (r) => money(r.recorded) },
    { key: "estimated", label: L("ประมาณจาก MDR", "Estimated (MDR)", "按 MDR 估算"), type: "number", right: true, width: 120, text: (r) => num(r.estimated), render: (r) => money(r.estimated) },
    { key: "fee", label: L("ค่าธรรมเนียมรวม", "Total fees", "手续费合计"), type: "number", right: true, width: 120, text: (r) => num(r.fee), render: (r) => <span className="font-semibold tnum">{money(r.fee)}</span> },
    { key: "rate", label: L("อัตราเฉลี่ย %", "Eff. rate %", "平均费率 %"), type: "number", right: true, width: 100, text: (r) => (r.rate == null ? "" : r.rate.toFixed(3)), render: (r) => (r.rate == null || !r.fee ? <span className="text-muted/50">—</span> : <span className="tnum">{r.rate.toFixed(2)}%</span>) },
    { key: "unk", label: L("ยอดที่ยังไม่มีอัตรา", "Amount w/o rate", "无费率金额"), type: "number", right: true, width: 130, text: (r) => num(r.unknownAmt), render: (r) => r.unknownAmt ? <span className="text-warn tnum">{formatTHB(r.unknownAmt, false)}</span> : money(0) },
  ];
  const feeTot = (v: FeeRow[]) => ({ key: L(`รวม ${v.length}`, `Total ${v.length}`, `合计 ${v.length}`), bills: formatInt(sum(v, (r) => r.bills)), amount: formatTHB(sum(v, (r) => r.amount), false), recorded: formatTHB(sum(v, (r) => r.recorded), false),
    estimated: formatTHB(sum(v, (r) => r.estimated), false), fee: formatTHB(sum(v, (r) => r.fee), false), unk: formatTHB(sum(v, (r) => r.unknownAmt), false) });

  // ── Excel: คอลัมน์ชุดเดียวกับตาราง (ค่าดิบ) ──
  // ชนิดคอลัมน์ใน Excel ของแอป (รายการรับเงิน): เลขบิลเปิดบิลได้ · พนักงาน = ป้ายคน @ — ไฟล์ดาวน์โหลดไม่เปลี่ยน
  const ledHint = (c: { key: string }): Pick<ExcelCol<LedgerRow>, "type" | "ref"> => c.key === "bill" ? { type: "bill", ref: (r) => ({ s: r.source === "lark" ? "lark" : "pos", ...(r.source !== "lark" && r.o.client_uuid ? { u: r.o.client_uuid } : {}), d: r.day }) }
    : c.key === "staff" ? { type: "person", ref: (r) => personRefOf(r.staff) } : c.key === "branch" ? { type: "branch" } : {};
  const toExcel = <T,>(cols: XCol<T>[]): ExcelCol<T>[] => cols.filter((c) => c.key !== "spark").map((c) => ({ key: c.key, label: c.label, map: (r: T) => { const t = c.text(r); return c.type === "number" ? (t === "" ? "" : Number(t)) : t; }, ...((cols as unknown) === ledCols ? (ledHint(c) as Pick<ExcelCol<T>, "type" | "ref">) : {}) }));
  const sections: Record<FinTab, { title: string; hint: string; icon: React.ReactNode; build: () => { title: string; columns: ExcelCol<never>[]; rows: never[] } }> = {
    daily: { title: L("รับเงินรายวัน (วัน × สาขา)", "Daily collections (day × branch)", "每日收款（日 × 门店）"), icon: <CalendarDays size={15} />,
      hint: L("ทุกวิธีรับเงิน + ส่วนลด คืนเงิน VAT ค่าธรรมเนียม และเงินสดนับจริงตอนปิดกะ (POS) · กดตัวเลขเพื่อดูรายการ", "Every method + discounts, returns, VAT, fees and counted cash at shift close (POS) · click a number to see payments", "所有方式 + 折扣、退款、税、手续费及交班实点现金（POS）· 点击数字查看明细"),
      build: () => ({ title: L("รับเงินรายวัน", "Daily collections", "每日收款"), columns: toExcel(dailyCols) as ExcelCol<never>[], rows: daily as never[] }) },
    branch: { title: L("รายสาขา", "By branch", "按门店"), icon: <Store size={15} />, hint: L(`แยกวิธีรับเงิน · สัดส่วน · เทียบ${p.cmpLabel} (Δ ฿, %) · แนวโน้มรายวัน`, `By method · share · vs ${p.cmpLabel} (Δ ฿, %) · daily trend`, `按方式 · 占比 · 对比${p.cmpLabel}（Δ ฿、%）· 每日趋势`),
      build: () => ({ title: L("การเงินรายสาขา", "Finance by branch", "按门店财务"), columns: toExcel(pivotCols("branch")) as ExcelCol<never>[], rows: byBranch as never[] }) },
    channel: { title: L("รายช่องทาง", "By channel", "按渠道"), icon: <Network size={15} />, hint: L("หน้าร้าน · อีเว้นท์ · ออนไลน์/แพลตฟอร์ม (เงินเข้าตามรอบโอนของแพลตฟอร์ม)", "In-store · event · online/marketplace (paid out on their cycle)", "门店 · 活动 · 线上/平台（按平台周期打款）"),
      build: () => ({ title: L("การเงินรายช่องทาง", "Finance by channel", "按渠道财务"), columns: toExcel(pivotCols("channel")) as ExcelCol<never>[], rows: byChannel as never[] }) },
    method: { title: L("รายวิธีรับเงิน", "By payment method", "按收款方式"), icon: <Wallet size={15} />, hint: L("เงินสด · โอน · QR · บัตร · ออนไลน์ · ไม่ระบุ (ไม่ระบุ ≠ 0)", "Cash · transfer · QR · card · online · unspecified (≠ 0)", "现金 · 转账 · 二维码 · 刷卡 · 线上 · 未注明（≠ 0）"),
      build: () => ({ title: L("การเงินรายวิธีรับเงิน", "Finance by method", "按方式财务"), columns: toExcel(pivotCols("method")) as ExcelCol<never>[], rows: byMethod as never[] }) },
    ledger: { title: L("รายการรับเงิน", "Payment ledger", "收款明细"), icon: <ListOrdered size={15} />, hint: L("ทีละการชำระ · กดเลขบิลเพื่อดูที่มา · เลข TID มาสก์ (เต็มเฉพาะผู้จัดการ EDC) · ไม่มีชื่อลูกค้า", "One row per payment · click a bill to trace · TID masked (full for EDC managers) · no customer names", "每笔收款一行 · 点击单号查看来源 · TID 已遮蔽（EDC 管理员可见全号）· 不含客户姓名"),
      build: () => ({ title: L("รายการรับเงิน", "Payment ledger", "收款明细"), columns: toExcel(ledCols) as ExcelCol<never>[], rows: ledView as never[] }) },
    fees: { title: L("ค่าธรรมเนียมบัตร (EDC / MDR)", "Card fees (EDC / MDR)", "刷卡手续费（EDC / MDR）"), icon: <CreditCard size={15} />,
      hint: L("บันทึกจริงจากบิล POS ก่อน · ไม่มี → ประมาณจากอัตรา MDR ที่มีผล ณ วันขาย · ยังไม่มีอัตรา = ไม่ทราบ (ไม่ใช่ 0)", "Recorded on POS bills first · else estimated from the MDR rate effective on the sale day · no rate = unknown (not 0)", "优先取 POS 实记 · 否则按销售日有效 MDR 费率估算 · 无费率 = 未知（非 0）"),
      build: () => ({ title: L("ค่าธรรมเนียมบัตร", "Card fees", "刷卡手续费"), columns: toExcel(feeCols) as ExcelCol<never>[], rows: fees as never[] }) },
  };
  const sec = sections[tab];
  const exportNow = () => { const x = sec.build(); downloadExcel(stampFilename(`finance-${tab}`), x.columns, x.rows, x.title); };

  // ── กราฟของแต่ละแท็บ ──
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 } };
  const axis = { tick: { fontSize: 10.5, fill: "rgb(var(--c-muted))" } };
  const chart = () => {
    if (tab === "daily") {
      const m = new Map<string, Record<string, number | string>>();
      for (const r of daily) { const x = m.get(r.day) ?? { day: r.day }; for (const b of usedBuckets) x[b] = ((x[b] as number) ?? 0) + r.byBucket[b]; x.refunds = ((x.refunds as number) ?? 0) - r.refunds; m.set(r.day, x); }
      const data = [...m.values()].sort((a, b) => String(a.day).localeCompare(String(b.day)));
      return <ResponsiveContainer><BarChart data={data} margin={{ left: 0, right: 8, top: 6 }} onClick={(e: { activeLabel?: string }) => { if (e?.activeLabel) toLedger({ label: String(e.activeLabel), day: String(e.activeLabel) }); }}>
        <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" /><XAxis dataKey="day" {...axis} tickFormatter={(s: string) => s.slice(5)} minTickGap={14} /><YAxis {...axis} tickFormatter={(n: number) => formatCompact(n)} width={52} />
        <Tooltip {...tip} formatter={(v: number, n: string) => [formatTHB(v, false), n === "refunds" ? L("คืน/ยกเลิก", "Returns", "退款") : p.bucketLabel(n)]} /><Legend wrapperStyle={{ fontSize: 11 }} formatter={(n: string) => (n === "refunds" ? L("คืน/ยกเลิก", "Returns", "退款") : p.bucketLabel(n))} />
        {usedBuckets.map((b) => <Bar key={b} dataKey={b} stackId="a" fill={BUCKET_COLOR[b]} className="cursor-pointer" />)}<Bar dataKey="refunds" stackId="a" fill="#EF4444" fillOpacity={0.7} />
      </BarChart></ResponsiveContainer>;
    }
    if (tab === "fees") {
      const data = fees.slice(0, 15).map((f) => ({ k: f.key === "—" ? L("ไม่ระบุ", "Unspecified", "未注明") : f.key, raw: f.key, recorded: r2(f.recorded), estimated: r2(f.estimated), amount: r2(f.amount) }));
      return <ResponsiveContainer><BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }} onClick={(e: { activePayload?: { payload: { raw: string } }[] }) => { const k = e?.activePayload?.[0]?.payload.raw; if (k) toLedger({ label: k, feeKey: { by: feeBy, key: k } }); }}>
        <CartesianGrid horizontal={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" /><XAxis type="number" {...axis} tickFormatter={(n: number) => formatCompact(n)} /><YAxis type="category" dataKey="k" {...axis} width={110} interval={0} />
        <Tooltip {...tip} formatter={(v: number, n: string) => [formatTHB(v, false), ({ amount: L("ยอดบัตร/QR", "Amount", "金额"), recorded: L("บันทึกจริง", "Recorded", "实记"), estimated: L("ประมาณ", "Estimated", "估算") } as Record<string, string>)[n] ?? n]} />
        <Bar dataKey="amount" fill="#7950D8" fillOpacity={0.35} className="cursor-pointer" /><Bar dataKey="recorded" stackId="f" fill="#7950D8" /><Bar dataKey="estimated" stackId="f" fill="#F59E0B" />
      </BarChart></ResponsiveContainer>;
    }
    const list = tab === "branch" ? byBranch : tab === "channel" ? byChannel : byMethod;
    const lab = (k: string) => (tab === "branch" ? p.branchName(k) : tab === "channel" ? p.chanLabel(k) : p.bucketLabel(k));
    const data = list.slice(0, 20).map((x) => ({ k: lab(x.key), raw: x.key, received: r2(x.received), prev: r2(x.prev) }));
    return <ResponsiveContainer><BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }} onClick={(e: { activePayload?: { payload: { raw: string; k: string } }[] }) => { const x = e?.activePayload?.[0]?.payload; if (x) toLedger({ label: x.k, ...(tab === "branch" ? { branch: x.raw } : tab === "channel" ? { channel: x.raw } : { bucket: x.raw as Bucket }) }); }}>
      <CartesianGrid horizontal={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" /><XAxis type="number" {...axis} tickFormatter={(n: number) => formatCompact(n)} /><YAxis type="category" dataKey="k" {...axis} width={150} interval={0} />
      <Tooltip {...tip} formatter={(v: number, n: string) => [formatTHB(v, false), n === "prev" ? `${L("ช่วงเทียบ", "Compared", "对比期")} (${p.cmpLabel})` : L("รับชำระ", "Collected", "收款")]} />
      <Legend wrapperStyle={{ fontSize: 11 }} formatter={(n: string) => (n === "prev" ? `${L("ช่วงเทียบ", "Compared", "对比期")} (${p.cmpLabel})` : L("รับชำระ", "Collected", "收款"))} />
      <Bar dataKey="received" fill="#7950D8" radius={[0, 4, 4, 0]} className="cursor-pointer" /><Bar dataKey="prev" fill="#94A3B8" fillOpacity={0.5} radius={[0, 4, 4, 0]} />
    </BarChart></ResponsiveContainer>;
  };

  // กราฟแนวนอน: สูงตามจำนวนแถว (ชื่อสาขาไม่ทับกัน) · สูงสุด 20 แถว
  const chartN = tab === "fees" ? Math.min(15, fees.length) : tab === "branch" ? Math.min(20, byBranch.length) : tab === "channel" ? byChannel.length : byMethod.length;
  const chartH = tab === "daily" ? 360 : Math.max(240, chartN * 44 + 60);
  const tabs: { value: FinTab; label: React.ReactNode }[] = [
    { value: "daily", label: L("รายวัน", "Daily", "每日") }, { value: "branch", label: L("สาขา", "Branch", "门店") }, { value: "channel", label: L("ช่องทาง", "Channel", "渠道") },
    { value: "method", label: L("วิธีรับเงิน", "Method", "方式") }, { value: "ledger", label: L("รายการรับเงิน", "Ledger", "明细") }, { value: "fees", label: L("ค่าธรรมเนียมบัตร", "Card fees", "手续费") },
  ];
  const empty = <p className="py-10 text-center text-sm text-muted">{p.loading ? L("กำลังโหลด…", "Loading…", "加载中…") : L("ไม่มีข้อมูลในช่วงนี้", "No data in this period", "此期间无数据")}</p>;
  const rowDrillDaily = (r: DailyRow) => p.onDrill(`${r.day} · ${p.branchName(r.branch)}`, (x) => x.day === r.day && x.branch === r.branch, [{ dim: "day", value: r.day, label: r.day }, ...(r.branch.startsWith("lark:") ? [] : [{ dim: "branch" as const, value: r.branch, label: p.branchName(r.branch) }])]);
  const rowDrillPivot = (kind: "branch" | "channel" | "method") => (r: PivotRow) => kind === "branch" ? p.onDrill(p.branchName(r.key), (x) => x.branch === r.key, r.key.startsWith("lark:") ? [] : [{ dim: "branch", value: r.key, label: p.branchName(r.key) }])
    : kind === "channel" ? p.onDrill(p.chanLabel(r.key), (x) => x.channel === r.key, [{ dim: "channel", value: r.key, label: p.chanLabel(r.key) }]) : p.onDrill(p.bucketLabel(r.key), (x) => x.bucket === r.key);

  return (
    <div data-guide="fin-tables" className="rounded-[22px] border border-line bg-surface shadow-card overflow-hidden">
      <div className="px-3 sm:px-4 pt-3 pb-2 border-b border-line space-y-2">
        <div data-guide="fin-table-tabs" className="overflow-x-auto -mx-1 px-1"><div className="w-max"><Segmented size="sm" value={tab} onChange={p.onTab} options={tabs} /></div></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 mr-auto">
            <p className="font-semibold text-[14px] flex items-center gap-1.5"><span className="text-muted">{sec.icon}</span>{sec.title}</p>
            <p className="text-[11.5px] text-muted">{sec.hint}</p>
          </div>
          {tab === "fees" ? <Segmented size="sm" value={feeBy} onChange={setFeeBy} options={[{ value: "bank", label: L("ธนาคาร", "Bank", "银行") }, { value: "terminal", label: L("เครื่อง", "Terminal", "终端") }, { value: "card", label: L("ประเภทบัตร", "Card type", "卡类型") }]} /> : null}
          {tab !== "ledger" ? <span data-guide="fin-table-chart"><Segmented size="sm" value={mode} onChange={p.onMode} options={[{ value: "table", label: <span className="inline-flex items-center gap-1"><Table2 size={13} />{L("ตาราง", "Table", "表格")}</span> }, { value: "chart", label: <span className="inline-flex items-center gap-1"><BarChart3 size={13} />{L("กราฟ", "Chart", "图表")}</span> }]} /></span> : null}
          <button data-guide="fin-table-excel" onClick={exportNow} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 hover:border-ink/40"><Download size={13} />Excel</button>
          <OpenInSheetButton size="sm" source="/admin/finance" build={() => sec.build() as never} disabled={p.loading} />
        </div>
        {tab === "fees" && p.edcLoaded && !p.rates.length ? (
          <p className="text-[11.5px] rounded-xl bg-warn/10 border border-warn/25 px-3 py-2 flex gap-2"><Info size={14} className="mt-0.5 shrink-0 text-warn" />
            <span>{L("ยังไม่ได้ตั้งอัตรา MDR — ค่าธรรมเนียมแสดงเฉพาะที่บิล POS บันทึกจริง ยอดบัตร/QR ที่เหลือเป็น “ไม่ทราบ” · ตั้งอัตราได้ที่ หน้ารับชำระ → อัตรา MDR", "No MDR rates set — only fees recorded on POS bills are shown; other card/QR amounts are “unknown” · set rates in Payments → MDR rates", "尚未设置 MDR 费率 — 仅显示 POS 单据实记手续费，其余刷卡/二维码金额为“未知” · 在收款页 → MDR 费率中设置")}
              {" "}<a href="/admin/payments" className="text-brand underline">{L("ไปตั้งอัตรา", "Set rates", "去设置")}</a></span></p>
        ) : null}
        {tab === "ledger" && preset ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <span className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-full bg-brand/12 text-brand"><Filter size={11} /><b className="font-semibold" translate="no">{preset.label}</b>
              <button onClick={() => setPreset(null)} className="h-4 w-4 grid place-items-center rounded-full hover:bg-brand/20" aria-label="clear"><X size={10} /></button></span>
            <span className="text-muted">{L(`${formatInt(ledView.length)} จาก ${formatInt(led.length)} รายการ`, `${formatInt(ledView.length)} of ${formatInt(led.length)} payments`, `${formatInt(ledView.length)} / ${formatInt(led.length)} 条`)}</span>
          </div>
        ) : null}
      </div>
      <div className="p-2 sm:p-3">
        {mode === "chart" && tab !== "ledger" ? <div style={{ height: chartH }}>{chart()}</div>
          : tab === "daily" ? <XTable key="daily" guide="fin-table-daily" rows={daily} cols={dailyCols} rowKey={(r) => r.key} onRow={rowDrillDaily} totals={dailyTot} pageSize={300} empty={empty} />
          : tab === "branch" ? <XTable key="branch" rows={byBranch} cols={pivotCols("branch")} rowKey={(r) => r.key} onRow={rowDrillPivot("branch")} totals={pivotTot} empty={empty} />
          : tab === "channel" ? <XTable key="channel" rows={byChannel} cols={pivotCols("channel")} rowKey={(r) => r.key || "_"} onRow={rowDrillPivot("channel")} totals={pivotTot} empty={empty} />
          : tab === "method" ? <XTable key="method" rows={byMethod} cols={pivotCols("method")} rowKey={(r) => r.key} onRow={rowDrillPivot("method")} totals={pivotTot} empty={empty} />
          : tab === "ledger" ? <XTable key={`ledger-${preset?.label ?? ""}`} guide="fin-table-ledger" rows={ledView} cols={ledCols} rowKey={(r) => r.id} onRow={(r) => p.onBill(r.o)} totals={ledTot} pageSize={200} empty={empty}
              ctx={(r) => [{ header: r.o.order_no }, { label: L("ดูที่มาของบิล", "Open bill trace", "查看单据来源"), onClick: () => p.onBill(r.o) }, { label: L("รายการของวันนี้ทั้งหมด", "All payments this day", "当天全部收款"), onClick: () => setPreset({ label: r.day, day: r.day }) }, { label: L("รายการของสาขานี้ทั้งหมด", "All payments of this branch", "该门店全部收款"), onClick: () => setPreset({ label: p.branchName(r.branch), branch: r.branch }) }]} />
          : <XTable key={`fees-${feeBy}`} rows={fees} cols={feeCols} rowKey={(r) => r.key} onRow={(r) => toLedger({ label: `${L("ค่าธรรมเนียม", "Fees", "手续费")} · ${r.key}`, feeKey: { by: feeBy, key: r.key } })} totals={feeTot} empty={empty} />}
      </div>
    </div>
  );
}
