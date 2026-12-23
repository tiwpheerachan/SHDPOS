"use client";
// รายงานความคืบหน้าการเรียน (ลิงก์แชร์ · ไม่ต้องล็อกอิน · ข้อมูลสด)
import { useEffect, useRef, useState } from "react";
import { GraduationCap, Loader2, XCircle, RefreshCw, ShieldCheck, Download, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { LearningCharts, matchPick, type Pick } from "@/components/guide/learning-charts";
import { exportElement } from "@/components/admin/report-actions";
import { stampFilename } from "@/lib/export";
import { LearningReport, type Report } from "@/components/guide/learning-report";

type D = Report & { title: string | null; generated_at: string; expires_at: string | null };
export default function SharedLearningPage({ params }: { params: { token: string } }) {
  const { L, locale } = useI18n();
  const box = useRef<HTMLDivElement>(null), [pick, setPick] = useState<Pick | null>(null), [busy, setBusy] = useState(false);
  const [d, setD] = useState<D | null>(null), [err, setErr] = useState(""), [tick, setTick] = useState(0);
  useEffect(() => { void fetch(`/api/share/learning/${params.token}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) setErr(j.error ?? "error"); else setD(j); }).catch(() => setErr(L("เปิดลิงก์ไม่สำเร็จ", "Couldn't open link", "无法打开链接"))); }, [params.token, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="rounded-2xl border border-line bg-surface p-8 text-center max-w-sm"><XCircle size={28} className="mx-auto text-muted" /><p className="mt-3 text-sm">{err}</p></div></div>;
  if (!d) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  const when = (s: string) => new Date(s).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const rows = pick ? d.rows.filter((r) => matchPick(r, pick)) : d.rows;
  const save = async (kind: "pdf" | "png") => { if (!box.current) return; setBusy(true); try { await exportElement(box.current, stampFilename("learning-report"), kind); } finally { setBusy(false); } };
  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1300px] mx-auto p-4 sm:p-6 space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-brand/10 text-brand grid place-items-center"><GraduationCap size={21} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold">{d.title || L("ความคืบหน้าการเรียน", "Learning progress", "学习进度")}</h1>
            <p className="text-xs text-muted">{d.groups.map((g) => g.name).join(" · ")} · {L("ข้อมูล ณ", "As of", "截至")} {when(d.generated_at)}{d.expires_at ? ` · ${L("ลิงก์หมดอายุ", "link expires", "链接到期")} ${when(d.expires_at)}` : ""}</p>
          </div>
          {(["png", "pdf"] as const).map((k) => <button key={k} disabled={busy} onClick={() => void save(k)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-50"><Download size={13} />{k.toUpperCase()}</button>)}
          <button onClick={() => setTick((x) => x + 1)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><RefreshCw size={13} />{L("รีเฟรช", "Refresh", "刷新")}</button>
        </header>
        <div ref={box}><div data-export-only className="hidden pb-3"><p className="text-[18px] font-semibold">{d.title || L("ความคืบหน้าการเรียน", "Learning progress", "学习进度")}</p><p className="text-[12px] text-muted">{L("ข้อมูล ณ", "As of", "截至")} {when(d.generated_at)}</p></div><LearningCharts rep={d} onPick={(p) => setPick((c) => (c && c.kind === p.kind && c.id === p.id ? null : p))} /></div>
        {pick ? <button onClick={() => setPick(null)} className="h-7 px-2.5 rounded-full bg-brand/10 text-brand text-[12px] inline-flex items-center gap-1">{pick.label} · {rows.length}<X size={13} /></button> : null}
        <LearningReport rep={{ ...d, rows }} />
        <p className="text-[11px] text-muted flex items-center gap-1.5"><ShieldCheck size={12} />{L("ข้อมูลสดจากระบบ · แสดงเฉพาะชื่อ สาขา บท และคะแนน — ไม่มีอีเมลหรือคำตอบรายข้อ", "Live data · names, branches, chapters and scores only — no emails or answers", "实时数据 · 仅显示姓名、门店、章节和分数")}</p>
      </div>
    </div>
  );
}
