"use client";

// =====================================================================
// Admin → แคมเปญ / คูปอง (v2)
//   • ขอบเขต: แบรนด์ / สาขา / ช่องทาง / ช่วงเวลา
//   • เลือกสินค้าร่วมรายการ (หลาย SKU) + เงื่อนไขจำนวน/ยอดขั้นต่ำ
//   • สิทธิ์: ลดบาท / ลด% / ของแถม (ซื้อ A แถม B)
//   • วัดผล: ใช้กี่ครั้ง, ส่วนลดรวม, ยอดขายที่เกิด, ลูกค้ากี่คน
// =====================================================================

import { useCallback, useEffect, useState } from "react";
import { PageViews } from "@/components/admin/page-views";
import {
  Ticket, Plus, Trash2, Loader2, Pencil, TrendingUp, Users, Tag, Power, Gift, Search, X, Store, Layers, BarChart3, Rows3, LayoutGrid, Network,
} from "lucide-react";
import { EmptyState, Drawer, Segmented } from "@/components/ui";
import { DEFAULT_USAGE_STATE, type UsageState } from "@/components/admin/coupon-analytics";
import { type SheetCampaign } from "@/components/admin/campaign-sheet";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { type WizCampaign, type WizProd } from "@/components/admin/gift-wizard";
import { useAdminScope } from "@/components/admin/filters";
import { useI18n } from "@/lib/i18n/provider";
import { useScopeFilter } from "@/lib/store/scope-filter";
import { SearchSelect } from "@/components/admin/search-select";
import { formatTHB } from "@/lib/money";
import { Maximize2, Minimize2, ImagePlus } from "lucide-react";
import { lazyPanel, lazyView } from "@/components/ui/lazy-view";

// โหลดเมื่อเปิดใช้ (ไม่รวมในโค้ดก้อนแรกของหน้า)
const CouponAnalytics = lazyView(() => import("@/components/admin/coupon-analytics").then((m) => m.CouponAnalytics));
const CampaignSheet = lazyView(() => import("@/components/admin/campaign-sheet").then((m) => m.CampaignSheet));
const ProductPromoView = lazyView(() => import("@/components/admin/product-promo-view").then((m) => m.ProductPromoView));
const PromoLinkMap = lazyView(() => import("@/components/admin/promo-link-map").then((m) => m.PromoLinkMap));
const GiftWizard = lazyPanel(() => import("@/components/admin/gift-wizard").then((m) => m.GiftWizard));

interface ProdRef { product_id: string | null; sku: string; name: string | null; gift_qty?: number; is_active?: boolean; brand_id?: string | null; gift_group?: string | null; gift_priority?: number }
interface Campaign {
  id: string; version: number; name: string; description: string | null; code: string | null;
  discount_type: string; discount_value: number; max_discount: number | null; min_spend: number;
  target_segment: string; starts_at: string | null; ends_at: string | null;
  usage_limit: number | null; per_customer_limit: number | null; active: boolean;
  brand_ids: string[]; branch_ids: string[]; channels: string[]; is_automatic: boolean;
  promo_type: string; eligible_scope: string; eligible_min_qty: number | null; eligible_across_sku: boolean;
  gift_mode: string | null; gift_per_qty: number | null; gift_cap: number | null;
  eligible_products: ProdRef[]; gift_products: ProdRef[]; cover_url: string | null;
  days_of_week?: number[]; time_from?: string | null; time_to?: string | null; gift_allow_skip?: boolean;
  uses: number; discount_total: number; revenue: number; customers: number;
}

const SEG_LABEL: Record<string, string> = { all: "ทุกคน", new: "ลูกค้าใหม่", returning: "ซื้อซ้ำ", vip: "VIP", lost: "หายไป" };
const SEG_OPTS = Object.entries(SEG_LABEL).map(([v, label]) => ({ v, label }));
const CHANNELS: { v: string; label: string }[] = [
  { v: "offline", label: "หน้าร้าน" }, { v: "online_shopee", label: "Shopee" }, { v: "online_lazada", label: "Lazada" },
  { v: "online_tiktok", label: "TikTok" }, { v: "online_website", label: "เว็บไซต์" }, { v: "event", label: "อีเวนต์" },
  { v: "b2b", label: "ขายส่ง" }, { v: "other", label: "อื่นๆ" },
];

const EMPTY = {
  id: "", version: 0, name: "", description: "", code: "", discount_type: "amount", discount_value: "",
  max_discount: "", min_spend: "", target_segment: "all", starts_at: "", ends_at: "",
  usage_limit: "", per_customer_limit: "1", active: true,
  brand_ids: [] as string[], branch_ids: [] as string[], channels: [] as string[], is_automatic: false,
  promo_type: "discount", eligible_scope: "all", eligible_min_qty: "", eligible_across_sku: true,
  gift_mode: "per_bill", gift_per_qty: "1", gift_cap: "",
  eligible: [] as ProdRef[], gifts: [] as ProdRef[],
  cover_url: "",
  days_of_week: [] as number[], time_from: "", time_to: "", gift_allow_skip: false,
};
type FormState = typeof EMPTY;

function fmtDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
}

