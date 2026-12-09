"use client";
// แผง "สาเหตุที่เป็นไปได้" — AI สืบหาสาเหตุผลต่างของรอบนับ (0146) ใช้ในรายละเอียดรอบนับ (หลังบ้าน/หน้าร้าน) และหน้าแชร์สาธารณะ (readOnly)
//   หลักฐานจากกฎตายตัว (สมุดสต๊อก · ใบโอน · ขายรอออกบิล · รอลูกค้ารับ · SN · คลังกลาง · ผลนับครั้งก่อน) + สรุป/จัดอันดับจาก AI (ถ้ามีคีย์)
import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { VoicePoweredOrb } from "@/components/ui/voice-orb-lazy"; // โหลด WebGL ทีหลัง
import { OrderTraceButton } from "@/components/order-trace";
import type { CountAi, Evidence, Severity, T3 } from "@/lib/server/count-ai";
import { useCountText } from "./count-shared";

const SEV: Record<Severity, "danger" | "warn" | "neutral"> = { high: "danger", medium: "warn", low: "neutral" };

export function CountAiPanel({ ai, canRun, busy, err, onRun, mode, readOnly, focus }: {
  ai: (Omit<CountAi, "fingerprint"> & { stale?: boolean }) | null; canRun: boolean; busy: boolean; err?: string | null; onRun?: () => void; mode: "admin" | "store" | "public"; readOnly?: boolean; focus?: string | null;
}) {
  const { L, fmtDT } = useCountText();
  const t = (x: T3) => L(x[0], x[1], x[2]);
  const sevText = (s: Severity) => (s === "high" ? L("สูง", "High", "高") : s === "medium" ? L("กลาง", "Medium", "中") : L("ต่ำ", "Low", "低"));
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const evNode = (e: Evidence, i: number) => {
    const label = t(e.label);
    if (e.kind === "bill" && e.ref && mode !== "public") return <OrderTraceButton key={i} orderNo={e.ref} label={label} className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-line text-[11.5px] hover:border-brand/50 hover:bg-brand/5 max-w-full truncate" />;
    if (e.kind === "transfer" && e.ref && mode !== "public") {
      const href = mode === "admin" ? `/admin/transfers?doc=${encodeURIComponent(e.ref)}` : "/pos/transfers";
      return <a key={i} href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-line text-[11.5px] hover:border-brand/50 hover:bg-brand/5 max-w-full"><ExternalLink size={11} className="text-brand shrink-0" /><span className="truncate">{label}</span></a>;
    }
    return <span key={i} className="inline-flex items-center h-7 px-2 rounded-lg bg-surface2/70 text-[11.5px] max-w-full"><span className="truncate">{label}</span></span>;
  };

  return (
    <section data-guide="count-ai-diff" className="rounded-2xl border border-brand/25 bg-brand/[0.03] p-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative h-10 w-10 shrink-0"><VoicePoweredOrb active={busy} className="!absolute inset-0" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">{L("สาเหตุที่เป็นไปได้", "Possible causes", "可能原因")}</p>
          <p className="text-[11.5px] text-muted">{ai ? `${ai.provider ? L("วิเคราะห์โดย AI", "Analysed by AI", "AI 分析") : L("สรุปจากกฎ (ไม่ได้ใช้ AI)", "Rule-based (no AI)", "规则分析（未用 AI）")} · ${fmtDT(ai.generated_at)}` : L("AI สืบจากสมุดสต๊อก ใบโอน บิลรอรับ SN และผลนับครั้งก่อน ว่าทำไมไม่ตรง", "AI checks the stock ledger, transfers, pickups, serials and past counts to explain the gap", "AI 从库存流水、调拨、待取货、SN 与历史盘点追查差异原因")}</p>
        </div>
        {!readOnly && canRun && onRun ? (
          <Button size="sm" variant={ai ? "soft" : "primary"} loading={busy} onClick={onRun}>{ai ? <><RefreshCw size={13} />{L("วิเคราะห์ใหม่", "Re-analyse", "重新分析")}</> : L("AI สืบหาสาเหตุ", "AI investigate", "AI 追查原因")}</Button>
        ) : null}
      </div>
      {ai?.stale ? <p className="text-[12px] text-warn flex items-center gap-1.5"><AlertTriangle size={13} />{L("ผลนับเปลี่ยนหลังวิเคราะห์ — กดวิเคราะห์ใหม่", "The count changed after this analysis — re-analyse", "分析后盘点结果有变 — 请重新分析")}</p> : null}
      {err ? <p className="text-[12px] text-danger">{err}</p> : null}
      {!ai && !busy && !readOnly && !canRun ? <p className="text-[12px] text-muted">{L("ยังไม่มีผลวิเคราะห์ — ต้องมีสิทธิ์ \"AI สืบหาสาเหตุผลต่างรอบนับ\" จึงจะสั่งวิเคราะห์ได้", "No analysis yet — the \"AI count-variance investigation\" permission is needed to run it", "暂无分析 — 需要「AI 追查盘点差异原因」权限")}</p> : null}
      {busy && !ai ? <p className="text-[12px] text-muted">{L("กำลังรวบรวมหลักฐานและวิเคราะห์… (ไม่เกิน 30 วินาที)", "Gathering evidence and analysing… (up to 30 s)", "正在收集证据并分析…（最多 30 秒）")}</p> : null}
      {ai ? <>
        <p className="text-[13px] leading-relaxed">{t(ai.summary)}</p>
        {ai.next_steps.length ? (
          <div>
            <p className="text-[12px] font-medium mb-1">{L("ควรทำต่อ", "Next steps", "后续步骤")}</p>
            <ol className="list-decimal pl-5 space-y-0.5 text-[12.5px]">{ai.next_steps.map((s, i) => <li key={i}>{t(s)}</li>)}</ol>
          </div>
        ) : null}
        <div className="grid gap-2">
          {ai.products.map((p) => (
            <article key={p.product_id} id={`count-ai-${p.product_id}`} className={`rounded-xl border bg-surface p-2.5 space-y-1.5 ${focus === p.product_id ? "border-brand ring-2 ring-brand/30" : "border-line"}`}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-mono text-[11.5px] text-muted">{p.sku}</span>
                <span className="text-[13px] font-medium min-w-0 truncate flex-1">{p.name}</span>
                <span className={`text-[12.5px] tnum font-semibold ${p.diff < 0 ? "text-danger" : p.diff > 0 ? "text-warn" : "text-muted"}`}>{p.diff > 0 ? "+" : p.diff < 0 ? "−" : ""}{Math.abs(p.diff)}</span>
                <span className="text-[11.5px] text-muted tnum">{L("ระบบ", "Sys", "系统")} {p.sys ?? "—"} · {L("นับ", "Cnt", "实盘")} {p.counted ?? "—"}{p.recount ? ` (${p.recount.c1}→${p.recount.c2})` : ""}</span>
              </div>
              <div className="flex items-start gap-2">
                <p className="text-[12.5px] flex-1">{p.ai ? <Badge tone="brand">AI</Badge> : null} {t(p.cause)}</p>
                <span className="shrink-0 text-right">
                  <span className="block text-[10.5px] text-muted">{L("ความมั่นใจ", "Confidence", "置信度")}</span>
                  <span className="block w-16 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full ${p.likelihood >= 0.7 ? "bg-ok" : p.likelihood >= 0.4 ? "bg-warn" : "bg-muted"}`} style={{ width: pct(p.likelihood) }} /></span>
                  <span className="block text-[11px] tnum">{pct(p.likelihood)}</span>
                </span>
              </div>
              <details className="group">
                <summary className="cursor-pointer text-[11.5px] text-brand select-none">{L(`หลักฐาน ${p.findings.length} ข้อ`, `${p.findings.length} finding(s)`, `${p.findings.length} 条证据`)}</summary>
                <ul className="mt-1.5 space-y-1.5">
                  {p.findings.map((f, i) => (
                    <li key={i} className="text-[12px] space-y-1">
                      <p><Badge tone={SEV[f.severity]}>{sevText(f.severity)} · {pct(f.confidence)}</Badge> {t(f.text)}</p>
                      {f.evidence.length ? <div className="flex flex-wrap gap-1">{f.evidence.slice(0, 12).map(evNode)}</div> : null}
                    </li>
                  ))}
                </ul>
              </details>
            </article>
          ))}
        </div>
      </> : null}
    </section>
  );
}
