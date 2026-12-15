"use client";
// =====================================================================
// Admin → แม่แบบใบเสร็จรายแบรนด์ (0171)
//   ซ้าย: ค่ากลาง (ข้อมูลบริษัท) + รายชื่อแบรนด์พร้อมโลโก้ · กลาง: แก้หัว/ช่องที่แสดง/ท้าย · ขวา: ตัวอย่างสด 58/80 มม.
//   แบรนด์เก็บเฉพาะส่วนที่ต่างจากค่ากลาง → แก้ค่ากลางทีเดียว ทุกแบรนด์ที่ไม่ได้ตั้งเองเปลี่ยนตาม
//   ใบเสร็จบนจอหน้าร้าน + สลิปเครื่องพิมพ์ ใช้แม่แบบเดียวกัน
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReceiptText, Building2, Upload, RotateCcw, Save, Loader2, AlertTriangle, CheckCircle2, Search, ImageOff, Sparkles, Eye, LayoutList, PanelBottom } from "lucide-react";
import clsx from "clsx";
import { useToast } from "@/components/toast-host";
import { ReceiptPaper, type PaperOrder } from "@/components/receipt-paper";
import { DEFAULT_RECEIPT, mergeReceipt, sanitizeReceipt, taxIdValid, type ReceiptTemplate } from "@/lib/receipt-template";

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

function BrandLogo({ b, size = 36 }: { b: Pick<BrandRow, "name" | "logo_url" | "color">; size?: number }) {
  const [err, setErr] = useState(false);
  if (b.logo_url && !err) return <img src={b.logo_url} alt="" onError={() => setErr(true)} style={{ width: size, height: size }} className="rounded-xl object-contain bg-white border border-line p-1 shrink-0" />;
  return (
    <div style={{ width: size, height: size, background: b.color || "#7950D8" }} className="rounded-xl grid place-items-center text-white font-bold shrink-0 text-[13px] shadow-sm">
      {b.name.replace(/[^A-Za-z0-9ก-๙]/g, "").slice(0, 2).toUpperCase()}
    </div>
  );
}

