"use client";
// =====================================================================
// ผู้ช่วย AI · แดชบอร์ดอัจฉริยะ (รวมหน้า AI เดิม + AI Studio)
//   แหล่งข้อมูลหลายชุด (ยอดขาย/มุมมองตาราง/สต๊อก/ลูกค้า) · คลังแดชบอร์ดสำเร็จรูป · AI ออกแบบหลายรอบ (สมมติฐาน→ทดลองคำนวณ→ออกแบบ→ตรวจ)
//   กดกราฟเพื่อเจาะข้อมูล · ตัวกรองทั้งแดชบอร์ด · ย้อนกลับ/ทำซ้ำ · Excel · บันทึก/แชร์ (ทีม/รายคน/ลิงก์สาธารณะ + ประวัติ) · ข้อสังเกต→งานติดตาม
//   เข้ามาได้จาก ?view=<มุมมองตาราง> · ?source=sales|stock|customers · ?dash=<แดชบอร์ดที่บันทึก>
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Wand2, Loader2, Send, Save, Trash2, Database, Table2, Boxes, Users, ReceiptText, Rows3, Sparkles, CheckCircle2, AlertTriangle, Search, FlaskConical, ShieldCheck, Lightbulb, LayoutGrid, Share2, X, Undo2, Redo2, FileDown, ListPlus, ChevronDown, ChevronUp, Filter as FilterIcon, LayoutTemplate, Wrench, MessageSquarePlus, Briefcase, Store, ShoppingBag, UserRound, Tag, CreditCard, Clock, Award, TrendingUp, Ban } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { useToast } from "@/components/toast-host";
import { useSalesData } from "@/lib/hooks/use-sales-data";
import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";
import { useAdminScope, rangeToDates, type RangeKey } from "@/components/admin/filters";
import { listCategories, stockAll } from "@/lib/data/repo";
import type { CustomerRow, Ref } from "@/lib/ai/studio/datasets";
import { buildDatasets, prevRangeOf, type SrcKey, type SheetViewLite } from "@/lib/ai/studio/build";
import { runStudioAgent, type Progress, type Turn } from "@/lib/ai/studio/agent-client";
import { lintDashboard } from "@/lib/ai/studio/lint";
import { TEMPLATES, TEMPLATE_GROUPS, SKILLS, type Template } from "@/lib/ai/studio/templates";
import { tx } from "@/lib/ai/studio/i18n";
import type { Dataset, Filter, StudioDashboard, StudioWidget, Viz } from "@/lib/ai/studio/types";
import { WidgetView, computeWidget, label as dimLabel, DrillHint, type DrillSel } from "@/components/admin/ai-studio/widget-view";
import { DrillDrawer } from "@/components/admin/ai-studio/drill-drawer";
import { CardEditor } from "@/components/admin/ai-studio/card-editor";
import { BizInsights } from "@/components/admin/ai-studio/biz-insights";
import { DataGrid, type GridState } from "@/components/admin/ai-studio/data-grid";
import { DashFilterBar } from "@/components/admin/ai-studio/dash-filter-bar";
import { BorderBeam } from "@/components/ui/border-beam";
import { VoicePoweredOrb } from "@/components/ui/voice-orb-lazy"; // โหลด WebGL ทีหลัง
import { ShareCenter } from "@/components/admin/share-center";
import { downloadExcel } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { addTask } from "@/lib/ai/tasks";
import type { StockLevel } from "@/lib/types";

type Saved = { id: string; name: string; mine: boolean; owner: string; shared: boolean; updated_at: string };
type Sources = { keys: SrcKey[]; range: RangeKey; viewId?: string | null; grid?: GridState };
const VIZ_LABEL: Record<Viz, string> = { kpi: "ตัวเลข KPI", kpi_top: "KPI หมวดเด่น", line: "เส้น", area: "พื้นที่", bar: "แท่ง", hbar: "แท่งนอน", stacked_bar: "แท่งซ้อน", bar100: "แท่ง 100%", donut: "วงกลม", table: "ตาราง", pivot: "ตารางไขว้", heatmap: "แผนที่ความร้อน", scatter: "กระจาย" };
const RANGES = (): [RangeKey, string][] => [["7d", tr("7 วัน", "7 days", "7天")], ["30d", tr("30 วัน", "30 days", "30天")], ["mtd", tr("เดือนนี้", "This month", "本月")], ["ytd", tr("ปีนี้", "This year", "今年")], ["all", tr("ทั้งหมด", "All", "全部")]];
const filterText = (f: Filter) => (f.op === "is_null" ? tr("(ไม่ระบุ)", "(Unspecified)", "(未指定)") : dimLabel(f.value));

