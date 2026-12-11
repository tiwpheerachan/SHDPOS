// =====================================================================
// ชีตใหญ่แบบก้อนแถว (0167) — ฝั่งเซิร์ฟเวอร์: โหลด/ประกอบ · สร้างไฟล์ใหม่ · เปลี่ยน inline → blocks · บันทึกเฉพาะก้อนที่เปลี่ยน
//   ตรรกะล้วนอยู่ที่ lib/sheets/blocks (ทดสอบในหน่วยความจำ: scripts/test-sheet-blocks.ts)
//   ก้อนชุดใหญ่ (> STAGE_INLINE_MAX) ส่งเข้าที่พัก app_sheet_block_stage ทีละ ~3 MB แล้วฟังก์ชันฐานข้อมูลย้ายเข้าในธุรกรรมเดียวกับการบันทึก
//   ไม่มีคำสั่งไหนส่ง/เขียนข้อมูลทั้งไฟล์ในคำขอเดียว (ต่างจาก inline เดิม)
// =====================================================================
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PosError } from "@/lib/server/pos-context";
import { assemble, batchBlocks, blocksBytes, isMeta, planCommit, splitWorkbook, type BlkWb, type Block, type MetaWb } from "@/lib/sheets/blocks";
import type { ChangeRow, WbPatch } from "@/lib/sheets/history";
import type { Workbook } from "@/lib/sheets/model";

export { BLOCK_MIN_CELLS } from "@/lib/sheets/blocks";
export type Storage = "inline" | "blocks" | "pending";
/** ก้อนรวมเกินนี้ (ไบต์ JSON) → ส่งเข้าที่พักหลายคำขอ แทนส่งในคำขอบันทึก */
const STAGE_INLINE_MAX = 2 * 1024 * 1024;
const PAGE = 1000, GET_CHUNK = 40, PARALLEL = 4;

const token = () => randomUUID().replace(/-/g, "");

/** ส่งก้อนเข้าที่พัก (ทีละชุด ~3 MB · ทีละคำขอ — ไม่ถล่มฐานข้อมูล) */
async function stage(sb: SupabaseClient, sheetId: string, tk: string, blocks: Block[]) {
  for (const batch of batchBlocks(blocks)) {
    const r = await sb.from("app_sheet_block_stage").insert(batch.map((b) => ({ token: tk, sheet_id: sheetId, sheet_key: b.k, block_no: b.b, cells: b.cells })));
    if (r.error) { await sb.from("app_sheet_block_stage").delete().eq("token", tk); throw Error(r.error.message); }
  }
  // เก็บกวาดที่พักค้าง (คำขอที่ล้มกลางทาง) — นาน ๆ ครั้ง
  if (Math.random() < 0.05) await sb.from("app_sheet_block_stage").delete().lt("created_at", new Date(Date.now() - 24 * 3600_000).toISOString());
}

/** ประกอบข้อมูลของไฟล์ blocks (เวอร์ชันปัจจุบัน หรือ upto = เวอร์ชันย้อนหลัง) — ดัชนีก้อนก่อน แล้วดึงเนื้อขนานทีละชุด */
export async function loadBlocks(sb: SupabaseClient, sheetId: string, meta: unknown, upto: number | null = null): Promise<Workbook> {
  if (!isMeta(meta)) throw new PosError("ข้อมูลไฟล์ไม่ครบ (คุณสมบัติชีตหาย) — แจ้งผู้ดูแลระบบ", 500);
  const idx: { sheet_key: string; block_no: number; version: number }[] = [];
  for (let from = 0; ; from += PAGE) {
    const r = await sb.rpc("pos_sheet_block_index", { p_sheet: sheetId, p_upto: upto }).range(from, from + PAGE - 1);
    if (r.error) throw Error(r.error.message);
    const rows = (r.data ?? []) as typeof idx;
    idx.push(...rows);
    if (rows.length < PAGE) break;
  }
  const live = new Set(meta.sheets.map((s) => s._k));
  const want = idx.filter((x) => live.has(x.sheet_key));
  const chunks: (typeof want)[] = [];
  for (let i = 0; i < want.length; i += GET_CHUNK) chunks.push(want.slice(i, i + GET_CHUNK));
  const got: { sheet_key: string; block_no: number; cells: Record<string, Record<string, unknown>> }[][] = new Array(chunks.length);
  let next = 0;
  const worker = async () => {
    for (;;) {
      const i = next++; if (i >= chunks.length) return;
      const c = chunks[i];
      const r = await sb.rpc("pos_sheet_blocks_get", { p_sheet: sheetId, p_keys: c.map((x) => x.sheet_key), p_nos: c.map((x) => x.block_no), p_vers: c.map((x) => x.version) });
      if (r.error) throw Error(r.error.message);
      if ((r.data ?? []).length !== c.length) throw Error("block_read_incomplete");
      got[i] = r.data as (typeof got)[number];
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, chunks.length) }, worker));
  // ลำดับก้อนตามดัชนี (ชีต → เลขก้อน) = ลำดับช่องเหมือนเดิมทุกครั้ง
  return assemble(meta, got.flat()) as unknown as Workbook;
}

