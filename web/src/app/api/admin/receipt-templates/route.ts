// =====================================================================
// /api/admin/receipt-templates — แม่แบบใบเสร็จรายแบรนด์ (0171) · สิทธิ์ receipt.manage
//   GET  → { brands (ที่เห็น พร้อมโลโก้), templates: { default, [brand_id] }, can_default }
//   POST { action:'upload_logo', data } → URL โลโก้
//   POST { brand_id | null, config, version } → บันทึก (แม่แบบกลาง = ผู้ดูแลระดับบริษัทเท่านั้น · แบรนด์ = ตามขอบเขตแบรนด์)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { brandsFor } from "@/lib/server/cost-access";
import { sanitizeReceipt } from "@/lib/receipt-template";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ctx(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return { error: reply({ error: "กรุณาเข้าสู่ระบบ" }, 401) } as const;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !authz.employee_id || !hasPerm(profile.email, authz, "receipt.manage")) return { error: reply({ error: "ไม่มีสิทธิ์ตั้งค่าใบเสร็จ (receipt.manage)" }, 403) } as const;
  const brands = await brandsFor({ email: profile.email, authz }, "receipt.manage");
  return { me: authz.employee_id, brands } as const;
}

export async function GET(req: NextRequest) {
  const c = await ctx(req); if ("error" in c) return c.error;
  const sb = supabaseAdmin();
  let bq = sb.from("brands").select("id,code,name,name_th,logo_url,color,is_active").eq("is_active", true).order("name");
  if (c.brands !== null) bq = bq.in("id", c.brands.length ? c.brands : ["00000000-0000-0000-0000-000000000000"]);
  const [b, t] = await Promise.all([bq, sb.from("pos_receipt_templates").select("brand_id,config,version,updated_at,updated_by")]);
  if (b.error || t.error) return reply({ error: (b.error ?? t.error)!.message }, 503);
  const visible = new Set((b.data ?? []).map((x) => x.id));
  const templates: Record<string, unknown> = {};
  for (const r of t.data ?? []) if (r.brand_id === null || visible.has(r.brand_id)) templates[r.brand_id ?? "default"] = { config: r.config, version: r.version, updated_at: r.updated_at };
  // ใช้กี่สาขาต่อแบรนด์ (ให้รู้ว่าแก้แล้วกระทบกี่สาขา)
  const br = await sb.from("branches").select("brand_id").eq("is_active", true);
  const branchCount: Record<string, number> = {};
  for (const x of br.data ?? []) if (x.brand_id) branchCount[x.brand_id] = (branchCount[x.brand_id] ?? 0) + 1;
  return reply({ brands: b.data ?? [], templates, branch_count: branchCount, can_default: c.brands === null });
}

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") && new URL(req.headers.get("origin")!).host !== req.nextUrl.host) return reply({ error: "origin" }, 403);
  const c = await ctx(req); if ("error" in c) return c.error;
  const b = ((await req.json().catch(() => null)) ?? {}) as { action?: string; data?: string; brand_id?: string | null; config?: unknown; version?: number };
  // อัปโหลดโลโก้ (data URL) → bucket display-media/receipt-logos → คืน URL สาธารณะ (ยังไม่ผูกจนกดบันทึกแม่แบบ)
  if (b.action === "upload_logo") {
    const m = /^data:(image\/(png|jpeg|webp));base64,(.+)$/i.exec(String(b.data ?? ""));
    if (!m) return reply({ error: "รองรับเฉพาะรูป PNG / JPG / WEBP" }, 400);
    const buf = Buffer.from(m[3], "base64");
    if (buf.byteLength > 1024 * 1024) return reply({ error: "โลโก้ใหญ่เกิน 1MB" }, 400);
    const path = `receipt-logos/${crypto.randomUUID()}.${m[2].toLowerCase() === "jpeg" ? "jpg" : m[2].toLowerCase()}`;
    const sb = supabaseAdmin();
    const up = await sb.storage.from("display-media").upload(path, buf, { contentType: m[1].toLowerCase(), upsert: false });
    if (up.error) return reply({ error: up.error.message }, 500);
    return reply({ url: sb.storage.from("display-media").getPublicUrl(path).data.publicUrl });
  }
  const brand = b.brand_id ?? null;
  if (brand !== null && !UUID.test(brand)) return reply({ error: "แบรนด์ไม่ถูกต้อง" }, 400);
  if (brand === null && c.brands !== null) return reply({ error: "แม่แบบกลาง (ข้อมูลบริษัท) แก้ได้เฉพาะผู้ดูแลระดับบริษัท" }, 403);
  if (brand !== null && c.brands !== null && !c.brands.includes(brand)) return reply({ error: "แบรนด์นี้อยู่นอกสิทธิ์ของคุณ" }, 403);
  const config = sanitizeReceipt(b.config);
  const r = await supabaseAdmin().rpc("pos_save_receipt_template", { p_actor: c.me, p_brand: brand, p_config: config, p_version: Number(b.version) || 0 });
  if (r.error) {
    const conflict = r.error.message.includes("receipt_version_conflict");
    return reply({ error: conflict ? "มีคนแก้แม่แบบนี้ไปแล้ว — โหลดใหม่ก่อนบันทึก" : r.error.message }, conflict ? 409 : 400);
  }
  return reply({ saved: r.data, config });
}
