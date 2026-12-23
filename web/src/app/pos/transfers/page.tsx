"use client";
import { isShort } from "@/lib/transfer/received";
import { MissingProductsBanner } from "@/components/transfers/missing-products-banner";
import { OwSnRequests } from "@/components/pos/ow-serial-dialog";
import { OwSnPendingList } from "@/components/pos/ow-sn-pending";
import { SmartReceive, ScanToOpen } from "@/components/transfers/smart-receive";
import { IntegrationNotice } from "@/components/pos/integration-notice";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight, Truck, PackageCheck, ArrowDownLeft, ArrowUpRight,
  Barcode, Check, Clock, ScanLine, CircleAlert, Printer, Search, RefreshCw, UserCheck, Copy, ExternalLink, Flag, AlertTriangle,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listBranches, listProducts } from "@/lib/data/repo";
import {
  owScanOut, owDispatch, owReceive, owList, owGet, owTimelineFor, owCarriers,
  statusMeta, isActive, isIssue, reconcileSerials, owErrorMessage, owResume, owRefresh,
} from "@/lib/onewarehouse";
import type { Branch, Transfer, TransferItem, AuditEntry } from "@/lib/types";
import { Button, Input, Select, Badge, EmptyState, Drawer, DrawerTabs, DetailRow, Skeleton } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { SerialModal } from "@/components/pos/sale-modals";
import { TransferStepper, ItemJourney, TransferTimeline } from "@/components/admin/transfer-ui";
import { printTransferCO } from "@/lib/transfer/print-co";
import { isLiveMode } from "@/lib/supabase/client";
import { TransferDocsButton } from "@/components/transfer-docs-button";
import { TransferFiles } from "@/components/transfer-files";
import { can } from "@/lib/permissions";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { TransferExportButtons } from "@/components/admin/transfer-export-buttons";
import { StoreGrid, KpiStrip, CountChip, RowAction, type StoreCol } from "@/components/pos/transfers-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { pollWhileVisible } from "@/lib/poll";

type Tab = "overview" | "timeline";
type Bucket = "mine" | "active" | "issue" | "done" | "all";
type Dir = "all" | "in" | "out";
type NextTone = "mine" | "wait" | "issue" | "none";
/** งานถัดไปของใบโอน — มุมมองของสาขาที่เลือกอยู่ */
type Next = { short: string; long: string; tone: NextTone };

// เพดานเวลาต่อสถานะ (ชั่วโมง) — เกินแล้วถือว่าค้าง (มาตรฐานเดียวกับหน้าโอนย้ายหลังบ้าน)
const SLA_HOURS: Partial<Record<Transfer["status"], number>> = { pending_approval: 24, approved: 48, picking: 48, packed: 48, shipped: 72, in_transit: 72, partial_received: 72 };

