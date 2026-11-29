"use client";
// =====================================================================
// เปรียบเทียบ — เลือกเทียบกันได้สูงสุด 4 ตัว: แบรนด์ / สินค้า / สาขา / พนักงานขาย / ช่องทาง
//   ตารางคะแนนตัวต่อตัว (ใครชนะแต่ละตัวชี้วัด) · แนวโน้มซ้อนกัน · แยกตามมิติรอง (เช่น แบรนด์ × สาขา) · ส่วนผสมช่องทาง/วันในสัปดาห์
//   ข้อสังเกตอัตโนมัติ (ใครนำ ห่างเท่าไร ใครโตเร็วกว่า แข็งตรงไหน) · ทุกช่องกดดูที่มา (SalesDrill) · บันทึกมุมมอง/แชร์ (PageViews)
//   ยอดคิดระดับรายการสินค้า ปันส่วนจากยอดบิลจริง (บิลร้านรวมแบรนด์นับเฉพาะสินค้าของแบรนด์นั้น)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, LineChart, Line as RLine, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { GitCompareArrows, Plus, X, Crown, ArrowLeftRight, Sparkles, TrendingUp, TrendingDown } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { FilterBar, useDefaultFilter, useAdminScope, rangeToDates, EMPTY_FILTER, type AdminFilter, type RangeKey } from "@/components/admin/filters";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { PageViews } from "@/components/admin/page-views";
import { SalesDrill, explode, keyOf, type DrillCtx, type DrillDim, type DrillFilter, type Line } from "@/components/admin/sales-drill";
import { Card, SectionTitle, EmptyState, Segmented } from "@/components/ui";
import { useSalesData } from "@/lib/hooks/use-sales-data";
import { applyOrderFilters } from "@/lib/analytics";
import { bkkDay, bkkWeekday, saleAt } from "@/lib/sales-basis";
import { formatCompact, formatInt } from "@/lib/money";
import type { Order } from "@/lib/types";

type Dim = "brand" | "product" | "branch" | "person" | "channel";
type State = { dim: Dim; items: string[]; filter: Record<string, unknown>; metric: "amt" | "bills" | "qty"; second: DrillDim | null };
const COLORS = ["#7950D8", "#E0894F", "#2EA88A", "#2F80ED"];
const LETTER = ["A", "B", "C", "D"];
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const DIM_TH: Record<string, string> = { brand: "แบรนด์", product: "สินค้า", branch: "สาขา", person: "พนักงานขาย", channel: "ช่องทางขาย", saleType: "ประเภทการขาย", weekday: "วันในสัปดาห์" };
const SECOND: Record<Dim, DrillDim[]> = { brand: ["branch", "product", "channel", "person"], product: ["branch", "channel", "person"], branch: ["brand", "product", "person", "channel"], person: ["brand", "product", "branch"], channel: ["brand", "branch", "product"] };
const WD = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

function stats(ls: Line[], days: number) {
  const bills = new Set<string>(), branches = new Set<string>(); let amt = 0, qty = 0, disc = 0, gross = 0;
  const seen = new Set<string>();
  for (const l of ls) {
    amt += l.amt; qty += l.qty; bills.add(l.o.id); branches.add(l.o.branch_id);
    if (!seen.has(l.o.id)) { seen.add(l.o.id); }
    const share = l.o.grand_total ? l.amt / l.o.grand_total : 0; disc += (l.o.discount_total || 0) * share; gross += l.amt + (l.o.discount_total || 0) * share;
  }
  return { amt, bills: bills.size, qty, aov: bills.size ? amt / bills.size : 0, unit: qty ? amt / qty : 0, upb: bills.size ? qty / bills.size : 0, disc: gross ? (disc / gross) * 100 : 0, perDay: amt / Math.max(1, days), branches: branches.size };
}

