// =====================================================================
// /api/admin/sheets/ops — แก้ชีตพร้อมกันหลายคน (op-log) + เคอร์เซอร์คนอื่น · 0148 app_sheet_ops / app_sheet_cursors
//   GET  ?id=&kind=state                 → {data, seq, version, template, access}  (โหลดเริ่มต้น/โหลดใหม่เมื่อขาดช่วง)
//   GET  ?id=&kind=ops&since=<seq>       → {entries[], seq, version, resync?}      (ดึงการแก้ที่ยังไม่เห็น)
//   GET  ?id=&kind=validate              → ตรวจชีตแม่แบบที่เซิร์ฟเวอร์ (รวมตรวจว่า SKU มีจริง)
//   POST (same-origin) {action:
//     "ops"   id, client_id, batch_id, base_seq, ops[], source?:"ai", ai_action?   (ต้องแก้ไฟล์ได้ · source ai ต้องมี sheet.ai)
//             → เซิร์ฟเวอร์แปลงตำแหน่งผ่านการแก้หลัง base_seq · ช่องเดียวกัน = คนหลังชนะ + conflicts · ตรวจแม่แบบ (ปฏิเสธรายคำสั่ง)
//             → บันทึกเป็นเวอร์ชัน (ประวัติรายช่อง + ผู้แก้) + op-log ในธุรกรรมเดียว · ส่งซ้ำ batch_id เดิม = ไม่ใช้ซ้ำ (คืนผลเดิม)
//             ← {seq, version, entries (ทุกชุดหลัง base_seq รวมของตัวเอง), conflicts[], noop?}
//     "sync"  id, client_id, since, cursor?:{sheet, cell, range, editing}   (ดูอย่างเดียวก็ได้) ← {entries, seq, version, peers[]}
//     "leave" id, client_id
//     "bind_template" id, template: {id, sheet} | null   (เจ้าของไฟล์) — ผูก/เลิกผูกแม่แบบ (ต้องผ่านตรวจโครงสร้างก่อน)
//   ไม่ไว้ใจข้อมูลลูกข่าย: ทุกคำสั่งผ่าน sanitizeOp + กติกาแม่แบบ + ขีดจำกัดเดียวกับการบันทึกทั้งไฟล์ (sanitizeWorkbook)
//   เพดานจำนวนช่อง (0166 · lib/sheets/limits): คำสั่งที่ทำให้เกินเพดานของไฟล์ (และเพิ่มช่อง) → 413 {code:"cell_limit", …} ไม่บันทึก
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { withCompression } from "@/lib/server/with-compression";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadPriceTypes } from "@/lib/server/price-types";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { SheetDataError, sanitizeWorkbook } from "@/lib/sheets/model";
import { integrate, isStructural, sanitizeDelta, sanitizeOp, stableJson, type LogEntry, type Op } from "@/lib/sheets/collab-ops";
import { parseBinding, resolveTemplate, templateGuard, templateKeys, validateAgainstTemplate } from "@/lib/sheets/templates";
import { assertBind } from "@/lib/server/sheet-source-policy";
import { asWorkbook, cachedWb, collabCommit, collabCtx, loadRow, needAccess, peerColor, pingRealtime, rememberWb, wbCellCount, type CollabCtx } from "@/lib/server/sheet-collab";
import { BIG_SHEET } from "@/lib/sheets/history";
import { SheetLimitError, assertCellLimit, limitReply } from "@/lib/server/sheet-limits";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => e instanceof SheetLimitError ? limitReply(e) : reply({ error: e instanceof Error ? e.message : "ทำรายการไม่สำเร็จ" }, e instanceof PosError ? e.status : e instanceof SheetDataError ? 400 : 503);
const CLIENT = /^[A-Za-z0-9_-]{4,64}$/;
const MAX_OPS = 20_000, MAX_ENTRIES = 2000, CURSOR_TTL_MS = 30_000;

