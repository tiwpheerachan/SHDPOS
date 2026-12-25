// =====================================================================
// ฝั่งเซิร์ฟเวอร์ของการแก้ชีตพร้อมกัน + AI ช่วย — ตัวตน/สิทธิ์ · โหลดไฟล์ · บันทึกแบบมีเวอร์ชัน + op-log · แจ้งเตือนผ่าน Realtime (สัญญาณเปล่า)
//   ใช้โดย /api/admin/sheets/ops และ /api/admin/sheets/ai (ตรรกะสิทธิ์ตรงกับ /api/admin/sheets — lib/sheets/access)
//   Realtime: ส่งแค่ {seq} ไปช่อง "sheet-collab:<id>" ด้วย service key — ลูกข่ายได้ยินแล้วดึงข้อมูลจริงผ่าน API ที่ตรวจสิทธิ์ (ไม่ส่งข้อมูลชีตทาง Realtime)
// =====================================================================
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { PosError } from "@/lib/server/pos-context";
import { personOf } from "@/lib/server/guide";
import { allowedTemplates } from "@/lib/server/sheet-templates";
import { access, type SheetAccessRow } from "@/lib/sheets/access";
import { BIG_SHEET, diffWorkbooks, SNAPSHOT_EVERY, type AnyWb } from "@/lib/sheets/history";
import type { Workbook } from "@/lib/sheets/model";
import type { CollabConflict, Op } from "@/lib/sheets/collab-ops";
import { BLOCK_MIN_CELLS, commitBlocks, convertToBlocks, loadBlocks, type Storage } from "@/lib/server/sheet-blocks";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type CollabCtx = { key: string; name: string; email: string; avatar: string | null; actor: string | null; groups: string[]; templates: string[]; can: { history: boolean; revert: boolean; revertDenied: boolean; ai: boolean } };
export type CollabRow = SheetAccessRow & { id: string; title: string; version: number; op_seq: number; data?: unknown; template: unknown; deleted_at: string | null; source: string | null; cell_limit: number | null; cell_count: number; storage: Storage };
export const ROW_COLS = "id,title,owner_key,visibility,share_mode,shared_with,shared_groups,version,op_seq,template,deleted_at,source,cell_limit,cell_count,storage";

export async function collabCtx(req: NextRequest, sb: SupabaseClient): Promise<CollabCtx> {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "sheet.use")) throw new PosError("ไม่มีสิทธิ์ใช้ชีตงาน", 403);
  const me = personOf(profile);
  if (!me) throw new PosError("ไม่พบตัวตนผู้ใช้", 401);
  const g = await sb.from("guide_group_members").select("group_id").eq("person_key", me.key);
  const revert = hasPerm(profile.email, authz, "sheet.revert");
  return {
    key: me.key, name: me.name, email: profile.email, avatar: authz.photo_url || profile.avatar_url || null, actor: authz.employee_id ?? null, groups: (g.data ?? []).map((x) => x.group_id as string),
    templates: allowedTemplates({ email: profile.email, authz }),
    can: { history: hasPerm(profile.email, authz, "sheet.history"), revert, revertDenied: !revert && authz.permission_overrides?.["sheet.revert"] === "deny", ai: hasPerm(profile.email, authz, "sheet.ai") },
  };
}

export async function loadRow(sb: SupabaseClient, id: string, withData = false): Promise<CollabRow> {
  if (!UUID.test(id)) throw new PosError("รหัสไฟล์ไม่ถูกต้อง");
  const r = await sb.from("app_sheets").select(withData ? `${ROW_COLS},data` : ROW_COLS).eq("id", id).maybeSingle();
  if (r.error) throw Error(r.error.message);
  if (!r.data) throw new PosError("ไม่พบไฟล์", 404);
  const row = r.data as unknown as CollabRow;
  if (row.deleted_at) throw new PosError("ไฟล์นี้ถูกลบแล้ว", 410);
  if (row.storage === "pending") throw new PosError("ไฟล์กำลังสร้าง — รอสักครู่แล้วลองใหม่", 409);
  // ไฟล์ใหญ่แบบก้อนแถว (0167): data = คุณสมบัติ → ประกอบช่องจากก้อน (ผู้เรียกได้สมุดงานเต็มเหมือนเดิม)
  if (withData && row.storage === "blocks") row.data = await loadBlocks(sb, row.id, row.data);
  return row;
}
export function needAccess(c: CollabCtx, row: CollabRow, want: "view" | "edit") {
  const a = access({ key: c.key, groups: c.groups, can: { history: c.can.history, revert: c.can.revert, revertDenied: c.can.revertDenied } }, row);
  if (a === "none") throw new PosError("ไม่มีสิทธิ์เปิดไฟล์นี้", 403);
  if (want === "edit" && a !== "edit") throw new PosError("ไฟล์นี้แชร์ให้ดูอย่างเดียว — แก้ไม่ได้", 403);
  return a;
}
export const asWorkbook = (x: unknown): Workbook => { const w = (x && typeof x === "object" ? x : {}) as Workbook; return Array.isArray(w.sheets) ? w : { ...w, sheets: [] }; };

