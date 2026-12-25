"use client";
// แจ้งเตือนข้อความใหม่ — จำ "รหัสข้อความที่แจ้งแล้ว" ต่อคนต่อเครื่อง (ใช้ร่วมทุกแท็บ) จึงไม่แจ้งซ้ำ ไม่ตกหล่น แม้เน็ตหลุดหรืออ่านห้องอื่นอยู่พอดี
//   แท็บที่เห็นอยู่ = แถบเด้งในแอป · แท็บที่ซ่อนอยู่ = แจ้งเตือนของเครื่อง (ถ้าอนุญาต) ไม่งั้นเก็บไว้เด้งตอนกลับมา
import { tr } from "@/lib/i18n/tr";
import type { ChatNews } from "@/lib/chat-types";

const MAX = 400, key = (kind: "told" | "rang", me: string) => `shd:chat:${kind}:${me}`;
const mem = new Map<string, number[]>();
const read = (k: string): number[] | null => { try { const v = JSON.parse(localStorage.getItem(k) ?? "null"); return Array.isArray(v) ? v : mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } };
/** ข้อความที่ยังไม่เคยแจ้ง/ยังไม่เคยดัง */
export const fresh = (kind: "told" | "rang", me: string, news: ChatNews[]) => { const s = new Set(read(key(kind, me)) ?? []); return news.filter((x) => !s.has(x.id)); };
export function remember(kind: "told" | "rang", me: string, news: ChatNews[]) {
  if (!news.length) return;
  const k = key(kind, me), v = [...new Set([...(read(k) ?? []), ...news.map((x) => x.id)])].slice(-MAX); mem.set(k, v);
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ไม่มีที่เก็บ: จำในแท็บนี้แทน */ }
}
/** จัดตามห้อง เรียงห้องที่ใหม่สุดก่อน */
export function byThread(news: ChatNews[]): { thread: string; last: ChatNews; n: number }[] {
  const m = new Map<string, { thread: string; last: ChatNews; n: number }>();
  for (const x of news) { const g = m.get(x.thread); if (!g) m.set(x.thread, { thread: x.thread, last: x, n: 1 }); else { g.n++; if (x.id > g.last.id) g.last = x; } }
  return [...m.values()].sort((a, b) => b.last.id - a.last.id);
}

export type DeskState = "ok" | "ask" | "blocked" | "none";
export const deskState = (): DeskState => (typeof window === "undefined" || !("Notification" in window) ? "none" : Notification.permission === "granted" ? "ok" : Notification.permission === "denied" ? "blocked" : "ask");
export async function askDesk(): Promise<DeskState> { try { await Notification.requestPermission(); } catch { /* เบราว์เซอร์ไม่รองรับ */ } return deskState(); }
const shown = new Map<string, Notification>();
/** แจ้งเตือนของเครื่อง · คืน false ถ้าเบราว์เซอร์ทำไม่ได้ (เช่น Chrome บน Android) */
export function desk(thread: string, title: string, body: string, onOpen: () => void): boolean {
  if (deskState() !== "ok") return false;
  try {
    const n = new Notification(title, { body, tag: `shd-chat-${thread}`, icon: "/logo.png", silent: true }); // เสียงใช้ของแอป ไม่ให้ดังซ้อน
    n.onclick = () => { window.focus(); onOpen(); n.close(); };
    n.onclose = () => { if (shown.get(thread) === n) shown.delete(thread); };
    shown.set(thread, n); return true;
  } catch { return false; }
}
/** อ่านแล้ว = เก็บแจ้งเตือนของห้องนั้น */
export const undesk = (keep: Set<string>) => { for (const [t, n] of [...shown]) if (!keep.has(t)) { n.close(); shown.delete(t); } };
/** คำบอกสิ่งแนบ เมื่อข้อความไม่มีตัวหนังสือ */
export const attName = (t: string | null) => (t === "stk" ? tr("ส่งสติกเกอร์", "Sent a sticker", "发送了贴纸") : t === "file" ? tr("ส่งไฟล์", "Sent a file", "发送了文件") : t === "table" ? tr("ส่งข้อมูลจากชีต", "Sent sheet data", "发送了表格数据") : t === "sheet" ? tr("ส่งชีต", "Sent a sheet", "发送了工作表") : t === "link" ? tr("ส่งลิงก์", "Sent a link", "发送了链接") : t === "req" ? tr("ส่งคำขออนุมัติ", "Sent an approval request", "发送了审批申请") : "");
