"use client";
// สถานะแชทฝั่งหน้าเว็บ — คิวส่ง (outbox) เก็บในเครื่องจนเซิร์ฟเวอร์ยืนยัน: เน็ตหลุด/ปิดแท็บ ข้อความไม่หาย
//   • ส่งซ้ำใช้ cid เดิมเสมอ → เซิร์ฟเวอร์ไม่บันทึกซ้ำ
//   • rev ของห้องเลื่อนจากการ "ถามข้อความใหม่" เท่านั้น (ไม่เลื่อนจากคำตอบตอนส่ง) → ไม่มีข้อความของคนอื่นถูกข้าม
import { create } from "zustand";
import { reqKey, type ReqCard, type ReqCards, type ReqKind, type ReqRef, type ReqStatus } from "@/lib/chat-requests";
import { playSound, useSound } from "@/lib/chat-sound";
import type { ChatAtt, ChatAttIn, ChatInbox, ChatMsg, ChatNews, ChatThread } from "@/lib/chat-types";

export class ChatError extends Error { constructor(m: string, public status: number) { super(m); } }
async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(init?.body instanceof FormData ? 120_000 : 20_000), ...init }); } catch { throw new ChatError("เชื่อมต่อไม่ได้", 0); }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new ChatError(j.error ?? `HTTP ${r.status}`, r.status);
  return j;
}
export const chatGet = <T,>(q: Record<string, string | number | undefined>) => call<T>(`/api/chat?${new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]))}`);
export const chatPost = <T,>(body: Record<string, unknown>) => call<T>("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
/** ตั้งรูปกลุ่ม (jpeg จัตุรัสที่ครอบแล้ว) */
export const uploadGroupPhoto = (thread: string, blob: Blob) => { const fd = new FormData(); fd.set("thread", thread); fd.set("icon", "1"); fd.set("file", blob, "group.jpg"); return call<{ ok: true }>("/api/chat/files", { method: "POST", body: fd }); };
export const uploadSticker = (b: Blob) => { const fd = new FormData(); fd.set("sticker", "1"); fd.set("file", b, "sticker"); return call<{ id: string }>("/api/chat/files", { method: "POST", body: fd }); };
export const chatUpload = (fd: FormData) => call<{ item: Extract<ChatAtt, { t: "file" }> }>("/api/chat/files", { method: "POST", body: fd });

export type Outgoing = { cid: string; thread: string; body: string; reply: { id: number; name: string; body: string } | null; att: ChatAtt[]; at: string; error?: string };
export type Room = { items: ChatMsg[]; more: boolean; rev: number; reads: Record<string, number>; /** pid ที่กำลังพิมพ์ */ typing?: string[]; loaded: boolean };
/** สิ่งที่หน้าอื่นส่งมาให้แนบ (เช่น ปุ่ม "ส่งเข้าแชท" ในชีต) */
export type ChatIntent = { sheetId?: string; sheetTitle?: string; link?: { href: string; label: string }; req?: { kind: ReqKind; id: string; no: string } };
/** wait = ห้องคู่ที่อีกฝ่ายส่งมาล่าสุด ฉันยังไม่ตอบ */
export type ChatFilter = "all" | "unread" | "wait" | "requests" | "dm" | "group" | "saved";
export const waitsMe = (t: ChatThread) => t.kind === "dm" && !!t.last && !t.last.me && !t.last.system && !t.last.deleted;
type PulseRow = ReqRef & { no: string; at: string; by: string | null; status: ReqStatus };

type S = {
  /** ข้อความที่ยังไม่อ่านล่าสุด (แจ้งเตือน) · ห้องที่ค้าง · ห้องที่กดค้างไว้เอง */ news: ChatNews[]; rooms_n: number; marks: number; last: number;
  me: string; name: string; can: { sheet: boolean; share_sheet: boolean; requests: boolean; /** ดูการ์ดโปรไฟล์ */ profile: boolean; /** สร้าง/ตั้งค่ากลุ่ม */ group: boolean; /** แก้โปรไฟล์ตัวเอง */ edit: boolean; /** เพิ่ม/ส่งสติกเกอร์ */ sticker: boolean; /** แปลภาษา */ translate: boolean; /** ตั้งรูป/กติกากลุ่มได้ (0190) */ look: boolean; /** ฐานข้อมูลลง 0180 แล้ว (ปักหมุด/ลบ/คลัง/ปฏิทิน/รีแอ็กชัน) */ organize: boolean }; unread: number; denied: boolean;
  /** อยู่หน้าแชทเต็ม (แผงลอยไม่แสดงซ้อน) */ page: boolean; open: boolean; active: string | null; intent: ChatIntent | null;
  threads: ChatThread[]; threadsReady: boolean; rooms: Record<string, Room>; outbox: Outgoing[]; offline: boolean;
  /** ตัวกรองรายการห้อง · requests = กล่องคำขอ */ filter: ChatFilter;
  /** ข้อความที่จะเลื่อนไปหา (จากผลค้นหา) */ focus: { thread: string; id: number } | null;
  cards: ReqCards; reqs: { wait: ReqCard[]; mine: ReqCard[] } | null; pulse: { wait: PulseRow[]; done: PulseRow[] } | null;
  loadPulse: () => Promise<void>; loadReqs: () => Promise<void>; loadCards: (refs: ReqRef[]) => Promise<void>;
  locate: (thread: string, id: number) => Promise<boolean>;
  set: (p: Partial<S>) => void;
  loadUnread: () => Promise<void>; loadThreads: () => Promise<void>;
  loadRoom: (id: string) => Promise<void>; loadOlder: (id: string, n?: number) => Promise<void>; poll: (id: string) => Promise<number>;
  send: (o: Omit<Outgoing, "cid" | "at" | "error">) => void; flush: () => Promise<void>; drop: (cid: string) => void; retry: (cid: string) => void;
  apply: (thread: string, m: ChatMsg) => void; markRead: (id: string) => void;
  /** เอาข้อความออกจากหน้าจอ (ลบเฉพาะฉัน) */ forget: (thread: string, id: number) => void;
  /** ลบห้องฝั่งฉัน */ clear: (thread: string) => Promise<void>; pinThread: (thread: string, on: boolean) => Promise<void>;
  /** ทำเป็นยังไม่อ่าน */ markUnread: (thread: string) => Promise<void>; readAll: () => Promise<void>;
  /** เปิดห้องจากการแจ้งเตือน */ openRoom: (thread: string) => void;
};
const boxKey = (me: string) => `shd:chat:outbox:${me}`;
const saveBox = (me: string, o: Outgoing[]) => { try { if (o.length) localStorage.setItem(boxKey(me), JSON.stringify(o)); else localStorage.removeItem(boxKey(me)); } catch { /* ไม่มีที่เก็บ */ } };
const readBox = (me: string): Outgoing[] => { try { const v = JSON.parse(localStorage.getItem(boxKey(me)) ?? "[]") as Outgoing[]; return Array.isArray(v) ? v : []; } catch { return []; } };
export const toIn = (a: ChatAtt): ChatAttIn | null => (a.t === "link" ? { t: "link", href: a.href, label: a.label } : a.t === "sys" || a.t === "grp" || a.t === "fwd" ? null : a.t === "req" ? { t: "req", kind: a.kind, id: a.id } : { t: a.t, id: a.id });

/** รวมข้อความ: ทับด้วย id เดิมเมื่อ rev ใหม่กว่า · เรียงตาม id */
export function mergeMsgs(cur: ChatMsg[], add: ChatMsg[]): ChatMsg[] {
  if (!add.length) return cur;
  const m = new Map(cur.map((x) => [x.id, x]));
  for (const x of add) { const old = m.get(x.id); if (!old || x.rev >= old.rev) m.set(x.id, x); }
  return [...m.values()].sort((a, b) => a.id - b.id);
}
const EMPTY: Room = { items: [], more: false, rev: 0, reads: {}, loaded: false };
const cardQ = new Map<string, ReqRef>(); let cardP: Promise<void> | null = null;
// กำลังบันทึกว่าอ่านถึงไหน: คำตอบที่ถามไว้ก่อนหน้าถือว่าเก่า ไม่เอามาทับ (ตัวเลขไม่เด้งกลับ)
const reading = new Map<string, number>(); let readGen = 0, asking: Promise<void> | null = null;
let flushing = false, wait = 0, timer: ReturnType<typeof setTimeout> | null = null;

export const useChat = create<S>((set, get) => {
  const room = (id: string, fn: (r: Room) => Room) => set((s) => ({ rooms: { ...s.rooms, [id]: fn(s.rooms[id] ?? EMPTY) } }));
  const setBox = (o: Outgoing[]) => { saveBox(get().me, o); set({ outbox: o }); };
  type Page = { items: ChatMsg[]; more: boolean; reads: { pid: string; read: number }[]; typing?: string[] };
  const reads = (p: Page) => Object.fromEntries(p.reads.map((x) => [x.pid, x.read]));
  return {
    news: [], rooms_n: 0, marks: 0, last: 0, me: "", name: "", can: { sheet: false, share_sheet: false, requests: false, profile: false, group: false, edit: false, sticker: false, translate: false, look: false, organize: false }, filter: "all", focus: null, cards: {}, reqs: null, pulse: null, unread: 0, denied: false, page: false, open: false, active: null, intent: null, threads: [], threadsReady: false, rooms: {}, outbox: [], offline: false,
    set: (p) => set(p),
    loadUnread: () => (asking ??= (async () => {
      try {
        const gen = readGen, j = await chatGet<ChatInbox & { me: string }>({ kind: "unread" });
        // เปลี่ยนคนในเครื่องเดียวกัน (สลับกะ) → ล้างของคนเดิมออกจากหน่วยความจำ แล้วโหลดคิวของคนนี้
        if (j.me !== get().me) { set({ me: j.me, outbox: readBox(j.me), threads: [], threadsReady: false, rooms: {}, active: null, intent: null, focus: null, filter: "all", cards: {}, reqs: null, pulse: null, news: [] }); if (get().open || get().page) void get().loadThreads().catch(() => undefined); }
        if (gen === readGen && !reading.size) set({ unread: j.n, rooms_n: j.rooms, marks: j.marks, last: j.last, news: j.news, denied: false, offline: false });
        else { set({ denied: false, offline: false }); setTimeout(() => void get().loadUnread(), 1200); }
        if (get().outbox.some((o) => !o.error)) void get().flush();
      } catch (e) { const st = (e as ChatError).status; if (st === 401 || st === 403) set({ denied: true, unread: 0, rooms_n: 0, marks: 0, news: [], open: false, me: "", threads: [], threadsReady: false, rooms: {}, active: null, outbox: [], cards: {}, reqs: null, pulse: null }); else set({ offline: true }); }
    })().finally(() => { asking = null; })),
    loadThreads: async () => {
      const j = await chatGet<{ me: { pid: string; name: string }; can: S["can"]; items: ChatThread[] }>({ kind: "threads" });
      if (get().me && j.me.pid !== get().me) return; // เปลี่ยนคนระหว่างรอ
      // ห้องที่กำลังบันทึกว่าอ่านแล้ว: ใช้ค่าฝั่งนี้ไว้ก่อน
      const before = get().unread, items = j.items.map((t) => { const r = reading.get(t.id); return r && r > t.read ? { ...t, read: r, unread: 0, marked: false } : t; }), loud = items.filter((t) => !t.muted), n = loud.reduce((x, t) => x + t.unread, 0);
      if (n > before) void get().loadUnread(); // มีข้อความใหม่ → เอารายละเอียดมาแจ้งเตือนเลย ไม่รอรอบ
      set((s) => ({ me: j.me.pid, name: j.me.name, can: j.can, threads: items, threadsReady: true, offline: false, unread: n, rooms_n: items.filter((t) => t.marked || (!t.muted && t.unread)).length, marks: items.filter((t) => t.marked && (t.muted || !t.unread)).length, active: s.active && !items.some((t) => t.id === s.active) ? null : s.active }));
    },
    loadPulse: async () => { const me = get().me, j = await chatGet<NonNullable<S["pulse"]>>({ kind: "pulse" }); if (get().me === me) set({ pulse: { wait: j.wait ?? [], done: j.done ?? [] } }); },
    loadReqs: async () => {
      const me = get().me, j = await chatGet<NonNullable<S["reqs"]>>({ kind: "requests" }); if (get().me !== me) return;
      const p = (c: ReqCard): PulseRow => ({ kind: c.kind, id: c.id, no: c.no, at: c.at, by: c.by, status: c.status });
      set({ reqs: j, pulse: { wait: j.wait.map(p), done: j.mine.filter((c) => c.status !== "pending").map(p) } });
    },
    // หลายการ์ดในห้องเดียวกันถามพร้อมกัน → รวมเป็นคำขอเดียว
    loadCards: (refs) => {
      for (const r of refs) cardQ.set(reqKey(r), r);
      cardP ??= new Promise<void>((ok, no) => setTimeout(() => { const list = [...cardQ.values()].slice(0, 60), me = get().me; for (const r of list) cardQ.delete(reqKey(r)); cardP = null; chatGet<{ cards: ReqCards }>({ kind: "cards", refs: list.map(reqKey).join(",") }).then((j) => { if (get().me === me) set((s) => ({ cards: { ...s.cards, ...j.cards } })); ok(); }, no); }, 40));
      return cardP;
    },
    locate: async (id, msg) => {
      if (!get().rooms[id]?.loaded) await get().loadRoom(id);
      for (let i = 0; i < 50; i++) { const r = get().rooms[id]; if (r.items.some((m) => m.id === msg)) return true; if (!r.more || (r.items[0]?.id ?? 0) < msg) return false; await get().loadOlder(id, 300); }
      return false;
    },
    loadRoom: async (id) => {
      const p = await chatGet<Page>({ kind: "messages", thread: id });
      room(id, () => ({ items: p.items, more: p.more, rev: Math.max(0, ...p.items.map((m) => m.rev)), reads: reads(p), typing: p.typing, loaded: true }));
    },
    loadOlder: async (id, n) => {
      const first = get().rooms[id]?.items[0]?.id; if (!first) return;
      const p = await chatGet<Page>({ kind: "messages", thread: id, before: first, n });
      room(id, (r) => ({ ...r, items: mergeMsgs(r.items, p.items), more: p.more }));
    },
    poll: async (id) => {
      let got = 0;
      for (let i = 0; i < 20; i++) {
        const r = get().rooms[id]; if (!r?.loaded) { await get().loadRoom(id); return 1; }
        const p = await chatGet<Page>({ kind: "messages", thread: id, after: r.rev });
        got += p.items.length;
        const min = r.items[0]?.id ?? 0;
        // ข้อความเก่ากว่าที่โหลดไว้ (ถูกแก้/ยกเลิก) ข้ามได้ — ตอนเลื่อนขึ้นไปโหลด จะได้ฉบับล่าสุดเอง
        room(id, (x) => ({ ...x, items: mergeMsgs(x.items, p.items.filter((m) => !x.more || m.id >= min)), rev: Math.max(x.rev, ...p.items.map((m) => m.rev)), reads: reads(p), typing: p.typing })); got += p.typing?.length ?? 0;
        if (!p.more) break;
      }
      const box = get().outbox, seen = new Set((get().rooms[id]?.items ?? []).filter((m) => m.me).map((m) => m.cid));
      if (box.some((o) => seen.has(o.cid))) setBox(box.filter((o) => !seen.has(o.cid)));
      set({ offline: false });
      return got;
    },
    send: (o) => { setBox([...get().outbox, { ...o, cid: crypto.randomUUID(), at: new Date().toISOString() }]); void get().flush(); },
    drop: (cid) => setBox(get().outbox.filter((o) => o.cid !== cid)),
    retry: (cid) => { setBox(get().outbox.map((o) => (o.cid === cid ? { ...o, error: undefined } : o))); wait = 0; void get().flush(); },
    flush: async () => {
      if (flushing) return; flushing = true;
      if (timer) { clearTimeout(timer); timer = null; }
      const who = get().me;
      try {
        for (let o = get().outbox.find((x) => !x.error); o; o = get().outbox.find((x) => !x.error)) {
          const cur = o;
          try {
            const j = await chatPost<{ item: ChatMsg }>({ action: "send", as: who, thread: cur.thread, cid: cur.cid, body: cur.body, reply: cur.reply?.id, att: cur.att.map(toIn).filter(Boolean) });
            if (!j.item) throw new ChatError("โหมดฝึก: ข้อความนี้ไม่ได้ส่งจริง", 400);
            if (get().me !== who) return;
            get().apply(cur.thread, j.item); setBox(get().outbox.filter((x) => x.cid !== cur.cid)); wait = 0; set({ offline: false }); if (useSound.getState().on && useSound.getState().sent) playSound("sent");
          } catch (e) {
            if (get().me !== who) return;
            const st = (e as ChatError).status;
            // ผิดที่ข้อมูล/สิทธิ์ห้อง = หยุดและให้ผู้ใช้เลือก · เน็ต/เซิร์ฟเวอร์/หมดเวลาล็อกอิน = เก็บไว้ส่งใหม่เอง
            if (st >= 400 && st < 500 && st !== 401 && st !== 408 && st !== 429) { setBox(get().outbox.map((x) => (x.cid === cur.cid ? { ...x, error: (e as Error).message } : x))); continue; }
            wait = Math.min(60_000, wait ? wait * 2 : 4_000); set({ offline: true }); timer = setTimeout(() => void get().flush(), wait); return;
          }
        }
      } finally { flushing = false; }
    },
    apply: (thread, m) => room(thread, (r) => (r.loaded ? { ...r, items: mergeMsgs(r.items, [m]) } : r)),
    forget: (thread, id) => room(thread, (r) => ({ ...r, items: r.items.filter((m) => m.id !== id) })),
    clear: async (thread) => {
      await chatPost({ action: "clear", thread });
      set((s) => { const rooms = { ...s.rooms }; delete rooms[thread]; return { rooms, threads: s.threads.filter((t) => t.id !== thread), active: s.active === thread ? null : s.active }; });
      await get().loadThreads().catch(() => undefined);
    },
    pinThread: async (thread, on) => { await chatPost({ action: "pin_thread", thread, on }); await get().loadThreads().catch(() => undefined); },
    markRead: (id) => {
      const last = get().rooms[id]?.items.at(-1)?.id, t = get().threads.find((x) => x.id === id);
      if (!last || !t || (t.read >= last && !t.unread && !t.marked) || (reading.get(id) ?? 0) >= last) return;
      readGen++; reading.set(id, last);
      set((s) => ({ threads: s.threads.map((x) => (x.id === id ? { ...x, unread: 0, read: last, marked: false } : x)), news: s.news.filter((x) => x.thread !== id), unread: Math.max(0, s.unread - (t.muted ? 0 : t.unread)), rooms_n: Math.max(0, s.rooms_n - (t.marked || (!t.muted && t.unread) ? 1 : 0)), marks: Math.max(0, s.marks - (t.marked && (t.muted || !t.unread) ? 1 : 0)) }));
      void chatPost({ action: "read", thread: id, id: last }).catch(() => undefined).finally(() => { readGen++; if (reading.get(id) === last) reading.delete(id); });
    },
    markUnread: async (thread) => { if (get().active === thread) set({ active: null }); await chatPost({ action: "mark", thread, on: true }); await get().loadThreads(); },
    readAll: async () => { await chatPost({ action: "read_all", upto: get().last }); readGen++; set({ news: [] }); await Promise.all([get().loadThreads(), get().loadUnread()]); },
    openRoom: (thread) => { set({ open: !get().page, active: thread, filter: "all" }); void get().loadThreads().catch(() => undefined); },
  };
});
/** เปิดแชทจากหน้าอื่น พร้อมสิ่งที่จะส่ง */
export const openChat = (intent?: ChatIntent) => useChat.getState().set({ open: !useChat.getState().page, intent: intent ?? null });
