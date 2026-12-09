"use client";
// ลูกแก้ว AI (WebGL/ogl) แบบโหลดทีหลัง — ไม่ให้ไลบรารี WebGL ติดไปกับทุกหน้า (เช่น command palette ที่อยู่ทุกหน้า)
//   ระหว่างโหลด = วงกลมไล่สีโทนแบรนด์ ขนาดเท่ากัน (ไม่กระตุก layout)
import dynamic from "next/dynamic";

export const VoicePoweredOrb = dynamic(() => import("./voice-powered-orb").then((m) => m.VoicePoweredOrb), {
  ssr: false,
  loading: () => <span aria-hidden className="block h-full w-full rounded-full bg-gradient-to-br from-brand/50 to-brand/15" />,
});
