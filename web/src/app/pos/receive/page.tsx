"use client";

import { receivedText } from "@/lib/transfer/received";
import { owList } from "@/lib/onewarehouse/live";
import { isLiveMode } from "@/lib/supabase/client";
import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";
import { IntegrationNotice, useOwBranchLink } from "@/components/pos/integration-notice";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { nanoid } from "nanoid";
import { PackagePlus, Search, Plus, Trash2, Save, Truck, Clock, AlertTriangle, History, ExternalLink, Copy, ScanLine, Minus } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listProducts, stockForBranch, recordGoodsReceipt, listAudit, listTransfersForBranch, listBranches } from "@/lib/data/repo";
import type { AuditEntry, Branch, Product, StockLevel, Transfer } from "@/lib/types";
import { Button, Input, Field, Skeleton } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StockGrid, StockKpis, type SCol } from "@/components/pos/stock-grid";
import { INCOMING, trStatusLabel } from "@/components/pos/stock-drawer";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { formatInt } from "@/lib/money";
import { can } from "@/lib/permissions";

interface Line { id: string; product_id: string; sku: string; name: string; qty: number }
type Doc = { ref: string; time: string; supplier: string; po: string; note: string; qty: number; lines: number; skus: string[]; actor: string };
type Inc = { tr: Transfer; from: string; expected: number; received: number; outstanding: number; items: number; diff: boolean; open: boolean };

