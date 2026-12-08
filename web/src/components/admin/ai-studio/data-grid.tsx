"use client";
import { tr } from "@/lib/i18n/tr";
import { tx } from "@/lib/ai/studio/i18n";
// =====================================================================
// ตารางข้อมูลแบบ Excel (แท็บ "ตารางข้อมูล" ในหน้าผู้ช่วย AI) — ดูข้อมูลจริงที่อยู่หลังแดชบอร์ด
//   เลือกชุดข้อมูล · ค้นหาทุกคอลัมน์ · หาคอลัมน์จากชื่อ · กดหัวคอลัมน์ = กรอง (ติ๊กค่า / ช่วงตัวเลข / มีคำว่า) + เรียง
//   ซ่อน/แสดงคอลัมน์ · แถวผลรวม/นับ · ใช้ตัวกรองทั้งแดชบอร์ดด้วย (เปิด/ปิดได้) · ส่งออก Excel ตามที่กรอง · แบ่งหน้า
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search, Filter as FilterIcon, ArrowUp, ArrowDown, Columns3, FileDown, X, ChevronLeft, ChevronRight, Check, Link2, Share2, Copy, FileSpreadsheet, FileText, Users, Sheet } from "lucide-react";
import { filterMatch } from "./dash-filter-bar";
import type { Dataset, Field, Filter } from "@/lib/ai/studio/types";
import { downloadExcel } from "@/lib/export";
import { useOpenInSheet } from "@/components/admin/open-in-sheet-button";

type L3 = (th: string, en: string, zh: string) => string;
type CF = { values?: string[]; min?: number | null; max?: number | null; text?: string };
/** การตั้งค่าตาราง (บันทึกไปกับแดชบอร์ด / ใส่ในลิงก์ได้) */
export type GridState = { dsId?: string; hidden?: string[]; cf?: Record<string, CF>; sort?: { k: string; dir: 1 | -1 } | null; q?: string; useGlobals?: boolean };
const PER = 100;
const show = (v: unknown, f: Field) => {
  if (v === null || v === undefined || v === "") return "—";
  if (f.type === "number") { const n = Number(v); return f.unit === "thb" ? `฿${n.toLocaleString("th-TH", { maximumFractionDigits: 2 })}` : n.toLocaleString("th-TH", { maximumFractionDigits: 2 }); }
  if (f.type === "boolean") return v ? tr("ใช่", "Yes", "是") : tr("ไม่", "No", "否");
  return String(v).replace(/^\d-(?=\D)/, "");
};