/** สร้างไฟล์ใหม่แบบ blocks: ไฟล์ pending + เวอร์ชันแรก → ก้อนเข้าที่พัก → เปิดใช้ (ล้ม = ลบไฟล์ทิ้ง ไม่ค้างครึ่ง ๆ) */
export async function createBlockSheet(sb: SupabaseClient, a: {
  id: string | null; title: string; ownerKey: string; ownerEmail: string | null; ownerName: string; source: string | null;
  wb: Workbook; cells: number; eventKind: string; eventDetail: unknown; reason: string; versionDetail: unknown; template?: unknown;
}): Promise<{ id: string; version: number; op_seq: number; created_at: string; updated_at: string }> {
  const sp = splitWorkbook(a.wb as unknown as BlkWb);
  const ins = await sb.rpc("pos_sheet_create_blocks", {
    p_id: a.id, p_title: a.title, p_owner_key: a.ownerKey, p_owner_email: a.ownerEmail, p_owner_name: a.ownerName, p_source: a.source,
    p_meta: sp.meta, p_cell_count: a.cells, p_block_rows: sp.rows, p_event_kind: a.eventKind, p_event_detail: a.eventDetail, p_reason: a.reason, p_version_detail: a.versionDetail,
  }).single();
  if (ins.error) throw ins.error.code === "23505" ? new PosError("มีไฟล์รหัสนี้อยู่แล้ว", 409) : Error(ins.error.message);
  const saved = ins.data as { id: string; version: number; op_seq: number; created_at: string; updated_at: string };
  try {
    if (a.template != null) { const t = await sb.from("app_sheets").update({ template: a.template }).eq("id", saved.id); if (t.error) throw Error(t.error.message); }
    const tk = token();
    await stage(sb, saved.id, tk, sp.blocks);
    const fin = await sb.rpc("pos_sheet_blocks_finish", { p_sheet: saved.id, p_token: tk });
    if (fin.error || fin.data !== true) throw Error(fin.error?.message ?? "block_finish_failed");
  } catch (e) {
    await sb.from("app_sheets").delete().eq("id", saved.id).eq("storage", "pending");
    throw e;
  }
  return saved;
}

/** ไฟล์ inline → blocks (ข้อมูลเวอร์ชัน expect เท่าเดิม · เวอร์ชันไม่เปลี่ยน) · false = มีคนบันทึกก่อน/เปลี่ยนไปแล้ว */
export async function convertToBlocks(sb: SupabaseClient, sheetId: string, expect: number, wb: Workbook): Promise<boolean> {
  const sp = splitWorkbook(wb as unknown as BlkWb);
  const tk = token();
  await stage(sb, sheetId, tk, sp.blocks);
  const r = await sb.rpc("pos_sheet_to_blocks", { p_sheet: sheetId, p_expect: expect, p_meta: sp.meta, p_token: tk, p_block_rows: sp.rows });
  if (r.error) { await sb.from("app_sheet_block_stage").delete().eq("token", tk); throw Error(r.error.message); }
  return r.data === true;
}

/** บันทึกไฟล์ blocks: คุณสมบัติใหม่ + เฉพาะก้อนที่มีช่องเปลี่ยน (+ op-log เมื่อมี client) · null = มีคนบันทึกก่อน (ผู้เรียกลองใหม่) */
export async function commitBlocks(sb: SupabaseClient, a: {
  sheetId: string; expect: number; wb: Workbook; cells: number; patch: WbPatch; changes: ChangeRow[]; cellsChanged: number; byKey: string; byName: string;
  reason: string; detail: Record<string, unknown>; collab?: { clientId: string; batchId: string; kind: string; ops: unknown; conflicts: unknown[] };
}): Promise<{ version: number; seq?: number } | null> {
  // คุณสมบัติ (กุญแจชีต) ของเวอร์ชัน expect — เวอร์ชันไม่ตรง = มีคนบันทึกก่อน
  const m = await sb.from("app_sheets").select("version,storage,data").eq("id", a.sheetId).maybeSingle();
  if (m.error) throw Error(m.error.message);
  if (!m.data || m.data.version !== a.expect || m.data.storage !== "blocks" || !isMeta(m.data.data)) return null;
  const plan = planCommit(m.data.data as MetaWb, a.wb as unknown as BlkWb, a.patch);
  let tk: string | null = null, inline: Block[] = plan.blocks;
  if (blocksBytes(plan.blocks) > STAGE_INLINE_MAX) { tk = token(); await stage(sb, a.sheetId, tk, plan.blocks); inline = []; }
  const r = await sb.rpc("pos_sheet_commit_blocks", {
    p_sheet: a.sheetId, p_expect: a.expect, p_meta: plan.meta, p_blocks: inline.map((b) => ({ k: b.k, b: b.b, cells: b.cells })), p_token: tk,
    p_cell_count: a.cells, p_by_key: a.byKey, p_by_name: a.byName, p_reason: a.reason, p_detail: a.detail, p_changes: a.changes, p_cells_changed: a.cellsChanged,
    p_client: a.collab?.clientId ?? null, p_batch: a.collab?.batchId ?? null, p_kind: a.collab?.kind ?? null, p_ops: a.collab?.ops ?? null,
    p_conflicts: a.collab && a.collab.conflicts.length ? a.collab.conflicts.slice(0, 200) : null,
  });
  if (r.error) { if (tk) await sb.from("app_sheet_block_stage").delete().eq("token", tk); throw Error(r.error.message); }
  return (r.data as { version: number; seq?: number } | null) ?? null;
}
