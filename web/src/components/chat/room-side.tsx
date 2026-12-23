"use client";
// คลังรูป/ไฟล์ (รายห้องหรือทุกห้อง) + ปฏิทินย้อนแชท
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, CornerDownRight, FileText, Loader2, Play } from "lucide-react";
import { Lightbox } from "@/components/ui/lightbox";
import { tr } from "@/lib/i18n/tr";
import { chatGet } from "@/lib/chat-store";
import type { ChatThread, LibItem, LibKind } from "@/lib/chat-types";
import { Atts, clock, dayKey, dayLabel, fileUrl, isImg, loc, type Act, type FileAtt } from "./chat-parts";

const stamp = (s: string) => `${new Date(s).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" })} ${clock(s)}`;

export function Library({ thread, threads, act, onJump }: { /** ไม่ใส่ = ทุกห้อง */ thread?: string; threads: ChatThread[]; act: Act; onJump: (thread: string, msg: number) => void }) {
  const [kind, setKind] = useState<LibKind>("image"), [d, setD] = useState<{ items: LibItem[]; more: boolean } | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [open, setOpen] = useState<number | null>(null);
  useEffect(() => { let on = true; setD(null); setErr(""); chatGet<{ items: LibItem[]; more: boolean }>({ kind: "library", type: kind, thread }).then((j) => on && setD(j)).catch((e) => on && setErr((e as Error).message)); return () => { on = false; }; }, [kind, thread]);
  const more = () => { const last = d?.items.at(-1)?.msg; if (!last) return; setBusy(true); chatGet<{ items: LibItem[]; more: boolean }>({ kind: "library", type: kind, thread, before: last }).then((j) => setD((x) => ({ items: [...(x?.items ?? []), ...j.items], more: j.more }))).catch((e) => setErr((e as Error).message)).finally(() => setBusy(false)); };
  const days = useMemo(() => { const m = new Map<string, LibItem[]>(); for (const x of d?.items ?? []) { const k = dayKey(x.at); m.set(k, [...(m.get(k) ?? []), x]); } return [...m.values()]; }, [d]);
  const imgs = useMemo(() => (d?.items ?? []).filter((x) => isImg(x.a)), [d]), room = (id: string) => threads.find((t) => t.id === id)?.title ?? "";
  const by = (x: LibItem) => `${thread ? "" : `${room(x.thread)} · `}${x.me ? tr("ฉัน", "You", "我") : x.name}`;
  const tabs: [LibKind, string][] = [["image", tr("รูปและวิดีโอ", "Photos & video", "图片与视频")], ["file", tr("ไฟล์", "Files", "文件")], ["data", tr("ชีต", "Sheets", "表格")], ["link", tr("ลิงก์", "Links", "链接")], ["req", tr("คำขอ", "Requests", "申请")]];
  return (
    <div data-guide="chat-library">
      <div role="tablist" className="flex gap-4 border-b border-line overflow-x-auto px-1">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={clsx("pb-2 text-[12.5px] whitespace-nowrap border-b-2 -mb-px", kind === k ? "border-ink font-medium" : "border-transparent text-muted hover:text-ink")}>{l}</button>)}</div>
      {err ? <p role="alert" className="text-[12.5px] text-danger text-center py-6">{err}</p> : !d ? <div className="py-10 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></div> : !d.items.length ? <p className="text-center text-[12.5px] text-muted py-10">{tr("ยังไม่มีรายการประเภทนี้", "Nothing of this type yet", "暂无此类内容")}</p> : null}
      {days.map((list) => <section key={dayKey(list[0].at)} className="mt-3"><p className="text-[12px] text-muted mb-1.5 px-1">{dayLabel(list[0].at)}</p>
        {kind === "image" ? <ul className="grid gap-1.5 grid-cols-[repeat(auto-fill,minmax(98px,1fr))]">{list.map((x) => { const a = x.a as FileAtt, img = isImg(a); return <li key={`${x.msg}${a.id}`} className="min-w-0">
          {img ? <button type="button" title={`${a.name}\n${by(x)} · ${stamp(x.at)}`} onClick={() => setOpen(imgs.indexOf(x))} className="block w-full aspect-square rounded-lg overflow-hidden bg-surface2 border border-line/60">
            {/* eslint-disable-next-line @next/next/no-img-element -- ไฟล์ส่วนตัวผ่านลิงก์ชั่วคราว */}
            <img src={fileUrl(a.id, a.thumb ? "&thumb=1" : "")} alt={a.name} loading="lazy" className="h-full w-full object-cover" /></button>
            : <a href={fileUrl(a.id)} target="_blank" rel="noopener" title={a.name} className="grid place-items-center w-full aspect-square rounded-lg bg-surface2 border border-line/60 text-muted p-2 text-center"><span>{a.mime.startsWith("video/") ? <Play size={20} className="mx-auto" /> : <FileText size={20} className="mx-auto" />}<span className="block text-[11px] mt-1 line-clamp-2 break-all">{a.name}</span></span></a>}
          <button type="button" title={tr("ไปที่ข้อความ", "Go to message", "跳到消息")} onClick={() => onJump(x.thread, x.msg)} className="w-full text-left mt-0.5 px-0.5 text-[11px] text-muted hover:text-ink"><span className="block truncate" translate="no">{by(x)}</span><span className="tnum inline-flex items-center gap-1"><CornerDownRight size={10} />{clock(x.at)}</span></button></li>; })}</ul>
          : <ul className="space-y-2.5">{list.map((x, i) => <li key={`${x.msg}-${i}`}><p className="flex items-center gap-2 text-[11.5px] text-muted mb-1 px-1"><span className="truncate flex-1" translate="no">{by(x)}</span><button type="button" onClick={() => onJump(x.thread, x.msg)} className="tnum inline-flex items-center gap-1 hover:text-ink shrink-0"><CornerDownRight size={11} />{clock(x.at)}</button></p><Atts list={[x.a]} act={act} /></li>)}</ul>}
      </section>)}
      {d?.more ? <button type="button" disabled={busy} onClick={more} className="w-full h-10 mt-3 rounded-xl border border-line text-[12.5px] hover:bg-surface2 disabled:opacity-50">{busy ? <Loader2 size={15} className="animate-spin mx-auto" /> : tr("ดูเก่ากว่านี้", "Load older", "加载更早")}</button> : null}
      {open !== null && imgs.length ? createPortal(<Lightbox index={open} onIndex={setOpen} onClose={() => setOpen(null)} note={imgs[open] ? `${by(imgs[open])} · ${stamp(imgs[open].at)}` : undefined} items={imgs.map((x) => { const a = x.a as FileAtt; return { url: fileUrl(a.id), thumbUrl: fileUrl(a.id, a.thumb ? "&thumb=1" : ""), name: a.name, type: a.mime, size: a.size, downloadUrl: fileUrl(a.id, "&dl=1") }; })} />, document.body) : null}
    </div>
  );
}

