"use client";
// หน้าแชทเต็ม (/admin/chat · /pos/chat) — ใช้ห้องเดียวกับแผงลอย เปิดค้างห้องไหนไว้ก็คุยต่อห้องนั้น
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MessagesSquare } from "lucide-react";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { useChat } from "@/lib/chat-store";
import { tr } from "@/lib/i18n/tr";
import { ChatWorkspace } from "./chat-panel";

export function ChatPage() {
  const { employee } = useSession(), { denied, set } = useChat(), box = useRef<HTMLDivElement>(null), [h, setH] = useState(0);
  useEffect(() => { set({ page: true, open: false }); return () => set({ page: false }); }, [set]);
  // สูงพอดีจอที่เหลือใต้แถบด้านบน/แท็บ (ช่องพิมพ์ไม่หลุดจอ)
  useLayoutEffect(() => { const f = () => { const el = box.current; if (el) setH(Math.max(380, window.innerHeight - el.getBoundingClientRect().top - window.scrollY)); }; f(); const t = setTimeout(f, 300); window.addEventListener("resize", f); return () => { clearTimeout(t); window.removeEventListener("resize", f); }; }, []);
  const ok = !!employee && can(employee, "chat.use") && !denied;
  return <div ref={box} style={{ height: h || "calc(100dvh - 60px)" }} className="p-0 sm:p-4 lg:p-6 min-h-0">{!employee ? null : ok ? <ChatWorkspace page /> : <div className="h-full grid place-items-center text-center px-6"><div><MessagesSquare size={30} className="mx-auto text-muted/40" /><p className="text-[13.5px] mt-3">{tr("บัญชีนี้ยังไม่มีสิทธิ์ใช้แชท", "This account can't use chat yet", "此账号暂无聊天权限")}</p></div></div>}</div>;
}
