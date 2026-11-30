"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { AdminShell } from "@/components/admin/shell";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { useL } from "@/lib/i18n/provider";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { employee } = useSession();
  const L = useL();

  useEffect(() => {
    if (!employee) router.replace("/pos");
  }, [employee, router]);

  if (!employee) return null;
  // สิทธิ์ "เข้าหลังบ้าน" (admin.access) — ปิด = ใช้ได้แค่หน้าขาย (API ข้อมูลหลังบ้านตรวจสิทธิ์รายข้ออีกชั้น)
  if (!can(employee, "admin.access")) {
    return (
      <div className="min-h-screen grid place-items-center bg-bg p-6">
        <div className="max-w-sm w-full rounded-[22px] border border-line bg-surface p-8 text-center">
          <ShieldOff size={30} className="mx-auto text-muted" />
          <p className="mt-3 font-semibold">{L("บัญชีนี้ไม่มีสิทธิ์เข้าหลังบ้าน", "This account has no back-office access", "此账号无后台权限")}</p>
          <p className="text-xs text-muted mt-1">{L("ใช้งานได้เฉพาะหน้าขาย — ติดต่อผู้ดูแลถ้าต้องการสิทธิ์เพิ่ม", "Store (POS) only — ask an admin for more access", "仅可使用收银页")}</p>
          <Link href="/pos" className="mt-5 inline-flex h-10 px-5 items-center rounded-xl bg-brand text-brandInk text-sm">{L("ไปหน้าขาย", "Go to POS", "前往收银")}</Link>
        </div>
      </div>
    );
  }
  return <AdminShell>{children}</AdminShell>;
}
