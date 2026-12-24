import { tr } from "@/lib/i18n/tr";

/** ป้ายแหล่งข้อมูล: POS = ขายในระบบนี้ · Lark = ระบบเดิม (ดึงจาก Dataverse) */
export function SourceTag({ source }: { source: "pos" | "lark" }) {
  return source === "lark"
    ? <span title={tr("ข้อมูลจากระบบเดิม (Lark) ผ่าน Dataverse", "From the legacy system (Lark) via Dataverse", "来自旧系统 (Lark)")} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10px] font-semibold tracking-wide border border-[#C9B37E] text-[#7A5E22] bg-[#FBF6EA] dark:bg-[#2C2619] dark:text-[#E2C98F] dark:border-[#6B5A30]" translate="no">Lark</span>
    : <span title={tr("ขายในระบบ SHD POS", "Sold in SHD POS", "在 SHD POS 销售")} className="inline-flex items-center h-[18px] px-1.5 rounded text-[10px] font-semibold tracking-wide border border-line text-ink bg-surface2" translate="no">POS</span>;
}
