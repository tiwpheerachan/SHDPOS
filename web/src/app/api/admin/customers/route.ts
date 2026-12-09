import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, hasPerm } from "@/lib/sso/guard";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { aclFor, aclOk, aclAny, aclAnd, aclBranches } from "@/lib/sso/access";
import { stripCustomerFields } from "@/lib/server/customer-anon";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { visibleBranchIds } from "@/lib/sso/scope";
import { withCompression } from "@/lib/server/with-compression";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// เกณฑ์แบ่งกลุ่มลูกค้า (ปรับได้ภายหลัง)
const VIP_SPEND = 50_000; // บาท
const LOST_DAYS = 180; // ไม่ซื้อเกินกี่วัน = หายไป

type Segment = "new" | "returning" | "vip" | "lost";

function segmentOf(orders: number, spend: number, recencyDays: number | null): Segment {
  if (recencyDays !== null && recencyDays > LOST_DAYS && orders > 0) return "lost";
  if (spend >= VIP_SPEND || orders >= 5) return "vip";
  if (orders >= 2) return "returning";
  return "new";
}

function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

interface OrderStat {
  count: number;
  spend: number;
  last: string | null;
  first: string | null;
}

// ---------------------------------------------------------------------
// GET — รายชื่อ (ค้นหา/ล่าสุด) พร้อมสถิติ หรือ ?id= → โปรไฟล์ + ประวัติ
// ---------------------------------------------------------------------
async function getHandler(req: NextRequest) {
  // อ่านข้อมูลลูกค้า: ต้องมี customer.view อย่างน้อยหนึ่งแบรนด์ — เห็นเฉพาะลูกค้า/บิลของแบรนด์×สาขาที่อนุญาต (lib/sso/access)
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const authz = await resolveAuthz(profile);
  const ctx = { profile, authz };
  const acl = await aclFor(profile.email, authz, "customer.view");
  if (!authz.allowed || !aclAny(acl)) return NextResponse.json({ error: "ไม่มีสิทธิ์ดูข้อมูลลูกค้า" }, { status: 403 });
  const sb = supabaseAdmin();
  const id = req.nextUrl.searchParams.get("id");
  const vBranch = acl === null ? await visibleBranchIds(authz) : aclBranches(acl); // null = เห็นทุกสาขา
  // สิทธิ์รายคอลัมน์ (lib/field-access) — ตัดช่องที่ห้ามเห็นออกจากทุกคำตอบด้านล่าง
  const hiddenF = authz.isSuperadmin ? [] : authz.field_access?.customers ?? [];
  const send = (d: unknown) => NextResponse.json(stripCustomerFields(d, hiddenF));

  // ---------- โปรไฟล์ลูกค้าคนเดียว + ประวัติทุกสาขา/แบรนด์ ----------
  if (id) {
    const [{ data: customer, error: cErr }, { data: orders, error: oErr }, { data: ledger }, { data: tasks }, { data: branches }, { data: brands }, { data: wallets }, legacyResP] = await Promise.all([
      sb.from("customers").select("*").eq("id", id).maybeSingle(),
      sb
        .from("orders")
        .select("id,order_no,created_at,branch_id,grand_total,status,channel,order_items(sku,name,qty,unit_price,line_total,product_id,products(brand_id))")
        .eq("customer_id", id)
        .order("created_at", { ascending: false })
        .limit(300),
      sb
        .from("loyalty_ledger")
        .select("id,kind,points_delta,credit_delta,balance_points,balance_credit,note,created_at,branch_id")
        .eq("customer_id", id)
        .order("created_at", { ascending: false })
        .limit(100),
      sb
        .from("customer_tasks")
        .select("id,kind,title,note,due_date,status,assigned_to,result,created_at,completed_at")
        .eq("customer_id", id)
        .order("status", { ascending: true })
        .order("due_date", { ascending: true, nullsFirst: false })
        .limit(50),
      sb.from("branches").select("id,name,name_th,brand_id,branch_type"),
      sb.from("brands").select("id,name,name_th"),
      sb.from("brand_wallets").select("brand_id,points,store_credit,tier").eq("customer_id", id),
      // บิลจากระบบเดิม (Lark) ของลูกค้าคนนี้ — รวมในประวัติ/สถิติ/แยกแบรนด์-สาขา (ยิงพร้อมกับคำถามอื่น เดิมรอต่อท้าย)
      sb.rpc("legacy_customer_bills", { p_customer: id }),
    ]);
    const legacyRes = legacyResP;
    type LBill = { place_key: string | null; sale_date: string; bill_no: string; branch_id: string | null; place_name: string | null; ev: boolean; ret: boolean; total: number;
      items: { sku: string | null; name: string | null; qty: number; line_total: number; brand_id: string | null; product_id: string | null }[] };
    const legacyBills = ((legacyRes.data ?? []) as LBill[])
      .map((b) => (acl === null ? b : { ...b, items: b.items.filter((i) => aclOk(acl, i.brand_id, b.branch_id)) }))
      .map((b) => (acl === null || !b.items.length ? b : { ...b, total: b.items.reduce((s, i) => s + Number(i.line_total ?? 0), 0) }))
      .filter((b) => (acl !== null ? b.items.length > 0 : vBranch ? !!b.branch_id && vBranch.includes(b.branch_id) : true));
    if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 });
    if (oErr) return NextResponse.json({ error: oErr.message }, { status: 500 });
    if (!customer) return NextResponse.json({ error: "not found" }, { status: 404 });

    const brMap: Record<string, { name: string }> = {};
    for (const b of branches ?? []) brMap[b.id] = { name: (b.name_th as string) || (b.name as string) };
    const bdMap: Record<string, { name: string }> = {};
    for (const b of brands ?? []) bdMap[b.id] = { name: (b.name_th as string) || (b.name as string) };

    // ขอบเขตพนักงาน: จำกัดประวัติ/ยอดเฉพาะสาขาที่ดูแล
    type OI = { line_total?: number; products?: { brand_id?: string } | null };
    const scopedOrders = acl !== null
      ? (orders ?? []).flatMap((o) => {
          const its = ((o.order_items ?? []) as OI[]), vis = its.filter((i) => aclOk(acl, i.products?.brand_id ?? null, o.branch_id as string));
          if (!vis.length) return [];
          return [{ ...o, order_items: vis, grand_total: vis.length === its.length ? o.grand_total : vis.reduce((s, i) => s + Number(i.line_total ?? 0), 0) }];
        })
      : vBranch ? (orders ?? []).filter((o) => vBranch.includes(o.branch_id as string)) : (orders ?? []);
    // ถูกจำกัดแบรนด์/สาขา: ต้องมีบิลที่เห็นได้อย่างน้อยหนึ่งบิล ไม่งั้นไม่เปิดโปรไฟล์ (กันเดา id ดูลูกค้าแบรนด์อื่น)
    if (acl !== null && customer && !scopedOrders.length && !legacyBills.length) return NextResponse.json({ error: "ไม่มีสิทธิ์ดูลูกค้ารายนี้" }, { status: 403 });
    const scopedLedger = vBranch
      ? (ledger ?? []).filter((l) => !(l as { branch_id?: string }).branch_id || vBranch.includes((l as { branch_id?: string }).branch_id as string))
      : (ledger ?? []);

    // ผูกแบรนด์/สาขาเข้าแต่ละบิล + สรุปแยกแบรนด์/สาขา
    const byBrand: Record<string, { name: string; spend: number; orders: number }> = {};
    const byBranch: Record<string, { name: string; spend: number; orders: number }> = {};
    const enrichedOrders = scopedOrders.map((o) => {
      const items = (o.order_items ?? []) as Array<{ line_total?: number; product_id?: string; products?: { brand_id?: string } | null }>;
      const brandIds = new Set<string>();
      for (const it of items) {
        const bid = it.products?.brand_id;
        if (bid) brandIds.add(bid);
      }
      const brandNames = [...brandIds].map((bid) => bdMap[bid]?.name ?? "—");
      if (o.status !== "voided") {
        const bn = brMap[o.branch_id]?.name ?? "—";
        const bb = (byBranch[o.branch_id] ??= { name: bn, spend: 0, orders: 0 });
        bb.spend += Number(o.grand_total ?? 0); bb.orders += 1;
        for (const it of items) {
          const bid = it.products?.brand_id; if (!bid) continue;
          const g = (byBrand[bid] ??= { name: bdMap[bid]?.name ?? "—", spend: 0, orders: 0 });
          g.spend += Number(it.line_total ?? 0);
        }
      }
      return { ...o, branch_name: brMap[o.branch_id]?.name ?? "—", brand_names: brandNames, source: "pos" as const };
    });
    for (const b of legacyBills) {
      const brandIds = [...new Set(b.items.map((i) => i.brand_id).filter(Boolean) as string[])];
      const branchName = b.branch_id ? brMap[b.branch_id]?.name ?? b.place_name ?? "—" : b.place_name ?? "—";
      if (!b.ret) {
        const key = b.branch_id ?? `lark:${b.place_key ?? ""}`;
        const bb = (byBranch[key] ??= { name: branchName, spend: 0, orders: 0 });
        bb.spend += Number(b.total ?? 0); bb.orders += 1;
        for (const it of b.items) { if (!it.brand_id) continue; const g = (byBrand[it.brand_id] ??= { name: bdMap[it.brand_id]?.name ?? "—", spend: 0, orders: 0 }); g.spend += Number(it.line_total ?? 0); }
      }
      enrichedOrders.push({
        id: `lark:${b.place_key ?? ""}|${b.sale_date}|${b.bill_no}`, order_no: b.bill_no, created_at: `${b.sale_date}T05:00:00.000Z`, branch_id: b.branch_id ?? "", grand_total: Number(b.total ?? 0),
        status: b.ret ? "voided" : "completed", channel: b.ev ? "event" : "offline",
        order_items: b.items.map((i) => ({ sku: i.sku ?? "", name: i.name ?? "ไม่ระบุสินค้า (ระบบเดิมไม่ส่งรหัส)", qty: Number(i.qty ?? 0), unit_price: Number(i.qty) ? Number(i.line_total) / Number(i.qty) : 0, line_total: Number(i.line_total ?? 0), product_id: i.product_id ?? "", products: { brand_id: i.brand_id ?? undefined } })),
        branch_name: branchName, brand_names: brandIds.map((bid) => bdMap[bid]?.name ?? "—"), source: "lark" as const,
      } as never);
    }
    enrichedOrders.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    // นับแบรนด์ต่อบิล (บิลละครั้งต่อแบรนด์)
    for (const o of enrichedOrders) if (o.status !== "voided") for (const bid of new Set(((o.order_items ?? []) as Array<{ products?: { brand_id?: string } | null }>).map((i) => i.products?.brand_id).filter(Boolean) as string[])) if (byBrand[bid]) byBrand[bid].orders += 1;

    const valid = enrichedOrders.filter((o) => o.status !== "voided");
    const spend = valid.reduce((s, o) => s + Number(o.grand_total ?? 0), 0);
    const last = valid[0]?.created_at ?? null;
    const first = valid.length ? valid[valid.length - 1].created_at : null;
    const stat = { count: valid.length, spend, last, first };
    const recencyDays = daysSince(last);

    const originBranchId = customer.first_branch_id as string | null;
    const origin = originBranchId
      ? { branch: brMap[originBranchId]?.name ?? null, brand: null as string | null }
      : null;

    return send({
      customer,
      stat: {
        ...stat,
        avg: stat.count ? Math.round(spend / stat.count) : 0,
        recencyDays,
        segment: segmentOf(stat.count, spend, recencyDays),
      },
      origin,
      brand_wallets: (wallets ?? []).filter((w) => acl === null || acl.pairs.some((p) => p.b === w.brand_id)).map((w) => ({
        brand_id: w.brand_id,
        brand_name: bdMap[w.brand_id as string]?.name ?? "—",
        points: Number(w.points ?? 0),
        store_credit: Number(w.store_credit ?? 0),
        tier: w.tier,
      })).sort((a, b) => b.points - a.points),
      all_brands: (brands ?? []).filter((b) => acl === null || acl.pairs.some((p) => p.b === b.id)).map((b) => ({ id: b.id, name: (b.name_th as string) || (b.name as string) })),
      byBrand: Object.values(byBrand).sort((a, b) => b.spend - a.spend),
      byBranch: Object.values(byBranch).sort((a, b) => b.spend - a.spend),
      orders: enrichedOrders,
      ledger: scopedLedger,
      tasks: tasks ?? [],
    });
  }

  // ---------- ตรวจลูกค้าซ้ำ (เบอร์โทรเดียวกัน) ----------
  if (req.nextUrl.searchParams.get("duplicates")) {
    if (acl !== null || !hasPerm(profile.email, authz, "customer.manage")) return NextResponse.json({ error: "ไม่มีสิทธิ์" }, { status: 403 });
    const { data: all, error: dErr } = await sb
      .from("customers")
      .select("id,name,phone,email,member_code,points,store_credit,created_at")
      .not("phone", "is", null)
      .limit(5000);
    if (dErr) return NextResponse.json({ error: dErr.message }, { status: 500 });

    const norm = (p: string | null) => (p ?? "").replace(/\D/g, "");
    const byPhone: Record<string, typeof all> = {};
    for (const c of all ?? []) {
      const k = norm(c.phone);
      if (k.length < 6) continue; // เบอร์สั้นเกินไป ข้าม
      (byPhone[k] ??= []).push(c);
    }
    const dupIds: string[] = [];
    const rawGroups = Object.entries(byPhone).filter(([, m]) => (m?.length ?? 0) > 1);
    for (const [, m] of rawGroups) for (const c of m ?? []) dupIds.push(c.id);

    // นับจำนวนบิลของแต่ละคนในกลุ่มซ้ำ (ไว้เลือก primary)
    const cnt: Record<string, number> = {};
    if (dupIds.length) {
      const { data: orows } = await sb.from("orders").select("customer_id").in("customer_id", dupIds).neq("status", "voided");
      for (const o of orows ?? []) cnt[o.customer_id as string] = (cnt[o.customer_id as string] ?? 0) + 1;
    }

    const groups = rawGroups
      .map(([phone, m]) => ({
        phone,
        members: (m ?? [])
          .map((c) => ({ ...c, orders: cnt[c.id] ?? 0, points: Number(c.points ?? 0), store_credit: Number(c.store_credit ?? 0) }))
          .sort((a, b) => b.orders - a.orders || (a.created_at < b.created_at ? -1 : 1)),
      }))
      .sort((a, b) => b.members.length - a.members.length)
      .slice(0, 100);

    return NextResponse.json({ groups });
  }

  // ---------- รายชื่อ (ค้น หรือ ล่าสุด) ----------
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();

  // ลูกค้าทุกคน คำนวณในฐานข้อมูล (0106/0107): ขอบเขตสาขาที่ดูแล + ตัวกรองสาขา/แบรนด์ + คำค้น + กลุ่ม/ความถี่ + เรียง + แบ่งหน้า
  //   ?summary=1 → ภาพรวมทั้งหมด (KPI/กลุ่ม/ช่วงซื้อล่าสุด/ช่วงยอด/ยอดสูง/เสี่ยงหาย) · ?all=1 → ทุกคน (AI Studio)
  if (vBranch !== null && vBranch.length === 0) return NextResponse.json({ customers: [], total: 0 });
  const sp = req.nextUrl.searchParams;
  // ── ภาพรวม + เจาะข้อมูลลูกค้า (0111) — ฐานคำนวณเดียวกับวิเคราะห์ CRM ──
  if (sp.get("overview") || sp.get("drill")) {
    const u = (v: string | null) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
    const base = { p_branches: vBranch, p_branch: u(sp.get("branch_id")), p_brand: u(sp.get("brand_id")), p_acl: acl };
    if (sp.get("overview")) {
      const r = await sb.rpc("pos_crm_overview", { ...base, p_days: Number(sp.get("days")) || 30 });
      if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
      return send({ overview: r.data });
    }
    const DIMS = ["seg4", "rfm", "rec_band", "spend_band", "bills_band", "cohort", "corp", "source", "brand", "branch", "month", "staff"];
    const by = String(sp.get("by") || "seg4");
    if (!DIMS.includes(by)) return NextResponse.json({ error: "bad dimension" }, { status: 400 });
    let f: Record<string, unknown> = {};
    try { f = JSON.parse(sp.get("f") || "{}"); } catch { return NextResponse.json({ error: "bad filter" }, { status: 400 }); }
    const clean: Record<string, unknown> = {};
    for (const k of [...DIMS, "new_days", "active_days", "returning_days", "at_risk", "repeat", "gap_band"]) {
      const v = f[k]; if (v === undefined || v === null || v === "") continue;
      if (k === "brand" || k === "branch") { const arr = (Array.isArray(v) ? v : [v]).map(String).filter((x) => u(x)); if (arr.length) clean[k] = arr; }
      else clean[k] = String(v).slice(0, 120);
    }
    const r = await sb.rpc("pos_crm_drill", { ...base, p_f: clean, p_by: by, p_limit: Math.min(5000, Number(sp.get("limit")) || 200) });
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    return send(r.data);
  }

  // ── วิเคราะห์ CRM (0110) — สิทธิ์ customer.insights ──
  if (sp.get("crm")) {
    const iacl = aclAnd(acl, await aclFor(profile.email, authz, "customer.insights"));
    if (!aclAny(iacl)) return NextResponse.json({ error: "ไม่มีสิทธิ์วิเคราะห์ CRM" }, { status: 403 });
    const u = (v: string | null) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
    const r = await sb.rpc("pos_crm_insights", { p_branches: iacl === null ? vBranch : aclBranches(iacl), p_branch: u(sp.get("branch_id")), p_brand: u(sp.get("brand_id")), p_acl: iacl });
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    return send({ crm: r.data });
  }
  const uuidOr = (v: string | null) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
  const fBranch = uuidOr(sp.get("branch_id")), fBrand = uuidOr(sp.get("brand_id"));
  if (sp.get("summary")) {
    if (acl !== null) { const r2 = await sb.rpc("pos_crm_overview", { p_branches: vBranch, p_branch: fBranch, p_brand: fBrand, p_days: 30, p_acl: acl }); return r2.error ? NextResponse.json({ error: r2.error.message }, { status: 500 }) : send({ summary: r2.data }); }
    const r = await sb.rpc("pos_customer_summary", { p_branches: vBranch, p_branch: fBranch, p_brand: fBrand });
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    return send({ summary: r.data });
  }
  const per = sp.get("all") ? 100000 : Math.min(500, Math.max(10, Number(sp.get("per")) || 100));
  const page = Math.max(0, Number(sp.get("page")) || 0);
  const qq = q ? q.replace(/[%_,\\]/g, " ") : null;
  const lr = acl !== null
    ? await sb.rpc("pos_customer_page_acl", { p_q: qq, p_acl: fBrand || fBranch ? aclAnd(acl, { pairs: acl.pairs.filter((p) => !fBrand || p.b === fBrand).map((p) => ({ b: p.b, r: fBranch ? [fBranch] : p.r })), nb: "none" }) : acl,
        p_seg: sp.get("seg") || null, p_recency: sp.get("recency") || null, p_sort: sp.get("sort") || "spend", p_offset: page * per, p_limit: per })
    : await sb.rpc("pos_customer_page", {
    p_q: qq, p_branches: vBranch, p_branch: fBranch, p_brand: fBrand,
    p_seg: sp.get("seg") || null, p_recency: sp.get("recency") || null, p_sort: sp.get("sort") || "spend", p_offset: page * per, p_limit: per,
  });
  if (lr.error) return NextResponse.json({ error: lr.error.message }, { status: 500 });
  const d = lr.data as { total: number; all: number; segments: Record<string, number> | null; rows: Array<Record<string, unknown>> };
  const rows = (d.rows ?? []).map((c) => ({
    id: c.id, name: c.name, phone: c.phone, email: c.email, member_code: c.member_code,
    points: Number(c.points ?? 0), store_credit: Number(c.store_credit ?? 0), tier: c.tier,
    orders: Number(c.orders ?? 0), spend: Number(c.spend ?? 0), last: c.last_at ?? null, recencyDays: c.recency ?? null,
    segment: c.segment, source: c.source, brands: (c.brand_names as string[] | null) ?? [],
  }));
  return send({ customers: rows, total: d.total, all: d.all, segments: d.segments ?? {}, page, per });
}

