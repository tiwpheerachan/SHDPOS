"use client";
// =====================================================================
// ค่าคอมมิชชัน (หน้า /admin/commission · กลุ่มยอดขาย) — แผนตั้ง/แก้ผ่าน "ชีตงาน" แม่แบบล็อกเท่านั้น · หน้านี้ดูผล + เจาะ + ประวัติ + ย้อน
//   รายการแผน: ตารางคอลัมน์มาตรฐาน (xtable: เรียง/กรอง/ซ่อน/ปรับกว้าง) · KpiTile · มุมมอง/แชร์ · ความสดของข้อมูล · Excel/เปิดใน Excel ของแอป
//   เจาะแผน: ตัวกรอง สาขา · คน · บทบาท · รายการ/สินค้า · ช่วงวันที่ → รายคน / รายสาขา / เป้าและขั้น / ส่วนแบ่ง / รุ่น
//            ทุกระดับสลับ ตาราง ↔ กราฟ · Excel · เปิดใน Excel ของแอป · แชร์ (มุมมองเก็บแผน+แท็บ+ตัวกรอง) · แก้ไขผ่านชีต (เฉพาะผู้ตั้งค่าแบรนด์นั้น)
//   สิทธิ์ตัดที่เซิร์ฟเวอร์ (/api/admin/commission/plans): แบรนด์ (ACL) · สาขา · ขอบเขต own = ของตัวเอง · กำไรขั้นต้นต้องมีสิทธิ์ต้นทุน
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, ChevronDown, ChevronRight, Clock, Coins, FileDown, FileSpreadsheet, History, Layers, Package, RotateCcw, Search, Store, Table2, Target, TrendingUp, UserCog, UserRound, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Badge, Button, EmptyState, KpiTile, Segmented, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { formatInt, formatTHB } from "@/lib/money";
import { downloadExcel, type ExcelCol } from "@/lib/export";
import { PageViews } from "@/components/admin/page-views";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { RankedBars } from "@/components/charts-rich";
import { createFromTemplate } from "@/lib/sheets/template-client";
import { SettersDrawer, SourceBadge, type Source } from "@/components/admin/brand-settings";
import { XTable, type XCol } from "@/components/admin/xtable";
import { BranchGoals } from "@/components/admin/branch-goals";
import { OverlapConfirmModal } from "@/components/admin/commission-overlap";
import type { Overlap } from "@/lib/commission/overlaps";
import type { Plan, PlanResult, Payout, UnitResult } from "@/lib/commission/engine";

type PlanSum = { code: string; version: number; name: string; brand_id: string | null; brand: string | null; period_type: Plan["period_type"]; starts_at: string; ends_at: string; status: Plan["status"]; owner_key: string | null; owner_name: string; approvers: { k: string; n: string }[];
  lines: number; splits: number; created_at: string; created_by_name: string | null; source_sheet_id: string | null; source: Source; total: number; sales: number; people: number; unassigned: number; restricted: boolean; progress: number | null; reached: number; units: number };
type Perms = { view: boolean; manage: boolean; self: boolean; apply: boolean; cost: boolean; own: boolean; restricted: boolean };
type LineStat = { line: string; name: string; value: number | null; target: number | null; pct: number | null; tier: number; rate: number | null; gap: number | null };
type PersonRow = { person: string; name: string; branches: string[]; sales_all: number; sales: number; units: number; bills: number; legacy: number; commission: number; projected: number; roles: string[]; lines: LineStat[] };
type BranchRow = { branch: string | null; name: string; sales_all: number; sales: number; units: number; bills: number; commission: number; projected: number; people: number; lines: LineStat[] };
type Detail = { source: Source; plan: Plan & { version: number; source_sheet_id: string | null }; brand: { id: string; name: string } | null; window: { from: string; to: string }; ongoing: boolean; result: PlanResult & { restricted: boolean }; projection: (PlanResult & { restricted: boolean }) | null;
  breakdown: { people: PersonRow[]; branches: BranchRow[] };
  versions: { version: number; is_current: boolean; status: string; name: string; created_at: string; created_by_name: string | null; change_reason: string | null; source_sheet_id: string | null; source_sheet_version: number | null; batch_id: string | null; lines: number; splits: number; owner_name: string }[];
  batches: { id: string; sheet_id: string | null; by_name: string | null; reason: string | null; at: string; items: { code: string; from_version: number | null; to_version: number }[]; reverted_at: string | null; reverted_by_name: string | null }[];
  perms: Perms & { manage_this: boolean }; refs: { categories: { id: string; name_th: string }[]; products: { id: string; sku: string; name_th: string }[]; branches: { id: string; code: string; name: string; name_th: string | null }[] }; generated_at: string };
type Tab = "people" | "branches" | "lines" | "splits" | "versions";
export type CommissionView = { brand: string; status: string; q: string; plan: string; tab: Tab; mode: "table" | "chart"; branch: string; role: string; line: string; who: string; from: string; to: string };
const baht = (n: number) => formatTHB(n, false);
const ymd = (iso: string, endExcl = false) => new Date(Date.parse(iso) + 7 * 3600_000 - (endExcl ? 1 : 0)).toISOString().slice(0, 10);
const DEF: CommissionView = { brand: "", status: "live", q: "", plan: "", tab: "people", mode: "table", branch: "", role: "", line: "", who: "", from: "", to: "" };

