"use client";
// ปุ่มแชทบนแถบด้านบน (หลังบ้าน + หน้าร้าน) — ถามแค่ "ยังไม่อ่านกี่ข้อความ" ทุก 20 วินาที · ตัวแชทโหลดเมื่อเปิดครั้งแรกเท่านั้น
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useChat } from "@/lib/chat-store";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { useL } from "@/lib/i18n/provider";
import { pollWhileVisible } from "@/lib/poll";
import { useToast } from "@/components/toast-host";

const ChatPanel = dynamic(() => import("./chat-panel").then((m) => m.ChatPanel), { ssr: false });

export function ChatLauncher() {
  const L = useL(), { employee } = useSession(), toast = useToast((s) => s.push);
  const { unread, open, denied, loadUnread, set, flush } = useChat();
  const allowed = !!employee && can(employee, "chat.use"), prev = useRef<number | null>(null), [ever, setEver] = useState(false);
  useEffect(() => {
    if (!allowed) return;
    const stop = pollWhileVisible(() => (useChat.getState().open && useChat.getState().threadsReady ? undefined : loadUnread()), 20_000, { runNow: true });
    const on = () => void flush();
    window.addEventListener("online", on);
    return () => { stop(); window.removeEventListener("online", on); };
  }, [allowed, employee?.id, loadUnread, flush]);
  useEffect(() => { if (open) setEver(true); }, [open]);
  useEffect(() => {
    if (prev.current !== null && unread > prev.current && !open) toast({ tone: "info", title: L("มีข้อความใหม่ในแชท", "New chat message", "有新聊天消息") });
    prev.current = unread;
  }, [unread, open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!allowed || denied) return null;
  const label = L("แชทกับเพื่อนร่วมงาน", "Team chat", "同事聊天");
  return (
    <>
      <button type="button" data-guide="chat-open" aria-label={unread ? `${label} (${unread})` : label} aria-expanded={open} title={label} onClick={() => set({ open: !open })}
        className={`relative h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 ${open ? "bg-surface2 text-ink" : "text-muted"}`}>
        <MessageCircle size={17} />
        {unread > 0 ? <span className="absolute -top-0.5 -right-0.5 bg-rose-500 text-white text-[9px] font-bold min-w-4 h-4 px-1 rounded-full grid place-items-center tnum">{unread > 99 ? "99+" : unread}</span> : null}
      </button>
      {ever ? <ChatPanel /> : null}
    </>
  );
}
