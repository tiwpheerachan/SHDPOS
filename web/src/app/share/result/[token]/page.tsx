"use client";
// ใบผลลัพธ์ที่แชร์ด้วยลิงก์ — เปิดดูและโหลดเป็นรูป/PDF ได้ ไม่ต้องล็อกอิน
import { useCallback, useEffect, useState } from "react";
import { Button, Skeleton } from "@/components/ui";
import { DailySheetCard } from "@/components/forms/daily-sheet-view";
import { ResultCard } from "@/components/forms/result-sheet";
import { api } from "@/components/forms/form-text";
import { useL } from "@/lib/i18n/provider";
import type { SharedResult } from "@/lib/form-result";

export default function SharedResultPage({ params }: { params: { token: string } }) {
  const L = useL(), [d, setD] = useState<(SharedResult & { created_at: string; expires_at: string }) | null>(null), [err, setErr] = useState<"" | "gone" | "net">("");
  const load = useCallback(async () => { setErr(""); try { setD(await api(`/api/share/result/${params.token}`)); } catch (e) { const s = (e as { status?: number }).status; setErr(s === 404 || s === 410 ? "gone" : "net"); } }, [params.token]);
  useEffect(() => { void load(); }, [load]);
  const day = (s: string) => new Date(s).toLocaleString(L("th-TH", "en-GB", "zh-CN"), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
  return (
    <main className="min-h-[100dvh] bg-bg px-3 py-5 sm:px-6 sm:py-8"><div className="mx-auto w-full max-w-[1160px] space-y-4">
      {err ? <div role="alert" className="rounded-[22px] bg-surface px-6 py-12 text-center"><p className="text-[16px] font-semibold">{err === "gone" ? L("ลิงก์นี้ใช้ไม่ได้แล้ว", "This link no longer works", "此链接已失效") : L("เปิดใบนี้ไม่ได้", "Couldn't open this sheet", "无法打开此单")}</p><p className="mt-1 text-[13.5px] text-muted">{err === "gone" ? L("ลิงก์หมดอายุหรือถูกปิด ขอลิงก์ใหม่จากคนที่ส่งให้คุณ", "It expired or was turned off. Ask the sender for a new one.", "链接已过期或被关闭，请向发送者索取新链接。") : L("ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง", "Check your connection and try again.", "请检查网络后重试。")}</p>{err === "net" ? <Button className="mt-4" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button> : null}</div>
        : !d ? <Skeleton className="h-[70vh]" /> : <>
          <header><h1 className="text-[20px] font-semibold leading-snug">{d.title}</h1><p className="text-[13px] text-muted">{L("ข้อมูล ณ", "Data as of", "数据截至")} {day(d.created_at)} · {L("ลิงก์หมดอายุ", "Link expires", "链接到期")} {day(d.expires_at)}</p></header>
          {d.kind === "daily" ? <DailySheetCard r={d.report} shared /> : <div className="mx-auto max-w-[800px]"><ResultCard r={d.result} min={0.42} /></div>}
        </>}
    </div></main>
  );
}
