// สรุปรายงานการเรียนเป็นตัวเลขของกราฟ (ใช้ทั้งหน้าหัวหน้าและลิงก์แชร์) — คำนวณจากแถวรายงานเท่านั้น ไม่มีข้อมูลเพิ่ม
import type { Report, ReportRow } from "@/components/guide/learning-report";

export type PersonStatus = "done" | "doing" | "overdue" | "new" | "self";
export const STATUS_ORDER: PersonStatus[] = ["done", "doing", "overdue", "new", "self"];
/** สถานะเดียวต่อคน: เลยกำหนดมาก่อน → ครบ → กำลังเรียน → ยังไม่เริ่ม · ไม่ถูกกำหนดบท = เรียนเอง */
export function personStatus(r: ReportRow): PersonStatus {
  if (!r.required) return "self";
  if (r.overdue) return "overdue";
  if (r.done === r.required) return "done";
  return r.done || r.chapters.some((c) => c.learned || c.step || c.attempts) ? "doing" : "new";
}
export type Bar = { id: string; label: string; people: number; done: number; required: number; pct: number };
export type TopicStat = { id: string; need: number; done: number; failed: number; avg: number | null; self: number };
export const SCORE_BINS: [number, number][] = [[0, 49], [50, 69], [70, 79], [80, 89], [90, 100]];

export function summarize(rep: Pick<Report, "groups" | "rows">) {
  const rows = rep.rows, status: Record<PersonStatus, number> = { done: 0, doing: 0, overdue: 0, new: 0, self: 0 };
  const topics = new Map<string, TopicStat & { _s: number[] }>(), scores = SCORE_BINS.map(([lo, hi]) => ({ lo, hi, n: 0 }));
  const T = (id: string) => { const x = topics.get(id) ?? { id, need: 0, done: 0, failed: 0, avg: null, self: 0, _s: [] }; topics.set(id, x); return x; };
  const score = (p: number | null) => { if (p == null) return; const v = Math.max(0, Math.min(100, Math.floor(p))); scores.find((b) => v >= b.lo && v <= b.hi)!.n++; };
  const bars = (key: (r: ReportRow) => [string, string][]) => {
    const m = new Map<string, Bar>();
    for (const r of rows) for (const [id, label] of key(r)) { const x = m.get(id) ?? { id, label, people: 0, done: 0, required: 0, pct: 0 }; x.people++; x.done += r.done; x.required += r.required; m.set(id, x); }
    return [...m.values()].map((x) => ({ ...x, pct: x.required ? Math.round((x.done / x.required) * 100) : 0 })).sort((a, b) => Number(!!b.required) - Number(!!a.required) || a.pct - b.pct || b.people - a.people);
  };
  let learned = 0;
  for (const r of rows) {
    status[personStatus(r)]++;
    for (const c of r.chapters) { const t = T(c.topic_id); t.need++; if (c.done) t.done++; if (c.best != null) { t._s.push(c.best); if (!c.passed) t.failed++; } if (c.learned) learned++; score(c.best); }
    for (const c of r.selfStudy ?? []) { const t = T(c.topic_id); if (c.learned) { t.self++; learned++; } if (c.best != null) t._s.push(c.best); score(c.best); }
  }
  const required = rows.reduce((s, r) => s + r.required, 0), done = rows.reduce((s, r) => s + r.done, 0);
  const gname = new Map(rep.groups.map((g) => [g.id, g.name]));
  const failedOf = (r: ReportRow) => r.chapters.filter((c) => c.best != null && !c.passed && !c.done).length;
  return {
    people: rows.length, status, required, done, learned, pct: required ? Math.round((done / required) * 100) : null, scores,
    topics: [...topics.values()].map(({ _s, ...x }) => ({ ...x, avg: _s.length ? Math.round(_s.reduce((a, b) => a + b, 0) / _s.length) : null }))
      .sort((a, b) => Number(!!b.need) - Number(!!a.need) || (a.need ? a.done / a.need - b.done / b.need || b.need - a.need : b.self - a.self)),
    byGroup: bars((r) => r.groups.filter((g) => gname.has(g)).map((g) => [g, gname.get(g)!])),
    byBranch: bars((r) => [[r.branch || "", r.branch || "—"]]),
    attention: rows.filter((r) => r.overdue || failedOf(r)).map((r) => ({ row: r, name: r.name, overdue: r.overdue, failed: failedOf(r) })).sort((a, b) => b.overdue - a.overdue || b.failed - a.failed),
  };
}
