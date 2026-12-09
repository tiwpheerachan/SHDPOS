"use client";
// =====================================================================
// ค่าคอมมิชชัน — หน้าแรกแบบง่าย: เริ่มจาก "แบรนด์" → เจาะ สาขา › คน › สินค้า › บรรทัดบิล (ลำดับไหนก็ได้) · มองจาก คน | สินค้า | สาขา
//   ทุกระดับ: ตัวกรอง (แผน · สาขา · บทบาท · ช่วงวันที่) · ตาราง ↔ กราฟ ↔ เส้นใย (Sankey แบรนด์ → สาขา → คน → สินค้า กดโหนด = กรอง)
//             Excel · เปิดใน Excel ของแอป · มุมมอง/แชร์ · ผลรวมลูก = พ่อ (ค่าคอมแบ่งลงบรรทัดบิลแบบสตางค์ลงตัว)
//   "ตั้งค่าคอม" = เลือกแบรนด์ → เปิดชีตแม่แบบที่เติมแผนของแบรนด์นั้นไว้ (ยังไม่มีแผน = แผนตั้งต้น) · วิธีทำ 3 ขั้นบนหน้า
//   ข้อมูล/สิทธิ์ตัดที่ /api/admin/commission/explore (แบรนด์ ACL · สาขาที่เห็น · ของตัวเอง) · แผนทั้งหมด = แท็บรอง (CommissionPlans)
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BarChart3, ChevronRight, Clock, Coins, FileDown, FileSpreadsheet, HelpCircle, Network, Package, Receipt, Store, Table2, Target, TrendingUp, UserRound, Users, X } from "lucide-react";
import { Layer, Rectangle, ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { useI18n } from "@/lib/i18n/provider";
import { Badge, Button, Drawer, EmptyState, KpiTile, Segmented, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { formatInt, formatTHB } from "@/lib/money";
import { downloadExcel, type ExcelCol } from "@/lib/export";
import { PageViews } from "@/components/admin/page-views";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { RankedBars } from "@/components/charts-rich";
import { OrderTraceButton } from "@/components/order-trace";
import { createFromTemplate } from "@/lib/sheets/template-client";
import { XTable, type XCol } from "@/components/admin/xtable";
import { CommissionPlans } from "@/components/admin/commission-plans";

const baht = (n: number) => formatTHB(n, false);
const ymd = (iso: string, endExcl = false) => new Date(Date.parse(iso) + 7 * 3600_000 - (endExcl ? 1 : 0)).toISOString().slice(0, 10);
type Perms = { view: boolean; self: boolean; manage: boolean; own: boolean; restricted: boolean };
type BrandCard = { brand_id: string; brand: string; plans: { code: string; name: string; status: string; starts_at: string; ends_at: string }[]; commission: number; sales: number; people: number; unassigned: number; progress: number | null; reached: number | null; units: number | null };
type PersonRow = { person: string; name: string; lark: boolean; roles: string[]; branches: string[]; sales: number; units: number; bills: number; commission: number; products: number };
type GroupRow = { key: string; sku?: string; name: string; category: string | null; sales: number; units: number; bills: number; commission: number; people: number; branches: number; branch?: string | null };
type Flow = { branch: string; branch_name: string | null; person: string; person_name: string | null; product: string; product_name: string | null; value: number };
type BrandData = { empty?: boolean; brand: { id: string; name: string } | null; perms: Perms; me: string; plans: { code: string; name: string; status: string; starts_at: string; ends_at: string; window: { from: string; to: string }; lines: { key: string; name: string; scope: string; credit: string; pay: string; metric: string; target: number | null; tiers: { min: number; rate: number }[] }[] }[];
  kpi: { commission: number; sales: number; units: number; lines: number; people: number; unassigned: number | null }; people: PersonRow[]; products: GroupRow[]; branches: GroupRow[]; roles: string[]; sankey: Flow[]; generated_at: string };
type LineRow = { id: string; at: string; bill_no: string | null; pos: boolean; legacy: boolean; branch: string | null; branch_name: string; seller: string; seller_name: string; product: string; sku: string; name: string; qty: number; net: number; plan: string; line: string; tier: number; rate: number | null; commission: number; recipients: { person: string; name: string; role: string; amount: number }[] };
type Pivot = "people" | "products" | "branches";
type Mode = "table" | "chart" | "web";
export type ExploreView = { brand: string; plan: string; branch: string; person: string; product: string; role: string; from: string; to: string; pivot: Pivot; mode: Mode; lines: boolean; labels: Record<string, string> };
const DEF: ExploreView = { brand: "", plan: "", branch: "", person: "", product: "", role: "", from: "", to: "", pivot: "people", mode: "table", lines: false, labels: {} };

export function CommissionHome({ initialPlan }: { initialPlan?: string | null }) {
  const { L } = useI18n();
  const toast = useToast();
  const [tab, setTab] = useState<"brands" | "plans">(initialPlan ? "plans" : "brands");
  const [d, setD] = useState<{ brands: BrandCard[]; without: { id: string; name: string }[]; perms: Perms; generated_at: string } | null>(null), [err, setErr] = useState("");
  const [vs, setVs0] = useState<ExploreView>(() => ({ ...DEF, brand: typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("brand") ?? "" : "" }));
  const [picker, setPicker] = useState(false), [busy, setBusy] = useState(""), [help, setHelp] = useState(false);
  const setVs = (v: ExploreView) => { setVs0(v); const u = new URLSearchParams(window.location.search); if (v.brand) u.set("brand", v.brand); else u.delete("brand"); u.delete("plan"); window.history.replaceState(null, "", `${window.location.pathname}${u.toString() ? `?${u}` : ""}`); };
  useEffect(() => {
    void fetch("/api/admin/commission/explore?view=brands", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); })
      .catch((e) => { setErr(e instanceof Error ? e.message : String(e)); setD({ brands: [], without: [], perms: { view: false, self: false, manage: false, own: true, restricted: true }, generated_at: new Date().toISOString() }); });
  }, []);
  async function setup(brandId?: string) {
    setBusy(brandId ?? "new");
    try { await createFromTemplate("commission", brandId ? { mode: "current", brand_id: brandId } : { mode: "blank" }, { source: "/admin/commission" }); }
    catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); setBusy(""); }
  }
  const brandName = (id: string) => d?.brands.find((b) => b.brand_id === id)?.brand ?? d?.without.find((b) => b.id === id)?.name ?? vs.labels[id] ?? "";
  const tot = useMemo(() => ({ c: (d?.brands ?? []).reduce((a, b) => a + b.commission, 0), s: (d?.brands ?? []).reduce((a, b) => a + b.sales, 0), p: (d?.brands ?? []).reduce((a, b) => a + b.people, 0) }), [d]);

  return (
    <div className="space-y-4" data-guide="commission-home">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 mr-auto">
          <h1 className="text-lg font-semibold flex items-center gap-1.5"><Coins size={18} className="text-brand" />{L("ค่าคอมมิชชัน", "Commission", "佣金")}</h1>
          <p className="text-[11px] text-muted flex items-center gap-1"><Clock size={11} />{L("ข้อมูล ณ", "Data as of", "数据时间")} {d ? new Date(d.generated_at).toLocaleString() : "…"} · {L("ยอด POS + Lark · คิดใหม่ทุกครั้งที่เปิด", "POS + Lark sales · recalculated on open", "POS + Lark 销售 · 每次打开重新计算")}{d?.perms.restricted ? ` · ${L("เห็นเฉพาะขอบเขตของคุณ", "your scope only", "仅您的范围")}` : ""}</p>
        </div>
        <Segmented size="sm" value={tab} onChange={setTab} options={[{ value: "brands", label: <span data-guide="commission-tab-brands" className="inline-flex items-center gap-1"><Store size={13} />{L("รายแบรนด์", "By brand", "按品牌")}</span> }, { value: "plans", label: <span data-guide="commission-tab-plans" className="inline-flex items-center gap-1"><Target size={13} />{L("แผนทั้งหมด", "All plans", "全部计划")}</span> }]} />
        <Button variant="ghost" data-guide="commission-howto-btn" onClick={() => setHelp((x) => !x)}><HelpCircle size={14} />{L("ตั้งค่าคอมทำยังไง", "How to set up", "如何设置")}</Button>
        {d?.perms.manage ? <Button variant="primary" data-guide="commission-setup" onClick={() => (vs.brand ? void setup(vs.brand) : setPicker(true))} loading={busy === vs.brand && !!vs.brand}><FileSpreadsheet size={14} />{vs.brand ? L(`ตั้งค่าคอม ${brandName(vs.brand)}`, `Set up ${brandName(vs.brand)}`, `设置 ${brandName(vs.brand)}`) : L("ตั้งค่าคอม", "Set up commission", "设置佣金")}</Button> : null}
      </div>
      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      {help || (d && !d.brands.length && tab === "brands") ? <HowTo canManage={!!d?.perms.manage} onStart={() => (vs.brand ? void setup(vs.brand) : setPicker(true))} /> : null}

      {tab === "plans" ? <CommissionPlans initialPlan={initialPlan} /> : !d ? <Skeleton className="h-48" /> : vs.brand ? (
        <BrandExplorer vs={vs} setVs={setVs} brandName={brandName(vs.brand)} canManage={d.perms.manage} onSetup={() => void setup(vs.brand)} busy={busy === vs.brand} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiTile label={L("ค่าคอมถึงวันนี้ (ทุกแบรนด์)", "Commission to date (all brands)", "至今佣金（全部品牌）")} value={`฿${baht(tot.c)}`} accent="mint" icon={<Coins size={14} />} />
            <KpiTile label={L("ยอดที่เข้าเงื่อนไข", "Qualifying sales", "符合条件销售额")} value={`฿${baht(tot.s)}`} accent="peach" icon={<TrendingUp size={14} />} />
            <KpiTile label={L("แบรนด์ที่มีแผน", "Brands with plans", "有计划的品牌")} value={formatInt(d.brands.length)} accent="lavender" icon={<Store size={14} />} sub={d.without.length ? L(`ยังไม่มีแผน ${d.without.length} แบรนด์`, `${d.without.length} without a plan`, `${d.without.length} 个无计划`) : undefined} />
            <KpiTile label={L("คนที่ได้ค่าคอม", "People earning", "获佣人数")} value={formatInt(tot.p)} accent="coral" icon={<Users size={14} />} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-guide="commission-brands">
            {d.brands.map((b) => (
              <div key={b.brand_id} className="card p-4 space-y-3 hover:border-brand/40 transition cursor-pointer" role="button" tabIndex={0} onClick={() => setVs({ ...DEF, brand: b.brand_id, labels: { [b.brand_id]: b.brand } })} onKeyDown={(e) => { if (e.key === "Enter") setVs({ ...DEF, brand: b.brand_id, labels: { [b.brand_id]: b.brand } }); }}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 mr-auto"><p className="font-semibold text-[15px] truncate" translate="no">{b.brand}</p><p className="text-[11px] text-muted truncate">{b.plans.map((p) => p.name).join(" · ")}</p></div>
                  <span className="text-right"><span className="block text-[10.5px] text-muted">{L("ค่าคอมถึงวันนี้", "To date", "至今")}</span><b className="text-lg text-ok tnum">฿{baht(b.commission)}</b></span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11.5px]">
                  <span><span className="block text-muted">{L("ยอดเข้าเงื่อนไข", "Qualifying", "符合条件")}</span><b className="tnum">฿{baht(b.sales)}</b></span>
                  <span><span className="block text-muted">{L("คนได้ค่าคอม", "People", "人数")}</span><b className="tnum">{formatInt(b.people)}</b></span>
                  <span><span className="block text-muted">{L("แผน", "Plans", "计划")}</span><b className="tnum">{b.plans.length}</b></span>
                </div>
                {b.progress != null ? <div><p className="text-[11px] text-muted flex justify-between"><span>{L("ความคืบหน้าเป้า (เฉลี่ย)", "Avg. target progress", "平均目标进度")}</span><span className="tnum">{b.progress}% · {L(`ถึงขั้น ${b.reached}/${b.units}`, `${b.reached}/${b.units} reached`, `达档 ${b.reached}/${b.units}`)}</span></p><Bar pct={b.progress} /></div> : null}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="soft"><ChevronRight size={13} />{L("ดูว่าใครได้เท่าไร", "See who earns", "查看谁获佣")}</Button>
                  {d.perms.manage ? <Button size="sm" variant="ghost" loading={busy === b.brand_id} onClick={(e) => { e.stopPropagation(); void setup(b.brand_id); }}><FileSpreadsheet size={13} />{L("ตั้งค่าคอมแบรนด์นี้", "Set up this brand", "设置此品牌")}</Button> : null}
                </div>
              </div>
            ))}
            {!d.brands.length ? <div className="sm:col-span-2 xl:col-span-3"><EmptyState icon={<Coins size={24} />} title={L("ยังไม่มีค่าคอมให้ดู", "No commission to show yet", "暂无佣金")} body={d.perms.manage ? L("กด “ตั้งค่าคอม” เลือกแบรนด์ แล้วกรอกแผนในชีต", "Press “Set up commission”, pick a brand and fill the plan in the sheet", "点击“设置佣金”") : L("ยังไม่มีแผนค่าคอมที่ใช้งานในแบรนด์ที่คุณเห็น", "No live plans in your brands", "您的品牌暂无生效计划")} /></div> : null}
          </div>
          {d.perms.manage && d.without.length ? <details className="card px-4 py-3 text-[12.5px]" data-guide="commission-brands-without">
            <summary className="cursor-pointer font-medium">{L(`แบรนด์ที่ยังไม่มีแผนค่าคอม (${d.without.length})`, `Brands without a plan (${d.without.length})`, `无计划品牌（${d.without.length}）`)}</summary>
            <div className="mt-2 flex flex-wrap gap-1.5">{d.without.map((b) => <button key={b.id} onClick={() => void setup(b.id)} disabled={!!busy} className="h-8 px-3 rounded-lg border border-line hover:border-brand/50 hover:text-brand inline-flex items-center gap-1.5"><FileSpreadsheet size={12} />{b.name}</button>)}</div>
          </details> : null}
        </>
      )}
      <Drawer open={picker} onClose={() => setPicker(false)} title={L("ตั้งค่าคอม — เลือกแบรนด์", "Set up commission — pick a brand", "设置佣金 — 选择品牌")} subtitle={L("ระบบเปิดชีตแม่แบบที่เติมแผนของแบรนด์นั้นไว้ให้ (ยังไม่มีแผน = แผนตั้งต้น)", "Opens the template sheet prefilled with that brand's plans (none = a starter plan)", "打开预填该品牌计划的模板表格")}>
        <div className="p-5 space-y-2">
          {[...(d?.brands ?? []).map((b) => ({ id: b.brand_id, name: b.brand, has: b.plans.length })), ...(d?.without ?? []).map((b) => ({ id: b.id, name: b.name, has: 0 }))].map((b) => (
            <button key={b.id} onClick={() => void setup(b.id)} disabled={!!busy} className="w-full h-11 px-3 rounded-xl border border-line hover:border-brand/50 flex items-center gap-2 text-left">
              <Store size={14} className="text-muted" /><span className="font-medium mr-auto" translate="no">{b.name}</span>
              {b.has ? <Badge tone="ok">{L(`มี ${b.has} แผน · แก้ต่อ`, `${b.has} plan(s) · edit`, `${b.has} 个计划`)}</Badge> : <Badge tone="neutral">{L("เริ่มแผนใหม่", "Start new", "新建")}</Badge>}
              {busy === b.id ? <span className="text-[11px] text-muted">…</span> : <ChevronRight size={14} />}
            </button>))}
          <button onClick={() => void setup()} disabled={!!busy} className="text-[12px] text-muted hover:text-brand">{L("หรือเริ่มชีตเปล่า (หลายแบรนด์ในไฟล์เดียว)", "Or start a blank sheet (several brands)", "或新建空白表格")}</button>
        </div>
      </Drawer>
    </div>
  );
}

