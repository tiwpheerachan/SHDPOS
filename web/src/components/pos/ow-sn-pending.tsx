"use client";
// =====================================================================
// บิล "รอแก้ SN" — แสดงผลวินิจฉัยทีละ SN + ทางแก้ที่กดได้ทันที
//   SnDiagView        ผลวินิจฉัย 1 บิล (ใช้ทั้งหน้าร้านและหลังบ้าน) · ปุ่ม: ตรวจตอนนี้ / ขอโอนเข้าสาขา / ใช้ SN ที่แนะนำ / แก้ SN เอง
//   OwSnPendingList   รายการบิลรอแก้ SN ของสาขา (หน้าโอนย้ายหน้าร้าน)
// =====================================================================
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Loader2, RefreshCw, ScanLine, Truck, Wand2, Pencil, Hourglass } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";

export type DiagItem = { line: number; sku: string; sn: string | null; state: string; message: string; found?: { warehouseId: string; warehouseName?: string | null; sku?: string | null } | null; request?: { id: string; order_no: string | null; status: string } | null; suggestions?: string[] };
export type Diag = { at: string; event_id: string; order_no: string | null; sale_status: string; editable_until: string | null; hours_left: number | null; items: DiagItem[]; verdict: string; summary: string; healed?: boolean };
export type DiagActions = {
  check: () => Promise<void>;
  request?: (it: DiagItem) => Promise<void>;
  fix?: (it: DiagItem, newSn: string, reason: string) => Promise<void>;
};

const ST: Record<string, { th: string; en: string; zh: string; tone: string }> = {
  ready: { th: "พร้อมขาย", en: "Ready", zh: "可售", tone: "bg-ok/12 text-ok" },
  wrong_warehouse: { th: "อยู่คลังอื่น", en: "At another warehouse", zh: "在其他仓", tone: "bg-[#3B8FD9]/12 text-[#3B8FD9]" },
  in_transit: { th: "กำลังโอนมา", en: "In transit", zh: "调拨中", tone: "bg-[#3B8FD9]/12 text-[#3B8FD9]" },
  not_synced: { th: "รอคลังกลางซิงก์", en: "Awaiting sync", zh: "待同步", tone: "bg-warn/15 text-warn" },
  wrong_sku: { th: "SN เป็นของสินค้าอื่น", en: "Belongs to another SKU", zh: "属于其他商品", tone: "bg-danger/12 text-danger" },
  unknown: { th: "ไม่พบ SN นี้", en: "SN not found", zh: "无此 SN", tone: "bg-danger/12 text-danger" },
  not_sellable: { th: "ขายไม่ได้ (ชำรุด/ขายแล้ว)", en: "Not sellable", zh: "不可销售", tone: "bg-danger/12 text-danger" },
  on_other_sale: { th: "อยู่ในบิลอื่น", en: "On another bill", zh: "在其他单据", tone: "bg-danger/12 text-danger" },
  missing: { th: "ยังไม่ได้ใส่ SN", en: "SN missing", zh: "缺少 SN", tone: "bg-danger/12 text-danger" },
  unchecked: { th: "ตรวจไม่ได้", en: "Couldn't check", zh: "无法检查", tone: "bg-surface2 text-muted" },
};
const VERDICT: Record<string, { th: string; en: string; zh: string; icon: typeof CheckCircle2; tone: string }> = {
  ready: { th: "SN ครบ — ระบบส่งแก้บิลให้แล้ว", en: "All SNs ready — bill fixed automatically", zh: "SN 齐全 — 已自动修正单据", icon: CheckCircle2, tone: "text-ok" },
  resolved: { th: "บิลนี้แก้เรียบร้อยแล้ว", en: "This bill is resolved", zh: "此单据已解决", icon: CheckCircle2, tone: "text-ok" },
  waiting_transfer: { th: "รอสาขารับของ — รับแล้วระบบแก้บิลให้เอง", en: "Waiting for the transfer — fixed automatically once received", zh: "等待到货 — 收货后自动修正", icon: Hourglass, tone: "text-[#3B8FD9]" },
  needs_request: { th: "ต้องขอโอน SN ที่อยู่คลังอื่นเข้าสาขา", en: "Request a transfer for SNs at other warehouses", zh: "需申请调入其他仓的 SN", icon: Truck, tone: "text-[#3B8FD9]" },
  needs_fix: { th: "ต้องแก้ SN ให้ตรงเครื่องที่ขายจริง", en: "Correct the SN to the unit actually sold", zh: "需改为实际售出机器的 SN", icon: AlertTriangle, tone: "text-danger" },
  unchecked: { th: "คลังกลางยังตอบไม่ได้ — ระบบตรวจใหม่เอง", en: "Warehouse not answering — will recheck automatically", zh: "中央仓暂无响应 — 将自动重查", icon: Clock, tone: "text-muted" },
  expired: { th: "เกิน 7 วันแล้ว — ให้ทีมคลังกลาง/บัญชีแก้", en: "Past the 7-day window — ask warehouse/accounting", zh: "已超 7 天 — 请联系仓库/财务", icon: AlertTriangle, tone: "text-danger" },
};

