// /api/pos/count — รอบตรวจนับสต๊อกฝั่งเซิร์ฟเวอร์ (0072 · UAT F055–F063)
//   GET  ?branch_id=            → รายการรอบนับของสาขา (+ meta หมวด/แบรนด์/พนักงาน เมื่อ &meta=1)
//   GET  ?id=                   → รอบนับ + รายการ (Blind: ซ่อนยอดระบบระหว่างนับ) + run (ตารางนับ 0144: ชื่อตาราง/เวลาครบ/ต้องถ่ายรูป)
//   GET  ?id=&ow=1              → ยอดคลังกลาง OneWarehouse/JST รายสินค้า (อ่านอย่างเดียว · Blind ระหว่างนับ = ไม่ส่ง)
//   POST {action:"open"|"record"|"submit"|"approve"|"cancel", ...}
//        สิทธิ์: inventory.count (เปิด/นับ/ส่ง/ยกเลิก) · inventory.count_approve (อนุมัติ+ปรับสต๊อก)
//   POST แบบเดิม (ไม่มี action) = อนุมัติรอบนับจากเครื่อง (โหมดเดิม) — ยังรองรับเพื่อไม่ให้เครื่องเก่าพัง
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { object, UUID } from "@/lib/server/sale-validation";
import { assertNotOwStockBranch, owWarehouseOf } from "@/lib/server/ow-branch";
import { owSerialLookup, owSerialStatusTh, owSerialsInWarehouse } from "@/lib/server/ow-serials";
import { owCentral } from "@/lib/server/count-central";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

// แปลรหัส error จากฐานข้อมูลเป็นข้อความที่พนักงานเข้าใจ
const MSG: [string, string][] = [
  ["count_overlap", "มีรอบนับที่ยังไม่ปิดซึ่งรวมสินค้าเหล่านี้อยู่แล้ว"],
  ["count_has_active_checkout", "มีตะกร้าที่กำลังชำระเงินของสินค้าในรอบนี้ — รอให้ขายเสร็จก่อนจึงเปิดแบบล็อกสต๊อก (Freeze) หรือเลือกแบบ Cut-off"],
  ["count_empty_scope", "ไม่พบสินค้าในขอบเขตที่เลือก"],
  ["count_scope_too_large", "ขอบเขตใหญ่เกิน 5,000 รายการ — แบ่งเป็นหลายรอบ"],
  ["count_incomplete", "ยังมีรายการที่ไม่ได้นับ (ช่องว่างไม่ใช่ 0) — กรอกยอดหรือกด “ข้าม” พร้อมเหตุผล"],
  ["count_skip_reason_required", "การข้ามรายการต้องระบุเหตุผล"],
  ["count_cancel_reason_required", "การยกเลิกรอบนับต้องระบุเหตุผล"],
  ["recount_must_be_other_counter", "รายการนับซ้ำต้องให้พนักงานคนอื่น (ไม่ใช่ผู้นับรอบแรก) เป็นผู้นับ"],
  ["approver_must_differ_from_counter", "ผู้อนุมัติต้องไม่ใช่ผู้ที่นับรายการในรอบนี้"],
  ["count_not_assignee", "คุณไม่ได้อยู่ในรายชื่อผู้รับผิดชอบรอบนับนี้"],
  ["serial_scan_required", "สินค้ามี SN — ต้องสแกน SN ทีละชิ้น (กรอกจำนวนอย่างเดียวไม่ได้)"],
  ["serial_duplicate_scan", "สแกน SN ซ้ำในรายการเดียวกัน"],
  ["serial_counted_twice", "SN นี้ถูกนับไปแล้วในสินค้าอื่นของรอบนี้"],
  ["count_negative_result", "ปรับแล้วสต๊อกจะติดลบ — ตรวจยอดอีกครั้ง"],
  ["count_line_not_in_recount", "รายการนี้ไม่อยู่ในรายการที่ต้องนับซ้ำ"],
  ["count_cannot_skip_recount", "รายการที่ต้องนับซ้ำข้ามไม่ได้"],
  ["count_invalid_qty", "จำนวนไม่ถูกต้อง"],
  ["count_already_posted", "รอบนี้อนุมัติและปรับสต๊อกแล้ว ยกเลิกไม่ได้"],
  ["count_wrong_status", "สถานะรอบนับเปลี่ยนไปแล้ว — รีเฟรชหน้า"],
  ["count_not_found", "ไม่พบรอบนับ"],
  ["count_sn_unverified", "ยังตรวจ SN กับคลังกลางไม่ครบ — ลองกดส่งตรวจอีกครั้ง"],
  ["employee_access_revoked", "บัญชีพนักงานถูกระงับ"],
  ["count_review_sn_locked", "สินค้า SN แก้ระหว่างรออนุมัติไม่ได้ — ให้หัวหน้าส่งกลับนับซ้ำ"],
];
const friendly = (m: string) => { const hit = MSG.find(([k]) => m.includes(k)); return hit ? hit[1] + (m.includes(": ") && !hit[0].startsWith("count_wrong") ? ` (${m.split(": ").pop()})` : "") : m; };

