"use client";
// =====================================================================
// ชิ้นส่วนร่วมของหน้าสต๊อก — สถานะ · แถบแยกยอด · ประโยคคำแนะนำ · ลิงก์ขอโอน · ประเภทการเคลื่อนไหว
//   ใช้ร่วมกัน: รายการสินค้า · แผงสินค้า · แดชบอร์ด · รายสาขา · สมุด (คำเดียวกัน ตัวเลขเดียวกันทุกที่)
// =====================================================================
import { useMemo } from "react";
import { ArrowRightLeft, CircleCheck, CircleSlash, EyeOff, Hourglass, Layers, PackageX, ShieldAlert, TrendingDown } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import type { StockProducts } from "@/lib/server/stock-products";
import { coverBucket, type BranchOut, type CoverBucket, type StockStatus } from "@/lib/stock-status";

export type Row = StockProducts["rows"][number];
export type ProductRef = { id: string; label: string };
export type ProductFilter = { q: string; status: StockStatus | "all"; brand: string; category: string; sort: "urgent" | "on_hand" | "sold" | "cover" | "age" | "value"; view: "table" | "cards"; cover: CoverBucket | ""; age: number };
export const PRODUCT_FILTER: ProductFilter = { q: "", status: "all", brand: "", category: "", sort: "urgent", view: "table", cover: "", age: -1 };
export const refOf = (r: { product_id: string; sku: string; name: string }): ProductRef => ({ id: r.product_id, label: `${r.sku} · ${r.name}` });

/** ผ่านตัวกรองไหม (ไม่รวมสถานะ) — ใช้ทั้งรายการและแถบบอกตัวกรอง ตัวเลขจึงตรงกันเสมอ */
export function matchProduct(r: Row, f: ProductFilter, branch: string) {
  return (!f.brand || r.brand === f.brand) && (!f.category || r.category === f.category) && (!f.cover || (r.status !== "idle" && coverBucket(r) === f.cover))
    && (f.age < 0 || r.branches.some((b) => (!branch || b.branch_id === branch) && (b.age?.[f.age] ?? 0) > 0))
    && f.q.trim().toLowerCase().split(/\s+/).filter(Boolean).every((x) => `${r.sku} ${r.name} ${r.brand} ${r.category}`.toLowerCase().includes(x));
}
export const matchStatus = (r: Row, f: ProductFilter) => (f.status === "all" ? r.status !== "idle" : r.status === f.status);

export const SEG = { available: "#2FA27B", reserved: "#8E7CC3", quarantine: "#D9A53B", held: "#94A3B8" };
/** สีกราฟ (ตรวจแล้วแยกออกสำหรับตาบอดสี): เข้า/สต๊อก = ม่วง · ออก/ขาย = ส้ม */
export const VIOLET = "#7B6CF0", ORANGE = "#C2702A";

/** ประเภทการเคลื่อนไหว → ชื่อ + สี (ใช้ทุกจุด) */
export function useMoveTypes() {
  const { L } = useI18n();
  return useMemo(() => ({
    sale: { label: L("ขาย", "Sale", "销售"), color: "#E26D5A" },
    return: { label: L("รับคืน", "Return", "退货"), color: "#2FA27B" },
    exchange_in: { label: L("เปลี่ยน (เข้า)", "Exchange in", "换货入"), color: "#3BB89A" },
    exchange_out: { label: L("เปลี่ยน (ออก)", "Exchange out", "换货出"), color: "#E89A6B" },
    receive: { label: L("รับเข้า", "Receive", "入库"), color: "#1F9D72" },
    transfer_in: { label: L("รับโอน", "Transfer in", "调入"), color: "#3A86C8" },
    transfer_out: { label: L("โอนออก", "Transfer out", "调出"), color: "#8E7CC3" },
    count_adjust: { label: L("ปรับตามนับ / JST", "Count / JST adjust", "盘点/JST调整"), color: "#D9A53B" },
    manual_adjust: { label: L("ปรับยอด", "Manual adjust", "手动调整"), color: "#B5843A" },
    damage: { label: L("ชำรุด / ตัดจำหน่าย", "Damage / write-off", "损坏"), color: "#C2410C" },
    claim_out: { label: L("ส่งเคลม", "Claim out", "送修"), color: "#9A6FB0" },
    claim_in: { label: L("รับเคลมคืน", "Claim in", "修回"), color: "#5B9BD5" },
    opening: { label: L("ยอดยกมา", "Opening", "期初"), color: "#94A3B8" },
  } as Record<string, { label: string; color: string }>), [L]);
}

