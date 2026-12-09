"use client";
// =====================================================================
// นำเข้าต้นทุนสินค้า — แผงขวา (ปรับกว้าง/เต็มจอได้)
//   ① ดาวน์โหลดแม่แบบ (SKU · ชื่อ · แบรนด์ · คงเหลือ · ต้นทุนปัจจุบัน · ต้นทุนใหม่) ② อัปโหลด .xlsx/.csv (หาหัวคอลัมน์อัตโนมัติ)
//   ①ข เปิดเป็นชีต (แม่แบบต้นทุน) — เซิร์ฟเวอร์เติม SKU/ต้นทุนปัจจุบันตามสิทธิ์รายแบรนด์ · แก้พร้อมทีม · "นำไปใช้กับระบบ" ใช้เส้นทางนำเข้าเดิม (มีเลขชุด ย้อนได้)
//   ③ ตรวจก่อนบันทึก: เดิม → ใหม่ · % เปลี่ยน · เตือนเปลี่ยนแรง · SKU ไม่พบ · ค่าไม่ถูกต้อง ④ บันทึกพร้อมเหตุผล · ประวัติ + ย้อนกลับทั้งชุด
// =====================================================================
import { useEffect, useState } from "react";
import { X, Upload, Download, Loader2, CheckCircle2, AlertTriangle, History, Undo2, Calculator, LayoutTemplate } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { createFromTemplate } from "@/lib/sheets/template-client";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt, formatTHB } from "@/lib/money";
import { useDrawerWidth } from "@/components/admin/drawer-resize";

type Match = { product_id: string; sku: string; name: string; old: number; cost: number };
type Preview = { matched: Match[]; unknown: string[]; invalid: { sku: string; raw: string }[]; unchanged: number };
type Batch = { id: string; title: string; file_name: string | null; rows: number; changed: number; status: string; created_at: string; reverted_at: string | null; revert_result: { restored?: number; conflicts?: { sku: string }[] } | null; creator: { first_name: string | null; nickname: string | null } | null };

function cellText(v: unknown): string {
  if (v && typeof v === "object" && !(v instanceof Date)) { const o = v as { result?: unknown; text?: string; richText?: { text: string }[] }; v = o.result ?? o.text ?? (o.richText ? o.richText.map((t) => t.text).join("") : ""); }
  return v == null ? "" : String(v).trim();
}
/** หาแถวหัวตาราง: คอลัมน์ SKU + คอลัมน์ต้นทุน (ต้นทุนใหม่ > ต้นทุน/cost) */
function findCols(grid: string[][]) {
  for (let r = 0; r < Math.min(grid.length, 15); r++) {
    const row = grid[r].map((x) => x.toLowerCase());
    const sku = row.findIndex((x) => x === "sku" || x.includes("sku") || x.includes("รหัสสินค้า"));
    let cost = row.findIndex((x) => x.includes("ต้นทุนใหม่") || x.includes("new cost"));
    if (cost < 0) cost = row.findIndex((x) => (x.includes("ต้นทุน") || x.includes("cost")) && !x.includes("ปัจจุบัน") && !x.includes("current"));
    if (sku >= 0 && cost >= 0) return { header: r, sku, cost };
  }
  return null;
}

