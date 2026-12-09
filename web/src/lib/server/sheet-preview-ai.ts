// =====================================================================
// "AI ตรวจ" ผลพรีวิวชีตแม่แบบ — ตรวจแบบกฎก่อน (ในพรีวิว) แล้วให้ AI อธิบาย/หาเพิ่ม + เสนอแก้เป็นคำสั่งแก้ช่อง
//   ผู้ให้บริการ: Claude (ANTHROPIC_API_KEY · SHEET_AI_MODEL หรือ claude-opus-5-5 · บังคับตอบผ่านเครื่องมือ) → DeepSeek (JSON) → ไม่มี = กฎล้วน
//   ส่งเฉพาะ SKU/ชื่อสินค้า/ตัวเลขราคา/รหัสข้อสังเกต (ไม่มีข้อมูลลูกค้า/พนักงาน) · ต้นทุน/กำไรส่งเฉพาะเมื่อผู้ใช้เห็นต้นทุนได้อยู่แล้ว
//   คำสั่งแก้ที่ AI เสนอ: ตรวจว่าเป็นคอลัมน์ที่แก้ได้ + ค่าผ่านตัวตรวจแม่แบบ (readTplValue) ก่อนส่งกลับ · ผู้ใช้กดรับเองผ่านเส้นทาง AI เดิม (ops source:"ai")
// =====================================================================
import Anthropic from "@anthropic-ai/sdk";
import { addr } from "@/lib/sheets/model";
import type { Op } from "@/lib/sheets/collab-ops";
import { readTplValue, templateColumnMap, type SheetTemplate, type TemplateBinding } from "@/lib/sheets/templates";
import type { Workbook } from "@/lib/sheets/model";
import type { Lang, Preview, PvFinding } from "./sheet-preview";
import { applyFixes, lintTemplate, type LintCtx } from "@/lib/sheets/template-lint";
import type { LintIssueOut } from "./sheet-lint";

export type AiFix = { sku: string; col: string; value: string | number | boolean; reason: string; cell: string; op: Op };
export type AiReview = { source: "anthropic" | "deepseek" | "rules"; verdict: "ok" | "review" | "stop"; summary: string; findings: (PvFinding & { fix?: AiFix[] })[]; fixes: AiFix[]; model?: string };

const SYSTEM = `You are a meticulous reviewer of a spreadsheet that will be imported into a Thai retail POS (prices / costs / stock counts / campaign items / product data).
You receive a DRY-RUN result: for each row the CURRENT system value and the value AFTER applying the sheet, plus deterministic warning codes already found by rules.
Your job: (1) explain the risky rows in plain language, (2) find extra problems the rules may miss, (3) propose concrete fixes ONLY when you are confident.
Look for: suspicious price drops; typo-like values (1990 vs 19900, an extra/missing zero, decimal slip); a percent typed as a price; unit mismatch (pack vs piece, baht vs satang); period mistakes (end before start, wrong year e.g. 2569 vs 2026, backdated, very long promos, overlapping periods where the new price loses); duplicate SKUs; campaign gift groups with missing/odd backup order, gifts missing; stock counts with huge variance or counted vs SN mismatch; costs above selling price.
Deterministic checks have ALREADY run (see "issues": codes like sku_unknown, typo_digits, pct_or_amount, year_be_ce, date_ambiguous, branch_unknown, option_unknown, promo_similar, group_similar…). Explain the important ones in plain words, but spend your effort on SEMANTIC problems across rows that rules miss: pattern breaks inside a product family (rows share a SKU prefix "family"; e.g. one row's price/discount is 10× or ¼ of its siblings, one row has a different period/branch/promo name than the rest of a batch, a gift group whose items look unrelated), inconsistent promo names for the same campaign, a whole batch dated in the past or wrong year, list prices that end in odd digits when siblings end in 90/99.
Rules: never invent SKUs; fixes must target editable template columns listed in "editable"; value must be a plain number/text/boolean in the sheet's format; if unsure, flag without a fix.
Answer in the language given by "lang" (th = Thai). Keep titles short. severity: high = very likely wrong/would cause loss, medium = check before applying, info = note.`;
const TOOL = {
  name: "report_findings",
  description: "Report the review result for the dry-run.",
  input_schema: {
    type: "object" as const,
    properties: {
      verdict: { type: "string", enum: ["ok", "review", "stop"] },
      summary: { type: "string", description: "1-2 sentences: should the user apply, and why" },
      findings: { type: "array", items: { type: "object", properties: {
        severity: { type: "string", enum: ["high", "medium", "info"] }, title: { type: "string" }, detail: { type: "string" },
        skus: { type: "array", items: { type: "string" } },
        fixes: { type: "array", items: { type: "object", properties: { sku: { type: "string" }, col: { type: "string" }, value: { type: ["string", "number", "boolean"] }, reason: { type: "string" } }, required: ["sku", "col", "value"] } },
      }, required: ["severity", "title", "skus"] } },
    },
    required: ["verdict", "summary", "findings"],
  },
};

