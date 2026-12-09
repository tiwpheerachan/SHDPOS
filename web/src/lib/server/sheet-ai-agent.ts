// =====================================================================
// "AI ช่วยทำ" แบบเอเจนต์ — วงจรเรียกเครื่องมือฝั่งเซิร์ฟเวอร์ (มีงบจำกัด + บังคับจบด้วย submit)
//   ผู้ให้บริการ: Claude (ANTHROPIC_API_KEY · claude-opus-5-5 · adaptive thinking · tool use) ถ้ามี · ไม่งั้น DeepSeek (function calling)
//   ไม่มีคีย์/AI ล้ม → กฎในเครื่องสำหรับคำสั่งที่พบบ่อย (เติมทั้งคอลัมน์ด้วยค่า/บุคคล · สูตรเติมลง · ตัดช่องว่าง/SKU · ลบซ้ำ · เรียง)
//   เครื่องมือทำงานกับฉบับร่างใน SheetAgent (lib/sheets/ai-agent) — ไม่มีอะไรบันทึกจนผู้ใช้กดรับ
// =====================================================================
import Anthropic from "@anthropic-ai/sdk";
import { AGENT_SYSTEM, AGENT_TOOLS, SheetAgent, tableOf } from "@/lib/sheets/ai-agent";
import { Engine, FErr, formatValue } from "@/lib/sheets/formula";
import { addr, colName } from "@/lib/sheets/model";
import { sheetIndex } from "@/lib/sheets/collab-ops";
import { typeAt } from "@/lib/sheets/typed";

export type AgentProvider = "anthropic" | "deepseek" | "rules";
export function agentProvider(): AgentProvider {
  const a = !!process.env.ANTHROPIC_API_KEY, d = !!process.env.DEEPSEEK_API_KEY;
  const want = (process.env.SHEET_AI_PROVIDER || "").toLowerCase();
  if (want === "deepseek" && d) return "deepseek";
  if (want === "rules") return "rules";
  return a ? "anthropic" : d ? "deepseek" : "rules";
}
type Call = { id: string; name: string; input: Record<string, unknown> };
type Turn = { role: "user"; text: string } | { role: "assistant"; text: string; calls: Call[]; raw?: unknown } | { role: "tool"; results: { id: string; content: string; isError?: boolean }[] };
const MAX_STEPS = 10, MAX_CALLS = 40, DEADLINE_MS = 85_000;

async function stepAnthropic(system: string, turns: Turn[], onlySubmit: boolean) {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  for (const t of turns) {
    if (t.role === "user") messages.push({ role: "user", content: t.text });
    else if (t.role === "assistant") messages.push({ role: "assistant", content: (t.raw as Anthropic.Beta.BetaContentBlockParam[]) ?? [] });
    else messages.push({ role: "user", content: t.results.map((r) => ({ type: "tool_result" as const, tool_use_id: r.id, content: r.content, is_error: !!r.isError })) });
  }
  const tools = (onlySubmit ? AGENT_TOOLS.filter((x) => x.name === "submit") : AGENT_TOOLS) as Anthropic.Beta.BetaTool[];
  const res = await client.beta.messages.create({
    model: process.env.SHEET_AI_MODEL || "claude-opus-5-5",
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    system: [{ type: "text", text: AGENT_SYSTEM, cache_control: { type: "ephemeral" } }, { type: "text", text: system }],
    tools,
    messages,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  }, { timeout: 60_000 });
  if (res.stop_reason === "refusal") throw Error("AI ปฏิเสธคำขอนี้");
  const calls: Call[] = []; let text = "";
  for (const b of res.content) { if (b.type === "tool_use") calls.push({ id: b.id, name: b.name, input: (b.input ?? {}) as Record<string, unknown> }); else if (b.type === "text") text += b.text; }
  return { text, calls, raw: res.content };
}
async function stepDeepSeek(system: string, turns: Turn[], finalize: boolean) {
  const msgs: Record<string, unknown>[] = [{ role: "system", content: `${AGENT_SYSTEM}\n\n${system}` }];
  for (const t of turns) {
    if (t.role === "user") msgs.push({ role: "user", content: t.text });
    else if (t.role === "assistant") msgs.push({ role: "assistant", content: t.text || null, ...(t.calls.length ? { tool_calls: t.calls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: JSON.stringify(c.input ?? {}) } })) } : {}) });
    else for (const r of t.results) msgs.push({ role: "tool", tool_call_id: r.id, content: r.content });
  }
  const tools = AGENT_TOOLS.map((x) => ({ type: "function", function: { name: x.name, description: x.description, parameters: x.input_schema } }));
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 45_000);
  try {
    const r = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json", authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: process.env.DEEPSEEK_MODEL || "deepseek-chat", max_tokens: 4000, temperature: 0.1, tools, tool_choice: finalize ? { type: "function", function: { name: "submit" } } : "auto", messages: msgs }),
    });
    if (!r.ok) throw Error(`deepseek ${r.status}`);
    const d = (await r.json()) as { choices?: { message?: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[] };
    const m = d.choices?.[0]?.message;
    const calls: Call[] = (m?.tool_calls ?? []).map((c) => { let input: Record<string, unknown> = {}; try { input = JSON.parse(c.function.arguments || "{}"); } catch { input = { __invalid_json: true }; } return { id: c.id, name: c.function.name, input }; });
    return { text: m?.content ?? "", calls, raw: null };
  } finally { clearTimeout(tm); }
}

