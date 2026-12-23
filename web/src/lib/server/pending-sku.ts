// =====================================================================
// สินค้าที่ยังไม่มี SKU ในระบบ (0161) — ตัวช่วยฝั่งเซิร์ฟเวอร์
//   • pendingPermission   — สิทธิ์ sale.pending_item (อนุญาต / ต้องให้หัวหน้าอนุมัติ = ต้องมี approved_by ระดับหัวหน้าขึ้นไปในสาขา)
//   • preparePendingLines — กันของที่ "มีในระบบแล้ว" (บาร์โค้ด/SKU/SN ตรงกับสินค้าจริง → ให้สแกนขายตามปกติ) + อัปโหลดรูปเข้า bucket pending-sku
//   • listPendingLines    — คิวหลังบ้าน "สินค้ารอผูก SKU" (แตกจากรายการขายก่อนทีละบรรทัด)
// =====================================================================
import { PosError } from "./pos-context";
import { approvalEvidence } from "./approval-evidence";
import { hasPerm } from "@/lib/sso/guard";
import { ROLE_MATRIX } from "@/lib/permissions";
import { UUID } from "./sale-validation";
import type { EmployeeRole } from "@/lib/types";

export const PENDING_BUCKET = "pending-sku";
const RANK: Record<string, number> = { staff: 0, auditor: 0, supervisor: 1, manager: 2, brand_admin: 3, hq: 4, owner: 5 };
type Ctx = { profile: { email?: string }; authz: any; actorId: string };
type Row = Record<string, any>;

/** ผู้ขายมีสิทธิ์ขายสินค้ารอผูก SKU ไหม — "อนุมัติ" = ทุกบรรทัดต้องมีหัวหน้า (ระดับหัวหน้ากะขึ้นไป ประจำสาขานี้) อนุมัติ */
export async function pendingPermission(sb: any, ctx: Ctx, branchId: string, pendingItems: Row[]) {
  if (hasPerm(ctx.profile.email, ctx.authz, "sale.pending_item")) return;
  const override = ctx.authz?.permission_overrides?.["sale.pending_item"];
  const effect = override ?? ROLE_MATRIX[ctx.authz?.role as EmployeeRole]?.["sale.pending_item"]?.effect;
  if (effect !== "approval") throw new PosError("ไม่มีสิทธิ์ขายสินค้าที่ยังไม่มี SKU ในระบบ — ให้หัวหน้าเปิดสิทธิ์ “ขายสินค้าที่ยังไม่มี SKU ในระบบ”", 403);
  // ผู้อนุมัติมาจากหลักฐาน PIN ที่เซิร์ฟเวอร์ตรวจแล้ว (approvals 0177) — ชื่อที่เบราว์เซอร์ส่งมาไม่นับ
  for (const i of pendingItems) {
    const a = await approvalEvidence(sb, i?.pending_sku?.approval_id, { kind: "pending_item", actor: ctx.actorId, branch: branchId });
    i.pending_sku.approved_by = a.approved_by;
  }
  const ids = [...new Set(pendingItems.map((i) => i.pending_sku.approved_by as string))];
  const [emps, links] = await Promise.all([
    sb.from("employees").select("id,role,status,home_branch_id,app_access").in("id", ids),
    sb.from("employee_branches").select("employee_id").eq("branch_id", branchId).in("employee_id", ids),
  ]);
  if (emps.error || links.error) throw new PosError("ตรวจผู้อนุมัติไม่สำเร็จ", 503);
  const here = new Set((links.data ?? []).map((l: Row) => l.employee_id));
  for (const id of ids) {
    const e = (emps.data ?? []).find((x: Row) => x.id === id);
    if (!e || e.status !== "active" || e.app_access === false || (RANK[e.role] ?? 0) < 1 || (e.home_branch_id !== branchId && !here.has(id)))
      throw new PosError("ผู้อนุมัติต้องเป็นหัวหน้ากะขึ้นไปที่ประจำสาขานี้", 403);
  }
}

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const MAX_PHOTO = 700 * 1024;

