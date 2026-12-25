"use client";
// ลิงก์ของแบบฟอร์ม — ของพนักงาน /f/<ฟอร์ม> (ล็อกอินแล้วกรอกได้เลย ผลลงที่เดียวกับในแอป) และลิงก์สาธารณะ · คัดลอก QR ส่งแชท
import { useRef, useState } from "react";
import { Check, Copy, Download, ExternalLink, MessageCircle, QrCode } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { Button, Drawer } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { openChat } from "@/lib/chat-store";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import type { FormTpl } from "@/lib/forms";
import { teamLink } from "./form-text";

/** แถวลิงก์: ช่องลิงก์ + คัดลอก + QR + เปิดดู */
export function LinkRow({ path, label, name, chat }: { path: string; label: string; /** ชื่อไฟล์ QR และข้อความในแชท */ name: string; chat?: boolean }) {
  const L = useL(), emp = useSession((s) => s.employee), [ok, setOk] = useState(false), [qr, setQr] = useState(false), box = useRef<HTMLDivElement>(null), url = `${window.location.origin}${path}`;
  const save = () => { const c = box.current?.querySelector("canvas"); if (!c) return; const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `QR ${name}.png`.replace(/[\\/:*?"<>|]/g, " "); a.click(); };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><input readOnly value={url} aria-label={label} onFocus={(e) => e.target.select()} className="input h-10 flex-1 min-w-[220px] text-[13px]" />
        <Button size="sm" variant="primary" onClick={() => void navigator.clipboard?.writeText(url).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => undefined)}>{ok ? <Check size={14} /> : <Copy size={14} />}{ok ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกลิงก์", "Copy link", "复制链接")}</Button>
        <Button size="sm" aria-pressed={qr} onClick={() => setQr((v) => !v)}><QrCode size={14} />QR</Button>
        {chat && (!emp || can(emp, "chat.use")) ? <Button size="sm" onClick={() => openChat({ link: { href: path, label: name } })}><MessageCircle size={14} />{L("ส่งเข้าแชท", "Send in chat", "发到聊天")}</Button> : null}
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-9 px-2 text-[13px] text-brand hover:underline"><ExternalLink size={14} />{L("เปิดดู", "Open", "打开")}</a></div>
      {qr ? <div className="flex flex-wrap items-end gap-3"><div ref={box} className="inline-block rounded-2xl bg-white p-4 border border-line"><QRCodeCanvas value={url} size={528} marginSize={2} style={{ width: 176, height: 176 }} /></div><Button size="sm" variant="ghost" onClick={save}><Download size={14} />{L("โหลดรูป QR", "Download QR", "下载二维码")}</Button></div> : null}
    </div>
  );
}
export type LinkBranch = { id: string; name: string };
/** ลิงก์ให้พนักงานกรอก — เลือกให้เปิดที่สาขาไหนไว้ก่อนก็ได้ */
export function TeamLink({ id, name, branches }: { id: string; name: string; branches: LinkBranch[] }) {
  const L = useL(), [b, setB] = useState(""), at = branches.find((x) => x.id === b);
  return (
    <div data-guide="form-team-link" className="space-y-3">
      <p className="text-[13px] text-muted">{L("พนักงานเปิดลิงก์แล้วกรอกหรือถ่ายรูปส่งได้เลย ต้องเข้าสู่ระบบครั้งแรก ผลขึ้นในงานสาขาเหมือนกรอกในแอป", "Staff open the link, fill it in, take photos and submit. They sign in the first time. Results land in Store tasks, same as in the app.", "员工打开链接即可填写、拍照并提交，首次需登录。结果与在应用中填写一样进入门店任务。")}</p>
      {branches.length > 1 ? <label className="flex flex-wrap items-center gap-2 text-[13px]">{L("เปิดมาที่สาขา", "Open at branch", "默认门店")}<select value={b} onChange={(e) => setB(e.target.value)} className="input h-9 w-auto max-w-full text-[13px]"><option value="">{L("ให้พนักงานเลือกเอง", "Let staff choose", "由员工选择")}</option>{branches.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label> : null}
      <LinkRow path={teamLink(id, { branch: b })} label={L("ลิงก์ให้พนักงานกรอก", "Staff link", "员工填写链接")} name={at ? `${name} · ${at.name}` : name} chat />
    </div>
  );
}
/** แผงแชร์ลิงก์จากหน้ารวมแบบฟอร์ม */
export function FormLinkDrawer({ form, branches, onClose }: { form: FormTpl; branches: LinkBranch[]; onClose: () => void }) {
  const L = useL(), h = "text-[14.5px] font-semibold mb-1.5";
  return <Drawer open onClose={onClose} width="lg" title={L("แชร์ลิงก์ให้กรอก", "Share a link to fill in", "分享填写链接")} subtitle={form.name}><div className="p-5 space-y-7">
    <section><h3 className={h}>{L("ให้พนักงานกรอก", "For staff", "员工填写")}</h3><TeamLink id={form.id} name={form.name} branches={branches} /></section>
    {form.visibility === "public" && form.public_token ? <section><h3 className={h}>{L("ให้คนทั่วไปกรอก", "For anyone", "所有人填写")}</h3><p className="text-[13px] text-muted mb-3">{L("ไม่ต้องล็อกอิน คำตอบไม่มีชื่อคนกรอกและไม่ผูกกับสาขา", "No sign-in. Answers carry no name and aren't tied to a branch.", "无需登录，回复不含姓名，也不关联门店。")}</p><LinkRow path={`/share/form/${form.public_token}`} label={L("ลิงก์สาธารณะ", "Public link", "公开链接")} name={form.name} /></section> : null}
  </div></Drawer>;
}
