"use client";
// ลิงก์แดชบอร์ดรุ่นเก่า (/dashboard#d=<สเปก>) → เปิดในหน้าวิเคราะห์ปัจจุบัน โดยคงสเปกเดิมไว้ (hash ไม่ถึงเซิร์ฟเวอร์ จึงต้องส่งต่อฝั่งเบราว์เซอร์)
import { useEffect } from "react";
import { useL } from "@/lib/i18n/provider";
export default function OldDashboardLink() {
  const L = useL();
  useEffect(() => { window.location.replace(`/admin/insights/classic${window.location.hash}`); }, []);
  return <p className="p-10 text-center text-sm text-muted">{L("กำลังเปิดแดชบอร์ด…", "Opening dashboard…", "正在打开仪表板…")}</p>;
}
