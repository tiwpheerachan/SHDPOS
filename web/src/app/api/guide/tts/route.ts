// =====================================================================
// เสียงอ่านคู่มือแบบ AI (ธรรมชาติ) — สร้างครั้งเดียวต่อข้อความ แล้วเก็บไว้ใช้ซ้ำตลอด
//   GET ?topic=<id>&step=<n>&lang=th|en|zh → { url } ไฟล์ MP3 สาธารณะใน Storage (bucket guide-tts)
//   ชื่อไฟล์ = sha256(ผู้ให้บริการ|เสียง|ภาษา|ข้อความ) → ข้อความเดิม = ไฟล์เดิม (ไม่เรียก AI ซ้ำ) · แก้ข้อความ = ไฟล์ใหม่เฉพาะขั้นนั้น
//   ผู้ให้บริการ (ใช้ตัวแรกที่มี key): ELEVENLABS_API_KEY (เสียงธรรมชาติที่สุด · โมเดล eleven_v3 รองรับไทย) → GOOGLE_TTS_API_KEY → OPENAI_API_KEY
//     ElevenLabs: ELEVENLABS_VOICE_ID (ค่าเริ่มต้น Sarah) · ELEVENLABS_MODEL (ค่าเริ่มต้น eleven_v3)
//     เลือกเสียงได้: GOOGLE_TTS_VOICE_TH / _EN / _ZH · OPENAI_TTS_VOICE · OPENAI_TTS_MODEL
//   ไม่มี key → 404 { fallback: true } → เบราว์เซอร์ใช้เสียงของเครื่องแทน (ฟรี)
//   รับเฉพาะข้อความในคู่มือ (อ้างด้วย topic/step) — ส่งข้อความอิสระมาให้สร้างเสียงไม่ได้ กันค่าใช้จ่ายบานปลาย
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { topicById } from "@/lib/guide/registry";

export const dynamic = "force-dynamic";
const BUCKET = "guide-tts";
const reply = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });
type Lang = "th" | "en" | "zh";

function provider(): { name: "elevenlabs" | "google" | "openai"; voice: (l: Lang) => string } | null {
  if (process.env.ELEVENLABS_API_KEY) return { name: "elevenlabs", voice: () => `${process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL"}:${process.env.ELEVENLABS_MODEL || "eleven_v3"}` };
  if (process.env.GOOGLE_TTS_API_KEY) return { name: "google", voice: (l) => (l === "th" ? process.env.GOOGLE_TTS_VOICE_TH || "th-TH-Neural2-C" : l === "zh" ? process.env.GOOGLE_TTS_VOICE_ZH || "cmn-CN-Wavenet-A" : process.env.GOOGLE_TTS_VOICE_EN || "en-US-Neural2-F") };
  if (process.env.OPENAI_API_KEY) return { name: "openai", voice: () => process.env.OPENAI_TTS_VOICE || "nova" };
  return null;
}
/** ข้อความที่อ่านของขั้นนี้ (หัวข้อ + คำอธิบาย + เคล็ดลับ) — ตรงกับที่เบราว์เซอร์อ่าน */
function stepText(topicId: string, step: number, l: Lang) {
  const t = topicById(topicId); const s = t?.steps[step]; if (!s) return null;
  const i = l === "en" ? 1 : l === "zh" ? 2 : 0;
  const tipWord = l === "en" ? "Tip" : l === "zh" ? "提示" : "เคล็ดลับ";
  return [s.title[i], s.body[i], s.tip ? `${tipWord}: ${s.tip[i]}` : ""].filter(Boolean).join(". ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/[•·→›]/g, ", ").replace(/\s*\n+\s*/g, ". ").replace(/["“”]/g, "").replace(/\s{2,}/g, " ").trim();
}

async function synthesize(p: NonNullable<ReturnType<typeof provider>>, text: string, l: Lang): Promise<Buffer> {
  if (p.name === "elevenlabs") {
    const [voice, model] = p.voice(l).split(":");
    // eleven_v3: แท็กอารมณ์ [warmly] ทำให้น้ำเสียงอบอุ่นเป็นธรรมชาติ (ไม่ถูกอ่านออกเสียง) · language_code ช่วยให้ออกเสียงไทยถูก
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
      method: "POST", headers: { "Content-Type": "application/json", "xi-api-key": process.env.ELEVENLABS_API_KEY! },
      body: JSON.stringify({ text: model === "eleven_v3" ? `[warmly] ${text}` : text, model_id: model, language_code: l, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
    });
    if (!r.ok) throw Error(`ElevenLabs TTS: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return Buffer.from(await r.arrayBuffer());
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

export async function GET(req: NextRequest) {
  try {
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
    const authz = await resolveAuthz(profile);
    if (!authz.allowed || !hasPerm(profile.email, authz, "guide.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
    const sp = req.nextUrl.searchParams;
    const l = (["th", "en", "zh"].includes(sp.get("lang") ?? "") ? sp.get("lang") : "th") as Lang;
    const text = stepText(sp.get("topic") ?? "", Number(sp.get("step")), l);
    if (!text) return reply({ error: "ไม่พบขั้นนี้" }, 404);
    const p = provider();
    if (!p) return reply({ fallback: true, reason: "no_tts_key" }, 404);
    const hash = crypto.createHash("sha256").update(`${p.name}|${p.voice(l)}|${l}|${text}`).digest("hex").slice(0, 40);
    const path = `${l}/${hash}.mp3`;
    const sb = supabaseAdmin();
    const pub = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    // มีไฟล์แล้ว = ใช้เลย (ไม่เรียก AI)
    const ex = await sb.storage.from(BUCKET).list(l, { search: `${hash}.mp3`, limit: 1 });
    if (!ex.error && ex.data?.some((f) => f.name === `${hash}.mp3`)) return reply({ url: pub, cached: true });
    // ยังไม่มี → สร้างครั้งเดียว แล้วเก็บ
    const audio = await synthesize(p, text, l);
    let up = await sb.storage.from(BUCKET).upload(path, audio, { contentType: "audio/mpeg", upsert: true, cacheControl: "31536000" });
    if (up.error && /not found|bucket/i.test(up.error.message)) { await sb.storage.createBucket(BUCKET, { public: true }); up = await sb.storage.from(BUCKET).upload(path, audio, { contentType: "audio/mpeg", upsert: true, cacheControl: "31536000" }); }
    if (up.error) throw Error(up.error.message);
    return reply({ url: pub, cached: false });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : String(e), fallback: true }, 502); }
}
