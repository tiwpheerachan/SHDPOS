"use client";
// หลังบ้าน › รอบนับสต๊อก › สรุปผลนับรายวันของสาขา (0164) — ไปตรวจ/อนุมัติรายรอบ · แชร์เพื่ออนุมัติ · AI สรุป
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CountDaySummary } from "@/components/work/count-days";
export default function AdminCountDayRoute() {
  const { branch, date } = useParams<{ branch: string; date: string }>();
  const router = useRouter();
  // ?sc=<เลขรอบ> จากการค้นหาในตารางรายวัน → ไฮไลต์รอบนั้น
  const [sc, setSc] = useState<string | null>(null);
  useEffect(() => { setSc(new URLSearchParams(window.location.search).get("sc")); }, []);
  if (!/^[0-9a-f-]{36}$/i.test(branch ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return <p className="p-4 sm:p-6 text-sm text-muted">ไม่พบข้อมูล</p>;
  return <CountDaySummary mode="admin" branchId={branch} date={date} highlight={sc} back={() => router.push("/admin/work?view=counts&sub=days")} />;
}
