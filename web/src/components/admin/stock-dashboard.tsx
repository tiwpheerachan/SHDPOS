"use client";
// =====================================================================
// สต๊อก › ภาพรวม › มุมมองแดชบอร์ด (ทั้งบริษัท หรือสาขาเดียว)
//   ข้อค้นพบอัตโนมัติ (กดแล้วไปรายการที่เกี่ยวข้อง) · ของพอขายนานแค่ไหน · อายุของ · สต๊อกเทียบยอดขายรายแบรนด์
//   · ยอดคงเหลือ + เข้า/ออกรายวัน · สาขา × แบรนด์ · แยกประเภท · ออก/เข้ามากสุด   ทุกแท่งกดเจาะต่อได้
// =====================================================================
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Download, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { FlowCharts } from "@/components/admin/stock-charts";
import type { StockProducts } from "@/lib/server/stock-products";
import { AGE_EDGES, brandBalance, COVER_ORDER, coverBucket, dailyFlow } from "@/lib/stock-status";
import { BLUE, ORANGE, useBuckets, useMoveTypes, useStatusMeta, useStockText, type ProductFilter, type Row } from "@/components/admin/stock-ui";

const card = "rounded-2xl border border-line bg-surface";
const ADJ = new Set(["count_adjust", "opening"]);

