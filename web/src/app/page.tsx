"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store, LayoutDashboard, Monitor } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { BrandReveal } from "@/components/brand-reveal";
import { VerticalCutReveal } from "@/components/ui/vertical-cut-reveal";
import GlowHorizonFM from "@/components/ui/glow-horizon";

export default function Home() {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const router = useRouter();
  const { employee } = useSession();

  // ต้องยืนยันตัวตนก่อน — ยังไม่ล็อกอิน เด้งไปหน้าล็อกอิน
  useEffect(() => {
    if (!employee) router.replace("/pos");
  }, [employee, router]);

  // รีเฟรชเอฟเฟคโลโก้ + ข้อความทุก 5 วินาที (remount ข้อความให้เล่นใหม่)
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 5000);
    return () => clearInterval(id);
  }, []);

  if (!employee) return null;

  const cards = [
    { href: "/pos/sell", icon: Store, title: t.app.pos, sub: L("ขายสินค้า เปิดกะ รับคืน พิมพ์สลิป", "Sell, open shift, returns, print receipts", "销售、开班、退货、打印小票"), show: true },
    { href: "/admin", icon: LayoutDashboard, title: t.app.admin, sub: L("แดชบอร์ด สต๊อก พนักงาน สิทธิ์ audit", "Dashboard, stock, staff, permissions, audit", "仪表盘、库存、员工、权限、审计"), show: can(employee, "admin.access") },
    { href: "/pos/display", icon: Monitor, title: t.settings.customerDisplay, sub: L("จอฝั่งลูกค้า (เปิดบนจอที่สอง)", "Customer-facing display (open on a second screen)", "顾客显示屏（在第二块屏幕打开）"), show: true },
  ].filter((c) => c.show);

  return (
    <main className="relative min-h-screen flex flex-col overflow-hidden bg-[#050507] text-white">
      <style>{`
        @keyframes shd-wave { 0%,60%,100% { transform: rotate(0deg); } 10% { transform: rotate(14deg); } 20% { transform: rotate(-8deg); } 30% { transform: rotate(14deg); } 40% { transform: rotate(-4deg); } 50% { transform: rotate(10deg); } }
        .shd-wave { display:inline-block; transform-origin:70% 70%; animation: shd-wave 2.5s ease-in-out infinite; }
        @keyframes shd-rise { from { opacity:0; transform: translateY(14px); filter: blur(6px); } to { opacity:1; transform: none; filter: none; } }
        .shd-rise { animation: shd-rise .9s cubic-bezier(.16,1,.3,1) both; }
      `}</style>

      {/* ขอบฟ้าเรืองแสง (ม่วง-คราม ตามธีม) */}
      {/* เวทีกว้างอย่างน้อย 1100px → จอมือถือยังเห็นเป็นเส้นขอบฟ้าโค้งกว้าง ไม่เป็นวงรีแคบ */}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[max(100vw,1100px)]"><GlowHorizonFM variant="top" /></div>
      {/* ไล่เงาให้ข้อความ/ปุ่มอ่านง่าย */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_75%,rgba(5,5,7,0)_0%,rgba(5,5,7,.55)_70%)]" />

      {/* แถบบน: โลโก้ใหญ่ขึ้น */}
      <header className="relative z-20 flex items-center gap-3.5 px-5 sm:px-8 h-24">
        <div className="rounded-2xl p-1 bg-white/10 border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(73,34,229,.35)]">
          <BrandReveal className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl" tileSize={128} loop hold={1} />
        </div>
        <div className="leading-tight">
          <p className="text-[20px] sm:text-[22px] font-bold tracking-tight">SHD POS</p>
          <p className="text-[12px] text-white/55">Command Center</p>
        </div>
      </header>

      {/* เนื้อหากึ่งกลาง */}
      <div className="relative z-10 flex-1 grid place-items-center px-5 sm:px-6 pb-16 pt-8">
        <div className="w-full max-w-4xl text-center">
          <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight inline-flex items-center justify-center gap-3 drop-shadow-[0_4px_30px_rgba(165,88,251,.45)]">
            <VerticalCutReveal key={tick} splitBy="characters" staggerDuration={0.035} staggerFrom="first" transition={{ type: "spring", stiffness: 200, damping: 21 }}>
              {L("ยินดีต้อนรับ", "Welcome", "欢迎光临")}
            </VerticalCutReveal>
            <span className="shd-wave">👋</span>
          </h1>
          <p className="shd-rise text-[15px] sm:text-base text-white/65 mt-4" style={{ animationDelay: ".3s" }}>{L("ระบบขายหน้าร้านหลายสาขา · หลายแบรนด์ · ออฟไลน์ได้", "Multi-branch POS · Multi-brand · Offline-ready", "多门店 POS · 多品牌 · 支持离线")}</p>

          <div className={`grid gap-4 mt-10 text-left ${cards.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 max-w-2xl mx-auto"}`}>
            {cards.map((c, i) => (
              <Link key={c.href} href={c.href} style={{ animationDelay: `${0.5 + i * 0.12}s` }}
                className="shd-rise group relative overflow-hidden rounded-3xl p-5 border border-white/15 bg-white/[0.07] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,.25),0_10px_40px_rgba(0,0,0,.35)] transition-all duration-300 hover:-translate-y-1 hover:bg-white/[0.12] hover:border-white/30 hover:shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_16px_50px_rgba(121,80,216,.45)]">
                {/* แสงสะท้อนกระจก */}
                <span aria-hidden className="pointer-events-none absolute -top-1/2 -left-1/4 h-full w-[150%] rotate-[-8deg] bg-gradient-to-b from-white/20 to-transparent opacity-60 transition-opacity group-hover:opacity-90" />
                <span className="relative grid place-items-center h-11 w-11 rounded-2xl bg-gradient-to-br from-[#A558FB]/80 to-[#4922E5]/80 border border-white/25 shadow-[0_6px_20px_rgba(73,34,229,.5)] mb-4">
                  <c.icon size={21} className="text-white" />
                </span>
                <p className="relative font-semibold text-[15px]">{c.title}</p>
                <p className="relative text-[12.5px] text-white/60 mt-1">{c.sub}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
