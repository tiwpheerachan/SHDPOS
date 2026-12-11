"use client";
// =====================================================================
// useSheetCollab — แก้ชีตพร้อมกันหลายคนในตัวแก้ (ฝั่งเบราว์เซอร์)
//   const collab = useSheetCollab(sheetId, { enabled, onChange, onConflict })
//   • collab.commit(prev, next)      ทุกครั้งที่ผู้ใช้แก้ (ค่า/สูตร/รูปแบบ/วาง/เรียง/คุณสมบัติชีต) → ส่วนต่างเป็นคำสั่ง ส่งอัตโนมัติ (รวมชุด ~250 ms)
//   • collab.structural(op)          แทรก/ลบแถว-คอลัมน์ · เพิ่ม/ลบ/เปลี่ยนชื่อ/ย้ายชีต — อย่าแก้ข้อมูลเอง รอ onChange (≈ 1 รอบเครือข่าย)
//   • collab.applyAi(ops, action)    การแก้ที่ผู้ใช้กดรับจาก AI ช่วย (ประวัติบันทึกว่า "AI ช่วย (โดย …)")
//   • collab.setCursor({sheet, cell, range, editing})  ตำแหน่งที่เลือก/กำลังพิมพ์ (ส่งแบบหน่วง ไม่ถี่)
//   • onChange(view, info)           ข้อมูลที่ควรแสดงเปลี่ยนเพราะคนอื่นแก้ / คำสั่งโครงสร้างได้รับยืนยัน / โหลดใหม่ → ตัวแก้ setWorkbook(view)
//   • onConflict(items)              ช่องที่คนอื่นแก้หลังจากที่เราเห็น (เราชนะเพราะถึงทีหลัง) · คำสั่งที่ถูกตัด/ปฏิเสธ (แม่แบบ)
//   คืน { status, peers, cursors, seq, version, pending, ready, initial, ... }
//   การส่ง: POST /api/admin/sheets/ops (ops/sync) · รับ: ดึงตามรอบ (1.2 วิเมื่อมีคนอื่น · 4 วิเมื่ออยู่คนเดียว · หยุดเมื่อแท็บซ่อน)
//           + สัญญาณ Supabase Realtime "sheet-collab:<id>" (มีแค่ seq — ได้ยินแล้วดึงทันที · ไม่มี = ใช้รอบปกติ)
//   ออฟไลน์: คิวการแก้เก็บใน localStorage ต่อไฟล์ → ต่อเน็ตแล้วส่งต่อ (เซิร์ฟเวอร์แปลงตำแหน่งให้)
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { CollabDoc, diffToOps, isAxis, newId, type Batch, type CollabConflict, type LogEntry, type Op } from "./collab-ops";
import type { Workbook } from "./model";
import type { TemplateBinding } from "./templates";

export type CollabStatus = "connecting" | "online" | "syncing" | "offline" | "reconnecting" | "error";
export type CollabCursor = { sheet: string | null; cell: string | null; range?: string | null; editing?: boolean };
export type CollabPeer = { client_id: string; key: string; name: string; avatar_url: string | null; color: string; sheet: string | null; cell: string | null; range: string | null; editing: boolean; at: string };
/** others = ชุดของคนอื่นที่เพิ่งรวม (ตัวแก้ใช้ปรับ undo/redo ให้ไม่ย้อนงานคนอื่น) */
export type CollabChangeInfo = { reason: "remote" | "structural_ack" | "resync" | "init"; entries: LogEntry[]; others?: LogEntry[]; by: string[] };
/** ข้อมูลเริ่มต้นที่หน้าแก้โหลดมาแล้ว (= GET ?kind=state · data กับ seq จากแถวเดียวกัน) — มี = ไม่ต้องโหลดทั้งไฟล์ซ้ำตอนเริ่ม */
export type CollabInitial = { data: Workbook; seq: number; version: number; template: TemplateBinding | null; access: "view" | "edit"; can_ai: boolean };
export type CollabOptions = {
  enabled?: boolean;
  /** เรียกครั้งเดียวตอนเริ่ม (ใช้แล้วทิ้ง) */
  initial?: () => CollabInitial | null;
  onChange: (view: Workbook, info: CollabChangeInfo) => void;
  onConflict?: (items: CollabConflict[]) => void;
  /** data = คำตอบจากเซิร์ฟเวอร์ (เช่น {code:"cell_limit", msg:{th,en,zh}} เมื่อเกินเพดานช่อง) */
  onError?: (msg: string, data?: Record<string, unknown>) => void;
};
export type SheetCollab = {
  status: CollabStatus; ready: boolean; peers: CollabPeer[];
  /** เคอร์เซอร์คนอื่นแยกตามชื่อชีต (วาดกรอบสี + ป้ายชื่อ "กำลังแก้ B5") */
  cursors: Record<string, CollabPeer[]>;
  seq: number; version: number; pending: number; access: "view" | "edit" | null; template: TemplateBinding | null; canAi: boolean; myColor: string | null;
  commit: (prev: Workbook, next: Workbook) => void;
  /** ส่งคำสั่งที่คำนวณเองแล้ว (ช่อง/คุณสมบัติ/ระดับชีต — แทรก/ลบแถวใช้ structural) */
  sendOps: (ops: Op[]) => void;
  structural: (op: Op) => void;
  applyAi: (ops: Op[], action: string) => void;
  setCursor: (c: CollabCursor | null) => void;
  /** ข้อมูลที่ควรแสดงตอนนี้ (ยืนยันแล้ว + ที่ยังค้างส่ง) */
  view: () => Workbook | null;
  resync: () => Promise<void>;
};

