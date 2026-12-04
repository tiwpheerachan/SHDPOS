"use client";
// รายงานความคืบหน้าการเรียน (ลิงก์แชร์ · ไม่ต้องล็อกอิน · ข้อมูลสด)
import { useEffect, useState } from "react";
import { GraduationCap, Loader2, XCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { LearningReport, type Report } from "@/components/guide/learning-report";

type D = Report & { title: string | null; generated_at: string; expires_at: string | null };
export default function SharedLearningPage({ params }: { params: { token: string } }) {
  const { L, locale } = useI18n();
  const [d, setD] = useState<D | null>(null), [err, setErr] = useState(""), [tick, setTick] = useState(0);
  useEffect(() => { void fetch(`/api/share/learning/${params.token}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) setErr(j.error ?? "error"); else setD(j); }).catch(() => setErr(L("เปิดลิงก์ไม่สำเร็จ", "Couldn't open link", "无法打开链接"))); }, [params.token, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="rounded-2xl border border-line bg-surface p-8 text-center max-w-sm"><XCircle size={28} className="mx-auto text-muted" /><p className="mt-3 text-sm">{err}</p></div></div>;
  if (!d) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  const when = (s: string) => new Date(s).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const total = d.rows.reduce((s, r) => s + r.required, 0), done = d.rows.reduce((s, r) => s + r.done, 0);
  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1300px] mx-auto p-4 sm:p-6 space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-brand/10 text-brand grid place-items-center"><GraduationCap size={21} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold">{d.title || L("ความคืบหน้าการเรียน", "Learning progress", "学习进度")}</h1>
            <p className="text-xs text-muted">{d.groups.map((g) => g.name).join(" · ")} · {L("ข้อมูล ณ", "As of", "截至")} {when(d.generated_at)}{d.expires_at ? ` · ${L("ลิงก์หมดอายุ", "link expires", "链接到期")} ${when(d.expires_at)}` : ""}</p>
          </div>
          <button onClick={() => setTick((x) => x + 1)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><RefreshCw size={13} />{L("รีเฟรช", "Refresh", "刷新")}</button>
        </header>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[[L("ผู้เรียน", "Learners", "学员"), d.rows.length], [L("ครบทุกบท", "All done", "全部完成"), d.rows.filter((r) => r.required && r.done === r.required).length], [L("เลยกำหนด", "Overdue", "逾期"), d.rows.filter((r) => r.overdue).length], [L("ความคืบหน้ารวม", "Overall", "总体进度"), total ? `${Math.round((done / total) * 100)}%` : "—"]].map(([k, v]) => <div key={String(k)} className="rounded-2xl border border-line bg-surface px-4 py-3"><p className="text-[11.5px] text-muted">{k}</p><p className="text-[22px] font-bold tnum">{v}</p></div>)}
        </div>
        <LearningReport rep={d} />
        <p className="text-[11px] text-muted flex items-center gap-1.5"><ShieldCheck size={12} />{L("ข้อมูลสดจากระบบ · แสดงเฉพาะชื่อ สาขา บท และคะแนน — ไม่มีอีเมลหรือคำตอบรายข้อ", "Live data · names, branches, chapters and scores only — no emails or answers", "实时数据 · 仅显示姓名、门店、章节和分数")}</p>
      </div>
    </div>
  );
}
