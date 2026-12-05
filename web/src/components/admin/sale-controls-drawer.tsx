"use client";
// =====================================================================
// ระงับขาย / กันสต๊อก — แผงด้านขวา (ลากขยายได้) จากแท็บสินค้า
//   ระงับขาย: สินค้าที่เลือก × ทุกสาขา/บางสาขา · เหตุผล · ถึงวันที่ (ไม่ใส่ = จนกว่าจะยกเลิก) — หน้าร้านใส่ตะกร้าไม่ได้ + เซิร์ฟเวอร์บล็อกจริง
//   กันสต๊อก: สินค้า × สาขา × จำนวน · เหตุผล · หมดอายุ — ยอดที่กันหักออกจาก "ขายได้" ทันที (ไม่ลดของในคลัง)
//   รายการที่มีผลอยู่ + ยกเลิก/ปล่อยได้ · ทุกครั้งบันทึกประวัติ
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { X, Loader2, Ban, PackageCheck, Unlock, Search } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { useDrawerWidth } from "@/components/admin/drawer-resize";

type P = { id: string; sku: string; name: string };
type Br = { id: string; code: string; name: string; name_th: string | null };
type Row = { id: string; product_id: string; branch_id: string | null; reason: string; active?: boolean; status?: string; qty?: number; ends_at?: string | null; expires_at?: string | null; created_at: string; released_at: string | null; release_note: string | null;
  products: { sku: string; name_th: string } | null; branches: { code: string; name: string; name_th: string | null } | null; creator: { first_name: string | null; last_name: string | null; nickname: string | null } | null };

