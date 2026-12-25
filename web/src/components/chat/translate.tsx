"use client";
// แปลภาษาในแชท: คำแปลใต้ข้อความที่เข้ามา + แปลข้อความที่พิมพ์ก่อนส่ง · ตั้งค่าแยกรายห้อง จำไว้ในเครื่องนี้
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { AlertCircle, Loader2 } from "lucide-react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { currentLocale, tr } from "@/lib/i18n/tr";
import { isLang, langOf, LANGS, TRANSLATE_MAX, type Lang } from "@/lib/chat-lang";
import { chatPost, useChat } from "@/lib/chat-store";
import type { ChatMsg } from "@/lib/chat-types";
import { PopMenu, type PopAt } from "./pop-menu";

type Room = { auto?: boolean; out?: Lang | "" };
export const useLang = create<{ mine: Lang | ""; rooms: Record<string, Room>; setMine: (l: Lang) => void; setRoom: (id: string, p: Room) => void }>()(persist((set) => ({ mine: "", rooms: {}, setMine: (mine) => set({ mine }), setRoom: (id, p) => set((s) => ({ rooms: { ...s.rooms, [id]: { ...s.rooms[id], ...p } } })) }), { name: "chat-lang" }));
export const myLang = (l: Lang | ""): Lang => { const c = l || currentLocale(); return isLang(c) ? c : "th"; };
export const langName = (l: Lang) => (l === "th" ? tr("ไทย", "Thai", "泰语") : l === "en" ? tr("อังกฤษ", "English", "英语") : tr("จีน", "Chinese", "中文"));

export type Out = { text: string; warn: boolean };
export const translateDraft = (text: string, to: Lang) => chatPost<Out>({ action: "translate", text, to });
// คำแปลข้อความที่เข้ามา: จำจนปิดแท็บ (โหลดหน้าใหม่ไม่ต้องแปลซ้ำ) · ทำทีละ 2 ข้อความ
const got = new Map<string, Promise<Out>>(); let run = 0; const line: (() => void)[] = [];
const slot = async <T,>(f: () => Promise<T>) => { if (run >= 2) await new Promise<void>((r) => line.push(r)); run++; try { return await f(); } finally { run--; line.shift()?.(); } };
function translateMsg(m: ChatMsg, to: Lang): Promise<Out> {
  const k = `chat-tr:${useChat.getState().me}:${m.id}:${m.rev}:${to}`, was = got.get(k); if (was) return was;
  try { const v = JSON.parse(sessionStorage.getItem(k) ?? "null"); if (typeof v?.text === "string") return Promise.resolve(v); } catch { /* ไม่มีที่เก็บ */ }
  const p = slot(() => chatPost<Out>({ action: "translate", id: m.id, to })); got.set(k, p);
  p.then((v) => { try { sessionStorage.setItem(k, JSON.stringify({ text: v.text, warn: v.warn })); } catch { /* เต็ม */ } }, () => got.delete(k)); return p;
}
const Warn = () => <span className="flex items-start gap-1 text-[11.5px] text-warn"><AlertCircle size={12} className="mt-0.5 shrink-0" />{tr("ตัวเลขอาจไม่ตรง เทียบกับต้นฉบับก่อน", "Numbers may differ. Check the original.", "数字可能有出入，请核对原文")}</span>;

