"use client";
// กดตัวเลขสำคัญในภาพรวมยอดขาย → ตัวเลขนี้คิดยังไง · มาจากไหน (วัน/สาขา/พนักงาน/ช่องทาง) · บิลที่เกี่ยวข้อง → เจาะต่อได้
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, X } from "lucide-react";
import { formatInt, formatTHB } from "@/lib/money";
import { tr } from "@/lib/i18n/tr";
import { bkkDay, isCountedSale, saleAt } from "@/lib/sales-basis";
import type { Adjustment } from "@/lib/hooks/use-sales-data";
import type { MetricId } from "@/lib/overview-pick";
import type { Order } from "@/lib/types";
import type { DrillCtx } from "@/components/admin/sales-drill";

const baht = (n: number) => formatTHB(n, false);
type Agg = { n: number; gross: number; disc: number; gp: number; gpBase: number; mem: number; adj: number };
const zero = (): Agg => ({ n: 0, gross: 0, disc: 0, gp: 0, gpBase: 0, mem: 0, adj: 0 });
function add(a: Agg, o: Order) { a.n++; a.gross += o.grand_total; a.disc += o.discount_total; if (o.source !== "lark") { a.gp += o.gross_profit; a.gpBase += o.grand_total; } if (o.customer_id) a.mem++; }
type Dim = "day" | "branch" | "person" | "channel";

