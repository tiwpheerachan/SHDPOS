"use client";
// =====================================================================
// แผงตั้งราคา (ด้านขวา) — ตารางทางการ กรอก "ราคาใหม่" ได้ทีละแถว · ข้อมูลราคาเก่า/ขายได้เท่าไร อยู่หน้าเดียวกัน
//   ① ตาราง SKU: สินค้าจริง + SKU ย่อย (กลุ่ม Dataverse / จับจากชื่อ) + ค้นหาเพิ่ม SKU อื่น · ราคาปกติ/ขายตอนนี้/อ้างอิง/ขายจริง/ทุน-GP · ช่องราคาใหม่ · เปลี่ยน % · คำเตือน
//      แถบ "ใส่ทุกแถวที่เลือก": ราคา / ลด ฿ / ลด % + ปัดเศษ · ใช้ราคาอ้างอิง · SKU ที่ยังไม่อยู่ใน POS = ต้องนำเข้าก่อน (ลิงก์ต่อแถว)
//   ② ราคาโปร/ช่วงเวลา (ชื่อ · ประเภท · วันที่ · สาขา) หรือราคาปกติ (เหตุผล) · ตรวจโปรทับกัน (โปรรายSKU > หมวด > แบรนด์ · เริ่มทีหลังชนะ)
//   ③ ข้อมูลราคา: กราฟ (ราคาปกติ/โปร/ขายจริงรายเดือน/ราคาใหม่) · ขายที่ราคาไหนได้เท่าไร · ช่วงราคาตามเวลา (ชิ้น/เดือน)
//   ④ ยืนยันก่อนบันทึก (ก่อน→หลังทุกแถว + ติ๊กยืนยัน) · ทุกการเปลี่ยนบันทึกที่เซิร์ฟเวอร์ (pos_price_events + audit_logs)
//   แท็บ "ประวัติ & เทมเพลต": โปรที่เคยใช้ (ใช้อีกครั้ง) · ประวัติราคา (นำราคาเดิมกลับมา)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { X, Tag, Sparkles, History, CheckCircle2, AlertTriangle, Loader2, Store, Pause, Play, Ban, RotateCcw, Wand2, CalendarRange, ChevronLeft, Info, Search, Plus, Download, LineChart as LineIcon, Trash2 } from "lucide-react";
import { SkuImage } from "@/components/sku-image";
import { useSession } from "@/lib/store/session";
import { hiddenCols } from "@/lib/field-access";
import { useI18n } from "@/lib/i18n/provider";
import { useDrawerWidth } from "@/components/admin/drawer-resize";
import { posCatalogStats } from "@/lib/client-cache";
import { useToast } from "@/components/toast-host";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, ROUNDING, ruleValue, bkkStart, bkkEndExclusive, toBkkYmd, type PriceMode, type PriceType, type Rounding } from "@/lib/pricing/rules";

type Sku = { key: string; sku_id: string | null; sku: string; sku_code: string; name: string; cond: string; pos_id: string | null; price: number | null; is_active: boolean | null; image_url: string | null; cost?: number | null; ref_price: number | null; avg_price_90d: number | null; units_90d: number | null; is_me: boolean };
export type PosP = { id: string; sku: string; name_th: string; price: number; cost: number | null; is_active: boolean; current_price: number; rule_id: string | null; rule_name: string | null; rule_ends_at: string | null; brand_id: string | null; category_id?: string | null };
type Branch = { id: string; code: string; name: string; name_th: string | null; brand_id: string | null; brand_ids?: string[] };
type Rule = { id: string; name: string; price_type: PriceType; scope: string; product_ids: string[]; brand_id: string | null; category_id: string | null; mode: PriceMode; value: number; rounding: Rounding; branch_ids: string[]; starts_at: string; ends_at: string; status: string; version?: number; created_at?: string };
type Tpl = Rule & { days: number; product_count: number };
type Ev = { id: number; kind: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; actor_id: string | null; at: string; batch_id: string | null };
type PH = { points: { price: number; units: number; revenue: number; bills: number; first: string; last: string }[]; months: { m: string; units: number; revenue: number; avg: number; min: number; max: number; main: number }[]; total: { units: number; revenue: number; first: string | null; last: string | null } };

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const addDays = (ymd: string, d: number) => new Date(+new Date(`${ymd}T12:00:00+07:00`) + d * 86400_000 + 7 * 3600_000).toISOString().slice(0, 10);
const monthEnd = (ymd: string) => { const [y, m] = ymd.split("-").map(Number); return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; };
const n = (x: number | null | undefined) => Number(x) || 0;
const MIN_GP = 5; // % — ต่ำกว่านี้เตือน

