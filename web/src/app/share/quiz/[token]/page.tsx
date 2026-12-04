"use client";
// ใบผลสอบ (ลิงก์แชร์ · ไม่ต้องล็อกอิน)
import { useEffect, useState } from "react";
import { Award, Loader2, XCircle, GraduationCap } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";

type R = { person_name: string; topic_id: string; topic_title: [string, string, string]; score: number; total: number; pct: number; pass_pct: number; passed: boolean; created_at: string };
export default function QuizSharePage({ params }: { params: { token: string } }) {
  const { L, locale } = useI18n();
  const [d, setD] = useState<R | null>(null), [err, setErr] = useState("");
  useEffect(() => { void fetch(`/api/share/quiz/${params.token}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) setErr(j.error ?? "error"); else setD(j); }).catch(() => setErr(L("เปิดลิงก์ไม่สำเร็จ", "Couldn't open link", "无法打开链接"))); }, [params.token]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="rounded-2xl border border-line bg-surface p-8 text-center max-w-sm"><XCircle size={28} className="mx-auto text-muted" /><p className="mt-3 text-sm">{err}</p></div></div>;
  if (!d) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  const title = locale === "en" ? d.topic_title[1] : locale === "zh" ? d.topic_title[2] : d.topic_title[0];
  const when = new Date(d.created_at).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="min-h-screen bg-bg grid place-items-center p-4">
      <div className="w-full max-w-md rounded-[28px] overflow-hidden border border-line bg-surface shadow-xl">
        <div className={`px-6 pt-7 pb-6 text-white text-center ${d.passed ? "bg-gradient-to-br from-[#7950D8] to-[#2FA27B]" : "bg-gradient-to-br from-[#7950D8] to-[#E26D5A]"}`}>
          <span className="mx-auto h-16 w-16 rounded-full bg-white/15 grid place-items-center">{d.passed ? <Award size={32} /> : <GraduationCap size={30} />}</span>
          <p className="mt-3 text-[13px] text-white/80">{L("ผลแบบทดสอบท้ายบท", "Chapter quiz result", "章节测验成绩")}</p>
          <p className="text-[19px] font-bold leading-snug mt-0.5">{title}</p>
          <p className="mt-4 text-[52px] font-black leading-none tnum">{Math.round(d.pct)}<span className="text-[24px]">%</span></p>
          <p className="mt-1 text-[13px] text-white/85 tnum">{L(`ถูก ${d.score} จาก ${d.total} ข้อ`, `${d.score} of ${d.total} correct`, `答对 ${d.score}/${d.total} 题`)}</p>
          <span className={`mt-3 inline-block px-3 py-1 rounded-full text-[12.5px] font-semibold ${d.passed ? "bg-white text-[#2FA27B]" : "bg-white/20"}`}>{d.passed ? L(`ผ่าน (เกณฑ์ ${d.pass_pct}%)`, `Passed (pass mark ${d.pass_pct}%)`, `通过（及格线 ${d.pass_pct}%）`) : L(`ยังไม่ผ่าน (เกณฑ์ ${d.pass_pct}%)`, `Not passed yet (pass mark ${d.pass_pct}%)`, `未通过（及格线 ${d.pass_pct}%）`)}</span>
        </div>
        <div className="px-6 py-5 text-center">
          <p className="text-[15px] font-semibold">{d.person_name}</p>
          <p className="text-[12px] text-muted mt-0.5">{when}</p>
          <p className="mt-4 text-[11px] text-muted">SHD POS · {L("คู่มือการใช้งานในแอป", "In-app guides", "应用内指南")}</p>
        </div>
      </div>
    </div>
  );
}
