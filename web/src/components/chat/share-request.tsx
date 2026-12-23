"use client";
// ปุ่ม "ส่งเข้าแชท" บนหน้าคำขอ (ใบโอน · คืนสินค้า · ปรับสต๊อก · ผลนับ) → เปิดแชทให้เลือกห้อง
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui";
import { openChat } from "@/lib/chat-store";
import type { ReqKind } from "@/lib/chat-requests";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { isLiveMode } from "@/lib/supabase/client";
import { useL } from "@/lib/i18n/provider";

export function ShareRequestButton({ kind, id, no, className }: { kind: ReqKind; id: string; no: string; className?: string }) {
  const L = useL(), { employee } = useSession();
  if (!isLiveMode() || !employee || !can(employee, "chat.use") || !can(employee, "chat.requests")) return null;
  return <Button variant="soft" className={className} onClick={() => openChat({ req: { kind, id, no } })}><MessageCircle size={15} /> {L("ส่งเข้าแชท", "Send to chat", "发送到聊天")}</Button>;
}
