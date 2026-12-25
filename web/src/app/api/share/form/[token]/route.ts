// แบบฟอร์มสาธารณะ (ไม่ต้องล็อกอิน) — GET คำถาม · POST {client_id, form_version, answers} · ไม่เก็บไอพีหรือข้อมูลเครื่องของคนตอบ
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { closedWhy, keepFiles, publicForm, tooFast } from "@/lib/server/public-form";
import { shareReady } from "@/lib/server/forms";
import { cleanAnswers, missing, photoNeed, scoreOf } from "@/lib/forms";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
type Ctx = { params: { token: string } };

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const sb = supabaseAdmin(); if (!(await shareReady(sb))) throw new PosError("ไม่พบแบบฟอร์มนี้", 404);
    const f = await publicForm(sb, params.token), closed = await closedWhy(sb, f);
    return reply({ name: f.name, description: f.description, cover: f.cover, version: f.version, closed, thanks: f.opts.thanks ?? null, fields: closed ? [] : f.fields });
  } catch (e) { return fail(e); }
}
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    requireSameOrigin(req);
    const sb = supabaseAdmin(), f = await publicForm(sb, params.token);
    if (tooFast(f.id, (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "-")) throw new PosError("มีการส่งเข้ามามากเกินไป รอสักครู่แล้วลองใหม่", 429);
    const raw = await req.text(); if (raw.length > 200_000) throw new PosError("คำตอบยาวเกินไป", 413);
    const b = object(JSON.parse(raw)), cid = String(b.client_id ?? ""); if (!UUID.test(cid)) throw new PosError("รหัสการส่งไม่ถูกต้อง");
    if ((await sb.from("pos_form_responses").select("id").eq("client_id", cid).maybeSingle()).data) return reply({ ok: true, duplicate: true });
    const why = await closedWhy(sb, f); if (why) throw new PosError("แบบฟอร์มนี้ปิดรับคำตอบแล้ว", 409);
    if (Number(b.form_version) !== f.version) throw new PosError("แบบฟอร์มเพิ่งถูกแก้ไข ระบบโหลดคำถามใหม่ให้ ตรวจแล้วกดส่งอีกครั้ง", 409);
    const a = cleanAnswers(f.fields, b.answers), used = await keepFiles(sb, f, cid, a);
    const lack = f.fields.map((q) => [q, missing(q, a)] as const).find(([, m]) => m); if (lack) throw new PosError(lack[1] === "photo" ? `รูปข้อ “${lack[0].label}” ยังไม่ครบ ต้องมีอย่างน้อย ${photoNeed(lack[0], a[lack[0].id])} รูป` : `ยังไม่ได้ตอบข้อ “${lack[0].label}”`);
    const s = scoreOf(f.fields, a, f.pass_pct), r = await sb.from("pos_form_responses").insert({ client_id: cid, form_id: f.id, source: "public", form_version: f.version, fields: f.fields, answers: a, score: s.score, max_score: s.max, pct: s.pct, passed: s.passed, fails: s.fails }).select("id").single();
    if (r.error && !/duplicate|unique/i.test(r.error.message)) throw new PosError("ส่งไม่สำเร็จ คำตอบยังอยู่ ลองอีกครั้ง", 503);
    if (r.data && used.length) { const x = await sb.from("pos_form_response_files").update({ response_id: r.data.id }).in("id", used).select("id"); if (x.error) console.error(`[forms] ผูกรูปกับคำตอบ: ${x.error.message}`); }
    return reply({ ok: true });
  } catch (e) { return fail(e); }
}
