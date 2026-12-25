"use client";
// กลุ่มแชท: รูปกลุ่ม (รูปจริงหรืออีโมจิ+สี) · ชื่อ · รายละเอียด · ผู้ดูแลหลายคน · กติกาของกลุ่ม
import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowLeft, Camera, ImagePlus, Loader2, MoreHorizontal, Pencil, Search, ShieldCheck, ShieldOff, UserMinus, UserPlus, Users } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { tr } from "@/lib/i18n/tr";
import { chatPost, uploadGroupPhoto, useChat } from "@/lib/chat-store";
import { GROUP_ABOUT_MAX, GROUP_COLORS, type ChatMember, type ChatThread, type GroupInfo, type GroupLook, type WhoCan } from "@/lib/chat-types";
import { Icon, MenuItem, SureItem } from "./chat-parts";
import { atOf, PopMenu, type PopAt } from "./pop-menu";
import { Who } from "./person-card";

const EMOJI = ["🏬", "🛒", "📦", "🚚", "🤖", "🎧", "🔋", "📱", "🚗", "🧹", "💡", "🛠️", "📣", "📊", "🧾", "🎯", "🎓", "🤝", "⭐", "🔥", "🎉", "❤️", "☕", "🌈"];
export type LookDraft = { blob: Blob; url: string } | { emoji: string | null; color: string | null };
export const saveLook = (thread: string, v: LookDraft) => ("blob" in v ? uploadGroupPhoto(thread, v.blob) : chatPost({ action: "look", thread, ...v }));

/** รูปกลุ่มวงกลม · url = รูปที่เพิ่งครอบยังไม่บันทึก */
export function GroupIcon({ thread, look, url, size }: { thread?: string; look?: GroupLook | null; url?: string; size: number }) {
  const src = url ?? (thread && look?.photo ? `/api/chat?kind=icon&thread=${thread}&v=${look.photo}` : ""), [bad, setBad] = useState("");
  if (src && bad !== src) return <img src={src} alt="" width={size} height={size} onError={() => setBad(src)} className="rounded-full object-cover bg-surface2 ring-1 ring-line" style={{ width: size, height: size }} />;
  return <span className="rounded-full grid place-items-center text-white leading-none" style={{ width: size, height: size, background: look?.color ?? "linear-gradient(135deg, #1b64be, #6a4ce2)" }}>{look?.emoji ? <span style={{ fontSize: size * 0.5 }}>{look.emoji}</span> : <Users size={size * 0.45} />}</span>;
}

