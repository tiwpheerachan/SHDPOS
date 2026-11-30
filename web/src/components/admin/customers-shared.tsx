"use client";
// =====================================================================
// หน้าลูกค้าแบบลิงก์สาธารณะ (/share/page/[token] — report "customers")
//   สด = โหลดจาก /api/share/page?part=… (กดเจาะได้ เห็นเฉพาะตัวเลขรวม) · ภาพนิ่ง = ตัวเลข ณ ตอนแชร์
//   ไม่มีชื่อ/เบอร์ลูกค้า (เซิร์ฟเวอร์เปลี่ยนเป็น "ลูกค้าอันดับ N") · ไม่มีงานติดตาม/รายชื่อโทร
// =====================================================================
import { useMemo, useState } from "react";
import { RefreshCw, ShieldCheck, TrendingUp, Target, Camera, Radio } from "lucide-react";
import { useL } from "@/lib/i18n/provider";
import { CustomerDashboard, type CustOverview } from "@/components/admin/customer-dashboard";
import { CrmInsights } from "@/components/admin/crm-insights";
import { CustomerDrill, type CustSrc, type DrillStart } from "@/components/admin/customer-drill";
import { TipLayer } from "@/components/admin/chart-tip";

type St = { tab?: string; days?: number };
export type CustomersSnapshot = { state?: St; overview?: CustOverview | null; crm?: unknown; at?: string };

export function CustomersShared({ token, name, mode, at, state, snapshot }: { token: string; name: string; mode: "live" | "snapshot"; at?: string | null; state?: St; snapshot?: CustomersSnapshot | null }) {
  const L = useL();
  const st = (mode === "snapshot" ? snapshot?.state : state) ?? {};
  const [tab, setTab] = useState<"dashboard" | "crm">(st.tab === "crm" ? "crm" : "dashboard");
  const [days, setDays] = useState(mode === "snapshot" ? snapshot?.overview?.days ?? 30 : st.days ?? 30);
  const [drill, setDrill] = useState<DrillStart | null>(null);
  const [nonce, setNonce] = useState(0), [note, setNote] = useState("");
  const src: CustSrc = useMemo(() => (part, q) => `/api/share/page?${new URLSearchParams({ token, part, ...q, r: String(nonce) })}`, [token, nonce]);
  const live = mode === "live";
  const onDrill = (s: DrillStart) => { if (live) setDrill(s); else { setNote(L("ลิงก์ภาพนิ่งแสดงตัวเลข ณ ตอนแชร์ — กดเจาะดูได้เฉพาะลิงก์ข้อมูลสด", "Snapshot links can't drill — ask for a live link", "快照链接无法下钻")); setTimeout(() => setNote(""), 3500); } };
  const thAt = at ? new Date(at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1500px] mx-auto p-4 sm:p-6 space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-muted">{L("ลูกค้า · ลิงก์แชร์", "Customers · shared link", "客户 · 分享链接")}</p>
            <h1 className="text-lg font-semibold truncate">{name}</h1>
          </div>
          <span className={`h-8 px-3 rounded-full border text-[12px] inline-flex items-center gap-1.5 ${live ? "border-ok/40 bg-ok/5" : "border-line bg-surface"}`}>
            {live ? <><Radio size={12} className="text-ok" />{L("ข้อมูลสด", "Live data", "实时数据")}</> : <><Camera size={12} />{L(`ภาพนิ่ง ${thAt}`, `Snapshot ${thAt}`, `快照 ${thAt}`)}</>}
          </span>
          {live ? <button onClick={() => setNonce((n) => n + 1)} className="h-8 px-3 rounded-lg border border-line bg-surface text-[12px] inline-flex items-center gap-1.5"><RefreshCw size={12} />{L("รีเฟรช", "Refresh", "刷新")}</button> : null}
        </header>
        <div className="inline-flex rounded-xl bg-surface2 p-0.5 text-[13px]">
          {([["dashboard", TrendingUp, L("ภาพรวม", "Overview", "概览")], ["crm", Target, L("วิเคราะห์ CRM", "CRM insights", "CRM 分析")]] as const).map(([k, I, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`h-9 px-3.5 rounded-[10px] inline-flex items-center gap-1.5 transition ${tab === k ? "bg-surface shadow-sm font-medium" : "text-muted"}`}><I size={14} />{l}</button>
          ))}
        </div>
        {note ? <p className="text-[12px] rounded-lg bg-surface2 px-3 py-2">{note}</p> : null}

        {tab === "dashboard" ? (
          live ? <CustomerDashboard key={`o${nonce}`} L={L} days={days} onDays={setDays} onDrill={onDrill} src={src} publicView />
            : snapshot?.overview ? <CustomerDashboard L={L} days={days} onDays={() => onDrill({ title: "", f: {} })} onDrill={onDrill} preset={snapshot.overview} publicView />
              : <Missing L={L} />
        ) : live ? <CrmInsights key={`c${nonce}`} L={L} onDrill={onDrill} src={src} publicView />
          : snapshot?.crm ? <CrmInsights L={L} onDrill={onDrill} preset={snapshot.crm as never} publicView />
            : <Missing L={L} />}

        <p className="text-[11px] text-muted flex items-center gap-1.5"><ShieldCheck size={12} />{L("ลิงก์อ่านอย่างเดียว · ไม่มีชื่อ/เบอร์ลูกค้า (แสดงเป็นอันดับ) · ไม่มีต้นทุน · ผู้แชร์ปิดลิงก์ได้ทุกเมื่อ", "Read-only · no customer names/phones (shown as ranks) · no cost · the sharer can disable it anytime", "只读 · 不含顾客姓名/电话 · 不含成本")}</p>
      </div>
      <TipLayer />
      {drill ? <CustomerDrill key={JSON.stringify(drill)} L={L} start={drill} src={src} publicView onClose={() => setDrill(null)} /> : null}
    </div>
  );
}

function Missing({ L }: { L: (a: string, b: string, c: string) => string }) {
  return <div className="rounded-[22px] border border-line/70 bg-surface p-8 text-center text-sm text-muted">{L("ส่วนนี้ไม่ได้อยู่ในภาพนิ่ง (ผู้แชร์ยังไม่ได้เปิดแท็บนี้ตอนสร้างลิงก์)", "This part isn't in the snapshot", "快照中不包含此部分")}</div>;
}
