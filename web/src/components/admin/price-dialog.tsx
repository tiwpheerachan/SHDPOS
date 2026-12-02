"use client";
// =====================================================================
// หน้าต่างตั้งราคา 1 สินค้า (กดจากแท็บสินค้า) — ออกแบบให้ง่ายที่สุด 3 ขั้น: เลือก SKU → กรอกราคา → ยืนยัน
//   • สินค้าจริง + SKU ย่อย (สี/ความจุ): กลุ่มจาก Dataverse หรือจับจากชื่อ — เลือกเองว่าใช้กับ SKU ไหน (ค่าเริ่มต้น = ตัวที่กด)
//   • ราคาปกติ (ถาวร) หรือ ราคาโปร/ช่วงเวลา (ชื่อ · ประเภท · ราคา/ลดบาท/ลด% · วันเริ่ม–สิ้นสุด · สาขา · ปัดเศษ)
//   • เทมเพลต = โปรที่เคยตั้ง (นำกลับมาใช้ วันเริ่มวันนี้ ระยะเท่าเดิม) · ประวัติราคา + "นำราคานี้กลับมา" · กราฟช่วงราคา
//   • ทุกครั้ง: ตรวจคำเตือน (ต่ำกว่าทุน/ต่ำกว่าอ้างอิงมาก) → หน้ายืนยันสรุป → บันทึก (pos_price_events + audit_logs ที่เซิร์ฟเวอร์)
//   • ราคาโปรที่ใช้อยู่: หยุดชั่วคราว / ใช้ต่อ / ยกเลิก ได้จากหน้าต่างนี้
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { X, Tag, Sparkles, History, LineChart as LineIcon, CheckCircle2, AlertTriangle, Loader2, Store, Pause, Play, Ban, RotateCcw, Wand2, CalendarRange, ChevronLeft, Download, Info, Layers } from "lucide-react";
import { SkuImage } from "@/components/sku-image";
import { useI18n } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, ROUNDING, ruleValue, bkkStart, bkkEndExclusive, toBkkYmd, type PriceMode, type PriceType, type Rounding } from "@/lib/pricing/rules";

type Sku = { key: string; sku_id: string | null; sku: string; sku_code: string; name: string; cond: string; pos_id: string | null; price: number | null; is_active: boolean | null; image_url: string | null; cost?: number | null; ref_price: number | null; avg_price_90d: number | null; units_90d: number | null; is_me: boolean };
export type PosP = { id: string; sku: string; name_th: string; price: number; cost: number | null; is_active: boolean; current_price: number; rule_id: string | null; rule_name: string | null; rule_ends_at: string | null; brand_id: string | null };
type Branch = { id: string; code: string; name: string; name_th: string | null; brand_id: string | null; brand_ids?: string[] };
type Rule = { id: string; name: string; price_type: PriceType; scope: string; product_ids: string[]; brand_id: string | null; category_id: string | null; mode: PriceMode; value: number; rounding: Rounding; branch_ids: string[]; starts_at: string; ends_at: string; status: string; version?: number };
type Tpl = Rule & { days: number; product_count: number };
type Ev = { id: number; kind: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; actor_id: string | null; at: string; batch_id: string | null };

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const addDays = (ymd: string, d: number) => new Date(+new Date(`${ymd}T12:00:00+07:00`) + d * 86400_000 + 7 * 3600_000).toISOString().slice(0, 10);
const monthEnd = (ymd: string) => { const [y, m] = ymd.split("-").map(Number); return `${y}-${String(m).padStart(2, "0")}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`; };
const n = (x: number | null | undefined) => Number(x) || 0;

