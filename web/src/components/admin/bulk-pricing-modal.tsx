"use client";
// =====================================================================
// ตั้งราคาหลายรายการ — กรองละเอียดก่อนส่งเข้าระบบตั้งราคา
//   ซ้าย: ตัวกรอง (แบรนด์ · สภาพ · สถานะขาย · สถานะราคา · ช่วงราคา · สต๊อก · ยอดขาย 90 วัน · ค้นหา) — ทุกตัวเลือกบอกจำนวน
//   กลาง: รายการที่จะส่ง (ติ๊กเอาออกรายตัวได้) + สรุป (ใน POS / ยังไม่มีในระบบขาย / ไม่มีราคา / แบรนด์)
//   ล่าง: เลือกวิธี — หน้าต่างเดียว (≤300) · ตาราง Excel บนเว็บ · ดาวน์โหลดเทมเพลต · นำเข้าไฟล์ (AI ตรวจ)
// =====================================================================
import { useMemo, useState } from "react";
import { X, Search, Tag, Sheet, FileDown, FileUp, Layers, Check, Loader2, Store, PackagePlus, AlertTriangle, RotateCcw, Boxes } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useDrawerWidth } from "@/components/admin/drawer-resize";
import { formatTHB, formatInt } from "@/lib/money";
import { SkuImage } from "@/components/sku-image";
import { condName } from "@/components/admin/catalog-detail-drawer";

export type BulkRow = {
  key: string; sku_id: string | null; sku: string; name: string; brand_id: string | null; brand_name: string | null; cond: string; cond_grade: string | null;
  pos_id: string | null; is_active: boolean | null; price: number | null; image_url: string | null; on_hand: number | null; units_90d: number | null; ref_price: number | null;
};
export type BulkKind = "dialog" | "sheet" | "export" | "import";
type Price = { current_price: number; price: number; rule_id?: string | null } | null;
const n = (x: number | null | undefined) => Number(x) || 0;

const chip = (on: boolean) => `h-7 px-2.5 rounded-full border text-[11.5px] inline-flex items-center gap-1 transition ${on ? "border-coral bg-coral/15 text-[#4B3FB8] font-semibold" : "border-line bg-surface hover:border-coral/50"}`;
function Seg<T extends string>({ v, set, opts }: { v: T; set: (x: T) => void; opts: [T, string, number | null][] }) {
  return <div className="flex flex-wrap gap-1.5">{opts.map(([k, t, c]) => <button key={k} onClick={() => set(k)} className={chip(v === k)}>{t}{c != null ? <span className="text-muted tnum font-normal">{formatInt(c)}</span> : null}</button>)}</div>;
}
function Sec({ title, children }: { title: string; children: React.ReactNode }) { return <div><p className="text-[11px] font-semibold text-muted uppercase tracking-wide mb-1.5">{title}</p>{children}</div>; }

