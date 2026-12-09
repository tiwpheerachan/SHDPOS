// =====================================================================
// /api/admin/price-types — ประเภทราคา (ป้ายของราคาช่วงเวลา · 0150 pos_price_types)
//   GET                                   → { types: [...], can_manage, ready } (ทุกคนที่ดูสินค้า/ใช้ชีตได้)
//   POST {action:"add", th, en?, zh?, color?} → เพิ่มประเภทใหม่ (สิทธิ์ price.type_manage)
//   POST {action:"toggle", code, active}      → เปิด/ปิดประเภทที่เพิ่มเอง (ประเภทตั้งต้น 6 แบบปิดไม่ได้ · ลบไม่ได้เพราะกฎเก่าอ้างอิง)
//   ปลอดภัยเพราะ price_type เป็นป้ายล้วน — ตัวคิดราคา (pos_effective_prices) ไม่ใช้ค่านี้คำนวณ
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { isSameOrigin } from "@/lib/server/same-origin";
import { invalidatePriceTypes, loadPriceTypes } from "@/lib/server/price-types";
import { BUILTIN_PRICE_TYPES } from "@/lib/pricing/rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const BUILTIN_LABELS: Record<string, [string, string, string]> = { monthly: ["ราคาประจำเดือน", "Monthly price", "月度价格"], launch: ["ราคาเปิดตัว", "Launch price", "上市价"], clearance: ["ราคาเคลียร์สต๊อก", "Clearance", "清仓价"], event: ["ราคาอีเวนต์", "Event price", "活动价"], member: ["ราคาสมาชิก", "Member price", "会员价"], other: ["ราคาพิเศษอื่น ๆ", "Other special price", "其他特价"] };

async function who(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return null;
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return null;
  const can = (k: Parameters<typeof hasPerm>[2]) => hasPerm(profile.email, authz, k);
  return { profile, authz, can };
}
const view = (rows: Awaited<ReturnType<typeof loadPriceTypes>>) => rows
  ? rows.map((r) => ({ code: r.code, th: r.label_th, en: r.label_en, zh: r.label_zh, color: r.color, builtin: r.builtin, active: r.active }))
  : BUILTIN_PRICE_TYPES.map((c) => ({ code: c, th: BUILTIN_LABELS[c][0], en: BUILTIN_LABELS[c][1], zh: BUILTIN_LABELS[c][2], color: null, builtin: true, active: true }));

export async function GET(req: NextRequest) {
  const w = await who(req);
  if (!w) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!w.can("product.view") && !w.can("sheet.use") && !w.can("price.period")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const rows = await loadPriceTypes(supabaseAdmin(), true);
  return reply({ types: view(rows), can_manage: w.can("price.type_manage"), ready: rows !== null });
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return reply({ error: "origin" }, 403);
  const w = await who(req);
  if (!w) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  if (!w.can("price.type_manage")) return reply({ error: "ไม่มีสิทธิ์เพิ่ม/แก้ประเภทราคา (price.type_manage)" }, 403);
  const sb = supabaseAdmin();
  const rows = await loadPriceTypes(sb, true);
  if (rows === null) return reply({ error: "ระบบยังไม่พร้อม — ต้องรัน migration 0150_price_types ก่อน" }, 409);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clean = (x: unknown) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 60) : "");
  if (b.action === "add") {
    const th = clean(b.th), en = clean(b.en) || null, zh = clean(b.zh) || null;
    if (th.length < 2) return reply({ error: "ตั้งชื่อประเภท (ภาษาไทย) อย่างน้อย 2 ตัวอักษร" }, 400);
    const dup = rows.find((r) => [r.label_th, r.label_en, r.label_zh].some((y) => y && y.toLowerCase() === th.toLowerCase()) || (en && r.label_en?.toLowerCase() === en.toLowerCase()));
    if (dup) return reply({ error: `มีประเภท "${dup.label_th}" อยู่แล้ว${dup.active ? "" : " (ปิดใช้งานอยู่ — เปิดใช้แทนได้)"}`, code: dup.code }, 409);
    // รหัส = ชื่ออังกฤษแบบ slug หรือสุ่ม (คงที่ตลอดไป — ป้ายแก้ได้ภายหลัง)
    const slug = (en ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
    let code = /^[a-z][a-z0-9_]{1,29}$/.test(slug) ? slug : `pt_${Math.random().toString(36).slice(2, 8)}`;
    if (rows.some((r) => r.code === code)) code = `${code.slice(0, 30)}_${Math.random().toString(36).slice(2, 5)}`;
    const color = typeof b.color === "string" && /^#[0-9a-fA-F]{6}$/.test(b.color) ? b.color : null;
    const { error } = await sb.from("pos_price_types").insert({ code, label_th: th, label_en: en, label_zh: zh, color, builtin: false, active: true, sort: 100 + rows.length, created_by_email: w.profile.email });
    if (error) return reply({ error: error.message.includes("label_th_uq") ? "มีชื่อประเภทนี้อยู่แล้ว" : error.message }, 409);
    invalidatePriceTypes();
    return reply({ ok: true, code, types: view(await loadPriceTypes(sb, true)) });
  }
  if (b.action === "toggle") {
    const r = rows.find((x) => x.code === b.code);
    if (!r) return reply({ error: "ไม่พบประเภทราคา" }, 404);
    if (r.builtin) return reply({ error: "ประเภทตั้งต้นปิดไม่ได้" }, 400);
    const { error } = await sb.from("pos_price_types").update({ active: b.active === true, updated_at: new Date().toISOString() }).eq("code", r.code);
    if (error) return reply({ error: error.message }, 409);
    invalidatePriceTypes();
    return reply({ ok: true, types: view(await loadPriceTypes(sb, true)) });
  }
  return reply({ error: "action ไม่ถูกต้อง" }, 400);
}
