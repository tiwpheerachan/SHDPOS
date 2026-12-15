"use client";
// =====================================================================
// กระดาษ A4 ของเอกสาร (ใบเสร็จออนไลน์/ใบกำกับ/ใบรับประกัน ฯลฯ) — ใช้ร่วม: หน้า /doc/[token] + ตัวอย่างในหน้าแม่แบบใบเสร็จ
//   หน้าตาหัวเอกสารปรับได้จากแม่แบบ (doc.brand.design): โลโก้แบรนด์/บริษัท · ขนาด · สีเส้นหัว · ขนาดตัวอักษร · จัดหัวกลาง/แยกซ้ายขวา
// =====================================================================
import { Fragment, forwardRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { DocPayload } from "@/lib/doc-types";
import { useL } from "@/lib/i18n/provider";
import { DEFAULT_DESIGN, docLabel, type DocLabelKey } from "@/lib/receipt-template";

const TONE: Record<string, string> = { ok: "#059669", warn: "#d97706", error: "#dc2626", info: "#0284c7", none: "#9ca3af" };

export const DocSheet = forwardRef<HTMLDivElement, { doc: DocPayload; url?: string; exp?: string | null; edit?: DocEdit }>(function DocSheet({ doc, url, exp, edit }, ref) {
  const L = useL();
  const d = { ...DEFAULT_DESIGN, ...(doc.brand?.design ?? {}) };
  // แบบทางการ: เอกสารที่ลูกค้าเห็น (มีแม่แบบ) · เอกสารภายใน/ไม่มีแม่แบบ ใช้แบบเดิม
  if (doc.brand && !doc.internal && d.doc_style === "formal") return <FormalSheet doc={doc} url={url} exp={exp} d={d} edit={edit} sheetRef={ref} />;
  return (
    <div ref={ref} translate="no" className="sheet relative mx-auto bg-white text-gray-900 shadow-xl w-[210mm] min-h-[297mm] px-[16mm] py-[14mm] leading-relaxed" style={{ fontSize: d.doc_font, fontFamily: "'Sarabun','Noto Sans Thai','Prompt',system-ui,sans-serif" }}>
      {doc.watermark ? <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden"><span className="text-[110px] font-bold text-red-500/10 -rotate-[30deg] whitespace-nowrap">{doc.watermark}</span></div> : null}

      {/* หัวเอกสาร — จัดตามแท็บ "ออกแบบ" ของแม่แบบ: แยกซ้าย-ขวา / จัดกลาง · โลโก้แบรนด์/บริษัท/ทั้งสอง */}
      {(() => {
        const brandLogo = d.doc_logos !== "company" ? doc.brand?.logo_url ?? null : null;
        const coLogo = d.doc_logos !== "brand" && doc.brand?.company_logo_url && doc.brand.company_logo_url !== brandLogo ? doc.brand.company_logo_url : null;
        const center = d.doc_layout === "center";
        const seller = (
          <div className={`min-w-0 ${center ? "text-center" : ""}`}>
            <p className="font-bold leading-snug" style={{ fontSize: d.doc_name_size }}>{doc.seller.name}</p>
            {doc.seller.name_en ? <p className="text-gray-600">{doc.seller.name_en}</p> : null}
            {doc.seller.address ? <p className="text-gray-600">{doc.seller.address}</p> : null}
            <p className="text-gray-600">{[doc.seller.tax_id ? `${L("เลขประจำตัวผู้เสียภาษี", "Tax ID", "税号")} ${doc.seller.tax_id}` : null, doc.seller.branch_label].filter(Boolean).join(" · ")}</p>
            {doc.seller.phone ? <p className="text-gray-600">{L("โทร", "Tel", "电话")} {doc.seller.phone}</p> : null}
            {(doc.brand?.header_lines ?? []).map((l, i) => <p key={i} className="text-gray-600">{l}</p>)}
          </div>
        );
        const title = (
          <div className={center ? "text-center mt-3" : "text-right shrink-0"}>
            <p className="text-[1.56em] font-bold leading-tight">{doc.title}</p>
            <p className="text-[0.95em] tracking-wider text-gray-500">{doc.title_en}</p>
            {doc.subtitle ? <p className="text-[0.92em] text-gray-500 mt-0.5">{doc.subtitle}</p> : null}
          </div>
        );
        const img = (src: string, h: number) => <img src={src} alt="" crossOrigin="anonymous" className="object-contain shrink-0" style={{ height: h, maxWidth: h * 3.2 }} />;
        return center ? (
          <header className="pb-4 border-b-2" style={{ borderColor: d.doc_accent }}>
            {brandLogo || coLogo ? <div className="flex items-center justify-center gap-5 mb-3">{brandLogo ? img(brandLogo, d.doc_brand_logo_h) : null}{brandLogo && coLogo ? <span className="self-stretch w-px bg-gray-200" /> : null}{coLogo ? img(coLogo, d.doc_company_logo_h) : null}</div> : null}
            {seller}{title}
          </header>
        ) : (
          <header className="flex items-start gap-5 pb-4 border-b-2" style={{ borderColor: d.doc_accent }}>
            {brandLogo ? img(brandLogo, d.doc_brand_logo_h) : null}
            <div className="flex-1 min-w-0 flex items-start gap-3">{coLogo ? <span className="mt-0.5">{img(coLogo, d.doc_company_logo_h)}</span> : null}{seller}</div>
            {title}
          </header>
        );
      })()}

      {/* คู่ค้า + อ้างอิง */}
      <section className="grid grid-cols-[1fr_230px] gap-4 py-4">
        <div className="rounded-lg border border-gray-300 px-3 py-2.5 min-h-[70px]">
          {doc.party ? <>
            <p className="text-[10.5px] text-gray-500">{doc.party.label}</p>
            <p className="font-semibold">{doc.party.name}</p>
            {doc.party.tax_id ? <p>{L("เลขประจำตัวผู้เสียภาษี", "Tax ID", "税号")} {doc.party.tax_id}{doc.party.branch_label ? ` · ${doc.party.branch_label}` : ""}</p> : null}
            {doc.party.address ? <p className="text-gray-700">{doc.party.address}</p> : null}
            {doc.party.phone ? <p className="text-gray-700">{L("โทร", "Tel", "电话")} {doc.party.phone}</p> : null}
          </> : <p className="text-gray-400">{L("ลูกค้าทั่วไป", "Walk-in customer", "散客")}</p>}
        </div>
        <dl className="rounded-lg border border-gray-300 px-3 py-2 space-y-0.5">
          {doc.refs.map((r, i) => <div key={i} className="flex justify-between gap-2"><dt className="text-gray-500 shrink-0">{r.label}</dt><dd className="font-medium text-right break-all">{r.value}</dd></div>)}
        </dl>
      </section>

      {/* ส่วนรายละเอียด (รายงานภายใน) */}
      {doc.sections?.length ? (
        <section className="space-y-2.5 mb-4">
          {doc.sections.map((s, i) => (
            <div key={i} className="avoid-break rounded-lg border border-gray-300 overflow-hidden">
              <p className="px-3 py-1.5 font-semibold text-[12px] flex items-center gap-2 bg-gray-50"><span className="h-2 w-2 rounded-full" style={{ background: TONE[s.tone ?? "none"] }} />{i + 1}. {s.title}</p>
              {s.lines.length ? <dl className="px-3 py-1.5 grid grid-cols-[170px_1fr] gap-x-3 gap-y-0.5">{s.lines.map((l, j) => <Fragment key={j}><dt className="text-gray-500">{l.label}</dt><dd className="break-words">{l.value}</dd></Fragment>)}</dl> : null}
            </div>
          ))}
        </section>
      ) : null}

      {/* ตาราง */}
      {doc.table ? (
        <table className="w-full border-collapse mb-3">
          <thead><tr className="text-white" style={{ background: d.doc_accent }}>
            <th className="px-2 py-1.5 text-left font-semibold w-[34px]">#</th>
            {doc.table.columns.map((c, i) => <th key={i} className="px-2 py-1.5 font-semibold" style={{ textAlign: c.align ?? "left", width: c.width }}>{c.label}</th>)}
          </tr></thead>
          <tbody>{doc.table.rows.map((r, i) => (
            <tr key={i} className={`border-b border-gray-200 align-top ${r.muted ? "text-gray-400" : ""}`}>
              <td className="px-2 py-1.5 text-gray-500">{i + 1}</td>
              {r.cells.map((c, j) => <td key={j} className="px-2 py-1.5" style={{ textAlign: doc.table!.columns[j]?.align ?? "left" }}>{c}{j === 0 && r.sub ? <div className="text-[10px] text-gray-500 font-mono">{r.sub}</div> : null}</td>)}
            </tr>))}
            {!doc.table.rows.length ? <tr><td colSpan={doc.table.columns.length + 1} className="px-2 py-4 text-center text-gray-400">{L("ไม่มีรายการ", "No items", "无项目")}</td></tr> : null}
          </tbody>
        </table>
      ) : null}

      {/* ยอดเงิน + การชำระ */}
      {doc.totals?.length || doc.payments?.length ? (
        <section className="grid grid-cols-[1fr_260px] gap-4 avoid-break">
          <div>{doc.payments?.length ? <div className="rounded-lg border border-gray-300 px-3 py-2"><p className="text-[10.5px] text-gray-500 mb-0.5">{L("การชำระเงิน", "Payment", "付款")}</p>{doc.payments.map((p, i) => <p key={i} className="flex justify-between gap-2"><span>{p.label}</span><span className="tabular-nums">{p.value}</span></p>)}</div> : null}</div>
          <dl className="space-y-0.5">{(doc.totals ?? []).map((t, i) => <div key={i} className={`flex justify-between gap-2 px-2 ${t.strong ? "border-y-2 border-gray-900 py-1 text-[13px] font-bold" : ""}`}><dt>{t.label}</dt><dd className="tabular-nums">{t.value}</dd></div>)}</dl>
        </section>
      ) : null}

      {doc.notes?.length ? <ul className="mt-4 space-y-0.5 text-[10.5px] text-gray-600 list-disc pl-4">{doc.notes.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}

      {doc.brand?.footer_title || doc.brand?.footer_lines?.length ? (
        <section className="mt-4 rounded-lg border border-gray-300 px-3 py-2.5 avoid-break">
          {doc.brand.footer_title ? <p className="font-semibold text-[11.5px] mb-1">{doc.brand.footer_title}</p> : null}
          {(doc.brand.footer_lines ?? []).map((l, i) => <p key={i} className="text-[10.5px] text-gray-700">{l}</p>)}
        </section>
      ) : null}
      {doc.brand?.thank_you ? <p className="mt-4 text-center text-[12.5px] font-semibold">{doc.brand.thank_you}</p> : null}

      {doc.signatures?.length ? (
        <section className="mt-10 grid gap-10 avoid-break" style={{ gridTemplateColumns: `repeat(${doc.signatures.length}, 1fr)` }}>
          {doc.signatures.map((s, i) => <div key={i} className="text-center"><div className="border-b border-dotted border-gray-500 h-10" /><p className="mt-1">{s}</p><p className="text-gray-500 text-[10px]">{L("วันที่", "Date", "日期")} ......../......../........</p></div>)}
        </section>
      ) : null}

      <footer className="mt-8 pt-3 border-t border-gray-200 flex items-end gap-4 text-[10px] text-gray-500 avoid-break">
        <div className="flex-1">
          <p>{L("เลขที่เอกสาร", "Document no.", "单据编号")} {doc.doc_no} · {doc.date}{doc.issued_by ? ` · ${L("ออกโดย", "Issued by", "开具人")} ${doc.issued_by}` : ""}</p>
          <p>{doc.internal ? L("เอกสารภายใน — เปิดได้เฉพาะพนักงานที่มีสิทธิ์ · สร้างจากระบบ SHD POS", "Internal document — authorized staff only · Generated by SHD POS", "内部单据 — 仅限有权限的员工查看 · 由 SHD POS 生成") : `${L("เอกสารนี้สร้างจากระบบ SHD POS · สแกน QR เพื่อเปิดต้นฉบับออนไลน์", "Generated by SHD POS · Scan the QR to open the original online", "本单据由 SHD POS 生成 · 扫描二维码查看在线原件")}${exp ? ` (${L("ลิงก์ใช้ได้ถึง", "link valid until", "链接有效期至")} ${new Date(exp).toLocaleDateString("th-TH", { dateStyle: "medium" })})` : ""}`}</p>
        </div>
        {!doc.internal && url ? <QRCodeSVG value={url} size={64} level="M" /> : null}
      </footer>
    </div>
  );
});

// =====================================================================
// แบบทางการ (เหมือนเอกสารบัญชี): ป้ายสองภาษา ไทยหนา/อังกฤษบาง · บล็อกลูกค้า/ผู้ออก · ตารางมีเส้นคอลัมน์ยาวถึงยอดรวม
//   ยอดรวมแยกบรรทัด + แถบเทาจำนวนเงินตัวหนังสือ · การชำระเงิน (✓) · ช่องเซ็นตามที่ตั้ง (ใครเซ็น/มีวันที่)
//   edit = โหมดแก้ในหน้าแม่แบบ: คลิกข้อความแล้วพิมพ์แก้ได้ทันที (ป้าย · หัวเรื่อง · หมายเหตุ · ชื่อผู้เซ็น)
// =====================================================================
export type DocEdit = { label: (k: DocLabelKey, v: string) => void; signature: (i: number, v: string) => void; remarks: (v: string) => void };

const TOTAL_KEY: Record<string, DocLabelKey> = { "รวมราคาสินค้า": "subtotal", "ส่วนลด": "discount", "ยอดสุทธิ (รวม VAT)": "grand", "มูลค่าก่อน VAT": "pre_vat", "ภาษีมูลค่าเพิ่ม 7%": "vat" };
const COL_KEY: Record<string, DocLabelKey> = { "รายการ": "col_desc", "สินค้า": "col_desc", "จำนวน": "col_qty", "ราคา/หน่วย": "col_price", "ส่วนลด": "col_disc", "จำนวนเงิน": "col_amount" };
const REF_KEY: Record<string, DocLabelKey> = { "เลขที่": "no", "วันที่/เวลา": "date", "วันที่": "date", "อ้างอิงบิลขาย": "ref", "อ้างอิง": "ref" };

/** ข้อความแก้ได้ (contentEditable) — แก้ในหน้าแม่แบบเท่านั้น · Enter = จบ */
function Editable({ value, onSave, className, multiline, placeholder }: { value: string; onSave?: (v: string) => void; className?: string; multiline?: boolean; placeholder?: string }) {
  if (!onSave) return <span className={className}>{value}</span>;
  return (
    <span contentEditable suppressContentEditableWarning spellCheck={false} data-ph={placeholder}
      onKeyDown={(e) => { if (e.key === "Enter" && !multiline) { e.preventDefault(); (e.target as HTMLElement).blur(); } }}
      onBlur={(e) => { const v = (e.currentTarget.innerText ?? "").replace(/ /g, " ").trim(); if (v !== value) onSave(v); }}
      className={`${className ?? ""} outline-none rounded-sm cursor-text hover:bg-amber-100/70 focus:bg-amber-100 focus:ring-1 focus:ring-amber-400 empty:before:content-[attr(data-ph)] empty:before:text-gray-300`}>{value}</span>
  );
}

/** ป้าย "ไทย / English" — ไทยตัวหนา อังกฤษตัวบาง (โหมดแก้: แก้ทั้งข้อความในช่องเดียว) */
function Bi({ text, onSave }: { text: string; onSave?: (v: string) => void }) {
  if (onSave) return <Editable value={text} onSave={onSave} className="font-semibold" />;
  const [th, ...en] = text.split(" / ");
  return <span><span className="font-semibold">{th}</span>{en.length ? <span className="text-gray-500 font-normal"> / {en.join(" / ")}</span> : null}</span>;
}

function FormalSheet({ doc, url, exp, d, edit, sheetRef }: { doc: DocPayload; url?: string; exp?: string | null; d: typeof DEFAULT_DESIGN; edit?: DocEdit; sheetRef: React.Ref<HTMLDivElement> }) {
  const L = useL();
  const lb = doc.brand?.labels;
  const t = (k: DocLabelKey) => docLabel(lb, k);
  const B = ({ k }: { k: DocLabelKey }) => <Bi text={t(k)} onSave={edit ? (v) => edit.label(k, v) : undefined} />;
  const brandLogo = d.doc_logos !== "company" ? doc.brand?.logo_url ?? null : null;
  const coLogo = d.doc_logos !== "brand" && doc.brand?.company_logo_url && doc.brand.company_logo_url !== brandLogo ? doc.brand.company_logo_url : null;
  const titleTh = lb?.title_th || doc.title, titleEn = lb?.title_en || doc.title_en;
  const refs = doc.refs.filter((r) => !["แคชเชียร์", "พนักงานขาย"].includes(r.label));
  const prepared = doc.refs.find((r) => r.label === "แคชเชียร์")?.value ?? doc.issued_by ?? null;
  const sales = doc.refs.find((r) => r.label === "พนักงานขาย")?.value ?? null;
  const cols = doc.table?.columns ?? [];
  const rows = doc.table?.rows ?? [];
  const filler = Math.max(0, d.doc_table_h - rows.length * 34);
  const totals = (doc.totals ?? []).filter((x) => x.label);
  const words = (doc.totals ?? []).find((x) => !x.label)?.value ?? null;
  const sigs = doc.brand?.signatures === undefined ? (doc.signatures ?? []).map((label) => ({ label, date: true })) : doc.brand.signatures ?? [];
  const remarks = [doc.brand?.remarks ?? "", ...(doc.notes ?? [])].filter(Boolean);
  const ac = d.doc_accent;
  // ป้ายซ้าย: ความกว้างตามข้อความ (ไม่ทับค่า) · คอลัมน์ขวากว้างขึ้นเพื่อป้ายยาวอย่าง "จัดเตรียมโดย / Prepared by"
  const KV = ({ k, v, wide }: { k: DocLabelKey; v: React.ReactNode; wide?: boolean }) => (
    <div className={`grid ${wide ? "grid-cols-[minmax(165px,auto)_1fr]" : "grid-cols-[minmax(115px,auto)_1fr]"} gap-x-3`}><span className="whitespace-nowrap"><B k={k} /></span><span className="min-w-0 break-words">{v ?? "-"}</span></div>
  );
  return (
    <div ref={sheetRef} translate="no" className="sheet relative mx-auto bg-white text-gray-900 shadow-xl w-[210mm] min-h-[297mm] px-[14mm] py-[12mm] leading-relaxed flex flex-col" style={{ fontSize: d.doc_font, fontFamily: "'Sarabun','Noto Sans Thai','Prompt',system-ui,sans-serif" }}>
      {doc.watermark ? <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden"><span className="text-[110px] font-bold text-red-500/10 -rotate-[30deg] whitespace-nowrap">{doc.watermark}</span></div> : null}

      {/* หัวเรื่อง + โลโก้ */}
      <header className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="font-semibold leading-tight" style={{ fontSize: d.doc_name_size * 1.9 }}><Editable value={titleTh} onSave={edit ? (v) => edit.label("title_th", v === doc.title ? "" : v) : undefined} /></h1>
          <div className="flex flex-wrap items-baseline gap-x-6">
            <p className="leading-tight text-gray-700" style={{ fontSize: d.doc_name_size * 1.55 }}><Editable value={titleEn} onSave={edit ? (v) => edit.label("title_en", v === doc.title_en ? "" : v) : undefined} /></p>
            <p className="text-gray-600" style={{ fontSize: d.doc_font * 1.3 }}>( <Editable value={t("copy")} onSave={edit ? (v) => edit.label("copy", v) : undefined} /> )</p>
          </div>
          {doc.subtitle ? <p className="text-gray-500 mt-0.5">{doc.subtitle}</p> : null}
        </div>
        {brandLogo || coLogo ? (
          <div className="flex items-center gap-4 shrink-0">
            {brandLogo ? <img src={brandLogo} alt="" crossOrigin="anonymous" className="object-contain" style={{ height: d.doc_brand_logo_h, maxWidth: d.doc_brand_logo_h * 3.2 }} /> : null}
            {brandLogo && coLogo ? <span className="self-stretch w-px bg-gray-200" /> : null}
            {coLogo ? <img src={coLogo} alt="" crossOrigin="anonymous" className="object-contain" style={{ height: d.doc_company_logo_h, maxWidth: d.doc_company_logo_h * 3.2 }} /> : null}
          </div>
        ) : null}
      </header>

      {/* ลูกค้า | เลขที่/วันที่/อ้างอิง */}
      <section className="mt-6 pb-3 border-b grid grid-cols-[1fr_300px] gap-6" style={{ borderColor: ac }}>
        <div className="space-y-0.5">
          <KV k="customer" v={doc.party ? <span>{doc.party.name}{doc.party.branch_label ? ` (${doc.party.branch_label})` : ""}</span> : <span className="text-gray-500">ลูกค้าทั่วไป / Walk-in customer</span>} />
          <KV k="address" v={doc.party?.address || "-"} />
          <KV k="tax_id" v={doc.party?.tax_id || "-"} />
          <KV k="phone" v={doc.party?.phone || "-"} />
        </div>
        <div className="space-y-0.5">
          {refs.map((r, i) => REF_KEY[r.label] ? <KV wide key={i} k={REF_KEY[r.label]} v={r.value} /> : <div key={i} className="grid grid-cols-[minmax(165px,auto)_1fr] gap-x-3"><span className="font-semibold">{r.label}</span><span className="break-words">{r.value}</span></div>)}
        </div>
      </section>

      {/* ผู้ออก | เลขผู้เสียภาษี/จัดเตรียมโดย/โทร */}
      <section className="py-3 border-b grid grid-cols-[1fr_300px] gap-6" style={{ borderColor: ac }}>
        <div className="grid grid-cols-[110px_1fr] gap-2">
          <span className="whitespace-nowrap"><B k="issuer" /></span>
          <div className="min-w-0">
            <p className="font-semibold" style={{ fontSize: d.doc_name_size }}>{doc.seller.name}{doc.seller.branch_label ? <span className="font-normal text-gray-600"> ({doc.seller.branch_label})</span> : null}</p>
            {doc.seller.name_en ? <p className="text-gray-600">{doc.seller.name_en}</p> : null}
            {doc.seller.address ? <p>{doc.seller.address}</p> : null}
            {(doc.brand?.header_lines ?? []).map((l, i) => <p key={i} className="text-gray-600">{l}</p>)}
          </div>
        </div>
        <div className="space-y-0.5">
          <KV wide k="tax_id" v={doc.seller.tax_id || "-"} />
          {prepared ? <KV wide k="prepared" v={`${prepared}${sales && sales !== prepared ? ` · ขาย ${sales}` : ""}`} /> : null}
          <KV wide k="phone" v={doc.seller.phone || "-"} />
        </div>
      </section>

      {/* ตารางสินค้า — เส้นคอลัมน์ยาวลงถึงยอดรวม */}
      {doc.table ? (
        <table className="w-full border-collapse mt-1" style={{ borderBottom: `1.5px solid ${ac}` }}>
          <thead>
            <tr className="align-bottom" style={{ borderBottom: `1.5px solid ${ac}` }}>
              <th className="px-2 py-2 text-left font-normal w-[62px] border-r border-gray-300"><B k="col_no" /></th>
              {cols.map((c, i) => {
                const k = COL_KEY[c.label];
                return <th key={i} className={`px-2 py-2 font-normal ${i < cols.length - 1 ? "border-r border-gray-300" : ""}`} style={{ textAlign: c.align ?? "left", width: c.width }}>{k ? <B k={k} /> : <span className="font-semibold">{c.label}</span>}</th>;
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={`align-top avoid-break ${r.muted ? "text-gray-400" : ""}`}>
                <td className="px-2 py-1.5 text-gray-600 border-r border-gray-300">{i + 1}</td>
                {r.cells.map((c, j) => <td key={j} className={`px-2 py-1.5 ${j < r.cells.length - 1 ? "border-r border-gray-300" : ""}`} style={{ textAlign: cols[j]?.align ?? "left" }}>{c}{j === 0 && r.sub ? <div className="text-[0.85em] text-gray-500 font-mono">{r.sub}</div> : null}</td>)}
              </tr>
            ))}
            {filler ? <tr style={{ height: filler }}><td className="border-r border-gray-300" />{cols.map((_, j) => <td key={j} className={j < cols.length - 1 ? "border-r border-gray-300" : ""} />)}</tr> : null}
          </tbody>
        </table>
      ) : null}

      {/* หมายเหตุ | ยอดรวม */}
      <section className="grid grid-cols-[1fr_340px] avoid-break">
        <div className="pr-4 pt-2">
          <p><B k="remarks" /></p>
          {edit ? <div className="mt-0.5 text-gray-700 whitespace-pre-line"><Editable multiline value={doc.brand?.remarks ?? ""} onSave={edit.remarks} placeholder="คลิกเพื่อพิมพ์หมายเหตุประจำเอกสาร" /></div> : null}
          {(edit ? doc.notes ?? [] : remarks).map((n, i) => <p key={i} className="text-gray-700 text-[0.92em]">{n}</p>)}
          {!edit && !remarks.length ? <p className="text-gray-500">-</p> : null}
        </div>
        <div>
          {totals.map((x, i) => {
            const k = TOTAL_KEY[x.label];
            return (
              <div key={i} className={`grid grid-cols-[1fr_120px] border-b border-gray-300 ${x.strong ? "font-semibold" : ""}`}>
                <span className="px-2 py-1.5 text-right">{k ? <B k={k} /> : x.label}</span>
                <span className="px-2 py-1.5 text-right tabular-nums border-l border-gray-300" style={x.strong ? { fontSize: d.doc_font * 1.25 } : undefined}>{x.value}</span>
              </div>
            );
          })}
        </div>
      </section>
      {words ? (
        <div className="grid grid-cols-[1fr_340px]"><span />
          <div className="flex justify-between gap-3 px-2 py-1.5 bg-gray-100 border-b-2" style={{ borderColor: ac }}><B k="words" /><span className="font-semibold text-right">{words.replace(/^\(|\)$/g, "")}</span></div>
        </div>
      ) : <div className="border-b-2" style={{ borderColor: ac }} />}

      {/* การชำระเงิน | ช่องเซ็น */}
      <section className="mt-4 grid gap-6 avoid-break" style={{ gridTemplateColumns: `minmax(0,1.3fr) ${sigs.length ? `repeat(${sigs.length}, minmax(0,1fr))` : ""}` }}>
        <div>
          {doc.payments?.length ? <>
            <p className="mb-1"><B k="payment" /></p>
            {doc.payments.map((p, i) => (
              <div key={i} className="flex items-start gap-2 mb-1">
                <span className="mt-0.5 h-4 w-4 rounded border border-gray-500 grid place-items-center text-[10px] leading-none shrink-0">✓</span>
                <span className="min-w-0">{p.label} : <b className="tabular-nums">{p.value}</b> {L("บาท", "THB", "泰铢")}</span>
              </div>
            ))}
          </> : null}
        </div>
        {sigs.map((s, i) => (
          <div key={i} className="flex flex-col">
            <p><Bi text={s.label} onSave={edit ? (v) => edit.signature(i, v) : undefined} /></p>
            <div className="flex-1 min-h-[56px]" />
            <div className="border-b border-dotted border-gray-500" />
            {s.date ? <p className="mt-2 flex items-end gap-1 whitespace-nowrap"><Bi text={t("sign_date")} onSave={edit ? (v) => edit.label("sign_date", v) : undefined} /><span className="flex-1 border-b border-dotted border-gray-500 mb-1" /></p> : null}
          </div>
        ))}
      </section>

      {doc.brand?.footer_title || doc.brand?.footer_lines?.length ? (
        <section className="mt-5 rounded border border-gray-300 px-3 py-2 avoid-break text-[0.92em]">
          {doc.brand.footer_title ? <p className="font-semibold mb-0.5">{doc.brand.footer_title}</p> : null}
          {(doc.brand.footer_lines ?? []).map((l, i) => <p key={i} className="text-gray-700">{l}</p>)}
        </section>
      ) : null}
      {doc.brand?.thank_you ? <p className="mt-3 text-center font-semibold">{doc.brand.thank_you}</p> : null}

      <footer className="mt-auto pt-4 flex items-end gap-4 text-[0.85em] text-gray-500 avoid-break">
        <div className="flex-1">
          <p>{doc.doc_no} · {doc.date}</p>
          <p>{L("เอกสารนี้สร้างจากระบบ SHD POS · สแกน QR เพื่อเปิดต้นฉบับออนไลน์", "Generated by SHD POS · Scan the QR to open the original online", "本单据由 SHD POS 生成 · 扫描二维码查看在线原件")}{exp ? ` (${L("ลิงก์ใช้ได้ถึง", "link valid until", "链接有效期至")} ${new Date(exp).toLocaleDateString("th-TH", { dateStyle: "medium" })})` : ""}</p>
        </div>
        {url ? <QRCodeSVG value={url} size={60} level="M" /> : null}
      </footer>
    </div>
  );
}