/** วิธีตั้งค่าคอม 3 ขั้น */
function HowTo({ canManage, onStart }: { canManage: boolean; onStart: () => void }) {
  const { L } = useI18n();
  const steps = [
    [L("กด “ตั้งค่าคอม”", "Press “Set up commission”", "点击“设置佣金”"), L("เลือกแบรนด์ — ระบบเปิดชีตที่เติมแผนเดิมของแบรนด์ไว้ให้ (ยังไม่มี = แผนตั้งต้น)", "Pick a brand — a sheet opens prefilled with its plans (or a starter plan)", "选择品牌 — 打开预填的表格")],
    [L("กรอกในชีต 3 แท็บ", "Fill the 3 tabs", "填写 3 个分页"), L("แผน (ชื่อ · ช่วงวันที่ · ผู้รับผิดชอบ) · เป้าและขั้น (ขายอะไร ถึงเท่าไร ได้กี่ %) · ส่วนแบ่ง (คนขาย/ผู้จัดการ/หัวหน้า ได้คนละเท่าไร)", "Plan (name · dates · owner) · Targets & tiers · Splits (seller/manager/supervisor)", "计划 · 目标与档位 · 分配")],
    [L("พรีวิว แล้วนำไปใช้", "Preview, then apply", "预览后应用"), L("กด “พรีวิว” ดูค่าคอมจำลองจากยอดจริงเดือนก่อน → “นำไปใช้” (เก็บรุ่นเดิม ย้อนได้)", "Press “Preview” to simulate on last month's real sales → “Apply” (versions kept, revertible)", "预览模拟 → 应用（可撤销）")],
  ];
  return (
    <div className="card px-4 py-3" data-guide="commission-howto">
      <p className="text-sm font-semibold mb-2 flex items-center gap-1.5"><HelpCircle size={15} className="text-brand" />{L("ตั้งค่าคอมทำยังไง", "How to set up commission", "如何设置佣金")}</p>
      <ol className="grid gap-2 sm:grid-cols-3">{steps.map(([t, b], i) => (
        <li key={i} className="rounded-xl bg-surface2/70 px-3 py-2.5 flex gap-2.5"><span className="h-6 w-6 shrink-0 rounded-full bg-brand text-white grid place-items-center text-[12px] font-semibold">{i + 1}</span><span><b className="block text-[13px]">{t}</b><span className="text-[11.5px] text-muted">{b}</span></span></li>))}</ol>
      {canManage ? <Button className="mt-3" variant="primary" size="sm" onClick={onStart}><FileSpreadsheet size={13} />{L("เริ่มขั้นที่ 1 — ตั้งค่าคอม", "Start step 1 — set up", "开始第 1 步")}</Button> : <p className="mt-2 text-[11.5px] text-muted">{L("ต้องมีสิทธิ์ “ตั้งค่าคอมมิชชัน” (ทั้งระบบหรือรายแบรนด์) — ขอได้ที่ผู้ดูแลสิทธิ์", "Needs the “Manage commission” permission (global or per brand)", "需要“管理佣金”权限")}</p>}
    </div>
  );
}