async function sessionBranch(id: string) {
  if (!UUID.test(id)) throw new PosError("ระบุรอบนับไม่ถูกต้อง");
  const { data, error } = await supabaseAdmin().from("pos_count_sessions").select("branch_id").eq("id", id).maybeSingle();
  if (error) throw new PosError("อ่านรอบนับไม่สำเร็จ — ตรวจ migration 0072", 503);
  if (!data) throw new PosError("ไม่พบรอบนับ", 404);
  return data.branch_id as string;
}

export async function GET(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      const branch = await sessionBranch(id);
      const ctx = await posContext(req, "inventory.count", branch);
      if (req.nextUrl.searchParams.get("ow") === "1") return reply(await owCentral(id, branch));
      // ตัวช่วยนับแบบมีรายการให้ตรวจ (0162) — guide / trace / sn · Blind ระหว่างนับ = ไม่ส่งอะไรเลย
      const sp = req.nextUrl.searchParams;
      if (sp.get("guide") === "1" || sp.get("trace") || sp.get("sn")) return reply(await guideApi(id, branch, sp));
      const [s, lines] = await Promise.all([
        sb.from("pos_count_sessions").select("*").eq("id", id).single(),
        sb.from("pos_count_lines").select("*").eq("session_id", id).order("sku"),
      ]);
      if (s.error || lines.error) throw new PosError("อ่านรอบนับไม่สำเร็จ", 503);
      const sess = s.data;
      const people = new Set<string>([sess.created_by, sess.submitted_by, sess.approved_by, sess.cancelled_by, ...(sess.assignees ?? [])].filter(Boolean));
      for (const l of lines.data ?? []) { if (l.count1_by) people.add(l.count1_by); if (l.count2_by) people.add(l.count2_by); }
      const emps = people.size ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", [...people])).data ?? []) : [];
      const names = Object.fromEntries(emps.map((e) => [e.id, [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname]));
      // Blind count: ระหว่างนับ/นับซ้ำ ไม่ส่งยอดระบบ/SN ที่คาดไว้/ผลรอบแรก ออกไปที่เครื่องเลย (กันเปิด devtools ดู)
      const hide = sess.blind && (sess.status === "counting" || sess.status === "recount");
      const out = (lines.data ?? []).map((l) => hide ? {
        ...l, snapshot_qty: null, sys1: null, sys2: null, expected_sns: [], variance: null, variance_value: null, missing_sns: null, extra_sns: null,
        final_sys: null, sn_check: null, count1: sess.status === "recount" && l.needs_recount && l.count1_by !== ctx.actorId ? null : l.count1,
        count1_sns: sess.status === "recount" && l.needs_recount && l.count1_by !== ctx.actorId ? null : l.count1_sns,
      } : l);
      // รอบตามตาราง (0144): ชื่อตาราง + เวลาที่ต้องเสร็จ + ต้องถ่ายรูปไหม (หัวจอรอบนับ)
      let run: Record<string, unknown> | null = null;
      if (sess.run_id) {
        const r = (await sb.from("pos_count_runs").select("id,plan_id,run_date,starts_at,due_at,claimed_by,claimed_at").eq("id", sess.run_id).maybeSingle()).data;
        const pl = r ? (await sb.from("pos_count_plans").select("name,require_photo,count_kind").eq("id", r.plan_id).maybeSingle()).data : null;
        if (r) run = { ...r, plan_name: pl?.name ?? "", require_photo: !!pl?.require_photo, kind_allowed: pl?.count_kind ?? "choose" };
      }
      // หัวหน้าหน้าเต็ม: ชื่อสาขา + บาร์โค้ดของสินค้าในรอบ (ยิงบาร์โค้ดต่อเนื่อง → รู้ว่าเป็นสินค้าไหน)
      const pidList = (lines.data ?? []).map((l) => l.product_id as string);
      const [br, bc] = await Promise.all([
        sb.from("branches").select("name,name_th,code").eq("id", branch).maybeSingle(),
        pidList.length ? sb.from("product_barcodes").select("product_id,barcode").in("product_id", pidList).limit(20000) : Promise.resolve({ data: [] as { product_id: string; barcode: string }[] }),
      ]);
      const barcodes: Record<string, string> = {};
      for (const x of bc.data ?? []) if (x.barcode) barcodes[String(x.barcode).trim().toUpperCase()] = x.product_id as string;
      return reply({ session: sess, lines: out, names, hidden: hide, me: ctx.actorId, run, branch: br.data ? { name: br.data.name_th || br.data.name, code: br.data.code } : null, barcodes });
    }
    const branch = req.nextUrl.searchParams.get("branch_id") ?? "";
    if (!UUID.test(branch)) throw new PosError("ระบุสาขาไม่ถูกต้อง");
    await posContext(req, "inventory.count", branch);
    const list = await sb.from("pos_count_sessions").select("id,count_no,scope_type,scope,zone,mode,blind,status,ow_linked,posted,created_by,created_at,submitted_at,approved_at,cancelled_at,result").eq("branch_id", branch).order("created_at", { ascending: false }).limit(60);
    if (list.error) throw new PosError("อ่านรอบนับไม่สำเร็จ — ตรวจ migration 0072", 503);
    const ids = (list.data ?? []).map((s) => s.id);
    const prog = ids.length ? ((await sb.from("pos_count_lines").select("session_id,count1,count2,skipped,needs_recount").in("session_id", ids)).data ?? []) : [];
    const progress: Record<string, { total: number; done: number; recount: number }> = {};
    for (const l of prog) {
      const p = (progress[l.session_id] ??= { total: 0, done: 0, recount: 0 });
      p.total++; if (l.skipped || l.count1 !== null) p.done++; if (l.needs_recount) p.recount++;
    }
    const creators = [...new Set((list.data ?? []).map((s) => s.created_by))];
    const emps = creators.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", creators)).data ?? []) : [];
    const names = Object.fromEntries(emps.map((e) => [e.id, [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname]));
    let meta: unknown = undefined;
    if (req.nextUrl.searchParams.get("meta") === "1") {
      const [cats, brands, staff, link, pk] = await Promise.all([
        sb.from("categories").select("id,name_th").eq("is_active", true).order("name_th"),
        sb.from("brands").select("id,name").order("name"),
        sb.from("employees").select("id,first_name,last_name,nickname").eq("status", "active").eq("home_branch_id", branch).order("first_name").limit(200),
        sb.from("pos_warehouse_links").select("warehouse_id").eq("branch_id", branch).limit(1),
        sb.from("pos_order_pickups").select("items").eq("branch_id", branch).in("status", ["pending", "partial"]),
      ]);
      // ของที่ลูกค้าจ่ายแล้วรอมารับ (ตัดสต๊อกแล้วแต่ยังอยู่ในร้าน) — ต้องแยกไว้ ไม่นับ
      const pickupUnits = (pk.data ?? []).reduce((s, p) => s + (p.items as { qty: number; picked_qty: number; returned_qty: number }[]).reduce((a, i) => a + Number(i.qty) - Number(i.picked_qty) - Number(i.returned_qty), 0), 0);
      meta = {
        categories: (cats.data ?? []).map((c) => ({ id: c.id, name: c.name_th })), brands: brands.data ?? [],
        staff: (staff.data ?? []).map((e) => ({ id: e.id, name: [e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname })),
        ow_linked: !!link.data?.length, pickup_units: pickupUnits, pickup_bills: (pk.data ?? []).length,
      };
    }
    return reply({ sessions: list.data ?? [], progress, names, meta });
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ผิดพลาด" }, e instanceof PosError ? e.status : 400);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const b = object(await req.json());
    if (!b.action) return legacyApprove(req, b);
    const sb = supabaseAdmin();
    const call = async (fn: string, args: Record<string, unknown>) => {
      const { data, error } = await sb.rpc(fn, args);
      if (error) throw new PosError(friendly(error.message), 409);
      return data;
    };
    switch (b.action) {
      case "open": {
        if (!UUID.test(b.branch_id)) throw new PosError("ระบุสาขาไม่ถูกต้อง");
        const ctx = await posContext(req, "inventory.count", b.branch_id);
        const scopeType = String(b.scope_type ?? "");
        const scope = object(b.scope ?? {});
        const ids = Array.isArray(scope.product_ids) ? scope.product_ids.filter((x: unknown) => typeof x === "string" && UUID.test(x)).slice(0, 5000) : undefined;
        const assignees = Array.isArray(b.assignees) ? b.assignees.filter((x: unknown) => typeof x === "string" && UUID.test(x)).slice(0, 50) : [];
        const thr = object(b.thr ?? {});
        const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
        return reply(await call("pos_count_open", {
          p_actor: ctx.actorId, p_branch: b.branch_id, p_scope_type: scopeType,
          p_scope: { category_id: typeof scope.category_id === "string" ? scope.category_id : undefined, brand_id: typeof scope.brand_id === "string" ? scope.brand_id : undefined, product_ids: ids, zone: typeof scope.zone === "string" ? scope.zone.slice(0, 80) : undefined },
          p_mode: b.mode === "cutoff" ? "cutoff" : "freeze", p_blind: b.blind !== false,
          p_thr: { qty: num(thr.qty), pct: num(thr.pct), value: num(thr.value), recount_other: thr.recount_other !== false },
          p_note: typeof b.note === "string" ? b.note.slice(0, 500) : null, p_assignees: assignees,
        }));
      }
      case "record": {
        const ctx = await posContext(req, "inventory.count", await sessionBranch(String(b.id ?? "")));
        if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 5000) throw new PosError("ไม่มีรายการที่จะบันทึก");
        const lines = b.lines.map((raw: unknown) => {
          const l = object(raw);
          if (!UUID.test(l.product_id)) throw new PosError("รหัสสินค้าไม่ถูกต้อง");
          const out: Record<string, unknown> = { product_id: l.product_id };
          if (l.skip === true) { out.skip = true; out.skip_reason = String(l.skip_reason ?? "").slice(0, 300); }
          else if (Array.isArray(l.sns)) out.sns = l.sns.filter((x: unknown) => typeof x === "string").map((x: string) => x.slice(0, 80)).slice(0, 2000);
          else out.qty = l.qty === null || l.qty === undefined || l.qty === "" ? null : l.qty;
          return out;
        });
        return reply(await call("pos_count_record", { p_actor: ctx.actorId, p_session: b.id, p_lines: lines }));
      }
      case "submit": {
        const branch = await sessionBranch(String(b.id ?? ""));
        const ctx = await posContext(req, "inventory.count", branch);
        await requirePhotoEvidence(String(b.id));
        // โหมดมีรายการให้ตรวจ: รายการที่ไม่ตรงต้องมีเหตุผล (Blind ไม่บังคับ — ผู้นับยังไม่เห็นยอด)
        const need = await missingReasons(String(b.id), branch);
        if (need.length) return reply({ error: `ต้องระบุเหตุผลของรายการที่ไม่ตรง ${need.length} รายการ (${need.slice(0, 5).map((x) => x.sku).join(", ")}${need.length > 5 ? " …" : ""})`, need_reason: need.map((x) => x.product_id) }, 409);
        await verifyOwSerials(String(b.id), branch);
        const res = await call("pos_count_submit", { p_actor: ctx.actorId, p_session: b.id });
        // สาขาผูกคลังกลาง: เติม "SN หาย" รายเลขจากรายการ SN ของคลังกลาง (รายงาน — ไม่ปรับยอด) · ล้มเหลวไม่ขวางการส่งตรวจ
        await sb.rpc("pos_count_apply_ow_missing", { p_session: b.id }).then(() => null, () => null);
        // ส่งตรวจสำเร็จ → งาน "ตรวจอนุมัติผลนับ" + แจ้งเตือนหัวหน้า/ผู้จัดการสาขา (ล้มเหลวไม่ขวางการส่งตรวจ)
        if ((res as { status?: string })?.status === "review") await sb.rpc("pos_count_review_task", { p_actor: ctx.actorId, p_session: b.id, p_open: true }).then(() => null, () => null);
        return reply(res);
      }
      case "approve": {
        const ctx = await posContext(req, "inventory.count_approve", await sessionBranch(String(b.id ?? "")));
        const res = await call("pos_count_approve", { p_actor: ctx.actorId, p_session: b.id, p_note: typeof b.note === "string" ? b.note.slice(0, 500) : null });
        await sb.rpc("pos_count_review_task", { p_actor: ctx.actorId, p_session: b.id, p_open: false }).then(() => null, () => null);
        return reply(res);
      }
      case "set_mode": {
        // สลับโหมดการนับของรอบ (Blind ⇄ มีรายการให้ตรวจ) — เฉพาะผู้มีสิทธิ์อนุมัติผลนับ · เฉพาะรอบที่ยังนับอยู่ · บันทึกประวัติ
        const branch = await sessionBranch(String(b.id ?? ""));
        const ctx = await posContext(req, "inventory.count_approve", branch);
        if (typeof b.blind !== "boolean") throw new PosError("ระบุโหมดการนับไม่ถูกต้อง");
        const cur = (await sb.from("pos_count_sessions").select("status,blind,count_no").eq("id", b.id).single()).data;
        if (!cur || !["counting", "recount"].includes(cur.status)) throw new PosError("เปลี่ยนโหมดได้เฉพาะรอบที่ยังนับอยู่", 409);
        if (cur.blind === b.blind) return reply({ ok: true, blind: cur.blind });
        const up = await sb.from("pos_count_sessions").update({ blind: b.blind }).eq("id", b.id).in("status", ["counting", "recount"]).select("id");
        if (up.error || !up.data?.length) throw new PosError("เปลี่ยนโหมดไม่สำเร็จ — รีเฟรชหน้า", 409);
        await sb.from("audit_logs").insert({ action: "stock_count", actor_id: ctx.actorId, branch_id: branch, ref_table: "pos_count_sessions", ref_id: b.id, ref_no: cur.count_no,
          before_data: { blind: cur.blind }, after_data: { event: "set_mode", blind: b.blind, mode_label: b.blind ? "blind" : "guided" } });
        return reply({ ok: true, blind: b.blind });
      }
      case "cancel": {
        const ctx = await posContext(req, "inventory.count", await sessionBranch(String(b.id ?? "")));
        const res = await call("pos_count_cancel", { p_actor: ctx.actorId, p_session: b.id, p_reason: String(b.reason ?? "").slice(0, 500) });
        await sb.rpc("pos_count_review_task", { p_actor: ctx.actorId, p_session: b.id, p_open: false }).then(() => null, () => null);
        return reply(res);
      }
      case "annotate": {
        // เหตุผลผลต่าง + บันทึกการสแกนรายชิ้น (ส่งเป็นชุดทุกไม่กี่วินาที) — 0163
        const ctx = await posContext(req, "inventory.count", await sessionBranch(String(b.id ?? "")));
        if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 5000) throw new PosError("ไม่มีรายการที่จะบันทึก");
        const lines = b.lines.map((raw: unknown) => {
          const l = object(raw);
          if (Array.isArray(l.extra) || Array.isArray(l.extra_remove)) return { extra: Array.isArray(l.extra) ? l.extra.slice(0, 500) : [], extra_remove: Array.isArray(l.extra_remove) ? l.extra_remove.filter((x: unknown) => typeof x === "string").slice(0, 500) : [] };
          if (!UUID.test(l.product_id)) throw new PosError("รหัสสินค้าไม่ถูกต้อง");
          const out: Record<string, unknown> = { product_id: l.product_id };
          if ("reason" in l) out.reason = l.reason && typeof l.reason === "object" ? { code: String(l.reason.code ?? "other").slice(0, 30), text: String(l.reason.text ?? "").slice(0, 500) } : null;
          if (Array.isArray(l.log_add)) out.log_add = l.log_add.slice(0, 2000).map((x: Record<string, unknown>) => ({ id: String(x?.id ?? "").slice(0, 40), t: String(x?.t ?? ""), code: String(x?.code ?? "").slice(0, 80), sn: x?.sn ? String(x.sn).slice(0, 80) : undefined, r: String(x?.r ?? "").slice(0, 10) }));
          if (Array.isArray(l.log_remove)) out.log_remove = l.log_remove.filter((x: unknown) => typeof x === "string").slice(0, 2000);
          return out;
        });
        const res = await call("pos_count_annotate", { p_actor: ctx.actorId, p_session: b.id, p_lines: lines });
        // แก้เหตุผลหลังส่งตรวจ → แจ้งผู้อนุมัติว่ามีการแก้ (เปิดงานตรวจซ้ำ)
        const st = (await sb.from("pos_count_sessions").select("status").eq("id", b.id).single()).data?.status;
        if (st === "review") await sb.rpc("pos_count_review_task", { p_actor: ctx.actorId, p_session: b.id, p_open: true }).then(() => null, () => null);
        return reply(res);
      }
      case "review_edit": {
        // แก้ยอดนับระหว่างรออนุมัติ (0165) — สินค้าไม่มี SN · คงสถานะรออนุมัติ · แจ้งผู้อนุมัติ
        const ctx = await posContext(req, "inventory.count", await sessionBranch(String(b.id ?? "")));
        if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 5000) throw new PosError("ไม่มีรายการที่จะบันทึก");
        const lines = b.lines.map((raw: unknown) => { const l = object(raw); if (!UUID.test(l.product_id) || typeof l.qty !== "number" || !Number.isFinite(l.qty)) throw new PosError("ข้อมูลไม่ถูกต้อง"); return { product_id: l.product_id, qty: l.qty }; });
        const res = await call("pos_count_review_edit", { p_actor: ctx.actorId, p_session: b.id, p_lines: lines });
        await sb.rpc("pos_count_review_task", { p_actor: ctx.actorId, p_session: b.id, p_open: true }).then(() => null, () => null);
        return reply(res);
      }
      default: throw new PosError("ไม่รู้จักคำสั่ง");
    }
  } catch (e) {
    return reply({ error: e instanceof Error ? friendly(e.message) : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : 400);
  }
}

