// /api/img/sku?c=<รหัส SKU>[&i=<ลำดับรูป>] — รูปสินค้าจาก Dataverse (ล็อกอินแล้วเท่านั้น)
//   ตอบเป็น redirect ไปลิงก์ชั่วคราว (signed ~15 นาที) — ไม่เก็บลิงก์ไว้ที่ไหน · เบราว์เซอร์ cache ได้ 4 นาที
//   ไม่มีรูป → 404 (คอมโพเนนต์รูปแสดงไอคอนแทน)
//   POST {skus:[...]} → { [SKU]: [{url, source}] } สำหรับแกลเลอรีหลายรูป (ลิงก์ชั่วคราว ห้ามเก็บ)
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { imagesOf, imagesOfMany, mainImage } from "@/lib/server/dv-images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!readSession(req.cookies.get(SSO_COOKIE)?.value)) return new NextResponse(null, { status: 401 });
  const code = (req.nextUrl.searchParams.get("c") ?? "").slice(0, 300);
  if (!code.trim()) return new NextResponse(null, { status: 400 });
  const imgs = await imagesOf(code);
  const idx = Math.max(0, Math.min(20, Number(req.nextUrl.searchParams.get("i") ?? 0) || 0));
  const pick = idx ? [...imgs].sort((a, b) => (a.position ?? 99) - (b.position ?? 99))[idx] : mainImage(imgs);
  if (!pick) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, max-age=600" } });
  return NextResponse.redirect(pick.url, { status: 302, headers: { "Cache-Control": "private, max-age=240" } });
}

export async function POST(req: NextRequest) {
  if (!readSession(req.cookies.get(SSO_COOKIE)?.value)) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { skus?: unknown };
  const skus = Array.isArray(b.skus) ? b.skus.filter((x): x is string => typeof x === "string").slice(0, 200) : [];
  const m = await imagesOfMany(skus);
  return NextResponse.json(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.map((x) => ({ url: x.url, source: x.source }))])), { headers: { "Cache-Control": "no-store" } });
}
