"use client";
// =====================================================================
// แผงสินค้า (ขวา) — ศูนย์กลางที่เชื่อมทุกแท็บของหน้าสต๊อก
//   สิ่งที่ควรทำ + ปุ่มลงมือ · ตัวเลขหลัก · คาดว่าจะหมดเมื่อไร · ยอดย้อนหลัง · อายุของ · เทียบทุกสาขา
//   กดสาขา = ไปแท็บรายสาขาของสาขานั้น · ปุ่มล่าง = SN / สมุด / ตามรอย ของสินค้านี้ · ‹ › เลื่อนดูตัวถัดไปในรายการ
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, BookOpen, ChevronLeft, ChevronRight, Loader2, Route, ScanLine, Store, X as Close } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { formatInt, formatTHB } from "@/lib/money";
import { SkuImage } from "@/components/sku-image";
import { useDrawerWidth } from "@/components/admin/drawer-resize";
import { FlowCharts } from "@/components/admin/stock-charts";
import { StockAction } from "@/components/admin/stock-products";
import type { StockProducts } from "@/lib/server/stock-products";
import { refOf, SEG, segs, StatusBadge, StockBar, VIOLET, useBuckets, useStockText, type ProductRef, type Row } from "@/components/admin/stock-ui";

export function StockProductDrawer({ d, id, ids, days, onStep, onClose, onBranch, onSerials, onLedger, onTrace }: { d: StockProducts | null; id: string; ids: string[]; days: number; onStep: (id: string) => void; onClose: () => void; onBranch: (id: string) => void; onSerials: (p: ProductRef, branch?: string) => void; onLedger: (p: ProductRef, branch?: string) => void; onTrace: (p: ProductRef) => void }) {
  const { L, locale } = useI18n(), { employee } = useSession();
  const dw = useDrawerWidth("stock-product", 720, 460), X = useStockText(d, days, ""), B = useBuckets();
  const r: Row | undefined = useMemo(() => d?.rows.find((x) => x.product_id === id), [d, id]);
  const at = ids.indexOf(id), prev = at > 0 ? ids[at - 1] : null, next = at >= 0 && at < ids.length - 1 ? ids[at + 1] : null;
  const [flow, setFlow] = useState<{ id: string; rows: { day: string; in: number; out: number; closing: number }[] } | null>(null), [ferr, setFerr] = useState(false);
  useEffect(() => {
    let alive = true; setFerr(false);
    void fetch(`/api/admin/stock-report?kind=daily&days=60&product=${id}`, { cache: "no-store" }).then(async (x) => { const j = await x.json(); if (!x.ok) throw Error(j.error); if (alive) setFlow({ id, rows: ((j.daily ?? []) as { day: string; qty_in: number; qty_out: number; closing_qty: number }[]).map((y) => ({ day: y.day, in: Number(y.qty_in), out: -Number(y.qty_out), closing: Number(y.closing_qty) })) }); }).catch(() => alive && setFerr(true));
    return () => { alive = false; };
  }, [id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.defaultPrevented || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName ?? "") || document.querySelector("[data-guide=stock-trace-drawer]")) return; if (e.key === "Escape") onClose(); else if (e.key === "ArrowLeft" && prev) onStep(prev); else if (e.key === "ArrowRight" && next) onStep(next); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose, onStep, prev, next]);
  const nav = "h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 disabled:opacity-30";
  const tile = (label: string, value: React.ReactNode, sub?: string, tone = "") => <div className="rounded-xl border border-line bg-surface px-3 py-2.5"><p className="text-[11px] text-muted">{label}</p><p className={`text-[19px] font-bold tnum leading-tight ${tone}`}>{value}</p>{sub ? <p className="text-[10.5px] text-muted">{sub}</p> : null}</div>;
  const body = () => {
    if (!d) return <p className="py-20 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></p>;
    if (!r) return <p className="py-20 text-center text-[13px] text-muted">{L("สินค้านี้ยังไม่มีสต๊อกในสาขาที่คุณดูได้", "No stock for this product at branches you can see", "您可查看的门店无此商品库存")}</p>;
    const s = segs(r), max = Math.max(1, ...r.branches.map((b) => b.on_hand)), ref = refOf(r), age = (r.branches[0]?.age ?? []).map((_, i) => r.branches.reduce((a, b) => a + (b.age?.[i] ?? 0), 0)), ageT = age.reduce((a, b) => a + b, 0);
    const runOut = r.cover != null && r.available > 0 && r.cover < 730 ? new Date(Date.now() + r.cover * 86400_000).toISOString() : null;
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-surface p-3.5 flex flex-wrap items-center gap-3">
          <StatusBadge s={r.status} /><p className="text-[13px] font-medium min-w-0 flex-1">{X.advise(r)}</p><StockAction r={r} X={X} onLedger={(p) => onLedger(p)} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {tile(L("พร้อมขาย", "Available", "可售"), formatInt(r.available), L(`จากคงเหลือ ${formatInt(r.on_hand)}`, `of ${formatInt(r.on_hand)} on hand`, `在库 ${formatInt(r.on_hand)}`), r.available > 0 ? "text-ok" : "text-danger")}
          {tile(L(`ขาย ${days} วัน`, `Sold ${days}d`, `${days}天销量`), formatInt(r.sold), r.per_day > 0 ? L(`เฉลี่ย ${X.day(r.per_day)} ชิ้น/วัน`, `${X.day(r.per_day)} a day`, `日均 ${X.day(r.per_day)}`) : L(`ขายล่าสุด ${X.date(r.last_sale)}`, `Last sale ${X.date(r.last_sale)}`, `最近销售 ${X.date(r.last_sale)}`))}
          {tile(L("คาดว่าจะหมด", "Runs out", "预计售罄"), runOut ? X.date(runOut) : "—", r.cover == null ? L("ยังไม่มียอดขายให้คำนวณ", "No sales to project", "无销量可推算") : L(`พอขายอีก ${X.day(r.cover)} วัน`, `${X.day(r.cover)} days of cover`, `可售 ${X.day(r.cover)} 天`))}
          {d.cost && r.value != null ? tile(L("มูลค่าตามทุน", "Value at cost", "成本价值"), formatTHB(r.value, false)) : tile(L("ราคาขาย", "Price", "售价"), r.price > 0 ? formatTHB(r.price, false) : "—", r.price > 0 ? undefined : L("ยังไม่ตั้งราคา", "Not set", "未定价"))}
        </div>
        <section className="rounded-2xl border border-line bg-surface p-4">
          <StockBar r={r} className="h-2.5" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[12px]">{([["available", L("พร้อมขาย", "Available", "可售")], ["reserved", L("จองแล้ว", "Reserved", "预留")], ["quarantine", L("พักตรวจ", "Quarantine", "待检")], ["held", L("กันไว้", "Held", "锁定")]] as const).map(([k, t]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: SEG[k] }} /><span className="text-muted">{t}</span><b className="tnum">{formatInt(s[k])}</b></span>)}{r.transit ? <span className="text-muted">{L("ระหว่างทาง", "In transit", "在途")} <b className="text-ink tnum">{formatInt(r.transit)}</b></span> : null}</div>
        </section>

        <section data-guide="stock-product-branches" className="rounded-2xl border border-line bg-surface overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line flex items-center gap-2"><Store size={15} className="text-muted" /><p className="text-[13.5px] font-semibold">{L("แยกรายสาขา", "By branch", "按门店")}</p><span className="text-[11.5px] text-muted ml-auto">{L("กดสาขาเพื่อดูสต๊อกทั้งสาขา", "Click a branch to see all its stock", "点击门店查看全部库存")}</span></div>
          <ul className="divide-y divide-line/70">{r.branches.map((b) => (
            <li key={b.branch_id} className="px-4 py-2.5">
              <div className="flex items-center gap-3">
                <button onClick={() => onBranch(b.branch_id)} className="group min-w-0 flex-1 text-left">
                  <span className="flex items-baseline gap-1.5"><b className="text-[13px] group-hover:underline whitespace-nowrap">{X.bc(b.branch_id)}</b><span className="text-[11.5px] text-muted truncate">{X.bn(b.branch_id)}</span></span>
                  <span className="block h-1.5 rounded-full bg-surface2 mt-1.5 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.max(0, (b.on_hand / max) * 100)}%`, background: VIOLET }} /></span>
                </button>
                <span className="text-right w-20 shrink-0"><b className={`block text-[15px] tnum leading-none ${b.available > 0 ? "" : "text-danger"}`}>{formatInt(b.available)}</b><span className="text-[10.5px] text-muted">{L(`จาก ${formatInt(b.on_hand)}`, `of ${formatInt(b.on_hand)}`, `/ ${formatInt(b.on_hand)}`)}</span></span>
                <span className="text-right w-20 shrink-0 hidden sm:block"><span className="block text-[12.5px] tnum">{L(`ขาย ${formatInt(b.sold)}`, `sold ${formatInt(b.sold)}`, `销 ${formatInt(b.sold)}`)}</span><span className="text-[10.5px] text-muted">{b.cover == null ? L("ไม่มียอดขาย", "no sales", "无销量") : L(`พอ ${X.day(b.cover)} วัน`, `${X.day(b.cover)}d cover`, `可售${X.day(b.cover)}天`)}</span></span>
                <span className="flex shrink-0"><button onClick={() => onSerials(ref, b.branch_id)} title={L("SN ที่สาขานี้", "Serials here", "本店SN")} aria-label={L("SN ที่สาขานี้", "Serials here", "本店SN")} className={nav}><ScanLine size={14} /></button><button onClick={() => onLedger(ref, b.branch_id)} title={L("สมุดของสาขานี้", "Ledger here", "本店流水")} aria-label={L("สมุดของสาขานี้", "Ledger here", "本店流水")} className={nav}><BookOpen size={14} /></button></span>
              </div>
              {b.issues.length || b.need > 0 ? <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px]">
                {b.issues.length ? <span className="text-danger">{b.issues.map(X.issue).join(" · ")}{b.issues.includes("serial") ? ` (SN ${formatInt(b.serials ?? 0)} / ${formatInt(b.on_hand)})` : ""}</span> : null}
                {b.need > 0 ? <span className="text-warn">{X.why(b)} · {L(`ควรเติม ${formatInt(b.need)}`, `needs ${formatInt(b.need)}`, `需补 ${formatInt(b.need)}`)}</span> : null}
                {b.from && can(employee, "transfer.request") ? <Link href={X.moveUrl(r, b)} className="h-6 px-2 rounded-md bg-brand text-white inline-flex items-center gap-1"><ArrowRightLeft size={11} />{L(`โอนจาก ${X.bc(b.from)} ${formatInt(b.from_qty)}`, `${formatInt(b.from_qty)} from ${X.bc(b.from)}`, `从 ${X.bc(b.from)} 调 ${formatInt(b.from_qty)}`)}</Link> : null}
              </div> : null}
            </li>))}</ul>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-[13.5px] font-semibold mb-2">{L("ยอดย้อนหลัง 60 วัน", "Last 60 days", "近60天")}</p>
          {ferr ? <p className="py-6 text-center text-[12px] text-muted">{L("โหลดกราฟไม่สำเร็จ", "Chart failed to load", "图表加载失败")}</p> : flow?.id === id ? <FlowCharts rows={flow.rows} compact th={locale === "th"} /> : <p className="h-[220px] grid place-items-center text-muted"><Loader2 className="animate-spin" size={16} /></p>}
        </section>

        {ageT > 0 ? <section className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-[13.5px] font-semibold mb-2">{L("ของที่เหลืออยู่มานานแค่ไหน", "How old is what's left", "剩余库存的库龄")}</p>
          <div className="space-y-1.5">{age.map((v, i) => <div key={i} className="flex items-center gap-3 text-[12px]"><span className="w-24 text-muted">{B.age[i]}</span><span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(v / ageT) * 100}%`, background: VIOLET }} /></span><span className="w-14 text-right tnum">{formatInt(v)}</span></div>)}</div>
        </section> : null}
      </div>);
  };
  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div data-guide="stock-product-drawer" role="dialog" aria-modal="true" aria-label={r?.name ?? L("รายละเอียดสินค้า", "Product details", "商品详情")} className="relative h-full bg-bg shadow-2xl flex flex-col" style={dw.style}>
        {dw.handle}
        <header className="px-4 py-3 bg-surface border-b border-line flex items-center gap-3">
          {r ? <span className="h-12 w-12 rounded-xl overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={18} /></span> : null}
          <div className="min-w-0 mr-auto"><p className="text-[15px] font-semibold truncate" translate="no">{r?.name ?? L("รายละเอียดสินค้า", "Product details", "商品详情")}</p>{r ? <p className="text-[11.5px] text-muted truncate" translate="no">{[r.brand, r.sku, r.category].filter(Boolean).join(" · ")}</p> : null}</div>
          {ids.length > 1 && at >= 0 ? <span className="flex items-center text-[11.5px] text-muted tnum"><button className={nav} disabled={!prev} onClick={() => prev && onStep(prev)} aria-label={L("ก่อนหน้า", "Previous", "上一个")}><ChevronLeft size={16} /></button>{at + 1}/{ids.length}<button className={nav} disabled={!next} onClick={() => next && onStep(next)} aria-label={L("ถัดไป", "Next", "下一个")}><ChevronRight size={16} /></button></span> : null}
          {dw.maxButton}<button onClick={onClose} aria-label={L("ปิด", "Close", "关闭")} className={nav}><Close size={17} /></button>
        </header>
        <div className="flex-1 overflow-auto p-4">{body()}</div>
        {r ? <footer data-guide="stock-product-links" className="px-4 py-3 bg-surface border-t border-line grid grid-cols-3 gap-2 text-[12.5px]">
          {([[ScanLine, L("SN ทุกตัว", "All serials", "全部SN"), () => onSerials(refOf(r))], [BookOpen, L("สมุดเข้า-ออก", "Ledger", "流水"), () => onLedger(refOf(r))], [Route, L("ตามรอยล็อต", "Trace lots", "批次追溯"), () => onTrace(refOf(r))]] as const).map(([I, t, go]) => <button key={t} onClick={go} className="h-9 rounded-xl border border-line inline-flex items-center justify-center gap-1.5 hover:bg-surface2"><I size={14} />{t}</button>)}
        </footer> : null}
      </div>
    </div>
  );
}
