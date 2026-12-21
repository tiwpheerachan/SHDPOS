"use client";
// =====================================================================
// เช็ก SN กับคลังกลาง (OneWarehouse) ตอนสแกนที่หน้าร้าน + ขอโอนเข้าสาขา
//   owSerialGate(branch, sku, sn) → "ok" ขายได้ · "blocked" ขายไม่ได้ (เปิดหน้าต่างบอกเหตุ/ปุ่มขอโอน) · "skip" ไม่ได้เช็ก (ใช้การตรวจของ POS เดิม)
//   OwSerialDialogHost วางครั้งเดียวในหน้าขาย · OwSnRequests = รายการคำขอโอนจาก SN + ติดตามสถานะ (หน้าโอนย้าย)
// =====================================================================
import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import Link from "next/link";
import { X, PackageSearch, Truck, CheckCircle2, AlertTriangle, Loader2, ScanLine, RefreshCw, RotateCcw, Ban, Clock, ArrowRight, Warehouse } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";

type Found = { sku: string; warehouseId: string; warehouseName?: string | null; status?: string | null; source?: "ow" | "jst" } | null;
type Check = { ok: boolean; code: string | null; message: string | null; found: Found; serialNo: string; sku: string; jstChecked?: boolean };
type Verdict = { mode: "checked"; result: Check; toWarehouseId: string | null; canRequest: boolean } | { mode: "skipped"; reason: string; message?: string };
type Req = { id: string; sku: string; serial_no: string; from_warehouse_id: string; from_warehouse_name: string | null; priority: "normal" | "urgent"; note: string | null; order_no: string | null; status: string; approvers: unknown; last_error: string | null; created_at: string; created_by_name?: string | null };
type Open = { branchId: string; sku: string; sn: string; productId?: string | null; check: Check; canRequest: boolean; resolve: () => void };

const useOwSn = create<{ open: Open | null; set: (o: Open | null) => void }>((set) => ({ open: null, set: (open) => set({ open }) }));

/** ถาม OW ก่อนใส่ SN ลงบิล — ไม่ผ่าน = เปิดหน้าต่างและรอผู้ใช้ปิด */
export async function owSerialGate(branchId: string, sku: string, sn: string, productId?: string | null): Promise<"ok" | "blocked" | "skip"> {
  let v: Verdict;
  try {
    const r = await fetch(`/api/pos/ow-serial-check?branch=${encodeURIComponent(branchId)}&sku=${encodeURIComponent(sku)}&sn=${encodeURIComponent(sn)}`, { cache: "no-store" });
    if (!r.ok) return "skip";
    v = (await r.json()) as Verdict;
  } catch { return "skip"; }
  if (v.mode !== "checked") return "skip";
  if (v.result.ok) return "ok";
  await new Promise<void>((resolve) => useOwSn.getState().set({ branchId, sku, sn, productId, check: v.result, canRequest: v.canRequest, resolve }));
  return "blocked";
}

const GUIDE: Record<string, [string, string, string]> = {
  serial_bad_format: ["รูปแบบ SN ไม่ถูกต้อง — อาจยิงผิดบาร์โค้ด ลองสแกนใหม่ที่ป้าย SN", "Invalid SN format — you may have scanned the wrong barcode; rescan the SN label", "SN 格式不正确 — 可能扫错条码，请重新扫描 SN 标签"],
  serial_wrong_warehouse: ["เครื่องนี้อยู่คลังอื่น — ขอโอนเข้าสาขาก่อนจึงจะขายได้", "This unit is at another location — request a transfer before selling", "此机器在其他仓库 — 需先申请调货才能销售"],
  serial_unknown: ["ไม่พบ SN นี้ทั้งในคลังกลางและ JST — ตรวจการสแกน ถ้าถูกแล้วให้แจ้งทีมคลัง", "SN not found in OneWarehouse or JST — check the scan; if correct, tell the warehouse team", "中央仓与 JST 均无此 SN — 请检查扫描，若正确请通知仓库"],
  serial_not_in_ow: ["SN อยู่คลังสาขาใน JST แต่คลังกลางยังไม่ซิงก์ — แจ้งทีมคลังให้ซิงก์ก่อนขาย", "In JST at your branch but not synced to OneWarehouse — ask the warehouse team to sync first", "JST 显示在本店但中央仓未同步 — 请仓库先同步"],
  serial_wrong_sku: ["SN นี้เป็นของสินค้าอื่น — เลือกสินค้าให้ตรงกับเครื่อง", "This SN belongs to another product — pick the matching product", "此 SN 属于其他商品 — 请选择正确商品"],
  serial_not_in_stock: ["ขายไม่ได้ — ขายไปแล้ว / กำลังโอน / สูญหาย", "Can't sell — sold, in transit or lost", "不可销售 — 已售/调拨中/丢失"],
  serial_not_sellable: ["ขายไม่ได้ — เป็นสินค้ารับคืนหรือชำรุด", "Can't sell — returned or damaged unit", "不可销售 — 退货或损坏"],
  serial_on_other_sale: ["ขายไม่ได้ — SN นี้อยู่ในบิลอื่นแล้ว", "Can't sell — this SN is already on another bill", "不可销售 — 此 SN 已在其他单据中"],
};
const STATUS: Record<string, [string, string, string]> = {
  sending: ["กำลังส่ง", "Sending", "发送中"], failed: ["ส่งไม่สำเร็จ", "Failed", "失败"], draft: ["รอคลังต้นทางส่งเข้าอนุมัติ", "Waiting for source to submit", "待源仓提交"],
  submitted: ["รออนุมัติ", "Awaiting approval", "待审批"], reviewed: ["อนุมัติแล้ว", "Approved", "已批准"], picklist_created: ["กำลังหยิบของ", "Picking", "拣货中"],
  shipped: ["สแกนส่งแล้ว", "Shipped", "已发货"], in_transit: ["กำลังขนส่ง", "In transit", "运输中"], dispatch_partial: ["ส่งได้บางส่วน", "Partly dispatched", "部分发出"],
  closed: ["สาขารับแล้ว ขายได้", "Received — ready to sell", "已收货可销售"], cancelled: ["ยกเลิกแล้ว", "Cancelled", "已取消"], rejected: ["ไม่อนุมัติ", "Rejected", "已驳回"],
};
const FLOW = ["draft", "submitted", "reviewed", "picklist_created", "shipped", "in_transit", "closed"];

