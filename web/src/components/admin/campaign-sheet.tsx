"use client";
// =====================================================================
// แคมเปญ / ของแถม — ตารางแบบ Excel (มาตรฐานเดียวกับหน้าอื่น)
//   • ปุ่ม ⋯ ทุกแถว = เมนูทำงาน (ไม่ต้องคลิกขวา · คลิกขวายังใช้ได้)
//   • โหมดแก้ไข (ต้องเปิดก่อน): พิมพ์ในช่องได้เหมือน Excel — Enter/คลิกออก = บันทึก · Esc = ยกเลิก · ↑↓ = เลื่อนแถว
//     ช่องที่แก้ได้: ชื่อ · สถานะเปิด/ปิด · ส่วนลด · ซื้อขั้นต่ำ · ยอดขั้นต่ำ · เริ่ม/สิ้นสุด · เวลาเริ่ม/จบ · โควตา · ต่อคน
//   • ตัวกรองละเอียด: ค้นหา · ประเภท · สถานะ · แบรนด์ · สาขา · ช่องทาง · ช่วงวันที่ + ตัวกรองรายคอลัมน์ (คลิกหัวคอลัมน์)
//   • แถบมุมมองติดหัวตาราง (บันทึก/แชร์) · ดาวน์โหลด Excel
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Download, Gift, Tag, Ticket, Pencil, Copy, Power, BarChart3, TrendingUp, Archive, Columns3, FilterX, Wand2, MoreHorizontal, Lock, Unlock, Plus, Loader2, SlidersHorizontal, X, PanelRight, AlertTriangle, Clock, Package } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SheetViewTabs } from "@/components/admin/sheet-view-tabs";
import { SearchSelect } from "@/components/admin/search-select";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type Ref = { product_id: string | null; sku: string; name: string | null; gift_qty?: number; gift_group?: string | null; brand_id?: string | null; is_active?: boolean };
export type SheetCampaign = {
  id: string; version: number; name: string; code: string | null; promo_type: string; is_automatic: boolean; active: boolean;
  discount_type: string; discount_value: number; max_discount: number | null; min_spend: number; eligible_scope: string; eligible_min_qty: number | null;
  starts_at: string | null; ends_at: string | null; days_of_week?: number[]; time_from?: string | null; time_to?: string | null;
  brand_ids: string[]; branch_ids: string[]; channels: string[]; usage_limit: number | null; per_customer_limit: number | null;
  gift_mode: string | null; gift_allow_skip?: boolean; eligible_products: Ref[]; gift_products: Ref[]; cover_url: string | null;
  uses: number; discount_total: number; revenue: number; customers: number;
};
/** ช่องที่แก้ในตารางได้ → ชนิด input */
type Edit = "text" | "number" | "date" | "time" | "active" | "open";
type Col = { key: string; label: string; w: number; type: ColType; right?: boolean; tone: string; edit?: Edit; field?: string };
type Br = { id: string; code: string; name: string; name_th: string | null };
const DAYS_TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], DAYS_ZH = ["日", "一", "二", "三", "四", "五", "六"];
const LS = "campaign_sheet.hidden";

