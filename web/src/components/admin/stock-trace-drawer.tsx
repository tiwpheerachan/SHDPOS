"use client";
// =====================================================================
// ตามรอยสต๊อก — แผงขวา (ลากขยายได้) เชื่อมกัน 3 ระดับ กดไปมาได้ + ย้อนกลับ
//   สาขา  → สินค้าทุกตัว: จำนวน · พร้อมขาย · SN · รับเข้าครั้งแรก/ล่าสุด · ออกล่าสุด · อายุ (SN = วันรับ · ไม่มี SN = FIFO)
//   สินค้า → อยู่สาขาไหน (ยังอยู่ / ออกหมดแล้ว) · เข้า/ออก/ขาย/โอนออก · ล็อตคงเหลือ+อายุ · SN ทุกตัว (รวมขายแล้ว)
//   SN    → เส้นทางรายชิ้น: ปรับตาม JST / โอนออก / รับเข้า / ขาย / คืน พร้อมเวลา สาขา เอกสาร
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { X, ArrowLeft, Loader2, Store, Package, ScanLine, Search, ChevronDown, ChevronRight, ArrowDownLeft, ArrowUpRight, ShoppingCart, RotateCcw, RefreshCw, CircleDot, AlertTriangle, BookOpen, Download } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt, formatTHB } from "@/lib/money";
import { useDrawerWidth } from "@/components/admin/drawer-resize";
import { SkuImage } from "@/components/sku-image";
import { useMoveTypes } from "@/components/admin/stock-insights";
import { DocLink } from "@/components/admin/doc-link";
import { downloadExcel, stampFilename } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

export type TraceTarget = { kind: "branch"; id: string; label?: string } | { kind: "product"; id: string; label?: string } | { kind: "serial"; sn: string };
type Layer = { at: string; qty: number; type: string; ref_no: string | null; age_days: number | null };
type Ser = { serial_no: string; status: string; received_at: string | null; age_days: number | null; branch_code?: string; sold_at?: string | null; order_no?: string | null };

function useLoad<T>(url: string | null) {
  const [d, setD] = useState<T | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    if (!url) return; let alive = true; setD(null); setErr("");
    void fetch(url, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error || r.statusText); if (alive) setD(j); }).catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, [url]);
  return { d, err };
}

export function StockTraceDrawer({ target, onClose, onLedger }: { target: TraceTarget; onClose: () => void; onLedger?: (f: { product?: { id: string; label: string }; branch?: string }) => void }) {
  const { L } = useI18n();
  const dw = useDrawerWidth("stock-trace", 980, 560);
  const [stack, setStack] = useState<TraceTarget[]>([target]);
  const tk = JSON.stringify(target);
  useEffect(() => setStack([target]), [tk]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = stack[stack.length - 1];
  const go = (t: TraceTarget) => setStack((s) => [...s, t]);
  const [snq, setSnq] = useState("");
  const crumb = (t: TraceTarget) => t.kind === "serial" ? `SN ${t.sn}` : t.label ?? (t.kind === "branch" ? L("สาขา", "Branch", "门店") : L("สินค้า", "Product", "商品"));
  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div data-guide="stock-trace-drawer" className="relative h-full bg-bg shadow-2xl flex flex-col" style={dw.style}>
        {dw.handle}
        <div className="px-5 py-3 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-2">
          {stack.length > 1 ? <button onClick={() => setStack((s) => s.slice(0, -1))} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15" title={L("ย้อนกลับ", "Back", "返回")}><ArrowLeft size={16} /></button> : null}
          {cur.kind === "branch" ? <Store size={17} /> : cur.kind === "product" ? <Package size={17} /> : <ScanLine size={17} />}
          <div className="min-w-0 mr-auto">
            <p className="text-[15px] font-semibold truncate">{L("ตามรอยสต๊อก", "Stock trace", "库存追溯")} · {crumb(cur)}</p>
            <p className="text-[11px] text-white/70 truncate">{stack.map(crumb).join("  ›  ")}</p>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (snq.trim()) { go({ kind: "serial", sn: snq.trim().toUpperCase() }); setSnq(""); } }} className="relative hidden sm:block">
            <ScanLine size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/60" />
            <input value={snq} onChange={(e) => setSnq(e.target.value)} placeholder={L("สแกน / พิมพ์ SN", "Scan / type SN", "扫描SN")} className="h-8 w-44 pl-8 pr-2 rounded-lg bg-white/15 placeholder:text-white/60 text-[12px] outline-none focus:bg-white/25" />
          </form>
          {dw.maxButton}
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15"><X size={17} /></button>
        </div>
        <div className="flex-1 overflow-auto p-5">
          {cur.kind === "branch" ? <BranchView key={cur.id} id={cur.id} go={go} onLedger={onLedger} />
            : cur.kind === "product" ? <ProductView key={cur.id} id={cur.id} go={go} onLedger={onLedger} />
            : <SerialView key={cur.sn} sn={cur.sn} go={go} />}
        </div>
      </div>
    </div>
  );
}