/** ตรวจ + อัปโหลดรูป · คืนรายการใหม่ (photo_data → photo_path แบบกำหนดชื่อตายตัว ส่งซ้ำได้ผลเดิม) */
export async function preparePendingLines(sb: any, branchId: string, saleId: string, items: Row[]): Promise<Row[]> {
  const pend = items.map((i, n) => ({ i, n })).filter(({ i }) => i && !i.product_id && i.pending_sku && typeof i.pending_sku === "object");
  const codes = [...new Set(pend.map(({ i }) => String(i.pending_sku.barcode ?? "").trim()).filter((x) => x && x.length <= 100))];
  const sns = [...new Set(pend.flatMap(({ i }) => (Array.isArray(i.pending_sku.serials) ? i.pending_sku.serials : [])).filter((x: unknown) => typeof x === "string" && x.trim() && x.length <= 200).map((x: string) => x.trim()))];
  const [bc, sk, sr] = await Promise.all([
    codes.length ? sb.from("product_barcodes").select("barcode,product_id").in("barcode", codes) : Promise.resolve({ data: [], error: null }),
    codes.length ? sb.from("products").select("id,sku").in("sku", codes) : Promise.resolve({ data: [], error: null }),
    sns.length ? sb.from("serials").select("serial_no,product_id,status").in("serial_no", [...new Set([...sns, ...sns.map((s) => s.toUpperCase())])]) : Promise.resolve({ data: [], error: null }),
  ]);
  if (bc.error || sk.error || sr.error) throw new PosError("ตรวจบาร์โค้ด/SN กับระบบไม่สำเร็จ", 503);
  const known = [...(bc.data ?? []).map((r: Row) => ({ code: r.barcode, pid: r.product_id })), ...(sk.data ?? []).map((r: Row) => ({ code: r.sku, pid: r.id })), ...(sr.data ?? []).map((r: Row) => ({ code: r.serial_no, pid: r.product_id }))];
  if (known.length) {
    const pids = [...new Set(known.map((k) => k.pid))];
    const prods = await sb.from("products").select("id,sku,name_th").in("id", pids);
    const k = known[0], p = (prods.data ?? []).find((x: Row) => x.id === k.pid);
    throw new PosError(`“${k.code}” มีสินค้าในระบบแล้ว${p ? ` (${p.sku} · ${p.name_th})` : ""} — ซิงก์แคตตาล็อกแล้วสแกนขายตามปกติ ไม่ต้องใช้ “สินค้าที่ยังไม่มีในระบบ”`, 409);
  }
  const out = items.slice();
  for (const { i, n } of pend) {
    const pd = { ...i.pending_sku };
    const data = typeof pd.photo_data === "string" ? pd.photo_data : null;
    delete pd.photo_data;
    if (data) {
      const m = DATA_URL.exec(data);
      if (!m) throw new PosError("รูปสินค้าไม่ถูกต้อง (รองรับ JPEG/PNG/WebP)");
      const buf = Buffer.from(m[2], "base64");
      if (buf.length > MAX_PHOTO) throw new PosError("รูปสินค้าใหญ่เกินไป — ถ่ายใหม่หรือลบรูปออก");
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const path = `${branchId}/${saleId}/${n}.${ext}`;
      const up = await sb.storage.from(PENDING_BUCKET).upload(path, buf, { contentType: `image/${m[1]}`, upsert: true });
      if (up.error) throw new PosError("อัปโหลดรูปสินค้าไม่สำเร็จ — ลองใหม่ หรือลบรูปออกแล้วบันทึก", 503);
      pd.photo_path = path;
    } else if (typeof pd.photo_path !== "string" || !pd.photo_path.startsWith(`${branchId}/${saleId}/`)) {
      pd.photo_path = null;
    }
    out[n] = { ...i, pending_sku: pd };
  }
  return out;
}

export type PendingLineRow = {
  key: string; sale_id: string; line: number; version: number; state: string;
  branch_id: string; branch_label: string; created_by: string | null; staff_name: string | null;
  occurred_at: string; created_at: string; age_hours: number; reason: string;
  name: string; brand_id: string | null; brand_name: string | null; barcode: string | null; serials: string[]; note: string | null;
  photo_url: string | null; qty: number; unit_price: number; line_total: number;
  paid: number; agreed_total: number; delivered: boolean;
  mapped: boolean; mapped_sku: string | null; mapped_at: string | null; mapped_by_name: string | null; map_note: string | null;
  order_no: string | null; customer_name: string | null;
};