export function SnDiagView({ diag, actions }: { diag: Diag; actions: DiagActions }) {
  const { L } = useI18n();
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState(""), [edit, setEdit] = useState<string | null>(null), [val, setVal] = useState(""), [reason, setReason] = useState("");
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); setErr(""); try { await fn(); setEdit(null); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(null); } };
  const v = VERDICT[diag.verdict] ?? VERDICT.unchecked, VIcon = v.icon;
  const tx = (o: { th: string; en: string; zh: string }) => L(o.th, o.en, o.zh);
  const hl = diag.hours_left;
  const key = (it: DiagItem) => `${it.line}:${it.sn ?? "-"}`;
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 text-[13px] font-semibold ${v.tone}`}><VIcon size={15} />{tx(v)}</span>
        {hl != null && diag.verdict !== "resolved" ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${hl <= 48 ? "bg-danger/12 text-danger" : "bg-surface2 text-muted"}`}>{hl <= 0 ? L("หมดเวลาแก้บิล", "Edit window closed", "修改期已过") : hl < 24 ? L(`เหลือ ${hl} ชม.`, `${hl}h left`, `剩 ${hl} 小时`) : L(`เหลือ ${Math.floor(hl / 24)} วัน`, `${Math.floor(hl / 24)}d left`, `剩 ${Math.floor(hl / 24)} 天`)}</span> : null}
        <button onClick={() => void run("check", actions.check)} disabled={!!busy} className="ml-auto h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 disabled:opacity-50">{busy === "check" ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}{L("ตรวจตอนนี้", "Check now", "立即检查")}</button>
      </div>
      {err ? <p className="rounded-lg bg-danger/8 text-danger text-[12.5px] px-3 py-2">{err}</p> : null}
      <div className="space-y-1.5">{diag.items.map((it) => {
        const s = ST[it.state] ?? ST.unchecked, k = key(it);
        return (
          <div key={k} className="rounded-xl border border-line px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
              <ScanLine size={13} className="text-muted" />
              <span className="font-mono font-semibold" translate="no">{it.sn ?? "—"}</span>
              <span className="text-muted" translate="no">{it.sku}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.tone}`}>{tx(s)}</span>
              {it.found && it.state !== "ready" ? <span className="text-[11.5px] text-muted">· {L("อยู่ที่", "at", "位于")} {it.found.warehouseName || it.found.warehouseId}{it.found.sku && it.found.sku !== it.sku ? ` · SKU ${it.found.sku}` : ""}</span> : null}
              {it.request ? <span className="text-[11.5px] text-[#3B8FD9]">· {L("ขอโอนแล้ว", "Requested", "已申请")} <span className="font-mono">{it.request.order_no ?? ""}</span> ({it.request.status})</span> : null}
            </div>
            {it.message && it.state !== "ready" ? <p className="mt-1 text-[11.5px] text-muted">{it.message}</p> : null}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {it.state === "wrong_warehouse" && !it.request && actions.request ? (
                <button onClick={() => void run(k, () => actions.request!(it))} disabled={!!busy} className="h-8 px-3 rounded-lg bg-[#3B8FD9] text-white text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-50">{busy === k ? <Loader2 size={12} className="animate-spin" /> : <Truck size={12} />}{L(`ขอโอนจาก ${it.found?.warehouseName || it.found?.warehouseId} (ด่วน)`, `Request from ${it.found?.warehouseName || it.found?.warehouseId} (urgent)`, `从 ${it.found?.warehouseName || it.found?.warehouseId} 申请（紧急）`)}</button>
              ) : null}
              {actions.fix && it.suggestions?.length ? <>
                <span className="text-[11.5px] text-muted inline-flex items-center gap-1"><Wand2 size={12} />{L("หมายถึง", "Did you mean", "是否是")}</span>
                {it.suggestions.map((sg) => <button key={sg} onClick={() => void run(k, () => actions.fix!(it, sg, `แก้ SN ที่สแกน/พิมพ์ผิด ${it.sn} → ${sg} (ระบบแนะนำจาก SN ในคลังสาขา)`))} disabled={!!busy} className="h-7 px-2.5 rounded-lg border border-ok/40 bg-ok/[0.06] text-ok font-mono text-[12px] disabled:opacity-50">{sg}</button>)}
              </> : null}
              {actions.fix && ["wrong_sku", "unknown", "not_sellable", "on_other_sale", "missing"].includes(it.state) ? (
                edit === k ? null : <button onClick={() => { setEdit(k); setVal(""); setReason(""); }} className="h-7 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><Pencil size={11} />{it.sn ? L("แก้ SN เอง", "Enter correct SN", "手动修正") : L("ใส่ SN", "Add SN", "填写 SN")}</button>
              ) : null}
            </div>
            {edit === k && actions.fix ? (
              <div className="mt-2 grid gap-1.5">
                <input autoFocus value={val} onChange={(e) => setVal(e.target.value.toUpperCase())} placeholder={L("สแกน/พิมพ์ SN ที่ถูกจากกล่องจริง", "Scan/type the correct SN from the box", "扫描/输入实物正确 SN")} className="h-9 rounded-lg border border-line bg-bg px-3 font-mono text-[13px]" />
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={L("เหตุผล เช่น ตรวจกล่องจริงแล้ว สแกนผิดตัวตอนขาย", "Reason, e.g. checked the box, wrong scan at sale", "原因，如：已核对实物，销售时扫错")} className="h-9 rounded-lg border border-line bg-bg px-3 text-[13px]" />
                <div className="flex gap-1.5">
                  <button onClick={() => setEdit(null)} className="h-8 px-3 rounded-lg bg-surface2 text-[12px]">{L("ยกเลิก", "Cancel", "取消")}</button>
                  <button onClick={() => void run(k, () => actions.fix!(it, val.trim(), reason.trim()))} disabled={!!busy || !val.trim() || reason.trim().length < 3} className="h-8 px-3 rounded-lg bg-brand text-white text-[12px] font-semibold disabled:opacity-50">{busy === k ? <Loader2 size={12} className="animate-spin inline" /> : null} {L("ส่งแก้ SN", "Submit fix", "提交修正")}</button>
                </div>
              </div>
            ) : null}
          </div>);
      })}</div>
      <p className="text-[11px] text-muted">{L("ตรวจล่าสุด", "Last checked", "最后检查")} {new Date(diag.at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {L("ระบบตรวจซ้ำเองทุก ~10 นาที และทันทีเมื่อสาขารับของ", "Rechecked automatically every ~10 min and right after receiving", "系统每约 10 分钟及收货后自动重查")}</p>
    </div>
  );
}

type Row = { event_id: string; order_no: string | null; grand_total: number | null; created_at: string; diag: Diag | null };

/** บิลรอแก้ SN ของสาขา (หน้าร้าน) */
export function OwSnPendingList({ branchId }: { branchId: string }) {
  const { L } = useI18n();
  const { employee } = useSession();
  const [rows, setRows] = useState<Row[] | null>(null), [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { const r = await fetch(`/api/pos/ow-sn-pending?branch=${encodeURIComponent(branchId)}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setRows(j.rows ?? []); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [branchId]);
  useEffect(() => { void load(); }, [load]);
  const post = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/pos/ow-sn-pending", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ branch: branchId, ...body }) });
    const j = await r.json(); if (!r.ok) throw Error(j.error); await load();
  };
  if (rows && !rows.length && !err) return null;
  const canFix = !!employee && can(employee, "pos.sn_fix");
  return (
    <section className="rounded-2xl border border-warn/40 bg-warn/[0.04] p-3.5" data-guide="pos-sn-pending">
      <div className="flex items-center gap-2 mb-2">
        <AlertTriangle size={16} className="text-warn" />
        <p className="text-[13.5px] font-semibold flex-1">{L("บิลรอแก้ SN", "Bills awaiting SN fix", "待补 SN 单据")}{rows ? ` (${rows.length})` : ""}</p>
        <span className="text-[11px] text-muted hidden sm:inline">{L("ขายแล้วแต่ SN ยังไม่อยู่คลังสาขา — ต้องจบภายใน 7 วัน", "Sold but the SN isn't in your branch yet — finish within 7 days", "已售但 SN 未在本店仓 — 需 7 天内完成")}</span>
      </div>
      {err ? <p className="rounded-lg bg-danger/8 text-danger text-[12.5px] px-3 py-2 mb-2">{err}</p> : null}
      {!rows ? <p className="text-[12.5px] text-muted flex items-center gap-1.5"><Loader2 size={13} className="animate-spin" />{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : (
        <div className="space-y-2.5">{rows.map((r) => (
          <div key={r.event_id} className="rounded-xl bg-surface border border-line p-3">
            <p className="text-[13px] font-semibold mb-1.5">{L("บิล", "Bill", "单据")} <span className="font-mono" translate="no">{r.order_no ?? "—"}</span></p>
            {r.diag ? <SnDiagView diag={r.diag} actions={{
              check: () => post({ action: "check", id: r.event_id }),
              request: (it) => post({ action: "request", id: r.event_id, sn: it.sn, sku: it.sku, from_warehouse_id: it.found?.warehouseId, from_warehouse_name: it.found?.warehouseName ?? null }),
              fix: canFix ? (it, newSn, reason) => post({ action: "fix", id: r.event_id, line: it.line, old_sn: it.sn, new_sn: newSn, reason }) : undefined,
            }} /> : (
              <button onClick={() => void post({ action: "check", id: r.event_id }).catch((e) => setErr(e instanceof Error ? e.message : String(e)))} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1"><RefreshCw size={12} />{L("ตรวจว่าติดอะไร", "Check what's blocking", "检查原因")}</button>
            )}
          </div>
        ))}</div>
      )}
    </section>
  );
}
