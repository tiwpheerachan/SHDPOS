"use client";
// =====================================================================
// /admin/pending-sku — สินค้ารอผูก SKU (0161) · สิทธิ์ product.pending_map
//   หน้าร้านขาย "สินค้าที่ยังไม่มีในระบบ" ผ่านรายการขายก่อน → หน้านี้รวมทุกบรรทัดที่รอผูก (ข้ามสาขาในขอบเขต)
//   ผูกทีละบรรทัด (เลือกสินค้า + SN) หรือเลือกหลายบรรทัดชื่อเดียวกันแล้วผูกครั้งเดียว
//   ผูกครบแล้ว → ปิดบิลที่ "บิลรอปิด" (บิลจริง · ตัดสต๊อก · SN · ส่ง JST/OneWarehouse ตอนนั้น)
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PackagePlus, RefreshCw, Search, Link2, Download, ExternalLink, CheckCircle2, Clock } from "lucide-react";
import { Badge, Button, Card, Drawer, EmptyState, Input } from "@/components/ui";
import { SkuImage } from "@/components/sku-image";
import { useL } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { formatTHB } from "@/lib/money";
import { downloadExcel } from "@/lib/export";

type Line = {
  key: string; sale_id: string; line: number; version: number; state: string; branch_id: string; branch_label: string;
  staff_name: string | null; occurred_at: string; created_at: string; age_hours: number; reason: string;
  name: string; brand_name: string | null; barcode: string | null; serials: string[]; note: string | null; photo_url: string | null;
  qty: number; unit_price: number; line_total: number; paid: number; agreed_total: number; delivered: boolean;
  mapped: boolean; mapped_sku: string | null; mapped_at: string | null; mapped_by_name: string | null; map_note: string | null;
  order_no: string | null; customer_name: string | null;
};
type Prod = { id: string; sku: string; name_th: string; brand_name: string | null; price: number; is_active: boolean; track_serial: boolean; image_url: string | null; barcode_hit?: boolean };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export default function PendingSkuPage() {
  const L = useL();
  const { employee } = useSession();
  const allowed = can(employee, "product.pending_map");
  const [history, setHistory] = useState(false);
  const [lines, setLines] = useState<Line[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(""), [at, setAt] = useState("");
  // ?q= จากหน้ายอดขาย (แถว "รอผูก SKU" ส่งรหัสรายการขายมา) → กรองให้ทันที
  const [q, setQ] = useState(() => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("q") ?? "" : "")), [branch, setBranch] = useState("all"), [onlyOpen, setOnlyOpen] = useState(() => typeof window === "undefined" || !new URLSearchParams(window.location.search).get("q"));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<Line | null>(null), [bulk, setBulk] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch(`/api/admin/pending-sku${history ? "?history=1" : ""}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      setLines(j.lines); setAt(j.at); setPicked(new Set());
    } catch (e) { setError(e instanceof Error ? e.message : L("โหลดไม่สำเร็จ", "Load failed", "加载失败")); }
    finally { setLoading(false); }
  }, [history]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (allowed) void load(); }, [load, allowed]);

  const branches = useMemo(() => [...new Map(lines.map((l) => [l.branch_id, l.branch_label])).entries()], [lines]);
  const rows = useMemo(() => lines
    .filter((l) => branch === "all" || l.branch_id === branch)
    .filter((l) => history || !onlyOpen || !l.mapped)
    .filter((l) => !q.trim() || norm([l.sale_id, l.name, l.brand_name, l.barcode, l.serials.join(" "), l.branch_label, l.staff_name, l.customer_name, l.mapped_sku, l.order_no].join(" ")).includes(norm(q))),
  [lines, branch, onlyOpen, q, history]);
  const open = lines.filter((l) => !l.mapped);
  const kpi = {
    lines: open.length,
    money: open.reduce((n, l) => n + l.line_total, 0),
    bills: new Set(open.map((l) => l.sale_id)).size,
    oldest: open.reduce((n, l) => Math.max(n, l.age_hours), 0),
    ready: new Set(lines.filter((l) => l.state === "pending").map((l) => l.sale_id)).size - new Set(open.map((l) => l.sale_id)).size,
  };
  const pickedRows = rows.filter((l) => picked.has(l.key) && !l.mapped);
  const age = (h: number) => (h < 24 ? `${h} ${L("ชม.", "h", "小时")}` : `${Math.floor(h / 24)} ${L("วัน", "d", "天")}`);

  function selectSameName(l: Line) {
    const n = norm(l.name);
    setPicked(new Set(rows.filter((x) => !x.mapped && norm(x.name) === n).map((x) => x.key)));
  }
  function exportXlsx() {
    downloadExcel(`pending-sku-${new Date().toISOString().slice(0, 10)}`, [
      { key: "name", label: L("ชื่อที่หน้าร้านกรอก", "Name typed at store", "门店填写名称") },
      { key: "brand_name", label: L("แบรนด์", "Brand", "品牌"), map: (r: Line) => r.brand_name ?? "" },
      { key: "barcode", label: L("บาร์โค้ด", "Barcode", "条码"), map: (r: Line) => r.barcode ?? "" },
      { key: "serials", label: "SN", map: (r: Line) => r.serials.join(", ") },
      { key: "qty", label: L("จำนวน", "Qty", "数量") },
      { key: "unit_price", label: L("ราคา/ชิ้น", "Unit price", "单价"), type: "money" },
      { key: "line_total", label: L("ยอด", "Amount", "金额"), type: "money" },
      { key: "branch_label", label: L("สาขา", "Branch", "门店") },
      { key: "staff_name", label: L("พนักงาน", "Staff", "员工"), map: (r: Line) => r.staff_name ?? "" },
      { key: "occurred_at", label: L("ขายจริง", "Sold at", "实际销售"), map: (r: Line) => new Date(r.occurred_at).toLocaleString("th-TH") },
      { key: "bill", label: L("รายการ", "Record", "单据"), map: (r: Line) => r.order_no ?? `PEND-${r.sale_id.slice(0, 8).toUpperCase()}` },
      { key: "mapped_sku", label: L("ผูกกับ SKU", "Mapped SKU", "绑定 SKU"), map: (r: Line) => r.mapped_sku ?? "" },
      { key: "note", label: L("หมายเหตุ", "Note", "备注"), map: (r: Line) => r.note ?? "" },
    ], rows, L("สินค้ารอผูก SKU", "Pending SKU items", "待绑定 SKU 商品"));
  }

  if (!allowed) return <div className="p-4 sm:p-6"><EmptyState title={L("ไม่มีสิทธิ์ผูก SKU สินค้ารอผูก", "No permission to map pending items", "无权绑定待绑定商品")} body={L("ขอสิทธิ์ “ผูก SKU สินค้ารอผูก” จากผู้ดูแล", "Ask an admin for “Map pending items to SKUs”", "请向管理员申请“为待绑定商品绑定 SKU”权限")} /></div>;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2"><PackagePlus size={22} className="text-warn" />{L("สินค้ารอผูก SKU", "Pending SKU items", "待绑定 SKU 商品")}</h1>
          <p className="text-xs text-muted mt-1 max-w-2xl">{L("สินค้าที่หน้าร้านขายไปแล้วแต่ยังไม่มีรหัสในระบบ — ผูกกับสินค้าจริงเพื่อให้ปิดบิลได้ ระหว่างรอ ยังไม่ตัดสต๊อก ยังไม่ส่ง JST/คลังกลาง และยังไม่นับในยอดขาย (นับเมื่อปิดบิล ลงวันที่ขายจริง)", "Items already sold at stores but with no code in the system — map them to real products so bills can close. Until then stock is not deducted, nothing is sent to JST/central warehouse, and sales reports don't count them (they count on the actual sale date once the bill closes).", "门店已售出但系统中尚无编码的商品 — 绑定真实商品后即可结单。在此之前不扣库存、不发送 JST/中央仓，也不计入销售额（结单后按实际销售日计入）。")}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" variant="soft" onClick={() => setHistory(!history)}>{history ? L("กลับไปรายการรอผูก", "Back to pending", "返回待绑定") : L("ประวัติที่ปิดบิลแล้ว", "Closed history", "已结单历史")}</Button>
          <Button size="sm" variant="soft" onClick={exportXlsx} disabled={!rows.length}><Download size={14} />Excel</Button>
          <Button size="sm" variant="soft" onClick={() => void load()}><RefreshCw size={14} />{L("โหลดใหม่", "Reload", "重新加载")}</Button>
        </div>
      </header>

      {!history ? (
        <div data-guide="pending-sku-kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            [L("บรรทัดรอผูก SKU", "Lines awaiting SKU", "待绑定行"), String(kpi.lines), `${kpi.bills} ${L("บิล", "bills", "单")}`],
            [L("ยอดขายรอปิดบิล", "Sales awaiting close", "待结单金额"), formatTHB(kpi.money), L("ยังไม่อยู่ในรายงานยอดขาย", "Not yet in sales reports", "尚未计入销售报表")],
            [L("ค้างนานสุด", "Oldest waiting", "最久等待"), kpi.lines ? age(kpi.oldest) : "—", L("นับจากบันทึก", "since recorded", "自记录起")],
            [L("ผูกครบ รอปิดบิล", "Mapped, awaiting close", "已绑定 待结单"), String(Math.max(0, kpi.ready)), L("ปิดที่ “บิลรอปิด”", "Close under “Pending bills”", "在“待结单据”结单")],
          ].map(([label, value, sub]) => (
            <Card key={label} className="p-4">
              <p className="text-[11px] text-muted">{label}</p>
              <p className="text-[22px] font-semibold mt-1 tnum">{value}</p>
              <p className="text-[10.5px] text-muted mt-0.5">{sub}</p>
            </Card>
          ))}
        </div>
      ) : null}

      <div data-guide="pending-sku-tools" className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input className="pl-8 !h-9 !text-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อ บาร์โค้ด SN สาขา พนักงาน", "Search name, barcode, SN, branch, staff", "搜索名称、条码、SN、门店、员工")} />
        </div>
        <select className="input !h-9 !text-xs !w-56" value={branch} onChange={(e) => setBranch(e.target.value)} aria-label={L("สาขา", "Branch", "门店")}>
          <option value="all">{L("ทุกสาขา", "All branches", "全部门店")}</option>
          {branches.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        {!history ? <label className="text-xs flex items-center gap-1.5"><input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />{L("เฉพาะที่ยังไม่ผูก", "Only unmapped", "仅未绑定")}</label> : null}
        {pickedRows.length ? (
          <Button data-guide="pending-sku-bulk" size="sm" variant="primary" onClick={() => setBulk(true)}><Link2 size={14} />{L(`ผูก ${pickedRows.length} บรรทัดกับสินค้าเดียวกัน`, `Map ${pickedRows.length} lines to one product`, `将 ${pickedRows.length} 行绑定到同一商品`)}</Button>
        ) : null}
      </div>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      {at ? <p className="text-[10.5px] text-muted">{L("ข้อมูล ณ", "Data as of", "数据时间")} {new Date(at).toLocaleTimeString("th-TH")}</p> : null}

      {loading ? <p className="text-sm text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : rows.length ? (
        <div data-guide="pending-sku-table" className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-xs">
            <thead className="bg-surface2 text-muted">
              <tr className="text-left">
                {!history ? <th className="p-2.5 w-8" /> : null}
                <th className="p-2.5">{L("สินค้าที่หน้าร้านกรอก", "Item typed at store", "门店填写商品")}</th>
                <th className="p-2.5">{L("บาร์โค้ด / SN", "Barcode / SN", "条码 / SN")}</th>
                <th className="p-2.5 text-right">{L("จำนวน × ราคา", "Qty × price", "数量 × 单价")}</th>
                <th className="p-2.5">{L("สาขา · พนักงาน", "Branch · staff", "门店 · 员工")}</th>
                <th className="p-2.5">{L("รอมา", "Age", "等待")}</th>
                <th className="p-2.5">{L("สถานะ", "Status", "状态")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((l) => (
                <tr key={l.key} className="hover:bg-surface2/60 cursor-pointer" onClick={() => setDetail(l)}>
                  {!history ? (
                    <td className="p-2.5" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" disabled={l.mapped} checked={picked.has(l.key)} aria-label={L("เลือก", "Select", "选择")}
                        onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(l.key); else n.delete(l.key); return n; })} />
                    </td>
                  ) : null}
                  <td className="p-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-10 rounded-lg border border-line overflow-hidden bg-surface2 grid place-items-center shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {l.photo_url ? <img src={l.photo_url} alt="" className="h-full w-full object-cover" /> : <PackagePlus size={16} className="text-muted/60" />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate max-w-[260px]" translate="no">{l.name}</p>
                        <p className="text-[10.5px] text-muted">{l.brand_name ?? L("ไม่ระบุแบรนด์", "No brand", "未指定品牌")}{l.note ? ` · ${l.note}` : ""}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-2.5 font-mono text-[10.5px] text-muted" translate="no">{l.barcode ?? "—"}{l.serials.length ? <span className="block">SN {l.serials.join(", ")}</span> : null}</td>
                  <td className="p-2.5 text-right tnum">{l.qty} × {formatTHB(l.unit_price, false)}<span className="block font-semibold text-ink">{formatTHB(l.line_total)}</span></td>
                  <td className="p-2.5">{l.branch_label}<span className="block text-[10.5px] text-muted">{l.staff_name ?? "—"}</span></td>
                  <td className="p-2.5 tnum">{age(l.age_hours)}</td>
                  <td className="p-2.5">
                    {l.state === "posted" ? <Badge tone="ok">{L("ปิดบิลแล้ว", "Closed", "已结单")} {l.order_no ?? ""}</Badge>
                      : l.mapped ? <Badge tone="info">{L("ผูกแล้ว", "Mapped", "已绑定")} · {l.mapped_sku}</Badge>
                      : <Badge tone="warn">{L("รอผูก SKU", "Awaiting SKU", "待绑定 SKU")}</Badge>}
                    {!history && !l.mapped ? <button className="block mt-1 text-[10.5px] text-brand hover:underline" onClick={(e) => { e.stopPropagation(); selectSameName(l); }}>{L("เลือกชื่อเดียวกันทั้งหมด", "Select all with this name", "选择同名全部")}</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={<CheckCircle2 size={26} />} title={history ? L("ยังไม่มีประวัติ", "No history yet", "暂无历史") : L("ไม่มีสินค้ารอผูก SKU", "Nothing awaiting SKU", "没有待绑定商品")} body={L("หน้าร้านเพิ่มได้ที่หน้าขาย → ปุ่ม “เพิ่มสินค้าที่ยังไม่มีในระบบ”", "Stores add them on the sell screen → “Add an item not yet in the system”", "门店可在销售页 →“添加系统中尚无的商品”添加")} />
      )}

      <MapDrawer line={detail} onClose={() => setDetail(null)} onDone={() => { setDetail(null); void load(); }} />
      <BulkMap open={bulk} rows={pickedRows} onClose={() => setBulk(false)} onDone={() => { setBulk(false); void load(); }} />
    </div>
  );
}

function useProductSearch(seed: string) {
  const [term, setTerm] = useState(seed), [items, setItems] = useState<Prod[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => setTerm(seed), [seed]);
  useEffect(() => {
    const t = term.trim(); if (t.length < 2) { setItems([]); return; }
    let alive = true; setBusy(true);
    const h = setTimeout(async () => {
      try { const r = await fetch(`/api/admin/pending-sku?q=${encodeURIComponent(t)}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) { setItems(j.products); setErr(""); } }
      catch (e) { if (alive) setErr(e instanceof Error ? e.message : String(e)); }
      finally { if (alive) setBusy(false); }
    }, 300);
    return () => { alive = false; clearTimeout(h); };
  }, [term]);
  return { term, setTerm, items, busy, err };
}