export function OwSerialDialogHost() {
  const { L } = useI18n();
  const { open, set } = useOwSn();
  const { employee } = useSession();
  const [priority, setPriority] = useState<"urgent" | "normal">("urgent"), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState<Req | null>(null);
  useEffect(() => { if (open) { setPriority("urgent"); setNote(L("ลูกค้ารอที่สาขา", "Customer waiting at the branch", "客户在门店等待")); setErr(""); setDone(null); } }, [open?.sn]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => { open?.resolve(); set(null); }, [open, set]);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && close(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open, close]);
  if (!open) return null;
  const c = open.check, g = c.code ? GUIDE[c.code] : null;
  const allowed = !!employee && can(employee, "transfer.request_sn");
  const request = async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/pos/ow-sn-transfers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", branch: open.branchId, sku: open.sku, sn: open.sn, product_id: open.productId ?? null, from_warehouse_id: c.found?.warehouseId, from_warehouse_name: c.found?.warehouseName ?? null, priority, note }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setDone(j.row as Req);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const tx = (t: [string, string, string]) => L(t[0], t[1], t[2]);
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-3" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={close} />
      <div className="relative w-full max-w-[480px] rounded-[22px] bg-surface border border-line shadow-2xl overflow-hidden">
        <div className={`px-5 py-4 flex items-start gap-3 ${done ? "bg-ok/10" : c.code === "serial_wrong_warehouse" ? "bg-[#3B8FD9]/10" : "bg-danger/8"}`}>
          <span className={`h-11 w-11 rounded-2xl grid place-items-center shrink-0 ${done ? "bg-ok text-white" : c.code === "serial_wrong_warehouse" ? "bg-[#3B8FD9] text-white" : "bg-danger text-white"}`}>{done ? <CheckCircle2 size={22} /> : c.code === "serial_wrong_warehouse" ? <Truck size={20} /> : <AlertTriangle size={20} />}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold leading-snug">{done ? L("ส่งคำขอโอนแล้ว", "Transfer requested", "已提交调货申请") : L("SN นี้ยังขายที่สาขานี้ไม่ได้", "This SN can't be sold here yet", "此 SN 暂不能在本店销售")}</p>
            <p className="text-[12px] text-muted mt-0.5 font-mono inline-flex items-center gap-1"><ScanLine size={12} />{open.sn} · {open.sku}</p>
          </div>
          <button onClick={close} className="p-1.5 rounded-lg hover:bg-surface2 text-muted" aria-label="close"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-3">
          {done ? (<>
            <div className="rounded-2xl border border-ok/30 bg-ok/[0.05] p-3.5 text-[13px] space-y-1">
              <p>{L("เลขคำขอ", "Request no.", "申请号")}: <b className="font-mono">{done.order_no ?? "—"}</b></p>
              <p>{L("สถานะ", "Status", "状态")}: <b>{tx(STATUS[done.status] ?? [done.status, done.status, done.status])}</b></p>
              <p className="text-[12px] text-muted">{L("คลังต้นทางจะส่งเข้าอนุมัติและส่งของใน OneWarehouse · พอสาขาสแกนรับแล้ว สแกน SN นี้อีกครั้งเพื่อขายได้เลย", "The source warehouse submits, gets approval and ships in OneWarehouse · once your branch receives it, scan this SN again to sell", "源仓在中央仓提交审批并发货 · 本店收货后再次扫描此 SN 即可销售")}</p>
            </div>
            <Link href="/pos/transfers" onClick={close} className="h-10 rounded-xl border border-line text-[13px] font-medium inline-flex items-center justify-center gap-1.5 w-full hover:bg-surface2">{L("ติดตามที่หน้าโอนย้าย", "Track on the Transfers page", "在调拨页跟踪")}<ArrowRight size={14} /></Link>
          </>) : (<>
            <div className="rounded-2xl bg-surface2/70 px-3.5 py-3 text-[13.5px] leading-relaxed">{c.message || (g ? tx(g) : L("ขายไม่ได้", "Can't sell", "不可销售"))}</div>
            {c.found ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-[12.5px]">
                <Warehouse size={16} className="text-muted shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{L("อยู่ที่", "Located at", "所在")}: {c.found.warehouseName || c.found.warehouseId}</p>
                  <p className="text-muted">{[c.found.sku !== open.sku ? `SKU ${c.found.sku}` : null, c.found.status, c.found.source === "jst" ? L("(ข้อมูลจาก JST)", "(from JST)", "（来自 JST）") : null].filter(Boolean).join(" · ") || "—"}</p>
                </div>
              </div>) : null}
            {g && c.message ? <p className="text-[12px] text-muted flex items-start gap-1.5"><PackageSearch size={13} className="mt-0.5 shrink-0" />{tx(g)}</p> : null}
            {open.canRequest ? (allowed ? (
              <div className="rounded-2xl border border-[#3B8FD9]/30 bg-[#3B8FD9]/[0.04] p-3.5 space-y-2.5">
                <p className="text-[13px] font-semibold">{L("ขอโอนเข้าสาขา", "Request a transfer to this branch", "申请调货到本店")}</p>
                <div className="grid grid-cols-2 gap-1.5">{(["urgent", "normal"] as const).map((p) => <button key={p} onClick={() => setPriority(p)} className={`h-9 rounded-xl border text-[13px] ${priority === p ? "border-[#3B8FD9] bg-[#3B8FD9]/10 font-semibold" : "border-line"}`}>{p === "urgent" ? L("ด่วน (ลูกค้ารอ)", "Urgent (customer waiting)", "紧急（客户等待）") : L("ปกติ", "Normal", "普通")}</button>)}</div>
                <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} rows={2} placeholder={L("หมายเหตุถึงคลังต้นทาง", "Note to the source warehouse", "给源仓的备注")} className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-[13px]" />
                <p className="text-[11px] text-muted">{L("ระบบใส่เลข SN ในใบให้อัตโนมัติ เพื่อให้คลังส่งเครื่องนี้ตรงตัว", "The SN is added to the request automatically so the warehouse ships this exact unit", "系统会自动在单据中注明 SN，确保仓库发出这台")}</p>
                {err ? <p className="rounded-lg bg-danger/8 text-danger text-[12.5px] px-3 py-2">{err}</p> : null}
                <button onClick={() => void request()} disabled={busy} className="w-full h-11 rounded-xl bg-[#3B8FD9] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50">{busy ? <Loader2 size={16} className="animate-spin" /> : <Truck size={16} />}{L(`ขอโอนจาก ${c.found?.warehouseName || c.found?.warehouseId}`, `Request from ${c.found?.warehouseName || c.found?.warehouseId}`, `从 ${c.found?.warehouseName || c.found?.warehouseId} 申请`)}</button>
              </div>
            ) : <p className="rounded-xl bg-warn/10 text-[12.5px] px-3 py-2">{L("คุณยังไม่มีสิทธิ์ขอโอนจากการสแกน SN — แจ้งหัวหน้าสาขา", "You don't have permission to request transfers from an SN scan — ask your branch lead", "你没有扫描 SN 申请调货的权限 — 请联系店长")}</p>) : null}
          </>)}
          <button onClick={close} className="w-full h-10 rounded-xl bg-surface2 text-[13px] font-medium">{done ? L("เสร็จสิ้น", "Done", "完成") : L("ปิด (ไม่ใส่ SN นี้)", "Close (don't add this SN)", "关闭（不添加此 SN）")}</button>
        </div>
      </div>
    </div>
  );
}

