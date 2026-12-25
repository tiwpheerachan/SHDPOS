"use client";
// แก้โปรไฟล์ตัวเอง: รูป ชื่อเล่น เบอร์ติดต่อ · ชื่อจริง ตำแหน่ง แผนก หัวหน้ามาจาก Feishu แก้ที่นี่ไม่ได้
import { useRef, useState } from "react";
import { ArrowLeft, Camera } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { tr } from "@/lib/i18n/tr";
import { chatPost, useChat } from "@/lib/chat-store";
import { NICK_MAX, type ChatProfile } from "@/lib/chat-types";
import { useCentral } from "@/lib/sso/use-central";
import { useSession } from "@/lib/store/session";
import { Icon } from "./chat-parts";
import { Crop } from "./group-settings";

const dataUrl = (b: Blob) => new Promise<string>((yes, no) => { const r = new FileReader(); r.onload = () => yes(String(r.result)); r.onerror = () => no(new Error("read")); r.readAsDataURL(b); });

export function ProfileEditor({ d, onClose }: { d: ChatProfile; onClose: (saved: boolean) => void }) {
  const mine = d.mine!, [nick, setNick] = useState(mine.nick), [phone, setPhone] = useState(d.phone ?? ""), [pic, setPic] = useState<{ data: string } | "feishu" | null>(null), [img, setImg] = useState<HTMLImageElement | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(""), file = useRef<HTMLInputElement>(null);
  const read = (f?: File) => { setErr(""); if (!f) return; const url = URL.createObjectURL(f), i = new Image(); i.onload = () => (i.naturalWidth ? setImg(i) : setErr(tr("เปิดรูปนี้ไม่ได้", "Can't open this photo", "无法打开此图片"))); i.onerror = () => { URL.revokeObjectURL(url); setErr(tr("เปิดรูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG", "Can't open this photo. Try JPG or PNG.", "无法打开此图片，请使用 JPG 或 PNG")); }; i.src = url; };
  const dirty = !!pic || nick.trim() !== mine.nick || phone.trim() !== (d.phone ?? "");
  const save = async () => {
    setBusy(true); setErr("");
    try { await chatPost({ action: "profile", nick, phone, ...(pic ? { photo: pic === "feishu" ? null : pic.data } : {}) }); } catch (e) { setErr((e as Error).message); setBusy(false); return; }
    // รูปกับชื่อบนแถบเมนูและรายชื่อห้องเปลี่ยนตามทันที
    void Promise.allSettled([useSession.getState().refreshEmployee(), useCentral.getState().refresh(), useChat.getState().loadThreads()]);
    onClose(true);
  };
  const field = "mt-1.5 w-full h-11 rounded-xl border border-line bg-surface px-3 text-[14px] outline-none focus:ring-2 focus:ring-violet-500/50", src = pic === "feishu" ? null : pic ? pic.data : d.avatar;
  const fixed = [[tr("ชื่อ", "Name", "姓名"), mine.full], [tr("ตำแหน่ง", "Job title", "职位"), d.title], [tr("แผนก", "Department", "部门"), d.departments.join(", ")], [tr("หัวหน้า", "Manager", "上级"), d.boss?.name], [tr("ประจำสาขา", "Branch", "所在门店"), d.home?.name]] as const;
  return <div role="dialog" aria-label={tr("แก้ไขโปรไฟล์", "Edit profile", "编辑资料")} data-guide="chat-profile-form" className="absolute inset-0 z-40 bg-surface flex flex-col" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); if (img) setImg(null); else onClose(false); } }}>
    <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><Icon label={tr("กลับ", "Back", "返回")} onClick={() => (img ? setImg(null) : onClose(false))}><ArrowLeft size={17} /></Icon><p className="text-[14px] font-semibold flex-1">{tr("แก้ไขโปรไฟล์", "Edit profile", "编辑资料")}</p>{img ? null : <Button variant="primary" disabled={!dirty} loading={busy} onClick={() => void save()}>{tr("บันทึก", "Save", "保存")}</Button>}</header>
    <div className="flex-1 overflow-y-auto p-4"><div className="mx-auto max-w-[380px]">
      {err ? <p role="alert" className="mb-3 text-[12.5px] text-danger">{err}</p> : null}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
      {img ? <Crop img={img} onCancel={() => setImg(null)} onDone={(b) => { setImg(null); dataUrl(b).then((data) => setPic({ data })).catch(() => setErr(tr("เปิดรูปนี้ไม่ได้", "Can't open this photo", "无法打开此图片"))); }} /> : <>
        <div className="flex flex-col items-center gap-2 pt-2"><div className="relative"><Avatar name={mine.full} src={src} size={104} /><button type="button" aria-label={tr("เปลี่ยนรูปโปรไฟล์", "Change photo", "更换头像")} title={tr("เปลี่ยนรูปโปรไฟล์", "Change photo", "更换头像")} onClick={() => file.current?.click()} className="absolute -right-1 -bottom-1 h-9 w-9 rounded-full bg-surface border border-line shadow grid place-items-center hover:bg-surface2"><Camera size={16} /></button></div>
          {pic === "feishu" ? <p className="text-[12.5px] text-muted text-center">{tr("จะกลับไปใช้รูปจาก Feishu เมื่อกดบันทึก", "Your Feishu photo returns when you save", "保存后将恢复为飞书头像")}</p> : mine.own || pic ? <button type="button" onClick={() => setPic(mine.own ? "feishu" : null)} className="text-[12.5px] text-muted hover:text-ink underline underline-offset-2">{tr("ใช้รูปจาก Feishu", "Use my Feishu photo", "使用飞书头像")}</button> : null}</div>
        <label className="mt-6 block text-[12.5px] font-medium">{tr("ชื่อเล่น", "Nickname", "昵称")}<input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={NICK_MAX} autoComplete="off" className={field} /></label>
        <p className="mt-1 text-[12px] text-muted">{tr("แสดงคู่กับชื่อจริงในแชท และใช้แทนชื่อในหน้าร้าน", "Shown beside your name in chat, and used as your name in the store screens", "在聊天中与姓名一起显示，并在门店页面中作为您的称呼")}</p>
        <label className="mt-4 block text-[12.5px] font-medium">{tr("เบอร์ติดต่อ", "Contact number", "联系电话")}<input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" maxLength={24} autoComplete="tel" className={field} /></label>
        <p className="mt-1 text-[12px] text-muted">{tr("เพื่อนร่วมงานที่เปิดดูโปรไฟล์จะเห็นเบอร์นี้ เว้นว่างได้", "Colleagues who open your profile will see this. Optional.", "打开您资料的同事会看到此号码，可留空")}</p>
        <dl className="mt-6 border-t border-line pt-3">{fixed.map(([k, v]) => <div key={k} className="flex gap-3 py-1.5 text-[13px]"><dt className="w-[86px] shrink-0 text-muted">{k}</dt><dd className="min-w-0 flex-1 break-words">{v || <span className="text-muted">{tr("ยังไม่ระบุ", "Not set", "未填写")}</span>}</dd></div>)}</dl>
        <p className="mt-2 text-[12px] leading-snug text-muted">{tr("ชื่อ ตำแหน่ง แผนก และหัวหน้ามาจาก Feishu ส่วนสาขาให้ผู้จัดการพนักงานแก้ให้", "Name, title, department and manager come from Feishu. Ask your staff manager to change the branch.", "姓名、职位、部门和上级来自飞书；门店请联系员工管理者修改。")}</p>
      </>}
    </div></div>
  </div>;
}