const famOf = (sku: string) => { const s = sku.toUpperCase(); const m = /^([A-Z0-9]+)[-_ /.]/.exec(s); return m ? m[1] : s.slice(0, 5); };
function payload(pv: Preview, t: SheetTemplate, lang: Lang, issues: LintIssueOut[] = []) {
  const editable = t.columns.filter((c) => !c.info).map((c) => ({ key: c.key, label: c.en, type: c.type, ...(c.opts ? { values: c.opts.map((o) => o.v) } : {}) }));
  const flagged = pv.rows.filter((r) => r.status !== "skip" && (r.status !== "ok" || Object.values(r.cells).some((c) => c.changed)));
  const keep = pv.columns.filter((c) => !c.cost || pv.can_cost).map((c) => c.key);
  const rows = flagged.slice(0, 160).map((r) => ({
    sku: r.sku, family: famOf(r.sku), name: (r.name ?? "").slice(0, 60), status: r.status,
    cur: Object.fromEntries(keep.map((k) => [k, r.cells[k]?.cur ?? null])), after: Object.fromEntries(keep.map((k) => [k, r.cells[k]?.next ?? null])),
    rule_flags: [...r.msgs.filter((m) => m.level !== "info").map((m) => m.code), ...issues.filter((i) => i.r === r.r && i.level !== "info").map((i) => i.code)].slice(0, 8),
  }));
  const lintList = issues.filter((i) => i.level !== "info").slice(0, 120).map((i) => ({ cell: i.cell, level: i.level, code: i.code, msg: i.msg.en.slice(0, 160), has_fix: !!i.fixes?.length }));
  return JSON.stringify({ lang, template: t.id, today: (pv.context?.today as string | undefined) ?? pv.generated_at.slice(0, 10), stats: pv.stats, rule_findings: pv.findings.map((f) => ({ id: f.id, severity: f.severity, title: f.title, skus: f.skus.slice(0, 10) })), notes: pv.notes, editable, rows, issues: lintList, truncated: flagged.length > rows.length });
}

type Raw = { verdict?: string; summary?: string; findings?: { severity?: string; title?: string; detail?: string; skus?: string[]; fixes?: { sku?: string; col?: string; value?: unknown; reason?: string }[] }[] };
async function callAnthropic(user: string): Promise<Raw | null> {
  const client = new Anthropic();
  const res = await client.messages.create({
    model: process.env.SHEET_AI_MODEL || "claude-opus-5-5", max_tokens: 6000,
    system: SYSTEM, tools: [TOOL as unknown as Anthropic.Tool], tool_choice: { type: "tool", name: TOOL.name },
    messages: [{ role: "user", content: user }],
  }, { timeout: 80_000 });
  const b = res.content.find((x) => x.type === "tool_use");
  return b && b.type === "tool_use" ? (b.input as Raw) : null;
}
async function callDeepSeek(user: string): Promise<Raw | null> {
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 60_000);
  try {
    const r = await fetch("https://api.deepseek.com/chat/completions", { method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json", authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: process.env.DEEPSEEK_MODEL || "deepseek-chat", max_tokens: 4000, temperature: 0.1, response_format: { type: "json_object" },
        messages: [{ role: "system", content: `${SYSTEM}\nReply with JSON only, shape: ${JSON.stringify(TOOL.input_schema)}` }, { role: "user", content: user }] }) });
    if (!r.ok) return null;
    const d = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    return JSON.parse(d.choices?.[0]?.message?.content ?? "null") as Raw | null;
  } catch { return null; } finally { clearTimeout(tm); }
}