export function CostImportDrawer({ onClose, onDone }: { onClose: () => void; onDone?: () => void }) {
  const { L, locale } = useI18n();
  const dw = useDrawerWidth("cost-import", 880, 520);
  const router = useRouter();
  const { employee } = useSession();
  const canSheet = can(employee, "sheet.use");
  const openSheet = async (scope: "stocked" | "all") => {
    setBusy("sheet"); setErr("");
    try { await createFromTemplate("cost", { mode: "current", scope }, { title: `${L("ต้นทุนสินค้า", "Product costs", "商品成本")} · ${scope === "all" ? L("ทั้งหมด", "all", "全部") : L("มีสต๊อก/เปิดขาย", "stocked", "有库存")} · ${new Date().toLocaleDateString(locale === "th" ? "th-TH" : "en-GB")}`, source: "/admin/inventory", lang: locale as "th", navigate: (h) => router.push(h) }); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setBusy(""); }
  };
  const [tab, setTab] = useState<"import" | "history">("import");
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [msg, setMsg] = useState("");
  const [file, setFile] = useState(""), [pv, setPv] = useState<Preview | null>(null), [reason, setReason] = useState("");
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const loadHistory = () => void fetch("/api/admin/costs?kind=batches", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setBatches(j.batches); }).catch((e) => setErr(String(e instanceof Error ? e.message : e)));
  useEffect(() => { if (tab === "history") loadHistory(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const template = async (scope: "stocked" | "all") => {
    setBusy("tpl"); setErr("");
    try {
      const r = await fetch(`/api/admin/costs?kind=template&scope=${scope}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error);
      const ExcelJS = (await import("exceljs")).default; const wb = new ExcelJS.Workbook(); wb.creator = "SHD POS";
      const ws = wb.addWorksheet(L("ต้นทุน", "Costs", "成本"));
      ws.columns = [{ header: "SKU", width: 26 }, { header: L("ชื่อสินค้า", "Product", "商品"), width: 40 }, { header: L("แบรนด์", "Brand", "品牌"), width: 14 }, { header: L("คงเหลือรวม", "On hand", "在库"), width: 12 }, { header: L("ต้นทุนปัจจุบัน", "Current cost", "当前成本"), width: 14 }, { header: L("ต้นทุนใหม่ (ไม่รวม VAT)", "New cost (ex VAT)", "新成本"), width: 20 }];
      for (const x of j.rows as { sku: string; name: string; brand: string; on_hand: number; cost: number }[]) ws.addRow([x.sku, x.name, x.brand, x.on_hand, x.cost, null]);
      ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF132436" } };
      ws.getColumn(6).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCEBFA" } }; ws.views = [{ state: "frozen", ySplit: 1 }];
      const buf = await wb.xlsx.writeBuffer(); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf])); a.download = `cost-template-${scope}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(""); }
  };

  const upload = async (f: File | undefined) => {
    if (!f) return; setBusy("read"); setErr(""); setMsg(""); setPv(null); setFile(f.name);
    try {
      let grid: string[][] = [];
      if (/\.csv$/i.test(f.name)) grid = (await f.text()).split(/\r?\n/).map((line) => line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "").trim()));
      else {
        const ExcelJS = (await import("exceljs")).default; const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
        const ws = wb.worksheets.find((w) => { const g: string[][] = []; w.eachRow((row, n) => { if (n <= 15) { const v: string[] = []; row.eachCell({ includeEmpty: true }, (c, i) => { v[i - 1] = cellText(c.value); }); g.push(v); } }); return !!findCols(g); }) ?? wb.worksheets[0];
        ws.eachRow({ includeEmpty: false }, (row) => { const v: string[] = []; row.eachCell({ includeEmpty: true }, (c, i) => { v[i - 1] = cellText(c.value); }); grid.push(v.map((x) => x ?? "")); });
      }
      const cols = findCols(grid);
      if (!cols) throw Error(L("ไม่พบหัวคอลัมน์ 'SKU' และ 'ต้นทุน' — ใช้แม่แบบที่ดาวน์โหลดจากที่นี่", "Couldn't find 'SKU' and 'cost' columns — use the template", "未找到SKU与成本列"));
      const rows = grid.slice(cols.header + 1).map((r) => ({ sku: r[cols.sku] ?? "", cost: r[cols.cost] ?? "" })).filter((r) => r.sku && String(r.cost).trim() !== "");
      if (!rows.length) throw Error(L("ไม่มีแถวที่กรอกต้นทุนใหม่", "No rows with a new cost", "没有填写新成本的行"));
      setBusy("preview");
      const r = await fetch("/api/admin/costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", rows }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error); setPv(j);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(""); }
  };
  const apply = async () => {
    if (!pv) return; setBusy("apply"); setErr("");
    try {
      const r = await fetch("/api/admin/costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "apply", file_name: file, reason, rows: pv.matched.map((m) => ({ product_id: m.product_id, cost: m.cost })) }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setMsg(L(`บันทึกต้นทุนแล้ว ${formatInt(j.changed)} รายการ — ย้อนกลับได้ที่ "ประวัติ"`, `Saved ${formatInt(j.changed)} costs — revert from History`, `已保存 ${formatInt(j.changed)} 条`)); setPv(null); onDone?.();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(""); }
  };
  const revert = async (b: Batch) => {
    if (!confirm(L(`ย้อนกลับต้นทุนชุด "${b.title}"?\nรายการที่ถูกแก้ต่อหลังจากนั้นจะไม่ถูกย้อน`, `Revert "${b.title}"? Items edited since will be skipped`, `撤销此批次？`))) return;
    setBusy(b.id); setErr("");
    try { const r = await fetch("/api/admin/costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revert", batch_id: b.id }) }); const j = await r.json(); if (!r.ok) throw Error(j.error);
      setMsg(L(`ย้อนกลับแล้ว ${j.restored} รายการ${j.conflicts?.length ? ` · ข้าม ${j.conflicts.length} รายการที่ถูกแก้ทีหลัง` : ""}`, `Reverted ${j.restored}${j.conflicts?.length ? ` · skipped ${j.conflicts.length}` : ""}`, `已撤销 ${j.restored}`)); loadHistory(); onDone?.();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(""); }
  };
  const pct = (m: Match) => (m.old > 0 ? ((m.cost - m.old) / m.old) * 100 : null);
  const big = pv ? pv.matched.filter((m) => { const p = pct(m); return p != null && Math.abs(p) >= 50; }).length : 0;

  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="relative h-full bg-bg shadow-2xl flex flex-col" style={dw.style}>
        {dw.handle}
        <div className="px-5 py-3.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-3">
          <Calculator size={18} />
          <div className="min-w-0 mr-auto"><p className="text-[15px] font-semibold">{L("นำเข้าต้นทุนสินค้า", "Import product costs", "导入成本")}</p>
            <p className="text-[11.5px] text-white/75">{L("ต้นทุนใช้คิดมูลค่าสต๊อกและกำไรขั้นต้น · ราคาก่อน VAT ต่อชิ้น", "Used for stock value & gross profit · per unit, ex VAT", "用于库存价值与毛利")}</p></div>
          {dw.maxButton}
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15"><X size={17} /></button>
        </div>
        <div data-guide="stock-cost-tabs" className="px-5 pt-3 flex gap-1 border-b border-line bg-surface">
          {([["import", <Upload key="u" size={14} />, L("นำเข้า", "Import", "导入")], ["history", <History key="h" size={14} />, L("ประวัติ / ย้อนกลับ", "History / revert", "历史")]] as const).map(([k, icon, t]) =>
            <button key={k} onClick={() => setTab(k)} className={`h-9 px-3 text-[12.5px] border-b-2 inline-flex items-center gap-1.5 ${tab === k ? "border-brand font-semibold" : "border-transparent text-muted"}`}>{icon}{t}</button>)}
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-4">
          {err ? <p className="rounded-xl bg-danger/8 text-danger text-[12.5px] px-3 py-2">{err}</p> : null}
          {msg ? <p className="rounded-xl bg-ok/10 text-ok text-[12.5px] px-3 py-2">✓ {msg}</p> : null}
          {tab === "import" ? <>
            <section data-guide="stock-cost-template" className="card p-4 space-y-2">
              <p className="text-[13.5px] font-semibold">① {L("ดาวน์โหลดแม่แบบ แล้วกรอกคอลัมน์ \"ต้นทุนใหม่\"", "Download the template and fill \"New cost\"", "下载模板并填写新成本")}</p>
              <div className="flex flex-wrap gap-2">
                <button disabled={!!busy} onClick={() => void template("stocked")} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5">{busy === "tpl" ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}{L("สินค้าที่มีสต๊อก/เปิดขาย", "Stocked / on-sale products", "有库存/在售")}</button>
                <button disabled={!!busy} onClick={() => void template("all")} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><Download size={14} />{L("สินค้าทั้งหมด", "All products", "全部商品")}</button>
              </div>
              {canSheet ? <div data-guide="stock-cost-sheet" className="flex flex-wrap items-center gap-2 pt-1">
                <button disabled={!!busy} onClick={() => void openSheet("stocked")} className="h-9 px-3 rounded-xl bg-brand/10 text-brand text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-brand/15 disabled:opacity-40">{busy === "sheet" ? <Loader2 size={14} className="animate-spin" /> : <LayoutTemplate size={14} />}{L("เปิดเป็นชีต (แม่แบบต้นทุน)", "Open as a sheet (cost template)", "以表格打开（成本模板）")}</button>
                <button disabled={!!busy} onClick={() => void openSheet("all")} className="h-9 px-2 rounded-xl text-[12px] text-muted hover:text-ink hover:bg-surface2 disabled:opacity-40">{L("ทุกสินค้า", "all products", "全部商品")}</button>
                <span className="text-[11.5px] text-muted basis-full">{L("แก้ในแอปพร้อมทีม คอลัมน์ล็อก ตรวจค่าทันที แล้วกด “นำไปใช้กับระบบ” ในชีต — บันทึกผ่านขั้นตอนนี้ (เหตุผล + ย้อนกลับทั้งชุดได้ในแท็บประวัติ)", "Co-edit in the app with locked columns and live checks, then “Apply to system” from the sheet — saved through this same flow (reason + batch revert in History)", "在应用内协同编辑，然后在表格中“应用到系统” — 通过此流程保存（可在历史中整批撤销）")}</span>
              </div> : null}
              <p className="text-[11.5px] text-muted">{L("ใช้ไฟล์ของตัวเองก็ได้ ขอแค่มีคอลัมน์ SKU และคอลัมน์ต้นทุน (ระบบหาหัวคอลัมน์ให้) · แถวที่เว้นว่างจะไม่ถูกแก้", "Your own file works too — just a SKU column and a cost column · blank rows are ignored", "自有文件亦可")}</p>
            </section>
            <section className="card p-4 space-y-2">
              <p className="text-[13.5px] font-semibold">② {L("อัปโหลดไฟล์ (.xlsx / .csv)", "Upload (.xlsx / .csv)", "上传文件")}</p>
              <label data-guide="stock-cost-upload" className="h-24 rounded-xl border-2 border-dashed border-line hover:border-brand grid place-items-center cursor-pointer text-[12.5px] text-muted">
                <span className="inline-flex items-center gap-2">{busy === "read" || busy === "preview" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}{file || L("เลือกไฟล์ หรือลากมาวาง", "Choose or drop a file", "选择文件")}</span>
                <input type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </section>
            {pv ? <section data-guide="stock-cost-review" className="card p-4 space-y-3">
              <p className="text-[13.5px] font-semibold">③ {L("ตรวจก่อนบันทึก", "Review before saving", "保存前检查")}</p>
              <div className="flex flex-wrap gap-2 text-[12px]">
                <span className="px-2 py-1 rounded-lg bg-ok/10 text-ok">{L(`จะเปลี่ยน ${formatInt(pv.matched.length)}`, `${formatInt(pv.matched.length)} to change`, `将修改 ${pv.matched.length}`)}</span>
                <span className="px-2 py-1 rounded-lg bg-surface2">{L(`เท่าเดิม ${formatInt(pv.unchanged)}`, `${formatInt(pv.unchanged)} unchanged`, `不变 ${pv.unchanged}`)}</span>
                {pv.unknown.length ? <span className="px-2 py-1 rounded-lg bg-warn/15 text-warn" title={pv.unknown.slice(0, 30).join(", ")}>{L(`SKU ไม่พบ ${formatInt(pv.unknown.length)}`, `${pv.unknown.length} unknown SKUs`, `未找到 ${pv.unknown.length}`)}</span> : null}
                {pv.invalid.length ? <span className="px-2 py-1 rounded-lg bg-danger/10 text-danger" title={pv.invalid.slice(0, 20).map((x) => `${x.sku}: ${x.raw}`).join(", ")}>{L(`ค่าไม่ถูกต้อง ${formatInt(pv.invalid.length)}`, `${pv.invalid.length} invalid`, `无效 ${pv.invalid.length}`)}</span> : null}
                {big ? <span className="px-2 py-1 rounded-lg bg-warn/15 text-warn inline-flex items-center gap-1"><AlertTriangle size={12} />{L(`เปลี่ยนแรง ≥50% ${big} รายการ — ตรวจให้แน่ใจ`, `${big} change ≥50% — double-check`, `${big} 项变动≥50%`)}</span> : null}
              </div>
              <div className="max-h-[42vh] overflow-auto rounded-xl border border-line">
                <table className="w-full text-[12.5px]"><thead className="sticky top-0 bg-brand text-white text-[11.5px]"><tr><th className="px-3 py-2 text-left">SKU</th><th className="px-3 py-2 text-left">{L("สินค้า", "Product", "商品")}</th><th className="px-3 py-2 text-right">{L("เดิม", "Old", "原")}</th><th className="px-3 py-2 text-right">{L("ใหม่", "New", "新")}</th><th className="px-3 py-2 text-right">%</th></tr></thead>
                  <tbody className="divide-y divide-line/60">{pv.matched.slice(0, 2000).map((m) => { const p = pct(m); return (
                    <tr key={m.product_id} className={p != null && Math.abs(p) >= 50 ? "bg-warn/8" : ""}><td className="px-3 py-1.5 font-mono text-[11.5px]">{m.sku}</td><td className="px-3 py-1.5 truncate max-w-[260px]" translate="no">{m.name}</td>
                      <td className="px-3 py-1.5 text-right tnum text-muted">{formatTHB(m.old, false)}</td><td className="px-3 py-1.5 text-right tnum font-semibold">{formatTHB(m.cost, false)}</td>
                      <td className={`px-3 py-1.5 text-right tnum ${p == null ? "text-muted" : p > 0 ? "text-danger" : "text-ok"}`}>{p == null ? L("ใหม่", "new", "新") : `${p > 0 ? "+" : ""}${p.toFixed(1)}%`}</td></tr>); })}</tbody></table>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input data-guide="stock-cost-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("ที่มาของต้นทุน เช่น ใบแจ้งราคาจากซัพพลายเออร์ ธ.ค. 69", "Source, e.g. supplier price list Dec", "成本来源")} className="h-10 flex-1 min-w-[240px] rounded-xl border border-line bg-surface px-3 text-[12.5px]" />
                <button data-guide="stock-cost-save" disabled={!pv.matched.length || reason.trim().length < 3 || !!busy} onClick={() => void apply()} className="h-10 px-4 rounded-xl bg-brand text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy === "apply" ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}{L(`บันทึก ${formatInt(pv.matched.length)} รายการ`, `Save ${formatInt(pv.matched.length)}`, `保存 ${pv.matched.length}`)}</button>
              </div>
            </section> : null}
          </> : (
            <section className="card overflow-hidden">
              {!batches ? <p className="py-10 text-center text-muted"><Loader2 className="inline animate-spin" size={16} /></p> : !batches.length ? <p className="py-10 text-center text-[12.5px] text-muted">{L("ยังไม่เคยนำเข้าต้นทุน", "No imports yet", "暂无")}</p> : (
                <div className="divide-y divide-line/70">{batches.map((b) => (
                  <div key={b.id} className={`px-4 py-3 flex flex-wrap items-center gap-3 text-[12.5px] ${b.status === "reverted" ? "opacity-60" : ""}`}>
                    <div className="min-w-0 mr-auto"><p className="font-semibold truncate">{b.title}</p>
                      <p className="text-[11.5px] text-muted">{new Date(b.created_at).toLocaleString(locale === "th" ? "th-TH" : "en-GB")} · {b.creator?.nickname || b.creator?.first_name || ""} · {b.file_name ?? ""} · {L(`${b.rows} แถว เปลี่ยน ${b.changed}`, `${b.rows} rows, ${b.changed} changed`, `${b.rows}行`)}
                        {b.status === "reverted" ? ` · ${L(`ย้อนกลับแล้ว ${b.revert_result?.restored ?? 0}`, `reverted ${b.revert_result?.restored ?? 0}`, `已撤销`)}` : ""}</p></div>
                    {b.status === "applied" ? <button disabled={!!busy} onClick={() => void revert(b)} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1">{busy === b.id ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />}{L("ย้อนกลับ", "Revert", "撤销")}</button> : null}
                  </div>))}</div>)}
            </section>)}
        </div>
      </div>
    </div>
  );
}
