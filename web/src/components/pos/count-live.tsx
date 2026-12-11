"use client";
// ตรวจนับสต๊อก (โหมดจริง · /api/pos/count · 0072) — ตาม UAT F055–F063
//   เปิดรอบ (ขอบเขต/โหมด Freeze หรือ Cut-off/Blind/เกณฑ์นับซ้ำ/ผู้รับผิดชอบ) → นับ (ช่องว่าง ≠ 0 · SN สแกนทีละชิ้น · ข้ามต้องมีเหตุผล)
//   → ส่งตรวจ (เกินเกณฑ์ = นับซ้ำโดยอีกคน) → ตรวจทานผลต่าง+มูลค่า → อนุมัติปรับสต๊อกครั้งเดียว (ผู้อนุมัติ ≠ ผู้นับ) · ยกเลิกได้พร้อมเหตุผล
//   ตารางนับ (0144): เปิดตรงด้วย ?session=<id> · ป้ายแบบนับ (กล่อง/SN) + ชื่อตาราง + นับถอยหลังเวลาครบ · รูปหลักฐาน (/api/pos/count-photos)
//   · คอลัมน์คลังกลาง OneWarehouse/JST (อ่านอย่างเดียว · ?ow=1) · ยืนยันส่งผลนับโดยผู้ที่ล็อกอิน (ลงชื่อ = ตัวตนจริง ไม่มีลายเซ็นพิมพ์เอง)
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, Plus, ArrowLeft, Send, CheckCircle2, XCircle, Lock, Clock, ScanLine, SkipForward, Save, RefreshCw, FileDown, Search, AlertTriangle, EyeOff, Eye, Users, Copy, Package, Camera, CalendarDays, CalendarRange, ImagePlus, Trash2, Warehouse, CalendarClock, PenLine, History, Barcode } from "lucide-react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listProducts } from "@/lib/data/repo";
import type { Product } from "@/lib/types";
import { Button, Input, Select, EmptyState, Badge, Modal, Field, Skeleton, Segmented, Avatar } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StoreGrid, KpiStrip, CountChip, RowAction, type StoreCol } from "@/components/pos/transfers-grid";
import { copyText } from "@/components/admin/xgrid";
import { can } from "@/lib/permissions";
import { downloadExcel } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { CountRunsBoard } from "@/components/work/count-runs-board";
import { CountDaysTable } from "@/components/work/count-days";
import { GlassTabs } from "@/components/work/count-shared";
import { useCountGuide, expectedOf, ExpectedCell, ProvenanceDrawer, SnChecklist, CountModePicker, lookupSns, whereText, type GuideLine, type SnLookup } from "@/components/pos/count-guide";

type Status = "counting" | "recount" | "review" | "approved" | "cancelled";
type Sess = {
  id: string; count_no: string; branch_id: string; scope_type: string; scope: Record<string, unknown>; zone: string | null; mode: "freeze" | "cutoff"; blind: boolean;
  thr_qty: number; thr_pct: number; thr_value: number; recount_other: boolean; status: Status; ow_linked: boolean; posted: boolean; assignees: string[]; note: string | null;
  created_by: string; created_at: string; submitted_by: string | null; submitted_at: string | null; approved_by: string | null; approved_at: string | null;
  cancelled_by: string | null; cancelled_at: string | null; cancel_reason: string | null; result: Record<string, number | boolean | string | null> | null;
  count_kind?: "qty" | "sn"; run_id?: string | null;
};
// รอบตามตาราง (0144) — ชื่อตาราง + เวลาครบ + ต้องถ่ายรูปไหม
type RunInfo = { id: string; plan_name: string; run_date: string; starts_at: string; due_at: string; require_photo: boolean; kind_allowed: string; claimed_by: string | null };
type Photo = { id: string; product_id: string | null; sku: string | null; product_name: string | null; note: string | null; taken_by: string | null; taken_by_name: string | null; taken_by_photo: string | null; taken_at: string; url: string | null; can_delete: boolean };
type OwItem = { product_id: string; sku: string; central: number | null; on_hand?: number; sellable?: number; pending?: number };
type OwState = { loading: boolean; linked?: boolean; ok?: boolean; hidden?: boolean; partial?: boolean; reason?: string; checked_at?: string; items: Record<string, OwItem> };
type Data = { session: Sess; lines: Line[]; names: Record<string, string>; hidden: boolean; me: string; run?: RunInfo | null };
type Line = {
  product_id: string; sku: string; name: string; track_serial: boolean; unit_cost: number; snapshot_qty: number | null; expected_sns: string[];
  count1: number | null; count1_sns: string[] | null; count1_by: string | null; count1_at: string | null; sys1: number | null;
  count2: number | null; count2_sns: string[] | null; count2_by: string | null; count2_at: string | null; sys2: number | null;
  skipped: boolean; skip_reason: string | null; needs_recount: boolean; final_qty: number | null; final_sys: number | null;
  variance: number | null; variance_value: number | null; posted_delta: number | null; missing_sns: string[] | null; extra_sns: string[] | null;
  sn_check: SnCheck[] | null; sn_product?: boolean;
};
type SnVerdict = "match" | "missing" | "sold" | "other_branch" | "wrong_product" | "not_sellable" | "unknown";
type SnCheck = { sn: string; verdict: SnVerdict; status?: string; ref?: string; other_sku?: string };
type ListRow = Pick<Sess, "id" | "count_no" | "scope_type" | "scope" | "zone" | "mode" | "blind" | "status" | "ow_linked" | "posted" | "created_by" | "created_at" | "result"> & { submitted_at?: string | null; approved_at?: string | null; cancelled_at?: string | null };
type ListBucket = "todo" | "open" | "review" | "recount" | "approved" | "cancelled" | "all";
type Meta = { categories: { id: string; name: string }[]; brands: { id: string; name: string }[]; staff: { id: string; name: string }[]; ow_linked: boolean; pickup_units?: number; pickup_bills?: number };
type Edit = { qty?: string; sns?: string[]; skip?: string };

