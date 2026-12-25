"use client";
// ตั้งค่าแจ้งเตือน + เสียงแชท (จำไว้ในเครื่องนี้) — เปิด/ปิด · ความดัง · เลือกเสียง · เสียงคำขอ · ตอนสลับแท็บ
import { useEffect, useState } from "react";
import clsx from "clsx";
import { askDesk, deskState, type DeskState } from "@/lib/chat-notify";
import { Bell, BellOff, Play } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { playSound, useSound, type Tone } from "@/lib/chat-sound";
import { Icon } from "./chat-parts";
import { atOf, PopMenu, type PopAt } from "./pop-menu";

const Switch = ({ on, label, hint, onChange, disabled }: { on: boolean; label: string; hint?: string; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="w-full flex items-center gap-3 text-left py-2 disabled:opacity-40">
    <span className="min-w-0 flex-1"><span className="block text-[13px]">{label}</span>{hint ? <span className="block text-[11.5px] text-muted leading-snug">{hint}</span> : null}</span>
    <span className={clsx("h-6 w-10 rounded-full p-0.5 shrink-0 transition-colors", on ? "bg-ok" : "bg-line")}><span className={clsx("block h-5 w-5 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} /></span>
  </button>);

export function SoundButton() {
  const s = useSound(), [at, setAt] = useState<PopAt | null>(null), [ds, setDs] = useState<DeskState>("none");
  useEffect(() => { s.init(); setDs(deskState()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tones: [Tone, string, string][] = [["shd", tr("กระดิ่ง SHD", "SHD chime", "SHD 铃音"), tr("เสียงประจำแอป", "Our signature", "应用专属音")], ["drop", tr("หยดน้ำ", "Droplet", "水滴"), tr("นุ่ม สั้น", "Soft, short", "柔和短促")], ["wood", tr("เคาะไม้", "Wood knock", "木琴"), tr("ชัดในร้านเสียงดัง", "Clear in a noisy shop", "嘈杂店内也清晰")]];
  return <>
    <span onClick={(e) => setAt(at ? null : atOf(e.currentTarget))}><Icon data-guide="chat-sound" label={tr("ตั้งค่าแจ้งเตือน", "Notification settings", "通知设置")} active={!!at} onClick={() => undefined}>{s.on || s.pop ? <Bell size={16} /> : <BellOff size={16} />}</Icon></span>
    {at ? <PopMenu at={at} end role="dialog" width={292} label={tr("ตั้งค่าแจ้งเตือน", "Notification settings", "通知设置")} onClose={() => setAt(null)} className="!p-3.5">
      <Switch on={s.pop} label={tr("เด้งบอกในแอป", "Pop up in the app", "应用内弹出提醒")} hint={tr("บอกชื่อคนส่ง กดแล้วเปิดห้องนั้น", "Shows the sender. Press to open the chat.", "显示发送人，点击打开聊天")} onChange={(pop) => s.save({ pop })} />
      <Switch disabled={ds === "none" || ds === "blocked"} on={s.desk && ds === "ok"} label={tr("แจ้งเตือนของเครื่อง", "Desktop notifications", "系统通知")} hint={ds === "none" ? tr("เบราว์เซอร์นี้ไม่รองรับ", "This browser doesn't support it", "此浏览器不支持") : ds === "blocked" ? tr("ถูกบล็อกไว้ เปิดได้ที่ไอคอนข้างที่อยู่เว็บ", "Blocked. Allow it from the icon beside the address.", "已被阻止，请在地址栏旁的图标中允许") : tr("ขึ้นเมื่อใช้โปรแกรมอื่นอยู่ แต่ต้องเปิดแท็บนี้ไว้", "Shown while you use other apps. Keep this tab open.", "使用其他程序时显示，需保持此标签页打开")} onChange={(desk) => { if (!desk) { s.save({ desk }); return; } void askDesk().then((r) => { setDs(r); s.save({ desk: r === "ok" }); }); }} />
      <Switch on={s.preview} label={tr("แสดงเนื้อหาข้อความ", "Show message text", "显示消息内容")} hint={tr("ปิดไว้ถ้าลูกค้าเห็นหน้าจอนี้", "Turn off if customers can see this screen", "若顾客能看到此屏幕请关闭")} onChange={(preview) => s.save({ preview })} />
      <div className="border-t border-line my-1" />
      <Switch on={s.on} label={tr("เสียงแจ้งเตือนแชท", "Chat sound", "聊天提示音")} hint={tr("ตั้งค่าเฉพาะเครื่องนี้", "Applies to this device only", "仅对本设备生效")} onChange={(on) => { s.save({ on }); if (on) playSound("msg"); }} />
      <div className={clsx("border-t border-line mt-1 pt-2", !s.on && "opacity-40 pointer-events-none")} aria-hidden={!s.on}>
        <label className="flex items-center gap-3 py-2 text-[13px]"><span className="shrink-0">{tr("ความดัง", "Volume", "音量")}</span><input type="range" min={5} max={100} step={5} disabled={!s.on} value={Math.round(s.vol * 100)} onChange={(e) => s.save({ vol: Number(e.target.value) / 100 })} onPointerUp={() => playSound("msg")} onKeyUp={() => playSound("msg")} className="flex-1 min-w-0 accent-violet-500" /><span className="w-9 text-right tnum text-[12px] text-muted">{Math.round(s.vol * 100)}%</span></label>
        <div role="radiogroup" aria-label={tr("เลือกเสียง", "Sound", "选择声音")} className="py-1 space-y-0.5">{tones.map(([k, l, h]) => <button key={k} type="button" role="radio" aria-checked={s.tone === k} disabled={!s.on} onClick={() => { s.save({ tone: k }); playSound("msg"); }} className={clsx("w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left", s.tone === k ? "bg-surface2" : "hover:bg-surface2/60")}><span className={clsx("h-4 w-4 rounded-full border grid place-items-center shrink-0", s.tone === k ? "border-ink" : "border-line")}>{s.tone === k ? <span className="h-2 w-2 rounded-full bg-ink" /> : null}</span><span className="min-w-0 flex-1"><span className="block text-[13px]">{l}</span><span className="block text-[11.5px] text-muted">{h}</span></span><Play size={13} className="text-muted" /></button>)}</div>
        <Switch disabled={!s.on} on={s.req} label={tr("คำขออนุมัติ", "Approval requests", "审批申请")} hint={tr("มีเสียงเคาะนำหน้า ฟังแล้วแยกออก", "Starts with a knock so you can tell", "以敲击声开头，便于区分")} onChange={(req) => { s.save({ req }); if (req) playSound("req"); }} />
        <Switch disabled={!s.on} on={s.away} label={tr("ดังตอนอยู่แท็บอื่นด้วย", "Also when on another tab", "在其他标签页时也提醒")} hint={tr("เช็กทุก 30 วินาที", "Checks every 30 seconds", "每 30 秒检查一次")} onChange={(away) => s.save({ away })} />
        <Switch disabled={!s.on} on={s.sent} label={tr("เสียงเบา ๆ เมื่อส่งสำเร็จ", "Soft sound when sent", "发送成功时轻响")} onChange={(sent) => { s.save({ sent }); if (sent) playSound("sent"); }} />
      </div>
    </PopMenu> : null}
  </>;
}
