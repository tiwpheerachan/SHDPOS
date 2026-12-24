// /api/traffic — ลูกค้าเข้าร้าน × ยอดขาย (0181) · นิยามตัวเลข: lib/traffic.ts
//   GET ?branch_id=&day=       วันเดียวของสาขา (หน้าร้านกดบันทึก)                 สิทธิ์ traffic.log หรือ traffic.view
//   GET ?part=meta             สาขา + แบรนด์ในขอบเขต (ตัวกรองของรายงานขายประจำวัน/เป้า)   สิทธิ์ traffic.view / form.view / form.review / sales.target
//   GET ?from=&to=             ทุกสาขาในขอบเขต + ช่วงก่อนหน้ายาวเท่ากัน (รายงาน)     สิทธิ์ traffic.view
//   POST {add, client_id, branch_id, at?, groups, people, source, outcome, reason, brand_id, interest, note} · {update, id, …} · {remove, id} · {close|reopen, branch_id, day}
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { withCompression } from "@/lib/server/with-compression";
import { branchBrandMap } from "@/lib/server/branch-brands";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { OUTCOMES, REASONS, SOURCES } from "@/lib/traffic";
import { formsReady, must, needBranch, salesCells, scopeIds, storeCtx, trafficRows } from "@/lib/server/forms";
import { reportTraffic } from "@/lib/server/daily-sales";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const DATE = /^\d{4}-\d{2}-\d{2}$/, BACK_DAYS = 7;
const strip = (r: object & { created_by?: string }, me: string | null) => { const { created_by, ...x } = r; return { ...x, mine: !!me && created_by === me }; };

async function getHandler(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams, today = bkkToday();
    if (!c.can.log && !c.can.view && !c.can.results && !c.can.target) throw new PosError("ไม่มีสิทธิ์ดูข้อมูลลูกค้าเข้าร้าน", 403);
    if (!(await formsReady(sb))) return reply({ ready: false });
    if (sp.get("part") === "meta") {
      const ids = scopeIds(c); let q = sb.from("branches").select("id,name,name_th").eq("is_active", true).neq("branch_type", "warehouse").order("code").limit(2000); if (ids) q = q.in("id", ids);
      const [B, R, bb] = await Promise.all([q, sb.from("brands").select("id,name,name_th,logo_url").order("name"), branchBrandMap(c.branches)]);
      return reply({ ready: true, branches: (must(B, "อ่านสาขา") as { id: string; name: string; name_th: string | null }[]).map((b) => ({ id: b.id, name: b.name_th || b.name, brands: bb.map[b.id] ?? [] })), brands: (must(R, "อ่านแบรนด์") as { id: string; name: string; name_th: string | null; logo_url: string | null }[]).filter((b) => (c.brands === null || c.brands.includes(b.id)) && Object.values(bb.map).some((l) => l.includes(b.id))).map((b) => ({ id: b.id, name: b.name_th || b.name, logo: b.logo_url })) });
    }
    if (!c.can.log && !c.can.view) throw new PosError("ไม่มีสิทธิ์ดูข้อมูลลูกค้าเข้าร้าน", 403);
    const branch = sp.get("branch_id");
    if (branch) {
      if (!UUID.test(branch)) throw new PosError("สาขาไม่ถูกต้อง"); needBranch(c, branch);
      const day = DATE.test(sp.get("day") ?? "") ? sp.get("day")! : today, first = dayStr(dayNum(day) - 6);
      const [t, sales, bb, R] = await Promise.all([trafficRows(sb, [branch], first, day), salesCells(sb, c, [branch], first, day), branchBrandMap([branch]), sb.from("brands").select("id,name,name_th").order("name")]);
      return reply({ ready: true, today, day, from: first, rows: t.rows.map((r) => strip(r as never, c.actor)), closed: t.closed.map(({ closed_by: _x, ...x }) => x), sales, brands: (must(R, "อ่านแบรนด์") as { id: string; name: string; name_th: string | null }[]).filter((b) => bb.map[branch]?.includes(b.id)).map((b) => ({ id: b.id, name: b.name_th || b.name })), can: { log: c.can.log && dayNum(today) - dayNum(day) <= BACK_DAYS, view: c.can.view } });
    }
    if (!c.can.view) throw new PosError("ไม่มีสิทธิ์ดูรายงานลูกค้าเข้าร้าน", 403);
    const from = DATE.test(sp.get("from") ?? "") ? sp.get("from")! : dayStr(dayNum(today) - 29), to = DATE.test(sp.get("to") ?? "") ? sp.get("to")! : today, len = dayNum(to) - dayNum(from) + 1;
    if (!(len > 0) || len > 92) throw new PosError("เลือกช่วงวันที่ได้ไม่เกิน 92 วัน");
    const ids = scopeIds(c), pFrom = dayStr(dayNum(from) - len);
    let bq = sb.from("branches").select("id,name,name_th,brand_id").eq("is_active", true).neq("branch_type", "warehouse").order("code").limit(2000); if (ids) bq = bq.in("id", ids);
    const [t, sales, B, R, bb] = await Promise.all([trafficRows(sb, ids, pFrom, to), salesCells(sb, c, ids, pFrom, to), bq, sb.from("brands").select("id,name,name_th").order("name"), branchBrandMap(c.branches)]);
    const extra = await reportTraffic(sb, c, ids, pFrom, to, t, sales);
    return reply({ ready: true, today, from, to, prev_from: pFrom, rows: [...t.rows, ...extra].map((r) => strip(r as never, c.actor)), closed: t.closed.map(({ closed_by: _x, note: _n, ...x }) => x), sales,
      branches: (must(B, "อ่านสาขา") as { id: string; name: string; name_th: string | null; brand_id: string | null }[]).map((b) => ({ id: b.id, name: b.name_th || b.name, brands: bb.map[b.id] ?? [] })),
      brands: (must(R, "อ่านแบรนด์") as { id: string; name: string; name_th: string | null }[]).filter((b) => c.brands === null || c.brands.includes(b.id)).map((b) => ({ id: b.id, name: b.name_th || b.name })) });
  } catch (e) { return fail(e); }
}
export const GET = withCompression(getHandler);

