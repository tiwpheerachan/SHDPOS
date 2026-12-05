"use client";
// =====================================================================
// ตรวจและเปิดขายหลายรายการ — แผงด้านขวา (ลากขยายได้)
//   ทุกตัวต้องมี: ราคา > 0 · แบรนด์ · หมวดหมู่ · ยืนยันว่าติดตาม SN หรือไม่ (กฎเดียวกับเปิดขายทีละตัว · เซิร์ฟเวอร์ตรวจซ้ำ)
//   ระบบเติมค่าแนะนำให้ก่อน: หมวด (จากชื่อสินค้า) · SN (ตามหมวด) · ราคา (ราคาอ้างอิง → ราคาขายจริงเฉลี่ย 90 วัน) — แก้รายตัว/ทั้งหมดได้
//   ราคาที่ตั้งตรงนี้บันทึกเป็นชุดราคา (ย้อนกลับทั้งชุดได้ที่ ประวัติราคา)
// =====================================================================
import { useMemo, useState } from "react";
import { X, Loader2, CheckCircle2, AlertTriangle, ScanLine, Wand2, Store } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { useDrawerWidth } from "@/components/admin/drawer-resize";
import { SkuImage } from "@/components/sku-image";

export type ActivateRow = { pos_id: string; sku: string; name: string; image_url: string | null; brand_id: string | null; category_id: string | null; price: number; track_serial: boolean | null; is_active: boolean; ref_price: number | null; avg_price_90d: number | null; units_90d: number | null };
type Ref = { id: string; name: string };
type Edit = { price: string; category_id: string; brand_id: string; sn: boolean; on: boolean; sug: { cat: boolean; sn: boolean; price: "ref" | "avg" | null } };

// หมวดแนะนำจากชื่อสินค้า (ลำดับสำคัญ: บริการ → อะไหล่/วัสดุสิ้นเปลือง → สาย → การ์ด → ชาร์จ → เสียง → กล้อง → ทำความสะอาด → อุปกรณ์รถ)
const CAT_RULES: [RegExp, string][] = [
  [/ติดตั้ง|install|ค่าบริการ|service fee/i, "ค่าบริการติดตั้ง"],
  [/ไส้กรอง|filter|แปรง|brush|ผ้าถู|mop pad|pad\b|ถุงเก็บฝุ่น|dust bag|น้ำยา|solution|detergent|อะไหล่|spare|replacement|ล้อ|wheel|แบตเตอรี่สำรอง|battery pack|ฟิล์ม|film/i, "อะไหล่/น้ำยา"],
  [/สาย|cable|usb-c to|lightning/i, "สายชาร์จ"],
  [/micro ?sd|memory card|เมมโมรี่|การ์ดหน่วยความจำ|\bsd card/i, "เมมโมรี่การ์ด"],
  [/power ?bank|พาวเวอร์แบงค์|แบตสำรอง|charger|ชาร์จ|adapter|อะแดปเตอร์/i, "พาวเวอร์แบงค์/ชาร์จ"],
  [/หูฟัง|earbud|earphone|headphone|buds|ลำโพง|speaker/i, "หูฟัง/ลำโพง"],
  [/กล้องติดรถ|dash ?cam|dashcam|กล้องหน้า|กล้องหลัง|rear cam/i, "กล้องติดรถยนต์"],
  [/ดูดฝุ่น|vacuum|หุ่นยนต์|robot|ถูพื้น|mop|wet ?dry|เครื่องล้าง|washer|เครื่องฟอก|purifier|ไดร์|dryer|hair/i, "เครื่องทำความสะอาด"],
  [/ปั๊มลม|air pump|inflator|รถยนต์|car\b|jump ?start|ที่วางมือถือ|holder|hud/i, "อุปกรณ์เสริมรถยนต์"],
];
// หมวดที่เป็นตัวเครื่อง (มีเลขเครื่อง) → แนะนำให้ติดตาม SN
const SN_CATS = ["กล้องติดรถยนต์", "เครื่องทำความสะอาด", "หูฟัง/ลำโพง", "พาวเวอร์แบงค์/ชาร์จ"];
const PAGE = 100;

