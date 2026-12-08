"use client";
// =====================================================================
// ยอดขาย → แท็บ "รายสินค้า": ยอดขายต่อสินค้าตามตัวกรองของหน้า (ช่วงวันที่ · สาขา · แบรนด์ · แหล่ง POS/Lark ฯลฯ)
//   ตาราง: อันดับ · รูป · สินค้า · ชิ้น · ยอด (สัดส่วน) · บิล · ราคาเฉลี่ย · ส่วนลด · ส่วนลดแฝง (ประมาณ) · สาขา · แนวโน้มรายวัน
//   กดสินค้า → รายละเอียด: KPI · แนวโน้ม · สาขา · พนักงาน · ช่องทาง · ช่วงราคาที่ขายได้จริง · คุณภาพราคา · ยอด 12 เดือน · ไปตั้งราคา
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Search, Download, ArrowUpDown, Tag, Store, Users, Layers, Loader2 } from "lucide-react";
import { Drawer } from "@/components/ui";
import { SkuImage } from "@/components/sku-image";
import { formatTHB, formatInt, formatCompact } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { isCountedSale, saleAt, bkkDay } from "@/lib/sales-basis";
import { pqLabel } from "@/components/admin/lark-bill-drawer";
import type { Branch, Brand, Employee, Order } from "@/lib/types";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type L3 = (th: string, en: string, zh: string) => string;
type Line = { o: Order; day: string; qty: number; amt: number; unit: number; disc: number; impl: number; pq: string | null; person: string | null };
type Agg = { key: string; sku: string; name: string; brand: string | null; units: number; revenue: number; bills: Set<string>; disc: number; impl: number; branches: Set<string>; days: Map<string, number>; lines: Line[] };
type SortK = "revenue" | "units" | "bills" | "avg" | "disc" | "branches" | "name";