const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const n0 = (v: unknown) => Number(v ?? 0);

export function CountLive() {
  const { locale } = useI18n();
  const toast = useToast();
  const { employee, branchId } = useSession();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const fmtDate = (s: string | null) => s ? new Date(s).toLocaleString(locale === "th" ? "th-TH" : "en-US", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

  const STATUS: Record<Status, { label: string; tone: "info" | "warn" | "brand" | "ok" | "neutral" }> = {
    counting: { label: L("กำลังนับ", "Counting", "盘点中"), tone: "info" },
    recount: { label: L("ต้องนับซ้ำ", "Recount", "需复盘"), tone: "warn" },
    review: { label: L("รอตรวจทาน/อนุมัติ", "Review", "待审批"), tone: "brand" },
    approved: { label: L("อนุมัติแล้ว", "Approved", "已批准"), tone: "ok" },
    cancelled: { label: L("ยกเลิก", "Cancelled", "已取消"), tone: "neutral" },
  };
  const SCOPE: Record<string, string> = {
    full: L("ทั้งร้าน", "Whole branch", "全店"), opening: L("นับเปิดระบบ", "Opening", "开业盘点"), category: L("ตามหมวด", "Category", "按品类"),
    brand: L("ตามแบรนด์", "Brand", "按品牌"), products: L("เลือกสินค้า", "Selected SKUs", "指定商品"),
  };

  // ── รายการรอบนับ ──
  const [rows, setRows] = useState<ListRow[] | null>(null);
  const [progress, setProgress] = useState<Record<string, { total: number; done: number; recount: number }>>({});
  const [listNames, setListNames] = useState<Record<string, string>>({});
  const [meta, setMeta] = useState<Meta | null>(null);
  const [lq, setLq] = useState(""), [lb, setLb] = useState<ListBucket>("all");
  const loadList = useCallback(async () => {
    if (!branchId) return;
    try {
      const r = await fetch(`/api/pos/count?branch_id=${branchId}&meta=1`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      setRows(j.sessions); setProgress(j.progress); setListNames(j.names); setMeta(j.meta);
    } catch (e) { setRows([]); toast.push({ tone: "danger", title: L("โหลดรอบนับไม่สำเร็จ", "Load failed", "加载失败"), body: e instanceof Error ? e.message : String(e) }); }
  }, [branchId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void loadList(); }, [loadList]);

  // ── เปิดรอบ = ไปหน้าเต็มจอ /pos/count/[id] (ลิงก์เดิม ?session=<id> ยังใช้ได้ → พาไปหน้าใหม่) ──
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const setOpenId = (id: string) => router.push(`/pos/count/${id}`);
  // แท็บ (จำใน URL ?tab=)
  const [tab, setTab] = useState<"daily" | "calendar">("daily");
  useEffect(() => { const t = new URLSearchParams(window.location.search).get("tab"); if (t === "calendar") setTab(t); }, []);
  const setTabUrl = (t: "daily" | "calendar") => { setTab(t); try { const u = new URL(window.location.href); if (t === "daily") u.searchParams.delete("tab"); else u.searchParams.set("tab", t); window.history.replaceState(window.history.state, "", u.toString()); } catch { /* */ } };
  useEffect(() => {
    const sid = new URLSearchParams(window.location.search).get("session");
    if (sid && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sid)) router.replace(`/pos/count/${sid}`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [formErr, setFormErr] = useState("");
  async function post(body: Record<string, unknown>, okTitle?: string) {
    const r = await fetch("/api/pos/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (body.action === "open") setFormErr(j.error ?? `HTTP ${r.status}`); toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: j.error ?? `HTTP ${r.status}` }); return null; }
    if (okTitle) toast.push({ tone: "ok", title: okTitle });
    return j;
  }

  // ── เปิดรอบใหม่ ──
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ scope_type: "full", category_id: "", brand_id: "", zone: "", mode: "freeze" as "freeze" | "cutoff", blind: false, thr_qty: "0", thr_pct: "", thr_value: "", recount_other: true, note: "", assignees: [] as string[], product_ids: [] as string[] });
  const [products, setProducts] = useState<Product[]>([]);
  const [pq, setPq] = useState("");
  useEffect(() => { if (createOpen && !products.length) void listProducts().then((p) => setProducts(p.filter((x) => /^[0-9a-f-]{36}$/i.test(x.id)))); }, [createOpen, products.length]);
  const pickList = useMemo(() => { const s = pq.trim().toLowerCase(); return s ? products.filter((p) => p.sku.toLowerCase().includes(s) || p.name_th.toLowerCase().includes(s)).slice(0, 30) : []; }, [pq, products]);
  async function create() {
    setBusy("create"); setFormErr("");
    const num = (s: string) => (s.trim() === "" ? 0 : Math.max(0, Number(s)));
    const j = await post({
      action: "open", branch_id: branchId, scope_type: form.scope_type,
      scope: { category_id: form.category_id || undefined, brand_id: form.brand_id || undefined, product_ids: form.scope_type === "products" ? form.product_ids : undefined, zone: form.zone || undefined },
      mode: form.mode, blind: form.blind, thr: { qty: num(form.thr_qty), pct: num(form.thr_pct), value: num(form.thr_value), recount_other: form.recount_other },
      note: form.note, assignees: form.assignees,
    }, L("เปิดรอบนับแล้ว", "Count opened", "已开始盘点"));
    setBusy(null);
    if (j) { setCreateOpen(false); await loadList(); setOpenId(j.id); }
  }

  if (!employee || !branchId) return null;
  const canApprove = can(employee, "inventory.count_approve");

  // ═══════════════ รายการรอบนับ ═══════════════
  return (
    <PosPage title={L("ตรวจนับสต๊อก", "Stock count", "盘点")} icon={<ClipboardList size={18} />}
      actions={<>
        <Button variant="ghost" onClick={() => void loadList()} title={L("รีเฟรช", "Refresh", "刷新")}><RefreshCw size={15} /></Button>
        <Button data-guide="pos-count-new" variant="primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> {L("เปิดรอบนับเอง", "Start a count", "自行开盘点")}</Button>
      </>}>
      <div className="w-full px-4 sm:px-6 py-4 space-y-3">
        {meta?.ow_linked ? (
          <div className="rounded-xl border border-info/30 bg-info/5 px-4 py-2.5 text-[12.5px] leading-relaxed">
            {L("สาขานี้ใช้สต๊อกจากคลังกลาง OneWarehouse — นับและอนุมัติได้ตามปกติ แต่ผลนับจะเป็น “รายงานผลต่าง” ให้ไปปรับยอดใน OneWarehouse (ระบบจะไม่แก้ยอดใน POS เอง)",
              "This branch uses OneWarehouse stock — approved counts become a variance report to adjust in OneWarehouse (POS stock is not changed).", "本门店使用中央仓库存 — 审批后仅生成差异报告")}
          </div>
        ) : null}
        {meta?.pickup_units ? (
          <div className="rounded-xl border border-warn/40 bg-warn/8 px-4 py-2.5 text-[12.5px] leading-relaxed">
            {L(`มีของที่ลูกค้าจ่ายแล้วรอมารับ ${meta.pickup_units} ชิ้น (${meta.pickup_bills} บิล) — ระบบตัดสต๊อกไปแล้ว ให้แยกเก็บและไม่ต้องนับรวม (ดูรายการที่เมนู “รอรับของ”)`,
              `${meta.pickup_units} paid unit(s) awaiting customer pickup — already deducted; set aside and do not count them`, `${meta.pickup_units} 件待取货 — 已扣库存，勿盘点`)}
          </div>
        ) : null}
        {/* ต้องทำตอนนี้ (บรรทัดเดียว) → แท็บ รายวัน (ค่าเริ่มต้น) · ปฏิทิน · รอบนับทั้งหมด — 0164 */}
        <CountRunsBoard branchId={branchId} part="strip" onOpenSession={(id) => setOpenId(id)} />
        {(() => {
          const tabs = (
            <div data-guide="pos-count-runs" className="shrink-0">
              <GlassTabs size="sm" value={tab} onChange={setTabUrl} items={[
                { key: "daily", icon: <CalendarRange size={14} />, label: L("รายวัน", "Daily", "每日") },
                { key: "calendar", icon: <CalendarDays size={14} />, label: L("ปฏิทิน", "Calendar", "日历") },
              ]} />
            </div>
          );
          return tab === "daily" ? <CountDaysTable mode="store" branchId={branchId} leading={tabs} /> : tabs;
        })()}
        {tab === "calendar" ? <section className="rounded-[22px] border border-line bg-surface/60 p-3 sm:p-4"><CountRunsBoard branchId={branchId} part="calendar" onOpenSession={(id) => setOpenId(id)} /></section> : null}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={L("เปิดรอบนับใหม่", "New count", "新建盘点")} size="lg"
        footer={<><Button variant="ghost" onClick={() => setCreateOpen(false)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button data-guide="pos-count-create" variant="primary" loading={busy === "create"} disabled={form.scope_type === "products" && !form.product_ids.length} onClick={() => void create()}>{L("เริ่มนับ", "Start", "开始")}</Button></>}>
        <div className="space-y-4">
          <div data-guide="pos-count-scope" className="grid sm:grid-cols-2 gap-3">
            <Field label={L("ขอบเขตสินค้า", "Scope", "范围")}>
              <Select value={form.scope_type} onChange={(e) => setForm({ ...form, scope_type: e.target.value })}>
                {Object.entries(SCOPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label={L("โซน / ตำแหน่ง (ไม่บังคับ)", "Zone (optional)", "区域")}><Input value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} placeholder={L("เช่น หน้าร้าน, ห้องสต๊อก", "e.g. Display, Stock room", "例如 展示区")} /></Field>
          </div>
          {form.scope_type === "category" ? <Field label={L("หมวดหมู่", "Category", "品类")}><Select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}><option value="">—</option>{meta?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field> : null}
          {form.scope_type === "brand" ? <Field label={L("แบรนด์", "Brand", "品牌")}><Select value={form.brand_id} onChange={(e) => setForm({ ...form, brand_id: e.target.value })}><option value="">—</option>{meta?.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field> : null}
          {form.scope_type === "products" ? (
            <div className="space-y-2">
              <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={pq} onChange={(e) => setPq(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อสินค้า", "Search SKU / name", "搜索")} className="pl-9" /></div>
              {pickList.length ? <div className="max-h-40 overflow-auto rounded-xl border border-line divide-y divide-line">{pickList.map((p) => {
                const on = form.product_ids.includes(p.id);
                return <button key={p.id} type="button" onClick={() => setForm({ ...form, product_ids: on ? form.product_ids.filter((x) => x !== p.id) : [...form.product_ids, p.id] })} className={`w-full text-left px-3 py-2 text-xs flex items-center gap-2 ${on ? "bg-brand/8" : "hover:bg-surface2"}`}><input type="checkbox" readOnly checked={on} className="accent-[rgb(var(--c-brand))]" /><span className="font-mono text-muted">{p.sku}</span><span className="truncate">{p.name_th}</span></button>;
              })}</div> : null}
              <p className="text-[11px] text-muted">{L(`เลือกแล้ว ${form.product_ids.length} รายการ`, `${form.product_ids.length} selected`, `已选 ${form.product_ids.length}`)}</p>
            </div>
          ) : null}
          {form.scope_type === "opening" ? <p className="rounded-xl bg-brand/5 border border-brand/25 px-3 py-2 text-[12px]">{L("นับเปิดระบบ = นับสินค้าทุกตัว (รวมที่ยอดในระบบเป็น 0) เพื่อตั้งยอดยกมา", "Opening count includes every product to set opening balances.", "开业盘点包含所有商品")}</p> : null}

          <div data-guide="pos-count-mode">
            <p className="text-xs font-medium mb-1.5">{L("ระหว่างนับ ทำอย่างไรกับการขาย/รับ/โอน", "Movements during the count", "盘点期间库存变动")}</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {([["freeze", L("ล็อกสต๊อก (Freeze)", "Freeze", "冻结"), L("สินค้าในรอบนี้ห้ามขาย/รับ/โอน จนกว่าจะอนุมัติหรือยกเลิกรอบ — แม่นที่สุด แนะนำสำหรับสินค้า SN", "Block sales/receipts/transfers of these SKUs until approved or cancelled.", "冻结至审批")],
                ["cutoff", L("ขายต่อได้ (Cut-off)", "Cut-off (live)", "不冻结"), L("ระบบจำยอด ณ วินาทีที่นับแต่ละรายการ แล้วปรับเฉพาะส่วนต่าง — ไม่ทับการขาย/รับที่เกิดหลังนับ", "System qty is captured when each line is counted; only the variance is posted.", "按盘点时刻截取")]] as const).map(([k, t, d]) => (
                <button key={k} type="button" onClick={() => setForm({ ...form, mode: k })} className={`text-left rounded-xl border px-3 py-2.5 transition ${form.mode === k ? "border-brand bg-brand/6 ring-1 ring-brand/30" : "border-line hover:bg-surface2"}`}>
                  <p className="text-sm font-medium flex items-center gap-1.5">{k === "freeze" ? <Lock size={14} /> : <Clock size={14} />}{t}</p>
                  <p className="text-[11px] text-muted mt-0.5 leading-relaxed">{d}</p>
                </button>
              ))}
            </div>
          </div>

          <div data-guide="pos-count-thr" className="rounded-xl border border-line p-3 space-y-2">
            <p className="text-xs font-medium">{L("เกณฑ์ต้องนับซ้ำ (ผลต่างเกินค่าใดค่าหนึ่ง)", "Recount when variance exceeds", "复盘阈值")}</p>
            <div className="grid grid-cols-3 gap-2">
              <Field label={L("จำนวน (ชิ้น)", "Qty", "数量")}><Input inputMode="decimal" value={form.thr_qty} onChange={(e) => setForm({ ...form, thr_qty: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
              <Field label="%"><Input inputMode="decimal" value={form.thr_pct} placeholder={L("ไม่ใช้", "off", "关")} onChange={(e) => setForm({ ...form, thr_pct: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
              <Field label={L("มูลค่า (บาท)", "Value (฿)", "金额")}><Input inputMode="decimal" value={form.thr_value} placeholder={L("ไม่ใช้", "off", "关")} onChange={(e) => setForm({ ...form, thr_value: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
            </div>
            <p className="text-[11px] text-muted">{L("จำนวน 0 = ต่างแม้ชิ้นเดียวก็ต้องนับซ้ำ · สินค้า SN ที่ SN ไม่ตรงต้องนับซ้ำเสมอ", "Qty 0 = any difference triggers recount · SN mismatches always recount", "0 = 任何差异都复盘")}</p>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.recount_other} onChange={(e) => setForm({ ...form, recount_other: e.target.checked })} className="accent-[rgb(var(--c-brand))]" />{L("รอบนับซ้ำต้องเป็นพนักงานคนละคนกับผู้นับรอบแรก", "Recount must be done by a different person", "复盘须由他人执行")}</label>
          </div>

          <div>
            <p className="text-xs font-medium mb-1.5">{L("โหมดการนับ", "Counting mode", "盘点模式")}</p>
            <div data-guide="pos-count-blind"><CountModePicker blind={form.blind} onChange={(b) => setForm({ ...form, blind: b })} L={L} /></div>
          </div>
          <div className="grid gap-3">
            <Field label={L("ผู้รับผิดชอบนับ (ไม่เลือก = ทุกคนที่มีสิทธิ์)", "Counters (optional)", "盘点人")}>
              <div className="max-h-28 overflow-auto rounded-xl border border-line p-1.5 space-y-0.5">
                {meta?.staff.length ? meta.staff.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 text-xs px-1.5 py-1 rounded-lg hover:bg-surface2"><input type="checkbox" checked={form.assignees.includes(s.id)} onChange={(e) => setForm({ ...form, assignees: e.target.checked ? [...form.assignees, s.id] : form.assignees.filter((x) => x !== s.id) })} className="accent-[rgb(var(--c-brand))]" />{s.name}</label>
                )) : <p className="text-[11px] text-muted px-1.5 py-1">{L("ไม่มีรายชื่อพนักงานประจำสาขา", "No branch staff", "无员工")}</p>}
              </div>
            </Field>
          </div>
          <Field label={L("หมายเหตุ", "Note", "备注")}><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          {formErr ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger flex items-start gap-2"><AlertTriangle size={15} className="shrink-0 mt-0.5" />{formErr}</p> : null}
        </div>
      </Modal>
    </PosPage>
  );
}

