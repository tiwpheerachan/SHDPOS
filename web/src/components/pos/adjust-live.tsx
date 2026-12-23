"use client";
// ปรับสต๊อก (โหมดจริง · /api/pos/adjustments · 0078 · UAT F051) — ขอปรับ → ผู้อนุมัติคนอื่นอนุมัติ → ปรับสต๊อกครั้งเดียว
//   หน้าตา: ตารางเต็มจอแบบหลังบ้าน (StockGrid) · ชิปสถานะพร้อมตัวเลข · คลิกแถว = รายละเอียดใบ · ปุ่มอนุมัติ/ไม่อนุมัติติดขวา · Excel
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { SlidersHorizontal, Search, Plus, Trash2, CheckCircle2, XCircle, Send, ScanLine, FileText, Clock, Ban, Wallet, Copy, Eye, Minus } from "lucide-react";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listProducts, stockForBranch } from "@/lib/data/repo";
import type { Product, StockLevel } from "@/lib/types";
import { Button, Input, Select, Table, Th, Td, Badge, Modal, Field, Segmented, Drawer, DetailRow } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StockGrid, StockKpis, ChipGroup, type SCol } from "@/components/pos/stock-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { can } from "@/lib/permissions";
import { ShareRequestButton } from "@/components/chat/share-request";
import { formatTHB, formatInt } from "@/lib/money";
import { uuidv4 } from "@/lib/uuid";
import { useL } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";

type Reason = "damage" | "lost" | "expired" | "internal_use" | "found" | "correction";
const REASONS = (): { code: Reason; label: string; dir: -1 | 1 | 0; hint: string }[] => [
  { code: "damage", label: tr("ของเสีย / ชำรุด", "Damaged / defective", "损坏 / 故障"), dir: -1, hint: tr("ตัดออก · SN เป็นสถานะชำรุด", "Deduct · SN marked damaged", "扣减 · SN 标记为损坏") },
  { code: "lost", label: tr("สูญหาย", "Lost", "丢失"), dir: -1, hint: tr("ตัดออก · SN เป็นสถานะหาย", "Deduct · SN marked lost", "扣减 · SN 标记为丢失") },
  { code: "expired", label: tr("หมดอายุ / เสื่อมสภาพ", "Expired / deteriorated", "过期 / 变质"), dir: -1, hint: tr("ตัดออก", "Deduct", "扣减") },
  { code: "internal_use", label: tr("ใช้ภายใน / ตัวโชว์", "Internal use / display unit", "内部使用 / 展示机"), dir: -1, hint: tr("ตัดออก · ต้องอธิบาย", "Deduct · note required", "扣减 · 需说明") },
  { code: "found", label: tr("พบสินค้าเพิ่ม", "Found extra stock", "发现多余库存"), dir: 1, hint: tr("เพิ่มเข้า (สินค้า SN ใช้การรับเข้า)", "Add (SN products use goods receipt)", "增加（SN 商品请使用入库）") },
  { code: "correction", label: tr("แก้ยอดผิด", "Correct wrong count", "更正错误数量"), dir: 0, hint: tr("เพิ่ม/ลด · ต้องอธิบาย", "Add/deduct · note required", "增加/扣减 · 需说明") },
];
const reasonLabel = (c: string) => REASONS().find((r) => r.code === c)?.label ?? c;
type Line = { product: Product; qty: string; serials: string };
type Adj = { id: string; adj_no: string; reason_code: string; note: string | null; status: "pending" | "approved" | "rejected" | "cancelled"; lines: { sku: string; name: string; delta: number; value: number; serials: string[] }[];
  total_value: number; requested_by: string; requested_at: string; decided_by: string | null; decided_at: string | null; decision_note: string | null };
