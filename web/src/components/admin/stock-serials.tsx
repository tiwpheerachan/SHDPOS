"use client";
// =====================================================================
// สต๊อก › ทะเบียน SN (นับรายตัว) — สาขานี้มีสินค้าอะไร SN ไหนบ้าง
//   กลุ่ม = สินค้า × สาขา: จำนวน SN ในคลัง เทียบยอดคงเหลือ (เตือนเมื่อไม่เท่า) · SN ทุกตัว + สถานะ/วันรับ/อายุ (ขายแล้ว = บิล)
//   ใช้นับสต๊อกราย SN: พิมพ์ใบนับ (ช่องติ๊ก "พบ") · Excel · สร้างใบนับในระบบ (เลือกสาขา) · กด SN = เส้นทางรายชิ้น
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Download, Printer, ClipboardList, ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import { DocLink } from "@/components/admin/doc-link";
import type { TraceTarget } from "@/components/admin/stock-trace-drawer";

type Sn = { serial_no: string; status: string; received_at: string | null; age_days: number | null; sold_at: string | null; order_no: string | null };
type Group = { product_id: string; branch_id: string | null; branch_code: string; sku: string; name: string; image_url: string | null; on_hand: number; in_stock: number; serials: Sn[] };
const ACTIVE = "in_stock,reserved,defective";

