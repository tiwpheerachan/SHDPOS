// =====================================================================
// นำชีตแม่แบบไปใช้กับระบบ (ฝั่งเซิร์ฟเวอร์) — ผลนับสต๊อก · สินค้าในแคมเปญ · ข้อมูลสินค้าหลายรายการ
//   แผน (ApplyPlan) มาจากพรีวิวที่สร้างใหม่ตอนกดนำไปใช้ (lib/server/sheet-preview) → เรียกเส้นทางเดิมของระบบผ่าน Caller (lib/server/internal-route)
//   ไม่เขียนตารางระบบเองแม้แต่แถวเดียว — สิทธิ์/ตัวตรวจ/audit เป็นของเส้นทางเดิมทั้งหมด
//   นับสต๊อก : POST /api/pos/count {record} (ผู้นับ = ผู้ใช้ชีต) [+ {submit}] — ไม่มีการอนุมัติ (inventory.count_approve ที่หน้านับเท่านั้น) · ย้อน = นับใหม่ (ไม่มีตัวย้อนในระบบ)
//   แคมเปญ   : POST /api/admin/campaigns (ข้อมูลแคมเปญเดิมทุกช่อง + รายการสินค้าจากชีต · ตรวจเวอร์ชัน) → ตรวจว่าช่องอื่นไม่เปลี่ยน · ย้อน = บันทึกรายการเดิม (เมื่อยังไม่ถูกแก้ต่อ)
//   สินค้า   : POST /api/admin/product-review/bulk (ราคา→ชุดราคาย้อนได้ · ทีละตัวผ่าน pos_review_product) · ปิดขาย = PATCH /api/admin/product-review
//              ย้อน = ชุดราคา → /api/admin/pricing revert_batch · ฟิลด์ → PATCH /api/admin/product-review กลับค่าเดิม (เฉพาะที่ยังไม่ถูกแก้ต่อ)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Caller } from "@/lib/server/internal-route";
import type { ApplyPlan, CampaignPlanItem } from "@/lib/server/sheet-preview";
import { PosError } from "@/lib/server/pos-context";

export type ApplyOptions = { submit?: boolean; confirm_remove?: boolean; reason?: string; title?: string };
export type ApplyItem = { sku: string; name?: string | null; field: string; old: unknown; new: unknown };
export type ApplyRowResult = { sku: string; ok: boolean; error?: string };
export type ApplyResult = {
  template: "stock_count" | "campaign_sku" | "product_bulk" | "transfer_request"; ok: boolean; partial: boolean; message: string;
  rows_applied: number; rows: ApplyRowResult[]; items: ApplyItem[]; batch_id: string | null; target_id: string | null;
  snapshot: Record<string, unknown> | null; summary: Record<string, unknown>;
};
const fail = (r: { status: number; json: Record<string, unknown> }, what: string) => new PosError(`${what}: ${String(r.json.error ?? `HTTP ${r.status}`)}`, r.status >= 400 && r.status < 600 ? r.status : 409);

