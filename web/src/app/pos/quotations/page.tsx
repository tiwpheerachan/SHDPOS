"use client";
// ใบเสนอราคา (หน้าร้าน · เก็บที่ระบบกลาง ทุกเครื่องในสาขาเห็นตรงกัน) — หน้าตาแบบตารางหลังบ้าน
//   KPI แถวเดียว · ค้นหา เลขที่/ลูกค้า/เบอร์/SKU · ชิปสถานะพร้อมจำนวน · ตาราง Excel (เรียง/กรอง/ซ่อน/คลิกขวา) · นับถอยหลังวันยืนราคา · ดาวน์โหลด Excel

import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";

import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { nanoid } from "nanoid";
import { useRouter } from "next/navigation";
import { FileText, Plus, Trash2, ArrowRightLeft, Copy, CheckCircle2, XCircle, Clock, Search, Eye, MessageSquareText, Hourglass, Wallet, Phone } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listProducts } from "@/lib/data/repo";
import { listQuotations, newQuotationId, saveQuotation, setQuotationStatus } from "@/lib/quotations";
import { ApprovalModal, type ApprovalRequestInput } from "@/components/pos/approval-modal";
import { useCart } from "@/lib/store/cart";
import { priceOf } from "@/lib/pricing/price-book";
import type { Product, Quotation } from "@/lib/types";
import { Button, Input, Field, Select, Table, Th, Td, Badge, Modal, Drawer, DetailRow } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { SheetGrid, KpiStrip, CountChips, type SheetCol } from "@/components/pos/pickups-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { formatTHB, formatInt, round2 } from "@/lib/money";
import { can, discountApprovalLevel, discountLimit } from "@/lib/permissions";

type Plan = { lines: { product: Product; qty: number; discount: number; pct: number }[]; missing: string[]; dearer: number };
interface DraftLine { id: string; product_id: string; sku: string; name: string; qty: number; unit_price: number }
type EffStatus = Quotation["status"] | "expired";
const OPEN_ST: EffStatus[] = ["draft", "sent", "accepted"];

