"use client";
// เลือกอีโมจิ (แทรกตรงเคอร์เซอร์) และสติกเกอร์ของฉัน (กดแล้วส่งทันที)
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, Plus, X } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { chatGet, chatPost, uploadSticker } from "@/lib/chat-store";
import { EMOJI } from "@/lib/chat-emoji";
import { STICKER_MAX, STICKER_SIZE } from "@/lib/chat-types";
import { PopMenu, type PopAt } from "./pop-menu";

const RECENT = "chat-emoji-recent", TAB = "chat-emoji-tab", EDGE = 320;
const get = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } }, put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ */ } };
export const stickerUrl = (id: string) => `/api/chat?kind=sticker&id=${id}`;

/** รูปใดก็ได้ → สติกเกอร์ไม่เกิน 320px พื้นหลังโปร่งใสคงเดิม · GIF เล็กส่งตามเดิมเพื่อให้ยังขยับ */
export async function toSticker(f: Blob): Promise<Blob> {
  if (f.type === "image/gif" && f.size <= STICKER_SIZE) return f;
  const url = URL.createObjectURL(f);
  try {
    const i = new Image(); await new Promise<void>((yes, no) => { i.onload = () => yes(); i.onerror = () => no(new Error(tr("เปิดรูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG", "Can't open this photo. Try JPG or PNG.", "无法打开此图片，请使用 JPG 或 PNG"))); i.src = url; });
    const k = Math.min(1, EDGE / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
    const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height);
    return await new Promise((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error("canvas"))), "image/webp", 0.9));
  } finally { URL.revokeObjectURL(url); }
}

export function EmojiPicker({ at, onClose, onEmoji, onSticker }: { at: PopAt; onClose: () => void; onEmoji: (e: string) => void; /** ไม่ส่งมา = แสดงเฉพาะอีโมจิ */ onSticker?: (id: string) => void }) {
  const [tab, setTab] = useState(onSticker && get(TAB) === "sticker" ? "sticker" : "emoji"), [recent] = useState(() => get(RECENT).split(" ").filter(Boolean)), body = useRef<HTMLDivElement>(null);
  const pick = (e: string) => { put(RECENT, [e, ...get(RECENT).split(" ").filter((x) => x && x !== e)].slice(0, 16).join(" ")); onEmoji(e); };
  const group = (key: string, label: string, list: string[]) => <section key={key} data-set={key}><p className="px-1 pb-1 pt-2 text-[11.5px] text-muted">{label}</p><div className="grid grid-cols-8">{list.map((e) => <button key={e} type="button" aria-label={e} onClick={() => pick(e)} className="h-9 rounded-lg grid place-items-center text-[21px] leading-none hover:bg-surface2">{e}</button>)}</div></section>;
  const go = (k: string) => { const el = body.current, s = el?.querySelector<HTMLElement>(`[data-set=${k}]`); if (el && s) el.scrollTo({ top: s.offsetTop - el.offsetTop, behavior: "smooth" }); };
  return <PopMenu at={at} up role="dialog" width={336} label={tr("อีโมจิและสติกเกอร์", "Emoji and stickers", "表情与贴纸")} onClose={onClose} className="!p-0 !overflow-hidden" data-guide="chat-emoji-panel">
    <div className="flex h-[min(360px,calc(100dvh-120px))] flex-col">
      {onSticker ? <div role="tablist" className="flex gap-1 p-2 border-b border-line shrink-0">{([["emoji", tr("อีโมจิ", "Emoji", "表情")], ["sticker", tr("สติกเกอร์", "Stickers", "贴纸")]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); put(TAB, k); }} className={clsx("h-8 px-3.5 rounded-full text-[12.5px]", tab === k ? "bg-surface2 text-ink font-medium" : "text-muted hover:text-ink")}>{l}</button>)}</div> : null}
      {tab === "emoji" ? <>
        <div ref={body} className="flex-1 overflow-y-auto overscroll-contain px-2 pb-2">{recent.length ? group("recent", tr("ใช้ล่าสุด", "Recent", "最近使用"), recent) : null}{EMOJI.map((g) => group(g.key, tr(...g.label), g.list))}</div>
        <div className="flex justify-between border-t border-line px-2 py-1 shrink-0">{EMOJI.map((g) => <button key={g.key} type="button" aria-label={tr(...g.label)} title={tr(...g.label)} onClick={() => go(g.key)} className="h-8 w-10 rounded-lg grid place-items-center text-[17px] hover:bg-surface2">{g.icon}</button>)}</div>
      </> : <Stickers onPick={onSticker!} />}
    </div>
  </PopMenu>;
}

