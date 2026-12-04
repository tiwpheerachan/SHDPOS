"use client";
// =====================================================================
// แคมเปญ › มุมมอง "ตามสินค้า" — สินค้าแต่ละตัวกำลังมีโปรอะไร (ภาพรวมเข้าใจง่าย)
//   แถวละ 1 สินค้า: รูป · ชื่อ/SKU · แบรนด์ · 🎁 ซื้อแล้วได้ของแถม · 🏷️ ส่วนลดสินค้า · 🎀 เป็นของแถมของโปร · สรุปสถานะ
//   ค้นหา/กรองแบรนด์/สถานะ/ประเภทโปร · โปรทั้งบิล (ใช้กับทุกสินค้า) แสดงแยกด้านบน · กดชิปโปร = เปิดแก้ไขทีละขั้น
// =====================================================================
import { useMemo, useState } from "react";
import { Search, Gift, Tag, Ticket, PackageOpen, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { SkuImage } from "@/components/sku-image";
import { SearchSelect } from "@/components/admin/search-select";
import type { SheetCampaign } from "@/components/admin/campaign-sheet";

type Link = { c: SheetCampaign; role: "buy" | "gift"; qty?: number; pick?: boolean };
type Row = { id: string; sku: string; name: string; brand_id: string | null; links: Link[] };

export function ProductPromoView({ items, brands, brandName, onOpen, initialQ = "" }: {
  initialQ?: string; items: SheetCampaign[]; brands: { id: string; name: string }[]; brandName: (id: string) => string; onOpen: (c: SheetCampaign) => void;
}) {
  const { L } = useI18n();
  const [q, setQ] = useState(initialQ), [fBrands, setFBrands] = useState<string[]>([]), [when, setWhen] = useState<"now" | "all">("now"), [type, setType] = useState("");
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const status = (c: SheetCampaign) => !c.active ? "off" : c.ends_at && c.ends_at < today ? "ended" : c.starts_at && c.starts_at > today ? "upcoming" : "live";
  const keep = (c: SheetCampaign) => when === "all" || ["live", "upcoming"].includes(status(c));
  const offText = (c: SheetCampaign) => (c.discount_type === "percent" ? L(`ลด ${c.discount_value}%`, `${c.discount_value}% off`, `减 ${c.discount_value}%`) : L(`ลด ${formatTHB(c.discount_value, false)}`, `${formatTHB(c.discount_value, false)} off`, `减 ${formatTHB(c.discount_value, false)}`));

  // โปรทั้งบิล/ทุกสินค้า (ไม่เจาะจงสินค้า) — ใช้ได้กับทุกตัว จึงแยกแสดงด้านบน
  const wide = items.filter((c) => keep(c) && c.eligible_scope === "all");
  const rows = useMemo(() => {
    const m = new Map<string, Row>();
    const add = (p: { product_id: string | null; sku: string; name: string | null; brand_id?: string | null }, l: Link) => {
      const id = p.product_id ?? p.sku; const r = m.get(id) ?? { id, sku: p.sku, name: p.name ?? p.sku, brand_id: p.brand_id ?? null, links: [] };
      r.links.push(l); m.set(id, r);
    };
    for (const c of items) {
      if (!keep(c)) continue;
      if (c.eligible_scope !== "all") for (const p of c.eligible_products) add(p, { c, role: "buy" });
      if (c.promo_type === "gift") for (const g of c.gift_products) add(g, { c, role: "gift", qty: g.gift_qty, pick: !!g.gift_group });
    }
    const t = q.trim().toLowerCase();
    return [...m.values()].filter((r) => (!t || `${r.sku} ${r.name}`.toLowerCase().includes(t)) && (!fBrands.length || (r.brand_id && fBrands.includes(r.brand_id)))
      && (!type || r.links.some((l) => (type === "gift_buy" ? l.role === "buy" && l.c.promo_type === "gift" : type === "line" ? l.role === "buy" && l.c.promo_type !== "gift" : l.role === "gift"))))
      .sort((a, b) => b.links.length - a.links.length || a.sku.localeCompare(b.sku));
  }, [items, q, fBrands, when, type]); // eslint-disable-line react-hooks/exhaustive-deps

  const tone: Record<string, string> = { live: "bg-ok/15 text-ok", upcoming: "bg-aqua text-brand", ended: "bg-surface2 text-muted", off: "bg-danger/10 text-danger" };
  const stLabel = (s: string) => ({ live: L("กำลังใช้", "Live", "进行中"), upcoming: L("ตั้งเวลาไว้", "Scheduled", "已排期"), ended: L("หมดอายุ", "Ended", "已结束"), off: L("ปิดอยู่", "Off", "已停用") }[s] ?? s);
  const giftOf = (c: SheetCampaign) => { const g = c.gift_products; const pick = g.some((x) => x.gift_group); return pick ? L(`เลือก 1: ${g.map((x) => x.name ?? x.sku).join(" / ")}`, `1 of: ${g.map((x) => x.name ?? x.sku).join(" / ")}`, `选1：${g.map((x) => x.name ?? x.sku).join("/")}`) : g.map((x) => `${x.name ?? x.sku}×${x.gift_qty ?? 1}`).join(" + "); };
  const Chip = ({ l }: { l: Link }) => {
    const s = status(l.c);
    const [icon, color, text] = l.role === "gift" ? [<Gift key="i" size={12} />, "border-[#E7B9D6] bg-[#FBEFF6] text-[#8C2F6B]", L(`เป็นของแถม${l.pick ? " (ตัวเลือก)" : ""} ×${l.qty ?? 1} · ${l.c.name}`, `Gift${l.pick ? " (option)" : ""} ×${l.qty ?? 1} · ${l.c.name}`, `赠品 · ${l.c.name}`)]
      : l.c.promo_type === "gift" ? [<Gift key="i" size={12} />, "border-brand/30 bg-brand/5 text-brand", L(`ซื้อแล้วได้: ${giftOf(l.c)}`, `Buy & get: ${giftOf(l.c)}`, `买赠：${giftOf(l.c)}`)]
      : [<Tag key="i" size={12} />, "border-sky-300 bg-sky-100/60 text-sky-800", `${offText(l.c)}${l.c.eligible_min_qty && l.c.eligible_min_qty > 1 ? L(` (ซื้อ ${l.c.eligible_min_qty} ชิ้น)`, ` (buy ${l.c.eligible_min_qty})`, `（买${l.c.eligible_min_qty}）`) : ""} · ${l.c.name}`];
    return (
      <button onClick={() => onOpen(l.c)} title={L("กดเพื่อแก้ไขโปรนี้", "Click to edit this promotion", "点击编辑")}
        className={`max-w-full inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border text-[11.5px] hover:shadow-sm ${color} ${s === "live" ? "" : "opacity-70"}`}>
        {icon}<span className="truncate">{text}</span>{s !== "live" ? <span className={`shrink-0 px-1.5 rounded-full text-[10px] ${tone[s]}`}>{stLabel(s)}</span> : null}
      </button>);
  };
  const seg = (v: string, cur: string, set: (x: string) => void, t: string) => <button onClick={() => set(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${cur === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{t}</button>;
  const counts = { buyGift: rows.filter((r) => r.links.some((l) => l.role === "buy" && l.c.promo_type === "gift")).length, line: rows.filter((r) => r.links.some((l) => l.role === "buy" && l.c.promo_type !== "gift")).length, asGift: rows.filter((r) => r.links.some((l) => l.role === "gift")).length };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div data-guide="promo-product-search" className="relative w-72"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ชื่อสินค้า / SKU เพื่อดูว่ามีโปรอะไร", "Type a product / SKU to see its promotions", "输入商品查看促销")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="w-56"><SearchSelect allLabel={L("ทุกแบรนด์", "All brands", "全部品牌")} options={brands.map((b) => ({ v: b.id, label: b.name }))} selected={fBrands} onChange={setFBrands} /></div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{seg("now", when, (v) => setWhen(v as "now" | "all"), L("ใช้อยู่ + ตั้งเวลาไว้", "Live + scheduled", "进行中+已排期"))}{seg("all", when, (v) => setWhen(v as "now" | "all"), L("ทั้งหมด (รวมหมดอายุ/ปิด)", "All (incl. ended/off)", "全部"))}</div>
        <div data-guide="promo-product-type" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{seg("", type, setType, L("ทุกโปร", "Any", "全部"))}{seg("gift_buy", type, setType, `🎁 ${L("ซื้อแล้วแถม", "Buy & get", "买赠")} ${counts.buyGift}`)}{seg("line", type, setType, `🏷️ ${L("ลดราคา", "Discount", "折扣")} ${counts.line}`)}{seg("as_gift", type, setType, `🎀 ${L("เป็นของแถม", "Is a gift", "是赠品")} ${counts.asGift}`)}</div>
      </div>

      {wide.length ? (
        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[12px] font-semibold flex items-center gap-1.5 mb-2"><Ticket size={13} className="text-muted" />{L(`โปรทั้งบิล / ใช้ได้กับทุกสินค้า (${wide.length})`, `Bill-wide promotions — apply to every product (${wide.length})`, `整单促销（${wide.length}）`)}</p>
          <div className="flex flex-wrap gap-1.5">{wide.map((c) => (
            <button key={c.id} onClick={() => onOpen(c)} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-line bg-surface2/60 text-[11.5px] hover:border-brand">
              {c.promo_type === "gift" ? <Gift size={12} /> : <Ticket size={12} />}{c.promo_type === "gift" ? L(`ซื้ออะไรก็ได้ แถม ${giftOf(c)}`, `Any purchase → ${giftOf(c)}`, `任意购买赠 ${giftOf(c)}`) : `${offText(c)}${Number(c.min_spend) > 0 ? L(` เมื่อซื้อครบ ${formatTHB(c.min_spend, false)}`, ` over ${formatTHB(c.min_spend, false)}`, ` 满${formatTHB(c.min_spend, false)}`) : ""}${c.code ? ` · ${c.code}` : ""}`}
              {status(c) !== "live" ? <span className={`px-1.5 rounded-full text-[10px] ${tone[status(c)]}`}>{stLabel(status(c))}</span> : null}</button>))}</div>
        </div>) : null}

      <div data-guide="promo-product-table" className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="grid grid-cols-[52px_minmax(180px,1.1fr)_110px_minmax(260px,2fr)] items-center gap-3 px-3 py-2 bg-brand text-white text-[11.5px] font-semibold">
          <span /><span>{L("สินค้า", "Product", "商品")}</span><span>{L("แบรนด์", "Brand", "品牌")}</span><span>{L("โปรที่สินค้านี้มีอยู่", "Promotions on this product", "此商品的促销")}</span>
        </div>
        <div className="divide-y divide-line/70 max-h-[68vh] overflow-auto">
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-[52px_minmax(180px,1.1fr)_110px_minmax(260px,2fr)] items-center gap-3 px-3 py-2 hover:bg-surface2/50">
              <span className="h-11 w-11 rounded-lg overflow-hidden bg-surface2"><SkuImage sku={r.sku} className="h-full w-full" iconSize={16} /></span>
              <span className="min-w-0"><span className="block text-[13px] font-medium truncate" translate="no">{r.name}</span><span className="block text-[11px] font-mono text-muted truncate">{r.sku}</span>
                <span className="block text-[10.5px] text-muted">{L(`${formatInt(r.links.length)} โปร`, `${formatInt(r.links.length)} promotion(s)`, `${formatInt(r.links.length)} 个促销`)}</span></span>
              <span className="text-[12px] font-semibold text-brand truncate">{r.brand_id ? brandName(r.brand_id) : "—"}</span>
              <span className="flex flex-wrap gap-1.5 min-w-0">{r.links.map((l, i) => <Chip key={i} l={l} />)}</span>
            </div>))}
          {!rows.length ? (
            <div className="py-12 text-center text-[13px] text-muted space-y-1">
              <PackageOpen size={22} className="mx-auto" />
              <p>{q.trim() ? L(`“${q.trim()}” ไม่มีโปรเฉพาะสินค้า`, `“${q.trim()}” has no product-specific promotion`, `“${q.trim()}”无专属促销`) : L("ไม่มีสินค้าที่มีโปรตามตัวกรอง", "No products with promotions for this filter", "无匹配")}</p>
              {wide.length ? <p className="text-[12px] inline-flex items-center gap-1"><Info size={12} />{L("แต่ยังใช้โปรทั้งบิลด้านบนได้", "Bill-wide promotions above still apply", "仍可使用上方整单促销")}</p> : null}
            </div>) : null}
        </div>
      </div>
      <p className="text-[11.5px] text-muted flex flex-wrap gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-brand/20 border border-brand/40" />{L("ซื้อแล้วได้ของแถม", "Buy & get a gift", "买赠")}</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-sky-100 border border-sky-300" />{L("ส่วนลดสินค้า (กด % ที่หน้าร้าน)", "Product discount (tap % at the till)", "商品折扣")}</span>
        <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-[#FBEFF6] border border-[#E7B9D6]" />{L("สินค้านี้เป็นของแถมของโปรอื่น", "Given as a gift in another promotion", "作为其他促销的赠品")}</span>
        <span>{L("กดที่ป้ายโปรเพื่อแก้ไข", "Click a tag to edit", "点击标签编辑")}</span>
      </p>
    </div>
  );
}
