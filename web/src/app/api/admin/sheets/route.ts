// =====================================================================
// /api/admin/sheets — ชีตงาน (Excel ในแอป) · 0145 app_sheets / app_sheet_events
//   GET  ?kind=list[&q=]              → ไฟล์ของฉัน + แชร์ให้ทีม + แชร์ให้ฉัน/กลุ่มของฉัน (ไม่มีเนื้อข้อมูล)
//   GET  ?id=<uuid>                   → ไฟล์เดียว (data + สิทธิ์ของฉัน + แชร์ให้ใคร)
//   GET  ?kind=events&id=<uuid>       → ประวัติของไฟล์
//   GET  ?kind=people&q=              → ค้นหาคน (คนในระบบ + ระบบกลาง SSO/Lark) สำหรับแชร์
//   GET  ?kind=groups                 → กลุ่ม (จากการเรียนรู้ guide_groups) สำหรับแชร์ทั้งกลุ่ม
//   GET  ?kind=presence               → ใครกำลังเปิดไฟล์ไหนอยู่ (เฉพาะไฟล์ที่ฉันเปิดได้ · จาก admin_presence)
//   POST (same-origin) {action:
//     "create"    title, data? | columns+rows? (v:2 = แถวเป็นอาร์เรย์), id?, source?, imported?   → {id, version}
//                 ตารางใหญ่แบ่งส่ง: "create_part" upload{key,part,parts} rows refs? (ทุกส่วนยกเว้นส่วนสุดท้าย) → "create" + upload (ส่วนสุดท้าย) ต่อทุกส่วนก่อนสร้าง
//                 จากตาราง (เปิดใน Excel ของแอป) + id จากหน้าเว็บ → คืน open (ข้อมูลเปิดหน้าแก้) + links (บิล/คนที่ผูก) + hash
//                 ให้หน้าเว็บประกอบชีตเองได้ตรงทุกไบต์ (hash ไม่ตรง = หน้าเว็บโหลดจากเซิร์ฟเวอร์) · ตัวคำขอ gzip ได้ (Content-Encoding)
//     "save"      id, version, data          → {version} · 409 {error, current:{version, updated_by_name, updated_at}} เมื่อมีคนบันทึกก่อน
//     "rename"    id, title                  (เจ้าของ)
//     "duplicate" id                         → สำเนาเป็นของฉัน
//     "delete"    id                         (เจ้าของ · ลบแบบกู้คืนได้)  · "restore" id
//     "share"     id, visibility, share_mode, shared_with[], shared_groups[]   (เจ้าของ + sheet.share) → audit_logs
//     "event"     id, kind: "applied"|"downloaded", detail   (applied ต้องมี sheet.apply) → audit_logs เมื่อ applied
//   สิทธิ์: sheet.use ทุกคำสั่ง · ไม่เขียนตารางสินค้า/ราคาเอง — "นำไปใช้กับระบบ" เรียกเส้นทางเดิม (/api/admin/pricing, /api/admin/costs) จากหน้าเว็บ
//   ── แม่แบบ (0148) ──
//   GET  ?kind=template_sources&template=  → แหล่งข้อมูลตั้งต้น (รอบนับ/แคมเปญ/แบรนด์) ตามสิทธิ์
//   POST "create_from_template"  template, prefill{mode,...}, title?, lang?  → สร้าง + ผูกแม่แบบในครั้งเดียว (เซิร์ฟเวอร์เติมข้อมูลเอง · ตรวจสิทธิ์/แบรนด์)
//        "sku_check"             id, skus[]  → SKU ที่ไม่พบในระบบ (ตรวจทานชีตแม่แบบ)
//   รายการ (?kind=list) ส่ง template ของแต่ละไฟล์ + templates = แม่แบบที่ฉันสร้างได้
//   ── ประวัติละเอียด + ย้อน (0147) — ส่วนต่างคำนวณที่เซิร์ฟเวอร์ทุกครั้งที่บันทึก (ตัวแก้ส่งข้อมูลเหมือนเดิม) ──
//   GET  ?kind=history&id=[&person=&sheet=&q=&from=&to=]  → เวอร์ชัน (ใคร/เมื่อไร/กี่ช่อง) + กิจกรรมอื่น + สิทธิ์   (sheet.history + แก้ไฟล์นี้ได้)
//   GET  ?kind=changes&id=&version=                      → รายช่องของเวอร์ชันนั้น เดิม → ใหม่ (+ ถูกแก้ต่อภายหลังไหม)
//   GET  ?kind=applies&id=  ·  ?kind=apply&id=&apply_id=   → การนำไปใช้กับระบบ + สถานะชุดในระบบ + ย้อนได้ไหม
//   POST "revert_cell"     id, change_id, mode: check|skip|force   (sheet.revert หรือเจ้าของไฟล์)
//        "revert_version"  id, version, mode                       → ย้อนการบันทึกครั้งนั้นทั้งครั้ง
//        "restore_version" id, version                             → กู้ทั้งไฟล์เป็นเวอร์ชันนั้น
//        "apply_reverted"  id, apply_id   (หลังหน้าเว็บเรียกเส้นทางย้อนเดิมของระบบสำเร็จ — เซิร์ฟเวอร์ตรวจสถานะชุดในระบบซ้ำ)
//   ทุกการย้อน = เวอร์ชันใหม่ (ไม่ลบอะไร) + audit_logs · ชนกัน (ช่องถูกแก้ต่อแล้ว) → 409 {conflicts} ให้เลือก บังคับ/ข้าม
//   ── เพดานจำนวนช่อง (0166 · lib/sheets/limits) ──
//   สร้าง/นำเข้า/บันทึก/ย้อน/ทำสำเนา เกินเพดาน → 413 {code:"cell_limit", cells, limit, kind, contact, msg} (ไฟล์ที่เกินอยู่แล้วแก้ต่อได้ถ้าไม่เพิ่มช่อง)
//   POST "set_limit" id, limit (จำนวนช่อง | null = ค่าเริ่ม)   (sheet.limit_manage) → audit_logs
// =====================================================================
import { withStaffPhotos } from "@/lib/server/person-photo";
import zlib from "node:zlib";
import { NextRequest, NextResponse } from "next/server";
import { withCompression } from "@/lib/server/with-compression";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadPriceTypes } from "@/lib/server/price-types";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { listPeople, personOf } from "@/lib/server/guide";
import { searchDirectory } from "@/lib/sso/central";
import { SheetDataError, sanitizeWorkbook, sheetFromTable, LIMITS } from "@/lib/sheets/model";
import { decodeTable, wbHash, type RefLinks } from "@/lib/sheets/table-payload";
import { resolveTableRefs, type RefStats } from "@/lib/server/sheet-table-refs";
import { readJsonBody } from "@/lib/server/read-body";
import { access, canHistory, canRevert } from "@/lib/sheets/access";
import { applyPatch, diffWorkbooks, revertCells, revertVersion, SNAPSHOT_EVERY, type AnyCell, type AnyWb, type Conflict, type RevertMode, type VersionReason, type WbPatch } from "@/lib/sheets/history";
import { newBinding, parseBinding, resolveTemplate, templatePartSheets, templateSheetWithRows, validateAgainstTemplate } from "@/lib/sheets/templates";
import { allowedTemplates, requireTemplate, templateRows, templateSources, type Who } from "@/lib/server/sheet-templates";
import { assertGenericApply, bindAtOpen, needsBinding } from "@/lib/server/sheet-source-policy";
import { internalCaller } from "@/lib/server/internal-route";
import { SheetLimitError, assertCellLimit, limitReply } from "@/lib/server/sheet-limits";
import { SHEET_HARD_CAP, cleanCellLimit, sheetCellLimit } from "@/lib/sheets/limits";
import { BLOCK_MIN_CELLS, commitBlocks, convertToBlocks, createBlockSheet, loadBlocks, type Storage } from "@/lib/server/sheet-blocks";
import { isMeta } from "@/lib/sheets/blocks";
import type { Workbook } from "@/lib/sheets/model";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => e instanceof SheetLimitError ? limitReply(e) : reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : e instanceof SheetDataError ? 400 : 503);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LIST = 2500;
const MAX_PARTS = 40;
const LIST_COLS = "id,title,owner_key,owner_name,source,visibility,share_mode,shared_with,shared_groups,cell_count,cell_limit,storage,version,created_at,updated_at,updated_by_name,template";