export function PriceDialog({ itemKey, title, initialPosIds, posProducts, branches, perms, onClose, onSaved, offSale, onActivate }: {
  /** สินค้ายังปิดขาย → แสดงแถบเตือน + ปุ่มเปิดขาย */ offSale?: boolean; onActivate?: () => void;
  itemKey?: string | null; title: string; initialPosIds?: string[];
  posProducts: PosP[]; branches: Branch[]; perms: { list: boolean; period: boolean; cost: boolean }; onClose: () => void; onSaved: () => void;
}) {
  const { L, locale } = useI18n();
  const { employee } = useSession();
  const dw = useDrawerWidth("price-panel", 1080, 560);
  const noCols = useMemo(() => hiddenCols(employee?.field_access ?? null, "pricing"), [employee?.field_access]);
  const showRef = !noCols.has("ref"), showAvg = !noCols.has("a90") && !noCols.has("sold"), showSales = !noCols.has("sold"), showCost = perms.cost && !noCols.has("cost");
  const toast = useToast();
  const posMap = useMemo(() => new Map(posProducts.map((p) => [p.id, p])), [posProducts]);
  const [mode, setGroupMode] = useState<string>("single");
  const [rows, setRows] = useState<Sku[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [price, setPrice] = useState<Record<string, string>>({});
  const [view, setView] = useState<"set" | "history">("set");
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [kind, setKind] = useState<"promo" | "list">(perms.period ? "promo" : "list");
  const [name, setName] = useState(""), [ptype, setPtype] = useState<PriceType>("monthly");
  const [fill, setFill] = useState<{ mode: PriceMode; value: string; rounding: Rounding }>({ mode: "price", value: "", rounding: "baht" });
  const [from, setFrom] = useState(today()), [to, setTo] = useState(monthEnd(today()));
  const [allBranches, setAllBranches] = useState(true), [brSel, setBrSel] = useState<string[]>([]), [brQ, setBrQ] = useState("");
  const [reason, setReason] = useState(""), [ack, setAck] = useState(false), [busy, setBusy] = useState(false);
  const [when, setWhen] = useState<"now" | "later">("now"), [effDate, setEffDate] = useState(addDays(today(), 1)), [effTime, setEffTime] = useState("00:00");
  const [rules, setRules] = useState<Rule[]>([]), [tpls, setTpls] = useState<Tpl[]>([]), [events, setEvents] = useState<Ev[]>([]), [names, setNames] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<string | null>(null);
  const [ph, setPh] = useState<PH | null>(null), [phBusy, setPhBusy] = useState(false);
  const [addQ, setAddQ] = useState(""), [addRes, setAddRes] = useState<Sku[]>([]);

  // ① โหลดกลุ่ม SKU (สินค้าที่กด) หรือรายการที่ส่งมา (ตั้งหลายรายการ)
  useEffect(() => {
    if (itemKey) {
      void fetch(`/api/admin/catalog?group=${encodeURIComponent(itemKey)}`, { cache: "no-store" }).then((r) => r.json()).then((g: { mode: string; skus: Sku[] }) => {
        setGroupMode(g.mode); setRows(g.skus ?? []);
        const me = (g.skus ?? []).find((x) => x.is_me) ?? g.skus?.[0];
        setSel(new Set(me ? [me.key] : [])); setFocus(me?.key ?? null);
        if (me && !me.pos_id && perms.list) setKind("list"); // ยังไม่อยู่ใน POS → เริ่มที่ราคาปกติ
      }).catch(() => setRows([]));
    } else {
      const list: Sku[] = (initialPosIds ?? []).map((id) => posMap.get(id)).filter(Boolean).map((p) => ({ key: p!.id, sku_id: null, sku: p!.sku, sku_code: p!.sku, name: p!.name_th, cond: "normal", pos_id: p!.id, price: p!.price, is_active: p!.is_active, image_url: null, cost: p!.cost, ref_price: null, avg_price_90d: null, units_90d: null, is_me: true }));
      setGroupMode("bulk"); setRows(list); setSel(new Set(list.map((s) => s.key))); setFocus(list[0]?.key ?? null);
      // ราคาอ้างอิง/ขายจริงของรายการที่ส่งมา
      void (async () => {
        const m = new Map<string, Sku>();
        for (const [k, v] of await posCatalogStats()) m.set(k, v as unknown as Sku);
        setRows((cur) => (cur ?? []).map((s) => { const x = s.pos_id ? m.get(s.pos_id) : null; return x ? { ...s, sku_id: x.sku_id, ref_price: x.ref_price, avg_price_90d: x.avg_price_90d, units_90d: x.units_90d, image_url: x.image_url } : s; }));
      })();
    }
  }, [itemKey, initialPosIds, posMap]);
  const posIds = useMemo(() => (rows ?? []).filter((s) => sel.has(s.key) && s.pos_id).map((s) => s.pos_id!), [rows, sel]);
  const [scheds, setScheds] = useState<{ id: string; product_id: string; price: number; effective_at: string; reason: string }[]>([]);
  const loadSide = useCallback(() => {
    if (!posIds.length) { setRules([]); setEvents([]); setScheds([]); return; }
    void fetch(`/api/admin/pricing?view=list_schedules&ids=${posIds.join(",")}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setScheds(j.schedules ?? [])).catch(() => {});
    void fetch(`/api/admin/pricing?view=product_rules&ids=${posIds.join(",")}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setRules(j.rules ?? [])).catch(() => {});
    void Promise.all(posIds.slice(0, 8).map((id) => fetch(`/api/admin/pricing?view=history&product_id=${id}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ events: [] }))))
      .then((arr) => { setEvents(arr.flatMap((j) => j.events ?? []).sort((a: Ev, b: Ev) => +new Date(b.at) - +new Date(a.at))); setNames(Object.assign({}, ...arr.map((j) => j.names ?? {}))); });
  }, [posIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadSide(); }, [loadSide]);
  useEffect(() => { void fetch("/api/admin/pricing?view=rule_templates", { cache: "no-store" }).then((r) => r.json()).then((j) => setTpls(j.templates ?? [])).catch(() => {}); }, []);
  // ③ ขายที่ราคาไหนได้เท่าไร (SKU ที่โฟกัส)
  const fRow = (rows ?? []).find((r) => r.key === focus) ?? null;
  useEffect(() => {
    if (!fRow) { setPh(null); return; }
    setPhBusy(true);
    const qs = new URLSearchParams({ ...(fRow.sku_id ? { price_history: fRow.sku_id } : {}), ...(fRow.pos_id ? { pos_id: fRow.pos_id } : {}) });
    void fetch(`/api/admin/catalog?${qs}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => setPh(j)).catch(() => setPh(null)).finally(() => setPhBusy(false));
  }, [fRow?.key, fRow?.sku_id]); // eslint-disable-line react-hooks/exhaustive-deps
  // ค้นหาเพิ่ม SKU
  useEffect(() => {
    const t = setTimeout(() => {
      if (addQ.trim().length < 2) { setAddRes([]); return; }
      void fetch(`/api/admin/catalog?q=${encodeURIComponent(addQ.trim())}&cond=&limit=8`, { cache: "no-store" }).then((r) => r.json()).then((j) => setAddRes((j.rows ?? []).map((x: Sku) => ({ ...x, is_me: false })))).catch(() => setAddRes([]));
    }, 300);
    return () => clearTimeout(t);
  }, [addQ]);
  const addRow = (s: Sku) => {
    setRows((cur) => (cur ?? []).some((x) => x.key === s.key) ? cur : [...(cur ?? []), s]);
    if (s.pos_id || s.sku_id) setSel((x) => new Set([...x, s.key]));
    setAddQ(""); setAddRes([]);
  };

  const list = rows ?? [];
  const pr = (s: Sku) => { const p = s.pos_id ? posMap.get(s.pos_id) : null; return { list: n(p?.price ?? s.price), now: n(p?.current_price ?? p?.price ?? s.price), cost: p?.cost ?? s.cost ?? null, rule: p?.rule_name ?? null }; };
  const calc = (s: Sku) => {
    const { list: lp, now, cost } = pr(s), ref = n(s.ref_price), raw = price[s.key] ?? "", next = raw === "" ? null : Number(raw);
    const warn: string[] = []; let block = false;
    if (next != null) {
      if (!(next > 0)) { warn.push(L("ราคาต้องมากกว่า 0", "Price must be > 0", "价格须 > 0")); block = true; }
      if (kind === "promo" && lp <= 0) { warn.push(L("ยังไม่มีราคาปกติ — สลับไป “ราคาปกติ” ตั้งก่อน", "No list price — set the list price first", "尚无标价 — 请先设置标价")); block = true; }
      if (kind === "list" && !s.pos_id) warn.push(L("จะสร้างสินค้าใน POS ให้ (ยังไม่เปิดขาย)", "Will be created in POS (not on sale yet)", "将在 POS 中创建（暂不销售）"));
      if (cost != null && next > 0) { const gp = ((next / 1.07 - cost) / (next / 1.07)) * 100; if (gp < 0) warn.push(L("ต่ำกว่าต้นทุน", "Below cost", "低于成本")); else if (gp < MIN_GP) warn.push(L(`GP เหลือ ${gp.toFixed(1)}%`, `GP only ${gp.toFixed(1)}%`, `毛利仅 ${gp.toFixed(1)}%`)); }
      if (ref && next < ref * 0.8) warn.push(L(`ต่ำกว่าอ้างอิง ${Math.round((1 - next / ref) * 100)}%`, `${Math.round((1 - next / ref) * 100)}% below ref`, `低于参考 ${Math.round((1 - next / ref) * 100)}%`));
      const base = kind === "promo" ? lp : now;
      if (base && Math.abs(next - base) / base > 0.3) warn.push(L(`เปลี่ยน ${(((next - base) / base) * 100).toFixed(0)}% จากเดิม`, `${(((next - base) / base) * 100).toFixed(0)}% change`, `变动 ${(((next - base) / base) * 100).toFixed(0)}%`));
      if (kind === "promo" && lp > 0 && next > lp) warn.push(L("ราคาโปรสูงกว่าราคาปกติ", "Promo above list", "促销价高于标价"));
      if (kind === "list" && next === lp) warn.push(L("เท่าราคาเดิม (จะไม่เปลี่ยน)", "Same as current (no change)", "与原价相同"));
    }
    return { lp, now, cost, ref, next, warn, block };
  };
  const canPick = (s: Sku) => !!(s.pos_id || s.sku_id);
  const chosen = list.filter((s) => canPick(s) && sel.has(s.key));
  const ready = chosen.filter((s) => calc(s).next != null);
  const blocked = ready.some((s) => calc(s).block);
  const effIso = when === "later" && effDate ? new Date(`${effDate}T${effTime || "00:00"}:00+07:00`).toISOString() : null;
  const effBad = when === "later" && (!effIso || +new Date(effIso) <= Date.now());
  const missingFields = kind === "promo" ? !name.trim() || !from || !to || to < from || (!allBranches && !brSel.length) : reason.trim().length < 3 || effBad;
  const applyFill = (target?: "ref") => {
    const v = Number(fill.value);
    const next: Record<string, string> = { ...price };
    for (const s of chosen) {
      if (target === "ref") { if (n(s.ref_price)) next[s.key] = String(Math.round(n(s.ref_price))); continue; }
      if (!(v > 0)) continue;
      const { lp, now } = calc(s);
      const base = lp || now;
      const r = fill.mode === "price" ? v : ruleValue(fill.mode, v, base, fill.rounding);
      if (r != null && r > 0) next[s.key] = String(Math.round(r * 100) / 100);
    }
    setPrice(next);
  };
  // ② โปรทับกัน (เฉพาะราคาโปร)
  const conflicts = useMemo(() => {
    if (kind !== "promo" || !from || !to) return [];
    const s0 = +new Date(bkkStart(from)), e0 = +new Date(bkkEndExclusive(to));
    return rules.filter((r) => r.status !== "cancelled" && +new Date(r.starts_at) < e0 && s0 < +new Date(r.ends_at)).map((r) => {
      const newWins = r.scope !== "sku" || s0 >= +new Date(r.starts_at);
      return { r, newWins };
    });
  }, [rules, kind, from, to]);
  const brands = new Set(chosen.map((s) => posMap.get(s.pos_id!)?.brand_id).filter(Boolean) as string[]);
  const brList = branches.filter((b) => !brQ || `${b.code} ${b.name_th ?? ""} ${b.name}`.toLowerCase().includes(brQ.toLowerCase()));
  const sellsBrand = (b: Branch) => (b.brand_ids?.length ? b.brand_ids : b.brand_id ? [b.brand_id] : []).some((x) => brands.has(x));
  const bName = (b: Branch) => (locale === "th" ? b.name_th ?? b.name : b.name);
  const dt = (iso: string, end = false) => new Date(`${toBkkYmd(iso, end)}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" });
  const dtFull = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  const dYmd = (ymd: string | null) => (ymd ? new Date(`${ymd}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—");
  const mLabel = (m: string) => new Date(`${m}-15T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { month: "short", year: "2-digit" });

  const useTemplate = (t: Tpl) => {
    setKind("promo"); setName(t.name); setPtype(t.price_type); setFrom(today()); setTo(addDays(today(), Math.max(1, t.days) - 1)); setAllBranches(!t.branch_ids.length); setBrSel(t.branch_ids);
    setFill({ mode: t.mode, value: String(t.value), rounding: t.rounding });
    setView("set"); setStep("form");
    toast.push({ tone: "ok", title: L(`ใช้เทมเพลต “${t.name}” — กด “ใส่” เพื่อคำนวณราคาให้แถวที่เลือก`, `Template “${t.name}” loaded — press “Apply”`, `已载入“${t.name}” — 点“应用”`) });
  };
  const restoreList = (key: string, p: number) => { setKind("list"); setWhen("now"); setPrice((x) => ({ ...x, [key]: String(p) })); setSel((x) => new Set([...x, key])); setReason(L("นำราคาเดิมกลับมาใช้", "Restore previous price", "恢复原价")); setView("set"); setStep("form"); };
  const cancelSched = async (id: string) => {
    if (!confirm(L("ยกเลิกราคาที่ตั้งล่วงหน้านี้?", "Cancel this scheduled price?", "取消此预设价格？"))) return;
    const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel_list_schedule", id }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { toast.push({ tone: "danger", title: j.error ?? L("ยกเลิกไม่สำเร็จ", "Cancel failed", "取消失败") }); return; }
    toast.push({ tone: "ok", title: L("ยกเลิกราคาล่วงหน้าแล้ว", "Scheduled price cancelled", "已取消预设价格") }); loadSide();
  };
  // ประวัติราคาปกติ (เพื่อดู/นำกลับมา) + เหตุผลที่เคยใช้ (= เทมเพลตเหตุผล)
  const listEvents = events.filter((e) => e.kind === "list_price" || e.kind === "list_schedule");
  const pastReasons = [...new Set(events.map((e) => (e.after as { reason?: string } | null)?.reason).filter((x): x is string => !!x && x.length >= 3))].slice(0, 6);
  const REASONS = [L("ปรับตามราคาแบรนด์", "Brand price update", "品牌调价"), L("ปรับตามราคาตลาด", "Market price", "市场价调整"), L("สินค้าใหม่ ตั้งราคาครั้งแรก", "New product — first price", "新品首次定价"), L("ปรับลดเพื่อระบายสต๊อก", "Lower to clear stock", "降价清库存")];

  const submit = async () => {
    setBusy(true);
    try {
      const items = ready.map((s) => ({ s, next: calc(s).next! })).filter((x) => kind === "promo" || x.next !== calc(x.s).lp);
      if (kind === "list") {
        const errs: string[] = []; let ok = 0;
        let made = 0;
        for (const { s, next } of items) {
          let pid = s.pos_id;
          if (!pid && s.sku_id) {
            // สินค้าคลังกลางที่ยังไม่อยู่ใน POS → สร้างใน POS (ยังไม่เปิดขาย) ก่อนตั้งราคา
            const r0 = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "prepare_dv_product", sku_id: s.sku_id }) });
            const j0 = await r0.json().catch(() => ({})); if (!r0.ok) { errs.push(`${s.sku}: ${j0.error ?? r0.status}`); continue; }
            pid = j0.id as string; if (j0.created) made++;
            setRows((cur) => (cur ?? []).map((x) => (x.key === s.key ? { ...x, pos_id: pid } : x)));
          }
          if (!pid) continue;
          const body = effIso ? { action: "schedule_list_price", product_id: pid, price: Math.round(next * 100) / 100, effective_at: effIso, reason: reason.trim() } : { action: "set_list_price", product_id: pid, price: Math.round(next * 100) / 100, reason: reason.trim() };
          const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
          const j = await r.json().catch(() => ({})); if (r.ok) ok++; else errs.push(`${s.sku}: ${j.error ?? r.status}`);
        }
        if (errs.length) { if (ok) onSaved(); throw Error(L(`สำเร็จ ${ok} รายการ · ไม่สำเร็จ:\n`, `${ok} saved · failed:\n`, `成功 ${ok} · 失败：\n`) + errs.join("\n")); }
        toast.push({ tone: "ok", title: effIso ? L(`ตั้งราคาปกติล่วงหน้าแล้ว ${ok} SKU — มีผล ${dtFull(effIso)}`, `Scheduled list price for ${ok} SKU — from ${dtFull(effIso)}`, `已预设 ${ok} 个 SKU 标价`) : L(`ตั้งราคาปกติแล้ว ${ok} SKU — หน้าร้านใช้ทันที`, `List price set for ${ok} SKU`, `已设置 ${ok} 个 SKU 标价`),
          body: made ? L(`สร้างสินค้าใหม่ใน POS ${made} รายการ (ยังไม่เปิดขาย — ตรวจ SN/หมวด/ต้นทุนที่แท็บตั้งราคา › รอตรวจ ก่อนเปิดขาย)`, `${made} product(s) created in POS (not on sale — review before enabling)`, `已在 POS 创建 ${made} 个商品（暂不销售）`) : undefined });
      } else {
        // ราคาต่อแถวอาจต่างกัน → 1 กฎต่อราคา (ชื่อเดียวกัน) แบบ "ราคาใหม่" (ค่าที่เห็นในตาราง = ค่าที่หน้าร้านใช้)
        const byPrice = new Map<number, string[]>();
        for (const { s, next } of items) { const k = Math.round(next * 100) / 100; byPrice.set(k, [...(byPrice.get(k) ?? []), s.pos_id!]); }
        for (const [p, ids] of byPrice) {
          const rule = { name: name.trim(), price_type: ptype, scope: "sku", product_ids: ids, mode: "price", value: p, rounding: "none", starts_at: bkkStart(from), ends_at: bkkEndExclusive(to), branch_ids: allBranches ? [] : brSel, note: reason.trim() || null };
          const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_rule", rule }) });
          const j = await r.json(); if (!r.ok) throw Error(j.error);
        }
        toast.push({ tone: "ok", title: L(`ตั้ง “${name}” แล้ว ${items.length} SKU — หน้าร้านใช้อัตโนมัติ ${dt(bkkStart(from))} – ${dt(bkkEndExclusive(to), true)}`, `“${name}” saved for ${items.length} SKU`, `已保存“${name}”`) });
      }
      onSaved(); setStep("form"); setPrice({}); setAck(false); loadSide();
    } catch (e) { toast.push({ tone: "danger", title: L("ตั้งราคาไม่สำเร็จ", "Failed to save price", "定价失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  };
  const setRuleStatus = async (r: Rule, status: string) => {
    const res = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_rule", rule: { ...r, status } }) });
    const j = await res.json(); if (!res.ok) { toast.push({ tone: "danger", title: j.error }); return; }
    toast.push({ tone: "ok", title: status === "cancelled" ? L("ยกเลิกแล้ว — หน้าร้านกลับไปใช้ราคาปกติ", "Cancelled — POS back to list price", "已取消") : status === "paused" ? L("หยุดชั่วคราวแล้ว", "Paused", "已暂停") : L("ใช้ต่อแล้ว", "Resumed", "已恢复") });
    onSaved(); loadSide();
  };

  // ③ กราฟ: ราคาปกติตามเวลา (ประวัติ) · โปร · ขายจริงเฉลี่ย/ราคาหลักรายเดือน · ราคาใหม่ (เส้นประ)
  const chart = useMemo(() => {
    const months = ph?.months ?? [];
    const posId = fRow?.pos_id ?? null;
    const evs = posId ? events.filter((e) => e.kind === "list_price" && (e.after as { sku?: string } | null)?.sku === fRow?.sku).sort((a, b) => +new Date(a.at) - +new Date(b.at)) : [];
    const ruleEvs = posId ? events.filter((e) => e.kind === "rule_create" && ((e.after as { product_ids?: string[] } | null)?.product_ids ?? []).includes(posId)).map((e) => e.after as unknown as Rule) : [];
    const listAt = (t: number) => { let p = evs.length ? n(evs[0].before?.price as number) : (posId ? n(posMap.get(posId)?.price) : 0); for (const e of evs) if (+new Date(e.at) <= t) p = n(e.after?.price as number); return p || null; };
    const keys = [...new Set([...months.map((x) => x.m), new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7)])].sort().slice(-24);
    return keys.map((m) => {
      const t = +new Date(`${m}-15T12:00:00+07:00`), x = months.find((y) => y.m === m);
      const lp = listAt(t);
      const act = ruleEvs.filter((r) => +new Date(r.starts_at) <= t && t < +new Date(r.ends_at));
      return { m, list: lp, promo: act.length && lp ? Math.min(...act.map((r) => ruleValue(r.mode, Number(r.value), lp, r.rounding) ?? lp)) : null, avg: x ? Math.round(n(x.avg)) : null, main: x ? n(x.main) : null, units: x ? n(x.units) : 0 };
    });
  }, [ph, events, fRow, posMap]);
  // ช่วงราคาตามเวลา: เดือนติดกันที่ "ราคาหลักที่ขาย" ใกล้กัน (±2%) รวมเป็นช่วงเดียว
  const periods = useMemo(() => {
    const out: { from: string; to: string; price: number; units: number; revenue: number; months: number }[] = [];
    for (const x of ph?.months ?? []) {
      const last = out[out.length - 1];
      if (last && Math.abs(n(x.main) - last.price) <= last.price * 0.02) { last.to = x.m; last.units += n(x.units); last.revenue += n(x.revenue); last.months++; }
      else out.push({ from: x.m, to: x.m, price: n(x.main), units: n(x.units), revenue: n(x.revenue), months: 1 });
    }
    return out.reverse();
  }, [ph]);
  const pts = (ph?.points ?? []).filter((p) => n(p.units) > 0);
  const ptsTop = [...pts].sort((a, b) => n(b.units) - n(a.units)).slice(0, 10);
  const totalUnits = pts.reduce((s, p) => s + n(p.units), 0) || 1;
  const fNext = fRow?.pos_id ? calc(fRow).next : null;

  const priceTypes = PRICE_TYPE();
  const cell = "border-b border-line/70 px-2 py-2";
  const seriesLabel = (k: string) => ({ list: L("ราคาปกติ (POS)", "List (POS)", "标价"), promo: L("ราคาโปร", "Promo", "促销"), avg: L("ขายจริงเฉลี่ย", "Avg sold", "实售均价"), main: L("ราคาที่ขายมากสุด", "Most-sold price", "主售价") } as Record<string, string>)[k] ?? k;
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/35 flex justify-end" onClick={busy ? undefined : onClose}>
      <div style={dw.style} className="relative h-full bg-surface border-l border-line shadow-pop flex flex-col overflow-hidden drawer-in" onClick={(e) => e.stopPropagation()}>
        {dw.handle}
        {/* หัว */}
        <div className="flex items-center gap-3 px-5 py-3 border-b border-line">
          <span className="w-10 h-10 rounded-xl overflow-hidden border border-line shrink-0"><SkuImage sku={fRow?.sku ?? list[0]?.sku} src={fRow?.image_url} iconSize={15} className="w-full h-full" /></span>
          <div className="min-w-0 mr-auto">
            <p className="font-semibold leading-tight truncate" translate="no">{title}</p>
            <p className="text-[11.5px] text-muted">{mode === "bulk" ? L(`ตั้งราคาหลายรายการ · ${list.length} SKU`, `Bulk pricing · ${list.length} SKUs`, `批量定价 · ${list.length} 个 SKU`) : L(`${list.length} SKU ในรุ่นนี้`, `${list.length} SKU in this model`, `此型号 ${list.length} 个 SKU`)}{mode === "name" ? ` · ${L("จับกลุ่มจากชื่อ", "matched by name", "按名称分组")}` : mode === "dataverse" ? ` · ${L("กลุ่มจาก Dataverse", "Dataverse group", "Dataverse 分组")}` : ""}</p>
          </div>
          <div data-guide="price-dlg-tabs" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 text-[12.5px]">
            <button onClick={() => setView("set")} className={`h-8 px-3 rounded-[10px] inline-flex items-center gap-1.5 ${view === "set" ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}><Tag size={13} />{L("ตั้งราคา", "Set price", "定价")}</button>
            <button onClick={() => setView("history")} className={`h-8 px-3 rounded-[10px] inline-flex items-center gap-1.5 ${view === "history" ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}><History size={13} />{L("ประวัติ & เทมเพลต", "History & templates", "历史与模板")}</button>
          </div>
          {dw.maxButton}
          <button onClick={onClose} disabled={busy} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2"><X size={18} /></button>
        </div>

        {offSale ? (
          <div data-guide="price-dlg-offsale" className="mx-5 mt-3 rounded-xl border border-warn/40 bg-warn/10 px-3 py-2.5 flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="font-semibold text-warn">⚠ {L("สินค้านี้ยังปิดขายอยู่", "This product is not on sale yet", "该商品尚未上架")}</span>
            <span className="text-muted">{L("ตั้งราคาแล้วหน้าร้านก็ยังขายไม่ได้ จนกว่าจะกดเปิดขาย", "Stores can't sell it even with a price until it's enabled", "即使已定价，门店也无法销售，需先上架")}</span>
            {onActivate ? <button onClick={onActivate} className="ml-auto h-8 px-3 rounded-lg bg-brand text-white text-[12.5px] font-semibold">{L("เปิดขายสินค้านี้ →", "Enable for sale →", "上架此商品 →")}</button>
              : <span className="ml-auto text-[11.5px] text-muted">{L("ต้องเปิดโหมดแก้ไข และมีสิทธิ์ 'ตรวจและเปิดขาย'", "Needs edit mode and the 'Review & enable' permission", "需要编辑模式与上架权限")}</span>}
          </div>) : null}
        {view === "set" && step === "form" ? (
          <div className="flex-1 min-h-0 overflow-auto">
            {/* แบบราคา */}
            <div className="px-5 pt-4 flex flex-wrap items-center gap-2">
              <div data-guide="price-dlg-kind" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
                {([["promo", L("ราคาโปร / ช่วงเวลา", "Promo / period", "促销/时段价"), perms.period], ["list", L("ราคาปกติ (ถาวร)", "List price (permanent)", "标价（长期）"), perms.list]] as const).map(([k, t, ok]) => (
                  <button key={k} disabled={!ok} onClick={() => setKind(k)} className={`h-9 px-4 rounded-[10px] text-[13px] disabled:opacity-40 ${kind === k ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t}</button>
                ))}
              </div>
              <span className="text-[11.5px] text-muted">{kind === "promo" ? L("มีวันเริ่ม–สิ้นสุด · เลือกสาขาได้ · หมดเวลากลับราคาปกติเอง", "Start–end · branches · reverts automatically", "有起止 · 可选门店 · 到期恢复") : L("ราคาฐานทุกสาขาจนกว่าจะเปลี่ยน · ต้องระบุเหตุผล", "Base price everywhere until changed · reason required", "长期基础价 · 需原因")}</span>
              {!perms.list && !perms.period ? <span className="text-[11.5px] text-warn">{L("เปิด “โหมดแก้ไข” ที่หน้าหลักก่อน", "Turn on “Edit mode” first", "请先开启“编辑模式”")}</span> : null}
            </div>

            {/* ① ตาราง SKU */}
            <section className="px-5 pt-3">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div data-guide="price-dlg-add" className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input value={addQ} onChange={(e) => setAddQ(e.target.value)} placeholder={L("ค้นหาเพิ่ม SKU (ชื่อ/รหัส — สะกดต่างกันก็ได้)", "Add SKU (name/code)", "添加 SKU（名称/编码）")} className="w-full h-9 pl-8 pr-3 rounded-xl border border-line bg-surface text-[12.5px] outline-none focus:border-brand/50" />
                  {addRes.length ? (
                    <div className="absolute z-30 mt-1 w-[min(560px,90vw)] rounded-xl border border-line bg-surface shadow-pop p-1 max-h-72 overflow-auto">
                      {addRes.map((s) => (
                        <button key={s.key} onClick={() => addRow(s)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface2 text-left">
                          <span className="w-8 h-8 rounded-md overflow-hidden border border-line shrink-0"><SkuImage sku={s.sku} src={s.image_url} iconSize={12} className="w-full h-full" /></span>
                          <span className="flex-1 min-w-0 text-[12px] truncate" translate="no">{s.name}<span className="ml-1 text-muted font-mono text-[10.5px]">{s.sku}</span></span>
                          <span className="text-[10.5px] text-ok inline-flex items-center gap-0.5"><Plus size={11} />{L("เพิ่ม", "Add", "添加")}{!s.pos_id ? <span className="text-muted ml-1">· {L("ยังไม่อยู่ใน POS", "not in POS", "未导入")}</span> : null}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                {list.filter(canPick).length > 1 ? <>
                  <button onClick={() => setSel(new Set(list.filter(canPick).map((s) => s.key)))} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("เลือกทุก SKU", "All SKUs", "全部 SKU")}</button>
                  <button onClick={() => setSel(new Set())} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("ไม่เลือก", "None", "全不选")}</button>
                </> : null}
              </div>

              {/* ใส่ทุกแถวที่เลือก */}
              <div data-guide="price-dlg-fill" className="flex flex-wrap items-center gap-2 rounded-t-xl border border-line border-b-0 bg-surface2/60 px-3 py-2">
                <span className="text-[12px] font-medium">{L(`ใส่ราคาให้ ${chosen.length} แถวที่เลือก:`, `Fill ${chosen.length} selected rows:`, `填充已选 ${chosen.length} 行：`)}</span>
                <select value={fill.mode} onChange={(e) => setFill({ ...fill, mode: e.target.value as PriceMode })} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]">
                  <option value="price">{L("ราคาใหม่ ฿", "New price ฿", "新价 ฿")}</option><option value="amount">{L("ลดจากราคาปกติ ฿", "Minus ฿ from list", "减 ฿")}</option><option value="percent">{L("ลดจากราคาปกติ %", "Minus % from list", "减 %")}</option>
                </select>
                <input type="number" min={0} value={fill.value} onChange={(e) => setFill({ ...fill, value: e.target.value })} className="w-28 h-8 rounded-lg border border-line bg-surface px-2 text-[13px] tnum" placeholder="0" />
                {fill.mode !== "price" ? <select value={fill.rounding} onChange={(e) => setFill({ ...fill, rounding: e.target.value as Rounding })} className="h-8 rounded-lg border border-line bg-surface px-2 text-[11.5px]">{(Object.keys(ROUNDING()) as Rounding[]).map((r) => <option key={r} value={r}>{ROUNDING()[r]}</option>)}</select> : null}
                <button onClick={() => applyFill()} disabled={!chosen.length || !(Number(fill.value) > 0)} className="h-8 px-3 rounded-lg bg-ink text-surface text-[12px] disabled:opacity-40">{L("ใส่", "Apply", "应用")}</button>
                <span className="text-line">|</span>
                <button onClick={() => applyFill("ref")} disabled={!chosen.length} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px] inline-flex items-center gap-1 disabled:opacity-40"><Wand2 size={12} />{L("ใช้ราคาอ้างอิง", "Use reference", "用参考价")}</button>
                <button onClick={() => setPrice({})} className="h-8 px-2.5 rounded-lg text-[11.5px] text-muted inline-flex items-center gap-1"><Trash2 size={12} />{L("ล้าง", "Clear", "清除")}</button>
              </div>
              <div data-guide="price-dlg-table" className="overflow-auto rounded-b-xl border border-line max-h-[44vh]">
                {!rows ? <div className="h-24 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : (
                  <table className="w-full text-[12.5px] border-separate border-spacing-0">
                    <thead className="sticky top-0 z-10 bg-surface2 text-[11px] text-muted"><tr>
                      <th className="border-b border-line pl-3 pr-1 py-2 w-8" />
                      <th className="border-b border-line text-left font-medium px-2 py-2">{L("สินค้า / SKU", "Product / SKU", "商品 / SKU")}</th>
                      <th className="border-b border-line text-right font-medium px-2 py-2">{L("ราคาปกติ", "List", "标价")}</th>
                      <th className="border-b border-line text-right font-medium px-2 py-2">{L("ขายตอนนี้", "Now", "当前")}</th>
                      {showRef ? <th className="border-b border-line text-right font-medium px-2 py-2">{L("อ้างอิง", "Ref.", "参考")}</th> : null}
                      {showAvg ? <th className="border-b border-line text-right font-medium px-2 py-2">{L("ขายจริง 90ว", "Sold 90d", "90天实售")}</th> : null}
                      {showCost ? <th className="border-b border-line text-right font-medium px-2 py-2">{L("ทุน", "Cost", "成本")}</th> : null}
                      <th className="border-b border-line text-right font-medium px-2 py-2 bg-brand/[0.06] text-ink">{L("ราคาใหม่ ฿", "New price ฿", "新价 ฿")}</th>
                      <th className="border-b border-line text-right font-medium px-2 py-2">{L("เปลี่ยน", "Change", "变动")}</th>
                      <th className="border-b border-line text-left font-medium px-2 py-2">{L("ตรวจ", "Check", "检查")}</th>
                    </tr></thead>
                    <tbody>{list.map((s) => {
                      const c = calc(s), on = canPick(s) && sel.has(s.key), base = kind === "promo" ? c.lp : c.now;
                      const gp = showCost && c.cost != null && c.next ? ((c.next / 1.07 - c.cost) / (c.next / 1.07)) * 100 : null;
                      return (
                        <tr key={s.key} className={`cursor-pointer ${!canPick(s) ? "opacity-50" : ""} ${focus === s.key ? "bg-brand/[0.04]" : ""}`} onClick={() => setFocus(s.key)}>
                          <td className={`${cell} pl-3 pr-1`}>{canPick(s) ? <input type="checkbox" checked={on} onChange={() => { const x = new Set(sel); if (on) x.delete(s.key); else x.add(s.key); setSel(x); }} onClick={(e) => e.stopPropagation()} className="accent-[rgb(var(--c-brand))]" /> : null}</td>
                          <td className={`${cell} max-w-[300px]`}>
                            <div className="flex items-center gap-2">
                              <span className="w-9 h-9 rounded-lg overflow-hidden border border-line shrink-0"><SkuImage sku={s.sku} src={s.image_url} iconSize={13} className="w-full h-full" /></span>
                              <span className="min-w-0">
                                <span className="block leading-snug line-clamp-2" translate="no">{s.name}</span>
                                <span className="block text-[10.5px] text-muted font-mono truncate" translate="no">{s.sku}</span>
                                {!s.pos_id ? <span className="text-[10.5px] text-muted inline-flex items-center gap-1"><Download size={10} />{L("ยังไม่อยู่ใน POS — ตั้งราคาปกติแล้วระบบสร้างให้", "Not in POS — set a list price and it's created", "未在 POS — 设标价后自动创建")}</span> : null}
                              </span>
                            </div>
                          </td>
                          <td className={`${cell} text-right tnum whitespace-nowrap`}>{c.lp ? formatTHB(c.lp, false) : <span className="text-warn text-[11px]">{L("ยังไม่มี", "none", "无")}</span>}{scheds.filter((x) => x.product_id === s.pos_id).map((x) => <span key={x.id} className="block text-[10px] text-sky-600" title={x.reason}>→ {formatTHB(Number(x.price), false)} · {dtFull(x.effective_at)}</span>)}</td>
                          <td className={`${cell} text-right tnum whitespace-nowrap`}>{s.pos_id && c.now ? <>{c.now !== c.lp ? <span className="text-danger">{formatTHB(c.now, false)}</span> : formatTHB(c.now, false)}{pr(s).rule ? <span className="block text-[10px] text-danger truncate max-w-[110px]">{pr(s).rule}</span> : null}</> : "—"}</td>
                          {showRef ? <td className={`${cell} text-right tnum whitespace-nowrap text-muted`}>{c.ref ? formatTHB(c.ref, false) : "—"}</td> : null}
                          {showAvg ? <td className={`${cell} text-right tnum whitespace-nowrap text-muted`}>{n(s.avg_price_90d) ? <>{formatTHB(n(s.avg_price_90d), false)}<span className="block text-[10px]">{formatInt(n(s.units_90d))} {L("ชิ้น", "pcs", "件")}</span></> : "—"}</td> : null}
                          {showCost ? <td className={`${cell} text-right tnum whitespace-nowrap text-muted`}>{c.cost != null ? formatTHB(c.cost, false) : "—"}</td> : null}
                          <td className={`${cell} text-right bg-brand/[0.03]`}>
                            {canPick(s) ? <input type="number" min={0} inputMode="decimal" value={price[s.key] ?? ""} disabled={!on} onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setPrice((x) => ({ ...x, [s.key]: e.target.value }))} placeholder={base ? String(base) : "—"}
                              className="w-28 h-9 rounded-lg border border-line bg-surface px-2 text-right text-[14px] font-semibold tnum outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-40" /> : null}
                            {gp != null ? <span className={`block text-[10px] mt-0.5 ${gp < MIN_GP ? "text-danger" : "text-muted"}`}>GP {gp.toFixed(1)}%</span> : null}
                          </td>
                          <td className={`${cell} text-right tnum whitespace-nowrap`}>{c.next != null && base ? <span className={c.next < base ? "text-danger" : c.next > base ? "text-ok" : "text-muted"}>{c.next >= base ? "+" : ""}{(((c.next - base) / base) * 100).toFixed(1)}%</span> : "—"}</td>
                          <td className={`${cell} text-[10.5px] max-w-[180px]`}>{c.warn.length ? c.warn.map((w) => <span key={w} className={`block ${c.block ? "text-danger" : "text-warn"}`}>• {w}</span>) : c.next != null ? <span className="text-ok inline-flex items-center gap-0.5"><CheckCircle2 size={11} />OK</span> : null}</td>
                        </tr>
                      );
                    })}</tbody>
                  </table>
                )}
              </div>
              {list.some((s) => !s.pos_id) ? <p className="mt-1.5 text-[11px] text-muted flex items-start gap-1.5"><Info size={12} className="mt-0.5 shrink-0" />{L("SKU ที่ยังไม่อยู่ใน POS: ตั้ง “ราคาปกติ” ได้เลย — ระบบสร้างสินค้าใน POS ให้แบบ “ยังไม่เปิดขาย” (ต้องตรวจ SN/หมวด/ต้นทุนก่อนเปิดขาย) · ราคาโปรตั้งได้หลังมีราคาปกติแล้ว", "SKUs not in POS: set a list price and the product is created in POS (not on sale until reviewed). Promos need a list price first.", "未在 POS 的 SKU：设置标价后自动创建（审核前不销售）。促销需先有标价。")}</p> : null}
            </section>

            {/* ② รายละเอียดโปร / เหตุผล */}
            <section className="px-5 pt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {kind === "promo" ? (
                <div className="space-y-3">
                  {tpls.length ? <div className="flex flex-wrap items-center gap-1.5"><span className="text-[11.5px] text-muted inline-flex items-center gap-1"><Sparkles size={12} />{L("ใช้จากครั้งก่อน:", "From before:", "沿用：")}</span>
                    {tpls.slice(0, 5).map((t) => <button key={t.id} onClick={() => useTemplate(t)} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] hover:border-brand/50 hover:text-brand">{t.name}</button>)}</div> : null}
                  <label data-guide="price-dlg-name" className="block"><span className="text-[12px] text-muted">{L("ชื่อราคานี้ (เห็นในรายงาน/ประวัติ/หน้าร้าน)", "Price name (reports/history/POS)", "价格名称")}</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("เช่น Payday ธ.ค. / ลดล้างสต๊อก / เปิดตัว", "e.g. December Payday / clearance", "如：12 月发薪日")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13.5px] outline-none focus:border-brand/60" /></label>
                  <div className="flex flex-wrap gap-1.5">{(Object.keys(priceTypes) as PriceType[]).map((t) => <button key={t} onClick={() => setPtype(t)} className={`h-7 px-2.5 rounded-full text-[11.5px] border ${ptype === t ? `${priceTypes[t].cls} border-transparent font-semibold` : "border-line text-muted"}`}>{priceTypes[t].label}</button>)}</div>
                  <div data-guide="price-dlg-period" className="space-y-1.5">
                    <p className="text-[12px] text-muted flex items-center gap-1.5"><CalendarRange size={13} />{L("ช่วงเวลา", "Period", "时间")}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[13px] tnum" /><span className="text-muted">–</span>
                      <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[13px] tnum" />
                    </div>
                    <div className="flex flex-wrap gap-1.5">{([[L("ถึงสิ้นเดือน", "To month end", "至月底"), () => { setFrom(today()); setTo(monthEnd(today())); }], [L("7 วัน", "7 days", "7 天"), () => { setFrom(today()); setTo(addDays(today(), 6)); }], [L("30 วัน", "30 days", "30 天"), () => { setFrom(today()); setTo(addDays(today(), 29)); }], [L("เดือนหน้า", "Next month", "下月"), () => { const st = addDays(monthEnd(today()), 1); setFrom(st); setTo(monthEnd(st)); }]] as const).map(([lb, fn]) => <button key={lb} onClick={fn} className="h-7 px-2.5 rounded-full border border-line text-[11.5px]">{lb}</button>)}</div>
                    {to < from ? <p className="text-[11.5px] text-danger">{L("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End must be on/after start", "结束不能早于开始")}</p> : null}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div data-guide="price-dlg-when" className="space-y-1.5">
                    <p className="text-[12px] text-muted flex items-center gap-1.5"><CalendarRange size={13} />{L("เริ่มใช้ราคาปกติใหม่", "New list price takes effect", "新标价生效时间")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => setWhen("now")} className={`h-8 px-3 rounded-lg border text-[12px] ${when === "now" ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}>{L("ทันที", "Now", "立即")}</button>
                      <button onClick={() => setWhen("later")} className={`h-8 px-3 rounded-lg border text-[12px] ${when === "later" ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}>{L("ตั้งล่วงหน้า (กำหนดวันเวลา)", "Schedule (date & time)", "预设（日期时间）")}</button>
                    </div>
                    {when === "later" ? <div className="flex flex-wrap items-center gap-2">
                      <input type="date" value={effDate} min={today()} onChange={(e) => setEffDate(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[13px] tnum" />
                      <input type="time" value={effTime} onChange={(e) => setEffTime(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[13px] tnum" />
                      {([[L("พรุ่งนี้", "Tomorrow", "明天"), addDays(today(), 1)], [L("ต้นเดือนหน้า", "1st next month", "下月 1 日"), addDays(monthEnd(today()), 1)]] as const).map(([lb, d]) => <button key={lb} onClick={() => { setEffDate(d); setEffTime("00:00"); }} className="h-7 px-2.5 rounded-full border border-line text-[11.5px]">{lb}</button>)}
                      {effBad ? <span className="text-[11.5px] text-danger">{L("ต้องเป็นเวลาในอนาคต", "Must be in the future", "须为将来时间")}</span> : null}
                    </div> : null}
                    <p className="text-[11px] text-muted">{when === "now" ? L("ทุกสาขาใช้ราคาใหม่ทันทีหลังยืนยัน", "All branches use the new price right after confirming", "确认后所有门店立即使用") : L("หน้าร้านเปลี่ยนเป็นราคาใหม่เองเมื่อถึงเวลา · ยกเลิกได้ก่อนถึงเวลา", "POS switches automatically at that time · cancel any time before", "到时自动切换 · 之前可取消")}</p>
                  </div>
                  <label data-guide="price-dlg-reason" className="block"><span className="text-[12px] text-muted">{L("เหตุผลที่เปลี่ยนราคาปกติ (จำเป็น · เก็บในประวัติ)", "Reason (required · logged)", "改价原因（必填）")}</span>
                    <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("เช่น ปรับตามราคาตลาด / ราคาใหม่จากแบรนด์", "e.g. market price / new brand price", "如：按市场价调整")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] outline-none focus:border-brand/60" /></label>
                  <div className="flex flex-wrap gap-1.5">{[...new Set([...pastReasons, ...REASONS])].slice(0, 8).map((r) => <button key={r} onClick={() => setReason(r)} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] hover:border-brand/50">{r}</button>)}</div>
                </div>
              )}
              {kind === "promo" ? (
                <div data-guide="price-dlg-branches" className="space-y-2">
                  <p className="text-[12px] text-muted flex items-center gap-1.5"><Store size={13} />{L("สาขาที่ใช้ราคานี้", "Branches", "门店")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => setAllBranches(true)} className={`h-8 px-3 rounded-lg border text-[12px] ${allBranches ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}>{L("ทุกสาขา", "All branches", "所有门店")}</button>
                    <button onClick={() => setAllBranches(false)} className={`h-8 px-3 rounded-lg border text-[12px] ${!allBranches ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}>{L(`เลือกสาขา${brSel.length ? ` (${brSel.length})` : ""}`, `Choose${brSel.length ? ` (${brSel.length})` : ""}`, `选择${brSel.length ? `（${brSel.length}）` : ""}`)}</button>
                  </div>
                  {!allBranches ? (
                    <div className="rounded-xl border border-line p-2 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input value={brQ} onChange={(e) => setBrQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branch", "搜索门店")} className="flex-1 min-w-[120px] h-8 rounded-lg border border-line bg-surface px-2 text-[12px]" />
                        <button onClick={() => setBrSel(branches.filter(sellsBrand).map((b) => b.id))} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("ที่ขายแบรนด์นี้", "Selling this brand", "售此品牌")}</button>
                        <button onClick={() => setBrSel([])} className="h-8 px-2 rounded-lg text-[11.5px] text-muted">{L("ล้าง", "Clear", "清除")}</button>
                      </div>
                      <div className="max-h-40 overflow-auto grid grid-cols-1 sm:grid-cols-2 gap-x-3">{brList.map((b) => <label key={b.id} className="flex items-center gap-2 text-[12px] py-1 cursor-pointer"><input type="checkbox" checked={brSel.includes(b.id)} onChange={() => setBrSel((x) => (x.includes(b.id) ? x.filter((y) => y !== b.id) : [...x, b.id]))} className="accent-[rgb(var(--c-brand))]" /><span className="truncate" translate="no">{bName(b)}</span><span className="text-[10.5px] text-muted font-mono">{b.code}</span>{sellsBrand(b) ? <span className="text-[10px] text-ok">●</span> : null}</label>)}</div>
                    </div>
                  ) : null}
                  <label className="block"><span className="text-[12px] text-muted">{L("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注")}</span><input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full h-9 rounded-xl border border-line bg-surface px-3 text-[13px]" /></label>
                </div>
              ) : (
                <div className="space-y-3">
                  {scheds.length ? <div className="rounded-xl border border-sky-500/30 bg-sky-500/[0.04] p-3">
                    <p className="text-[12.5px] font-semibold mb-1.5">{L("ราคาปกติที่ตั้งล่วงหน้า (รอใช้)", "Scheduled list prices", "预设标价")}</p>
                    {scheds.map((x) => { const r = list.find((s) => s.pos_id === x.product_id); return (
                      <div key={x.id} className="flex items-center gap-2 text-[12px] py-1">
                        <span className="min-w-0 flex-1 truncate" translate="no">{r?.name ?? x.product_id}</span>
                        <span className="tnum font-semibold">{formatTHB(Number(x.price), false)}</span>
                        <span className="text-muted text-[11px] whitespace-nowrap">{dtFull(x.effective_at)}</span>
                        {perms.list ? <button onClick={() => void cancelSched(x.id)} title={L("ยกเลิก", "Cancel", "取消")} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:text-danger"><Ban size={12} /></button> : null}
                      </div>); })}
                  </div> : null}
                  <div className="rounded-xl border border-line p-3">
                    <p className="text-[12.5px] font-semibold mb-1.5 flex items-center gap-1.5"><History size={13} className="text-muted" />{L("ประวัติราคาปกติ — กดเพื่อนำกลับมาใช้", "List price history — click to reuse", "标价历史 — 点击复用")}</p>
                    {listEvents.length ? <div className="space-y-1 max-h-52 overflow-auto">{listEvents.slice(0, 20).map((e) => {
                      const a = (e.after ?? {}) as Record<string, unknown>, b = (e.before ?? {}) as Record<string, unknown>, row = list.find((s) => s.sku === a.sku);
                      return (
                        <div key={e.id} className="flex items-center gap-2 text-[11.5px] rounded-lg px-2 py-1 hover:bg-surface2/60">
                          <span className="text-muted whitespace-nowrap">{dtFull(e.at)}</span>
                          <span className="tnum"><span className="text-muted line-through">{formatTHB(n(b.price as number), false)}</span> → <b>{formatTHB(n(a.price as number), false)}</b>{e.kind === "list_schedule" ? <span className="text-sky-600"> · {L("ตั้งล่วงหน้า", "scheduled", "预设")} {dtFull(a.effective_at as string)}</span> : null}</span>
                          <span className="text-muted truncate flex-1" title={(a.reason as string) ?? ""}>{(a.reason as string) ?? ""}{e.actor_id && names[e.actor_id] ? ` · ${names[e.actor_id]}` : ""}</span>
                          {perms.list && row && n(b.price as number) > 0 ? <button onClick={() => restoreList(row.key, n(b.price as number))} title={L("ใช้ราคาเดิม", "Use old price", "用原价")} className="text-brand inline-flex items-center gap-0.5 whitespace-nowrap"><RotateCcw size={11} />{formatTHB(n(b.price as number), false)}</button> : null}
                        </div>);
                    })}</div> : <p className="text-[11.5px] text-muted">{L("ยังไม่เคยเปลี่ยนราคาปกติของ SKU ที่เลือก", "No list price changes yet", "暂无标价变更")}</p>}
                  </div>
                </div>
              )}
            </section>

            {/* โปรทับกัน + โปรที่ใช้อยู่ */}
            {conflicts.length ? (
              <section data-guide="price-dlg-conflicts" className="mx-5 mt-4 rounded-xl border border-warn/40 bg-warn/[0.05] p-3 text-[12px] space-y-1">
                <p className="font-semibold text-warn flex items-center gap-1.5"><AlertTriangle size={14} />{L("มีราคาโปรอื่นทับช่วงเวลานี้", "Overlaps with other promos", "与其他促销时间重叠")}</p>
                {conflicts.map(({ r, newWins }) => <p key={r.id}>• “{r.name}” {dt(r.starts_at)} – {dt(r.ends_at, true)} — {newWins ? L("ราคาใหม่นี้จะถูกใช้แทนในช่วงที่ทับ (เริ่มทีหลัง)", "this new price wins in the overlap (starts later)", "重叠期间使用新价") : L("โปรเดิมยังถูกใช้ในช่วงที่ทับ (เริ่มทีหลังกว่า)", "the existing promo still wins in the overlap", "重叠期间仍使用原促销")}</p>)}
                <p className="text-muted">{L("กติกา: โปรราย SKU > รายหมวด > รายแบรนด์ · ระดับเดียวกัน โปรที่เริ่มทีหลังชนะ", "Rule: SKU > category > brand · same level: later start wins", "规则：SKU > 类别 > 品牌 · 同级晚开始者优先")}</p>
              </section>
            ) : null}
            {rules.length ? (
              <section className="mx-5 mt-4 rounded-xl border border-line p-3">
                <p className="text-[12.5px] font-semibold mb-2">{L("ราคาโปรที่ใช้อยู่ / รอเริ่ม", "Active / upcoming promos", "进行中/即将开始")}</p>
                <div className="space-y-1.5">{rules.map((r) => {
                  const live = +new Date(r.starts_at) <= Date.now();
                  return (
                    <div key={r.id} className="flex flex-wrap items-center gap-2 text-[12.5px] rounded-lg bg-surface2/50 px-3 py-1.5">
                      <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md ${priceTypes[r.price_type]?.cls ?? ""}`}>{priceTypes[r.price_type]?.label}</span>
                      <span className="font-medium">{r.name}</span>
                      <span className="tnum text-muted">{r.mode === "percent" ? `-${r.value}%` : r.mode === "amount" ? `-฿${formatInt(r.value)}` : formatTHB(r.value, false)}</span>
                      <span className="text-muted text-[11.5px]">{dt(r.starts_at)} – {dt(r.ends_at, true)} · {r.branch_ids.length ? L(`${r.branch_ids.length} สาขา`, `${r.branch_ids.length} branches`, `${r.branch_ids.length} 家`) : L("ทุกสาขา", "all branches", "所有门店")}</span>
                      <span className={`text-[10.5px] ${r.status === "paused" ? "text-warn" : live ? "text-ok" : "text-muted"}`}>{r.status === "paused" ? L("หยุดอยู่", "paused", "已暂停") : live ? L("กำลังใช้", "live", "生效中") : L("รอเริ่ม", "upcoming", "待开始")}</span>
                      {perms.period ? <span className="ml-auto inline-flex gap-1">
                        {r.status === "paused" ? <button onClick={() => void setRuleStatus(r, "active")} title={L("ใช้ต่อ", "Resume", "恢复")} className="h-7 w-7 grid place-items-center rounded-lg border border-line"><Play size={12} /></button>
                          : <button onClick={() => void setRuleStatus(r, "paused")} title={L("หยุดชั่วคราว", "Pause", "暂停")} className="h-7 w-7 grid place-items-center rounded-lg border border-line"><Pause size={12} /></button>}
                        <button onClick={() => { if (confirm(L(`ยกเลิก “${r.name}”? หน้าร้านจะกลับไปใช้ราคาปกติทันที`, `Cancel “${r.name}”?`, `取消“${r.name}”？`))) void setRuleStatus(r, "cancelled"); }} title={L("ยกเลิก", "Cancel", "取消")} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:text-danger"><Ban size={12} /></button>
                      </span> : null}
                    </div>
                  );
                })}</div>
              </section>
            ) : null}

            {/* ③ ข้อมูลราคา: กราฟ + ขายที่ราคาไหน + ช่วงราคาตามเวลา (ซ่อนถ้าไม่มีสิทธิ์เห็นยอดขาย) */}
            {showSales ? <section data-guide="price-dlg-sales" className="mx-5 my-4 rounded-2xl border border-line p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13px] font-semibold flex items-center gap-1.5 mr-auto"><LineIcon size={14} className="text-muted" />{L("ราคาที่ผ่านมา และขายได้เท่าไร", "Past prices and what sold", "以往价格与销量")}{fRow ? <span className="font-normal text-muted text-[12px]"> · <span translate="no">{fRow.name}</span></span> : null}</p>
                {list.length > 1 ? <select value={focus ?? ""} onChange={(e) => setFocus(e.target.value)} className="h-8 max-w-[260px] rounded-lg border border-line bg-surface px-2 text-[12px]">{list.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</select> : null}
              </div>
              {phBusy ? <div className="h-40 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : !ph || !n(ph.total?.units) ? <p className="text-sm text-muted text-center py-8">{L("ยังไม่มีประวัติการขายของ SKU นี้", "No sales history for this SKU", "此 SKU 暂无销售记录")}</p> : (<>
                <p className="text-[11.5px] text-muted">{L(`ขายทั้งหมด ${formatInt(n(ph.total.units))} ชิ้น · ${formatTHB(n(ph.total.revenue), false)} · ${dYmd(ph.total.first)} – ${dYmd(ph.total.last)} (POS + Lark)`, `Total ${formatInt(n(ph.total.units))} pcs · ${formatTHB(n(ph.total.revenue), false)} · ${dYmd(ph.total.first)} – ${dYmd(ph.total.last)}`, `共 ${formatInt(n(ph.total.units))} 件 · ${formatTHB(n(ph.total.revenue), false)}`)}</p>
                <div className="h-[230px]">
                  <ResponsiveContainer>
                    <LineChart data={chart} margin={{ left: 0, right: 10, top: 6 }}>
                      <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
                      <XAxis dataKey="m" tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={mLabel} minTickGap={20} />
                      <YAxis tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(x: number) => `฿${formatInt(x)}`} width={64} domain={["auto", "auto"]} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 }} labelFormatter={(m: string) => { const x = chart.find((c) => c.m === m); return `${mLabel(m)}${x?.units ? ` · ${L("ขาย", "sold", "售")} ${formatInt(x.units)} ${L("ชิ้น", "pcs", "件")}` : ""}`; }}
                        formatter={(x: number, k: string) => [formatTHB(x, false), seriesLabel(k)]} />
                      <Legend formatter={(k: string) => seriesLabel(k)} wrapperStyle={{ fontSize: 11 }} />
                      <Line type="stepAfter" dataKey="list" stroke="rgb(var(--c-ink))" strokeWidth={2} dot={false} connectNulls />
                      <Line type="stepAfter" dataKey="promo" stroke="#EF4444" strokeWidth={2} dot={false} />
                      <Line type="stepAfter" dataKey="main" stroke="#7950D8" strokeWidth={2} dot={false} connectNulls />
                      <Line type="monotone" dataKey="avg" stroke="#10B981" strokeWidth={1.5} strokeDasharray="4 3" dot={{ r: 2.5 }} connectNulls />
                      {fNext ? <ReferenceLine y={fNext} stroke="#F59E0B" strokeDasharray="6 4" label={{ value: L(`ราคาใหม่ ${formatTHB(fNext, false)}`, `New ${formatTHB(fNext, false)}`, `新价 ${formatTHB(fNext, false)}`), position: "insideTopRight", fontSize: 11, fill: "#B45309" }} /> : null}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[12px] font-semibold mb-1.5">{L("ขายที่ราคาไหน ได้เท่าไร (ราคาต่อชิ้นที่ลูกค้าจ่ายจริง)", "Units sold at each price (actual per-unit price)", "各价位销量（实付单价）")}</p>
                    <table className="w-full text-[12px]"><thead className="text-[10.5px] text-muted"><tr><th className="text-left font-medium py-1">{L("ราคา", "Price", "价格")}</th><th className="text-right font-medium">{L("ชิ้น", "Units", "件")}</th><th className="text-right font-medium">{L("ยอด", "Sales", "销售额")}</th><th className="text-left font-medium pl-3">{L("ช่วงที่ขาย", "When", "期间")}</th></tr></thead>
                      <tbody className="divide-y divide-line/60">{ptsTop.map((p) => (
                        <tr key={p.price}><td className="py-1.5 tnum font-medium">{formatTHB(n(p.price), false)}{fNext && Math.abs(n(p.price) - fNext) <= fNext * 0.02 ? <span className="ml-1 text-[10px] text-warn">≈ {L("ราคาใหม่", "new", "新价")}</span> : null}</td>
                          <td className="py-1.5 text-right tnum">{formatInt(n(p.units))}<span className="block h-1 rounded-full bg-surface2 mt-0.5 overflow-hidden"><span className="block h-full bg-brand/70" style={{ width: `${(n(p.units) / totalUnits) * 100}%` }} /></span></td>
                          <td className="py-1.5 text-right tnum">{formatTHB(n(p.revenue), false)}</td>
                          <td className="py-1.5 pl-3 text-[11px] text-muted whitespace-nowrap">{dYmd(p.first)} – {dYmd(p.last)}</td></tr>
                      ))}</tbody></table>
                    {pts.length > ptsTop.length ? <p className="text-[10.5px] text-muted mt-1">{L(`+ อีก ${pts.length - ptsTop.length} ระดับราคาที่ขายได้น้อย`, `+ ${pts.length - ptsTop.length} more low-volume prices`, `+ 另 ${pts.length - ptsTop.length} 个低销量价位`)}</p> : null}
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold mb-1.5">{L("ช่วงราคาตามเวลา (ราคาที่ขายมากสุดของแต่ละเดือน)", "Price periods over time (most-sold price per month)", "按时间的价格区间")}</p>
                    <table className="w-full text-[12px]"><thead className="text-[10.5px] text-muted"><tr><th className="text-left font-medium py-1">{L("ช่วง", "Period", "期间")}</th><th className="text-right font-medium">{L("ราคา", "Price", "价格")}</th><th className="text-right font-medium">{L("ชิ้น", "Units", "件")}</th><th className="text-right font-medium">{L("ชิ้น/เดือน", "Units/mo", "件/月")}</th></tr></thead>
                      <tbody className="divide-y divide-line/60">{periods.slice(0, 10).map((p, k) => (
                        <tr key={k}><td className="py-1.5 whitespace-nowrap">{mLabel(p.from)}{p.to !== p.from ? ` – ${mLabel(p.to)}` : ""}</td><td className="py-1.5 text-right tnum font-medium">{formatTHB(p.price, false)}</td>
                          <td className="py-1.5 text-right tnum">{formatInt(p.units)}</td><td className="py-1.5 text-right tnum text-muted">{formatInt(Math.round(p.units / p.months))}</td></tr>
                      ))}</tbody></table>
                  </div>
                </div>
              </>)}
            </section> : null}
          </div>
        ) : null}

        {/* ④ ยืนยัน */}
        {view === "set" && step === "confirm" ? (
          <div className="flex-1 min-h-0 overflow-auto p-5">
            <section data-guide="price-dlg-confirm" className="max-w-3xl mx-auto space-y-3">
              <div className="rounded-2xl border border-brand/30 bg-brand/[0.04] p-4 space-y-2">
                <p className="text-[15px] font-semibold flex items-center gap-2"><CheckCircle2 size={17} className="text-brand" />{L("ยืนยันการตั้งราคา", "Confirm price change", "确认定价")}</p>
                <p className="text-[13px] leading-relaxed">{kind === "list" ? (effIso ? L(`ตั้ง “ราคาปกติ” ใหม่ ${ready.length} SKU ล่วงหน้า — ทุกสาขาเปลี่ยนเองเมื่อ ${dtFull(effIso)} (ยกเลิกได้ก่อนถึงเวลา)`, `Schedule new list price for ${ready.length} SKU — from ${dtFull(effIso)}`, `预设 ${ready.length} 个 SKU 新标价 — ${dtFull(effIso)} 生效`) : L(`เปลี่ยน “ราคาปกติ” ${ready.length} SKU — มีผลทุกสาขาทันทีและถาวรจนกว่าจะเปลี่ยนอีกครั้ง`, `Change the list price of ${ready.length} SKU — live in all branches now`, `修改 ${ready.length} 个 SKU 标价 — 立即生效`))
                    + (ready.some((s) => !s.pos_id) ? L(` · สร้างสินค้าใหม่ใน POS ${ready.filter((s) => !s.pos_id).length} รายการ (ยังไม่เปิดขาย)`, ` · creates ${ready.filter((s) => !s.pos_id).length} product(s) in POS (not on sale)`, ` · 新建 ${ready.filter((s) => !s.pos_id).length} 个商品`) : "")
                  : L(`ตั้ง “${name}” (${priceTypes[ptype].label}) ${ready.length} SKU · ${allBranches ? "ทุกสาขา" : `${brSel.length} สาขา`} · ${dt(bkkStart(from))} – ${dt(bkkEndExclusive(to), true)} — หน้าร้านใช้อัตโนมัติ หมดเวลากลับราคาปกติ`, `Set “${name}” for ${ready.length} SKU · ${allBranches ? "all branches" : `${brSel.length} branches`} · ${dt(bkkStart(from))} – ${dt(bkkEndExclusive(to), true)}`, `为 ${ready.length} 个 SKU 设置“${name}”`)}</p>
                <table className="w-full text-[12.5px]"><thead className="text-[11px] text-muted"><tr><th className="text-left font-medium py-1">SKU</th><th className="text-right font-medium">{L("เดิม", "Before", "原价")}</th><th className="text-right font-medium">{L("ใหม่", "New", "新价")}</th><th className="text-right font-medium">%</th><th className="text-left font-medium pl-2">{L("คำเตือน", "Warnings", "警告")}</th></tr></thead>
                  <tbody className="divide-y divide-line/60">{ready.map((s) => { const c = calc(s), base = kind === "promo" ? c.lp : c.now; return (
                    <tr key={s.key}><td className="py-1.5" translate="no">{s.name}</td><td className="py-1.5 text-right tnum text-muted">{base ? formatTHB(base, false) : "—"}</td><td className="py-1.5 text-right tnum font-semibold">{formatTHB(c.next ?? 0, false)}</td>
                      <td className="py-1.5 text-right tnum">{base ? `${(c.next ?? 0) >= base ? "+" : ""}${((((c.next ?? 0) - base) / base) * 100).toFixed(1)}%` : "—"}</td><td className="py-1.5 pl-2 text-[11px] text-warn">{c.warn.join(" · ")}</td></tr>
                  ); })}</tbody></table>
                {!allBranches && kind === "promo" ? <p className="text-[11.5px] text-muted" translate="no">{branches.filter((b) => brSel.includes(b.id)).map(bName).join(" · ")}</p> : null}
                {reason ? <p className="text-[12px] text-muted">{L("เหตุผล/หมายเหตุ", "Reason/note", "原因/备注")}: {reason}</p> : null}
                {conflicts.length ? <p className="text-[12px] text-warn">{L(`ทับกับโปร ${conflicts.length} รายการ (ดูรายละเอียดก่อนหน้า)`, `Overlaps ${conflicts.length} promo(s)`, `与 ${conflicts.length} 个促销重叠`)}</p> : null}
              </div>
              <label data-guide="price-dlg-ack" className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L("ตรวจแล้ว ถูกต้อง — บันทึกและเก็บประวัติการตั้งราคานี้", "Checked — save and log this change", "已确认 — 保存并记录")}</label>
              <div className="flex items-center gap-2">
                <button onClick={() => setStep("form")} disabled={busy} className="h-10 px-4 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5"><ChevronLeft size={15} />{L("กลับไปแก้", "Back", "返回")}</button>
                <button data-guide="price-dlg-submit" onClick={() => void submit()} disabled={!ack || busy} className="ml-auto h-10 px-5 rounded-xl bg-brand text-brandInk text-[13.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}{L("ยืนยันตั้งราคา", "Confirm", "确认定价")}</button>
              </div>
            </section>
          </div>
        ) : null}

        {/* ประวัติ & เทมเพลต */}
        {view === "history" ? (
          <div className="flex-1 min-h-0 overflow-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-4 content-start">
            <section className="rounded-2xl border border-line p-3.5">
              <p className="text-[12.5px] font-semibold mb-1 flex items-center gap-1.5"><Wand2 size={14} className="text-muted" />{L("เทมเพลต — โปรที่เคยใช้", "Templates — past promos", "模板 — 以往促销")}</p>
              <p className="text-[11.5px] text-muted mb-2">{L("“ใช้อีกครั้ง” = กรอกชื่อ/ประเภท/วิธีลด/สาขาให้ วันเริ่มวันนี้ ระยะเท่าเดิม", "“Use again” fills name/type/discount/branches — starts today", "“再次使用”自动填写")}</p>
              <div className="space-y-1.5 max-h-[70vh] overflow-auto">{tpls.map((t) => (
                <div key={t.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
                  <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{t.name}</span>
                    <span className="block text-[11px] text-muted">{priceTypes[t.price_type]?.label} · {t.mode === "percent" ? `-${t.value}%` : t.mode === "amount" ? `-฿${formatInt(t.value)}` : formatTHB(t.value, false)} · {t.days} {L("วัน", "days", "天")} · {t.branch_ids.length ? L(`${t.branch_ids.length} สาขา`, `${t.branch_ids.length} br.`, `${t.branch_ids.length} 店`) : L("ทุกสาขา", "all", "全部")} · {dt(t.starts_at)}</span></span>
                  <button disabled={!perms.period} onClick={() => useTemplate(t)} className="h-8 px-3 rounded-lg border border-line text-[11.5px] hover:border-brand/50 disabled:opacity-40">{L("ใช้อีกครั้ง", "Use again", "再次使用")}</button>
                </div>
              ))}{!tpls.length ? <p className="text-[12px] text-muted text-center py-6">{L("ยังไม่เคยตั้งราคาโปร", "No past promos", "暂无以往促销")}</p> : null}</div>
            </section>
            <section className="rounded-2xl border border-line p-3.5">
              <p className="text-[12.5px] font-semibold mb-2 flex items-center gap-1.5"><History size={14} className="text-muted" />{L("ประวัติราคา SKU ที่เลือก", "Price history of selected SKUs", "所选 SKU 价格历史")}</p>
              <div className="space-y-1.5 max-h-[70vh] overflow-auto">{events.map((e) => {
                const a = (e.after ?? {}) as Record<string, unknown>, b = (e.before ?? {}) as Record<string, unknown>;
                const who = e.actor_id ? names[e.actor_id] : null;
                const rowKey = list.find((s) => s.sku === a.sku)?.key ?? null;
                return (
                  <div key={e.id} className="rounded-xl bg-surface2/50 px-3 py-2 text-[12px]">
                    <div className="flex items-center gap-2"><span className="font-medium">{e.kind === "list_price" ? L("ราคาปกติ", "List price", "标价") : e.kind === "list_schedule" ? L("ตั้งราคาปกติล่วงหน้า", "Scheduled list price", "预设标价") : e.kind === "list_schedule_cancel" ? L("ยกเลิกราคาล่วงหน้า", "Schedule cancelled", "取消预设") : e.kind === "rule_create" ? L("ตั้งราคาโปร", "Promo created", "新建促销") : e.kind === "rule_status" ? L("เปลี่ยนสถานะโปร", "Promo status", "促销状态") : e.kind === "rule_update" ? L("แก้ราคาโปร", "Promo edited", "修改促销") : e.kind}</span>
                      <span className="text-muted text-[11px] ml-auto">{new Date(e.at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" })}{who ? ` · ${who}` : ""}</span></div>
                    {e.kind === "list_price" || e.kind === "list_schedule" ? <div className="flex flex-wrap items-center gap-2 tnum"><span className="text-muted">{a.sku as string}</span><span className="text-muted line-through">{formatTHB(n(b.price as number), false)}</span><span className="font-semibold">→ {formatTHB(n(a.price as number), false)}</span>{a.effective_at ? <span className="text-sky-600 text-[11px]">{L("มีผล", "from", "生效")} {dtFull(a.effective_at as string)}</span> : null}{a.reason ? <span className="text-muted text-[11px]">· {a.reason as string}</span> : null}
                      {perms.list && n(b.price as number) > 0 && rowKey ? <button onClick={() => restoreList(rowKey, n(b.price as number))} className="ml-auto text-[11px] text-brand inline-flex items-center gap-1"><RotateCcw size={11} />{L(`นำ ${formatTHB(n(b.price as number), false)} กลับมา`, `Restore ${formatTHB(n(b.price as number), false)}`, `恢复`)}</button> : null}</div>
                      : <p className="text-muted">{(a.name as string) ?? ""}{a.mode ? ` · ${a.mode === "percent" ? `-${a.value}%` : a.mode === "amount" ? `-฿${a.value}` : `฿${a.value}`}` : ""}{a.status ? ` · ${a.status}` : ""}{a.starts_at ? ` · ${dt(a.starts_at as string)} – ${dt(a.ends_at as string, true)}` : ""}</p>}
                  </div>
                );
              })}{!events.length ? <p className="text-[12px] text-muted text-center py-6">{L("ยังไม่มีประวัติ", "No history yet", "暂无历史")}</p> : null}</div>
            </section>
          </div>
        ) : null}

        {/* แถบล่าง */}
        {view === "set" && step === "form" ? (
          <div className="border-t border-line px-5 py-3 flex flex-wrap items-center gap-3 bg-surface">
            <span className="text-[12.5px]">{L(`เลือก ${chosen.length} SKU · กรอกราคาใหม่แล้ว ${ready.length}`, `${chosen.length} selected · ${ready.length} priced`, `已选 ${chosen.length} · 已填 ${ready.length}`)}</span>
            {blocked ? <span className="text-[12px] text-danger">{L("มีแถวที่ตั้งไม่ได้ — ดูคอลัมน์ตรวจ", "Some rows can't be saved — see Check", "部分行无法保存")}</span>
              : missingFields && ready.length ? <span className="text-[12px] text-muted">{kind === "promo" ? L("กรอกชื่อ วันที่ และสาขา", "Fill name, dates, branches", "填写名称、日期、门店") : L("กรอกเหตุผล", "Enter a reason", "填写原因")}</span> : null}
            <button data-guide="price-dlg-review" disabled={!ready.length || blocked || missingFields} onClick={() => { setStep("confirm"); setAck(false); }} className="ml-auto h-10 px-5 rounded-xl bg-ink text-surface text-[13.5px] font-semibold disabled:opacity-40">{L("ตรวจสอบก่อนบันทึก →", "Review before saving →", "保存前检查 →")}</button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
