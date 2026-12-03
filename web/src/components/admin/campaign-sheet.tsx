"use client";
// =====================================================================
// แคมเปญ / ของแถม — ตารางแบบ Excel (มาตรฐานเดียวกับหน้าอื่น)
//   แถบมุมมอง (บันทึก/แชร์) ติดหัวตาราง · คลิกหัวคอลัมน์ = กรอง/เรียง/ซ่อน/ปรับกว้าง · คลิกขวาแถว = เมนูทำงาน · ดาวน์โหลด Excel
//   ค้นหา + ตัวกรองด่วน (ประเภท/สถานะ) · ดับเบิลคลิกแถว = แก้ไข
// =====================================================================
import { useMemo, useState } from "react";
import { Search, Download, Gift, Tag, Ticket, Pencil, Copy, Power, BarChart3, TrendingUp, Archive, Columns3, FilterX, Wand2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SheetViewTabs } from "@/components/admin/sheet-view-tabs";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";

type Ref = { product_id: string | null; sku: string; name: string | null; gift_qty?: number; gift_group?: string | null };
export type SheetCampaign = {
  id: string; name: string; code: string | null; promo_type: string; is_automatic: boolean; active: boolean;
  discount_type: string; discount_value: number; max_discount: number | null; min_spend: number; eligible_scope: string; eligible_min_qty: number | null;
  starts_at: string | null; ends_at: string | null; days_of_week?: number[]; time_from?: string | null; time_to?: string | null;
  brand_ids: string[]; branch_ids: string[]; channels: string[]; usage_limit: number | null; per_customer_limit: number | null;
  gift_mode: string | null; gift_allow_skip?: boolean; eligible_products: Ref[]; gift_products: Ref[]; cover_url: string | null;
  uses: number; discount_total: number; revenue: number; customers: number;
};
type Col = { key: string; label: string; w: number; type: ColType; right?: boolean; tone: string };
const DAYS_TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LS = "campaign_sheet.hidden";

