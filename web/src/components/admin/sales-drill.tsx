"use client";
import { tr } from "@/lib/i18n/tr";
// =====================================================================
// เจาะที่มาของตัวเลขยอดขาย — กดตัวเลข/แท่ง/แถวไหนก็ได้ → แผงนี้บอกว่ามาจากไหน แล้วกดลงลึกต่อได้เรื่อย ๆ
//   แบรนด์ → สาขา → สินค้า → บิล (ระบบเลือกมิติถัดไปที่ "อธิบายได้มากที่สุด" ให้เอง เปลี่ยนเองได้)
//   ทุกชั้นมี: ยอด/บิล/บิลเฉลี่ย/ชิ้น เทียบช่วงก่อน · ข้อสังเกตอัตโนมัติ (มาจากไหนเป็นหลัก, อะไรทำให้เพิ่ม/ลด, กระจุกตัวแค่ไหน) · รายการบิลจริง
//   คิดยอดระดับรายการสินค้า โดยปันส่วนยอดบิลจริงตามสัดส่วนรายการ (รวมทุกแถว = ยอดบิลพอดี ไม่คลาดจาก KPI)
// =====================================================================
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, ChevronRight, Filter as FilterIcon, ArrowUpRight, ArrowDownRight, Sparkles, ExternalLink, Layers } from "lucide-react";
import { isCountedSale, saleAt, bkkDay, bkkWeekday } from "@/lib/sales-basis";
import { formatCompact, formatInt } from "@/lib/money";
import type { Order } from "@/lib/types";
import { SkuImage } from "@/components/sku-image";
import { LarkBillDrawer } from "@/components/admin/lark-bill-drawer";

export type DrillDim = "brand" | "branch" | "product" | "person" | "channel" | "payment" | "day" | "weekday" | "saleType" | "source";
export type DrillFilter = { dim: DrillDim; value: string; label: string };
export type DrillCtx = {
  branchName: (id: string) => string; brandName: (id: string) => string; personName: (id: string) => string;
  payLabel: (m: string) => string; chanLabel: (c: string) => string; branchBrand: (id: string) => string | null;
};
export type Line = { o: Order; amt: number; qty: number; brand: string; product: string; productLabel: string; saleType: string };

const dimLabel = (d: DrillDim): string => ({ brand: tr("แบรนด์", "Brand", "品牌"), branch: tr("สาขา", "Branch", "门店"), product: tr("สินค้า", "Product", "商品"), person: tr("พนักงานขาย", "Salesperson", "销售员"), channel: tr("ช่องทางขาย", "Channel", "渠道"), payment: tr("วิธีชำระ", "Payment", "支付方式"), day: tr("วันที่", "Date", "日期"), weekday: tr("วันในสัปดาห์", "Weekday", "星期"), saleType: tr("ประเภทการขาย", "Sale type", "销售类型"), source: tr("แหล่งข้อมูล", "Source", "数据来源") } as Record<DrillDim, string>)[d];
const WD = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], WD_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const NONE = "(ไม่ระบุ)";
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);

export function explode(orders: Order[], ctx: DrillCtx): Line[] {
  const out: Line[] = [];
  for (const o of orders) {
    if (!isCountedSale(o)) continue;
    const items = o.items.length ? o.items : [];
    const sum = items.reduce((s, i) => s + Math.max(0, i.line_total), 0);
    if (!items.length || sum <= 0) { out.push({ o, amt: o.grand_total, qty: items.reduce((q, i) => q + i.qty, 0), brand: ctx.branchBrand(o.branch_id) ?? NONE, product: NONE, productLabel: NONE, saleType: NONE }); continue; }
    for (const it of items) {
      const share = Math.max(0, it.line_total) / sum;
      out.push({ o, amt: o.grand_total * share, qty: it.qty, brand: it.brand_id ?? ctx.branchBrand(o.branch_id) ?? NONE, product: it.sku || `name:${it.name}`, productLabel: it.name || it.sku, saleType: it.sale_type || (o.source === "lark" ? NONE : "ขายสินค้า") });
    }
  }
  return out;
}
export const keyOf = (l: Line, d: DrillDim): string => {
  const o = l.o;
  switch (d) {
    case "brand": return l.brand;
    case "branch": return o.branch_id;
    case "product": return l.product;
    case "person": return o.salesperson_id ?? o.items.find((i) => i.salesperson_id)?.salesperson_id ?? o.cashier_id ?? NONE;
    case "channel": return o.channel || NONE;
    case "payment": return o.payments[0]?.method || NONE;
    case "day": return bkkDay(saleAt(o));
    case "weekday": return String(bkkWeekday(saleAt(o)));
    case "saleType": return l.saleType;
    case "source": return o.source === "lark" ? "lark" : "pos";
  }
};