async function entriesSince(sb: SupabaseClient, sheetId: string, since: number, limit = MAX_ENTRIES): Promise<{ entries: LogEntry[]; truncated: boolean }> {
  const r = await sb.from("app_sheet_ops").select("seq,client_id,batch_id,kind,ops,version,by_name,conflicts,at").eq("sheet_id", sheetId).gt("seq", since).order("seq").limit(limit + 1);
  if (r.error) throw Error(r.error.message);
  const rows = r.data ?? [];
  return {
    truncated: rows.length > limit,
    entries: rows.slice(0, limit).map((x) => ({ seq: Number(x.seq), client_id: x.client_id, batch_id: x.batch_id, kind: x.kind, ops: x.ops as Op[], version: x.version, by_name: x.by_name, at: x.at, ...((x.conflicts as { resync?: boolean } | null)?.resync ? { resync: true } : {}) })),
  };
}
async function lastEditedEvent(sb: SupabaseClient, c: CollabCtx, sheetId: string, detail: Record<string, unknown>) {
  const last = await sb.from("app_sheet_events").select("created_at").eq("sheet_id", sheetId).eq("kind", "edited").eq("actor_key", c.key).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!last.data || Date.now() - new Date(last.data.created_at as string).getTime() > 10 * 60_000) await sb.from("app_sheet_events").insert({ sheet_id: sheetId, kind: "edited", actor_key: c.key, actor_name: c.name, detail });
}
async function peersOf(sb: SupabaseClient, sheetId: string, clientId: string) {
  const r = await sb.from("app_sheet_cursors").select("client_id,person_key,name,avatar_url,color,sheet_name,cell,range_ref,editing,updated_at").eq("sheet_id", sheetId).neq("client_id", clientId).gte("updated_at", new Date(Date.now() - CURSOR_TTL_MS).toISOString()).order("updated_at", { ascending: false }).limit(50);
  // ไม่ส่งอีเมลคนอื่น — ส่งคีย์ย่อ (ส่วนหน้า @) พอให้แยกคน/สีได้
  return (r.data ?? []).map((p) => ({ client_id: p.client_id, key: String(p.person_key).split("@")[0], name: p.name, avatar_url: p.avatar_url, color: p.color, sheet: p.sheet_name, cell: p.cell, range: p.range_ref, editing: p.editing, at: p.updated_at }));
}