const STATUS = (): Record<Adj["status"], { label: string; tone: "warn" | "ok" | "danger" | "neutral" }> => ({ pending: { label: tr("รออนุมัติ", "Pending approval", "待审批"), tone: "warn" }, approved: { label: tr("อนุมัติแล้ว", "Approved", "已批准"), tone: "ok" }, rejected: { label: tr("ไม่อนุมัติ", "Rejected", "未批准"), tone: "danger" }, cancelled: { label: tr("ยกเลิก", "Cancelled", "已取消"), tone: "neutral" } });
const STATUS_CLS: Record<Adj["status"], string> = { pending: "bg-warn/15 text-warn", approved: "bg-ok/12 text-ok", rejected: "bg-danger/10 text-danger", cancelled: "bg-surface2 text-muted" };
const when = (s: string | null) => (s ? new Date(s).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
type Filter = "pending" | "all" | "approved" | "rejected" | "cancelled";
const sumDelta = (a: Adj) => a.lines.reduce((s, l) => s + Number(l.delta || 0), 0);
const signed = (n: number) => (n > 0 ? `+${formatInt(n)}` : formatInt(n));

export function AdjustLive() {
  const L = useL();
  const { employee, branchId } = useSession();
  const toast = useToast();
  const [tab, setTab] = useState<"new" | "list">("new");
  const [products, setProducts] = useState<Product[]>([]), [stock, setStock] = useState<Map<string, StockLevel>>(new Map());
  const [reason, setReason] = useState<Reason>("damage"), [note, setNote] = useState(""), [lines, setLines] = useState<Line[]>([]), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  const [list, setList] = useState<Adj[] | null>(null), [names, setNames] = useState<Record<string, string>>({}), [me, setMe] = useState(""), [owLinked, setOwLinked] = useState(false), [filter, setFilter] = useState<Filter>("pending");
  const [decide, setDecide] = useState<{ a: Adj; approve: boolean } | null>(null), [decideNote, setDecideNote] = useState("");
  const [open, setOpen] = useState<Adj | null>(null);
  const apiStatus = filter === "pending" ? "pending" : "all";

  const loadList = useCallback(async () => {
    if (!branchId) return;
    const r = await fetch(`/api/pos/adjustments?branch_id=${branchId}&status=${apiStatus}`, { cache: "no-store" }); const j = await r.json();
    if (!r.ok) { toast.push({ tone: "danger", title: L("โหลดใบขอปรับไม่สำเร็จ", "Failed to load adjustment requests", "加载调整申请失败"), body: j.error }); setList([]); return; }
    setList(j.adjustments); setNames(j.names); setMe(j.me); setOwLinked(j.ow_linked);
  }, [branchId, apiStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => { if (branchId) void Promise.all([listProducts(), stockForBranch(branchId)]).then(([p, s]) => { setProducts(p.filter((x) => x.is_stocked && /^[0-9a-f-]{36}$/i.test(x.id))); setStock(s); }); }, [branchId]);

  const r = REASONS().find((x) => x.code === reason)!;
  const picks = useMemo(() => { const t = q.trim().toLowerCase(); return t ? products.filter((p) => p.sku.toLowerCase().includes(t) || p.name_th.toLowerCase().includes(t) || (p.barcodes ?? []).some((b) => b.toLowerCase() === t)).slice(0, 8) : []; }, [q, products]);
  const delta = (l: Line) => { const n = Number(l.qty); if (!Number.isFinite(n) || n === 0) return 0; return r.dir === 0 ? n : r.dir * Math.abs(n); };
  const total = lines.reduce((s, l) => s + delta(l) * Number(l.product.cost ?? 0), 0);
  const totalUnits = lines.reduce((s, l) => s + delta(l), 0);
  const pendingCount = (list ?? []).filter((a) => a.status === "pending").length;
  const statusCount = useMemo(() => { const m: Record<string, number> = {}; for (const a of list ?? []) m[a.status] = (m[a.status] ?? 0) + 1; return m; }, [list]);
  const shownList = useMemo(() => (list ?? []).filter((a) => filter === "pending" || filter === "all" ? true : a.status === filter), [list, filter]);
  const addPick = (p: Product) => { if (lines.some((l) => l.product.id === p.id)) return; setLines([...lines, { product: p, qty: "", serials: "" }]); setQ(""); };

  async function submit() {
    setBusy(true);
    try {
      const res = await fetch("/api/pos/adjustments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", branch_id: branchId, client_uuid: uuidv4(), reason_code: reason, note,
        lines: lines.map((l) => ({ product_id: l.product.id, delta: delta(l), serials: l.product.track_serial ? l.serials.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean) : [] })) }) });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: L(`ส่งขอปรับ ${j.adj_no} แล้ว — รอผู้มีสิทธิ์อนุมัติ`, `Request ${j.adj_no} sent — awaiting approval`, `已提交调整申请 ${j.adj_no} — 等待审批`), body: L("สต๊อกจะเปลี่ยนหลังอนุมัติเท่านั้น", "Stock changes only after approval", "审批后才会变更库存") });
      setLines([]); setNote(""); setTab("list"); setFilter("pending"); await loadList();
    } catch (e) { toast.push({ tone: "danger", title: L("ส่งขอปรับไม่สำเร็จ", "Failed to send request", "提交调整申请失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  async function act(action: "approve" | "reject" | "cancel", a: Adj, n?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/pos/adjustments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id: a.id, note: n }) });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: action === "approve" ? L(`อนุมัติ ${a.adj_no} — ปรับสต๊อกแล้ว`, `Approved ${a.adj_no} — stock adjusted`, `已批准 ${a.adj_no} — 库存已调整`) : action === "reject" ? L(`ไม่อนุมัติ ${a.adj_no}`, `Rejected ${a.adj_no}`, `未批准 ${a.adj_no}`) : L(`ยกเลิก ${a.adj_no}`, `Cancelled ${a.adj_no}`, `已取消 ${a.adj_no}`) });
      setDecide(null); setDecideNote(""); setOpen(null); await loadList();
      if (action === "approve") { try { await (await import("@/lib/offline/refresh")).refreshBranchSnapshot(); } catch { /* */ } }
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Action failed", "操作失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  if (!employee || !branchId) return null;
  const canReq = can(employee, "inventory.adjust"), canApprove = can(employee, "inventory.adjust_approve");

  /** ปุ่มตัดสิน (อนุมัติ/ไม่อนุมัติ/ยกเลิก) — กติกาเดิม: ผู้ขออนุมัติเองไม่ได้ */
  const decideButtons = (a: Adj) => (
    <span className="flex items-center gap-1 flex-wrap">
      {a.status === "pending" && canApprove && a.requested_by !== me ? <>
        <Button data-guide="posx-adjust-approve" size="sm" variant="ok" className="!h-9" onClick={() => { setDecide({ a, approve: true }); setDecideNote(""); }}><CheckCircle2 size={14} /> {L("อนุมัติ", "Approve", "批准")}</Button>
        <Button size="sm" variant="ghost" className="!h-9 !w-9 !px-0" aria-label={L("ไม่อนุมัติ", "Reject", "不批准")} title={L("ไม่อนุมัติ", "Reject", "不批准")} onClick={() => { setDecide({ a, approve: false }); setDecideNote(""); }}><XCircle size={15} /></Button></> : null}
      {a.status === "pending" && a.requested_by === me ? <Button size="sm" variant="ghost" className="!h-9" loading={busy} onClick={() => void act("cancel", a)}>{L("ยกเลิก", "Cancel", "取消")}</Button> : null}
      {a.status === "pending" && a.requested_by === me && canApprove ? <span className="text-[10px] text-muted">{L("ให้คนอื่นอนุมัติ", "Needs another approver", "需由他人审批")}</span> : null}
      {a.status !== "pending" ? <span className="text-[11px] text-muted truncate">{a.decided_by && a.status !== "cancelled" ? `${names[a.decided_by] ?? "—"} · ${when(a.decided_at)}` : "—"}</span> : null}
    </span>
  );

  const listCols: SCol<Adj>[] = [
    { key: "no", label: L("เลขที่", "No.", "编号"), w: 132, text: (a) => a.adj_no, render: (a) => <span className="font-mono text-[11.5px] font-medium" translate="no">{a.adj_no}</span>,
      total: <span className="font-normal text-muted">{L(`${shownList.length} ใบ`, `${shownList.length} requests`, `${shownList.length} 单`)}</span> },
    { key: "at", label: L("ขอเมื่อ", "Requested", "申请时间"), w: 112, type: "date", text: (a) => a.requested_at.slice(0, 16).replace("T", " "), render: (a) => <span className="text-muted">{when(a.requested_at)}</span> },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 100, text: (a) => STATUS()[a.status].label, render: (a) => <span className={clsx("px-2 py-0.5 rounded-full text-[11px] font-medium", STATUS_CLS[a.status])}>{STATUS()[a.status].label}</span> },
    { key: "reason", label: L("เหตุผล", "Reason", "原因"), w: 124, text: (a) => reasonLabel(a.reason_code) },
    { key: "note", label: L("หมายเหตุ", "Note", "备注"), w: 140, text: (a) => a.note ?? "", render: (a) => <span className="text-muted">{a.note || "—"}</span> },
    { key: "items", label: L("รายการ", "Items", "项目"), w: 200, text: (a) => a.lines.map((l) => `${l.sku} ${l.delta > 0 ? "+" : ""}${l.delta}`).join(" · "),
      render: (a) => <span translate="no" className="inline-flex gap-1 min-w-0">{a.lines.slice(0, 3).map((l, i) => <span key={i} className={clsx("px-1.5 rounded text-[11px] font-mono", l.delta < 0 ? "bg-danger/8 text-danger" : "bg-ok/10 text-ok")}>{l.sku} {l.delta > 0 ? "+" : ""}{l.delta}</span>)}{a.lines.length > 3 ? <span className="text-[11px] text-muted">+{a.lines.length - 3}</span> : null}</span> },
    { key: "units", label: L("ชิ้น ±", "Units ±", "件数 ±"), w: 76, type: "number", right: true, text: (a) => String(sumDelta(a)), render: (a) => <b className={sumDelta(a) < 0 ? "text-danger" : "text-ok"}>{signed(sumDelta(a))}</b>, total: signed(shownList.reduce((s, a) => s + sumDelta(a), 0)) },
    { key: "value", label: L("มูลค่า (ทุน)", "Value (cost)", "金额（成本）"), w: 104, type: "number", right: true, text: (a) => String(Number(a.total_value)), render: (a) => <span className={Number(a.total_value) < 0 ? "text-danger" : "text-ok"}>{formatTHB(Number(a.total_value))}</span>, total: formatTHB(shownList.reduce((s, a) => s + Number(a.total_value || 0), 0)) },
    { key: "by", label: L("ผู้ขอ", "Requester", "申请人"), w: 108, text: (a) => names[a.requested_by] ?? "" },
    { key: "decided", label: L("ผู้ตัดสิน", "Decided by", "审批人"), w: 120, text: (a) => (a.decided_by && a.status !== "cancelled" ? names[a.decided_by] ?? "" : "") },
    { key: "dnote", label: L("เหตุผลตัดสิน", "Decision note", "审批意见"), w: 150, text: (a) => a.decision_note ?? "" },
  ];
  const listActions = (a: Adj): CtxItem[] => [
    { header: a.adj_no },
    { label: L("ดูรายละเอียด", "View details", "查看详情"), icon: <Eye size={13} />, hint: L("คลิกแถว", "click row", "点击行"), onClick: () => setOpen(a) },
    { label: L("คัดลอกเลขที่", "Copy number", "复制编号"), icon: <Copy size={13} />, onClick: () => void copyText(a.adj_no) },
    ...(a.status === "pending" && canApprove && a.requested_by !== me ? ["sep" as const,
      { label: L("อนุมัติ", "Approve", "批准"), icon: <CheckCircle2 size={13} />, onClick: () => { setDecide({ a, approve: true }); setDecideNote(""); } },
      { label: L("ไม่อนุมัติ", "Reject", "不批准"), icon: <XCircle size={13} />, danger: true, onClick: () => { setDecide({ a, approve: false }); setDecideNote(""); } }] : []),
    ...(a.status === "pending" && a.requested_by === me ? ["sep" as const, { label: L("ยกเลิกใบขอ", "Cancel request", "取消申请"), icon: <Ban size={13} />, danger: true, onClick: () => void act("cancel", a) }] : []),
  ];

  const approvedValue = (list ?? []).filter((a) => a.status === "approved").reduce((s, a) => s + Number(a.total_value || 0), 0);

  return (
    <PosPage title={L("ปรับสต๊อก", "Stock adjustment", "库存调整")} icon={<SlidersHorizontal size={18} />}
      actions={<span data-guide="posx-adjust-tabs" className="inline-flex"><Segmented value={tab} onChange={setTab} options={[{ value: "new", label: L("ขอปรับ", "Request", "申请调整") }, { value: "list", label: <span>{L("ใบขอปรับ", "Requests", "调整申请单")}{pendingCount ? <span className="ml-1 text-[10px] px-1.5 rounded-full bg-warn/20 text-warn">{pendingCount}</span> : null}</span> }]} /></span>}>
      <div className="px-4 sm:px-6 py-4 space-y-3">
        {owLinked ? <p className="rounded-xl border border-info/30 bg-info/5 px-4 py-3 text-[12.5px]">{L("สาขานี้ใช้สต๊อกจากคลังกลาง OneWarehouse — ปรับยอดที่ OneWarehouse (POS ไม่แก้ยอดเอง)", "This branch uses OneWarehouse central stock — adjust in OneWarehouse (POS does not change it)", "本门店使用 OneWarehouse 中央仓库存 — 请在 OneWarehouse 调整（POS 不自行修改）")}</p> : null}
        {tab === "new" ? (
          !canReq ? <p className="text-sm text-muted">{L("ไม่มีสิทธิ์ขอปรับสต๊อก", "No permission to request stock adjustment", "无权申请库存调整")}</p> : (
            <div className="space-y-3">
              {/* แถบหัวใบขอ: เหตุผล · หมายเหตุ · มูลค่า · ส่ง */}
              <div className="rounded-2xl border border-line bg-surface p-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[240px_minmax(0,1fr)_220px_auto] items-end">
                <Field label={L("เหตุผล *", "Reason *", "原因 *")}><Select data-guide="posx-adjust-reason" value={reason} onChange={(e) => setReason(e.target.value as Reason)}>{REASONS().map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}</Select></Field>
                <Field label={reason === "correction" || reason === "internal_use" ? L("หมายเหตุ *", "Note *", "备注 *") : L("หมายเหตุ", "Note", "备注")}><Input data-guide="posx-adjust-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={L("เช่น ตกแตกระหว่างจัดเรียง", "e.g. dropped while shelving", "例如：上架时摔坏")} /></Field>
                <div className="rounded-xl bg-surface2 px-3 h-10 text-sm flex items-center justify-between gap-2"><span className="text-muted text-[12px]">{L("มูลค่าที่ปรับ (ต้นทุน)", "Adjusted value (cost)", "调整金额（成本）")}</span><b className={`tnum ${total < 0 ? "text-danger" : total > 0 ? "text-ok" : ""}`}>{total > 0 ? "+" : ""}{formatTHB(total)}</b></div>
                <Button data-guide="posx-adjust-submit" variant="primary" className="h-10" loading={busy} disabled={!lines.length || lines.some((l) => !delta(l))} onClick={() => void submit()}><Send size={15} /> {L("ส่งขออนุมัติ", "Submit for approval", "提交审批")}</Button>
                <p className="text-[11px] text-muted sm:col-span-2 lg:col-span-4"><b className={r.dir < 0 ? "text-danger" : r.dir > 0 ? "text-ok" : ""}>{r.hint}</b> · {L("สต๊อกยังไม่เปลี่ยนจนกว่าหัวหน้า/ผู้มีสิทธิ์ (ไม่ใช่ผู้ขอ) จะอนุมัติ · ระบบกันสต๊อกติดลบทั้งตอนขอและตอนอนุมัติ", "Stock does not change until a supervisor/approver (not the requester) approves · Negative stock is blocked at request and approval", "在主管/有权限者（非申请人）批准前库存不变 · 申请和审批时均防止负库存")}</p>
              </div>
              <div data-guide="posx-adjust-search" className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && picks[0]) { e.preventDefault(); addPick(picks[0]); } }} placeholder={L("ค้นหา SKU / ชื่อสินค้า / บาร์โค้ด เพื่อเพิ่มรายการ", "Search SKU / product name / barcode to add", "搜索 SKU / 商品名称 / 条码以添加")} className="pl-9 h-10" /></div>
              {picks.length ? <div data-guide="posx-adjust-picks" className="card divide-y divide-line">{picks.map((p) => (
                <button key={p.id} disabled={lines.some((l) => l.product.id === p.id)} onClick={() => addPick(p)} className="w-full text-left px-3 py-2.5 text-sm flex items-center gap-2 hover:bg-surface2 disabled:opacity-40">
                  <Plus size={14} className="text-brand" /><span className="font-mono text-xs text-muted" translate="no">{p.sku}</span><span className="truncate" translate="no">{p.name_th}</span>{p.track_serial ? <Badge tone="neutral">SN</Badge> : null}<span className="ml-auto text-xs text-muted shrink-0">{L("คงเหลือ", "On hand", "库存")} {stock.get(p.id)?.qty_on_hand ?? 0}</span>
                </button>))}</div> : null}
              <div data-guide="posx-adjust-lines" className="overflow-x-auto rounded-xl border border-line bg-surface">
                <table className="w-full border-separate border-spacing-0 text-[12.5px]" style={{ minWidth: 760 }}>
                  <thead><tr style={{ height: 36 }} className="text-white text-[11.5px]">
                    <th className="bg-brand w-9 text-white/60 text-[10px] font-normal">#</th>
                    <th className="bg-brand text-left px-2 font-semibold w-32">SKU</th>
                    <th className="bg-brand text-left px-2 font-semibold">{L("สินค้า", "Product", "商品")}</th>
                    <th className="bg-brand text-right px-2 font-semibold w-20">{L("คงเหลือ", "On hand", "库存")}</th>
                    <th className={clsx("text-center px-2 font-semibold w-44", r.dir < 0 ? "bg-danger" : r.dir > 0 ? "bg-ok" : "bg-warn")}>{r.dir === -1 ? L("จำนวนที่ลด", "Qty to deduct", "扣减数量") : r.dir === 1 ? L("จำนวนที่เพิ่ม", "Qty to add", "增加数量") : L("+เพิ่ม / −ลด", "+add / −deduct", "+增加 / −扣减")}</th>
                    <th className="bg-brand text-right px-2 font-semibold w-20">{L("หลังปรับ", "After", "调整后")}</th>
                    <th className="bg-brand text-right px-2 font-semibold w-28">{L("มูลค่า", "Value", "金额")}</th>
                    <th className="bg-brand text-left pl-4 pr-2 font-semibold w-56">SN</th>
                    <th className="bg-brand w-12" />
                  </tr></thead>
                  <tbody>{lines.map((l, k) => {
                    const on = Number(stock.get(l.product.id)?.qty_on_hand ?? 0), d = delta(l);
                    const setQty = (v: string) => setLines(lines.map((x, i) => i === k ? { ...x, qty: v.replace(r.dir === 0 ? /[^\d.-]/g : /[^\d.]/g, "") } : x));
                    const step = (s: number) => { const n = (Number(l.qty) || 0) + s; setQty(r.dir === 0 ? String(n) : String(Math.max(0, n))); };
                    return (
                      <tr key={l.product.id} style={{ height: 46 }} className={clsx("hover:bg-surface2/60", !d && "bg-warn/5", on + d < 0 && "bg-danger/5")}>
                        <td className="border-b border-line/50 text-center text-[10.5px] text-muted tnum">{k + 1}</td>
                        <td className="border-b border-line/50 px-2 font-mono text-[11.5px] text-muted" translate="no">{l.product.sku}</td>
                        <td className="border-b border-line/50 px-2" translate="no">{l.product.name_th}{l.product.track_serial ? <span className="ml-1.5 text-[9.5px] px-1 rounded bg-surface2 text-muted font-semibold">SN</span> : null}</td>
                        <td className="border-b border-line/50 px-2 text-right tnum">{formatInt(on)}</td>
                        <td className="border-b border-line/50 px-2">
                          <div className="flex items-center gap-1 justify-center">
                            <button type="button" onClick={() => step(-1)} className="h-8 w-8 grid place-items-center rounded-lg border border-line hover:bg-surface2" aria-label="-1"><Minus size={13} /></button>
                            <Input value={l.qty} inputMode="decimal" onChange={(e) => setQty(e.target.value)} className="h-8 w-20 text-center tnum" />
                            <button type="button" onClick={() => step(1)} className="h-8 w-8 grid place-items-center rounded-lg border border-line hover:bg-surface2" aria-label="+1"><Plus size={13} /></button>
                          </div>
                        </td>
                        <td className={clsx("border-b border-line/50 px-2 text-right tnum font-semibold", on + d < 0 ? "text-danger" : d < 0 ? "text-danger" : d > 0 ? "text-ok" : "")}>{formatInt(on + d)}</td>
                        <td className="border-b border-line/50 px-2 text-right tnum">{formatTHB(d * Number(l.product.cost ?? 0))}</td>
                        <td className="border-b border-line/50 px-2">
                          {l.product.track_serial && d < 0 ? <span className="flex items-center gap-1"><ScanLine size={12} className="text-muted shrink-0" /><input value={l.serials} onChange={(e) => setLines(lines.map((x, i) => i === k ? { ...x, serials: e.target.value } : x))} placeholder={L(`สแกน SN ${Math.abs(d)} ตัว (คั่นด้วยเว้นวรรค)`, `Scan ${Math.abs(d)} SN (space-separated)`, `扫描 ${Math.abs(d)} 个 SN（以空格分隔）`)} className="h-8 flex-1 min-w-0 px-2 rounded-md border border-line bg-surface text-[11px] font-mono" /></span> : <span className="text-muted/60">—</span>}
                        </td>
                        <td className="border-b border-line/50 text-center"><button onClick={() => setLines(lines.filter((_, i) => i !== k))} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 mx-auto" aria-label={L("ลบ", "Remove", "删除")}><Trash2 size={14} /></button></td>
                      </tr>
                    );
                  })}</tbody>
                  {lines.length ? (
                    <tfoot><tr style={{ height: 36 }} className="font-semibold">
                      <td className="bg-surface2 border-t border-line" />
                      <td className="bg-surface2 border-t border-line px-2 text-muted font-normal" colSpan={3}>{L(`รวม ${lines.length} รายการ`, `${lines.length} items`, `共 ${lines.length} 项`)}</td>
                      <td className={clsx("bg-surface2 border-t border-line px-2 text-center tnum", totalUnits < 0 ? "text-danger" : totalUnits > 0 ? "text-ok" : "")}>{signed(totalUnits)}</td>
                      <td className="bg-surface2 border-t border-line" />
                      <td className={clsx("bg-surface2 border-t border-line px-2 text-right tnum", total < 0 ? "text-danger" : total > 0 ? "text-ok" : "")}>{formatTHB(total)}</td>
                      <td className="bg-surface2 border-t border-line" colSpan={2} />
                    </tr></tfoot>
                  ) : null}
                </table>
                {!lines.length ? (
                  <div className="py-8 px-4 text-center">
                    <FileText size={24} className="mx-auto text-muted" />
                    <p className="mt-2 text-sm font-medium">{L("ยังไม่มีรายการ", "No items yet", "暂无项目")}</p>
                    <p className="text-xs text-muted mt-1">{L("ค้นหาสินค้าด้านบนเพื่อเพิ่มรายการที่จะขอปรับ", "Search products above to add items to adjust", "在上方搜索商品以添加调整项目")}</p>
                  </div>
                ) : null}
              </div>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <StockKpis cols="xl:grid-cols-4" items={[
              { key: "p", label: L("รออนุมัติ", "Pending", "待审批"), value: formatInt(statusCount.pending ?? 0), icon: <Clock size={15} />, tone: statusCount.pending ? "warn" : "neutral", active: filter === "pending", onClick: () => setFilter("pending") },
              { key: "a", label: L("อนุมัติแล้ว", "Approved", "已批准"), value: apiStatus === "all" ? formatInt(statusCount.approved ?? 0) : "—", icon: <CheckCircle2 size={15} />, tone: "ok", active: filter === "approved", onClick: () => setFilter("approved") },
              { key: "r", label: L("ไม่อนุมัติ", "Rejected", "未批准"), value: apiStatus === "all" ? formatInt(statusCount.rejected ?? 0) : "—", icon: <XCircle size={15} />, tone: statusCount.rejected ? "danger" : "neutral", active: filter === "rejected", onClick: () => setFilter("rejected") },
              { key: "v", label: L("มูลค่าที่อนุมัติ (ทุน)", "Approved value (cost)", "已批准金额（成本）"), value: apiStatus === "all" ? formatTHB(approvedValue, false) : "—", icon: <Wallet size={15} />, hint: L("ดูได้เมื่อเลือก ทั้งหมด", "Shown when All is selected", "选择全部时显示") },
            ]} />
            <div data-guide="posx-adjust-list">
              {list === null ? null : (
                <StockGrid<Adj> id="pos-adjust-list" rows={shownList} rowKey={(a) => a.id} cols={listCols} actions={listActions} onOpen={setOpen}
                  rowClass={(a) => (a.status === "pending" ? "bg-warn/[0.04]" : "")} defaultHidden={["decided", "dnote"]}
                  primary={{ label: L("ดำเนินการ", "Action", "操作"), w: 190, render: (a) => decideButtons(a) }}
                  exportName={`stock-adjustments-${filter}`} exportTitle={L("ใบขอปรับสต๊อก", "Stock adjustment requests", "库存调整申请")} share={false}
                  empty={filter === "pending" ? L("ไม่มีใบรออนุมัติ", "No pending requests", "没有待审批申请") : L("ยังไม่มีใบขอปรับ", "No adjustment requests yet", "暂无调整申请")}
                  toolbar={<span data-guide="posx-adjust-filter" className="inline-flex"><ChipGroup<Filter> value={filter} onChange={setFilter} options={[
                    { value: "pending", label: L("รออนุมัติ", "Pending", "待审批"), count: apiStatus === "pending" ? (list?.length ?? 0) : statusCount.pending ?? 0, tone: "warn" },
                    { value: "all", label: L("ทั้งหมด", "All", "全部"), count: apiStatus === "all" ? list?.length ?? 0 : undefined },
                    { value: "approved", label: L("อนุมัติแล้ว", "Approved", "已批准"), count: apiStatus === "all" ? statusCount.approved ?? 0 : undefined, tone: "ok" },
                    { value: "rejected", label: L("ไม่อนุมัติ", "Rejected", "未批准"), count: apiStatus === "all" ? statusCount.rejected ?? 0 : undefined, tone: "danger" },
                    { value: "cancelled", label: L("ยกเลิก", "Cancelled", "已取消"), count: apiStatus === "all" ? statusCount.cancelled ?? 0 : undefined },
                  ]} /></span>}
                  footer={<p className="text-[11px] text-muted">{L("คลิกแถวเพื่อดูรายการ/SN · ดาวน์โหลดเป็น Excel ได้อย่างเดียว (ไม่มีลิงก์แชร์ เพราะเป็นเอกสารภายในที่มีชื่อพนักงาน) · แสดงล่าสุด 100 ใบ", "Click a row for lines/SN · Excel download only (no share link — internal document with staff names) · latest 100 shown", "点击行查看明细/SN · 仅支持 Excel 下载（内部单据含员工姓名，不提供分享链接）· 显示最近 100 单")}</p>} />
              )}
            </div>
          </div>
        )}
      </div>

      {/* รายละเอียดใบขอปรับ */}
      <Drawer open={!!open} onClose={() => setOpen(null)} width="lg" title={open?.adj_no ?? ""} subtitle={open ? reasonLabel(open.reason_code) : undefined}
        badge={open ? <Badge tone={STATUS()[open.status].tone}>{STATUS()[open.status].label}</Badge> : undefined}>
        {open ? (
          <div className="p-5 space-y-4">
            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={L("เหตุผล", "Reason", "原因")}>{reasonLabel(open.reason_code)}</DetailRow>
              <DetailRow label={L("หมายเหตุ", "Note", "备注")}>{open.note || "—"}</DetailRow>
              <DetailRow label={L("ขอโดย", "Requested by", "申请人")}>{names[open.requested_by] ?? "—"} · {when(open.requested_at)}</DetailRow>
              {open.decided_by && open.status !== "cancelled" ? <DetailRow label={open.status === "approved" ? L("อนุมัติโดย", "Approved by", "批准人") : L("ตัดสินโดย", "Decided by", "审批人")}>{names[open.decided_by] ?? "—"} · {when(open.decided_at)}</DetailRow> : null}
              {open.decision_note ? <DetailRow label={L("เหตุผลตัดสิน", "Decision note", "审批意见")}>“{open.decision_note}”</DetailRow> : null}
              <DetailRow label={L("มูลค่า (ทุน)", "Value (cost)", "金额（成本）")}><b className={`tnum ${Number(open.total_value) < 0 ? "text-danger" : "text-ok"}`}>{formatTHB(Number(open.total_value))}</b></DetailRow>
            </div>
            <div className="rounded-2xl border border-line overflow-hidden">
              <Table>
                <thead><tr><Th>SKU</Th><Th>{L("สินค้า", "Product", "商品")}</Th><Th align="right">±</Th><Th align="right">{L("มูลค่า", "Value", "金额")}</Th></tr></thead>
                <tbody>{open.lines.map((l, i) => (
                  <tr key={i}>
                    <Td className="font-mono text-[11px] text-muted"><span translate="no">{l.sku}</span></Td>
                    <Td className="text-xs"><span translate="no">{l.name}</span>{l.serials?.length ? <span className="block text-[10.5px] text-muted font-mono" translate="no">SN: {l.serials.join(", ")}</span> : null}</Td>
                    <Td align="right" className={`tnum font-semibold ${l.delta < 0 ? "text-danger" : "text-ok"}`}>{signed(l.delta)}</Td>
                    <Td align="right" className="tnum text-xs">{formatTHB(Number(l.value))}</Td>
                  </tr>))}</tbody>
              </Table>
            </div>
            {open.status === "pending" ? <div className="flex flex-wrap items-center justify-end gap-2"><ShareRequestButton kind="adjust" id={open.id} no={open.adj_no} />{decideButtons(open)}</div> : null}
          </div>
        ) : null}
      </Drawer>

      <Modal open={!!decide} onClose={() => setDecide(null)} title={decide?.approve ? L(`อนุมัติ ${decide.a.adj_no}`, `Approve ${decide.a.adj_no}`, `批准 ${decide.a.adj_no}`) : L(`ไม่อนุมัติ ${decide?.a.adj_no ?? ""}`, `Reject ${decide?.a.adj_no ?? ""}`, `不批准 ${decide?.a.adj_no ?? ""}`)} size="sm"
        footer={<><Button variant="ghost" onClick={() => setDecide(null)}>{L("ปิด", "Close", "关闭")}</Button>
          <Button data-guide="posx-adjust-confirm" variant={decide?.approve ? "ok" : "danger"} loading={busy} disabled={!decide?.approve && decideNote.trim().length < 3} onClick={() => decide && void act(decide.approve ? "approve" : "reject", decide.a, decideNote)}>{decide?.approve ? L("ยืนยันอนุมัติ + ปรับสต๊อก", "Confirm approve + adjust stock", "确认批准并调整库存") : L("ยืนยันไม่อนุมัติ", "Confirm reject", "确认不批准")}</Button></>}>
        {decide ? <div data-guide="posx-adjust-decide" className="space-y-3 text-sm">
          <p>{reasonLabel(decide.a.reason_code)} · {decide.a.lines.map((l) => `${l.sku} ${l.delta > 0 ? "+" : ""}${l.delta}`).join(", ")}</p>
          <p className="rounded-xl bg-surface2 px-3 py-2">{L("มูลค่า", "Value", "金额")} <b className="tnum">{formatTHB(Number(decide.a.total_value))}</b> · {L("ขอโดย", "Requested by", "申请人")} {names[decide.a.requested_by] ?? "—"}</p>
          <Field label={decide.approve ? L("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注（可选）") : L("เหตุผลที่ไม่อนุมัติ *", "Rejection reason *", "不批准原因 *")}><Input autoFocus value={decideNote} onChange={(e) => setDecideNote(e.target.value)} /></Field>
        </div> : null}
      </Modal>
    </PosPage>
  );
}