function Bar({ pct }: { pct: number | null }) {
  const w = pct == null || !Number.isFinite(pct) ? 0 : Math.min(100, pct);
  return <span className="block h-1.5 rounded-full bg-surface2 overflow-hidden mt-0.5"><span className={`block h-full rounded-full ${pct != null && pct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${w}%` }} /></span>;
}

/** แบรนด์ → เจาะ (เส้นทาง + ตัวกรอง + มองจาก + ตาราง/กราฟ/เส้นใย + บรรทัดบิล) */
function BrandExplorer({ vs, setVs, brandName, canManage, onSetup, busy }: { vs: ExploreView; setVs: (v: ExploreView) => void; brandName: string; canManage: boolean; onSetup: () => void; busy: boolean }) {
  const { L } = useI18n();
  const [d, setD] = useState<BrandData | null>(null), [err, setErr] = useState(""), [loading, setLoading] = useState(false);
  const roleL = (r: string) => ({ seller: L("คนขาย", "Seller", "销售员"), team: L("ทีม", "Team", "团队"), manager: L("ผู้จัดการ", "Manager", "店长"), supervisor: L("หัวหน้า", "Supervisor", "主管"), person: L("บุคคล", "Person", "人员") } as Record<string, string>)[r] ?? r;
  const qs = useCallback((extra: Record<string, string> = {}) => {
    const q = new URLSearchParams({ brand: vs.brand, ...extra });
    for (const k of ["plan", "branch", "person", "product", "role"] as const) if (vs[k]) q.set(k, vs[k]);
    if (vs.from) q.set("from", `${vs.from}T00:00:00+07:00`);
    if (vs.to) { const t = new Date(`${vs.to}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); q.set("to", `${t.toISOString().slice(0, 10)}T00:00:00+07:00`); }
    return q;
  }, [vs]);
  useEffect(() => {
    let off = false; setLoading(true); setErr("");
    void fetch(`/api/admin/commission/explore?${qs({ view: "brand" })}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (!off) setD(j); })
      .catch((e) => { if (!off) setErr(e instanceof Error ? e.message : String(e)); }).finally(() => { if (!off) setLoading(false); });
    return () => { off = true; };
  }, [qs]);
  const lab = (k: string, fallback = "") => vs.labels[k] ?? fallback;
  const drill = (patch: Partial<ExploreView>, labels: Record<string, string> = {}) => setVs({ ...vs, ...patch, labels: { ...vs.labels, ...labels } });
  const crumbs: { k: keyof ExploreView; icon: React.ReactNode; text: string }[] = [
    ...(vs.plan ? [{ k: "plan" as const, icon: <Target size={12} />, text: vs.plan }] : []),
    ...(vs.branch ? [{ k: "branch" as const, icon: <Store size={12} />, text: lab(`b:${vs.branch}`, vs.branch) }] : []),
    ...(vs.person ? [{ k: "person" as const, icon: <UserRound size={12} />, text: lab(`u:${vs.person}`, vs.person) }] : []),
    ...(vs.product ? [{ k: "product" as const, icon: <Package size={12} />, text: lab(`p:${vs.product}`, vs.product) }] : []),
    ...(vs.role ? [{ k: "role" as const, icon: <Users size={12} />, text: roleL(vs.role) }] : []),
  ];
  const onPerson = (p: PersonRow) => drill({ person: p.person, pivot: vs.product ? "people" : "products", lines: !!vs.product }, { [`u:${p.person}`]: p.name });
  const onProduct = (g: GroupRow) => drill({ product: g.key, pivot: vs.person ? "products" : "people", lines: !!vs.person }, { [`p:${g.key}`]: prodLabel(g) });
  const onBranch = (g: GroupRow) => drill({ branch: g.key, pivot: "people" }, { [`b:${g.key}`]: g.name });
  const prodLabel = (g: { sku?: string; name: string }) => (g.sku === "?" || !g.sku ? L("ไม่ระบุสินค้า (Lark)", "Unknown product (Lark)", "未知商品") : !g.name || g.name === "—" || g.name.startsWith(g.sku) ? g.name && g.name !== "—" ? g.name : g.sku : `${g.sku} · ${g.name}`);

  const peopleCols: XCol<PersonRow>[] = [
    { key: "name", label: L("คน", "Person", "人员"), width: 200, text: (p) => p.name, render: (p) => <span className="font-semibold" translate="no">{p.name}{p.lark ? <span className="ml-1 text-[10px] text-muted">{L("(ยังไม่จับคู่พนักงาน)", "(unmatched)", "(未匹配)")}</span> : null}</span> },
    { key: "roles", label: L("ได้จากบทบาท", "Earned as", "角色"), width: 140, text: (p) => p.roles.map(roleL).join(", "), render: (p) => <span className="flex flex-wrap gap-1">{p.roles.map((r) => <Badge key={r} tone={r === "seller" ? "brand" : r === "person" ? "teal" : "info"}>{roleL(r)}</Badge>)}</span> },
    { key: "branches", label: L("สาขา", "Branches", "门店"), width: 200, text: (p) => p.branches.join(", "), render: (p) => <span className="text-[11.5px] text-muted truncate block">{p.branches.slice(0, 3).join(", ")}{p.branches.length > 3 ? ` +${p.branches.length - 3}` : ""}</span> },
    { key: "sales", label: L("ยอดที่ขายเอง", "Own sales", "本人销售"), width: 120, type: "number", right: true, text: (p) => String(p.sales), render: (p) => `฿${baht(p.sales)}` },
    { key: "units", label: L("ชิ้น", "Units", "件"), width: 64, type: "number", right: true, text: (p) => String(p.units) },
    { key: "products", label: L("สินค้า", "Products", "商品"), width: 70, type: "number", right: true, text: (p) => String(p.products) },
    { key: "commission", label: L("ค่าคอม", "Commission", "佣金"), width: 120, type: "number", right: true, text: (p) => String(p.commission), render: (p) => <b className={p.commission ? "text-ok" : "text-muted"}>฿{baht(p.commission)}</b> },
  ];
  const groupCols = (kind: "products" | "branches"): XCol<GroupRow>[] => [
    kind === "products"
      ? { key: "name", label: L("สินค้า", "Product", "商品"), width: 260, text: (g) => prodLabel(g), render: (g) => <ProdCell sku={g.sku ?? ""} name={g.name} /> }
      : { key: "name", label: L("สาขา", "Branch", "门店"), width: 220, text: (g) => g.name, render: (g) => <span className="font-medium">{g.name}</span> },
    { key: "units", label: L("ชิ้น", "Units", "件"), width: 64, type: "number", right: true, text: (g) => String(g.units) },
    { key: "bills", label: L("บิล", "Bills", "单据"), width: 64, type: "number", right: true, text: (g) => String(g.bills) },
    { key: "sales", label: L("ยอดเข้าเงื่อนไข", "Qualifying sales", "符合条件销售"), width: 130, type: "number", right: true, text: (g) => String(g.sales), render: (g) => `฿${baht(g.sales)}` },
    { key: "people", label: L("คนที่ได้", "Earners", "获佣人数"), width: 76, type: "number", right: true, text: (g) => String(g.people) },
    { key: "commission", label: L("ค่าคอมที่จ่าย", "Commission paid", "已付佣金"), width: 120, type: "number", right: true, text: (g) => String(g.commission), render: (g) => <b className={g.commission ? "text-ok" : "text-muted"}>฿{baht(g.commission)}</b> },
  ];
  const xl = <T,>(cols: XCol<T>[]): ExcelCol<T>[] => cols.map((c) => ({ key: c.key, label: c.label, map: (r: T) => (c.type === "number" ? Number(c.text(r) || 0) : c.text(r)) }));
  const title = [brandName, ...crumbs.map((c) => c.text)].join(" › ");
  const pivotRows = d ? (vs.pivot === "people" ? d.people : vs.pivot === "products" ? d.products : d.branches) : [];

  return (
    <div className="space-y-3" data-guide="commission-explorer">
      {/* เส้นทางเจาะ */}
      <div className="sticky top-0 z-10 -mx-1 px-1 py-1.5 bg-[rgb(var(--c-bg))]/85 backdrop-blur flex flex-wrap items-center gap-1.5" data-guide="commission-breadcrumb">
        <button onClick={() => setVs({ ...DEF })} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:bg-surface2"><ArrowLeft size={13} />{L("แบรนด์ทั้งหมด", "All brands", "全部品牌")}</button>
        <ChevronRight size={13} className="text-muted" />
        <button onClick={() => drill({ plan: "", branch: "", person: "", product: "", role: "", lines: false, pivot: "people" })} className="h-8 px-2.5 rounded-lg bg-brand/10 text-brand dark:text-[rgb(var(--c-ink))] text-[12.5px] font-semibold" translate="no">{brandName || "…"}</button>
        {crumbs.map((c) => (<span key={c.k} className="inline-flex items-center gap-1.5"><ChevronRight size={13} className="text-muted" />
          <span className="h-8 pl-2.5 pr-1 rounded-lg border border-line bg-surface text-[12px] inline-flex items-center gap-1.5">{c.icon}<span className="max-w-[220px] truncate" translate="no">{c.text}</span>
            <button aria-label={L("เอาตัวกรองออก", "Remove filter", "移除筛选")} onClick={() => drill({ [c.k]: "", lines: false } as Partial<ExploreView>)} className="h-6 w-6 grid place-items-center rounded-md hover:bg-surface2 text-muted"><X size={12} /></button></span></span>))}
        <span className="ml-auto flex items-center gap-1.5">
          <PageViews report="commission_explore" state={vs} onApply={(v) => setVs({ ...DEF, ...v })} shareButton snapshot={() => ({ state: vs, kpi: d?.kpi, rows: pivotRows.slice(0, 50) })} />
          {canManage ? <Button size="sm" variant="ghost" loading={busy} onClick={onSetup}><FileSpreadsheet size={13} />{L("ตั้งค่าคอมแบรนด์นี้", "Set up this brand", "设置此品牌")}</Button> : null}
        </span>
      </div>

      {/* ตัวกรอง */}
      <div className="card px-3 py-2.5 flex flex-wrap items-center gap-2" data-guide="commission-filters">
        <Select value={vs.plan} onChange={(e) => drill({ plan: e.target.value })} className="!h-9 w-auto max-w-[240px]"><option value="">{L("ทุกแผน", "All plans", "全部计划")}</option>{(d?.plans ?? []).map((p) => <option key={p.code} value={p.code}>{p.code} · {p.name}</option>)}</Select>
        <Select value={vs.branch} onChange={(e) => { const g = d?.branches.find((x) => x.key === e.target.value); drill({ branch: e.target.value }, g ? { [`b:${g.key}`]: g.name } : {}); }} className="!h-9 w-auto"><option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>{(d?.branches ?? []).map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}{vs.branch && !d?.branches.some((g) => g.key === vs.branch) ? <option value={vs.branch}>{lab(`b:${vs.branch}`, vs.branch)}</option> : null}</Select>
        <Select value={vs.person} onChange={(e) => { const p = d?.people.find((x) => x.person === e.target.value); drill({ person: e.target.value }, p ? { [`u:${p.person}`]: p.name } : {}); }} className="!h-9 w-auto max-w-[200px]"><option value="">{L("ทุกคน", "Everyone", "所有人")}</option>{(d?.people ?? []).map((p) => <option key={p.person} value={p.person}>{p.name}</option>)}{vs.person && !d?.people.some((p) => p.person === vs.person) ? <option value={vs.person}>{lab(`u:${vs.person}`, vs.person)}</option> : null}</Select>
        <Select value={vs.role} onChange={(e) => drill({ role: e.target.value })} className="!h-9 w-auto"><option value="">{L("ทุกบทบาท", "All roles", "全部角色")}</option>{["seller", "team", "manager", "supervisor", "person"].map((r) => <option key={r} value={r}>{roleL(r)}</option>)}</Select>
        <span className="inline-flex items-center gap-1 text-[12px] text-muted">{L("ช่วง", "Dates", "日期")}<input type="date" value={vs.from} onChange={(e) => drill({ from: e.target.value })} className="input !h-9 w-[140px]" />–<input type="date" value={vs.to} onChange={(e) => drill({ to: e.target.value })} className="input !h-9 w-[140px]" /></span>
        {crumbs.length || vs.from || vs.to ? <button onClick={() => drill({ plan: "", branch: "", person: "", product: "", role: "", from: "", to: "", lines: false })} className="text-[12px] text-muted hover:text-brand">{L("ล้างตัวกรอง", "Clear", "清除")}</button> : null}
      </div>
      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      {!d ? <Skeleton className="h-64" /> : d.empty ? <EmptyState icon={<Coins size={24} />} title={L("แบรนด์นี้ยังไม่มีแผนค่าคอมที่ใช้งาน", "No live commission plan for this brand", "此品牌暂无生效计划")} body={canManage ? L("กด “ตั้งค่าคอมแบรนด์นี้” เพื่อเริ่มแผน", "Press “Set up this brand” to start", "点击“设置此品牌”") : ""} /> : <>
        <div className={`grid grid-cols-2 lg:grid-cols-4 gap-3 ${loading ? "opacity-60" : ""}`}>
          <KpiTile label={L("ค่าคอม (ตามตัวกรอง)", "Commission (filtered)", "佣金（筛选）")} value={`฿${baht(d.kpi.commission)}`} accent="mint" icon={<Coins size={14} />} sub={d.plans.map((p) => `${ymd(p.window.from)} – ${ymd(p.window.to)}`).filter((v, i, a) => a.indexOf(v) === i).join(" · ")} />
          <KpiTile label={vs.person ? L("ยอดของบรรทัดที่ได้ค่าคอม", "Sales behind this commission", "相关销售额") : L("ยอดที่เข้าเงื่อนไข", "Qualifying sales", "符合条件销售额")} value={`฿${baht(d.kpi.sales)}`} accent="peach" icon={<TrendingUp size={14} />} sub={L(`${formatInt(d.kpi.lines)} บรรทัดบิล · ${formatInt(d.kpi.units)} ชิ้น`, `${formatInt(d.kpi.lines)} bill lines · ${formatInt(d.kpi.units)} units`, `${formatInt(d.kpi.lines)} 行`)} />
          <KpiTile label={L("คนที่ได้ค่าคอม", "People earning", "获佣人数")} value={formatInt(d.kpi.people)} accent="lavender" icon={<Users size={14} />} />
          <KpiTile label={L("ค่าคอม / ยอด", "Commission / sales", "佣金/销售额")} value={d.kpi.sales ? `${((d.kpi.commission / d.kpi.sales) * 100).toFixed(2)}%` : "—"} accent="coral" icon={<BarChart3 size={14} />} sub={d.kpi.unassigned ? L(`ไม่มีผู้รับ ฿${baht(d.kpi.unassigned)}`, `฿${baht(d.kpi.unassigned)} unassigned`, `无人领取 ฿${baht(d.kpi.unassigned)}`) : undefined} />
        </div>

        {vs.lines ? <BillLines qs={qs} title={title} roleL={roleL} onClose={() => drill({ lines: false })} /> : <>
          <div className="flex flex-wrap items-center gap-2" data-guide="commission-pivot">
            <span className="text-[12px] text-muted">{L("มองจาก", "View by", "查看维度")}</span>
            <Segmented size="sm" value={vs.pivot} onChange={(v) => drill({ pivot: v })} options={[{ value: "people", label: <span className="inline-flex items-center gap-1"><UserRound size={13} />{L("คน", "People", "人员")}</span> }, { value: "products", label: <span className="inline-flex items-center gap-1"><Package size={13} />{L("สินค้า", "Products", "商品")}</span> }, { value: "branches", label: <span className="inline-flex items-center gap-1"><Store size={13} />{L("สาขา", "Branches", "门店")}</span> }]} />
            <Segmented size="sm" value={vs.mode} onChange={(v) => drill({ mode: v })} options={[{ value: "table", label: <span className="inline-flex items-center gap-1"><Table2 size={13} />{L("ตาราง", "Table", "表格")}</span> }, { value: "chart", label: <span className="inline-flex items-center gap-1"><BarChart3 size={13} />{L("กราฟ", "Chart", "图表")}</span> }, { value: "web", label: <span data-guide="commission-web-toggle" className="inline-flex items-center gap-1"><Network size={13} />{L("เส้นใย", "Flow", "流向")}</span> }]} />
            <span className="ml-auto flex items-center gap-1.5">
              <Button size="sm" variant="soft" data-guide="commission-lines-btn" onClick={() => drill({ lines: true })}><Receipt size={13} />{L("ดูบรรทัดบิล", "Bill lines", "单据明细")}</Button>
              {vs.pivot === "people" ? <><Button size="sm" variant="ghost" onClick={() => downloadExcel(`commission-people-${new Date().toISOString().slice(0, 10)}.xls`, xl(peopleCols), d.people, title)}><FileDown size={13} />Excel</Button><OpenInSheetButton size="sm" title={`${L("ค่าคอมรายคน", "Commission by person", "按人员佣金")} · ${title}`} columns={xl(peopleCols)} rows={d.people} /></>
                : <><Button size="sm" variant="ghost" onClick={() => downloadExcel(`commission-${vs.pivot}-${new Date().toISOString().slice(0, 10)}.xls`, xl(groupCols(vs.pivot as "products" | "branches")), pivotRows as GroupRow[], title)}><FileDown size={13} />Excel</Button><OpenInSheetButton size="sm" title={`${vs.pivot === "products" ? L("ค่าคอมรายสินค้า", "Commission by product", "按商品佣金") : L("ค่าคอมรายสาขา", "Commission by branch", "按门店佣金")} · ${title}`} columns={xl(groupCols(vs.pivot as "products" | "branches"))} rows={pivotRows as GroupRow[]} /></>}
            </span>
          </div>
          <p className="text-[11.5px] text-muted">{vs.pivot === "people" ? (vs.product ? L("ใครได้ค่าคอมจากสินค้านี้ (รวมผู้จัดการ/หัวหน้า/บุคคลที่ได้ส่วนแบ่ง) — กดคน = ดูบรรทัดบิล", "Who earned from this product (incl. managers/supervisors/persons) — click a person for bill lines", "谁从此商品获佣") : L("กดชื่อคน = ดูสินค้าที่คนนั้นขาย/ได้ค่าคอม", "Click a person to see their products", "点击人员查看商品")) : vs.pivot === "products" ? (vs.person ? L("ค่าคอมของคนนี้แยกตามสินค้า — กดสินค้า = ดูบรรทัดบิล", "This person's commission by product — click for bill lines", "此人按商品佣金") : L("กดสินค้า = ดูว่าใครได้ค่าคอมจากสินค้านี้เท่าไร ขายที่สาขาไหน", "Click a product to see who earned how much, and where", "点击商品查看获佣人员")) : L("กดสาขา = ดูคนในสาขานั้น", "Click a branch to see its people", "点击门店查看人员")}</p>

          <div className={loading ? "opacity-60 pointer-events-none" : ""}>
            {vs.mode === "web" ? <CommissionSankey brand={brandName} flows={d.sankey} onPick={(layer, key, label) => (layer === "branch" ? drill({ branch: key, pivot: "people" }, { [`b:${key}`]: label }) : layer === "person" ? drill({ person: key, pivot: "products" }, { [`u:${key}`]: label }) : drill({ product: key, pivot: "people" }, { [`p:${key}`]: label }))} />
              : vs.mode === "chart" ? <div className="card p-3">
                <RankedBars data={pivotRows.slice(0, 15).map((r) => ({ label: "person" in r ? r.name : vs.pivot === "products" ? prodLabel(r as GroupRow).slice(0, 26) : (r as GroupRow).name, value: r.commission }))} valueFormat={(n) => `฿${baht(n)}`}
                  onBarClick={(i) => { const r = pivotRows[i]; if (!r) return; if (vs.pivot === "people") onPerson(r as PersonRow); else if (vs.pivot === "products") onProduct(r as GroupRow); else onBranch(r as GroupRow); }} />
                {pivotRows.length > 15 ? <p className="text-[11px] text-muted mt-1">{L(`แสดง 15 อันดับแรกจาก ${pivotRows.length}`, `Top 15 of ${pivotRows.length}`, `前 15 / ${pivotRows.length}`)}</p> : null}</div>
              : vs.pivot === "people" ? <XTable rows={d.people} cols={peopleCols} rowKey={(p) => p.person} onRow={onPerson} footer={<Tot n={d.people.length} sales={d.people.reduce((a, p) => a + p.sales, 0)} commission={d.people.reduce((a, p) => a + p.commission, 0)} />}
                  actions={(p) => <button onClick={(e) => { e.stopPropagation(); drill({ person: p.person, lines: true }, { [`u:${p.person}`]: p.name }); }} className="h-7 px-2 rounded-md border border-line text-[11.5px] inline-flex items-center gap-1 hover:bg-surface2"><Receipt size={12} />{L("บิล", "Bills", "单据")}</button>}
                  empty={<EmptyState icon={<Users size={22} />} title={L("ไม่มีข้อมูลตามตัวกรอง", "Nothing for these filters", "无数据")} />} />
              : <XTable rows={pivotRows as GroupRow[]} cols={groupCols(vs.pivot as "products" | "branches")} rowKey={(g) => g.key} onRow={vs.pivot === "products" ? onProduct : onBranch}
                  footer={<Tot n={pivotRows.length} sales={(pivotRows as GroupRow[]).reduce((a, g) => a + g.sales, 0)} commission={(pivotRows as GroupRow[]).reduce((a, g) => a + g.commission, 0)} />}
                  empty={<EmptyState icon={<Package size={22} />} title={L("ไม่มีข้อมูลตามตัวกรอง", "Nothing for these filters", "无数据")} />} />}
          </div>
        </>}
      </>}
    </div>
  );
}