export const GET = withCompression(getHandler);
async function getHandler(req: NextRequest) {
  try {
    const sb = supabaseAdmin();
    const sp = req.nextUrl.searchParams, kind = sp.get("kind") ?? "ops";
    // ขนาน: ประเภทราคา · ตัวตน · ตัวไฟล์ (สิทธิ์ตรวจก่อนส่งข้อมูลเสมอ)
    const [, c, row] = await Promise.all([loadPriceTypes(sb), collabCtx(req, sb), loadRow(sb, String(sp.get("id") ?? ""), kind === "state" || kind === "validate")]);
    const acc = needAccess(c, row, "view");
    if (kind === "state") return reply({ data: row.data, seq: Number(row.op_seq), version: row.version, template: parseBinding(row.template), access: acc, can_ai: c.can.ai });
    if (kind === "validate") {
      const b = parseBinding(row.template), t = resolveTemplate(b);
      if (!b || !t) return reply({ template: null, issues: [] });
      const wb = asWorkbook(row.data);
      const keys = templateKeys(wb, t, b), found = new Set<string>();
      for (let i = 0; i < keys.length; i += 500) {
        const r = await sb.from("products").select("sku").in("sku", keys.slice(i, i + 500));
        for (const x of r.data ?? []) found.add(String(x.sku));
      }
      return reply({ template: b, ...validateAgainstTemplate(wb, t, b, { skuExists: (s) => found.has(s) }) });
    }
    const since = Math.max(0, Math.floor(Number(sp.get("since")) || 0));
    const { entries, truncated } = await entriesSince(sb, row.id, since);
    return reply({ entries, seq: Number(row.op_seq), version: row.version, ...(truncated || since > Number(row.op_seq) ? { resync: true } : {}) });
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    if (Number(req.headers.get("content-length") ?? 0) > 6 * 1024 * 1024) throw new PosError("ข้อมูลใหญ่เกินไป — แบ่งส่งเป็นหลายครั้ง", 413);
    const sb = supabaseAdmin();
    await loadPriceTypes(sb); // ประเภทราคาที่เพิ่มเอง (0150) → ตัวตรวจแม่แบบรู้จัก
    const c = await collabCtx(req, sb);
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const id = String(b.id ?? ""), clientId = String(b.client_id ?? "");
    if (b.action !== "bind_template" && !CLIENT.test(clientId)) throw new PosError("client_id ไม่ถูกต้อง");

    if (b.action === "sync" || b.action === "leave") {
      const row = await loadRow(sb, id);
      needAccess(c, row, "view");
      if (b.action === "leave") { await sb.from("app_sheet_cursors").delete().eq("sheet_id", row.id).eq("client_id", clientId); return reply({ ok: true }); }
      const cur = (b.cursor && typeof b.cursor === "object" ? b.cursor : null) as Record<string, unknown> | null;
      const cell = typeof cur?.cell === "string" && /^[A-Z]{1,3}[1-9]\d{0,6}$/.test(cur.cell) ? cur.cell : null;
      const range = typeof cur?.range === "string" && /^[A-Z]{1,3}[1-9]\d{0,6}(:[A-Z]{1,3}[1-9]\d{0,6})?$/.test(cur.range) ? cur.range : null;
      await sb.from("app_sheet_cursors").upsert({
        sheet_id: row.id, client_id: clientId, person_key: c.key, name: c.name, avatar_url: c.avatar, color: peerColor(c.key),
        sheet_name: typeof cur?.sheet === "string" ? cur.sheet.slice(0, 100) : null, cell, range_ref: range, editing: cur?.editing === true && !!cell, updated_at: new Date().toISOString(),
      }, { onConflict: "sheet_id,client_id" });
      // เก็บกวาดเคอร์เซอร์ค้าง (แท็บปิดไม่ทันส่ง leave) — นาน ๆ ครั้ง
      if (Math.random() < 0.05) await sb.from("app_sheet_cursors").delete().lt("updated_at", new Date(Date.now() - 10 * 60_000).toISOString());
      const since = Math.max(0, Math.floor(Number(b.since) || 0));
      const [{ entries, truncated }, peers] = await Promise.all([entriesSince(sb, row.id, since), peersOf(sb, row.id, clientId)]);
      return reply({ entries, seq: Number(row.op_seq), version: row.version, peers, me: { color: peerColor(c.key) }, ...(truncated || since > Number(row.op_seq) ? { resync: true } : {}) });
    }

    if (b.action === "bind_template") {
      const row = await loadRow(sb, id, true);
      if (row.owner_key !== c.key) throw new PosError("ผูกแม่แบบได้เฉพาะเจ้าของไฟล์", 403);
      if (b.template == null) {
        await sb.from("app_sheets").update({ template: null }).eq("id", row.id);
        await sb.from("app_sheet_events").insert({ sheet_id: row.id, kind: "edited", actor_key: c.key, actor_name: c.name, detail: { template: null } });
        return reply({ ok: true, template: null });
      }
      const bind = parseBinding(b.template), t = resolveTemplate(bind);
      if (!bind || !t) throw new PosError("แม่แบบไม่ถูกต้อง");
      if (!c.templates.includes(t.id)) throw new PosError(`ไม่มีสิทธิ์ใช้แม่แบบ "${t.th}"`, 403);
      // ที่มาของชีต (lib/sheets/source-policy): ภาพนิ่งรายงานผูกแม่แบบไม่ได้ · เป้าหมาย (แคมเปญ/รอบนับ) ผูกได้ตอนเซิร์ฟเวอร์สร้างเท่านั้น
      const src = await sb.from("app_sheets").select("source").eq("id", row.id).maybeSingle();
      assertBind({ source: (src.data?.source as string | null) ?? null, template: row.template }, bind);
      const v = validateAgainstTemplate(asWorkbook(row.data), t, bind);
      if (!v.structureOk) return reply({ error: "หัวตารางไม่ตรงแม่แบบ — สร้างจากแม่แบบหรือแก้หัวตารางก่อนผูก", issues: v.issues.slice(0, 50) }, 422);
      await sb.from("app_sheets").update({ template: bind }).eq("id", row.id);
      await sb.from("app_sheet_events").insert({ sheet_id: row.id, kind: "edited", actor_key: c.key, actor_name: c.name, detail: { template: bind } });
      return reply({ ok: true, template: bind, issues: v.issues.slice(0, 200) });
    }

    if (b.action !== "ops") throw new PosError("คำสั่งไม่ถูกต้อง");
    const batchId = String(b.batch_id ?? "");
    if (!CLIENT.test(batchId)) throw new PosError("batch_id ไม่ถูกต้อง");
    const raw = Array.isArray(b.ops) ? b.ops : [];
    if (!raw.length) throw new PosError("ไม่มีคำสั่งแก้");
    if (raw.length > MAX_OPS) throw new PosError(`ส่งได้ครั้งละไม่เกิน ${MAX_OPS.toLocaleString()} คำสั่ง`, 413);
    const ops = raw.map(sanitizeOp).filter((x): x is Op => !!x);
    const ai = b.source === "ai";
    if (ai && !c.can.ai) throw new PosError("ไม่มีสิทธิ์ใช้ AI ช่วยทำในชีต (sheet.ai)", 403);
    const structural = ops.some(isStructural);
    if (structural && ops.length > 1) throw new PosError("คำสั่งโครงสร้างต้องส่งทีละคำสั่ง");
    const baseSeq = Math.max(0, Math.floor(Number(b.base_seq) || 0));
    const aiAction = typeof b.ai_action === "string" ? b.ai_action.slice(0, 60) : null;

    // จับเวลาแต่ละช่วง → Server-Timing (ดูใน DevTools ว่าช้าตรงไหน)
    const tm: string[] = []; let tp = performance.now(); const mark = (n: string) => { const x = performance.now(); tm.push(`${n};dur=${(x - tp).toFixed(0)}`); tp = x; };
    for (let attempt = 0; attempt < 5; attempt++) {
      // ชีตใหญ่ที่จำไว้ (เวอร์ชันตรง) = อ่านแค่หัวไฟล์ · ไม่งั้นอ่านข้อมูลทั้งไฟล์ในคำถามเดียวกัน (สอดคล้องกับเวอร์ชัน/seq เสมอ)
      let row = await loadRow(sb, id, false);
      let hit = cachedWb(row.id, row.version);
      if (!hit) row = await loadRow(sb, id, true);
      needAccess(c, row, "edit");
      mark(hit ? "load_cached" : "load");
      // ส่งซ้ำ (เครือข่ายหลุดหลังเซิร์ฟเวอร์บันทึกแล้ว) → คืนผลเดิม ไม่ใช้ซ้ำ
      const dup = await sb.from("app_sheet_ops").select("seq,version").eq("sheet_id", row.id).eq("client_id", clientId).eq("batch_id", batchId).maybeSingle();
      if (dup.data) { const s = await entriesSince(sb, row.id, Math.min(baseSeq, Number(dup.data.seq) - 1)); return reply({ seq: Number(dup.data.seq), version: dup.data.version, entries: s.entries, conflicts: [], duplicate: true, ...(s.truncated ? { resync: true } : {}) }); }
      if (baseSeq > Number(row.op_seq)) return reply({ error: "ข้อมูลในเครื่องไม่ตรงกับเซิร์ฟเวอร์ — โหลดใหม่", resync: true }, 409);
      const conc = await entriesSince(sb, row.id, baseSeq, 5000);
      if (conc.truncated) return reply({ error: "ออฟไลน์นานเกินไป — โหลดไฟล์ใหม่แล้วส่งการแก้อีกครั้ง", resync: true }, 409);
      const bind = parseBinding(row.template), tpl = resolveTemplate(bind);
      mark("dup_conc");
      const cur = hit ? hit.wb : asWorkbook(row.data);
      if (!hit) { const n = wbCellCount(cur); if (n > BIG_SHEET) hit = { version: row.version, wb: cur, cells: n, at: Date.now() }; }
      const r = integrate(cur, conc.entries, ops, tpl && bind ? templateGuard(tpl, bind) : undefined);
      if (!r.applied.length) return reply({ noop: true, seq: Number(row.op_seq), version: row.version, entries: conc.entries, conflicts: r.conflicts });
      // ชีตใหญ่: ทำความสะอาด/ตรวจเฉพาะช่องที่แก้ (ยืนยันผลเท่าทางเต็ม) · อื่น ๆ = ทางเต็มเหมือนเดิม
      const fast = hit ? sanitizeDelta(cur, r.wb, hit.cells, BIG_SHEET) : null;
      const { wb, cells } = fast ? { wb: r.wb, cells: fast.cells } : sanitizeWorkbook(r.wb);
      // เพดานช่องของไฟล์ (ไฟล์ที่เกินอยู่แล้ว = แก้ได้ถ้าไม่เพิ่มช่อง)
      assertCellLimit(row, cells, hit ? hit.cells : wbCellCount(cur));
      // ตัวทำความสะอาดเปลี่ยนข้อมูล (ไม่ควรเกิด) → ให้ทุกเครื่องโหลดใหม่ เพื่อให้ตรงกันแน่นอน
      const resync = fast ? false : stableJson(wb) !== stableJson(r.wb);
      mark(fast ? "integrate_fast" : "integrate");
      const res = await collabCommit(sb, {
        sheetId: row.id, expect: row.version, oldData: cur, wb, cells, byKey: c.key, byName: ai ? `AI ช่วย (โดย ${c.name})`.slice(0, 120) : c.name,
        clientId, batchId, kind: ai ? "ai" : structural ? "structural" : "edit", ops: r.applied, storage: row.storage,
        conflicts: r.conflicts, detail: { via: ai ? "ai" : "collab", client: clientId, ...(aiAction ? { ai_action: aiAction } : {}), ...(r.conflicts.length ? { conflicts: r.conflicts.length } : {}) },
      });
      if (res == null) continue; // มีคนบันทึกพร้อมกัน → ลองใหม่กับข้อมูลล่าสุด
      if ("noop" in res) return reply({ noop: true, seq: Number(row.op_seq), version: row.version, entries: conc.entries, conflicts: r.conflicts });
      rememberWb(row.id, res.version, wb, cells);
      mark("commit");
      if (resync) await sb.from("app_sheet_ops").update({ conflicts: { resync: true, items: r.conflicts.slice(0, 200) } }).eq("sheet_id", row.id).eq("seq", res.seq);
      void pingRealtime(row.id, res.seq);
      await lastEditedEvent(sb, c, row.id, { cells, sheets: wb.sheets.length, via: ai ? "ai" : "collab" });
      if (ai) await sb.from("audit_logs").insert({ action: "sheet_ai_apply", actor_id: c.actor, actor_name: c.name, ref_table: "app_sheets", ref_id: row.id, ref_no: row.title.slice(0, 80), before_data: { version: row.version }, after_data: { version: res.version, ai_action: aiAction, ops: r.applied.length } });
      const after = await entriesSince(sb, row.id, baseSeq);
      mark("after");
      const out = reply({ seq: res.seq, version: res.version, entries: after.entries, conflicts: r.conflicts, ...(resync || after.truncated ? { resync: true } : {}) });
      out.headers.set("Server-Timing", tm.join(", "));
      return out;
    }
    throw new PosError("มีคนแก้ไฟล์นี้พร้อมกันมาก — ลองอีกครั้ง", 409);
  } catch (e) { return fail(e); }
}
