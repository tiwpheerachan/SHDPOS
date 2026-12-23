"use client";
// ตารางความคืบหน้าการเรียน (ใช้ทั้งหน้าหัวหน้า และลิงก์แชร์เว็บ)
//   รายคน: บทที่ต้องเรียน · ครบ/ทั้งหมด · เรียนจบ · สอบผ่าน · คะแนนเฉลี่ย · เลยกำหนด · กดขยาย = คะแนนรายบท (ดีสุด/ครั้งล่าสุด/จำนวนครั้ง/สถานะ)
import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, AlertTriangle, Search, Download } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { topicById } from "@/lib/guide/registry";
import { downloadExcel, stampFilename } from "@/lib/export";
import type { T3 } from "@/lib/guide/types";
import { Face } from "@/components/guide/people";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

export type Chapter = { topic_id: string; learned: boolean; pending?: number; practice?: number | null; need_practice?: boolean; practiced?: boolean; step: string | null; best: number | null; attempts: number; last_pct: number | null; passed: boolean; pass_pct: number; due: string | null; done: boolean; overdue: boolean };
export type ReportRow = { key?: string; avatar?: string | null; name: string; role: string; branch: string; groups: string[]; chapters: Chapter[]; selfStudy?: { topic_id: string; learned: boolean; best: number | null; attempts: number }[]; required: number; done: number; learned: number; passed: number; overdue: number; avg: number | null; last: string | null };
export type Report = { groups: { id: string; name: string }[]; rows: ReportRow[]; activity?: { d: string; learned: number; tests: number; people: number }[] };

