// =====================================================================
// /api/admin/sheets/ai — "AI ช่วยทำ" ในชีตงาน (สิทธิ์ sheet.ai + เปิดไฟล์นี้ได้)
//   POST (same-origin) { id, sheet, range, header?, task?, prompt, include_pii?, target?, lang? }
//     task: auto | formula | explain | clean | categorize | detect | pivot | chart | ask | template
//   เซิร์ฟเวอร์อ่านช่วงจากไฟล์เอง (ไม่รับข้อมูลจากหน้าเว็บ) → ส่งให้ AI เฉพาะช่วงที่เลือก (≤ 200 แถว/6,000 ช่อง)
//   คอลัมน์ข้อมูลส่วนบุคคล (โทร/อีเมล/ชื่อลูกค้า/ที่อยู่/เลขบัตร) ถูกปิดบังก่อนส่ง เว้นผู้ใช้ติ๊กส่งเอง (include_pii)
//   AI ตอบแค่ "สเปก" (ฟังก์ชัน/คอลัมน์/ตารางจัดกลุ่ม/สูตร) → คำนวณจริงที่นี่ด้วย lib/sheets/ai-tools → คืนคำสั่งแก้ + ตัวอย่าง เดิม → ใหม่
//   ไม่มีอะไรบันทึกที่นี่ — ผู้ใช้กดรับแล้วส่งผ่าน /api/admin/sheets/ops (source:"ai") ซึ่งบันทึกประวัติว่า "AI ช่วย (โดย …)"
//   ไม่มีคีย์ AI / AI ล้ม → ใช้กฎในเครื่อง (provider: "rules")
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadPriceTypes } from "@/lib/server/price-types";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { aiJson, aiProvider } from "@/lib/server/ai-text";
import { asWorkbook, collabCtx, loadRow, needAccess } from "@/lib/server/sheet-collab";
import { chartOps, dateIso, findIssues, guessClean, guessTask, maskedForAi, piiColumns, pivotOps, readGrid, ruleFormula, transformOps, txt, LIMIT, type AiResult, type Grid, type PreviewRow, type TransformFn, type TransformSpec } from "@/lib/sheets/ai-tools";
import { parseBinding, resolveTemplate, validateAgainstTemplate } from "@/lib/sheets/templates";
import { addr, colName, parseAddr, type Workbook } from "@/lib/sheets/model";
import { sheetIndex, type Op } from "@/lib/sheets/collab-ops";
import { SheetAgent, type AgentPerson } from "@/lib/sheets/ai-agent";
import { agentProvider, ruleAgent, runAgentLoop } from "@/lib/server/sheet-ai-agent";
import { listPeople } from "@/lib/server/guide";
import { searchDirectory } from "@/lib/sso/central";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const TASKS = ["formula", "explain", "clean", "categorize", "detect", "pivot", "chart", "ask", "template"] as const;
type Task = (typeof TASKS)[number];
const FNS: TransformFn[] = ["trim", "upper", "lower", "title", "phone_th", "date_iso", "sku", "number", "split", "merge", "map", "remove_spaces"];