/** ตรวจผลพรีวิวด้วย AI → ข้อสังเกต + คำสั่งแก้ที่ผ่านตัวตรวจแม่แบบแล้ว */
export async function aiReviewPreview(pv: Preview, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, lint?: { ctx: LintCtx; issues: LintIssueOut[] }): Promise<AiReview> {
  const L = (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
  const rulesOnly: AiReview = { source: "rules", verdict: pv.blocking ? "stop" : pv.rows.some((r) => r.status === "warn") || pv.findings.some((f) => f.severity !== "info") ? "review" : "ok",
    summary: pv.blocking ? L(`มี ${pv.blocking} แถวที่ต้องแก้ก่อนนำไปใช้`, `${pv.blocking} row(s) must be fixed first`, `有 ${pv.blocking} 行需先修正`) : L("ตรวจด้วยกฎแล้ว (ยังไม่ได้ตั้งคีย์ AI)", "Checked by rules (no AI key configured)", "已按规则检查（未配置 AI）"), findings: [], fixes: [] };
  const flagged = pv.rows.filter((r) => r.status !== "skip" && (r.status !== "ok" || Object.values(r.cells).some((c) => c.changed)));
  if (!flagged.length) return { ...rulesOnly, verdict: "ok", summary: L("ไม่มีรายการเปลี่ยน — ไม่มีอะไรให้ตรวจ", "No changes to review", "没有需要检查的变更") };
  const provider = process.env.ANTHROPIC_API_KEY ? "anthropic" : process.env.DEEPSEEK_API_KEY ? "deepseek" : null;
  if (!provider) return rulesOnly;
  const user = payload(pv, t, lang, lint?.issues);
  let raw: Raw | null = null;
  try { raw = provider === "anthropic" ? await callAnthropic(user) : await callDeepSeek(user); } catch { raw = null; }
  if (!raw) return { ...rulesOnly, summary: `${rulesOnly.summary} · ${L("AI ไม่ตอบ — ใช้ผลตรวจจากกฎ", "AI unavailable — rule results only", "AI 不可用")}` };
  // คำสั่งแก้: SKU ต้องอยู่ในพรีวิว · คอลัมน์ต้องแก้ได้ · ค่าต้องผ่านตัวตรวจแม่แบบ
  const sh = wb.sheets.find((s) => s.name === b.sheet);
  const cmap = templateColumnMap(t);
  const rowOf = new Map(pv.rows.filter((r) => r.r != null).map((r) => [r.sku.toUpperCase(), r.r!]));
  const fixes: AiFix[] = [];
  const findings = (raw.findings ?? []).slice(0, 20).map((f, i) => {
    const fx: AiFix[] = [];
    for (const x of f.fixes ?? []) {
      const col = t.columns.find((c) => c.key === x.col && !c.info); const r = rowOf.get(String(x.sku ?? "").toUpperCase());
      if (!col || r == null || x.value == null || !sh) continue;
      const ci = cmap[col.key], a = addr(r, ci), old = sh.cells[a];
      const v = typeof x.value === "number" || typeof x.value === "boolean" ? x.value : String(x.value).slice(0, 200);
      const cell = { ...(old ?? {}), v, f: undefined };
      delete (cell as { f?: string }).f;
      if ("error" in readTplValue(col, cell)) continue;
      if (old && old.v === v) continue;
      const fix: AiFix = { sku: String(x.sku), col: col.key, value: v, reason: String(x.reason ?? "").slice(0, 200), cell: a, op: { t: "cell", s: b.sheet, a, v: cell, b: old ?? null } };
      fx.push(fix); if (!fixes.some((y) => y.cell === a)) fixes.push(fix);
    }
    return { id: `ai${i}`, severity: (["high", "medium", "info"].includes(String(f.severity)) ? f.severity : "info") as PvFinding["severity"], title: String(f.title ?? "").slice(0, 160), detail: String(f.detail ?? "").slice(0, 600), skus: (f.skus ?? []).map(String).filter((s) => rowOf.has(s.toUpperCase()) || pv.rows.some((r) => r.sku === s)).slice(0, 50), ...(fx.length ? { fix: fx } : {}) };
  });
  // คำแก้ของ AI ต้องผ่านตัวตรวจทั้งชุดอีกรอบ (lintTemplate) — ช่องที่แก้แล้วเกิดข้อผิดใหม่ = ไม่เสนอ
  if (lint && fixes.length) {
    const errKey = (i: { cell: string; code: string }) => `${i.cell}|${i.code}`;
    const before = new Set(lintTemplate(wb, t, b, lint.ctx).issues.filter((i) => i.level === "error").map(errKey));
    const after = lintTemplate(applyFixes(wb, b.sheet, fixes.map((f) => ({ [f.cell]: f.op.t === "cell" ? f.op.v : null }))), t, b, lint.ctx).issues.filter((i) => i.level === "error" && !before.has(errKey(i)));
    const badRows = new Set(after.map((i) => i.r));
    const ok = (f: AiFix) => !badRows.has(Number(/\d+$/.exec(f.cell)?.[0] ?? 0) - 1);
    for (const f of findings) if (f.fix) { f.fix = f.fix.filter(ok); if (!f.fix.length) delete f.fix; }
    for (let i = fixes.length - 1; i >= 0; i--) if (!ok(fixes[i])) fixes.splice(i, 1);
  }
  const verdict = (["ok", "review", "stop"].includes(String(raw.verdict)) ? raw.verdict : "review") as AiReview["verdict"];
  // กฎเข้มกว่า AI เสมอ: มีข้อผิด → stop
  const rank = { ok: 0, review: 1, stop: 2 } as const;
  const v2 = rank[rulesOnly.verdict] > rank[verdict] ? rulesOnly.verdict : verdict;
  return { source: provider, verdict: v2, summary: String(raw.summary ?? "").slice(0, 600), findings, fixes: fixes.slice(0, 200), model: provider === "anthropic" ? process.env.SHEET_AI_MODEL || "claude-opus-5-5" : process.env.DEEPSEEK_MODEL || "deepseek-chat" };
}