export function LearningReport({ rep, roleL, onPerson, compact }: { rep: Report; roleL?: (r: string) => string; onPerson?: (r: ReportRow) => void; compact?: boolean }) {
  const { L, locale } = useI18n();
  const tx = (t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]);
  const [open, setOpen] = useState<string | null>(null), [q, setQ] = useState(""), [f, setF] = useState<"all" | "pending" | "overdue" | "done">("all");
  const gname = new Map(rep.groups.map((g) => [g.id, g.name]));
  const rows = useMemo(() => rep.rows.filter((r) => {
    const t = q.trim().toLowerCase(); if (t && !`${r.name} ${r.branch} ${r.groups.map((g) => gname.get(g)).join(" ")}`.toLowerCase().includes(t)) return false;
    return f === "all" ? true : f === "pending" ? r.done < r.required : f === "overdue" ? r.overdue > 0 : r.required > 0 && r.done === r.required;
  }), [rep, q, f]); // eslint-disable-line react-hooks/exhaustive-deps
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const rl = roleL ?? ((r: string) => r);
  const st = (c: Chapter) => c.pending ? <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn text-[11px]">⏳ {L("ข้อเขียนรอตรวจ", "Written — to grade", "问答待批改")}</span> : c.done ? <span className="px-2 py-0.5 rounded-full bg-ok/10 text-ok text-[11px]">{L("ผ่าน/ครบ", "Done", "完成")}</span>
    : c.overdue ? <span className="px-2 py-0.5 rounded-full bg-danger/10 text-danger text-[11px]">{L("เลยกำหนด", "Overdue", "逾期")}</span>
    : c.best != null && !c.passed ? <span className="px-2 py-0.5 rounded-full bg-warn/15 text-warn text-[11px]">{L("ไม่ผ่าน — ต้องเรียนใหม่", "Failed — relearn", "未通过 — 需重学")}</span>
    : c.learned ? <span className="px-2 py-0.5 rounded-full bg-brand/10 text-brand text-[11px]">{L("เรียนแล้ว รอสอบ", "Learned — quiz pending", "已学 待测")}</span>
    : c.step ? <span className="px-2 py-0.5 rounded-full bg-surface2 text-[11px]">{L(`กำลังเรียน ${c.step}`, `In progress ${c.step}`, `学习中 ${c.step}`)}</span>
    : <span className="px-2 py-0.5 rounded-full bg-surface2 text-muted text-[11px]">{L("ยังไม่เริ่ม", "Not started", "未开始")}</span>;
  const xls = () => {
    const flat = rows.flatMap((r) => (r.chapters.length ? r.chapters : [null]).map((c) => ({ r, c })));
    downloadExcel(stampFilename("learning-progress"), [
      { key: "name", label: L("ชื่อ", "Name", "姓名"), map: (x: { r: ReportRow }) => x.r.name }, { key: "role", label: L("ตำแหน่ง", "Role", "角色"), map: (x: { r: ReportRow }) => rl(x.r.role) },
      { key: "branch", label: L("สาขา", "Branch", "门店"), map: (x: { r: ReportRow }) => x.r.branch }, { key: "groups", label: L("กลุ่ม", "Groups", "小组"), map: (x: { r: ReportRow }) => x.r.groups.map((g) => gname.get(g)).filter(Boolean).join(", ") },
      { key: "progress", label: L("ครบ/ทั้งหมด", "Done/required", "完成/必修"), map: (x: { r: ReportRow }) => `${x.r.done}/${x.r.required}` },
      { key: "topic", label: L("บท", "Chapter", "章节"), map: (x: { c: Chapter | null }) => (x.c ? tx(topicById(x.c.topic_id)?.title) : "") },
      { key: "learned", label: L("เรียนจบ", "Learned", "学完"), map: (x: { c: Chapter | null }) => (x.c?.learned ? "✓" : "") },
      { key: "practice", label: L("แบบฝึก %", "Practice %", "练习%"), map: (x: { c: Chapter | null }) => (x.c?.practice ?? "") },
      { key: "best", label: L("คะแนนดีสุด %", "Best %", "最佳%"), map: (x: { c: Chapter | null }) => (x.c?.best ?? "") },
      { key: "last", label: L("ครั้งล่าสุด %", "Last %", "最近%"), map: (x: { c: Chapter | null }) => (x.c?.last_pct ?? "") },
      { key: "attempts", label: L("จำนวนครั้ง", "Attempts", "次数"), map: (x: { c: Chapter | null }) => (x.c?.attempts ?? "") },
      { key: "pass", label: L("เกณฑ์ผ่าน %", "Pass %", "及格%"), map: (x: { c: Chapter | null }) => (x.c?.pass_pct ?? "") },
      { key: "status", label: L("สถานะ", "Status", "状态"), map: (x: { c: Chapter | null }) => (!x.c ? "" : x.c.done ? L("ครบ", "Done", "完成") : x.c.overdue ? L("เลยกำหนด", "Overdue", "逾期") : x.c.best != null && !x.c.passed ? L("ไม่ผ่าน", "Failed", "未通过") : x.c.learned ? L("รอสอบ", "Quiz pending", "待测") : L("ยังไม่ครบ", "Pending", "未完成")) },
      { key: "due", label: L("กำหนดส่ง", "Due", "截止"), map: (x: { c: Chapter | null }) => x.c?.due ?? "" },
    ], flat);
  };
  const chip = (v: typeof f, t: string, n: number) => <button onClick={() => setF(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${f === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t} <span className="tnum">{n}</span></button>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-60"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / สาขา / กลุ่ม", "Search name / branch / group", "搜索")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">{chip("all", L("ทั้งหมด", "All", "全部"), rep.rows.length)}{chip("pending", L("ยังค้าง", "Pending", "未完成"), rep.rows.filter((r) => r.done < r.required).length)}{chip("overdue", L("เลยกำหนด", "Overdue", "逾期"), rep.rows.filter((r) => r.overdue > 0).length)}{chip("done", L("ครบแล้ว", "Done", "已完成"), rep.rows.filter((r) => r.required > 0 && r.done === r.required).length)}</div>
        <button onClick={xls} disabled={!rows.length} data-guide="learn-report-excel" className="ml-auto h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
        {roleL ? <OpenInSheetButton size="sm" from={xls} disabled={!rows.length} title={L("ความคืบหน้าการเรียน", "Learning progress", "学习进度")} /> : null /* ลิงก์สาธารณะ (/share/learning) ไม่แสดง */}
      </div>
      <div className={`rounded-2xl border border-line bg-surface overflow-auto ${compact ? "" : "max-h-[66vh]"}`} data-guide="learn-report-table">
        <table className="w-full min-w-[900px] text-[12.5px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-brand text-white"><tr>{["", L("ชื่อ", "Name", "姓名"), L("ตำแหน่ง · สาขา", "Role · branch", "角色·门店"), L("กลุ่ม", "Group", "小组"), L("ความคืบหน้า", "Progress", "进度"), L("เรียนจบ", "Learned", "学完"), L("สอบผ่าน", "Passed", "通过"), L("เฉลี่ย", "Avg", "平均"), L("ล่าสุด", "Last", "最近")].map((h, i) => <th key={i} className={`px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap ${i >= 5 && i <= 7 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, idx) => {
            const k = r.key ?? `${r.name}-${idx}`, isOpen = open === k;
            return (
              <Fragment key={k}>
                <tr onClick={() => (onPerson ? onPerson(r) : setOpen(isOpen ? null : k))} className="cursor-pointer hover:bg-surface2/60">
                  <td className="pl-3 py-2 border-b border-line/60 w-6 text-muted">{onPerson ? null : isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                  <td className="px-3 py-2 border-b border-line/60 font-medium"><span className="flex items-center gap-2">{r.avatar !== undefined ? <Face src={r.avatar} name={r.name} size={26} /> : null}{r.name}</span></td>
                  <td className="px-3 py-2 border-b border-line/60 text-muted whitespace-nowrap">{rl(r.role)}{r.branch ? ` · ${r.branch}` : ""}</td>
                  <td className="px-3 py-2 border-b border-line/60 text-[11.5px]">{r.groups.map((g) => gname.get(g)).filter(Boolean).join(", ") || "—"}</td>
                  <td className="px-3 py-2 border-b border-line/60 min-w-[180px]">{r.required ? <div className="flex items-center gap-2"><div className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><div className={`h-full rounded-full ${r.done === r.required ? "bg-ok" : r.overdue ? "bg-danger" : "bg-brand"}`} style={{ width: `${(r.done / r.required) * 100}%` }} /></div><span className="tnum text-[11.5px] whitespace-nowrap">{r.done}/{r.required}</span>{r.overdue ? <span className="text-[10.5px] text-danger font-semibold inline-flex items-center gap-0.5"><AlertTriangle size={10} />{r.overdue}</span> : null}</div> : <span className="text-[11.5px] text-muted">{L("เรียนเอง", "Self-study", "自学")}</span>}</td>
                  <td className="px-3 py-2 border-b border-line/60 text-right tnum">{r.learned + (r.selfStudy?.filter((x) => x.learned).length ?? 0) || "—"}</td>
                  <td className="px-3 py-2 border-b border-line/60 text-right tnum">{r.passed || "—"}</td>
                  <td className="px-3 py-2 border-b border-line/60 text-right tnum">{r.avg == null ? "—" : `${Math.round(r.avg)}%`}</td>
                  <td className="px-3 py-2 border-b border-line/60 text-muted whitespace-nowrap">{fmt(r.last)}</td>
                </tr>
                {isOpen ? (
                  <tr><td colSpan={9} className="bg-surface2/40 px-4 py-3 border-b border-line/60">
                    {r.chapters.length ? (
                      <table className="w-full text-[12px]"><thead><tr className="text-muted">{[L("บท", "Chapter", "章节"), L("เรียน", "Learned", "学习"), L("แบบฝึก", "Practice", "练习"), L("ดีสุด", "Best", "最佳"), L("ล่าสุด", "Last", "最近"), L("ครั้ง", "Tries", "次数"), L("เกณฑ์", "Pass", "及格"), L("กำหนดส่ง", "Due", "截止"), L("สถานะ", "Status", "状态")].map((h, i) => <th key={i} className="text-left font-medium py-1 pr-3">{h}</th>)}</tr></thead>
                        <tbody>{r.chapters.map((c) => <tr key={c.topic_id} className="border-t border-line/50"><td className="py-1.5 pr-3">{tx(topicById(c.topic_id)?.title)}</td><td className="pr-3">{c.learned ? "✓" : c.step ?? "—"}</td><td className={`pr-3 tnum ${c.practice == null ? "text-muted" : c.practiced ? "text-ok" : "text-warn"}`}>{c.practice == null ? (c.need_practice ? L("ยังไม่ฝึก", "not yet", "未练") : "—") : `${Math.round(c.practice)}%`}</td><td className={`pr-3 tnum font-semibold ${c.best == null ? "" : c.passed ? "text-ok" : "text-warn"}`}>{c.best == null ? "—" : `${Math.round(c.best)}%`}</td><td className="pr-3 tnum">{c.last_pct == null ? "—" : `${Math.round(c.last_pct)}%`}</td><td className="pr-3 tnum">{c.attempts || "—"}</td><td className="pr-3 tnum">{c.pass_pct}%</td><td className="pr-3">{c.due ?? "—"}</td><td>{st(c)}</td></tr>)}</tbody></table>
                    ) : <p className="text-[12px] text-muted">{L("ยังไม่ได้ถูกกำหนดบท", "No required chapters", "无必修章节")}</p>}
                    {r.selfStudy?.length ? <p className="mt-2 text-[11.5px] text-muted">{L("เรียนเองเพิ่ม", "Also self-studied", "另自学")}: {r.selfStudy.map((x) => `${tx(topicById(x.topic_id)?.title)}${x.best != null ? ` (${Math.round(x.best)}%)` : ""}`).join(" · ")}</p> : null}
                  </td></tr>
                ) : null}
              </Fragment>);
          })}</tbody>
        </table>
        {!rows.length ? <p className="py-10 text-center text-sm text-muted">{L("ยังไม่มีผู้เรียนในกลุ่มนี้ — เพิ่มสมาชิกและกำหนดบทที่ต้องเรียน", "No learners yet — add members and assign chapters", "暂无学员 — 请添加成员并分配章节")}</p> : null}
      </div>
    </div>
  );
}