export default function AiAssistantPage() {
  const { locale, L } = useI18n();
  const { employee } = useSession();
  const toast = useToast();
  const scope = useAdminScope();
  const [products] = useCatalogProducts();
  const showCost = !!employee && can(employee, "report.cost");

  // ── แหล่งข้อมูล ──
  const [keys, setKeys] = useState<SrcKey[]>(["sales_bills", "sales_lines"]);
  const [range, setRange] = useState<RangeKey>("30d");
  const [views, setViews] = useState<SheetViewLite[]>([]);
  const [viewId, setViewId] = useState<string | null>(null);
  // ?q=คำถาม (จากช่องค้นหา ⌘K) → เติมคำถามให้พร้อมกดส่ง
  const [goal, setGoal] = useState(() => { try { return new URLSearchParams(window.location.search).get("q")?.slice(0, 500) ?? ""; } catch { return ""; } });
  const [savedList, setSavedList] = useState<Saved[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [srcOpen, setSrcOpen] = useState(true);
  const pendingDash = useRef<{ spec: StudioDashboard; name: string } | null>(null);
  const pendingTemplate = useRef<string | null>(null);
  const loadSaved = useCallback(async () => { try { const r = await fetch("/api/admin/ai-dashboards", { cache: "no-store" }); const j = await r.json(); setSavedList(j.dashboards ?? []); } catch { /* */ } }, []);

  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    const v = u.get("view"), src = u.get("source"), dash = u.get("dash"), rg = u.get("range") as RangeKey | null;
    if (v) setViewId(v);
    if (src === "stock") setKeys(["stock"]); else if (src === "customers") setKeys(["customers"]); else if (src === "sales") setKeys(["sales_bills", "sales_lines"]);
    if (rg) setRange(rg);
    void fetch("/api/admin/report-views?report=sales_sheet", { cache: "no-store" }).then((r) => r.json()).then((j) => setViews(j.views ?? [])).catch(() => {});
    void loadSaved();
    if (dash) void fetch(`/api/admin/ai-dashboards?id=${encodeURIComponent(dash)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => {
      if (!j.dashboard) { toast.push({ tone: "danger", title: j.error ?? L("เปิดแดชบอร์ดไม่ได้", "Can't open dashboard", "无法打开仪表盘") }); return; }
      const s = j.dashboard.sources as Sources | undefined;
      if (s?.keys?.length) setKeys(s.keys);
      if (s?.range) setRange(s.range);
      if (s?.grid) { setGridState(s.grid); setGridKey((k) => k + 1); }
      setViewId(s?.viewId ?? null);
      setSavedId(j.dashboard.mine ? j.dashboard.id : null);
      pendingDash.current = { spec: j.dashboard.spec, name: j.dashboard.name };
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const view = views.find((v) => v.id === viewId) ?? null;
  const cur = useMemo(() => {
    const f = view?.state.page?.filter;
    if (view && f) return f.range && f.range !== "custom" ? rangeToDates(f.range) : f.from && f.to ? { from: new Date(f.from), to: new Date(f.to) } : rangeToDates("30d");
    return rangeToDates(range);
  }, [view, range]);
  const isAll = (view?.state.page?.filter?.range ?? range) === "all";
  const prev = useMemo(() => prevRangeOf(cur, isAll), [cur, isAll]);
  const loadRange = useMemo(() => ({ from: prev ? prev.from : cur.from, to: cur.to }), [cur, prev]);
  const needSales = keys.some((k) => k.startsWith("sales")) || keys.includes("stock");
  const sales = useSalesData(loadRange, { enabled: needSales });
  const [stock, setStock] = useState<StockLevel[] | null>(null);
  const [customers, setCustomers] = useState<CustomerRow[] | null>(null);
  const [cats, setCats] = useState<{ id: string; name_th: string }[]>([]);
  useEffect(() => { void listCategories().then((c) => setCats(c.map((x) => ({ id: x.id, name_th: x.name_th })))).catch(() => {}); }, []);
  useEffect(() => { if (keys.includes("stock") && !stock) void stockAll().then(setStock).catch(() => setStock([])); }, [keys, stock]);
  useEffect(() => { if (keys.includes("customers") && !customers) void fetch("/api/admin/customers?all=1", { cache: "no-store" }).then((r) => r.json()).then((j) => setCustomers(j.customers ?? [])).catch(() => setCustomers([])); }, [keys, customers]);
  const ref: Ref = useMemo(() => ({
    branches: [...sales.branches, ...scope.branches.filter((b) => !sales.branches.some((x) => x.id === b.id))],
    brands: [...sales.brands, ...scope.brands.filter((b) => !sales.brands.some((x) => x.id === b.id))],
    employees: sales.employees, products, categories: cats,
  }), [sales.branches, sales.brands, sales.employees, scope.branches, scope.brands, products, cats]);
  const datasets: Dataset[] = useMemo(() => buildDatasets({ keys, orders: sales.orders, ref, view, loadRange, cur, prev, stock, customers, showCost, salesReady: !sales.loading }),
    [keys, sales.orders, sales.loading, view, ref, cur, prev, loadRange, stock, customers, showCost]);
  const ready = datasets.length === keys.length && keys.length > 0;
  const byId = useMemo(() => new Map(datasets.map((d) => [d.id, d])), [datasets]);

  // ── แดชบอร์ด + ประวัติ (ย้อนกลับ/ทำซ้ำ) ──
  const [dash, setDashRaw] = useState<StudioDashboard | null>(null);
  const hist = useRef<{ list: StudioDashboard[]; i: number }>({ list: [], i: -1 });
  const [, bump] = useState(0);
  const setDash = useCallback((d: StudioDashboard | null, record = true) => {
    setDashRaw(d);
    if (d && record) { const h = hist.current; h.list = [...h.list.slice(0, h.i + 1), d].slice(-40); h.i = h.list.length - 1; bump((x) => x + 1); }
  }, []);
  const undo = () => { const h = hist.current; if (h.i > 0) { h.i--; setDashRaw(h.list[h.i]); bump((x) => x + 1); } };
  const redo = () => { const h = hist.current; if (h.i < h.list.length - 1) { h.i++; setDashRaw(h.list[h.i]); bump((x) => x + 1); } };
  const [dashName, setDashName] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState<{ provider: string; queries: number; fixes: number; note?: string } | null>(null);
  const [chat, setChat] = useState("");
  const [drill, setDrill] = useState<{ ds: Dataset; base: Filter[]; own: Filter[]; crumbs: string[] } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [activeTpl, setActiveTpl] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; rect: DOMRect } | null>(null);
  const [askFocus, setAskFocus] = useState(false);
  const [canvas, setCanvas] = useState<"dash" | "grid">("dash");
  const [gridState, setGridState] = useState<GridState | undefined>(undefined);
  const [gridKey, setGridKey] = useState(0);
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    if (u.get("canvas") === "grid") setCanvas("grid");
    const g = u.get("grid");
    if (g) { try { setGridState(JSON.parse(decodeURIComponent(escape(atob(g))))); setGridKey((k) => k + 1); } catch { /* ลิงก์เสีย */ } }
  }, []);
  const [intentOverride, setIntentOverride] = useState<"edit" | "new" | null>(null);
  const [exIdx, setExIdx] = useState(0);
  useEffect(() => { const t = setInterval(() => setExIdx((i) => i + 1), 3200); return () => clearInterval(t); }, []);
  const pendingSkill = useRef<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const globals = useMemo(() => dash?.filters ?? [], [dash?.filters]);

  useEffect(() => {
    if (!ready || !pendingDash.current) return;
    const { spec, name } = pendingDash.current; pendingDash.current = null;
    setDash(lintDashboard(spec, datasets).dashboard); setDashName(name); setSrcOpen(false);
  }, [ready, datasets, setDash]);

  async function ask(text: string, fresh: boolean) {
    if (!ready || busy) return;
    const base: Turn[] = fresh ? [] : turns;
    const gText = globals.length ? `\n(ผู้ใช้กรองทั้งแดชบอร์ด: ${globals.map((f) => `${f.field}=${filterText(f)}`).join(", ")})` : "";
    const prompt = fresh
      ? `${text.trim() || L("ออกแบบแดชบอร์ดที่ช่วยตัดสินใจได้ดีที่สุดจากข้อมูลชุดนี้", "Design the most decision-useful dashboard from these datasets", "根据这些数据设计最有助于决策的仪表盘")}${view ? `\n(ข้อมูลมาจากมุมมองตาราง “${view.name}”)` : ""}${gText}`
      : `${text}${gText}\n\nCurrent dashboard JSON (edit it and resubmit the full dashboard):\n${JSON.stringify({ ...dash, filters: undefined }).slice(0, 30000)}`;
    setBusy(true); setProgress([]); setChat("");
    abort.current = new AbortController();
    try {
      const r = await runStudioAgent({ datasets, turns: [...base, { role: "user", text: prompt }], locale, signal: abort.current.signal, onProgress: (p) => setProgress((x) => [...x, p]) });
      setDash({ ...r.dashboard, filters: fresh ? [] : globals }); setTurns(r.turns); if (fresh || !dashName) setDashName(r.dashboard.title);
      setMeta({ provider: r.provider, queries: r.queries, fixes: r.issues.length, note: r.note }); setSrcOpen(false); setShowTemplates(false); if (fresh) setActiveTpl(null);
    } catch (e) { if ((e as Error).name !== "AbortError") toast.push({ tone: "danger", title: L("สร้างแดชบอร์ดไม่สำเร็จ", "Failed", "失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  function applyTemplate(t: Template) {
    const missing = t.needs.filter((k) => !keys.includes(k));
    if (missing.length || !ready) { setKeys((k) => [...new Set([...k, ...missing])]); pendingTemplate.current = t.id; return; }
    const d = lintDashboard(t.build({ cost: showCost }), datasets).dashboard;
    setDash({ ...d, filters: [] }); setDashName(tx(t.title)); setActiveTpl(t.id); setTurns([]); setMeta(null); setShowTemplates(false); setSrcOpen(false); setSavedId(null);
  }
  useEffect(() => {
    if (!ready || !pendingTemplate.current) return;
    const t = TEMPLATES.find((x) => x.id === pendingTemplate.current); pendingTemplate.current = null;
    if (t) applyTemplate(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // ทักษะวิเคราะห์ (จากเครื่องมือเดิม): เปิดชุดข้อมูลที่ต้องใช้ให้อัตโนมัติ แล้วส่งให้ AI
  function runSkill(q: string, needs: SrcKey[]) {
    const missing = needs.filter((k) => !keys.includes(k));
    if (missing.length || !ready) { setKeys((k) => [...new Set([...k, ...missing])]); pendingSkill.current = q; return; }
    void ask(q, !dash);
  }
  useEffect(() => {
    if (!ready || !pendingSkill.current || busy) return;
    const q = pendingSkill.current; pendingSkill.current = null; void ask(q, !dash);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(asNew = false): Promise<string | null> {
    if (!dash) return null;
    const name = (dashName || dash.title).trim();
    try {
      const r = await fetch("/api/admin/ai-dashboards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: asNew ? undefined : savedId ?? undefined, name, spec: dash, sources: { keys, range, viewId, grid: gridState } satisfies Sources }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setSavedId(j.id); await loadSaved();
      toast.push({ tone: "ok", title: L(`บันทึก “${name}” แล้ว`, `Saved “${name}”`, `已保存“${name}”`), body: L("เปิดใหม่จะคำนวณจากข้อมูลล่าสุดเสมอ", "Reopening always uses live data", "重新打开时使用最新数据") });
      const u = new URL(window.location.href); u.searchParams.set("dash", j.id); window.history.replaceState(null, "", u.toString());
      return j.id as string;
    } catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"), body: e instanceof Error ? e.message : String(e) }); return null; }
  }
  async function openShare() { const sid = savedId ?? (await save()); if (sid) setSharing(true); }
  async function remove(d: Saved) { await fetch(`/api/admin/ai-dashboards?id=${d.id}`, { method: "DELETE" }); if (savedId === d.id) setSavedId(null); await loadSaved(); }
  const patchWidget = (id: string, p: Partial<StudioWidget>) => dash && setDash(lintDashboard({ ...dash, widgets: dash.widgets.map((w) => (w.id === id ? { ...w, ...p } : w)) }, datasets).dashboard);
  const setGlobals = (fs: Filter[]) => dash && setDash({ ...dash, filters: fs });
  const addGlobals = (fs: Filter[]) => setGlobals([...globals.filter((g) => !fs.some((f) => f.field === g.field && f.bucket === g.bucket)), ...fs]);

  function excelData() {
    if (!dash) return null;
    const rows: { card: string; group: string; measure: string; value: string }[] = [];
    for (const w of dash.widgets) {
      const c = computeWidget(w, byId.get(w.query.dataset), globals);
      if ("error" in c) continue;
      const dims = c.cur.columns.filter((x) => x.kind === "dim"), ms = c.cur.columns.filter((x) => x.kind === "measure");
      for (const r of c.cur.rows) for (const m of ms) rows.push({ card: w.title, group: dims.map((d) => dimLabel(r[d.key])).join(" · ") || L("รวม", "Total", "合计"), measure: m.label, value: String(r[m.key] ?? "") });
    }
    return { title: dashName || dash.title, columns: [{ key: "card", label: L("การ์ด", "Card", "卡片") }, { key: "group", label: L("กลุ่ม", "Group", "分组") }, { key: "measure", label: L("ตัวชี้วัด", "Measure", "指标") }, { key: "value", label: L("ค่า", "Value", "数值") }], rows };
  }
  function exportExcel() {
    const x = excelData(); if (!x) return;
    downloadExcel(`${(dashName || "dashboard").replace(/[\\/:*?"<>|]/g, "-")}.xls`, x.columns, x.rows, dashName);
  }
  // ภาพนิ่งสำหรับลิงก์สาธารณะ: ผลรวมของทุกการ์ด (ไม่มีข้อมูลรายแถว)
  const snapshot = () => (dash ? { name: dashName || dash.title, spec: dash, results: Object.fromEntries(dash.widgets.map((w) => [w.id, computeWidget(w, byId.get(w.query.dataset), globals)])) } : null);

  // ตัวกรองด่วน (แบรนด์/สาขา) จากค่าที่มีในข้อมูล
  const quick = useMemo(() => {
    const vals = (field: string) => {
      const m = new Map<string, number>();
      for (const d of datasets) if (d.fields.some((f) => f.key === field)) for (const r of d.rows) { const v = r[field]; if (v != null && v !== "" && v !== "—") m.set(String(v), (m.get(String(v)) ?? 0) + 1); }
      return [...m].sort((a, b) => b[1] - a[1]).map(([v]) => v);
    };
    return { brand: vals("brand").slice(0, 8), branch: vals("branch").slice(0, 80) };
  }, [datasets]);
  const gVal = (field: string) => globals.find((g) => g.field === field && !g.bucket && g.op === "eq")?.value as string | undefined;
  const setQuick = (field: string, v: string | null) => setGlobals([...globals.filter((g) => !(g.field === field && !g.bucket)), ...(v ? [{ field, op: "eq" as const, value: v }] : [])]);

  if (employee && !can(employee, "report.employee_perf")) return <div className="p-6 text-sm text-muted">{L("ไม่มีสิทธิ์ใช้ผู้ช่วย AI", "No AI access", "无 AI 权限")}</div>;

  const SRC: { key: SrcKey; icon: typeof ReceiptText; label: string; sub: string }[] = [
    { key: "sales_bills", icon: ReceiptText, label: L("ยอดขายรายบิล", "Sales by bill", "按单销售"), sub: "POS + Lark" },
    { key: "sales_lines", icon: Rows3, label: L("ยอดขายรายสินค้า", "Sales by item", "按商品销售"), sub: L("SKU · หมวด · ประเภทการขาย", "SKU · category · sale type", "SKU · 类别") },
    { key: "stock", icon: Boxes, label: L("สต๊อกปัจจุบัน", "Current stock", "当前库存"), sub: L("พอขายกี่วัน · มูลค่า", "Days of stock · value", "可售天数 · 价值") },
    { key: "customers", icon: Users, label: L("ลูกค้า", "Customers", "顾客"), sub: L("กลุ่ม · ยอดสะสม (ไม่มีชื่อ/เบอร์)", "Segments · spend (no PII)", "分群 · 消费（无隐私）") },
  ];
  const P_ICON = { thinking: Sparkles, query: FlaskConical, validate: ShieldCheck, fix: AlertTriangle, done: CheckCircle2, fallback: Lightbulb };
  const h = hist.current;
  const fieldLabel = (k: string) => datasets.flatMap((d) => d.fields).find((f) => f.key === k)?.label ?? k;

  const EXAMPLES = dash
    ? [L("ทำไมสาขาที่ยอดตกถึงตก", "Why did the weakest branch drop?", "为何下滑"), L("เพิ่มตารางไขว้ สาขา × แบรนด์", "Add branch × brand pivot", "加交叉表"), L("เปลี่ยนแนวโน้มเป็นรายสัปดาห์", "Make trends weekly", "改为每周"), L("สรุปให้ผู้บริหาร 3 ข้อ", "3-point exec summary", "三点摘要")]
    : [L("สาขาไหนยอดตก และตกเพราะอะไร", "Which branches dropped and why?", "哪些门店下滑"), L("ทำไมบิลเฉลี่ยลด", "Why is average bill down?", "客单价为何下降"), L("สินค้าไหนควรเติมสต๊อกด่วน", "What needs restocking?", "补货"), L("พนักงานคนไหนต้องพัฒนา", "Which staff need coaching?", "员工")];
  const example = EXAMPLES[exIdx % EXAMPLES.length];
  const addCard = () => {
    if (!dash) return;
    const d0 = datasets[0]; if (!d0) return;
    const dim = d0.fields.find((f) => f.key === "branch") ?? d0.fields.find((f) => f.role === "dimension");
    const m = d0.fields.find((f) => f.key === "net") ?? d0.fields.find((f) => f.key === "amount") ?? d0.fields.find((f) => f.role === "measure");
    if (!m) return;
    const nw: StudioWidget = { id: `c${Date.now()}`, title: L("การ์ดใหม่", "New card", "新卡片"), viz: dim ? "bar" : "kpi", query: { dataset: d0.id, ...(d0.id === "sales_bills" ? { filters: [{ field: "is_sale", op: "eq" as const, value: true }] } : {}), groupBy: dim ? [{ field: dim.key }] : [], measures: [{ as: m.key, agg: "sum", field: m.key, label: m.label, unit: m.unit }], limit: 10 } };
    setDash(lintDashboard({ ...dash, widgets: [...dash.widgets, nw] }, datasets).dashboard);
    setTimeout(() => { const el = document.getElementById(`card-${nw.id}`); if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); setEditing({ id: nw.id, rect: el.getBoundingClientRect() }); } }, 120);
  };
  // ── AI รู้บริบท: กำลังดูแดชบอร์ดอะไร · ผู้ใช้อยากปรับอันนี้ หรืออยากได้แดชบอร์ดใหม่ ──
  const TOPIC: Record<string, RegExp> = { stock: /สต๊อก|สต็อก|คลัง|เติมของ|stock|inventory/i, customers: /ลูกค้า|crm|สมาชิก|customer/i, sales_lines: /สินค้า|sku|หมวด|product/i, sales_bills: /ยอดขาย|บิล|สาขา|แบรนด์|พนักงาน|ส่วนลด|ช่องทาง|sales/i };
  const autoIntent = (t: string): "edit" | "new" => {
    if (!dash) return "new";
    if (/แดชบอร์ดใหม่|dashboard ใหม่|สร้างใหม่|ทำใหม่|อันใหม่|อีกอัน|เริ่มใหม่|new dashboard|from scratch/i.test(t)) return "new";
    if (/ปรับ|แก้|เพิ่ม|ลบ|เปลี่ยน|ย้าย|การ์ด|กราฟ|ทำไม|อธิบาย|สรุป|เจาะ|add|change|remove|edit|why|explain/i.test(t)) return "edit";
    const used = new Set(dash.widgets.map((w) => w.query.dataset));
    const other = Object.entries(TOPIC).find(([k, re]) => re.test(t) && !used.has(k));
    return other ? "new" : "edit";
  };
  const askText = dash ? chat : goal;
  const intent = intentOverride ?? autoIntent(askText);
  const submitAsk = () => { const t = askText; if (dash && intent === "edit") { if (t.trim()) void ask(t, false); } else void ask(t, true); setIntentOverride(null); };
  const ICON = { exec: Briefcase, branch: Store, product: ShoppingBag, staff: UserRound, promo: Tag, channel: CreditCard, stock: Boxes, customers: Users, time: Clock, brand: Award, profit: TrendingUp, void: Ban } as const;
  const tpls = TEMPLATES.filter((t) => !t.cost || showCost);
  const groupsT = (Object.keys(TEMPLATE_GROUPS) as (keyof typeof TEMPLATE_GROUPS)[]).map((g) => ({ g, label: tx(TEMPLATE_GROUPS[g]), items: tpls.filter((t) => t.group === g) })).filter((x) => x.items.length);
  const isSales = keys.some((k) => k.startsWith("sales"));

  return (
    <div className="p-4 sm:p-6 space-y-3">
      {/* ── หัวหน้า ── */}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-bold flex items-center gap-2 mr-auto"><Wand2 size={19} className="text-brand" />{L("ผู้ช่วย AI · แดชบอร์ดอัจฉริยะ", "AI assistant · smart dashboards", "AI 助手 · 智能仪表盘")}</h1>
          {savedList.length ? (
            <details data-guide="ai-saved" className="relative">
              <summary className="list-none cursor-pointer h-9 px-3 rounded-xl border border-line text-sm inline-flex items-center gap-1.5 hover:bg-surface2"><LayoutGrid size={14} />{L("ที่บันทึกไว้", "Saved", "已保存")} ({savedList.length})</summary>
              <div className="absolute right-0 mt-1 w-80 max-h-[60vh] overflow-auto z-40 bg-surface border border-line rounded-xl shadow-pop p-1.5">
                {savedList.map((d) => (
                  <div key={d.id} className="group flex items-center gap-1 rounded-lg hover:bg-surface2">
                    <a href={`/admin/insights?dash=${d.id}`} className="flex-1 min-w-0 px-2.5 py-2">
                      <span className="block text-[13px] font-medium truncate" translate="no">{d.name}</span>
                      <span className="block text-[10.5px] text-muted">{d.mine ? (d.shared ? L("แชร์ให้ทีมแล้ว", "Shared with team", "已共享") : L("ของฉัน", "Mine", "我的")) : `${L("โดย", "by", "作者")} ${d.owner}`}</span>
                    </a>
                    {d.mine ? <button title={L("ลบ", "Delete", "删除")} onClick={() => void remove(d)} className="p-1.5 rounded-md text-muted hover:text-danger opacity-0 group-hover:opacity-100"><Trash2 size={13} /></button> : null}
                  </div>
                ))}
              </div>
            </details>
          ) : null}
      </div>

      {/* ── แม่แบบ (แถวเดียว ประหยัดพื้นที่) ── */}
      <div data-guide="ai-templates" className="rounded-2xl border border-line bg-surface px-1.5 py-1.5 flex items-center gap-1 overflow-x-auto [scrollbar-width:none]">
        <span className="px-2 text-[11px] text-muted shrink-0 inline-flex items-center gap-1.5"><LayoutTemplate size={13} />{L("แม่แบบ", "Templates", "模板")}</span>
        {groupsT.map(({ g, label, items }) => (
          <span key={g} className="inline-flex items-center gap-1 shrink-0">
            <span className="mx-1 h-5 w-px bg-line" />
            <span className="text-[10.5px] text-muted mr-0.5 hidden xl:inline">{label}</span>
            {items.map((t) => { const I = ICON[t.icon]; const on = activeTpl === t.id && !!dash; return (
              <button key={t.id} onClick={() => applyTemplate(t)} title={tx(t.description)}
                className={`h-8 px-2.5 rounded-xl text-[12.5px] whitespace-nowrap inline-flex items-center gap-1.5 transition ${on ? "bg-ink text-surface" : "text-ink/80 hover:bg-surface2"}`}>
                <I size={14} className={on ? "" : "text-muted"} />{tx(t.title)}
              </button>); })}
          </span>
        ))}
      </div>

      {/* ── ข้อมูลที่ใช้ (แถวเดียว) ── */}
      <div data-guide="ai-sources" className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-muted inline-flex items-center gap-1 mr-0.5"><Database size={13} />{L("ข้อมูล", "Data", "数据")}</span>
        {SRC.map(({ key, icon: I, label }) => {
          const on = keys.includes(key); const ds = byId.get(key);
          return (
            <button key={key} onClick={() => setKeys((k) => (on ? k.filter((x) => x !== key) : [...k, key]))} title={SRC.find((x) => x.key === key)?.sub}
              className={`h-8 pl-2 pr-2.5 rounded-full border inline-flex items-center gap-1.5 transition ${on ? "border-brand/50 bg-brand/[0.06] text-ink" : "border-line text-muted hover:text-ink"}`}>
              <I size={13} className={on ? "text-brand" : ""} />{label}
              {on ? <span className="tnum text-muted">{ds ? ds.rows.length.toLocaleString() : <Loader2 size={11} className="animate-spin inline" />}</span> : null}
            </button>
          );
        })}
        {isSales ? (
          <>
            <span className="mx-1 h-5 w-px bg-line" />
            <select data-guide="ai-view" value={viewId ?? ""} onChange={(e) => setViewId(e.target.value || null)} className="h-8 rounded-full border border-line bg-surface px-2.5 max-w-[220px]">
              <option value="">{L("ยอดขายตามช่วงวันที่", "Sales by date range", "按日期")}</option>
              {views.map((v) => <option key={v.id} value={v.id}>{L("มุมมอง: ", "View: ", "视图：")}{v.name}</option>)}
            </select>
            {!view ? (
              <span data-guide="ai-range" className="inline-flex rounded-full border border-line bg-surface p-0.5">
                {RANGES().map(([k, l]) => <button key={k} onClick={() => setRange(k)} className={`h-7 px-2.5 rounded-full ${range === k ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}>{l}</button>)}
              </span>
            ) : <span className="inline-flex items-center gap-1 text-muted"><Table2 size={12} />{L("ช่วงวันที่/ตัวกรองตามมุมมอง", "Using the view's dates/filters", "使用视图")}</span>}
            {sales.loading ? <span className="inline-flex items-center gap-1 text-muted"><Loader2 size={12} className="animate-spin" />{L("กำลังโหลดยอดขาย…", "Loading sales…", "加载销售…")}</span> : null}
          </>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
      <div className="min-w-0 space-y-3">
      {datasets.length ? (
        <div className="flex items-center gap-2">
          <div data-guide="ai-canvas" className="inline-flex rounded-xl bg-surface2 p-0.5 text-[12.5px]">
            <button onClick={() => setCanvas("dash")} className={`h-8 px-3 rounded-[10px] inline-flex items-center gap-1.5 transition ${canvas === "dash" ? "bg-surface shadow-sm font-medium" : "text-muted hover:text-ink"}`}><LayoutGrid size={13} />{L("แดชบอร์ด", "Dashboard", "仪表盘")}</button>
            <button data-guide="ai-canvas-grid" onClick={() => setCanvas("grid")} className={`h-8 px-3 rounded-[10px] inline-flex items-center gap-1.5 transition ${canvas === "grid" ? "bg-surface shadow-sm font-medium" : "text-muted hover:text-ink"}`}><Table2 size={13} />{L("ตารางข้อมูล (แบบ Excel)", "Data table (Excel-like)", "数据表")}</button>
          </div>
          <span className="text-[11px] text-muted hidden sm:inline">{canvas === "grid" ? L("ค้นหา/กรองรายคอลัมน์ · เรียง · ซ่อนคอลัมน์ · Excel", "Search/filter per column · sort · hide · Excel", "按列搜索/筛选 · 排序 · 隐藏 · Excel") : ""}</span>
        </div>
      ) : null}
      {canvas === "grid" && dash ? <div className="rounded-2xl border border-line bg-surface px-3 py-2"><DashFilterBar datasets={datasets} globals={globals} setGlobals={setGlobals} L={L} /></div> : null}
      {canvas === "grid" && datasets.length && !dash ? <div className="rounded-2xl border border-line bg-surface px-3 py-2 text-[11.5px] text-muted">{L("ตัวกรองละเอียดใช้ได้เมื่อเปิดแดชบอร์ด · ในตารางกดหัวคอลัมน์เพื่อกรองได้เลย", "Dashboard filters appear once a dashboard is open · click column headers to filter here", "打开仪表盘后显示筛选 · 在此点击列标题即可筛选")}</div> : null}
      {canvas === "grid" && datasets.length ? <DataGrid key={gridKey} datasets={datasets} globals={globals} L={L} state={gridState} onState={setGridState}
        onToast={(m) => toast.push({ tone: "ok", title: m })}
        onShareDashboard={dash ? () => void openShare() : () => toast.push({ tone: "info", title: L("สร้างแดชบอร์ดก่อน (เลือกแม่แบบด้านบน) แล้วค่อยบันทึก+แชร์", "Create a dashboard first, then save & share", "请先创建仪表盘") })} /> : null}
      {canvas === "dash" && !dash ? (
        <div className="rounded-[22px] border border-dashed border-line bg-surface/60 p-8 text-center">
          <LayoutTemplate size={28} className="mx-auto text-muted" />
          <p className="mt-3 font-semibold">{busy ? L("AI กำลังออกแบบแดชบอร์ด…", "AI is designing…", "AI 设计中…") : L("เลือกแม่แบบด้านบน หรือถาม AI ด้านขวา", "Pick a template above or ask AI on the right", "选择上方模板或在右侧提问")}</p>
          <p className="text-xs text-muted mt-1">{L("แม่แบบได้ทันทีจากข้อมูลจริง · AI คิดหลายมุม ทดลองคำนวณ และตรวจตัวเลขทุกการ์ด · กดกราฟเพื่อเจาะข้อมูล", "Templates are instant from real data · AI explores, test-computes and verifies every card", "模板即时生成 · AI 多角度试算并校验")}</p>
          {!busy ? <div className="mt-4 flex flex-wrap justify-center gap-2">{tpls.slice(0, 4).map((t) => { const I = ICON[t.icon]; return <button key={t.id} onClick={() => applyTemplate(t)} className="h-9 px-3 rounded-xl border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5 hover:border-ink/40"><I size={14} className="text-muted" />{tx(t.title)}</button>; })}</div> : null}
        </div>
      ) : null}
      {canvas === "dash" && dash ? (
        <div className="space-y-3">
          <BizInsights ds={byId.get("sales_bills")} globals={globals} L={L} onFilter={(f) => addGlobals([f])} onAsk={(q) => void ask(q, false)} />
          {/* ชื่อ + เครื่องมือ */}
          <div data-guide="ai-dash-tools" className="flex flex-wrap items-center gap-2">
            <input data-guide="ai-dash-name" value={dashName} onChange={(e) => setDashName(e.target.value)} className="flex-1 min-w-[220px] h-10 px-3 rounded-xl border border-transparent hover:border-line focus:border-brand bg-transparent text-lg font-semibold" />
            <button data-guide="ai-undo" onClick={undo} disabled={h.i <= 0} title={L("ย้อนกลับ", "Undo", "撤销")} className="h-9 w-9 grid place-items-center rounded-xl border border-line disabled:opacity-40"><Undo2 size={15} /></button>
            <button onClick={redo} disabled={h.i >= h.list.length - 1} title={L("ทำซ้ำ", "Redo", "重做")} className="h-9 w-9 grid place-items-center rounded-xl border border-line disabled:opacity-40"><Redo2 size={15} /></button>
            <button data-guide="ai-excel" onClick={exportExcel} className="h-9 px-3 rounded-xl border border-line text-sm inline-flex items-center gap-1.5"><FileDown size={14} />Excel</button>
            <OpenInSheetButton size="sm" source="/admin/insights" build={excelData} />
            <button data-guide="ai-share" onClick={() => void openShare()} className="h-9 px-3 rounded-xl border border-line text-sm inline-flex items-center gap-1.5"><Share2 size={14} />{L("แชร์", "Share", "共享")}</button>
            <button data-guide="ai-save" onClick={() => void save()} className="h-9 px-3.5 rounded-xl bg-ink text-surface text-sm inline-flex items-center gap-1.5"><Save size={14} />{savedId ? L("บันทึก", "Save", "保存") : L("บันทึกแดชบอร์ด", "Save dashboard", "保存仪表盘")}</button>
            {savedId ? <button data-guide="ai-save-new" onClick={() => void save(true)} className="h-9 px-3 rounded-xl border border-line text-sm">{L("บันทึกเป็นอันใหม่", "Save as new", "另存为")}</button> : null}
          </div>

          {/* ตัวกรองทั้งแดชบอร์ด (ติดบนจอ) */}
          <div data-guide="ai-filters" className="sticky top-0 z-20 -mx-1 px-1 py-2 bg-[rgb(var(--c-bg))]/90 backdrop-blur flex flex-wrap items-center gap-2">
            <DashFilterBar datasets={datasets} globals={globals} setGlobals={setGlobals} L={L} />
            {globals.filter((g) => g.bucket || !(g.op === "in" || g.op === "eq")).map((g, i) => (
              <span key={i} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-brand/10 text-brand text-[11.5px]">{fieldLabel(g.field)}: {filterText(g)}
                <button onClick={() => setGlobals(globals.filter((x) => x !== g))} className="h-5 w-5 grid place-items-center rounded-full hover:bg-brand/15"><X size={11} /></button></span>
            ))}
            <span data-guide="ai-drill-hint" className="ml-auto"><DrillHint /></span>
          </div>

          {meta ? <p data-guide="ai-meta" className="text-[11px] text-muted">{meta.note ? <span className="text-warn">{meta.note} · </span> : null}{L(`ผู้ออกแบบ: ${meta.provider === "anthropic" ? "Claude" : meta.provider === "deepseek" ? "DeepSeek" : "ร่างอัตโนมัติ"} · ทดลองคำนวณ ${meta.queries} ครั้ง · ตัวตรวจแก้อัตโนมัติ ${meta.fixes} จุด`, `Designer: ${meta.provider} · ${meta.queries} probe queries · ${meta.fixes} auto-fixes`, `设计者：${meta.provider} · 试算 ${meta.queries} 次 · 自动修正 ${meta.fixes} 处`)}</p> : null}
          {dash.summary ? <p className="text-sm leading-relaxed">{dash.summary}</p> : null}
          {dash.insights?.length ? (
            <div data-guide="ai-insights" className="grid md:grid-cols-2 gap-2">
              {dash.insights.map((it, i) => (
                <div key={i} className={`group rounded-xl border px-3 py-2 text-[13px] ${it.tone === "warn" ? "border-warn/40 bg-warn/[0.06]" : it.tone === "good" ? "border-ok/40 bg-ok/[0.06]" : "border-line bg-surface"}`}>
                  {it.text}{it.evidence ? <span className="block text-[11px] text-muted mt-0.5">{L("หลักฐาน: ", "Evidence: ", "依据：")}{it.evidence}</span> : null}
                  <button onClick={() => { addTask({ title: it.text.slice(0, 160), priority: it.tone === "warn" ? "high" : "med", source: "insight" }); toast.push({ tone: "ok", title: L("เพิ่มเป็นงานติดตามแล้ว", "Added to tasks", "已加入任务") }); }}
                    className="mt-1 text-[11px] text-muted hover:text-brand inline-flex items-center gap-1 opacity-60 group-hover:opacity-100"><ListPlus size={12} />{L("เพิ่มเป็นงานติดตาม", "Add as task", "加为任务")}</button>
                </div>
              ))}
            </div>
          ) : !busy && turns.length === 0 ? (
            <button data-guide="ai-insights" onClick={() => void ask(L("วิเคราะห์แดชบอร์ดนี้: เขียนบทสรุปและข้อสังเกตจากตัวเลขจริง ปรับการ์ดถ้าจำเป็น", "Analyze this dashboard: write a summary and insights from real numbers; adjust cards if needed", "分析此仪表盘：根据真实数字写摘要与洞察"), false)} disabled={!ready}
              className="w-full rounded-xl border border-dashed border-brand/40 px-3 py-2.5 text-sm text-brand inline-flex items-center justify-center gap-2 hover:bg-brand/5"><Sparkles size={14} />{L("ให้ AI วิเคราะห์แดชบอร์ดนี้ (สรุป + ข้อสังเกตพร้อมหลักฐาน)", "Let AI analyze this dashboard", "让 AI 分析此仪表盘")}</button>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {dash.widgets.map((w, i) => {
              const isKpi = w.viz === "kpi" || w.viz === "kpi_top";
              const ds = byId.get(w.query.dataset);
              const own = ds ? globals.filter((g) => ds.fields.some((f) => f.key === g.field)) : [];
              return (
                <div key={w.id} id={`card-${w.id}`} data-guide="ai-card" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }} className={`page-enter group/card relative rounded-2xl border bg-surface p-4 transition-all duration-300 hover:shadow-card hover:-translate-y-0.5 ${editing?.id === w.id ? "border-brand ring-2 ring-brand/15" : "border-line hover:border-ink/20"} ${isKpi ? "" : w.span === 2 ? "sm:col-span-2 lg:col-span-4" : "sm:col-span-2 lg:col-span-2"}`}>
                  <div className="flex items-start gap-2 mb-2">
                    <button data-guide="ai-card-title" onClick={(e) => setEditing({ id: w.id, rect: (e.currentTarget.closest(`#card-${w.id}`) as HTMLElement).getBoundingClientRect() })} title={L("กดเพื่อปรับการ์ดนี้ (ชนิดกราฟ · แยกตาม · ตัวชี้วัด · สั่ง AI)", "Click to adjust this card", "点击调整")} className="min-w-0 flex-1 text-left">
                      <p className="text-[13px] font-semibold truncate group-hover/card:text-brand transition-colors" title={tx(w.title)}>{tx(w.title)}</p>{w.subtitle ? <p className="text-[11px] text-muted truncate">{tx(w.subtitle)}</p> : null}
                    </button>
                    <button onClick={(e) => setEditing({ id: w.id, rect: (e.currentTarget.closest(`#card-${w.id}`) as HTMLElement).getBoundingClientRect() })} className="shrink-0 h-7 px-2 rounded-lg text-[11px] text-muted border border-transparent opacity-0 group-hover/card:opacity-100 hover:border-line hover:text-ink inline-flex items-center gap-1 transition"><Wand2 size={12} />{L("ปรับ", "Edit", "调整")}</button>
                  </div>
                  <WidgetView w={w} ds={ds} extra={globals}
                    onDrill={ds ? (s: DrillSel) => setDrill({ ds, base: [...(w.query.filters ?? []), ...own], own: s.filters, crumbs: [w.title, s.label] }) : undefined} />
                  {w.note ? <p className="text-[11px] text-muted mt-2">{w.note}</p> : null}
                </div>
              );
            })}
            <button data-guide="ai-add-card" onClick={addCard} className="page-enter sm:col-span-2 lg:col-span-4 h-16 rounded-2xl border-2 border-dashed border-line text-sm text-muted hover:text-brand hover:border-brand/40 hover:bg-brand/[0.03] inline-flex items-center justify-center gap-2 transition">
              <LayoutTemplate size={15} />{L("เพิ่มการ์ด — เลือกกราฟ/ข้อมูลเองได้ หรือพิมพ์บอก AI ด้านขวา", "Add a card — pick it yourself or ask AI", "添加卡片")}
            </button>
          </div>

        </div>
      ) : null}

      </div>

      {/* ── แผงผู้ช่วย AI (แบบเครื่องมือเดิม) ── */}
      <aside className="lg:sticky lg:top-4 space-y-3">
        <BorderBeam radius={22} variant="colorful" active={askFocus || busy} full={busy} duration={busy ? 2.4 : 5}>
        <div data-guide="ai-ask" className="rounded-[22px] bg-surface p-3.5 space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="h-9 w-9 shrink-0"><VoicePoweredOrb active={busy || askFocus} /></span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold leading-tight">{dash ? L("ถามต่อ / สั่งปรับแดชบอร์ด", "Follow up / adjust", "追问 / 调整") : L("ถาม AI", "Ask AI", "问 AI")}</p>
              <p className="text-[11px] text-muted leading-tight">{busy ? L("กำลังคิดและทดลองคำนวณจากข้อมูลจริง…", "Thinking with your real numbers…", "思考中…") : L("ตอบจากตัวเลขจริง ตรวจทุกการ์ด", "Answers from real numbers, every card verified", "基于真实数据")}</p>
            </div>
          </div>
          {dash ? (
            <div className="rounded-xl bg-surface2/70 px-2.5 py-2 text-[11.5px] space-y-1.5">
              <p className="text-muted truncate">{L("กำลังดู", "Viewing", "正在查看")}: <b className="text-ink">{dashName || dash.title}</b> · {dash.widgets.length} {L("การ์ด", "cards", "卡片")}{globals.length ? ` · ${L("กรอง", "filtered", "已筛选")} ${globals.map((g) => filterText(g)).join(", ")}` : ""}</p>
              <div data-guide="ai-intent" className="flex items-center gap-1">
                <span className="text-muted mr-0.5">{L("AI จะ", "AI will", "AI 将")}</span>
                {([["edit", L("ปรับแดชบอร์ดนี้", "Edit this dashboard", "调整当前")], ["new", L("สร้างแดชบอร์ดใหม่", "Build a new one", "新建")]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => setIntentOverride(k)} className={`h-6 px-2 rounded-full transition ${intent === k ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}>{l}</button>
                ))}
                {!intentOverride && askText.trim() ? <span className="ml-auto text-[10px] text-muted">{L("เดาจากคำถาม", "auto", "自动")}</span> : null}
              </div>
            </div>
          ) : null}
          <div className="relative">
          {!(dash ? chat : goal) ? <span key={exIdx} className="pointer-events-none absolute left-3 top-2 right-3 text-sm text-muted/80 animate-[pageIn_.5s_ease-out]">{L("ลองถาม: ", "Try: ", "试试：")}{example}</span> : null}
          <textarea id="ai-chat" rows={3} onFocus={() => setAskFocus(true)} onBlur={() => setAskFocus(false)} value={dash ? chat : goal} onChange={(e) => (dash ? setChat(e.target.value) : setGoal(e.target.value))} disabled={busy}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitAsk(); } }}
            className="w-full rounded-xl border border-line bg-surface/60 px-3 py-2 text-sm resize-none focus:outline-none focus:border-brand/40" />
          {!(dash ? chat : goal) ? <button type="button" onClick={() => (dash ? setChat(example) : setGoal(example))} className="absolute right-2 bottom-2 h-6 px-2 rounded-md text-[10.5px] text-muted hover:text-brand bg-surface2/80">{L("ใช้คำถามนี้", "Use this", "使用")} ↵</button> : null}
          </div>
          <div data-guide="ai-send" className="flex gap-2">
            {busy ? <button onClick={() => abort.current?.abort()} className="flex-1 h-10 rounded-xl border border-line text-sm inline-flex items-center justify-center gap-2"><X size={15} />{L("หยุด", "Stop", "停止")}</button>
              : dash ? (
                <>
                  <button onClick={submitAsk} disabled={!ready || (intent === "edit" && !chat.trim())} className="flex-1 h-10 rounded-xl bg-brand text-brandInk text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50">{intent === "edit" ? <><Send size={14} />{L("ส่ง — ปรับแดชบอร์ดนี้", "Send — edit", "发送")}</> : <><Wand2 size={14} />{L("สร้างแดชบอร์ดใหม่", "Build new", "新建")}</>}</button>
                </>
              ) : <button onClick={() => void ask(goal, true)} disabled={!ready} className="group relative overflow-hidden flex-1 h-10 rounded-xl bg-gradient-to-r from-brand to-[#9b7bf0] text-brandInk text-sm font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-sm hover:shadow-md transition-shadow">
                  <span className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent skew-x-[-20deg] animate-[shdSweep_2.8s_ease-in-out_infinite]" />
                  <Wand2 size={15} className="relative transition-transform group-hover:rotate-12" /><span className="relative">{L("ให้ AI ออกแบบ", "Design with AI", "AI 设计")}</span></button>}
          </div>
          {busy || progress.length ? (
            <ol data-guide="ai-progress" className="space-y-1 text-[11.5px] max-h-44 overflow-auto rounded-xl bg-surface2/60 p-2">
              {progress.map((p, i) => { const I = P_ICON[p.kind]; return <li key={i} className={`flex items-start gap-1.5 ${p.kind === "fix" || p.kind === "fallback" ? "text-warn" : p.kind === "done" ? "text-ok" : "text-muted"}`}><I size={12} className="mt-0.5 shrink-0" />{p.text}</li>; })}
              {busy && !progress.length ? <li className="flex items-center gap-1.5 text-muted"><Loader2 size={12} className="animate-spin" />{L("กำลังเริ่ม…", "Starting…", "开始…")}</li> : null}
            </ol>
          ) : null}
          </div>
        </BorderBeam>
        <div className="rounded-[22px] border border-line bg-surface p-3.5 space-y-2.5 empty:hidden">
          {dash?.questions?.length ? (
            <div data-guide="ai-followups" className="space-y-1.5">
              <p className="text-[13px] font-semibold flex items-center gap-1.5"><MessageSquarePlus size={14} className="text-brand" />{L("ถามต่อได้เลย", "Suggested follow-ups", "建议追问")}<span className="ml-auto text-[10.5px] font-normal text-muted">{L("AI แนะนำจากแดชบอร์ดนี้", "From this dashboard", "基于当前")}</span></p>
              <div className="space-y-1">{dash.questions.map((q, i) => (
                <button key={q} disabled={busy} onClick={() => void ask(q, false)} style={{ animationDelay: `${i * 50}ms` }}
                  className="page-enter group w-full flex items-start gap-2.5 rounded-xl border border-line/70 bg-surface px-3 py-2.5 text-left text-[12px] leading-relaxed hover:border-brand/40 hover:bg-brand/[0.03] disabled:opacity-50 transition-colors">
                  <span className="mt-[1px] h-5 w-5 shrink-0 grid place-items-center rounded-full bg-brand/10 text-brand text-[10px] font-semibold tnum">{i + 1}</span>
                  <span className="flex-1 min-w-0">{q}</span>
                  <Send size={12} className="mt-1 shrink-0 text-muted opacity-0 group-hover:opacity-100 group-hover:text-brand transition" />
                </button>
              ))}</div>
            </div>
          ) : null}
        </div>

        <div data-guide="ai-skills" className="rounded-[22px] border border-line bg-surface p-3.5 space-y-2.5">
          <p className="text-[13px] font-semibold flex items-center gap-1.5"><Lightbulb size={14} className="text-brand" />{L("ทักษะวิเคราะห์", "Analysis skills", "分析技能")}<span className="ml-auto text-[10.5px] font-normal text-muted">{L("กดแล้ว AI ทำให้", "1-click", "一键")}</span></p>
          {SKILLS.map((g) => (
            <div key={g.group}>
              <p className="text-[11px] text-muted mb-1">{tx(g.group)}</p>
              <div className="flex flex-col gap-1">
                {g.items.filter((q) => showCost || !q.includes("กำไร")).map((q) => (
                  <button key={q} disabled={busy} onClick={() => runSkill(q, g.needs)} className="group text-left text-[12px] leading-relaxed rounded-lg px-2 py-1.5 hover:bg-surface2 disabled:opacity-50 inline-flex items-start gap-1.5">
                    <ChevronDown size={12} className="-rotate-90 mt-0.5 text-muted group-hover:text-brand shrink-0" />{tx(q)}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <a data-guide="ai-classic" href="/admin/insights/classic" className="block text-[11px] text-muted hover:text-ink pt-1 border-t border-line">{L("เปิดเครื่องมือเดิม (ตัวสร้างกราฟแบบลากวาง)", "Open classic chart builder", "打开经典工具")} →</a>
        </div>
      </aside>
      </div>

      {editing && dash ? (() => { const w = dash.widgets.find((x) => x.id === editing.id); if (!w) return null; return (
        <CardEditor w={w} ds={byId.get(w.query.dataset)} anchor={editing.rect} L={L} onClose={() => setEditing(null)}
          onPatch={(pt) => patchWidget(w.id, pt)}
          onAsk={(t) => { setEditing(null); void ask(L(`ปรับการ์ด “${w.title}”: ${t}`, `Adjust card “${w.title}”: ${t}`, `调整卡片“${w.title}”：${t}`), false); }}
          onDuplicate={() => { const c = { ...w, id: `c${Date.now()}`, title: `${w.title} ${L("(สำเนา)", "(copy)", "(副本)")}` }; const idx = dash.widgets.findIndex((x) => x.id === w.id); const ws = [...dash.widgets]; ws.splice(idx + 1, 0, c); setDash(lintDashboard({ ...dash, widgets: ws }, datasets).dashboard); setEditing(null); }}
          onRemove={() => { setDash({ ...dash, widgets: dash.widgets.filter((x) => x.id !== w.id) }); setEditing(null); }} />); })() : null}
      {drill ? <DrillDrawer ds={drill.ds} base={[...drill.base, ...drill.own]} crumbs={drill.crumbs} onClose={() => setDrill(null)}
        onApplyGlobal={(fs) => addGlobals(fs.filter((f) => !drill.base.includes(f)))} /> : null}
      {sharing && savedId ? <ShareCenter kind="ai_dashboard" id={savedId} publicPath="/share/dashboard/" snapshot={snapshot} onClose={() => setSharing(false)} onChanged={() => void loadSaved()} /> : null}
    </div>
  );
}
