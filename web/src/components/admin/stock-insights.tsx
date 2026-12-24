"use client";
// =====================================================================
// สต๊อก › ภาพรวม · รายสาขา · สมุดเข้า-ออก (ข้อมูลเซิร์ฟเวอร์ · สมุดครบทุกทาง 0133/0134)
//   ภาพรวม: 2 มุมมอง — รายการสินค้า (stock-products) · แดชบอร์ด (stock-dashboard)
//   รายสาขา: ตารางเทียบทุกสาขา (stock-branches) → กดสาขา = หน้าของสาขานั้น 2 มุมมองเหมือนภาพรวม
//   ทุกแท็บใช้ "สาขา" และ "สินค้า" ที่กำลังดูร่วมกัน (อยู่ใน URL ?tab=&view=&branch=&product=) · แผงสินค้าขวาเปิดได้จากทุกแท็บ
//   สมุดเข้า-ออก: ทุกรายการ เวลา/สาขา/สินค้า/ประเภท/จำนวน/ยอดหลังรายการ/เอกสาร/ผู้ทำ — กรองวันที่/ประเภท/ค้นหา · สินค้าเดียว = กราฟยอดคงเหลือ
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheck, ShieldAlert, Loader2, Download, Search, Package, Store, BookOpen, RefreshCw, Lightbulb, Calculator, ArrowLeft, LayoutDashboard, List, Route } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { type TraceTarget } from "@/components/admin/stock-trace-drawer";
import { DocLink } from "@/components/admin/doc-link";
import { StockFilterBar, type FilterChip } from "@/components/admin/stock-filter-bar";
import { matchProduct, matchStatus, PRODUCT_FILTER, useBuckets, useMoveTypes, useStatusMeta, type ProductFilter, type ProductRef, type Row } from "@/components/admin/stock-ui";
import type { StockProducts } from "@/lib/server/stock-products";
import { focusBranch } from "@/lib/stock-status";
import { PageViews } from "@/components/admin/page-views";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { lazyPanel, lazyView } from "@/components/ui/lazy-view";

// โหลดเมื่อเปิดใช้ (ไม่รวมในโค้ดก้อนแรกของหน้า)
const StockTraceDrawer = lazyPanel(() => import("@/components/admin/stock-trace-drawer").then((m) => m.StockTraceDrawer));
const StockProductDrawer = lazyPanel(() => import("@/components/admin/stock-product-drawer").then((m) => m.StockProductDrawer));
const StockDashboard = lazyView(() => import("@/components/admin/stock-dashboard").then((m) => m.StockDashboard));
const StockBranches = lazyView(() => import("@/components/admin/stock-branches").then((m) => m.StockBranches));
const StockProductList = lazyView(() => import("@/components/admin/stock-products").then((m) => m.StockProductList));
const FlowCharts = lazyView(() => import("@/components/admin/stock-charts").then((m) => m.FlowCharts));
const StockAdvice = lazyView(() => import("@/components/admin/stock-advice").then((m) => m.StockAdvice));
const StockSerials = lazyView(() => import("@/components/admin/stock-serials").then((m) => m.StockSerials));
const CostImportDrawer = lazyPanel(() => import("@/components/admin/cost-import-drawer").then((m) => m.CostImportDrawer));

type Daily = { day: string; qty_in: number; qty_out: number; by_type: Record<string, number>; closing_qty: number; closing_value: number | null };
export { useMoveTypes };
type Overview = { cost: boolean; days: number; kpi: Record<string, number>; daily: Daily[]; byType: Record<string, number>; integrity: { rows: number; mismatch: number; unknown: number } };
type LRow = { id: string; occurred_at: string; branch_id: string; product_id: string; sku: string; name: string; type: string; qty_delta: number; balance_after: number; ref_table: string | null; ref_no: string | null; employee_id: string | null; note: string | null; backfill: boolean };

const card = "rounded-2xl border border-line bg-surface";