function Stickers({ onPick }: { onPick: (id: string) => void }) {
  const [list, setList] = useState<string[] | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [tidy, setTidy] = useState(false), file = useRef<HTMLInputElement>(null);
  const load = () => chatGet<{ items: string[] }>({ kind: "stickers" }).then((j) => { setList(j.items); setErr(""); }).catch((e) => setErr((e as Error).message));
  useEffect(() => { void load(); }, []);
  const add = async (fs: File[]) => { setBusy(true); setErr(""); let bad = ""; for (const f of fs) try { const j = await uploadSticker(await toSticker(f)); setList((x) => [j.id, ...(x ?? [])]); } catch (e) { bad = (e as Error).message; } setErr(bad); setBusy(false); };
  const drop = async (id: string) => { const was = list; setList((x) => x!.filter((y) => y !== id)); try { await chatPost({ action: "sticker", id, on: false }); } catch (e) { setList(was); setErr((e as Error).message); } };
  return <div className="flex-1 overflow-y-auto overscroll-contain p-3">
    <input ref={file} type="file" multiple hidden accept="image/*" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; if (l.length) void add(l); }} />
    <div className="mb-2 flex items-center gap-2 text-[12px] text-muted"><span className="flex-1">{tidy ? tr("กดกากบาทเพื่อเอาออกจากชุดของฉัน", "Press × to remove from my set", "点击 × 从我的贴纸中移除") : tr("สติกเกอร์ของฉัน กดเพื่อส่งทันที", "My stickers. Press to send.", "我的贴纸，点击即可发送")}</span>{list?.length ? <button type="button" onClick={() => setTidy(!tidy)} className="underline underline-offset-2 hover:text-ink">{tidy ? tr("เสร็จ", "Done", "完成") : tr("จัดการ", "Manage", "管理")}</button> : null}</div>
    {err ? <p role="alert" className="mb-2 text-[12px] text-danger">{err}{list ? null : <> <button type="button" onClick={() => void load()} className="underline">{tr("ลองใหม่", "Retry", "重试")}</button></>}</p> : null}
    {!list && !err ? <div className="py-10 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></div> : null}
    {list ? <div className="grid grid-cols-4 gap-2">
      {tidy ? null : <button type="button" data-guide="chat-sticker-add" disabled={busy || list.length >= STICKER_MAX} onClick={() => file.current?.click()} className="aspect-square rounded-xl border border-dashed border-line text-muted hover:text-ink hover:border-ink/40 grid place-items-center content-center gap-1 text-[11.5px] disabled:opacity-50">{busy ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />}{tr("เพิ่มรูป", "Add", "添加")}</button>}
      {list.map((id) => <span key={id} className="relative aspect-square"><button type="button" disabled={tidy} aria-label={tr("ส่งสติกเกอร์นี้", "Send this sticker", "发送此贴纸")} onClick={() => onPick(id)} className="h-full w-full rounded-xl p-1 enabled:hover:bg-surface2"><img src={stickerUrl(id)} alt="" loading="lazy" className="h-full w-full object-contain" /></button>{tidy ? <button type="button" aria-label={tr("เอาสติกเกอร์ออก", "Remove sticker", "移除贴纸")} onClick={() => void drop(id)} className="absolute -right-1 -top-1 h-6 w-6 rounded-full bg-ink text-surface grid place-items-center"><X size={13} /></button> : null}</span>)}
    </div> : null}
    {list && !list.length && !busy ? <p className="mt-3 text-[12px] leading-snug text-muted">{tr("เพิ่มรูปจากเครื่องได้เลย รูป PNG พื้นหลังโปร่งใสและ GIF ใช้ได้ หรือกด … ที่รูปในแชทแล้วเลือก “เก็บเป็นสติกเกอร์”", "Add images from your device. Transparent PNG and GIF work too. Or press … on a photo in chat and choose Save as sticker.", "可从设备添加图片，支持透明 PNG 和 GIF；也可在聊天图片的 … 中选择「存为贴纸」。")}</p> : null}
  </div>;
}
/** เก็บสติกเกอร์/รูปในแชทเข้าชุดของฉัน */
export async function keepFrom(a: { sticker: string } | { url: string }) {
  if ("sticker" in a) return void (await chatPost({ action: "sticker", id: a.sticker, on: true }));
  const r = await fetch(a.url); if (!r.ok) throw new Error(tr("เปิดรูปนี้ไม่ได้", "Can't open this photo", "无法打开此图片"));
  await uploadSticker(await toSticker(await r.blob()));
}
