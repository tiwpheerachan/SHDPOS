"use client";
// =====================================================================
// ลิงก์สาธารณะของมุมมอง "แท็บสินค้า" — ตารางแบบ Excel อ่านอย่างเดียว ตามมุมมองที่แชร์ (ตัวกรองคอลัมน์ · การเรียง · คอลัมน์ที่แสดง)
//   ไม่มีต้นทุน · คอลัมน์ที่ผู้แชร์ไม่มีสิทธิ์เห็นถูกตัดที่เซิร์ฟเวอร์แล้ว · ค้นหาเพิ่ม/แบ่งหน้าได้ · ดาวน์โหลด .xlsx
// =====================================================================
import { useMemo, useState } from "react";
import { Package, RefreshCw, Loader2, Download, Search, ShieldCheck } from "lucide-react";
import { useL } from "@/lib/i18n/provider";
import { formatTHB, formatInt } from "@/lib/money";
import { applyColFilters, type ColFilters, type ColType } from "@/components/admin/xgrid";
import { downloadSheetXlsx, safeFile, type XCol } from "@/lib/price-sheet-xlsx";

type Row = Record<string, unknown> & { key: string; sku: string; name: string; pos_id: string | null; is_active: boolean | null };
type Col = { key: string; label: string; w: number; type: ColType; right?: boolean; money?: boolean; tone: string };
const letter = (i: number) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