export default function AdminCampaignsPage() {
  const { brands, branches } = useAdminScope();
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const segLabel = (v: string) =>
    v === "all" ? L("ทุกคน", "Everyone", "所有人")
      : v === "new" ? L("ลูกค้าใหม่", "New customers", "新客户")
        : v === "returning" ? L("ซื้อซ้ำ", "Returning", "复购")
          : v === "vip" ? "VIP"
            : v === "lost" ? L("หายไป", "Lost", "流失")
              : (SEG_LABEL[v] ?? v);
  const channelLabel = (v: string) =>
    v === "offline" ? L("หน้าร้าน", "Store front", "门店")
      : v === "online_website" ? L("เว็บไซต์", "Website", "网站")
        : v === "event" ? L("อีเวนต์", "Event", "活动")
          : v === "b2b" ? L("ขายส่ง", "Wholesale", "批发")
            : v === "other" ? L("อื่นๆ", "Other", "其他")
              : (CHANNELS.find((c) => c.v === v)?.label ?? v);
  const { brandId: fBrand, branchId: fBranch } = useScopeFilter();
  const [items, setItems] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"manage" | "usage">("manage");
  const [usageCampaign, setUsageCampaign] = useState<string>("");
  // สถานะของแท็บวิเคราะห์ (ช่วงวันที่/ตัวกรอง/มิติ) — ผูกกับ "มุมมอง" ของหน้า บันทึก/แชร์ได้
  const [usageState, setUsageState] = useState<UsageState>(DEFAULT_USAGE_STATE);
  const [expanded, setExpanded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  // มุมมองตาราง (ค่าเริ่มต้น) / การ์ด · แผงตั้งของแถมแบบง่าย
  const { employee } = useSession();
  const canMap = can(employee, "campaign.map");
  const [view, setView] = useState<"table" | "cards" | "product" | "map">(() => { try { const v = localStorage.getItem("campaigns.view"); return v === "cards" || v === "product" || v === "map" ? v : "table"; } catch { return "table"; } });
  const setV = (v: "table" | "cards" | "product" | "map") => { setView(v); try { localStorage.setItem("campaigns.view", v); } catch { /* ไม่มีที่เก็บ */ } };
  const [gift, setGift] = useState<null | { initial?: WizCampaign | null; preset?: WizProd[] }>(null);
  const [promoQ, setPromoQ] = useState("");
  // เปิดจากแท็บสินค้า: /admin/campaigns?gift_for=[{product_id,sku,name}]
  useEffect(() => {
    try { const sp0 = new URLSearchParams(window.location.search), po = sp0.get("promo_of");
      if (po) { setPromoQ(po); setView("product"); window.history.replaceState(null, "", window.location.pathname); return; }
      const raw = sp0.get("gift_for"); if (!raw) return;
      const list = JSON.parse(raw) as WizProd[]; if (Array.isArray(list) && list.length) setGift({ preset: list.slice(0, 50) });
      window.history.replaceState(null, "", window.location.pathname);
    } catch { /* ลิงก์ไม่ถูกต้อง */ }
  }, []);
  // แก้ในตาราง (โหมดแก้ไข): ส่งแคมเปญเดิมทั้งก้อน + ช่องที่เปลี่ยน ผ่านตัวบันทึกเดิม (ตรวจครบเหมือนฟอร์ม · กันชนเวอร์ชัน)
  const saveField = async (c: SheetCampaign, patch: Record<string, unknown>): Promise<string | null> => {
    try {
      const body = { ...c, ...patch, id: c.id, version: c.version, eligible_products: c.eligible_products, gift_products: c.gift_products };
      const r = await fetch("/api/admin/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { await load(); return String(j.error ?? r.statusText); }
      setItems((list) => list.map((x) => (x.id === c.id ? ({ ...x, ...patch, version: j.version ?? x.version + 1 } as Campaign) : x)));
      return null;
    } catch (e) { return e instanceof Error ? e.message : String(e); }
  };
  const duplicate = (c: Campaign) => {
    if (c.promo_type === "gift") { setGift({ initial: { ...c, id: undefined, version: undefined, name: `${c.name} (${L("สำเนา", "copy", "副本")})` } as unknown as WizCampaign }); return; }
    openEdit(c); setForm((f) => ({ ...f, id: "", version: 0, name: `${c.name} (${L("สำเนา", "copy", "副本")})`, code: "" }));
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const j = await fetch("/api/admin/campaigns").then((r) => r.json());
      setItems(Array.isArray(j.campaigns) ? j.campaigns : []);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  function openNew() { setForm(EMPTY); setErr(""); setExpanded(false); setOpen(true); }
  function openEdit(c: Campaign) {
    setExpanded(false);
    setForm({
      id: c.id, version:c.version, name: c.name, description: c.description ?? "", code: c.code ?? "",
      discount_type: c.discount_type, discount_value: String(c.discount_value ?? ""),
      max_discount: c.max_discount != null ? String(c.max_discount) : "",
      min_spend: String(c.min_spend ?? ""), target_segment: c.target_segment,
      starts_at: c.starts_at ?? "", ends_at: c.ends_at ?? "",
      usage_limit: c.usage_limit != null ? String(c.usage_limit) : "",
      per_customer_limit: c.per_customer_limit != null ? String(c.per_customer_limit) : "",
      active: c.active,
      brand_ids: c.brand_ids ?? [], branch_ids: c.branch_ids ?? [], channels: c.channels ?? [],
      is_automatic: !!c.is_automatic, promo_type: c.promo_type ?? "discount",
      eligible_scope: c.eligible_scope ?? "all",
      eligible_min_qty: c.eligible_min_qty != null ? String(c.eligible_min_qty) : "",
      eligible_across_sku: c.eligible_across_sku ?? true,
      gift_mode: c.gift_mode ?? "per_bill", gift_per_qty: String(c.gift_per_qty ?? 1),
      gift_cap: c.gift_cap != null ? String(c.gift_cap) : "",
      eligible: c.eligible_products ?? [], gifts: [...(c.gift_products ?? [])].sort((a, b) => (a.gift_priority ?? 0) - (b.gift_priority ?? 0)),
      cover_url: c.cover_url ?? "",
      days_of_week: c.days_of_week ?? [], time_from: (c.time_from ?? "").slice(0, 5), time_to: (c.time_to ?? "").slice(0, 5), gift_allow_skip: !!c.gift_allow_skip,
    });
    setErr(""); setOpen(true);
  }

  async function onPickCover(file: File | undefined) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { setErr(L("รูปใหญ่เกิน 3MB", "Image exceeds 3MB", "图片超过3MB")); return; }
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, cover_url: String(reader.result) }));
    reader.readAsDataURL(file);
  }

  async function save() {
    if (!form.name.trim()) { setErr(L("ต้องใส่ชื่อแคมเปญ", "Please enter a campaign name", "请输入活动名称")); return; }
    if (form.promo_type === "gift" && form.gifts.length === 0) { setErr(L("แคมเปญของแถม ต้องเลือกสินค้าของแถมอย่างน้อย 1 รายการ", "Gift campaign requires at least 1 gift product", "赠品活动至少需选择1件赠品")); return; }
    setSaving(true); setErr("");
    try {
      // อัปโหลดรูปปกก่อน ถ้าเป็นรูปใหม่ (data URL)
      let coverUrl = form.cover_url;
      if (coverUrl.startsWith("data:")) {
        setUploading(true);
        const up = await fetch("/api/admin/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: coverUrl }) }).then((r) => r.json());
        setUploading(false);
        if (up.url) coverUrl = up.url; else { setErr(up.error ?? L("อัปโหลดรูปไม่สำเร็จ", "Image upload failed", "图片上传失败")); setSaving(false); return; }
      }
      const body = {
        ...(form.id ? { id: form.id } : {}),
        version:form.version, name: form.name, description: form.description, code: form.code,
        discount_type: form.discount_type, discount_value: Number(form.discount_value || 0),
        max_discount: form.max_discount, min_spend: Number(form.min_spend || 0),
        target_segment: form.target_segment, starts_at: form.starts_at || null, ends_at: form.ends_at || null,
        usage_limit: form.usage_limit, per_customer_limit: form.per_customer_limit, active: form.active,
        brand_ids: form.brand_ids, branch_ids: form.branch_ids, channels: form.channels, is_automatic: form.is_automatic,
        promo_type: form.promo_type, eligible_scope: form.eligible_scope,
        eligible_min_qty: form.eligible_min_qty, eligible_across_sku: form.eligible_across_sku,
        gift_mode: form.gift_mode, gift_per_qty: form.gift_per_qty, gift_cap: form.gift_cap,
        eligible_products: form.eligible, gift_products: form.gifts.map((g, i) => ({ ...g, gift_priority: i + 1 })),
        cover_url: coverUrl || null,
        days_of_week: form.days_of_week, time_from: form.time_from || null, time_to: form.time_to || null, gift_allow_skip: form.gift_allow_skip,
      };
      const res = await fetch("/api/admin/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json();
      if (res.ok) { setOpen(false); await load(); } else setErr(j.error ?? L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    } finally { setSaving(false); }
  }

  async function toggleActive(c: Campaign) {
    const response = await fetch("/api/admin/campaigns", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, version:c.version, active: !c.active }) });
    if (!response.ok) { const data = await response.json(); setErr(data.error || L("เปลี่ยนสถานะแคมเปญไม่สำเร็จ", "Failed to change campaign status", "更改活动状态失败")); return; }
    setErr(""); await load();
  }
  async function remove(c: Campaign) {
    if (!confirm(L(`เก็บแคมเปญ "${c.name}" เข้าประวัติและปิดใช้งาน?`, `Delete campaign "${c.name}"?`, `删除活动 "${c.name}"？`))) return;
    const response=await fetch(`/api/admin/campaigns?id=${c.id}&version=${c.version}`, { method: "DELETE" });
    if(!response.ok){const data=await response.json();setErr(data.error||L("เก็บเข้าประวัติไม่สำเร็จ", "Failed to archive", "归档失败"));return;}
    setItems((p) => p.filter((x) => x.id !== c.id));
  }

  const discLabel = (c: Campaign) => {
    const n = c.gift_products?.length ?? 0;
    if (c.promo_type === "gift") return L(`ของแถม ${n} รายการ`, `${n} gift items`, `${n} 件赠品`);
    if (c.discount_type === "percent") {
      const cap = c.max_discount
        ? L(` (สูงสุด ${formatTHB(c.max_discount, false)})`, ` (max ${formatTHB(c.max_discount, false)})`, `（最高 ${formatTHB(c.max_discount, false)}）`)
        : "";
      return L(`ลด ${c.discount_value}%`, `${c.discount_value}% off`, `减 ${c.discount_value}%`) + cap;
    }
    return L(`ลด ${formatTHB(c.discount_value, false)}`, `${formatTHB(c.discount_value, false)} off`, `减 ${formatTHB(c.discount_value, false)}`);
  };
  const brandName = (id: string) => brands.find((b) => b.id === id)?.name ?? id;
  const branchName = (id: string) => { const b = branches.find((x) => x.id === id); return b ? (b.name_th ?? b.name) : id; };

  // กรองตามตัวกรองแบรนด์/สาขาบน topbar (แคมเปญส่วนกลาง = array ว่าง แสดงเสมอ)
  const shownItems = items.filter((c) => {
    const brs = c.brand_ids ?? []; const bchs = c.branch_ids ?? [];
    if (fBrand && brs.length > 0 && !brs.includes(fBrand)) return false;
    if (fBranch && bchs.length > 0 && !bchs.includes(fBranch)) return false;
    return true;
  });

  function toggleArr(key: "brand_ids" | "branch_ids" | "channels", v: string) {
    setForm((f) => ({ ...f, [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] }));
  }
  function addProd(list: "eligible" | "gifts", p: ProdRef) {
    setForm((f) => (f[list].some((x) => x.sku === p.sku) ? f : { ...f, active: p.is_active === false ? false : f.active, [list]: [...f[list], { ...p, gift_qty: list === "gifts" ? 1 : undefined }] }));
  }
  function rmProd(list: "eligible" | "gifts", sku: string) {
    setForm((f) => ({ ...f, [list]: f[list].filter((x) => x.sku !== sku) }));
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 w-full">
      {err && !open ? <p role="alert" className="text-sm text-danger bg-danger/10 rounded-xl px-3 py-2">{err}</p> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Ticket size={22} /> {L("แคมเปญ / คูปอง", "Campaigns / Coupons", "活动 / 优惠券")}
            <PageViews<{ tab: typeof tab; usage?: UsageState }> report="campaigns" state={{ tab, usage: usageState }} onApply={(v) => { setTab(v.tab ?? "manage"); setUsageState({ ...DEFAULT_USAGE_STATE, ...(v.usage ?? {}) }); }} normalize={(v) => ({ ...v, usage: v.usage ? { ...v.usage, from: v.usage.range === "custom" ? v.usage.from : undefined, to: v.usage.range === "custom" ? v.usage.to : undefined } : undefined })} /></h1>
          <p className="text-sm text-muted mt-0.5">{L("ตั้งเงื่อนไขละเอียด — ขอบเขตแบรนด์/สาขา เลือก SKU และของแถม แล้ววัดผล", "Set detailed conditions — brand/branch scope, choose SKUs and gifts, then measure results", "设置详细条件 — 品牌/门店范围，选择SKU和赠品，然后衡量效果")}</p>
        </div>
        {tab === "manage" && (
          <div className="flex flex-wrap items-center gap-2">
            <div data-guide="promo-view-switch" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
              <button data-guide="promo-view-product" onClick={() => setV("product")} title={L("ตามสินค้า", "By product", "按商品")} className={`h-9 px-2.5 grid place-items-center rounded-[10px] text-[12px] ${view === "product" ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L("ตามสินค้า", "By product", "按商品")}</button>
              {canMap ? <button data-guide="promo-view-map" onClick={() => setV("map")} title={L("แผนผังสินค้าที่ผูกกัน", "Linked products map", "商品关联图")} className={`h-9 px-2.5 inline-flex items-center gap-1 rounded-[10px] text-[12px] ${view === "map" ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}><Network size={14} />{L("แผนผัง", "Map", "关系图")}</button> : null}
              <button onClick={() => setV("table")} title={L("ตาราง", "Table", "表格")} className={`h-9 w-9 grid place-items-center rounded-[10px] ${view === "table" ? "bg-surface shadow-sm" : "text-muted"}`}><Rows3 size={15} /></button>
              <button onClick={() => setV("cards")} title={L("การ์ด", "Cards", "卡片")} className={`h-9 w-9 grid place-items-center rounded-[10px] ${view === "cards" ? "bg-surface shadow-sm" : "text-muted"}`}><LayoutGrid size={15} /></button>
            </div>
            <button data-guide="promo-create-btn" onClick={() => setGift({})} className="h-10 px-4 rounded-2xl bg-brand text-brandInk text-sm font-bold inline-flex items-center gap-2">
              <Plus size={16} /> {L("สร้างโปร", "New promotion", "新建促销")}
            </button>
          </div>
        )}
      </div>

      <span data-guide="promo-tabs" className="inline-flex"><Segmented value={tab} onChange={(v) => setTab(v as "manage" | "usage")} options={[
        { value: "manage", label: L("จัดการแคมเปญ", "Manage", "管理") },
        { value: "usage", label: <span data-guide="promo-tab-usage">{L("วิเคราะห์การใช้งาน", "Usage analytics", "使用分析")}</span> },
      ]} /></span>

      {tab === "usage" ? <CouponAnalytics initialCampaign={usageCampaign} state={usageState} onState={setUsageState} /> : loading ? (
        <div className="py-20 text-center text-muted"><Loader2 className="inline animate-spin" size={20} /> {L("กำลังโหลด…", "Loading…", "加载中…")}</div>
      ) : shownItems.length === 0 ? (
        <EmptyState icon={<Ticket size={26} />} title={items.length ? L("ไม่ตรงกับตัวกรอง", "No match for filter", "无匹配筛选") : L("ยังไม่มีแคมเปญ", "No campaigns yet", "暂无活动")} body={items.length ? L("ลองเปลี่ยนแบรนด์/สาขาบนแถบบน", "Try changing the brand/branch on the top bar", "请尝试更改顶栏的品牌/门店") : L("กด “สร้างแคมเปญ” เพื่อเริ่ม", "Tap “Create campaign” to start", "点击“创建活动”开始")} />
      ) : view === "map" && canMap ? (
        <PromoLinkMap items={shownItems as unknown as SheetCampaign[]} brandName={brandName} onOpen={(c) => setGift({ initial: c as unknown as WizCampaign })} onByProduct={(q) => { setPromoQ(q); setV("product"); }} />
      ) : view === "product" ? (
        <ProductPromoView key={promoQ} initialQ={promoQ} items={shownItems as unknown as SheetCampaign[]} brands={brands} brandName={brandName} onOpen={(c) => setGift({ initial: c as unknown as WizCampaign })} />
      ) : view === "table" ? (
        <CampaignSheet items={shownItems as unknown as SheetCampaign[]} brandName={brandName} brands={brands} branches={branches as { id: string; code: string; name: string; name_th: string | null }[]}
          channels={CHANNELS.map((ch) => ({ v: ch.v, label: channelLabel(ch.v) }))}
          onSaveField={saveField} onNewGift={() => setGift({})} onNewAdvanced={openNew}
          onEdit={(c) => openEdit(c as unknown as Campaign)} onGift={(c) => setGift({ initial: c as unknown as WizCampaign })} onDuplicate={(c) => duplicate(c as unknown as Campaign)}
          onToggle={(c) => void toggleActive(c as unknown as Campaign)} onArchive={(c) => void remove(c as unknown as Campaign)} onReport={(id) => setReportId(id)} onUsage={(id) => { setUsageCampaign(id); setTab("usage"); }} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shownItems.map((c) => (
            <div key={c.id} className={`p-4 rounded-2xl border bg-surface ${c.active ? "border-line" : "border-line opacity-60"}`}>
              <div className="flex items-start gap-3">
                {c.cover_url && (
                  <img src={c.cover_url} alt={c.name} className="w-16 h-16 rounded-xl object-cover border border-line shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{c.name}</span>
                    {c.promo_type === "gift" && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand text-brandInk inline-flex items-center gap-1"><Gift size={10} />{L("ของแถม", "Gift", "赠品")}</span>}
                    {c.is_automatic ? <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface2 text-muted">{L("อัตโนมัติ", "Automatic", "自动")}</span>
                      : c.code ? <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-brand/10 text-brand">{c.code}</span> : null}
                    {!c.active && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface2 text-danger border border-line">{L("ปิดอยู่", "Disabled", "已停用")}</span>}
                  </div>
                  <div className="text-xs text-muted mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span className="inline-flex items-center gap-1 font-semibold text-ink/80"><Tag size={11} />{discLabel(c)}</span>
                    {c.min_spend > 0 && <span>{L("ซื้อขั้นต่ำ", "Min spend", "最低消费")} {formatTHB(c.min_spend, false)}</span>}
                    {(c.starts_at || c.ends_at) && <span>{fmtDate(c.starts_at)}–{fmtDate(c.ends_at)}</span>}
                    <span>{segLabel(c.target_segment)}</span>
                  </div>
                  <div className="text-[11px] text-muted mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                    {(c.brand_ids?.length ?? 0) > 0 && <span className="inline-flex items-center gap-1"><Layers size={10} />{c.brand_ids.map(brandName).join(", ")}</span>}
                    {(c.branch_ids?.length ?? 0) > 0 && <span className="inline-flex items-center gap-1"><Store size={10} />{c.branch_ids.length} {L("สาขา", "branches", "门店")}</span>}
                    {(c.eligible_products?.length ?? 0) > 0 && <span>· {L("สินค้าร่วม", "Eligible", "参与商品")} {c.eligible_products.length} SKU</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setReportId(c.id)} title={L("สรุปย่อ", "Quick report", "快报")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2"><BarChart3 size={15} /></button>
                  <button onClick={() => { setUsageCampaign(c.id); setTab("usage"); }} title={L("วิเคราะห์การใช้งานเชิงลึก", "Deep usage analytics", "深度分析")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2"><TrendingUp size={15} /></button>
                  <button onClick={() => void toggleActive(c)} title={c.active ? L("ปิด", "Disable", "停用") : L("เปิด", "Enable", "启用")} className={`h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 ${c.active ? "text-ink" : "text-muted"}`}><Power size={15} /></button>
                  <button onClick={() => openEdit(c)} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2"><Pencil size={15} /></button>
                  <button onClick={() => void remove(c)} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-surface2"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-line">
                <Stat label={L("ใช้", "Uses", "使用")} value={String(c.uses)} />
                <Stat label={L("ลูกค้า", "Customers", "客户")} value={String(c.customers)} icon={<Users size={12} />} />
                <Stat label={L("ส่วนลดรวม", "Total discount", "折扣合计")} value={formatTHB(c.discount_total, false)} />
                <Stat label={L("ยอดขายที่เกิด", "Revenue", "销售额")} value={formatTHB(c.revenue, false)} icon={<TrendingUp size={12} />} />
              </div>
            </div>
          ))}
        </div>
      )}

      {gift ? <GiftWizard onAdvanced={() => { setGift(null); openNew(); }} initial={gift.initial} presetBuy={gift.preset} brands={brands} branches={branches as { id: string; code: string; name: string; name_th: string | null }[]} onClose={() => setGift(null)} onSaved={() => { setGift(null); void load(); }} onUsage={(id) => setReportId(id)} /> : null}
      {/* ฟอร์มสร้าง/แก้แคมเปญ — Drawer ด้านขวา (เห็นรายการแคมเปญด้านหลังได้) */}
      <Drawer open={open} onClose={() => setOpen(false)} width={expanded ? "xl" : "lg"}
        subtitle={L("ตั้งรูปปก ส่วนลด/ของแถม สินค้าที่ร่วม และข้อจำกัด", "Cover, discount/gifts, products and limits", "封面、折扣/赠品、商品和限制")}
        title={
          <span className="flex items-center gap-2">
            {form.id ? L("แก้ไขแคมเปญ", "Edit campaign", "编辑活动") : L("สร้างแคมเปญ", "Create campaign", "创建活动")}
            <button type="button" onClick={() => setExpanded((e) => !e)} title={expanded ? L("ย่อ", "Collapse", "收起") : L("ขยาย", "Expand", "展开")}
              className="h-7 w-7 grid place-items-center rounded-lg text-muted hover:bg-surface2">
              {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </span>
        }
        footer={
          <>
            <span className="flex-1" />
            <button onClick={() => setOpen(false)} className="h-10 px-4 rounded-xl bg-surface2 text-sm font-semibold text-muted">{L("ยกเลิก", "Cancel", "取消")}</button>
            <button onClick={() => void save()} disabled={saving || !form.name.trim()} className="h-10 px-5 rounded-xl bg-brand text-brandInk text-sm font-bold disabled:opacity-50 inline-flex items-center gap-1.5">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null} {uploading ? L("กำลังอัปโหลด…", "Uploading…", "上传中…") : L("บันทึก", "Save", "保存")}
            </button>
          </>
        }
      >
        <div className="space-y-5 p-5">
          {err && <p className="text-xs text-danger bg-danger/10 rounded-lg px-3 py-2">{err}</p>}

          {/* ข้อมูลหลัก */}
          <Section title={L("ข้อมูลหลัก", "Main info", "基本信息")}>
            {/* รูปปกแคมเปญ */}
            <div>
              <div className="text-xs text-muted mb-1.5">{L("รูปปกแคมเปญ (พนักงานหน้าร้านเห็นตอนเลือก)", "Campaign cover image (shown to store staff when selecting)", "活动封面图（门店员工选择时可见）")}</div>
              <div className="flex items-center gap-3">
                <div className="w-28 h-20 rounded-xl border border-line bg-surface2/60 overflow-hidden grid place-items-center shrink-0">
                  {form.cover_url
                    ? <img src={form.cover_url} alt={L("ปก", "Cover", "封面")} className="w-full h-full object-cover" />
                    : <ImagePlus size={22} className="text-muted" />}
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="h-9 px-3 rounded-lg bg-surface2 text-sm font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 w-fit">
                    <ImagePlus size={14} /> {form.cover_url ? L("เปลี่ยนรูป", "Change image", "更换图片") : L("เลือกรูป", "Select image", "选择图片")}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden"
                      onChange={(e) => void onPickCover(e.target.files?.[0])} />
                  </label>
                  {form.cover_url && <button type="button" onClick={() => setForm({ ...form, cover_url: "" })} className="text-xs text-danger hover:underline w-fit">{L("ลบรูป", "Remove image", "删除图片")}</button>}
                  <span className="text-[11px] text-muted">PNG/JPG/WEBP ≤ 3MB</span>
                </div>
              </div>
            </div>
            <Field label={L("ชื่อแคมเปญ *", "Campaign name *", "活动名称 *")}><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} placeholder={L("เช่น ซื้อกล้อง 70mai แถมเมม", "e.g. Buy a 70mai camera, get a memory card", "例如：购买70mai摄像头赠送存储卡")} /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex items-center gap-2 text-sm cursor-pointer pt-5">
                <input type="checkbox" checked={form.is_automatic} onChange={(e) => setForm({ ...form, is_automatic: e.target.checked })} className="w-4 h-4 accent-current" />
                {L("โปรอัตโนมัติ (ไม่ต้องกรอกรหัส)", "Automatic promo (no code needed)", "自动优惠（无需输入代码）")}
              </label>
              {!form.is_automatic && <Field label={L("รหัสคูปอง", "Coupon code", "优惠券代码")}><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className={`${inp} font-mono`} placeholder="NEW100" /></Field>}
            </div>
          </Section>

          {/* ขอบเขต */}
          <Section title={L("ขอบเขต", "Scope", "范围")}>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <div className="text-xs text-muted mb-1.5">{L("แบรนด์", "Brand", "品牌")}</div>
                <SearchSelect allLabel={L("ทุกแบรนด์", "All brands", "全部品牌")} placeholder={L("ค้นหาแบรนด์…", "Search brands…", "搜索品牌…")}
                  options={brands.map((b) => ({ v: b.id, label: b.name }))}
                  selected={form.brand_ids} onChange={(next) => setForm((f) => ({ ...f, brand_ids: next }))} />
              </div>
              <div>
                <div className="text-xs text-muted mb-1.5">{L("สาขา", "Branch", "门店")}</div>
                <SearchSelect allLabel={L("ทุกสาขา", "All branches", "全部门店")} placeholder={L("ค้นหาสาขา…", "Search branches…", "搜索门店…")}
                  options={branches.map((b) => ({ v: b.id, label: b.name_th ?? b.name, sub: b.code }))}
                  selected={form.branch_ids} onChange={(next) => setForm((f) => ({ ...f, branch_ids: next }))} />
              </div>
            </div>
            <MultiChips label={L("ช่องทาง (ว่าง = ทุกช่องทาง)", "Channels (empty = all channels)", "渠道（留空 = 全部渠道）")} opts={CHANNELS.map((ch) => ({ v: ch.v, label: channelLabel(ch.v) }))} sel={form.channels} onToggle={(v) => toggleArr("channels", v)} />
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={L("เริ่ม", "Start", "开始")}><input type="date" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} className={inp} /></Field>
              <Field label={L("สิ้นสุด", "End", "结束")}><input type="date" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} className={inp} /></Field>
            </div>
            {/* ช่วงเวลาในวัน / วันในสัปดาห์ — ว่าง = ทุกวันทั้งวัน · เวลาข้ามคืนได้ (เช่น 22:00–02:00) */}
            <div>
              <div className="text-xs text-muted mb-1.5">{L("เฉพาะวัน (ไม่เลือก = ทุกวัน)", "Only on days (none = every day)", "仅限星期（不选=每天）")}</div>
              <div className="flex flex-wrap gap-1.5">
                {[L("อา", "Sun", "日"), L("จ", "Mon", "一"), L("อ", "Tue", "二"), L("พ", "Wed", "三"), L("พฤ", "Thu", "四"), L("ศ", "Fri", "五"), L("ส", "Sat", "六")].map((d, i) => (
                  <button key={i} type="button" onClick={() => setForm((f) => ({ ...f, days_of_week: f.days_of_week.includes(i) ? f.days_of_week.filter((x) => x !== i) : [...f.days_of_week, i].sort() }))}
                    className={`h-8 min-w-[40px] px-2 rounded-full text-xs font-semibold ${form.days_of_week.includes(i) ? "bg-brand text-brandInk" : "bg-surface2 text-muted"}`}>{d}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={L("ตั้งแต่เวลา (ไม่ใส่ = ทั้งวัน)", "From time (empty = all day)", "开始时间（空=全天）")}><input type="time" value={form.time_from} onChange={(e) => setForm({ ...form, time_from: e.target.value })} className={inp} /></Field>
              <Field label={L("ถึงเวลา", "Until time", "结束时间")}><input type="time" value={form.time_to} onChange={(e) => setForm({ ...form, time_to: e.target.value })} className={inp} /></Field>
            </div>
            {form.days_of_week.length || form.time_from || form.time_to ? <p className="text-[11px] text-muted">{L("หน้าร้านเห็นสิทธิ์นี้เฉพาะช่วงที่ตั้ง (เวลาไทย) · เซิร์ฟเวอร์ตรวจซ้ำตอนชำระเงิน", "Stores only see this offer in the window (Bangkok time) · re-checked at payment", "仅在设定时段内有效")}</p> : null}
          </Section>

          {([...form.eligible, ...form.gifts].some(p=>p.is_active === false)) ? <p className="rounded-xl bg-warn/10 border border-warn/30 px-3 py-2 text-xs text-warn">{L("มีสินค้าที่ยังไม่เปิดขาย จึงตั้งเป็นแคมเปญแบบร่าง กรุณาตรวจและเปิดใช้งานสินค้าก่อนเปิดแคมเปญ", "Inactive products selected. This is a draft until products are reviewed and activated.", "包含未启用商品，请先审核启用商品再启用活动")}</p> : null}
          {/* สินค้าร่วมรายการ */}
          <Section title={L("สินค้าร่วมรายการ", "Eligible products", "参与商品")}>
            <div className="flex gap-2">
              {(["all", "selected"] as const).map((v) => (
                <button key={v} onClick={() => setForm({ ...form, eligible_scope: v })} className={`px-3 h-8 rounded-full text-xs font-semibold ${form.eligible_scope === v ? "bg-brand text-brandInk" : "bg-surface2 text-muted"}`}>
                  {v === "all" ? L("ทุกสินค้า", "All products", "全部商品") : L("เลือก SKU", "Select SKU", "选择SKU")}
                </button>
              ))}
            </div>
            {form.eligible_scope === "selected" && (
              <>
                <ProductPicker brandName={brandName} onPick={(p) => addProd("eligible", p)} />
                <ProdList list={form.eligible} brandName={brandName} onRemove={(sku) => rmProd("eligible", sku)} />
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label={L("จำนวนขั้นต่ำ (สินค้าร่วม)", "Min quantity (eligible)", "最低数量（参与商品）")}><input type="number" value={form.eligible_min_qty} onChange={(e) => setForm({ ...form, eligible_min_qty: e.target.value })} className={inp} placeholder={L("ไม่กำหนด", "Not set", "不限")} /></Field>
                  <label className="flex items-center gap-2 text-sm cursor-pointer pt-5">
                    <input type="checkbox" checked={form.eligible_across_sku} onChange={(e) => setForm({ ...form, eligible_across_sku: e.target.checked })} className="w-4 h-4 accent-current" />
                    {L("นับรวมข้าม SKU ได้", "Can count across SKUs", "可跨SKU累计")}
                  </label>
                </div>
              </>
            )}
          </Section>

          {/* สิทธิ์ประโยชน์ */}
          <Section title={L("สิทธิ์ประโยชน์", "Benefits", "优惠")}>
            <div className="flex gap-2">
              {(["discount", "gift"] as const).map((v) => (
                <button key={v} onClick={() => setForm({ ...form, promo_type: v })} className={`px-3 h-8 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${form.promo_type === v ? "bg-brand text-brandInk" : "bg-surface2 text-muted"}`}>
                  {v === "gift" ? <><Gift size={12} /> {L("ของแถม", "Gift", "赠品")}</> : <><Tag size={12} /> {L("ส่วนลด", "Discount", "折扣")}</>}
                </button>
              ))}
            </div>

            {form.promo_type === "discount" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Field label={L("ประเภทส่วนลด", "Discount type", "折扣类型")}>
                  <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className={inp}>
                    <option value="amount">{L("จำนวนเงิน (บาท)", "Amount (THB)", "金额（泰铢）")}</option><option value="percent">{L("เปอร์เซ็นต์ (%)", "Percent (%)", "百分比（%）")}</option>
                  </select>
                </Field>
                <Field label={form.discount_type === "percent" ? L("ลดกี่ %", "Percent off", "折扣百分比") : L("ลดกี่บาท", "Amount off (THB)", "折扣金额")}><input type="number" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} className={inp} /></Field>
                {form.discount_type === "percent" && <Field label={L("ส่วนลดสูงสุด (บาท)", "Max discount (THB)", "最高折扣（泰铢）")}><input type="number" value={form.max_discount} onChange={(e) => setForm({ ...form, max_discount: e.target.value })} className={inp} placeholder={L("ไม่จำกัด", "Unlimited", "不限")} /></Field>}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-muted">{L("เลือกสินค้าของแถม (จะถูกเพิ่มในบิลราคา ฿0 แต่ตัดสต๊อก + คิดต้นทุน)", "Select gift products (added to the bill at ฿0 but deducts stock + counts cost)", "选择赠品（以 ฿0 加入单据，但扣减库存并计入成本）")}</div>
                <div className="text-[11px] text-muted">{L("ของแถมเลือกได้จากทุกแบรนด์ (เช่น ซื้อกล้อง 70mai แถมอุปกรณ์ Mova) และหลายแบรนด์ในแคมเปญเดียว — สาขาต้องมีสต๊อกของแถมนั้น", "Gifts can come from any brand (e.g. buy a 70mai camera, get a Mova accessory), including several brands in one campaign. The branch must stock the gift.", "赠品可来自任意品牌（如购买70mai摄像头赠送Mova配件），同一活动可含多个品牌；门店需有该赠品库存")}</div>
                <ProductPicker brandName={brandName} onPick={(p) => addProd("gifts", p)} />
                <ProdList list={form.gifts} brandName={brandName} gift onRemove={(sku) => rmProd("gifts", sku)} onQty={(sku, q) => setForm((f) => ({ ...f, gifts: f.gifts.map((x) => x.sku === sku ? { ...x, gift_qty: q } : x) }))}
                  onGroup={(sku, g) => setForm((f) => ({ ...f, gifts: f.gifts.map((x) => x.sku === sku ? { ...x, gift_group: g } : x) }))}
                  onMove={(sku, d) => setForm((f) => { const a = [...f.gifts], i = a.findIndex((x) => x.sku === sku), j = i + d; if (i < 0 || j < 0 || j >= a.length) return f; [a[i], a[j]] = [a[j], a[i]]; return { ...f, gifts: a }; })} />
                {form.gifts.length > 1 ? <p className="text-[11px] text-muted">{L("ของแถมกลุ่มเดียวกัน = ลูกค้าได้ 1 ตัว · ระบบเลือกตัวบนสุดที่มีของให้อัตโนมัติ (ลำดับสำรองตามลูกศร) · หน้าร้านกดเปลี่ยนได้ · ไม่ใส่กลุ่ม = แถมทุกตัว", "Gifts in the same group = customer gets 1 · the top available one is picked automatically (order = fallback) · stores can switch · no group = always given", "同组赠品=顾客获得1件 · 自动选择最上方有货的 · 门店可更换 · 不分组=全部赠送")}</p> : null}
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.gift_allow_skip} onChange={(e) => setForm({ ...form, gift_allow_skip: e.target.checked })} className="w-4 h-4 accent-current" />
                  {L("ถ้าของแถมหมดทุกตัว ให้ขายสินค้าหลักต่อได้ (ไม่มีของแถม)", "If every gift option is out, allow selling without a gift", "赠品全部缺货时允许无赠品销售")}
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <Field label={L("รูปแบบแถม", "Gift mode", "赠送方式")}>
                    <select value={form.gift_mode} onChange={(e) => setForm({ ...form, gift_mode: e.target.value })} className={inp}>
                      <option value="per_bill">{L("แถม 1 ชุด/บิล", "1 set per bill", "每单赠1套")}</option><option value="per_item">{L("ทุกจำนวนที่ซื้อ", "Per quantity bought", "按购买数量")}</option>
                    </select>
                  </Field>
                  {form.gift_mode === "per_item" && <Field label={L("ซื้อร่วมทุกกี่ชิ้น", "Buy every N pieces", "每购买几件")}><input type="number" value={form.gift_per_qty} onChange={(e) => setForm({ ...form, gift_per_qty: e.target.value })} className={inp} /></Field>}
                  <Field label={L("เพดานของแถม/บิล", "Gift cap per bill", "每单赠品上限")}><input type="number" value={form.gift_cap} onChange={(e) => setForm({ ...form, gift_cap: e.target.value })} className={inp} placeholder={L("ไม่จำกัด", "Unlimited", "不限")} /></Field>
                </div>
              </div>
            )}
          </Section>

          {/* ข้อจำกัด */}
          <Section title={L("ข้อจำกัด", "Limits", "限制")}>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label={L("ยอดซื้อขั้นต่ำ (บาท)", "Min spend (THB)", "最低消费（泰铢）")}><input type="number" value={form.min_spend} onChange={(e) => setForm({ ...form, min_spend: e.target.value })} className={inp} placeholder="0" /></Field>
              <Field label={L("กลุ่มลูกค้า", "Customer segment", "客户群")}><select value={form.target_segment} onChange={(e) => setForm({ ...form, target_segment: e.target.value })} className={inp}>{SEG_OPTS.map((o) => <option key={o.v} value={o.v}>{segLabel(o.v)}</option>)}</select></Field>
              <Field label={L("ใช้ได้รวม (ครั้ง)", "Total uses", "可用总次数")}><input type="number" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} className={inp} placeholder={L("ไม่จำกัด", "Unlimited", "不限")} /></Field>
              <Field label={L("ต่อคน (ครั้ง)", "Per customer (uses)", "每人（次数）")}><input type="number" value={form.per_customer_limit} onChange={(e) => setForm({ ...form, per_customer_limit: e.target.value })} className={inp} placeholder={L("ไม่จำกัด", "Unlimited", "不限")} /></Field>
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer pt-1">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="w-4 h-4 accent-current" />
              <span className="text-sm font-medium">{L("เปิดใช้งาน", "Active", "启用")}</span>
            </label>
          </Section>
        </div>
      </Drawer>

      {/* รายงานแคมเปญ — วิเคราะห์เชิงลึกรายแคมเปญ (ล็อกแคมเปญ + breakdown + กรอง + ดาวน์โหลด) */}
      <Drawer open={Boolean(reportId)} onClose={() => setReportId(null)} width="xl" title={items.find((i) => i.id === reportId)?.name ?? L("รายงานแคมเปญ", "Campaign report", "活动报表")} subtitle={L("วิเคราะห์การใช้งานเชิงลึก — สาขา/แบรนด์/พนักงาน/ช่วงเวลา", "Deep usage analytics — branch/brand/staff/time", "深度分析")}>
        <div className="p-4 sm:p-5">
          {reportId ? <CouponAnalytics key={reportId} initialCampaign={reportId} lockCampaign /> : null}
        </div>
      </Drawer>
    </div>
  );
}

const inp = "mt-1 w-full h-10 px-3 rounded-xl bg-surface border border-line text-sm text-ink outline-none focus:border-brand/40";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line p-3.5 space-y-3">
      <div className="text-sm font-bold text-ink">{title}</div>
      {children}
    </div>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="text-xs text-muted block">{label}{children}</label>;
}
function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10.5px] text-muted flex items-center gap-1">{icon}{label}</div>
      <div className="text-sm font-bold tnum text-ink">{value}</div>
    </div>
  );
}
function MultiChips({ label, opts, sel, onToggle }: { label: string; opts: { v: string; label: string }[]; sel: string[]; onToggle: (v: string) => void }) {
  return (
    <div>
      <div className="text-xs text-muted mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {opts.length === 0 ? <span className="text-xs text-muted">—</span> : opts.map((o) => (
          <button key={o.v} onClick={() => onToggle(o.v)} className={`px-2.5 h-7 rounded-full text-[11px] font-semibold ${sel.includes(o.v) ? "bg-brand text-brandInk" : "bg-surface2 text-muted hover:text-ink"}`}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

type ProductHit = { id: string; sku: string; name: string; is_active: boolean; sources: string[]; brand_id: string | null };
function ProductPicker({ onPick, brandName }: { onPick: (p: ProdRef) => void; brandName: (id: string) => string }) {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [retry, setRetry] = useState(0);
  const [showResults,setShowResults] = useState(true);
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    setLoading(true); setError(""); setHits([]); setMore(false);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/products?q=${encodeURIComponent(q.trim())}`, {cache:"no-store",signal:controller.signal});
        const data = await response.json();
        if (!response.ok) throw Error(data.error || L("ค้นหาสินค้าไม่สำเร็จ", "Product search failed", "搜索商品失败"));
        if (!Array.isArray(data.products)) throw Error(L("ข้อมูลแคตตาล็อกไม่ถูกต้อง", "Invalid catalog data", "目录数据无效"));
        if (alive) { setHits(data.products); setMore(data.has_more === true); }
      } catch (err) { if (alive) setError(err instanceof Error ? err.message : L("ค้นหาสินค้าไม่สำเร็จ", "Product search failed", "搜索商品失败")); }
      finally { if (alive) setLoading(false); }
    }, q.trim() ? 280 : 0);
    return () => {alive = false;clearTimeout(timer);controller.abort();};
  }, [q,retry]);
  return (
    <div className="relative space-y-2">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-2.5 text-muted" />
        <input aria-label={L("ค้นหาสินค้ากลาง", "Search central catalog", "搜索中央目录")} value={q} onFocus={()=>setShowResults(true)} onChange={e=>{setQ(e.target.value);setShowResults(true);}} placeholder={L("ค้นหาชื่อ / SKU เช่น MOVA หรือ 70mai…", "Search name / SKU…", "搜索名称 / SKU…")} className="w-full h-9 pl-9 pr-8 rounded-xl bg-surface2/60 border border-line outline-none text-sm focus:border-brand/40" />
        {loading ? <Loader2 size={14} className="absolute right-3 top-2.5 animate-spin text-muted"/> : null}
      </div>
      <p className="text-[11px] text-muted">{L("ใช้สินค้าใน POS รวมรายการนำเข้าจาก OW · รายการที่ยังไม่เปิดขายเลือกวางแผนได้ โดยบันทึกแคมเปญเป็นแบบร่าง", "Uses the POS catalog including OW imports. Inactive products can be planned in draft campaigns.", "使用POS目录（含OW导入），未启用商品可用于草稿活动")}</p>
      {error ? <div role="alert" className="text-xs text-danger">{error} <button type="button" className="underline ml-2" onClick={()=>setRetry(v=>v+1)}>{L("ลองใหม่", "Retry", "重试")}</button></div> : null}
      {showResults && !loading && !error && !hits.length ? <p className="text-xs text-muted">{L("ไม่พบสินค้าในแคตตาล็อก POS ตามคำค้นนี้", "No matching products in POS catalog", "POS目录中无匹配商品")}</p> : null}
      {showResults && hits.length ? <ul className="border border-line rounded-xl overflow-hidden divide-y divide-line/60 max-h-52 overflow-y-auto bg-surface">
        {hits.map(p=><li key={p.id}><button type="button" onClick={()=>{onPick({product_id:p.id,sku:p.sku,name:p.name,is_active:p.is_active,brand_id:p.brand_id});setQ("");setShowResults(false);}} className="w-full text-left px-3 py-2 hover:bg-surface2 flex items-center gap-2">
          <span className="min-w-0 flex-1"><span className="text-sm block truncate">{p.name}</span><span className="text-[11px] font-mono text-muted">{p.sku}</span></span>
          {p.brand_id ? <span className="text-[10px] px-2 py-1 rounded-full bg-surface2 text-muted">{brandName(p.brand_id)}</span> : null}
          {p.sources?.length ? <span className="text-[10px] text-brand">{p.sources.some(v=>v.endsWith(":uat")) ? "OW UAT" : "OW"}</span> : null}
          <span className={`text-[10px] px-2 py-1 rounded-full ${p.is_active ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>{p.is_active ? L("เปิดใช้งาน", "Active", "已启用") : L("ยังไม่เปิดขาย", "Inactive", "未启用")}</span>
        </button></li>)}
      </ul> : null}
      {showResults && more ? <p className="text-[11px] text-muted">{L("แสดง 30 รายการแรก กรุณาพิมพ์ชื่อหรือ SKU ให้เจาะจงขึ้น", "Showing first 30. Refine the name or SKU.", "显示前30条，请细化搜索")}</p> : null}
    </div>
  );
}

