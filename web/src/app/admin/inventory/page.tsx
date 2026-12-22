"use client";
// =====================================================================
// สต๊อกสินค้า (หลังบ้าน)
//   แท็บ: ภาพรวม · รายสาขา · สินค้า & SN (รายสินค้า → รายสาขา + SN ทุกตัว) · สมุดเข้า-ออก · คำแนะนำ
// =====================================================================
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Boxes } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { listBranches } from "@/lib/data/repo";
import type { Branch } from "@/lib/types";
import { StockTabs } from "@/components/admin/stock-insights";

// หน้าสต๊อก — จำแท็บใน URL (?tab=) · ?tab=serials (ลิงก์เดิม) = สินค้า & SN
export default function Page() { return <Suspense><AdminInventoryPage /></Suspense>; }
function AdminInventoryPage() {
  const sp = useSearchParams();
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const [tab, setTabS] = useState("overview");
  const [branches, setBranches] = useState<Branch[]>([]);
  useEffect(() => { const t = sp.get("tab"); if (t && ["overview", "branches", "products", "ledger", "advice", "serials"].includes(t)) setTabS(t === "serials" ? "products" : t); }, [sp]);
  useEffect(() => {
    void listBranches().then((bs) => setBranches([...new Map(bs.map((b) => [b.code, b])).values()].sort((a, b) => a.code.localeCompare(b.code)))); }, []);
  const setTab = (t: string) => { setTabS(t); try { const u = new URL(window.location.href); u.searchParams.set("tab", t); window.history.replaceState(null, "", u.toString()); } catch { /* ไม่มี URL */ } };
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div>
        <h1 className="text-xl font-semibold flex items-center gap-2"><Boxes size={19} className="text-muted" />{L("สต๊อกสินค้า", "Stock", "库存")}</h1>
        <p className="text-[12.5px] text-muted mt-0.5">{L("ยอดคงเหลือ เข้า-ออก และสืบย้อนได้ทุกชิ้น ว่าเข้า/ออกเมื่อไร เพราะอะไร ใครทำ — ภาพรวม รายสาขา รายสินค้า", "On-hand, in/out and a full trail of when, why and who — overall, by branch, by product", "库存、进出及完整追溯")}</p>
      </div>
      <StockTabs tab={tab} setTab={setTab} branches={branches.map((b) => ({ id: b.id, code: b.code, name: b.name, name_th: b.name_th ?? null }))} />
    </div>
  );
}