export function CampaignSheet({ items, brands, branches, channels, brandName, onEdit, onGift, onDuplicate, onToggle, onArchive, onReport, onUsage, onSaveField, onNewGift, onNewAdvanced }: {
  items: SheetCampaign[]; brands: { id: string; name: string }[]; branches: Br[]; channels: { v: string; label: string }[]; brandName: (id: string) => string;
  onEdit: (c: SheetCampaign) => void; onGift: (c: SheetCampaign) => void; onDuplicate: (c: SheetCampaign) => void; onToggle: (c: SheetCampaign) => void;
  onArchive: (c: SheetCampaign) => void; onReport: (id: string) => void; onUsage: (id: string) => void;
  /** บันทึกช่องที่แก้ในตาราง (คืน error ข้อความ หรือ null) */ onSaveField: (c: SheetCampaign, patch: Record<string, unknown>) => Promise<string | null>;
  onNewGift: () => void; onNewAdvanced: () => void;
}) {
  const { L, locale } = useI18n();
  const [q, setQ] = useState(""), [kind, setKind] = useState(""), [state, setState] = useState("");
  const [fBrands, setFBrands] = useState<string[]>([]), [fBranches, setFBranches] = useState<string[]>([]), [fChannel, setFChannel] = useState(""), [fFrom, setFFrom] = useState(""), [fTo, setFTo] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [colFilters, setColFilters] = useState<ColFilters>({}), [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch { return []; } });
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null), [ctx, setCtx] = useState<{ x: number; y: number; c: SheetCampaign } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editing, setEditing] = useState<{ id: string; key: string; v: string } | null>(null);
  const [saving, setSaving] = useState<string | null>(null), [cellErr, setCellErr] = useState<{ id: string; key: string; msg: string } | null>(null);
  // แจ้งผลการบันทึกให้เห็นชัด (แถบบนตาราง) — สำเร็จหายเอง · ไม่สำเร็จค้างจนปิด
  const [notice, setNotice] = useState<{ ok: boolean; msg: string; name: string } | null>(null);
  const flash = (n: { ok: boolean; msg: string; name: string }) => { setNotice(n); if (n.ok) window.setTimeout(() => setNotice((x) => (x === n ? null : x)), 2500); };
  const tableRef = useRef<HTMLTableElement>(null);
  // แผงสรุปรวมด้านขวา (จำการเปิด/ปิดในเครื่อง)
  const [showSum, setShowSum] = useState(() => { try { return localStorage.getItem("campaign_sheet.sum") === "1"; } catch { return false; } });
  const toggleSum = () => setShowSum((x) => { try { localStorage.setItem("campaign_sheet.sum", x ? "0" : "1"); } catch { /* ไม่มีที่เก็บ */ } return !x; });
  const saveHidden = (h: string[]) => { setHidden(h); try { localStorage.setItem(LS, JSON.stringify(h)); } catch { /* ไม่มีที่เก็บ */ } };

  const today = new Date().toISOString().slice(0, 10);
  const status = (c: SheetCampaign) => !c.active ? "off" : c.ends_at && c.ends_at < today ? "ended" : c.starts_at && c.starts_at > today ? "upcoming" : "live";
  const statusLabel = (s: string) => ({ live: L("กำลังใช้", "Live", "进行中"), upcoming: L("ตั้งเวลาไว้", "Scheduled", "已排期"), ended: L("หมดอายุ", "Ended", "已结束"), off: L("ปิดอยู่", "Off", "已停用") }[s] ?? s);
  const kindOf = (c: SheetCampaign) => c.promo_type === "gift" ? "gift" : c.is_automatic ? "auto" : "coupon";
  const kindLabel = (k: string) => ({ gift: L("ของแถม", "Gift", "赠品"), auto: L("ส่วนลดอัตโนมัติ", "Auto discount", "自动折扣"), coupon: L("คูปอง", "Coupon", "优惠券") }[k] ?? k);
  const days = (c: SheetCampaign) => (c.days_of_week?.length ? c.days_of_week.map((d) => (locale === "th" ? DAYS_TH : locale === "zh" ? DAYS_ZH : DAYS_EN)[d]).join(" ") : "");
  const giftText = (c: SheetCampaign) => {
    const fixed = c.gift_products.filter((g) => !g.gift_group), pick = c.gift_products.filter((g) => g.gift_group);
    return [...fixed.map((g) => `${g.name ?? g.sku}×${g.gift_qty ?? 1}`), ...(pick.length ? [`${L("เลือก 1:", "pick 1:", "选1:")} ${pick.map((g) => g.name ?? g.sku).join(" / ")}`] : [])].join(" · ");
  };
  // แบรนด์อัตโนมัติจากสินค้า: ซื้อ = แบรนด์ที่จำกัดไว้ ไม่งั้นแบรนด์ของสินค้าที่เลือก · ของแถม = แบรนด์ของสินค้าของแถม
  const uniq = (ids: (string | null | undefined)[]) => [...new Set(ids.filter(Boolean) as string[])];
  const buyBrandIds = (c: SheetCampaign) => (c.brand_ids.length ? c.brand_ids : c.eligible_scope === "selected" ? uniq(c.eligible_products.map((p) => p.brand_id)) : []);
  const giftBrandIds = (c: SheetCampaign) => uniq(c.gift_products.map((p) => p.brand_id));
  const buyText = (c: SheetCampaign) => c.eligible_scope === "all" ? (c.brand_ids.length ? `${L("ทุกสินค้า", "All products", "全部商品")} · ${c.brand_ids.map(brandName).join(", ")}` : L("ทุกสินค้า", "All products", "全部商品"))
    : c.eligible_products.map((p) => p.name ?? p.sku).join(", ");

  const cols: Col[] = useMemo(() => [
    { key: "name", label: L("ชื่อแคมเปญ", "Campaign", "活动"), w: 220, type: "text", tone: "bg-brand text-white", edit: "text", field: "name" },
    { key: "kind", label: L("ประเภท", "Type", "类型"), w: 120, type: "text", tone: "bg-brand text-white" },
    { key: "brand", label: L("แบรนด์ (ซื้อ)", "Brand (buy)", "品牌（购买）"), w: 120, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "gbrand", label: L("แบรนด์ของแถม", "Gift brand", "赠品品牌"), w: 120, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 105, type: "text", tone: "bg-brand text-white", edit: "active", field: "active" },
    { key: "buy", label: L("ซื้อสินค้า", "Buy", "购买"), w: 220, type: "text", tone: "bg-peach text-[#7A3B22]", edit: "open" as Edit },
    { key: "gift", label: L("ของแถม", "Gifts", "赠品"), w: 250, type: "text", tone: "bg-sky-300 text-ink", edit: "open" as Edit },
    { key: "value", label: L("ส่วนลด", "Discount", "折扣"), w: 95, type: "number", right: true, tone: "bg-sky-300 text-ink", edit: "number", field: "discount_value" },
    { key: "minqty", label: L("ซื้อขั้นต่ำ (ชิ้น)", "Min qty", "最少件数"), w: 105, type: "number", right: true, tone: "bg-peach text-[#7A3B22]", edit: "number", field: "eligible_min_qty" },
    { key: "minspend", label: L("ยอดขั้นต่ำ", "Min spend", "最低消费"), w: 105, type: "number", right: true, tone: "bg-peach text-[#7A3B22]", edit: "number", field: "min_spend" },
    { key: "start", label: L("เริ่ม", "Starts", "开始"), w: 120, type: "date", tone: "bg-aqua text-brand", edit: "date", field: "starts_at" },
    { key: "end", label: L("สิ้นสุด", "Ends", "结束"), w: 120, type: "date", tone: "bg-aqua text-brand", edit: "date", field: "ends_at" },
    { key: "days", label: L("วัน", "Days", "星期"), w: 110, type: "text", tone: "bg-aqua text-brand" },
    { key: "tfrom", label: L("เวลาเริ่ม", "From", "开始时间"), w: 90, type: "text", tone: "bg-aqua text-brand", edit: "time", field: "time_from" },
    { key: "tto", label: L("เวลาจบ", "Until", "结束时间"), w: 90, type: "text", tone: "bg-aqua text-brand", edit: "time", field: "time_to" },
    { key: "scope", label: L("สาขา", "Branches", "门店"), w: 110, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "channel", label: L("ช่องทาง", "Channels", "渠道"), w: 120, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "limit", label: L("โควตารวม", "Quota", "配额"), w: 90, type: "number", right: true, tone: "bg-mint text-[#1F5E46]", edit: "number", field: "usage_limit" },
    { key: "percust", label: L("ต่อคน", "Per customer", "每人"), w: 80, type: "number", right: true, tone: "bg-mint text-[#1F5E46]", edit: "number", field: "per_customer_limit" },
    { key: "uses", label: L("ใช้แล้ว", "Uses", "使用"), w: 80, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "customers", label: L("ลูกค้า", "Customers", "客户"), w: 80, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "discount", label: L("ส่วนลดรวม", "Discount given", "折扣合计"), w: 110, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "revenue", label: L("ยอดขายที่เกิด", "Revenue", "销售额"), w: 120, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
  ], [L]);
  const typeOf = (k: string): ColType => cols.find((c) => c.key === k)?.type ?? "text";
  const chLabel = (v: string) => channels.find((x) => x.v === v)?.label ?? v;
  const text = (c: SheetCampaign, k: string): string => {
    switch (k) {
      case "name": return c.name; case "kind": return kindLabel(kindOf(c)) + (c.code ? ` · ${c.code}` : ""); case "status": return statusLabel(status(c));
      case "buy": return buyText(c); case "gift": return c.promo_type === "gift" ? giftText(c) : "";
      case "value": return c.promo_type === "gift" ? "" : `${c.discount_value}`;
      case "minqty": return c.eligible_min_qty ? String(c.eligible_min_qty) : ""; case "minspend": return Number(c.min_spend) > 0 ? String(c.min_spend) : "";
      case "start": return c.starts_at ?? ""; case "end": return c.ends_at ?? ""; case "days": return days(c);
      case "tfrom": return (c.time_from ?? "").slice(0, 5); case "tto": return (c.time_to ?? "").slice(0, 5);
      case "scope": return c.branch_ids.length ? c.branch_ids.map((id) => branches.find((b) => b.id === id)?.code ?? "").filter(Boolean).join(", ") || L(`${c.branch_ids.length} สาขา`, `${c.branch_ids.length} branches`, `${c.branch_ids.length} 店`) : L("ทุกสาขา", "All", "全部");
      case "brand": { const b = buyBrandIds(c); return b.length ? b.map(brandName).join(", ") : L("ทุกแบรนด์", "All", "全部"); }
      case "gbrand": { const b = giftBrandIds(c); return b.length ? b.map(brandName).join(", ") : ""; }
      case "channel": return c.channels.length ? c.channels.map(chLabel).join(", ") : L("ทุกช่องทาง", "All", "全部");
      case "limit": return c.usage_limit != null ? String(c.usage_limit) : ""; case "percust": return c.per_customer_limit != null ? String(c.per_customer_limit) : "";
      case "uses": return String(c.uses ?? 0); case "customers": return String(c.customers ?? 0);
      case "discount": return String(Math.round(Number(c.discount_total) || 0)); case "revenue": return String(Math.round(Number(c.revenue) || 0));
      default: return "";
    }
  };
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    let r = items.filter((c) => (!kind || kindOf(c) === kind) && (!state || status(c) === state)
      && (!fBrands.length || (() => { const b = [...buyBrandIds(c), ...giftBrandIds(c)]; return !buyBrandIds(c).length && c.eligible_scope === "all" ? true : b.some((x) => fBrands.includes(x)); })())
      && (!fBranches.length || !c.branch_ids.length || c.branch_ids.some((b) => fBranches.includes(b)))
      && (!fChannel || !c.channels.length || c.channels.includes(fChannel))
      && (!fFrom || !c.ends_at || c.ends_at >= fFrom) && (!fTo || !c.starts_at || c.starts_at <= fTo)
      && (!t || `${c.name} ${c.code ?? ""} ${buyText(c)} ${giftText(c)}`.toLowerCase().includes(t)));
    r = applyColFilters(r, colFilters, text, typeOf);
    if (colSort) r = [...r].sort((a, b) => { const x = text(a, colSort.key), y = text(b, colSort.key); return (typeOf(colSort.key) === "number" ? Number(x) - Number(y) : x.localeCompare(y)) * colSort.dir; });
    return r;
  }, [items, q, kind, state, fBrands, fBranches, fChannel, fFrom, fTo, colFilters, colSort, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = cols.filter((c) => !hidden.includes(c.key));
  const W = (c: Col) => widths[c.key] ?? c.w;
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });
  const exportXls = () => downloadExcel(stampFilename("campaigns"), shown.map((c) => ({ key: c.key, label: c.label, map: (r: SheetCampaign) => (c.type === "number" ? Number(text(r, c.key)) || 0 : text(r, c.key)) })), rows);
  const tone: Record<string, string> = { live: "bg-ok/15 text-ok", upcoming: "bg-aqua text-brand", ended: "bg-surface2 text-muted", off: "bg-danger/10 text-danger" };
  const chip = (v: string, cur: string, set: (s: string) => void, label: string) => <button onClick={() => set(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${cur === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{label}</button>;
  const moreCount = (fBrands.length ? 1 : 0) + (fBranches.length ? 1 : 0) + (fChannel ? 1 : 0) + (fFrom || fTo ? 1 : 0);
  const clearMore = () => { setFBrands([]); setFBranches([]); setFChannel(""); setFFrom(""); setFTo(""); };

  // ช่องนี้แก้ได้ไหม (ส่วนลดเฉพาะแคมเปญส่วนลด)
  const canEdit = (c: SheetCampaign, col: Col) => editMode && !!col.edit && !(col.key === "value" && c.promo_type === "gift") && !(col.key === "gift" && c.promo_type !== "gift");
  const rawOf = (c: SheetCampaign, col: Col) => col.edit === "active" ? (c.active ? "1" : "0") : col.edit === "time" ? text(c, col.key) : text(c, col.key);
  const commit = async (c: SheetCampaign, col: Col, v: string) => {
    setEditing(null);
    if (v === rawOf(c, col)) return;
    const f = col.field!;
    let val: unknown = v;
    if (col.edit === "number") { if (v.trim() === "") val = f === "min_spend" ? 0 : f === "eligible_min_qty" ? null : ""; else { const n = Number(v); if (!Number.isFinite(n) || n < 0) { setCellErr({ id: c.id, key: col.key, msg: L("ตัวเลขไม่ถูกต้อง", "Invalid number", "数字无效") }); return; } val = n; } }
    if (col.edit === "text" && v.trim().length < 2) { setCellErr({ id: c.id, key: col.key, msg: L("ชื่อสั้นเกินไป", "Too short", "太短") }); return; }
    if (col.edit === "date" || col.edit === "time") val = v || null;
    if (col.edit === "active") val = v === "1";
    if (f === "ends_at" && val && c.starts_at && String(val) < c.starts_at) { setCellErr({ id: c.id, key: col.key, msg: L("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End before start", "结束早于开始") }); return; }
    if (f === "starts_at" && val && c.ends_at && String(val) > c.ends_at) { setCellErr({ id: c.id, key: col.key, msg: L("วันเริ่มต้องไม่หลังวันสิ้นสุด", "Start after end", "开始晚于结束") }); return; }
    // เปิดใช้: สินค้าที่ผูกทุกตัวต้องเปิดขายอยู่ — บอกทันทีไม่ต้องรอเซิร์ฟเวอร์
    if (f === "active" && val === true) {
      const off = [...(c.eligible_scope === "all" ? [] : c.eligible_products), ...c.gift_products].filter((p) => p.is_active === false);
      if (off.length) { const m = L(`เปิดใช้ไม่ได้ — สินค้ายังปิดขายอยู่: ${off.map((p) => p.sku).join(", ")} · เปิดขายสินค้าก่อนที่ สินค้าและราคา › แท็บสินค้า › ตรวจและเปิดขาย`, `Can't enable — product(s) still off sale: ${off.map((p) => p.sku).join(", ")} · enable them first in Products › Review & enable`, `无法启用 — 商品未上架：${off.map((p) => p.sku).join(", ")}`);
        setCellErr({ id: c.id, key: col.key, msg: m }); flash({ ok: false, msg: m, name: c.name }); return; }
    }
    setSaving(`${c.id}:${col.key}`); setCellErr(null);
    const e = await onSaveField(c, { [f]: val });
    setSaving(null);
    if (e) { setCellErr({ id: c.id, key: col.key, msg: e }); flash({ ok: false, msg: e, name: c.name }); }
    else flash({ ok: true, msg: col.edit === "active" ? (val ? L("เปิดใช้แล้ว", "Enabled", "已启用") : L("ปิดแล้ว", "Disabled", "已停用")) : L(`บันทึก “${col.label}” แล้ว`, `Saved “${col.label}”`, `已保存`), name: c.name });
  };
  const actions = (c: SheetCampaign): CtxItem[] => [
    { header: c.name },
    { label: L("แก้ไข (ทีละขั้น)", "Edit (step by step)", "分步编辑"), icon: <Wand2 size={13} />, hint: L("ดับเบิลคลิก", "double-click", "双击"), onClick: () => onGift(c) },
    { label: L("แก้ไขทั้งหมด (ฟอร์มเต็ม)", "Edit all fields (full form)", "完整编辑"), icon: <Pencil size={13} />, onClick: () => onEdit(c) },
    { label: L("ทำสำเนา", "Duplicate", "复制"), icon: <Copy size={13} />, onClick: () => onDuplicate(c) },
    { label: c.active ? L("ปิดใช้งาน", "Disable", "停用") : L("เปิดใช้งาน", "Enable", "启用"), icon: <Power size={13} />, onClick: () => onToggle(c) },
    "sep",
    { label: L("สรุปย่อ", "Quick report", "快报"), icon: <BarChart3 size={13} />, onClick: () => onReport(c.id) },
    { label: L("วิเคราะห์การใช้งาน", "Usage analytics", "使用分析"), icon: <TrendingUp size={13} />, onClick: () => onUsage(c.id) },
    "sep",
    { label: L("เก็บเข้าประวัติ", "Archive", "归档"), icon: <Archive size={13} />, danger: true, onClick: () => onArchive(c) },
  ];
  const totalW = shown.reduce((s, c) => s + W(c), 0) + 74;
  // ── สรุปรวม (ตามแถวที่กรองอยู่) ──
  const sum = useMemo(() => {
    const by = (f: (c: SheetCampaign) => string) => rows.reduce<Record<string, number>>((m, c) => { const k = f(c); m[k] = (m[k] ?? 0) + 1; return m; }, {});
    const soon = rows.filter((c) => status(c) === "live" && c.ends_at && (Date.parse(c.ends_at) - Date.now()) / 86400000 <= 7).sort((a, b) => String(a.ends_at).localeCompare(String(b.ends_at)));
    const quota = rows.filter((c) => c.active && c.usage_limit && c.uses / c.usage_limit >= 0.8);
    const top = [...rows].sort((a, b) => Number(b.revenue) - Number(a.revenue)).filter((c) => Number(c.revenue) > 0).slice(0, 5);
    return { status: by(status), kind: by(kindOf), uses: rows.reduce((s, c) => s + Number(c.uses || 0), 0), customers: rows.reduce((s, c) => s + Number(c.customers || 0), 0),
      discount: rows.reduce((s, c) => s + Number(c.discount_total || 0), 0), revenue: rows.reduce((s, c) => s + Number(c.revenue || 0), 0), soon, quota, top };
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  // สต๊อกของแถมของแคมเปญที่กำลังใช้/ตั้งเวลาไว้ (รวมทุกสาขา) — แสดงตัวที่ใกล้หมด
  const giftIds = useMemo(() => [...new Set(rows.filter((c) => c.promo_type === "gift" && ["live", "upcoming"].includes(status(c))).flatMap((c) => c.gift_products.map((g) => g.product_id)).filter(Boolean) as string[])].slice(0, 100).join(","), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const [gStock, setGStock] = useState<Record<string, { qty: number; branches: number }>>({});
  useEffect(() => { if (!showSum || !giftIds) return; void fetch(`/api/admin/campaigns?gift_stock=${giftIds}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setGStock(j.stock ?? {})).catch(() => {}); }, [showSum, giftIds]);
  const lowGifts = useMemo(() => { const seen = new Map<string, { name: string; qty: number; camps: string[] }>();
    for (const c of rows) if (c.promo_type === "gift" && ["live", "upcoming"].includes(status(c))) for (const g of c.gift_products) { if (!g.product_id) continue; const q = gStock[g.product_id]?.qty; if (q == null || q >= 10) continue;
      const x = seen.get(g.product_id) ?? { name: g.name ?? g.sku, qty: q, camps: [] }; x.camps.push(c.name); seen.set(g.product_id, x); }
    return [...seen.values()].sort((a, b) => a.qty - b.qty); }, [rows, gStock]); // eslint-disable-line react-hooks/exhaustive-deps
  const moveTo = (ri: number, key: string) => { const c = rows[ri]; const col = cols.find((x) => x.key === key); if (c && col && canEdit(c, col)) setEditing({ id: c.id, key, v: rawOf(c, col) }); };

  const cell = (c: SheetCampaign, col: Col, ri: number) => {
    const t = text(c, col.key), isEd = editing?.id === c.id && editing.key === col.key, busy = saving === `${c.id}:${col.key}`;
    const err = cellErr?.id === c.id && cellErr.key === col.key ? cellErr.msg : null;
    if (isEd && col.edit !== "active") {
      const inputType = col.edit === "number" ? "text" : col.edit === "date" ? "date" : col.edit === "time" ? "time" : "text";
      return <input autoFocus type={inputType} inputMode={col.edit === "number" ? "decimal" : undefined} value={editing!.v}
        onChange={(e) => setEditing({ ...editing!, v: col.edit === "number" ? e.target.value.replace(/[^\d.]/g, "") : e.target.value })}
        onBlur={() => void commit(c, col, editing!.v)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void commit(c, col, editing!.v).then(() => moveTo(ri + 1, col.key)); } else if (e.key === "Escape") setEditing(null);
          else if (e.key === "ArrowDown" && col.edit !== "number") { e.preventDefault(); void commit(c, col, editing!.v).then(() => moveTo(ri + 1, col.key)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); void commit(c, col, editing!.v).then(() => moveTo(ri - 1, col.key)); } }}
        className={`w-full h-7 px-1.5 rounded-md border-2 border-brand bg-surface text-[12.5px] outline-none ${col.right ? "text-right tnum" : ""}`} />;
    }
    // ช่องสินค้าที่ซื้อ/ของแถม → เปิดแผงตั้งของแถม (เพิ่ม/ลบ/เปลี่ยน/เรียงลำดับ) หรือฟอร์มเต็มสำหรับแคมเปญส่วนลด
    if (canEdit(c, col) && col.edit === "open") return (
      <button type="button" onClick={() => onGift(c)} title={L("กดเพื่อเพิ่ม/ลบ/เปลี่ยนสินค้า", "Click to add/remove/change products", "点击增删改商品")}
        className="w-full h-7 px-1.5 rounded-md border border-dashed border-line/80 hover:border-brand bg-surface text-left inline-flex items-center gap-1 min-w-0">
        <span className="truncate flex-1">{t || <span className="text-muted/60">—</span>}</span>
        <span className="shrink-0 inline-flex items-center gap-0.5 text-[10.5px] text-brand font-semibold"><Plus size={11} />{col.key === "gift" ? L("ของแถม", "gift", "赠品") : L("แก้", "edit", "编辑")}</span>
      </button>);
    if (canEdit(c, col) && col.edit === "active") return (
      <select value={c.active ? "1" : "0"} disabled={busy} title={err ?? undefined} onChange={(e) => void commit(c, col, e.target.value)} className={`h-7 w-full rounded-md border px-1 text-[12px] ${err ? "border-danger ring-2 ring-danger/30" : "border-line"} ${c.active ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>
        <option value="1">{L("เปิดใช้", "On", "启用")}</option><option value="0">{L("ปิดอยู่", "Off", "停用")}</option>
      </select>);
    const body = col.key === "name" ? <span className="inline-flex items-center gap-1.5 font-medium min-w-0">{c.promo_type === "gift" ? <Gift size={13} className="text-brand shrink-0" /> : c.code ? <Ticket size={13} className="text-muted shrink-0" /> : <Tag size={13} className="text-muted shrink-0" />}<span className="truncate">{t}</span></span>
      : col.key === "status" ? <span className={`px-2 py-0.5 rounded-full text-[11px] ${tone[status(c)]}`}>{t}</span>
      : col.key === "value" && t ? (c.discount_type === "percent" ? `${t}%` : formatTHB(Number(t), false))
      : col.key === "minspend" || col.key === "discount" || col.key === "revenue" ? (t ? formatTHB(Number(t), false) : "")
      : (col.key === "start" || col.key === "end") && t ? new Date(t + "T00:00:00").toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" })
      : col.type === "number" && t ? formatInt(Number(t)) : t;
    if (!canEdit(c, col)) return body;
    return <button type="button" onClick={() => setEditing({ id: c.id, key: col.key, v: rawOf(c, col) })} title={err ?? L("คลิกเพื่อแก้", "Click to edit", "点击编辑")}
      className={`w-full h-7 px-1.5 rounded-md border border-dashed text-left truncate ${err ? "border-danger bg-danger/5" : "border-line/80 hover:border-brand bg-surface"} ${col.right ? "text-right tnum" : ""}`}>
      {busy ? <Loader2 size={12} className="inline animate-spin" /> : body || <span className="text-muted/60">—</span>}</button>;
  };

  return (
    <div className="space-y-2">
      {/* แถวเครื่องมือ */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-60"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / รหัส / สินค้า", "Search name / code / product", "搜索")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{chip("", kind, setKind, L("ทุกประเภท", "All types", "全部"))}{chip("gift", kind, setKind, L("ของแถม", "Gifts", "赠品"))}{chip("auto", kind, setKind, L("ส่วนลดอัตโนมัติ", "Auto", "自动"))}{chip("coupon", kind, setKind, L("คูปอง", "Coupons", "优惠券"))}</div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{chip("", state, setState, L("ทุกสถานะ", "Any", "全部"))}{chip("live", state, setState, statusLabel("live"))}{chip("upcoming", state, setState, statusLabel("upcoming"))}{chip("ended", state, setState, statusLabel("ended"))}{chip("off", state, setState, statusLabel("off"))}</div>
        <button onClick={() => setMoreOpen((x) => !x)} className={`h-9 px-3 rounded-xl border text-[12px] inline-flex items-center gap-1.5 ${moreCount ? "border-brand text-brand bg-brand/5" : "border-line"}`}><SlidersHorizontal size={13} />{L("ตัวกรองละเอียด", "More filters", "更多筛选")}{moreCount ? ` (${moreCount})` : ""}</button>
        <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
          <span className="relative"><button onClick={() => setColsOpen((x) => !x)} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5"><Columns3 size={13} />{L("คอลัมน์", "Columns", "列")}</button>
            {colsOpen ? <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-line bg-surface shadow-xl p-1.5 max-h-80 overflow-auto" onMouseLeave={() => setColsOpen(false)}>
              {cols.map((c) => <label key={c.key} className="flex items-center gap-2 px-2 py-1 text-[12px] rounded-md hover:bg-surface2"><input type="checkbox" className="accent-[#132436]" checked={!hidden.includes(c.key)} onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />{c.label}</label>)}
            </div> : null}</span>
          <button onClick={toggleSum} className={`h-9 px-3 rounded-xl text-[12px] inline-flex items-center gap-1.5 ${showSum ? "bg-brand text-white" : "border border-line"}`}><PanelRight size={13} />{L("สรุปรวม", "Summary", "汇总")}</button>
          <button onClick={exportXls} disabled={!rows.length} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
          <OpenInSheetButton size="sm" from={exportXls} disabled={!rows.length} title={L("แคมเปญ", "Campaigns", "活动")} />
          <button onClick={() => { setEditMode((x) => !x); setEditing(null); setCellErr(null); }} className={`h-9 px-3 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 ${editMode ? "bg-warn text-white" : "border border-line"}`}>
            {editMode ? <Unlock size={13} /> : <Lock size={13} />}{editMode ? L("กำลังแก้ไข · ปิดโหมด", "Editing · turn off", "编辑中 · 关闭") : L("เปิดโหมดแก้ไข", "Enable editing", "开启编辑")}</button>
        </span>
      </div>
      {/* ตัวกรองละเอียด */}
      {moreOpen ? (
        <div className="rounded-xl border border-line bg-surface p-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div><p className="text-[11px] text-muted mb-1">{L("แบรนด์", "Brands", "品牌")}</p><SearchSelect allLabel={L("ทุกแบรนด์", "All brands", "全部品牌")} options={brands.map((b) => ({ v: b.id, label: b.name }))} selected={fBrands} onChange={setFBrands} /></div>
          <div><p className="text-[11px] text-muted mb-1">{L("สาขา", "Branches", "门店")}</p><SearchSelect allLabel={L("ทุกสาขา", "All branches", "全部门店")} options={branches.map((b) => ({ v: b.id, label: b.name_th ?? b.name, sub: b.code }))} selected={fBranches} onChange={setFBranches} /></div>
          <div><p className="text-[11px] text-muted mb-1">{L("ช่องทาง", "Channel", "渠道")}</p>
            <select value={fChannel} onChange={(e) => setFChannel(e.target.value)} className="w-full h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]"><option value="">{L("ทุกช่องทาง", "All channels", "全部渠道")}</option>{channels.map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}</select></div>
          <div><p className="text-[11px] text-muted mb-1">{L("มีผลในช่วงวันที่", "Active between", "有效期间")}</p>
            <div className="flex items-center gap-1"><input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} className="h-9 flex-1 min-w-0 rounded-xl border border-line bg-surface px-2 text-[12px]" /><span className="text-muted">–</span><input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} className="h-9 flex-1 min-w-0 rounded-xl border border-line bg-surface px-2 text-[12px]" /></div></div>
          <p className="text-[11px] text-muted sm:col-span-2 xl:col-span-3">{L("แคมเปญที่ไม่จำกัดแบรนด์/สาขา/ช่องทาง จะแสดงด้วยเสมอ (ใช้ได้ทุกที่)", "Campaigns without brand/branch/channel limits always show (they apply everywhere)", "无限制的活动始终显示")}</p>
          {moreCount ? <button onClick={clearMore} className="justify-self-end h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><X size={12} />{L("ล้างตัวกรอง", "Clear", "清除")}</button> : null}
        </div>) : null}
      {editMode ? <p className="rounded-xl border border-warn/40 bg-warn/8 px-3 py-2 text-[12px] flex flex-wrap items-center gap-2"><Unlock size={13} className="text-warn" />
        {L("โหมดแก้ไข: คลิกช่องที่มีกรอบเส้นประแล้วพิมพ์ได้เลย · Enter = บันทึกแล้วลงแถวถัดไป · Esc = ยกเลิก · มีผลกับหน้าร้านทันที", "Edit mode: click a dashed cell and type · Enter = save & next row · Esc = cancel · applies to stores immediately", "编辑模式：点击虚线格直接输入 · Enter 保存 · Esc 取消")}
        <span className="ml-auto inline-flex gap-1.5">
          <button onClick={onNewGift} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] inline-flex items-center gap-1"><Plus size={13} />{L("สร้างโปร", "New promotion", "新建促销")}</button></span></p> : null}
      {notice ? (
        <div role="status" className={`rounded-xl px-3 py-2 text-[12.5px] flex items-start gap-2 border ${notice.ok ? "bg-ok/10 border-ok/30 text-ok" : "bg-danger/8 border-danger/40 text-danger"}`}>
          <span className="font-semibold shrink-0">{notice.ok ? "✓" : "⚠"} {notice.name}:</span><span className="min-w-0">{notice.msg}</span>
          <button onClick={() => setNotice(null)} className="ml-auto shrink-0 h-6 w-6 grid place-items-center rounded hover:bg-black/5"><X size={13} /></button>
        </div>) : null}
      <FilterChips filters={colFilters} label={(k) => cols.find((c) => c.key === k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={rows.length} total={items.length} />
      <div className={showSum ? "flex gap-3 items-start" : ""}><div className={showSum ? "flex-1 min-w-0" : ""}>
      <div className="rounded-t-xl border border-b-0 border-line bg-surface">
        <SheetViewTabs report="campaigns_sheet" shareKind="page_view"
          capture={() => ({ q, kind, state, fBrands, fBranches, fChannel, fFrom, fTo, colFilters, colSort, hidden, widths })}
          apply={(st) => { const v = (st ?? {}) as Record<string, unknown>; setQ(String(v.q ?? "")); setKind(String(v.kind ?? "")); setState(String(v.state ?? ""));
            setFBrands((v.fBrands as string[]) ?? []); setFBranches((v.fBranches as string[]) ?? []); setFChannel(String(v.fChannel ?? "")); setFFrom(String(v.fFrom ?? "")); setFTo(String(v.fTo ?? ""));
            setColFilters((v.colFilters as ColFilters) ?? {}); setColSort((v.colSort as { key: string; dir: 1 | -1 } | null) ?? null);
            if (Array.isArray(v.hidden)) saveHidden(v.hidden as string[]); setWidths((v.widths as Record<string, number>) ?? {}); }} />
      </div>
      <div className="overflow-auto rounded-b-xl border border-t-0 border-line bg-surface max-h-[70vh]">
        <table ref={tableRef} className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: totalW }}>
          <colgroup><col style={{ width: 36 }} /><col style={{ width: 38 }} />{shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}</colgroup>
          <thead className="sticky top-0 z-10"><tr style={{ height: 36 }}>
            <th className="bg-brand border-b border-white/10 sticky left-0 z-20" /><th className="bg-brand border-b border-white/10 sticky left-[36px] z-20" />
            {shown.map((c) => <th key={c.key} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
              className={`${c.tone} relative border-b border-r border-black/5 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right" : "text-left"}`}>
              {editMode && c.edit ? <Pencil size={10} className="inline mr-1 opacity-60" /> : null}{c.label}{isActive(colFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
              <span onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(60, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-black/15" /></th>)}
          </tr></thead>
          <tbody>{rows.map((c, ri) => (
            <tr key={c.id} onDoubleClick={() => { if (!editMode) onGift(c); }} onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, c }); }} className={`group hover:bg-surface2/60 ${c.active ? "" : "opacity-70"}`} style={{ height: 36 }}>
              <td className="border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 bg-surface group-hover:bg-surface2">{ri + 1}</td>
              <td className="border-b border-r border-line/50 text-center sticky left-[36px] bg-surface group-hover:bg-surface2">
                <button onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setCtx({ x: r.left, y: r.bottom + 2, c }); }} title={L("เมนู", "Actions", "操作")}
                  className="h-7 w-7 grid place-items-center rounded-md text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={15} /></button></td>
              {shown.map((col) => (
                <td key={col.key} title={canEdit(c, col) ? undefined : text(c, col.key)} className={`border-b border-r border-line/40 px-1.5 whitespace-nowrap overflow-hidden text-ellipsis ${col.right ? "text-right tnum" : ""} ${col.key === "gift" ? "bg-sky-200/40" : ""}`}>
                  {cell(c, col, ri)}
                </td>))}
            </tr>))}</tbody>
        </table>
        {!rows.length ? <p className="py-10 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5"><FilterX size={14} />{L("ไม่มีแคมเปญตามตัวกรอง", "No campaigns match", "无匹配")}</p> : null}
      </div>
      </div>
      {showSum ? (
        <aside className="w-[300px] shrink-0 rounded-xl border border-line bg-surface overflow-hidden sticky top-2 max-h-[80vh] overflow-y-auto">
          <div className="px-4 py-2.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-2"><PanelRight size={14} /><p className="text-[13px] font-semibold mr-auto">{L("สรุปรวม", "Summary", "汇总")}</p>
            <span className="text-[11px] text-white/75">{L(`${formatInt(rows.length)} แคมเปญ`, `${formatInt(rows.length)} campaigns`, `${formatInt(rows.length)} 个活动`)}</span>
            <button onClick={toggleSum} className="h-6 w-6 grid place-items-center rounded hover:bg-white/15"><X size={13} /></button></div>
          <div className="p-3 space-y-3 text-[12px]">
            <div className="grid grid-cols-2 gap-1.5">
              {(["live", "upcoming", "ended", "off"] as const).map((k) => <button key={k} onClick={() => setState(state === k ? "" : k)} className={`rounded-lg px-2.5 py-2 text-left ${tone[k]} ${state === k ? "ring-2 ring-brand/40" : ""}`}>
                <span className="block text-[18px] font-bold tnum leading-none">{formatInt(sum.status[k] ?? 0)}</span><span className="text-[11px]">{statusLabel(k)}</span></button>)}
            </div>
            <div className="flex flex-wrap gap-1">{(["gift", "auto", "coupon"] as const).map((k) => <button key={k} onClick={() => setKind(kind === k ? "" : k)} className={`h-7 px-2.5 rounded-full border text-[11.5px] ${kind === k ? "border-brand bg-brand/10 text-brand" : "border-line text-muted"}`}>{kindLabel(k)} <b className="tnum">{sum.kind[k] ?? 0}</b></button>)}</div>
            <div className="rounded-lg border border-line divide-y divide-line/70">
              {[[L("ใช้สิทธิ์แล้ว", "Uses", "使用次数"), formatInt(sum.uses)], [L("ลูกค้าที่ใช้", "Customers", "客户"), formatInt(sum.customers)], [L("ส่วนลดที่ให้ไป", "Discount given", "折扣合计"), formatTHB(sum.discount, false)], [L("ยอดขายที่เกิด", "Revenue", "销售额"), formatTHB(sum.revenue, false)]].map(([a, b]) =>
                <div key={a} className="flex items-center justify-between px-3 py-1.5"><span className="text-muted">{a}</span><b className="tnum">{b}</b></div>)}
            </div>
            {lowGifts.length ? <div><p className="font-semibold flex items-center gap-1 text-danger mb-1"><Package size={12} />{L("ของแถมใกล้หมด / หมด", "Gifts low / out", "赠品不足")}</p>
              {lowGifts.slice(0, 6).map((g) => <p key={g.name} className="flex justify-between gap-2 py-0.5"><span className="truncate" title={g.camps.join(", ")}>{g.name}</span><b className={`tnum shrink-0 ${g.qty <= 0 ? "text-danger" : "text-warn"}`}>{g.qty <= 0 ? L("หมด", "out", "缺货") : formatInt(g.qty)}</b></p>)}</div> : null}
            {sum.soon.length ? <div><p className="font-semibold flex items-center gap-1 text-warn mb-1"><Clock size={12} />{L("ใกล้หมดอายุ (7 วัน)", "Ending within 7 days", "7天内结束")}</p>
              {sum.soon.slice(0, 6).map((c) => <button key={c.id} onClick={() => onGift(c)} title={L("กดเพื่อแก้ไข", "Click to edit", "点击编辑")} className="w-full flex justify-between gap-2 py-0.5 text-left"><span className="truncate">{c.name}</span><span className="text-muted shrink-0">{c.ends_at && new Date(c.ends_at + "T00:00:00").toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" })}</span></button>)}</div> : null}
            {sum.quota.length ? <div><p className="font-semibold flex items-center gap-1 text-warn mb-1"><AlertTriangle size={12} />{L("โควตาใกล้เต็ม (≥80%)", "Quota ≥ 80% used", "配额将满")}</p>
              {sum.quota.slice(0, 6).map((c) => <p key={c.id} className="flex justify-between gap-2 py-0.5"><span className="truncate">{c.name}</span><b className="tnum shrink-0">{c.uses}/{c.usage_limit}</b></p>)}</div> : null}
            {sum.top.length ? <div><p className="font-semibold flex items-center gap-1 mb-1"><TrendingUp size={12} />{L("ยอดขายสูงสุด", "Top by revenue", "销售额最高")}</p>
              {sum.top.map((c, i) => <p key={c.id} className="flex justify-between gap-2 py-0.5"><span className="truncate">{i + 1}. {c.name}</span><b className="tnum shrink-0">{formatTHB(Number(c.revenue), false)}</b></p>)}</div> : null}
            {!lowGifts.length && !sum.soon.length && !sum.quota.length ? <p className="text-muted text-[11.5px]">{L("ไม่มีเรื่องที่ต้องระวัง: ของแถมพอ · ไม่มีแคมเปญใกล้หมดอายุ · โควตายังไม่ใกล้เต็ม", "Nothing to watch: gifts stocked · none ending soon · quotas fine", "暂无需关注事项")}</p> : null}
          </div>
        </aside>) : null}
      </div>
      {menu ? (() => { const col = cols.find((c) => c.key === menu.key)!; return (
        <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type} values={items.map((c) => text(c, col.key))} filter={colFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
          onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)} onFilter={(f) => setFilter(col.key, f)} onHide={() => saveHidden([...hidden, col.key])}
          onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(rows.map((r) => text(r, col.key)), col.label) }))} onClose={() => setMenu(null)} />); })() : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.c)} onClose={() => setCtx(null)} /> : null}
    </div>
  );
}