const API = "/api/admin/sheets/ops";
const storeKey = (id: string) => `sheet-collab-q:${id}`;
type Stored = { client: string; seq: number; batches: { batch_id: string; base_seq: number; ops: Op[]; source?: string }[] };
const readStored = (id: string): Stored | null => { try { const s = localStorage.getItem(storeKey(id)); return s ? (JSON.parse(s) as Stored) : null; } catch { return null; } };
const writeStored = (id: string, s: Stored | null) => { try { if (!s || !s.batches.length) localStorage.removeItem(storeKey(id)); else localStorage.setItem(storeKey(id), JSON.stringify(s)); } catch { /* เต็ม/ปิดไว้ — ไม่เป็นไร */ } };

/** ทุกคำขอมีเวลาจำกัด — คำขอที่ค้าง (เซิร์ฟเวอร์คอมไพล์ใหม่/เน็ตหลุดกลางทาง) จะไม่ทำให้สถานะ "กำลังบันทึก" ค้างตลอดไป · ส่งซ้ำ batch เดิมได้อย่างปลอดภัย */
async function post<T>(body: unknown, timeoutMs = 20_000): Promise<{ ok: boolean; status: number; data: T & { error?: string; resync?: boolean } }> {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: ctrl.signal });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({} as T)) };
  } finally { clearTimeout(t); }
}

