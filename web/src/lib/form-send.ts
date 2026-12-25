// ส่งผลฟอร์มให้ใคร (0187) — จัดอันดับคนที่น่าจะส่งให้ จากที่สาขานี้เคยเลือก · แค่แนะนำ ไม่เลือกให้เอง
import type { StaffRow } from "./jobs";
export const MAX_TO = 20;
export type SendHistory = { recipient_id: string; sent_by: string; form_id: string; submission_id: string; created_at: string };
/** often = เคยส่งให้ (times ครั้ง) · maker = คนสั่งงานนี้ · lead = หัวหน้าประจำสาขา */
export type SendHint = { id: string; why: "often" | "maker" | "lead"; times: number; last: string | null };
export type SendSet = { id: string; name: string; people: string[]; by: string | null };
export type SendInfo = { ready: boolean; can: boolean; /** ได้รับอยู่แล้วตามที่ตั้งในฟอร์ม */ fixed: string[]; hints: SendHint[]; sets: SendSet[]; /** คนที่รับผลของสาขานี้ได้ */ people: StaffRow[]; /** ส่งให้แล้ว (งานที่ส่งผลแล้ว) */ sent: string[] };

export function sendHints(o: { history: SendHistory[]; people: StaffRow[]; skip: string[]; me: string | null; form: string; branch: string; makers: string[]; now: number; max?: number }): SendHint[] {
  const ok = new Map(o.people.map((p) => [p.id, p])), no = new Set([...o.skip, o.me ?? ""]), by = new Map<string, { score: number; times: number; last: string }>();
  for (const h of o.history) {
    if (!ok.has(h.recipient_id) || no.has(h.recipient_id)) continue;
    // ฟอร์มเดียวกันและคนส่งคนเดียวกันมีน้ำหนักกว่า · ของเก่าลดลงครึ่งหนึ่งทุก 30 วัน
    const age = Math.max(0, o.now - Date.parse(h.created_at)) / 86_400_000, w = (1 + (h.form_id === o.form ? 2 : 0) + (h.sent_by === o.me ? 1 : 0)) * 0.5 ** (age / 30), x = by.get(h.recipient_id) ?? { score: 0, times: 0, last: h.created_at };
    x.score += w; x.times++; if (h.created_at > x.last) x.last = h.created_at; by.set(h.recipient_id, x);
  }
  const out: SendHint[] = [...by].sort((a, b) => b[1].score - a[1].score || a[0].localeCompare(b[0])).map(([id, x]) => ({ id, why: "often", times: x.times, last: x.last })), got = () => new Set(out.map((x) => x.id));
  for (const id of o.makers) if (ok.has(id) && !no.has(id) && !got().has(id)) out.push({ id, why: "maker", times: 0, last: null });
  for (const p of o.people) if (p.home === o.branch && ["supervisor", "manager"].includes(p.role) && !no.has(p.id) && !got().has(p.id)) out.push({ id: p.id, why: "lead", times: 0, last: null });
  return out.slice(0, o.max ?? 6);
}
