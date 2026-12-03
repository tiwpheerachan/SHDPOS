"use client";
// =====================================================================
// ลิงก์สาธารณะของ "มุมมองหน้า" — ไม่ต้องล็อกอิน · เห็นเฉพาะหน้านั้นตามมุมมองที่แชร์ (ไม่มีเมนู/หน้าอื่น)
//   สด = โหลดใหม่จากเซิร์ฟเวอร์ (กดรีเฟรชได้) · ภาพนิ่ง = ตัวเลข ณ ตอนแชร์ · ไม่มีต้นทุน/ข้อมูลลูกค้า
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Loader2, ShieldCheck, Link2Off } from "lucide-react";
import { DashboardView, type DashShared, type DashState } from "@/components/admin/dashboard-view";
import { CustomersShared, type CustomersSnapshot } from "@/components/admin/customers-shared";
import { CatalogShared } from "@/components/admin/catalog-shared";
import { StockShared } from "@/components/admin/stock-shared";
import { expandLegacy, type LegacyCompact } from "@/lib/legacy-expand";
import { useL } from "@/lib/i18n/provider";
import type { Branch, Brand, Employee, Order } from "@/lib/types";

type Raw = { orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; legacy: LegacyCompact | null };
type Payload = { report: string; name: string; mode: "live" | "snapshot"; snapshot_at?: string; state?: DashState; data?: Raw[]; fresh?: DashShared["fresh"];
  snapshot?: { state: DashState; orders: Order[]; branches: Branch[]; brands: Brand[]; employees: Employee[]; fresh: DashShared["fresh"] } };

/** รวมข้อมูลหลายช่วง (กางยอด Lark) ไม่ซ้ำบิล/สาขา/พนักงาน */
function merge(list: Raw[]) {
  const orders = new Map<string, Order>(), branches = new Map<string, Branch>(), brands = new Map<string, Brand>(), emps = new Map<string, Employee>();
  for (const r of list) {
    const lk = r.legacy ? expandLegacy(r.legacy) : { orders: [], pseudoBranches: [], pseudoEmployees: [] };
    for (const o of [...r.orders, ...lk.orders]) orders.set(o.id, o);
    for (const b of [...r.branches, ...lk.pseudoBranches]) branches.set(b.id, b);
    for (const b of r.brands) brands.set(b.id, b);
    for (const e of [...r.employees, ...lk.pseudoEmployees]) emps.set(e.id, e);
  }
  return { orders: [...orders.values()], branches: [...branches.values()], brands: [...brands.values()], employees: [...emps.values()] };
}

export default function SharedPage({ params }: { params: { token: string } }) {
  const L = useL();
  const [p, setP] = useState<Payload | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/share/page?token=${encodeURIComponent(params.token)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); else { setP(j); setErr(""); }
    } catch { setErr(L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, [params.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const shared: DashShared | null = useMemo(() => {
    if (!p || p.report !== "dashboard") return null;
    if (p.mode === "snapshot" && p.snapshot) return { name: p.name, mode: "snapshot", at: p.snapshot_at, state: p.snapshot.state, orders: p.snapshot.orders, branches: p.snapshot.branches, brands: p.snapshot.brands, employees: p.snapshot.employees, fresh: p.snapshot.fresh };
    if (!p.data || !p.state) return null;
    return { name: p.name, mode: "live", state: p.state, ...merge(p.data), fresh: p.fresh ?? null };
  }, [p]);

  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="card p-8 text-center max-w-sm"><Link2Off size={28} className="mx-auto text-muted" /><p className="mt-3 font-semibold">{err}</p><p className="text-xs text-muted mt-1">{L("ขอลิงก์ใหม่จากผู้แชร์", "Ask the sharer for a new link", "请向分享者索取新链接")}</p></div></div>;
  if (p?.report === "stock") { const x = p as unknown as { overview?: never; branches?: never; snapshot?: { overview?: never; branches?: never } }; return <StockShared name={p.name} mode={p.mode} at={p.snapshot_at} overview={x.overview ?? x.snapshot?.overview ?? null} branches={x.branches ?? x.snapshot?.branches ?? null} onRefresh={() => void load()} busy={busy} />; }
  if (p?.report === "catalog_sheet") { const x = p as unknown as { rows: never[]; total: number; hidden_fields?: string[]; state?: Record<string, unknown> }; return <CatalogShared name={p.name} state={x.state ?? {}} rows={x.rows ?? []} total={x.total ?? 0} hiddenFields={x.hidden_fields ?? []} onRefresh={() => void load()} busy={busy} />; }
  if (p?.report === "customers") return <CustomersShared token={params.token} name={p.name} mode={p.mode} at={p.snapshot_at} state={p.state as never} snapshot={p.snapshot as unknown as CustomersSnapshot} />;
  if (!p || !shared) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  if (p.report !== "dashboard") return <div className="min-h-screen grid place-items-center bg-bg text-sm text-muted">{L("หน้านี้ยังไม่รองรับการแชร์สาธารณะ", "This page can't be shared publicly yet", "此页暂不支持公开分享")}</div>;
  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1600px] mx-auto">
        <DashboardView shared={{ ...shared, onRefresh: () => void load(), busy }} />
        <p className="px-6 pb-6 text-[11px] text-muted flex items-center gap-1.5"><ShieldCheck size={12} />{L("ลิงก์อ่านอย่างเดียว · เห็นเฉพาะมุมมองนี้ · ไม่มีต้นทุนและข้อมูลส่วนตัวลูกค้า · ผู้แชร์ปิดลิงก์ได้ทุกเมื่อ", "Read-only · this view only · no cost or customer data · the sharer can disable it anytime", "只读 · 仅此视图 · 不含成本与顾客信息")}</p>
      </div>
    </div>
  );
}
