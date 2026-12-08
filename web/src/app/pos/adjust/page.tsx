"use client";

import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";

import { useEffect, useMemo, useState } from "react";
import { SlidersHorizontal, Search, Save } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listProducts, stockForBranch, recordAdjustment } from "@/lib/data/repo";
import type { Product, StockLevel } from "@/lib/types";
import { Button, Input, Select, Badge } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StockGrid, ChipGroup, type SCol } from "@/components/pos/stock-grid";
import { formatInt } from "@/lib/money";
import { IntegrationNotice, useOwBranchLink } from "@/components/pos/integration-notice";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { AdjustLive } from "@/components/pos/adjust-live";

export default function StockAdjustPage() {
  // โหมดจริง: ใบขอปรับ + อนุมัติแยกคน (0078) — ไม่ปรับยอดทันทีจากเครื่อง
  if (typeof window !== "undefined" && isLiveMode()) return <AdjustLive />;
  return <LocalAdjustPage />;
}

function LocalAdjustPage() {
  const owLink = useOwBranchLink(); // ผูกคลังกลาง = ปรับยอดที่ OneWarehouse เท่านั้น
  const { t, locale, pick } = useI18n();
  const toast = useToast();
  const { employee, branchId } = useSession();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  const [products, setProducts] = useCatalogProducts();
  const [stock, setStock] = useState<Map<string, StockLevel>>(new Map());
  const [values, setValues] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("correction");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);

  const REASONS = [
    { code: "correction", label: L("แก้ให้ตรงจริง", "Correction", "更正") },
    { code: "damaged", label: L("ชำรุด/เสียหาย", "Damaged", "损坏") },
    { code: "found", label: L("พบสินค้าเพิ่ม", "Found", "盘盈") },
    { code: "lost", label: L("สูญหาย", "Lost / shrinkage", "丢失") },
    { code: "transfer_error", label: L("โอนผิดพลาด", "Transfer error", "调拨差错") },
    { code: "other", label: L("อื่น ๆ", "Other", "其他") },
  ];

  async function reload() {
    if (!branchId) return;
    const [p, s] = await Promise.all([listProducts(), stockForBranch(branchId)]);
    setProducts(p); setStock(s);
  }
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [branchId]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products
      .filter((p) => p.is_stocked && stock.has(p.id))
      .filter((p) => (!term ? true : p.sku.toLowerCase().includes(term) || p.name_th.toLowerCase().includes(term) || (p.name_en ?? "").toLowerCase().includes(term)))
      .map((p) => ({ p, s: stock.get(p.id)! }));
  }, [products, stock, q]);

  const changed = useMemo(() => Object.entries(values).filter(([pid, v]) => {
    const s = stock.get(pid);
    return v !== "" && s && Number(v) !== s.qty_on_hand;
  }), [values, stock]);

  async function submit() {
    if (!employee || !branchId || !changed.length) return;
    setBusy(true);
    try {
      const lines = changed.map(([pid, v]) => {
        const s = stock.get(pid)!;
        const p = products.find((x) => x.id === pid)!;
        return { productId: pid, sku: p.sku, before: s.qty_on_hand, after: Number(v) };
      });
      const no = await recordAdjustment(branchId, employee.id, reason, note, lines);
      await reload();
      setValues({}); setNote("");
      toast.push({ tone: "ok", title: t.cmd.stockAdjust, body: `${no} · ${L("ปรับ", "adjusted", "调整")} ${lines.length} ${L("รายการ", "items", "项")}` });
    } finally {
      setBusy(false);
    }
  }

  if (!employee) return null;
  if (!can(employee, "inventory.adjust")) {
    return <div className="p-8 text-center text-sm text-muted">{L("ไม่มีสิทธิ์ปรับสต๊อก", "No permission to adjust stock", "无库存调整权限")}</div>;
  }

  type Row = (typeof rows)[number];
  const diffOf = (r: Row) => { const v = values[r.p.id] ?? ""; return v === "" ? null : Number(v) - r.s.qty_on_hand; };
  const shown = onlyChanged ? rows.filter((r) => { const d = diffOf(r); return d !== null && d !== 0; }) : rows;
  const plus = changed.reduce((s, [pid, v]) => { const d = Number(v) - (stock.get(pid)?.qty_on_hand ?? 0); return d > 0 ? s + d : s; }, 0);
  const minus = changed.reduce((s, [pid, v]) => { const d = Number(v) - (stock.get(pid)?.qty_on_hand ?? 0); return d < 0 ? s + d : s; }, 0);
  const cols: SCol<Row>[] = [
    { key: "sku", label: "SKU", w: 130, text: (r) => r.p.sku, render: (r) => <span className="font-mono text-[11.5px] text-muted" translate="no">{r.p.sku}</span> },
    { key: "name", label: t.admin.products, w: 280, text: (r) => pick({ th: r.p.name_th, en: r.p.name_en, zh: r.p.name_zh }), render: (r) => <span className="font-medium" translate="no">{pick({ th: r.p.name_th, en: r.p.name_en, zh: r.p.name_zh })}</span> },
    { key: "current", label: L("คงเหลือปัจจุบัน", "Current", "当前"), w: 110, type: "number", right: true, text: (r) => String(r.s.qty_on_hand), render: (r) => <span className={r.s.qty_on_hand < 0 ? "text-danger font-semibold" : ""}>{formatInt(r.s.qty_on_hand)}</span> },
    { key: "to", label: L("ปรับเป็น", "Adjust to", "调整为"), w: 130, type: "number", tone: "bg-warn text-white", text: (r) => values[r.p.id] ?? "",
      render: (r) => (
        <Input value={values[r.p.id] ?? ""} inputMode="numeric"
          onChange={(e) => setValues((c) => ({ ...c, [r.p.id]: e.target.value.replace(/[^\d]/g, "") }))}
          className="h-8 w-24 text-center tnum" placeholder={String(r.s.qty_on_hand)} />
      ) },
    { key: "diff", label: t.inventory.difference, w: 100, type: "number", right: true, text: (r) => { const d = diffOf(r); return d === null ? "" : String(d); },
      render: (r) => { const d = diffOf(r); return <b className={d === null || d === 0 ? "text-muted font-normal" : d < 0 ? "text-danger" : "text-ok"}>{d === null ? "—" : d > 0 ? `+${d}` : d}</b>; },
      total: <span className="text-[11.5px]"><span className="text-ok">+{formatInt(plus)}</span> / <span className="text-danger">{formatInt(minus)}</span></span> },
  ];

  return (
    <PosPage
      title={t.cmd.stockAdjust}
      icon={<SlidersHorizontal size={18} />}
      actions={
        <>
          {changed.length ? <Badge tone="warn">{changed.length} {L("รายการ", "items", "项")}</Badge> : null}
          <Button data-guide="posx-adjust-submit" variant="primary" loading={busy} disabled={!changed.length || owLink !== "unlinked"} onClick={() => void submit()}>
            <Save size={15} /> {t.common.save}
          </Button>
        </>
      }
    >
      <IntegrationNotice kind="stock" />
      <div className="px-4 sm:px-6 py-4 space-y-3">
        <div data-guide="posx-adjust-lines">
          <StockGrid<Row>
            id="pos-adjust-local"
            rows={shown}
            rowKey={(r) => r.p.id}
            cols={cols}
            rowClass={(r) => { const d = diffOf(r); return d ? "bg-warn/5" : ""; }}
            exportName="stock-adjust"
            exportTitle={L("ปรับสต๊อก", "Stock adjustment", "库存调整")}
            share={false}
            empty={onlyChanged ? L("ยังไม่ได้แก้ยอดรายการใด", "No rows changed yet", "尚未修改任何行") : t.common.empty}
            toolbar={
              <>
                <div data-guide="posx-adjust-search" className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.common.search} className="pl-9 h-9" />
                </div>
                <ChipGroup<"all" | "changed"> value={onlyChanged ? "changed" : "all"} onChange={(v) => setOnlyChanged(v === "changed")} options={[
                  { value: "all", label: L("ทั้งหมด", "All", "全部"), count: rows.length },
                  { value: "changed", label: L("ที่แก้แล้ว", "Changed", "已修改"), count: changed.length, tone: "warn" },
                ]} />
                <Select data-guide="posx-adjust-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-40 h-9">
                  {REASONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
                </Select>
                <Input data-guide="posx-adjust-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={L("หมายเหตุ (แนบทุกบรรทัดที่ปรับ)", "Note (attached to this adjustment)", "备注")} className="h-9 w-full sm:w-72" />
              </>
            }
            footer={<p className="text-[11px] text-muted">{L("พิมพ์ยอดใหม่ในช่อง “ปรับเป็น” · ช่องว่าง = ไม่ปรับ · ดาวน์โหลด Excel ได้อย่างเดียว (เอกสารภายใน)", "Type the new count in “Adjust to” · blank = unchanged · Excel only (internal document)", "在「调整为」输入新数量 · 空白 = 不调整 · 仅 Excel（内部单据）")}</p>}
          />
        </div>
      </div>
    </PosPage>
  );
}