export function StockSerials({ branch, tick, onTrace }: { branch: string; tick: number; onTrace: (t: TraceTarget) => void }) {
  const { L, locale } = useI18n();
  const [status, setStatus] = useState(ACTIVE), [q, setQ] = useState(""), [qd, setQd] = useState("");
  const [d, setD] = useState<Group[] | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set()), [onlyGap, setOnlyGap] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [working, setWorking] = useState(false);
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    let alive = true; setBusy(true); setErr("");
    void fetch(`/api/admin/stock-report?kind=serials&status=${status}${branch ? `&branch=${branch}` : ""}${qd ? `&q=${encodeURIComponent(qd)}` : ""}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setD(j.groups); }).catch((e) => alive && setErr(String(e instanceof Error ? e.message : e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [branch, status, qd, tick]);
  const groups = useMemo(() => (d ?? []).filter((g) => !onlyGap || g.in_stock !== g.on_hand), [d, onlyGap]);
  const total = groups.reduce((s, g) => s + g.serials.length, 0), gaps = (d ?? []).filter((g) => g.in_stock !== g.on_hand).length;
  const key = (g: Group) => `${g.product_id}|${g.branch_id}`;
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—");
  const stLabel = (s: string) => ({ in_stock: L("ในคลัง", "In stock", "在库"), reserved: L("จองแล้ว", "Reserved", "预留"), defective: L("ชำรุด/พักตรวจ", "Defective", "损坏"), sold: L("ขายแล้ว", "Sold", "已售"), transferred: L("โอนออก", "Transferred", "调出"), returned: L("รับคืน", "Returned", "退回") }[s] ?? s);
  const stTone = (s: string) => ({ in_stock: "bg-ok/12 text-ok", reserved: "bg-lavender text-[#4B3A8C]", defective: "bg-danger/12 text-danger", sold: "bg-surface2 text-muted", transferred: "bg-sky-100 text-sky-800", returned: "bg-warn/15 text-warn" }[s] ?? "bg-surface2");

  const flat = () => groups.flatMap((g) => g.serials.map((s) => ({ ...s, branch: g.branch_code, sku: g.sku, name: g.name })));
  const exportXls = () => downloadExcel(stampFilename("serial-register"), [{ key: "branch", label: L("สาขา", "Branch", "门店") }, { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "serial_no", label: "SN" },
    { key: "status", label: L("สถานะ", "Status", "状态"), map: (r: Sn) => stLabel(r.status) }, { key: "received_at", label: L("รับเข้า", "Received", "入库"), map: (r: Sn) => fmt(r.received_at) }, { key: "age_days", label: L("อายุ (วัน)", "Age (days)", "库龄") }, { key: "order_no", label: L("บิล", "Bill", "单号") }], flat());
  // ใบนับราย SN สำหรับพิมพ์ (ช่องติ๊ก พบ/ไม่พบ + เขียน SN ที่เจอเกิน)
  const printSheet = () => {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
    const body = groups.map((g) => `<h3>${esc(g.branch_code)} · ${esc(g.sku)} — ${esc(g.name)}</h3><p class="m">${L(`ยอดในระบบ ${g.on_hand} ชิ้น · SN ในคลัง ${g.in_stock} ตัว`, `System on-hand ${g.on_hand} · serials ${g.in_stock}`, `System on-hand ${g.on_hand} · serials ${g.in_stock}`)}</p>
      <table><tr><th>#</th><th>SN</th><th>${L("สถานะในระบบ", "System status", "系统状态")}</th><th>${L("รับเข้า", "Received", "入库")}</th><th>${L("พบ", "Found", "找到")}</th><th>${L("ไม่พบ", "Missing", "未找到")}</th><th>${L("หมายเหตุ", "Note", "备注")}</th></tr>
      ${g.serials.map((s, i) => `<tr><td>${i + 1}</td><td class="sn">${esc(s.serial_no)}</td><td>${esc(stLabel(s.status))}</td><td>${esc(fmt(s.received_at))}</td><td class="c">☐</td><td class="c">☐</td><td></td></tr>`).join("")}
      ${Array.from({ length: 3 }, () => `<tr><td></td><td class="sn">${L("SN ที่เจอเพิ่ม:", "Extra SN found:", "额外SN:")} ______________</td><td></td><td></td><td></td><td></td><td></td></tr>`).join("")}</table>`).join("");
    const w = window.open("", "_blank"); if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${L("ใบนับสต๊อกราย SN", "Serial count sheet", "SN盘点单")}</title><style>body{font-family:system-ui,sans-serif;font-size:12px;margin:24px}h1{font-size:18px}h3{font-size:14px;margin:18px 0 2px}.m{color:#666;margin:0 0 6px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#132436;color:#fff}.sn{font-family:monospace;font-size:12.5px}.c{text-align:center;font-size:15px}@media print{h3{page-break-after:avoid}table{page-break-inside:auto}}</style></head><body>
      <h1>${L("ใบนับสต๊อกราย SN", "Serial count sheet", "SN盘点单")}</h1><p>${L("พิมพ์เมื่อ", "Printed", "打印")} ${new Date().toLocaleString(locale === "th" ? "th-TH" : "en-GB")} · ${L(`${groups.length} รายการสินค้า · ${total} SN`, `${groups.length} products · ${total} serials`, `${groups.length} products · ${total} serials`)} · ${L("ผู้นับ", "Counted by", "盘点人")} ____________ ${L("ผู้ตรวจ", "Checked by", "复核人")} ____________</p>${body}<script>window.print()</script></body></html>`);
    w.document.close();
  };
  const openCount = async () => {
    if (!branch) return; setWorking(true); setMsg(null);
    try {
      const ids = [...new Set(groups.filter((g) => g.branch_id === branch).map((g) => g.product_id))];
      const r = await fetch("/api/pos/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", branch_id: branch, scope_type: "products", scope: { product_ids: ids }, mode: "cutoff", blind: true, note: L("นับราย SN จากทะเบียน SN", "Serial count from register", "SN盘点") }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setMsg({ ok: true, t: L(`สร้างใบนับ ${j.count_no ?? ""} (${ids.length} สินค้า) — นับที่หน้าร้าน › นับสต๊อก สแกน SN ทีละตัว`, `Count ${j.count_no ?? ""} created — scan serials in POS › Stock count`, `已创建盘点单`) });
    } catch (e) { setMsg({ ok: false, t: e instanceof Error ? e.message : String(e) }); } finally { setWorking(false); }
  };
  const chip = (v: string, t: string) => <button onClick={() => setStatus(v)} className={`h-8 px-3 rounded-[10px] text-[12px] ${status === v ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{t}</button>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-72"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SN / SKU / ชื่อสินค้า", "Search SN / SKU / product", "搜索SN/SKU")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
        <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5">{chip(ACTIVE, L("อยู่ในสาขา", "At branch", "在店"))}{chip("in_stock", L("พร้อมขาย", "Sellable", "可售"))}{chip("defective", L("ชำรุด", "Defective", "损坏"))}{chip("sold", L("ขายแล้ว", "Sold", "已售"))}{chip("all", L("ทั้งหมด", "All", "全部"))}</div>
        <label className="text-[12px] text-muted inline-flex items-center gap-1.5"><input type="checkbox" checked={onlyGap} onChange={(e) => setOnlyGap(e.target.checked)} className="accent-[#132436]" />{L(`เฉพาะที่ SN ไม่เท่ายอด (${gaps})`, `Only mismatches (${gaps})`, `仅不符 (${gaps})`)}</label>
        {busy ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
        <span className="ml-auto flex flex-wrap gap-1.5">
          <button onClick={exportXls} disabled={!total} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Download size={13} />Excel</button>
          <button onClick={printSheet} disabled={!total} className="h-9 px-3 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40"><Printer size={13} />{L("พิมพ์ใบนับ SN", "Print count sheet", "打印盘点单")}</button>
          <button onClick={() => void openCount()} disabled={!branch || !groups.length || working} title={branch ? undefined : L("เลือกสาขาก่อน", "Pick a branch first", "先选门店")} className="h-9 px-3 rounded-xl bg-brand text-white text-[12px] inline-flex items-center gap-1.5 disabled:opacity-40">{working ? <Loader2 size={13} className="animate-spin" /> : <ClipboardList size={13} />}{L("สร้างใบนับ SN ในระบบ", "Open serial count", "创建SN盘点")}</button>
        </span>
      </div>
      {!branch ? <p className="text-[11.5px] text-muted">{L("เลือกสาขาด้านบนเพื่อสร้างใบนับในระบบ · ดูรวมทุกสาขาได้", "Pick a branch above to open a count · all branches can be viewed", "选择门店以创建盘点")}</p> : null}
      {msg ? <p className={`rounded-xl px-3 py-2 text-[12.5px] ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/8 text-danger"}`}>{msg.ok ? "✓ " : "⚠ "}{msg.t}</p> : null}
      {err ? <p className="text-sm text-danger">{err}</p> : null}
      <p className="text-[12px] text-muted">{L(`${formatInt(groups.length)} รายการ (สินค้า × สาขา) · ${formatInt(total)} SN`, `${formatInt(groups.length)} product × branch · ${formatInt(total)} serials`, `${groups.length} 组 · ${total} SN`)}</p>
      <div className="rounded-2xl border border-line bg-surface divide-y divide-line/70 overflow-hidden">
        {groups.map((g) => { const k = key(g), isOpen = open.has(k) || groups.length <= 3, gap = g.in_stock !== g.on_hand; return (
          <div key={k}>
            <button onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} className="w-full flex flex-wrap items-center gap-3 px-3 py-2.5 text-left hover:bg-surface2/60">
              {isOpen ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
              <span className="h-9 w-9 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={g.sku} src={g.image_url} className="h-full w-full" iconSize={13} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[13px] font-medium truncate" translate="no">{g.name}</span><span className="block text-[11px] font-mono text-muted truncate">{g.sku}</span></span>
              <span className="px-2 py-0.5 rounded-full border border-line text-[12px] font-semibold">{g.branch_code || L("ไม่ผูกสาขา", "No branch", "无门店")}</span>
              <span className="text-[12px] tnum">{L("SN ในคลัง", "Serials here", "在库SN")} <b>{formatInt(g.in_stock)}</b> · {L("ยอดในระบบ", "On hand", "系统库存")} <b>{formatInt(g.on_hand)}</b></span>
              {gap ? <span className="px-2 py-0.5 rounded-full text-[11px] bg-warn/15 text-warn inline-flex items-center gap-1"><AlertTriangle size={11} />{L(`ต่าง ${formatInt(g.on_hand - g.in_stock)}`, `diff ${formatInt(g.on_hand - g.in_stock)}`, `差 ${g.on_hand - g.in_stock}`)}</span> : <span className="px-2 py-0.5 rounded-full text-[11px] bg-ok/12 text-ok">✓ {L("ตรงยอด", "matches", "一致")}</span>}
            </button>
            {isOpen ? (
              <div className="px-4 pb-3 pt-1 bg-surface2/30">
                <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
                  {g.serials.map((s) => (
                    <div key={s.serial_no} role="button" tabIndex={0} onClick={() => onTrace({ kind: "serial", sn: s.serial_no })} className="cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 hover:border-brand">
                      <div className="flex items-center gap-1.5"><span className="font-mono text-[12.5px] font-semibold truncate mr-auto">{s.serial_no}</span><span className={`px-1.5 rounded-full text-[10.5px] ${stTone(s.status)}`}>{stLabel(s.status)}</span></div>
                      <div className="text-[11px] text-muted flex items-center gap-1.5">{L("รับ", "in", "入")} {fmt(s.received_at)}{s.age_days != null ? ` · ${L(`${s.age_days} วัน`, `${s.age_days} d`, `${s.age_days}天`)}` : ""}{s.order_no ? <> · <DocLink no={s.order_no} table="orders" /></> : null}</div>
                    </div>))}
                </div>
                {gap ? <p className="mt-2 text-[11.5px] text-warn">{L(`ยอดในระบบ ${g.on_hand} แต่มี SN ในคลัง ${g.in_stock} — ตอนนับให้สแกน SN ทุกกล่อง SN ที่ไม่อยู่ในรายการนี้ให้จดเพิ่ม`, `On hand ${g.on_hand} vs ${g.in_stock} serials — scan every box when counting and note extras`, `清点时逐个扫描`)}</p> : null}
              </div>) : null}
          </div>); })}
        {d && !groups.length ? <p className="py-10 text-center text-sm text-muted">{L("ไม่พบ SN ตามเงื่อนไข", "No serials found", "未找到SN")}</p> : null}
      </div>
    </div>
  );
}
