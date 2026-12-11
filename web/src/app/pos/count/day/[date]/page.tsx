"use client";
// สรุปผลนับสต๊อกรายวันของสาขาที่เลือก (0164) — /pos/count/day/YYYY-MM-DD
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { useSession } from "@/lib/store/session";
import { useL } from "@/lib/i18n/provider";
import { PosPage } from "@/components/pos/page-shell";
import { CountDaySummary } from "@/components/work/count-days";
export default function CountDayRoute() {
  const { date } = useParams<{ date: string }>();
  const router = useRouter();
  // ?sc=<เลขรอบ> จากการค้นหาในตารางรายวัน → ไฮไลต์รอบนั้น
  const [sc, setSc] = useState<string | null>(null);
  useEffect(() => { setSc(new URLSearchParams(window.location.search).get("sc")); }, []);
  const L = useL();
  const { branchId } = useSession();
  if (!branchId || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return null;
  return (
    <PosPage title={L("สรุปผลนับรายวัน", "Daily count summary", "每日盘点汇总")} icon={<CalendarDays size={18} />}>
      <CountDaySummary mode="store" branchId={branchId} date={date} highlight={sc} back={() => router.push("/pos/count")} />
    </PosPage>
  );
}
