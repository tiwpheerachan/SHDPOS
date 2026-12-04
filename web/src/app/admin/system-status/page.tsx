"use client";
// =====================================================================
// เชื่อมระบบ › สถานะการเชื่อมต่อ — ระบบราคาเชื่อมไปไหนบ้าง ทำงานไหม + ประวัติการดึงข้อมูล (คลังกลาง Dataverse · ยอดขาย Lark)
//   ทุกจุดมีไฟสถานะจากข้อมูลจริง · รอบที่ล้มเหลวบอกสาเหตุเป็นภาษาคน · ดึงคลังกลางใหม่ได้จากหน้านี้
// =====================================================================
import { useState } from "react";
import { Activity, Database, ReceiptText, RefreshCw, Loader2, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { formatInt } from "@/lib/money";
import { PricingFlowMap, useOverview } from "@/components/admin/pricing-overview";

type Run = { id: string; kind: string; status: string; error: string | null; started_at: string; finished_at: string | null; skus?: number | null; products?: number | null; fetched?: number | null; upserted?: number | null; date_from?: string | null; date_to?: string | null };

export default function SystemStatusPage() {
  const { L, locale } = useI18n();
  const toast = useToast();
  const [tick, setTick] = useState(0), [busy, setBusy] = useState(false);
  const { d, err } = useOverview(tick);
  const runs = (d as unknown as { sync_runs?: { catalog: Run[]; legacy: Run[] } } | null)?.sync_runs;
  const dt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const dur = (r: Run) => (r.finished_at ? `${Math.max(1, Math.round((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 1000))} ${L("วิ", "s", "秒")}` : L("กำลังทำ", "running", "进行中"));
  // แปลสาเหตุที่ล้มเหลวเป็นภาษาคน
  const explain = (e: string) => /statement timeout/i.test(e) ? L("ฐานข้อมูลทำงานเกินเวลาที่กำหนด (8 วินาที) — ขั้นจับคู่สินค้า POS กับคลังกลางช้าเกินหลังสินค้าเพิ่มเป็นหลายพันตัว · แก้แล้ว 3 ธ.ค. (เร็วขึ้นเหลือไม่ถึง 1 วินาที)", "Database step exceeded its 8-second limit while matching POS products — fixed on 3 Dec (now under 1 s)", "数据库超时 — 已于 12 月 3 日修复")
    : /401|403|unauthor|forbidden|api key/i.test(e) ? L("คีย์ Dataverse ไม่ถูกต้องหรือหมดอายุ — ตรวจ DATAVERSE_API_KEY", "Dataverse key invalid/expired — check DATAVERSE_API_KEY", "Dataverse 密钥无效")
    : /fetch failed|ECONN|ETIMEDOUT|network|5\d\d/i.test(e) ? L("ติดต่อ Dataverse ไม่ได้ชั่วคราว — รอบถัดไปจะลองใหม่เอง", "Couldn't reach Dataverse — will retry next run", "无法连接 Dataverse")
    : L("ข้อผิดพลาดอื่น — ดูข้อความต้นฉบับ", "Other error — see raw message", "其他错误");
  const syncNow = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/dataverse/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync" }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: L(`ดึงคลังกลางสำเร็จ ${formatInt(j.skus)} SKU`, `Catalog synced: ${formatInt(j.skus)} SKUs`, `目录已同步 ${formatInt(j.skus)}`) });
    } catch (e) { toast.push({ tone: "danger", title: L("ดึงคลังกลางไม่สำเร็จ", "Catalog sync failed", "同步失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); setTick((x) => x + 1); }
  };
  const RunTable = ({ title, icon, rows, kind }: { title: string; icon: React.ReactNode; rows: Run[]; kind: "catalog" | "legacy" }) => {
    const last = rows[0], ok = last?.status === "ok", fails = rows.filter((r) => r.status === "error").length;
    return (
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white">
          {icon}<p className="text-[13px] font-semibold mr-auto">{title}</p>
          {last ? <span className={`text-[11px] px-2 py-0.5 rounded-full ${ok ? "bg-ok/90" : last.status === "error" ? "bg-danger/90" : "bg-white/20"}`}>{ok ? L("ล่าสุดสำเร็จ", "Last run OK", "最近成功") : last.status === "error" ? L("ล่าสุดล้มเหลว", "Last run failed", "最近失败") : last.status}</span> : null}
          {fails ? <span className="text-[11px] text-white/80">{L(`ล้มเหลว ${fails} จาก ${rows.length} รอบล่าสุด`, `${fails} of last ${rows.length} failed`, `最近 ${rows.length} 次失败 ${fails}`)}</span> : null}
          {kind === "catalog" ? <button data-guide="sys-status-sync" onClick={() => void syncNow()} disabled={busy} className="h-8 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-[12px] inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}{L("ดึงใหม่ตอนนี้", "Sync now", "立即同步")}</button> : null}
        </div>
        <div className="divide-y divide-line/70">
          {rows.map((r) => (
            <div key={r.id} className="px-4 py-2 grid grid-cols-[22px_minmax(0,1fr)] sm:grid-cols-[22px_170px_90px_80px_minmax(0,1fr)] gap-x-3 gap-y-0.5 items-start text-[12px]">
              {r.status === "ok" ? <CheckCircle2 size={15} className="text-ok mt-0.5" /> : r.status === "error" ? <XCircle size={15} className="text-danger mt-0.5" /> : <Clock size={15} className="text-muted mt-0.5" />}
              <span className="tnum">{dt(r.started_at)}</span>
              <span className="text-muted">{r.kind === "manual" ? L("สั่งเอง", "manual", "手动") : r.kind === "auto" ? L("อัตโนมัติ", "automatic", "自动") : r.kind}</span>
              <span className="text-muted tnum">{dur(r)}</span>
              <span className="min-w-0 col-span-2 sm:col-span-1">
                {r.status === "error" && r.error ? <><span className="block text-danger">{explain(r.error)}</span><span className="block text-[11px] text-muted font-mono truncate" title={r.error}>{r.error}</span></>
                  : kind === "catalog" ? <span className="text-muted">{L(`${formatInt(r.skus ?? 0)} SKU · ${formatInt(r.products ?? 0)} สินค้า`, `${formatInt(r.skus ?? 0)} SKUs · ${formatInt(r.products ?? 0)} products`, `${formatInt(r.skus ?? 0)} SKU`)}</span>
                  : <span className="text-muted">{r.date_from ? `${r.date_from} – ${r.date_to ?? ""} · ` : ""}{L(`ดึง ${formatInt(r.fetched ?? 0)} · บันทึก ${formatInt(r.upserted ?? 0)}`, `${formatInt(r.fetched ?? 0)} fetched · ${formatInt(r.upserted ?? 0)} saved`, `获取 ${formatInt(r.fetched ?? 0)}`)}</span>}
              </span>
            </div>))}
          {!rows.length ? <p className="px-4 py-6 text-center text-[12px] text-muted">{L("ยังไม่เคยดึง", "No runs yet", "暂无记录")}</p> : null}
        </div>
      </section>
    );
  };
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div>
        <h1 className="text-lg font-semibold flex items-center gap-2"><Activity size={19} className="text-muted" />{L("สถานะการเชื่อมต่อ", "Connection status", "连接状态")}</h1>
        <p className="text-[12.5px] text-muted mt-0.5">{L("ข้อมูลไหลจากไหนไปไหน แต่ละจุดทำงานไหม และการดึงข้อมูลรอบล่าสุดสำเร็จหรือล้มเหลวเพราะอะไร", "Where data flows, whether each part works, and why the latest syncs succeeded or failed", "数据流向、各环节状态与同步结果")}</p>
      </div>
      {err ? <p className="text-sm text-danger">{err}</p> : null}
      <PricingFlowMap d={d} onReload={() => setTick((x) => x + 1)} defaultOpen />
      <div data-guide="sys-status-runs" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <RunTable title={L("ดึงแคตตาล็อกคลังกลาง (Dataverse) · ทุก 6 ชม.", "Central catalog sync (Dataverse) · every 6 h", "中央目录同步 · 每 6 小时")} icon={<Database size={15} />} rows={runs?.catalog ?? []} kind="catalog" />
        <RunTable title={L("ดึงยอดขายระบบเดิม (Lark) · ทุก 15 นาที", "Legacy sales sync (Lark) · every 15 min", "旧系统销售同步 · 每 15 分钟")} icon={<ReceiptText size={15} />} rows={runs?.legacy ?? []} kind="legacy" />
      </div>
    </div>
  );
}
