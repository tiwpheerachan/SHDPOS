// /api/pos/count-days — นับสต๊อกรายวันฝั่งหน้าร้าน (0164) · สิทธิ์ inventory.count ในสาขานั้น · รายละเอียดใน lib/server/count-days-api.ts
import { NextRequest, NextResponse } from "next/server";
import { posContext, PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { daysGet, daysPost, type DaysCtx } from "@/lib/server/count-days-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function ctx(req: NextRequest, branch: string): Promise<DaysCtx> {
  const p = await posContext(req, "inventory.count", branch);
  const h = (k: string) => hasPerm(p.profile.email, p.authz, k as never);
  return { actor: p.actorId, branches: await visibleBranchIds(p.authz), cost: h("report.cost"), approve: h("inventory.count_approve"), ai: h("inventory.count_ai"), share: h("report.share") };
}
const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "ผิดพลาด" }, { status: e instanceof PosError ? e.status : 400 });
export async function GET(req: NextRequest) {
  try { return await daysGet(await ctx(req, req.nextUrl.searchParams.get("branch_id") ?? ""), req.nextUrl.searchParams); } catch (e) { return fail(e); }
}
export async function POST(req: NextRequest) {
  try { requireSameOrigin(req); const b = (await req.json()) as Record<string, unknown>; return await daysPost(await ctx(req, String(b.branch_id ?? "")), b); } catch (e) { return fail(e); }
}
