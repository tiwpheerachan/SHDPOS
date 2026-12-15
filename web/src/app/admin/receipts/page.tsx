"use client";
// =====================================================================
// Admin → แม่แบบใบเสร็จรายแบรนด์ (0171)
//   ซ้าย: การ์ดเดียว — หัวการ์ดเป็นดรอปดาวน์เลือก ค่ากลาง/แบรนด์ (ค้นหาได้ · ป้ายตั้งเอง · จำนวนสาขา) + ปุ่มบันทึก · แท็บ หัว/ข้อมูลที่แสดง/ท้าย
//   ขวา: ตัวอย่างสด 58/80 มม. (ค้างบนจอ) · เปิด/ปิดเป็นปุ่มเม็ดยา · จุดส้มที่ช่อง = ต่างจากค่ากลาง
//   แบรนด์เก็บเฉพาะส่วนที่ต่างจากค่ากลาง → แก้ค่ากลางทีเดียว ทุกแบรนด์ที่ไม่ได้ตั้งเองเปลี่ยนตาม
//   ใบเสร็จบนจอหน้าร้าน + สลิปเครื่องพิมพ์ ใช้แม่แบบเดียวกัน
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReceiptText, Building2, Upload, RotateCcw, Save, Loader2, AlertTriangle, CheckCircle2, Search, ImageOff, Sparkles, Eye, Check, ChevronDown, Palette, FileText, Receipt as ReceiptIcon, Plus, Trash2, PenLine, MousePointerClick } from "lucide-react";
import clsx from "clsx";
import { useToast } from "@/components/toast-host";
import { ReceiptPaper, type PaperOrder } from "@/components/receipt-paper";
import { COMPANIES, companyByKey, type Company } from "@/lib/companies";
import { DEFAULT_RECEIPT, DEFAULT_DESIGN, DOC_LABELS, mergeReceipt, sanitizeReceipt, taxIdValid, bahtText, type ReceiptTemplate, type ReceiptDesign, type DocLabelKey } from "@/lib/receipt-template";
import { DocSheet, type DocEdit } from "@/components/doc-sheet";
import type { DocPayload } from "@/lib/doc-types";

type BrandRow = { id: string; code: string; name: string; name_th?: string | null; logo_url?: string | null; color?: string | null };
type Saved = { config: Partial<ReceiptTemplate>; version: number; updated_at: string };
type Data = { brands: BrandRow[]; templates: Record<string, Saved>; branch_count: Record<string, number>; can_default: boolean };

const SAMPLE: PaperOrder = {
  order_no: "DRM-261215-0042", created_at: "2026-12-15T14:32:00+07:00", customer_name: "คุณสมชาย ใจดี",
  subtotal: 25980, discount_total: 1000, vat_amount: 1634.21, grand_total: 24980, paid_total: 24980, change_amount: 0,
  items: [
    { name: "Dreame X40 Ultra หุ่นยนต์ดูดฝุ่น", qty: 1, unit_price: 24990, line_total: 23990, sku: "DRM-X40U-TH", serials: ["X40U2412000187"], discount_amount: 1000, is_gift: false },
    { name: "ชุดอะไหล่แปรง X40", qty: 1, unit_price: 990, line_total: 990, sku: "DRM-X40-KIT", serials: [], discount_amount: 0, is_gift: false },
    { name: "ถุงเก็บฝุ่น (ของแถม)", qty: 2, unit_price: 0, line_total: 0, sku: "DRM-BAG", serials: [], discount_amount: 0, is_gift: true },
  ],
  payments: [{ method: "credit_card", amount: 24980, card_last4: "4821", approval_code: "093117", installment_months: 10 }],
};
const SAMPLE_BRANCH = { name_th: "สาขาเซ็นทรัล เวสต์เกต", address: "199 ม.6 ต.เสาธงหิน อ.บางใหญ่ นนทบุรี", phone: "094-939-6255", tax_branch_no: "00012" };

const WARRANTY_PRESET = {
  footer_title: "เงื่อนไขการรับประกันสินค้า",
  footer_lines: [
    "1. โปรดเก็บใบเสร็จหรือถ่ายรูปใบเสร็จและบรรจุภัณฑ์ไว้เป็นหลักฐานการรับประกัน",
    "2. บริษัทขอสงวนสิทธิ์เปลี่ยนแปลงเงื่อนไขโดยไม่ต้องแจ้งล่วงหน้า",
    "3. การรับประกันเป็นไปตามเงื่อนไขของบริษัทเท่านั้น",
    "4. สินค้าซื้อแล้วไม่รับคืนเงินทุกกรณี",
  ],
};

const TOGGLES: { k: keyof ReceiptTemplate; label: string; group: "head" | "body" }[] = [
  { k: "show_branch_name", label: "ชื่อสาขา", group: "head" },
  { k: "show_branch_address", label: "ที่อยู่สาขา (แทนที่อยู่บริษัท)", group: "head" },
  { k: "show_branch_phone", label: "เบอร์โทรสาขา", group: "head" },
  { k: "show_cashier", label: "แคชเชียร์", group: "body" },
  { k: "show_salesperson", label: "พนักงานขาย", group: "body" },
  { k: "show_customer", label: "ชื่อลูกค้า", group: "body" },
  { k: "show_sku", label: "รหัสสินค้า (SKU)", group: "body" },
  { k: "show_unit_price", label: "จำนวน × ราคาต่อหน่วย", group: "body" },
  { k: "show_serials", label: "เลข SN", group: "body" },
  { k: "show_line_discount", label: "ส่วนลดรายสินค้า", group: "body" },
  { k: "show_vat_breakdown", label: "แยก VAT 7%", group: "body" },
  { k: "show_amount_words", label: "ยอดเป็นตัวหนังสือ (บาทถ้วน)", group: "body" },
  { k: "show_payment_detail", label: "เลขท้ายบัตร / เลขอนุมัติ / งวดผ่อน", group: "body" },
  { k: "show_points", label: "แต้มที่ได้รับ", group: "body" },
];
const COMPANY_KEYS = ["company_name", "tax_id", "company_address", "company_phone"] as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function BrandLogo({ b, size = 28 }: { b: Pick<BrandRow, "name" | "logo_url" | "color">; size?: number }) {
  const [err, setErr] = useState(false);
  if (b.logo_url && !err) return <img src={b.logo_url} alt="" onError={() => setErr(true)} style={{ width: size, height: size }} className="rounded-lg object-contain bg-white ring-1 ring-line p-0.5 shrink-0" />;
  return (
    <div style={{ width: size, height: size, background: b.color || "#7950D8", fontSize: Math.max(10, size * 0.36) }} className="rounded-lg grid place-items-center text-white font-bold shrink-0">
      {b.name.replace(/[^A-Za-z0-9ก-๙]/g, "").slice(0, 2).toUpperCase()}
    </div>
  );
}

