"use client";
// ปุ่มแชทบนแถบด้านบน (หลังบ้าน + หน้าร้าน) — ถามแค่ "ค้างกี่ข้อความ + ข้อความใหม่" ทุก 15 วินาที (แท็บซ่อน 30 วินาที) · ตัวแชทโหลดเมื่อเปิดครั้งแรกเท่านั้น
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { useChat } from "@/lib/chat-store";
import { ring, unlockSound, useSound } from "@/lib/chat-sound";
import { attName, byThread, desk, deskState, fresh, remember, undesk } from "@/lib/chat-notify";
import { can } from "@/lib/permissions";
import { useSession } from "@/lib/store/session";
import { useL } from "@/lib/i18n/provider";
import { pollWhileVisible } from "@/lib/poll";
import { useToast } from "@/components/toast-host";

const ChatPanel = dynamic(() => import("./chat-panel").then((m) => m.ChatPanel), { ssr: false });

/** คนที่แท็บนี้สรุปของค้างให้แล้ว (สลับหลังบ้าน/หน้าร้านไม่สรุปซ้ำ) */
let summed = "";
export function ChatLauncher() {
  const L = useL(), { employee } = useSession(), toast = useToast((s) => s.push);
  const { unread, open: float, page, denied, loadUnread, set, flush, me, pulse, loadPulse, filter, news, rooms_n, marks, active, openRoom } = useChat(), open = float || page, path = usePathname();
  const asks = !!employee && can(employee, "chat.requests"), [seen, setSeen] = useState<string[] | null>(null);
  const allowed = !!employee && can(employee, "chat.use"), told = useRef<Set<string> | null>(null), [ever, setEver] = useState(false);
  useEffect(() => {
    if (!allowed) return;
    const stop = pollWhileVisible(loadUnread, 15_000, { runNow: true });
    // เน็ตกลับมา/กลับมาที่แท็บ = เช็กทันที ไม่รอรอบ
    const on = () => { void flush(); void loadUnread(); }, back = () => { if (document.visibilityState === "visible") void loadUnread(); };
    window.addEventListener("online", on); document.addEventListener("visibilitychange", back);
    return () => { stop(); window.removeEventListener("online", on); document.removeEventListener("visibilitychange", back); };
  }, [allowed, employee?.id, loadUnread, flush]);
  // เสียง: ปลดล็อกเมื่อแตะหน้าเว็บครั้งแรก · สลับไปแท็บอื่นแล้วยังเช็กข้อความทุก 30 วินาที
  useEffect(() => { useSound.getState().init(); const f = () => unlockSound(); window.addEventListener("pointerdown", f); window.addEventListener("keydown", f); return () => { window.removeEventListener("pointerdown", f); window.removeEventListener("keydown", f); }; }, []);
  useEffect(() => { if (!allowed) return; let n = 0; const t = setInterval(() => { if (document.visibilityState !== "hidden") return; void loadUnread(); if (asks && n++ % 4 === 3) void loadPulse().catch(() => undefined); }, 30_000); return () => clearInterval(t); }, [allowed, asks, loadUnread, loadPulse]);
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
  const newAsks = asks && pulse && seen ? [...pulse.wait, ...pulse.done].filter((r) => !seen.includes(mark(r))).length : 0, badge = unread + marks + newAsks;
  useEffect(() => { if (float) setEver(true); }, [float]);
  useEffect(() => { if (open) useToast.getState().clear("chat-"); }, [open]); // เปิดแชทแล้ว แถบเด้งไม่ต้องบังรายชื่อห้อง
  // ข้อความใหม่: แจ้งตามรหัสข้อความที่ยังไม่เคยแจ้ง ครั้งเดียวต่อเครื่อง
  const tell = () => {
    if (!me) return;
    undesk(new Set(news.map((x) => x.thread)));
    const hidden = document.visibilityState === "hidden", pref = useSound.getState(), reading = !hidden && open ? active : null;
    remember("told", me, news.filter((x) => x.thread === reading)); // เปิดห้องนั้นอ่านอยู่ ไม่ต้องแจ้ง
    const list = fresh("told", me, news); if (!list.length) { if (news.length) summed = me; return; }
    if (summed !== me) { // เพิ่งเปิดแอป: สรุปของค้างทีเดียว ไม่เด้งทีละข้อความ
      if (hidden) return;
      summed = me; remember("told", me, list); remember("rang", me, list);
      if (!open && pref.pop) toast({ tone: "info", key: "chat-sum", title: L(`มีแชทค้าง ${unread} ข้อความ ใน ${rooms_n} ห้อง`, `${unread} unread messages in ${rooms_n} chats`, `${rooms_n} 个聊天有 ${unread} 条未读`), body: L("กดเพื่อดูเฉพาะที่ยังไม่อ่าน", "Press to see unread only", "点击仅查看未读"), onOpen: () => set({ open: true, filter: "unread", active: null }) }, 8000);
      return;
    }
    const loud = fresh("rang", me, list); if (loud.length) { remember("rang", me, loud); ring("msg"); }
    const say = (g: ReturnType<typeof byThread>[number]) => ({ title: (g.last.kind === "group" ? `${g.last.name} · ${g.last.title ?? ""}` : g.last.name) + (g.n > 1 ? ` (${g.n})` : ""), body: pref.preview ? g.last.body || attName(g.last.att) : L("ส่งข้อความใหม่ถึงคุณ", "sent you a message", "给您发来新消息") });
    const groups = byThread(list);
    if (hidden) { // ซ่อนอยู่: ใช้แจ้งเตือนของเครื่อง ถ้าไม่ได้ ให้เด้งในแอปตอนกลับมา
      if (pref.desk && pref.away && deskState() === "ok" && groups.slice(0, 4).map((g) => { const t = say(g); return desk(g.thread, t.title, t.body, () => openRoom(g.thread)); }).some(Boolean)) remember("told", me, list);
      return;
    }
    remember("told", me, list);
    if (!open && pref.pop) for (const g of groups.slice(0, 3).reverse()) toast({ tone: "info", key: `chat-${g.thread}`, ...say(g), onOpen: () => openRoom(g.thread) }, 8000);
  };
  useEffect(tell, [news, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (allowed && me && !news.length && !unread && summed !== me) { const t = setTimeout(() => { summed = me; }, 1500); return () => clearTimeout(t); } }, [allowed, me, news, unread]);
  // จำนวนที่ค้างบนชื่อแท็บ/ไอคอนแอป
  useEffect(() => {
    const put = () => { const t = document.title.replace(/^\(\d+\+?\) /, ""), v = badge && allowed ? `(${badge > 99 ? "99+" : badge}) ${t}` : t; if (document.title !== v) document.title = v; }; put();
    const el = document.querySelector("title"), ob = el ? new MutationObserver(put) : null; if (el) ob!.observe(el, { childList: true, characterData: true, subtree: true });
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> }; void (badge && allowed ? nav.setAppBadge?.(badge) : nav.clearAppBadge?.())?.catch(() => undefined);
    return () => ob?.disconnect();
  }, [badge, allowed, path]);
  if (!allowed || denied) return null;
  const label = L("แชทกับเพื่อนร่วมงาน", "Team chat", "同事聊天"), hint = unread || marks ? L(`ค้าง ${unread} ข้อความ ใน ${rooms_n} ห้อง`, `${unread} unread in ${rooms_n} chats`, `${rooms_n} 个聊天，${unread} 条未读`) : label;
  return (
    <>
      <button type="button" data-guide="chat-open" aria-label={badge ? `${label} (${badge})` : label} aria-expanded={open} title={hint} onClick={() => { if (!page) set({ open: !open }); }}
        className={`relative h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 ${open ? "bg-surface2 text-ink" : "text-muted"}`}>
        <MessageCircle size={17} />
        {badge > 0 ? <span className="absolute -top-0.5 -right-0.5 bg-rose-500 text-white text-[9px] font-bold min-w-4 h-4 px-1 rounded-full grid place-items-center tnum">{badge > 99 ? "99+" : badge}</span> : null}
      </button>
      {ever ? <ChatPanel /> : null}
    </>
  );
}
