"use client";
// =====================================================================
// ตัวช่วยฝั่งหน้าเว็บสำหรับ "เปิดใน Excel ของแอป" — เรียกได้จากทุกหน้าที่มีตาราง/ปุ่มดาวน์โหลด Excel
//   await openTableInSheet({ title, source, payload }, { navigate })   ← payload จาก tableFromExcel (lib/export — ค่าเดียวกับไฟล์ดาวน์โหลด)
//   await openInSheet({ title: "ยอดขายรายสาขา", source: "/admin/sales", columns: [{ key, label }], rows })   (แบบเดิม — แปลงผ่านทางเดียวกัน)
//   ทางเร็ว (เปิดหน้าแก้ทันที):
//     1) ประกอบชีตในเครื่องด้วย decodeTable → sheetFromTable (ฟังก์ชันเดียวกับเซิร์ฟเวอร์) + รหัสไฟล์ใหม่ (crypto.randomUUID)
//     2) ส่งสร้างไฟล์ (gzip) แล้วพาไป /admin/sheets/<id> ทันที — หน้าแก้แสดงข้อมูลจากเครื่อง "กำลังบันทึก…" (ยังแก้ไม่ได้)
//     3) เซิร์ฟเวอร์ตอบ links (บิล/คนที่ผูกได้) + hash → applyRefLinks + sanitizeWorkbook ในเครื่อง → hash ตรง = ใช้ชีตในเครื่องเลย
//        (ไม่ต้องโหลดทั้งไฟล์กลับ) · ไม่ตรง/ผิดพลาด = โหลดจากเซิร์ฟเวอร์ตามปกติ · บันทึกไม่สำเร็จ = หน้าแก้มีปุ่ม "ลองอีกครั้ง"
//   ต้องมีสิทธิ์ sheet.use (เช็กด้วย canUseSheets(employee) ก่อนแสดงปุ่ม · เซิร์ฟเวอร์ตรวจซ้ำ)
//   เพดานช่องตามที่มา (lib/sheets/limits: ไฟล์ทั่วไป 200,000 · รายงานระบบถึงเพดานทางเทคนิค) — เกิน = ผู้เรียกถามก่อน · result.truncated
//   ตารางใหญ่แบ่งส่งหลายคำขอ (splitTablePayload) · เซิร์ฟเวอร์ตรวจเพดานซ้ำ (413 code:"cell_limit")
// =====================================================================
import { can } from "@/lib/permissions";
import type { Employee } from "@/lib/types";
import type { SheetHint, TableRef } from "@/lib/sheets/table-types";
import { sanitizeWorkbook, sheetFromTable, type Workbook } from "@/lib/sheets/model";
import { applyRefLinks, decodeTable, splitTablePayload, wbHash, type RefLinks, type TablePayload } from "@/lib/sheets/table-payload";
import { tableFromExcel, type ExcelCol } from "@/lib/export";
import { sheetCellLimit } from "@/lib/sheets/limits";

export type SheetColumn = { key: string; label: string; /** ชนิดคอลัมน์ (เลขบิล/คน/วันที่/เงิน…) — ไม่ใส่ = ระบบเดาจากหัวคอลัมน์ */ type?: SheetHint };
export type OpenInSheetInput = {
  title: string;
  /** หน้าที่เปิดมา (เช่น "/admin/sales") — แสดงในรายการไฟล์ */
  source?: string;
  columns: SheetColumn[];
  rows: Record<string, unknown>[];
  /** ชื่อแท็บชีต (ค่าเริ่มต้น = title) */
  sheetName?: string;
  /** ข้อมูลอ้างอิงต่อแถวของคอลัมน์ (บิล/คน) — refs[key][i] ตรงกับ rows[i] · เซิร์ฟเวอร์ตรวจสิทธิ์แล้วผูกให้ */
  refs?: Record<string, (TableRef | null | undefined)[]>;
};
export type OpenInSheetOptions = {
  /** เปิดแท็บใหม่แทนการเปลี่ยนหน้า (รอบันทึกเสร็จก่อน) */
  newTab?: boolean;
  /** ใช้ router.push ของ Next (ไม่โหลดหน้าใหม่ทั้งหน้า) */
  navigate?: (href: string) => void;
};
export type TableOpenInput = { title: string; source?: string; sheetName?: string; payload: TablePayload; total: number };

