"use client";
// ส่งข้อมูลจากชีตงานเข้าแชท: เลือกไฟล์ → ส่งทั้งไฟล์ (ลิงก์) หรือเลือกแท็บ/คอลัมน์/แถว (ภาพนิ่งของค่า ณ ตอนส่ง)
//   ค่าในช่องคำนวณด้วย Engine ตัวเดียวกับหน้าแก้ชีต · คอลัมน์/แถวที่ซ่อนหรือกรองออก ไม่ถูกเลือกให้เอง
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, FileSpreadsheet, Link2, Loader2, Search, Table2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { chatPost } from "@/lib/chat-store";
import { TABLE_COLS_MAX, TABLE_ROWS_MAX, type ChatAtt } from "@/lib/chat-types";
import { Engine, displayCell } from "@/lib/sheets/formula";
import { colName, type Workbook } from "@/lib/sheets/model";
import { filteredOutRows, manualHiddenCols, manualHiddenRows } from "@/lib/sheets/filter";

type Item = { id: string; title: string; mine: boolean; owner_name: string | null; cell_count: number; visibility: string; updated_at: string };
type Val = string | number | null;
async function sheets<T>(q: string): Promise<T> { const r = await fetch(`/api/admin/sheets?${q}`, { cache: "no-store" }), j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error ?? tr("โหลดไม่สำเร็จ", "Failed to load", "加载失败")); return j as T; }

