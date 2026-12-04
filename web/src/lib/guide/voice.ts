// โหมดลำโพง: อ่านคู่มือ/ข้อสอบออกเสียง 3 ภาษา
//   1) เสียง AI ธรรมชาติ (ถ้าตั้งค่า key ไว้): ไฟล์เสียงสร้างครั้งเดียวต่อข้อความ เก็บใน Storage จับคู่ด้วย hash เนื้อหา
//      → เล่นซ้ำกี่ครั้งก็ไม่เรียก AI ใหม่ · แก้ข้อความเมื่อไร สร้างใหม่เฉพาะขั้นนั้น (/api/guide/tts)
//   2) ไม่มีเสียง AI → เสียงอ่านของเครื่อง (Web Speech API) ฟรี
import { create } from "zustand";
import type { Locale } from "@/lib/i18n/dict";

const LANG: Record<Locale, string> = { th: "th-TH", en: "en-US", zh: "zh-CN" };
let audio: HTMLAudioElement | null = null;
let token = 0; // กันเสียงเก่าเล่นทับเมื่อเปลี่ยนขั้นเร็ว ๆ

/** สถานะกำลังพูด (ใช้ทำ animation ปุ่มลำโพง) · แหล่งเสียงที่ใช้อยู่ */
export const useVoiceState = create<{ speaking: boolean; source: "ai" | "device" | null }>(() => ({ speaking: false, source: null }));
const setSpeaking = (speaking: boolean, source: "ai" | "device" | null = null) => useVoiceState.setState({ speaking, source: speaking ? source : null });

export const voiceSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** เสียงของเครื่องที่ตรงภาษา (ไม่มี = null → แจ้งผู้ใช้) */
export function voiceFor(locale: Locale): SpeechSynthesisVoice | null {
  if (!voiceSupported()) return null;
  const vs = window.speechSynthesis.getVoices(), want = LANG[locale].toLowerCase(), pre = want.slice(0, 2);
  return vs.find((v) => v.lang.toLowerCase() === want && /google|natural|premium|enhanced|neural/i.test(v.name))
    ?? vs.find((v) => v.lang.toLowerCase() === want) ?? vs.find((v) => v.lang.toLowerCase().startsWith(pre)) ?? null;
}

/** ทำข้อความให้อ่านลื่น: ตัดอีโมจิ/สัญลักษณ์ · ลูกศร/จุดคั่น = หยุดสั้น */
export function speakable(text: string) {
  return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/[•·→›]/g, ", ").replace(/\s*\n+\s*/g, ". ").replace(/["“”]/g, "").replace(/\s{2,}/g, " ").trim();
}

export function stopVoice() {
  token++;
  try { if (voiceSupported()) window.speechSynthesis.cancel(); } catch { /* ignore */ }
  if (audio) { audio.pause(); audio = null; }
  setSpeaking(false);
}

/** อ่านด้วยเสียงของเครื่อง — คืนค่า false ถ้าเครื่องนี้ไม่มีเสียงของภาษานั้น */
export function speak(text: string, locale: Locale, opts: { rate?: number; onEnd?: () => void } = {}) {
  stopVoice();
  if (!voiceSupported() || !text.trim()) return false;
  const u = new SpeechSynthesisUtterance(speakable(text));
  u.lang = LANG[locale];
  const v = voiceFor(locale); if (v) u.voice = v;
  u.rate = opts.rate ?? 1;
  u.onstart = () => setSpeaking(true, "device");
  u.onend = () => { setSpeaking(false); opts.onEnd?.(); };
  u.onerror = () => setSpeaking(false);
  window.speechSynthesis.speak(u);
  return !!v;
}

// แคชคำตอบของ /api/guide/tts ในหน้า (ไม่ถามเซิร์ฟเวอร์ซ้ำ)
const ttsCache = new Map<string, string | null>();
/** อ่านขั้นของคู่มือ: ลองเสียง AI ที่สร้างไว้ก่อน → ไม่มี = เสียงของเครื่อง */
export async function speakGuideStep(key: { topic: string; step: number }, fallbackText: string, locale: Locale, rate = 1): Promise<"ai" | "device" | "none"> {
  stopVoice(); const my = ++token;
  const k = `${key.topic}|${key.step}|${locale}`;
  let url = ttsCache.get(k);
  if (url === undefined) {
    try { const r = await fetch(`/api/guide/tts?topic=${encodeURIComponent(key.topic)}&step=${key.step}&lang=${locale}`, { cache: "no-store" }); const j = r.ok ? await r.json() : null; url = j?.url ?? null; }
    catch { url = null; }
    ttsCache.set(k, url ?? null);
  }
  if (my !== token) return "none"; // ผู้ใช้เปลี่ยนขั้นไปแล้ว
  if (url) {
    audio = new Audio(url); audio.playbackRate = rate; audio.preservesPitch = true;
    audio.onplay = () => setSpeaking(true, "ai"); audio.onended = () => setSpeaking(false); audio.onerror = () => { setSpeaking(false); speak(fallbackText, locale, { rate }); };
    try { await audio.play(); return "ai"; } catch { /* เบราว์เซอร์บล็อกเล่นอัตโนมัติ → เสียงเครื่อง */ }
  }
  return speak(fallbackText, locale, { rate }) ? "device" : "none";
}

/** โหลดรายการเสียง (Chrome โหลดแบบ async) */
export function onVoicesReady(cb: () => void) {
  if (!voiceSupported()) return () => {};
  if (window.speechSynthesis.getVoices().length) cb();
  window.speechSynthesis.addEventListener("voiceschanged", cb);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", cb);
}
