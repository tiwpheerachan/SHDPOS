"use client";
// =====================================================================
// ตารางบิลหน้าร้านแบบ Excel (มาตรฐานเดียวกับหลังบ้าน: xgrid.tsx)
//   · หัวคอลัมน์สีตามธีมแถวเดียว ลอยติดบน · เลขแถว · เมนูหัวคอลัมน์ (เรียง/กรอง/ซ่อน/พอดี) · ลากปรับกว้าง
//   · คลิกขวา/ปุ่ม ⋯ ที่แถว: เปิดบิล · คัดลอกเลขบิล · พิมพ์ซ้ำ · คืน/เปลี่ยน · ที่มาของบิล · ยกเลิกบิล
//   · แยกตามวัน (แถวยอดรวมรายวัน) + แถวสรุปรวมด้านล่าง · ดาวน์โหลด Excel ตามคอลัมน์ที่แสดง
//   · คีย์ลัด: ↑↓ เลือกแถว · Enter เปิดบิล
// =====================================================================
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Columns3, CalendarDays, FilterX, ExternalLink, Copy, Printer, RotateCcw, GitBranch, Ban, Gift, Truck } from "lucide-react";
import type { Order } from "@/lib/types";
import type { Employee } from "@/lib/types";
import { ColumnMenu, ContextMenu, FilterChips, applyColFilters, fitWidth, isActive, copyText, type ColFilter, type ColFilters, type ColType, type CtxItem } from "@/components/admin/xgrid";
import { ExportShareBar } from "@/components/admin/export-share";
import { OwSaleBadge, owSaleLabel, type OwSaleStatus } from "@/components/pos/ow-sale-badge";
import { TaxReqBadge } from "@/components/tax-request";
import { OrderTraceDrawer } from "@/components/order-trace";
import { can } from "@/lib/permissions";
import { formatTHB, formatInt } from "@/lib/money";
import { stampFilename } from "@/lib/export";
import { useToast } from "@/components/toast-host";
import {
  type Lx, type IssueKind, type MatchKind, ISSUE_META, MATCH_META, PAY_META, payLabel, orderPayGroups, countsAsSale, dayKey, StatusPill, Pill,
} from "@/components/pos/orders-smart";

type Col = { key: string; label: string; w: number; type: ColType; tone: string; right?: boolean; defaultHidden?: boolean };
const LS_HIDDEN = "pos_orders.hidden";
const LS_GROUP = "pos_orders.group";
const ROW_H = 38;