export function BulkPricingModal({ hideStock, hideSales, base, selectedCount, scope, setScope, posPrice, canCreate, includeNew, setIncludeNew, busy, progress, err, dialogMax, onRun, onClose }: {
  /** สิทธิ์รายคอลัมน์: ซ่อนสต๊อก / ยอดขาย */ hideStock?: boolean; hideSales?: boolean;
  base: BulkRow[]; selectedCount: number; scope: "filtered" | "selected"; setScope: (s: "filtered" | "selected") => void; posPrice: (r: BulkRow) => Price;
  canCreate: boolean; includeNew: boolean; setIncludeNew: (v: boolean) => void; busy: boolean; progress: { done: number; total: number } | null; err: string; dialogMax: number;
  onRun: (kind: BulkKind, rows: BulkRow[]) => void; onClose: () => void;
}) {
  const { L } = useI18n();
  const dw = useDrawerWidth("bulk-pricing", 1000, 520);
  const [brands, setBrands] = useState<string[]>([]), [conds, setConds] = useState<string[]>([]);
  const [sale, setSale] = useState<"all" | "on" | "off" | "notin">("all"), [pstate, setPstate] = useState<"all" | "noprice" | "priced" | "promo" | "nopromo">("all");
  const [stock, setStock] = useState<"all" | "in" | "out">("all"), [sold, setSold] = useState<"all" | "sold" | "never">("all");
  const [pmin, setPmin] = useState(""), [pmax, setPmax] = useState(""), [q, setQ] = useState("");
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const now = (r: BulkRow) => n(posPrice(r)?.current_price ?? r.price);
  const listP = (r: BulkRow) => n(posPrice(r)?.price ?? r.price);
  const test = {
    brand: (r: BulkRow) => !brands.length || brands.includes(r.brand_id ?? "-"),
    cond: (r: BulkRow) => !conds.length || conds.includes(r.cond),
    sale: (r: BulkRow) => sale === "all" || (sale === "notin" ? !r.pos_id : !!r.pos_id && (sale === "on") === !!r.is_active),
    pstate: (r: BulkRow) => pstate === "all" || (pstate === "noprice" ? !(listP(r) > 0) : pstate === "priced" ? listP(r) > 0 : pstate === "promo" ? !!posPrice(r)?.rule_id : !posPrice(r)?.rule_id),
    range: (r: BulkRow) => { const p = now(r) || n(r.ref_price); return (!pmin || p >= Number(pmin)) && (!pmax || p <= Number(pmax)); },
    stock: (r: BulkRow) => stock === "all" || (stock === "in" ? n(r.on_hand) > 0 : n(r.on_hand) <= 0),
    sold: (r: BulkRow) => sold === "all" || (sold === "sold" ? n(r.units_90d) > 0 : n(r.units_90d) <= 0),
    q: (r: BulkRow) => !q.trim() || `${r.sku} ${r.name}`.toLowerCase().includes(q.trim().toLowerCase()),
  };
  const keys = Object.keys(test) as (keyof typeof test)[];
  /** ผ่านทุกตัวกรอง ยกเว้น skip (ใช้นับจำนวนบนปุ่มของตัวกรองนั้น) */
  const pass = (r: BulkRow, skip?: keyof typeof test) => keys.every((k) => k === skip || test[k](r));
  const matched = useMemo(() => base.filter((r) => pass(r)), [base, brands, conds, sale, pstate, stock, sold, pmin, pmax, q, posPrice]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = matched.filter((r) => !excluded.has(r.key));
  const cnt = (skip: keyof typeof test, pred: (r: BulkRow) => boolean) => base.filter((r) => pass(r, skip) && pred(r)).length;
  const stat = {
    inPos: chosen.filter((r) => r.pos_id).length, notIn: chosen.filter((r) => !r.pos_id && r.sku_id).length,
    noprice: chosen.filter((r) => r.pos_id && !(listP(r) > 0)).length, brands: new Set(chosen.map((r) => r.brand_id)).size,
  };
  const willSend = stat.inPos + (includeNew && canCreate ? stat.notIn : 0);
  const brandOpts = useMemo(() => { const m = new Map<string, string>(); for (const r of base) m.set(r.brand_id ?? "-", r.brand_name ?? L("ไม่มีแบรนด์", "No brand", "无品牌")); return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1])); }, [base, L]);
  const condOpts = useMemo(() => [...new Set(base.map((r) => r.cond))], [base]);
  const active = brands.length + conds.length + [sale !== "all", pstate !== "all", stock !== "all", sold !== "all", !!pmin, !!pmax, !!q.trim()].filter(Boolean).length + (excluded.size ? 1 : 0);
  const reset = () => { setBrands([]); setConds([]); setSale("all"); setPstate("all"); setStock("all"); setSold("all"); setPmin(""); setPmax(""); setQ(""); setExcluded(new Set()); };

  const ACTIONS: { k: BulkKind; icon: React.ReactNode; t: string; d: string; tone: string; disabled?: string }[] = [
    { k: "sheet", icon: <Sheet size={13} />, t: L("ตาราง Excel บนเว็บ", "Web Excel sheet", "网页 Excel 表格"), d: L("กรอกเหมือน Excel · วางจาก Excel · ร่าง/แชร์ได้ · ตรวจกฎ + AI", "Type like Excel · paste · drafts/share · rules + AI", "像 Excel 填写 · 可粘贴 · 草稿/共享"), tone: "from-[#7C6CF5] to-[#9C90FC]" },
    { k: "dialog", icon: <Tag size={13} />, t: L("หน้าต่างเดียว", "One dialog", "单窗口"), d: L(`ตั้งโปร/ราคาปกติทุกตัวพร้อมกัน (≤ ${dialogMax} รายการ)`, `Promo or list price for all (≤ ${dialogMax})`, `一次设置（≤ ${dialogMax}）`), tone: "from-brand to-[#2B3F7A]", disabled: willSend > dialogMax ? L(`เลือกไว้ ${formatInt(willSend)} — เกิน ${dialogMax}`, `${formatInt(willSend)} selected — over ${dialogMax}`, `超过 ${dialogMax}`) : undefined },
    { k: "export", icon: <FileDown size={13} />, t: L("ดาวน์โหลดเทมเพลต", "Download template", "下载模板"), d: L("กรอกในไฟล์ Excel แล้วนำเข้ากลับ", "Fill in Excel, then import", "在 Excel 中填写后导入"), tone: "from-[#2FA37A] to-[#5FC9A0]" },
    { k: "import", icon: <FileUp size={13} />, t: L("นำเข้าไฟล์ราคา", "Import price file", "导入价格文件"), d: L("AI อ่านคอลัมน์ + ตรวจราคา · ย้อนกลับได้", "AI reads columns + checks prices · revertible", "AI 识别并检查 · 可撤回"), tone: "from-[#E08A5E] to-[#F2B38F]" },
  ];

  return (
    <div className="fixed inset-0 z-[80] bg-black/35 flex justify-end" onClick={busy ? undefined : onClose}>
      <div style={dw.style} className="relative h-full bg-surface border-l border-line shadow-pop flex flex-col overflow-hidden drawer-in" onClick={(e) => e.stopPropagation()}>
        {dw.handle}
        {/* หัว */}
        <div className="relative px-5 py-4 bg-gradient-to-r from-brand via-[#22356B] to-[#4B3FB8] text-white">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-white/15 grid place-items-center"><Layers size={20} /></span>
            <div className="mr-auto">
              <p className="text-[16px] font-semibold">{L("ตั้งราคาหลายรายการ", "Bulk pricing", "批量定价")}</p>
              <p className="text-[12px] text-white/75">{L("กรองให้เหลือเฉพาะสินค้าที่จะตั้งราคา แล้วเลือกวิธี — ตัวเลขทุกจุดนับจากรายการจริง", "Narrow down to the products to price, then pick a method — every number is exact", "筛选要定价的商品后选择方式")}</p>
            </div>
            {dw.maxButton}
            <button onClick={onClose} disabled={busy} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-white/15"><X size={18} /></button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
            {[[L("จะส่งไปตั้งราคา", "To be priced", "将定价"), formatInt(willSend), "bg-white text-brand"], [L("มีในระบบขาย", "In POS", "已在 POS"), formatInt(stat.inPos), "bg-white/15"], [L("ยังไม่มีในระบบขาย", "Not in POS", "未在 POS"), formatInt(stat.notIn), "bg-white/15"], [L("ยังไม่มีราคา", "No price", "无价格"), formatInt(stat.noprice), "bg-white/15"], [L("แบรนด์", "Brands", "品牌"), formatInt(stat.brands), "bg-white/15"]].map(([l, v, c]) => (
              <span key={l} className={`rounded-xl px-3 py-1.5 ${c}`}><span className="opacity-80">{l}</span> <b className="tnum text-[14px] ml-1">{v}</b></span>))}
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[300px_minmax(0,1fr)] overflow-hidden">
          {/* ตัวกรอง */}
          <div className="p-4 space-y-4 overflow-auto border-b md:border-b-0 md:border-r border-line bg-surface2/40">
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-semibold mr-auto">{L("ตัวกรอง", "Filters", "筛选")}{active ? <span className="ml-1.5 text-[11px] px-1.5 py-0.5 rounded-full bg-coral text-white">{active}</span> : null}</p>
              {active ? <button onClick={reset} className="text-[11.5px] text-muted inline-flex items-center gap-1 hover:text-ink"><RotateCcw size={12} />{L("ล้างทั้งหมด", "Reset", "重置")}</button> : null}
            </div>
            <Sec title={L("ขอบเขต", "Scope", "范围")}>
              <div className="grid grid-cols-2 gap-1.5">
                <button onClick={() => setScope("filtered")} className={`rounded-xl border px-2.5 py-2 text-left text-[12px] ${scope === "filtered" ? "border-coral bg-coral/10" : "border-line bg-surface"}`}><b className="block">{L("ตามตารางสินค้า", "Product table", "商品表")}</b><span className="text-muted">{L("ที่กรองไว้", "as filtered", "已筛选")}</span></button>
                <button disabled={selectedCount < 2} onClick={() => setScope("selected")} className={`rounded-xl border px-2.5 py-2 text-left text-[12px] disabled:opacity-45 ${scope === "selected" ? "border-coral bg-coral/10" : "border-line bg-surface"}`}><b className="block">{L(`แถวที่ไฮไลต์ (${formatInt(selectedCount)})`, `Highlighted (${formatInt(selectedCount)})`, `选中（${formatInt(selectedCount)}）`)}</b><span className="text-muted">{selectedCount < 2 ? L("ลากเลือกในตารางก่อน", "drag-select first", "先拖选") : L("เฉพาะที่เลือก", "selected only", "仅选中")}</span></button>
              </div>
            </Sec>
            <div className="relative"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ / SKU", "Search name / SKU", "搜索名称 / SKU")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px] outline-none focus:border-coral/60" /></div>
            <Sec title={L("แบรนด์", "Brand", "品牌")}>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-auto">{brandOpts.map(([id, name]) => { const on = brands.includes(id), c = cnt("brand", (r) => (r.brand_id ?? "-") === id); return (
                <button key={id} onClick={() => setBrands((x) => (on ? x.filter((y) => y !== id) : [...x, id]))} className={`${chip(on)} ${!c && !on ? "opacity-40" : ""}`} translate="no">{on ? <Check size={11} /> : null}{name}<span className="text-muted tnum font-normal">{formatInt(c)}</span></button>); })}</div>
            </Sec>
            {condOpts.length > 1 ? <Sec title={L("สภาพสินค้า", "Condition", "状态")}>
              <div className="flex flex-wrap gap-1.5">{condOpts.map((c) => { const on = conds.includes(c); return <button key={c} onClick={() => setConds((x) => (on ? x.filter((y) => y !== c) : [...x, c]))} className={chip(on)}>{on ? <Check size={11} /> : null}{condName(L, c, null)}<span className="text-muted tnum font-normal">{formatInt(cnt("cond", (r) => r.cond === c))}</span></button>; })}</div>
            </Sec> : null}
            <Sec title={L("สถานะขาย", "Sale status", "销售状态")}><Seg v={sale} set={setSale} opts={[["all", L("ทั้งหมด", "All", "全部"), null], ["on", L("เปิดขาย", "On sale", "在售"), cnt("sale", (r) => !!r.pos_id && !!r.is_active)], ["off", L("ปิดขาย", "Off sale", "未上架"), cnt("sale", (r) => !!r.pos_id && !r.is_active)], ["notin", L("ยังไม่มีในระบบขาย", "Not in POS", "未在 POS"), cnt("sale", (r) => !r.pos_id)]]} /></Sec>
            <Sec title={L("สถานะราคา", "Price status", "价格状态")}><Seg v={pstate} set={setPstate} opts={[["all", L("ทั้งหมด", "All", "全部"), null], ["noprice", L("ยังไม่มีราคา", "No price", "无价格"), cnt("pstate", (r) => !(listP(r) > 0))], ["priced", L("มีราคาแล้ว", "Priced", "已定价"), cnt("pstate", (r) => listP(r) > 0)], ["promo", L("มีโปรอยู่", "On promo", "促销中"), cnt("pstate", (r) => !!posPrice(r)?.rule_id)], ["nopromo", L("ไม่มีโปร", "No promo", "无促销"), cnt("pstate", (r) => !posPrice(r)?.rule_id)]]} /></Sec>
            <Sec title={L("ช่วงราคา (ราคาขายตอนนี้ หรือราคาอ้างอิง)", "Price range (selling or reference)", "价格区间")}>
              <div className="flex items-center gap-1.5"><input type="number" min={0} value={pmin} onChange={(e) => setPmin(e.target.value)} placeholder={L("ต่ำสุด ฿", "Min ฿", "最低 ฿")} className="flex-1 min-w-0 h-8 rounded-lg border border-line bg-surface px-2 text-[12.5px] tnum" /><span className="text-muted">–</span><input type="number" min={0} value={pmax} onChange={(e) => setPmax(e.target.value)} placeholder={L("สูงสุด ฿", "Max ฿", "最高 ฿")} className="flex-1 min-w-0 h-8 rounded-lg border border-line bg-surface px-2 text-[12.5px] tnum" /></div>
            </Sec>
            {!hideStock ? <Sec title={L("สต๊อก", "Stock", "库存")}><Seg v={stock} set={setStock} opts={[["all", L("ทั้งหมด", "All", "全部"), null], ["in", L("มีสต๊อก", "In stock", "有货"), cnt("stock", (r) => n(r.on_hand) > 0)], ["out", L("ไม่มีสต๊อก", "No stock", "无货"), cnt("stock", (r) => n(r.on_hand) <= 0)]]} /></Sec> : null}
            {!hideSales ? <Sec title={L("ยอดขาย 90 วัน", "Sales in 90 days", "90 天销售")}><Seg v={sold} set={setSold} opts={[["all", L("ทั้งหมด", "All", "全部"), null], ["sold", L("ขายได้", "Sold", "有销售"), cnt("sold", (r) => n(r.units_90d) > 0)], ["never", L("ไม่มียอดขาย", "No sales", "无销售"), cnt("sold", (r) => n(r.units_90d) <= 0)]]} /></Sec> : null}
          </div>

          {/* รายการ */}
          <div className="flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-line flex flex-wrap items-center gap-2 text-[12px]">
              <span className="font-semibold">{L(`ตรงตัวกรอง ${formatInt(matched.length)} จาก ${formatInt(base.length)}`, `${formatInt(matched.length)} of ${formatInt(base.length)} match`, `匹配 ${formatInt(matched.length)} / ${formatInt(base.length)}`)}</span>
              {excluded.size ? <span className="text-muted">· {L(`เอาออก ${formatInt(excluded.size)}`, `${formatInt(excluded.size)} excluded`, `排除 ${formatInt(excluded.size)}`)} <button onClick={() => setExcluded(new Set())} className="underline">{L("คืนทั้งหมด", "restore", "恢复")}</button></span> : null}
              <span className="ml-auto text-muted">{L("ติ๊กออกเพื่อไม่เอาบางรายการ", "Untick to leave items out", "取消勾选以排除")}</span>
            </div>
            <div className="flex-1 min-h-[220px] overflow-auto">
              <table className="w-full text-[12px] border-separate border-spacing-0">
                <thead className="sticky top-0 z-10 bg-surface2 text-[10.5px] text-muted"><tr>
                  <th className="w-9 border-b border-line py-1.5"><input type="checkbox" checked={!matched.some((r) => excluded.has(r.key))} onChange={(e) => setExcluded(e.target.checked ? new Set() : new Set(matched.map((r) => r.key)))} /></th>
                  <th className="border-b border-line text-left font-medium px-2">{L("สินค้า", "Product", "商品")}</th>
                  <th className="border-b border-line text-left font-medium px-2">{L("แบรนด์", "Brand", "品牌")}</th>
                  <th className="border-b border-line text-left font-medium px-2">{L("ระบบขาย", "POS", "POS")}</th>
                  <th className="border-b border-line text-right font-medium px-2">{L("ราคาตอนนี้", "Now", "当前")}</th>
                  {!hideStock ? <th className="border-b border-line text-right font-medium px-2">{L("สต๊อก", "Stock", "库存")}</th> : null}
                  {!hideSales ? <th className="border-b border-line text-right font-medium px-2 pr-4">{L("ขาย 90 วัน", "Sold 90d", "90天")}</th> : null}
                </tr></thead>
                <tbody>{matched.slice(0, 300).map((r) => { const off = excluded.has(r.key), p = now(r); return (
                  <tr key={r.key} className={`hover:bg-coral/[0.05] ${off ? "opacity-40" : ""}`}>
                    <td className="border-b border-line/50 text-center"><input type="checkbox" checked={!off} onChange={() => setExcluded((x) => { const s = new Set(x); if (s.has(r.key)) s.delete(r.key); else s.add(r.key); return s; })} /></td>
                    <td className="border-b border-line/50 px-2 py-1.5 max-w-[280px]"><div className="flex items-center gap-2"><span className="w-7 h-7 rounded-md overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku} src={r.image_url} iconSize={11} className="w-full h-full" /></span><span className="min-w-0"><span className="block truncate font-medium" translate="no">{r.name}</span><span className="block truncate font-mono text-[10.5px] text-muted" translate="no">{r.sku}</span></span></div></td>
                    <td className="border-b border-line/50 px-2 text-muted truncate max-w-[110px]" translate="no">{r.brand_name ?? "—"}</td>
                    <td className="border-b border-line/50 px-2">{r.pos_id ? (r.is_active ? <span className="text-[10.5px] px-1.5 py-px rounded-full bg-ok/12 text-ok">{L("เปิดขาย", "On", "在售")}</span> : <span className="text-[10.5px] px-1.5 py-px rounded-full bg-surface2 text-muted">{L("ปิดขาย", "Off", "未上架")}</span>) : <span className="text-[10.5px] px-1.5 py-px rounded-full border border-dashed border-line text-muted">{L("ยังไม่มี", "Not in", "未导入")}</span>}</td>
                    <td className="border-b border-line/50 px-2 text-right tnum">{p ? <span className={posPrice(r)?.rule_id ? "text-danger" : ""}>{formatTHB(p, false)}</span> : r.pos_id ? <span className="text-warn text-[11px]">{L("ไม่มีราคา", "none", "无")}</span> : <span className="text-muted">~{n(r.ref_price) ? formatTHB(n(r.ref_price), false) : "—"}</span>}</td>
                    {!hideStock ? <td className="border-b border-line/50 px-2 text-right tnum text-muted">{n(r.on_hand) ? formatInt(n(r.on_hand)) : ""}</td> : null}
                    {!hideSales ? <td className="border-b border-line/50 px-2 pr-4 text-right tnum text-muted">{n(r.units_90d) ? formatInt(n(r.units_90d)) : ""}</td> : null}
                  </tr>); })}</tbody>
              </table>
              {matched.length > 300 ? <p className="text-center text-[11.5px] text-muted py-2">{L(`แสดง 300 จาก ${formatInt(matched.length)} — ทั้งหมดจะถูกส่งไป (กรองเพิ่มเพื่อดู/ติ๊กรายตัว)`, `Showing 300 of ${formatInt(matched.length)} — all will be sent`, `显示 300 / ${formatInt(matched.length)}`)}</p> : null}
              {!matched.length ? <p className="text-center text-[12.5px] text-muted py-12">{L("ไม่มีสินค้าตามตัวกรอง", "No products match", "无匹配商品")}</p> : null}
            </div>
            {stat.notIn ? (
              <label className={`mx-4 mb-3 mt-2 rounded-xl border p-3 flex items-start gap-3 text-[12px] ${includeNew ? "border-coral/50 bg-coral/[0.06]" : "border-line"} ${canCreate ? "cursor-pointer" : "opacity-60"}`}>
                <input type="checkbox" checked={includeNew} onChange={(e) => setIncludeNew(e.target.checked)} disabled={!canCreate} className="mt-0.5 accent-[rgb(var(--c-coral))]" />
                <PackagePlus size={18} className="text-[#4B3FB8] shrink-0" />
                <span><b>{L(`เพิ่ม ${formatInt(stat.notIn)} รายการที่ยังไม่มีในระบบขายเข้าไปด้วย`, `Also add the ${formatInt(stat.notIn)} items not in POS`, `同时加入 ${formatInt(stat.notIn)} 个未在 POS 的商品`)}</b>
                  <span className="block text-muted">{L("เพิ่มแบบ “ปิดขาย” ไว้ก่อน เพื่อให้ตั้งราคาได้ครบ · เปิดขายทีหลังเมื่อตรวจ SN/หมวด/ต้นทุนแล้ว · ทยอยเพิ่มอัตโนมัติ", "Added as “off sale” so they can be priced · enable after checks · added in batches", "以“暂不销售”加入 · 核对后上架 · 自动分批")}</span>
                  {!canCreate ? <span className="block text-warn">{L("ต้องมีสิทธิ์ตั้งราคาหลัก + เปิดโหมดแก้ไข", "Needs list-price permission + editing on", "需标价权限并开启编辑")}</span> : null}</span>
              </label>) : null}
          </div>
        </div>

        {/* วิธีตั้งราคา */}
        <div className="border-t border-line px-4 py-3 bg-surface">
          {err ? <p className="mb-2 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[12px] text-danger flex items-center gap-1.5"><AlertTriangle size={13} />{err}</p> : null}
          {progress ? <div className="mb-3"><div className="h-2 rounded-full bg-line overflow-hidden"><div className="h-full bg-gradient-to-r from-[#7C6CF5] to-[#9C90FC] transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
            <p className="text-[11.5px] text-muted mt-1 flex items-center gap-1.5"><Store size={12} />{L(`กำลังเพิ่มเข้าระบบขาย ${formatInt(progress.done)} / ${formatInt(progress.total)} — อย่าปิดหน้านี้`, `Adding to POS ${formatInt(progress.done)} / ${formatInt(progress.total)} — keep this page open`, `正在添加 ${formatInt(progress.done)} / ${formatInt(progress.total)}`)}</p></div> : null}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-muted inline-flex items-center gap-1.5 mr-1"><Boxes size={13} />{L(`ตั้งราคา ${formatInt(willSend)} รายการด้วย:`, `Price ${formatInt(willSend)} items with:`, `为 ${formatInt(willSend)} 项定价：`)}</span>
            {ACTIONS.map((a, i) => { const dis = busy || (a.k !== "import" && !willSend) || !!a.disabled; return (
              <button key={a.k} disabled={dis} onClick={() => onRun(a.k, chosen)} title={a.disabled ?? a.d}
                className={`h-9 pl-1.5 pr-3 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-2 transition disabled:opacity-40 ${i === 0 ? "bg-gradient-to-r from-[#7C6CF5] to-[#9C90FC] text-white shadow-sm hover:brightness-105" : "border border-line hover:border-coral/60 hover:bg-coral/[0.05]"}`}>
                <span className={`w-6 h-6 rounded-lg grid place-items-center ${i === 0 ? "bg-white/20" : `bg-gradient-to-br ${a.tone} text-white`}`}>{busy && a.k !== "import" ? <Loader2 size={13} className="animate-spin" /> : a.icon}</span>{a.t}
              </button>); })}
          </div>
        </div>
      </div>
    </div>
  );
}
