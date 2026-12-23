// =====================================================================
// ลิงก์สาธารณะ: หา share_link ที่ใช้ได้ + ขอบเขตสาขา/ช่วงวันที่ของมุมมองตาราง (ส่งเฉพาะข้อมูลที่มุมมองแสดง)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { aclFor, aclAnd, type Acl } from "@/lib/sso/access";
import { resolveAuthz } from "@/lib/sso/grants";
import { visibleBranchIds } from "@/lib/sso/scope";
import { rangeDates } from "@/lib/range-dates";

export type ShareLink = { id: string; target_id: string; mode: string; snapshot: unknown; snapshot_at: string | null; branches: string[] | null; access?: { sales?: Acl; customer?: Acl; insights?: Acl; fields?: Record<string, string[]> } | null; expires_at: string | null; disabled_at: string | null; views: number };

/** ลิงก์ที่ยังใช้ได้ (หรือข้อความผิดพลาดสำหรับผู้เปิด) + นับการเปิด */
export async function openShareLink(sb: SupabaseClient, token: string, kind: "sheet_view" | "ai_dashboard" | "page_view" | "price_sheet" | "count_run" | "count_day" | "transfer", count = true): Promise<{ link: ShareLink } | { error: string; status: number }> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return { error: "ลิงก์ไม่ถูกต้อง", status: 404 };
  const link = (await sb.from("share_links").select("id,target_id,mode,snapshot,snapshot_at,branches,access,expires_at,disabled_at,views,created_by").eq("token", token).eq("target_kind", kind).maybeSingle()).data as ShareLink | null;
  if (!link) return { error: "ลิงก์นี้ถูกยกเลิกหรือไม่มีอยู่", status: 404 };
  if (link.disabled_at) return { error: "ผู้แชร์ปิดลิงก์นี้แล้ว", status: 410 };
  if (link.expires_at && new Date(link.expires_at) < new Date()) return { error: "ลิงก์นี้หมดอายุแล้ว", status: 410 };
  // ผู้แชร์ต้องยังใช้งานอยู่ และลิงก์เห็นไม่เกินสิทธิ์ "ปัจจุบัน" ของผู้แชร์ (คำนวณใหม่ทุกครั้ง — ลดสิทธิ์/ปิดบัญชี = ลิงก์เห็นน้อยลงทันที)
  //   ลิงก์ภาพนิ่ง: ตัวเลขถูกตัดตามสิทธิ์ตอนสร้างแล้ว แต่ก็ปิดเมื่อผู้แชร์ถูกปิดบัญชี
  const by = (link as ShareLink & { created_by?: string | null }).created_by;
  if (by) {
    const emp = (await sb.from("employees").select("id,email,status,app_access").eq("id", by).maybeSingle()).data;
    if (!emp || emp.status !== "active" || emp.app_access === false) return { error: "ผู้แชร์ไม่มีสิทธิ์ใช้งานแล้ว ลิงก์นี้ปิดอัตโนมัติ", status: 410 };
    const authz = await resolveAuthz({ email: emp.email ?? "", union_id: `share:${emp.id}`, pin_employee_id: emp.email ? undefined : emp.id, name: "" } as never);
    if (!authz.allowed) return { error: "ผู้แชร์ไม่มีสิทธิ์ใช้งานแล้ว ลิงก์นี้ปิดอัตโนมัติ", status: 410 };
    const email = emp.email ?? undefined;
    const [sales, customer, insights, vb] = await Promise.all([aclFor(email, authz, "sales.view"), aclFor(email, authz, "customer.view"), aclFor(email, authz, "customer.insights"), visibleBranchIds(authz)]);
    const stored = link.access ?? null;
    link.access = {
      sales: stored?.sales !== undefined ? aclAnd(stored.sales ?? null, sales) : sales,
      customer: stored?.customer !== undefined ? aclAnd(stored.customer ?? null, customer) : customer,
      insights: aclAnd(stored?.insights !== undefined ? aclAnd(stored.insights ?? null, insights) : insights, customer),
      fields: mergeFields(stored?.fields, authz.isSuperadmin ? {} : authz.field_access ?? {}),
    };
    link.branches = link.branches === null ? vb : vb === null ? link.branches : link.branches.filter((b) => vb.includes(b));
  }
  if (count) void sb.from("share_links").update({ views: (link.views ?? 0) + 1, last_opened_at: new Date().toISOString() }).eq("id", link.id).then(() => null);
  return { link };
}
const mergeFields = (a?: Record<string, string[]>, b?: Record<string, string[]>) => {
  const out: Record<string, string[]> = {};
  for (const k of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) out[k] = [...new Set([...(a?.[k] ?? []), ...(b?.[k] ?? [])])];
  return out;
};

type ViewState = { page?: { filter?: Record<string, unknown>; src?: string }; filters?: Record<string, { values?: string[] }> };
/** ช่วงวันที่ + สาขาที่มุมมองแสดง (ขอบเขตเจ้าของ ∩ ตัวกรองสาขา/แบรนด์ ∩ ตัวกรองคอลัมน์สาขา) */
export async function viewScope(sb: SupabaseClient, ownerBranches: string[] | null, state: ViewState | null, fallbackRange?: string) {
  const pf = (state?.page?.filter ?? {}) as { range?: string; from?: string; to?: string; branchIds?: string[]; brandIds?: string[] };
  const { from, to } = rangeDates(pf.range ?? fallbackRange, pf.from, pf.to);
  let allowed: string[] | null = ownerBranches ?? null;
  const all = (await sb.from("branches").select("id,name,name_th,code,brand_id").eq("is_active", true)).data ?? [];
  const narrow = (ids: string[]) => { allowed = allowed === null ? ids : allowed.filter((x) => ids.includes(x)); };
  if (pf.branchIds?.length) narrow(pf.branchIds);
  if (pf.brandIds?.length) narrow(all.filter((b) => b.brand_id && pf.brandIds!.includes(b.brand_id)).map((b) => b.id));
  const byName = state?.filters?.branch?.values, byCode = state?.filters?.branch_code?.values;
  if (byName?.length) narrow(all.filter((b) => byName.includes(b.name_th ?? b.name) || byName.includes(b.name)).map((b) => b.id));
  if (byCode?.length) narrow(all.filter((b) => byCode.includes(b.code)).map((b) => b.id));
  return { from, to, allowed, src: state?.page?.src };
}
