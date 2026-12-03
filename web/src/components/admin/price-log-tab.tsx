"use client";
// =====================================================================
// ประวัติราคา (ทั้งระบบ) — ทุกการเปลี่ยนราคาของทุกสินค้า: ราคาปกติ · ราคาล่วงหน้า/ยกเลิก · โปรสร้าง/แก้/เปลี่ยนสถานะ
//   ตัวชี้วัด (วันนี้/7 วัน/30 วัน/คน) · กรองประเภท · คน · ช่วงวันที่ · ค้นหา SKU/ชื่อ/ชื่อโปร · แยกรายวัน · โหลดเพิ่ม
//   ด้านล่าง: ชุดนำเข้าไฟล์ราคา (ย้อนกลับทั้งชุดได้) — ของเดิม PriceHistoryTab
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { History, Search, Tag, CalendarClock, Ban, Percent, Pencil, Power, Loader2, Package, FileUp, ArrowRight, User } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { PRICE_TYPE, type PriceType } from "@/lib/pricing/rules";

type Ev = { id: number; kind: string; product_ids: string[]; rule_id: string | null; batch_id: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; actor_id: string | null; at: string;
  products: { id: string; sku: string; name_th: string; brand_id: string | null }[]; product_count: number };
const KINDS = ["list_price", "list_schedule", "list_schedule_cancel", "rule_create", "rule_update", "rule_status"] as const;
type Kind = (typeof KINDS)[number];
const n = (x: unknown) => Number(x) || 0;

