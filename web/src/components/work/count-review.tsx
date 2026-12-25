"use client";
// =====================================================================
// หัวหน้า/ผู้ดูแลสาขาตรวจผลนับสต๊อกที่หลังบ้าน (0163)
//   <CountReviewQueue/>  แท็บ "รออนุมัติการนับ" ใน /admin/work?view=counts&sub=review — รอบที่ส่งตรวจแล้วของสาขาในขอบเขต (+ ที่ส่งกลับให้นับซ้ำ)
//   <CountReviewPage/>   หน้าเต็ม /admin/work/count/[id] — ควรมี vs นับได้ · ผลต่าง/มูลค่า · ผลตรวจราย SN · เหตุผล · บันทึกการสแกนรายชิ้น · ไฟล์แนบ
//                        อนุมัติ (ปรับสต๊อกครั้งเดียว) / สั่งนับซ้ำเฉพาะรายการที่เลือก / ไม่อนุมัติ (ต้องมีหมายเหตุ) · Excel
//   API: /api/admin/count-review · สิทธิ์ inventory.count_approve + สาขาในขอบเขต
// =====================================================================
import { ShareRequestButton } from "@/components/chat/share-request";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, RefreshCw, XCircle, Paperclip, MessageSquareWarning, ScanLine, FileText, Film, ChevronDown, Store, CalendarClock, FileDown, Search, AlertTriangle, Eye, EyeOff, Package } from "lucide-react";
import { Button, Badge, Modal, Field, Input, Skeleton, EmptyState } from "@/components/ui";
import { CountChip, KpiStrip } from "@/components/pos/transfers-grid";
import { ImageLightbox } from "@/components/image-lightbox";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { downloadExcel } from "@/lib/export";

type Lx = (th: string, en: string, zh: string) => string;
type QRow = { id: string; count_no: string; branch_id: string; branch_name: string; plan_name: string; status: string; count_kind: string; blind: boolean; mode: string; submitted_at: string | null; created_at: string; by_name: string;
  lines: number; diff: number; minus: number; plus: number; value: number; reasons: number; recount: number; files: number };
type Reason = { code: string; text: string; by?: string; at?: string };
type LogRow = { id: string; t: string; code: string; sn?: string; r: string; by?: string };
type SnCheck = { sn: string; verdict: string; status?: string; ref?: string; other_sku?: string };
type RLine = { product_id: string; sku: string; name: string; track_serial: boolean; skipped: boolean; skip_reason: string | null; needs_recount: boolean; count1: number | null; count2: number | null;
  count1_by: string | null; count1_at: string | null; count2_by: string | null; final_qty: number | null; final_sys: number | null; variance: number | null; variance_value: number | null;
  sn_check: SnCheck[] | null; reason: Reason | null; scan_log: LogRow[] | null; count1_sns: string[] | null; count2_sns: string[] | null };
type RFile = { id: string; product_id: string | null; mime: string | null; note: string | null; file_name: string | null; size_bytes: number | null; taken_by_name: string | null; taken_at: string; url: string | null };
type Detail = { session: { id: string; count_no: string; status: string; count_kind: string; blind: boolean; mode: string; created_at: string; submitted_at: string | null; submitted_by: string | null; ow_linked: boolean; scan_extra: LogRow[] | null; approved_by: string | null; approved_at: string | null; cancel_reason: string | null };
  lines: RLine[]; names: Record<string, string>; branch: { name: string; code: string } | null; run: { plan_name: string; due_at: string } | null; files: RFile[] };

const API = "/api/admin/count-review";
const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const n0 = (v: unknown) => Number(v ?? 0);
const dt = (s: string | null) => (s ? new Date(s).toLocaleString("th-TH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const REASON = (L: Lx): Record<string, string> => ({ damaged: L("ชำรุด", "Damaged", "损坏"), lost: L("หาย", "Missing", "丢失"), in_transfer: L("อยู่ระหว่างโอน", "In transfer", "调拨中"), display: L("ยืมโชว์", "On display/loan", "借展"),
  return_pending: L("ลูกค้าคืนรอตรวจ", "Return awaiting check", "退货待检"), record_error: L("บันทึกผิด", "Recording error", "记录错误"), other: L("อื่น ๆ", "Other", "其他") });
