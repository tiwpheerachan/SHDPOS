"use client";
// =====================================================================
// สต๊อก › ทะเบียน SN — ตาราง 2 ชั้น เชื่อมกัน
//   ชั้น 1 รายสินค้า: SN ทั้งหมด · ในคลัง · จอง · ชำรุด · ขายแล้ว · โอนออก · รับคืน · อยู่ที่สาขา · ยอดในระบบ · ต่าง (SN ≠ ยอด)
//   ชั้น 2 รายการ SN ของสินค้านั้น: SN · สถานะ · อยู่/ขายจากสาขา · รับเข้า · อายุ · ขายเมื่อ · เลขบิล · เคลื่อนไหวล่าสุด · หมายเหตุ
//   ทั้งสองชั้น: ค้นหา · กรองสถานะ/สาขา · เรียงตามหัวคอลัมน์ · Excel · ชั้น 2 พิมพ์ใบนับ/สร้างใบนับ · กด SN = เส้นทางรายชิ้น
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Download, Printer, ClipboardList, ArrowLeft, AlertTriangle, ArrowUpDown } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { DocLink } from "@/components/admin/doc-link";
import { BillDrawer } from "@/components/admin/bill-drawer";
import type { ProductRef } from "@/components/admin/stock-ui";
import type { TraceTarget } from "@/components/admin/stock-trace-drawer";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type PRow = { product_id: string; sku: string; name: string; image_url: string | null; brand: string; track_serial: boolean; on_hand: number; available: number; quarantine: number; stock_branches: { id: string; code: string; qty: number }[]; total: number; in_stock: number; reserved: number; defective: number; sold: number; transferred: number; returned: number; here: number; diff: number; branches: string[]; last_move: string | null };
type Sn = { serial_no: string; status: string; received_at: string | null; age_days: number | null; sold_at: string | null; order_no: string | null; updated_at: string; note: string | null };
type SRow = Sn & { branch_id: string | null; branch_code: string };

function useSort<T>(rows: T[], init: keyof T, dir: 1 | -1 = 1) {
  const [s, setS] = useState<{ k: keyof T; d: 1 | -1 }>({ k: init, d: dir });
  const sorted = useMemo(() => [...rows].sort((a, b) => { const x = a[s.k] as unknown, y = b[s.k] as unknown; const r = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? "")); return r * s.d; }), [rows, s]);
  const th = (k: keyof T, label: string, right = false) => (
    <th onClick={() => setS((p) => ({ k, d: p.k === k ? (p.d === 1 ? -1 : 1) : 1 }))} className={`px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap cursor-pointer select-none ${right ? "text-right" : "text-left"}`}>
      <span className="inline-flex items-center gap-1">{label}{s.k === k ? (s.d === 1 ? " ↑" : " ↓") : <ArrowUpDown size={10} className="opacity-40" />}</span></th>);
  return { sorted, th };
}

export function StockSerials({ branch, tick, onTrace, product, setProduct }: { branch: string; tick: number; onTrace: (t: TraceTarget) => void; product: ProductRef | null; setProduct: (p: ProductRef | null) => void }) {
  const [prod, setProd] = useState<PRow | null>(null);
  const cur = prod && product?.id === prod.product_id ? prod : null; // สินค้าที่เลือกใช้ร่วมกับแท็บอื่น
  return cur ? <SnTable key={cur.product_id} p={cur} branch={branch} tick={tick} onTrace={onTrace} onBack={() => setProduct(null)} />
    : <ProductTable branch={branch} tick={tick} auto={product?.id} onOpen={(r) => { setProd(r); setProduct({ id: r.product_id, label: `${r.sku} · ${r.name}` }); }} />;
}