export function PriceDialog({ itemKey, title, initialPosIds, posProducts, branches, perms, onClose, onSaved }: {
  /** กดจากสินค้า 1 ตัว (sku_id) — หรือ ตั้งหลายรายการ (initialPosIds) */
  itemKey?: string | null; title: string; initialPosIds?: string[];
  posProducts: PosP[]; branches: Branch[]; perms: { list: boolean; period: boolean; cost: boolean }; onClose: () => void; onSaved: () => void;
}) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const posMap = useMemo(() => new Map(posProducts.map((p) => [p.id, p])), [posProducts]);
  const [group, setGroup] = useState<{ mode: string; skus: Sku[] } | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set()); // pos ids
  const [view, setView] = useState<"set" | "history" | "chart">("set");
  const [step, setStep] = useState<"form" | "confirm">("form");
  // ฟอร์ม
  const [kind, setKind] = useState<"promo" | "list">(perms.period ? "promo" : "list");
  const [name, setName] = useState(""), [ptype, setPtype] = useState<PriceType>("monthly");
  const [mode, setMode] = useState<PriceMode>("price"), [value, setValue] = useState(""), [rounding, setRounding] = useState<Rounding>("baht");
  const [from, setFrom] = useState(today()), [to, setTo] = useState(monthEnd(today()));
  const [allBranches, setAllBranches] = useState(true), [brSel, setBrSel] = useState<string[]>([]), [brQ, setBrQ] = useState("");
  const [reason, setReason] = useState(""), [ack, setAck] = useState(false), [busy, setBusy] = useState(false);
  const [rules, setRules] = useState<Rule[]>([]), [tpls, setTpls] = useState<Tpl[]>([]), [events, setEvents] = useState<Ev[]>([]), [names, setNames] = useState<Record<string, string>>({});
  const [monthly, setMonthly] = useState<[string, number, number][]>([]);

  // โหลดกลุ่ม SKU
  useEffect(() => {
    if (itemKey) {
      void fetch(`/api/admin/catalog?group=${encodeURIComponent(itemKey)}`, { cache: "no-store" }).then((r) => r.json()).then((g: { mode: string; skus: Sku[] }) => {
        setGroup(g);
        const me = g.skus.find((x) => x.is_me);
        setSel(new Set(me?.pos_id ? [me.pos_id] : []));
      }).catch(() => setGroup({ mode: "single", skus: [] }));
      void fetch(`/api/admin/catalog?key=${encodeURIComponent(itemKey)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setMonthly(d.monthly ?? [])).catch(() => {});
    } else {
      const skus: Sku[] = (initialPosIds ?? []).map((id) => posMap.get(id)).filter(Boolean).map((p) => ({ key: p!.id, sku_id: null, sku: p!.sku, sku_code: p!.sku, name: p!.name_th, cond: "normal", pos_id: p!.id, price: p!.price, is_active: p!.is_active, image_url: null, cost: p!.cost, ref_price: null, avg_price_90d: null, units_90d: null, is_me: true }));
      setGroup({ mode: "bulk", skus }); setSel(new Set(skus.map((s) => s.pos_id!)));
    }
  }, [itemKey, initialPosIds, posMap]);
  const posIds = useMemo(() => [...sel], [sel]);
  const loadSide = useCallback(() => {
    if (!posIds.length) { setRules([]); setEvents([]); return; }
    void fetch(`/api/admin/pricing?view=product_rules&ids=${posIds.join(",")}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setRules(j.rules ?? [])).catch(() => {});
    void Promise.all(posIds.slice(0, 5).map((id) => fetch(`/api/admin/pricing?view=history&product_id=${id}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ events: [] }))))
      .then((arr) => { setEvents(arr.flatMap((j) => j.events ?? []).sort((a: Ev, b: Ev) => +new Date(b.at) - +new Date(a.at))); setNames(Object.assign({}, ...arr.map((j) => j.names ?? {}))); });
  }, [posIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadSide(); }, [loadSide]);
  useEffect(() => { void fetch("/api/admin/pricing?view=rule_templates", { cache: "no-store" }).then((r) => r.json()).then((j) => setTpls(j.templates ?? [])).catch(() => {}); }, []);

  const skus = group?.skus ?? [];
  const chosen = skus.filter((s) => s.pos_id && sel.has(s.pos_id));
  const v = Number(value);
  const preview = chosen.map((s) => {
    const p = posMap.get(s.pos_id!);
    const list = n(p?.price ?? s.price), now = n(p?.current_price ?? list), cost = p?.cost ?? s.cost ?? null, ref = n(s.ref_price);
    const next = !value || !(v > 0) ? null : kind === "list" ? (mode === "price" ? v : mode === "amount" ? list - v : Math.round(list * (1 - v / 100))) : ruleValue(mode, v, list, rounding);
    const warn: string[] = [];
    if (next != null) {
      if (next <= 0) warn.push(L("ราคาต่ำกว่าหรือเท่ากับ 0", "Price ≤ 0", "价格 ≤ 0"));
      if (cost != null && next / 1.07 < cost) warn.push(L("ต่ำกว่าต้นทุน", "Below cost", "低于成本"));
      if (ref && next < ref * 0.8) warn.push(L(`ต่ำกว่าราคาอ้างอิง ${Math.round((1 - next / ref) * 100)}%`, `${Math.round((1 - next / ref) * 100)}% below reference`, `低于参考价 ${Math.round((1 - next / ref) * 100)}%`));
      if (kind === "promo" && list > 0 && next > list) warn.push(L("ราคาโปรสูงกว่าราคาปกติ", "Promo above list price", "促销价高于标价"));
      if (kind === "promo" && list <= 0) warn.push(L("ยังไม่มีราคาปกติ — ตั้งราคาปกติก่อน", "No list price yet — set it first", "尚无标价 — 请先设置"));
    }
    return { s, p, list, now, cost, ref, next, warn };
  });
  const missing = !chosen.length || !(v > 0) || (kind === "promo" && (!name.trim() || !from || !to || to < from || (!allBranches && !brSel.length))) || (kind === "list" && reason.trim().length < 3);
  const blocked = preview.some((x) => x.next == null || x.next <= 0 || (kind === "promo" && x.list <= 0));
  const brands = new Set(chosen.map((s) => posMap.get(s.pos_id!)?.brand_id).filter(Boolean) as string[]);
  const brList = branches.filter((b) => !brQ || `${b.code} ${b.name_th ?? ""} ${b.name}`.toLowerCase().includes(brQ.toLowerCase()));
  const sellsBrand = (b: Branch) => (b.brand_ids?.length ? b.brand_ids : b.brand_id ? [b.brand_id] : []).some((x) => brands.has(x));
  const bName = (b: Branch) => (locale === "th" ? b.name_th ?? b.name : b.name);
  const dt = (iso: string, end = false) => new Date(`${toBkkYmd(iso, end)}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" });

  const useTemplate = (t: Tpl) => {
    setKind("promo"); setName(t.name); setPtype(t.price_type); setMode(t.mode); setValue(String(t.value)); setRounding(t.rounding);
    setFrom(today()); setTo(addDays(today(), t.days - 1)); setAllBranches(!t.branch_ids.length); setBrSel(t.branch_ids); setView("set"); setStep("form");
    toast.push({ tone: "ok", title: L(`ใช้เทมเพลต “${t.name}” — วันเริ่มวันนี้ ระยะ ${t.days} วัน (แก้ได้)`, `Template “${t.name}” applied — starts today, ${t.days} days`, `已套用“${t.name}” — 今天开始，${t.days} 天`) });
  };
  const restoreList = (price: number) => { setKind("list"); setMode("price"); setValue(String(price)); setReason(L("นำราคาเดิมกลับมาใช้", "Restore previous price", "恢复原价")); setView("set"); setStep("form"); };

  const submit = async () => {
    setBusy(true);
    try {
      if (kind === "list") {
        let ok = 0; const errs: string[] = [];
        for (const x of preview) {
          const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_list_price", product_id: x.s.pos_id, price: Math.round(x.next! * 100) / 100, reason: reason.trim() }) });
          const j = await r.json().catch(() => ({})); if (r.ok) ok++; else errs.push(`${x.s.sku}: ${j.error ?? r.status}`);
        }
        if (errs.length) throw Error(errs.join("\n"));
        toast.push({ tone: "ok", title: L(`ตั้งราคาปกติแล้ว ${ok} SKU — หน้าร้านใช้ทันที`, `List price set for ${ok} SKU — live now`, `已设置 ${ok} 个 SKU 标价 — 立即生效`) });
      } else {
        const rule = { name: name.trim(), price_type: ptype, scope: "sku", product_ids: posIds, mode, value: v, rounding, starts_at: bkkStart(from), ends_at: bkkEndExclusive(to), branch_ids: allBranches ? [] : brSel, note: reason.trim() || null };
        const r = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_rule", rule }) });
        const j = await r.json(); if (!r.ok) throw Error(j.error);
        toast.push({ tone: "ok", title: L(`ตั้งราคา “${name}” แล้ว — หน้าร้านใช้อัตโนมัติ ${dt(rule.starts_at)} – ${dt(rule.ends_at, true)}`, `“${name}” saved — POS applies ${dt(rule.starts_at)} – ${dt(rule.ends_at, true)}`, `“${name}”已保存`) });
      }
      onSaved(); setStep("form"); setValue(""); setAck(false); loadSide();
    } catch (e) { toast.push({ tone: "danger", title: L("ตั้งราคาไม่สำเร็จ", "Failed to save price", "定价失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  };
  const setRuleStatus = async (r: Rule, status: string) => {
    const res = await fetch("/api/admin/pricing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_rule", rule: { ...r, status } }) });
    const j = await res.json(); if (!res.ok) { toast.push({ tone: "danger", title: j.error }); return; }
    toast.push({ tone: "ok", title: status === "cancelled" ? L("ยกเลิกราคานี้แล้ว — หน้าร้านกลับไปใช้ราคาปกติ", "Cancelled — POS back to list price", "已取消") : status === "paused" ? L("หยุดชั่วคราวแล้ว", "Paused", "已暂停") : L("ใช้ต่อแล้ว", "Resumed", "已恢复") });
    onSaved(); loadSide();
  };

  // กราฟช่วงราคา: ราคาปกติตามเวลา (จากประวัติ) · ราคาโปรช่วงที่มี · ราคาขายจริงเฉลี่ยรายเดือน
  const chart = useMemo(() => {
    const target = chosen[0]; if (!target?.pos_id) return [];
    const evs = events.filter((e) => e.kind === "list_price" && (e.after as { sku?: string } | null)?.sku === target.sku).sort((a, b) => +new Date(a.at) - +new Date(b.at));
    const start = new Date(Date.now() - 365 * 86400_000);
    const pts: { t: number; d: string; list: number | null; promo: number | null; sold: number | null }[] = [];
    const listAt = (t: number) => { let p = evs.length ? n(evs[0].before?.price as number) : n(posMap.get(target.pos_id!)?.price); for (const e of evs) if (+new Date(e.at) <= t) p = n(e.after?.price as number); return p; };
    const ruleEvs = events.filter((e) => e.kind === "rule_create" && Array.isArray((e.after as { product_ids?: string[] } | null)?.product_ids) && ((e.after as { product_ids: string[] }).product_ids).includes(target.pos_id!));
    for (let t = +start; t <= Date.now() + 30 * 86400_000; t += 7 * 86400_000) {
      const lp = listAt(t);
      const active = ruleEvs.map((e) => e.after as unknown as Rule).filter((r) => +new Date(r.starts_at) <= t && t < +new Date(r.ends_at));
      const promo = active.length ? Math.min(...active.map((r) => ruleValue(r.mode, Number(r.value), lp, r.rounding) ?? lp)) : null;
      pts.push({ t, d: new Date(t + 7 * 3600_000).toISOString().slice(0, 10), list: lp || null, promo, sold: null });
    }
    for (const [m, u, a] of monthly) { const t = +new Date(`${m}-15T12:00:00+07:00`); const near = pts.reduce((b, p) => (Math.abs(p.t - t) < Math.abs(b.t - t) ? p : b), pts[0]); if (near && n(u)) near.sold = Math.round(n(a) / n(u)); }
    return pts;
  }, [events, chosen, monthly, posMap]);

  const priceTypes = PRICE_TYPE();
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-black/35 flex justify-end" onClick={busy ? undefined : onClose}>
      {/* แผงด้านขวา — ตารางสินค้ายังเห็นอยู่ด้านซ้าย */}
      <div className="w-full sm:w-[min(880px,92vw)] h-full bg-surface border-l border-line shadow-pop flex flex-col overflow-hidden drawer-in" onClick={(e) => e.stopPropagation()}>
        {/* หัว */}
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-line">
          <span className="w-11 h-11 rounded-xl overflow-hidden border border-line shrink-0"><SkuImage sku={chosen[0]?.sku ?? skus[0]?.sku} src={chosen[0]?.image_url} iconSize={16} className="w-full h-full" /></span>
          <div className="min-w-0 mr-auto">
            <p className="font-semibold leading-tight truncate" translate="no">{title}</p>
            <p className="text-[11.5px] text-muted">{group?.mode === "bulk" ? L(`ตั้งราคาหลายรายการ · ${skus.length} SKU`, `Bulk pricing · ${skus.length} SKUs`, `批量定价 · ${skus.length} 个 SKU`) : skus.length > 1 ? L(`สินค้านี้มี ${skus.length} SKU ย่อย (สี/รุ่นย่อย)`, `${skus.length} variant SKUs (colour/variant)`, `${skus.length} 个子 SKU`) : L("1 SKU", "1 SKU", "1 个 SKU")}</p>
          </div>
          <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 text-[12.5px]">
            {([["set", <Tag key="a" size={13} />, L("ตั้งราคา", "Set price", "定价")], ["history", <History key="b" size={13} />, L("ประวัติ & เทมเพลต", "History & templates", "历史与模板")], ["chart", <LineIcon key="c" size={13} />, L("กราฟราคา", "Price chart", "价格图")]] as const).map(([k, icon, lb]) => (
              <button key={k} onClick={() => setView(k)} className={`h-8 px-3 rounded-[10px] inline-flex items-center gap-1.5 ${view === k ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{icon}<span className="hidden sm:inline">{lb}</span></button>
            ))}
          </div>
          <button onClick={onClose} disabled={busy} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2"><X size={18} /></button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-5 space-y-4">
          {/* ① SKU */}
          {!group ? <div className="h-24 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : (
            <section className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13px] font-semibold flex items-center gap-1.5 mr-auto"><Layers size={14} className="text-muted" />{L("ใช้กับ SKU ไหน", "Apply to which SKUs", "应用于哪些 SKU")}
                  {group.mode === "name" ? <span className="text-[10.5px] font-normal px-1.5 py-0.5 rounded-md bg-warn/12 text-warn" title={L("Dataverse ยังไม่ได้จัดกลุ่มสินค้า — ระบบจับจากชื่อ (ตัดสี/ความจุ) ตรวจก่อนเลือก", "Dataverse hasn't grouped products yet — matched by name", "Dataverse 尚未分组 — 按名称匹配")}>{L("จับกลุ่มจากชื่อ", "matched by name", "按名称分组")}</span> : null}
                </p>
                {skus.filter((s) => s.pos_id).length > 1 ? <>
                  <button onClick={() => setSel(new Set(skus.filter((s) => s.pos_id).map((s) => s.pos_id!)))} className="h-7 px-2.5 rounded-lg border border-line text-[11.5px] hover:border-brand/50">{L("เลือกทุก SKU", "All SKUs", "全部 SKU")}</button>
                  <button onClick={() => { const me = skus.find((s) => s.is_me); setSel(new Set(me?.pos_id ? [me.pos_id] : [])); }} className="h-7 px-2.5 rounded-lg border border-line text-[11.5px] hover:border-brand/50">{L("เฉพาะตัวนี้", "Only this", "仅此项")}</button>
                </> : null}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {skus.map((s) => {
                  const p = s.pos_id ? posMap.get(s.pos_id) : null, on = !!s.pos_id && sel.has(s.pos_id);
                  return (
                    <label key={s.key} className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 ${!s.pos_id ? "border-dashed border-line opacity-60" : on ? "border-brand bg-brand/[0.05]" : "border-line hover:border-ink/30 cursor-pointer"}`}>
                      <input type="checkbox" disabled={!s.pos_id} checked={on} onChange={() => { const x = new Set(sel); if (on) x.delete(s.pos_id!); else x.add(s.pos_id!); setSel(x); }} className="accent-[rgb(var(--c-brand))]" />
                      <span className="w-10 h-10 rounded-lg overflow-hidden border border-line shrink-0"><SkuImage sku={s.sku} src={s.image_url} iconSize={14} className="w-full h-full" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] leading-snug line-clamp-2" translate="no">{s.name}</span>
                        <span className="block text-[11px] tnum">{!s.pos_id ? <span className="text-muted">{L("ยังไม่อยู่ใน POS", "Not in POS", "未导入 POS")}</span>
                          : <>{n(p?.current_price ?? s.price) ? <b>{formatTHB(n(p?.current_price ?? s.price), false)}</b> : <span className="text-warn">{L("ยังไม่มีราคา", "No price", "无价格")}</span>}{p?.rule_name ? <span className="ml-1 text-danger text-[10.5px]">· {p.rule_name}</span> : null}</>}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {skus.some((s) => !s.pos_id) ? <p className="text-[11px] text-muted flex items-center gap-1.5"><Info size={12} />{L("SKU ที่ยังไม่อยู่ใน POS ตั้งราคาไม่ได้ — ", "SKUs not in POS can't be priced — ", "未导入 POS 的 SKU 无法定价 — ")}<Link href="/admin/catalog-sync" className="text-brand">{L("นำเข้าจากคลังกลาง", "import from central warehouse", "从中央仓库导入")}</Link></p> : null}
            </section>
          )}

          {view === "set" ? (step === "form" ? (
            <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] gap-4">
              <section className="space-y-4">
                {/* ② แบบราคา */}
                <div className="grid grid-cols-2 gap-2">
                  {([["promo", L("ราคาโปร / ช่วงเวลา", "Promo / period price", "促销/时段价"), L("มีวันเริ่ม–สิ้นสุด · เลือกสาขาได้ · หมดเวลากลับราคาปกติเอง", "Start–end dates · pick branches · reverts automatically", "有起止日期 · 可选门店 · 到期自动恢复"), perms.period],
                    ["list", L("ราคาปกติ (ถาวร)", "List price (permanent)", "标价（长期）"), L("ราคาฐานทุกสาขา จนกว่าจะเปลี่ยน", "Base price everywhere until changed", "所有门店的基础价"), perms.list]] as const).map(([k, t, d, ok]) => (
                    <button key={k} disabled={!ok} onClick={() => { setKind(k); if (k === "list" && mode === "percent") setMode("price"); }} className={`text-left rounded-2xl border p-3 transition disabled:opacity-40 ${kind === k ? "border-brand bg-brand/[0.06] ring-2 ring-brand/15" : "border-line hover:border-ink/30"}`}>
                      <p className="text-[13px] font-semibold">{t}</p><p className="text-[11.5px] text-muted mt-0.5">{d}</p>
                      {!ok ? <p className="text-[10.5px] text-warn mt-1">{L("ไม่มีสิทธิ์ หรือยังไม่เปิดโหมดแก้ไข", "No permission or edit mode off", "无权限或未开启编辑")}</p> : null}
                    </button>
                  ))}
                </div>

                {kind === "promo" ? (
                  <div className="space-y-3">
                    {tpls.length ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11.5px] text-muted inline-flex items-center gap-1"><Sparkles size={12} />{L("ใช้จากครั้งก่อน:", "From before:", "沿用：")}</span>
                        {tpls.slice(0, 6).map((t) => <button key={t.id} onClick={() => useTemplate(t)} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] hover:border-brand/50 hover:text-brand" title={`${t.mode === "percent" ? `-${t.value}%` : t.mode === "amount" ? `-฿${t.value}` : `฿${t.value}`} · ${t.days} ${L("วัน", "days", "天")}`}>{t.name}</button>)}
                        <button onClick={() => setView("history")} className="text-[11.5px] text-brand">{L("ดูทั้งหมด →", "All →", "全部 →")}</button>
                      </div>
                    ) : null}
                    <label className="block"><span className="text-[12px] text-muted">{L("ชื่อราคานี้ (เห็นในรายงานและประวัติ)", "Price name (shown in reports/history)", "价格名称")}</span>
                      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("เช่น Payday ธ.ค. / ลดล้างสต๊อก / เปิดตัว", "e.g. December Payday / clearance / launch", "如：12 月发薪日")} className="mt-1 w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13.5px] outline-none focus:border-brand/60" /></label>
                    <div className="flex flex-wrap gap-1.5">{(Object.keys(priceTypes) as PriceType[]).map((t) => <button key={t} onClick={() => setPtype(t)} className={`h-7 px-2.5 rounded-full text-[11.5px] border ${ptype === t ? `${priceTypes[t].cls} border-transparent font-semibold` : "border-line text-muted hover:text-ink"}`}>{priceTypes[t].label}</button>)}</div>
                  </div>
                ) : null}

                {/* ราคา */}
                <div className="space-y-2">
                  <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 text-[12.5px]">
                    {([["price", L("ราคาใหม่ ฿", "New price ฿", "新价 ฿")], ["amount", L("ลดเป็นบาท", "Minus ฿", "减 ฿")], ["percent", L("ลด %", "Minus %", "减 %")]] as const).map(([m, lb]) => (
                      <button key={m} onClick={() => setMode(m)} className={`h-8 px-3 rounded-[10px] ${mode === m ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{lb}</button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="number" inputMode="decimal" min={0} value={value} onChange={(e) => setValue(e.target.value)} placeholder={mode === "percent" ? "10" : "0"} className="w-44 h-12 rounded-xl border border-line bg-surface px-3 text-[22px] font-semibold tnum outline-none focus:border-brand/60" />
                    <span className="text-[13px] text-muted">{mode === "percent" ? "%" : "฿"}</span>
                    {kind === "promo" ? <select value={rounding} onChange={(e) => setRounding(e.target.value as Rounding)} className="ml-auto h-9 rounded-xl border border-line bg-surface px-2 text-[12px]">{(Object.keys(ROUNDING()) as Rounding[]).map((r) => <option key={r} value={r}>{ROUNDING()[r]}</option>)}</select> : null}
                  </div>
                </div>

                {kind === "promo" ? (<>
                  {/* วันที่ */}
                  <div className="space-y-2">
                    <p className="text-[12px] text-muted flex items-center gap-1.5"><CalendarRange size={13} />{L("ช่วงเวลาที่ใช้ราคานี้", "When this price applies", "适用时间")}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[13px] tnum" /><span className="text-muted">–</span>
                      <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[13px] tnum" />
                      {([[L("ถึงสิ้นเดือน", "To month end", "至月底"), () => { setFrom(today()); setTo(monthEnd(today())); }], [L("7 วัน", "7 days", "7 天"), () => { setFrom(today()); setTo(addDays(today(), 6)); }], [L("30 วัน", "30 days", "30 天"), () => { setFrom(today()); setTo(addDays(today(), 29)); }],
                        [L("เดือนหน้า", "Next month", "下月"), () => { const s = addDays(monthEnd(today()), 1); setFrom(s); setTo(monthEnd(s)); }]] as const).map(([lb, fn]) => <button key={lb} onClick={fn} className="h-7 px-2.5 rounded-full border border-line text-[11.5px] hover:border-brand/50">{lb}</button>)}
                    </div>
                    {to < from ? <p className="text-[11.5px] text-danger">{L("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม", "End must be on/after start", "结束日期不能早于开始")}</p> : null}
                  </div>
                  {/* สาขา */}
                  <div className="space-y-2">
                    <p className="text-[12px] text-muted flex items-center gap-1.5"><Store size={13} />{L("สาขา", "Branches", "门店")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => setAllBranches(true)} className={`h-8 px-3 rounded-lg border text-[12px] ${allBranches ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}>{L("ทุกสาขา", "All branches", "所有门店")}</button>
                      <button onClick={() => setAllBranches(false)} className={`h-8 px-3 rounded-lg border text-[12px] ${!allBranches ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}>{L(`เลือกสาขา${brSel.length ? ` (${brSel.length})` : ""}`, `Choose${brSel.length ? ` (${brSel.length})` : ""}`, `选择${brSel.length ? `（${brSel.length}）` : ""}`)}</button>
                    </div>
                    {!allBranches ? (
                      <div className="rounded-xl border border-line p-2 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input value={brQ} onChange={(e) => setBrQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branch", "搜索门店")} className="flex-1 min-w-[140px] h-8 rounded-lg border border-line bg-surface px-2 text-[12px]" />
                          <button onClick={() => setBrSel(branches.filter(sellsBrand).map((b) => b.id))} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px] hover:border-brand/50">{L("สาขาที่ขายแบรนด์นี้", "Branches selling this brand", "售此品牌的门店")}</button>
                          <button onClick={() => setBrSel([])} className="h-8 px-2.5 rounded-lg text-[11.5px] text-muted">{L("ล้าง", "Clear", "清除")}</button>
                        </div>
                        <div className="max-h-44 overflow-auto grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                          {brList.map((b) => <label key={b.id} className="flex items-center gap-2 text-[12px] py-1 cursor-pointer"><input type="checkbox" checked={brSel.includes(b.id)} onChange={() => setBrSel((x) => (x.includes(b.id) ? x.filter((y) => y !== b.id) : [...x, b.id]))} className="accent-[rgb(var(--c-brand))]" />
                            <span className="truncate" translate="no">{bName(b)}</span><span className="text-[10.5px] text-muted font-mono">{b.code}</span>{sellsBrand(b) ? <span className="text-[10px] text-ok">●</span> : null}</label>)}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </>) : null}

                <label className="block"><span className="text-[12px] text-muted">{kind === "list" ? L("เหตุผลที่เปลี่ยนราคา (จำเป็น · เก็บในประวัติ)", "Reason (required · logged)", "改价原因（必填）") : L("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注（选填）")}</span>
                  <input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full h-9 rounded-xl border border-line bg-surface px-3 text-[13px] outline-none focus:border-brand/60" /></label>
              </section>

              {/* ตัวอย่างราคา */}
              <aside className="rounded-2xl border border-line bg-surface2/50 p-3.5 space-y-2 self-start lg:sticky lg:top-0">
                <p className="text-[12.5px] font-semibold">{L("ตัวอย่างราคาใหม่", "Preview", "预览")}</p>
                {!chosen.length ? <p className="text-[12px] text-muted">{L("เลือก SKU ที่อยู่ใน POS อย่างน้อย 1 ตัว", "Pick at least one SKU in POS", "请至少选择一个 POS SKU")}</p> : preview.map((x) => (
                  <div key={x.s.key} className="rounded-xl bg-surface border border-line p-2.5">
                    <p className="text-[11.5px] leading-snug line-clamp-1" translate="no">{x.s.name}</p>
                    <div className="flex items-baseline gap-2 mt-0.5 tnum">
                      <span className="text-[12px] text-muted line-through">{x.list ? formatTHB(x.list, false) : "—"}</span>
                      <span className="text-[18px] font-bold">{x.next != null ? formatTHB(x.next, false) : "—"}</span>
                      {x.next != null && x.list ? <span className={`text-[11px] ${x.next < x.list ? "text-danger" : "text-ok"}`}>{x.next < x.list ? "" : "+"}{(((x.next - x.list) / x.list) * 100).toFixed(1)}%</span> : null}
                    </div>
                    <p className="text-[10.5px] text-muted">{x.ref ? L(`อ้างอิง ${formatTHB(x.ref, false)}`, `ref ${formatTHB(x.ref, false)}`, `参考 ${formatTHB(x.ref, false)}`) : ""}{perms.cost && x.cost != null && x.next ? ` · GP ${(((x.next / 1.07 - x.cost) / (x.next / 1.07)) * 100).toFixed(1)}%` : ""}</p>
                    {x.warn.map((w) => <p key={w} className="text-[11px] text-warn flex items-center gap-1"><AlertTriangle size={11} />{w}</p>)}
                  </div>
                ))}
                <button disabled={missing || blocked} onClick={() => { setStep("confirm"); setAck(false); }} className="w-full h-11 rounded-xl bg-ink text-surface text-[13.5px] font-semibold disabled:opacity-40">{L("ตรวจสอบก่อนบันทึก →", "Review before saving →", "保存前检查 →")}</button>
                {missing && chosen.length ? <p className="text-[11px] text-muted">{kind === "promo" ? L("กรอกชื่อ ราคา วันที่ และสาขาให้ครบ", "Fill name, price, dates and branches", "请填写名称、价格、日期和门店") : L("กรอกราคาและเหตุผล", "Enter price and reason", "请输入价格和原因")}</p> : null}
              </aside>
            </div>
          ) : (
            /* ③ ยืนยัน */
            <section className="max-w-2xl mx-auto space-y-3">
              <div className="rounded-2xl border border-brand/30 bg-brand/[0.04] p-4 space-y-2">
                <p className="text-[15px] font-semibold flex items-center gap-2"><CheckCircle2 size={17} className="text-brand" />{L("ยืนยันการตั้งราคา", "Confirm price change", "确认定价")}</p>
                <p className="text-[13px] leading-relaxed">
                  {kind === "list" ? L(`เปลี่ยน “ราคาปกติ” ของ ${chosen.length} SKU — มีผลทุกสาขาทันทีและถาวรจนกว่าจะเปลี่ยนอีกครั้ง`, `Change the list price of ${chosen.length} SKU — live in all branches immediately`, `修改 ${chosen.length} 个 SKU 的标价 — 立即在所有门店生效`)
                    : L(`ตั้ง “${name}” (${priceTypes[ptype].label}) ให้ ${chosen.length} SKU · ${allBranches ? "ทุกสาขา" : `${brSel.length} สาขา`} · ${dt(bkkStart(from))} – ${dt(bkkEndExclusive(to), true)} — หน้าร้านใช้อัตโนมัติตามช่วงเวลา หมดแล้วกลับราคาปกติ`,
                      `Set “${name}” for ${chosen.length} SKU · ${allBranches ? "all branches" : `${brSel.length} branches`} · ${dt(bkkStart(from))} – ${dt(bkkEndExclusive(to), true)} — POS applies automatically, then reverts`,
                      `为 ${chosen.length} 个 SKU 设置“${name}” · ${allBranches ? "所有门店" : `${brSel.length} 家门店`} · ${dt(bkkStart(from))} – ${dt(bkkEndExclusive(to), true)}`)}
                </p>
                <table className="w-full text-[12.5px]"><tbody className="divide-y divide-line/60">{preview.map((x) => (
                  <tr key={x.s.key}><td className="py-1.5" translate="no">{x.s.name}</td><td className="py-1.5 text-right tnum text-muted">{x.list ? formatTHB(x.list, false) : "—"}</td><td className="py-1.5 text-right tnum font-semibold">→ {formatTHB(x.next ?? 0, false)}</td>
                    <td className="py-1.5 pl-2 text-[11px] text-warn">{x.warn.join(" · ")}</td></tr>
                ))}</tbody></table>
                {!allBranches && kind === "promo" ? <p className="text-[11.5px] text-muted" translate="no">{branches.filter((b) => brSel.includes(b.id)).map(bName).join(" · ")}</p> : null}
                {reason ? <p className="text-[12px] text-muted">{L("เหตุผล/หมายเหตุ", "Reason/note", "原因/备注")}: {reason}</p> : null}
              </div>
              {preview.some((x) => x.warn.length) ? <p className="text-[12px] text-warn flex items-center gap-1.5"><AlertTriangle size={14} />{L("มีคำเตือน — ตรวจให้แน่ใจก่อนยืนยัน", "There are warnings — double-check before confirming", "有警告 — 请确认")}</p> : null}
              <label className="flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />{L("ตรวจแล้ว ถูกต้อง — บันทึกและเก็บประวัติการตั้งราคานี้", "Checked — save and log this change", "已确认 — 保存并记录")}</label>
              <div className="flex items-center gap-2">
                <button onClick={() => setStep("form")} disabled={busy} className="h-10 px-4 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5"><ChevronLeft size={15} />{L("กลับไปแก้", "Back", "返回")}</button>
                <button onClick={() => void submit()} disabled={!ack || busy} className="ml-auto h-10 px-5 rounded-xl bg-brand text-brandInk text-[13.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}{L("ยืนยันตั้งราคา", "Confirm", "确认定价")}</button>
              </div>
            </section>
          )) : null}

          {/* ราคาโปรที่ใช้อยู่ / กำลังจะเริ่ม */}
          {view === "set" && step === "form" && rules.length ? (
            <section className="rounded-2xl border border-line p-3.5">
              <p className="text-[12.5px] font-semibold mb-2">{L("ราคาโปรที่ใช้อยู่ / รอเริ่ม", "Active / upcoming promos", "进行中/即将开始的促销")}</p>
              <div className="space-y-1.5">{rules.map((r) => {
                const live = +new Date(r.starts_at) <= Date.now();
                return (
                  <div key={r.id} className="flex flex-wrap items-center gap-2 text-[12.5px] rounded-xl bg-surface2/50 px-3 py-2">
                    <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md ${PRICE_TYPE()[r.price_type]?.cls ?? ""}`}>{PRICE_TYPE()[r.price_type]?.label}</span>
                    <span className="font-medium">{r.name}</span>
                    <span className="tnum text-muted">{r.mode === "percent" ? `-${r.value}%` : r.mode === "amount" ? `-฿${formatInt(r.value)}` : formatTHB(r.value, false)}</span>
                    <span className="text-muted text-[11.5px]">{dt(r.starts_at)} – {dt(r.ends_at, true)} · {r.branch_ids.length ? L(`${r.branch_ids.length} สาขา`, `${r.branch_ids.length} branches`, `${r.branch_ids.length} 家门店`) : L("ทุกสาขา", "all branches", "所有门店")}{r.scope !== "sku" ? ` · ${r.scope === "brand" ? L("ทั้งแบรนด์", "whole brand", "整个品牌") : L("ทั้งหมวด", "whole category", "整个类别")}` : ""}</span>
                    <span className={`text-[10.5px] ${r.status === "paused" ? "text-warn" : live ? "text-ok" : "text-muted"}`}>{r.status === "paused" ? L("หยุดอยู่", "paused", "已暂停") : live ? L("กำลังใช้", "live", "生效中") : L("รอเริ่ม", "upcoming", "待开始")}</span>
                    {perms.period ? <span className="ml-auto inline-flex gap-1">
                      {r.status === "paused" ? <button onClick={() => void setRuleStatus(r, "active")} title={L("ใช้ต่อ", "Resume", "恢复")} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:border-ok/50"><Play size={12} /></button>
                        : <button onClick={() => void setRuleStatus(r, "paused")} title={L("หยุดชั่วคราว", "Pause", "暂停")} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:border-warn/50"><Pause size={12} /></button>}
                      <button onClick={() => { if (confirm(L(`ยกเลิก “${r.name}”? หน้าร้านจะกลับไปใช้ราคาปกติทันที`, `Cancel “${r.name}”? POS reverts to list price now`, `取消“${r.name}”？`))) void setRuleStatus(r, "cancelled"); }} title={L("ยกเลิก", "Cancel", "取消")} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:border-danger/50 hover:text-danger"><Ban size={12} /></button>
                    </span> : null}
                  </div>
                );
              })}</div>
            </section>
          ) : null}

          {view === "history" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="rounded-2xl border border-line p-3.5">
                <p className="text-[12.5px] font-semibold mb-1 flex items-center gap-1.5"><Wand2 size={14} className="text-muted" />{L("เทมเพลต — โปรที่เคยตั้ง", "Templates — past promos", "模板 — 以往促销")}</p>
                <p className="text-[11.5px] text-muted mb-2">{L("กด “ใช้อีกครั้ง” = กรอกให้ครบ วันเริ่มวันนี้ ระยะเท่าเดิม แก้ได้ก่อนยืนยัน", "“Use again” fills the form — starts today, same length, editable", "“再次使用” 自动填写 — 今天开始，时长相同")}</p>
                <div className="space-y-1.5 max-h-[52vh] overflow-auto">{tpls.map((t) => (
                  <div key={t.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
                    <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium truncate">{t.name}</span>
                      <span className="block text-[11px] text-muted">{PRICE_TYPE()[t.price_type]?.label} · {t.mode === "percent" ? `-${t.value}%` : t.mode === "amount" ? `-฿${formatInt(t.value)}` : formatTHB(t.value, false)} · {t.days} {L("วัน", "days", "天")} · {t.branch_ids.length ? L(`${t.branch_ids.length} สาขา`, `${t.branch_ids.length} br.`, `${t.branch_ids.length} 店`) : L("ทุกสาขา", "all", "全部")} · {dt(t.starts_at)}</span></span>
                    <button disabled={!perms.period} onClick={() => useTemplate(t)} className="h-8 px-3 rounded-lg border border-line text-[11.5px] hover:border-brand/50 hover:text-brand disabled:opacity-40">{L("ใช้อีกครั้ง", "Use again", "再次使用")}</button>
                  </div>
                ))}{!tpls.length ? <p className="text-[12px] text-muted text-center py-6">{L("ยังไม่เคยตั้งราคาโปร", "No past promos", "暂无以往促销")}</p> : null}</div>
              </section>
              <section className="rounded-2xl border border-line p-3.5">
                <p className="text-[12.5px] font-semibold mb-2 flex items-center gap-1.5"><History size={14} className="text-muted" />{L("ประวัติราคา SKU ที่เลือก", "Price history of selected SKUs", "所选 SKU 的价格历史")}</p>
                <div className="space-y-1.5 max-h-[52vh] overflow-auto">{events.map((e) => {
                  const a = (e.after ?? {}) as Record<string, unknown>, b = (e.before ?? {}) as Record<string, unknown>;
                  const who = e.actor_id ? names[e.actor_id] : null;
                  const when = new Date(e.at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
                  return (
                    <div key={`${e.id}`} className="rounded-xl bg-surface2/50 px-3 py-2 text-[12px]">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{e.kind === "list_price" ? L("ราคาปกติ", "List price", "标价") : e.kind === "rule_create" ? L("ตั้งราคาโปร", "Promo created", "新建促销") : e.kind === "rule_status" ? L("เปลี่ยนสถานะโปร", "Promo status", "促销状态") : e.kind === "rule_update" ? L("แก้ราคาโปร", "Promo edited", "修改促销") : e.kind}</span>
                        <span className="text-muted text-[11px] ml-auto">{when}{who ? ` · ${who}` : ""}</span>
                      </div>
                      {e.kind === "list_price" ? <div className="flex items-center gap-2 tnum"><span className="text-muted">{a.sku as string}</span><span className="text-muted line-through">{formatTHB(n(b.price as number), false)}</span><span className="font-semibold">→ {formatTHB(n(a.price as number), false)}</span>
                        {perms.list && n(b.price as number) > 0 ? <button onClick={() => restoreList(n(b.price as number))} className="ml-auto text-[11px] text-brand inline-flex items-center gap-1"><RotateCcw size={11} />{L(`นำ ${formatTHB(n(b.price as number), false)} กลับมา`, `Restore ${formatTHB(n(b.price as number), false)}`, `恢复 ${formatTHB(n(b.price as number), false)}`)}</button> : null}</div>
                        : <p className="text-muted">{(a.name as string) ?? ""}{a.mode ? ` · ${a.mode === "percent" ? `-${a.value}%` : a.mode === "amount" ? `-฿${a.value}` : `฿${a.value}`}` : ""}{a.status ? ` · ${a.status}` : ""}{a.starts_at ? ` · ${dt(a.starts_at as string)} – ${dt(a.ends_at as string, true)}` : ""}</p>}
                    </div>
                  );
                })}{!events.length ? <p className="text-[12px] text-muted text-center py-6">{L("ยังไม่มีประวัติ", "No history yet", "暂无历史")}</p> : null}</div>
              </section>
            </div>
          ) : null}

          {view === "chart" ? (
            <section className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold">{L("กราฟช่วงราคา 12 เดือน", "Price range — 12 months", "12 个月价格区间")}{chosen[0] ? <span className="font-normal text-muted text-[12px]"> · <span translate="no">{chosen[0].name}</span></span> : null}</p>
              <p className="text-[11.5px] text-muted mb-2">{L("ราคาปกติ (เส้นทึบ) · ราคาโปรช่วงที่มี (เส้นแดง) · ราคาที่ขายได้จริงเฉลี่ยรายเดือน (จุดเขียว)", "List price (solid) · promo price (red) · actual average sold price per month (green)", "标价（实线）· 促销价（红）· 每月实售均价（绿）")}</p>
              {chart.length ? (
                <div className="h-[300px]">
                  <ResponsiveContainer>
                    <LineChart data={chart} margin={{ left: 0, right: 8, top: 6 }}>
                      <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
                      <XAxis dataKey="d" tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(s: string) => new Date(`${s}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { month: "short", year: "2-digit" })} minTickGap={30} />
                      <YAxis tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(x: number) => `฿${formatInt(x)}`} width={64} domain={["auto", "auto"]} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 }} formatter={(x: number, k: string) => [formatTHB(x, false), k === "list" ? L("ราคาปกติ", "List", "标价") : k === "promo" ? L("ราคาโปร", "Promo", "促销") : L("ขายจริงเฉลี่ย", "Avg sold", "实售均价")]} />
                      <Legend formatter={(k: string) => (k === "list" ? L("ราคาปกติ", "List", "标价") : k === "promo" ? L("ราคาโปร", "Promo", "促销") : L("ขายจริงเฉลี่ย", "Avg sold", "实售均价"))} wrapperStyle={{ fontSize: 11 }} />
                      <Line type="stepAfter" dataKey="list" stroke="rgb(var(--c-ink))" strokeWidth={2} dot={false} connectNulls />
                      <Line type="stepAfter" dataKey="promo" stroke="#EF4444" strokeWidth={2} dot={false} connectNulls={false} />
                      <Line type="monotone" dataKey="sold" stroke="#10B981" strokeWidth={0} dot={{ r: 4, fill: "#10B981" }} connectNulls={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="text-sm text-muted text-center py-10">{L("เลือก SKU ที่อยู่ใน POS เพื่อดูกราฟ", "Pick a SKU in POS to see the chart", "请选择 POS SKU")}</p>}
            </section>
          ) : null}
        </div>
        <div className="px-5 py-2 border-t border-line text-[11px] text-muted flex items-center gap-1.5"><Download size={11} className="opacity-0" />{L("ทุกการตั้งราคาถูกบันทึก (ใคร · เมื่อไร · ก่อน→หลัง · เหตุผล) ดูย้อนหลังได้ที่แท็บประวัติ", "Every change is logged (who · when · before→after · reason)", "所有改价都会记录（谁·何时·前→后·原因）")}</div>
      </div>
    </div>,
    document.body,
  );
}
