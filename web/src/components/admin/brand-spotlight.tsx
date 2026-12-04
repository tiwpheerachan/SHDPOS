"use client";
import { tr } from "@/lib/i18n/tr";
// =====================================================================
// แดชบอร์ดเฉพาะแบรนด์ — แสดงเมื่อเลือกแบรนด์เดียว · การ์ดปรับตามข้อมูลของแบรนด์นั้นเอง
//   สัดส่วนในบริษัท/อันดับ/เทียบช่วงก่อน/ปีก่อน · พอร์ตสินค้า (ดาวรุ่ง/ขาลง) · ช่วงราคา · ขายที่ไหน (ร้านแบรนด์/ร้านรวม/อีเว้นท์/ออนไลน์)
//   บริการติดตั้งต่อสาขา (เฉพาะแบรนด์ที่มีบริการ) · ข้อสังเกตเฉพาะแบรนด์ที่คำนวณจากตัวเลขจริง
//   คิดยอดระดับรายการสินค้าของแบรนด์นี้ (บิลร้านรวมแบรนด์นับเฉพาะสินค้าแบรนด์นี้) · ทุกแถวกดเจาะที่มาได้
// =====================================================================
import { useMemo } from "react";
import { Crown, TrendingUp, TrendingDown, Store, Tag, Wrench, Sparkles } from "lucide-react";
import { Card, SectionTitle } from "@/components/ui";
import { isCountedSale } from "@/lib/sales-basis";
import { formatCompact, formatInt } from "@/lib/money";
import type { Order } from "@/lib/types";
import type { DrillCtx, DrillFilter } from "@/components/admin/sales-drill";

type Line = { o: Order; amt: number; qty: number; unit: number; brand: string | null; sku: string; name: string; st: string };
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const BANDS: [number, string][] = [[1000, "< ฿1K"], [3000, "฿1K–3K"], [10000, "฿3K–10K"], [30000, "฿10K–30K"], [Infinity, "฿30K+"]];

function lines(orders: Order[], ctx: DrillCtx): Line[] {
  const out: Line[] = [];
  for (const o of orders) {
    if (!isCountedSale(o)) continue;
    const sum = o.items.reduce((s, i) => s + Math.max(0, i.line_total), 0);
    for (const it of o.items) {
      const amt = sum > 0 ? (o.grand_total * Math.max(0, it.line_total)) / sum : 0;
      out.push({ o, amt, qty: it.qty, unit: it.qty ? amt / it.qty : 0, brand: it.brand_id ?? ctx.branchBrand(o.branch_id), sku: it.sku || `name:${it.name}`, name: it.name || it.sku, st: it.sale_type || "" });
    }
  }
  return out;
}
const sum = (ls: Line[]) => ls.reduce((s, l) => s + l.amt, 0);
const bills = (ls: Line[]) => new Set(ls.map((l) => l.o.id)).size;