// ── สาขาผูกคลังกลาง: ถาม OneWarehouse ทีละ SN ที่สแกน แล้วจัดหมวด (ตรง/ขายแล้ว/อยู่คลังอื่น/สินค้าอื่น/ชำรุด/ไม่รู้จัก) ──
//   OW ไม่มี API รายการ SN ทั้งคลัง → บอกได้ว่าขาดกี่ชิ้น (ยอดระบบ − SN ที่ตรง) แต่ระบุเลขที่หายไม่ได้
async function verifyOwSerials(sessionId: string, branch: string) {
  const sb = supabaseAdmin();
  const sess = (await sb.from("pos_count_sessions").select("ow_linked,status").eq("id", sessionId).single()).data;
  if (!sess?.ow_linked || !["counting", "recount"].includes(sess.status)) return;
  const wh = await owWarehouseOf(branch);
  if (!wh) return;
  const lines = (await sb.from("pos_count_lines").select("product_id,sku,count1_sns,count2_sns,skipped").eq("session_id", sessionId).eq("track_serial", true).eq("skipped", false)).data ?? [];
  const jobs = lines.flatMap((l) => ((l.count2_sns ?? l.count1_sns ?? []) as string[]).map((sn) => ({ l, sn })));
  if (jobs.length > 1500) throw new PosError("SN ในรอบนี้มากเกินกว่าจะตรวจกับคลังกลางในครั้งเดียว — แบ่งรอบนับ");
  const results = new Map<string, Awaited<ReturnType<typeof owSerialLookup>>>();
  for (let i = 0; i < jobs.length; i += 8) {
    await Promise.all(jobs.slice(i, i + 8).map(async (j) => results.set(j.sn, await owSerialLookup(j.sn))));
  }
  const failed = jobs.filter((j) => results.get(j.sn)?.error);
  if (failed.length) throw new PosError(`ตรวจ SN กับคลังกลางไม่สำเร็จ ${failed.length} รายการ (${failed.slice(0, 3).map((f) => f.sn).join(", ")}) — คลังกลางไม่ตอบ ลองส่งตรวจใหม่อีกครั้ง`, 503);
  for (const l of lines) {
    const check = ((l.count2_sns ?? l.count1_sns ?? []) as string[]).map((sn) => {
      const r = results.get(sn)!;
      const d = r.data;
      if (!r.found || !d) return { sn, verdict: "unknown" };
      const st = (d.status ?? "").toLowerCase();
      const base = { sn, status: owSerialStatusTh(d.status) };
      if (d.sku && d.sku.trim().toUpperCase() !== String(l.sku).trim().toUpperCase()) return { ...base, verdict: "wrong_product", other_sku: d.sku };
      if (st === "sold" || st === "shipped") return { ...base, verdict: "sold", ref: "JST" };
      // อยู่ผิดที่มาก่อนสภาพ — สิ่งที่ต้องทำคือส่งคืนคลังเจ้าของ (บอกสภาพไว้ใน status)
      const damaged = (d.stockType ?? "").toLowerCase() === "damaged";
      if (d.warehouseId !== wh || st === "in_transit") return { ...base, status: damaged ? `${base.status} · ชำรุด` : base.status, verdict: "other_branch", ref: d.warehouseId ? `คลัง ${d.warehouseId}` : undefined };
      if (st === "written_off" || damaged) return { ...base, verdict: "not_sellable" };
      return { ...base, verdict: "match" };
    });
    const { error } = await sb.rpc("pos_count_set_sn_check", { p_session: sessionId, p_product: l.product_id, p_check: check });
    if (error) throw new PosError(friendly(error.message), 409);
  }
  // 0170: SN ที่คลังกลางบอกว่าควรอยู่สาขานี้ (ต่อ SKU) → หลังส่งตรวจคำนวณ "SN หาย" รายเลข · อ่านไม่ได้ = ข้าม (ไม่เดาว่าหาย)
  for (const l of lines) {
    try {
      const sns = await owSerialsInWarehouse(wh, String(l.sku));
      const { error } = await sb.rpc("pos_count_set_ow_expected", { p_session: sessionId, p_product: l.product_id, p_sns: sns });
      if (error) console.error("[count] ow expected", error.message);
    } catch (e) { console.error("[count] ow serial list", l.sku, e instanceof Error ? e.message : e); }
  }
}

