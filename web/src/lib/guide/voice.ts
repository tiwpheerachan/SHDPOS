// โหมดลำโพง: อ่านคู่มือ/ข้อสอบออกเสียง 3 ภาษา ด้วยเสียงอ่านของเครื่อง (Web Speech API) — ฟรี ไม่เรียก AI ไม่มีค่าใช้จ่าย
//   ลำดับเลือกเสียง: (อนาคต) ไฟล์เสียง AI ที่สร้างล่วงหน้า → เสียงของเครื่องตามภาษา
//   ไฟล์เสียง AI (ถ้าเปิดใช้): สร้างครั้งเดียวต่อข้อความ จับคู่ด้วย hash ของเนื้อหา — แก้ข้อความเมื่อไรค่อยสร้างใหม่เฉพาะขั้นนั้น
import type { Locale } from "@/lib/i18n/dict";

const LANG: Record<Locale, string> = { th: "th-TH", en: "en-US", zh: "zh-CN" };
let audio: HTMLAudioElement | null = null;

export const voiceSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** เสียงของเครื่องที่ตรงภาษา (ไม่มี = null → แจ้งผู้ใช้) */
export function voiceFor(locale: Locale): SpeechSynthesisVoice | null {
  if (!voiceSupported()) return null;
  const vs = window.speechSynthesis.getVoices(), want = LANG[locale].toLowerCase(), pre = want.slice(0, 2);
  return vs.find((v) => v.lang.toLowerCase() === want && /google|natural|premium|enhanced/i.test(v.name))
    ?? vs.find((v) => v.lang.toLowerCase() === want) ?? vs.find((v) => v.lang.toLowerCase().startsWith(pre)) ?? null;
}

/** ทำข้อความให้อ่านลื่น: ตัดอีโมจิ/สัญลักษณ์ · ลูกศร/จุดคั่น = หยุดสั้น */
export function speakable(text: string) {
  return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/[•·→›]/g, ", ").replace(/\s*\n+\s*/g, ". ").replace(/["“”]/g, "").replace(/\s{2,}/g, " ").trim();
}

export function stopVoice() {
  try { if (voiceSupported()) window.speechSynthesis.cancel(); } catch { /* ignore */ }
  if (audio) { audio.pause(); audio = null; }
}

/** อ่านออกเสียง — คืนค่า false ถ้าเครื่องนี้ไม่มีเสียงของภาษานั้น */
export function speak(text: string, locale: Locale, opts: { rate?: number; onEnd?: () => void } = {}) {
  stopVoice();
  if (!voiceSupported() || !text.trim()) return false;
  const u = new SpeechSynthesisUtterance(speakable(text));
  u.lang = LANG[locale];
  const v = voiceFor(locale); if (v) u.voice = v;
  u.rate = opts.rate ?? 1;
  if (opts.onEnd) u.onend = opts.onEnd;
  window.speechSynthesis.speak(u);
  return !!v;
}

/** โหลดรายการเสียง (Chrome โหลดแบบ async) */
export function onVoicesReady(cb: () => void) {
  if (!voiceSupported()) return () => {};
  if (window.speechSynthesis.getVoices().length) cb();
  window.speechSynthesis.addEventListener("voiceschanged", cb);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", cb);
}
