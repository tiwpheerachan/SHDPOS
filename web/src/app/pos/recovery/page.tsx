"use client";
// =====================================================================
// /pos/recovery — ตรวจรายการรับชำระ (กันเก็บเงินซ้ำ)
//   ตารางสไตล์หลังบ้าน (components/pos/recovery-sheet) · คัดแยกก่อน: "ต้องจัดการตอนนี้" (กำลังรับชำระ/หมดเวลาจอง/มีรับชำระค้าง/เครื่องนี้ค้างบิลที่บันทึกแล้ว)
//   → "บันทึกกลางแล้ว" (รายการปกติ แถวกะทัดรัด + รับทราบทั้งหมด) → "ยกเลิกก่อนรับเงิน"
//   การกระทำเดิมคงไว้ทั้งหมด: release (POST /api/pos/checkout action=release) + acknowledge (ล้างในเครื่อง)
//   สถานะ "รับทราบแล้ว" จำไว้ในเครื่อง (shdpos.recovery.ack:*) เพื่อจัดลำดับเท่านั้น ไม่ส่งเซิร์ฟเวอร์
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  RefreshCw,
  ShieldCheck,
  Clock3,
  AlertTriangle,
  ReceiptText,
  Search,
  Info,
  ChevronDown,
  X,
  CheckCircle2,
  Hourglass,
  Ban,
  CircleAlert,
  Layers,
} from "lucide-react";
import { useSession } from "@/lib/store/session";
import { useCart } from "@/lib/store/cart";
import { useI18n } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { Card, Button, EmptyState, Spinner } from "@/components/ui";
import { formatTHB } from "@/lib/money";
import { isLiveMode } from "@/lib/supabase/client";
import { checkoutRequest, clearCheckoutIdentity } from "@/lib/checkout";
import { PosPage } from "@/components/pos/page-shell";
import { RecoveryDetail } from "@/components/pos/recovery-detail";
import { RecoverySheet, type RecoveryHold, type RecoveryKind, type StepTone } from "@/components/pos/recovery-sheet";

type Hold = RecoveryHold;
type Filter = "all" | "attention" | "committed" | "released";
// ประเภทรายการ (ดู RecoveryKind): paid_partial = ยังไม่จบแต่มีบันทึกรับชำระ → ห้ามปลดจอง · expired = หมดเวลาจอง
//   in_progress(_here) = กำลังรับชำระ · stuck_recorded = บันทึกกลางแล้วแต่เครื่องนี้ยังค้าง · recorded · released
type Kind = RecoveryKind;

