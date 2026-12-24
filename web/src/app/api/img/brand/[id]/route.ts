// /api/img/brand/<รหัสแบรนด์ใน Dataverse>?v=… — โลโก้แบรนด์จาก MDM (สาธารณะ เหมือนโลโก้บนใบเสร็จ)
//   ส่งผ่านโดเมนเราเพราะต้นทางไม่เปิด CORS — ไม่งั้นโลโก้หายตอนแปลงใบเสร็จเป็นรูปเพื่อพิมพ์ · v เปลี่ยนเมื่อโลโก้เปลี่ยน จึง cache ยาวได้
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const none = (s = 404) => new NextResponse(null, { status: s, headers: { "Cache-Control": "public, max-age=300" } });

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  if (!/^[\w.-]{1,80}$/.test(params.id)) return none(400);
  const r = await supabaseAdmin().from("dv_brands").select("logo_url").eq("brand_id", params.id).maybeSingle();
  const url = r.data?.logo_url as string | null | undefined;
  if (!url || !/^https:\/\/([\w-]+\.)*dataverse\.shd-technology\.co\.th\//.test(url)) return none();
  try {
    const img = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: "error" });
    const type = (img.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!img.ok || !TYPES.includes(type)) return none();
    const buf = await img.arrayBuffer();
    if (buf.byteLength > 5_000_000) return none();
    return new NextResponse(buf, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=2592000", "X-Content-Type-Options": "nosniff" } });
  } catch { return none(502); }
}