function ProductPicker({ seed, value, onPick }: { seed: string; value: Prod | null; onPick: (p: Prod) => void }) {
  const L = useL();
  const s = useProductSearch(seed);
  return (
    <div className="space-y-2" data-guide="pending-sku-picker">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input className="pl-8" value={s.term} onChange={(e) => s.setTerm(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ / บาร์โค้ด", "Search SKU / name / barcode", "搜索 SKU / 名称 / 条码")} />
      </div>
      {s.err ? <p className="text-xs text-danger">{s.err}</p> : null}
      <div className="max-h-72 overflow-y-auto rounded-xl border border-line divide-y divide-line">
        {s.busy ? <p className="p-3 text-xs text-muted">{L("กำลังค้นหา…", "Searching…", "搜索中…")}</p> : s.items.length ? s.items.map((p) => (
          <button key={p.id} type="button" onClick={() => onPick(p)} className={`w-full flex items-center gap-2.5 p-2 text-left hover:bg-surface2 ${value?.id === p.id ? "bg-brand/8 ring-1 ring-brand/40" : ""}`}>
            <SkuImage sku={p.sku} src={p.image_url} className="h-10 w-10 rounded-lg shrink-0" iconSize={14} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate" translate="no">{p.name_th}</p>
              <p className="text-[10.5px] text-muted font-mono" translate="no">{p.sku}{p.brand_name ? ` · ${p.brand_name}` : ""}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs tnum">{p.price > 0 ? formatTHB(p.price, false) : "—"}</p>
              <p className="text-[10px]">{p.barcode_hit ? <span className="text-ok">{L("บาร์โค้ดตรง", "Barcode match", "条码匹配")}</span> : !p.is_active ? <span className="text-warn">{L("ยังปิดขาย", "Inactive", "未上架")}</span> : p.track_serial ? "SN" : ""}</p>
            </div>
          </button>
        )) : <p className="p-3 text-xs text-muted">{s.term.trim().length < 2 ? L("พิมพ์อย่างน้อย 2 ตัวอักษร", "Type at least 2 characters", "至少输入 2 个字符") : L("ไม่พบ — ถ้ายังไม่มีสินค้า ให้เพิ่มในคลังกลาง/Dataverse แล้วดึงแคตตาล็อก (หลังบ้าน → เชื่อมระบบ → นำเข้าแคตตาล็อก) ก่อนกลับมาผูก", "Not found — if the product doesn't exist yet, add it in the central warehouse/Dataverse and pull the catalog (Back office → Integrations → Catalog import), then map", "未找到 — 若商品尚不存在，请先在中央仓/Dataverse 新增并拉取目录（后台 → 系统对接 → 目录导入），再回来绑定")}</p>}
      </div>
    </div>
  );
}

function MapDrawer({ line, onClose, onDone }: { line: Line | null; onClose: () => void; onDone: () => void }) {
  const L = useL();
  const [prod, setProd] = useState<Prod | null>(null), [sns, setSns] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { setProd(null); setSns(line?.serials.join("\n") ?? ""); setNote(""); setErr(""); }, [line?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  async function map() {
    if (!line || !prod) return;
    setBusy(true); setErr("");
    try {
      const serials = prod.track_serial ? sns.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean) : [];
      const r = await fetch("/api/admin/pending-sku", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "map", sale_id: line.sale_id, version: line.version, line: line.line, product_id: prod.id, serials, note }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const editable = !!line && line.state === "pending" && !line.mapped;
  return (
    <Drawer open={!!line} onClose={onClose} width="md" title={line?.name ?? ""} subtitle={line ? `${line.branch_label} · ${line.staff_name ?? ""}` : undefined}
      footer={editable ? <div className="flex w-full justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>
        <Button size="sm" variant="primary" data-guide="pending-sku-map" loading={busy} disabled={!prod || busy} onClick={() => void map()}><Link2 size={14} />{L("ผูก SKU", "Map SKU", "绑定 SKU")}</Button>
      </div> : undefined}>
      {line ? (
        <div className="p-5 space-y-4">
          {err ? <p role="alert" className="text-sm text-danger rounded-xl bg-danger/5 p-3">{err}</p> : null}
          <div className="flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {line.photo_url ? <a href={line.photo_url} target="_blank" rel="noreferrer"><img src={line.photo_url} alt="" className="h-24 w-24 rounded-xl object-cover border border-line" /></a> : null}
            <div className="text-xs space-y-1 leading-relaxed">
              <p><span className="text-muted">{L("แบรนด์", "Brand", "品牌")}:</span> {line.brand_name ?? "—"}</p>
              <p><span className="text-muted">{L("บาร์โค้ด", "Barcode", "条码")}:</span> <span className="font-mono">{line.barcode ?? "—"}</span></p>
              <p><span className="text-muted">{L("จำนวน × ราคา", "Qty × price", "数量 × 单价")}:</span> {line.qty} × {formatTHB(line.unit_price)} = <b>{formatTHB(line.line_total)}</b></p>
              <p><span className="text-muted">{L("ขายจริง", "Sold at", "实际销售")}:</span> {new Date(line.occurred_at).toLocaleString("th-TH")} · <Clock size={11} className="inline" /> {line.age_hours} {L("ชม.", "h", "小时")}</p>
              <p><span className="text-muted">{L("รับเงินแล้ว", "Paid", "已收")}:</span> {formatTHB(line.paid)} / {formatTHB(line.agreed_total)}{line.customer_name ? ` · ${line.customer_name}` : ""}</p>
              {line.note ? <p><span className="text-muted">{L("หมายเหตุ", "Note", "备注")}:</span> {line.note}</p> : null}
            </div>
          </div>
          <Link href={`/admin/deferred-sales?branch_id=${line.branch_id}&deferred=${line.sale_id}`} className="inline-flex items-center gap-1 text-xs text-brand hover:underline">
            <ExternalLink size={12} />{L("เปิดบิลรอปิด", "Open pending bill", "打开待结单据")} PEND-{line.sale_id.slice(0, 8).toUpperCase()}
          </Link>
          {editable ? (
            <>
              <div>
                <p className="label">{L("เลือกสินค้าจริงในระบบ", "Pick the real product", "选择系统中的真实商品")}</p>
                <ProductPicker seed={line.barcode ?? line.name.split(/\s+/).slice(0, 3).join(" ")} value={prod} onPick={setProd} />
              </div>
              {prod?.track_serial ? (
                <label className="block text-xs">
                  {L("SN ที่ส่งมอบ (หนึ่งเลขต่อบรรทัด · ต้องอยู่สาขานี้และพร้อมขาย) — เว้นว่างได้ เติมตอนปิดบิล", "Delivered SN (one per line · must be in this branch and sellable) — may be left blank and added at close", "交付 SN（每行一个 · 须在本门店且可售）— 可留空，结单时补充")}
                  <textarea rows={Math.min(Math.max(line.qty, 2), 5)} value={sns} onChange={(e) => setSns(e.target.value)} className="input !h-auto py-2 mt-1 font-mono text-xs" />
                </label>
              ) : null}
              <label className="block text-xs">{L("หมายเหตุการผูก", "Mapping note", "绑定备注")}<Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="mt-1" /></label>
              <p className="text-[11px] text-muted leading-relaxed">{L("ผูกแล้ว: กันสต๊อกและ SN ของสินค้านี้ที่สาขาทันที · ราคาขายจริงคงเดิม (ถ้าต่างจากราคากลาง ผู้ปิดบิลต้องมีสิทธิ์แก้ราคา) · ปิดบิลจริงที่ “บิลรอปิด” แล้วระบบส่ง JST/คลังกลางให้เอง", "Once mapped: stock and SN are reserved at the branch immediately · the actual price stays (if it differs from list, the closer needs price-override permission) · close the real bill under “Pending bills” and the system sends it to JST/central warehouse", "绑定后：立即在门店预留库存和 SN · 实际售价不变（与标准价不同时，结单人需有改价权限）· 在“待结单据”结单后系统自动发送 JST/中央仓")}</p>
            </>
          ) : (
            <div className="rounded-xl bg-ok/8 border border-ok/25 p-3 text-xs space-y-1">
              <p>{L("ผูกกับ", "Mapped to", "已绑定")} <b translate="no">{line.mapped_sku ?? "—"}</b>{line.mapped_by_name ? ` · ${line.mapped_by_name}` : ""}{line.mapped_at ? ` · ${new Date(line.mapped_at).toLocaleString("th-TH")}` : ""}</p>
              {line.map_note ? <p className="text-muted">{line.map_note}</p> : null}
              {line.order_no ? <p>{L("บิลจริง", "Bill", "单据")}: <b>{line.order_no}</b></p> : <p className="text-muted">{L("รอปิดบิลที่ “บิลรอปิด”", "Awaiting close under “Pending bills”", "等待在“待结单据”结单")}</p>}
            </div>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}

function BulkMap({ open, rows, onClose, onDone }: { open: boolean; rows: Line[]; onClose: () => void; onDone: () => void }) {
  const L = useL();
  const [prod, setProd] = useState<Prod | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { if (open) { setProd(null); setNote(""); setMsg(""); } }, [open]);
  async function run() {
    if (!prod) return;
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/admin/pending-sku", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "map_bulk", product_id: prod.id, note, targets: rows.map((l) => ({ sale_id: l.sale_id, line: l.line })) }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      const bad = (j.results as { ok: boolean; error?: string }[]).filter((x) => !x.ok);
      if (!bad.length) onDone(); else setMsg(L(`สำเร็จ ${j.results.length - bad.length} · ไม่สำเร็จ ${bad.length}: ${bad[0].error}`, `${j.results.length - bad.length} ok · ${bad.length} failed: ${bad[0].error}`, `成功 ${j.results.length - bad.length} · 失败 ${bad.length}：${bad[0].error}`));
    } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  const names = [...new Set(rows.map((r) => r.name))];
  return (
    <Drawer open={open} onClose={onClose} width="md" title={L(`ผูก ${rows.length} บรรทัดกับสินค้าเดียวกัน`, `Map ${rows.length} lines to one product`, `将 ${rows.length} 行绑定到同一商品`)}
      footer={<div className="flex w-full justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        <Button size="sm" variant="primary" loading={busy} disabled={!prod || busy} onClick={() => void run()}><Link2 size={14} />{L("ผูกทั้งหมด", "Map all", "全部绑定")}</Button>
      </div>}>
      <div className="p-5 space-y-4">
        {msg ? <p role="alert" className="text-sm text-danger">{msg}</p> : null}
        <p className="text-xs text-muted">{L("ชื่อที่หน้าร้านกรอก", "Names typed at stores", "门店填写的名称")}: <span translate="no">{names.join(" · ")}</span></p>
        <ProductPicker seed={rows[0]?.barcode ?? names[0]?.split(/\s+/).slice(0, 3).join(" ") ?? ""} value={prod} onPick={setProd} />
        <label className="block text-xs">{L("หมายเหตุการผูก", "Mapping note", "绑定备注")}<Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="mt-1" /></label>
        <p className="text-[11px] text-muted">{L("ผูกหลายบรรทัดไม่ใส่ SN — สินค้าที่ติดตาม SN ให้เติม SN ที่ “บิลรอปิด” ก่อนปิดบิล", "Bulk mapping doesn't set SN — for serial-tracked products add SN under “Pending bills” before closing", "批量绑定不填 SN — 需追踪 SN 的商品请在“待结单据”结单前补充")}</p>
      </div>
    </Drawer>
  );
}