// ═════════════════════ แคมเปญ: เนื้อคำขอบันทึก = ข้อมูลเดิมทุกช่อง + รายการสินค้าใหม่ ═════════════════════
/** ช่องที่ตัวบันทึกแคมเปญเขียน (pos_save_campaign) — ใช้ตรวจหลังบันทึกว่าไม่มีช่องอื่นเปลี่ยน */
export const CAMPAIGN_FIELDS = ["name", "description", "code", "discount_type", "discount_value", "max_discount", "min_spend", "target_segment", "starts_at", "ends_at", "usage_limit", "per_customer_limit", "active", "brand_ids", "branch_ids", "channels", "is_automatic", "promo_type", "eligible_scope", "eligible_min_qty", "eligible_across_sku", "gift_mode", "gift_per_qty", "gift_cap", "cover_url", "days_of_week", "time_from", "time_to", "gift_allow_skip"] as const;
const hm = (t: unknown) => (typeof t === "string" && t ? t.slice(0, 5) : null);
type RefLite = { product_id: string; sku: string; role: string; gift_qty: number; gift_group: string | null; gift_priority: number };
export function campaignSaveBody(row: Record<string, unknown>, eligible: RefLite[], gifts: RefLite[]): Record<string, unknown> {
  const out: Record<string, unknown> = { id: row.id, version: row.version };
  for (const f of CAMPAIGN_FIELDS) out[f] = row[f] ?? null;
  // ตัวบันทึกเดิมรับเวลาแบบ HH:MM (ฐานข้อมูลเก็บ HH:MM:SS) · ค่าว่างแบบเดียวกับฟอร์มหน้าแคมเปญ
  out.time_from = hm(row.time_from); out.time_to = hm(row.time_to);
  for (const f of ["max_discount", "usage_limit", "per_customer_limit", "eligible_min_qty", "gift_cap"] as const) if (row[f] == null) out[f] = null;
  out.eligible_products = eligible.map((x) => ({ product_id: x.product_id, sku: x.sku }));
  out.gift_products = gifts.map((x) => ({ product_id: x.product_id, sku: x.sku, gift_qty: x.gift_qty, gift_group: x.gift_group, gift_priority: x.gift_priority }));
  return out;
}
const norm = (v: unknown) => (Array.isArray(v) ? JSON.stringify([...v].map(String).sort()) : v == null ? null : typeof v === "number" ? v : typeof v === "boolean" ? v : String(v));
export function campaignFieldDiff(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  return CAMPAIGN_FIELDS.filter((f) => {
    const x = f === "time_from" || f === "time_to" ? hm(a[f]) : a[f], y = f === "time_from" || f === "time_to" ? hm(b[f]) : b[f];
    const nx = norm(x), ny = norm(y);
    return typeof nx === "number" || typeof ny === "number" ? Number(nx) !== Number(ny) || (nx == null) !== (ny == null) : nx !== ny;
  });
}
const refKey = (x: { product_id: unknown; role: unknown; gift_qty?: unknown; gift_group?: unknown; gift_priority?: unknown }) =>
  x.role === "gift" ? `${x.product_id}|gift|${Number(x.gift_qty ?? 1)}|${x.gift_group ?? ""}|${Number(x.gift_priority ?? 0)}` : `${x.product_id}|eligible`;
export const sameRefs = (a: RefLite[], b: RefLite[]) => { const x = a.map(refKey).sort(), y = b.map(refKey).sort(); return x.length === y.length && x.every((k, i) => k === y[i]); };

async function loadCampaign(sb: SupabaseClient, id: string) {
  const [c, p] = await Promise.all([sb.from("campaigns").select("*").eq("id", id).maybeSingle(), sb.from("campaign_products").select("product_id,sku,name,role,gift_qty,gift_group,gift_priority").eq("campaign_id", id)]);
  if (c.error || p.error) throw Error((c.error ?? p.error)!.message);
  if (!c.data) throw new PosError("ไม่พบแคมเปญ", 404);
  const refs: RefLite[] = (p.data ?? []).map((x) => ({ product_id: x.product_id as string, sku: String(x.sku), role: String(x.role), gift_qty: Number(x.gift_qty ?? 1), gift_group: (x.gift_group as string | null) ?? null, gift_priority: Number(x.gift_priority ?? 0) }));
  return { row: c.data as Record<string, unknown>, refs, names: new Map((p.data ?? []).map((x) => [x.product_id as string, String(x.name ?? "")])) };
}

// ═════════════════════ ข้อมูลสินค้า: ค่าก่อน/หลัง ═════════════════════
const PF = ["price", "brand_id", "category_id", "track_serial", "is_active", "serial_policy_confirmed", "kind_policy_confirmed"] as const;
type PSnap = Record<(typeof PF)[number], unknown> & { sku: string; name: string | null };
async function productState(sb: SupabaseClient, ids: string[]): Promise<Map<string, PSnap & { review_version: number }>> {
  const out = new Map<string, PSnap & { review_version: number }>();
  for (let i = 0; i < ids.length; i += 300) {
    const r = await sb.from("products").select("id,sku,name_th,price,brand_id,category_id,track_serial,is_active,serial_policy_confirmed,kind_policy_confirmed,review_version").in("id", ids.slice(i, i + 300));
    if (r.error) throw Error(r.error.message);
    for (const p of r.data ?? []) out.set(p.id as string, { sku: p.sku as string, name: (p.name_th as string) ?? null, price: Number(p.price), brand_id: p.brand_id ?? null, category_id: p.category_id ?? null, track_serial: !!p.track_serial, is_active: !!p.is_active, serial_policy_confirmed: !!p.serial_policy_confirmed, kind_policy_confirmed: !!p.kind_policy_confirmed, review_version: Number(p.review_version) });
  }
  return out;
}
const strip = (x: PSnap & { review_version?: number }): PSnap => { const { review_version, ...rest } = x; void review_version; return rest; };
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