/** รายการคำขอโอนจากการสแกน SN ของสาขา + ติดตามสถานะ */
export function OwSnRequests({ branchId }: { branchId: string }) {
  const { L, locale } = useI18n();
  const [rows, setRows] = useState<Req[] | null>(null), [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState(""), [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async (refresh = false) => {
    setRefreshing(refresh);
    try { const r = await fetch(`/api/pos/ow-sn-transfers?branch=${encodeURIComponent(branchId)}${refresh ? "&refresh=1" : ""}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setRows(j.rows ?? []); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setRefreshing(false); }
  }, [branchId]);
  useEffect(() => { void load(true); }, [load]);
  const act = async (id: string, action: "cancel" | "retry") => {
    setBusy(id);
    try { const r = await fetch("/api/pos/ow-sn-transfers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, branch: branchId, id, reason: L("ยกเลิกจากหน้าร้าน", "Cancelled at POS", "门店取消") }) }); const j = await r.json(); if (!r.ok) throw Error(j.error); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); }
  };
  if (rows && !rows.length && !err) return null; // ยังไม่เคยขอ = ไม่ต้องแสดง
  const tx = (t: [string, string, string]) => L(t[0], t[1], t[2]);
  const fmt = (iso: string) => new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const names = (a: unknown) => (Array.isArray(a) ? a.map((x) => (typeof x === "string" ? x : (x as { name?: string; email?: string })?.name || (x as { email?: string })?.email)).filter(Boolean).join(", ") : "");
  return (
    <section className="rounded-2xl border border-line bg-surface p-3.5" data-guide="pos-sn-transfer-requests">
      <div className="flex items-center gap-2 mb-2">
        <Truck size={16} className="text-[#3B8FD9]" />
        <p className="text-[13.5px] font-semibold flex-1">{L("คำขอโอนจากการสแกน SN", "Transfer requests from SN scans", "扫描 SN 的调货申请")}</p>
        <button onClick={() => void load(true)} className="h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><RefreshCw size={12} className={refreshing ? "animate-spin" : ""} />{L("อัปเดตสถานะ", "Refresh", "刷新")}</button>
      </div>
      {err ? <p className="rounded-lg bg-danger/8 text-danger text-[12.5px] px-3 py-2 mb-2">{err}</p> : null}
      {!rows ? <p className="text-[12.5px] text-muted flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : (
        <div className="space-y-2">{rows.map((r) => {
          const step = FLOW.indexOf(r.status), ap = names(r.approvers);
          return (
            <div key={r.id} className="rounded-xl border border-line px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
                <span className="font-mono font-semibold">{r.serial_no}</span><span className="text-muted">{r.sku}</span>
                {r.priority === "urgent" ? <span className="rounded-full bg-danger/12 text-danger px-1.5 text-[10.5px] font-semibold">{L("ด่วน", "Urgent", "紧急")}</span> : null}
                <span className="ml-auto text-[11px] text-muted inline-flex items-center gap-1"><Clock size={11} />{fmt(r.created_at)}{r.created_by_name ? ` · ${r.created_by_name}` : ""}</span>
              </div>
              <p className="mt-1 text-[12px] text-muted">{r.from_warehouse_name || r.from_warehouse_id} → {L("สาขานี้", "this branch", "本店")}{r.order_no ? <> · <span className="font-mono">{r.order_no}</span></> : null}</p>
              {step >= 0 ? (
                <div className="mt-2 flex gap-0.5">{FLOW.map((s, i) => <span key={s} title={tx(STATUS[s])} className={`h-1.5 flex-1 rounded-full ${i <= step ? (r.status === "closed" ? "bg-ok" : "bg-[#3B8FD9]") : "bg-surface2"}`} />)}</div>
              ) : null}
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
                <span className={`font-semibold ${r.status === "closed" ? "text-ok" : ["failed", "rejected", "cancelled"].includes(r.status) ? "text-danger" : "text-[#3B8FD9]"}`}>{tx(STATUS[r.status] ?? [r.status, r.status, r.status])}</span>
                {ap && ["draft", "submitted"].includes(r.status) ? <span className="text-muted">· {L("ผู้อนุมัติ", "Approvers", "审批人")}: {ap}</span> : null}
                {r.status === "closed" ? <span className="text-ok">· {L("สแกน SN นี้ที่หน้าขายได้เลย", "Scan this SN at checkout now", "现在可在收银扫描此 SN")}</span> : null}
                {r.last_error ? <span className="text-danger">· {r.last_error}</span> : null}
                <span className="flex-1" />
                {r.status === "failed" ? <button onClick={() => void act(r.id, "retry")} disabled={busy === r.id} className="h-7 px-2.5 rounded-lg border border-line inline-flex items-center gap-1"><RotateCcw size={12} />{L("ส่งอีกครั้ง", "Retry", "重试")}</button> : null}
                {["draft", "failed"].includes(r.status) ? <button onClick={() => void act(r.id, "cancel")} disabled={busy === r.id} className="h-7 px-2.5 rounded-lg border border-line text-danger inline-flex items-center gap-1"><Ban size={12} />{L("ยกเลิก", "Cancel", "取消")}</button> : null}
              </div>
            </div>);
        })}</div>
      )}
    </section>
  );
}