const BOX = 240, OUT = 320;
/** เลื่อน/ซูมรูปให้พอดีวงกลม → jpeg จัตุรัส */
export function Crop({ img, onDone, onCancel }: { img: HTMLImageElement; onDone: (b: Blob) => void; onCancel: () => void }) {
  const [z, setZ] = useState(1), [p, setP] = useState({ x: 0, y: 0 }), from = useRef<{ x: number; y: number } | null>(null), k = (BOX / Math.min(img.naturalWidth, img.naturalHeight)) * z, w = img.naturalWidth * k, h = img.naturalHeight * k;
  const keep = (x: number, y: number, W = w, H = h) => ({ x: Math.min((W - BOX) / 2, Math.max((BOX - W) / 2, x)), y: Math.min((H - BOX) / 2, Math.max((BOX - H) / 2, y)) });
  const zoom = (v: number) => { const r = v / z; setZ(v); setP(keep(p.x * r, p.y * r, w * r, h * r)); };
  const done = () => { const c = document.createElement("canvas"), r = OUT / BOX; c.width = c.height = OUT; const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, OUT, OUT); g.imageSmoothingQuality = "high"; g.drawImage(img, ((BOX - w) / 2 + p.x) * r, ((BOX - h) / 2 + p.y) * r, w * r, h * r); c.toBlob((b) => b && onDone(b), "image/jpeg", 0.86); };
  return <div className="flex flex-col items-center gap-4">
    <div data-crop tabIndex={0} role="img" aria-label={tr("ลากเพื่อจัดตำแหน่งรูป", "Drag to position the photo", "拖动调整位置")} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX - p.x, y: e.clientY - p.y }; }} onPointerMove={(e) => from.current && setP(keep(e.clientX - from.current.x, e.clientY - from.current.y))} onPointerUp={() => (from.current = null)} onPointerCancel={() => (from.current = null)}
      onKeyDown={(e) => { const d = ({ ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); setP(keep(p.x + d[0], p.y + d[1])); } }}
      className="relative overflow-hidden rounded-full bg-surface2 ring-1 ring-line cursor-grab active:cursor-grabbing touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-violet-500" style={{ width: BOX, height: BOX }}>
      <img src={img.src} alt="" draggable={false} className="absolute max-w-none pointer-events-none" style={{ width: w, height: h, left: (BOX - w) / 2 + p.x, top: (BOX - h) / 2 + p.y }} /></div>
    <label className="w-full max-w-[240px] flex items-center gap-3 text-[12px] text-muted">{tr("ซูม", "Zoom", "缩放")}<input type="range" min={1} max={4} step={0.01} value={z} onChange={(e) => zoom(+e.target.value)} className="flex-1 accent-violet-600" /></label>
    <div className="flex gap-2"><Button onClick={onCancel}>{tr("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" onClick={done}>{tr("ใช้รูปนี้", "Use this photo", "使用此图片")}</Button></div>
  </div>;
}

/** หน้าแก้รูปกลุ่ม: รูปจริง หรืออีโมจิ + สี */
export function LookEditor({ thread, look, draft, onSave, onBack }: { thread?: string; look: GroupLook | null; draft?: LookDraft | null; onSave: (v: LookDraft) => Promise<void>; onBack: () => void }) {
  const was = draft && !("blob" in draft) ? draft : look, [v, setV] = useState<LookDraft | null>(draft ?? null), [img, setImg] = useState<HTMLImageElement | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(""), file = useRef<HTMLInputElement>(null);
  const mark = v && !("blob" in v) ? v : { emoji: was?.emoji ?? null, color: was?.color ?? null }, set = (p: Partial<{ emoji: string | null; color: string | null }>) => setV({ ...mark, ...p });
  const read = (f?: File) => { setErr(""); if (!f) return; const url = URL.createObjectURL(f), i = new Image(); i.onload = () => (i.naturalWidth ? setImg(i) : setErr(tr("เปิดรูปนี้ไม่ได้", "Can't open this photo", "无法打开此图片"))); i.onerror = () => { URL.revokeObjectURL(url); setErr(tr("เปิดรูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG", "Can't open this photo. Try JPG or PNG.", "无法打开此图片，请使用 JPG 或 PNG")); }; i.src = url; };
  const save = async () => { if (!v) return; setBusy(true); setErr(""); try { await onSave(v); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <div className="absolute inset-0 z-30 bg-surface flex flex-col" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); read([...e.dataTransfer.files].find((f) => f.type.startsWith("image/"))); }}>
    <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><Icon label={tr("กลับ", "Back", "返回")} onClick={onBack}><ArrowLeft size={17} /></Icon><p className="text-[14px] font-semibold flex-1">{tr("รูปกลุ่ม", "Group photo", "群头像")}</p>{img ? null : <Button variant="primary" disabled={!v} loading={busy} onClick={() => void save()}>{tr("บันทึก", "Save", "保存")}</Button>}</header>
    <div className="flex-1 overflow-y-auto p-4"><div className="mx-auto max-w-[380px] space-y-5">
      {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
      {img ? <Crop img={img} onCancel={() => setImg(null)} onDone={(blob) => { setV({ blob, url: URL.createObjectURL(blob) }); setImg(null); }} /> : <>
        <div className="flex flex-col items-center gap-3"><GroupIcon thread={thread} look={v ? { photo: null, ...mark } : look} url={v && "blob" in v ? v.url : undefined} size={112} /><Button onClick={() => file.current?.click()}><ImagePlus size={15} />{tr("เลือกรูปจากเครื่อง", "Choose a photo", "选择图片")}</Button></div>
        <section><p className="text-[12.5px] font-medium mb-2">{tr("หรือใช้อีโมจิ", "Or use an emoji", "或使用表情")}</p><div className="grid grid-cols-8 gap-1">{EMOJI.map((e) => <button key={e} type="button" aria-label={e} aria-pressed={!!v && mark.emoji === e} onClick={() => set({ emoji: mark.emoji === e && v ? null : e })} className={clsx("aspect-square rounded-full grid place-items-center text-[19px] hover:bg-surface2", mark.emoji === e && "bg-surface2 ring-2 ring-violet-500")}>{e}</button>)}</div></section>
        <section><p className="text-[12.5px] font-medium mb-2">{tr("สีพื้น", "Background colour", "背景颜色")}</p><div className="flex flex-wrap gap-2.5">{GROUP_COLORS.map((c) => <button key={c} type="button" aria-label={`${tr("สี", "Colour", "颜色")} ${c}`} aria-pressed={mark.color === c} onClick={() => set({ color: c })} className={clsx("h-8 w-8 rounded-full ring-offset-2 ring-offset-surface", mark.color === c && "ring-2 ring-ink")} style={{ background: c }} />)}</div></section></>}
    </div></div>
  </div>;
}

/** หัวข้อมูลกลุ่ม: รูป ชื่อ รายละเอียด แก้ได้ในที่ */
export function GroupHead({ t, onPhoto, refresh }: { t: ChatThread; onPhoto: () => void; refresh: () => Promise<void> }) {
  const can = useChat((s) => s.can.group) && (t.mine || t.info?.edit === "all"), [on, setOn] = useState<"" | "title" | "about">(""), [v, setV] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const start = (k: "title" | "about") => { setErr(""); setV(k === "title" ? t.title : t.info?.about ?? ""); setOn(k); };
  const save = async () => { setBusy(true); setErr(""); try { await chatPost(on === "title" ? { action: "rename", thread: t.id, title: v } : { action: "about", thread: t.id, about: v }); await refresh(); setOn(""); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const field = "w-full rounded-xl border border-line bg-surface px-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50", esc = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOn(""); } };
  const acts = <div className="flex justify-center gap-2 mt-2"><Button onClick={() => setOn("")}>{tr("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={busy} disabled={on === "title" && !v.trim()} onClick={() => void save()}>{tr("บันทึก", "Save", "保存")}</Button></div>, about = t.info?.about ?? "";
  return <section data-guide="chat-group-info" className="text-center pt-2">
    <div className="relative inline-block"><GroupIcon thread={t.id} look={t.info} size={88} />{can && t.info ? <button type="button" aria-label={tr("เปลี่ยนรูปกลุ่ม", "Change group photo", "更换群头像")} title={tr("เปลี่ยนรูปกลุ่ม", "Change group photo", "更换群头像")} onClick={onPhoto} className="absolute -right-1 -bottom-1 h-8 w-8 rounded-full bg-surface border border-line shadow grid place-items-center hover:bg-surface2"><Camera size={15} /></button> : null}</div>
    {on === "title" ? <div className="mt-3"><input autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { esc(e); if (e.key === "Enter" && !e.nativeEvent.isComposing && v.trim()) void save(); }} maxLength={120} aria-label={tr("ชื่อกลุ่ม", "Group name", "群组名称")} className={clsx(field, "h-10 text-center")} />{acts}</div>
      : <p className="mt-3 text-[16px] font-semibold leading-snug break-words"><span translate="no">{t.title}</span>{can ? <button type="button" aria-label={tr("เปลี่ยนชื่อกลุ่ม", "Rename group", "修改群名")} title={tr("เปลี่ยนชื่อกลุ่ม", "Rename group", "修改群名")} onClick={() => start("title")} className="ml-1 p-1.5 align-middle text-muted hover:text-ink"><Pencil size={13} /></button> : null}</p>}
    {on === "about" ? <div className="mt-2"><textarea autoFocus rows={4} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={esc} maxLength={GROUP_ABOUT_MAX} placeholder={tr("กลุ่มนี้ไว้คุยเรื่องอะไร มีข้อตกลงอะไรบ้าง", "What is this group for? Any ground rules?", "本群用途及注意事项")} aria-label={tr("รายละเอียดกลุ่ม", "Group description", "群简介")} className={clsx(field, "py-2 text-left")} /><p className="text-right text-[11px] text-muted tnum">{v.length}/{GROUP_ABOUT_MAX}</p>{acts}</div>
      : about ? <p className="mt-1 text-[12.5px] text-muted whitespace-pre-wrap break-words">{about}{can ? <button type="button" aria-label={tr("แก้รายละเอียดกลุ่ม", "Edit description", "修改群简介")} onClick={() => start("about")} className="ml-1 p-1 align-middle hover:text-ink"><Pencil size={12} /></button> : null}</p>
      : can && t.info ? <button type="button" onClick={() => start("about")} className="mt-1 text-[12.5px] text-muted hover:text-ink underline underline-offset-2">{tr("เพิ่มรายละเอียดกลุ่ม", "Add a description", "添加群简介")}</button> : null}
    {err ? <p role="alert" className="mt-2 text-[12.5px] text-danger">{err}</p> : null}
  </section>;
}

/** กติกา: ใครแก้กลุ่ม เพิ่มคน ส่งข้อความได้ (ผู้ดูแลตั้ง) */
export function GroupRules({ t, info, refresh }: { t: ChatThread; info: GroupInfo; refresh: () => Promise<void> }) {
  const can = useChat((s) => s.can.group) && t.mine, [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const rows: ["edit" | "add" | "post", string][] = [["edit", tr("แก้ชื่อ รูป รายละเอียด", "Edit name, photo, description", "修改名称、头像、简介")], ["add", tr("เพิ่มสมาชิก", "Add members", "添加成员")], ["post", tr("ส่งข้อความ", "Send messages", "发送消息")]];
  const name = (w: WhoCan) => (w === "all" ? tr("ทุกคน", "Everyone", "所有人") : tr("เฉพาะผู้ดูแล", "Admins only", "仅管理员"));
  const set = async (k: string, w: string) => { setBusy(k); setErr(""); try { await chatPost({ action: "rules", thread: t.id, [k]: w }); await refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); } };
  return <section data-guide="chat-group-rules"><p className="text-[13px] font-semibold mb-1">{tr("ใครทำอะไรได้บ้าง", "Who can do what", "成员权限")}</p>
    {rows.map(([k, l]) => <label key={k} className="flex items-center gap-2 min-h-10 text-[13px]"><span className="flex-1 min-w-0">{l}</span>{busy === k ? <Loader2 size={13} className="animate-spin text-muted" /> : null}{can ? <select value={info[k]} disabled={!!busy} onChange={(e) => void set(k, e.target.value)} className="input h-8 !w-auto text-[12.5px]"><option value="all">{name("all")}</option><option value="admin">{name("admin")}</option></select> : <span className="text-muted">{name(info[k])}</span>}</label>)}
    {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}</section>;
}

/** สมาชิก: ผู้ดูแลขึ้นก่อน · ค้นชื่อ · ตั้งผู้ดูแล/นำออก */
export function Members({ t, me, onAdd, run }: { t: ChatThread; me: string; onAdd: () => void; run: (b: Record<string, unknown>) => void }) {
  const [q, setQ] = useState(""), [menu, setMenu] = useState<{ m: ChatMember; at: PopAt } | null>(null), set = useChat((s) => s.can.look), group = t.kind === "group", k = q.trim().toLowerCase();
  useEffect(() => { if (menu && !t.members.some((m) => m.pid === menu.m.pid)) setMenu(null); }, [t.members, menu]);
  const list = [...t.members].sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner")).filter((m) => !k || `${m.name} ${m.title ?? ""} ${m.branch}`.toLowerCase().includes(k)), act = (b: Record<string, unknown>) => { setMenu(null); run(b); };
  const tag = (x: ReactNode) => <span className="shrink-0 text-[11px] text-violet-700 dark:text-violet-300">{x}</span>;
  return <section data-guide="chat-members"><div className="flex items-center mb-1.5"><p className="text-[13px] font-semibold">{tr("สมาชิก", "Members", "成员")} <span className="text-muted font-normal tnum">{t.members.length}</span></p>{group && (t.mine || t.info?.add !== "admin") ? <button type="button" onClick={onAdd} className="ml-auto h-8 px-2.5 rounded-lg text-[12.5px] hover:bg-surface2 inline-flex items-center gap-1.5"><UserPlus size={14} />{tr("เพิ่ม", "Add", "添加")}</button> : null}</div>
    {t.members.length > 8 ? <div className="relative mb-1.5"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาสมาชิก", "Search members", "搜索成员")} className="w-full h-9 rounded-xl bg-surface2 pl-8 pr-3 text-[12.5px] outline-none focus:ring-2 focus:ring-violet-500/50" /></div> : null}
    <ul>{list.map((m) => <li key={m.pid} className="flex items-center gap-1 py-1.5"><Who pid={m.pid} name={m.name} avatar={m.avatar} className="min-w-0 flex-1 flex items-center gap-3 text-left !rounded-lg"><Avatar name={m.name} src={m.avatar} size={32} /><span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><span className="text-[13px] truncate" translate="no">{m.name}{m.pid === me ? ` (${tr("ฉัน", "me", "我")})` : ""}</span>{group && m.role === "owner" ? tag(tr("ผู้ดูแล", "Admin", "管理员")) : null}</span><span className="block text-[11.5px] text-muted truncate">{[m.title, m.branch].filter(Boolean).join(" · ")}</span></span></Who>
      {group && t.mine && (m.pid !== me || (set && m.role === "owner" && t.members.filter((x) => x.role === "owner").length > 1)) && (set || m.pid !== me) ? <button type="button" aria-label={`${tr("จัดการสมาชิก", "Manage member", "管理成员")} ${m.name}`} aria-expanded={menu?.m.pid === m.pid} onClick={(e) => setMenu(menu ? null : { m, at: atOf(e.currentTarget) })} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2 hover:text-ink shrink-0"><MoreHorizontal size={15} /></button> : null}</li>)}</ul>
    {k && !list.length ? <p className="py-4 text-center text-[12.5px] text-muted">{tr("ไม่พบสมาชิก", "No members found", "未找到成员")}</p> : null}
    {menu ? <PopMenu at={menu.at} end width={224} label={tr("จัดการสมาชิก", "Manage member", "管理成员")} onClose={() => setMenu(null)}>
      {set ? menu.m.role === "owner" ? <MenuItem icon={<ShieldOff size={14} />} onClick={() => act({ action: "admin", pid: menu.m.pid, on: false })}>{tr("เอาออกจากผู้ดูแล", "Remove as admin", "取消管理员")}</MenuItem> : <MenuItem icon={<ShieldCheck size={14} />} onClick={() => act({ action: "admin", pid: menu.m.pid, on: true })}>{tr("ตั้งเป็นผู้ดูแล", "Make admin", "设为管理员")}</MenuItem> : null}
      {menu.m.pid !== me ? <SureItem icon={<UserMinus size={14} />} label={tr("นำออกจากกลุ่ม", "Remove from group", "移出群组")} sure={tr("กดอีกครั้งเพื่อนำออก", "Click again to remove", "再次点击确认移出")} onClick={() => act({ action: "remove", pid: menu.m.pid })} /> : null}
    </PopMenu> : null}
  </section>;
}