export default function PosTransfersPage() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const { employee, branchId } = useSession();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  const [list, setList] = useState<Transfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [carriers, setCarriers] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [dir, setDir] = useState<Dir>("all");
  const [bucket, setBucket] = useState<Bucket>("active");
  const [q, setQ] = useState("");
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);

  // detail drawer
  const [detail, setDetail] = useState<Transfer | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [timeline, setTimeline] = useState<AuditEntry[]>([]);
  const [scanned, setScanned] = useState<Record<string, string[]>>({});   // serials ต่อ product (out/in ตามสถานะ)
  const [recvQty, setRecvQty] = useState<Record<string, string>>({});     // qty สำหรับบรรทัดไม่ใช้ SN
  const [disp, setDisp] = useState({ carrier: "", tracking: "", cost: "" });
  const [sn, setSn] = useState<{ pid: string; name: string; qty: number; sku?: string; image?: string | null } | null>(null);
  const [prodImg, setProdImg] = useState<Map<string, { image_url?: string | null; sku: string }>>(new Map());
  useEffect(() => { void listProducts().then((ps) => setProdImg(new Map(ps.map((p) => [p.id, { image_url: p.image_url, sku: p.sku }])))); }, []);
  const [busy, setBusy] = useState(false);
  const [scanCode, setScanCode] = useState<string | null>(null); // SN ที่สแกนจากหน้ารายการ → นับให้ตอนเปิดใบ

  async function reload() {
    if (!branchId) { setLoading(false); return; }
    setLoading(true);
    try {
      const [tr, b, c] = await Promise.all([owList(branchId), listBranches(), owCarriers()]);
      setList(tr); setBranches(b); setCarriers(c); setSyncedAt(new Date());
    } finally { setLoading(false); }
  }
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [branchId]);
  // poll รายการเงียบ ๆ (แทน Pub/Sub จนกว่า events จะพร้อม) — โชว์ของเข้ามาใหม่โดยไม่ต้องรีเฟรช
  useEffect(() => {
    if (!branchId) return;
    return pollWhileVisible(() => owList(branchId).then((x) => { setList(x); setSyncedAt(new Date()); }).catch(() => {}), 15000);
  }, [branchId]);

  // เปิด detail → เตรียม state ตามทิศ/สถานะ
  useEffect(() => {
    setTab("overview"); setScanned({}); setRecvQty({}); setDisp({ carrier: "", tracking: "", cost: "" });
    if (!detail) return;
    const sc: Record<string, string[]> = {}; const rq: Record<string, string> = {};
    const incoming = detail.to_branch_id === branchId;
    for (const it of detail.items) {
      if (it.isSerialized) sc[it.product_id] = (incoming ? it.receivedSerials : it.shippedSerials)?.map((s) => s.serialNo) ?? [];
      else rq[it.product_id] = String(incoming ? (it.qty_shipped || it.qty_requested) : it.qty_requested);
    }
    setScanned(sc); setRecvQty(rq);
  }, [detail, branchId]);

  useEffect(() => {
    if (detail && tab === "timeline") void owTimelineFor(detail).then(setTimeline);
  }, [detail, tab]);

  const bName = useMemo(() => new Map(branches.map((b) => [b.id, locale === "th" ? b.name_th ?? b.name : b.name])), [branches, locale]);
  const dirOf = (tr: Transfer): "in" | "out" => (tr.to_branch_id === branchId ? "in" : "out");
  const sMeta = (s: Transfer["status"]) => statusMeta(s, locale);

  const stats = useMemo(() => ({
    incoming: list.filter((tr) => dirOf(tr) === "in" && isActive(tr.status) && tr.status !== "draft").length,
    outgoing: list.filter((tr) => dirOf(tr) === "out" && ["pending_approval", "approved", "picking", "packed"].includes(tr.status)).length,
    inTransit: list.filter((tr) => tr.status === "in_transit").length,
    issue: list.filter((tr) => isIssue(tr.status)).length,
  }), [list, branchId]); // eslint-disable-line react-hooks/exhaustive-deps

  // พิมพ์ใบ CO
  function printCO(tr: Transfer) {
    printTransferCO(tr, { fromName: bName.get(tr.from_branch_id) ?? tr.from_branch_id, toName: bName.get(tr.to_branch_id) ?? tr.to_branch_id, statusLabel: sMeta(tr.status).label, locale, carrierName: carriers.find((c) => c.id === tr.carrier)?.name ?? tr.carrier });
  }

  // ── actions (wrap + reload + error map) ──
  async function run(fn: () => Promise<Transfer>, okTitle: string) {
    if (!employee) return; setBusy(true);
    try { const next = await fn(); await reload(); setDetail(next); toast.push({ tone: "ok", title: okTitle }); }
    catch (e) {
      const code = e instanceof Error ? e.message : "error";
      toast.push({ tone: "danger", title: owErrorMessage(code, locale) });
      // version ชนกัน → ดึงเอกสารล่าสุดมาแสดง (ไม่ทับของคนอื่น)
      if (code === "transfer_version_conflict" && detail) { await reload(); const fresh = await owGet(detail.id); if (fresh) setDetail(fresh); }
    }
    finally { setBusy(false); }
  }
  const scanOut = (tr: Transfer) => run(() => owScanOut(tr, employee!.id, scanned), L("สแกนออกแล้ว", "Scanned out", "已扫出"));
  const dispatch = (tr: Transfer) => run(() => owDispatch(tr, employee!.id, { carrier: disp.carrier || null, tracking: disp.tracking || null, shippingCost: disp.cost ? Number(disp.cost) : null }), t.transfer.ship);
  const receive = (tr: Transfer) => run(() => {
    const input: Record<string, { qty?: number; serials?: string[] }> = {};
    for (const it of tr.items) input[it.product_id] = it.isSerialized ? { serials: scanned[it.product_id] ?? [] } : { qty: Number(recvQty[it.product_id] ?? 0) };
    return owReceive(tr, employee!.id, input);
  }, t.transfer.receive);

  // ── ตัวช่วยวิเคราะห์ใบโอน (ใช้ทั้งตาราง · KPI · ลิ้นชัก) ──
  const canScanOut = (tr: Transfer) => !!employee && dirOf(tr) === "out" && ["approved", "picking", "packed"].includes(tr.status) && can(employee, "transfer.request");
  const canDispatch = (tr: Transfer) => !!employee && dirOf(tr) === "out" && tr.status === "packed" && can(employee, "transfer.approve");
  const canReceive = (tr: Transfer) => !!employee && dirOf(tr) === "in" && ["in_transit", "shipped", "partial_received"].includes(tr.status) && can(employee, "transfer.receive");
  const canApproveHere = (tr: Transfer) => !!employee && dirOf(tr) === "out" && tr.status === "pending_approval" && can(employee, "transfer.approve");
  const hasOpenDisc = (tr: Transfer) => (tr.discrepancies ?? []).some((d) => d.status !== "resolved") || (tr.returns ?? []).some((r) => r.status !== "received");
  const hasShortage = (tr: Transfer) => tr.status === "completed" && tr.items.some(isShort);
  const ageH = (tr: Transfer) => Math.max(0, (Date.now() - new Date(tr.created_at).getTime()) / 3600000);
  const overdue = (tr: Transfer) => { const lim = SLA_HOURS[tr.status]; return lim !== undefined && ageH(tr) > lim; };
  const snOf = (tr: Transfer) => {
    const d = dirOf(tr);
    const ser = tr.items.filter((i) => i.isSerialized);
    return { total: ser.reduce((s, i) => s + i.qty_requested, 0), done: ser.reduce((s, i) => s + ((d === "in" ? i.receivedSerials : i.shippedSerials)?.length ?? 0), 0) };
  };
  const isMine = (tr: Transfer) => canReceive(tr) || canScanOut(tr) || canDispatch(tr) || canApproveHere(tr);
  const nextOf = (tr: Transfer): Next => {
    const d = dirOf(tr); const sn = snOf(tr);
    const snTxt = sn.total ? ` · SN ${sn.done}/${sn.total}` : "";
    const miss = d === "in" ? tr.missing_items?.length ?? 0 : 0;
    if (miss && ["in_transit", "shipped", "partial_received"].includes(tr.status))
      return { short: L("เพิ่มสินค้าเข้า POS", "Add products", "添加商品"), long: L(`มีสินค้า ${miss} รายการยังไม่มีใน POS — เปิดใบแล้วกด “เพิ่มเข้า POS” ก่อนรับ`, `${miss} item(s) not in POS — open and tap “Add to POS” before receiving`, `${miss} 个商品不在 POS — 先添加再收货`), tone: can(employee, "product.add_from_transfer") ? "mine" : "issue" };
    if (canReceive(tr)) return tr.status === "partial_received"
      ? { short: L("รับส่วนที่เหลือ", "Receive rest", "收余量"), long: L(`รับส่วนที่เหลือเข้าสาขา${snTxt}`, `Receive the remainder${snTxt}`, `收取剩余${snTxt}`), tone: "mine" }
      : { short: L("รับเข้า", "Receive", "收货"), long: L(`ของมาถึง — สแกน SN/ใส่จำนวน แล้วกดรับสินค้า${snTxt}`, `Arrived — scan SN / enter qty, then receive${snTxt}`, `已到 — 扫描SN/填数量后收货${snTxt}`), tone: "mine" };
    if (canDispatch(tr)) return { short: L("ยืนยันส่ง", "Dispatch", "发货"), long: L("แพ็กครบแล้ว — เลือกขนส่ง แล้วกดจัดส่ง", "Packed — pick a carrier and dispatch", "已打包 — 选择承运后发货"), tone: "mine" };
    if (canScanOut(tr)) return tr.status === "packed"
      ? { short: L("แก้สแกนออก", "Rescan", "重新扫出"), long: L("สแกนออกครบแล้ว — รอผู้มีสิทธิ์กดจัดส่ง", "Scanned out — waiting for dispatch", "已扫出 — 等待发货"), tone: "wait" }
      : { short: L("สแกนออก", "Scan out", "扫出"), long: L(`จัดของแล้วสแกน SN ออกให้ครบ${snTxt}`, `Pick and scan out every SN${snTxt}`, `拣货并扫出全部SN${snTxt}`), tone: "mine" };
    if (canApproveHere(tr)) return { short: L("อนุมัติ", "Approve", "审批"), long: L("รอคุณอนุมัติ — อนุมัติที่เมนูโอนย้ายหลังบ้าน", "Awaiting your approval — approve in back-office Transfers", "待您审批 — 请在后台调拨审批"), tone: "mine" };
    if (hasOpenDisc(tr)) return { short: L("ดูผลต่าง", "View issue", "查看差异"), long: L("มีผลต่าง/ใบส่งคืนค้าง — ติดตามที่หลังบ้าน", "Open discrepancy/return — follow up in back office", "差异/退回未结 — 后台跟进"), tone: "issue" };
    if (hasShortage(tr)) return { short: L("ดู", "View", "查看"), long: L("ปิดรับโดยมีส่วนขาด", "Closed with shortage", "结单·有缺量"), tone: "issue" };
    switch (tr.status) {
      case "draft": return { short: L("ดู", "View", "查看"), long: L("ร่าง — ยังไม่ส่งขออนุมัติ", "Draft — not submitted", "草稿"), tone: "wait" };
      case "pending_approval": return { short: L("ดู", "View", "查看"), long: L("รอต้นทางอนุมัติ", "Waiting for source approval", "等待来源审批"), tone: "wait" };
      case "approved": case "picking": case "packed": return { short: L("ดู", "View", "查看"), long: d === "in" ? L("รอต้นทางจัดของ/ส่ง", "Waiting for source to ship", "等待来源发货") : L("รอผู้มีสิทธิ์สแกนออก", "Waiting for scan-out", "等待扫出"), tone: "wait" };
      case "shipped": case "in_transit": case "partial_received": return { short: L("ติดตาม", "Track", "跟踪"), long: d === "in" ? L("ระหว่างทาง — รอผู้มีสิทธิ์รับเข้า", "In transit — waiting for receiver", "运输中 — 等待收货") : L("ส่งแล้ว — รอปลายทางรับ", "Shipped — waiting for destination", "已发 — 等待对方收货"), tone: "wait" };
      case "rejected": return { short: L("ดู", "View", "查看"), long: L("ถูกปฏิเสธ", "Rejected", "已拒绝"), tone: "none" };
      case "cancelled": return { short: L("ดู", "View", "查看"), long: L("ยกเลิกแล้ว", "Cancelled", "已取消"), tone: "none" };
      default: return { short: L("ดู", "View", "查看"), long: L("เสร็จสิ้น · รับครบ", "Completed · full", "已完成"), tone: "none" };
    }
  };
  const displayStatus = (tr: Transfer): { tone: ReturnType<typeof sMeta>["tone"]; label: string } => {
    if (hasShortage(tr)) return { tone: "warn", label: L("ปิดรับโดยมีส่วนขาด", "Closed with shortage", "结单·有缺量") };
    return sMeta(tr.status);
  };
  const ageText = (h: number) => h < 1 ? L(`${Math.max(1, Math.round(h * 60))} นาที`, `${Math.max(1, Math.round(h * 60))}m`, `${Math.max(1, Math.round(h * 60))}分`) : h < 48 ? L(`${Math.floor(h)} ชม.`, `${Math.floor(h)}h`, `${Math.floor(h)}小时`) : L(`${Math.floor(h / 24)} วัน`, `${Math.floor(h / 24)}d`, `${Math.floor(h / 24)}天`);

  // ── แถวตาราง (คำนวณครั้งเดียว) ──
  type Row = { tr: Transfer; d: "in" | "out"; otherName: string; sn: { total: number; done: number }; qty: number; lines: number; disc: number; age: number; over: boolean; mine: boolean; next: Next; hay: string };
  const allRows = useMemo<Row[]>(() => list.map((tr) => {
    const d = dirOf(tr); const other = d === "in" ? tr.from_branch_id : tr.to_branch_id;
    const disc = (tr.discrepancies ?? []).filter((x) => x.status !== "resolved").length + (tr.returns ?? []).filter((r) => r.status !== "received").length;
    const otherName = bName.get(other) ?? other;
    return {
      tr, d, otherName, sn: snOf(tr), qty: tr.items.reduce((s, i) => s + i.qty_requested, 0), lines: tr.items.length, disc, age: ageH(tr), over: overdue(tr), mine: isMine(tr), next: nextOf(tr),
      hay: [tr.transfer_no, otherName, bName.get(tr.from_branch_id), bName.get(tr.to_branch_id), tr.tracking, tr.reference_no, tr.note, ...tr.items.flatMap((i) => [i.sku, i.name, ...(i.shippedSerials ?? []).map((s) => s.serialNo), ...(i.receivedSerials ?? []).map((s) => s.serialNo)])].filter(Boolean).join(" ").toLowerCase(),
    };
  }), [list, bName, branchId, employee, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  const inBucket = (r: Row, b: Bucket) => b === "all" ? true : b === "mine" ? r.mine : b === "active" ? isActive(r.tr.status) : b === "issue" ? (isIssue(r.tr.status) || r.disc > 0 || hasShortage(r.tr)) : r.tr.status === "completed";
  const inDir = (r: Row, d: Dir) => d === "all" || r.d === d;
  const needle = q.trim().toLowerCase();
  const matchQ = (r: Row) => !needle || r.hay.includes(needle);
  const rows = useMemo(() => allRows.filter((r) => inBucket(r, bucket) && inDir(r, dir) && matchQ(r))
    // งานของฉันขึ้นก่อน → ค้างเกินกำหนด → ใหม่สุด
    .sort((a, b) => (Number(b.mine) - Number(a.mine)) || (Number(b.over) - Number(a.over)) || b.tr.created_at.localeCompare(a.tr.created_at)),
  [allRows, bucket, dir, needle]); // eslint-disable-line react-hooks/exhaustive-deps
  const bucketCount = (b: Bucket) => allRows.filter((r) => inBucket(r, b) && inDir(r, dir) && matchQ(r)).length;
  const dirCount = (d: Dir) => allRows.filter((r) => inBucket(r, bucket) && inDir(r, d) && matchQ(r)).length;
  const mineN = allRows.filter((r) => r.mine).length;
  const overN = allRows.filter((r) => r.over).length;
  const issueN = allRows.filter((r) => inBucket(r, "issue")).length;

  if (!employee) return null;

  const incoming = detail ? detail.to_branch_id === branchId : false;
  // สแกนครบทุกบรรทัด serialized หรือยัง (สำหรับปุ่มยืนยันสแกนออก)
  const scanOutReady = (tr: Transfer) => tr.items.every((it) => it.isSerialized !== null && (!it.isSerialized || (scanned[it.product_id]?.length ?? 0) === it.qty_requested));
  const hasBlocked = (tr: Transfer) => tr.items.some((it) => it.isSerialized === null);

  function snChip(count: number, total: number) {
    const ok = count === total && total > 0;
    return <span className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border ${ok ? "border-ok/30 text-ok bg-ok/8" : count > 0 ? "border-amber-500/30 text-amber-600 bg-amber-500/8" : "border-line text-muted"}`}><Barcode size={10} />{count}/{total}</span>;
  }

  const fmtDate = (s: string) => new Date(s).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const nextCls: Record<NextTone, string> = { mine: "text-brand font-semibold", wait: "text-muted", issue: "text-danger font-medium", none: "text-muted/70" };
  const cols: StoreCol<Row>[] = [
    { key: "no", label: L("เลขโอน", "Transfer No.", "调拨单"), w: 150, text: (r) => r.tr.transfer_no,
      render: (r) => <span className="inline-flex items-center gap-1 font-mono text-[12px] min-w-0">{r.mine ? <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" title={L("รอฉันทำ", "Needs me", "待我处理")} /> : null}<span className="truncate">{r.tr.transfer_no}</span>{r.tr.priority === "high" ? <Flag size={11} className="text-danger shrink-0" /> : null}{r.tr.sync_state === "failed" ? <span className="text-danger shrink-0" title="sync failed">⚠</span> : null}</span> },
    { key: "dir", label: L("ทิศทาง", "Direction", "方向"), w: 78, center: true, text: (r) => (r.d === "in" ? L("เข้า", "In", "入") : L("ออก", "Out", "出")),
      render: (r) => <Badge tone={r.d === "in" ? "ok" : "info"}>{r.d === "in" ? <><ArrowDownLeft size={11} /> {L("เข้า", "In", "入")}</> : <><ArrowUpRight size={11} /> {L("ออก", "Out", "出")}</>}</Badge> },
    { key: "party", label: L("คู่โอน", "Branch", "对方"), w: 180, text: (r) => r.otherName,
      render: (r) => <span className="min-w-0"><span className="text-muted text-[11px]">{r.d === "in" ? L("จาก ", "from ", "自 ") : L("ไป ", "to ", "至 ")}</span>{r.otherName}</span> },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 134, text: (r) => displayStatus(r.tr).label, render: (r) => <Badge tone={displayStatus(r.tr).tone}>{displayStatus(r.tr).label}</Badge> },
    { key: "next", label: L("ต้องทำ", "Next step", "下一步"), w: 220, text: (r) => r.next.long, render: (r) => <span className={nextCls[r.next.tone]}>{r.next.long}</span> },
    { key: "lines", label: L("รายการ", "Lines", "行"), w: 64, type: "number", right: true, text: (r) => String(r.lines), total: String(rows.reduce((s, r) => s + r.lines, 0)) },
    { key: "qty", label: L("ชิ้น", "Qty", "件"), w: 64, type: "number", right: true, text: (r) => String(r.qty), total: String(rows.reduce((s, r) => s + r.qty, 0)) },
    { key: "sn", label: "SN", w: 84, center: true, text: (r) => (r.sn.total ? `${r.sn.done}/${r.sn.total}` : ""), render: (r) => (r.sn.total ? snChip(r.sn.done, r.sn.total) : <span className="text-[10px] text-muted">—</span>) },
    { key: "disc", label: L("ผลต่าง", "Issues", "差异"), w: 88, type: "number", center: true, text: (r) => String(r.disc),
      render: (r) => r.tr.missing_items?.length ? <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-warn bg-warn/10 rounded-full px-2 py-0.5" title={L("สินค้ายังไม่มีใน POS", "Products not in POS", "商品不在POS")}><CircleAlert size={11} />{L(`ไม่มีใน POS ${r.tr.missing_items.length}`, `Not in POS ${r.tr.missing_items.length}`, `缺 ${r.tr.missing_items.length}`)}</span>
        : r.disc ? <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger bg-danger/10 rounded-full px-2 py-0.5"><CircleAlert size={11} />{r.disc}</span> : hasShortage(r.tr) ? <span className="text-[11px] text-warn">{L("ขาด", "Short", "缺")}</span> : <span className="text-muted/60">—</span>,
      total: String(rows.reduce((s, r) => s + r.disc, 0)) },
    { key: "age", label: L("อายุ", "Age", "时长"), w: 86, type: "number", right: true, text: (r) => String(Math.round(r.age)),
      render: (r) => <span className={r.over ? "inline-flex items-center gap-1 text-danger font-semibold" : "text-muted"}>{r.over ? <Clock size={11} /> : null}{ageText(r.age)}</span> },
    { key: "created", label: L("สร้างเมื่อ", "Created", "创建"), w: 116, type: "date", text: (r) => r.tr.created_at.slice(0, 10), render: (r) => <span className="text-muted">{fmtDate(r.tr.created_at)}</span> },
    { key: "carrier", label: L("ขนส่ง / เลขพัสดุ", "Carrier / tracking", "承运/单号"), w: 170, text: (r) => [carriers.find((c) => c.id === r.tr.carrier)?.name ?? r.tr.carrier, r.tr.tracking].filter(Boolean).join(" · ") },
    { key: "sync", label: "JST", w: 96, text: (r) => r.tr.sync_state === "synced" ? L("ซิงก์แล้ว", "Synced", "已同步") : r.tr.sync_state === "failed" ? L("ล้มเหลว", "Failed", "失败") : r.tr.sync_state === "pending" ? L("รอซิงก์", "Pending", "待同步") : "",
      render: (r) => r.tr.sync_state ? <span className={`text-[11px] ${r.tr.sync_state === "synced" ? "text-ok" : r.tr.sync_state === "failed" ? "text-danger font-semibold" : "text-warn"}`}>{r.tr.sync_state === "synced" ? L("ซิงก์แล้ว", "Synced", "已同步") : r.tr.sync_state === "failed" ? L("ล้มเหลว", "Failed", "失败") : L("รอซิงก์", "Pending", "待同步")}</span> : <span className="text-muted/60">—</span> },
    { key: "note", label: L("หมายเหตุ / อ้างอิง", "Note / ref", "备注/参考"), w: 180, text: (r) => [r.tr.reference_no, r.tr.note].filter(Boolean).join(" · ") },
  ];
  const actions = (r: Row): CtxItem[] => [
    { header: `${r.tr.transfer_no} · ${r.otherName}` },
    { label: L("เปิดใบโอน", "Open transfer", "打开调拨单"), icon: <ExternalLink size={13} />, onClick: () => setDetail(r.tr) },
    { label: L("พิมพ์ใบ CO", "Print CO", "打印CO"), icon: <Printer size={13} />, onClick: () => printCO(r.tr) },
    "sep",
    { label: L("คัดลอกเลขใบโอน", "Copy transfer no.", "复制单号"), icon: <Copy size={13} />, onClick: () => void copyText(r.tr.transfer_no) },
    { label: L("คัดลอกเลขพัสดุ", "Copy tracking no.", "复制运单号"), icon: <Truck size={13} />, disabled: !r.tr.tracking, onClick: () => void copyText(r.tr.tracking ?? "") },
    { label: L("ดูใบโอนกับคู่นี้ทั้งหมด", "All transfers with this branch", "与该门店的全部调拨"), icon: <Search size={13} />, onClick: () => { setQ(r.otherName); setBucket("all"); setDir("all"); } },
  ];
  const bucketLabel: Record<Bucket, string> = {
    mine: L("รอฉันทำ", "Needs me", "待我处理"), active: L("กำลังดำเนินการ", "Active", "进行中"), issue: L("มีปัญหา", "Issues", "异常"), done: L("เสร็จแล้ว", "Done", "完成"), all: t.common.all,
  };
  const dHint = detail ? nextOf(detail) : null;

  return (
    <PosPage
      title={t.transfer.title}
      icon={<ArrowLeftRight size={18} />}
      actions={
        <>
          <span className="text-[11px] text-muted hidden sm:inline-flex items-center gap-1"><Clock size={12} />{syncedAt ? L(`อัปเดต ${syncedAt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · รีเฟรชเองทุก 15 วิ`, `Updated ${syncedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · auto every 15s`, `更新于 ${syncedAt.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · 每15秒`) : L("กำลังโหลด…", "Loading…", "加载中…")}</span>
          <Button variant="ghost" onClick={() => void reload()} loading={loading} title={L("รีเฟรช", "Refresh", "刷新")}><RefreshCw size={15} /></Button>
        </>
      }
    >
      <IntegrationNotice kind="transfer" />
      <div className="w-full px-4 sm:px-6 py-4 space-y-3">
        {branchId ? <ScanToOpen list={list} branchId={branchId} onOpen={(tr, code) => { setDetail(tr); setScanCode(code); }} /> : null}
        {branchId && employee && can(employee, "transfer.request_sn") ? <OwSnPendingList branchId={branchId} /> : null}
        {branchId && employee && can(employee, "transfer.request_sn") ? <OwSnRequests branchId={branchId} /> : null}
        <KpiStrip data-guide="pos-transfer-stats" className="grid-cols-3 xl:grid-cols-6" items={[
          { key: "mine", label: L("รอฉันทำ", "Needs me", "待我处理"), value: mineN, icon: <UserCheck size={15} />, tone: mineN ? "brand" : "neutral", active: bucket === "mine", onClick: () => { setBucket("mine"); setDir("all"); }, hint: L("ใบที่คุณต้องรับเข้า / สแกนออก / จัดส่ง / อนุมัติ", "Transfers you need to receive / scan out / dispatch / approve", "需您收货/扫出/发货/审批的单") },
          { key: "in", label: L("รอรับเข้า", "To receive", "待收货"), value: stats.incoming, icon: <ArrowDownLeft size={15} />, tone: stats.incoming ? "warn" : "neutral", active: bucket === "active" && dir === "in", onClick: () => { setBucket("active"); setDir("in"); } },
          { key: "out", label: L("รอส่งออก", "To ship", "待发货"), value: stats.outgoing, icon: <ArrowUpRight size={15} />, tone: "info", active: bucket === "active" && dir === "out", onClick: () => { setBucket("active"); setDir("out"); } },
          { key: "transit", label: L("ระหว่างทาง", "In transit", "运输中"), value: stats.inTransit, icon: <Truck size={15} />, tone: "neutral" },
          { key: "issue", label: L("มีปัญหา", "Issues", "异常"), value: issueN, icon: <CircleAlert size={15} />, tone: issueN ? "danger" : "neutral", active: bucket === "issue", onClick: () => { setBucket("issue"); setDir("all"); }, hint: L("รับไม่ครบ / ปฏิเสธ / ยกเลิก / ผลต่างหรือใบส่งคืนค้าง", "Partial / rejected / cancelled / open discrepancy or return", "部分收货/拒绝/取消/差异未结") },
          { key: "over", label: L("ค้างเกินกำหนด", "Overdue", "逾期"), value: overN, icon: <Clock size={15} />, tone: overN ? "danger" : "neutral", hint: L("ค้างในสถานะเดิมนานเกินเกณฑ์ (อนุมัติ 24 ชม. · จัดส่ง 48 ชม. · ขนส่ง/รับ 72 ชม.)", "Stuck beyond SLA (approve 24h · ship 48h · transit/receive 72h)", "超出时限") },
        ]} />

        {!branchId ? (
          <EmptyState icon={<ArrowLeftRight size={22} />} title={L("เลือกสาขาก่อน", "Choose a branch first", "请先选择门店")} body={L("กดปุ่มสาขาที่แถบด้านบน เพื่อดูใบโอนของสาขานั้น", "Use the branch button in the top bar to see its transfers", "点击顶部门店按钮查看该门店调拨单")} />
        ) : loading && !list.length ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : list.length ? (
          <StoreGrid<Row>
            id="pos-transfers"
            rows={rows}
            rowKey={(r) => r.tr.id}
            cols={cols}
            defaultHidden={["lines", "carrier", "sync", "note"]}
            extraRight={<TransferExportButtons transfers={rows.map((r) => r.tr)} branches={branches} carriers={carriers} statusLabel={(x) => sMeta(x.status).label} compact />}
            actions={actions}
            onRowClick={(r) => setDetail(r.tr)}
            data-guide="pos-transfer-row"
            rowClass={(r) => (r.mine ? "bg-brand/[0.04]" : r.over ? "bg-danger/[0.03]" : "")}
            primary={{
              label: L("ทำต่อ", "Action", "操作"), w: 128,
              render: (r) => (
                <RowAction strong={r.next.tone === "mine"} onClick={() => setDetail(r.tr)}>
                  {r.next.tone === "mine" ? (r.d === "in" ? <PackageCheck size={13} /> : r.tr.status === "pending_approval" ? <UserCheck size={13} /> : r.tr.status === "packed" ? <Truck size={13} /> : <ScanLine size={13} />) : null}
                  {r.next.short}
                </RowAction>
              ),
            }}
            toolbar={
              <>
                <div data-guide="pos-transfer-buckets" className="w-full sm:w-auto flex sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible pb-0.5 sm:pb-0">
                  {(["mine", "active", "issue", "done", "all"] as const).map((b) => (
                    <CountChip key={b} active={bucket === b} onClick={() => setBucket(b)} label={bucketLabel[b]} n={bucketCount(b)} alert={b === "mine" || b === "issue"} tone={b === "mine" ? "brand" : "danger"} />
                  ))}
                  <span className="w-px h-6 bg-line mx-0.5 hidden sm:block" />
                  {(["all", "in", "out"] as const).map((d) => (
                    <CountChip key={d} active={dir === d} onClick={() => setDir(d)} n={dirCount(d)}
                      label={d === "all" ? L("ทุกทิศ", "Both", "全部方向") : d === "in" ? <><ArrowDownLeft size={13} />{L("ขาเข้า", "Incoming", "入库")}</> : <><ArrowUpRight size={13} />{L("ขาออก", "Outgoing", "出库")}</>} />
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input className="!h-10 pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาเลขโอน สาขา SKU หรือ SN", "Search no., branch, SKU or SN", "搜索单号、门店、SKU 或 SN")} />
                </div>
              </>
            }
            exportName="pos-transfers"
            exportTitle={`${t.transfer.title} · ${bName.get(branchId ?? "") ?? ""} · ${bucketLabel[bucket]}`}
            empty={<span className="inline-flex flex-col items-center gap-1"><span>{bucket === "mine" ? L("ไม่มีงานค้างของคุณ", "Nothing waiting for you", "暂无待办") : q ? L("ไม่พบใบโอนที่ตรงกับคำค้น", "No transfer matches", "无匹配调拨单") : L("ไม่มีใบโอนในกลุ่มนี้", "No transfers in this view", "此视图无调拨单")}</span>
              {bucket !== "all" ? <button type="button" onClick={() => { setBucket("all"); setDir("all"); }} className="text-brand text-[12.5px] underline">{L("ดูทั้งหมด", "Show all", "查看全部")}</button> : null}</span>}
          />
        ) : <EmptyState icon={<ArrowLeftRight size={26} />} title={t.common.empty} body={L("สร้างใบโอนออก หรือรอรับสินค้าจากสาขา/คลัง", "Create a transfer or receive from a branch/warehouse", "创建调拨或收货")} />}
        <p className="text-[11px] text-muted">{L("ดาวน์โหลด Excel ได้ตามตัวกรอง · ไม่มีลิงก์แชร์ เพราะใบโอนมีเลข SN และข้อมูลสต๊อกภายในสาขา · ขอโอนสินค้า/อนุมัติ/จัดการผลต่างทำที่เมนูโอนย้ายหลังบ้าน", "Excel follows the current filters · no share link (transfers contain SNs and internal stock data) · request/approve/resolve discrepancies in back-office Transfers", "可按筛选导出 Excel · 不提供分享链接（含 SN 与内部库存）· 申请/审批/差异处理请到后台调拨")}</p>
      </div>

      {/* ── detail drawer (overview + timeline) ── */}
      <Drawer open={Boolean(detail)} onClose={() => setDetail(null)} width="lg"
        title={detail ? <span className="font-mono">{detail.transfer_no}</span> : ""}
        subtitle={detail ? `${detail.from_kind === "warehouse" ? "" : ""}${bName.get(detail.from_branch_id) ?? detail.from_branch_id} → ${bName.get(detail.to_branch_id) ?? detail.to_branch_id}` : ""}
        badge={detail ? <Badge tone={sMeta(detail.status).tone}>{sMeta(detail.status).label}</Badge> : null}
        footer={detail ? (
          <div className="flex gap-2 w-full">
            <Button variant="soft" onClick={() => printCO(detail)}><Printer size={15} /> {L("พิมพ์ใบ CO", "Print CO", "打印CO")}</Button>
            {isLiveMode() ? <TransferDocsButton transferId={detail.id} /> : null}
            {canScanOut(detail) ? <Button variant="primary" className="ml-auto" loading={busy} disabled={!scanOutReady(detail) || hasBlocked(detail)} onClick={() => void scanOut(detail)}><ScanLine size={15} /> {L("ยืนยันสแกนออก", "Confirm scan-out", "确认扫出")}</Button> : null}
            {canDispatch(detail) ? <Button variant="primary" className="ml-auto" loading={busy} onClick={() => void dispatch(detail)}><Truck size={15} /> {t.transfer.ship}</Button> : null}
            {canReceive(detail) ? <Button data-guide="pos-transfer-receive" variant="ok" className="ml-auto" loading={busy} onClick={() => void receive(detail)}><PackageCheck size={15} /> {t.transfer.receive}</Button> : null}
          </div>
        ) : null}>
        {detail ? (
          <>
            <DrawerTabs<Tab> value={tab} onChange={setTab} options={[{ value: "overview", label: L("ภาพรวม", "Overview", "概览") }, { value: "timeline", label: <span className="inline-flex items-center gap-1"><Clock size={12} />Timeline</span> }]} />
            {tab === "overview" ? (
              <div className="p-5 space-y-4">
                {dHint && dHint.tone !== "none" ? (
                  <div className={`rounded-xl border px-3.5 py-2.5 text-[12.5px] flex items-start gap-2 ${dHint.tone === "mine" ? "border-brand/30 bg-brand/5" : dHint.tone === "issue" ? "border-danger/30 bg-danger/5" : "border-line bg-surface2/50"}`}>
                    <AlertTriangle size={15} className={`shrink-0 mt-0.5 ${dHint.tone === "mine" ? "text-brand" : dHint.tone === "issue" ? "text-danger" : "text-muted"}`} />
                    <span><b>{L("สิ่งที่ต้องทำตอนนี้: ", "Next: ", "下一步：")}</b>{dHint.long}{overdue(detail) ? <span className="ml-1.5 text-danger font-semibold">· {L(`ค้างมา ${ageText(ageH(detail))}`, `stuck ${ageText(ageH(detail))}`, `已滞留 ${ageText(ageH(detail))}`)}</span> : null}</span>
                  </div>
                ) : null}
                <TransferStepper status={detail.status} locale={locale} L={L} />
                <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
                  <DetailRow label={t.transfer.from}>{detail.from_kind === "warehouse" ? "" : ""}{bName.get(detail.from_branch_id) ?? "—"}</DetailRow>
                  <DetailRow label={t.transfer.to}>{bName.get(detail.to_branch_id) ?? "—"}</DetailRow>
                  {detail.ow_owned ? (
                    <DetailRow label="OneWarehouse">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${detail.sync_state === "synced" ? "bg-ok/12 text-ok" : detail.sync_state === "failed" ? "bg-danger/12 text-danger" : "bg-warn/12 text-warn"}`}>
                          {detail.sync_state === "synced" ? L("ซิงก์ JST แล้ว", "Synced to JST", "已同步 JST") : detail.sync_state === "failed" ? L("ซิงก์ JST ล้มเหลว", "JST sync failed", "JST 同步失败") : L("รอซิงก์ JST", "Pending JST sync", "等待同步 JST")}
                        </span>
                        <span className="font-mono text-[11px]">{Object.values(detail.ow_state ?? {}).map((s) => `${s.orderNo} (${s.status})`).join(" · ") || "—"}</span>
                      </span>
                    </DetailRow>
                  ) : null}
                  {detail.jst_allocation_no ? <DetailRow label="JST">{detail.jst_allocation_no}</DetailRow> : null}
                  {detail.ow_owned && (detail.ow_link_state && detail.ow_link_state !== "ok" || detail.ow_error) ? (
                    <div className="rounded-xl border border-warn/30 bg-warn/8 p-3 text-xs space-y-2">
                      <p className="text-warn font-medium">
                        {detail.ow_link_state === "checking" ? L("กำลังตรวจสอบผลจาก OneWarehouse (อาจทำสำเร็จแล้ว) — โหลดสถานะล่าสุดก่อนกดซ้ำ", "Checking result from OneWarehouse (may already have succeeded) — refresh status before retrying", "正在核对 OneWarehouse 结果（可能已成功）— 请先刷新状态再重试")
                          : detail.ow_link_state === "partially_created" ? L("สร้างใบใน OneWarehouse ได้บางส่วน", "Document partially created in OneWarehouse", "已在 OneWarehouse 部分创建单据")
                          : detail.ow_link_state === "recovery_required" ? L("ต้องดำเนินการต่อให้ OneWarehouse ครบ", "OneWarehouse needs to be completed", "需继续完成 OneWarehouse 操作")
                          : L("คำสั่งล่าสุดกับ OneWarehouse ไม่สำเร็จ", "Last OneWarehouse command failed", "最近一次 OneWarehouse 操作失败")}
                      </p>
                      {detail.ow_error ? <p className="text-muted break-words">{detail.ow_error}</p> : null}
                      <div className="flex gap-2">
                        <button className="h-8 px-3 rounded-lg bg-brand text-brandInk text-xs font-medium" onClick={() => void run(() => owResume(detail), L("ดำเนินการต่อแล้ว", "Resumed", "已继续"))}>{L("ดำเนินการต่อเฉพาะส่วนที่ค้าง", "Resume pending steps only", "仅继续未完成部分")}</button>
                        <button className="h-8 px-3 rounded-lg border border-line text-xs" onClick={() => void run(() => owRefresh(detail), L("โหลดสถานะล่าสุดแล้ว", "Status refreshed", "已刷新状态"))}>{L("โหลดสถานะล่าสุด", "Refresh status", "刷新状态")}</button>
                      </div>
                    </div>
                  ) : null}
                  {detail.carrier ? <DetailRow label={L("ขนส่ง", "Carrier", "承运")}>{carriers.find((c) => c.id === detail.carrier)?.name ?? detail.carrier}{detail.tracking ? ` · ${detail.tracking}` : ""}</DetailRow> : null}
                  {detail.note ? <DetailRow label={t.common.note}>{detail.note}</DetailRow> : null}
                </div>

                <MissingProductsBanner transfer={detail} incoming={dirOf(detail) === "in"} canAdd={!!employee && dirOf(detail) === "in" && can(employee, "product.add_from_transfer")}
                  onUpdated={async (t) => { await reload(); setDetail(t); }} />
                {hasBlocked(detail) ? <p className="text-[11px] text-danger flex items-center gap-1.5"><CircleAlert size={13} /> {L("มีสินค้ายังไม่จัดประเภท Serial — ส่งไม่ได้จนกว่าจะจัดประเภท", "Unclassified serial item — cannot ship", "有未分类序列商品 — 不可发货")}</p> : null}
                {canReceive(detail) && branchId ? <SmartReceive transfer={detail} branchId={branchId} scanned={scanned} setScanned={setScanned} recvQty={recvQty} setRecvQty={setRecvQty} initialCode={scanCode} onInitialUsed={() => setScanCode(null)} /> : null}
                {canReceive(detail) ? <p className="text-[11px] text-muted flex items-center gap-1.5"><ScanLine size={13} /> {L("สแกน SN ที่รับจริงเทียบกับที่ส่งมา · กรอกจำนวนสำหรับสินค้าไม่ใช้ SN", "Scan received SNs vs shipped · enter qty for non-serial", "扫描实收序列")}</p> : null}

                {/* lines */}
                <div className="space-y-2">
                  {detail.items.map((it) => (
                    <LineCard key={it.product_id} it={it} incoming={incoming} locale={locale} L={L}
                      scanned={scanned[it.product_id] ?? []} recvQty={recvQty[it.product_id] ?? ""}
                      canScanOut={canScanOut(detail)} canReceive={canReceive(detail)}
                      onScan={() => setSn({ pid: it.product_id, name: it.name, qty: incoming ? (it.qty_shipped || it.qty_requested) : it.qty_requested, sku: it.sku, image: prodImg.get(it.product_id)?.image_url ?? skuImageUrl(it.sku) ?? prodImg.get(it.product_id)?.image_url ?? null })}
                      onQty={(v) => setRecvQty((r) => ({ ...r, [it.product_id]: v }))}
                      snChip={snChip} />
                  ))}
                </div>

                {/* dispatch form */}
                {canDispatch(detail) ? (
                  <div className="rounded-2xl border border-line p-3 space-y-2 bg-surface2/40">
                    <p className="text-xs font-semibold flex items-center gap-1.5"><Truck size={13} /> {L("ยืนยันส่งออก (เลือกขนส่งได้)", "Dispatch (carrier optional)", "发货")}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={disp.carrier} onChange={(e) => setDisp((d) => ({ ...d, carrier: e.target.value }))} className="h-9"><option value="">{L("— ขนส่ง —", "— Carrier —", "— 承运 —")}</option>{carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                      <Input value={disp.tracking} onChange={(e) => setDisp((d) => ({ ...d, tracking: e.target.value }))} placeholder={L("เลขพัสดุ", "Tracking", "运单号")} className="h-9" />
                    </div>
                  </div>
                ) : null}
                {isLiveMode() ? <div className="pt-1"><TransferFiles transferId={detail.id} stage={detail.status} /></div> : null}
              </div>
            ) : (
              <TransferTimeline rows={timeline} locale={locale} L={L} />
            )}
          </>
        ) : null}
      </Drawer>

      {/* SN scan modal (out/in) */}
      <SerialModal open={Boolean(sn)} onClose={() => setSn(null)} productName={sn?.name ?? ""} productImage={sn?.image} productSku={sn?.sku} qty={sn?.qty ?? 0}
        initial={sn ? scanned[sn.pid] ?? [] : []}
        onSave={(serials) => { if (sn) setScanned((s) => ({ ...s, [sn.pid]: serials })); setSn(null); }} />
    </PosPage>
  );
}

