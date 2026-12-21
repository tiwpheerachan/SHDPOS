// ตัวช่วยเสียงอ่านคู่มือ/ข้อสอบ (ใช้โดย /api/guide/tts) — ผู้ให้บริการ · ข้อความที่อ่าน · คิวคำขอ + ลองใหม่เมื่อ 429
import { supabaseAdmin } from "@/lib/supabase/admin";
import { topicById } from "@/lib/guide/registry";
import { QUIZ_BANK } from "@/lib/guide/quiz";

export type Lang = "th" | "en" | "zh";

export function provider(): { name: "elevenlabs" | "google" | "openai"; voice: (l: Lang) => string } | null {
  if (process.env.ELEVENLABS_API_KEY) return { name: "elevenlabs", voice: () => `${process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL"}:${process.env.ELEVENLABS_MODEL || "eleven_v3"}` };
  if (process.env.GOOGLE_TTS_API_KEY) return { name: "google", voice: (l) => (l === "th" ? process.env.GOOGLE_TTS_VOICE_TH || "th-TH-Neural2-C" : l === "zh" ? process.env.GOOGLE_TTS_VOICE_ZH || "cmn-CN-Wavenet-A" : process.env.GOOGLE_TTS_VOICE_EN || "en-US-Neural2-F") };
  if (process.env.OPENAI_API_KEY) return { name: "openai", voice: () => process.env.OPENAI_TTS_VOICE || "nova" };
  return null;
}
const clean = (t: string) => t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/[•·→›]/g, ", ").replace(/\s*\n+\s*/g, ". ").replace(/["“”]/g, "").replace(/\s{2,}/g, " ").trim();

/** โจทย์ข้อสอบ + ตัวเลือก (ไม่อ่านเฉลย) — ตรงกับที่หน้าข้อสอบอ่าน */
export async function quizText(id: string, l: Lang): Promise<string | null> {
  const i = l === "en" ? 1 : l === "zh" ? 2 : 0;
  type Q = { type?: string; q: string[]; choices?: string[][] };
  let q: Q | null = null;
  const m = /^b:([\w-]+):(\d+)$/.exec(id);
  if (m) q = ((QUIZ_BANK as unknown as Record<string, Q[]>)[m[1]] ?? [])[Number(m[2])] ?? null;
  else if (/^[0-9a-f-]{36}$/i.test(id)) q = ((await supabaseAdmin().from("guide_questions").select("type,q,choices").eq("id", id).eq("active", true).maybeSingle()).data as Q | null) ?? null;
  if (!q?.q) return null;
  const pick = (x: string[] | string) => (Array.isArray(x) ? x[i] || x[0] : x);
  // ข้อเรียงลำดับ: items เก็บเรียงถูกอยู่แล้ว → อ่านแค่โจทย์ (อ่านขั้นตอน = เฉลยคำตอบ) · ข้อเขียน: อ่านแค่โจทย์
  const parts = [pick(q.q), ...(q.type === "order" || q.type === "written" ? [] : (q.choices ?? []).map((c, k) => `${"ABCDE"[k]}. ${pick(c)}`))];
  return clean(parts.filter(Boolean).join(". "));
}

// เครดิต ElevenLabs หมด (quota_exceeded) → พักเรียก 30 นาที ใช้เสียงเครื่องแทน (ไม่ยิงซ้ำให้โดนปฏิเสธทุกครั้งที่กดฟัง)
let quotaUntil = 0;
export const ttsQuotaBlocked = () => Date.now() < quotaUntil;

// คิวคำขอสร้างเสียง: ไม่เกิน 2 พร้อมกันต่อเซิร์ฟเวอร์ (ตามเพดานของ key)
let running = 0; const waiting: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((r) => waiting.push(r));
  running++;
  try { return await fn(); } finally { running--; waiting.shift()?.(); }
}

/** ข้อความที่อ่านของขั้นนี้ (หัวข้อ + คำอธิบาย + เคล็ดลับ) — ตรงกับที่เบราว์เซอร์อ่าน */
export function stepText(topicId: string, step: number, l: Lang) {
  const t = topicById(topicId); const s = t?.steps[step]; if (!s) return null;
  const i = l === "en" ? 1 : l === "zh" ? 2 : 0;
  const tipWord = l === "en" ? "Tip" : l === "zh" ? "提示" : "เคล็ดลับ";
  return [s.title[i], s.body[i], s.tip ? `${tipWord}: ${s.tip[i]}` : ""].filter(Boolean).join(". ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/[•·→›]/g, ", ").replace(/\s*\n+\s*/g, ". ").replace(/["“”]/g, "").replace(/\s{2,}/g, " ").trim();
}

export async function synthesize(p: NonNullable<ReturnType<typeof provider>>, text: string, l: Lang): Promise<Buffer> {
  if (p.name === "elevenlabs") {
    const [voice, model] = p.voice(l).split(":");
    // eleven_v3: แท็กอารมณ์ [warmly] ทำให้น้ำเสียงอบอุ่นเป็นธรรมชาติ (ไม่ถูกอ่านออกเสียง) · language_code ช่วยให้ออกเสียงไทยถูก
    const body = JSON.stringify({ text: model === "eleven_v3" ? `[warmly] ${text}` : text, model_id: model, language_code: l, voice_settings: { stability: 0.5, similarity_boost: 0.75 } });
    // 429 (คำขอพร้อมกันเกิน/ชั่วคราว) → รอแล้วลองใหม่ สูงสุด 5 ครั้ง (คนอื่น/เครื่องอื่นใช้ key เดียวกันได้)
    for (let attempt = 0; ; attempt++) {
      const r = await withSlot(() => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
        method: "POST", headers: { "Content-Type": "application/json", "xi-api-key": process.env.ELEVENLABS_API_KEY! }, body,
      }));
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      const msg = (await r.text()).slice(0, 200);
      if (/quota_exceeded/.test(msg)) quotaUntil = Date.now() + 30 * 60_000;
      if (r.status === 429 && attempt < 5) { await new Promise((ok) => setTimeout(ok, 700 * (attempt + 1) + Math.random() * 400)); continue; }
      throw Error(`ElevenLabs TTS: ${r.status} ${msg}`);
    }
  }
  if (p.name === "google") {
    const voice = p.voice(l), languageCode = voice.split("-").slice(0, 2).join("-");
    const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(process.env.GOOGLE_TTS_API_KEY!)}`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: { text }, voice: { languageCode, name: voice }, audioConfig: { audioEncoding: "MP3", speakingRate: 1 } }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.audioContent) throw Error(`Google TTS: ${j.error?.message ?? r.status}`);
    return Buffer.from(j.audioContent, "base64");
  }
  const instructions = l === "th" ? "พูดภาษาไทยอย่างเป็นธรรมชาติ น้ำเสียงอบอุ่น เป็นกันเอง ชัดเจน เหมือนพี่เลี้ยงสอนงานพนักงานใหม่" : l === "zh" ? "用自然、亲切、清晰的普通话讲解，像带新员工的导师。" : "Speak naturally, warm and clear, like a friendly trainer.";
  const r = await fetch("https://api.openai.com/v1/audio/speech", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts", voice: p.voice(l), input: text, instructions, response_format: "mp3" }) });
  if (!r.ok) throw Error(`OpenAI TTS: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