export function OrdersTable({
  orders, live, locale, L, employee, owStatus, issueOf, staffOf, matches, searching, keysDisabled, searchRef,
  onOpen, onReprint, onVoid, loading, toolbar, subbar, empty, taxStatus,
}: {
  /** ป้ายคำขอใบกำกับภาษีรายบิล (client_uuid → สถานะ) */
  taxStatus?: Record<string, { status: string; invoice_no: string | null }>;
  orders: Order[];
  live: boolean;
  locale: string;
  L: Lx;
  employee: Employee;
  owStatus: Record<string, OwSaleStatus>;
  issueOf: (o: Order) => IssueKind | null;
  staffOf: (o: Order) => string | undefined;
  matches: Map<string, { kind: MatchKind; detail?: string }>;
  searching: boolean;
  keysDisabled: boolean;
  searchRef: React.RefObject<HTMLInputElement>;
  onOpen: (o: Order) => void;
  onReprint: (o: Order) => void;
  onVoid: (o: Order) => void;
  loading?: boolean;
  /** ส่วนซ้ายของแถบเครื่องมือ (ช่วงวันที่ · ค้นหา · ชิปตัวกรอง) */
  toolbar?: React.ReactNode;
  /** แถวใต้แถบเครื่องมือ (เช่น สรุปผลค้นหา) */
  subbar?: React.ReactNode;
  /** แสดงแทนตารางเมื่อยังไม่มีแถว (โหลด/ผิดพลาด/ว่าง) */
  empty?: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const dateLoc = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-US";
  const [hidden, setHidden] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(LS_HIDDEN) || '["phone"]'); } catch { return ["phone"]; } });
  const [group, setGroup] = useState<boolean>(() => { try { return localStorage.getItem(LS_GROUP) !== "0"; } catch { return true; } });
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [colFilters, setColFilters] = useState<ColFilters>({});
  const [colSort, setColSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number; o: Order } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const [trace, setTrace] = useState<Order | null>(null);
  const [sel, setSel] = useState(-1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canTrace = can(employee, "sales.trace");

  const saveHidden = (h: string[]) => { setHidden(h); try { localStorage.setItem(LS_HIDDEN, JSON.stringify(h)); } catch { /* ignore */ } };
  const toggleGroup = () => { const g = !group; setGroup(g); try { localStorage.setItem(LS_GROUP, g ? "1" : "0"); } catch { /* ignore */ } };

  const cols: Col[] = useMemo(() => [
    { key: "date", label: L("วันที่", "Date", "日期"), w: 96, type: "date", tone: "bg-brand text-white" },
    { key: "time", label: L("เวลา", "Time", "时间"), w: 58, type: "text", tone: "bg-brand text-white" },
    { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), w: 168, type: "text", tone: "bg-brand text-white" },
    ...(searching ? [{ key: "match", label: L("พบจาก", "Matched by", "匹配"), w: 112, type: "text" as ColType, tone: "bg-coral text-ink" }] : []),
    { key: "customer", label: L("ลูกค้า", "Customer", "客户"), w: 130, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "phone", label: L("เบอร์โทร", "Phone", "电话"), w: 110, type: "text", tone: "bg-lavender text-[#4B3A8C]", defaultHidden: true },
    { key: "items", label: L("สินค้า (สรุป)", "Items (summary)", "商品（摘要）"), w: 200, type: "text", tone: "bg-lavender text-[#4B3A8C]" },
    { key: "qty", label: L("ชิ้น", "Qty", "件数"), w: 52, type: "number", tone: "bg-lavender text-[#4B3A8C]", right: true },
    { key: "pay", label: L("วิธีชำระ", "Payment", "付款方式"), w: 104, type: "text", tone: "bg-aqua text-brand" },
    { key: "staff", label: L("พนักงานขาย", "Salesperson", "销售员"), w: 110, type: "text", tone: "bg-aqua text-brand" },
    { key: "discount", label: L("ส่วนลด", "Discount", "折扣"), w: 84, type: "number", tone: "bg-peach text-ink", right: true },
    { key: "net", label: L("ยอดสุทธิ", "Net total", "净额"), w: 100, type: "number", tone: "bg-mint text-ink", right: true },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 112, type: "text", tone: "bg-brand text-white" },
    { key: "sync", label: L("ระบบกลาง / JST", "Central / JST", "中央仓 / JST"), w: 150, type: "text", tone: "bg-brand text-white" },
  ], [L, searching]);

  const time = (iso: string) => new Date(iso).toLocaleTimeString(dateLoc, { hour: "2-digit", minute: "2-digit" });
  const statusText = (o: Order, issue: IssueKind | null) =>
    o.status === "voided" ? L("ยกเลิกแล้ว", "Voided", "已作废") : o.status === "refunded" ? L("คืนครบ", "Refunded", "已全额退款")
      : o.status === "partially_refunded" ? L("คืนบางส่วน", "Part refunded", "部分退款")
      : issue ? L(ISSUE_META[issue].th, ISSUE_META[issue].en, ISSUE_META[issue].zh) : L("สำเร็จ", "Completed", "已完成");
  const syncText = (o: Order) => {
    if (!live) return "";
    const s = o.client_uuid ? owStatus[o.client_uuid] : null;
    return s ? owSaleLabel(s).text : "";
  };
  const itemsText = (o: Order) => {
    const sold = o.items.filter((i) => !i.is_gift);
    const first = (sold[0] ?? o.items[0])?.name ?? "";
    return sold.length > 1 ? `${first} +${sold.length - 1}` : first;
  };
  const qtyOf = (o: Order) => o.items.filter((i) => !i.is_gift).reduce((s, i) => s + i.qty, 0);
  const matchText = (o: Order) => { const m = matches.get(o.id); return m ? `${L(MATCH_META[m.kind].th, MATCH_META[m.kind].en, MATCH_META[m.kind].zh)}${m.detail ? `: ${m.detail}` : ""}` : ""; };

  const text = (o: Order, key: string): string => {
    switch (key) {
      case "date": return dayKey(o.created_at);
      case "time": return time(o.created_at);
      case "bill": return o.order_no;
      case "match": return matchText(o);
      case "customer": return o.customer_name || (o.customer_phone ? "" : L("ลูกค้าทั่วไป", "Walk-in", "散客"));
      case "phone": return o.customer_phone ?? "";
      case "items": return itemsText(o);
      case "qty": return String(qtyOf(o));
      case "pay": return orderPayGroups(o).map((g) => payLabel(g, L)).join(" + ");
      case "staff": return staffOf(o) ?? "";
      case "discount": return String(o.discount_total || 0);
      case "net": return String(o.grand_total);
      case "status": return statusText(o, issueOf(o));
      case "sync": return syncText(o);
      default: return "";
    }
  };
  const typeOf = (k: string) => cols.find((c) => c.key === k)?.type ?? "text";

  const rows = useMemo(() => {
    let r = applyColFilters(orders, colFilters, text, typeOf);
    if (colSort) r = [...r].sort((a, b) => {
      if (colSort.key === "time" || colSort.key === "date") return a.created_at.localeCompare(b.created_at) * colSort.dir;
      const x = text(a, colSort.key), y = text(b, colSort.key);
      return (typeOf(colSort.key) === "number" ? Number(x) - Number(y) : x.localeCompare(y)) * colSort.dir;
    });
    return r;
  }, [orders, colFilters, colSort, owStatus, matches, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  // แยกตามวันได้เมื่อเรียงตามเวลา (ค่าเริ่มต้น หรือเรียงตามวันที่/เวลา)
  const grouped = group && (!colSort || colSort.key === "time" || colSort.key === "date");
  const dayTotals = useMemo(() => {
    const m = new Map<string, { net: number; count: number; voids: number; qty: number }>();
    for (const o of rows) {
      const k = dayKey(o.created_at); const t = m.get(k) ?? { net: 0, count: 0, voids: 0, qty: 0 };
      if (countsAsSale(o)) { t.net += o.grand_total; t.count++; t.qty += qtyOf(o); } else t.voids++;
      m.set(k, t);
    }
    return m;
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const totals = useMemo(() => {
    const sale = rows.filter(countsAsSale);
    return { bills: rows.length, sale: sale.length, qty: sale.reduce((s, o) => s + qtyOf(o), 0), discount: sale.reduce((s, o) => s + (o.discount_total || 0), 0), net: sale.reduce((s, o) => s + o.grand_total, 0) };
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  // แยกตามวันอยู่ → ซ่อนคอลัมน์วันที่ (มีแถววันแล้ว)
  const shown = cols.filter((c) => (!hidden.includes(c.key) || c.key === "match") && !(c.key === "date" && grouped));
  // ค้นหาอยู่ → มีคอลัมน์ "พบจาก" เพิ่ม: บีบคอลัมน์ข้อความให้ทุกคอลัมน์ยังพอดีจอ 1440
  const SHRINK: Record<string, number> = { items: 170, customer: 116, staff: 96, pay: 96, qty: 48 };
  const W = (c: Col) => widths[c.key] ?? (searching && SHRINK[c.key] ? SHRINK[c.key] : c.w);
  const totalW = 36 + 40 + shown.reduce((s, c) => s + W(c), 0);
  const setFilter = (k: string, f: ColFilter | null) => setColFilters((x) => { const n = { ...x }; if (f) n[k] = f; else delete n[k]; return n; });

  useEffect(() => { setSel(-1); }, [orders, colFilters, colSort]);

  // ── คีย์ลัด ↑↓ / Enter (ในช่องค้นหาหรือที่หน้า) ──
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (keysDisabled || menu || ctx || trace || e.metaKey || e.ctrlKey || e.altKey) return;
      const tgt = e.target as HTMLElement | null;
      const typing = !!tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.tagName === "SELECT" || tgt.isContentEditable);
      if (typing && tgt !== searchRef.current) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!rows.length) return;
        e.preventDefault();
        setSel((s) => Math.max(0, Math.min(rows.length - 1, s < 0 ? 0 : s + (e.key === "ArrowDown" ? 1 : -1))));
      } else if (e.key === "Enter") {
        const o = rows[sel] ?? (tgt === searchRef.current && rows.length === 1 ? rows[0] : undefined);
        if (o) { e.preventDefault(); onOpen(o); }
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [keysDisabled, menu, ctx, trace, rows, sel, onOpen, searchRef]);
  useEffect(() => {
    if (sel < 0) return;
    scrollRef.current?.querySelector<HTMLElement>(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const actions = (o: Order): CtxItem[] => {
    const voided = o.status === "voided" || o.status === "refunded";
    return [
      { header: o.order_no },
      { label: L("เปิดรายละเอียดบิล", "Open bill details", "打开单据详情"), icon: <ExternalLink size={14} />, hint: "Enter", onClick: () => onOpen(o) },
      { label: L("คัดลอกเลขบิล", "Copy bill no.", "复制单号"), icon: <Copy size={14} />, onClick: () => void copyText(o.order_no).then((ok) => toast.push({ tone: ok ? "ok" : "warn", title: ok ? L("คัดลอกเลขบิลแล้ว", "Bill no. copied", "已复制单号") : L("คัดลอกไม่ได้", "Copy failed", "复制失败"), body: o.order_no })) },
      { label: L("พิมพ์ใบเสร็จซ้ำ", "Reprint receipt", "补打小票"), icon: <Printer size={14} />, onClick: () => onReprint(o) },
      "sep",
      { label: L("คืน / เปลี่ยนสินค้า", "Return / exchange", "退/换货"), icon: <RotateCcw size={14} />, disabled: voided, onClick: () => router.push(`/pos/returns?order=${encodeURIComponent(o.order_no)}`) },
      ...(canTrace ? [{ label: L("ดูที่มาของบิล", "View bill trace", "查看账单来源"), icon: <GitBranch size={14} />, onClick: () => setTrace(o) } as CtxItem] : []),
      "sep",
      { label: L("ยกเลิกบิล", "Void bill", "作废"), icon: <Ban size={14} />, danger: true, disabled: o.status === "voided", onClick: () => onVoid(o) },
    ];
  };

  const cell = (o: Order, col: Col, ri: number, issue: IssueKind | null) => {
    const voided = o.status === "voided" || o.status === "refunded";
    switch (col.key) {
      case "date": return <span className="tnum text-muted">{new Date(o.created_at).toLocaleDateString(dateLoc, { day: "numeric", month: "short", year: "2-digit" })}</span>;
      case "time": return <span className="tnum text-muted">{time(o.created_at)}</span>;
      case "bill": return (
        <button type="button" data-guide="pos-order-row" onClick={(e) => { e.stopPropagation(); onOpen(o); }}
          className="font-mono text-[12px] font-semibold text-brand hover:underline truncate max-w-full text-left" translate="no">{o.order_no}</button>
      );
      case "match": { const m = matches.get(o.id); return m ? <Pill tone="brand" title={m.detail}>{L(MATCH_META[m.kind].th, MATCH_META[m.kind].en, MATCH_META[m.kind].zh)}{m.detail && m.kind !== "product" ? <span className="font-mono truncate">· {m.detail}</span> : null}</Pill> : null; }
      case "customer": return o.customer_name || o.customer_phone
        ? <span className="truncate">{o.customer_name || o.customer_phone}</span>
        : <span className="text-muted">{L("ลูกค้าทั่วไป", "Walk-in", "散客")}</span>;
      case "items": {
        const sold = o.items.filter((i) => !i.is_gift); const gifts = o.items.length - sold.length;
        return <span className="flex items-center gap-1.5 min-w-0"><span className="truncate">{(sold[0] ?? o.items[0])?.name ?? "—"}</span>
          {sold.length > 1 ? <span className="shrink-0 text-[10.5px] font-semibold px-1.5 rounded bg-surface2">+{sold.length - 1}</span> : null}
          {gifts ? <span className="shrink-0 inline-flex items-center gap-0.5 text-[10.5px] text-brand"><Gift size={11} />{gifts}</span> : null}
          {o.fulfillment === "reserved" || o.fulfillment === "partial" ? <span className="shrink-0 inline-flex items-center gap-0.5 text-[10.5px] text-info" title={L("รอส่งมอบ", "To deliver", "待交付")}><Truck size={11} /></span> : null}</span>;
      }
      case "pay": { const gs = orderPayGroups(o); return <span className="flex gap-1 overflow-hidden">{gs.length ? gs.map((g) => <span key={g} className={`text-[10.5px] font-medium px-1.5 py-0.5 rounded-md whitespace-nowrap ${PAY_META[g].chip}`}>{payLabel(g, L)}</span>) : <span className="text-muted">—</span>}</span>; }
      case "discount": return o.discount_total ? <span className="text-warn">{formatTHB(o.discount_total, false)}</span> : <span className="text-muted">–</span>;
      case "net": return <span className={`font-semibold ${voided ? "line-through text-muted" : ""}`}>{formatTHB(o.grand_total, false)}</span>;
      case "status": { const tx = o.client_uuid ? taxStatus?.[o.client_uuid] : undefined; return tx ? <span className="flex items-center gap-1 min-w-0"><StatusPill o={o} issue={issue} L={L} /><TaxReqBadge status={tx.status} /></span> : <StatusPill o={o} issue={issue} L={L} />; }
      case "sync": {
        if (!live) return <span className="text-muted text-[11px]">{L("โหมดสาธิต", "Demo mode", "演示模式")}</span>;
        const s = o.client_uuid ? owStatus[o.client_uuid] : null;
        return <OwSaleBadge status={s} />;
      }
      case "qty": return <span className="tnum">{formatInt(qtyOf(o))}</span>;
      default: return <span className="truncate">{text(o, col.key)}</span>;
    }
  };

  const dayLabel = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(dateLoc, { weekday: "short", day: "numeric", month: "short" });
  const colIdx = (k: string) => shown.findIndex((c) => c.key === k);
  const netIdx = colIdx("net"), qtyIdx = colIdx("qty"), discIdx = colIdx("discount");
  /** แถวยอดรวม (รายวัน/ทั้งหมด) — วางตัวเลขให้ตรงคอลัมน์ */
  const sumCells = (label: React.ReactNode, v: { qty: number; discount?: number; net: number }, cls: string) => {
    const firstNum = [qtyIdx, discIdx, netIdx].filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? shown.length;
    return (
      <>
        <td colSpan={2 + firstNum} className={`${cls} px-2 text-left`}>{label}</td>
        {shown.slice(firstNum).map((c, i) => (
          <td key={c.key} className={`${cls} px-1.5 ${c.right ? "text-right tnum" : ""}`}>
            {firstNum + i === qtyIdx ? formatInt(v.qty) : firstNum + i === discIdx ? (v.discount != null ? formatTHB(v.discount, false) : "") : firstNum + i === netIdx ? formatTHB(v.net, false) : ""}
          </td>
        ))}
      </>
    );
  };

  const body: React.ReactNode[] = [];
  let lastDay = "";
  rows.forEach((o, ri) => {
    const k = dayKey(o.created_at);
    if (grouped && k !== lastDay) {
      lastDay = k;
      const t = dayTotals.get(k)!;
      body.push(
        <tr key={`d-${k}`} style={{ height: 30 }}>
          {sumCells(<span className="inline-flex items-center gap-2 sticky left-2"><CalendarDays size={13} className="text-brand" /><b>{dayLabel(k)}</b><span className="text-muted font-normal">{formatInt(t.count)} {L("บิล", "bills", "单")}{t.voids ? ` · ${L("ยกเลิก/คืน", "void/ret.", "作废/退")} ${t.voids}` : ""}</span></span>, { qty: t.qty, net: t.net }, "bg-surface2 border-b border-line text-[12px] font-semibold")}
        </tr>,
      );
    }
    const issue = issueOf(o);
    const voided = o.status === "voided" || o.status === "refunded";
    body.push(
      <tr key={o.id} data-idx={ri} onClick={() => { setSel(ri); onOpen(o); }} onContextMenu={(e) => { e.preventDefault(); setSel(ri); setCtx({ x: e.clientX, y: e.clientY, o }); }}
        className={`group cursor-pointer ${ri === sel ? "bg-brand/[0.08]" : "hover:bg-surface2/60"} ${voided ? "opacity-70" : ""}`} style={{ height: ROW_H }}>
        <td className={`border-b border-r border-line/50 text-center text-[10.5px] text-muted tnum sticky left-0 z-[2] ${ri === sel ? "bg-brand/10 text-brand font-semibold" : "bg-surface group-hover:bg-surface2"} ${issue ? "shadow-[inset_3px_0_0_rgb(var(--c-warn))]" : ""}`}>{ri + 1}</td>
        <td className={`border-b border-r border-line/50 text-center sticky left-[36px] z-[2] ${ri === sel ? "bg-brand/10" : "bg-surface group-hover:bg-surface2"}`} onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setSel(ri); setCtx({ x: r.left, y: r.bottom + 2, o }); }} title={L("เมนู", "Actions", "操作")} aria-label={L("เมนู", "Actions", "操作")}
            className="h-8 w-8 grid place-items-center rounded-md text-muted hover:text-ink hover:bg-surface2 mx-auto"><MoreHorizontal size={16} /></button>
        </td>
        {shown.map((col) => (
          <td key={col.key} title={["status", "sync", "pay", "match"].includes(col.key) ? undefined : text(o, col.key)} className={`border-b border-r border-line/40 px-1.5 whitespace-nowrap overflow-hidden text-ellipsis ${col.right ? "text-right tnum" : ""}`}>
            {cell(o, col, ri, issue)}
          </td>
        ))}
      </tr>,
    );
  });

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-line">
        {toolbar}
        <div className="ml-auto flex items-center gap-1.5">
        <span className="relative">
          <button type="button" onClick={() => setColsOpen((x) => !x)} className="h-9 px-2.5 rounded-xl border border-line text-[12px] inline-flex items-center gap-1.5 hover:bg-surface2"><Columns3 size={13} />{L("คอลัมน์", "Columns", "列")}{hidden.filter((h) => cols.some((c) => c.key === h)).length ? <span className="text-muted">({cols.length - shown.length} {L("ซ่อน", "hidden", "隐藏")})</span> : null}</button>
          {colsOpen ? (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setColsOpen(false)} />
              <div className="absolute right-0 mt-1 z-50 w-56 rounded-xl border border-line bg-surface shadow-pop p-1.5 max-h-[60vh] overflow-auto">
                {cols.filter((c) => c.key !== "match").map((c) => (
                  <label key={c.key} className="flex items-center gap-2 px-2 py-1.5 text-[12px] rounded-md hover:bg-surface2 cursor-pointer">
                    <input type="checkbox" className="accent-[#132436]" checked={!hidden.includes(c.key)} onChange={() => saveHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />{c.label}
                  </label>
                ))}
                <button type="button" onClick={() => { saveHidden([]); setWidths({}); }} className="w-full text-left px-2 py-1.5 text-[11.5px] text-muted underline">{L("แสดงทุกคอลัมน์", "Show all columns", "显示全部列")}</button>
              </div>
            </>
          ) : null}
        </span>
        <button type="button" onClick={toggleGroup} className={`h-9 px-3 rounded-xl text-[12px] inline-flex items-center gap-1.5 ${grouped ? "bg-brand text-white" : "border border-line hover:bg-surface2"}`} title={colSort && !grouped && group ? L("เรียงตามคอลัมน์อื่นอยู่ — แยกตามวันได้เมื่อเรียงตามเวลา", "Sorted by another column — grouping needs time order", "按其他列排序中") : undefined}>
          <CalendarDays size={13} />{L("แยกตามวัน", "Group by day", "按日分组")}
        </button>
        {colSort ? <button type="button" onClick={() => setColSort(null)} className="h-9 px-2.5 text-[12px] text-muted hover:text-ink">{L("ล้างการเรียง", "Clear sort", "取消排序")} ({cols.find((c) => c.key === colSort.key)?.label} {colSort.dir === 1 ? "↑" : "↓"})</button> : null}
                <ExportShareBar
          className="ml-auto"
          size="sm"
          share={false}
          filename={stampFilename("pos-orders")}
          title={L("รายการบิล", "Bills", "单据列表")}
          rows={rows}
          columns={shown.map((c) => ({ key: c.key, label: c.label, map: (o: Order) => (c.type === "number" ? Number(text(o, c.key)) || 0 : c.key === "status" ? statusText(o, issueOf(o)) : text(o, c.key)) }))}
        />
        </div>
      </div>
      {subbar ? <div className="px-3 py-1.5 border-b border-line bg-brand/[0.03]">{subbar}</div> : null}
      {Object.keys(colFilters).some((k) => isActive(colFilters[k])) ? (
        <div className="px-3 py-1.5 border-b border-line bg-brand/[0.03]">
          <FilterChips filters={colFilters} label={(k) => cols.find((c) => c.key === k)?.label ?? k} typeOf={typeOf} onClear={(k) => setFilter(k, null)} onClearAll={() => setColFilters({})} count={rows.length} total={orders.length} />
        </div>
      ) : null}
      {empty && !orders.length ? empty : (
      <div ref={scrollRef} className="overflow-auto max-h-[calc(100dvh-12rem)] min-h-[12rem]">
        <table className="border-separate border-spacing-0 text-[12.5px]" style={{ tableLayout: "fixed", width: totalW, minWidth: "100%" }}>
          <colgroup><col style={{ width: 36 }} /><col style={{ width: 40 }} />{shown.map((c) => <col key={c.key} style={{ width: W(c) }} />)}</colgroup>
          <thead className="sticky top-0 z-10"><tr style={{ height: 36 }}>
            <th className="bg-brand border-b border-white/10 sticky left-0 z-20 text-[10.5px] text-white/70 font-medium">#</th>
            <th className="bg-brand border-b border-white/10 sticky left-[36px] z-20" />
            {shown.map((c) => (
              <th key={c.key} onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ x: r.left, y: r.bottom, key: c.key }); }}
                onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, key: c.key }); }}
                className={`${c.tone} relative border-b border-r border-black/5 px-2 font-semibold text-[11.5px] cursor-pointer select-none whitespace-nowrap overflow-hidden text-ellipsis ${c.right ? "text-right" : "text-left"}`}>
                {c.label}{isActive(colFilters[c.key]) ? " ⏷" : ""}{colSort?.key === c.key ? (colSort.dir === 1 ? " ↑" : " ↓") : ""}
                <span onMouseDown={(e) => { e.stopPropagation(); const x0 = e.clientX, w0 = W(c); const mv = (ev: MouseEvent) => setWidths((w) => ({ ...w, [c.key]: Math.max(50, w0 + ev.clientX - x0) })); const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                  onClick={(e) => e.stopPropagation()} className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-black/15" />
              </th>
            ))}
          </tr></thead>
          <tbody>{body}</tbody>
          {rows.length ? (
            <tfoot className="sticky bottom-0 z-10"><tr style={{ height: 36 }}>
              {sumCells(
                <span className="sticky left-2 inline-flex items-center gap-2">{L("รวม", "Total", "合计")} <span className="font-normal text-white/75">{formatInt(totals.bills)} {L("บิล", "bills", "单")}{totals.bills !== totals.sale ? ` · ${L("นับยอด", "counted", "计入")} ${formatInt(totals.sale)}` : ""}</span></span>,
                { qty: totals.qty, discount: totals.discount, net: totals.net },
                "bg-brand text-white font-semibold text-[12.5px] border-t border-white/10",
              )}
            </tr></tfoot>
          ) : null}
        </table>
        {!rows.length && !loading && orders.length ? (
          <p className="py-10 text-center text-sm text-muted inline-flex w-full justify-center items-center gap-1.5"><FilterX size={14} />{L("ไม่มีบิลตามตัวกรองคอลัมน์", "No bills match the column filters", "没有符合列筛选的单据")}
            <button type="button" onClick={() => setColFilters({})} className="text-brand underline ml-1">{L("ล้าง", "Clear", "清除")}</button></p>
        ) : null}
      </div>
      )}

      {menu ? (() => { const col = cols.find((c) => c.key === menu.key); if (!col) return null; return (
        <ColumnMenu x={menu.x} y={menu.y} label={col.label} type={col.type}
          values={applyColFilters(orders, Object.fromEntries(Object.entries(colFilters).filter(([k]) => k !== col.key)), text, typeOf).map((o) => text(o, col.key))}
          filter={colFilters[col.key]} sortDir={colSort?.key === col.key ? colSort.dir : null}
          onSort={(d) => setColSort(d ? { key: col.key, dir: d } : null)} onFilter={(f) => setFilter(col.key, f)}
          onHide={col.key === "bill" || col.key === "match" ? undefined : () => saveHidden([...hidden, col.key])}
          onAutoFit={() => setWidths((w) => ({ ...w, [col.key]: fitWidth(rows.map((r) => text(r, col.key)), col.label) }))} onClose={() => setMenu(null)} />); })() : null}
      {ctx ? <ContextMenu x={ctx.x} y={ctx.y} items={actions(ctx.o)} onClose={() => setCtx(null)} /> : null}
      {trace ? <OrderTraceDrawer clientUuid={trace.client_uuid} orderNo={trace.order_no} onClose={() => setTrace(null)} /> : null}
    </div>
  );
}