const pick = <T extends string>(v: unknown, list: readonly T[], what: string): T | null => { if (v === null || v === undefined || v === "") return null; if (!list.includes(v as T)) throw new PosError(`${what}ไม่ถูกต้อง`); return v as T; };
const text = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req), sb = supabaseAdmin(), b = object(await req.json()), today = bkkToday();
    if (!c.can.log || !c.actor) throw new PosError("ไม่มีสิทธิ์บันทึกลูกค้าเข้าร้าน", 403);
    if (!(await formsReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้บันทึกลูกค้าเข้าร้าน (0181)", 503);
    const okDay = (d: string) => { if (!DATE.test(d) || Number.isNaN(dayNum(d))) throw new PosError("วันที่ไม่ถูกต้อง"); if (d > today) throw new PosError("บันทึกล่วงหน้าไม่ได้"); if (dayNum(today) - dayNum(d) > BACK_DAYS) throw new PosError(`บันทึกหรือแก้ย้อนหลังได้ไม่เกิน ${BACK_DAYS} วัน`); };
    const fields = () => {
      const outcome = pick(b.outcome, OUTCOMES, "ผลลัพธ์"); if (!outcome) throw new PosError("เลือกว่าลูกค้าซื้อหรือมาดู");
      const groups = Number(b.groups ?? 1), people = Number(b.people ?? groups);
      if (!Number.isInteger(groups) || groups < 1 || groups > 500 || !Number.isInteger(people) || people < groups || people > 5000) throw new PosError("จำนวนลูกค้าไม่ถูกต้อง");
      if (b.brand_id && !UUID.test(b.brand_id)) throw new PosError("แบรนด์ไม่ถูกต้อง");
      return { outcome, groups, people, source: pick(b.source, SOURCES, "ช่องทาง"), reason: outcome === "looking" || outcome === "interested" ? pick(b.reason, REASONS, "เหตุผล") : null, brand_id: b.brand_id || null, interest: text(b.interest, 120), note: text(b.note, 300) };
    };
    if (b.action === "add") {
      if (!UUID.test(b.client_id ?? "") || !UUID.test(b.branch_id ?? "")) throw new PosError("ข้อมูลไม่ถูกต้อง"); needBranch(c, b.branch_id);
      const at = b.at ? Date.parse(b.at) : Date.now(); if (!Number.isFinite(at) || at > Date.now() + 5 * 60_000) throw new PosError("เวลาไม่ถูกต้อง"); okDay(bkkToday(at));
      const r = await sb.from("pos_traffic").insert({ ...fields(), client_id: b.client_id, branch_id: b.branch_id, at: new Date(at).toISOString(), created_by: c.actor }).select("id").single();
      if (r.error) { if (/duplicate|unique/i.test(r.error.message)) return reply({ ok: true, duplicate: true, id: (await sb.from("pos_traffic").select("id").eq("client_id", b.client_id).maybeSingle()).data?.id ?? null }); must(r, "บันทึก"); }
      return reply({ ok: true, id: r.data!.id });
    }
    if (b.action === "close" || b.action === "reopen") {
      if (!UUID.test(b.branch_id ?? "")) throw new PosError("สาขาไม่ถูกต้อง"); needBranch(c, b.branch_id); okDay(String(b.day));
      if (b.action === "reopen") must(await sb.from("pos_traffic_days").delete().eq("branch_id", b.branch_id).eq("day", b.day), "เปิดวันใหม่");
      else must(await sb.from("pos_traffic_days").upsert({ branch_id: b.branch_id, day: b.day, note: text(b.note, 300), closed_by: c.actor, closed_at: new Date().toISOString() }, { onConflict: "branch_id,day" }), "ยืนยันวัน");
      return reply({ ok: true });
    }
    if (b.action !== "update" && b.action !== "remove") throw new PosError("คำสั่งไม่ถูกต้อง");
    if (!UUID.test(b.id ?? "")) throw new PosError("รายการไม่ถูกต้อง");
    const row = (await sb.from("pos_traffic").select("id,branch_id,day,created_by").eq("id", b.id).is("deleted_at", null).maybeSingle()).data as { branch_id: string; day: string; created_by: string } | null;
    if (!row) throw new PosError("ไม่พบรายการนี้ อาจถูกลบแล้ว", 404);
    needBranch(c, row.branch_id); okDay(row.day);
    if (row.created_by !== c.actor && !c.can.view) throw new PosError("แก้ได้เฉพาะรายการที่คุณบันทึกเอง หรือให้หัวหน้าแก้", 403);
    must(await sb.from("pos_traffic").update(b.action === "remove" ? { deleted_at: new Date().toISOString(), deleted_by: c.actor } : fields()).eq("id", b.id).select("id"), "บันทึก");
    return reply({ ok: true });
  } catch (e) { return fail(e); }
}
