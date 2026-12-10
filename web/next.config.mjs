/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  eslint: { ignoreDuringBuilds: true },
  // ตรวจชนิด (tsc) แยกก่อน push แล้ว — ข้ามตอน build เพื่อลดหน่วยความจำ (Render free มี RAM 512MB · ตัวตรวจชนิดเคยทำ build ล้ม heap OOM)
  typescript: { ignoreBuildErrors: true },
  // instrumentation.ts: วงรอบส่งบิลขาย → OneWarehouse ในโปรเซสเว็บ (Render free ไม่มี background worker)
  experimental: { instrumentationHook: true, cpus: 1, workerThreads: false, webpackBuildWorker: true },
};

export default nextConfig;