/** ชื่อสินค้า: SKU (ตัวเล็ก) + ชื่อ · ชื่อที่ขึ้นต้นด้วย SKU อยู่แล้ว (สินค้าจากระบบเดิม) แสดงครั้งเดียว · ไม่รู้สินค้า = "ไม่ระบุสินค้า" */
function ProdCell({ sku, name }: { sku: string; name: string }) {
  const { L } = useI18n();
  if (sku === "?" || !sku) return <span className="text-muted">{L("ไม่ระบุสินค้า (Lark)", "Unknown product (Lark)", "未知商品")}</span>;
  if (!name || name === "—" || name.startsWith(sku)) return <span className="font-medium" translate="no">{name && name !== "—" ? name : sku}</span>;
  return <span translate="no"><span className="font-mono text-[11px] text-muted">{sku}</span> <span className="font-medium">{name}</span></span>;
}

/** แถวรวมใต้ตาราง — ผลรวมลูก = ตัวเลขบน KPI */
function Tot({ n, sales, commission }: { n: number; sales: number; commission: number }) {
  const { L } = useI18n();
  return <p className="px-3 py-2 text-[12px] flex flex-wrap gap-x-4 gap-y-1 border-t border-line" data-guide="commission-total"><b>{L(`รวม ${formatInt(n)} แถว`, `Total ${formatInt(n)} rows`, `合计 ${formatInt(n)} 行`)}</b><span>{L("ยอด", "Sales", "销售")} <b className="tnum">฿{baht(sales)}</b></span><span>{L("ค่าคอม", "Commission", "佣金")} <b className="tnum text-ok">฿{baht(commission)}</b></span></p>;
}

