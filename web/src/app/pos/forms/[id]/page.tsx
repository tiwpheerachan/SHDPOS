"use client";
// งานประเมินสาขา 1 งาน (0181) — ลิงก์ที่ส่งในแชท/คัดลอกเปิดที่หน้านี้ · สิทธิ์และสาขาตรวจที่ /api/forms
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormRunView } from "@/components/forms/form-run";
import { useL } from "@/lib/i18n/provider";

export default function Page({ params }: { params: { id: string } }) {
  const router = useRouter(), L = useL();
  return (
    <div className="h-full overflow-y-auto"><div className="max-w-[1080px] mx-auto p-4 sm:p-6 space-y-3">
      <button type="button" onClick={() => router.push("/pos/work?view=jobs")} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink h-9"><ArrowLeft size={15} />{L("งานสาขา", "Store tasks", "门店任务")}</button>
      <FormRunView id={params.id} page />
    </div></div>
  );
}
