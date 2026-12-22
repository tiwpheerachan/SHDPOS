"use client";
// =====================================================================
// สต๊อก › รายสาขา — ทุกสาขาเทียบกันในตารางเดียว (เรื่องที่ต้องทำก่อนอยู่บนสุด) + เส้นทางโอนที่แนะนำ
//   กดสาขา = หน้าของสาขานั้น (ใช้รายการสินค้า/แดชบอร์ดชุดเดียวกับภาพรวม)
// =====================================================================
import { useMemo } from "react";
import { ArrowRight, Download } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt, formatTHB } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { XTable, type XCol } from "@/components/admin/xtable";
import type { StockProducts } from "@/lib/server/stock-products";
import { focusBranch, transferRoutes } from "@/lib/stock-status";
import { VIOLET, useStockText, type ProductFilter, type Row } from "@/components/admin/stock-ui";

type BR = { id: string; code: string; name: string; skus: number; on_hand: number; available: number; sold: number; cover: number | null; move: number; order: number; check: number; blocked: number; old: number; qty_in: number; qty_out: number; value: number | null; last_move: string | null; counted: string | null };

export function StockBranches({ d, days, onBranch }: { d: StockProducts; days: number; onBranch: (id: string, f?: Partial<ProductFilter>) => void }) {
  const { L } = useI18n(), X = useStockText(d, days, "");
  const rows = useMemo(() => d.branches.map((br): BR => {
    const x: BR = { id: br.id, code: br.code, name: br.name, skus: 0, on_hand: 0, available: 0, sold: 0, cover: null, move: 0, order: 0, check: 0, blocked: 0, old: 0, qty_in: 0, qty_out: 0, value: null, last_move: null, counted: null };
    for (const p of d.rows) {
      const b = p.branches.find((z) => z.branch_id === br.id); if (!b) continue;
      const r = focusBranch(p, br.id, days) as Row;
      if (b.on_hand > 0) x.skus++;
      x.on_hand += b.on_hand; x.available += Math.max(0, b.available); x.sold += b.sold; x.qty_in += b.qty_in ?? 0; x.qty_out += b.qty_out ?? 0; x.old += (b.age?.[3] ?? 0) + (b.age?.[4] ?? 0);
      if (r.status === "move") x.move++; else if (r.status === "out" || r.status === "low") x.order++; else if (r.status === "check") x.check++; else if (r.status === "blocked") x.blocked++;
      if (p.unit_cost != null) x.value = (x.value ?? 0) + p.unit_cost * b.on_hand;
      if (b.last_move && (!x.last_move || b.last_move > x.last_move)) x.last_move = b.last_move;
      if (b.counted_at && (!x.counted || b.counted_at > x.counted)) x.counted = b.counted_at;
    }
    x.cover = x.sold > 0 ? x.available / (x.sold / days) : null;
    return x;
  }).sort((a, b) => (b.move + b.order + b.check) - (a.move + a.order + a.check) || b.on_hand - a.on_hand), [d, days]);
  const routes = useMemo(() => transferRoutes(d.rows), [d]), max = Math.max(1, ...rows.map((r) => r.on_hand));
  const n = (k: keyof BR, label: string, width = 90, tone = "", status?: ProductFilter["status"]): XCol<BR> => ({ key: k, label, type: "number", right: true, width, text: (r) => String(r[k] ?? ""), render: (r) => { const v = Number(r[k] ?? 0); return !v ? <span className="text-muted/40">0</span> : status ? <button onClick={(e) => { e.stopPropagation(); onBranch(r.id, { status }); }} className={`font-semibold hover:underline ${tone}`}>{formatInt(v)}</button> : <span className={tone}>{formatInt(v)}</span>; } });
  const cols: XCol<BR>[] = [
    { key: "code", label: L("สาขา", "Branch", "门店"), width: 250, text: (r) => `${r.code} ${r.name}`, render: (r) => <span className="block py-1.5"><b className="block truncate">{r.code}</b><span className="block text-[11px] text-muted truncate">{r.name}</span></span> },
    { key: "on_hand", label: L("คงเหลือ", "On hand", "在库"), type: "number", right: true, width: 150, text: (r) => String(r.on_hand), render: (r) => <span className="flex items-center gap-2"><span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.max(0, (r.on_hand / max) * 100)}%`, background: VIOLET }} /></span><b>{formatInt(r.on_hand)}</b></span> },
    n("available", L("พร้อมขาย", "Available", "可售"), 90, "text-ok"), n("skus", L("สินค้า", "Products", "商品"), 75),
    n("sold", L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`), 90),
    { key: "cover", label: L("พอขาย (วัน)", "Cover (days)", "可售天数"), type: "number", right: true, width: 100, text: (r) => (r.cover == null ? "" : String(Math.round(r.cover))), render: (r) => (r.cover == null ? <span className="text-muted/50">—</span> : X.dayT(r.cover)) },
    n("move", L("รอโอนเข้า", "Transfer in", "待调入"), 85, "text-brand", "move"), n("order", L("หมด / ใกล้หมด", "Out / low", "缺/将缺"), 110, "text-warn"), n("check", L("ยอดไม่ตรง", "Mismatch", "不符"), 85, "text-danger", "check"), n("blocked", L("ยังไม่เปิดขาย", "Not on sale", "未开售"), 100, "text-warn", "blocked"),
    n("old", L("เกิน 90 วัน (ชิ้น)", "Over 90 days", "超90天(件)"), 115), n("qty_in", L("เข้า", "In", "入"), 75), n("qty_out", L("ออก", "Out", "出"), 75),
    ...(d.cost ? [{ key: "value", label: L("มูลค่า", "Value", "价值"), type: "number" as const, right: true, width: 100, text: (r: BR) => String(r.value ?? ""), render: (r: BR) => (r.value == null ? <span className="text-muted/50">—</span> : formatTHB(r.value, false)) }] : []),
    { key: "last_move", label: L("เคลื่อนไหวล่าสุด", "Last movement", "最近变动"), type: "date", width: 125, text: (r) => (r.last_move ?? "").slice(0, 10), render: (r) => <span className="text-muted">{X.date(r.last_move)}</span> },
    { key: "counted", label: L("นับล่าสุด", "Last count", "最近盘点"), type: "date", width: 105, text: (r) => (r.counted ?? "").slice(0, 10), render: (r) => (r.counted ? <span className="text-muted">{X.date(r.counted)}</span> : <span className="text-warn">{L("ยังไม่เคยนับ", "Never", "从未")}</span>) },
  ];
  const xls = () => downloadExcel(stampFilename("stock-branches"), cols.map((c) => ({ key: c.key, label: c.label, map: (r: BR) => (c.type === "number" ? (c.text(r) === "" ? "" : Number(c.text(r))) : c.text(r)) })), rows);
  return (
    <div className="space-y-4">
      {routes.length ? <section data-guide="stock-routes" className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-[14px] font-semibold">{L("โอนช่วยกันระหว่างสาขา", "Balance between branches", "门店间调拨建议")}</p><p className="text-[11.5px] text-muted mb-2.5">{L("สาขาที่ขาด จับคู่กับสาขาที่มีเหลือให้แล้ว กดเพื่อดูรายการและขอโอน", "Shortages matched to spare stock — click to see items and request", "已将缺货与余量匹配，点击查看并申请")}</p>
        <div className="flex flex-wrap gap-2">{routes.slice(0, 8).map((r) => <button key={`${r.from}${r.to}`} onClick={() => onBranch(r.to, { status: "all", q: "" , sort: "urgent" })} className="rounded-xl border border-line px-3 py-2 text-left text-[12.5px] hover:bg-surface2"><span className="flex items-center gap-1.5 font-semibold">{X.bc(r.from)}<ArrowRight size={13} className="text-muted" />{X.bc(r.to)}</span><span className="text-[11.5px] text-muted">{L(`${formatInt(r.products)} สินค้า · ${formatInt(r.qty)} ชิ้น`, `${formatInt(r.products)} products · ${formatInt(r.qty)} units`, `${formatInt(r.products)} 款 · ${formatInt(r.qty)} 件`)}</span></button>)}</div>
      </section> : null}
      <div className="flex items-center gap-2"><p className="mr-auto text-[12px] text-muted">{L("กดสาขาเพื่อดูสต๊อกทั้งสาขา · กดตัวเลขสีเพื่อดูเฉพาะเรื่องนั้น", "Click a branch for its stock · click a coloured number for just that issue", "点击门店查看库存 · 点击彩色数字查看对应问题")}</p>
        <button onClick={xls} disabled={!rows.length} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 disabled:opacity-40"><Download size={12} />Excel</button><OpenInSheetButton size="xs" from={xls} disabled={!rows.length} title={L("สต๊อกรายสาขา", "Stock by branch", "门店库存")} /></div>
      <XTable<BR> guide="stock-branch-table" rows={rows} cols={cols} rowKey={(r) => r.id} onRow={(r) => onBranch(r.id)} empty={<p className="py-10 text-center text-sm text-muted">{L("ไม่มีสาขาที่มีสต๊อก", "No branches with stock", "无")}</p>}
        totals={(v) => { const s = (k: keyof BR) => formatInt(v.reduce((a, r) => a + Number(r[k] ?? 0), 0)); return { code: L(`รวม ${v.length} สาขา`, `${v.length} branches`, `${v.length} 门店`), on_hand: s("on_hand"), available: s("available"), sold: s("sold"), qty_in: s("qty_in"), qty_out: s("qty_out"), old: s("old") }; }} />
    </div>
  );
}