export function BrandSpotlight({ brandId, brandName, cur, prev, yoy, company, ctx, onDrill }: {
  brandId: string; brandName: string; cur: Order[]; prev: Order[]; yoy: Order[]; company: Order[]; ctx: DrillCtx;
  onDrill: (title: string, start: DrillFilter[]) => void;
}) {
  const d = useMemo(() => {
    const all = lines(company, ctx);
    const mine = all.filter((l) => l.brand === brandId);
    const pv = lines(prev, ctx).filter((l) => l.brand === brandId);
    const yy = lines(yoy, ctx).filter((l) => l.brand === brandId);
    const S = sum(mine), P = sum(pv), Y = sum(yy), T = sum(all);
    // อันดับแบรนด์
    const byBrand = new Map<string, number>(); for (const l of all) if (l.brand) byBrand.set(l.brand, (byBrand.get(l.brand) ?? 0) + l.amt);
    const rank = [...byBrand].sort((a, b) => b[1] - a[1]).findIndex(([k]) => k === brandId) + 1;
    // สินค้า
    const prod = new Map<string, { name: string; amt: number; qty: number; prev: number }>();
    for (const l of mine) { const x = prod.get(l.sku) ?? { name: l.name, amt: 0, qty: 0, prev: 0 }; x.amt += l.amt; x.qty += l.qty; prod.set(l.sku, x); }
    for (const l of pv) { const x = prod.get(l.sku) ?? { name: l.name, amt: 0, qty: 0, prev: 0 }; x.prev += l.amt; prod.set(l.sku, x); }
    const prods = [...prod].map(([k, x]) => ({ k, ...x, d: x.amt - x.prev })).filter((x) => !x.k.startsWith("name:ไม่ระบุ"));
    const top = [...prods].sort((a, b) => b.amt - a.amt).filter((x) => x.amt > 0).slice(0, 8);
    const rising = [...prods].filter((x) => x.amt > 0).sort((a, b) => b.d - a.d)[0];
    const falling = [...prods].sort((a, b) => a.d - b.d)[0];
    const top5Share = S ? (top.slice(0, 5).reduce((s, x) => s + x.amt, 0) / S) * 100 : 0;
    // ช่วงราคา (ต่อชิ้น)
    const bands = BANDS.map(([, l]) => ({ l, amt: 0, qty: 0 }));
    for (const l of mine) if (l.qty > 0 && l.unit > 0) { const i = BANDS.findIndex(([mx]) => l.unit < mx); bands[i].amt += l.amt; bands[i].qty += l.qty; }
    // ขายที่ไหน
    const where = { own: 0, multi: 0, event: 0, online: 0 };
    for (const l of mine) {
      const ch = l.o.channel || "";
      if (ch === "event") where.event += l.amt; else if (ch.startsWith("online")) where.online += l.amt;
      else if (ctx.branchBrand(l.o.branch_id) === brandId) where.own += l.amt; else where.multi += l.amt;
    }
    // บริการติดตั้งต่อสาขา
    const svc = new Map<string, { svc: number; prod: number }>();
    for (const l of mine) { const x = svc.get(l.o.branch_id) ?? { svc: 0, prod: 0 }; if (/บริการ|ติดตั้ง/.test(l.st)) x.svc += l.amt; else x.prod += l.amt; svc.set(l.o.branch_id, x); }
    const svcTotal = [...svc.values()].reduce((s, x) => s + x.svc, 0);
    const svcRows = [...svc].filter(([, x]) => x.prod > 20_000).map(([id, x]) => ({ id, rate: (x.svc / x.prod) * 100, svc: x.svc })).sort((a, b) => b.rate - a.rate).slice(0, 8);
    // บิลเฉลี่ย / ส่วนลด เทียบบริษัท
    const bB = bills(mine), bT = bills(all);
    const discB = new Set(mine.map((l) => l.o)), discRate = (os: Set<Order>) => { let g = 0, dd = 0; for (const o of os) { g += o.grand_total; dd += o.discount_total; } return g + dd ? (dd / (g + dd)) * 100 : 0; };
    const dB = discRate(discB), dT = discRate(new Set(all.map((l) => l.o)));
    return { S, P, Y, T, rank, brands: byBrand.size, top, rising, falling, top5Share, bands, where, svcTotal, svcRows, aovB: bB ? S / bB : 0, aovT: bT ? T / bT : 0, dB, dT, bills: bB };
  }, [brandId, cur, prev, yoy, company, ctx]); // eslint-disable-line react-hooks/exhaustive-deps

  // ข้อสังเกตเฉพาะแบรนด์ (เลือกเฉพาะที่ข้อมูลบอกอะไรจริง)
  const notes: { tone: "up" | "down" | "info"; text: string }[] = [];
  const g = pct(d.S, d.P), yg = pct(d.S, d.Y);
  if (g != null) notes.push({ tone: g >= 0 ? "up" : "down", text: tr(`${brandName} ${g >= 0 ? "โต" : "ลดลง"} ${Math.abs(g).toFixed(1)}% เทียบช่วงก่อน${yg != null ? ` · เทียบปีก่อน ${yg >= 0 ? "+" : ""}${yg.toFixed(0)}%` : ""}`, `${brandName} ${g >= 0 ? "up" : "down"} ${Math.abs(g).toFixed(1)}% vs previous period${yg != null ? ` · vs last year ${yg >= 0 ? "+" : ""}${yg.toFixed(0)}%` : ""}`, `${brandName} 较上期${g >= 0 ? "增长" : "下降"} ${Math.abs(g).toFixed(1)}%${yg != null ? ` · 同比 ${yg >= 0 ? "+" : ""}${yg.toFixed(0)}%` : ""}`) });
  if (d.top5Share > 60) notes.push({ tone: "info", text: tr(`สินค้า 5 อันดับแรกคิดเป็น ${d.top5Share.toFixed(0)}% ของยอดแบรนด์ — พึ่งพาสินค้าหลักสูง ควรดูแลสต๊อกรุ่นเหล่านี้เป็นพิเศษ`, `Top 5 products make up ${d.top5Share.toFixed(0)}% of brand sales — heavy reliance on key items; watch their stock closely`, `前 5 名商品占品牌销售额 ${d.top5Share.toFixed(0)}% — 高度依赖主力商品，需重点关注这些型号的库存`) });
  if (d.aovB && d.aovT) { const r = (d.aovB / d.aovT - 1) * 100; if (Math.abs(r) > 15) notes.push({ tone: "info", text: tr(`บิลเฉลี่ย ฿${formatCompact(d.aovB)} ${r > 0 ? "สูง" : "ต่ำ"}กว่าค่าเฉลี่ยบริษัท ${Math.abs(r).toFixed(0)}%`, `Avg bill ฿${formatCompact(d.aovB)}, ${Math.abs(r).toFixed(0)}% ${r > 0 ? "above" : "below"} company average`, `客单价 ฿${formatCompact(d.aovB)}，${r > 0 ? "高于" : "低于"}公司平均 ${Math.abs(r).toFixed(0)}%`) }); }
  if (d.dB > d.dT * 1.3 && d.dB > 3) notes.push({ tone: "down", text: tr(`ให้ส่วนลด ${d.dB.toFixed(1)}% สูงกว่าบริษัท (${d.dT.toFixed(1)}%) — ตรวจโปรโมชั่น/การกดราคา`, `Discount ${d.dB.toFixed(1)}% is above company (${d.dT.toFixed(1)}%) — check promotions/price cuts`, `折扣 ${d.dB.toFixed(1)}% 高于公司 (${d.dT.toFixed(1)}%) — 检查促销/压价`) });
  const onl = d.S ? (d.where.online / d.S) * 100 : 0, ev = d.S ? (d.where.event / d.S) * 100 : 0, multi = d.S ? (d.where.multi / d.S) * 100 : 0;
  if (ev > 10) notes.push({ tone: "info", text: tr(`อีเว้นท์สร้างยอด ${ev.toFixed(0)}% ของแบรนด์ — ช่องทางสำคัญ`, `Events drive ${ev.toFixed(0)}% of brand sales — a key channel`, `活动贡献品牌销售额 ${ev.toFixed(0)}% — 重要渠道`) });
  if (onl > 3) notes.push({ tone: "info", text: tr(`ออนไลน์ ${onl.toFixed(0)}% ของแบรนด์`, `Online is ${onl.toFixed(0)}% of brand sales`, `线上占品牌 ${onl.toFixed(0)}%`) });
  if (multi > 15) notes.push({ tone: "info", text: tr(`ขายผ่านร้านรวมแบรนด์/สาขาอื่น ${multi.toFixed(0)}%`, `Sold via multi-brand stores/other branches: ${multi.toFixed(0)}%`, `通过多品牌店/其他门店销售 ${multi.toFixed(0)}%`) });
  if (d.rising && d.rising.d > 0) notes.push({ tone: "up", text: tr(`ดาวรุ่ง: ${d.rising.name} +฿${formatCompact(d.rising.d)} จากช่วงก่อน`, `Rising: ${d.rising.name} +฿${formatCompact(d.rising.d)} vs previous`, `上升：${d.rising.name} 较上期 +฿${formatCompact(d.rising.d)}`) });
  if (d.falling && d.falling.d < 0) notes.push({ tone: "down", text: tr(`ขาลง: ${d.falling.name} −฿${formatCompact(-d.falling.d)} จากช่วงก่อน`, `Falling: ${d.falling.name} −฿${formatCompact(-d.falling.d)} vs previous`, `下降：${d.falling.name} 较上期 −฿${formatCompact(-d.falling.d)}`) });

  const W = [[tr("ร้านของแบรนด์", "Brand stores", "品牌门店"), d.where.own, "#132436"], [tr("ร้านรวมแบรนด์/สาขาอื่น", "Multi-brand/other branches", "多品牌店/其他门店"), d.where.multi, "#9C90FC"], [tr("อีเว้นท์", "Events", "活动"), d.where.event, "#E0894F"], [tr("ออนไลน์", "Online", "线上"), d.where.online, "#3BB98C"]] as const;
  const bmax = Math.max(1, ...d.bands.map((b) => b.amt));
  const drillP = (k: string, name: string) => onDrill(name, [{ dim: "brand", value: brandId, label: brandName }, { dim: "product", value: k, label: name }]);

  return (
    <div className="space-y-3">
      <Card className="p-5 bg-gradient-to-br from-brand/[0.08] to-transparent">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <div><p className="text-[11px] text-muted flex items-center gap-1"><Crown size={12} />{tr("แดชบอร์ดแบรนด์", "Brand dashboard", "品牌仪表盘")}</p><p className="text-2xl font-extrabold tracking-tight">{brandName}</p></div>
          {[[tr("ยอดขายแบรนด์", "Brand sales", "品牌销售额"), `฿${formatCompact(d.S)}`, g], [tr("สัดส่วนในบริษัท", "Share of company", "占公司比例"), `${d.T ? ((d.S / d.T) * 100).toFixed(1) : 0}%`, null], [tr("อันดับ", "Rank", "排名"), `${d.rank || "-"} / ${d.brands}`, null], [tr("เทียบปีก่อน", "Last year", "去年同期"), d.Y ? `฿${formatCompact(d.Y)}` : "—", yg], [tr("บิลเฉลี่ย", "Avg bill", "客单价"), `฿${formatCompact(d.aovB)}`, null], [tr("% ส่วนลด", "% discount", "折扣率"), `${d.dB.toFixed(1)}%`, null]].map(([l, v, dd]) => (
            <div key={l as string}><p className="text-[11px] text-muted">{l as string}</p><p className="text-lg font-semibold tnum">{v as string}{dd != null ? <span className={`ml-1.5 text-xs ${(dd as number) >= 0 ? "text-ok" : "text-danger"}`}>{(dd as number) >= 0 ? "+" : ""}{(dd as number).toFixed(1)}%</span> : null}</p></div>
          ))}
        </div>
        {notes.length ? (
          <ul className="grid md:grid-cols-2 gap-1.5 mt-4">
            {notes.slice(0, 6).map((n, i) => <li key={i} className={`text-[12.5px] rounded-xl px-3 py-2 flex gap-2 ${n.tone === "up" ? "bg-ok/[0.08]" : n.tone === "down" ? "bg-warn/[0.1]" : "bg-surface"}`}>{n.tone === "up" ? <TrendingUp size={14} className="text-ok shrink-0 mt-0.5" /> : n.tone === "down" ? <TrendingDown size={14} className="text-warn shrink-0 mt-0.5" /> : <Sparkles size={13} className="text-muted shrink-0 mt-0.5" />}{n.text}</li>)}
          </ul>
        ) : null}
      </Card>

      <div className="grid grid-cols-12 gap-3">
        <Card className="col-span-12 xl:col-span-6 p-5">
          <SectionTitle>{tr(`พอร์ตสินค้า ${brandName}`, `${brandName} product portfolio`, `${brandName} 商品组合`)}</SectionTitle>
          <table className="w-full text-xs mt-3">
            <thead><tr className="text-muted border-b border-line"><th className="text-left font-medium py-1.5">{tr("สินค้า", "Product", "商品")}</th><th className="text-right font-medium py-1.5 px-2">{tr("ชิ้น", "Units", "件")}</th><th className="text-right font-medium py-1.5 px-2">{tr("ราคาเฉลี่ย", "Avg price", "均价")}</th><th className="text-right font-medium py-1.5 px-2">{tr("ยอด", "Sales", "销售额")}</th><th className="text-right font-medium py-1.5 px-2">{tr("เทียบช่วงก่อน", "vs previous", "对比上期")}</th></tr></thead>
            <tbody>{d.top.map((p) => { const dd = pct(p.amt, p.prev); return (
              <tr key={p.k} onClick={() => drillP(p.k, p.name)} className="border-b border-line/50 cursor-pointer hover:bg-surface2">
                <td className="py-1.5 max-w-[220px] truncate font-medium" title={p.name}>{p.name}</td><td className="py-1.5 px-2 text-right tnum">{formatInt(p.qty)}</td>
                <td className="py-1.5 px-2 text-right tnum">฿{formatCompact(p.qty ? p.amt / p.qty : 0)}</td><td className="py-1.5 px-2 text-right tnum font-semibold">฿{formatCompact(p.amt)}</td>
                <td className={`py-1.5 px-2 text-right tnum ${dd == null ? "text-muted" : dd >= 0 ? "text-ok" : "text-danger"}`}>{dd == null ? tr("ใหม่", "New", "新") : `${dd >= 0 ? "+" : ""}${dd.toFixed(0)}%`}</td>
              </tr>); })}</tbody>
          </table>
        </Card>
        <Card className="col-span-12 md:col-span-6 xl:col-span-3 p-5">
          <SectionTitle><span className="inline-flex items-center gap-1.5"><Tag size={14} />{tr("ช่วงราคาที่ขายได้", "Price bands sold", "成交价格段")}</span></SectionTitle>
          <div className="mt-3 space-y-2.5">
            {d.bands.map((b) => (
              <div key={b.l}>
                <div className="flex justify-between text-xs mb-1"><span>{b.l}</span><span className="tnum"><b>฿{formatCompact(b.amt)}</b> <span className="text-muted">{formatInt(b.qty)} {tr("ชิ้น", "units", "件")}</span></span></div>
                <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full bg-[rgb(var(--chart-1))]" style={{ width: `${(b.amt / bmax) * 100}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="text-[10.5px] text-muted mt-3">{tr("ราคาต่อชิ้นหลังส่วนลด — ดูว่าลูกค้าแบรนด์นี้ซื้อช่วงราคาไหน", "Unit price after discount — which price bands this brand's customers buy", "折后单价 — 该品牌客户购买的价格段")}</p>
        </Card>
        <Card className="col-span-12 md:col-span-6 xl:col-span-3 p-5">
          <SectionTitle><span className="inline-flex items-center gap-1.5"><Store size={14} />{tr("ขายผ่านที่ไหน", "Where it sells", "销售渠道")}</span></SectionTitle>
          <div className="mt-3 flex h-3 rounded-full overflow-hidden bg-surface2">{W.map(([l, v, c]) => (v > 0 ? <div key={l} style={{ width: `${(v / Math.max(1, d.S)) * 100}%`, background: c }} title={l} /> : null))}</div>
          <ul className="mt-3 space-y-2 text-xs">{W.map(([l, v, c]) => <li key={l} className="flex items-center gap-2"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: c }} /><span className="flex-1">{l}</span><span className="tnum font-semibold">฿{formatCompact(v)}</span><span className="tnum text-muted w-9 text-right">{d.S ? ((v / d.S) * 100).toFixed(0) : 0}%</span></li>)}</ul>
          {d.svcTotal > 0 ? (
            <div className="mt-4 pt-3 border-t border-line">
              <p className="text-xs font-semibold flex items-center gap-1.5 mb-2"><Wrench size={13} />{tr("บริการติดตั้งต่อยอดสินค้า (รายสาขา)", "Installation services attached (by branch)", "附加安装服务（按门店）")}</p>
              {d.svcRows.map((r) => <div key={r.id} role="button" onClick={() => onDrill(ctx.branchName(r.id), [{ dim: "brand", value: brandId, label: brandName }, { dim: "branch", value: r.id, label: ctx.branchName(r.id) }])} className="flex items-center gap-2 text-[11.5px] py-0.5 cursor-pointer hover:text-brand"><span className="flex-1 truncate">{ctx.branchName(r.id)}</span><span className="tnum font-semibold">{r.rate.toFixed(1)}%</span></div>)}
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
