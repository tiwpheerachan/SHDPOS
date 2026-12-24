"use client";
// รายงานขายประจำวันทุกสาขา (หลังบ้าน) — ซ้าย: สาขาของวันนั้นกับความคืบหน้าเทียบเป้า · ขวา: ใบรายงาน โหลดได้
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { PageViews } from "@/components/admin/page-views";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import type { DailyReport } from "@/lib/daily-report";
import { DailySheetCard, saveXlsx } from "./daily-sheet-view";
import { ShareResult } from "./share-result";
import { NotReady, ShareButtons, api, dayText, errText, runLink } from "./form-text";

type Payload = { ready: boolean; can_share?: boolean; today: string; reports: DailyReport[] };
export type BrandRef = { id: string; name: string; logo?: string | null };
export const baht = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;
/** แถบเทียบเป้า: เขียว ถึงเป้า · เหลือง เกินครึ่ง · ส้ม ต่ำกว่าครึ่ง (มีตัวเลขกำกับเสมอ) */
export const achColor = (a: number) => (a >= 1 ? "rgb(var(--viz-3))" : a >= 0.5 ? "rgb(var(--viz-4))" : "rgb(var(--viz-2))");

export function DailyReports({ day0, branches, brands }: { day0?: string; branches: { id: string; name: string; brands: string[] }[]; brands: BrandRef[] }) {
  const L = useL(), toast = useToast(), today = bkkToday();
  const [from, setFrom] = useState(day0 ?? today), [to, setTo] = useState(day0 ?? today), [brand, setBrand] = useState<string[]>([]), [branch, setBranch] = useState<string[]>([]), [state, setState] = useState<string[]>([]), [open, setOpen] = useState<string | null>(null);
  const [d, setD] = useState<Payload | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [load0, setLoad0] = useState(false);
  const load = useCallback(async () => { setLoad0(true); try { setD(await api<Payload>(`/api/forms/report?from=${from}&to=${to}`)); setErr(""); } catch (e) { setErr(errText(e)); } finally { setLoad0(false); } }, [from, to]);
  useEffect(() => { void load(); }, [load]);
  const list = useMemo(() => { const bm = new Map(branches.map((b) => [b.id, b])); return (d?.reports ?? []).filter((r) => (!brand.length || (r.brand_id ? brand.includes(r.brand_id) : bm.get(r.branch_id)?.brands.some((x) => brand.includes(x)))) && (!branch.length || branch.includes(r.branch_id)) && (!state.length || state.includes(r.status === "reviewed" ? "sent" : r.status))); }, [d, brand, branch, state, branches]);
  const shift = (n: number) => { const len = dayNum(to) - dayNum(from) + 1, f = dayStr(dayNum(from) + n * len); if (f > today) return; setFrom(f); setTo(dayStr(dayNum(f) + len - 1)); };
  const cur = list.find((r) => r.key === open) ?? list[0], multi = from !== to, st = { brand, branch, state }, sent = list.filter((r) => r.status === "sent" || r.status === "reviewed").length, sum = list.reduce((a, r) => a + (r.sales?.today ?? 0), 0);
  const stateText = (s: DailyReport["status"]) => ({ sent: L("ส่งแล้ว", "Sent", "已提交"), reviewed: L("ตรวจแล้ว", "Reviewed", "已审核"), waiting: L("ยังไม่ส่ง", "Not sent", "未提交"), none: L("ไม่มีฟอร์ม", "No form", "无表单") })[s];
  if (d && !d.ready) return <NotReady n="0183" />;
  return (
    <div className="space-y-4" data-guide="daily-reports">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" aria-label={L("ก่อนหน้า", "Previous", "上一段")} onClick={() => shift(-1)}><ChevronLeft size={15} /></Button>
        <span className="inline-flex items-center gap-1 text-[12.5px]"><input type="date" aria-label={L("ตั้งแต่วันที่", "From", "从")} value={from} max={today} onChange={(e) => { const v = e.target.value; if (!v) return; setFrom(v); if (to < v || dayNum(to) - dayNum(v) > 31) setTo(v); }} className="h-9 rounded-xl border border-line bg-surface px-2" />–<input type="date" aria-label={L("ถึงวันที่", "To", "至")} value={to} min={from} max={dayStr(Math.min(dayNum(today), dayNum(from) + 31))} onChange={(e) => e.target.value && setTo(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2" /></span>
        <Button size="icon" aria-label={L("ถัดไป", "Next", "下一段")} disabled={to >= today} onClick={() => shift(1)}><ChevronRight size={15} /></Button>
        {to !== today || multi ? <Button size="sm" variant="ghost" onClick={() => { setFrom(today); setTo(today); }}>{L("วันนี้", "Today", "今天")}</Button> : null}
        <DropdownFilter label={L("แบรนด์", "Brand", "品牌")} options={brands.map((b) => ({ value: b.id, label: b.name }))} selected={brand} onChange={setBrand} />
        <DropdownFilter label={L("สาขา", "Branch", "门店")} options={branches.filter((b) => !brand.length || b.brands.some((x) => brand.includes(x))).map((b) => ({ value: b.id, label: b.name }))} selected={branch} onChange={setBranch} />
        <DropdownFilter label={L("การส่ง", "Sent?", "提交")} options={[{ value: "sent", label: L("ส่งแล้ว", "Sent", "已提交") }, { value: "waiting", label: L("ยังไม่ส่ง", "Not sent", "未提交") }, { value: "none", label: L("ไม่มีฟอร์ม", "No form", "无表单") }]} selected={state} onChange={setState} />
        <PageViews<typeof st> param="saved" report="daily-reports" state={st} onApply={(v) => { setBrand(v.brand ?? []); setBranch(v.branch ?? []); setState(v.state ?? []); }} />
        <Button data-guide="daily-excel-all" size="sm" variant="primary" className="ml-auto" disabled={!list.length || busy} loading={busy} onClick={() => { setBusy(true); void saveXlsx(list).catch((e) => toast.push({ tone: "danger", title: L("ดาวน์โหลดไม่สำเร็จ", "Download failed", "下载失败"), body: errText(e) })).finally(() => setBusy(false)); }}><FileSpreadsheet size={14} />{L(`Excel ทั้ง ${list.length} ใบ`, `Excel, all ${list.length}`, `Excel 全部 ${list.length} 份`)}</Button>
      </div>
      {list.length > 200 ? <p className="text-[12.5px] text-muted">{L("Excel ทำใบแยกได้ 200 ใบแรก ส่วนแผ่นสรุปมีครบทุกแถว", "Excel includes the first 200 sheets; the summary has every row", "Excel 含前 200 份明细，汇总表包含全部")}</p> : null}
      {err ? <p role="alert" className="text-[13px] text-danger">{err} <button type="button" className="underline" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</button></p> : null}
      {!d && !err ? <Skeleton className="h-96" /> : null}
      {d?.ready ? (
        <div className={`grid grid-cols-1 xl:grid-cols-[330px_minmax(0,1fr)] gap-5 items-start ${load0 ? "opacity-60" : ""}`}>
          <div className="rounded-2xl border border-line bg-surface overflow-hidden min-w-0">
            <p className="px-4 py-3 text-[13px] border-b border-line"><b>{L(`ส่งแล้ว ${sent} จาก ${list.length} ใบ`, `${sent} of ${list.length} sent`, `已提交 ${sent}/${list.length}`)}</b>{list.some((r) => r.sales) ? <span className="text-muted tnum"> · {baht(sum)}</span> : null}</p>
            <ul className="max-h-[320px] xl:max-h-[calc(100dvh-19rem)] overflow-y-auto divide-y divide-line">{list.map((r) => { const a = r.sales?.ach ?? null, on = cur?.key === r.key; return (
              <li key={r.key}><button type="button" aria-pressed={on} onClick={() => setOpen(r.key)} className={`w-full text-left px-4 py-2.5 ${on ? "bg-brand/[.07]" : "hover:bg-surface2/60"}`}>
                <span className="flex items-baseline gap-2"><span className="text-[13.5px] font-medium truncate flex-1">{r.branch_name}</span><span className="text-[12.5px] tnum">{r.sales ? baht(r.sales.today) : "–"}</span></span>
                <span className="mt-1.5 flex items-center gap-2"><span className="h-1.5 flex-1 rounded-full bg-surface2 overflow-hidden">{a !== null ? <span className="block h-full rounded-full" style={{ width: `${Math.min(100, a * 100)}%`, background: achColor(a) }} /> : null}</span><span className="text-[11.5px] tnum text-muted w-[92px] text-right">{a === null ? L("ยังไม่ตั้งเป้า", "No target", "未设目标") : L(`${Math.round(a * 100)}% ของเดือน`, `${Math.round(a * 100)}% of month`, `月目标 ${Math.round(a * 100)}%`)}</span></span>
                <span className="mt-1 flex gap-2 text-[11.5px] text-muted">{multi ? <span>{dayText(r.day, L)}</span> : null}<span className="inline-flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full" style={{ background: r.status === "waiting" ? "rgb(var(--viz-2))" : r.status === "none" ? "rgb(var(--c-muted)/.5)" : "rgb(var(--viz-3))" }} />{stateText(r.status)}</span>{r.walkins !== null ? <span className="tnum">{L(`เข้า ${r.walkins} กลุ่ม`, `${r.walkins} groups`, `${r.walkins} 组`)}</span> : null}{r.by ? <span className="truncate">{r.by}</span> : null}</span>
              </button></li>); })}{list.length ? null : <li className="px-4 py-10 text-center text-[13px] text-muted">{L("ไม่มีรายงานตามตัวกรองนี้", "No reports match these filters", "没有符合筛选的报告")}</li>}</ul>
          </div>
          {cur ? <DailySheetCard key={cur.key} r={cur} actions={cur.run_id ? <>{d.can_share && (cur.status === "sent" || cur.status === "reviewed") ? <ShareResult runId={cur.run_id} title={`${cur.branch_name} · ${dayText(cur.day, L)}`} sales /> : null}<ShareButtons href={runLink(cur.run_id)} label={`Daily Sales Report · ${cur.branch_name} · ${dayText(cur.day, L)}`} /></> : null} /> : null}
        </div>
      ) : null}
    </div>
  );
}
