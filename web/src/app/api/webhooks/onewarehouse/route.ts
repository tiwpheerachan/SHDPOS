// POST /api/webhooks/onewarehouse — รับ Webhook จาก OneWarehouse (Standard Webhooks v1)
//   ตรวจลายเซ็นด้วย OW_WEBHOOK_SECRET (whsec_…) → บันทึกลงกล่อง → ตอบ 2xx ทันที → ประมวลผลต่อเบื้องหลัง (ล้มก็มีวงรอบลองซ้ำ)
//   ซ้ำ (webhook-id เดิม) = 200 · ลายเซ็นผิด = 401 · รูปแบบผิด = 400 · ยังไม่ตั้ง secret / ฐานข้อมูลล่ม = 503 (OW ส่งใหม่เอง)
import { NextRequest, NextResponse } from "next/server";
import { verifyOwWebhook } from "@/lib/server/ow-webhook-verify";
import { parseOwEvent, storeOwEvent, drainOwEvents } from "@/lib/server/ow-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const MAX_BODY = 1_000_000;

export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const v = verifyOwWebhook(raw, req.headers, process.env.OW_WEBHOOK_SECRET ?? "");
  if (!v.ok) return NextResponse.json({ error: "unauthorized", reason: v.reason }, { status: v.reason === "not_configured" ? 503 : 401 });
  const e = parseOwEvent(raw, v.id);
  if (!e) return NextResponse.json({ error: "bad_event" }, { status: 400 });
  try {
    const fresh = await storeOwEvent(e);
    if (fresh) void drainOwEvents().catch((err) => console.error("[ow-webhook]", err instanceof Error ? err.message : err));
    return NextResponse.json({ ok: true, status: fresh ? "accepted" : "duplicate" });
  } catch (err) {
    console.error("[ow-webhook:store]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
