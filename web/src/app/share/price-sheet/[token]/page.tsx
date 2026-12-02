"use client";
// =====================================================================
// ลิงก์สาธารณะของตารางตั้งราคา — ไม่ต้องล็อกอิน · ดูอย่างเดียว · หน้าตาเหมือน Excel · ดาวน์โหลด .xlsx ได้
//   ไม่มีต้นทุน · สด = ร่างล่าสุด + ราคาปัจจุบัน · ภาพนิ่ง = ณ ตอนแชร์
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Sheet, Loader2, ShieldCheck, RefreshCw, Download, Search } from "lucide-react";
import { useL } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { downloadSheetXlsx, safeFile, type XCol } from "@/lib/price-sheet-xlsx";

type Row = { sku: string; name: string; brand: string; category: string; active: boolean; list: number; now: number; ref: number | null; avg: number | null; edits: Record<string, string>; final: number | null };
type Payload = { mode: "live" | "snapshot"; snapshot_at?: string; sheet: { name: string; updated_at: string; version: number; owner: string; rows: Row[] } };
const EK = ["new_list", "special", "start", "end", "branches", "type", "promo", "rounding"] as const;
const letter = (i: number) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

export default function SharedPriceSheet({ params }: { params: { token: string } }) {
  const L = useL();
  const [p, setP] = useState<Payload | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [q, setQ] = useState(""), [onlyEdited, setOnlyEdited] = useState(true);
  const load = async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/share/price-sheet?token=${encodeURIComponent(params.token)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); else { setP(j); setErr(""); if (!(j.sheet.rows as Row[]).some((x) => Object.keys(x.edits ?? {}).length)) setOnlyEdited(false); }
    } catch { setErr(L("เปิดลิงก์ไม่ได้", "Can't open link", "无法打开链接")); } finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, [params.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const cols: (XCol & { key: string; right?: boolean })[] = useMemo(() => [
    { key: "sku", label: "SKU", w: 170 }, { key: "name", label: L("ชื่อสินค้า", "Product", "商品名称"), w: 240 }, { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 100 },
    { key: "category", label: L("หมวด", "Category", "类别"), w: 100 }, { key: "active", label: L("สถานะ", "Status", "状态"), w: 70 },
    { key: "list", label: L("ราคาหลักปัจจุบัน", "Current list", "当前标价"), w: 110, num: true, right: true }, { key: "now", label: L("ราคาขายตอนนี้", "Selling now", "当前售价"), w: 110, num: true, right: true },
    { key: "ref", label: L("ราคาอ้างอิง", "Reference", "参考价"), w: 100, num: true, right: true }, { key: "avg", label: L("ขายจริงเฉลี่ย 90 วัน", "Avg sold 90d", "90天实售均价"), w: 120, num: true, right: true },
    { key: "new_list", label: L("ราคาหลักใหม่", "New list price", "新标价"), w: 110, edit: true, num: true, right: true }, { key: "special", label: L("ราคาพิเศษ / ส่วนลด", "Special / discount", "特价 / 折扣"), w: 130, edit: true, right: true },
    { key: "start", label: L("เริ่ม", "Start", "开始"), w: 100, edit: true }, { key: "end", label: L("ถึง", "End", "结束"), w: 100, edit: true }, { key: "branches", label: L("สาขา", "Branches", "门店"), w: 150, edit: true },
    { key: "type", label: L("ประเภทราคา", "Price type", "价格类型"), w: 120, edit: true }, { key: "promo", label: L("ชื่อโปร", "Promo name", "促销名称"), w: 140, edit: true }, { key: "rounding", label: L("ปัดเศษ", "Rounding", "取整"), w: 100, edit: true },
    { key: "final", label: L("ราคาขายสุดท้าย", "Final price", "最终售价"), w: 115, num: true, right: true },
  ], [L]);
  const val = (r: Row, k: string): string | number | null => (EK as readonly string[]).includes(k) ? r.edits?.[k] ?? "" : k === "active" ? (r.active ? L("เปิดขาย", "On", "在售") : L("ปิดขาย", "Off", "未上架")) : (r as unknown as Record<string, string | number | null>)[k] ?? "";
  const rows = useMemo(() => (p?.sheet.rows ?? []).filter((r) => (!onlyEdited || Object.keys(r.edits ?? {}).length) && (!q.trim() || `${r.sku} ${r.name}`.toLowerCase().includes(q.trim().toLowerCase()))), [p, q, onlyEdited]);
  const d = (s?: string) => (s ? new Date(s).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
  const download = () => void downloadSheetXlsx(`${safeFile(p!.sheet.name)}.xlsx`, p!.sheet.name, `${p!.sheet.name} · ${p!.mode === "snapshot" ? L(`ภาพนิ่ง ${d(p!.snapshot_at)}`, `Snapshot ${d(p!.snapshot_at)}`, `快照 ${d(p!.snapshot_at)}`) : L(`ข้อมูล ณ ${d(new Date().toISOString())}`, `As of ${d(new Date().toISOString())}`, `截至 ${d(new Date().toISOString())}`)}`, cols, rows.map((r) => cols.map((c) => val(r, c.key))));

  if (err) return <div className="min-h-screen grid place-items-center p-6 bg-bg"><div className="card p-8 text-center max-w-sm"><Sheet size={28} className="mx-auto text-muted" /><p className="mt-3 font-semibold">{err}</p><p className="text-xs text-muted mt-1">{L("ขอลิงก์ใหม่จากผู้แชร์", "Ask the sharer for a new link", "请向分享者索取新链接")}</p></div></div>;
  if (!p) return <div className="min-h-screen grid place-items-center bg-bg"><Loader2 className="animate-spin text-muted" /></div>;
  const edited = p.sheet.rows.filter((r) => Object.keys(r.edits ?? {}).length).length;
  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1700px] mx-auto p-4 sm:p-6 space-y-3">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-[#217346]/10 text-[#217346] grid place-items-center"><Sheet size={20} /></span>
          <div className="min-w-0 mr-auto">
            <h1 className="text-lg font-semibold truncate" translate="no">{p.sheet.name}</h1>
            <p className="text-[12px] text-muted">{L(`ตารางตั้งราคา · โดย ${p.sheet.owner} · แก้ ${edited} สินค้า · เวอร์ชัน ${p.sheet.version}`, `Pricing sheet · by ${p.sheet.owner} · ${edited} edited · v${p.sheet.version}`, `定价表 · ${p.sheet.owner} · 已编辑 ${edited} · v${p.sheet.version}`)} · {p.mode === "snapshot" ? L(`ภาพนิ่ง ณ ${d(p.snapshot_at)}`, `Snapshot ${d(p.snapshot_at)}`, `快照 ${d(p.snapshot_at)}`) : L(`ข้อมูลสด (ร่างบันทึกล่าสุด ${d(p.sheet.updated_at)})`, `Live (draft saved ${d(p.sheet.updated_at)})`, `实时（草稿 ${d(p.sheet.updated_at)}）`)}</p>
          </div>
          {p.mode === "live" ? <button onClick={() => void load()} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}{L("รีเฟรช", "Refresh", "刷新")}</button> : null}
          <button onClick={download} className="h-9 px-3 rounded-xl bg-[#217346] text-white text-[12.5px] inline-flex items-center gap-1.5"><Download size={14} />{L("ดาวน์โหลด .xlsx", "Download .xlsx", "下载 .xlsx")}</button>
        </header>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU", "Search", "搜索")} className="w-full h-8 pl-8 pr-2 rounded-lg border border-line bg-surface text-[12.5px]" /></div>
          <label className="text-[12px] inline-flex items-center gap-1.5"><input type="checkbox" checked={onlyEdited} onChange={(e) => setOnlyEdited(e.target.checked)} />{L("เฉพาะแถวที่ตั้งราคา", "Priced rows only", "仅已定价行")}</label>
          <span className="ml-auto text-[11.5px] text-muted inline-flex items-center gap-1"><ShieldCheck size={13} />{L("ดูอย่างเดียว · ไม่แสดงต้นทุน", "View only · cost hidden", "只读 · 不显示成本")}</span>
        </div>
        <div className="overflow-auto rounded-xl border border-line bg-surface max-h-[75vh]">
          <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: cols.reduce((s, c) => s + c.w, 0) + 44 }}>
            <colgroup><col style={{ width: 44 }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}</colgroup>
            <thead className="sticky top-0 z-10">
              <tr style={{ height: 20 }}><th className="bg-[#E9EEF2] border-b border-r border-line" />{cols.map((c, i) => <th key={c.key} className="bg-[#E9EEF2] dark:bg-surface2 border-b border-r border-line text-[10px] text-muted font-normal">{letter(i)}</th>)}</tr>
              <tr style={{ height: 34 }}><th className="bg-surface2 border-b border-r border-line" />{cols.map((c) => <th key={c.key} className={`border-b border-r border-line px-2 text-[11px] font-semibold text-white whitespace-nowrap overflow-hidden text-ellipsis ${c.edit ? "bg-[#7950D8]" : "bg-[#132436]"} ${c.right ? "text-right" : "text-left"}`}>{c.label}</th>)}</tr>
            </thead>
            <tbody>{rows.map((r, i) => (
              <tr key={r.sku} style={{ height: 30 }}>
                <td className="bg-surface2 border-b border-r border-line text-[10.5px] text-center text-muted tnum">{i + 1}</td>
                {cols.map((c) => { const v = val(r, c.key); const num = c.num && v !== "" && v != null && !Number.isNaN(Number(v)); return (
                  <td key={c.key} className={`border-b border-r border-line/70 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""} ${c.edit ? (v ? "bg-[#FFF3C4] dark:bg-amber-500/20 font-semibold" : "bg-[#FFFBEA] dark:bg-amber-500/[0.07]") : ""} ${c.key === "final" && v ? "font-semibold text-danger" : ""} ${c.key === "sku" ? "font-mono text-[11.5px]" : ""}`} translate={c.key === "name" || c.key === "sku" ? "no" : undefined} title={String(v ?? "")}>
                    {num ? formatTHB(Number(v), false) : String(v ?? "")}</td>); })}
              </tr>))}</tbody>
          </table>
          {!rows.length ? <p className="text-center text-sm text-muted py-10">{L("ไม่มีแถว", "No rows", "没有数据")}</p> : null}
        </div>
        <p className="text-[11px] text-muted">{formatInt(rows.length)} {L("แถว", "rows", "行")} · {L("ไฟล์ที่ดาวน์โหลดใช้นำเข้าราคากลับเข้าระบบได้", "The downloaded file can be imported back", "下载的文件可重新导入")}</p>
      </div>
    </div>
  );
}
