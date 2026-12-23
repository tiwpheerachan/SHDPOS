"use client";
// ปุ่มแชทบนแถบด้านบน (หลังบ้าน + หน้าร้าน) — ถามแค่ "ยังไม่อ่านกี่ข้อความ" ทุก 20 วินาที · ตัวแชทโหลดเมื่อเปิดครั้งแรกเท่านั้น
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useChat } from "@/lib/chat-store";
import { ring, unlockSound, useSound } from "@/lib/chat-sound";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { useL } from "@/lib/i18n/provider";
import { pollWhileVisible } from "@/lib/poll";
import { useToast } from "@/components/toast-host";

const ChatPanel = dynamic(() => import("./chat-panel").then((m) => m.ChatPanel), { ssr: false });

export function ChatLauncher() {
  const L = useL(), { employee } = useSession(), toast = useToast((s) => s.push);
  const { unread, open: float, page, denied, loadUnread, set, flush, me, pulse, loadPulse, filter } = useChat(), open = float || page, away = useSound((s) => s.on && s.away);
  const asks = !!employee && can(employee, "chat.requests"), [seen, setSeen] = useState<string[] | null>(null);
  const allowed = !!employee && can(employee, "chat.use"), prev = useRef<number | null>(null), told = useRef<Set<string> | null>(null), [ever, setEver] = useState(false);
  useEffect(() => {
    if (!allowed) return;
    const stop = pollWhileVisible(() => ((useChat.getState().open || useChat.getState().page) && useChat.getState().threadsReady ? undefined : loadUnread()), 20_000, { runNow: true });
    const on = () => void flush();
    window.addEventListener("online", on);
    return () => { stop(); window.removeEventListener("online", on); };
  }, [allowed, employee?.id, loadUnread, flush]);
  // เสียง: ปลดล็อกเมื่อแตะหน้าเว็บครั้งแรก · สลับไปแท็บอื่นแล้วยังเช็กข้อความทุก 30 วินาที (เฉพาะเมื่อเปิดเสียงไว้)
  useEffect(() => { useSound.getState().init(); const f = () => unlockSound(); window.addEventListener("pointerdown", f); window.addEventListener("keydown", f); return () => { window.removeEventListener("pointerdown", f); window.removeEventListener("keydown", f); }; }, []);
  useEffect(() => { if (!allowed || !away) return; let n = 0; const t = setInterval(() => { if (document.visibilityState !== "hidden") return; void loadUnread(); if (asks && n++ % 4 === 3) void loadPulse().catch(() => undefined); }, 30_000); return () => clearInterval(t); }, [allowed, away, asks, loadUnread, loadPulse]);
  useEffect(() => { if (allowed && asks && me) return pollWhileVisible(() => loadPulse().catch(() => undefined), 60_000, { runNow: true }); }, [allowed, asks, me, loadPulse]);
  // แจ้งเตือนคำขอ: เรื่องใหม่ที่รอฉัน + เรื่องของฉันที่ถูกตัดสินแล้ว — แจ้งครั้งเดียวต่อเรื่องต่อเครื่อง
  const key = `shd:chat:reqseen:${me}`, mark = (r: { kind: string; id: string; status: string }) => `${r.kind}:${r.id}:${r.status}`;
  useEffect(() => { if (!me) return; try { const v = JSON.parse(localStorage.getItem(key) ?? "null"); setSeen(Array.isArray(v) ? v : []); } catch { setSeen([]); } told.current = null; }, [me, key]);
  useEffect(() => {
    if (!pulse || !seen) return;
    const all = [...pulse.wait, ...pulse.done], fresh = all.filter((r) => !(told.current ?? new Set(seen)).has(mark(r)));
    if (fresh.length && told.current) ring("req");
    if (fresh.length && !open) { const f = fresh[0], w = f.status === "pending"; toast({ tone: w ? "warn" : f.status === "approved" ? "ok" : "info", title: w ? L("มีคำขอรออนุมัติ", "A request needs your approval", "有申请待您审批") : f.status === "approved" ? L("คำขอของคุณได้รับอนุมัติ", "Your request was approved", "您的申请已批准") : L("คำขอของคุณไม่ได้รับอนุมัติ", "Your request was not approved", "您的申请未获批准"), body: `${f.no}${w && f.by ? ` · ${f.by}` : ""}${fresh.length > 1 ? L(` และอีก ${fresh.length - 1} เรื่อง`, ` and ${fresh.length - 1} more`, ` 等 ${fresh.length} 项`) : ""} · ${L("ดูในแชท", "see chat", "请查看聊天")}` }, 7000); }
    told.current = new Set(all.map(mark));
    if (open && filter === "requests" && all.some((r) => !seen.includes(mark(r)))) { const v = all.map(mark); setSeen(v); try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ไม่มีที่เก็บ */ } }
  }, [pulse, seen, open, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  const newAsks = asks && pulse && seen ? [...pulse.wait, ...pulse.done].filter((r) => !seen.includes(mark(r))).length : 0, badge = unread + newAsks;
  useEffect(() => { if (float) setEver(true); }, [float]);
  useEffect(() => { prev.current = null; }, [me]);
  useEffect(() => {
    if (prev.current !== null && unread > prev.current) ring("msg");
    if (prev.current !== null && unread > prev.current && !open) toast({ tone: "info", title: L("มีข้อความใหม่ในแชท", "New chat message", "有新聊天消息") });
    prev.current = unread;
  }, [unread, open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!allowed || denied) return null;
  const label = L("แชทกับเพื่อนร่วมงาน", "Team chat", "同事聊天");
  return (
    <>
      <button type="button" data-guide="chat-open" aria-label={badge ? `${label} (${badge})` : label} aria-expanded={open} title={label} onClick={() => { if (!page) set({ open: !open }); }}
        className={`relative h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 ${open ? "bg-surface2 text-ink" : "text-muted"}`}>
        <MessageCircle size={17} />
        {badge > 0 ? <span className="absolute -top-0.5 -right-0.5 bg-rose-500 text-white text-[9px] font-bold min-w-4 h-4 px-1 rounded-full grid place-items-center tnum">{badge > 99 ? "99+" : badge}</span> : null}
      </button>
      {ever ? <ChatPanel /> : null}
    </>
  );
}