type Ctx = { key: string; name: string; email: string; actor: string | null; groups: string[]; who: Who; can: { share: boolean; apply: boolean; history: boolean; revert: boolean; revertDenied: boolean; priceRevert: boolean; costRevert: boolean; limitManage: boolean } };
type Row = { id: string; title: string; owner_key: string; owner_name: string | null; source: string | null; visibility: "private" | "team" | "people"; share_mode: "edit" | "view"; shared_with: string[]; shared_groups: string[]; cell_count: number; cell_limit?: number | null; storage?: Storage; version: number; created_at: string; updated_at: string; updated_by_name: string | null; template?: unknown; data?: unknown; deleted_at?: string | null; op_seq?: number };

async function ctx(req: NextRequest, sb: SupabaseClient): Promise<Ctx> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "sheet.use")) throw new PosError("ไม่มีสิทธิ์ใช้ชีตงาน", 403);
  const me = personOf(profile);
  if (!me) throw new PosError("ไม่พบตัวตนผู้ใช้", 401);
  const g = await sb.from("guide_group_members").select("group_id").eq("person_key", me.key);
  return {
    key: me.key, name: me.name, email: profile.email, actor: authz.employee_id ?? null, groups: (g.data ?? []).map((x) => x.group_id as string), who: { email: profile.email, authz },
    can: {
      share: hasPerm(profile.email, authz, "sheet.share"), apply: hasPerm(profile.email, authz, "sheet.apply"),
      history: hasPerm(profile.email, authz, "sheet.history"), revert: hasPerm(profile.email, authz, "sheet.revert"),
      // ห้ามรายคนชัดเจน → เจ้าของไฟล์ก็ย้อนไม่ได้
      revertDenied: !hasPerm(profile.email, authz, "sheet.revert") && authz.permission_overrides?.["sheet.revert"] === "deny",
      // สิทธิ์ของเส้นทางย้อนเดิมของระบบ (ตรงกับ /api/admin/pricing revert_batch และ /api/admin/costs revert)
      priceRevert: !!authz.employee_id && (hasPerm(profile.email, authz, "price.list") || hasPerm(profile.email, authz, "price.period")),
      costRevert: !!authz.employee_id && hasPerm(profile.email, authz, "report.cost") && hasPerm(profile.email, authz, "product.cost_manage"),
      limitManage: hasPerm(profile.email, authz, "sheet.limit_manage"),
    },
  };
}

async function load(sb: SupabaseClient, id: string, cols = `${LIST_COLS},data,deleted_at,op_seq`): Promise<Row> {
  if (!UUID.test(id)) throw new PosError("รหัสไฟล์ไม่ถูกต้อง");
  const r = await sb.from("app_sheets").select(cols).eq("id", id).maybeSingle();
  if (r.error) throw Error(r.error.message);
  if (!r.data) throw new PosError("ไม่พบไฟล์", 404);
  const row = r.data as unknown as Row;
  if (row.storage === "pending" && cols.includes("data")) throw new PosError("ไฟล์กำลังสร้าง — รอสักครู่แล้วลองใหม่", 409);
  // ไฟล์ใหญ่แบบก้อนแถว (0167): data = คุณสมบัติ → ประกอบช่องจากก้อน
  if (row.storage === "blocks" && "data" in row) row.data = await loadBlocks(sb, row.id, row.data);
  return row;
}
async function event(sb: SupabaseClient, c: Ctx, sheet_id: string, kind: string, detail?: unknown) {
  await sb.from("app_sheet_events").insert({ sheet_id, kind, actor_key: c.key, actor_name: c.name, detail: detail ?? null });
}
async function audit(sb: SupabaseClient, c: Ctx, action: string, r: { id: string; title: string }, before: unknown, after: unknown) {
  await sb.from("audit_logs").insert({ action, actor_id: c.actor, actor_name: c.name, ref_table: "app_sheets", ref_id: r.id, ref_no: r.title.slice(0, 80), before_data: before ?? null, after_data: after ?? null });
}