export function CampaignSheet({ items, brandName, onEdit, onGift, onDuplicate, onToggle, onArchive, onReport, onUsage }: {
  items: SheetCampaign[]; brandName: (id: string) => string;
  onEdit: (c: SheetCampaign) => void; onGift: (c: SheetCampaign) => void; onDuplicate: (c: SheetCampaign) => void; onToggle: (c: SheetCampaign) => void;
  onArchive: (c: SheetCampaign) => void; onReport: (id: string) => void; onUsage: (id: string) => void;
}) {
  const { L, locale } = useI18n();
  const [q, setQ] = useState(""), [kind, setKind] = useState(""), [state, setState] = useState("");
  const [colFilters, setColFilters] = useState<ColFilters>({}), [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch { return []; } });
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null), [ctx, setCtx] = useState<{ x: number; y: number; c: SheetCampaign } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const saveHidden = (h: string[]) => { setHidden(h); try { localStorage.setItem(LS, JSON.stringify(h)); } catch { /* ไม่มีที่เก็บ */ } };

  const today = new Date().toISOString().slice(0, 10);
  const status = (c: SheetCampaign) => !c.active ? "off" : c.ends_at && c.ends_at < today ? "ended" : c.starts_at && c.starts_at > today ? "upcoming" : "live";
  const statusLabel = (s: string) => ({ live: L("กำลังใช้", "Live", "进行中"), upcoming: L("ตั้งเวลาไว้", "Scheduled", "已排期"), ended: L("หมดอายุ", "Ended", "已结束"), off: L("ปิดอยู่", "Off", "已停用") }[s] ?? s);
  const kindOf = (c: SheetCampaign) => c.promo_type === "gift" ? "gift" : c.is_automatic ? "auto" : "coupon";
  const kindLabel = (k: string) => ({ gift: L("ของแถม", "Gift", "赠品"), auto: L("ส่วนลดอัตโนมัติ", "Auto discount", "自动折扣"), coupon: L("คูปอง", "Coupon", "优惠券") }[k] ?? k);
  const days = (c: SheetCampaign) => (c.days_of_week?.length ? c.days_of_week.map((d) => (locale === "th" ? DAYS_TH : DAYS_EN)[d]).join(" ") : "");
  const time = (c: SheetCampaign) => (c.time_from || c.time_to ? `${(c.time_from ?? "00:00").slice(0, 5)}–${(c.time_to ?? "24:00").slice(0, 5)}` : "");
  const benefit = (c: SheetCampaign) => c.promo_type === "gift" ? L(`แถม ${c.gift_products.length} รายการ`, `${c.gift_products.length} gift(s)`, `赠 ${c.gift_products.length}`)
    : c.discount_type === "percent" ? L(`ลด ${c.discount_value}%`, `${c.discount_value}% off`, `减 ${c.discount_value}%`) + (c.max_discount ? ` (≤${formatTHB(c.max_discount, false)})` : "") : L(`ลด ${formatTHB(c.discount_value, false)}`, `${formatTHB(c.discount_value, false)} off`, `减 ${formatTHB(c.discount_value, false)}`);
  const giftText = (c: SheetCampaign) => {
    const fixed = c.gift_products.filter((g) => !g.gift_group), pick = c.gift_products.filter((g) => g.gift_group);
    return [...fixed.map((g) => `${g.name ?? g.sku}×${g.gift_qty ?? 1}`), ...(pick.length ? [`${L("เลือก 1:", "pick 1:", "选1:")} ${pick.map((g) => g.name ?? g.sku).join(" / ")}`] : [])].join(" · ");
  };
  const buyText = (c: SheetCampaign) => c.eligible_scope === "all" ? (c.brand_ids.length ? `${L("ทุกสินค้า", "All products", "全部商品")} · ${c.brand_ids.map(brandName).join(", ")}` : L("ทุกสินค้า", "All products", "全部商品"))
    : c.eligible_products.map((p) => p.name ?? p.sku).join(", ");

  const cols: Col[] = useMemo(() => [
    { key: "name", label: L("ชื่อแคมเปญ", "Campaign", "活动"), w: 220, type: "text", tone: "bg-brand text-white" },
    { key: "kind", label: L("ประเภท", "Type", "类型"), w: 120, type: "text", tone: "bg-brand text-white" },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 100, type: "text", tone: "bg-brand text-white" },
    { key: "buy", label: L("ซื้อสินค้า", "Buy", "购买"), w: 230, type: "text", tone: "bg-peach text-[#7A3B22]" },
    { key: "gift", label: L("ของแถม", "Gifts", "赠品"), w: 260, type: "text", tone: "bg-sky-300 text-ink" },
    { key: "benefit", label: L("สิทธิ์", "Benefit", "权益"), w: 130, type: "text", tone: "bg-sky-300 text-ink" },
    { key: "cond", label: L("เงื่อนไข", "Conditions", "条件"), w: 150, type: "text", tone: "bg-peach text-[#7A3B22]" },
    { key: "start", label: L("เริ่ม", "Starts", "开始"), w: 95, type: "date", tone: "bg-aqua text-brand" },
    { key: "end", label: L("สิ้นสุด", "Ends", "结束"), w: 95, type: "date", tone: "bg-aqua text-brand" },
    { key: "days", label: L("วัน", "Days", "星期"), w: 110, type: "text", tone: "bg-aqua text-brand" },
    { key: "time", label: L("เวลา", "Time", "时间"), w: 95, type: "text", tone: "bg-aqua text-brand" },
    { key: "scope", label: L("สาขา", "Branches", "门店"), w: 100, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "uses", label: L("ใช้แล้ว", "Uses", "使用"), w: 85, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "limit", label: L("โควตา", "Quota", "配额"), w: 80, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "customers", label: L("ลูกค้า", "Customers", "客户"), w: 85, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "discount", label: L("ส่วนลดรวม", "Discount", "折扣"), w: 110, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "revenue", label: L("ยอดขายที่เกิด", "Revenue", "销售额"), w: 120, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
  ], [L]);
  const typeOf = (k: string): ColType => cols.find((c) => c.key === k)?.type ?? "text";
  const text = (c: SheetCampaign, k: string): string => {
    switch (k) {
      case "name": return c.name; case "kind": return kindLabel(kindOf(c)) + (c.code ? ` · ${c.code}` : ""); case "status": return statusLabel(status(c));
      case "buy": return buyText(c); case "gift": return c.promo_type === "gift" ? giftText(c) : ""; case "benefit": return benefit(c);
      case "cond": return [c.eligible_min_qty ? L(`ซื้อ ≥ ${c.eligible_min_qty} ชิ้น`, `≥ ${c.eligible_min_qty} pcs`, `≥${c.eligible_min_qty}件`) : "", c.min_spend > 0 ? L(`ยอด ≥ ${formatTHB(c.min_spend, false)}`, `spend ≥ ${formatTHB(c.min_spend, false)}`, `≥${formatTHB(c.min_spend, false)}`) : ""].filter(Boolean).join(" · ");
      case "start": return c.starts_at ?? ""; case "end": return c.ends_at ?? ""; case "days": return days(c); case "time": return time(c);
      case "scope": return c.branch_ids.length ? L(`${c.branch_ids.length} สาขา`, `${c.branch_ids.length} branches`, `${c.branch_ids.length} 店`) : L("ทุกสาขา", "All", "全部");
      case "uses": return String(c.uses ?? 0); case "limit": return c.usage_limit != null ? String(c.usage_limit) : ""; case "customers": return String(c.customers ?? 0);
      case "discount": return String(Math.round(Number(c.discount_total) || 0)); case "revenue": return String(Math.round(Number(c.revenue) || 0));
      default: return "";
    }
  };
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    let r = items.filter((c) => (!kind || kindOf(c) === kind) && (!state || status(c) === state) && (!t || `${c.name} ${c.code ?? ""} ${buyText(c)} ${giftText(c)}`.toLowerCase().includes(t)));
    r = applyColFilters(r, colFilters, text, typeOf);
    if (colSort) r = [...r].sort((a, b) => { const x = text(a, colSort.key), y = text(b, colSort.key); return (typeOf(colSort.key) === "number" ? Number(x) - Number(y) : x.localeCompare(y)) * colSort.dir; });
    return r;
  }, [items, q, kind, state, colFilters, colSort, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = cols.filter((c) => !hidden.includes(c.key));
  const W = (c: Col) => widths[c.key] ?? c.w;
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });
  const exportXls = () => downloadExcel(stampFilename("campaigns"), shown.map((c) => ({ key: c.key, label: c.label, map: (r: SheetCampaign) => (c.type === "number" ? Number(text(r, c.key)) || 0 : text(r, c.key)) })), rows);
  const tone: Record<string, string> = { live: "bg-ok/15 text-ok", upcoming: "bg-aqua text-brand", ended: "bg-surface2 text-muted", off: "bg-danger/10 text-danger" };
  const chip = (v: string, cur: string, set: (s: string) => void, label: string) => <button onClick={() => set(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${cur === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{label}</button>;
  const actions = (c: SheetCampaign): CtxItem[] => [
    { header: c.name },
    ...(c.promo_type === "gift" ? [{ label: L("ตั้งของแถม (แบบง่าย)", "Set up gift (simple)", "简易赠品设置"), icon: <Wand2 size={13} />, onClick: () => onGift(c) }] : []),
    { label: L("แก้ไขทั้งหมด", "Edit all fields", "编辑全部"), icon: <Pencil size={13} />, hint: L("ดับเบิลคลิก", "double-click", "双击"), onClick: () => onEdit(c) },
    { label: L("ทำสำเนา", "Duplicate", "复制"), icon: <Copy size={13} />, onClick: () => onDuplicate(c) },
    { label: c.active ? L("ปิดใช้งาน", "Disable", "停用") : L("เปิดใช้งาน", "Enable", "启用"), icon: <Power size={13} />, onClick: () => onToggle(c) },
    "sep",
    { label: L("สรุปย่อ", "Quick report", "快报"), icon: <BarChart3 size={13} />, onClick: () => onReport(c.id) },
    { label: L("วิเคราะห์การใช้งาน", "Usage analytics", "使用分析"), icon: <TrendingUp size={13} />, onClick: () => onUsage(c.id) },
    "sep",
    { label: L("เก็บเข้าประวัติ", "Archive", "归档"), icon: <Archive size={13} />, danger: true, onClick: () => onArchive(c) },
  ];
  const totalW = shown.reduce((s, c) => s + W(c), 0) + 40;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / รหัส / สินค้า", "Search name / code / product", "搜索")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{chip("", kind, setKind, L("ทุกประเภท", "All types", "全部"))}{chip("gift", kind, setKind, L("ของแถม", "Gifts", "赠品"))}{chip("auto", kind, setKind, L("ส่วนลดอัตโนมัติ", "Auto", "自动"))}{chip("coupon", kind, setKind, L("คูปอง", "Coupons", "优惠券"))}</div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{chip("", state, setState, L("ทุกสถานะ", "Any", "全部"))}{chip("live", state, setState, statusLabel("live"))}{chip("upcoming", state, setState, statusLabel("upcoming"))}{chip("ended", state, setState, statusLabel("ended"))}{chip("off", state, setState, statusLabel("off"))}</div>
        <span className="ml-auto inline-flex items-center gap-1.5">
          <span className="relative"><button onClick={() => setColsOpen((x) => !x)} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5"><Columns3 size={13} />{L("คอลัมน์", "Columns", "列")}</button>
            {colsOpen ? <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-line bg-surface shadow-xl p-1.5 max-h-80 overflow-auto" onMouseLeave={() => setColsOpen(false)}>
              {cols.map((c) => <label key={c.key} className="flex items-center gap-2 px-2 py-1 text-[12px] rounded-md hover:bg-surface2"><input type="checkbox" className="accent-[#132436]" checked={!hidden.includes(c.key)} onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />{c.label}</label>)}
            </div> : null}</span>
          <button onClick={exportXls} disabled={!rows.length} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
        </span>
      </div>
      <FilterChips filters={colFilters} label={(k) => cols.find((c) => c.key === k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={rows.length} total={items.length} />
      <div className="rounded-t-xl border border-b-0 border-line bg-surface">
        <SheetViewTabs report="campaigns_sheet" shareKind="page_view"
          capture={() => ({ q, kind, state, colFilters, colSort, hidden, widths })}
          apply={(st) => { const v = (st ?? {}) as Record<string, unknown>; setQ(String(v.q ?? "")); setKind(String(v.kind ?? "")); setState(String(v.state ?? ""));
            setColFilters((v.colFilters as ColFilters) ?? {}); setColSort((v.colSort as { key: string; dir: 1 | -1 } | null) ?? null);
            if (Array.isArray(v.hidden)) saveHidden(v.hidden as string[]); setWidths((v.widths as Record<string, number>) ?? {}); }} />
      </div>
      <div className="overflow-auto rounded-b-xl border border-t-0 border-line bg-surface max-h-[70vh]">
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: totalW }}>
          <colgroup><col style={{ width: 40 }} />{shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}</colgroup>
          <thead className="sticky top-0 z-10"><tr style={{ height: 36 }}>
            <th className="bg-brand border-b border-white/10" />
            {shown.map((c) => <th key={c.key} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
              className={`${c.tone} relative border-b border-r border-black/5 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right" : "text-left"}`}>
              {c.label}{isActive(colFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
              <span onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(60, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-black/15" /></th>)}
          </tr></thead>
          <tbody>{rows.map((c, i) => (
            <tr key={c.id} onDoubleClick={() => (c.promo_type === "gift" ? onGift(c) : onEdit(c))} onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, c }); }} className={`hover:bg-surface2/60 ${c.active ? "" : "opacity-60"}`} style={{ height: 34 }}>
              <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum">{i + 1}</td>
              {shown.map((col) => { const t = text(c, col.key); return (
                <td key={col.key} title={t} className={`border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${col.right ? "text-right tnum" : ""} ${col.key === "gift" || col.key === "benefit" ? "bg-sky-200/40" : ""}`}>
                  {col.key === "name" ? <span className="inline-flex items-center gap-1.5 font-medium">{c.promo_type === "gift" ? <Gift size={13} className="text-brand shrink-0" /> : c.code ? <Ticket size={13} className="text-muted shrink-0" /> : <Tag size={13} className="text-muted shrink-0" />}{t}</span>
                    : col.key === "status" ? <span className={`px-2 py-0.5 rounded-full text-[11px] ${tone[status(c)]}`}>{t}</span>
                    : col.key === "discount" || col.key === "revenue" ? formatTHB(Number(t), false)
                    : col.type === "number" && t ? formatInt(Number(t)) : t}
                </td>); })}
            </tr>))}</tbody>
        </table>
        {!rows.length ? <p className="py-10 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5"><FilterX size={14} />{L("ไม่มีแคมเปญตามตัวกรอง", "No campaigns match", "无匹配")}</p> : null}
      </div>
      {menu ? (() => { const col = cols.find((c) => c.key === menu.key)!; return (
        <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type} values={items.map((c) => text(c, col.key))} filter={colFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
          onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)} onFilter={(f) => setFilter(col.key, f)} onHide={() => saveHidden([...hidden, col.key])}
          onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(rows.map((r) => text(r, col.key)), col.label) }))} onClose={() => setMenu(null)} />); })() : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.c)} onClose={() => setCtx(null)} /> : null}
    </div>
  );
}