const AUTO_MS = 30_000;
const sum = (ps?: { amount: number }[]) => (ps ?? []).reduce((s, p) => s + Number(p.amount || 0), 0);
function readJSON<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function RecoveryPage() {
  const { employee, branchId } = useSession(),
    { locale } = useI18n(),
    toast = useToast();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const dateLocale = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB";
  const [rows, setRows] = useState<Hold[]>([]),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null),
    [now, setNow] = useState(() => Date.now()),
    [auto, setAuto] = useState(true),
    [filter, setFilter] = useState<Filter>("all"),
    [q, setQ] = useState(""),
    [localId, setLocalId] = useState<string | null>(null),
    [localPaid, setLocalPaid] = useState<Record<string, number>>({}),
    [acked, setAcked] = useState<string[]>([]),
    [showWarn, setShowWarn] = useState(false),
    [detailId, setDetailId] = useState<string | null>(null);
  const live = isLiveMode();
  const ackKey = employee && branchId ? `shdpos.recovery.ack:${employee.id}:${branchId}` : null;
  const busyRef = useRef(false);

  /** อ่านสถานะในเครื่อง: รายการที่เครื่องนี้ค้าง + ยอดรับชำระที่เครื่องบันทึกไว้ */
  const readLocal = useCallback(
    (list: Hold[]) => {
      if (!employee || !branchId) return;
      const local = readJSON<{ id?: string } | null>(`shdpos.checkout:${employee.id}:${branchId}`, null);
      setLocalId(local?.id ?? null);
      const paid: Record<string, number> = {};
      for (const r of list)
        if (r.status === "active") {
          const p = readJSON<unknown>(`shdpos.payment:${r.id}`, []);
          if (Array.isArray(p) && p.length) paid[r.id] = p.length;
        }
      setLocalPaid(paid);
    },
    [employee, branchId],
  );

  async function load() {
    if (!branchId) return;
    if (!isLiveMode()) {
      setRows([]);
      setError(null);
      setLoadedAt(new Date());
      return;
    }
    setBusy(true);
    busyRef.current = true;
    setError(null);
    try {
      const r = await fetch(
        `/api/pos/checkout?branch_id=${encodeURIComponent(branchId)}`,
        { cache: "no-store" },
      );
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      setRows(data.items);
      readLocal(data.items);
      setLoadedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  // ค่าที่จำในเครื่อง (สะดวกต่อผู้ใช้เท่านั้น)
  useEffect(() => {
    if (!ackKey) return;
    setAcked(readJSON<string[]>(ackKey, []));
  }, [ackKey]);
  useEffect(() => {
    const v = readJSON<string | null>("shdpos.recovery.auto", null);
    if (v === "off") setAuto(false);
  }, []);
  function toggleAuto() {
    setAuto((a) => {
      try {
        localStorage.setItem("shdpos.recovery.auto", JSON.stringify(a ? "off" : "on"));
      } catch {
        /* storage unavailable */
      }
      return !a;
    });
  }

  // นาฬิกาสำหรับเวลาสัมพัทธ์ + ตรวจอัตโนมัติทุก 30 วิ (เฉพาะตอนหน้าจอเปิดอยู่)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!auto || !live) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && !busyRef.current) void load();
    }, AUTO_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, live, branchId]);

  async function release(row: Hold) {
    if (!branchId || !employee) return;
    const recorded = JSON.parse(
      localStorage.getItem(`shdpos.payment:${row.id}`) || "[]",
    );
    if (recorded.length || row.payments?.length) {
      toast.push({
        tone: "danger",
        title: L("มีการบันทึกรับชำระบางส่วนแล้ว กรุณาให้หัวหน้าตรวจสอบก่อนปลดจอง", "Recorded payments exist. Ask a supervisor to review before releasing.", "已有部分收款记录，请主管核查后再解除预留"),
      });
      return;
    }
    if (
      !window.confirm(
        L("ยืนยันว่ารายการนี้ยังไม่ได้รับเงิน? หากมีการหักเงินหรือไม่แน่ใจ ให้เก็บรายการไว้และแจ้งหัวหน้าตรวจสอบ", "Confirm no money was collected. If charged or uncertain, keep the checkout for review.", "确认此项目尚未收款？如已扣款或不确定，请保留项目并通知主管核查"),
      )
    )
      return;
    setBusy(true);
    try {
      await checkoutRequest("release", row.id, branchId);
      const key = `shdpos.checkout:${employee.id}:${branchId}`;
      const local = JSON.parse(localStorage.getItem(key) || "null");
      if (local?.id === row.id) clearCheckoutIdentity(branchId, employee.id);
      await load();
    } catch (e) {
      toast.push({ tone: "danger", title: String(e) });
    } finally {
      setBusy(false);
    }
  }

  /** ล้างการรับชำระที่ค้างในเครื่องนี้ (ถ้าเป็นรายการเดียวกัน) — งานเดิมทุกประการ + จำว่ารับทราบแล้ว */
  function ackOne(row: Hold) {
    if (!branchId || !employee) return;
    const key = `shdpos.checkout:${employee.id}:${branchId}`;
    const local = JSON.parse(localStorage.getItem(key) || "null");
    if (local?.id === row.id) {
      clearCheckoutIdentity(branchId, employee.id);
      useCart.getState().clear();
    }
  }
  function remember(ids: string[]) {
    setAcked((prev) => {
      const next = [...new Set([...ids, ...prev])].slice(0, 300);
      try {
        if (ackKey) localStorage.setItem(ackKey, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }
  function acknowledge(row: Hold) {
    if (!branchId || !employee) return;
    ackOne(row);
    remember([row.id]);
    readLocal(rows);
    toast.push({
      tone: "ok",
      title: L("รับทราบบิลที่บันทึกกลางแล้ว ไม่ต้องรับเงินซ้ำ", "Central sale recorded. Do not collect payment again.", "已确认中央记录的单据，请勿重复收款"),
      body: row.result?.order_no,
    });
  }
  function acknowledgeAll(list: Hold[]) {
    if (!branchId || !employee || !list.length) return;
    for (const row of list) ackOne(row);
    remember(list.map((r) => r.id));
    readLocal(rows);
    toast.push({
      tone: "ok",
      title: L(`รับทราบ ${list.length} บิลที่บันทึกกลางแล้ว ไม่ต้องรับเงินซ้ำ`, `Acknowledged ${list.length} recorded sales. Do not collect payment again.`, `已确认 ${list.length} 张中央记录单据，请勿重复收款`),
    });
  }

  // ── จัดประเภท ──────────────────────────────────────────────────────
  const ackSet = useMemo(() => new Set(acked), [acked]);
  const kindOf = useCallback(
    (r: Hold): Kind => {
      if (r.status === "committed") return r.id === localId && !ackSet.has(r.id) ? "stuck_recorded" : "recorded";
      if (r.status === "released") return "released";
      if ((r.payments?.length ?? 0) > 0 || localPaid[r.id]) return "paid_partial";
      if (new Date(r.expires_at).getTime() < now) return "expired";
      return r.id === localId ? "in_progress_here" : "in_progress";
    },
    [localId, ackSet, localPaid, now],
  );
  const needsAction = (k: Kind) => k !== "recorded" && k !== "released";

  const query = q.trim().toLowerCase();
  const matches = useCallback(
    (r: Hold) => {
      if (!query) return true;
      const num = Number(query.replace(/[฿,\s]/g, ""));
      const hay = [
        r.result?.order_no ?? "",
        r.id,
        ...r.items.map((i) => i.sku),
        ...r.items.flatMap((i) => i.serials ?? []),
        ...(r.payments ?? []).map((p) => p.reference_no ?? ""),
      ]
        .join(" ")
        .toLowerCase();
      if (hay.includes(query)) return true;
      if (Number.isFinite(num) && num > 0)
        return Math.abs(Number(r.total) - num) < 0.005 || String(r.total).startsWith(String(num));
      return false;
    },
    [query],
  );

  const groups = useMemo(() => {
    const attention: Hold[] = [],
      recorded: Hold[] = [],
      released: Hold[] = [];
    for (const r of rows) {
      const k = kindOf(r);
      if (needsAction(k)) attention.push(r);
      else if (k === "recorded") recorded.push(r);
      else released.push(r);
    }
    // ต้องจัดการ: เรื่องเงินก่อน → หมดเวลา → อื่นๆ, เก่าก่อน
    const rank: Record<Kind, number> = { paid_partial: 0, expired: 1, stuck_recorded: 2, in_progress_here: 3, in_progress: 4, recorded: 5, released: 6 };
    attention.sort((a, b) => rank[kindOf(a)] - rank[kindOf(b)] || +new Date(a.created_at) - +new Date(b.created_at));
    // บันทึกแล้ว: ยังไม่รับทราบขึ้นก่อน แล้วล่าสุดก่อน
    recorded.sort((a, b) => Number(ackSet.has(a.id)) - Number(ackSet.has(b.id)) || +new Date(b.created_at) - +new Date(a.created_at));
    return { attention, recorded, released };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, kindOf, ackSet]);

  const counts = {
    all: rows.length,
    attention: groups.attention.length,
    committed: groups.recorded.length,
    released: groups.released.length,
  };
  const visible = [
    ...(filter === "all" || filter === "attention" ? groups.attention : []),
    ...(filter === "all" || filter === "committed" ? groups.recorded : []),
    ...(filter === "all" || filter === "released" ? groups.released : []),
  ].filter(matches);
  const unacked = groups.recorded.filter((r) => !ackSet.has(r.id));
  const visibleCount = visible.length;
  const detail = detailId ? rows.find((r) => r.id === detailId) ?? null : null;
  const todayTotal = groups.recorded
    .filter((r) => new Date(r.created_at).toDateString() === new Date(now).toDateString())
    .reduce((s, r) => s + Number(r.total || 0), 0);

  // ── ตัวช่วยแสดงผล ──────────────────────────────────────────────────
  const exact = (iso: string) =>
    new Date(iso).toLocaleString(dateLocale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const hhmm = (d: Date) => d.toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" });
  function rel(iso: string) {
    const s = Math.round((now - new Date(iso).getTime()) / 1000);
    if (s < 60) return L("เมื่อสักครู่", "just now", "刚刚");
    const m = Math.floor(s / 60);
    if (m < 60) return L(`${m} นาทีที่แล้ว`, `${m} min ago`, `${m} 分钟前`);
    const h = Math.floor(m / 60);
    if (h < 24) return L(`${h} ชม. ที่แล้ว`, `${h} h ago`, `${h} 小时前`);
    const d = Math.floor(h / 24);
    if (d < 7) return L(`${d} วันที่แล้ว`, `${d} d ago`, `${d} 天前`);
    return new Date(iso).toLocaleDateString(dateLocale, { day: "numeric", month: "short" });
  }
  function untilExpiry(iso: string) {
    const m = Math.ceil((new Date(iso).getTime() - now) / 60000);
    return m <= 1 ? L("เหลือไม่ถึง 1 นาที", "under 1 min left", "不足 1 分钟") : L(`จองเหลือ ${m} นาที`, `${m} min left`, `剩余 ${m} 分钟`);
  }
  const itemCount = (r: Hold) => r.items.reduce((s, i) => s + Number(i.qty || 0), 0);
  const methodsOf = (r: Hold) => [...new Set((r.payments ?? []).map((p) => p.method).filter(Boolean) as string[])];
  const serialsOf = (r: Hold) => r.items.flatMap((i) => i.serials ?? []).filter(Boolean);

  const META: Record<Kind, { tone: "ok" | "warn" | "danger" | "neutral" | "info"; icon: React.ReactNode; label: string; bar: string }> = {
    paid_partial: { tone: "danger", icon: <CircleAlert size={12} />, label: L("มีรับชำระค้าง · รอหัวหน้าตรวจ", "Partly paid · supervisor review", "已部分收款 · 待主管核查"), bar: "bg-danger" },
    expired: { tone: "warn", icon: <Hourglass size={12} />, label: L("หมดเวลาจอง · รอตรวจผล", "Expired · review", "预留超时 · 待核查"), bar: "bg-warn" },
    in_progress_here: { tone: "info", icon: <Clock3 size={12} />, label: L("กำลังรับชำระ · เครื่องนี้", "In progress · this device", "收款中 · 本机"), bar: "bg-info" },
    in_progress: { tone: "info", icon: <Clock3 size={12} />, label: L("กำลังรับชำระ", "In progress", "收款中"), bar: "bg-info" },
    stuck_recorded: { tone: "warn", icon: <ShieldCheck size={12} />, label: L("บันทึกกลางแล้ว · เครื่องนี้ยังค้าง", "Recorded · still open on this device", "已中央记录 · 本机仍挂起"), bar: "bg-ok" },
    recorded: { tone: "ok", icon: <ShieldCheck size={12} />, label: L("บันทึกกลางแล้ว", "Recorded", "已中央记录"), bar: "bg-ok" },
    released: { tone: "neutral", icon: <Ban size={12} />, label: L("ยกเลิกก่อนรับเงิน", "Released", "收款前取消"), bar: "bg-line" },
  };
  function nextStep(r: Hold, k: Kind): { tone: StepTone; text: string } {
    const paid = sum(r.payments);
    switch (k) {
      case "paid_partial":
        return {
          tone: "danger",
          text: paid
            ? L(`บันทึกรับชำระไว้แล้ว ${formatTHB(paid)} จาก ${formatTHB(r.total)} — ห้ามรับเงินซ้ำและห้ามปลดจอง แจ้งหัวหน้าตรวจสลิป/EDC`, `${formatTHB(paid)} of ${formatTHB(r.total)} already recorded — do not charge again or release. Ask a supervisor to check the slip/EDC.`, `已记录收款 ${formatTHB(paid)} / ${formatTHB(r.total)} —— 不得重复收款或解除预留，请主管核对凭条/EDC`)
            : L(`เครื่องนี้บันทึกการรับชำระไว้ ${localPaid[r.id]} รายการ — ห้ามรับเงินซ้ำและห้ามปลดจอง แจ้งหัวหน้าตรวจสลิป/EDC`, `This device holds ${localPaid[r.id]} recorded payment(s) — do not charge again or release. Ask a supervisor to check.`, `本机已记录 ${localPaid[r.id]} 笔收款 —— 不得重复收款或解除预留，请主管核查`),
        };
      case "expired":
        return { tone: "warn", text: L("หมดเวลาจองแล้วแต่ยังไม่จบ — ตรวจสลิป/เครื่อง EDC ว่าลูกค้าถูกหักเงินหรือไม่ · ไม่ได้รับเงินแน่นอนจึงปลดจอง · ถูกหักเงินแล้วให้แจ้งหัวหน้า", "Reservation expired unfinished — check the slip/EDC for a charge. Release only if definitely unpaid; if charged, escalate.", "预留已超时未完成 —— 请核对凭条/EDC 是否已扣款。确定未收款才解除；已扣款请上报主管") };
      case "in_progress_here":
        return { tone: "info", text: L(`กำลังรับชำระอยู่ในเครื่องนี้ (${untilExpiry(r.expires_at)}) — กลับไปหน้าขายเพื่อรับชำระต่อให้จบ`, `Checkout open on this device (${untilExpiry(r.expires_at)}) — go back to sales to finish it.`, `本机收款进行中（${untilExpiry(r.expires_at)}）—— 返回销售页完成收款`) };
      case "in_progress":
        return { tone: "info", text: L(`กำลังรับชำระ (${untilExpiry(r.expires_at)}) — ถ้ายังรับเงินอยู่ให้ทำต่อให้จบ · ปลดจองเมื่อมั่นใจว่าไม่ได้รับเงินเท่านั้น`, `In progress (${untilExpiry(r.expires_at)}) — finish it if still collecting; release only if sure nothing was paid.`, `收款中（${untilExpiry(r.expires_at)}）—— 如仍在收款请完成；确定未收款才解除`) };
      case "stuck_recorded":
        return { tone: "ok", text: L("บิลนี้บันทึกกลางแล้ว แต่เครื่องนี้ยังค้างการรับชำระไว้ — กดรับทราบเพื่อล้าง ไม่ต้องรับเงินซ้ำ", "This sale is recorded but still open on this device — acknowledge to clear it. Do not charge again.", "该单已中央记录，但本机仍挂起收款 —— 点确认以清除，请勿重复收款") };
      default:
        return { tone: "neutral", text: "" };
    }
  }

  const tiles: { key: Filter; label: string; sub: string; icon: React.ReactNode; tone: string; value: string; hot?: boolean }[] = [
    { key: "attention", label: L("รอตรวจสอบ / กำลังรับชำระ", "Active / needs review", "待核查 / 收款中"), sub: L("ต้องจัดการ", "Needs action", "需处理"), icon: <AlertTriangle size={16} />, tone: counts.attention ? "text-warn bg-warn/15" : "text-muted bg-surface2", value: String(counts.attention), hot: counts.attention > 0 },
    { key: "committed", label: L("บันทึกกลางแล้ว", "Recorded centrally", "已中央记录"), sub: unacked.length ? L(`ยังไม่รับทราบ ${unacked.length}`, `${unacked.length} not acknowledged`, `${unacked.length} 未确认`) : L("รับทราบครบแล้ว", "All acknowledged", "已全部确认"), icon: <ShieldCheck size={16} />, tone: "text-ok bg-ok/15", value: String(counts.committed) },
    { key: "released", label: L("ยกเลิกก่อนรับเงิน", "Released unpaid", "收款前取消"), sub: L("ไม่มีบิล ไม่มีเงิน", "No bill, no money", "无单据、无收款"), icon: <ReceiptText size={16} />, tone: "text-muted bg-surface2", value: String(counts.released) },
    { key: "all", label: L("บันทึกกลางวันนี้", "Recorded today", "今日已记录"), sub: L(`ทั้งหมด ${counts.all} รายการล่าสุด`, `${counts.all} latest checkouts`, `最近 ${counts.all} 条`), icon: <Layers size={16} />, tone: "text-brand bg-brand/12", value: formatTHB(todayTotal) },
  ];
  const chips: { key: Filter; label: string; n: number }[] = [
    { key: "all", label: L("ทั้งหมด", "All", "全部"), n: counts.all },
    { key: "attention", label: L("ต้องจัดการ", "Needs action", "需处理"), n: counts.attention },
    { key: "committed", label: L("บันทึกแล้ว", "Recorded", "已记录"), n: counts.committed },
    { key: "released", label: L("ยกเลิก", "Released", "已取消"), n: counts.released },
  ];

  return (
    <PosPage
      title={L("ตรวจสอบรายการรับชำระ", "Checkout recovery", "收款核查")}
      icon={<ShieldCheck size={18} />}
      actions={
        <>
          <span className="hidden md:inline text-xs text-muted">
            {L("รายการของคุณในสาขาปัจจุบัน · ตรวจสถานะเดิมก่อนรับเงินซ้ำ", "Your checkouts in this branch · check before collecting again", "您在当前门店的项目 · 重复收款前请核查")}
          </span>
          <span className="flex items-center gap-2 text-xs text-muted">
            <span className={clsx("w-2 h-2 rounded-full", error ? "bg-danger" : busy ? "bg-warn animate-pulse" : "bg-ok")} aria-hidden />
            <span className="tnum whitespace-nowrap">
              {loadedAt
                ? L(`ตรวจล่าสุด ${hhmm(loadedAt)}`, `Checked ${hhmm(loadedAt)}`, `最近核查 ${hhmm(loadedAt)}`)
                : L("กำลังตรวจ…", "Checking…", "核查中…")}
            </span>
          </span>
          {live ? (
            <button
              type="button"
              onClick={toggleAuto}
              className={clsx("chip !h-9 cursor-pointer", auto ? "!bg-ok/10 !text-ok !border-ok/25" : "")}
              aria-pressed={auto}
              title={L("ตรวจสถานะใหม่อัตโนมัติทุก 30 วินาที", "Re-check automatically every 30 seconds", "每 30 秒自动重新核查")}
            >
              <RefreshCw size={12} className={auto && busy ? "animate-spin" : ""} />
              {auto ? L("อัตโนมัติ 30 วิ", "Auto 30s", "自动 30 秒") : L("อัตโนมัติปิด", "Auto off", "自动关闭")}
            </button>
          ) : null}
          <Button data-guide="posx-recovery-refresh" size="sm" className="!h-10 !px-3" onClick={() => void load()} loading={busy}>
            {busy ? null : <RefreshCw size={14} />}
            {L("ตรวจสอบล่าสุด", "Refresh", "刷新")}
          </Button>
        </>
      }
    >
      <div className="w-full px-4 sm:px-6 py-4 space-y-3">
        {/* ── สถานะรวม + คำเตือน (ย่อ/ขยายได้) ── */}
        <div
          className={clsx(
            "rounded-xl border px-3 sm:px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5",
            !live ? "border-line bg-surface" : error ? "border-danger/25 bg-danger/5" : counts.attention ? "border-warn/30 bg-warn/8" : "border-ok/25 bg-ok/8",
          )}
        >
          <span
            className={clsx(
              "w-8 h-8 rounded-full grid place-items-center shrink-0",
              !live ? "bg-surface2 text-muted" : error ? "bg-danger/15 text-danger" : counts.attention ? "bg-warn/15 text-warn" : "bg-ok/15 text-ok",
            )}
          >
            {!live ? <ShieldCheck size={16} /> : error ? <CircleAlert size={16} /> : counts.attention ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          </span>
          <div className="min-w-0 flex-1 basis-[60%] sm:basis-0">
            <p className="text-sm font-semibold">
              {!live
                ? L("ใช้กับระบบจริงเท่านั้น", "Live mode only", "仅正式系统可用")
                : error
                  ? L("ตรวจสถานะไม่สำเร็จ — อย่ารับเงินซ้ำจนกว่าจะตรวจได้", "Couldn't check status — don't charge again until you can", "核查失败 —— 核查前请勿重复收款")
                  : !branchId
                    ? L("เลือกสาขาก่อน เพื่อดูรายการรับชำระของคุณ", "Pick a branch first to see your checkouts", "请先选择门店以查看您的收款项目")
                  : !loadedAt
                    ? L("กำลังตรวจสถานะ…", "Checking status…", "正在核查…")
                    : counts.attention
                      ? L(`มี ${counts.attention} รายการต้องจัดการก่อนรับเงินบิลใหม่`, `${counts.attention} checkout(s) need action before taking a new payment`, `有 ${counts.attention} 项需在新收款前处理`)
                      : L("ไม่มีรายการค้าง — รับเงินบิลใหม่ได้ตามปกติ", "Nothing pending — you can take new payments as usual", "没有挂起项目 —— 可正常收取新单款项")}
            </p>
            <p className="text-xs text-muted sm:truncate">
              {!live
                ? L("โหมดสาธิตไม่มีการจองรายการที่เซิร์ฟเวอร์กลาง จึงไม่มีรายการให้ตรวจ", "Demo mode doesn't reserve checkouts centrally, so there is nothing to recover.", "演示模式不会在中央预留收款，因此没有需要核查的项目")
                : error
                  ? error
                  : counts.attention
                    ? L("ทำตามคอลัมน์ “สิ่งที่ต้องทำ” ในแถวที่ไฮไลต์ · ไม่แน่ใจ = อย่าปลดจอง ให้แจ้งหัวหน้า", "Follow the “Next step” column on highlighted rows · unsure = don't release; escalate.", "按高亮行的「下一步」列操作 · 不确定就不要解除，请上报主管")
                    : L("ทุกบิลที่บันทึกกลางแล้วขายสำเร็จ ไม่ต้องรับเงินซ้ำ", "Every recorded bill is complete — don't charge again.", "已记录单据均已成交，请勿重复收款")}
            </p>
          </div>
          <button
            type="button"
            data-guide="posx-recovery-warning"
            onClick={() => setShowWarn((v) => !v)}
            aria-expanded={showWarn}
            className="h-9 px-3 ml-11 sm:ml-0 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Info size={14} />
            {L("บันทึกกลาง ≠ เงินเข้าบัญชี", "Recorded ≠ money in the bank", "已记录 ≠ 已到账")}
            <ChevronDown size={14} className={clsx("transition-transform", showWarn && "rotate-180")} />
          </button>
          {showWarn ? (
            <p className="basis-full text-xs leading-relaxed text-muted border-t border-amber-500/20 pt-2">
              {L("สถานะบันทึกกลางยืนยันว่ามีบิลใน POS ส่วนกลาง ไม่ได้หมายความว่าเงินเข้าบัญชีธนาคารแล้ว หากลูกค้าถูกหักเงินแต่รายการยังไม่จบ ให้ตรวจสลิป/เครื่อง EDC และแจ้งหัวหน้า ห้ามเรียกเก็บใหม่โดยไม่ตรวจสอบ", "A central record confirms a POS order, not bank settlement. If charged but unfinished, verify the bank/terminal and escalate before charging again.", "中央记录状态仅确认 POS 中有单据，并不代表款项已到银行账户。如客户已被扣款但交易未完成，请核对凭条/EDC 并通知主管，未经核查不得重新收款。")}
            </p>
          ) : null}
        </div>

        {/* ── KPI แถวเดียว (กดเพื่อกรอง) ── */}
        <div data-guide="posx-recovery-kpi" className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {tiles.map((t) => {
            const on = filter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(on && t.key !== "all" ? "all" : t.key)}
                className={clsx(
                  "card text-left px-3 sm:px-4 py-2.5 min-h-[60px] flex items-center gap-3 transition-all",
                  on && t.key !== "all" ? "ring-2 ring-brand/40 border-brand/40" : "hover:border-brand/25",
                )}
              >
                <span className={clsx("w-9 h-9 rounded-xl grid place-items-center shrink-0", t.tone)}>{t.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-muted truncate">{t.label}</span>
                  <span className="flex items-baseline gap-2 min-w-0">
                    <span className={clsx("text-lg font-semibold tnum leading-tight", t.hot ? "text-warn" : "text-ink")}>{t.value}</span>
                    <span className="text-[11px] text-muted truncate">{t.sub}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* ── ตาราง ── */}
        <div data-guide="posx-recovery-list">
          {!loadedAt && busy ? (
            <Card className="p-10 grid place-items-center">
              <Spinner />
            </Card>
          ) : (
            <RecoverySheet
              rows={visible}
              onOpen={(r) => setDetailId(r.id)}
              kindOf={kindOf}
              kindLabel={(k) => META[k].label}
              nextStep={nextStep}
              isAcked={(id) => ackSet.has(id)}
              busy={busy}
              relTime={rel}
              exactTime={exact}
              onAck={acknowledge}
              onAckMany={acknowledgeAll}
              onRelease={(r) => void release(r)}
              toolbar={
                <>
                  <div data-guide="posx-recovery-search" className="relative w-full sm:w-72">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                    <input
                      className="w-full h-10 rounded-xl border border-line bg-surface pl-9 pr-9 text-[13px] outline-none focus:ring-2 focus:ring-brand/25"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder={L("ค้นหาเลขบิล / SKU / SN / ยอดเงิน", "Search bill / SKU / SN / amount", "搜索单号 / SKU / SN / 金额")}
                      inputMode="search"
                    />
                    {q ? (
                      <button
                        type="button"
                        onClick={() => setQ("")}
                        className="absolute right-0 top-0 w-10 h-10 grid place-items-center text-muted hover:text-ink"
                        aria-label={L("ล้างคำค้น", "Clear search", "清除搜索")}
                      >
                        <X size={15} />
                      </button>
                    ) : null}
                  </div>
                  <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 max-w-full overflow-x-auto">
                    {chips.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setFilter(c.key)}
                        className={clsx(
                          "h-9 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap inline-flex items-center gap-1.5",
                          filter === c.key ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                        )}
                      >
                        {c.label}
                        <span className={clsx("tnum text-[11px] rounded-full px-1.5", c.key === "attention" && c.n ? "bg-warn/15 text-warn" : "bg-surface2")}>{c.n}</span>
                      </button>
                    ))}
                  </div>
                </>
              }
            />
          )}
          {live && loadedAt && !error && !visibleCount ? (
            <Card className="mt-2">
              {query ? (
                <EmptyState
                  icon={<Search size={28} />}
                  title={L(`ไม่พบ “${q.trim()}”`, `No match for “${q.trim()}”`, `未找到「${q.trim()}」`)}
                  body={L("ลองค้นด้วยเลขบิล SKU SN หรือยอดเงินเต็ม เช่น 4900 · รายการแสดงเฉพาะ 50 รายการล่าสุดของคุณในสาขานี้", "Try a bill no., SKU, SN or exact amount (e.g. 4900). Only your latest 50 checkouts in this branch are listed.", "请尝试单号、SKU、SN 或完整金额（如 4900）。仅显示您在本门店最近 50 条")}
                />
              ) : filter === "attention" ? (
                <EmptyState
                  icon={<CheckCircle2 size={28} className="text-ok" />}
                  title={L("ไม่มีรายการค้าง — รับเงินบิลใหม่ได้ตามปกติ", "Nothing pending — take new payments as usual", "没有挂起项目 —— 可正常收款")}
                  body={L("ถ้าเพิ่งเน็ตหลุดระหว่างรับเงิน กด “ตรวจสอบล่าสุด” อีกครั้งเพื่อความแน่ใจ", "If the connection just dropped mid-payment, tap Refresh once more to be sure.", "如刚在收款时断网，请再点一次「刷新」确认")}
                />
              ) : (
                <EmptyState
                  icon={<ReceiptText size={28} />}
                  title={rows.length ? L("ไม่มีรายการในกลุ่มนี้", "Nothing in this group", "此分组暂无项目") : L("ยังไม่มีรายการรับชำระกลาง", "No central checkouts yet", "暂无中央收款项目")}
                  body={L("รายการจะขึ้นที่นี่ทุกครั้งที่คุณกดรับชำระในสาขานี้ — ใช้ตรวจผลเมื่อเน็ตหลุดหรือปิดหน้าจอระหว่างรับเงิน", "Each checkout you start in this branch appears here — use it when the connection drops or the screen closes mid-payment.", "您在本门店发起的每笔收款都会显示在此 —— 收款中断网或关闭页面时用于核查")}
                />
              )}
            </Card>
          ) : null}
        </div>
      </div>

      <RecoveryDetail
        hold={detail}
        kindOf={kindOf}
        kindLabel={(k) => META[k].label}
        nextStep={nextStep}
        isAcked={(id) => ackSet.has(id)}
        busy={busy}
        exactTime={exact}
        onClose={() => setDetailId(null)}
        onAck={acknowledge}
        onRelease={(r) => void release(r)}
      />
    </PosPage>
  );
}