export function SaleControlsDrawer({ products, branches, can, initialTab = "block", onClose, onChanged }: {
  products: P[]; branches: Br[]; can: { block: boolean; hold: boolean }; initialTab?: "block" | "hold"; onClose: () => void; onChanged?: () => void;
}) {
  const { L, locale } = useI18n();
  const dw = useDrawerWidth("sale-controls", 760, 520);
  const [tab, setTab] = useState<"block" | "hold">(can.block ? initialTab : "hold");
  const [rows, setRows] = useState<Row[]>([]), [loading, setLoading] = useState(false), [err, setErr] = useState(""), [msg, setMsg] = useState("");
  const [showDone, setShowDone] = useState(false), [busy, setBusy] = useState(false);
  // ฟอร์มระงับ
  const [allBranches, setAllBranches] = useState(true), [picked, setPicked] = useState<string[]>([]), [bq, setBq] = useState("");
  const [reason, setReason] = useState(""), [until, setUntil] = useState("");
  // ฟอร์มกันสต๊อก
  const [hp, setHp] = useState(products[0]?.id ?? ""), [hb, setHb] = useState(branches[0]?.id ?? ""), [qty, setQty] = useState("1");
  const brName = (b: { code: string; name: string; name_th: string | null } | null) => (b ? `${b.code} · ${locale === "th" ? b.name_th || b.name : b.name}` : L("ทุกสาขา", "All branches", "全部门店"));
  const who = (c: Row["creator"]) => (c ? c.nickname || [c.first_name, c.last_name].filter(Boolean).join(" ") : "—");
  const dt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const qs = new URLSearchParams({ kind: tab === "block" ? "blocks" : "holds" });
      if (products.length === 1) qs.set("product_id", products[0].id);
      const r = await fetch(`/api/admin/sale-controls?${qs}`, { cache: "no-store" }); const j = await r.json();
      if (!r.ok) throw Error(j.error); setRows(j.rows ?? []);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setLoading(false); }
  }, [tab, products]);
  useEffect(() => { void load(); setReason(""); setMsg(""); }, [load]);

  const post = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true); setErr(""); setMsg("");
    try {
      const r = await fetch("/api/admin/sale-controls", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setMsg(ok); await load(); onChanged?.();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const presets = tab === "block"
    ? [L("สินค้ามีปัญหา / รอเรียกคืน", "Product issue / recall", "商品问题/召回"), L("ราคายังไม่ถูกต้อง", "Price not confirmed", "价格未确认"), L("ยังไม่พร้อมขาย (รอเปิดตัว)", "Not launched yet", "未上市"), L("ขายเฉพาะออนไลน์", "Online only", "仅线上")]
    : [L("ลูกค้าจองไว้", "Reserved for a customer", "客户预订"), L("ของโชว์ / ตัวโชว์", "Display unit", "展示样品"), L("รอตรวจสภาพ (QC)", "Awaiting QC", "待质检"), L("กันไว้ให้ช่องทางออนไลน์", "Kept for online", "留给线上")];
  const visibleRows = rows.filter((r) => showDone || (tab === "block" ? r.active : r.status === "active"));
  const fb = useMemo(() => { const t = bq.trim().toLowerCase(); return branches.filter((b) => !t || `${b.code} ${b.name} ${b.name_th ?? ""}`.toLowerCase().includes(t)); }, [branches, bq]);
  const inp = "h-9 rounded-xl border border-line bg-surface px-3 text-[12.5px] outline-none focus:border-brand/50";

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="relative h-full bg-bg shadow-2xl flex flex-col" style={dw.style}>
        {dw.handle}
        <div className="px-5 py-3.5 bg-gradient-to-r from-brand to-[#2B3F7A] text-white flex items-center gap-3">
          <Ban size={18} />
          <div className="min-w-0 mr-auto"><p className="text-[15px] font-semibold">{L("ควบคุมการขาย", "Sales controls", "销售控制")}</p>
            <p className="text-[11.5px] text-white/75">{products.length ? L(`สินค้าที่เลือก ${formatInt(products.length)} รายการ`, `${formatInt(products.length)} product(s) selected`, `已选 ${formatInt(products.length)} 个商品`) : L("ดูรายการทั้งหมด", "All entries", "全部记录")}</p></div>
          {dw.maxButton}
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-white/15"><X size={17} /></button>
        </div>
        <div data-guide="prod-ctl-tabs" className="px-5 pt-3 flex gap-1 border-b border-line bg-surface">
          {can.block ? <button onClick={() => setTab("block")} className={`h-9 px-3 text-[12.5px] border-b-2 inline-flex items-center gap-1.5 ${tab === "block" ? "border-brand font-semibold" : "border-transparent text-muted"}`}><Ban size={14} />{L("ระงับขาย", "Block sales", "停售")}</button> : null}
          {can.hold ? <button data-guide="prod-ctl-tab-hold" onClick={() => setTab("hold")} className={`h-9 px-3 text-[12.5px] border-b-2 inline-flex items-center gap-1.5 ${tab === "hold" ? "border-brand font-semibold" : "border-transparent text-muted"}`}><PackageCheck size={14} />{L("กันสต๊อก", "Hold stock", "锁定库存")}</button> : null}
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {products.length ? (
            <section data-guide="prod-ctl-form" className="card p-4 space-y-3">
              {tab === "block" ? <>
                <p className="text-[12.5px] text-muted">{L("หน้าร้านจะใส่สินค้าเหล่านี้ลงตะกร้าไม่ได้ และเซิร์ฟเวอร์ปฏิเสธบิลที่มีสินค้านี้ (รวมของแถม — ระบบเปลี่ยนเป็นของแถมสำรองให้)", "Stores can't add these to a cart and the server rejects bills containing them (gifts switch to an alternative)", "门店无法加入购物车，服务器也会拒绝")}</p>
                <div className="flex flex-wrap gap-1">{products.slice(0, 8).map((p) => <span key={p.id} className="text-[11px] px-2 py-0.5 rounded-full bg-surface2 font-mono" translate="no">{p.sku}</span>)}{products.length > 8 ? <span className="text-[11px] text-muted">+{formatInt(products.length - 8)}</span> : null}</div>
                <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 text-[12px]">
                  <button onClick={() => setAllBranches(true)} className={`h-8 px-3 rounded-[10px] ${allBranches ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L("ทุกสาขา", "All branches", "全部门店")}</button>
                  <button onClick={() => setAllBranches(false)} className={`h-8 px-3 rounded-[10px] ${!allBranches ? "bg-surface shadow-sm font-semibold" : "text-muted"}`}>{L("เลือกสาขา", "Pick branches", "选择门店")}{picked.length ? ` (${picked.length})` : ""}</button>
                </div>
                {!allBranches ? <div className="rounded-xl border border-line">
                  <div className="relative border-b border-line"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={bq} onChange={(e) => setBq(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branches", "搜索门店")} className="w-full h-8 pl-8 pr-2 bg-transparent text-[12px] outline-none" /></div>
                  <div className="max-h-48 overflow-auto p-1">{fb.map((b) => <label key={b.id} className="flex items-center gap-2 px-2 py-1 text-[12px] hover:bg-surface2 rounded-md"><input type="checkbox" className="accent-[#132436]" checked={picked.includes(b.id)} onChange={(e) => setPicked((x) => (e.target.checked ? [...x, b.id] : x.filter((y) => y !== b.id)))} />{brName(b)}</label>)}</div>
                </div> : null}
                <div className="grid sm:grid-cols-[1fr_200px] gap-2">
                  <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("เหตุผล (บันทึกในประวัติ · หน้าร้านเห็น)", "Reason (logged · shown in store)", "原因")} className={inp} />
                  <label className="text-[11px] text-muted">{L("ถึงวันที่ (ไม่ใส่ = จนกว่าจะยกเลิก)", "Until (empty = until lifted)", "截止")}<input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} className={`${inp} w-full`} /></label>
                </div>
                <div className="flex flex-wrap gap-1">{presets.map((p) => <button key={p} onClick={() => setReason(p)} className="h-6 px-2 rounded-full border border-line text-[11px] text-muted hover:text-ink">{p}</button>)}</div>
                <button data-guide="prod-ctl-block-submit" disabled={busy || reason.trim().length < 3 || (!allBranches && !picked.length)} onClick={() => void post({ action: "block_create", product_ids: products.map((p) => p.id), branch_ids: allBranches ? [] : picked, reason, ends_at: until ? new Date(until).toISOString() : null }, L("ระงับขายแล้ว", "Sales blocked", "已停售"))}
                  className="h-9 px-4 rounded-xl bg-danger text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy ? <Loader2 size={14} className="animate-spin" /> : <Ban size={14} />}
                  {L(`ระงับขาย ${formatInt(products.length)} รายการ · ${allBranches ? "ทุกสาขา" : `${picked.length} สาขา`}`, `Block ${formatInt(products.length)} item(s) · ${allBranches ? "all branches" : `${picked.length} branch(es)`}`, `停售 ${formatInt(products.length)} 项`)}</button>
              </> : <>
                <p className="text-[12.5px] text-muted">{L("ยอดที่กันจะหักออกจาก \"ขายได้\" ทันที (ของยังอยู่ในคลัง) · ปล่อยเองหรือหมดอายุตามเวลาที่ตั้ง", "Held qty is removed from sellable stock immediately (still on hand) · release manually or on expiry", "锁定数量立即从可售中扣除")}</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  <select value={hp} onChange={(e) => setHp(e.target.value)} className={inp}>{products.map((p) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select>
                  <select value={hb} onChange={(e) => setHb(e.target.value)} className={inp}>{branches.map((b) => <option key={b.id} value={b.id}>{brName(b)}</option>)}</select>
                  <input value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder={L("จำนวน", "Qty", "数量")} className={inp} />
                  <label className="text-[11px] text-muted">{L("หมดอายุ (ไม่ใส่ = จนกว่าจะปล่อย)", "Expires (empty = until released)", "到期")}<input type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} className={`${inp} w-full`} /></label>
                </div>
                <input data-guide="prod-ctl-hold-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("เหตุผล เช่น ชื่อลูกค้าที่จอง / เลขออเดอร์", "Reason e.g. customer name / order no.", "原因")} className={`${inp} w-full`} />
                <div className="flex flex-wrap gap-1">{presets.map((p) => <button key={p} onClick={() => setReason(p)} className="h-6 px-2 rounded-full border border-line text-[11px] text-muted hover:text-ink">{p}</button>)}</div>
                <button disabled={busy || !hp || !hb || !(Number(qty) > 0) || reason.trim().length < 3} onClick={() => void post({ action: "hold_create", product_id: hp, branch_id: hb, qty: Number(qty), reason, expires_at: until ? new Date(until).toISOString() : null }, L("กันสต๊อกแล้ว", "Stock held", "已锁定"))}
                  className="h-9 px-4 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">{busy ? <Loader2 size={14} className="animate-spin" /> : <PackageCheck size={14} />}{L(`กัน ${qty || 0} ชิ้น`, `Hold ${qty || 0}`, `锁定 ${qty || 0}`)}</button>
              </>}
              {msg ? <p className="text-[12px] text-ok">{msg}</p> : null}
            </section>
          ) : <p className="text-[12px] text-muted">{L("เลือกสินค้าในตาราง (ลากคลุมแถว) แล้วเปิดแผงนี้เพื่อระงับขายหรือกันสต๊อก — ด้านล่างคือรายการที่มีผลอยู่", "Select products in the grid, then open this panel to block or hold — active entries are listed below", "先在表格中选择商品")}</p>}
          {err ? <p className="text-[12px] text-danger">{err}</p> : null}

          <section data-guide="prod-ctl-list" className="card overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line">
              <p className="text-[13px] font-semibold mr-auto">{tab === "block" ? L("รายการระงับขาย", "Sales blocks", "停售记录") : L("รายการกันสต๊อก", "Stock holds", "锁定记录")}</p>
              {loading ? <Loader2 size={13} className="animate-spin text-muted" /> : null}
              <label className="text-[11.5px] text-muted inline-flex items-center gap-1"><input type="checkbox" className="accent-[#132436]" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />{L("แสดงที่จบแล้ว", "Show ended", "显示已结束")}</label>
            </div>
            <div className="divide-y divide-line/70">
              {visibleRows.map((r) => { const live = tab === "block" ? r.active : r.status === "active"; return (
                <div key={r.id} className={`px-4 py-2.5 text-[12px] flex items-start gap-3 ${live ? "" : "opacity-55"}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate" translate="no">{r.products?.sku} · {r.products?.name_th}</p>
                    <p className="text-muted">{brName(r.branches)}{tab === "hold" ? ` · ${L("กัน", "held", "锁定")} ${formatInt(Number(r.qty))} ${L("ชิ้น", "pcs", "件")}` : ""} · {r.reason}</p>
                    <p className="text-[11px] text-muted">{who(r.creator)} · {dt(r.created_at)}{(r.ends_at || r.expires_at) ? ` → ${dt(r.ends_at || r.expires_at)}` : ""}{!live ? ` · ${r.status === "expired" ? L("หมดอายุ", "expired", "已过期") : L("ยกเลิกแล้ว", "lifted", "已解除")} ${dt(r.released_at)}${r.release_note ? ` (${r.release_note})` : ""}` : ""}</p>
                  </div>
                  {live ? <button disabled={busy} onClick={() => void post(tab === "block" ? { action: "block_release", id: r.id } : { action: "hold_release", id: r.id }, tab === "block" ? L("ยกเลิกการระงับแล้ว", "Block lifted", "已解除") : L("ปล่อยสต๊อกแล้ว", "Hold released", "已释放"))}
                    className="h-7 px-2.5 rounded-lg border border-line text-[11.5px] inline-flex items-center gap-1 hover:border-ink/40"><Unlock size={12} />{tab === "block" ? L("ยกเลิกระงับ", "Lift", "解除") : L("ปล่อย", "Release", "释放")}</button> : null}
                </div>); })}
              {!visibleRows.length && !loading ? <p className="px-4 py-6 text-center text-[12px] text-muted">{L("ไม่มีรายการ", "Nothing here", "无记录")}</p> : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
