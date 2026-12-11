"use client";
// =====================================================================
// ลิงก์สาธารณะของผลรอบนับ (0146) — ไม่ต้องล็อกอิน · ดูอย่างเดียว · ดาวน์โหลด Excel ได้
//   สาขา · ตารางนับ · เวลา · ผู้นับ · รายสินค้า (ระบบ/นับได้/ต่าง/SN) · รูปหลักฐาน (signed URL 15 นาที) · สาเหตุที่เป็นไปได้ (AI)
//   ไม่มีต้นทุน/มูลค่า ฿ · ไม่มีข้อมูลลูกค้า (ตัดที่ /api/share/count)
// =====================================================================
import { useEffect, useState } from "react";
import { ClipboardCheck, Download, Loader2, RefreshCw, ShieldCheck, Camera } from "lucide-react";
import { downloadExcel } from "@/lib/export";
import type { PublicCount, PublicCountLine } from "@/lib/server/count-share";
import { CountAiPanel } from "@/components/work/count-ai-panel";
import { useCountText, bdate, hm } from "@/components/work/count-shared";
import { CountDaySummary } from "@/components/work/count-days";
import type { DaySummary } from "@/lib/server/count-days";
import type { ApprovalGate } from "@/lib/count-approval";

type Payload = { mode: "live" | "snapshot"; snapshot_at?: string; data: PublicCount };
// ลิงก์สรุปรายวัน (0164): ดูได้ทุกคน · ปุ่มอนุมัติเฉพาะหัวหน้าที่ล็อกอินและผ่านด่าน (gates) — เซิร์ฟเวอร์ตรวจซ้ำตอนกด
type DayPayload = { kind: "day"; data: DaySummary; gates: Record<string, ApprovalGate>; viewer: { signed_in: boolean; can_approve_any: boolean } };

