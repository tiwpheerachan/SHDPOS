"use client";
// =====================================================================
// หน้ารอบนับสต๊อกแบบเต็มจอ (/pos/count/[id]) — 0144 · 0162 · 0163
//   หัวรอบ: สาขา · ชื่อรอบ · "ยอด ณ วันที่ … เวลา …" (เวลาเปิดรอบ = จุดตัดยอด) · แบบนับ (กล่อง/SN) · โหมด (มีรายการให้ตรวจ/Blind) · ความคืบหน้า · เวลาครบ
//   ยิงสแกนต่อเนื่อง: ช่องสแกนโฟกัสตลอด · คิวรับการยิงรัว ๆ (กันยิงซ้ำในเสี้ยววินาที) · SN → สินค้าของ SN นั้น · บาร์โค้ด/SKU → สินค้า (+1 หรือเลือกสินค้า SN)
//     สินค้า SN ที่เลือกไว้: ยิง SN ต่อเนื่องเข้าสินค้านั้น (ใช้ได้ทั้ง Blind) · บันทึกการสแกนรายชิ้น ใหม่สุดก่อน · ✕ ลบทีละชิ้น (ยอดลดทันที)
//     เสียง/สั่น ตอบสนอง ตรง/นอกรายการ/ซ้ำ/ไม่พบ (ปิดเสียงได้) · เก็บไว้ในเครื่องก่อน (localStorage) แล้วส่งเป็นชุดทุก 3 วิ (record + annotate)
//   แผงสินค้า (ในหน้า ไม่ใช่ป๊อปอัป): ควรมี · รายการ SN ที่ควรเจอ (ติ๊ก) · รายชิ้นที่นับ · −/+ · เหตุผลผลต่าง (ชิป + ข้อความ) · ไฟล์แนบไม่จำกัด (รูป/PDF/วิดีโอ/เอกสาร)
//   ส่งตรวจ: โหมดมีรายการให้ตรวจ ต้องมีเหตุผลทุกรายการที่ไม่ตรง (เซิร์ฟเวอร์ตรวจซ้ำ) → งาน "ตรวจอนุมัติผลนับ" แจ้งหัวหน้า → ตรวจที่หลังบ้าน /admin/work/count/[id]
//   Blind: ไม่แสดงควรมี/รายการ SN/ผลต่าง จนกว่าจะส่งตรวจ — สแกน บันทึกการสแกน เหตุผล ไฟล์แนบ ใช้ได้ตามปกติ
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, ArrowLeft, Send, CheckCircle2, XCircle, Lock, Clock, ScanLine, SkipForward, Save, FileDown, Search, AlertTriangle, EyeOff, Eye, Package,
  Camera, Paperclip, Trash2, Warehouse, CalendarClock, PenLine, Barcode, Volume2, VolumeX, X, FileText, Film, Minus, Plus, MessageSquareWarning, MapPin, Store, WifiOff, ListChecks } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { Button, Input, Badge, Modal, Field, Skeleton, Avatar } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StoreGrid, CountChip, type StoreCol } from "@/components/pos/transfers-grid";
import { can } from "@/lib/permissions";
import { downloadExcel } from "@/lib/export";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";
import { useCountGuide, expectedOf, ExpectedCell, ProvenanceDrawer, SnChecklist, lookupSns, whereText, type GuideLine, type SnLookup, type Expected } from "@/components/pos/count-guide";

type Status = "counting" | "recount" | "review" | "approved" | "cancelled";
type Sess = {
  id: string; count_no: string; branch_id: string; scope_type: string; scope: Record<string, unknown>; zone: string | null; mode: "freeze" | "cutoff"; blind: boolean;
  thr_qty: number; thr_pct: number; thr_value: number; recount_other: boolean; status: Status; ow_linked: boolean; posted: boolean; assignees: string[]; note: string | null;
  created_by: string; created_at: string; submitted_by: string | null; submitted_at: string | null; approved_by: string | null; approved_at: string | null;
  cancelled_by: string | null; cancelled_at: string | null; cancel_reason: string | null; result: Record<string, number | boolean | string | null> | null;
  count_kind?: "qty" | "sn"; run_id?: string | null; scan_extra?: LogRow[];
};
type RunInfo = { id: string; plan_name: string; run_date: string; starts_at: string; due_at: string; require_photo: boolean; kind_allowed: string; claimed_by: string | null };
type FileRow = { id: string; product_id: string | null; sku: string | null; product_name: string | null; note: string | null; mime: string | null; file_name: string | null; size_bytes: number | null;
  taken_by: string | null; taken_by_name: string | null; taken_by_photo: string | null; taken_at: string; url: string | null; can_delete: boolean };
type OwItem = { product_id: string; sku: string; central: number | null; on_hand?: number; sellable?: number; pending?: number };
type OwState = { loading: boolean; linked?: boolean; ok?: boolean; hidden?: boolean; partial?: boolean; reason?: string; checked_at?: string; items: Record<string, OwItem> };
type Reason = { code: string; text: string; by?: string; at?: string };
type LogRow = { id: string; t: string; code: string; sn?: string; r: string; by?: string };
type Line = {
  product_id: string; sku: string; name: string; track_serial: boolean; unit_cost: number; snapshot_qty: number | null; expected_sns: string[];
  count1: number | null; count1_sns: string[] | null; count1_by: string | null; count1_at: string | null; sys1: number | null;
  count2: number | null; count2_sns: string[] | null; count2_by: string | null; count2_at: string | null; sys2: number | null;
  skipped: boolean; skip_reason: string | null; needs_recount: boolean; final_qty: number | null; final_sys: number | null;
  variance: number | null; variance_value: number | null; posted_delta: number | null; missing_sns: string[] | null; extra_sns: string[] | null;
  sn_check: SnCheck[] | null; sn_product?: boolean; reason?: Reason | null; scan_log?: LogRow[];
};
type Data = { session: Sess; lines: Line[]; names: Record<string, string>; hidden: boolean; me: string; run?: RunInfo | null; branch?: { name: string; code: string } | null; barcodes?: Record<string, string> };
type SnVerdict = "match" | "missing" | "sold" | "other_branch" | "wrong_product" | "not_sellable" | "unknown";
type SnCheck = { sn: string; verdict: SnVerdict; status?: string; ref?: string; other_sku?: string };
type Edit = { qty?: string; sns?: string[]; skip?: string };
/** รายการสแกนรายชิ้น — r: ok ตรงรายการ · extra นอกรายการ · dup ซ้ำ (ไม่นับ) · unknown ไม่พบ · qty นับจำนวน (+1) */
type Entry = { id: string; t: string; code: string; pid?: string; sn?: string; r: "ok" | "extra" | "dup" | "unknown" | "qty"; note?: string; by?: string };
type Pend = { lines: Record<string, { add: Entry[]; remove: string[] }>; extraAdd: Entry[]; extraRemove: string[] };
type Lx = (th: string, en: string, zh: string) => string;

const baht = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const n0 = (v: unknown) => Number(v ?? 0);
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const emptyPend = (): Pend => ({ lines: {}, extraAdd: [], extraRemove: [] });
const pendSize = (p: Pend) => Object.values(p.lines).reduce((a, x) => a + x.add.length + x.remove.length, 0) + p.extraAdd.length + p.extraRemove.length;
const fileSize = (b: number | null) => (b == null ? "" : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const REASONS = (L: Lx): { code: string; label: string }[] => [
  { code: "damaged", label: L("ชำรุด", "Damaged", "损坏") }, { code: "lost", label: L("หาย", "Missing", "丢失") }, { code: "in_transfer", label: L("อยู่ระหว่างโอน", "In transfer", "调拨中") },
  { code: "display", label: L("ยืมโชว์", "On display/loan", "借展") }, { code: "return_pending", label: L("ลูกค้าคืนรอตรวจ", "Return awaiting check", "退货待检") },
  { code: "record_error", label: L("บันทึกผิด", "Recording error", "记录错误") }, { code: "other", label: L("อื่น ๆ", "Other", "其他") },
];

// ── เสียง/สั่น ตอบสนองการสแกน ──
let actx: AudioContext | null = null;
function feedback(kind: "ok" | "warn" | "dup" | "err", mute: boolean) {
  try { navigator.vibrate?.(kind === "ok" ? 30 : kind === "err" ? [80, 40, 80] : [40, 30, 40]); } catch { /* ไม่รองรับ */ }
  if (mute) return;
  try {
    actx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const tones = kind === "ok" ? [[1320, 0.07]] : kind === "warn" ? [[660, 0.09], [880, 0.09]] : kind === "dup" ? [[420, 0.08], [420, 0.08]] : [[220, 0.25]];
    let at = actx.currentTime;
    for (const [f, d] of tones) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; o.type = "square"; g.gain.value = 0.05;
      o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at + d); at += d + 0.04;
    }
  } catch { /* ไม่มีเสียง */ }
}