/** แตกบรรทัดรอผูก SKU ทุกใบ (รอปิด) + ใบที่ปิดแล้วล่าสุด (ประวัติ) ภายในสาขาที่เห็นได้ */
export async function listPendingLines(sb: any, branches: string[] | null, history: boolean): Promise<PendingLineRow[]> {
  let q = sb.from("pos_deferred_sales").select("id,branch_id,created_by,state,version,draft,agreed_total,occurred_at,created_at,delivered,reason,payments,result,posted_at");
  q = history ? q.eq("state", "posted").order("posted_at", { ascending: false }).limit(300) : q.eq("state", "pending").order("created_at", { ascending: true }).limit(500);
  if (branches) { if (!branches.length) return []; q = q.in("branch_id", branches); }
  const r = await q;
  if (r.error) throw new PosError("อ่านรายการรอผูก SKU ไม่สำเร็จ — ตรวจ migration 0161", 503);
  const sales = ((r.data ?? []) as Row[]).filter((d) => (d.draft?.items ?? []).some((i: Row) => i?.pending_sku));
  const bIds = [...new Set(sales.map((d) => d.branch_id))];
  const eIds = [...new Set(sales.flatMap((d) => [d.created_by, ...(d.draft.items as Row[]).map((i) => i.pending_sku?.mapped_by)]).filter(Boolean))];
  const paths = sales.flatMap((d) => (d.draft.items as Row[]).map((i) => i.pending_sku?.photo_path).filter(Boolean)) as string[];
  const [br, em, signed] = await Promise.all([
    bIds.length ? sb.from("branches").select("id,code,name,name_th").in("id", bIds) : Promise.resolve({ data: [] }),
    eIds.length ? sb.from("employees").select("id,first_name,last_name,nickname").in("id", eIds) : Promise.resolve({ data: [] }),
    paths.length ? sb.storage.from(PENDING_BUCKET).createSignedUrls(paths, 3600) : Promise.resolve({ data: [] }),
  ]);
  const B = new Map(((br.data ?? []) as Row[]).map((b) => [b.id, b]));
  const who = (id?: string | null) => { const e = ((em.data ?? []) as Row[]).find((x) => x.id === id); return e ? ([e.first_name, e.last_name].filter(Boolean).join(" ") || e.nickname) : null; };
  const url = new Map<string, string>(((signed.data ?? []) as Row[]).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
  const now = Date.now(), out: PendingLineRow[] = [];
  for (const d of sales) {
    const b = B.get(d.branch_id), paid = Math.round((d.payments ?? []).reduce((n: number, p: Row) => n + Number(p.amount || 0), 0) * 100) / 100;
    (d.draft.items as Row[]).forEach((i, line) => {
      const pd = i.pending_sku; if (!pd) return;
      const qty = Number(i.qty), price = Number(i.unit_price);
      out.push({
        key: `${d.id}:${line}`, sale_id: d.id, line, version: d.version, state: d.state,
        branch_id: d.branch_id, branch_label: b ? `${b.code ?? ""} · ${b.name_th || b.name || ""}` : "—",
        created_by: d.created_by, staff_name: who(d.created_by), occurred_at: d.occurred_at, created_at: d.created_at,
        age_hours: Math.max(0, Math.round((now - Date.parse(d.created_at)) / 36e5)), reason: d.reason,
        name: String(pd.name ?? i.name ?? ""), brand_id: pd.brand_id ?? null, brand_name: pd.brand_name ?? null, barcode: pd.barcode ?? null,
        serials: Array.isArray(pd.serials) ? pd.serials : [], note: pd.note ?? null, photo_url: pd.photo_path ? url.get(pd.photo_path) ?? null : null,
        qty, unit_price: price, line_total: Math.round((qty * price - Number(i.discount_amount || 0)) * 100) / 100,
        paid, agreed_total: Number(d.agreed_total), delivered: !!d.delivered,
        mapped: !!i.product_id, mapped_sku: pd.mapped_sku ?? (i.product_id ? i.sku : null), mapped_at: pd.mapped_at ?? null, mapped_by_name: who(pd.mapped_by), map_note: pd.map_note ?? null,
        order_no: d.result?.order_no ?? null, customer_name: d.draft.customer_name ?? null,
      });
    });
  }
  return out;
}