export function StockDashboard({ d, rows, branch, days, onFilter, onOpen, onBranch, onLedgerType }: { d: StockProducts; rows: Row[]; branch: string; days: number; onFilter: (f: Partial<ProductFilter>) => void; onOpen: (id: string, ids: string[]) => void; onBranch: (id: string, f?: Partial<ProductFilter>) => void; onLedgerType: (t: string) => void }) {
  const { L, locale } = useI18n();
  const B = useBuckets(), M = useStatusMeta(), T = useMoveTypes(), X = useStockText(d, days, branch);
  const [noAdj, setNoAdj] = useState(true);
  const live = useMemo(() => rows.filter((r) => r.status !== "idle"), [rows]);
  const total = live.reduce((s, r) => s + Math.max(0, r.on_hand), 0);
  const moves = useMemo(() => (branch ? d.moves.filter((m) => m.b === branch) : d.moves), [d, branch]);
  const flow = useMemo(() => dailyFlow(moves, rows.reduce((s, r) => s + r.on_hand, 0), d.dayList, (t) => noAdj && ADJ.has(t)), [moves, rows, d.dayList, noAdj]);
  const cover = COVER_ORDER.map((k) => { const x = live.filter((r) => coverBucket(r) === k); return { k, n: x.length, v: x.reduce((s, r) => s + Math.max(0, r.on_hand), 0) }; });
  const age = Array.from({ length: AGE_EDGES.length + 1 }, (_, i) => { let n = 0, v = 0; for (const r of live) { const q = X.own(r).reduce((s, b) => s + (b.age?.[i] ?? 0), 0); if (q > 0) { n++; v += q; } } return { n, v }; });
  const brands = brandBalance(live);
  const types = [...moves.reduce((m, x) => m.set(x.t, (m.get(x.t) ?? 0) + x.in - x.out), new Map<string, number>())].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));

  // ข้อค้นพบ — เรียงตามเรื่องที่ต้องลงมือก่อน แต่ละข้อกดไปดูรายการได้
  const of = (s: Row["status"]) => live.filter((r) => r.status === s), qty = (x: Row[]) => x.reduce((s, r) => s + Math.max(0, r.on_hand), 0), pct = (v: number) => Math.round((v / Math.max(1, total)) * 100);
  const chk = of("check"), mv = of("move"), low = [...of("out"), ...of("low")], blk = of("blocked"), slow = [...of("aged"), ...of("over")], top3 = [...live].sort((a, b) => b.on_hand - a.on_hand).slice(0, 3);
  const mvQty = mv.reduce((s, r) => s + X.own(r).reduce((a, b) => a + b.from_qty, 0), 0);
  const facts: { s: Row["status"]; t: string; sub: string; go: () => void }[] = [
    ...(chk.length ? [{ s: "check" as const, t: L(`${formatInt(chk.length)} สินค้าต้องตรวจยอด`, `${formatInt(chk.length)} products need a stock check`, `${formatInt(chk.length)} 个商品需核查`), sub: L("จำนวน SN หรือสมุดไม่ตรงกับคงเหลือ ควรนับก่อน", "Serials or ledger don't match on hand — count first", "SN 或流水与库存不符，请先盘点"), go: () => onFilter({ status: "check" }) }] : []),
    ...(mv.length ? [{ s: "move" as const, t: L(`โอนช่วยกันได้ ${formatInt(mv.length)} สินค้า ไม่ต้องสั่งเพิ่ม`, `${formatInt(mv.length)} shortages can be solved by transfer`, `${formatInt(mv.length)} 个缺货可通过调拨解决`), sub: L(`รวม ${formatInt(mvQty)} ชิ้นจากสาขาที่มีเหลือ`, `${formatInt(mvQty)} units from branches with spare`, `共 ${formatInt(mvQty)} 件来自有余门店`), go: () => onFilter({ status: "move" }) }] : []),
    ...(low.length ? [{ s: "low" as const, t: L(`${formatInt(low.length)} สินค้าต้องสั่งเพิ่ม`, `${formatInt(low.length)} products need ordering`, `${formatInt(low.length)} 个商品需补货`), sub: L("หมดแล้วหรือใกล้หมด และสาขาอื่นไม่พอ", "Out or running low, no branch can cover", "缺货或将缺，他店不足"), go: () => onFilter({ status: of("out").length ? "out" : "low" }) }] : []),
    ...(blk.length ? [{ s: "blocked" as const, t: L(`${pct(qty(blk))}% ของสต๊อกยังขายไม่ได้`, `${pct(qty(blk))}% of stock can't be sold yet`, `${pct(qty(blk))}% 库存尚不可售`), sub: L(`${formatInt(blk.length)} สินค้า ${formatInt(qty(blk))} ชิ้น ยังไม่เปิดขาย`, `${formatInt(blk.length)} products, ${formatInt(qty(blk))} units not on sale`, `${formatInt(blk.length)} 个商品 ${formatInt(qty(blk))} 件未开售`), go: () => onFilter({ status: "blocked" }) }] : []),
    ...(slow.length ? [{ s: "over" as const, t: L(`${formatInt(slow.length)} สินค้ามีมากเกินหรือค้าง`, `${formatInt(slow.length)} products over- or aged`, `${formatInt(slow.length)} 个商品过多或滞销`), sub: L(`${formatInt(qty(slow))} ชิ้น ควรชะลอสั่งหรือทำโปร`, `${formatInt(qty(slow))} units — pause orders or promote`, `${formatInt(qty(slow))} 件，暂缓订货或促销`), go: () => onFilter({ status: of("aged").length ? "aged" : "over" }) }] : []),
    ...(live.length > 10 && pct(qty(top3)) >= 25 ? [{ s: "nosale" as const, t: L(`3 สินค้าถือ ${pct(qty(top3))}% ของสต๊อก`, `3 products hold ${pct(qty(top3))}% of stock`, `3 个商品占 ${pct(qty(top3))}% 库存`), sub: top3.map((r) => r.name || r.sku).join(" · "), go: () => onFilter({ sort: "on_hand" }) }] : []),
  ];

  const H = ({ t, sub, children }: { t: string; sub?: string; children?: React.ReactNode }) => <div className="flex items-start gap-2 mb-3"><div className="mr-auto min-w-0"><p className="text-[14px] font-semibold">{t}</p>{sub ? <p className="text-[11.5px] text-muted">{sub}</p> : null}</div>{children}</div>;
  const bars = (items: { key: string; label: string; v: number; n: number; on: () => void }[]) => { const m = Math.max(1, ...items.map((x) => x.v)); return (
    <div className="space-y-0.5">{items.map((x) => (
      <button key={x.key} disabled={!x.n} onClick={x.on} title={L(`${x.label}: ${formatInt(x.n)} สินค้า ${formatInt(x.v)} ชิ้น`, `${x.label}: ${formatInt(x.n)} products, ${formatInt(x.v)} units`, `${x.label}：${formatInt(x.n)} 个 ${formatInt(x.v)} 件`)} className="w-full grid grid-cols-[104px_minmax(0,1fr)_118px] items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12px] text-left enabled:hover:bg-surface2 disabled:opacity-50">
        <span>{x.label}</span><span className="h-3.5"><span className="block h-full rounded-r-[4px]" style={{ width: x.v ? `${Math.max(1, (x.v / m) * 100)}%` : 0, background: BLUE }} /></span>
        <span className="text-right tnum"><b>{formatInt(x.v)}</b> <span className="text-muted text-[11px]">{L(`${formatInt(x.n)} สินค้า`, `${formatInt(x.n)} SKUs`, `${formatInt(x.n)} 款`)}</span></span>
      </button>))}</div>); };

  // สาขา × แบรนด์
  const heat = useMemo(() => {
    if (branch || d.branches.length < 2) return null;
    const bq = new Map<string, number>(), brq = new Map<string, number>(), cell = new Map<string, number>();
    for (const r of live) for (const b of r.branches) { const q = Math.max(0, b.on_hand); if (!q) continue; bq.set(r.brand, (bq.get(r.brand) ?? 0) + q); brq.set(b.branch_id, (brq.get(b.branch_id) ?? 0) + q); const k = `${b.branch_id}|${r.brand}`; cell.set(k, (cell.get(k) ?? 0) + q); }
    const rank = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
    return { brands: rank(bq, 8), more: Math.max(0, bq.size - 8), branches: rank(brq, 15), moreB: Math.max(0, brq.size - 15), cell, tot: brq, max: Math.max(1, ...cell.values()) };
  }, [live, branch, d.branches.length]);
  const xls = () => downloadExcel(stampFilename("stock-daily"), [{ key: "day", label: L("วันที่", "Date", "日期") }, { key: "in", label: L("เข้า", "In", "入") }, { key: "out", label: L("ออก", "Out", "出"), map: (r: (typeof flow)[number]) => -r.out }, { key: "closing", label: L("คงเหลือสิ้นวัน", "Closing on hand", "日末库存") }], flow);
  const movers = (key: "qty_out" | "qty_in") => { const own = (r: Row) => X.own(r).reduce((s, b) => s + (b[key] ?? 0), 0); return rows.map((r) => ({ r, q: own(r) })).filter((x) => x.q > 0).sort((a, b) => b.q - a.q).slice(0, 6); };

  return (
    <div data-guide="stock-dashboard" className="space-y-4">
      <section data-guide="stock-facts" className={`${card} p-4`}>
        <p className="text-[14px] font-semibold mb-3 inline-flex items-center gap-1.5"><Sparkles size={15} className="text-muted" />{L("สิ่งที่ควรรู้ตอนนี้", "What matters now", "当前要点")}</p>
        {facts.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{facts.map((x) => { const m = M[x.s], I = m.icon; return (
          <button key={x.t} onClick={x.go} className="group flex items-start gap-2.5 text-left rounded-xl bg-surface2/60 hover:bg-surface2 px-3 py-2.5">
            <span className={`h-8 w-8 rounded-lg grid place-items-center shrink-0 ${m.bg} ${m.tone}`}><I size={15} /></span><span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-snug">{x.t}</span><span className="block text-[11.5px] text-muted line-clamp-2">{x.sub}</span></span><ChevronRight size={15} className="mt-2 text-muted group-hover:translate-x-0.5 transition" /></button>); })}</div>
          : <p className="text-[12.5px] text-muted">{L("ไม่มีเรื่องเร่งด่วน สต๊อกอยู่ในเกณฑ์ปกติ", "Nothing urgent — stock is within limits", "无紧急事项，库存正常")}</p>}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section data-guide="stock-cover" className={`${card} p-4`}><H t={L("ของที่มีพอขายอีกนานแค่ไหน", "How long will stock last?", "库存还能卖多久")} sub={L(`จำนวนชิ้น ตามความเร็วขาย ${days} วันล่าสุด`, `Units, at the last ${days} days' sales pace`, `件数，按近 ${days} 天销速`)} />{bars(cover.map((x) => ({ key: x.k, label: B.cover[x.k], v: x.v, n: x.n, on: () => onFilter({ cover: x.k }) })))}</section>
        <section data-guide="stock-age" className={`${card} p-4`}><H t={L("ของอยู่ในสต๊อกมานานแค่ไหน", "How old is the stock?", "库存库龄")} sub={L("จำนวนชิ้น นับจากวันรับเข้า แบบเข้าก่อนออกก่อน", "Units by days since received, first in first out", "件数，自入库日起，先进先出")} />{bars(age.map((x, i) => ({ key: String(i), label: B.age[i], v: x.v, n: x.n, on: () => onFilter({ age: i }) })))}</section>
      </div>

      <section data-guide="stock-chart" className={`${card} p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3"><p className="text-[14px] font-semibold mr-auto">{L(`คงเหลือและเข้า-ออกรายวัน ${days} วัน`, `Stock level and daily flow, ${days} days`, `库存与每日进出 ${days} 天`)}</p>
          <label className="text-[12px] text-muted inline-flex items-center gap-1.5"><input type="checkbox" checked={noAdj} onChange={(e) => setNoAdj(e.target.checked)} className="accent-[#132436]" />{L("ไม่นับการปรับยอดในแท่งเข้า-ออก", "Leave adjustments out of the bars", "进出柱不含调整")}</label>
          <button onClick={xls} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Download size={12} />Excel</button><OpenInSheetButton size="xs" from={xls} disabled={!flow.length} title={L("สต๊อกรายวัน", "Stock by day", "每日库存")} /></div>
        <FlowCharts rows={flow} th={locale === "th"} />
      </section>

      <div className={`grid gap-4 ${heat ? "lg:grid-cols-2" : ""}`}>
        <section data-guide="stock-balance" className={`${card} p-4`}>
          <H t={L("สต๊อกตรงกับที่ขายได้ไหม", "Is stock where the sales are?", "库存与销售是否匹配")} sub={L("สัดส่วนรายแบรนด์ (%) · สต๊อกยาวกว่ายอดขายมาก = ของกองเกิน", "Share by brand (%) · stock far longer than sales = too much of it", "各品牌占比 (%) · 库存远长于销售 = 积压")} />
          {brands.totalSold > 0 ? <>
            <p className="flex gap-4 text-[11.5px] text-muted mb-2"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: BLUE }} />{L("สต๊อก", "Stock", "库存")}</span><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: ORANGE }} />{L(`ยอดขาย ${days} วัน (รวม ${formatInt(brands.totalSold)} ชิ้น)`, `Sales, ${days} days (${formatInt(brands.totalSold)} units)`, `${days}天销量（共 ${formatInt(brands.totalSold)}）`)}</span></p>
            <div className="space-y-1">{brands.rows.map((b) => <button key={b.brand || "-"} onClick={() => onFilter({ brand: b.brand })} title={L(`${b.brand}: สต๊อก ${formatInt(b.stock)} ชิ้น ขาย ${formatInt(b.sold)} ชิ้น`, `${b.brand}: ${formatInt(b.stock)} in stock, ${formatInt(b.sold)} sold`, `${b.brand}：库存 ${formatInt(b.stock)}，销 ${formatInt(b.sold)}`)} className="w-full grid grid-cols-[96px_minmax(0,1fr)] gap-2 items-center rounded-lg px-1.5 py-1 hover:bg-surface2 text-left text-[12px]">
              <span className="truncate" translate="no">{b.brand || L("ไม่ระบุแบรนด์", "No brand", "无品牌")}</span><span className="space-y-[2px]">{([[b.stockPct, BLUE], [b.soldPct, ORANGE]] as const).map(([v, c]) => <span key={c} className="flex items-center gap-1.5"><span className="h-2 rounded-r-[4px]" style={{ width: `${v * 0.86}%`, minWidth: v ? 2 : 0, background: c }} /><span className="text-[10.5px] text-muted tnum leading-none">{v}%</span></span>)}</span></button>)}</div>
          </> : <p className="py-10 text-center text-[12.5px] text-muted">{L(`ยังไม่มียอดขายในช่วง ${days} วันนี้ จึงเทียบไม่ได้`, `No sales in the last ${days} days to compare`, `近 ${days} 天无销售，无法对比`)}</p>}
        </section>
        {heat ? <section data-guide="stock-heat" className={`${card} p-4 min-w-0`}>
          <H t={L("ของอยู่ที่ไหน", "Where is the stock?", "库存分布")} sub={L("ชิ้น ตามสาขาและแบรนด์ · กดเพื่อเปิดสาขานั้น", "Units by branch and brand · click to open the branch", "各门店与品牌件数 · 点击进入门店")} />
          <div className="overflow-x-auto"><table className="w-full text-[11.5px] border-separate border-spacing-[2px]"><thead><tr><th />{heat.brands.map((b) => <th key={b} className="px-1 pb-1 font-medium text-muted text-right max-w-[72px] truncate" translate="no" title={b}>{b || "—"}</th>)}</tr></thead>
            <tbody>{heat.branches.map((id) => <tr key={id}><td><button onClick={() => onBranch(id)} className="font-semibold whitespace-nowrap pr-2 hover:underline" title={X.bn(id)}>{X.bc(id)}</button></td>{heat.brands.map((b) => { const v = heat.cell.get(`${id}|${b}`) ?? 0, a = v ? 0.08 + 0.42 * Math.sqrt(v / heat.max) : 0; return <td key={b} className="p-0"><button disabled={!v} onClick={() => onBranch(id, { brand: b })} title={`${X.bc(id)} · ${b}: ${formatInt(v)}`} className="w-full h-8 px-1.5 rounded-md text-right tnum enabled:hover:ring-2 ring-brand/30" style={{ background: v ? `rgb(58 110 165 / ${a})` : "rgb(var(--c-surface-2) / .5)" }}>{v ? formatInt(v) : ""}</button></td>; })}</tr>)}</tbody></table></div>
          {heat.more || heat.moreB ? <p className="mt-2 text-[11px] text-muted">{L(`แสดง 8 แบรนด์ 15 สาขาที่มีของมากสุด${heat.more ? ` · อีก ${heat.more} แบรนด์` : ""}${heat.moreB ? ` · อีก ${heat.moreB} สาขา` : ""}`, `Top 8 brands and 15 branches${heat.more ? ` · ${heat.more} more brands` : ""}${heat.moreB ? ` · ${heat.moreB} more branches` : ""}`, `仅显示前 8 品牌与 15 门店`)}</p> : null}
        </section> : null}
      </div>

      <div data-guide="stock-movers" className="grid gap-4 lg:grid-cols-3">
        <section className={`${card} p-4`}><H t={L("เปลี่ยนเพราะอะไร", "Why stock changed", "变动原因")} sub={L("สุทธิในช่วง · กดเพื่อเปิดสมุด", "Net in period · click for the ledger", "期内净额 · 点击查看流水")} />
          <div className="space-y-0.5">{types.map(([t, q]) => <button key={t} onClick={() => onLedgerType(t)} className="w-full flex items-center gap-2 text-[12.5px] hover:bg-surface2 rounded-lg px-1.5 py-1.5"><span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: T[t]?.color ?? "#999" }} /><span className="mr-auto">{T[t]?.label ?? t}</span><b className="tnum">{q > 0 ? "+" : ""}{formatInt(q)}</b></button>)}{!types.length ? <p className="text-[12px] text-muted">{L("ไม่มีการเคลื่อนไหว", "No movements", "无变动")}</p> : null}</div></section>
        {([["qty_out", L("ออกมากที่สุด", "Most out", "出库最多"), <ArrowDownRight key="o" size={15} />], ["qty_in", L("เข้ามากที่สุด", "Most in", "入库最多"), <ArrowUpRight key="i" size={15} />]] as const).map(([k, t, icon]) => { const l = movers(k); return (
          <section key={k} className={`${card} p-4`}><p className="text-[14px] font-semibold mb-2 flex items-center gap-1.5">{icon}{t}</p>
            <div className="space-y-0.5">{l.map(({ r, q }) => <button key={r.product_id} onClick={() => onOpen(r.product_id, l.map((x) => x.r.product_id))} className="w-full flex items-center gap-2 hover:bg-surface2 rounded-lg px-1.5 py-1 text-left"><span className="h-8 w-8 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={12} /></span><span className="min-w-0 flex-1"><span className="block text-[12.5px] truncate" translate="no">{r.name}</span><span className="block text-[10.5px] text-muted truncate">{L("คงเหลือ", "On hand", "在库")} {formatInt(r.on_hand)}</span></span><b className="tnum text-[12.5px]">{formatInt(q)}</b></button>)}{!l.length ? <p className="text-[12px] text-muted">{L("ไม่มีข้อมูล", "No data", "无数据")}</p> : null}</div></section>); })}
      </div>
    </div>
  );
}