export default function GoodsReceivePage() {
  const owLink = useOwBranchLink();
  const { t, locale, pick, L } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const { employee, branchId } = useSession();

  const [products, setProducts] = useCatalogProducts();
  const [stock, setStock] = useState<Map<string, StockLevel>>(new Map());
  const [recent, setRecent] = useState<AuditEntry[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [supplier, setSupplier] = useState("");
  const [poRef, setPoRef] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  async function reload() {
    if (!branchId) return;
    setLoading(true);
    const [p, s, a, tr, b] = await Promise.all([listProducts(), stockForBranch(branchId), listAudit({ branchIds: [branchId] }), (isLiveMode() ? owList(branchId) : listTransfersForBranch(branchId)).catch(() => listTransfersForBranch(branchId).catch(() => [] as Transfer[])), listBranches().catch(() => [] as Branch[])]);
    setProducts(p); setStock(s); setRecent(a.filter((x) => x.action === "receive").slice(0, 300)); setTransfers(tr); setBranches(b); setLoading(false);
  }
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [branchId]);

  /** เพิ่มสินค้า — ตัวเดิมซ้ำ = +1 ชิ้น */
  function addProduct(p: Product) {
    setLines((l) => {
      const ex = l.find((x) => x.product_id === p.id);
      if (ex) return l.map((x) => (x.id === ex.id ? { ...x, qty: x.qty + 1 } : x));
      return [...l, { id: nanoid(), product_id: p.id, sku: p.sku, name: p.name_th, qty: 1 }];
    });
    setQ(""); searchRef.current?.focus();
  }
  const totalUnits = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines]);

  async function submit() {
    if (!branchId || !employee || !lines.length) return;
    setBusy(true);
    try {
      const grNo = await recordGoodsReceipt(branchId, employee.id, supplier, poRef, note, lines.map((l) => ({ productId: l.product_id, sku: l.sku, name: l.name, qty: l.qty })));
      setLines([]); setSupplier(""); setPoRef(""); setNote("");
      await reload();
      toast.push({ tone: "ok", title: t.cmd.goodsReceipt, body: `${grNo} · +${totalUnits} ${L("ชิ้น", "units", "件")}` });
    } catch (error) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Operation failed", "操作失败"), body: error instanceof Error ? error.message : String(error) }); }
    finally { setBusy(false); }
  }

  // ใบรับเข้าล่าสุด (รวมตามเลข GR)
  const recentDocs = useMemo(() => {
    const map = new Map<string, Doc>();
    for (const a of recent) {
      const d = (a.after_data ?? {}) as { qty?: number; supplier?: string; po_ref?: string; note?: string; sku?: string };
      const key = a.ref_no ?? a.id;
      const cur = map.get(key) ?? { ref: key, time: a.occurred_at, supplier: d.supplier ?? "", po: d.po_ref ?? "", note: d.note ?? "", qty: 0, lines: 0, skus: [], actor: a.actor_name ?? "" };
      cur.qty += d.qty ?? 0; cur.lines += 1; if (d.sku) cur.skus.push(`${d.sku}×${d.qty ?? 0}`);
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.time.localeCompare(a.time));
  }, [recent]);

  // ใบโอนที่กำลังส่งเข้าสาขานี้ (รอรับ) + ใบที่รับแล้วแต่มีผลต่าง — ของรอรับขึ้นก่อน
  const branchLabel = useMemo(() => new Map(branches.map((b) => [b.id, `${b.code ? b.code + " · " : ""}${locale === "th" ? b.name_th ?? b.name : b.name}`])), [branches, locale]);
  const incoming = useMemo<Inc[]>(() => {
    const out: Inc[] = [];
    for (const tr of transfers) {
      if (tr.to_branch_id !== branchId) continue;
      const expected = tr.items.reduce((s, it) => s + (it.qty_shipped || it.qty_requested), 0);
      const received = tr.items.reduce((s, it) => s + it.qty_received, 0);
      const open = INCOMING.includes(tr.status);
      const diff = !open && ["received", "partial_received", "completed"].includes(tr.status) && !tr.items.some((it) => it.received_unknown) && received !== expected;
      const openDisc = (tr.discrepancies ?? []).some((d) => d.status !== "resolved");
      if (!open && !diff && !openDisc) continue;
      out.push({ tr, from: branchLabel.get(tr.from_branch_id) ?? (tr.from_kind === "warehouse" ? L("คลังกลาง", "Central warehouse", "中央仓") : tr.from_branch_id), expected, received, outstanding: tr.items.reduce((s, it) => s + (it.received_unknown ? 0 : Math.max(0, (it.qty_shipped || it.qty_requested) - it.qty_received)), 0), items: tr.items.length, diff: diff || openDisc, open });
    }
    return out.sort((a, b) => Number(b.open) - Number(a.open) || b.tr.created_at.localeCompare(a.tr.created_at));
  }, [transfers, branchId, branchLabel, L]);

  const opts = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return products.filter((p) => p.is_stocked && (p.sku.toLowerCase().includes(term) || p.name_th.toLowerCase().includes(term) || (p.name_en ?? "").toLowerCase().includes(term) || (p.barcodes ?? []).some((b) => b.toLowerCase() === term))).slice(0, 8);
  }, [products, q]);
  // สแกนบาร์โค้ด/SKU แล้วกด Enter = เพิ่มทันที (ตรงตัวก่อน ไม่งั้นรายการแรก)
  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const term = q.trim().toLowerCase(); if (!term) return;
    const exact = products.find((p) => p.is_stocked && (p.sku.toLowerCase() === term || (p.barcodes ?? []).some((b) => b.toLowerCase() === term)));
    const hit = exact ?? opts[0];
    if (hit) { e.preventDefault(); addProduct(hit); }
  };

  if (!employee) return null;
  if (!can(employee, "inventory.adjust")) return <div className="p-8 text-center text-sm text-muted">{L("ไม่มีสิทธิ์รับสินค้าเข้า", "No permission", "无权限")}</div>;

  const clock = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const today = new Date().toDateString();
  const todayDocs = recentDocs.filter((d) => new Date(d.time).toDateString() === today);
  const openInc = incoming.filter((i) => i.open);

  const incCols: SCol<Inc>[] = [
    { key: "no", label: L("เลขที่ใบโอน", "Transfer no.", "调拨单号"), w: 150, text: (r) => r.tr.transfer_no, render: (r) => <span className="font-mono text-[11.5px] font-medium" translate="no">{r.tr.transfer_no}</span>,
      total: <span className="font-normal text-muted">{L(`${incoming.length} ใบ`, `${incoming.length} docs`, `${incoming.length} 单`)}</span> },
    { key: "from", label: L("จาก", "From", "来自"), w: 180, text: (r) => r.from },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 120, text: (r) => trStatusLabel(r.tr.status, L),
      render: (r) => <span className={clsx("px-2 py-0.5 rounded-full text-[11px]", r.open ? "bg-info/12 text-info" : "bg-surface2 text-muted")}>{trStatusLabel(r.tr.status, L)}</span> },
    { key: "items", label: L("รายการ", "Lines", "行数"), w: 70, type: "number", right: true, text: (r) => String(r.items) },
    { key: "expected", label: L("ส่งมา (คาด)", "Expected", "应收"), w: 90, type: "number", right: true, text: (r) => String(r.expected), total: formatInt(incoming.reduce((s, r) => s + r.expected, 0)) },
    { key: "received", label: L("รับแล้ว", "Received", "已收"), w: 84, type: "number", right: true, text: (r) => receivedText(r.tr.items, L), total: formatInt(incoming.reduce((s, r) => s + r.received, 0)) },
    { key: "outstanding", label: L("ค้างรับ", "Outstanding", "待收"), w: 84, type: "number", right: true, tone: "bg-info text-white", text: (r) => String(r.outstanding),
      render: (r) => (r.outstanding ? <b className="text-info">{formatInt(r.outstanding)}</b> : <span className="text-muted/60">—</span>), total: formatInt(incoming.reduce((s, r) => s + r.outstanding, 0)) },
    { key: "diff", label: L("ผลต่าง", "Discrepancy", "差异"), w: 110, text: (r) => (r.diff ? L("มีผลต่าง", "Discrepancy", "有差异") : ""),
      render: (r) => (r.diff ? <span className="px-2 py-0.5 rounded-full text-[11px] bg-danger/10 text-danger inline-flex items-center gap-1"><AlertTriangle size={10} />{r.received - r.expected > 0 ? `+${r.received - r.expected}` : r.received - r.expected || L("ค้างปิดเคส", "Open case", "待结案")}</span> : <span className="text-muted/60">—</span>) },
    { key: "created", label: L("สร้างเมื่อ", "Created", "创建于"), w: 130, type: "date", text: (r) => r.tr.created_at.slice(0, 16).replace("T", " "), render: (r) => <span className="text-muted">{clock(r.tr.created_at)}</span> },
    { key: "tracking", label: L("ขนส่ง", "Carrier", "物流"), w: 130, text: (r) => [r.tr.carrier, r.tr.tracking].filter(Boolean).join(" · ") },
  ];
  const incActions = (r: Inc): CtxItem[] => [
    { header: r.tr.transfer_no },
    { label: L("ไปสแกนรับที่หน้าโอนสินค้า", "Receive in Transfers", "前往调拨收货"), icon: <Truck size={13} />, onClick: () => router.push("/pos/transfers") },
    { label: L("คัดลอกเลขที่", "Copy number", "复制编号"), icon: <Copy size={13} />, onClick: () => void copyText(r.tr.transfer_no) },
  ];

  const docCols: SCol<Doc>[] = [
    { key: "ref", label: L("เลขที่รับเข้า", "Receipt no.", "入库单号"), w: 150, text: (r) => r.ref, render: (r) => <span className="font-mono text-[11.5px] font-medium" translate="no">{r.ref}</span>,
      total: <span className="font-normal text-muted">{L(`${recentDocs.length} ใบ`, `${recentDocs.length} docs`, `${recentDocs.length} 单`)}</span> },
    { key: "time", label: L("เวลา", "Time", "时间"), w: 130, type: "date", text: (r) => r.time.slice(0, 16).replace("T", " "), render: (r) => <span className="text-muted">{clock(r.time)}</span> },
    { key: "supplier", label: L("ผู้จัดจำหน่าย", "Supplier", "供应商"), w: 170, text: (r) => r.supplier },
    { key: "po", label: L("เลข PO", "PO", "采购单"), w: 120, text: (r) => r.po, render: (r) => <span className="font-mono text-[11.5px]" translate="no">{r.po}</span> },
    { key: "skus", label: L("สินค้า", "Items", "商品"), w: 280, text: (r) => r.skus.join(", "), render: (r) => <span className="text-muted" translate="no">{r.skus.join(", ")}</span> },
    { key: "lines", label: L("รายการ", "Lines", "行数"), w: 70, type: "number", right: true, text: (r) => String(r.lines) },
    { key: "qty", label: L("ชิ้น", "Units", "件数"), w: 80, type: "number", right: true, tone: "bg-ok text-white", text: (r) => String(r.qty), render: (r) => <b className="text-ok">+{formatInt(r.qty)}</b>, total: `+${formatInt(recentDocs.reduce((s, r) => s + r.qty, 0))}` },
    { key: "actor", label: L("ผู้รับ", "Received by", "收货人"), w: 120, text: (r) => r.actor },
    { key: "note", label: L("หมายเหตุ", "Note", "备注"), w: 160, text: (r) => r.note },
  ];

  return (
    <PosPage
      title={t.cmd.goodsReceipt}
      icon={<PackagePlus size={18} />}
      actions={
        <>
          {lines.length ? <span className="h-9 px-3 rounded-xl bg-ok/12 text-ok text-[12.5px] font-semibold inline-flex items-center tnum">+{formatInt(totalUnits)} {L("ชิ้น", "units", "件")} · {lines.length} {L("รายการ", "items", "项")}</span> : null}
          <Button data-guide="pos-receive-submit" variant="primary" loading={busy} disabled={!lines.length || owLink === "linked"} onClick={() => void submit()}><Save size={15} /> {L("รับเข้าสต๊อก", "Receive", "入库")}</Button>
        </>
      }
    >
      <IntegrationNotice kind={owLink === "linked" ? "stock" : "receipt"} />
      <div className="px-4 sm:px-6 py-4 space-y-4">
        <StockKpis cols="xl:grid-cols-4" items={[
          { key: "inc", label: L("ใบรอรับเข้า", "Awaiting receipt", "待收货单"), value: formatInt(openInc.length), icon: <Truck size={15} />, tone: openInc.length ? "info" : "neutral" },
          { key: "units", label: L("ชิ้นที่ค้างรับ", "Units outstanding", "待收件数"), value: formatInt(openInc.reduce((s, r) => s + r.outstanding, 0)), icon: <Clock size={15} />, tone: openInc.length ? "info" : "neutral" },
          { key: "diff", label: L("ใบมีผลต่าง", "With discrepancy", "有差异"), value: formatInt(incoming.filter((r) => r.diff).length), icon: <AlertTriangle size={15} />, tone: incoming.some((r) => r.diff) ? "danger" : "neutral" },
          { key: "today", label: L("รับเข้าวันนี้", "Received today", "今日入库"), value: `${formatInt(todayDocs.length)} · +${formatInt(todayDocs.reduce((s, d) => s + d.qty, 0))}`, icon: <History size={15} />, tone: todayDocs.length ? "ok" : "neutral", hint: L("ใบ · ชิ้น", "docs · units", "单 · 件") },
        ]} />

        {/* 1) ของที่กำลังส่งเข้า — รับที่หน้าโอนสินค้า (สแกน SN ตามจริง) */}
        {!loading && incoming.length ? (
          <section data-guide="pos-receive-incoming" className="space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold flex items-center gap-1.5"><Truck size={15} className="text-info" />{L("รอรับเข้า / มีผลต่าง", "Awaiting receipt / discrepancies", "待收货 / 有差异")}</h2>
              <Link href="/pos/transfers" className="ml-auto text-[12px] text-brand inline-flex items-center gap-1 hover:underline"><ExternalLink size={12} />{L("สแกนรับที่หน้าโอนสินค้า", "Scan to receive in Transfers", "在调拨页扫描收货")}</Link>
            </div>
            <StockGrid<Inc> id="pos-receive-incoming" rows={incoming} rowKey={(r) => r.tr.id} cols={incCols} actions={incActions} onOpen={() => router.push("/pos/transfers")}
              rowClass={(r) => (r.diff ? "bg-danger/[0.04]" : "")} defaultHidden={["tracking"]} maxH="max-h-[40vh]"
              exportName="incoming-transfers" exportTitle={L("ใบโอนรอรับเข้า", "Incoming transfers", "待收调拨单")} share={false} />
          </section>
        ) : null}

        {/* 2) สร้างใบรับเข้า */}
        <section className="rounded-2xl border border-line bg-surface p-3 sm:p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5"><PackagePlus size={15} className="text-ok" />{L("สร้างใบรับเข้า", "New goods receipt", "新建入库单")}</h2>
          <div data-guide="pos-receive-header" className="grid sm:grid-cols-3 gap-3">
            <Field label={L("ผู้จัดจำหน่าย / Supplier", "Supplier", "供应商")}><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder={L("เช่น Anker Thailand", "e.g. Anker Thailand", "供应商")} /></Field>
            <Field label={L("เลข PO / อ้างอิง", "PO / Reference", "采购单号")}><Input data-guide="pos-receive-po" value={poRef} onChange={(e) => setPoRef(e.target.value)} /></Field>
            <Field label={t.common.note}><Input data-guide="pos-receive-note" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
          <div data-guide="pos-receive-pick" className="relative">
            <ScanLine size={15} className="absolute left-3 top-[19px] -translate-y-1/2 text-muted" />
            <Input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder={L("สแกนบาร์โค้ด หรือค้นหา SKU / ชื่อสินค้า แล้วกด Enter เพื่อเพิ่ม", "Scan a barcode or search SKU / name, Enter to add", "扫描条码或搜索 SKU / 名称，回车添加")} className="pl-9 h-10" />
            {opts.length ? (
              <div className="absolute left-0 right-0 top-11 z-20 rounded-xl border border-line bg-surface shadow-pop divide-y divide-line/60 overflow-hidden">
                {opts.map((p) => (
                  <button key={p.id} type="button" onClick={() => addProduct(p)} className="w-full text-left px-3 py-2.5 text-[12.5px] flex items-center gap-2 hover:bg-surface2">
                    <Plus size={14} className="text-brand shrink-0" /><span className="font-mono text-[11.5px] text-muted shrink-0" translate="no">{p.sku}</span>
                    <span className="truncate" translate="no">{pick({ th: p.name_th, en: p.name_en, zh: p.name_zh })}</span>
                    <span className="ml-auto text-[11px] text-muted shrink-0">{L("คงเหลือ", "On hand", "现有")} {formatInt(stock.get(p.id)?.qty_on_hand ?? 0)}</span>
                  </button>
                ))}
              </div>
            ) : q.trim().length >= 2 ? <p className="mt-1 text-[11.5px] text-muted flex items-center gap-1"><Search size={11} />{L("ไม่พบสินค้าที่รับเข้าสต๊อกได้", "No stocked product matches", "无匹配的库存商品")}</p> : null}
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-separate border-spacing-0 text-[12.5px]" style={{ minWidth: 620 }}>
              <thead><tr style={{ height: 36 }} className="text-white text-[11.5px]">
                <th className="bg-brand w-9 text-white/60 text-[10px] font-normal">#</th>
                <th className="bg-brand text-left px-2 font-semibold">SKU</th>
                <th className="bg-brand text-left px-2 font-semibold">{t.admin.products}</th>
                <th className="bg-brand text-right px-2 font-semibold w-24">{L("คงเหลือ", "On hand", "现有")}</th>
                <th className="bg-ok text-center px-2 font-semibold w-40">{L("รับเข้า", "Receive qty", "入库量")}</th>
                <th className="bg-brand text-right px-2 font-semibold w-24">{L("หลังรับ", "After", "入库后")}</th>
                <th className="bg-brand w-12" />
              </tr></thead>
              <tbody>
                {lines.map((l, i) => {
                  const on = stock.get(l.product_id)?.qty_on_hand ?? 0;
                  const setQty = (n: number) => setLines((list) => list.map((x) => (x.id === l.id ? { ...x, qty: Math.max(0, n) } : x)));
                  return (
                    <tr key={l.id} style={{ height: 44 }} className={clsx("hover:bg-surface2/60", !l.qty && "bg-warn/5")}>
                      <td className="border-b border-line/50 text-center text-[10.5px] text-muted tnum">{i + 1}</td>
                      <td className="border-b border-line/50 px-2 font-mono text-[11.5px] text-muted" translate="no">{l.sku}</td>
                      <td className="border-b border-line/50 px-2" translate="no">{l.name}</td>
                      <td className="border-b border-line/50 px-2 text-right tnum text-muted">{formatInt(on)}</td>
                      <td className="border-b border-line/50 px-2">
                        <div className="flex items-center gap-1 justify-center">
                          <button type="button" onClick={() => setQty(l.qty - 1)} className="h-8 w-8 grid place-items-center rounded-lg border border-line hover:bg-surface2" aria-label="-1"><Minus size={13} /></button>
                          <Input value={l.qty} inputMode="numeric" onChange={(e) => setQty(Number(e.target.value.replace(/\D/g, "") || 0))} className="h-8 w-16 text-center tnum" />
                          <button type="button" onClick={() => setQty(l.qty + 1)} className="h-8 w-8 grid place-items-center rounded-lg border border-line hover:bg-surface2" aria-label="+1"><Plus size={13} /></button>
                        </div>
                      </td>
                      <td className="border-b border-line/50 px-2 text-right tnum font-semibold text-ok">{formatInt(on + l.qty)}</td>
                      <td className="border-b border-line/50 text-center"><button type="button" onClick={() => setLines((list) => list.filter((x) => x.id !== l.id))} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 mx-auto" aria-label={L("ลบ", "Remove", "删除")}><Trash2 size={14} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
              {lines.length ? (
                <tfoot><tr style={{ height: 36 }} className="font-semibold">
                  <td className="bg-surface2 border-t border-line" />
                  <td className="bg-surface2 border-t border-line px-2 text-muted font-normal" colSpan={3}>{L(`รวม ${lines.length} รายการ`, `${lines.length} items`, `共 ${lines.length} 项`)}</td>
                  <td className="bg-surface2 border-t border-line px-2 text-center tnum text-ok">+{formatInt(totalUnits)}</td>
                  <td className="bg-surface2 border-t border-line" colSpan={2} />
                </tr></tfoot>
              ) : null}
            </table>
            {!lines.length ? (
              <div className="py-8 px-4 text-center">
                <PackagePlus size={24} className="mx-auto text-muted" />
                <p className="mt-2 text-sm font-medium">{L("เพิ่มสินค้าที่รับเข้า", "Add items to receive", "添加入库商品")}</p>
                <p className="text-xs text-muted mt-1">{L("เลือกสินค้า + จำนวน แล้วกดรับเข้าสต๊อก — สต๊อกจะเพิ่มและบันทึกใน Ledger", "Pick items & qty, then receive — stock increases and logs to the ledger", "选择商品后入库")}</p>
              </div>
            ) : null}
          </div>
        </section>

        {/* 3) ประวัติรับเข้า */}
        <section data-guide="pos-receive-recent" className="space-y-2">
          <h2 className="text-sm font-semibold flex items-center gap-1.5"><History size={15} className="text-muted" />{L("รับเข้าล่าสุด", "Recent receipts", "最近入库")}</h2>
          {loading ? <div className="space-y-1.5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div> : (
            <StockGrid<Doc> id="pos-receive-recent" rows={recentDocs} rowKey={(r) => r.ref} cols={docCols} defaultHidden={["note"]} maxH="max-h-[50vh]"
              actions={(r) => [{ header: r.ref }, { label: L("คัดลอกเลขที่", "Copy number", "复制编号"), icon: <Copy size={13} />, onClick: () => void copyText(r.ref) }]}
              exportName="goods-receipts" exportTitle={L("ประวัติรับสินค้าเข้า", "Goods receipts", "入库记录")} share={false}
              empty={t.common.empty}
              footer={<p className="text-[11px] text-muted">{L("ดาวน์โหลดเป็น Excel ได้อย่างเดียว (ไม่มีลิงก์แชร์ เพราะมีชื่อผู้จัดจำหน่าย/ผู้รับภายใน)", "Excel download only (no share link — contains internal supplier/staff names)", "仅支持 Excel 下载（含内部供应商/员工姓名，不提供分享链接）")}</p>} />
          )}
        </section>
      </div>
    </PosPage>
  );
}