/** บันทึกข้อมูลใหม่ + เวอร์ชัน + รายช่องที่เปลี่ยน (ธุรกรรมเดียวใน pos_sheet_commit) · null = มีคนบันทึกก่อน */
async function commit(sb: SupabaseClient, c: Ctx, sheetId: string, expect: number, oldData: unknown, wb: unknown, cells: number, reason: VersionReason, detail: Record<string, unknown> | null, snapshot = false, storage: Storage = "inline"): Promise<{ version: number | null; noop?: boolean; cellsChanged: number }> {
  const old = asWb(oldData);
  const d = diffWorkbooks(old, wb as AnyWb);
  if (d.empty && reason === "save") return { version: expect, noop: true, cellsChanged: 0 };
  // ไฟล์ใหญ่ (0167): ก้อนแถว — เขียนเฉพาะก้อนที่เปลี่ยน · inline ที่โตเกินเกณฑ์ เปลี่ยนเป็นก้อนก่อน
  if (storage === "inline" && Math.max(cells, old.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0)) > BLOCK_MIN_CELLS) {
    if (!(await convertToBlocks(sb, sheetId, expect, old as unknown as Workbook))) return { version: null, cellsChanged: 0 };
    storage = "blocks";
  }
  if (storage === "blocks") {
    const r = await commitBlocks(sb, { sheetId, expect, wb: wb as Workbook, cells, patch: d.patch, changes: d.changes, cellsChanged: d.cellsChanged, byKey: c.key, byName: c.name, reason, detail: { ...(detail ?? {}), ...(d.bulk ? { bulk: true } : {}) } });
    return { version: r?.version ?? null, cellsChanged: d.cellsChanged };
  }
  const next = expect + 1;
  const patchBytes = JSON.stringify(d.patch).length, fullBytes = JSON.stringify(wb).length;
  const snap = snapshot || d.bulk || next % SNAPSHOT_EVERY === 0 || patchBytes > fullBytes / 2;
  const r = await sb.rpc("pos_sheet_commit", {
    p_sheet: sheetId, p_expect: expect, p_data: wb, p_cell_count: cells, p_by_key: c.key, p_by_name: c.name, p_reason: reason,
    p_detail: { ...(detail ?? {}), ...(d.bulk ? { bulk: true } : {}) }, p_snapshot: snap, p_patch: d.patch, p_changes: d.changes, p_cells_changed: d.cellsChanged,
  });
  if (r.error) throw Error(r.error.message);
  return { version: (r.data as number | null) ?? null, cellsChanged: d.cellsChanged };
}
const asWb = (x: unknown): AnyWb => { const w = (x && typeof x === "object" ? x : {}) as AnyWb; return Array.isArray(w.sheets) ? w : { ...w, sheets: [] }; };
/** สร้างข้อมูลเวอร์ชัน n: ภาพเต็มล่าสุดที่ ≤ n แล้วไล่ patch ต่อ */
async function reconstruct(sb: SupabaseClient, sheetId: string, n: number): Promise<AnyWb> {
  const snap = await sb.from("app_sheet_versions").select("version,data").eq("sheet_id", sheetId).lte("version", n).not("data", "is", null).order("version", { ascending: false }).limit(1).maybeSingle();
  if (snap.error) throw Error(snap.error.message);
  if (!snap.data) throw new PosError(`ไม่มีข้อมูลของเวอร์ชัน ${n} (ก่อนเริ่มเก็บประวัติ)`, 404);
  // ยุคก้อนแถว (0167): ทุกเวอร์ชันเก็บคุณสมบัติ → ประกอบจากก้อนล่าสุดที่ version ≤ n
  if (isMeta(snap.data.data)) {
    if (snap.data.version !== n) throw new PosError(`ประวัติเวอร์ชัน ${n} ขาดหาย — สร้างเวอร์ชันนี้ไม่ได้`, 409);
    return asWb(await loadBlocks(sb, sheetId, snap.data.data, n));
  }
  let wb = asWb(snap.data.data);
  if (snap.data.version === n) return wb;
  const ps = await sb.from("app_sheet_versions").select("version,patch").eq("sheet_id", sheetId).gt("version", snap.data.version).lte("version", n).order("version");
  if (ps.error) throw Error(ps.error.message);
  let at = snap.data.version as number;
  for (const p of ps.data ?? []) {
    if (p.version !== at + 1 || !p.patch) throw new PosError(`ประวัติเวอร์ชัน ${at + 1} ขาดหาย — สร้างเวอร์ชัน ${n} ไม่ได้`, 409);
    wb = applyPatch(wb, p.patch as WbPatch); at = p.version;
  }
  if (at !== n) throw new PosError(`ไม่พบเวอร์ชัน ${n}`, 404);
  return wb;
}
const conflictReply = (conflicts: Conflict[]) => reply({ error: `มี ${conflicts.length} รายการที่ถูกแก้ต่อหลังจากนั้น — เลือก "บังคับย้อน" หรือ "ข้ามรายการที่ชน"`, conflicts: conflicts.slice(0, 200), conflict_count: conflicts.length }, 409);
// ตัวอักษรพิเศษของตัวกรอง PostgREST (, ( ) * % : " \\) → "_" (ตรงอักขระใดก็ได้ 1 ตัว) เช่น ค้น "B2*3" ก็เจอสูตร =B2*3
const safeQ = (q: string) => q.trim().slice(0, 60).replace(/[,()*%\\:"]/g, "_");

/** บันทึกการนำไปใช้กับระบบ: ตรวจว่าเลขชุดเป็นของคนนี้จริง (สร้างไม่เกิน 30 นาที) แล้วดึง เดิม → ใหม่ ราย SKU จากตารางของระบบ */
async function logApply(sb: SupabaseClient, c: Ctx, row: Row, detail: Record<string, unknown>) {
  const template = detail.template === "price" || detail.template === "cost" ? detail.template : null;
  if (!template) return;
  let batch = UUID.test(String(detail.batch_id ?? "")) ? String(detail.batch_id) : null;
  let items: Record<string, unknown>[] = [], rows = Number(detail.changed ?? detail.list_changed ?? detail.rows ?? 0) || 0;
  const summary: Record<string, unknown> = { ...detail };
  if (batch) {
    const b = await sb.from(template === "price" ? "pos_price_batches" : "pos_cost_batches").select("id,created_by,created_at").eq("id", batch).maybeSingle();
    const ok = b.data && (!c.actor || b.data.created_by === c.actor) && Date.now() - new Date(b.data.created_at as string).getTime() < 30 * 60_000;
    if (!ok) { summary.unverified_batch = batch; batch = null; }
  }
  if (batch && template === "cost") {
    const r = await sb.from("pos_cost_changes").select("product_id,old_cost,new_cost,products(sku,name_th)").eq("batch_id", batch).limit(5000);
    items = (r.data ?? []).map((x) => { const p = (Array.isArray(x.products) ? x.products[0] : x.products) as { sku?: string; name_th?: string } | null; return { sku: p?.sku ?? x.product_id, name: p?.name_th ?? null, field: "cost", old: x.old_cost, new: x.new_cost }; });
    rows = items.length || rows;
  } else if (batch && template === "price") {
    const r = await sb.from("pos_price_events").select("kind,product_ids,before,after").eq("batch_id", batch).order("id").limit(5000);
    items = (r.data ?? []).map((e) => {
      const a = (e.after ?? {}) as Record<string, unknown>, bf = (e.before ?? {}) as Record<string, unknown>;
      return e.kind === "list_price" ? { sku: a.sku ?? null, field: "list_price", old: bf.price ?? null, new: a.price ?? null }
        : { sku: (e.product_ids as string[] | null)?.length ? `${(e.product_ids as string[]).length} SKU` : null, field: e.kind, old: null, new: a.name ?? a.value ?? null };
    });
    rows = Number(detail.list_changed ?? 0) + Number(detail.rules_created ?? 0) || items.length;
  }
  await sb.from("app_sheet_apply_log").insert({ sheet_id: row.id, template, batch_id: batch, sheet_version: row.version, sheet_name: typeof detail.sheet === "string" ? detail.sheet.slice(0, 100) : null, rows_applied: rows, items: items.length ? items : null, summary, by_key: c.key, by_name: c.name });
}
/** ไฟล์ที่ผูกแม่แบบ (0148 app_sheets.template) — บันทึกทั้งไฟล์ต้องไม่ทำให้โครงสร้างพัง หรือเพิ่มช่องผิดใหม่ (ผิดเดิมที่มีอยู่แล้วยังบันทึกได้) */
async function enforceTemplate(sb: SupabaseClient, row: Row, wb: Workbook) {
  const t0 = await sb.from("app_sheets").select("template").eq("id", row.id).maybeSingle();
  const bind = parseBinding(t0.data?.template), tpl = resolveTemplate(bind);
  if (!bind || !tpl) return;
  const now = validateAgainstTemplate(wb, tpl, bind);
  if (!now.structureOk) throw new PosError("ไฟล์นี้ผูกแม่แบบ — หัวตาราง/ชีตแม่แบบเปลี่ยนไม่ได้", 422);
  const before = new Set(validateAgainstTemplate(asWb(row.data) as unknown as Workbook, tpl, bind).issues.map((i) => `${i.cell}|${i.code}`));
  const fresh = now.issues.filter((i) => i.level === "error" && !before.has(`${i.cell}|${i.code}`));
  if (fresh.length) throw new PosError(`ค่าไม่ตรงแม่แบบ ${fresh.length} ช่อง เช่น ${fresh[0].cell}: ${fresh[0].msg.th}`, 422);
}
const cleanTitle = (t: unknown) => { const s = String(t ?? "").replace(/\s+/g, " ").trim().slice(0, 200); if (!s) throw new PosError("กรุณาตั้งชื่อไฟล์"); return s; };
const publicRow = (r: Row, c: Ctx) => ({ ...r, data: undefined, deleted_at: undefined, op_seq: undefined, mine: r.owner_key === c.key, access: access(c, r), shared_count: r.visibility === "people" ? (r.shared_with?.length ?? 0) + (r.shared_groups?.length ?? 0) : 0, limit: sheetCellLimit(r) });

/** สิทธิ์ต่อไฟล์ที่หน้าแก้ใช้ (GET ?id และตอนสร้างจากตาราง — สูตรเดียวกัน) */
const canOf = (c: Ctx, row: Row, acc: string) => ({ edit: acc === "edit", share: row.owner_key === c.key && c.can.share, rename: row.owner_key === c.key, delete: row.owner_key === c.key, apply: c.can.apply && acc === "edit", history: canHistory(c, row), revert: canRevert(c, row), limit_manage: c.can.limitManage });
/** ข้อมูลเริ่มต้นของโหมดแก้พร้อมกัน (= GET /ops?kind=state) — data กับ seq มาจากแถวเดียวกัน หน้าแก้จึงไม่ต้องโหลดทั้งไฟล์ซ้ำ */
const collabSeed = (c: Ctx, row: Row, acc: string) => ({ seq: Number(row.op_seq ?? 0), version: row.version, template: parseBinding(row.template), access: acc, can_ai: hasPerm(c.email, c.who.authz, "sheet.ai") });

export const GET = withCompression(getHandler);
async function getHandler(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    const sp = req.nextUrl.searchParams, kind = sp.get("kind"), id = sp.get("id");
    // ถามขนาน: ประเภทราคา (0150) · ตัวตน/สิทธิ์ · ตัวไฟล์ (เปิดไฟล์ = ไม่รอกันเป็นทอด ๆ — สิทธิ์ยังตรวจก่อนส่งข้อมูลเสมอ)
    const rowP = id && !kind && UUID.test(id) ? load(sb, id).then((r) => ({ r }), (e: unknown) => ({ e })) : null;
    const [, c] = await Promise.all([loadPriceTypes(sb), ctx(req, sb)]);
    if (kind === "people") {
      const q = (sp.get("q") ?? "").trim().slice(0, 80);
      if (q.length < 2) return reply({ items: [] });
      const t = q.toLowerCase();
      const [people, dir] = await Promise.all([listPeople(sb), searchDirectory(q, 20).catch(() => [])]);
      const items = new Map<string, { key: string; name: string; email: string | null; avatar: string | null; title: string | null; branch: string; in_app: boolean }>();
      for (const p of people) if (p.active && p.key !== c.key && `${p.name} ${p.key} ${p.branch} ${p.title ?? ""}`.toLowerCase().includes(t))
        items.set(p.key, { key: p.key, name: p.name, email: p.key.includes("@") ? p.key : null, avatar: p.avatar, title: p.title, branch: p.branch, in_app: true });
      for (const d of dir) {
        if (!d.email) continue;
        const key = d.email.toLowerCase(); if (key === c.key) continue;
        const cur = items.get(key);
        if (cur) { cur.avatar ||= d.avatar_url ?? null; cur.title ||= d.job_title ?? null; }
        else items.set(key, { key, name: d.name || key, email: d.email, avatar: d.avatar_url ?? null, title: d.job_title ?? null, branch: "", in_app: people.some((p) => p.key === key) });
      }
      return reply({ items: [...items.values()].slice(0, 30) });
    }
    if (kind === "template_sources") {
      const t = requireTemplate(c.who, sp.get("template"));
      return reply(await templateSources(sb, c.who, t));
    }
    if (kind === "groups") {
      const r = await sb.from("guide_groups").select("id,name").eq("active", true).order("name").limit(500);
      return reply({ groups: r.data ?? [] });
    }
    if (kind === "history" || kind === "changes" || kind === "applies" || kind === "apply") {
      const row = await load(sb, String(id), LIST_COLS);
      if (!canHistory(c, row)) throw new PosError(access(c, row) === "view" ? "ไฟล์นี้แชร์ให้ดูอย่างเดียว — ดูประวัติการแก้ไม่ได้" : "ไม่มีสิทธิ์ดูประวัติชีตงาน (sheet.history)", 403);
      const perms = { history: true, revert: canRevert(c, row), price_revert: c.can.priceRevert, cost_revert: c.can.costRevert };
      if (kind === "history") {
        let q = sb.from("app_sheet_versions").select("id,version,reason,detail,cells_changed,saved_by,saved_by_name,saved_at").eq("sheet_id", row.id).order("version", { ascending: false }).limit(500);
        const person = sp.get("person"), from = sp.get("from"), to = sp.get("to"), sheet = (sp.get("sheet") ?? "").slice(0, 100), text = safeQ(sp.get("q") ?? "");
        if (person) q = q.eq("saved_by", person);
        if (from && !Number.isNaN(Date.parse(from))) q = q.gte("saved_at", new Date(from).toISOString());
        if (to && !Number.isNaN(Date.parse(to))) q = q.lte("saved_at", new Date(to).toISOString());
        if (sheet || text) {
          let cq = sb.from("app_sheet_changes").select("version").eq("sheet_id", row.id).limit(2000);
          if (sheet) cq = cq.eq("sheet_name", sheet);
          if (text) cq = cq.or(["cell", "old_value", "new_value", "old_formula", "new_formula", "sheet_name"].map((f) => `${f}.ilike.*${text}*`).join(","));
          const cv = await cq;
          if (cv.error) throw Error(cv.error.message);
          q = q.in("version", [...new Set((cv.data ?? []).map((x) => x.version as number))].slice(0, 500).concat(-1));
        }
        const [vs, ev, sheets, ppl] = await Promise.all([
          q,
          sb.from("app_sheet_events").select("id,kind,actor_key,actor_name,detail,created_at").eq("sheet_id", row.id).neq("kind", "edited").order("created_at", { ascending: false }).limit(200),
          sb.from("app_sheet_changes").select("sheet_name").eq("sheet_id", row.id).not("sheet_name", "is", null).order("version", { ascending: false }).limit(1000),
          sb.from("app_sheet_versions").select("saved_by,saved_by_name").eq("sheet_id", row.id).order("version", { ascending: false }).limit(1000),
        ]);
        if (vs.error) throw Error(vs.error.message);
        const people = new Map<string, string>(); for (const p of ppl.data ?? []) if (p.saved_by && !people.has(p.saved_by)) people.set(p.saved_by, p.saved_by_name ?? p.saved_by);
        return reply({ versions: vs.data ?? [], events: ev.data ?? [], current_version: row.version, sheets: [...new Set((sheets.data ?? []).map((x) => x.sheet_name as string))], people: [...people].map(([key, name]) => ({ key, name })), can: perms, owner: row.owner_key === c.key });
      }
      if (kind === "changes") {
        const v = Number(sp.get("version"));
        if (!Number.isInteger(v)) throw new PosError("ระบุเวอร์ชัน");
        const r = await sb.from("app_sheet_changes").select("id,version,kind,sheet_name,cell,old_value,old_formula,new_value,new_formula,detail,by_name,at").eq("sheet_id", row.id).eq("version", v).order("id").limit(MAX_LIST);
        if (r.error) throw Error(r.error.message);
        const items = r.data ?? [];
        // ช่องที่ถูกแก้ต่อในเวอร์ชันหลัง ๆ → เตือนก่อนย้อน
        const cells = [...new Set(items.filter((x) => x.kind === "cell").map((x) => x.cell as string))];
        const later = new Map<string, { version: number; by_name: string | null }>();
        for (let i = 0; i < cells.length; i += 200) {
          const lr = await sb.from("app_sheet_changes").select("sheet_name,cell,version,by_name").eq("sheet_id", row.id).gt("version", v).in("cell", cells.slice(i, i + 200)).order("version", { ascending: false }).limit(2000);
          for (const x of lr.data ?? []) { const k = `${x.sheet_name}!${x.cell}`; if (!later.has(k)) later.set(k, { version: x.version as number, by_name: x.by_name as string | null }); }
        }
        return reply({ changes: items.map((x) => ({ ...x, changed_after: x.kind === "cell" ? later.get(`${x.sheet_name}!${x.cell}`) ?? null : null })), can: perms });
      }
      if (kind === "apply") {
        const r = await sb.from("app_sheet_apply_log").select("id,items").eq("sheet_id", row.id).eq("id", Number(sp.get("apply_id"))).maybeSingle();
        if (!r.data) throw new PosError("ไม่พบรายการ", 404);
        return reply({ items: r.data.items ?? [] });
      }
      const r = await sb.from("app_sheet_apply_log").select("id,template,batch_id,sheet_version,sheet_name,rows_applied,summary,by_key,by_name,at,reverted_by,reverted_by_name,reverted_at,revert_result,target_id,has_snapshot:snapshot->>campaign_id,snap_kind:snapshot->>reason").eq("sheet_id", row.id).order("at", { ascending: false }).limit(200);
      if (r.error) throw Error(r.error.message);
      const ids = (t: string) => (r.data ?? []).filter((x) => x.template === t && x.batch_id).map((x) => x.batch_id as string);
      const [pb, cb] = await Promise.all([
        ids("price").length ? sb.from("pos_price_batches").select("id,title,status,reverted_at,revert_result").in("id", ids("price")) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
        ids("cost").length ? sb.from("pos_cost_batches").select("id,title,status,reverted_at,revert_result").in("id", ids("cost")) : Promise.resolve({ data: [] as Record<string, unknown>[] }),
      ]);
      const sys = new Map<string, Record<string, unknown>>(); for (const b of [...(pb.data ?? []), ...(cb.data ?? [])]) sys.set(String(b.id), b);
      const applies = (r.data ?? []).map((x) => {
        // แม่แบบที่นำไปใช้ผ่านเซิร์ฟเวอร์ (0153): ย้อนด้วยค่าก่อนนำไปใช้ผ่านเส้นทางเดิม (/api/admin/sheets/apply revert) · ผลนับย้อนอัตโนมัติไม่ได้
        if (x.template === "stock_count" || x.template === "campaign_sku" || x.template === "product_bulk") {
          const { has_snapshot, snap_kind, ...rest } = x as typeof x & { has_snapshot?: unknown; snap_kind?: unknown };
          const snap = x.template === "campaign_sku" ? !!has_snapshot : x.template === "product_bulk" ? snap_kind != null : false;
          const why = x.reverted_at ? "already_reverted" : x.template === "stock_count" ? "count_no_revert" : !snap ? "no_batch" : !perms.revert ? "no_sheet_revert" : null;
          return { ...rest, batch: null, revertible: !why, not_revertible_reason: why, server: true };
        }
        const b = x.batch_id ? sys.get(x.batch_id as string) ?? null : null;
        const sysPerm = x.template === "price" ? c.can.priceRevert : c.can.costRevert;
        const why = !x.batch_id ? "no_batch" : !b ? "batch_missing" : b.status === "reverted" ? "already_reverted" : !perms.revert ? "no_sheet_revert" : !sysPerm ? "no_system_perm" : null;
        return { ...x, batch: b, revertible: !why, not_revertible_reason: why };
      });
      return reply({ applies, can: perms });
    }
    if (kind === "events") {
      const row = await load(sb, String(id), LIST_COLS);
      if (access(c, row) === "none") throw new PosError("ไม่มีสิทธิ์เปิดไฟล์นี้", 403);
      const r = await sb.from("app_sheet_events").select("id,kind,actor_key,actor_name,detail,created_at").eq("sheet_id", row.id).order("created_at", { ascending: false }).limit(200);
      return reply({ events: r.data ?? [] });
    }
    if (kind === "presence") {
      // ใครกำลังเปิดชีตไหนอยู่ (admin_presence path = /admin/sheets/<id>) — เฉพาะไฟล์ที่ฉันเปิดได้ · ชื่อ/รูป/เวลาเท่านั้น
      const pr = await sb.from("admin_presence").select("email,name,avatar_url,path,updated_at").like("path", "/admin/sheets/%")
        .neq("email", c.email).gte("updated_at", new Date(Date.now() - 2 * 60_000).toISOString()).order("updated_at", { ascending: false }).limit(200);
      if (pr.error) throw Error(pr.error.message);
      const byId = new Map<string, { key: string; name: string; avatar_url: string | null; at: string }[]>();
      for (const p of await withStaffPhotos(sb, pr.data ?? [])) {
        const sid = /^\/admin\/sheets\/([0-9a-f-]{36})(?:[/?#]|$)/i.exec(p.path)?.[1];
        if (!sid || !UUID.test(sid)) continue;
        const arr = byId.get(sid) ?? []; arr.push({ key: String(p.email).split("@")[0], name: p.name, avatar_url: p.avatar_url, at: p.updated_at }); byId.set(sid, arr);
      }
      if (!byId.size) return reply({ viewers: {} });
      const rows = await sb.from("app_sheets").select(LIST_COLS).in("id", [...byId.keys()]).is("deleted_at", null);
      if (rows.error) throw Error(rows.error.message);
      const viewers: Record<string, unknown> = {};
      for (const r of (rows.data ?? []) as unknown as Row[]) if (access(c, r) !== "none") viewers[r.id] = byId.get(r.id);
      return reply({ viewers });
    }
    if (id) {
      const pre = rowP ? await rowP : null;
      if (pre && "e" in pre) throw pre.e;
      const row = pre ? pre.r : await load(sb, id);
      if (row.deleted_at) throw new PosError("ไฟล์นี้ถูกลบแล้ว", 410);
      const acc = access(c, row);
      if (acc === "none") throw new PosError("ไม่มีสิทธิ์เปิดไฟล์นี้ — ขอให้เจ้าของแชร์ให้ก่อน", 403);
      // ชื่อคน/กลุ่มที่แชร์ให้ (เฉพาะเจ้าของเห็นรายชื่อ)
      let shared: { key: string; name: string }[] = [], groups: { id: string; name: string }[] = [];
      if (row.owner_key === c.key) {
        if (row.shared_with?.length) { const ppl = await listPeople(sb); const nm = new Map(ppl.map((p) => [p.key, p.name])); shared = row.shared_with.map((k) => ({ key: k, name: nm.get(k) ?? k })); }
        if (row.shared_groups?.length) { const g = await sb.from("guide_groups").select("id,name").in("id", row.shared_groups); groups = (g.data ?? []) as { id: string; name: string }[]; }
      }
      return reply({ sheet: { ...publicRow(row, c), data: row.data }, shared, groups, can: canOf(c, row, acc), collab: collabSeed(c, row, acc) });
    }
    // รายการ: ของฉัน · ทีม · แชร์ให้ฉัน · แชร์ให้กลุ่มของฉัน
    const base = () => sb.from("app_sheets").select(LIST_COLS).is("deleted_at", null).neq("storage", "pending").order("updated_at", { ascending: false }).limit(300);
    const qs = [base().eq("owner_key", c.key), base().eq("visibility", "team"), base().eq("visibility", "people").contains("shared_with", [c.key])];
    if (c.groups.length) qs.push(base().eq("visibility", "people").overlaps("shared_groups", c.groups));
    const res = await Promise.all(qs);
    for (const r of res) if (r.error) throw Error(r.error.message);
    const seen = new Map<string, Row>();
    for (const r of res) for (const x of (r.data ?? []) as unknown as Row[]) seen.set(x.id, x);
    let list = [...seen.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const q = (sp.get("q") ?? "").trim().toLowerCase();
    if (q) list = list.filter((x) => `${x.title} ${x.owner_name ?? ""} ${x.source ?? ""}`.toLowerCase().includes(q));
    return reply({ items: list.map((x) => publicRow(x, c)), me: c.key, can: c.can, templates: allowedTemplates(c.who), limits: LIMITS });
  } catch (e) { return fail(e); }
}

/** กุญแจการแบ่งส่ง {key, part, parts} */
function uploadOf(x: unknown): { key: string; part: number; parts: number } | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>, key = String(o.key ?? ""), part = Number(o.part), parts = Number(o.parts);
  // ส่วนละ ~6 MB · เพดานทางเทคนิคของชีตใช้ไม่เกินราว 10 ส่วน → รับไม่เกิน MAX_PARTS (กันหน่วยความจำเซิร์ฟเวอร์ตอนต่อส่วน)
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(key) || !Number.isInteger(part) || !Number.isInteger(parts) || parts < 1 || parts > MAX_PARTS || part < 0 || part >= parts) return null;
  return { key, part, parts };
}
/** อ่านส่วนก่อนหน้าทั้งหมด → ต่อหน้าส่วนสุดท้ายใน b (rows + refs) แล้วลบส่วนที่เก็บไว้ */
async function joinUpload(sb: SupabaseClient, owner: string, up: { key: string; parts: number }, b: Record<string, unknown>) {
  if (up.parts - 1 !== uploadOf(b.upload)?.part) throw new PosError("ส่วนสุดท้ายของข้อมูลไม่ถูกต้อง");
  const r = await sb.from("app_sheet_uploads").select("part,body").eq("owner_key", owner).eq("upload_key", up.key).order("part");
  if (r.error) throw Error(r.error.message);
  const got = r.data ?? [];
  if (got.length !== up.parts - 1 || got.some((x, i) => x.part !== i)) throw new PosError("ข้อมูลที่แบ่งส่งมาไม่ครบ — ลองใหม่", 409);
  const rows: unknown[] = [], refs: Record<string, unknown[]> = {};
  const addRefs = (src: unknown, n: number) => {
    const o = src && typeof src === "object" ? (src as Record<string, unknown>) : {};
    for (const k of new Set([...Object.keys(refs), ...Object.keys(o)])) {
      const arr = (refs[k] ??= new Array(rows.length).fill(null));
      const v = Array.isArray(o[k]) ? (o[k] as unknown[]) : [];
      for (let i = 0; i < n; i++) arr.push(v[i] ?? null);
    }
  };
  for (const x of got) {
    const hex = String(x.body).replace(/^\\x/, "");
    const j = JSON.parse(zlib.gunzipSync(Buffer.from(hex, "hex")).toString("utf8")) as { rows?: unknown[]; refs?: unknown };
    const pr = Array.isArray(j.rows) ? j.rows : [];
    addRefs(j.refs, pr.length); for (const row of pr) rows.push(row);
  }
  const last = Array.isArray(b.rows) ? (b.rows as unknown[]) : [];
  addRefs(b.refs, last.length); for (const row of last) rows.push(row);
  b.rows = rows;
  if (Object.keys(refs).length) b.refs = refs; else delete b.refs;
  await sb.from("app_sheet_uploads").delete().eq("owner_key", owner).eq("upload_key", up.key);
}

export const POST = withCompression(postHandler);
async function postHandler(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const sb = supabaseAdmin();
    // ขนาน: ประเภทราคาที่เพิ่มเอง (0150 → ตัวตรวจแม่แบบรู้จัก) · ตัวตน/สิทธิ์ · ตัวคำขอ (gzip ได้)
    const t0 = performance.now();
    const [, c, b] = await Promise.all([loadPriceTypes(sb), ctx(req, sb), readJsonBody(req)]);
    const now = new Date().toISOString();

    if (b.action === "create_part") {
      // ตารางใหญ่: เก็บส่วนที่ยังไม่ใช่ส่วนสุดท้าย (เจ้าของ + กุญแจการส่ง) — ส่วนสุดท้ายมากับ "create"
      const up = uploadOf(b.upload);
      if (!up || up.part >= up.parts - 1 || !Array.isArray(b.rows)) throw new PosError("ส่วนของข้อมูลไม่ถูกต้อง");
      const gz = zlib.gzipSync(JSON.stringify({ rows: b.rows, ...(b.refs && typeof b.refs === "object" ? { refs: b.refs } : {}) }));
      const ins = await sb.from("app_sheet_uploads").upsert({ owner_key: c.key, upload_key: up.key, part: up.part, body: `\\x${gz.toString("hex")}` }, { onConflict: "owner_key,upload_key,part" });
      if (ins.error) throw Error(ins.error.message);
      if (up.part === 0) await sb.from("app_sheet_uploads").delete().lt("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
      return reply({ ok: true, part: up.part });
    }

    if (b.action === "create") {
      // ส่วนสุดท้ายของตารางที่แบ่งส่ง → ต่อแถว/refs ของทุกส่วนตามลำดับ (ผลเท่ากับส่งก้อนเดียว)
      const up = uploadOf(b.upload);
      if (up && up.parts > 1) await joinUpload(sb, c.key, up, b);
      // จับเวลาแต่ละช่วง → Server-Timing (ดูใน DevTools ได้ว่าช้าตรงไหน)
      const tm: string[] = []; let tp = performance.now(); const mark = (n: string) => { const x = performance.now(); tm.push(`${n};dur=${(x - tp).toFixed(0)}`); tp = x; };
      tm.push(`auth;dur=${(tp - t0).toFixed(0)}`);
      const title = cleanTitle(b.title);
      const wantId = typeof b.id === "string" && UUID.test(b.id) ? b.id.toLowerCase() : null;
      let raw = b.data;
      let refStats: RefStats | null = null, links: RefLinks | null = null, fromTable = false;
      let tbl: ReturnType<typeof decodeTable> | null = null; // ที่มาของชีต (0159): ผูกคอลัมน์ที่แก้ได้หลังบันทึก
      // เพดานช่อง (0166): ไฟล์นำเข้า = ไฟล์ทั่วไปเสมอ · เปิดจากรายงานระบบ = ถึงเพดานทางเทคนิค (ตรวจละเอียดหลังทำความสะอาด)
      const limRow = { source: b.imported ? null : b.source ? String(b.source).slice(0, 300) : null, template: null, cell_limit: null };
      if (!raw && Array.isArray(b.columns) && Array.isArray(b.rows)) {
        // ตารางใหญ่เกินเพดานทางเทคนิคชัดเจน → ปฏิเสธก่อนประกอบชีต (กันหน่วยความจำ) · แถว×คอลัมน์ = ขอบบนของจำนวนช่อง
        const upper = ((b.rows as unknown[]).length + 1) * (b.columns as unknown[]).length;
        if (upper > SHEET_HARD_CAP * 2) assertCellLimit(limRow, upper);
      }
      if (!raw && Array.isArray(b.columns)) {
        const t = decodeTable(b);
        tbl = t;
        if (!t.cols.length) throw new PosError("ไม่มีคอลัมน์");
        const sheet = sheetFromTable(String(b.sheet_name ?? title).slice(0, 31), t.cols, t.rows, t.refs);
        mark("build");
        const r = await resolveTableRefs(sb, c.who, sheet, t.cols, t.refs).catch((e: unknown) => { console.error("[sheets:refs]", e instanceof Error ? e.message : e); return null; });
        if (r) { refStats = r.stats; links = r.links; }
        mark("refs");
        raw = { sheets: [sheet] };
        fromTable = true;
      }
      if (!raw) raw = { sheets: [{ name: "Sheet1", cells: {}, rows: 100, cols: 26 }] };
      const { wb, cells } = sanitizeWorkbook(raw);
      assertCellLimit(limRow, cells);
      mark("sanitize");
      const source = b.source ? String(b.source).slice(0, 300) : null;
      // ไฟล์ + เหตุการณ์ + เวอร์ชันแรก ในธุรกรรมเดียว (0158) — ข้อมูลทั้งไฟล์ส่งไปฐานข้อมูลครั้งเดียว
      const evDetail = { source: b.source ?? null, sheets: wb.sheets.length, cells, ...(Array.isArray(b.rows) ? { rows: (b.rows as unknown[]).length } : {}), ...(refStats && (refStats.bills || refStats.people) ? { refs: refStats } : {}) };
      // ไฟล์ใหญ่ (> 50,000 ช่อง · 0167) = เก็บเป็นก้อนแถว ส่งทีละชุด · ไม่งั้นแบบเดิม (ไฟล์ + เหตุการณ์ + เวอร์ชันแรก ในธุรกรรมเดียว · 0158)
      const ins = cells > BLOCK_MIN_CELLS
        ? { data: await createBlockSheet(sb, { id: wantId, title, ownerKey: c.key, ownerEmail: c.email || null, ownerName: c.name, source, wb, cells, eventKind: b.imported ? "imported" : "created", eventDetail: evDetail, reason: b.imported ? "import" : "create", versionDetail: { source: b.source ?? null } }), error: null }
        : await sb.rpc("pos_sheet_create", {
          p_id: wantId, p_title: title, p_owner_key: c.key, p_owner_email: c.email || null, p_owner_name: c.name, p_source: source,
          p_data: wb, p_cell_count: cells, p_event_kind: b.imported ? "imported" : "created",
          p_event_detail: evDetail, p_reason: b.imported ? "import" : "create", p_version_detail: { source: b.source ?? null },
        }).single();
      if (ins.error) throw ins.error.code === "23505" ? new PosError("มีไฟล์รหัสนี้อยู่แล้ว", 409) : Error(ins.error.message);
      mark("save");
      // ที่มาแบบ "แก้ได้บางคอลัมน์" (ยอดขาย + คอลัมน์เพิ่มเอง) → ผูกคอลัมน์ ↔ ฟิลด์ระบบ + เลขบิล ↔ บิลจริง (เฉพาะเมื่อมีคอลัมน์แบบนี้ · ไม่งั้นไม่ถามฐานข้อมูล)
      if (tbl && needsBinding(source, tbl.cols)) await bindAtOpen(sb, (ins.data as { id: string }).id, source, wb.sheets[0]?.name ?? "", tbl).catch((e: unknown) => console.error("[sheets:source]", e instanceof Error ? e.message : e));
      const saved = ins.data as { id: string; version: number; op_seq: number; created_at: string; updated_at: string };
      const out: Record<string, unknown> = { id: saved.id, version: saved.version, ...(refStats ? { refs: refStats } : {}) };
      // หน้าเว็บที่ประกอบชีตเองไว้แล้ว (เปิดหน้าแก้ทันที): ข้อมูลเปิดหน้าแก้ + การผูกบิล/คน + ลายนิ้วมือ — ไม่ต้องโหลดทั้งไฟล์กลับ
      if (fromTable && wantId && b.optimistic === true && links) {
        const row: Row = { id: saved.id, title, owner_key: c.key, owner_name: c.name, source, visibility: "private", share_mode: "edit", shared_with: [], shared_groups: [], cell_count: cells, version: saved.version, created_at: saved.created_at, updated_at: saved.updated_at, updated_by_name: c.name, template: null, op_seq: Number(saved.op_seq) };
        const acc = access(c, row);
        out.links = links; out.hash = wbHash(wb);
        out.open = { sheet: publicRow(row, c), shared: [], groups: [], can: canOf(c, row, acc), collab: collabSeed(c, row, acc) };
        mark("hash");
      }
      const res = reply(out);
      res.headers.set("Server-Timing", tm.join(", "));
      return res;
    }

    if (b.action === "create_from_template") {
      const t = requireTemplate(c.who, b.template);
      const lang = b.lang === "en" || b.lang === "zh" ? b.lang : "th";
      const prefill = b.prefill && typeof b.prefill === "object" ? (b.prefill as Record<string, unknown>) : { mode: "blank" };
      // รอบนับที่ยังไม่เริ่ม + ผู้ใช้ติ๊ก "เริ่มรอบนับ" → เส้นทางเดิม /api/pos/count-runs {start} (คุกกี้เดิม · ตรวจสิทธิ์นับ/สาขาเอง)
      const startRun = async (run_id: string, kind: "qty" | "sn" | null) => { const r = await internalCaller(req)("count_runs", "POST", { action: "start", run_id, kind }); if (r.status !== 200) throw new PosError(String(r.json.error ?? "เริ่มรอบนับไม่สำเร็จ"), r.status); };
      const { rows, title: auto, parts } = await templateRows(sb, c.who, t, prefill, lang, { startRun });
      const built = templateSheetWithRows(t, rows, lang);
      const { wb, cells } = sanitizeWorkbook({ sheets: [built.sheet, ...templatePartSheets(t, parts ?? {}, lang)] }); // แม่แบบหลายชีต (แผนค่าคอม) = ชีตเพิ่มล็อกหัวตาราง
      assertCellLimit({ source: null, template: { id: t.id }, cell_limit: null }, cells);
      const title = cleanTitle(b.title || `${auto ?? t[lang]} · ${lang === "th" ? "แม่แบบ" : lang === "zh" ? "模板" : "template"}`);
      const src = { run_id: typeof prefill.run_id === "string" ? prefill.run_id : undefined, campaign_id: typeof prefill.campaign_id === "string" ? prefill.campaign_id : undefined };
      const binding = newBinding(t, wb.sheets[0].name, src.run_id || src.campaign_id ? src : undefined);
      const detail = { template: t.id, prefill: String(prefill.mode ?? "blank"), rows: built.rows, truncated: built.truncated || undefined, run_id: prefill.run_id ?? undefined, campaign_id: prefill.campaign_id ?? undefined };
      const tsrc = b.source ? String(b.source).slice(0, 300) : "/admin/sheets";
      if (cells > BLOCK_MIN_CELLS) { // ไฟล์ใหญ่ = ก้อนแถว (0167)
        const big = await createBlockSheet(sb, { id: null, title, ownerKey: c.key, ownerEmail: c.email || null, ownerName: c.name, source: tsrc, wb, cells, eventKind: "created", eventDetail: detail, reason: "create", versionDetail: detail, template: binding });
        return reply({ id: big.id, version: big.version, rows: built.rows, truncated: built.truncated });
      }
      const ins = await sb.from("app_sheets").insert({ title, owner_key: c.key, owner_email: c.email || null, owner_name: c.name, data: wb, source: tsrc, cell_count: cells, updated_by: c.key, updated_by_name: c.name, template: binding }).select("id,version").single();
      if (ins.error) throw Error(ins.error.message);
      await event(sb, c, ins.data.id, "created", detail);
      await sb.from("app_sheet_versions").insert({ sheet_id: ins.data.id, version: ins.data.version, data: wb, reason: "create", detail, cells_changed: cells, saved_by: c.key, saved_by_name: c.name });
      return reply({ id: ins.data.id, version: ins.data.version, rows: built.rows, truncated: built.truncated });
    }

    // ข้อมูลทั้งไฟล์โหลดเฉพาะคำสั่งที่ใช้ (ไฟล์ใหญ่ประกอบจากก้อน — ไม่ทำโดยไม่จำเป็น)
    const needData = ["save", "duplicate", "revert_cell", "revert_version", "restore_version"].includes(String(b.action));
    const row = await load(sb, String(b.id ?? ""), needData ? undefined : `${LIST_COLS},deleted_at,op_seq`);
    const acc = access(c, row);
    if (acc === "none") throw new PosError("ไม่มีสิทธิ์ในไฟล์นี้", 403);
    const owner = row.owner_key === c.key;

    if (b.action === "restore") {
      if (!owner) throw new PosError("กู้คืนได้เฉพาะเจ้าของไฟล์", 403);
      await sb.from("app_sheets").update({ deleted_at: null }).eq("id", row.id);
      await event(sb, c, row.id, "restored");
      return reply({ ok: true });
    }
    if (row.deleted_at) throw new PosError("ไฟล์นี้ถูกลบแล้ว", 410);

    if (b.action === "save") {
      if (acc !== "edit") throw new PosError("ไฟล์นี้แชร์ให้ดูอย่างเดียว", 403);
      const ver = Number(b.version);
      if (!Number.isInteger(ver)) throw new PosError("ไม่มีเลขเวอร์ชัน");
      const { wb, cells } = sanitizeWorkbook(b.data);
      assertCellLimit(row, cells, row.cell_count);
      await enforceTemplate(sb, row, wb);
      // ส่วนต่างระดับช่อง (เดิม → ใหม่) คำนวณที่นี่ แล้วบันทึกพร้อมข้อมูลในธุรกรรมเดียว
      const up = row.version === ver ? await commit(sb, c, row.id, ver, row.data, wb, cells, "save", null, false, row.storage ?? "inline") : { version: null, cellsChanged: 0 };
      if (up.noop) return reply({ version: ver, saved_at: now });
      if (up.version == null) {
        const cur = await load(sb, row.id, "id,version,updated_by_name,updated_at");
        return reply({ error: `มีคนบันทึกไฟล์นี้ก่อน (${cur.updated_by_name ?? "?"}) — โหลดฉบับล่าสุดหรือบันทึกทับ`, current: { version: cur.version, updated_by_name: cur.updated_by_name, updated_at: cur.updated_at } }, 409);
      }
      // ประวัติ "แก้ไข": คนละไม่เกิน 1 ครั้ง / 10 นาที (บันทึกอัตโนมัติถี่มาก)
      const last = await sb.from("app_sheet_events").select("created_at").eq("sheet_id", row.id).eq("kind", "edited").eq("actor_key", c.key).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!last.data || Date.now() - new Date(last.data.created_at as string).getTime() > 10 * 60_000) await event(sb, c, row.id, "edited", { cells, sheets: wb.sheets.length });
      return reply({ version: up.version, saved_at: now });
    }
    if (b.action === "sku_check") {
      // ตรวจทานชีตแม่แบบ: SKU ไหนไม่มีในระบบ (คืนเฉพาะ SKU ที่ไม่พบ — ไม่ส่งข้อมูลสินค้า)
      const skus = Array.isArray(b.skus) ? [...new Set((b.skus as unknown[]).map((x) => String(x ?? "").trim()).filter((x) => x && x.length <= 80))].slice(0, 20_000) : [];
      // SKU ยาว/มีช่องว่าง → ตัวกรอง in() ยาวเกิน URL · อ่านรหัสสินค้าทั้งหมดทีละ 1,000 แล้วเทียบในหน่วยความจำ (ไม่สนตัวพิมพ์)
      const found = new Set<string>();
      if (skus.length) for (let f = 0; f < 200_000; f += 1000) {
        const r = await sb.from("products").select("sku").order("sku").range(f, f + 999);
        if (r.error) throw Error(r.error.message);
        for (const x of r.data ?? []) found.add(String(x.sku).toUpperCase());
        if ((r.data ?? []).length < 1000) break;
      }
      return reply({ unknown: skus.filter((x) => !found.has(x.toUpperCase())) });
    }
    if (b.action === "rename") {
      if (!owner) throw new PosError("เปลี่ยนชื่อได้เฉพาะเจ้าของไฟล์", 403);
      const title = cleanTitle(b.title);
      await sb.from("app_sheets").update({ title, updated_at: now }).eq("id", row.id);
      await event(sb, c, row.id, "renamed", { from: row.title, to: title });
      return reply({ ok: true, title });
    }
    if (b.action === "duplicate") {
      assertCellLimit({ source: row.source, template: null, cell_limit: null }, row.cell_count);
      const title = `${row.title} (สำเนา)`.slice(0, 200);
      if (row.cell_count > BLOCK_MIN_CELLS) { // ไฟล์ใหญ่ = ก้อนแถว (0167) — สำเนาจากข้อมูลที่ประกอบแล้ว
        const big = await createBlockSheet(sb, { id: null, title, ownerKey: c.key, ownerEmail: c.email || null, ownerName: c.name, source: row.source, wb: row.data as Workbook, cells: row.cell_count, eventKind: "duplicated", eventDetail: { from_id: row.id, from_title: row.title }, reason: "duplicate", versionDetail: { from_id: row.id, from_version: row.version } });
        return reply({ id: big.id });
      }
      const ins = await sb.from("app_sheets").insert({ title, owner_key: c.key, owner_email: c.email || null, owner_name: c.name, data: row.data, source: row.source, cell_count: row.cell_count, updated_by: c.key, updated_by_name: c.name }).select("id,version").single();
      if (ins.error) throw Error(ins.error.message);
      await event(sb, c, ins.data.id, "duplicated", { from_id: row.id, from_title: row.title });
      await sb.from("app_sheet_versions").insert({ sheet_id: ins.data.id, version: ins.data.version, data: row.data, reason: "duplicate", detail: { from_id: row.id, from_version: row.version }, cells_changed: row.cell_count, saved_by: c.key, saved_by_name: c.name });
      return reply({ id: ins.data.id });
    }
    if (b.action === "delete") {
      if (!owner) throw new PosError("ลบได้เฉพาะเจ้าของไฟล์", 403);
      await sb.from("app_sheets").update({ deleted_at: now }).eq("id", row.id);
      await event(sb, c, row.id, "deleted");
      return reply({ ok: true });
    }
    if (b.action === "share") {
      if (!owner) throw new PosError("แชร์ได้เฉพาะเจ้าของไฟล์", 403);
      if (!c.can.share) throw new PosError("ไม่มีสิทธิ์แชร์ชีตงาน (sheet.share)", 403);
      const visibility = ["private", "team", "people"].includes(String(b.visibility)) ? String(b.visibility) : "private";
      const share_mode = b.share_mode === "view" ? "view" : "edit";
      const shared_with = Array.isArray(b.shared_with) ? [...new Set((b.shared_with as unknown[]).map((x) => String(x).trim().toLowerCase()).filter((x) => x && x !== c.key && x.length <= 200 && (/^[^\s@]+@[^\s@]+$/.test(x) || /^emp:[0-9a-f-]{36}$/.test(x))))].slice(0, 300) : [];
      const shared_groups = Array.isArray(b.shared_groups) ? [...new Set((b.shared_groups as unknown[]).map(String).filter((x) => UUID.test(x)))].slice(0, 50) : [];
      const before = { visibility: row.visibility, share_mode: row.share_mode, shared_with: row.shared_with, shared_groups: row.shared_groups };
      const after = { visibility, share_mode, shared_with, shared_groups };
      const up = await sb.from("app_sheets").update(after).eq("id", row.id);
      if (up.error) throw Error(up.error.message);
      await event(sb, c, row.id, "shared", after);
      await audit(sb, c, "sheet_share", row, before, after);
      return reply({ ok: true });
    }
    if (b.action === "set_limit") {
      // ขยาย/ตั้งเพดานรายไฟล์ (ปลายทางของ "แจ้งผู้ดูแลเพื่อขยายเพดาน") — ไม่ต้องเป็นเจ้าของ/มีสิทธิ์แก้ไฟล์ แค่เปิดไฟล์ได้
      if (!c.can.limitManage) throw new PosError("ไม่มีสิทธิ์ขยายเพดานชีต (sheet.limit_manage)", 403);
      const v = cleanCellLimit(b.limit);
      if (v.error) throw new PosError(v.error);
      const before = { cell_limit: row.cell_limit ?? null, effective: sheetCellLimit(row) };
      const up = await sb.from("app_sheets").update({ cell_limit: v.value }).eq("id", row.id);
      if (up.error) throw Error(up.error.message);
      const after = { cell_limit: v.value, effective: sheetCellLimit({ ...row, cell_limit: v.value }), cells: row.cell_count };
      await event(sb, c, row.id, "edited", { cell_limit: v.value });
      await audit(sb, c, "sheet_limit", row, before, after);
      return reply({ ok: true, limit: after.effective, cell_limit: v.value });
    }
    if (b.action === "event") {
      const kind = String(b.kind);
      if (kind !== "applied" && kind !== "downloaded") throw new PosError("ประเภทประวัติไม่ถูกต้อง");
      if (kind === "applied" && (!c.can.apply || acc !== "edit")) throw new PosError("ไม่มีสิทธิ์นำชีตไปใช้กับระบบ (sheet.apply)", 403);
      if (kind === "applied") assertGenericApply(row, (b.detail as { template?: unknown } | null)?.template); // ภาพนิ่งนำไปใช้ไม่ได้ (lib/sheets/source-policy)
      const detail = b.detail && typeof b.detail === "object" ? (JSON.stringify(b.detail).length <= 20_000 ? b.detail : { truncated: true }) : null;
      await event(sb, c, row.id, kind, detail);
      if (kind === "applied") { await audit(sb, c, "sheet_apply", row, null, detail); if (detail) await logApply(sb, c, row, detail as Record<string, unknown>); }
      return reply({ ok: true });
    }
    // ── ย้อน / กู้คืน (ทุกครั้ง = เวอร์ชันใหม่) ─────────────────────────
    if (b.action === "revert_cell" || b.action === "revert_version" || b.action === "restore_version" || b.action === "apply_reverted") {
      if (!canRevert(c, row)) throw new PosError(acc === "view" ? "ไฟล์นี้แชร์ให้ดูอย่างเดียว — ย้อนการแก้ไม่ได้" : "ไม่มีสิทธิ์ย้อน/กู้คืนชีตงาน (sheet.revert)", 403);
      const mode: RevertMode = b.mode === "force" ? "force" : b.mode === "skip" ? "skip" : "check";
      if (b.action === "apply_reverted") {
        const a = await sb.from("app_sheet_apply_log").select("id,template,batch_id,reverted_at").eq("sheet_id", row.id).eq("id", Number(b.apply_id)).maybeSingle();
        if (!a.data || !a.data.batch_id) throw new PosError("ไม่พบรายการนำไปใช้ที่มีเลขชุด", 404);
        const t = a.data.template === "price" ? "pos_price_batches" : "pos_cost_batches";
        const bt = await sb.from(t).select("id,status,reverted_at,revert_result").eq("id", a.data.batch_id).maybeSingle();
        if (bt.data?.status !== "reverted") throw new PosError("ชุดนี้ในระบบยังไม่ถูกย้อน", 409);
        if (!a.data.reverted_at) {
          await sb.from("app_sheet_apply_log").update({ reverted_by: c.key, reverted_by_name: c.name, reverted_at: bt.data.reverted_at ?? now, revert_result: bt.data.revert_result ?? null }).eq("id", a.data.id);
          await audit(sb, c, "sheet_apply_revert", row, { apply_id: a.data.id, template: a.data.template, batch_id: a.data.batch_id }, bt.data.revert_result ?? null);
        }
        return reply({ ok: true });
      }
      if (acc !== "edit") throw new PosError("ไฟล์นี้แชร์ให้ดูอย่างเดียว", 403);
      const cur = asWb(row.data);
      let out: { wb: AnyWb; applied: number; conflicts: Conflict[] }, reason: VersionReason, detail: Record<string, unknown>, snap = false;
      if (b.action === "revert_cell") {
        const ch = await sb.from("app_sheet_changes").select("id,version,kind,sheet_name,cell,old_cell,new_cell").eq("sheet_id", row.id).eq("id", Number(b.change_id)).maybeSingle();
        if (!ch.data || ch.data.kind !== "cell") throw new PosError("ไม่พบรายการช่องนี้", 404);
        // ชีตถูกเปลี่ยนชื่อภายหลัง → ไล่ตามชื่อใหม่
        let sheetName = ch.data.sheet_name as string;
        const rn = await sb.from("app_sheet_changes").select("sheet_name,detail").eq("sheet_id", row.id).eq("kind", "sheet_rename").gt("version", ch.data.version).order("version").limit(500);
        for (const x of rn.data ?? []) if ((x.detail as { from?: string } | null)?.from === sheetName) sheetName = x.sheet_name as string;
        out = revertCells(cur, [{ sheet: sheetName, cell: ch.data.cell as string, expect: (ch.data.new_cell ?? null) as AnyCell | null, to: (ch.data.old_cell ?? null) as AnyCell | null }], mode);
        reason = "revert_cell"; detail = { from_version: ch.data.version, change_id: ch.data.id, sheet: ch.data.sheet_name, cell: ch.data.cell };
      } else {
        const n = Number(b.version);
        if (!Number.isInteger(n) || n < 1 || n > row.version) throw new PosError("เวอร์ชันไม่ถูกต้อง");
        if (b.action === "restore_version") {
          if (n === row.version) throw new PosError("เป็นเวอร์ชันปัจจุบันอยู่แล้ว");
          out = { wb: await reconstruct(sb, row.id, n), applied: 1, conflicts: [] };
          reason = "restore"; detail = { from_version: n, replaced_version: row.version }; snap = true;
        } else {
          const vr = await sb.from("app_sheet_versions").select("reason").eq("sheet_id", row.id).eq("version", n).maybeSingle();
          if (!vr.data || n < 2 || ["baseline", "create", "import", "duplicate"].includes(vr.data.reason as string)) throw new PosError("ย้อนครั้งนี้ไม่ได้ (เป็นจุดเริ่มต้นของไฟล์) — ใช้ \"กู้คืนเป็นเวอร์ชันนี้\" แทน");
          const [prev, ver] = await Promise.all([reconstruct(sb, row.id, n - 1), reconstruct(sb, row.id, n)]);
          out = revertVersion(cur, prev, ver, mode);
          reason = "revert_save"; detail = { from_version: n };
        }
      }
      if (out.conflicts.length && mode === "check") return conflictReply(out.conflicts);
      if (!out.applied) return reply({ ok: true, noop: true, version: row.version, skipped: out.conflicts.length });
      if (out.conflicts.length) detail[mode === "force" ? "forced" : "skipped"] = out.conflicts.slice(0, 100).map((x) => `${x.sheet}!${x.cell ?? ""}`);
      const { wb, cells } = sanitizeWorkbook(out.wb);
      assertCellLimit(row, cells, row.cell_count);
      const res = await commit(sb, c, row.id, row.version, row.data, wb, cells, reason, detail, snap, row.storage ?? "inline");
      if (res.version == null) throw new PosError("มีคนบันทึกไฟล์นี้พร้อมกัน — ลองอีกครั้ง", 409);
      await event(sb, c, row.id, "edited", { cells, sheets: wb.sheets.length, reason, from_version: detail.from_version });
      await audit(sb, c, reason === "restore" ? "sheet_restore" : reason === "revert_cell" ? "sheet_revert_cell" : "sheet_revert_save", row, { version: row.version }, { version: res.version, ...detail, cells_changed: res.cellsChanged, by: c.name });
      return reply({ ok: true, version: res.version, cells_changed: res.cellsChanged, skipped: mode === "skip" ? out.conflicts.length : 0, forced: mode === "force" ? out.conflicts.length : 0 });
    }
    throw new PosError("คำสั่งไม่ถูกต้อง");
  } catch (e) { return fail(e); }
}
