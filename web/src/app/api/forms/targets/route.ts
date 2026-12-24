// /api/forms/targets — เป้ายอดขายรายสาขา × เดือน (0183)
//   GET ?month=YYYY-MM                 เป้า + ยอดจริงเดือนนี้ + ยอดจริง/เป้าเดือนก่อน    สิทธิ์ sales.target หรือ form.view/traffic.view · ต้องเห็นยอดขายด้วย
//   POST {month, rows:[{branch_id, amount|null, was}]}  was = เป้าที่เห็นตอนแก้ (คนอื่นแก้ไปก่อน = ไม่ทับ)   สิทธิ์ sales.target
import { NextRequest, NextResponse } from "next/server";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { UUID, object } from "@/lib/server/sale-validation";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { daysInMonth } from "@/lib/daily-report";
import { formsReady, must, needBranch, scopeIds, storeCtx } from "@/lib/server/forms";
import { reportReady, salesMath } from "@/lib/server/daily-sales";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;

export async function GET(req: NextRequest) {
  try {
    const c = await storeCtx(req), sb = supabaseAdmin(), today = bkkToday(), m = req.nextUrl.searchParams.get("month") ?? today.slice(0, 7);
    if (!c.can.target && !c.can.results && !c.can.view) throw new PosError("ไม่มีสิทธิ์ดูเป้ายอดขาย", 403);
    if (!MONTH.test(m)) throw new PosError("เดือนไม่ถูกต้อง");
    if (!(await formsReady(sb)) || !(await reportReady(sb))) return reply({ ready: false });
    const first = `${m}-01`, end = `${m}-${daysInMonth(first)}`, pEnd = dayStr(dayNum(first) - 1), pFirst = `${pEnd.slice(0, 7)}-01`, ids = scopeIds(c), upto = first > today ? null : end < today ? end : today;
    let bq = sb.from("branches").select("id,name,name_th,brand_id").eq("is_active", true).neq("branch_type", "warehouse").order("code").limit(2000); if (ids) bq = bq.in("id", ids);
    let tq = sb.from("pos_sales_targets").select("branch_id,month,amount").in("month", [first, pFirst]).limit(5000); if (ids) tq = tq.in("branch_id", ids);
    const [B, T, now, prev] = await Promise.all([bq, tq, upto ? salesMath(sb, c, ids, upto, upto) : null, salesMath(sb, c, ids, pEnd, pEnd)]);
    if (!prev) throw new PosError("ต้องมีสิทธิ์ดูยอดขายจึงจะเห็นเป้า", 403);
    const goal = new Map((must(T, "อ่านเป้า") as { branch_id: string; month: string; amount: number }[]).map((x) => [`${x.branch_id}|${x.month}`, Number(x.amount)]));
    return reply({ ready: true, today, month: m, can: c.can.target, rows: (must(B, "อ่านสาขา") as { id: string; name: string; name_th: string | null; brand_id: string | null }[]).map((b) => {
      const x = upto ? now?.get(`${b.id}|${upto}`)?.math : undefined, p = prev.get(`${b.id}|${pEnd}`)?.math;
      return { branch_id: b.id, name: b.name_th || b.name, brand_id: b.brand_id, target: goal.get(`${b.id}|${first}`) ?? null, mtd: x?.mtd ?? 0, forecast: x?.forecast ?? null, prev: p?.mtd ?? 0, prev_target: goal.get(`${b.id}|${pFirst}`) ?? null };
    }) });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await storeCtx(req), sb = supabaseAdmin(), b = object(await req.json()), m = String(b.month ?? "");
    if (!c.can.target || !c.actor) throw new PosError("ไม่มีสิทธิ์ตั้งเป้ายอดขาย", 403);
    if (!(await reportReady(sb))) throw new PosError("ฐานข้อมูลยังไม่เปิดใช้เป้ายอดขาย (0183)", 503);
    if (!MONTH.test(m)) throw new PosError("เดือนไม่ถูกต้อง");
    const rows = (Array.isArray(b.rows) ? b.rows : []) as { branch_id: string; amount: unknown; was: unknown }[], first = `${m}-01`;
    if (!rows.length || rows.length > 500 || new Set(rows.map((r) => r.branch_id)).size !== rows.length) throw new PosError("ไม่มีรายการให้บันทึก");
    const clean = rows.map((r) => {
      if (!UUID.test(r.branch_id ?? "")) throw new PosError("สาขาไม่ถูกต้อง"); needBranch(c, r.branch_id);
      const amount = r.amount === null || r.amount === "" ? null : Number(r.amount); if (amount !== null && (!Number.isFinite(amount) || amount <= 0 || amount > 1e10)) throw new PosError("เป้าต้องเป็นตัวเลขมากกว่า 0");
      return { branch_id: r.branch_id, amount: amount === null ? null : Math.round(amount * 100) / 100, was: r.was === null || r.was === undefined ? null : Number(r.was) };
    });
    const old = new Map((must(await sb.from("pos_sales_targets").select("branch_id,amount").eq("month", first).in("branch_id", clean.map((r) => r.branch_id)), "อ่านเป้าเดิม") as { branch_id: string; amount: number }[]).map((x) => [x.branch_id, Number(x.amount)]));
    if (clean.some((r) => (old.get(r.branch_id) ?? null) !== r.was)) throw new PosError("มีคนแก้เป้าไปก่อนหน้านี้ กรุณาโหลดใหม่แล้วแก้อีกครั้ง", 409);
    const put = clean.filter((r) => r.amount !== null), del = clean.filter((r) => r.amount === null && old.has(r.branch_id)).map((r) => r.branch_id);
    if (put.length) must(await sb.from("pos_sales_targets").upsert(put.map((r) => ({ branch_id: r.branch_id, month: first, amount: r.amount, updated_by: c.actor, updated_at: new Date().toISOString() })), { onConflict: "branch_id,month" }).select("branch_id"), "บันทึกเป้า");
    if (del.length) must(await sb.from("pos_sales_targets").delete().eq("month", first).in("branch_id", del), "ลบเป้า");
    await sb.from("audit_logs").insert({ action: "store_form", actor_id: c.actor, actor_name: c.name, ref_table: "pos_sales_targets", before_data: Object.fromEntries(old), after_data: { event: "targets_save", month: m, rows: clean.map(({ branch_id, amount }) => ({ branch_id, amount })) } });
    return reply({ ok: true, saved: put.length, removed: del.length });
  } catch (e) { return fail(e); }
}