export function SheetPicker({ thread, preset, canShare, onAttach, onBack }: { thread: string; preset?: { id: string; title?: string }; canShare: boolean; onAttach: (a: ChatAtt) => void; onBack: () => void }) {
  const [list, setList] = useState<Item[] | null>(null), [q, setQ] = useState(""), [id, setId] = useState(preset?.id ?? ""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [wb, setWb] = useState<Workbook | null>(null), [meta, setMeta] = useState<{ title: string; mine: boolean; visibility: string }>({ title: preset?.title ?? "", mine: false, visibility: "private" });
  const [tab, setTab] = useState(0), [head, setHead] = useState(1), [cols, setCols] = useState<Set<number>>(new Set()), [find, setFind] = useState(""), [grant, setGrant] = useState(true);
  useEffect(() => { void sheets<{ items: Item[] }>("kind=list").then((j) => setList(j.items)).catch((e) => setErr((e as Error).message)); }, []);
  useEffect(() => {
    if (!id) return; let on = true; setWb(null); setErr("");
    sheets<{ sheet: { title: string; mine: boolean; visibility: string; data: Workbook } }>(`id=${id}`).then((j) => { if (!on) return; setMeta({ title: j.sheet.title, mine: j.sheet.mine, visibility: j.sheet.visibility }); setWb(j.sheet.data); setTab(Math.max(0, j.sheet.data.sheets.findIndex((s) => !s.hidden))); }).catch((e) => on && setErr((e as Error).message));
    return () => { on = false; };
  }, [id]);
  const eng = useMemo(() => (wb ? new Engine(wb) : null), [wb]);
  const area = useMemo(() => {
    const sh = wb?.sheets[tab]; if (!sh || !eng) return null;
    let r = 0, c = 0; const byRow = new Set<number>();
    for (const [k, cell] of Object.entries(sh.cells)) { if (!cell.f && (cell.v === null || cell.v === "" || cell.v === undefined)) continue; const m = /^([A-Z]+)(\d+)$/.exec(k); if (!m) continue; let ci = 0; for (const ch of m[1]) ci = ci * 26 + ch.charCodeAt(0) - 64; r = Math.max(r, Number(m[2])); c = Math.max(c, ci); byRow.add(Number(m[2]) - 1); }
    return { sh, rows: r, cols: Math.min(c, 200), used: [...byRow].sort((a, b) => a - b), hidC: manualHiddenCols(sh), hidR: new Set([...manualHiddenRows(sh), ...filteredOutRows(eng, tab)]) };
  }, [wb, eng, tab]);
  // แถวหัว: แถวตรึงล่างสุด ไม่มีก็แถวแรกที่มีข้อมูล
  useEffect(() => { if (area) { setHead(Math.max(1, area.sh.frozen || (area.used[0] ?? 0) + 1)); setFind(""); } }, [area]);
  const text = (r: number, c: number) => (eng && area ? displayCell(eng.value(tab, r, c), area.sh.cells[`${colName(c)}${r + 1}`]).text : "");
  const heads = useMemo(() => (area ? Array.from({ length: area.cols }, (_, c) => ({ c, label: text(head - 1, c) || tr(`คอลัมน์ ${colName(c)}`, `Column ${colName(c)}`, `列 ${colName(c)}`), hidden: area.hidC.has(c) })) : []), [area, head]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCols(new Set(heads.filter((h) => !h.hidden).slice(0, 8).map((h) => h.c))); }, [area]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    if (!area) return [];
    const t = find.trim().toLowerCase(), pick = [...cols].sort((a, b) => a - b);
    return area.used.filter((r) => r >= head && !area.hidR.has(r) && pick.some((c) => text(r, c) !== "") && (!t || heads.some((h) => !h.hidden && text(r, h.c).toLowerCase().includes(t))));
  }, [area, head, find, cols, heads]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = heads.filter((h) => cols.has(h.c));
  // ตัวเลขล้วนส่งเป็นตัวเลข (รวม/เรียงต่อได้) · ที่มีรูปแบบ (วันที่/%/เงิน) ส่งตามที่เห็น
  const val = (r: number, c: number): Val => { const cell = area!.sh.cells[`${colName(c)}${r + 1}`], v = eng!.value(tab, r, c); if (typeof v === "number" && !cell?.nf && (!cell?.fmt || ["general", "number", "int"].includes(cell.fmt))) return v; return text(r, c) || null; };
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const sendTable = () => run(async () => {
    const j = await chatPost<{ item: ChatAtt }>({ action: "table", thread, sheet_id: id, name: meta.title, from: area!.sh.name, cols: chosen.map((h) => h.label), rows: rows.slice(0, TABLE_ROWS_MAX).map((r) => chosen.map((h) => val(r, h.c))) });
    onAttach(j.item);
  });
  const sendFile = () => run(async () => { if (meta.mine && canShare && grant && meta.visibility !== "team") await chatPost({ action: "share_sheet", thread, sheet_id: id }); onAttach({ t: "sheet", id, title: meta.title }); });

  const btn = "h-9 px-3 rounded-xl text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-45";
  return (
    <div className="absolute inset-0 z-20 bg-surface flex flex-col" data-guide="chat-sheet-picker">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0">
        <button type="button" onClick={() => (id && !preset ? (setId(""), setWb(null)) : onBack())} aria-label={tr("กลับ", "Back", "返回")} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2"><ArrowLeft size={17} /></button>
        <div className="min-w-0"><p className="text-[13.5px] font-semibold truncate">{id ? meta.title || "…" : tr("เลือกชีตที่จะส่ง", "Choose a sheet to send", "选择要发送的工作表")}</p><p className="text-[11.5px] text-muted truncate">{id ? tr("ส่งทั้งไฟล์ หรือเลือกเฉพาะคอลัมน์", "Send the file or only some columns", "发送整个文件或仅部分列") : tr("ไฟล์ของฉันและที่แชร์ให้ฉัน", "Mine and shared with me", "我的及共享给我的")}</p></div>
      </header>
      {err ? <p role="alert" className="m-3 rounded-xl bg-danger/10 text-danger text-[12.5px] px-3 py-2">{err}</p> : null}
      {!id ? <>
        <div className="p-3 relative"><Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-muted" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาชื่อไฟล์", "Search files", "搜索文件")} className="w-full h-10 rounded-xl bg-surface2 pl-9 pr-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
        <ul className="flex-1 overflow-y-auto px-2 pb-3">
          {!list && !err ? <li className="py-10 grid place-items-center"><Loader2 className="animate-spin text-muted" size={18} /></li> : null}
          {list?.filter((x) => x.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 100).map((x) => (
            <li key={x.id}><button type="button" onClick={() => setId(x.id)} className="w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-surface2"><span className="h-9 w-9 rounded-xl grid place-items-center bg-emerald-500/12 text-emerald-600 shrink-0"><FileSpreadsheet size={17} /></span><span className="min-w-0"><span className="block text-[13px] font-medium truncate">{x.title}</span><span className="block text-[11.5px] text-muted truncate">{x.mine ? tr("ของฉัน", "Mine", "我的") : x.owner_name} · {x.cell_count.toLocaleString()} {tr("ช่อง", "cells", "单元格")}</span></span></button></li>
          ))}
          {list && !list.length ? <li className="text-center text-[12.5px] text-muted py-10">{tr("ยังไม่มีชีต", "No sheets yet", "暂无工作表")}</li> : null}
        </ul>
      </> : !wb ? (err ? null : <div className="flex-1 grid place-items-center"><Loader2 className="animate-spin text-muted" size={20} /></div>) : <>
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <section className="rounded-2xl border border-line p-3">
            <p className="text-[13px] font-semibold flex items-center gap-1.5"><Link2 size={14} className="text-violet-600 dark:text-violet-300" />{tr("ส่งทั้งไฟล์", "Send the whole file", "发送整个文件")}</p>
            <p className="text-[12px] text-muted mt-0.5">{tr("คนในห้องกดเปิดชีตจริง เห็นข้อมูลล่าสุดเสมอ", "People open the live sheet and always see the latest data", "成员打开实时工作表，始终看到最新数据")}</p>
            {meta.visibility === "team" ? <p className="text-[12px] mt-2">{tr("ไฟล์นี้แชร์ทั้งทีมอยู่แล้ว", "Already shared with the whole team", "该文件已全员共享")}</p>
              : meta.mine && canShare ? <label className="flex items-start gap-2 text-[12.5px] mt-2 cursor-pointer"><input type="checkbox" checked={grant} onChange={(e) => setGrant(e.target.checked)} className="mt-0.5 accent-[rgb(var(--c-brand))]" /><span>{meta.visibility === "private" ? tr("ให้คนในห้องนี้เปิดดูได้ (ดูอย่างเดียว)", "Let people in this chat view it (view only)", "允许本聊天成员查看（仅查看）") : tr("เพิ่มคนในห้องนี้เข้ารายชื่อที่เปิดไฟล์ได้ (สิทธิ์ดู/แก้ตามที่ไฟล์ตั้งไว้)", "Add people in this chat to the file's share list (uses the file's view/edit setting)", "将本聊天成员加入文件共享名单（按文件的查看/编辑设置）")}</span></label>
              : <p className="text-[12px] text-muted mt-2">{tr("คนที่ยังไม่มีสิทธิ์ต้องขอจากเจ้าของไฟล์", "Anyone without access must ask the file owner", "无权限者需向文件所有者申请")}</p>}
            <button type="button" disabled={busy} onClick={() => void sendFile()} className={`${btn} mt-3 border border-line hover:bg-surface2`}><FileSpreadsheet size={14} />{tr("แนบไฟล์นี้", "Attach this file", "附加此文件")}</button>
          </section>
          <section className="rounded-2xl border border-line p-3 space-y-3">
            <div><p className="text-[13px] font-semibold flex items-center gap-1.5"><Table2 size={14} className="text-emerald-600" />{tr("เลือกเฉพาะคอลัมน์", "Send selected columns", "仅发送所选列")}</p><p className="text-[12px] text-muted mt-0.5">{tr("ส่งเป็นภาพนิ่งของค่าตอนนี้ แก้ชีตทีหลังไม่กระทบ และคนรับเปิดดูได้โดยไม่ต้องมีสิทธิ์ในชีต", "Sends a snapshot of current values. Later edits don't change it, and recipients don't need sheet access.", "发送当前值的快照；之后修改不受影响，接收者无需工作表权限")}</p></div>
            {!canShare ? <p className="text-[12.5px] rounded-xl bg-warn/10 px-3 py-2">{tr("ต้องมีสิทธิ์ “แชร์ชีตงาน” จึงส่งข้อมูลจากชีตได้", "You need the “Share sheets” permission to send sheet data", "需要“共享工作表”权限")}</p> : <>
              <div className="flex flex-wrap gap-2">
                <label className="text-[12px] text-muted">{tr("แท็บ", "Tab", "标签页")}<select value={tab} onChange={(e) => setTab(Number(e.target.value))} className="block h-9 mt-1 rounded-xl border border-line bg-surface px-2 text-[12.5px] text-ink max-w-[200px]">{wb.sheets.map((s, i) => <option key={i} value={i}>{s.name}{s.hidden ? ` (${tr("ซ่อน", "hidden", "隐藏")})` : ""}</option>)}</select></label>
                <label className="text-[12px] text-muted">{tr("แถวหัวตาราง", "Header row", "表头行")}<input type="number" min={1} max={Math.max(1, area?.rows ?? 1)} value={head} onChange={(e) => setHead(Math.max(1, Math.min(area?.rows ?? 1, Number(e.target.value) || 1)))} className="block h-9 mt-1 w-24 rounded-xl border border-line bg-surface px-2 text-[12.5px] text-ink tnum" /></label>
                <label className="text-[12px] text-muted flex-1 min-w-[140px]">{tr("เฉพาะแถวที่มีคำว่า", "Only rows containing", "仅含以下内容的行")}<input value={find} onChange={(e) => setFind(e.target.value)} placeholder={tr("ไม่ใส่ = ทุกแถว", "Empty = all rows", "留空 = 全部")} className="block h-9 mt-1 w-full rounded-xl border border-line bg-surface px-2.5 text-[12.5px] text-ink" /></label>
              </div>
              <div>
                <div className="flex items-center gap-3 text-[12px] mb-1.5"><span className="text-muted">{tr("คอลัมน์", "Columns", "列")} {chosen.length}/{heads.length}</span><button type="button" className="ml-auto text-violet-600 dark:text-violet-300 hover:underline" onClick={() => setCols(new Set(heads.filter((h) => !h.hidden).slice(0, TABLE_COLS_MAX).map((h) => h.c)))}>{tr("เลือกทั้งหมด", "All", "全选")}</button><button type="button" className="text-muted hover:underline" onClick={() => setCols(new Set())}>{tr("ล้าง", "Clear", "清除")}</button></div>
                <div data-guide="chat-sheet-columns" className="flex flex-wrap gap-1.5 max-h-[168px] overflow-y-auto">
                  {heads.map((h) => { const on = cols.has(h.c); return <button key={h.c} type="button" aria-pressed={on} onClick={() => setCols((s) => { const n = new Set(s); if (on) n.delete(h.c); else if (n.size < TABLE_COLS_MAX) n.add(h.c); return n; })} className={`h-8 max-w-[190px] px-2.5 rounded-full border text-[12px] inline-flex items-center gap-1.5 ${on ? "border-violet-500 bg-violet-500/15" : "border-line text-muted hover:text-ink"}`}>{on ? <Check size={12} /> : <span className="text-[10.5px] opacity-70">{colName(h.c)}</span>}<span className="truncate">{h.label}</span>{h.hidden ? <span className="text-[10.5px] opacity-70 shrink-0">({tr("ซ่อนอยู่", "hidden", "隐藏")})</span> : null}</button>; })}
                </div>
              </div>
              {chosen.length && rows.length ? <div className="overflow-x-auto rounded-xl border border-line"><table className="text-[11.5px] w-full"><thead className="bg-surface2"><tr>{chosen.map((h) => <th key={h.c} className="px-2 py-1.5 text-left font-semibold whitespace-nowrap max-w-[160px] truncate">{h.label}</th>)}</tr></thead><tbody>{rows.slice(0, 5).map((r) => <tr key={r} className="border-t border-line">{chosen.map((h) => <td key={h.c} className="px-2 py-1 whitespace-nowrap max-w-[160px] truncate">{text(r, h.c)}</td>)}</tr>)}</tbody></table></div> : null}
              <p className="text-[12px] text-muted">{rows.length.toLocaleString()} {tr("แถว", "rows", "行")}{rows.length > TABLE_ROWS_MAX ? <b className="text-warn"> · {tr(`ส่งได้ ${TABLE_ROWS_MAX.toLocaleString()} แถวแรก — ใส่คำกรองเพื่อให้ครบ หรือส่งทั้งไฟล์`, `only the first ${TABLE_ROWS_MAX.toLocaleString()} rows are sent — filter, or send the file`, `仅发送前 ${TABLE_ROWS_MAX.toLocaleString()} 行 — 请筛选或发送整个文件`)}</b> : null}{area?.hidR.size ? ` · ${tr("ไม่รวมแถวที่ซ่อน/กรองออก", "hidden/filtered rows excluded", "不含隐藏/筛除的行")}` : ""}</p>
            </>}
          </section>
        </div>
        {canShare ? <footer className="p-3 border-t border-line"><button type="button" disabled={busy || !chosen.length || !rows.length} onClick={() => void sendTable()} className={`${btn} w-full h-11 bg-brand text-brandInk`}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Table2 size={15} />}{tr(`แนบ ${chosen.length} คอลัมน์ · ${Math.min(rows.length, TABLE_ROWS_MAX).toLocaleString()} แถว`, `Attach ${chosen.length} columns · ${Math.min(rows.length, TABLE_ROWS_MAX).toLocaleString()} rows`, `附加 ${chosen.length} 列 · ${Math.min(rows.length, TABLE_ROWS_MAX).toLocaleString()} 行`)}</button></footer> : null}
      </>}
    </div>
  );
}