export function DataGrid({ datasets, globals, L, state, onState, onShareDashboard, onToast }: { datasets: Dataset[]; globals: Filter[]; L: L3; state?: GridState; onState?: (s: GridState) => void; onShareDashboard?: () => void; onToast?: (msg: string) => void }) {
  const [dsId, setDsId] = useState(state?.dsId && datasets.some((d) => d.id === state.dsId) ? state.dsId : datasets[0]?.id ?? "");
  const ds = datasets.find((d) => d.id === dsId) ?? datasets[0];
  const [q, setQ] = useState(state?.q ?? ""), [colQ, setColQ] = useState(""), [useGlobals, setUseGlobals] = useState(state?.useGlobals ?? true);
  const [cf, setCf] = useState<Record<string, CF>>(state?.cf ?? {});
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(state?.sort ?? null);
  const [hidden, setHidden] = useState<Set<string>>(new Set(state?.hidden ?? []));
  const [dlOpen, setDlOpen] = useState(false), [shOpen, setShOpen] = useState(false);
  const sheet = useOpenInSheet();
  const first = useRef(true);
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState<{ k: string; rect: DOMRect } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  useEffect(() => { if (first.current) { first.current = false; return; } setCf({}); setSort(null); setHidden(new Set()); setPage(0); setQ(""); }, [dsId]);
  useEffect(() => { onState?.({ dsId, hidden: [...hidden], cf, sort, q, useGlobals }); }, [dsId, hidden, cf, sort, q, useGlobals]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(0); }, [q, cf, useGlobals]);
  const fields = ds?.fields ?? [];
  const inRange = (r: Record<string, unknown>) => !ds?.timeField || !ds.range || (String(r[ds.timeField] ?? "") >= ds.range.from && String(r[ds.timeField] ?? "") <= ds.range.to);
  const gl = useGlobals ? globals.filter((g) => (g.op === "eq" || g.op === "in") && !g.bucket && fields.some((f) => f.key === g.field)) : [];
  const rows = useMemo(() => {
    if (!ds) return [] as Record<string, unknown>[];
    const ql = q.trim().toLowerCase();
    let out = (ds.rows as Record<string, unknown>[]).filter((r) => {
      if (!inRange(r)) return false;
      for (const g of gl) if (!filterMatch(g, r[g.field])) return false;
      for (const [k, f] of Object.entries(cf)) {
        const v = r[k];
        if (f.values?.length && !f.values.includes(String(v ?? "—"))) return false;
        if (f.min != null && !(Number(v) >= f.min)) return false;
        if (f.max != null && !(Number(v) <= f.max)) return false;
        if (f.text && !String(v ?? "").toLowerCase().includes(f.text.toLowerCase())) return false;
      }
      if (ql && !fields.some((f) => String(r[f.key] ?? "").toLowerCase().includes(ql))) return false;
      return true;
    });
    if (sort) { const f = fields.find((x) => x.key === sort.k); out = [...out].sort((a, b) => { const x = a[sort.k], y = b[sort.k]; if (f?.type === "number") return (Number(x ?? -Infinity) - Number(y ?? -Infinity)) * sort.dir; return String(x ?? "").localeCompare(String(y ?? ""), "th") * sort.dir; }); }
    return out;
  }, [ds, q, cf, sort, gl.map((g) => `${g.field}=${JSON.stringify(g.value)}`).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ds) return <p className="text-sm text-muted p-6 text-center">{L("เปิดชุดข้อมูลด้านบนก่อน", "Enable a dataset above first", "请先启用数据")}</p>;
  const cols = fields.filter((f) => !hidden.has(f.key));
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const view = rows.slice(page * PER, page * PER + PER);
  const sums = Object.fromEntries(cols.filter((f) => f.type === "number" && f.unit !== "days").map((f) => [f.key, rows.reduce((s, r) => s + (Number(r[f.key]) || 0), 0)]));
  const active = Object.entries(cf).filter(([, f]) => f.values?.length || f.min != null || f.max != null || f.text);
  const stamp = new Date().toISOString().slice(0, 10);
  const asRows = (rs: Record<string, unknown>[], cs: Field[]) => rs.map((r) => Object.fromEntries(cs.map((f) => [f.key, f.type === "number" ? r[f.key] : show(r[f.key], f)])));
  const xls = (rs: Record<string, unknown>[], cs: Field[], tag: string) => { downloadExcel(`${ds.id}-${tag}-${stamp}.xls`, cs.map((f) => ({ key: f.key, label: f.label })), asRows(rs, cs), ds.label); onToast?.(L(`ดาวน์โหลด ${rs.length.toLocaleString()} แถว × ${cs.length} คอลัมน์แล้ว`, `Downloaded ${rs.length} × ${cs.length}`, "已下载")); setDlOpen(false); };
  const csvCell = (v: unknown) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const csv = (rs: Record<string, unknown>[], cs: Field[]) => {
    const body = [cs.map((f) => csvCell(f.label)).join(","), ...rs.map((r) => cs.map((f) => csvCell(f.type === "number" ? r[f.key] : show(r[f.key], f) === "—" ? "" : show(r[f.key], f))).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + body], { type: "text/csv;charset=utf-8" })); a.download = `${ds.id}-${stamp}.csv`; a.click(); URL.revokeObjectURL(a.href);
    onToast?.(L(`ดาวน์โหลด CSV ${rs.length.toLocaleString()} แถวแล้ว`, `CSV downloaded`, "已下载")); setDlOpen(false);
  };
  const copyTsv = async () => {
    const rs = rows.slice(0, 5000);
    const t = [cols.map((f) => f.label).join("\t"), ...rs.map((r) => cols.map((f) => (f.type === "number" ? String(r[f.key] ?? "") : show(r[f.key], f)).replace(/[\t\n]/g, " ")).join("\t"))].join("\n");
    try { await navigator.clipboard.writeText(t); onToast?.(L(`คัดลอก ${rs.length.toLocaleString()} แถวแล้ว — วางใน Google Sheets/Excel ได้เลย`, `Copied ${rs.length} rows`, "已复制")); } catch { onToast?.(L("คัดลอกไม่สำเร็จ", "Copy failed", "复制失败")); }
    setDlOpen(false);
  };
  const copyLink = async () => {
    const u = new URL(window.location.href);
    u.searchParams.set("canvas", "grid");
    u.searchParams.set("grid", btoa(unescape(encodeURIComponent(JSON.stringify({ dsId, hidden: [...hidden], cf, sort, q, useGlobals })))));
    try { await navigator.clipboard.writeText(u.toString()); onToast?.(L("คัดลอกลิงก์แล้ว — เปิดตารางนี้พร้อมคอลัมน์/ตัวกรองเดียวกัน (ผู้เปิดต้องล็อกอิน และเห็นข้อมูลตามสิทธิ์ตัวเอง)", "Link copied (viewers need to log in)", "已复制链接")); } catch { /* */ }
    setShOpen(false);
  };

  return (
    <section data-guide="ai-grid" className="rounded-[22px] border border-line bg-surface">
      <div className="p-3 flex flex-wrap items-center gap-2 border-b border-line">
        <div className="inline-flex rounded-xl bg-surface2 p-0.5 text-[12px]">
          {datasets.map((d) => <button key={d.id} onClick={() => setDsId(d.id)} className={`h-8 px-3 rounded-[10px] transition ${d.id === ds.id ? "bg-surface shadow-sm font-medium" : "text-muted hover:text-ink"}`}>{tx(d.label)}</button>)}
        </div>
        <div className="relative flex-1 min-w-[180px] max-w-[320px]">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาในทุกคอลัมน์…", "Search all columns…", "搜索所有列…")} className="w-full h-8 pl-8 pr-2 rounded-lg border border-line bg-surface text-[12.5px]" />
        </div>
        {globals.length ? <button onClick={() => setUseGlobals((v) => !v)} className={`h-8 px-2.5 rounded-lg border text-[11.5px] inline-flex items-center gap-1 ${useGlobals ? "border-brand/50 bg-brand/[0.06] text-brand" : "border-line text-muted"}`}><Link2 size={12} />{L("ใช้ตัวกรองแดชบอร์ด", "Use dashboard filters", "使用仪表盘筛选")}</button> : null}
        <div className="relative">
          <button onClick={() => setColsOpen((v) => !v)} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px] inline-flex items-center gap-1"><Columns3 size={12} />{L(`คอลัมน์ ${cols.length}/${fields.length}`, `Columns ${cols.length}/${fields.length}`, "列")}</button>
          {colsOpen ? (
            <div className="absolute right-0 top-full mt-1 z-30 w-64 rounded-xl border border-line bg-surface shadow-pop p-2">
              <input autoFocus value={colQ} onChange={(e) => setColQ(e.target.value)} placeholder={L("หาคอลัมน์…", "Find column…", "查找列…")} className="w-full h-8 px-2.5 rounded-lg border border-line text-[12px] mb-1.5" />
              <div className="max-h-64 overflow-auto">
                {fields.filter((f) => !colQ || f.label.toLowerCase().includes(colQ.toLowerCase()) || f.key.includes(colQ.toLowerCase())).map((f) => { const on = !hidden.has(f.key); return (
                  <button key={f.key} onClick={() => setHidden((h) => { const n = new Set(h); if (on) n.add(f.key); else n.delete(f.key); return n; })} className="w-full px-2 py-1.5 rounded-lg hover:bg-surface2 text-[12px] flex items-center gap-2 text-left">
                    <span className={`h-3.5 w-3.5 rounded border grid place-items-center ${on ? "bg-brand border-brand text-brandInk" : "border-line"}`}>{on ? <Check size={10} /> : null}</span>
                    <span className="flex-1 truncate">{tx(f.label)}</span><span className="text-[10px] text-muted">{f.type === "number" ? "123" : f.type === "date" ? L("วันที่", "date", "日期") : "abc"}</span>
                  </button>); })}
              </div>
              <div className="flex gap-1 mt-1.5 pt-1.5 border-t border-line"><button onClick={() => setHidden(new Set())} className="flex-1 h-7 rounded-md text-[11px] hover:bg-surface2">{L("แสดงทั้งหมด", "Show all", "全部显示")}</button><button onClick={() => setColsOpen(false)} className="flex-1 h-7 rounded-md text-[11px] bg-surface2">{L("เสร็จ", "Done", "完成")}</button></div>
            </div>
          ) : null}
        </div>
        <div className="relative">
          <button onClick={() => { setDlOpen((v) => !v); setShOpen(false); }} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px] inline-flex items-center gap-1"><FileDown size={12} />{L("ดาวน์โหลด", "Download", "下载")}</button>
          {dlOpen ? (
            <div className="absolute right-0 top-full mt-1 z-30 w-72 rounded-xl border border-line bg-surface shadow-pop p-1.5 text-[12px]">
              {([
                [FileSpreadsheet, L("Excel — ตามที่กรอง · คอลัมน์ที่แสดง", "Excel — filtered · visible columns", "Excel"), `${rows.length.toLocaleString()} × ${cols.length}`, () => xls(rows, cols, "filtered")],
                [FileSpreadsheet, L("Excel — ตามที่กรอง · ทุกคอลัมน์", "Excel — filtered · all columns", "Excel 全部列"), `${rows.length.toLocaleString()} × ${fields.length}`, () => xls(rows, fields, "all-columns")],
                [FileSpreadsheet, L("Excel — เฉพาะหน้านี้", "Excel — this page only", "仅本页"), `${view.length} × ${cols.length}`, () => xls(view, cols, "page")],
                [FileText, L("CSV — ตามที่กรอง · คอลัมน์ที่แสดง", "CSV — filtered · visible columns", "CSV"), `${rows.length.toLocaleString()} × ${cols.length}`, () => csv(rows, cols)],
                [Copy, L("คัดลอกไปวาง Google Sheets / Excel", "Copy for Google Sheets / Excel", "复制到表格"), L(`สูงสุด 5,000 แถว`, "up to 5,000 rows", "最多 5,000 行"), () => void copyTsv()],
              ] as const).map(([I, t, sub, run], i) => (
                <button key={i} onClick={run} className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><I size={14} className="mt-0.5 text-muted shrink-0" /><span className="flex-1"><span className="block">{t}</span><span className="block text-[10.5px] text-muted tnum">{sub}</span></span></button>
              ))}
              {sheet.can ? <button data-guide="open-in-sheet" disabled={!rows.length || sheet.opening} onClick={() => { setDlOpen(false); void sheet.open(ds.label, cols.map((f) => ({ key: f.key, label: f.label })), asRows(rows, cols)); }} className="w-full flex items-start gap-2.5 px-2.5 py-2 mt-1 border-t border-line rounded-lg hover:bg-surface2 text-left disabled:opacity-40"><Sheet size={14} className="mt-0.5 text-muted shrink-0" /><span className="flex-1"><span className="block">{L("เปิดใน Excel ของแอป — ตามที่กรอง · คอลัมน์ที่แสดง", "Open in app Excel — filtered · visible columns", "在应用 Excel 中打开")}</span><span className="block text-[10.5px] text-muted tnum">{`${rows.length.toLocaleString()} × ${cols.length}`}</span></span></button> : null}
            </div>
          ) : null}
        </div>
        <div className="relative">
          <button onClick={() => { setShOpen((v) => !v); setDlOpen(false); }} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px] inline-flex items-center gap-1"><Share2 size={12} />{L("แชร์", "Share", "分享")}</button>
          {shOpen ? (
            <div className="absolute right-0 top-full mt-1 z-30 w-80 rounded-xl border border-line bg-surface shadow-pop p-1.5 text-[12px]">
              <button onClick={() => void copyLink()} className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Link2 size={14} className="mt-0.5 text-muted shrink-0" /><span><span className="block">{L("คัดลอกลิงก์ตารางนี้", "Copy link to this table", "复制表格链接")}</span><span className="block text-[10.5px] text-muted">{L("เปิดแล้วได้ชุดข้อมูล คอลัมน์ ตัวกรอง การเรียงเดียวกัน · ผู้เปิดต้องล็อกอินและเห็นตามสิทธิ์ตัวเอง", "Same dataset, columns, filters, sort · viewers log in and see per their access", "相同的数据集、列、筛选、排序 · 打开者需登录，按各自权限查看")}</span></span></button>
              {onShareDashboard ? <button onClick={() => { setShOpen(false); onShareDashboard(); }} className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Users size={14} className="mt-0.5 text-muted shrink-0" /><span><span className="block">{L("บันทึกเป็นแดชบอร์ด แล้วแชร์ทีม/รายคน/ลิงก์", "Save as dashboard & share", "保存并分享")}</span><span className="block text-[10.5px] text-muted">{L("บันทึกการตั้งค่าตารางนี้ไปกับแดชบอร์ด · ลิงก์สาธารณะแสดงเฉพาะการ์ดสรุป (ไม่ส่งข้อมูลรายแถว)", "Grid settings saved with the dashboard · public links show summary cards only", "表格设置随仪表盘保存 · 公开链接仅显示汇总卡片（不含明细行）")}</span></span></button> : null}
              <button onClick={() => void copyTsv()} className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Copy size={14} className="mt-0.5 text-muted shrink-0" /><span><span className="block">{L("คัดลอกข้อมูลไปวางในแชต/อีเมล/ชีต", "Copy data to paste anywhere", "复制数据")}</span><span className="block text-[10.5px] text-muted">{L("ตามที่กรอง · คอลัมน์ที่แสดง", "Filtered · visible columns", "按当前筛选 · 显示的列")}</span></span></button>
            </div>
          ) : null}
        </div>
        <span className="ml-auto text-[11.5px] text-muted tnum">{L(`${rows.length.toLocaleString()} แถว`, `${rows.length.toLocaleString()} rows`, `${rows.length} 行`)}{ds.range ? ` · ${ds.range.from} → ${ds.range.to}` : ""}</span>
      </div>
      {active.length ? (
        <div className="px-3 py-2 flex flex-wrap gap-1.5 border-b border-line">
          {active.map(([k, f]) => { const fl = fields.find((x) => x.key === k); return (
            <span key={k} className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-full bg-brand/10 text-brand text-[11px]">{fl?.label}: {f.values?.length ? (f.values.length > 2 ? `${f.values.slice(0, 2).join(", ")} +${f.values.length - 2}` : f.values.join(", ")) : f.text ? `“${f.text}”` : `${f.min ?? "…"} – ${f.max ?? "…"}`}
              <button onClick={() => setCf((x) => { const n = { ...x }; delete n[k]; return n; })} className="h-4 w-4 grid place-items-center rounded-full hover:bg-brand/15"><X size={10} /></button></span>); })}
          <button onClick={() => setCf({})} className="text-[11px] text-muted hover:text-ink">{L("ล้างทั้งหมด", "Clear all", "清除")}</button>
        </div>
      ) : null}
      <div className="overflow-auto max-h-[62vh]">
        <table className="w-full text-xs border-separate border-spacing-0">
          <thead className="sticky top-0 z-[2]">
            <tr>
              <th className="sticky left-0 bg-surface2 border-b border-line px-2 py-2 text-[10px] text-muted w-10">#</th>
              {cols.map((f) => { const on = !!cf[f.key] && (cf[f.key].values?.length || cf[f.key].min != null || cf[f.key].max != null || cf[f.key].text); return (
                <th key={f.key} className={`bg-surface2 border-b border-line px-2 py-1.5 font-medium whitespace-nowrap ${f.type === "number" ? "text-right" : "text-left"}`}>
                  <button onClick={(e) => setMenu({ k: f.key, rect: (e.currentTarget as HTMLElement).getBoundingClientRect() })} className={`inline-flex items-center gap-1 hover:text-ink ${on ? "text-brand" : "text-muted"}`}>
                    {tx(f.label)}{sort?.k === f.key ? (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : null}<FilterIcon size={10} className={on ? "" : "opacity-40"} />
                  </button>
                </th>); })}
            </tr>
          </thead>
          <tbody>
            {view.map((r, i) => (
              <tr key={i} className="hover:bg-brand/[0.03]">
                <td className="sticky left-0 bg-surface border-b border-line/60 px-2 py-1.5 text-[10px] text-muted text-center tnum">{page * PER + i + 1}</td>
                {cols.map((f) => <td key={f.key} className={`border-b border-line/60 px-2 py-1.5 whitespace-nowrap max-w-[240px] truncate ${f.type === "number" ? "text-right tnum" : ""}`} title={String(r[f.key] ?? "")}>{show(r[f.key], f)}</td>)}
              </tr>
            ))}
            {!view.length ? <tr><td colSpan={cols.length + 1} className="py-12 text-center text-muted">{L("ไม่มีแถวตามตัวกรอง", "No rows match", "无匹配行")}</td></tr> : null}
          </tbody>
          <tfoot className="sticky bottom-0">
            <tr>
              <td className="sticky left-0 bg-surface2 border-t border-line px-2 py-1.5 text-[10px] font-semibold text-muted">{L("รวม", "Sum", "合计")}</td>
              {cols.map((f) => <td key={f.key} className={`bg-surface2 border-t border-line px-2 py-1.5 whitespace-nowrap font-semibold ${f.type === "number" ? "text-right tnum" : "text-muted text-[10.5px]"}`}>
                {f.key in sums ? show(sums[f.key], f) : f.type === "string" && (f.role === "id") ? L(`${new Set(rows.map((r) => r[f.key])).size.toLocaleString()} ไม่ซ้ำ`, `${new Set(rows.map((r) => r[f.key])).size} unique`, `${new Set(rows.map((r) => r[f.key])).size.toLocaleString()} 个不重复`) : ""}
              </td>)}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="px-3 py-2 flex items-center justify-end gap-2 text-[11.5px] text-muted border-t border-line">
        <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="h-7 w-7 grid place-items-center rounded-lg border border-line disabled:opacity-40"><ChevronLeft size={13} /></button>
        <span className="tnum">{L(`หน้า ${page + 1} / ${pages}`, `Page ${page + 1} / ${pages}`, `第 ${page + 1}/${pages} 页`)}</span>
        <button disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="h-7 w-7 grid place-items-center rounded-lg border border-line disabled:opacity-40"><ChevronRight size={13} /></button>
      </div>
      {menu ? <ColMenu field={fields.find((f) => f.key === menu.k)!} rect={menu.rect} rows={(ds.rows as Record<string, unknown>[]).filter(inRange)} value={cf[menu.k]} L={L}
        onSort={(dir) => { setSort({ k: menu.k, dir }); setMenu(null); }} onApply={(v) => { setCf((x) => { const n = { ...x }; if (v) n[menu.k] = v; else delete n[menu.k]; return n; }); setMenu(null); }}
        onHide={() => { setHidden((h) => new Set(h).add(menu.k)); setMenu(null); }} onClose={() => setMenu(null)} /> : null}
    </section>
  );
}