export function ChatCalendar({ thread, onJump }: { thread: string; onJump: (msg: number) => void }) {
  const today = dayKey(new Date().toISOString()), [ym, setYm] = useState(today.slice(0, 7)), [d, setD] = useState<Map<string, { n: number; id: number }> | null>(null), [err, setErr] = useState("");
  useEffect(() => { let on = true; setD(null); setErr(""); chatGet<{ items: { day: string; n: number; id: number }[] }>({ kind: "days", thread, month: ym }).then((j) => on && setD(new Map(j.items.map((x) => [x.day, x])))).catch((e) => on && setErr((e as Error).message)); return () => { on = false; }; }, [thread, ym]);
  const [y, m] = ym.split("-").map(Number), first = new Date(Date.UTC(y, m - 1, 1)), pad = first.getUTCDay(), len = new Date(Date.UTC(y, m, 0)).getUTCDate(), max = Math.max(1, ...[...(d?.values() ?? [])].map((x) => x.n));
  const move = (k: number) => setYm(new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7)), total = [...(d?.values() ?? [])].reduce((a, x) => a + x.n, 0);
  const nav = "h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 text-muted disabled:opacity-30";
  return (
    <div data-guide="chat-calendar">
      <div className="flex items-center gap-1"><button type="button" aria-label={tr("เดือนก่อน", "Previous month", "上个月")} onClick={() => move(-1)} className={nav}><ChevronLeft size={17} /></button><p className="flex-1 text-center text-[13.5px] font-semibold">{first.toLocaleDateString(loc(), { month: "long", year: "numeric", timeZone: "UTC" })}</p><button type="button" aria-label={tr("เดือนถัดไป", "Next month", "下个月")} disabled={ym >= today.slice(0, 7)} onClick={() => move(1)} className={nav}><ChevronRight size={17} /></button></div>
      <div className="grid grid-cols-7 gap-1 mt-2 text-center">
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="text-[11px] text-muted py-1">{new Date(Date.UTC(2026, 1, 1 + i)).toLocaleDateString(loc(), { weekday: "narrow", timeZone: "UTC" })}</span>)}
        {Array.from({ length: pad }, (_, i) => <span key={`p${i}`} />)}
        {Array.from({ length: len }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, "0")}`, x = d?.get(k); return <button key={k} type="button" disabled={!x} onClick={() => x && onJump(x.id)} aria-label={`${i + 1}${x ? ` · ${x.n} ${tr("ข้อความ", "messages", "条消息")}` : ""}`} title={x ? `${x.n} ${tr("ข้อความ", "messages", "条消息")}` : undefined}
          className={clsx("aspect-square rounded-xl text-[13px] tnum flex flex-col items-center justify-center", x ? "bg-violet-500/10 hover:bg-violet-500/20 font-medium" : "text-muted/50", k === today && "ring-1 ring-ink")}>{i + 1}{x ? <span className="h-1 rounded-full bg-violet-500 mt-0.5" style={{ width: 4 + Math.round((x.n / max) * 14) }} /> : null}</button>; })}
      </div>
      <p className="text-[12px] text-muted text-center mt-3">{err ? <span className="text-danger">{err}</span> : !d ? tr("กำลังโหลด…", "Loading…", "加载中…") : total ? tr(`${total.toLocaleString()} ข้อความในเดือนนี้ · กดวันที่เพื่อย้อนไปดู`, `${total.toLocaleString()} messages this month · pick a day to go there`, `本月 ${total.toLocaleString()} 条消息 · 点击日期跳转`) : tr("ไม่มีข้อความในเดือนนี้", "No messages this month", "本月没有消息")}</p>
    </div>
  );
}
