"use client";
// =====================================================================
// ตารางรายการรับชำระ (/pos/recovery) — สไตล์ตาราง Excel เดียวกับหลังบ้าน (xgrid)
//   กลุ่ม "ต้องจัดการตอนนี้" ไฮไลต์อยู่บนสุดของตารางเดียวกัน → บันทึกกลางแล้ว → ยกเลิกก่อนรับเงิน
//   หัวคอลัมน์: เรียง/กรอง/ซ่อน (ColumnMenu) · คลิกขวาแถว: คัดลอก/ที่มาของบิล/รับทราบ/ปลดจอง
//   ช่องติ๊ก = เลือกเฉพาะบิลที่บันทึกกลางแล้วและยังไม่รับทราบ (รับทราบหลายบิลพร้อมกัน — การกระทำเดียวกับปุ่มรายแถว)
//   ดาวน์โหลด Excel ตามแถวที่กรอง · ไม่มีแชร์ลิงก์ (หน้านี้เป็นรายการส่วนตัวของพนักงานในสาขา)
// =====================================================================
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  Columns3,
  CheckCheck,
  CheckCircle2,
  Copy,
  GitBranch,
  MoreHorizontal,
  ShoppingCart,
  Unlock,
  FilterX,
  AlertTriangle,
  ShieldCheck,
  Ban,
  RotateCcw,
  Info,
  FileText,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { formatTHB, formatInt } from "@/lib/money";
import { paymentLabel } from "@/lib/finance";
import { stampFilename } from "@/lib/export";
import { OrderTraceDrawer } from "@/components/order-trace";
import { ExportShareBar } from "@/components/admin/export-share";
import {
  ColumnMenu,
  ContextMenu,
  FilterChips,
  applyColFilters,
  copyText,
  fitWidth,
  isActive,
  type ColFilter,
  type ColFilters,
  type ColType,
  type CtxItem,
} from "@/components/admin/xgrid";

export interface RecoveryHold {
  payments?: { amount: number; reference_no: string; method?: string }[];
  id: string;
  status: string;
  expires_at: string;
  created_at: string;
  total: number;
  result?: { order_no?: string };
  items: { sku: string; qty: number; serials: string[] }[];
}
export type RecoveryKind =
  | "paid_partial"
  | "expired"
  | "in_progress_here"
  | "in_progress"
  | "stuck_recorded"
  | "recorded"
  | "released";
export type StepTone = "danger" | "warn" | "info" | "ok" | "neutral";

type Group = "attention" | "recorded" | "released";
type Col = { key: string; label: string; w: number; type: ColType; right?: boolean; tone: string };
const LS = "pos_recovery_sheet.hidden";
const groupOf = (k: RecoveryKind): Group => (k === "recorded" ? "recorded" : k === "released" ? "released" : "attention");
const paidOf = (r: RecoveryHold) => (r.payments ?? []).reduce((s, p) => s + Number(p.amount || 0), 0);