function ColMenu({ field, rect, rows, value, L, onSort, onApply, onHide, onClose }: { field: Field; rect: DOMRect; rows: Record<string, unknown>[]; value?: CF; L: L3;
  onSort: (d: 1 | -1) => void; onApply: (v: CF | null) => void; onHide: () => void; onClose: () => void }) {
  const isNum = field.type === "number";
  const counts = useMemo(() => { if (isNum) return []; const m = new Map<string, number>(); for (const r of rows) { const k = String(r[field.key] ?? "—"); m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 300); }, [rows, field.key, isNum]);
  const [sel, setSel] = useState<Set<string>>(new Set(value?.values ?? [])), [s, setS] = useState(""), [mn, setMn] = useState(value?.min?.toString() ?? ""), [mx, setMx] = useState(value?.max?.toString() ?? ""), [txt, setTxt] = useState(value?.text ?? "");
  const box = useRef<HTMLDivElement>(null);
  const left = Math.min(rect.left, window.innerWidth - 300), top = Math.min(rect.bottom + 4, window.innerHeight - 420);
  const list = counts.filter(([k]) => !s || k.toLowerCase().includes(s.toLowerCase()));
  return createPortal(
    <div className="fixed inset-0 z-[90]" onMouseDown={onClose}>
      <div ref={box} onMouseDown={(e) => e.stopPropagation()} style={{ left: Math.max(8, left), top: Math.max(8, top) }} className="fixed w-[288px] rounded-xl border border-line bg-surface shadow-pop p-2.5 text-[12px] animate-pop">
        <p className="font-semibold mb-2 px-0.5">{tx(field.label)}</p>
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          <button onClick={() => onSort(1)} className="h-8 rounded-lg border border-line inline-flex items-center justify-center gap-1 hover:bg-surface2"><ArrowUp size={12} />{isNum ? L("น้อย→มาก", "Low→high", "升序") : L("ก→ฮ", "A→Z", "A→Z")}</button>
          <button onClick={() => onSort(-1)} className="h-8 rounded-lg border border-line inline-flex items-center justify-center gap-1 hover:bg-surface2"><ArrowDown size={12} />{isNum ? L("มาก→น้อย", "High→low", "降序") : L("ฮ→ก", "Z→A", "Z→A")}</button>
        </div>
        {isNum ? (
          <div className="flex items-center gap-1.5 mb-2">
            <input value={mn} onChange={(e) => setMn(e.target.value)} placeholder={L("ตั้งแต่", "Min", "最小")} inputMode="decimal" className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-line" />
            <span className="text-muted">–</span>
            <input value={mx} onChange={(e) => setMx(e.target.value)} placeholder={L("ถึง", "Max", "最大")} inputMode="decimal" className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-line" />
          </div>
        ) : (
          <>
            <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={L("มีคำว่า…", "Contains…", "包含…")} className="w-full h-8 px-2 rounded-lg border border-line mb-1.5" />
            <input value={s} onChange={(e) => setS(e.target.value)} placeholder={L("ค้นหาค่าในรายการ…", "Search values…", "搜索值…")} className="w-full h-8 px-2 rounded-lg border border-line mb-1" />
            <div className="flex gap-2 text-[11px] text-muted mb-1 px-0.5"><button onClick={() => setSel(new Set(list.map(([k]) => k)))} className="hover:text-ink">{L("เลือกทั้งหมด", "Select all", "全选")}</button><button onClick={() => setSel(new Set())} className="hover:text-ink">{L("ล้าง", "Clear", "清除")}</button></div>
            <div className="max-h-48 overflow-auto rounded-lg border border-line">
              {list.map(([k, n]) => { const on = sel.has(k); return (
                <button key={k} onClick={() => setSel((x) => { const y = new Set(x); if (on) y.delete(k); else y.add(k); return y; })} className="w-full px-2 py-1.5 hover:bg-surface2 flex items-center gap-2 text-left">
                  <span className={`h-3.5 w-3.5 rounded border grid place-items-center shrink-0 ${on ? "bg-brand border-brand text-brandInk" : "border-line"}`}>{on ? <Check size={10} /> : null}</span>
                  <span className="flex-1 truncate">{k.replace(/^\d-(?=\D)/, "")}</span><span className="text-[10.5px] text-muted tnum">{n.toLocaleString()}</span>
                </button>); })}
            </div>
          </>
        )}
        <div className="flex gap-1.5 mt-2">
          <button onClick={onHide} className="h-8 px-2 rounded-lg text-[11px] text-muted hover:bg-surface2">{L("ซ่อนคอลัมน์", "Hide", "隐藏")}</button>
          <span className="flex-1" />
          <button onClick={() => onApply(null)} className="h-8 px-2.5 rounded-lg border border-line text-[11.5px]">{L("ล้าง", "Clear", "清除")}</button>
          <button onClick={() => onApply(isNum ? { min: mn === "" ? null : Number(mn), max: mx === "" ? null : Number(mx) } : { values: sel.size ? [...sel] : undefined, text: txt.trim() || undefined })} className="h-8 px-3 rounded-lg bg-brand text-brandInk text-[11.5px]">{L("ใช้", "Apply", "应用")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
