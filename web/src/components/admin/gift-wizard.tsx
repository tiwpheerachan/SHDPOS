"use client";
// =====================================================================
// ตั้งของแถม (แบบง่าย) — แผงด้านขวา 3 ขั้น: ① ซื้ออะไร → ② แถมอะไร → ③ เมื่อไร/ที่ไหน
//   ประโยคสรุปด้านล่างอัปเดตทันที (อ่านแล้วรู้ว่าลูกค้าได้อะไร) · เห็นสต๊อกของแถมรวมทุกสาขา
//   ของแถม 2 แบบ: ได้ทุกชิ้น / ได้ 1 ชิ้น (ระบบเลือกตัวบนสุดที่มีของ · หน้าร้านเปลี่ยนได้) · ของแถมหมด → ขายต่อได้ (ติ๊ก)
//   บันทึกผ่าน /api/admin/campaigns เดิม (แคมเปญของแถมอัตโนมัติ) — ฟิลด์ที่ไม่ได้แสดง (รูปปก/กลุ่มลูกค้า/โควตา) คงค่าเดิม
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { X, Loader2, Search, Plus, Minus, Trash2, Gift, ShoppingBag, CalendarClock, ChevronUp, ChevronDown, CheckCircle2, AlertTriangle, Package, Tag, Ticket, Percent, Sparkles, Info, Settings2, ArrowLeft, TrendingUp } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { useDrawerWidth } from "@/components/admin/drawer-resize";
import { SearchSelect } from "@/components/admin/search-select";
import { SkuImage } from "@/components/sku-image";

export type WizProd = { product_id: string; sku: string; name: string | null; is_active?: boolean; gift_qty?: number; gift_group?: string | null; brand_id?: string | null };
export type WizCampaign = Record<string, unknown> & { id?: string; version?: number; name?: string; eligible_scope?: string; eligible_products?: WizProd[]; gift_products?: WizProd[] };
type Hit = { id: string; sku: string; name: string; is_active: boolean; brand_id: string | null };
type Br = { id: string; code: string; name: string; name_th: string | null };
const ymd = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

function Picker({ onPick, placeholder }: { onPick: (h: Hit) => void; placeholder: string }) {
  const { L } = useI18n();
  const [q, setQ] = useState(""), [hits, setHits] = useState<Hit[]>([]), [busy, setBusy] = useState(false), [open, setOpen] = useState(false);
  useEffect(() => {
    if (!q.trim()) { setHits([]); return; }
    const ac = new AbortController(); setBusy(true);
    const t = setTimeout(() => void fetch(`/api/admin/products?q=${encodeURIComponent(q.trim())}`, { cache: "no-store", signal: ac.signal }).then((r) => r.json())
      .then((j) => setHits(Array.isArray(j.products) ? j.products.slice(0, 12) : [])).catch(() => {}).finally(() => setBusy(false)), 250);
    return () => { clearTimeout(t); ac.abort(); };
  }, [q]);
  return (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder={placeholder} className="w-full h-10 pl-9 pr-9 rounded-xl border border-line bg-surface text-[13px] outline-none focus:border-brand/50" />
      {busy ? <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted" /> : null}
      {open && hits.length ? (
        <div className="absolute z-30 left-0 right-0 top-11 rounded-xl border border-line bg-surface shadow-xl max-h-72 overflow-auto p-1" onMouseLeave={() => setOpen(false)}>
          {hits.map((h) => (
            <button key={h.id} onClick={() => { onPick(h); setQ(""); setOpen(false); }} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface2 text-left">
              <span className="h-8 w-8 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={h.sku} className="h-full w-full" iconSize={13} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[12.5px] truncate" translate="no">{h.name}</span><span className="block text-[10.5px] font-mono text-muted truncate">{h.sku}</span></span>
              {!h.is_active ? <span className="text-[10px] text-warn shrink-0">{L("ยังไม่เปิดขาย", "not on sale", "未上架")}</span> : null}
            </button>))}
        </div>) : null}
    </div>
  );
}

function Step({ n, icon, title, children }: { n: number; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 space-y-3">
      <p className="flex items-center gap-2 text-[14px] font-semibold"><span className="h-6 w-6 rounded-full bg-brand text-white grid place-items-center text-[12px]">{n}</span>{icon}{title}</p>
      {children}
    </section>
  );
}

function ProdRow({ p, onRemove, children, brandName }: { p: WizProd; onRemove: () => void; children?: React.ReactNode; brandName?: (id: string) => string }) {
  const { L } = useI18n();
  const label = (x: WizProd) => x.name ?? x.sku;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-2">
      <span className="h-9 w-9 rounded-lg overflow-hidden bg-surface2 shrink-0"><SkuImage sku={p.sku} className="h-full w-full" iconSize={14} /></span>
      <span className="min-w-0 flex-1"><span className="block text-[12.5px] truncate" translate="no">{label(p)}</span><span className="block text-[10.5px] font-mono text-muted truncate">{p.brand_id && brandName ? <span className="font-sans font-semibold text-brand mr-1">{brandName(p.brand_id)}</span> : null}{p.sku}{p.is_active === false ? <span className="ml-1 text-warn font-sans">· {L("ยังไม่เปิดขาย", "not on sale", "未上架")}</span> : null}</span></span>
      {children}
      <button onClick={onRemove} className="h-7 w-7 grid place-items-center rounded-lg text-muted hover:text-danger"><Trash2 size={14} /></button>
    </div>
  );
}