export function useSheetCollab(sheetId: string | null, opts: CollabOptions): SheetCollab {
  const enabled = opts.enabled !== false && !!sheetId;
  const optsRef = useRef(opts); optsRef.current = opts;
  const clientId = useMemo(() => newId("c"), []);
  const doc = useRef<CollabDoc | null>(null);
  const cursorRef = useRef<CollabCursor | null>(null);
  const pushAiSegmentRef = useRef<() => void>(() => undefined);
  const cursorDirty = useRef(false);
  const timers = useRef<{ flush?: ReturnType<typeof setTimeout>; sync?: ReturnType<typeof setTimeout>; loop?: ReturnType<typeof setTimeout> }>({});
  const busy = useRef({ send: false, sync: false });
  const [status, setStatus] = useState<CollabStatus>("connecting");
  const [peers, setPeers] = useState<CollabPeer[]>([]);
  const [meta, setMeta] = useState({ seq: 0, version: 0, pending: 0, access: null as "view" | "edit" | null, template: null as TemplateBinding | null, canAi: false, myColor: null as string | null, ready: false });
  const bump = useCallback(() => { const d = doc.current; if (d) setMeta((m) => ({ ...m, seq: d.seq, version: d.version, pending: d.pendingCount })); }, []);

  const persist = useCallback(() => {
    const d = doc.current; if (!d || !sheetId) return;
    const batches: Stored["batches"] = [];
    // ทุกชุดในเครื่องถูกแปลงตำแหน่งถึง seq ปัจจุบันแล้ว → ฐานคือ d.seq
    if (d.inflight) batches.push({ batch_id: d.inflight.batch_id, base_seq: d.seq, ops: d.inflight.ops, ...(d.inflight.source ? { source: d.inflight.source } : {}) });
    if (d.queue.length) batches.push({ batch_id: newId(), base_seq: d.seq, ops: d.queue });
    writeStored(sheetId, { client: clientId, seq: d.seq, batches });
  }, [sheetId, clientId]);

  const loadState = useCallback(async (reason: CollabChangeInfo["reason"], seeded?: CollabInitial | null) => {
    if (!sheetId) return;
    let j: CollabInitial;
    if (seeded) j = seeded;
    else {
      const r = await fetch(`${API}?id=${sheetId}&kind=state`, { cache: "no-store" });
      const x = await r.json().catch(() => ({}));
      if (!r.ok) { setStatus(r.status === 401 || r.status === 403 ? "error" : "offline"); optsRef.current.onError?.(x.error || `โหลดไม่สำเร็จ (${r.status})`); return; }
      j = x as CollabInitial;
    }
    if (!doc.current) doc.current = new CollabDoc(clientId, j.data as Workbook, j.seq, j.version);
    else doc.current.reset(j.data as Workbook, j.seq, j.version);
    setMeta((m) => ({ ...m, access: j.access, template: j.template ?? null, canAi: !!j.can_ai, ready: true }));
    bump();
    optsRef.current.onChange(doc.current.view(), { reason, entries: [], by: [] });
  }, [sheetId, clientId, bump]);

  /** รวมผลจากเซิร์ฟเวอร์ → แจ้งตัวแก้เมื่อสิ่งที่แสดงเปลี่ยน */
  const absorb = useCallback(async (entries: LogEntry[], resync?: boolean) => {
    const d = doc.current; if (!d) return;
    const before = d.seq;
    const myStructural = d.inflight?.structural ? d.inflight.batch_id : null;
    d.receive(entries);
    const fresh = entries.filter((e) => e.seq > before);
    if (resync || d.needResync) { await loadState("resync"); return; }
    const remote = fresh.filter((e) => e.client_id !== clientId);
    const ackedStructural = myStructural && fresh.some((e) => e.batch_id === myStructural);
    if (ackedStructural && aiRest.current.length) setTimeout(() => pushAiSegmentRef.current(), 0);
    if (remote.length || ackedStructural) optsRef.current.onChange(d.view(), { reason: remote.length ? "remote" : "structural_ack", entries: fresh, others: remote, by: [...new Set(remote.map((e) => e.by_name ?? "?"))] });
    bump(); persist();
  }, [clientId, loadState, bump, persist]);

  const send = useCallback(async () => {
    const d = doc.current; if (!d || !sheetId || busy.current.send) return;
    const b: Batch | null = d.take(); if (!b) return;
    // ส่งซ้ำชุดเดิม (batch_id เดิม = เซิร์ฟเวอร์ไม่ใช้ซ้ำ) — คำสั่งถูกแปลงตำแหน่งในเครื่องถึง seq ปัจจุบันแล้ว
    b.base_seq = d.seq;
    busy.current.send = true; setStatus("syncing");
    try {
      const ai = b.source?.startsWith("ai:");
      const r = await post<{ entries?: LogEntry[]; conflicts?: CollabConflict[]; noop?: boolean; seq?: number }>({ action: "ops", id: sheetId, client_id: clientId, batch_id: b.batch_id, base_seq: b.base_seq, ops: b.ops, ...(ai ? { source: "ai", ai_action: b.source!.slice(3) } : {}) });
      if (!r.ok) {
        if (r.status === 409 && r.data.resync) { await loadState("resync"); return; }
        if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) { d.reject(b.batch_id); optsRef.current.onError?.(r.data.error || "ส่งการแก้ไม่สำเร็จ", r.data as Record<string, unknown>); await loadState("resync"); return; }
        throw Error(r.data.error || String(r.status));
      }
      await absorb(r.data.entries ?? [], r.data.resync);
      if (r.data.noop) d.ackNoop(b.batch_id);
      if (r.data.conflicts?.length) optsRef.current.onConflict?.(r.data.conflicts);
      setStatus("online");
    } catch {
      setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "reconnecting");
    } finally { busy.current.send = false; bump(); persist(); }
    // ยังมีคิว → ส่งต่อ
    if (doc.current?.queue.length && !doc.current.inflight) schedule("flush", 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetId, clientId, absorb, loadState, bump, persist]);

  const sync = useCallback(async () => {
    const d = doc.current; if (!d || !sheetId || busy.current.sync) return;
    busy.current.sync = true; cursorDirty.current = false;
    try {
      const r = await post<{ entries?: LogEntry[]; peers?: CollabPeer[]; me?: { color: string } }>({ action: "sync", id: sheetId, client_id: clientId, since: d.seq, cursor: cursorRef.current });
      if (!r.ok) throw Error(r.data.error || String(r.status));
      setPeers(r.data.peers ?? []);
      if (r.data.me?.color) setMeta((m) => (m.myColor === r.data.me!.color ? m : { ...m, myColor: r.data.me!.color }));
      await absorb(r.data.entries ?? [], r.data.resync);
      // ส่งค้าง (เช่นหลังออฟไลน์) — ส่งซ้ำ batch เดิมได้อย่างปลอดภัย
      if ((d.inflight || d.queue.length) && !busy.current.send) schedule("flush", 0);
      setStatus((s) => (s === "syncing" ? s : "online"));
    } catch { setStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "reconnecting"); }
    finally { busy.current.sync = false; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetId, clientId, absorb]);

  const schedule = useCallback((what: "flush" | "sync", ms: number) => {
    clearTimeout(timers.current[what]);
    timers.current[what] = setTimeout(() => { void (what === "flush" ? send() : sync()); }, ms);
  }, [send, sync]);

  // ── เริ่มต้น: ส่งคิวที่ค้างจากครั้งก่อน (ออฟไลน์/ปิดแท็บ) → โหลดข้อมูล → วนดึง ─────────
  useEffect(() => {
    if (!enabled || !sheetId) return;
    let alive = true;
    (async () => {
      const stored = readStored(sheetId);
      if (stored?.batches.length) {
        for (const b of stored.batches) {
          const r = await post<unknown>({ action: "ops", id: sheetId, client_id: stored.client || clientId, batch_id: b.batch_id, base_seq: b.base_seq, ops: b.ops, ...(b.source?.startsWith("ai:") ? { source: "ai", ai_action: b.source.slice(3) } : {}) }).catch(() => null);
          if (!r || (!r.ok && r.status >= 500)) break; // ยังออฟไลน์ — เก็บไว้ส่งรอบหน้า
        }
        writeStored(sheetId, null);
      }
      // ข้อมูลที่หน้าแก้โหลดมาแล้วใช้ได้เฉพาะเมื่อไม่มีคิวค้างส่ง (ส่งคิวแล้ว ข้อมูลเดิมเก่าไป → โหลดใหม่)
      const seed = optsRef.current.initial?.() ?? null;
      if (alive) await loadState("init", stored?.batches.length ? null : seed);
      if (alive) setStatus("online");
    })();
    return () => { alive = false; };
  }, [enabled, sheetId, clientId, loadState]);

  // รอบดึง (ปรับตามจำนวนคน/แท็บซ่อน) + Realtime ping + ออนไลน์/ออฟไลน์
  useEffect(() => {
    if (!enabled || !sheetId) return;
    let stop = false;
    const loop = () => {
      if (stop) return;
      const hidden = typeof document !== "undefined" && document.visibilityState !== "visible";
      const ms = hidden ? 15_000 : peers.length || doc.current?.pendingCount ? 1200 : 4000;
      timers.current.loop = setTimeout(async () => { if (!hidden || Math.random() < 0.5) await sync(); loop(); }, ms);
    };
    loop();
    const sb = supabase();
    const ch = sb?.channel(`sheet-collab:${sheetId}`, { config: { broadcast: { self: false } } }).on("broadcast", { event: "ops" }, (m) => { const s = Number((m.payload as { seq?: number })?.seq); if (!doc.current || s > doc.current.seq) void sync(); });
    ch?.subscribe();
    const online = () => { setStatus("reconnecting"); void sync(); };
    const offline = () => setStatus("offline");
    const vis = () => { if (document.visibilityState === "visible") void sync(); };
    window.addEventListener("online", online); window.addEventListener("offline", offline); document.addEventListener("visibilitychange", vis);
    const leave = () => { try { navigator.sendBeacon?.(API, new Blob([JSON.stringify({ action: "leave", id: sheetId, client_id: clientId })], { type: "application/json" })); } catch { /* ไม่เป็นไร */ } };
    window.addEventListener("pagehide", leave);
    return () => {
      stop = true; clearTimeout(timers.current.loop); clearTimeout(timers.current.sync);
      window.removeEventListener("online", online); window.removeEventListener("offline", offline); document.removeEventListener("visibilitychange", vis); window.removeEventListener("pagehide", leave);
      if (ch && sb) void sb.removeChannel(ch);
      leave();
    };
  }, [enabled, sheetId, clientId, sync, peers.length]);

  const commit = useCallback((prev: Workbook, next: Workbook) => {
    const d = doc.current; if (!d || prev === next || meta.access !== "edit") return;
    const ops = diffToOps(prev, next);
    if (!ops.length) return;
    d.local(ops); bump(); persist(); schedule("flush", 250);
  }, [meta.access, bump, persist, schedule]);
  const sendOps = useCallback((ops: Op[]) => { const d = doc.current; if (!d || meta.access !== "edit" || !ops.length) return; d.local(ops); bump(); persist(); schedule("flush", 250); }, [meta.access, bump, persist, schedule]);
  const structural = useCallback((op: Op) => { const d = doc.current; if (!d || meta.access !== "edit") return; d.local([op]); bump(); persist(); schedule("flush", 0); }, [meta.access, bump, persist, schedule]);
  // แผนจาก AI ที่มีแทรก/ลบแถว: คำสั่งหลังจากนั้นคำนวณบนพิกัด "หลังแทรก" → ส่งเป็นช่วง ๆ รอให้คำสั่งโครงสร้างได้รับยืนยันก่อน
  const aiRest = useRef<{ ops: Op[]; src: string }[]>([]);
  const pushAiSegment = useCallback(() => {
    const d = doc.current; const seg = aiRest.current.shift(); if (!d || !seg) return;
    const cut = seg.ops.findIndex(isAxis);
    const now = cut < 0 ? seg.ops : seg.ops.slice(0, cut + 1);
    if (cut >= 0 && cut + 1 < seg.ops.length) aiRest.current.unshift({ ops: seg.ops.slice(cut + 1), src: seg.src });
    d.local(now, seg.src); bump(); persist(); schedule("flush", 0);
    optsRef.current.onChange(d.view(), { reason: "remote", entries: [], by: [] });
  }, [bump, persist, schedule]);
  pushAiSegmentRef.current = pushAiSegment;
  const applyAi = useCallback((ops: Op[], action: string) => {
    const d = doc.current; if (!d || meta.access !== "edit" || !ops.length) return;
    aiRest.current.push({ ops, src: `ai:${action.slice(0, 50)}` });
    if (!d.inflight?.ops.some(isAxis) && !d.queue.some(isAxis)) pushAiSegment();
  }, [meta.access, pushAiSegment]);
  const setCursor = useCallback((c: CollabCursor | null) => {
    const a = cursorRef.current;
    if (a && c && a.sheet === c.sheet && a.cell === c.cell && a.range === c.range && !!a.editing === !!c.editing) return;
    cursorRef.current = c; cursorDirty.current = true;
    schedule("sync", 300); // หน่วง — เลื่อนเคอร์เซอร์รัว ๆ ส่งครั้งเดียว
  }, [schedule]);

  const cursors = useMemo(() => {
    const o: Record<string, CollabPeer[]> = {};
    for (const p of peers) if (p.sheet && p.cell) (o[p.sheet] ??= []).push(p);
    return o;
  }, [peers]);

  return {
    status: enabled ? status : "offline", ready: meta.ready, peers, cursors, seq: meta.seq, version: meta.version, pending: meta.pending, access: meta.access, template: meta.template, canAi: meta.canAi, myColor: meta.myColor,
    commit, sendOps, structural, applyAi, setCursor,
    view: () => doc.current?.view() ?? null,
    resync: () => loadState("resync"),
  };
}
