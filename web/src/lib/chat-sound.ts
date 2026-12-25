"use client";
// เสียงแจ้งเตือนแชท — สังเคราะห์สดด้วย Web Audio (ไม่มีไฟล์เสียง) · ตั้งค่าแยกต่อเครื่อง
//   ลายเซ็นของ SHD: กระดิ่งแก้ว 3 โน้ต D5 → A5 → E6 (คู่ห้าซ้อนกัน) จังหวะ "สั้น-สั้น-ยาว" · คำขออนุมัติ = เคาะไม้ 2 ครั้งนำหน้า
//   หลายแท็บเปิดพร้อมกันดังแท็บเดียว (navigator.locks)
import { create } from "zustand";

export type Tone = "shd" | "drop" | "wood";
export type SoundPrefs = { on: boolean; vol: number; tone: Tone; /** เสียงคำขออนุมัติ */ req: boolean; /** เตือนเมื่อสลับไปแท็บ/โปรแกรมอื่น */ away: boolean; /** เสียงเบา ๆ ตอนส่งสำเร็จ */ sent: boolean; /** แถบเด้งในแอป */ pop: boolean; /** แจ้งเตือนของเครื่องเมื่ออยู่หน้าต่างอื่น */ desk: boolean; /** แสดงเนื้อหาข้อความในแจ้งเตือน */ preview: boolean };
const KEY = "shd:chat:sound", DEF: SoundPrefs = { on: true, vol: 0.7, tone: "shd", req: true, away: true, sent: false, pop: true, desk: false, preview: true };
const read = (): SoundPrefs => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<SoundPrefs>; return { ...DEF, ...v, vol: Math.min(1, Math.max(0.05, Number(v.vol ?? DEF.vol) || DEF.vol)), tone: (["shd", "drop", "wood"] as Tone[]).includes(v.tone as Tone) ? (v.tone as Tone) : "shd" }; } catch { return DEF; } };
export const useSound = create<SoundPrefs & { ready: boolean; init: () => void; save: (p: Partial<SoundPrefs>) => void }>((set, get) => ({
  ...DEF, ready: false,
  init: () => { if (!get().ready) set({ ...read(), ready: true }); },
  save: (p) => { set(p); const { on, vol, tone, req, away, sent, pop, desk, preview } = get(); try { localStorage.setItem(KEY, JSON.stringify({ on, vol, tone, req, away, sent, pop, desk, preview })); } catch { /* ไม่มีที่เก็บ */ } },
}));

let ctx: AudioContext | null = null;
/** เบราว์เซอร์ให้มีเสียงได้หลังผู้ใช้แตะหน้าเว็บครั้งแรก */
export function unlockSound() { try { ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume(); } catch { /* เครื่องไม่มีเสียง */ } }

type Out = { c: AudioContext; to: AudioNode };
/** กระดิ่งแก้ว: เสียงหลัก + ฮาร์มอนิกไม่ลงตัวที่จางเร็วกว่า */
function bell({ c, to }: Out, f: number, at: number, len: number, g: number) {
  for (const [k, a, d] of [[1, 1, 1], [2.01, 0.28, 0.55], [3.98, 0.12, 0.22]] as const) {
    const o = c.createOscillator(), e = c.createGain(); o.type = "sine"; o.frequency.value = f * k;
    e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(g * a, at + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, at + len * d);
    o.connect(e).connect(to); o.start(at); o.stop(at + len * d + 0.02);
  }
}
function knock({ c, to }: Out, f: number, at: number, g: number) {
  const o = c.createOscillator(), e = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(f * 1.6, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.03);
  e.gain.setValueAtTime(g, at); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.11); o.connect(e).connect(to); o.start(at); o.stop(at + 0.13);
}
function drop({ c, to }: Out, f: number, at: number, g: number) {
  const o = c.createOscillator(), e = c.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 2.1, at + 0.09);
  e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(g, at + 0.012); e.gain.exponentialRampToValueAtTime(0.0001, at + 0.2); o.connect(e).connect(to); o.start(at); o.stop(at + 0.22);
}
export function playSound(what: "msg" | "req" | "sent", p: Pick<SoundPrefs, "vol" | "tone"> = useSound.getState()): boolean {
  unlockSound(); if (!ctx) return false;
  // เพิ่งแตะหน้าเว็บครั้งแรก: ระบบเสียงใช้เวลาตื่นเสี้ยววินาที → รอแล้วเล่น · ยังไม่เคยแตะเลย = ไม่เล่น (ไม่ปล่อยเสียงค้างมาดังทีหลัง)
  if (ctx.state !== "running") { const t0 = Date.now(); void ctx.resume().then(() => { if (ctx?.state === "running" && Date.now() - t0 < 1500) sound(ctx, what, p); }).catch(() => undefined); return false; }
  sound(ctx, what, p); return true;
}
function sound(c: AudioContext, what: "msg" | "req" | "sent", p: Pick<SoundPrefs, "vol" | "tone">) {
  const m = c.createGain(), soft = c.createBiquadFilter(), echo = c.createDelay(0.5), fb = c.createGain(); m.gain.value = p.vol * 0.5; soft.type = "lowpass"; soft.frequency.value = 7000;
  echo.delayTime.value = 0.13; fb.gain.value = 0.16; m.connect(soft).connect(c.destination); soft.connect(echo).connect(fb).connect(c.destination);
  const o: Out = { c, to: m }; let t = c.currentTime + 0.02;
  if (what === "sent") { drop(o, 520, t, 0.22); return; }
  if (what === "req") { knock(o, 196, t, 0.9); knock(o, 247, t + 0.13, 0.9); t += 0.32; }
  if (p.tone === "drop") { drop(o, 440, t, 0.6); drop(o, 660, t + 0.13, 0.6); }
  else if (p.tone === "wood") { knock(o, 587, t, 0.8); knock(o, 880, t + 0.1, 0.8); knock(o, 1175, t + 0.2, 0.7); }
  else { bell(o, 587.33, t, 0.5, 0.42); bell(o, 880, t + 0.1, 0.55, 0.42); bell(o, 1318.51, t + 0.24, 1.3, 0.46); }
}
/** แจ้งเตือนจริง: ตามที่ตั้งไว้ + ดังแท็บเดียว */
export function ring(what: "msg" | "req") {
  const s = useSound.getState(); if (!s.on || (what === "req" && !s.req) || (document.visibilityState === "hidden" && !s.away)) return;
  if (!navigator.locks) { playSound(what); return; }
  void navigator.locks.request(`shd-chat-${what}`, { ifAvailable: true }, async (lock) => { if (lock && playSound(what)) await new Promise((r) => setTimeout(r, 4000)); }).catch(() => undefined);
}
