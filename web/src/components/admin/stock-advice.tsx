"use client";
// =====================================================================
// สต๊อก › คำแนะนำ & แจ้งเตือน
//   ① เติมของ: ขายได้อีกไม่ถึง N วัน (จากยอดขายเฉลี่ย 30 วัน) → แนะนำจำนวน + สาขาต้นทางที่เหลือเกิน → ปุ่มสร้างใบขอโอน
//   ② ของค้าง: อายุ ≥ N วัน และขายช้า → แนะนำโอนไปสาขาที่ขายดีกว่า (หรือทำโปรถ้าค้างทุกสาขา)
//   ③ ความผิดปกติ: SN ไม่เท่ายอด · ยอดติดลบ · ปรับยอดไม่ระบุที่มา → ปุ่มสร้างใบนับเจาะจุด / สร้างงานให้ผู้รับผิดชอบ
// =====================================================================
import { useEffect, useState } from "react";
import { Loader2, Truck, PackagePlus, Hourglass, ShieldAlert, ClipboardList, ListTodo, Download, Tag, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatInt } from "@/lib/money";
import { downloadExcel, stampFilename } from "@/lib/export";
import { SkuImage } from "@/components/sku-image";
import type { ProductRef } from "@/components/admin/stock-ui";
import type { TraceTarget } from "@/components/admin/stock-trace-drawer";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type B = { id: string; code: string; name: string };
type Prod = { product_id: string; sku: string; name: string; image_url: string | null };
type Reorder = Prod & { to: B; avail: number; per_day: number; cover_days: number | null; need: number; from: (B & { surplus: number }) | null; qty: number };
type Aged = Prod & { from: B; on_hand: number; oldest_days: number | null; per_day_here: number; to: (B & { per_day: number }) | null; qty: number };
type Advice = { reorder: Reorder[]; aged: Aged[]; anomalies: { sn_mismatch: (Prod & { branch: B; on_hand: number; serials: number })[]; negative: (Prod & { branch: B; on_hand: number })[]; unknown: (Prod & { branch: B; qty_delta: number; qty_after: number; at: string })[] } };

