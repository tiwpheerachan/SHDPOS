"use client";
// จุดติดตั้งคู่มือแบบโหลดทีหลัง — เนื้อหาคู่มือทุกบท 3 ภาษา (lib/guide/topics ~2 MB) ไม่ติดไปกับ JS ก้อนแรกของทุกหน้า
//   หน้าโหลด/กดได้ก่อน แล้วคู่มือตามมาเป็นก้อนแยก (แคชในเบราว์เซอร์) · การทำงานของคู่มือเหมือนเดิมทุกอย่าง
import dynamic from "next/dynamic";

export const GuideHost = dynamic(() => import("./guide").then((m) => m.GuideHost), { ssr: false, loading: () => null });

// ระหว่างโหลด = ช่องว่างขนาดเท่าปุ่ม (แถบด้านบนไม่ขยับ)
export const GuideButton = dynamic(() => import("./guide").then((m) => m.GuideButton), {
  ssr: false,
  loading: () => <span aria-hidden className="inline-block h-9 w-9" />,
});