/** ปุ่มเปิด/ปิดแบบเม็ดยา (ประหยัดพื้นที่) · จุดสี = แบรนด์ตั้งเอง ต่างจากค่ากลาง */
function Pill({ on, onChange, label, own }: { on: boolean; onChange: (v: boolean) => void; label: string; own?: boolean }) {
  return (
    <button type="button" onClick={() => onChange(!on)} aria-pressed={on}
      className={clsx("relative h-8 pl-2 pr-3 rounded-full border text-[12.5px] inline-flex items-center gap-1.5 transition",
        on ? "border-brand/50 bg-brand/10 text-ink" : "border-line bg-surface text-muted hover:text-ink hover:border-ink/25")}>
      <span className={clsx("h-4 w-4 rounded-full grid place-items-center shrink-0 transition", on ? "bg-brand text-brandInk" : "ring-1 ring-line")}>{on ? <Check size={10} strokeWidth={3} /> : null}</span>
      {label}
      {own ? <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-warn ring-2 ring-surface" title="ตั้งเองในแบรนด์นี้" /> : null}
    </button>
  );
}

const inputCls = "w-full h-9 rounded-lg border border-line bg-surface px-2.5 text-[13px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-muted/60";
const areaCls = "w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[13px] leading-relaxed outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-muted/60 resize-y";
function Field({ label, own, hint, children, className }: { label: string; own?: boolean; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={clsx("block min-w-0", className)}>
      <span className="text-[11.5px] text-muted flex items-center gap-1">{label}{own ? <span className="h-1.5 w-1.5 rounded-full bg-warn" title="ตั้งเองในแบรนด์นี้" /> : null}{hint ? <span className="ml-auto">{hint}</span> : null}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
function Slider({ label, value, min, max, step = 1, unit, onChange, own }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void; own?: boolean }) {
  return (
    <label className="grid grid-cols-[minmax(0,130px)_1fr_52px] items-center gap-2.5 text-[12px]">
      <span className="text-muted flex items-center gap-1 truncate">{label}{own ? <span className="h-1.5 w-1.5 rounded-full bg-warn shrink-0" /> : null}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[rgb(var(--c-brand))]" />
      <span className="tnum text-right font-medium">{value}{unit}</span>
    </label>
  );
}
function Row2({ label, own, children }: { label: string; own?: boolean; children: React.ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,130px)_1fr] items-center gap-2.5 text-[12px]"><span className="text-muted flex items-center gap-1">{label}{own ? <span className="h-1.5 w-1.5 rounded-full bg-warn" /> : null}</span><div className="min-w-0">{children}</div></div>;
}
const ACCENTS = ["#111827", "#7950d8", "#1e40af", "#0f766e", "#b45309", "#b91c1c", "#9d174d"];

/** ย่อกระดาษ A4 (794px) ให้พอดีความกว้างกล่องตัวอย่าง */
function A4Preview({ doc, edit }: { doc: DocPayload; edit?: DocEdit }) {
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.45), [h, setH] = useState(1123);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => { setK(Math.min(1, el.clientWidth / 794)); setH(inner.current?.scrollHeight ?? 1123); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="w-full overflow-hidden" style={{ height: h * k }}>
      <div ref={inner} style={{ width: 794, transform: `scale(${k})`, transformOrigin: "top left" }}><DocSheet doc={doc} edit={edit} url="https://pos.shd-technology.co.th/doc/sample" /></div>
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-surface2 p-0.5 text-[12px]">
      {options.map(([v, l]) => <button key={v} type="button" onClick={() => onChange(v)} className={clsx("h-7 px-2.5 rounded-md transition whitespace-nowrap", value === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink")}>{l}</button>)}
    </div>
  );
}
export default function ReceiptTemplatesPage() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<string>(""); // "default" | brand_id
  const [draft, setDraft] = useState<ReceiptTemplate>(DEFAULT_RECEIPT);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [q, setQ] = useState("");
  const [paper, setPaper] = useState<"80" | "58" | "a4">("80");
  const [tab, setTab] = useState<"head" | "body" | "foot" | "design">("head");
  const [pickOpen, setPickOpen] = useState(false);
  const pickRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pickOpen) return;
    const out = (e: MouseEvent) => { if (pickRef.current && !pickRef.current.contains(e.target as Node)) setPickOpen(false); };
    document.addEventListener("mousedown", out); return () => document.removeEventListener("mousedown", out);
  }, [pickOpen]);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/receipt-templates", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? "โหลดไม่สำเร็จ"); return null; }
    setData(j as Data); setErr(null);
    return j as Data;
  }, []);
  useEffect(() => { void load().then((d) => { if (d) setSel(d.can_default ? "default" : d.brands[0]?.id ?? ""); }); }, [load]);

  const base = useMemo(() => mergeReceipt(sanitizeReceipt(data?.templates.default?.config), null), [data]);
  const brand = data?.brands.find((b) => b.id === sel) ?? null;
  const saved = useMemo<ReceiptTemplate>(() => (sel === "default" ? base : mergeReceipt(base, sanitizeReceipt(data?.templates[sel]?.config))), [sel, base, data]);
  useEffect(() => { setDraft(saved); }, [saved]);
  const dirty = !same(draft, saved);

  const set = <K extends keyof ReceiptTemplate>(k: K, v: ReceiptTemplate[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const isOwn = (k: keyof ReceiptTemplate) => sel === "default" || !same(draft[k], base[k]);
  const companyLogo = companyByKey(draft.company_key)?.logo ?? null;
  // ลำดับเดียวกับเซิร์ฟเวอร์: แบรนด์อัปโหลดเอง → โลโก้แบรนด์ → โลโก้ค่ากลาง → โลโก้บริษัท
  const logo = sel === "default" ? draft.logo_url || companyLogo : (isOwn("logo_url") ? draft.logo_url : null) || brand?.logo_url || base.logo_url || companyLogo;

  function applyCompany(c: Company) {
    setDraft((d) => ({
      ...d, company_key: c.key, company_name: c.name_th, company_name_en: c.name_en, tax_id: c.tax_id, company_address: c.address, company_phone: c.phone,
      // โลโก้บริษัทมาจาก company_key เอง (ไม่เขียนทับช่องโลโก้ → แบรนด์คงโลโก้แบรนด์)
    }));
  }
  function pick(id: string) {
    if (dirty && !window.confirm("มีการแก้ที่ยังไม่บันทึก — ทิ้งการแก้แล้วไปแบรนด์อื่น?")) return;
    setSel(id);
  }

  async function save() {
    if (!data) return;
    if (draft.tax_id && !taxIdValid(draft.tax_id)) { toast.push({ tone: "danger", title: "เลขผู้เสียภาษีไม่ถูกต้อง", body: "ต้องเป็นตัวเลข 13 หลักและหลักตรวจสอบถูกต้อง" }); return; }
    // แบรนด์: เก็บเฉพาะที่ต่างจากค่ากลาง → ค่ากลางเปลี่ยนแล้วตามไปด้วย
    let config: Partial<ReceiptTemplate> = draft;
    if (sel !== "default") {
      config = {};
      for (const k of Object.keys(draft) as (keyof ReceiptTemplate)[]) {
        if (k === "design") { const dd = Object.fromEntries((Object.keys(draft.design) as (keyof ReceiptDesign)[]).filter((x) => draft.design[x] !== base.design[x]).map((x) => [x, draft.design[x]])); if (Object.keys(dd).length) (config as Record<string, unknown>).design = dd; continue; }
        if (k === "doc_labels") { const ll = Object.fromEntries((Object.keys(DOC_LABELS) as DocLabelKey[]).filter((x) => (draft.doc_labels[x] ?? "") !== (base.doc_labels[x] ?? "")).map((x) => [x, draft.doc_labels[x] ?? ""])); if (Object.keys(ll).length) (config as Record<string, unknown>).doc_labels = ll; continue; }
        if (!same(draft[k], base[k])) (config as Record<string, unknown>)[k] = draft[k];
      }
    }
    setSaving(true);
    const r = await fetch("/api/admin/receipt-templates", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ brand_id: sel === "default" ? null : sel, config, version: data.templates[sel]?.version ?? 0 }),
    });
    const j = await r.json().catch(() => ({}));
    setSaving(false);
    if (!r.ok) { toast.push({ tone: "danger", title: "บันทึกไม่สำเร็จ", body: j.error }); if (r.status === 409) void load(); return; }
    toast.push({ tone: "ok", title: "บันทึกแม่แบบใบเสร็จแล้ว", body: sel === "default" ? "ใช้กับทุกแบรนด์ที่ไม่ได้ตั้งเอง" : `ใบเสร็จ ${brand?.name} ใช้แบบนี้ตั้งแต่บิลถัดไป` });
    await load();
  }

  async function resetToBase() {
    if (!data || sel === "default") return;
    if (!window.confirm(`ให้ ${brand?.name} กลับไปใช้ค่ากลางทั้งหมด?`)) return;
    setSaving(true);
    const r = await fetch("/api/admin/receipt-templates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ brand_id: sel, config: {}, version: data.templates[sel]?.version ?? 0 }) });
    const j = await r.json().catch(() => ({}));
    setSaving(false);
    if (!r.ok) { toast.push({ tone: "danger", title: "ไม่สำเร็จ", body: j.error }); return; }
    await load();
  }

  async function upload(f: File) {
    if (f.size > 1024 * 1024) { toast.push({ tone: "danger", title: "โลโก้ใหญ่เกิน 1MB" }); return; }
    setUploading(true);
    const dataUrl = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(f); });
    const r = await fetch("/api/admin/receipt-templates", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "upload_logo", data: dataUrl }) });
    const j = await r.json().catch(() => ({}));
    setUploading(false);
    if (!r.ok) { toast.push({ tone: "danger", title: "อัปโหลดไม่สำเร็จ", body: j.error }); return; }
    set("logo_url", j.url); set("show_logo", true);
  }

  if (err) return <div className="p-4 sm:p-6"><div className="rounded-2xl border border-danger/30 bg-danger/5 p-5 text-sm text-danger flex items-center gap-2"><AlertTriangle size={16} /> {err}</div></div>;
  if (!data) return <div className="p-4 sm:p-6 text-sm text-muted flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> กำลังโหลด…</div>;

  const brands = data.brands.filter((b) => !q || `${b.name} ${b.code} ${b.name_th ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const customCount = data.brands.filter((b) => data.templates[b.id] && Object.keys(data.templates[b.id].config ?? {}).length).length;
  const taxBad = !!draft.tax_id && !taxIdValid(draft.tax_id);
  const ph = (k: (typeof COMPANY_KEYS)[number]) => (sel === "default" ? "" : base[k] ? `ค่ากลาง: ${base[k]}` : "");

  const ownCount = (keys: (keyof ReceiptTemplate)[]) => (sel === "default" ? 0 : keys.filter((k) => isOwn(k)).length);
  const HEAD_KEYS: (keyof ReceiptTemplate)[] = ["show_logo", "logo_url", "logo_size", "company_key", "company_name", "company_name_en", "tax_id", "company_address", "company_phone", "title", "header_lines", ...TOGGLES.filter((t) => t.group === "head").map((t) => t.k)];
  const BODY_KEYS: (keyof ReceiptTemplate)[] = [...TOGGLES.filter((t) => t.group === "body").map((t) => t.k), "font_scale"];
  const FOOT_KEYS: (keyof ReceiptTemplate)[] = ["footer_title", "footer_lines", "thank_you", "show_qr", "qr_caption"];
  const dOwn = (k: keyof ReceiptDesign) => sel !== "default" && draft.design[k] !== base.design[k];
  const designOwnCount = sel === "default" ? 0 : (Object.keys(draft.design) as (keyof ReceiptDesign)[]).filter(dOwn).length
    + (Object.keys(DOC_LABELS) as DocLabelKey[]).filter((x) => (draft.doc_labels[x] ?? "") !== (base.doc_labels[x] ?? "")).length
    + (["show_signatures", "doc_signatures", "doc_remarks"] as const).filter((x) => !same(draft[x], base[x])).length;
  const setLabel = (k: DocLabelKey, v: string) => setDraft((d) => { const l = { ...d.doc_labels }; const clean = v.replace(/\s+/g, " ").trim(); if (!clean || clean === DOC_LABELS[k]) delete l[k]; else l[k] = clean; return { ...d, doc_labels: l }; });
  const docEdit: DocEdit = {
    label: setLabel,
    signature: (i, v) => setDraft((d) => ({ ...d, doc_signatures: d.doc_signatures.map((x, j) => (j === i ? { ...x, label: v.replace(/\s+/g, " ").trim() || x.label } : x)) })),
    remarks: (v) => setDraft((d) => ({ ...d, doc_remarks: v.slice(0, 500) })),
  };
  // ปรับค่าการจัดหน้า → สลับตัวอย่างไปแบบที่กำลังแก้ (doc_* = A4 · slip_* = สลิป)
  const setD = <K extends keyof ReceiptDesign>(k: K, v: ReceiptDesign[K]) => { setDraft((d) => ({ ...d, design: { ...d.design, [k]: v } })); if (String(k).startsWith("doc_")) setPaper("a4"); else if (paper === "a4") setPaper("80"); };
  const own = (k: keyof ReceiptTemplate) => sel !== "default" && isOwn(k);
  const TABS: [typeof tab, string, number][] = [["head", "หัวใบเสร็จ", ownCount(HEAD_KEYS)], ["body", "ข้อมูลที่แสดง", ownCount(BODY_KEYS)], ["foot", "ท้ายใบเสร็จ", ownCount(FOOT_KEYS)], ["design", "ออกแบบ / จัดหน้า", designOwnCount]];
  const num = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sampleDoc: DocPayload = {
    kind: "receipt", title: draft.title || "ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ", title_en: "RECEIPT / ABB. TAX INVOICE", doc_no: SAMPLE.order_no, date: "15 ธ.ค. 2569",
    seller: { name: draft.company_name, name_en: draft.company_name_en || null, tax_id: draft.tax_id || null,
      branch_label: `สาขาที่ ${SAMPLE_BRANCH.tax_branch_no}${draft.show_branch_name ? ` · ${SAMPLE_BRANCH.name_th}` : ""}`,
      address: (draft.show_branch_address ? SAMPLE_BRANCH.address : draft.company_address || SAMPLE_BRANCH.address) || null,
      phone: (draft.show_branch_phone ? SAMPLE_BRANCH.phone : draft.company_phone || SAMPLE_BRANCH.phone) || null },
    party: draft.show_customer ? { label: "ลูกค้า", name: SAMPLE.customer_name ?? "", phone: "08x-xxx-4821", tax_id: null, address: null } : null,
    refs: [{ label: "เลขที่", value: SAMPLE.order_no }, { label: "วันที่/เวลา", value: "15 ธ.ค. 69 14:32" }, ...(draft.show_cashier ? [{ label: "แคชเชียร์", value: "น้องมิ้นท์" }] : []), ...(draft.show_salesperson ? [{ label: "พนักงานขาย", value: "พี่ต้น" }] : [])],
    table: {
      columns: [{ label: "รายการ" }, { label: "จำนวน", align: "right", width: "60px" }, { label: "ราคา/หน่วย", align: "right", width: "100px" }, ...(draft.show_line_discount ? [{ label: "ส่วนลด", align: "right" as const, width: "90px" }] : []), { label: "จำนวนเงิน", align: "right", width: "110px" }],
      rows: SAMPLE.items.map((i) => ({ cells: [`${i.name}`, String(i.qty), num(i.unit_price), ...(draft.show_line_discount ? [i.discount_amount ? num(i.discount_amount) : "—"] : []), num(i.line_total)],
        sub: [draft.show_sku ? i.sku : "", draft.show_serials && i.serials.length ? `SN ${i.serials.join(", ")}` : ""].filter(Boolean).join(" · ") || undefined })),
    },
    totals: [{ label: "รวมราคาสินค้า", value: num(SAMPLE.subtotal) }, { label: "ส่วนลด", value: `−${num(SAMPLE.discount_total)}` }, { label: "ยอดสุทธิ (รวม VAT)", value: num(SAMPLE.grand_total), strong: true },
      ...(draft.show_amount_words ? [{ label: "", value: `(${bahtText(SAMPLE.grand_total)})` }] : []),
      ...(draft.show_vat_breakdown ? [{ label: "มูลค่าก่อน VAT", value: num(SAMPLE.grand_total - SAMPLE.vat_amount) }, { label: "ภาษีมูลค่าเพิ่ม 7%", value: num(SAMPLE.vat_amount) }] : [])],
    payments: [{ label: draft.show_payment_detail ? "บัตรเครดิต ••4821 · อนุมัติ 093117" : "บัตรเครดิต", value: num(SAMPLE.grand_total) }],
    notes: ["ต้องการใบกำกับภาษีเต็มรูป กดปุ่ม “ขอใบกำกับภาษีเต็มรูป” ด้านบน หรือติดต่อสาขาพร้อมบิลนี้", ...(draft.show_vat_breakdown ? [] : ["ราคารวมภาษีมูลค่าเพิ่มแล้ว"])],
    brand: { logo_url: logo, company_logo_url: companyLogo, header_lines: draft.header_lines, footer_title: draft.footer_title || null, footer_lines: draft.footer_lines, thank_you: draft.thank_you || null, design: draft.design,
      labels: draft.doc_labels, signatures: draft.show_signatures ? draft.doc_signatures : null, remarks: draft.doc_remarks || null },
  };
  const isCustom = (id: string) => !!data.templates[id] && Object.keys(data.templates[id].config ?? {}).length > 0;

  return (
    <div className="p-4 sm:p-6 space-y-3">
      {/* หัวหน้า */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-lg font-bold flex items-center gap-2"><ReceiptText size={18} className="text-brand" /> แม่แบบใบเสร็จ</h1>
        <span className="text-[12px] text-muted">ตั้งรายแบรนด์ · ใช้ทั้งใบเสร็จบนจอและสลิปที่พิมพ์</span>
        <span className="ml-auto text-[11.5px] text-muted"><b className="text-ink">{customCount}</b> / {data.brands.length} แบรนด์ตั้งเอง</span>
      </div>

      <div className={clsx("grid gap-3 items-start", paper === "a4" ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : "xl:grid-cols-[minmax(0,1fr)_330px]")}>
        {/* แก้ไข */}
        <section data-guide="sys-receipt-editor" className="rounded-2xl border border-line bg-surface min-w-0">
          {/* แถบบน: เลือกแบรนด์ (ดรอปดาวน์) + บันทึก */}
          <div className="flex flex-wrap items-center gap-2.5 px-4 py-3 border-b border-line">
            <div data-guide="sys-receipt-brands" ref={pickRef} className="relative min-w-0 flex-1">
              <button type="button" onClick={() => { setPickOpen((v) => !v); setQ(""); }} aria-expanded={pickOpen}
                className={clsx("w-full max-w-[460px] flex items-center gap-2.5 rounded-xl border px-2 py-1.5 text-left transition", pickOpen ? "border-brand ring-2 ring-brand/15" : "border-line hover:border-ink/30")}>
                {sel === "default" ? <span className="h-9 w-9 rounded-lg bg-brand/10 text-brand grid place-items-center shrink-0"><Building2 size={17} /></span> : brand ? <BrandLogo b={{ ...brand, logo_url: logo }} size={36} /> : null}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-[14px] leading-tight truncate">{sel === "default" ? "ค่ากลาง (ทุกแบรนด์)" : brand?.name}</span>
                  <span className="block text-[11px] text-muted truncate">
                    {sel === "default" ? "ข้อมูลบริษัท · แบรนด์ที่ไม่ได้ตั้งเองใช้ค่านี้" : `${data.branch_count[sel] ?? 0} สาขา · ${isCustom(sel) ? "ตั้งเอง (จุดส้ม = ต่างจากค่ากลาง)" : "ใช้ค่ากลางทั้งหมด"}`}
                    {data.templates[sel]?.updated_at ? ` · แก้ ${new Date(data.templates[sel].updated_at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}
                  </span>
                </span>
                <ChevronDown size={16} className={clsx("text-muted shrink-0 transition", pickOpen && "rotate-180")} />
              </button>
              {pickOpen ? (
                <div className="absolute left-0 top-full mt-1.5 z-30 w-[min(360px,90vw)] rounded-2xl border border-line bg-surface shadow-pop p-1.5">
                  <div className="relative mb-1">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`ค้นหาแบรนด์ (${data.brands.length})`}
                      onKeyDown={(e) => { if (e.key === "Escape") setPickOpen(false); if (e.key === "Enter" && brands[0]) { pick(brands[0].id); setPickOpen(false); } }}
                      className="w-full h-9 rounded-lg bg-surface2/70 pl-8 pr-2 text-[13px] outline-none focus:ring-1 focus:ring-brand/40" />
                  </div>
                  <div className="max-h-[min(420px,60vh)] overflow-y-auto">
                    {data.can_default && !q ? (
                      <button onClick={() => { pick("default"); setPickOpen(false); }} className={clsx("w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left", sel === "default" ? "bg-brand/10" : "hover:bg-surface2")}>
                        <span className="h-7 w-7 rounded-lg bg-brand/10 text-brand grid place-items-center shrink-0"><Building2 size={14} /></span>
                        <span className="flex-1 min-w-0"><span className="block text-[13px] font-semibold leading-tight">ค่ากลาง</span><span className="block text-[10.5px] text-muted leading-tight">ข้อมูลบริษัท · ทุกแบรนด์</span></span>
                        {sel === "default" ? <Check size={14} className="text-brand" /> : null}
                      </button>
                    ) : null}
                    {data.can_default && !q ? <div className="my-1 border-t border-line" /> : null}
                    {brands.map((b) => {
                      const tplLogo = sanitizeReceipt(data.templates[b.id]?.config).logo_url;
                      return (
                        <button key={b.id} onClick={() => { pick(b.id); setPickOpen(false); }} className={clsx("w-full flex items-center gap-2 rounded-lg px-2 py-1 text-left", sel === b.id ? "bg-brand/10" : "hover:bg-surface2")}>
                          <BrandLogo b={{ ...b, logo_url: tplLogo || b.logo_url }} size={26} />
                          <span className="flex-1 min-w-0 truncate text-[13px]">{b.name}</span>
                          {isCustom(b.id) ? <span className="text-[10px] font-semibold rounded-full bg-warn/15 text-warn px-1.5 py-0.5">ตั้งเอง</span> : null}
                          <span className="text-[10.5px] text-muted tnum w-12 text-right">{data.branch_count[b.id] ?? 0} สาขา</span>
                          {sel === b.id ? <Check size={14} className="text-brand" /> : <span className="w-3.5" />}
                        </button>
                      );
                    })}
                    {!brands.length ? <p className="text-center text-[12px] text-muted py-4">ไม่พบแบรนด์</p> : null}
                  </div>
                </div>
              ) : null}
            </div>
            {sel !== "default" && isCustom(sel) ? <button onClick={resetToBase} disabled={saving} title="กลับไปใช้ค่ากลางทั้งหมด" className="h-8 px-2.5 rounded-lg text-[12px] text-muted inline-flex items-center gap-1 hover:bg-surface2 hover:text-ink"><RotateCcw size={13} /> ใช้ค่ากลาง</button> : null}
            {dirty ? <button onClick={() => setDraft(saved)} className="h-8 px-2.5 rounded-lg text-[12px] text-muted hover:bg-surface2 hover:text-ink">ยกเลิก</button> : null}
            <button onClick={save} disabled={!dirty || saving || taxBad}
              className={clsx("h-8 px-3.5 rounded-lg text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition", dirty ? "bg-brand text-brandInk shadow-sm" : "bg-surface2 text-muted")}>
              {saving ? <Loader2 size={13} className="animate-spin" /> : dirty ? <Save size={13} /> : <CheckCircle2 size={13} />}{dirty ? "บันทึก" : "บันทึกแล้ว"}
            </button>
          </div>

          {/* แท็บ */}
          <div className="flex gap-1 px-3 border-b border-line">
            {TABS.map(([v, l, n]) => (
              <button key={v} data-guide={v === "design" ? "sys-receipt-design" : undefined} onClick={() => setTab(v)} className={clsx("relative h-10 px-3 text-[13px] transition", tab === v ? "text-ink font-semibold" : "text-muted hover:text-ink")}>
                {l}{n ? <span className="ml-1.5 text-[10px] rounded-full bg-warn/15 text-warn px-1.5 py-0.5 font-semibold tnum">{n}</span> : null}
                {tab === v ? <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-brand" /> : null}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4">
            {tab === "head" ? (<>
              {/* บริษัทผู้ออกใบเสร็จ (นิติบุคคล) — กดแล้วเติมชื่อ/ที่อยู่/เลขภาษี/โทร/โลโก้ */}
              <div>
                <p className="text-[11.5px] text-muted mb-1.5 flex items-center gap-1">บริษัทผู้ออกใบเสร็จ{own("company_key") ? <span className="h-1.5 w-1.5 rounded-full bg-warn" /> : null}<span className="ml-1 text-muted/80">· กดเพื่อเติมข้อมูลบริษัทให้อัตโนมัติ</span></p>
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-1.5">
                  {COMPANIES.map((c) => {
                    const on = draft.company_key === c.key || (!draft.company_key && draft.tax_id === c.tax_id);
                    return (
                      <button key={c.key} type="button" onClick={() => applyCompany(c)} title={`${c.name_th}\n${c.name_en}\nเลขผู้เสียภาษี ${c.tax_id}`}
                        className={clsx("relative h-[62px] rounded-xl border bg-white px-2 pt-1.5 pb-1 flex flex-col items-center justify-between transition", on ? "border-brand ring-2 ring-brand/25" : "border-line hover:border-ink/30")}>
                        <img src={c.logo} alt={c.short} className="h-8 max-w-full object-contain" />
                        <span className={clsx("text-[10px] leading-tight truncate max-w-full", on ? "text-brand font-semibold" : "text-neutral-500")}>{c.short}</span>
                        {on ? <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-brand text-brandInk grid place-items-center"><Check size={10} strokeWidth={3} /></span> : null}
                      </button>
                    );
                  })}
                </div>
                {(() => { const c = companyByKey(draft.company_key); return c && (c.tax_id !== draft.tax_id || c.name_th !== draft.company_name) ? <p className="mt-1 text-[11px] text-warn">ข้อมูลด้านล่างถูกแก้ต่างจากของ {c.short} — กดการ์ดอีกครั้งเพื่อใช้ข้อมูลทางการ</p> : null; })()}
              </div>

              {/* โลโก้: แถวเดียว */}
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => fileRef.current?.click()} title="อัปโหลดโลโก้" className="group relative h-14 w-28 rounded-xl border border-dashed border-line bg-white grid place-items-center overflow-hidden hover:border-brand">
                  {logo && draft.show_logo ? <img src={logo} alt="" className="max-h-11 max-w-[96px] object-contain" /> : <ImageOff size={18} className="text-neutral-300" />}
                  <span className="absolute inset-0 bg-black/45 text-white text-[11px] font-medium grid place-items-center opacity-0 group-hover:opacity-100 transition">{uploading ? <Loader2 size={14} className="animate-spin" /> : <span className="inline-flex items-center gap-1"><Upload size={12} />เปลี่ยน</span>}</span>
                </button>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill on={draft.show_logo} onChange={(v) => set("show_logo", v)} label="แสดงโลโก้" own={own("show_logo")} />
                    <button type="button" onClick={() => setTab("design")} className="text-[11.5px] text-brand font-medium inline-flex items-center gap-1 hover:underline"><Palette size={12} />ปรับขนาด/ตำแหน่งโลโก้</button>
                    {draft.logo_url ? <button onClick={() => set("logo_url", null)} className="text-[11.5px] text-muted underline-offset-2 hover:underline">{sel === "default" ? "ลบโลโก้" : "ใช้โลโก้แบรนด์เดิม"}</button> : null}
                  </div>
                  <p className="text-[10.5px] text-muted">กดกรอบเพื่ออัปโหลด · PNG พื้นใส ≤ 1MB</p>
                </div>
              </div>

              <div className="grid gap-x-3 gap-y-2.5 sm:grid-cols-2">
                <Field label="ชื่อบริษัท / ผู้ขาย" own={own("company_name")}><input value={draft.company_name} onChange={(e) => set("company_name", e.target.value)} placeholder={ph("company_name")} className={inputCls} /></Field>
                <Field label="ชื่อภาษาอังกฤษ" own={own("company_name_en")}><input value={draft.company_name_en} onChange={(e) => set("company_name_en", e.target.value)} placeholder={sel === "default" ? "SHD TECHNOLOGY CO., LTD." : base.company_name_en ? `ค่ากลาง: ${base.company_name_en}` : ""} className={inputCls} /></Field>
                <Field label="เลขผู้เสียภาษี" own={own("tax_id")} hint={taxBad ? <span className="text-danger inline-flex items-center gap-0.5"><AlertTriangle size={11} />ไม่ถูกต้อง</span> : draft.tax_id ? <span className="text-ok inline-flex items-center gap-0.5"><CheckCircle2 size={11} />ถูกต้อง</span> : null}>
                  <input value={draft.tax_id} onChange={(e) => set("tax_id", e.target.value.replace(/\D/g, "").slice(0, 13))} placeholder={ph("tax_id") || "13 หลัก"} className={clsx(inputCls, "font-mono tracking-wide", taxBad && "border-danger")} />
                </Field>
                <Field label="โทรศัพท์" own={own("company_phone")}><input value={draft.company_phone} onChange={(e) => set("company_phone", e.target.value)} placeholder={ph("company_phone")} className={inputCls} /></Field>
                <Field label="ที่อยู่" own={own("company_address")} className="sm:col-span-2"><input value={draft.company_address} onChange={(e) => set("company_address", e.target.value)} placeholder={ph("company_address")} className={inputCls} /></Field>
                <Field label="ชื่อเอกสาร" own={own("title")}><input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ" className={inputCls} /></Field>
                <Field label="ข้อความใต้หัว (บรรทัดละ 1)" own={own("header_lines")}><textarea rows={1} value={draft.header_lines.join("\n")} onChange={(e) => set("header_lines", e.target.value.split("\n").slice(0, 12))} placeholder="LINE: @dreamethailand" className={clsx(areaCls, "min-h-9")} /></Field>
              </div>

              <div>
                <p className="text-[11.5px] text-muted mb-1.5">ข้อมูลสาขาบนหัว</p>
                <div className="flex flex-wrap gap-1.5">
                  {TOGGLES.filter((t) => t.group === "head").map((t) => <Pill key={t.k} label={t.label} on={draft[t.k] as boolean} onChange={(v) => set(t.k, v as never)} own={own(t.k)} />)}
                </div>
              </div>
            </>) : null}

            {tab === "body" ? (<>
              <div>
                <p className="text-[11.5px] text-muted mb-1.5">เลือกสิ่งที่จะพิมพ์ — ตัวอย่างด้านขวาเปลี่ยนทันที</p>
                <div className="flex flex-wrap gap-1.5">
                  {TOGGLES.filter((t) => t.group === "body").map((t) => <Pill key={t.k} label={t.label} on={draft[t.k] as boolean} onChange={(v) => set(t.k, v as never)} own={own(t.k)} />)}
                </div>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <span className="text-muted">ขนาดตัวอักษรบนจอ</span>
                <Seg value={draft.font_scale} onChange={(v) => set("font_scale", v)} options={[["s", "เล็ก"], ["m", "ปกติ"]]} />
              </div>
            </>) : null}

            {tab === "design" ? (<>
              <section className="space-y-2.5">
                <h4 className="text-[12.5px] font-semibold flex items-center gap-1.5"><ReceiptIcon size={14} className="text-brand" />สลิป (ใบเสร็จบนจอ + เครื่องพิมพ์)</h4>
                <Row2 label="โลโก้บนหัว" own={dOwn("slip_logos")}><Seg value={draft.design.slip_logos} onChange={(v) => setD("slip_logos", v)} options={[["brand", "แบรนด์"], ["company", "บริษัท"], ["both", "ทั้งสอง"]]} /></Row2>
                {draft.design.slip_logos !== "company" ? <Slider label="ขนาดโลโก้แบรนด์" value={draft.design.slip_logo_w} min={15} max={100} unit="%" onChange={(v) => setD("slip_logo_w", v)} own={dOwn("slip_logo_w")} /> : null}
                {draft.design.slip_logos !== "brand" ? <Slider label="ขนาดโลโก้บริษัท" value={draft.design.slip_company_logo_w} min={10} max={90} unit="%" onChange={(v) => setD("slip_company_logo_w", v)} own={dOwn("slip_company_logo_w")} /> : null}
                <Row2 label="จัดหัวใบเสร็จ" own={dOwn("slip_align")}><Seg value={draft.design.slip_align} onChange={(v) => setD("slip_align", v)} options={[["center", "กึ่งกลาง"], ["left", "ชิดซ้าย"]]} /></Row2>
                <Slider label="ชื่อบริษัท" value={draft.design.slip_name_size} min={11} max={22} unit="px" onChange={(v) => setD("slip_name_size", v)} own={dOwn("slip_name_size")} />
                <Slider label="ตัวอักษรเนื้อหา" value={draft.design.slip_font} min={10} max={15} step={0.5} unit="px" onChange={(v) => setD("slip_font", v)} own={dOwn("slip_font")} />
                <Slider label="ยอดสุทธิ" value={draft.design.slip_total_size} min={13} max={28} unit="px" onChange={(v) => setD("slip_total_size", v)} own={dOwn("slip_total_size")} />
                <Row2 label="ระยะบรรทัด" own={dOwn("slip_spacing")}><Seg value={draft.design.slip_spacing} onChange={(v) => setD("slip_spacing", v)} options={[["tight", "ชิด"], ["normal", "ปกติ"], ["loose", "โปร่ง"]]} /></Row2>
                <Row2 label="เส้นคั่น" own={dOwn("slip_divider")}><Seg value={draft.design.slip_divider} onChange={(v) => setD("slip_divider", v)} options={[["dashed", "ขีด"], ["dotted", "จุด"], ["solid", "ทึบ"], ["none", "ไม่มี"]]} /></Row2>
                <p className="text-[10.5px] text-muted">เครื่องพิมพ์ความร้อนใช้ได้เฉพาะการจัดหัวกึ่งกลาง/ชิดซ้าย · ขนาดตัวอักษรและโลโก้มีผลกับใบเสร็จบนจอ/PDF</p>
              </section>
              <section className="space-y-2.5 pt-3 border-t border-line">
                <h4 className="text-[12.5px] font-semibold flex items-center gap-1.5"><FileText size={14} className="text-brand" />ใบเสร็จออนไลน์ A4 (ลูกค้าสแกน QR)
                  <button type="button" onClick={() => setPaper("a4")} className="ml-auto text-[11px] font-medium text-brand hover:underline">ดูตัวอย่าง A4</button></h4>
                <Row2 label="โลโก้บนหัว" own={dOwn("doc_logos")}><Seg value={draft.design.doc_logos} onChange={(v) => setD("doc_logos", v)} options={[["brand", "แบรนด์"], ["company", "บริษัท"], ["both", "ทั้งสอง"]]} /></Row2>
                <Row2 label="รูปแบบหัว" own={dOwn("doc_layout")}><Seg value={draft.design.doc_layout} onChange={(v) => setD("doc_layout", v)} options={[["split", "ซ้าย-ขวา"], ["center", "จัดกลาง"]]} /></Row2>
                {draft.design.doc_logos !== "company" ? <Slider label="ความสูงโลโก้แบรนด์" value={draft.design.doc_brand_logo_h} min={24} max={120} unit="px" onChange={(v) => setD("doc_brand_logo_h", v)} own={dOwn("doc_brand_logo_h")} /> : null}
                {draft.design.doc_logos !== "brand" ? <Slider label="ความสูงโลโก้บริษัท" value={draft.design.doc_company_logo_h} min={20} max={100} unit="px" onChange={(v) => setD("doc_company_logo_h", v)} own={dOwn("doc_company_logo_h")} /> : null}
                <Slider label="ชื่อบริษัท" value={draft.design.doc_name_size} min={12} max={24} unit="px" onChange={(v) => setD("doc_name_size", v)} own={dOwn("doc_name_size")} />
                <Slider label="ตัวอักษรเนื้อหา" value={draft.design.doc_font} min={9.5} max={14} step={0.5} unit="px" onChange={(v) => setD("doc_font", v)} own={dOwn("doc_font")} />
                <Row2 label="สีเส้นหัว/หัวตาราง" own={dOwn("doc_accent")}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ACCENTS.map((c) => <button key={c} type="button" onClick={() => setD("doc_accent", c)} title={c} className={clsx("h-6 w-6 rounded-full ring-offset-2 ring-offset-surface transition", draft.design.doc_accent === c ? "ring-2 ring-brand" : "ring-1 ring-line")} style={{ background: c }} />)}
                    <input type="color" value={draft.design.doc_accent} onChange={(e) => setD("doc_accent", e.target.value)} className="h-6 w-8 rounded cursor-pointer bg-transparent" title="เลือกสีเอง" />
                  </div>
                </Row2>
              </section>
              <section className="space-y-2.5 pt-3 border-t border-line">
                <h4 className="text-[12.5px] font-semibold flex items-center gap-1.5"><PenLine size={14} className="text-brand" />รูปแบบเอกสาร · ช่องเซ็น · ข้อความ</h4>
                <Row2 label="รูปแบบ A4" own={dOwn("doc_style")}><Seg value={draft.design.doc_style} onChange={(v) => setD("doc_style", v)} options={[["formal", "ทางการ (สองภาษา)"], ["modern", "ทันสมัย"]]} /></Row2>
                {draft.design.doc_style === "formal" ? <>
                  <Slider label="ความสูงตารางสินค้า" value={draft.design.doc_table_h} min={0} max={600} step={10} unit="px" onChange={(v) => setD("doc_table_h", v)} own={dOwn("doc_table_h")} />
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-900">
                    <MousePointerClick size={14} className="mt-0.5 shrink-0" />
                    <span>คลิกข้อความบนตัวอย่าง A4 เพื่อพิมพ์แก้ได้ทันที — หัวเรื่อง · ป้ายทุกช่อง · หัวคอลัมน์ · หมายเหตุ · ชื่อผู้เซ็น (รูปแบบ “ไทย / English”)</span>
                  </div>
                </> : null}
                <Row2 label="ช่องเซ็นท้ายเอกสาร" own={sel !== "default" && !same(draft.show_signatures, base.show_signatures)}>
                  <Pill on={draft.show_signatures} onChange={(v) => { set("show_signatures", v); setPaper("a4"); }} label={draft.show_signatures ? `มี ${draft.doc_signatures.length} ช่อง` : "ไม่มีช่องเซ็น"} />
                </Row2>
                {draft.show_signatures ? (
                  <div className="space-y-1.5 pl-[142px] max-sm:pl-0">
                    {draft.doc_signatures.map((g, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="h-6 w-6 rounded-md bg-surface2 grid place-items-center text-[11px] font-semibold text-muted shrink-0">{i + 1}</span>
                        <input value={g.label} onChange={(e) => setDraft((d) => ({ ...d, doc_signatures: d.doc_signatures.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))} onFocus={() => setPaper("a4")}
                          placeholder="เช่น ผู้รับเงิน / Received by" className={clsx(inputCls, "h-8")} />
                        <label className="flex items-center gap-1 text-[11.5px] text-muted whitespace-nowrap"><input type="checkbox" checked={g.date} onChange={(e) => setDraft((d) => ({ ...d, doc_signatures: d.doc_signatures.map((x, j) => (j === i ? { ...x, date: e.target.checked } : x)) }))} />วันที่</label>
                        <button type="button" onClick={() => setDraft((d) => ({ ...d, doc_signatures: d.doc_signatures.filter((_, j) => j !== i) }))} title="ลบช่องนี้" className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10"><Trash2 size={14} /></button>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-1.5">
                      {draft.doc_signatures.length < 4 ? <button type="button" onClick={() => { setDraft((d) => ({ ...d, doc_signatures: [...d.doc_signatures, { label: "ผู้รับสินค้า / Received goods by", date: true }] })); setPaper("a4"); }} className="h-7 px-2.5 rounded-lg border border-dashed border-line text-[12px] inline-flex items-center gap-1 hover:border-brand hover:text-brand"><Plus size={12} />เพิ่มผู้เซ็น</button> : null}
                      {["ผู้ขาย / Seller", "ผู้ซื้อ / Buyer", "ผู้ตรวจสอบ / Checked by", "ผู้มีอำนาจลงนาม / Authorized signature"].filter((x) => !draft.doc_signatures.some((g) => g.label === x)).slice(0, 4 - draft.doc_signatures.length).map((x) => (
                        <button key={x} type="button" onClick={() => { setDraft((d) => ({ ...d, doc_signatures: [...d.doc_signatures, { label: x, date: true }].slice(0, 4) })); setPaper("a4"); }} className="h-7 px-2.5 rounded-lg bg-surface2 text-[11.5px] text-muted hover:text-ink">+ {x.split(" / ")[0]}</button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <Field label="หมายเหตุประจำเอกสาร (แสดงในช่องหมายเหตุ)" own={sel !== "default" && !same(draft.doc_remarks, base.doc_remarks)}>
                  <textarea rows={2} value={draft.doc_remarks} onChange={(e) => set("doc_remarks", e.target.value.slice(0, 500))} onFocus={() => setPaper("a4")} placeholder="เช่น สินค้ารับประกันตามเงื่อนไขผู้ผลิต" className={areaCls} />
                </Field>
                <details className="group rounded-xl border border-line">
                  <summary className="cursor-pointer list-none px-3 py-2 text-[12px] font-medium flex items-center gap-1.5"><ChevronDown size={13} className="transition group-open:rotate-180" />แก้ข้อความทุกช่องแบบรายการ ({Object.keys(DOC_LABELS).length} ช่อง)
                    {Object.keys(draft.doc_labels).length ? <span className="ml-auto text-[11px] text-warn">แก้แล้ว {Object.keys(draft.doc_labels).length}</span> : null}</summary>
                  <div className="px-3 pb-3 grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
                    {(Object.keys(DOC_LABELS) as DocLabelKey[]).map((k) => (
                      <input key={k} value={draft.doc_labels[k] ?? ""} placeholder={DOC_LABELS[k] || (k === "title_th" ? "ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ" : "RECEIPT / ABB. TAX INVOICE")} onFocus={() => setPaper("a4")}
                        onChange={(e) => { const v = e.target.value; setDraft((d) => { const l = { ...d.doc_labels }; if (v) l[k] = v; else delete l[k]; return { ...d, doc_labels: l }; }); }}
                        className={clsx(inputCls, "h-8 text-[12px]", draft.doc_labels[k] ? "border-warn/50" : "")} />
                    ))}
                    <button type="button" onClick={() => setDraft((d) => ({ ...d, doc_labels: sel === "default" ? {} : base.doc_labels }))} className="sm:col-span-2 justify-self-end text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-1"><RotateCcw size={12} />คืนข้อความ{sel === "default" ? "เริ่มต้น" : "ตามค่ากลาง"}</button>
                  </div>
                </details>
              </section>
              <div className="flex justify-end pt-1">
                <button type="button" onClick={() => setDraft((d) => ({ ...d, design: sel === "default" ? DEFAULT_DESIGN : base.design }))} className="text-[11.5px] text-muted hover:text-ink inline-flex items-center gap-1"><RotateCcw size={12} />คืนค่าการจัดหน้า{sel === "default" ? "เริ่มต้น" : "ตามค่ากลาง"}</button>
              </div>
            </>) : null}

            {tab === "foot" ? (<>
              <div className="grid gap-x-3 gap-y-2.5 sm:grid-cols-2">
                <Field label="หัวข้อเงื่อนไข" own={own("footer_title")}><input value={draft.footer_title} onChange={(e) => set("footer_title", e.target.value)} placeholder="เงื่อนไขการรับประกันสินค้า" className={inputCls} /></Field>
                <Field label="ข้อความขอบคุณ" own={own("thank_you")}><input value={draft.thank_you} onChange={(e) => set("thank_you", e.target.value)} placeholder="ขอบคุณที่ใช้บริการ" className={inputCls} /></Field>
                <Field label={`เงื่อนไข / หมายเหตุ (บรรทัดละ 1 ข้อ · ${draft.footer_lines.length}/12)`} own={own("footer_lines")} className="sm:col-span-2"
                  hint={<button type="button" onClick={(e) => { e.preventDefault(); setDraft((d) => ({ ...d, ...WARRANTY_PRESET })); }} className="text-brand font-medium inline-flex items-center gap-0.5 hover:underline"><Sparkles size={11} />ใส่เงื่อนไขรับประกันมาตรฐาน</button>}>
                  <textarea rows={4} value={draft.footer_lines.join("\n")} onChange={(e) => set("footer_lines", e.target.value.split("\n").slice(0, 12))} className={areaCls} />
                </Field>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <Pill on={draft.show_qr} onChange={(v) => set("show_qr", v)} label="QR ใบเสร็จออนไลน์" own={own("show_qr")} />
                {draft.show_qr ? <Field label="ข้อความใต้ QR" own={own("qr_caption")} className="flex-1 min-w-[220px]"><input value={draft.qr_caption} onChange={(e) => set("qr_caption", e.target.value)} className={inputCls} /></Field> : null}
              </div>
            </>) : null}
          </div>
        </section>

        {/* ขวา: ตัวอย่าง */}
        <aside data-guide="sys-receipt-preview" className="xl:sticky xl:top-3 rounded-2xl border border-line bg-surface2/60 p-2.5">
          <div className="flex items-center justify-between gap-2 px-1 pb-2">
            <span className="text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Eye size={14} className="text-brand" />ตัวอย่าง{dirty ? <span className="text-[10.5px] font-normal text-warn">· ยังไม่บันทึก</span> : null}</span>
            <Seg value={paper} onChange={setPaper} options={[["80", "สลิป 80"], ["58", "สลิป 58"], ["a4", "A4 ออนไลน์"]]} />
          </div>
          <div className="rounded-xl bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.06)_1px,transparent_0)] [background-size:12px_12px] p-3 max-h-[calc(100vh-170px)] overflow-y-auto">
            {paper === "a4" ? <A4Preview doc={sampleDoc} edit={docEdit} /> : <div style={{ maxWidth: paper === "80" ? 300 : 230 }} className="mx-auto transition-all drop-shadow-md">
              <ReceiptPaper tpl={draft} logoUrl={logo} companyLogoUrl={companyLogo} order={SAMPLE} branch={SAMPLE_BRANCH} cashier="น้องมิ้นท์" salesperson="พี่ต้น" points={249} qrValue="https://pos.shd-technology.co.th/r/sample" />
            </div>}
          </div>
        </aside>
      </div>
    </div>
  );
}