/** ใต้ข้อความของคนอื่นที่เป็นคนละภาษากับเรา */
export function MsgTranslation({ m, auto }: { m: ChatMsg; auto: boolean }) {
  const to = myLang(useLang((s) => s.mine)), from = langOf(m.body), need = !!from && from !== to && m.body.length <= TRANSLATE_MAX, el = useRef<HTMLDivElement>(null), [open, setOpen] = useState<boolean | null>(null), [v, setV] = useState<Out | null>(null), [err, setErr] = useState(""), [n, setN] = useState(0), [seen, setSeen] = useState(false), show = open ?? auto;
  useEffect(() => { if (!need || seen || !show || !el.current) return; const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setSeen(true); }); io.observe(el.current); return () => io.disconnect(); }, [need, seen, show]);
  useEffect(() => { if (!need || !show || !seen) return; let on = true; setErr(""); setV(null); translateMsg(m, to).then((x) => on && setV(x)).catch((e) => on && setErr((e as Error).message)); return () => { on = false; }; }, [need, show, seen, to, m.id, m.rev, n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!need) return null; const link = "underline underline-offset-2 hover:text-ink";
  return <div ref={el} className="max-w-full text-[11.5px] text-muted">
    {!show ? <button type="button" onClick={() => setOpen(true)} className={`px-1 ${link}`}>{tr("แปล", "Translate", "翻译")}</button>
      : err ? <span role="alert" className="px-1">{err} <button type="button" onClick={() => setN(n + 1)} className={link}>{tr("ลองใหม่", "Retry", "重试")}</button></span>
      : !v ? <span className="inline-flex items-center gap-1.5 px-1"><Loader2 size={11} className="animate-spin" />{tr("กำลังแปล", "Translating", "翻译中")}</span>
      : <div className="rounded-2xl rounded-bl-md border border-line bg-surface px-3 py-2"><p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink [overflow-wrap:anywhere]">{v.text}</p>{v.warn ? <Warn /> : null}<p className="mt-0.5">{tr(`แปลจาก${langName(from!)}`, `From ${langName(from!)}`, `译自${langName(from!)}`)} · <button type="button" onClick={() => setOpen(false)} className={link}>{tr("ซ่อน", "Hide", "隐藏")}</button></p></div>}
  </div>;
}

export type Draft = { src: string; to: Lang; out?: string; warn?: boolean; err?: string; busy?: boolean };
/** แถบบอกผลแปลเหนือช่องพิมพ์ */
export function DraftBar({ d, onUndo, onRetry, onRaw }: { d: Draft; onUndo: () => void; onRetry: () => void; onRaw: () => void }) {
  const b = "shrink-0 underline underline-offset-2 hover:text-ink";
  return <div role="status" data-chat-draft className="rounded-xl bg-surface2 px-3 py-2 text-[12px] text-muted">
    {d.busy ? <span className="inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" />{tr(`กำลังแปลเป็น${langName(d.to)}`, `Translating to ${langName(d.to)}`, `正在翻译为${langName(d.to)}`)}</span>
      : d.err ? <span className="flex flex-wrap gap-x-3"><span className="text-danger">{d.err}</span><button type="button" onClick={onRetry} className={b}>{tr("ลองใหม่", "Retry", "重试")}</button><button type="button" onClick={onRaw} className={b}>{tr("ส่งต้นฉบับ", "Send original", "发送原文")}</button></span>
      : <><span className="flex gap-3"><span className="flex-1">{tr(`แปลเป็น${langName(d.to)}แล้ว ตรวจแล้วกดส่ง`, `Translated to ${langName(d.to)}. Check, then send.`, `已译为${langName(d.to)}，确认后发送`)}</span><button type="button" onClick={onUndo} className={b}>{tr("ใช้ต้นฉบับ", "Use original", "使用原文")}</button></span><span className="mt-0.5 line-clamp-2 break-words">{tr("ต้นฉบับ", "Original", "原文")}: {d.src}</span>{d.warn ? <Warn /> : null}</>}
  </div>;
}

export function TranslateMenu({ at, thread, text, onClose, onNow }: { at: PopAt; thread: string; text: string; onClose: () => void; onNow: (to: Lang) => void }) {
  const s = useLang(), room = s.rooms[thread] ?? {}, mine = myLang(s.mine), from = langOf(text);
  const pick = <T extends Lang | "">(cur: T, list: T[], on: (l: T) => void, label: string) => <div role="group" aria-label={label} className="mt-1.5 flex gap-1">{list.map((l) => <button key={l} type="button" aria-pressed={cur === l} onClick={() => on(l)} className={clsx("h-8 flex-1 rounded-full text-[12.5px]", cur === l ? "bg-ink text-surface" : "bg-surface2 text-muted hover:text-ink")}>{l ? langName(l as Lang) : tr("ปิด", "Off", "关闭")}</button>)}</div>;
  const head = "text-[12.5px] font-medium", L1 = tr("แปลข้อความที่พิมพ์อยู่เป็น", "Translate my message to", "将输入内容翻译为"), L2 = tr("แปลก่อนส่งทุกครั้งในห้องนี้", "Always translate before sending here", "本聊天发送前自动翻译"), L3 = tr("ภาษาที่ฉันอ่าน", "Language I read", "我的阅读语言");
  return <PopMenu at={at} up role="dialog" width={316} label={tr("แปลภาษา", "Translate", "翻译")} onClose={onClose} className="!p-3.5" data-guide="chat-translate-panel"><div className="space-y-4">
    <section><p className={head}>{L1}</p><div className="mt-1.5 flex gap-1">{LANGS.map((l) => <button key={l} type="button" disabled={!from || from === l} onClick={() => onNow(l)} className="h-8 flex-1 rounded-full border border-line text-[12.5px] hover:bg-surface2 disabled:opacity-40">{langName(l)}</button>)}</div>{from ? null : <p className="mt-1 text-[11.5px] text-muted">{tr("พิมพ์ข้อความก่อน แล้วเลือกภาษา", "Type a message first, then pick a language", "请先输入内容，再选择语言")}</p>}</section>
    <section><p className={head}>{L2}</p>{pick(room.out ?? "", ["", ...LANGS], (l) => s.setRoom(thread, { out: l }), L2)}<p className="mt-1 text-[11.5px] text-muted">{tr("กดส่งครั้งแรกจะแปลให้ตรวจ กดอีกครั้งจึงส่งจริง", "The first Send translates for you to check. Send again to post.", "第一次点发送会先翻译供确认，再点一次才发送")}</p></section>
    <section className="border-t border-line pt-3"><label className="flex items-center gap-3"><span className={clsx(head, "flex-1")}>{tr("แปลข้อความที่เข้ามาให้อัตโนมัติ", "Translate incoming messages automatically", "自动翻译收到的消息")}</span><input type="checkbox" checked={!!room.auto} onChange={(e) => s.setRoom(thread, { auto: e.target.checked })} className="h-4 w-4 accent-violet-600" /></label><p className="mt-3 text-[12px] text-muted">{L3}</p>{pick(mine, LANGS, s.setMine, L3)}</section>
    <p className="text-[11.5px] leading-snug text-muted">{tr("ข้อความที่แปลจะส่งให้บริการ AI ภายนอกประมวลผล ไม่ส่งชื่อคนหรือชื่อห้อง เลี่ยงข้อมูลลับ", "Translated text is processed by an outside AI service, without names. Avoid confidential details.", "翻译内容会交由外部 AI 服务处理（不含姓名和聊天名称），请避免机密信息。")}</p>
  </div></PopMenu>;
}
