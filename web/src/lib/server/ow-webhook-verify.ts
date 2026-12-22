// ตรวจลายเซ็น Standard Webhooks v1: HMAC-SHA256(secret, `${webhook-id}.${webhook-timestamp}.${raw body}`)
import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_S = 5 * 60;
export type VerifyResult = { ok: true; id: string } | { ok: false; reason: "not_configured" | "missing_headers" | "bad_timestamp" | "bad_signature" };

/** ใส่ได้หลาย secret คั่นด้วยช่องว่างหรือ , — ใช้ช่วงเปลี่ยน secret ให้ใบเก่ากับใบใหม่ใช้ได้พร้อมกัน */
function keys(secrets: string): Buffer[] {
  return secrets.split(/[\s,]+/).filter(Boolean).map((s) => Buffer.from(s.replace(/^whsec_/, ""), "base64")).filter((k) => k.length >= 16);
}

export function verifyOwWebhook(raw: string, h: { get(name: string): string | null }, secrets: string, nowMs = Date.now()): VerifyResult {
  const ks = keys(secrets);
  if (!ks.length) return { ok: false, reason: "not_configured" };
  const id = h.get("webhook-id") ?? "", ts = h.get("webhook-timestamp") ?? "", sig = h.get("webhook-signature") ?? "";
  if (!id || id.length > 200 || !ts || !sig) return { ok: false, reason: "missing_headers" };
  if (!/^\d{1,12}$/.test(ts) || Math.abs(nowMs / 1000 - Number(ts)) > TOLERANCE_S) return { ok: false, reason: "bad_timestamp" };
  const given = sig.split(" ").filter((s) => s.startsWith("v1,")).map((s) => Buffer.from(s.slice(3), "base64"));
  const ok = ks.some((k) => {
    const want = createHmac("sha256", k).update(`${id}.${ts}.${raw}`, "utf8").digest();
    return given.some((g) => g.length === want.length && timingSafeEqual(g, want));
  });
  return ok ? { ok: true, id } : { ok: false, reason: "bad_signature" };
}
