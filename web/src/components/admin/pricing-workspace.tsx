"use client";
// =====================================================================
// สินค้าและราคา → แท็บ "ตั้งราคา": ราคาหลัก · ราคาช่วงเวลา · ประวัติ (+ นำเข้า/ส่งออก/ตั้งราคารายกลุ่ม ที่หัวหน้า)
//   ราคาหลัก: สินค้าใน POS เทียบราคาอ้างอิง (Dataverse) + ราคาขายจริงเฉลี่ย 90 วัน + ต้นทุน/GP · กดราคาเพื่อแก้ (ต้องระบุเหตุผล — บันทึกประวัติ)
//   ยังไม่มีราคา → ปุ่ม "ใช้ราคาอ้างอิง" · เลือกหลายรายการ → ตั้งราคาช่วงเวลา / ใช้ราคาอ้างอิงเป็นราคาหลักพร้อมกัน (เหตุผลเดียว)
//   ตั้งราคาได้เฉพาะสินค้าที่อยู่ใน POS — สินค้าอื่นนำเข้าจากคลังกลางก่อน
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Tag, History, ShieldCheck, Pencil, Wand2, Loader2, X, Info, Lock, TrendingDown, CheckCircle2, Sheet, CalendarClock, Ban } from "lucide-react";
import { useOverview } from "@/components/admin/pricing-overview";
import { posCatalogStats } from "@/lib/client-cache";
import { useSession } from "@/lib/store/session";
import { hiddenCols } from "@/lib/field-access";
import { SkuImage } from "@/components/sku-image";
import { ImageLightbox } from "@/components/image-lightbox";
import { useI18n } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, type PriceType } from "@/lib/pricing/rules";
import { tr } from "@/lib/i18n/tr";

export type PP = { id: string; sku: string; name_th: string; name_en: string | null; brand_id: string | null; category_id: string | null; price: number; cost: number | null; is_active: boolean; image_url: string | null;
  current_price: number; rule_id: string | null; rule_name: string | null; price_type: string | null; rule_ends_at: string | null; branch_rules: number };
type Stat = { ref_price: number | null; avg_price_90d: number | null; units_90d: number | null; revenue_90d: number | null };
type Sub = "sheet" | "list" | "period" | "history";
const n = (x: number | null | undefined) => Number(x) || 0;