/** บรรทัดบิล (แบ่งหน้า) — วันที่ · เลขบิล (ที่มาของบิล) · สาขา · คนขาย · สินค้า · ชิ้น · ยอด · ค่าคอม · ใครได้ */
function BillLines({ qs, title, roleL, onClose }: { qs: (x?: Record<string, string>) => URLSearchParams; title: string; roleL: (r: string) => string; onClose: () => void }) {
  const { L } = useI18n();
  const [rows, setRows] = useState<LineRow[]>([]), [tot, setTot] = useState<{ lines: number; qty: number; net: number; commission: number } | null>(null), [off, setOff] = useState(0), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const LIMIT = 100;
  const key = qs().toString();
  const seq = useRef(0);
  const load = useCallback(async (offset: number) => {
    const my = ++seq.current; setBusy(true); setErr("");
    try { const r = await fetch(`/api/admin/commission/explore?${qs({ view: "lines", offset: String(offset), limit: String(LIMIT) })}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); if (my !== seq.current) return; setRows((x) => (offset ? [...x, ...j.rows] : j.rows)); setTot(j.total); setOff(offset); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { if (my === seq.current) setBusy(false); }
  }, [qs]);
  useEffect(() => { void load(0); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const cols: XCol<LineRow>[] = [
    { key: "at", label: L("วันที่", "Date", "日期"), width: 100, type: "date", text: (r) => ymd(r.at) },
    { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), width: 150, text: (r) => r.bill_no ?? "", render: (r) => (r.pos && r.bill_no ? <OrderTraceButton orderNo={r.bill_no} label={r.bill_no} /> : <span className="text-[11.5px]" translate="no">{r.bill_no ?? "—"}{r.legacy ? <span className="ml-1 text-[10px] text-muted">Lark</span> : null}</span>) },
    { key: "branch", label: L("สาขา", "Branch", "门店"), width: 150, text: (r) => r.branch_name },
    { key: "seller", label: L("คนขาย", "Seller", "销售员"), width: 140, text: (r) => r.seller_name },
    { key: "product", label: L("สินค้า", "Product", "商品"), width: 220, text: (r) => `${r.sku} ${r.name}`, render: (r) => <ProdCell sku={r.sku} name={r.name} /> },
    { key: "qty", label: L("ชิ้น", "Qty", "件"), width: 56, type: "number", right: true, text: (r) => String(r.qty) },
    { key: "net", label: L("ยอดสุทธิ", "Net", "净额"), width: 100, type: "number", right: true, text: (r) => String(r.net), render: (r) => `฿${baht(r.net)}` },
    { key: "commission", label: L("ค่าคอม", "Commission", "佣金"), width: 100, type: "number", right: true, text: (r) => String(r.commission), render: (r) => <b className={r.commission ? "text-ok" : "text-muted"}>฿{baht(r.commission)}</b> },
    { key: "who", label: L("ใครได้", "Who earned", "获佣人"), width: 240, text: (r) => r.recipients.map((x) => `${x.name} (${roleL(x.role)}) ${x.amount}`).join(", "), render: (r) => <span className="flex flex-wrap gap-1">{r.recipients.slice(0, 4).map((x) => <span key={`${x.person}|${x.role}`} className="inline-flex items-center h-5 px-1.5 rounded-full bg-surface2 text-[10.5px]" translate="no">{x.name} · {roleL(x.role)} ฿{baht(x.amount)}</span>)}{r.recipients.length > 4 ? <span className="text-[10.5px] text-muted">+{r.recipients.length - 4}</span> : null}</span> },
    { key: "line", label: L("รายการ · ขั้น", "Line · tier", "条目 · 档位"), width: 170, text: (r) => `${r.line} ${r.tier >= 0 ? r.tier + 1 : "-"}`, render: (r) => <span className="text-[11.5px]">{r.line} · {r.tier >= 0 ? L(`ขั้น ${r.tier + 1}`, `tier ${r.tier + 1}`, `第${r.tier + 1}档`) : L("ยังไม่ถึงขั้น", "below tier", "未达档")}</span> },
  ];
  const xcols: ExcelCol<LineRow>[] = cols.map((c) => ({ key: c.key, label: c.label, map: (r: LineRow) => (c.type === "number" ? Number(c.text(r) || 0) : c.text(r)) }));
  async function all(): Promise<LineRow[]> {
    const out: LineRow[] = [];
    for (let o = 0; o < 20_000; o += 500) { const r = await fetch(`/api/admin/commission/explore?${qs({ view: "lines", offset: String(o), limit: "500" })}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); out.push(...j.rows); if (j.rows.length < 500) break; }
    return out;
  }
  return (
    <section className="space-y-2" data-guide="commission-lines">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={onClose} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:bg-surface2"><ArrowLeft size={13} />{L("กลับไปตาราง", "Back to table", "返回")}</button>
        <p className="text-[13px] font-semibold flex items-center gap-1.5"><Receipt size={14} />{L("บรรทัดบิล", "Bill lines", "单据明细")}{tot ? <span className="text-muted font-normal text-[12px]">· {formatInt(tot.lines)} {L("บรรทัด", "lines", "行")} · {formatInt(tot.qty)} {L("ชิ้น", "units", "件")} · ฿{baht(tot.net)} · {L("ค่าคอม", "commission", "佣金")} <b className="text-ok">฿{baht(tot.commission)}</b></span> : null}</p>
        <span className="ml-auto flex items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={() => void all().then((r) => downloadExcel(`commission-bill-lines-${new Date().toISOString().slice(0, 10)}.xls`, xcols, r, title)).catch((e) => setErr(String(e)))}><FileDown size={13} />Excel</Button>
          <OpenInSheetButton size="sm" title={`${L("ค่าคอมรายบรรทัดบิล", "Commission bill lines", "佣金单据明细")} · ${title}`} columns={xcols} rows={rows} />
        </span>
      </div>
      {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
      <XTable rows={rows} cols={cols} rowKey={(r) => r.id} empty={busy ? <Skeleton className="h-24" /> : <EmptyState icon={<Receipt size={22} />} title={L("ไม่มีบรรทัดบิลตามตัวกรอง", "No bill lines for these filters", "无明细")} />} />
      {tot && rows.length < tot.lines ? <Button size="sm" variant="soft" loading={busy} onClick={() => void load(off + LIMIT)}>{L(`โหลดเพิ่ม (${rows.length}/${tot.lines})`, `Load more (${rows.length}/${tot.lines})`, `加载更多 (${rows.length}/${tot.lines})`)}</Button> : null}
    </section>
  );
}

/** เส้นใย: แบรนด์ → สาขา → คน → สินค้า (ความหนา = ค่าคอม) · กดโหนด = กรอง */
function CommissionSankey({ brand, flows, onPick }: { brand: string; flows: Flow[]; onPick: (layer: "branch" | "person" | "product", key: string, label: string) => void }) {
  const { L } = useI18n();
  const data = useMemo(() => {
    const nodes: { name: string; layer: "brand" | "branch" | "person" | "product"; key: string }[] = [{ name: brand || "Brand", layer: "brand", key: "" }];
    const idx = new Map<string, number>();
    const node = (layer: "branch" | "person" | "product", key: string, name: string) => { const k = `${layer}|${key}`; if (!idx.has(k)) { idx.set(k, nodes.length); nodes.push({ name, layer, key }); } return idx.get(k)!; };
    const other = L("อื่น ๆ", "Others", "其他");
    const links = new Map<string, number>();
    const add = (s: number, t: number, v: number) => { const k = `${s}>${t}`; links.set(k, (links.get(k) ?? 0) + v); };
    for (const f of flows) {
      const b = node("branch", f.branch, f.branch_name ?? other), p = node("person", f.person, f.person_name ?? other), r = node("product", f.product, f.product_name ?? other);
      add(0, b, f.value); add(b, p, f.value); add(p, r, f.value);
    }
    return { nodes, links: [...links].map(([k, v]) => { const [s, t] = k.split(">").map(Number); return { source: s, target: t, value: Math.round(v * 100) / 100 }; }) };
  }, [flows, brand, L]);
  if (!flows.length) return <EmptyState icon={<Network size={22} />} title={L("ยังไม่มีค่าคอมให้แสดงเป็นเส้นใย", "No commission to draw", "暂无流向")} />;
  const colors: Record<string, string> = { brand: "rgb(var(--chart-1))", branch: "rgb(var(--chart-2))", person: "rgb(var(--chart-3))", product: "rgb(var(--chart-4))" };
  const h = Math.max(320, Math.min(720, data.nodes.length * 26));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Node = (p: any) => {
    const n = data.nodes[p.index]; const right = p.x > 600;
    const click = n.layer !== "brand" && n.key !== "__other" ? () => onPick(n.layer as "branch" | "person" | "product", n.key, n.name) : undefined;
    return (
      <Layer key={`n${p.index}`}>
        <Rectangle x={p.x} y={p.y} width={p.width} height={p.height} fill={colors[n.layer]} fillOpacity={0.9} radius={2} onClick={click} style={click ? { cursor: "pointer" } : undefined} />
        <text x={right ? p.x - 6 : p.x + p.width + 6} y={p.y + p.height / 2} textAnchor={right ? "end" : "start"} dominantBaseline="middle" fontSize={11} fill="rgb(var(--c-ink))" onClick={click} style={click ? { cursor: "pointer" } : undefined}>
          {n.name.length > 34 ? `${n.name.slice(0, 33)}…` : n.name} · ฿{baht(p.payload.value)}
        </text>
      </Layer>
    );
  };
  return (
    <div className="card p-3" data-guide="commission-web">
      <p className="text-[11.5px] text-muted mb-2 flex flex-wrap gap-3">{(["brand", "branch", "person", "product"] as const).map((k) => <span key={k} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors[k] }} />{({ brand: L("แบรนด์", "Brand", "品牌"), branch: L("สาขา", "Branch", "门店"), person: L("คน", "Person", "人员"), product: L("สินค้า", "Product", "商品") })[k]}</span>)}<span>{L("ความหนา = ค่าคอม · กดโหนด = กรอง · แสดงอันดับต้น ๆ + อื่น ๆ", "Width = commission · click a node to filter · top items + others", "宽度=佣金 · 点击节点筛选")}</span></p>
      <div style={{ height: h }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <Sankey data={data} node={<Node />} nodePadding={14} nodeWidth={10} margin={{ top: 8, right: 180, bottom: 8, left: 8 }} link={{ stroke: "rgb(var(--chart-1))", strokeOpacity: 0.22 }} iterations={48}>
            <Tooltip formatter={(v: number) => `฿${baht(Number(v))}`} />
          </Sankey>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
