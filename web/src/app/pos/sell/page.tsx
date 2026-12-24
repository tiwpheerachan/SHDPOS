"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { nanoid } from "nanoid";
import {
  Search, Plus, Minus, Trash2, Percent, Barcode, Inbox, PauseCircle, PlayCircle,
  UserRound, AlertTriangle, PackageX, Tag, UserPlus, Phone, ChevronRight, X, Star, Wallet, Ticket, Gift, Package, Maximize2, Minimize2, Store, Sparkles, CheckCircle2,
  Loader2,
  Car, RefreshCw,
  RefreshCcw, PackagePlus, LayoutGrid, List as ListIcon, ShoppingCart, ArrowLeft, Truck, FileClock, PackageCheck,
} from "lucide-react";
import { PendingItemModal, PENDING_APPROVAL_OVER, type PendingItemInput } from "@/components/pos/pending-item-modal";
import { FilmJobModal, loadPosFilmConfig } from "@/components/pos/film-job-modal";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { usePriceBook, priceEntry, priceOf, refreshPriceBook } from "@/lib/pricing/price-book";
import { useCart } from "@/lib/store/cart";
import { useToast } from "@/components/toast-host";
import {
  listProducts, stockForBranch, employeesAtBranch, commitSale,
  getBranch, holdBill, listHolds, removeHold, currentShift, validateCoupon,
  fetchActiveGiftCampaigns, fetchBrandWallet, listBrands, type GiftCampaign,
  listReservedOrders, deliverOrder, cancelReservedOrder, expireReservations,
  listPromoCampaigns, listOrders, promoDiscount, type PromoCampaign,
} from "@/lib/data/repo";
import { computeCampaignGifts, giftSig, type GiftSlot } from "@/lib/promo/gifts";
import type { Branch, CartLine, Employee, LineCampaign, Order, Product, StockLevel, PaymentEntry } from "@/lib/types";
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
import { useBranchReceipt } from "@/lib/use-branch-receipt";
import { owSerialGate, OwSerialDialogHost } from "@/components/pos/ow-serial-dialog";
import { printEscPos, openCashDrawer } from "@/lib/printing/bridge";
import type { HeldBill } from "@/lib/offline/db";
import { SkuImage, skuImageUrl } from "@/components/sku-image";
import { pollWhileVisible } from "@/lib/poll";
import { autoLinePromos, linePromoAmount as linePromoAmt, toLineCampaign } from "@/lib/promo/auto-line";
import { buildSellInsights, suggestPairs, type SellInsights } from "@/lib/pos/sell-insights";
import { ProductCard, ProductRow, QuickStrip, CheckoutTodos, CartStart, GiftGroup, type GiftRow, type SellItem, type TodoItem } from "@/components/pos/sell-parts";
import { useGuide } from "@/lib/guide/store";
import { cachedMenuCats, inMenu, loadMenuCats, menuOf, NO_CAT, type MenuCat } from "@/lib/menu-categories";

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
  const [menuCats, setMenuCats] = useState<Map<string, MenuCat>>(new Map());
  const [stock, setStock] = useState<Map<string, StockLevel>>(new Map());
  const [staff, setStaff] = useState<Employee[]>([]);
  const [branch, setBranch] = useState<Branch>();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("all");
  const [subCatId, setSubCatId] = useState<string>("all");
  // สาขาหลายแบรนด์: กรองตามแบรนด์ + ชื่อแบรนด์บนการ์ด (แบรนด์มาจากสินค้า — สแกน SN ก็รู้ว่าแบรนด์อะไร)
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [brandNames, setBrandNames] = useState<Map<string, string>>(new Map());
  const [snBusy, setSnBusy] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  // หน้าขายโฉมใหม่: มุมมองการ์ด/แถว (จำในเครื่อง) · เฉพาะที่มีของ · เลือกผลค้นหาด้วยลูกศร · ตะกร้าเต็มจอบนมือถือ
  const [listView, setListView] = useState(false), [inStockOnly, setInStockOnly] = useState(false);
  const [selIdx, setSelIdx] = useState(-1), [mobileCart, setMobileCart] = useState(false), [giftsOpen, setGiftsOpen] = useState(true);
  const [insights, setInsights] = useState<SellInsights | null>(null);
  const guideOn = useGuide((g) => !!g.topicId); // คู่มือเปิดอยู่ → มือถือแสดงสินค้า+ตะกร้าพร้อมกัน ให้ชี้ได้ทุกจุด
  useEffect(() => { try { setListView(localStorage.getItem("shdpos.sell.view") === "list"); } catch { /* ใช้การ์ด */ } }, []);
  const changeView = (list: boolean) => { setListView(list); try { localStorage.setItem("shdpos.sell.view", list ? "list" : "grid"); } catch { /* จำไม่ได้ก็ใช้ได้ */ } };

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
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null); // ลิงก์ใบเสร็จออนไลน์ (QR ท้ายใบ)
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
  // จำนวนของแถมที่ให้จริงต่อช่อง (0 = ไม่รับ) — ไม่ระบุ = เต็มสิทธิ์ · ตะกร้าว่าง = เริ่มใหม่
  const [giftTake, setGiftTake] = useState<Record<string, number>>({});
  const hasSaleLines = cart.lines.some((l) => l.gift_source !== "campaign");
  useEffect(() => { if (!hasSaleLines) { setGiftTake({}); setGiftChoice({}); } }, [hasSaleLines]);
  // เปิดบิลใหม่ → อ่านโปรล่าสุด (โปรที่เพิ่งตั้ง/หมดเวลา/สิทธิ์หมด) เพราะโปรผูกสินค้าใส่ให้อัตโนมัติ
  const promoBranch = session.branchId, promoChannel = session.channel;
  const promosFor = useRef("");
  useEffect(() => {
    const key = `${promoBranch}|${promoChannel}`;
    if (!promoBranch || (hasSaleLines && promosFor.current === key)) return; // ระหว่างบิลไม่เปลี่ยนชุดโปร · เปิดหน้ามามีของค้างในตะกร้า = ต้องโหลด
    let alive = true;
    void listPromoCampaigns(promoBranch, promoChannel).then((p) => { if (!alive || !(p.length || navigator.onLine)) return; promosFor.current = key; setPromos(p); });
    return () => { alive = false; };
  }, [hasSaleLines, promoBranch, promoChannel]);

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
      const [p, s, b, sh] = await Promise.all([
        listProducts(), employeesAtBranch(branchId), getBranch(branchId), currentShift(branchId),
      ]);
      setProducts(p);
      setStaff(s);
      setBranch(b);
      session.setShift(sh ?? null);
      await reloadStock();
      setHolds(await listHolds(branchId));
      await expireReservations(branchId); // ปล่อยจองที่หมดอายุ
      setResvOrders(await listReservedOrders([branchId]));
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

  // แม่แบบใบเสร็จของสาขา (0171) — ตามที่ตั้งไว้หลังบ้านล่าสุด · ออฟไลน์ใช้ที่จำไว้
  const { receipt: receiptTpl, refresh: refreshReceiptTpl } = useBranchReceipt(branch?.id, isLiveMode());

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
    // มีสินค้ารอผูก SKU → บิลนี้ปิดผ่าน "ขายก่อน" ซึ่งยังไม่รองรับของแถม → ถอดของแถมแคมเปญออก
    if (deferredMode || hasPendingSku) { if (cart.lines.some((l) => l.gift_source === "campaign")) cart.setCampaignGifts([]); if (giftSlots.length) setGiftSlots([]); if (giftWarns.length) setGiftWarns([]); return; }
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
      giftTake,
    );
    setGiftSlots(slots);
    if (giftSig(gifts) !== giftSig(cart.lines)) cart.setCampaignGifts(gifts);
    setGiftWarns((prev) => (prev.join("|") === warnings.join("|") ? prev : warnings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.lines, giftCampaigns, productBySku, stock,deferredMode,giftChoice,giftTake,hasPendingSku]);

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
  // สินค้าที่แสดงในหน้าขายจริง (ไม่รวมม้วนฟิล์ม · อะไหล่เห็นเมื่อค้นหา) — ตัวเลขบนปุ่มกรองนับจากชุดนี้ ให้ตรงกับที่เห็น
  const shelf = useMemo(() => branchProducts.filter((p) => !filmRollIds.has(p.id) && p.unit_condition !== "spare"), [branchProducts, filmRollIds]);
  const branchBrandList = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of shelf) if (p.brand_id) n.set(p.brand_id, (n.get(p.brand_id) ?? 0) + 1);
    return [...n].map(([id, c]) => ({ id, name: brandNames.get(id) ?? "—", n: c })).sort((a, b) => b.n - a.n);
  }, [shelf, brandNames]);
  const multiBrand = branchBrandList.length > 1;
  useEffect(() => { if (brandFilter !== "all" && !branchBrandList.some((b) => b.id === brandFilter)) setBrandFilter("all"); }, [branchBrandList, brandFilter]);

  // หมวดจาก MDM ที่มีสินค้าจริงในแบรนด์ที่เลือก: ปุ่มหลัก L2 · เลือกแล้วมีปุ่มย่อย L3 · ไม่มีหมวด = "ยังไม่จัดหมวด"
  useEffect(() => {
    let alive = true;
    const put = (c: MenuCat[]) => { if (alive && c.length) setMenuCats(new Map(c.map((x) => [x.id, x]))); };
    put(cachedMenuCats());
    if (isLiveMode()) void loadMenuCats().then(put);
    return () => { alive = false; };
  }, []);
  const [shelfCategories, subCategories] = useMemo(() => {
    const name = (c: MenuCat) => (locale === "th" ? c.name_th : locale === "zh" ? c.name_zh : null) || c.name_en;
    const rows = shelf.filter((p) => brandFilter === "all" || p.brand_id === brandFilter);
    const l2 = menuOf(rows, menuCats, "menu_l2", name, L("ยังไม่จัดหมวด", "Uncategorized", "未分类"));
    const l3 = categoryId === "all" || categoryId === NO_CAT ? [] : menuOf(rows.filter((p) => p.menu_l2 === categoryId), menuCats, "menu_l3", name, L("ยังไม่แยกย่อย", "No subcategory", "未细分"));
    return [l2, l3.length > 1 ? l3 : []];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelf, menuCats, brandFilter, categoryId, locale]);
  useEffect(() => { if (categoryId !== "all" && !shelfCategories.some((x) => x.id === categoryId)) setCategoryId("all"); }, [shelfCategories, categoryId]);
  useEffect(() => { if (subCatId !== "all" && !subCategories.some((x) => x.id === subCatId)) setSubCatId("all"); }, [subCategories, subCatId]);

  // บิล 60 วันล่าสุดของสาขา (ในเครื่อง) → ขายบ่อย / มักซื้อคู่กัน
  useEffect(() => {
    setInsights(null);
    if (!branchId) return;
    let alive = true;
    void listOrders({ branchIds: [branchId], from: new Date(Date.now() - 60 * 86400000), limit: 3000 }).then((o) => { if (alive) setInsights(buildSellInsights(o)); }).catch(() => undefined);
    return () => { alive = false; };
  }, [branchId, lastOrder]);

  const matched = useMemo(() => {
    const q = query.trim().toLowerCase();
    const has = (p: Product) => !p.is_stocked || availableQty(stock.get(p.id)) > 0;
    const rank = new Map<string, number>();
    const rows = branchProducts
      .filter((p) => !filmRollIds.has(p.id))
      .filter((p) => q || p.unit_condition !== "spare") // อะไหล่: ไม่แสดงในหน้าปกติ — พิมพ์ค้นหา/สแกนถึงเห็น
      .filter((p) => (brandFilter === "all" ? true : p.brand_id === brandFilter))
      .filter((p) => inMenu(p, categoryId, subCatId))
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
      .filter((p) => q || !inStockOnly || has(p));
    // มีของก่อน → ขายบ่อยก่อน → ลำดับเดิม
    rows.forEach((p) => rank.set(p.id, (has(p) ? 1e9 : 0) + (insights?.sold.get(p.id) ?? 0)));
    return [...rows].sort((a, b) => rank.get(b.id)! - rank.get(a.id)!);
  }, [branchProducts, query, categoryId, subCatId, brandFilter, filmRollIds, stock, insights, inStockOnly]);
  const visible = useMemo(() => matched.slice(0, 120), [matched]);
  useEffect(() => { setSelIdx(-1); }, [query, categoryId, subCatId, brandFilter]);
  useEffect(() => { if (selIdx >= 0) document.querySelector("[data-sell-active]")?.scrollIntoView({ block: "nearest" }); }, [selIdx]);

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
    // เลือกด้วยลูกศรไว้ → ใส่ตัวนั้น · เหลือผลเดียว → ใส่เลย
    const chosen = selIdx >= 0 ? visible[selIdx] : visible.length === 1 ? visible[0] : undefined;
    if (chosen) {
      addProduct(chosen);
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

  /** ของแถมที่เอาออกทั้งช่อง: ไม่มีบรรทัดในตะกร้า จึงต้องแจ้งเซิร์ฟเวอร์ว่า "ไม่รับ" (ไม่งั้นถือว่าสิทธิ์หาย) */
  const declinedGiftItems = () => giftSlots.filter((x) => x.chosen && !x.skipped && x.taken === 0 && x.entitled > 0).map((x) => {
    const o = x.options.find((v) => v.product.id === x.chosen)!;
    return { product_id: o.product.id, sku: o.product.sku, name: o.product.name_th, kind: "goods", qty: 0, declined_qty: x.entitled, unit_price: 0, list_price: o.product.price, discount_amount: 0, discount_percent: 0, unit_cost: 0, serials: [], is_gift: true, gift_source: "campaign", gift_campaign_id: x.campaignId };
  });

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
      if(cart.lines.some(l=>l.campaign&&!l.campaign.auto)){toast.push({tone:"warn",title:L("โปรรายสินค้ายังใช้กับ \"ขายก่อน\" ไม่ได้","Item promotions can't be used with deferred sale","先卖模式暂不支持商品优惠"),body:L("ถอดโปรออกก่อน หรือขายแบบปกติ","Remove the promotion or sell normally","请先移除优惠")});return;}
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
      const unused = cart.lines.filter((l) => !l.campaign && !l.promo_off && !l.is_gift && linePromos(l).length);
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
        items:cart.lines.map(l=>({...l,discount_amount:l.discount_amount>0?l.discount_amount:0,line_campaign_code:l.campaign?.code??null,film:!!l.film_job_id,...(l.gift_declined?{declined_qty:l.gift_declined}:{})})).concat(declinedGiftItems() as never[]),
        film_job:cart.lines.find(l=>l.film_job)?.film_job??null,
        subtotal:totals.subtotal,discount_total:round2(totals.discountTotal+totals.campaignLineTotal+totals.redeemAmount+totals.couponAmount),
        grand_total:totals.grandTotal,manual_discount_total:totals.discountTotal,reserve:reserveMode,redeem_points:cart.redeemPoints,coupon_code:cart.couponCode,
        // ส่วนลดเกินสิทธิ์: ส่งหลักฐานอนุมัติ (ตรวจ PIN ที่เซิร์ฟเวอร์แล้ว) — ไม่ส่งชื่อผู้อนุมัติ
        ...(cart.discountApprovalId && totals.discountTotal>0 ? {approval_id:cart.discountApprovalId} : {}),
        // เปลี่ยนสินค้า (0156): เซิร์ฟเวอร์ผูกใบเปลี่ยน + ใส่เครดิตจากการคืนให้เอง
        ...(exchangeCtx && exchangeCtx.branchId===branchId && isLiveMode() ? {exchange_return_id:exchangeCtx.returnId} : {}),
      };
      if(isLiveMode()&&(cart.couponCode||cart.lines.some(l=>l.campaign))){
        const autoLines=cart.lines.filter(l=>l.campaign?.auto);
        const fresh=await checkoutRequest("preview",uuidv4(),branchId,{draft}).catch(async(e)=>{
          // โปรที่ระบบใส่เองใช้ไม่ได้จริง (สิทธิ์เพิ่งหมด/ลูกค้าใช้ครบ/หมดเวลา) → ต้องไม่ทำให้ขายไม่ได้: ถอดออกแล้วให้ตรวจยอดใหม่
          if(!autoLines.length)throw e;
          const ids=new Set(autoLines.map(l=>l.lineId));
          await checkoutRequest("preview",uuidv4(),branchId,{draft:{...draft,items:draft.items.map(i=>ids.has(i.lineId)?{...i,line_campaign_code:null}:i)}}).catch(()=>{throw e;});
          for(const l of autoLines)cart.setLineCampaign(l.lineId,null,true);
          toast.push({tone:"warn",title:L("โปรที่ใส่ให้ใช้ไม่ได้แล้ว — เอาออกให้แล้ว","The added promo can't be used — removed","自动优惠已不可用 — 已移除"),body:`${e instanceof Error?e.message:""}\n${L("ตรวจยอดใหม่กับลูกค้าแล้วกดชำระเงินอีกครั้ง","Check the new total with the customer and press Pay again","请与顾客核对新金额后再次收款")}`.trim()});
          return null;
        });
        if(!fresh)return;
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
  function putPending(input: PendingItemInput, approvedBy?: string, approvalId?: string) {
    cart.addCustomLine({ name: input.name, unit_price: input.unit_price, qty: input.qty, kind: "goods", sku: "PENDING", pending_sku: { ...input.pending, approved_by: approvedBy ?? null, approval_id: approvalId ?? null } });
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
      state: cart.holdState(),
    };
    await holdBill(bill);
    setHolds(await listHolds(branchId));
    cart.clear();
    toast.push({ tone: "info", title: t.pos.hold });
  }

  async function resumeHold(h: HeldBill) {
    cart.restoreHold(h.lines as CartLine[], h.state, h.customer_name);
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
        items:cart.lines.map(l=>({...l,discount_amount:l.discount_amount>0?l.discount_amount:0,line_campaign_code:l.campaign?.code??null,film:!!l.film_job_id,...(l.gift_declined?{declined_qty:l.gift_declined}:{})})).concat(declinedGiftItems() as never[]),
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

  // โปรที่ผูกกับสินค้า → ใส่ให้เองทันที (ค่าเริ่มต้น) พนักงานกดเอาออกได้ · โปรที่ใส่เองไม่ได้ (เฉพาะกลุ่มลูกค้า ฯลฯ) แจ้งให้เลือกที่ปุ่ม %
  const [confirmBox, setConfirmBox] = useState<{ title: string; body: string; yes: string; no?: string; onYes: () => void } | null>(null);
  const promoAsked = useRef<Set<string>>(new Set());
  const askKey = cart.lines.map((l) => `${l.lineId}:${l.sku}:${l.qty}:${l.campaign?.id ?? ""}:${l.promo_off ? 1 : 0}:${l.unit_price}:${l.discount_amount}:${l.discount_percent}:${l.is_gift ? 1 : 0}`).join("|")
    + `#${promos.map((p) => `${p.id}:${p.value}`).join(",")}#${cart.customerId ?? ""}#${cart.couponCode ?? ""}#${deferredMode || hasPendingSku ? 1 : 0}`;
  useEffect(() => {
    if (!cart.lines.length) { promoAsked.current.clear(); return; }
    const auto = autoLinePromos(cart.lines, promos, { hasCustomer: !!cart.customerId, couponCode: cart.couponCode, off: deferredMode || hasPendingSku });
    for (const c of auto) {
      cart.setLineCampaign(c.lineId, c.campaign);
      const k = `${c.lineId}:auto:${c.campaign?.id}`;
      if (!c.campaign || promoAsked.current.has(k)) continue;
      promoAsked.current.add(k);
      toast.push({ tone: "ok", title: L(`ใส่โปรให้แล้ว: ${c.campaign.name}`, `Promo added: ${c.campaign.name}`, `已自动使用：${c.campaign.name}`),
        body: L(`${c.name} · ลด ${formatTHB(c.amount, false)} — ไม่ใช้กด “เอาออก” ที่สินค้า`, `${c.name} · −${formatTHB(c.amount, false)} — tap “Remove” on the item to skip it`, `${c.name} · 减 ${formatTHB(c.amount, false)} — 不用可点“移除”`) });
    }
    if (deferredMode || hasPendingSku) return;
    for (const l of cart.lines) {
      if (l.campaign || l.promo_off || l.is_gift || auto.some((c) => c.lineId === l.lineId)) continue;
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
      refreshReceiptTpl(); setReceiptUrl(null);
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
    setReceiptUrl(docUrl);
    const builder = buildReceipt({
      docUrl,
      order,
      branch,
      cashier: employee ?? undefined,
      salesperson: staff.find((s) => s.id === order.salesperson_id),
      company: COMPANY,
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

  const inCartQty = new Map<string, number>();
  for (const l of cart.lines) if (l.product_id && l.gift_source !== "campaign") inCartQty.set(l.product_id, (inCartQty.get(l.product_id) ?? 0) + l.qty);
  const toItem = (p: Product): SellItem => {
    const sl = stock.get(p.id), qty = availableQty(sl), pe = priceBook.branchId === branchId ? priceEntry(p.id) : null;
    return {
      p, qty, name: pick({ th: p.name_th, en: p.name_en, zh: p.name_zh }),
      brand: multiBrand && p.brand_id ? brandNames.get(p.brand_id) : undefined,
      price: pe ? pe.price : p.price, listPrice: pe ? pe.list_price : undefined,
      priceNote: pe ? `${pe.rule_name ?? ""}${pe.ends_at ? ` · ${L("ถึง", "until", "至")} ${new Date(pe.ends_at).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short" })}` : ""}` : undefined,
      state: blocked.has(p.id) ? "blocked" : !p.is_stocked ? "nostock" : qty <= 0 ? "out" : qty <= (sl?.reorder_point ?? p.reorder_point) ? "low" : "ok",
      blockedWhy: blocked.get(p.id), condition: condLabel(p), conditionUnsure: p.unit_condition_source === "code",
      promo: promoSkus.has(p.sku), inCart: inCartQty.get(p.id) ?? 0,
    };
  };
  // แถบหยิบเร็ว: มีของในตะกร้า → ของที่มักซื้อคู่กัน · ยังว่าง → ขายบ่อย (แสดงเมื่อสินค้าเยอะพอให้ต้องเลื่อนหา)
  const byId = new Map(shelf.map((p) => [p.id, p]));
  const sellable = (p?: Product): p is Product => !!p && p.is_active && toItem(p).price > 0 && !blocked.has(p.id) && (!p.is_stocked || availableQty(stock.get(p.id)) > 0) && (p.unit_condition ?? "normal") === "normal";
  const browsing = !query.trim() && categoryId === "all" && brandFilter === "all";
  const pairPicks = browsing && insights && cart.lines.length ? suggestPairs(insights, [...inCartQty.keys()]).map((x) => byId.get(x.id)).filter(sellable).slice(0, 8) : [];
  const hotPicks = browsing && insights && !pairPicks.length && shelf.length > 12 ? [...insights.sold].sort((a, b) => b[1] - a[1]).map(([id]) => byId.get(id)).filter(sellable).slice(0, 8) : [];

  // สิ่งที่ต้องทำก่อนรับเงิน — เงื่อนไขเดียวกับที่ beginCheckout ตรวจ (บอกล่วงหน้า กดแล้วพาไปแก้)
  const normalSale = !deferredMode && !hasPendingSku;
  const todos: TodoItem[] = [];
  if (normalSale) for (const l of cart.lines) {
    if (!l.is_gift && l.kind === "goods" && Number(l.unit_price) <= 0) todos.push({ key: `p${l.lineId}`, tone: "danger", text: L(`${l.name} ยังไม่ตั้งราคา`, `${l.name} has no price`, `${l.name} 尚未定价`) });
    if (l.track_serial && l.serials.length !== l.qty) todos.push({ key: `s${l.lineId}`, tone: "warn", text: L(`ใส่ SN อีก ${Math.max(0, l.qty - l.serials.length)} ตัว · ${l.name}`, `${Math.max(0, l.qty - l.serials.length)} SN to add · ${l.name}`, `还需 ${Math.max(0, l.qty - l.serials.length)} 个 SN · ${l.name}`), onClick: () => setSerialLineId(l.lineId) });
  }
  // ของแถมจากแคมเปญ → รวมเป็นกลุ่มเดียวในตะกร้า · ตัวที่ของไม่พอ เซิร์ฟเวอร์จะไม่ให้รับเงิน จึงบอกไว้ก่อน
  const optText = (o: GiftSlot["options"][number]) => `${o.product.name_th}${o.blocked ? ` · ${L("ระงับขาย", "blocked", "停售")}` : !o.ok ? ` · ${L("หมด", "out", "缺货")}` : Number.isFinite(o.available) ? ` · ${L("เหลือ", "left", "剩")} ${o.available}` : ""}`;
  const canDecline = !!employee && can(employee, "pos.gift_decline");
  // จำนวนที่ให้ได้จริงของช่อง (ตามของที่เหลือ) — ใช้กับปุ่ม "เอาของแถมที่ไม่พอออก"
  const giftFit = (x: GiftSlot) => { const o = x.options.find((v) => v.product.id === x.chosen); return !o || o.blocked || !o.product.is_active ? 0 : Math.max(0, Math.min(x.entitled, Math.floor(o.available))); };
  const setTake = (x: GiftSlot, n: number) => setGiftTake((t) => { const c = { ...t }; if (n >= x.entitled) delete c[x.key]; else c[x.key] = Math.max(0, n); return c; });
  const giftRows: GiftRow[] = !cart.lines.length ? [] : giftSlots.filter((x) => x.chosen && !x.skipped).map((x) => {
    const l = cart.lines.find((v) => v.gift_slot === x.key), o = x.options.find((v) => v.product.id === x.chosen)!;
    return {
      lineId: `gift:${x.key}`, sku: o.product.sku, image: o.product.image_url, name: o.product.name_th, qty: x.taken, entitled: x.entitled, campaign: x.campaignName, short: x.taken > 0 && !o.ok,
      onQty: canDecline ? (n) => setTake(x, n) : undefined,
      serial: l?.track_serial ? { have: l.serials.length, onOpen: () => setSerialLineId(l.lineId) } : undefined,
      choice: x.options.length > 1 ? { value: x.chosen ?? "", options: x.options.map((v) => ({ id: v.product.id, label: optText(v), disabled: !v.ok })), onChange: (id) => setGiftChoice((c) => ({ ...c, [x.key]: id })) } : undefined,
    };
  });
  const shortGifts = giftRows.filter((r) => r.short);
  const dropShortGifts = () => { for (const x of giftSlots) if (shortGifts.some((r) => r.lineId === `gift:${x.key}`)) setTake(x, giftFit(x)); };
  const otherGiftWarns = giftWarns.filter((w) => !shortGifts.some((r) => w.includes(r.name) && !!r.campaign && w.includes(r.campaign)));
  if (normalSale && shortGifts.length) todos.push({ key: "gift", tone: "danger",
    text: canDecline ? L(`ของแถมไม่พอ ${shortGifts.length} รายการ — แตะเพื่อเอาออกแล้วขายต่อ`, `${shortGifts.length} gift(s) out of stock — tap to remove them and continue`, `${shortGifts.length} 项赠品不足 — 点击移除后继续销售`)
      : L(`ของแถมไม่พอ ${shortGifts.length} รายการ — ยังรับเงินไม่ได้ แจ้งหัวหน้า`, `${shortGifts.length} gift(s) out of stock — can't take payment, tell a supervisor`, `${shortGifts.length} 项赠品不足 — 暂无法收款，请联系主管`),
    onClick: canDecline ? dropShortGifts : () => setGiftsOpen(true) });
  if (normalSale) for (const [id, n] of inCartQty) {
    const p = products.find((x) => x.id === id), have = availableQty(stock.get(id));
    if (p?.is_stocked && stock.has(id) && !filmRollIds.has(id) && n > have) todos.push({ key: `q${id}`, tone: "warn", text: L(`${p.name_th} เกินของที่มี — ใส่ ${n} เหลือ ${Math.max(0, have)}`, `${p.name_th}: ${n} in cart, ${Math.max(0, have)} left`, `${p.name_th}：已加 ${n}，仅剩 ${Math.max(0, have)}`) });
  }
  if (normalSale) { const u = cart.lines.find((l) => !l.campaign && !l.promo_off && !l.is_gift && linePromos(l).length); if (u) todos.push({ key: "promo", tone: "tip", text: L(`ยังไม่ได้ใช้ส่วนลดของ ${u.name}`, `Unused discount on ${u.name}`, `${u.name} 有未使用折扣`), onClick: () => setLineDiscountId(u.lineId) }); }
  const units = cart.lines.reduce((n, l) => n + (l.gift_source === "campaign" ? 0 : l.film_job_id ? 1 : l.qty), 0);
  const askClear = () => setConfirmBox({ title: L("ล้างตะกร้า?", "Clear the cart?", "清空购物车？"), body: L(`นำสินค้าทั้ง ${cart.lines.filter((l) => l.gift_source !== "campaign").length} รายการออกจากบิลนี้ — ถ้าลูกค้าจะกลับมา ใช้ “พักบิล” แทน`, `Remove all ${cart.lines.filter((l) => l.gift_source !== "campaign").length} items from this bill. If the customer is coming back, use “Hold” instead.`, `移除本单全部 ${cart.lines.filter((l) => l.gift_source !== "campaign").length} 项。若顾客稍后回来，请改用“挂单”。`), yes: L("ล้างตะกร้า", "Clear cart", "清空"), onYes: () => cart.clear() });
  // วิธีส่งมอบ (เลือกได้อย่างเดียว): รับของเลย / มารับทีหลัง / ขายก่อน
  const handover = deferredMode ? "deferred" : (isLiveMode() ? pickupLater : reserveMode) ? "later" : "now";
  const setHandover = (v: "now" | "later" | "deferred") => {
    setDeferredMode(v === "deferred");
    setPickupLater(isLiveMode() && v === "later"); setReserveMode(!isLiveMode() && v === "later");
  };
  const iconBtn = "h-8 px-2 rounded-lg inline-flex items-center gap-1 text-[12px] font-medium text-muted hover:text-ink hover:bg-surface2 disabled:opacity-35 disabled:pointer-events-none";

  return (
    <div className={`relative grid h-[calc(100dvh-3.5rem)] page-enter transition-[grid-template-columns] duration-300 ${cartExpanded ? "md:grid-cols-[minmax(0,1fr)_480px] lg:grid-cols-[minmax(0,1fr)_600px] xl:grid-cols-[minmax(0,1fr)_720px]" : "md:grid-cols-[minmax(0,1fr)_360px] lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]"}`}>
      {/* ================= ฝั่งสินค้า ================= */}
      <section className={`flex-col min-h-0 min-w-0 md:flex ${mobileCart && !guideOn ? "hidden" : "flex"}`}>
        <div className="px-3 sm:px-4 pt-3 pb-2 flex flex-wrap sm:flex-nowrap gap-2">
          <div className="relative basis-full sm:basis-auto sm:flex-1">
            {snBusy ? <Loader2 size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand animate-spin" /> : <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />}
            <Input
              data-guide="pos-search"
              ref={searchRef}
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSearchEnter();
                else if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); }
                else if (e.key === "ArrowDown" && visible.length) { e.preventDefault(); setSelIdx((i) => Math.min(visible.length - 1, i + 1)); }
                else if (e.key === "ArrowUp" && selIdx >= 0) { e.preventDefault(); setSelIdx((i) => i - 1); }
              }}
              placeholder={L("สแกนบาร์โค้ด / SN หรือพิมพ์ชื่อสินค้า", "Scan barcode / SN or type a product name", "扫描条码 / SN 或输入商品名")}
              className="!h-12 !pl-11 !pr-11 !text-[15px]"
            />
            {query ? <button type="button" onClick={() => { setQuery(""); searchRef.current?.focus(); }} aria-label={L("ล้างคำค้น", "Clear search", "清除搜索")} className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-ink hover:bg-surface2"><X size={16} /></button> : null}
          </div>
          {filmAvailable ? (
            <button type="button" onClick={() => setFilmOpen(true)} className="flex-1 sm:flex-none shrink-0 h-12 px-3.5 rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap bg-brand text-brandInk font-semibold text-[13.5px] hover:bg-brandHover active:scale-[.98] transition">
              <Car size={17} />{L("งานติดฟิล์ม", "Film job", "贴膜")}
            </button>
          ) : null}
          <button type="button" data-guide="pos-pending-open" onClick={() => openPending(query.trim())} title={L("เพิ่มสินค้าที่ยังไม่มีในระบบ", "Add an item not yet in the system", "添加系统中尚无的商品")}
            className="flex-1 sm:flex-none shrink-0 h-12 px-3 rounded-xl border border-line bg-surface inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-[13px] font-medium hover:border-brand/40 hover:text-brand">
            <PackagePlus size={16} /><span className="sm:hidden xl:inline">{L("นอกระบบ", "Not listed", "未建档")}</span>
          </button>
          <button type="button" data-guide="pos-hold-list" onClick={() => setHoldOpen(true)} title={t.pos.holdList}
            className="flex-1 sm:flex-none shrink-0 h-12 px-3 rounded-xl border border-line bg-surface inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-[13px] font-medium hover:border-brand/40 hover:text-brand">
            <PauseCircle size={16} /><span className="sm:hidden xl:inline">{L("บิลพัก", "Held", "挂单")}</span>
            {holds.length ? <span className="min-w-5 h-5 px-1 grid place-items-center rounded-full bg-warn/[0.15] text-warn text-[11px] font-bold tnum">{holds.length}</span> : null}
          </button>
        </div>

        <div className="px-3 sm:px-4 pb-2 flex items-center gap-2 border-b border-line">
          <div data-guide="pos-categories" className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto">
            {multiBrand ? (<>
              {[{ id: "all", name: t.common.all as string, n: shelf.length }, ...branchBrandList].map((b) => (
                <button key={b.id} type="button" aria-pressed={brandFilter === b.id} onClick={() => setBrandFilter(b.id)} translate={b.id === "all" ? undefined : "no"}
                  className={`shrink-0 h-9 px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors ${brandFilter === b.id ? "bg-ink text-surface" : "bg-surface2 text-ink hover:bg-line"}`}>
                  {b.name}<span className="text-[11px] font-normal opacity-65 tnum">{b.n}</span>
                </button>
              ))}
              {shelfCategories.length > 1 ? <span className="shrink-0 w-px h-5 bg-line mx-1" /> : null}
            </>) : null}
            {shelfCategories.length > 1 || !multiBrand ? [{ id: "all", label: multiBrand ? L("ทุกหมวด", "All categories", "全部分类") : t.common.all, n: 0 }, ...(shelfCategories.length > 1 ? shelfCategories : [])].map((c) => (
              <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => { setCategoryId(c.id); setSubCatId("all"); }}
                className={`shrink-0 h-9 px-3 rounded-xl border text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors ${categoryId === c.id ? "border-brand text-brand bg-brand/[0.08]" : "border-line text-muted hover:text-ink"}`}>
                {c.label}{c.n ? <span className="text-[11px] font-normal opacity-65 tnum">{c.n}</span> : null}
              </button>
            )) : null}
          </div>
          <button type="button" aria-pressed={inStockOnly} onClick={() => setInStockOnly((v) => !v)} title={L("แสดงเฉพาะสินค้าที่มีของพร้อมขาย", "Show only items in stock", "仅显示有货商品")}
            className={`shrink-0 h-9 px-2.5 rounded-xl border text-[12.5px] font-medium inline-flex items-center gap-1.5 ${inStockOnly ? "border-brand text-brand bg-brand/[0.08]" : "border-line text-muted hover:text-ink"}`}>
            <PackageCheck size={14} /><span className="hidden lg:inline">{L("มีของ", "In stock", "有货")}</span>
          </button>
          <div className="shrink-0 hidden sm:flex rounded-xl bg-surface2 p-0.5">
            {([[false, LayoutGrid, L("มุมมองการ์ด", "Card view", "卡片视图")], [true, ListIcon, L("มุมมองรายการ", "List view", "列表视图")]] as const).map(([v, Icon, label]) => (
              <button key={String(v)} type="button" title={label} aria-label={label} aria-pressed={listView === v} onClick={() => changeView(v)} className={`h-8 w-8 grid place-items-center rounded-[10px] ${listView === v ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}><Icon size={15} /></button>
            ))}
          </div>
        </div>

        {subCategories.length ? (
          <div className="px-3 sm:px-4 py-1.5 flex items-center gap-1 overflow-x-auto border-b border-line" role="group" aria-label={L("หมวดย่อย", "Subcategories", "子分类")}>
            {[{ id: "all", label: t.common.all as string, n: 0 }, ...subCategories].map((c) => (
              <button key={c.id} type="button" aria-pressed={subCatId === c.id} onClick={() => setSubCatId(c.id)}
                className={`shrink-0 h-8 px-2.5 rounded-lg text-[12px] inline-flex items-center gap-1.5 transition-colors ${subCatId === c.id ? "bg-brand/[0.1] text-brand font-semibold" : "text-muted hover:text-ink hover:bg-surface2"}`}>
                {c.label}{c.n ? <span className="text-[11px] font-normal opacity-65 tnum">{c.n}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
        <div data-guide="pos-products" className={`flex-1 overflow-y-auto p-3 sm:p-4 ${cart.lines.length ? "pb-24 md:pb-4" : ""}`}>
          {pairPicks.length ? <QuickStrip icon="pair" title={L("ลูกค้ามักซื้อคู่กัน", "Often bought together", "常一起购买")} hint={L("ลองเสนอให้ลูกค้า", "Worth suggesting", "可向顾客推荐")} items={pairPicks.map(toItem)} onAdd={addProduct} />
            : <QuickStrip icon="hot" title={L("ขายบ่อยที่สาขานี้", "Best sellers here", "本店热销")} hint={L("60 วันล่าสุด", "last 60 days", "近 60 天")} items={hotPicks.map(toItem)} onAdd={addProduct} />}
          {visible.length ? (<>
            {query.trim() ? <p className="mb-2 text-[12px] text-muted">{L(`พบ ${matched.length.toLocaleString()} รายการ`, `${matched.length.toLocaleString()} found`, `找到 ${matched.length.toLocaleString()} 项`)}<span className="hidden md:inline"> · {L("กดลูกศรขึ้น/ลงเพื่อเลือก แล้ว Enter ใส่ตะกร้า", "use the up/down arrows to pick, Enter to add", "用上下箭头选择，回车加入")}</span></p> : null}
            {listView ? (
              <div className="rounded-2xl border border-line bg-surface divide-y divide-line overflow-hidden">
                {visible.map((p, n) => <ProductRow key={p.id} i={toItem(p)} active={n === selIdx} onAdd={() => addProduct(p)} />)}
              </div>
            ) : (
              <div className={`grid gap-2.5 xl:gap-3 grid-cols-[repeat(auto-fill,minmax(148px,1fr))] ${visible.length <= 8 ? "sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] xl:grid-cols-[repeat(auto-fill,minmax(270px,1fr))]" : "xl:grid-cols-[repeat(auto-fill,minmax(196px,1fr))] 2xl:grid-cols-[repeat(auto-fill,minmax(224px,1fr))]"}`}>
                {visible.map((p, n) => <ProductCard key={p.id} i={toItem(p)} active={n === selIdx} onAdd={() => addProduct(p)} />)}
              </div>
            )}
            {matched.length > visible.length ? <p className="mt-3 text-center text-[12px] text-muted">{L(`แสดง ${visible.length} จาก ${matched.length.toLocaleString()} รายการ — พิมพ์ค้นหาหรือเลือกหมวดเพื่อให้เจาะจงขึ้น`, `Showing ${visible.length} of ${matched.length.toLocaleString()} — search or pick a category to narrow down`, `显示 ${visible.length}/${matched.length.toLocaleString()} — 请搜索或选择分类缩小范围`)}</p> : null}
          </>) : (
            <div>
              <EmptyState icon={<Barcode size={28} />} title={query.trim() ? L(`ไม่พบ “${query.trim()}” ในระบบ`, `“${query.trim()}” not found`, `未找到“${query.trim()}”`) : inStockOnly ? L("ไม่มีสินค้าที่มีของในกลุ่มนี้", "Nothing in stock in this group", "该分组暂无有货商品") : t.common.empty}
                body={query.trim() && query.trim().length >= 4 && isLiveMode() ? L("ถ้าเป็นเลข SN กด Enter หรือปุ่มด้านล่างเพื่อตรวจ", "If this is an SN, press Enter or the button below to check it", "如为 SN，请按回车或下方按钮查询") : t.pos.scanOrSearch} />
              {query.trim() ? (
                <div className="flex flex-wrap justify-center gap-2 -mt-2">
                  {query.trim().length >= 4 && isLiveMode() ? <Button size="sm" variant="primary" loading={snBusy} onClick={onSearchEnter}><Barcode size={14} />{L("ตรวจเป็นเลข SN", "Check as an SN", "按 SN 查询")}</Button> : null}
                  <Button data-guide="pos-pending-cta" size="sm" variant="soft" onClick={() => openPending(query.trim())}>
                    <PackagePlus size={14} />{L("ขายเป็นสินค้าที่ยังไม่มีในระบบ", "Sell as an item not yet in the system", "作为系统中尚无的商品销售")}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* มือถือ: แถบตะกร้าลอย — แตะเพื่อเปิดตะกร้าเต็มจอ */}
        {cart.lines.length && !guideOn ? (
          <button type="button" onClick={() => setMobileCart(true)} className="md:hidden absolute inset-x-3 bottom-3 h-14 px-4 rounded-2xl bg-ink text-surface shadow-card flex items-center gap-3">
            <span className="relative"><ShoppingCart size={20} /><span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-brand text-brandInk text-[10.5px] font-bold tnum">{units}</span></span>
            <span className="ml-1 text-[14px] font-semibold">{L("ดูตะกร้า", "View cart", "查看购物车")}</span>
            <AnimatedNumber value={totals.grandTotal} money decimals={2} className="ml-auto text-[17px] font-bold tnum" /><ChevronRight size={18} />
          </button>
        ) : null}
      </section>

      {/* ================= ตะกร้า ================= */}
      <aside className={`flex-col min-h-0 min-w-0 bg-surface md:border-l border-line md:flex ${mobileCart || guideOn ? "flex" : "hidden"}`}>
        <div className="pl-4 pr-2 h-12 shrink-0 flex items-center gap-1 border-b border-line">
          <button type="button" onClick={() => setMobileCart(false)} aria-label={L("กลับไปเลือกสินค้า", "Back to products", "返回选商品")} className="md:hidden -ml-2 mr-1 h-9 w-9 grid place-items-center rounded-lg hover:bg-surface2"><ArrowLeft size={18} /></button>
          <span className="text-[15px] font-bold mr-auto whitespace-nowrap">{t.pos.cart}{units ? <span className="ml-1.5 text-[12px] font-medium text-muted tnum">{units} {L("ชิ้น", "pcs", "件")}</span> : null}</span>
          <div data-guide="pos-cart-actions" className="flex items-center">
            <button type="button" className={iconBtn} onClick={() => void doHold()} disabled={!cart.lines.length} title={L("พักบิล (F4)", "Hold (F4)", "挂单 (F4)")}><PauseCircle size={15} />{L("พักบิล", "Hold", "挂单")}</button>
            <button type="button" className={iconBtn} disabled={!can(employee, "pos.open_drawer")} onClick={() => void openCashDrawer(session.printer)} title={L("เปิดลิ้นชักเงิน", "Open cash drawer", "打开钱箱")}><Inbox size={15} /><span className="md:hidden lg:inline">{L("ลิ้นชัก", "Drawer", "钱箱")}</span></button>
            <button type="button" className={`${iconBtn} hover:!text-danger`} onClick={askClear} disabled={!cart.lines.length} title={L("ล้างตะกร้า", "Clear cart", "清空购物车")}><Trash2 size={15} />{L("ล้าง", "Clear", "清空")}</button>
          </div>
          <button onClick={() => setCartExpanded((v) => !v)} title={cartExpanded ? L("ย่อตะกร้า", "Collapse cart", "收起购物车") : L("ขยายตะกร้า", "Expand cart", "展开购物车")}
            className="hidden lg:grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface2">
            {cartExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
        {/* ลูกค้า/โปร/รายการสินค้าเลื่อนไปด้วยกัน — จอเตี้ยยังเห็นรายการได้มาก · ยอด+ปุ่มชำระติดล่างเสมอ */}
        <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="px-4 py-2.5 border-b border-line space-y-2 shrink-0">
          <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2">
          {cart.customerName ? (
            <div data-guide="pos-customer" className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand/[0.06] pl-2 pr-0.5 h-11 min-w-0">
              <Avatar name={cart.customerName} size={28} />
              <button onClick={() => setCustomerOpen(true)} className="min-w-0 flex-1 text-left">
                <span className="block text-[12.5px] font-semibold leading-tight truncate">{cart.customerName}</span>
                <span className="block text-[11px] text-muted leading-tight truncate">
                  {cart.customerPhone || (cart.customerId ? L("สมาชิก", "Member", "会员") : L("แตะเพื่อเปลี่ยน", "Tap to change", "点按更改"))}
                </span>
              </button>
              <button onClick={() => cart.clearCustomer()} className="h-9 w-8 grid place-items-center rounded-lg text-muted hover:text-danger shrink-0" aria-label={L("ล้างลูกค้า", "Clear customer", "清除客户")}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              data-guide="pos-customer"
              onClick={() => setCustomerOpen(true)}
              className="flex items-center gap-2 h-11 px-3 min-w-0 rounded-xl border border-dashed border-line text-[12.5px] font-medium hover:text-brand hover:border-brand/50 transition-colors"
            >
              <UserPlus size={15} className="shrink-0 text-muted" />
              <span className="flex-1 text-left truncate">{L("เลือก / สร้างลูกค้า", "Select / create customer", "选择/创建客户")}</span>
            </button>
          )}
          <div data-guide="pos-salesperson" className="relative min-w-0" title={L("พนักงานขาย (ใช้คิดค่าคอม)", "Salesperson (for commission)", "销售员（计提成）")}>
            <UserRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <Select
              aria-label={L("พนักงานขาย", "Salesperson", "销售员")}
              value={cart.defaultSalespersonId ?? ""}
              onChange={(e) => cart.setDefaultSalesperson(e.target.value || null)}
              className="!h-11 !pl-8 !text-[12.5px]"
            >
              <option value="">{t.pos.selectSalesperson}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nickname ?? s.first_name}
                </option>
              ))}
            </Select>
          </div>
          </div>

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
                <div className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/[0.08] px-2.5 py-2">
                  <Sparkles size={14} className="text-ok shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-ink truncate">{L("แนะนำ", "Suggested", "推荐")}: {bestPromo.p.name}</p>
                    <p className="text-[10px] text-muted truncate">{bestPromo.p.target_skus.length ? `${L("เฉพาะ", "Only", "仅限")} ${bestPromo.p.target_skus.join(", ")}` : L("ทั้งบิล", "Whole bill", "整单")} · {L("ลด", "−", "减")} {formatTHB(bestPromo.amt, false)}</p>
                  </div>
                  <button onClick={() => void applyPromo(bestPromo.p)} disabled={couponChecking} className="h-7 px-2.5 rounded-lg bg-ok text-white text-[11px] font-semibold shrink-0 disabled:opacity-50">{L("ใช้เลย", "Apply", "使用")}</button>
                </div>
              ) : nearPromo ? (
                <p className="rounded-xl bg-warn/[0.08] border border-warn/25 px-2.5 py-1.5 text-[11px] text-ink">
                  <Sparkles size={12} className="inline -mt-0.5 text-warn" /> {L(`ซื้อเพิ่มอีก ${formatTHB(nearPromo.p.min_spend - nearPromo.gross, false)} ได้โปร "${nearPromo.p.name}"`, `Add ${formatTHB(nearPromo.p.min_spend - nearPromo.gross, false)} more for "${nearPromo.p.name}"`, `再买 ${formatTHB(nearPromo.p.min_spend - nearPromo.gross, false)} 可享 ${nearPromo.p.name}`)}
                </p>
              ) : null}
              {/* เลือกแคมเปญส่วนลดเป็นการ์ด (พนักงานกดเลือกได้เลย) */}
              <div className="flex gap-2">
              {promos.length ? (
                <button onClick={() => setPromoOpen(true)} className="shrink-0 h-9 px-2.5 rounded-xl bg-brand/10 text-brand text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-brand/20 transition-colors">
                  <Gift size={14} /> {L("เลือกโปร", "Promotions", "选择优惠")}{promos.filter(promoRelevant).length ? <span className="min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-brand text-brandInk text-[10.5px] tnum">{promos.filter(promoRelevant).length}</span> : null}
                </button>
              ) : null}
              <div data-guide="pos-coupon" className="flex-1 min-w-0 flex gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Ticket size={13} className="absolute left-2.5 top-[11px] text-muted" />
                  <input
                    value={couponInput}
                    onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponMsg(null); }}
                    onKeyDown={(e) => { if (e.key === "Enter") void applyCoupon(); }}
                    placeholder={L("รหัสคูปอง", "Coupon code", "优惠券码")}
                    className="w-full h-9 pl-7 pr-2 rounded-xl bg-surface2/60 border border-line outline-none text-xs font-mono uppercase focus:border-brand/40"
                  />
                </div>
                <button
                  onClick={() => void applyCoupon()} disabled={!couponInput.trim() || couponChecking}
                  className="h-9 px-3 rounded-xl bg-surface2 text-xs font-semibold text-ink hover:bg-line disabled:opacity-40"
                >
                  {couponChecking ? "…" : L("ใช้", "Apply", "使用")}
                </button>
              </div>
              </div>
              {couponMsg && <p className="text-[11px] text-danger px-1">{couponMsg}</p>}
            </div>
          )}
        </div>

        {giftLoadError?<div role="alert" className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger">{giftLoadError}<Button variant="soft" className="ml-2" onClick={()=>setGiftReload(v=>v+1)}>{L("ตรวจสิทธิ์ของแถมอีกครั้ง", "Re-check gift eligibility", "重新检查赠品资格")}</Button></div>:null}
        {/* ของแถมไม่พอ: บรรทัดเดียว กดดูรายละเอียด — ไม่ดันสินค้าในตะกร้าหายจากจอ */}
        {otherGiftWarns.length > 0 && (
          <details className="mx-4 mt-2 shrink-0 rounded-xl bg-danger/10 text-danger text-[12px] group">
            <summary className="h-9 px-3 flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-medium">
              <AlertTriangle size={13} className="shrink-0" /><span className="flex-1">{L(`แจ้งเรื่องของแถม ${otherGiftWarns.length} รายการ`, `${otherGiftWarns.length} gift notice(s)`, `赠品提示 ${otherGiftWarns.length} 条`)}</span>
              <ChevronRight size={14} className="shrink-0 opacity-70 transition-transform group-open:rotate-90" />
            </summary>
            <ul className="px-3 pb-2.5 space-y-1 max-h-40 overflow-y-auto text-[11.5px] leading-snug">{otherGiftWarns.map((w, n) => <li key={n}>{w}</li>)}</ul>
          </details>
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
        <div data-guide="pos-cart">
          {cart.lines.length ? (
            <>
            <ul className="divide-y divide-line">
              {cart.lines.filter((l) => l.gift_source !== "campaign").map((l) => {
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
                          {isFilm && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand/[0.12] text-brand align-middle">{L("งานติดฟิล์ม", "Film job", "贴膜")}</span>}
                          {l.pending_sku && <span data-guide="pos-pending-badge" className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-warn/[0.15] text-warn align-middle">{L("ยังไม่มี SKU ในระบบ", "No SKU in system yet", "系统中尚无 SKU")}</span>}
                          {l.is_gift && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-ink text-surface align-middle inline-flex items-center gap-0.5"><Gift size={9} />{l.gift_source === "campaign" ? L("ของแถมแคมเปญ", "Campaign gift", "活动赠品") : L("ของแถม", "Gift", "赠品")}</span>}
                        </p>
                        <p className="text-[10px] font-mono text-muted mt-0.5" translate="no">{l.pending_sku ? [l.pending_sku.brand_name, l.pending_sku.barcode, l.pending_sku.serials?.length ? `SN ${l.pending_sku.serials.join(", ")}` : null].filter(Boolean).join(" · ") || L("รอหลังบ้านผูก SKU", "Awaiting SKU mapping", "等待绑定 SKU") : l.sku}</p>
                      </div>
                      {!isCampaignGift && (
                        <button onClick={() => cart.removeLine(l.lineId)} className="text-muted hover:text-danger p-1">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 mt-2">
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
                          <span className="w-7 text-center text-sm font-medium tnum">{l.qty}</span>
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
                          className={`h-8 px-2 shrink-0 whitespace-nowrap rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 ${
                            l.is_gift ? "border-ink bg-ink text-surface" : "border-line text-muted hover:text-ink"
                          }`}
                        >
                          <Gift size={12} /><span className="hidden lg:inline">{L("แถม", "Gift", "赠")}</span>
                        </button>
                      )}

                      {!l.is_gift && !isFilm && (
                        <button
                          data-guide="pos-line-discount"
                          onClick={() => setLineDiscountId(l.lineId)}
                          className={`relative h-8 px-2 shrink-0 whitespace-nowrap rounded-lg border text-[11px] font-medium ${
                            l.discount_percent || l.discount_amount || l.campaign ? "border-danger/40 text-danger bg-danger/[0.08]" : linePromos(l).length ? "border-brand/50 text-brand bg-brand/5" : "border-line text-muted"
                          }`}
                          disabled={discLimit <= 0 && !needsApproval(employee, "pos.discount") && !linePromos(l).length && !l.campaign}
                          title={linePromos(l).length && !l.campaign ? L("มีส่วนลดที่ตั้งไว้", "Preset discount available", "有预设折扣") : undefined}
                        >
                          {linePromos(l).length && !l.campaign ? <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-brand ring-2 ring-surface" /> : null}
                          <Percent size={12} className="inline -mt-0.5" />{" "}
                          {l.discount_percent ? `${l.discount_percent}%` : l.discount_amount ? formatTHB(l.discount_amount, false) : L("ลด", "Disc.", "折")}
                        </button>
                      )}

                      {l.track_serial ? (
                        <button
                          data-guide="pos-line-serial"
                          onClick={() => setSerialLineId(l.lineId)}
                          className={`h-8 px-2 shrink-0 whitespace-nowrap rounded-lg border text-[11px] font-medium ${
                            serialMissing ? "border-warn/50 text-warn bg-warn/[0.08]" : "border-ok/40 text-ok bg-ok/[0.08]"
                          }`}
                        >
                          <Barcode size={12} className="inline -mt-0.5" /> SN {l.serials.length}/{l.qty}
                        </button>
                      ) : null}

                      <span className="ml-auto text-[15px] font-bold tnum">{formatTHB(total, false)}</span>
                    </div>

                    {l.serials.length ? (
                      <p className="text-[10px] font-mono text-muted mt-1.5 truncate" translate="no">SN: {l.serials.join(", ")}</p>
                    ) : null}
                    {/* โปรรายสินค้า — ใช้แล้ว (ถอดได้) / มีโปรให้ใช้ (กดใช้ได้เลย) */}
                    {!l.is_gift && !isFilm ? (() => {
                      if (l.campaign) return (
                        <div className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-ok/[0.08] border border-ok/25 px-2 py-1 text-[10.5px] text-ok">
                          <CheckCircle2 size={12} className="shrink-0" />
                          <span className="truncate flex-1 font-medium">{L("โปร", "Promo", "优惠")}: {l.campaign.name} · −{formatTHB(lineCampaignDiscount(l), false)}</span>
                          {lineManualDiscount(l) > 0 ? <span className="shrink-0 text-warn font-semibold">{L("ลด 2 ชั้น", "2 discounts", "双重折扣")}</span> : null}
                          <button onClick={() => cart.setLineCampaign(l.lineId, null, true)} className="shrink-0 underline underline-offset-2 text-muted hover:text-danger">{L("เอาออก", "Remove", "移除")}</button>
                        </div>
                      );
                      const n = linePromos(l).length;
                      if (!n) return null;
                      return (
                        <button onClick={() => { if (l.promo_off) cart.setLineCampaign(l.lineId, null); /* ล้างธง → ระบบใส่โปรให้ใหม่เอง */ else setLineDiscountId(l.lineId); }} className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] text-brand hover:underline">
                          <Tag size={11} />{l.promo_off ? L(`เอาโปรออกแล้ว — ใส่กลับ ลด ${formatTHB(linePromos(l)[0].amt, false)}`, `Promo removed — add back −${formatTHB(linePromos(l)[0].amt, false)}`, `已移除优惠 — 放回 减 ${formatTHB(linePromos(l)[0].amt, false)}`) : L(`มีส่วนลดที่ตั้งไว้ ${n} รายการ — กด % เพื่อใช้`, `${n} preset discount(s) — tap %`, `${n} 个预设折扣`)}
                        </button>
                      );
                    })() : null}
                  </li>
                );
              })}
            </ul>
            <GiftGroup rows={giftRows} onDropShort={canDecline ? dropShortGifts : undefined} open={giftsOpen || guideOn} onToggle={() => setGiftsOpen((v) => !v)} />
            </>
          ) : (
            <CartStart holds={holds} onResume={(h) => void resumeHold(h)} onFocusSearch={() => { setMobileCart(false); setTimeout(() => searchRef.current?.focus(), 0); }} />
          )}
        </div>

        </div>

        <div data-guide="pos-totals" className="shrink-0 border-t border-line px-4 pt-2.5 pb-3 space-y-1.5 max-h-[60%] overflow-y-auto">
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
          <div className="flex items-end justify-between pt-1.5 border-t border-line">
            <span>
              <span className="block text-sm font-semibold">{t.pos.grandTotal}</span>
              <span className="block text-[11px] text-muted tnum">{t.pos.vat} {formatTHB(totals.vatAmount)}</span>
            </span>
            <AnimatedNumber value={totals.grandTotal} money decimals={2} className="text-[28px] leading-none font-bold tnum" />
          </div>

          <div data-guide="pos-later-options" className="space-y-1.5 pt-0.5">
            <div role="radiogroup" aria-label={L("วิธีส่งมอบ", "Handover", "交付方式")} className="flex rounded-xl bg-surface2 p-0.5">
              {([
                { v: "now", Icon: ShoppingCart, label: L("รับของเลย", "Take now", "立即取货") },
                { v: "later", Icon: Truck, label: isLiveMode() ? L("มารับทีหลัง", "Pick up later", "稍后取货") : L("จองของ", "Reserve", "预留") },
                ...(isLiveMode() ? [{ v: "deferred" as const, Icon: FileClock, label: L("ขายก่อน", "Sell now", "先售") }] : []),
              ] as const).map(({ v, Icon, label }) => (
                <button key={v} type="button" role="radio" aria-checked={handover === v} data-guide={v === "deferred" ? "pos-deferred-toggle" : undefined} onClick={() => setHandover(v)}
                  className={`flex-1 h-9 rounded-[10px] text-[12px] font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${handover === v ? (v === "deferred" ? "bg-warn/[0.15] text-warn font-semibold" : "bg-surface text-ink shadow-sm") : "text-muted hover:text-ink"}`}>
                  <Icon size={13} />{label}
                </button>
              ))}
            </div>
            {handover === "deferred" ? <p className="text-[11.5px] text-warn">{L("ขายก่อน · เติม SN / ข้อมูล แล้วปิดบิลภายหลัง", "Sell now · add SN / details and close the bill later", "先售 · 稍后补充 SN/资料再结单")}</p> : null}
            {handover === "later" || resvOrders.length ? (
              <div className="flex items-center justify-between gap-2 text-[11.5px]">
                {handover === "later" && isLiveMode() ? <label className="flex items-center gap-1.5 text-muted">{L("วันนัดรับ (ไม่บังคับ)", "Pickup date (optional)", "取货日期（选填）")}<input type="date" value={pickupDue} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setPickupDue(e.target.value)} className="h-8 px-1.5 rounded-lg border border-line bg-surface text-[12px] text-ink" /></label> : <span />}
                {resvOrders.length ? <button onClick={() => setResvOpen(true)} className="text-muted hover:text-brand inline-flex items-center gap-1">{L("ออเดอร์จอง", "Reserved", "预留单")}<span className="min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-brand/[0.15] text-brand text-[10.5px] font-bold">{resvOrders.length}</span></button> : null}
              </div>
            ) : null}
          </div>
          <CheckoutTodos items={todos.slice(0, 3)} />
          <Button
            data-guide="pos-pay-button"
            variant="ok"
            className={`w-full h-14 text-base ${reserveMode ? "!bg-brand hover:!bg-brand-hover" : ""}`}
            disabled={!cart.lines.length || checkoutPreparing || busy}
            loading={checkoutPreparing}
            onClick={() => void beginCheckout()}
          >
            {!cart.lines.length ? L("เพิ่มสินค้าก่อนรับเงิน", "Add items to take payment", "请先添加商品") : <>{deferredMode?L("ขายก่อน / บันทึกรอปิดบิล", "Sell now / save pending bill", "先售 / 保存待结单"):reserveMode ? L("รับเงิน + จองของ", "Pay + reserve", "收款+预留") : t.pos.pay} · {formatTHB(totals.grandTotal)}</>}
          </Button>
          <p className={`text-[11px] text-muted text-center ${reserveMode ? "" : "hidden lg:block"}`}>{reserveMode ? L("โหมดจอง: จองสต๊อกไว้ ส่งมอบทีหลัง (ไม่ตัด On Hand จนส่งมอบ)", "Reserve mode: stock held, deliver later", "预留模式") : L("F2 = ชำระเงิน · F4 = พักบิล · / = ค้นหา", "F2 = Pay · F4 = Hold · / = Search", "F2 = 收款 · F4 = 挂单 · / = 搜索")}</p>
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
                <div className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok/[0.08] px-3 py-2.5">
                  <CheckCircle2 size={16} className="text-ok shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{activeLine.campaign.name}</p>
                    <p className="text-[11px] text-muted">{L("ใช้อยู่", "In use", "使用中")} · −{formatTHB(lineCampaignDiscount(activeLine), false)}</p>
                  </div>
                  <Button size="sm" variant="soft" onClick={() => { cart.setLineCampaign(activeLine.lineId, null, true); }}>{L("เอาออก", "Remove", "移除")}</Button>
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
        onApproved={(approver, approvalId) => {
          if (pendingAdd.current) { const pi = pendingAdd.current; pendingAdd.current = null; putPending(pi, approver.id, approvalId); return; }
          const pd = pendingDiscount.current;
          if (!pd) return;
          if (pd.lineId) cart.setLineDiscount(pd.lineId, pd.percent, pd.amount);
          else cart.setBillDiscount(pd.percent, pd.amount);
          cart.setDiscountApprover(approver.id, approvalId ?? null);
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
        salesperson={staff.find((x) => x.id === lastOrder?.salesperson_id)}
        qrValue={receiptUrl}
        paperMm={session.printer.width <= 32 ? 58 : 80}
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