export function useStatusMeta() {
  const { L } = useI18n();
  return useMemo(() => ({
    check: { label: L("ต้องตรวจสอบ", "Needs checking", "需核查"), hint: L("ยอดติดลบ · SN หรือสมุดไม่ตรงยอด", "Negative, or serials/ledger don't match", "负数或 SN/流水不符"), icon: ShieldAlert, tone: "text-danger", bg: "bg-danger/10" },
    out: { label: L("หมด", "Out of stock", "缺货"), hint: L("ไม่มีของพร้อมขายที่ไหนเลย", "Nothing sellable anywhere", "各店均无可售"), icon: PackageX, tone: "text-danger", bg: "bg-danger/10" },
    low: { label: L("ต้องสั่งเพิ่ม", "Reorder", "需补货"), hint: L("ใกล้หมด และของในสาขาอื่นไม่พอ", "Running low; other branches can't cover", "即将缺货且他店不足"), icon: TrendingDown, tone: "text-warn", bg: "bg-warn/[0.12]" },
    move: { label: L("ควรโอนช่วย", "Transfer", "建议调拨"), hint: L("บางสาขาขาด แต่สาขาอื่นมีเหลือ", "Short at a branch, spare at another", "部分门店缺、他店有余"), icon: ArrowRightLeft, tone: "text-brand", bg: "bg-brand/10" },
    blocked: { label: L("มีของ ยังไม่เปิดขาย", "Not on sale yet", "有货未开售"), hint: L("สินค้ายังปิดขายอยู่ หน้าร้านขายไม่ได้", "Product is inactive, stores can't sell it", "商品未启用，门店无法销售"), icon: EyeOff, tone: "text-warn", bg: "bg-warn/[0.12]" },
    aged: { label: L("ค้างสต๊อก", "Aged", "滞销"), hint: L("อยู่นานเกิน 90 วันและขายช้า", "Over 90 days and slow", "超90天且滞销"), icon: Hourglass, tone: "text-warn", bg: "bg-warn/[0.12]" },
    over: { label: L("มีมากเกิน", "Overstocked", "库存过多"), hint: L("พอขายเกิน 120 วัน", "Over 120 days of cover", "可售超120天"), icon: Layers, tone: "text-muted", bg: "bg-surface2" },
    nosale: { label: L("ยังไม่มียอดขาย", "No sales", "暂无销售"), hint: L("เปิดขายแล้ว แต่ไม่ขายในช่วงที่เลือก", "On sale but none sold in the period", "已开售但期内无销量"), icon: CircleSlash, tone: "text-muted", bg: "bg-surface2" },
    ok: { label: L("ปกติ", "Healthy", "正常"), hint: L("มีของพอขาย", "Enough stock", "库存充足"), icon: CircleCheck, tone: "text-ok", bg: "bg-ok/10" },
    idle: { label: L("ไม่มีของ · ไม่ได้ขาย", "Inactive, no stock", "无库存未销售"), hint: "", icon: CircleSlash, tone: "text-muted", bg: "bg-surface2" },
  }), [L]);
}

export const segs = (r: { on_hand: number; available: number; quarantine: number; held: number }) => {
  const a = Math.max(0, r.available), q = Math.max(0, r.quarantine), h = Math.max(0, r.held);
  return { available: a, reserved: Math.max(0, r.on_hand - a - q - h), quarantine: q, held: h };
};