export default function SharedCount({ params }: { params: { token: string } }) {
  const { L, fmtDT, dayLabel, kindText } = useCountText();
  const [p, setP] = useState<Payload | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [onlyDiff, setOnlyDiff] = useState(false);
  const [day, setDay] = useState<DayPayload | null>(null);
  const load = async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/share/count?token=${encodeURIComponent(params.token)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); else if (j.kind === "day") { setDay(j); setErr(""); } else { setP(j); setErr(""); }
    } catch { setErr(L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); } finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, [params.token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="card p-8 text-center max-w-sm"><ClipboardCheck size={28} className="mx-auto text-muted" /><p className="mt-3 font-semibold">{err}</p><p className="text-xs text-muted mt-1">{L("ขอลิงก์ใหม่จากผู้แชร์", "Ask the sharer for a new link", "请向分享者索取新链接")}</p></div></div>;
  if (day) return (
    <div className="min-h-screen bg-bg">
      <div className="px-4 sm:px-6 pt-4 flex items-center gap-2 text-[12px] text-muted"><ShieldCheck size={14} />{day.viewer.can_approve_any ? L("คุณมีสิทธิ์อนุมัติรอบที่รออนุมัติในหน้านี้", "You can approve the counts awaiting review here", "您可审批本页待审批的盘点") : L("ลิงก์แชร์ — ดูอย่างเดียว · หัวหน้าที่มีสิทธิ์อนุมัติต้องเข้าสู่ระบบ", "Shared link — view only · authorised supervisors must sign in to approve", "分享链接 — 仅查看")}</div>
      <CountDaySummary mode="public" branchId={day.data.branch.id} date={day.data.day} initial={day.data} gates={day.gates} onReload={load} />
    </div>
  );
  if (!p) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  const d = p.data, r = d.run, s = d.session;
  const AI = new Map((d.ai?.products ?? []).map((x) => [x.sku ?? "", x]));
  const rows = d.lines.filter((l) => !onlyDiff || (l.diff ?? 0) !== 0);
  const n = (v: number | null) => (v == null ? "—" : v.toLocaleString("th-TH", { maximumFractionDigits: 2 }));
  const sign = (v: number | null) => (v == null ? "—" : v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : "0");
  const cause = (l: PublicCountLine) => { const a = AI.get(l.sku ?? ""); return a ? `${L(a.cause[0], a.cause[1], a.cause[2])} (${Math.round(a.likelihood * 100)}%)` : ""; };
  const title = `${r.branch_name} · ${r.plan_name} · ${dayLabel(bdate(r.starts_at))}`;
  const download = () => downloadExcel(`count-${s?.count_no ?? r.run_date}`, [
    { key: "sku", label: "SKU", map: (l: PublicCountLine) => l.sku ?? "" },
    { key: "name", label: L("สินค้า", "Product", "商品"), map: (l: PublicCountLine) => l.name ?? "" },
    { key: "sys", label: L("ระบบ", "System", "系统"), map: (l: PublicCountLine) => l.sys ?? "" },
    { key: "counted", label: L("นับได้", "Counted", "实盘"), map: (l: PublicCountLine) => (l.skipped ? L("ข้าม", "skipped", "跳过") : l.counted ?? "") },
    { key: "diff", label: L("ต่าง (ชิ้น)", "Diff (qty)", "差异（件）"), map: (l: PublicCountLine) => l.diff ?? "" },
    { key: "by", label: L("ผู้นับ", "Counted by", "盘点人"), map: (l: PublicCountLine) => l.by ?? "" },
    { key: "at", label: L("เวลา", "Time", "时间"), map: (l: PublicCountLine) => (l.at ? fmtDT(l.at) : "") },
    { key: "sn", label: "SN", map: (l: PublicCountLine) => (l.sn ? `${l.sn.match}/${l.sn.missing}/${l.sn.sold}/${l.sn.other}` : "") },
    { key: "cause", label: L("สาเหตุที่เป็นไปได้", "Possible cause", "可能原因"), map: cause },
  ], rows, `${title}${d.ai ? ` — ${L(d.ai.summary[0], d.ai.summary[1], d.ai.summary[2])}` : ""}`);
  const fact = (k: string, v: React.ReactNode) => <div className="min-w-0"><p className="text-[11px] text-muted">{k}</p><p className="text-[13px] font-medium truncate">{v}</p></div>;

  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1200px] mx-auto p-4 sm:p-6 space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-brand/12 text-brand grid place-items-center"><ClipboardCheck size={20} /></span>
          <div className="min-w-0 mr-auto">
            <h1 className="text-lg font-semibold truncate" translate="no">{r.branch_name}</h1>
            <p className="text-[12px] text-muted">{r.plan_name} · {dayLabel(bdate(r.starts_at))} {hm(r.starts_at)}–{hm(r.due_at)} · {p.mode === "snapshot" ? L(`ภาพนิ่ง ณ ${fmtDT(p.snapshot_at ?? null)}`, `Snapshot ${fmtDT(p.snapshot_at ?? null)}`, `快照 ${fmtDT(p.snapshot_at ?? null)}`) : L("ข้อมูลสด", "Live", "实时")}</p>
          </div>
          {p.mode === "live" ? <button onClick={() => void load()} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}{L("รีเฟรช", "Refresh", "刷新")}</button> : null}
          <button onClick={download} className="h-9 px-3 rounded-xl bg-brand text-brandInk text-[12.5px] inline-flex items-center gap-1.5"><Download size={14} />{L("ดาวน์โหลด Excel", "Download Excel", "下载 Excel")}</button>
        </header>
        <div className="rounded-2xl border border-line bg-surface p-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {fact(L("แบบนับ", "Type", "类型"), kindText(r.kind))}
          {fact(L("เลขที่รอบนับ", "Count no.", "盘点单号"), s?.count_no ?? "—")}
          {fact(L("ผู้เริ่มนับ", "Started by", "开始人"), r.claimed_by_name ? `${r.claimed_by_name} · ${fmtDT(r.claimed_at)}` : "—")}
          {fact(L("ผู้นับ", "Counters", "盘点人"), d.counters.join(", ") || "—")}
          {fact(L("ส่งตรวจ", "Submitted", "提交"), s?.submitted_at ? `${s.submitted_by_name ?? ""} · ${fmtDT(s.submitted_at)}` : "—")}
          {fact(L("อนุมัติ", "Approved", "审批"), s?.approved_at ? `${s.approved_by_name ?? ""} · ${fmtDT(s.approved_at)}` : "—")}
          {fact(L("ผลต่าง", "Variance", "差异"), d.diff ? (d.diff.lines ? L(`ต่าง ${d.diff.lines} รายการ −${d.diff.minus} +${d.diff.plus}`, `${d.diff.lines} lines −${d.diff.minus} +${d.diff.plus}`, `差异 ${d.diff.lines} 项 −${d.diff.minus} +${d.diff.plus}`) : L("ตรงครบ", "All match", "全部一致")) : "—")}
          {fact(L("ตรงเวลาไหม", "On time", "是否准时"), r.late ? L("ช้า", "Late", "迟") : L("ตรงเวลา", "On time", "准时"))}
        </div>
        {d.hidden ? <p className="rounded-xl border border-info/30 bg-info/[0.06] px-3 py-2 text-[12.5px]">{L("ยังนับไม่เสร็จ — ยอดระบบและผลต่างจะแสดงหลังส่งตรวจ", "Counting in progress — system qty and variance show after submission", "盘点进行中 — 提交后显示系统数与差异")}</p> : null}
        {d.ai ? <CountAiPanel ai={d.ai} canRun={false} busy={false} mode="public" readOnly /> : null}
        {d.photos.length ? (
          <section className="space-y-1.5">
            <p className="text-[12.5px] font-medium flex items-center gap-1.5"><Camera size={14} />{L(`รูปหลักฐาน (${d.photos.length})`, `Photo evidence (${d.photos.length})`, `照片证据（${d.photos.length}）`)}</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {d.photos.map((ph) => (
                <a key={ph.id} href={ph.url ?? undefined} target="_blank" rel="noreferrer" className="shrink-0 w-28">
                  {ph.url ? <img src={ph.url} alt={ph.product_name ?? ""} className="w-28 h-28 object-cover rounded-xl border border-line" /> : <span className="w-28 h-28 rounded-xl border border-line grid place-items-center text-muted"><Camera size={18} /></span>}
                  <span className="block text-[10.5px] text-muted truncate mt-0.5">{ph.sku ?? L("ทั้งรอบ", "Whole round", "整轮")} · {ph.taken_by_name ?? ""} {hm(ph.taken_at)}</span>
                </a>
              ))}
            </div>
          </section>
        ) : null}
        <div className="flex items-center gap-2">
          <label className="text-[12px] inline-flex items-center gap-1.5"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />{L("เฉพาะที่ต่าง", "Differences only", "仅差异")}</label>
          <span className="ml-auto text-[11.5px] text-muted inline-flex items-center gap-1"><ShieldCheck size={13} />{L("ดูอย่างเดียว · ไม่แสดงต้นทุน/มูลค่า", "View only · no cost or value", "只读 · 不显示成本/金额")}</span>
        </div>
        <div className="rounded-2xl border border-line bg-surface overflow-auto max-h-[70vh]">
          <table className="w-full text-[12.5px] min-w-[720px]">
            <thead className="bg-surface2 sticky top-0 text-[11.5px] text-muted">
              <tr>
                <th className="text-left font-medium px-2.5 py-2">SKU</th><th className="text-left font-medium px-2.5 py-2">{L("สินค้า", "Product", "商品")}</th>
                <th className="text-right font-medium px-2.5 py-2">{L("ระบบ", "System", "系统")}</th><th className="text-right font-medium px-2.5 py-2">{L("นับได้", "Counted", "实盘")}</th>
                <th className="text-right font-medium px-2.5 py-2">{L("ต่าง", "Diff", "差异")}</th><th className="text-left font-medium px-2.5 py-2">{L("ผู้นับ · เวลา", "By · time", "盘点人 · 时间")}</th>
                <th className="text-left font-medium px-2.5 py-2">SN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {rows.map((l, i) => (
                <tr key={`${l.sku}-${i}`} className={(l.diff ?? 0) !== 0 ? "bg-warn/[0.05]" : ""}>
                  <td className="px-2.5 py-1.5 font-mono text-[11.5px]" translate="no">{l.sku}</td>
                  <td className="px-2.5 py-1.5 max-w-[280px]"><span className="block truncate" title={l.name ?? ""}>{l.name}</span>{cause(l) ? <span className="block text-[11px] text-brand truncate" title={cause(l)}>{cause(l)}</span> : null}</td>
                  <td className="px-2.5 py-1.5 text-right tnum">{n(l.sys)}</td>
                  <td className="px-2.5 py-1.5 text-right tnum font-semibold">{l.skipped ? <span className="text-muted font-normal">{L("ข้าม", "skip", "跳过")}</span> : n(l.counted)}</td>
                  <td className={`px-2.5 py-1.5 text-right tnum ${(l.diff ?? 0) < 0 ? "text-danger font-semibold" : (l.diff ?? 0) > 0 ? "text-warn font-semibold" : "text-muted"}`}>{sign(l.diff)}</td>
                  <td className="px-2.5 py-1.5 text-[11.5px] whitespace-nowrap">{l.by ?? "—"}{l.at ? <span className="text-muted"> · {fmtDT(l.at)}</span> : null}</td>
                  <td className="px-2.5 py-1.5 text-[11.5px] whitespace-nowrap">{l.sn ? `${l.sn.match}/${l.sn.missing}/${l.sn.sold}/${l.sn.other}` : "—"}</td>
                </tr>
              ))}
              {!rows.length ? <tr><td colSpan={7} className="px-3 py-6 text-center text-muted">{L("ไม่มีรายการ", "No items", "无项目")}</td></tr> : null}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-muted">{L("SN = ตรง/หาย/ขายแล้ว/อื่น", "SN = match/missing/sold/other", "SN = 一致/缺失/已售/其他")} · {title}</p>
      </div>
    </div>
  );
}
