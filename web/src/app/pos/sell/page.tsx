"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { nanoid } from "nanoid";
import {
  Search, Plus, Minus, Trash2, Percent, Barcode, Inbox, PauseCircle, PlayCircle,
  UserRound, AlertTriangle, PackageX, Tag, UserPlus, Phone, ChevronRight, X, Star, Wallet, Ticket, Gift, Package, Maximize2, Minimize2, Store, Sparkles, CheckCircle2,
  Loader2,
  Car, RefreshCw,
  RefreshCcw, PackagePlus,
} from "lucide-react";
import { PendingItemModal, PENDING_APPROVAL_OVER, type PendingItemInput } from "@/components/pos/pending-item-modal";
import { FilmJobModal, loadPosFilmConfig } from "@/components/pos/film-job-modal";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { usePriceBook, priceEntry, priceOf, refreshPriceBook } from "@/lib/pricing/price-book";
import { useCart } from "@/lib/store/cart";
import { useToast } from "@/components/toast-host";
import {
  listProducts, listCategories, stockForBranch, employeesAtBranch, commitSale,
  getBranch, holdBill, listHolds, removeHold, currentShift, validateCoupon,
  fetchActiveGiftCampaigns, fetchBrandWallet, listBrands, type GiftCampaign,
  listReservedOrders, deliverOrder, cancelReservedOrder, expireReservations,
  listPromoCampaigns, promoDiscount, type PromoCampaign,
} from "@/lib/data/repo";
import { computeCampaignGifts, giftSig, type GiftSlot } from "@/lib/promo/gifts";
import type { Branch, CartLine, Category, Employee, LineCampaign, Order, Product, StockLevel, PaymentEntry } from "@/lib/types";
import { availableQty } from "@/lib/stock";
import { formatTHB, lineTotal, lineCampaignDiscount, lineManualDiscount, round2 } from "@/lib/money";
import { can, discountLimit, discountApprovalLevel, needsApproval } from "@/lib/permissions";
import { Button, Card, EmptyState, Input, Select, Badge, Modal, Segmented, Avatar } from "@/components/ui";
import { DeferredSaleModal } from "@/components/pos/deferred-sale-modal";
import { PaymentModal } from "@/components/pos/payment-modal";
import { DiscountModal, SerialModal, type PrintStatus } from "@/components/pos/sale-modals";
import { resolveSerial } from "@/lib/data/serials";
import { ReceiptPreview } from "@/components/pos/receipt-preview";
import { ApprovalModal, type ApprovalRequestInput } from "@/components/pos/approval-modal";
import { pushDisplay, type DisplayPayload } from "@/lib/customer-display";
import { CustomerPicker } from "@/components/pos/customer-picker";
import { BranchSwitcher } from "@/components/pos/branch-switcher";
import { receiptLink } from "@/lib/receipt-link";
import { maxRedeemablePoints, POINT_VALUE_THB } from "@/lib/loyalty";
import { checkoutRequest, checkoutIdentity, clearCheckoutIdentity } from "@/lib/checkout";
import { useExchange } from "@/lib/store/exchange";
import { refreshBranchSnapshot } from "@/lib/offline/refresh";
import { isLiveMode } from "@/lib/supabase/client";
import { uuidv4 } from "@/lib/uuid";
import { buildReceipt } from "@/lib/printing/receipt";
import { loadBranchReceipt, cachedBranchReceipt, type BranchReceipt } from "@/lib/receipt-template-client";
import { owSerialGate, OwSerialDialogHost } from "@/components/pos/ow-serial-dialog";
import { printEscPos, openCashDrawer } from "@/lib/printing/bridge";
import type { HeldBill } from "@/lib/offline/db";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { pollWhileVisible } from "@/lib/poll";

const COMPANY = {
  name_th: "บริษัท เอส เอช ดี เทคโนโลยี จำกัด",
  tax_id: "0000000000000",
  address: "กรุงเทพมหานคร",
  phone: "02-000-0000",
};

