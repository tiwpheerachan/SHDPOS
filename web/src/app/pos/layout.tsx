"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useSession } from "@/lib/store/session";
import { Store } from "lucide-react";
import { PosTopBar } from "@/components/pos/top-bar";
import { PresenceBeacon } from "@/components/admin/online-presence";
import { useL } from "@/lib/i18n/provider";

// หน้าที่ต้องเลือกสาขาก่อนถึงจะมีข้อมูล (หน้าขายมีตัวเลือกสาขาของตัวเองแล้ว)
const NEEDS_BRANCH = ["/pos/pickups", "/pos/stock", "/pos/receive", "/pos/adjust", "/pos/count"];

export default function PosLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { employee, branchId } = useSession();
  const L = useL();
  const needBranch = !branchId && NEEDS_BRANCH.some((p) => pathname === p || pathname.startsWith(p + "/"));

  const isLogin = pathname === "/pos";
  const isDisplay = pathname === "/pos/display";

  useEffect(() => {
    if (!isLogin && !isDisplay && !employee) router.replace("/pos");
  }, [employee, isLogin, isDisplay, router]);

  if (isDisplay) return <>{children}</>;

  // ยังไม่ล็อกอิน + ไม่ใช่หน้า login → ไม่ render เนื้อหาเลย (กัน flash ก่อนเด้งไป /pos)
  if (!isLogin && !employee) return null;

  return (
    <div className="min-h-screen flex flex-col">
      {!isLogin && employee ? <PosTopBar /> : null}
      {/* ใครกำลังดูหน้านี้ — ส่งสัญญาณเฉพาะผู้ที่มีบัญชี SSO (พนักงาน PIN อย่างเดียว = หยุดเงียบ ๆ) */}
      {!isLogin && employee ? <Suspense fallback={null}><PresenceBeacon /></Suspense> : null}
      <main className="flex-1 min-h-0">{needBranch ? (
        <div className="p-4 sm:p-6"><div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <Store size={26} className="mx-auto text-muted" />
          <p className="mt-3 text-[15px] font-semibold">{L("เลือกสาขาก่อน", "Choose a branch first", "请先选择门店")}</p>
          <p className="mt-1 text-[13px] text-muted">{L("กดปุ่มสาขาที่แถบด้านบน แล้วหน้านี้จะแสดงข้อมูลของสาขานั้น", "Use the branch button in the top bar — this page then shows that branch's data", "点击顶部门店按钮，本页将显示该门店数据")}</p>
        </div></div>
      ) : children}</main>
    </div>
  );
}
