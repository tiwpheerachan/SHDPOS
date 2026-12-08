// =====================================================================
// ผลรอบนับแบบสาธารณะ (ลิงก์ /share/count/<token>) — 0146
//   ตัดซ้ำฝั่งเซิร์ฟเวอร์ทุกครั้ง: ไม่มีต้นทุน (unit_cost) · ไม่มีมูลค่าผลต่าง ฿ · ไม่มีข้อมูลลูกค้า · Blind ระหว่างนับ = ไม่แสดงยอดระบบ/ผลต่าง
//   รูปหลักฐาน: signed URL อายุสั้น (15 นาที) สร้างใหม่ทุกครั้งที่เปิด — ภาพนิ่งเก็บแค่ id รูป ไม่เก็บ URL
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadRunDetail } from "@/lib/server/count-runs";
import { cachedCountAi, type CountAi } from "@/lib/server/count-ai";

export type PublicCountLine = { sku: string | null; name: string | null; sys: number | null; counted: number | null; diff: number | null; skipped: boolean; skip_reason: string | null; recounted: boolean; by: string | null; at: string | null; sn: { match: number; missing: number; sold: number; other: number } | null };
export type PublicCount = {
  run: { branch_name: string; plan_name: string; run_date: string; starts_at: string; due_at: string; phase: string; kind: string | null; late: boolean; claimed_by_name: string | null; claimed_at: string | null };
  session: { count_no: string; status: string; mode: string; created_at: string; submitted_at: string | null; submitted_by_name: string | null; approved_at: string | null; approved_by_name: string | null } | null;
  hidden: boolean; counters: string[]; lines: PublicCountLine[];
  diff: { lines: number; plus: number; minus: number } | null;
  photos: { id: string; sku: string | null; product_name: string | null; taken_by_name: string | null; taken_at: string; url?: string | null }[];
  ai: Omit<CountAi, "fingerprint"> | null;
};

/** ข้อมูลรอบนับที่เปิดเผยได้ (ไม่มีต้นทุน/มูลค่า) — photos มี url (signed 15 นาที) */
export async function buildPublicCount(sb: SupabaseClient, runId: string): Promise<PublicCount | null> {
  const d = await loadRunDetail(sb, runId, { actorId: null, canApprove: false });
  if (!d) return null;
  const r = d.run;
  const lines: PublicCountLine[] = d.lines.map((l) => ({ sku: l.sku, name: l.name, sys: l.sys, counted: l.counted, diff: l.diff, skipped: l.skipped, skip_reason: l.skip_reason, recounted: l.recounted, by: l.by, at: l.at, sn: l.sn }));
  const counters = [...new Set(d.lines.map((l) => l.by).filter(Boolean) as string[])];
  let ai: PublicCount["ai"] = null;
  if (d.session && !d.hidden) {
    const c = await cachedCountAi(sb, d.session.id);
    // หลักฐานที่เป็นข้อความพิมพ์เอง (เหตุผลกันสต๊อก) ไม่ส่งออกลิงก์สาธารณะ
    if (c) { const { fingerprint: _f, ...rest } = c; void _f; ai = { ...rest, products: rest.products.map((p) => ({ ...p, findings: p.findings.map((f) => ({ ...f, evidence: f.evidence.filter((e) => e.kind !== "hold") })) })) }; }
  }
  return {
    run: { branch_name: r.branch_name, plan_name: r.plan_name, run_date: r.run_date, starts_at: r.starts_at, due_at: r.due_at, phase: r.phase, kind: r.kind ?? r.kind_allowed, late: r.late, claimed_by_name: r.claimed_by_name, claimed_at: r.claimed_at },
    session: d.session ? { count_no: d.session.count_no, status: d.session.status, mode: d.session.mode, created_at: d.session.created_at, submitted_at: d.session.submitted_at, submitted_by_name: d.session.submitted_by_name, approved_at: d.session.approved_at, approved_by_name: d.session.approved_by_name } : null,
    hidden: d.hidden, counters, lines,
    diff: r.diff ? { lines: r.diff.lines, plus: r.diff.plus, minus: r.diff.minus } : null,
    photos: await signPhotos(sb, d.photos.map((p) => p.id), d.photos),
    ai,
  };
}

/** สร้าง signed URL ใหม่ของรูปที่ยังไม่ถูกลบ (ภาพนิ่ง: ส่ง meta เดิมมาด้วย) */
export async function signPhotos(sb: SupabaseClient, ids: string[], meta: { id: string; sku: string | null; product_name: string | null; taken_by_name: string | null; taken_at: string }[]) {
  if (!ids.length) return [];
  const rows = ((await sb.from("pos_count_photos").select("id,path").in("id", ids).is("deleted_at", null)).data ?? []) as { id: string; path: string }[];
  if (!rows.length) return [];
  const signed = await sb.storage.from("count-evidence").createSignedUrls(rows.map((x) => x.path), 900);
  const U = new Map(rows.map((x, i) => [x.id, (signed.data?.[i] as { signedUrl?: string } | undefined)?.signedUrl ?? null]));
  return meta.filter((m) => U.has(m.id)).map((m) => ({ id: m.id, sku: m.sku, product_name: m.product_name, taken_by_name: m.taken_by_name, taken_at: m.taken_at, url: U.get(m.id) ?? null }));
}