export function StockBar({ r, className = "h-2" }: { r: Parameters<typeof segs>[0]; className?: string }) {
  const s = segs(r), t = s.available + s.reserved + s.quarantine + s.held;
  return <div className={`flex w-full gap-px rounded-full overflow-hidden bg-surface2 ${className}`}>{t > 0 ? (Object.keys(SEG) as (keyof typeof SEG)[]).map((k) => (s[k] > 0 ? <span key={k} style={{ width: `${(s[k] / t) * 100}%`, minWidth: 3, background: SEG[k] }} /> : null)) : null}</div>;
}
export function Spark({ v }: { v: number[] }) {
  const m = Math.max(...v);
  if (!m) return null;
  return <span className="inline-flex items-end gap-px h-5" aria-hidden>{v.map((x, i) => <span key={i} className={`w-[4px] rounded-sm ${x ? "bg-brand/70" : "bg-line"}`} style={{ height: x ? `${Math.max(20, (x / m) * 100)}%` : 2 }} />)}</span>;
}

export function StatusBadge({ s }: { s: StockStatus }) {
  const m = useStatusMeta()[s], I = m.icon;
  return <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${m.bg} ${m.tone}`}><I size={11} />{m.label}</span>;
}

/** ข้อความช่วงพอขาย / ช่วงอายุ */
export function useBuckets() {
  const { L } = useI18n();
  return useMemo(() => ({
    cover: { none: L("ไม่มีพร้อมขาย", "Nothing sellable", "无可售"), w1: L("ไม่ถึง 7 วัน", "Under 7 days", "不足7天"), m1: L("7–30 วัน", "7–30 days", "7–30天"), m2: L("30–60 วัน", "30–60 days", "30–60天"), m4: L("60–120 วัน", "60–120 days", "60–120天"), more: L("เกิน 120 วัน", "Over 120 days", "超120天"), nosale: L("ยังไม่มียอดขาย", "No sales yet", "暂无销售") } as Record<CoverBucket, string>,
    age: [L("ไม่เกิน 30 วัน", "Up to 30 days", "30天内"), L("31–60 วัน", "31–60 days", "31–60天"), L("61–90 วัน", "61–90 days", "61–90天"), L("91–180 วัน", "91–180 days", "91–180天"), L("เกิน 180 วัน", "Over 180 days", "超180天")],
  }), [L]);
}

/** ประโยคและลิงก์ที่ต้องรู้ชื่อสาขา · focus = กำลังดูสาขาเดียว */
export function useStockText(d: StockProducts | null, days: number, focus: string) {
  const { L, locale } = useI18n(), M = useStatusMeta();
  return useMemo(() => {
    const map = new Map((d?.branches ?? []).map((b) => [b.id, b]));
    const bc = (id: string | null) => (id ? map.get(id)?.code ?? "" : ""), bn = (id: string) => map.get(id)?.name ?? "";
    const day = (n: number) => (n >= 10 ? formatInt(Math.round(n)) : (Math.round(n * 10) / 10).toString());
    const dayT = (n: number) => L(`${day(n)} วัน`, `${day(n)}d`, `${day(n)}天`);
    const date = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—");
    const why = (b: BranchOut) => b.need_reason === "oversold" ? L(`จองเกินของ ${formatInt(-b.available)} ชิ้น`, `${formatInt(-b.available)} over-reserved`, `超预留 ${formatInt(-b.available)}`) : b.need_reason === "cover" ? L(`พอขายอีก ${day(b.cover ?? 0)} วัน`, `${day(b.cover ?? 0)} days left`, `可售 ${day(b.cover ?? 0)} 天`) : L(`ถึงจุดสั่งซื้อ (${b.reorder_point})`, `At reorder point (${b.reorder_point})`, `达补货点 (${b.reorder_point})`);
    const issue = (i: string) => ({ negative: L("ยอดติดลบ", "Negative stock", "负库存"), serial: L("จำนวน SN ไม่เท่ายอดคงเหลือ", "Serial count ≠ on hand", "SN 数量与库存不符"), ledger: L("สมุดเข้า-ออกไม่ตรงยอด", "Ledger ≠ on hand", "流水与库存不符") } as Record<string, string>)[i];
    const own = (r: Row) => (focus ? r.branches.filter((b) => b.branch_id === focus) : r.branches);
    /** สาขาที่ควรรับโอนของสินค้านี้ (ดูสาขาเดียว: รวมกรณีสาขานี้เป็นต้นทางช่วยสาขาอื่น) */
    const target = (r: Row) => own(r).find((b) => b.need > 0 && b.from) ?? (focus ? r.branches.find((b) => b.from === focus && b.from_qty > 0) : undefined);
    const moveUrl = (r: Row, b: BranchOut) => `/admin/transfers?request=1&to=${b.branch_id}${b.from ? `&from=${b.from}` : ""}&product=${r.product_id}&qty=${Math.max(1, Math.round(b.from_qty || b.need))}`;
    /** ประโยคเดียว: เพราะอะไร + ควรทำอะไร */
    const advise = (r: Row): string => {
      const bs = own(r), n = bs.find((b) => b.need > 0), at = (id: string) => (focus ? "" : `${bc(id)} `);
      if (r.status === "check") { const b = bs.find((x) => x.issues.length); return b ? `${at(b.branch_id)}${b.issues.map(issue).join(" · ")}${b.issues.includes("serial") ? ` (SN ${formatInt(b.serials ?? 0)} / ${formatInt(b.on_hand)})` : ""}` : ""; }
      if (n) return n.from ? L(`${at(n.branch_id)}${why(n)} → โอนจาก ${bc(n.from)} ${formatInt(n.from_qty)} ชิ้น`, `${at(n.branch_id)}${why(n)} → move ${formatInt(n.from_qty)} from ${bc(n.from)}`, `${at(n.branch_id)}${why(n)} → 从 ${bc(n.from)} 调 ${formatInt(n.from_qty)}`) : L(`${at(n.branch_id)}${why(n)} → สั่งเพิ่ม ${formatInt(r.need)} ชิ้น`, `${at(n.branch_id)}${why(n)} → order ${formatInt(r.need)}`, `${at(n.branch_id)}${why(n)} → 补 ${formatInt(r.need)}`);
      const give = focus ? r.branches.find((b) => b.from === focus && b.from_qty > 0) : undefined;
      if (give) return L(`มีเหลือ → ช่วย ${bc(give.branch_id)} ได้ ${formatInt(give.from_qty)} ชิ้น`, `Spare → can send ${formatInt(give.from_qty)} to ${bc(give.branch_id)}`, `有余 → 可调 ${formatInt(give.from_qty)} 至 ${bc(give.branch_id)}`);
      if (r.status === "blocked") return r.price > 0 ? L("ตรวจข้อมูลแล้วเปิดขาย", "Review and activate", "核对后开售") : L("ยังไม่มีราคา → ตั้งราคาแล้วเปิดขาย", "No price → set one and activate", "未定价 → 定价后开售");
      if (r.status === "aged") return L(`อยู่มา ${r.oldest_days} วัน → ทำโปรหรือย้ายสาขา`, `${r.oldest_days} days old → promote or move`, `已 ${r.oldest_days} 天 → 促销或调拨`);
      if (r.status === "over") return L(`พอขายอีก ${day(r.cover!)} วัน → ชะลอการสั่ง`, `${day(r.cover!)} days of cover → pause ordering`, `可售 ${day(r.cover!)} 天 → 暂缓订货`);
      if (r.status === "nosale") return r.available <= 0 ? L("ของทั้งหมดติดจอง/พักตรวจ", "All reserved or in quarantine", "全部预留或待检") : L(`ไม่มียอดขายใน ${days} วัน`, `No sales in ${days} days`, `${days} 天无销售`);
      if (r.status === "out") return L("ไม่มีของพร้อมขาย → สั่งเพิ่ม", "Nothing sellable → order more", "无可售 → 补货");
      return r.cover != null ? L(`พอขายอีก ${day(r.cover)} วัน`, `${day(r.cover)} days of cover`, `可售 ${day(r.cover)} 天`) : "";
    };
    const barTip = (r: Parameters<typeof segs>[0]) => { const s = segs(r); return [`${L("พร้อมขาย", "Available", "可售")} ${formatInt(s.available)}`, `${L("จอง", "Reserved", "预留")} ${formatInt(s.reserved)}`, `${L("พักตรวจ", "Quarantine", "待检")} ${formatInt(s.quarantine)}`, `${L("กันไว้", "Held", "锁定")} ${formatInt(s.held)}`].join(" · "); };
    return { M, bc, bn, day, dayT, date, why, issue, own, target, moveUrl, advise, barTip };
  }, [d, days, focus, L, locale, M]);
}
