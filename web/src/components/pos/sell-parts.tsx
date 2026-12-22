"use client";
// ชิ้นส่วนหน้าขาย (/pos/sell): การ์ด/แถวสินค้า · แถบหยิบเร็ว · สิ่งที่ต้องทำก่อนรับเงิน · วิธีส่งมอบ · ตะกร้าว่าง
//   แสดงผลอย่างเดียว — ตรรกะการขายทั้งหมดอยู่ใน app/pos/sell/page.tsx
import { AlertTriangle, Barcode, ChevronRight, Clock3, Gift, Minus, PauseCircle, Plus, ScanLine, ShoppingBag, Tag, Zap } from "lucide-react";
import { SkuImage } from "@/components/sku-image";
import { formatTHB } from "@/lib/money";
import { useL } from "@/lib/i18n/provider";
import type { HeldBill } from "@/lib/offline/db";
import type { Product } from "@/lib/types";

/** ข้อมูลที่หน้าขายคิดให้แล้วต่อสินค้า 1 ตัว */
export type SellItem = {
  p: Product;
  name: string;
  brand?: string;
  price: number;
  /** ราคาหลัก (ขีดฆ่า) เมื่อเป็นราคาช่วงเวลา */
  listPrice?: number;
  priceNote?: string;
  qty: number;
  state: "ok" | "low" | "out" | "blocked" | "nostock";
  blockedWhy?: string;
  condition?: string | null;
  conditionUnsure?: boolean;
  promo: boolean;
  inCart: number;
};

function Price({ i, big }: { i: SellItem; big?: boolean }) {
  const L = useL();
  if (i.price <= 0) return <span className="text-[11.5px] font-semibold text-warn">{L("ยังไม่ตั้งราคา", "No price yet", "尚未定价")}</span>;
  return (
    <span className="tnum leading-tight whitespace-nowrap" title={i.priceNote}>
      <span className={`${big ? "text-[16px]" : "text-[15px]"} font-bold ${i.listPrice ? "text-danger" : "text-ink"}`}>{formatTHB(i.price, false)}</span>
      {i.listPrice ? <span className="ml-1 text-[10.5px] text-muted line-through">{formatTHB(i.listPrice, false)}</span> : null}
    </span>
  );
}

function StockText({ i }: { i: SellItem }) {
  const L = useL();
  if (i.state === "nostock") return null;
  if (i.state === "blocked") return <span title={i.blockedWhy} className="shrink-0 text-[10.5px] font-semibold text-surface bg-ink rounded-md px-1.5 py-0.5">{L("ระงับขาย", "Blocked", "停售")}</span>;
  if (i.state === "out") return <span className="shrink-0 text-[10.5px] font-semibold text-danger bg-danger/10 rounded-md px-1.5 py-0.5">{L("หมด", "Out", "缺货")}</span>;
  if (i.state === "low") return <span className="shrink-0 text-[10.5px] font-semibold text-warn bg-warn/10 rounded-md px-1.5 py-0.5 tnum inline-flex items-center gap-0.5"><AlertTriangle size={9} />{L("เหลือ", "Left", "剩")} {i.qty}</span>;
  return <span className="shrink-0 text-[11px] text-muted tnum">{L("เหลือ", "Left", "剩")} {i.qty.toLocaleString()}</span>;
}

const condTone = (p: Product) => (p.unit_condition === "display" ? "bg-[#7950D8] text-white" : p.unit_condition === "damaged" ? "bg-danger text-white" : "bg-ink text-surface");

