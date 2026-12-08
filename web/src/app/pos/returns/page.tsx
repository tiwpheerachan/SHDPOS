"use client";

import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";
import { IntegrationNotice } from "@/components/pos/integration-notice";

import { useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "nanoid";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import {
  RotateCcw, Search, Check, Plus, Minus, Trash2, ArrowRight, RefreshCcw, Wallet, Percent, X, Receipt, ScanLine,
  ShieldCheck, Hourglass, AlertTriangle, CheckSquare, UserRound, ClipboardList, Copy,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { findOrderForReturn, createReturn, listReturns, listOrders, listProducts, listEmployees } from "@/lib/data/repo";
import { uuidv4 } from "@/lib/uuid";
import { Gift } from "lucide-react";
import { useCart } from "@/lib/store/cart";
import type { Order, PaymentMethod, ReturnDoc, ReturnType } from "@/lib/types";
import { Button, Card, Input, Select, Segmented, Badge, EmptyState, Drawer, DetailRow } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { formatTHB, formatCompact, formatInt, round2 } from "@/lib/money";
import { can, needsApproval } from "@/lib/permissions";
import { ApprovalModal, type ApprovalRequestInput } from "@/components/pos/approval-modal";
import { isLiveMode } from "@/lib/supabase/client";
import { OrderTraceButton } from "@/components/order-trace";
import { PosGrid, type GridCol } from "@/components/pos/holds-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";

// คำขอคืน/ยกเลิกจากระบบกลาง (0062) — เซิร์ฟเวอร์คิดยอดและตัดสิน
type ServerReturn = {
  id: string; return_no: string; kind: "return" | "void"; type: ReturnType; status: "pending_approval" | "approved" | "rejected" | "completed" | "cancelled";
  reason_code: string | null; reason_note: string | null; refund_method: string | null; refund_amount: number; created_at: string;
  ow_linked: boolean; jst_state: "not_needed" | "pending" | "done"; points_reversed: number; decided_note: string | null;
  orders: { order_no: string; client_uuid: string } | null; return_items: { sku: string; name: string; qty: number; line_total: number; condition: string; serials: string[] }[];
};

const REASONS = [
  { code: "defective", th: "สินค้าชำรุด/เสีย", en: "Defective", zh: "损坏" },
  { code: "wrong_item", th: "ได้สินค้าผิดรุ่น", en: "Wrong item", zh: "错货" },
  { code: "customer_change", th: "ลูกค้าเปลี่ยนใจ", en: "Changed mind", zh: "改主意" },
  { code: "warranty", th: "เคลมประกัน", en: "Warranty", zh: "保修" },
  { code: "price_error", th: "คิดราคาผิด", en: "Price error", zh: "价格错误" },
  { code: "missing_parts", th: "อุปกรณ์ไม่ครบ", en: "Missing parts", zh: "缺件" },
];
const DAY = 86400000;

interface ReplLine { id: string; sku: string; name: string; qty: number; unit_price: number }
type MatchKind = "bill" | "phone" | "name" | "sn" | "sku";

export default function ReturnsPage() {
  const { t, locale, pick } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const cart = useCart();
  const { employee, branchId, shift } = useSession();
  const live = isLiveMode();
  const [srv, setSrv] = useState<{ items: ServerReturn[]; can_approve: boolean } | null>(null);
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const reasonLabel = (code: string) => { if (code === "void") return L("ยกเลิกบิล", "Void", "作废"); const r = REASONS.find((x) => x.code === code); return r ? L(r.th, r.en, r.zh) : code; };
  const dateLocale = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-US";

  const [orderNo, setOrderNo] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [type, setType] = useState<ReturnType>("refund");
  const [selected, setSelected] = useState<Record<string, { qty: number; condition: string; serials?: string[] }>>({});
  const [reason, setReason] = useState(REASONS[0].code);
  const [note, setNote] = useState("");
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>("cash");
  const [approvalReq, setApprovalReq] = useState<ApprovalRequestInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [looking, setLooking] = useState(false);
  const [touched, setTouched] = useState(false); // แตะเหตุผล/ประเภทแล้ว → ขั้น 4
  // exchange replacement
  const [repl, setRepl] = useState<ReplLine[]>([]);
  const [replPick, setReplPick] = useState("");
  // history
  const [history, setHistory] = useState<ReturnDoc[]>([]);
  const [orders30, setOrders30] = useState<Order[]>([]);
  const [products, setProducts] = useCatalogProducts();
  const [detail, setDetail] = useState<ReturnDoc | null>(null);
  const [srvDetail, setSrvDetail] = useState<ServerReturn | null>(null);
  const [range, setRange] = useState<"7" | "30">("7");
  const [reqView, setReqView] = useState<"action" | "all">("action");
  const [names, setNames] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());
  const autoOpened = useRef(false);

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(id); }, []);
  useEffect(() => {
    void listEmployees().then((list) => {
      const m: Record<string, string> = {};
      for (const e of list) m[e.id] = e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ");
      setNames(m);
    }).catch(() => {});
  }, []);

  async function loadServer() {
    if (!live || !branchId) return;
    try {
      const r = await fetch(`/api/pos/returns?branch_id=${branchId}`, { cache: "no-store" });
      const j = await r.json(); if (r.ok) setSrv(j);
    } catch { /* ออฟไลน์ */ }
  }
  async function act(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try {
      const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: ok, body: j.ow_linked ? L("บิลนี้อยู่ใน JST แล้ว — สร้างงานให้ทีมคลังกลางทำรับคืนใน JST", "In JST — task created for central team", "已建任务") : undefined });
      await loadServer();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  async function loadHistory() {
    void loadServer();
    if (!branchId) return;
    const from = new Date(); from.setDate(from.getDate() - 30);
    const [r, o, p] = await Promise.all([listReturns([branchId]), listOrders({ branchIds: [branchId], from }), listProducts()]);
    setHistory(r); setOrders30(o); setProducts(p);
  }
  useEffect(() => { void loadHistory(); /* eslint-disable-next-line */ }, [branchId]);

  function pickOrder(o: Order) {
    setOrder(o); setSelected({}); setType("refund"); setRepl([]); setTouched(false);
    setOrderNo(o.order_no);
  }
  function clearOrder() {
    setOrder(null); setOrderNo(""); setSelected({}); setRepl([]); setTouched(false);
  }

  // ---- ค้นหาอัจฉริยะ: เลขบิล · เบอร์โทร · ชื่อลูกค้า · SN · SKU (จากบิล 30 วันของสาขาในเครื่อง) ----
  const norm = (s: string) => s.trim().toLowerCase();
  const digits = (s: string) => s.replace(/\D/g, "");
  function matchOrder(o: Order, needle: string): MatchKind | null {
    if (!needle) return "bill";
    const n = norm(needle), d = digits(needle);
    if (norm(o.order_no).includes(n) || (o.server_order_no && norm(o.server_order_no).includes(n))) return "bill";
    if (d.length >= 3 && o.customer_phone && digits(o.customer_phone).includes(d)) return "phone";
    if (o.customer_name && norm(o.customer_name).includes(n)) return "name";
    if (o.items.some((it) => it.serials?.some((sn) => norm(sn).includes(n)))) return "sn";
    if (o.items.some((it) => norm(it.sku).includes(n) || norm(it.name).includes(n))) return "sku";
    return null;
  }
  const recent = useMemo(() => {
    const needle = orderNo.trim();
    const cutoff = now - (needle ? 30 : Number(range)) * DAY;
    return orders30
      .filter((o) => Date.parse(o.created_at) >= cutoff)
      .map((o) => ({ o, m: matchOrder(o, needle) }))
      .filter((x): x is { o: Order; m: MatchKind } => x.m !== null)
      .sort((a, b) => Date.parse(b.o.created_at) - Date.parse(a.o.created_at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders30, orderNo, range, now]);

  async function search() {
    const needle = orderNo.trim();
    if (!needle) return;
    const exact = orders30.find((o) => norm(o.order_no) === norm(needle) || (o.server_order_no && norm(o.server_order_no) === norm(needle)));
    if (exact) { pickOrder(exact); return; }
    if (recent.length === 1) { pickOrder(recent[0].o); return; }
    if (recent.length > 1) { toast.push({ tone: "info", title: L(`พบ ${recent.length} บิล — เลือกจากรายการ`, `${recent.length} bills found — pick one below`, `找到 ${recent.length} 张单据 — 请在下方选择`) }); return; }
    setLooking(true);
    try {
      const o = await findOrderForReturn(needle);
      if (!o) { toast.push({ tone: "warn", title: t.common.empty, body: needle }); return; }
      pickOrder(o);
    } finally { setLooking(false); }
  }

  // มาจากปุ่ม "คืน / เปลี่ยนสินค้า" ในบิล (/pos/returns?order=เลขบิล) → เปิดบิลให้เลย
  useEffect(() => {
    if (autoOpened.current || !employee) return;
    const param = new URLSearchParams(window.location.search).get("order");
    if (!param) return;
    autoOpened.current = true;
    setOrderNo(param);
    setLooking(true);
    void findOrderForReturn(param).then((o) => {
      if (o) pickOrder(o);
      else toast.push({ tone: "warn", title: t.common.empty, body: param });
    }).finally(() => setLooking(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee]);

  // ยอดคืนแล้วตามเลขบิล (ประวัติในเครื่อง) — ใช้บอกสถานะในรายการบิล
  const histByOrder = useMemo(() => {
    const m = new Map<string, Record<string, number>>();
    for (const r of history) {
      if (!r.order_no) continue;
      const cur = m.get(r.order_no) ?? {};
      for (const ri of r.items) cur[ri.sku] = (cur[ri.sku] ?? 0) + ri.qty;
      m.set(r.order_no, cur);
    }
    return m;
  }, [history]);
  const pendingByOrder = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of srv?.items ?? []) if (x.status === "pending_approval" && x.orders?.order_no) m.set(x.orders.order_no, (m.get(x.orders.order_no) ?? 0) + 1);
    return m;
  }, [srv]);

  /** สิทธิ์คืนของบิล: อายุบิล · คืนไปแล้วกี่ชิ้น · มี SN กี่ชิ้น · ข้อห้าม */
  function eligibility(o: Order) {
    const h = histByOrder.get(o.order_no) ?? {};
    const bySku: Record<string, number> = {};
    for (const it of o.items) if (it.returned_qty) bySku[it.sku] = Math.max(bySku[it.sku] ?? 0, it.returned_qty);
    for (const sku of Object.keys(h)) bySku[sku] = Math.max(bySku[sku] ?? 0, h[sku]);
    const units = o.items.reduce((s, it) => s + it.qty, 0);
    const returned = Math.min(units, Object.values(bySku).reduce((s, n) => s + n, 0));
    const sn = o.items.reduce((s, it) => s + (it.serials?.length ?? 0), 0);
    const days = Math.max(0, Math.floor((now - Date.parse(o.created_at)) / DAY));
    const voided = o.status === "voided";
    const full = o.status === "refunded" || (units > 0 && returned >= units);
    const unsynced = live && !o.client_uuid;
    const pending = pendingByOrder.get(o.order_no) ?? 0;
    return { units, returned, sn, days, voided, full, unsynced, pending, blocked: voided || full };
  }
  const ageText = (days: number) => (days === 0 ? L("ขายวันนี้", "Sold today", "今天售出") : L(`ขายมา ${days} วัน`, `Sold ${days}d ago`, `售出 ${days} 天`));

  // ยอดคืนแล้วรายสินค้า (กันคืนเกิน) — จาก returned_qty ของ server + ประวัติในเครื่อง
  const returnedBySku = useMemo(() => {
    const m: Record<string, number> = {};
    if (!order) return m;
    for (const it of order.items) if (it.returned_qty) m[it.sku] = Math.max(m[it.sku] ?? 0, it.returned_qty);
    const fromHistory: Record<string, number> = {};
    for (const r of history) {
      if (r.order_no !== order.order_no) continue;
      for (const ri of r.items) fromHistory[ri.sku] = (fromHistory[ri.sku] ?? 0) + ri.qty;
    }
    for (const sku of Object.keys(fromHistory)) m[sku] = Math.max(m[sku] ?? 0, fromHistory[sku]);
    return m;
  }, [order, history]);
  const remainingQty = (it: { sku: string; qty: number }) => Math.max(0, it.qty - (returnedBySku[it.sku] ?? 0));

  // อัตราส่วนลดท้ายบิล (bill discount + แต้ม + คูปอง) ที่เฉลี่ยลงแต่ละรายการ
  // เพื่อไม่ให้คืนเงินเกินที่ลูกค้าจ่ายจริง
  const billRatio = useMemo(() => {
    if (!order) return 1;
    const afterLines = order.items.reduce((s, it) => s + it.line_total, 0);
    return afterLines > 0 ? order.grand_total / afterLines : 1;
  }, [order]);
  const refundPerItem = (it: { line_total: number; qty: number }, qty: number) =>
    round2((it.line_total / it.qty) * qty * billRatio);
  const refundAmount = round2(Object.entries(selected).reduce((sum, [itemId, sel]) => {
    const it = order?.items.find((i) => i.id === itemId); if (!it) return sum;
    return sum + refundPerItem(it, sel.qty);
  }, 0));
  const replTotal = useMemo(() => round2(repl.reduce((s, l) => s + l.qty * l.unit_price, 0)), [repl]);
  const diff = round2(replTotal - refundAmount); // >0 = เก็บเพิ่ม, <0 = ทอน

  function toggle(itemId: string, maxQty: number) {
    setSelected((s) => { const n = { ...s }; if (n[itemId]) delete n[itemId]; else n[itemId] = { qty: maxQty, condition: "sellable" }; return n; });
  }
  function selectAll() {
    if (!order) return;
    setSelected((s) => {
      const n = { ...s };
      for (const it of order.items) { const r = remainingQty(it); if (r > 0 && !n[it.id]) n[it.id] = { qty: r, condition: "sellable" }; }
      return n;
    });
  }
  function setQty(itemId: string, q: number, remain: number) {
    const v = Math.max(0, Math.min(q, remain));
    setSelected((s) => ({ ...s, [itemId]: { ...s[itemId], qty: v } }));
  }
  function addRepl() {
    const p = products.find((x) => x.id === replPick); if (!p) return;
    setRepl((l) => [...l, { id: nanoid(), sku: p.sku, name: p.name_th, qty: 1, unit_price: p.price }]); setReplPick("");
  }

  // โหมดจริง: ส่งคำขอให้ระบบกลาง (คิดยอดเอง · ผู้มีสิทธิ์อนุมัติ = เสร็จทันที · ไม่มีสิทธิ์ = รอหัวหน้า)
  async function submitLive() {
    if (!order || !employee) return;
    if (!order.client_uuid) { toast.push({ tone: "warn", title: L("บิลนี้ยังไม่อยู่ในระบบกลาง", "Bill not synced", "未同步") }); return; }
    const items = Object.entries(selected).map(([itemId, sel]) => {
      const idx = order.items.findIndex((i) => i.id === itemId), it = order.items[idx];
      return { sku: it.sku, occurrence: order.items.slice(0, idx).filter((x) => x.sku === it.sku).length, qty: sel.qty,
        condition: sel.condition === "sellable" ? "sellable" : "defective", serials: sel.serials ?? [] };
    });
    if (!items.length) return;
    setBusy(true);
    try {
      const exNote = type === "exchange" && repl.length ? ` | ${L("เปลี่ยนเป็น", "Exchange to", "换为")}: ${repl.map((r) => `${r.name}×${r.qty}`).join(", ")}` : "";
      const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", payload: {
        client_uuid: uuidv4(), order_client_uuid: order.client_uuid, kind: "return", type, refund_method: type === "claim" ? null : refundMethod,
        reason_code: reason, reason_note: (note + exNote).trim() || null, shift_id: shift?.id ?? null, items } }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      if (j.approved_now) {
        toast.push({ tone: "ok", title: L(`คืนสินค้าแล้ว · คืนเงิน ${formatTHB(j.refund_amount, false)}`, `Returned · refund ${formatTHB(j.refund_amount, false)}`, "已退货"),
          body: j.ow_linked ? L("บิลนี้อยู่ใน JST แล้ว — สินค้ายังขายไม่ได้จนทีมคลังกลางทำรับคืนใน JST (สร้างงานแล้ว)", "Awaiting JST return by central team", "待JST处理") : L("คืนสต๊อกเรียบร้อย", "Restocked", "已回库") });
      } else {
        toast.push({ tone: "info", title: L("ส่งคำขอคืนแล้ว — รอหัวหน้าอนุมัติ", "Request sent — awaiting approval", "已提交，待审批"), body: `${L("ยอดคืนเงิน", "Refund", "退款")} ${formatTHB(j.refund_amount, false)}` });
      }
      if (type === "exchange" && repl.length && j.approved_now) {
        cart.clear();
        for (const x of repl) { const p = products.find((y) => y.sku === x.sku); if (p) cart.addProduct(p, x.qty); }
        cart.setCustomer(order.customer_name ?? "", order.customer_phone ?? "");
        toast.push({ tone: "info", title: L("ขายสินค้าที่เปลี่ยนเป็นบิลใหม่", "Sell replacement as a new bill", "新单销售"), body: L("คืนเงินของเดิมแล้ว — เก็บเงินสินค้าใหม่ที่หน้าขาย", "Original refunded — charge the new items", "原单已退款 — 收取新商品款项") });
        router.push("/pos/sell");
      }
      clearOrder();
      await loadHistory();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Operation failed", "操作失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  async function submit(approvedBy?: string) {
    if (!order || !employee) return;
    const items = Object.entries(selected).map(([itemId, sel]) => {
      const it = order.items.find((i) => i.id === itemId)!;
      return { sku: it.sku, name: it.name, qty: sel.qty, unit_price: it.unit_price, line_total: refundPerItem(it, sel.qty), condition: sel.condition };
    });
    if (!items.length) return;
    setBusy(true);
    try {
      const isExchange = type === "exchange";
      const exNote = isExchange && repl.length ? ` | ${L("เปลี่ยนเป็น", "Exchange to", "换为")}: ${repl.map((r) => `${r.name}×${r.qty}`).join(", ")} (${diff >= 0 ? L("เก็บเพิ่ม", "collect", "补收") : L("ทอน", "refund", "找零")} ${formatTHB(Math.abs(diff), false)})` : "";
      await createReturn({
        id: uuidv4(),
        client_uuid: uuidv4(),
        return_no: `RT-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${nanoid(4).toUpperCase()}`,
        order_id: order.id, order_no: order.order_no, order_client_uuid: order.client_uuid ?? null, branch_id: order.branch_id,
        type, status: "completed", reason_code: reason, reason_note: note + exNote,
        refund_method: type === "refund" ? refundMethod : null,
        refund_amount: type === "refund" ? refundAmount : isExchange && diff < 0 ? round2(-diff) : 0,
        items, requested_by: employee.id, approved_by: approvedBy ?? employee.id, created_at: new Date().toISOString(),
      }, employee.id);

      if (isExchange && repl.length && diff > 0) {
        cart.clear();
        for (const r of repl) { const p = products.find((x) => x.sku === r.sku); if (p) cart.addProduct(p, r.qty); }
        cart.setCustomer(order.customer_name ?? "", order.customer_phone ?? "");
        toast.push({ tone: "ok", title: t.returns.exchange, body: `${L("เก็บเพิ่ม", "Collect", "补收")} ${formatTHB(diff)} — ${L("ไปหน้าขายเพื่อรับเงิน", "go to sell to charge", "前往收款")}` });
        clearOrder();
        router.push("/pos/sell");
        return;
      }
      toast.push({ tone: "ok", title: t.returns.title, body: isExchange ? t.returns.exchange : formatTHB(refundAmount) });
      clearOrder();
      await loadHistory();
    } catch (error) { toast.push({tone:"danger",title:L("ทำรายการไม่สำเร็จ","Operation failed","操作失败"),body:error instanceof Error?error.message:String(error)}); }
    finally { setBusy(false); }
  }

  function handleSubmit() {
    if (!employee || !order) return;
    if (live) { void submitLive(); return; } // อนุมัติฝั่งเซิร์ฟเวอร์ (ไม่เชื่อตัวตนผู้อนุมัติจากเครื่อง)
    if (needsApproval(employee, "return.create") || !can(employee, "return.create")) {
      setApprovalReq({ kind: "return", minRole: "supervisor", branchId: order.branch_id, requestedBy: employee.id, amount: refundAmount, reason: `${t.returns.title} ${order.order_no}`, payload: { order_no: order.order_no, type } });
      return;
    }
    void submit();
  }

  // ---- analytics ----
  const stats = useMemo(() => {
    const today = new Date().toDateString();
    // โหมดจริง: นับจากระบบกลาง (เฉพาะที่เสร็จแล้ว) — ประวัติในเครื่องว่างเพราะคืนผ่านเซิร์ฟเวอร์
    const done = live && srv ? srv.items.filter((r) => r.status === "completed") : history;
    const todayRet = done.filter((r) => new Date(r.created_at).toDateString() === today);
    const amount = done.reduce((s, r) => s + Number(r.refund_amount), 0);
    const rate = orders30.length ? (done.length / orders30.length) * 100 : 0;
    const reasonCount = new Map<string, number>();
    for (const r of done) if (r.reason_code) reasonCount.set(r.reason_code, (reasonCount.get(r.reason_code) ?? 0) + 1);
    const topReason = [...reasonCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return { today: todayRet.length, count: done.length, amount, rate, topReason };
  }, [history, orders30, live, srv]);

  if (!employee) return null;

  // ---- ขั้นตอน ----
  const hasSel = Object.keys(selected).length > 0;
  const ready = hasSel && !(type === "exchange" && !repl.length);
  const step = !order ? 0 : !hasSel ? 1 : ready && touched ? 3 : 2;
  const STEPS = [
    L("เลือกบิล", "Pick bill", "选择单据"),
    L("เลือกสินค้า", "Pick items", "选择商品"),
    L("เหตุผล / ประเภท", "Reason / type", "原因 / 类型"),
    L("ยืนยัน / ขออนุมัติ", "Confirm / approve", "确认 / 审批"),
  ];
  // ใครอนุมัติ: โหมดจริงเซิร์ฟเวอร์ตัดสิน (can_approve) · โหมดเครื่อง ตามสิทธิ์ return.create
  const willRequest = live ? srv ? !srv.can_approve : null : needsApproval(employee, "return.create") || !can(employee, "return.create");

  const statusBadge = (x: ServerReturn) => (
    <Badge tone={x.status === "completed" ? "ok" : x.status === "pending_approval" ? "warn" : x.status === "rejected" ? "danger" : "neutral"}>
      {x.status === "completed" ? L("เสร็จแล้ว", "Done", "完成") : x.status === "pending_approval" ? L("รออนุมัติ", "Pending", "待审批") : x.status === "rejected" ? L("ปฏิเสธ", "Rejected", "拒绝") : x.status === "approved" ? L("อนุมัติแล้ว", "Approved", "已批准") : x.status === "cancelled" ? L("ยกเลิก", "Cancelled", "已取消") : x.status}
    </Badge>
  );
  const srvTypeLabel = (x: ServerReturn) => (x.kind === "void" ? L("ยกเลิกบิล", "Void", "作废") : x.type === "exchange" ? t.returns.exchange : x.type === "claim" ? t.returns.claim : t.returns.refund);
  const needsAction = (x: ServerReturn) => x.status === "pending_approval" || x.jst_state === "pending";
  const srvItems = srv?.items ?? [];
  const actionItems = srvItems.filter(needsAction).sort((a, b) => Number(b.status === "pending_approval") - Number(a.status === "pending_approval") || Date.parse(a.created_at) - Date.parse(b.created_at));
  const fmtShort = (iso: string) => new Date(iso).toLocaleString(dateLocale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const MATCH_LABEL: Record<MatchKind, string> = {
    bill: L("เลขบิล", "Bill no.", "单号"), phone: L("เบอร์โทร", "Phone", "电话"), name: L("ชื่อลูกค้า", "Customer", "客户"), sn: "SN", sku: L("สินค้า/SKU", "Item/SKU", "商品/SKU"),
  };
  const orderElig = order ? eligibility(order) : null;

  // ---- ตาราง: บิลล่าสุด ----
  type RecentRow = { o: Order; m: MatchKind };
  const eligText = (o: Order) => {
    const e = eligibility(o);
    if (e.voided) return L("ยกเลิกแล้ว", "Voided", "已作废");
    if (e.full) return L("คืนครบแล้ว", "Fully returned", "已全退");
    if (e.unsynced) return L("ยังไม่ซิงก์", "Not synced", "未同步");
    if (e.pending) return L("มีคำขอรออนุมัติ", "Request pending", "有待审批");
    if (e.returned) return L(`คืนแล้ว ${e.returned}/${e.units}`, `Returned ${e.returned}/${e.units}`, `已退 ${e.returned}/${e.units}`);
    return L("คืนได้", "Returnable", "可退");
  };
  const eligTone = (o: Order) => { const e = eligibility(o); return e.blocked || e.unsynced ? "danger" : e.pending || e.returned ? "warn" : "ok"; };
  const itemsOf = (o: Order) => o.items.map((it) => `${it.qty}× ${it.name}`).join(", ");
  const sellerOf = (o: Order) => (o.salesperson_id ? names[o.salesperson_id] : o.cashier_id ? names[o.cashier_id] : "") ?? "";
  const recentCols: GridCol<RecentRow>[] = [
    { key: "date", label: L("วันที่", "Date", "日期"), w: 120, type: "date", text: (x) => x.o.created_at.slice(0, 16).replace("T", " "), render: (x) => <span>{fmtShort(x.o.created_at)}</span> },
    { key: "bill", label: L("เลขบิล", "Bill no.", "单号"), w: 175, text: (x) => x.o.order_no, render: (x) => <span className="font-mono text-[12px] font-semibold">{x.o.order_no}</span> },
    { key: "age", label: L("ขายมา (วัน)", "Days since sale", "售出天数"), w: 84, type: "number", right: true, text: (x) => String(eligibility(x.o).days),
      render: (x) => { const d = eligibility(x.o).days; return <span className={d <= 7 ? "text-ok font-medium" : "text-muted"}>{d === 0 ? L("วันนี้", "today", "今天") : d}</span>; } },
    { key: "status", label: L("สถานะคืน", "Return status", "退货状态"), w: 124, text: (x) => eligText(x.o), render: (x) => <Badge tone={eligTone(x.o) as "ok" | "warn" | "danger"}>{eligText(x.o)}</Badge> },
    { key: "customer", label: L("ลูกค้า", "Customer", "客户"), w: 140, text: (x) => x.o.customer_name ?? "" },
    { key: "phone", label: L("เบอร์โทร", "Phone", "电话"), w: 112, text: (x) => x.o.customer_phone ?? "", noExport: true },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 210, text: (x) => itemsOf(x.o), render: (x) => <span translate="no">{itemsOf(x.o)}</span> },
    { key: "qty", label: L("ชิ้น", "Qty", "件数"), w: 60, type: "number", right: true, text: (x) => String(eligibility(x.o).units), total: String(recent.reduce((s, x) => s + eligibility(x.o).units, 0)) },
    { key: "sn", label: "SN", w: 60, type: "number", right: true, text: (x) => String(eligibility(x.o).sn || "") },
    { key: "total", label: L("ยอด", "Total", "金额"), w: 108, type: "number", right: true, text: (x) => String(x.o.grand_total), render: (x) => <b>{formatTHB(x.o.grand_total, false)}</b>, total: formatTHB(recent.reduce((s, x) => s + x.o.grand_total, 0), false) },
    { key: "seller", label: L("ขายโดย", "Sold by", "销售"), w: 110, text: (x) => sellerOf(x.o) },
    ...(orderNo.trim() ? [{ key: "match", label: L("ตรงกับ", "Matched", "匹配"), w: 100, text: (x: RecentRow) => MATCH_LABEL[x.m], render: (x: RecentRow) => <Badge tone="brand">{MATCH_LABEL[x.m]}</Badge> }] : []),
  ];

  // ---- ตาราง: คำขอจากระบบกลาง ----
  const jstText = (x: ServerReturn) => (x.jst_state === "pending" ? L("รอทำรับคืนใน JST", "Awaiting JST", "待JST") : x.jst_state === "done" ? L("ทำใน JST แล้ว", "Done in JST", "已处理") : "");
  const statusText = (x: ServerReturn) => (x.status === "completed" ? L("เสร็จแล้ว", "Done", "完成") : x.status === "pending_approval" ? L("รออนุมัติ", "Pending", "待审批") : x.status === "rejected" ? L("ปฏิเสธ", "Rejected", "拒绝") : x.status === "approved" ? L("อนุมัติแล้ว", "Approved", "已批准") : x.status === "cancelled" ? L("ยกเลิก", "Cancelled", "已取消") : x.status);
  const reqShown = reqView === "action" ? actionItems : srvItems;
  const reqCols: GridCol<ServerReturn>[] = [
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 104, text: statusText, render: (x) => statusBadge(x) },
    { key: "no", label: L("เลขที่", "No.", "单号"), w: 150, text: (x) => x.return_no, render: (x) => <span className="font-mono text-[12px]">{x.return_no}</span> },
    { key: "bill", label: L("บิล", "Bill", "原单"), w: 200, text: (x) => x.orders?.order_no ?? "",
      render: (x) => <span className="font-mono text-[11.5px] text-muted inline-flex items-center gap-1">{x.orders?.order_no ?? "—"}{x.orders ? <OrderTraceButton clientUuid={x.orders.client_uuid} orderNo={x.orders.order_no} className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-brand hover:bg-brand/10" label="" /> : null}</span> },
    { key: "type", label: L("ประเภท", "Type", "类型"), w: 96, text: srvTypeLabel },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 220, text: (x) => x.return_items.map((i) => `${i.sku}×${Number(i.qty)}`).join(", ") },
    { key: "reason", label: t.returns.reason, w: 120, text: (x) => (x.reason_code ? reasonLabel(x.reason_code) : "") },
    { key: "refund", label: t.returns.refundAmount, w: 108, type: "number", right: true, text: (x) => String(x.refund_amount), render: (x) => <b>{formatTHB(x.refund_amount, false)}</b>, total: formatTHB(reqShown.reduce((s, x) => s + Number(x.refund_amount), 0), false) },
    { key: "jst", label: "JST", w: 130, text: jstText, render: (x) => <span className={x.jst_state === "pending" ? "text-warn font-medium" : x.jst_state === "done" ? "text-ok" : "text-muted"}>{jstText(x) || "—"}</span> },
    { key: "date", label: t.common.date, w: 128, type: "date", text: (x) => x.created_at.slice(0, 16).replace("T", " "), render: (x) => <span className="text-muted">{fmtShort(x.created_at)}</span> },
  ];
  const approve = (x: ServerReturn, ok: boolean) => void act({ action: "decide", return_id: x.id, approve: ok }, ok ? L("อนุมัติแล้ว", "Approved", "已批准") : L("ปฏิเสธแล้ว", "Rejected", "已拒绝"));
  const jstDone = (x: ServerReturn) => void act({ action: "jst_done", return_id: x.id }, L("บันทึกว่าทำใน JST แล้ว", "Marked done in JST", "已标记"));
  const reqPrimary = (x: ServerReturn) => (x.status === "pending_approval" && srv?.can_approve ? (
    <span className="flex gap-1">
      <Button variant="primary" className="flex-1 !h-10 !px-2 !text-xs" loading={busy} onClick={() => approve(x, true)}>{L("อนุมัติ", "Approve", "批准")}</Button>
      <Button variant="soft" className="flex-1 !h-10 !px-2 !text-xs" disabled={busy} onClick={() => approve(x, false)}>{L("ปฏิเสธ", "Reject", "拒绝")}</Button>
    </span>
  ) : x.jst_state === "pending" && srv?.can_approve ? (
    <Button variant="soft" className="w-full !h-10 !px-2 !text-xs" disabled={busy} onClick={() => jstDone(x)}>{L("ทำใน JST แล้ว", "Done in JST", "已在JST处理")}</Button>
  ) : x.status === "pending_approval" ? (
    <span className="text-[11px] text-muted inline-flex items-center gap-1 px-1"><Hourglass size={11} />{L("รอหัวหน้าอนุมัติ", "Awaiting supervisor", "等待主管")}</span>
  ) : (
    <Button variant="ghost" className="w-full !h-10 !px-2 !text-xs" onClick={() => setSrvDetail(x)}>{L("ดูรายละเอียด", "View details", "查看详情")}</Button>
  ));
  const reqActions = (x: ServerReturn): CtxItem[] => [
    { header: x.return_no },
    { label: L("ดูรายละเอียด", "View details", "查看详情"), icon: <ArrowRight size={13} />, hint: L("ดับเบิลคลิก", "double-click", "双击"), onClick: () => setSrvDetail(x) },
    { label: L("คัดลอกเลขที่", "Copy no.", "复制单号"), icon: <Copy size={13} />, onClick: () => void copyText(x.return_no) },
    ...(x.orders ? [{ label: L("คัดลอกเลขบิล", "Copy bill no.", "复制原单号"), icon: <Copy size={13} />, onClick: () => void copyText(x.orders!.order_no) }] : []),
    ...(x.status === "pending_approval" && srv?.can_approve ? (["sep",
      { label: L("อนุมัติ", "Approve", "批准"), icon: <Check size={13} />, disabled: busy, onClick: () => approve(x, true) },
      { label: L("ปฏิเสธ", "Reject", "拒绝"), icon: <X size={13} />, danger: true, disabled: busy, onClick: () => approve(x, false) },
    ] as CtxItem[]) : x.jst_state === "pending" && srv?.can_approve ? (["sep",
      { label: L("ทำใน JST แล้ว", "Done in JST", "已在JST处理"), icon: <Check size={13} />, disabled: busy, onClick: () => jstDone(x) },
    ] as CtxItem[]) : []),
  ];

  // ---- ตาราง: ประวัติคืนในเครื่อง ----
  const typeText = (r: ReturnDoc) => (r.type === "exchange" ? t.returns.exchange : r.type === "claim" ? t.returns.claim : t.returns.refund);
  const histCols: GridCol<ReturnDoc>[] = [
    { key: "no", label: L("เลขที่คืน", "Return No.", "退货单"), w: 160, text: (r) => r.return_no, render: (r) => <span className="font-mono text-[12px]">{r.return_no}</span> },
    { key: "bill", label: L("บิลเดิม", "Original", "原单"), w: 180, text: (r) => r.order_no ?? "", render: (r) => <span className="font-mono text-[11.5px] text-muted">{r.order_no ?? "—"}</span> },
    { key: "type", label: L("ประเภท", "Type", "类型"), w: 100, text: typeText, render: (r) => <Badge tone={r.type === "exchange" ? "info" : r.type === "claim" ? "warn" : "neutral"}>{typeText(r)}</Badge> },
    { key: "reason", label: t.returns.reason, w: 140, text: (r) => reasonLabel(r.reason_code ?? "") },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 220, text: (r) => r.items.map((i) => `${i.sku}×${i.qty}`).join(", ") },
    { key: "refund", label: t.returns.refundAmount, w: 110, type: "number", right: true, text: (r) => String(r.refund_amount), render: (r) => <b>{formatTHB(r.refund_amount, false)}</b>, total: formatTHB(history.reduce((s, r) => s + Number(r.refund_amount), 0), false) },
    { key: "date", label: t.common.date, w: 130, type: "date", text: (r) => r.created_at.slice(0, 16).replace("T", " "), render: (r) => <span className="text-muted">{fmtShort(r.created_at)}</span> },
  ];

  return (
    <PosPage
      title={t.returns.title}
      icon={<RotateCcw size={18} />}
      actions={
        <div data-guide="pos-return-search" className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-80">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input
              value={orderNo}
              onChange={(e) => setOrderNo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void search()}
              placeholder={L("เลขบิล · เบอร์โทร · ชื่อลูกค้า · SN · SKU", "Bill no. · phone · name · SN · SKU", "单号 · 电话 · 姓名 · SN · SKU")}
              aria-label={t.returns.findOrder}
              className="pl-9 pr-9 h-10"
            />
            {orderNo && !order ? (
              <button type="button" onClick={() => setOrderNo("")} aria-label={L("ล้างคำค้น", "Clear", "清除")} className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 grid place-items-center rounded-lg text-muted hover:text-ink">
                <X size={14} />
              </button>
            ) : null}
          </div>
          <Button variant="primary" className="h-10" loading={looking} onClick={() => void search()}>{t.common.search}</Button>
          {order ? <Button variant="ghost" className="h-10" onClick={clearOrder}>{t.common.cancel}</Button> : null}
        </div>
      }
    >
      <IntegrationNotice kind="return" />
      <div className="p-4 sm:p-6 space-y-4">
        {/* ===== stepper ===== */}
        <ol data-guide="pos-return-steps" className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label={L("ขั้นตอนคืนสินค้า", "Return steps", "退货步骤")}>
          {STEPS.map((label, i) => {
            const done = i < step, cur = i === step;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={i !== 0 || !order}
                  onClick={() => { if (i === 0 && order) clearOrder(); }}
                  className={clsx(
                    "w-full h-10 rounded-xl border px-2 sm:px-3 flex items-center gap-2 text-left transition-colors disabled:cursor-default",
                    cur ? "border-brand bg-brand/10" : done ? "border-ok/30 bg-ok/5" : "border-line bg-surface",
                  )}
                >
                  <span className={clsx("w-7 h-7 rounded-full grid place-items-center text-xs font-semibold shrink-0", cur ? "bg-brand text-brandInk" : done ? "bg-ok text-surface" : "bg-surface2 text-muted")}>
                    {done ? <Check size={14} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={clsx("text-xs font-medium truncate", cur ? "text-ink" : "text-muted", !cur && "hidden md:inline")}>{label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {order && orderElig ? (
          <div className="grid lg:grid-cols-[1fr_400px] gap-4 items-start">
            {/* ===== ขั้น 2: เลือกสินค้า ===== */}
            <Card data-guide="pos-return-items" className="overflow-hidden">
              <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-line space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">{L("บิลเดิม", "Original bill", "原单")}</p>
                    <h3 className="font-mono text-base font-semibold truncate flex items-center gap-1.5">
                      {order.order_no}
                      <OrderTraceButton clientUuid={order.client_uuid} orderNo={order.order_no} className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-brand hover:bg-brand/10" label="" />
                    </h3>
                    <p className="text-xs text-muted mt-0.5">
                      {new Date(order.created_at).toLocaleString(dateLocale)}
                      {order.customer_name || order.customer_phone ? <> · <UserRound size={11} className="inline -mt-0.5" /> {order.customer_name ?? ""} {order.customer_phone ?? ""}</> : null}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-muted">{L("ยอดบิล", "Bill total", "单据金额")}</p>
                    <p className="text-lg font-semibold tnum">{formatTHB(order.grand_total)}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={orderElig.days <= 7 ? "ok" : "neutral"}>{ageText(orderElig.days)}</Badge>
                  {orderElig.returned ? <Badge tone="warn">{L(`คืนไปแล้ว ${orderElig.returned}/${orderElig.units} ชิ้น`, `Returned ${orderElig.returned}/${orderElig.units}`, `已退 ${orderElig.returned}/${orderElig.units}`)}</Badge> : null}
                  {orderElig.sn ? <Badge tone="info">{L(`มี SN ${orderElig.sn} ชิ้น`, `${orderElig.sn} with SN`, `${orderElig.sn} 件有 SN`)}</Badge> : null}
                  {orderElig.pending ? <Badge tone="warn">{L(`มีคำขอรออนุมัติ ${orderElig.pending}`, `${orderElig.pending} pending request`, `${orderElig.pending} 个待审批`)}</Badge> : null}
                  {orderElig.voided ? <Badge tone="danger">{L("บิลถูกยกเลิกแล้ว", "Bill voided", "单据已作废")}</Badge> : null}
                  {orderElig.full && !orderElig.voided ? <Badge tone="danger">{L("คืนครบทุกชิ้นแล้ว", "Fully returned", "已全部退货")}</Badge> : null}
                  {orderElig.unsynced ? <Badge tone="danger">{L("บิลยังไม่อยู่ในระบบกลาง — ส่งคืนไม่ได้", "Bill not synced — can't return", "单据未同步 — 无法退货")}</Badge> : null}
                </div>
              </div>
              <div className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 border-b border-line/60 bg-surface2/40">
                <p className="text-xs text-muted">{L("แตะสินค้าที่ลูกค้านำมาคืน", "Tap the items being returned", "点选要退的商品")}</p>
                <Button variant="soft" className="!h-10 !text-xs" onClick={selectAll} disabled={!order.items.some((it) => remainingQty(it) > 0)}>
                  <CheckSquare size={14} /> {L("เลือกทั้งหมดที่คืนได้", "Select all returnable", "全选可退")}
                </Button>
              </div>
              <ul className="divide-y divide-line/60">
                {order.items.map((it) => {
                  const sel = selected[it.id];
                  const remain = remainingQty(it);
                  const returned = (returnedBySku[it.sku] ?? 0);
                  return (
                    <li key={it.id} className={clsx("px-3 sm:px-4 py-3 transition-colors", sel ? "bg-brand/5" : remain === 0 ? "opacity-50" : "")}>
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={remain === 0}
                          onClick={() => toggle(it.id, remain)}
                          aria-pressed={!!sel}
                          aria-label={it.name}
                          className={clsx("w-10 h-10 rounded-xl border-2 grid place-items-center shrink-0 disabled:opacity-40 transition-colors", sel ? "bg-brand border-brand text-brandInk" : "border-line bg-surface hover:border-brand/50")}
                        >
                          {sel ? <Check size={18} strokeWidth={3} /> : null}
                        </button>
                        <button type="button" disabled={remain === 0} onClick={() => toggle(it.id, remain)} className="flex-1 min-w-0 text-left">
                          <p className="text-sm font-medium flex items-center gap-1.5 flex-wrap">{it.name}{it.is_gift && <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-ink text-surface inline-flex items-center gap-0.5"><Gift size={8} />{L("ของแถม", "Gift", "赠品")}</span>}</p>
                          <p className="text-[11px] font-mono text-muted break-all">
                            {it.sku} · {L("ซื้อ", "Bought", "购买")} {it.qty}
                            {returned > 0 ? <span className="text-warn"> · {L("คืนแล้ว", "Returned", "已退")} {returned}/{it.qty}</span> : null}
                            {remain === 0 ? <span> · {L("คืนครบแล้ว", "Fully returned", "已全退")}</span> : null}
                          </p>
                          {it.serials.length && !sel ? <p className="text-[10px] font-mono text-muted truncate">SN {it.serials.join(", ")}</p> : null}
                        </button>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold tnum">{formatTHB(sel ? refundPerItem(it, sel.qty) : round2(it.line_total * billRatio), false)}</p>
                          <p className="text-[10px] text-muted">{sel ? L("คืนเงิน", "Refund", "退款") : L("จ่ายจริง", "Paid", "实付")}</p>
                        </div>
                      </div>
                      {sel ? (
                        <div className="mt-2.5 pl-[52px] flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center rounded-xl border border-line bg-surface h-10">
                            <button type="button" aria-label="-" className="w-10 h-10 grid place-items-center text-muted hover:text-ink disabled:opacity-30" disabled={sel.qty <= 1} onClick={() => setQty(it.id, sel.qty - 1, remain)}><Minus size={14} /></button>
                            <Input value={sel.qty} inputMode="numeric" onChange={(e) => setQty(it.id, Number(e.target.value.replace(/\D/g, "") || 0), remain)} className="!h-9 !w-12 !border-0 !bg-transparent !px-0 text-center tnum" />
                            <button type="button" aria-label="+" className="w-10 h-10 grid place-items-center text-muted hover:text-ink disabled:opacity-30" disabled={sel.qty >= remain} onClick={() => setQty(it.id, sel.qty + 1, remain)}><Plus size={14} /></button>
                          </div>
                          <span className="text-[11px] text-muted tnum">/ {remain}</span>
                          <Select value={sel.condition} onChange={(e) => setSelected((s) => ({ ...s, [it.id]: { ...s[it.id], condition: e.target.value } }))} className="!h-10 text-xs flex-1 min-w-[150px] max-w-[220px]" aria-label={t.returns.condition}>
                            <option value="sellable">{t.returns.sellable}</option><option value="opened_box">{t.returns.opened_box}</option><option value="defective">{t.returns.defective}</option><option value="scrap">{t.returns.scrap}</option>
                          </Select>
                          {it.serials.length > 0 && sel.qty < remain ? (
                            <div className="w-full flex flex-wrap gap-1.5 items-center">
                              <span className="text-[11px] text-warn inline-flex items-center gap-1"><ScanLine size={12} />{L(`เลือก SN ที่คืน (${(sel.serials ?? []).length}/${sel.qty})`, `Pick SN (${(sel.serials ?? []).length}/${sel.qty})`, `选SN (${(sel.serials ?? []).length}/${sel.qty})`)}</span>
                              {it.serials.map((sn) => { const on = (sel.serials ?? []).includes(sn); return (
                                <button key={sn} type="button" onClick={() => setSelected((s) => { const cur = s[it.id].serials ?? []; return { ...s, [it.id]: { ...s[it.id], serials: on ? cur.filter((x) => x !== sn) : [...cur, sn].slice(-sel.qty) } }; })}
                                  className={clsx("text-[11px] font-mono px-2.5 h-9 rounded-lg border", on ? "bg-brand text-brandInk border-brand" : "border-line bg-surface")}>{sn}</button>); })}
                            </div>
                          ) : it.serials.length ? (
                            <p className="w-full text-[10px] font-mono text-muted truncate">SN {it.serials.join(", ")}</p>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <p className="text-[11px] text-muted px-4 py-2.5 border-t border-line">{L("สภาพ \"ขายต่อได้\" เท่านั้นที่คืนเข้าสต๊อก — อื่น ๆ เข้า bucket ชำรุด/บริการ", "Only \"sellable\" restocks — others go to damaged/service bucket", "仅\"可售\"回库")}</p>
            </Card>

            {/* ===== ขั้น 3–4: เหตุผล/ประเภท → ยืนยัน ===== */}
            <Card data-guide="pos-return-form" className="p-4 space-y-4 lg:sticky lg:top-4">
              <div data-guide="pos-return-type">
                <label className="label">{t.common.action}</label>
                <Segmented value={type} onChange={(v) => { setType(v); setTouched(true); }} options={[{ value: "refund", label: t.returns.refund }, { value: "exchange", label: t.returns.exchange }, { value: "claim", label: t.returns.claim }]} />
              </div>
              <div>
                <label className="label">{t.returns.reason}</label>
                <div data-guide="pos-return-reason" role="radiogroup" aria-label={t.returns.reason} className="grid grid-cols-2 gap-1.5">
                  {REASONS.map((r) => (
                    <button
                      key={r.code}
                      type="button"
                      role="radio"
                      aria-checked={reason === r.code}
                      onClick={() => { setReason(r.code); setTouched(true); }}
                      className={clsx("min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-medium text-left transition-colors", reason === r.code ? "border-brand bg-brand/10 text-ink" : "border-line bg-surface text-muted hover:text-ink")}
                    >
                      {reasonLabel(r.code)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">{t.common.note}</label>
                <Input data-guide="pos-return-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={L("อาการ ตำหนิ อุปกรณ์ที่ขาด…", "Fault, marks, missing parts…", "故障、划痕、缺件…")} />
              </div>

              {type === "exchange" ? (
                <div className="rounded-xl border border-line p-3 space-y-2">
                  <p className="text-xs font-medium flex items-center gap-1.5"><RefreshCcw size={13} /> {L("สินค้าที่เปลี่ยนเป็น", "Replacement items", "换购商品")}</p>
                  <div className="flex gap-2">
                    <Select value={replPick} onChange={(e) => setReplPick(e.target.value)} className="flex-1 !h-10 text-xs"><option value="">{t.common.add}…</option>{products.map((p) => <option key={p.id} value={p.id}>{p.sku} · {pick({ th: p.name_th, en: p.name_en, zh: p.name_zh })}</option>)}</Select>
                    <Button variant="soft" className="!h-10" onClick={addRepl} disabled={!replPick}><Plus size={15} /></Button>
                  </div>
                  {repl.map((r) => (
                    <div key={r.id} className="flex items-center gap-2 text-xs">
                      <span className="flex-1 truncate">{r.name}</span>
                      <Input value={r.qty} inputMode="numeric" onChange={(e) => setRepl((l) => l.map((x) => x.id === r.id ? { ...x, qty: Number(e.target.value.replace(/\D/g, "") || 0) } : x))} className="!h-9 w-12 text-center tnum" />
                      <span className="tnum w-16 text-right">{formatTHB(r.qty * r.unit_price, false)}</span>
                      <button onClick={() => setRepl((l) => l.filter((x) => x.id !== r.id))} aria-label={L("ลบ", "Remove", "删除")} className="w-9 h-9 grid place-items-center text-muted hover:text-danger"><Trash2 size={14} /></button>
                    </div>
                  ))}
                  {!repl.length ? <p className="text-[11px] text-warn">{L("เพิ่มสินค้าใหม่อย่างน้อย 1 รายการ", "Add at least one replacement item", "请至少添加一件新商品")}</p> : null}
                </div>
              ) : null}

              {type === "refund" ? (
                <div>
                  <label className="label">{t.payment.method}</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["cash", "bank_transfer", "credit_card", ...(live ? [] : ["store_credit"])] as PaymentMethod[]).map((m) => (
                      <button key={m} type="button" onClick={() => setRefundMethod(m)} aria-pressed={refundMethod === m}
                        className={clsx("min-h-[40px] px-2.5 rounded-xl border text-xs font-medium transition-colors", refundMethod === m ? "border-brand bg-brand/10 text-ink" : "border-line bg-surface text-muted hover:text-ink")}>
                        {(t.payment as Record<string, string>)[m] ?? m}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="rounded-xl bg-surface2 border border-line px-4 py-3 space-y-1.5">
                <div className="flex justify-between text-sm"><span className="text-muted">{L("มูลค่าคืน", "Return value", "退货价值")}</span><span className="tnum">{formatTHB(refundAmount)}</span></div>
                {type === "exchange" ? (
                  <>
                    <div className="flex justify-between text-sm"><span className="text-muted">{L("สินค้าใหม่", "New items", "新商品")}</span><span className="tnum">{formatTHB(replTotal)}</span></div>
                    <div className="flex justify-between font-semibold border-t border-line pt-1.5">
                      <span>{diff >= 0 ? L("เก็บเพิ่ม", "Collect", "补收") : L("ทอนคืน", "Refund", "找零")}</span>
                      <span className={`text-lg tnum ${diff > 0 ? "text-coral" : "text-ok"}`}>{formatTHB(Math.abs(diff))}</span>
                    </div>
                  </>
                ) : type === "refund" ? (
                  <div className="flex justify-between font-semibold border-t border-line pt-1.5"><span>{t.returns.refundAmount}</span><span className="text-lg tnum">{formatTHB(refundAmount)}</span></div>
                ) : null}
              </div>

              {/* บอกชัดว่ากดแล้วจะเกิดอะไร */}
              {willRequest === true ? (
                <p className="text-[11px] text-warn flex items-start gap-1.5 rounded-xl bg-warn/10 px-3 py-2"><Hourglass size={13} className="shrink-0 mt-0.5" />{live ? L("คุณไม่มีสิทธิ์อนุมัติ — ระบบจะส่งเป็นคำขอให้หัวหน้าอนุมัติก่อน", "You can't approve — this is sent as a request for a supervisor", "您无审批权限 — 将作为申请提交主管审批") : t.returns.needApproval}</p>
              ) : willRequest === false ? (
                <p className="text-[11px] text-ok flex items-start gap-1.5 rounded-xl bg-ok/10 px-3 py-2"><ShieldCheck size={13} className="shrink-0 mt-0.5" />{L("คุณมีสิทธิ์อนุมัติ — กดยืนยันแล้วคืนเสร็จทันที", "You can approve — confirming completes the return", "您有审批权限 — 确认后立即完成")}</p>
              ) : null}
              <Button data-guide="pos-return-submit" variant="primary" className="w-full !h-12" loading={busy} disabled={!Object.keys(selected).length || (type === "exchange" && !repl.length)} onClick={handleSubmit}>
                {type === "exchange" && diff > 0 ? `${t.returns.exchange} · ${L("เก็บเพิ่ม", "collect", "补收")} ${formatTHB(diff, false)}` : willRequest ? L("ส่งคำขออนุมัติ", "Send for approval", "提交审批") : t.common.confirm}
              </Button>
              {!hasSel ? <p className="text-[11px] text-muted text-center">{L("เลือกสินค้าที่คืนทางซ้ายก่อน", "Select items to return first", "请先选择要退的商品")}</p> : null}
            </Card>
          </div>
        ) : (
          // ===== ขั้น 1: เลือกบิล + คำขอที่รอ + ประวัติ (ตารางแบบ Excel) =====
          <div className="space-y-4 min-w-0">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {([
                [L("คืน 30 วัน", "Returns 30d", "30天退货"), formatInt(stats.count), "bg-lavender/25", <RotateCcw key="i" size={15} />, ""],
                [t.returns.refundAmount, `฿${formatCompact(stats.amount)}`, "bg-coral/15", <Wallet key="i" size={15} />, ""],
                [t.cmd.returnRate, `${stats.rate.toFixed(1)}%`, stats.rate > 3 ? "bg-coral/15" : "bg-mint/45", <Percent key="i" size={15} />, stats.rate > 3 ? "text-danger" : ""],
                [L("เหตุผลยอดฮิต", "Top reason", "主因"), stats.topReason ? reasonLabel(stats.topReason) : "—", "bg-peach/45", <ArrowRight key="i" size={15} />, ""],
              ] as [string, string, string, React.ReactNode, string][]).map(([label, value, bg, icon, tone]) => (
                <div key={label} className="card px-3 py-2 flex items-center gap-2.5 min-w-0">
                  <span className={clsx("hidden sm:grid w-8 h-8 rounded-lg place-items-center shrink-0 text-ink", bg)}>{icon}</span>
                  <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                    <p className="text-[11px] text-muted truncate">{label}</p>
                    <p className={clsx("text-lg font-semibold tnum leading-tight truncate", tone)}>{value}</p>
                  </div>
                </div>
              ))}
            </div>
            <section data-guide="pos-return-recent" className="space-y-2 min-w-0">
              <PosGrid<RecentRow>
                id="returns-recent"
                defaultHidden={["seller", "sn"]}
                rows={recent}
                rowKey={(x) => x.o.id}
                cols={recentCols}
                openKey="bill"
                onOpen={(x) => pickOrder(x.o)}
                actions={(x) => [
                  { header: x.o.order_no },
                  { label: L("เลือกบิลนี้เพื่อคืน/เปลี่ยน", "Pick this bill to return", "选择此单退换"), icon: <ArrowRight size={13} />, hint: L("ดับเบิลคลิก", "double-click", "双击"), onClick: () => pickOrder(x.o) },
                  { label: L("คัดลอกเลขบิล", "Copy bill no.", "复制单号"), icon: <Copy size={13} />, onClick: () => void copyText(x.o.order_no) },
                ]}
                rowClass={(x) => (eligibility(x.o).blocked ? "opacity-60" : "")}
                primary={{
                  label: L("เริ่มคืน", "Start", "开始"), w: 132,
                  render: (x) => (
                    <Button variant="soft" className={clsx("!h-10 w-full !px-2 !text-xs", !eligibility(x.o).blocked && "!text-brand font-semibold")} onClick={() => pickOrder(x.o)}>
                      {L("เลือกบิลนี้", "Pick this bill", "选择此单")}<ArrowRight size={13} />
                    </Button>
                  ),
                }}
                toolbar={<>
              <div className="min-w-0 mr-2">
                <h3 className="text-sm font-semibold flex items-center gap-1.5"><Receipt size={15} className="text-muted" />
                  {orderNo.trim() ? L(`ผลค้นหา "${orderNo.trim()}"`, `Results for "${orderNo.trim()}"`, `"${orderNo.trim()}" 的结果`) : L("บิลล่าสุดของสาขา", "Recent bills at this branch", "本店最近单据")}
                  <span className="text-[11px] font-normal text-muted tnum">({recent.length})</span>
                </h3>
                <p className="text-[11px] text-muted mt-0.5">{orderNo.trim() ? L("ค้นจากบิล 30 วันในเครื่องนี้ · ไม่เจอ กด Enter เพื่อค้นเลขบิลจากระบบกลาง", "Searching 30-day bills on this device · not here? press Enter to look up the bill no. on the server", "搜索本机 30 天单据 · 找不到请按回车在服务器查找") : L("แตะ \"เลือกบิลนี้\" เพื่อเริ่มคืน/เปลี่ยน — ไม่ต้องพิมพ์เลขบิล", "Tap \"Pick this bill\" to start — no typing needed", "点“选择此单”即可开始 — 无需输入单号")}</p>
              </div>
                  {!orderNo.trim() ? <Segmented size="sm" value={range} onChange={setRange} options={[{ value: "7", label: L("7 วัน", "7 days", "7 天") }, { value: "30", label: L("30 วัน", "30 days", "30 天") }]} /> : null}
                </>}
                exportName="return-candidate-bills"
                exportTitle={L("บิลล่าสุดของสาขา", "Recent bills", "最近单据")}
                share
                empty={orderNo.trim() ? L("ไม่พบในบิล 30 วันของเครื่องนี้ — กด Enter หรือ \"ค้นหา\" เพื่อค้นเลขบิลจากระบบกลาง", "Not in this device's 30-day bills — press Enter or Search to look up the bill no. on the server", "本机 30 天单据中未找到 — 按回车或“搜索”在服务器查找") : L("ยังไม่มีบิลในช่วงนี้ — ลองเปลี่ยนเป็น 30 วัน หรือพิมพ์เลขบิลด้านบน", "No bills in this period — try 30 days, or type a bill number above", "此期间无单据 — 试试 30 天或在上方输入单号")}
              />
            </section>

            {live && srv ? (
              <section className="space-y-2 min-w-0">
                <PosGrid<ServerReturn>
                  id="returns-requests"
                  defaultHidden={["reason"]}
                  rows={reqView === "action" ? actionItems : srvItems}
                  rowKey={(x) => x.id}
                  cols={reqCols}
                  openKey="no"
                  onOpen={(x) => setSrvDetail(x)}
                  actions={reqActions}
                  rowClass={(x) => (x.status === "pending_approval" ? "bg-warn/5" : "")}
                  primary={{ label: L("ดำเนินการ", "Action", "操作"), w: 196, render: (x) => reqPrimary(x) }}
                  toolbar={<>
                <div data-guide="pos-return-requests" className="flex flex-wrap items-center gap-2 mr-2">
                  <ClipboardList size={15} className="text-muted" />
                  <p className="text-sm font-semibold">{L("คำขอคืน/ยกเลิก (ระบบกลาง)", "Return / void requests", "退货/作废申请")}</p>
                  <Badge tone={srvItems.some((x) => x.status === "pending_approval") ? "warn" : "neutral"}>{srvItems.filter((x) => x.status === "pending_approval").length} {L("รออนุมัติ", "pending", "待审批")}</Badge>
                  <Badge tone={srvItems.some((x) => x.jst_state === "pending") ? "warn" : "neutral"}>{srvItems.filter((x) => x.jst_state === "pending").length} {L("รอทำใน JST", "awaiting JST", "待JST")}</Badge>
                </div>
                  <Segmented size="sm" value={reqView} onChange={setReqView} options={[
                    { value: "action", label: `${L("ต้องดำเนินการ", "Needs action", "待处理")} (${actionItems.length})` },
                    { value: "all", label: `${L("ทั้งหมด 30 วัน", "All 30 days", "30天全部")} (${srvItems.length})` },
                  ]} /></>}
                  exportName="return-requests"
                  exportTitle={L("คำขอคืน/ยกเลิก (ระบบกลาง)", "Return / void requests", "退货/作废申请")}
                  share
                  maxH="max-h-[50vh]"
                  empty={reqView === "action" && srvItems.length ? L("ไม่มีคำขอที่ต้องดำเนินการ", "Nothing needs action", "无待处理申请") : L("ยังไม่มีคำขอคืน/ยกเลิกใน 30 วัน", "No requests in 30 days", "30天内无")}
                />
              </section>
            ) : null}


            {history.length ? (
              <section className="space-y-2 min-w-0">
                <PosGrid<ReturnDoc>
                  id="returns-history"
                  rows={history}
                  rowKey={(r) => r.id}
                  cols={histCols}
                  openKey="no"
                  onOpen={(r) => setDetail(r)}
                  actions={(r) => [
                    { header: r.return_no },
                    { label: L("ดูรายละเอียด", "View details", "查看详情"), icon: <ArrowRight size={13} />, onClick: () => setDetail(r) },
                    { label: L("คัดลอกเลขที่คืน", "Copy return no.", "复制退货单号"), icon: <Copy size={13} />, onClick: () => void copyText(r.return_no) },
                  ]}
                  toolbar={<p className="text-sm font-semibold">{L("ประวัติคืนในเครื่องนี้", "Returns on this device", "本机退货记录")}</p>}
                  exportName="returns"
                  exportTitle={L("ประวัติคืนสินค้า", "Returns history", "退货记录")}
                  share
                  maxH="max-h-[50vh]"
                />
              </section>
            ) : null}
            <p className="text-[11px] text-muted flex items-start gap-1.5"><AlertTriangle size={12} className="shrink-0 mt-0.5" />{L("ระบบยังไม่ได้ตั้งระยะเวลารับคืน — ตรวจเงื่อนไขแบรนด์/ประกันเองก่อนรับคืน · ดาวน์โหลด Excel ไม่รวมเบอร์โทรลูกค้า", "No return window is configured — check brand/warranty terms before accepting · Excel downloads exclude customer phone numbers", "系统未设置退货期限 — 受理前请自行核对品牌/保修条款 · Excel 不含客户电话")}</p>
          </div>
        )}
      </div>

      {/* return detail drawer */}
      <Drawer open={Boolean(detail)} onClose={() => setDetail(null)} width="md"
        title={detail ? <span className="font-mono">{detail.return_no}</span> : ""}
        subtitle={detail?.order_no ?? ""}
        badge={detail ? <Badge tone={detail.type === "exchange" ? "info" : "neutral"}>{detail.type === "exchange" ? t.returns.exchange : detail.type === "claim" ? t.returns.claim : t.returns.refund}</Badge> : null}>
        {detail ? (
          <div className="p-5 space-y-4">
            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={L("บิลเดิม", "Original", "原单")}><span className="font-mono">{detail.order_no ?? "—"}</span></DetailRow>
              <DetailRow label={t.returns.reason}>{reasonLabel(detail.reason_code ?? "")}</DetailRow>
              <DetailRow label={t.payment.method}>{detail.refund_method ? (t.payment as Record<string, string>)[detail.refund_method] ?? detail.refund_method : "—"}</DetailRow>
              <DetailRow label={t.returns.refundAmount}>{formatTHB(detail.refund_amount)}</DetailRow>
              <DetailRow label={t.common.date}>{new Date(detail.created_at).toLocaleString(dateLocale)}</DetailRow>
            </div>
            <div className="rounded-2xl border border-line overflow-hidden">
              <table className="w-full text-xs"><thead><tr className="text-[10px] uppercase text-muted"><th className="text-left font-semibold px-3 py-2">{t.admin.products}</th><th className="text-center font-semibold px-3 py-2">{t.common.qty}</th><th className="text-left font-semibold px-3 py-2">{t.returns.condition}</th><th className="text-right font-semibold px-3 py-2">{t.common.amount}</th></tr></thead>
                <tbody>{detail.items.map((it, i) => (<tr key={i} className="border-t border-line/60"><td className="px-3 py-2"><p className="font-medium">{it.name}</p><p className="font-mono text-[10px] text-muted">{it.sku}</p></td><td className="px-3 py-2 text-center tnum">{it.qty}</td><td className="px-3 py-2">{(t.returns as Record<string, string>)[it.condition] ?? it.condition}</td><td className="px-3 py-2 text-right tnum">{formatTHB(it.line_total, false)}</td></tr>))}</tbody>
              </table>
            </div>
            {detail.reason_note ? <div className="rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">{detail.reason_note}</div> : null}
          </div>
        ) : null}
      </Drawer>

      {/* server request detail drawer (อ่านอย่างเดียว) */}
      <Drawer open={Boolean(srvDetail)} onClose={() => setSrvDetail(null)} width="md"
        title={srvDetail ? <span className="font-mono">{srvDetail.return_no}</span> : ""}
        subtitle={srvDetail?.orders?.order_no ?? ""}
        badge={srvDetail ? statusBadge(srvDetail) : null}>
        {srvDetail ? (
          <div className="p-5 space-y-4">
            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={L("ประเภท", "Type", "类型")}>{srvTypeLabel(srvDetail)}</DetailRow>
              <DetailRow label={t.returns.reason}>{srvDetail.reason_code ? reasonLabel(srvDetail.reason_code) : "—"}</DetailRow>
              <DetailRow label={t.payment.method}>{srvDetail.refund_method ? (t.payment as Record<string, string>)[srvDetail.refund_method] ?? srvDetail.refund_method : "—"}</DetailRow>
              <DetailRow label={t.returns.refundAmount}>{formatTHB(srvDetail.refund_amount)}</DetailRow>
              <DetailRow label="JST">{srvDetail.jst_state === "pending" ? L("รอทำรับคืนใน JST", "Awaiting JST", "待JST") : srvDetail.jst_state === "done" ? L("ทำใน JST แล้ว", "Done in JST", "已处理") : "—"}</DetailRow>
              {srvDetail.points_reversed ? <DetailRow label={L("แต้มที่หักคืน", "Points reversed", "扣回积分")}>{formatInt(srvDetail.points_reversed)}</DetailRow> : null}
              <DetailRow label={t.common.date}>{new Date(srvDetail.created_at).toLocaleString(dateLocale)}</DetailRow>
            </div>
            <div className="rounded-2xl border border-line divide-y divide-line/60">
              {srvDetail.return_items.map((it, i) => (
                <div key={i} className="px-3 py-2.5 text-xs flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{it.name}</p>
                    <p className="font-mono text-[10px] text-muted">{it.sku}{it.serials?.length ? ` · SN ${it.serials.join(", ")}` : ""}</p>
                    <p className="text-[10px] text-muted">{(t.returns as Record<string, string>)[it.condition] ?? it.condition}</p>
                  </div>
                  <span className="tnum">×{Number(it.qty)}</span>
                  <span className="tnum w-20 text-right">{formatTHB(it.line_total, false)}</span>
                </div>
              ))}
            </div>
            {srvDetail.reason_note ? <div className="rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">{srvDetail.reason_note}</div> : null}
            {srvDetail.decided_note ? <div className="rounded-xl bg-surface2 px-3 py-2 text-xs"><span className="text-muted">{L("หมายเหตุผู้อนุมัติ", "Approver note", "审批备注")}: </span>{srvDetail.decided_note}</div> : null}
          </div>
        ) : null}
      </Drawer>

      <ApprovalModal request={approvalReq} onClose={() => setApprovalReq(null)} onApproved={(approver) => void submit(approver.id)} />
    </PosPage>
  );
}
