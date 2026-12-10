// =====================================================================
// เรียก "เส้นทางเดิมของระบบ" จากฝั่งเซิร์ฟเวอร์ด้วยตัวตนเดียวกับผู้ใช้ (คุกกี้เดิม) — ใช้กับชีตแม่แบบที่นำไปใช้ผ่านเซิร์ฟเวอร์
//   ไม่ข้ามอะไรเลย: ตัวจัดการ (route handler) ตัวเดียวกับที่หน้าเว็บเรียก → ตรวจสิทธิ์/ขอบเขตสาขา-แบรนด์/ตัวตรวจ/audit ของระบบนั้นเอง
//   ไม่มี Origin header = คำขอจากเซิร์ฟเวอร์ (isSameOrigin ผ่าน) · ใส่ x-sheet-apply: 1 ไว้ให้ตามรอยได้
//   ทดสอบ: สคริปต์ส่ง Caller ปลอม (lib/server/sheet-apply รับ Caller เป็นพารามิเตอร์)
// =====================================================================
import { NextRequest } from "next/server";
import { POST as countPOST } from "@/app/api/pos/count/route";
import { POST as countRunsPOST } from "@/app/api/pos/count-runs/route";
import { POST as campaignsPOST } from "@/app/api/admin/campaigns/route";
import { PATCH as productReviewPATCH } from "@/app/api/admin/product-review/route";
import { POST as productBulkPOST } from "@/app/api/admin/product-review/bulk/route";
import { POST as pricingPOST } from "@/app/api/admin/pricing/route";
import { POST as owTransfersPOST } from "@/app/api/pos/ow-transfers/route";

export type RouteKey = "count" | "count_runs" | "campaigns" | "product_review" | "product_review_bulk" | "pricing" | "ow_transfers";
export type CallOut = { status: number; json: Record<string, unknown> };
export type Caller = (k: RouteKey, method: "POST" | "PATCH", body: unknown) => Promise<CallOut>;

type H = (req: NextRequest) => Promise<Response>;
const ROUTES: Record<RouteKey, { path: string; POST?: H; PATCH?: H }> = {
  count: { path: "/api/pos/count", POST: countPOST },
  count_runs: { path: "/api/pos/count-runs", POST: countRunsPOST },
  campaigns: { path: "/api/admin/campaigns", POST: campaignsPOST },
  product_review: { path: "/api/admin/product-review", PATCH: productReviewPATCH },
  product_review_bulk: { path: "/api/admin/product-review/bulk", POST: productBulkPOST },
  pricing: { path: "/api/admin/pricing", POST: pricingPOST },
  ow_transfers: { path: "/api/pos/ow-transfers", POST: owTransfersPOST },
};

export function internalCaller(req: NextRequest): Caller {
  return async (k, method, body) => {
    const r = ROUTES[k], h = r[method];
    if (!h) throw new Error(`no ${method} handler for ${k}`);
    const sub = new NextRequest(new URL(r.path, req.nextUrl.origin), {
      method, body: JSON.stringify(body),
      headers: { cookie: req.headers.get("cookie") ?? "", "content-type": "application/json", "x-sheet-apply": "1", ...(req.headers.get("user-agent") ? { "user-agent": req.headers.get("user-agent")! } : {}) },
    });
    const res = await h(sub);
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  };
}