export function ProductSalesView({ orders, branches, brands, employees, L, locale }: { orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; L: L3; locale: string }) {
  const [q, setQ] = useState(""), [sort, setSort] = useState<{ k: SortK; dir: 1 | -1 }>({ k: "revenue", dir: -1 });
  const [open, setOpen] = useState<Agg | null>(null), [limit, setLimit] = useState(100);
  const bn = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const agg = useMemo(() => {
    const m = new Map<string, Agg>();
    for (const o of orders) {
      if (!isCountedSale(o)) continue;
      const day = bkkDay(saleAt(o));
      for (const i of o.items) {
        if (i.is_gift) continue;
        const key = i.sku || `name:${i.name}`;
        let a = m.get(key);
        if (!a) { a = { key, sku: i.sku, name: i.name || i.sku, brand: i.brand_id ?? null, units: 0, revenue: 0, bills: new Set(), disc: 0, impl: 0, branches: new Set(), days: new Map(), lines: [] }; m.set(key, a); }
        const amt = Number(i.line_total) || 0, qty = Number(i.qty) || 0;
        a.units += qty; a.revenue += amt; a.bills.add(o.id); a.disc += Number(i.discount_amount) || 0; a.impl += Number(i.implied_discount) || 0; a.branches.add(o.branch_id);
        a.days.set(day, (a.days.get(day) ?? 0) + amt);
        a.lines.push({ o, day, qty, amt, unit: qty ? amt / qty : 0, disc: Number(i.discount_amount) || 0, impl: Number(i.implied_discount) || 0, pq: i.price_quality ?? null, person: i.salesperson_id ?? o.salesperson_id ?? null });
      }
    }
    return [...m.values()];
  }, [orders]);
  const total = useMemo(() => agg.reduce((s, a) => s + a.revenue, 0), [agg]);
  const days = useMemo(() => [...new Set(agg.flatMap((a) => [...a.days.keys()]))].sort(), [agg]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const val = (a: Agg) => ({ revenue: a.revenue, units: a.units, bills: a.bills.size, avg: a.units ? a.revenue / a.units : 0, disc: a.revenue + a.disc ? a.disc / (a.revenue + a.disc) : 0, branches: a.branches.size, name: 0 })[sort.k];
    return agg.filter((a) => !t || a.name.toLowerCase().includes(t) || a.sku.toLowerCase().includes(t))
      .sort((a, b) => (sort.k === "name" ? a.name.localeCompare(b.name) * sort.dir : (val(a) - val(b)) * sort.dir));
  }, [agg, q, sort]);
  const th = (k: SortK, label: string, right = true) => (
    <th className={`border-b border-line px-2 py-2 font-medium whitespace-nowrap cursor-pointer select-none hover:text-ink ${right ? "text-right" : "text-left"}`} onClick={() => setSort((s) => ({ k, dir: s.k === k ? (-s.dir as 1 | -1) : k === "name" ? 1 : -1 }))}>
      {label}{sort.k === k ? (sort.dir === 1 ? " ↑" : " ↓") : <ArrowUpDown size={10} className="inline ml-0.5 opacity-40" />}</th>
  );
  const exportXls = () => downloadExcel(stampFilename("sales-by-product"), [
    { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "brand", label: L("แบรนด์", "Brand", "品牌"), map: (a: Agg) => (a.brand ? bn.get(a.brand) ?? "" : "") },
    { key: "units", label: L("ชิ้น", "Units", "件数") }, { key: "revenue", label: L("ยอดขาย", "Sales", "销售额"), map: (a: Agg) => Math.round(a.revenue) },
    { key: "share", label: "%", map: (a: Agg) => (total ? Math.round((a.revenue / total) * 1000) / 10 : 0) }, { key: "bills", label: L("บิล", "Bills", "单数"), map: (a: Agg) => a.bills.size },
    { key: "avg", label: L("ราคาเฉลี่ย", "Avg price", "均价"), map: (a: Agg) => (a.units ? Math.round(a.revenue / a.units) : 0) }, { key: "disc", label: L("ส่วนลด", "Discount", "折扣"), map: (a: Agg) => Math.round(a.disc) },
    { key: "impl", label: L("ส่วนลดแฝง (ประมาณ)", "Implied discount (est.)", "隐性折扣（估）"), map: (a: Agg) => Math.round(a.impl) }, { key: "branches", label: L("สาขา", "Branches", "门店"), map: (a: Agg) => a.branches.size },
  ], rows, L("ยอดขายรายสินค้า", "Sales by product", "按商品销售"));
  const maxRev = rows[0] ? Math.max(...rows.slice(0, 50).map((a) => a.revenue), 1) : 1;

  return (
    <div className="space-y-3">
      <div className="card p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-md"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสินค้า / SKU", "Search product / SKU", "搜索商品/SKU")} className="w-full h-9 pl-9 pr-3 rounded-xl border border-line bg-surface text-[13px] outline-none focus:border-brand/50" /></div>
        <span className="text-[12px] text-muted">{L(`${formatInt(rows.length)} สินค้า · รวม ${formatTHB(total, false)}`, `${formatInt(rows.length)} products · ${formatTHB(total, false)}`, `${formatInt(rows.length)} 个商品 · ${formatTHB(total, false)}`)}</span>
        <button onClick={exportXls} className="ml-auto h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 hover:border-ink/40"><Download size={13} />Excel</button>
        <OpenInSheetButton size="sm" from={exportXls} />
      </div>
      <div className="card overflow-hidden">
        <div className="overflow-auto max-h-[70vh]">
          <table className="w-full text-[12.5px] border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-surface2 text-[11px] text-muted"><tr>
              <th className="border-b border-line px-3 py-2 text-left font-medium w-8">#</th>
              {th("name", L("สินค้า", "Product", "商品"), false)}{th("units", L("ชิ้น", "Units", "件数"))}{th("revenue", L("ยอดขาย", "Sales", "销售额"))}{th("bills", L("บิล", "Bills", "单数"))}
              {th("avg", L("ราคาเฉลี่ย", "Avg price", "均价"))}{th("disc", L("ส่วนลด", "Discount", "折扣"))}
              <th className="border-b border-line px-2 py-2 text-right font-medium whitespace-nowrap" title={L("ค่าประมาณ Dataverse (ยอด Lark ย้อนหลัง)", "Dataverse estimate (historical Lark)", "Dataverse 估算")}>{L("ส่วนลดแฝง", "Implied", "隐性折扣")}</th>
              {th("branches", L("สาขา", "Branches", "门店"))}
              <th className="border-b border-line px-3 py-2 text-left font-medium">{L("แนวโน้มรายวัน", "Daily trend", "每日趋势")}</th>
            </tr></thead>
            <tbody>{rows.slice(0, limit).map((a, k) => {
              const discPct = a.revenue + a.disc ? (a.disc / (a.revenue + a.disc)) * 100 : 0;
              const spark = days.map((d) => a.days.get(d) ?? 0), smax = Math.max(1, ...spark);
              return (
                <tr key={a.key} onClick={() => setOpen(a)} className="hover:bg-brand/[0.035] cursor-pointer">
                  <td className="border-b border-line/70 px-3 py-2 text-muted tnum">{k + 1}</td>
                  <td className="border-b border-line/70 px-2 py-2 max-w-[360px]">
                    <div className="flex items-center gap-2.5">
                      <span className="w-10 h-10 rounded-lg overflow-hidden border border-line shrink-0">{a.sku ? <SkuImage sku={a.sku} iconSize={14} className="w-full h-full" /> : <SkuImage iconSize={14} className="w-full h-full" />}</span>
                      <span className="min-w-0"><span className="block font-medium leading-snug line-clamp-2" translate="no">{a.name}</span><span className="block text-[10.5px] text-muted truncate" translate="no"><span className="font-mono">{a.sku || "—"}</span>{a.brand ? ` · ${bn.get(a.brand) ?? ""}` : ""}</span></span>
                    </div>
                  </td>
                  <td className="border-b border-line/70 px-2 py-2 text-right tnum">{formatInt(a.units)}</td>
                  <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap"><span className="tnum font-semibold">{formatTHB(a.revenue, false)}</span>
                    <span className="mt-1 ml-auto flex items-center justify-end gap-1.5"><span className="block h-1 w-16 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-brand/70" style={{ width: `${(a.revenue / maxRev) * 100}%` }} /></span><span className="text-[10px] text-muted tnum">{total ? ((a.revenue / total) * 100).toFixed(1) : 0}%</span></span></td>
                  <td className="border-b border-line/70 px-2 py-2 text-right tnum">{formatInt(a.bills.size)}</td>
                  <td className="border-b border-line/70 px-2 py-2 text-right tnum whitespace-nowrap">{a.units ? formatTHB(a.revenue / a.units, false) : "—"}</td>
                  <td className="border-b border-line/70 px-2 py-2 text-right tnum whitespace-nowrap">{a.disc ? <>{formatTHB(a.disc, false)}<span className="block text-[10.5px] text-muted">{discPct.toFixed(1)}%</span></> : <span className="text-muted">—</span>}</td>
                  <td className="border-b border-line/70 px-2 py-2 text-right tnum whitespace-nowrap">{a.impl ? <span className="text-warn">~{formatTHB(a.impl, false)}</span> : <span className="text-muted">—</span>}</td>
                  <td className="border-b border-line/70 px-2 py-2 text-right tnum">{formatInt(a.branches.size)}</td>
                  <td className="border-b border-line/70 px-3 py-2">
                    <svg width="110" height="26" className="block">{spark.length > 1 ? <polyline fill="none" stroke="rgb(var(--c-brand))" strokeWidth="1.5" points={spark.map((v, i) => `${(i / (spark.length - 1)) * 108 + 1},${25 - (v / smax) * 23}`).join(" ")} /> : null}</svg>
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
          {!rows.length ? <p className="text-center text-sm text-muted py-12">{L("ไม่มียอดขายตามตัวกรอง", "No sales for these filters", "当前筛选无销售")}</p> : null}
        </div>
        {rows.length > limit ? <div className="px-4 py-2 border-t border-line text-right"><button onClick={() => setLimit((x) => x + 200)} className="h-8 px-3 rounded-lg border border-line text-[12px]">{L(`แสดงเพิ่ม (${formatInt(rows.length - limit)})`, `Show more (${formatInt(rows.length - limit)})`, `显示更多（${formatInt(rows.length - limit)}）`)}</button></div> : null}
      </div>
      {open ? <ProductSalesDrawer a={open} days={days} total={total} branches={branches} employees={employees} brandName={open.brand ? bn.get(open.brand) ?? null : null} L={L} locale={locale} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function ProductSalesDrawer({ a, days, total, branches, employees, brandName, L, locale, onClose }: { a: Agg; days: string[]; total: number; branches: Branch[]; employees: Employee[]; brandName: string | null; L: L3; locale: string; onClose: () => void }) {
  const brName = (id: string) => { const b = branches.find((x) => x.id === id); return b ? (locale === "th" ? b.name_th ?? b.name : b.name) : id.startsWith("lark:") ? L("ร้านที่ยังไม่จับคู่", "Unmapped store", "未匹配门店") : id; };
  const emName = (id: string | null) => { if (!id) return L("ไม่ระบุ", "Unspecified", "未注明"); const e = employees.find((x) => x.id === id); return e ? e.nickname || e.first_name : id.startsWith("larkp:") ? id.slice(6) : L("ไม่ทราบชื่อ", "Unknown", "未知"); };
  const group = <K extends string>(f: (l: Line) => K) => { const m = new Map<K, { amt: number; qty: number }>(); for (const l of a.lines) { const k = f(l); const x = m.get(k) ?? { amt: 0, qty: 0 }; x.amt += l.amt; x.qty += l.qty; m.set(k, x); } return [...m.entries()].sort((x, y) => y[1].amt - x[1].amt); };
  const byBranch = group((l) => l.o.branch_id), byPerson = group((l) => l.person ?? ""), byChannel = group((l) => l.o.channel || "-");
  const pq = group((l) => l.pq ?? "-").filter(([k]) => k !== "-");
  // ช่วงราคาที่ขายได้จริง (ต่อชิ้น): แบ่ง 8 ช่วง
  const units = a.lines.filter((l) => l.qty > 0 && l.unit > 0);
  const lo = Math.min(...units.map((l) => l.unit)), hi = Math.max(...units.map((l) => l.unit));
  const bins = units.length && hi > lo ? Array.from({ length: 8 }, (_, i) => ({ from: lo + ((hi - lo) * i) / 8, to: lo + ((hi - lo) * (i + 1)) / 8, qty: 0 })) : [];
  for (const l of units) { if (!bins.length) break; const i = Math.min(7, Math.floor(((l.unit - lo) / (hi - lo)) * 8)); bins[i].qty += l.qty; }
  const trend = days.map((d) => ({ d, v: a.days.get(d) ?? 0 }));
  const [hist, setHist] = useState<[string, number, number][] | null>(null);
  useEffect(() => {
    if (!a.sku) { setHist([]); return; }
    void (async () => {
      const r = await fetch(`/api/admin/catalog?q=${encodeURIComponent(a.sku)}&cond=&limit=5`, { cache: "no-store" }); if (!r.ok) { setHist([]); return; }
      const j = await r.json() as { rows: { key: string; sku: string; sku_code: string }[] };
      const hit = j.rows.find((x) => x.sku.toLowerCase() === a.sku.toLowerCase() || x.sku_code.toLowerCase() === a.sku.toLowerCase());
      if (!hit) { setHist([]); return; }
      const d = await fetch(`/api/admin/catalog?key=${encodeURIComponent(hit.key)}`, { cache: "no-store" }).then((x) => (x.ok ? x.json() : null));
      setHist(d?.monthly ?? []);
    })().catch(() => setHist([]));
  }, [a.sku]);
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 } };
  const Rank = ({ title, icon, list, label }: { title: string; icon: React.ReactNode; list: [string, { amt: number; qty: number }][]; label: (k: string) => string }) => (
    <section className="rounded-2xl border border-line p-3.5">
      <p className="text-[12.5px] font-semibold mb-2 flex items-center gap-1.5">{icon}{title}</p>
      <div className="space-y-1.5">{list.slice(0, 8).map(([k, x]) => (
        <div key={k}><div className="flex justify-between text-[12px]"><span className="truncate mr-2" translate="no">{label(k)}</span><span className="tnum shrink-0"><span className="text-muted mr-2">{formatInt(x.qty)}</span>{formatTHB(x.amt, false)}</span></div>
          <div className="h-1.5 rounded-full bg-surface2 overflow-hidden mt-0.5"><div className="h-full rounded-full bg-brand/70" style={{ width: `${(x.amt / (list[0]?.[1].amt || 1)) * 100}%` }} /></div></div>
      ))}</div>
    </section>
  );
  return (
    <Drawer open onClose={onClose} width="xl" title={<span translate="no">{a.name}</span>} subtitle={<span className="font-mono" translate="no">{a.sku || "—"}{brandName ? ` · ${brandName}` : ""}</span>}>
      <div className="p-5 space-y-4">
        <div className="flex gap-4 items-start">
          <span className="w-24 h-24 rounded-2xl overflow-hidden border border-line shrink-0">{a.sku ? <SkuImage sku={a.sku} iconSize={26} className="w-full h-full" /> : null}</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
            {[[L("ยอดขาย", "Sales", "销售额"), formatTHB(a.revenue, false), total ? L(`${((a.revenue / total) * 100).toFixed(1)}% ของยอดรวม`, `${((a.revenue / total) * 100).toFixed(1)}% of total`, `占 ${((a.revenue / total) * 100).toFixed(1)}%`) : ""],
              [L("ชิ้น · บิล", "Units · bills", "件 · 单"), `${formatInt(a.units)} · ${formatInt(a.bills.size)}`, ""],
              [L("ราคาเฉลี่ย", "Avg price", "均价"), a.units ? formatTHB(a.revenue / a.units, false) : "—", a.disc ? L(`ส่วนลด ${formatTHB(a.disc, false)}`, `disc. ${formatTHB(a.disc, false)}`, `折扣 ${formatTHB(a.disc, false)}`) : ""],
              [L("สาขาที่ขาย", "Branches", "门店"), formatInt(a.branches.size), a.impl ? L(`ส่วนลดแฝง ~${formatTHB(a.impl, false)}`, `implied ~${formatTHB(a.impl, false)}`, `隐性 ~${formatTHB(a.impl, false)}`) : ""]].map(([l, v, s]) => (
              <div key={l} className="rounded-xl border border-line px-3 py-2"><p className="text-[10.5px] text-muted">{l}</p><p className="text-[15px] font-semibold tnum">{v}</p>{s ? <p className="text-[10.5px] text-muted">{s}</p> : null}</div>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.sku ? <Link href={`/admin/products?tab=products&q=${encodeURIComponent(a.sku)}`} className="h-8 px-3 rounded-lg bg-ink text-surface text-[12px] inline-flex items-center gap-1.5"><Tag size={13} />{L("ไปตั้งราคาสินค้านี้", "Set this product's price", "为此商品定价")}</Link> : null}
        </div>
        <section className="rounded-2xl border border-line p-3.5">
          <p className="text-[12.5px] font-semibold mb-2">{L("ยอดขายรายวัน (ช่วงที่เลือก)", "Daily sales (selected period)", "每日销售（所选期间）")}</p>
          <div className="h-[170px]"><ResponsiveContainer><AreaChart data={trend} margin={{ left: 0, right: 6, top: 4 }}>
            <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
            <XAxis dataKey="d" tick={{ fontSize: 10, fill: "rgb(var(--c-muted))" }} tickFormatter={(s: string) => s.slice(5)} minTickGap={20} />
            <YAxis tick={{ fontSize: 10, fill: "rgb(var(--c-muted))" }} tickFormatter={(x: number) => formatCompact(x)} width={44} />
            <Tooltip {...tip} formatter={(x: number) => [formatTHB(x, false), L("ยอดขาย", "Sales", "销售额")]} />
            <Area type="monotone" dataKey="v" stroke="rgb(var(--c-brand))" fill="rgb(var(--c-brand))" fillOpacity={0.15} strokeWidth={2} />
          </AreaChart></ResponsiveContainer></div>
        </section>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl border border-line p-3.5">
            <p className="text-[12.5px] font-semibold mb-1">{L("ช่วงราคาที่ขายได้จริง (ต่อชิ้น)", "Actual selling price range (per unit)", "实际售价区间（每件）")}</p>
            <p className="text-[11px] text-muted mb-2">{units.length ? L(`ต่ำสุด ${formatTHB(lo, false)} · สูงสุด ${formatTHB(hi, false)}`, `min ${formatTHB(lo, false)} · max ${formatTHB(hi, false)}`, `最低 ${formatTHB(lo, false)} · 最高 ${formatTHB(hi, false)}`) : ""}</p>
            {bins.length ? <div className="h-[150px]"><ResponsiveContainer><BarChart data={bins.map((b) => ({ r: `${formatCompact(b.from)}–${formatCompact(b.to)}`, q: b.qty }))} margin={{ left: 0, right: 6, top: 4 }}>
              <XAxis dataKey="r" tick={{ fontSize: 9.5, fill: "rgb(var(--c-muted))" }} interval={0} angle={-20} height={40} textAnchor="end" />
              <YAxis tick={{ fontSize: 10, fill: "rgb(var(--c-muted))" }} width={32} allowDecimals={false} />
              <Tooltip {...tip} formatter={(x: number) => [formatInt(x), L("ชิ้น", "Units", "件")]} />
              <Bar dataKey="q" fill="rgb(var(--c-brand))" radius={[5, 5, 0, 0]} />
            </BarChart></ResponsiveContainer></div> : <p className="text-[12px] text-muted text-center py-6">{L("ราคาเดียวตลอดช่วง", "Single price throughout", "期间价格不变")}{units[0] ? ` · ${formatTHB(units[0].unit, false)}` : ""}</p>}
            {pq.length ? <div className="mt-2 flex flex-wrap gap-1.5">{pq.map(([k, x]) => <span key={k} className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-surface2 text-muted">{pqLabel(k)} · {formatInt(x.qty)}</span>)}</div> : null}
          </section>
          <section className="rounded-2xl border border-line p-3.5">
            <p className="text-[12.5px] font-semibold mb-2">{L("ยอดขาย 12 เดือน (ระบบเดิม Lark)", "12-month sales (legacy Lark)", "12 个月销售（旧系统）")}</p>
            {hist === null ? <div className="h-[150px] grid place-items-center text-muted"><Loader2 className="animate-spin" size={18} /></div> : hist.length ? (
              <div className="h-[150px]"><ResponsiveContainer><BarChart data={hist.map(([m, , v]) => ({ m: new Date(`${m}-15T00:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { month: "short", year: "2-digit" }), v: Number(v) }))} margin={{ left: 0, right: 6, top: 4 }}>
                <XAxis dataKey="m" tick={{ fontSize: 10, fill: "rgb(var(--c-muted))" }} />
                <YAxis tick={{ fontSize: 10, fill: "rgb(var(--c-muted))" }} tickFormatter={(x: number) => formatCompact(x)} width={44} />
                <Tooltip {...tip} formatter={(x: number) => [formatTHB(x, false), L("ยอดขาย", "Sales", "销售额")]} />
                <Bar dataKey="v" fill="#94A3B8" radius={[5, 5, 0, 0]} />
              </BarChart></ResponsiveContainer></div>) : <p className="text-[12px] text-muted text-center py-6">—</p>}
          </section>
          <Rank title={L("สาขา", "Branches", "门店")} icon={<Store size={13} className="text-muted" />} list={byBranch} label={brName} />
          <Rank title={L("พนักงานขาย", "Salespeople", "销售员")} icon={<Users size={13} className="text-muted" />} list={byPerson} label={(k) => emName(k || null)} />
          <Rank title={L("ช่องทาง", "Channels", "渠道")} icon={<Layers size={13} className="text-muted" />} list={byChannel} label={(k) => k} />
        </div>
      </div>
    </Drawer>
  );
}