// ── โหมดมีรายการให้ตรวจ: รายการที่ไม่ตรงกับ "ควรมี" ต้องมีเหตุผลก่อนส่งตรวจ (0163) ──
//   สินค้า SN ในรอบนับแบบ SN เทียบชุด SN ที่สแกนกับ SN ที่ควรอยู่ในสาขาตอนนี้ · สินค้าอื่นเทียบจำนวนกับยอดระบบ ณ ตอนนับ (sys1/sys2)
async function missingReasons(sessionId: string, branch: string): Promise<{ product_id: string; sku: string }[]> {
  const sb = supabaseAdmin();
  const sess = (await sb.from("pos_count_sessions").select("blind,status").eq("id", sessionId).single()).data;
  if (!sess || sess.blind || !["counting", "recount"].includes(sess.status)) return [];
  const round2 = sess.status === "recount";
  const lines = (await sb.from("pos_count_lines").select("product_id,sku,track_serial,skipped,needs_recount,count1,count2,sys1,sys2,count1_sns,count2_sns,reason").eq("session_id", sessionId)).data ?? [];
  const snPids = lines.filter((l) => l.track_serial && !l.skipped).map((l) => l.product_id as string);
  const exp = new Map<string, Set<string>>();
  for (let i = 0; i < snPids.length; i += 500) {
    const r = await sb.from("serials").select("product_id,serial_no").eq("branch_id", branch).in("status", ["in_stock", "reserved"]).in("product_id", snPids.slice(i, i + 500)).limit(50000);
    for (const x of r.data ?? []) { const k = x.product_id as string; if (!exp.has(k)) exp.set(k, new Set()); exp.get(k)!.add(String(x.serial_no).trim().toUpperCase()); }
  }
  const out: { product_id: string; sku: string }[] = [];
  for (const l of lines) {
    if (l.skipped || (round2 && !l.needs_recount) || l.reason) continue;
    let off = false;
    if (l.track_serial) {
      const got = new Set(((round2 ? l.count2_sns : l.count1_sns) ?? []) as string[]), want = exp.get(l.product_id as string) ?? new Set<string>();
      off = got.size !== want.size || [...got].some((x) => !want.has(x));
    } else {
      const c = round2 ? l.count2 : l.count1, sy = round2 ? l.sys2 : l.sys1;
      off = c !== null && sy !== null && Number(c) !== Number(sy);
    }
    if (off) out.push({ product_id: l.product_id as string, sku: l.sku as string });
  }
  return out;
}