// บรรทัดสินค้าในใบโอน (ภาพรวม + ปุ่มสแกน + กระทบ SN ตอนรับ)
function LineCard({ it, incoming, locale, L, scanned, recvQty, canScanOut, canReceive, onScan, onQty, snChip }: {
  it: TransferItem; incoming: boolean; locale: string; L: (th: string, en: string, zh: string) => string;
  scanned: string[]; recvQty: string; canScanOut: boolean; canReceive: boolean;
  onScan: () => void; onQty: (v: string) => void; snChip: (c: number, t: number) => React.ReactNode;
}) {
  const shipped = it.shippedSerials?.map((s) => s.serialNo) ?? [];
  const rec = incoming && canReceive ? scanned : (canScanOut ? scanned : (incoming ? it.receivedSerials?.map((s) => s.serialNo) ?? [] : shipped));
  const rc = it.isSerialized && incoming ? reconcileSerials(shipped, scanned) : null;
  const target = incoming ? (it.qty_shipped || it.qty_requested) : it.qty_requested;
  const progress = it.isSerialized ? rec.length : (incoming ? Number(recvQty || 0) : it.qty_shipped);
  return (
    <div className="rounded-2xl border border-line p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-sm truncate">{it.name}{it.isSerialized === null ? <Badge tone="danger" className="ml-1">{L("ยังไม่จัดประเภท", "Unclassified", "未分类")}</Badge> : it.isSerialized ? <Barcode size={12} className="inline ml-1 text-brand" /> : null}</p>
          <p className="font-mono text-[10px] text-muted">{it.sku} · {L("ขอ", "Req", "请求")} {it.qty_requested}{it.qty_shipped ? ` · ${L("ส่ง", "Ship", "发")} ${it.qty_shipped}` : ""}</p>
        </div>
        <div className="shrink-0 text-right">
          {it.isSerialized ? snChip(progress, target) : null}
        </div>
      </div>
      <ItemJourney req={it.qty_requested}
        shipped={canScanOut && it.isSerialized ? scanned.length : it.qty_shipped}
        received={incoming ? (it.isSerialized ? scanned.length : Number(recvQty || 0)) : it.qty_received} unknown={!incoming && it.received_unknown} L={L} />
      {/* actions / reconcile */}
      {it.isSerialized && (canScanOut || canReceive) ? (
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          <button data-guide="pos-transfer-scan" onClick={onScan} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-brand/30 text-brand hover:bg-brand/8"><ScanLine size={13} /> {incoming ? L("สแกนรับ", "Scan in", "扫入") : L("สแกนออก", "Scan out", "扫出")} ({scanned.length}/{target})</button>
          {rc ? (
            <span className="text-[11px] flex items-center gap-2 flex-wrap">
              {rc.ok && rc.matched.length === target ? <span className="text-ok inline-flex items-center gap-0.5"><Check size={12} /> {L("ครบ", "Complete", "齐全")}</span> : null}
              {rc.missing.length ? <span className="text-amber-600">{L("ขาด", "Missing", "缺")} {rc.missing.length}</span> : null}
              {rc.extra.length ? <span className="text-danger">{L("ไม่ตรง", "Not shipped", "未发")} {rc.extra.length}</span> : null}
              {rc.duplicates.length ? <span className="text-danger">{L("ซ้ำ", "Dup", "重复")} {rc.duplicates.length}</span> : null}
            </span>
          ) : null}
        </div>
      ) : null}
      {!it.isSerialized && incoming && canReceive ? (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-[11px] text-muted">{L("รับจำนวน", "Receive qty", "收货数")}</span>
          <Input value={recvQty} inputMode="numeric" onChange={(e) => onQty(e.target.value.replace(/\D/g, ""))} className="h-8 w-20 text-center tnum" />
          <span className="text-[11px] text-muted">/ {target}</span>
        </div>
      ) : null}
      {it.isSerialized && !incoming && !canScanOut && it.qty_received ? <p className="text-[11px] text-muted mt-1">{L("รับแล้ว", "Received", "已收")} {it.qty_received}</p> : null}
    </div>
  );
}
