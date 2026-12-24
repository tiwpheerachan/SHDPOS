// POST /api/webhooks/dataverse — รับ Webhook จาก Dataverse MDM (Standard Webhooks v1)
//   ตรวจลายเซ็นด้วย DATAVERSE_WEBHOOK_SECRET → บันทึกลงกล่อง → ตอบ 2xx ทันที → ดึงข้อมูลใหม่จาก API เบื้องหลัง
//   webhook-id ซ้ำ = 200 duplicate · ลายเซ็นผิด = 401 · รูปแบบผิด = 400 · ยังไม่ตั้ง secret / ฐานข้อมูลล่ม = 503 (ต้นทางส่งใหม่เอง)
import { NextRequest, NextResponse } from "next/server";
import { verifyOwWebhook as verifyStandardWebhook } from "@/lib/server/ow-webhook-verify";
import { parseDvEvent, scheduleDvDrain, storeDvEvent } from "@/lib/server/dv-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BODY = 1_000_000;

export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const v = verifyStandardWebhook(raw, req.headers, process.env.DATAVERSE_WEBHOOK_SECRET ?? "");
  if (!v.ok) return NextResponse.json({ error: "unauthorized", reason: v.reason }, { status: v.reason === "not_configured" ? 503 : 401 });
  const e = parseDvEvent(raw, v.id);
  if (!e) return NextResponse.json({ error: "bad_event" }, { status: 400 });
  try {
    const fresh = await storeDvEvent(e);
    if (fresh) scheduleDvDrain();
    return NextResponse.json({ ok: true, status: fresh ? "accepted" : "duplicate" });
  } catch (err) {
    console.error("[dv-webhook:store]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