const colOf = (g: Grid, name: unknown): number => {
  const s = String(name ?? "").trim().toLowerCase(); if (!s) return -1;
  const i = g.headers.findIndex((h) => h.toLowerCase() === s); if (i >= 0) return i;
  const j = g.headers.findIndex((h) => h.toLowerCase().includes(s) || s.includes(h.toLowerCase()) && h.length > 1); if (j >= 0) return j;
  if (/^[a-z]{1,3}$/.test(s)) { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; const k = n - 1 - g.rect.c1; if (k >= 0 && k < g.headers.length) return k; }
  return -1;
};
const SYS = (lang: string) => `คุณคือผู้ช่วยสเปรดชีตของร้านค้าปลีก ตอบเป็น JSON เท่านั้น ห้ามแต่งข้อมูลที่ไม่มีในตาราง ภาษาคำอธิบาย: ${lang === "en" ? "English" : lang === "zh" ? "简体中文" : "ไทย"}
งานที่ทำได้ (task): formula | explain | clean | categorize | detect | pivot | chart | ask
รูปแบบ:
- formula: {"task":"formula","formula":"SUM(B2:B20)" (ไม่มี = นำหน้า ใช้ฟังก์ชัน Excel และอ้างช่องจริงตามพิกัดที่ให้),"explain":"..."}
- explain: {"task":"explain","answer":"อธิบายสูตรทีละขั้น"}
- clean: {"task":"clean","fn":"trim|upper|lower|title|phone_th|date_iso|sku|number|split|merge|remove_spaces","then":["ฟังก์ชันถัดไป ถ้าขอหลายอย่าง"],"col":"ชื่อหัวคอลัมน์","into":"same|new","sep":" ","part":0,"cols":["หัวคอลัมน์",...],"joiner":" ","explain":"..."}
- categorize: {"task":"categorize","col":"หัวคอลัมน์ต้นทาง","header":"ชื่อคอลัมน์ใหม่","map":{"ค่าเดิม":"หมวด",...} (ใส่ครบทุกค่าที่ให้),"explain":"..."}
- detect: {"task":"detect","summary":"สรุปปัญหาที่พบจากรายการ findings"}
- pivot: {"task":"pivot","group":"หัวคอลัมน์ที่ใช้จัดกลุ่ม","value":"หัวคอลัมน์ตัวเลข หรือ null","agg":"sum|count|avg|min|max","title":"ชื่อชีต"}
- chart: {"task":"chart","type":"bar|line|pie","title":"..."}
- ask: {"task":"ask","answer":"ตอบจากข้อมูลที่ให้เท่านั้น ถ้าข้อมูลไม่พอให้บอก"}
หมายเหตุ fn: sku = ตัดช่องว่างทั้งหมด+ตัวพิมพ์ใหญ่ · phone_th = เบอร์ไทย 0xx-xxx-xxxx · date_iso = YYYY-MM-DD (แปลง พ.ศ.) · number = ข้อความเป็นตัวเลข
ค่าที่ขึ้นต้น *** คือข้อมูลที่ถูกปิดบัง ห้ามเดา`;

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const sb = supabaseAdmin();
    await loadPriceTypes(sb); // ประเภทราคาที่เพิ่มเอง (0150) → ตัวตรวจแม่แบบรู้จัก
    const c = await collabCtx(req, sb);
    if (!c.can.ai) throw new PosError("ไม่มีสิทธิ์ใช้ AI ช่วยทำในชีต (sheet.ai)", 403);
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const row = await loadRow(sb, String(b.id ?? ""), true);
    const acc = needAccess(c, row, "view");
    const wb = asWorkbook(row.data) as Workbook;
    const sheet = String(b.sheet ?? wb.sheets[0]?.name ?? "");
    if (sheetIndex(wb, sheet) < 0) throw new PosError("ไม่พบชีต");

    // ── โหมดเอเจนต์ (ค่าเริ่มต้นของแผงใหม่): พิมพ์อิสระ → AI วางแผน + เรียกเครื่องมือบนฉบับร่าง → แผน + ตัวอย่าง ────
    if (b.mode === "agent") {
      const prompt = String(b.prompt ?? "").trim().slice(0, 2000);
      if (!prompt) throw new PosError("พิมพ์สิ่งที่ต้องการ");
      let all: Awaited<ReturnType<typeof listPeople>> | null = null;
      const norm = (x: string) => x.toLowerCase().replace(/\s+/g, " ").trim();
      const people = async (q: string): Promise<Omit<AgentPerson, "id">[]> => {
        all ??= await listPeople(sb);
        const t = norm(q);
        const local: Omit<AgentPerson, "id">[] = all.filter((p) => p.active && norm(`${p.name} ${p.key}`).includes(t)).slice(0, 10).map((p) => ({ k: p.key, n: p.name, ...(p.avatar ? { a: p.avatar } : {}), title: p.title, branch: p.branch }));
        if (local.length >= 3) return local;
        const dir = await searchDirectory(q, 10).catch(() => []);
        const seen = new Set(local.map((x) => x.k));
        for (const d of dir) { const k = d.email?.toLowerCase(); if (!k || seen.has(k)) continue; seen.add(k); local.push({ k, n: d.name || k, ...(d.avatar_url ? { a: d.avatar_url } : {}), title: d.job_title ?? null, branch: null }); }
        return local.slice(0, 10);
      };
      const bind = parseBinding(row.template), tpl = resolveTemplate(bind);
      const selRange = String(b.range ?? "A1").toUpperCase().replace(/\$/g, "");
      const selection = { sheet, range: selRange, active: typeof b.target === "string" ? b.target.toUpperCase() : selRange.split(":")[0] };
      const agent = new SheetAgent(wb, { people, includePii: b.include_pii === true, guard: tpl && bind ? (await import("@/lib/sheets/templates")).templateGuard(tpl, bind) : null, selection });
      let provider = agentProvider(); let note: string | undefined;
      if (provider !== "rules") {
        try { await runAgentLoop(agent, prompt, provider); }
        catch (e) { note = e instanceof Error ? e.message : String(e); provider = "rules"; agent.steps = []; agent.draft = wb; agent.done = null; }
      }
      if (provider === "rules") await ruleAgent(agent, prompt, selection);
      const res = agent.result();
      if (res.steps.length && acc !== "edit") throw new PosError("ไฟล์นี้แชร์ให้ดูอย่างเดียว — AI ตอบคำถามได้แต่แก้ไม่ได้", 403);
      await sb.from("audit_logs").insert({ action: "sheet_ai_request", actor_id: c.actor, actor_name: c.name, ref_table: "app_sheets", ref_id: row.id, ref_no: row.title.slice(0, 80), before_data: null,
        after_data: { mode: "agent", provider, tools: res.tools.slice(0, 60), steps: res.steps.length, changed: res.changed, include_pii: b.include_pii === true, ...(note ? { fallback: note.slice(0, 200) } : {}) } });
      return reply({ kind: "agent", provider, ...(note ? { note } : {}), ...res });
    }
    const range = String(b.range ?? "").toUpperCase().replace(/\$/g, "") || "A1:Z2000";
    const g = readGrid(wb, sheet, /:/.test(range) ? range : `${range}:${range}`, b.header !== false);
    if (!g) throw new PosError("ช่วงไม่ถูกต้อง");
    const prompt = String(b.prompt ?? "").slice(0, 1000);
    const lang = ["th", "en", "zh"].includes(String(b.lang)) ? String(b.lang) : "th";
    let task: Task = TASKS.includes(b.task as Task) ? (b.task as Task) : guessTask(prompt);
    const pii = piiColumns(g);
    const includePii = b.include_pii === true;
    const ai = maskedForAi(g, includePii ? [] : pii);
    const sheetIdx = sheetIndex(wb, sheet);
    const target = typeof b.target === "string" && parseAddr(b.target.toUpperCase()) ? b.target.toUpperCase() : null;
    const findings = task === "detect" || task === "template" ? findIssues(g) : [];
    const provider = aiProvider() ? aiProvider()! : "rules";
    let spec: Record<string, unknown> | null = null;

    if (task !== "template" && provider !== "rules") {
      // พิกัดจริงของหัวตาราง (ให้ AI เขียนสูตรอ้างช่องถูก)
      const coords = g.headers.map((h, i) => `${colName(g.rect.c1 + i)}=${h}`).join(", ");
      const firstData = g.rect.r1 + (g.header ? 1 : 0) + 1, lastData = firstData + g.rows.length - 1;
      const cat = task === "categorize" || /จัดกลุ่ม|หมวด|categor/i.test(prompt);
      let distinct: string[] | undefined;
      if (cat) { const ci = Math.max(0, g.headers.findIndex((h) => prompt.toLowerCase().includes(h.toLowerCase()))); const isPii = !includePii && pii.includes(ci); distinct = isPii ? [] : [...new Set(g.rows.map((r) => txt(r[ci]).trim()).filter(Boolean))].slice(0, LIMIT.aiDistinct); }
      const cell = target ? wb.sheets[sheetIdx].cells[target] : null;
      const user = JSON.stringify({
        request: prompt, suggested_task: b.task ?? "auto", sheet, columns: coords, data_rows: `${firstData}-${lastData}`, target_cell: target,
        target_formula: cell?.f ? `=${cell.f}` : undefined, headers: ai.headers, rows: task === "pivot" || task === "chart" ? ai.rows.slice(0, 30) : ai.rows,
        masked_columns: ai.masked, distinct_values: distinct, findings: findings.slice(0, 80),
      });
      spec = await aiJson<Record<string, unknown>>(SYS(lang), user.slice(0, 60_000), { timeoutMs: 25_000, maxTokens: 1800 });
      if (spec && TASKS.includes(spec.task as Task) && (b.task === "auto" || !b.task)) task = spec.task as Task;
    }

    let result: AiResult;
    const needEdit = () => { if (acc !== "edit") throw new PosError("ไฟล์นี้แชร์ให้ดูอย่างเดียว — ใช้ได้เฉพาะถาม/อธิบาย/ตรวจ", 403); };
    switch (task) {
      case "formula": {
        needEdit();
        let f = typeof spec?.formula === "string" ? String(spec.formula).replace(/^=/, "").trim().slice(0, 4000) : "";
        let explain = typeof spec?.explain === "string" ? spec.explain : "";
        if (!f) { const r = ruleFormula(prompt, g); if (!r) { result = { kind: "text", answer: "ยังเขียนสูตรจากคำอธิบายนี้ไม่ได้ — ลองระบุ เช่น \"รวมคอลัมน์ยอดขาย\" หรือ \"เฉลี่ยราคา\"" }; break; } f = r.formula; explain = r.explain; }
        const a = target ?? addr(g.rect.r1 + (g.header ? 1 : 0) + g.rows.length, g.rect.c1);
        const old = wb.sheets[sheetIdx].cells[a] ?? null;
        result = { kind: "ops", ops: [{ t: "cell", s: wb.sheets[sheetIdx].name, a, v: { v: null, f }, b: old }], preview: [{ sheet, cell: a, before: old?.f ? `=${old.f}` : txt(old?.v ?? null), after: `=${f}` }], total: 1, summary: `=${f}`, explain };
        break;
      }
      case "explain": case "ask": {
        let answer = typeof spec?.answer === "string" ? spec.answer : "";
        if (!answer) {
          const cell = target ? wb.sheets[sheetIdx].cells[target] : null;
          answer = task === "explain" && cell?.f ? `สูตร =${cell.f} — ${cell.f.match(/^[A-Z.]+/)?.[0] ?? ""} คำนวณจากช่วงที่อ้างถึง (ยังไม่มีคีย์ AI สำหรับอธิบายละเอียด)` :
            `ช่วงที่เลือกมี ${g.rows.length} แถว ${g.headers.length} คอลัมน์ (${g.headers.join(", ")}) — ยังไม่มีคีย์ AI สำหรับตอบคำถามอิสระ ลองใช้ "ตรวจข้อผิดพลาด" หรือ "สรุป"`;
        }
        result = { kind: "text", answer };
        break;
      }
      case "clean": {
        needEdit();
        const fn = FNS.includes(spec?.fn as TransformFn) ? (spec!.fn as TransformFn) : guessClean(prompt);
        let col = colOf(g, spec?.col); if (col < 0) col = Math.max(0, g.headers.findIndex((h) => prompt.toLowerCase().includes(h.toLowerCase())));
        const then = Array.isArray(spec?.then) ? (spec!.then as unknown[]).filter((x): x is TransformFn => FNS.includes(x as TransformFn) && x !== "map").slice(0, 4) : [];
        const ts: TransformSpec = { fn, col, ...(then.length ? { then } : {}), ...(spec?.into === "new" || spec?.into === "same" ? { into: spec.into } : {}), ...(typeof spec?.sep === "string" ? { sep: spec.sep } : {}), ...(Number.isInteger(spec?.part) ? { part: spec!.part as number } : {}),
          ...(Array.isArray(spec?.cols) ? { cols: (spec!.cols as unknown[]).map((x) => colOf(g, x)).filter((x) => x >= 0) } : {}), ...(typeof spec?.joiner === "string" ? { joiner: spec.joiner } : {}) };
        result = transformOps(wb, g, ts);
        if (typeof spec?.explain === "string" && result.kind === "ops") result.explain = spec.explain;
        break;
      }
      case "categorize": {
        needEdit();
        const col = Math.max(0, colOf(g, spec?.col));
        const map = spec?.map && typeof spec.map === "object" ? Object.fromEntries(Object.entries(spec.map as Record<string, unknown>).slice(0, 2000).map(([k, v]) => [k.trim(), String(v ?? "").slice(0, 100)])) : null;
        if (!map || !Object.keys(map).length) { result = { kind: "text", answer: provider === "rules" ? "การจัดกลุ่มต้องใช้ AI (ยังไม่ได้ตั้งคีย์) — ใช้สูตร IF/IFS หรือ VLOOKUP กับตารางหมวดแทนได้" : "AI ยังจัดกลุ่มไม่ได้ ลองระบุคอลัมน์และกลุ่มที่ต้องการให้ชัดขึ้น" }; break; }
        result = transformOps(wb, g, { fn: "map", col, into: "new", map, header: typeof spec?.header === "string" ? spec.header : "หมวด" });
        if (typeof spec?.explain === "string" && result.kind === "ops") result.explain = spec.explain;
        break;
      }
      case "detect": {
        const summary = typeof spec?.summary === "string" ? spec.summary : findings.length ? `พบ ${findings.length} จุด: ผิดพลาด ${findings.filter((f) => f.level === "error").length} · ควรตรวจ ${findings.filter((f) => f.level === "warn").length} · ข้อสังเกต ${findings.filter((f) => f.level === "info").length}` : "ไม่พบความผิดปกติในช่วงที่เลือก";
        result = { kind: "text", answer: summary, findings };
        break;
      }
      case "pivot": {
        needEdit();
        let group = colOf(g, spec?.group); if (group < 0) group = g.rows[0]?.findIndex((v) => typeof v === "string") ?? 0;
        const value = spec?.value == null ? g.headers.findIndex((_, i) => i !== group && g.rows.some((r) => typeof r[i] === "number")) : colOf(g, spec.value);
        const agg = ["sum", "count", "avg", "min", "max"].includes(String(spec?.agg)) ? (spec!.agg as "sum") : /เฉลี่ย|avg/.test(prompt) ? "avg" : /นับ|count|จำนวน/.test(prompt) || value < 0 ? "count" : "sum";
        result = pivotOps(wb, g, { group: Math.max(0, group), ...(value >= 0 ? { value } : {}), agg, ...(typeof spec?.title === "string" ? { title: spec.title } : {}) });
        break;
      }
      case "chart": {
        needEdit();
        const type = ["bar", "line", "pie"].includes(String(spec?.type)) ? (spec!.type as "bar") : /เส้น|line|แนวโน้ม/.test(prompt) ? "line" : /วงกลม|pie|สัดส่วน/.test(prompt) ? "pie" : "bar";
        result = chartOps(wb, g, type, typeof spec?.title === "string" ? spec.title : prompt.slice(0, 60) || undefined);
        break;
      }
      case "template": {
        const bind = parseBinding(row.template), t = resolveTemplate(bind);
        if (!bind || !t) { result = { kind: "text", answer: "ไฟล์นี้ยังไม่ได้ผูกแม่แบบ — ใช้ \"ตรวจข้อผิดพลาด\" แทน", findings }; break; }
        const v = validateAgainstTemplate(wb, t, bind);
        const tsh = wb.sheets[sheetIndex(wb, bind.sheet)];
        const ops: Op[] = [], preview: PreviewRow[] = [];
        // แก้ให้อัตโนมัติเฉพาะที่ปลอดภัย: ตัดช่องว่าง/ตัวพิมพ์ SKU · ตัวเลขที่มีคอมมา/บาท · วันที่หลายรูปแบบ → YYYY-MM-DD
        for (const is of v.issues) {
          if (is.code !== "type" || !is.col) continue;
          const col = t.columns.find((x) => x.key === is.col); const cell = tsh?.cells[is.cell]; if (!col || !cell || cell.f) continue;
          const s = String(cell.v ?? "");
          let nv: string | number | null = null;
          if (col.type === "sku") nv = s.replace(/\s+/g, "").toUpperCase();
          else if (["money", "number", "int", "percent"].includes(col.type)) { const n = Number(s.replace(/[,\s฿]|บาท/g, "")); if (Number.isFinite(n) && n >= (col.min ?? -Infinity)) nv = col.type === "int" ? Math.round(n) : n; }
          else if (col.type === "date") nv = dateIso(cell.v);
          if (nv == null || nv === s) continue;
          ops.push({ t: "cell", s: tsh.name, a: is.cell, v: { ...cell, v: nv }, b: cell });
          preview.push({ sheet: tsh.name, cell: is.cell, before: s, after: String(nv) });
        }
        const rest = v.issues.filter((i) => !preview.some((p) => p.cell === i.cell)).map((i) => ({ cell: i.cell, level: i.level, msg: i.msg[lang as "th"] ?? i.msg.th }));
        result = ops.length ? { kind: "ops", ops, preview, total: ops.length, summary: `แก้อัตโนมัติได้ ${ops.length} ช่อง · ยังต้องแก้เอง ${rest.length}`, explain: rest.slice(0, 20).map((r) => `${r.cell}: ${r.msg}`).join("\n") }
          : { kind: "text", answer: v.issues.length ? `พบ ${v.issues.length} จุดที่ไม่ตรงแม่แบบ (แก้อัตโนมัติไม่ได้ — ดูรายการ)` : "ข้อมูลตรงแม่แบบทั้งหมด ✓", findings: rest };
        if (result.kind === "ops") needEdit();
        break;
      }
    }
    await sb.from("audit_logs").insert({ action: "sheet_ai_request", actor_id: c.actor, actor_name: c.name, ref_table: "app_sheets", ref_id: row.id, ref_no: row.title.slice(0, 80), before_data: null,
      after_data: { task, provider, range: `${sheet}!${range}`, rows: g.rows.length, masked: includePii ? [] : ai.masked, include_pii: includePii, ops: result!.kind === "ops" ? result!.ops.length : 0 } });
    return reply({ ...result!, task, provider, masked: includePii ? [] : ai.masked, pii_columns: pii.map((i) => g.headers[i]), rows: g.rows.length, truncated: g.truncated });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "AI ช่วยทำไม่สำเร็จ" }, e instanceof PosError ? e.status : 503);
  }
}
