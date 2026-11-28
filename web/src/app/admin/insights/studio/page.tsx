"use client";
// ลิงก์เก่า /admin/insights/studio → รวมเป็นหน้าผู้ช่วย AI หลัก (/admin/insights) แล้ว
import { useEffect } from "react";
export default function StudioRedirect() {
  useEffect(() => { window.location.replace(`/admin/insights${window.location.search}`); }, []);
  return null;
}