export function PriceLogTab({ batches }: { batches: React.ReactNode }) {
  const { L, locale } = useI18n();
  const [kinds, setKinds] = useState<Kind[]>([]), [actor, setActor] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState(""), [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [rows, setRows] = useState<Ev[] | null>(null), [names, setNames] = useState<Record<string, string>>({}), [bmap, setBmap] = useState<Record<string, { title: string; status: string }>>({});
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]), [next, setNext] = useState<number | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const qs = useCallback((before?: number | null) => new URLSearchParams({ view: "log", ...(kinds.length ? { kinds: kinds.join(",") } : {}), ...(actor ? { actor } : {}), ...(from ? { from: `${from}T00:00:00+07:00` } : {}), ...(to ? { to: `${to}T23:59:59+07:00` } : {}), ...(qd ? { q: qd } : {}), ...(before ? { before: String(before) } : {}) }), [kinds, actor, from, to, qd]);
  const load = useCallback(async (more = false) => {
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/admin/pricing?${qs(more ? next : null)}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error);
      setRows((cur) => (more ? [...(cur ?? []), ...j.events] : j.events)); setNames((x) => ({ ...x, ...j.names })); setBmap((x) => ({ ...x, ...j.batches })); setPeople(j.people ?? []); setNext(j.next);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }, [qs, next]);
  useEffect(() => { void load(false); }, [kinds, actor, from, to, qd]); // eslint-disable-line react-hooks/exhaustive-deps

  const KL: Record<Kind, { label: string; icon: React.ReactNode; cls: string }> = {
    list_price: { label: L("ราคาปกติ", "List price", "标价"), icon: <Tag size={13} />, cls: "bg-aqua text-brand" },
    list_schedule: { label: L("ตั้งราคาล่วงหน้า", "Scheduled", "预设"), icon: <CalendarClock size={13} />, cls: "bg-lavender text-[#4B3FB8]" },
    list_schedule_cancel: { label: L("ยกเลิกราคาล่วงหน้า", "Schedule cancelled", "取消预设"), icon: <Ban size={13} />, cls: "bg-surface2 text-muted" },
    rule_create: { label: L("สร้างโปร", "Promo created", "新建促销"), icon: <Percent size={13} />, cls: "bg-coral/20 text-[#4B3FB8]" },
    rule_update: { label: L("แก้โปร", "Promo edited", "修改促销"), icon: <Pencil size={13} />, cls: "bg-peach text-[#7A3B22]" },
    rule_status: { label: L("เปลี่ยนสถานะโปร", "Promo status", "促销状态"), icon: <Power size={13} />, cls: "bg-mint text-[#1F5E46]" },
  };
  const list = rows ?? [];
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const day = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 10);
  const stat = useMemo(() => ({ today: list.filter((e) => day(e.at) === today).length, d7: list.filter((e) => Date.now() - Date.parse(e.at) < 7 * 86400_000).length, d30: list.filter((e) => Date.now() - Date.parse(e.at) < 30 * 86400_000).length, who: new Set(list.map((e) => e.actor_id).filter(Boolean)).size }), [list, today]);
  const groups = useMemo(() => { const m = new Map<string, Ev[]>(); for (const e of list) { const d = day(e.at); m.set(d, [...(m.get(d) ?? []), e]); } return [...m.entries()]; }, [list]);
  const dLabel = (d: string) => d === today ? L("วันนี้", "Today", "今天") : new Date(`${d}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  const tm = (iso: string) => new Date(iso).toLocaleTimeString(locale === "th" ? "th-TH" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  const ruleText = (a: Record<string, unknown>) => {
    const v = a.mode === "percent" ? `-${a.value}%` : a.mode === "amount" ? `-฿${formatInt(n(a.value))}` : a.value != null ? formatTHB(n(a.value), false) : "";
    const t = a.price_type ? PRICE_TYPE()[a.price_type as PriceType]?.label : "";
    const dd = (x: unknown) => (x ? new Date(String(x)).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short" }) : "");
    return [a.name as string, t, v, a.starts_at ? `${dd(a.starts_at)}–${dd(a.ends_at)}` : "", Array.isArray(a.branch_ids) ? (a.branch_ids.length ? L(`${a.branch_ids.length} สาขา`, `${a.branch_ids.length} branches`, `${a.branch_ids.length} 家`) : L("ทุกสาขา", "all branches", "所有门店")) : ""].filter(Boolean).join(" · ");
  };
  const STATUS: Record<string, string> = { active: L("ใช้งาน", "active", "启用"), paused: L("หยุด", "paused", "暂停"), cancelled: L("ยกเลิก", "cancelled", "取消") };
  const T = (label: string, v: number, sub?: string) => <div className="rounded-2xl border border-line bg-surface px-3 py-2"><p className="text-[11px] text-muted">{label}</p><p className="text-[18px] font-bold tnum">{formatInt(v)}</p>{sub ? <p className="text-[10.5px] text-muted">{sub}</p> : null}</div>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {T(L("เปลี่ยนวันนี้", "Changes today", "今日变更"), stat.today)}{T(L("7 วันล่าสุด", "Last 7 days", "近 7 天"), stat.d7)}{T(L("30 วันล่าสุด", "Last 30 days", "近 30 天"), stat.d30)}{T(L("คนที่แก้ราคา", "People who changed prices", "改价人数"), stat.who, L("ในรายการที่แสดง", "in shown list", "显示范围内"))}
      </div>
      <div className="card p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setKinds([])} className={`h-7 px-2.5 rounded-full border text-[11.5px] ${!kinds.length ? "border-coral bg-coral/15 text-[#4B3FB8] font-semibold" : "border-line"}`}>{L("ทุกประเภท", "All types", "全部类型")}</button>
          {KINDS.map((k) => { const on = kinds.includes(k); return <button key={k} onClick={() => setKinds((x) => (on ? x.filter((y) => y !== k) : [...x, k]))} className={`h-7 px-2.5 rounded-full border text-[11.5px] inline-flex items-center gap-1 ${on ? "border-coral bg-coral/15 text-[#4B3FB8] font-semibold" : "border-line"}`}>{KL[k].icon}{KL[k].label}</button>; })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อสินค้า / ชื่อโปร / เหตุผล", "Search SKU / product / promo / reason", "搜索")} className="w-full h-8 pl-7 pr-2 rounded-lg border border-line bg-surface text-[12px]" /></div>
          <select value={actor} onChange={(e) => setActor(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]"><option value="">{L("ทุกคน", "Everyone", "所有人")}</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]" /><span className="text-muted">–</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]" />
          {kinds.length || actor || from || to || q ? <button onClick={() => { setKinds([]); setActor(""); setFrom(""); setTo(""); setQ(""); }} className="text-[11.5px] text-muted underline">{L("ล้างตัวกรอง", "Clear filters", "清除筛选")}</button> : null}
          {busy ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
        </div>
      </div>
      {err ? <p className="text-sm text-danger">{err}</p> : null}
      {rows === null ? <div className="card h-32 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : !list.length ? (
        <div className="card py-12 text-center text-sm text-muted"><History size={24} className="mx-auto mb-2 opacity-60" />{L("ไม่มีประวัติตามตัวกรอง", "No history matches", "无匹配记录")}</div>
      ) : (
        <div className="space-y-3">
          {groups.map(([d, evs]) => (
            <section key={d} className="card overflow-hidden">
              <p className="px-4 py-2 bg-gradient-to-r from-brand to-[#2B3F7A] text-white text-[12px] font-semibold flex items-center gap-2">{dLabel(d)}<span className="font-normal text-white/70">{L(`${evs.length} รายการ`, `${evs.length} changes`, `${evs.length} 条`)}</span></p>
              <div className="divide-y divide-line/70">{evs.map((e) => {
                const k = (KINDS as readonly string[]).includes(e.kind) ? (e.kind as Kind) : "list_price", a = e.after ?? {}, b = e.before ?? {};
                return (
                  <div key={e.id} className="px-4 py-2.5 grid grid-cols-[56px_minmax(0,1fr)] sm:grid-cols-[56px_150px_minmax(0,1fr)_minmax(0,1.1fr)_150px] gap-x-3 gap-y-1 items-start text-[12px]">
                    <span className="tnum text-muted pt-0.5">{tm(e.at)}</span>
                    <span><span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full ${KL[k].cls}`}>{KL[k].icon}{KL[k].label}</span></span>
                    <div className="min-w-0 col-span-2 sm:col-span-1">
                      {e.products.slice(0, 2).map((p) => <p key={p.id} className="truncate" translate="no"><span className="font-mono text-[11px] text-muted mr-1.5">{p.sku}</span>{p.name_th}</p>)}
                      {e.product_count > 2 ? <p className="text-[11px] text-muted"><Package size={11} className="inline mr-0.5" />{L(`+ อีก ${formatInt(e.product_count - 2)} สินค้า`, `+ ${formatInt(e.product_count - 2)} more`, `+ 另 ${formatInt(e.product_count - 2)}`)}</p> : null}
                    </div>
                    <div className="min-w-0 col-span-2 sm:col-span-1">
                      {k === "list_price" || k === "list_schedule" ? <p className="tnum"><span className="text-muted line-through">{formatTHB(n(b.price), false)}</span> <ArrowRight size={11} className="inline mx-0.5 text-muted" /> <b>{formatTHB(n(a.price), false)}</b>{n(b.price) > 0 ? <span className={`ml-1.5 text-[11px] ${n(a.price) < n(b.price) ? "text-danger" : "text-ok"}`}>{n(a.price) >= n(b.price) ? "+" : ""}{(((n(a.price) - n(b.price)) / n(b.price)) * 100).toFixed(1)}%</span> : <span className="ml-1.5 text-[11px] text-muted">{L("(ตั้งครั้งแรก)", "(first price)", "（首次定价）")}</span>}{k === "list_schedule" && a.effective_at ? <span className="block text-[11px] text-[#4B3FB8]">{L("มีผล", "effective", "生效")} {new Date(String(a.effective_at)).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span> : null}</p>
                        : k === "list_schedule_cancel" ? <p className="tnum text-muted">{L("ยกเลิกราคา", "Cancelled", "取消")} {formatTHB(n(b.price), false)}</p>
                        : k === "rule_status" ? <p><span className="text-muted">{STATUS[String(b.status)] ?? String(b.status ?? "")}</span> <ArrowRight size={11} className="inline mx-0.5 text-muted" /> <b>{STATUS[String(a.status)] ?? String(a.status ?? "")}</b>{a.name ? <span className="text-muted"> · {String(a.name)}</span> : null}</p>
                        : <p className="truncate" title={ruleText(a)}>{ruleText(a)}</p>}
                      {a.reason ? <p className="text-[11px] text-muted truncate" title={String(a.reason)}>{L("เหตุผล", "Reason", "原因")}: {String(a.reason)}</p> : null}
                      {e.batch_id && bmap[e.batch_id] ? <p className="text-[11px] text-muted"><FileUp size={11} className="inline mr-0.5" />{bmap[e.batch_id].title}{bmap[e.batch_id].status === "reverted" ? ` · ${L("ย้อนกลับแล้ว", "reverted", "已撤回")}` : ""}</p> : null}
                    </div>
                    <span className="text-[11.5px] text-muted truncate col-span-2 sm:col-span-1"><User size={11} className="inline mr-1" />{e.actor_id ? names[e.actor_id] ?? "—" : L("ระบบ", "System", "系统")}</span>
                  </div>);
              })}</div>
            </section>
          ))}
          {next ? <div className="text-center"><button onClick={() => void load(true)} disabled={busy} className="h-9 px-4 rounded-xl border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5">{busy ? <Loader2 size={13} className="animate-spin" /> : null}{L("โหลดเพิ่ม", "Load more", "加载更多")}</button></div> : null}
        </div>
      )}
      <div className="pt-2">
        <p className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><FileUp size={14} className="text-muted" />{L("ชุดนำเข้าไฟล์ราคา / ตาราง Excel (ย้อนกลับทั้งชุดได้)", "Imported batches (file / Excel sheet) — revertible", "导入批次（可整批撤回）")}</p>
        {batches}
      </div>
    </div>
  );
}
