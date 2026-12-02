"use client";
// =====================================================================
// สินค้าและราคา → แท็บ "ตั้งราคา": ราคาหลัก · ราคาช่วงเวลา · ประวัติ (+ นำเข้า/ส่งออก/ตั้งราคารายกลุ่ม ที่หัวหน้า)
//   ราคาหลัก: สินค้าใน POS เทียบราคาอ้างอิง (Dataverse) + ราคาขายจริงเฉลี่ย 90 วัน + ต้นทุน/GP · กดราคาเพื่อแก้ (ต้องระบุเหตุผล — บันทึกประวัติ)
//   ยังไม่มีราคา → ปุ่ม "ใช้ราคาอ้างอิง" · เลือกหลายรายการ → ตั้งราคาช่วงเวลา / ใช้ราคาอ้างอิงเป็นราคาหลักพร้อมกัน (เหตุผลเดียว)
//   ตั้งราคาได้เฉพาะสินค้าที่อยู่ใน POS — สินค้าอื่นนำเข้าจากคลังกลางก่อน
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Tag, History, ShieldCheck, Pencil, Wand2, Loader2, X, Info, Lock, TrendingDown, CheckCircle2, Sheet } from "lucide-react";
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
  const [q, setQ] = useState(""), [brand, setBrand] = useState(""), [flt, setFlt] = useState<"all" | "noprice" | "below" | "special" | "on" | "off">("all");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState<Map<string, Stat>>(new Map());
  const [bulk, setBulk] = useState<null | { items: { p: PP; to: number }[] }>(null);
  const [box, setBox] = useState<PP | null>(null);
  const bn = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);

  // ราคาอ้างอิง/ขายจริงของสินค้าใน POS (จากแคตตาล็อก)
  useEffect(() => {
    let alive = true;
    void (async () => {
      const m = new Map<string, Stat>();
      for (let off = 0; off < 2000; off += 200) {
        const r = await fetch(`/api/admin/catalog?pos=in&cond=&limit=200&offset=${off}`, { cache: "no-store" }); if (!r.ok) break;
        const j = await r.json() as { rows: (Stat & { pos_id: string | null })[] };
        for (const x of j.rows) if (x.pos_id) m.set(x.pos_id, x);
        if (j.rows.length < 200) break;
      }
      if (alive) setStats(m);
    })();
    return () => { alive = false; };
  }, [products]);

  const st = (id: string) => stats.get(id);
  const below = (p: PP) => { const ref = n(st(p.id)?.ref_price); return ref > 0 && n(p.current_price) > 0 && n(p.current_price) < ref * 0.97; };
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return products.filter((p) => (!brand || p.brand_id === brand)
      && (flt === "all" || (flt === "noprice" ? n(p.price) <= 0 : flt === "below" ? below(p) : flt === "special" ? !!p.rule_id : flt === "on" ? p.is_active : !p.is_active))
      && (!t || p.sku.toLowerCase().includes(t) || p.name_th.toLowerCase().includes(t) || (p.name_en ?? "").toLowerCase().includes(t)))
      .sort((a, b) => (n(a.price) > 0 ? 1 : 0) - (n(b.price) > 0 ? 1 : 0) || n(st(b.id)?.revenue_90d) - n(st(a.id)?.revenue_90d));
  }, [products, q, brand, flt, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => ({ noprice: products.filter((p) => n(p.price) <= 0).length, below: products.filter(below).length, special: products.filter((p) => p.rule_id).length }), [products, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  const allSel = rows.length > 0 && rows.every((r) => sel.has(r.id));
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

      {sub === "sheet" ? sheetView : sub === "period" ? periodView : sub === "history" ? historyView : (
        <>
          <div className="rounded-2xl border border-line bg-surface2/50 px-4 py-2.5 text-[12px] text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
            <Info size={14} className="shrink-0" />
            <span className="flex-1 min-w-[240px]">{L("ตั้งราคาได้เฉพาะสินค้าที่อยู่ใน POS แล้ว · ราคาหลัก = ฐานที่หน้าร้านใช้ · ราคาช่วงเวลาทับราคาหลักตามวัน/สาขา · ทุกการแก้ต้องระบุเหตุผลและเก็บประวัติ",
              "Only products already in POS can be priced · list price = POS base · period prices override by date/branch · every change needs a reason and is logged",
              "仅已在 POS 的商品可定价 · 标价 = 收银基础价 · 时段价按日期/门店覆盖 · 每次修改需填写原因并记录")}</span>
            <Link href="/admin/products?tab=products" className="text-brand whitespace-nowrap">{L("สินค้าที่ยังไม่อยู่ใน POS →", "Products not in POS →", "未导入 POS 的商品 →")}</Link>
            {!perms.list && !perms.period ? <span className="inline-flex items-center gap-1 text-warn"><Lock size={12} />{L("เปิด “โหมดแก้ไข” มุมขวาบนเพื่อแก้ราคา", "Turn on “Edit mode” (top right) to change prices", "开启右上角“编辑模式”以改价")}</span> : null}
          </div>

          <div className="card p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU", "Search name / SKU", "搜索名称/SKU")} className="w-full h-9 pl-9 pr-3 rounded-xl border border-line bg-surface text-[13px] outline-none focus:border-brand/50" /></div>
            <select value={brand} onChange={(e) => setBrand(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2.5 text-[12.5px]">
              <option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">
              {chip("all", L("ทั้งหมด", "All", "全部"), products.length)}{chip("noprice", L("ยังไม่มีราคา", "No price", "无价格"), counts.noprice)}
              {chip("below", L("ต่ำกว่าราคาอ้างอิง", "Below reference", "低于参考价"), counts.below)}{chip("special", L("มีราคาช่วงเวลา", "Period price", "时段价"), counts.special)}
              {chip("on", L("เปิดขาย", "On sale", "在售"))}{chip("off", L("ปิดขาย", "Off", "未上架"))}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-auto max-h-[68vh]">
              <table className="w-full text-[12.5px] border-separate border-spacing-0">
                <thead className="sticky top-0 z-10 bg-surface2 text-[11px] text-muted"><tr>
                  <th className="border-b border-line pl-4 pr-1 py-2 w-8"><input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(rows.map((r) => r.id)))} className="accent-[rgb(var(--c-brand))]" /></th>
                  <th className="border-b border-line text-left font-medium px-2 py-2 w-[60px]">{L("รูป", "Image", "图片")}</th>
                  <th className="border-b border-line text-left font-medium px-2 py-2">{L("สินค้า", "Product", "商品")}</th>
                  <th className="border-b border-line text-right font-medium px-2 py-2">{L("ราคาหลัก", "List price", "标价")}</th>
                  <th className="border-b border-line text-right font-medium px-2 py-2">{L("ราคาขายตอนนี้", "Selling now", "当前售价")}</th>
                  <th className="border-b border-line text-right font-medium px-2 py-2" title={L("ค่าประมาณของ Dataverse จากข้อมูลขายย้อนหลัง", "Dataverse estimate from historical sales", "Dataverse 根据历史销售估算")}>{L("ราคาอ้างอิง", "Reference", "参考价")}</th>
                  <th className="border-b border-line text-right font-medium px-2 py-2">{L("ขายจริงเฉลี่ย 90 วัน", "Avg sold 90d", "90 天实售均价")}</th>
                  {perms.cost ? <th className="border-b border-line text-right font-medium px-2 py-2">{L("ต้นทุน / GP", "Cost / GP", "成本 / 毛利")}</th> : null}
                  <th className="border-b border-line text-center font-medium px-2 py-2">{L("สถานะ", "Status", "状态")}</th>
                  <th className="border-b border-line px-3 py-2" />
                </tr></thead>
                <tbody>
                  {rows.map((p) => {
                    const s = st(p.id), ref = n(s?.ref_price), avg = n(s?.avg_price_90d), price = n(p.price), cur = n(p.current_price);
                    const special = !!p.rule_id && cur !== price;
                    const gp = perms.cost && p.cost != null && cur > 0 ? ((cur / 1.07 - p.cost) / (cur / 1.07)) * 100 : null;
                    return (
                      <tr key={p.id} className={`hover:bg-brand/[0.035] ${sel.has(p.id) ? "bg-brand/[0.05]" : ""}`}>
                        <td className="border-b border-line/70 pl-4 pr-1 py-2"><input type="checkbox" checked={sel.has(p.id)} onChange={() => { const x = new Set(sel); if (x.has(p.id)) x.delete(p.id); else x.add(p.id); setSel(x); }} className="accent-[rgb(var(--c-brand))]" /></td>
                        <td className="border-b border-line/70 px-2 py-2"><button onClick={() => setBox(p)} className="w-11 h-11 rounded-xl overflow-hidden border border-line block hover:ring-2 hover:ring-brand/40"><SkuImage sku={p.sku} src={p.image_url} iconSize={15} className="w-full h-full" /></button></td>
                        <td className="border-b border-line/70 px-2 py-2 max-w-[320px]">
                          <p className="font-medium leading-snug line-clamp-2" translate="no">{p.name_th}</p>
                          <p className="text-[10.5px] text-muted truncate" translate="no"><span className="font-mono">{p.sku}</span>{p.brand_id ? ` · ${bn.get(p.brand_id) ?? ""}` : ""}</p>
                          {n(s?.units_90d) ? <p className="text-[10.5px] text-muted">{L(`ขาย 90 วัน ${formatInt(n(s?.units_90d))} ชิ้น · ${formatTHB(n(s?.revenue_90d), false)}`, `Sold 90d: ${formatInt(n(s?.units_90d))} pcs · ${formatTHB(n(s?.revenue_90d), false)}`, `90 天售 ${formatInt(n(s?.units_90d))} 件 · ${formatTHB(n(s?.revenue_90d), false)}`)}</p> : null}
                        </td>
                        <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap">
                          {price > 0 ? (
                            <button disabled={!perms.list} onClick={() => onListPrice(p)} className={`tnum font-semibold inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 ${perms.list ? "hover:bg-brand/10 hover:text-brand" : ""} ${special ? "text-muted line-through" : ""}`}>{formatTHB(price, false)}{perms.list ? <Pencil size={11} className="opacity-60" /> : null}</button>
                          ) : (
                            <span className="inline-flex flex-col items-end gap-1">
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-warn/12 text-warn">{L("ยังไม่มีราคา", "No price", "无价格")}</span>
                              {perms.list ? (ref ? <button onClick={() => onListPrice(p, { price: ref, reason: L("ตั้งตามราคาอ้างอิง Dataverse", "Set from Dataverse reference price", "按 Dataverse 参考价设置") })} className="text-[11px] text-brand inline-flex items-center gap-1 hover:underline"><Wand2 size={11} />{L(`ใช้ ${formatTHB(ref, false)}`, `Use ${formatTHB(ref, false)}`, `使用 ${formatTHB(ref, false)}`)}</button>
                                : <button onClick={() => onListPrice(p)} className="text-[11px] text-brand hover:underline">{L("ตั้งราคา", "Set price", "定价")}</button>) : null}
                            </span>
                          )}
                        </td>
                        <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap">
                          {special ? <span title={p.rule_name ?? ""}><span className="font-semibold text-danger tnum">{formatTHB(cur, false)}</span>
                            <span className={`block mt-0.5 text-[10px] px-1.5 py-px rounded inline-block ${PRICE_TYPE()[(p.price_type ?? "other") as PriceType]?.cls ?? ""}`}>{PRICE_TYPE()[(p.price_type ?? "other") as PriceType]?.label ?? p.rule_name}</span>
                            {p.rule_ends_at ? <span className="block text-[10px] text-muted">{L("ถึง", "until", "至")} {new Date(p.rule_ends_at).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" })}</span> : null}</span>
                            : <span className="text-muted text-[11.5px]">{price > 0 ? L("= ราคาหลัก", "= list", "= 标价") : "—"}</span>}
                          {p.branch_rules ? <span className="block text-[10px] text-muted mt-0.5">+ {L(`เฉพาะสาขา ${p.branch_rules} กฎ`, `${p.branch_rules} branch rules`, `${p.branch_rules} 条门店规则`)}</span> : null}
                        </td>
                        <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">{ref ? <>{formatTHB(ref, false)}{cur ? <span className={`block text-[10.5px] ${below(p) ? "text-warn" : "text-muted"}`}>{cur >= ref ? "+" : ""}{(((cur - ref) / ref) * 100).toFixed(1)}%</span> : null}</> : <span className="text-muted">—</span>}</td>
                        <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">{avg ? formatTHB(avg, false) : <span className="text-muted">—</span>}</td>
                        {perms.cost ? <td className="border-b border-line/70 px-2 py-2 text-right whitespace-nowrap tnum">{p.cost != null ? formatTHB(p.cost, false) : "—"}{gp != null ? <span className={`block text-[10.5px] ${gp < 10 ? "text-danger" : "text-muted"}`}>GP {gp.toFixed(1)}%</span> : null}</td> : null}
                        <td className="border-b border-line/70 px-2 py-2 text-center">{p.is_active ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-ok/10 text-ok">{L("เปิดขาย", "On sale", "在售")}</span> : <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface2 text-muted">{L("ปิด/รอตรวจ", "Off/pending", "未上架")}</span>}</td>
                        <td className="border-b border-line/70 px-3 py-2 text-right whitespace-nowrap">
                          <button onClick={() => onHistory(p)} title={L("ประวัติราคา", "Price history", "价格历史")} className="h-7 w-7 inline-grid place-items-center rounded-lg border border-line text-muted hover:text-brand hover:border-brand/40"><History size={13} /></button>
                          {perms.period ? <button onClick={() => onRule([p.id], true)} className="ml-1 h-7 px-2 rounded-lg border border-line text-[11px] inline-flex items-center gap-1 hover:border-brand/50 hover:text-brand"><Tag size={12} />{L("ราคาช่วงเวลา", "Period", "时段价")}</button> : null}
                          {perms.review ? <button onClick={() => onReview(p.id)} className="ml-1 h-7 px-2 rounded-lg border border-line text-[11px] inline-flex items-center gap-1 hover:border-brand/50 hover:text-brand"><ShieldCheck size={12} />{L("ตรวจ", "Review", "审核")}</button> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!rows.length ? <p className="text-center text-sm text-muted py-12">{L("ไม่พบสินค้าตามตัวกรอง", "No products match", "没有符合的商品")}</p> : null}
            </div>
            <div className="px-4 py-2 border-t border-line text-[11px] text-muted">{L(`${formatInt(rows.length)} / ${formatInt(products.length)} รายการ · เรียง: ยังไม่มีราคาก่อน แล้วตามยอดขาย 90 วัน`, `${formatInt(rows.length)} / ${formatInt(products.length)} · sorted: missing price first, then 90-day sales`, `${formatInt(rows.length)} / ${formatInt(products.length)} · 排序：无价格优先，再按 90 天销售`)}</div>
          </div>

          {sel.size ? (
            <div className="sticky bottom-3 z-20 mx-auto max-w-3xl rounded-2xl border border-line bg-surface shadow-pop px-4 py-2.5 flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold mr-auto">{L(`เลือก ${sel.size} รายการ`, `${sel.size} selected`, `已选 ${sel.size} 项`)}</span>
              {perms.period ? <button onClick={() => onRule([...sel], false)} className="h-9 px-3 rounded-xl bg-ink text-surface text-[12.5px] inline-flex items-center gap-1.5"><Tag size={14} />{L("ตั้งราคาช่วงเวลา", "Set period price", "设置时段价")}</button> : null}
              {perms.list ? <button disabled={!withRef.length} onClick={() => setBulk({ items: withRef.map((p) => ({ p, to: n(st(p.id)?.ref_price) })) })} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 hover:border-brand/50 disabled:opacity-40" title={L("ตั้งราคาหลัก = ราคาอ้างอิง Dataverse (เฉพาะที่มีราคาอ้างอิง)", "Set list price = Dataverse reference (items with a reference only)", "标价 = 参考价")}><Wand2 size={14} />{L(`ใช้ราคาอ้างอิง (${withRef.length})`, `Use reference (${withRef.length})`, `使用参考价（${withRef.length}）`)}</button> : null}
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
