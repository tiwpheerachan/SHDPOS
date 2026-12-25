"use client";
// =====================================================================
// หน้ารวมค่าคอม (แทนการ์ดรายแบรนด์) — ตารางคอลัมน์มาตรฐาน + แถวขยายดูการเชื่อมโยง: แบรนด์ › แผน › รายการค่าคอม › ใครได้
//   คอลัมน์: แผน · รายการค่าคอม (ได้จากอะไร) · ใครได้ · สาขา · รอบ · ยอดเข้าเงื่อนไข · ค่าคอมถึงวันนี้ · % ถึงเป้า · คาดการณ์สิ้นรอบ · ผู้รับผิดชอบ · ที่มา · สถานะ/คำเตือน
//   มุมมอง ตาราง | เส้นใย (แบรนด์ → แผน → รายการ → ผู้รับ ตามค่าคอมถึงวันนี้) · แผงคำเตือนจ่ายซ้ำ/ซ้อน (lib/commission/overlaps) · แบรนด์ที่ยังไม่มีแผนเป็นแถวกรองได้
// =====================================================================
import { Fragment, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, FileDown, FileSpreadsheet, Network, Search, Table2 } from "lucide-react";
import { Layer, Rectangle, ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { useI18n } from "@/lib/i18n/provider";
import { Badge, Button, EmptyState, Segmented, Select } from "@/components/ui";
import { formatTHB } from "@/lib/money";
import { downloadExcel, type ExcelCol } from "@/lib/export";
import { OverlapList } from "@/components/admin/commission-overlap";
import type { Overlap } from "@/lib/commission/overlaps";

const baht = (n: number) => formatTHB(n, false);
const ymd = (iso: string, endExcl = false) => new Date(Date.parse(iso) + 7 * 3600_000 - (endExcl ? 1 : 0)).toISOString().slice(0, 10);
export type LRecip = { role: string; person: string | null; share: string; value: number; stake: string | null };
export type LLine = { key: string; name: string; scope: string; credit: string; pay: string; metric: string; target: number | null; target_from?: string | null; tier_on: string; tiers: { min: number; rate: number }[]; skus: string[]; sku_count: number; category: string | null; branches: string[]; paid: number | null; sales: number | null; recipients: LRecip[]; paid_by?: { who: string; role: string; amount: number }[] };
export type LPlan = { code: string; name: string; version: number; status: string; period_type: string; starts_at: string; ends_at: string; owner_name: string; source: { sheet_id: string | null; sheet_title: string | null; by: string | null; at: string; version: number }; branches: string[]; sales: number; commission: number; people: number; projected: number | null; unassigned: number; progress: number | null; lines: LLine[]; warnings: string[] };
export type LBrand = { brand_id: string; brand: string; plans: LPlan[]; commission: number; sales: number; people: number; projected: number | null; unassigned: number; progress: number | null; warnings: string[] };

export function CommissionLanding({ rows, warnings, canManage, busy, onOpen, onSetup }: { rows: LBrand[]; warnings: Overlap[]; canManage: boolean; busy: string; onOpen: (brandId: string, brand: string, plan?: string) => void; onSetup: (brandId: string) => void }) {
  const { L } = useI18n();
  const [q, setQ] = useState(""), [show, setShow] = useState<"with" | "all" | "without">("with"), [mode, setMode] = useState<"table" | "web">("table");
  const [open, setOpen] = useState<Set<string>>(() => new Set(rows.filter((r) => r.plans.length).slice(0, 3).map((r) => r.brand_id)));
  const tog = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const wBy = useMemo(() => new Map(warnings.map((w) => [w.id, w])), [warnings]);
  const list = rows.filter((r) => (show === "all" || (show === "with" ? r.plans.length > 0 : r.plans.length === 0)) && (!q.trim() || `${r.brand} ${r.plans.map((p) => `${p.code} ${p.name} ${p.lines.map((l) => l.name).join(" ")}`).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())));
  const roleL = (r: string) => ({ seller: L("คนขาย", "Seller", "销售员"), team: L("ทีม", "Team", "团队"), manager: L("ผู้จัดการ", "Manager", "店长"), supervisor: L("หัวหน้า", "Supervisor", "主管"), person: L("บุคคล", "Person", "人员") } as Record<string, string>)[r] ?? r;
  const scopeTxt = (l: LLine) => (l.scope === "brand" ? L("ทั้งแบรนด์", "Whole brand", "全品牌") : l.scope === "category" ? L(`หมวด ${l.category ?? "?"}`, `Category ${l.category ?? "?"}`, `类别 ${l.category ?? "?"}`) : L(`${l.sku_count} SKU`, `${l.sku_count} SKU`, `${l.sku_count} 个 SKU`));
  const payTxt = (l: LLine) => { const u = (r: number) => (l.pay === "percent" ? `${r}%` : l.pay === "per_unit" ? `฿${r}/${L("ชิ้น", "pc", "件")}` : `฿${baht(r)}`); return l.tiers.length === 1 && l.tiers[0].min === 0 && l.target == null ? u(l.tiers[0].rate) : l.tiers.map((t) => `${l.tier_on === "pct" && (l.target || l.target_from) ? `${t.min}%` : t.min.toLocaleString()}→${u(t.rate)}`).join(" · "); };
  const creditTxt = (c: string) => ({ seller: L("รายคน", "per seller", "个人"), branch: L("รวมสาขา", "per branch", "门店合计"), plan: L("รวมทั้งแผน", "whole plan", "整个计划") } as Record<string, string>)[c] ?? c;
  const lineTxt = (l: LLine) => `${l.name} — ${scopeTxt(l)} · ${creditTxt(l.credit)}${l.target ? ` · ${L("เป้า", "target", "目标")} ${l.metric === "sales" ? `฿${baht(l.target)}` : l.target.toLocaleString()}` : l.target_from ? ` · ${L("เป้ายอดขายของสาขา", "branch sales target", "门店销售目标")}` : ""} · ${payTxt(l)}`;
  const recipTxt = (x: LRecip) => `${x.person ?? roleL(x.role)}${x.person && x.role !== "person" ? ` (${roleL(x.role)})` : ""} ${x.share === "pool_pct" ? `${x.value}%` : x.share === "sales_pct" ? `${x.value}%${L("ยอด", "sales", "额")}` : `฿${baht(x.value)}`}`;
  const statusB = (p: LPlan) => p.status === "draft" ? <Badge tone="neutral">{L("ร่าง", "Draft", "草稿")}</Badge> : p.status === "closed" ? <Badge tone="info">{L("ปิดรอบ", "Closed", "已结束")}</Badge> : Date.parse(p.ends_at) <= Date.now() ? <Badge tone="info">{L("ครบรอบ", "Ended", "周期结束")}</Badge> : <Badge tone="ok">{L("ใช้งาน", "Live", "生效")}</Badge>;
  const warnB = (ids: string[]) => { const ws = ids.map((i) => wBy.get(i)).filter((x): x is Overlap => !!x && x.level !== "info"); return ws.length ? <span title={ws.map((w) => L(w.text.th, w.text.en, w.text.zh)).join("\n")} className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-warn/15 text-warn text-[10.5px]"><AlertTriangle size={11} />{ws.length}</span> : null; };
  const Bar = ({ pct }: { pct: number | null }) => (pct == null ? <span className="text-muted">—</span> : <span className="block min-w-[70px]"><span className="text-[11px] tnum">{pct}%</span><span className="block h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${pct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${Math.min(100, pct)}%` }} /></span></span>);
  const exportX = () => {
    type R = { lvl: string; brand: string; plan: string; line: string; who: string; branches: string; period: string; sales: number | string; commission: number | string; progress: number | string; projected: number | string; owner: string; source: string; status: string };
    const out: R[] = [];
    for (const r of list) { if (!r.plans.length) out.push({ lvl: "แบรนด์", brand: r.brand, plan: L("ยังไม่มีแผน", "No plan", "无计划"), line: "", who: "", branches: "", period: "", sales: "", commission: "", progress: "", projected: "", owner: "", source: "", status: "" });
      for (const p of r.plans) for (const l of p.lines) out.push({ lvl: "รายการ", brand: r.brand, plan: `${p.code} · ${p.name}`, line: lineTxt(l), who: l.recipients.map(recipTxt).join(", "), branches: l.branches.join(", ") || L("ทุกสาขา", "All", "全部"), period: `${ymd(p.starts_at)} – ${ymd(p.ends_at, true)}`, sales: l.sales ?? "", commission: l.paid ?? "", progress: p.progress ?? "", projected: p.projected ?? "", owner: p.owner_name, source: p.source.sheet_title ?? "", status: p.status }); }
    const cols: ExcelCol<R>[] = (["lvl", "brand", "plan", "line", "who", "branches", "period", "sales", "commission", "progress", "projected", "owner", "source", "status"] as const).map((k) => ({ key: k, label: k }));
    downloadExcel(`commission-overview-${new Date().toISOString().slice(0, 10)}.xls`, cols, out, L("ค่าคอมมิชชัน — ภาพรวมการเชื่อมโยง", "Commission — linkage overview", "佣金 — 关联概览"));
  };
  const head = [L("แบรนด์ / แผน / รายการ", "Brand / plan / line", "品牌/计划/条目"), L("รายการค่าคอม (ได้จากอะไร)", "What earns commission", "计佣条目"), L("ใครได้", "Who gets it", "获佣人"), L("สาขา", "Branches", "门店"), L("รอบ", "Period", "周期"), L("ยอดเข้าเงื่อนไข", "Qualifying sales", "符合条件销售"), L("ค่าคอมถึงวันนี้", "Commission to date", "至今佣金"), L("% ถึงเป้า", "% of target", "目标%"), L("คาดการณ์สิ้นรอบ", "Projected", "预计"), L("ผู้รับผิดชอบ", "Responsible", "负责人"), L("ที่มาข้อมูล", "Source", "来源"), L("สถานะ / คำเตือน", "Status / warnings", "状态/警告"), ""];
  const realWarn = warnings.filter((w) => w.level !== "info");
  return (
    <div className="space-y-3" data-guide="commission-brands">
      {warnings.length ? <details open={realWarn.length > 0} className={`card px-4 py-2 ${realWarn.length ? "border-warn/50" : ""}`} data-guide="commission-warnings">
        <summary className="cursor-pointer text-[13px] font-semibold inline-flex items-center gap-1.5"><AlertTriangle size={14} className={realWarn.length ? "text-warn" : "text-muted"} />{L(`คำเตือน: จ่ายซ้ำ / ซ้อน / ไม่มีผู้รับ (${realWarn.length} ข้อควรตรวจ · ${warnings.length - realWarn.length} ข้อมูล)`, `Warnings: double pay / overlaps / unassigned (${realWarn.length} to check · ${warnings.length - realWarn.length} info)`, `警告：重复/重叠/无人领取（${realWarn.length}）`)}</summary>
        <OverlapList items={[...warnings].sort((a, z) => (a.level === z.level ? 0 : a.level === "error" ? -1 : z.level === "error" ? 1 : a.level === "warn" ? -1 : 1))} onPick={(o) => { const r = rows.find((x) => x.plans.some((p) => o.plans.includes(p.code))); if (r) onOpen(r.brand_id, r.brand, o.plans[0]); }} />
      </details> : null}
      <div className="card px-3 py-2.5 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา แบรนด์ / แผน / รายการ", "Search brand / plan / line", "搜索品牌/计划/条目")} className="input w-full !h-9 pl-9" /></div>
        <Select value={show} onChange={(e) => setShow(e.target.value as typeof show)} className="!h-9 w-auto" data-guide="commission-brands-filter"><option value="with">{L(`มีแผน (${rows.filter((r) => r.plans.length).length})`, `With plans (${rows.filter((r) => r.plans.length).length})`, "有计划")}</option><option value="without">{L(`ยังไม่มีแผน (${rows.filter((r) => !r.plans.length).length})`, `No plan yet (${rows.filter((r) => !r.plans.length).length})`, "无计划")}</option><option value="all">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option></Select>
        <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: "table", label: <span className="inline-flex items-center gap-1"><Table2 size={13} />{L("ตาราง", "Table", "表格")}</span> }, { value: "web", label: <span data-guide="commission-linkage-toggle" className="inline-flex items-center gap-1"><Network size={13} />{L("เส้นใยการเชื่อมโยง", "Linkage flow", "关联流向")}</span> }]} />
        <Button size="sm" variant="ghost" onClick={() => setOpen(new Set(list.flatMap((r) => [r.brand_id, ...r.plans.map((p) => `${r.brand_id}|${p.code}`)])))}>{L("ขยายทั้งหมด", "Expand all", "全部展开")}</Button>
        <Button size="sm" variant="ghost" onClick={exportX}><FileDown size={13} />Excel</Button>
      </div>
      {mode === "web" ? <LinkageSankey rows={list.filter((r) => r.plans.length)} roleL={roleL} onPick={(bid, brand, code) => onOpen(bid, brand, code)} /> : (
        <div className="rounded-2xl border border-line overflow-auto max-h-[70vh]" data-guide="commission-landing-table">
          <table className="cl-pin-last w-full text-[12.5px] border-collapse min-w-[2100px]">
            <thead className="sticky top-0 z-10 bg-[#132436] text-white text-[11.5px]"><tr>{head.map((h, i) => <th key={i} style={{ minWidth: [260, 300, 260, 120, 170, 120, 120, 110, 120, 120, 180, 150, 150][i] }} className={`px-2.5 py-2 font-medium text-left whitespace-nowrap ${i >= 5 && i <= 8 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>
              {list.map((r) => { const ob = open.has(r.brand_id); return (
                <Fragment key={r.brand_id}>
                  <tr className="border-b border-line bg-surface hover:bg-surface2/60">
                    <td className="px-2.5 py-2 font-semibold whitespace-nowrap"><button type="button" disabled={!r.plans.length} onClick={() => tog(r.brand_id)} className="inline-flex items-center gap-1 disabled:opacity-40">{ob ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<span translate="no">{r.brand}</span></button>{r.plans.length ? <span className="ml-1.5 text-[11px] text-muted">{L(`${r.plans.length} แผน`, `${r.plans.length} plan(s)`, `${r.plans.length} 个计划`)}</span> : null}</td>
                    <td className="px-2.5 py-2 text-[11.5px] max-w-[320px]">{r.plans.length ? <span className="line-clamp-2">{r.plans.flatMap((p) => p.lines.map((l) => `${l.name} ${payTxt(l)}`)).join(" · ")}</span> : <span className="text-muted">{L("ยังไม่มีแผน", "No plan yet", "暂无计划")}</span>}</td>
                    <td className="px-2.5 py-2"><span className="flex flex-wrap gap-1">{[...new Set(r.plans.flatMap((p) => p.lines.flatMap((l) => l.recipients.map((x) => x.person ?? roleL(x.role)))))].slice(0, 5).map((x) => <span key={x} className="h-5 px-1.5 rounded-full bg-surface2 text-[10.5px] inline-flex items-center whitespace-nowrap" translate="no">{x}</span>)}</span></td>
                    <td className="px-2.5 py-2 text-[11.5px] text-muted">{r.plans.length ? [...new Set(r.plans.flatMap((p) => p.branches))].slice(0, 3).join(", ") || L("ทุกสาขา", "All", "全部") : ""}</td>
                    <td className="px-2.5 py-2 text-[11.5px] whitespace-nowrap">{r.plans.length ? `${ymd(r.plans.map((p) => p.starts_at).sort()[0])} – ${ymd(r.plans.map((p) => p.ends_at).sort().slice(-1)[0], true)}` : ""}</td>
                    <td className="px-2.5 py-2 text-right tnum">{r.plans.length ? `฿${baht(r.sales)}` : ""}</td>
                    <td className="px-2.5 py-2 text-right tnum"><b className={r.commission ? "text-ok" : "text-muted"}>{r.plans.length ? `฿${baht(r.commission)}` : ""}</b></td>
                    <td className="px-2.5 py-2"><Bar pct={r.progress} /></td>
                    <td className="px-2.5 py-2 text-right tnum">{r.projected != null ? `฿${baht(r.projected)}` : r.plans.length ? "—" : ""}</td>
                    <td className="px-2.5 py-2 text-[11.5px]">{[...new Set(r.plans.map((p) => p.owner_name))].join(", ")}</td>
                    <td className="px-2.5 py-2" />
                    <td className="px-2.5 py-2">{warnB(r.warnings)}{r.unassigned ? <span className="ml-1 text-[10.5px] text-warn">{L(`ไม่มีผู้รับ ฿${baht(r.unassigned)}`, `฿${baht(r.unassigned)} unassigned`, "无人领取")}</span> : null}</td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-right">{r.plans.length ? <button data-guide="commission-drill" onClick={() => onOpen(r.brand_id, r.brand)} className="h-7 px-2 rounded-md border border-line text-[11.5px] hover:bg-surface2">{L("เจาะดู", "Drill", "明细")}</button> : null}{canManage ? <button disabled={!!busy} onClick={() => onSetup(r.brand_id)} className="ml-1 h-7 px-2 rounded-md border border-line text-[11.5px] hover:bg-surface2 inline-flex items-center gap-1"><FileSpreadsheet size={12} />{L("ตั้งค่าคอม", "Set up", "设置")}</button> : null}</td>
                  </tr>
                  {ob ? r.plans.map((p) => { const kp = `${r.brand_id}|${p.code}`, op = open.has(kp); return (
                    <Fragment key={kp}>
                      <tr className="border-b border-line bg-surface2/40">
                        <td className="pl-7 pr-2.5 py-1.5 whitespace-nowrap"><button type="button" onClick={() => tog(kp)} className="inline-flex items-center gap-1">{op ? <ChevronDown size={13} /> : <ChevronRight size={13} />}<b className="font-mono text-[11.5px]" translate="no">{p.code}</b></button> <span className="text-[11.5px]">{p.name}</span> <span className="text-[10.5px] text-muted">v{p.version}</span></td>
                        <td className="px-2.5 py-1.5 text-[11.5px]">{L(`${p.lines.length} รายการ`, `${p.lines.length} line(s)`, `${p.lines.length} 条`)}</td>
                        <td className="px-2.5 py-1.5"><span className="flex flex-wrap gap-1">{p.lines.flatMap((l) => l.paid_by ?? []).slice(0, 4).map((x, i) => <span key={i} className="h-5 px-1.5 rounded-full bg-brand/10 text-brand dark:text-[rgb(var(--c-ink))] text-[10.5px] inline-flex items-center whitespace-nowrap" translate="no">{x.who} ฿{baht(x.amount)}</span>)}</span></td>
                        <td className="px-2.5 py-1.5 text-[11.5px] text-muted">{p.branches.join(", ") || L("ทุกสาขา", "All", "全部")}</td>
                        <td className="px-2.5 py-1.5 text-[11.5px] whitespace-nowrap">{ymd(p.starts_at)} – {ymd(p.ends_at, true)}</td>
                        <td className="px-2.5 py-1.5 text-right tnum">฿{baht(p.sales)}</td>
                        <td className="px-2.5 py-1.5 text-right tnum text-ok">฿{baht(p.commission)}</td>
                        <td className="px-2.5 py-1.5"><Bar pct={p.progress} /></td>
                        <td className="px-2.5 py-1.5 text-right tnum">{p.projected != null ? `฿${baht(p.projected)}` : "—"}</td>
                        <td className="px-2.5 py-1.5 text-[11.5px]">{p.owner_name}</td>
                        <td className="px-2.5 py-1.5 text-[11px] text-muted">{p.source.sheet_id ? <a href={`/admin/sheets/${p.source.sheet_id}`} className="text-brand hover:underline">{p.source.sheet_title ?? L("ชีต", "Sheet", "表格")}</a> : L("ในระบบ", "system", "系统")} · {p.source.by ?? "—"}</td>
                        <td className="px-2.5 py-1.5"><span className="inline-flex items-center gap-1">{statusB(p)}{warnB(p.warnings)}</span></td>
                        <td className="px-2.5 py-1.5 text-right"><button onClick={() => onOpen(r.brand_id, r.brand, p.code)} className="h-7 px-2 rounded-md border border-line text-[11.5px] hover:bg-surface2">{L("เจาะดู", "Drill", "明细")}</button></td>
                      </tr>
                      {op ? p.lines.map((l) => (
                        <tr key={`${kp}|${l.key}`} className="border-b border-line">
                          <td className="pl-14 pr-2.5 py-1.5 text-[11.5px]">↳ {l.name}</td>
                          <td className="px-2.5 py-1.5 text-[11.5px]"><span className="block">{scopeTxt(l)} · {creditTxt(l.credit)}{l.target ? ` · ${L("เป้า", "target", "目标")} ${l.metric === "sales" ? `฿${baht(l.target)}` : l.target}` : l.target_from ? ` · ${L("เป้ายอดขายของสาขา", "branch sales target", "门店销售目标")}` : ""}</span><span className="block text-muted">{payTxt(l)}</span>{l.skus.length ? <span className="block text-[10.5px] text-muted truncate max-w-[300px]" title={l.skus.join("\n")} translate="no">{l.skus.slice(0, 2).join(" · ")}{l.sku_count > 2 ? ` +${l.sku_count - 2}` : ""}</span> : null}</td>
                          <td className="px-2.5 py-1.5"><span className="flex flex-wrap gap-1">{l.recipients.map((x, i) => <span key={i} className="h-5 px-1.5 rounded-full bg-surface2 text-[10.5px] inline-flex items-center whitespace-nowrap" title={x.stake ?? undefined} translate="no">{recipTxt(x)}</span>)}</span></td>
                          <td className="px-2.5 py-1.5 text-[11px] text-muted">{l.branches.join(", ") || L("ทุกสาขา", "All", "全部")}</td>
                          <td />
                          <td className="px-2.5 py-1.5 text-right tnum text-[11.5px]">{l.sales != null ? `฿${baht(l.sales)}` : "—"}</td>
                          <td className="px-2.5 py-1.5 text-right tnum text-[11.5px]">{l.paid != null ? `฿${baht(l.paid)}` : "—"}</td>
                          <td colSpan={4} className="px-2.5 py-1.5 text-[11px] text-muted">{(l.paid_by ?? []).slice(0, 4).map((x) => `${x.who} (${roleL(x.role)}) ฿${baht(x.amount)}`).join(" · ")}</td>
                          <td className="px-2.5 py-1.5">{warnB(warnings.filter((w) => w.lines.includes(`${p.code}|${l.key}`)).map((w) => w.id))}</td>
                          <td />
                        </tr>)) : null}
                    </Fragment>); }) : null}
                </Fragment>); })}
              {!list.length ? <tr><td colSpan={13}><EmptyState title={L("ไม่มีแบรนด์ตามตัวกรอง", "No brands for this filter", "无匹配品牌")} /></td></tr> : null}
            </tbody>
          </table>
        </div>)}
    </div>
  );
}

/** เส้นใยการเชื่อมโยง: แบรนด์ → แผน → รายการ → ผู้รับ (ความหนา = ค่าคอมถึงวันนี้ · ยังไม่มียอด = เส้นบาง) · กดแบรนด์/แผน = เจาะดู */
function LinkageSankey({ rows, roleL, onPick }: { rows: LBrand[]; roleL: (r: string) => string; onPick: (bid: string, brand: string, code?: string) => void }) {
  const { L } = useI18n();
  const data = useMemo(() => {
    const nodes: { name: string; layer: "brand" | "plan" | "line" | "who"; bid: string; brand: string; code?: string }[] = [];
    const links: { source: number; target: number; value: number }[] = [];
    const real: number[] = []; // เงินจริงของแต่ละโหนด (เส้นที่ยังไม่มียอดวาดบาง ๆ แต่ไม่นับเป็นเงิน)
    const addReal = (i: number, v: number) => { real[i] = (real[i] ?? 0) + v; };
    const idx = new Map<string, number>();
    const node = (k: string, n: (typeof nodes)[number]) => { if (!idx.has(k)) { idx.set(k, nodes.length); nodes.push(n); } return idx.get(k)!; };
    for (const r of rows) {
      const b = node(`b|${r.brand_id}`, { name: r.brand, layer: "brand", bid: r.brand_id, brand: r.brand });
      for (const p of r.plans) {
        const pn = node(`p|${p.code}`, { name: `${p.code}`, layer: "plan", bid: r.brand_id, brand: r.brand, code: p.code });
        let pv = 0;
        for (const l of p.lines) {
          const ln = node(`l|${p.code}|${l.key}`, { name: l.name, layer: "line", bid: r.brand_id, brand: r.brand, code: p.code });
          const by = l.paid_by?.length ? l.paid_by : l.recipients.map((x) => ({ who: x.person ?? roleL(x.role), role: x.role, amount: 0 }));
          let lv = 0;
          for (const x of by) { const v = Math.max(x.amount, 0.5); const wn = node(`w|${x.who}|${x.role}`, { name: `${x.who}${x.role !== "person" && x.who !== roleL(x.role) ? ` · ${roleL(x.role)}` : ""}`, layer: "who", bid: r.brand_id, brand: r.brand }); links.push({ source: ln, target: wn, value: v }); lv += v; addReal(wn, x.amount); addReal(ln, x.amount); addReal(pn, x.amount); addReal(b, x.amount); }
          links.push({ source: pn, target: ln, value: Math.max(lv, 0.5) }); pv += Math.max(lv, 0.5);
        }
        links.push({ source: b, target: pn, value: Math.max(pv, 0.5) });
      }
    }
    return { nodes, links, real };
  }, [rows, roleL]);
  if (!data.links.length) return <EmptyState icon={<Network size={22} />} title={L("ยังไม่มีแผนให้แสดง", "No plans to show", "暂无计划")} />;
  const colors: Record<string, string> = { brand: "rgb(var(--chart-1))", plan: "rgb(var(--chart-2))", line: "rgb(var(--chart-3))", who: "rgb(var(--chart-4))" };
  const h = Math.max(360, Math.min(900, data.nodes.length * 24));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Node = (pp: any) => {
    const n = data.nodes[pp.index]; const right = pp.x > 700; const click = n.layer === "brand" || n.layer === "plan" || n.layer === "line" ? () => onPick(n.bid, n.brand, n.code) : undefined;
    return (<Layer key={`n${pp.index}`}><Rectangle x={pp.x} y={pp.y} width={pp.width} height={pp.height} fill={colors[n.layer]} fillOpacity={0.9} radius={2} onClick={click} style={click ? { cursor: "pointer" } : undefined} />
      <text x={right ? pp.x - 6 : pp.x + pp.width + 6} y={pp.y + pp.height / 2} textAnchor={right ? "end" : "start"} dominantBaseline="middle" fontSize={11} fill="rgb(var(--c-ink))" onClick={click} style={click ? { cursor: "pointer" } : undefined}>{n.name.length > 30 ? `${n.name.slice(0, 29)}…` : n.name}{` · ฿${baht(data.real[pp.index] ?? 0)}`}</text></Layer>);
  };
  return (
    <div className="card p-3" data-guide="commission-linkage">
      <p className="text-[11.5px] text-muted mb-2 flex flex-wrap gap-3">{(["brand", "plan", "line", "who"] as const).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors[k] }} />{({ brand: L("แบรนด์", "Brand", "品牌"), plan: L("แผน", "Plan", "计划"), line: L("รายการค่าคอม", "Commission line", "条目"), who: L("ผู้รับ", "Recipient", "获佣人") })[k]}</span>)}<span>{L("ความหนา = ค่าคอมถึงวันนี้ · เส้นบาง = ยังไม่มียอด · กดแบรนด์/แผน/รายการ = เจาะดู", "Width = commission to date · thin = no sales yet · click brand/plan/line to drill", "宽度=至今佣金 · 点击下钻")}</span></p>
      <div style={{ height: h }} className="w-full"><ResponsiveContainer width="100%" height="100%">
        <Sankey data={data} node={<Node />} nodePadding={12} nodeWidth={10} margin={{ top: 8, right: 200, bottom: 8, left: 8 }} link={{ stroke: "rgb(var(--chart-1))", strokeOpacity: 0.22 }} iterations={48}><Tooltip formatter={(v: number) => `฿${baht(Number(v))}`} /></Sankey>
      </ResponsiveContainer></div>
    </div>
  );
}
