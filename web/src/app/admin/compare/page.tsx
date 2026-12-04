"use client";
// =====================================================================
// เปรียบเทียบ — แนวคิดจากเครื่องมือวิเคราะห์ชั้นนำ:
//   • เทียบรายการ (สูงสุด 4) หรือ เทียบช่วงเวลา (ช่วงก่อน / ปีที่แล้ว / กำหนดเอง) พร้อมคอลัมน์ส่วนต่าง+% (แบบ GA4)
//   • "ทำไมต่างกัน" — หาตัวขับส่วนต่างอัตโนมัติจากทุกมิติ กดตัวขับเพื่อกรองแล้ววิเคราะห์ซ้ำได้เรื่อย ๆ (แบบ ThoughtSpot SpotIQ)
//   • สะพานยอด (waterfall) แยกส่วนต่างเป็น จำนวนบิล × ชิ้นต่อบิล × ราคาต่อชิ้น (หลัก price-volume-mix รวมกันพอดีกับส่วนต่างจริง)
//   • จุดเด่นแต่ละรายการ · แนวโน้มซ้อน/ปรับฐาน=100 · แยกมิติรอง · ส่วนผสมช่องทาง/วัน
//   • นักวิเคราะห์ AI: สรุปเหตุผล+ข้อแนะนำจากตัวเลขในหน้านี้เท่านั้น + ถามต่อได้ (ไม่ส่งข้อมูลรายบิล/ลูกค้า)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, LineChart, Line as RLine, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { GitCompareArrows, Plus, X, Crown, ArrowLeftRight, Sparkles, Wand2, Loader2, Send, Search, Filter as FilterIcon, CalendarRange, Layers } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";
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
type Mode = "items" | "period";
type Cmp = "prev" | "yoy" | "custom";
type State = { mode: Mode; dim: Dim; items: string[]; cmp: Cmp; cFrom: string; cTo: string; focus: DrillFilter[]; filter: Record<string, unknown>; metric: "amt" | "bills" | "qty"; second: DrillDim | null; indexed: boolean };
type Series = { id: string; name: string; color: string; letter: string; lines: Line[]; prev: Line[] | null; days: number; from: Date; to: Date };
const COLORS = ["#7950D8", "#E0894F", "#2EA88A", "#2F80ED"];
const LETTER = ["A", "B", "C", "D"];
const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);
const dimTh = (d: string): string => ({ brand: tr("แบรนด์", "Brand", "品牌"), product: tr("สินค้า", "Product", "商品"), branch: tr("สาขา", "Branch", "门店"), person: tr("พนักงานขาย", "Salesperson", "销售员"), channel: tr("ช่องทางขาย", "Sales channel", "销售渠道"), saleType: tr("ประเภทการขาย", "Sale type", "销售类型"), weekday: tr("วันในสัปดาห์", "Weekday", "星期"), payment: tr("วิธีชำระ", "Payment method", "支付方式"), source: tr("แหล่งข้อมูล", "Data source", "数据来源") } as Record<string, string>)[d] ?? d;
const SECOND: Record<Dim, DrillDim[]> = { brand: ["branch", "product", "channel", "person"], product: ["branch", "channel", "person"], branch: ["brand", "product", "person", "channel"], person: ["brand", "product", "branch"], channel: ["brand", "branch", "product"] };
const DRIVER_DIMS: DrillDim[] = ["branch", "brand", "product", "person", "channel", "saleType", "weekday", "payment"];
const WD_TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const wd = (i: number) => tr(WD_TH[i], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i], ["日", "一", "二", "三", "四", "五", "六"][i]);
const wdFull = (i: number) => tr(`วัน${WD_TH[i]}`, ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][i], `周${["日", "一", "二", "三", "四", "五", "六"][i]}`);
const thd = (d: Date) => d.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });

function stats(ls: Line[], days: number) {
  const bills = new Set<string>(), branches = new Set<string>(); let amt = 0, qty = 0, disc = 0, gross = 0;
  for (const l of ls) {
    amt += l.amt; qty += l.qty; bills.add(l.o.id); branches.add(l.o.branch_id);
    const share = l.o.grand_total ? l.amt / l.o.grand_total : 0; disc += (l.o.discount_total || 0) * share; gross += l.amt + (l.o.discount_total || 0) * share;
  }
  return { amt, bills: bills.size, qty, aov: bills.size ? amt / bills.size : 0, unit: qty ? amt / qty : 0, upb: bills.size ? qty / bills.size : 0, disc: gross ? (disc / gross) * 100 : 0, perDay: amt / Math.max(1, days), branches: branches.size };
}
type St = ReturnType<typeof stats>;