export function CommissionPlans({ initialPlan, brands: allBrands = [], embedded = false }: { initialPlan?: string | null; brands?: { id: string; name: string }[]; /** อยู่ในหน้าค่าคอม (มีหัวเรื่องแล้ว) — ไม่ซ้ำหัวเรื่อง */ embedded?: boolean }) {
  const { L } = useI18n();
  const router = useRouter(); // เปิดชีตในแอปแบบไม่โหลดหน้าใหม่ทั้งแอป (เร็วกว่า window.location)
  const toast = useToast();
  const [data, setData] = useState<{ plans: PlanSum[]; perms: Perms; legacy_rules: number; generated_at: string } | null>(null), [err, setErr] = useState("");
  const [vs, setVs0] = useState<CommissionView>({ ...DEF, plan: initialPlan ?? "" });
  const [busy, setBusy] = useState(""), [setters, setSetters] = useState(false);
  const setVs = (v: CommissionView) => { setVs0(v); const u = new URLSearchParams(window.location.search); if (v.plan) u.set("plan", v.plan); else u.delete("plan"); window.history.replaceState(null, "", `${window.location.pathname}${u.toString() ? `?${u}` : ""}`); };
  const load = useCallback(async () => {
    setErr("");
    try { const r = await fetch("/api/admin/commission/plans?view=list", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setData(j); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setData({ plans: [], perms: { view: false, manage: false, self: false, apply: false, cost: false, own: false, restricted: false }, legacy_rules: 0, generated_at: new Date().toISOString() }); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const brands = useMemo(() => [...new Map((data?.plans ?? []).filter((p) => p.brand_id).map((p) => [p.brand_id!, p.brand ?? "—"])).entries()], [data]);
  const now = Date.now();
  const liveOf = (p: PlanSum) => p.status === "active" && Date.parse(p.starts_at) <= now && Date.parse(p.ends_at) > now;
  const shown = useMemo(() => (data?.plans ?? []).filter((p) => (!vs.brand || p.brand_id === vs.brand)
    && (vs.status === "all" || (vs.status === "live" ? p.status === "active" || p.status === "draft" : p.status === vs.status))
    && (!vs.q.trim() || `${p.code} ${p.name} ${p.owner_name} ${p.brand ?? ""}`.toLowerCase().includes(vs.q.trim().toLowerCase()))), [data, vs]);
  const kpi = useMemo(() => { const act = shown.filter((p) => p.status === "active"); const total = act.reduce((a, p) => a + p.total, 0), sales = act.reduce((a, p) => a + p.sales, 0); return { live: shown.filter(liveOf).length, total, sales, pct: sales ? (total / sales) * 100 : null, unassigned: act.reduce((a, p) => a + p.unassigned, 0), people: act.reduce((a, p) => a + p.people, 0) }; }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  async function openSheet(code?: string) {
    setBusy(code ?? "new");
    try { await createFromTemplate("commission", code ? { mode: "current", code } : { mode: "blank" }, { source: "/admin/commission", navigate: (h) => router.push(h) }); }
    catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); setBusy(""); }
  }
  const statusBadge = (p: { status: string; starts_at: string; ends_at: string }) => {
    if (p.status === "draft") return <Badge tone="neutral">{L("ร่าง", "Draft", "草稿")}</Badge>;
    if (p.status === "closed") return <Badge tone="info">{L("ปิดรอบแล้ว", "Closed", "已结束")}</Badge>;
    if (p.status === "cancelled") return <Badge tone="danger">{L("ยกเลิก", "Cancelled", "已取消")}</Badge>;
    return Date.parse(p.starts_at) > now ? <Badge tone="warn">{L("รอเริ่ม", "Upcoming", "待开始")}</Badge> : Date.parse(p.ends_at) <= now ? <Badge tone="info">{L("ครบรอบ", "Period ended", "周期结束")}</Badge> : <Badge tone="ok">{L("ใช้งาน", "Live", "生效中")}</Badge>;
  };
  const statusText = (p: PlanSum) => ({ draft: L("ร่าง", "Draft", "草稿"), active: liveOf(p) ? L("ใช้งาน", "Live", "生效中") : Date.parse(p.starts_at) > now ? L("รอเริ่ม", "Upcoming", "待开始") : L("ครบรอบ", "Period ended", "周期结束"), closed: L("ปิดรอบแล้ว", "Closed", "已结束"), cancelled: L("ยกเลิก", "Cancelled", "已取消") } as Record<string, string>)[p.status] ?? p.status;
  const cols: XCol<PlanSum>[] = [
    { key: "code", label: L("รหัส", "Code", "代码"), width: 130, text: (p) => p.code, render: (p) => <span className="font-mono text-[11.5px]" translate="no">{p.code} <span className="text-muted">v{p.version}</span></span> },
    { key: "name", label: L("แผน", "Plan", "计划"), width: 220, text: (p) => p.name, render: (p) => <span className="font-semibold">{p.name}</span> },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), width: 110, text: (p) => p.brand ?? "" },
    { key: "period", label: L("รอบ / ช่วงวันที่", "Period / dates", "周期/日期"), width: 190, type: "date", text: (p) => ymd(p.starts_at), render: (p) => <span className="text-[11.5px]">{({ monthly: L("รายเดือน", "Monthly", "按月"), quarterly: L("รายไตรมาส", "Quarterly", "按季度"), custom: L("กำหนดเอง", "Custom", "自定义") } as Record<string, string>)[p.period_type]} · {ymd(p.starts_at)} – {ymd(p.ends_at, true)}</span> },
    { key: "status", label: L("สถานะ", "Status", "状态"), width: 96, text: statusText, render: (p) => statusBadge(p) },
    { key: "owner", label: L("ผู้รับผิดชอบ", "Responsible", "负责人"), width: 150, text: (p) => p.owner_name, render: (p) => <PersonChip name={p.owner_name} linked={!!p.owner_key} /> },
    { key: "sales", label: L("ยอดเข้าเงื่อนไข", "Qualifying sales", "符合条件销售"), width: 130, type: "number", right: true, text: (p) => String(p.sales), render: (p) => (p.restricted ? "—" : `฿${baht(p.sales)}`) },
    { key: "progress", label: L("% ถึงเป้า", "% of target", "目标%"), width: 130, type: "number", text: (p) => (p.progress == null ? "" : String(p.progress)), render: (p) => (p.progress == null ? <span className="text-muted">{L("ไม่มีเป้า", "No target", "无目标")}</span> : <span className="block"><span className="text-[11px] tnum">{p.progress}%</span><Bar pct={p.progress} /></span>) },
    { key: "reached", label: L("ถึงขั้น", "Tier reached", "达档"), width: 82, type: "number", right: true, text: (p) => String(p.reached), render: (p) => `${p.reached}/${p.units}` },
    { key: "total", label: L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金"), width: 130, type: "number", right: true, text: (p) => String(p.total), render: (p) => <b className="text-ok">฿{baht(p.total)}</b> },
    { key: "people", label: L("คน", "People", "人数"), width: 64, type: "number", right: true, text: (p) => String(p.people) },
    { key: "ratio", label: L("ค่าคอม/ยอด", "Comm./sales", "佣金/销售"), width: 96, type: "number", right: true, text: (p) => (p.sales ? ((p.total / p.sales) * 100).toFixed(2) : ""), render: (p) => (p.sales && !p.restricted ? `${((p.total / p.sales) * 100).toFixed(2)}%` : "—") },
    { key: "source", label: L("ที่มาข้อมูล", "Data source", "数据来源"), width: 240, text: (p) => `${p.source?.sheet_title ?? ""} ${p.source?.by ?? ""}`, render: (p) => <span className="text-[11px] text-muted" title={p.source?.reason ?? undefined}>{p.source?.sheet_id ? <a href={`/admin/sheets/${p.source.sheet_id}`} onClick={(e) => e.stopPropagation()} className="text-brand hover:underline">{p.source.sheet_title ?? L("ชีต", "Sheet", "表格")}</a> : L("ในระบบ", "system", "系统")} · {p.source?.by ?? "—"} · {new Date(p.source?.at ?? p.created_at).toLocaleDateString()} · v{p.version}</span> },
  ];
  const excelCols: ExcelCol<PlanSum>[] = cols.map((c) => ({ key: c.key, label: c.label, map: (p: PlanSum) => (c.type === "number" ? Number(c.text(p) || 0) : c.key === "period" ? `${ymd(p.starts_at)} – ${ymd(p.ends_at, true)}` : c.key === "source" ? `${p.source?.sheet_title ?? ""} · ${p.source?.by ?? ""} · v${p.version}` : c.text(p)) }));
  const exportList = () => downloadExcel(`commission-plans-${new Date().toISOString().slice(0, 10)}.xls`, excelCols, shown, L("แผนค่าคอมมิชชัน", "Commission plans", "佣金计划"));
  const settersBrands = allBrands.length ? allBrands : brands.map(([id, name]) => ({ id, name }));

  if (!data) return <Skeleton className="h-48" />;
  return (
    <div className="space-y-4" data-guide="commission-plans">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 mr-auto">
          {embedded ? null : <h1 className="text-lg font-semibold flex items-center gap-1.5"><Target size={18} className="text-brand" />{L("ค่าคอมมิชชัน", "Commission", "佣金")}</h1>}
          <p className="text-[11px] text-muted flex items-center gap-1" data-guide="commission-freshness" title={L("ยอดขายจาก POS + ยอดระบบเดิม (Lark) ก่อนสาขาเปิด POS · คิดใหม่ทุกครั้งที่เปิด", "Sales from POS + legacy (Lark) before POS go-live · recalculated on open", "POS + Lark 销售 · 每次打开重新计算")}>
            <Clock size={11} />{L("ข้อมูล ณ", "Data as of", "数据时间")} {new Date(data.generated_at).toLocaleString()} · {L("ยอด POS + Lark", "POS + Lark sales", "POS + Lark 销售")}{data.perms.restricted ? ` · ${L("เห็นเฉพาะขอบเขตของคุณ", "your scope only", "仅您的范围")}` : ""}</p>
        </div>
        <PageViews report="commission" state={vs} onApply={(v) => setVs({ ...DEF, ...v })} shareButton snapshot={() => ({ state: vs, plans: shown.map((p) => ({ code: p.code, name: p.name, brand: p.brand, status: p.status, owner: p.owner_name, progress: p.progress, total: p.total })) })} />
        {settersBrands.length ? <Button variant="ghost" data-guide="commission-setters" onClick={() => setSetters(true)}><UserCog size={14} />{L("ใครตั้งค่าได้", "Who can set", "谁可设置")}</Button> : null}
        {data.perms.manage ? <Button variant="primary" data-guide="commission-new-sheet" loading={busy === "new"} onClick={() => void openSheet()}><FileSpreadsheet size={14} />{L("สร้างแผนในชีต", "New plan in sheet", "在表格中新建计划")}</Button> : null}
      </div>
      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}

      {vs.plan ? <PlanDrill code={vs.plan} vs={vs} setVs={setVs} onChanged={() => void load()} onOpenSheet={(c) => void openSheet(c)} busy={busy} statusBadge={statusBadge} onSetters={() => setSetters(true)} /> : <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiTile label={L("แผนที่ใช้งานอยู่", "Live plans", "生效计划")} value={formatInt(kpi.live)} accent="lavender" icon={<Target size={14} />} sub={L(`${shown.length} แผนตามตัวกรอง`, `${shown.length} plans in filter`, `筛选 ${shown.length} 个计划`)} />
          <KpiTile label={L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金")} value={`฿${baht(kpi.total)}`} accent="mint" icon={<Coins size={14} />} sub={L(`${formatInt(kpi.people)} คนได้ค่าคอม`, `${formatInt(kpi.people)} people earning`, `${formatInt(kpi.people)} 人获佣`)} />
          <KpiTile label={L("ยอดที่เข้าเงื่อนไข", "Qualifying sales", "符合条件销售额")} value={`฿${baht(kpi.sales)}`} accent="peach" icon={<TrendingUp size={14} />} />
          <KpiTile label={L("ค่าคอม / ยอดขาย", "Commission / sales", "佣金/销售额")} value={kpi.pct == null ? "—" : `${kpi.pct.toFixed(2)}%`} accent="coral" icon={<BarChart3 size={14} />} sub={kpi.unassigned ? L(`ไม่มีผู้รับ ฿${baht(kpi.unassigned)}`, `฿${baht(kpi.unassigned)} unassigned`, `无人领取 ฿${baht(kpi.unassigned)}`) : undefined} />
        </div>
        <div className="card px-3 py-2.5 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={vs.q} onChange={(e) => setVs({ ...vs, q: e.target.value })} placeholder={L("ค้นหา รหัส / ชื่อแผน / ผู้รับผิดชอบ", "Search code / plan / owner", "搜索代码/计划/负责人")} className="input w-full !h-9 pl-9" /></div>
          <Select value={vs.brand} onChange={(e) => setVs({ ...vs, brand: e.target.value })} className="!h-9 w-auto"><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{brands.map(([id, n]) => <option key={id} value={id}>{n} ({data.plans.filter((p) => p.brand_id === id).length})</option>)}</Select>
          <Select value={vs.status} onChange={(e) => setVs({ ...vs, status: e.target.value })} className="!h-9 w-auto">
            <option value="live">{L("ใช้งาน + ร่าง", "Active + draft", "生效+草稿")}</option><option value="active">{L("ใช้งาน", "Active", "生效")}</option><option value="draft">{L("ร่าง", "Draft", "草稿")}</option>
            <option value="closed">{L("ปิดรอบแล้ว", "Closed", "已结束")}</option><option value="cancelled">{L("ยกเลิก", "Cancelled", "已取消")}</option><option value="all">{L("ทั้งหมด", "All", "全部")}</option></Select>
          <Button variant="ghost" onClick={exportList} disabled={!shown.length}><FileDown size={14} />Excel</Button>
          <OpenInSheetButton size="sm" title={L("แผนค่าคอมมิชชัน", "Commission plans", "佣金计划")} columns={excelCols} rows={shown} disabled={!shown.length} />
        </div>
        <div data-guide="commission-plan-card"><XTable rows={shown} cols={cols} rowKey={(p) => p.code} onRow={(p) => setVs({ ...vs, plan: p.code })}
          ctx={(p) => [{ label: L("เปิดรายละเอียด", "Open details", "打开详情"), onClick: () => setVs({ ...vs, plan: p.code }) }, ...(data.perms.manage ? [{ label: L("แก้ไขผ่านชีต", "Edit in sheet", "在表格中编辑"), onClick: () => void openSheet(p.code) }] : []), ...(p.source_sheet_id ? [{ label: L("เปิดชีตต้นทาง", "Open source sheet", "打开来源表格"), onClick: () => window.open(`/admin/sheets/${p.source_sheet_id}`, "_blank") }] : [])]}
          actions={(p) => <>{data.perms.manage ? <button title={L("แก้ไขผ่านชีต", "Edit in sheet", "在表格中编辑")} aria-label={L("แก้ไขผ่านชีต", "Edit in sheet", "在表格中编辑")} onClick={() => void openSheet(p.code)} className="h-7 w-7 grid place-items-center rounded-md border border-line text-muted hover:text-brand"><FileSpreadsheet size={13} /></button> : null}
            <button onClick={() => setVs({ ...vs, plan: p.code })} className="h-7 px-2 rounded-md border border-line text-[11.5px] inline-flex items-center gap-1 hover:bg-surface2">{L("เจาะดู", "Drill", "明细")}<ChevronRight size={12} /></button></>}
          empty={<EmptyState icon={<Coins size={24} />} title={L("ยังไม่มีแผนค่าคอม", "No commission plans yet", "暂无佣金计划")} body={data.perms.manage ? L("กด “สร้างแผนในชีต” — ตั้งเป้า ขั้น เงื่อนไข และส่วนแบ่งในชีตแม่แบบ ตรวจ/จำลองด้วยยอดจริง แล้วนำไปใช้", "Press “New plan in sheet” — set targets, tiers, conditions and splits, preview on real sales, then apply", "点击“在表格中新建计划”") : L("ผู้ตั้งค่าคอมของแบรนด์ตั้งแผนผ่านชีตงาน", "Brand commission setters create plans via sheets", "由品牌佣金设置人通过表格设置")} />} /></div>
      </>}
      {data.legacy_rules ? <a data-guide="commission-legacy" href="/admin/products?tab=commission&legacy=1" className="text-[12px] text-muted hover:text-brand inline-flex items-center gap-1"><History size={12} />{L(`กฎค่าคอมแบบเดิม ${data.legacy_rules} กฎ (ยังคิดเหมือนเดิม)`, `${data.legacy_rules} legacy rule(s) (still calculated)`, `旧版规则 ${data.legacy_rules} 条`)}</a> : null}
      {setters ? <SettersDrawer brands={settersBrands} initial={vs.brand || null} onClose={() => setSetters(false)} /> : null}
    </div>
  );
}

function Bar({ pct }: { pct: number | null }) {
  const w = pct == null || !Number.isFinite(pct) ? 0 : Math.min(100, pct);
  return <span className="block h-1.5 rounded-full bg-surface2 overflow-hidden mt-0.5"><span className={`block h-full rounded-full ${pct != null && pct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${w}%` }} /></span>;
}
function PersonChip({ name, linked = true }: { name: string; linked?: boolean }) {
  return <span className="inline-flex items-center gap-1 h-[22px] pl-0.5 pr-2 rounded-full bg-brand/10 text-brand dark:text-[rgb(var(--c-ink))] text-[11.5px] max-w-full" title={linked ? name : `${name} (ยังไม่ผูกคน)`}><span className="h-[18px] w-[18px] rounded-full bg-brand/20 grid place-items-center text-[10px] font-semibold shrink-0">{(name || "?").slice(0, 1)}</span><span className="truncate" translate="no">{name}</span>{linked ? null : <AlertTriangle size={10} className="text-warn shrink-0" />}</span>;
}
function Chip({ children }: { children: React.ReactNode }) { return <span className="inline-flex items-center h-6 px-2 rounded-full bg-surface2 text-[11px]">{children}</span>; }

/** เจาะแผน: ตัวกรอง + รายคน / รายสาขา / เป้าและขั้น / ส่วนแบ่ง / รุ่น · ตาราง ↔ กราฟ · Excel · เปิดใน Excel ของแอป · แก้ไขผ่านชีต */
function PlanDrill({ code, vs, setVs, onChanged, onOpenSheet, busy, statusBadge, onSetters }: { code: string; vs: CommissionView; setVs: (v: CommissionView) => void; onChanged: () => void; onOpenSheet: (c: string) => void; busy: string; statusBadge: (p: { status: string; starts_at: string; ends_at: string }) => React.ReactNode; onSetters: () => void }) {
  const { L } = useI18n();
  const toast = useToast();
  const [d, setD] = useState<Detail | null>(null), [err, setErr] = useState(""), [detail, setDetail] = useState<string | null>(null), [lineOpen, setLineOpen] = useState<Set<string>>(new Set());
  const load = useCallback(async () => {
    setErr("");
    try {
      const q = new URLSearchParams({ view: "plan", code }); if (vs.from) q.set("from", `${vs.from}T00:00:00+07:00`); if (vs.to) { const t = new Date(`${vs.to}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); q.set("to", `${t.toISOString().slice(0, 10)}T00:00:00+07:00`); }
      const r = await fetch(`/api/admin/commission/plans?${q}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); setLineOpen(new Set((j as Detail).plan.lines.map((l) => l.key)));
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [code, vs.from, vs.to]);
  useEffect(() => { setD(null); void load(); }, [load]);
  // จ่ายซ้ำ/ซ้อน → เซิร์ฟเวอร์ตอบ 409 needs_ack → หน้าต่างยืนยัน (ติ๊กยืนยัน) แล้วส่งซ้ำพร้อม ack_overlap
  const [ovAsk, setOvAsk] = useState<{ body: Record<string, unknown>; items: Overlap[] } | null>(null), [ovBusy, setOvBusy] = useState(false);
  async function act(body: Record<string, unknown>, ok: string, skipConfirm = false) {
    if (!skipConfirm && !window.confirm(ok)) return;
    try { const r = await fetch("/api/admin/commission/plans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json();
      if (r.status === 409 && j.needs_ack) { setOvAsk({ body, items: j.overlaps ?? [] }); return; }
      if (!r.ok) throw Error(j.error); toast.push({ tone: "ok", title: L("บันทึกแล้ว (สร้างรุ่นใหม่)", "Saved (new version)", "已保存（新版本）") }); setOvAsk(null); void load(); onChanged(); }
    catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); }
  }
  const p = d?.plan, r = d?.result;
  const names = useMemo(() => ({ cat: new Map((d?.refs.categories ?? []).map((x) => [x.id, x.name_th])), prod: new Map((d?.refs.products ?? []).map((x) => [x.id, x.sku])), br: new Map((d?.refs.branches ?? []).map((x) => [x.id, x.code])) }), [d]);
  const roleLabel = (k: string) => ({ seller: L("คนขาย", "Seller", "销售员"), team: L("ทีม", "Team", "团队"), manager: L("ผู้จัดการสาขา", "Branch manager", "店长"), supervisor: L("หัวหน้า", "Supervisor", "主管"), person: L("บุคคล", "Person", "人员") } as Record<string, string>)[k] ?? k;
  const shareLabel = (s: string, v: number) => (s === "pool_pct" ? L(`${v}% ของก้อน`, `${v}% of pool`, `佣金池 ${v}%`) : s === "sales_pct" ? L(`${v}% ของยอด`, `${v}% of sales`, `销售额 ${v}%`) : `฿${baht(v)}`);
  const lineStat = (ls: LineStat[]) => (vs.line ? ls.find((x) => x.line === vs.line) : ls.find((x) => x.target != null) ?? ls[0]) ?? null;
  const set = (o: Partial<CommissionView>) => setVs({ ...vs, ...o });
  const people = useMemo(() => (d?.breakdown.people ?? []).filter((x) => (!vs.branch || x.branches.includes(vs.branch)) && (!vs.role || x.roles.includes(vs.role)) && (!vs.who.trim() || x.name.toLowerCase().includes(vs.who.trim().toLowerCase())) && (!vs.line || x.lines.some((l) => l.line === vs.line) || r?.payouts.some((y) => y.person === x.person && y.line === vs.line))), [d, vs, r]);
  const branches = useMemo(() => (d?.breakdown.branches ?? []).filter((x) => !vs.branch || x.name === vs.branch), [d, vs.branch]);
  const pct = (s: LineStat | null) => (s?.pct != null && Number.isFinite(s.pct) ? s.pct : null);
  const tierTxt = (s: LineStat | null) => (!s ? "—" : s.tier < 0 ? L("ยังไม่ถึง", "below", "未达") : `${s.tier + 1}${s.rate != null ? ` · ${s.rate}` : ""}`);
  const pCols: XCol<PersonRow>[] = [
    { key: "name", label: L("คน", "Person", "人员"), width: 190, text: (x) => x.name, render: (x) => <PersonChip name={x.name} linked={!x.person.startsWith("lark:")} /> },
    { key: "branches", label: L("สาขา", "Branches", "门店"), width: 170, text: (x) => x.branches.join(", ") },
    { key: "roles", label: L("บทบาท", "Role", "角色"), width: 110, text: (x) => x.roles.map(roleLabel).join(", ") },
    { key: "sales_all", label: L("ยอดขายทั้งแบรนด์", "Brand sales", "品牌销售"), width: 130, type: "number", right: true, text: (x) => String(x.sales_all), render: (x) => `฿${baht(x.sales_all)}` },
    { key: "sales", label: L("ยอดเข้าเงื่อนไข", "Qualifying", "符合条件"), width: 120, type: "number", right: true, text: (x) => String(x.sales), render: (x) => `฿${baht(x.sales)}` },
    { key: "units", label: L("ชิ้น", "Units", "件"), width: 64, type: "number", right: true, text: (x) => String(x.units) },
    { key: "target", label: L("เป้า", "Target", "目标"), width: 110, type: "number", right: true, text: (x) => String(lineStat(x.lines)?.target ?? ""), render: (x) => { const s = lineStat(x.lines); return s?.target != null ? formatInt(s.target) : "—"; } },
    { key: "pct", label: L("% ถึงเป้า", "% of target", "目标%"), width: 120, type: "number", text: (x) => String(pct(lineStat(x.lines)) ?? ""), render: (x) => { const v = pct(lineStat(x.lines)); return v == null ? "—" : <span className="block"><span className="text-[11px] tnum">{v}%</span><Bar pct={v} /></span>; } },
    { key: "tier", label: L("ขั้น · อัตรา", "Tier · rate", "档 · 费率"), width: 100, text: (x) => tierTxt(lineStat(x.lines)) },
    { key: "commission", label: L("ค่าคอมถึงวันนี้", "Earned", "已得"), width: 120, type: "number", right: true, text: (x) => String(x.commission), render: (x) => <b className="text-ok">฿{baht(x.commission)}</b> },
    { key: "projected", label: L("คาดการณ์สิ้นรอบ", "Projected", "预计"), width: 120, type: "number", right: true, text: (x) => String(x.projected), render: (x) => (d?.projection ? `฿${baht(x.projected)}` : "—") },
  ];
  const bCols: XCol<BranchRow>[] = [
    { key: "name", label: L("สาขา", "Branch", "门店"), width: 210, text: (x) => x.name },
    { key: "sales_all", label: L("ยอดขายทั้งแบรนด์", "Brand sales", "品牌销售"), width: 130, type: "number", right: true, text: (x) => String(x.sales_all), render: (x) => `฿${baht(x.sales_all)}` },
    { key: "sales", label: L("ยอดเข้าเงื่อนไข", "Qualifying", "符合条件"), width: 120, type: "number", right: true, text: (x) => String(x.sales), render: (x) => `฿${baht(x.sales)}` },
    { key: "units", label: L("ชิ้น", "Units", "件"), width: 64, type: "number", right: true, text: (x) => String(x.units) },
    { key: "people", label: L("คน", "People", "人数"), width: 64, type: "number", right: true, text: (x) => String(x.people) },
    { key: "target", label: L("เป้า (สาขา)", "Target (branch)", "门店目标"), width: 120, type: "number", right: true, text: (x) => String(lineStat(x.lines)?.target ?? ""), render: (x) => { const s = lineStat(x.lines); return s?.target != null ? formatInt(s.target) : "—"; } },
    { key: "pct", label: L("% ถึงเป้า", "% of target", "目标%"), width: 120, type: "number", text: (x) => String(pct(lineStat(x.lines)) ?? ""), render: (x) => { const v = pct(lineStat(x.lines)); return v == null ? "—" : <span className="block"><span className="text-[11px] tnum">{v}%</span><Bar pct={v} /></span>; } },
    { key: "tier", label: L("ขั้น · อัตรา", "Tier · rate", "档 · 费率"), width: 100, text: (x) => tierTxt(lineStat(x.lines)) },
    { key: "commission", label: L("ค่าคอมถึงวันนี้", "Earned", "已得"), width: 120, type: "number", right: true, text: (x) => String(Math.round(x.commission * 100) / 100), render: (x) => <b className="text-ok">฿{baht(x.commission)}</b> },
    { key: "projected", label: L("คาดการณ์สิ้นรอบ", "Projected", "预计"), width: 120, type: "number", right: true, text: (x) => String(x.projected), render: (x) => (d?.projection ? `฿${baht(x.projected)}` : "—") },
  ];
  const sCols: XCol<Plan["splits"][number]>[] = [
    { key: "line", label: L("รายการ", "Line", "条目"), width: 170, text: (s) => (s.line ? p?.lines.find((l) => l.key === s.line)?.name ?? s.line : L("ทุกรายการ", "All lines", "全部")) },
    { key: "role", label: L("บทบาท", "Role", "角色"), width: 140, text: (s) => roleLabel(s.role) },
    { key: "person", label: L("บุคคล", "Person", "人员"), width: 160, text: (s) => s.person?.n ?? "", render: (s) => (s.person ? <PersonChip name={s.person.n} linked={!!s.person.k} /> : "—") },
    { key: "share", label: L("ได้", "Gets", "所得"), width: 140, text: (s) => shareLabel(s.share, s.value) },
    { key: "stake", label: L("ส่วนได้ส่วนเสีย", "Stake", "利益相关"), width: 240, text: (s) => [s.stake, s.note].filter(Boolean).join(" · ") },
  ];
  const cur = vs.tab === "people" ? { cols: pCols as XCol<unknown>[], rows: people as unknown[] } : vs.tab === "branches" ? { cols: bCols as XCol<unknown>[], rows: branches as unknown[] } : vs.tab === "splits" ? { cols: sCols as XCol<unknown>[], rows: (p?.splits ?? []) as unknown[] } : null;
  const xl = cur ? cur.cols.map((c) => ({ key: c.key, label: c.label, map: (x: unknown) => (c.type === "number" ? Number(c.text(x) || 0) : c.text(x)) })) : [];
  const xlTitle = p ? `${p.code} · ${p.name} · ${({ people: L("รายคน", "By person", "按人"), branches: L("รายสาขา", "By branch", "按门店"), splits: L("ส่วนแบ่ง", "Splits", "分配"), lines: "", versions: "" } as Record<Tab, string>)[vs.tab]} · ${ymd(d!.window.from)} – ${ymd(d!.window.to, true)}` : "";
  const exportCur = () => cur && downloadExcel(`commission-${code}-${vs.tab}.xls`, xl, cur.rows, xlTitle);
  const chartRows = (vs.tab === "branches" ? branches : people).filter((x) => x.commission > 0 || x.projected > 0).slice(0, 15);
  const chartData = chartRows.map((x) => ({ label: x.name, value: x.commission, prev: x.projected }));
  const unitVal = (l: Plan["lines"][number], u: UnitResult) => (u.value == null || !Number.isFinite(u.value) ? "—" : l.metric === "sales" || l.metric === "margin" ? `฿${baht(u.value)}` : formatInt(u.value));
  return (
    <div className="space-y-3" data-guide="commission-detail">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setVs({ ...vs, plan: "", tab: "people", branch: "", role: "", line: "", who: "", from: "", to: "" })} className="h-8 px-2.5 rounded-lg border border-line text-[12.5px] inline-flex items-center gap-1 hover:bg-surface2"><ArrowLeft size={13} />{L("ทุกแผน", "All plans", "全部计划")}</button>
        {p ? <span className="text-[15px] font-semibold inline-flex items-center gap-2">{p.name}{statusBadge(p)}<span className="font-mono text-[11px] text-muted font-normal" translate="no">{p.code} · v{p.version} · {d?.brand?.name ?? "—"}</span></span> : <span className="text-muted">{code}</span>}
        <span className="ml-auto flex flex-wrap gap-1.5">
          {d?.perms.manage_this && p ? <Button variant="primary" size="sm" loading={busy === p.code} onClick={() => onOpenSheet(p.code)} data-guide="commission-detail-sheet"><FileSpreadsheet size={13} />{L("แก้ไขผ่านชีต", "Edit in sheet", "在表格中编辑")}</Button> : null}
          <Button variant="ghost" size="sm" onClick={onSetters}><UserCog size={13} />{L("ใครตั้งค่าได้", "Who can set", "谁可设置")}</Button>
          {d?.perms.manage_this && p?.status === "active" ? <Button variant="ghost" size="sm" onClick={() => void act({ action: "set_status", code: p.code, status: "closed", expect: p.version }, L("ปิดรอบแผนนี้? (สร้างรุ่นใหม่ ย้อนได้)", "Close this plan? (new version, revertible)", "关闭此计划？"))}>{L("ปิดรอบ", "Close", "关闭")}</Button> : null}
          {d?.perms.manage_this && p && (p.status === "draft" || p.status === "closed") ? <Button variant="ghost" size="sm" onClick={() => void act({ action: "set_status", code: p.code, status: "active", expect: p.version }, L("เปิดใช้งานแผนนี้?", "Activate this plan?", "启用此计划？"))}>{L("เปิดใช้งาน", "Activate", "启用")}</Button> : null}
        </span>
      </div>
      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      {!d && !err ? <Skeleton className="h-64" /> : null}
      {d && p && r ? <>
        <SourceBadge s={d.source} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiTile label={r.restricted ? L("ค่าคอมในขอบเขตของคุณ", "Your scope", "您的范围") : L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金")} value={`฿${baht(r.total)}`} accent="mint" icon={<Coins size={14} />} />
          <KpiTile label={L("คาดการณ์สิ้นรอบ", "Projected at period end", "周期末预计")} value={d.projection ? `฿${baht(d.projection.total)}` : "—"} accent="lavender" icon={<TrendingUp size={14} />} sub={d.ongoing ? L("ตามอัตราขายปัจจุบัน", "at current run-rate", "按当前速度") : undefined} />
          <KpiTile label={L("ยอดที่เข้าเงื่อนไข", "Qualifying sales", "符合条件销售额")} value={r.restricted ? "—" : `฿${baht(r.sales)}`} accent="peach" icon={<BarChart3 size={14} />} />
          <KpiTile label={L("ค่าคอม/ยอด", "Commission/sales", "佣金/销售额")} value={!r.restricted && r.sales ? `${((r.total / r.sales) * 100).toFixed(2)}%` : "—"} accent="coral" icon={<Target size={14} />} sub={r.unassigned ? L(`ไม่มีผู้รับ ฿${baht(r.unassigned)}`, `฿${baht(r.unassigned)} unassigned`, `无人领取`) : undefined} />
        </div>
        <div className="card px-3 py-2.5 flex flex-wrap items-center gap-2 text-[12.5px]" data-guide="commission-drill-filters">
          <Select value={vs.branch} onChange={(e) => set({ branch: e.target.value })} className="!h-9 w-auto"><option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>{d.breakdown.branches.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}</Select>
          <div className="relative min-w-[150px]"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={vs.who} onChange={(e) => set({ who: e.target.value })} placeholder={L("คน", "Person", "人员")} className="input !h-9 pl-8 w-40" /></div>
          <Select value={vs.role} onChange={(e) => set({ role: e.target.value })} className="!h-9 w-auto"><option value="">{L("ทุกบทบาท", "All roles", "全部角色")}</option>{["seller", "team", "manager", "supervisor", "person"].map((k) => <option key={k} value={k}>{roleLabel(k)}</option>)}</Select>
          <Select value={vs.line} onChange={(e) => set({ line: e.target.value })} className="!h-9 w-auto"><option value="">{L("ทุกรายการ/สินค้า", "All lines/products", "全部条目")}</option>{p.lines.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}</Select>
          <span className="inline-flex items-center gap-1"><input type="date" value={vs.from || ymd(d.window.from)} min={ymd(p.starts_at)} max={ymd(p.ends_at, true)} onChange={(e) => set({ from: e.target.value })} className="input !h-9" />–<input type="date" value={vs.to || ymd(d.window.to, true)} min={ymd(p.starts_at)} max={ymd(p.ends_at, true)} onChange={(e) => set({ to: e.target.value })} className="input !h-9" /></span>
          <span className="text-[11px] text-muted">{p.include_legacy ? L("รวม Lark ก่อนเปิด POS", "incl. Lark before go-live", "含 Lark") : L("เฉพาะ POS", "POS only", "仅 POS")}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<Tab> value={vs.tab} onChange={(t) => set({ tab: t })} options={[
            { value: "people", label: <span className="inline-flex items-center gap-1"><Users size={13} />{L("รายคน", "By person", "按人")} ({people.length})</span> },
            { value: "branches", label: <span className="inline-flex items-center gap-1"><Store size={13} />{L("รายสาขา", "By branch", "按门店")} ({branches.length})</span> },
            { value: "lines", label: <span className="inline-flex items-center gap-1"><Target size={13} />{L("เป้าและขั้น", "Targets & tiers", "目标与档位")}</span> },
            { value: "splits", label: <span className="inline-flex items-center gap-1"><Layers size={13} />{L("ส่วนแบ่ง", "Splits", "分配")}</span> },
            { value: "versions", label: <span className="inline-flex items-center gap-1"><History size={13} />{L("รุ่น", "Versions", "版本")} ({d.versions.length})</span> },
          ]} />
          {cur ? <span className="ml-auto flex gap-1.5">
            {vs.tab !== "splits" ? <span className="inline-flex rounded-lg border border-line overflow-hidden" data-guide="commission-view-toggle">
              <button title={L("ตาราง", "Table", "表格")} aria-label={L("ตาราง", "Table", "表格")} onClick={() => set({ mode: "table" })} className={`h-8 w-8 grid place-items-center ${vs.mode === "table" ? "bg-ink text-surface" : "hover:bg-surface2"}`}><Table2 size={14} /></button>
              <button title={L("กราฟ", "Chart", "图表")} aria-label={L("กราฟ", "Chart", "图表")} onClick={() => set({ mode: "chart" })} className={`h-8 w-8 grid place-items-center ${vs.mode === "chart" ? "bg-ink text-surface" : "hover:bg-surface2"}`}><BarChart3 size={14} /></button></span> : null}
            <Button variant="ghost" size="sm" onClick={() => exportCur()} disabled={!cur.rows.length}><FileDown size={13} />Excel</Button>
            <OpenInSheetButton size="sm" title={xlTitle} columns={xl} rows={cur.rows} disabled={!cur.rows.length} />
          </span> : null}
        </div>

        {(vs.tab === "people" || vs.tab === "branches") && vs.mode === "chart" ? (
          <div className="card p-4"><p className="text-[12px] text-muted mb-2">{L("ค่าคอมถึงวันนี้ (แท่งเข้ม) เทียบคาดการณ์สิ้นรอบ (แท่งจาง) · กดแท่งเพื่อเจาะ", "Earned to date (solid) vs projected (light) · click a bar to drill", "已得 vs 预计 · 点击查看")}</p>
            {chartData.length ? <RankedBars data={chartData} compare={!!d.projection} valueFormat={(n) => `฿${formatInt(n)}`} onBarClick={(i) => { const x = chartRows[i] as PersonRow & BranchRow; if (vs.tab === "people") setDetail(x?.person ?? null); else set({ branch: x?.name ?? "", tab: "people" }); }} /> : <p className="text-muted text-[12px]">{L("ไม่มีข้อมูล", "No data", "暂无数据")}</p>}</div>
        ) : null}
        {vs.tab === "people" && vs.mode === "table" ? <XTable rows={people} cols={pCols} rowKey={(x) => x.person} onRow={(x) => setDetail(detail === x.person ? null : x.person)} guide="commission-people" empty={<p className="py-8 text-center text-muted text-[12.5px]">{L("ยังไม่มีใครมียอด/ค่าคอมในช่วงนี้", "No sales or payouts in this window yet", "此期间暂无")}</p>} /> : null}
        {vs.tab === "branches" && vs.mode === "table" ? <XTable rows={branches} cols={bCols} rowKey={(x) => x.branch ?? "none"} onRow={(x) => set({ branch: x.name, tab: "people" })} empty={<p className="py-8 text-center text-muted text-[12.5px]">{L("ไม่มีสาขาในขอบเขตของคุณ", "No branches in your scope", "您的范围内无门店")}</p>} /> : null}
        {detail && (vs.tab === "people") ? (() => { const x = d.breakdown.people.find((y) => y.person === detail); const pays = r.payouts.filter((y) => y.person === detail && (!vs.line || y.line === vs.line)); return x ? (
          <div className="card p-3 space-y-1.5" data-guide="commission-person-detail">
            <p className="text-[13px] font-semibold flex items-center gap-2"><UserRound size={14} />{x.name}<span className="ml-auto tnum text-ok">฿{baht(x.commission)}</span></p>
            {x.lines.map((l) => <p key={l.line} className="text-[11.5px] text-muted">{l.name}: {l.value == null ? "—" : formatInt(l.value)}{l.target != null ? ` / ${formatInt(l.target)} (${l.pct ?? "—"}%)` : ""} · {tierTxt(l)}{l.gap != null ? ` · ${L("อีก", "", "还差")} ${formatInt(l.gap)} ${L("ถึงขั้นถัดไป", "to next tier", "达下一档")}` : ""}</p>)}
            {pays.map((y: Payout, i) => <p key={i} className="text-[11.5px] rounded-lg bg-surface2/60 px-2 py-1 flex flex-wrap gap-x-2"><b>{p.lines.find((l) => l.key === y.line)?.name ?? y.line}</b><span className="text-muted">{roleLabel(y.role)} · {shareLabel(y.share, y.value)}{y.branch ? ` · ${names.br.get(y.branch) ?? ""}` : ""}</span><span className="text-muted">{L("ฐาน", "base", "基数")} ฿{baht(y.base)}</span><span className="ml-auto tnum font-semibold">฿{baht(y.amount)}</span></p>)}
          </div>) : null; })() : null}
        {vs.tab === "splits" ? <XTable rows={p.splits.length ? p.splits : [{ line: null, role: "seller" as const, person: null, share: "pool_pct" as const, value: 100, stake: L("ค่าเริ่มต้น", "default", "默认"), note: null }]} cols={sCols} rowKey={(s) => `${s.line}|${s.role}|${s.person?.k ?? ""}|${s.share}|${s.value}`} /> : null}
        {vs.tab === "lines" ? <section className="space-y-2">
          {p.lines.filter((l) => !vs.line || l.key === vs.line).map((l) => { const lr = r.lines.find((x) => x.key === l.key); const isOpen = lineOpen.has(l.key); return (
            <div key={l.key} className="card">
              <button onClick={() => setLineOpen((s) => { const n = new Set(s); if (n.has(l.key)) n.delete(l.key); else n.add(l.key); return n; })} className="w-full text-left px-3 py-2 flex flex-wrap items-center gap-2">
                {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<b>{l.name}</b>
                <span className="text-[11px] text-muted inline-flex items-center gap-1">{l.scope === "sku" ? <Package size={11} /> : l.scope === "category" ? <Layers size={11} /> : <Store size={11} />}{l.scope === "sku" ? l.product_ids.map((id) => names.prod.get(id) ?? "?").slice(0, 4).join(", ") + (l.product_ids.length > 4 ? ` +${l.product_ids.length - 4}` : "") : l.scope === "category" ? names.cat.get(l.category_id ?? "") ?? "?" : L("ทั้งแบรนด์", "Whole brand", "整个品牌")}</span>
                <span className="ml-auto text-[12px] tnum font-semibold text-ok">฿{baht(lr?.paid ?? 0)}</span>
              </button>
              {isOpen ? <div className="px-3 pb-3 space-y-2">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <Chip>{L("วัดจาก", "Measure", "衡量")}: {({ sales: L("ยอดขาย", "Sales", "销售额"), units: L("ชิ้น", "Units", "件数"), bills: L("บิล", "Bills", "单数"), margin: L("กำไรขั้นต้น", "Margin", "毛利") } as Record<string, string>)[l.metric]}</Chip>
                  <Chip>{L("นับยอดของ", "Credit", "计入")}: {({ seller: L("รายคน", "Each seller", "个人"), branch: L("รวมสาขา", "Branch total", "门店合计"), plan: L("รวมทั้งแผน", "Whole plan", "整个计划") } as Record<string, string>)[l.credit]}</Chip>
                  {l.target != null ? <Chip>{L("เป้า", "Target", "目标")}: {l.metric === "sales" || l.metric === "margin" ? `฿${baht(l.target)}` : formatInt(l.target)}</Chip> : l.target_from ? <Chip>{L("เป้า: ยอดขายของสาขา", "Target: branch sales target", "目标：门店销售目标")}</Chip> : null}
                  <Chip>{l.tiers.map((t) => `${l.tier_on === "pct" && (l.target || l.target_from) ? `${t.min}%` : formatInt(t.min)} → ${l.pay === "percent" ? `${t.rate}%` : l.pay === "per_unit" ? `฿${t.rate}/${L("ชิ้น", "pc", "件")}` : `฿${baht(t.rate)}`}`).join(" · ")}</Chip>
                  {l.min_price != null ? <Chip>{L("ราคาขั้นต่ำ", "Min price", "最低价")} ฿{baht(l.min_price)}</Chip> : null}
                  {l.no_discount ? <Chip>{L("ไม่นับที่มีส่วนลด", "Excl. discounted", "不计折扣")}</Chip> : null}
                  {!l.deduct_returns ? <Chip>{L("ไม่หักของคืน", "Returns not deducted", "不扣退货")}</Chip> : null}
                  {l.channel !== "all" ? <Chip>{L("ช่องทาง", "Channel", "渠道")}: {l.channel}</Chip> : null}
                  {l.new_cust ? <Chip>{L("ลูกค้าใหม่เท่านั้น", "New customers only", "仅新客户")}</Chip> : null}
                </div>
                {lr?.units.length ? <div className="overflow-auto rounded-lg border border-line/70"><table className="w-full text-[12px] min-w-[520px]"><thead className="bg-brand text-white text-[10.5px]"><tr><th className="text-left px-2 py-1 font-medium">{l.credit === "seller" ? L("คนขาย", "Seller", "销售员") : l.credit === "branch" ? L("สาขา", "Branch", "门店") : L("ทั้งแผน", "Plan", "计划")}</th><th className="text-right px-2 py-1 font-medium">{L("ทำได้", "Actual", "实际")}</th><th className="px-2 py-1 font-medium w-[30%]">{L("เทียบเป้า", "vs target", "目标")}</th><th className="text-right px-2 py-1 font-medium">{L("อัตรา", "Rate", "费率")}</th><th className="text-right px-2 py-1 font-medium">{L("ก้อนค่าคอม", "Pool", "佣金池")}</th></tr></thead>
                  <tbody className="divide-y divide-line/60">{lr.units.slice(0, 200).map((u) => (
                    <tr key={u.unit}><td className="px-2 py-1 truncate max-w-[200px]" translate="no">{u.label}</td><td className="px-2 py-1 text-right tnum">{unitVal(l, u)}</td>
                      <td className="px-2 py-1">{u.pct != null && Number.isFinite(u.pct) ? <><span className="tnum text-[11px]">{u.pct}%</span><Bar pct={u.pct} /></> : l.target_from && u.target == null ? <span className="text-warn">{L("สาขานี้ยังไม่ตั้งเป้า", "No target set", "未设目标")}</span> : "—"}{u.gap != null && Number.isFinite(u.gap) ? <span className="block text-[10.5px] text-brand">{L("อีก", "", "还差")} {l.metric === "sales" || l.metric === "margin" ? `฿${baht(u.gap)}` : formatInt(u.gap)} {L("ถึงขั้นถัดไป", "to next tier", "达下一档")}</span> : null}</td>
                      <td className="px-2 py-1 text-right tnum">{u.rate == null ? <span className="text-muted">{L("ยังไม่ถึง", "below", "未达")}</span> : l.pay === "percent" ? `${u.rate}%` : `฿${baht(u.rate)}`}</td><td className="px-2 py-1 text-right tnum font-semibold">฿{baht(u.pool)}</td></tr>))}</tbody></table></div>
                  : <p className="text-[12px] text-muted">{L("ยังไม่มียอดที่เข้าเงื่อนไข (หรือไม่มีหน่วยในขอบเขตของคุณ)", "No qualifying sales yet (or none in your scope)", "暂无")}</p>}
              </div> : null}
            </div>); })}
          {p.brand_id ? <div className="card p-4 space-y-3">
            <p className="text-[13.5px] font-semibold">{L("เป้ายอดขายของสาขา", "Branch sales targets", "门店销售目标")}<span className="block text-[12.5px] font-normal text-muted">{p.lines.some((l) => l.target_from) ? L(`ใช้คิดค่าคอมในรายการ ${p.lines.filter((l) => l.target_from).map((l) => l.name).join(", ")}`, `Used by: ${p.lines.filter((l) => l.target_from).map((l) => l.name).join(", ")}`, `用于：${p.lines.filter((l) => l.target_from).map((l) => l.name).join(", ")}`) : L("แสดงให้ดูอย่างเดียว ไม่มีผลกับค่าคอมของแผนนี้ เปลี่ยนได้ในชีต ปุ่มเป้ายอดขายสาขา", "For reference only; it doesn't affect this plan. Change it in the sheet with the Branch targets button.", "仅供参考，不影响本计划；可在表格的“门店销售目标”按钮中更改。")}</span></p>
            <BranchGoals brand={p.brand_id} from={ymd(p.starts_at)} to={ymd(p.ends_at, true)} only={p.branch_ids} />
          </div> : null}
        </section> : null}
        {vs.tab === "versions" ? <section className="space-y-2" data-guide="commission-versions">
          <div className="card divide-y divide-line">{d.versions.map((v) => (
            <div key={v.version} className="px-3 py-2 flex flex-wrap items-center gap-2 text-[12px]">
              <b className="tnum">v{v.version}</b>{v.is_current ? <Badge tone="ok">{L("ปัจจุบัน", "Current", "当前")}</Badge> : null}<span className="text-muted">{v.status}</span>
              <span className="min-w-0 flex-1">{v.created_by_name ?? "—"} · {new Date(v.created_at).toLocaleString()}{v.change_reason ? <span className="text-muted"> · “{v.change_reason}”</span> : null}</span>
              {v.source_sheet_id ? <a href={`/admin/sheets/${v.source_sheet_id}`} className="text-brand text-[11.5px] hover:underline">{L("ชีต", "Sheet", "表格")}{v.source_sheet_version ? ` v${v.source_sheet_version}` : ""}</a> : null}
              {d.perms.manage_this && !v.is_current ? <button onClick={() => void act({ action: "restore", code: p.code, version: v.version, expect: p.version }, L(`ย้อนแผนเป็นรุ่น ${v.version}?`, `Restore version ${v.version}?`, `恢复到 v${v.version}？`))} className="text-[11.5px] inline-flex items-center gap-1 text-muted hover:text-brand"><RotateCcw size={11} />{L("ย้อนเป็นรุ่นนี้", "Restore", "恢复")}</button> : null}
            </div>))}</div>
          {d.batches.map((b) => (
            <p key={b.id} className="text-[11.5px] text-muted flex flex-wrap items-center gap-2">{b.reverted_at ? <Badge tone="neutral">{L("ย้อนแล้ว", "Reverted", "已撤销")}</Badge> : <CheckCircle2 size={12} className="text-ok" />}{L("นำชีตไปใช้", "Sheet applied", "表格应用")} · {b.by_name} · {new Date(b.at).toLocaleString()} · {b.items.length} {L("แผน", "plans", "计划")}{b.reason ? ` · “${b.reason}”` : ""}
              {d.perms.manage_this && !b.reverted_at ? <button onClick={() => void act({ action: "revert_batch", batch_id: b.id }, L("ย้อนการนำชีตไปใช้ทั้งชุด?", "Revert this whole sheet apply?", "撤销整批应用？"))} className="inline-flex items-center gap-1 hover:text-brand"><RotateCcw size={11} />{L("ย้อนทั้งชุด", "Revert batch", "整批撤销")}</button> : null}</p>))}
        </section> : null}
        {ovAsk ? <OverlapConfirmModal items={ovAsk.items} busy={ovBusy} title={L("ยืนยันก่อนเปิดใช้ — มีค่าคอมที่อาจจ่ายซ้ำ", "Confirm — possible double payment", "确认 — 可能重复计佣")} onClose={() => setOvAsk(null)}
          onConfirm={() => { setOvBusy(true); void act({ ...ovAsk.body, ack_overlap: true }, "", true).finally(() => setOvBusy(false)); }} /> : null}
        {r.unassigned ? <p className="text-[12px] text-warn inline-flex items-center gap-1"><AlertTriangle size={12} />{L(`฿${baht(r.unassigned)} ไม่มีผู้รับ — เช่น สาขาไม่มีผู้จัดการ/หัวหน้า`, `฿${baht(r.unassigned)} unassigned — e.g. a branch without manager/supervisor`, `฿${baht(r.unassigned)} 无人领取`)}</p> : null}
      </> : null}
    </div>
  );
}

/** ค่าคอมที่คาดว่าจะได้ของฉัน (สิทธิ์ commission.self) */
export function MyCommission() {
  const { L } = useI18n();
  const [d, setD] = useState<{ plans: { code: string; name: string; amount: number; payouts: Payout[] }[]; total: number; generated_at: string } | null>(null), [err, setErr] = useState("");
  useEffect(() => { void fetch("/api/admin/commission/plans?view=mine", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); }).catch((e) => setErr(e instanceof Error ? e.message : String(e))); }, []);
  if (err) return <p className="text-[12.5px] text-danger">{err}</p>;
  if (!d) return <Skeleton className="h-24" />;
  return (
    <div className="card px-4 py-3 space-y-2" data-guide="commission-mine">
      <p className="text-sm font-semibold flex items-center gap-1.5"><UserRound size={15} />{L("ค่าคอมที่คาดว่าจะได้ของฉัน", "My expected commission", "我的预计佣金")}<span className="ml-auto text-lg tnum text-ok">฿{baht(d.total)}</span></p>
      {d.plans.length ? d.plans.map((p) => <p key={p.code} className="text-[12.5px] flex gap-2"><span className="font-mono text-muted" translate="no">{p.code}</span><span className="truncate">{p.name}</span><span className="ml-auto tnum font-semibold">฿{baht(p.amount)}</span></p>) : <p className="text-[12px] text-muted">{L("ยังไม่มีค่าคอมจากแผนที่ใช้งานอยู่", "No commission from live plans yet", "暂无")}</p>}
    </div>
  );
}