// ---------------------------------------------------------------------
// POST — เติมเครดิต / ปรับแต้ม (บันทึกลง ledger แบบ atomic)
//   body: { customer_id, points?, credit?, kind?, note? }
// ---------------------------------------------------------------------
export async function POST(req: NextRequest) {
  const ctx = await requireAdmin(req);
  if (!ctx) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = (await req.json().catch(() => null)) as
    | {
        action?: string; customer_id?: string; points?: number; credit?: number; kind?: string; note?: string; brand_id?: string;
        name?: string; phone?: string; email?: string; tax_id?: string;
        consent?: { contact_consent?: boolean; consent_channels?: string[]; consent_note?: string };
        birth_date?: string | null;
      }
    | null;
  if (!b) return NextResponse.json({ error: "bad body" }, { status: 400 });

  // รันแต้มหมดอายุทั้งระบบ
  if (b.action === "expire_points") {
    const { data, error } = await supabaseAdmin().rpc("expire_points", { p_customer_id: null });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, expired: data ?? 0 });
  }

  // สร้างลูกค้าใหม่ (จากหลังบ้าน — ไม่ต้องมีการซื้อ)
  if (b.action === "create_customer") {
    const name = (b.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "ต้องใส่ชื่อลูกค้า" }, { status: 400 });
    const { data, error } = await supabaseAdmin().from("customers").insert({
      name,
      phone: b.phone?.trim() || null,
      email: b.email?.trim() || null,
      tax_id: b.tax_id?.trim() || null,
      source: "admin",
    }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: data.id });
  }

  if (!b.customer_id) return NextResponse.json({ error: "customer_id required" }, { status: 400 });

  // แก้วันเกิด (หลังบ้านเท่านั้น — หน้าร้านเติมได้ครั้งเดียว) · กฎแต้มวันเกิดเริ่มนับหลังตั้ง 30 วัน (กันโกง)
  if (b.action === "set_birth_date") {
    const d = b.birth_date ? String(b.birth_date) : null;
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    if (d && (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < "1900-01-01" || d > today || Number.isNaN(new Date(d).getTime()))) return NextResponse.json({ error: "วันเกิดไม่ถูกต้อง" }, { status: 400 });
    const { error } = await supabaseAdmin().from("customers").update({ birth_date: d, updated_at: new Date().toISOString() }).eq("id", b.customer_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await supabaseAdmin().from("audit_logs").insert({ action: "customer_birth_date", actor_id: ctx.authz.employee_id ?? null, ref_table: "customers", ref_id: b.customer_id, after_data: { birth_date: d } });
    return NextResponse.json({ ok: true });
  }

  // อัปเดตความยินยอมติดต่อ (PDPA)
  if (b.consent) {
    const CH = ["sms", "email", "line", "call"];
    const channels = (b.consent.consent_channels ?? []).filter((c) => CH.includes(c));
    const { error } = await supabaseAdmin()
      .from("customers")
      .update({
        contact_consent: !!b.consent.contact_consent,
        consent_channels: channels,
        consent_note: b.consent.consent_note ?? null,
        consent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", b.customer_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const points = Math.trunc(Number(b.points ?? 0));
  const credit = Number(b.credit ?? 0);
  if (!points && !credit) return NextResponse.json({ error: "no change" }, { status: 400 });

  const kind = b.kind ?? (credit ? "topup" : "adjust");
  const actor = ctx.authz.employee_id;
  const actorId = typeof actor === "string" && /^[0-9a-f-]{36}$/i.test(actor) ? actor : null;
  const brandId = typeof b.brand_id === "string" && /^[0-9a-f-]{36}$/i.test(b.brand_id) ? b.brand_id : null;
  const { data, error } = await supabaseAdmin().rpc("admin_loyalty_adjust", {
    p_customer_id: b.customer_id,
    p_points: points,
    p_credit: credit,
    p_kind: kind,
    p_note: b.note ?? null,
    p_actor: actorId,
    p_brand_id: brandId,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, balance: data });
}

// คำตอบใหญ่ (JSON) ส่งแบบบีบอัด br/gzip — ข้อมูลเหมือนเดิม (lib/server/with-compression)
export const GET = withCompression(getHandler);
