"use client";
// เป้ายอดขายรายสาขา × เดือน (0183) — พิมพ์/วางจาก Excel ได้ · เห็นยอดเดือนก่อนไว้เทียบ
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { PageViews } from "@/components/admin/page-views";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { bkkToday } from "@/lib/count-schedule";
import { achColor, baht, type BrandRef } from "./daily-reports";
import { NotReady, api, errText } from "./form-text";

type Row = { branch_id: string; name: string; brand_id: string | null; target: number | null; mtd: number; forecast: number | null; prev: number; prev_target: number | null };
type Payload = { ready: boolean; month: string; can: boolean; rows: Row[] };
const move = (m: string, n: number) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);
const parse = (s: string) => { const v = s.replace(/[^\d.]/g, ""); return v === "" ? null : Number(v); };
export function SalesTargets({ brands, slim, only }: { brands: BrandRef[]; /** แบบย่อในหน้าสร้างฟอร์ม: เหลือสาขา เป้า และเป้าเดือนก่อน */ slim?: boolean; /** เฉพาะสาขาเหล่านี้ */ only?: string[] }) {
  const L = useL(), toast = useToast(), [month, setMonth] = useState(() => bkkToday().slice(0, 7)), [brand, setBrand] = useState<string[]>([]), [d, setD] = useState<Payload | null>(null), [edit, setEdit] = useState<Record<string, string>>({}), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setD(await api<Payload>(`/api/forms/targets?month=${month}`)); setEdit({}); setErr(""); } catch (e) { setErr(errText(e)); } }, [month]);
  useEffect(() => { void load(); }, [load]);
  const rows = useMemo(() => (d?.rows ?? []).filter((r) => (!only || only.includes(r.branch_id)) && (!brand.length || (r.brand_id && brand.includes(r.brand_id)))), [d, brand, only]);
  const val = (r: Row) => (r.branch_id in edit ? parse(edit[r.branch_id]) : r.target), dirty = (d?.rows ?? []).filter((r) => r.branch_id in edit && val(r) !== r.target), bad = dirty.some((r) => { const v = val(r); return v !== null && !(v > 0); });
  if (d && !d.ready) return <NotReady n="0183" />;
  if (!d) return err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : <Skeleton className="h-72" />;
  const paste = (i: number, e: React.ClipboardEvent) => { const t = e.clipboardData.getData("text").split(/\r?\n/).map((x) => x.split("\t")[0].trim()).filter((x, k, a) => x || k < a.length - 1); if (t.length < 2) return; e.preventDefault(); setEdit((o) => ({ ...o, ...Object.fromEntries(rows.slice(i, i + t.length).map((r, k) => [r.branch_id, t[k]])) })); };
  const save = async () => { setBusy(true); try { await api("/api/forms/targets", { month, rows: dirty.map((r) => ({ branch_id: r.branch_id, amount: val(r), was: r.target })) }); toast.push({ tone: "ok", title: L("บันทึกเป้าแล้ว", "Targets saved", "目标已保存") }); await load(); } catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Couldn't save", "保存失败"), body: errText(e) }); } finally { setBusy(false); } };
  const go = (m: string) => { if (dirty.length) { toast.push({ tone: "warn", title: L("ยังมีเป้าที่ไม่ได้บันทึก", "You have unsaved targets", "有未保存的目标") }); return; } setD(null); setMonth(m); };
  const total = rows.reduce((a, r) => a + (val(r) ?? 0), 0), mtd = rows.reduce((a, r) => a + r.mtd, 0), aimed = rows.reduce((a, r) => a + (val(r) ? r.mtd : 0), 0), prev = rows.reduce((a, r) => a + r.prev, 0), [y, mm] = month.split("-"), st = { brand };
  return (
    <div className="space-y-4" data-guide="sales-targets">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" aria-label={L("เดือนก่อน", "Previous month", "上月")} onClick={() => go(move(month, -1))}><ChevronLeft size={15} /></Button><b className="min-w-[80px] text-center text-[14px] tnum">{Number(mm)}/{y}</b><Button size="icon" aria-label={L("เดือนถัดไป", "Next month", "下月")} onClick={() => go(move(month, 1))}><ChevronRight size={15} /></Button>
        {slim ? null : <><DropdownFilter label={L("แบรนด์", "Brand", "品牌")} options={brands.map((b) => ({ value: b.id, label: b.name }))} selected={brand} onChange={setBrand} />
        <PageViews<typeof st> param="saved" report="sales-targets" state={st} onApply={(v) => setBrand(v.brand ?? [])} /></>}
        {d.can ? <span className="ml-auto flex flex-wrap gap-2"><Button size="sm" onClick={() => setEdit((o) => ({ ...o, ...Object.fromEntries(rows.filter((r) => val(r) === null && r.prev_target).map((r) => [r.branch_id, String(r.prev_target)])) }))}>{L("ใช้เป้าเดือนก่อนในช่องว่าง", "Fill blanks from last month", "空白处沿用上月目标")}</Button>
          {dirty.length ? <Button size="sm" variant="ghost" onClick={() => setEdit({})}>{L("ไม่บันทึก", "Discard", "放弃")}</Button> : null}<Button size="sm" variant="primary" loading={busy} disabled={!dirty.length || bad} onClick={() => void save()}>{dirty.length ? L(`บันทึก ${dirty.length} สาขา`, `Save ${dirty.length}`, `保存 ${dirty.length} 家`) : L("บันทึก", "Save", "保存")}</Button></span> : null}
      </div>
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}
      {slim ? <ul className="max-h-[300px] overflow-y-auto rounded-xl border border-line divide-y divide-line">{rows.map((r, i) => <li key={r.branch_id} className="flex items-center gap-3 px-3 py-1.5"><span className="flex-1 min-w-0"><span className="block truncate text-[13px]">{r.name}</span><span className="block text-[11.5px] text-muted tnum">{L("เดือนก่อน", "Last month", "上月")} {r.prev_target === null ? "–" : baht(r.prev_target)}</span></span>
        {d.can ? <input aria-label={L(`เป้า ${r.name}`, `Target for ${r.name}`, `${r.name} 目标`)} inputMode="numeric" value={edit[r.branch_id] ?? (r.target === null ? "" : r.target.toLocaleString("en-US"))} onPaste={(e) => paste(i, e)} onChange={(e) => setEdit((o) => ({ ...o, [r.branch_id]: e.target.value }))} placeholder="–" className="input h-9 w-32 text-right tnum text-[13.5px]" /> : <span className="tnum text-[13.5px]">{r.target === null ? "–" : baht(r.target)}</span>}</li>)}{rows.length ? null : <li className="px-3 py-3 text-[12.5px] text-muted">{L("ไม่พบสาขา", "No branches found", "未找到门店")}</li>}</ul> : (
      <div className="overflow-auto max-h-[calc(100dvh-16rem)] rounded-2xl border border-line bg-surface"><table className="w-full min-w-[820px] text-[13px] border-separate border-spacing-0">
        <thead><tr>{[L("สาขา", "Branch", "门店"), L("เป้าเดือนนี้", "Target", "本月目标"), L("ขายได้แล้ว", "Sales so far", "已售"), L("สำเร็จ", "Reached", "达成"), L("คาดการณ์สิ้นเดือน", "Forecast", "月末预测"), L("เดือนก่อนขายได้", "Last month's sales", "上月销售"), L("เป้าเดือนก่อน", "Last target", "上月目标")].map((h, i) => <th key={h} scope="col" className={`sticky top-0 bg-surface2 border-b border-line px-3 py-2 font-medium text-muted ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => { const t = val(r), a = t ? r.mtd / t : null, ch = r.branch_id in edit && t !== r.target; return (
          <tr key={r.branch_id} className="[&>td]:border-b [&>td]:border-line [&>td]:px-3 [&>td]:py-1.5"><td>{r.name}</td>
            <td className="text-right">{d.can ? <input aria-label={L(`เป้า ${r.name}`, `Target for ${r.name}`, `${r.name} 目标`)} inputMode="numeric" value={edit[r.branch_id] ?? (r.target === null ? "" : r.target.toLocaleString("en-US"))} onPaste={(e) => paste(i, e)} onChange={(e) => setEdit((o) => ({ ...o, [r.branch_id]: e.target.value }))} placeholder="–" className={`input h-9 w-32 text-right tnum ${ch ? "!border-brand" : ""}`} /> : <span className="tnum">{r.target === null ? "–" : baht(r.target)}</span>}</td>
            <td className="text-right tnum">{baht(r.mtd)}</td><td className="text-right tnum">{a === null ? "–" : <span className="inline-flex items-center gap-2"><span className="w-16 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, a * 100)}%`, background: achColor(a) }} /></span>{Math.round(a * 100)}%</span>}</td>
            <td className="text-right tnum">{r.forecast === null ? "–" : baht(r.forecast)}</td><td className="text-right tnum">{baht(r.prev)}</td><td className="text-right tnum text-muted">{r.prev_target === null ? "–" : baht(r.prev_target)}</td></tr>); })}</tbody>
        <tfoot><tr className="[&>td]:px-3 [&>td]:py-2 font-semibold tnum text-right"><td className="text-left">{L(`รวม ${rows.length} สาขา`, `${rows.length} branches`, `共 ${rows.length} 家`)}</td><td>{baht(total)}</td><td>{baht(mtd)}</td><td>{total ? `${Math.round((aimed / total) * 100)}%` : "–"}</td><td /><td>{baht(prev)}</td><td /></tr></tfoot>
      </table></div>)}
      <p className="text-[12.5px] text-muted">{d.can ? L("วางตัวเลขหลายแถวจาก Excel ลงในช่องเป้าได้ ลำดับตามแถวที่เห็น · ลบตัวเลขออก = ยกเลิกเป้า", "Paste several rows from Excel into a target cell; they fill downward. Clear a cell to remove the target.", "可从 Excel 粘贴多行到目标单元格，向下填充；清空即取消目标。") : L("ดูได้อย่างเดียว ต้องมีสิทธิ์ “ตั้งเป้ายอดขายรายสาขา” จึงจะแก้ได้", "View only; you need the sales target permission to edit", "仅可查看，需「设置门店销售目标」权限才能编辑")}</p>
    </div>
  );
}