const VERD = (L: Lx): Record<string, [string, string]> => ({ match: [L("ตรง", "Match", "一致"), "bg-ok/12 text-ok"], missing: [L("หาย", "Missing", "缺失"), "bg-danger/12 text-danger"], sold: [L("ขายแล้วแต่ยังอยู่", "Sold but present", "已售仍在"), "bg-danger text-white"],
  other_branch: [L("ของที่อื่น", "Other location", "他处"), "bg-warn/15 text-warn"], wrong_product: [L("สินค้าอื่น", "Wrong product", "非本商品"), "bg-warn/15 text-warn"], not_sellable: [L("ชำรุด/ตัดแล้ว", "Not sellable", "不可售"), "bg-surface2 text-muted"], unknown: [L("ไม่รู้จัก", "Unknown", "未知"), "bg-warn/15 text-warn"] });

// ═════ คิวรออนุมัติ ═════
export function CountReviewQueue({ onCount, only = null }: { /** สาขาของรอบที่รออนุมัติ */ onCount?: (branches: string[]) => void; /** เฉพาะสาขาเหล่านี้ */ only?: Set<string> | null }) {
  const L = useL();
  const router = useRouter();
  const [rows, setRows] = useState<QRow[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [f, setF] = useState<"review" | "recount" | "all">("review");
  const load = useCallback(async () => {
    try { const r = await fetch(API, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setRows(j.rows); setErr(""); onCount?.(j.rows.filter((x: QRow) => x.status === "review").map((x: QRow) => x.branch_id)); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setRows([]); }
  }, [onCount]);
  useEffect(() => { void load(); }, [load]);
  const t = q.trim().toLowerCase();
  const mine = (rows ?? []).filter((r) => !only || only.has(r.branch_id)), shown = mine.filter((r) => (f === "all" || r.status === f) && (!t || `${r.count_no} ${r.branch_name} ${r.plan_name} ${r.by_name}`.toLowerCase().includes(t)));
  return (
    <div data-guide="count-review-queue" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          <CountChip active={f === "review"} onClick={() => setF("review")} label={L("รออนุมัติ", "To approve", "待审批")} n={mine.filter((r) => r.status === "review").length} alert tone="brand" />
          <CountChip active={f === "recount"} onClick={() => setF("recount")} label={L("ส่งกลับนับซ้ำ", "Sent back to recount", "退回复盘")} n={mine.filter((r) => r.status === "recount").length} tone="brand" />
          <CountChip active={f === "all"} onClick={() => setF("all")} label={L("ทั้งหมด", "All", "全部")} tone="brand" />
        </div>
        <div className="relative w-full sm:w-64 sm:ml-auto"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาเลขรอบ สาขา ผู้นับ", "Search no., branch, counter", "搜索")} className="pl-9 !h-10" /></div>
        <Button variant="ghost" onClick={() => void load()} aria-label={L("โหลดใหม่", "Reload", "刷新")}><RefreshCw size={15} /></Button>
      </div>
      {err ? <p role="alert" className="text-[12.5px] text-danger bg-danger/5 rounded-xl p-3">{err}</p> : null}
      {rows === null ? <Skeleton className="h-40" /> : !shown.length ? <EmptyState icon={<CheckCircle2 size={26} />} title={L("ไม่มีรอบนับที่รออนุมัติ", "Nothing waiting for approval", "暂无待审批")} body={L("เมื่อพนักงานกดส่งตรวจ รอบจะขึ้นที่นี่ และมีแจ้งเตือนในศูนย์งาน", "When staff submit a count it appears here and you get a work notification", "员工提交后会出现在这里")} /> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {shown.map((r) => (
            <button key={r.id} type="button" onClick={() => router.push(`/admin/work/count/${r.id}`)} className="card p-4 text-left space-y-2 hover:-translate-y-0.5 transition">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{r.branch_name}</p><p className="text-[11.5px] text-muted truncate">{r.plan_name || L("รอบที่เปิดเอง", "Ad-hoc count", "自行开盘")} · <span className="font-mono">{r.count_no}</span></p></div>
                <Badge tone={r.status === "review" ? "brand" : "warn"}>{r.status === "review" ? L("รออนุมัติ", "To approve", "待审批") : L("นับซ้ำ", "Recount", "复盘")}</Badge>
              </div>
              <p className="text-[11.5px] text-muted">{L("ส่งโดย", "By", "提交人")} {r.by_name || "—"} · {dt(r.submitted_at ?? r.created_at)} · {r.count_kind === "qty" ? L("กล่อง", "Box", "按箱") : "SN"}{r.blind ? " · Blind" : ""}</p>
              <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                <span className="px-2 py-1 rounded-lg bg-surface2">{L(`${r.lines} รายการ`, `${r.lines} lines`, `${r.lines} 项`)}</span>
                <span className={`px-2 py-1 rounded-lg ${r.diff ? "bg-warn/12 text-warn" : "bg-ok/12 text-ok"}`}>{r.diff ? L(`ต่าง ${r.diff} · −${r.minus} +${r.plus}`, `${r.diff} differ · −${r.minus} +${r.plus}`, `差异 ${r.diff}`) : L("✓ ตรงครบ", "✓ All match", "✓ 全部一致")}</span>
                {r.diff ? <span className="px-2 py-1 rounded-lg bg-surface2 tnum">฿{baht(r.value)}</span> : null}
                <span className="px-2 py-1 rounded-lg bg-surface2 inline-flex items-center gap-1"><MessageSquareWarning size={11} />{r.reasons}</span>
                <span className="px-2 py-1 rounded-lg bg-surface2 inline-flex items-center gap-1"><Paperclip size={11} />{r.files}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ═════ หน้าตรวจรายรอบ ═════
export function CountReviewPage({ id }: { id: string }) {
  const L = useL();
  const toast = useToast();
  const router = useRouter();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState<"all" | "diff" | "reason" | "files" | "skipped">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [act, setAct] = useState<"approve" | "recount" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [lb, setLb] = useState<{ urls: { url: string; caption: string }[]; i: number } | null>(null);
  const load = useCallback(async () => {
    try { const r = await fetch(`${API}?id=${id}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  const RS = REASON(L), VD = VERD(L);
  const lines = useMemo(() => d?.lines ?? [], [d]);
  const filesBy = useMemo(() => { const m: Record<string, RFile[]> = {}; for (const x of d?.files ?? []) { const k = x.product_id ?? "_"; (m[k] ??= []).push(x); } return m; }, [d]);
  const t = q.trim().toLowerCase();
  const shown = lines.filter((l) => (!t || l.sku.toLowerCase().includes(t) || l.name.toLowerCase().includes(t)) && (f === "all" || (f === "diff" ? !l.skipped && (n0(l.variance) !== 0 || (l.sn_check ?? []).some((c) => c.verdict !== "match")) : f === "reason" ? !!l.reason : f === "files" ? !!filesBy[l.product_id]?.length : l.skipped)));
  const nm = (x: string | null | undefined) => (x ? d?.names[x] ?? "—" : "—");
  if (err && !d) return <div className="p-4 sm:p-6"><p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{err}</p></div>;
  if (!d) return <div className="p-4 sm:p-6 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;
  const s = d.session;
  const canAct = s.status === "review";
  const diffLines = lines.filter((l) => !l.skipped && n0(l.variance) !== 0);
  const minus = diffLines.reduce((a, l) => a + Math.max(0, -n0(l.variance)), 0), plus = diffLines.reduce((a, l) => a + Math.max(0, n0(l.variance)), 0);
  const vmin = diffLines.reduce((a, l) => a + Math.min(0, n0(l.variance_value)), 0), vplus = diffLines.reduce((a, l) => a + Math.max(0, n0(l.variance_value)), 0);
  const asOf = new Date(s.created_at);
  const counted = (l: RLine) => l.final_qty ?? l.count2 ?? l.count1;
  async function run() {
    if (!act) return;
    setBusy(true);
    try {
      const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: act, id, note, product_ids: act === "recount" ? [...sel] : undefined }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
      toast.push({ tone: "ok", title: act === "approve" ? L("อนุมัติแล้ว — ปรับสต๊อกตามผลต่าง", "Approved — stock adjusted", "已批准") : act === "recount" ? L(`ส่งกลับให้นับซ้ำ ${sel.size} รายการแล้ว`, `Sent ${sel.size} line(s) back for recount`, "已退回复盘") : L("ไม่อนุมัติ — ยกเลิกรอบแล้ว ไม่ปรับสต๊อก", "Rejected — count cancelled, no stock change", "已驳回") });
      setAct(null); setNote(""); setSel(new Set()); await load();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  function exportXls() {
    downloadExcel(`${s.count_no}-review.xls`, [
      { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") },
      { key: "final_sys", label: L("ควรมี (ตอนนับ)", "Expected", "应有"), map: (l: RLine) => (l.final_sys ?? "") as number },
      { key: "counted", label: L("นับได้", "Counted", "实盘"), map: (l: RLine) => (counted(l) ?? "") as number },
      { key: "variance", label: L("ผลต่าง", "Variance", "差异"), map: (l: RLine) => (l.skipped ? L("ไม่ได้นับ", "not counted", "未盘") : l.variance ?? "") as string },
      { key: "variance_value", label: L("มูลค่า (บาท)", "Value ฿", "金额"), map: (l: RLine) => (l.variance_value ?? "") as number },
      { key: "reason", label: L("เหตุผล", "Reason", "原因"), map: (l: RLine) => (l.reason ? `${RS[l.reason.code] ?? l.reason.code}${l.reason.text ? ` — ${l.reason.text}` : ""}` : l.skip_reason ?? "") },
      { key: "sn", label: L("ผลตรวจราย SN", "Serial check", "SN 核对"), map: (l: RLine) => (l.sn_check ?? []).map((c) => `${c.sn}=${VD[c.verdict]?.[0] ?? c.verdict}`).join(" · ") },
      { key: "files", label: L("ไฟล์แนบ", "Files", "附件"), map: (l: RLine) => String(filesBy[l.product_id]?.length ?? 0) },
      { key: "scans", label: L("สแกน (ครั้ง)", "Scans", "扫描"), map: (l: RLine) => String((l.scan_log ?? []).length) },
    ], lines, `${L("ตรวจผลนับ", "Count review", "盘点审核")} ${s.count_no}`);
  }
  const fileTiles = (fs: RFile[]) => (
    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
      {fs.map((x) => {
        const img = (x.mime ?? "").startsWith("image/"), vid = (x.mime ?? "").startsWith("video/");
        const imgs = fs.filter((y) => (y.mime ?? "").startsWith("image/") && y.url);
        return (
          <button key={x.id} type="button" onClick={() => { if (img && x.url) setLb({ urls: imgs.map((y) => ({ url: y.url!, caption: `${y.file_name ?? ""} · ${y.taken_by_name ?? ""} ${dt(y.taken_at)}` })), i: imgs.findIndex((y) => y.id === x.id) }); else if (x.url) window.open(x.url, "_blank"); }}
            className="rounded-xl border border-line overflow-hidden bg-surface2/40 text-left">
            <span className="block aspect-square bg-surface2 grid place-items-center">{img && x.url ? <img src={x.url} alt={x.file_name ?? ""} className="w-full h-full object-cover" loading="lazy" /> : vid ? <Film size={22} className="text-muted" /> : <FileText size={22} className="text-muted" />}</span>
            <span className="block px-1.5 py-1 text-[10px] truncate">{x.file_name ?? "—"}</span>
          </button>
        );
      })}
    </div>
  );
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-start gap-3 flex-wrap">
        <button type="button" onClick={() => router.push("/admin/work?view=counts&sub=review")} className="h-10 w-10 grid place-items-center rounded-xl border border-line hover:bg-surface2" aria-label={L("กลับ", "Back", "返回")}><ArrowLeft size={17} /></button>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-muted flex items-center gap-1.5 flex-wrap"><Store size={13} />{d.branch?.name ?? "—"} · <CalendarClock size={13} />{d.run?.plan_name || L("รอบที่เปิดเอง", "Ad-hoc count", "自行开盘")} · <span className="font-mono">{s.count_no}</span></p>
          <h1 className="text-lg sm:text-xl font-semibold">{L("ตรวจผลนับ", "Review count", "审核盘点")} — {L(`ยอด ณ ${asOf.toLocaleDateString("th-TH")} ${asOf.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })} น.`, `as of ${asOf.toLocaleString()}`, `截至 ${asOf.toLocaleString()}`)}</h1>
          <p className="text-[12px] text-muted">{L("ส่งโดย", "Submitted by", "提交人")} {nm(s.submitted_by)} · {dt(s.submitted_at)} · {s.count_kind === "qty" ? L("นับแบบกล่อง", "Box count", "按箱") : L("นับแบบ SN", "Serial count", "序列号")} · {s.mode === "freeze" ? "Freeze" : "Cut-off"} · {s.blind ? <><EyeOff size={11} className="inline" /> Blind</> : <><Eye size={11} className="inline" /> {L("มีรายการให้ตรวจ", "Guided", "引导")}</>}</p>
        </div>
        <Badge tone={s.status === "review" ? "brand" : s.status === "approved" ? "ok" : s.status === "recount" ? "warn" : "neutral"}>{s.status === "review" ? L("รออนุมัติ", "To approve", "待审批") : s.status === "approved" ? L("อนุมัติแล้ว", "Approved", "已批准") : s.status === "recount" ? L("ส่งกลับนับซ้ำ", "Recount", "复盘") : s.status === "cancelled" ? L("ยกเลิก/ไม่อนุมัติ", "Cancelled", "已取消") : L("กำลังนับ", "Counting", "盘点中")}</Badge>
      </div>

      <KpiStrip className="grid-cols-2 lg:grid-cols-5" items={[
        { key: "lines", label: L("รายการ", "Lines", "项目"), value: lines.length, icon: <Package size={15} />, tone: "neutral" },
        { key: "diff", label: L("ต่าง", "Differ", "差异"), value: diffLines.length, icon: <AlertTriangle size={15} />, tone: diffLines.length ? "warn" : "ok", active: f === "diff", onClick: () => setF(f === "diff" ? "all" : "diff") },
        { key: "short", label: L("ขาด / เกิน (ชิ้น)", "Short / over", "盘亏/盘盈"), value: <span><span className="text-danger">−{minus}</span> / <span className="text-ok">+{plus}</span></span>, icon: <ScanLine size={15} />, tone: "neutral" },
        { key: "value", label: L("มูลค่าสุทธิ (บาท)", "Net value ฿", "净额"), value: <span className={vmin + vplus < 0 ? "text-danger" : ""}>{baht(vmin + vplus)}</span>, icon: <FileDown size={15} />, tone: vmin + vplus < 0 ? "danger" : "neutral" },
        { key: "reasons", label: L("มีเหตุผล / ไฟล์", "Reasons / files", "原因/附件"), value: `${lines.filter((l) => l.reason).length} / ${d.files.length}`, icon: <MessageSquareWarning size={15} />, tone: "info", active: f === "reason", onClick: () => setF(f === "reason" ? "all" : "reason") },
      ]} />

      {s.status === "cancelled" && s.cancel_reason ? <p className="rounded-xl border border-line bg-surface2/60 px-4 py-2.5 text-[13px]">{s.cancel_reason}</p> : null}
      {s.status === "approved" ? <p className="rounded-xl border border-ok/30 bg-ok/5 px-4 py-2.5 text-[13px]">{L("อนุมัติโดย", "Approved by", "批准人")} {nm(s.approved_by)} · {dt(s.approved_at)}</p> : null}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative sm:w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ", "Search", "搜索")} className="pl-9 !h-10" /></div>
        <div className="flex gap-1.5 overflow-x-auto">{([["all", L("ทั้งหมด", "All", "全部")], ["diff", L("ต่าง", "Differs", "差异")], ["reason", L("มีเหตุผล", "Has reason", "有原因")], ["files", L("มีไฟล์", "Has files", "有附件")], ["skipped", L("ไม่ได้นับ", "Not counted", "未盘")]] as const).map(([k, lab]) => <CountChip key={k} active={f === k} onClick={() => setF(k)} label={lab} tone="brand" />)}</div>
        <Button variant="soft" className="sm:ml-auto" onClick={exportXls}><FileDown size={15} /> Excel</Button>
      </div>

      <div data-guide="count-review-lines" className="rounded-2xl border border-line overflow-hidden divide-y divide-line">
        {shown.map((l) => {
          const v = n0(l.variance), isOpen = open === l.product_id, fs = filesBy[l.product_id] ?? [], bad = (l.sn_check ?? []).filter((c) => c.verdict !== "match");
          return (
            <div key={l.product_id} className={v && !l.skipped ? (v < 0 ? "bg-danger/[0.04]" : "bg-ok/[0.04]") : ""}>
              <div className="flex items-start gap-2 px-3 py-2.5">
                {canAct ? <input type="checkbox" aria-label={L("เลือกให้นับซ้ำ", "Select for recount", "选择复盘")} checked={sel.has(l.product_id)} onChange={(e) => setSel((cur) => { const n = new Set(cur); if (e.target.checked) n.add(l.product_id); else n.delete(l.product_id); return n; })} className="mt-1.5 h-4 w-4 accent-[rgb(var(--c-brand))]" /> : null}
                <button type="button" onClick={() => setOpen(isOpen ? null : l.product_id)} className="min-w-0 flex-1 text-left">
                  <p className="text-[13px] font-medium leading-snug">{l.name}{l.track_serial ? <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-surface2 text-muted">SN</span> : null}{l.needs_recount ? <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-warn/15 text-warn">{L("นับซ้ำ", "Recount", "复盘")}</span> : null}</p>
                  <p className="font-mono text-[11px] text-muted">{l.sku}</p>
                  {l.reason ? <p className="text-[11.5px] mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-info/10"><MessageSquareWarning size={11} />{RS[l.reason.code] ?? l.reason.code}{l.reason.text ? ` — ${l.reason.text}` : ""}</p> : l.skipped ? <p className="text-[11.5px] text-muted">{L("ไม่ได้นับ", "Not counted", "未盘")}: {l.skip_reason}</p> : v ? <p className="text-[11px] text-warn">{L("ไม่มีเหตุผล", "No reason given", "未填原因")}</p> : null}
                  {bad.length ? <span className="flex flex-wrap gap-1 mt-1">{bad.slice(0, 8).map((c) => <span key={c.sn} className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${VD[c.verdict]?.[1] ?? ""}`}>{c.sn} · {VD[c.verdict]?.[0] ?? c.verdict}{c.ref ? ` (${c.ref})` : ""}</span>)}</span> : null}
                </button>
                <div className="grid grid-cols-3 gap-2 text-right text-[12px] tnum shrink-0 w-[170px] sm:w-[260px]">
                  <span><span className="block text-[10px] text-muted">{L("ควรมี", "Expected", "应有")}</span>{l.final_sys ?? "—"}</span>
                  <span><span className="block text-[10px] text-muted">{L("นับได้", "Counted", "实盘")}</span><b>{l.skipped ? "—" : counted(l) ?? "—"}</b></span>
                  <span><span className="block text-[10px] text-muted">{L("ต่าง", "Diff", "差异")}</span><b className={v < 0 ? "text-danger" : v > 0 ? "text-ok" : "text-muted"}>{l.skipped ? "—" : v > 0 ? `+${v}` : v}</b>{v && l.variance_value ? <span className="block text-[10px] text-muted">฿{baht(n0(l.variance_value))}</span> : null}</span>
                </div>
                <button type="button" onClick={() => setOpen(isOpen ? null : l.product_id)} aria-label={L("รายละเอียด", "Details", "详情")} className="h-9 px-2 rounded-lg hover:bg-surface2 text-muted inline-flex items-center gap-1 text-[11px] shrink-0">{fs.length ? <><Paperclip size={12} />{fs.length}</> : null}<ChevronDown size={15} className={isOpen ? "rotate-180" : ""} /></button>
              </div>
              {isOpen ? (
                <div className="px-3 pb-3 grid lg:grid-cols-2 gap-3">
                  <div>
                    <p className="text-[12px] font-medium mb-1">{L(`บันทึกการสแกน (${(l.scan_log ?? []).length})`, `Scan log (${(l.scan_log ?? []).length})`, `扫描记录 (${(l.scan_log ?? []).length})`)}</p>
                    {(l.scan_log ?? []).length ? <ul className="max-h-56 overflow-auto rounded-xl border border-line divide-y divide-line text-[11.5px]">{[...(l.scan_log ?? [])].reverse().map((x) => (
                      <li key={x.id} className="flex items-center gap-2 px-2.5 py-1"><span className="tnum text-muted">{new Date(x.t).toLocaleTimeString("th-TH")}</span><span className="font-mono flex-1 truncate">{x.sn ?? x.code}</span><span className={`px-1.5 rounded ${x.r === "dup" ? "bg-danger/12 text-danger" : x.r === "extra" ? "bg-warn/15 text-warn" : "bg-ok/12 text-ok"}`}>{x.r === "dup" ? L("ซ้ำ", "dup", "重复") : x.r === "extra" ? L("นอกรายการ", "off-list", "清单外") : x.r === "qty" ? "+1" : "✓"}</span><span className="text-muted truncate max-w-[90px]">{nm(x.by)}</span></li>
                    ))}</ul> : <p className="text-[11.5px] text-muted">{L("กรอกจำนวนเอง (ไม่มีการสแกน)", "Entered manually (no scans)", "手动输入")}{(l.count2_sns ?? l.count1_sns ?? []).length ? ` · SN: ${(l.count2_sns ?? l.count1_sns ?? []).join(", ")}` : ""}</p>}
                    <p className="text-[11px] text-muted mt-1">{L("ผู้นับ", "Counted by", "盘点人")}: {nm(l.count1_by)} · {dt(l.count1_at)}{l.count2_by ? ` · ↻ ${nm(l.count2_by)}` : ""}{l.reason?.by ? ` · ${L("เหตุผลโดย", "reason by", "原因")} ${nm(l.reason.by)}` : ""}</p>
                  </div>
                  <div>
                    <p className="text-[12px] font-medium mb-1">{L(`ไฟล์แนบ (${fs.length})`, `Files (${fs.length})`, `附件 (${fs.length})`)}</p>
                    {fs.length ? fileTiles(fs) : <p className="text-[11.5px] text-muted">{L("ไม่มีไฟล์แนบ", "No files", "无附件")}</p>}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
        {!shown.length ? <p className="px-3 py-6 text-center text-[12.5px] text-muted">{L("ไม่มีรายการตามตัวกรอง", "No lines match", "无匹配")}</p> : null}
      </div>

      {(filesBy._ ?? []).length || (s.scan_extra ?? []).length ? (
        <div className="grid lg:grid-cols-2 gap-3">
          {(filesBy._ ?? []).length ? <section className="card p-4"><p className="text-sm font-semibold mb-2 inline-flex items-center gap-1.5"><Paperclip size={14} />{L("ไฟล์แนบของรอบ", "Count attachments", "本轮附件")}</p>{fileTiles(filesBy._ ?? [])}</section> : null}
          {(s.scan_extra ?? []).length ? <section className="card p-4"><p className="text-sm font-semibold mb-2">{L(`โค้ดที่สแกนแต่ไม่ใช่สินค้าในรอบ (${(s.scan_extra ?? []).length})`, `Scanned codes not in this count (${(s.scan_extra ?? []).length})`, `非本轮商品的扫描 (${(s.scan_extra ?? []).length})`)}</p>
            <div className="flex flex-wrap gap-1.5">{(s.scan_extra ?? []).map((x) => <span key={x.id} className="text-[11px] font-mono px-2 py-1 rounded-lg bg-warn/12 text-warn">{x.code}</span>)}</div></section> : null}
        </div>
      ) : null}

      {canAct ? (
        <div data-guide="count-review-actions" className="sticky bottom-0 z-10 -mx-4 sm:mx-0 px-4 py-3 sm:rounded-2xl border-t sm:border border-line bg-surface/95 backdrop-blur flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-muted flex-1 min-w-[160px]">{sel.size ? L(`เลือก ${sel.size} รายการสำหรับนับซ้ำ`, `${sel.size} selected for recount`, `已选 ${sel.size} 项复盘`) : L("ติ๊กรายการที่ต้องการให้นับซ้ำ หรืออนุมัติทั้งรอบ", "Tick lines to send back for recount, or approve the whole count", "勾选需复盘的项目或整轮批准")}</span>
          <ShareRequestButton kind="count" id={s.id} no={s.count_no} />
          <Button variant="ghost" onClick={() => { setAct("reject"); setNote(""); }}><XCircle size={15} /> {L("ไม่อนุมัติ", "Reject", "驳回")}</Button>
          <Button variant="soft" disabled={!sel.size} onClick={() => { setAct("recount"); setNote(""); }}><RefreshCw size={15} /> {L(`สั่งนับซ้ำ (${sel.size})`, `Recount (${sel.size})`, `复盘 (${sel.size})`)}</Button>
          <Button variant="ok" onClick={() => { setAct("approve"); setNote(""); }}><CheckCircle2 size={15} /> {L("อนุมัติ + ปรับสต๊อก", "Approve & post", "批准并调整")}</Button>
        </div>
      ) : null}

      <Modal open={!!act} onClose={() => setAct(null)} size="sm"
        title={act === "approve" ? L("ยืนยันอนุมัติผลนับ", "Approve count", "确认批准") : act === "recount" ? L("ส่งกลับให้นับซ้ำ", "Send back for recount", "退回复盘") : L("ไม่อนุมัติรอบนับ", "Reject count", "驳回")}
        footer={<><Button variant="ghost" onClick={() => setAct(null)}>{L("ยกเลิก", "Cancel", "取消")}</Button>
          <Button variant={act === "reject" ? "danger" : act === "approve" ? "ok" : "primary"} loading={busy} disabled={act !== "approve" && note.trim().length < 3} onClick={() => void run()}>{L("ยืนยัน", "Confirm", "确认")}</Button></>}>
        <div className="space-y-3 text-[13px]">
          {act === "approve" ? <div className="rounded-xl bg-surface2 px-3 py-2 tnum">{s.ow_linked ? L("สาขาผูก OneWarehouse — บันทึกเป็นรายงานผลต่าง ไม่แก้ยอดใน POS", "OW branch — records a variance report only", "仅记录报告") : L("ระบบปรับสต๊อกตามผลต่างครั้งเดียว", "Stock is adjusted once by the variance", "按差异调整一次")}<br />{L("ขาด", "Short", "盘亏")} −{minus} · {L("เกิน", "Over", "盘盈")} +{plus} · ฿{baht(vmin + vplus)}</div> : null}
          {act === "recount" ? <p>{L(`พนักงานจะต้องนับใหม่ ${sel.size} รายการ แล้วส่งตรวจอีกครั้ง`, `Staff must recount ${sel.size} line(s) and resubmit`, `员工需复盘 ${sel.size} 项`)}</p> : null}
          {act === "reject" ? <p>{L("ยกเลิกรอบนับนี้ ไม่มีการปรับสต๊อก", "Cancels this count — no stock change", "取消本轮，不调整库存")}</p> : null}
          <Field label={act === "approve" ? L("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注") : L("เหตุผล (บังคับ)", "Reason (required)", "原因（必填）")}><Input autoFocus value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </Modal>
      {lb ? <ImageLightbox images={lb.urls} start={lb.i} title={L("ไฟล์แนบ", "Attachments", "附件")} onClose={() => setLb(null)} /> : null}
    </div>
  );
}
