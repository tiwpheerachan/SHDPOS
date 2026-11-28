"use client";
// =====================================================================
// ลิงก์สาธารณะของแดชบอร์ด AI — ไม่ต้องล็อกอิน · เห็นเฉพาะแดชบอร์ดนี้ (ไม่มีเมนู/หน้าอื่น)
//   ภาพนิ่ง = ผลรวมแต่ละการ์ด ณ ตอนแชร์ · สด = คำนวณจากยอดขายล่าสุดในขอบเขตของผู้แชร์ (ไม่มีต้นทุน/ข้อมูลลูกค้า)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Wand2, Loader2, ShieldCheck, RefreshCw } from "lucide-react";
import { expandLegacy, type LegacyCompact } from "@/lib/legacy-expand";
import { buildDatasets, type SrcKey, type SheetViewLite } from "@/lib/ai/studio/build";
import { WidgetView, WidgetResult, label as dimLabel, type Computed } from "@/components/admin/ai-studio/widget-view";
import { useL } from "@/lib/i18n/provider";
import type { StudioDashboard } from "@/lib/ai/studio/types";
import type { Branch, Brand, Employee, Order } from "@/lib/types";

type Payload = {
  name: string; mode: "live" | "snapshot";
  snapshot_at?: string; snapshot?: { name?: string; spec: StudioDashboard; results: Record<string, Computed> };
  spec?: StudioDashboard; sources?: { keys?: SrcKey[] }; view?: SheetViewLite | null;
  range?: { from: string; to: string; all: boolean };
  data?: { orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; legacy: LegacyCompact | null } | null;
};

export default function SharedDashboardPage({ params }: { params: { token: string } }) {
  const L = useL();
  const [p, setP] = useState<Payload | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/share/dashboard?token=${encodeURIComponent(params.token)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); else { setP(j); setErr(""); }
    } catch { setErr(L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, [params.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const spec = p?.mode === "snapshot" ? p.snapshot?.spec : p?.spec;
  const datasets = useMemo(() => {
    if (!p || p.mode !== "live" || !p.data || !p.range) return [];
    const lk = p.data.legacy ? expandLegacy(p.data.legacy) : { orders: [], pseudoBranches: [], pseudoEmployees: [] };
    const cur = { from: new Date(p.range.from), to: new Date(p.range.to) };
    const len = +cur.to - +cur.from;
    const prev = p.range.all ? null : { from: new Date(+cur.from - len - 1), to: new Date(+cur.from - 1) };
    return buildDatasets({
      keys: (p.sources?.keys ?? []).filter((k) => k.startsWith("sales")), orders: [...p.data.orders, ...lk.orders],
      ref: { branches: [...p.data.branches, ...lk.pseudoBranches], brands: p.data.brands, employees: [...p.data.employees, ...lk.pseudoEmployees], products: [], categories: [] },
      view: p.view ?? null, loadRange: { from: prev ? prev.from : cur.from, to: cur.to }, cur, prev, stock: null, customers: null, showCost: false, salesReady: true,
    });
  }, [p]);
  const byId = useMemo(() => new Map(datasets.map((d) => [d.id, d])), [datasets]);

  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="card p-8 text-center max-w-sm"><Wand2 size={28} className="mx-auto text-muted" /><p className="mt-3 font-semibold">{err}</p><p className="text-xs text-muted mt-1">{L("ขอลิงก์ใหม่จากผู้แชร์", "Ask the sharer for a new link", "请向分享者索取新链接")}</p></div></div>;
  if (!p || !spec) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  const d = (s: string) => new Date(s).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
  const globals = spec.filters ?? [];
  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1500px] mx-auto p-4 sm:p-6 space-y-3">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-brand/10 text-brand grid place-items-center"><Wand2 size={20} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold truncate" translate="no">{p.snapshot?.name ?? p.name}</h1>
            <p className="text-xs text-muted">{p.mode === "snapshot"
              ? L(`ภาพนิ่ง ณ ${new Date(p.snapshot_at ?? "").toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })} (ตัวเลขไม่เปลี่ยน)`, "Snapshot (frozen)", "快照（数据不变）")
              : <>{p.range?.all ? L("ทุกช่วงเวลา", "All time", "全部时间") : `${d(p.range!.from)} – ${d(p.range!.to)}`} · {L("ข้อมูลสด", "Live data", "实时数据")}</>}
              {globals.length ? ` · ${L("กรอง", "Filtered", "筛选")}: ${globals.map((g) => dimLabel(g.value)).join(", ")}` : ""}</p>
          </div>
          {p.mode === "snapshot" ? null : <button onClick={() => void load()} disabled={busy} className="h-9 px-3 rounded-xl border border-line text-xs inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-60"><RefreshCw size={13} className={busy ? "animate-spin" : ""} />{L("รีเฟรช", "Refresh", "刷新")}</button>}
        </header>
        {spec.summary ? <p className="text-sm leading-relaxed">{spec.summary}</p> : null}
        {spec.insights?.length ? (
          <div className="grid md:grid-cols-2 gap-2">{spec.insights.map((it, i) => <div key={i} className={`rounded-xl border px-3 py-2 text-[13px] ${it.tone === "warn" ? "border-warn/40 bg-warn/[0.06]" : it.tone === "good" ? "border-ok/40 bg-ok/[0.06]" : "border-line bg-surface"}`}>{it.text}</div>)}</div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {spec.widgets.map((w) => {
            const isKpi = w.viz === "kpi" || w.viz === "kpi_top";
            const snap = p.mode === "snapshot" ? p.snapshot?.results?.[w.id] : null;
            const ds = byId.get(w.query.dataset);
            return (
              <div key={w.id} className={`rounded-2xl border border-line bg-surface p-4 ${isKpi ? "" : w.span === 2 ? "sm:col-span-2 lg:col-span-4" : "sm:col-span-2 lg:col-span-2"}`}>
                <p className="text-[13px] font-semibold truncate mb-2" title={w.title}>{w.title}</p>
                {snap ? <WidgetResult w={w} data={snap} />
                  : p.mode === "live" && !ds && !w.query.dataset.startsWith("sales") ? <p className="text-xs text-muted py-6 text-center">{L("การ์ดสต๊อก/ลูกค้าดูได้ในลิงก์แบบภาพนิ่งเท่านั้น", "Stock/customer cards are available in snapshot links only", "库存/顾客卡片仅在快照链接中可用")}</p>
                  : <WidgetView w={w} ds={ds} extra={globals} />}
              </div>
            );
          })}
        </div>
        <p className="text-[11px] text-muted flex items-center gap-1.5"><ShieldCheck size={12} />{L("ลิงก์อ่านอย่างเดียว · เห็นเฉพาะแดชบอร์ดนี้ · ไม่มีต้นทุนและข้อมูลส่วนตัวลูกค้า · ผู้แชร์ปิดลิงก์ได้ทุกเมื่อ", "Read-only · this dashboard only · no cost or customer personal data · the sharer can disable it anytime", "只读 · 仅此仪表盘 · 不含成本与顾客个人信息 · 分享者可随时停用")}</p>
      </div>
    </div>
  );
}