function ProductTable({ branch, tick, auto, onOpen }: { branch: string; tick: number; auto?: string; onOpen: (p: PRow) => void }) {
  const { L, locale } = useI18n();
  const [d, setD] = useState<PRow[] | null>(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [f, setF] = useState<"has" | "all" | "sn" | "gap" | "sold" | "out" | "q">("has");
  useEffect(() => {
    let alive = true; setD(null); setErr("");
    void fetch(`/api/admin/stock-report?kind=sn_products${branch ? `&branch=${branch}` : ""}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setD(j.rows); }).catch((e) => alive && setErr(String(e instanceof Error ? e.message : e)));
    return () => { alive = false; };
  }, [branch, tick]);
  useEffect(() => { const r = auto ? d?.find((x) => x.product_id === auto) : undefined; if (r) onOpen(r); }, [d, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = d ?? [];
  const rows = useMemo(() => all.filter((r) => {
    const t = q.trim().toLowerCase(); if (t && !`${r.sku} ${r.name} ${r.brand}`.toLowerCase().includes(t)) return false;
    return f === "all" ? true : f === "has" ? r.on_hand > 0 : f === "sn" ? r.track_serial : f === "gap" ? r.diff !== 0 : f === "sold" ? r.sold > 0 : f === "q" ? r.quarantine > 0 : r.on_hand <= 0;
  }), [all, q, f]); // eslint-disable-line react-hooks/exhaustive-deps
  const { sorted, th } = useSort<PRow>(rows, "on_hand", -1);
  const chip = (v: typeof f, t: string, n: number) => <button onClick={() => setF(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${f === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t} <span className="tnum">{n}</span></button>;
  const xls = () => downloadExcel(stampFilename("stock-products-serials"), [{ key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "brand", label: L("แบรนด์", "Brand", "品牌") },
    { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "available", label: L("พร้อมขาย", "Available", "可售") }, { key: "quarantine", label: L("พักตรวจ", "Quarantine", "暂扣") }, { key: "sb", label: L("คงเหลือรายสาขา", "On hand by branch", "各店库存"), map: (r: PRow) => r.stock_branches.map((x) => `${x.code}: ${x.qty}`).join(", ") },
    { key: "track_serial", label: L("ติดตาม SN", "Serialized", "SN管理"), map: (r: PRow) => (r.track_serial ? "✓" : "") }, { key: "here", label: L("SN ในสาขา", "Serials at branch", "在店SN") }, { key: "in_stock", label: L("SN พร้อมขาย", "Sellable serials", "可售SN") }, { key: "defective", label: L("SN ชำรุด", "Defective serials", "损坏SN") },
    { key: "sold", label: L("SN ขายแล้ว", "Sold serials", "已售SN") }, { key: "transferred", label: L("SN โอนออก", "Transferred serials", "调出SN") }, { key: "diff", label: L("ต่าง (ยอด − SN)", "Diff", "差异") }], sorted);
  const n = (v: number, tone = "") => <span className={`tnum ${v ? tone : "text-muted/50"}`}>{formatInt(v)}</span>;
  const td = "px-3 py-2 border-b border-line/60";
  if (err) return <p className="text-sm text-danger">{err}</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div data-guide="stock-sn-search" className="relative w-72"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสินค้า / SKU / แบรนด์", "Search product / SKU / brand", "搜索")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div data-guide="stock-sn-chips" className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">{chip("has", L("มีของ", "In stock", "有货"), all.filter((r) => r.on_hand > 0).length)}{chip("sn", L("มี SN", "Serialized", "有SN"), all.filter((r) => r.track_serial).length)}{chip("gap", L("SN ไม่เท่ายอด", "Serial mismatch", "SN不符"), all.filter((r) => r.diff !== 0).length)}{chip("sold", L("มี SN ขายแล้ว", "Has sold serials", "有售出"), all.filter((r) => r.sold > 0).length)}{chip("q", L("มีพักตรวจ", "Quarantined", "暂扣"), all.filter((r) => r.quarantine > 0).length)}{chip("out", L("ไม่มีของ", "No stock", "无货"), all.filter((r) => r.on_hand <= 0).length)}{chip("all", L("ทั้งหมด", "All", "全部"), all.length)}</div>
        {!d ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
        <button onClick={xls} disabled={!sorted.length} className="ml-auto h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
        <OpenInSheetButton size="sm" from={xls} disabled={!sorted.length} title={L("สินค้าและ SN", "Products & serials", "商品与SN")} />
      </div>
      <p className="text-[12px] text-muted">{L("กดที่สินค้าเพื่อดูแยกรายสาขา และ SN ทุกตัว (อยู่ไหน · สถานะ · ขายเมื่อ · บิล)", "Click a product for its branch breakdown and every serial", "点击商品查看各店与全部SN")}</p>
      <div data-guide="stock-sn-products" className="rounded-2xl border border-line bg-surface overflow-auto max-h-[68vh]">
        <table className="w-full min-w-[1200px] text-[12.5px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-brand text-white"><tr>
            {th("sku", L("สินค้า", "Product", "商品"))}{th("brand", L("แบรนด์", "Brand", "品牌"))}{th("on_hand", L("คงเหลือ", "On hand", "在库"), true)}{th("available", L("พร้อมขาย", "Available", "可售"), true)}{th("quarantine", L("พักตรวจ", "Quarantine", "暂扣"), true)}
            <th className="px-3 py-2 text-[11.5px] font-semibold text-left">{L("อยู่ที่สาขา (ชิ้น)", "By branch (qty)", "各店（件）")}</th>
            <th className="px-3 py-2 text-[11.5px] font-semibold text-right bg-[#2FA27B]">{L("SN ในสาขา", "Serials here", "在店SN")}</th>{th("defective", L("SN ชำรุด", "Defective", "损坏"), true)}
            <th className="px-3 py-2 text-[11.5px] font-semibold text-right bg-[#E26D5A]">{L("SN ขายแล้ว", "Sold", "已售")}</th>{th("transferred", L("SN โอนออก", "Transferred", "调出"), true)}{th("diff", L("ต่าง", "Diff", "差异"), true)}{th("last_move", L("เคลื่อนไหวล่าสุด", "Last change", "最近变动"))}
          </tr></thead>
          <tbody>{sorted.map((r) => (
            <tr key={r.product_id} onClick={() => onOpen(r)} className={`cursor-pointer hover:bg-surface2/60 ${r.on_hand <= 0 ? "opacity-70" : ""}`}>
              <td className={td}><span className="flex items-center gap-2 min-w-0"><span className="h-9 w-9 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={r.sku} src={r.image_url} className="h-full w-full" iconSize={13} /></span>
                <span className="min-w-0"><span className="block truncate max-w-[260px] font-medium" translate="no">{r.name}</span><span className="block text-[10.5px] font-mono text-muted">{r.sku}{r.track_serial ? <span className="ml-1.5 font-sans px-1 rounded bg-brand/10 text-brand">SN</span> : null}</span></span></span></td>
              <td className={`${td} text-brand font-semibold`}>{r.brand || "—"}</td>
              <td className={`${td} text-right font-semibold`}>{n(r.on_hand)}</td><td className={`${td} text-right`}>{n(r.available, "text-ok")}</td><td className={`${td} text-right`}>{n(r.quarantine, "text-warn")}</td>
              <td className={td}><span className="flex flex-wrap gap-1">{r.stock_branches.length ? r.stock_branches.slice(0, 4).map((b) => <span key={b.code} className="px-1.5 rounded-full border border-line text-[11px] whitespace-nowrap">{b.code} <b className="tnum">{formatInt(b.qty)}</b></span>) : <span className="text-muted">—</span>}{r.stock_branches.length > 4 ? <span className="text-[11px] text-muted">+{r.stock_branches.length - 4}</span> : null}</span></td>
              {r.track_serial ? <>
                <td className={`${td} text-right bg-ok/5 font-semibold`}>{n(r.here, "text-ok")}</td><td className={`${td} text-right`}>{n(r.defective, "text-danger")}</td>
                <td className={`${td} text-right bg-danger/5 font-semibold`}>{n(r.sold, "text-[#C2410C]")}</td><td className={`${td} text-right`}>{n(r.transferred)}</td>
                <td className={`${td} text-right`}>{r.diff ? <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-warn/15 text-warn tnum inline-flex items-center gap-1"><AlertTriangle size={10} />{r.diff > 0 ? "+" : ""}{formatInt(r.diff)}</span> : <span className="text-ok text-[11px]">✓</span>}</td>
              </> : <td colSpan={5} className={`${td} text-center text-[11px] text-muted`}>{L("ไม่ติดตาม SN — นับเป็นจำนวน", "Not serialized — counted by quantity", "非SN管理")}</td>}
              <td className={`${td} text-muted whitespace-nowrap`}>{r.last_move ? new Date(r.last_move).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</td>
            </tr>))}</tbody>
        </table>
        {d && !sorted.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มีสินค้าตามเงื่อนไข", "No products match", "无匹配")}</p> : null}
      </div>
      <p className="text-[11.5px] text-muted">{L("ต่าง = ยอดในระบบ − SN ที่อยู่ในสาขา (พร้อมขาย+จอง+ชำรุด) · ไม่ใช่ 0 = ควรนับ/สแกน SN ให้ครบ", "Diff = on hand − serials at branch · non-zero means a count is needed", "差异≠0需盘点")}</p>
    </div>
  );
}

function SnTable({ p, branch, tick, onTrace, onBack }: { p: PRow; branch: string; tick: number; onTrace: (t: TraceTarget) => void; onBack: () => void }) {
  const { L, locale } = useI18n();
  const [rows, setRows] = useState<SRow[] | null>(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [st, setSt] = useState("all"), [br, setBr] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [working, setWorking] = useState(false);
  useEffect(() => {
    let alive = true; setRows(null); setErr("");
    void fetch(`/api/admin/stock-report?kind=serials&status=all&product=${p.product_id}${branch ? `&branch=${branch}` : ""}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setRows((j.groups as { branch_id: string | null; branch_code: string; serials: Sn[] }[]).flatMap((g) => g.serials.map((s) => ({ ...s, branch_id: g.branch_id, branch_code: g.branch_code })))); })
      .catch((e) => alive && setErr(String(e instanceof Error ? e.message : e)));
    return () => { alive = false; };
  }, [p.product_id, branch, tick]);
  const stLabel = (s: string) => ({ in_stock: L("ในคลัง (พร้อมขาย)", "In stock", "在库"), reserved: L("จองแล้ว", "Reserved", "预留"), defective: L("ชำรุด / พักตรวจ", "Defective", "损坏"), sold: L("ขายแล้ว", "Sold", "已售"), transferred: L("โอนออก / ระหว่างทาง", "Transferred", "调出"), returned: L("รับคืน", "Returned", "退回") }[s] ?? s);
  const stTone = (s: string) => ({ in_stock: "bg-ok/[0.12] text-ok", reserved: "bg-lavender text-[#4B3A8C]", defective: "bg-danger/[0.12] text-danger", sold: "bg-[#FDE8E3] text-[#C2410C]", transferred: "bg-sky-100 text-sky-800", returned: "bg-warn/15 text-warn" }[s] ?? "bg-surface2");
  const where = (r: SRow) => r.status === "sold" ? L(`ขายจากสาขา ${r.branch_code}`, `Sold at ${r.branch_code}`, `售自 ${r.branch_code}`) : r.status === "transferred" ? L(`โอนออกจาก ${r.branch_code}`, `Sent from ${r.branch_code}`, `调出自 ${r.branch_code}`) : r.branch_code ? L(`อยู่ที่ ${r.branch_code}`, `At ${r.branch_code}`, `在 ${r.branch_code}`) : L("ไม่ผูกสาขา", "No branch", "无门店");
  const fmt = (iso: string | null, time = false) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "—");
  const list = useMemo(() => (rows ?? []).filter((r) => (st === "all" || (st === "here" ? ["in_stock", "reserved", "defective"].includes(r.status) : r.status === st)) && (!br || r.branch_code === br) && (!q.trim() || r.serial_no.toLowerCase().includes(q.trim().toLowerCase()) || (r.order_no ?? "").toLowerCase().includes(q.trim().toLowerCase()))), [rows, st, br, q]);
  const { sorted, th } = useSort<SRow>(list, "serial_no");
  const count = (s: string) => (rows ?? []).filter((r) => (s === "here" ? ["in_stock", "reserved", "defective"].includes(r.status) : r.status === s)).length;
  const codes = [...new Set((rows ?? []).map((r) => r.branch_code).filter(Boolean))].sort();
  const chip = (v: string, t: string, nn: number) => <button onClick={() => setSt(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${st === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t} <span className="tnum">{nn}</span></button>;
  const xls = () => downloadExcel(stampFilename(`serials-${p.sku}`), [{ key: "serial_no", label: "SN" }, { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: SRow) => stLabel(r.status) }, { key: "where", label: L("อยู่ที่ / ขายจาก", "Location", "位置"), map: (r: SRow) => where(r) }, { key: "branch_code", label: L("สาขา", "Branch", "门店") },
    { key: "received_at", label: L("รับเข้า", "Received", "入库"), map: (r: SRow) => fmt(r.received_at, true) }, { key: "age_days", label: L("อายุในคลัง (วัน)", "Age (days)", "库龄") }, { key: "sold_at", label: L("ขายเมื่อ", "Sold at", "售出"), map: (r: SRow) => fmt(r.sold_at, true) }, { key: "order_no", label: L("เลขบิล", "Bill", "单号") },
    { key: "updated_at", label: L("เคลื่อนไหวล่าสุด", "Last change", "最近变动"), map: (r: SRow) => fmt(r.updated_at, true) }, { key: "note", label: L("หมายเหตุ", "Note", "备注"), map: (r: SRow) => (/^reconcile/i.test(r.note ?? "") ? L("ปรับตาม JST", "Adjusted per JST", "按 JST 调整") : r.note ?? "") }], sorted);
  const printSheet = () => {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
    const here = sorted.filter((r) => ["in_stock", "reserved", "defective"].includes(r.status));
    const w = window.open("", "_blank"); if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.sku)}</title><style>body{font-family:system-ui,sans-serif;font-size:12px;margin:24px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#132436;color:#fff}.sn{font-family:monospace;font-size:12.5px}.c{text-align:center;font-size:15px}</style></head><body>
      <h2>${L("ใบนับสต๊อกราย SN", "Serial count sheet", "SN盘点单")} · ${esc(p.sku)} — ${esc(p.name)}</h2><p>${L("พิมพ์เมื่อ", "Printed", "打印")} ${new Date().toLocaleString("th-TH")} · ${L(`SN ที่ควรอยู่ในสาขา ${here.length} ตัว`, `${here.length} serials expected`, `${here.length} 个`)} · ${L("ผู้นับ", "Counted by", "盘点人")} __________ ${L("ผู้ตรวจ", "Checked by", "复核")} __________</p>
      <table><tr><th>#</th><th>SN</th><th>${L("สาขา", "Branch", "门店")}</th><th>${L("สถานะในระบบ", "System status", "状态")}</th><th>${L("พบ", "Found", "有")}</th><th>${L("ไม่พบ", "Missing", "无")}</th><th>${L("หมายเหตุ", "Note", "备注")}</th></tr>
      ${here.map((r, i) => `<tr><td>${i + 1}</td><td class="sn">${esc(r.serial_no)}</td><td>${esc(r.branch_code)}</td><td>${esc(stLabel(r.status))}</td><td class="c">☐</td><td class="c">☐</td><td></td></tr>`).join("")}
      ${Array.from({ length: 5 }, () => `<tr><td></td><td class="sn">${L("SN ที่เจอเพิ่ม", "Extra SN", "额外SN")}: ____________</td><td></td><td></td><td></td><td></td><td></td></tr>`).join("")}</table><script>window.print()</script></body></html>`);
    w.document.close();
  };
  const openCount = async () => {
    const b = branch || (rows ?? []).find((r) => r.branch_code === br)?.branch_id; if (!b) return;
    setWorking(true); setMsg(null);
    try { const r = await fetch("/api/pos/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", branch_id: b, scope_type: "products", scope: { product_ids: [p.product_id] }, mode: "cutoff", blind: true, note: L(`นับราย SN: ${p.sku}`, `Serial count: ${p.sku}`, `SN盘点: ${p.sku}`) }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error); setMsg({ ok: true, t: L(`สร้างใบนับ ${j.count_no ?? ""} แล้ว — สแกน SN ทีละกล่องที่หน้าร้าน › นับสต๊อก`, `Count ${j.count_no ?? ""} created`, `已创建`) });
    } catch (e) { setMsg({ ok: false, t: e instanceof Error ? e.message : String(e) }); } finally { setWorking(false); }
  };
  const canCount = !!branch || !!br;
  const [bill, setBill] = useState<string | null>(null);
  // แยกรายสาขา: ยอดในระบบ + SN ในสาขา/ขายจากสาขา
  const branchRows = (() => {
    const m = new Map<string, { id: string | null; code: string; qty: number; here: number; sold: number }>();
    for (const b of p.stock_branches) m.set(b.code, { id: b.id, code: b.code, qty: b.qty, here: 0, sold: 0 });
    for (const r of rows ?? []) { if (!r.branch_code) continue; const x = m.get(r.branch_code) ?? { id: r.branch_id, code: r.branch_code, qty: 0, here: 0, sold: 0 }; if (["in_stock", "reserved", "defective"].includes(r.status)) x.here++; else if (r.status === "sold") x.sold++; m.set(r.branch_code, x); }
    return [...m.values()].sort((a, b) => b.qty - a.qty || a.code.localeCompare(b.code));
  })();
  // หมายเหตุจากระบบ → ภาษาคน
  const noteText = (n: string | null) => !n ? "" : /^reconcile/i.test(n) ? L("ยืนยัน/ปรับตามคลังกลาง (JST)", "Synced with JST", "与JST同步") : /^TF-/i.test(n) ? L(`โอนย้าย ${n.split(" ")[0]}`, `Transfer ${n.split(" ")[0]}`, `调拨 ${n.split(" ")[0]}`) : n;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5"><ArrowLeft size={14} />{L("กลับรายสินค้า", "Back to products", "返回")}</button>
        <span className="h-11 w-11 rounded-xl overflow-hidden bg-surface2"><SkuImage sku={p.sku} src={p.image_url} className="h-full w-full" iconSize={16} /></span>
        <div className="min-w-0"><p className="text-[15px] font-semibold truncate" translate="no">{p.name}</p><p className="text-[11.5px] font-mono text-muted">{p.sku} · <span className="font-sans text-brand font-semibold">{p.brand}</span></p></div>
        <div className="ml-auto flex flex-wrap gap-1.5 text-[12px]">
          <span className="px-2.5 py-1 rounded-lg bg-ok/10 text-ok">{L("อยู่ในสาขา", "At branch", "在店")} <b>{formatInt(count("here"))}</b></span>
          <span className="px-2.5 py-1 rounded-lg bg-[#FDE8E3] text-[#C2410C]">{L("ขายแล้ว", "Sold", "已售")} <b>{formatInt(count("sold"))}</b></span>
          <span className="px-2.5 py-1 rounded-lg bg-surface2">{L("ยอดในระบบ", "On hand", "系统库存")} <b>{formatInt(p.on_hand)}</b></span>
          {p.diff ? <span className="px-2.5 py-1 rounded-lg bg-warn/15 text-warn inline-flex items-center gap-1"><AlertTriangle size={12} />{L(`ต่าง ${p.diff}`, `diff ${p.diff}`, `差 ${p.diff}`)}</span> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div data-guide="stock-sn-list-search" className="relative w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SN / เลขบิล", "Search SN / bill", "搜索SN/单号")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div data-guide="stock-sn-status-chips" className="inline-flex flex-wrap rounded-xl border border-line bg-surface2/70 p-0.5">{chip("all", L("ทั้งหมด", "All", "全部"), (rows ?? []).length)}{chip("here", L("อยู่ในสาขา", "At branch", "在店"), count("here"))}{chip("in_stock", L("พร้อมขาย", "Sellable", "可售"), count("in_stock"))}{chip("defective", L("ชำรุด", "Defective", "损坏"), count("defective"))}{chip("sold", L("ขายแล้ว", "Sold", "已售"), count("sold"))}{chip("transferred", L("โอนออก", "Transferred", "调出"), count("transferred"))}</div>
        {!branch && codes.length > 1 ? <select value={br} onChange={(e) => setBr(e.target.value)} className="h-9 rounded-xl border border-line bg-surface px-2 text-[12.5px]"><option value="">{L("ทุกสาขา", "All branches", "全部门店")}</option>{codes.map((c) => <option key={c} value={c}>{c}</option>)}</select> : null}
        {!rows ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
        <span className="ml-auto flex flex-wrap gap-1.5">
          <button onClick={xls} disabled={!sorted.length} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
          <OpenInSheetButton size="sm" from={xls} disabled={!sorted.length} title={`SN ${p.sku}`} />
          <button data-guide="stock-sn-print" onClick={printSheet} disabled={!sorted.length} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Printer size={13} />{L("พิมพ์ใบนับ", "Print count sheet", "打印盘点单")}</button>
          <button data-guide="stock-sn-count" onClick={() => void openCount()} disabled={!canCount || working} title={canCount ? undefined : L("เลือกสาขาก่อน", "Pick a branch first", "先选门店")} className="h-9 px-3 rounded-xl bg-brand text-white text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40">{working ? <Loader2 size={13} className="animate-spin" /> : <ClipboardList size={13} />}{L("สร้างใบนับ SN", "Open serial count", "创建盘点")}</button>
        </span>
      </div>
      <div data-guide="stock-sn-branches" className="rounded-2xl border border-line bg-surface overflow-auto">
        <table className="w-full min-w-[640px] text-[12.5px] border-separate border-spacing-0">
          <thead className="bg-surface2/80"><tr>{[L("สาขา", "Branch", "门店"), L("คงเหลือในระบบ", "On hand", "系统库存"), ...(p.track_serial ? [L("SN ในสาขา", "Serials here", "在店SN"), L("SN ขายจากสาขานี้", "Serials sold here", "本店售出"), L("ต่าง", "Diff", "差异")] : []), ""].map((h, i) => <th key={i} className={`px-3 py-2 text-[11.5px] font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{branchRows.map((b) => (
            <tr key={b.code} className={br === b.code ? "bg-brand/5" : ""}>
              <td className="px-3 py-1.5 border-t border-line/60 font-semibold">{b.code}</td>
              <td className="px-3 py-1.5 border-t border-line/60 text-right tnum">{formatInt(b.qty)}</td>
              {p.track_serial ? <>
                <td className="px-3 py-1.5 border-t border-line/60 text-right tnum text-ok font-semibold">{formatInt(b.here)}</td>
                <td className="px-3 py-1.5 border-t border-line/60 text-right tnum">{formatInt(b.sold)}</td>
                <td className="px-3 py-1.5 border-t border-line/60 text-right">{b.qty - b.here ? <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-warn/15 text-warn tnum">{b.qty - b.here > 0 ? "+" : ""}{formatInt(b.qty - b.here)}</span> : <span className="text-ok text-[11px]">✓</span>}</td>
              </> : null}
              <td className="px-3 py-1.5 border-t border-line/60 text-right">{p.track_serial ? <button onClick={() => setBr(br === b.code ? "" : b.code)} className="text-[11.5px] text-brand hover:underline">{br === b.code ? L("ดูทุกสาขา", "All branches", "全部") : L("ดู SN สาขานี้", "Serials here", "看本店SN")}</button> : null}{b.id ? <>
                <button onClick={() => onTrace({ kind: "branch", id: b.id!, label: b.code })} className="ml-3 text-[11.5px] text-muted hover:text-brand hover:underline">{L("ตามรอยสาขา", "Trace branch", "追溯")}</button>
                {b.qty > 0 ? <a href={`/admin/transfers?request=1&from=${b.id}&product=${p.product_id}&qty=1`} className="ml-3 text-[11.5px] text-muted hover:text-brand hover:underline">{L("ขอโอนจากสาขานี้", "Request transfer", "申请调拨")}</a> : null}
              </> : null}</td>
            </tr>))}</tbody>
        </table>
      </div>
      {!p.track_serial ? <p className="rounded-xl bg-surface2/70 px-3 py-2 text-[12.5px] text-muted">{L("สินค้านี้ไม่ติดตาม SN — นับเป็นจำนวน · ดูล็อตรับเข้า/อายุของได้ที่ปุ่ม \"ตามรอยสินค้า\"", "Not serialized — counted by quantity. Use \"Trace product\" for lots/age.", "非SN管理，可用追溯查看批次")} <button onClick={() => onTrace({ kind: "product", id: p.product_id, label: p.sku })} className="ml-1 text-brand hover:underline">{L("ตามรอยสินค้า", "Trace product", "追溯商品")}</button></p> : null}
      {msg ? <p className={`rounded-xl px-3 py-2 text-[12.5px] ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/[0.08] text-danger"}`}>{msg.ok ? "✓ " : "⚠ "}{msg.t}</p> : null}
      {err ? <p className="text-sm text-danger">{err}</p> : null}
      <div data-guide="stock-sn-list" className="rounded-2xl border border-line bg-surface overflow-auto max-h-[64vh]">
        <table className="w-full min-w-[1150px] text-[12.5px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-brand text-white"><tr>
            <th className="px-3 py-2 text-[11.5px] w-10">#</th>{th("serial_no", "SN")}{th("status", L("สถานะ", "Status", "状态"))}{th("branch_code", L("อยู่ที่ / ขายจาก", "Location", "位置"))}{th("received_at", L("รับเข้า", "Received", "入库"))}{th("age_days", L("อายุในคลัง", "Age", "库龄"), true)}
            {th("sold_at", L("ขายเมื่อ", "Sold at", "售出"))}{th("order_no", L("เลขบิล", "Bill", "单号"))}{th("updated_at", L("เคลื่อนไหวล่าสุด", "Last change", "最近变动"))}<th className="px-3 py-2 text-[11.5px] text-left">{L("หมายเหตุ", "Note", "备注")}</th>
          </tr></thead>
          <tbody>{sorted.map((r, i) => (
            <tr key={`${r.serial_no}${i}`} onClick={() => (r.order_no ? setBill(r.order_no) : onTrace({ kind: "serial", sn: r.serial_no }))} className="hover:bg-surface2/60 cursor-pointer" title={r.order_no ? L("กดเพื่อดูบิลที่ขาย SN นี้", "Click to open the bill", "点击查看账单") : L("กดเพื่อดูเส้นทาง SN", "Click for the serial journey", "点击查看轨迹")}>
              <td className="px-3 py-1.5 border-b border-line/60 text-[10.5px] text-muted tnum">{i + 1}</td>
              <td className="px-3 py-1.5 border-b border-line/60"><button onClick={(e) => { e.stopPropagation(); onTrace({ kind: "serial", sn: r.serial_no }); }} className="font-mono font-semibold text-brand hover:underline" title={L("ดูเส้นทางของชิ้นนี้", "View this unit's journey", "查看轨迹")}>{r.serial_no}</button></td>
              <td className="px-3 py-1.5 border-b border-line/60"><span className={`px-2 py-0.5 rounded-full text-[11px] whitespace-nowrap ${stTone(r.status)}`}>{stLabel(r.status)}</span></td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap">{where(r)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap text-muted">{fmt(r.received_at, true)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 text-right tnum">{r.age_days != null ? L(`${r.age_days} วัน`, `${r.age_days} d`, `${r.age_days}天`) : "—"}</td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap text-muted">{fmt(r.sold_at, true)}</td>
              <td className="px-3 py-1.5 border-b border-line/60"><DocLink no={r.order_no} table="orders" onSerial={(sn) => onTrace({ kind: "serial", sn })} /></td>
              <td className="px-3 py-1.5 border-b border-line/60 whitespace-nowrap text-muted">{fmt(r.updated_at, true)}</td>
              <td className="px-3 py-1.5 border-b border-line/60 text-muted max-w-[220px] truncate" title={r.note ?? ""}>{noteText(r.note)}</td>
            </tr>))}</tbody>
        </table>
        {rows && !sorted.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่มี SN ตามเงื่อนไข", "No serials match", "无匹配")}</p> : null}
      </div>
      {bill ? <BillDrawer orderNo={bill} onClose={() => setBill(null)} onSerial={(sn) => { setBill(null); onTrace({ kind: "serial", sn }); }} /> : null}
    </div>
  );
}
