import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

/** @type {(phase: string) => import('next').NextConfig} */
export default function nextConfig(phase) {
  const building = phase === PHASE_PRODUCTION_BUILD;
  // ไลบรารีฝั่งเซิร์ฟเวอร์ที่ไม่ต้องคอมไพล์รวม (โหลดจาก node_modules ตอนใช้) — ตอน dev ลดคำเตือนที่ Turbopack ประมวลซ้ำจน CPU 100%
  const shared = { instrumentationHook: true, serverComponentsExternalPackages: ["exceljs"] };
  return {
    reactStrictMode: true,
    distDir: process.env.NEXT_BUILD_DIR || ".next",
    eslint: { ignoreDuringBuilds: true },
    // ตรวจชนิด (tsc) แยกก่อน push แล้ว — ข้ามตอน build เพื่อลดหน่วยความจำ (Render free มี RAM 512MB · ตัวตรวจชนิดเคยทำ build ล้ม heap OOM)
    typescript: { ignoreBuildErrors: true },
    // instrumentation.ts: วงรอบส่งบิลขาย → OneWarehouse ในโปรเซสเว็บ (Render free ไม่มี background worker)
    // จำกัด CPU/worker เฉพาะตอน build (Render RAM น้อย) — ตอน dev ในเครื่องให้ใช้ CPU เต็มที่ คอมไพล์หน้าเร็วขึ้น
    experimental: building
      ? { ...shared, cpus: 1, workerThreads: false, webpackBuildWorker: true }
      : shared,
  };
}