export default function ComparePage() {
  const { L, locale, t } = useI18n();
  const { employee } = useSession();
  const scope = useAdminScope();
  const [filter, setFilter] = useDefaultFilter();
  const [dim, setDim] = useState<Dim>("brand");
  const [items, setItems] = useState<string[]>([]);
  const [metric, setMetric] = useState<"amt" | "bills" | "qty">("amt");
  const [second, setSecond] = useState<DrillDim | null>(null);
  const [drill, setDrill] = useState<{ title: string; start: DrillFilter[] } | null>(null);

  const span = +filter.to - +filter.from;
  const loadRange = useMemo(() => ({ from: new Date(+filter.from - span), to: filter.to }), [filter.from, filter.to, span]);
  const sales = useSalesData(loadRange);
  const branches = useMemo(() => [...sales.branches, ...scope.branches.filter((b) => !sales.branches.some((x) => x.id === b.id))], [sales.branches, scope.branches]);
  const bName = useMemo(() => new Map(branches.map((b) => [b.id, (locale === "th" ? b.name_th ?? b.name : b.name) || b.id])), [branches, locale]);
  const brName = useMemo(() => new Map(sales.brands.map((b) => [b.id, b.name])), [sales.brands]);
  const eName = useMemo(() => new Map(sales.employees.map((e) => [e.id, e.nickname || e.first_name || e.id])), [sales.employees]);
  const brandOf = useMemo(() => new Map(branches.map((b) => [b.id, b.brand_id ?? null])), [branches]);
  const chan = (c: string) => ({ offline: "หน้าร้าน", event: "อีเว้นท์", online_shopee: "Shopee", online_lazada: "Lazada", online_website: "เว็บไซต์", online_tiktok: "TikTok Shop" } as Record<string, string>)[c] ?? c;
  const ctx: DrillCtx = useMemo(() => ({
    branchName: (id) => bName.get(id) ?? id, brandName: (id) => brName.get(id) ?? id, personName: (id) => eName.get(id) ?? (id.startsWith("larkp:") ? id.slice(6) : id),
    payLabel: (m) => (t.payment as Record<string, string>)[m] ?? m, chanLabel: chan, branchBrand: (id) => brandOf.get(id) ?? null,
  }), [bName, brName, eName, brandOf, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const fPrev = useMemo(() => ({ ...filter, from: new Date(+filter.from - span), to: filter.from }), [filter, span]);
  const cur = useMemo(() => applyOrderFilters(sales.orders, { ...filter, brandIds: [] }, { branches, products: [] }), [sales.orders, filter, branches]);
  const prev = useMemo(() => applyOrderFilters(sales.orders, { ...fPrev, brandIds: [] }, { branches, products: [] }), [sales.orders, fPrev, branches]);
  const lines = useMemo(() => explode(cur, ctx), [cur, ctx]);
  const plines = useMemo(() => explode(prev, ctx), [prev, ctx]);
  const total = useMemo(() => lines.reduce((s, l) => s + l.amt, 0), [lines]);
  const days = Math.max(1, Math.round(span / 86400_000));

  const label = (d: DrillDim, k: string, raw?: string) => (d === "brand" ? ctx.brandName(k) : d === "branch" ? ctx.branchName(k) : d === "person" ? ctx.personName(k) : d === "channel" ? chan(k) : d === "weekday" ? WD[+k] : raw ?? k);
  // ตัวเลือก (เรียงตามยอด)
  const options = useMemo(() => {
    const m = new Map<string, { amt: number; label: string }>();
    for (const l of lines) { const k = keyOf(l, dim); if (k === "(ไม่ระบุ)" || (dim === "product" && !l.o.items.find((it) => (it.sku || `name:${it.name}`) === k)?.sku && l.o.source === "lark")) continue; const x = m.get(k) ?? { amt: 0, label: label(dim, k, l.productLabel) }; x.amt += l.amt; m.set(k, x); }
    return [...m].map(([value, x]) => ({ value, label: x.label, amount: x.amt })).sort((a, b) => b.amount - a.amount);
  }, [lines, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  // เปลี่ยนมิติ → ตั้งต้นด้วย 2 อันดับแรก
  useEffect(() => { if (options.length && !items.some((i) => options.some((o) => o.value === i))) setItems(options.slice(0, 2).map((o) => o.value)); }, [options]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = items.filter((i) => options.some((o) => o.value === i)).slice(0, 4);
  const nameOf = (k: string) => options.find((o) => o.value === k)?.label ?? label(dim, k);
  const by = (ls: Line[], k: string) => ls.filter((l) => keyOf(l, dim) === k);

  const S = useMemo(() => sel.map((k) => ({ k, cur: stats(by(lines, k), days), prev: stats(by(plines, k), days) })), [sel, lines, plines, days]); // eslint-disable-line react-hooks/exhaustive-deps

  // แนวโน้ม
  const trend = useMemo(() => {
    const wk = days > 45; const key = (o: Order) => { const d = bkkDay(saleAt(o)); if (!wk) return d; const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
    const m = new Map<string, Record<string, number | Set<string>>>();
    for (const l of lines) {
      const i = sel.indexOf(keyOf(l, dim)); if (i < 0) continue;
      const k = key(l.o); const row = m.get(k) ?? {}; const id = LETTER[i];
      if (metric === "bills") { const s = (row[id] as Set<string>) ?? new Set<string>(); s.add(l.o.id); row[id] = s; } else row[id] = ((row[id] as number) ?? 0) + (metric === "amt" ? l.amt : l.qty);
      m.set(k, row);
    }
    return [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([k, r]) => ({ x: new Date(`${k}T12:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short" }), ...Object.fromEntries(Object.entries(r).map(([id, v]) => [id, v instanceof Set ? v.size : Math.round(v as number)])) }));
  }, [lines, sel, dim, metric, days]);

  // มิติรอง
  const sec = (second && SECOND[dim].includes(second) ? second : SECOND[dim][0]);
  const breakdown = useMemo(() => {
    const m = new Map<string, { label: string; v: number[] }>();
    for (const l of lines) {
      const i = sel.indexOf(keyOf(l, dim)); if (i < 0) continue;
      const k = keyOf(l, sec); const x = m.get(k) ?? { label: label(sec, k, l.productLabel), v: sel.map(() => 0) }; x.v[i] += l.amt; m.set(k, x);
    }
    return [...m].map(([k, x]) => ({ k, ...x, tot: x.v.reduce((s, v) => s + v, 0) })).sort((a, b) => b.tot - a.tot).slice(0, 12);
  }, [lines, sel, dim, sec]); // eslint-disable-line react-hooks/exhaustive-deps
  // ส่วนผสมช่องทาง + วันในสัปดาห์ (สัดส่วนของแต่ละตัว)
  const mixOf = (d: DrillDim) => sel.map((k) => { const ls = by(lines, k), tot = ls.reduce((s, l) => s + l.amt, 0) || 1; const m = new Map<string, number>(); for (const l of ls) { const x = keyOf(l, d); m.set(x, (m.get(x) ?? 0) + l.amt); } return { k, parts: [...m].map(([x, v]) => ({ x, p: (v / tot) * 100 })).sort((a, b) => b.p - a.p) }; });
  const chanMix = useMemo(() => mixOf("channel"), [lines, sel, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  const wdMix = useMemo(() => sel.map((k) => { const ls = by(lines, k), tot = ls.reduce((s, l) => s + l.amt, 0) || 1; const v = new Array(7).fill(0); for (const l of ls) v[bkkWeekday(saleAt(l.o))] += l.amt; return v.map((x) => (x / tot) * 100); }), [lines, sel, dim]); // eslint-disable-line react-hooks/exhaustive-deps

  // ข้อสังเกตอัตโนมัติ
  const notes = useMemo(() => {
    const out: { tone: "up" | "down" | "info"; text: string }[] = [];
    if (S.length < 2) return out;
    const [a, b] = [...S].sort((x, y) => y.cur.amt - x.cur.amt);
    const gap = pct(a.cur.amt, b.cur.amt);
    if (gap != null) out.push({ tone: "info", text: `${nameOf(a.k)} นำ ${nameOf(b.k)} อยู่ ${gap.toFixed(0)}% (฿${formatCompact(a.cur.amt - b.cur.amt)})` });
    const g = S.map((s) => ({ k: s.k, g: pct(s.cur.amt, s.prev.amt) })).filter((x) => x.g != null).sort((x, y) => y.g! - x.g!);
    if (g.length >= 2 && g[0].g! - g[g.length - 1].g! > 5) out.push({ tone: "up", text: `${nameOf(g[0].k)} โตเร็วที่สุด ${g[0].g! >= 0 ? "+" : ""}${g[0].g!.toFixed(0)}% · ${nameOf(g[g.length - 1].k)} ${g[g.length - 1].g! >= 0 ? "+" : ""}${g[g.length - 1].g!.toFixed(0)}%` });
    const aov = [...S].sort((x, y) => y.cur.aov - x.cur.aov);
    if (aov[0].cur.aov > aov[aov.length - 1].cur.aov * 1.2) out.push({ tone: "info", text: `บิลเฉลี่ย ${nameOf(aov[0].k)} ฿${formatCompact(aov[0].cur.aov)} สูงกว่า ${nameOf(aov[aov.length - 1].k)} (฿${formatCompact(aov[aov.length - 1].cur.aov)}) — ${a.k === aov[0].k ? "นำทั้งยอดและขนาดบิล" : "ยอดน้อยกว่าแต่ลูกค้าซื้อต่อบิลมากกว่า"}` });
    const dd = [...S].sort((x, y) => y.cur.disc - x.cur.disc);
    if (dd[0].cur.disc - dd[dd.length - 1].cur.disc > 2) out.push({ tone: "down", text: `${nameOf(dd[0].k)} ให้ส่วนลด ${dd[0].cur.disc.toFixed(1)}% มากกว่า ${nameOf(dd[dd.length - 1].k)} (${dd[dd.length - 1].cur.disc.toFixed(1)}%)` });
    // จุดแข็งตามมิติรอง: แถวที่สัดส่วนของแต่ละตัวสูงกว่าตัวอื่นมากสุด
    for (let i = 0; i < Math.min(S.length, 2); i++) {
      const best = breakdown.filter((r) => r.tot > 0).map((r) => ({ r, share: r.v[i] / r.tot })).sort((x, y) => y.share - x.share)[0];
      if (best && best.share > 0.6 && best.share < 0.98 && breakdown.length > 2) out.push({ tone: "info", text: `${nameOf(sel[i])} แข็งที่${DIM_TH[sec] ?? ""} “${best.r.label}” (${(best.share * 100).toFixed(0)}% ของยอดที่นั่นในกลุ่มที่เทียบ)` });
    }
    return out;
  }, [S, breakdown, sec]); // eslint-disable-line react-hooks/exhaustive-deps

  const ROWS: { label: string; get: (s: (typeof S)[number]) => number; fmt: (n: number) => string; low?: boolean }[] = [
    { label: "ยอดขาย", get: (s) => s.cur.amt, fmt: (n) => `฿${formatCompact(n)}` },
    { label: "สัดส่วนในยอดรวม", get: (s) => (total ? (s.cur.amt / total) * 100 : 0), fmt: (n) => `${n.toFixed(1)}%` },
    { label: "เทียบช่วงก่อน", get: (s) => pct(s.cur.amt, s.prev.amt) ?? -999, fmt: (n) => (n === -999 ? "ใหม่" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`) },
    { label: "จำนวนบิล", get: (s) => s.cur.bills, fmt: (n) => formatInt(n) },
    { label: "ชิ้นที่ขาย", get: (s) => s.cur.qty, fmt: (n) => formatInt(n) },
    { label: "บิลเฉลี่ย", get: (s) => s.cur.aov, fmt: (n) => `฿${formatCompact(n)}` },
    { label: "ราคาเฉลี่ย/ชิ้น", get: (s) => s.cur.unit, fmt: (n) => `฿${formatCompact(n)}` },
    { label: "ชิ้นต่อบิล", get: (s) => s.cur.upb, fmt: (n) => n.toFixed(2) },
    { label: "% ส่วนลด", get: (s) => s.cur.disc, fmt: (n) => `${n.toFixed(1)}%`, low: true },
    { label: "ยอดต่อวัน", get: (s) => s.cur.perDay, fmt: (n) => `฿${formatCompact(n)}` },
    ...(dim !== "branch" ? [{ label: "จำนวนสาขาที่ขาย", get: (s: (typeof S)[number]) => s.cur.branches, fmt: (n: number) => formatInt(n) }] : []),
  ];

  const state: State = { dim, items: sel, filter: { ...filter, from: filter.from.toISOString(), to: filter.to.toISOString() }, metric, second };
  const apply = (s: State) => {
    const f = s.filter as Record<string, unknown> & { range?: RangeKey; from?: string; to?: string }; const range = (f.range ?? "30d") as RangeKey;
    const d = range === "custom" && f.from && f.to ? { from: new Date(f.from), to: new Date(f.to) } : rangeToDates(range);
    setFilter({ ...EMPTY_FILTER, ...(f as object), range, ...d } as AdminFilter); setDim(s.dim ?? "brand"); setItems(s.items ?? []); setMetric(s.metric ?? "amt"); setSecond(s.second ?? null);
  };
  const open = (title: string, start: DrillFilter[]) => setDrill({ title, start });
  const dimStart = (k: string): DrillFilter => ({ dim, value: k, label: nameOf(k) });

  if (employee && !can(employee, "report.compare")) return <div className="p-6 text-sm text-muted">{L("ไม่มีสิทธิ์ใช้การเปรียบเทียบ", "No access to compare", "无对比权限")}</div>;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-[22px] font-extrabold tracking-tight flex items-center gap-2"><GitCompareArrows size={20} className="text-brand" />{L("เปรียบเทียบ", "Compare", "对比")}</h1>
          <p className="text-xs text-muted mt-1">{L("เทียบตัวต่อตัวได้สูงสุด 4 รายการ · ทุกช่องกดดูที่มาได้", "Head-to-head, up to 4 · click any cell for details", "最多对比 4 项 · 点击查看来源")}</p>
        </div>
      </div>
      <FilterBar value={filter} onChange={setFilter} branches={scope.branches} brands={scope.brands} hideViews hideDims={["brandIds"]}
        extra={<PageViews<State> report="compare" state={state} onApply={apply} normalize={(x) => ({ ...x, filter: x.filter?.range === "custom" ? x.filter : { ...x.filter, from: null, to: null } })} />} />

      {/* ── เลือกว่าจะเทียบอะไร ── */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">{L("เทียบ", "Compare", "对比")}</span>
          <Segmented size="sm" value={dim} onChange={(v) => { setDim(v); setItems([]); setSecond(null); }} options={(["brand", "product", "branch", "person", "channel"] as Dim[]).map((d) => ({ value: d, label: DIM_TH[d] }))} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {sel.map((k, i) => (
            <span key={k} className="h-10 pl-1.5 pr-1 rounded-xl border-2 inline-flex items-center gap-2 bg-surface max-w-[300px]" style={{ borderColor: COLORS[i] }}>
              <span className="h-7 w-7 rounded-lg grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: COLORS[i] }}>{LETTER[i]}</span>
              <span className="text-[13px] font-medium truncate" title={nameOf(k)}>{nameOf(k)}</span>
              <button onClick={() => setItems(sel.filter((x) => x !== k))} className="h-6 w-6 grid place-items-center rounded-md text-muted hover:text-danger" aria-label="remove"><X size={13} /></button>
            </span>
          ))}
          {sel.length === 2 ? <button onClick={() => setItems([sel[1], sel[0]])} title={L("สลับ A/B", "Swap", "交换")} className="h-8 w-8 grid place-items-center rounded-lg border border-line text-muted hover:text-ink"><ArrowLeftRight size={14} /></button> : null}
          {sel.length < 4 ? <DropdownFilter label={L(`เพิ่ม${DIM_TH[dim]}`, `Add ${dim}`, "添加")} icon={<Plus size={13} />} width={340}
            selected={[]} onChange={(v) => v[0] && setItems([...sel, v[0]].slice(0, 4))} single options={options.filter((o) => !sel.includes(o.value)).slice(0, 300)} /> : null}
        </div>
      </Card>

      {sales.loading && !lines.length ? <Card className="p-10 text-center text-sm text-muted">{L("กำลังโหลดข้อมูล…", "Loading…", "加载中…")}</Card>
        : sel.length < 2 ? <Card className="p-10"><EmptyState icon={<GitCompareArrows size={24} />} title={L("เลือกอย่างน้อย 2 รายการเพื่อเปรียบเทียบ", "Pick at least 2 to compare", "至少选择 2 项")} /></Card> : (<>
        {notes.length ? (
          <div className="grid md:grid-cols-2 gap-2">
            {notes.map((n, i) => <div key={i} className={`text-[13px] rounded-xl px-3 py-2 flex gap-2 ${n.tone === "up" ? "bg-ok/[0.08]" : n.tone === "down" ? "bg-warn/[0.1]" : "bg-surface border border-line"}`}>{n.tone === "up" ? <TrendingUp size={14} className="text-ok mt-0.5 shrink-0" /> : n.tone === "down" ? <TrendingDown size={14} className="text-warn mt-0.5 shrink-0" /> : <Sparkles size={13} className="text-muted mt-0.5 shrink-0" />}{n.text}</div>)}
          </div>
        ) : null}

        {/* ── ตารางคะแนนตัวต่อตัว ── */}
        <Card className="p-0 overflow-hidden">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line">
                <th className="text-left font-medium text-muted text-xs px-4 py-3 w-[180px]">{L("ตัวชี้วัด", "Metric", "指标")}</th>
                {S.map((s, i) => <th key={s.k} className="text-right px-4 py-3"><span className="inline-flex items-center gap-1.5 justify-end"><span className="h-5 w-5 rounded grid place-items-center text-white text-[10px] font-bold" style={{ background: COLORS[i] }}>{LETTER[i]}</span><span className="text-[13px] font-semibold truncate max-w-[180px]" title={nameOf(s.k)}>{nameOf(s.k)}</span></span></th>)}
                {S.length === 2 ? <th className="text-right font-medium text-muted text-xs px-4 py-3">A เทียบ B</th> : null}
              </tr></thead>
              <tbody>{ROWS.map((r) => {
                const vals = S.map(r.get); const valid = vals.filter((v) => v !== -999);
                const best = valid.length ? (r.low ? Math.min(...valid) : Math.max(...valid)) : null;
                return (
                  <tr key={r.label} className="border-b border-line/50">
                    <td className="px-4 py-2.5 text-xs text-muted">{r.label}</td>
                    {S.map((s, i) => (
                      <td key={s.k} onClick={() => open(nameOf(s.k), [dimStart(s.k)])} className={`px-4 py-2.5 text-right tnum cursor-pointer hover:bg-surface2 ${vals[i] === best && valid.length > 1 ? "font-semibold" : ""}`}>
                        {vals[i] === best && valid.length > 1 ? <Crown size={12} className="inline mr-1 -mt-0.5" style={{ color: COLORS[i] }} /> : null}{r.fmt(vals[i])}
                      </td>
                    ))}
                    {S.length === 2 ? <td className="px-4 py-2.5 text-right tnum text-xs">{(() => { const d = vals[0] === -999 || vals[1] === -999 ? null : r.label.startsWith("%") || r.label.includes("สัดส่วน") || r.label.includes("เทียบ") ? vals[0] - vals[1] : pct(vals[0], vals[1]); if (d == null) return "—"; const unit = r.label.startsWith("%") || r.label.includes("สัดส่วน") || r.label.includes("เทียบ") ? " จุด" : "%"; const good = r.low ? d <= 0 : d >= 0; return <span className={good ? "text-ok" : "text-danger"}>{d >= 0 ? "+" : ""}{d.toFixed(1)}{unit}</span>; })()}</td> : null}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Card>

        {/* ── แนวโน้มซ้อนกัน ── */}
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <SectionTitle>{L("แนวโน้ม", "Trend", "趋势")} <span className="text-xs text-muted font-normal">{days > 45 ? L("รายสัปดาห์", "weekly", "按周") : L("รายวัน", "daily", "按日")}</span></SectionTitle>
            <span className="ml-auto"><Segmented size="sm" value={metric} onChange={setMetric} options={[{ value: "amt" as const, label: L("ยอดขาย", "Sales", "销售额") }, { value: "bills" as const, label: L("บิล", "Bills", "单数") }, { value: "qty" as const, label: L("ชิ้น", "Units", "件数") }]} /></span>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
              <XAxis dataKey="x" tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} tickLine={false} axisLine={false} width={52} tickFormatter={(v) => (metric === "amt" ? formatCompact(v) : String(v))} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 }} formatter={(v: unknown, n: unknown) => [metric === "amt" ? `฿${formatCompact(Number(v))}` : formatInt(Number(v)), nameOf(sel[LETTER.indexOf(String(n))] ?? "")] as [string, string]} />
              {sel.map((_, i) => <RLine key={i} type="monotone" dataKey={LETTER[i]} stroke={COLORS[i]} strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />)}
            </LineChart>
          </ResponsiveContainer>
        </Card>

        {/* ── แยกตามมิติรอง ── */}
        <div className="grid grid-cols-12 gap-3">
          <Card className="col-span-12 xl:col-span-8 p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <SectionTitle>{L("เทียบแยกตาม", "Compare by", "按维度对比")} {DIM_TH[sec]}</SectionTitle>
              <span className="ml-auto"><Segmented size="sm" value={sec} onChange={setSecond} options={SECOND[dim].map((d) => ({ value: d, label: DIM_TH[d] }))} /></span>
            </div>
            <div className="space-y-2.5">
              {breakdown.map((r) => {
                const mx = Math.max(1, ...breakdown.flatMap((x) => x.v));
                return (
                  <div key={r.k} className="grid grid-cols-[minmax(0,180px)_1fr] gap-3 items-center">
                    <span className="text-xs truncate" title={r.label}>{r.label}</span>
                    <div className="space-y-0.5">
                      {r.v.map((v, i) => (
                        <button key={i} onClick={() => open(`${nameOf(sel[i])} · ${r.label}`, [dimStart(sel[i]), { dim: sec, value: r.k, label: r.label }])} className="w-full flex items-center gap-2 group">
                          <span className="h-2.5 rounded-full group-hover:opacity-80" style={{ width: `${Math.max(0.5, (v / mx) * 100)}%`, background: COLORS[i] }} />
                          <span className="text-[10.5px] tnum text-muted shrink-0">{v ? `฿${formatCompact(v)}` : "—"}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {!breakdown.length ? <EmptyState title={t.common.empty} /> : null}
            </div>
          </Card>
          <Card className="col-span-12 xl:col-span-4 p-5 space-y-5">
            <div>
              <SectionTitle>{L("ส่วนผสมช่องทางขาย", "Channel mix", "渠道构成")}</SectionTitle>
              <div className="mt-3 space-y-2">
                {chanMix.map((m, i) => (
                  <div key={m.k} className="flex items-center gap-2">
                    <span className="h-5 w-5 rounded grid place-items-center text-white text-[10px] font-bold shrink-0" style={{ background: COLORS[i] }}>{LETTER[i]}</span>
                    <div className="flex-1 flex h-5 rounded-md overflow-hidden bg-surface2">
                      {m.parts.map((p, j) => <div key={p.x} title={`${chan(p.x)} ${p.p.toFixed(0)}%`} className="h-full grid place-items-center text-[9.5px] text-white" style={{ width: `${p.p}%`, background: ["#132436", "#E0894F", "#9C90FC", "#3BB98C", "#F2B705", "#8F959E"][j % 6] }}>{p.p > 12 ? chan(p.x) : ""}</div>)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <SectionTitle>{L("รูปแบบตามวันในสัปดาห์ (% ของยอดตัวเอง)", "Weekday pattern (% of own sales)", "星期分布")}</SectionTitle>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <div key={d}>
                    <div className="h-20 flex items-end justify-center gap-[2px]">{wdMix.map((v, i) => <div key={i} className="w-2 rounded-t" title={`${nameOf(sel[i])} ${v[d].toFixed(0)}%`} style={{ height: `${Math.max(2, v[d] * 2.4)}px`, background: COLORS[i] }} />)}</div>
                    <span className="text-[10.5px] text-muted">{WD[d]}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </>)}
      {drill ? <SalesDrill orders={cur} prevOrders={prev} ctx={ctx} start={drill.start} title={drill.title} onClose={() => setDrill(null)} /> : null}
    </div>
  );
}