// ── ตารางนับที่กำหนดให้ถ่ายรูป (0144 require_photo): ต้องมีรูปหลักฐานอย่างน้อย 1 รูปก่อนส่งตรวจ ──
async function requirePhotoEvidence(sessionId: string) {
  const sb = supabaseAdmin();
  const sess = (await sb.from("pos_count_sessions").select("run_id").eq("id", sessionId).maybeSingle()).data;
  if (!sess?.run_id) return;
  const run = (await sb.from("pos_count_runs").select("plan_id").eq("id", sess.run_id).maybeSingle()).data;
  const plan = run ? (await sb.from("pos_count_plans").select("require_photo").eq("id", run.plan_id).maybeSingle()).data : null;
  if (!plan?.require_photo) return;
  const { count, error } = await sb.from("pos_count_photos").select("id", { count: "exact", head: true }).eq("session_id", sessionId).is("deleted_at", null);
  if (error) throw new PosError("ตรวจรูปหลักฐานไม่สำเร็จ ลองใหม่อีกครั้ง", 503);
  if (!count) throw new PosError("ตารางนับนี้กำหนดให้แนบรูปหลักฐาน — ต้องแนบรูปอย่างน้อย 1 รูปก่อนส่งตรวจ (ปุ่ม “รูปหลักฐาน”)", 409);
}

