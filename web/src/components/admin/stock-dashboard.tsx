"use client";
// =====================================================================
// สต๊อก › ภาพรวม › มุมมองแดชบอร์ด (ทั้งบริษัท หรือสาขาเดียว)
//   หน้าตาชุดเดียวกับแดชบอร์ดหลัก: ตัวเลขหลัก 5 ใบ → กราฟเข้า-ออก/คงเหลือ + สิ่งที่ควรรู้ → พอขาย · อายุ · เปลี่ยนเพราะอะไร
//   → สต๊อกเทียบยอดขาย · เคลื่อนไหวมากสุด → สาขา × แบรนด์   ทุกส่วนกดเจาะต่อได้
// =====================================================================
import { useMemo, useState } from "react";
import { Boxes, ChevronRight, ClipboardList, Download, Hourglass, PackageCheck, ShoppingBag } from "lucide-react";
import { Card, KpiTile, SectionTitle, Segmented } from "@/components/ui";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { FlowCharts } from "@/components/admin/stock-charts";
import type { StockProducts } from "@/lib/server/stock-products";
import { AGE_EDGES, brandBalance, COVER_ORDER, coverBucket, dailyFlow } from "@/lib/stock-status";
import { ORANGE, VIOLET, useBuckets, useMoveTypes, useStatusMeta, useStockText, type ProductFilter, type Row } from "@/components/admin/stock-ui";

/** ม่วงไล่อ่อน→เข้ม = น้อย→นาน (ตรวจแล้วทั้งโหมดสว่างและมืด) */
const RAMP = ["#AFA4F6", "#9588F2", "#7B6CF0", "#6453D6", "#4F3FBA"];
const ADJ = new Set(["count_adjust", "opening"]);