const fmt = (iso: string | null | undefined, th: boolean, time = false) => (iso ? new Date(iso).toLocaleString(th ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "—");
function Age({ d }: { d: number | null }) {
  const { L } = useI18n();
  if (d == null) return <span className="text-muted">—</span>;
  const tone = d >= 180 ? "bg-danger/12 text-danger" : d >= 90 ? "bg-warn/15 text-warn" : d >= 30 ? "bg-aqua text-brand" : "bg-ok/12 text-ok";
  return <span className={`px-1.5 py-0.5 rounded-full text-[11px] tnum ${tone}`}>{L(`${formatInt(d)} วัน`, `${formatInt(d)} d`, `${formatInt(d)}天`)}</span>;
}
function SnStatus({ s }: { s: string }) {
  const { L } = useI18n();
  const m: Record<string, [string, string]> = { in_stock: [L("อยู่ในคลัง", "In stock", "在库"), "bg-ok/12 text-ok"], sold: [L("ขายแล้ว", "Sold", "已售"), "bg-surface2 text-muted"], defective: [L("ชำรุด/พักตรวจ", "Defective", "损坏"), "bg-danger/12 text-danger"],
    transferred: [L("โอนออก/ระหว่างทาง", "Transferred", "已调出"), "bg-sky-100 text-sky-800"], returned: [L("รับคืน", "Returned", "已退"), "bg-warn/15 text-warn"], reserved: [L("จองแล้ว", "Reserved", "已预留"), "bg-lavender text-[#4B3A8C]"] };
  const [t, c] = m[s] ?? [s, "bg-surface2 text-muted"];
  return <span className={`px-1.5 py-0.5 rounded-full text-[11px] whitespace-nowrap ${c}`}>{t}</span>;
}
function Stat({ label, value, tone = "" }: { label: string; value: React.ReactNode; tone?: string }) {
  return <div className="rounded-xl border border-line bg-surface px-3 py-2"><p className="text-[11px] text-muted">{label}</p><p className={`text-[17px] font-bold tnum leading-tight ${tone}`}>{value}</p></div>;
}
function Layers({ layers }: { layers: Layer[] }) {
  const { L, locale } = useI18n(); const T = useMoveTypes();
  if (!layers.length) return <p className="text-[12px] text-muted">{L("ไม่มีของเหลือ", "Nothing left", "无余量")}</p>;
  return (
    <div className="space-y-1">
      <p className="text-[11.5px] text-muted">{L("ของที่เหลืออยู่ มาจากการรับเข้าเมื่อไร (เข้าก่อน-ออกก่อน)", "Where the remaining units came from (first-in, first-out)", "剩余库存来源（先进先出）")}</p>
      {layers.map((x, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-[12px] rounded-lg bg-surface2/60 px-2.5 py-1.5">
          <span className="tnum font-semibold w-16 text-right">{formatInt(x.qty)} {L("ชิ้น", "pcs", "件")}</span>
          <span className="text-muted">{L("รับเข้า", "received", "入库")} {fmt(x.at, locale === "th", true)}</span>
          <span className="px-1.5 rounded-full text-[10.5px] text-white" style={{ background: T[x.type]?.color ?? "#94A3B8" }}>{x.type === "serial" ? `SN ${x.ref_no}` : T[x.type]?.label ?? x.type}</span>
          {x.ref_no && x.type !== "serial" ? <DocLink no={x.ref_no} /> : null}
          <span className="ml-auto"><Age d={x.age_days} /></span>
        </div>))}
    </div>
  );
}

type BRow = { product_id: string; sku: string; name: string; image_url: string | null; track_serial: boolean; on_hand: number; available: number; reserved: number; quarantine: number; held: number; transit: number; value: number | null;
  first_in: string | null; last_in: string | null; last_out: string | null; qty_in: number; qty_out: number; sold: number; sold_recent: number; transferred_out: number; oldest_days: number | null; avg_age_days: number | null; serials: Ser[]; layers: Layer[] };
function BranchView({ id, go, onLedger }: { id: string; go: (t: TraceTarget) => void; onLedger?: (f: { product?: { id: string; label: string }; branch?: string }) => void }) {
  const { L, locale } = useI18n();
  const { d, err } = useLoad<{ branch: { code: string; name: string; name_th: string | null } | null; rows: BRow[] }>(`/api/admin/stock-report?kind=branch_detail&branch=${id}`);
  const [q, setQ] = useState(""), [f, setF] = useState<"has" | "all" | "sn" | "old" | "gone">("has"), [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => (d?.rows ?? []).filter((r) => {
    const t = q.trim().toLowerCase(); if (t && !`${r.sku} ${r.name} ${r.serials.map((s) => s.serial_no).join(" ")}`.toLowerCase().includes(t)) return false;
    return f === "all" ? true : f === "has" ? r.on_hand !== 0 : f === "sn" ? r.track_serial : f === "old" ? (r.oldest_days ?? 0) >= 30 && r.on_hand > 0 : r.on_hand === 0;
  }), [d, q, f]);
  if (err) return <p className="text-sm text-danger">{err}</p>;
  if (!d) return <p className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></p>;
  const all = d.rows, has = all.filter((r) => r.on_hand !== 0);
  const chip = (v: typeof f, t: string, n: number) => <button onClick={() => setF(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${f === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t} <span className="tnum">{n}</span></button>;
  const xlsBranch = () => downloadExcel(stampFilename(`stock-${d.branch?.code ?? "branch"}`), [{ key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "available", label: L("พร้อมขาย", "Available", "可售") },
          { key: "sn", label: L("SN ในสาขา", "Serials here", "本店SN"), map: (r: BRow) => r.serials.map((s) => s.serial_no).join(", ") }, { key: "first_in", label: L("รับเข้าครั้งแรก", "First in", "首次入库"), map: (r: BRow) => fmt(r.first_in, true) }, { key: "last_in", label: L("รับเข้าล่าสุด", "Last in", "最近入库"), map: (r: BRow) => fmt(r.last_in, true) },
          { key: "last_out", label: L("ออกล่าสุด", "Last out", "最近出库"), map: (r: BRow) => fmt(r.last_out, true) }, { key: "oldest_days", label: L("อายุเก่าสุด (วัน)", "Oldest (days)", "最久") }, { key: "avg_age_days", label: L("อายุเฉลี่ย (วัน)", "Avg age (days)", "平均") }, { key: "sold", label: L("ขาย", "Sold", "售") }, { key: "transferred_out", label: L("โอนออก", "Transferred out", "调出") }], rows);
  return (
    <div className="space-y-3">
      <div><p className="text-[16px] font-semibold">{d.branch?.code} · {d.branch?.name_th || d.branch?.name}</p></div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <Stat label={L("สินค้าที่มีของ (SKU)", "SKUs in stock", "有货SKU")} value={formatInt(has.length)} />
        <Stat label={L("คงเหลือ (ชิ้น)", "On hand", "在库")} value={formatInt(has.reduce((s, r) => s + r.on_hand, 0))} />
        <Stat label={L("พร้อมขาย", "Available", "可售")} value={formatInt(has.reduce((s, r) => s + r.available, 0))} tone="text-ok" />
        <Stat label={L("SN ในคลัง", "Serials here", "在库SN")} value={formatInt(all.reduce((s, r) => s + r.serials.length, 0))} />
        <Stat label={L("ค้างนาน ≥ 30 วัน", "Aged ≥ 30 days", "≥30天")} value={formatInt(has.filter((r) => (r.oldest_days ?? 0) >= 30).length)} tone="text-warn" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสินค้า / SKU / SN", "Search product / SKU / SN", "搜索")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{chip("has", L("มีของ", "In stock", "有货"), has.length)}{chip("sn", L("มี SN", "Serialized", "有SN"), all.filter((r) => r.track_serial).length)}{chip("old", L("ค้างนาน", "Aged", "滞留"), has.filter((r) => (r.oldest_days ?? 0) >= 30).length)}{chip("gone", L("ออกหมดแล้ว", "Gone", "已出完"), all.filter((r) => r.on_hand === 0).length)}{chip("all", L("ทั้งหมด", "All", "全部"), all.length)}</div>
        <button onClick={xlsBranch}
          className="ml-auto h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5"><Download size={13} />Excel</button>
        <OpenInSheetButton size="sm" from={xlsBranch} disabled={!rows.length} title={`${L("สต๊อกสาขา", "Branch stock", "门店库存")} ${d.branch?.code ?? ""}`} />
        {onLedger ? <button onClick={() => onLedger({ branch: id })} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5"><BookOpen size={13} />{L("สมุดเข้า-ออกสาขานี้", "Branch ledger", "本店流水")}</button> : null}
      </div>
      <div className="rounded-2xl border border-line bg-surface overflow-x-auto"><div className="min-w-[900px]">
        <div className="grid grid-cols-[24px_minmax(220px,1.6fr)_70px_70px_60px_100px_100px_100px_80px] gap-2 px-3 py-2 bg-brand text-white text-[11px] font-semibold whitespace-nowrap">
          <span /><span>{L("สินค้า", "Product", "商品")}</span><span className="text-right">{L("คงเหลือ", "On hand", "在库")}</span><span className="text-right">{L("พร้อมขาย", "Avail.", "可售")}</span><span className="text-right">SN</span>
          <span>{L("รับเข้าครั้งแรก", "First in", "首次入库")}</span><span>{L("รับเข้าล่าสุด", "Last in", "最近入库")}</span><span>{L("ออกล่าสุด", "Last out", "最近出库")}</span><span>{L("อายุเก่าสุด", "Oldest", "最久")}</span>
        </div>
        <div className="divide-y divide-line/70">{rows.map((r) => { const isOpen = open === r.product_id; const snGap = r.track_serial && r.serials.length !== r.on_hand; return (
          <div key={r.product_id}>
            <button onClick={() => setOpen(isOpen ? null : r.product_id)} className="w-full grid grid-cols-[24px_minmax(220px,1.6fr)_70px_70px_60px_100px_100px_100px_80px] gap-2 px-3 py-2 items-center text-left text-[12.5px] hover:bg-surface2/60">
              {isOpen ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
              <span className="flex items-center gap-2 min-w-0"><span className="h-8 w-8 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={12} /></span>
                <span className="min-w-0"><span className="block truncate" translate="no">{r.name}</span><span className="block text-[10.5px] font-mono text-muted truncate">{r.sku}</span></span></span>
              <span className="text-right tnum font-semibold">{formatInt(r.on_hand)}</span><span className="text-right tnum text-ok">{formatInt(r.available)}</span>
              <span className={`text-right tnum ${snGap ? "text-warn" : ""}`} title={snGap ? L("จำนวน SN ไม่เท่ายอดคงเหลือ", "Serial count ≠ on hand", "SN数≠库存") : undefined}>{r.track_serial ? <>{formatInt(r.serials.length)}{snGap ? " ⚠" : ""}</> : "—"}</span>
              <span className="text-muted text-[11.5px]">{fmt(r.first_in, locale === "th")}</span><span className="text-muted text-[11.5px]">{fmt(r.last_in, locale === "th")}</span><span className="text-muted text-[11.5px]">{fmt(r.last_out, locale === "th")}</span>
              <span>{r.on_hand > 0 ? <Age d={r.oldest_days} /> : <span className="text-muted text-[11px]">{L("ออกหมด", "gone", "已出完")}</span>}</span>
            </button>
            {isOpen ? (
              <div className="px-4 pb-4 pt-1 bg-surface2/30 space-y-3">
                <div className="flex flex-wrap gap-2 text-[11.5px]">
                  {[[L("รับเข้าทั้งหมด", "Total in", "总入"), `+${formatInt(r.qty_in)}`], [L("ออกทั้งหมด", "Total out", "总出"), `−${formatInt(r.qty_out)}`], [L("ขาย (สุทธิคืน)", "Sold (net)", "净售"), formatInt(r.sold)], [L("ขาย 30 วัน", "Sold 30d", "30天售"), formatInt(r.sold_recent)], [L("โอนออก", "Transferred out", "调出"), formatInt(r.transferred_out)], [L("จอง", "Reserved", "预留"), formatInt(r.reserved)], [L("พักตรวจ", "Quarantine", "待检"), formatInt(r.quarantine)], [L("กันไว้", "Held", "锁定"), formatInt(r.held)], [L("อายุเฉลี่ย", "Avg age", "平均库龄"), r.avg_age_days != null ? L(`${r.avg_age_days} วัน`, `${r.avg_age_days} d`, `${r.avg_age_days}天`) : "—"]].map(([a, b]) =>
                    <span key={a} className="px-2 py-1 rounded-lg bg-surface border border-line"><span className="text-muted">{a}</span> <b className="tnum">{b}</b></span>)}
                </div>
                {snGap ? <p className="text-[11.5px] text-warn flex items-center gap-1"><AlertTriangle size={12} />{L(`สินค้านี้ติดตาม SN แต่มี SN ในคลัง ${r.serials.length} ตัว ขณะที่ยอดคงเหลือ ${formatInt(r.on_hand)} ชิ้น — ควรกด "ปรับยอดจาก OW" หรือนับสต๊อกเพื่อให้ SN ครบ`, `Serialized product: ${r.serials.length} serials vs ${formatInt(r.on_hand)} on hand — reconcile or count`, `SN数与库存不符`)}</p> : null}
                {r.serials.length ? <div>
                  <p className="text-[11.5px] text-muted mb-1">{L(`SN ที่อยู่ในสาขานี้ (${r.serials.length}) — กดเพื่อดูเส้นทาง`, `Serials at this branch (${r.serials.length}) — click for journey`, `本店SN（点击查看轨迹）`)}</p>
                  <div className="flex flex-wrap gap-1.5">{r.serials.map((s) => (
                    <button key={s.serial_no} onClick={() => go({ kind: "serial", sn: s.serial_no })} className="h-7 px-2 rounded-lg border border-line bg-surface text-[11.5px] inline-flex items-center gap-1.5 hover:border-brand">
                      <span className="font-mono">{s.serial_no}</span><SnStatus s={s.status} /><Age d={s.age_days} /></button>))}</div>
                </div> : null}
                {!r.track_serial || !r.serials.length ? <Layers layers={r.layers} /> : null}
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => go({ kind: "product", id: r.product_id, label: r.sku })} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] inline-flex items-center gap-1.5"><Package size={13} />{L("สินค้านี้อยู่สาขาไหนบ้าง", "Where else is this product", "此商品所在门店")}</button>
                  {onLedger ? <button onClick={() => onLedger({ product: { id: r.product_id, label: `${r.sku} · ${r.name}` }, branch: id })} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1.5"><BookOpen size={13} />{L("ประวัติเข้า-ออกที่สาขานี้", "In/out history here", "本店进出记录")}</button> : null}
                </div>
              </div>) : null}
          </div>); })}
          {!rows.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มีรายการ", "Nothing here", "无")}</p> : null}
        </div>
      </div></div>
    </div>
  );
}

type PBranch = { branch_id: string; code: string; name: string; on_hand: number; present: boolean; available: number; quarantine: number; reserved: number; first_in: string | null; last_in: string | null; last_out: string | null;
  qty_in: number; qty_out: number; sold: number; transferred_out: number; received: number; oldest_days: number | null; layers: Layer[]; serials_here: number };
function ProductView({ id, go, onLedger }: { id: string; go: (t: TraceTarget) => void; onLedger?: (f: { product?: { id: string; label: string }; branch?: string }) => void }) {
  const { L, locale } = useI18n();
  const { d, err } = useLoad<{ product: { id: string; sku: string; name_th: string; image_url: string | null; track_serial: boolean; cost: number | null; price: number } | null; branches: PBranch[]; serials: (Ser & { branch_id: string | null })[]; totals: { on_hand: number; branches_present: number; branches_ever: number } }>(`/api/admin/stock-report?kind=product_detail&product=${id}`);
  const [open, setOpen] = useState<string | null>(null), [sf, setSf] = useState("in_stock"), [sq, setSq] = useState("");
  if (err) return <p className="text-sm text-danger">{err}</p>;
  if (!d) return <p className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></p>;
  const p = d.product;
  const sers = d.serials.filter((s) => (sf === "all" || s.status === sf) && (!sq.trim() || s.serial_no.toLowerCase().includes(sq.trim().toLowerCase())));
  const statusCount = (st: string) => d.serials.filter((s) => s.status === st).length;
  const xlsSerials = () => downloadExcel(stampFilename(`stock-${p?.sku ?? "product"}`), [{ key: "serial_no", label: "SN" }, { key: "status", label: L("สถานะ", "Status", "状态") }, { key: "branch_code", label: L("สาขา", "Branch", "门店") }, { key: "received_at", label: L("รับเข้า", "Received", "入库"), map: (s: Ser) => fmt(s.received_at, true, true) }, { key: "age_days", label: L("อายุ (วัน)", "Age (days)", "库龄") }, { key: "sold_at", label: L("ขายเมื่อ", "Sold at", "售出"), map: (s: Ser) => fmt(s.sold_at, true, true) }, { key: "order_no", label: L("บิล", "Bill", "单号") }], d.serials);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="h-14 w-14 rounded-xl overflow-hidden bg-surface2 shrink-0"><SkuImage sku={p?.sku} src={p?.image_url} className="h-full w-full" iconSize={20} /></span>
        <div className="min-w-0"><p className="text-[16px] font-semibold truncate" translate="no">{p?.name_th}</p><p className="text-[12px] font-mono text-muted">{p?.sku}{p?.track_serial ? <span className="ml-2 font-sans px-1.5 rounded-full bg-brand/10 text-brand">{L("ติดตาม SN", "Serialized", "SN管理")}</span> : null}</p></div>
        <button onClick={xlsSerials}
          className="ml-auto h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5" title={L("ดาวน์โหลดรายการ SN ทั้งหมด", "Download all serials", "下载SN")}><Download size={13} />{L("Excel SN", "Serials Excel", "SN Excel")}</button>
        <OpenInSheetButton size="sm" from={xlsSerials} disabled={!d.serials?.length} title={`SN ${p?.sku ?? ""}`} />
        {onLedger && p ? <button onClick={() => onLedger({ product: { id: p.id, label: `${p.sku} · ${p.name_th}` } })} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5"><BookOpen size={13} />{L("สมุดเข้า-ออกทุกสาขา", "Ledger, all branches", "全部流水")}</button> : null}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label={L("คงเหลือรวม", "Total on hand", "总库存")} value={formatInt(d.totals.on_hand)} />
        <Stat label={L("อยู่ที่ (สาขา)", "Present at", "所在门店")} value={formatInt(d.totals.branches_present)} tone="text-ok" />
        <Stat label={L("เคยอยู่ (สาขา)", "Ever at", "曾在门店")} value={formatInt(d.totals.branches_ever)} />
        <Stat label={L("SN ในคลัง / ทั้งหมด", "Serials in stock / all", "在库SN/全部")} value={`${formatInt(statusCount("in_stock"))} / ${formatInt(d.serials.length)}`} />
      </div>

      <section className="rounded-2xl border border-line bg-surface overflow-hidden">
        <p className="px-4 py-2.5 text-[13.5px] font-semibold border-b border-line">{L("อยู่สาขาไหนบ้าง (ทั้งที่ยังอยู่ และที่ออกไปแล้ว)", "Where it is — and where it has been", "所在与曾在门店")}</p>
        <div className="overflow-x-auto"><div className="min-w-[880px]">
        <div className="grid grid-cols-[24px_minmax(170px,1.3fr)_96px_70px_70px_100px_100px_60px_70px_70px] gap-2 px-3 py-2 bg-brand text-white text-[11px] font-semibold whitespace-nowrap">
          <span /><span>{L("สาขา", "Branch", "门店")}</span><span>{L("สถานะ", "Status", "状态")}</span><span className="text-right">{L("คงเหลือ", "On hand", "在库")}</span><span className="text-right">{L("พร้อมขาย", "Avail.", "可售")}</span>
          <span>{L("รับเข้าครั้งแรก", "First in", "首次入库")}</span><span>{L("ออกล่าสุด", "Last out", "最近出库")}</span><span className="text-right">{L("ขาย", "Sold", "售出")}</span><span className="text-right">{L("โอนออก", "Transf. out", "调出")}</span><span>{L("อายุ", "Age", "库龄")}</span>
        </div>
        <div className="divide-y divide-line/70">{d.branches.map((b) => { const isOpen = open === b.branch_id; return (
          <div key={b.branch_id}>
            <button onClick={() => setOpen(isOpen ? null : b.branch_id)} className="w-full grid grid-cols-[24px_minmax(170px,1.3fr)_96px_70px_70px_100px_100px_60px_70px_70px] gap-2 px-3 py-2 items-center text-left text-[12.5px] hover:bg-surface2/60">
              {isOpen ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
              <span className="min-w-0 overflow-hidden"><span className="block font-semibold truncate">{b.code}</span><span className="block text-[11px] text-muted truncate" title={b.name}>{b.name}</span></span>
              <span>{b.present ? <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-ok/12 text-ok">{L("ยังอยู่", "Present", "在库")}</span> : <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-surface2 text-muted">{L("ออกหมดแล้ว", "All out", "已出完")}</span>}</span>
              <span className="text-right tnum font-semibold">{formatInt(b.on_hand)}</span><span className="text-right tnum text-ok">{formatInt(b.available)}</span>
              <span className="text-[11.5px] text-muted whitespace-nowrap">{fmt(b.first_in, locale === "th")}</span><span className="text-[11.5px] text-muted whitespace-nowrap">{fmt(b.last_out, locale === "th")}</span>
              <span className="text-right tnum">{formatInt(b.sold)}</span><span className="text-right tnum">{formatInt(b.transferred_out)}</span><span>{b.present ? <Age d={b.oldest_days} /> : "—"}</span>
            </button>
            {isOpen ? <div className="px-4 pb-4 pt-1 bg-surface2/30 space-y-3">
              <div className="flex flex-wrap gap-2 text-[11.5px]">{[[L("รับเข้าทั้งหมด", "Total in", "总入"), `+${formatInt(b.qty_in)}`], [L("จากการรับ/รับโอน", "Received / transferred in", "收货/调入"), formatInt(b.received)], [L("ออกทั้งหมด", "Total out", "总出"), `−${formatInt(b.qty_out)}`], [L("รับเข้าล่าสุด", "Last in", "最近入库"), fmt(b.last_in, locale === "th", true)], [L("จอง", "Reserved", "预留"), formatInt(b.reserved)], [L("พักตรวจ", "Quarantine", "待检"), formatInt(b.quarantine)]].map(([a, v]) =>
                <span key={a} className="px-2 py-1 rounded-lg bg-surface border border-line"><span className="text-muted">{a}</span> <b className="tnum">{v}</b></span>)}</div>
              {b.present ? <Layers layers={b.layers} /> : null}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => go({ kind: "branch", id: b.branch_id, label: b.code })} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] inline-flex items-center gap-1.5"><Store size={13} />{L("ดูสต๊อกทั้งหมดของสาขานี้", "All stock at this branch", "本店全部库存")}</button>
                {onLedger && p ? <button onClick={() => onLedger({ product: { id: p.id, label: `${p.sku} · ${p.name_th}` }, branch: b.branch_id })} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1.5"><BookOpen size={13} />{L("ประวัติเข้า-ออกที่สาขานี้", "In/out history here", "本店进出记录")}</button> : null}
              </div>
            </div> : null}
          </div>); })}
          {!d.branches.length ? <p className="py-8 text-center text-sm text-muted">{L("ยังไม่เคยมีสต๊อกในสาขาใด", "Never stocked at any branch", "从未有库存")}</p> : null}
        </div>
        </div></div>
      </section>

      {d.serials.length ? <section className="rounded-2xl border border-line bg-surface overflow-hidden">
        <div className="px-4 py-2.5 border-b border-line flex flex-wrap items-center gap-2">
          <p className="text-[13.5px] font-semibold mr-auto">{L(`SN ทุกตัว (${d.serials.length}) — กดเพื่อดูเส้นทาง`, `All serials (${d.serials.length}) — click for journey`, `全部SN`)}</p>
          <input value={sq} onChange={(e) => setSq(e.target.value)} placeholder={L("ค้นหา SN", "Search SN", "搜索SN")} className="h-8 w-40 rounded-lg border border-line bg-surface px-2 text-[12px]" />
          <select value={sf} onChange={(e) => setSf(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12px]">
            <option value="all">{L("ทุกสถานะ", "All", "全部")} ({d.serials.length})</option>
            {["in_stock", "sold", "defective", "transferred", "returned", "reserved"].map((st) => statusCount(st) ? <option key={st} value={st}>{st} ({statusCount(st)})</option> : null)}
          </select>
        </div>
        <div className="max-h-[360px] overflow-auto divide-y divide-line/60 [&>button]:min-w-[760px]">{sers.map((s) => (
          <div role="button" tabIndex={0} key={s.serial_no} onClick={() => go({ kind: "serial", sn: s.serial_no })} className="cursor-pointer w-full grid grid-cols-[minmax(150px,1fr)_120px_90px_120px_70px_minmax(120px,1fr)] gap-2 px-4 py-1.5 items-center text-left text-[12px] hover:bg-surface2/60">
            <span className="font-mono">{s.serial_no}</span><SnStatus s={s.status} /><span className="font-semibold">{s.branch_code || "—"}</span>
            <span className="text-muted">{L("รับ", "in", "入")} {fmt(s.received_at, locale === "th")}</span><span><Age d={s.age_days} /></span>
            <span className="text-muted truncate inline-flex items-center gap-1">{s.status === "sold" ? <>{L("ขาย", "sold", "售")} {fmt(s.sold_at, locale === "th")} · <DocLink no={s.order_no} table="orders" /></> : null}</span>
          </div>))}</div>
      </section> : null}
      {p?.cost != null ? <p className="text-[11.5px] text-muted">{L("ต้นทุน", "Cost", "成本")} {formatTHB(Number(p.cost), false)} · {L("มูลค่าคงเหลือ", "Stock value", "库存价值")} {formatTHB(Number(p.cost) * d.totals.on_hand, false)}</p> : null}
    </div>
  );
}

function SerialView({ sn, go }: { sn: string; go: (t: TraceTarget) => void }) {
  const { L, locale } = useI18n();
  const { d, err } = useLoad<{ serial: { serial_no: string; status: string; branch_id: string | null; branch_code: string; received_at: string | null; sold_at: string | null; product_id: string; age_days: number | null; products: { sku: string; name_th: string } | null } | null;
    events: { at: string; kind: string; branch_id: string | null; branch_code: string; ref: string | null; detail: string }[] }>(`/api/admin/stock-report?kind=serial&sn=${encodeURIComponent(sn)}`);
  if (err) return <p className="text-sm text-danger">{err}</p>;
  if (!d) return <p className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></p>;
  if (!d.serial) return <p className="py-12 text-center text-sm text-muted">{L(`ไม่พบ SN “${sn}” ในระบบ (หรืออยู่นอกสาขาที่คุณดูแล)`, `Serial “${sn}” not found (or outside your branches)`, `未找到SN`)}</p>;
  const s = d.serial;
  const K: Record<string, [string, React.ReactNode, string]> = {
    in: [L("รับเข้าสาขา", "Received at branch", "入库"), <ArrowDownLeft key="i" size={14} />, "bg-ok text-white"], out: [L("ส่งออกจากสาขา", "Left branch", "出库"), <ArrowUpRight key="o" size={14} />, "bg-[#8E7CC3] text-white"],
    sale: [L("ขาย", "Sold", "售出"), <ShoppingCart key="s" size={14} />, "bg-[#E26D5A] text-white"], return: [L("รับคืน", "Returned", "退货"), <RotateCcw key="r" size={14} />, "bg-warn text-white"], void: [L("ยกเลิกบิล", "Bill voided", "作废"), <RotateCcw key="v" size={14} />, "bg-warn text-white"],
    sync: [L("ยืนยัน/ปรับตามคลังกลาง (JST)", "Synced with JST", "与JST同步"), <RefreshCw key="y" size={13} />, "bg-[#D9A53B] text-white"], status: [L("เปลี่ยนสถานะ", "Status change", "状态变更"), <CircleDot key="c" size={13} />, "bg-surface2 text-muted"],
  };
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center gap-3">
        <span className="h-12 w-12 rounded-xl bg-brand/10 text-brand grid place-items-center"><ScanLine size={20} /></span>
        <div className="min-w-0 mr-auto"><p className="text-[16px] font-mono font-semibold">{s.serial_no}</p>
          <button onClick={() => go({ kind: "product", id: s.product_id, label: s.products?.sku })} className="text-[12.5px] text-brand hover:underline" translate="no">{s.products?.name_th} · {s.products?.sku}</button></div>
        <div className="flex flex-wrap items-center gap-2 text-[12px]"><SnStatus s={s.status} />
          {s.branch_id ? <button onClick={() => go({ kind: "branch", id: s.branch_id!, label: s.branch_code })} className="px-2 py-0.5 rounded-full border border-line hover:border-brand">{L("ที่", "at", "在")} <b>{s.branch_code}</b></button> : null}
          <span className="text-muted">{L("รับเข้า", "received", "入库")} {fmt(s.received_at, locale === "th", true)}</span><Age d={s.age_days} />
          {s.sold_at ? <span className="text-muted">{L("ขาย", "sold", "售出")} {fmt(s.sold_at, locale === "th", true)}</span> : null}</div>
      </div>
      <section className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-[13.5px] font-semibold mb-3">{L(`เส้นทางของชิ้นนี้ (${d.events.length} เหตุการณ์)`, `Journey of this unit (${d.events.length} events)`, `轨迹（${d.events.length}）`)}</p>
        <ol className="relative border-l-2 border-line ml-3 space-y-3">{d.events.map((e, i) => { const [t, icon, c] = K[e.kind] ?? K.status; return (
          <li key={i} className="ml-5">
            <span className={`absolute -left-[13px] h-6 w-6 rounded-full grid place-items-center ${c}`}>{icon}</span>
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <b>{t}</b>
              {e.branch_id ? <button onClick={() => go({ kind: "branch", id: e.branch_id!, label: e.branch_code })} className="px-1.5 rounded-full border border-line text-[11.5px] hover:border-brand">{e.branch_code}</button> : null}
              {e.ref ? <DocLink no={e.ref} table={e.kind === "sale" ? "orders" : null} /> : null}
              <span className="ml-auto text-[11.5px] text-muted tnum">{fmt(e.at, locale === "th", true)}</span>
            </div>
            {e.detail ? <p className="text-[11px] text-muted truncate" title={e.detail}>{e.detail}</p> : null}
          </li>); })}</ol>
        {!d.events.length ? <p className="text-[12px] text-muted">{L("ยังไม่มีบันทึกการเคลื่อนไหวของชิ้นนี้", "No recorded movements yet", "暂无记录")}</p> : null}
      </section>
    </div>
  );
}