// ── ยอดคลังกลาง (OneWarehouse/JST) รายสินค้าของรอบนับ — อ่านอย่างเดียว ไม่เขียนกลับ OW ──
//   central = ยอดคงคลังใน OW − บิลที่ POS ตัดแล้วแต่ JST ยังไม่ตัด (ยอดที่ควรอยู่บนชั้นจริงตามคลังกลาง)
// ── โหมดเดิม: อนุมัติรอบนับที่นับบนเครื่อง (ยังเก็บไว้ให้เครื่องที่ยังไม่อัปเดต) ──
async function legacyApprove(req: NextRequest, b: Record<string, any>) {  // eslint-disable-line @typescript-eslint/no-explicit-any
  const ctx = await posContext(req, "inventory.count_approve", b.branch_id);
  await assertNotOwStockBranch(b.branch_id);
  if (typeof b.id !== "string" || !b.id || b.id.length > 100 || !Array.isArray(b.lines) || !b.lines.length || b.lines.length > 5000) throw new PosError("รอบนับไม่ถูกต้อง");
  const ids = new Set<string>();
  const lines = b.lines
    .filter((l: any) => l.counted !== null)  // eslint-disable-line @typescript-eslint/no-explicit-any
    .map((raw: unknown) => {
      const l = object(raw);
      if (!UUID.test(l.product_id) || ids.has(l.product_id) || typeof l.counted !== "number" || !Number.isFinite(l.counted) || l.counted < 0 || typeof l.expected !== "number" || !Number.isFinite(l.expected))
        throw new PosError("จำนวนหรือรหัสสินค้าในรอบนับไม่ถูกต้อง");
      ids.add(l.product_id);
      return { product_id: l.product_id, expected: l.expected, counted: l.counted, reason: String(b.note ?? "นับสต๊อก").slice(0, 1000) };
    });
  if (!lines.length) throw new PosError("ยังไม่มีรายการที่นับแล้ว");
  const { data, error } = await supabaseAdmin().rpc("pos_approve_count", { p_id: b.id, p_branch: b.branch_id, p_actor: ctx.actorId, p_lines: lines });
  if (error) throw new PosError(`อนุมัติรอบนับไม่สำเร็จ: ${error.message}`, 409);
  return reply(data);
}