export function StockAdvice({ branch, product, tick, onTrace }: { branch: string; product: ProductRef | null; tick: number; onTrace: (t: TraceTarget) => void }) {
  const { L, locale } = useI18n();
  const [cover, setCover] = useState(7), [target, setTarget] = useState(30), [age, setAge] = useState(90);
  const [raw, setD] = useState<Advice | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [working, setWorking] = useState<string | null>(null);
  useEffect(() => {
    let alive = true; setBusy(true); setErr("");
    void fetch(`/api/admin/stock-report?kind=advice&cover=${cover}&target=${target}&age=${age}${branch ? `&branch=${branch}` : ""}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setD(j); }).catch((e) => alive && setErr(String(e instanceof Error ? e.message : e))).finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [branch, cover, target, age, tick]);

  const reqUrl = (to: string, from: string | null, product: string, qty: number) => `/admin/transfers?request=1&to=${to}${from ? `&from=${from}` : ""}&product=${product}&qty=${Math.max(1, Math.round(qty))}`;
  const run = async (id: string, fn: () => Promise<string>) => { setWorking(id); setMsg(null); try { setMsg({ ok: true, t: await fn() }); } catch (e) { setMsg({ ok: false, t: e instanceof Error ? e.message : String(e) }); } finally { setWorking(null); } };
  const openCount = (branchId: string, ids: string[], note: string) => run(`count:${branchId}:${ids.join(",")}`, async () => {
    const r = await fetch("/api/pos/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", branch_id: branchId, scope_type: "products", scope: { product_ids: ids }, mode: "cutoff", blind: true, note }) });
    const j = await r.json(); if (!r.ok) throw Error(j.error);
    return L(`สร้างใบนับ ${j.count_no ?? ""} แล้ว — ไปนับที่หน้าร้าน › นับสต๊อก`, `Count ${j.count_no ?? ""} created — count it in POS › Stock count`, `已创建盘点单`);
  });
  const makeTask = (branchId: string, title: string, description: string, priority = "high") => run(`task:${branchId}:${title}`, async () => {
    const r = await fetch("/api/admin/stock-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "task", branch_id: branchId, title, description, priority }) });
    const j = await r.json(); if (!r.ok) throw Error(j.error);
    return L("สร้างงานแล้ว — ดู/มอบหมายต่อได้ที่ งานของฉัน", "Task created — see/assign it in My work", "已创建任务");
  });
  const card = "rounded-2xl border border-line bg-surface";
  const num = (v: number, set: (n: number) => void, min: number, max: number) => <input type="number" min={min} max={max} value={v} onChange={(e) => set(Math.max(min, Math.min(max, Number(e.target.value) || min)))} className="h-8 w-16 rounded-lg border border-line bg-surface px-2 text-[12.5px] tnum" />;
  const prodCell = (p: Prod) => (
    <button onClick={() => onTrace({ kind: "product", id: p.product_id, label: p.sku })} className="flex items-center gap-2 min-w-0 text-left hover:text-brand">
      <span className="h-8 w-8 rounded-md overflow-hidden bg-surface2 shrink-0"><SkuImage sku={p.sku} src={p.image_url} className="h-full w-full" iconSize={12} /></span>
      <span className="min-w-0"><span className="block truncate text-[12.5px]" translate="no">{p.name}</span><span className="block text-[10.5px] font-mono text-muted truncate">{p.sku}</span></span></button>);
  const brBtn = (b: B) => <button onClick={() => onTrace({ kind: "branch", id: b.id, label: b.code })} className="font-semibold hover:text-brand" title={b.name}>{b.code}</button>;
  const btn = "h-8 px-2.5 rounded-lg text-[11.5px] inline-flex items-center gap-1 whitespace-nowrap";
  const xls = (name: string, cols: { key: string; label: string; map?: (r: never) => unknown }[], rows: unknown[]) => downloadExcel(stampFilename(name), cols as never, rows as never);
  const empty = (t: string) => <p className="px-4 py-6 text-center text-[12.5px] text-muted inline-flex w-full justify-center items-center gap-1.5"><CheckCircle2 size={14} className="text-ok" />{t}</p>;

  if (err) return <p className="text-sm text-danger">{err}</p>;
  const mine = <T extends Prod>(x: T[]) => (product ? x.filter((r) => r.product_id === product.id) : x); // กำลังตามสินค้าเดียวจากแท็บอื่น
  const d = raw && { reorder: mine(raw.reorder), aged: mine(raw.aged), anomalies: { sn_mismatch: mine(raw.anomalies.sn_mismatch), negative: mine(raw.anomalies.negative), unknown: mine(raw.anomalies.unknown) } };
  if (!d) return <div className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></div>;
  const a = d.anomalies;
  const xlsRestock = () => xls("stock-restock", [{ key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "to", label: L("สาขา", "Branch", "门店"), map: ((r: Reorder) => r.to.code) as never }, { key: "avail", label: L("พร้อมขาย", "Available", "可售") }, { key: "per_day", label: L("ขาย/วัน", "Per day", "日销") }, { key: "cover_days", label: L("พอขาย (วัน)", "Cover (days)", "可售天数") }, { key: "need", label: L("ควรเติม", "Need", "需补") }, { key: "from", label: L("ต้นทางแนะนำ", "Suggested source", "建议来源"), map: ((r: Reorder) => r.from?.code ?? "") as never }, { key: "qty", label: L("จำนวนแนะนำ", "Suggested qty", "建议数量") }], d.reorder);
  const xlsAged = () => xls("stock-aged", [{ key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") }, { key: "from", label: L("สาขา", "Branch", "门店"), map: ((r: Aged) => r.from.code) as never }, { key: "on_hand", label: L("คงเหลือ", "On hand", "在库") }, { key: "oldest_days", label: L("อายุ (วัน)", "Age (days)", "库龄") }, { key: "per_day_here", label: L("ขาย/วัน ที่นี่", "Per day here", "本店日销") }, { key: "to", label: L("แนะนำโอนไป", "Move to", "建议调往"), map: ((r: Aged) => r.to?.code ?? "") as never }, { key: "qty", label: L("จำนวน", "Qty", "数量") }], d.aged);
  return (
    <div className="space-y-4">
      <div data-guide="stock-advice-rules" className={`${card} px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]`}>
        <span className="font-semibold">{L("เกณฑ์", "Rules", "规则")}</span>
        <label className="inline-flex items-center gap-1.5">{L("แจ้งเติมเมื่อขายได้อีกไม่ถึง", "Restock when cover <", "补货阈值")} {num(cover, setCover, 1, 60)} {L("วัน", "days", "天")}</label>
        <label className="inline-flex items-center gap-1.5">{L("เติมให้พอขาย", "Refill to", "补至")} {num(target, setTarget, 7, 120)} {L("วัน", "days", "天")}</label>
        <label className="inline-flex items-center gap-1.5">{L("ถือว่าค้างเมื่ออยู่เกิน", "Aged after", "滞留阈值")} {num(age, setAge, 14, 720)} {L("วัน", "days", "天")}</label>
        {busy ? <Loader2 size={14} className="animate-spin text-muted" /> : null}
        <span className="text-[11.5px] text-muted ml-auto">{L("ยอดขายเฉลี่ยคิดจาก 30 วันล่าสุด (ขาย − คืน)", "Velocity = last 30 days (sales − returns)", "按近30天销量")}</span>
      </div>
      {msg ? <p className={`rounded-xl px-3 py-2 text-[12.5px] ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/[0.08] text-danger"}`}>{msg.ok ? "✓ " : "⚠ "}{msg.t}</p> : null}

      {/* ① เติมของ */}
      <section data-guide="stock-advice-restock" className={`${card} overflow-hidden`}>
        <div className="px-4 py-2.5 border-b border-line flex items-center gap-2"><PackagePlus size={16} className="text-brand" />
          <p className="text-[14px] font-semibold mr-auto">{L(`แนะนำเติมของ — ขายได้อีกไม่ถึง ${cover} วัน (${d.reorder.length})`, `Restock — under ${cover} days of cover (${d.reorder.length})`, `建议补货（${d.reorder.length}）`)}</p>
          <button disabled={!d.reorder.length} onClick={xlsRestock} className={`${btn} border border-line disabled:opacity-40`}><Download size={12} />Excel</button>
          <OpenInSheetButton size="xs" from={xlsRestock} disabled={!d.reorder.length} title={L("ควรเติมสต๊อก", "Restock suggestions", "补货建议")} /></div>
        {d.reorder.length ? <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-[12.5px]">
          <thead className="bg-surface2/70 text-[11px] text-muted"><tr>{[L("สินค้า", "Product", "商品"), L("สาขา", "Branch", "门店"), L("พร้อมขาย", "Avail.", "可售"), L("ขาย/วัน", "Per day", "日销"), L("พอขายอีก", "Cover", "可售"), L("ควรเติม", "Need", "需补"), L("ดึงจาก", "From", "来源"), ""].map((h, i) => <th key={i} className={`px-3 py-2 font-semibold ${i >= 2 && i <= 5 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line/60">{d.reorder.map((r, i) => (
            <tr key={i}><td className="px-3 py-2 max-w-[260px]">{prodCell(r)}</td><td className="px-3 py-2">{brBtn(r.to)}</td><td className="px-3 py-2 text-right tnum">{formatInt(r.avail)}</td><td className="px-3 py-2 text-right tnum">{r.per_day}</td>
              <td className="px-3 py-2 text-right"><span className={`px-1.5 py-0.5 rounded-full text-[11px] tnum ${(r.cover_days ?? 0) < 3 ? "bg-danger/[0.12] text-danger" : "bg-warn/15 text-warn"}`}>{r.cover_days != null ? L(`${r.cover_days} วัน`, `${r.cover_days} d`, `${r.cover_days}天`) : "—"}</span></td>
              <td className="px-3 py-2 text-right tnum font-semibold">{formatInt(r.need)}</td>
              <td className="px-3 py-2">{r.from ? <span>{brBtn(r.from)} <span className="text-[11px] text-muted">{L(`เหลือเกิน ${formatInt(r.from.surplus)}`, `surplus ${formatInt(r.from.surplus)}`, `富余 ${formatInt(r.from.surplus)}`)}</span></span> : <span className="text-[11.5px] text-warn">{L("ไม่มีสาขาที่เหลือพอ — ต้องสั่งเข้า", "No branch has surplus — order in", "无富余，需采购")}</span>}</td>
              <td className="px-3 py-2 text-right">{r.from ? <a href={reqUrl(r.to.id, r.from.id, r.product_id, r.qty)} className={`${btn} bg-brand text-white`}><Truck size={12} />{L(`ขอโอน ${formatInt(r.qty)}`, `Request ${formatInt(r.qty)}`, `申请 ${formatInt(r.qty)}`)}</a>
                : <button disabled={!!working} onClick={() => makeTask(r.to.id, L(`สั่งเข้า ${r.sku} ${formatInt(r.need)} ชิ้น (${r.to.code})`, `Order in ${r.sku} ×${r.need} (${r.to.code})`, `采购 ${r.sku}`), L(`ขายได้อีก ${r.cover_days} วัน · ขาย ${r.per_day}/วัน · พร้อมขาย ${r.avail} · ไม่มีสาขาที่เหลือพอให้โอน`, `${r.cover_days} days of cover, no branch surplus`, `${r.cover_days} days of cover, no branch surplus`))} className={`${btn} border border-line`}><ListTodo size={12} />{L("สร้างงานสั่งเข้า", "Create order task", "创建采购任务")}</button>}</td></tr>))}</tbody></table></div>
          : empty(L(`ไม่มีสินค้าที่ใกล้หมดภายใน ${cover} วัน`, `Nothing runs out within ${cover} days`, `无即将缺货`))}
      </section>

      {/* ② ของค้าง */}
      <section data-guide="stock-advice-aged" className={`${card} overflow-hidden`}>
        <div className="px-4 py-2.5 border-b border-line flex items-center gap-2"><Hourglass size={16} className="text-warn" />
          <p className="text-[14px] font-semibold mr-auto">{L(`ของค้าง — อยู่เกิน ${age} วันและขายช้า (${d.aged.length})`, `Aged stock — over ${age} days, slow (${d.aged.length})`, `滞留库存（${d.aged.length}）`)}</p>
          <button disabled={!d.aged.length} onClick={xlsAged} className={`${btn} border border-line disabled:opacity-40`}><Download size={12} />Excel</button>
          <OpenInSheetButton size="xs" from={xlsAged} disabled={!d.aged.length} title={L("สต๊อกค้างนาน", "Aged stock", "滞销库存")} /></div>
        {d.aged.length ? <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-[12.5px]">
          <thead className="bg-surface2/70 text-[11px] text-muted"><tr>{[L("สินค้า", "Product", "商品"), L("อยู่ที่", "At", "所在"), L("คงเหลือ", "On hand", "在库"), L("อายุ", "Age", "库龄"), L("ขาย/วัน ที่นี่", "Per day here", "本店日销"), L("แนะนำ", "Suggestion", "建议"), ""].map((h, i) => <th key={i} className={`px-3 py-2 font-semibold ${i >= 2 && i <= 4 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line/60">{d.aged.map((r, i) => (
            <tr key={i}><td className="px-3 py-2 max-w-[260px]">{prodCell(r)}</td><td className="px-3 py-2">{brBtn(r.from)}</td><td className="px-3 py-2 text-right tnum">{formatInt(r.on_hand)}</td>
              <td className="px-3 py-2 text-right"><span className="px-1.5 py-0.5 rounded-full text-[11px] tnum bg-warn/15 text-warn">{L(`${r.oldest_days} วัน`, `${r.oldest_days} d`, `${r.oldest_days}天`)}</span></td><td className="px-3 py-2 text-right tnum">{r.per_day_here}</td>
              <td className="px-3 py-2">{r.to ? <span>{L("โอนไป", "Move to", "调往")} {brBtn(r.to)} <span className="text-[11px] text-muted">{L(`ขายที่นั่น ${r.to.per_day}/วัน`, `sells ${r.to.per_day}/day there`, `日销 ${r.to.per_day}`)}</span></span> : <span className="text-[11.5px] text-muted">{L("ค้างทุกสาขา — พิจารณาทำโปร/ลดราคา", "Slow everywhere — consider a promotion", "各店都滞销，考虑促销")}</span>}</td>
              <td className="px-3 py-2 text-right">{r.to ? <a href={reqUrl(r.to.id, r.from.id, r.product_id, r.qty)} className={`${btn} bg-brand text-white`}><Truck size={12} />{L(`ขอโอน ${formatInt(r.qty)}`, `Request ${formatInt(r.qty)}`, `申请 ${formatInt(r.qty)}`)}</a>
                : <a href={`/admin/campaigns?promo_of=${encodeURIComponent(r.sku)}`} className={`${btn} border border-line`}><Tag size={12} />{L("ดู/ตั้งโปร", "Promotions", "促销")}</a>}</td></tr>))}</tbody></table></div>
          : empty(L(`ไม่มีของค้างเกิน ${age} วัน`, `No stock older than ${age} days`, `无滞留`))}
      </section>

      {/* ③ ความผิดปกติ */}
      <section data-guide="stock-advice-anomaly" className={`${card} overflow-hidden`}>
        <div className="px-4 py-2.5 border-b border-line flex items-center gap-2"><ShieldAlert size={16} className="text-danger" />
          <p className="text-[14px] font-semibold mr-auto">{L(`ความผิดปกติที่ต้องตรวจ (${a.sn_mismatch.length + a.negative.length + a.unknown.length})`, `Anomalies to check (${a.sn_mismatch.length + a.negative.length + a.unknown.length})`, `异常（${a.sn_mismatch.length + a.negative.length + a.unknown.length}）`)}</p></div>
        <div className="divide-y divide-line/60">
          {a.sn_mismatch.map((r, i) => (
            <div key={`s${i}`} className="px-4 py-2.5 flex flex-wrap items-center gap-3 text-[12.5px]">
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-warn/15 text-warn">{L("SN ไม่เท่ายอด", "Serial ≠ on hand", "SN≠库存")}</span>
              <span className="max-w-[260px]">{prodCell(r)}</span>{brBtn(r.branch)}
              <span className="text-muted">{L(`ยอดคงเหลือ ${formatInt(r.on_hand)} · SN ในคลัง ${formatInt(r.serials)}`, `on hand ${formatInt(r.on_hand)} · serials ${formatInt(r.serials)}`, `库存 ${r.on_hand} · SN ${r.serials}`)}</span>
              <span className="ml-auto flex gap-1.5">
                <button disabled={!!working} onClick={() => openCount(r.branch.id, [r.product_id], L(`นับเจาะจุด: SN ไม่เท่ายอด (${r.sku})`, `Spot count: serial mismatch`, `抽盘`))} className={`${btn} bg-brand text-white disabled:opacity-50`}>{working === `count:${r.branch.id}:${r.product_id}` ? <Loader2 size={12} className="animate-spin" /> : <ClipboardList size={12} />}{L("สร้างใบนับ", "Spot count", "抽盘")}</button>
                <button disabled={!!working} onClick={() => makeTask(r.branch.id, L(`ตรวจ SN ${r.sku} ที่ ${r.branch.code}`, `Check serials ${r.sku} at ${r.branch.code}`, `检查SN`), L(`ยอดคงเหลือ ${r.on_hand} แต่มี SN ในคลัง ${r.serials} ตัว — ตรวจของจริง/ปรับยอดจาก OW`, `On hand ${r.on_hand} vs ${r.serials} serials`, `On hand ${r.on_hand} vs ${r.serials} serials`))} className={`${btn} border border-line`}><ListTodo size={12} />{L("สร้างงาน", "Task", "任务")}</button></span>
            </div>))}
          {a.negative.map((r, i) => (
            <div key={`n${i}`} className="px-4 py-2.5 flex flex-wrap items-center gap-3 text-[12.5px]">
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-danger/[0.12] text-danger">{L("ยอดติดลบ", "Negative", "负库存")}</span>
              <span className="max-w-[260px]">{prodCell(r)}</span>{brBtn(r.branch)}<span className="text-danger tnum font-semibold">{formatInt(r.on_hand)}</span>
              <span className="ml-auto flex gap-1.5">
                <button disabled={!!working} onClick={() => openCount(r.branch.id, [r.product_id], L(`นับเจาะจุด: ยอดติดลบ (${r.sku})`, `Spot count: negative`, `抽盘`))} className={`${btn} bg-brand text-white`}><ClipboardList size={12} />{L("สร้างใบนับ", "Spot count", "抽盘")}</button>
                <button disabled={!!working} onClick={() => makeTask(r.branch.id, L(`ยอดติดลบ ${r.sku} ที่ ${r.branch.code}`, `Negative stock ${r.sku}`, `负库存`), L(`ยอดคงเหลือ ${r.on_hand} — ตรวจบิล/ใบโอนที่ตัดเกิน`, `On hand ${r.on_hand}`, `On hand ${r.on_hand}`), "urgent")} className={`${btn} border border-line`}><ListTodo size={12} />{L("สร้างงาน", "Task", "任务")}</button></span>
            </div>))}
          {a.unknown.map((r, i) => (
            <div key={`u${i}`} className="px-4 py-2.5 flex flex-wrap items-center gap-3 text-[12.5px]">
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#B5843A] text-white">{L("ปรับยอดไม่ระบุที่มา", "Unexplained adjust", "无来源调整")}</span>
              <span className="max-w-[260px]">{prodCell(r)}</span>{brBtn(r.branch)}
              <span className="text-muted tnum">{r.qty_delta > 0 ? "+" : ""}{formatInt(r.qty_delta)} → {formatInt(r.qty_after)} · {new Date(r.at).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              <button disabled={!!working} onClick={() => makeTask(r.branch.id, L(`หาที่มาการปรับยอด ${r.sku} (${r.branch.code})`, `Explain adjustment ${r.sku}`, `查明调整来源`), L(`ยอดเปลี่ยน ${r.qty_delta} เมื่อ ${r.at} โดยไม่มีเอกสาร — ตรวจว่าเกิดจากอะไร`, `Changed ${r.qty_delta} at ${r.at} without a document`, `Changed ${r.qty_delta} at ${r.at} without a document`))} className={`${btn} border border-line ml-auto`}><ListTodo size={12} />{L("สร้างงาน", "Task", "任务")}</button>
            </div>))}
          {!a.sn_mismatch.length && !a.negative.length && !a.unknown.length ? empty(L("ไม่พบความผิดปกติ — SN ตรงยอด · ไม่มียอดติดลบ · ทุกการเปลี่ยนยอดมีที่มา", "No anomalies found", "未发现异常")) : null}
        </div>
      </section>
    </div>
  );
}