export function MetricPanel({ id, title, orders, prev, adjustments, ctx, onClose, onDrill }: { id: MetricId; title: string; orders: Order[]; /** บิลเต็มของช่วงก่อนหน้า · null = กำลังโหลด */ prev: Order[] | null; adjustments: Adjustment[]; ctx: DrillCtx; onClose: () => void; onDrill: (title: string, orders: Order[]) => void }) {
  const [dim, setDim] = useState<Dim>("branch"), [all, setAll] = useState(false);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  const sold = useMemo(() => orders.filter(isCountedSale), [orders]);
  const total = useMemo(() => { const a = zero(); sold.forEach((o) => add(a, o)); a.adj = adjustments.filter((x) => x.kind !== "void").reduce((s, x) => s + x.amount, 0); return a; }, [sold, adjustments]);
  const before = useMemo(() => { if (!prev) return null; const a = zero(); prev.filter(isCountedSale).forEach((o) => add(a, o)); return a; }, [prev]);
  const val = (a: Agg) => (id === "gross" ? a.gross : id === "net" ? a.gross - a.adj : id === "bills" ? a.n : id === "avg" ? (a.n ? a.gross / a.n : 0) : id === "disc" ? a.disc : id === "gp" ? a.gp : a.n ? (a.mem / a.n) * 100 : 0);
  const show = (v: number) => (id === "bills" ? formatInt(v) : id === "members" ? `${v.toFixed(v < 10 ? 1 : 0)}%` : baht(v));
  const rate = id === "avg" || id === "members";
  const side = (a: Agg) => id === "disc" ? tr(`${((a.disc / Math.max(1, a.gross + a.disc)) * 100).toFixed(1)}% ของยอดก่อนลด`, `${((a.disc / Math.max(1, a.gross + a.disc)) * 100).toFixed(1)}% of pre-discount`, `占折前 ${((a.disc / Math.max(1, a.gross + a.disc)) * 100).toFixed(1)}%`)
    : id === "gp" ? (a.gpBase ? `GP ${((a.gp / (a.gpBase / 1.07)) * 100).toFixed(1)}%` : tr("ไม่มีต้นทุน", "No cost", "无成本")) : id === "members" ? tr(`${formatInt(a.mem)} จาก ${formatInt(a.n)} บิล`, `${formatInt(a.mem)} of ${formatInt(a.n)} bills`, `${formatInt(a.n)} 单中 ${formatInt(a.mem)}`) : id === "bills" ? baht(a.gross)
    : id === "net" && a.adj ? tr(`หักคืน/ลดหนี้ ${baht(a.adj)}`, `less ${baht(a.adj)}`, `扣除 ${baht(a.adj)}`) : `${formatInt(a.n)} ${tr("บิล", "bills", "单")}`;
  const keyOf = (o: Order, d: Dim) => (d === "day" ? bkkDay(saleAt(o)) : d === "branch" ? o.branch_id : d === "channel" ? o.channel : o.salesperson_id ?? o.cashier_id ?? "");
  const nameOf = (k: string, d: Dim) => (d === "day" ? new Date(`${k}T12:00:00+07:00`).toLocaleDateString(tr("th-TH", "en-GB", "zh-CN"), { weekday: "short", day: "numeric", month: "short" }) : d === "branch" ? ctx.branchName(k) : d === "channel" ? ctx.chanLabel(k) : k ? ctx.personName(k) : tr("ไม่ระบุ", "Unspecified", "未指定"));
  const rows = useMemo(() => {
    const m = new Map<string, Agg>(), at = (k: string) => { let a = m.get(k); if (!a) m.set(k, (a = zero())); return a; };
    for (const o of sold) add(at(keyOf(o, dim)), o);
    if (id === "net" && (dim === "branch" || dim === "day")) for (const x of adjustments) if (x.kind !== "void") at(dim === "branch" ? x.branch_id : bkkDay(x.at)).adj += x.amount;
    return [...m].map(([k, a]) => ({ k, a, v: val(a) })).filter((r) => r.v || rate).sort((x, y) => (dim === "day" ? x.k.localeCompare(y.k) : y.v - x.v));
  }, [sold, dim, id, adjustments]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.v))), now = val(total), was = before && id !== "net" ? val(before) : null, diff = was ? ((now - was) / was) * 100 : null;
  const worth = (o: Order) => (id === "disc" ? o.discount_total : id === "gp" ? (o.source === "lark" ? 0 : o.gross_profit) : o.grand_total);
  const bills = useMemo(() => sold.filter((o) => (id === "members" ? !!o.customer_id : worth(o) > 0)).sort((a, b) => (id === "bills" ? saleAt(b).localeCompare(saleAt(a)) : worth(b) - worth(a))).slice(0, 30), [sold, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const mem = useMemo(() => { const a = zero(), b = zero(); for (const o of sold) add(o.customer_id ? a : b, o); return [a, b]; }, [sold]);
  const how: Record<MetricId, string> = {
    gross: tr("ยอดหลังหักส่วนลดของบิลที่ปิดแล้ว ไม่รวมบิลยกเลิก", "Closed bills after discount, excluding voids", "已结单据折后金额，不含作废"), net: tr("ยอดขาย หักเงินที่คืนลูกค้าและใบลดหนี้ ลงตามวันที่เกิด", "Sales less refunds and credit notes, by occurrence date", "销售额减去退款和红字发票，按发生日期"),
    bills: tr("บิลที่ปิดแล้ว ไม่รวมบิลยกเลิก", "Closed bills, excluding voids", "已结单据，不含作废"), avg: tr("ยอดขาย ÷ จำนวนบิล", "Sales ÷ bills", "销售额 ÷ 单据数"), disc: tr("ส่วนลดทั้งหมดในบิล (โปร คูปอง และลดหน้าร้าน)", "All discounts on bills (promos, coupons, manual)", "单据全部折扣（促销、优惠券、手动）"),
    gp: tr("ยอดก่อน VAT หักต้นทุนสินค้า · บิล Lark ไม่มีต้นทุนจึงไม่นับ", "Pre-VAT sales less product cost · Lark bills have no cost and are excluded", "税前销售额减商品成本 · Lark 单据无成本不计入"), members: tr("บิลที่ผูกลูกค้า ÷ บิลทั้งหมด", "Bills with a customer ÷ all bills", "关联客户的单据 ÷ 全部单据"),
  };
  const line = (l: string, v: ReactNode, strong?: boolean) => <p className={`flex justify-between gap-4 py-1.5 text-[13px] ${strong ? "font-semibold border-t border-line" : ""}`}><span>{l}</span><span className="tnum">{v}</span></p>;
  const shown = dim === "day" || all ? rows : rows.slice(0, 12);
  return createPortal(
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} data-guide="sales-metric-panel" className="w-full max-w-[620px] h-full bg-surface border-l border-line shadow-pop flex flex-col">
        <header className="px-5 sm:px-6 pt-5 pb-4 border-b border-line flex items-start gap-3">
          <div className="min-w-0 flex-1"><p className="text-[13px] text-muted">{title}</p><p className="text-[32px] font-semibold tnum leading-tight tracking-tight">{show(now)}</p>
            <p className="text-[12.5px] text-muted mt-0.5">{diff !== null && was !== null ? <><span className={diff >= 0 ? "text-ok" : "text-danger"}>{diff >= 0 ? "+" : "−"}{Math.abs(diff).toFixed(1)}%</span> {tr(`จาก ${show(was)} ในช่วงก่อนหน้า`, `from ${show(was)} last period`, `上期为 ${show(was)}`)} · </> : prev === null ? <>{tr("กำลังโหลดช่วงก่อนหน้า…", "Loading previous period…", "正在加载上期…")} · </> : null}{how[id]}</p></div>
          <button type="button" aria-label={tr("ปิด", "Close", "关闭")} onClick={onClose} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 text-muted"><X size={17} /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-7">
          {id === "net" ? <section>{line(tr("ยอดขาย", "Sales", "销售额"), baht(total.gross))}{line(tr("คืนเงินลูกค้า", "Refunds", "退款"), `−${baht(adjustments.filter((x) => x.kind === "return").reduce((s, x) => s + x.amount, 0))}`)}{line(tr("ใบลดหนี้", "Credit notes", "红字发票"), `−${baht(adjustments.filter((x) => x.kind === "credit_note").reduce((s, x) => s + x.amount, 0))}`)}{line(tr("ยอดสุทธิ", "Net sales", "净销售额"), baht(now), true)}</section> : null}
          {id === "members" ? <section className="grid grid-cols-2 gap-6">{mem.map((a, i) => <div key={i}><p className="text-[13px] font-medium">{i ? tr("ไม่ได้ผูกลูกค้า", "No customer", "未关联客户") : tr("ผูกลูกค้า", "With customer", "已关联客户")}</p><p className="text-[20px] font-semibold tnum">{formatInt(a.n)} <span className="text-[12px] font-normal text-muted">{tr("บิล", "bills", "单")}</span></p><p className="text-[12px] text-muted tnum">{baht(a.gross)} · {tr("เฉลี่ย", "avg", "平均")} {baht(a.n ? a.gross / a.n : 0)}</p></div>)}</section> : null}
          <section>
            <div role="tablist" className="flex gap-4 border-b border-line text-[13px] mb-2">{([["branch", tr("สาขา", "Branch", "门店")], ["person", tr("พนักงาน", "Staff", "员工")], ["channel", tr("ช่องทาง", "Channel", "渠道")], ["day", tr("วัน", "Day", "日期")]] as [Dim, string][]).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={dim === k} onClick={() => { setDim(k); setAll(false); }} className={`pb-2 -mb-px border-b-2 ${dim === k ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}>{l}</button>)}</div>
            {id === "net" && dim !== "branch" && dim !== "day" ? <p className="text-[12px] text-muted mb-1">{tr("เงินคืน/ลดหนี้ระบุได้แค่สาขาและวัน มุมนี้จึงเป็นยอดขายก่อนหัก", "Refunds are known only by branch and day, so this view shows sales before them", "退款仅按门店和日期记录，此视图为扣除前销售额")}</p> : null}
            <ul>{shown.map((r) => { const list = sold.filter((o) => keyOf(o, dim) === r.k); return <li key={r.k}><button type="button" disabled={!list.length} onClick={() => onDrill(`${title} · ${nameOf(r.k, dim)}`, list)} className="group w-full text-left rounded-lg px-2 -mx-2 py-2 enabled:hover:bg-surface2/70">
              <span className="flex items-baseline gap-3 text-[13px]"><span className="min-w-0 flex-1 truncate" title={nameOf(r.k, dim)} translate="no">{nameOf(r.k, dim)}</span><span className="text-[11.5px] text-muted tnum shrink-0">{side(r.a)}</span><b className="tnum font-semibold shrink-0 min-w-[72px] text-right">{show(r.v)}</b><ChevronRight size={13} className="self-center text-muted opacity-40 group-hover:opacity-100" /></span>
              <span className="block h-1 mt-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(Math.abs(r.v) / max) * 100}%`, background: "rgb(var(--viz-1))" }} /></span></button></li>; })}</ul>
            {rows.length > shown.length ? <button type="button" onClick={() => setAll(true)} className="mt-2 text-[12.5px] underline underline-offset-2">{tr(`ดูอีก ${rows.length - shown.length} รายการ`, `Show ${rows.length - shown.length} more`, `再显示 ${rows.length - shown.length} 项`)}</button> : null}
            {!rows.length ? <p className="text-[12.5px] text-muted py-4">{tr("ไม่มีข้อมูลในช่วงนี้", "No data in this period", "此期间无数据")}</p> : null}
          </section>
          {bills.length ? <section>
            <div className="flex items-baseline justify-between mb-1"><h3 className="text-[13px] font-semibold">{id === "bills" ? tr("บิลล่าสุด", "Latest bills", "最新单据") : id === "disc" ? tr("บิลที่ลดมากสุด", "Largest discounts", "折扣最多的单据") : id === "gp" ? tr("บิลที่กำไรมากสุด", "Most profitable bills", "利润最高的单据") : tr("บิลยอดสูงสุด", "Largest bills", "金额最大的单据")}</h3><button type="button" onClick={() => onDrill(title, id === "disc" ? sold.filter((o) => o.discount_total > 0) : id === "members" ? sold.filter((o) => o.customer_id) : sold)} className="text-[12.5px] underline underline-offset-2">{tr("เจาะต่อทุกบิล", "Explore all bills", "查看全部单据")}</button></div>
            <ul className="divide-y divide-line text-[12.5px]">{bills.map((o) => <li key={o.id} className="flex items-baseline gap-3 py-2"><span className="text-muted tnum shrink-0 w-14">{new Date(`${bkkDay(saleAt(o))}T12:00:00+07:00`).toLocaleDateString(tr("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short" })}</span>
              <a href={`/admin/sales?tab=bills&q=${encodeURIComponent(o.order_no)}&day=${bkkDay(saleAt(o))}`} className="font-mono text-[12px] truncate hover:underline">{o.order_no}</a><span className="min-w-0 flex-1 truncate text-muted" translate="no">{ctx.branchName(o.branch_id)}</span><b className="tnum font-semibold shrink-0">{baht(worth(o))}</b></li>)}</ul>
          </section> : null}
        </div>
      </div>
    </div>, document.body);
}