// ═════════════════════ นำไปใช้ ═════════════════════
export async function applyPlan(sb: SupabaseClient, call: Caller, plan: ApplyPlan, o: ApplyOptions): Promise<ApplyResult> {
  if (plan.kind === "stock_count") {
    if (!plan.lines.length) throw new PosError("ไม่มีผลนับที่เปลี่ยน");
    const lines = plan.lines.map((l) => (l.sns ? { product_id: l.product_id, sns: l.sns } : { product_id: l.product_id, qty: l.qty }));
    const rec = await call("count", "POST", { action: "record", id: plan.session_id, lines });
    if (rec.status !== 200) throw fail(rec, "บันทึกผลนับไม่สำเร็จ");
    let submitted: Record<string, unknown> | null = null, submitErr: string | null = null;
    if (o.submit) {
      const s = await call("count", "POST", { action: "submit", id: plan.session_id });
      if (s.status === 200) submitted = s.json; else submitErr = String(s.json.error ?? `HTTP ${s.status}`);
    }
    const recount = submitted ? Number((submitted as { recount?: unknown }).recount ?? (submitted as { recount_count?: unknown }).recount_count ?? 0) || 0 : 0;
    return {
      template: "stock_count", ok: !submitErr, partial: !!submitErr, target_id: plan.session_id, batch_id: null, snapshot: { session_id: plan.session_id, run_id: plan.run_id, round: plan.round },
      rows_applied: plan.lines.length, rows: plan.lines.map((l) => ({ sku: l.sku, ok: true })),
      items: plan.lines.map((l) => ({ sku: l.sku, field: plan.round === 2 ? "count2" : "count1", old: null, new: l.sns ? `${l.sns.length} SN` : l.qty })),
      message: submitErr ? `บันทึกผลนับ ${plan.lines.length} รายการแล้ว แต่ส่งตรวจไม่สำเร็จ: ${submitErr}` : submitted ? `บันทึกผลนับ ${plan.lines.length} รายการ และส่งตรวจแล้ว${recount ? ` · ต้องนับซ้ำ ${recount} รายการ` : ""}` : `บันทึกผลนับ ${plan.lines.length} รายการแล้ว (ยังไม่ส่งตรวจ)`,
      summary: { saved: (rec.json as { saved?: unknown }).saved ?? plan.lines.length, pending: (rec.json as { pending?: unknown }).pending ?? null, submitted: !!submitted, submit_error: submitErr, submit_result: submitted, round: plan.round },
    };
  }

  if (plan.kind === "campaign_sku") {
    if (plan.removed > 0 && o.confirm_remove !== true) throw new PosError(`ต้องยืนยันการเอาสินค้าออกจากแคมเปญ ${plan.removed} รายการก่อน`, 409);
    const before = await loadCampaign(sb, plan.campaign_id);
    if (Number(before.row.version) !== plan.version) throw new PosError("แคมเปญถูกแก้ระหว่างนี้ — กดพรีวิวใหม่แล้วลองอีกครั้ง", 409);
    if (before.row.archived_at) throw new PosError("แคมเปญนี้ถูกเก็บถาวรแล้ว", 409);
    const after = [...plan.eligible, ...plan.gifts];
    const r = await call("campaigns", "POST", campaignSaveBody(before.row, plan.eligible, plan.gifts));
    if (r.status !== 200) throw fail(r, "บันทึกแคมเปญไม่สำเร็จ");
    const now = await loadCampaign(sb, plan.campaign_id);
    const drift = campaignFieldDiff(before.row, now.row);
    const items: ApplyItem[] = [];
    const bk = new Map(before.refs.map((x) => [`${x.product_id}|${x.role}`, x])), ak = new Map(after.map((x) => [`${x.product_id}|${x.role}`, x]));
    for (const [k, x] of ak) { const b0 = bk.get(k); if (!b0) items.push({ sku: x.sku, field: x.role, old: null, new: x.role === "gift" ? `${x.gift_qty}${x.gift_group ? ` · ${x.gift_group}` : ""}` : "✓" }); else if (refKey(b0) !== refKey(x)) items.push({ sku: x.sku, field: x.role, old: `${b0.gift_qty}${b0.gift_group ? ` · ${b0.gift_group}` : ""} #${b0.gift_priority}`, new: `${x.gift_qty}${x.gift_group ? ` · ${x.gift_group}` : ""} #${x.gift_priority}` }); }
    for (const [k, x] of bk) if (!ak.has(k)) items.push({ sku: x.sku, name: before.names.get(x.product_id) ?? null, field: x.role, old: "✓", new: null });
    return {
      template: "campaign_sku", ok: !drift.length, partial: drift.length > 0, target_id: plan.campaign_id, batch_id: null,
      snapshot: { campaign_id: plan.campaign_id, before: before.refs, after: now.refs, version_before: plan.version, version_after: Number(now.row.version), drift },
      rows_applied: items.length, rows: after.map((x) => ({ sku: x.sku, ok: true })), items,
      message: drift.length ? `บันทึกรายการสินค้าแล้ว แต่ช่องอื่นของแคมเปญเปลี่ยน: ${drift.join(", ")} — ตรวจที่หน้าแคมเปญ` : `บันทึกแคมเปญแล้ว · ร่วมรายการ ${plan.eligible.length} · ของแถม ${plan.gifts.length}${plan.removed ? ` · เอาออก ${plan.removed}` : ""}`,
      summary: { campaign_id: plan.campaign_id, eligible: plan.eligible.length, gifts: plan.gifts.length, removed: plan.removed, version: Number(now.row.version), drift },
    };
  }

  if (plan.kind === "transfer_request") {
    // คำขอโอน (แม่แบบ transfer_request): ทีละใบผ่าน POST /api/pos/ow-transfers {create} — auto_approve:false เสมอ (รออนุมัติ · ไม่ส่ง/ไม่ตัดสต๊อก)
    if (!plan.groups.length) throw new PosError("ไม่มีคำขอที่จะสร้าง");
    const rows: ApplyRowResult[] = [], items: ApplyItem[] = [], made: { id: string; no: string; from: string; to: string; lines: number }[] = [];
    for (const g of plan.groups) {
      const r = await call("ow_transfers", "POST", { action: "create", from_branch_id: g.from, to_branch_id: g.to, note: g.note, auto_approve: false, lines: g.lines.map((l) => ({ product_id: l.product_id, qty: l.qty, serials: [] })) });
      const tr = (r.json.transfer ?? null) as { id?: string; transfer_no?: string; status?: string } | null;
      if (r.status !== 200 || !tr?.id) { for (const l of g.lines) rows.push({ sku: l.sku, ok: false, error: String(r.json.error ?? `HTTP ${r.status}`) }); continue; }
      made.push({ id: tr.id, no: String(tr.transfer_no ?? ""), from: g.from, to: g.to, lines: g.lines.length });
      for (const l of g.lines) { rows.push({ sku: l.sku, ok: true }); items.push({ sku: l.sku, field: "transfer_request", old: null, new: `${tr.transfer_no ?? tr.id} ×${l.qty}${r.json.warning ? " ⚠" : ""}` }); }
    }
    const okN = rows.filter((x) => x.ok).length;
    return {
      template: "transfer_request", ok: okN === rows.length, partial: okN > 0 && okN < rows.length, target_id: made[0]?.id ?? null, batch_id: null,
      snapshot: { transfers: made }, rows_applied: okN, rows, items,
      message: okN === rows.length ? `สร้างคำขอโอน ${made.length} ใบ (${okN} รายการ) — รออนุมัติจากต้นทาง` : `สร้างได้ ${made.length} ใบ · สำเร็จ ${okN} / ${rows.length} รายการ — ดูเหตุผลรายตัว`,
      summary: { transfers: made, failed: rows.length - okN },
    };
  }

  // product_bulk
  const reason = (o.reason ?? "").trim();
  if (reason.length < 3 || reason.length > 500) throw new PosError("กรุณาระบุเหตุผล (อย่างน้อย 3 ตัวอักษร)");
  if (!plan.items.length) throw new PosError("ไม่มีรายการที่เปลี่ยน");
  const ids = plan.items.map((i) => i.product_id);
  const before = await productState(sb, ids);
  const rows = new Map<string, ApplyRowResult>(plan.items.map((i) => [i.product_id, { sku: i.sku, ok: true }]));
  const batches: string[] = [];
  const body = (i: (typeof plan.items)[number]) => ({ product_id: i.product_id, ...(i.price != null ? { price: i.price } : {}), ...(i.brand_id !== undefined ? { brand_id: i.brand_id } : {}), ...(i.category_id !== undefined ? { category_id: i.category_id } : {}), ...(i.track_serial !== undefined ? { track_serial: i.track_serial } : {}) });
  const act = plan.items.filter((i) => i.activate), other = plan.items.filter((i) => !i.activate && (i.price != null || i.brand_id !== undefined || i.category_id !== undefined || i.track_serial !== undefined));
  for (const [list, activate] of [[act, true], [other, false]] as const) for (const part of chunks(list, 500)) {
    const r = await call("product_review_bulk", "POST", { reason, activate, items: part.map(body) });
    if (r.status !== 200) { for (const i of part) rows.set(i.product_id, { sku: i.sku, ok: false, error: String(r.json.error ?? `HTTP ${r.status}`) }); continue; }
    if (typeof r.json.batch_id === "string") batches.push(r.json.batch_id);
    for (const f of (r.json.failed as { product_id: string; sku: string; error?: string }[] | undefined) ?? []) rows.set(f.product_id, { sku: f.sku || rows.get(f.product_id)?.sku || "", ok: false, error: f.error });
  }
  // ปิดขาย: ตรวจและเปิดขายหลายรายการปิดขายไม่ได้ → หน้าตรวจสินค้าเดิม (ทีละตัว · เวอร์ชันล่าสุด)
  const deact = plan.items.filter((i) => i.deactivate && rows.get(i.product_id)?.ok !== false);
  if (deact.length) {
    const cur = await productState(sb, deact.map((i) => i.product_id));
    for (const i of deact) {
      const v = cur.get(i.product_id);
      if (!v) { rows.set(i.product_id, { sku: i.sku, ok: false, error: "ไม่พบสินค้า" }); continue; }
      const r = await call("product_review", "PATCH", { product_id: i.product_id, version: v.review_version, reason, patch: { is_active: false } });
      if (r.status !== 200) rows.set(i.product_id, { sku: i.sku, ok: false, error: String(r.json.error ?? `HTTP ${r.status}`) });
    }
  }
  const after = await productState(sb, ids);
  const items: ApplyItem[] = [];
  for (const i of plan.items) { const b0 = before.get(i.product_id), a0 = after.get(i.product_id); if (!b0 || !a0) continue; for (const f of ["price", "brand_id", "category_id", "track_serial", "is_active"] as const) if (b0[f] !== a0[f]) items.push({ sku: i.sku, name: b0.name, field: f, old: b0[f], new: a0[f] }); }
  const res = [...rows.values()], okN = res.filter((r) => r.ok).length;
  return {
    template: "product_bulk", ok: okN === res.length, partial: okN > 0 && okN < res.length, target_id: null, batch_id: batches[0] ?? null,
    snapshot: { reason, price_batches: batches, before: Object.fromEntries([...before].map(([k, v]) => [k, strip(v)])), after: Object.fromEntries([...after].map(([k, v]) => [k, strip(v)])) },
    rows_applied: okN, rows: res, items,
    message: okN === res.length ? `บันทึกข้อมูลสินค้า ${okN} รายการแล้ว${batches.length ? " (ราคาเข้าเป็นชุดราคา ย้อนได้)" : ""}` : `สำเร็จ ${okN} / ${res.length} รายการ — ดูเหตุผลรายตัว`,
    summary: { ok: okN, failed: res.length - okN, price_batches: batches, reason },
  };
}