function CondBadge({ i }: { i: SellItem }) {
  const L = useL();
  if (!i.condition) return null;
  return <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-md ${condTone(i.p)}`} title={i.conditionUnsure ? L("อ่านจากรหัสสินค้า ยังไม่ยืนยันใน Dataverse", "Read from SKU code, not yet confirmed in Dataverse", "由编码判断，尚未在 Dataverse 确认") : undefined}>{i.condition}{i.conditionUnsure ? "*" : ""}</span>;
}

const pendingNote = (L: ReturnType<typeof useL>) => L("รอตรวจข้อมูล · ขายก่อนเท่านั้น", "Pending review · sell-now only", "待审核资料 · 仅限先售");

export function ProductCard({ i, active, onAdd }: { i: SellItem; active?: boolean; onAdd: () => void }) {
  const L = useL();
  const dim = i.state === "out" || i.state === "blocked";
  return (
    <button type="button" onClick={onAdd} data-sell-active={active || undefined}
      className={`group relative text-left rounded-2xl border bg-surface p-2 flex flex-col transition-[box-shadow,border-color,transform] active:scale-[0.985] hover:shadow-card ${active ? "border-brand ring-2 ring-brand/30" : i.inCart ? "border-brand/50" : "border-line hover:border-brand/40"}`}>
      <div className="relative rounded-xl aspect-[4/3] overflow-hidden bg-white">
        <SkuImage sku={i.p.sku} src={i.p.image_url} alt={i.name} iconSize={26} fit="contain" className={`w-full h-full ${dim ? "opacity-45 grayscale" : ""}`} />
        <span className="absolute top-1.5 left-1.5 flex flex-col items-start gap-1">
          {i.promo ? <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-brand text-brandInk inline-flex items-center gap-0.5"><Tag size={9} />{L("โปร", "Promo", "促销")}</span> : null}
          <CondBadge i={i} />
        </span>
        {i.inCart ? (
          <span className="absolute top-1.5 right-1.5 h-6 min-w-6 px-1.5 grid place-items-center rounded-full bg-brand text-brandInk text-[11.5px] font-bold tnum" aria-label={L(`อยู่ในตะกร้า ${i.inCart}`, `${i.inCart} in cart`, `购物车中 ${i.inCart}`)}>{i.inCart}</span>
        ) : !dim ? (
          <span className="absolute top-1.5 right-1.5 h-6 w-6 grid place-items-center rounded-full bg-ink text-surface opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden><Plus size={14} /></span>
        ) : null}
      </div>
      {i.brand ? <span className="mt-1.5 px-0.5 text-[10px] font-semibold text-brand truncate" translate="no">{i.brand}</span> : null}
      <span className={`px-0.5 text-[12.5px] font-medium leading-snug line-clamp-2 min-h-[2.1rem] ${i.brand ? "" : "mt-1.5"}`} translate="no" title={i.name}>{i.name}</span>
      <span className="px-0.5 mt-0.5 flex items-center gap-1 text-[10.5px] text-muted min-w-0">
        {i.p.sku !== i.name ? <span className="truncate font-mono" translate="no">{i.p.sku}</span> : null}
        {i.p.track_serial ? <span className="shrink-0" title={L("ต้องใส่ SN ก่อนรับเงิน", "Needs an SN before payment", "收款前需录入 SN")}><Barcode size={11} /></span> : null}
      </span>
      {!i.p.is_active ? <span className="px-0.5 text-[10px] text-warn">{pendingNote(L)}</span> : null}
      <span className="px-0.5 mt-auto pt-1.5 flex items-center justify-between gap-1 flex-wrap"><Price i={i} /><StockText i={i} /></span>
    </button>
  );
}

export function ProductRow({ i, active, onAdd }: { i: SellItem; active?: boolean; onAdd: () => void }) {
  const L = useL();
  const dim = i.state === "out" || i.state === "blocked";
  return (
    <button type="button" onClick={onAdd} data-sell-active={active || undefined}
      className={`w-full text-left flex items-center gap-3 px-2.5 py-2 transition-colors ${active ? "bg-brand/10" : "hover:bg-surface2/70"}`}>
      <SkuImage sku={i.p.sku} src={i.p.image_url} iconSize={16} fit="contain" className={`h-11 w-11 rounded-lg border border-line shrink-0 ${dim ? "opacity-45 grayscale" : ""}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium truncate" translate="no">{i.name}</span>
        <span className="flex items-center gap-1.5 text-[11px] text-muted min-w-0">
          {i.brand ? <span className="font-semibold text-brand shrink-0" translate="no">{i.brand}</span> : null}
          {i.p.sku !== i.name ? <span className="font-mono truncate" translate="no">{i.p.sku}</span> : null}
          {i.p.track_serial ? <Barcode size={11} className="shrink-0" aria-label={L("ต้องใส่ SN", "Needs SN", "需 SN")} /> : null}
          {i.promo ? <span className="shrink-0 text-brand font-semibold">{L("โปร", "Promo", "促销")}</span> : null}
          <CondBadge i={i} />
          {!i.p.is_active ? <span className="shrink-0 text-warn">{pendingNote(L)}</span> : null}
        </span>
      </span>
      <StockText i={i} />
      <span className="w-[104px] text-right shrink-0"><Price i={i} big /></span>
      <span className={`h-7 min-w-7 px-1.5 grid place-items-center rounded-full text-[12px] font-bold tnum shrink-0 ${i.inCart ? "bg-brand text-brandInk" : "bg-surface2 text-muted"}`}>{i.inCart || <Plus size={14} />}</span>
    </button>
  );
}