export function RecoverySheet({
  rows: items,
  kindOf,
  kindLabel,
  nextStep,
  isAcked,
  busy,
  relTime,
  exactTime,
  onAck,
  onAckMany,
  onRelease,
  onOpen,
  toolbar,
}: {
  rows: RecoveryHold[];
  /** เปิดรายละเอียดบิล/รายการ (คลิกแถว) */
  onOpen: (r: RecoveryHold) => void;
  /** ช่องค้นหา + ชิปกรองจากหน้าเพจ — วางในแถวเครื่องมือเดียวกัน */
  toolbar?: React.ReactNode;
  kindOf: (r: RecoveryHold) => RecoveryKind;
  kindLabel: (k: RecoveryKind) => string;
  nextStep: (r: RecoveryHold, k: RecoveryKind) => { tone: StepTone; text: string };
  isAcked: (id: string) => boolean;
  busy: boolean;
  relTime: (iso: string) => string;
  exactTime: (iso: string) => string;
  onAck: (r: RecoveryHold) => void;
  onAckMany: (rs: RecoveryHold[]) => void;
  onRelease: (r: RecoveryHold) => void;
}) {
  const { locale, L } = useI18n();
  const { employee } = useSession();
  const canTrace = !employee || can(employee, "sales.trace");
  const loc = locale as "th" | "en" | "zh";

  const [colFilters, setColFilters] = useState<ColFilters>({}),
    [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [hidden, setHidden] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS) || "[]");
    } catch {
      return [];
    }
  });
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null),
    [ctx, setCtx] = useState<{ x: number; y: number; r: RecoveryHold } | null>(null),
    [colsOpen, setColsOpen] = useState(false),
    [picked, setPicked] = useState<Set<string>>(new Set()),
    [trace, setTrace] = useState<string | null>(null),
    [copied, setCopied] = useState<string | null>(null);
  const saveHidden = (h: string[]) => {
    setHidden(h);
    try {
      localStorage.setItem(LS, JSON.stringify(h));
    } catch {
      /* storage unavailable */
    }
  };

  const cols: Col[] = useMemo(
    () => [
      { key: "status", label: L("สถานะ", "Status", "状态"), w: 178, type: "text", tone: "bg-brand text-white" },
      { key: "time", label: L("เวลา", "Time", "时间"), w: 88, type: "date", tone: "bg-brand text-white" },
      { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), w: 190, type: "text", tone: "bg-brand text-white" },
      { key: "items", label: L("สินค้า", "Items", "商品"), w: 140, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
      { key: "sn", label: "SN", w: 112, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
      { key: "method", label: L("ช่องทางชำระ", "Payment", "支付方式"), w: 90, type: "text", tone: "bg-mint text-[#1F5E46]" },
      { key: "paid", label: L("ยอดที่บันทึก", "Recorded", "已记录"), w: 88, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
      { key: "total", label: L("ยอดบิล", "Bill total", "单据金额"), w: 92, type: "number", right: true, tone: "bg-mint text-[#1F5E46]" },
      { key: "next", label: L("สิ่งที่ต้องทำ", "Next step", "下一步"), w: 0, type: "text", tone: "bg-peach text-[#7A3B22]" },
      { key: "action", label: L("ปุ่ม", "Action", "操作"), w: 140, type: "text", tone: "bg-brand text-white" },
    ],
    [L],
  );
  const typeOf = (k: string): ColType => cols.find((c) => c.key === k)?.type ?? "text";
  const label = (k: string) => cols.find((c) => c.key === k)?.label ?? k;

  const serials = (r: RecoveryHold) => r.items.flatMap((i) => i.serials ?? []).filter(Boolean);
  const methods = (r: RecoveryHold) => [...new Set((r.payments ?? []).map((p) => p.method).filter(Boolean) as string[])];
  const actionText = (r: RecoveryHold, k: RecoveryKind) =>
    r.status === "active"
      ? L("ปลดจอง", "Release", "解除预留")
      : r.status === "committed"
        ? isAcked(r.id) && k !== "stuck_recorded"
          ? L("รับทราบแล้ว", "Acknowledged", "已确认")
          : L("รอรับทราบ", "To acknowledge", "待确认")
        : "";
  const text = (r: RecoveryHold, k: string): string => {
    const kind = kindOf(r);
    switch (k) {
      case "status": return kindLabel(kind);
      case "time": { const d = new Date(r.created_at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
      case "bill": return r.result?.order_no || r.id;
      case "items": return r.items.map((i) => `${i.sku} × ${i.qty}`).join(", ");
      case "sn": return serials(r).join(", ");
      case "method": return methods(r).map((m) => paymentLabel(m, loc)).join(", ");
      case "paid": return String(paidOf(r));
      case "total": return String(Number(r.total) || 0);
      case "next": return nextStep(r, kind).text;
      case "action": return actionText(r, kind);
      default: return "";
    }
  };

  const rows = useMemo(() => {
    let r = applyColFilters(items, colFilters, text, typeOf);
    if (colSort)
      r = [...r].sort((a, b) => {
        if (colSort.key === "time") return (+new Date(a.created_at) - +new Date(b.created_at)) * colSort.dir;
        const x = text(a, colSort.key), y = text(b, colSort.key);
        const t = typeOf(colSort.key);
        return (t === "number" ? Number(x) - Number(y) : x.localeCompare(y)) * colSort.dir;
      });
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, colFilters, colSort, locale, kindOf, isAcked]);
  // ไม่ได้เรียงเอง → แบ่งกลุ่ม (ลำดับที่หน้าเพจจัดไว้แล้ว)
  const grouped = !colSort;
  const sections: { g: Group; list: RecoveryHold[] }[] = grouped
    ? (["attention", "recorded", "released"] as Group[]).map((g) => ({ g, list: rows.filter((r) => groupOf(kindOf(r)) === g) })).filter((s) => s.list.length)
    : [{ g: "recorded", list: rows }];

  const ackable = (r: RecoveryHold) => r.status === "committed" && (!isAcked(r.id) || kindOf(r) === "stuck_recorded");
  const ackRows = rows.filter(ackable);
  const pickedRows = ackRows.filter((r) => picked.has(r.id));
  const allPicked = ackRows.length > 0 && pickedRows.length === ackRows.length;
  const togglePick = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const shown = cols.filter((c) => !hidden.includes(c.key));
  const W = (c: Col) => widths[c.key] ?? c.w;
  // คอลัมน์ "สิ่งที่ต้องทำ" ยืดเต็มพื้นที่ที่เหลือ (ขั้นต่ำ 220) → ไม่มีคอลัมน์ถูกตัดที่ 1440px
  const NEXT_MIN = 190;
  const minW = 36 + 36 + shown.reduce((s, c) => s + (c.key === "next" ? widths.next ?? NEXT_MIN : W(c)), 0);
  const setFilter = (k: string, f: ColFilter | null) =>
    setColFilters((x) => {
      const n = { ...x };
      if (f) n[k] = f;
      else delete n[k];
      return n;
    });
  const sumPaid = rows.reduce((s, r) => s + paidOf(r), 0),
    sumTotal = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);

  async function copy(s: string) {
    if (await copyText(s)) {
      setCopied(s);
      setTimeout(() => setCopied(null), 1400);
    }
  }
  function actions(r: RecoveryHold): CtxItem[] {
    const k = kindOf(r);
    const bill = r.result?.order_no;
    const sns = serials(r);
    return [
      { header: bill || `#${r.id.slice(0, 8).toUpperCase()}` },
      { label: L("ดูรายละเอียด / เอกสาร", "View details / documents", "查看详情 / 文档"), icon: <FileText size={13} />, onClick: () => onOpen(r) },
      "sep",
      { label: bill ? L("คัดลอกเลขบิล", "Copy bill no.", "复制单号") : L("คัดลอกรหัสรายการ", "Copy checkout ID", "复制项目编号"), icon: <Copy size={13} />, onClick: () => void copy(bill || r.id) },
      ...(sns.length ? [{ label: L(`คัดลอก SN (${sns.length})`, `Copy SN (${sns.length})`, `复制 SN（${sns.length}）`), icon: <Copy size={13} />, onClick: () => void copy(sns.join("\n")) }] : []),
      { label: L("คัดลอกยอดบิล", "Copy bill total", "复制金额"), icon: <Copy size={13} />, onClick: () => void copy(String(r.total)) },
      ...(bill && canTrace ? ["sep" as const, { label: L("ดูที่มาของบิล", "Open bill trace", "查看账单来源"), icon: <GitBranch size={13} />, onClick: () => setTrace(bill) }] : []),
      "sep",
      ...(r.status === "committed"
        ? [{ label: L("รับทราบผลบันทึกบิล", "Acknowledge recorded sale", "确认已记录单据"), icon: <CheckCircle2 size={13} />, onClick: () => onAck(r), disabled: !ackable(r) }]
        : []),
      ...(r.status === "active"
        ? [{ label: L("ยืนยันว่าไม่ได้รับเงิน / ปลดจอง", "Confirm unpaid / release", "确认未收款 / 解除预留"), icon: <Unlock size={13} />, onClick: () => onRelease(r), disabled: busy, danger: k !== "paid_partial" }]
        : []),
    ];
  }

  const stepCls: Record<StepTone, string> = {
    danger: "text-danger",
    warn: "text-warn",
    info: "text-info",
    ok: "text-ok",
    neutral: "text-muted",
  };
  const badgeCls: Record<RecoveryKind, string> = {
    paid_partial: "bg-danger/10 text-danger border-danger/25",
    expired: "bg-warn/10 text-warn border-warn/25",
    in_progress_here: "bg-info/10 text-info border-info/25",
    in_progress: "bg-info/10 text-info border-info/25",
    stuck_recorded: "bg-warn/10 text-warn border-warn/25",
    recorded: "bg-ok/10 text-ok border-ok/25",
    released: "bg-surface2 text-muted border-line",
  };
  const badgeIcon = (k: RecoveryKind) =>
    k === "recorded" || k === "stuck_recorded" ? <ShieldCheck size={12} /> : k === "released" ? <Ban size={12} /> : <AlertTriangle size={12} />;
  const groupHead: Record<Group, { label: string; cls: string; icon: React.ReactNode }> = {
    attention: { label: L("ต้องจัดการตอนนี้", "Needs action now", "需立即处理"), cls: "bg-warn/12 text-warn", icon: <AlertTriangle size={13} /> },
    recorded: { label: L("บันทึกกลางแล้ว · ขายสำเร็จ ไม่ต้องรับเงินซ้ำ", "Recorded centrally · sold, don't charge again", "已中央记录 · 已成交，请勿重复收款"), cls: "bg-ok/10 text-ok", icon: <ShieldCheck size={13} /> },
    released: { label: L("ยกเลิกก่อนรับเงิน · ไม่มีบิล ไม่มีเงิน", "Released unpaid · no bill, no money", "收款前取消 · 无单据、无收款"), cls: "bg-surface2 text-muted", icon: <Ban size={13} /> },
  };

  function cell(r: RecoveryHold, col: Col) {
    const k = kindOf(r);
    switch (col.key) {
      case "status":
        return (
          <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium max-w-full", badgeCls[k])}>
            {badgeIcon(k)}
            <span className="truncate">{kindLabel(k)}</span>
          </span>
        );
      case "time":
        return (
          <time dateTime={r.created_at} title={exactTime(r.created_at)} className="text-ink/80">
            {relTime(r.created_at)}
          </time>
        );
      case "bill":
        return r.result?.order_no ? (
          <span translate="no" className="font-mono text-[12px] font-semibold" title={r.id}>{r.result.order_no}</span>
        ) : (
          <span translate="no" className="font-mono text-[12px] text-muted" title={r.id}>
            #{r.id.slice(0, 8).toUpperCase()} <span className="font-sans text-[10.5px]">· {L("ยังไม่มีเลขบิล", "no bill no.", "尚无单号")}</span>
          </span>
        );
      case "items": {
        const qty = r.items.reduce((s, i) => s + Number(i.qty || 0), 0);
        const first = r.items[0];
        return (
          <span title={text(r, "items")}>
            <span className="text-muted tnum">{formatInt(qty)} ·</span>{" "}
            <span translate="no">{first ? `${first.sku} × ${first.qty}` : "—"}</span>
            {r.items.length > 1 ? <span className="text-muted"> +{r.items.length - 1}</span> : null}
          </span>
        );
      }
      case "sn": {
        const s = serials(r);
        if (!s.length) return <span className="text-muted/60">—</span>;
        return (
          <span title={s.join("\n")} className="inline-flex items-center gap-1">
            <span translate="no" className="font-mono text-[11px] rounded bg-surface2 border border-line px-1">{s[0]}</span>
            {s.length > 1 ? <span className="text-[11px] text-muted">+{s.length - 1}</span> : null}
          </span>
        );
      }
      case "method": {
        const m = methods(r);
        return m.length ? (
          <span className="inline-flex gap-1">
            {m.map((x) => (
              <span key={x} className="rounded-full bg-brand/10 text-brand border border-brand/20 px-1.5 text-[11px] whitespace-nowrap">{paymentLabel(x, loc)}</span>
            ))}
          </span>
        ) : (
          <span className="text-muted/60">—</span>
        );
      }
      case "paid": {
        const p = paidOf(r);
        return <span className={clsx(r.status === "active" && p ? "text-danger font-semibold" : p ? "" : "text-muted")}>{formatTHB(p, false)}</span>;
      }
      case "total":
        return <span className={clsx("font-semibold", k === "released" && "text-muted line-through decoration-1")}>{formatTHB(Number(r.total) || 0, false)}</span>;
      case "next": {
        const s = nextStep(r, k);
        return s.text ? (
          <span className={clsx("font-medium whitespace-normal line-clamp-2 leading-[1.3] text-[12px]", stepCls[s.tone])} title={s.text}>{s.text}</span>
        ) : (
          <span className="text-muted">{k === "recorded" ? L("— ไม่ต้องทำอะไร", "— nothing to do", "— 无需操作") : "—"}</span>
        );
      }
      case "action":
        return (
          <span className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {k === "in_progress_here" ? (
              <Link href="/pos/sell" className="h-9 px-2.5 rounded-lg bg-brand text-brandInk text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap">
                <ShoppingCart size={13} />
                {L("ต่อ", "Resume", "继续")}
              </Link>
            ) : null}
            {r.status === "active" ? (
              <button
                type="button"
                data-guide="posx-recovery-release"
                disabled={busy}
                onClick={() => onRelease(r)}
                title={L("ยืนยันว่าไม่ได้รับเงิน / ปลดจอง", "Confirm unpaid / release", "确认未收款 / 解除预留")}
                className={clsx(
                  "h-9 px-2.5 rounded-lg border text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-40",
                  k === "paid_partial" ? "border-line text-muted" : "border-line bg-surface hover:bg-surface2 text-ink",
                )}
              >
                <Unlock size={13} />
                {L("ปลดจอง", "Release", "解除")}
              </button>
            ) : r.status === "committed" ? (
              ackable(r) ? (
                <button
                  type="button"
                  data-guide="posx-recovery-ack"
                  onClick={() => onAck(r)}
                  title={L("รับทราบผลบันทึกบิล", "Acknowledge recorded sale", "确认已记录单据")}
                  className={clsx(
                    "h-9 px-2.5 rounded-lg text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap",
                    k === "stuck_recorded" ? "bg-ok text-white" : "bg-surface2 hover:brightness-95 text-ink",
                  )}
                >
                  <CheckCircle2 size={13} />
                  {L("รับทราบ", "Acknowledge", "确认")}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[12px] text-ok">
                  <CheckCheck size={13} />
                  {L("รับทราบแล้ว", "Acknowledged", "已确认")}
                </span>
              )
            ) : (
              <span className="text-muted/60 px-1">—</span>
            )}
            <button
              type="button"
              onClick={(e) => {
                const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
                setCtx({ x: b.left - 200, y: b.bottom + 2, r });
              }}
              title={L("เมนู", "Actions", "操作")}
              className="ml-auto h-9 w-8 grid place-items-center rounded-md text-muted hover:text-ink hover:bg-surface2 shrink-0"
            >
              <MoreHorizontal size={15} />
            </button>
          </span>
        );
      default:
        return null;
    }
  }

  const stickyNum = "sticky left-0 z-[1]";
  return (
    <div className="space-y-2">
      {/* แถวเครื่องมือ */}
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        {ackRows.length ? (
          <>
            <button
              type="button"
              disabled={!pickedRows.length}
              onClick={() => {
                onAckMany(pickedRows);
                setPicked(new Set());
              }}
              className="h-10 px-3 rounded-xl border border-line bg-surface text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <CheckCircle2 size={14} />
              {L(`รับทราบที่เลือก (${pickedRows.length})`, `Acknowledge selected (${pickedRows.length})`, `确认所选（${pickedRows.length}）`)}
            </button>
            {ackRows.length > 1 ? (
              <button
                type="button"
                onClick={() => {
                  onAckMany(ackRows);
                  setPicked(new Set());
                }}
                className="h-10 px-3 rounded-xl bg-ok text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"
              >
                <CheckCheck size={14} />
                {L(`รับทราบทั้งหมด (${ackRows.length})`, `Acknowledge all (${ackRows.length})`, `全部确认（${ackRows.length}）`)}
              </button>
            ) : null}
          </>
        ) : null}
        {copied ? <span className="text-[12px] text-ok">{L("คัดลอกแล้ว", "Copied", "已复制")}</span> : null}
        <span className="ml-auto inline-flex flex-wrap items-center gap-2">
          <span className="relative">
            <button type="button" onClick={() => setColsOpen((x) => !x)} className="h-10 px-3 rounded-xl border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5">
              <Columns3 size={14} />
              {L("คอลัมน์", "Columns", "列")}
              {hidden.length ? <span className="text-muted">({cols.length - hidden.length}/{cols.length})</span> : null}
            </button>
            {colsOpen ? (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-line bg-surface shadow-xl p-1.5 max-h-80 overflow-auto" onMouseLeave={() => setColsOpen(false)}>
                {cols.map((c) => (
                  <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 text-[12.5px] rounded-md hover:bg-surface2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!hidden.includes(c.key)}
                      onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])}
                    />
                    {c.label}
                  </label>
                ))}
                {hidden.length ? (
                  <button type="button" onClick={() => saveHidden([])} className="w-full mt-1 px-2 py-1.5 text-[12px] text-brand text-left inline-flex items-center gap-1">
                    <RotateCcw size={12} />
                    {L("แสดงทุกคอลัมน์", "Show all columns", "显示全部列")}
                  </button>
                ) : null}
              </div>
            ) : null}
          </span>
          <span
            className="h-10 w-8 grid place-items-center text-muted cursor-help"
            title={L(
              "แตะหัวคอลัมน์เพื่อเรียง/กรอง/ซ่อน · แตะแถวเพื่อดูรายละเอียดบิลและเอกสาร · คลิกขวาที่แถวเพื่อคัดลอกหรือดูที่มาของบิล · ดาวน์โหลดได้เฉพาะ Excel (หน้านี้เป็นรายการส่วนตัวของคุณ จึงไม่มีลิงก์แชร์)",
              "Tap a header to sort/filter/hide · tap a row for bill details and documents · right-click a row to copy or open the bill trace · Excel only (this page is your personal list, so there is no share link)",
              "点击表头可排序/筛选/隐藏 · 点击行查看单据详情与文档 · 右键行可复制或查看账单来源 · 仅可导出 Excel（此页为您的个人列表，无分享链接）",
            )}
          >
            <Info size={15} />
          </span>
          <ExportShareBar
            share={false}
            filename={stampFilename("checkout-recovery")}
            title={L("ตรวจสอบรายการรับชำระ", "Checkout recovery", "收款核查")}
            rows={rows}
            columns={cols
              .filter((c) => c.key !== "action")
              .map((c) => ({
                key: c.key,
                label: c.label,
                map: (r: RecoveryHold) =>
                  c.key === "time" ? exactTime(r.created_at) : c.type === "number" ? Number(text(r, c.key)) || 0 : text(r, c.key),
              }))}
          />
        </span>
      </div>
      <FilterChips
        filters={colFilters}
        label={label}
        typeOf={typeOf}
        onClear={(k) => setFilter(k, null)}
        onClearAll={() => setColFilters({})}
        count={rows.length}
        total={items.length}
      />

      <div className="overflow-auto rounded-xl border border-line bg-surface max-h-[70vh]">
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: `max(100%, ${minW}px)` }}>
          <colgroup>
            <col style={{ width: 36 }} />
            <col style={{ width: 36 }} />
            {shown.map((c) => (
              <col key={c.key} style={c.key === "next" && !widths.next ? undefined : { width: c.key === "next" ? widths.next : W(c) }} />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-10">
            <tr style={{ height: 38 }}>
              <th className={clsx("bg-brand border-b border-white/10 text-white/70 text-[10.5px] font-medium", stickyNum, "z-20")}>#</th>
              <th className="bg-brand border-b border-white/10">
                <input
                  type="checkbox"
                  aria-label={L("เลือกบิลที่รอรับทราบทั้งหมด", "Select all to acknowledge", "全选待确认")}
                  className="w-4 h-4 align-middle"
                  disabled={!ackRows.length}
                  checked={allPicked}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(ackRows.map((r) => r.id)))}
                />
              </th>
              {shown.map((c) => (
                <th
                  key={c.key}
                  onClick={(e) => {
                    if (c.key === "action") return;
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    setMenu({ x: r.left, y: r.bottom, key: c.key });
                  }}
                  className={clsx(
                    c.tone,
                    "relative border-b border-r border-black/5 px-2 font-semibold text-[11.5px] select-none whitespace-nowrap overflow-hidden text-ellipsis",
                    c.key === "action" ? "" : "cursor-pointer",
                    c.right ? "text-right" : "text-left",
                  )}
                >
                  {c.label}
                  {isActive(colFilters[c.key]) ? " ⏷" : ""}
                  {colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
                  <span
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const x0 = e.clientX, w0 = c.key === "next" ? widths.next ?? (e.currentTarget.parentElement as HTMLElement).offsetWidth : W(c);
                      const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(60, w0 + ev.clientX - x0) }));
                      const up = () => {
                        window.removeEventListener("mousemove", mv);
                        window.removeEventListener("mouseup", up);
                      };
                      window.addEventListener("mousemove", mv);
                      window.addEventListener("mouseup", up);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-black/15"
                  />
                </th>
              ))}
            </tr>
          </thead>
          {(() => {
            let n = 0;
            return sections.map((s) => (
              <tbody key={s.g}>
                {grouped ? (
                  <tr style={{ height: 32 }}>
                    <td colSpan={shown.length + 2} className={clsx("border-b border-line/60 px-0", groupHead[s.g].cls)}>
                      <span className="sticky left-0 inline-flex items-center gap-1.5 px-3 text-[12px] font-semibold">
                        {groupHead[s.g].icon}
                        {groupHead[s.g].label}
                        <span className="tnum rounded-full bg-surface/70 px-1.5 text-[11px]">{s.list.length}</span>
                      </span>
                    </td>
                  </tr>
                ) : null}
                {s.list.map((r) => {
                  n += 1;
                  const k = kindOf(r);
                  const att = groupOf(k) === "attention";
                  const rowBg = att ? (k === "paid_partial" ? "bg-danger/[0.04]" : "bg-warn/[0.05]") : "bg-surface";
                  return (
                    <tr
                      key={r.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setCtx({ x: e.clientX, y: e.clientY, r });
                      }}
                      onClick={() => onOpen(r)}
                      title={L("แตะเพื่อดูรายละเอียดบิลและเอกสาร", "Tap for bill details and documents", "点击查看单据详情与文档")}
                      className={clsx("group cursor-pointer hover:bg-surface2/60", rowBg, k === "released" && "opacity-75")}
                      style={{ height: 44 }}
                    >
                      <td
                        className={clsx(
                          "border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum bg-surface group-hover:bg-surface2",
                          stickyNum,
                          att && "shadow-[inset_3px_0_0_rgb(var(--c-warn))]",
                          k === "paid_partial" && "!shadow-[inset_3px_0_0_rgb(var(--c-danger))]",
                        )}
                      >
                        {n}
                      </td>
                      <td className="border-b border-r border-line/50 text-center" onClick={(e) => e.stopPropagation()}>
                        {ackable(r) ? (
                          <input
                            type="checkbox"
                            className="w-4 h-4 align-middle"
                            checked={picked.has(r.id)}
                            onChange={() => togglePick(r.id)}
                            aria-label={L("เลือกเพื่อรับทราบ", "Select to acknowledge", "选择以确认")}
                          />
                        ) : null}
                      </td>
                      {shown.map((col) => (
                        <td
                          key={col.key}
                          className={clsx(
                            "border-b border-r border-line/40 px-2 whitespace-nowrap overflow-hidden text-ellipsis",
                            col.right && "text-right tnum",
                          )}
                        >
                          {cell(r, col)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            ));
          })()}
          {rows.length ? (
            <tfoot className="sticky bottom-0 z-10">
              <tr style={{ height: 38 }} className="bg-surface2 font-semibold">
                <td colSpan={2} className={clsx("border-t border-line bg-surface2 text-center text-[11px] text-muted", stickyNum)}>Σ</td>
                {shown.map((c) => (
                  <td key={c.key} className={clsx("border-t border-r border-line/40 bg-surface2 px-2 whitespace-nowrap", c.right && "text-right tnum")}>
                    {c.key === "status"
                      ? L(`${formatInt(rows.length)} รายการ`, `${formatInt(rows.length)} rows`, `${formatInt(rows.length)} 行`)
                      : c.key === "paid"
                        ? formatTHB(sumPaid, false)
                        : c.key === "total"
                          ? formatTHB(sumTotal, false)
                          : ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
        </table>
        {!rows.length && items.length ? (
          <p className="py-10 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5">
            <FilterX size={14} />
            {L("ไม่มีรายการตามตัวกรองคอลัมน์", "No rows match the column filters", "没有符合列筛选的行")}
          </p>
        ) : null}
      </div>

      {menu
        ? (() => {
            const col = cols.find((c) => c.key === menu.key)!;
            return (
              <ColumnMenu
                x={menu.x}
                y={menu.y}
                label={col.label}
                type={col.type}
                values={items.map((r) => text(r, col.key))}
                filter={colFilters[col.key]}
                sortDir={colSort?.key === col.key ? colSort.dir : null}
                onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)}
                onFilter={(f) => setFilter(col.key, f)}
                onHide={() => saveHidden([...hidden, col.key])}
                onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(rows.map((r) => text(r, col.key)), col.label) }))}
                onClose={() => setMenu(null)}
              />
            );
          })()
        : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.r)} onClose={() => setCtx(null)} /> : null}
      {trace ? <OrderTraceDrawer orderNo={trace} onClose={() => setTrace(null)} /> : null}
    </div>
  );
}
