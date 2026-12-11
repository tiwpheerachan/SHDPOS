"use client";
// หลังบ้าน › ศูนย์งาน › รอบนับสต๊อก › ตรวจผลนับรายรอบ (0163) — อนุมัติ / สั่งนับซ้ำบางรายการ / ไม่อนุมัติ
import { useParams } from "next/navigation";
import { CountReviewPage } from "@/components/work/count-review";
export default function AdminCountReviewRoute() {
  const { id } = useParams<{ id: string }>();
  return /^[0-9a-f-]{36}$/i.test(id ?? "") ? <CountReviewPage id={id} /> : <p className="p-4 sm:p-6 text-sm text-muted">ไม่พบรอบนับ</p>;
}
