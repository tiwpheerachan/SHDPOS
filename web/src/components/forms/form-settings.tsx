"use client";
// ตั้งค่าแบบฟอร์ม — ใครใช้ได้ (เฉพาะฉัน · ทีม · สาธารณะ) ลิงก์สาธารณะ แบรนด์ เกณฑ์ผ่าน และคนกรอก/คนดู
import { useState } from "react";
import { Check, Copy, ExternalLink, Globe, Lock, QrCode, RefreshCw, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button, Field, Input, Select } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { bkkToday } from "@/lib/count-schedule";
import { NOT_PUBLIC, SCORED, type Visibility } from "@/lib/forms";
import { AccessEditor, type Person } from "./access-editor";
import type { Draft } from "./form-draft";
import { api, errText, visText } from "./form-text";

export function FormSettings({ d, set, brands, people, central, share, canPublish, dirty }: { d: Draft; set: (d: Draft) => void; brands: { id: string; name: string }[]; people: Person[]; central: boolean; share: boolean; canPublish: boolean; dirty: boolean }) {
  const L = useL(), bad = d.visibility === "public" ? d.fields.filter((f) => NOT_PUBLIC.includes(f.type) || f.photo_must || (f.type === "check" && f.photo_on_fail)) : [];
  const opts: { k: Visibility; icon: typeof Lock; text: string; why?: string }[] = [
    { k: "me", icon: Lock, text: L("คนอื่นไม่เห็นฟอร์มและคำตอบ มอบให้สาขาไม่ได้", "No one else sees the form or its answers; it can't be assigned", "他人看不到表单与回复，无法分派给门店"), why: !share ? L("ต้องอัปเดตฐานข้อมูลก่อน", "Needs a database update", "需先更新数据库") : !d.mine ? L("ตั้งได้เฉพาะคนที่สร้างฟอร์ม", "Only the person who made the form can choose this", "仅创建者可设置") : undefined },
    { k: "team", icon: Users, text: L("มอบเป็นงานให้สาขาหรือคนได้ ต้องล็อกอินและมีสิทธิ์", "Assign it to branches or people; sign-in and permission needed", "可分派给门店或个人，需登录并有权限") },
    { k: "public", icon: Globe, text: L("ใครมีลิงก์ก็ตอบได้ ไม่ต้องล็อกอิน เช่น ลูกค้า", "Anyone with the link can answer, no sign-in, e.g. customers", "任何有链接的人均可填写，无需登录，如顾客"), why: !share ? L("ต้องอัปเดตฐานข้อมูลก่อน", "Needs a database update", "需先更新数据库") : d.layout !== "standard" ? L("รายงานนี้มียอดขายของร้าน เปิดสาธารณะไม่ได้", "This report shows store sales, so it can't be public", "此报告含门店销售额，不能公开") : !canPublish ? L("ต้องมีสิทธิ์ “เปิดแบบฟอร์มเป็นลิงก์สาธารณะ”", "Needs the “Open forms as public links” permission", "需要「公开链接」权限") : undefined },
  ];
  return (
    <div className="mx-auto max-w-[830px] space-y-4">
      <section data-guide="form-visibility" className="rounded-2xl border border-line bg-surface p-4 space-y-3">
        <h3 className="text-[14.5px] font-semibold">{L("ใครใช้ฟอร์มนี้ได้", "Who can use this form", "谁可以使用此表单")}</h3>
        <div role="radiogroup" className="grid sm:grid-cols-3 gap-2">{opts.map(({ k, icon: I, text, why }) => { const on = d.visibility === k; return <button key={k} type="button" role="radio" aria-checked={on} disabled={!!why && !on} onClick={() => set({ ...d, visibility: k })} className={`text-left rounded-xl border p-3 disabled:opacity-55 ${on ? "border-brand bg-brand/5" : "border-line enabled:hover:bg-surface2"}`}><span className="flex items-center gap-2 text-[14px] font-medium"><I size={16} aria-hidden />{visText(k, L)}{on ? <Check size={15} className="ml-auto text-brand" /> : null}</span><span className="block text-[12.5px] text-muted mt-1">{why ?? text}</span></button>; })}</div>
        {bad.length ? <p role="alert" className="rounded-xl bg-warn/10 px-3 py-2 text-[13px]">{L("ต้องแก้ก่อนเปิดสาธารณะ (รูปถ่าย พนักงาน และตัวเลขจากระบบใช้ไม่ได้)", "Fix before going public (photos, staff and system numbers aren't allowed)", "公开前需修改（不可使用照片、员工与系统数据）")}: {bad.map((f) => f.label || "—").join(" · ")}</p> : null}
        {d.visibility === "public" ? <PublicLink d={d} set={set} dirty={dirty} /> : null}
      </section>
      <section className="rounded-2xl border border-line bg-surface p-4 grid sm:grid-cols-2 gap-4">
        <Field label={L("ใช้กับแบรนด์", "Brand", "适用品牌")}><Select value={d.brand_id} onChange={(e) => set({ ...d, brand_id: e.target.value })}>{central ? <option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option> : null}{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        {d.fields.some((f) => SCORED.includes(f.type)) ? <Field label={L(`ผ่านเมื่อได้ ${d.pass_pct}% ขึ้นไป`, `Pass at ${d.pass_pct}% or more`, `达到 ${d.pass_pct}% 即合格`)}><input type="range" min={0} max={100} step={5} value={d.pass_pct} onChange={(e) => set({ ...d, pass_pct: Number(e.target.value) })} className="w-full h-11 accent-[rgb(var(--c-brand))]" /></Field> : <p className="self-end pb-2 text-[12.5px] text-muted">{L("ฟอร์มนี้ไม่มีข้อให้คะแนน จึงไม่มีผลผ่านหรือไม่ผ่าน", "No scored questions, so there's no pass or fail", "没有计分题，因此无合格与否")}</p>}
      </section>
      {d.visibility === "me" ? null : <AccessEditor value={d.access} set={(access) => set({ ...d, access })} people={people} />}
      {d.id ? <p className="text-[12.5px] text-muted">{L("งานที่ยังไม่ส่งจะใช้คำถามใหม่ทันที ผลที่ส่งแล้วไม่เปลี่ยน", "Unsent tasks use the new questions right away; submitted results don't change", "未提交的任务立即使用新问题；已提交结果不变")}</p> : null}
    </div>
  );
}

function PublicLink({ d, set, dirty }: { d: Draft; set: (d: Draft) => void; dirty: boolean }) {
  const L = useL(), toast = useToast(), [ok, setOk] = useState(false), [qr, setQr] = useState(false), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), o = d.public_opts, url = d.public_token ? `${window.location.origin}/share/form/${d.public_token}` : "";
  const up = (p: Partial<Draft["public_opts"]>) => set({ ...d, public_opts: { ...o, ...p } });
  const renew = async () => { setBusy(true); try { const r = await api<{ public_token: string }>("/api/forms", { action: "form_link", id: d.id }); set({ ...d, public_token: r.public_token }); setAsk(false); toast.push({ tone: "ok", title: L("เปลี่ยนลิงก์แล้ว ลิงก์เดิมใช้ไม่ได้", "New link made; the old one stopped working", "已更换链接，旧链接失效") }); } catch (e) { toast.push({ tone: "danger", title: L("เปลี่ยนลิงก์ไม่สำเร็จ", "Couldn't change the link", "更换失败"), body: errText(e) }); } finally { setBusy(false); } };
  return (
    <div className="space-y-3 border-t border-line pt-3">
      {url ? <><div className="flex flex-wrap items-center gap-2"><input readOnly value={url} aria-label={L("ลิงก์สาธารณะ", "Public link", "公开链接")} onFocus={(e) => e.target.select()} className="input h-10 flex-1 min-w-[220px] text-[13px]" />
        <Button size="sm" variant="primary" onClick={() => void navigator.clipboard?.writeText(url).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => undefined)}>{ok ? <Check size={14} /> : <Copy size={14} />}{ok ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกลิงก์", "Copy link", "复制链接")}</Button>
        <Button size="sm" aria-pressed={qr} onClick={() => setQr((v) => !v)}><QrCode size={14} />QR</Button><a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 h-9 px-2 text-[13px] text-brand hover:underline"><ExternalLink size={14} />{L("เปิดดู", "Open", "打开")}</a></div>
        {qr ? <div className="inline-block rounded-2xl bg-white p-4 border border-line"><QRCodeSVG value={url} size={176} /></div> : null}
        {ask ? <p className="flex flex-wrap items-center gap-2 text-[13px]"><span>{L("ลิงก์และ QR เดิมจะใช้ไม่ได้ทันที", "The current link and QR stop working right away", "当前链接与二维码将立即失效")}</span><Button size="sm" variant="danger" loading={busy} onClick={() => void renew()}>{L("เปลี่ยนลิงก์", "Change link", "更换链接")}</Button><Button size="sm" variant="ghost" onClick={() => setAsk(false)}>{L("ไม่เปลี่ยน", "Keep it", "保留")}</Button></p> : <button type="button" onClick={() => setAsk(true)} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink"><RefreshCw size={13} />{L("เปลี่ยนลิงก์ใหม่", "Make a new link", "生成新链接")}</button>}</>
        : <p className="text-[13px]">{L("กดบันทึก แล้วลิงก์กับ QR จะขึ้นตรงนี้", "Save the form and the link and QR appear here", "保存后链接与二维码会显示在此")}</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label={L("รับคำตอบถึงวันที่ (ไม่บังคับ)", "Accept answers until (optional)", "截止日期（可选）")}><Input type="date" min={bkkToday()} value={o.until ?? ""} onChange={(e) => up({ until: e.target.value || undefined })} /></Field>
        <Field label={L("รับไม่เกินกี่คำตอบ (ไม่บังคับ)", "Maximum answers (optional)", "最多回复数（可选）")}><Input inputMode="numeric" value={o.limit ?? ""} onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); up({ limit: n || undefined }); }} /></Field>
      </div>
      <Field label={L("ข้อความหลังส่งเสร็จ (ไม่บังคับ)", "Message after sending (optional)", "提交后的留言（可选）")}><Input value={o.thanks ?? ""} maxLength={300} placeholder={L("ขอบคุณค่ะ ได้รับคำตอบแล้ว", "Thank you, we got your answers", "谢谢，已收到您的回复")} onChange={(e) => up({ thanks: e.target.value })} /></Field>
      {url && dirty ? <p className="text-[12.5px] text-warn">{L("คนที่เปิดลิงก์จะเห็นที่แก้หลังจากกดบันทึก", "People see your changes after you save", "保存后访问者才能看到修改")}</p> : null}
    </div>
  );
}
