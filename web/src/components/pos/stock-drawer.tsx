"use client";
// =====================================================================
// แผงรายละเอียดสินค้า (หน้าสต๊อกหน้าร้าน) — รูป + แยกยอดสต๊อก + ขายได้กี่วัน + ตามสาขา + Ledger + SN + ใบโอน/รับเข้าที่เกี่ยวข้อง
//   อ่านอย่างเดียว (ไม่แก้ยอด) · ข้อมูลจากเครื่อง (Dexie) ชุดเดียวกับแผงสินค้าเดิม
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import {
  Boxes, TrendingDown, RotateCcw, ArrowLeftRight, Package, ClipboardList, PackagePlus,
  MapPin, ScrollText, Hash, Gauge, CalendarClock, Truck, ImageOff, ShieldAlert, Lock, ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import { listOrders, listReturns, stockAll, listBranches, listAudit } from "@/lib/data/repo";
import { db } from "@/lib/offline/db";
import type { AuditEntry, Branch, Order, Product, ReturnDoc, StockLevel, Transfer } from "@/lib/types";
import { Drawer, DrawerTabs, DetailRow, Badge, EmptyState, Skeleton } from "@/components/ui";
import { formatTHB, formatInt } from "@/lib/money";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";

type Tab = "overview" | "location" | "ledger" | "serial" | "docs";
type Ledger = { time: string; type: string; delta: number; ref: string; tone: string; icon: React.ReactNode };
export const INCOMING: Transfer["status"][] = ["approved", "picking", "packed", "shipped", "in_transit", "partial_received"];
type LFn = (th: string, en: string, zh: string) => string;
/** ชื่อสถานะใบโอน 3 ภาษา */
export function trStatusLabel(s: Transfer["status"], L: LFn): string {
  const m: Record<Transfer["status"], [string, string, string]> = {
    draft: ["ร่าง", "Draft", "草稿"], pending_approval: ["รออนุมัติ", "Pending approval", "待审批"], approved: ["อนุมัติแล้ว", "Approved", "已批准"],
    picking: ["กำลังจัด", "Picking", "拣货中"], packed: ["แพ็กแล้ว", "Packed", "已打包"], shipped: ["ส่งแล้ว", "Shipped", "已发货"], in_transit: ["กำลังขนส่ง", "In transit", "运输中"],
    received: ["รับแล้ว", "Received", "已收货"], partial_received: ["รับบางส่วน", "Partly received", "部分收货"], completed: ["เสร็จสิ้น", "Completed", "已完成"],
    cancelled: ["ยกเลิก", "Cancelled", "已取消"], rejected: ["ปฏิเสธ", "Rejected", "已拒绝"],
  };
  const v = m[s]; return v ? L(v[0], v[1], v[2]) : s;
}
/** จำนวนที่กำลังส่งเข้าสาขา (ส่งแล้ว/อนุมัติแล้ว แต่ยังรับไม่ครบ) ต่อ product_id */
export function incomingByProduct(transfers: Transfer[], branchId: string | null): Map<string, number> {
  const m = new Map<string, number>();
  for (const tr of transfers) {
    if (tr.to_branch_id !== branchId || !INCOMING.includes(tr.status)) continue;
    for (const it of tr.items) { const n = Math.max(0, (it.qty_shipped || it.qty_requested) - it.qty_received); if (n) m.set(it.product_id, (m.get(it.product_id) ?? 0) + n); }
  }
  return m;
}

export function StockDrawer({
  product, branchId, level, categoryName, brandName, onClose,
}: {
  product: Product | null;
  branchId: string | null;
  level?: StockLevel;
  categoryName?: string;
  brandName?: string;
  onClose: () => void;
}) {
  const { t, locale, pick, L } = useI18n();
  const { employee } = useSession();
  const showCost = employee ? can(employee, "report.cost") : false;
  const onHand = level?.qty_on_hand ?? 0;

  const [tab, setTab] = useState<Tab>("overview");
  const [orders, setOrders] = useState<Order[]>([]);
  const [returns, setReturns] = useState<ReturnDoc[]>([]);
  const [allStock, setAllStock] = useState<(StockLevel & { key: string })[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    if (!product || !branchId) return;
    setTab("overview"); setLoading(true); setImgErr(false);
    let alive = true;
    void (async () => {
      const from = new Date(); from.setDate(from.getDate() - 90);
      const [o, r, s, tr, b, a] = await Promise.all([
        listOrders({ branchIds: [branchId], from }),
        listReturns([branchId]),
        stockAll(),
        db().transfers.reverse().sortBy("created_at") as Promise<Transfer[]>,
        listBranches(),
        listAudit({ branchIds: [branchId] }),
      ]);
      if (!alive) return;
      setOrders(o); setReturns(r); setAllStock(s); setTransfers(tr); setBranches(b);
      setAudits(a.filter((x) => x.action === "adjustment" || x.action === "stock_count" || x.action === "receive"));
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [product, branchId]);

  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, locale === "th" ? b.name_th ?? b.name : b.name])), [branches, locale]);
  const clock = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  // ----- ledger (สาขานี้) — ยอดคงเหลือสะสมที่จบตรงกับคงเหลือปัจจุบัน -----
  const ledger = useMemo(() => {
    if (!product) return [] as (Ledger & { balance: number })[];
    const ev: Ledger[] = [];
    for (const o of orders) {
      if (o.status === "voided") continue;
      const q = o.items.filter((it) => it.sku === product.sku).reduce((s, it) => s + it.qty, 0);
      if (q) ev.push({ time: o.created_at, type: L("ขาย", "Sale", "销售"), delta: -q, ref: o.order_no, tone: "danger", icon: <TrendingDown size={13} /> });
    }
    for (const r of returns) {
      const q = r.items.filter((it) => it.sku === product.sku && it.condition === "sellable").reduce((s, it) => s + it.qty, 0);
      if (q) ev.push({ time: r.created_at, type: r.type === "exchange" ? L("เปลี่ยนสินค้า", "Exchange", "换货") : L("คืนสินค้า", "Return", "退货"), delta: q, ref: r.return_no, tone: "warn", icon: <RotateCcw size={13} /> });
    }
    for (const tr of transfers) {
      const line = tr.items.find((it) => it.sku === product.sku);
      if (!line) continue;
      if (tr.to_branch_id === branchId && line.qty_received) ev.push({ time: tr.created_at, type: L("รับโอน", "Transfer in", "调入"), delta: line.qty_received, ref: tr.transfer_no, tone: "info", icon: <ArrowLeftRight size={13} /> });
      if (tr.from_branch_id === branchId && line.qty_shipped) ev.push({ time: tr.created_at, type: L("โอนออก", "Transfer out", "调出"), delta: -line.qty_shipped, ref: tr.transfer_no, tone: "info", icon: <ArrowLeftRight size={13} /> });
    }
    for (const a of audits) {
      const d = a.after_data as { sku?: string; delta?: number } | null;
      if (d?.sku === product.sku && typeof d.delta === "number" && d.delta !== 0)
        ev.push({ time: a.occurred_at, type: a.action === "stock_count" ? L("ตรวจนับ", "Count", "盘点") : a.action === "receive" ? L("รับเข้า", "Receive", "入库") : L("ปรับสต๊อก", "Adjustment", "调整"), delta: d.delta, ref: a.ref_no ?? "-", tone: a.action === "receive" ? "info" : "warn", icon: a.action === "receive" ? <PackagePlus size={13} /> : <ClipboardList size={13} /> });
    }
    ev.sort((a, b) => a.time.localeCompare(b.time));
    const totalDelta = ev.reduce((s, e) => s + e.delta, 0);
    let bal = onHand - totalDelta;
    return ev.map((e) => { bal += e.delta; return { ...e, balance: bal }; }).reverse();
  }, [product, orders, returns, transfers, audits, branchId, onHand, L]);

  const byLocation = useMemo(() => {
    if (!product) return [];
    return allStock
      .filter((s) => s.product_id === product.id)
      .map((s) => ({ branch: branchName.get(s.branch_id) ?? s.branch_id, qty: s.qty_on_hand, reserved: s.qty_reserved, sellable: Math.max(0, s.qty_on_hand - (s.qty_reserved ?? 0) - (s.qty_quarantine ?? 0)), isHere: s.branch_id === branchId }))
      .sort((a, b) => b.sellable - a.sellable);
  }, [product, allStock, branchName, branchId]);
  const totalOnHand = byLocation.reduce((s, l) => s + l.qty, 0);

  const stats = useMemo(() => {
    if (!product) return { velocity: 0, dos: 0, latestSale: null as string | null, sold30: 0 };
    const from30 = Date.now() - 30 * 86400000;
    let sold30 = 0; let latestSale: string | null = null;
    for (const o of orders) {
      if (o.status === "voided") continue;
      const q = o.items.filter((it) => it.sku === product.sku).reduce((s, it) => s + it.qty, 0);
      if (!q) continue;
      if (!latestSale || o.created_at > latestSale) latestSale = o.created_at;
      if (new Date(o.created_at).getTime() >= from30) sold30 += q;
    }
    const velocity = sold30 / 30;
    return { velocity, dos: velocity > 0 ? onHand / velocity : Infinity, latestSale, sold30 };
  }, [product, orders, onHand]);

  // ใบโอนที่เกี่ยวกับสินค้านี้ (เข้า/ออกสาขานี้) + ใบรับเข้า
  const docs = useMemo(() => {
    if (!product) return { trs: [] as { tr: Transfer; dir: "in" | "out"; req: number; shipped: number; received: number; unknown?: boolean }[], receipts: [] as { ref: string; time: string; qty: number; supplier: string }[] };
    const trs = transfers
      .filter((tr) => (tr.to_branch_id === branchId || tr.from_branch_id === branchId) && tr.items.some((it) => it.product_id === product.id || it.sku === product.sku))
      .map((tr) => { const it = tr.items.find((x) => x.product_id === product.id || x.sku === product.sku)!; return { tr, dir: (tr.to_branch_id === branchId ? "in" : "out") as "in" | "out", req: it.qty_requested, shipped: it.qty_shipped, received: it.qty_received, unknown: it.received_unknown }; })
      .slice(0, 30);
    const receipts = audits.filter((a) => a.action === "receive" && (a.after_data as { sku?: string } | null)?.sku === product.sku)
      .map((a) => { const d = (a.after_data ?? {}) as { qty?: number; supplier?: string }; return { ref: a.ref_no ?? a.id, time: a.occurred_at, qty: d.qty ?? 0, supplier: d.supplier ?? "" }; })
      .slice(0, 30);
    return { trs, receipts };
  }, [product, transfers, audits, branchId]);
  const incoming = docs.trs.filter((d) => d.dir === "in" && INCOMING.includes(d.tr.status)).reduce((s, d) => s + Math.max(0, (d.shipped || d.req) - d.received), 0);

  // SN: ขายไปแล้ว · รับเข้าสาขานี้ทางใบโอน · พักตรวจ (นอกใบโอน)
  const serials = useMemo(() => {
    if (!product?.track_serial) return [] as { serial: string; kind: "sold" | "in" | "quarantine"; ref: string; date: string }[];
    const out: { serial: string; kind: "sold" | "in" | "quarantine"; ref: string; date: string }[] = [];
    for (const o of orders) {
      if (o.status === "voided") continue;
      for (const it of o.items) if (it.sku === product.sku) for (const sn of it.serials) out.push({ serial: sn, kind: "sold", ref: o.order_no, date: o.created_at });
    }
    const sold = new Set(out.map((x) => x.serial));
    for (const tr of transfers) {
      if (tr.to_branch_id !== branchId) continue;
      for (const it of tr.items) {
        if (it.product_id !== product.id && it.sku !== product.sku) continue;
        for (const s of it.receivedSerials ?? []) if (!sold.has(s.serialNo)) out.push({ serial: s.serialNo, kind: "in", ref: tr.transfer_no, date: s.at });
        for (const s of it.quarantinedSerials ?? []) out.push({ serial: s.serialNo, kind: "quarantine", ref: tr.transfer_no, date: s.at });
      }
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [product, orders, transfers, branchId]);

  if (!product) return null;
  const rp = Math.max(level?.reorder_point ?? 0, product.reorder_point ?? 0);
  const reserved = level?.qty_reserved ?? 0, quarantine = level?.qty_quarantine ?? 0;
  const sellable = Math.max(0, onHand - reserved - quarantine);

  const tabs: { value: Tab; label: React.ReactNode }[] = [
    { value: "overview", label: L("ภาพรวม", "Overview", "概览") },
    { value: "location", label: `${L("ตามสาขา", "By location", "按门店")} (${byLocation.length})` },
    { value: "ledger", label: `Ledger (${ledger.length})` },
    ...(product.track_serial ? [{ value: "serial" as Tab, label: `Serial (${serials.length})` }] : []),
    { value: "docs", label: `${L("ใบโอน/รับเข้า", "Transfers/receipts", "调拨/入库")} (${docs.trs.length + docs.receipts.length})` },
  ];

  const stockBadge = onHand < 0 ? <Badge tone="danger">{L("ติดลบ", "Negative", "负库存")}</Badge>
    : onHand <= 0 ? <Badge tone="danger">{t.pos.outOfStock}</Badge>
    : onHand <= rp ? <Badge tone="warn">{t.inventory.lowStock}</Badge> : <Badge tone="ok">OK</Badge>;

  const breakdown: { label: string; value: number; tone?: string; hint: string }[] = [
    { label: L("คงเหลือ (On hand)", "On hand", "现有"), value: onHand, tone: onHand < 0 ? "text-danger" : "", hint: L("ของที่อยู่ในสาขาจริง", "Physically in the branch", "门店实物") },
    { label: L("จองโอนออก", "Reserved out", "调出预留"), value: reserved, hint: L("ใบโอนขาออกที่ยังไม่ถึงปลายทาง", "Outgoing transfers not yet received", "未到达的调出单") },
    { label: L("พักตรวจ", "Quarantine", "待检"), value: quarantine, tone: quarantine ? "text-warn" : "", hint: L("ชำรุด/SN ผิด ขายไม่ได้", "Damaged / wrong SN, not sellable", "损坏/SN 错误，不可售") },
    { label: L("พร้อมขาย", "Sellable", "可售"), value: sellable, tone: sellable <= 0 ? "text-danger" : "text-ok", hint: L("คงเหลือ − จอง − พักตรวจ", "On hand − reserved − quarantine", "现有 − 预留 − 待检") },
    { label: L("จองบิล", "Reserved (orders)", "订单预留"), value: level?.qty_reserved_order ?? 0, hint: L("จองตามบิล/พักบิลที่ยังไม่ส่งออก", "Reserved for orders not yet shipped", "订单预留") },
    { label: L("กันสต๊อก", "Held", "保留"), value: level?.qty_held ?? 0, hint: L("กันไว้เอง ขายไม่ได้จนปล่อย", "Manually held until released", "手动保留") },
    { label: L("กำลังส่งออก", "On the way out", "在途调出"), value: level?.qty_otwo ?? 0, hint: L("สแกนออกแล้วยังไม่ถึงปลายทาง", "Scanned out, not yet arrived", "已出库未到达") },
    { label: L("กำลังส่งเข้า", "Incoming", "在途调入"), value: incoming, tone: incoming ? "text-info" : "", hint: L("ใบโอนเข้าสาขานี้ที่ยังรับไม่ครบ", "Transfers into this branch not yet fully received", "未收完的调入单") },
  ];

  return (
    <Drawer open={Boolean(product)} onClose={onClose} width="lg"
      title={pick({ th: product.name_th, en: product.name_en, zh: product.name_zh })}
      subtitle={<span className="font-mono" translate="no">{product.sku}</span>}
      badge={stockBadge}>
      <DrawerTabs value={tab} options={tabs} onChange={setTab} />
      <div data-guide="posx-stock-drawer" className="p-5">
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-9" />)}</div>
        ) : tab === "overview" ? (
          <div className="space-y-4">
            <div className="flex gap-4 items-start">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border border-line bg-surface2 grid place-items-center overflow-hidden shrink-0">
                {product.image_url && !imgErr
                  ? <img src={product.image_url} alt="" className="w-full h-full object-contain" onError={() => setImgErr(true)} /> // eslint-disable-line @next/next/no-img-element
                  : <ImageOff size={26} className="text-muted" />}
              </div>
              <div className="min-w-0 flex-1 grid grid-cols-3 gap-2">
                {[
                  [L("พร้อมขาย", "Sellable", "可售"), formatInt(sellable), <Boxes size={15} key="a" />],
                  [L("ขาย/วัน", "Sales/day", "日均"), stats.velocity.toFixed(1), <Gauge size={15} key="b" />],
                  [L("พอขาย", "Days of stock", "可售天数"), stats.dos === Infinity ? "∞" : `${Math.round(stats.dos)}${L(" วัน", "d", "天")}`, <CalendarClock size={15} key="c" />],
                ].map(([label, val, ic], i) => (
                  <div key={i} className="rounded-xl bg-surface2 px-3 py-2.5 min-w-0">
                    <span className="text-muted">{ic}</span>
                    <p className="text-lg font-semibold tnum mt-1 leading-none truncate">{val as string}</p>
                    <p className="text-[10px] text-muted mt-1 truncate">{label as string}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="eyebrow mb-1.5">{L("แยกยอดสต๊อก (สาขานี้)", "Stock breakdown (this branch)", "库存明细（本店）")}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {breakdown.map((b) => (
                  <div key={b.label} title={b.hint} className="rounded-xl border border-line px-3 py-2 min-w-0">
                    <p className="text-[10.5px] text-muted truncate">{b.label}</p>
                    <p className={`text-base font-semibold tnum ${b.tone ?? ""}`}>{formatInt(b.value)}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={L("แบรนด์", "Brand", "品牌")}>{brandName || "—"}</DetailRow>
              <DetailRow label={L("หมวดหมู่", "Category", "品类")}>{categoryName || "—"}</DetailRow>
              <DetailRow label={t.common.price}>{formatTHB(product.price)}</DetailRow>
              {showCost ? <DetailRow label={L("ต้นทุน", "Cost", "成本")}>{formatTHB(product.cost)}</DetailRow> : null}
              <DetailRow label={L("จุดสั่งซื้อ (Reorder)", "Reorder point", "补货点")}>{rp || "—"}</DetailRow>
              <DetailRow label={L("รวมทุกสาขา", "All branches", "全门店")}>{formatInt(totalOnHand)}</DetailRow>
              <DetailRow label={L("ขาย 30 วัน", "Sold 30d", "30天销量")}>{formatInt(stats.sold30)}</DetailRow>
              <DetailRow label={L("ขายล่าสุด", "Latest sale", "最近销售")}>{stats.latestSale ? clock(stats.latestSale) : "—"}</DetailRow>
              <DetailRow label={L("เข้าคลังล่าสุด", "Last stocked in", "最近入库")}>{level?.last_in_at ? clock(level.last_in_at) : "—"}</DetailRow>
              <DetailRow label={L("รับประกัน", "Warranty", "保修")}>{product.warranty_months ? `${product.warranty_months} ${L("เดือน", "mo", "月")}` : "—"}</DetailRow>
              <DetailRow label="Serial / IMEI">{product.track_serial ? L("ติดตาม", "Tracked", "跟踪") : "—"}</DetailRow>
              {product.barcodes?.length ? <DetailRow label={L("บาร์โค้ด", "Barcode", "条码")}><span className="font-mono text-xs" translate="no">{product.barcodes.join(", ")}</span></DetailRow> : null}
            </div>
            {quarantine > 0 ? (
              <div className="rounded-xl bg-warn/10 border border-warn/25 px-4 py-3 text-xs text-warn flex items-start gap-2">
                <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                <span>{L(`มีของพักตรวจ ${quarantine} ชิ้น — ยังขายไม่ได้จนกว่าจะตรวจ/ปิดเคสผลต่างในหน้าโอนสินค้า`, `${quarantine} unit(s) in quarantine — not sellable until inspected / the discrepancy is closed in Transfers`, `${quarantine} 件待检 — 在调拨页处理差异前不可售`)}</span>
              </div>
            ) : null}
            {(level?.qty_held ?? 0) > 0 ? (
              <div className="rounded-xl bg-surface2 px-4 py-3 text-xs text-muted flex items-start gap-2">
                <Lock size={14} className="mt-0.5 shrink-0" />
                <span>{L(`กันสต๊อกไว้ ${level?.qty_held} ชิ้น`, `${level?.qty_held} unit(s) held`, `已保留 ${level?.qty_held} 件`)}</span>
              </div>
            ) : null}
            {onHand <= rp && stats.velocity > 0 ? (
              <div className="rounded-xl bg-warn/10 border border-warn/25 px-4 py-3 text-xs text-warn flex items-start gap-2">
                <Package size={14} className="mt-0.5 shrink-0" />
                <span>{L("คาดหมดภายใน", "Est. stockout in", "预计缺货")} ~{Math.max(0, Math.round(stats.dos))} {L("วัน", "days", "天")} · {L("แนะนำเติมสต๊อก/ขอโอนจากสาขาที่มีมากที่สุด", "consider restock or transfer from the branch with the most stock", "建议补货或调拨")}</span>
              </div>
            ) : null}
          </div>
        ) : tab === "location" ? (
          <div className="space-y-1.5">
            {byLocation.map((l, i) => (
              <div key={i} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border ${l.isHere ? "border-brand/40 bg-brand/5" : "border-line"}`}>
                <MapPin size={14} className="text-muted shrink-0" />
                <span className="text-xs flex-1 truncate">{l.branch}{l.isHere ? ` · ${L("สาขานี้", "here", "本店")}` : ""}</span>
                {l.reserved ? <span className="text-[10px] text-muted">{L("จอง", "rsv", "预留")} {l.reserved}</span> : null}
                <span className="text-[10px] text-muted">{L("คงเหลือ", "on hand", "现有")} {formatInt(l.qty)}</span>
                <span className={`text-sm font-semibold tnum ${l.sellable <= 0 ? "text-danger" : ""}`} title={L("พร้อมขาย", "Sellable", "可售")}>{formatInt(l.sellable)}</span>
              </div>
            ))}
            {!byLocation.length ? <EmptyState title={t.common.empty} /> : null}
          </div>
        ) : tab === "ledger" ? (
          ledger.length ? (
            <div className="rounded-2xl border border-line overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[10px] uppercase bg-brand text-white">
                    <th className="text-left font-semibold px-3 py-2">{t.common.time}</th>
                    <th className="text-left font-semibold px-3 py-2">{L("ประเภท", "Type", "类型")}</th>
                    <th className="text-left font-semibold px-3 py-2">Ref</th>
                    <th className="text-right font-semibold px-3 py-2">Δ</th>
                    <th className="text-right font-semibold px-3 py-2">{L("คงเหลือ", "Balance", "余额")}</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((e, i) => (
                    <tr key={i} className="border-t border-line/60">
                      <td className="px-3 py-2 text-muted whitespace-nowrap">{clock(e.time)}</td>
                      <td className="px-3 py-2"><span className="inline-flex items-center gap-1"><span className={e.tone === "danger" ? "text-danger" : e.tone === "warn" ? "text-warn" : "text-info"}>{e.icon}</span>{e.type}</span></td>
                      <td className="px-3 py-2 font-mono text-[10px]" translate="no">{e.ref}</td>
                      <td className={`px-3 py-2 text-right tnum font-semibold ${e.delta < 0 ? "text-danger" : "text-ok"}`}>{e.delta > 0 ? `+${e.delta}` : e.delta}</td>
                      <td className="px-3 py-2 text-right tnum">{e.balance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState icon={<ScrollText size={22} />} title={L("ยังไม่มีความเคลื่อนไหว", "No movement", "暂无变动")} />
        ) : tab === "serial" ? (
          serials.length ? (
            <div className="space-y-1.5">
              {serials.map((s, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <Hash size={13} className="text-muted shrink-0" />
                  <span className="font-mono text-xs flex-1 truncate" translate="no">{s.serial}</span>
                  {s.kind === "sold" ? <Badge tone="neutral">{L("ขายแล้ว", "Sold", "已售")}</Badge> : s.kind === "in" ? <Badge tone="ok">{L("รับเข้า", "Received", "已收")}</Badge> : <Badge tone="warn">{L("พักตรวจ", "Quarantine", "待检")}</Badge>}
                  <span className="text-[10px] text-muted font-mono" translate="no">{s.ref}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={<Hash size={22} />} title={L("ยังไม่มี Serial ที่บันทึกในเครื่อง", "No serials recorded on this device", "本机暂无序列号记录")} />
        ) : tab === "docs" ? (
          <div className="space-y-4">
            <div>
              <p className="eyebrow mb-1.5 flex items-center gap-1.5"><Truck size={12} />{L("ใบโอน", "Transfers", "调拨单")}</p>
              {docs.trs.length ? (
                <div className="rounded-2xl border border-line overflow-hidden">
                  <table className="w-full text-xs">
                    <thead><tr className="text-[10px] bg-brand text-white">
                      <th className="text-left font-semibold px-3 py-2">{L("เลขที่", "No.", "编号")}</th>
                      <th className="text-left font-semibold px-3 py-2">{L("ทิศทาง", "Dir.", "方向")}</th>
                      <th className="text-right font-semibold px-3 py-2">{L("ส่ง", "Sent", "发出")}</th>
                      <th className="text-right font-semibold px-3 py-2">{L("รับ", "Recv.", "收到")}</th>
                      <th className="text-left font-semibold px-3 py-2">{L("สถานะ", "Status", "状态")}</th>
                    </tr></thead>
                    <tbody>{docs.trs.map((d) => {
                      const sent = d.shipped || d.req, short = d.dir === "in" && ["received", "completed", "partial_received"].includes(d.tr.status) && !d.unknown && d.received < sent;
                      return (
                        <tr key={d.tr.id} className="border-t border-line/60">
                          <td className="px-3 py-2 font-mono text-[10.5px]" translate="no">{d.tr.transfer_no}<span className="block text-[10px] text-muted font-sans">{clock(d.tr.created_at)}</span></td>
                          <td className="px-3 py-2">{d.dir === "in" ? L("เข้า", "In", "调入") : L("ออก", "Out", "调出")}</td>
                          <td className="px-3 py-2 text-right tnum">{sent}</td>
                          <td className={`px-3 py-2 text-right tnum ${short ? "text-danger font-semibold" : ""}`}>{d.unknown ? L("ยังไม่ทราบ", "Unknown", "未知") : d.received}</td>
                          <td className="px-3 py-2"><Badge tone={INCOMING.includes(d.tr.status) ? "info" : ["cancelled", "rejected"].includes(d.tr.status) ? "neutral" : "ok"}>{trStatusLabel(d.tr.status, L)}</Badge></td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                </div>
              ) : <p className="text-xs text-muted">{L("ไม่มีใบโอนของสินค้านี้", "No transfers for this item", "此商品无调拨单")}</p>}
              <Link href="/pos/transfers" className="mt-2 inline-flex items-center gap-1 text-xs text-brand hover:underline"><ExternalLink size={12} />{L("ไปหน้าโอนสินค้า", "Open transfers", "打开调拨")}</Link>
            </div>
            <div>
              <p className="eyebrow mb-1.5 flex items-center gap-1.5"><PackagePlus size={12} />{L("รับเข้า", "Goods receipts", "入库")}</p>
              {docs.receipts.length ? (
                <div className="space-y-1.5">{docs.receipts.map((r) => (
                  <div key={r.ref + r.time} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                    <span className="font-mono text-[11px] flex-1 truncate" translate="no">{r.ref}</span>
                    <span className="text-[10.5px] text-muted truncate">{r.supplier || "—"} · {clock(r.time)}</span>
                    <b className="text-xs tnum text-ok">+{formatInt(r.qty)}</b>
                  </div>
                ))}</div>
              ) : <p className="text-xs text-muted">{L("ไม่มีใบรับเข้าของสินค้านี้", "No receipts for this item", "此商品无入库记录")}</p>}
            </div>
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}