export function PricingWorkspace({ products, brands, perms, sub, onSub, sheetView, periodView, historyView, onListPrice, onRule, onHistory, onReview, onReload }: {
  products: PP[]; brands: { id: string; name: string }[]; perms: { list: boolean; period: boolean; review: boolean; cost: boolean };
  sub: Sub; onSub: (s: Sub) => void; sheetView: React.ReactNode; periodView: React.ReactNode; historyView: React.ReactNode;
  onListPrice: (p: PP, preset?: { price: number; reason: string }) => void; onRule: (ids: string[], locked?: boolean) => void; onHistory: (p: PP) => void; onReview: (id: string) => void; onReload: () => void;
}) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const [q, setQ] = useState(""), [brand, setBrand] = useState(""), [flt, setFlt] = useState<"all" | "on" | "off" | "active_noprice" | "noprice" | "below_cost" | "below" | "sched" | "special" | "recent">("all");
  const [page, setPage] = useState(0); const PAGE = 100;
  const [seenSheet, setSeenSheet] = useState(sub === "sheet");
  useEffect(() => { if (sub === "sheet") setSeenSheet(true); }, [sub]);
  const [tick, setTick] = useState(0);
  const { d: ov } = useOverview(tick);
  const { employee } = useSession();
  const noCols = useMemo(() => hiddenCols(employee?.field_access ?? null, "pricing"), [employee?.field_access]);
  const showRef = !noCols.has("ref"), showAvg = !noCols.has("a90"), showCost = perms.cost && !noCols.has("cost"), showSales = !noCols.has("sold");
  const schedBy = useMemo(() => { const m = new Map<string, { id: string; price: number; effective_at: string; reason: string; created_by: string | null }>(); for (const x of ov?.schedules ?? []) if (!m.has(x.product_id)) m.set(x.product_id, x); return m; }, [ov]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<Map<string, Stat>>(new Map());
  const [bulk, setBulk] = useState<null | { items: { p: PP; to: number }[] }>(null);
  const [box, setBox] = useState<PP | null>(null);
  const bn = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);

  // ราคาอ้างอิง/ขายจริงของสินค้าใน POS (จากแคตตาล็อก)
  useEffect(() => {
    let alive = true;
    void (async () => {
      const m = await posCatalogStats().catch(() => new Map()); // แคชร่วมทุกแท็บ
      if (alive) setStats(m as unknown as Map<string, Stat>);
    })();
    return () => { alive = false; };
  }, [products]);

  const st = (id: string) => stats.get(id);
  const below = (p: PP) => { const ref = n(st(p.id)?.ref_price); return ref > 0 && n(p.current_price) > 0 && n(p.current_price) < ref * 0.97; };
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return products.filter((p) => (!brand || p.brand_id === brand)
      && (flt === "all" || (flt === "noprice" ? n(p.price) <= 0 : flt === "active_noprice" ? p.is_active && n(p.price) <= 0 : flt === "below_cost" ? n(p.cost) > 0 && n(p.price) > 0 && n(p.price) / 1.07 < n(p.cost)
        : flt === "below" ? below(p) : flt === "special" ? !!p.rule_id : flt === "sched" ? schedBy.has(p.id) : flt === "recent" ? !!ov?.last_change[p.id] && Date.now() - Date.parse(ov.last_change[p.id].at) < 7 * 86400_000 : flt === "on" ? p.is_active : !p.is_active))
      && (!t || p.sku.toLowerCase().includes(t) || p.name_th.toLowerCase().includes(t) || (p.name_en ?? "").toLowerCase().includes(t)))
      .sort((a, b) => (n(a.price) > 0 ? 1 : 0) - (n(b.price) > 0 ? 1 : 0) || n(st(b.id)?.revenue_90d) - n(st(a.id)?.revenue_90d));
  }, [products, q, brand, flt, stats, schedBy, ov]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(0); }, [q, brand, flt]);
  const pageRows = rows.slice(page * PAGE, (page + 1) * PAGE), pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const counts = useMemo(() => ({ noprice: products.filter((p) => n(p.price) <= 0).length, below: products.filter(below).length, special: products.filter((p) => p.rule_id).length }), [products, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  const allSel = pageRows.length > 0 && pageRows.every((r) => sel.has(r.id));
  const selected = products.filter((p) => sel.has(p.id));
  const withRef = selected.filter((p) => n(st(p.id)?.ref_price) > 0 && n(st(p.id)?.ref_price) !== n(p.price));
  const chip = (v: typeof flt, label: string, count?: number) => (
    <button onClick={() => setFlt(v)} className={`h-8 px-3 rounded-[10px] text-[12px] whitespace-nowrap ${flt === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{label}{count != null ? <span className={`ml-1 tnum text-[10.5px] ${count && (v === "noprice" || v === "below") ? "text-warn" : "text-muted"}`}>{formatInt(count)}</span> : null}</button>
  );
  const subBtn = (v: Sub, icon: React.ReactNode, label: string) => (
    <button onClick={() => onSub(v)} className={`h-9 px-4 rounded-[10px] text-[12.5px] inline-flex items-center gap-1.5 ${sub === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{icon}{label}</button>
  );

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
        {subBtn("sheet", <Sheet size={14} />, L("ตาราง Excel", "Excel sheet", "Excel 表格"))}
        {subBtn("list", <Tag size={14} />, L("ราคาหลัก", "List prices", "标价"))}
        {subBtn("period", <TrendingDown size={14} />, L("ราคาช่วงเวลา / โปร", "Period prices / promos", "时段价/促销"))}
        {subBtn("history", <History size={14} />, L("ประวัติราคา", "Price history", "价格历史"))}
      </div>

      {/* ตาราง Excel ไม่ถูกทำลายเมื่อสลับแท็บย่อย — ค่าที่กรอก/ตำแหน่งเลื่อนยังอยู่ */}
      {seenSheet ? <div className={sub === "sheet" ? "" : "hidden"}>{sheetView}</div> : null}
      {sub === "sheet" ? null : sub === "period" ? periodView : sub === "history" ? historyView : (
        <>
          {ov ? (() => { const bad = (ov.connections.catalog_status === "error" ? 1 : 0) + (ov.health.active_noprice ? 1 : 0) + (ov.health.schedules_overdue ? 1 : 0); return (
            <Link href="/admin/system-status" className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[12px] ${bad ? "border-danger/30 bg-danger/[0.04]" : "border-line bg-surface hover:border-coral/50"}`}>
              <span className={`h-2 w-2 rounded-full ${bad ? "bg-danger" : "bg-ok"}`} /><span className="font-medium">{L("สถานะการเชื่อมต่อระบบราคา", "Pricing connection status", "定价连接状态")}</span>
              <span className="text-muted">{bad ? L(`มีปัญหา ${bad} จุด`, `${bad} problem(s)`, `${bad} 个问题`) : L("ทำงานปกติ", "All good", "正常")}</span><span className="ml-auto text-[#4B3FB8]">{L("ดูแผนผังที่ เชื่อมระบบ › สถานะการเชื่อมต่อ →", "See map in Integrations › Connection status →", "查看 →")}</span>
            </Link>); })() : null}

          {/* ตัวชี้วัด — กดเพื่อกรองตาราง */}
          {(() => {
            const h = ov?.health; const T = (k: typeof flt, label: string, v: number | null | undefined, tone: string, hint: string) => v == null ? null : (
              <button key={k} onClick={() => setFlt(flt === k ? "all" : k)} title={hint} className={`text-left rounded-2xl border px-3 py-2 transition ${flt === k ? "border-coral ring-2 ring-coral/25 bg-coral/[0.06]" : "border-line bg-surface hover:border-coral/50"}`}>
                <p className="text-[11px] text-muted truncate">{label}</p><p className={`text-[18px] font-bold tnum leading-tight ${tone}`}>{formatInt(v)}</p></button>);
            return <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
              {T("all", L("สินค้าใน POS", "Products in POS", "POS 商品"), h?.total ?? products.length, "", L("ทุกสินค้าที่อยู่ในระบบขาย", "All products in POS", "全部"))}
              {T("on", L("เปิดขาย", "On sale", "在售"), h?.active, "text-ok", L("หน้าร้านขายได้", "Sellable at POS", "可销售"))}
              {T("active_noprice", L("เปิดขายแต่ไม่มีราคา", "On sale, no price", "在售无价"), h?.active_noprice, h?.active_noprice ? "text-danger" : "", L("วิกฤต: หน้าร้านเห็นสินค้าแต่ราคา 0", "Critical: sellable with price 0", "严重"))}
              {T("noprice", L("ยังไม่มีราคาหลัก", "No list price", "无标价"), h?.noprice, h?.noprice ? "text-warn" : "", L("ราคา 0 — กฎโปรก็คิดไม่ได้", "Price 0 — promos can't apply", "标价为 0"))}
              {showCost ? T("below_cost", L("ราคาต่ำกว่าทุน", "Below cost", "低于成本"), h?.below_cost, h?.below_cost ? "text-danger" : "", L("ราคาหลักไม่รวม VAT ต่ำกว่าต้นทุน", "List price ex VAT below cost", "低于成本")) : null}
              {T("sched", L("ราคาล่วงหน้ารอเปลี่ยน", "Scheduled changes", "预设待生效"), h?.schedules, "text-[#4B3FB8]", L("ราคาปกติที่ตั้งไว้ล่วงหน้า", "List prices scheduled ahead", "预设标价"))}
              {T("special", L("กำลังใช้ราคาโปร", "On promo now", "促销中"), h?.promo_now, "text-danger", L("ตัวคิดราคาเลือกกฎโปรอยู่", "Engine picks a promo rule", "正在使用促销"))}
              {T("recent", L("แก้ราคาใน 7 วัน", "Changed in 7 days", "7 天内改价"), ov ? products.filter((p) => ov.last_change[p.id] && Date.now() - Date.parse(ov.last_change[p.id].at) < 7 * 86400_000).length : null, "", L("ราคาหลักเปลี่ยนล่าสุดภายใน 7 วัน", "List price changed recently", "近期改价"))}
            </div>;
          })()}

          {/* ราคาล่วงหน้าที่รอ */}
          {ov?.schedules.length ? (
            <div className="card px-4 py-3">
              <p className="text-[12.5px] font-semibold flex items-center gap-1.5 mb-2"><CalendarClock size={14} className="text-[#4B3FB8]" />{L(`ราคาปกติที่ตั้งล่วงหน้า (${ov.schedules.length})`, `Scheduled list prices (${ov.schedules.length})`, `预设标价（${ov.schedules.length}）`)}<span className="font-normal text-muted text-[11.5px]">— {L("ถึงเวลาหน้าร้านใช้ราคาใหม่ทันที", "POS switches at that time", "到时门店即用新价")}</span></p>
              <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3">{ov.schedules.slice(0, 12).map((x) => { const p = products.find((y) => y.id === x.product_id); const late = Date.parse(x.effective_at) < Date.now(); return (
                <div key={x.id} className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-1.5 text-[12px]">
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium" translate="no">{p?.name_th ?? x.product_id}</span><span className="block text-[11px] text-muted truncate" title={x.reason}>{formatTHB(n(p?.price), false)} → <b className="text-ink">{formatTHB(Number(x.price), false)}</b> · {new Date(x.effective_at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{late ? <span className="text-warn"> · {L("เลยเวลา", "overdue", "逾期")}</span> : null}{x.created_by && ov.names[x.created_by] ? ` · ${ov.names[x.created_by]}` : ""}</span></span>
                  {perms.list ? <button title={L("ยกเลิกราคาล่วงหน้า", "Cancel scheduled price", "取消预设")} onClick={() => { if (!confirm(L("ยกเลิกราคาล่วงหน้านี้?", "Cancel this scheduled price?", "取消此预设价格？"))) return; void fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel_list_schedule", id: x.id }) }).then(async (r) => { const j = await r.json(); if (!r.ok) toast.push({ tone: "danger", title: j.error }); else { toast.push({ tone: "ok", title: L("ยกเลิกแล้ว", "Cancelled", "已取消") }); setTick((t) => t + 1); onReload(); } }); }} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:text-danger"><Ban size={12} /></button> : null}
                </div>); })}</div>
            </div>
          ) : null}

          {/* ค้นหา/กรอง */}
          <div className="card p-2.5 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU", "Search name / SKU", "搜索名称/SKU")} className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-surface text-[12.5px] outline-none focus:border-coral/50" /></div>
            <select value={brand} onChange={(e) => setBrand(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]"><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
            <div className="inline-flex flex-wrap rounded-lg border border-line bg-surface2/70 p-0.5">{chip("all", L("ทั้งหมด", "All", "全部"), products.length)}{chip("noprice", L("ยังไม่มีราคา", "No price", "无价格"), counts.noprice)}{showRef ? chip("below", L("ต่ำกว่าอ้างอิง", "Below reference", "低于参考价"), counts.below) : null}{chip("special", L("มีโปร", "Promo", "促销"), counts.special)}{chip("off", L("ปิดขาย", "Off", "未上架"))}</div>
            {!perms.list && !perms.period ? <span className="text-[11.5px] text-warn inline-flex items-center gap-1"><Lock size={12} />{L("เปิด “โหมดแก้ไข” เพื่อแก้ราคา", "Turn on “Edit mode” to edit", "开启编辑模式")}</span> : null}
            <span className="ml-auto text-[11.5px] text-muted">{L(`${formatInt(rows.length)} รายการ`, `${formatInt(rows.length)} items`, `${formatInt(rows.length)} 项`)}</span>
          </div>

          {/* ตาราง */}
          <div className="card overflow-hidden">
            <div className="overflow-auto max-h-[64vh]">
              <table className="w-full text-[12.5px] border-separate border-spacing-0">
                <thead className="sticky top-0 z-10 text-[11px]"><tr>
                  <th className="bg-brand text-white border-b border-white/10 pl-3 pr-1 py-2 w-8"><input type="checkbox" checked={allSel} onChange={() => { const x = new Set(sel); for (const r of pageRows) { if (allSel) x.delete(r.id); else x.add(r.id); } setSel(x); }} className="accent-[rgb(var(--c-coral))]" /></th>
                  <th className="bg-brand text-white font-semibold text-left px-2 py-2 border-b border-white/10" colSpan={2}>{L("สินค้า", "Product", "商品")}</th>
                  <th className="bg-brand text-white font-semibold text-center px-2 py-2 border-b border-white/10">{L("สถานะ", "Status", "状态")}</th>
                  <th className="bg-aqua text-brand font-semibold text-right px-2 py-2 border-b border-black/5">{L("ราคาหลัก", "List price", "标价")}</th>
                  <th className="bg-aqua text-brand font-semibold text-right px-2 py-2 border-b border-black/5">{L("ขายตอนนี้", "Selling now", "当前售价")}</th>
                  <th className="bg-lavender text-[#4B3FB8] font-semibold text-right px-2 py-2 border-b border-black/5">{L("ราคาล่วงหน้า", "Scheduled", "预设")}</th>
                  {showRef ? <th className="bg-mint text-[#1F5E46] font-semibold text-right px-2 py-2 border-b border-black/5">{L("อ้างอิง", "Reference", "参考价")}</th> : null}
                  {showAvg ? <th className="bg-mint text-[#1F5E46] font-semibold text-right px-2 py-2 border-b border-black/5">{L("ขายจริง 90 วัน", "Sold 90d", "90天实售")}</th> : null}
                  {showCost ? <th className="bg-peach text-[#7A3B22] font-semibold text-right px-2 py-2 border-b border-black/5">{L("ทุน / GP", "Cost / GP", "成本 / 毛利")}</th> : null}
                  <th className="bg-surface2 text-muted font-semibold text-left px-2 py-2 border-b border-line">{L("แก้ล่าสุด", "Last change", "最近修改")}</th>
                  <th className="bg-surface2 border-b border-line px-2 py-2" />
                </tr></thead>
                <tbody>{pageRows.map((p) => {
                  const s = st(p.id), ref = n(s?.ref_price), avg = n(s?.avg_price_90d), price = n(p.price), cur = n(p.current_price), special = !!p.rule_id && cur !== price;
                  const gp = showCost && p.cost != null && n(p.cost) > 0 && cur > 0 ? ((cur / 1.07 - n(p.cost)) / (cur / 1.07)) * 100 : null;
                  const sc = schedBy.get(p.id), lc = ov?.last_change[p.id];
                  const crit = p.is_active && price <= 0;
                  return (
                    <tr key={p.id} className={`group hover:bg-coral/[0.05] ${sel.has(p.id) ? "bg-coral/[0.07]" : crit ? "bg-danger/[0.03]" : ""}`}>
                      <td className="border-b border-line/60 pl-3 pr-1 py-1.5"><input type="checkbox" checked={sel.has(p.id)} onChange={() => { const x = new Set(sel); if (x.has(p.id)) x.delete(p.id); else x.add(p.id); setSel(x); }} className="accent-[rgb(var(--c-coral))]" /></td>
                      <td className="border-b border-line/60 px-1 py-1.5 w-[44px]"><button onClick={() => setBox(p)} className="w-9 h-9 rounded-lg overflow-hidden border border-line block hover:ring-2 hover:ring-coral/40"><SkuImage sku={p.sku} src={p.image_url} iconSize={13} className="w-full h-full" /></button></td>
                      <td className="border-b border-line/60 px-2 py-1.5 max-w-[300px]"><p className="font-medium leading-snug truncate" translate="no" title={p.name_th}>{p.name_th}</p><p className="text-[10.5px] text-muted truncate" translate="no"><span className="font-mono">{p.sku}</span>{p.brand_id ? ` · ${bn.get(p.brand_id) ?? ""}` : ""}{showSales && n(s?.units_90d) ? ` · ${L(`ขาย 90ว ${formatInt(n(s?.units_90d))}`, `${formatInt(n(s?.units_90d))} sold/90d`, `90天 ${formatInt(n(s?.units_90d))}`)}` : ""}</p></td>
                      <td className="border-b border-line/60 px-2 py-1.5 text-center whitespace-nowrap">{p.is_active ? <span className="text-[10.5px] px-1.5 py-px rounded-full bg-ok/12 text-ok">{L("เปิดขาย", "On sale", "在售")}</span> : <span className="text-[10.5px] px-1.5 py-px rounded-full bg-surface2 text-muted">{L("ปิดขาย", "Off", "未上架")}</span>}{crit ? <span className="block text-[10px] text-danger mt-0.5">{L("ไม่มีราคา!", "no price!", "无价格！")}</span> : null}</td>
                      <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap bg-aqua/[0.08]">{price > 0
                        ? <button disabled={!perms.list} onClick={() => onListPrice(p)} className={`tnum font-semibold inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${perms.list ? "hover:bg-coral/10 hover:text-[#4B3FB8]" : ""}`}>{formatTHB(price, false)}{perms.list ? <Pencil size={10} className="opacity-0 group-hover:opacity-60" /> : null}</button>
                        : <span className="inline-flex flex-col items-end gap-0.5"><span className="text-[10.5px] px-1.5 py-px rounded-full bg-warn/12 text-warn">{L("ยังไม่มีราคา", "No price", "无价格")}</span>{perms.list ? (ref && showRef ? <button onClick={() => onListPrice(p, { price: ref, reason: L("ตั้งตามราคาอ้างอิง Dataverse", "Set from Dataverse reference price", "按 Dataverse 参考价设置") })} className="text-[10.5px] text-[#4B3FB8] hover:underline inline-flex items-center gap-0.5"><Wand2 size={10} />{L(`ใช้ ${formatTHB(ref, false)}`, `Use ${formatTHB(ref, false)}`, `用 ${formatTHB(ref, false)}`)}</button> : <button onClick={() => onListPrice(p)} className="text-[10.5px] text-[#4B3FB8] hover:underline">{L("ตั้งราคา", "Set", "定价")}</button>) : null}</span>}</td>
                      <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap bg-aqua/[0.08]">{special ? <span title={p.rule_name ?? ""}><span className="font-semibold text-danger tnum">{formatTHB(cur, false)}</span><span className={`block text-[10px] px-1 rounded ${PRICE_TYPE()[(p.price_type ?? "other") as PriceType]?.cls ?? ""} truncate max-w-[130px] ml-auto`}>{p.rule_name}</span>{p.rule_ends_at ? <span className="block text-[10px] text-muted">{L("ถึง", "until", "至")} {new Date(p.rule_ends_at).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" })}</span> : null}</span> : <span className="text-muted text-[11px]">{price > 0 ? L("= ราคาหลัก", "= list", "= 标价") : "—"}</span>}{p.branch_rules ? <span className="block text-[10px] text-muted">+{L(`เฉพาะสาขา ${p.branch_rules} กฎ`, `${p.branch_rules} branch rules`, `${p.branch_rules} 门店规则`)}</span> : null}</td>
                      <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap bg-lavender/[0.15]">{sc ? <span title={sc.reason}><b className="tnum text-[#4B3FB8]">{formatTHB(Number(sc.price), false)}</b><span className="block text-[10px] text-muted">{new Date(sc.effective_at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></span> : <span className="text-muted">—</span>}</td>
                      {showRef ? <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap tnum bg-mint/[0.12]">{ref ? <>{formatTHB(ref, false)}{cur ? <span className={`block text-[10px] ${below(p) ? "text-warn" : "text-muted"}`}>{cur >= ref ? "+" : ""}{(((cur - ref) / ref) * 100).toFixed(0)}%</span> : null}</> : <span className="text-muted">—</span>}</td> : null}
                      {showAvg ? <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap tnum bg-mint/[0.12]">{avg ? formatTHB(avg, false) : <span className="text-muted">—</span>}</td> : null}
                      {showCost ? <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap tnum bg-peach/[0.12]">{n(p.cost) > 0 ? formatTHB(n(p.cost), false) : <span className="text-muted">—</span>}{gp != null ? <span className={`block text-[10px] ${gp < 5 ? "text-danger" : "text-muted"}`}>GP {gp.toFixed(1)}%</span> : null}</td> : null}
                      <td className="border-b border-line/60 px-2 py-1.5 text-[11px] text-muted whitespace-nowrap max-w-[170px]" title={lc?.reason ?? ""}>{lc ? <><span className="block">{new Date(lc.at).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" })}{lc.actor && ov?.names[lc.actor] ? ` · ${ov.names[lc.actor]}` : ""}</span><span className="block truncate">{lc.before != null && lc.after != null ? `${formatTHB(lc.before, false)} → ${formatTHB(lc.after, false)}` : ""}{lc.kind === "list_schedule" ? ` (${L("ล่วงหน้า", "scheduled", "预设")})` : ""}</span></> : "—"}</td>
                      <td className="border-b border-line/60 px-2 py-1.5 text-right whitespace-nowrap">
                        <button onClick={() => onHistory(p)} title={L("ประวัติราคา", "Price history", "价格历史")} className="h-7 w-7 inline-grid place-items-center rounded-lg border border-line text-muted hover:text-ink"><History size={13} /></button>
                        {perms.period ? <button onClick={() => onRule([p.id], true)} className="ml-1 h-7 px-2 rounded-lg border border-line text-[11px] inline-flex items-center gap-1 hover:border-coral/50"><TrendingDown size={12} />{L("โปร", "Promo", "促销")}</button> : null}
                        {perms.review ? <button onClick={() => onReview(p.id)} className="ml-1 h-7 px-2 rounded-lg border border-line text-[11px] inline-flex items-center gap-1 hover:border-coral/50"><ShieldCheck size={12} />{L("ตรวจ", "Review", "审核")}</button> : null}
                      </td>
                    </tr>);
                })}</tbody>
              </table>
              {!rows.length ? <p className="text-center text-sm text-muted py-12">{L("ไม่พบสินค้าตามตัวกรอง", "No products match", "没有符合的商品")}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white/90 text-[12px]">
              <span className="tnum">{rows.length ? L(`แถว ${formatInt(page * PAGE + 1)}–${formatInt(Math.min(rows.length, (page + 1) * PAGE))} จาก ${formatInt(rows.length)}`, `Rows ${formatInt(page * PAGE + 1)}–${formatInt(Math.min(rows.length, (page + 1) * PAGE))} of ${formatInt(rows.length)}`, `${formatInt(page * PAGE + 1)}–${formatInt(Math.min(rows.length, (page + 1) * PAGE))} / ${formatInt(rows.length)}`) : ""} · {L("เรียง: ยังไม่มีราคาก่อน แล้วตามยอดขาย 90 วัน", "Sorted: no price first, then 90-day sales", "排序：无价格优先")}</span>
              <span className="ml-auto inline-flex items-center gap-1"><button disabled={!page} onClick={() => setPage(page - 1)} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">‹</button><span className="tnum">{page + 1} / {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="h-7 px-2 rounded-md hover:bg-white/15 disabled:opacity-40">›</button></span>
            </div>
          </div>

          {sel.size ? (
            <div className="sticky bottom-3 z-20 mx-auto max-w-3xl rounded-2xl border border-line bg-surface shadow-pop px-4 py-2.5 flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold mr-auto">{L(`เลือก ${sel.size} รายการ`, `${sel.size} selected`, `已选 ${sel.size} 项`)}</span>
              {perms.period ? <button onClick={() => onRule([...sel], false)} className="h-9 px-3 rounded-xl bg-ink text-surface text-[12.5px] inline-flex items-center gap-1.5"><Tag size={14} />{L("ตั้งราคาช่วงเวลา", "Set period price", "设置时段价")}</button> : null}
              {perms.list && showRef ? <button disabled={!withRef.length} onClick={() => setBulk({ items: withRef.map((p) => ({ p, to: n(st(p.id)?.ref_price) })) })} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><Wand2 size={14} />{L(`ใช้ราคาอ้างอิงเป็นราคาหลัก (${withRef.length})`, `Use reference as list price (${withRef.length})`, `用参考价（${withRef.length}）`)}</button> : null}
              <button onClick={() => setSel(new Set())} className="h-9 w-9 grid place-items-center rounded-xl text-muted hover:text-ink"><X size={16} /></button>
            </div>
          ) : null}
        </>
      )}

      {bulk ? <BulkRefModal items={bulk.items} onClose={() => setBulk(null)} onDone={(ok, fail) => { setBulk(null); setSel(new Set()); onReload(); toast.push({ tone: fail ? "warn" : "ok", title: L(`ตั้งราคาหลักแล้ว ${ok} รายการ${fail ? ` · ไม่สำเร็จ ${fail}` : ""}`, `List price set for ${ok}${fail ? ` · ${fail} failed` : ""}`, `已设置 ${ok} 项${fail ? ` · 失败 ${fail}` : ""}`) }); }} />
        : null}
      {box ? <SkuLightbox p={box} onClose={() => setBox(null)} /> : null}
    </div>
  );
}

function BulkRefModal({ items, onClose, onDone }: { items: { p: PP; to: number }[]; onClose: () => void; onDone: (ok: number, fail: number) => void }) {
  const { L } = useI18n();
  const [reason, setReason] = useState(L("ตั้งตามราคาอ้างอิง Dataverse", "Set from Dataverse reference price", "按 Dataverse 参考价设置"));
  const [busy, setBusy] = useState(false), [done, setDone] = useState(0), [errs, setErrs] = useState<string[]>([]);
  const run = async () => {
    setBusy(true); let ok = 0; const e: string[] = [];
    for (const { p, to } of items) {
      try {
        const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_list_price", product_id: p.id, price: Math.round(to), reason }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error ?? r.status); ok++;
      } catch (x) { e.push(`${p.sku}: ${x instanceof Error ? x.message : String(x)}`); }
      setDone((d) => d + 1);
    }
    setErrs(e); setBusy(false); if (!e.length) onDone(ok, 0); else if (ok) onDone(ok, e.length);
  };
  return (
    <div className="fixed inset-0 z-[90] bg-black/40 grid place-items-center p-4" onClick={busy ? undefined : onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-surface border border-line shadow-pop p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <p className="font-semibold flex items-center gap-2"><Wand2 size={16} className="text-brand" />{L(`ตั้งราคาหลัก = ราคาอ้างอิง (${items.length} รายการ)`, `Set list price = reference (${items.length})`, `标价 = 参考价（${items.length}）`)}</p>
        <div className="max-h-[40vh] overflow-auto rounded-xl border border-line divide-y divide-line/60 text-[12.5px]">
          {items.map(({ p, to }) => (
            <div key={p.id} className="flex items-center gap-2 px-3 py-1.5">
              <span className="flex-1 truncate" translate="no">{p.name_th}</span>
              <span className="tnum text-muted line-through">{n(p.price) ? formatTHB(n(p.price), false) : "—"}</span>
              <span className="tnum font-semibold">→ {formatTHB(Math.round(to), false)}</span>
            </div>
          ))}
        </div>
        <label className="block text-[12px]"><span className="text-muted">{L("เหตุผล (บันทึกในประวัติราคาทุกรายการ)", "Reason (logged for every item)", "原因（记录到每项价格历史）")}</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full h-9 rounded-xl border border-line bg-surface px-3 text-[13px] outline-none focus:border-brand/50" /></label>
        <p className="text-[11px] text-muted">{L("ราคาอ้างอิงเป็นค่าประมาณของ Dataverse จากข้อมูลขายย้อนหลัง — ตรวจก่อนยืนยัน · มีผลกับหน้าร้านทุกสาขาทันที", "Reference prices are Dataverse estimates from past sales — check before confirming · applies to all branches immediately", "参考价为 Dataverse 的估算 — 确认前请核对 · 立即对所有门店生效")}</p>
        {errs.length ? <div className="text-[11.5px] text-danger max-h-24 overflow-auto">{errs.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
        <div className="flex items-center justify-end gap-2">
          {busy ? <span className="text-[12px] text-muted mr-auto tnum">{done}/{items.length}</span> : null}
          <button disabled={busy} onClick={onClose} className="h-9 px-4 rounded-xl border border-line text-[13px]">{L("ยกเลิก", "Cancel", "取消")}</button>
          <button disabled={busy || !reason.trim()} onClick={() => void run()} className="h-9 px-4 rounded-xl bg-ink text-surface text-[13px] inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}{L("ยืนยันตั้งราคา", "Confirm", "确认")}</button>
        </div>
      </div>
    </div>
  );
}

function SkuLightbox({ p, onClose }: { p: PP; onClose: () => void }) {
  const [imgs, setImgs] = useState<{ url: string; caption?: string }[] | null>(null);
  useEffect(() => {
    void fetch("/api/img/sku", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ skus: [p.sku] }) })
      .then((r) => (r.ok ? r.json() : {})).then((j: Record<string, { url: string; source: string }[]>) => setImgs([...(p.image_url ? [{ url: p.image_url, caption: "POS" }] : []), ...(j[p.sku.trim().toUpperCase()] ?? []).map((x) => ({ url: x.url, caption: x.source }))]))
      .catch(() => setImgs([]));
  }, [p]);
  if (!imgs) return null;
  if (!imgs.length) return <div className="fixed inset-0 z-[120] bg-black/70 grid place-items-center text-white text-sm" onClick={onClose}><span className="rounded-xl bg-black/40 px-4 py-3">{tr("สินค้านี้ยังไม่มีรูปในทุกแหล่ง", "No images for this product in any source", "此商品在所有来源均无图片")}</span></div>;
  return <ImageLightbox images={imgs} title={p.name_th} onClose={onClose} />;
}
