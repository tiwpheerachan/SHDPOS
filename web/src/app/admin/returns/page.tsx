"use client";
// /admin/returns — คืน / เปลี่ยนสินค้า (กลุ่มเมนู ยอดขาย) · สิทธิ์ return.view | return.approve (ตรวจซ้ำที่ /api/admin/returns)
import { ReturnsReport } from "@/components/admin/returns-report";

export default function ReturnsAdminPage() {
  return <ReturnsReport />;
}
