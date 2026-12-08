"use client";
// รอลูกค้ารับของ — ลูกค้าจ่ายเต็มแล้ว มารับของทีหลัง (ไม่รับมัดจำ) · 0077
//   ส่งมอบได้หลายครั้ง · สินค้า SN ต้องสแกนให้ตรงกับเครื่องในบิล · บันทึกชื่อผู้รับ · คืนเงินก่อนมารับ = ยอดรอรับลดเอง
//   หน้าตาแบบตารางหลังบ้าน: KPI แถวเดียว · ชิปความเร่งด่วน (เลยนัด/วันนี้/ใกล้ถึง) · ตาราง Excel (เรียง/กรอง/ซ่อน/คลิกขวา) · ดาวน์โหลด Excel
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { PackageCheck, Search, Plus, AlertTriangle, CheckCircle2, ScanLine, Clock, Phone, History, X, Info, Copy, GitBranch, Eye, Wallet, CalendarClock, FileText } from "lucide-react";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { Button, Input, Badge, Modal, Field, Skeleton, Segmented, Drawer, DrawerTabs } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { SheetGrid, KpiStrip, CountChips, type SheetCol } from "@/components/pos/pickups-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { OrderTraceButton, OrderTraceDrawer } from "@/components/order-trace";
import { OrderDocsPanel } from "@/components/order-docs";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { formatTHB } from "@/lib/money";
import { useL } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";

type Item = { order_item_id: string; sku: string; name: string; qty: number; picked_qty: number; returned_qty: number; serials: string[]; picked_serials: string[] };
type Row = { order_id: string; status: "pending" | "partial" | "completed" | "cancelled"; due_date: string | null; contact_name: string | null; contact_phone: string | null; note: string | null;
  items: Item[]; created_at: string; completed_at: string | null; version: number; remaining: number; orders: { order_no: string; client_uuid: string; grand_total: number; created_at: string } };
type Detail = { pickup: Row; order: { order_no: string; client_uuid?: string; grand_total: number; created_at: string; status: string }; events: { kind: string; items: { sku: string; qty: number; serials?: string[] }[]; receiver_name: string | null; note: string | null; actor_id: string | null; created_at: string }[]; names: Record<string, string> };

const STATUS = (): Record<Row["status"], { label: string; tone: "warn" | "info" | "ok" | "neutral" }> => ({
  pending: { label: tr("รอรับ", "Awaiting pickup", "待取货"), tone: "warn" }, partial: { label: tr("รับบางส่วน", "Partly picked up", "部分取货"), tone: "info" }, completed: { label: tr("รับครบแล้ว", "Picked up", "已全部取货"), tone: "ok" }, cancelled: { label: tr("ยกเลิก (คืนเงินแล้ว)", "Cancelled (refunded)", "已取消（已退款）"), tone: "neutral" },
});
const todayStr = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Bangkok" })).toISOString().slice(0, 10);
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" }) : "—");
const left = (i: Item) => Number(i.qty) - Number(i.picked_qty) - Number(i.returned_qty);
const isOpen = (r: Row) => r.status === "pending" || r.status === "partial";
/** จำนวนวันจากวันนี้ถึงวันนัด (ลบ = เลยนัด) */
const daysTo = (due: string | null, today: string) => (due ? Math.round((Date.parse(due.slice(0, 10)) - Date.parse(today)) / 86400000) : null);
/** สรุปสิ่งที่ต้องทำก่อนส่งมอบ: SN ที่ต้องสแกน · ของไม่มี SN ที่ต้องหยิบ · รับไปแล้ว/ต้องได้ทั้งหมด · คืนเงินก่อนรับ */
function prep(r: Row) {
  let sn = 0, plain = 0, picked = 0, owed = 0, refunded = 0;
  for (const i of r.items) {
    const rem = Math.max(0, left(i));
    if (i.serials.length) sn += rem; else plain += rem;
    picked += Number(i.picked_qty); refunded += Number(i.returned_qty); owed += Number(i.qty) - Number(i.returned_qty);
  }
  return { sn, plain, picked, owed, refunded };
}
type Urg = "all" | "overdue" | "today" | "soon" | "nodate" | "partial";

