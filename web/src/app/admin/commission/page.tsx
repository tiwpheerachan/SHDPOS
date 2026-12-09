"use client";
// =====================================================================
// /admin/commission — ค่าคอมมิชชัน (กลุ่มเมนู ยอดขาย) · เริ่มจากแบรนด์ → เจาะ สาขา › คน › สินค้า › บรรทัดบิล (commission-explorer) · แผนทั้งหมด = แท็บรอง
//   แผนตั้งผ่านชีตแม่แบบ (ปุ่ม "ตั้งค่าคอม") · ประวัติ/ย้อนรุ่นอยู่ในแท็บแผนทั้งหมด
//   สิทธิ์: เมนู = commission.view | commission.manage | commission.self (สิทธิ์หลัก หรือเปิดรายแบรนด์ — canAnyOf) · ข้อมูลตัดที่ /api/admin/commission/plans (แบรนด์ ACL · สาขา · ของตัวเอง)
//   commission.self อย่างเดียว = เห็นเฉพาะ "ค่าคอมที่คาดว่าจะได้ของฉัน"
// =====================================================================
import { useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { canAnyBrand } from "@/lib/permissions";
import { MyCommission } from "@/components/admin/commission-plans";
import { CommissionHome } from "@/components/admin/commission-explorer";

export default function CommissionPage() {
  const { L } = useI18n();
  const { employee } = useSession();
  const [plan] = useState(() => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("plan") : null));
  // สิทธิ์หลัก หรือเปิดให้รายแบรนด์ (ตรงกับเมนู + API permAnyBrand) · ข้อมูลตัดรายแบรนด์ที่ API
  const view = canAnyBrand(employee, "commission.view") || canAnyBrand(employee, "commission.manage");
  const self = canAnyBrand(employee, "commission.self");
  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* สิทธิ์รายแบรนด์ (ผู้ตั้งค่าเฉพาะแบรนด์) ตรวจที่เซิร์ฟเวอร์ — ฝั่งหน้าซ่อนเฉพาะคนที่มีแค่ "ของตัวเอง" */}
      {view || !self ? <CommissionHome initialPlan={plan} /> : null}
      {self ? <MyCommission /> : null}
      <p className="sr-only">{L("ค่าคอมมิชชัน", "Commission", "佣金")}</p>
    </div>
  );
}