export function StockDashboard({ d, rows, branch, days, onFilter, onOpen, onBranch, onLedgerType }: { d: StockProducts; rows: Row[]; branch: string; days: number; onFilter: (f: Partial<ProductFilter>) => void; onOpen: (id: string, ids: string[]) => void; onBranch: (id: string, f?: Partial<ProductFilter>) => void; onLedgerType: (t: string) => void }) {
  const { L, locale } = useI18n();
  const B = useBuckets(), M = useStatusMeta(), T = useMoveTypes(), X = useStockText(d, days, branch);
  const [noAdj, setNoAdj] = useState(true), [mode, setMode] = useState<"flow" | "level">("flow"), [mv2, setMv2] = useState<"qty_out" | "qty_in">("qty_out");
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

  // ───── ส่วนประกอบของหน้า ─────
  const kpi = (on: (() => void) | null, tile: React.ReactNode) => on ? <button onClick={on} className="text-left [&>div]:h-full rounded-[inherit] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">{tile}</button> : <div className="[&>div]:h-full">{tile}</div>;
  const Sub = ({ children }: { children: React.ReactNode }) => <p className="text-[11.5px] text-muted mt-0.5 px-0.5">{children}</p>;
  type Part = { key: string; label: string; v: number; n: number; color: string; on: () => void };
  /** สัดส่วนรวม 100% แถบเดียว + รายการเฉพาะช่วงที่มีของ (ช่วงที่ไม่มีของรวมเป็นบรรทัดเดียว) */
  const dist = (parts: Part[]) => { const sum = Math.max(1, parts.reduce((a, x) => a + x.v, 0)), has = parts.filter((x) => x.n), none = parts.filter((x) => !x.n), p = (v: number) => { const z = (v / sum) * 100; return z > 0 && z < 1 ? "<1%" : `${Math.round(z)}%`; }, top = [...has].sort((a, b) => b.v - a.v)[0]; return !top ? <p className="py-8 text-center text-[12.5px] text-muted">{L("ไม่มีของในสต๊อก", "No stock", "无库存")}</p> : <>
    <p className="mt-3 flex items-baseline gap-2"><span className="text-[26px] leading-none font-semibold tnum">{p(top.v)}</span><span className="text-[12.5px] text-muted">{top.label}</span></p>
    <div className="mt-3 flex gap-[2px] h-3 rounded-full overflow-hidden bg-surface2" aria-hidden>{has.filter((x) => x.v).map((x) => <span key={x.key} style={{ width: `${(x.v / sum) * 100}%`, minWidth: 4, background: x.color }} />)}</div>
    <div className="mt-3 -mx-1.5">{has.map((x) => <button key={x.key} onClick={x.on} className="group w-full flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12.5px] text-left hover:bg-surface2"><span className="h-2.5 w-2.5 rounded-[3px] shrink-0" style={{ background: x.color }} /><span className="mr-auto">{x.label}</span><span className="text-[11.5px] text-muted tnum">{L(`${formatInt(x.n)} สินค้า`, `${formatInt(x.n)} SKUs`, `${formatInt(x.n)} 款`)}</span><b className="tnum w-16 text-right">{formatInt(x.v)}</b><span className="tnum text-muted w-9 text-right text-[11.5px]">{p(x.v)}</span></button>)}</div>
    {none.length ? <p className="mt-1.5 pt-2 border-t border-line/60 text-[11.5px] text-muted">{L("ไม่มีของในช่วง", "Nothing in", "无")}: {none.map((x) => x.label).join(" · ")}</p> : null}</>; };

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

  const moved = movers(mv2);
  const open = live.filter((r) => r.is_active), ready = open.reduce((s, r) => s + Math.max(0, r.available), 0), sold = rows.reduce((s, r) => s + r.sold, 0), act = chk.length + low.length + mv.length;
  const tin = flow.reduce((s, r) => s + r.in, 0), tout = flow.reduce((s, r) => s - r.out, 0), last = flow[flow.length - 1]?.closing ?? 0;
  // วันที่ยอดกระโดดเพราะการปรับยอด — อธิบายเส้นคงเหลือที่ขึ้น/ลงเป็นขั้น
  const jump = [...moves.filter((m) => ADJ.has(m.t)).reduce((m, x) => m.set(x.d, (m.get(x.d) ?? 0) + x.in - x.out), new Map<string, number>())].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const jumpDay = jump && Math.abs(jump[1]) >= 0.2 * Math.max(1, last) ? new Date(jump[0] + "T00:00:00").toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" }) : null;
  const verdict = (b: { stockPct: number; soldPct: number }): [string, string] => b.soldPct === 0 ? [L("ยังไม่ขาย", "No sales", "无销售"), "bg-surface2 text-muted"] : b.soldPct > b.stockPct * 1.5 ? [L("ขายเร็วกว่าของที่มี", "Selling faster than stock", "销快于库存"), "bg-warn/[0.12] text-warn"] : b.stockPct > b.soldPct * 1.5 ? [L("ของมากกว่ายอดขาย", "More stock than sales", "库存偏多"), "bg-surface2 text-ink"] : [L("สมดุล", "Balanced", "平衡"), "bg-ok/10 text-ok"];
  const bMax = Math.max(1, ...brands.rows.flatMap((b) => [b.stockPct, b.soldPct]));

  return (
    <div data-guide="stock-dashboard" className="space-y-3">
      <div data-guide="stock-kpis" className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="col-span-2 lg:col-span-1 [&>div]:h-full"><KpiTile variant="ink" label={L("คงเหลือทั้งหมด", "On hand", "总库存")} value={formatInt(total)} sub={L(`${formatInt(live.length)} สินค้า${branch ? "" : ` · ${formatInt(d.branches.length)} สาขา`}`, `${formatInt(live.length)} products${branch ? "" : ` · ${formatInt(d.branches.length)} branches`}`, `${formatInt(live.length)} 个商品${branch ? "" : ` · ${formatInt(d.branches.length)} 门店`}`)} icon={<Boxes size={15} />} /></div>
        {kpi(blk.length ? () => onFilter({ status: "blocked" }) : null, <KpiTile label={L("ขายได้ทันที", "Sellable now", "可立即销售")} value={formatInt(ready)} sub={blk.length ? L(`อีก ${formatInt(qty(blk))} ชิ้นยังไม่เปิดขาย`, `${formatInt(qty(blk))} more not on sale yet`, `另有 ${formatInt(qty(blk))} 件未开售`) : L("เปิดขายครบทุกสินค้า", "Everything is on sale", "全部已开售")} accent="mint" icon={<PackageCheck size={15} />} />)}
        {kpi(() => onFilter({ sort: "sold" }), <KpiTile label={L(`ขายสุทธิ ${days} วัน`, `Net sold, ${days} days`, `${days} 天净销量`)} value={formatInt(sold)} sub={L(`เฉลี่ย ${(sold / days).toFixed(1)} ชิ้นต่อวัน`, `${(sold / days).toFixed(1)} units a day`, `日均 ${(sold / days).toFixed(1)} 件`)} accent="lavender" icon={<ShoppingBag size={15} />} />)}
        {kpi(act ? () => onFilter({ status: chk.length ? "check" : of("out").length ? "out" : of("low").length ? "low" : "move" }) : null, <KpiTile label={L("ต้องจัดการ", "Needs action", "待处理")} value={formatInt(act)} sub={act ? [chk.length ? L(`ตรวจ ${chk.length}`, `check ${chk.length}`, `核查 ${chk.length}`) : "", low.length ? L(`สั่งเพิ่ม ${low.length}`, `order ${low.length}`, `补货 ${low.length}`) : "", mv.length ? L(`โอน ${mv.length}`, `transfer ${mv.length}`, `调拨 ${mv.length}`) : ""].filter(Boolean).join(" · ") : L("ไม่มีเรื่องค้าง", "Nothing pending", "无待办")} accent="peach" icon={<ClipboardList size={15} />} />)}
        {kpi(slow.length ? () => onFilter({ status: of("aged").length ? "aged" : "over" }) : null, <KpiTile label={L("ค้างหรือมีมากเกิน", "Aged or overstocked", "滞销或过多")} value={formatInt(qty(slow))} sub={L(`${formatInt(slow.length)} สินค้า · ${pct(qty(slow))}% ของสต๊อก`, `${formatInt(slow.length)} products · ${pct(qty(slow))}% of stock`, `${formatInt(slow.length)} 个商品 · ${pct(qty(slow))}%`)} accent="lime" icon={<Hourglass size={15} />} />)}
      </div>

      <div className="grid grid-cols-12 gap-3">
        <Card data-guide="stock-chart" className="col-span-12 lg:col-span-8 p-5 min-w-0">
          <div className="flex flex-wrap items-start gap-3 mb-3">
            <div className="mr-auto min-w-0"><SectionTitle>{mode === "flow" ? L(`เข้า-ออกรายวัน ${days} วัน`, `Daily in and out, ${days} days`, `每日进出 ${days} 天`) : L(`คงเหลือสิ้นวัน ${days} วัน`, `Closing stock, ${days} days`, `日末库存 ${days} 天`)}</SectionTitle>
              {mode === "flow" ? <p className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-1">{([[tin, VIOLET, L("เข้า", "In", "入")], [tout, ORANGE, L("ออก", "Out", "出")]] as const).map(([v, c, t]) => <span key={t} className="inline-flex items-baseline gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} /><span className="text-[12px] text-muted">{t}</span><b className="text-2xl font-semibold tnum leading-none">{formatInt(v)}</b></span>)}</p>
                : <p className="mt-2 text-2xl font-semibold tnum leading-none">{formatInt(last)}</p>}</div>
            <div className="flex flex-wrap items-center gap-2"><Segmented size="sm" value={mode} onChange={setMode} options={[{ value: "flow" as const, label: L("เข้า-ออก", "In and out", "进出") }, { value: "level" as const, label: L("คงเหลือ", "Stock level", "库存") }]} />
              <button onClick={xls} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:bg-surface2"><Download size={12} />Excel</button><OpenInSheetButton size="xs" from={xls} disabled={!flow.length} title={L("สต๊อกรายวัน", "Stock by day", "每日库存")} /></div>
          </div>
          <FlowCharts rows={flow} th={locale === "th"} only={mode} />
          <div className="mt-2 min-h-5 text-[11.5px] text-muted">{mode === "flow" ? <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={!noAdj} onChange={(e) => setNoAdj(!e.target.checked)} className="accent-[#7B6CF0]" />{L("รวมการปรับยอดตามนับ / JST ด้วย", "Include count and JST adjustments", "包含盘点与 JST 调整")}</label>
            : jumpDay ? L(`${jumpDay} ยอดเปลี่ยน ${jump[1] > 0 ? "+" : "−"}${formatInt(Math.abs(jump[1]))} ชิ้น จากการปรับตามนับ / JST ไม่ใช่การรับหรือขายของ`, `${jumpDay}: ${jump[1] > 0 ? "+" : "−"}${formatInt(Math.abs(jump[1]))} units came from a count or JST adjustment, not from receiving or sales`, `${jumpDay} 变动 ${jump[1] > 0 ? "+" : "−"}${formatInt(Math.abs(jump[1]))} 件来自盘点或 JST 调整，并非收货或销售`) : null}</div>
        </Card>
        <Card data-guide="stock-facts" className="col-span-12 lg:col-span-4 p-5">
          <SectionTitle>{L("สิ่งที่ควรรู้ตอนนี้", "What matters now", "当前要点")}</SectionTitle>
          {facts.length ? <ul className="mt-3 space-y-2">{facts.map((x) => { const m = M[x.s], I = m.icon; return (
            <li key={x.t}><button onClick={x.go} className={`group w-full flex items-start gap-3 text-left rounded-xl px-3 py-2.5 ${m.bg} hover:brightness-[.97]`}><I size={16} className={`mt-0.5 shrink-0 ${m.tone}`} /><span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-snug">{x.t}</span><span className="block text-[11.5px] text-muted line-clamp-2 mt-0.5">{x.sub}</span></span><ChevronRight size={15} className="mt-0.5 shrink-0 text-muted group-hover:translate-x-0.5 transition" /></button></li>); })}</ul>
            : <p className="mt-3 rounded-xl bg-ok/[0.07] px-3 py-2.5 text-[12.5px]">{L("ไม่มีเรื่องเร่งด่วน สต๊อกอยู่ในเกณฑ์ปกติ", "Nothing urgent — stock is within limits", "无紧急事项，库存正常")}</p>}
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card data-guide="stock-cover" className="p-5"><SectionTitle>{L("ของพอขายอีกนานแค่ไหน", "How long will stock last?", "库存还能卖多久")}</SectionTitle><Sub>{L(`ตามความเร็วขาย ${days} วันล่าสุด`, `At the last ${days} days' sales pace`, `按近 ${days} 天销速`)}</Sub>{dist(cover.map((x, i) => ({ key: x.k, label: B.cover[x.k], v: x.v, n: x.n, color: x.k === "none" ? "#B53B4C" : x.k === "nosale" ? "#94A3B8" : RAMP[i - 1], on: () => onFilter({ cover: x.k }) })))}</Card>
        <Card data-guide="stock-age" className="p-5"><SectionTitle>{L("ของอยู่มานานแค่ไหน", "How old is the stock?", "库存库龄")}</SectionTitle><Sub>{L("นับจากวันรับเข้า แบบเข้าก่อนออกก่อน", "Days since received, first in first out", "自入库日起，先进先出")}</Sub>{dist(age.map((x, i) => ({ key: String(i), label: B.age[i], v: x.v, n: x.n, color: RAMP[i], on: () => onFilter({ age: i }) })))}</Card>
        <Card data-guide="stock-reasons" className="p-5"><SectionTitle>{L("ยอดเปลี่ยนเพราะอะไร", "Why stock changed", "变动原因")}</SectionTitle><Sub>{L(`สุทธิใน ${days} วัน · กดเพื่อเปิดสมุด`, `Net over ${days} days · click for the ledger`, `${days} 天净额 · 点击查看流水`)}</Sub>
          <div className="mt-3 -mx-1.5">{types.map(([t, q]) => <button key={t} onClick={() => onLedgerType(t)} className="group w-full flex items-center gap-2 text-[12.5px] hover:bg-surface2 rounded-lg px-1.5 py-2"><span className="h-2.5 w-2.5 rounded-[3px] shrink-0" style={{ background: T[t]?.color ?? "#94A3B8" }} /><span className="mr-auto">{T[t]?.label ?? t}</span><b className={`tnum ${q < 0 ? "text-muted" : ""}`}>{q > 0 ? "+" : q < 0 ? "−" : ""}{formatInt(Math.abs(q))}</b><ChevronRight size={13} className="text-muted opacity-0 group-hover:opacity-100" /></button>)}{!types.length ? <p className="py-8 text-center text-[12.5px] text-muted">{L("ไม่มีการเคลื่อนไหวในช่วงนี้", "No movements in this period", "期内无变动")}</p> : null}</div></Card>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <Card data-guide="stock-balance" className="col-span-12 lg:col-span-7 p-5 min-w-0"><SectionTitle>{L("สต๊อกตรงกับที่ขายได้ไหม", "Is stock where the sales are?", "库存与销售是否匹配")}</SectionTitle>
          <Sub>{brands.totalSold > 0 && brands.totalSold < 100 ? L(`ช่วงนี้ขายรวมแค่ ${formatInt(brands.totalSold)} ชิ้น ใช้ดูแนวโน้มเท่านั้น`, `Only ${formatInt(brands.totalSold)} units sold in this period — treat as a rough guide`, `期内仅售 ${formatInt(brands.totalSold)} 件，仅供参考`) : L("สัดส่วนของแต่ละแบรนด์ เทียบสต๊อกกับยอดขาย", "Each brand's share of stock against its share of sales", "各品牌库存占比与销售占比")}</Sub>
          {brands.totalSold > 0 ? <div className="mt-3 overflow-x-auto"><div className="min-w-[520px]">
            <div className="grid grid-cols-[100px_1fr_1fr_150px] gap-3 px-1.5 pb-1.5 text-[11px] text-muted border-b border-line/60"><span>{L("แบรนด์", "Brand", "品牌")}</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px]" style={{ background: VIOLET }} />{L("สต๊อก", "Stock", "库存")}</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-[2px]" style={{ background: ORANGE }} />{L("ยอดขาย", "Sales", "销售")}</span><span /></div>
            {brands.rows.map((b) => { const [vt, vc] = verdict(b); return <button key={b.brand || "-"} onClick={() => onFilter({ brand: b.brand })} title={L(`${b.brand}: สต๊อก ${formatInt(b.stock)} ชิ้น ขาย ${formatInt(b.sold)} ชิ้น`, `${b.brand}: ${formatInt(b.stock)} in stock, ${formatInt(b.sold)} sold`, `${b.brand}：库存 ${formatInt(b.stock)}，销 ${formatInt(b.sold)}`)} className="w-full grid grid-cols-[100px_1fr_1fr_150px] gap-3 items-center rounded-lg px-1.5 py-2 hover:bg-surface2 text-left text-[12.5px]">
              <span className="truncate font-medium" translate="no">{b.brand || L("ไม่ระบุแบรนด์", "No brand", "无品牌")}</span>{([[b.stockPct, VIOLET], [b.soldPct, ORANGE]] as const).map(([v, c]) => <span key={c} className="flex items-center gap-2"><span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(v / bMax) * 100}%`, minWidth: v ? 3 : 0, background: c }} /></span><span className="w-10 text-right tnum text-[11.5px]">{v}%</span></span>)}<span className="text-right"><span className={`inline-block px-2 py-0.5 rounded-full text-[11px] whitespace-nowrap ${vc}`}>{vt}</span></span></button>; })}</div></div>
            : <p className="py-10 text-center text-[12.5px] text-muted">{L(`ยังไม่มียอดขายในช่วง ${days} วันนี้ จึงเทียบไม่ได้`, `No sales in the last ${days} days to compare`, `近 ${days} 天无销售，无法对比`)}</p>}
        </Card>
        <Card data-guide="stock-movers" className="col-span-12 lg:col-span-5 p-5 min-w-0"><SectionTitle right={<Segmented size="sm" value={mv2} onChange={setMv2} options={[{ value: "qty_out" as const, label: L("ออก", "Out", "出") }, { value: "qty_in" as const, label: L("เข้า", "In", "入") }]} />}>{L("สินค้าเคลื่อนไหวมากที่สุด", "Top movers", "变动最多商品")}</SectionTitle><Sub>{L("รวมการปรับยอดตามนับ / JST", "Includes count and JST adjustments", "包含盘点与 JST 调整")}</Sub>
          <div className="mt-3 -mx-1.5">{moved.map(({ r, q }) => <button key={r.product_id} onClick={() => onOpen(r.product_id, moved.map((x) => x.r.product_id))} className="w-full flex items-center gap-3 hover:bg-surface2 rounded-lg px-1.5 py-1.5 text-left"><span className="h-9 w-9 rounded-lg overflow-hidden bg-surface2 shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={13} /></span><span className="min-w-0 flex-1"><span className="flex items-baseline gap-2 text-[12.5px]"><span className="truncate mr-auto font-medium" translate="no">{r.name}</span><b className="tnum">{formatInt(q)}</b></span><span className="mt-1 flex items-center gap-2"><span className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(q / moved[0].q) * 100}%`, minWidth: 3, background: mv2 === "qty_in" ? VIOLET : ORANGE }} /></span><span className="text-[11px] text-muted tnum whitespace-nowrap">{L("เหลือ", "left", "余")} {formatInt(r.on_hand)}</span></span></span></button>)}{!moved.length ? <p className="py-8 text-center text-[12.5px] text-muted">{L("ไม่มีการเคลื่อนไหวในช่วงนี้", "No movements in this period", "期内无变动")}</p> : null}</div></Card>
      </div>

      {heat ? <Card data-guide="stock-heat" className="p-5 min-w-0"><SectionTitle>{L("ของอยู่ที่ไหน", "Where is the stock?", "库存分布")}</SectionTitle><Sub>{L("จำนวนชิ้นตามสาขาและแบรนด์ · กดเพื่อเปิดสาขานั้น", "Units by branch and brand · click to open the branch", "各门店与品牌件数 · 点击进入门店")}</Sub>
        <div className="mt-3"><div className="overflow-x-auto"><table className="w-full text-[11.5px] border-separate border-spacing-[2px]"><thead><tr><th />{heat.brands.map((b) => <th key={b} className="px-1 pb-1 font-medium text-muted text-right max-w-[72px] truncate" translate="no" title={b}>{b || "—"}</th>)}</tr></thead>
            <tbody>{heat.branches.map((id) => <tr key={id}><td><button onClick={() => onBranch(id)} className="font-semibold whitespace-nowrap pr-2 hover:underline" title={X.bn(id)}>{X.bc(id)}</button></td>{heat.brands.map((b) => { const v = heat.cell.get(`${id}|${b}`) ?? 0, a = v ? 0.08 + 0.42 * Math.sqrt(v / heat.max) : 0; return <td key={b} className="p-0"><button disabled={!v} onClick={() => onBranch(id, { brand: b })} title={`${X.bc(id)} · ${b}: ${formatInt(v)}`} className="w-full h-8 px-1.5 rounded-md text-right tnum enabled:hover:ring-2 ring-brand/30" style={{ background: v ? `rgb(123 108 240 / ${a})` : "rgb(var(--c-surface-2) / .5)" }}>{v ? formatInt(v) : ""}</button></td>; })}</tr>)}</tbody></table></div>
          {heat.more || heat.moreB ? <p className="mt-2 text-[11px] text-muted">{L(`แสดง 8 แบรนด์ 15 สาขาที่มีของมากสุด${heat.more ? ` · อีก ${heat.more} แบรนด์` : ""}${heat.moreB ? ` · อีก ${heat.moreB} สาขา` : ""}`, `Top 8 brands and 15 branches${heat.more ? ` · ${heat.more} more brands` : ""}${heat.moreB ? ` · ${heat.moreB} more branches` : ""}`, `仅显示前 8 品牌与 15 门店`)}</p> : null}</div></Card> : null}
    </div>
  );
}
