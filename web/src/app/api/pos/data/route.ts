// =====================================================================
// POST /api/pos/data { op, args } — ข้อมูลที่หน้าเว็บ/หน้าขายเคยอ่านตรงจาก Supabase ด้วย anon key
//   ย้ายมาที่นี่เพื่อปิดสิทธิ์ anon ที่ฐานข้อมูล (0114) — ทุก op ตรวจล็อกอิน + สิทธิ์ + ขอบเขตสาขา
//   directory_public: แบรนด์/สาขา/เครื่อง (ไม่มีข้อมูลอ่อนไหว ใช้ก่อนล็อกอินได้)
//   directory · catalog (ซ่อนต้นทุนถ้าไม่มี report.cost) · employee_self · customer_search · lookup_order
//   brand_wallet · validate_coupon · org_positions · org_all · org_upsert · org_delete
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { stripCustomerFields } from "@/lib/server/customer-anon";
import type { PermissionKey } from "@/lib/permissions";
import { compressedJson } from "@/lib/server/compressed-json";
import { toColumnar } from "@/lib/catalog-wire";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const U = /^[0-9a-f-]{36}$/i;
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { op?: string; args?: Any } | null;
  const op = String(body?.op ?? ""), a = (body?.args ?? {}) as Any;
  const sb = supabaseAdmin();

  if (op === "directory_public") {
    const [brands, branches, terminals] = await Promise.all([sb.from("brands").select("*"), sb.from("branches").select("*"), sb.from("terminals").select("*")]);
    return reply({ brands: brands.data ?? [], branches: branches.data ?? [], terminals: terminals.data ?? [] });
  }

  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const can = (k: PermissionKey) => hasPerm(profile.email, authz, k);
  const any = (...ks: PermissionKey[]) => ks.some(can);
  const vb = await visibleBranchIds(authz); // null = ทุกสาขา
  const inScope = (b: string | null | undefined) => vb === null || (!!b && vb.includes(b));
  const hiddenCust = authz.isSuperadmin ? [] : authz.field_access?.customers ?? [];

  switch (op) {
    case "directory": {
      const [brands, branches, terminals, employees] = await Promise.all([sb.from("brands").select("*"), sb.from("branches").select("*"), sb.from("terminals").select("*"), sb.from("pos_employees").select("*")]);
      // รายชื่อพนักงาน: เห็นทั้งหมดถ้าดูทั้งบริษัท ไม่งั้นเฉพาะคนในสาขาที่เห็น (+ตัวเอง)
      const emps = (employees.data ?? []).filter((e: Any) => vb === null || e.id === authz.employee_id || inScope(e.home_branch_id) || (e.branch_ids ?? []).some((b: string) => inScope(b)));
      return compressedJson(req, { brands: brands.data ?? [], branches: branches.data ?? [], terminals: terminals.data ?? [], employees: emps });
    }
    case "catalog": {
      if (!any("pos.sell", "inventory.view", "product.view")) return reply({ error: "ไม่มีสิทธิ์ดูสินค้า" }, 403);
      const showCost = can("report.cost");
      // แบบแบ่งหน้า (หน้าขายรุ่นใหม่): section=products ทีละ 1000 แถว (page) · section=meta = หมวด+สต๊อก
      //   ข้อมูลแต่ละแถวเหมือนแบบเดิมทุกฟิลด์ แค่ส่งเป็นคอลัมน์ + บีบอัด · หน้าไหนพังลองใหม่เฉพาะหน้านั้นได้
      if (a.section === "products") {
        // page = หน้าที่ (0,1,2,…) เรียงตาม id เหมือนแบบเดิม · หน้า 0 ส่งจำนวนทั้งหมดมาด้วย → ไคลเอนต์ขอหน้าที่เหลือพร้อมกันได้
        const page = Number(a.page ?? 0);
        if (!Number.isInteger(page) || page < 0 || page > 1000) return reply({ error: "bad page" }, 400);
        const r = await sb.from("products").select("*, product_barcodes(barcode)", page === 0 ? { count: "exact" } : undefined).order("id").range(page * 1000, page * 1000 + 999);
        if (r.error) return reply({ error: r.error.message }, 500);
        const rows = (r.data ?? []) as Any[];
        if (!showCost) for (const x of rows) { x.cost = 0; if ("cost_price" in x) x.cost_price = 0; }
        return compressedJson(req, { products: toColumnar(rows), page, page_size: 1000, total: page === 0 ? r.count ?? null : null });
      }
      if (a.section === "meta") {
        const stock: Any[] = [];
        for (let p = 0; ; p++) {
          let q = sb.from("stock_levels").select("*").order("branch_id").order("product_id").range(p * 1000, p * 1000 + 999);
          if (vb !== null) q = q.in("branch_id", vb.length ? vb : ["00000000-0000-0000-0000-000000000000"]);
          const r = await q; if (r.error) return reply({ error: r.error.message }, 500);
          stock.push(...(r.data ?? []));
          if ((r.data ?? []).length < 1000) break;
        }
        const cats = await sb.from("categories").select("*");
        if (cats.error) return reply({ error: cats.error.message }, 500);
        return compressedJson(req, { categories: cats.data ?? [], stock: toColumnar(stock) });
      }
      const products: Any[] = [];
      for (let p = 0; ; p++) {
        const r = await sb.from("products").select("*, product_barcodes(barcode)").order("id").range(p * 1000, p * 1000 + 999);
        if (r.error) return reply({ error: r.error.message }, 500);
        products.push(...(r.data ?? []));
        if ((r.data ?? []).length < 1000) break;
      }
      if (!showCost) for (const x of products) { x.cost = 0; if ("cost_price" in x) x.cost_price = 0; }
      const stock: Any[] = [];
      for (let p = 0; ; p++) {
        let q = sb.from("stock_levels").select("*").order("branch_id").order("product_id").range(p * 1000, p * 1000 + 999);
        if (vb !== null) q = q.in("branch_id", vb.length ? vb : ["00000000-0000-0000-0000-000000000000"]);
        const r = await q; if (r.error) return reply({ error: r.error.message }, 500);
        stock.push(...(r.data ?? []));
        if ((r.data ?? []).length < 1000) break;
      }
      const categories = (await sb.from("categories").select("*")).data ?? [];
      return compressedJson(req, { products, categories, stock });
    }
    case "employee_self": {
      if (!authz.employee_id) return reply({ data: null });
      const r = await sb.from("pos_employees").select("role,data_scope,home_branch_id,branch_ids,brand_ids,max_discount_percent,can_open_drawer,status,photo_url,nickname,first_name,last_name").eq("id", authz.employee_id).maybeSingle();
      return reply({ data: r.data ?? null });
    }
    case "customer_search": {
      if (!any("pos.sell", "customer.view", "customer.manage")) return reply({ error: "ไม่มีสิทธิ์ค้นหาลูกค้า" }, 403);
      const q = String(a.p_q ?? "").slice(0, 80);
      if (q.trim().length < 2) return reply({ data: [] });
      // ไม่มีสิทธิ์ดูข้อมูลลูกค้า (เช่น บัญชีหน้าร้าน): ค้นได้เฉพาะ "เบอร์เต็ม" ตอนขาย — ไล่ดูรายชื่อ/ค้นด้วยชื่อไม่ได้
      const full = authz.isSuperadmin || can("customer.view");
      const digits = q.replace(/\D/g, "");
      if (!full && digits.length < 9) return reply({ data: [], hint: "phone_only" });
      const r = await sb.rpc("pos_customer_search", { p_q: full ? q : digits });
      if (r.error) return reply({ error: r.error.message }, 500);
      const rows = ((r.data ?? []) as Any[]).filter((c) => full || String(c.phone ?? "").replace(/\D/g, "").endsWith(digits.slice(-9)));
      return reply({ data: stripCustomerFields(rows, hiddenCust) });
    }
    case "lookup_order": {
      if (!any("pos.sell", "return.create", "pos.void", "pos.reprint")) return reply({ error: "ไม่มีสิทธิ์ค้นหาบิล" }, 403);
      const r = await sb.rpc("pos_lookup_order", { p_order_no: String(a.p_order_no ?? "").slice(0, 60) });
      if (r.error) return reply({ error: r.error.message }, 500);
      const d = r.data as Any | null;
      const branch = d?.branch_id ?? d?.order?.branch_id ?? null;
      if (d && !inScope(branch)) return reply({ data: null }); // บิลสาขาอื่น = ไม่พบ
      if (d && !can("report.cost")) {
        const strip = (x: unknown): void => { if (!x || typeof x !== "object") return; for (const [k, v] of Object.entries(x as Any)) { if (k === "unit_cost" || k === "cost_total" || k === "gross_profit") (x as Any)[k] = 0; else strip(v); } };
        strip(d);
      }
      return reply({ data: d ? stripCustomerFields(d, hiddenCust) : null });
    }
    case "brand_wallet": {
      if (!any("pos.sell", "customer.view")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
      if (!U.test(String(a.p_customer_id)) || !U.test(String(a.p_brand_id))) return reply({ error: "bad args" }, 400);
      const r = await sb.rpc("pos_brand_wallet", { p_customer_id: a.p_customer_id, p_brand_id: a.p_brand_id });
      return r.error ? reply({ error: r.error.message }, 500) : reply({ data: stripCustomerFields(r.data, hiddenCust) });
    }
    case "validate_coupon": {
      if (!can("pos.sell")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
      const r = await sb.rpc("pos_validate_coupon", a);
      return r.error ? reply({ error: r.error.message }, 500) : reply({ data: r.data });
    }
    case "org_positions": {
      if (a.p_branch_id && !inScope(String(a.p_branch_id))) return reply({ data: [] });
      const r = await sb.rpc("pos_org_positions", { p_branch_id: a.p_branch_id ?? null });
      return r.error ? reply({ error: r.error.message }, 500) : reply({ data: r.data });
    }
    case "org_all": {
      const r = await sb.rpc("pos_org_all");
      if (r.error) return reply({ error: r.error.message }, 500);
      const rows = (r.data ?? []) as Any[];
      return reply({ data: vb === null ? rows : rows.filter((x) => inScope(x.branch_id)) });
    }
    case "org_upsert":
    case "org_delete": {
      if (!can("admin.employee_manage")) return reply({ error: "ไม่มีสิทธิ์จัดการผังองค์กร" }, 403);
      if (!inScope(String(a.p_branch_id ?? ""))) return reply({ error: "สาขานอกขอบเขต" }, 403);
      const r = await sb.rpc(op === "org_upsert" ? "pos_org_upsert" : "pos_org_delete", a);
      if (r.error) return reply({ error: r.error.message }, 500);
      await sb.from("audit_logs").insert({ action: op, actor_id: authz.employee_id ?? null, actor_name: profile.email ?? null, ref_table: "org_positions", branch_id: U.test(String(a.p_branch_id)) ? a.p_branch_id : null, after_data: a });
      return reply({ data: r.data ?? null });
    }
    default:
      return reply({ error: "unknown op" }, 400);
  }
}
