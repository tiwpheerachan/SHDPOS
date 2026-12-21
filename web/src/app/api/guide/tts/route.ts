// =====================================================================
// เสียงอ่านคู่มือแบบ AI (ธรรมชาติ) — สร้างครั้งเดียวต่อข้อความ แล้วเก็บไว้ใช้ซ้ำตลอด
//   GET ?topic=<id>&step=<n>&lang=th|en|zh → { url } ไฟล์ MP3 สาธารณะใน Storage (bucket guide-tts)
//   ชื่อไฟล์ = sha256(ผู้ให้บริการ|เสียง|ภาษา|ข้อความ) → ข้อความเดิม = ไฟล์เดิม (ไม่เรียก AI ซ้ำ) · แก้ข้อความ = ไฟล์ใหม่เฉพาะขั้นนั้น
//   ผู้ให้บริการ (ใช้ตัวแรกที่มี key): ELEVENLABS_API_KEY (เสียงธรรมชาติที่สุด · โมเดล eleven_v3 รองรับไทย) → GOOGLE_TTS_API_KEY → OPENAI_API_KEY
//     ElevenLabs: ELEVENLABS_VOICE_ID (ค่าเริ่มต้น Sarah) · ELEVENLABS_MODEL (ค่าเริ่มต้น eleven_v3)
//     เลือกเสียงได้: GOOGLE_TTS_VOICE_TH / _EN / _ZH · OPENAI_TTS_VOICE · OPENAI_TTS_MODEL
//   ไม่มี key → 404 { fallback: true } → เบราว์เซอร์ใช้เสียงของเครื่องแทน (ฟรี)
//   GET ?q=<id ข้อสอบ>&lang= → อ่านโจทย์+ตัวเลือก (ข้อสอบในโค้ด b:<topic>:<n> หรือที่หัวหน้าเพิ่มใน guide_questions)
//   รับเฉพาะข้อความในคู่มือ/ข้อสอบ (อ้างด้วย id) — ส่งข้อความอิสระมาให้สร้างเสียงไม่ได้ กันค่าใช้จ่ายบานปลาย
//   ElevenLabs จำกัดคำขอพร้อมกัน (key นี้ = 2) → คิวในเซิร์ฟเวอร์ไม่เกิน 2 + ลองใหม่เมื่อโดน 429
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { provider, quizText, stepText, synthesize, ttsQuotaBlocked, type Lang } from "@/lib/server/guide-tts";

export const dynamic = "force-dynamic";
const BUCKET = "guide-tts";
const reply = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest) {
  try {
    const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
    if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
    const authz = await resolveAuthz(profile);
    if (!authz.allowed || !hasPerm(profile.email, authz, "guide.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
    const sp = req.nextUrl.searchParams;
    const l = (["th", "en", "zh"].includes(sp.get("lang") ?? "") ? sp.get("lang") : "th") as Lang;
    const text = sp.get("q") ? await quizText(sp.get("q")!, l) : stepText(sp.get("topic") ?? "", Number(sp.get("step")), l);
    if (!text) return reply({ error: "ไม่พบข้อความนี้", fallback: true }, 404);
    const p = provider();
    if (!p) return reply({ fallback: true, reason: "no_tts_key" }, 404);
    const hash = crypto.createHash("sha256").update(`${p.name}|${p.voice(l)}|${l}|${text}`).digest("hex").slice(0, 40);
    const path = `${l}/${hash}.mp3`;
    const sb = supabaseAdmin();
    const pub = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    // มีไฟล์แล้ว = ใช้เลย (ไม่เรียก AI)
    const ex = await sb.storage.from(BUCKET).list(l, { search: `${hash}.mp3`, limit: 1 });
    if (!ex.error && ex.data?.some((f) => f.name === `${hash}.mp3`)) return reply({ url: pub, cached: true });
    // เครดิตหมดอยู่ → ไม่เรียก ElevenLabs (503 = ชั่วคราว เบราว์เซอร์ไม่จำ ลองใหม่ได้ภายหลัง)
    if (ttsQuotaBlocked()) return reply({ fallback: true, reason: "tts_quota" }, 503);
    // ยังไม่มี → สร้างครั้งเดียว แล้วเก็บ
    const audio = await synthesize(p, text, l);
    let up = await sb.storage.from(BUCKET).upload(path, audio, { contentType: "audio/mpeg", upsert: true, cacheControl: "31536000" });
    if (up.error && /not found|bucket/i.test(up.error.message)) { await sb.storage.createBucket(BUCKET, { public: true }); up = await sb.storage.from(BUCKET).upload(path, audio, { contentType: "audio/mpeg", upsert: true, cacheControl: "31536000" }); }
    if (up.error) throw Error(up.error.message);
    return reply({ url: pub, cached: false });
  } catch (e) {
    console.error("[guide-tts]", e instanceof Error ? e.message : e); // เห็นสาเหตุใน log (เดิมเงียบ)
    return reply({ error: e instanceof Error ? e.message : String(e), fallback: true, retry: true }, 502);
  }
}
