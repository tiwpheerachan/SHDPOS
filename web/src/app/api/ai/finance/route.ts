// =====================================================================
// /api/ai/finance — นักวิเคราะห์การเงิน AI สำหรับหน้าการเงิน
//   รับ "สรุปตัวเลข" ที่หน้าเว็บคำนวณแล้ว (KPI · วิธีรับเงิน · ธนาคาร · สาขา · ช่องทาง · คืนเงิน · งานบัญชี · ช่วงที่เทียบ)
//   ไม่มีข้อมูลรายบิล/ชื่อ/เบอร์ลูกค้า · mode "analyze" → JSON บทสรุป/เหตุผล/สิ่งที่ต้องทำ/ความเสี่ยง/คำถามต่อ · "chat" → ตอบคำถามต่อ
//   ผู้ให้บริการ: Claude (@anthropic-ai/sdk · claude-opus-5-5) เมื่อมี ANTHROPIC_API_KEY ไม่งั้น DeepSeek
//   สิทธิ์: ล็อกอิน + finance.view (เจ้าของกิจการ หรือคนที่ติ๊กสิทธิ์ให้)
// =====================================================================
import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });

const SYSTEM = `You are the CFO-level finance analyst for a Thai consumer-electronics retailer (brands like 70mai, Dreame, Anker, DDPAI; own-brand stores, multi-brand stores, events, online marketplaces).
You receive a JSON summary computed from real bills (new POS + legacy Lark) for a period and a comparison period chosen by the owner (previous period, last month, same period last year, or a custom range).
Rules:
- Every number you cite MUST come from the JSON. Never invent or extrapolate figures that are not derivable from it.
- "collected" = what customers paid per bill, NOT money deposited in the bank (bank statements / EDC settlement are not connected). Say so when it matters.
- Legacy (Lark) VAT is an estimate (7/107); card fees (MDR) are only known where recorded; flag these caveats when they affect a conclusion.
- Explain WHY numbers moved: which branch / payment method / bank / channel drove the change vs the comparison period, refund rate, cash share, data-quality gaps (unspecified method, missing bank, unmapped stores).
- Be decision-oriented for the business owner: name the branch, the amount (฿) and the %. Point out cash-control risks (cash short shifts, high cash share), refund spikes, money stuck at marketplaces, accounting chores pending (tax-invoice requests, unclosed periods, MDR not set).
- Write in the user's language (Thai unless asked otherwise). Keep it tight and plain.`;

const SCHEMA_HINT = `Respond with ONLY a JSON object: {"headline": string (one-sentence verdict comparing the two periods), "why": string[] (2-4 bullets, each citing numbers), "actions": string[] (2-4 concrete things the owner/accounting should do), "risks": string[] (0-3 money/control risks), "followups": string[] (3 short follow-up questions the owner might ask next)}`;

function pick() {
  const a = !!process.env.ANTHROPIC_API_KEY, d = !!process.env.DEEPSEEK_API_KEY;
  const want = (process.env.AI_STUDIO_PROVIDER || "").toLowerCase();
  if (want === "deepseek" && d) return "deepseek";
  return a ? "anthropic" : d ? "deepseek" : null;
}
type Msg = { role: "user" | "assistant"; content: string };

async function callAnthropic(messages: Msg[]) {
  const client = new Anthropic();
  const res = await client.messages.create({
    model: process.env.AI_FINANCE_MODEL || process.env.AI_STUDIO_MODEL || "claude-opus-5-5",
    max_tokens: 4000,
    thinking: { type: "adaptive" },
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages,
  });
  if (res.stop_reason === "refusal") throw Error("AI ปฏิเสธคำขอนี้");
  return res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n");
}
async function callDeepseek(messages: Msg[], json: boolean) {
  const r = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
    body: JSON.stringify({ model: process.env.DEEPSEEK_MODEL || "deepseek-chat", max_tokens: 2500, temperature: 0.2, messages: [{ role: "system", content: SYSTEM }, ...messages], ...(json ? { response_format: { type: "json_object" } } : {}) }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!r.ok) throw Error(`deepseek ${r.status}`);
  const d = await r.json();
  return String(d.choices?.[0]?.message?.content ?? "");
}
const parseJson = (s: string) => { const m = s.match(/\{[\s\S]*\}/); if (!m) throw Error("AI ตอบไม่เป็นรูปแบบที่คาด"); return JSON.parse(m[0]); };
const strs = (v: unknown, n: number) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean).slice(0, n) : []);

export async function POST(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "finance.view")) return reply({ error: "ไม่มีสิทธิ์ดูการเงิน" }, 403);
  const provider = pick();
  if (!provider) return reply({ error: "ยังไม่ได้ตั้งค่า AI (ANTHROPIC_API_KEY หรือ DEEPSEEK_API_KEY)" }, 503);
  const b = (await req.json().catch(() => null)) as { mode?: "analyze" | "chat"; lang?: string; summary?: unknown; history?: Msg[]; question?: string } | null;
  if (!b?.summary) return reply({ error: "ไม่มีข้อมูลสรุป" }, 400);
  const summary = JSON.stringify(b.summary).slice(0, 60_000);
  // ภาษาของคำตอบ = ภาษาที่ผู้ใช้เลือกในแอป (ชื่อสาขา/ธนาคารคงตามข้อมูล)
  const langLine = b.lang === "en" ? "Respond in English. Keep branch/bank names as given." : b.lang === "zh" ? "请用简体中文回答。门店/银行名称保持原样。" : "ตอบเป็นภาษาไทย ชื่อสาขา/ธนาคารคงตามข้อมูล";
  try {
    if (b.mode === "chat") {
      const q = String(b.question ?? "").slice(0, 1000);
      if (!q) return reply({ error: "ไม่มีคำถาม" }, 400);
      const history = (b.history ?? []).slice(-8).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 4000) })) as Msg[];
      const messages: Msg[] = [{ role: "user", content: `Finance data:\n${summary}` }, { role: "assistant", content: "รับทราบข้อมูลแล้ว" }, ...history,
        { role: "user", content: `${q}\n(${langLine} Be brief, cite only numbers from the data, say so plainly if the data is insufficient.)` }];
      const text = provider === "anthropic" ? await callAnthropic(messages) : await callDeepseek(messages, false);
      return reply({ provider, answer: text.trim() });
    }
    const messages: Msg[] = [{ role: "user", content: `Finance data:\n${summary}\n\n${SCHEMA_HINT}\n${langLine}` }];
    const text = provider === "anthropic" ? await callAnthropic(messages) : await callDeepseek(messages, true);
    const a = parseJson(text);
    return reply({ provider, analysis: { headline: String(a.headline ?? ""), why: strs(a.why, 5), actions: strs(a.actions, 5), risks: strs(a.risks, 4), followups: strs(a.followups, 4) } });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "AI ไม่ตอบ" }, 502);
  }
}
