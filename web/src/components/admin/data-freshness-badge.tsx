"use client";
// ป้ายความสดของข้อมูล (มาตรฐานหน้ารายงาน ข้อ 9) — POS บิลล่าสุด · Lark ถึงวันที่ · เตือนเมื่อ Lark ค้างเกิน 2 วัน · รายละเอียดเมื่อชี้
//   ใช้ /api/admin/data-freshness (สิทธิ์ sales.view) · โหมดสาธิตไม่แสดง
import { useEffect, useState } from "react";
import { Database } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { isLiveMode } from "@/lib/supabase/client";

type Fresh = { lark: { last_sale_date: string | null; pulled_at: string | null; last_error: string | null }; pos: { last_order_at: string | null }; now: string };

export function DataFreshnessBadge({ nonce = 0, guide }: { nonce?: number; guide?: string }) {
  const { L } = useI18n();
  const [f, setF] = useState<Fresh | null>(null);
  useEffect(() => {
    if (!isLiveMode()) return;
    let alive = true;
    void fetch("/api/admin/data-freshness", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (alive && j) setF(j); }).catch(() => {});
    return () => { alive = false; };
  }, [nonce]);
  if (!f) return null;
  const ago = (iso: string | null) => {
    if (!iso) return "—";
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 60 ? L(`${m} นาทีที่แล้ว`, `${m}m ago`, `${m} 分钟前`) : m < 1440 ? L(`${Math.round(m / 60)} ชม.ที่แล้ว`, `${Math.round(m / 60)}h ago`, `${Math.round(m / 60)} 小时前`) : L(`${Math.round(m / 1440)} วันที่แล้ว`, `${Math.round(m / 1440)}d ago`, `${Math.round(m / 1440)} 天前`);
  };
  const lag = f.lark.last_sale_date ? Math.floor((Date.now() - Date.parse(`${f.lark.last_sale_date}T23:59:59+07:00`)) / 86400_000) : null;
  const stale = lag != null && lag > 2;
  return (
    <span data-guide={guide} className="inline-flex items-center gap-1.5 text-[11.5px]">
      <span className="h-8 px-2.5 rounded-full bg-surface border border-line inline-flex items-center gap-1.5" title={L("บิล POS ล่าสุด", "Last POS bill", "最新 POS 单据")}>
        <span className="w-1.5 h-1.5 rounded-full bg-ok" />POS <span className="text-muted">{ago(f.pos.last_order_at)}</span>
      </span>
      <span className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1.5 border ${stale ? "bg-warn/10 border-warn/30" : "bg-surface border-line"}`}
        title={[L(`ดึงล่าสุด ${ago(f.lark.pulled_at)}`, `Pulled ${ago(f.lark.pulled_at)}`, `最近拉取 ${ago(f.lark.pulled_at)}`), stale ? L(`ยอด Lark ขาด ${lag} วัน — ตัวเลขช่วงล่าสุดยังไม่ครบ`, `Lark is ${lag} days behind — recent figures incomplete`, `Lark 落后 ${lag} 天`) : "", f.lark.last_error ?? ""].filter(Boolean).join("\n")}>
        <Database size={12} className="text-muted" />Lark <span className="text-muted">{L("ถึง", "thru", "至")} {f.lark.last_sale_date ?? "—"}</span>
      </span>
    </span>
  );
}