export function CatalogShared({ name, state, rows, total, hiddenFields, onRefresh, busy }: { name: string; state: Record<string, unknown>; rows: Row[]; total: number; hiddenFields: string[]; onRefresh: () => void; busy: boolean }) {
  const L = useL();
  const [q, setQ] = useState(""), [page, setPage] = useState(0);
  const n = (x: unknown) => Number(x) || 0;
  const all: Col[] = useMemo(() => [
    { key: "sku", label: "SKU", w: 160, type: "text", tone: "bg-brand text-white" },
    { key: "name", label: L("ชื่อสินค้า", "Product", "商品名称"), w: 260, type: "text", tone: "bg-brand text-white" },
    { key: "brand", label: L("แบรนด์", "Brand", "品牌"), w: 110, type: "text", tone: "bg-brand text-white" },
    { key: "pos", label: L("สถานะ POS", "POS status", "POS 状态"), w: 105, type: "text", tone: "bg-peach text-[#7A3B22]" },
    { key: "list", label: L("ราคาหลัก", "List price", "标价"), w: 105, type: "number", right: true, money: true, tone: "bg-sky-300 text-ink" },
    { key: "now", label: L("ราคาขายตอนนี้", "Selling now", "当前售价"), w: 115, type: "number", right: true, money: true, tone: "bg-sky-300 text-ink" },
    { key: "promo", label: L("ชื่อโปร", "Promo", "促销"), w: 140, type: "text", tone: "bg-aqua text-brand" },
    { key: "ref", label: L("ราคาอ้างอิง", "Reference", "参考价"), w: 105, type: "number", right: true, money: true, tone: "bg-aqua text-brand" },
    { key: "a90", label: L("ราคาขายจริงเฉลี่ย", "Avg sold price", "实售均价"), w: 120, type: "number", right: true, money: true, tone: "bg-aqua text-brand" },
    { key: "on_hand", label: L("สต๊อก", "Stock", "库存"), w: 75, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "u90", label: L("ชิ้น 90 วัน", "Units 90d", "90天件数"), w: 85, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "r90", label: L("ยอด 90 วัน", "Sales 90d", "90天销售额"), w: 115, type: "number", right: true, money: true, tone: "bg-mint text-[#1F5E46]" },
    { key: "last", label: L("ขายล่าสุด", "Last sold", "最近售出"), w: 95, type: "date", tone: "bg-mint text-[#1F5E46]" },
  ], [L]);
  const text = (r: Row, k: string): string => {
    const num = (x: unknown) => (x != null && n(x) !== 0 ? String(Math.round(n(x) * 100) / 100) : "");
    switch (k) {
      case "sku": return r.sku; case "name": return r.name; case "brand": return String(r.brand_name ?? "");
      case "pos": return r.pos_id ? (r.is_active ? L("เปิดขาย", "On sale", "在售") : L("ปิด/รอตรวจ", "Off", "未上架")) : L("ยังไม่นำเข้า", "Not in POS", "未导入");
      case "list": return r.pos_id ? num(r.price) : ""; case "now": return r.pos_id ? num(r.current_price) : ""; case "promo": return String(r.rule_name ?? "");
      case "ref": return num(r.ref_price); case "a90": return num(r.avg_price_90d); case "on_hand": return num(r.on_hand); case "u90": return num(r.units_90d); case "r90": return num(r.revenue_90d); case "last": return String(r.last_sold ?? "");
      default: return "";
    }
  };
  // คอลัมน์ที่เซิร์ฟเวอร์ตัดออก (ไม่มีข้อมูลเลย) หรือมุมมองซ่อนไว้ → ไม่แสดง
  const viewHidden = new Set(Array.isArray(state.hidden) ? (state.hidden as string[]) : []);
  const gone = new Set<string>([...(hiddenFields.includes("ref_price") ? ["ref"] : []), ...(hiddenFields.includes("actual_price") ? ["a90"] : []), ...(hiddenFields.includes("stock") ? ["on_hand"] : []), ...(hiddenFields.includes("sales") ? ["u90", "r90", "last"] : []), ...(hiddenFields.includes("promo") ? ["promo"] : [])]);
  const cols = all.filter((c) => !gone.has(c.key) && !viewHidden.has(c.key === "promo" ? "promo" : c.key));
  const typeOf = (k: string): ColType => all.find((c) => c.key === k)?.type ?? "text";
  const shown = useMemo(() => {
    let r = applyColFilters(rows, (state.colFilters as ColFilters) ?? {}, text, typeOf);
    const t = q.trim().toLowerCase(); if (t) r = r.filter((x) => `${x.sku} ${x.name}`.toLowerCase().includes(t));
    const s = state.colSort as { key: string; dir: 1 | -1 } | null;
    if (s) r = [...r].sort((a, b) => { const x = text(a, s.key), y = text(b, s.key); return (typeOf(s.key) === "number" ? n(x) - n(y) : x.localeCompare(y)) * s.dir; });
    return r;
  }, [rows, q, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const SIZE = 100, pages = Math.max(1, Math.ceil(shown.length / SIZE)), pg = Math.min(page, pages - 1);
  const download = () => void downloadSheetXlsx(`${safeFile(name)}.xlsx`, name, `${name} · ${formatInt(shown.length)} ${L("สินค้า", "products", "商品")}`, cols.map((c): XCol => ({ label: c.label, w: c.w, num: c.right })), shown.map((r) => cols.map((c) => text(r, c.key))));
  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-[1700px] mx-auto p-4 sm:p-6 space-y-3">
        <header className="flex flex-wrap items-center gap-3">
          <span className="h-11 w-11 rounded-2xl bg-brand/10 text-brand grid place-items-center"><Package size={20} /></span>
          <div className="min-w-0 mr-auto"><h1 className="text-lg font-semibold truncate" translate="no">{name}</h1>
            <p className="text-[12px] text-muted">{L(`สินค้าและราคา · ${formatInt(shown.length)} จาก ${formatInt(total)} รายการ · ข้อมูลสด`, `Products & prices · ${formatInt(shown.length)} of ${formatInt(total)} · live`, `商品与价格 · ${formatInt(shown.length)} / ${formatInt(total)} · 实时`)}</p></div>
          <button onClick={onRefresh} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5">{busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}{L("รีเฟรช", "Refresh", "刷新")}</button>
          <button onClick={download} className="h-9 px-3 rounded-xl bg-brand text-white text-[12.5px] inline-flex items-center gap-1.5"><Download size={14} />.xlsx</button>
        </header>
        <div className="relative w-72"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder={L("ค้นหาชื่อ / SKU", "Search name / SKU", "搜索")} className="w-full h-8 pl-8 pr-2 rounded-lg border border-line bg-surface text-[12.5px]" /></div>
        <div className="overflow-auto rounded-xl border border-line bg-surface max-h-[72vh]">
          <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: cols.reduce((s, c) => s + c.w, 0) + 44 }}>
            <colgroup><col style={{ width: 44 }} />{cols.map((c) => <col key={c.key} style={{ width: c.w }} />)}</colgroup>
            <thead className="sticky top-0 z-10"><tr style={{ height: 38 }}>
              <th className="bg-brand border-b border-white/10" />
              {cols.map((c, i) => <th key={c.key} className={`${c.tone} border-b border-r border-black/5 px-2 py-1 font-semibold text-[11.5px] ${c.right ? "text-right" : "text-left"} whitespace-nowrap overflow-hidden text-ellipsis`}><span className="block text-[9.5px] font-normal opacity-60">{letter(i)}</span>{c.label}</th>)}
            </tr></thead>
            <tbody>{shown.slice(pg * SIZE, (pg + 1) * SIZE).map((r, i) => (
              <tr key={r.key} style={{ height: 32 }}>
                <td className="bg-surface2 border-b border-r border-line/60 text-[10.5px] text-center tnum text-muted">{pg * SIZE + i + 1}</td>
                {cols.map((c) => { const t = text(r, c.key); return (
                  <td key={c.key} className={`border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right tnum" : ""} ${c.key === "list" || c.key === "now" ? "bg-sky-200/50 text-ink font-semibold" : ""} ${c.key === "sku" ? "font-mono text-[11.5px]" : ""}`} translate={c.key === "name" || c.key === "sku" ? "no" : undefined} title={c.key === "name" ? t : undefined}>
                    {c.money && t ? formatTHB(n(t), false) : c.type === "number" && t ? formatInt(n(t)) : t}</td>); })}
              </tr>))}</tbody>
          </table>
          {!shown.length ? <p className="text-center text-sm text-muted py-10">{L("ไม่มีสินค้าตามมุมมองนี้", "No products in this view", "无商品")}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
          <ShieldCheck size={12} />{L("ลิงก์อ่านอย่างเดียว · ไม่มีต้นทุน · ผู้แชร์ปิด/หมดอายุลิงก์ได้", "Read-only link · no cost data · the sharer can disable it", "只读链接 · 不含成本")}
          <span className="ml-auto inline-flex items-center gap-1"><button disabled={!pg} onClick={() => setPage(pg - 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">‹</button><span className="tnum">{pg + 1} / {pages}</span><button disabled={pg + 1 >= pages} onClick={() => setPage(pg + 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">›</button></span>
        </div>
      </div>
    </div>
  );
}