export default function QuotationsPage() {
  const { t, locale, pick } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const session = useSession();
  const cart = useCart();
  const employee = session.employee;
  const branchId = session.branchId;
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  const [products, setProducts] = useCatalogProducts();
  const [list, setList] = useState<Quotation[]>([]);
  const [stale, setStale] = useState(false);
  const [ask, setAsk] = useState<{ req: ApprovalRequestInput; q: Quotation; plan: Plan } | null>(null);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Quotation | null>(null);
  const [statusF, setStatusF] = useState<EffStatus | "all">("all");
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [pickId, setPickId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [validDays, setValidDays] = useState("7");

  async function reload() {
    if (!branchId) return;
    const r = await listQuotations(branchId);
    setList(r.rows); setStale(r.stale);
  }
  useEffect(() => {
    void (async () => { setProducts(await listProducts()); await reload(); })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  const today0 = new Date(new Date().toDateString());
  const todayIso = new Date().toLocaleDateString("en-CA");
  const eff = (q: Quotation): EffStatus =>
    q.valid_until && new Date(q.valid_until) < today0 && ["draft", "sent", "accepted"].includes(q.status) ? "expired" : q.status;
  /** วันที่เหลือก่อนหมดอายุ (ลบ = หมดไปแล้วกี่วัน) */
  const daysLeft = (q: Quotation) => (q.valid_until ? Math.round((Date.parse(q.valid_until.slice(0, 10)) - Date.parse(todayIso)) / 86400000) : null);

  const statusMeta: Record<EffStatus, { label: string; tone: "neutral" | "ok" | "warn" | "danger" | "info" | "brand" }> = {
    draft: { label: L("ร่าง", "Draft", "草稿"), tone: "neutral" },
    sent: { label: L("ส่งแล้ว", "Sent", "已发送"), tone: "info" },
    accepted: { label: L("ตอบรับ", "Accepted", "已接受"), tone: "brand" },
    converted: { label: L("แปลงเป็นบิล", "Converted", "已成交"), tone: "ok" },
    expired: { label: L("หมดอายุ", "Expired", "已过期"), tone: "danger" },
    cancelled: { label: L("ยกเลิก", "Cancelled", "已取消"), tone: "neutral" },
  };

  const total = useMemo(() => round2(lines.reduce((s, l) => s + l.qty * l.unit_price, 0)), [lines]);

  const summary = useMemo(() => {
    const converted = list.filter((q) => q.status === "converted").length;
    const engaged = list.filter((q) => q.status !== "draft").length; // ส่งออกไปแล้ว
    const openQ = list.filter((q) => OPEN_ST.includes(eff(q)));
    return {
      count: list.length,
      value: list.reduce((s, q) => s + q.grand_total, 0),
      converted,
      convertedValue: list.filter((q) => q.status === "converted").reduce((s, q) => s + q.grand_total, 0),
      rate: engaged ? (converted / engaged) * 100 : 0,
      openCount: openQ.length,
      openValue: openQ.reduce((s, q) => s + q.grand_total, 0),
      expiring: openQ.filter((q) => { const d = daysLeft(q); return d !== null && d <= 2; }).length,
    };
  }, [list]); // eslint-disable-line react-hooks/exhaustive-deps

  const searched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((x) => [x.quotation_no, x.customer_name, x.customer_phone, ...x.items.flatMap((i) => [i.sku, i.name])].some((v) => String(v ?? "").toLowerCase().includes(needle)));
  }, [list, q]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: searched.length };
    for (const x of searched) { const e = eff(x); c[e] = (c[e] ?? 0) + 1; }
    return c;
  }, [searched]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => (statusF === "all" ? searched : searched.filter((x) => eff(x) === statusF)), [searched, statusF]); // eslint-disable-line react-hooks/exhaustive-deps

  function addLine() {
    const p = products.find((x) => x.id === pickId);
    if (!p) return;
    setLines((l) => [...l, { id: nanoid(), product_id: p.id, sku: p.sku, name: p.name_th, qty: 1, unit_price: priceOf(p) }]);
    setPickId("");
  }

  const failed = (e: unknown) => toast.push({ tone: "danger", title: L("บันทึกใบเสนอราคาไม่สำเร็จ", "Quotation not saved", "报价单保存失败"), body: e instanceof TypeError ? L("ต้องต่ออินเทอร์เน็ต", "Internet connection required", "需要联网") : e instanceof Error ? e.message : String(e) });

  async function save() {
    if (!branchId || !lines.length) return;
    const now = new Date();
    const valid = new Date(now); valid.setDate(now.getDate() + Number(validDays || 7));
    const q: Quotation = {
      id: newQuotationId(),
      quotation_no: `QT-${now.toISOString().slice(2, 10).replace(/-/g, "")}-${nanoid(4).toUpperCase()}`,
      branch_id: branchId, customer_name: customerName || null, customer_phone: customerPhone || null,
      status: "sent", grand_total: total, valid_until: valid.toISOString().slice(0, 10),
      items: lines.map((l) => ({ product_id: l.product_id, sku: l.sku, name: l.name, qty: l.qty, unit_price: l.unit_price, line_total: round2(l.qty * l.unit_price) })),
      created_at: now.toISOString(),
    };
    try { await saveQuotation(q); } catch (e) { failed(e); return; }
    setOpen(false); setLines([]); setCustomerName(""); setCustomerPhone("");
    await reload();
    toast.push({ tone: "ok", title: t.quotation.title, body: q.quotation_no });
  }

  async function setStatus(q: Quotation, status: Quotation["status"]) {
    try { await setQuotationStatus(q, status); } catch (e) { failed(e); await reload(); return; }
    await reload();
    setDetail((d) => (d && d.id === q.id ? { ...d, status } : d));
  }

  async function duplicate(q: Quotation) {
    const now = new Date();
    const valid = new Date(now); valid.setDate(now.getDate() + 7);
    const copy: Quotation = {
      ...q, id: newQuotationId(),
      quotation_no: `QT-${now.toISOString().slice(2, 10).replace(/-/g, "")}-${nanoid(4).toUpperCase()}`,
      status: "draft", valid_until: valid.toISOString().slice(0, 10), created_at: now.toISOString(),
    };
    try { await saveQuotation(copy); } catch (e) { failed(e); return; }
    await reload();
    setDetail(copy);
    toast.push({ tone: "ok", title: L("ทำสำเนา (แก้ราคาใหม่)", "Duplicated (new revision)", "已复制"), body: copy.quotation_no });
  }

  async function convert(q: Quotation) {
    // ตะกร้าหน้าขายมีของค้างอยู่ → ถามก่อนล้าง (กันตะกร้าลูกค้าอื่นหาย)
    if (cart.lines.length && !window.confirm(L(`ตะกร้าหน้าขายมีสินค้า ${cart.lines.length} รายการ — ล้างแล้วใส่ตามใบเสนอราคานี้?`, `The sell cart has ${cart.lines.length} item(s) — clear it and load this quotation?`, `销售购物车有 ${cart.lines.length} 项 — 清空并载入此报价？`))) return;
    // ราคาที่เสนอไว้ต่ำกว่าราคาวันนี้ = ใส่เป็นส่วนลดรายการ (ใบที่หมดอายุแล้วใช้ราคาปัจจุบัน) · เกินสิทธิ์ของผู้ขาย = ให้หัวหน้าใส่ PIN
    const honor = eff(q) !== "expired";
    const plan: Plan = { lines: [], missing: [], dearer: 0 };
    for (const it of q.items) {
      const p = products.find((x) => (it.product_id ? x.id === it.product_id : x.sku === it.sku)) ?? products.find((x) => x.sku === it.sku);
      if (!p) { plan.missing.push(it.sku); continue; }
      const now = priceOf(p);
      if (it.unit_price > now) plan.dearer++;
      plan.lines.push({ product: { ...p, price: now }, qty: it.qty, discount: honor && it.unit_price < now ? round2((now - it.unit_price) * it.qty) : 0, pct: honor && now > 0 && it.unit_price < now ? ((now - it.unit_price) / now) * 100 : 0 });
    }
    if (!plan.lines.length) { toast.push({ tone: "danger", title: L("ไม่พบสินค้าในใบนี้แล้ว", "None of these products exist any more", "此报价中的商品均已不存在") }); return; }
    const pct = Math.ceil(Math.max(0, ...plan.lines.map((l) => l.pct)) * 100 - 1e-6) / 100;
    if (pct > discountLimit(employee) && employee && branchId) {
      setAsk({ q, plan, req: {
        kind: "discount", minRole: discountApprovalLevel(pct) ?? "supervisor", branchId, requestedBy: employee.id, amount: round2(plan.lines.reduce((s, l) => s + l.discount, 0)),
        reason: L(`ขายตามราคาใบเสนอราคา ${q.quotation_no} (ลด ${pct.toFixed(1)}%) เกินสิทธิ์ ${discountLimit(employee)}%`, `Sell at quoted price ${q.quotation_no} (${pct.toFixed(1)}% off) exceeds limit ${discountLimit(employee)}%`, `按报价 ${q.quotation_no} 销售（优惠 ${pct.toFixed(1)}%）超出权限 ${discountLimit(employee)}%`),
        payload: { percent: pct, quotation_no: q.quotation_no },
      } });
      return;
    }
    await loadToCart(q, plan);
  }

  async function loadToCart(q: Quotation, plan: Plan, approver?: { id: string; approvalId?: string }) {
    try { await setQuotationStatus(q, "converted"); } catch (e) { failed(e); await reload(); return; }
    cart.clear();
    cart.setCustomer(q.customer_name ?? "", q.customer_phone ?? "");
    for (const l of plan.lines) {
      cart.addProduct(l.product, l.qty);
      const line = useCart.getState().lines.filter((x) => x.product_id === l.product.id && !x.is_gift).pop();
      // ราคาที่ตกลงแล้ว = ไม่ใส่โปรอัตโนมัติซ้อนอีก
      if (line && l.discount > 0) { cart.setLineDiscount(line.lineId, 0, round2(line.discount_amount + l.discount)); cart.setLineCampaign(line.lineId, null, true); }
    }
    if (approver) cart.setDiscountApprover(approver.id, approver.approvalId ?? null);
    const notes = [
      plan.missing.length ? L(`ไม่พบสินค้า: ${plan.missing.join(", ")}`, `Not found: ${plan.missing.join(", ")}`, `未找到：${plan.missing.join(", ")}`) : "",
      eff(q) === "expired" ? L("ใบหมดอายุแล้ว จึงใช้ราคาปัจจุบัน", "Quotation expired — current prices used", "报价已过期，使用当前价格") : "",
      plan.dearer ? L(`${plan.dearer} รายการราคาวันนี้ถูกกว่าที่เสนอ จึงใช้ราคาวันนี้`, `${plan.dearer} item(s) are cheaper today — today's price used`, `${plan.dearer} 项今日更便宜，使用今日价格`) : "",
    ].filter(Boolean);
    toast.push({ tone: notes.length ? "warn" : "ok", title: t.quotation.convert, body: [`${L("ที่มา", "Source", "来源")}: ${q.quotation_no}`, ...notes].join("\n") });
    router.push("/pos/sell");
  }

  const validText = (q: Quotation) => {
    const d = daysLeft(q), e = eff(q);
    if (d === null) return "—";
    if (!OPEN_ST.includes(e) && e !== "expired") return q.valid_until ?? "—";
    return d < 0 ? L(`หมดอายุ ${-d} วันแล้ว`, `Expired ${-d}d ago`, `已过期 ${-d} 天`) : d === 0 ? L("วันสุดท้าย", "Last day", "最后一天") : L(`เหลือ ${d} วัน`, `${d} days left`, `剩 ${d} 天`);
  };
  /** ข้อความแจ้งลูกค้า (คัดลอกไปวางใน LINE/SMS) */
  const customerMessage = (q: Quotation) => [
    `${t.quotation.title} ${q.quotation_no}`,
    ...q.items.map((i) => `• ${i.name} ×${i.qty} = ${formatTHB(i.line_total, false)}`),
    `${L("รวม", "Total", "合计")} ${formatTHB(q.grand_total)}`,
    q.valid_until ? `${t.quotation.validUntil} ${q.valid_until}` : "",
  ].filter(Boolean).join("\n");
  async function copyMessage(q: Quotation) {
    const ok = await copyText(customerMessage(q));
    toast.push({ tone: ok ? "ok" : "danger", title: ok ? L("คัดลอกข้อความแจ้งลูกค้าแล้ว", "Customer message copied", "已复制客户消息") : L("คัดลอกไม่สำเร็จ", "Copy failed", "复制失败"), body: ok ? q.quotation_no : undefined });
  }

  if (!employee) return null;
  if (!can(employee, "pos.quotation")) return <div className="p-8 text-center text-sm text-muted">{L("ไม่มีสิทธิ์ใช้งานส่วนนี้", "No permission", "无权限")}</div>;

  const PIPELINE: Quotation["status"][] = ["draft", "sent", "accepted", "converted"];
  const convertible = (x: Quotation) => eff(x) !== "converted" && eff(x) !== "cancelled";
  const itemsText = (x: Quotation) => x.items.map((i) => `${i.sku} ×${i.qty}`).join(", ");
  const units = (x: Quotation) => x.items.reduce((s, i) => s + Number(i.qty), 0);

  const cols: SheetCol<Quotation>[] = [
    { key: "no", label: L("เลขที่", "Quote no.", "报价编号"), w: 150, text: (x) => x.quotation_no, render: (x) => <span className="font-mono text-[12px] text-brand group-hover:underline" translate="no">{x.quotation_no}</span> },
    { key: "created", label: L("วันที่ออก", "Issued", "开具日期"), w: 96, type: "date", text: (x) => x.created_at.slice(0, 10),
      render: (x) => <span className="text-muted">{new Date(x.created_at).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year: "2-digit" })}</span> },
    { key: "customer", label: t.common.customer, w: 130, text: (x) => x.customer_name ?? "" },
    { key: "phone", label: L("โทรศัพท์", "Phone", "电话"), w: 110, text: (x) => x.customer_phone ?? "", render: (x) => (x.customer_phone ? <a href={`tel:${x.customer_phone}`} className="tnum hover:text-brand">{x.customer_phone}</a> : <span className="text-muted">—</span>) },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 196, text: itemsText, render: (x) => <span translate="no">{itemsText(x)}</span> },
    { key: "units", label: L("ชิ้น", "Qty", "件数"), w: 64, type: "number", right: true, text: (x) => String(units(x)), total: formatInt(filtered.reduce((s, x) => s + units(x), 0)) },
    { key: "valid", label: t.quotation.validUntil, w: 164, type: "date", text: (x) => x.valid_until ?? "", render: (x) => {
      const d = daysLeft(x), e = eff(x), live = OPEN_ST.includes(e) || e === "expired";
      return (
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {live && d !== null ? <span className={clsx("px-2 h-6 inline-flex items-center rounded-full text-[11px] font-semibold shrink-0", d < 0 ? "bg-danger/15 text-danger" : d <= 2 ? "bg-warn/18 text-warn" : "bg-ok/12 text-ok")}>{validText(x)}</span> : null}
          <span className="text-[10.5px] text-muted truncate">{x.valid_until ?? "—"}</span>
        </span>
      ); } },
    { key: "total", label: t.common.total, w: 116, type: "number", right: true, text: (x) => String(x.grand_total), render: (x) => <b>{formatTHB(x.grand_total, false)}</b>, total: formatTHB(filtered.reduce((s, x) => s + x.grand_total, 0), false) },
    { key: "status", label: t.common.status, w: 112, text: (x) => statusMeta[eff(x)].label, render: (x) => <Badge tone={statusMeta[eff(x)].tone}>{statusMeta[eff(x)].label}</Badge> },
  ];
  const actions = (x: Quotation): CtxItem[] => [
    { header: `${x.quotation_no}${x.customer_name ? ` · ${x.customer_name}` : ""}` },
    { label: L("เปิดรายละเอียด", "Open details", "打开详情"), icon: <Eye size={13} />, hint: L("คลิกแถว", "click row", "点击行"), onClick: () => setDetail(x) },
    ...(convertible(x) ? [{ label: t.quotation.convert, icon: <ArrowRightLeft size={13} />, onClick: () => void convert(x) }] : []),
    ...(eff(x) === "sent" ? [{ label: L("ลูกค้าตอบรับแล้ว", "Mark accepted", "标记已接受"), icon: <CheckCircle2 size={13} />, onClick: () => void setStatus(x, "accepted") }] : []),
    { label: L("ทำสำเนา (แก้ราคา/ต่ออายุ)", "Duplicate (re-price / renew)", "复制（改价/续期）"), icon: <Copy size={13} />, onClick: () => void duplicate(x) },
    "sep",
    { label: L("คัดลอกข้อความแจ้งลูกค้า", "Copy message for customer", "复制客户消息"), icon: <MessageSquareText size={13} />, onClick: () => void copyMessage(x) },
    { label: L("คัดลอกเลขที่", "Copy quote no.", "复制编号"), icon: <Copy size={13} />, onClick: () => void copyText(x.quotation_no) },
    ...(x.customer_phone ? [{ label: L(`โทรหาลูกค้า ${x.customer_phone}`, `Call ${x.customer_phone}`, `致电 ${x.customer_phone}`), icon: <Phone size={13} />, onClick: () => { window.location.href = `tel:${x.customer_phone}`; } }] : []),
    ...(convertible(x) ? ["sep" as const, { label: L("ยกเลิกใบเสนอราคา", "Cancel quotation", "取消报价"), icon: <XCircle size={13} />, danger: true, onClick: () => { if (window.confirm(L(`ยกเลิก ${x.quotation_no}?`, `Cancel ${x.quotation_no}?`, `取消 ${x.quotation_no}？`))) void setStatus(x, "cancelled"); } }] : []),
  ];
  const statusOptions = (["all", "draft", "sent", "accepted", "expired", "converted", "cancelled"] as (EffStatus | "all")[])
    .map((s) => ({ value: s, label: s === "all" ? L("ทุกสถานะ", "All status", "全部状态") : statusMeta[s].label, count: counts[s] ?? 0, tone: s === "expired" ? ("danger" as const) : s === "converted" ? ("ok" as const) : undefined }))
    .filter((o) => o.value === "all" || o.count > 0 || o.value === statusF);

  return (
    <PosPage
      title={t.quotation.title}
      icon={<FileText size={18} />}
      actions={<Button data-guide="posx-quote-add" variant="primary" className="!h-10" onClick={() => setOpen(true)}><Plus size={16} /> {t.common.add}</Button>}
    >
      <div className="w-full px-4 sm:px-6 py-3 space-y-3">
        <div data-guide="posx-quote-stats"><KpiStrip items={[
          { label: t.quotation.title, value: formatInt(summary.count), sub: formatTHB(summary.value, false), icon: <FileText size={15} />, onClick: () => setStatusF("all"), active: statusF === "all" },
          { label: L("รอปิดการขาย", "Open pipeline", "待成交"), value: formatTHB(summary.openValue, false), sub: L(`${summary.openCount} ใบ`, `${summary.openCount} quotes`, `${summary.openCount} 张`), tone: "brand", icon: <Wallet size={15} /> },
          { label: L("ใกล้หมดอายุ (≤2 วัน)", "Expiring (≤2 days)", "即将过期（≤2 天）"), value: summary.expiring, tone: summary.expiring ? "warn" : undefined, icon: <Hourglass size={15} /> },
          { label: statusMeta.converted.label, value: formatInt(summary.converted), sub: formatTHB(summary.convertedValue, false), tone: "ok", icon: <CheckCircle2 size={15} />, onClick: () => setStatusF("converted"), active: statusF === "converted" },
          { label: L("อัตราปิดการขาย", "Conversion Rate", "成交率"), value: `${summary.rate.toFixed(0)}%`, icon: <ArrowRightLeft size={15} /> },
        ]} /></div>

        <div data-guide="posx-quote-table">
          <SheetGrid<Quotation>
            id="pos-quotations"
            cols={cols}
            rows={filtered}
            rowKey={(x) => x.id}
            rowGuide="posx-quote-row"
            onOpen={(x) => setDetail(x)}
            actions={actions}
            rowTone={(x) => { const e = eff(x); if (e === "expired") return "danger"; const d = daysLeft(x); return OPEN_ST.includes(e) && d !== null && d <= 2 ? "warn" : null; }}
            rowClass={(x) => (eff(x) === "cancelled" ? "text-muted line-through decoration-muted/40" : "")}
            primary={{ label: t.common.action, w: 140, render: (x) => convertible(x)
              ? <Button data-guide="posx-quote-row-convert" variant={eff(x) === "expired" ? "soft" : "primary"} className="!h-10 w-full !px-2 !text-xs" onClick={() => void convert(x)} title={t.quotation.convert}><ArrowRightLeft size={14} /> {L("แปลงเป็นบิล", "To sale", "转为销售")}</Button>
              : eff(x) === "converted" ? <span className="flex items-center justify-center gap-1 text-ok text-xs font-medium"><CheckCircle2 size={14} />{L("ขายแล้ว", "Sold", "已售")}</span>
              : <Button variant="ghost" className="!h-10 w-full !px-2 !text-xs" onClick={() => void duplicate(x)}><Copy size={14} /> {L("ทำสำเนา", "Duplicate", "复制")}</Button> }}
            toolbar={<>
              <div className="relative w-full sm:w-72"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("เลขที่ / ลูกค้า / เบอร์ / SKU", "Quote no. / customer / phone / SKU", "编号 / 客户 / 电话 / SKU")} className="pl-9 !h-10" /></div>
              <span data-guide="posx-quote-status" className="inline-flex"><CountChips value={statusF} onChange={setStatusF} options={statusOptions} /></span>
            </>}
            exportName="quotations"
            exportTitle={L("ใบเสนอราคา", "Quotations", "报价单")}
            exportWrap={(n) => <span data-guide="posx-quote-export" className="inline-flex">{n}</span>}
            empty={list.length ? L("ไม่มีใบเสนอราคาตามตัวกรอง/คำค้นนี้", "No quotation matches this filter/search", "没有符合筛选/搜索的报价") : `${t.common.empty} — ${L("ออกใบเสนอราคาสำหรับสินค้ามูลค่าสูง แล้วแปลงเป็นบิลขายภายหลัง", "Create a quote and convert it to a sale later", "创建报价后可转为销售")}`}
          />
        </div>
        {stale ? <p role="status" className="text-[12px] text-warn">{L("ติดต่อระบบกลางไม่ได้ — กำลังแสดงสำเนาล่าสุดในเครื่องนี้", "Can't reach the server — showing this device's last copy", "无法连接服务器 — 显示本机最近副本")}</p> : null}
        <p className="text-[11px] text-muted">{L("ทุกเครื่องในสาขาเห็นใบเสนอราคาชุดเดียวกัน · ไม่มีลิงก์แชร์เพราะมีข้อมูลลูกค้า — ใช้ “คัดลอกข้อความแจ้งลูกค้า” จากเมนู ⋯ แทน", "Every till in this branch sees the same quotations · no share link because they hold customer data — use “Copy message for customer” in the ⋯ menu instead", "本店所有设备看到相同的报价单 · 因含客户资料不提供分享链接 — 请用 ⋯ 菜单中的“复制客户消息”")}</p>
      </div>

      {/* ===== Detail Drawer ===== */}
      <Drawer open={Boolean(detail)} onClose={() => setDetail(null)} width="lg"
        title={detail ? <span className="font-mono">{detail.quotation_no}</span> : ""}
        subtitle={detail?.customer_name ?? ""}
        badge={detail ? <Badge tone={statusMeta[eff(detail)].tone}>{statusMeta[eff(detail)].label}</Badge> : null}
        footer={detail ? (
          <>
            {eff(detail) === "sent" ? <Button data-guide="posx-quote-accept" variant="soft" onClick={() => void setStatus(detail, "accepted")}><CheckCircle2 size={15} /> {statusMeta.accepted.label}</Button> : null}
            <Button data-guide="posx-quote-duplicate" variant="soft" onClick={() => void duplicate(detail)}><Copy size={15} /> {L("ทำสำเนา", "Duplicate", "复制")}</Button>
            {eff(detail) !== "converted" && eff(detail) !== "cancelled" ? <Button data-guide="posx-quote-cancel" variant="ghost" onClick={() => void setStatus(detail, "cancelled")}><XCircle size={15} /> {L("ยกเลิก", "Cancel", "取消")}</Button> : null}
            {eff(detail) !== "converted" && eff(detail) !== "cancelled" ? <Button data-guide="posx-quote-convert" variant="primary" className="ml-auto" onClick={() => void convert(detail)}><ArrowRightLeft size={15} /> {t.quotation.convert}</Button> : null}
          </>
        ) : null}>
        {detail ? (
          <div className="p-5 space-y-4">
            {/* pipeline stepper */}
            <div data-guide="posx-quote-pipeline" className="flex items-center gap-1">
              {PIPELINE.map((st, i) => {
                const idx = PIPELINE.indexOf(detail.status === "converted" ? "converted" : detail.status as Quotation["status"]);
                const done = i <= (idx < 0 ? -1 : idx) && eff(detail) !== "expired" && eff(detail) !== "cancelled";
                return (
                  <div key={st} className="flex items-center gap-1 flex-1">
                    <div className={`flex-1 text-center rounded-full py-1 text-[10px] font-medium ${done ? "bg-brand text-brandInk" : "bg-surface2 text-muted"}`}>{statusMeta[st].label}</div>
                    {i < PIPELINE.length - 1 ? <span className={`w-2 h-px ${done ? "bg-brand" : "bg-line"}`} /> : null}
                  </div>
                );
              })}
            </div>
            {eff(detail) === "expired" ? <div className="rounded-xl bg-danger/10 border border-danger/25 text-danger text-xs px-3 py-2 flex items-center gap-2"><Clock size={13} /> {L("ใบเสนอราคานี้หมดอายุแล้ว", "This quotation has expired", "此报价已过期")} · {L("กด “ทำสำเนา” เพื่อออกใบใหม่ยืนราคา 7 วัน", "Tap “Duplicate” to issue a new one valid 7 days", "点「复制」重新开具有效 7 天的报价")}</div> : null}

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-line px-3 py-2 min-w-0">
                <p className="text-[10.5px] text-muted">{t.pos.grandTotal}</p>
                <p className="text-sm font-semibold tnum truncate">{formatTHB(detail.grand_total, false)}</p>
                <p className="text-[10.5px] text-muted">{L(`${detail.items.length} รายการ · ${units(detail)} ชิ้น`, `${detail.items.length} lines · ${units(detail)} pcs`, `${detail.items.length} 项 · ${units(detail)} 件`)}</p>
              </div>
              {(() => { const d = daysLeft(detail), e = eff(detail), live = OPEN_ST.includes(e) || e === "expired"; return (
                <div className={clsx("rounded-xl border px-3 py-2 min-w-0", live && d !== null && d < 0 ? "border-danger/40 bg-danger/5" : live && d !== null && d <= 2 ? "border-warn/40 bg-warn/5" : "border-line")}>
                  <p className="text-[10.5px] text-muted">{t.quotation.validUntil}</p>
                  <p className="text-sm font-semibold truncate">{detail.valid_until ?? "—"}</p>
                  <p className={clsx("text-[10.5px] truncate", live && d !== null && d < 0 ? "text-danger" : live && d !== null && d <= 2 ? "text-warn" : "text-muted")}>{live ? validText(detail) : statusMeta[e].label}</p>
                </div>
              ); })()}
              <div className="rounded-xl border border-line px-3 py-2 min-w-0">
                <p className="text-[10.5px] text-muted">{L("ขั้นต่อไป", "Next step", "下一步")}</p>
                <p className="text-[12px] font-medium leading-snug">{eff(detail) === "sent" ? L("ตามลูกค้า → ตอบรับ", "Follow up → accept", "跟进 → 接受") : eff(detail) === "accepted" ? L("แปลงเป็นบิลขาย", "Convert to sale", "转为销售") : eff(detail) === "draft" ? L("ส่งให้ลูกค้า", "Send to customer", "发送给客户") : eff(detail) === "expired" ? L("ทำสำเนาเพื่อต่ออายุ", "Duplicate to renew", "复制以续期") : eff(detail) === "converted" ? L("ขายแล้ว — ดูบิลในหน้าบิลขาย", "Sold — see the bill in Orders", "已售 — 在订单页查看") : "—"}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={t.common.customer}>{detail.customer_name ?? "—"}</DetailRow>
              <DetailRow label={L("โทรศัพท์", "Phone", "电话")}>{detail.customer_phone ? <a href={`tel:${detail.customer_phone}`} className="text-brand tnum">{detail.customer_phone}</a> : "—"}</DetailRow>
              <DetailRow label={t.quotation.validUntil}>{detail.valid_until ?? "—"}</DetailRow>
              <DetailRow label={L("สร้างเมื่อ", "Created", "创建")}>{new Date(detail.created_at).toLocaleString(locale === "th" ? "th-TH" : "en-US")}</DetailRow>
            </div>

            <div className="rounded-2xl border border-line overflow-hidden">
              <table className="w-full text-xs">
                <thead><tr className="text-[10px] uppercase text-muted bg-surface2/60"><th className="text-left font-semibold px-3 py-2">{t.admin.products}</th><th className="text-center font-semibold px-3 py-2">{t.common.qty}</th><th className="text-right font-semibold px-3 py-2">{t.common.price}</th><th className="text-right font-semibold px-3 py-2">{t.common.total}</th></tr></thead>
                <tbody>
                  {detail.items.map((it, i) => (
                    <tr key={i} className="border-t border-line/60">
                      <td className="px-3 py-2"><p className="font-medium">{it.name}</p><p className="font-mono text-[10px] text-muted" translate="no">{it.sku}{products.length && !products.some((p) => p.sku === it.sku) ? <span className="ml-1.5 font-sans text-warn">· {L("ไม่พบ SKU นี้แล้ว — จะไม่ถูกใส่ตะกร้า", "SKU not found — won't be added to cart", "找不到此 SKU — 不会加入购物车")}</span> : null}</p></td>
                      <td className="px-3 py-2 text-center tnum">{it.qty}</td>
                      <td className="px-3 py-2 text-right tnum">{formatTHB(it.unit_price, false)}</td>
                      <td className="px-3 py-2 text-right tnum font-medium">{formatTHB(it.line_total, false)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between items-center rounded-2xl bg-surface2 px-4 py-3">
              <span className="text-sm text-muted">{t.pos.grandTotal}</span>
              <span className="text-lg font-semibold tnum">{formatTHB(detail.grand_total)}</span>
            </div>
            <Button variant="soft" className="w-full" onClick={() => void copyMessage(detail)}><MessageSquareText size={15} /> {L("คัดลอกข้อความแจ้งลูกค้า (วางใน LINE/SMS)", "Copy message for customer (paste in LINE/SMS)", "复制客户消息（粘贴到 LINE/短信）")}</Button>
          </div>
        ) : null}
      </Drawer>

      <ApprovalModal request={ask?.req ?? null} onClose={() => setAsk(null)} onApproved={(a, approvalId) => { if (ask) void loadToCart(ask.q, ask.plan, { id: a.id, approvalId }); }} />

      {/* create modal (เดิม) */}
      <Modal open={open} onClose={() => setOpen(false)} title={t.quotation.title} size="lg"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>{t.common.cancel}</Button><Button data-guide="posx-quote-save" variant="primary" disabled={!lines.length} onClick={() => void save()}>{t.common.save} · {formatTHB(total)}</Button></>}>
        <div className="space-y-4">
          <div data-guide="posx-quote-customer" className="grid sm:grid-cols-3 gap-3">
            <Field label={t.common.customer}><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} /></Field>
            <Field label={L("โทรศัพท์", "Phone", "电话")}><Input data-guide="posx-quote-phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} /></Field>
            <Field label={`${t.quotation.validUntil} (${L("วัน", "days", "天")})`}><Input data-guide="posx-quote-days" value={validDays} inputMode="numeric" onChange={(e) => setValidDays(e.target.value.replace(/\D/g, ""))} /></Field>
          </div>
          <div data-guide="posx-quote-pick" className="flex gap-2">
            <Select value={pickId} onChange={(e) => setPickId(e.target.value)} className="flex-1">
              <option value="">{t.common.add}...</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.sku} · {pick({ th: p.name_th, en: p.name_en, zh: p.name_zh })}</option>)}
            </Select>
            <Button data-guide="posx-quote-pick-add" variant="soft" onClick={addLine} disabled={!pickId}><Plus size={16} /></Button>
          </div>
          <div data-guide="posx-quote-lines"><Table>
            <thead><tr><Th>{t.admin.products}</Th><Th align="center">{t.common.qty}</Th><Th align="right">{t.common.price}</Th><Th align="right">{t.common.total}</Th><Th /></tr></thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id}>
                  <Td className="text-xs">{l.name}</Td>
                  <Td align="center"><Input value={l.qty} inputMode="numeric" onChange={(e) => setLines((list) => list.map((x) => (x.id === l.id ? { ...x, qty: Number(e.target.value.replace(/\D/g, "") || 0) } : x)))} className="h-8 w-16 text-center tnum" /></Td>
                  <Td align="right"><Input data-guide="posx-quote-price" value={l.unit_price} inputMode="decimal" onChange={(e) => setLines((list) => list.map((x) => (x.id === l.id ? { ...x, unit_price: Number(e.target.value.replace(/[^\d.]/g, "") || 0) } : x)))} className="h-8 w-24 text-right tnum" /></Td>
                  <Td align="right" className="text-xs">{formatTHB(l.qty * l.unit_price, false)}</Td>
                  <Td align="right"><button onClick={() => setLines((list) => list.filter((x) => x.id !== l.id))} className="text-muted hover:text-danger"><Trash2 size={14} /></button></Td>
                </tr>
              ))}
            </tbody>
          </Table></div>
        </div>
      </Modal>
    </PosPage>
  );
}
