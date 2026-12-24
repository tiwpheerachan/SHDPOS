"use client";
// แชร์ใบผลลัพธ์เป็นลิงก์ภาพนิ่ง — คนรับไม่ต้องล็อกอิน · ตั้งวันหมดอายุและปิดลิงก์ได้ (สิทธิ์ report.share)
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { Button, Drawer, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { api, errText } from "./form-text";

export type ResultLink = { id: string; url: string; created_at: string; expires_at: string; views: number; by: string | null; can_revoke: boolean };
export function ShareResult({ runId, title, sales }: { runId: string; title: string; /** ในใบมียอดขาย */ sales?: boolean }) {
  const L = useL(), toast = useToast(), [open, setOpen] = useState(false), [links, setLinks] = useState<ResultLink[] | null>(null), [days, setDays] = useState(30), [busy, setBusy] = useState(""), [copied, setCopied] = useState(""), [err, setErr] = useState(""), url = `/api/forms/share?run=${runId}`;
  const load = useCallback(async () => { try { setLinks((await api<{ links: ResultLink[] }>(url)).links); setErr(""); } catch (e) { setErr(errText(e)); } }, [url]);
  useEffect(() => { if (open) void load(); }, [open, load]);
  const fail = (e: unknown) => toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "That didn't work", "操作失败"), body: errText(e) });
  const copy = async (x: ResultLink) => { try { await navigator.clipboard.writeText(window.location.origin + x.url); setCopied(x.id); setTimeout(() => setCopied(""), 1800); } catch { toast.push({ tone: "warn", title: L("คัดลอกเองไม่ได้ กดเปิดแล้วคัดลอกจากแถบที่อยู่", "Couldn't copy. Open it and copy from the address bar.", "无法复制，请打开后从地址栏复制") }); } };
  const make = async () => { setBusy("new"); try { const r = await api<{ link: ResultLink }>("/api/forms/share", { run_id: runId, days }); await load(); await copy(r.link); } catch (e) { fail(e); } finally { setBusy(""); } };
  const revoke = async (id: string) => { setBusy(id); try { await api(`/api/forms/share?id=${id}`, undefined, "DELETE"); await load(); } catch (e) { fail(e); } finally { setBusy(""); } };
  const day = (s: string) => new Date(s).toLocaleDateString(L("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" });
  return (
    <>
      <Button size="sm" data-guide="result-share" onClick={() => setOpen(true)}><Share2 size={14} />{L("แชร์ใบนี้เป็นลิงก์", "Share this sheet", "分享此单")}</Button>
      <Drawer open={open} onClose={() => setOpen(false)} title={L("แชร์ใบนี้เป็นลิงก์", "Share this sheet", "分享此单")} subtitle={title}>
        <div className="p-5 space-y-5 text-[13.5px]">
          <p>{L("ใครมีลิงก์ก็เปิดดูและโหลดเป็นรูปหรือ PDF ได้โดยไม่ต้องล็อกอิน", "Anyone with the link can view it and download an image or PDF, without signing in.", "有链接者无需登录即可查看并下载图片或 PDF。")} {sales ? L("ใบนี้มียอดขายและชื่อพนักงาน ส่งให้เฉพาะคนที่ควรเห็น", "It includes sales and staff names, so send it only to people who should see them.", "其中含销售额和员工姓名，请仅发给应知晓的人。") : L("ใบนี้มีคำตอบ รูป และชื่อคนกรอก ส่งให้เฉพาะคนที่ควรเห็น", "It includes answers, photos and names, so send it only to people who should see them.", "其中含答案、照片和姓名，请仅发给应知晓的人。")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2">{L("ลิงก์ใช้ได้", "Link works for", "链接有效期")}<select value={days} onChange={(e) => setDays(Number(e.target.value))} className="input h-10 w-auto">{[1, 7, 30, 90].map((n) => <option key={n} value={n}>{L(`${n} วัน`, `${n} days`, `${n} 天`)}</option>)}</select></label>
            <Button variant="primary" loading={busy === "new"} disabled={!!busy} onClick={() => void make()}>{L("สร้างลิงก์และคัดลอก", "Create and copy link", "创建并复制链接")}</Button>
          </div>
          <p className="text-[12.5px] text-muted">{L("ลิงก์เก็บข้อมูล ณ ตอนสร้าง ถ้าตัวเลขเปลี่ยนทีหลังให้สร้างลิงก์ใหม่", "The link keeps the data as it is now. If numbers change later, create a new link.", "链接保存创建时的数据，若之后有变动请重新创建。")}</p>
          {err ? <p role="alert" className="text-danger">{err} <button type="button" className="underline" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</button></p> : !links ? <Skeleton className="h-16" /> : links.length ? (
            <section><h3 className="font-medium mb-1">{L("ลิงก์ที่ใช้ได้อยู่", "Active links", "有效链接")}</h3>
              <ul className="divide-y divide-line">{links.map((x) => (
                <li key={x.id} className="py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="flex-1 min-w-[150px]"><span className="block">{L(`หมดอายุ ${day(x.expires_at)}`, `Expires ${day(x.expires_at)}`, `${day(x.expires_at)} 到期`)}</span><span className="block text-[12.5px] text-muted">{L(`เปิดดู ${x.views} ครั้ง`, `Opened ${x.views} times`, `已打开 ${x.views} 次`)}{x.by ? ` · ${x.by}` : ""} · {day(x.created_at)}</span></span>
                  <Button size="sm" onClick={() => void copy(x)}>{copied === x.id ? <Check size={14} className="text-ok" /> : <Copy size={14} />}{copied === x.id ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอก", "Copy", "复制")}</Button>
                  <a href={x.url} target="_blank" rel="noreferrer" aria-label={L("เปิดลิงก์", "Open link", "打开链接")} className="w-9 h-9 grid place-items-center rounded-full text-muted hover:text-ink hover:bg-surface2"><ExternalLink size={15} /></a>
                  {x.can_revoke ? <Button size="sm" variant="ghost" loading={busy === x.id} disabled={!!busy} onClick={() => void revoke(x.id)}>{L("ปิดลิงก์", "Turn off", "关闭链接")}</Button> : null}
                </li>))}</ul></section>) : null}
        </div>
      </Drawer>
    </>
  );
}