export default function ComparePage() {
  const { L, locale, t } = useI18n();
  const { employee } = useSession();
  const scope = useAdminScope();
  const [filter, setFilter] = useDefaultFilter();
  const [mode, setMode] = useState<Mode>("items");
  const [dim, setDim] = useState<Dim>("brand");
  const [items, setItems] = useState<string[]>([]);
  const [cmp, setCmp] = useState<Cmp>("prev");
  const [cFrom, setCFrom] = useState(""), [cTo, setCTo] = useState("");
  const [focus, setFocus] = useState<DrillFilter[]>([]);
  const [metric, setMetric] = useState<"amt" | "bills" | "qty">("amt");
  const [second, setSecond] = useState<DrillDim | null>(null);
  const [indexed, setIndexed] = useState(false);
  const [drill, setDrill] = useState<{ title: string; start: DrillFilter[]; orders?: Order[] } | null>(null);
  const [drvDim, setDrvDim] = useState<DrillDim | null>(null);

  // ── ข้อมูล ──
  const span = +filter.to - +filter.from;
  const loadRange = useMemo(() => ({ from: new Date(+filter.from - span), to: filter.to }), [filter.from, filter.to, span]);
  const yoyRange = useMemo(() => { const a = new Date(filter.from), b = new Date(filter.to); a.setFullYear(a.getFullYear() - 1); b.setFullYear(b.getFullYear() - 1); return { from: a, to: b }; }, [filter.from, filter.to]);
  const custRange = useMemo(() => (cFrom && cTo && cFrom <= cTo ? { from: new Date(`${cFrom}T00:00:00+07:00`), to: new Date(`${cTo}T23:59:59.999+07:00`) } : null), [cFrom, cTo]);
  const sales = useSalesData(loadRange);
  const yoyD = useSalesData(yoyRange, { enabled: mode === "period" && cmp === "yoy" });
  const custD = useSalesData(custRange ?? yoyRange, { enabled: mode === "period" && cmp === "custom" && !!custRange });
  const branches = useMemo(() => [...sales.branches, ...scope.branches.filter((b) => !sales.branches.some((x) => x.id === b.id))], [sales.branches, scope.branches]);
  const bName = useMemo(() => new Map(branches.map((b) => [b.id, (locale === "th" ? b.name_th ?? b.name : b.name) || b.id])), [branches, locale]);
  const brName = useMemo(() => new Map([...sales.brands, ...yoyD.brands].map((b) => [b.id, b.name])), [sales.brands, yoyD.brands]);
  const eName = useMemo(() => new Map([...sales.employees, ...yoyD.employees, ...custD.employees].map((e) => [e.id, e.nickname || e.first_name || e.id])), [sales.employees, yoyD.employees, custD.employees]);
  const brandOf = useMemo(() => new Map(branches.map((b) => [b.id, b.brand_id ?? null])), [branches]);
  const chan = (c: string) => ({ offline: L("หน้าร้าน", "In-store", "门店"), event: L("อีเว้นท์", "Event", "活动"), online_shopee: "Shopee", online_lazada: "Lazada", online_website: L("เว็บไซต์", "Website", "官网"), online_tiktok: "TikTok Shop" } as Record<string, string>)[c] ?? c;
  const ctx: DrillCtx = useMemo(() => ({
    branchName: (id) => bName.get(id) ?? id, brandName: (id) => brName.get(id) ?? id, personName: (id) => eName.get(id) ?? (id.startsWith("larkp:") ? id.slice(6) : id),
    payLabel: (m) => (t.payment as Record<string, string>)[m] ?? m, chanLabel: chan, branchBrand: (id) => brandOf.get(id) ?? null,
  }), [bName, brName, eName, brandOf, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const label = (d: DrillDim, k: string, raw?: string) => (k === "(ไม่ระบุ)" ? tr("(ไม่ระบุ)", "(Unspecified)", "(未指定)") : d === "brand" ? ctx.brandName(k) : d === "branch" ? ctx.branchName(k) : d === "person" ? ctx.personName(k) : d === "channel" ? chan(k) : d === "payment" ? ctx.payLabel(k) : d === "weekday" ? wdFull(+k) : raw ?? k);

  // ในโหมดเทียบแบรนด์ ไม่กรองแบรนด์ระดับหน้า (ให้เทียบข้ามแบรนด์ได้)
  const fx = (f: AdminFilter) => (mode === "items" && dim === "brand" ? { ...f, brandIds: [] } : f);
  const passFocus = (l: Line) => focus.every((f) => keyOf(l, f.dim) === f.value);
  const fPrev = useMemo(() => ({ ...filter, from: new Date(+filter.from - span), to: filter.from }), [filter, span]);
  const curO = useMemo(() => applyOrderFilters(sales.orders, fx(filter), { branches, products: [] }), [sales.orders, filter, branches, mode, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  const prevO = useMemo(() => applyOrderFilters(sales.orders, fx(fPrev), { branches, products: [] }), [sales.orders, fPrev, branches, mode, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  const cmpO = useMemo(() => {
    if (mode !== "period" || cmp === "prev") return prevO;
    const src = cmp === "yoy" ? yoyD : custD; const rg = cmp === "yoy" ? yoyRange : custRange;
    return rg ? applyOrderFilters(src.orders, { ...filter, from: rg.from, to: rg.to }, { branches, products: [] }) : [];
  }, [mode, cmp, prevO, yoyD, custD, yoyRange, custRange, filter, branches]);
  const allCur = useMemo(() => explode(curO, ctx), [curO, ctx]);
  const allPrev = useMemo(() => explode(prevO, ctx), [prevO, ctx]);
  const allCmp = useMemo(() => (cmpO === prevO ? allPrev : explode(cmpO, ctx)), [cmpO, prevO, allPrev, ctx]);
  const cur = useMemo(() => allCur.filter(passFocus), [allCur, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const prv = useMemo(() => allPrev.filter(passFocus), [allPrev, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const cmpL = useMemo(() => allCmp.filter(passFocus), [allCmp, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = Math.max(1, Math.round(span / 86400_000));

  // ตัวเลือกรายการ (เรียงตามยอด) — ไม่รวมก้อนสินค้าไม่มีรหัส
  const options = useMemo(() => {
    const m = new Map<string, { amt: number; label: string }>();
    for (const l of allCur) {
      const k = keyOf(l, dim);
      if (k === "(ไม่ระบุ)" || (dim === "product" && l.o.source === "lark" && !l.o.items.find((it) => (it.sku || `name:${it.name}`) === k)?.sku)) continue;
      const x = m.get(k) ?? { amt: 0, label: label(dim, k, l.productLabel) }; x.amt += l.amt; m.set(k, x);
    }
    return [...m].map(([value, x]) => ({ value, label: x.label, amount: x.amt })).sort((a, b) => b.amount - a.amount);
  }, [allCur, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (mode === "items" && options.length && !items.some((i) => options.some((o) => o.value === i))) setItems(options.slice(0, 2).map((o) => o.value)); }, [options, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = items.filter((i) => options.some((o) => o.value === i)).slice(0, 4);
  const nameOf = (k: string) => options.find((o) => o.value === k)?.label ?? label(dim, k);

  // ── ชุดที่เทียบ ──
  const series: Series[] = useMemo(() => {
    if (mode === "items") return sel.map((k, i) => ({ id: k, name: nameOf(k), color: COLORS[i], letter: LETTER[i], lines: cur.filter((l) => keyOf(l, dim) === k), prev: prv.filter((l) => keyOf(l, dim) === k), days, from: filter.from, to: filter.to }));
    const scopeK = sel[0] ?? null; // โหมดช่วงเวลา: ขอบเขตเป็นรายการเดียว (หรือทั้งหมด)
    const inScope = (l: Line) => !scopeK || keyOf(l, dim) === scopeK;
    const rg = cmp === "prev" ? { from: fPrev.from, to: fPrev.to } : cmp === "yoy" ? yoyRange : custRange ?? yoyRange;
    const d2 = Math.max(1, Math.round((+rg.to - +rg.from) / 86400_000));
    return [
      { id: "cur", name: `${L("ช่วงนี้", "This period", "本期")} ${thd(filter.from)}–${thd(filter.to)}`, color: COLORS[0], letter: "A", lines: cur.filter(inScope), prev: null, days, from: filter.from, to: filter.to },
      { id: "cmp", name: `${cmp === "prev" ? L("ช่วงก่อน", "Previous", "上期") : cmp === "yoy" ? L("ปีที่แล้ว", "Last year", "去年") : L("ช่วงที่เลือก", "Custom", "自定义")} ${thd(rg.from)}–${thd(rg.to)}`, color: COLORS[1], letter: "B", lines: cmpL.filter(inScope), prev: null, days: d2, from: rg.from, to: rg.to },
    ];
  }, [mode, sel.join(","), cur, prv, cmpL, dim, cmp, filter, fPrev, yoyRange, custRange, days]); // eslint-disable-line react-hooks/exhaustive-deps
  const S = useMemo(() => series.map((s) => ({ s, cur: stats(s.lines, s.days), prev: s.prev ? stats(s.prev, s.days) : null })), [series]);
  const total = useMemo(() => cur.reduce((x, l) => x + l.amt, 0), [cur]);
  const loading = sales.loading || (mode === "period" && cmp === "yoy" && yoyD.loading) || (mode === "period" && cmp === "custom" && !!custRange && custD.loading);

  // ── ตัวขับส่วนต่าง (A − B) ──
  const drivers = useMemo(() => {
    if (S.length < 2) return null;
    const A = series[0].lines, B = series[1].lines, D = S[0].cur.amt - S[1].cur.amt;
    const used = new Set<string>([...(mode === "items" ? [dim] : []), ...focus.map((f) => f.dim)]);
    return DRIVER_DIMS.filter((d) => !used.has(d)).map((d) => {
      const m = new Map<string, { a: number; b: number; label: string }>();
      for (const l of A) { const k = keyOf(l, d); const x = m.get(k) ?? { a: 0, b: 0, label: label(d, k, l.productLabel) }; x.a += l.amt; m.set(k, x); }
      for (const l of B) { const k = keyOf(l, d); const x = m.get(k) ?? { a: 0, b: 0, label: label(d, k, l.productLabel) }; x.b += l.amt; m.set(k, x); }
      const rows = [...m].map(([k, x]) => ({ k, ...x, diff: x.a - x.b })).sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
      const top = rows.slice(0, 3).reduce((s, r) => s + Math.abs(r.diff), 0);
      const sumAbs = rows.reduce((s, r) => s + Math.abs(r.diff), 0) || 1;
      return { d, rows, D, score: rows.length > 1 ? top / sumAbs : 0 };
    }).filter((x) => x.rows.length > 1).sort((x, y) => y.score - x.score);
  }, [S, series, focus, mode, dim]); // eslint-disable-line react-hooks/exhaustive-deps
  const drv = drivers?.find((x) => x.d === drvDim) ?? drivers?.[0] ?? null;

  // ── สะพานยอด B → A : จำนวนบิล · ชิ้นต่อบิล · ราคาต่อชิ้น (รวมกัน = ส่วนต่างจริง) ──
  const bridge = useMemo(() => {
    if (S.length < 2) return null;
    const a = S[0].cur, b = S[1].cur;
    const volume = (a.bills - b.bills) * b.aov;
    const both = a.qty > 0 && b.qty > 0;
    const upbEff = both ? a.bills * (a.upb - b.upb) * b.unit : a.bills * (a.aov - b.aov);
    const priceEff = both ? a.bills * a.upb * (a.unit - b.unit) : 0;
    return { start: b.amt, end: a.amt, steps: [{ k: "bills", label: L("จำนวนบิล", "Bills", "单数"), v: volume }, { k: "upb", label: L("ชิ้นต่อบิล", "Units/bill", "每单件数"), v: upbEff }, { k: "price", label: L("ราคาต่อชิ้น", "Price/unit", "单价"), v: priceEff }] };
  }, [S]);

  // ── แนวโน้ม ──
  const trend = useMemo(() => {
    const wk = days > 45;
    const key = (o: Order, s: Series) => {
      const d = bkkDay(saleAt(o));
      if (mode === "period") { const i = Math.max(0, Math.floor((+new Date(`${d}T12:00:00+07:00`) - +s.from) / 86400_000)); return String(wk ? Math.floor(i / 7) : i).padStart(4, "0"); }
      if (!wk) return d; const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10);
    };
    const m = new Map<string, Record<string, number | Set<string>>>();
    series.forEach((s) => { for (const l of s.lines) { const k = key(l.o, s); const row = m.get(k) ?? {}; if (metric === "bills") { const st = (row[s.letter] as Set<string>) ?? new Set<string>(); st.add(l.o.id); row[s.letter] = st; } else row[s.letter] = ((row[s.letter] as number) ?? 0) + (metric === "amt" ? l.amt : l.qty); m.set(k, row); } });
    let rows = [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([k, r]) => ({ k, ...Object.fromEntries(Object.entries(r).map(([id, v]) => [id, v instanceof Set ? v.size : Math.round(v as number)])) })) as ({ k: string } & Record<string, number>)[];
    if (indexed) { const avg = Object.fromEntries(series.map((s) => [s.letter, (rows.reduce((x, r) => x + (r[s.letter] ?? 0), 0) / Math.max(1, rows.length)) || 1])); rows = rows.map((r) => ({ ...r, ...Object.fromEntries(series.map((s) => [s.letter, Math.round(((r[s.letter] ?? 0) / avg[s.letter]) * 100)])) })); }
    return rows.map((r) => ({ ...r, x: mode === "period" ? `${wk ? L("สัปดาห์", "Wk", "周") : L("วันที่", "Day", "第")} ${+r.k + 1}` : new Date(`${r.k}T12:00:00+07:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short" }) }));
  }, [series, metric, days, mode, indexed]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── แยกตามมิติรอง / ส่วนผสม ──
  const secList: DrillDim[] = mode === "items" ? SECOND[dim] : ["branch", "brand", "product", "channel", "person"];
  const sec = second && secList.includes(second) ? second : secList[0];
  const breakdown = useMemo(() => {
    const m = new Map<string, { label: string; v: number[] }>();
    series.forEach((s, i) => { for (const l of s.lines) { const k = keyOf(l, sec); const x = m.get(k) ?? { label: label(sec, k, l.productLabel), v: series.map(() => 0) }; x.v[i] += l.amt; m.set(k, x); } });
    return [...m].map(([k, x]) => ({ k, ...x, tot: x.v.reduce((s, v) => s + v, 0) })).sort((a, b) => b.tot - a.tot).slice(0, 12);
  }, [series, sec]); // eslint-disable-line react-hooks/exhaustive-deps
  const chanMix = useMemo(() => series.map((s) => { const tot = s.lines.reduce((x, l) => x + l.amt, 0) || 1; const m = new Map<string, number>(); for (const l of s.lines) { const x = keyOf(l, "channel"); m.set(x, (m.get(x) ?? 0) + l.amt); } return [...m].map(([x, v]) => ({ x, p: (v / tot) * 100 })).sort((a, b) => b.p - a.p); }), [series]);
  const wdMix = useMemo(() => series.map((s) => { const tot = s.lines.reduce((x, l) => x + l.amt, 0) || 1; const v = new Array(7).fill(0); for (const l of s.lines) v[bkkWeekday(saleAt(l.o))] += l.amt; return v.map((x) => (x / tot) * 100); }), [series]);

  // ── ตารางคะแนน + จุดเด่น ──
  type RowK = keyof St | "share" | "growth";
  const ROWS: { k: RowK; label: string; fmt: (n: number) => string; low?: boolean; pts?: boolean }[] = [
    { k: "amt", label: L("ยอดขาย", "Sales", "销售额"), fmt: (n) => `฿${formatCompact(n)}` },
    ...(mode === "items" ? [{ k: "share" as const, label: L("สัดส่วนในยอดรวม", "Share of total", "占总额比例"), fmt: (n: number) => `${n.toFixed(1)}%`, pts: true }, { k: "growth" as const, label: L("เทียบช่วงก่อน", "vs. prior period", "对比上期"), fmt: (n: number) => (n === -999 ? L("ใหม่", "New", "新") : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`), pts: true }] : []),
    { k: "bills", label: L("จำนวนบิล", "Bills", "单数"), fmt: (n) => formatInt(n) },
    { k: "qty", label: L("ชิ้นที่ขาย", "Units sold", "售出件数"), fmt: (n) => formatInt(n) },
    { k: "aov", label: L("บิลเฉลี่ย", "Avg bill", "平均客单"), fmt: (n) => `฿${formatCompact(n)}` },
    { k: "unit", label: L("ราคาเฉลี่ย/ชิ้น", "Avg price/unit", "平均单价"), fmt: (n) => `฿${formatCompact(n)}` },
    { k: "upb", label: L("ชิ้นต่อบิล", "Units/bill", "每单件数"), fmt: (n) => n.toFixed(2) },
    { k: "disc", label: L("% ส่วนลด", "% discount", "折扣%"), fmt: (n) => `${n.toFixed(1)}%`, low: true, pts: true },
    { k: "perDay", label: L("ยอดต่อวัน", "Sales/day", "日均销售"), fmt: (n) => `฿${formatCompact(n)}` },
    ...(mode === "period" || dim !== "branch" ? [{ k: "branches" as const, label: L("จำนวนสาขาที่ขาย", "Selling branches", "有销售门店数"), fmt: (n: number) => formatInt(n) }] : []),
  ];
  const valOf = (x: (typeof S)[number], k: RowK) => (k === "share" ? (total ? (x.cur.amt / total) * 100 : 0) : k === "growth" ? (x.prev ? pct(x.cur.amt, x.prev.amt) ?? -999 : -999) : (x.cur[k] as number));
  const strengths = useMemo(() => S.map((x, i) => ROWS.filter((r) => r.k !== "growth" && r.k !== "share" && r.k !== "branches").flatMap((r) => {
    const others = S.filter((_, j) => j !== i).map((o) => valOf(o, r.k)); if (!others.length) return [];
    const v = valOf(x, r.k), best = r.low ? Math.min(...others) : Math.max(...others);
    const lead = r.low ? (best ? ((best - v) / best) * 100 : 0) : best ? ((v - best) / best) * 100 : 0;
    return lead > 10 ? [{ label: r.label, lead, v: r.fmt(v) }] : [];
  }).sort((a, b) => b.lead - a.lead).slice(0, 4)), [S, mode, dim]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── AI ──
  const [ai, setAi] = useState<{ headline: string; why: string[]; actions: string[]; watch?: string[]; questions: string[]; provider: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false), [aiErr, setAiErr] = useState("");
  const [chat, setChat] = useState<{ role: "user" | "assistant"; content: string }[]>([]), [q, setQ] = useState("");
  const summary = () => ({
    mode, compare_by: mode === "items" ? dimTh(dim) : cmp, period: `${thd(filter.from)}–${thd(filter.to)}`, focus: focus.map((f) => `${dimTh(f.dim)}=${f.label}`),
    series: S.map((x) => ({ name: x.s.name, sales: Math.round(x.cur.amt), bills: x.cur.bills, units: Math.round(x.cur.qty), avg_bill: Math.round(x.cur.aov), avg_unit_price: Math.round(x.cur.unit), units_per_bill: +x.cur.upb.toFixed(2), discount_pct: +x.cur.disc.toFixed(1), sales_per_day: Math.round(x.cur.perDay), branches_selling: x.cur.branches, growth_vs_prev_pct: x.prev ? +(pct(x.cur.amt, x.prev.amt) ?? 0).toFixed(1) : null, share_of_total_pct: mode === "items" && total ? +((x.cur.amt / total) * 100).toFixed(1) : null })),
    gap_A_minus_B: S.length > 1 ? Math.round(S[0].cur.amt - S[1].cur.amt) : null,
    bridge_B_to_A: bridge ? Object.fromEntries(bridge.steps.map((s) => [s.label, Math.round(s.v)])) : null,
    drivers: drivers?.slice(0, 3).map((x) => ({ by: dimTh(x.d), top: x.rows.slice(0, 6).map((r) => ({ name: r.label, A: Math.round(r.a), B: Math.round(r.b), diff: Math.round(r.diff) })) })),
    breakdown: { by: dimTh(sec), rows: breakdown.slice(0, 8).map((r) => ({ name: r.label, ...Object.fromEntries(series.map((s, i) => [s.letter, Math.round(r.v[i])])) })) },
    channel_mix: series.map((s, i) => ({ name: s.name, mix: chanMix[i].slice(0, 4).map((p) => `${chan(p.x)} ${p.p.toFixed(0)}%`) })),
    caveats: ["Legacy (Lark) data may lag a few days behind POS", "Lark lines without SKU are excluded from product comparisons", "Sales are allocated to line items proportionally from real bill totals"],
  });
  async function analyze() {
    setAiBusy(true); setAiErr(""); setChat([]);
    try { const r = await fetch("/api/ai/compare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "analyze", summary: summary() }) }); const j = await r.json(); if (!r.ok) throw Error(j.error); setAi({ ...j.analysis, provider: j.provider }); }
    catch (e) { setAiErr(e instanceof Error ? e.message : String(e)); } finally { setAiBusy(false); }
  }
  async function ask(question: string) {
    if (!question.trim()) return;
    const hist = [...chat, { role: "user" as const, content: question }]; setChat(hist); setQ(""); setAiBusy(true); setAiErr("");
    try { const r = await fetch("/api/ai/compare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "chat", summary: summary(), history: chat, question }) }); const j = await r.json(); if (!r.ok) throw Error(j.error); setChat([...hist, { role: "assistant", content: j.answer }]); }
    catch (e) { setAiErr(e instanceof Error ? e.message : String(e)); } finally { setAiBusy(false); }
  }
  useEffect(() => { setAi(null); setChat([]); }, [mode, dim, sel.join(","), cmp, focus.length, filter.from, filter.to]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── มุมมอง ──
  const state: State = { mode, dim, items: sel, cmp, cFrom, cTo, focus, filter: { ...filter, from: filter.from.toISOString(), to: filter.to.toISOString() }, metric, second, indexed };
  const apply = (s: State) => {
    const f = s.filter as Record<string, unknown> & { range?: RangeKey; from?: string; to?: string }; const range = (f.range ?? "30d") as RangeKey;
    const d = range === "custom" && f.from && f.to ? { from: new Date(f.from), to: new Date(f.to) } : rangeToDates(range);
    setFilter({ ...EMPTY_FILTER, ...(f as object), range, ...d } as AdminFilter); setMode(s.mode ?? "items"); setDim(s.dim ?? "brand"); setItems(s.items ?? []); setCmp(s.cmp ?? "prev"); setCFrom(s.cFrom ?? ""); setCTo(s.cTo ?? ""); setFocus(s.focus ?? []); setMetric(s.metric ?? "amt"); setSecond(s.second ?? null); setIndexed(!!s.indexed);
  };
  const open = (title: string, start: DrillFilter[], orders?: Order[]) => setDrill({ title, start: [...focus, ...start], orders });
  const seriesStart = (s: Series): DrillFilter[] => (mode === "items" ? [{ dim, value: s.id, label: s.name }] : []);
  const seriesOrders = (s: Series) => (mode === "period" && s.id === "cmp" ? cmpO : curO);

  if (employee && !can(employee, "report.compare")) return <div className="p-6 text-sm text-muted">{L("ไม่มีสิทธิ์ใช้การเปรียบเทียบ", "No access to compare", "无对比权限")}</div>;
  const ready = S.length >= 2 && !loading;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-[22px] font-extrabold tracking-tight flex items-center gap-2"><GitCompareArrows size={20} className="text-brand" />{L("เปรียบเทียบ", "Compare", "对比")}</h1>
          <p className="text-xs text-muted mt-1">{L("เทียบรายการหรือช่วงเวลา · หาสาเหตุที่ต่างกันอัตโนมัติ · ให้ AI สรุปและตอบคำถาม", "Compare items or periods · automatic 'why' · AI analyst", "对比项目或时段 · 自动归因 · AI 分析")}</p>
        </div>
      </div>
      <FilterBar value={filter} onChange={setFilter} branches={scope.branches} brands={scope.brands} hideViews
        extra={<PageViews<State> report="compare" state={state} onApply={apply} normalize={(x) => ({ ...x, filter: x.filter?.range === "custom" ? x.filter : { ...x.filter, from: null, to: null } })} />} />

      {/* ── ตั้งค่าการเปรียบเทียบ ── */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span data-guide="compare-mode" className="inline-flex"><Segmented size="sm" value={mode} onChange={(v) => { setMode(v); setFocus([]); setItems([]); }} options={[{ value: "items" as Mode, label: L("เทียบรายการ", "Items", "项目") }, { value: "period" as Mode, label: L("เทียบช่วงเวลา", "Periods", "时段") }]} /></span>
          <span className="w-px h-5 bg-line" />
          <span className="text-xs text-muted">{mode === "items" ? L("เทียบ", "Compare", "对比") : L("ขอบเขต", "Scope", "范围")}</span>
          <span data-guide="compare-dim" className="inline-flex"><Segmented size="sm" value={dim} onChange={(v) => { setDim(v); setItems([]); setSecond(null); setFocus([]); }} options={(["brand", "product", "branch", "person", "channel"] as Dim[]).map((d) => ({ value: d, label: dimTh(d) }))} /></span>
          {mode === "period" ? (<>
            <span className="w-px h-5 bg-line" />
            <span className="text-xs text-muted inline-flex items-center gap-1"><CalendarRange size={13} />{L("เทียบกับ", "vs", "对比")}</span>
            <Segmented size="sm" value={cmp} onChange={setCmp} options={[{ value: "prev" as Cmp, label: L("ช่วงก่อนหน้า", "Previous period", "上期") }, { value: "yoy" as Cmp, label: L("ปีที่แล้ว", "Last year", "去年同期") }, { value: "custom" as Cmp, label: L("กำหนดเอง", "Custom", "自定义") }]} />
            {cmp === "custom" ? <span className="inline-flex items-center gap-1 text-xs"><input type="date" value={cFrom} onChange={(e) => setCFrom(e.target.value)} className="h-8 px-2 rounded-lg border border-line bg-surface" />–<input type="date" value={cTo} onChange={(e) => setCTo(e.target.value)} className="h-8 px-2 rounded-lg border border-line bg-surface" /></span> : null}
          </>) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "items" ? sel.map((k, i) => (
            <span key={k} className="h-10 pl-1.5 pr-1 rounded-xl border-2 inline-flex items-center gap-2 bg-surface max-w-[300px]" style={{ borderColor: COLORS[i] }}>
              <span className="h-7 w-7 rounded-lg grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: COLORS[i] }}>{LETTER[i]}</span>
              <span className="text-[13px] font-medium truncate" title={nameOf(k)}>{nameOf(k)}</span>
              <button onClick={() => setItems(sel.filter((x) => x !== k))} className="h-6 w-6 grid place-items-center rounded-md text-muted hover:text-danger"><X size={13} /></button>
            </span>
          )) : (
            <span className="h-10 px-3 rounded-xl border border-line inline-flex items-center gap-2 text-[13px]">{sel[0] ? <>{nameOf(sel[0])}<button onClick={() => setItems([])} className="text-muted hover:text-danger"><X size={13} /></button></> : L(`ทุก${dimTh(dim)}`, `All`, "全部")}</span>
          )}
          {mode === "items" && sel.length === 2 ? <button onClick={() => setItems([sel[1], sel[0]])} title={L("สลับ A/B", "Swap", "交换")} className="h-8 w-8 grid place-items-center rounded-lg border border-line text-muted hover:text-ink"><ArrowLeftRight size={14} /></button> : null}
          {mode === "period" || sel.length < 4 ? <span data-guide="compare-add" className="inline-flex"><DropdownFilter single label={mode === "items" ? L(`เพิ่ม${dimTh(dim)}`, "Add", "添加") : L(`เลือก${dimTh(dim)}`, "Pick", "选择")} icon={<Plus size={13} />} width={340}
            selected={[]} onChange={(v) => v[0] && setItems(mode === "items" ? [...sel, v[0]].slice(0, 4) : [v[0]])} options={options.filter((o) => !sel.includes(o.value)).slice(0, 300)} /></span> : null}
        </div>
        {focus.length ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-line">
            <span className="text-[11px] text-muted inline-flex items-center gap-1"><FilterIcon size={11} />{L("เจาะลงที่", "Focused on", "聚焦")}</span>
            {focus.map((f, i) => <span key={i} className="h-7 pl-2.5 pr-1 rounded-full bg-brand/[0.08] text-[11.5px] inline-flex items-center gap-1">{dimTh(f.dim)}: {f.label}<button onClick={() => setFocus(focus.slice(0, i))} className="h-5 w-5 grid place-items-center rounded-full hover:bg-brand/15"><X size={11} /></button></span>)}
            <button onClick={() => setFocus([])} className="text-[11px] text-muted hover:text-ink">{L("ล้าง", "Clear", "清除")}</button>
          </div>
        ) : null}
      </Card>

      {loading && !S.some((x) => x.cur.amt) ? <Card className="p-10 text-center text-sm text-muted"><Loader2 className="animate-spin inline mr-2" size={16} />{L("กำลังโหลดข้อมูล…", "Loading…", "加载中…")}</Card>
        : S.length < 2 ? <Card className="p-10"><EmptyState icon={<GitCompareArrows size={24} />} title={L("เลือกอย่างน้อย 2 รายการเพื่อเปรียบเทียบ", "Pick at least 2 to compare", "至少选择 2 项")} /></Card> : (<>

        {/* ── นักวิเคราะห์ AI ── */}
        <Card data-guide="compare-ai" className="p-4 bg-gradient-to-br from-brand/[0.07] to-transparent">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold flex items-center gap-2"><Wand2 size={15} className="text-brand" />{L("นักวิเคราะห์ AI", "AI analyst", "AI 分析师")}</p>
            <span className="text-[11px] text-muted">{L("อ่านตัวเลขในหน้านี้เท่านั้น ไม่เห็นข้อมูลรายบิล/ลูกค้า", "Reads only the numbers on this page", "仅读取本页数字")}</span>
            <button onClick={() => void analyze()} disabled={aiBusy || !ready} className="ml-auto h-9 px-4 rounded-xl bg-brand text-brandInk text-sm inline-flex items-center gap-2 disabled:opacity-50">{aiBusy && !chat.length ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}{ai ? L("วิเคราะห์ใหม่", "Re-analyze", "重新分析") : L("ให้ AI อธิบายว่าทำไมต่างกัน", "Explain the difference", "解释差异")}</button>
          </div>
          {aiErr ? <p className="text-xs text-danger mt-2">{aiErr}</p> : null}
          {ai ? (
            <div className="mt-3 space-y-3">
              <p className="text-[15px] font-semibold leading-snug">{ai.headline}</p>
              <div className="grid md:grid-cols-2 gap-3">
                <div><p className="text-[11px] text-muted mb-1">{L("ทำไม", "Why", "原因")}</p><ul className="space-y-1.5">{ai.why?.map((w, i) => <li key={i} className="text-[13px] flex gap-2"><span className="text-brand">•</span>{w}</li>)}</ul></div>
                <div><p className="text-[11px] text-muted mb-1">{L("ควรทำอะไรต่อ", "What to do", "建议")}</p><ul className="space-y-1.5">{ai.actions?.map((w, i) => <li key={i} className="text-[13px] flex gap-2"><span className="text-ok">→</span>{w}</li>)}</ul>
                  {ai.watch?.length ? <><p className="text-[11px] text-muted mt-2 mb-1">{L("ข้อควรระวัง", "Watch out", "注意")}</p><ul className="space-y-1">{ai.watch.map((w, i) => <li key={i} className="text-[12px] text-warn">⚠ {w}</li>)}</ul></> : null}</div>
              </div>
              {chat.length ? (
                <div className="space-y-2 border-t border-line pt-3">
                  {chat.map((m, i) => <div key={i} className={`text-[13px] rounded-xl px-3 py-2 whitespace-pre-wrap ${m.role === "user" ? "bg-ink text-surface ml-auto max-w-[80%] w-fit" : "bg-surface border border-line"}`}>{m.content}</div>)}
                  {aiBusy ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
                </div>
              ) : null}
              <div className="flex flex-wrap gap-1.5">{ai.questions?.map((qq) => <button key={qq} disabled={aiBusy} onClick={() => void ask(qq)} className="h-7 px-2.5 rounded-full border border-line bg-surface text-xs hover:border-brand hover:text-brand disabled:opacity-50">{qq}</button>)}</div>
              <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex gap-2">
                <input value={q} onChange={(e) => setQ(e.target.value)} disabled={aiBusy} placeholder={L("ถามต่อ เช่น ‘ถ้าจะให้ B ไล่ทัน A ควรเริ่มที่สาขาไหน’", "Ask a follow-up…", "继续提问…")} className="flex-1 h-9 px-3 rounded-xl border border-line bg-surface text-sm" />
                <button disabled={aiBusy || !q.trim()} className="h-9 px-3 rounded-xl bg-ink text-surface text-sm inline-flex items-center gap-1.5 disabled:opacity-50"><Send size={13} />{L("ถาม", "Ask", "提问")}</button>
              </form>
              <p className="text-[10.5px] text-muted">{L("ผู้วิเคราะห์", "Model", "模型")}: {ai.provider === "anthropic" ? "Claude" : "DeepSeek"}</p>
            </div>
          ) : null}
        </Card>

        {/* ── ตารางคะแนน ── */}
        <Card data-guide="compare-scoreboard" className="p-0 overflow-hidden">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line">
                <th className="text-left font-medium text-muted text-xs px-4 py-3 w-[170px]">{L("ตัวชี้วัด", "Metric", "指标")}</th>
                {S.map((x) => <th key={x.s.id} className="text-right px-4 py-3"><span className="inline-flex items-center gap-1.5 justify-end"><span className="h-5 w-5 rounded grid place-items-center text-white text-[10px] font-bold" style={{ background: x.s.color }}>{x.s.letter}</span><span className="text-[13px] font-semibold truncate max-w-[200px]" title={x.s.name}>{x.s.name}</span></span></th>)}
                {S.length === 2 ? <><th className="text-right font-medium text-muted text-xs px-4 py-3">{L("ส่วนต่าง A−B", "A−B", "差额")}</th><th className="text-right font-medium text-muted text-xs px-4 py-3">%</th></> : null}
              </tr></thead>
              <tbody>{ROWS.map((r) => {
                const vals = S.map((x) => valOf(x, r.k)); const valid = vals.filter((v) => v !== -999);
                const best = valid.length > 1 ? (r.low ? Math.min(...valid) : Math.max(...valid)) : null;
                const diff = S.length === 2 && vals[0] !== -999 && vals[1] !== -999 ? vals[0] - vals[1] : null;
                const dp = S.length === 2 && !r.pts && vals[1] > 0 ? pct(vals[0], vals[1]) : null;
                const good = diff == null ? null : r.low ? diff <= 0 : diff >= 0;
                return (
                  <tr key={r.label} className="border-b border-line/50">
                    <td className="px-4 py-2.5 text-xs text-muted">{r.label}</td>
                    {S.map((x, i) => <td key={x.s.id} onClick={() => open(x.s.name, seriesStart(x.s), seriesOrders(x.s))} className={`px-4 py-2.5 text-right tnum cursor-pointer hover:bg-surface2 ${vals[i] === best ? "font-semibold" : ""}`}>{vals[i] === best ? <Crown size={12} className="inline mr-1 -mt-0.5" style={{ color: x.s.color }} /> : null}{r.fmt(vals[i])}</td>)}
                    {S.length === 2 ? <><td className={`px-4 py-2.5 text-right tnum text-xs ${good == null ? "" : good ? "text-ok" : "text-danger"}`}>{diff == null ? "—" : r.pts ? `${diff >= 0 ? "+" : ""}${diff.toFixed(1)} ${L("จุด", "pts", "个点")}` : `${diff >= 0 ? "+" : "−"}${r.fmt(Math.abs(diff))}`}</td>
                      <td className={`px-4 py-2.5 text-right tnum text-xs ${dp == null ? "text-muted" : (r.low ? dp <= 0 : dp >= 0) ? "text-ok" : "text-danger"}`}>{dp == null ? "—" : `${dp >= 0 ? "+" : ""}${dp.toFixed(1)}%`}</td></> : null}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Card>

        {/* ── ทำไมต่างกัน + สะพานยอด ── */}
        <div className="grid grid-cols-12 gap-3">
          <Card data-guide="compare-why" className="col-span-12 xl:col-span-7 p-5">
            <SectionTitle right={<span className="text-[11px] text-muted">{L("กดรายการเพื่อเจาะลงแล้ววิเคราะห์ซ้ำ", "Click to focus & re-analyze", "点击聚焦重新分析")}</span>}>
              <span className="inline-flex items-center gap-1.5"><Search size={14} />{L(`ทำไม ${S[0].s.letter} กับ ${S[1].s.letter} ต่างกัน ฿${formatCompact(Math.abs(S[0].cur.amt - S[1].cur.amt))}`, "Why they differ", "差异原因")}</span>
            </SectionTitle>
            {drivers?.length ? (<>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {drivers.slice(0, 6).map((x, i) => <button key={x.d} onClick={() => setDrvDim(x.d)} className={`h-7 px-2.5 rounded-full text-[11.5px] border ${drv?.d === x.d ? "bg-ink text-surface border-ink" : "border-line hover:border-ink/40"}`}>{dimTh(x.d)}{i === 0 ? <span className="ml-1 opacity-70">★</span> : null}</button>)}
              </div>
              {drv ? (
                <div className="mt-3 space-y-1.5">
                  {(() => { const mx = Math.max(1, ...drv.rows.slice(0, 8).map((r) => Math.abs(r.diff))); return drv.rows.slice(0, 8).map((r) => (
                    <button key={r.k} onClick={() => setFocus([...focus, { dim: drv.d, value: r.k, label: r.label }])} className="w-full grid grid-cols-[minmax(0,170px)_1fr_auto] gap-2 items-center text-left rounded-lg px-1.5 py-1 hover:bg-surface2 group">
                      <span className="text-xs truncate group-hover:text-brand" title={r.label}>{r.label}</span>
                      <span className="relative h-4"><span className="absolute top-0 bottom-0 left-1/2 w-px bg-line" />
                        <span className="absolute top-0.5 bottom-0.5 rounded" style={{ background: r.diff >= 0 ? S[0].s.color : S[1].s.color, width: `${(Math.abs(r.diff) / mx) * 50}%`, ...(r.diff >= 0 ? { left: "50%" } : { right: "50%" }) }} /></span>
                      <span className="text-[11px] tnum w-40 text-right"><b>{r.diff >= 0 ? "+" : "−"}฿{formatCompact(Math.abs(r.diff))}</b> <span className="text-muted">({formatCompact(r.a)} / {formatCompact(r.b)})</span></span>
                    </button>
                  )); })()}
                  <p className="text-[10.5px] text-muted pt-1">{L(`แท่งขวา = ${S[0].s.letter} มากกว่า · แท่งซ้าย = ${S[1].s.letter} มากกว่า · ★ = มิติที่อธิบายส่วนต่างได้ชัดที่สุด`, "Right = A higher · Left = B higher · ★ = most explanatory", "右=A高 左=B高")}</p>
                </div>
              ) : null}
            </>) : <EmptyState title={t.common.empty} />}
          </Card>
          <Card className="col-span-12 xl:col-span-5 p-5">
            <SectionTitle><span className="inline-flex items-center gap-1.5"><Layers size={14} />{L(`สะพานยอด ${S[1].s.letter} → ${S[0].s.letter}`, "Bridge B → A", "差异分解")}</span></SectionTitle>
            {bridge ? (() => {
              type P = { label: string; v: number; base: number; total: boolean; color: string };
              const pts: P[] = [{ label: S[1].s.letter, v: bridge.start, base: 0, total: true, color: S[1].s.color }];
              let run = bridge.start;
              for (const s of bridge.steps) { pts.push({ label: s.label, v: s.v, base: s.v >= 0 ? run : run + s.v, total: false, color: s.v >= 0 ? "rgb(var(--c-ok))" : "rgb(var(--c-danger))" }); run += s.v; }
              pts.push({ label: S[0].s.letter, v: bridge.end, base: 0, total: true, color: S[0].s.color });
              const mx = Math.max(1, ...pts.map((p) => (p.total ? p.v : p.base + Math.abs(p.v))));
              return (
                <div className="mt-4">
                  <div className="flex gap-3 h-44">
                    {pts.map((p, i) => (
                      <div key={i} className="flex-1 h-full relative">
                        <div className="absolute inset-x-0 rounded-md" style={{ bottom: `${(p.base / mx) * 100}%`, height: `${Math.max(1, ((p.total ? p.v : Math.abs(p.v)) / mx) * 100)}%`, background: p.color, opacity: p.total ? 1 : 0.85 }} />
                        <span className="absolute inset-x-0 text-center text-[10.5px] tnum" style={{ bottom: `calc(${((p.base + (p.total ? p.v : Math.abs(p.v))) / mx) * 100}% + 2px)` }}>{p.total ? `฿${formatCompact(p.v)}` : `${p.v >= 0 ? "+" : "−"}฿${formatCompact(Math.abs(p.v))}`}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-3 mt-1.5">{pts.map((p, i) => <span key={i} className="flex-1 text-center text-[11px] text-muted">{p.label}</span>)}</div>
                  <p className="text-[11px] text-muted mt-3 leading-relaxed">{L("ส่วนต่างทั้งหมดแยกเป็น 3 ส่วน (รวมกันพอดี): ขายได้บิลมาก/น้อยกว่า · ลูกค้าซื้อชิ้นต่อบิลมาก/น้อยกว่า · ราคาต่อชิ้นสูง/ต่ำกว่า", "Gap = bills effect + units-per-bill effect + price effect (sums exactly)", "差异=单数+件/单+单价")}</p>
                </div>
              );
            })() : null}
          </Card>
        </div>

        {/* ── จุดเด่น ── */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2" style={{ gridTemplateColumns: `repeat(${S.length}, minmax(0, 1fr))` }}>
          {S.map((x, i) => (
            <Card key={x.s.id} className="p-4 border-t-[3px]" style={{ borderTopColor: x.s.color }}>
              <p className="text-xs font-semibold truncate" title={x.s.name}>{x.s.letter} · {x.s.name}</p>
              <p className="text-[11px] text-muted mt-1 mb-2">{L("จุดเด่นเทียบตัวอื่น", "Strengths vs others", "相对优势")}</p>
              {strengths[i]?.length ? <ul className="space-y-1">{strengths[i].map((s) => <li key={s.label} className="text-[12px] flex justify-between gap-2"><span>{s.label} <span className="text-muted">{s.v}</span></span><span className="text-ok tnum">+{s.lead.toFixed(0)}%</span></li>)}</ul> : <p className="text-[12px] text-muted">{L("ไม่มีจุดที่นำชัดเจน (>10%)", "No clear lead (>10%)", "无明显优势")}</p>}
            </Card>
          ))}
        </div>

        {/* ── แนวโน้ม ── */}
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <SectionTitle>{L("แนวโน้ม", "Trend", "趋势")} <span className="text-xs text-muted font-normal">{mode === "period" ? L("เรียงตามวันที่ของแต่ละช่วง", "aligned by day", "按天对齐") : days > 45 ? L("รายสัปดาห์", "weekly", "按周") : L("รายวัน", "daily", "按日")}</span></SectionTitle>
            <span className="ml-auto flex items-center gap-2">
              <button onClick={() => setIndexed((v) => !v)} className={`h-8 px-2.5 rounded-lg border text-xs ${indexed ? "bg-ink text-surface border-ink" : "border-line"}`} title={L("ปรับให้ค่าเฉลี่ยของแต่ละรายการ = 100 เพื่อเทียบรูปแบบแม้ขนาดต่างกัน", "Rebase each series to 100", "各自基准=100")}>{L("ปรับฐาน = 100", "Index = 100", "基准=100")}</button>
              <Segmented size="sm" value={metric} onChange={setMetric} options={[{ value: "amt" as const, label: L("ยอดขาย", "Sales", "销售额") }, { value: "bills" as const, label: L("บิล", "Bills", "单数") }, { value: "qty" as const, label: L("ชิ้น", "Units", "件数") }]} />
            </span>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-line))" vertical={false} />
              <XAxis dataKey="x" tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis tick={{ fontSize: 11, fill: "rgb(var(--c-muted))" }} tickLine={false} axisLine={false} width={52} tickFormatter={(v) => (indexed ? String(v) : metric === "amt" ? formatCompact(v) : String(v))} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 }} formatter={(v: unknown, n: unknown) => [indexed ? String(v) : metric === "amt" ? `฿${formatCompact(Number(v))}` : formatInt(Number(v)), series.find((s) => s.letter === n)?.name ?? String(n)] as [string, string]} />
              {series.map((s) => <RLine key={s.letter} type="monotone" dataKey={s.letter} stroke={s.color} strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} strokeDasharray={mode === "period" && s.id === "cmp" ? "5 4" : undefined} />)}
            </LineChart>
          </ResponsiveContainer>
        </Card>

        {/* ── แยกตามมิติรอง + ส่วนผสม ── */}
        <div className="grid grid-cols-12 gap-3">
          <Card className="col-span-12 xl:col-span-8 p-5">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <SectionTitle>{L("เทียบแยกตาม", "Compare by", "按维度对比")} {dimTh(sec)}</SectionTitle>
              <span className="ml-auto"><Segmented size="sm" value={sec} onChange={setSecond} options={secList.map((d) => ({ value: d, label: dimTh(d) }))} /></span>
            </div>
            <div className="space-y-2.5">
              {breakdown.map((r) => { const mx = Math.max(1, ...breakdown.flatMap((x) => x.v)); return (
                <div key={r.k} className="grid grid-cols-[minmax(0,180px)_1fr] gap-3 items-center">
                  <span className="text-xs truncate" title={r.label}>{r.label}</span>
                  <div className="space-y-0.5">{r.v.map((v, i) => (
                    <button key={i} onClick={() => open(`${series[i].name} · ${r.label}`, [...seriesStart(series[i]), { dim: sec, value: r.k, label: r.label }], seriesOrders(series[i]))} className="w-full flex items-center gap-2 group">
                      <span className="h-2.5 rounded-full group-hover:opacity-80" style={{ width: `${Math.max(0.5, (v / mx) * 100)}%`, background: series[i].color }} />
                      <span className="text-[10.5px] tnum text-muted shrink-0">{v ? `฿${formatCompact(v)}` : "—"}</span>
                    </button>))}</div>
                </div>); })}
              {!breakdown.length ? <EmptyState title={t.common.empty} /> : null}
            </div>
          </Card>
          <Card className="col-span-12 xl:col-span-4 p-5 space-y-5">
            <div>
              <SectionTitle>{L("ส่วนผสมช่องทางขาย", "Channel mix", "渠道构成")}</SectionTitle>
              <div className="mt-3 space-y-2">{chanMix.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded grid place-items-center text-white text-[10px] font-bold shrink-0" style={{ background: series[i].color }}>{series[i].letter}</span>
                  <div className="flex-1 flex h-5 rounded-md overflow-hidden bg-surface2">{m.map((p, j) => <div key={p.x} title={`${chan(p.x)} ${p.p.toFixed(0)}%`} className="h-full grid place-items-center text-[9.5px] text-white" style={{ width: `${p.p}%`, background: ["#132436", "#E0894F", "#9C90FC", "#3BB98C", "#F2B705", "#8F959E"][j % 6] }}>{p.p > 12 ? chan(p.x) : ""}</div>)}</div>
                </div>))}</div>
            </div>
            <div>
              <SectionTitle>{L("รูปแบบตามวันในสัปดาห์ (% ของยอดตัวเอง)", "Weekday pattern", "星期分布")}</SectionTitle>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <div key={d}><div className="h-20 flex items-end justify-center gap-[2px]">{wdMix.map((v, i) => <div key={i} className="w-2 rounded-t" title={`${series[i].name} ${v[d].toFixed(0)}%`} style={{ height: `${Math.max(2, v[d] * 2.4)}px`, background: series[i].color }} />)}</div>
                  <span className="text-[10.5px] text-muted">{wd(d)}</span></div>))}</div>
            </div>
          </Card>
        </div>
      </>)}
      {drill ? <SalesDrill orders={drill.orders ?? curO} prevOrders={prevO} ctx={ctx} start={drill.start} title={drill.title} onClose={() => setDrill(null)} /> : null}
    </div>
  );
}
