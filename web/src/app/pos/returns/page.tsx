"use client";
// =====================================================================
// /pos/returns — คืน / เปลี่ยนสินค้า แบบ 3 ขั้น (แตะน้อย · จอแท็บเล็ต/มือถือ)
//   ① หาบิล    : สแกน QR ใบเสร็จ / เลขบิล / เบอร์โทร / สแกน SN ที่ขายไป → เจอบิลที่ขาย SN นั้น
//   ② เลือกของ : แตะรายการ · สแกน SN เพื่อเลือกชิ้นที่คืนจริง · สภาพ (ขายต่อได้/ชำรุด/ไม่ครบกล่อง) + รูป · เหตุผล
//   ③ เลือกผล  : คืนเงิน / เปลี่ยนสินค้า (ค้น/สแกนของใหม่ · ตรวจขายได้ทันที · ส่วนต่างเก็บเพิ่ม/ทอน · ทางลัด "ตัวใหม่รุ่นเดิม") / เคลม
//   → สรุปก่อนยืนยัน → สถานะชัด (อนุมัติแล้ว / รออนุมัติ) + ขั้นต่อไป
//   โหมดจริง: เซิร์ฟเวอร์คิดยอดและตัดสินทั้งหมด (0062/0074/0156) · เปลี่ยนสินค้า = ใบคืน + บิลใหม่ที่หน้าขาย ใช้ "เครดิตจากการคืน"
//   คำขอค้างส่งซ้ำได้ด้วยรหัสเดิม (client_uuid) — เน็ตหลุดระหว่างส่งไม่เกิดรายการซ้ำ
// =====================================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "nanoid";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import {
  RotateCcw, Search, Check, Plus, Minus, Trash2, ArrowRight, ArrowLeft, RefreshCcw, Wallet, X, Receipt, ScanLine, ShieldCheck, Hourglass,
  AlertTriangle, CheckSquare, UserRound, Camera, Gift, Package, Wrench, CircleCheck, Clock, Send, ClipboardList, Copy, ShoppingCart, Banknote,
} from "lucide-react";
import { useCatalogProducts } from "@/lib/hooks/use-catalog-products";
import { IntegrationNotice } from "@/components/pos/integration-notice";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { findOrderForReturn, createReturn, listReturns, listOrders, listEmployees } from "@/lib/data/repo";
import { uuidv4 } from "@/lib/uuid";
import { useCart } from "@/lib/store/cart";
import { useExchange, type ExchangeCtx } from "@/lib/store/exchange";
import { priceOf } from "@/lib/pricing/price-book";
import type { Order, PaymentMethod, Product, ReturnDoc, ReturnType } from "@/lib/types";
import { Button, Card, Input, Badge, EmptyState, Drawer, DetailRow } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { formatTHB, round2 } from "@/lib/money";
import { can, needsApproval } from "@/lib/permissions";
import { ApprovalModal, type ApprovalRequestInput } from "@/components/pos/approval-modal";
import { isLiveMode } from "@/lib/supabase/client";
import { OrderTraceButton } from "@/components/order-trace";
import { PosGrid, type GridCol } from "@/components/pos/holds-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { SnChips } from "@/components/sn-chips";

// ---------------------------------------------------------------------
type Cond = "sellable" | "defective" | "opened_box";
type ExLine = { seq: number; from_order_item_id: string | null; from_sku: string | null; from_name: string | null; from_serial: string | null; from_amount: number;
  to_product_id: string | null; to_sku: string | null; to_name: string | null; to_serial: string | null; to_unit_price: number; to_amount: number; qty: number;
  sold_serial: string | null; sold_amount: number | null; price_diff: number };
type ServerReturn = {
  id: string; return_no: string; kind: "return" | "void"; type: ReturnType; status: "pending_approval" | "approved" | "rejected" | "completed" | "cancelled";
  reason_code: string | null; reason_note: string | null; refund_method: string | null; refund_amount: number; created_at: string; requested_by: string | null;
  ow_linked: boolean; jst_state: "not_needed" | "pending" | "done"; points_reversed: number; decided_note: string | null;
  exchange_state: "none" | "awaiting_sale" | "sold" | "refunded" | "cancelled"; exchange_planned_total: number; exchange_credit: number; exchange_collect: number; exchange_refund: number;
  purchase_days: number | null; over_window: boolean; over_window_limit: number | null; over_window_reason: string | null; needs_approval: boolean; paperwork_state: "none" | "pending" | "done"; oa_no: string | null; ext_cn_no: string | null;
  orders: { order_no: string; client_uuid: string; customer_id: string | null; customer_name: string | null; customer_phone: string | null; created_at: string; sale_occurred_at: string | null } | null;
  new_order: { order_no: string; client_uuid: string } | null;
  return_items: { order_item_id: string; sku: string; name: string; qty: number; line_total: number; condition: string; serials: string[] }[];
  return_exchange_lines: ExLine[];
};
type Meta = Record<string, { pending: number; returnedSerials: string[] }>;
/** นโยบายรับคืนที่มีผลกับบรรทัด (0157 pos_return_policy_for) */
type Pol = { refund_days: number; exchange_days: number; claim_days: number; over_window: "block" | "approval"; approve_refund: boolean; approve_exchange: boolean; approve_claim: boolean; note: string | null; category_override?: boolean };
type BillPolicy = { purchased_at: string; days: number; items: Record<string, Pol> };
type Sel = Record<string, { qty: number; serials: string[]; condition: Cond; photos: File[] }>;
type Repl = { key: string; product_id: string; sku: string; name: string; image: string | null; unit_price: number; qty: number; track_serial: boolean;
  serial: string | null; fromItemId: string | null; fromSerial: string | null; check?: { ok: boolean; message: string | null } };
type Outcome = "refund" | "exchange" | "claim";
type Done = { returnId: string | null; returnNo: string; status: "completed" | "pending_approval"; outcome: Outcome; refund: number; method: string | null;
  owLinked: boolean; exchange: ExchangeCtx | null; photos: "none" | "ok" | "failed"; orderNo: string };

const REASONS = [
  { code: "defective", th: "สินค้าชำรุด/เสีย", en: "Defective", zh: "损坏" },
  { code: "wrong_item", th: "ได้ผิดรุ่น/ผิดสี", en: "Wrong item", zh: "错货" },
  { code: "customer_change", th: "ลูกค้าเปลี่ยนใจ", en: "Changed mind", zh: "改主意" },
  { code: "warranty", th: "เคลมประกัน", en: "Warranty", zh: "保修" },
  { code: "price_error", th: "คิดราคาผิด", en: "Price error", zh: "价格错误" },
  { code: "missing_parts", th: "อุปกรณ์ไม่ครบ", en: "Missing parts", zh: "缺件" },
];
const LIVE_REFUND: PaymentMethod[] = ["bank_transfer", "qr_promptpay", "credit_card", "cash"];
const DAY = 86400000;
const OUTBOX = "shdpos.return.outbox";
const up = (s: string) => s.trim().toUpperCase();

/** บิลจากระบบกลาง (pos_lookup_order) → Order ของเครื่อง + ข้อมูลคืนค้าง */
function toBill(d: Record<string, unknown>): { order: Order; meta: Meta } {
  const meta: Meta = {};
  const items = ((d.items as Record<string, unknown>[]) ?? []).map((it) => {
    meta[String(it.id)] = { pending: Number(it.pending_qty ?? 0), returnedSerials: ((it.returned_serials as string[]) ?? []).map(up) };
    return {
      id: String(it.id), product_id: (it.product_id as string) ?? null, sku: String(it.sku ?? ""), name: String(it.name ?? ""), kind: "goods",
      qty: Number(it.qty ?? 0), unit_price: Number(it.unit_price ?? 0), discount_amount: 0, line_total: Number(it.line_total ?? 0), unit_cost: 0, cost_total: 0, gross_profit: 0,
      serials: (it.serials as string[]) ?? [], returned_qty: Number(it.returned_qty ?? 0), is_gift: !!it.is_gift,
    };
  }) as Order["items"];
  return {
    meta,
    order: {
      id: String(d.id), order_no: String(d.order_no), client_uuid: (d.client_uuid as string) ?? null, branch_id: String(d.branch_id), status: (d.status as Order["status"]) ?? "completed",
      channel: (d.channel as Order["channel"]) ?? "offline", subtotal: Number(d.subtotal ?? 0), discount_total: Number(d.discount_total ?? 0), vat_amount: 0,
      grand_total: Number(d.grand_total ?? 0), paid_total: Number(d.grand_total ?? 0), change_amount: 0, cost_total: 0, gross_profit: 0, items, payments: [],
      customer_id: (d.customer_id as string) ?? null, customer_name: (d.customer_name as string) ?? null, customer_phone: (d.customer_phone as string) ?? null,
      created_at: String(d.created_at), cashier_id: "", terminal_id: null, shift_id: null, salesperson_id: null, is_offline_origin: false,
    } as unknown as Order,
  };
}