function agg(lines: Line[], d: DrillDim) {
  const m = new Map<string, { amt: number; bills: Set<string>; qty: number; label?: string }>();
  for (const l of lines) {
    const k = keyOf(l, d);
    const x = m.get(k) ?? { amt: 0, bills: new Set<string>(), qty: 0, label: d === "product" ? l.productLabel : undefined };
    x.amt += l.amt; x.bills.add(l.o.id); x.qty += l.qty; m.set(k, x);
  }
  return m;
}
const totals = (lines: Line[]) => { const b = new Set<string>(); let amt = 0, qty = 0; for (const l of lines) { amt += l.amt; qty += l.qty; b.add(l.o.id); } return { amt, bills: b.size, qty, aov: b.size ? amt / b.size : 0 }; };

export function SalesDrill({ orders, prevOrders, ctx, start, title, onClose, onApply, noLinks }: {
  orders: Order[]; prevOrders: Order[]; ctx: DrillCtx; start: DrillFilter[]; title: string; onClose: () => void;
  /** กรองทั้งหน้าด้วยเส้นทางที่เจาะมา */ onApply?: (path: DrillFilter[]) => void;
  /** หน้าแชร์สาธารณะ: ไม่ลิงก์ไปหน้าหลังบ้าน */ noLinks?: boolean;
}) {
  const [larkBill, setLarkBill] = useState<Order | null>(null);
  const [path, setPath] = useState<DrillFilter[]>(start);
  const allCur = useMemo(() => explode(orders, ctx), [orders, ctx]);
  const allPrev = useMemo(() => explode(prevOrders, ctx), [prevOrders, ctx]);
  const pass = (l: Line) => path.every((f) => keyOf(l, f.dim) === f.value);
  const cur = useMemo(() => allCur.filter(pass), [allCur, path]); // eslint-disable-line react-hooks/exhaustive-deps
  const prev = useMemo(() => allPrev.filter(pass), [allPrev, path]); // eslint-disable-line react-hooks/exhaustive-deps
  const tc = totals(cur), tp = totals(prev), tAll = totals(allCur);
  const used = new Set(path.map((f) => f.dim));
  const labelOf = (d: DrillDim, k: string, raw?: string) => {
    if (k === NONE) return tr(NONE, "(Unspecified)", "(未指定)");
    switch (d) {
      case "brand": return ctx.brandName(k); case "branch": return ctx.branchName(k); case "product": return raw ?? k;
      case "person": return ctx.personName(k); case "channel": return ctx.chanLabel(k); case "payment": return ctx.payLabel(k);
      case "day": return new Date(`${k}T12:00:00+07:00`).toLocaleDateString(tr("th-TH", "en-GB", "zh-CN"), { weekday: "short", day: "numeric", month: "short" });
      case "weekday": return tr(`วัน${WD[+k]}`, WD_EN[+k], WD_ZH[+k]); case "source": return k === "lark" ? tr("Lark (ระบบเดิม)", "Lark (legacy)", "Lark（旧系统）") : "POS";
      case "saleType": return k === "ขายสินค้า" ? tr("ขายสินค้า", "Product sale", "商品销售") : k; default: return k;
    }
  };

  // มิติที่ควรดูต่อ: ลำดับธรรมชาติ แบรนด์ → สาขา → สินค้า; ถ้ามิตินั้นมีค่าเดียว ข้ามไปมิติถัดไป
  const order: DrillDim[] = ["brand", "branch", "product", "person", "channel", "saleType", "payment", "weekday", "day", "source"];
  const options = order.filter((d) => !used.has(d)).map((d) => ({ d, m: agg(cur, d) })).filter((x) => x.m.size > 1);
  const [pick, setPick] = useState<DrillDim | null>(null);
  const dim = (pick && options.some((x) => x.d === pick) ? pick : options[0]?.d) ?? null;
  const rows = useMemo(() => {
    if (!dim) return [];
    const m = agg(cur, dim), pm = agg(prev, dim);
    return [...m].map(([k, x]) => ({ k, label: labelOf(dim, k, x.label), amt: x.amt, bills: x.bills.size, qty: x.qty, prev: pm.get(k)?.amt ?? 0 }))
      .sort((a, b) => (dim === "day" || dim === "weekday" ? a.k.localeCompare(b.k) : b.amt - a.amt));
  }, [cur, prev, dim]); // eslint-disable-line react-hooks/exhaustive-deps

  // ข้อสังเกตอัตโนมัติ
  const insights = useMemo(() => {
    const out: { tone: "up" | "down" | "info"; text: string }[] = [];
    if (!rows.length || !dim) return out;
    const byAmt = [...rows].sort((a, b) => b.amt - a.amt);
    const top = byAmt[0], share = tc.amt ? (top.amt / tc.amt) * 100 : 0;
    out.push({ tone: "info", text: tr(`มาจาก${dimLabel(dim)} “${top.label}” มากที่สุด ${share.toFixed(0)}% (฿${formatCompact(top.amt)})`, `Most from ${dimLabel(dim)} “${top.label}”: ${share.toFixed(0)}% (฿${formatCompact(top.amt)})`, `主要来自${dimLabel(dim)}“${top.label}”：${share.toFixed(0)}% (฿${formatCompact(top.amt)})`) });
    const top3 = byAmt.slice(0, 3).reduce((s, x) => s + x.amt, 0);
    if (byAmt.length > 4) out.push({ tone: "info", text: (() => { const p3 = tc.amt ? ((top3 / tc.amt) * 100).toFixed(0) : 0, hi = top3 / Math.max(1, tc.amt) > 0.8; return tr(`${dimLabel(dim)} 3 อันดับแรกรวมกัน ${p3}% จาก ${byAmt.length} รายการ${hi ? " — กระจุกตัวสูง" : ""}`, `Top 3 ${dimLabel(dim)}: ${p3}% of ${byAmt.length} items${hi ? " — highly concentrated" : ""}`, `前 3 名${dimLabel(dim)}合计 ${p3}%（共 ${byAmt.length} 项）${hi ? " — 高度集中" : ""}`); })() });
    const diff = tc.amt - tp.amt;
    if (tp.amt > 0 && dim !== "day") {
      const ch = rows.map((r) => ({ ...r, d: r.amt - r.prev })).sort((a, b) => (diff >= 0 ? b.d - a.d : a.d - b.d));
      const drv = ch[0];
      if (drv && Math.abs(drv.d) > Math.abs(diff) * 0.2) out.push({ tone: diff >= 0 ? "up" : "down", text: tr(`ยอด${diff >= 0 ? "เพิ่ม" : "ลด"} ฿${formatCompact(Math.abs(diff))} เทียบช่วงก่อน — มาจาก “${drv.label}” มากสุด (${drv.d >= 0 ? "+" : "−"}฿${formatCompact(Math.abs(drv.d))})`, `Sales ${diff >= 0 ? "up" : "down"} ฿${formatCompact(Math.abs(diff))} vs previous period — mostly from “${drv.label}” (${drv.d >= 0 ? "+" : "−"}฿${formatCompact(Math.abs(drv.d))})`, `销售额较上期${diff >= 0 ? "增加" : "减少"} ฿${formatCompact(Math.abs(diff))} — 主要来自“${drv.label}” (${drv.d >= 0 ? "+" : "−"}฿${formatCompact(Math.abs(drv.d))})`) });
    }
    const aovP = pct(tc.aov, tp.aov), billP = pct(tc.bills, tp.bills);
    if (aovP != null && billP != null && Math.abs(aovP - billP) > 10) out.push({ tone: "info", text: (() => { const a = `${aovP >= 0 ? "+" : ""}${aovP.toFixed(0)}%`, b = `${billP >= 0 ? "+" : ""}${billP.toFixed(0)}%`; return billP < aovP ? tr(`บิลเฉลี่ย ${a} แต่จำนวนบิล ${b} — ลูกค้าน้อยลงแต่ซื้อต่อบิลมากขึ้น`, `Avg bill ${a} but bill count ${b} — fewer customers, bigger baskets`, `客单价 ${a}，但单数 ${b} — 顾客减少但每单购买更多`) : tr(`จำนวนบิล ${b} แต่บิลเฉลี่ย ${a} — ขายได้บ่อยขึ้นแต่บิลเล็กลง`, `Bill count ${b} but avg bill ${a} — more frequent sales, smaller bills`, `单数 ${b}，但客单价 ${a} — 成交更频繁但单额变小`); })() });
    return out;
  }, [rows, dim, tc, tp]);

  const bills = useMemo(() => {
    const m = new Map<string, { o: Order; amt: number }>();
    for (const l of cur) { const x = m.get(l.o.id) ?? { o: l.o, amt: 0 }; x.amt += l.amt; m.set(l.o.id, x); }
    return [...m.values()].sort((a, b) => b.amt - a.amt).slice(0, 40);
  }, [cur]);

  const go = (k: string, label: string) => { if (!dim) return; setPath([...path, { dim, value: k, label }]); setPick(null); };
  const d = pct(tc.amt, tp.amt);
  const crumbs = [title, ...path.slice(start.length).map((f) => f.label)];
  const max = Math.max(1, ...rows.map((r) => r.amt));

  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-[720px] h-full bg-bg border-l border-line shadow-pop flex flex-col">
        <div data-guide="drill-panel" className="px-5 pt-4 pb-3 bg-surface border-b border-line">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-muted flex items-center gap-1"><Layers size={11} />{tr("ที่มาของตัวเลข · กดรายการเพื่อเจาะลงไปเรื่อย ๆ", "Where the number comes from · click a row to keep drilling down", "数字来源 · 点击行继续下钻")}</p>
              <p className="text-base font-semibold flex items-center gap-1 flex-wrap mt-0.5">
                {start.length ? start.map((f) => <span key={f.dim} className="text-muted font-normal">{f.label} ·</span>) : null}
                {crumbs.map((c, i) => (
                  <span key={i} className="inline-flex items-center gap-1">{i ? <ChevronRight size={14} className="text-muted" /> : null}
                    <button onClick={() => { setPath(path.slice(0, start.length + i)); setPick(null); }} className={i === crumbs.length - 1 ? "" : "text-muted hover:text-ink"}>{c}</button></span>
                ))}
              </p>
            </div>
            <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-3">
            {[[tr("ยอดขาย", "Sales", "销售额"), `฿${formatCompact(tc.amt)}`, d, tAll.amt ? tr(`${((tc.amt / tAll.amt) * 100).toFixed(1)}% ของทั้งหมด`, `${((tc.amt / tAll.amt) * 100).toFixed(1)}% of total`, `占总额 ${((tc.amt / tAll.amt) * 100).toFixed(1)}%`) : ""], [tr("บิล", "Bills", "单数"), formatInt(tc.bills), pct(tc.bills, tp.bills), ""],
              [tr("บิลเฉลี่ย", "Avg bill", "客单价"), `฿${formatCompact(tc.aov)}`, pct(tc.aov, tp.aov), ""], [tr("ชิ้น", "Units", "件数"), formatInt(tc.qty), pct(tc.qty, tp.qty), ""]].map(([l, v, dd, sub]) => (
              <div key={l as string} className="rounded-xl bg-surface2/70 px-3 py-2">
                <p className="text-[10.5px] text-muted">{l as string}</p><p className="text-[17px] font-semibold tnum leading-tight">{v as string}</p>
                <p className="text-[10.5px] tnum">{dd == null ? <span className="text-muted">{tr("ไม่มีช่วงก่อน", "No previous period", "无上期")}</span> : <span className={(dd as number) >= 0 ? "text-ok" : "text-danger"}>{(dd as number) >= 0 ? "+" : ""}{(dd as number).toFixed(1)}%</span>} {sub ? <span className="text-muted">· {sub as string}</span> : null}</p>
              </div>
            ))}
          </div>
          {onApply && path.length ? <button onClick={() => { onApply(path); onClose(); }} className="mt-3 h-8 px-3 rounded-lg bg-ink text-surface text-xs inline-flex items-center gap-1.5"><FilterIcon size={12} />{tr("กรองทั้งหน้าด้วยเส้นทางนี้", "Filter the whole page by this path", "以此路径筛选整页")}</button> : null}
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {insights.length ? (
            <ul className="space-y-1.5">
              {insights.map((s, i) => (
                <li key={i} className={`flex gap-2 text-[12.5px] rounded-xl px-3 py-2 ${s.tone === "up" ? "bg-ok/[0.07]" : s.tone === "down" ? "bg-warn/[0.09]" : "bg-surface"}`}>
                  {s.tone === "up" ? <ArrowUpRight size={14} className="text-ok shrink-0 mt-0.5" /> : s.tone === "down" ? <ArrowDownRight size={14} className="text-warn shrink-0 mt-0.5" /> : <Sparkles size={13} className="text-muted shrink-0 mt-0.5" />}{s.text}
                </li>
              ))}
            </ul>
          ) : null}

          {dim ? (
            <div data-guide="drill-breakdown" className="rounded-2xl bg-surface border border-line p-4">
              <div className="flex items-center gap-1.5 flex-wrap mb-3">
                <span className="text-xs text-muted mr-1">{tr("แยกตาม", "Break down by", "按")}</span>
                {options.map((x) => <button key={x.d} onClick={() => setPick(x.d)} className={`h-7 px-2.5 rounded-full text-[11.5px] border ${x.d === dim ? "bg-ink text-surface border-ink" : "border-line hover:border-ink/40"}`}>{dimLabel(x.d)} <span className="opacity-60">{x.m.size}</span></button>)}
              </div>
              <ul className="space-y-1">
                {rows.slice(0, 40).map((r) => {
                  const dd = pct(r.amt, r.prev);
                  return (
                    <li key={r.k}>
                      <button onClick={() => go(r.k, r.label)} className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-surface2 group">
                        <span className="flex items-center gap-2 text-xs">
                          {dim === "product" && r.k !== "(ไม่ระบุ)" && !r.k.startsWith("name:") ? <span className="w-7 h-7 rounded-md overflow-hidden border border-line shrink-0"><SkuImage sku={r.k} iconSize={12} className="w-full h-full" /></span> : null}
                          <span className="flex-1 min-w-0 truncate font-medium group-hover:text-brand" title={r.label}>{r.label}</span>
                          <span className="tnum text-muted w-14 text-right">{formatInt(r.bills)} {tr("บิล", "bills", "单")}</span>
                          <span className="tnum font-semibold w-16 text-right">฿{formatCompact(r.amt)}</span>
                          <span className="tnum w-11 text-right text-muted">{tc.amt ? ((r.amt / tc.amt) * 100).toFixed(0) : 0}%</span>
                          <span className={`tnum w-14 text-right ${dd == null ? "text-muted" : dd >= 0 ? "text-ok" : "text-danger"}`}>{dd == null ? tr("ใหม่", "New", "新") : `${dd >= 0 ? "+" : ""}${dd.toFixed(0)}%`}</span>
                          <ChevronRight size={13} className="text-muted opacity-0 group-hover:opacity-100" />
                        </span>
                        <span className="block h-1.5 mt-1 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-[rgb(var(--chart-1))]/70" style={{ width: `${(r.amt / max) * 100}%` }} /></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {rows.length > 40 ? <p className="text-[11px] text-muted mt-2">{tr(`แสดง 40 จาก ${rows.length} รายการ`, `Showing 40 of ${rows.length}`, `显示 40 / ${rows.length} 项`)}</p> : null}
            </div>
          ) : <p className="text-xs text-muted text-center py-2">{tr("เจาะลงถึงระดับละเอียดสุดแล้ว — ดูบิลด้านล่าง", "Deepest level reached — see bills below", "已到最细层级 — 见下方单据")}</p>}

          <div className="rounded-2xl bg-surface border border-line p-4">
            <p className="text-xs font-semibold mb-2">{tr("บิลที่ประกอบเป็นตัวเลขนี้", "Bills behind this number", "构成此数字的单据")} <span className="font-normal text-muted">({formatInt(tc.bills)} {tr("บิล", "bills", "单")}{tc.bills > 40 ? tr(" · แสดง 40 บิลยอดสูงสุด", " · showing top 40 bills", " · 显示金额最高的 40 单") : ""})</span></p>
            <table className="w-full text-xs">
              <thead><tr className="text-muted border-b border-line"><th className="text-left font-medium py-1.5">{tr("วันที่", "Date", "日期")}</th><th className="text-left font-medium py-1.5">{tr("เลขบิล", "Bill no.", "单号")}</th><th className="text-left font-medium py-1.5">{tr("สาขา", "Branch", "门店")}</th><th className="text-left font-medium py-1.5">{tr("พนักงาน", "Staff", "员工")}</th><th className="text-right font-medium py-1.5">{tr("ยอดส่วนนี้", "This portion", "此部分金额")}</th></tr></thead>
              <tbody>{bills.map(({ o, amt }) => (
                <tr key={o.id} className="border-b border-line/50">
                  <td className="py-1.5 whitespace-nowrap">{new Date(`${bkkDay(saleAt(o))}T12:00:00+07:00`).toLocaleDateString(tr("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short" })}</td>
                  <td className="py-1.5">{noLinks ? <span className="font-mono">{o.order_no}</span> : o.source === "lark" ? <button onClick={() => setLarkBill(o)} className="font-mono text-brand hover:underline">{o.order_no}</button> : <a href={`/admin/sales?tab=bills&bill=${encodeURIComponent(o.order_no)}`} target="_blank" rel="noreferrer" className="font-mono text-brand hover:underline inline-flex items-center gap-1">{o.order_no}<ExternalLink size={10} /></a>} <span className="text-[10px] text-muted">{o.source === "lark" ? "Lark" : "POS"}</span></td>
                  <td className="py-1.5 max-w-[160px] truncate">{ctx.branchName(o.branch_id)}</td>
                  <td className="py-1.5 max-w-[110px] truncate">{ctx.personName(keyOf({ o } as Line, "person"))}</td>
                  <td className="py-1.5 text-right tnum font-medium">฿{formatCompact(amt)}{Math.abs(amt - o.grand_total) > 1 ? <span className="text-[10px] text-muted"> /{formatCompact(o.grand_total)}</span> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {larkBill ? <LarkBillDrawer order={larkBill} branchName={ctx.branchName(larkBill.branch_id)} onClose={() => setLarkBill(null)} /> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
