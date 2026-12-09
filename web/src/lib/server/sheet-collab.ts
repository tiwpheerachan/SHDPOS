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
import { diffWorkbooks, SNAPSHOT_EVERY, type AnyWb } from "@/lib/sheets/history";
import type { Workbook } from "@/lib/sheets/model";
import type { CollabConflict, Op } from "@/lib/sheets/collab-ops";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type CollabCtx = { key: string; name: string; email: string; avatar: string | null; actor: string | null; groups: string[]; templates: string[]; can: { history: boolean; revert: boolean; revertDenied: boolean; ai: boolean } };
export type CollabRow = SheetAccessRow & { id: string; title: string; version: number; op_seq: number; data?: unknown; template: unknown; deleted_at: string | null };
export const ROW_COLS = "id,title,owner_key,visibility,share_mode,shared_with,shared_groups,version,op_seq,template,deleted_at";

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
    key: me.key, name: me.name, email: profile.email, avatar: profile.avatar_url ?? null, actor: authz.employee_id ?? null, groups: (g.data ?? []).map((x) => x.group_id as string),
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
  return row;
}
export function needAccess(c: CollabCtx, row: CollabRow, want: "view" | "edit") {
  const a = access({ key: c.key, groups: c.groups, can: { history: c.can.history, revert: c.can.revert, revertDenied: c.can.revertDenied } }, row);
  if (a === "none") throw new PosError("ไม่มีสิทธิ์เปิดไฟล์นี้", 403);
  if (want === "edit" && a !== "edit") throw new PosError("ไฟล์นี้แชร์ให้ดูอย่างเดียว — แก้ไม่ได้", 403);
  return a;
}
export const asWorkbook = (x: unknown): Workbook => { const w = (x && typeof x === "object" ? x : {}) as Workbook; return Array.isArray(w.sheets) ? w : { ...w, sheets: [] }; };

/** บันทึก (เวอร์ชัน + รายช่อง + op-log) ในธุรกรรมเดียว · null = มีคนบันทึกก่อน (ผู้เรียกลองใหม่) · noop = ไม่มีอะไรเปลี่ยน */
export async function collabCommit(sb: SupabaseClient, a: {
  sheetId: string; expect: number; oldData: unknown; wb: Workbook; cells: number; byKey: string; byName: string;
  clientId: string; batchId: string; kind: "edit" | "structural" | "ai"; ops: Op[]; conflicts: CollabConflict[]; detail: Record<string, unknown>;
}): Promise<{ version: number; seq: number } | { noop: true } | null> {
  const d = diffWorkbooks(asWorkbook(a.oldData) as unknown as AnyWb, a.wb as unknown as AnyWb);
  if (d.empty) return { noop: true };
  const next = a.expect + 1;
  const snap = d.bulk || next % SNAPSHOT_EVERY === 0 || JSON.stringify(d.patch).length > JSON.stringify(a.wb).length / 2;
  const r = await sb.rpc("pos_sheet_collab_commit", {
    p_sheet: a.sheetId, p_expect: a.expect, p_data: a.wb, p_cell_count: a.cells, p_by_key: a.byKey, p_by_name: a.byName, p_reason: "save",
    p_detail: { ...a.detail, ...(d.bulk ? { bulk: true } : {}) }, p_snapshot: snap, p_patch: d.patch, p_changes: d.changes, p_cells_changed: d.cellsChanged,
    p_client: a.clientId, p_batch: a.batchId, p_kind: a.kind, p_ops: a.ops, p_conflicts: a.conflicts.length ? a.conflicts.slice(0, 200) : null,
  });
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