export default function PickupsPage() {
  const L = useL();
  const { employee, branchId } = useSession();
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null), [status, setStatus] = useState<"open" | "done" | "all">("open"), [q, setQ] = useState("");
  const [urg, setUrg] = useState<Urg>("all");
  const [openId, setOpenId] = useState<string | null>(null), [detail, setDetail] = useState<Detail | null>(null), [tab, setTab] = useState<"handover" | "docs">("handover");
  const [trace, setTrace] = useState<{ cu: string; no: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false), [form, setForm] = useState({ order_no: "", due: "", note: "" }), [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!branchId) return;
    try {
      const r = await fetch(`/api/pos/pickups?branch_id=${branchId}&status=${status}&q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setRows(j.pickups);
    } catch (e) { setRows([]); toast.push({ tone: "danger", title: L("โหลดรายการรอรับไม่สำเร็จ", "Failed to load pickups", "加载待取货列表失败"), body: e instanceof Error ? e.message : String(e) }); }
  }, [branchId, status, q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => void load(), q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
  const loadDetail = useCallback(async (id: string) => {
    const r = await fetch(`/api/pos/pickups?order_id=${id}`, { cache: "no-store" }); const j = await r.json();
    if (!r.ok) { toast.push({ tone: "danger", title: L("เปิดรายการไม่สำเร็จ", "Failed to open item", "打开项目失败"), body: j.error }); return; }
    setDetail(j);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDetail(null); setTab("handover"); if (openId) void loadDetail(openId); }, [openId, loadDetail]);

  async function create() {
    setBusy(true);
    try {
      const r = await fetch("/api/pos/pickups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", branch_id: branchId, order_no: form.order_no.trim(), due: form.due || null, note: form.note }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: j.replay ? L("บิลนี้ตั้งรอรับไว้แล้ว", "This bill is already set for pickup", "此单据已设为待取货") : L("ตั้งเป็นรอลูกค้ามารับแล้ว", "Set for customer pickup", "已设为待客户取货") });
      setCreateOpen(false); setForm({ order_no: "", due: "", note: "" }); await load(); setOpenId(j.order_id);
    } catch (e) { toast.push({ tone: "danger", title: L("ตั้งรอรับไม่สำเร็จ", "Failed to set pickup", "设置待取货失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  const today = todayStr();
  const urgOf = (r: Row): Urg | null => {
    if (!isOpen(r)) return null;
    const d = daysTo(r.due_date, today);
    return d === null ? "nodate" : d < 0 ? "overdue" : d === 0 ? "today" : d <= 3 ? "soon" : null;
  };
  const stats = useMemo(() => {
    const open = (rows ?? []).filter(isOpen);
    const overdue = open.filter((r) => r.due_date && r.due_date < today);
    return {
      open: open.length, overdue: overdue.length, dueToday: open.filter((r) => r.due_date === today).length, units: open.reduce((s, r) => s + r.remaining, 0),
      snUnits: open.reduce((s, r) => s + prep(r).sn, 0), value: open.reduce((s, r) => s + Number(r.orders.grand_total), 0),
      oldestOverdue: overdue.reduce((m, r) => Math.max(m, -(daysTo(r.due_date, today) ?? 0)), 0),
    };
  }, [rows, today]);
  const counts = useMemo(() => {
    const c: Record<Urg, number> = { all: rows?.length ?? 0, overdue: 0, today: 0, soon: 0, nodate: 0, partial: 0 };
    for (const r of rows ?? []) { const u = urgOf(r); if (u) c[u]++; if (r.status === "partial") c.partial++; }
    return c;
  }, [rows, today]); // eslint-disable-line react-hooks/exhaustive-deps
  // เรียงตามความเร่งด่วน: เลยนัด → วันนี้ → ใกล้ถึง → ไม่มีวันนัด → ปิดแล้ว (เรียงอื่นได้จากหัวคอลัมน์)
  const view = useMemo(() => {
    const rank = (r: Row) => (!isOpen(r) ? 9e6 : r.due_date ? (daysTo(r.due_date, today) ?? 0) : 5e6);
    return (rows ?? [])
      .filter((r) => urg === "all" || (urg === "partial" ? r.status === "partial" : urgOf(r) === urg))
      .sort((a, b) => rank(a) - rank(b) || a.created_at.localeCompare(b.created_at));
  }, [rows, urg, today]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!employee || !branchId) return null;
  if (!isLiveMode()) return <div className="p-8 text-center text-sm text-muted">{L("เมนูนี้ใช้กับระบบจริง (ข้อมูลอยู่ที่เซิร์ฟเวอร์กลาง)", "This menu works in live mode only (data on central server)", "此菜单仅用于正式系统（数据在中央服务器）")}</div>;
  if (!can(employee, "pos.sell")) return <div className="p-8 text-center text-sm text-muted">{L("ไม่มีสิทธิ์", "No permission", "无权限")}</div>;
  const canHand = can(employee, "pickup.handover");
  const canTrace = can(employee, "sales.trace");

  const dueLabel = (r: Row) => {
    const d = daysTo(r.due_date, today);
    if (d === null) return isOpen(r) ? L("ไม่ได้นัด", "No date", "未约定") : "—";
    if (!isOpen(r)) return day(r.due_date);
    return d < 0 ? L(`เลยนัด ${-d} วัน`, `${-d}d overdue`, `逾期 ${-d} 天`) : d === 0 ? L("วันนี้", "Today", "今天") : d === 1 ? L("พรุ่งนี้", "Tomorrow", "明天") : L(`อีก ${d} วัน`, `In ${d} days`, `${d} 天后`);
  };
  const missingOf = (r: Row) => {
    const p = prep(r), out: string[] = [];
    if (p.sn) out.push(L(`สแกน SN ${p.sn} เครื่อง`, `Scan ${p.sn} SN`, `扫描 ${p.sn} 个 SN`));
    if (p.plain) out.push(L(`หยิบของ ${p.plain} ชิ้น`, `Pick ${p.plain} pcs`, `取货 ${p.plain} 件`));
    return out;
  };
  const pendingText = (r: Row) => r.items.filter((i) => left(i) > 0).map((i) => `${i.sku} ×${left(i)}`).join(", ");
  const openRow = (r: Row) => setOpenId(r.order_id);
  const leftTotal = view.reduce((s, r) => s + r.remaining, 0);

  const cols: SheetCol<Row>[] = [
    { key: "due", label: L("วันนัดรับ", "Pickup due", "约定取货"), w: 136, type: "date", text: (r) => r.due_date ?? "", sort: (r) => (r.due_date ? Date.parse(r.due_date) : 9e15),
      render: (r) => { const u = urgOf(r); return (
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span className={clsx("px-2 h-6 inline-flex items-center rounded-full text-[11px] font-semibold shrink-0", u === "overdue" ? "bg-danger/15 text-danger" : u === "today" ? "bg-warn/18 text-warn" : u === "soon" ? "bg-info/12 text-info" : u === "nodate" ? "bg-surface2 text-muted" : "text-muted")}>{dueLabel(r)}</span>
          {isOpen(r) && r.due_date ? <span className="text-[10.5px] text-muted truncate">{day(r.due_date)}</span> : null}
        </span>); } },
    { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), w: 178, text: (r) => r.orders.order_no,
      render: (r) => <span className="font-mono text-[12px] text-brand group-hover:underline" translate="no">{r.orders.order_no}</span> },
    { key: "sold", label: L("วันที่ขาย", "Sold", "销售日期"), w: 96, type: "date", text: (r) => r.orders.created_at.slice(0, 10), render: (r) => <span className="text-muted">{day(r.orders.created_at)}</span> },
    { key: "customer", label: L("ลูกค้า", "Customer", "客户"), w: 114, text: (r) => r.contact_name ?? "" },
    { key: "phone", label: L("เบอร์โทร", "Phone", "电话"), w: 100, noExport: true, text: (r) => r.contact_phone ?? "", render: (r) => (r.contact_phone ? <a href={`tel:${r.contact_phone}`} className="tnum hover:text-brand">{r.contact_phone}</a> : <span className="text-muted">—</span>) },
    { key: "items", label: L("รายการค้างรับ", "Items pending", "待取项目"), w: 164, text: pendingText, render: (r) => <span translate="no">{pendingText(r) || <span className="text-muted">—</span>}</span> },
    { key: "progress", label: L("รับแล้ว / ทั้งหมด", "Picked / total", "已取 / 总数"), w: 112, type: "number", right: true, text: (r) => String(r.remaining), sort: (r) => r.remaining,
      total: L(`ค้าง ${leftTotal} ชิ้น`, `${leftTotal} pcs left`, `待取 ${leftTotal} 件`),
      render: (r) => { const p = prep(r); const pct = p.owed ? Math.round((p.picked / p.owed) * 100) : 100; return (
        <span className="flex items-center gap-1.5 justify-end">
          <span className="w-10 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={clsx("block h-full rounded-full", pct >= 100 ? "bg-ok" : "bg-brand")} style={{ width: `${pct}%` }} /></span>
          <span className="tnum"><b>{p.picked}</b>/{p.owed}</span>
        </span>); } },
    { key: "missing", label: L("ต้องทำก่อนส่งมอบ", "To do before handover", "交付前待办"), w: 156, text: (r) => (isOpen(r) ? missingOf(r).join(" · ") : L("ปิดแล้ว", "Closed", "已关闭")),
      render: (r) => !isOpen(r) ? <span className="text-muted">{L("ปิดแล้ว", "Closed", "已关闭")}</span> : (
        <span className="inline-flex items-center gap-1 min-w-0">{missingOf(r).map((m) => <span key={m} className="px-1.5 h-6 inline-flex items-center rounded-full bg-warn/12 text-warn text-[11px] font-medium shrink-0">{m}</span>)}</span>) },
    { key: "total", label: L("ยอดบิล (จ่ายครบ)", "Bill total (paid)", "单据金额（已付清）"), w: 116, type: "number", right: true, text: (r) => String(Number(r.orders.grand_total)),
      render: (r) => <b>{formatTHB(Number(r.orders.grand_total), false)}</b>, total: formatTHB(view.reduce((s, r) => s + Number(r.orders.grand_total), 0), false) },
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 112, text: (r) => STATUS()[r.status].label, render: (r) => <Badge tone={STATUS()[r.status].tone}>{STATUS()[r.status].label}</Badge> },
    { key: "waiting", label: L("รอมาแล้ว (วัน)", "Waiting (days)", "已等待（天）"), w: 100, type: "number", right: true, text: (r) => String(Math.max(0, Math.round((Date.parse(today) - Date.parse(r.orders.created_at.slice(0, 10))) / 86400000))) },
    { key: "note", label: L("หมายเหตุ", "Note", "备注"), w: 180, text: (r) => r.note ?? "" },
    { key: "closed", label: L("ปิดงานเมื่อ", "Closed at", "关闭时间"), w: 104, type: "date", text: (r) => r.completed_at?.slice(0, 10) ?? "", render: (r) => <span className="text-muted">{day(r.completed_at)}</span> },
  ];
  const actions = (r: Row): CtxItem[] => [
    { header: `${r.orders.order_no}${r.contact_name ? ` · ${r.contact_name}` : ""}` },
    isOpen(r) && canHand
      ? { label: L("ส่งมอบของ", "Hand over", "交付"), icon: <PackageCheck size={13} />, hint: L("คลิกแถว", "click row", "点击行"), onClick: () => openRow(r) }
      : { label: L("เปิดรายละเอียด", "Open details", "打开详情"), icon: <Eye size={13} />, hint: L("คลิกแถว", "click row", "点击行"), onClick: () => openRow(r) },
    { label: L("คัดลอกเลขบิล", "Copy bill no.", "复制单号"), icon: <Copy size={13} />, onClick: () => void copyText(r.orders.order_no) },
    ...(r.contact_phone ? [{ label: L(`โทรหาลูกค้า ${r.contact_phone}`, `Call ${r.contact_phone}`, `致电 ${r.contact_phone}`), icon: <Phone size={13} />, onClick: () => { window.location.href = `tel:${r.contact_phone}`; } }] : []),
    ...(canTrace ? ["sep" as const, { label: L("ดูที่มาของบิล", "Bill trace", "账单来源"), icon: <GitBranch size={13} />, onClick: () => setTrace({ cu: r.orders.client_uuid, no: r.orders.order_no }) }] : []),
  ];
  const urgOptions: { value: Urg; label: string; count: number; tone?: "danger" | "warn" | "ok" }[] = [
    { value: "all", label: L("ทั้งหมด", "All", "全部"), count: counts.all },
    { value: "overdue", label: L("เลยนัด", "Overdue", "已逾期"), count: counts.overdue, tone: "danger" },
    { value: "today", label: L("นัดวันนี้", "Due today", "今日"), count: counts.today, tone: "warn" },
    { value: "soon", label: L("ภายใน 3 วัน", "Within 3 days", "3 天内"), count: counts.soon },
    { value: "nodate", label: L("ไม่ได้นัด", "No date", "未约定"), count: counts.nodate },
    { value: "partial", label: L("รับบางส่วน", "Partly picked", "部分取货"), count: counts.partial },
  ];
  const cu = detail ? (detail.order.client_uuid ?? detail.pickup.orders?.client_uuid) : undefined;

  return (
    <PosPage title={L("รอลูกค้ารับของ", "Customer pickups", "待客户取货")} icon={<PackageCheck size={18} />}
      actions={<Button data-guide="posx-pickup-create" variant="primary" className="!h-10" onClick={() => setCreateOpen(true)}><Plus size={16} /> {L("ตั้งจากเลขบิล", "From bill no.", "按单号设置")}</Button>}>
      <div className="w-full px-4 sm:px-6 py-3 space-y-3">
        <div data-guide="posx-pickup-stats"><KpiStrip items={[
          { label: L("บิลค้างรับ", "Open bills", "待取单据"), value: stats.open, icon: <PackageCheck size={15} />, onClick: () => { setStatus("open"); setUrg("all"); }, active: status === "open" && urg === "all" },
          { label: L("ชิ้นที่ยังอยู่ในร้าน", "Units still in store", "店内待取件数"), value: stats.units, sub: stats.snUnits ? L(`มี SN ${stats.snUnits}`, `${stats.snUnits} with SN`, `含 SN ${stats.snUnits}`) : undefined, icon: <Clock size={15} /> },
          { label: L("นัดรับวันนี้", "Due today", "今日取货"), value: stats.dueToday, tone: stats.dueToday ? "warn" : undefined, icon: <CalendarClock size={15} />, onClick: () => setUrg("today"), active: urg === "today" },
          { label: L("เกินวันนัด", "Overdue", "已逾期"), value: stats.overdue, sub: stats.oldestOverdue ? L(`นานสุด ${stats.oldestOverdue} วัน`, `max ${stats.oldestOverdue}d`, `最长 ${stats.oldestOverdue} 天`) : undefined, tone: stats.overdue ? "danger" : undefined, icon: <AlertTriangle size={15} />, onClick: () => setUrg("overdue"), active: urg === "overdue" },
          { label: L("ลูกค้าจ่ายแล้ว รอรับของ", "Paid, awaiting pickup", "已付款待取货"), value: formatTHB(stats.value, false), tone: "ok", icon: <Wallet size={15} /> },
        ]} /></div>
        <p data-guide="posx-pickup-policy" className="text-[12px] text-muted flex items-start gap-1.5 rounded-xl bg-surface2/60 border border-line/60 px-3 py-2"><Info size={13} className="mt-0.5 shrink-0 text-brand" /><span>{L("นโยบายร้าน: ไม่รับมัดจำ — ลูกค้าจ่ายเต็มจำนวน ออกบิล แล้วค่อยมารับของ · ของที่รอรับเป็นของลูกค้าแล้ว (ตัดสต๊อกตอนขาย) ให้แยกเก็บ ไม่ขายซ้ำ และไม่ต้องนับในรอบตรวจนับ", "Store policy: no deposits — customer pays in full, bill is issued, goods picked up later · Goods awaiting pickup belong to the customer (stock deducted at sale): keep separate, do not resell, exclude from stock counts", "门店政策：不收定金 — 客户全额付款并出单后再来取货 · 待取商品已属于客户（销售时已扣库存），请单独存放，不得再售，盘点时不计入")}</span></p>
        <div data-guide="posx-pickup-table">
          {rows === null ? <div className="space-y-1.5">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div> : (
            <SheetGrid<Row>
              id="pos-pickups"
              cols={cols}
              rows={view}
              rowKey={(r) => r.order_id}
              rowGuide="posx-pickup-row"
              onOpen={openRow}
              actions={actions}
              rowTone={(r) => { const u = urgOf(r); return u === "overdue" ? "danger" : u === "today" ? "warn" : null; }}
              rowClass={(r) => (isOpen(r) ? "" : "text-muted")}
              defaultHidden={["sold", "waiting", "note", "closed"]}
              primary={{ label: L("ทำต่อ", "Next step", "下一步"), w: 112, render: (r) => isOpen(r) && canHand
                ? <Button variant="primary" className="!h-10 w-full !px-2 !text-xs" onClick={() => openRow(r)}><PackageCheck size={14} /> {L("ส่งมอบ", "Hand over", "交付")}</Button>
                : <Button variant="ghost" className="!h-10 w-full !px-2 !text-xs" onClick={() => openRow(r)}><Eye size={14} /> {L("ดู", "View", "查看")}</Button> }}
              toolbar={<>
                <div data-guide="posx-pickup-search" className="relative w-full sm:w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("เลขบิล / ชื่อ / เบอร์", "Bill no. / name / phone", "单号 / 姓名 / 电话")} className="pl-9 !h-10" /></div>
                <span data-guide="posx-pickup-filter" className="inline-flex"><Segmented value={status} onChange={(v) => { setStatus(v); setUrg("all"); }} options={[{ value: "open", label: L("ค้างรับ", "Open", "待取") }, { value: "done", label: L("ปิดแล้ว", "Closed", "已关闭") }, { value: "all", label: L("ทั้งหมด", "All", "全部") }]} /></span>
                {status !== "done" && urgOptions.some((o) => o.value !== "all" && o.count > 0) ? <CountChips value={urg} onChange={setUrg} options={urgOptions.filter((o) => o.value === "all" || o.count > 0 || o.value === urg)} /> : null}
              </>}
              exportName="pickups"
              exportTitle={L("รอลูกค้ารับของ", "Customer pickups", "待客户取货")}
              empty={rows.length
                ? L("ไม่มีรายการตามตัวกรองนี้", "No rows match this filter", "没有符合筛选的项目")
                : status === "open" ? L("ไม่มีของรอลูกค้ามารับ — ตอนขาย ติ๊ก “ลูกค้ามารับของภายหลัง” ก่อนรับเงิน หรือกด “ตั้งจากเลขบิล”", "No goods awaiting pickup — tick “Customer picks up later” before payment, or use “From bill no.”", "没有待客户取货的商品 — 销售时在收款前勾选“客户稍后取货”，或点击“按单号设置”") : L("ไม่มีรายการ", "No items", "没有项目")}
            />
          )}
        </div>
        <p className="text-[11px] text-muted">{L("ไฟล์ Excel ไม่รวมเบอร์โทรลูกค้า · หน้านี้ไม่มีลิงก์แชร์ เพราะมีข้อมูลลูกค้า", "Excel excludes customer phone numbers · no share link on this page because it holds customer data", "Excel 不含客户电话 · 此页含客户资料，不提供分享链接")}</p>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={L("ตั้งรอลูกค้ามารับ จากบิลที่ขายแล้ว", "Set pickup from a sold bill", "从已售单据设置待取货")} size="sm"
        footer={<><Button variant="ghost" onClick={() => setCreateOpen(false)}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button data-guide="posx-pickup-save" variant="primary" loading={busy} disabled={!form.order_no.trim()} onClick={() => void create()}>{L("บันทึก", "Save", "保存")}</Button></>}>
        <div data-guide="posx-pickup-form" className="space-y-3">
          <Field label={L("เลขบิล *", "Bill no. *", "单号 *")}><Input autoFocus value={form.order_no} onChange={(e) => setForm({ ...form, order_no: e.target.value })} placeholder={L("เช่น UAT-33856-261125-0011", "e.g. UAT-33856-261125-0011", "例如 UAT-33856-261125-0011")} className="font-mono" /></Field>
          <Field label={L("วันนัดรับ (ไม่บังคับ)", "Pickup date (optional)", "取货日期（可选）")}><Input type="date" min={today} value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></Field>
          <Field label={L("หมายเหตุ", "Note", "备注")}><Input data-guide="posx-pickup-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={L("เช่น ลูกค้าโอนแล้ว มารับวันเสาร์", "e.g. paid by transfer, picking up Saturday", "例如：客户已转账，周六取货")} /></Field>
        </div>
      </Modal>

      <Drawer open={!!openId} onClose={() => setOpenId(null)} width="lg" title={detail ? <span className="font-mono" translate="no">{detail.order.order_no}</span> : L("กำลังโหลด…", "Loading…", "加载中…")}
        subtitle={detail ? `${detail.pickup.contact_name ?? L("ไม่ระบุชื่อ", "No name", "未填姓名")}${detail.pickup.contact_phone ? ` · ${detail.pickup.contact_phone}` : ""} · ${L("ยอด", "Total", "金额")} ${formatTHB(Number(detail.order.grand_total))}` : undefined}
        badge={detail ? <Badge tone={STATUS()[detail.pickup.status].tone}>{STATUS()[detail.pickup.status].label}</Badge> : undefined}>
        {detail ? <>
          <DrawerTabs value={tab} onChange={setTab} options={[
            { value: "handover", label: <span className="inline-flex items-center gap-1.5"><PackageCheck size={14} />{isOpen(detail.pickup) ? L("ส่งมอบ", "Hand over", "交付") : L("รายการและประวัติ", "Items & history", "项目与历史")}</span> },
            { value: "docs", label: <span className="inline-flex items-center gap-1.5"><FileText size={14} />{L("บิลและเอกสาร", "Bill & documents", "单据与文件")}</span> },
          ]} />
          {tab === "handover" ? <>
            <PickupSummary detail={detail} today={today} />
            <Handover key={`${detail.pickup.order_id}:${detail.pickup.version}`} detail={detail} canHand={canHand} onDone={async () => { await load(); if (openId) await loadDetail(openId); }} />
          </> : (
            <div className="p-5 space-y-3">
              <OrderTraceButton clientUuid={cu} orderNo={detail.order.order_no} />
              <OrderDocsPanel clientUuid={cu} orderNo={detail.order.order_no} />
            </div>
          )}
        </> : <div className="p-5 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>}
      </Drawer>
      {trace ? <OrderTraceDrawer clientUuid={trace.cu} orderNo={trace.no} onClose={() => setTrace(null)} /> : null}
    </PosPage>
  );
}

/** สรุปบนสุดของลิ้นชัก: จ่ายแล้ว/ค้าง · วันนัด · ความคืบหน้า · ต้องทำอะไรก่อนส่งมอบ */
function PickupSummary({ detail, today }: { detail: Detail; today: string }) {
  const L = useL();
  const p = detail.pickup, x = prep(p), open = isOpen(p);
  const d = daysTo(p.due_date, today);
  const pct = x.owed ? Math.round((x.picked / x.owed) * 100) : 100;
  const late = open && d !== null && d < 0, dueNow = open && d === 0;
  const steps = [
    { must: false, label: L("ตรวจบัตร/ใบเสร็จของผู้มารับ", "Check the receiver's ID / receipt", "核对取货人证件/收据") },
    ...(x.sn ? [{ must: true, label: L(`สแกน SN ให้ตรงบิล ${x.sn} เครื่อง`, `Scan ${x.sn} SN matching the bill`, `扫描与单据一致的 SN ${x.sn} 个`) }] : []),
    ...(x.plain ? [{ must: true, label: L(`หยิบของที่ไม่มี SN ${x.plain} ชิ้น`, `Pick ${x.plain} non-SN pcs`, `取无 SN 商品 ${x.plain} 件`) }] : []),
    { must: false, label: L("กรอกชื่อผู้มารับ แล้วกดส่งมอบ", "Enter receiver name, then hand over", "填写取货人姓名后交付") },
  ];
  return (
    <div className="px-5 pt-4 space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-line px-3 py-2 min-w-0">
          <p className="text-[10.5px] text-muted">{L("ชำระแล้ว", "Paid", "已付")}</p>
          <p className="text-sm font-semibold tnum text-ok truncate">{formatTHB(Number(detail.order.grand_total), false)}</p>
          <p className="text-[10.5px] text-muted truncate">{L("ค้างจ่าย ฿0 · ไม่รับมัดจำ", "Due ฿0 · no deposits", "待付 ฿0 · 不收定金")}</p>
        </div>
        <div className={clsx("rounded-xl border px-3 py-2 min-w-0", late ? "border-danger/40 bg-danger/5" : dueNow ? "border-warn/40 bg-warn/5" : "border-line")}>
          <p className="text-[10.5px] text-muted">{L("วันนัดรับ", "Pickup due", "约定取货")}</p>
          <p className={clsx("text-sm font-semibold truncate", late ? "text-danger" : dueNow ? "text-warn" : "")}>{p.due_date ? day(p.due_date) : L("ไม่ได้นัด", "No date", "未约定")}</p>
          <p className="text-[10.5px] text-muted truncate">{!open || d === null ? `${L("ขายเมื่อ", "Sold", "销售于")} ${day(detail.order.created_at)}` : d < 0 ? L(`เลยนัด ${-d} วัน`, `${-d}d overdue`, `逾期 ${-d} 天`) : d === 0 ? L("นัดวันนี้", "Due today", "今天") : L(`อีก ${d} วัน`, `In ${d} days`, `${d} 天后`)}</p>
        </div>
        <div className="rounded-xl border border-line px-3 py-2 min-w-0">
          <p className="text-[10.5px] text-muted">{L("รับแล้ว", "Picked up", "已取")}</p>
          <p className="text-sm font-semibold tnum">{x.picked}/{x.owed} <span className="text-[10.5px] font-normal text-muted">{L("ชิ้น", "pcs", "件")}</span></p>
          <span className="block h-1.5 mt-1 rounded-full bg-surface2 overflow-hidden"><span className={clsx("block h-full rounded-full", pct >= 100 ? "bg-ok" : "bg-brand")} style={{ width: `${pct}%` }} /></span>
        </div>
      </div>
      {x.refunded ? <p className="text-[11.5px] text-muted">{L(`คืนเงินก่อนรับแล้ว ${x.refunded} ชิ้น (ไม่ต้องส่งมอบ)`, `${x.refunded} pcs refunded before pickup (not to hand over)`, `取货前已退款 ${x.refunded} 件（无需交付）`)}</p> : null}
      {open ? (
        <ol className="rounded-xl bg-surface2/60 px-3 py-2 space-y-1">
          <li className="text-[11px] font-semibold text-muted">{L("ก่อนส่งมอบ", "Before handover", "交付前")}</li>
          {steps.map((s, i) => <li key={i} className="text-[12px] flex items-center gap-2"><span className={clsx("h-5 w-5 rounded-full grid place-items-center text-[10px] font-semibold shrink-0", s.must ? "bg-warn/15 text-warn" : "bg-surface text-muted border border-line")}>{i + 1}</span>{s.label}</li>)}
        </ol>
      ) : <p className="text-[12px] text-ok flex items-center gap-1.5"><CheckCircle2 size={14} />{p.status === "completed" ? L(`ส่งมอบครบแล้ว ${day(p.completed_at)}`, `Fully handed over ${day(p.completed_at)}`, `已全部交付 ${day(p.completed_at)}`) : L("รายการนี้ปิดแล้ว", "This pickup is closed", "此项目已关闭")}</p>}
    </div>
  );
}

function Handover({ detail, canHand, onDone }: { detail: Detail; canHand: boolean; onDone: () => Promise<void> }) {
  const toast = useToast();
  const L = useL();
  const p = detail.pickup;
  const open = p.status === "pending" || p.status === "partial";
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(p.items.map((i) => [i.order_item_id, i.serials.length ? 0 : left(i)])));
  const [sns, setSns] = useState<Record<string, string[]>>({});
  const [scan, setScan] = useState(""), [scanErr, setScanErr] = useState(""), [receiver, setReceiver] = useState(p.contact_name ?? ""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.focus(), 80); return () => clearTimeout(t); }, []);

  function addScan() {
    const sn = scan.trim().toUpperCase(); setScan("");
    if (!sn) return;
    const line = p.items.find((i) => i.serials.map((x) => x.toUpperCase()).includes(sn));
    if (!line) { setScanErr(L(`${sn} ไม่ใช่เครื่องในบิลนี้ — ห้ามส่งมอบ`, `${sn} is not a unit on this bill — do not hand over`, `${sn} 不是此单据中的机器 — 禁止交付`)); return; }
    if (line.picked_serials.map((x) => x.toUpperCase()).includes(sn)) { setScanErr(L(`${sn} ส่งมอบไปแล้ว`, `${sn} already handed over`, `${sn} 已交付`)); return; }
    if ((sns[line.order_item_id] ?? []).includes(sn)) { setScanErr(L(`${sn} สแกนแล้ว`, `${sn} already scanned`, `${sn} 已扫描`)); return; }
    setScanErr("");
    const next = [...(sns[line.order_item_id] ?? []), sn];
    setSns({ ...sns, [line.order_item_id]: next }); setQty({ ...qty, [line.order_item_id]: next.length });
  }
  const selected = p.items.filter((i) => (qty[i.order_item_id] ?? 0) > 0);
  async function submit() {
    setBusy(true);
    try {
      const r = await fetch("/api/pos/pickups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "handover", order_id: p.order_id, version: p.version, receiver, note,
        lines: selected.map((i) => ({ order_item_id: i.order_item_id, qty: qty[i.order_item_id], serials: sns[i.order_item_id] ?? [] })) }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: j.status === "completed" ? L("ส่งมอบครบแล้ว", "Fully handed over", "已全部交付") : L("บันทึกการส่งมอบบางส่วนแล้ว", "Partial handover saved", "已记录部分交付") });
      setSns({}); await onDone();
    } catch (e) { toast.push({ tone: "danger", title: L("ส่งมอบไม่สำเร็จ", "Handover failed", "交付失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  return (
    <div className="p-5 space-y-5">
      {p.due_date ? <p className="text-xs text-muted flex items-center gap-1.5"><Clock size={13} /> {L("นัดรับ", "Pickup", "约定取货")} {day(p.due_date)}{p.note ? ` · ${p.note}` : ""}</p> : p.note ? <p className="text-xs text-muted">{p.note}</p> : null}
      {open && canHand && p.items.some((i) => i.serials.length && left(i) > 0) ? (
        <div>
          <form data-guide="posx-pickup-scan" onSubmit={(e) => { e.preventDefault(); addScan(); }} className="flex gap-2">
            <div className="relative flex-1"><ScanLine size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input ref={ref} value={scan} onChange={(e) => setScan(e.target.value)} placeholder={L("สแกน SN ของเครื่องที่ส่งมอบ", "Scan SN of unit being handed over", "扫描交付机器的 SN")} className="pl-9 font-mono" /></div>
            <Button type="submit" variant="soft">{L("เพิ่ม", "Add", "添加")}</Button>
          </form>
          {scanErr ? <p role="alert" className="text-xs text-danger mt-1.5 flex items-center gap-1"><AlertTriangle size={12} />{scanErr}</p> : null}
        </div>
      ) : null}
      <div data-guide="posx-pickup-items" className="space-y-2">
        {p.items.map((i) => {
          const rem = left(i), mine = sns[i.order_item_id] ?? [];
          return (
            <div key={i.order_item_id} className="rounded-xl border border-line p-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate" translate="no">{i.name}</p>
                  <p className="text-[11px] text-muted font-mono" translate="no">{i.sku}</p>
                  <p className="text-[11px] text-muted mt-0.5">{L("ซื้อ", "Bought", "购买")} {i.qty} · {L("รับแล้ว", "Picked up", "已取")} {i.picked_qty}{i.returned_qty ? ` · ${L("คืนเงิน", "Refunded", "已退款")} ${i.returned_qty}` : ""} · <b className={rem ? "text-ink" : "text-ok"}>{L("ค้าง", "Remaining", "待取")} {rem}</b></p>
                </div>
                {open && canHand && rem > 0 && !i.serials.length ? (
                  <div className="flex items-center gap-1.5"><span className="text-[11px] text-muted">{L("ส่งมอบ", "Hand over", "交付")}</span>
                    <Input value={String(qty[i.order_item_id] ?? 0)} inputMode="numeric" onChange={(e) => setQty({ ...qty, [i.order_item_id]: Math.min(rem, Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0)) })} className="h-8 w-16 text-center tnum" /></div>
                ) : null}
              </div>
              {i.serials.length ? (
                <div className="flex flex-wrap gap-1 mt-2">
                  {i.serials.map((sn) => {
                    const done = i.picked_serials.includes(sn), now = mine.includes(sn.toUpperCase());
                    return <span key={sn} translate="no" className={`text-[10.5px] font-mono px-1.5 py-0.5 rounded-md ${done ? "bg-surface2 text-muted line-through" : now ? "bg-ok/15 text-ok" : "bg-warn/12 text-warn"}`}>{sn}{now ? <button className="ml-1" onClick={() => { const n = mine.filter((x) => x !== sn.toUpperCase()); setSns({ ...sns, [i.order_item_id]: n }); setQty({ ...qty, [i.order_item_id]: n.length }); }}><X size={10} className="inline" /></button> : null}</span>;
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {open && canHand ? (
        <div data-guide="posx-pickup-handover" className="rounded-xl border border-brand/30 bg-brand/5 p-3 space-y-2">
          <div className="grid sm:grid-cols-2 gap-2">
            <Field label={L("ชื่อผู้มารับ *", "Receiver name *", "取货人姓名 *")}><Input value={receiver} onChange={(e) => setReceiver(e.target.value)} placeholder={L("ตรวจบัตร/ใบเสร็จก่อนส่งมอบ", "Check ID/receipt before handover", "交付前核对证件/收据")} /></Field>
            <Field label={L("หมายเหตุ", "Note", "备注")}><Input data-guide="posx-pickup-handover-note" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
          <Button data-guide="posx-pickup-handover-btn" variant="primary" className="w-full" loading={busy} disabled={!selected.length || receiver.trim().length < 2} onClick={() => void submit()}>
            <PackageCheck size={16} /> {L("ส่งมอบ", "Hand over", "交付")} {selected.reduce((s, i) => s + (qty[i.order_item_id] ?? 0), 0)} {L("ชิ้น", "pcs", "件")}
          </Button>
        </div>
      ) : open ? <p className="text-xs text-muted">{L("ไม่มีสิทธิ์ส่งมอบ (ต้องมีสิทธิ์ “ส่งมอบสินค้าที่ลูกค้ามารับภายหลัง”)", "No handover permission (requires “Hand over customer pickups”)", "无交付权限（需要“交付客户稍后取货商品”权限）")}</p> : null}
      <div>
        <p data-guide="posx-pickup-history" className="text-sm font-semibold flex items-center gap-1.5 mb-2"><History size={14} /> {L("ประวัติ", "History", "历史")}</p>
        <ol className="space-y-2">
          {detail.events.map((e, k) => (
            <li key={k} className="text-xs flex gap-2">
              <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${e.kind === "handover" ? "bg-ok" : e.kind === "returned" ? "bg-danger" : "bg-brand"}`} />
              <span>
                <b>{e.kind === "created" ? L("ตั้งรอรับ", "Set for pickup", "设为待取货") : e.kind === "handover" ? L(`ส่งมอบให้ ${e.receiver_name}`, `Handed to ${e.receiver_name}`, `交付给 ${e.receiver_name}`) : e.kind === "returned" ? L("คืนเงินก่อนรับ", "Refunded before pickup", "取货前退款") : e.kind}</b>
                {" · "}{e.items.map((x) => `${x.sku} ×${x.qty}${x.serials?.length ? ` (${x.serials.join(", ")})` : ""}`).join(", ")}
                <span className="block text-muted">{new Date(e.created_at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {detail.names[e.actor_id ?? ""] ?? "—"}{e.note ? ` · ${e.note}` : ""}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      {detail.pickup.contact_phone ? <a href={`tel:${detail.pickup.contact_phone}`} className="text-xs text-brand inline-flex items-center gap-1"><Phone size={12} /> {L("โทรหาลูกค้า", "Call customer", "致电客户")}</a> : null}
    </div>
  );
}