export default function ReturnsPage() {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const toast = useToast();
  const router = useRouter();
  const cart = useCart();
  const startExchange = useExchange((s) => s.start);
  const { employee, branchId, shift } = useSession();
  const live = isLiveMode();
  const dateLocale = locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-US";
  const reasonLabel = (code: string | null) => { if (!code) return "—"; if (code === "void") return L("ยกเลิกบิล", "Void", "作废"); const r = REASONS.find((x) => x.code === code); return r ? L(r.th, r.en, r.zh) : code; };
  const condLabel = (c: string) => c === "sellable" ? L("ขายต่อได้", "Resellable", "可再售") : c === "opened_box" ? L("ไม่ครบกล่อง", "Incomplete box", "包装不全") : L("ชำรุด", "Defective", "损坏");
  const methodLabel = (m: string | null) => (m ? (t.payment as unknown as Record<string, string>)[m] ?? m : "—");

  // ---- ข้อมูล ----
  const [srv, setSrv] = useState<{ items: ServerReturn[]; can_approve: boolean } | null>(null);
  const [history, setHistory] = useState<ReturnDoc[]>([]);
  const [orders30, setOrders30] = useState<Order[]>([]);
  const [products] = useCatalogProducts();
  const [names, setNames] = useState<Record<string, string>>({});
  // ---- วิซาร์ด ----
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [needle, setNeedle] = useState("");
  const [looking, setLooking] = useState(false);
  const [cands, setCands] = useState<{ order: Order; meta: Meta }[] | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [meta, setMeta] = useState<Meta>({});
  const [sel, setSel] = useState<Sel>({});
  const [snScan, setSnScan] = useState("");
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("bank_transfer");
  const [repl, setRepl] = useState<Repl[]>([]);
  const [rq, setRq] = useState("");
  const [rqBusy, setRqBusy] = useState(false);
  const [expect, setExpect] = useState<{ itemId: string; serial: string | null; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [outbox, setOutbox] = useState<{ payload: Record<string, unknown>; at: string } | null>(null);
  const [approvalReq, setApprovalReq] = useState<ApprovalRequestInput | null>(null);
  const [detail, setDetail] = useState<ServerReturn | null>(null);
  const autoOpened = useRef(false);
  const findRef = useRef<HTMLInputElement>(null);
  const snRef = useRef<HTMLInputElement>(null);
  const rqRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const photoFor = useRef<string | null>(null);
  // เลย์เอาต์: ≥1280 สองฝั่ง (สรุปติดขวา) · เล็กกว่า = แถบล่าง + แผ่นสรุปเลื่อนขึ้น
  const [wide, setWide] = useState(false);
  const [sheet, setSheet] = useState(false);
  useEffect(() => { const m = window.matchMedia("(min-width: 1280px)"); const f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  // ตารางประวัติ: ตัวกรองชิป + ค้นหา
  const [policy, setPolicy] = useState<BillPolicy | null>(null);
  const [overReason, setOverReason] = useState("");
  const [hType, setHType] = useState(""), [hStatus, setHStatus] = useState(""), [hReason, setHReason] = useState(""), [hMethod, setHMethod] = useState(""), [hq, setHq] = useState("");

  useEffect(() => {
    void listEmployees().then((list) => { const m: Record<string, string> = {}; for (const e of list) m[e.id] = e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" "); setNames(m); }).catch(() => {});
    try { const o = JSON.parse(localStorage.getItem(OUTBOX) || "null"); if (o?.payload) setOutbox(o); } catch { /* */ }
  }, []);
  async function loadServer() {
    if (!live || !branchId) return;
    try { const r = await fetch(`/api/pos/returns?branch_id=${branchId}`, { cache: "no-store" }); const j = await r.json(); if (r.ok) setSrv(j); } catch { /* ออฟไลน์ */ }
  }
  async function loadAll() {
    void loadServer();
    if (!branchId) return;
    const from = new Date(); from.setDate(from.getDate() - 30);
    const [r, o] = await Promise.all([listReturns([branchId]), listOrders({ branchIds: [branchId], from })]);
    setHistory(r); setOrders30(o);
  }
  useEffect(() => { void loadAll(); /* eslint-disable-next-line */ }, [branchId]);

  // ---- ① หาบิล ----
  function reset() {
    setStep(1); setOrder(null); setMeta({}); setSel({}); setPolicy(null); setOverReason(""); setReason(null); setNote(""); setOutcome(null); setRepl([]); setRq(""); setExpect(null); setCands(null); setNeedle(""); setDone(null);
    setTimeout(() => findRef.current?.focus(), 50);
  }
  function pick(b: { order: Order; meta: Meta }, scannedSn?: string) {
    // เจอบิลจากการสแกน SN → เลือกชิ้นนั้นให้เลย (ถ้ายังคืนได้)
    const initial: Sel = {};
    if (scannedSn) {
      const it = b.order.items.find((x) => x.serials.some((sn) => up(sn) === up(scannedSn)));
      const real = it?.serials.find((sn) => up(sn) === up(scannedSn));
      if (it && real && !(b.meta[it.id]?.returnedSerials ?? []).includes(up(real)) && it.qty - (it.returned_qty ?? 0) - (b.meta[it.id]?.pending ?? 0) > 0)
        initial[it.id] = { qty: 1, serials: [real], condition: "sellable", photos: [] };
    }
    setOrder(b.order); setMeta(b.meta); setSel(initial); setRepl([]); setPolicy(null); setOverReason("");
    if (live && /^[0-9a-f-]{36}$/i.test(b.order.id)) void fetch(`/api/pos/returns?branch_id=${branchId}&policy_order=${b.order.id}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setPolicy(j)).catch(() => {}); setOutcome(null); setReason(null); setNote(""); setCands(null); setStep(2);
    const pay = b.order.payments?.[0]?.method;
    setMethod(pay && LIVE_REFUND.includes(pay) ? pay : "bank_transfer");
    setTimeout(() => snRef.current?.focus(), 80);
  }
  const norm = (s: string) => s.trim().toLowerCase();
  const digits = (s: string) => s.replace(/\D/g, "");
  function localMatch(o: Order, q: string) {
    const n = norm(q), d = digits(q);
    return norm(o.order_no).includes(n) || (!!o.server_order_no && norm(o.server_order_no).includes(n)) || (d.length >= 4 && !!o.customer_phone && digits(o.customer_phone).includes(d))
      || (!!o.customer_name && norm(o.customer_name).includes(n)) || o.items.some((it) => it.serials?.some((sn) => norm(sn) === n));
  }
  async function lookup(raw: string) {
    const q = raw.trim();
    if (!q) return;
    setLooking(true); setCands(null);
    try {
      if (live && branchId && (typeof navigator === "undefined" || navigator.onLine)) {
        const r = await fetch(`/api/pos/returns?branch_id=${branchId}&find=${encodeURIComponent(q)}`, { cache: "no-store" });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.bills?.length) {
          const bills = (j.bills as Record<string, unknown>[]).map(toBill);
          if (bills.length === 1) { pick(bills[0], j.matched === "sn" ? q : undefined); if (j.matched === "sn") toast.push({ tone: "ok", title: L(`เจอบิลที่ขาย SN ${q}`, `Found the bill that sold SN ${q}`, `找到售出 SN ${q} 的单据`), body: bills[0].order.order_no }); }
          else setCands(bills);
          return;
        }
      }
      const local = orders30.filter((o) => localMatch(o, q));
      if (local.length === 1) { pick({ order: local[0], meta: {} }); return; }
      if (local.length > 1) { setCands(local.map((o) => ({ order: o, meta: {} }))); return; }
      const o = await findOrderForReturn(q);
      if (o) pick({ order: o, meta: {} });
      else toast.push({ tone: "warn", title: L("ไม่พบบิล", "Bill not found", "未找到单据"), body: L(`"${q}" — ลองเลขบิลเต็ม เบอร์โทร 10 หลัก หรือสแกน SN ของสินค้า`, `"${q}" — try the full bill no., a 10-digit phone, or scan the item SN`, `"${q}" — 请尝试完整单号、10位电话或扫描商品SN`) });
    } catch (e) { toast.push({ tone: "danger", title: L("ค้นหาไม่สำเร็จ", "Lookup failed", "查找失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setLooking(false); }
  }
  // บิลในเครื่อง (โหมดจริง) → ดึงจากระบบกลางเพื่อยอดคืนแล้ว/รออนุมัติล่าสุด
  function pickLocal(o: Order) { if (live) void lookup(o.order_no); else pick({ order: o, meta: {} }); }
  useEffect(() => {
    if (autoOpened.current || !employee) return;
    const param = new URLSearchParams(window.location.search).get("order");
    if (!param) return;
    autoOpened.current = true; setNeedle(param); void lookup(param);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee, branchId]);

  // ---- ② เลือกของ ----
  const returnedOf = (it: Order["items"][number]) => it.returned_qty ?? 0;
  const remainOf = (it: Order["items"][number]) => Math.max(0, it.qty - returnedOf(it) - (meta[it.id]?.pending ?? 0));
  const freeSerials = (it: Order["items"][number]) => it.serials.filter((s) => !(meta[it.id]?.returnedSerials ?? []).includes(up(s)));
  const billRatio = useMemo(() => {
    if (!order) return 1;
    const lines = order.items.filter((i) => !i.is_gift).reduce((s, i) => s + i.line_total, 0);
    return lines > 0 ? order.grand_total / lines : 1;
  }, [order]);
  const valueOf = (it: Order["items"][number], qty: number) => (it.is_gift ? 0 : round2((it.line_total / (it.qty || 1)) * qty * billRatio));
  const selItems = order ? order.items.filter((it) => sel[it.id]) : [];
  const returnValue = round2(selItems.reduce((s, it) => s + valueOf(it, sel[it.id].qty), 0));
  const selUnits = selItems.reduce((s, it) => s + sel[it.id].qty, 0);
  const snMissing = selItems.some((it) => it.serials.length > 0 && sel[it.id].serials.length !== sel[it.id].qty && sel[it.id].qty < remainOf(it));

  function toggle(it: Order["items"][number]) {
    const r = remainOf(it); if (!r) return;
    setSel((s) => {
      const n = { ...s };
      if (n[it.id]) delete n[it.id];
      else { const fs = freeSerials(it); n[it.id] = { qty: fs.length && fs.length <= r ? (fs.length === 1 ? 1 : r) : r, serials: fs.length === 1 && r >= 1 ? [fs[0]] : fs.length && fs.length === r ? fs.slice() : [], condition: "sellable", photos: [] }; }
      return n;
    });
  }
  function selectAll() {
    if (!order) return;
    setSel((s) => { const n = { ...s }; for (const it of order.items) { const r = remainOf(it); if (r > 0 && !n[it.id]) { const fs = freeSerials(it); n[it.id] = { qty: r, serials: fs.length === r ? fs.slice() : [], condition: "sellable", photos: [] }; } } return n; });
  }
  function setQty(it: Order["items"][number], q: number) {
    const v = Math.max(1, Math.min(q, remainOf(it)));
    setSel((s) => ({ ...s, [it.id]: { ...s[it.id], qty: v, serials: s[it.id].serials.slice(0, v) } }));
  }
  function toggleSerial(it: Order["items"][number], sn: string) {
    setSel((s) => {
      const cur = s[it.id] ?? { qty: 0, serials: [], condition: "sellable" as Cond, photos: [] };
      const on = cur.serials.includes(sn);
      const serials = on ? cur.serials.filter((x) => x !== sn) : [...cur.serials, sn];
      if (!serials.length) { const n = { ...s }; delete n[it.id]; return n; }
      return { ...s, [it.id]: { ...cur, serials, qty: serials.length } };
    });
  }
  function scanReturnSn(raw: string) {
    const sn = up(raw); if (!sn || !order) return;
    const it = order.items.find((x) => x.serials.some((s) => up(s) === sn));
    if (!it) { toast.push({ tone: "danger", title: L(`SN ${sn} ไม่ได้อยู่ในบิลนี้`, `SN ${sn} is not on this bill`, `SN ${sn} 不在此单据`), body: L("ตรวจว่าเป็นบิลที่ถูกต้อง หรือกลับไปขั้น ① สแกน SN เพื่อหาบิลที่ขายตัวนี้", "Check the bill, or go back to step ① and scan the SN to find its bill", "请核对单据，或返回第①步扫描SN查找") }); return; }
    const real = it.serials.find((s) => up(s) === sn)!;
    if (!freeSerials(it).includes(real)) { toast.push({ tone: "warn", title: L(`SN ${sn} คืนไปแล้ว/อยู่ในคำขออื่น`, `SN ${sn} already returned / in another request`, `SN ${sn} 已退或在其他申请中`) }); return; }
    if (sel[it.id]?.serials.includes(real)) { toast.push({ tone: "info", title: L(`เลือก SN ${sn} ไว้แล้ว`, `SN ${sn} already selected`, `已选 SN ${sn}`) }); return; }
    toggleSerial(it, real);
    toast.push({ tone: "ok", title: L(`เลือกคืน: ${it.name}`, `Returning: ${it.name}`, `退货：${it.name}`), body: `SN ${real}` });
  }
  function addPhotos(files: FileList | null) {
    const id = photoFor.current; if (!id || !files?.length) return;
    const list = Array.from(files).slice(0, 6);
    setSel((s) => (s[id] ? { ...s, [id]: { ...s[id], photos: [...s[id].photos, ...list].slice(0, 6) } } : s));
  }

  // ---- ③ เปลี่ยนสินค้า: ของใหม่ ----
  const replTotal = round2(repl.reduce((s, r) => s + r.qty * r.unit_price, 0));
  const diff = round2(replTotal - returnValue); // + เก็บเพิ่ม · − ทอน
  const prodById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const rqResults = useMemo(() => {
    const q = norm(rq); if (q.length < 2) return [] as Product[];
    return products.filter((p) => p.is_active && (norm(p.sku).includes(q) || norm(p.name_th).includes(q) || (p.name_en && norm(p.name_en).includes(q)) || p.barcodes?.some((b) => b === rq.trim()))).slice(0, 8);
  }, [rq, products]);
  function pairFor(productId: string): { fromItemId: string | null; fromSerial: string | null } {
    if (expect) return { fromItemId: expect.itemId, fromSerial: expect.serial };
    // คืนชิ้นเดียว → จับคู่อัตโนมัติ · รุ่นเดียวกันที่ยังไม่จับคู่ → จับคู่
    const same = selItems.find((it) => it.product_id === productId && !repl.some((r) => r.fromItemId === it.id));
    if (same) return { fromItemId: same.id, fromSerial: sel[same.id].serials.find((s) => !repl.some((r) => r.fromSerial === s)) ?? null };
    if (selItems.length === 1 && !repl.length) return { fromItemId: selItems[0].id, fromSerial: sel[selItems[0].id].serials[0] ?? null };
    return { fromItemId: null, fromSerial: null };
  }
  function addRepl(p: { id: string; sku: string; name: string; image: string | null; price: number; track_serial: boolean }, serial: string | null, check?: Repl["check"]) {
    if (serial && repl.some((r) => r.serial && up(r.serial) === up(serial))) { toast.push({ tone: "warn", title: L(`สแกน SN ${serial} ไปแล้ว`, `SN ${serial} already added`, `已添加 SN ${serial}`) }); return; }
    const pair = pairFor(p.id);
    setRepl((l) => {
      // สินค้าไม่มี SN รุ่นเดิมที่เพิ่มแล้ว → เพิ่มจำนวน
      const ex = !p.track_serial && !serial ? l.find((r) => r.product_id === p.id && !r.serial && r.fromItemId === pair.fromItemId) : undefined;
      if (ex) return l.map((r) => (r === ex ? { ...r, qty: r.qty + 1, check: undefined } : r));
      return [...l, { key: nanoid(), product_id: p.id, sku: p.sku, name: p.name, image: p.image, unit_price: p.price, qty: 1, track_serial: p.track_serial, serial, ...pair, check }];
    });
    setRq(""); setExpect(null);
  }
  async function scanReplacement(raw: string) {
    const code = raw.trim(); if (!code) return;
    const local = products.find((p) => p.is_active && (p.barcodes?.includes(code) || norm(p.sku) === norm(code)));
    if (local && !live) { addRepl({ id: local.id, sku: local.sku, name: local.name_th, image: local.image_url ?? null, price: priceOf(local), track_serial: local.track_serial }, null); return; }
    if (!live || !branchId) { if (rqResults.length === 1) { const p = rqResults[0]; addRepl({ id: p.id, sku: p.sku, name: p.name_th, image: p.image_url ?? null, price: priceOf(p), track_serial: p.track_serial }, null); } return; }
    setRqBusy(true);
    try {
      const r = await fetch(`/api/pos/returns?branch_id=${branchId}&replacement=${encodeURIComponent(code)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (!j.found) {
        if (rqResults.length === 1) { const p = rqResults[0]; addRepl({ id: p.id, sku: p.sku, name: p.name_th, image: p.image_url ?? null, price: priceOf(p), track_serial: p.track_serial }, null); return; }
        toast.push({ tone: "warn", title: L(`ไม่พบสินค้า/SN "${code}"`, `No product/SN "${code}"`, `未找到 "${code}"`), body: L("พิมพ์ชื่อหรือ SKU แล้วแตะจากรายการ", "Type a name or SKU and tap from the list", "输入名称或SKU后从列表选择") });
        return;
      }
      if (!j.ok) { toast.push({ tone: "danger", title: L(`${j.product.sku}${j.serial ? ` SN ${j.serial}` : ""} ยังเปลี่ยนให้ไม่ได้`, `${j.product.sku} can't be given`, `${j.product.sku} 无法换出`), body: j.message ?? j.code }); return; }
      if (expect && prodById.get(j.product.id)?.id !== order?.items.find((i) => i.id === expect.itemId)?.product_id)
        toast.push({ tone: "warn", title: L("คนละรุ่นกับของเดิม — เพิ่มให้แล้ว ตรวจราคาส่วนต่าง", "Different model from the original — added; check the difference", "与原商品型号不同 — 已添加，请核对差价") });
      const lp = prodById.get(j.product.id);
      addRepl({ id: j.product.id, sku: j.product.sku, name: j.product.name, image: j.product.image_url ?? null, price: lp ? priceOf(lp) : Number(j.product.price), track_serial: j.product.track_serial }, j.serial, { ok: true, message: null });
      toast.push({ tone: "ok", title: L(`เพิ่มของใหม่: ${j.product.sku}`, `Added: ${j.product.sku}`, `已添加：${j.product.sku}`), body: j.serial ? `SN ${j.serial}` : undefined });
    } catch (e) { toast.push({ tone: "danger", title: L("สแกนของใหม่ไม่สำเร็จ", "Scan failed", "扫描失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setRqBusy(false); }
  }
  function sameModel(it: Order["items"][number], serial: string | null) {
    const p = it.product_id ? prodById.get(it.product_id) : undefined;
    if (!p) { toast.push({ tone: "warn", title: L("ไม่พบสินค้านี้ในแคตตาล็อกเครื่อง", "Product not in this device's catalog", "本机目录无此商品") }); return; }
    if (!p.track_serial) { setExpect(null); addRepl({ id: p.id, sku: p.sku, name: p.name_th, image: p.image_url ?? null, price: priceOf(p), track_serial: false }, null); return; }
    setExpect({ itemId: it.id, serial, name: p.name_th });
    setTimeout(() => rqRef.current?.focus(), 50);
  }
  // ตรวจของใหม่กับระบบกลาง (สต๊อก/ระงับขาย/SN) ทุกครั้งที่รายการเปลี่ยน
  const replSig = repl.map((r) => `${r.product_id}:${r.qty}:${r.serial ?? ""}`).join("|");
  useEffect(() => {
    if (!live || !branchId || !repl.length) return;
    const tmr = setTimeout(async () => {
      try {
        const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", branch_id: branchId, lines: repl.map((x) => ({ to_product_id: x.product_id, to_serial: x.serial, qty: x.qty })) }) });
        const j = await r.json(); if (!r.ok) return;
        const res = j.results as { ok: boolean; message: string | null }[];
        setRepl((l) => (l.map((x) => `${x.product_id}:${x.qty}:${x.serial ?? ""}`).join("|") === replSig ? l.map((x, i) => ({ ...x, check: res[i] ? { ok: res[i].ok, message: res[i].message } : x.check })) : l));
      } catch { /* ออฟไลน์ — ตรวจอีกทีตอนส่ง */ }
    }, 350);
    return () => clearTimeout(tmr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replSig, live, branchId]);

  // ---- ยืนยัน ----
  // ---- นโยบายรับคืนรายแบรนด์ (0157): อายุบิล + กรอบเวลา/ต้องอนุมัติ ต่อการกระทำ (คิดจากชิ้นที่เลือก หรือทั้งบิลถ้ายังไม่เลือก) ----
  const polItems = order ? (selItems.length ? selItems : order.items.filter((i) => !i.is_gift)) : [];
  const pd = policy?.days ?? (order ? Math.max(0, Math.floor((Date.now() - Date.parse(order.created_at)) / DAY)) : 0);
  type Win = { limit: number | null; over: boolean; blocked: boolean; approve: boolean; deadline: Date | null };
  const winOf = (o: Outcome): Win => {
    if (!policy || !order) return { limit: null, over: false, blocked: false, approve: o === "refund", deadline: null };
    let limit: number | null = null, blocked = false, approve = false;
    for (const it of polItems) {
      const p = policy.items[it.id]; if (!p) continue;
      const d = o === "exchange" ? p.exchange_days : o === "claim" ? p.claim_days : p.refund_days;
      limit = limit === null ? d : Math.min(limit, d);
      if (pd > d && p.over_window === "block") blocked = true;
      if (o === "exchange" ? p.approve_exchange : o === "claim" ? p.approve_claim : p.approve_refund) approve = true;
    }
    return { limit, over: limit !== null && pd > limit, blocked, approve, deadline: limit === null ? null : new Date(Date.parse(policy.purchased_at) + limit * DAY) };
  };
  const wins: Record<Outcome, Win> = { refund: winOf("refund"), exchange: winOf("exchange"), claim: winOf("claim") };
  const curWin = outcome ? wins[outcome] : null;
  const polNote = policy && polItems.length ? policy.items[polItems[0].id]?.note ?? null : null;
  // ต้องรออนุมัติไหม: โหมดจริง = ไม่มีสิทธิ์อนุมัติ และ (นโยบายกำหนดให้อนุมัติ หรือเกินกำหนด) · ไม่รู้นโยบาย = ถือว่าต้อง
  const willRequest = live ? (srv ? !srv.can_approve && (curWin && policy ? curWin.approve || curWin.over : true) : null) : employee ? needsApproval(employee, "return.create") || !can(employee, "return.create") : null;
  const replBad = repl.some((r) => r.check && !r.check.ok);
  const canSubmit = !!order && selItems.length > 0 && !snMissing && !!reason && !!outcome && (outcome !== "exchange" || (repl.length > 0 && !replBad && repl.every((r) => r.qty > 0)))
    && !curWin?.blocked && (!curWin?.over || overReason.trim().length >= 3);
  const exNeedsMethod = outcome === "exchange" && diff < 0;
  function buildPayload() {
    if (!order) return null;
    const ids = selItems.map((it) => it.id);
    const items = selItems.map((it) => {
      const idx = order.items.findIndex((i) => i.id === it.id);
      return /^[0-9a-f-]{36}$/i.test(it.id)
        ? { order_item_id: it.id, qty: sel[it.id].qty, condition: sel[it.id].condition, serials: sel[it.id].serials }
        : { sku: it.sku, occurrence: order.items.slice(0, idx).filter((x) => x.sku === it.sku).length, qty: sel[it.id].qty, condition: sel[it.id].condition, serials: sel[it.id].serials };
    });
    return {
      client_uuid: uuidv4(), order_client_uuid: order.client_uuid, kind: "return", type: outcome, reason_code: reason, reason_note: note.trim() || null, shift_id: shift?.id ?? null,
      refund_method: outcome === "claim" ? null : outcome === "exchange" ? (diff < 0 ? method : null) : method,
      over_window_reason: curWin?.over ? overReason.trim() : null,
      items,
      ...(outcome === "exchange" ? { exchange: { lines: repl.map((r) => ({ from_item: r.fromItemId ? ids.indexOf(r.fromItemId) : null, from_serial: r.fromSerial, to_product_id: r.product_id, to_serial: r.serial, qty: r.qty, to_unit_price: r.unit_price })) } } : {}),
    } as Record<string, unknown>;
  }
  async function send(payload: Record<string, unknown>) {
    if (!order) return;
    try { localStorage.setItem(OUTBOX, JSON.stringify({ payload, at: new Date().toISOString(), order_no: order.order_no })); } catch { /* */ }
    setOutbox({ payload, at: new Date().toISOString() });
    const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", payload }) });
    const j = await r.json().catch(() => ({ error: L("เครือข่ายขัดข้อง", "Network error", "网络错误") }));
    if (!r.ok) { if (r.status < 500) { try { localStorage.removeItem(OUTBOX); } catch { /* */ } setOutbox(null); } throw Error(j.error); }
    try { localStorage.removeItem(OUTBOX); } catch { /* */ }
    setOutbox(null);
    return j as { return_id: string; return_no?: string; status: string; refund_amount: number; approved_now?: boolean; ow_linked?: boolean };
  }
  async function uploadPhotos(returnId: string) {
    const withPhotos = selItems.filter((it) => sel[it.id].photos.length);
    if (!withPhotos.length) return "none" as const;
    try {
      for (const it of withPhotos) {
        const fd = new FormData(); fd.set("return_id", returnId); if (/^[0-9a-f-]{36}$/i.test(it.id)) fd.set("order_item_id", it.id);
        for (const f of sel[it.id].photos) fd.append("file", f);
        const r = await fetch("/api/pos/returns/photos", { method: "POST", body: fd }); if (!r.ok) throw Error();
      }
      return "ok" as const;
    } catch { return "failed" as const; }
  }
  async function submit() {
    if (!order || !employee || !outcome) return;
    if (!live) { if (willRequest) { setApprovalReq({ kind: "return", minRole: "supervisor", branchId: order.branch_id, requestedBy: employee.id, amount: returnValue, reason: `${t.returns.title} ${order.order_no}`, payload: { order_no: order.order_no, type: outcome } }); return; } void submitLocal(); return; }
    if (!order.client_uuid) { toast.push({ tone: "warn", title: L("บิลนี้ยังไม่อยู่ในระบบกลาง — คืนไม่ได้จนกว่าจะซิงก์", "Bill not synced yet", "单据未同步") }); return; }
    const payload = buildPayload(); if (!payload) return;
    setBusy(true);
    try {
      const j = await send(payload);
      if (!j) return;
      const status = j.status === "completed" || j.approved_now ? "completed" : "pending_approval";
      const photos = await uploadPhotos(j.return_id);
      const exCtx: ExchangeCtx | null = outcome === "exchange" ? {
        returnId: j.return_id, returnNo: j.return_no ?? "", orderNo: order.order_no, branchId: order.branch_id, credit: Number(j.refund_amount), refundMethod: (payload.refund_method as string) ?? null,
        lines: repl.map((r) => ({ product_id: r.product_id, sku: r.sku, name: r.name, qty: r.qty, unit_price: r.unit_price, serial: r.serial })),
        customer: order.customer_name || order.customer_phone ? { id: order.customer_id ?? null, name: order.customer_name ?? "", phone: order.customer_phone ?? "" } : null, at: new Date().toISOString(),
      } : null;
      setDone({ returnId: j.return_id, returnNo: j.return_no ?? "", status, outcome, refund: Number(j.refund_amount), method: (payload.refund_method as string) ?? null, owLinked: !!j.ow_linked, exchange: exCtx, photos, orderNo: order.order_no });
      void loadAll();
    } catch (e) { toast.push({ tone: "danger", title: L("ส่งรายการไม่สำเร็จ", "Could not submit", "提交失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  async function retryOutbox() {
    if (!outbox) return;
    setBusy(true);
    try {
      const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", payload: outbox.payload }) });
      const j = await r.json();
      if (!r.ok && r.status >= 500) throw Error(j.error);
      try { localStorage.removeItem(OUTBOX); } catch { /* */ }
      setOutbox(null);
      if (r.ok) toast.push({ tone: "ok", title: L(`ส่งคำขอค้างแล้ว ${j.return_no ?? ""}`, `Pending request sent ${j.return_no ?? ""}`, "已发送"), body: j.replay ? L("รายการนี้ถึงระบบกลางแล้วก่อนหน้า (ไม่สร้างซ้ำ)", "It had already reached the server (no duplicate)", "已存在，未重复") : undefined });
      else toast.push({ tone: "warn", title: L("คำขอค้างถูกปฏิเสธ", "Pending request rejected", "被拒绝"), body: j.error });
      void loadAll();
    } catch (e) { toast.push({ tone: "danger", title: L("ยังส่งไม่ได้ — ลองอีกครั้งเมื่อเน็ตกลับมา", "Still offline — retry later", "仍无法发送"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }
  async function submitLocal(approvedBy?: string) {
    if (!order || !employee || !outcome) return;
    setBusy(true);
    try {
      const rno = `RT-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${nanoid(4).toUpperCase()}`;
      await createReturn({
        id: uuidv4(), client_uuid: uuidv4(), return_no: rno, order_id: order.id, order_no: order.order_no, order_client_uuid: order.client_uuid ?? null, branch_id: order.branch_id,
        type: outcome, status: "completed", reason_code: reason, reason_note: note + (outcome === "exchange" ? ` | ${L("เปลี่ยนเป็น", "Exchange to", "换为")}: ${repl.map((r) => `${r.sku}×${r.qty}${r.serial ? ` SN ${r.serial}` : ""}`).join(", ")}` : ""),
        refund_method: outcome === "refund" ? method : outcome === "exchange" && diff < 0 ? method : null,
        refund_amount: outcome === "refund" ? returnValue : outcome === "exchange" && diff < 0 ? -diff : 0,
        items: selItems.map((it) => ({ sku: it.sku, name: it.name, qty: sel[it.id].qty, unit_price: it.unit_price, line_total: valueOf(it, sel[it.id].qty), condition: sel[it.id].condition })),
        requested_by: employee.id, approved_by: approvedBy ?? employee.id, created_at: new Date().toISOString(),
      }, employee.id);
      setDone({ returnId: null, returnNo: rno, status: "completed", outcome, refund: outcome === "refund" ? returnValue : Math.max(-diff, 0), method, owLinked: false, photos: "none", orderNo: order.order_no,
        exchange: outcome === "exchange" ? { returnId: "", returnNo: rno, orderNo: order.order_no, branchId: order.branch_id, credit: 0, refundMethod: null, lines: repl.map((r) => ({ product_id: r.product_id, sku: r.sku, name: r.name, qty: r.qty, unit_price: r.unit_price, serial: r.serial })), customer: order.customer_name ? { id: order.customer_id ?? null, name: order.customer_name, phone: order.customer_phone ?? "" } : null, at: new Date().toISOString() } : null });
      void loadAll();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Operation failed", "操作失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  // ---- ขายของใหม่ที่หน้าขาย (ตะกร้าเตรียมให้ + เครดิตจากการคืน) ----
  function goSell(x: ExchangeCtx) {
    cart.clear();
    const bySerial = new Map<string, string[]>();
    for (const l of x.lines) {
      const p = prodById.get(l.product_id);
      if (!p) continue;
      cart.addProduct(p, l.qty);
      if (l.serial) bySerial.set(p.id, [...(bySerial.get(p.id) ?? []), l.serial]);
    }
    for (const [pid, sns] of bySerial) { const line = useCart.getState().lines.find((l) => l.product_id === pid && !l.is_gift); if (line) useCart.getState().setLineSerials(line.lineId, sns.slice(0, line.qty)); }
    if (x.customer) { if (x.customer.id) cart.setCustomerRef({ id: x.customer.id, name: x.customer.name, phone: x.customer.phone }); else cart.setCustomer(x.customer.name, x.customer.phone); }
    if (live && x.returnId) startExchange(x);
    router.push("/pos/sell");
  }
  function resumeFrom(r: ServerReturn) {
    const planned = r.return_exchange_lines.filter((l) => l.to_product_id && l.from_order_item_id !== undefined);
    goSell({ returnId: r.id, returnNo: r.return_no, orderNo: r.orders?.order_no ?? "", branchId: branchId ?? "", credit: Number(r.refund_amount), refundMethod: r.refund_method,
      lines: planned.map((l) => ({ product_id: l.to_product_id!, sku: l.to_sku ?? "", name: l.to_name ?? "", qty: Number(l.qty), unit_price: Number(l.to_unit_price), serial: l.to_serial })),
      customer: r.orders && (r.orders.customer_name || r.orders.customer_phone) ? { id: r.orders.customer_id, name: r.orders.customer_name ?? "", phone: r.orders.customer_phone ?? "" } : null, at: new Date().toISOString() });
  }
  async function act(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try {
      const r = await fetch("/api/pos/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: ok, body: j.ow_linked ? L("บิลนี้อยู่ใน JST แล้ว — สร้างงานให้ทีมคลังกลางทำรับคืนใน JST", "In JST — task created for the central team", "已建 JST 任务") : undefined });
      await loadServer();
    } catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  }

  if (!employee) return null;

  // ---- ข้อมูลแสดงผล ----
  const srvItems = srv?.items ?? [];
  const pendingList = srvItems.filter((x) => x.status === "pending_approval" || (x.status === "completed" && x.exchange_state === "awaiting_sale") || x.jst_state === "pending");
  const recent = orders30.filter((o) => Date.now() - Date.parse(o.created_at) < 7 * DAY && o.status !== "voided").sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 12);
  const fmtShort = (iso: string) => new Date(iso).toLocaleString(dateLocale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const STEPS = [L("หาบิล", "Find bill", "找单据"), L("เลือกสินค้าที่คืน", "Pick items", "选择退货商品"), L("เลือกผล", "Outcome", "选择结果")];
  const outcomeLabel = (o: Outcome | string) => (o === "exchange" ? L("เปลี่ยนสินค้า", "Exchange", "换货") : o === "claim" ? L("เคลม", "Claim", "保修") : L("คืนเงิน", "Refund", "退款"));
  const statusText = (x: ServerReturn) => x.status === "pending_approval" ? L("รออนุมัติ", "Pending", "待审批") : x.status === "rejected" ? L("ปฏิเสธ", "Rejected", "已拒绝")
    : x.exchange_state === "awaiting_sale" ? L("อนุมัติแล้ว · รอขายของใหม่", "Approved · awaiting sale", "已批准·待售新品") : x.status === "completed" ? L("อนุมัติแล้ว", "Approved", "已批准") : x.status;
  const statusTone = (x: ServerReturn): "ok" | "warn" | "danger" | "info" => (x.status === "pending_approval" ? "warn" : x.status === "rejected" ? "danger" : x.exchange_state === "awaiting_sale" ? "info" : "ok");

  // ---- ตารางประวัติ (ระบบกลาง 30 วัน) ----
  const histCols: GridCol<ServerReturn>[] = [
    { key: "status", label: L("สถานะ", "Status", "状态"), w: 150, text: statusText, render: (x) => <Badge tone={statusTone(x)}>{statusText(x)}</Badge> },
    { key: "no", label: L("เลขที่", "No.", "单号"), w: 150, text: (x) => x.return_no, render: (x) => <span className="font-mono text-[12px]">{x.return_no}</span> },
    { key: "type", label: L("ประเภท", "Type", "类型"), w: 96, text: (x) => (x.kind === "void" ? L("ยกเลิกบิล", "Void", "作废") : outcomeLabel(x.type)) },
    { key: "bill", label: L("บิลเดิม", "Original bill", "原单"), w: 190, text: (x) => x.orders?.order_no ?? "",
      render: (x) => <span className="font-mono text-[11.5px] text-muted inline-flex items-center gap-1">{x.orders?.order_no ?? "—"}{x.orders ? <OrderTraceButton clientUuid={x.orders.client_uuid} orderNo={x.orders.order_no} className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-brand hover:bg-brand/10" label="" /> : null}</span> },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 230, text: (x) => x.return_items.map((i) => `${i.sku}×${Number(i.qty)}`).join(", ") + (x.return_exchange_lines.length ? ` → ${x.return_exchange_lines.filter((l) => l.to_sku).map((l) => `${l.to_sku}×${Number(l.qty)}`).join(", ")}` : "") },
    { key: "sn_from", label: L("SN ที่คืน", "SN returned", "退回SN"), w: 200, text: (x) => x.return_items.flatMap((i) => i.serials ?? []).join(", "), render: (x) => <SnChips sns={x.return_items.flatMap((i) => i.serials ?? [])} max={2} /> },
    { key: "sn_to", label: L("SN ที่ให้ใหม่", "SN given", "换出SN"), w: 200, text: (x) => x.return_exchange_lines.map((l) => l.sold_serial ?? l.to_serial ?? "").filter(Boolean).join(", "), render: (x) => <SnChips tone="brand" sns={x.return_exchange_lines.map((l) => l.sold_serial ?? l.to_serial)} max={2} /> },
    { key: "bought", label: L("ซื้อเมื่อ", "Purchased", "购买于"), w: 104, type: "date", text: (x) => (x.orders ? (x.orders.sale_occurred_at ?? x.orders.created_at).slice(0, 10) : ""), render: (x) => <span className="text-muted">{x.orders ? new Date(x.orders.sale_occurred_at ?? x.orders.created_at).toLocaleDateString(dateLocale) : "—"}</span> },
    { key: "days", label: L("ผ่านมา (วัน)", "Days since sale", "已过天数"), w: 92, type: "number", right: true, text: (x) => (x.purchase_days == null ? "" : String(x.purchase_days)), render: (x) => x.purchase_days == null ? <span className="text-muted">—</span> : <span className={x.over_window ? "text-warn font-semibold" : ""}>{x.purchase_days}{x.over_window ? ` ⚠` : ""}</span> },
    { key: "refund", label: L("มูลค่าคืน", "Return value", "退货金额"), w: 108, type: "number", right: true, text: (x) => String(x.refund_amount), render: (x) => <b>{formatTHB(x.refund_amount, false)}</b> },
    { key: "new", label: L("บิลใหม่", "New bill", "新单"), w: 170, text: (x) => x.new_order?.order_no ?? "", render: (x) => x.new_order ? <span className="font-mono text-[11.5px] inline-flex items-center gap-1">{x.new_order.order_no}<OrderTraceButton clientUuid={x.new_order.client_uuid} orderNo={x.new_order.order_no} className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted hover:text-brand hover:bg-brand/10" label="" /></span> : <span className="text-muted">—</span> },
    { key: "reason", label: t.returns.reason, w: 120, text: (x) => reasonLabel(x.reason_code) },
    { key: "date", label: t.common.date, w: 128, type: "date", text: (x) => x.created_at.slice(0, 16).replace("T", " "), render: (x) => <span className="text-muted">{fmtShort(x.created_at)}</span> },
  ];
  const histActions = (x: ServerReturn): CtxItem[] => [
    { header: x.return_no },
    { label: L("ดูรายละเอียด", "View details", "查看详情"), icon: <ArrowRight size={13} />, onClick: () => setDetail(x) },
    { label: L("คัดลอกเลขที่", "Copy no.", "复制单号"), icon: <Copy size={13} />, onClick: () => void copyText(x.return_no) },
  ];

  // ---- ตัวกรองตารางประวัติ ----
  const hRows = srvItems.filter((x) => {
    const tk = x.kind === "void" ? "void" : x.type;
    const sk = x.status === "pending_approval" ? "pending" : x.status === "rejected" ? "rejected" : x.exchange_state === "awaiting_sale" ? "awaiting" : "done";
    const q = hq.trim().toUpperCase();
    return (!hType || hType === tk) && (!hStatus || (hStatus === "over" ? x.over_window : hStatus === sk)) && (!hReason || hReason === (x.reason_code ?? "")) && (!hMethod || hMethod === (x.refund_method ?? ""))
      && (!q || x.return_no.toUpperCase().includes(q) || (x.orders?.order_no ?? "").toUpperCase().includes(q) || (x.new_order?.order_no ?? "").toUpperCase().includes(q)
        || x.return_items.some((i) => i.sku.toUpperCase().includes(q) || i.serials.some((sn) => sn.toUpperCase().includes(q)))
        || x.return_exchange_lines.some((l) => (l.to_sku ?? "").toUpperCase().includes(q) || (l.sold_serial ?? l.to_serial ?? "").toUpperCase().includes(q)));
  });
  const Chips = ({ value, set, opts }: { value: string; set: (v: string) => void; opts: [string, string][] }) => (
    <div className="flex flex-wrap gap-1">{opts.map(([v, lab]) => (
      <button key={v} type="button" onClick={() => set(value === v ? "" : v)} className={clsx("h-8 px-2.5 rounded-lg border text-[12px]", value === v ? "border-brand bg-brand/10 text-brand font-medium" : "border-line bg-surface text-muted hover:text-ink")}>{lab}</button>
    ))}</div>
  );

  // ---- สรุปสด (ขั้น ②③) — ขวาบนจอกว้าง · แผ่นเลื่อนขึ้นบนจอเล็ก ----
  // ---- แถบอายุบิล + นโยบาย (บนบิลที่เลือก) ----
  const fmtD = (d: Date) => d.toLocaleDateString(dateLocale, { day: "2-digit", month: "2-digit", year: "2-digit" });
  const policyStrip = order ? (
    <div data-guide="pos-return-policy" className="rounded-xl border border-line bg-surface2/50 px-3 py-2.5 space-y-2 w-full">
      <p className="text-[14px] font-semibold flex flex-wrap items-center gap-x-1.5"><Clock size={15} className="text-muted" />{L("ซื้อเมื่อ", "Purchased", "购买于")} {new Date(policy?.purchased_at ?? order.created_at).toLocaleDateString(dateLocale)} <span className="text-muted font-normal">·</span> {L(`ผ่านมา ${pd} วัน`, `${pd} days ago`, `已过 ${pd} 天`)}</p>
      {policy ? (
        <div className="flex flex-wrap gap-1.5">
          {(["refund", "exchange", "claim"] as Outcome[]).map((o) => { const w = wins[o]; if (w.limit === null) return null; return (
            <span key={o} className={clsx("inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[12px] font-medium border", !w.over ? "border-ok/40 bg-ok/10 text-ok" : w.blocked ? "border-danger/40 bg-danger/10 text-danger" : "border-warn/40 bg-warn/10 text-warn")}>
              {outcomeLabel(o)} {!w.over ? L(`ได้ถึง ${fmtD(w.deadline!)} ✓`, `until ${fmtD(w.deadline!)} ✓`, `至 ${fmtD(w.deadline!)} ✓`) : w.blocked ? L(`เกินกำหนด ${pd - w.limit} วัน ✕`, `over by ${pd - w.limit}d ✕`, `超期 ${pd - w.limit} 天 ✕`) : L(`เกินกำหนด ${pd - w.limit} วัน · ต้องอนุมัติ`, `over by ${pd - w.limit}d · needs approval`, `超期 ${pd - w.limit} 天 · 需审批`)}
              {!w.over && !w.approve ? <span className="text-[10.5px] font-normal opacity-80">· {L("ไม่ต้องรออนุมัติ", "no approval", "免审批")}</span> : null}
            </span>); })}
        </div>
      ) : live ? <p className="text-[11.5px] text-muted">{L("กำลังโหลดนโยบายรับคืน…", "Loading return policy…", "正在加载退货政策…")}</p> : null}
      {polNote ? <p className="text-[12px] text-muted">{L("นโยบายแบรนด์", "Brand policy", "品牌政策")}: {polNote}</p> : null}
    </div>
  ) : null;
  const primaryBtn = step === 2 ? (
    <Button data-guide="pos-return-next" variant="primary" className="!h-14 !px-6 !text-base w-full" disabled={!selItems.length || snMissing || !reason} onClick={() => { setStep(3); setSheet(false); }}>{L("ต่อไป · เลือกผล", "Next · outcome", "下一步")}<ArrowRight size={18} /></Button>
  ) : (
    <Button data-guide="pos-return-submit" variant="primary" className="!h-14 !px-6 !text-base w-full" loading={busy} disabled={!canSubmit} onClick={() => void submit()}>
      {willRequest ? <><Send size={17} />{L("ส่งขออนุมัติ", "Send for approval", "提交审批")}</> : <><Check size={18} />{L("ยืนยัน", "Confirm", "确认")}</>}
    </Button>
  );
  const hint = step === 2 ? (!selItems.length ? L("แตะสินค้าที่ลูกค้านำมาคืน", "Tap the items being returned", "请选择退回商品") : snMissing ? L("แตะ/สแกน SN ให้ครบ", "Pick the SNs", "请选择SN") : !reason ? L("เลือกเหตุผลด้วย", "Pick a reason", "请选原因") : null)
    : !outcome ? L("เลือก คืนเงิน / เปลี่ยน / เคลม", "Choose refund / exchange / claim", "选择结果") : curWin?.blocked ? L("เกินระยะเวลารับคืนตามนโยบาย — ทำไม่ได้", "Outside the return window — not allowed", "超出退货期限") : curWin?.over && overReason.trim().length < 3 ? L("เกินกำหนด — พิมพ์เหตุผลก่อน", "Over the window — enter a reason", "超期 — 请填写原因") : outcome === "exchange" && !repl.length ? L("เพิ่มของใหม่อย่างน้อย 1 ชิ้น", "Add at least one replacement", "请添加新品") : replBad ? L("มีของใหม่ที่ขายไม่ได้ — ลบหรือสแกนตัวอื่น", "A replacement is unavailable", "有新品不可售") : null;
  const bigLabel = outcome === "exchange" ? (diff >= 0 ? L("ลูกค้าจ่ายเพิ่ม", "Customer pays", "顾客补付") : L("ทอนคืนลูกค้า", "Refund customer", "退还顾客")) : outcome === "claim" ? L("คืนเงิน", "Refund", "退款") : L("คืนเงินลูกค้า", "Refund customer", "退款");
  const bigValue = outcome === "exchange" ? Math.abs(diff) : outcome === "claim" ? 0 : returnValue;
  const summary = order ? (
    <Card data-guide="pos-return-form" className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] text-muted">{L("สรุปรายการ", "Summary", "摘要")} · {L("บิลเดิม", "orig.", "原单")}</p>
          <p className="font-mono text-[13px] font-semibold truncate">{order.order_no}</p>
          <p className="text-[11.5px] text-muted truncate">{new Date(order.created_at).toLocaleDateString(dateLocale)}{order.customer_name || order.customer_phone ? ` · ${order.customer_name ?? ""} ${order.customer_phone ?? ""}` : ""}</p>
        </div>
        {outcome ? <Badge tone={outcome === "exchange" ? "info" : outcome === "claim" ? "warn" : "neutral"}>{outcomeLabel(outcome)}</Badge> : null}
      </div>
      <div className="space-y-1.5 text-[12.5px] max-h-[34vh] overflow-auto pr-1">
        {selItems.length ? selItems.map((it) => (
          <div key={it.id} className="flex justify-between gap-2"><span className="min-w-0"><span className="text-muted">↩</span> {it.name} ×{sel[it.id].qty}{sel[it.id].serials.length ? <span className="font-mono text-muted text-[11px]"> ({sel[it.id].serials.join(", ")})</span> : null} · <span className={sel[it.id].condition === "sellable" ? "text-ok" : "text-warn"}>{condLabel(sel[it.id].condition)}</span>{sel[it.id].photos.length ? <Camera size={11} className="inline ml-1 text-muted" /> : null}</span><span className="tnum shrink-0">{formatTHB(valueOf(it, sel[it.id].qty), false)}</span></div>
        )) : <p className="text-muted">{L("ยังไม่ได้เลือกสินค้า", "No items selected", "未选商品")}</p>}
        {outcome === "exchange" ? repl.map((r) => <div key={r.key} className="flex justify-between gap-2 text-brand"><span className="min-w-0">↪ {r.name} ×{r.qty}{r.serial ? <span className="font-mono text-[11px]"> ({r.serial})</span> : null}</span><span className="tnum shrink-0">{formatTHB(r.qty * r.unit_price, false)}</span></div>) : null}
        {reason ? <p className="text-[11.5px] text-muted">{t.returns.reason}: {reasonLabel(reason)}{note ? ` · ${note}` : ""}</p> : null}
      </div>
      <div className="rounded-xl bg-surface2 border border-line px-4 py-3 space-y-1">
        <div className="flex justify-between text-[12px] text-muted"><span>{L("มูลค่าคืน (หลังส่วนลดท้ายบิล)", "Return value (after bill discount)", "退货额")}</span><span className="tnum">{formatTHB(returnValue)}</span></div>
        {outcome === "exchange" ? <div className="flex justify-between text-[12px] text-muted"><span>{L("ของใหม่", "Replacement", "新品")}</span><span className="tnum">{formatTHB(replTotal)}</span></div> : null}
        <div className="flex items-center justify-between pt-1 border-t border-line">
          <span className="font-semibold text-[13px]">{outcome ? bigLabel : L("มูลค่าคืน", "Return value", "退货额")}</span>
          <span className={clsx("text-2xl font-bold tnum", outcome === "exchange" && diff > 0 ? "text-coral" : "text-ok")}>{formatTHB(outcome ? bigValue : returnValue)}</span>
        </div>
        {(outcome === "refund" || exNeedsMethod) ? <p className="text-[11.5px] text-muted text-right">{L("ทาง", "via", "方式")} {methodLabel(method)}</p> : null}
      </div>
      {willRequest === true ? <p className="text-[12px] text-warn flex items-start gap-1.5 rounded-xl bg-warn/10 px-3 py-2"><Hourglass size={13} className="shrink-0 mt-0.5" />{L("คุณไม่มีสิทธิ์อนุมัติ — จะส่งเป็นคำขอให้หัวหน้าอนุมัติก่อน", "You can't approve — this goes to a supervisor first", "需主管审批")}</p>
        : willRequest === false ? <p className="text-[12px] text-ok flex items-start gap-1.5 rounded-xl bg-ok/10 px-3 py-2"><ShieldCheck size={13} className="shrink-0 mt-0.5" />{L("คุณมีสิทธิ์อนุมัติ — ยืนยันแล้วเสร็จทันที", "You can approve — confirming completes it", "您可审批 — 确认即完成")}</p> : null}
      {hint ? <p className="text-[12px] text-warn text-center">{hint}</p> : null}
      {wide ? primaryBtn : null}
    </Card>
  ) : null;

  // ---- ขวา ขั้น ①: ต้องดำเนินการ + บิลล่าสุด ----
  const sideStart = (
    <>
      {live && pendingList.length ? (
        <section data-guide="pos-return-requests" className="space-y-2">
          <p className="text-sm font-semibold flex items-center gap-1.5"><ClipboardList size={15} className="text-muted" />{L("ต้องดำเนินการ", "Needs action", "待处理")} <Badge tone="warn">{pendingList.length}</Badge></p>
          <div className="space-y-2 xl:max-h-[46vh] xl:overflow-auto xl:pr-1">
            {pendingList.map((x) => (
              <Card key={x.id} className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button className="text-left min-w-0" onClick={() => setDetail(x)}>
                    <p className="font-mono text-[13px] font-semibold">{x.return_no} <span className="font-sans text-[12px] text-muted">· {outcomeLabel(x.type)}</span></p>
                    <p className="text-[12px] text-muted truncate">{x.orders?.order_no} · {fmtShort(x.created_at)} · {names[x.requested_by ?? ""] ?? ""}</p>
                    <p className="text-[12px] truncate">{x.return_items.map((i) => `${i.sku}×${Number(i.qty)}`).join(", ")}{x.return_exchange_lines.some((l) => l.to_sku) ? ` → ${x.return_exchange_lines.filter((l) => l.to_sku).map((l) => `${l.to_sku}${l.to_serial ? ` (${l.to_serial})` : ""}`).join(", ")}` : ""}</p>
                  </button>
                  <Badge tone={statusTone(x)}>{statusText(x)}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {x.status === "pending_approval" && srv?.can_approve ? (<>
                    <Button variant="primary" className="flex-1 !h-11" loading={busy} onClick={() => void act({ action: "decide", return_id: x.id, approve: true }, L("อนุมัติแล้ว", "Approved", "已批准"))}><Check size={15} />{L("อนุมัติ", "Approve", "批准")}</Button>
                    <Button variant="soft" className="flex-1 !h-11" disabled={busy} onClick={() => { const n = window.prompt(L("เหตุผลที่ปฏิเสธ (ไม่บังคับ)", "Reason (optional)", "原因（可选）")) ?? ""; void act({ action: "decide", return_id: x.id, approve: false, note: n }, L("ปฏิเสธแล้ว", "Rejected", "已拒绝")); }}><X size={15} />{L("ปฏิเสธ", "Reject", "拒绝")}</Button>
                  </>) : x.status === "pending_approval" ? (
                    <span className="text-[12px] text-muted inline-flex items-center gap-1"><Hourglass size={12} />{L("รอหัวหน้าอนุมัติ", "Awaiting supervisor", "等待主管")}</span>
                  ) : null}
                  {x.status === "completed" && x.exchange_state === "awaiting_sale" ? (<>
                    <Button variant="primary" className="flex-1 !h-11" onClick={() => resumeFrom(x)}><ShoppingCart size={15} />{L("ขายของใหม่ต่อ", "Sell replacement", "结算新品")}</Button>
                    {srv?.can_approve ? <Button variant="ghost" className="!h-11" disabled={busy} onClick={() => { if (window.confirm(L(`ลูกค้าไม่รับของใหม่ → คืนเงิน ${formatTHB(x.refund_amount)} ทางโอนเงินแทน?`, `Customer declines → refund ${formatTHB(x.refund_amount)} by transfer instead?`, "改为退款？"))) void act({ action: "settle", return_id: x.id, method: "bank_transfer" }, L("คืนเงินแทนแล้ว", "Refunded instead", "已改为退款")); }}>{L("คืนเงินแทน", "Refund instead", "改退款")}</Button> : null}
                  </>) : null}
                  {x.jst_state === "pending" && srv?.can_approve ? <Button variant="soft" className="!h-11" disabled={busy} onClick={() => void act({ action: "jst_done", return_id: x.id }, L("บันทึกว่าทำใน JST แล้ว", "Marked done in JST", "已标记"))}>{L("ทำใน JST แล้ว", "Done in JST", "JST已处理")}</Button> : null}
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : live ? (
        <Card className="p-3 text-[12.5px] text-muted flex items-center gap-2"><CircleCheck size={16} className="text-ok" />{L("ไม่มีคำขอค้าง", "No open requests", "无待处理申请")}</Card>
      ) : null}
      <section data-guide="pos-return-recent" className="space-y-2">
        <p className="text-sm font-semibold flex items-center gap-1.5"><Receipt size={15} className="text-muted" />{L("บิลล่าสุดของสาขา (7 วัน) — แตะเพื่อเริ่ม", "Recent bills (7 days) — tap to start", "近7天单据 — 点选开始")}</p>
        {recent.length ? (
          <Card className="divide-y divide-line/60 overflow-hidden">
            {recent.map((o) => (
              <button key={o.id} onClick={() => pickLocal(o)} className="w-full text-left px-3 py-2.5 min-h-[56px] hover:bg-surface2 active:bg-surface2 flex items-center gap-3">
                <span className="flex-1 min-w-0">
                  <span className="flex justify-between gap-2"><span className="font-mono text-[12.5px] font-semibold truncate">{o.order_no}</span><b className="tnum text-[13px] shrink-0">{formatTHB(o.grand_total, false)}</b></span>
                  <span className="block text-[11.5px] text-muted truncate">{fmtShort(o.created_at)}{o.customer_name ? ` · ${o.customer_name}` : ""} · {o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</span>
                </span>
                <ArrowRight size={15} className="text-muted shrink-0" />
              </button>
            ))}
          </Card>
        ) : <Card><EmptyState icon={<Receipt size={28} />} title={L("ยังไม่มีบิลในเครื่องช่วง 7 วัน", "No recent bills on this device", "本机近7天无单据")} body={L("สแกน QR/SN หรือพิมพ์เลขบิล", "Scan QR/SN or type a bill no.", "请扫描或输入")} /></Card>}
      </section>
    </>
  );

  // =====================================================================
  return (
    <PosPage title={L("คืน / เปลี่ยนสินค้า", "Return / exchange", "退换货")} icon={<RotateCcw size={18} />}
      actions={order ? <Button variant="ghost" className="h-10" onClick={reset}><X size={15} />{L("เริ่มใหม่", "Start over", "重新开始")}</Button> : undefined}>
      <IntegrationNotice kind="return" compact />
      <div className={clsx("p-4 sm:p-6 space-y-5 w-full min-w-0", !done && step > 1 && !wide ? "pb-36" : "")}>
        {outbox && !done ? (
          <div className="rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 flex flex-wrap items-center gap-3">
            <AlertTriangle size={18} className="text-warn shrink-0" />
            <p className="text-sm flex-1 min-w-[200px]">{L("มีคำขอคืน/เปลี่ยนที่ยังส่งไม่ถึงระบบกลาง (เน็ตหลุด) — ส่งอีกครั้งด้วยรหัสเดิม ไม่เกิดรายการซ้ำ", "A return request didn't reach the server — resend with the same id (no duplicates)", "有未送达的退换申请 — 用原编号重发，不会重复")}</p>
            <Button variant="primary" className="!h-11" loading={busy} onClick={() => void retryOutbox()}><Send size={15} />{L("ส่งอีกครั้ง", "Resend", "重发")}</Button>
            <Button variant="ghost" className="!h-11" onClick={() => { try { localStorage.removeItem(OUTBOX); } catch { /* */ } setOutbox(null); }}>{L("ทิ้ง", "Discard", "丢弃")}</Button>
          </div>
        ) : null}

        <div className="grid xl:grid-cols-[minmax(0,1.75fr)_minmax(360px,1fr)] gap-5 items-start">
          {/* ================= ซ้าย: วิซาร์ด ================= */}
          <div className="min-w-0 space-y-4">
            {!done ? (
              <ol data-guide="pos-return-steps" className="grid grid-cols-3 gap-2" aria-label={L("ขั้นตอน", "Steps", "步骤")}>
                {STEPS.map((label, i) => {
                  const n = (i + 1) as 1 | 2 | 3, cur = n === step, ok = n < step;
                  return (
                    <li key={i}>
                      <button type="button" disabled={!ok} onClick={() => setStep(n)}
                        className={clsx("w-full h-14 rounded-2xl border px-3 flex items-center gap-2.5 text-left transition-colors disabled:cursor-default", cur ? "border-brand bg-brand/10" : ok ? "border-ok/40 bg-ok/5 hover:bg-ok/10" : "border-line bg-surface")}>
                        <span className={clsx("w-8 h-8 rounded-full grid place-items-center text-sm font-bold shrink-0", cur ? "bg-brand text-brandInk" : ok ? "bg-ok text-surface" : "bg-surface2 text-muted")}>{ok ? <Check size={16} strokeWidth={3} /> : n}</span>
                        <span className={clsx("text-[13px] font-semibold leading-tight", cur ? "text-ink" : "text-muted")}>{label}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : null}

            {done ? (
              <Card data-guide="pos-return-done" className="p-5 sm:p-8 space-y-5 text-center">
                <div className={clsx("w-16 h-16 rounded-full grid place-items-center mx-auto", done.status === "completed" ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn")}>
                  {done.status === "completed" ? <CircleCheck size={34} /> : <Hourglass size={32} />}
                </div>
                <div>
                  <p className="text-xl font-bold">{done.status === "completed" ? L("อนุมัติแล้ว", "Approved", "已批准") : L("ส่งแล้ว — รออนุมัติ", "Sent — awaiting approval", "已提交 — 待审批")}</p>
                  <p className="text-sm text-muted mt-1"><span className="font-mono">{done.returnNo}</span> · {outcomeLabel(done.outcome)} · {L("บิลเดิม", "orig.", "原单")} <span className="font-mono">{done.orderNo}</span></p>
                </div>
                <div className="rounded-2xl bg-surface2 border border-line p-4 text-left space-y-2 max-w-lg mx-auto w-full">
                  <p className="text-[12px] font-semibold text-muted uppercase tracking-wide">{L("ขั้นต่อไป", "Next step", "下一步")}</p>
                  {done.status === "pending_approval" ? (
                    <p className="text-sm">{L("แจ้งหัวหน้าให้อนุมัติ (หน้าจอนี้ หรือหลังบ้าน › คืน/เปลี่ยนสินค้า) — ยังไม่มีเงินหรือสต๊อกขยับจนกว่าจะอนุมัติ", "Ask a supervisor to approve (here or Back office › Returns) — no money or stock moves until approved", "请主管审批 — 审批前不动资金和库存")}{done.outcome === "exchange" ? L(" · ของใหม่ยังไม่ถูกกันไว้ ถ้า SN ที่เลือกขายไปก่อน ให้สแกนตัวอื่นรุ่นเดียวกันตอนขาย", " · the replacement isn't held; if that SN sells meanwhile, scan another unit at checkout", " · 新品未预留") : ""}</p>
                  ) : done.outcome === "refund" ? (
                    <p className="text-sm flex items-start gap-2"><Banknote size={16} className="text-ok shrink-0 mt-0.5" />{L(`คืนเงินลูกค้า ${formatTHB(done.refund)} ทาง ${methodLabel(done.method)}`, `Refund ${formatTHB(done.refund)} via ${methodLabel(done.method)}`, `退款 ${formatTHB(done.refund)}（${methodLabel(done.method)}）`)}</p>
                  ) : done.outcome === "claim" ? (
                    <p className="text-sm">{L("รับของเข้าเคลมแล้ว ไม่มีการคืนเงิน — แจ้งลูกค้าระยะเวลาเคลม", "Claim received — no refund; tell the customer the claim time", "已受理保修，无退款")}</p>
                  ) : (
                    <p className="text-sm">{L(`ขายของใหม่ที่หน้าขาย — ระบบใส่เครดิตจากการคืน ${formatTHB(done.refund)} ให้แล้ว ลูกค้าจ่ายเฉพาะส่วนต่าง`, `Sell the replacement — return credit ${formatTHB(done.refund)} is applied; customer pays only the difference`, `在销售页结算新品 — 已抵扣 ${formatTHB(done.refund)}`)}</p>
                  )}
                  {done.owLinked ? <p className="text-[12px] text-warn flex items-start gap-1.5"><AlertTriangle size={13} className="shrink-0 mt-0.5" />{L("บิลนี้อยู่ใน JST แล้ว — ของที่รับคืนยังขายไม่ได้จนทีมคลังกลางทำรับคืนใน JST (สร้างงานให้แล้ว)", "Bill is in JST — returned stock isn't sellable until the central team processes it (task created)", "单据已在JST — 待中央仓处理")}</p> : null}
                  {done.photos === "failed" ? <p className="text-[12px] text-danger">{L("อัปโหลดรูปไม่สำเร็จ — แนบใหม่ได้จากหลังบ้าน", "Photo upload failed", "图片上传失败")}</p> : done.photos === "ok" ? <p className="text-[12px] text-ok">{L("แนบรูปสภาพสินค้าแล้ว", "Condition photos attached", "已附照片")}</p> : null}
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  {done.outcome === "exchange" && done.status === "completed" && done.exchange ? (
                    <Button data-guide="pos-return-go-sell" variant="primary" className="!h-14 !text-base sm:min-w-[260px]" onClick={() => goSell(done.exchange!)}><ShoppingCart size={18} />{L("ไปขายของใหม่ · รับส่วนต่าง", "Sell replacement · settle difference", "去结算新品")}</Button>
                  ) : null}
                  <Button variant={done.outcome === "exchange" && done.status === "completed" ? "soft" : "primary"} className="!h-14 !text-base sm:min-w-[200px]" onClick={reset}><RotateCcw size={17} />{L("เริ่มรายการใหม่", "New return", "新退换")}</Button>
                </div>
              </Card>
            ) : step === 1 ? (
              <div className="space-y-4">
                <Card className="p-5 sm:p-7 space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="w-12 h-12 rounded-2xl bg-brand/10 text-brand grid place-items-center shrink-0"><ScanLine size={24} /></span>
                    <div>
                      <p className="text-lg font-semibold leading-tight">{L("หาบิลเดิม", "Find the original bill", "查找原单")}</p>
                      <p className="text-[13px] text-muted">{L("สแกน QR ใบเสร็จ · เลขบิล · เบอร์โทร · หรือ SN ของสินค้า", "Scan receipt QR · bill no. · phone · or the item SN", "扫描小票二维码 · 单号 · 电话 · 或商品SN")}</p>
                    </div>
                  </div>
                  <form data-guide="pos-return-search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void lookup(needle); }}>
                    <div className="relative flex-1 min-w-0">
                      <ScanLine size={20} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                      <Input ref={findRef} autoFocus value={needle} onChange={(e) => setNeedle(e.target.value)} placeholder={L("สแกนหรือพิมพ์ แล้วกด Enter", "Scan or type, then Enter", "扫描或输入后回车")} className="!h-16 pl-11 !text-lg" aria-label={L("หาบิล", "Find bill", "找单据")} />
                    </div>
                    <Button type="submit" variant="primary" className="!h-16 !px-6" loading={looking}><Search size={20} /><span className="hidden sm:inline">{L("หา", "Find", "查找")}</span></Button>
                  </form>
                  <div className="grid sm:grid-cols-3 gap-2 text-[12px] text-muted">
                    {([[<Receipt key="a" size={14} />, L("QR / เลขบิลบนใบเสร็จ", "Receipt QR / bill no.", "小票二维码/单号")], [<UserRound key="b" size={14} />, L("เบอร์โทรลูกค้า 10 หลัก", "Customer's 10-digit phone", "顾客10位电话")], [<ScanLine key="c" size={14} />, L("ไม่มีใบเสร็จ? สแกน SN ที่ตัวเครื่อง", "No receipt? Scan the unit's SN", "无小票？扫描机身SN")]] as [React.ReactNode, string][]).map(([ic, tx], i) => (
                      <div key={i} className="rounded-xl bg-surface2/70 px-3 py-2 flex items-center gap-2">{ic}{tx}</div>
                    ))}
                  </div>
                </Card>
                {cands ? (
                  <Card className="p-4 space-y-2">
                    <p className="text-sm font-semibold">{L(`พบ ${cands.length} บิล — แตะบิลที่ถูกต้อง`, `${cands.length} bills — tap the right one`, `找到 ${cands.length} 张 — 点选`)}</p>
                    <div className="grid md:grid-cols-2 gap-2">
                      {cands.map((b) => (
                        <button key={b.order.id} onClick={() => pick(b)} className="text-left rounded-2xl border border-line hover:border-brand p-3 min-h-[64px] active:scale-[.99] transition">
                          <p className="font-mono text-[13px] font-semibold">{b.order.order_no}</p>
                          <p className="text-[12px] text-muted">{fmtShort(b.order.created_at)} · {formatTHB(b.order.grand_total)} {b.order.customer_name ? `· ${b.order.customer_name}` : ""}</p>
                          <p className="text-[11.5px] text-muted truncate">{b.order.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
                        </button>
                      ))}
                    </div>
                  </Card>
                ) : null}
              </div>
            ) : step === 2 && order ? (
              <div className="space-y-4">
                <Card className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">{L("บิลเดิม", "Original bill", "原单")}</p>
                    <p className="font-mono text-base font-semibold flex items-center gap-1">{order.order_no}<OrderTraceButton clientUuid={order.client_uuid} orderNo={order.order_no} className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-muted hover:text-brand hover:bg-brand/10" label="" /></p>
                    <p className="text-[12px] text-muted">{new Date(order.created_at).toLocaleString(dateLocale)}{order.customer_name || order.customer_phone ? <> · <UserRound size={11} className="inline -mt-0.5" /> {order.customer_name ?? ""} {order.customer_phone ?? ""}</> : null}</p>
                    {order.status === "voided" ? <Badge tone="danger">{L("บิลถูกยกเลิกแล้ว", "Voided", "已作废")}</Badge> : order.status === "refunded" ? <Badge tone="danger">{L("คืนครบแล้ว", "Fully returned", "已全退")}</Badge> : null}
                  </div>
                  <div className="text-right"><p className="text-[11px] text-muted">{L("ยอดบิล", "Total", "金额")}</p><p className="text-lg font-bold tnum">{formatTHB(order.grand_total)}</p></div>
                  {policyStrip}
                </Card>
                {order.items.some((i) => i.serials.length) ? (
                  <form data-guide="pos-return-scan-sn" onSubmit={(e) => { e.preventDefault(); scanReturnSn(snScan); setSnScan(""); }} className="relative">
                    <ScanLine size={20} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand" />
                    <Input ref={snRef} value={snScan} onChange={(e) => setSnScan(e.target.value)} placeholder={L("สแกน SN ของเครื่องที่ลูกค้านำมาคืน", "Scan the SN of the returned unit", "扫描退回商品的SN")} className="!h-14 pl-11 !text-base" />
                  </form>
                ) : null}
                <Card data-guide="pos-return-items" className="overflow-hidden">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2 border-b border-line bg-surface2/40">
                    <p className="text-[12.5px] text-muted">{L("แตะสินค้าที่ลูกค้านำมาคืน", "Tap the items being returned", "点选退回的商品")}</p>
                    <Button variant="soft" className="!h-10 !text-xs" onClick={selectAll} disabled={!order.items.some((it) => remainOf(it) > 0)}><CheckSquare size={14} />{L("เลือกทั้งหมด", "Select all", "全选")}</Button>
                  </div>
                  <ul className="divide-y divide-line/60">
                    {order.items.map((it) => {
                      const s = sel[it.id], remain = remainOf(it), fs = freeSerials(it), pend = meta[it.id]?.pending ?? 0;
                      return (
                        <li key={it.id} className={clsx("px-3 sm:px-4 py-3", s ? "bg-brand/5" : remain === 0 ? "opacity-50" : "")}>
                          <button type="button" disabled={remain === 0} onClick={() => toggle(it)} className="w-full flex items-start gap-3 text-left min-h-[52px]">
                            <span className={clsx("w-11 h-11 rounded-xl border-2 grid place-items-center shrink-0", s ? "bg-brand border-brand text-brandInk" : "border-line bg-surface")}>{s ? <Check size={20} strokeWidth={3} /> : null}</span>
                            <span className="flex-1 min-w-0">
                              <span className="text-[14px] font-medium flex items-center gap-1.5 flex-wrap">{it.name}{it.is_gift ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-ink text-surface inline-flex items-center gap-0.5"><Gift size={9} />{L("ของแถม", "Gift", "赠品")}</span> : null}</span>
                              <span className="block text-[11.5px] font-mono text-muted break-all">{it.sku} · {L("ซื้อ", "Bought", "购买")} {it.qty}{returnedOf(it) ? <span className="text-warn"> · {L("คืนแล้ว", "returned", "已退")} {returnedOf(it)}</span> : null}{pend ? <span className="text-warn"> · {L("รออนุมัติ", "pending", "待审批")} {pend}</span> : null}{remain === 0 ? ` · ${L("คืนครบแล้ว", "fully returned", "已全退")}` : ""}</span>
                            </span>
                            <span className="text-right shrink-0"><span className="block text-[14px] font-semibold tnum">{formatTHB(s ? valueOf(it, s.qty) : valueOf(it, it.qty), false)}</span><span className="block text-[10.5px] text-muted">{s ? L("มูลค่าคืน", "Return value", "退货额") : L("จ่ายจริง", "Paid", "实付")}</span></span>
                          </button>
                          {fs.length ? (
                            <div className="mt-2 pl-14 flex flex-wrap gap-1.5">
                              {fs.map((sn) => { const on = !!s?.serials.includes(sn); return (
                                <button key={sn} type="button" onClick={() => toggleSerial(it, sn)} className={clsx("text-[12px] font-mono px-3 h-10 rounded-xl border", on ? "bg-brand text-brandInk border-brand" : "border-line bg-surface")}>{on ? "✓ " : ""}{sn}</button>); })}
                            </div>
                          ) : null}
                          {s ? (
                            <div className="mt-2.5 pl-14 space-y-2">
                              {!fs.length && remain > 1 ? (
                                <div className="inline-flex items-center rounded-xl border border-line bg-surface h-11">
                                  <button type="button" aria-label="-" className="w-11 h-11 grid place-items-center disabled:opacity-30" disabled={s.qty <= 1} onClick={() => setQty(it, s.qty - 1)}><Minus size={15} /></button>
                                  <span className="w-10 text-center tnum font-semibold">{s.qty}</span>
                                  <button type="button" aria-label="+" className="w-11 h-11 grid place-items-center disabled:opacity-30" disabled={s.qty >= remain} onClick={() => setQty(it, s.qty + 1)}><Plus size={15} /></button>
                                  <span className="pr-3 text-[11px] text-muted">/ {remain}</span>
                                </div>
                              ) : null}
                              <div data-guide="pos-return-condition" className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t.returns.condition}>
                                {(["sellable", "defective", "opened_box"] as Cond[]).map((c) => (
                                  <button key={c} type="button" role="radio" aria-checked={s.condition === c} onClick={() => setSel((x) => ({ ...x, [it.id]: { ...x[it.id], condition: c } }))}
                                    className={clsx("h-10 px-3.5 rounded-xl border text-[13px] font-medium inline-flex items-center gap-1.5", s.condition === c ? (c === "sellable" ? "border-ok bg-ok/10 text-ok" : "border-warn bg-warn/10 text-warn") : "border-line bg-surface text-muted")}>
                                    {c === "sellable" ? <Package size={14} /> : c === "defective" ? <Wrench size={14} /> : <AlertTriangle size={14} />}{condLabel(c)}
                                  </button>
                                ))}
                                <button type="button" onClick={() => { photoFor.current = it.id; photoRef.current?.click(); }} className="h-10 px-3.5 rounded-xl border border-line bg-surface text-[13px] text-muted inline-flex items-center gap-1.5">
                                  <Camera size={14} />{s.photos.length ? L(`รูป ${s.photos.length}`, `${s.photos.length} photo(s)`, `${s.photos.length} 张`) : L("ถ่ายรูป", "Photo", "拍照")}
                                </button>
                              </div>
                              {it.serials.length > 0 && s.serials.length !== s.qty && s.qty < remain ? <p className="text-[12px] text-warn">{L("แตะ/สแกน SN ของชิ้นที่คืนจริง", "Tap/scan the SN of the unit returned", "请点选/扫描退回的SN")}</p> : null}
                              {s.condition !== "sellable" ? <p className="text-[11.5px] text-muted">{L("ไม่เข้าสต๊อกขาย — เข้าพักตรวจ", "Not restocked for sale — goes to inspection", "不入可售库存 — 进入待检")}</p> : null}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </Card>
                <input ref={photoRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
                <Card className="p-4 space-y-3">
                  <p className="text-sm font-semibold">{t.returns.reason}</p>
                  <div data-guide="pos-return-reason" role="radiogroup" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {REASONS.map((r) => (
                      <button key={r.code} type="button" role="radio" aria-checked={reason === r.code} onClick={() => setReason(r.code)}
                        className={clsx("min-h-[48px] px-3 rounded-xl border text-[13px] font-medium text-left", reason === r.code ? "border-brand bg-brand/10 text-ink" : "border-line bg-surface text-muted")}>{L(r.th, r.en, r.zh)}</button>
                    ))}
                  </div>
                  <Input data-guide="pos-return-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={L("หมายเหตุ: อาการ ตำหนิ อุปกรณ์ที่ขาด… (ไม่บังคับ)", "Note: fault, marks, missing parts… (optional)", "备注（可选）")} className="!h-12" />
                </Card>
              </div>
            ) : step === 3 && order ? (
              <div className="space-y-4">
                {policyStrip}
                <div data-guide="pos-return-type" className="grid grid-cols-3 gap-2" role="radiogroup">
                  {([
                    ["refund", <Wallet key="i" size={22} />, L("คืนเงิน", "Refund", "退款"), formatTHB(returnValue, false)],
                    ["exchange", <RefreshCcw key="i" size={22} />, L("เปลี่ยนสินค้า", "Exchange", "换货"), L("ของใหม่ + ส่วนต่าง", "new item + diff", "新品+差价")],
                    ["claim", <ShieldCheck key="i" size={22} />, L("เคลม", "Claim", "保修"), L("ไม่คืนเงิน", "no refund", "不退款")],
                  ] as [Outcome, React.ReactNode, string, string][]).map(([k, icon, label, sub]) => (
                    <button key={k} type="button" role="radio" aria-checked={outcome === k} disabled={wins[k].blocked} onClick={() => { setOutcome(k); if (k === "exchange") setTimeout(() => rqRef.current?.focus(), 60); }}
                      className={clsx("rounded-2xl border-2 p-3 min-h-[96px] flex flex-col items-center justify-center gap-1 transition disabled:opacity-45 disabled:cursor-not-allowed", outcome === k ? "border-brand bg-brand/10" : "border-line bg-surface hover:border-brand/40")}>
                      <span className={outcome === k ? "text-brand" : "text-muted"}>{icon}</span>
                      <span className="text-[14px] font-semibold">{label}</span>
                      <span className="text-[11px] text-muted tnum">{sub}</span>
                      {wins[k].blocked ? <span className="text-[10.5px] font-semibold text-danger">{L("เกินกำหนด ✕", "Window passed ✕", "已超期 ✕")}</span>
                        : wins[k].over ? <span className="text-[10.5px] font-semibold text-warn">{L("เกินกำหนด · ต้องอนุมัติ", "Over · approval", "超期·需审批")}</span>
                        : policy && !wins[k].approve ? <span className="text-[10.5px] text-ok">{L("ไม่ต้องรออนุมัติ", "No approval needed", "免审批")}</span> : null}
                    </button>
                  ))}
                </div>
                {curWin?.over && !curWin.blocked ? (
                  <Card data-guide="pos-return-over-reason" className="p-4 space-y-2 !border-warn/50">
                    <p className="text-sm font-semibold text-warn flex items-center gap-1.5"><AlertTriangle size={15} />{L(`เกินระยะเวลารับคืน (นโยบาย ${curWin.limit} วัน · ซื้อมา ${pd} วัน)`, `Outside the return window (policy ${curWin.limit} days · bought ${pd} days ago)`, `超出退货期限（政策 ${curWin.limit} 天 · 已 ${pd} 天）`)}</p>
                    <p className="text-[12px] text-muted">{L("ทำได้แต่ต้องระบุเหตุผล และต้องให้หัวหน้าอนุมัติ", "Allowed with a reason and supervisor approval", "需填写原因并经主管审批")}</p>
                    <Input value={overReason} onChange={(e) => setOverReason(e.target.value)} placeholder={L("เหตุผลที่รับเกินกำหนด (บังคับ) เช่น ลูกค้าแจ้งอาการตั้งแต่สัปดาห์แรก", "Reason for accepting late (required)", "超期受理原因（必填）")} className="!h-12" />
                  </Card>
                ) : null}
                {outcome === "exchange" ? (
                  <Card data-guide="pos-return-exchange" className="p-4 space-y-3">
                    <p className="text-sm font-semibold flex items-center gap-1.5"><RefreshCcw size={15} />{L("ของใหม่ที่ให้ลูกค้า", "Replacement items", "换出新品")}</p>
                    <div className="flex flex-wrap gap-2">
                      {selItems.filter((it) => !it.is_gift).flatMap((it) => (sel[it.id].serials.length ? sel[it.id].serials.map((sn) => ({ it, sn })) : [{ it, sn: null as string | null }])).map(({ it, sn }) => (
                        <button key={`${it.id}-${sn}`} type="button" onClick={() => sameModel(it, sn)} className={clsx("h-11 px-3 rounded-xl border text-[12.5px] font-medium inline-flex items-center gap-1.5", expect?.itemId === it.id && expect.serial === sn ? "border-brand bg-brand/10 text-brand" : "border-line bg-surface")}>
                          <RefreshCcw size={13} />{L("ตัวใหม่รุ่นเดิม", "Same model, new unit", "同型号新品")}: {it.sku}{sn ? <span className="font-mono text-muted"> ({sn})</span> : null}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={(e) => { e.preventDefault(); void scanReplacement(rq); }} className="relative">
                      <ScanLine size={20} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                      <Input ref={rqRef} value={rq} onChange={(e) => setRq(e.target.value)} className="!h-14 pl-11 !text-base"
                        placeholder={expect ? L(`สแกน SN ตัวใหม่ของ ${expect.name}`, `Scan the new unit's SN for ${expect.name}`, `扫描 ${expect.name} 新品SN`) : L("สแกน SN/บาร์โค้ดของใหม่ หรือพิมพ์ชื่อ/SKU", "Scan new item SN/barcode, or type name/SKU", "扫描新品SN/条码，或输入名称/SKU")} />
                      {rqBusy ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-muted">…</span> : null}
                    </form>
                    {rqResults.length && !expect ? (
                      <div className="rounded-xl border border-line divide-y divide-line/60 max-h-72 overflow-auto">
                        {rqResults.map((p) => (
                          <button key={p.id} type="button" onClick={() => addRepl({ id: p.id, sku: p.sku, name: p.name_th, image: p.image_url ?? null, price: priceOf(p), track_serial: p.track_serial }, null)}
                            className="w-full px-3 py-2.5 flex items-center gap-3 text-left hover:bg-surface2 min-h-[52px]">
                            <span className="flex-1 min-w-0"><span className="block text-[13.5px] truncate">{p.name_th}</span><span className="block text-[11px] font-mono text-muted">{p.sku}{p.track_serial ? " · SN" : ""}</span></span>
                            <b className="tnum text-[13px]">{formatTHB(priceOf(p), false)}</b><Plus size={16} className="text-brand" />
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {repl.length ? (
                      <ul className="rounded-xl border border-line divide-y divide-line/60">
                        {repl.map((r) => {
                          const from = r.fromItemId ? order.items.find((i) => i.id === r.fromItemId) : null;
                          return (
                            <li key={r.key} className="px-3 py-2.5 space-y-1.5">
                              <div className="flex items-start gap-2">
                                <span className="flex-1 min-w-0">
                                  <span className="block text-[13.5px] font-medium">{r.name}</span>
                                  <span className="block text-[11px] font-mono text-muted">{r.sku}{r.serial ? ` · SN ${r.serial}` : r.track_serial ? ` · ${L("สแกน SN ตอนขายได้", "SN can be scanned at checkout", "结算时可扫SN")}` : ""}</span>
                                  {from ? <span className="block text-[11px] text-muted">{L("แทน", "replaces", "替换")} {from.sku}{r.fromSerial ? ` (${r.fromSerial})` : ""}</span> : null}
                                </span>
                                <b className="tnum text-[13.5px]">{formatTHB(r.qty * r.unit_price, false)}</b>
                                <button type="button" aria-label={L("ลบ", "Remove", "删除")} onClick={() => setRepl((l) => l.filter((x) => x.key !== r.key))} className="w-10 h-10 grid place-items-center text-muted hover:text-danger"><Trash2 size={15} /></button>
                              </div>
                              <div className="flex items-center gap-2">
                                {!r.serial ? (
                                  <span className="inline-flex items-center rounded-lg border border-line h-9">
                                    <button type="button" className="w-9 h-9 grid place-items-center disabled:opacity-30" disabled={r.qty <= 1} onClick={() => setRepl((l) => l.map((x) => (x.key === r.key ? { ...x, qty: x.qty - 1, check: undefined } : x)))}><Minus size={13} /></button>
                                    <span className="w-7 text-center tnum text-[13px]">{r.qty}</span>
                                    <button type="button" className="w-9 h-9 grid place-items-center" onClick={() => setRepl((l) => l.map((x) => (x.key === r.key ? { ...x, qty: x.qty + 1, check: undefined } : x)))}><Plus size={13} /></button>
                                  </span>
                                ) : null}
                                {r.check ? (r.check.ok ? <Badge tone="ok">{L("ขายได้", "Available", "可售")}</Badge> : <Badge tone="danger">{r.check.message ?? L("ขายไม่ได้", "Unavailable", "不可售")}</Badge>) : live ? <span className="text-[11px] text-muted">{L("กำลังตรวจ…", "Checking…", "检查中…")}</span> : null}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : <p className="text-[12.5px] text-muted">{L("ยังไม่มีของใหม่ — แตะ \"ตัวใหม่รุ่นเดิม\" แล้วสแกน SN หรือค้นสินค้า", "No replacement yet — tap \"Same model\" and scan, or search", "尚无新品")}</p>}
                    {repl.length ? (
                      <div className={clsx("rounded-xl px-4 py-2.5 flex items-center justify-between", diff > 0 ? "bg-coral/10" : "bg-ok/10")}>
                        <span className="text-[13px] font-semibold">{diff >= 0 ? L("ลูกค้าจ่ายเพิ่ม", "Customer pays", "顾客补付") : L("ทอนคืนลูกค้า", "Refund customer", "退还顾客")}</span>
                        <span className={clsx("text-xl font-bold tnum", diff > 0 ? "text-coral" : "text-ok")}>{formatTHB(Math.abs(diff))}</span>
                      </div>
                    ) : null}
                  </Card>
                ) : null}
                {outcome === "refund" || exNeedsMethod ? (
                  <Card data-guide="pos-return-method" className="p-4 space-y-2">
                    <p className="text-sm font-semibold">{outcome === "refund" ? L("คืนเงินทาง", "Refund via", "退款方式") : L("ทอนส่วนต่างทาง", "Refund the difference via", "差价退还方式")}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(live ? LIVE_REFUND : (["cash", "bank_transfer", "credit_card", "store_credit"] as PaymentMethod[])).map((m) => (
                        <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={method === m}
                          className={clsx("min-h-[48px] px-3 rounded-xl border text-[13px] font-medium", method === m ? "border-brand bg-brand/10 text-ink" : "border-line bg-surface text-muted")}>{methodLabel(m)}</button>
                      ))}
                    </div>
                  </Card>
                ) : null}
                {outcome === "exchange" ? <p className="text-[11.5px] text-muted">{L("ระบบกลางคิดยอดจริงอีกครั้งตอนยืนยันและตอนขายของใหม่", "The server recalculates on confirm and at checkout", "服务器在确认及结算时重新计算")}</p> : null}
              </div>
            ) : null}
          </div>

          {/* ================= ขวา: บริบทตามขั้น ================= */}
          <aside className="min-w-0 space-y-4 xl:sticky xl:top-4">
            {done || step === 1 ? sideStart : wide ? summary : null}
          </aside>
        </div>

        {/* ================= ล่าง: ประวัติเต็มความกว้าง ================= */}
        {live && srvItems.length && (step === 1 || done) ? (
          <section className="space-y-2 min-w-0">
            <PosGrid<ServerReturn> id="returns-history-v2" rows={hRows} rowKey={(x) => x.id} cols={histCols} openKey="no" onOpen={(x) => setDetail(x)} actions={histActions}
              defaultHidden={["reason"]} maxH="max-h-[60vh]"
              toolbar={<div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0 mr-2">
                <p className="text-sm font-semibold">{L("รายการคืน/เปลี่ยน 30 วัน", "Returns & exchanges · 30 days", "30天退换记录")} <span className="text-[11px] font-normal text-muted">({hRows.length}/{srvItems.length})</span></p>
                <Chips value={hType} set={setHType} opts={[["refund", L("คืนเงิน", "Refund", "退款")], ["exchange", L("เปลี่ยน", "Exchange", "换货")], ["claim", L("เคลม", "Claim", "保修")], ["void", L("ยกเลิกบิล", "Void", "作废")]]} />
                <Chips value={hStatus} set={setHStatus} opts={[["pending", L("รออนุมัติ", "Pending", "待审批")], ["awaiting", L("รอขายของใหม่", "Awaiting sale", "待售")], ["done", L("เสร็จ", "Done", "完成")], ["rejected", L("ปฏิเสธ", "Rejected", "拒绝")], ["over", L("เกินนโยบาย", "Over window", "超期")]]} />
                <select value={hReason} onChange={(e) => setHReason(e.target.value)} className="input !h-8 !w-auto text-[12px]" aria-label={t.returns.reason}><option value="">{L("ทุกเหตุผล", "All reasons", "全部原因")}</option>{[...new Set(srvItems.map((x) => x.reason_code ?? ""))].filter(Boolean).map((c) => <option key={c} value={c}>{reasonLabel(c)}</option>)}</select>
                <select value={hMethod} onChange={(e) => setHMethod(e.target.value)} className="input !h-8 !w-auto text-[12px]" aria-label={L("วิธีคืนเงิน", "Refund method", "退款方式")}><option value="">{L("ทุกวิธีคืนเงิน", "All methods", "全部方式")}</option>{[...new Set(srvItems.map((x) => x.refund_method ?? ""))].filter(Boolean).map((m) => <option key={m} value={m}>{methodLabel(m)}</option>)}</select>
                <div className="relative"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><Input value={hq} onChange={(e) => setHq(e.target.value)} placeholder={L("RT / บิล / SKU / SN", "RT / bill / SKU / SN", "单号/SKU/SN")} className="!h-8 pl-8 !w-[180px] text-[12px]" /></div>
              </div>}
              exportName="returns-exchanges" exportTitle={L("คืน/เปลี่ยนสินค้า 30 วัน", "Returns & exchanges", "退换货")} share
              empty={L("ไม่พบรายการตามตัวกรอง", "No rows match the filters", "无符合筛选的记录")} />
          </section>
        ) : !live && history.length && step === 1 ? (
          <Card className="p-3 text-[12px] text-muted">{L(`ประวัติคืนในเครื่อง ${history.length} รายการ`, `${history.length} returns on this device`, `本机 ${history.length} 条退货`)}</Card>
        ) : null}
      </div>

      {/* ===== จอเล็ก/แท็บเล็ต: แถบล่าง + แผ่นสรุป ===== */}
      {!done && step > 1 && order && !wide ? (
        <>
          {sheet ? <div className="fixed inset-0 z-30 bg-black/30" onClick={() => setSheet(false)} /> : null}
          <div className="fixed bottom-0 inset-x-0 z-40 border-t border-line bg-surface/95 backdrop-blur pb-[max(env(safe-area-inset-bottom),12px)]">
            {sheet ? <div className="max-h-[70vh] overflow-auto px-4 pt-3">{summary}</div> : null}
            <div className="px-4 pt-3 flex items-center gap-2">
              <Button variant="ghost" className="!h-14 !px-3 shrink-0" onClick={() => setStep(step === 3 ? 2 : 1)} aria-label={L("ย้อนกลับ", "Back", "返回")}><ArrowLeft size={18} /></Button>
              <button type="button" onClick={() => setSheet((v) => !v)} className="flex-1 min-w-0 text-left leading-tight rounded-xl px-2 py-1 hover:bg-surface2" aria-expanded={sheet}>
                <span className="block text-[11px] text-muted truncate">{sheet ? "▾" : "▴"} {outcome ? bigLabel : L("มูลค่าคืน", "Return value", "退货额")} · {selUnits} {L("ชิ้น", "pcs", "件")}</span>
                <span className={clsx("block text-lg font-bold tnum truncate", outcome === "exchange" && diff > 0 ? "text-coral" : "text-ink")}>{formatTHB(outcome ? bigValue : returnValue)}</span>
                {hint ? <span className="block text-[11px] text-warn truncate">{hint}</span> : null}
              </button>
              <div className="shrink-0 w-[44%] sm:w-[260px]">{primaryBtn}</div>
            </div>
          </div>
        </>
      ) : null}

      {/* ===== รายละเอียดคำขอ ===== */}
      <Drawer open={Boolean(detail)} onClose={() => setDetail(null)} width="md" title={detail ? <span className="font-mono">{detail.return_no}</span> : ""} subtitle={detail?.orders?.order_no ?? ""}
        badge={detail ? <Badge tone={statusTone(detail)}>{statusText(detail)}</Badge> : null}>
        {detail ? (
          <div className="p-5 space-y-4">
            <div className="rounded-2xl border border-line divide-y divide-line/60 px-4">
              <DetailRow label={L("ประเภท", "Type", "类型")}>{detail.kind === "void" ? L("ยกเลิกบิล", "Void", "作废") : outcomeLabel(detail.type)}</DetailRow>
              <DetailRow label={t.returns.reason}>{reasonLabel(detail.reason_code)}</DetailRow>
              <DetailRow label={L("มูลค่าคืน", "Return value", "退货额")}>{formatTHB(detail.refund_amount)}</DetailRow>
              {detail.type === "exchange" ? <>
                <DetailRow label={L("เครดิตที่ใช้ในบิลใหม่", "Credit used", "已抵扣")}>{formatTHB(detail.exchange_credit)}</DetailRow>
                <DetailRow label={L("เก็บเพิ่ม / ทอน", "Collected / refunded", "补收/退还")}>{formatTHB(detail.exchange_collect)} / {formatTHB(detail.exchange_refund)}</DetailRow>
                <DetailRow label={L("บิลใหม่", "New bill", "新单")}>{detail.new_order ? <span className="font-mono">{detail.new_order.order_no}</span> : "—"}</DetailRow>
              </> : <DetailRow label={t.payment.method}>{methodLabel(detail.refund_method)}</DetailRow>}
              <DetailRow label="JST">{detail.jst_state === "pending" ? L("รอทำรับคืนใน JST", "Awaiting JST", "待JST") : detail.jst_state === "done" ? L("ทำใน JST แล้ว", "Done in JST", "已处理") : "—"}</DetailRow>
              <DetailRow label={t.common.date}>{new Date(detail.created_at).toLocaleString(dateLocale)}</DetailRow>
            </div>
            <div className="rounded-2xl border border-line divide-y divide-line/60">
              {detail.return_items.map((it, i) => (
                <div key={i} className="px-3 py-2.5 text-xs flex items-start gap-2">
                  <div className="flex-1 min-w-0"><p className="font-medium">{it.name}</p><p className="font-mono text-[10px] text-muted">{it.sku}{it.serials?.length ? ` · SN ${it.serials.join(", ")}` : ""}</p><p className="text-[10px] text-muted">{condLabel(it.condition)}</p></div>
                  <span className="tnum">×{Number(it.qty)}</span><span className="tnum w-20 text-right">{formatTHB(it.line_total, false)}</span>
                </div>
              ))}
              {detail.return_exchange_lines.map((l) => (
                <div key={l.seq} className="px-3 py-2.5 text-xs flex items-start gap-2 bg-brand/5">
                  <RefreshCcw size={13} className="text-brand mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0"><p>{l.from_sku ? <>{l.from_sku}{l.from_serial ? ` (${l.from_serial})` : ""} → </> : "+ "}<b>{l.to_sku}</b>{(l.sold_serial ?? l.to_serial) ? ` (${l.sold_serial ?? l.to_serial})` : ""}</p><p className="text-[10px] text-muted">{l.to_name}</p></div>
                  <span className={clsx("tnum", l.price_diff > 0 ? "text-coral" : "text-ok")}>{l.price_diff > 0 ? "+" : ""}{formatTHB(l.price_diff, false)}</span>
                </div>
              ))}
            </div>
            {detail.reason_note ? <div className="rounded-xl bg-surface2 px-3 py-2 text-xs text-muted">{detail.reason_note}</div> : null}
            {detail.decided_note ? <div className="rounded-xl bg-surface2 px-3 py-2 text-xs"><span className="text-muted">{L("หมายเหตุผู้อนุมัติ", "Approver note", "审批备注")}: </span>{detail.decided_note}</div> : null}
            {detail.status === "completed" && detail.exchange_state === "awaiting_sale" ? <Button variant="primary" className="w-full !h-12" onClick={() => { setDetail(null); resumeFrom(detail); }}><ShoppingCart size={16} />{L("ขายของใหม่ต่อ", "Sell replacement", "结算新品")}</Button> : null}
            <p className="text-[11px] text-muted flex items-center gap-1"><Clock size={11} />{L("ดูรายงานทั้งหมดที่ หลังบ้าน › ยอดขาย › คืน/เปลี่ยนสินค้า", "Full report: Back office › Sales › Returns", "完整报表见后台")}</p>
          </div>
        ) : null}
      </Drawer>

      <ApprovalModal request={approvalReq} onClose={() => setApprovalReq(null)} onApproved={(approver) => void submitLocal(approver.id)} />
    </PosPage>
  );
}