function ProdList({ list, gift, onRemove, onQty, onGroup, onMove, brandName }: { list: ProdRef[]; gift?: boolean; onRemove: (sku: string) => void; onQty?: (sku: string, q: number) => void; onGroup?: (sku: string, g: string | null) => void; onMove?: (sku: string, d: -1 | 1) => void; brandName: (id: string) => string }) {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  if (list.length === 0) return <p className="text-xs text-muted">{L("ยังไม่เลือกสินค้า", "No products selected", "未选择商品")}</p>;
  return (
    <ul className="space-y-1.5">
      {list.map((p) => (
        <li key={p.sku} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-line">
          <span className="min-w-0 flex-1">
            <span className="text-sm truncate block">{p.name ?? p.sku}</span>
            <span className="text-[11px] font-mono text-muted">{p.sku}</span>
          </span>
          {p.brand_id ? <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface2 text-muted">{brandName(p.brand_id)}</span> : null}
          {p.is_active === false ? <span className="text-[10px] text-warn">{L("แบบร่าง · ยังไม่เปิดขาย", "Draft · inactive", "草稿 · 未启用")}</span> : null}
          {gift && onGroup ? (
            <select value={p.gift_group ?? ""} onChange={(e) => onGroup(p.sku, e.target.value || null)} title={L("กลุ่มของแถม: กลุ่มเดียวกัน = เลือก 1 ตัว", "Gift group: same group = pick one", "赠品组：同组选一")}
              className="h-8 px-1.5 rounded-lg bg-surface2/60 border border-line text-xs">
              <option value="">{L("แถมแน่นอน", "Always", "必赠")}</option>
              {["A", "B", "C"].map((g) => <option key={g} value={g}>{L(`เลือก 1 · กลุ่ม ${g}`, `Pick 1 · group ${g}`, `选1 · ${g}组`)}</option>)}
            </select>) : null}
          {gift && onMove ? <span className="flex flex-col -my-1"><button type="button" onClick={() => onMove(p.sku, -1)} className="text-muted hover:text-ink leading-none text-[11px]" title={L("ขึ้น (ลำดับก่อน)", "Up (higher priority)", "上移")}>▲</button><button type="button" onClick={() => onMove(p.sku, 1)} className="text-muted hover:text-ink leading-none text-[11px]" title={L("ลง (สำรอง)", "Down (fallback)", "下移")}>▼</button></span> : null}
          {gift && onQty && (
            <input type="number" min={1} value={p.gift_qty ?? 1} onChange={(e) => onQty(p.sku, Math.max(1, Number(e.target.value) || 1))}
              className="w-14 h-8 px-2 rounded-lg bg-surface2/60 border border-line text-sm text-center" title={L("จำนวน/ชุด", "Qty/set", "数量/套")} />
          )}
          <button onClick={() => onRemove(p.sku)} className="text-muted hover:text-danger"><X size={15} /></button>
        </li>
      ))}
    </ul>
  );
}
