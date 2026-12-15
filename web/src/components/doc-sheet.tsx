"use client";
// =====================================================================
// กระดาษ A4 ของเอกสาร (ใบเสร็จออนไลน์/ใบกำกับ/ใบรับประกัน ฯลฯ) — ใช้ร่วม: หน้า /doc/[token] + ตัวอย่างในหน้าแม่แบบใบเสร็จ
//   หน้าตาหัวเอกสารปรับได้จากแม่แบบ (doc.brand.design): โลโก้แบรนด์/บริษัท · ขนาด · สีเส้นหัว · ขนาดตัวอักษร · จัดหัวกลาง/แยกซ้ายขวา
// =====================================================================
import { Fragment, forwardRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { DocPayload } from "@/lib/doc-types";
import { useL } from "@/lib/i18n/provider";
import { DEFAULT_DESIGN } from "@/lib/receipt-template";

const TONE: Record<string, string> = { ok: "#059669", warn: "#d97706", error: "#dc2626", info: "#0284c7", none: "#9ca3af" };

export const DocSheet = forwardRef<HTMLDivElement, { doc: DocPayload; url?: string; exp?: string | null }>(function DocSheet({ doc, url, exp }, ref) {
  const L = useL();
  const d = { ...DEFAULT_DESIGN, ...(doc.brand?.design ?? {}) };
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