// ═══════════════ หน้าเต็มจอ ═══════════════
export function CountSessionPage({ id }: { id: string }) {
  const { locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const { employee, branchId } = useSession();
  const L: Lx = (th, en, zh) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const STATUS: Record<Status, { label: string; tone: "info" | "warn" | "brand" | "ok" | "neutral" }> = {
    counting: { label: L("กำลังนับ", "Counting", "盘点中"), tone: "info" }, recount: { label: L("ต้องนับซ้ำ", "Recount", "需复盘"), tone: "warn" },
    review: { label: L("รอตรวจทาน/อนุมัติ", "Review", "待审批"), tone: "brand" }, approved: { label: L("อนุมัติแล้ว", "Approved", "已批准"), tone: "ok" },
    cancelled: { label: L("ยกเลิก", "Cancelled", "已取消"), tone: "neutral" },
  };
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await fetch(`/api/pos/count?id=${id}`, { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? `HTTP ${r.status}`); return; }
    setData(j); setErr("");
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  async function post(body: Record<string, unknown>, okTitle?: string) {
    const r = await fetch("/api/pos/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: j.error ?? `HTTP ${r.status}` }); return null; }
    if (okTitle) toast.push({ tone: "ok", title: okTitle });
    return j as Record<string, unknown>;
  }
  const back = () => router.push("/pos/count");
  if (!employee || !branchId) return null;
  if (err && !data) return <PosPage title={L("ตรวจนับสต๊อก", "Stock count", "盘点")} icon={<button onClick={back} className="p-1 rounded-lg hover:bg-surface2" aria-label={L("กลับ", "Back", "返回")}><ArrowLeft size={18} /></button>}><div className="p-4 sm:p-6"><p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{err}</p></div></PosPage>;
  if (!data) return <PosPage title={L("ตรวจนับสต๊อก", "Stock count", "盘点")} icon={<ClipboardList size={18} />}><div className="p-4 sm:p-6 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div></PosPage>;
  return <SessionView key={data.session.id} data={data} canApprove={can(employee, "inventory.count_approve")} L={L} STATUS={STATUS} post={post} reload={load} back={back} />;
}

// ════════════════════════════════════════════════════════════════
function SessionView({ data, canApprove, L, STATUS, post, reload, back }: {
  data: Data; canApprove: boolean; L: Lx; STATUS: Record<Status, { label: string; tone: "info" | "warn" | "brand" | "ok" | "neutral" }>;
  post: (b: Record<string, unknown>, ok?: string) => Promise<Record<string, unknown> | null>; reload: () => Promise<void>; back: () => void;
}) {
  const { session: s, lines, names, hidden, me } = data;
  const run = data.run ?? null;
  const barcodes = data.barcodes ?? {};
  const toast = useToast();
  const { employee } = useSession();
  const boxMode = s.count_kind === "qty";
  const round2 = s.status === "recount";
  const editable = s.status === "counting" || s.status === "recount";
  const reviewing = s.status === "review" || s.status === "approved";
  const name = (id: string | null | undefined) => (id ? names[id] ?? "—" : "—");
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 30000); return () => clearInterval(t); }, []);
  const dur = (ms: number) => { const m = Math.max(1, Math.round(Math.abs(ms) / 60000)); if (m < 60) return L(`${m} นาที`, `${m} min`, `${m} 分钟`); const h = Math.floor(m / 60), r = m % 60; return h < 48 ? (r ? L(`${h} ชม. ${r} นาที`, `${h}h ${r}m`, `${h}小时${r}分`) : L(`${h} ชม.`, `${h}h`, `${h}小时`)) : L(`${Math.round(h / 24)} วัน`, `${Math.round(h / 24)} days`, `${Math.round(h / 24)} 天`); };
  const hhmm = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) : "");
  const hms = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleString("th-TH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const asOf = new Date(s.created_at);
  const asOfDate = asOf.toLocaleDateString("th-TH", { day: "numeric", month: "numeric", year: "numeric" });

  // ── ไฟล์แนบ/รูปหลักฐาน (รายรอบ + รายสินค้า · ไม่จำกัดจำนวน — ส่งเป็นชุดละ 10) ──
  const [files, setFiles] = useState<FileRow[] | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const loadFiles = useCallback(async () => {
    try { const r = await fetch(`/api/pos/count-photos?session_id=${s.id}`, { cache: "no-store" }); const j = await r.json(); setFiles(r.ok ? j.photos ?? [] : []); } catch { setFiles([]); }
  }, [s.id]);
  useEffect(() => { void loadFiles(); }, [loadFiles]);
  const filesOf = (pid: string | null) => (files ?? []).filter((f) => (pid ? f.product_id === pid : !f.product_id));
  const fileCount = useMemo(() => { const m: Record<string, number> = {}; for (const f of files ?? []) if (f.product_id) m[f.product_id] = (m[f.product_id] ?? 0) + 1; return m; }, [files]);
  const needPhoto = !!run?.require_photo && (files?.length ?? 0) === 0;
  const canAttach = s.status !== "approved" && s.status !== "cancelled";
  async function upload(list: FileList | File[] | null, productId: string | null) {
    const all = Array.from(list ?? []);
    if (!all.length) return;
    setUploading(productId ?? "session");
    let ok = 0; const bad: string[] = [];
    try {
      for (let i = 0; i < all.length; i += 10) {
        const fd = new FormData();
        fd.set("session_id", s.id);
        if (productId) fd.set("product_id", productId);
        for (const f of all.slice(i, i + 10)) fd.append("file", f);
        const r = await fetch("/api/pos/count-photos", { method: "POST", body: fd });
        const j = await r.json().catch(() => ({}));
        ok += Number(j.uploaded ?? 0);
        for (const x of (j.skipped ?? []) as { name: string; reason: string }[]) bad.push(`${x.name}: ${x.reason}`);
        if (!r.ok && !j.skipped?.length) bad.push(j.error ?? `HTTP ${r.status}`);
      }
      toast.push({ tone: bad.length ? "warn" : "ok", title: L(`แนบแล้ว ${ok} ไฟล์`, `${ok} file(s) attached`, `已附 ${ok} 个文件`), body: bad.length ? bad.slice(0, 4).join(" · ") : undefined });
    } finally { setUploading(null); await loadFiles(); }
  }
  async function removeFile(f: FileRow) {
    const r = await fetch(`/api/pos/count-photos?photo_id=${f.id}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast.push({ tone: "danger", title: L("ลบไฟล์ไม่สำเร็จ", "Delete failed", "删除失败"), body: j.error }); return; }
    await loadFiles();
  }

  // ── คลังกลาง OneWarehouse/JST (อ่านอย่างเดียว · ไม่แสดงระหว่าง Blind) ──
  const [ow, setOw] = useState<OwState>({ loading: false, items: {} });
  const loadOw = useCallback(async () => {
    setOw((x) => ({ ...x, loading: true }));
    try {
      const r = await fetch(`/api/pos/count?id=${s.id}&ow=1`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      const items: Record<string, OwItem> = {};
      for (const it of (j.items ?? []) as OwItem[]) items[it.product_id] = it;
      setOw({ loading: false, linked: j.linked, ok: j.ok, hidden: j.hidden, partial: j.partial, reason: j.reason, checked_at: j.checked_at, items });
    } catch (e) { setOw({ loading: false, linked: true, ok: false, reason: e instanceof Error ? e.message : String(e), items: {} }); }
  }, [s.id]);
  const showOw = s.ow_linked && !hidden && s.status !== "cancelled";
  useEffect(() => { if (showOw) void loadOw(); }, [showOw, loadOw]);
  const centralOf = (l: Line): number | null => { const it = ow.items[l.product_id]; return it && typeof it.central === "number" ? it.central : null; };

  // ── ยอดที่ควรมี (guided · 0162) ──
  const guided = !hidden && s.status !== "cancelled";
  const { map: gmap, err: gErr, reload: reloadGuide, at: gAt } = useCountGuide(s.id, guided, editable, lines.length > 800 ? 90000 : 30000);
  const gOf = (l: Line): GuideLine | undefined => gmap?.[l.product_id];
  /** สินค้า SN ในรอบนับแบบ SN ใช้ "รายการ SN" เป็นควรมี · อื่น ๆ ใช้ยอดสต๊อก (นับแล้ว = ณ ตอนนับ) */
  const expOf = (l: Line): Expected | null => {
    if (!gmap) return null;
    const g = gOf(l);
    if (l.track_serial && g?.sns_now) return { qty: g.sns_now.length, basis: "sn" };
    return expectedOf(l, g, round2);
  };
  const soldDuring = useMemo(() => Object.values(gmap ?? {}).reduce((a, g) => a + Math.max(0, -Number(g.since_open?.sale ?? 0)), 0), [gmap]);
  const ledgerIssues = useMemo(() => Object.values(gmap ?? {}).filter((g) => Math.abs(g.ledger_total - g.on_hand) > 0.0005).length, [gmap]);
  const [why, setWhy] = useState<Line | null>(null);
  const [modeBusy, setModeBusy] = useState(false);
  async function switchMode(blind: boolean) {
    setModeBusy(true);
    const j = await post({ action: "set_mode", id: s.id, blind }, blind ? L("เปลี่ยนเป็นแบบไม่เห็นยอด (Blind) แล้ว", "Switched to blind", "已切换为盲盘") : L("เปลี่ยนเป็นแบบมีรายการให้ตรวจแล้ว", "Switched to guided", "已切换为引导盘点"));
    setModeBusy(false);
    if (j) await reload();
  }

  // ── สิ่งที่กรอก/สแกน (เก็บในเครื่องก่อน แล้วส่งเป็นชุด) ──
  const DRAFT = `shdpos.countdraft.${s.id}`;
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [reasons, setReasons] = useState<Record<string, Reason | null>>({});
  const [pend, setPend] = useState<Pend>(emptyPend);
  const [log, setLog] = useState<Entry[]>(() => {
    const out: Entry[] = [];
    for (const l of lines) for (const e of l.scan_log ?? []) out.push({ id: e.id, t: e.t, code: e.code, sn: e.sn, pid: l.product_id, r: (e.r as Entry["r"]) || "ok", by: e.by });
    for (const e of s.scan_extra ?? []) out.push({ id: e.id, t: e.t, code: e.code, r: "unknown", by: e.by });
    return out.sort((a, b) => b.t.localeCompare(a.t));
  });
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !editable) return;
    restored.current = true;
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || "null") as { edits?: Record<string, Edit>; reasons?: Record<string, Reason | null>; pend?: Pend; log?: Entry[] } | null;
      if (!d) return;
      if (d.edits && Object.keys(d.edits).length) setEdits(d.edits);
      if (d.reasons && Object.keys(d.reasons).length) setReasons(d.reasons);
      if (d.pend && pendSize(d.pend)) {
        setPend(d.pend);
        const have = new Set(log.map((e) => e.id));
        const add = Object.values(d.pend.lines).flatMap((x) => x.add).concat(d.pend.extraAdd).filter((e) => !have.has(e.id));
        const rm = new Set(Object.values(d.pend.lines).flatMap((x) => x.remove).concat(d.pend.extraRemove));
        setLog((cur) => [...add, ...cur].filter((e) => !rm.has(e.id)).sort((a, b) => b.t.localeCompare(a.t)));
        toast.push({ tone: "info", title: L("กู้คืนสิ่งที่สแกนค้างไว้ในเครื่องแล้ว", "Restored unsaved scans from this device", "已恢复本机未保存的扫描"), body: L("ระบบจะส่งขึ้นเซิร์ฟเวอร์ให้อัตโนมัติ", "They will sync automatically", "将自动同步") });
      }
    } catch { /* ไม่มีร่าง */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = Object.keys(edits).length + Object.keys(reasons).length + pendSize(pend);
  useEffect(() => {
    if (!editable) return;
    try { if (dirty) localStorage.setItem(DRAFT, JSON.stringify({ edits, reasons, pend, at: Date.now() })); else localStorage.removeItem(DRAFT); } catch { /* เต็ม/ปิดไว้ */ }
  }, [edits, reasons, pend]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = (l: Line) => (round2 ? l.needs_recount : true);
  const curQty = (l: Line) => (round2 ? l.count2 : l.count1);
  const curSns = (l: Line) => (round2 ? l.count2_sns : l.count1_sns);
  const snsOf = (l: Line): string[] => edits[l.product_id]?.sns ?? curSns(l) ?? [];
  const canEditLine = (l: Line) => editable && mine(l) && !(round2 && s.recount_other && l.count1_by === me);
  const isDone = (l: Line) => {
    const e = edits[l.product_id];
    if (e) return e.skip !== undefined || (e.sns ? true : e.qty !== undefined && e.qty !== "");
    return round2 ? !l.needs_recount || l.count2 !== null : l.skipped || l.count1 !== null;
  };
  const enteredQty = (l: Line): number | null => {
    const e = edits[l.product_id];
    if (e?.skip !== undefined) return null;
    if (e?.sns) return e.sns.length;
    if (e?.qty !== undefined) return e.qty === "" ? null : Number(e.qty);
    if (!round2 && l.skipped) return null;
    const c = round2 ? l.count2 : (reviewing ? l.final_qty ?? l.count1 : l.count1);
    if (c !== null && c !== undefined) return c;
    const sns = curSns(l);
    return l.track_serial && sns ? sns.length : null;
  };
  const reasonOf = (l: Line): Reason | null => (l.product_id in reasons ? reasons[l.product_id] : l.reason ?? null);
  /** ผลต่างสด: SN เทียบชุด (ขาด/เกิน) · อื่นเทียบจำนวน */
  const stOf = (l: Line): { d: number | null; mism: boolean; missing: string[]; extra: string[] } => {
    const c = enteredQty(l), e = expOf(l);
    if (c === null || !e) return { d: null, mism: false, missing: [], extra: [] };
    const g = gOf(l);
    if (l.track_serial && g?.sns_now) {
      const got = snsOf(l), want = g.sns_now.map((x) => x.sn);
      const missing = want.filter((x) => !got.includes(x)), extra = got.filter((x) => !want.includes(x));
      return { d: got.length - want.length, mism: missing.length > 0 || extra.length > 0, missing, extra };
    }
    const d = c - e.qty;
    return { d, mism: d !== 0, missing: [], extra: [] };
  };
  const needReason = (l: Line) => !hidden && canEditLine(l) && isDone(l) && stOf(l).mism && !reasonOf(l) && !(edits[l.product_id]?.skip !== undefined || (!edits[l.product_id] && l.skipped && !round2));
  const todo = lines.filter((l) => mine(l) && !isDone(l)).length;
  const myLines = lines.filter((l) => mine(l)).length, myDone = myLines - todo, myPct = myLines ? Math.round((myDone / myLines) * 100) : 0;
  const myRecountBlocked = round2 && s.recount_other && lines.some((l) => l.needs_recount && l.count1_by === me);
  const reasonMissing = lines.filter(needReason);

  // ── บันทึกเป็นชุด (ทุก 3 วิ ถ้ามีของค้าง) — ไม่ขึ้นข้อความรบกวนเวลาสแกนรัว ๆ ──
  const saving = useRef(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [offline, setOffline] = useState(false);
  const stateRef = useRef({ edits, reasons, pend });
  stateRef.current = { edits, reasons, pend };
  async function quiet(body: Record<string, unknown>) {
    try {
      const r = await fetch("/api/pos/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok, j, net: true };
    } catch { return { ok: false, j: {} as Record<string, unknown>, net: false }; }
  }
  async function save(silent = true): Promise<boolean> {
    if (saving.current) return false;
    const { edits: E, reasons: R, pend: P } = stateRef.current;
    if (!Object.keys(E).length && !Object.keys(R).length && !pendSize(P)) return true;
    saving.current = true;
    if (!silent) setBusy("save");
    try {
      const rec = Object.entries(E).map(([pid, e]) => e.skip !== undefined ? { product_id: pid, skip: true, skip_reason: e.skip } : e.sns ? { product_id: pid, sns: e.sns } : { product_id: pid, qty: e.qty === undefined || e.qty === "" ? null : Number(e.qty) });
      if (rec.length) {
        const r = await quiet({ action: "record", id: s.id, lines: rec });
        if (!r.ok) { setOffline(!r.net); if (r.net && !silent) toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"), body: String(r.j.error ?? "") }); else if (r.net) toast.push({ tone: "danger", title: L("บันทึกยอดนับไม่สำเร็จ", "Couldn't save counts", "保存失败"), body: String(r.j.error ?? "") }); return false; }
      }
      const pids = new Set([...Object.keys(R), ...Object.keys(P.lines)]);
      const ann: Record<string, unknown>[] = [...pids].map((pid) => ({
        product_id: pid, ...(pid in R ? { reason: R[pid] } : {}),
        ...(P.lines[pid] ? { log_add: P.lines[pid].add.map((e) => ({ id: e.id, t: e.t, code: e.code, sn: e.sn, r: e.r })), log_remove: P.lines[pid].remove } : {}),
      }));
      if (P.extraAdd.length || P.extraRemove.length) ann.push({ extra: P.extraAdd.map((e) => ({ id: e.id, t: e.t, code: e.code })), extra_remove: P.extraRemove });
      if (ann.length) {
        const r = await quiet({ action: "annotate", id: s.id, lines: ann });
        if (!r.ok) { setOffline(!r.net); if (r.net) toast.push({ tone: "danger", title: L("บันทึกเหตุผล/การสแกนไม่สำเร็จ", "Couldn't save notes/scans", "保存失败"), body: String(r.j.error ?? "") }); return false; }
      }
      setOffline(false);
      // ล้างเฉพาะที่ส่งไปแล้วและยังไม่ถูกแก้ต่อระหว่างส่ง
      setEdits((cur) => { const n: Record<string, Edit> = {}; for (const [k, v] of Object.entries(cur)) if (E[k] !== v) n[k] = v; return n; });
      setReasons((cur) => { const n: Record<string, Reason | null> = {}; for (const [k, v] of Object.entries(cur)) if (R[k] !== v) n[k] = v; return n; });
      setPend((cur) => {
        const sentAdd = new Set(Object.values(P.lines).flatMap((x) => x.add.map((e) => e.id)).concat(P.extraAdd.map((e) => e.id)));
        const sentRm = new Set(Object.values(P.lines).flatMap((x) => x.remove).concat(P.extraRemove));
        const lines2: Pend["lines"] = {};
        for (const [k, v] of Object.entries(cur.lines)) {
          const add = v.add.filter((e) => !sentAdd.has(e.id)), remove = v.remove.filter((x) => !sentRm.has(x));
          if (add.length || remove.length) lines2[k] = { add, remove };
        }
        return { lines: lines2, extraAdd: cur.extraAdd.filter((e) => !sentAdd.has(e.id)), extraRemove: cur.extraRemove.filter((x) => !sentRm.has(x)) };
      });
      setSavedAt(new Date());
      await reload();
      void reloadGuide();
      return true;
    } finally { saving.current = false; if (!silent) setBusy(null); }
  }
  useEffect(() => {
    if (!editable) return;
    const t = setInterval(() => { const st = stateRef.current; if (Object.keys(st.edits).length || Object.keys(st.reasons).length || pendSize(st.pend)) void save(true); }, 3000);
    return () => clearInterval(t);
  }, [editable]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── สแกนต่อเนื่อง ──
  const [busy, setBusy] = useState<string | null>(null);
  const [focusPid, setFocusPid] = useState<string | null>(null);
  const focusLine = lines.find((l) => l.product_id === focusPid) ?? null;
  const [last, setLast] = useState<{ tone: "ok" | "warn" | "danger" | "info"; text: string } | null>(null);
  const [lookups, setLookups] = useState<Record<string, SnLookup>>({});
  const [mute, setMute] = useState(() => { try { return localStorage.getItem("shdpos.count.mute") === "1"; } catch { return false; } });
  const toggleMute = () => setMute((m) => { try { localStorage.setItem("shdpos.count.mute", m ? "0" : "1"); } catch { /* */ } return !m; });
  const scanRef = useRef<HTMLInputElement>(null);
  const [scan, setScan] = useState("");
  const queue = useRef<string[]>([]), running = useRef(false), lastCode = useRef({ c: "", t: 0 });
  // ค่าล่าสุดสำหรับคิว (setState ภายในลูปจะอ่านค่าเก่า)
  const live = useRef({ lines, edits, gmap, focusPid, barcodes });
  live.current = { lines, edits, gmap, focusPid, barcodes };
  const snsLive = (l: Line) => live.current.edits[l.product_id]?.sns ?? curSns(l) ?? [];

  function addEntry(e: Entry) {
    setLog((cur) => [e, ...cur]);
    setPend((cur) => {
      if (!e.pid) return { ...cur, extraAdd: [...cur.extraAdd, e] };
      const x = cur.lines[e.pid] ?? { add: [], remove: [] };
      return { ...cur, lines: { ...cur.lines, [e.pid]: { add: [...x.add, e], remove: x.remove } } };
    });
  }
  function addSn(l: Line, sn: string, r: "ok" | "extra", note?: string) {
    const next = [sn, ...snsLive(l)];
    live.current.edits = { ...live.current.edits, [l.product_id]: { sns: next } };
    setEdits((x) => ({ ...x, [l.product_id]: { sns: [sn, ...(x[l.product_id]?.sns ?? curSns(l) ?? [])] } }));
    addEntry({ id: uid(), t: new Date().toISOString(), code: sn, sn, pid: l.product_id, r, note });
    const exp = gOf(l)?.sns_now?.map((x) => x.sn) ?? [];
    const found = next.filter((x) => exp.includes(x)).length;
    const prog = exp.length && !hidden ? L(`เจอ ${found}/${exp.length}`, `found ${found}/${exp.length}`, `已找到 ${found}/${exp.length}`) : L(`${next.length} ชิ้น`, `${next.length} pcs`, `${next.length} 件`);
    setLast({ tone: r === "ok" ? "ok" : "warn", text: `${r === "ok" ? "✓" : "⚠"} ${sn} → ${l.sku} · ${prog}${note ? ` · ${note}` : ""}` });
    feedback(r === "ok" ? "ok" : "warn", mute);
  }
  function addQty(l: Line, code: string) {
    const cur = Number(live.current.edits[l.product_id]?.qty ?? curQty(l) ?? 0) || 0;
    live.current.edits = { ...live.current.edits, [l.product_id]: { qty: String(cur + 1) } };
    setEdits((x) => ({ ...x, [l.product_id]: { qty: String((Number(x[l.product_id]?.qty ?? curQty(l) ?? 0) || 0) + 1) } }));
    addEntry({ id: uid(), t: new Date().toISOString(), code, pid: l.product_id, r: "qty" });
    const e = expOf(l);
    setLast({ tone: "ok", text: `✓ ${l.sku} = ${cur + 1}${e && !hidden ? L(` / ควรมี ${e.qty}`, ` / expected ${e.qty}`, ` / 应有 ${e.qty}`) : ""}` });
    feedback("ok", mute);
  }
  async function handle(code: string) {
    const { lines: LS, gmap: G, focusPid: F, barcodes: BC } = live.current;
    const now = new Date().toISOString();
    const dup = LS.find((l) => l.track_serial && snsLive(l).includes(code));
    if (dup) {
      addEntry({ id: uid(), t: now, code, sn: code, pid: dup.product_id, r: "dup" });
      setLast({ tone: "danger", text: L(`✕ ซ้ำ: ${code} นับไว้แล้วใน ${dup.sku} — ไม่นับเพิ่ม`, `✕ Duplicate: ${code} already counted in ${dup.sku} — ignored`, `✕ 重复：${code} 已计入 ${dup.sku}`) });
      feedback("dup", mute); return;
    }
    const bySn = G ? LS.find((l) => l.track_serial && G[l.product_id]?.sns_now?.some((x) => x.sn === code)) : undefined;
    if (bySn) { if (canEditLine(bySn)) { addSn(bySn, code, "ok"); setFocusPid(bySn.product_id); } else { setLast({ tone: "danger", text: L(`${bySn.sku}: รายการนี้คุณนับไม่ได้ตอนนี้`, `${bySn.sku}: you can't count this line now`, `${bySn.sku}：当前无法盘点`) }); feedback("err", mute); } return; }
    const pid = BC[code] ?? LS.find((l) => l.sku.toUpperCase() === code)?.product_id;
    const byCode = pid ? LS.find((l) => l.product_id === pid) : undefined;
    if (byCode) {
      if (!canEditLine(byCode)) { setLast({ tone: "danger", text: L(`${byCode.sku}: รายการนี้คุณนับไม่ได้ตอนนี้`, `${byCode.sku}: you can't count this line now`, `${byCode.sku}：当前无法盘点`) }); feedback("err", mute); return; }
      setFocusPid(byCode.product_id);
      if (byCode.track_serial) { setLast({ tone: "info", text: L(`เลือก ${byCode.sku} แล้ว — ยิง SN ของสินค้านี้ต่อได้เลย`, `${byCode.sku} selected — keep scanning its SNs`, `已选 ${byCode.sku} — 继续扫 SN`) }); feedback("ok", mute); return; }
      addQty(byCode, code); return;
    }
    const f = F ? LS.find((l) => l.product_id === F) : undefined;
    if (f && f.track_serial && canEditLine(f)) {
      if (!G) { addSn(f, code, "ok"); return; }
      const lk = await lookupSns(s.id, [code]);
      setLookups((x) => ({ ...x, ...lk }));
      const hit = lk[code]?.hits?.[0];
      const other = hit && hit.product_id !== f.product_id ? LS.find((l) => l.product_id === hit.product_id && l.track_serial && canEditLine(l)) : undefined;
      if (other) { addSn(other, code, "extra", `${L("ระบบว่าอยู่ที่", "system says", "系统显示")} ${whereText(lk[code], other.sku, L)}`); return; }
      addSn(f, code, "extra", `${L("ไม่อยู่ในรายการ — ระบบว่าอยู่ที่", "not on the list — system says", "不在清单 — 系统显示")} ${whereText(lk[code], f.sku, L)}`); return;
    }
    if (G) {
      const lk = await lookupSns(s.id, [code]);
      setLookups((x) => ({ ...x, ...lk }));
      const hit = lk[code]?.hits?.[0];
      const line = hit ? LS.find((l) => l.product_id === hit.product_id && l.track_serial) : undefined;
      if (line && canEditLine(line)) { addSn(line, code, "extra", `${L("ไม่อยู่ในรายการ — ระบบว่าอยู่ที่", "not on the list — system says", "不在清单 — 系统显示")} ${whereText(lk[code], line.sku, L)}`); setFocusPid(line.product_id); return; }
      addEntry({ id: uid(), t: now, code, r: "unknown", note: whereText(lk[code], "", L) });
      setLast({ tone: "danger", text: `? ${code}: ${whereText(lk[code], "", L)} — ${L("ไม่ใช่สินค้าในรอบนี้ แยกไว้แล้วแจ้งหัวหน้า", "not in this count — set aside and tell a supervisor", "不属于本次盘点")}` });
      feedback("err", mute); return;
    }
    addEntry({ id: uid(), t: now, code, r: "unknown" });
    setLast({ tone: "danger", text: L(`? ไม่พบ “${code}” — ยิง SKU/บาร์โค้ดก่อนเพื่อเลือกสินค้า แล้วยิง SN ต่อ`, `? “${code}” not found — scan the product's SKU/barcode first, then its SNs`, `? 未找到 — 先扫商品 SKU 再扫 SN`) });
    feedback("err", mute);
  }
  async function drain() {
    if (running.current) return;
    running.current = true;
    try { while (queue.current.length) await handle(queue.current.shift()!); } finally { running.current = false; }
  }
  function enqueue(raw: string) {
    for (const part of raw.split(/[\r\n\t]+/)) {
      const c = part.trim().toUpperCase();
      if (!c) continue;
      const now = Date.now();
      if (c === lastCode.current.c && now - lastCode.current.t < 120) continue; // เครื่องยิงส่งซ้ำในเสี้ยววินาที
      lastCode.current = { c, t: now };
      queue.current.push(c);
    }
    void drain();
  }
  function removeEntry(e: Entry) {
    const l = e.pid ? lines.find((x) => x.product_id === e.pid) : undefined;
    if (l && canEditLine(l)) {
      if ((e.r === "ok" || e.r === "extra") && e.sn) setEdits((x) => ({ ...x, [l.product_id]: { sns: (x[l.product_id]?.sns ?? curSns(l) ?? []).filter((v) => v !== e.sn) } }));
      if (e.r === "qty") setEdits((x) => ({ ...x, [l.product_id]: { qty: String(Math.max(0, (Number(x[l.product_id]?.qty ?? curQty(l) ?? 0) || 0) - 1)) } }));
    }
    setLog((cur) => cur.filter((x) => x.id !== e.id));
    setPend((cur) => {
      if (!e.pid) { const was = cur.extraAdd.some((x) => x.id === e.id); return { ...cur, extraAdd: cur.extraAdd.filter((x) => x.id !== e.id), extraRemove: was ? cur.extraRemove : [...cur.extraRemove, e.id] }; }
      const x = cur.lines[e.pid] ?? { add: [], remove: [] };
      const was = x.add.some((a) => a.id === e.id);
      return { ...cur, lines: { ...cur.lines, [e.pid]: { add: x.add.filter((a) => a.id !== e.id), remove: was ? x.remove : [...x.remove, e.id] } } };
    });
  }
  function removeSn(l: Line, sn: string) {
    const e = log.find((x) => x.pid === l.product_id && x.sn === sn && (x.r === "ok" || x.r === "extra"));
    if (e) removeEntry(e); else setEdits((x) => ({ ...x, [l.product_id]: { sns: (x[l.product_id]?.sns ?? curSns(l) ?? []).filter((v) => v !== sn) } }));
  }
  // ช่องสแกนโฟกัสตลอด (เว้นตอนพิมพ์ช่องอื่น/เปิดหน้าต่าง)
  useEffect(() => {
    if (!editable) return;
    const t = setInterval(() => {
      const a = document.activeElement as HTMLElement | null;
      if (a && a !== document.body && a !== scanRef.current && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (window.matchMedia("(pointer: coarse)").matches && a !== scanRef.current) return; // มือถือ: ไม่เด้งคีย์บอร์ดเอง
      scanRef.current?.focus({ preventScroll: true });
    }, 700);
    return () => clearInterval(t);
  }, [editable]);

  // ── ตัวกรอง/ค้นหา ──
  const [q, setQ] = useState("");
  const [lf, setLf] = useState<"all" | "todo" | "diff" | "ok" | "reason">("all");
  const [varOnly, setVarOnly] = useState(false);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return lines.filter((l) => (!round2 || l.needs_recount || lf === "all") && (!t || l.sku.toLowerCase().includes(t) || l.name.toLowerCase().includes(t))
      && (!varOnly || !reviewing || l.skipped || n0(l.variance) !== 0 || (l.sn_check ?? []).some((c) => c.verdict !== "match"))
      && (!editable || lf === "all" || (lf === "todo" ? mine(l) && !isDone(l) : lf === "reason" ? needReason(l) : (() => { const st = stOf(l); return lf === "diff" ? st.mism : st.d !== null && !st.mism; })())));
  }, [lines, q, lf, round2, edits, reasons, varOnly, reviewing, gmap]); // eslint-disable-line react-hooks/exhaustive-deps
  const filterOpts: { value: typeof lf; label: string; n?: number }[] = [
    { value: "all", label: L("ทั้งหมด", "All", "全部") }, { value: "todo", label: L(round2 ? "ต้องนับซ้ำ" : "ยังไม่นับ", round2 ? "Recount" : "To count", "未盘"), n: todo },
    ...(gmap ? [{ value: "diff" as const, label: L("ต่าง", "Differs", "有差异") }, { value: "ok" as const, label: L("ครบ", "Matches", "一致") }, { value: "reason" as const, label: L("ต้องใส่เหตุผล", "Needs reason", "需填原因"), n: reasonMissing.length }] : []),
  ];

  const totals = useMemo(() => {
    let minus = 0, plus = 0, vminus = 0, vplus = 0, diffLines = 0, skipped = 0;
    for (const l of lines) {
      if (l.skipped) { skipped++; continue; }
      const v = n0(l.variance); if (v) diffLines++;
      if (v < 0) { minus -= v; vminus -= n0(l.variance_value); } else if (v > 0) { plus += v; vplus += n0(l.variance_value); }
    }
    return { minus, plus, vminus, vplus, diffLines, skipped };
  }, [lines]);

  // ── ส่งตรวจ / อนุมัติ / ยกเลิก ──
  const [signOpen, setSignOpen] = useState(false);
  const [skipFor, setSkipFor] = useState<Line | null>(null), [skipReason, setSkipReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false), [cancelReason, setCancelReason] = useState("");
  const [approveOpen, setApproveOpen] = useState(false);
  function trySubmit() {
    if (reasonMissing.length) {
      setLf("reason"); setFocusPid(reasonMissing[0].product_id);
      toast.push({ tone: "warn", title: L(`ใส่เหตุผลอีก ${reasonMissing.length} รายการที่ไม่ตรง`, `Add a reason for ${reasonMissing.length} mismatched line(s)`, `还有 ${reasonMissing.length} 项需填原因`), body: L("เลือกเหตุผล (ชำรุด/หาย/อยู่ระหว่างโอน…) และแนบรูปถ้ามี", "Pick a reason (damaged/missing/in transfer…) and attach photos if any", "选择原因并可附照片") });
      return;
    }
    setSignOpen(true);
  }
  async function submit() {
    if (!(await save(false))) return;
    setBusy("submit");
    const r = await quiet({ action: "submit", id: s.id });
    setBusy(null);
    if (!r.ok) {
      const need = (r.j.need_reason ?? []) as string[];
      if (need.length) { setLf("reason"); setFocusPid(need[0]); }
      toast.push({ tone: "danger", title: L("ส่งตรวจไม่สำเร็จ", "Submit failed", "提交失败"), body: String(r.j.error ?? (r.net ? "" : L("ไม่มีอินเทอร์เน็ต — ลองอีกครั้ง", "Offline — try again", "离线"))) });
      return;
    }
    const j = r.j as Record<string, unknown>;
    if (j.status === "recount") toast.push({ tone: "warn", title: L(`มี ${j.recount} รายการต้องนับซ้ำ`, `${j.recount} line(s) need recount`, "需复盘"), body: s.recount_other ? L("ให้พนักงานคนอื่นนับรายการที่ไฮไลต์อีกครั้ง", "Ask another staff member to recount highlighted lines", "请他人复盘") : undefined });
    else toast.push({ tone: "ok", title: L("ส่งตรวจแล้ว — แจ้งหัวหน้าให้ตรวจที่หลังบ้านแล้ว", "Submitted — supervisors notified to review", "已提交 — 已通知主管审核") });
    const sold = Number((j.sn_summary as Record<string, number> | undefined)?.sold ?? 0);
    if (sold) toast.push({ tone: "danger", title: L(`พบ ${sold} SN ที่ขายแล้วแต่ยังอยู่ในร้าน`, `${sold} sold SN still in store`, "已售SN仍在店"), body: L("อาจส่งเครื่องผิดชิ้นให้ลูกค้า", "Customer may have received a different unit", "请核对") });
    try { localStorage.removeItem(DRAFT); } catch { /* */ }
    await reload();
  }
  async function approve() {
    setBusy("approve");
    const j = await post({ action: "approve", id: s.id }, s.ow_linked ? L("อนุมัติแล้ว — เป็นรายงานผลต่างสำหรับปรับใน OneWarehouse", "Approved as OW variance report", "已批准") : L("อนุมัติและปรับสต๊อกแล้ว", "Approved & posted", "已批准并过账"));
    setBusy(null); setApproveOpen(false);
    if (j) await reload();
  }
  async function cancel() {
    setBusy("cancel");
    const j = await post({ action: "cancel", id: s.id, reason: cancelReason }, L("ยกเลิกรอบนับแล้ว — ไม่มีการปรับสต๊อก", "Count cancelled", "已取消"));
    setBusy(null);
    if (j) { setCancelOpen(false); try { localStorage.removeItem(DRAFT); } catch { /* */ } await reload(); }
  }
  const VERDICT: Record<SnVerdict, { label: string; cls: string }> = {
    match: { label: L("ตรง", "Match", "一致"), cls: "bg-ok/12 text-ok" }, missing: { label: L("หาย", "Missing", "缺失"), cls: "bg-danger/12 text-danger" },
    sold: { label: L("ขายแล้วแต่ยังอยู่", "Sold but present", "已售仍在"), cls: "bg-danger text-white" }, other_branch: { label: L("ของที่อื่น", "Other location", "他处"), cls: "bg-warn/15 text-warn" },
    wrong_product: { label: L("สินค้าอื่น", "Wrong product", "非本商品"), cls: "bg-warn/15 text-warn" }, not_sellable: { label: L("ชำรุด/ตัดแล้ว", "Not sellable", "不可售"), cls: "bg-surface2 text-muted" },
    unknown: { label: L("ไม่รู้จัก", "Unknown", "未知"), cls: "bg-warn/15 text-warn" },
  };
  const RL = Object.fromEntries(REASONS(L).map((r) => [r.code, r.label]));
  function exportXls() {
    downloadExcel(`${s.count_no}.xls`, [
      { key: "sku", label: "SKU" }, { key: "name", label: L("สินค้า", "Product", "商品") },
      { key: "final_sys", label: L("ยอดระบบตอนนับ", "System at count", "系统数"), map: (l: Line) => (l.final_sys ?? "") as number },
      { key: "count1", label: L("นับรอบ 1", "Count 1", "初盘"), map: (l: Line) => (l.count1 ?? "") as number },
      { key: "count2", label: L("นับรอบ 2", "Count 2", "复盘"), map: (l: Line) => (l.count2 ?? "") as number },
      { key: "variance", label: L("ผลต่าง", "Variance", "差异"), map: (l: Line) => (l.skipped ? L("ข้าม", "skipped", "跳过") : l.variance ?? "") as string },
      ...(can(employee, "report.cost") ? [{ key: "variance_value", label: L("มูลค่าผลต่าง (บาท)", "Variance ฿", "差异金额"), map: (l: Line) => (l.variance_value ?? "") as number }] : []),
      { key: "reason", label: L("เหตุผล", "Reason", "原因"), map: (l: Line) => (l.reason ? `${RL[l.reason.code] ?? l.reason.code}${l.reason.text ? ` — ${l.reason.text}` : ""}` : l.skip_reason ?? "") },
      { key: "sn_check", label: L("ผลตรวจราย SN", "Serial check", "序列号核对"), map: (l: Line) => (l.sn_check ?? []).map((c) => `${c.sn}=${VERDICT[c.verdict].label}${c.ref ? `(${c.ref})` : ""}`).join(" · ") },
      { key: "who", label: L("ผู้นับ", "Counter", "盘点人"), map: (l: Line) => [name(l.count1_by), l.count2_by ? name(l.count2_by) : ""].filter(Boolean).join(" / ") },
    ], lines, `${L("รายงานผลนับ", "Count report", "盘点报告")} ${s.count_no} · ${STATUS[s.status].label}`);
  }

  // ── คอลัมน์ตาราง (แท็บเล็ต/เดสก์ท็อป) ──
  const sysOf = (l: Line) => l.final_sys ?? l.sys2 ?? l.sys1 ?? l.snapshot_qty;
  const sumOf = (f: (l: Line) => number | null | undefined) => shown.reduce((a, l) => a + (Number(f(l)) || 0), 0);
  const reasonChip = (l: Line) => {
    const r = reasonOf(l);
    if (r) return <span className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-info/10 text-ink inline-flex items-center gap-1 max-w-full"><MessageSquareWarning size={10} className="shrink-0" /><span className="truncate">{RL[r.code] ?? r.code}{r.text ? ` · ${r.text}` : ""}</span></span>;
    if (needReason(l)) return <span className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-warn/15 text-warn font-medium">{L("ต้องใส่เหตุผล", "Needs reason", "需填原因")}</span>;
    return null;
  };
  const lineCols: StoreCol<Line>[] = [
    { key: "sku", label: "SKU", w: 130, text: (l) => l.sku, render: (l) => <span className="font-mono text-[11px] text-muted">{l.sku}</span> },
    { key: "name", label: L("สินค้า", "Product", "商品"), w: 300, text: (l) => l.name,
      render: (l) => (
        <span className="block text-xs leading-snug py-0.5">{l.name}{l.track_serial ? <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-surface2 text-muted">SN</span> : null}
          {l.skipped && !round2 ? <span className="block text-[10px] text-muted">{L("ไม่ได้นับ", "Not counted", "未盘")}: {l.skip_reason}</span> : null}
          {(() => { const c = reasonChip(l); return c ? <span className="block mt-0.5">{c}</span> : null; })()}
          {l.sn_check?.some((c) => c.verdict !== "match") ? <span className="flex flex-wrap gap-1 mt-1">{l.sn_check.filter((c) => c.verdict !== "match").slice(0, 6).map((c) => <span key={c.sn} className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${VERDICT[c.verdict].cls}`}>{c.sn} · {VERDICT[c.verdict].label}{c.ref ? ` (${c.ref})` : ""}</span>)}</span> : null}
        </span>) },
    ...(!hidden && editable && gmap ? [{ key: "sys", label: L("ควรมี", "Expected", "应有"), w: 150, type: "number" as const, right: true, interactive: true, text: (l: Line) => String(expOf(l)?.qty ?? ""),
      render: (l: Line) => <span data-guide="pos-count-expected"><ExpectedCell exp={expOf(l)} g={gOf(l)} L={L} onWhy={() => setWhy(l)} /></span>, total: String(sumOf((l) => expOf(l)?.qty ?? 0)) }]
      : !hidden ? [{ key: "sys", label: L("ระบบ (ตอนนับ)", "System @count", "系统数"), w: 110, type: "number" as const, right: true, interactive: !!gmap, text: (l: Line) => String(sysOf(l) ?? ""),
        render: (l: Line) => gmap ? <button type="button" onClick={() => setWhy(l)} className="text-xs tnum underline decoration-dotted underline-offset-2 hover:text-brand">{sysOf(l) ?? "—"}</button> : <span className="text-xs">{sysOf(l) ?? "—"}</span>, total: String(sumOf(sysOf)) }] : []),
    ...(showOw ? [{ key: "central", label: L("คลังกลาง", "Central WH", "中央仓"), w: 96, type: "number" as const, right: true, text: (l: Line) => String(centralOf(l) ?? ""),
      render: (l: Line) => { const c = centralOf(l); return c === null ? <span className="text-muted/60 text-xs">—</span> : <span className={`text-xs tnum px-1.5 py-0.5 rounded-md ${sysOf(l) !== c ? "bg-warn/15 text-warn font-semibold" : ""}`}>{c}</span>; } }] : []),
    { key: "counted", label: round2 ? L("นับซ้ำ", "Recount", "复盘") : L("นับได้", "Counted", "实盘"), w: 170, type: "number", center: true, interactive: true, text: (l) => String(enteredQty(l) ?? ""), total: String(sumOf(enteredQty)),
      render: (l) => {
        const e = edits[l.product_id];
        if (!canEditLine(l)) return <span className="text-xs tnum font-medium">{enteredQty(l) ?? "—"}</span>;
        if (l.track_serial) { const n = snsOf(l).length; return <button data-guide="pos-count-sn" onClick={() => setFocusPid(l.product_id)} className={`h-9 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1.5 ${isDone(l) ? "border-brand/40 text-brand" : "border-dashed border-line text-muted"}`}><ScanLine size={13} />{isDone(l) ? `${n} SN` : L("สแกน SN", "Scan SN", "扫SN")}</button>; }
        return <span className="inline-flex items-center gap-1"><Input data-guide="pos-count-qty" value={e?.qty ?? (e?.skip !== undefined ? "" : curQty(l) ?? "")} inputMode="decimal" placeholder={L("ยังไม่นับ", "blank", "未盘")}
          onChange={(ev) => { const val = ev.target.value.replace(/[^\d.]/g, ""); setEdits((x) => ({ ...x, [l.product_id]: { qty: val } })); }}
          className={`!h-9 w-20 text-center tnum ${isDone(l) ? "" : "border-dashed"}`} /></span>;
      } },
    ...(editable && !hidden ? [{ key: "est", label: L("ต่าง", "Diff", "差异"), w: 96, type: "number" as const, center: true, text: (l: Line) => String(stOf(l).d ?? ""), render: (l: Line) => <DiffChip st={stOf(l)} L={L} /> }] : []),
    ...(reviewing ? [
      { key: "var", label: L("ผลต่าง", "Var.", "差异"), w: 84, type: "number" as const, right: true, text: (l: Line) => (l.skipped ? "" : String(n0(l.variance))),
        render: (l: Line) => { const v = n0(l.variance); return <span className={`font-semibold text-xs ${l.skipped ? "text-muted" : v < 0 ? "text-danger" : v > 0 ? "text-ok" : "text-muted"}`}>{l.skipped ? L("ข้าม", "skip", "跳") : v > 0 ? `+${v}` : v}</span>; } },
      { key: "value", label: L("มูลค่า", "Value", "金额"), w: 100, type: "number" as const, right: true, text: (l: Line) => (l.skipped || !n0(l.variance) ? "" : String(n0(l.variance_value))), render: (l: Line) => <span className="text-xs">{l.skipped || !n0(l.variance) ? "—" : `฿${baht(n0(l.variance_value))}`}</span> },
    ] : []),
    { key: "files", label: L("ไฟล์", "Files", "附件"), w: 64, center: true, noExport: true, text: (l) => String(fileCount[l.product_id] ?? ""), render: (l) => fileCount[l.product_id] ? <span className="text-[11px] text-brand inline-flex items-center gap-0.5"><Paperclip size={11} />{fileCount[l.product_id]}</span> : <span className="text-muted/50 text-[11px]">—</span> },
    { key: "by", label: L("ผู้นับ · เวลา", "Counted by · time", "盘点人 · 时间"), w: 150, text: (l) => [l.count1_by ? name(l.count1_by) : "", l.count2_by ? name(l.count2_by) : ""].filter(Boolean).join(" / "),
      render: (l) => <span className="block text-[11px] text-muted leading-snug">{l.count1_by ? <>{name(l.count1_by)} · {hhmm(l.count1_at)}</> : "—"}{l.count2_by ? <span className="block">↻ {name(l.count2_by)} · {hhmm(l.count2_at)}</span> : null}</span> },
  ];

  const steps = [{ k: "counting", label: L("นับรอบแรก", "Count", "初盘") }, { k: "recount", label: L("นับซ้ำ", "Recount", "复盘") }, { k: "review", label: L("หัวหน้าตรวจ", "Review", "审核") }, { k: "approved", label: s.ow_linked ? L("อนุมัติ (รายงาน OW)", "Approve (OW)", "批准") : L("อนุมัติ + ปรับสต๊อก", "Approve & post", "批准过账") }];
  const at = ["counting", "recount", "review", "approved"].indexOf(s.status);
  const due = run ? Date.parse(run.due_at) : null;
  const late = !!due && editable && tick > due;
  const snAll = lines.flatMap((l) => (l.sn_check ?? []).map((c) => ({ ...c, sku: l.sku })));
  const soldPresent = snAll.filter((c) => c.verdict === "sold");
  const recentLog = log.slice(0, 200);

  // ═════ แผงสินค้าที่เลือก (ในหน้า) ═════
  const panel = focusLine ? (() => {
    const l = focusLine, g = gOf(l), e = expOf(l), st = stOf(l), ok = canEditLine(l);
    const units = l.track_serial ? snsOf(l) : [];
    const qtyLog = log.filter((x) => x.pid === l.product_id && x.r === "qty");
    const r = reasonOf(l);
    const lf2 = filesOf(l.product_id);
    return (
      <section data-guide="pos-count-panel" className="card p-4 space-y-3 ring-1 ring-brand/30">
        <div className="flex items-start gap-2">
          <span className="w-10 h-10 rounded-xl bg-brand/10 text-brand grid place-items-center shrink-0">{l.track_serial ? <ScanLine size={18} /> : <Package size={18} />}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">{l.name}</p>
            <p className="font-mono text-[11px] text-muted">{l.sku}{l.track_serial ? " · SN" : ""}</p>
          </div>
          <button type="button" onClick={() => setFocusPid(null)} aria-label={L("ปิดแผง", "Close panel", "关闭")} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 text-muted"><X size={16} /></button>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-surface2/70 p-2"><p className="text-[10.5px] text-muted">{L("ควรมี", "Expected", "应有")}</p>{hidden ? <p className="text-sm text-muted inline-flex items-center gap-1"><EyeOff size={12} />Blind</p> : <ExpectedCell exp={e} g={g} L={L} onWhy={gmap ? () => setWhy(l) : undefined} compact />}</div>
          <div className="rounded-xl bg-surface2/70 p-2"><p className="text-[10.5px] text-muted">{L("นับได้", "Counted", "实盘")}</p><p className="text-xl font-semibold tnum">{enteredQty(l) ?? "—"}</p></div>
          <div className="rounded-xl bg-surface2/70 p-2"><p className="text-[10.5px] text-muted">{L("ต่าง", "Diff", "差异")}</p><div className="pt-1">{hidden ? <span className="text-muted text-xs">—</span> : <DiffChip st={st} L={L} />}</div></div>
        </div>
        {!l.track_serial && ok ? (
          <div className="flex items-center justify-center gap-2">
            <button type="button" aria-label="−1" onClick={() => setEdits((x) => ({ ...x, [l.product_id]: { qty: String(Math.max(0, (Number(x[l.product_id]?.qty ?? curQty(l) ?? 0) || 0) - 1)) } }))} className="h-12 w-12 rounded-xl border border-line grid place-items-center"><Minus size={18} /></button>
            <Input value={edits[l.product_id]?.qty ?? curQty(l) ?? ""} inputMode="decimal" placeholder={L("นับได้", "count", "实盘")} aria-label={L("จำนวนที่นับได้", "Counted qty", "实盘数量")}
              onChange={(ev) => setEdits((x) => ({ ...x, [l.product_id]: { qty: ev.target.value.replace(/[^\d.]/g, "") } }))} className="!h-12 w-28 text-center tnum text-lg" />
            <button type="button" aria-label="+1" onClick={() => setEdits((x) => ({ ...x, [l.product_id]: { qty: String((Number(x[l.product_id]?.qty ?? curQty(l) ?? 0) || 0) + 1) } }))} className="h-12 w-12 rounded-xl border border-line grid place-items-center"><Plus size={18} /></button>
          </div>
        ) : null}
        {l.track_serial && g && !hidden ? <div data-guide="pos-count-sn-checklist"><SnChecklist g={g} scanned={units} sku={l.sku} lookups={lookups} L={L} /></div> : null}
        {l.track_serial ? (
          <div>
            <p className="text-[12px] font-medium mb-1.5 flex items-center gap-1"><ListChecks size={13} />{L(`รายชิ้นที่นับ (${units.length})`, `Units counted (${units.length})`, `已盘单件 (${units.length})`)}</p>
            {units.length ? <div className="max-h-56 overflow-auto rounded-xl border border-line divide-y divide-line">{units.map((sn) => (
              <div key={sn} className="flex items-center gap-2 px-3 py-1.5 text-xs"><span className="font-mono flex-1 truncate">{sn}</span>
                {gmap && g?.sns_now && !g.sns_now.some((x) => x.sn === sn) ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-warn/15 text-warn">{L("นอกรายการ", "off-list", "清单外")}</span> : null}
                {ok ? <button type="button" onClick={() => removeSn(l, sn)} aria-label={L(`ลบ ${sn}`, `Remove ${sn}`, `删除 ${sn}`)} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10"><X size={14} /></button> : null}</div>
            ))}</div> : <p className="text-[12px] text-muted">{L("ยังไม่ได้สแกน — ยิง SN ในช่องสแกนด้านบนได้เลย (สินค้านี้ถูกเลือกอยู่)", "Nothing scanned yet — scan SNs in the box above (this product is selected)", "尚未扫描 — 直接在上方扫描")}</p>}
            {ok ? <SnTypeIn onAdd={(sn) => { if (snsOf(l).includes(sn)) { setLast({ tone: "danger", text: L(`✕ ซ้ำ: ${sn}`, `✕ Duplicate: ${sn}`, `✕ 重复：${sn}`) }); feedback("dup", mute); return; } addSn(l, sn, gmap && g?.sns_now && !g.sns_now.some((x) => x.sn === sn) ? "extra" : "ok"); }} L={L} /> : null}
          </div>
        ) : qtyLog.length ? (
          <div>
            <p className="text-[12px] font-medium mb-1.5">{L(`ยิงบาร์โค้ด ${qtyLog.length} ครั้ง`, `${qtyLog.length} barcode scan(s)`, `扫码 ${qtyLog.length} 次`)}</p>
            <div className="max-h-40 overflow-auto rounded-xl border border-line divide-y divide-line">{qtyLog.map((x) => (
              <div key={x.id} className="flex items-center gap-2 px-3 py-1.5 text-xs"><span className="tnum text-muted">{hms(x.t)}</span><span className="font-mono flex-1 truncate">{x.code}</span><span className="text-ok">+1</span>
                {ok ? <button type="button" onClick={() => removeEntry(x)} aria-label={L("ลบชิ้นนี้", "Remove this unit", "删除此件")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10"><X size={14} /></button> : null}</div>
            ))}</div>
          </div>
        ) : null}
        {/* เหตุผลผลต่าง */}
        <div data-guide="pos-count-reason" className={`rounded-xl border p-3 space-y-2 ${needReason(l) ? "border-warn/50 bg-warn/[0.06]" : "border-line"}`}>
          <p className="text-[12.5px] font-medium flex items-center gap-1.5"><MessageSquareWarning size={14} />{L("เหตุผลที่ไม่ตรง / ไม่ได้นับ", "Reason for difference", "差异原因")}
            {needReason(l) ? <span className="text-[10.5px] text-warn font-normal">{L("· ต้องระบุก่อนส่งตรวจ", "· required before submitting", "· 提交前必填")}</span> : hidden ? <span className="text-[10.5px] text-muted font-normal">{L("· ไม่บังคับ (Blind)", "· optional (blind)", "· 可选")}</span> : null}</p>
          <div className="flex flex-wrap gap-1.5">{REASONS(L).map((x) => (
            <button key={x.code} type="button" disabled={!ok} onClick={() => setReasons((cur) => ({ ...cur, [l.product_id]: r?.code === x.code ? null : { code: x.code, text: r?.text ?? "" } }))}
              className={`h-9 px-3 rounded-full border text-[12px] ${r?.code === x.code ? "bg-brand text-brandInk border-brand" : "border-line hover:bg-surface2"} disabled:opacity-60`}>{x.label}</button>
          ))}</div>
          <textarea value={r?.text ?? ""} disabled={!ok} rows={2} maxLength={500} placeholder={L("อธิบายเพิ่ม เช่น กล่องบุบ เครื่องอยู่ที่ร้านซ่อม…", "More detail, e.g. box crushed, unit at repair shop…", "补充说明")}
            onChange={(ev) => setReasons((cur) => ({ ...cur, [l.product_id]: { code: r?.code ?? "other", text: ev.target.value } }))}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-brand/60 disabled:opacity-60" />
          {r?.by ? <p className="text-[10.5px] text-muted">{L("บันทึกโดย", "By", "记录人")} {name(r.by)} · {fmtDate(r.at ?? null)}</p> : null}
        </div>
        {/* ไฟล์แนบรายสินค้า */}
        <div data-guide="pos-count-files"><FileBox L={L} files={lf2} busy={uploading === l.product_id} canAdd={canAttach} onAdd={(f) => void upload(f, l.product_id)} onRemove={(f) => void removeFile(f)} fmtDate={fmtDate} /></div>
        {ok && !round2 ? <Button variant="ghost" className="w-full" onClick={() => { setSkipFor(l); setSkipReason(edits[l.product_id]?.skip ?? l.skip_reason ?? ""); }}><SkipForward size={14} /> {L("ไม่ได้นับรายการนี้ (ระบุเหตุผล)", "Mark as not counted (with reason)", "标记未盘（填原因）")}</Button> : null}
      </section>
    );
  })() : null;

  const logBox = editable || log.length ? (
    <section data-guide="pos-count-log" className="card p-3 space-y-2">
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold flex-1 flex items-center gap-1.5"><Barcode size={15} />{L("บันทึกการสแกน", "Scan log", "扫描记录")} <span className="text-muted font-normal tnum">({log.length})</span></p>
        {pendSize(pend) ? <span className="text-[10.5px] text-muted">{L(`รอส่ง ${pendSize(pend)}`, `${pendSize(pend)} pending`, `待同步 ${pendSize(pend)}`)}</span> : null}
      </div>
      {recentLog.length ? (
        <ul className="max-h-[42vh] overflow-auto divide-y divide-line rounded-xl border border-line">
          {recentLog.map((x) => {
            const l = x.pid ? lines.find((y) => y.product_id === x.pid) : undefined;
            const chip = x.r === "ok" ? ["bg-ok/12 text-ok", L("✓ ตรงรายการ", "✓ On list", "✓ 在清单")] : x.r === "qty" ? ["bg-ok/12 text-ok", "+1"] : x.r === "extra" ? ["bg-warn/15 text-warn", L("⚠ นอกรายการ", "⚠ Off-list", "⚠ 清单外")]
              : x.r === "dup" ? ["bg-danger/12 text-danger", L("✕ ซ้ำ ไม่นับ", "✕ Dup, ignored", "✕ 重复")] : ["bg-surface2 text-muted", L("? ไม่พบ", "? Not found", "? 未找到")];
            return (
              <li key={x.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[12px]">
                <span className="tnum text-[10.5px] text-muted w-14 shrink-0">{hms(x.t)}</span>
                <button type="button" disabled={!l} onClick={() => l && setFocusPid(l.product_id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-mono">{x.sn ?? x.code}</span>
                  <span className="block truncate text-[10.5px] text-muted">{l ? `${l.sku} · ${l.name}` : x.note ?? "—"}{x.note && l ? ` · ${x.note}` : ""}</span>
                </button>
                <span className={`text-[10.5px] px-1.5 py-0.5 rounded-md whitespace-nowrap ${chip[0]}`}>{chip[1]}</span>
                {editable ? <button type="button" onClick={() => removeEntry(x)} aria-label={L("ลบชิ้นนี้", "Remove this unit", "删除此件")} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 shrink-0"><X size={14} /></button> : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-[12px] text-muted">{L("ยังไม่มีการสแกน — ยิงบาร์โค้ด/SN ต่อเนื่องได้เลย ระบบแยกสินค้าและนับให้เอง", "No scans yet — scan barcodes/SNs continuously; we sort and count them", "尚无扫描 — 连续扫描即可")}</p>}
    </section>
  ) : null;

  return (
    <PosPage
      title={<span className="font-mono">{s.count_no}</span>}
      icon={<button onClick={back} className="p-1 rounded-lg hover:bg-surface2" aria-label={L("กลับ", "Back", "返回")}><ArrowLeft size={18} /></button>}
      actions={<>
        <Badge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Badge>
        {editable ? <span className="text-[11px] text-muted hidden md:inline-flex items-center gap-1">{offline ? <><WifiOff size={12} className="text-warn" />{L(`ออฟไลน์ — เก็บในเครื่อง ${dirty} รายการ`, `Offline — ${dirty} kept on device`, `离线 — 本机暂存 ${dirty}`)}</> : dirty ? L("กำลังบันทึก…", "Saving…", "保存中…") : savedAt ? L(`บันทึกแล้ว ${savedAt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`, "Saved", "已保存") : ""}</span> : null}
        {editable ? <Button variant="soft" className="hidden sm:inline-flex" loading={busy === "save"} disabled={!dirty} onClick={() => void save(false)}><Save size={15} /> {L("บันทึก", "Save", "保存")}</Button> : null}
        {editable ? <Button data-guide="pos-count-submit" className="hidden sm:inline-flex" variant="primary" loading={busy === "submit"} disabled={myRecountBlocked && !dirty} onClick={trySubmit}><Send size={15} /> {L("ส่งตรวจ", "Submit", "提交")}</Button> : null}
        {s.status === "review" && canApprove ? <Button data-guide="pos-count-approve" variant="ok" onClick={() => setApproveOpen(true)}><CheckCircle2 size={15} /> {L("อนุมัติ", "Approve", "批准")}</Button> : null}
        {editable || s.status === "review" ? <Button variant="ghost" onClick={() => setCancelOpen(true)} title={L("ยกเลิกรอบนับ", "Cancel count", "取消")} aria-label={L("ยกเลิกรอบนับ", "Cancel count", "取消")}><XCircle size={15} /></Button> : null}
      </>}
    >
      <div className="w-full px-4 sm:px-6 py-4 space-y-3">
        {/* หัวรอบ: สาขา · ชื่อรอบ · ยอด ณ วันที่ · แบบนับ · โหมด · ความคืบหน้า · เวลาครบ */}
        <section data-guide="pos-count-head" className="card p-4 space-y-3">
          <div className="flex items-start gap-3 flex-wrap">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] text-muted flex items-center gap-1.5 flex-wrap"><Store size={13} />{data.branch?.name ?? "—"}<span>·</span><CalendarClock size={13} />{run?.plan_name || L("รอบที่เปิดเอง", "Ad-hoc count", "自行开盘")}</p>
              <p className="text-lg sm:text-xl font-semibold mt-0.5">{L(`ยอด ณ วันที่ ${asOfDate} เวลา ${hhmm(s.created_at)} น.`, `Stock as of ${asOfDate} ${hhmm(s.created_at)}`, `截至 ${asOfDate} ${hhmm(s.created_at)} 的库存`)}</p>
              <p className="text-[11.5px] text-muted">{s.mode === "cutoff" ? L("ขายต่อได้ระหว่างนับ — ระบบปรับ “ควรมี” ตามการขาย/รับ/โอนหลังเวลานี้ให้เอง", "Selling continues — “expected” adjusts for sales/receipts/transfers after this time", "可继续销售 — 应有数随之后的变动自动调整") : L("ล็อกสต๊อก — สินค้าในรอบขาย/รับ/โอนไม่ได้จนกว่าจะจบรอบ", "Frozen — items can't be sold/received/transferred until the count ends", "已冻结 — 结束前不能销售/收货/调拨")}</p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11.5px]">
              <span className={`px-2 py-1 rounded-lg inline-flex items-center gap-1 ${boxMode ? "bg-teal-500/12 text-teal-700 dark:text-teal-300" : "bg-info/12"}`}>{boxMode ? <><Package size={12} />{L("นับแบบกล่อง", "Box count", "按箱")}</> : <><ScanLine size={12} />{L("นับแบบ SN", "Serial count", "序列号")}</>}</span>
              <span className="px-2 py-1 rounded-lg bg-surface2 inline-flex items-center gap-1">{s.mode === "freeze" ? <><Lock size={12} />Freeze</> : <><Clock size={12} />Cut-off</>}</span>
              <span className={`px-2 py-1 rounded-lg inline-flex items-center gap-1 ${hidden || s.blind ? "bg-surface2" : "bg-brand/10 text-brand"}`}>{s.blind ? <><EyeOff size={12} />{L("ไม่เห็นยอด (Blind)", "Blind", "盲盘")}</> : <><Eye size={12} />{L("มีรายการให้ตรวจ", "Guided", "引导")}</>}</span>
              {due ? <span className={`px-2 py-1 rounded-lg inline-flex items-center gap-1 ${late ? "bg-danger/12 text-danger font-medium" : "bg-surface2"}`}><Clock size={12} />{editable ? (late ? L(`เลยมา ${dur(tick - due)}`, `${dur(tick - due)} overdue`, `超时 ${dur(tick - due)}`) : L(`เหลือ ${dur(due - tick)}`, `${dur(due - tick)} left`, `剩 ${dur(due - tick)}`)) : L(`ครบ ${hhmm(run!.due_at)}`, `due ${hhmm(run!.due_at)}`, `截止 ${hhmm(run!.due_at)}`)}</span> : null}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex-1 h-2.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${myPct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${myPct}%` }} /></span>
            <span className="text-[12px] tnum shrink-0">{L(`นับแล้ว ${myDone}/${myLines}`, `${myDone}/${myLines} counted`, `已盘 ${myDone}/${myLines}`)} · {myPct}%</span>
          </div>
          {s.status !== "cancelled" ? (
            <div className="flex items-center gap-2 overflow-x-auto text-[11.5px]">
              {steps.map((st, i) => { const done = i < at || s.status === "approved", cur = i === at && s.status !== "approved"; return (
                <span key={st.k} className="flex items-center gap-1.5 shrink-0"><span className={`h-6 w-6 rounded-full grid place-items-center text-[11px] font-semibold ${done ? "bg-ok text-white" : cur ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{done ? "✓" : i + 1}</span><span className={cur ? "font-semibold" : "text-muted"}>{st.label}</span>{i < steps.length - 1 ? <span className="w-6 h-px bg-line" /> : null}</span>); })}
            </div>
          ) : <p className="text-[12.5px]">{L("ยกเลิกโดย", "Cancelled by", "取消人")} {name(s.cancelled_by)} · {fmtDate(s.cancelled_at)} — “{s.cancel_reason}” · {L("ไม่มีการปรับสต๊อก", "No stock change", "未调整库存")}</p>}
        </section>

        {s.status === "review" ? <div className="rounded-xl border border-brand/30 bg-brand/5 px-4 py-3 text-[13px]">{L("ส่งตรวจแล้ว — รอหัวหน้า/ผู้ดูแลสาขาตรวจที่หลังบ้าน (อนุมัติ / สั่งนับซ้ำบางรายการ / ไม่อนุมัติ)", "Submitted — waiting for a supervisor to review in the back office (approve / recount some lines / reject)", "已提交 — 等待主管在后台审核")}</div> : null}
        {s.status === "recount" ? <div className="rounded-xl border border-warn/40 bg-warn/8 px-4 py-3 text-[13px]">{myRecountBlocked ? L("รายการที่ต้องนับซ้ำต้องให้พนักงานคนอื่นนับ", "Another staff member must recount", "需他人复盘") : L(`นับซ้ำ ${lines.filter((l) => l.needs_recount).length} รายการที่ไฮไลต์ แล้วกด “ส่งตรวจ”`, "Recount the highlighted lines, then submit", "复盘高亮项后提交")}</div> : null}
        {s.status === "approved" ? (
          <div className="rounded-xl border border-ok/30 bg-ok/5 px-4 py-3 text-[13px]">{L("อนุมัติโดย", "Approved by", "批准人")} <b>{name(s.approved_by)}</b> · {fmtDate(s.approved_at)} · {s.posted ? L(`ปรับสต๊อก ${n0(s.result?.adjusted_lines)} รายการ`, `Posted ${n0(s.result?.adjusted_lines)} line(s)`, "已过账") : L("สาขาผูก OneWarehouse — ปรับใน OneWarehouse ตามรายงานนี้", "OW branch — adjust in OneWarehouse", "请在中央仓调整")}</div>
        ) : null}

        {/* โหมดการนับ */}
        {editable ? (
          <div data-guide="pos-count-mode-strip" className={`rounded-xl border px-4 py-2.5 text-[12.5px] leading-relaxed flex items-start gap-2 flex-wrap ${hidden ? "border-line bg-surface2/50" : "border-brand/25 bg-brand/[0.04]"}`}>
            {hidden ? <EyeOff size={15} className="shrink-0 mt-0.5" /> : <Eye size={15} className="shrink-0 mt-0.5 text-brand" />}
            <span className="flex-1 min-w-[220px]">
              {hidden ? <><b>{L("โหมดไม่เห็นยอด (Blind)", "Blind mode", "盲盘模式")}</b> — {L("นับตามที่เห็นจริง · ยิง SKU เพื่อเลือกสินค้า แล้วยิง SN ต่อ · ยอดที่ควรมีและ SN ที่ขาด/เกินจะแสดงหลังส่งตรวจ", "count what you see · scan a SKU to pick the product, then its SNs · expected qty and SN gaps appear after submission", "按实物盘点 · 先扫 SKU 再扫 SN · 提交后显示应有数")}</>
                : <><b>{L("โหมดมีรายการให้ตรวจ", "Guided mode", "引导模式")}</b> — {L("“ควรมี” = ยอดในระบบ ปรับตามการขาย/รับ/โอนระหว่างนับ · สินค้า SN ใช้รายการ SN เป็นควรมี · ไม่ตรงต้องใส่เหตุผล", "“Expected” = system qty adjusted for movements during the count · SN items use the SN list · mismatches need a reason", "“应有”随盘点期间变动调整 · SN 商品按 SN 清单 · 不符需填原因")}
                  {gAt ? <span className="text-muted"> · {L("อัปเดต", "updated", "更新于")} {hhmm(gAt)}</span> : null}
                  {soldDuring > 0 ? <span className="block text-info font-medium">{L(`ระหว่างนับขายไปแล้ว ${soldDuring} ชิ้น — หักออกจาก “ควรมี” แล้ว`, `${soldDuring} unit(s) sold during the count — already deducted`, `盘点期间已售 ${soldDuring} 件 — 已扣除`)}</span> : null}
                  {ledgerIssues ? <span className="block text-warn">{L(`${ledgerIssues} รายการยอดในสมุดไม่ตรงยอดระบบ (⚠) — นับตามจริงแล้วแจ้งหัวหน้า`, `${ledgerIssues} line(s) ledger ≠ system (⚠) — count as-is and tell a supervisor`, `${ledgerIssues} 项账面不符`)}</span> : null}
                  {gErr ? <span className="block text-danger">{gErr}</span> : null}</>}
            </span>
            {canApprove ? <Button size="sm" variant="ghost" loading={modeBusy} onClick={() => void switchMode(!hidden)}>{hidden ? <><Eye size={13} /> {L("เปลี่ยนเป็นมีรายการให้ตรวจ", "Switch to guided", "切换为引导")}</> : <><EyeOff size={13} /> {L("เปลี่ยนเป็น Blind", "Switch to blind", "切换为盲盘")}</>}</Button> : null}
          </div>
        ) : null}

        {/* ช่องสแกนต่อเนื่อง */}
        {editable ? (
          <form data-guide="pos-count-scanbar" onSubmit={(e) => { e.preventDefault(); enqueue(scan); setScan(""); }} className="card p-3 space-y-2 sticky top-0 z-[15] sm:static">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Barcode size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <Input ref={scanRef} value={scan} autoFocus onChange={(e) => { const v = e.target.value; if (/[\r\n\t]/.test(v)) { enqueue(v); setScan(""); } else setScan(v); }} enterKeyHint="go" autoComplete="off" autoCapitalize="characters" spellCheck={false}
                  placeholder={focusLine?.track_serial ? L(`ยิง SN ของ ${focusLine.sku} ต่อเนื่อง หรือยิงสินค้าอื่น`, `Keep scanning SNs of ${focusLine.sku}, or another product`, `继续扫 ${focusLine.sku} 的 SN`) : L("ยิงบาร์โค้ด / SKU / SN ต่อเนื่อง — ระบบแยกสินค้าและนับให้", "Scan barcodes / SKUs / SNs continuously — we sort and count", "连续扫描条码/SKU/SN")}
                  className="!h-12 pl-11 text-[15px] font-mono placeholder:font-sans" aria-label={L("ช่องสแกน", "Scan", "扫描")} />
              </div>
              <Button type="button" variant="ghost" className="!h-12 !px-3" onClick={toggleMute} aria-label={mute ? L("เปิดเสียง", "Unmute", "开声音") : L("ปิดเสียง", "Mute", "静音")} title={mute ? L("เปิดเสียง", "Unmute", "开声音") : L("ปิดเสียง", "Mute", "静音")}>{mute ? <VolumeX size={17} /> : <Volume2 size={17} />}</Button>
              <Button type="submit" variant="primary" className="!h-12 px-4"><ScanLine size={16} /> <span className="hidden sm:inline">{L("ตกลง", "Enter", "确定")}</span></Button>
            </div>
            {last ? <p role="status" aria-live="polite" className={`text-[13px] rounded-lg px-2.5 py-1.5 font-medium ${last.tone === "ok" ? "bg-ok/10 text-ok" : last.tone === "warn" ? "bg-warn/12 text-warn" : last.tone === "danger" ? "bg-danger/10 text-danger" : "bg-info/10 text-ink"}`}>{last.text}</p> : null}
            {focusLine ? <p className="text-[11.5px] text-muted flex items-center gap-1"><MapPin size={11} />{L("กำลังเลือก", "Selected", "当前")}: <b className="text-ink">{focusLine.sku}</b> · {focusLine.name}</p> : null}
          </form>
        ) : null}

        {showOw ? <p data-guide="count-ow-col" className={`text-[12px] flex items-center gap-1.5 ${ow.ok === false ? "text-warn" : "text-muted"}`}><Warehouse size={13} />{ow.ok === false ? `${L("อ่านยอดคลังกลางไม่ได้", "Couldn't read central warehouse", "无法读取中央仓")}${ow.reason ? ` (${ow.reason})` : ""}` : L("คอลัมน์ “คลังกลาง” = ยอดใน OneWarehouse/JST − บิลที่ JST ยังไม่ตัด · ช่องสีส้ม = ไม่ตรงกับ POS · อ่านอย่างเดียว", "“Central WH” = OneWarehouse/JST on-hand − bills not yet deducted · orange = differs from POS · read-only", "“中央仓” = OW/JST 库存 − 未同步单据")}</p> : null}
        {soldPresent.length ? <div role="alert" className="rounded-xl border border-danger/40 bg-danger/8 px-3 py-2.5 text-[12.5px] text-danger"><b>{L(`พบ ${soldPresent.length} SN ที่ระบบบันทึกว่าขายแล้ว แต่ยังอยู่ในร้าน`, `${soldPresent.length} SN recorded as sold are still in store`, "已售SN仍在店内")}</b>: {soldPresent.map((c) => `${c.sn}${c.ref ? ` (${c.ref})` : ""}`).join(", ")}</div> : null}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_400px] gap-3 items-start">
          {/* ขวา (มือถือ: ก่อนรายการ): แผงสินค้า + บันทึกการสแกน + ไฟล์แนบของรอบ */}
          <div className="space-y-3 lg:order-2 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-7rem)] lg:overflow-auto">
            {panel}
            {logBox}
            <section className={`card p-3 ${needPhoto && editable ? "ring-1 ring-warn/40" : ""}`}>
              <p className="text-sm font-semibold mb-2 flex items-center gap-1.5"><Camera size={15} />{L("ไฟล์แนบของรอบ", "Count attachments", "本轮附件")} <span className="text-muted font-normal">({filesOf(null).length})</span>
                {run?.require_photo ? <span className="text-[10.5px] font-normal px-1.5 py-0.5 rounded-md bg-warn/12 text-warn">{L("ตารางนี้บังคับแนบรูป", "Required by schedule", "必须附照片")}</span> : null}</p>
              <div data-guide="count-evidence"><FileBox L={L} files={filesOf(null)} busy={uploading === "session"} canAdd={canAttach} onAdd={(f) => void upload(f, null)} onRemove={(f) => void removeFile(f)} fmtDate={fmtDate} /></div>
            </section>
          </div>

          {/* ซ้าย: รายการสินค้า */}
          <div className="space-y-2 lg:order-1 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative sm:w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ", "Search", "搜索")} className="pl-9 !h-10" /></div>
              {editable ? <div className="flex gap-1.5 overflow-x-auto pb-0.5">{filterOpts.map((o) => <CountChip key={o.value} active={lf === o.value} onClick={() => setLf(o.value)} label={o.label} n={o.n} alert={o.value === "reason"} tone={o.value === "reason" ? "danger" : "brand"} />)}</div> : null}
              {reviewing ? <div className="flex gap-1.5"><CountChip active={!varOnly} onClick={() => setVarOnly(false)} label={L("ทั้งหมด", "All", "全部")} tone="brand" /><CountChip active={varOnly} onClick={() => setVarOnly(true)} label={L(`เฉพาะที่ต่าง (${totals.diffLines})`, `Variance only (${totals.diffLines})`, `仅差异 (${totals.diffLines})`)} tone="brand" /></div> : null}
            </div>
            {/* มือถือ: การ์ดรายสินค้า */}
            {editable ? (
              <div data-guide="pos-count-cards" className="sm:hidden space-y-2">
                {shown.slice(0, 200).map((l) => {
                  const st = stOf(l), ex = expOf(l), ok = canEditLine(l);
                  return (
                    <div key={l.product_id} role="button" tabIndex={0} onClick={() => setFocusPid(l.product_id)} onKeyDown={(ev) => { if (ev.key === "Enter") setFocusPid(l.product_id); }}
                      className={`card p-3 space-y-2 text-left ${focusPid === l.product_id ? "!border-brand ring-1 ring-brand/30" : round2 && l.needs_recount ? "!border-warn/50" : needReason(l) ? "!border-warn/50" : st.mism ? "!border-danger/30" : st.d === 0 ? "!border-ok/30" : ""}`}>
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1"><p className="text-[13.5px] font-medium leading-snug">{l.name}{l.track_serial ? <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-surface2 text-muted align-middle">SN</span> : null}</p><p className="font-mono text-[11px] text-muted">{l.sku}</p></div>
                        {fileCount[l.product_id] ? <span className="text-[11px] text-brand inline-flex items-center gap-0.5"><Paperclip size={11} />{fileCount[l.product_id]}</span> : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {gmap ? <div className="min-w-[84px]"><p className="text-[10px] text-muted">{L("ควรมี", "Expected", "应有")}</p><ExpectedCell exp={ex} g={gOf(l)} L={L} compact /></div> : null}
                        <div className="flex-1 flex items-center gap-1.5 justify-end" onClick={(ev) => ev.stopPropagation()}>
                          {ok && !l.track_serial ? (
                            <span className="inline-flex items-center gap-1">
                              <button type="button" aria-label="−1" onClick={() => setEdits((x) => ({ ...x, [l.product_id]: { qty: String(Math.max(0, (Number(x[l.product_id]?.qty ?? curQty(l) ?? 0) || 0) - 1)) } }))} className="h-11 w-10 rounded-xl border border-line text-lg">−</button>
                              <Input value={edits[l.product_id]?.qty ?? (edits[l.product_id]?.skip !== undefined ? "" : curQty(l) ?? "")} inputMode="decimal" placeholder={L("นับได้", "count", "实盘")} aria-label={L("จำนวนที่นับได้", "Counted qty", "实盘数量")}
                                onChange={(ev) => setEdits((x) => ({ ...x, [l.product_id]: { qty: ev.target.value.replace(/[^\d.]/g, "") } }))} className={`!h-11 w-16 text-center tnum text-[15px] ${isDone(l) ? "" : "border-dashed"}`} />
                              <button type="button" aria-label="+1" onClick={() => setEdits((x) => ({ ...x, [l.product_id]: { qty: String((Number(x[l.product_id]?.qty ?? curQty(l) ?? 0) || 0) + 1) } }))} className="h-11 w-10 rounded-xl border border-line text-lg">+</button>
                            </span>
                          ) : <button type="button" onClick={() => setFocusPid(l.product_id)} className={`h-11 px-3 rounded-xl border text-[13px] inline-flex items-center gap-1.5 ${isDone(l) ? "border-brand/40 text-brand" : "border-dashed border-line text-muted"}`}><ScanLine size={15} />{isDone(l) ? `${enteredQty(l) ?? 0} ${l.track_serial ? "SN" : ""}` : L("สแกน SN", "Scan SN", "扫SN")}</button>}
                          {!hidden ? <DiffChip st={st} L={L} /> : null}
                        </div>
                      </div>
                      {reasonChip(l)}
                    </div>
                  );
                })}
                {shown.length > 200 ? <p className="text-[11.5px] text-muted text-center">{L(`แสดง 200 จาก ${shown.length} รายการ — ใช้ช่องสแกน/ค้นหา`, `Showing 200 of ${shown.length} — use scan/search`, `显示 200/${shown.length}`)}</p> : null}
                {!shown.length ? <p className="text-[12.5px] text-muted text-center py-6">{L("ไม่มีรายการตามตัวกรอง", "No lines match", "无匹配")}</p> : null}
              </div>
            ) : null}
            <div className={editable ? "hidden sm:block" : ""}>
              <StoreGrid<Line>
                id={`pos-count-lines-v2-${reviewing ? "r" : editable ? "e" : "v"}`}
                rows={shown} rowKey={(l) => l.product_id} cols={lineCols} sortable={!editable} rowH={46} maxH="max-h-[calc(100dvh-12rem)]"
                onRowClick={(l) => setFocusPid(l.product_id)}
                rowClass={(l) => { const v = n0(l.variance); return `${focusPid === l.product_id ? "bg-brand/[0.07]" : ""} ${round2 && l.needs_recount ? "bg-warn/8" : ""} ${needReason(l) ? "bg-warn/[0.06]" : ""} ${reviewing && v && !l.skipped ? (v < 0 ? "bg-danger/[0.05]" : "bg-ok/[0.05]") : ""}`; }}
                extraRight={reviewing ? <><OpenInSheetButton from={exportXls} disabled={!lines.length} /><button type="button" onClick={exportXls} className="h-10 px-3 rounded-xl bg-ink text-surface text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:opacity-90"><FileDown size={15} /> {L("ดาวน์โหลด Excel", "Export Excel", "导出 Excel")}</button></> : null}
                empty={L("ไม่มีรายการตามตัวกรอง", "No lines match", "无匹配")}
              />
            </div>
          </div>
        </div>
      </div>

      {/* แถบล่างติดจอ (มือถือ) */}
      {editable ? (
        <div data-guide="pos-count-sticky" className="sm:hidden sticky bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-2">
          <div className="flex items-center gap-2 text-[12px]">
            <span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${myPct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${myPct}%` }} /></span>
            <span className="tnum text-muted shrink-0">{myDone}/{myLines}{offline ? ` · ${L("ออฟไลน์", "offline", "离线")}` : dirty ? ` · ${L("รอส่ง", "pending", "待同步")} ${dirty}` : ""}</span>
          </div>
          <div className="flex gap-2">
            <Button variant="soft" className="flex-1 !h-11" loading={busy === "save"} disabled={!dirty} onClick={() => void save(false)}><Save size={15} /> {L("บันทึก", "Save", "保存")}</Button>
            <Button variant="primary" className="flex-[1.4] !h-11" loading={busy === "submit"} disabled={myRecountBlocked && !dirty} onClick={trySubmit}><Send size={15} /> {L("ส่งตรวจ", "Submit", "提交")}{reasonMissing.length ? ` · ⚠${reasonMissing.length}` : ""}</Button>
          </div>
        </div>
      ) : null}

      <ProvenanceDrawer sessionId={s.id} line={why} g={why ? gOf(why) : undefined} central={why ? centralOf(why) : null} openedAt={s.created_at} L={L} onClose={() => setWhy(null)} />

      <Modal open={signOpen} onClose={() => setSignOpen(false)} title={<span className="inline-flex items-center gap-2"><PenLine size={16} /> {L("ยืนยันส่งผลนับ", "Confirm submission", "确认提交")}</span>} size="sm"
        footer={<><Button variant="ghost" onClick={() => setSignOpen(false)}>{L("กลับไปนับต่อ", "Back", "返回")}</Button><Button variant="primary" loading={busy === "submit"} disabled={needPhoto} onClick={() => { setSignOpen(false); void submit(); }}><Send size={15} /> {L("ยืนยันส่งตรวจ", "Confirm & submit", "确认提交")}</Button></>}>
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl bg-surface2/70 p-3">
            <Avatar name={employee ? (employee.nickname || [employee.first_name, employee.last_name].filter(Boolean).join(" ")) : "?"} src={employee?.photo_url ?? undefined} size={44} />
            <div className="min-w-0"><p className="text-[11px] text-muted">{L("ยืนยันส่งผลนับโดย", "Submitted by", "提交人")}</p><p className="text-sm font-semibold truncate">{employee ? [employee.first_name, employee.last_name].filter(Boolean).join(" ") || employee.nickname : "—"}</p><p className="text-[11.5px] text-muted tnum">{new Date(tick).toLocaleString("th-TH", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p></div>
          </div>
          <div className="rounded-xl border border-line px-3 py-2 text-[12.5px] space-y-0.5">
            <p>{s.count_no} · {data.branch?.name ?? ""} · {L(`ยอด ณ ${asOfDate} ${hhmm(s.created_at)}`, `as of ${asOfDate} ${hhmm(s.created_at)}`, `截至 ${asOfDate}`)}</p>
            <p className="text-muted">{L(`นับแล้ว ${myDone}/${myLines} รายการ · สแกน ${log.length} ครั้ง · ไฟล์แนบ ${files?.length ?? 0}`, `${myDone}/${myLines} counted · ${log.length} scans · ${files?.length ?? 0} files`, `已盘 ${myDone}/${myLines} · 扫描 ${log.length} · 附件 ${files?.length ?? 0}`)}</p>
            {todo ? <p className="text-warn">{L(`ยังไม่ได้นับ ${todo} รายการ — ต้องนับหรือกด “ไม่ได้นับ” พร้อมเหตุผลก่อน`, `${todo} line(s) not counted — count them or mark “not counted” with a reason`, `仍有 ${todo} 项未盘`)}</p> : null}
          </div>
          {needPhoto ? <p role="alert" className="rounded-xl border border-warn/40 bg-warn/8 px-3 py-2 text-[12.5px] text-warn">{L("ตารางนี้บังคับแนบรูปอย่างน้อย 1 รูปก่อนส่งตรวจ", "This schedule requires at least 1 photo", "须至少附 1 张照片")}</p> : null}
          <p className="text-[11px] text-muted">{L("ส่งแล้วระบบแจ้งหัวหน้า/ผู้ดูแลสาขาให้ตรวจที่หลังบ้าน · ชื่อผู้นับและเวลาบันทึกจากบัญชีที่ล็อกอินอยู่", "Supervisors are notified to review in the back office · counter names/times come from the logged-in account", "提交后通知主管在后台审核")}</p>
        </div>
      </Modal>

      <Modal open={!!skipFor} onClose={() => setSkipFor(null)} title={L("ไม่ได้นับรายการนี้", "Not counted", "未盘此项")} size="sm"
        footer={<><Button variant="ghost" onClick={() => { if (skipFor) setEdits((x) => { const n = { ...x }; delete n[skipFor.product_id]; return n; }); setSkipFor(null); }}>{L("นับตามปกติ", "Count normally", "正常盘点")}</Button>
          <Button variant="primary" disabled={skipReason.trim().length < 3} onClick={() => { if (skipFor) setEdits((x) => ({ ...x, [skipFor.product_id]: { skip: skipReason.trim() } })); setSkipFor(null); }}>{L("บันทึกว่าไม่ได้นับ", "Mark not counted", "标记未盘")}</Button></>}>
        <p className="text-xs text-muted mb-2">{skipFor?.sku} · {skipFor?.name}</p>
        <Field label={L("เหตุผล (บังคับ)", "Reason (required)", "原因")}><Input autoFocus value={skipReason} onChange={(e) => setSkipReason(e.target.value)} placeholder={L("เช่น ของอยู่ระหว่างซ่อม / เข้าถึงไม่ได้", "e.g. under repair", "例如 维修中")} /></Field>
        <p className="text-[11px] text-muted mt-2">{L("รายการที่ไม่ได้นับจะไม่ถูกปรับสต๊อก และแสดงในรายงานพร้อมเหตุผล", "Not-counted lines aren't adjusted and appear in the report", "未盘项不调整")}</p>
      </Modal>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={L("ยกเลิกรอบนับ", "Cancel count", "取消盘点")} size="sm"
        footer={<><Button variant="ghost" onClick={() => setCancelOpen(false)}>{L("ปิด", "Close", "关闭")}</Button><Button variant="danger" loading={busy === "cancel"} disabled={cancelReason.trim().length < 3} onClick={() => void cancel()}>{L("ยืนยันยกเลิก", "Confirm", "确认")}</Button></>}>
        <p className="text-sm mb-3">{L("ยอดที่นับไว้จะไม่ถูกปรับเข้าสต๊อก", "Counted quantities will not be posted", "不会调整库存")}</p>
        <Field label={L("เหตุผล (บังคับ)", "Reason (required)", "原因")}><Input autoFocus value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} /></Field>
      </Modal>

      <Modal open={approveOpen} onClose={() => setApproveOpen(false)} title={L("ยืนยันอนุมัติผลนับ", "Approve count", "确认批准")} size="sm"
        footer={<><Button variant="ghost" onClick={() => setApproveOpen(false)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="ok" loading={busy === "approve"} onClick={() => void approve()}><CheckCircle2 size={15} /> {L("อนุมัติ", "Approve", "批准")}</Button></>}>
        <div className="rounded-xl bg-surface2 px-3 py-2 tnum text-[13px] space-y-0.5">
          <p>{L("นับขาด", "Short", "盘亏")}: <b className="text-danger">−{baht(totals.minus)}</b> · ฿{baht(totals.vminus)}</p>
          <p>{L("นับเกิน", "Over", "盘盈")}: <b className="text-ok">+{baht(totals.plus)}</b> · ฿{baht(totals.vplus)}</p>
        </div>
      </Modal>
    </PosPage>
  );
}

// ── พิมพ์ SN เอง (เมื่อป้ายเสีย/ยิงไม่ได้) ──
function SnTypeIn({ onAdd, L }: { onAdd: (sn: string) => void; L: Lx }) {
  const [v, setV] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); const sn = v.trim().toUpperCase(); if (sn) onAdd(sn); setV(""); }} className="flex gap-2 mt-2">
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={L("พิมพ์ SN เอง (ป้ายอ่านไม่ได้)", "Type an SN (label unreadable)", "手动输入 SN")} className="!h-10 font-mono placeholder:font-sans" autoCapitalize="characters" spellCheck={false} />
      <Button type="submit" variant="soft" className="!h-10">{L("เพิ่ม", "Add", "添加")}</Button>
    </form>
  );
}

// ── กล่องไฟล์แนบ: รูป/PDF/วิดีโอ/เอกสาร ไม่จำกัดจำนวน · กล้องบนมือถือ · ลบของตัวเองก่อนอนุมัติ ──
export function FileBox({ L, files, busy, canAdd, onAdd, onRemove, fmtDate, guide }: {
  L: Lx; files: FileRow[]; busy: boolean; canAdd: boolean; onAdd: (f: File[]) => void; onRemove: (f: FileRow) => void; fmtDate: (s: string | null) => string; guide?: string;
}) {
  const cam = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  return (
    <div data-guide={guide} className="space-y-2">
      {canAdd ? (
        <div className="flex gap-2">
          <Button size="sm" variant="primary" loading={busy} onClick={() => cam.current?.click()}><Camera size={14} /> {L("ถ่ายรูป", "Take photo", "拍照")}</Button>
          <Button size="sm" variant="soft" disabled={busy} onClick={() => pick.current?.click()}><Paperclip size={14} /> {L("แนบไฟล์ (ไม่จำกัด)", "Attach files (unlimited)", "附加文件（不限）")}</Button>
        </div>
      ) : null}
      {files.length ? (
        <div className="grid grid-cols-3 gap-2">
          {files.map((f) => {
            const img = (f.mime ?? "").startsWith("image/"), vid = (f.mime ?? "").startsWith("video/");
            return (
              <figure key={f.id} className="rounded-xl border border-line overflow-hidden bg-surface2/40 flex flex-col">
                <a href={f.url ?? undefined} target="_blank" rel="noreferrer" className="block aspect-square bg-surface2 grid place-items-center">
                  {img && f.url ? <img src={f.url} alt={f.file_name ?? L("ไฟล์แนบ", "Attachment", "附件")} className="w-full h-full object-cover" loading="lazy" /> : vid ? <Film size={26} className="text-muted" /> : <FileText size={26} className="text-muted" />}
                </a>
                <figcaption className="px-1.5 py-1 text-[10px] leading-snug">
                  <span className="block truncate" title={f.file_name ?? ""}>{f.file_name ?? (img ? L("รูป", "Photo", "照片") : L("ไฟล์", "File", "文件"))}</span>
                  <span className="block text-muted truncate">{fileSize(f.size_bytes)}{f.taken_by_name ? ` · ${f.taken_by_name}` : ""}</span>
                  <span className="block text-muted tnum">{fmtDate(f.taken_at)}</span>
                  {f.can_delete ? <button type="button" onClick={() => onRemove(f)} className="text-danger inline-flex items-center gap-0.5 hover:underline"><Trash2 size={10} />{L("ลบ", "Delete", "删除")}</button> : null}
                </figcaption>
              </figure>
            );
          })}
        </div>
      ) : <p className="text-[11.5px] text-muted">{L("ยังไม่มีไฟล์ — แนบรูปชั้นวาง/กล่อง/ป้าย SN หรือเอกสาร (PDF/วิดีโอสั้น) เป็นหลักฐาน", "No files yet — attach shelf/box/SN-label photos or documents (PDF/short video)", "暂无附件")}</p>}
      <input ref={cam} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => { onAdd(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      <input ref={pick} type="file" multiple accept="image/*,video/*,application/pdf,.pdf,.xlsx,.xls,.csv,.doc,.docx,.txt" className="hidden" onChange={(e) => { onAdd(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </div>
  );
}

// ── ป้ายผลต่างสด: ครบ / ขาด / เกิน / SN ไม่ตรง ──
function DiffChip({ st, L }: { st: { d: number | null; mism: boolean; missing?: string[]; extra?: string[] }; L: Lx }) {
  if (st.d === null) return <span className="text-muted/60 text-xs">—</span>;
  if (!st.mism) return <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-ok/12 text-ok whitespace-nowrap">✓ {L("ครบ", "OK", "一致")}</span>;
  if (st.d === 0) return <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-warn/15 text-warn whitespace-nowrap">{L("SN ไม่ตรง", "SN differ", "SN 不符")}</span>;
  return <span className={`text-[11.5px] font-semibold px-2 py-0.5 rounded-full tnum whitespace-nowrap ${st.d < 0 ? "bg-danger/12 text-danger" : "bg-warn/15 text-warn"}`}>{st.d > 0 ? `+${st.d}` : st.d}</span>;
}
