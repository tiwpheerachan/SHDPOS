"use client";
// เป้ายอดขายของสาขาในช่วงของแผนค่าคอม (อ่านอย่างเดียว) — ให้คนตั้งค่าคอมเห็นเป้าก่อนเลือกว่าจะเอามาคิดค่าคอมหรือไม่
//   ใช้ใน: แผงในชีตค่าคอม (commission-goals) · รายละเอียดแผน › เป้าและขั้น · แก้เป้าที่หน้ายอดขาย › เป้าหมาย
import Link from "next/link";
import { useEffect, useState } from "react";
import { useL } from "@/lib/i18n/provider";
import { Skeleton } from "@/components/ui";
import { formatInt } from "@/lib/money";

type Row = { branch_id: string; code: string; name: string; brands: number; target: number | null; missing: string[] };
type Data = { ready: boolean; months: string[]; partial?: boolean; rows: Row[] };
const mm = (m: string) => `${Number(m.slice(5, 7))}/${m.slice(0, 4)}`;

/** brand = id หรือชื่อ · from/to = YYYY-MM-DD (รวมวันสุดท้าย) · only = รหัสหรือ id สาขาที่ร่วม (ว่าง = ทุกสาขาของแบรนด์) */
export function BranchGoals({ brand, from, to, only }: { brand: string; from: string; to: string; only?: string[] }) {
  const L = useL(), [d, setD] = useState<Data | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    const ac = new AbortController(); setD(null); setErr("");
    fetch(`/api/admin/commission/plans?${new URLSearchParams({ view: "goals", brand, from, to })}`, { signal: ac.signal, cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || "error"); setD(j); }).catch((e) => { if (!ac.signal.aborted) setErr(e instanceof Error ? e.message : "error"); });
    return () => ac.abort();
  }, [brand, from, to]);
  if (err) return <p role="alert" className="text-[13px] text-danger">{err}</p>;
  if (!d) return <Skeleton className="h-32" />;
  if (!d.ready) return <p className="text-[13px] text-muted">{L("ยังไม่มีข้อมูลเป้ายอดขาย", "No sales targets yet", "暂无销售目标")}</p>;
  const pick = (only ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean), hit = pick.length ? d.rows.filter((r) => [r.branch_id, r.code, r.name].some((x) => pick.includes(String(x).toLowerCase()))) : d.rows, rows = hit.length ? hit : d.rows;
  const none = rows.filter((r) => r.target == null).length, sum = rows.reduce((a, r) => a + (r.target ?? 0), 0);
  return (
    <div className="space-y-2" data-guide="commission-branch-goals">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
        <span>{d.months.length === 1 ? L(`เป้าเดือน ${mm(d.months[0])}`, `Targets for ${mm(d.months[0])}`, `${mm(d.months[0])} 目标`) : L(`เป้ารวม ${mm(d.months[0])} ถึง ${mm(d.months[d.months.length - 1])}`, `Targets ${mm(d.months[0])} to ${mm(d.months[d.months.length - 1])}`, `${mm(d.months[0])} 至 ${mm(d.months[d.months.length - 1])} 目标`)} <b className="tnum">฿{formatInt(sum)}</b></span>
        {none ? <span className="text-warn">{L(`${none} สาขายังไม่ตั้งเป้า`, `${none} without a target`, `${none} 家未设目标`)}</span> : null}
        <Link href="/admin/sales?tab=targets" target="_blank" className="ml-auto font-medium text-brand hover:underline">{L("ตั้งหรือแก้เป้า", "Edit targets", "设置目标")}</Link>
      </div>
      {rows.length ? <ul className="max-h-[260px] overflow-y-auto rounded-xl border border-line divide-y divide-line bg-surface">{rows.map((r) => (
        <li key={r.branch_id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
          <span className="flex-1 min-w-0"><span className="block truncate" translate="no">{r.name}</span>{r.brands > 1 ? <span className="block text-[12px] text-muted">{L(`ขาย ${r.brands} แบรนด์ เป้านี้รวมทุกแบรนด์`, `Sells ${r.brands} brands; the target covers all of them`, `经营 ${r.brands} 个品牌，目标含全部`)}</span> : null}</span>
          {r.target == null ? <span className="text-muted">{L("ยังไม่ตั้ง", "Not set", "未设置")}{d.months.length > 1 && r.missing.length < d.months.length ? ` ${r.missing.map(mm).join(", ")}` : ""}</span> : <b className="tnum font-medium">฿{formatInt(r.target)}</b>}
        </li>))}</ul> : <p className="text-[13px] text-muted">{L("ไม่มีสาขาของแบรนด์นี้ที่คุณเห็น", "No branches of this brand in your scope", "您的范围内没有该品牌门店")}</p>}
      {d.partial ? <p className="text-[12px] text-muted">{L("แผนไม่เต็มเดือน เป้าคิดตามจำนวนวัน", "The plan covers part of a month, so targets are pro-rated by days", "计划不足整月，目标按天折算")}</p> : null}
    </div>
  );
}