export function GiftWizard({ initial, presetBuy, branches, brands = [], onClose, onSaved, onAdvanced, onUsage }: {
  initial?: WizCampaign | null; presetBuy?: WizProd[]; branches: Br[]; brands?: { id: string; name: string }[]; onClose: () => void; onSaved: () => void;
  /** เปิดฟอร์มเต็ม (ขั้นสูง) */ onAdvanced?: () => void;
  /** แก้โปรเดิม: เปิดวิเคราะห์การใช้งานของโปรนี้ (ซ้อนบนฟอร์ม ปิดแล้วกลับมาแก้ต่อได้) */ onUsage?: (id: string) => void;
}) {
  const { L, locale } = useI18n();
  const dw = useDrawerWidth("gift-wizard", 720, 520);
  const ini = initial ?? {};
  const iniGifts = (ini.gift_products ?? []) as WizProd[];
  const mixed = iniGifts.some((g) => g.gift_group) && iniGifts.some((g) => !g.gift_group);
  const [buyAll, setBuyAll] = useState(ini.eligible_scope === "all");
  const [buy, setBuy] = useState<WizProd[]>(() => ((ini.eligible_products as WizProd[] | undefined)?.length ? (ini.eligible_products as WizProd[]) : presetBuy ?? []));
  const [minQty, setMinQty] = useState(String(ini.eligible_min_qty ?? 1));
  const [gifts, setGifts] = useState<WizProd[]>(() => [...iniGifts].sort((a, b) => Number((a as { gift_priority?: number }).gift_priority ?? 0) - Number((b as { gift_priority?: number }).gift_priority ?? 0)));
  const [pickOne, setPickOne] = useState(iniGifts.length > 0 && iniGifts.every((g) => g.gift_group));
  const [perItem, setPerItem] = useState(ini.gift_mode === "per_item");
  const [skip, setSkip] = useState(ini.gift_allow_skip === true || !ini.id);
  const [from, setFrom] = useState(String(ini.starts_at ?? ymd(new Date()))), [to, setTo] = useState(String(ini.ends_at ?? ""));
  const [days, setDays] = useState<number[]>((ini.days_of_week as number[] | undefined) ?? []), [tFrom, setTFrom] = useState(String(ini.time_from ?? "").slice(0, 5)), [tTo, setTTo] = useState(String(ini.time_to ?? "").slice(0, 5));
  const [showTime, setShowTime] = useState(!!(days.length || tFrom || tTo));
  const [brs, setBrs] = useState<string[]>((ini.branch_ids as string[] | undefined) ?? []);
  const [name, setName] = useState(String(ini.name ?? "")), [nameTouched, setNameTouched] = useState(!!ini.id);
  const [active, setActive] = useState(ini.id ? ini.active !== false : true);
  const [stock, setStock] = useState<Record<string, { qty: number; branches: number }>>({});
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  // ── ชนิดโปร: ของแถม / ส่วนลดสินค้า (กด % ที่สินค้า) / ส่วนลดท้ายบิล-คูปอง ──
  type Kind = "gift" | "line" | "coupon";
  const [kind, setKind] = useState<Kind | null>(() => ini.promo_type === "gift" ? "gift" : ini.promo_type === "discount" ? (ini.eligible_scope === "all" ? "coupon" : "line") : presetBuy?.length ? "gift" : null);
  const [dType, setDType] = useState<"percent" | "amount">(ini.discount_type === "amount" ? "amount" : "percent");
  const [dValue, setDValue] = useState(ini.promo_type === "discount" && ini.discount_value != null ? String(ini.discount_value) : "");
  const [maxDisc, setMaxDisc] = useState(ini.max_discount != null ? String(ini.max_discount) : "");
  const [minSpend, setMinSpend] = useState(Number(ini.min_spend ?? 0) > 0 ? String(ini.min_spend) : "");
  const genCode = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
  const [code, setCode] = useState(String(ini.code ?? "") || genCode());
  const [segment, setSegment] = useState(String(ini.target_segment ?? "all"));
  const [quota, setQuota] = useState(ini.usage_limit != null ? String(ini.usage_limit) : ""), [perCust, setPerCust] = useState(ini.per_customer_limit != null ? String(ini.per_customer_limit) : "");

  const giftIds = gifts.map((g) => g.product_id).join(",");
  useEffect(() => { if (!giftIds) return; void fetch(`/api/admin/campaigns?gift_stock=${giftIds}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setStock(j.stock ?? {})).catch(() => {}); }, [giftIds]);
  const label = (p: WizProd) => p.name ?? p.sku;
  const bn = (id: string) => brands.find((b) => b.id === id)?.name ?? "";
  const autoName = useMemo(() => {
    const b = buyAll ? L("ทุกสินค้า", "anything", "任意商品") : buy[0] ? label(buy[0]) + (buy.length > 1 ? ` +${buy.length - 1}` : "") : "…";
    const g = gifts[0] ? label(gifts[0]) + (gifts.length > 1 ? (pickOne ? L(` (เลือก 1 จาก ${gifts.length})`, ` (1 of ${gifts.length})`, `（${gifts.length}选1）`) : ` +${gifts.length - 1}`) : "") : "…";
    const off = dValue ? (dType === "percent" ? `${dValue}%` : `฿${dValue}`) : "…";
    if (kind === "line") return L(`ลด ${off} ${b}`, `${off} off ${b}`, `${b} 减 ${off}`);
    if (kind === "coupon") return L(`คูปอง ${code} ลด ${off}${minSpend ? ` เมื่อซื้อครบ ฿${minSpend}` : ""}`, `Coupon ${code} ${off} off${minSpend ? ` over ฿${minSpend}` : ""}`, `优惠券 ${code} 减 ${off}${minSpend ? ` 满 ฿${minSpend}` : ""}`);
    return L(`ซื้อ ${b} แถม ${g}`, `Buy ${b}, get ${g}`, `买 ${b} 送 ${g}`);
  }, [buy, gifts, buyAll, pickOne, kind, dValue, dType, code, minSpend]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!nameTouched) setName(autoName); }, [autoName, nameTouched]);
  const inactive = [...(buyAll || kind === "coupon" ? [] : buy), ...(kind === "gift" ? gifts : [])].filter((p) => p.is_active === false);
  const dt = (s: string) => (s ? new Date(s + "T00:00:00").toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" }) : "");
  const DN = locale === "th" ? ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"] : locale === "zh" ? ["日", "一", "二", "三", "四", "五", "六"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const summary = useMemo(() => {
    const qty = Number(minQty) > 1 ? L(` ${minQty} ชิ้น`, ` ${minQty} pcs`, ` ${minQty}件`) : "";
    const b = buyAll ? L("สินค้าใดก็ได้", "any product", "任意商品") : buy.map(label).join(L(" หรือ ", " or ", " 或 ")) || "…";
    const g = !gifts.length ? "…" : pickOne ? L(`ลูกค้าได้ 1 ชิ้น: ${gifts.map((x) => `${label(x)}×${x.gift_qty ?? 1}`).join(" → ")} (ตัวแรกหมดใช้ตัวถัดไป)`, `1 of: ${gifts.map((x) => `${label(x)}×${x.gift_qty ?? 1}`).join(" → ")}`, `1件：${gifts.map((x) => `${label(x)}×${x.gift_qty ?? 1}`).join(" → ")}（首选缺货则用下一个）`)
      : gifts.map((x) => `${label(x)}×${x.gift_qty ?? 1}`).join(" + ");
    const when = `${from ? dt(from) : L("วันนี้", "today", "今天")} – ${to ? dt(to) : L("ไม่กำหนดวันจบ", "no end date", "无结束")}${days.length ? ` · ${L("เฉพาะ", "only", "仅")} ${days.map((d) => DN[d]).join(" ")}` : ""}${tFrom || tTo ? ` · ${tFrom || "00:00"}–${tTo || "24:00"}` : ""}`;
    const where = brs.length ? L(`${brs.length} สาขา`, `${brs.length} branches`, `${brs.length} 店`) : L("ทุกสาขา", "all branches", "全部门店");
    const off = dValue ? (dType === "percent" ? L(`ลด ${dValue}%${maxDisc ? ` (สูงสุด ฿${maxDisc})` : ""}`, `${dValue}% off${maxDisc ? ` (max ฿${maxDisc})` : ""}`, `减 ${dValue}%`) : L(`ลด ฿${dValue}`, `฿${dValue} off`, `减 ฿${dValue}`)) : "…";
    const lim = [quota ? L(`รวม ${quota} ครั้ง`, `${quota} uses total`, `共${quota}次`) : "", perCust ? L(`คนละ ${perCust} ครั้ง`, `${perCust} per customer`, `每人${perCust}次`) : ""].filter(Boolean).join(" · ");
    if (kind === "line") return { line1: L(`สินค้า: ${b}${qty}`, `Products: ${b}${qty}`, `商品：${b}`), line2: `${off} ${L("ต่อชิ้น", "each", "每件")}`, line3: `${when} · ${where}${lim ? ` · ${lim}` : ""}` };
    if (kind === "coupon") return { line1: L(`คูปอง ${code}${minSpend ? ` · ซื้อครบ ฿${minSpend}` : ""}`, `Coupon ${code}${minSpend ? ` · spend ≥ ฿${minSpend}` : ""}`, `优惠券 ${code}${minSpend ? ` · 满 ฿${minSpend}` : ""}`), line2: L(`${off} ทั้งบิล`, `${off} on the bill`, `整单${off}`), line3: `${when} · ${where}${lim ? ` · ${lim}` : ""}` };
    return { line1: L(`ซื้อ ${b}${qty}${perItem ? " (ทุกชิ้นที่ซื้อ)" : ""}`, `Buy ${b}${qty}${perItem ? " (per item)" : ""}`, `购买 ${b}${qty}`), line2: L(`แถม ${g}`, `Get ${g}`, `赠 ${g}`), line3: `${when} · ${where}${skip ? L(" · ของแถมหมดยังขายได้", " · sell even if gifts run out", " · 赠品缺货仍可售") : ""}` };
  }, [buy, buyAll, gifts, pickOne, minQty, perItem, from, to, days, tFrom, tTo, brs, skip, locale, kind, dValue, dType, maxDisc, code, minSpend, quota, perCust]); // eslint-disable-line react-hooks/exhaustive-deps

  const dateOk = (!to || !from || to >= from) && name.trim().length >= 2;
  const discOk = Number(dValue) > 0 && (dType === "amount" || Number(dValue) < 100) && /^[A-Z0-9-]{3,30}$/.test(code);
  const valid = kind === "gift" ? (buyAll || buy.length > 0) && gifts.length > 0 && dateOk && Number(minQty) >= 1
    : kind === "line" ? buy.length > 0 && discOk && dateOk && Number(minQty) >= 1
    : kind === "coupon" ? discOk && dateOk : false;
  const save = async () => {
    setBusy(true); setErr("");
    try {
      const common = { ...ini, id: ini.id, version: ini.version, name: name.trim(), active: active && !inactive.length, brand_ids: ini.brand_ids ?? [], branch_ids: brs, channels: ini.channels ?? [],
        starts_at: from || null, ends_at: to || null, days_of_week: showTime ? days : [], time_from: showTime && tFrom ? tFrom : null, time_to: showTime && tTo ? tTo : null };
      const body = kind !== "gift" ? {
        ...common, promo_type: "discount", is_automatic: false, code, discount_type: dType, discount_value: Number(dValue), max_discount: dType === "percent" ? maxDisc : "",
        min_spend: kind === "coupon" ? Number(minSpend || 0) : 0, target_segment: segment, usage_limit: quota, per_customer_limit: perCust,
        eligible_scope: kind === "line" ? "selected" : "all", eligible_min_qty: kind === "line" ? minQty : "", eligible_across_sku: ini.eligible_across_sku ?? true,
        eligible_products: kind === "line" ? buy.map((p) => ({ product_id: p.product_id, sku: p.sku })) : [], gift_products: [], gift_allow_skip: false,
      } : {
        ...ini, id: ini.id, version: ini.version, name: name.trim(), promo_type: "gift", is_automatic: true, code: ini.code ?? "", discount_type: "amount", discount_value: 0,
        min_spend: Number(ini.min_spend ?? 0), target_segment: ini.target_segment ?? "all", usage_limit: ini.usage_limit ?? "", per_customer_limit: ini.per_customer_limit ?? "",
        active: active && !inactive.length, brand_ids: ini.brand_ids ?? [], branch_ids: brs, channels: ini.channels ?? [],
        eligible_scope: buyAll ? "all" : "selected", eligible_min_qty: minQty, eligible_across_sku: ini.eligible_across_sku ?? true,
        gift_mode: perItem ? "per_item" : "per_bill", gift_per_qty: perItem ? 1 : (ini.gift_per_qty ?? 1), gift_cap: ini.gift_cap ?? "",
        starts_at: from || null, ends_at: to || null, days_of_week: showTime ? days : [], time_from: showTime && tFrom ? tFrom : null, time_to: showTime && tTo ? tTo : null,
        gift_allow_skip: skip,
        eligible_products: buyAll ? [] : buy.map((p) => ({ product_id: p.product_id, sku: p.sku })),
        gift_products: gifts.map((g, i) => ({ product_id: g.product_id, sku: g.sku, gift_qty: g.gift_qty ?? 1, gift_group: pickOne ? "A" : null, gift_priority: i + 1 })),
      };
      const r = await fetch("/api/admin/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw Error(j.error || r.statusText);
      onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  const kindName = (k: Kind) => ({ gift: L("ของแถม", "gift", "赠品"), line: L("ส่วนลดสินค้า", "product discount", "商品折扣"), coupon: L("ส่วนลดท้ายบิล / คูปอง", "bill discount / coupon", "整单折扣/优惠券") }[k]);
  const kindHow = (k: Kind) => ({
    gift: L("ลูกค้าซื้อสินค้าตามเงื่อนไข → หน้าร้านใส่ของแถม ฿0 ให้อัตโนมัติ (ตัดสต๊อกของแถม)", "When the condition is met, the store adds the ฿0 gift automatically", "满足条件时门店自动加入赠品"),
    line: L("สินค้าที่ร่วมโปรมีจุดสีฟ้าในตะกร้า → พนักงานกดปุ่ม % ที่สินค้านั้น เลือกโปรนี้ (ไม่ต้องพิมพ์รหัส)", "Eligible items show a blue dot in the cart → staff tap % on the item and pick this promo", "购物车中带蓝点的商品点 % 选择此促销"),
    coupon: L("เมื่อยอดถึง หน้าร้านเห็นการ์ดแนะนำส่วนลด กดใช้ได้เลย · หรือลูกค้าแจ้งรหัสคูปอง พนักงานพิมพ์ในช่องคูปอง", "Once the bill qualifies the store sees a suggestion card · or the customer gives the code", "满额时门店显示推荐卡片，或输入券码"),
  }[k]);
  const seg = (on: boolean, onClick: () => void, t: string, sub: string) => (
    <button type="button" onClick={onClick} className={`flex-1 text-left rounded-xl border px-3 py-2.5 ${on ? "border-brand bg-brand/5 ring-1 ring-brand/30" : "border-line hover:border-ink/30"}`}>
      <span className="block text-[12.5px] font-semibold">{t}</span><span className="block text-[11px] text-muted">{sub}</span>
    </button>
  );
  const chip = (t: string, f: string, e: string) => <button type="button" onClick={() => { setFrom(f); setTo(e); }} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] text-muted hover:text-ink">{t}</button>;
  const now = new Date(), d0 = ymd(now), plus = (n: number) => ymd(new Date(now.getTime() + n * 86400_000));
  const monthEnd = (() => { const [y, m] = d0.split("-").map(Number); return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; })();
  const whenWhere = (<>
            <div data-guide="promo-date-chips" className="flex flex-wrap gap-1.5">{chip(L("ถึงสิ้นเดือน", "Until month end", "至月底"), d0, monthEnd)}{chip(L("7 วัน", "7 days", "7天"), d0, plus(6))}{chip(L("30 วัน", "30 days", "30天"), d0, plus(29))}{chip(L("ไม่กำหนดวันจบ", "No end date", "无结束"), d0, "")}</div>
            <div data-guide="promo-when" className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-muted">{L("เริ่ม", "Starts", "开始")}<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]" /></label>
              <label className="text-[11px] text-muted">{L("สิ้นสุด (ว่าง = ไม่กำหนด)", "Ends (empty = none)", "结束")}<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]" /></label>
            </div>
            {!showTime ? <button data-guide="promo-time-toggle" onClick={() => setShowTime(true)} className="text-[12px] text-brand underline-offset-2 hover:underline">{L("+ เฉพาะบางวัน / ช่วงเวลา (เช่น ทุกเสาร์–อาทิตย์ หรือ 17:00–20:00)", "+ Only certain days / hours", "+ 仅特定日期/时段")}</button> : (
              <div className="rounded-xl border border-line p-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">{DN.map((d, i) => <button key={i} type="button" onClick={() => setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i].sort()))} className={`h-8 min-w-[40px] px-2 rounded-full text-[12px] font-semibold ${days.includes(i) ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{d}</button>)}</div>
                <div className="flex items-center gap-2 text-[12px]"><span className="text-muted">{L("เวลา", "Time", "时间")}</span><input type="time" value={tFrom} onChange={(e) => setTFrom(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-1.5" /><span>–</span><input type="time" value={tTo} onChange={(e) => setTTo(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-1.5" />
                  <button onClick={() => { setShowTime(false); setDays([]); setTFrom(""); setTTo(""); }} className="ml-auto text-muted text-[11.5px] hover:text-danger">{L("ล้าง", "Clear", "清除")}</button></div>
              </div>)}
            <div data-guide="promo-branches"><p className="text-[11px] text-muted mb-1">{L("สาขา", "Branches", "门店")}</p>
              <SearchSelect allLabel={L("ทุกสาขา", "All branches", "全部门店")} placeholder={L("ค้นหาสาขา…", "Search branches…", "搜索门店…")} options={branches.map((b) => ({ v: b.id, label: b.name_th ?? b.name, sub: b.code }))} selected={brs} onChange={setBrs} /></div>
  </>);
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="relative h-full bg-bg shadow-2xl flex flex-col" style={dw.style}>
        {dw.handle}
        <div className="px-5 py-3.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-3">
          <Gift size={18} />
          <div className="min-w-0 mr-auto"><p className="text-[15px] font-semibold">{!kind ? L("สร้างโปร", "New promotion", "新建促销") : `${ini.id ? L("แก้", "Edit ", "编辑") : L("สร้าง", "New ", "新建")}${kindName(kind)}`}</p>
            <p className="text-[11.5px] text-white/75">{!kind ? L("เลือกแบบโปรที่ต้องการ แล้วตั้งค่าทีละขั้น", "Pick a promotion type, then set it up step by step", "选择类型后逐步设置") : kindHow(kind)}</p></div>
          {kind && !ini.id ? <button onClick={() => setKind(null)} className="h-8 px-2 rounded-lg hover:bg-white/15 text-[12px] inline-flex items-center gap-1"><ArrowLeft size={14} />{L("เปลี่ยนแบบ", "Change type", "更改类型")}</button> : null}
          {ini.id && onUsage ? <button onClick={() => onUsage(String(ini.id))} data-guide="promo-edit-usage" title={L("ดูว่าโปรนี้ถูกใช้ไปกี่ครั้ง ที่สาขาไหน ใครขาย ยอดเท่าไร — ปิดแล้วกลับมาแก้ต่อได้", "See how often this promo was used, where, by whom and the sales — close to keep editing", "查看此促销的使用次数、门店、员工与销售额 — 关闭后可继续编辑")} className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-[12px] font-semibold inline-flex items-center gap-1.5"><TrendingUp size={14} />{L("วิเคราะห์การใช้งาน", "Usage analytics", "使用分析")}</button> : null}
          {dw.maxButton}
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15"><X size={17} /></button>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {mixed ? <p className="rounded-xl bg-warn/10 border border-warn/30 px-3 py-2 text-[12px] text-warn">{L("แคมเปญนี้มีทั้งของแถมแน่นอนและแบบเลือก 1 — บันทึกจากหน้านี้จะใช้แบบเดียวกันทั้งหมด (ถ้าต้องการผสม ใช้ 'แก้ไขทั้งหมด')", "This campaign mixes fixed and pick-one gifts — saving here applies one mode to all (use 'Edit all fields' to mix)", "混合模式请用完整编辑")}</p> : null}

          {!kind ? (
            <div data-guide="promo-type-list" className="space-y-3">
              {/* จุดชี้คู่มือรายการ์ด (สำหรับ check-guide): data-guide="promo-type-gift" · data-guide="promo-type-line" · data-guide="promo-type-coupon" */}
              {([["gift", <Gift key="g" size={20} />, L("ซื้อแล้วแถมสินค้า", "Buy & get a free item", "买赠")], ["line", <Tag key="t" size={20} />, L("ลดราคาสินค้าที่เลือก", "Discount selected products", "指定商品减价")], ["coupon", <Ticket key="c" size={20} />, L("ลดท้ายบิล / คูปอง", "Bill discount / coupon", "整单折扣/优惠券")]] as const).map(([k, icon, t]) => (
                <div key={k} data-guide={k === "gift" ? "promo-type-gift" : k === "line" ? "promo-type-line" : "promo-type-coupon"}><button onClick={() => setKind(k)} className="w-full text-left rounded-2xl border border-line bg-surface p-4 hover:border-brand hover:shadow-sm flex items-start gap-3">
                  <span className="h-11 w-11 rounded-xl bg-brand/10 text-brand grid place-items-center shrink-0">{icon}</span>
                  <span className="min-w-0"><span className="block text-[14px] font-semibold">{t}</span>
                    <span className="block text-[12px] text-muted mt-0.5">{{ gift: L("เช่น ซื้อเครื่องดูดฝุ่น แถมถุงเก็บฝุ่น 2 ชิ้น", "e.g. buy a vacuum, get 2 dust bags", "例：买吸尘器送集尘袋"), line: L("เช่น MOVA-Z200 ลด 10% · กล้อง 70mai ลด ฿300", "e.g. MOVA-Z200 10% off", "例：MOVA-Z200 九折"), coupon: L("เช่น ซื้อครบ ฿3,000 ลด ฿200 · รหัส NEWYEAR ลด 5%", "e.g. spend ฿3,000 get ฿200 off · code NEWYEAR 5% off", "例：满3000减200") }[k]}</span>
                    <span className="block text-[11.5px] text-brand mt-1 inline-flex items-start gap-1"><Info size={12} className="mt-0.5 shrink-0" />{kindHow(k)}</span></span>
                </button></div>))}
              <p className="text-[11.5px] text-muted flex items-start gap-1.5 px-1"><Sparkles size={13} className="mt-0.5 shrink-0" />{L("อยากให้ราคาลดเองโดยไม่ต้องกดอะไร (เช่น ราคาโปรทั้งเดือน) → ใช้ สินค้าและราคา › ตั้งราคา › ราคาช่วงเวลา / โปร", "Want the price itself to drop with no tapping (e.g. a month-long promo price)? Use Products & prices › Pricing › Period prices", "想直接降价无需操作？请用定价 › 时段价")}</p>
              {onAdvanced ? <button onClick={onAdvanced} className="text-[12px] text-muted hover:text-ink inline-flex items-center gap-1 px-1"><Settings2 size={13} />{L("ต้องการตั้งค่าละเอียด (รูปปก กลุ่มแบรนด์ ช่องทาง ฯลฯ) → เปิดฟอร์มเต็ม", "Need every option (cover, brand scope, channels…)? Open the full form", "需要全部选项？打开完整表单")}</button> : null}
            </div>
          ) : kind !== "gift" ? <>
            {kind === "line" ? <Step n={1} icon={<ShoppingBag size={15} className="text-muted" />} title={L("ลดสินค้าอะไร", "Which products?", "哪些商品")}>
              <div data-guide="promo-line-search"><Picker placeholder={L("ค้นหาสินค้าที่ลดราคา — ชื่อ / SKU", "Search products to discount — name / SKU", "搜索商品")} onPick={(h) => setBuy((x) => (x.some((p) => p.product_id === h.id) ? x : [...x, { product_id: h.id, sku: h.sku, name: h.name, is_active: h.is_active, brand_id: h.brand_id }]))} /></div>
              <div className="space-y-1.5">{buy.map((p) => <ProdRow key={p.product_id} p={p} brandName={bn} onRemove={() => setBuy((x) => x.filter((y) => y.product_id !== p.product_id))} />)}</div>
              <div data-guide="promo-line-minqty" className="flex flex-wrap items-center gap-2 text-[12.5px]"><span className="text-muted">{L("ซื้อขั้นต่ำ", "Min. quantity", "最少")}</span>
                <span className="inline-flex items-center rounded-lg border border-line"><button onClick={() => setMinQty(String(Math.max(1, Number(minQty) - 1)))} className="h-8 w-8 grid place-items-center text-muted"><Minus size={13} /></button><span className="w-8 text-center tnum">{minQty}</span><button onClick={() => setMinQty(String(Number(minQty) + 1))} className="h-8 w-8 grid place-items-center text-muted"><Plus size={13} /></button></span>
                <span className="text-muted">{L("ชิ้น (ต่อบรรทัด)", "pcs (per line)", "件")}</span></div>
            </Step> : null}
            <Step n={kind === "line" ? 2 : 1} icon={<Percent size={15} className="text-muted" />} title={L("ลดเท่าไร", "How much off?", "优惠多少")}>
              <div data-guide="promo-disc-type" className="flex gap-2">{seg(dType === "percent", () => setDType("percent"), L("ลดเป็น %", "Percent off", "百分比"), L("เช่น 10%", "e.g. 10%", "例 10%"))}<span data-guide="promo-disc-amount" className="flex-1 flex">{seg(dType === "amount", () => setDType("amount"), L("ลดเป็นบาท", "Baht off", "金额"), L("เช่น ฿200", "e.g. ฿200", "例 ฿200"))}</span></div>
              <div className="grid grid-cols-2 gap-2">
                <label data-guide="promo-disc-value" className="text-[11px] text-muted">{dType === "percent" ? L("ลดกี่ %", "Percent", "百分比") : L("ลดกี่บาท", "Baht", "金额")}<input value={dValue} inputMode="decimal" onChange={(e) => setDValue(e.target.value.replace(/[^\d.]/g, ""))} className="w-full h-10 rounded-xl border border-line bg-surface px-3 text-[15px] font-semibold tnum" placeholder={dType === "percent" ? "10" : "200"} /></label>
                {dType === "percent" ? <label data-guide="promo-max-off" className="text-[11px] text-muted">{L("ลดสูงสุด (บาท · ไม่ใส่ = ไม่จำกัด)", "Max off (฿ · empty = no cap)", "最高优惠（฿ · 留空 = 不限）")}<input value={maxDisc} inputMode="decimal" onChange={(e) => setMaxDisc(e.target.value.replace(/[^\d.]/g, ""))} className="w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] tnum" /></label> : <span />}
              </div>
              {kind === "coupon" ? <label data-guide="promo-min-spend" className="text-[11px] text-muted block">{L("ซื้อครบขั้นต่ำ (บาท · ไม่ใส่ = ไม่มีขั้นต่ำ)", "Min. spend (฿ · empty = none)", "最低消费（฿ · 留空 = 无门槛）")}<input value={minSpend} inputMode="decimal" onChange={(e) => setMinSpend(e.target.value.replace(/[^\d.]/g, ""))} className="w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] tnum" placeholder="0" /></label> : null}
              {Number(dValue) > 0 ? <p className="text-[11.5px] text-muted">{L("ตัวอย่าง: ", "Example: ", "示例：")}{(() => { const base = kind === "coupon" ? Math.max(Number(minSpend) || 0, 1000) : 1000; const off = dType === "percent" ? Math.min(base * Number(dValue) / 100, Number(maxDisc) || Infinity) : Math.min(Number(dValue), base);
                return L(`ยอด ฿${formatInt(base)} → ลด ฿${formatInt(off)} เหลือ ฿${formatInt(base - off)}`, `฿${formatInt(base)} → ฿${formatInt(off)} off = ฿${formatInt(base - off)}`, `฿${formatInt(base)} → 减 ฿${formatInt(off)}`); })()}</p> : null}
              {dType === "percent" && Number(dValue) >= 100 ? <p className="text-[11.5px] text-danger">{L("ลดได้ไม่เกิน 99%", "Max 99%", "最多99%")}</p> : null}
            </Step>
            <Step n={kind === "line" ? 3 : 2} icon={<Ticket size={15} className="text-muted" />} title={kind === "coupon" ? L("รหัสคูปอง และใครใช้ได้", "Coupon code & who can use it", "券码与适用对象") : L("รหัสโปร และจำนวนสิทธิ์", "Promo code & limits", "代码与限制")}>
              <div data-guide="promo-code" className="flex items-end gap-2">
                <label className="text-[11px] text-muted flex-1">{kind === "coupon" ? L("รหัสคูปอง (ลูกค้าแจ้ง/พนักงานพิมพ์)", "Coupon code (typed at the till)", "券码") : L("รหัสโปร (ใช้ภายใน · พนักงานไม่ต้องพิมพ์)", "Promo code (internal · not typed)", "内部代码")}
                  <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 30))} className="w-full h-10 rounded-xl border border-line bg-surface px-3 text-[14px] font-mono font-semibold tracking-wider" /></label>
                <button onClick={() => setCode(genCode())} className="h-10 px-3 rounded-xl border border-line text-[12px]">{L("สุ่มใหม่", "Random", "随机")}</button>
              </div>
              <div data-guide="promo-limits" className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-muted">{L("ใครใช้ได้", "Who", "适用")}<select value={segment} onChange={(e) => setSegment(e.target.value)} className="w-full h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]">
                  {[["all", L("ทุกคน", "Everyone", "所有人")], ["new", L("ลูกค้าใหม่", "New customers", "新客户")], ["returning", L("ลูกค้าซื้อซ้ำ", "Returning", "复购")], ["vip", "VIP"], ["lost", L("ลูกค้าที่หายไป", "Lapsed", "流失")]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
                <label className="text-[11px] text-muted">{L("ใช้ได้รวม (ครั้ง)", "Total uses", "总次数")}<input value={quota} inputMode="numeric" onChange={(e) => setQuota(e.target.value.replace(/\D/g, ""))} placeholder={L("ไม่จำกัด", "Unlimited", "不限")} className="w-full h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px] tnum" /></label>
                <label className="text-[11px] text-muted">{L("ต่อลูกค้า 1 คน", "Per customer", "每人")}<input value={perCust} inputMode="numeric" onChange={(e) => setPerCust(e.target.value.replace(/\D/g, ""))} placeholder={L("ไม่จำกัด", "Unlimited", "不限")} className="w-full h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px] tnum" /></label>
              </div>
              {segment !== "all" || perCust ? <p className="text-[11px] text-muted">{L("จำกัดกลุ่มลูกค้า/ต่อคน = หน้าร้านต้องเลือกลูกค้าในบิลก่อนใช้", "Segment/per-customer limits require selecting the customer in the bill", "需先选择顾客")}</p> : null}
            </Step>
            <Step n={kind === "line" ? 4 : 3} icon={<CalendarClock size={15} className="text-muted" />} title={L("เมื่อไร / ที่ไหน", "When / where", "时间/门店")}>
              {whenWhere}
            </Step>
          </> : <>
          <Step n={1} icon={<ShoppingBag size={15} className="text-muted" />} title={L("ลูกค้าซื้ออะไร", "What does the customer buy?", "顾客购买什么")}>
            <div data-guide="promo-buy-scope" className="flex gap-2">{seg(!buyAll, () => setBuyAll(false), L("เฉพาะสินค้าที่เลือก", "Selected products", "指定商品"), L("ซื้อตัวใดตัวหนึ่งในรายการ", "Any one of the list", "列表中任一"))}{seg(buyAll, () => setBuyAll(true), L("สินค้าใดก็ได้", "Any product", "任意商品"), L("ทุกสินค้า (ตามแบรนด์/สาขาที่ตั้ง)", "Everything (within scope)", "范围内全部"))}</div>
            {!buyAll ? <>
              <div data-guide="promo-buy-search"><Picker placeholder={L("ค้นหาสินค้าที่ต้องซื้อ — ชื่อ / SKU", "Search the product to buy — name / SKU", "搜索购买商品")} onPick={(h) => setBuy((x) => (x.some((p) => p.product_id === h.id) ? x : [...x, { product_id: h.id, sku: h.sku, name: h.name, is_active: h.is_active, brand_id: h.brand_id }]))} /></div>
              <div className="space-y-1.5">{buy.map((p) => <ProdRow key={p.product_id} p={p} brandName={bn} onRemove={() => setBuy((x) => x.filter((y) => y.product_id !== p.product_id))} />)}</div>
            </> : null}
            <div data-guide="promo-buy-minqty" className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="text-muted">{L("ซื้อขั้นต่ำ", "Min. quantity", "最少")}</span>
              <span className="inline-flex items-center rounded-lg border border-line"><button onClick={() => setMinQty(String(Math.max(1, Number(minQty) - 1)))} className="h-8 w-8 grid place-items-center text-muted"><Minus size={13} /></button><span className="w-8 text-center tnum">{minQty}</span><button onClick={() => setMinQty(String(Number(minQty) + 1))} className="h-8 w-8 grid place-items-center text-muted"><Plus size={13} /></button></span>
              <span className="text-muted">{L("ชิ้น", "pcs", "件")}</span>
            </div>
          </Step>

          <Step n={2} icon={<Gift size={15} className="text-muted" />} title={L("แถมอะไร", "What's the gift?", "赠送什么")}>
            <div data-guide="promo-gift-search"><Picker placeholder={L("ค้นหาของแถม — ชื่อ / SKU (แถมข้ามแบรนด์ได้)", "Search the gift — name / SKU (any brand)", "搜索赠品")} onPick={(h) => setGifts((x) => (x.some((p) => p.product_id === h.id) ? x : [...x, { product_id: h.id, sku: h.sku, name: h.name, is_active: h.is_active, gift_qty: 1, brand_id: h.brand_id }]))} /></div>
            {gifts.length > 1 ? <div data-guide="promo-gift-mode" className="flex gap-2">{seg(!pickOne, () => setPickOne(false), L("ได้ทุกชิ้น", "Gets all of them", "全部赠送"), L("แถมทุกรายการพร้อมกัน", "All listed gifts together", "全部一起"))}{seg(pickOne, () => setPickOne(true), L("ได้ 1 ชิ้น", "Gets one", "赠送一件"), L("เรียงลำดับ: ตัวแรกหมด ใช้ตัวถัดไป · หน้าร้านเปลี่ยนได้", "In order: next one if out · store can switch", "按顺序：缺货用下一个"))}</div> : null}
            <div data-guide="promo-gift-list" className="space-y-1.5">
              {gifts.map((g, i) => { const st = stock[g.product_id]; return (
                <ProdRow key={g.product_id} p={g} brandName={bn} onRemove={() => setGifts((x) => x.filter((y) => y.product_id !== g.product_id))}>
                  {pickOne && gifts.length > 1 ? <span className="text-[10.5px] px-1.5 py-0.5 rounded-full bg-brand/10 text-brand shrink-0">{i === 0 ? L("ตัวหลัก", "first", "首选") : L(`สำรอง ${i}`, `backup ${i}`, `备选${i}`)}</span> : null}
                  <span className={`text-[10.5px] shrink-0 inline-flex items-center gap-1 ${st && st.qty > 0 ? "text-ok" : "text-danger"}`} title={L("ขายได้รวมทุกสาขา", "Sellable across branches", "各门店可售合计")}>
                    <Package size={11} />{st ? (st.qty > 0 ? L(`${formatInt(st.qty)} ชิ้น · ${st.branches} สาขา`, `${formatInt(st.qty)} · ${st.branches} br.`, `${formatInt(st.qty)}件`) : L("ไม่มีของ", "no stock", "无库存")) : "…"}</span>
                  <span className="inline-flex items-center rounded-lg border border-line shrink-0" title={L("จำนวนที่แถม", "Gift qty", "赠送数量")}>
                    <button onClick={() => setGifts((x) => x.map((y) => (y.product_id === g.product_id ? { ...y, gift_qty: Math.max(1, (y.gift_qty ?? 1) - 1) } : y)))} className="h-7 w-6 grid place-items-center text-muted"><Minus size={11} /></button>
                    <span className="w-6 text-center text-[12px] tnum">{g.gift_qty ?? 1}</span>
                    <button onClick={() => setGifts((x) => x.map((y) => (y.product_id === g.product_id ? { ...y, gift_qty: (y.gift_qty ?? 1) + 1 } : y)))} className="h-7 w-6 grid place-items-center text-muted"><Plus size={11} /></button></span>
                  {pickOne && gifts.length > 1 ? <span className="flex flex-col shrink-0">
                    <button disabled={!i} onClick={() => setGifts((x) => { const a = [...x]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; return a; })} className="text-muted hover:text-ink disabled:opacity-30"><ChevronUp size={13} /></button>
                    <button disabled={i === gifts.length - 1} onClick={() => setGifts((x) => { const a = [...x]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; return a; })} className="text-muted hover:text-ink disabled:opacity-30"><ChevronDown size={13} /></button></span> : null}
                </ProdRow>); })}
            </div>
            <div data-guide="promo-gift-per" className="flex gap-2">{seg(!perItem, () => setPerItem(false), L("แถม 1 ชุดต่อบิล", "1 set per bill", "每单一套"), L("ซื้อกี่ชิ้นก็ได้ 1 ชุด", "However many are bought", "无论购买多少"))}{seg(perItem, () => setPerItem(true), L("แถมทุกชิ้นที่ซื้อ", "One set per item", "每件一套"), L("ซื้อ 2 ได้ 2 ชุด", "Buy 2, get 2", "买2送2"))}</div>
            <label data-guide="promo-gift-skip" className="flex items-start gap-2 text-[12.5px] cursor-pointer"><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="mt-0.5 accent-[#132436]" />
              <span>{L("ถ้าของแถมหมด ยังขายสินค้าหลักได้", "If gifts run out, still allow the sale", "赠品缺货仍可销售")}<span className="block text-[11px] text-muted">{L("ไม่ติ๊ก = ของแถมหมดแล้วหน้าร้านชำระเงินไม่ได้จนกว่าจะเติมของ", "Unticked = stores can't check out until gifts are restocked", "不勾选=赠品缺货时无法结账")}</span></span></label>
          </Step>

          <Step n={3} icon={<CalendarClock size={15} className="text-muted" />} title={L("เมื่อไร / ที่ไหน", "When / where", "时间/门店")}>
            {whenWhere}
          </Step>
          </>}

          {kind ? <section data-guide="promo-name-active" className="card p-4 space-y-2">
            <label className="text-[11px] text-muted block">{L("ชื่อแคมเปญ (ตั้งให้อัตโนมัติ แก้ได้)", "Campaign name (auto, editable)", "活动名称")}
              <input value={name} onChange={(e) => { setName(e.target.value); setNameTouched(true); }} className="w-full h-9 rounded-xl border border-line bg-surface px-3 text-[13px]" /></label>
            <label className="flex items-center gap-2 text-[12.5px] cursor-pointer"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#132436]" />{L("เปิดใช้งานทันที", "Turn on now", "立即启用")}</label>
            {inactive.length ? <p className="text-[11.5px] text-warn inline-flex items-start gap-1"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{L(`มีสินค้ายังไม่เปิดขาย ${inactive.length} ตัว (${inactive.map(label).slice(0, 3).join(", ")}) — จะบันทึกเป็นแบบร่าง เปิดขายสินค้าก่อนที่ แท็บสินค้า › ตรวจและเปิดขาย`, `${inactive.length} product(s) not on sale — saved as draft; enable them first`, `有未上架商品，将保存为草稿`)}</p> : null}
          </section> : null}
          {kind ? <p className="rounded-xl bg-aqua/40 px-3 py-2 text-[12px] flex items-start gap-1.5"><Info size={13} className="mt-0.5 shrink-0 text-brand" /><span><b>{L("หน้าร้านใช้ยังไง: ", "At the store: ", "门店操作：")}</b>{kindHow(kind)}</span></p> : null}
        </div>

        {kind ? <div className="border-t border-line bg-surface px-5 py-3 space-y-2">
          <div data-guide="promo-summary" className="rounded-xl bg-brand/5 border border-brand/15 px-3 py-2 text-[12.5px]">
            <p className="font-semibold flex items-center gap-1.5"><CheckCircle2 size={14} className="text-brand" />{summary.line1}</p>
            <p className="ml-5">{summary.line2}</p>
            <p className="ml-5 text-[11.5px] text-muted">{summary.line3}</p>
          </div>
          {err ? <p className="text-[12px] text-danger">{err}</p> : null}
          <div className="flex items-center gap-2">
            <span className="mr-auto" />
            <button onClick={onClose} className="h-10 px-4 rounded-xl bg-surface2 text-[13px] text-muted">{L("ยกเลิก", "Cancel", "取消")}</button>
            <button data-guide="promo-save" disabled={!valid || busy} onClick={() => void save()} className="h-10 px-5 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy ? <Loader2 size={14} className="animate-spin" /> : kind === "gift" ? <Gift size={14} /> : kind === "line" ? <Tag size={14} /> : <Ticket size={14} />}{kind === "gift" ? L("บันทึกของแถม", "Save gift", "保存赠品") : kind === "line" ? L("บันทึกส่วนลดสินค้า", "Save product discount", "保存商品折扣") : L("บันทึกคูปอง", "Save coupon", "保存优惠券")}</button>
          </div>
        </div> : null}
      </div>
    </div>
  );
}