function Toggle({ on, onChange, label, inherited }: { on: boolean; onChange: (v: boolean) => void; label: string; inherited?: boolean }) {
  return (
    <button type="button" onClick={() => onChange(!on)}
      className={clsx("flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-[13px] transition",
        on ? "border-brand/40 bg-brand/5" : "border-line bg-surface hover:bg-surface2")}>
      <span className="min-w-0">{label}{inherited === false ? <span className="ml-1.5 text-[10px] text-brand font-semibold">ตั้งเอง</span> : null}</span>
      <span className={clsx("relative h-5 w-9 rounded-full transition shrink-0", on ? "bg-brand" : "bg-line")}>
        <span className={clsx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}

function Section({ icon: Icon, title, hint, children }: { icon: typeof ReceiptText; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-2.5 mb-3">
        <div className="h-8 w-8 rounded-lg bg-brand/10 text-brand grid place-items-center shrink-0"><Icon size={16} /></div>
        <div><h3 className="font-semibold text-[14px] leading-tight">{title}</h3>{hint ? <p className="text-[11.5px] text-muted mt-0.5">{hint}</p> : null}</div>
      </div>
      {children}
    </section>
  );
}

const inputCls = "w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-muted/70";
const areaCls = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 placeholder:text-muted/70";
function Text({ label, value, onChange, placeholder, mono, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean; hint?: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={clsx(inputCls, "mt-1", mono && "font-mono")} />
      {hint ? <span className="block mt-1 text-[11px]">{hint}</span> : null}
    </label>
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
  const [paper, setPaper] = useState<"80" | "58">("80");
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
  const logo = draft.logo_url || (sel === "default" ? null : brand?.logo_url) || null;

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
      for (const k of Object.keys(draft) as (keyof ReceiptTemplate)[]) if (!same(draft[k], base[k])) (config as Record<string, unknown>)[k] = draft[k];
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

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* หัวหน้า */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><ReceiptText size={20} className="text-brand" /> แม่แบบใบเสร็จ</h1>
          <p className="text-[13px] text-muted mt-0.5">ตั้งหน้าตาใบเสร็จแยกแต่ละแบรนด์ — โลโก้ ข้อมูลที่แสดง เงื่อนไขรับประกัน · ใช้ทั้งใบเสร็จบนจอและสลิปที่พิมพ์</p>
        </div>
        <div className="flex gap-2 text-[12px]">
          <span className="rounded-full bg-surface2 border border-line px-3 py-1">{data.brands.length} แบรนด์</span>
          <span className="rounded-full bg-brand/10 text-brand px-3 py-1 font-semibold">ตั้งเอง {customCount}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_360px]">
        {/* ซ้าย: รายชื่อ */}
        <aside data-guide="sys-receipt-brands" className="rounded-2xl border border-line bg-surface p-2 lg:sticky lg:top-4 self-start max-h-[calc(100vh-120px)] flex flex-col">
          {data.can_default ? (
            <button onClick={() => pick("default")} className={clsx("flex items-center gap-2.5 rounded-xl p-2 text-left", sel === "default" ? "bg-brand text-brandInk shadow-sm" : "hover:bg-surface2")}>
              <div className={clsx("h-9 w-9 rounded-xl grid place-items-center shrink-0", sel === "default" ? "bg-white/20" : "bg-brand/10 text-brand")}><Building2 size={17} /></div>
              <div className="min-w-0"><div className="font-semibold text-[13px]">ค่ากลาง · ข้อมูลบริษัท</div><div className={clsx("text-[11px]", sel === "default" ? "opacity-80" : "text-muted")}>ใช้กับทุกแบรนด์ที่ไม่ได้ตั้งเอง</div></div>
            </button>
          ) : null}
          <div className="relative my-2 mx-1">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาแบรนด์" className="w-full h-9 rounded-lg border border-line bg-surface2/60 pl-8 pr-2 text-[13px] outline-none focus:border-brand" />
          </div>
          <div className="overflow-y-auto space-y-0.5 min-h-0">
            {brands.map((b) => {
              const custom = !!data.templates[b.id] && Object.keys(data.templates[b.id].config ?? {}).length > 0;
              const tplLogo = sanitizeReceipt(data.templates[b.id]?.config).logo_url;
              return (
                <button key={b.id} onClick={() => pick(b.id)} className={clsx("w-full flex items-center gap-2.5 rounded-xl p-2 text-left transition", sel === b.id ? "bg-brand/10 ring-1 ring-brand/40" : "hover:bg-surface2")}>
                  <BrandLogo b={{ ...b, logo_url: tplLogo || b.logo_url }} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[13px] truncate">{b.name}</div>
                    <div className="text-[11px] text-muted">{data.branch_count[b.id] ?? 0} สาขา</div>
                  </div>
                  {custom ? <span className="text-[10px] font-semibold rounded-full bg-brand text-brandInk px-2 py-0.5">ตั้งเอง</span> : <span className="text-[10px] text-muted">ค่ากลาง</span>}
                </button>
              );
            })}
          </div>
        </aside>

        {/* กลาง: แก้ไข */}
        <div data-guide="sys-receipt-editor" className="space-y-4 min-w-0">
          <div className="rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center gap-3">
            {sel === "default" ? <div className="h-12 w-12 rounded-2xl bg-brand/10 text-brand grid place-items-center"><Building2 size={22} /></div> : brand ? <BrandLogo b={{ ...brand, logo_url: logo }} size={48} /> : null}
            <div className="min-w-0 flex-1">
              <div className="font-bold text-[16px]">{sel === "default" ? "ค่ากลาง (ทุกแบรนด์)" : brand?.name}</div>
              <div className="text-[12px] text-muted">
                {sel === "default" ? "ข้อมูลบริษัทและค่าเริ่มต้น — แบรนด์ที่ตั้งเองจะทับเฉพาะช่องที่ต่าง" : `ใช้กับ ${data.branch_count[sel] ?? 0} สาขา · ช่องที่ไม่ได้แก้จะตามค่ากลาง`}
                {data.templates[sel]?.updated_at ? ` · แก้ล่าสุด ${new Date(data.templates[sel].updated_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}` : ""}
              </div>
            </div>
            {sel !== "default" && data.templates[sel] ? <button onClick={resetToBase} disabled={saving} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 hover:bg-surface2"><RotateCcw size={14} /> กลับไปใช้ค่ากลาง</button> : null}
          </div>

          <Section icon={Building2} title="โลโก้และหัวใบเสร็จ" hint={sel === "default" ? undefined : "ช่องบริษัทเว้นว่าง = ใช้ค่ากลาง (เช่น แบรนด์ที่ออกใบเสร็จในนามบริษัทอื่นค่อยกรอก)"}>
            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-surface2/60 border border-line p-3 mb-3">
              <div className="h-20 w-36 rounded-xl bg-white border border-line grid place-items-center overflow-hidden">
                {logo && draft.show_logo ? <img src={logo} alt="" className="max-h-16 max-w-[120px] object-contain" /> : <ImageOff size={22} className="text-neutral-300" />}
              </div>
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap gap-2">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
                  <button onClick={() => fileRef.current?.click()} disabled={uploading} className="h-9 px-3 rounded-xl bg-brand text-brandInk text-[12.5px] font-semibold inline-flex items-center gap-1.5">
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} อัปโหลดโลโก้
                  </button>
                  {draft.logo_url ? <button onClick={() => set("logo_url", null)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] hover:bg-surface2">{sel === "default" ? "ลบโลโก้" : "ใช้โลโก้แบรนด์เดิม"}</button> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={draft.show_logo} onChange={(e) => set("show_logo", e.target.checked)} className="accent-[var(--c-brand,#7950D8)]" /> แสดงโลโก้</label>
                  <span className="text-muted">ขนาด</span>
                  {(["s", "m", "l"] as const).map((s) => (
                    <button key={s} onClick={() => set("logo_size", s)} className={clsx("h-7 px-2.5 rounded-lg border text-[12px]", draft.logo_size === s ? "border-brand bg-brand/10 text-brand font-semibold" : "border-line")}>{{ s: "เล็ก", m: "กลาง", l: "ใหญ่" }[s]}</button>
                  ))}
                </div>
                <p className="text-[11px] text-muted">PNG พื้นใส/ขาว ไม่เกิน 1MB · สลิปเครื่องพิมพ์ความร้อนพิมพ์เป็นขาวดำ</p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Text label="ชื่อบริษัท / ผู้ขาย" value={draft.company_name} onChange={(v) => set("company_name", v)} placeholder={ph("company_name")} />
              <Text label="เลขประจำตัวผู้เสียภาษี" value={draft.tax_id} onChange={(v) => set("tax_id", v.replace(/\D/g, "").slice(0, 13))} placeholder={ph("tax_id") || "13 หลัก"} mono
                hint={taxBad ? <span className="text-danger inline-flex items-center gap-1"><AlertTriangle size={12} /> เลขไม่ถูกต้อง (ตรวจหลักสุดท้าย)</span> : draft.tax_id ? <span className="text-ok inline-flex items-center gap-1"><CheckCircle2 size={12} /> รูปแบบถูกต้อง</span> : null} />
              <Text label="ที่อยู่" value={draft.company_address} onChange={(v) => set("company_address", v)} placeholder={ph("company_address")} />
              <Text label="โทรศัพท์" value={draft.company_phone} onChange={(v) => set("company_phone", v)} placeholder={ph("company_phone")} />
              <Text label="ชื่อเอกสาร" value={draft.title} onChange={(v) => set("title", v)} placeholder="ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อ" />
              <label className="block">
                <span className="text-[12px] font-medium text-muted">ข้อความใต้หัว (บรรทัดละ 1 ข้อความ)</span>
                <textarea rows={2} value={draft.header_lines.join("\n")} onChange={(e) => set("header_lines", e.target.value.split("\n").slice(0, 12))} placeholder={"LINE: @dreamethailand\nwww.dreame.co.th"} className={clsx(areaCls, "mt-1")} />
              </label>
            </div>
            <div className="mt-3 grid sm:grid-cols-3 gap-2">
              {TOGGLES.filter((t) => t.group === "head").map((t) => <Toggle key={t.k} label={t.label} on={draft[t.k] as boolean} onChange={(v) => set(t.k, v as never)} inherited={sel === "default" ? undefined : !isOwn(t.k)} />)}
            </div>
          </Section>

          <Section icon={LayoutList} title="ข้อมูลที่แสดงในใบเสร็จ" hint="เลือกสิ่งที่จะพิมพ์ — ตัวอย่างทางขวาเปลี่ยนทันที">
            <div className="grid sm:grid-cols-2 gap-2">
              {TOGGLES.filter((t) => t.group === "body").map((t) => <Toggle key={t.k} label={t.label} on={draft[t.k] as boolean} onChange={(v) => set(t.k, v as never)} inherited={sel === "default" ? undefined : !isOwn(t.k)} />)}
            </div>
            <div className="mt-3 flex items-center gap-2 text-[12px]">
              <span className="text-muted">ขนาดตัวอักษรบนจอ</span>
              {(["s", "m"] as const).map((s) => (
                <button key={s} onClick={() => set("font_scale", s)} className={clsx("h-7 px-2.5 rounded-lg border", draft.font_scale === s ? "border-brand bg-brand/10 text-brand font-semibold" : "border-line")}>{s === "s" ? "เล็ก" : "ปกติ"}</button>
              ))}
            </div>
          </Section>

          <Section icon={PanelBottom} title="ท้ายใบเสร็จ" hint="เงื่อนไขการรับประกัน ข้อความขอบคุณ และ QR ใบเสร็จออนไลน์">
            <div className="flex flex-wrap gap-2 mb-3">
              <button onClick={() => setDraft((d) => ({ ...d, ...WARRANTY_PRESET }))} className="h-8 px-3 rounded-lg border border-brand/40 text-brand bg-brand/5 text-[12px] font-semibold inline-flex items-center gap-1.5"><Sparkles size={13} /> ใส่เงื่อนไขรับประกันมาตรฐาน</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Text label="หัวข้อเงื่อนไข" value={draft.footer_title} onChange={(v) => set("footer_title", v)} placeholder="เงื่อนไขการรับประกันสินค้า" />
              <Text label="ข้อความขอบคุณ" value={draft.thank_you} onChange={(v) => set("thank_you", v)} placeholder="ขอบคุณที่ใช้บริการ Thank You :)" />
              <label className="block sm:col-span-2">
                <span className="text-[12px] font-medium text-muted">เงื่อนไข / หมายเหตุ (บรรทัดละ 1 ข้อ · สูงสุด 12 บรรทัด)</span>
                <textarea rows={5} value={draft.footer_lines.join("\n")} onChange={(e) => set("footer_lines", e.target.value.split("\n").slice(0, 12))} className={clsx(areaCls, "mt-1")} />
              </label>
              <Toggle label="QR ดูใบเสร็จออนไลน์ / ขอใบกำกับเต็มรูป" on={draft.show_qr} onChange={(v) => set("show_qr", v)} inherited={sel === "default" ? undefined : !isOwn("show_qr")} />
              <Text label="ข้อความใต้ QR" value={draft.qr_caption} onChange={(v) => set("qr_caption", v)} />
            </div>
          </Section>
        </div>

        {/* ขวา: ตัวอย่าง */}
        <div data-guide="sys-receipt-preview" className="lg:col-span-2 xl:col-span-1 xl:sticky xl:top-4 self-start space-y-3">
          <div className="rounded-2xl border border-line bg-surface p-3">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[13px] font-semibold inline-flex items-center gap-1.5"><Eye size={15} className="text-brand" /> ตัวอย่างใบเสร็จ</span>
              <div className="inline-flex rounded-lg bg-surface2 border border-line p-0.5 text-[12px]">
                {(["80", "58"] as const).map((p) => <button key={p} onClick={() => setPaper(p)} className={clsx("h-7 px-2.5 rounded-md", paper === p ? "bg-surface shadow-sm font-semibold" : "text-muted")}>{p} มม.</button>)}
              </div>
            </div>
            <div className="rounded-xl bg-[repeating-linear-gradient(45deg,var(--c-surface2,#f3f1f8),var(--c-surface2,#f3f1f8)_10px,transparent_10px,transparent_20px)] p-3 max-h-[calc(100vh-220px)] overflow-y-auto">
              <div style={{ maxWidth: paper === "80" ? 320 : 240 }} className="mx-auto">
                <ReceiptPaper tpl={draft} logoUrl={logo} order={SAMPLE} branch={SAMPLE_BRANCH} cashier="น้องมิ้นท์" salesperson="พี่ต้น" points={249} qrValue="https://pos.shd-technology.co.th/r/sample" />
              </div>
            </div>
            <p className="text-[11px] text-muted mt-2">ข้อมูลตัวอย่าง · สลิปจริงพิมพ์ตามแม่แบบเดียวกัน (โลโก้บนสลิปความร้อนแสดงเฉพาะบนจอ/PDF)</p>
          </div>
        </div>
      </div>

      {/* แถบบันทึก */}
      <div className={clsx("sticky bottom-3 z-20 transition", dirty ? "opacity-100 translate-y-0" : "opacity-0 pointer-events-none translate-y-2")}>
        <div className="mx-auto max-w-xl rounded-2xl glass shadow-pop border border-line px-4 py-2.5 flex items-center gap-3">
          <span className="text-[13px] flex-1">มีการแก้ที่ยังไม่บันทึก · <b>{sel === "default" ? "ค่ากลาง" : brand?.name}</b></span>
          <button onClick={() => setDraft(saved)} className="h-9 px-3 rounded-xl border border-line text-[12.5px] hover:bg-surface2">ยกเลิก</button>
          <button onClick={save} disabled={saving || taxBad} className="h-9 px-4 rounded-xl bg-brand text-brandInk text-[13px] font-bold inline-flex items-center gap-1.5 disabled:opacity-50">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} บันทึก
          </button>
        </div>
      </div>
    </div>
  );
}