// ── ชีตใหญ่: จำสมุดงานที่แปลงแล้วในหน่วยความจำเซิร์ฟเวอร์ (ตามเลขเวอร์ชัน) — แก้ครั้งถัดไปไม่ต้องอ่านข้อมูลทั้งไฟล์จากฐานข้อมูลซ้ำ ──
//   เวอร์ชันเพิ่มทุกครั้งที่ข้อมูลเปลี่ยน (ทุกเส้นทางบันทึก) → เวอร์ชันตรง = ข้อมูลตรงกับฐานข้อมูล · ห้ามแก้อ็อบเจกต์ที่ได้จากที่นี่ (สร้างใหม่เสมอ)
//   จำเฉพาะไฟล์ใหญ่ (> BIG_SHEET ช่อง) · รวมไม่เกิน WB_CACHE_CELLS ช่อง · หมดอายุ 10 นาที
type CachedWb = { version: number; wb: Workbook; cells: number; at: number };
const WB_CACHE = new Map<string, CachedWb>();
const WB_CACHE_CELLS = 400_000, WB_CACHE_TTL = 10 * 60_000; // Render free มี RAM 512MB — จำได้ราว 1 ไฟล์ขนาด 300k ช่อง
export function cachedWb(id: string, version: number): CachedWb | null {
  const e = WB_CACHE.get(id);
  if (!e || e.version !== version || Date.now() - e.at > WB_CACHE_TTL) { if (e && e.version !== version) WB_CACHE.delete(id); return null; }
  WB_CACHE.delete(id); WB_CACHE.set(id, e); // ใช้ล่าสุดไว้ท้าย
  return e;
}
export function rememberWb(id: string, version: number, wb: Workbook, cells: number) {
  WB_CACHE.delete(id);
  if (cells <= BIG_SHEET || cells > WB_CACHE_CELLS) return;
  WB_CACHE.set(id, { version, wb, cells, at: Date.now() });
  let total = 0; for (const e of WB_CACHE.values()) total += e.cells;
  for (const [k, e] of WB_CACHE) { if (total <= WB_CACHE_CELLS) break; WB_CACHE.delete(k); total -= e.cells; }
}
export const wbCellCount = (wb: Workbook) => wb.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0);

