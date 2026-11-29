// =====================================================================
// /api/ai/compare — นักวิเคราะห์ AI สำหรับหน้าเปรียบเทียบ
//   รับ "สรุปตัวเลข" ที่หน้าเว็บคำนวณแล้ว (ตารางคะแนน · ตัวขับส่วนต่าง · สะพานยอด · แยกตามมิติรอง) — ไม่มีข้อมูลรายบิล/ลูกค้า
//   mode "analyze" → บทสรุป + เหตุผล + ข้อแนะนำ + คำถามต่อ (JSON) · mode "chat" → ตอบคำถามต่อจากบทสนทนา
//   ผู้ให้บริการ: Claude (@anthropic-ai/sdk · claude-opus-5-5) เมื่อมี ANTHROPIC_API_KEY ไม่งั้น DeepSeek
//   สิทธิ์: ล็อกอิน + report.compare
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

const SYSTEM = `You are a senior retail analyst for a Thai consumer-electronics retailer (brands like 70mai, Dreame, Anker, DDPAI; own-brand stores, multi-brand stores, events, online).
You receive a JSON summary of a head-to-head comparison computed from real sales data (POS + legacy Lark). Every number you cite MUST come from that JSON — never invent figures.
Explain WHY the compared items differ, using the driver analysis (which branch/product/channel explains the gap), the volume-vs-basket bridge (more bills vs bigger bills), mix differences and discount levels.
Be concrete and decision-oriented: name the branch/product, the amount (฿) and the %. Flag data caveats in the JSON (e.g. legacy data lag, products without SKU) when they affect conclusions.
Write in the user's language (Thai unless the question is in another language). Keep it tight.`;

const SCHEMA_HINT = `Respond with ONLY a JSON object: {"headline": string (one sentence verdict), "why": string[] (2-4 bullets, each citing numbers), "actions": string[] (2-3 concrete recommendations), "watch": string[] (0-2 risks/caveats), "questions": string[] (3 short follow-up questions the user could ask)}`;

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
    model: process.env.AI_COMPARE_MODEL || process.env.AI_STUDIO_MODEL || "claude-opus-5-5",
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

export async function POST(req: NextRequest) {
  const profile = readSession(req.cookies.get(SSO_COOKIE)?.value);
  if (!profile) return reply({ error: "กรุณาเข้าสู่ระบบ" }, 401);
  const authz = await resolveAuthz(profile);
  if (!authz.allowed || !hasPerm(profile.email, authz, "report.compare")) return reply({ error: "ไม่มีสิทธิ์" }, 403);
  const provider = pick();
  if (!provider) return reply({ error: "ยังไม่ได้ตั้งค่า AI (ANTHROPIC_API_KEY หรือ DEEPSEEK_API_KEY)" }, 503);
  const b = (await req.json().catch(() => null)) as { mode?: "analyze" | "chat"; summary?: unknown; history?: Msg[]; question?: string } | null;
  if (!b?.summary) return reply({ error: "ไม่มีข้อมูลสรุป" }, 400);
  const summary = JSON.stringify(b.summary).slice(0, 60_000);
  try {
    if (b.mode === "chat") {
      const q = String(b.question ?? "").slice(0, 1000);
      if (!q) return reply({ error: "ไม่มีคำถาม" }, 400);
      const history = (b.history ?? []).slice(-8).map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) })) as Msg[];
      const messages: Msg[] = [{ role: "user", content: `Comparison data:\n${summary}` }, { role: "assistant", content: "รับทราบข้อมูลแล้ว" }, ...history, { role: "user", content: `${q}\n(ตอบสั้น กระชับ อ้างตัวเลขจากข้อมูลเท่านั้น ถ้าข้อมูลไม่พอให้บอกว่าต้องดูอะไรเพิ่ม)` }];
      const text = provider === "anthropic" ? await callAnthropic(messages) : await callDeepseek(messages, false);
      return reply({ provider, answer: text.trim() });
    }
    const messages: Msg[] = [{ role: "user", content: `Comparison data:\n${summary}\n\n${SCHEMA_HINT}` }];
    const text = provider === "anthropic" ? await callAnthropic(messages) : await callDeepseek(messages, true);
    return reply({ provider, analysis: parseJson(text) });
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : "AI ไม่ตอบ" }, 502);
  }
}
