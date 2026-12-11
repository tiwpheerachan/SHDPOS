// /api/admin/count-days — นับสต๊อกรายวันฝั่งหลังบ้าน (0164) · สิทธิ์ inventory.count_approve หรือ inventory.count_plan + สาขาในขอบเขต
import { NextRequest, NextResponse } from "next/server";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { daysGet, daysPost, type DaysCtx } from "@/lib/server/count-days-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function ctx(req: NextRequest): Promise<DaysCtx> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  const h = (k: string) => hasPerm(profile.email, authz, k as never);
  if (!authz.allowed || !(h("inventory.count_approve") || h("inventory.count_plan"))) throw new PosError("ไม่มีสิทธิ์ดูผลนับสต๊อก", 403);
  return { actor: authz.employee_id ?? null, branches: await visibleBranchIds(authz), cost: h("report.cost"), approve: h("inventory.count_approve"), ai: h("inventory.count_ai"), share: h("report.share") };
}
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "ผิดพลาด" }, { status: e instanceof PosError ? e.status : 400 });
export async function GET(req: NextRequest) { try { return await daysGet(await ctx(req), req.nextUrl.searchParams); } catch (e) { return fail(e); } }
export async function POST(req: NextRequest) { try { requireSameOrigin(req); return await daysPost(await ctx(req), (await req.json()) as Record<string, unknown>); } catch (e) { return fail(e); } }