export function BulkActivateDrawer({ rows, brands, categories, canPrice, onClose, onDone }: {
  rows: ActivateRow[]; brands: Ref[]; categories: Ref[]; canPrice: boolean; onClose: () => void; onDone: () => void;
}) {
  const { L } = useI18n();
  const dw = useDrawerWidth("bulk-activate", 1060, 640);
  const catByName = useMemo(() => new Map(categories.map((c) => [c.name, c.id])), [categories]);
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const suggestCat = (name: string) => { for (const [re, c] of CAT_RULES) if (re.test(name)) return catByName.get(c) ?? ""; return ""; };
  const [edits, setEdits] = useState<Record<string, Edit>>(() => {
    const o: Record<string, Edit> = {};
    for (const r of rows) {
      const sc = r.category_id ? "" : suggestCat(r.name), cat = r.category_id ?? sc;
      const snSug = r.track_serial == null;
      const sn = r.track_serial ?? SN_CATS.includes(catName.get(cat) ?? "");
      const ref = Number(r.ref_price) || 0, avg = Math.round(Number(r.avg_price_90d) || 0);
      const pSrc: "ref" | "avg" | null = r.price > 0 ? null : ref > 0 ? "ref" : avg > 0 ? "avg" : null;
      o[r.pos_id] = { price: r.price > 0 ? String(r.price) : pSrc === "ref" ? String(ref) : pSrc === "avg" ? String(avg) : "", category_id: cat, brand_id: r.brand_id ?? "", sn, on: true, sug: { cat: !!sc, sn: snSug, price: pSrc } };
    }
    return o;
  });
  const [show, setShow] = useState<"all" | "ready" | "missing">("all"), [page, setPage] = useState(0);
  const [reason, setReason] = useState(() => L("ตรวจและเปิดขายหลายรายการ", "Bulk review & enable", "批量审核上架"));
  const [activate, setActivate] = useState(true);
  const [busy, setBusy] = useState(false), [prog, setProg] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ ok: number; failed: { sku: string; error?: string }[]; prices: number } | null>(null), [err, setErr] = useState("");

  const missing = (r: ActivateRow, e: Edit) => {
    const m: string[] = [];
    if (!(Number(e.price) > 0)) m.push(L("ราคา", "price", "价格"));
    if (!e.brand_id) m.push(L("แบรนด์", "brand", "品牌"));
    if (!e.category_id) m.push(L("หมวด", "category", "类别"));
    void r; return m;
  };
  const list = useMemo(() => rows.filter((r) => { const e = edits[r.pos_id]; const ok = !missing(r, e).length; return show === "all" || (show === "ready" ? ok : !ok); }), [rows, edits, show]); // eslint-disable-line react-hooks/exhaustive-deps
  const picked = rows.filter((r) => edits[r.pos_id].on);
  const ready = picked.filter((r) => !missing(r, edits[r.pos_id]).length);
  const counts = { all: rows.length, ready: rows.filter((r) => !missing(r, edits[r.pos_id]).length).length };
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), pg = Math.min(page, pages - 1);
  const set = (id: string, p: Partial<Edit>) => setEdits((x) => ({ ...x, [id]: { ...x[id], ...p } }));
  const setAll = (fn: (r: ActivateRow, e: Edit) => Partial<Edit> | null) => setEdits((x) => { const o = { ...x }; for (const r of rows) { if (!o[r.pos_id].on) continue; const p = fn(r, o[r.pos_id]); if (p) o[r.pos_id] = { ...o[r.pos_id], ...p }; } return o; });

  const run = async () => {
    const todo = activate ? ready : picked;
    if (!todo.length) return;
    setBusy(true); setErr(""); setResult(null); setProg({ done: 0, total: todo.length });
    let ok = 0, prices = 0; const failed: { sku: string; error?: string }[] = [];
    try {
      for (let i = 0; i < todo.length; i += 200) {
        const chunk = todo.slice(i, i + 200);
        const items = chunk.map((r) => { const e = edits[r.pos_id], p = Number(e.price);
          return { product_id: r.pos_id, ...(canPrice && p > 0 && p !== r.price ? { price: Math.round(p * 100) / 100 } : {}), category_id: e.category_id || null, ...(e.brand_id ? { brand_id: e.brand_id } : {}), track_serial: e.sn }; });
        const res = await fetch("/api/admin/product-review/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim(), activate, items }) });
        const j = await res.json();
        if (!res.ok) throw Error(j.error || res.statusText);
        ok += j.ok; prices += j.prices_changed; failed.push(...j.failed);
        setProg({ done: Math.min(todo.length, i + chunk.length), total: todo.length });
      }
      setResult({ ok, failed, prices });
      onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); if (ok) { setResult({ ok, failed, prices }); onDone(); } }
    finally { setBusy(false); }
  };

  const sel = "h-7 rounded-md border border-line bg-surface text-[11.5px] px-1 outline-none focus:border-brand/50";
  const chip = (v: typeof show, label: string, n: number) => <button onClick={() => { setShow(v); setPage(0); }} className={`h-7 px-2.5 rounded-lg text-[11.5px] ${show === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{label} <span className="tnum">{formatInt(n)}</span></button>;
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="relative h-full bg-bg shadow-2xl flex flex-col" style={dw.style}>
        {dw.handle}
        <div className="px-5 py-3.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-3">
          <Store size={18} />
          <div className="min-w-0 mr-auto"><p className="text-[15px] font-semibold">{L(`ตรวจและเปิดขาย · ${formatInt(rows.length)} รายการ`, `Review & enable · ${formatInt(rows.length)} items`, `审核上架 · ${formatInt(rows.length)} 项`)}</p>
            <p className="text-[11.5px] text-white/75">{L("ต้องมีราคา แบรนด์ หมวดหมู่ และยืนยันการติดตาม SN — ระบบเติมค่าแนะนำให้แล้ว (ไอคอน ✦) ตรวจแล้วแก้ได้", "Needs price, brand, category and SN policy — suggestions prefilled (✦), review and edit", "需要价格、品牌、类别与 SN 策略 — 已预填建议 (✦)")}</p></div>
          {dw.maxButton}
          <button onClick={onClose} disabled={busy} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15"><X size={17} /></button>
        </div>

        <div className="px-5 py-3 border-b border-line bg-surface space-y-2.5">
          <div data-guide="prod-activate-setall" className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="text-muted inline-flex items-center gap-1"><Wand2 size={13} />{L("ตั้งให้ทุกแถวที่ติ๊ก:", "Apply to ticked rows:", "应用于勾选行：")}</span>
            <select defaultValue="" onChange={(e) => { const v = e.target.value; if (v) setAll(() => ({ category_id: v })); e.target.value = ""; }} className={sel}>
              <option value="">{L("หมวดหมู่…", "Category…", "类别…")}</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select defaultValue="" onChange={(e) => { const v = e.target.value; if (v) setAll((r, x) => ({ sn: v === "yes" ? true : v === "no" ? false : SN_CATS.includes(catName.get(x.category_id) ?? "") })); e.target.value = ""; }} className={sel}>
              <option value="">{L("ติดตาม SN…", "Serial tracking…", "SN 跟踪…")}</option>
              <option value="auto">{L("ตามหมวด (แนะนำ)", "By category (suggested)", "按类别")}</option>
              <option value="yes">{L("ติดตาม SN ทุกตัว", "Track SN for all", "全部跟踪")}</option>
              <option value="no">{L("ไม่ติดตาม SN ทุกตัว", "No SN for all", "全部不跟踪")}</option>
            </select>
            <select defaultValue="" onChange={(e) => { const v = e.target.value; if (v) setAll(() => ({ brand_id: v })); e.target.value = ""; }} className={sel}>
              <option value="">{L("แบรนด์…", "Brand…", "品牌…")}</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            {canPrice ? <select defaultValue="" onChange={(e) => { const v = e.target.value; e.target.value = "";
              if (v === "ref") setAll((r) => (Number(r.ref_price) > 0 ? { price: String(r.ref_price), sug: { ...edits[r.pos_id].sug, price: "ref" } } : null));
              if (v === "avg") setAll((r) => (Number(r.avg_price_90d) > 0 ? { price: String(Math.round(Number(r.avg_price_90d))), sug: { ...edits[r.pos_id].sug, price: "avg" } } : null)); }} className={sel}>
              <option value="">{L("ราคา…", "Price…", "价格…")}</option>
              <option value="ref">{L("ใช้ราคาอ้างอิง", "Use reference price", "用参考价")}</option>
              <option value="avg">{L("ใช้ราคาขายจริงเฉลี่ย 90 วัน", "Use 90-day avg sold price", "用90天实售均价")}</option>
            </select> : <span className="text-[11px] text-warn">{L("ไม่มีสิทธิ์ตั้งราคา — เปิดได้เฉพาะตัวที่มีราคาแล้ว", "No pricing permission — only priced items can be enabled", "无定价权限")}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div data-guide="prod-activate-filter" className="inline-flex rounded-lg border border-line bg-surface2/70 p-0.5">{chip("all", L("ทั้งหมด", "All", "全部"), counts.all)}{chip("ready", L("พร้อมเปิด", "Ready", "就绪"), counts.ready)}{chip("missing", L("ยังขาดข้อมูล", "Missing info", "缺信息"), counts.all - counts.ready)}</div>
            <label className="text-[11.5px] text-muted inline-flex items-center gap-1 ml-1"><input type="checkbox" className="accent-[#132436]" checked={picked.length === rows.length} onChange={(e) => setEdits((x) => { const o = { ...x }; for (const r of rows) o[r.pos_id] = { ...o[r.pos_id], on: e.target.checked }; return o; })} />{L(`ติ๊กทั้งหมด (${formatInt(picked.length)} ติ๊กอยู่)`, `Tick all (${formatInt(picked.length)} ticked)`, `全选 (${formatInt(picked.length)})`)}</label>
          </div>
        </div>

        <div data-guide="prod-activate-table" className="flex-1 overflow-auto">
          <table className="w-full text-[12px] border-separate border-spacing-0">
            <thead className="sticky top-0 z-10"><tr className="text-left text-[11px]">
              <th className="bg-brand text-white px-2 py-2 w-8" />
              <th className="bg-brand text-white px-2 py-2">{L("สินค้า", "Product", "商品")}</th>
              <th className="bg-brand text-white px-2 py-2 w-[130px]">{L("แบรนด์", "Brand", "品牌")}</th>
              <th className="bg-[#B9D7F0] text-ink px-2 py-2 w-[170px]">{L("หมวดหมู่", "Category", "类别")}</th>
              <th className="bg-[#B9D7F0] text-ink px-2 py-2 w-[110px]">{L("ติดตาม SN", "Track SN", "SN")}</th>
              <th className="bg-sky-300 text-ink px-2 py-2 w-[150px] text-right">{L("ราคาขาย (รวม VAT)", "Price (incl. VAT)", "售价")}</th>
              <th className="bg-mint text-[#1F5E46] px-2 py-2 w-[120px]">{L("สถานะ", "Status", "状态")}</th>
            </tr></thead>
            <tbody>{list.slice(pg * PAGE, (pg + 1) * PAGE).map((r) => { const e = edits[r.pos_id], m = missing(r, e); return (
              <tr key={r.pos_id} className={e.on ? "" : "opacity-45"}>
                <td className="border-b border-line/60 px-2"><input type="checkbox" className="accent-[#132436]" checked={e.on} onChange={(ev) => set(r.pos_id, { on: ev.target.checked })} /></td>
                <td className="border-b border-line/60 px-2 py-1.5"><div className="flex items-center gap-2 min-w-0"><span className="h-[30px] w-[30px] shrink-0 rounded-md overflow-hidden bg-surface2"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={13} /></span>
                  <div className="min-w-0"><p className="truncate font-medium" title={r.name} translate="no">{r.name}</p><p className="text-[10.5px] text-muted font-mono truncate">{r.sku}{Number(r.units_90d) > 0 ? ` · ${L(`ขาย ${formatInt(Number(r.units_90d))} ชิ้น/90 วัน`, `${formatInt(Number(r.units_90d))} sold/90d`, `90天 ${formatInt(Number(r.units_90d))}`)}` : ""}</p></div></div></td>
                <td className="border-b border-line/60 px-2"><select value={e.brand_id} onChange={(ev) => set(r.pos_id, { brand_id: ev.target.value })} className={`${sel} w-full ${e.brand_id ? "" : "border-danger/60"}`}><option value="">—</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></td>
                <td className="border-b border-line/60 px-2"><div className="flex items-center gap-1"><select value={e.category_id} onChange={(ev) => set(r.pos_id, { category_id: ev.target.value, sug: { ...e.sug, cat: false } })} className={`${sel} w-full ${e.category_id ? "" : "border-danger/60"}`}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>{e.sug.cat ? <span title={L("แนะนำจากชื่อสินค้า", "Suggested from the name", "根据名称建议")} className="text-coral text-[12px]">✦</span> : null}</div></td>
                <td className="border-b border-line/60 px-2"><button onClick={() => set(r.pos_id, { sn: !e.sn, sug: { ...e.sug, sn: false } })} className={`h-7 px-2 rounded-md text-[11px] inline-flex items-center gap-1 ${e.sn ? "bg-brand text-white" : "bg-surface2 text-muted"}`}><ScanLine size={12} />{e.sn ? L("ติดตาม", "Track", "跟踪") : L("ไม่ติดตาม", "No", "不跟踪")}</button>{e.sug.sn ? <span title={L("แนะนำตามหมวด", "Suggested by category", "按类别建议")} className="text-coral text-[12px] ml-1">✦</span> : null}</td>
                <td className="border-b border-line/60 px-2 bg-sky-200/40"><div className="flex items-center justify-end gap-1">
                  {e.sug.price ? <span title={e.sug.price === "ref" ? L("ราคาอ้างอิง", "Reference price", "参考价") : L("ราคาขายจริงเฉลี่ย 90 วัน", "90-day avg sold price", "90天实售均价")} className="text-coral text-[10px]">✦{e.sug.price === "ref" ? L("อ้างอิง", "ref", "参考") : L("เฉลี่ย", "avg", "均价")}</span> : null}
                  <input value={e.price} disabled={!canPrice} inputMode="decimal" onChange={(ev) => set(r.pos_id, { price: ev.target.value.replace(/[^\d.]/g, ""), sug: { ...e.sug, price: null } })} className={`h-7 w-[86px] rounded-md border bg-surface text-right tnum font-semibold px-1.5 text-[12px] outline-none ${Number(e.price) > 0 ? "border-line" : "border-danger/60"}`} placeholder="0" /></div></td>
                <td className="border-b border-line/60 px-2">{r.is_active ? <span className="text-[11px] text-ok">{L("เปิดขายอยู่แล้ว", "Already on sale", "已在售")}</span> : m.length ? <span className="text-[11px] text-danger inline-flex items-center gap-1"><AlertTriangle size={11} />{L("ขาด", "missing", "缺")} {m.join(" · ")}</span> : <span className="text-[11px] text-ok inline-flex items-center gap-1"><CheckCircle2 size={12} />{L("พร้อมเปิดขาย", "Ready", "就绪")}</span>}</td>
              </tr>); })}</tbody>
          </table>
          {!list.length ? <p className="text-center text-sm text-muted py-10">{L("ไม่มีรายการ", "Nothing here", "无")}</p> : null}
          {pages > 1 ? <div className="flex items-center justify-end gap-1 px-4 py-2 text-[11.5px] text-muted"><button disabled={!pg} onClick={() => setPage(pg - 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">‹</button><span className="tnum">{pg + 1} / {pages}</span><button disabled={pg + 1 >= pages} onClick={() => setPage(pg + 1)} className="h-7 px-2 rounded-md border border-line disabled:opacity-40">›</button></div> : null}
        </div>

        <div data-guide="prod-activate-submit" className="border-t border-line bg-surface px-5 py-3 space-y-2">
          {result ? <div className={`rounded-xl px-3 py-2 text-[12.5px] ${result.failed.length ? "bg-warn/10" : "bg-ok/10"}`}>
            <p className="font-semibold">{L(`สำเร็จ ${formatInt(result.ok)} รายการ${result.prices ? ` · ตั้งราคา ${formatInt(result.prices)} รายการ (ย้อนกลับได้ที่ ประวัติราคา)` : ""}${result.failed.length ? ` · ไม่สำเร็จ ${formatInt(result.failed.length)}` : ""}`, `${formatInt(result.ok)} done${result.prices ? ` · ${formatInt(result.prices)} prices set` : ""}${result.failed.length ? ` · ${formatInt(result.failed.length)} failed` : ""}`, `成功 ${formatInt(result.ok)} 项${result.prices ? ` · 已设价 ${formatInt(result.prices)} 项` : ""}${result.failed.length ? ` · 失败 ${formatInt(result.failed.length)}` : ""}`)}</p>
            {result.failed.length ? <ul className="mt-1 max-h-28 overflow-auto text-[11.5px] text-muted">{result.failed.slice(0, 50).map((f, i) => <li key={i}><span className="font-mono">{f.sku}</span> — {f.error}</li>)}</ul> : null}
          </div> : null}
          {err ? <p className="text-[12px] text-danger">{err}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("เหตุผล (บันทึกในประวัติ)", "Reason (logged)", "原因")} className="h-9 flex-1 min-w-[200px] rounded-xl border border-line bg-surface px-3 text-[12.5px]" />
            <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 text-[12px]">
              <button onClick={() => setActivate(true)} className={`h-8 px-3 rounded-[10px] ${activate ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L("เปิดขายทันที", "Enable now", "立即上架")}</button>
              <button onClick={() => setActivate(false)} className={`h-8 px-3 rounded-[10px] ${!activate ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L("บันทึกการตรวจ (ยังไม่เปิด)", "Save review only", "仅保存")}</button>
            </div>
            <button data-guide="prod-activate-go" onClick={() => void run()} disabled={busy || reason.trim().length < 3 || !(activate ? ready.length : picked.length)} className="h-9 px-4 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {busy && prog ? `${formatInt(prog.done)}/${formatInt(prog.total)}` : activate ? L(`เปิดขาย ${formatInt(ready.length)} รายการที่พร้อม`, `Enable ${formatInt(ready.length)} ready`, `上架 ${formatInt(ready.length)} 项`) : L(`บันทึก ${formatInt(picked.length)} รายการ`, `Save ${formatInt(picked.length)}`, `保存 ${formatInt(picked.length)}`)}
            </button>
          </div>
          {activate && picked.length > ready.length ? <p className="text-[11px] text-muted">{L(`ข้าม ${formatInt(picked.length - ready.length)} รายการที่ยังขาดข้อมูล — กรอกให้ครบแล้วกดอีกครั้ง`, `${formatInt(picked.length - ready.length)} incomplete items will be skipped`, `将跳过 ${formatInt(picked.length - ready.length)} 项`)} · {L("ราคาเป็นราคารวม VAT 7%", "Prices include 7% VAT", "价格含 7% 增值税")}</p> : null}
        </div>
      </div>
    </div>
  );
}