/** วนเรียก AI + เครื่องมือ จน submit / ครบงบ */
export async function runAgentLoop(agent: SheetAgent, prompt: string, provider: Exclude<AgentProvider, "rules">): Promise<{ steps: number; calls: number }> {
  const context = `WORKBOOK CONTEXT\n${agent.context()}`;
  const turns: Turn[] = [{ role: "user", text: prompt }];
  const t0 = Date.now(); let calls = 0, step = 0;
  for (; step < MAX_STEPS && !agent.done; step++) {
    const last = step === MAX_STEPS - 1 || calls >= MAX_CALLS || Date.now() - t0 > DEADLINE_MS;
    const out = provider === "anthropic" ? await stepAnthropic(context, turns, last) : await stepDeepSeek(context, turns, last);
    turns.push({ role: "assistant", text: out.text, calls: out.calls, raw: out.raw });
    if (!out.calls.length) {
      // ตอบเป็นข้อความโดยไม่เรียก submit → ถือเป็นคำตอบ
      if (!agent.done) await agent.run("submit", { summary: out.text.slice(0, 300), message: out.text });
      break;
    }
    const results: { id: string; content: string; isError?: boolean }[] = [];
    for (const c of out.calls) {
      calls++;
      if (c.input.__invalid_json) { results.push({ id: c.id, content: "invalid JSON arguments — try again", isError: true }); continue; }
      try { results.push({ id: c.id, content: (await agent.run(c.name, c.input)).slice(0, 12_000) }); }
      catch (e) { results.push({ id: c.id, content: `ERROR: ${e instanceof Error ? e.message : String(e)}`, isError: true }); }
    }
    turns.push({ role: "tool", results });
  }
  if (!agent.done) await agent.run("submit", { summary: agent.steps.map((s) => s.title).join(" · ") || "ยังทำไม่สำเร็จ", ...(agent.steps.length ? {} : { message: "AI ยังทำคำขอนี้ไม่สำเร็จ ลองอธิบายให้เจาะจงขึ้น (คอลัมน์ไหน แถวไหน ต้องการผลแบบไหน)" }) });
  return { steps: step, calls };
}