/** แถบหยิบเร็ว: ขายบ่อยที่สาขานี้ หรือ มักซื้อคู่กับของในตะกร้า */
export function QuickStrip({ title, hint, icon, items, onAdd }: { title: string; hint?: string; icon: "hot" | "pair"; items: SellItem[]; onAdd: (p: Product) => void }) {
  if (!items.length) return null;
  return (
    <div data-guide="pos-quick-picks" className="mb-3">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold mb-1.5">
        {icon === "pair" ? <Gift size={13} className="text-brand" /> : <Zap size={13} className="text-brand" />}{title}
        {hint ? <span className="font-normal text-muted truncate">{hint}</span> : null}
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-0.5 px-0.5">
        {items.map((i) => (
          <button key={i.p.id} type="button" onClick={() => onAdd(i.p)}
            className="shrink-0 w-[212px] flex items-center gap-2 rounded-xl border border-line bg-surface p-1.5 pr-2.5 text-left hover:border-brand/40 active:scale-[0.985] transition">
            <SkuImage sku={i.p.sku} src={i.p.image_url} iconSize={14} fit="contain" className="h-10 w-10 rounded-lg shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-medium truncate" translate="no" title={i.name}>{i.name}</span>
              <span className="flex items-center justify-between gap-1"><Price i={i} />{i.inCart ? <span className="text-[11px] font-bold text-brand tnum">×{i.inCart}</span> : null}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export type TodoItem = { key: string; tone: "danger" | "warn" | "tip"; text: string; onClick?: () => void };

/** สิ่งที่ต้องทำก่อนรับเงิน — กดแล้วพาไปแก้ตรงจุด */
export function CheckoutTodos({ items }: { items: TodoItem[] }) {
  if (!items.length) return null;
  const tone = { danger: "bg-danger/10 text-danger", warn: "bg-warn/10 text-warn", tip: "bg-brand/10 text-brand" } as const;
  return (
    <ul data-guide="pos-todos" className="space-y-1">
      {items.map((x) => (
        <li key={x.key}>
          <button type="button" onClick={x.onClick} disabled={!x.onClick}
            className={`w-full min-h-8 rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-left text-[12px] font-medium disabled:cursor-default ${tone[x.tone]}`}>
            {x.tone === "tip" ? <Tag size={13} className="shrink-0" /> : <AlertTriangle size={13} className="shrink-0" />}
            <span className="flex-1 min-w-0">{x.text}</span>
            {x.onClick ? <ChevronRight size={14} className="shrink-0 opacity-70" /> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** ตะกร้าว่าง: บอกวิธีเริ่ม + เรียกบิลที่พักไว้ต่อได้ทันที */
export function CartStart({ holds, onResume, onFocusSearch }: { holds: HeldBill[]; onResume: (h: HeldBill) => void; onFocusSearch: () => void }) {
  const L = useL();
  const ago = (iso: string) => {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 60 ? L(`${m} นาทีที่แล้ว`, `${m} min ago`, `${m} 分钟前`) : m < 1440 ? L(`${Math.floor(m / 60)} ชม.ที่แล้ว`, `${Math.floor(m / 60)} h ago`, `${Math.floor(m / 60)} 小时前`) : L(`${Math.floor(m / 1440)} วันที่แล้ว`, `${Math.floor(m / 1440)} d ago`, `${Math.floor(m / 1440)} 天前`);
  };
  return (
    <div className="px-4 py-6">
      <div className="text-center">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-brand/10 text-brand grid place-items-center"><ShoppingBag size={22} /></span>
        <p className="mt-2.5 text-[14px] font-semibold">{L("พร้อมเปิดบิลใหม่", "Ready for a new bill", "可以开新单")}</p>
        <p className="mt-0.5 text-[12px] text-muted">{L("สแกนบาร์โค้ดหรือ SN หรือแตะสินค้าทางซ้าย", "Scan a barcode or SN, or tap a product", "扫描条码或 SN，或点选商品")}</p>
        <button type="button" onClick={onFocusSearch} className="mt-3 h-9 px-3.5 rounded-xl border border-line text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:border-brand/40 hover:text-brand"><ScanLine size={14} />{L("สแกน / ค้นหา", "Scan / search", "扫描 / 搜索")}</button>
      </div>
      {holds.length ? (
        <div className="mt-6">
          <p className="text-[12px] font-semibold flex items-center gap-1.5 mb-1.5"><PauseCircle size={13} className="text-warn" />{L("บิลที่พักไว้", "Bills on hold", "挂单")} <span className="text-muted font-normal tnum">{holds.length}</span></p>
          <ul className="rounded-xl border border-line divide-y divide-line overflow-hidden">
            {holds.slice(0, 4).map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => onResume(h)} className="w-full px-3 py-2 flex items-center gap-2 text-left hover:bg-surface2/70">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium truncate">{h.label}</span>
                    <span className="text-[11px] text-muted flex items-center gap-1"><Clock3 size={10} />{ago(h.created_at)}</span>
                  </span>
                  <span className="text-[12px] font-semibold text-brand shrink-0">{L("ขายต่อ", "Resume", "继续")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export type GiftRow = { lineId: string; sku: string; image?: string | null; name: string; qty: number; /** สิทธิ์เต็ม */ entitled: number; /** ปรับจำนวนที่ให้จริง (0 = ไม่รับ) — ไม่มีสิทธิ์ = ไม่ส่ง */ onQty?: (n: number) => void; campaign?: string; short: boolean; serial?: { have: number; onOpen: () => void };
  choice?: { value: string; options: { id: string; label: string; disabled: boolean }[]; onChange: (id: string) => void } };

/** ของแถมจากแคมเปญ: รวมเป็นกลุ่มเดียวใต้สินค้าที่ขาย (ย่อไว้ กดดูรายการ) — บอกทันทีว่าตัวไหนของไม่พอ */
export function GiftGroup({ rows, open, onToggle, onDropShort }: { rows: GiftRow[]; open: boolean; onToggle: () => void; onDropShort?: () => void }) {
  const L = useL();
  if (!rows.length) return null;
  const short = rows.filter((r) => r.short).length, units = rows.reduce((n, r) => n + r.qty, 0), left = rows.reduce((n, r) => n + r.entitled - r.qty, 0);
  return (
    <div data-guide="pos-gift-group" className="mx-4 my-3 rounded-xl border border-line overflow-hidden">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full min-h-11 px-3 py-1.5 flex items-center gap-2 text-left bg-surface2/60 hover:bg-surface2">
        <Gift size={15} className="shrink-0 text-brand" />
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] font-semibold">{L(`ของแถมจากแคมเปญ ${units} ชิ้น`, `${units} campaign gift(s)`, `活动赠品 ${units} 件`)}</span>
          {short ? <span className="block text-[11.5px] text-danger">{L(`ของไม่พอ ${short} รายการ`, `${short} short on stock`, `${short} 项库存不足`)}</span>
            : left ? <span className="block text-[11.5px] text-muted">{L(`ไม่ได้ให้ ${left} ชิ้น — บันทึกไว้กับบิล`, `${left} not given — noted on the bill`, `未给 ${left} 件 — 已记录在单据`)}</span>
            : <span className="block text-[11.5px] text-muted">{L("ระบบใส่ให้เอง ไม่คิดเงิน", "Added automatically, free", "系统自动添加，免费")}</span>}
        </span>
        <ChevronRight size={16} className={`shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {short && onDropShort ? (
        <button type="button" data-guide="pos-gift-drop" onClick={onDropShort} className="w-full min-h-9 px-3 border-t border-line text-left text-[12.5px] font-semibold text-danger hover:bg-danger/5">{L("เอาของแถมที่ไม่พอออก แล้วขายต่อ", "Remove the short gifts and continue", "移除不足的赠品并继续")}</button>
      ) : null}
      {open ? (
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((r) => (
            <li key={r.lineId} className="px-3 py-2 flex items-start gap-2">
              <SkuImage sku={r.sku} src={r.image} iconSize={13} fit="contain" className={`h-8 w-8 rounded-md border border-line shrink-0 ${r.qty ? "" : "opacity-40 grayscale"}`} />
              <span className="min-w-0 flex-1">
                <span className={`block text-[12px] font-medium truncate ${r.qty ? "" : "text-muted line-through"}`} translate="no" title={r.name}>{r.name}</span>
                {r.campaign ? <span className="block text-[11px] text-muted truncate" title={r.campaign}>{r.campaign}</span> : null}
                {r.choice ? (
                  <select aria-label={L("เปลี่ยนของแถม", "Change gift", "更换赠品")} value={r.choice.value} onChange={(e) => r.choice!.onChange(e.target.value)} className="mt-1 h-8 w-full rounded-lg border border-line bg-surface text-[12px] px-1.5 text-ink">
                    {r.choice.options.map((o) => <option key={o.id} value={o.id} disabled={o.disabled}>{o.label}</option>)}
                  </select>
                ) : null}
              </span>
              {r.serial ? <button type="button" onClick={r.serial.onOpen} className={`shrink-0 h-7 px-2 rounded-lg text-[11px] font-medium ${r.serial.have === r.qty ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>SN {r.serial.have}/{r.qty}</button> : null}
              {r.short ? <span className="shrink-0 mt-0.5 text-[10.5px] font-semibold text-danger bg-danger/10 rounded-md px-1.5 py-0.5">{L("ของไม่พอ", "Short", "不足")}</span> : null}
              {r.onQty ? (r.qty ? (
                <span className="shrink-0 flex items-center rounded-lg border border-line">
                  <button type="button" onClick={() => r.onQty!(r.qty - 1)} aria-label={L(`ลดของแถม ${r.name}`, `Reduce gift ${r.name}`, `减少赠品 ${r.name}`)} className="h-8 w-7 grid place-items-center text-muted hover:text-danger"><Minus size={12} /></button>
                  <span className="min-w-5 text-center text-[12px] font-semibold tnum">{r.qty}</span>
                  <button type="button" onClick={() => r.onQty!(r.qty + 1)} disabled={r.qty >= r.entitled} title={r.qty >= r.entitled ? L("ครบสิทธิ์แล้ว", "Full entitlement", "已达上限") : undefined} aria-label={L(`เพิ่มของแถม ${r.name}`, `Add gift ${r.name}`, `增加赠品 ${r.name}`)} className="h-8 w-7 grid place-items-center text-muted hover:text-ink disabled:opacity-30"><Plus size={12} /></button>
                </span>
              ) : <button type="button" onClick={() => r.onQty!(r.entitled)} className="shrink-0 h-8 px-2.5 rounded-lg border border-line text-[12px] font-semibold text-brand hover:border-brand/40">{L("ใส่กลับ", "Add back", "放回")}</button>)
                : <span className="shrink-0 mt-0.5 text-[12px] font-semibold tnum">×{r.qty}</span>}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