export const canUseSheets = (employee: Employee | null) => can(employee, "sheet.use");

// ── ไฟล์ที่กำลังบันทึก (หน้าแก้อ่านจากที่นี่เพื่อแสดงทันที) ──
/** ข้อมูลเปิดหน้าแก้ (รูปเดียวกับ GET /api/admin/sheets?id=) */
export type OpenData = { sheet: Record<string, unknown> & { data?: unknown }; shared: { key: string; name: string }[]; groups: { id: string; name: string }[]; can: Record<string, boolean>; collab?: CollabSeed };
export type CollabSeed = { seq: number; version: number; template: unknown; access: "view" | "edit"; can_ai: boolean };
export type PendingResult = { id: string; version: number; open: OpenData | null };
export type PendingSheet = {
  id: string; title: string; rows: number; total: number; startedAt: number;
  /** ชีตที่ประกอบในเครื่อง (ก่อนผูกบิล/คน) — null = ยังประกอบไม่เสร็จ (รอ localReady) */
  local: Workbook | null;
  localReady: Promise<Workbook>;
  status: "saving" | "saved" | "error"; error?: string;
  promise: Promise<PendingResult>;
  retry: () => Promise<PendingResult>;
};
const pending = new Map<string, PendingSheet>();
export const pendingSheet = (id: string) => pending.get(id) ?? null;
export const forgetPendingSheet = (id: string) => { pending.delete(id); };

async function gzipJson(s: string): Promise<{ body: BodyInit; gz: boolean }> {
  // ตารางใหญ่ (≥16 KB) → gzip ก่อนส่ง (เบราว์เซอร์ที่ไม่มี CompressionStream = ส่งตามเดิม)
  if (s.length < 16_384 || typeof CompressionStream === "undefined") return { body: s, gz: false };
  try {
    const buf = await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    return { body: buf, gz: true };
  } catch { return { body: s, gz: false }; }
}