// ── กฎในเครื่อง (ไม่มีคีย์ AI หรือ AI ล้ม) ────────────────────────────
const ALL_ROWS = /ทุกแถว|ทั้งคอลัมน์|ทุกรายการ|ทุกช่อง|ทั้งหมด|all rows|whole column|every row/i;
export async function ruleAgent(agent: SheetAgent, prompt: string, sel: { sheet: string; range: string; active: string }): Promise<void> {
  const wb = agent.draft; const si = Math.max(0, sheetIndex(wb, sel.sheet)); const sh = wb.sheets[si];
  const eng = new Engine(wb); const t = tableOf(sh);
  const heads = Array.from({ length: t.cols }, (_, c) => (t.head >= 0 ? (() => { const v = eng.value(si, t.head, c); return v == null || v instanceof FErr ? "" : formatValue(v); })() : ""));
  // คอลัมน์เป้าหมาย: หัวคอลัมน์ที่ถูกพูดถึง (ยาวสุด) ไม่งั้นคอลัมน์ของช่องที่เลือก
  let col = -1, best = 0;
  heads.forEach((h, c) => { if (h && h.length > best && prompt.toLowerCase().includes(h.toLowerCase())) { col = c; best = h.length; } });
  if (col < 0) { const m = /^([A-Z]+)/.exec(sel.active); col = m ? [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : 0; }
  const L = colName(col);
  const range = ALL_ROWS.test(prompt) ? L : sel.range;
  const run = async (name: string, input: Record<string, unknown>) => agent.run(name, { sheet: sh.name, ...input });
  try {
    const d = typeAt(sh, t.head + 1, col);
    const after = /(?:เป็น|ว่า|=)\s*(.+)$/s.exec(prompt)?.[1]?.trim();
    if (/^=|สูตร/.test(prompt) && /=\s*[A-Z]+\(|=\s*[A-Z]+\d/.test(prompt)) {
      const f = /=\s*(.+)$/s.exec(prompt)![1].trim();
      await run("set_formula", { range: ALL_ROWS.test(prompt) ? `${L}${t.head + 2}:${L}${t.last + 1}` : sel.range, formula: f, title: `สูตร =${f}` });
    } else if (/ลบ.*ซ้ำ|remove dup/i.test(prompt)) await run("remove_duplicates", { columns: best ? [L] : [], title: "ลบแถวซ้ำ" });
    else if (/เรียง|sort/i.test(prompt)) await run("sort", { keys: [{ column: L, dir: /มากไปน้อย|ใหม่ไปเก่า|desc|z-a|ล่าสุด/i.test(prompt) ? "desc" : "asc" }], title: `เรียงตาม ${heads[col] || L}` });
    else if (/ตัดช่องว่าง|trim|sku|ตัวใหญ่|upper/i.test(prompt)) {
      const g = agent.range(sh, range); const values: unknown[][] = [];
      for (let r = g.r1; r <= g.r2; r++) { const v = eng.value(si, r, col); let s = v == null || v instanceof FErr ? "" : String(v); s = /sku/i.test(prompt) ? s.replace(/\s+/g, "") : s.replace(/\s+/g, " ").trim(); if (/sku|ตัวใหญ่|upper/i.test(prompt)) s = s.toUpperCase(); values.push([s]); }
      await run("set_values", { range: `${L}${g.r1 + 1}:${L}${g.r2 + 1}`, values, title: "จัดข้อความ" });
    } else if (after && /(เพิ่ม|ใส่|เติม|กรอก|ตั้ง|set|fill)/i.test(prompt)) {
      if (d?.t === "person") {
        const names = after.split(/\s*,\s*(?![^()]*\))/).map((x) => x.trim()).filter(Boolean);
        const ids: string[] = [], missing: string[] = [];
        for (const n of names) {
          const q = n.replace(/\(.*?\)/g, "").replace(/มันควร.*$|ควรเป็น.*$/, "").replace(new RegExp(ALL_ROWS.source, "gi"), "").replace(/\s+(ใน|ของ)คอลัมน์.*$/, "").trim();
          const out = await agent.run("list_people", { query: q.slice(0, 60) }).catch(() => "");
          const lines = out.split("\n").filter((x) => /^p\d+:/.test(x));
          const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
          const exact = lines.find((x) => norm(x.split(":").slice(1).join(":").split(" — ")[0]) === norm(q));
          const pick = exact ?? (lines.length === 1 ? lines[0] : null);
          if (pick) ids.push(pick.split(":")[0]); else missing.push(q);
        }
        if (missing.length) { await agent.run("submit", { summary: "หาคนไม่เจอ/เจอหลายคน", question: `ไม่แน่ใจว่าเป็นใคร: ${missing.join(", ")} — พิมพ์ชื่อให้ตรงกับในระบบ หรือเลือกจาก @ ในช่อง` }); return; }
        await run("set_values", { range, people: ids, title: `ใส่ผู้รับผิดชอบ ${names.length} คน` });
      } else await run("set_values", { range, value: after.replace(/^["“]|["”]$/g, ""), title: `ใส่ "${after.slice(0, 30)}"` });
    } else {
      await agent.run("submit", { summary: "", message: "ยังไม่ได้ตั้งคีย์ AI — ทำได้เฉพาะคำสั่งพื้นฐาน เช่น \"ใส่ X ทุกแถวในคอลัมน์ Y\" · \"=สูตร ทุกแถว\" · \"ตัดช่องว่าง SKU\" · \"ลบแถวซ้ำ\" · \"เรียงตาม Y มากไปน้อย\"" });
      return;
    }
    if (!agent.done) await agent.run("submit", { summary: agent.steps.map((s) => s.title).join(" · ") });
  } catch (e) {
    await agent.run("submit", { summary: "", question: e instanceof Error ? e.message : String(e) });
  }
  void addr;
}