// ── ตัวช่วยนับแบบมีรายการให้ตรวจ (guided · 0162) ──
//   ?guide=1[&pids=a,b]  ยอดที่ควรมีตอนนี้ + ที่มาของตัวเลข + ความเคลื่อนไหวระหว่างนับ + รายการ SN ที่ควรเจอ (pos_count_guide)
//   ?trace=<product_id>  รายการเคลื่อนไหวในสมุดสต๊อกตั้งแต่รอบนับที่อนุมัติล่าสุด (บิล/ใบโอน/ใบคืน) — สำหรับ "ที่มาของตัวเลข"
//   ?sn=SN1,SN2          SN ที่สแกนแล้วไม่อยู่ในรายการ → ระบบคิดว่าอยู่ที่ไหน (สาขา/สถานะ/สินค้า/บิล) ตามข้อมูล POS
//   Blind ระหว่างนับ/นับซ้ำ → { hidden: true } (ไม่ส่งยอดออกไปที่เครื่องเลย) · หลังส่งตรวจดูได้เพื่อตรวจทาน
async function guideApi(id: string, branch: string, sp: URLSearchParams) {
  const sb = supabaseAdmin();
  const sess = (await sb.from("pos_count_sessions").select("blind,status,created_at").eq("id", id).single()).data;
  if (!sess) throw new PosError("ไม่พบรอบนับ", 404);
  if (sess.blind && (sess.status === "counting" || sess.status === "recount")) return { hidden: true };
  const trace = sp.get("trace"), snq = sp.get("sn");
  if (trace) {
    if (!UUID.test(trace)) throw new PosError("รหัสสินค้าไม่ถูกต้อง");
    const g = await sb.rpc("pos_count_guide", { p_session: id, p_products: [trace] });
    if (g.error) throw new PosError("อ่านที่มาของตัวเลขไม่สำเร็จ — ตรวจ migration 0162", 503);
    const line = ((g.data as { lines?: { anchor?: { at?: string } | null }[] })?.lines ?? [])[0];
    let q = sb.from("stock_movements").select("id,type,qty_delta,qty_after,ref_table,ref_id,ref_no,employee_id,note,occurred_at")
      .eq("branch_id", branch).eq("product_id", trace).order("occurred_at", { ascending: false }).limit(200);
    if (line?.anchor?.at) q = q.gt("occurred_at", line.anchor.at);
    const mv = await q;
    if (mv.error) throw new PosError("อ่านสมุดสต๊อกไม่สำเร็จ", 503);
    const emp = [...new Set((mv.data ?? []).map((m) => m.employee_id).filter(Boolean))] as string[];
    const people = emp.length ? ((await sb.from("employees").select("id,first_name,last_name,nickname").in("id", emp)).data ?? []) : [];
    const names = Object.fromEntries(people.map((e) => [e.id, e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ")]));
    return { line, moves: mv.data ?? [], names, truncated: (mv.data ?? []).length >= 200 };
  }
  if (snq) {
    const raw = [...new Set(snq.split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 50).map((x) => x.slice(0, 80));
    if (!raw.length) return { serials: [] };
    const vals = [...new Set(raw.flatMap((x) => [x, x.toUpperCase()]))];
    const list = `(${vals.map((v) => `"${v.replace(/["\\]/g, "")}"`).join(",")})`;
    const r = await sb.from("serials").select("serial_no,imei,status,branch_id,product_id,sold_order_id,sold_at,updated_at").or(`serial_no.in.${list},imei.in.${list}`).limit(200);
    if (r.error) throw new PosError("ค้นหา SN ไม่สำเร็จ", 503);
    const rows = r.data ?? [];
    const [pr, br, od] = await Promise.all([
      rows.length ? sb.from("products").select("id,sku,name_th").in("id", [...new Set(rows.map((x) => x.product_id))]) : Promise.resolve({ data: [] as { id: string; sku: string; name_th: string }[] }),
      rows.some((x) => x.branch_id) ? sb.from("branches").select("id,name,code").in("id", [...new Set(rows.map((x) => x.branch_id).filter(Boolean))] as string[]) : Promise.resolve({ data: [] as { id: string; name: string; code: string }[] }),
      rows.some((x) => x.sold_order_id) ? sb.from("orders").select("id,order_no").in("id", [...new Set(rows.map((x) => x.sold_order_id).filter(Boolean))] as string[]) : Promise.resolve({ data: [] as { id: string; order_no: string }[] }),
    ]);
    const P = new Map((pr.data ?? []).map((p) => [p.id, p])), B = new Map((br.data ?? []).map((x) => [x.id, x])), O = new Map((od.data ?? []).map((x) => [x.id, x.order_no]));
    const key = (s: string | null | undefined) => (s ?? "").trim().toUpperCase();
    return {
      serials: raw.map((q) => {
        const hits = rows.filter((x) => key(x.serial_no) === key(q) || key(x.imei) === key(q));
        return { sn: key(q), found: hits.length > 0, hits: hits.map((x) => ({
          status: x.status, branch_id: x.branch_id, branch: x.branch_id ? B.get(x.branch_id)?.name ?? null : null, here: x.branch_id === branch,
          product_id: x.product_id, sku: P.get(x.product_id)?.sku ?? null, product: P.get(x.product_id)?.name_th ?? null,
          order_no: x.sold_order_id ? O.get(x.sold_order_id) ?? null : null, at: x.sold_at ?? x.updated_at,
        })) };
      }),
    };
  }
  const pids = (sp.get("pids") ?? "").split(",").filter((x) => UUID.test(x)).slice(0, 5000);
  const g = await sb.rpc("pos_count_guide", { p_session: id, p_products: pids.length ? pids : null });
  if (g.error) throw new PosError("อ่านยอดที่ควรมีไม่สำเร็จ — ตรวจ migration 0162", 503);
  return g.data;
}