export default function SellPage() {
  const { t, locale, pick } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const session = useSession();
  const cart = useCart();
  const exchangeCtx = useExchange((x) => x.ctx), clearExchange = useExchange((x) => x.clear);
  const priceBook = usePriceBook(); // อ่านเพื่อให้การ์ดสินค้าแสดงราคาช่วงเวลาล่าสุด
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stock, setStock] = useState<Map<string, StockLevel>>(new Map());
  const [staff, setStaff] = useState<Employee[]>([]);
  const [branch, setBranch] = useState<Branch>();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("all");
  // สาขาหลายแบรนด์: กรองตามแบรนด์ + ชื่อแบรนด์บนการ์ด (แบรนด์มาจากสินค้า — สแกน SN ก็รู้ว่าแบรนด์อะไร)
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [brandNames, setBrandNames] = useState<Map<string, string>>(new Map());
  const [snBusy, setSnBusy] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const [deferredMode,setDeferredMode]=useState(false);
  // สินค้าที่ยังไม่มี SKU ในระบบ (0161): ฟอร์มเพิ่ม + รายการที่รอหัวหน้าอนุมัติก่อนใส่ตะกร้า
  const [pendingOpen,setPendingOpen]=useState(false),[pendingText,setPendingText]=useState("");
  const pendingAdd=useRef<PendingItemInput|null>(null);
  const [deferredOpen,setDeferredOpen]=useState(false);
  const [filmOpen, setFilmOpen] = useState(false);
  const [filmRollIds, setFilmRollIds] = useState<Set<string>>(new Set());
  const [payOpen, setPayOpen] = useState(false);
  const checkoutId = useRef<string | null>(null);
  const [checkoutPreparing, setCheckoutPreparing] = useState(false);
  const [restoredPayments,setRestoredPayments]=useState<PaymentEntry[] | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [lineDiscountId, setLineDiscountId] = useState<string | null>(null);
  const [billDiscountOpen, setBillDiscountOpen] = useState(false);
  const [serialLineId, setSerialLineId] = useState<string | null>(null);
  const [approvalReq, setApprovalReq] = useState<ApprovalRequestInput | null>(null);
  const pendingDiscount = useRef<{ lineId: string | null; percent: number; amount: number } | null>(null);

  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  // แต้มสะสม: พรีวิวก่อนชำระ (สูตรเดียวกับ DB) + แต้มที่ได้จริงหลังขาย (จาก loyalty_ledger)
  const [earnPreview, setEarnPreview] = useState<{ points: number; parts: { label: string; points: number }[]; reason?: string } | null>(null);
  const [earnedActual, setEarnedActual] = useState<number | null>(null);
  const [printStatus, setPrintStatus] = useState<PrintStatus>("idle");
  const [printError, setPrintError] = useState<string | null>(null);
  const [holds, setHolds] = useState<HeldBill[]>([]);
  const [reserveMode, setReserveMode] = useState(false); // ส่งทีหลัง (จองของ)
  // โหมดจริง: ลูกค้าจ่ายเต็มแล้วมารับของทีหลัง (ไม่รับมัดจำ) — บิลปิดปกติ + รายการรอรับ (0077)
  const [pickupLater, setPickupLater] = useState(false), [pickupDue, setPickupDue] = useState("");
  const [resvOpen, setResvOpen] = useState(false); const [resvOrders, setResvOrders] = useState<Order[]>([]);
  const [holdOpen, setHoldOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [cartExpanded, setCartExpanded] = useState(false);
  const [brandLogo, setBrandLogo] = useState<string | null>(null);
  const [brandName, setBrandName] = useState<string | null>(null);
  const [receiptTpl, setReceiptTpl] = useState<BranchReceipt | null>(null); // แม่แบบใบเสร็จของแบรนด์สาขานี้ (0171)
  const [banners, setBanners] = useState<DisplayPayload["banners"]>([]);
  const [promos, setPromos] = useState<PromoCampaign[]>([]);
  const [promoOpen, setPromoOpen] = useState(false); // การ์ดเลือกแคมเปญส่วนลด
  const [promoShowAll, setPromoShowAll] = useState(false); // ดูภาพรวม (ทุกแคมเปญ)
  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [couponChecking, setCouponChecking] = useState(false);
  const [giftLoadError,setGiftLoadError]=useState("");
  const [giftReload,setGiftReload]=useState(0);
  const [giftCampaigns, setGiftCampaigns] = useState<GiftCampaign[]>([]);
  // สินค้าของแถมจากเซิร์ฟเวอร์ (ทุกแบรนด์) + แบรนด์ที่สาขานี้ขาย (branch_brands) — รองรับของแถมข้ามแบรนด์
  const [giftProducts, setGiftProducts] = useState<Product[]>([]);
  const [branchBrandIds, setBranchBrandIds] = useState<string[] | null>(null);
  const [giftWarns, setGiftWarns] = useState<string[]>([]);
  // ของแถมแบบเลือก 1 จากกลุ่ม: ตัวที่พนักงานกดเปลี่ยน (ช่อง → สินค้า) + ช่องทั้งหมดไว้แสดงตัวเลือก
  const [giftChoice, setGiftChoice] = useState<Record<string, string>>({}), [giftSlots, setGiftSlots] = useState<GiftSlot[]>([]);

  const employee = session.employee;
  const branchId = session.branchId;
  const totals = cart.totals();

  // ------------------------------------------------------------------
  // โหลดข้อมูล
  // ------------------------------------------------------------------
  const reloadStock = useCallback(async () => {
    if (!branchId) return;
    setStock(await stockForBranch(branchId));
  }, [branchId]);

  useEffect(()=>{
    const refresh=()=>void reloadStock();
    window.addEventListener("pos-data-refreshed",refresh);
    return ()=>window.removeEventListener("pos-data-refreshed",refresh);
  },[reloadStock]);

  useEffect(() => {
    if (!branchId) return;
    void (async () => {
      const [p, c, s, b, sh] = await Promise.all([
        listProducts(), listCategories(), employeesAtBranch(branchId), getBranch(branchId), currentShift(branchId),
      ]);
      setProducts(p);
      setCategories(c);
      setStaff(s);
      setBranch(b);
      session.setShift(sh ?? null);
      await reloadStock();
      setHolds(await listHolds(branchId));
      await expireReservations(branchId); // ปล่อยจองที่หมดอายุ
      setResvOrders(await listReservedOrders([branchId]));
      setPromos(await listPromoCampaigns(branchId, session.channel));
      if (!cart.defaultSalespersonId && employee) cart.setDefaultSalesperson(employee.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  // payload พื้นฐานสำหรับจอลูกค้า (ใช้ซ้ำทั้งตอนตะกร้าและตอนชำระเงิน)
  const displayBase = useCallback(() => ({
    branchName: branch ? pick({ th: branch.name_th, en: branch.name, zh: branch.name }) : undefined,
    brandName: brandName ?? undefined,
    brandLogo: brandLogo ?? undefined,
    banners,
    lines: cart.lines.map((l) => ({ lineId: l.lineId, name: l.name, qty: l.qty, unit_price: l.unit_price, image_url: l.image_url ?? skuImageUrl(l.sku), sku: l.sku, is_gift: !!l.is_gift })),
    subtotal: totals.subtotal,
    discount: totals.discountTotal,
    coupon: totals.couponAmount,
    redeem: totals.redeemAmount,
    vat: totals.vatAmount,
    grandTotal: totals.grandTotal,
  }), [branch, brandName, brandLogo, banners, pick, cart.lines, totals.subtotal, totals.discountTotal, totals.couponAmount, totals.redeemAmount, totals.vatAmount, totals.grandTotal]);

  // ส่งข้อมูลไปจอลูกค้าทุกครั้งที่ตะกร้าเปลี่ยน (เว้นตอนเปิดหน้าชำระเงิน — ให้ modal คุมจอ)
  useEffect(() => {
    if (payOpen) return;
    pushDisplay({ state: cart.lines.length ? "cart" : "idle", ...displayBase() });
  }, [payOpen, displayBase, cart.lines.length]);

  // ------------------------------------------------------------------
  // ของแถมอัตโนมัติจากแคมเปญ
  // ------------------------------------------------------------------
  const productBySku = useMemo(() => {
    const m = new Map<string, Product>();
    // ของแถมข้ามแบรนด์ที่ไม่มีในแคตตาล็อกเครื่อง → ใช้แถวจากเซิร์ฟเวอร์ (แคตตาล็อกเครื่องมาก่อนถ้ามี)
    for (const p of giftProducts) m.set(p.sku, p);
    for (const p of products) m.set(p.sku, p);
    return m;
  }, [products, giftProducts]);

  // โลโก้/ชื่อแบรนด์ของสาขา (ขึ้นบนบิล + จอลูกค้า)
  useEffect(() => {
    if (!branch?.brand_id) { setBrandLogo(null); setBrandName(null); return; }
    let alive = true;
    void listBrands().then((bs) => {
      if (!alive) return;
      const b = bs.find((x) => x.id === branch.brand_id);
      setBrandLogo(b?.logo_url ?? null);
      setBrandName(b ? pick({ th: b.name_th, en: b.name, zh: b.name_zh ?? b.name }) : null);
    });
    return () => { alive = false; };
  }, [branch?.brand_id, pick]);

  // แม่แบบใบเสร็จของสาขา (โลโก้/ข้อมูลบริษัท/ช่องที่แสดง/เงื่อนไข) — ออฟไลน์ใช้ที่จำไว้
  useEffect(() => {
    if (!branch?.id) { setReceiptTpl(null); return; }
    let alive = true;
    setReceiptTpl(cachedBranchReceipt(branch.id));
    if (isLiveMode()) void loadBranchReceipt(branch.id).then((v) => { if (alive && v) setReceiptTpl(v); });
    return () => { alive = false; };
  }, [branch?.id]);

  useEffect(() => {
    let alive = true;
    void listBrands().then((bs) => { if (alive) setBrandNames(new Map(bs.map((b) => [b.id, pick({ th: b.name_th, en: b.name, zh: b.name_zh ?? b.name })]))); });
    return () => { alive = false; };
  }, [pick]);

  // แบนเนอร์จอลูกค้า (ตามแบรนด์ของสาขา) — public read
  useEffect(() => {
    let alive = true;
    const load = () => void fetch(`/api/display-banners?brand=${branch?.brand_id ?? ""}`, { cache: "no-store" })
      .then((r) => r.json()).then((j) => { if (alive) setBanners(j.banners ?? []); }).catch(() => undefined);
    load();
    // แก้แบนเนอร์จากหน้าตั้งค่า/หลังบ้านในเครื่องนี้ → โหลดใหม่ทันที · เครื่องอื่นได้ภายใน 5 นาที
    const onStorage = (e: StorageEvent) => { if (e.key === "shdpos.banners-updated") load(); };
    window.addEventListener("storage", onStorage);
    const stopPoll = pollWhileVisible(load, 5 * 60_000);
    return () => { alive = false; window.removeEventListener("storage", onStorage); stopPoll(); };
  }, [branch?.brand_id]);

  // โหลดยอดกระเป๋าแบรนด์ของสาขา เมื่อผูกลูกค้า (แต้ม/เครดิตแยกตามแบรนด์)
  useEffect(() => {
    const brandId = branch?.brand_id;
    if (!cart.customerId || !brandId) return;
    let alive = true;
    void fetchBrandWallet(cart.customerId, brandId).then((w) => { if (alive) cart.setWallet(w.points, w.store_credit); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.customerId, branch?.brand_id]);

  // ดึงแคมเปญของแถมที่ใช้ได้กับสาขา/ช่องทางนี้
  useEffect(() => {
    if (!branchId) { setGiftCampaigns([]); setGiftProducts([]); setBranchBrandIds(null); return; }
    let alive = true;
    const load=()=>void fetchActiveGiftCampaigns(branchId,session.channel,cart.customerId).then(r=>{if(alive){setGiftCampaigns(r.campaigns);setGiftProducts(r.giftProducts);setBranchBrandIds(r.branchBrandIds);setGiftLoadError("");}}).catch(error=>{if(alive)setGiftLoadError(error instanceof Error?error.message:L("อ่านสิทธิ์ของแถมไม่สำเร็จ", "Failed to load gift eligibility", "读取赠品资格失败"))});
    load();const stopPoll=pollWhileVisible(()=>{if(!checkoutId.current)load()},30000);
    return () => { alive = false;stopPoll(); };
  }, [branchId, session.channel,cart.customerId,giftReload]);

  // ประเมินตะกร้า → เติม/ปรับของแถมอัตโนมัติ (บรรทัดของแถม = gift_source 'campaign')
  const hasPendingSku = cart.lines.some((l) => !!l.pending_sku);
  useEffect(() => {
    if(deferredMode)return;
    // มีสินค้ารอผูก SKU → บิลนี้ปิดผ่าน "ขายก่อน" ซึ่งยังไม่รองรับของแถม → ถอดของแถมแคมเปญออก
    if (hasPendingSku) { if (cart.lines.some((l) => l.gift_source === "campaign")) cart.setCampaignGifts([]); if (giftSlots.length) setGiftSlots([]); return; }
    if (!giftCampaigns.length) {
      if (cart.lines.some((l) => l.gift_source === "campaign")) cart.setCampaignGifts([]);
      if (giftWarns.length) setGiftWarns([]);
      if (giftSlots.length) setGiftSlots([]);
      return;
    }
    const saleLines = cart.lines.filter((l) => l.gift_source !== "campaign");
    const { gifts, warnings, slots } = computeCampaignGifts(
      saleLines,
      giftCampaigns,
      (sku) => productBySku.get(sku),
      (pid) => availableQty(stock.get(pid)),
      giftChoice,
    );
    setGiftSlots(slots);
    if (giftSig(gifts) !== giftSig(cart.lines)) cart.setCampaignGifts(gifts);
    setGiftWarns((prev) => (prev.join("|") === warnings.join("|") ? prev : warnings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.lines, giftCampaigns, productBySku, stock,deferredMode,giftChoice,hasPendingSku]);

  useEffect(()=>{
    const refresh=()=>void listProducts().then(setProducts);
    window.addEventListener("pos-catalog-refreshed",refresh);
    return ()=>window.removeEventListener("pos-catalog-refreshed",refresh);
  },[]);

  // ------------------------------------------------------------------
  // สินค้าที่แสดง — เฉพาะแบรนด์ของสาขา + ค้นหา
  // ------------------------------------------------------------------
  const branchProducts = useMemo(() => {
    if (!branch) return [];
    return products.filter((p) => {
      if(deferredMode)return true;
      if (!p.is_active) return false;
      if (p.kind === "service" || p.kind === "fee") return true;
      // สาขาหลายแบรนด์: แสดงสินค้าทุกแบรนด์ที่สาขาขาย (แบรนด์หลัก + branch_brands)
      return stock.has(p.id) || p.brand_id === branch.brand_id || (!!p.brand_id && !!branchBrandIds?.includes(p.brand_id));
    });
  }, [products, branch, stock,deferredMode,branchBrandIds]);

  // งานติดฟิล์มรถ: โหลดค่าตั้ง → ม้วนฟิล์ม (ซ่อนจากหน้าขายสินค้า — ขายผ่านงานติดฟิล์มเท่านั้น) · ปุ่มแสดงเมื่อสาขาขายแบรนด์ฟิล์มหรือมีม้วนในสต๊อก
  //   เซิร์ฟเวอร์ตัดสิน available ครั้งเดียว (ไม่ขึ้นกับสต๊อก/ของแถมที่โหลดไม่พร้อมกัน) · โหลดล้ม = ลองใหม่เอง · กลับมาที่หน้าต่าง = ตรวจใหม่
  const [filmAvailable, setFilmAvailable] = useState(false);
  useEffect(() => {
    if (!branchId || !isLiveMode()) { setFilmRollIds(new Set()); setFilmAvailable(false); return; }
    setFilmAvailable(false); // เปลี่ยนสาขา → ซ่อนจนรู้ผลของสาขาใหม่
    let alive = true, timer: ReturnType<typeof setTimeout> | undefined, tries = 0;
    const load = (force = false) => {
      loadPosFilmConfig(branchId, force).then((c) => {
        if (!alive) return;
        setFilmRollIds(new Set(c.roll_ids ?? []));
        setFilmAvailable(!!c.available);
      }).catch(() => {
        // ไม่ซ่อนปุ่มทันทีเมื่อโหลดล้มชั่วคราว — ลองใหม่ 3, 6, 12 … วินาที (สูงสุด 60)
        if (alive) timer = setTimeout(() => load(true), Math.min(60_000, 3000 * 2 ** tries++));
      });
    };
    load();
    const onFocus = () => load(true);
    window.addEventListener("focus", onFocus);
    return () => { alive = false; if (timer) clearTimeout(timer); window.removeEventListener("focus", onFocus); };
  }, [branchId]);

  // แบรนด์ที่มีสินค้าในสาขานี้ (แสดงชิปเมื่อมี ≥ 2 แบรนด์)
  const branchBrandList = useMemo(() => {
    const ids = [...new Set(branchProducts.map((p) => p.brand_id).filter((x): x is string => !!x))];
    return ids.map((id) => ({ id, name: brandNames.get(id) ?? "—", n: branchProducts.filter((p) => p.brand_id === id).length })).sort((a, b) => b.n - a.n);
  }, [branchProducts, brandNames]);
  const multiBrand = branchBrandList.length > 1;
  useEffect(() => { if (brandFilter !== "all" && !branchBrandList.some((b) => b.id === brandFilter)) setBrandFilter("all"); }, [branchBrandList, brandFilter]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return branchProducts
      .filter((p) => !filmRollIds.has(p.id))
      .filter((p) => q || p.unit_condition !== "spare") // อะไหล่: ไม่แสดงในหน้าปกติ — พิมพ์ค้นหา/สแกนถึงเห็น
      .filter((p) => (brandFilter === "all" ? true : p.brand_id === brandFilter))
      .filter((p) => (categoryId === "all" ? true : p.category_id === categoryId))
      .filter((p) => {
        if (!q) return true;
        return (
          p.sku.toLowerCase().includes(q) ||
          p.name_th.toLowerCase().includes(q) ||
          (p.name_en ?? "").toLowerCase().includes(q) ||
          (p.name_zh ?? "").includes(q) ||
          p.barcodes.some((b) => b.includes(q))
        );
      })
      .slice(0, 120);
  }, [branchProducts, query, categoryId, brandFilter, filmRollIds]);

  // SKU ที่อยู่ในแคมเปญของแถม (ร่วมรายการ/ของแถม) → แสดงป้าย "โปร"
  const promoSkus = useMemo(() => {
    const s = new Set<string>();
    for (const c of giftCampaigns) {
      for (const sku of c.eligible_skus) s.add(sku);
      for (const g of c.gift_skus) s.add(g.sku);
    }
    return s;
  }, [giftCampaigns]);

  // ------------------------------------------------------------------
  // เพิ่มสินค้า
  // ------------------------------------------------------------------
  // สภาพสินค้า (0117): ขายเป็นของใหม่ได้เฉพาะ normal — ตัวโชว์/ชำรุด/อะไหล่ ติดป้าย + เตือนก่อนขาย
  const condLabel = (p: Product): string | null => {
    const c = p.unit_condition ?? "normal";
    if (c === "normal") return null;
    const g = p.unit_grade ? ` ${L("เกรด", "grade", "等级")} ${p.unit_grade.toUpperCase()}` : "";
    return ({ display: L("ตัวโชว์", "Display unit", "展示机") + g, damaged: L("ชำรุด", "Damaged", "残次"), spare: L("อะไหล่", "Spare part", "配件"),
      sample: L("ตัวอย่าง", "Sample", "样品"), unreviewed: L("รอตรวจสภาพ", "Condition unverified", "待核查状态") } as Record<string, string>)[c] ?? c;
  };
  // สินค้าที่ถูกระงับขายในสาขานี้ (ทุกสาขา/เฉพาะสาขา) — เซิร์ฟเวอร์บล็อกจริงตอนจองสต๊อก · ที่นี่กันใส่ตะกร้า + แสดงป้าย
  const [blocked, setBlocked] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    if (!branchId || !isLiveMode()) { setBlocked(new Map()); return; }
    let alive = true;
    const load = () => void fetch(`/api/pos/sale-blocks?branch_id=${branchId}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
      .then((j: { blocks?: { product_id: string; reason: string }[] } | null) => { if (alive && j?.blocks) setBlocked(new Map(j.blocks.map((b) => [b.product_id, b.reason]))); }).catch(() => {});
    load(); const stopPoll = pollWhileVisible(load, 60000);
    return () => { alive = false; stopPoll(); };
  }, [branchId]);
  const addProduct = useCallback(
    (p: Product) => {
      const why = blocked.get(p.id);
      if (why) { toast.push({ tone: "danger", title: L("สินค้านี้ถูกระงับขายที่สาขานี้", "This product is blocked at this branch", "该商品在本店停售"), body: `${p.name_th} — ${why}` }); return; }
      const sl = stock.get(p.id);
      if (p.is_stocked && sl && availableQty(sl) <= 0) {
        toast.push({ tone: "warn", title: t.pos.outOfStock, body: p.name_th });
      }
      const cl = condLabel(p);
      if (cl) toast.push({ tone: "warn", title: L(`ไม่ใช่ของใหม่: ${cl}`, `Not new: ${cl}`, `非全新：${cl}`),
        body: L("แจ้งสภาพสินค้าให้ลูกค้าทราบก่อนชำระเงิน", "Tell the customer the item's condition before payment", "付款前请告知顾客商品状态") + (p.unit_condition_source === "code" ? L(" · สภาพอ่านจากรหัสสินค้า (ยังไม่ยืนยัน)", " · read from SKU code (unconfirmed)", " · 由编码判断（未确认）") : "") });
      cart.addProduct(p);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stock, t.pos.outOfStock, locale, blocked]
  );

  function onSearchEnter() {
    const q = query.trim();
    if (!q) return;
    const hit =
      branchProducts.find((p) => p.barcodes.includes(q)) ??
      branchProducts.find((p) => p.sku.toLowerCase() === q.toLowerCase());
    if (hit) {
      addProduct(hit);
      setQuery("");
      return;
    }
    if (visible.length === 1) {
      addProduct(visible[0]);
      setQuery("");
      return;
    }
    // ไม่ตรง SKU/บาร์โค้ด → ลองเป็น SN: รู้เลยว่าสินค้าอะไร แบรนด์อะไร แล้วใส่ตะกร้าพร้อม SN
    if (!visible.length && isLiveMode() && branchId && q.length >= 4) void addBySerial(q);
  }

  async function addBySerial(sn: string) {
    if (cart.lines.some((l) => (l.serials ?? []).some((x) => x.toUpperCase() === sn.toUpperCase()))) {
      toast.push({ tone: "warn", title: L(`SN ${sn} อยู่ในตะกร้าแล้ว`, `SN ${sn} is already in the cart`, `SN ${sn} 已在购物车中`) }); return;
    }
    setSnBusy(true);
    try {
      const r = await fetch(`/api/pos/serial-lookup?branch_id=${encodeURIComponent(branchId!)}&sn=${encodeURIComponent(sn)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (!j.found) { toast.push({ tone: "warn", title: L(`ไม่พบสินค้า/SN “${sn}”`, `No product or SN “${sn}”`, `未找到商品或 SN “${sn}”`) }); return; }
      const label = `${j.sku ?? ""}${j.brand_name ? ` · ${j.brand_name}` : ""}`;
      if (j.status === "sold") { toast.push({ tone: "danger", title: L(`SN ${sn} ขายออกไปแล้ว`, `SN ${sn} already sold`, `${sn} 已售出`), body: label }); return; }
      if (!j.brand_sold_here) { toast.push({ tone: "danger", title: L(`SN ${sn} เป็นสินค้าแบรนด์ ${j.brand_name ?? "—"} ซึ่งสาขานี้ไม่ได้ขาย`, `SN ${sn} is a ${j.brand_name ?? "—"} product, not sold at this branch`, `SN ${sn} 属于 ${j.brand_name ?? "—"}，本门店不销售`), body: label }); return; }
      // สาขาผูกคลังกลาง: ถาม OneWarehouse ว่าขายที่นี่ได้ไหม (ไม่ได้ = หน้าต่างบอกเหตุ + ขอโอนเข้าสาขา) · OW ยังไม่พร้อม = ใช้การตรวจของ POS
      const gate = j.sku ? await owSerialGate(branchId!, j.sku, j.serial_no ?? sn, j.product_id) : "skip";
      if (gate === "blocked") return;
      if (gate === "skip") {
        if (!j.at_branch) { toast.push({ tone: "danger", title: L(`SN ${sn} ไม่ได้อยู่ที่สาขานี้`, `SN ${sn} is not at this branch`, `SN ${sn} 不在本门店`), body: `${label}${j.branch_label ? ` — ${j.branch_label}` : ""}` }); return; }
        if (j.status && j.status !== "in_stock") {
          const st: Record<string, string> = { reserved: L("ถูกจองอยู่", "reserved", "已预留"), returned: L("รับคืนแล้ว รอตรวจ", "returned, pending check", "已退回待检"), transferred: L("โอนออกแล้ว", "transferred out", "已调出"), defective: L("ชำรุด/พักตรวจ", "defective / quarantined", "损坏/暂扣"), scrapped: L("ตัดจำหน่ายแล้ว", "written off", "已报废"), missing: L("สูญหาย", "missing", "丢失") };
          toast.push({ tone: "danger", title: L(`SN ${sn} ขายไม่ได้ — ${st[j.status] ?? j.status}`, `SN ${sn} can't be sold — ${st[j.status] ?? j.status}`, `SN ${sn} 不可销售 — ${st[j.status] ?? j.status}`), body: label }); return;
        }
      }
      const p = products.find((x) => x.id === j.product_id);
      if (!p) { toast.push({ tone: "warn", title: L("สินค้านี้ยังไม่อยู่ในเครื่อง — ซิงก์แคตตาล็อกแล้วลองใหม่", "Product not on this device yet — sync the catalog and retry", "商品尚未同步到本机 — 请同步目录后重试"), body: label }); return; }
      addProduct(p);
      const line = useCart.getState().lines.find((l) => l.product_id === p.id && !l.is_gift);
      if (line && p.track_serial && (line.serials ?? []).length < line.qty) useCart.getState().setLineSerials(line.lineId, [...(line.serials ?? []), j.serial_no]);
      setQuery("");
      toast.push({ tone: "ok", title: L(`เพิ่มจาก SN: ${p.sku}`, `Added from SN: ${p.sku}`, `已按 SN 添加：${p.sku}`), body: `${j.serial_no}${j.brand_name ? ` · ${j.brand_name}` : ""}` });
    } catch (e) {
      toast.push({ tone: "danger", title: L("ค้นหา SN ไม่สำเร็จ", "SN lookup failed", "SN 查询失败"), body: e instanceof Error ? e.message : String(e) });
    } finally { setSnBusy(false); }
  }

  useEffect(() => {
    if(!payOpen || !isLiveMode() || !branchId) return;
    const timer=setInterval(()=>{
      if(checkoutId.current) void checkoutRequest("renew",checkoutId.current,branchId).catch(error=>{
        setPayOpen(false);
        toast.push({tone:"danger",title:L("ต้องตรวจสอบการจองก่อนรับชำระต่อ","Reservation needs review","请检查预留"),body:error.message});
      });
    }, 180_000);
    return ()=>clearInterval(timer);
  },[payOpen,branchId]);

  // แต้มใกล้หมดอายุ (30 วัน) ของลูกค้าที่เลือก — เตือนพนักงานชวนใช้ก่อนหมด
  const [expiring, setExpiring] = useState<{ total: number; next_at: string | null; next_points: number } | null>(null);
  const [tier, setTier] = useState<{ code: string | null; name?: string; color?: string; multiplier?: number; next?: { name: string; remaining: number } | null } | null>(null);
  useEffect(() => {
    setExpiring(null); setTier(null);
    if (!cart.customerId || !isLiveMode()) return;
    let alive = true;
    fetch(`/api/pos/loyalty?expiring=${cart.customerId}&days=30${branchId ? `&branch_id=${branchId}` : ""}`, { cache: "no-store" }).then((r) => r.json()).then((j) => { if (!alive) return; if (j.expiring) setExpiring(j.expiring); if (j.tier) setTier(j.tier); }).catch(() => {});
    return () => { alive = false; };
  }, [cart.customerId, branchId]);

  // พรีวิวแต้ม (หน่วง 500ms หลังตะกร้าเปลี่ยน) — เฉพาะเมื่อเลือกลูกค้าแล้ว
  const earnKey = cart.customerId && branchId ? `${branchId}|${cart.customerId}|${totals.grandTotal}|${cart.redeemPoints}|${session.channel}|${cart.lines.map((l) => `${l.product_id}:${l.qty}:${l.is_gift ? 1 : 0}`).join(",")}` : "";
  useEffect(() => {
    if (!earnKey || !isLiveMode() || !cart.lines.length) { setEarnPreview(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/pos/loyalty", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
          body: JSON.stringify({ branch_id: branchId, channel: session.channel, customer_id: cart.customerId, grand_total: totals.grandTotal, redeem_points: cart.redeemPoints,
            items: cart.lines.filter((l) => l.product_id).map((l) => ({ product_id: l.product_id, qty: l.qty, is_gift: !!l.is_gift })) }) });
        const j = await r.json();
        if (alive && r.ok) setEarnPreview(j.result ?? null);
      } catch { /* ออฟไลน์: ไม่แสดง */ }
    }, 500);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earnKey]);
  // แต้มที่ได้จริงของบิลล่าสุด (คิดตอนบันทึกบิลเสร็จ — รอสั้น ๆ แล้วอ่าน)
  useEffect(() => {
    setEarnedActual(null);
    const id = lastOrder?.client_uuid;
    if (!id || !lastOrder?.customer_id || !isLiveMode()) return;
    let alive = true, tries = 0;
    const tick = async () => {
      try {
        const r = await fetch(`/api/pos/loyalty?client_uuid=${id}`, { cache: "no-store" });
        const j = await r.json();
        if (alive && r.ok && j.earned) { setEarnedActual(Number(j.earned.points) || 0); if (j.earned.points || tries > 3) return; }
      } catch { /* ลองใหม่ */ }
      if (alive && ++tries < 6) setTimeout(() => void tick(), 1500);
    };
    void tick();
    return () => { alive = false; };
  }, [lastOrder?.client_uuid, lastOrder?.customer_id]);

  async function beginCheckout(skipPromoCheck = false) {
    // มีสินค้าที่ยังไม่มี SKU ในระบบ → ปิดการขายแบบ "ขายก่อน · รอปิดบิล" (รับเงิน+พิมพ์ใบรับเงินได้ · หลังบ้านผูก SKU แล้วปิดบิลจริง)
    if(hasPendingSku){
      if(!isLiveMode()||(typeof navigator!=="undefined"&&!navigator.onLine)){toast.push({tone:"warn",title:L("สินค้าที่ยังไม่มีในระบบต้องบันทึกตอนออนไลน์","Items not in the system must be saved online","系统中尚无的商品须在线保存"),body:L("กด “พักบิล” (F4) เก็บไว้ในเครื่องก่อน แล้วเรียกบิลกลับมาชำระเมื่อออนไลน์","Press “Hold” (F4) to park it on this device, then resume and pay when online","请按“挂单”(F4) 暂存在本机，联网后再取回结账")});return;}
      if(cart.couponCode||cart.redeemPoints>0||cart.lines.some(l=>l.is_gift)){toast.push({tone:"warn",title:L("บิลที่มีสินค้ารอผูก SKU ยังใช้คูปอง แต้ม หรือของแถมไม่ได้","Bills with pending-SKU items can't use coupons, points or gifts","含待绑定 SKU 商品的单据暂不支持优惠券、积分或赠品"),body:L("ถอดคูปอง/แต้ม/ของแถมออกก่อน หรือแยกบิล","Remove the coupon/points/gift or split the bill","请先移除优惠券/积分/赠品，或拆单")});return;}
      if(exchangeCtx){toast.push({tone:"warn",title:L("การเปลี่ยนสินค้าใช้กับสินค้าที่ยังไม่มีในระบบไม่ได้","Exchanges can't include items not in the system","换货不支持系统中尚无的商品")});return;}
    }
    if(deferredMode||hasPendingSku){
      if(!isLiveMode()){toast.push({tone:"warn",title:L("โหมดขายก่อนต้องบันทึกบนเซิร์ฟเวอร์จริง", "Sell-now mode must be saved on the live server", "先售模式必须保存在正式服务器")});return;}
      if(checkoutId.current||localStorage.getItem(`shdpos.checkout:${employee?.id}:${branchId}`)){toast.push({tone:"warn",title:L("มี Checkout เดิมค้างอยู่", "A previous checkout is pending", "存在未完成的结账"),body:L("กรุณาตรวจหรือยกเลิกการจองเดิมในศูนย์ตรวจสอบก่อน เพื่อไม่ให้รับเงินซ้ำ", "Review or release the previous reservation in Checkout recovery first, to avoid double charging", "请先在核查中心检查或取消原预留，以免重复收款")});return;}
      if(cart.lines.some(l=>l.film_job_id)){toast.push({tone:"warn",title:L("งานติดฟิล์มยังใช้กับ \"ขายก่อน\" ไม่ได้","Film jobs can't use deferred sale","贴膜工单暂不支持先卖"),body:L("ปิด “ขายก่อน” แล้วชำระตามปกติ","Turn off “Sell now” and pay normally","请关闭“先卖”后正常收款")});return;}
      if(cart.lines.some(l=>l.campaign)){toast.push({tone:"warn",title:L("โปรรายสินค้ายังใช้กับ \"ขายก่อน\" ไม่ได้","Item promotions can't be used with deferred sale","先卖模式暂不支持商品优惠"),body:L("ถอดโปรออกก่อน หรือขายแบบปกติ","Remove the promotion or sell normally","请先移除优惠")});return;}
      setDeferredOpen(true);return;
    }

    // สินค้ายังไม่ได้ตั้งราคา (0 บาท) → ห้ามออกบิล 0 บาท บอกให้ชัดว่าต้องทำอะไร
    const unpriced=cart.lines.filter(l=>!l.is_gift&&l.kind==="goods"&&Number(l.unit_price)<=0);
    if(unpriced.length){
      toast.push({tone:"danger",title:L(`สินค้ายังไม่ได้ตั้งราคา ${unpriced.length} รายการ`,`${unpriced.length} item(s) have no price yet`,`${unpriced.length} 个商品尚未定价`),
        body:unpriced.slice(0,4).map(l=>`• ${l.name}`).join("\n")+"\n"+L("ให้หัวหน้าแบรนด์ตั้งราคาที่ หลังบ้าน → สินค้าและราคา · หรือเปิด “ขายก่อน” เพื่อกรอกราคาขายจริงแล้วให้หัวหน้าตรวจ","Ask the brand lead to set a price in Back office → Products & prices, or turn on “Sell now” to enter the actual price for review","请品牌负责人在后台 → 商品与价格中定价，或开启“先售”填写实际售价供主管审核")});
      return;
    }
    if(isLiveMode()&&giftLoadError){toast.push({tone:"danger",title:L("กรุณาตรวจสิทธิ์ของแถมอีกครั้งก่อนรับชำระ", "Re-check gift eligibility before payment", "收款前请重新检查赠品资格")});return;}
    if (!employee || !branchId || checkoutPreparing || busy) return;
    // มีส่วนลดที่ตั้งไว้แต่ยังไม่ใช้ → ถามยืนยันก่อนรับเงิน (กันลืมให้ส่วนลดลูกค้า)
    if (!skipPromoCheck) {
      const unused = cart.lines.filter((l) => !l.campaign && !l.is_gift && linePromos(l).length);
      if (unused.length) {
        setConfirmBox({
          title: L("มีส่วนลดที่ยังไม่ได้ใช้", "Unused preset discounts", "有未使用的折扣"),
          body: unused.map((l) => { const h = linePromos(l)[0]; return `• ${l.name}: ${h.p.name} · ${L("ลด", "−", "减")} ${formatTHB(h.amt, false)}`; }).join("\n")
            + "\n\n" + L("แน่ใจไหมว่าจะไม่ใช้ส่วนลดนี้?", "Continue without these discounts?", "确定不使用？"),
          yes: L("ไม่ใช้ ชำระเงินต่อ", "Skip & pay", "不用，继续"),
          no: L("กลับไปใช้ส่วนลด", "Go back", "返回使用"),
          onYes: () => void beginCheckout(true),
        });
        return;
      }
    }
    const missing = cart.lines.find(l => l.track_serial && l.serials.length !== l.qty);
    if (missing) { setSerialLineId(missing.lineId); toast.push({tone:"warn",title:t.pos.serialRequired,body:missing.name}); return; }
    setCheckoutPreparing(true);
    try {
      const draft = {
        branch_id:branchId, terminal_id:session.terminalId, shift_id:session.shift?.id ?? null,
        salesperson_id:cart.defaultSalespersonId ?? employee.id, customer_id:cart.customerId,
        customer_name:cart.customerName,customer_phone:cart.customerPhone,channel:session.channel,
        // โปรรายสินค้า: ส่งแค่รหัส — เซิร์ฟเวอร์คิดยอดเอง (discount_amount ที่ส่ง = ส่วนลดที่พนักงานกดเองเท่านั้น)
        items:cart.lines.map(l=>({...l,discount_amount:l.discount_amount>0?l.discount_amount:0,line_campaign_code:l.campaign?.code??null,film:!!l.film_job_id})),
        film_job:cart.lines.find(l=>l.film_job)?.film_job??null,
        subtotal:totals.subtotal,discount_total:round2(totals.discountTotal+totals.campaignLineTotal+totals.redeemAmount+totals.couponAmount),
        grand_total:totals.grandTotal,manual_discount_total:totals.discountTotal,reserve:reserveMode,redeem_points:cart.redeemPoints,coupon_code:cart.couponCode,
        // เปลี่ยนสินค้า (0156): เซิร์ฟเวอร์ผูกใบเปลี่ยน + ใส่เครดิตจากการคืนให้เอง
        ...(exchangeCtx && exchangeCtx.branchId===branchId && isLiveMode() ? {exchange_return_id:exchangeCtx.returnId} : {}),
      };
      if(isLiveMode()&&(cart.couponCode||cart.lines.some(l=>l.campaign))){
        const fresh=await checkoutRequest("preview",uuidv4(),branchId,{draft});
        if(cart.couponCode&&Number(fresh.coupon_discount)!==totals.couponAmount){
          cart.setCoupon(cart.couponCode,Number(fresh.coupon_discount),fresh.campaign_id);
          toast.push({tone:"info",title:L("ปรับส่วนลดตามรายการล่าสุดแล้ว", "Discounts updated to latest items", "已按最新项目调整折扣"),body:L("กรุณาตรวจยอดใหม่และกดชำระเงินอีกครั้ง", "Check the new total and press Pay again", "请核对新金额并再次点击付款")});return;
        }
        // โปรรายสินค้า: ยอดที่เครื่องประเมินต้องตรงกับเซิร์ฟเวอร์ (กันรับเงินผิดยอด)
        if(Number(fresh.grand_total)!==totals.grandTotal){
          toast.push({tone:"danger",title:L("ยอดโปรไม่ตรงกับเซิร์ฟเวอร์","Promotion total mismatch","优惠金额不一致"),body:L(`เซิร์ฟเวอร์คิดได้ ${formatTHB(Number(fresh.grand_total),false)} — กรุณาถอดโปรแล้วใส่ใหม่ หรือรีเฟรชหน้า`,`Server total ${formatTHB(Number(fresh.grand_total),false)} — re-apply the promotion or refresh`,`服务器金额 ${formatTHB(Number(fresh.grand_total),false)}`)});return;
        }
      }
      // สาขาผูกคลังกลาง: เช็กยอดขายได้จริงใน JST ก่อนรับเงิน (กัน JST ปฏิเสธบิล "สต๊อกไม่พอ" หลังลูกค้าจ่ายแล้ว)
      if(isLiveMode()&&!reserveMode){
        const sc=await fetch("/api/pos/ow-stock-check",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
          body:JSON.stringify({branch_id:branchId,items:cart.lines.filter(l=>l.product_id).map(l=>({product_id:l.product_id,qty:l.qty,serials:l.is_gift?[]:(l.serials??[])}))})})
          .then(r=>r.ok?r.json():null).catch(()=>null) as {linked?:boolean;checked?:boolean;short?:{sku:string;need:number;sellable:number}[];sn_issues?:{sn:string;message:string}[];sn_unchecked?:string[]}|null;
        // SN ที่ JST จะไม่รับ (ไม่มี/อยู่คลังอื่น/ขายแล้ว/ชำรุด/ผิดรุ่น) → หยุดก่อนรับเงิน ให้แก้ SN ในตะกร้า
        if(sc?.sn_issues?.length){
          toast.push({tone:"danger",title:L(`SN ไม่ตรงกับคลังกลาง (JST) ${sc.sn_issues.length} รายการ`,`${sc.sn_issues.length} SN not valid in JST`,`${sc.sn_issues.length} 个 SN 与 JST 不符`),
            body:sc.sn_issues.slice(0,4).map(i=>i.message).join("\n")+(sc.sn_issues.length>4?`\n+${sc.sn_issues.length-4}`:"")});
          return;
        }
        if(sc?.sn_unchecked?.length) toast.push({tone:"warn",title:L("ตรวจ SN กับคลังกลางไม่ได้ตอนนี้","Could not verify SN with JST","暂无法核对 SN"),body:L("ขายต่อได้ แต่ถ้า SN ไม่ตรง JST จะให้แก้ SN ภายหลัง","You may continue; fix SN later if JST rejects","可继续")});
        if(sc?.short?.length){
          toast.push({tone:"danger",title:L("สต๊อกในคลังกลาง (JST) ไม่พอ","Not enough stock in JST","JST 库存不足"),
            body:sc.short.map(s=>`${s.sku}: ${L("ต้องการ","need","需要")} ${s.need} · ${L("ขายได้","sellable","可售")} ${s.sellable}`).join("\n")});
          return;
        }
        if(sc?.linked&&!sc.checked) toast.push({tone:"warn",title:L("ตรวจสต๊อกคลังกลางไม่ได้ตอนนี้","Could not check JST stock","暂无法核对 JST 库存"),body:L("ขายต่อได้ แต่บิลอาจถูก JST ปฏิเสธถ้าของไม่พอ","You may continue, but JST may reject the bill","可继续，但 JST 可能拒单")});
      }
      const id=checkoutIdentity(branchId,employee.id,JSON.stringify(draft));
      if(isLiveMode()) {
        if(exchangeCtx && exchangeCtx.branchId===branchId && reserveMode) throw new Error(L("บิลเปลี่ยนสินค้าใช้โหมดจองของไม่ได้ — ปิด “ส่งทีหลัง” ก่อน","Exchange bills can't use reserve mode — turn off “Deliver later”","换货单不能使用预留模式"));
        await checkoutRequest("reserve",id,branchId,{draft});
        const status=await checkoutRequest("status",id,branchId);
        setRestoredPayments(status.payments??[]);
      }
      checkoutId.current=id;
      setPayOpen(true);
    } catch(error) {
      const msg=error instanceof Error?error.message:String(error);
      // ราคาเปลี่ยนระหว่างวัน (ราคาช่วงเวลาเริ่ม/หมด) → โหลดสมุดราคาใหม่ + ปรับราคาในตะกร้าให้ตรงเซิร์ฟเวอร์ แล้วให้ตรวจยอดอีกครั้ง
      if(/โหลดราคาใหม่|reload prices|price/i.test(msg)&&isLiveMode()){
        await refreshPriceBook(true);
        let changed=0;
        for(const l of useCart.getState().lines){ if(!l.product_id||l.is_gift||l.film_job_id)continue; const np=priceOf({id:l.product_id,price:l.list_price}); if(np!==l.unit_price){useCart.getState().setLinePrice(l.lineId,np);changed++;} }
        if(changed){toast.push({tone:"warn",title:L(`ราคาเปลี่ยน — อัปเดต ${changed} รายการในตะกร้าแล้ว`,`Prices changed — updated ${changed} cart line(s)`,`价格已变动 — 已更新 ${changed} 项`),body:L("ตรวจยอดกับลูกค้าแล้วกดชำระอีกครั้ง","Confirm the total with the customer and pay again","请与顾客确认金额后再次结账")});setCheckoutPreparing(false);return;}
      }
      toast.push({tone:"danger",title:L("ยังไม่พร้อมรับชำระ","Checkout unavailable","暂时无法结账"),body:msg});
    }
    finally { setCheckoutPreparing(false); }
  }

  // คีย์ลัด: F2 = ชำระเงิน, F4 = พักบิล, / = ไปช่องค้นหา
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2" && cart.lines.length) {
        e.preventDefault();
        void beginCheckout();
      }
      if (e.key === "F4" && cart.lines.length) {
        e.preventDefault();
        void doHold();
      }
      if (e.key === "/" && document.activeElement !== searchRef.current) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.lines, totals, employee, branchId, checkoutPreparing, busy, giftLoadError,deferredMode]);

  // ------------------------------------------------------------------
  // สินค้าที่ยังไม่มี SKU ในระบบ (0161)
  // ------------------------------------------------------------------
  function openPending(text = "") {
    if (!can(employee, "sale.pending_item") && !needsApproval(employee, "sale.pending_item")) {
      toast.push({ tone: "danger", title: L("ไม่มีสิทธิ์ขายสินค้าที่ยังไม่มีในระบบ", "No permission to sell items not in the system", "无权销售系统中尚无的商品"), body: L("ให้หัวหน้าเปิดสิทธิ์ “ขายสินค้าที่ยังไม่มี SKU ในระบบ”", "Ask a supervisor to grant “Sell items not yet in the system”", "请主管开通“销售系统中尚无 SKU 的商品”权限") });
      return;
    }
    setPendingText(text); setPendingOpen(true);
  }
  function putPending(input: PendingItemInput, approvedBy?: string) {
    cart.addCustomLine({ name: input.name, unit_price: input.unit_price, qty: input.qty, kind: "goods", sku: "PENDING", pending_sku: { ...input.pending, approved_by: approvedBy ?? null } });
    setPendingOpen(false); setQuery("");
    toast.push({ tone: "warn", title: L("เพิ่มสินค้าที่ยังไม่มี SKU ในระบบแล้ว", "Added item with no SKU yet", "已添加尚无 SKU 的商品"), body: L("บิลนี้จะปิดแบบ “ขายก่อน · รอปิดบิล” — รับเงิน/พิมพ์ใบรับเงินได้ หลังบ้านผูก SKU ทีหลัง", "This bill closes as “Sell now · close later” — take payment/print a receipt now; the back office maps the SKU later", "此单将以“先售 · 待结单”方式处理 — 可收款/打印收据，后台稍后绑定 SKU") });
  }
  function addPending(input: PendingItemInput) {
    const rank: Record<string, number> = { staff: 0, auditor: 0, supervisor: 1, manager: 2, brand_admin: 3, hq: 4, owner: 5 };
    const big = input.unit_price * input.qty > PENDING_APPROVAL_OVER && (rank[employee?.role ?? "staff"] ?? 0) < 1;
    if (needsApproval(employee, "sale.pending_item") || big) {
      pendingAdd.current = input;
      setApprovalReq({ kind: "pending_item", minRole: "supervisor", branchId: branchId!, requestedBy: employee!.id, amount: round2(input.unit_price * input.qty),
        reason: L(`ขายสินค้าที่ยังไม่มีในระบบ: ${input.name}`, `Sell item not in system: ${input.name}`, `销售系统中尚无的商品：${input.name}`), payload: { name: input.name, qty: input.qty, unit_price: input.unit_price } });
      setPendingOpen(false);
      return;
    }
    putPending(input);
  }

  // ------------------------------------------------------------------
  // ส่วนลด
  // ------------------------------------------------------------------
  function applyDiscount(lineId: string | null, percent: number, amount: number, requiresApproval: boolean) {
    if (!requiresApproval) {
      if (lineId) cart.setLineDiscount(lineId, percent, amount);
      else cart.setBillDiscount(percent, amount);
      setLineDiscountId(null);
      setBillDiscountOpen(false);
      return;
    }
    const base = lineId
      ? (() => {
          const l = cart.lines.find((x) => x.lineId === lineId);
          return l ? l.unit_price * l.qty : 0;
        })()
      : totals.subtotal;
    const pct = percent || (base > 0 ? round2((amount / base) * 100) : 0);
    pendingDiscount.current = { lineId, percent, amount };
    setApprovalReq({
      kind: "discount",
      minRole: discountApprovalLevel(pct) ?? "supervisor",
      branchId: branchId!,
      requestedBy: employee!.id,
      amount: amount || round2((base * percent) / 100),
      reason: `${L("ส่วนลด", "Discount", "折扣")} ${pct.toFixed(1)}% ${L("เกินสิทธิ์", "exceeds limit", "超出权限")} (${discountLimit(employee)}%)`,
      payload: { percent: pct, line_id: lineId },
    });
    setLineDiscountId(null);
    setBillDiscountOpen(false);
  }

  // ------------------------------------------------------------------
  // พักบิล
  // ------------------------------------------------------------------
  async function doHold() {
    if (!branchId || !cart.lines.length) return;
    const bill: HeldBill = {
      id: nanoid(),
      branch_id: branchId,
      label: cart.customerName || `${cart.lines.length} ${L("รายการ", "items", "项")} · ${formatTHB(totals.grandTotal, false)}`,
      lines: cart.lines,
      customer_name: cart.customerName,
      created_at: new Date().toISOString(),
    };
    await holdBill(bill);
    setHolds(await listHolds(branchId));
    cart.clear();
    toast.push({ tone: "info", title: t.pos.hold });
  }

  async function resumeHold(h: HeldBill) {
    cart.loadLines(h.lines as CartLine[]);
    cart.setCustomer(h.customer_name ?? "", "");
    await removeHold(h.id);
    setHolds(await listHolds(branchId!));
    setHoldOpen(false);
  }

  // ออเดอร์จอง (ส่งทีหลัง): ส่งมอบ / ยกเลิก
  async function doDeliver(o: Order) {
    if (!employee || !branchId) return;
    try { await deliverOrder(o.id, employee.id); setResvOrders(await listReservedOrders([branchId])); await reloadStock(); toast.push({ tone: "ok", title: L("ส่งมอบของแล้ว (ตัดสต๊อก)", "Delivered", "已交付") }); }
    catch { toast.push({ tone: "danger", title: L("ส่งมอบไม่สำเร็จ", "Deliver failed", "交付失败") }); }
  }
  async function doCancelResv(o: Order) {
    if (!employee || !branchId) return;
    try { await cancelReservedOrder(o.id, employee.id); setResvOrders(await listReservedOrders([branchId])); await reloadStock(); toast.push({ tone: "ok", title: L("ยกเลิกการจองแล้ว (คืนยอดจอง)", "Reservation cancelled", "已取消预留") }); }
    catch { toast.push({ tone: "danger", title: L("ยกเลิกไม่สำเร็จ", "Cancel failed", "取消失败") }); }
  }

  // ------------------------------------------------------------------
  // คูปอง
  // ------------------------------------------------------------------
  async function applyCoupon(codeOverride?:string) {
    const code = (codeOverride??couponInput).trim();
    if (!code) return;
    // พิมพ์รหัสของโปรรายสินค้า → ใส่ที่บรรทัดสินค้า (ไม่ใช่คูปองทั้งบิล)
    const lp = !codeOverride ? promos.find((p) => isLinePromo(p) && p.code === code.toUpperCase()) : undefined;
    if (lp) { setCouponInput(""); setCouponMsg(null); await applyPromo(lp); return; }
    setCouponChecking(true);
    setCouponMsg(null);
    try {
      const r = isLiveMode() ? await checkoutRequest("preview",uuidv4(),branchId!,{draft:{
        branch_id:branchId,channel:session.channel,customer_id:cart.customerId,
        // ส่งโปรรายสินค้าไปด้วย — คูปองทั้งบิลต้องคิดจากยอดหลังโปรรายสินค้า (เหมือนตอนชำระจริง)
        items:cart.lines.map(l=>({...l,discount_amount:l.discount_amount>0?l.discount_amount:0,line_campaign_code:l.campaign?.code??null,film:!!l.film_job_id})),
        film_job:cart.lines.find(l=>l.film_job)?.film_job??null,
        subtotal:totals.subtotal,manual_discount_total:totals.discountTotal,discount_total:totals.discountTotal,
        grand_total:totals.grandTotal,coupon_code:code,redeem_points:cart.redeemPoints,
      }}).then(result=>({valid:true,campaign_id:result.campaign_id,discount:Number(result.coupon_discount),name:code,reason:""})) : await validateCoupon(code, cart.customerId, totals.subtotal);
      if (r.valid && r.campaign_id) {
        cart.setCoupon(code.toUpperCase(), r.discount ?? 0, r.campaign_id);
        setCouponInput("");
        setCouponMsg(null);
        if(codeOverride)setPromoOpen(false);
        toast.push({ tone: "ok", title: L("ใช้คูปองแล้ว", "Coupon applied", "已使用优惠券"), body: `${r.name ?? code} · ${L("ลด", "−", "减")} ${formatTHB(r.discount ?? 0, false)}` });
      } else {
        setCouponMsg(r.reason ?? L("ใช้คูปองไม่ได้", "Coupon not valid", "优惠券无效"));
      }
    } catch(error){const message=error instanceof Error?error.message:L("ตรวจคูปองไม่สำเร็จ", "Coupon check failed", "优惠券校验失败");setCouponMsg(message);if(codeOverride)toast.push({tone:"warn",title:L("ใช้แคมเปญไม่ได้", "Campaign not applicable", "无法使用活动"),body:message});} finally {
      setCouponChecking(false);
    }
  }

  // ── โปร 2 แบบ ─────────────────────────────────────────────────────
  //   • โปรรายสินค้า (ผูก SKU): ลด "ที่บรรทัดสินค้านั้น" · หลายโปรต่อบิลได้ · เซิร์ฟเวอร์คิดยอดจริง (pos_apply_line_campaigns)
  //   • โปรทั้งบิล (ไม่ผูก SKU): คูปองทั้งบิล 1 ตัวต่อบิล (เดิม)
  //   ส่วนลดท้ายบิลที่พนักงานกดเอง ใช้ร่วมได้ปกติ · ลดซ้ำชั้นในบรรทัดเดียวกัน = ถามยืนยันก่อน
  const isLinePromo = (p: PromoCampaign) => p.target_skus.length > 0;
  const toLineCampaign = (p: PromoCampaign): LineCampaign => ({ id: p.id, code: p.code, name: p.name, type: p.type, value: p.value, max_discount: p.max_discount ?? null });
  const linePromoAmt = (l: CartLine, p: PromoCampaign) => {
    if (l.is_gift || l.kind !== "goods" || !p.target_skus.includes(l.sku)) return 0;
    if (l.unit_price * l.qty < p.min_spend) return 0;
    return lineCampaignDiscount({ ...l, campaign: toLineCampaign(p) });
  };
  // ฐานโปรทั้งบิล = ยอดหลังส่วนลดรายการ/โปรรายสินค้า × สัดส่วนหลังส่วนลดท้ายบิล (เหมือน pos_promoted_quote)
  const billPromoAmt = (p: PromoCampaign) => {
    const lines = cart.lines.filter((l) => l.kind === "goods" && !l.is_gift);
    const gross = lines.reduce((s, l) => s + l.unit_price * l.qty, 0);
    const net = lines.reduce((s, l) => s + lineTotal(l), 0);
    const factor = totals.afterLineDiscount > 0 ? (totals.afterLineDiscount - totals.billDiscountTotal) / totals.afterLineDiscount : 0;
    const base = round2(net * factor);
    if (base <= 0 || gross < p.min_spend) return 0;
    return promoDiscount({ ...p, min_spend: 0 }, base);
  };
  // ยอดที่โปรนี้จะลดได้กับตะกร้าตอนนี้ (โปรรายสินค้า = รวมบรรทัดที่ยังไม่มีโปร)
  const promoAmt = (p: PromoCampaign) => isLinePromo(p)
    ? round2(cart.lines.filter((l) => !l.campaign).reduce((s, l) => s + linePromoAmt(l, p), 0))
    : billPromoAmt(p);
  const promoRelevant = (p: PromoCampaign) => promoAmt(p) > 0 || cart.lines.some((l) => l.campaign?.id === p.id) || cart.couponCode === p.code;

  // ใส่โปรรายสินค้าให้บรรทัด — ถามยืนยันถ้าลดซ้ำชั้น (มีส่วนลดกดเอง) หรือโปรเดียวกันใช้กับอีกบรรทัดแล้ว
  function applyLinePromo(lineId: string, p: PromoCampaign, confirmed = false) {
    const l = cart.lines.find((x) => x.lineId === lineId);
    if (!l) return;
    if (cart.couponCode && cart.couponCode === p.code) { toast.push({ tone: "warn", title: L("โปรนี้ใช้เป็นคูปองทั้งบิลอยู่แล้ว", "Already used as bill coupon", "已作为整单券使用") }); return; }
    const amt = linePromoAmt(l, p);
    if (amt <= 0) { toast.push({ tone: "warn", title: L("สินค้า/จำนวนยังไม่เข้าเงื่อนไขโปรนี้", "Item does not meet this promotion", "不符合条件") }); return; }
    const manual = lineManualDiscount(l);
    const sameElsewhere = cart.lines.some((x) => x.lineId !== lineId && x.campaign?.id === p.id);
    if (!confirmed && (manual > 0 || sameElsewhere)) {
      setConfirmBox({
        title: L("ยืนยันลดซ้ำ?", "Confirm double discount?", "确认重复折扣？"),
        body: [
          manual > 0 ? L(`สินค้านี้มีส่วนลดที่กรอกเองแล้ว ${formatTHB(manual, false)} — จะลดเพิ่มจากโปรอีก ${formatTHB(amt, false)}`, `This item already has a manual discount of ${formatTHB(manual, false)}; the promotion adds ${formatTHB(amt, false)} more`, `已有手动折扣 ${formatTHB(manual, false)}`) : null,
          sameElsewhere ? L(`โปร "${p.name}" ใช้กับอีกบรรทัดในบิลนี้แล้ว`, `"${p.name}" is already used on another line`, `该优惠已用于其他行`) : null,
        ].filter(Boolean).join("\n"),
        yes: L("ยืนยัน ลดซ้ำ", "Yes, apply", "确认"),
        onYes: () => applyLinePromo(lineId, p, true),
      });
      return;
    }
    cart.setLineCampaign(lineId, toLineCampaign(p));
    toast.push({ tone: "ok", title: L(`ใช้โปร: ${p.name}`, `Applied: ${p.name}`, `已应用：${p.name}`), body: `${l.name} · ${L("ลด", "−", "减")} ${formatTHB(amt, false)}` });
  }

  // ใช้แคมเปญจากการ์ด/รหัส
  async function applyPromo(p: PromoCampaign) {
    if (isLinePromo(p)) {
      // ใส่ให้ทุกบรรทัดที่เข้าเงื่อนไขและยังไม่มีโปร (บรรทัดที่มีส่วนลดกดเองต้องยืนยันทีละบรรทัด)
      const targets = cart.lines.filter((l) => !l.campaign && linePromoAmt(l, p) > 0);
      if (!targets.length) { toast.push({ tone: "warn", title: L("ยังไม่มีสินค้าของโปรนี้ในตะกร้า (หรือใช้โปรอื่นอยู่)", "No qualifying item in cart", "篮内无符合商品") }); return; }
      setPromoOpen(false);
      for (const l of targets) applyLinePromo(l.lineId, p);
      return;
    }
    if(isLiveMode()){await applyCoupon(p.code);setPromoOpen(false);return;}
    const amt = promoAmt(p);
    if (amt <= 0) { toast.push({ tone: "warn", title: L(`ยอดไม่ถึงขั้นต่ำ ${formatTHB(p.min_spend, false)}`, `Min ${formatTHB(p.min_spend, false)}`, `未达`) }); return; }
    cart.setCoupon(p.code, amt, p.id);
    setPromoOpen(false);
    toast.push({ tone: "ok", title: L(`ใช้แคมเปญ: ${p.name}`, `Applied: ${p.name}`, `已应用：${p.name}`), body: `${L("ลด", "−", "减")} ${formatTHB(amt, false)}` });
  }

  // ── แนะนำโปรทั้งบิลที่คุ้มสุด / ใกล้ถึงขั้นต่ำ ──
  const billScored = promos.filter((p) => !isLinePromo(p)).map((p) => ({ p, amt: billPromoAmt(p) })).filter((x) => x.amt > 0).sort((a, b) => b.amt - a.amt);
  const bestPromo = billScored[0] ?? null;
  const activePromo = cart.couponCode ? promos.find((p) => p.code === cart.couponCode) ?? null : null;
  const nearPromo = !bestPromo && cart.lines.length ? promos.filter((p) => !isLinePromo(p))
    .map((p) => ({ p, gross: cart.lines.filter((l) => !l.is_gift).reduce((s, l) => s + l.unit_price * l.qty, 0) }))
    .filter((x) => x.p.min_spend > 0 && x.gross > 0 && x.gross < x.p.min_spend && x.p.min_spend - x.gross <= x.p.min_spend * 0.3)
    .sort((a, b) => (a.p.min_spend - a.gross) - (b.p.min_spend - b.gross))[0] ?? null : null;
  // โปรรายสินค้าที่ใช้กับบรรทัดนี้ได้ (คุ้มสุดก่อน)
  const linePromos = (l: CartLine) => promos.filter(isLinePromo).map((p) => ({ p, amt: linePromoAmt(l, p) })).filter((x) => x.amt > 0).sort((a, b) => b.amt - a.amt);

  // ใส่สินค้าที่มีโปรผูกไว้ → สินค้าเข้าตะกร้าก่อน แล้วแจ้งเตือนเบา ๆ (ไม่บล็อก) ว่ามีส่วนลดที่ตั้งไว้ — เลือกใช้ได้ในปุ่ม % ของบรรทัด
  const [confirmBox, setConfirmBox] = useState<{ title: string; body: string; yes: string; no?: string; onYes: () => void } | null>(null);
  const promoAsked = useRef<Set<string>>(new Set());
  const askKey = cart.lines.map((l) => `${l.lineId}:${l.sku}:${l.qty}:${l.campaign?.id ?? ""}`).join("|") + `#${promos.length}`;
  useEffect(() => {
    if (!cart.lines.length) { promoAsked.current.clear(); return; }
    for (const l of cart.lines) {
      if (l.campaign || l.is_gift) continue;
      const hits = linePromos(l);
      if (!hits.length) continue;
      const k = `${l.lineId}:${hits.map((h) => h.p.id).join(",")}`;
      if (promoAsked.current.has(k)) continue;
      promoAsked.current.add(k);
      toast.push({ tone: "info", title: L(`${l.name} มีส่วนลดที่ตั้งไว้`, `${l.name} has a preset discount`, `${l.name} 有预设折扣`),
        body: L(`${hits[0].p.name} · ลดได้ ${formatTHB(hits[0].amt, false)} — กดปุ่ม % ที่สินค้าเพื่อเลือกใช้`, `${hits[0].p.name} · save ${formatTHB(hits[0].amt, false)} — tap % on the item`, `点商品的 % 使用`) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askKey]);

  // ------------------------------------------------------------------
  // จบการขาย — ลำดับสำคัญ: บันทึกบิล → ตัดสต๊อก → ค่อยพิมพ์
  // ------------------------------------------------------------------
  async function confirmSale(payments: PaymentEntry[], paid: number, change: number) {
    if (!employee || !branchId) return;
    const missingSerial = cart.lines.find((l) => l.track_serial && l.serials.length !== l.qty);
    if (missingSerial) {
      toast.push({ tone: "warn", title: t.pos.serialRequired, body: missingSerial.name });
      setPayOpen(false);
      setSerialLineId(missingSerial.lineId);
      return;
    }

    setBusy(true);
    try {
      const operationId = checkoutId.current ?? uuidv4();
      let centralOrderNo: string | null = null;
      if (isLiveMode()) {
        if (!checkoutId.current) throw new Error(L("ไม่พบการจองกลาง กรุณาตรวจรายการก่อนรับเงินซ้ำ", "Central reservation not found — check before collecting again", "未找到中央预留，请核查后再重复收款"));
        const committed = await checkoutRequest("commit", operationId, branchId, {payments, ...(pickupLater ? { pickup: { due: pickupDue || null } } : {})});
        if (pickupLater) {
          if (committed?.pickup?.ok) toast.push({ tone: "ok", title: L("บันทึกเป็น “รอลูกค้ามารับ” แล้ว", "Saved as awaiting pickup", "已登记待取货"), body: pickupDue ? L(`นัดรับ ${new Date(pickupDue).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}`, `Pickup on ${new Date(pickupDue).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`, `预约取货 ${new Date(pickupDue).toLocaleDateString("zh-CN", { month: "short", day: "numeric" })}`) : undefined });
          else toast.push({ tone: "warn", title: L("ขายสำเร็จ แต่ยังไม่ได้ตั้งรอรับของ", "Sold, but pickup not recorded", "已售但未登记取货"), body: L("ไปที่เมนู “รอรับของ” แล้วกดตั้งจากเลขบิล", "Open Pickups and add it from the bill number", "请在取货页补登") });
          setPickupLater(false); setPickupDue("");
        }
        // เลขบิลกลาง (เช่น UAT-33856-261124-0003) — ใช้บนใบเสร็จให้ค้นในระบบกลาง/คลังกลาง/JST ได้ตรงกัน
        centralOrderNo = typeof committed?.order_no === "string" ? committed.order_no : null;
      }
      const { order } = await commitSale({
        client_uuid: operationId,
        central_order_no: centralOrderNo,
        central_committed: isLiveMode(),
        branch_id: branchId,
        terminal_id: session.terminalId,
        shift_id: session.shift?.id ?? null,
        cashier_id: employee.id,
        salesperson_id: cart.defaultSalespersonId ?? employee.id,
        customer_id: cart.customerId,
        customer_name: cart.customerName,
        customer_phone: cart.customerPhone,
        channel: session.channel,
        items: cart.lines,
        payments,
        subtotal: totals.subtotal,
        // ส่วนลดที่บันทึก = ส่วนลดพนักงาน + โปรรายสินค้า + คูปอง + มูลค่าแต้มที่ใช้ (เพื่อให้ยอดตรงกัน)
        discount_total: round2(totals.discountTotal + totals.campaignLineTotal + totals.redeemAmount + totals.couponAmount),
        discount_percent: 0,
        vat_amount: totals.vatAmount,
        grand_total: totals.grandTotal,
        paid_total: paid,
        change_amount: change,
        note: cart.note,
        reserve: reserveMode, reserve_days: 7, // ส่งทีหลัง (จองของ)
        is_offline_origin: false,
        device_created_at: new Date().toISOString(),
        discount_approved_by: cart.discountApprovedBy,
        // หักแต้มตามส่วนลดจริงที่ใช้ (clamp แล้ว) เพื่อไม่ให้หักเกินส่วนลดที่ได้
        redeem_points: Math.round(totals.redeemAmount / POINT_VALUE_THB),
        coupon_code: cart.couponCode,
        coupon_discount: totals.couponAmount,
        coupon_campaign_id: cart.couponCampaignId,
        // snapshot กติกาที่ใช้จริง เก็บกับบิล
        promo_snapshot: {
          applied_at: new Date().toISOString(),
          coupon: cart.couponCode ? { code: cart.couponCode, discount: totals.couponAmount, campaign_id: cart.couponCampaignId } : null,
          line_campaigns: cart.lines.flatMap((l, i) => l.campaign && !l.is_gift ? [{ campaign_id: l.campaign.id, code: l.campaign.code, name: l.campaign.name, sku: l.sku, line: i, discount: lineCampaignDiscount(l) }] : []),
          redeem_points: cart.redeemPoints || 0,
          redeem_value: totals.redeemAmount || 0,
          gifts: cart.lines
            .filter((l) => l.is_gift)
            .map((l) => ({ sku: l.sku, name: l.name, qty: l.qty, source: l.gift_source, campaign_id: l.gift_campaign_id ?? null, unit_cost: l.unit_cost })),
        },
      });

      // ถึงตรงนี้ = ขายสำเร็จแล้ว (บิลถูกบันทึก + ตัดสต๊อกแล้ว)
      setPayOpen(false);
      setLastOrder(order);
      clearCheckoutIdentity(branchId, employee.id);
      checkoutId.current = null;
      if (exchangeCtx && exchangeCtx.branchId === branchId && isLiveMode()) {
        const credit = payments.filter((p) => p.method === "exchange_credit").reduce((n, p) => n + p.amount, 0);
        const back = round2(Math.max(exchangeCtx.credit - credit, 0));
        toast.push({ tone: "ok", title: L(`เปลี่ยนสินค้าเสร็จ · ${exchangeCtx.returnNo}`, `Exchange done · ${exchangeCtx.returnNo}`, `换货完成 · ${exchangeCtx.returnNo}`),
          body: back > 0 ? L(`ทอนส่วนต่างให้ลูกค้า ${formatTHB(back)}`, `Refund the difference: ${formatTHB(back)}`, `退还差价 ${formatTHB(back)}`) : L(`ใช้เครดิตจากการคืน ${formatTHB(credit)}`, `Return credit used: ${formatTHB(credit)}`, `已用退货抵扣 ${formatTHB(credit)}`) });
        clearExchange();
      }
      cart.clear();
      if (reserveMode) { setReserveMode(false); setResvOrders(await listReservedOrders([branchId])); }
      if (isLiveMode()) { try { await refreshBranchSnapshot(); } catch { /* recovery remains available */ } }
      await reloadStock();
      const sh = await currentShift(branchId);
      session.setShift(sh ?? null);

      pushDisplay({
        state: "done",
        lines: [],
        subtotal: 0,
        discount: 0,
        grandTotal: order.grand_total,
        paid,
        change,
        orderNo: order.order_no,
      });

      // พิมพ์สลิปเป็นขั้นตอนแยก — ถ้าพัง บิลยังอยู่
      void doPrint(order);
      // เปิดลิ้นชักอัตโนมัติเมื่อรับเงินสด
      if (payments.some((p) => p.method === "cash")) void openCashDrawer(session.printer);
    } catch (e) {
      toast.push({ tone: "danger", title: L("บันทึกบิลไม่สำเร็จ", "Failed to save order", "保存订单失败"), body: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  async function doPrint(order: Order) {
    setPrintStatus("printing");
    setPrintError(null);
    const docUrl = isLiveMode() ? await receiptLink(order.client_uuid) : null;
    const builder = buildReceipt({
      docUrl,
      order,
      branch,
      cashier: employee ?? undefined,
      salesperson: staff.find((s) => s.id === order.salesperson_id),
      company: COMPANY,
      template: receiptTpl?.template ?? null,
      width: session.printer.width,
    });
    const res = await printEscPos(session.printer, builder);
    if (res.ok) {
      setPrintStatus("ok");
    } else {
      setPrintStatus("failed");
      setPrintError(res.error ?? null);
    }
  }

  if (!employee) return null;

  // ยังไม่ได้เลือกสาขา (คนหลายสาขา/ทุกสาขา) → บังคับเลือกสาขาก่อนเริ่มขาย
  if (!branchId) {
    return (
      <div className="p-6">
        <Card className="max-w-md mx-auto mt-16 p-8 text-center">
          <Store size={34} className="mx-auto text-brand mb-3" />
          <h2 className="text-base font-semibold">{L("เลือกสาขาก่อนเริ่มขาย", "Select a branch to start selling", "请先选择门店再开始销售")}</h2>
          <p className="text-xs text-muted mt-1">{L("บิลทุกใบต้องผูกกับสาขาที่ขาย — เลือกสาขาที่คุณกำลังทำงานอยู่", "Every order is tied to a branch — pick the one you're working at", "每笔订单都需绑定门店 — 请选择您当前所在门店")}</p>
          <div className="mt-5 flex justify-center">
            <BranchSwitcher />
          </div>
        </Card>
      </div>
    );
  }

  if (!session.shift) {
    return (
      <div className="p-6">
        <Card className="max-w-md mx-auto mt-16 p-8 text-center">
          <PlayCircle size={34} className="mx-auto text-brand mb-3" />
          <h2 className="text-base font-semibold">{t.shift.noShift}</h2>
          <p className="text-xs text-muted mt-1">{t.shift.openFirst}</p>
          <Button variant="primary" className="w-full mt-5" onClick={() => router.push("/pos/shift")}>
            {t.shift.open}
          </Button>
        </Card>
      </div>
    );
  }

  const discLimit = discountLimit(employee);
  const activeLine = cart.lines.find((l) => l.lineId === (lineDiscountId ?? serialLineId));

  return (
    <div className={`grid h-[calc(100vh-3.5rem)] page-enter transition-[grid-template-columns] duration-300 ${cartExpanded ? "lg:grid-cols-[minmax(0,1fr)_600px] xl:grid-cols-[minmax(0,1fr)_720px]" : "lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"}`}>
      {/* ================= ฝั่งสินค้า ================= */}
      <section className="flex flex-col min-h-0 min-w-0 border-r border-line">
        <div className="p-3 sm:p-4 border-b border-line flex gap-2">
          <div className="relative flex-1">
            {snBusy ? <Loader2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand animate-spin" /> : <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />}
            <Input
              data-guide="pos-search"
              ref={searchRef}
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSearchEnter()}
              placeholder={t.pos.scanOrSearch}
              className="pl-9"
            />
          </div>
          {filmAvailable ? (
            <button type="button" onClick={() => setFilmOpen(true)} title={L("งานติดฟิล์มรถยนต์", "Car window film job", "汽车贴膜")}
              className="group shrink-0 h-10 pl-1.5 pr-3.5 rounded-xl inline-flex items-center gap-2 text-white font-semibold text-[13.5px] bg-gradient-to-r from-[#7950D8] via-[#6C63E6] to-[#4F8DF0] shadow-[0_6px_18px_-8px_rgba(121,80,216,.9)] hover:shadow-[0_8px_22px_-8px_rgba(121,80,216,1)] hover:brightness-110 active:scale-[.98] transition">
              <span className="h-7 w-7 rounded-lg bg-white/20 grid place-items-center group-hover:rotate-[-6deg] transition-transform"><Car size={16} /></span>
              <span className="hidden sm:inline">{L("งานติดฟิล์ม", "Film job", "贴膜")}</span>
              <span className="hidden xl:inline text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-white/20">Essential · Pro · Ultra</span>
            </button>
          ) : null}
          <Button data-guide="pos-pending-open" variant="ghost" onClick={() => openPending(query.trim())} title={L("เพิ่มสินค้าที่ยังไม่มีในระบบ", "Add an item not yet in the system", "添加系统中尚无的商品")} aria-label={L("เพิ่มสินค้าที่ยังไม่มีในระบบ", "Add an item not yet in the system", "添加系统中尚无的商品")}>
            <PackagePlus size={16} />
          </Button>
          <Button data-guide="pos-hold-list" variant="ghost" onClick={() => setHoldOpen(true)} title={t.pos.holdList}>
            <PauseCircle size={16} />
            {holds.length ? <span className="tnum text-xs">{holds.length}</span> : null}
          </Button>
        </div>

        {multiBrand ? (
          <div className="px-3 sm:px-4 pt-2 flex items-center gap-1.5 overflow-x-auto" translate="no">
            <span className="text-[11px] text-muted shrink-0" translate="yes">{L("แบรนด์", "Brand", "品牌")}</span>
            <button onClick={() => setBrandFilter("all")} className={`chip shrink-0 ${brandFilter === "all" ? "border-brand text-brand bg-brand/8" : ""}`}><span translate="yes">{t.common.all}</span></button>
            {branchBrandList.map((b) => (
              <button key={b.id} onClick={() => setBrandFilter(b.id)} className={`chip shrink-0 ${brandFilter === b.id ? "border-brand text-brand bg-brand/8" : ""}`}>
                {b.name} <span className="text-[10px] text-muted tnum">{b.n}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div data-guide="pos-categories" className="px-3 sm:px-4 py-2 flex gap-1.5 overflow-x-auto border-b border-line">
          <button
            onClick={() => setCategoryId("all")}
            className={`chip shrink-0 ${categoryId === "all" ? "border-brand text-brand bg-brand/8" : ""}`}
          >
            {t.common.all}
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategoryId(c.id)}
              className={`chip shrink-0 ${categoryId === c.id ? "border-brand text-brand bg-brand/8" : ""}`}
            >
              {pick({ th: c.name_th, en: c.name_en, zh: c.name_zh })}
            </button>
          ))}
        </div>

        <div data-guide="pos-products" className="flex-1 overflow-y-auto p-3 sm:p-4">
          {visible.length ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5">
              {visible.map((p) => {
                const sl = stock.get(p.id);
                const qty = availableQty(sl); // พร้อมขาย (หัก reserved/OTWO แล้ว)
                const low = p.is_stocked && qty > 0 && qty <= (sl?.reorder_point ?? p.reorder_point);
                const out = p.is_stocked && qty <= 0;
                const name = pick({ th: p.name_th, en: p.name_en, zh: p.name_zh });
                const hasImg = !!p.image_url;
                const promo = promoSkus.has(p.sku);
                return (
                  <button
                    key={p.id}
                    onClick={() => addProduct(p)}
                    className="group text-left rounded-2xl border border-line bg-surface p-2 hover:shadow-card hover:border-brand/30 transition-all active:scale-[0.985] flex flex-col"
                  >
                    {/* รูปสินค้า — เต็มกรอบ ไม่มีพื้นเทากั้น */}
                    <div className={`relative rounded-xl aspect-square overflow-hidden grid place-items-center ${hasImg ? "bg-white" : "bg-surface2/60"}`}>
                      <SkuImage sku={p.sku} src={p.image_url} alt={name} iconSize={26} className="w-full h-full transition-transform duration-500 group-hover:scale-[1.05]" />
                      {promo && (
                        <span className="absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-brand text-brandInk inline-flex items-center gap-0.5 shadow-sm"><Tag size={8} />{L("โปร", "Promo", "促销")}</span>
                      )}
                      {condLabel(p) ? (
                        <span className={`absolute bottom-1.5 left-1.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded-md shadow-sm ${p.unit_condition === "display" ? "bg-[#7950D8] text-white" : p.unit_condition === "damaged" ? "bg-danger text-white" : "bg-ink text-surface"}`}
                          title={p.unit_condition_source === "code" ? L("อ่านจากรหัสสินค้า ยังไม่ยืนยันใน Dataverse", "Read from SKU code, not yet confirmed in Dataverse", "由编码判断，尚未在 Dataverse 确认") : undefined}>
                          {condLabel(p)}{p.unit_condition_source === "code" ? "*" : ""}</span>
                      ) : null}
                      {blocked.has(p.id) ? (
                        <span title={blocked.get(p.id)} className="absolute top-1.5 right-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-ink text-surface shadow-sm">{L("ระงับขาย", "Blocked", "停售")}</span>
                      ) : out ? (
                        <span className="absolute top-1.5 right-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-danger text-white tnum shadow-sm">{L("หมด", "Out", "缺货")}</span>
                      ) : low ? (
                        <span className="absolute top-1.5 right-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-warn text-white tnum shadow-sm inline-flex items-center gap-0.5"><AlertTriangle size={8} />{qty}</span>
                      ) : null}
                    </div>

                    {/* ชื่อ + ราคา + สต๊อกปกติ */}
                    {!p.is_active?<span className="text-[10px] text-warn mt-1">{L("รอตรวจข้อมูล · ขายก่อนเท่านั้น", "Pending review · sell-now only", "待审核资料 · 仅限先售")}</span>:null}
                    {multiBrand && p.brand_id ? <p className="text-[9.5px] font-semibold uppercase tracking-wide text-brand/80 mt-1.5 truncate" translate="no">{brandNames.get(p.brand_id) ?? ""}</p> : null}
                    <p className={`text-[11.5px] font-medium leading-snug line-clamp-2 ${multiBrand && p.brand_id ? "mt-0.5" : "mt-1.5"} flex-1`} translate="no">{name}</p>
                    <div className="flex items-center justify-between gap-1 mt-1">
                      {(() => { const pe = priceBook.branchId === branchId ? priceEntry(p.id) : null; return pe ? (
                        <p className="tnum leading-tight" title={`${pe.rule_name ?? ""}${pe.ends_at ? ` · ${L("ถึง", "until", "至")} ${new Date(pe.ends_at).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short" })}` : ""}`}>
                          <span className="text-sm font-bold text-danger">{formatTHB(pe.price, false)}</span>
                          <span className="ml-1 text-[10px] text-muted line-through">{formatTHB(pe.list_price, false)}</span>
                        </p>) : <p className="text-sm font-bold tnum">{formatTHB(p.price, false)}</p>; })()}
                      {p.is_stocked && !out && !low && <span className="text-[10px] text-muted tnum">{L("เหลือ", "Left", "剩")} {qty}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <EmptyState icon={<Barcode size={28} />} title={query.trim() ? L(`ไม่พบ “${query.trim()}” ในระบบ`, `“${query.trim()}” not found`, `未找到“${query.trim()}”`) : t.common.empty} body={t.pos.scanOrSearch} />
              {query.trim() ? (
                <div className="flex justify-center -mt-2">
                  <Button data-guide="pos-pending-cta" size="sm" variant="soft" onClick={() => openPending(query.trim())}>
                    <PackagePlus size={14} />{L("ขายเป็นสินค้าที่ยังไม่มีในระบบ", "Sell as an item not yet in the system", "作为系统中尚无的商品销售")}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* ================= ตะกร้า ================= */}
      <aside className="flex flex-col min-h-0 bg-surface border-l border-line">
        <div className="px-4 pt-3 pb-1 flex items-center justify-between">
          <span className="text-sm font-bold flex items-center gap-1.5"><Package size={15} /> {t.pos.cart} {cart.lines.length > 0 && <span className="text-xs font-normal text-muted">({cart.lines.length})</span>}</span>
          <button onClick={() => setCartExpanded((v) => !v)} title={cartExpanded ? L("ย่อตะกร้า", "Collapse cart", "收起购物车") : L("ขยายตะกร้า", "Expand cart", "展开购物车")}
            className="hidden lg:grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-surface2">
            {cartExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
        <div className="px-4 py-2 border-b border-line space-y-2">
          <div data-guide="pos-salesperson" className="flex items-center gap-2">
            <UserRound size={15} className="text-muted shrink-0" />
            <Select
              value={cart.defaultSalespersonId ?? ""}
              onChange={(e) => cart.setDefaultSalesperson(e.target.value || null)}
              className="h-9 text-xs"
            >
              <option value="">{t.pos.selectSalesperson}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nickname ?? s.first_name}
                </option>
              ))}
            </Select>
          </div>
          {cart.customerName ? (
            <div data-guide="pos-customer" className="flex items-center gap-2.5 rounded-xl border border-line bg-surface2/60 pl-2.5 pr-1.5 py-1.5">
              <Avatar name={cart.customerName} size={32} />
              <button onClick={() => setCustomerOpen(true)} className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold leading-tight truncate">{cart.customerName}</span>
                <span className="block text-[11px] text-muted leading-tight truncate">
                  {cart.customerPhone ? (
                    <span className="inline-flex items-center gap-1"><Phone size={10} />{cart.customerPhone}</span>
                  ) : cart.customerId ? L("สมาชิก", "Member", "会员") : L("แตะเพื่อเปลี่ยน / ค้นหา", "Tap to change / search", "点按更改/搜索")}
                </span>
              </button>
              <button onClick={() => cart.clearCustomer()} className="p-1.5 rounded-lg text-muted hover:text-danger shrink-0" aria-label={L("ล้างลูกค้า", "Clear customer", "清除客户")}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              data-guide="pos-customer"
              onClick={() => setCustomerOpen(true)}
              className="flex items-center gap-2 w-full h-10 px-3 rounded-xl border border-dashed border-line text-muted hover:text-ink hover:border-ink/30 transition-colors text-xs"
            >
              <UserPlus size={15} className="shrink-0" />
              <span className="flex-1 text-left">{L("เลือก / สร้างลูกค้า", "Select / create customer", "选择/创建客户")}</span>
              <ChevronRight size={15} />
            </button>
          )}

          {/* แต้ม/เครดิต + ใช้แต้มเป็นส่วนลด */}
          {cart.customerId && (cart.customerPoints > 0 || cart.customerCredit > 0) && (
            <div data-guide="pos-points" className="flex items-center gap-2 rounded-xl bg-surface2/60 border border-line px-2.5 py-1.5">
              <span className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-300 font-semibold">
                <Star size={12} /> {cart.customerPoints.toLocaleString()} {L("แต้ม", "pts", "积分")}
              </span>
              {tier?.code ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-line" title={tier.next ? L(`ซื้ออีก ${formatTHB(tier.next.remaining, false)} ขึ้นระดับ ${tier.next.name}`, `${formatTHB(tier.next.remaining, false)} more to ${tier.next.name}`, `再消费 ${formatTHB(tier.next.remaining, false)} 升级 ${tier.next.name}`) : undefined}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: tier.color }} />{tier.name}{(tier.multiplier ?? 1) > 1 ? ` ×${tier.multiplier}` : ""}
                </span>
              ) : null}
              {tier?.next && tier.next.remaining > 0 ? <span className="text-[10px] text-muted">{L(`อีก ${formatTHB(tier.next.remaining, false)} → ${tier.next.name}`, `${formatTHB(tier.next.remaining, false)} → ${tier.next.name}`, `还差 ${formatTHB(tier.next.remaining, false)} → ${tier.next.name}`)}</span> : null}
              {expiring && expiring.total > 0 && expiring.next_at ? (
                <span className="text-[10px] font-semibold text-danger" title={L(`ภายใน 30 วันจะหมดอายุรวม ${expiring.total} แต้ม`, `${expiring.total} pts expire within 30 days`, `30天内到期 ${expiring.total}`)}>
                  {L("หมดอายุ", "expires", "到期")} {Math.min(expiring.next_points, cart.customerPoints).toLocaleString()} {L("แต้ม", "pts", "分")} · {new Date(expiring.next_at).toLocaleDateString(locale === "th" ? "th-TH" : "en-US", { day: "numeric", month: "short" })}
                </span>
              ) : null}
              {cart.customerCredit > 0 && (
                <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-300 font-semibold">
                  <Wallet size={12} /> {formatTHB(cart.customerCredit, false)}
                </span>
              )}
              {cart.customerPoints > 0 && (
                cart.redeemPoints > 0 ? (
                  <span className="ml-auto flex items-center gap-1.5">
                    {/* เลือกจำนวนแต้มเองได้ (ไม่เกินแต้มที่มี และต้องเหลือให้จ่ายอย่างน้อย 1 บาท) */}
                    <input type="number" inputMode="numeric" min={1} value={cart.redeemPoints}
                      aria-label={L("จำนวนแต้มที่ใช้", "Points to use", "使用积分")}
                      onChange={(e) => { const max = maxRedeemablePoints(cart.customerPoints, totals.grandTotal + totals.redeemAmount); cart.setRedeem(Math.min(Number(e.target.value) || 0, max)); }}
                      className="w-20 h-7 px-2 rounded-md border border-line bg-surface text-xs text-ink text-right tnum" />
                    <span className="text-[10px] text-muted">{L("แต้ม", "pts", "分")}</span>
                    <button onClick={() => cart.setRedeem(0)} className="text-[11px] font-semibold text-danger hover:underline">
                      {L("ยกเลิก", "Cancel", "取消")}
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => cart.setRedeem(maxRedeemablePoints(cart.customerPoints, totals.grandTotal))}
                    disabled={!cart.lines.length}
                    className="ml-auto text-[11px] font-semibold text-brand hover:underline disabled:opacity-40"
                  >
                    {L("ใช้แต้ม", "Use points", "使用积分")}
                  </button>
                )
              )}
            </div>
          )}

          {/* คูปอง */}
          {cart.couponCode ? (
            <div className="flex items-center gap-2 rounded-xl bg-ink text-surface px-2.5 py-1.5">
              <Ticket size={13} className="shrink-0" />
              <span className="font-mono text-xs font-bold">{cart.couponCode}</span>
              {activePromo ? <span className="text-[11px] text-white/80 truncate min-w-0">{activePromo.name}</span> : null}
              <span className="text-[11px] text-white/70 shrink-0">{L("ลด", "−", "减")} {formatTHB(cart.couponDiscount, false)}</span>
              <button onClick={() => cart.clearCoupon()} className="ml-auto text-white/60 hover:text-white"><X size={13} /></button>
            </div>
          ) : (
            <div data-guide="pos-promo" className="space-y-1.5">
              {/* แนะนำโปรที่คุ้มสุดของบิลนี้ — กดครั้งเดียวใช้ได้เลย */}
              {bestPromo ? (
                <div className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/8 px-2.5 py-2">
                  <Sparkles size={14} className="text-ok shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-ink truncate">{L("แนะนำ", "Suggested", "推荐")}: {bestPromo.p.name}</p>
                    <p className="text-[10px] text-muted truncate">{bestPromo.p.target_skus.length ? `${L("เฉพาะ", "Only", "仅限")} ${bestPromo.p.target_skus.join(", ")}` : L("ทั้งบิล", "Whole bill", "整单")} · {L("ลด", "−", "减")} {formatTHB(bestPromo.amt, false)}</p>
                  </div>
                  <button onClick={() => void applyPromo(bestPromo.p)} disabled={couponChecking} className="h-7 px-2.5 rounded-lg bg-ok text-white text-[11px] font-semibold shrink-0 disabled:opacity-50">{L("ใช้เลย", "Apply", "使用")}</button>
                </div>
              ) : nearPromo ? (
                <p className="rounded-xl bg-warn/8 border border-warn/25 px-2.5 py-1.5 text-[11px] text-ink">
                  <Sparkles size={12} className="inline -mt-0.5 text-warn" /> {L(`ซื้อเพิ่มอีก ${formatTHB(nearPromo.p.min_spend - nearPromo.gross, false)} ได้โปร "${nearPromo.p.name}"`, `Add ${formatTHB(nearPromo.p.min_spend - nearPromo.gross, false)} more for "${nearPromo.p.name}"`, `再买 ${formatTHB(nearPromo.p.min_spend - nearPromo.gross, false)} 可享 ${nearPromo.p.name}`)}
                </p>
              ) : null}
              {/* เลือกแคมเปญส่วนลดเป็นการ์ด (พนักงานกดเลือกได้เลย) */}
              {promos.length ? (
                <button onClick={() => setPromoOpen(true)} className="w-full h-9 rounded-xl border border-brand/30 bg-brand/5 text-brand text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-brand/10 transition-colors">
                  <Gift size={14} /> {L("เลือกแคมเปญส่วนลด", "Choose promotion", "选择优惠")} <span className="text-[10px] font-normal opacity-70">({promos.filter(promoRelevant).length})</span>
                </button>
              ) : null}
              <div data-guide="pos-coupon" className="flex gap-1.5">
                <div className="relative flex-1">
                  <Ticket size={13} className="absolute left-2.5 top-2.5 text-muted" />
                  <input
                    value={couponInput}
                    onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponMsg(null); }}
                    onKeyDown={(e) => { if (e.key === "Enter") void applyCoupon(); }}
                    placeholder={L("หรือพิมพ์รหัสคูปอง", "Or type coupon code", "或输入优惠券码")}
                    className="w-full h-8 pl-7 pr-2 rounded-lg bg-surface2/60 border border-line outline-none text-xs font-mono uppercase focus:border-brand/40"
                  />
                </div>
                <button
                  onClick={() => void applyCoupon()} disabled={!couponInput.trim() || couponChecking}
                  className="h-8 px-3 rounded-lg bg-surface2 text-xs font-semibold text-ink hover:bg-surface2/70 disabled:opacity-40"
                >
                  {couponChecking ? "…" : L("ใช้", "Apply", "使用")}
                </button>
              </div>
              {couponMsg && <p className="text-[11px] text-danger px-1">{couponMsg}</p>}
            </div>
          )}
        </div>

        {giftLoadError?<div role="alert" className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger">{giftLoadError}<Button variant="soft" className="ml-2" onClick={()=>setGiftReload(v=>v+1)}>{L("ตรวจสิทธิ์ของแถมอีกครั้ง", "Re-check gift eligibility", "重新检查赠品资格")}</Button></div>:null}
        {giftWarns.length > 0 && (
          <div className="mx-4 mt-2 px-3 py-2 rounded-lg bg-danger/8 border border-danger/30 text-[11px] text-danger space-y-0.5">
            {giftWarns.map((w, i) => (
              <div key={i} className="flex items-center gap-1.5"><AlertTriangle size={11} className="shrink-0" />{w}</div>
            ))}
          </div>
        )}

        {exchangeCtx && exchangeCtx.branchId === branchId ? (
          <div data-guide="pos-exchange-banner" className="mx-4 mt-2 px-3 py-2 rounded-xl bg-brand/10 border border-brand/30 text-[12px] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-brand"><RefreshCcw size={13} className="shrink-0" />{L("กำลังขายสินค้าที่เปลี่ยนให้ลูกค้า", "Selling an exchange replacement", "正在销售换货商品")}</div>
            <p className="text-muted leading-snug">{exchangeCtx.returnNo} · {L("บิลเดิม", "orig.", "原单")} {exchangeCtx.orderNo} · {L("เครดิตจากการคืน", "Return credit", "退货抵扣")} <b className="text-ink tnum">{formatTHB(exchangeCtx.credit)}</b></p>
            <p className="text-ink font-medium tnum">{totals.grandTotal >= exchangeCtx.credit ? L(`ลูกค้าจ่ายเพิ่ม ${formatTHB(round2(totals.grandTotal - exchangeCtx.credit))}`, `Customer pays ${formatTHB(round2(totals.grandTotal - exchangeCtx.credit))}`, `顾客补付 ${formatTHB(round2(totals.grandTotal - exchangeCtx.credit))}`) : L(`ทอนคืนลูกค้า ${formatTHB(round2(exchangeCtx.credit - totals.grandTotal))}`, `Refund customer ${formatTHB(round2(exchangeCtx.credit - totals.grandTotal))}`, `退还顾客 ${formatTHB(round2(exchangeCtx.credit - totals.grandTotal))}`)}</p>
            <button onClick={() => { clearExchange(); toast.push({ tone: "info", title: L("ยกเลิกการขายของเปลี่ยนแล้ว", "Exchange sale cancelled", "已取消换货销售"), body: L("ใบเปลี่ยนยังรอขาย — เปิดต่อได้ที่หน้าคืน/เปลี่ยนสินค้า หรือคืนเงินแทน", "The exchange is still open — resume from Returns, or refund instead", "换货单仍待处理") }); }}
              className="text-[11px] text-muted hover:text-danger underline">{L("ไม่ใช้เครดิตนี้ในบิลนี้", "Don't apply to this bill", "本单不使用")}</button>
          </div>
        ) : null}
        <div data-guide="pos-cart" className="flex-1 overflow-y-auto">
          {cart.lines.length ? (
            <ul className="divide-y divide-line">
              {cart.lines.map((l) => {
                const total = lineTotal(l);
                const serialMissing = l.track_serial && l.serials.length !== l.qty;
                const isCampaignGift = l.gift_source === "campaign";
                const isFilm = !!l.film_job_id;
                return (
                  <li key={l.lineId} className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      <div className="w-11 h-11 rounded-lg border border-line bg-surface2 grid place-items-center overflow-hidden shrink-0">
                        {l.pending_sku?.photo_data ? <img src={l.pending_sku.photo_data} alt="" className="w-full h-full object-cover" /> : l.pending_sku ? <PackagePlus size={17} className="text-warn" /> : isFilm ? <Car size={17} className="text-brand" /> : l.image_url || l.sku ? <SkuImage sku={l.sku} src={l.image_url} iconSize={16} className="w-full h-full" /> : <Package size={16} className="text-muted/50" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug line-clamp-2">
                          <span translate="no">{l.name}</span>
                          {isFilm && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand/12 text-brand align-middle">{L("งานติดฟิล์ม", "Film job", "贴膜")}</span>}
                          {l.pending_sku && <span data-guide="pos-pending-badge" className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-warn/15 text-warn align-middle">{L("ยังไม่มี SKU ในระบบ", "No SKU in system yet", "系统中尚无 SKU")}</span>}
                          {l.is_gift && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-ink text-surface align-middle inline-flex items-center gap-0.5"><Gift size={9} />{l.gift_source === "campaign" ? L("ของแถมแคมเปญ", "Campaign gift", "活动赠品") : L("ของแถม", "Gift", "赠品")}</span>}
                        </p>
                        <p className="text-[10px] font-mono text-muted mt-0.5" translate="no">{l.pending_sku ? [l.pending_sku.brand_name, l.pending_sku.barcode, l.pending_sku.serials?.length ? `SN ${l.pending_sku.serials.join(", ")}` : null].filter(Boolean).join(" · ") || L("รอหลังบ้านผูก SKU", "Awaiting SKU mapping", "等待绑定 SKU") : l.sku}</p>
                        {(() => { const slot = isCampaignGift ? giftSlots.find((x) => x.key === l.gift_slot) : null; if (!slot || slot.options.length < 2) return null;
                          return (
                            <label className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                              <RefreshCw size={11} />{L("เปลี่ยนของแถม", "Change gift", "更换赠品")}
                              <select value={slot.chosen ?? ""} onChange={(e) => setGiftChoice((c) => ({ ...c, [slot.key]: e.target.value }))} className="h-6 max-w-[170px] rounded-md border border-line bg-surface text-[11px] px-1 text-ink">
                                {slot.options.map((o) => <option key={o.product.id} value={o.product.id} disabled={!o.ok}>{o.product.name_th}{o.blocked ? ` · ${L("ระงับขาย", "blocked", "停售")}` : !o.ok ? ` · ${L("หมด", "out", "缺货")}` : Number.isFinite(o.available) ? ` · ${L("เหลือ", "left", "剩")} ${o.available}` : ""}</option>)}
                              </select>
                            </label>);
                        })()}
                      </div>
                      {!isCampaignGift && (
                        <button onClick={() => cart.removeLine(l.lineId)} className="text-muted hover:text-danger p-1">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-2">
                      {isCampaignGift || isFilm ? (
                        <div className="h-8 px-3 flex items-center rounded-lg border border-line bg-surface2/50 text-sm font-medium tnum">×{l.qty}{isFilm ? <span className="ml-1 text-[11px] text-muted">{l.film_job?.unit === "ft" ? L("ฟุต", "ft", "英尺") : L("ตร.ฟุต", "sq ft", "平方英尺")}</span> : null}</div>
                      ) : (
                        <div data-guide="pos-line-qty" className="flex items-center rounded-lg border border-line">
                          <button onClick={() => {
                            if (l.track_serial && l.qty > 1 && l.serials.length > l.qty - 1) {
                              toast.push({ tone: "warn", title: L("กรุณาลบ SN ของชิ้นที่นำออกก่อนลดจำนวน", "Remove the unit's SN before reducing quantity", "请先删除对应序列号再减少数量") });
                              setSerialLineId(l.lineId); return;
                            }
                            cart.setQty(l.lineId, l.qty - 1);
                          }} className="w-8 h-8 grid place-items-center text-muted hover:text-ink">
                            <Minus size={13} />
                          </button>
                          <span className="w-9 text-center text-sm font-medium tnum">{l.qty}</span>
                          <button onClick={() => cart.setQty(l.lineId, l.qty + 1)} className="w-8 h-8 grid place-items-center text-muted hover:text-ink">
                            <Plus size={13} />
                          </button>
                        </div>
                      )}

                      {/* ของแถม: สลับเป็น/ออก (เฉพาะของแถมที่พนักงานทำเอง ไม่ใช่ของแคมเปญ) */}
                      {!isCampaignGift && !isFilm && !l.pending_sku && (
                        <button
                          data-guide="pos-line-gift"
                          onClick={() => cart.toggleGift(l.lineId)}
                          title={l.is_gift ? L("ยกเลิกของแถม", "Remove gift", "取消赠品") : L("ทำเป็นของแถม (฿0)", "Make gift (฿0)", "设为赠品(฿0)")}
                          className={`h-8 px-2 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 ${
                            l.is_gift ? "border-ink bg-ink text-surface" : "border-line text-muted hover:text-ink"
                          }`}
                        >
                          <Gift size={12} />
                        </button>
                      )}

                      {!l.is_gift && !isFilm && (
                        <button
                          data-guide="pos-line-discount"
                          onClick={() => setLineDiscountId(l.lineId)}
                          className={`relative h-8 px-2 rounded-lg border text-[11px] font-medium ${
                            l.discount_percent || l.discount_amount || l.campaign ? "border-danger/40 text-danger bg-danger/8" : linePromos(l).length ? "border-brand/50 text-brand bg-brand/5" : "border-line text-muted"
                          }`}
                          disabled={discLimit <= 0 && !needsApproval(employee, "pos.discount") && !linePromos(l).length && !l.campaign}
                          title={linePromos(l).length && !l.campaign ? L("มีส่วนลดที่ตั้งไว้", "Preset discount available", "有预设折扣") : undefined}
                        >
                          {linePromos(l).length && !l.campaign ? <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-brand ring-2 ring-surface" /> : null}
                          <Percent size={12} className="inline -mt-0.5" />{" "}
                          {l.discount_percent ? `${l.discount_percent}%` : l.discount_amount ? formatTHB(l.discount_amount, false) : ""}
                        </button>
                      )}

                      {l.track_serial ? (
                        <button
                          data-guide="pos-line-serial"
                          onClick={() => setSerialLineId(l.lineId)}
                          className={`h-8 px-2 rounded-lg border text-[11px] font-medium ${
                            serialMissing ? "border-warn/50 text-warn bg-warn/8" : "border-ok/40 text-ok bg-ok/8"
                          }`}
                        >
                          <Barcode size={12} className="inline -mt-0.5" /> {l.serials.length}/{l.qty}
                        </button>
                      ) : null}

                      <span className="ml-auto text-sm font-semibold tnum">{formatTHB(total, false)}</span>
                    </div>

                    {l.serials.length ? (
                      <p className="text-[10px] font-mono text-muted mt-1.5 truncate" translate="no">SN: {l.serials.join(", ")}</p>
                    ) : null}
                    {/* โปรรายสินค้า — ใช้แล้ว (ถอดได้) / มีโปรให้ใช้ (กดใช้ได้เลย) */}
                    {!l.is_gift && !isFilm ? (() => {
                      if (l.campaign) return (
                        <div className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-ok/8 border border-ok/25 px-2 py-1 text-[10.5px] text-ok">
                          <CheckCircle2 size={12} className="shrink-0" />
                          <span className="truncate flex-1 font-medium">{L("โปร", "Promo", "优惠")}: {l.campaign.name} · −{formatTHB(lineCampaignDiscount(l), false)}</span>
                          {lineManualDiscount(l) > 0 ? <span className="shrink-0 text-warn font-semibold">{L("ลด 2 ชั้น", "2 discounts", "双重折扣")}</span> : null}
                          <button onClick={() => cart.setLineCampaign(l.lineId, null)} className="shrink-0 underline underline-offset-2 text-muted hover:text-danger">{L("เอาออก", "Remove", "移除")}</button>
                        </div>
                      );
                      const n = linePromos(l).length;
                      if (!n) return null;
                      return (
                        <button onClick={() => setLineDiscountId(l.lineId)} className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] text-brand hover:underline">
                          <Tag size={11} />{L(`มีส่วนลดที่ตั้งไว้ ${n} รายการ — กด % เพื่อใช้`, `${n} preset discount(s) — tap %`, `${n} 个预设折扣`)}
                        </button>
                      );
                    })() : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Inbox size={26} />} title={t.pos.emptyCart} body={t.pos.scanOrSearch} />
          )}
        </div>

        <div data-guide="pos-totals" className="border-t border-line px-4 py-3 space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-muted">{t.pos.subtotal}</span>
            <span className="tnum">{formatTHB(totals.subtotal)}</span>
          </div>
          {/* แยกส่วนลดรายการ (ตั้งที่แต่ละบรรทัด) กับส่วนลดท้ายบิล (กดแก้ได้) — เดิมรวมกันใต้ป้าย "ส่วนลดท้ายบิล" ทำให้สับสน */}
          {totals.lineDiscountTotal > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-muted flex items-center gap-1"><Percent size={11} /> {t.pos.lineDiscount}</span>
              <span className="tnum text-danger">-{formatTHB(totals.lineDiscountTotal)}</span>
            </div>
          )}
          {totals.campaignLineTotal > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-muted flex items-center gap-1"><Tag size={11} /> {L("โปรรายสินค้า", "Item promotions", "商品优惠")}</span>
              <span className="tnum text-danger">-{formatTHB(totals.campaignLineTotal)}</span>
            </div>
          )}
          <button
            data-guide="pos-bill-discount"
            onClick={() => setBillDiscountOpen(true)}
            className="flex justify-between text-xs w-full hover:text-brand"
            disabled={!cart.lines.length}
          >
            <span className="text-muted flex items-center gap-1">
              <Percent size={11} /> {t.pos.billDiscount}
            </span>
            <span className="tnum text-danger">{totals.billDiscountTotal > 0 ? `-${formatTHB(totals.billDiscountTotal)}` : "—"}</span>
          </button>
          {totals.couponAmount > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-muted flex items-center gap-1"><Ticket size={11} className="text-ink" /> {L("คูปอง", "Coupon", "优惠券")} {cart.couponCode}</span>
              <span className="tnum text-danger">-{formatTHB(totals.couponAmount)}</span>
            </div>
          )}
          {cart.customerId && earnPreview ? (
            <div className="flex justify-between text-xs" title={earnPreview.parts.map((p) => `${p.label}: ${p.points > 0 ? "+" : ""}${p.points}`).join("\n")}>
              <span className="text-muted flex items-center gap-1"><Star size={11} className="text-amber-500" /> {L("จะได้แต้มสะสม", "Points to earn", "将获积分")}{earnPreview.parts.length > 1 ? <span className="text-[10px] text-amber-600">({earnPreview.parts.filter((p) => p.points > 0 && p.label).slice(1).map((p) => p.label).join(", ")})</span> : null}</span>
              <span className="tnum font-semibold text-amber-600">+{earnPreview.points.toLocaleString()}</span>
            </div>
          ) : null}
          {totals.redeemAmount > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-muted flex items-center gap-1"><Star size={11} className="text-amber-500" /> {L("ใช้แต้ม", "Points", "用积分")} ({cart.redeemPoints})</span>
              <span className="tnum text-danger">-{formatTHB(totals.redeemAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-xs">
            <span className="text-muted">{t.pos.vat}</span>
            <span className="tnum text-muted">{formatTHB(totals.vatAmount)}</span>
          </div>
          <div className="flex items-baseline justify-between pt-1.5 border-t border-line">
            <span className="text-sm font-medium">{t.pos.grandTotal}</span>
            <span className="text-2xl font-semibold tnum">{formatTHB(totals.grandTotal)}</span>
          </div>

          <div data-guide="pos-cart-actions" className="grid grid-cols-3 gap-2 pt-1">
            <Button variant="ghost" onClick={() => cart.clear()} disabled={!cart.lines.length}>
              <Trash2 size={15} />
            </Button>
            <Button variant="ghost" onClick={() => void doHold()} disabled={!cart.lines.length}>
              <PauseCircle size={15} />
            </Button>
            <Button
              variant="ghost"
              disabled={!can(employee, "pos.open_drawer")}
              onClick={() => void openCashDrawer(session.printer)}
            >
              <Inbox size={15} />
            </Button>
          </div>
          {isLiveMode()?<label data-guide="pos-deferred-toggle" className={`flex gap-2 text-xs p-3 rounded-xl border ${deferredMode?'border-warn/40 bg-warn/10 text-ink':'border-line text-muted'}`}><input type="checkbox" checked={deferredMode} onChange={e=>{setDeferredMode(e.target.checked);if(e.target.checked)setReserveMode(false)}}/>{L("ขายก่อน · รอเติม SN / ข้อมูล แล้วปิดบิลภายหลัง", "Sell now · add SN / details and close the bill later", "先售 · 稍后补充 SN/资料再结单")}</label>:null}
          <div data-guide="pos-later-options" className="flex items-center justify-between gap-2 px-0.5">
            <label className="flex items-center gap-2 cursor-pointer text-xs select-none">
              {isLiveMode() ? (<>
                <input type="checkbox" checked={pickupLater} disabled={deferredMode} onChange={(e) => setPickupLater(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />
                <span className={pickupLater ? "text-brand font-medium" : "text-muted"}>{L("ลูกค้ามารับของภายหลัง", "Customer picks up later", "顾客稍后取货")}</span>
                {pickupLater ? <input type="date" value={pickupDue} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setPickupDue(e.target.value)} onClick={(e) => e.stopPropagation()} className="h-7 px-1.5 rounded-md border border-line bg-surface text-[11px]" title={L("วันนัดรับ (ไม่บังคับ)", "Pickup date (optional)", "取货日期")} /> : null}
              </>) : (<>
              <input type="checkbox" checked={reserveMode} onChange={(e) => setReserveMode(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />
              <span className={reserveMode ? "text-brand font-medium" : "text-muted"}>{L("ส่งทีหลัง (จองของ)", "Deliver later (reserve)", "延后交付")}</span>
              </>)}
            </label>
            <button onClick={() => setResvOpen(true)} className="text-xs text-muted hover:text-brand inline-flex items-center gap-1">{L("ออเดอร์จอง", "Reserved", "预留单")}{resvOrders.length ? <span className="min-w-[16px] h-4 px-1 grid place-items-center rounded-full bg-brand/15 text-brand text-[10px] font-bold">{resvOrders.length}</span> : null}</button>
          </div>
          <Button
            data-guide="pos-pay-button"
            variant="ok"
            className={`w-full h-14 text-base ${reserveMode ? "!bg-brand hover:!bg-brand-hover" : ""}`}
            disabled={!cart.lines.length || checkoutPreparing || busy}
            loading={checkoutPreparing}
            onClick={() => void beginCheckout()}
          >
            {deferredMode?L("ขายก่อน / บันทึกรอปิดบิล", "Sell now / save pending bill", "先售 / 保存待结单"):reserveMode ? L("รับเงิน + จองของ", "Pay + reserve", "收款+预留") : t.pos.pay} · {formatTHB(totals.grandTotal)}
          </Button>
          <p className="text-[10px] text-muted text-center">{reserveMode ? L("โหมดจอง: จองสต๊อกไว้ ส่งมอบทีหลัง (ไม่ตัด On Hand จนส่งมอบ)", "Reserve mode: stock held, deliver later", "预留模式") : L("F2 = ชำระเงิน · F4 = พักบิล · / = ค้นหา", "F2 = Pay · F4 = Hold · / = Search", "F2 = 收款 · F4 = 挂单 · / = 搜索")}</p>
        </div>
      </aside>

      {/* ================= Modals ================= */}
      <PendingItemModal open={pendingOpen} onClose={() => setPendingOpen(false)} initial={{ text: pendingText }}
        brands={(() => { const ids = [...new Set([branch?.brand_id, ...(branchBrandIds ?? []), ...branchBrandList.map((b) => b.id)].filter((x): x is string => !!x))]; return ids.map((id) => ({ id, name: brandNames.get(id) ?? "—" })).filter((b) => b.name !== "—"); })()}
        defaultBrandId={branch?.brand_id ?? null} onAdd={addPending} />
      <DeferredSaleModal key={branchId} open={deferredOpen} onClose={()=>setDeferredOpen(false)} lines={cart.lines} discountTotal={totals.discountTotal} customer={{id:cart.customerId,name:cart.customerName,phone:cart.customerPhone}} channel={session.channel} couponCode={cart.couponCode} redeemPoints={cart.redeemPoints} salespersonId={cart.defaultSalespersonId??employee?.id??null} onRegistered={()=>{
        if(useSession.getState().branchId===branchId&&JSON.stringify(useCart.getState().lines)===JSON.stringify(cart.lines)){cart.clear();setDeferredMode(false);}
        void refreshBranchSnapshot().then(reloadStock).catch(()=>toast.push({tone:"warn",title:L("บันทึกรายการแล้ว แต่ยังโหลดสต๊อกล่าสุดไม่ได้", "Saved, but could not reload latest stock", "已保存，但无法加载最新库存")}));
      }}/>

      <PaymentModal
        checkoutId={checkoutId.current}
        restoredPayments={restoredPayments}
        onRecordPayment={isLiveMode() ? async payment => {
          if(!branchId || !checkoutId.current)throw new Error(L("ไม่พบรายการจองกลาง", "Central reservation not found", "未找到中央预留项目"));
          await checkoutRequest("record",checkoutId.current,branchId,{payment});
        } : undefined}
        open={payOpen}
        onClose={() => setPayOpen(false)}
        grandTotal={totals.grandTotal}
        busy={busy}
        onConfirm={(p, paid, change) => void confirmSale(p, paid, change)}
        onDisplaySync={(info) => pushDisplay({ state: "payment", ...displayBase(), payMethod: info.method, payMethodLabel: info.methodLabel, payQr: info.qr, amountDue: info.amountDue })}
      />

      <DiscountModal
        open={Boolean(lineDiscountId)}
        onClose={() => setLineDiscountId(null)}
        title={t.pos.lineDiscount}
        base={activeLine ? activeLine.unit_price * activeLine.qty : 0}
        limitPercent={discLimit}
        initialPercent={activeLine?.discount_percent ?? 0}
        initialAmount={activeLine?.discount_amount ?? 0}
        presets={activeLine && lineDiscountId && (activeLine.campaign || linePromos(activeLine).length) ? {
          count: Math.max(linePromos(activeLine).length, activeLine.campaign ? 1 : 0),
          content: (
            <>
              <p className="text-[11px] text-muted">{L("ส่วนลดที่ตั้งไว้ในหลังบ้านสำหรับสินค้านี้ — ระบบคิดยอดให้เอง", "Discounts set up in back office for this item", "后台为此商品设置的折扣")}</p>
              {activeLine.campaign ? (
                <div className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/8 px-3 py-2.5">
                  <CheckCircle2 size={16} className="text-ok shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{activeLine.campaign.name}</p>
                    <p className="text-[11px] text-muted">{L("ใช้อยู่", "In use", "使用中")} · −{formatTHB(lineCampaignDiscount(activeLine), false)}</p>
                  </div>
                  <Button size="sm" variant="soft" onClick={() => { cart.setLineCampaign(activeLine.lineId, null); }}>{L("เอาออก", "Remove", "移除")}</Button>
                </div>
              ) : null}
              {linePromos(activeLine).filter((x) => x.p.id !== activeLine.campaign?.id).map((x) => (
                <div key={x.p.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2.5">
                  <Tag size={16} className="text-brand shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{x.p.name}</p>
                    <p className="text-[11px] text-muted">
                      {x.p.type === "percent" ? `${L("ลด", "−", "减")} ${x.p.value}%` : `${L("ลด", "−", "减")} ${formatTHB(x.p.value, false)}/${L("ชิ้น", "pc", "件")}`}
                      {x.p.max_discount != null ? ` · ${L("สูงสุด", "max", "最高")} ${formatTHB(x.p.max_discount, false)}` : ""}
                      {x.p.uses_left != null ? ` · ${L("เหลือ", "left", "剩")} ${x.p.uses_left} ${L("สิทธิ์", "uses", "次")}` : ""}
                    </p>
                  </div>
                  <Button size="sm" variant="primary" onClick={() => { const id = activeLine.lineId; setLineDiscountId(null); applyLinePromo(id, x.p); }}>
                    {activeLine.campaign ? L("เปลี่ยนมาใช้", "Switch", "切换") : L("ใช้", "Apply", "使用")} −{formatTHB(x.amt, false)}
                  </Button>
                </div>
              ))}
            </>
          ),
        } : null}
        onApply={(pct, amt, needs) => {
          const id = lineDiscountId, l = cart.lines.find((x) => x.lineId === id);
          if (l?.campaign && (pct > 0 || amt > 0)) {
            setLineDiscountId(null);
            setConfirmBox({
              title: L("ยืนยันลดซ้ำ?", "Confirm double discount?", "确认重复折扣？"),
              body: L(`สินค้านี้ใช้โปร "${l.campaign.name}" อยู่แล้ว — จะลดเพิ่มจากที่กรอกเองอีกชั้น`, `This item already has promotion "${l.campaign.name}"; your discount stacks on top`, `该商品已有优惠`),
              yes: L("ยืนยัน ลดซ้ำ", "Yes, apply", "确认"),
              onYes: () => applyDiscount(id, pct, amt, needs),
            });
            return;
          }
          applyDiscount(id, pct, amt, needs);
        }}
      />

      <DiscountModal
        open={billDiscountOpen}
        onClose={() => setBillDiscountOpen(false)}
        title={t.pos.billDiscount}
        base={totals.afterLineDiscount /* ฐาน = ยอดหลังหักส่วนลดรายการ (ตรงกับที่ระบบคำนวณจริง) */}
        limitPercent={discLimit}
        initialPercent={cart.billDiscountPercent}
        initialAmount={cart.billDiscountAmount}
        onApply={(pct, amt, needs) => applyDiscount(null, pct, amt, needs)}
      />

      <FilmJobModal open={filmOpen} onClose={() => setFilmOpen(false)} branchId={branchId}
        stockOf={(pid) => { const sl = stock.get(pid); return sl ? availableQty(sl) : isLiveMode() ? 0 : null; }} // ไม่มีแถวสต๊อก = ไม่มีของในสาขา
        onAdd={(job, quote) => {
          cart.setFilmJob({ ...job, unit: quote.unit }, quote.lines);
          setFilmOpen(false);
          toast.push({ tone: "ok", title: L("ใส่งานติดฟิล์มแล้ว", "Film job added", "已加入贴膜工单"), body: `${quote.label} · ${formatTHB(quote.price)}` });
        }} />

      <OwSerialDialogHost />
      <SerialModal
        open={Boolean(serialLineId)}
        onClose={() => setSerialLineId(null)}
        productName={activeLine?.name ?? ""}
        productImage={activeLine?.image_url ?? skuImageUrl(activeLine?.sku)}
        productSku={activeLine?.sku}
        maxSerials={activeLine?.qty ?? 1}
        qty={activeLine?.qty ?? 1}
        initial={activeLine?.serials ?? []}
        onSave={async (serials) => {
          if (!serialLineId) { setSerialLineId(null); return; }
          // จอง SN กลาง: กันขายเครื่องที่กำลังอยู่ระหว่างโอน หรือขายไปแล้ว
          const ok: string[] = [];
          for (const sn of serials) {
            const info = await resolveSerial(sn);
            if (info.status === "in_transit") { toast.push({ tone: "danger", title: L(`SN ${sn} กำลังอยู่ระหว่างโอน — ขายไม่ได้`, `SN ${sn} is in transit — cannot sell`, `${sn} 在途中，不能售出`) }); continue; }
            if (info.status === "sold") { toast.push({ tone: "danger", title: L(`SN ${sn} ขายออกไปแล้ว`, `SN ${sn} already sold`, `${sn} 已售出`) }); continue; }
            // คลังกลาง: SN นี้ขายที่สาขานี้ได้ไหม (ไม่ได้ = ไม่ใส่ + หน้าต่างบอกเหตุ/ขอโอน)
            if (isLiveMode() && branchId && activeLine?.sku && (await owSerialGate(branchId, activeLine.sku, sn, activeLine.product_id)) === "blocked") continue;
            ok.push(sn);
          }
          try {
            cart.setLineSerials(serialLineId, ok);
            setSerialLineId(null);
          } catch (error) {
            toast.push({ tone: "danger", title: error instanceof Error ? error.message : L("SN ไม่ถูกต้อง", "Invalid SN", "SN 无效") });
          }
        }}
      />

      <ApprovalModal
        request={approvalReq}
        onClose={() => { setApprovalReq(null); pendingAdd.current = null; }}
        onApproved={(approver) => {
          if (pendingAdd.current) { const pi = pendingAdd.current; pendingAdd.current = null; putPending(pi, approver.id); return; }
          const pd = pendingDiscount.current;
          if (!pd) return;
          if (pd.lineId) cart.setLineDiscount(pd.lineId, pd.percent, pd.amount);
          else cart.setBillDiscount(pd.percent, pd.amount);
          cart.setDiscountApprover(approver.id);
          pendingDiscount.current = null;
          toast.push({ tone: "ok", title: t.approval.approved, body: approver.nickname ?? approver.first_name });
        }}
      />

      <ReceiptPreview
        order={lastOrder}
        branch={branch}
        cashier={employee}
        company={COMPANY}
        logoUrl={receiptTpl ? receiptTpl.logo_url : brandLogo}
        template={receiptTpl?.template ?? null}
        companyLogoUrl={receiptTpl?.company_logo_url ?? null}
        pointsEarned={lastOrder?.customer_id ? earnedActual ?? 0 : 0}
        printStatus={printStatus}
        printError={printError}
        canOpenDrawer={can(employee, "pos.open_drawer")}
        onPrint={() => lastOrder && void doPrint(lastOrder)}
        onBrowserPrint={() => window.print()}
        onOpenDrawer={() => void openCashDrawer(session.printer)}
        onNewSale={() => {
          setLastOrder(null);
          setPrintStatus("idle");
          pushDisplay({ state: "idle", lines: [], subtotal: 0, discount: 0, grandTotal: 0 });
          searchRef.current?.focus();
        }}
      />

      <Modal open={holdOpen} onClose={() => setHoldOpen(false)} title={t.pos.holdList} size="sm">
        {holds.length ? (
          <ul className="space-y-2">
            {holds.map((h) => (
              <li key={h.id} className="flex items-center gap-3 border border-line rounded-xl px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{h.label}</p>
                  <p className="text-[11px] text-muted">{new Date(h.created_at).toLocaleTimeString(locale === "th" ? "th-TH" : "en-US")}</p>
                </div>
                <Button variant="soft" onClick={() => void resumeHold(h)}>
                  {t.pos.resume}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t.common.empty} />
        )}
      </Modal>

      {/* ออเดอร์จอง (ส่งทีหลัง) — ส่งมอบ / ยกเลิก */}
      <Modal open={resvOpen} onClose={() => setResvOpen(false)} title={L("ออเดอร์จอง (ส่งทีหลัง)", "Reserved orders", "预留单")} size="md">
        {resvOrders.length ? (
          <ul className="space-y-2">
            {resvOrders.map((o) => {
              const delivered: Record<string, number> = {};
              for (const d of o.deliveries ?? []) for (const l of d.lines) delivered[l.product_id] = (delivered[l.product_id] ?? 0) + l.qty;
              const outstanding = o.items.reduce((s, it) => s + (it.product_id ? Math.max(0, it.qty - (delivered[it.product_id] ?? 0)) : 0), 0);
              const exp = o.reserve_expires_at ? new Date(o.reserve_expires_at) : null;
              const soon = exp && exp.getTime() - Date.now() < 2 * 86400000;
              return (
                <li key={o.id} className="border border-line rounded-xl px-3 py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{o.order_no} {o.fulfillment === "partial" ? <Badge tone="warn">{L("ส่งบางส่วน", "Partial", "部分")}</Badge> : <Badge tone="brand">{L("จองไว้", "Reserved", "预留")}</Badge>}</p>
                      <p className="text-[11px] text-muted truncate">{o.customer_name || L("ลูกค้าทั่วไป", "Walk-in", "顾客")} · {o.items.length} {L("รายการ", "items", "项")} · {L("ค้างส่ง", "to deliver", "待交")} {outstanding} · {formatTHB(o.grand_total, false)}</p>
                      {exp ? <p className={`text-[10px] ${soon ? "text-rose-600" : "text-muted"}`}>{L("หมดอายุจอง", "Expires", "到期")} {exp.toLocaleDateString(locale === "th" ? "th-TH" : "en-US", { day: "2-digit", month: "short" })}</p> : null}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <Button variant="ghost" onClick={() => void doCancelResv(o)}>{L("ยกเลิก", "Cancel", "取消")}</Button>
                      <Button variant="primary" onClick={() => void doDeliver(o)}>{L("ส่งมอบ", "Deliver", "交付")}</Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState title={L("ไม่มีออเดอร์จอง", "No reserved orders", "无预留单")} />}
      </Modal>

      {/* ยืนยันลดซ้ำ (โปร + ส่วนลดกดเอง ในบรรทัดเดียวกัน / โปรเดียวกันหลายบรรทัด) */}
      <Modal open={Boolean(confirmBox)} onClose={() => setConfirmBox(null)} title={confirmBox?.title ?? ""} size="sm"
        footer={confirmBox ? <>
          <Button variant="soft" onClick={() => setConfirmBox(null)}>{confirmBox.no ?? L("ยกเลิก", "Cancel", "取消")}</Button>
          <Button variant="primary" onClick={() => { const f = confirmBox.onYes; setConfirmBox(null); f(); }}>{confirmBox.yes}</Button>
        </> : null}>
        <p className="text-sm whitespace-pre-line flex gap-2"><AlertTriangle size={16} className="text-warn shrink-0 mt-0.5" />{confirmBox?.body}</p>
      </Modal>

      {/* เลือกแคมเปญส่วนลด (การ์ด) */}
      <Modal open={promoOpen} onClose={() => setPromoOpen(false)} title={L("เลือกแคมเปญส่วนลด", "Choose promotion", "选择优惠")} size="md">
        {/* สลับ: เฉพาะที่เข้ากับตะกร้า ↔ ภาพรวมทั้งหมด */}
        <div className="flex rounded-xl bg-surface2/70 p-0.5 mb-2.5">
          {([[false, L(`ใช้ได้กับบิลนี้ (${promos.filter(promoRelevant).length})`, `Usable now (${promos.filter(promoRelevant).length})`, `可用 (${promos.filter(promoRelevant).length})`)], [true, L(`โค้ดทั้งหมด (${promos.length}) · ดูอย่างเดียว`, `All codes (${promos.length}) · view only`, `全部 (${promos.length}) · 仅查看`)]] as const).map(([v, label]) => (
            <button key={String(v)} onClick={() => setPromoShowAll(v)} className={`flex-1 h-8 rounded-lg text-[11px] ${promoShowAll === v ? "bg-surface text-ink shadow-sm font-semibold" : "text-muted"}`}>{label}</button>
          ))}
        </div>
        <div className="space-y-2.5">
          {(promoShowAll ? promos : promos.filter(promoRelevant)).map((p) => {
            const amt = promoAmt(p);
            const inCart = promoRelevant(p);
            // แท็บ "โค้ดทั้งหมด" = ดูเงื่อนไขอย่างเดียว · ใช้ได้เฉพาะแท็บแรก
            const ok = amt > 0 && !promoShowAll;
            const isPct = p.type === "percent";
            return (
              <button key={p.id} onClick={() => applyPromo(p)} disabled={!ok}
                className={`group relative w-full flex items-stretch rounded-[18px] overflow-hidden text-left bg-surface border border-line transition-all ${ok ? "hover:-translate-y-0.5 hover:shadow-card hover:border-ink/30" : "opacity-55 grayscale"}`}>
                {/* รอยปรุตั๋ว (วงเว้าขอบบน-ล่าง = พื้นโมดัล) */}
                <span aria-hidden className="absolute left-[92px] -top-2 w-4 h-4 rounded-full bg-surface border border-line" />
                <span aria-hidden className="absolute left-[92px] -bottom-2 w-4 h-4 rounded-full bg-surface border border-line" />
                {/* กราฟิกคูปอง (ไม่ใช่รูปสินค้า) */}
                <div className="w-[92px] shrink-0 grid place-items-center p-2 text-white relative overflow-hidden" style={{ background: "linear-gradient(135deg,#7950D8,#22d3ee)" }}>
                  <span aria-hidden className="absolute -right-5 -top-5 w-14 h-14 rounded-full bg-white/10" />
                  <span aria-hidden className="absolute -left-4 -bottom-4 w-12 h-12 rounded-full bg-white/10" />
                  <div className="relative text-center">
                    {p.value === 0 ? <Gift size={22} className="mx-auto" /> : isPct ? <Percent size={18} className="mx-auto mb-0.5" /> : <Ticket size={18} className="mx-auto mb-0.5" />}
                    <div className="text-[17px] font-extrabold leading-none tnum">{p.value === 0 ? L("แถม", "GIFT", "赠") : isPct ? `${p.value}%` : `฿${formatTHB(p.value, false)}`}</div>
                    <div className="text-[7.5px] font-bold tracking-[0.15em] opacity-85 mt-1">COUPON</div>
                  </div>
                </div>
                {/* เส้นปรุแนวตั้ง */}
                <div aria-hidden className="self-stretch my-3 border-l-2 border-dashed border-line" />
                {/* เนื้อหา */}
                <div className="flex-1 min-w-0 p-3 text-ink flex flex-col justify-center">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-[15px] leading-tight truncate">{p.name}</p>
                      {p.desc ? <p className="text-[11px] text-muted leading-snug truncate">{p.desc}</p> : null}
                      <p className="text-[10px] text-muted leading-snug truncate">
                        {p.target_skus.length ? `${L("ลดที่สินค้า", "Item discount", "商品折扣")}: ${p.target_skus.join(", ")}` : L("ลดทั้งบิล", "Whole-bill discount", "整单折扣")}
                        {p.max_discount != null ? ` · ${L("สูงสุด", "max", "最高")} ${formatTHB(p.max_discount, false)}` : ""}
                        {p.uses_left != null ? ` · ${L("เหลือ", "left", "剩")} ${p.uses_left} ${L("สิทธิ์", "uses", "次")}` : ""}
                        {p.segment ? ` · ${L("เฉพาะกลุ่ม", "segment", "客群")} ${p.segment}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-lg font-extrabold tnum">{p.type === "percent" ? `−${p.value}%` : `−${formatTHB(p.value, false)}`}{isLinePromo(p) && p.type === "amount" ? <span className="text-[10px] font-semibold text-muted">/{L("ชิ้น", "pc", "件")}</span> : null}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <span className="text-[10.5px] text-muted">{p.min_spend > 0 ? L(`ขั้นต่ำ ${formatTHB(p.min_spend, false)}`, `Min ${formatTHB(p.min_spend, false)}`, `满${formatTHB(p.min_spend, false)}`) : L("ไม่มีขั้นต่ำ", "No minimum", "无门槛")}</span>
                    <span className={`shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${ok ? "bg-ink text-surface" : "bg-surface2 text-muted border border-line"}`}>{ok ? `${L("ลด", "−", "减")} ${formatTHB(amt, false)}` : cart.lines.some((l) => l.campaign?.id === p.id) || cart.couponCode === p.code ? L("ใช้อยู่แล้ว", "In use", "已使用") : promoShowAll ? L("ดูอย่างเดียว", "View only", "仅查看") : (!inCart && p.target_skus.length ? L("ไม่มีในตะกร้า", "Not in cart", "篮内无") : L("ยอดไม่ถึง", "Below min", "未达"))}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        {!(promoShowAll ? promos : promos.filter(promoRelevant)).length ? <EmptyState title={L("ไม่มีแคมเปญที่ตรงกับตะกร้า", "No matching promotion", "无匹配优惠")} body={L("กด “ดูภาพรวมทั้งหมด” เพื่อดูทุกแคมเปญ", "Tap “See all” for all promotions", "点查看全部")} /> : null}
        <p className="text-[11px] text-muted mt-3 text-center">{L("ยอดบิลปัจจุบัน", "Current subtotal", "当前小计")} {formatTHB(totals.subtotal, false)}</p>
      </Modal>

      <CustomerPicker
        open={customerOpen}
        onClose={() => setCustomerOpen(false)}
        branchId={branchId}
        initialQuery={cart.customerId ? "" : cart.customerName}
        onPick={(c) => cart.setCustomerRef(c)}
      />
    </div>
  );
}