async function postOnce(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { body: data, gz } = await gzipJson(JSON.stringify(body));
  const res = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json", ...(gz ? { "Content-Encoding": "gzip" } : {}) }, body: data });
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw Object.assign(new Error((j.error as string) || `เปิดใน Excel ของแอปไม่สำเร็จ (${res.status})`), { status: res.status, ...(j.code === "cell_limit" ? { limit: j } : {}) });
  return j;
}
const uploadKey = () => newUuid() ?? `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
/** สร้างไฟล์ — ตารางใหญ่แบ่งส่งทีละส่วน (create_part) แล้วส่วนสุดท้ายสร้างชีตจากทุกส่วน (ไม่จำกัดจำนวนช่อง · ไม่ติดเพดานขนาดคำขอ) */
async function postCreate(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (body.v !== 2 || !Array.isArray(body.rows)) return postOnce(body);
  const parts = splitTablePayload({ v: 2, columns: body.columns as TablePayload["columns"], rows: body.rows as TablePayload["rows"], ...(body.refs ? { refs: body.refs as TablePayload["refs"] } : {}) });
  if (parts.length === 1) return postOnce(body);
  const key = uploadKey();
  for (let i = 0; i < parts.length - 1; i++) await postOnce({ action: "create_part", upload: { key, part: i, parts: parts.length }, rows: parts[i].payload.rows, ...(parts[i].payload.refs ? { refs: parts[i].payload.refs } : {}) });
  const last = parts[parts.length - 1].payload;
  const { refs: _r, ...rest } = body; void _r;
  return postOnce({ ...rest, rows: last.rows, ...(last.refs ? { refs: last.refs } : {}), upload: { key, part: parts.length - 1, parts: parts.length } });
}

const mark = (n: string) => { try { performance.mark(n); } catch { /* ไม่มี performance — ไม่เป็นไร */ } };
const newUuid = () => (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : null);

/** ตาราง (จาก tableFromExcel) → ชีตงานใหม่ แล้วพาไปหน้าแก้ทันที (บันทึกต่อเบื้องหลัง) */
export async function openTableInSheet(input: TableOpenInput, opts: OpenInSheetOptions = {}): Promise<{ id: string; truncated: boolean }> {
  const { payload } = input;
  if (!payload.columns.length) throw new Error("ไม่มีคอลัมน์ข้อมูล");
  const truncated = input.total > payload.rows.length;
  const title = input.title.slice(0, 200) || "Sheet";
  const base = { action: "create", title, source: input.source ?? (typeof window !== "undefined" ? window.location.pathname : null), sheet_name: input.sheetName ?? input.title, ...payload, total: input.total };
  const id = opts.newTab ? null : newUuid();
  const qs = truncated ? "?truncated=1" : "";
  if (!id) {
    // แท็บใหม่/เบราว์เซอร์เก่า: รอบันทึกเสร็จแล้วค่อยไป (แบบเดิม)
    const win = opts.newTab && typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
    try {
      const j = await postCreate(base);
      const href = `/admin/sheets/${j.id as string}${qs}`;
      if (win) win.location.href = href; else if (opts.navigate) opts.navigate(href); else window.location.assign(href);
      return { id: j.id as string, truncated };
    } catch (e) { win?.close(); throw e; }
  }
  // ลำดับ: เปลี่ยนหน้า → (รอบถัดไป) บีบอัด + ส่งสร้างไฟล์ → ประกอบชีตในเครื่องระหว่างรอเซิร์ฟเวอร์
  //   ชีตในเครื่องใช้ทางเดียวกับเซิร์ฟเวอร์ (decodeTable → sheetFromTable) — หน้าแก้แสดงทันทีที่พร้อม
  let resolveLocal!: (wb: Workbook) => void;
  const localReady = new Promise<Workbook>((r) => { resolveLocal = r; });
  const buildLocal = () => {
    if (entry.local) return entry.local;
    const t = decodeTable(base as Record<string, unknown>);
    entry.local = { sheets: [sheetFromTable(String(base.sheet_name ?? title).slice(0, 31), t.cols, t.rows, t.refs)] };
    mark("sheet-open:local");
    resolveLocal(entry.local);
    return entry.local;
  };
  const run = async (): Promise<PendingResult> => {
    entry.status = "saving"; entry.error = undefined;
    // รอให้คำสั่งเปลี่ยนหน้าออกไปก่อน (คำขอหน้าแก้ถึงเซิร์ฟเวอร์ก่อนงานสร้างไฟล์)
    await new Promise((r) => setTimeout(r, 0));
    try {
      let j: Record<string, unknown>;
      const req = postCreate({ ...base, id, optimistic: true });
      req.catch(() => undefined);
      await new Promise((r) => setTimeout(r, 0));
      const local = buildLocal(); // ระหว่างเซิร์ฟเวอร์ทำงาน
      try { j = await req; mark("sheet-open:response"); }
      catch (e) {
        // ส่งซ้ำแต่ครั้งก่อนบันทึกสำเร็จแล้ว (คำตอบหาย) → ใช้ไฟล์เดิม โหลดจากเซิร์ฟเวอร์
        if ((e as { status?: number }).status === 409) { entry.status = "saved"; return { id: id!, version: 1, open: null }; }
        throw e;
      }
      let open: OpenData | null = null;
      const o = j.open as OpenData | undefined, links = j.links as RefLinks | undefined;
      if (o && links && typeof j.hash === "string") {
        // ประกอบผลสุดท้ายในเครื่องด้วยตัวเดียวกับเซิร์ฟเวอร์ แล้วเทียบลายนิ้วมือ — ไม่ตรง = โหลดจากเซิร์ฟเวอร์
        //   ใช้ชีตในเครื่องตัวเดิม (หน้าแก้กำลังแสดง แต่ถูกแทนด้วยผลที่ทำความสะอาดแล้วทันทีหลังจากนี้) — ไม่ต้องประกอบใหม่
        try {
          const sh = local.sheets[0];
          applyRefLinks(sh, links);
          const { wb } = sanitizeWorkbook({ sheets: [sh] });
          if (wbHash(wb) === j.hash) open = { ...o, sheet: { ...o.sheet, data: wb } };
        } catch { open = null; }
        mark("sheet-open:verified");
      }
      entry.status = "saved";
      return { id: j.id as string, version: Number(j.version ?? 1), open };
    } catch (e) {
      entry.status = "error"; entry.error = e instanceof Error ? e.message : String(e);
      throw e;
    }
  };
  const entry: PendingSheet = {
    id, title, rows: payload.rows.length, total: input.total, startedAt: Date.now(), local: null, localReady, status: "saving",
    promise: null as unknown as Promise<PendingResult>, retry: () => { entry.promise = run(); entry.promise.catch(() => undefined); return entry.promise; },
  };
  pending.set(id, entry);
  entry.retry();
  // เปลี่ยนหน้าทันที (การบีบอัด/ส่งเริ่มหลังจากนี้ — คำขอหน้าแก้ไปถึงเซิร์ฟเวอร์ก่อนงานสร้างไฟล์ ไม่ต้องรอคิว)
  const href = `/admin/sheets/${id}${qs}`;
  if (opts.navigate) opts.navigate(href); else window.location.assign(href);
  mark("sheet-open:navigate");
  return { id, truncated };
}

/** แบบเดิม: คอลัมน์ + แถว (อ็อบเจกต์) + refs → ชีต (ผ่าน tableFromExcel ทางเดียวกับปุ่มในรายงาน) */
export function tableOf(input: OpenInSheetInput) {
  const idx = input.rows.map((_, i) => i);
  const cols: ExcelCol<number>[] = input.columns.filter((c) => c && c.key).map((c) => ({ key: String(c.key), label: String(c.label ?? c.key), ...(c.type ? { type: c.type } : {}), map: (i: number) => (input.rows[i] as Record<string, unknown>)[c.key] as string | number, ...(input.refs?.[c.key] ? { ref: (i: number) => input.refs![c.key]![i] } : {}) }));
  return tableFromExcel(cols, idx, undefined, sheetCellLimit({ source: input.source ?? (typeof window !== "undefined" ? window.location.pathname : null) }).limit);
}

/** สร้างชีตจากตาราง แล้วคืน id (ไม่เปลี่ยนหน้า — รอบันทึกเสร็จ) */
export async function createSheetFromTable(input: OpenInSheetInput): Promise<{ id: string; truncated: boolean }> {
  const { payload, total } = tableOf(input);
  if (!payload.columns.length) throw new Error("ไม่มีคอลัมน์ข้อมูล");
  const j = await postCreate({ action: "create", title: input.title.slice(0, 200) || "Sheet", source: input.source ?? (typeof window !== "undefined" ? window.location.pathname : null), sheet_name: input.sheetName ?? input.title, ...payload, total });
  return { id: j.id as string, truncated: total > payload.rows.length };
}

/** สร้างชีตแล้วพาไปหน้าแก้ */
export async function openInSheet(input: OpenInSheetInput, opts: OpenInSheetOptions = {}): Promise<{ id: string; truncated: boolean }> {
  const { payload, total } = tableOf(input);
  return openTableInSheet({ title: input.title, source: input.source, sheetName: input.sheetName, payload, total }, opts);
}