// คำขอ GET เดียวกัน (url + รอบรีเฟรช) ภายใน 5 วิ ใช้ผลเดียวกัน — แท็บภาพรวมกับภาพนิ่งสำหรับแชร์เคยยิง overview ซ้ำ 2 ครั้ง
const RECENT = new Map<string, { at: number; p: Promise<unknown> }>();
function getJsonShared(url: string, tick: number): Promise<unknown> {
  const key = `${url}#${tick}`, now = Date.now();
  for (const [k, v] of RECENT) if (now - v.at > 5000) RECENT.delete(k);
  const hit = RECENT.get(key);
  if (hit) return hit.p;
  const p = fetch(url, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error || r.statusText); return j; });
  RECENT.set(key, { at: now, p });
  p.catch(() => RECENT.delete(key));
  return p;
}

function useJson<T>(url: string | null, tick: number) {
  const [d, setD] = useState<T | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!url) return; let alive = true; setBusy(true); setErr("");
    void getJsonShared(url, tick).then((j) => { if (alive) setD(j as T); })
      .catch((e) => alive && setErr(e instanceof Error ? e.message : String(e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [url, tick]);
  return { d, err, busy };
}

export function IntegrityBanner({ i, compact }: { i: Overview["integrity"]; compact?: boolean }) {
  const { L } = useI18n();
  const ok = i.mismatch === 0;
  if (compact && ok && !i.unknown) return <p data-guide="stock-integrity" className="px-1 text-[12px] text-muted flex items-center gap-1.5"><ShieldCheck size={14} className="text-ok" />{L(`สมุดเข้า-ออกตรงกับยอดคงเหลือครบ ${formatInt(i.rows)} รายการ`, `Ledger matches on-hand for all ${formatInt(i.rows)} rows`, `流水与库存全部一致（${formatInt(i.rows)}）`)}</p>;
  return (
    <div data-guide="stock-integrity" className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center gap-3 ${ok ? "border-ok/30 bg-ok/[0.08]" : "border-danger/40 bg-danger/[0.08]"}`}>
      {ok ? <ShieldCheck size={20} className="text-ok" /> : <ShieldAlert size={20} className="text-danger" />}
      <div className="min-w-0">
        <p className={`text-[13.5px] font-semibold ${ok ? "text-ok" : "text-danger"}`}>{ok ? L(`สมุดเข้า-ออกตรงกับยอดคงเหลือทุกรายการ (${formatInt(i.rows)}/${formatInt(i.rows)})`, `Ledger matches on-hand for every row (${formatInt(i.rows)}/${formatInt(i.rows)})`, `流水与库存全部一致`)
          : L(`สมุดไม่ตรงยอดคงเหลือ ${formatInt(i.mismatch)} จาก ${formatInt(i.rows)} รายการ`, `${formatInt(i.mismatch)} of ${formatInt(i.rows)} rows don't match the ledger`, `${formatInt(i.mismatch)} 行不一致`)}</p>
        <p className="text-[11.5px] text-muted">{L("ทุกการเปลี่ยนยอด (ขาย · คืน · รับ/ส่งโอน · ปรับตาม JST · นับ · ปรับยอด) ถูกบันทึกพร้อมเวลา เอกสาร และผู้ทำ — สืบย้อนได้ทุกชิ้น", "Every change (sale, return, transfers, JST sync, counts, adjustments) is recorded with time, document and person", "每次变动都有记录")}
          {i.unknown ? <b className="text-warn ml-1">{L(`· มี ${i.unknown} รายการไม่ระบุที่มา ควรตรวจ`, `· ${i.unknown} entries without a source — review`, `· ${i.unknown} 条无来源`)}</b> : null}</p>
      </div>
    </div>
  );
}

export function StockLedger({ branch, branchesById, initial, product, setProduct, tick }: { branch: string; branchesById: Map<string, string>; initial?: { type?: string }; product: ProductRef | null; setProduct: (p: ProductRef | null) => void; tick: number }) {
  const { L, locale } = useI18n();
  const T = useMoveTypes();
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(new Date(Date.now() + 7 * 3600_000 - 29 * 86400_000).toISOString().slice(0, 10)), [to, setTo] = useState(today);
  const [types, setTypes] = useState<string[]>(initial?.type ? [initial.type] : []), [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [page, setPage] = useState(0); const SIZE = 300;
  useEffect(() => setPage(0), [product, branch]);
  useEffect(() => { const t = setTimeout(() => { setQd(q); setPage(0); }, 300); return () => clearTimeout(t); }, [q]);
  const url = `/api/admin/stock-report?kind=ledger&limit=${SIZE}&offset=${page * SIZE}&from=${from}&to=${to}${branch ? `&branch=${branch}` : ""}${types.length ? `&types=${types.join(",")}` : ""}${product ? `&product=${product.id}` : ""}${qd ? `&q=${encodeURIComponent(qd)}` : ""}`;
  const { d, err, busy } = useJson<{ rows: LRow[]; total: number; employees: { id: string; first_name: string | null; last_name: string | null; nickname: string | null }[]; branches: { id: string; code: string }[] }>(url, tick);
  const daily = useJson<{ daily: Daily[] }>(product ? `/api/admin/stock-report?kind=daily&days=60&product=${product.id}${branch ? `&branch=${branch}` : ""}` : null, tick);
  const who = useCallback((id: string | null) => { const e = d?.employees.find((x) => x.id === id); return e ? e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ") : ""; }, [d]);
  const brCode = (id: string) => d?.branches.find((b) => b.id === id)?.code ?? branchesById.get(id) ?? "";
  const dt = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const exportXls = () => d && downloadExcel(stampFilename("stock-ledger"), [
    { key: "t", label: L("เวลา", "Time", "时间"), map: (r: LRow) => dt(r.occurred_at) }, { key: "b", label: L("สาขา", "Branch", "门店"), map: (r: LRow) => brCode(r.branch_id) },
    { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "type", label: L("ประเภท", "Type", "类型"), map: (r: LRow) => T[r.type]?.label ?? r.type },
    { key: "qty_delta", label: L("จำนวน", "Qty", "数量") }, { key: "balance_after", label: L("คงเหลือหลังรายการ", "Balance after", "结余") },
    { key: "ref_no", label: L("เอกสาร", "Document", "单据") }, { key: "who", label: L("ผู้ทำ", "By", "操作人"), map: (r: LRow) => who(r.employee_id) }, { key: "note", label: L("หมายเหตุ", "Note", "备注") }], d.rows);
  const pages = d ? Math.max(1, Math.ceil(Number(d.total) / SIZE)) : 1;
  const inp = "h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]";
  return (
    <div className="space-y-3">
      <div data-guide="stock-ledger-filters" className="flex flex-wrap items-center gap-2">
        <div className="relative w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ / เลขเอกสาร", "Search SKU / name / document", "搜索")} className={`${inp} w-full pl-8`} /></div>
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} className={inp} /><span className="text-muted">–</span><input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} className={inp} />
        <span className="ml-auto inline-flex items-center gap-2 text-[12px] text-muted">{busy ? <Loader2 size={13} className="animate-spin" /> : null}{d ? L(`${formatInt(Number(d.total))} รายการ`, `${formatInt(Number(d.total))} entries`, `${formatInt(Number(d.total))} 条`) : ""}
          <button onClick={exportXls} disabled={!d?.rows.length} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
          <OpenInSheetButton size="sm" from={exportXls} disabled={!d?.rows.length} title={L("สมุดสต๊อก", "Stock ledger", "库存台账")} /></span>
      </div>
      <div data-guide="stock-ledger-types" className="flex flex-wrap gap-1.5">
        {Object.entries(T).map(([k, v]) => { const on = types.includes(k); return (
          <button key={k} onClick={() => { setTypes((x) => (on ? x.filter((y) => y !== k) : [...x, k])); setPage(0); }} className={`h-7 px-2.5 rounded-full text-[11.5px] border inline-flex items-center gap-1.5 ${on ? "text-white border-transparent" : "border-line text-muted hover:text-ink"}`} style={on ? { background: v.color } : undefined}>
            <span className="h-2 w-2 rounded-full" style={{ background: on ? "#fff" : v.color }} />{v.label}</button>); })}
        {types.length ? <button onClick={() => setTypes([])} className="h-7 px-2 text-[11.5px] text-muted hover:text-ink">{L("ล้าง", "Clear", "清除")}</button> : null}
      </div>
      {product && daily.d ? (
        <section className={`${card} p-4`}>
          <p className="text-[13px] font-semibold mb-1">{L("ยอดคงเหลือสิ้นวัน 60 วัน", "Closing on-hand, 60 days", "60天日末库存")} · <span translate="no">{product.label}</span></p>
          <FlowCharts compact th={locale === "th"} rows={daily.d.daily.map((x) => ({ day: x.day, in: Number(x.qty_in), out: -Number(x.qty_out), closing: Number(x.closing_qty) }))} />
        </section>) : null}
      {err ? <p className="text-sm text-danger">{err}</p> : null}
      <div data-guide="stock-ledger-table" className={`${card} overflow-auto max-h-[64vh]`}>
        <table className="w-full text-[12.5px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-brand text-white"><tr>
            {[L("เวลา", "Time", "时间"), L("สาขา", "Branch", "门店"), L("สินค้า", "Product", "商品"), L("ประเภท", "Type", "类型"), L("จำนวน", "Qty", "数量"), L("คงเหลือหลังรายการ", "Balance after", "结余"), L("เอกสาร", "Document", "单据"), L("ผู้ทำ", "By", "操作人"), L("หมายเหตุ", "Note", "备注")].map((h, i) =>
              <th key={h} className={`px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap ${i === 4 || i === 5 ? "text-right" : "text-left"}`}>{h}</th>)}
          </tr></thead>
          <tbody>{(d?.rows ?? []).map((r) => (
            <tr key={r.id} className="hover:bg-surface2/60">
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap tnum text-muted">{dt(r.occurred_at)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap">{brCode(r.branch_id)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 max-w-[260px]"><button onClick={() => setProduct({ id: r.product_id, label: `${r.sku} · ${r.name}` })} className="text-left hover:text-brand" title={L("ดูสมุดเฉพาะสินค้านี้", "Show only this product", "仅看此商品")}>
                <span className="block truncate" translate="no">{r.name}</span><span className="block text-[10.5px] font-mono text-muted truncate">{r.sku}</span></button></td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap"><span className="px-2 py-0.5 rounded-full text-[11px] text-white" style={{ background: T[r.type]?.color ?? "#999" }}>{T[r.type]?.label ?? r.type}</span></td>
              <td className={`px-3 py-1.5 border-b border-line/60 text-right tnum font-semibold ${r.qty_delta < 0 ? "text-danger" : "text-ok"}`}>{r.qty_delta > 0 ? "+" : ""}{formatInt(r.qty_delta)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 text-right tnum">{formatInt(r.balance_after)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap"><DocLink no={r.ref_no} table={r.ref_table} /></td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap">{who(r.employee_id) || <span className="text-muted">{L("ระบบ", "System", "系统")}</span>}</td>
              <td className="px-3 py-1.5 border-b border-line/60 text-muted max-w-[280px] truncate" title={r.note ?? ""}>{r.note ?? ""}{r.backfill ? <span className="ml-1 text-[10.5px] px-1.5 rounded-full bg-surface2">{L("จากบันทึกคลังกลาง", "from WH log", "来自仓库日志")}</span> : null}</td>
            </tr>))}</tbody>
        </table>
        {d && !d.rows.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มีรายการในช่วงนี้", "No entries in this range", "此期间无记录")}</p> : null}
      </div>
      {pages > 1 ? <div className="flex items-center justify-end gap-1 text-[12px] text-muted"><button disabled={!page} onClick={() => setPage(page - 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">‹</button><span className="tnum">{page + 1} / {pages}</span><button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">›</button></div> : null}
      <p className="text-[11.5px] text-muted flex items-center gap-1.5"><BookOpen size={12} />{L("ยอดหลังรายการ = ยอดคงเหลือ ณ หลังรายการนั้น (สินค้า×สาขา) คำนวณจากยอดจริงปัจจุบันย้อนกลับ จึงตรงกับยอดคงเหลือเสมอ · กดชื่อสินค้าเพื่อดูประวัติทั้งหมดของชิ้นนั้น", "Balance after = on-hand for that product × branch right after the entry, derived back from today's real balance · click a product for its full history", "结余由当前库存倒推")}</p>
    </div>
  );
}

/** หน้าสต๊อก: แท็บ + ตัวกรองร่วม (สาขา/ช่วงวัน) */
export function StockTabs({ tab, setTab, branches }: { tab: string; setTab: (t: string) => void; branches: { id: string; code: string; name: string; name_th: string | null }[] }) {
  const { L, locale } = useI18n();
  const [pf, setPf] = useState<ProductFilter>(PRODUCT_FILTER);
  const sp = useSearchParams();
  const [branch, setBranch] = useState(""), [view, setView] = useState<"list" | "dash">("list"), [days, setDays] = useState(30), [tick, setTick] = useState(0);
  // สินค้าที่กำลังตามอยู่ — ติดไปทุกแท็บ (SN เปิดตัวนั้น · สมุด/คำแนะนำกรองเฉพาะตัวนั้น)
  const [product, setProduct] = useState<ProductRef | null>(null), [ready, setReady] = useState(false);
  const [peek, setPeek] = useState<{ id: string; ids: string[] } | null>(null);
  const [ledgerInit, setLedgerInit] = useState<{ type?: string } | undefined>(undefined), [lkey, setLkey] = useState(0);
  const [trace, setTrace] = useState<TraceTarget | null>(null), [snq, setSnq] = useState("");
  // นำเข้าต้นทุน (เฉพาะผู้มีสิทธิ์ดูต้นทุน + นำเข้าต้นทุน)
  const [canCost, setCanCost] = useState(false), [costOpen, setCostOpen] = useState(false);
  useEffect(() => { void fetch("/api/admin/costs?kind=batches", { cache: "no-store" }).then((r) => setCanCost(r.ok)).catch(() => {}); }, []);
  // ภาพนิ่งสำหรับลิงก์แชร์ (ตัวเลข ณ ตอนแชร์) — เตรียมไว้ล่วงหน้าเพราะการแชร์เรียกแบบทันที
  const snap = useRef<{ overview: unknown; branches: unknown } | null>(null);
  useEffect(() => {
    let alive = true; const q = `days=${days}${branch ? `&branch=${branch}` : ""}`;
    // overview ใช้คำขอเดียวกับแท็บภาพรวม (getJsonShared) แล้วคัดลอกก่อนแก้ — ไม่กระทบข้อมูลที่แท็บแสดง
    void Promise.all([getJsonShared(`/api/admin/stock-report?kind=overview&${q}`, tick).then((x) => JSON.parse(JSON.stringify(x)) as Record<string, unknown>), getJsonShared(`/api/admin/stock-report?kind=branches&${q}`, tick) as Promise<{ rows?: unknown[] }>])
      .then(([o, b]) => { if (!alive) return; const strip = (x: Record<string, unknown>) => { const { cost: _c, ...rest } = x; void _c; return rest; };
        const ov = strip(o); if (ov.kpi) (ov.kpi as Record<string, number>).value = 0;
        snap.current = { overview: ov, branches: { rows: ((b.rows ?? []) as Record<string, unknown>[]).filter((r) => !branch || r.id === branch).map((r) => ({ ...r, value: null })) } }; }).catch(() => {});
    return () => { alive = false; };
  }, [branch, days, tick]);
  const M = useStatusMeta(), B = useBuckets();
  const byId = useMemo(() => new Map(branches.map((b) => [b.id, b.code])), [branches]);
  const tabBtn = (k: string, icon: React.ReactNode, t: string) => <button onClick={() => setTab(k)} className={`h-9 px-3.5 rounded-[10px] text-[12.5px] inline-flex items-center gap-1.5 ${tab === k ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{icon}{t}</button>;
  const top = () => window.scrollTo({ top: 0 });
  const openLedger = (f: { product?: ProductRef; type?: string; branch?: string }) => { if (f.branch !== undefined) setBranch(f.branch); setProduct(f.product ?? null); setLedgerInit({ type: f.type }); setLkey((x) => x + 1); setTrace(null); setPeek(null); setTab("ledger"); top(); };
  const openSerials = (p: ProductRef, b?: string) => { if (b !== undefined) setBranch(b); setProduct(p); setTrace(null); setPeek(null); setTab("products"); top(); };
  const openBranch = (id: string, f?: Partial<ProductFilter>) => { setBranch(id); setPf((x) => ({ ...PRODUCT_FILTER, view: x.view, ...f })); setView("list"); setTrace(null); setPeek(null); setTab("branches"); top(); };
  const nav = (t: TraceTarget) => (t.kind === "product" ? setPeek({ id: t.id, ids: [] }) : t.kind === "branch" ? openBranch(t.id) : setTrace(t));

  // ข้อมูลชุดเดียวของทุกสาขา — เลือกสาขาแล้วคำนวณในเครื่องทันที และยังรู้ว่าสาขาอื่นมีของเหลือให้โอน
  const board = tab === "overview" || tab === "branches", inBranch = tab === "branches" && !!branch;
  const stock = useJson<StockProducts & { empty?: boolean }>(board || peek ? `/api/admin/stock-report?kind=products&days=${days}` : null, tick);
  const d = useMemo(() => (stock.d ? (stock.d.empty ? { ...stock.d, rows: [], branches: [], moves: [], dayList: [], days, cost: false } : stock.d) : null), [stock.d, days]) as StockProducts | null;
  const rows = useMemo(() => (!d ? [] : branch ? d.rows.flatMap((r): Row[] => { const x = focusBranch(r, branch, d.days); return x ? [{ ...x, value: x.unit_cost != null ? x.unit_cost * x.on_hand : null, no_cost: x.no_cost && x.on_hand > 0 }] : []; }) : d.rows), [d, branch]);
  const integ = useJson<Overview>(tab === "overview" && view === "dash" || inBranch && view === "dash" ? `/api/admin/stock-report?kind=overview&days=${days}${branch ? `&branch=${branch}` : ""}` : null, tick);
  // สถานะหน้า ↔ ลิงก์: อ่านจาก URL ให้เสร็จก่อน (ready) แล้วค่อยเขียนกลับ · ใช้ชื่อ board เพราะ ?view= เป็นของระบบ "มุมมอง" (PageViews)
  useEffect(() => {
    const u = new URLSearchParams(window.location.search), p = u.get("product");
    if (u.get("branch")) setBranch(u.get("branch")!); if (p) setProduct({ id: p, label: "" }); if (u.get("board") === "dash") setView("dash"); setReady(true);
  }, []);
  useEffect(() => { const v = sp.get("board"); if (v === "dash") setView("dash"); }, [sp]); // ลิงก์จากคู่มือ
  useEffect(() => { if (!ready) return; const u = new URL(window.location.href), put = (k: string, v: string) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k)); put("branch", branch); put("product", product?.id ?? ""); put("board", board && view === "dash" ? "dash" : ""); if (u.href !== window.location.href) window.history.replaceState(null, "", u.toString()); }, [ready, branch, product, view, board]);
  const ctxLabel = product ? product.label || (d?.rows.find((r) => r.product_id === product.id)?.name ?? L("สินค้าที่เลือก", "Selected product", "所选商品")) : "";
  const brName = (id: string) => { const b = branches.find((x) => x.id === id); return b ? (locale === "th" ? b.name_th ?? b.name : b.name) : d?.branches.find((x) => x.id === id)?.name ?? ""; };
  // ตัวกรองที่มีผลกับหน้าที่เห็นอยู่จริงเท่านั้น (แดชบอร์ดไม่ใช้ตัวกรองของรายการ)
  const listing = board && view === "list" && (tab === "overview" || inBranch), clr = (p: Partial<ProductFilter>) => () => setPf((x) => ({ ...x, ...p }));
  const chips: FilterChip[] = [
    ...(branch && !inBranch ? [{ key: "branch", label: L("สาขา", "Branch", "门店"), value: `${byId.get(branch) ?? ""} ${brName(branch)}`.trim(), clear: () => setBranch(""), open: () => openBranch(branch), hint: brName(branch) }] : []),
    ...(product && !board ? [{ key: "product", label: L("สินค้า", "Product", "商品"), value: ctxLabel, clear: () => setProduct(null), open: () => setPeek({ id: product.id, ids: [] }), hint: L("กดชื่อเพื่อเปิดรายละเอียดสินค้า", "Click the name for product details", "点击名称查看商品详情") }] : []),
    ...(listing ? [
      ...(pf.status !== "all" ? [{ key: "status", label: L("สถานะ", "Status", "状态"), value: M[pf.status].label, clear: clr({ status: "all" }) }] : []),
      ...(pf.brand ? [{ key: "brand", label: L("แบรนด์", "Brand", "品牌"), value: pf.brand, clear: clr({ brand: "" }) }] : []),
      ...(pf.category ? [{ key: "category", label: L("หมวด", "Category", "类别"), value: pf.category, clear: clr({ category: "" }) }] : []),
      ...(pf.cover ? [{ key: "cover", label: L("พอขาย", "Cover", "可售"), value: B.cover[pf.cover], clear: clr({ cover: "" }) }] : []),
      ...(pf.age >= 0 ? [{ key: "age", label: L("อายุ", "Age", "库龄"), value: B.age[pf.age], clear: clr({ age: -1 }) }] : []),
      ...(pf.q.trim() ? [{ key: "q", label: L("ค้นหา", "Search", "搜索"), value: pf.q.trim(), clear: clr({ q: "" }) }] : []),
    ] : []),
  ];
  const live = rows.filter((r) => r.status !== "idle").length, hit = listing ? rows.filter((r) => matchProduct(r, pf, branch) && matchStatus(r, pf)).length : 0;
  const count = listing && d && hit !== live ? L(`${formatInt(hit)} จาก ${formatInt(live)} สินค้า`, `${formatInt(hit)} of ${formatInt(live)} products`, `${formatInt(hit)} / ${formatInt(live)} 个商品`) : undefined;
  const segBtn = (on: boolean) => `h-8 px-3 rounded-[10px] text-[12px] inline-flex items-center gap-1.5 ${on ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`;
  const boardBody = () => stock.err ? <p className="text-sm text-danger">{stock.err}</p> : !d ? <div className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /> {L("กำลังโหลด…", "Loading…", "加载中…")}</div>
    : tab === "branches" && !branch ? <StockBranches d={d} days={d.days} onBranch={openBranch} />
    : view === "dash" ? <div className="space-y-3"><StockDashboard d={d} rows={rows} branch={branch} days={d.days} onFilter={(f) => { setPf((x) => ({ ...PRODUCT_FILTER, view: x.view, ...f })); setView("list"); top(); }} onOpen={(id, ids) => setPeek({ id, ids })} onBranch={openBranch} onLedgerType={(type) => openLedger({ type })} />{integ.d?.integrity ? <IntegrityBanner compact i={integ.d.integrity} /> : null}</div>
    : <StockProductList d={d} rows={rows} branch={branch} days={d.days} busy={stock.busy} f={pf} setF={setPf} onOpen={(id, ids) => setPeek({ id, ids })} onSerials={(p) => openSerials(p)} onLedger={(p) => openLedger({ product: p })} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <PageViews<{ tab: string; branch: string; days: number; view?: string; products?: ProductFilter }> report="stock" state={{ tab, branch, days, view, products: pf }} publicPath="/share/page/" shareButton
          snapshot={() => snap.current} onApply={(v) => { if (v.tab) setTab(v.tab); setView(v.view === "dash" ? "dash" : "list"); setProduct(null); setPf({ ...PRODUCT_FILTER, ...(v.products ?? {}) }); setBranch(v.branch ?? ""); setDays([7, 30, 90].includes(Number(v.days)) ? Number(v.days) : 30); }} />
        <div data-guide="stock-tabs" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">
          {tabBtn("overview", <ShieldCheck size={14} />, L("ภาพรวม", "Overview", "概览"))}{tabBtn("branches", <Store size={14} />, L("รายสาขา", "By branch", "按门店"))}
          {tabBtn("products", <Package size={14} />, L("สินค้า & SN", "Products & serials", "商品与SN"))}{tabBtn("ledger", <BookOpen size={14} />, L("สมุดเข้า-ออก", "In/out ledger", "进出流水"))}{tabBtn("advice", <Lightbulb size={14} />, L("คำแนะนำ & แจ้งเตือน", "Advice & alerts", "建议与提醒"))}
        </div>
        <select data-guide="stock-branch-filter" value={branch} onChange={(e) => setBranch(e.target.value)} aria-label={L("สาขา", "Branch", "门店")} className={`h-9 px-2.5 rounded-xl border text-[12.5px] max-w-[240px] ${branch ? "border-brand/40 bg-brand/5" : "border-line bg-surface"}`}>
          <option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.code} · {locale === "th" ? b.name_th ?? b.name : b.name}</option>)}{branch && !byId.has(branch) ? <option value={branch}>{brName(branch) || "…"}</option> : null}</select>
        {board ? <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{[7, 30, 90].map((n) => <button key={n} onClick={() => setDays(n)} className={segBtn(days === n)}>{L(`${n} วัน`, `${n} days`, `${n}天`)}</button>)}</div> : null}
        <button onClick={() => setTick((x) => x + 1)} className="h-9 w-9 grid place-items-center rounded-xl border border-line text-muted hover:text-ink" title={L("โหลดใหม่", "Reload", "刷新")}>{stock.busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}</button>
        {canCost ? <button data-guide="stock-cost-import-btn" onClick={() => setCostOpen(true)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 ml-auto"><Calculator size={14} />{L("นำเข้าต้นทุน", "Import costs", "导入成本")}</button> : null}
        <form data-guide="stock-sn-trace" onSubmit={(e) => { e.preventDefault(); if (snq.trim()) { setTrace({ kind: "serial", sn: snq.trim().toUpperCase() }); setSnq(""); } }} className={`relative ${canCost ? "" : "ml-auto"}`}>
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={snq} onChange={(e) => setSnq(e.target.value)} placeholder={L("ตามรอย SN — สแกน/พิมพ์ แล้ว Enter", "Trace a serial — scan/type + Enter", "追溯SN")} className="h-9 w-64 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" />
        </form>
      </div>
      {inBranch || tab === "overview" ? <div className="flex flex-wrap items-center gap-2">
        {inBranch ? <><button onClick={() => { setBranch(""); setPf((x) => ({ ...PRODUCT_FILTER, view: x.view })); }} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><ArrowLeft size={14} />{L("ทุกสาขา", "All branches", "全部门店")}</button><div className="min-w-0"><p className="text-[16px] font-semibold leading-tight">{byId.get(branch) ?? ""}</p><p className="text-[11.5px] text-muted truncate">{brName(branch)}</p></div></> : null}
        <div data-guide="stock-view" className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5"><button onClick={() => setView("list")} aria-pressed={view === "list"} className={segBtn(view === "list")}><List size={13} />{L("รายการสินค้า", "Products", "商品列表")}</button><button onClick={() => setView("dash")} aria-pressed={view === "dash"} className={segBtn(view === "dash")}><LayoutDashboard size={13} />{L("แดชบอร์ด", "Dashboard", "仪表盘")}</button></div>
        {inBranch ? <span className="ml-auto flex gap-2"><button onClick={() => setTrace({ kind: "branch", id: branch, label: byId.get(branch) })} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><Route size={14} />{L("ล็อตและอายุของ", "Lots & age", "批次与库龄")}</button><button onClick={() => openLedger({ branch })} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><BookOpen size={14} />{L("สมุดของสาขา", "Branch ledger", "门店流水")}</button></span> : null}
      </div> : null}
      <StockFilterBar chips={chips} count={count} onClear={() => { chips.forEach((c) => c.clear()); setPf((x) => ({ ...PRODUCT_FILTER, view: x.view, sort: x.sort })); }} />
      {board ? boardBody()
        : tab === "ledger" ? <StockLedger key={lkey} branch={branch} branchesById={byId} initial={ledgerInit} product={product} setProduct={setProduct} tick={tick} />
        : tab === "advice" ? <StockAdvice branch={branch} product={product} tick={tick} onTrace={nav} />
        : <StockSerials branch={branch} product={product} setProduct={setProduct} tick={tick} onTrace={(t) => (t.kind === "branch" ? openBranch(t.id) : setTrace(t))} />}
      {peek ? <StockProductDrawer d={d} id={peek.id} ids={peek.ids} days={d?.days ?? days} onStep={(id) => setPeek({ ...peek, id })} onClose={() => setPeek(null)} onBranch={openBranch} onSerials={openSerials} onLedger={(p, b) => openLedger({ product: p, ...(b !== undefined ? { branch: b } : {}) })} onTrace={(p) => setTrace({ kind: "product", id: p.id, label: p.label })} /> : null}
      {trace ? <StockTraceDrawer target={trace} onClose={() => setTrace(null)} onLedger={openLedger} /> : null}
      {costOpen ? <CostImportDrawer onClose={() => setCostOpen(false)} onDone={() => setTick((x) => x + 1)} /> : null}
    </div>
  );
}