/** บันทึก (เวอร์ชัน + รายช่อง + op-log) ในธุรกรรมเดียว · null = มีคนบันทึกก่อน (ผู้เรียกลองใหม่) · noop = ไม่มีอะไรเปลี่ยน */
export async function collabCommit(sb: SupabaseClient, a: {
  sheetId: string; expect: number; oldData: unknown; wb: Workbook; cells: number; byKey: string; byName: string;
  clientId: string; batchId: string; kind: "edit" | "structural" | "ai"; ops: Op[]; conflicts: CollabConflict[]; detail: Record<string, unknown>;
  /** app_sheets.storage ของแถวที่โหลด (0167) */ storage: Storage;
}): Promise<{ version: number; seq: number } | { noop: true } | null> {
  const d = diffWorkbooks(asWorkbook(a.oldData) as unknown as AnyWb, a.wb as unknown as AnyWb);
  if (d.empty) return { noop: true };
  // ไฟล์ใหญ่ (0167): เก็บเป็นก้อนแถว — แก้ = เขียนเฉพาะก้อนที่เปลี่ยน · ไฟล์ inline ที่โตเกินเกณฑ์ เปลี่ยนเป็นก้อนก่อน (ข้อมูลเวอร์ชันเดิม)
  let storage = a.storage;
  if (storage === "inline" && Math.max(a.cells, wbCellCount(asWorkbook(a.oldData))) > BLOCK_MIN_CELLS) {
    if (!(await convertToBlocks(sb, a.sheetId, a.expect, asWorkbook(a.oldData)))) return null; // มีคนบันทึกก่อน → ผู้เรียกโหลดใหม่
    storage = "blocks";
  }
  if (storage === "blocks") {
    const r = await commitBlocks(sb, {
      sheetId: a.sheetId, expect: a.expect, wb: a.wb, cells: a.cells, patch: d.patch, changes: d.changes, cellsChanged: d.cellsChanged, byKey: a.byKey, byName: a.byName,
      reason: "save", detail: { ...a.detail, ...(d.bulk ? { bulk: true } : {}) }, collab: { clientId: a.clientId, batchId: a.batchId, kind: a.kind, ops: a.ops, conflicts: a.conflicts },
    });
    return r ? { version: r.version, seq: Number(r.seq) } : null;
  }
  const next = a.expect + 1;
  // patch ยาวเกินครึ่งไฟล์ → เก็บภาพเต็ม · ทุกช่องยาว ≥ 8 อักขระใน JSON → patch สั้นกว่า 4×จำนวนช่อง ไม่มีทางเกินครึ่ง (ไม่ต้องแปลงทั้งไฟล์เป็นข้อความ)
  const pl = JSON.stringify(d.patch).length;
  const snap = d.bulk || next % SNAPSHOT_EVERY === 0 || (pl > a.cells * 4 && pl > JSON.stringify(a.wb).length / 2);
  // ชีตใหญ่ + ชีตเดิมครบลำดับเดิม → ส่งแค่ส่วนต่าง ให้ฐานข้อมูลประกอบข้อมูลใหม่เอง (0160) · อื่น ๆ ส่งทั้งไฟล์เหมือนเดิม
  const old = asWorkbook(a.oldData);
  const same = a.cells > BIG_SHEET && old.sheets.length === a.wb.sheets.length && a.wb.sheets.every((sh, i) => old.sheets[i].name === sh.name) && d.patch.s.every((p, i) => p.from === a.wb.sheets[i].name);
  const rest = {
    p_cell_count: a.cells, p_by_key: a.byKey, p_by_name: a.byName, p_reason: "save",
    p_detail: { ...a.detail, ...(d.bulk ? { bulk: true } : {}) }, p_snapshot: snap, p_patch: d.patch, p_changes: d.changes, p_cells_changed: d.cellsChanged,
    p_client: a.clientId, p_batch: a.batchId, p_kind: a.kind, p_ops: a.ops, p_conflicts: a.conflicts.length ? a.conflicts.slice(0, 200) : null,
  };
  const r = same
    ? await sb.rpc("pos_sheet_collab_commit_patch", {
      p_sheet: a.sheetId, p_expect: a.expect, ...rest, p_wb: d.patch.wb ?? null,
      p_sheets: d.patch.s.map((p, i) => (p.cells || p.meta ? { i, set: Object.fromEntries(Object.entries(p.cells ?? {}).filter(([, v]) => v != null)), del: Object.entries(p.cells ?? {}).filter(([, v]) => v == null).map(([k]) => k), ...(p.meta ? { meta: p.meta } : {}) } : null)).filter(Boolean),
    })
    : await sb.rpc("pos_sheet_collab_commit", { p_sheet: a.sheetId, p_expect: a.expect, p_data: a.wb, ...rest });
  if (r.error) throw Error(r.error.message);
  return (r.data as { version: number; seq: number } | null) ?? null;
}

/** สัญญาณ "มีการแก้ใหม่" ผ่าน Supabase Realtime (ไม่มีข้อมูลชีต) — ล้ม = ไม่เป็นไร ลูกข่ายยังดึงตามรอบปกติ */
export async function pingRealtime(sheetId: string, seq: number) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 1500);
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, { method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}` }, body: JSON.stringify({ messages: [{ topic: collabTopic(sheetId), event: "ops", payload: { seq } }] }) });
  } catch { /* ไม่เป็นไร */ } finally { clearTimeout(t); }
}
export const collabTopic = (sheetId: string) => `sheet-collab:${sheetId}`;

/** สีประจำคน (คงที่ตามคีย์) — โทนเดียวกับรูปย่อใน online-presence */
export const PEER_COLORS = ["#5B8DEF", "#9B6EE8", "#E8789B", "#3FB27F", "#F0A23B", "#34A9C8", "#7C83FD", "#D9795F"];
export const peerColor = (key: string) => PEER_COLORS[[...key].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % PEER_COLORS.length];
