"use client";
// งานสาขา สำหรับคนที่ดูแลเฉพาะการนับสต๊อก (ไม่มีสิทธิ์แบบฟอร์ม) — ผลนับ + ตารางนับ
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useL } from "@/lib/i18n/provider";
import { GlassTabs } from "@/components/work/count-shared";
import { urlParam } from "@/components/work/count-link";
import { CountPlansAdmin } from "@/components/work/count-plans-admin";

export function JobsCounts() {
  const L = useL(), sp = useSearchParams(), subOf = () => (urlParam("sub") === "plans" ? "plans" as const : "counts" as const);
  const [sub, setSub] = useState(subOf), [plan, setPlan] = useState("");
  useEffect(() => setSub(subOf()), [sp]);
  useEffect(() => { const u = new URL(window.location.href); u.searchParams.set("sub", sub); if (sub !== "counts") for (const k of ["cv", "run", "day"]) u.searchParams.delete(k); if (u.toString() !== window.location.href) window.history.replaceState(window.history.state, "", u.toString()); }, [sub]);
  return (
    <div className="space-y-5" data-guide="jobs-admin">
      <GlassTabs<"counts" | "plans"> size="sm" value={sub} onChange={(v) => { setPlan(""); setSub(v); }} label={L("งานสาขา", "Store tasks", "门店任务")} items={[
        { key: "counts", label: L("นับสต๊อก", "Stock counts", "盘点") }, { key: "plans", label: L("งานประจำ", "Repeating", "重复任务") }]} />
      <CountPlansAdmin key={sub + plan} part={sub === "plans" ? "plans" : "rounds"} plan={plan} onSeePlan={(id) => { setPlan(id); setSub("counts"); }} />
    </div>
  );
}
