// GET /api/pos/menu-categories — ชื่อหมวด L2/L3 ของ MDM ที่มีสินค้าอยู่ ใช้ทำเมนูหน้าขาย (ต้องล็อกอิน) · ready:false = ยังไม่ลง 0182
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const authz = await resolveAuthz(profile);
  if (!(["pos.sell", "inventory.view", "product.view"] as const).some((k) => hasPerm(profile.email, authz, k))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const r = await supabaseAdmin().rpc("pos_menu_categories");
  return NextResponse.json(r.error ? { ready: false, categories: [] } : { ready: true, categories: r.data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