// ═════════════════════ ย้อนการนำไปใช้ ═════════════════════
export type RevertOut = { ok: boolean; message: string; restored: number; conflicts: { sku: string; reason: string }[]; errors: { sku: string; error: string }[]; result: Record<string, unknown> };
export async function revertApply(sb: SupabaseClient, call: Caller, log: { template: string; target_id: string | null; snapshot: Record<string, unknown> | null }, reason: string): Promise<RevertOut> {
  const why = reason.trim();
  if (why.length < 3) throw new PosError("กรุณาระบุเหตุผลการย้อน (อย่างน้อย 3 ตัวอักษร)");
  const snap = log.snapshot;
  if (!snap) throw new PosError("รายการนี้ไม่มีข้อมูลก่อนนำไปใช้ — ย้อนอัตโนมัติไม่ได้", 409);
  if (log.template === "stock_count") throw new PosError("ผลนับย้อนอัตโนมัติไม่ได้ — แก้ผลนับใหม่ในชีต/หน้านับ (ก่อนส่งตรวจ) หรือให้หัวหน้าสั่งนับซ้ำ", 409);
  if (log.template === "campaign_sku") {
    const id = String(snap.campaign_id ?? log.target_id ?? "");
    const cur = await loadCampaign(sb, id);
    const applied = (snap.after as RefLite[]) ?? [], prev = (snap.before as RefLite[]) ?? [];
    if (!sameRefs(cur.refs, applied)) return { ok: false, message: "รายการสินค้าในแคมเปญถูกแก้ต่อหลังนำไปใช้ — ไม่ย้อนทับ (แก้ที่หน้าแคมเปญ)", restored: 0, conflicts: [{ sku: "*", reason: "changed_after_apply" }], errors: [], result: {} };
    if (cur.row.archived_at) throw new PosError("แคมเปญนี้ถูกเก็บถาวรแล้ว", 409);
    const r = await call("campaigns", "POST", campaignSaveBody(cur.row, prev.filter((x) => x.role === "eligible"), prev.filter((x) => x.role === "gift")));
    if (r.status !== 200) throw fail(r, "ย้อนแคมเปญไม่สำเร็จ");
    const drift = campaignFieldDiff(cur.row, (await loadCampaign(sb, id)).row);
    return { ok: true, message: `คืนรายการสินค้าเดิมของแคมเปญแล้ว (${prev.length} รายการ)${drift.length ? ` · ช่องที่เปลี่ยน: ${drift.join(", ")}` : ""}`, restored: prev.length, conflicts: [], errors: [], result: { version: r.json.version ?? null, drift, reason: why } };
  }
  if (log.template === "product_bulk") {
    const before = (snap.before ?? {}) as Record<string, PSnap>, after = (snap.after ?? {}) as Record<string, PSnap>;
    const conflicts: RevertOut["conflicts"] = [], errors: RevertOut["errors"] = [];
    let restored = 0;
    // ① ชุดราคา → ตัวย้อนชุดราคาเดิม (ตรวจสิทธิ์ราคา/แบรนด์ + ไม่ทับราคาที่ถูกแก้ต่อ)
    const priceOut: unknown[] = [];
    for (const bt of (snap.price_batches as string[] | undefined) ?? []) {
      const r = await call("pricing", "POST", { action: "revert_batch", batch_id: bt, reason: `ย้อนการนำชีตไปใช้: ${why}`.slice(0, 500) });
      if (r.status !== 200) errors.push({ sku: "price", error: String(r.json.error ?? `HTTP ${r.status}`) }); else priceOut.push(r.json);
    }
    // ② ฟิลด์อื่น → หน้าตรวจสินค้าเดิม (เฉพาะที่ยังเป็นค่าที่ชีตตั้งไว้)
    const ids = Object.keys(before);
    const cur = await productState(sb, ids);
    for (const id of ids) {
      const b0 = before[id], a0 = after[id], c0 = cur.get(id);
      if (!b0 || !a0 || !c0) continue;
      const patch: Record<string, unknown> = {};
      for (const f of ["brand_id", "category_id", "track_serial", "is_active", "serial_policy_confirmed", "kind_policy_confirmed"] as const) {
        if (b0[f] === a0[f]) continue;
        if (c0[f] !== a0[f]) { conflicts.push({ sku: b0.sku, reason: `${f} ถูกแก้ต่อแล้ว` }); continue; }
        patch[f] = b0[f];
      }
      if (!Object.keys(patch).length) continue;
      const r = await call("product_review", "PATCH", { product_id: id, version: c0.review_version, reason: `ย้อนการนำชีตไปใช้: ${why}`.slice(0, 2000), patch });
      if (r.status !== 200) errors.push({ sku: b0.sku, error: String(r.json.error ?? `HTTP ${r.status}`) }); else restored++;
    }
    return { ok: !errors.length, message: `ย้อนข้อมูลสินค้า ${restored} รายการ${priceOut.length ? ` · ย้อนชุดราคา ${priceOut.length} ชุด` : ""}${conflicts.length ? ` · ข้าม ${conflicts.length} ช่องที่ถูกแก้ต่อ` : ""}${errors.length ? ` · ไม่สำเร็จ ${errors.length}` : ""}`, restored, conflicts, errors, result: { price: priceOut, reason: why } };
  }
  if (log.template === "transfer_request") throw new PosError("คำขอโอนย้อนผ่านชีตไม่ได้ — ให้ต้นทางปฏิเสธ/ยกเลิกคำขอที่หน้าโอนย้าย", 409);
  throw new PosError("แม่แบบนี้ย้อนผ่านชีตไม่ได้", 400);
}
export type { CampaignPlanItem };
