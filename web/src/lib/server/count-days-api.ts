// =====================================================================
// ตัวกลางของ /api/pos/count-days และ /api/admin/count-days (0164) — ผู้เรียกส่ง ctx ที่ตรวจล็อกอินแล้ว
//   GET  ?branch_id=&from=&to=      แถวละวัน (ช่วงยาวสุด 120 วัน)
//   GET  ?branch_id=&date=          สรุปวันเดียว (+ ไฟล์แนบ signed URL 1 ชม. · สรุป AI ที่วิเคราะห์ไว้)
//   GET  ?branch_id=&date=&links=1  ลิงก์แชร์ของวันนั้น (token เห็นเฉพาะผู้สร้าง)
//   POST {action:"ai", branch_id, date}                     วิเคราะห์ AI ทุกรอบที่ส่งตรวจแล้วของวันนั้น (สิทธิ์ inventory.count_ai)
//   POST {action:"share", branch_id, date, label?, days?}   สร้างลิงก์สรุปรายวัน /share/count/<token> (สิทธิ์ report.share) — ผู้เปิดดูได้อย่างเดียว
//                                                            ปุ่มอนุมัติในหน้าแชร์ขึ้นเฉพาะผู้ล็อกอินที่มีสิทธิ์อนุมัติสาขานั้น และไม่ใช่ผู้นับ
// =====================================================================
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { loadDay, loadDays } from "@/lib/server/count-days";
import { analyzeCount, cachedCountAi } from "@/lib/server/count-ai";

export type DaysCtx = { actor: string | null; branches: string[] | null; cost: boolean; approve: boolean; ai: boolean; share: boolean };
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const UUIDRE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const scopeOk = (c: DaysCtx, b: string) => UUIDRE.test(b) && (c.branches === null || c.branches.includes(b));

export async function daysGet(c: DaysCtx, sp: URLSearchParams) {
  const sb = supabaseAdmin();
  const branch = sp.get("branch_id") ?? "";
  if (!scopeOk(c, branch)) return reply({ error: "สาขานี้อยู่นอกขอบเขตของคุณ" }, 403);
  const date = sp.get("date");
  const can = { cost: c.cost, approve: c.approve, ai: c.ai, share: c.share };
  try {
    if (date) {
      if (!DATE.test(date)) return reply({ error: "วันที่ไม่ถูกต้อง" }, 400);
      if (sp.get("links") === "1") {
        const links = (await sb.from("share_links").select("id,token,label,expires_at,disabled_at,created_by,created_at,views,access").eq("target_kind", "count_day").eq("target_id", branch).order("created_at", { ascending: false }).limit(50)).data ?? [];
        return reply({ links: links.filter((l) => (l.access as { day?: string } | null)?.day === date).map((l) => ({ id: l.id, label: l.label, expires_at: l.expires_at, disabled: !!l.disabled_at, views: l.views, created_at: l.created_at, mine: l.created_by === c.actor, url: l.created_by === c.actor ? `/share/count/${l.token}` : undefined })) });
      }
      return reply({ day: await loadDay(sb, branch, date, { cost: c.cost, viewer: c.actor, canApprove: c.approve }), can });
    }
    const from = sp.get("from") ?? "", to = sp.get("to") ?? "";
    if (!DATE.test(from) || !DATE.test(to) || to < from) return reply({ error: "ช่วงวันที่ไม่ถูกต้อง" }, 400);
    if ((Date.parse(to) - Date.parse(from)) / 86400_000 > 120) return reply({ error: "ช่วงยาวสุด 120 วัน" }, 400);
    return reply({ rows: await loadDays(sb, branch, from, to, c.cost), can });
  } catch (e) { return reply({ error: e instanceof Error ? e.message : "อ่านไม่สำเร็จ" }, 503); }
}

export async function daysPost(c: DaysCtx, b: Record<string, unknown>) {
  const sb = supabaseAdmin();
  const branch = String(b.branch_id ?? ""), date = String(b.date ?? "");
  if (!scopeOk(c, branch) || !DATE.test(date)) return reply({ error: "สาขา/วันที่ไม่ถูกต้อง หรืออยู่นอกขอบเขต" }, 403);
  if (b.action === "ai") {
    if (!c.ai) return reply({ error: "ต้องมีสิทธิ์วิเคราะห์ผลนับด้วย AI" }, 403);
    const from = new Date(`${date}T00:00:00+07:00`).toISOString(), to = new Date(Date.parse(from) + 86400_000).toISOString();
    const ss = (await sb.from("pos_count_sessions").select("id,status").eq("branch_id", branch).in("status", ["review", "recount", "approved"]).gte("created_at", from).lt("created_at", to).limit(20)).data ?? [];
    let done = 0;
    for (const s of ss) {
      const cached = await cachedCountAi(sb, s.id as string).catch(() => null);
      if (cached && !cached.stale) continue;
      await analyzeCount(sb, s.id as string, c.actor).then(() => { done++; }, () => null);
    }
    return reply({ ok: true, analyzed: done, sessions: ss.length });
  }
  if (b.action === "share") {
    if (!c.share || !c.actor) return reply({ error: "ไม่มีสิทธิ์สร้างลิงก์แชร์ (ต้องมีสิทธิ์แชร์รายงาน)" }, 403);
    const days = b.days == null ? 7 : Math.min(90, Math.max(1, Number(b.days) || 7));
    const row = { target_kind: "count_day", target_id: branch, token: randomBytes(24).toString("base64url"), label: String(b.label ?? "").trim().slice(0, 80) || null, mode: "live",
      branches: c.branches, access: { day: date }, expires_at: new Date(Date.now() + days * 86400_000).toISOString(), created_by: c.actor };
    const r = await sb.from("share_links").insert(row).select("id,token").single();
    if (r.error) return reply({ error: r.error.message }, 400);
    await sb.from("share_events").insert({ target_kind: "count_day", target_id: branch, actor_id: c.actor, action: "link_created", detail: { day: date, label: row.label, expires_at: row.expires_at }, link_id: r.data.id });
    return reply({ ok: true, url: `/share/count/${r.data.token}` });
  }
  return reply({ error: "action ไม่ถูกต้อง" }, 400);
}
