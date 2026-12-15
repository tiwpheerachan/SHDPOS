// รูปแบบเอกสารกลาง (ใช้ทั้งฝั่งเซิร์ฟเวอร์สร้าง และหน้า /doc/[token] แสดงผล/พิมพ์/PDF)
export type DocParty = { label: string; name: string; tax_id?: string | null; branch_label?: string | null; address?: string | null; phone?: string | null };
export type DocTable = { columns: { label: string; align?: "left" | "right" | "center"; width?: string }[]; rows: { cells: string[]; sub?: string | null; muted?: boolean }[] };
import type { ReceiptDesign, DocLabelKey, DocSignature } from "@/lib/receipt-template";

export type DocPayload = {
  kind: "receipt" | "tax_invoice" | "credit_note" | "return" | "warranty" | "trace" | "transfer_out" | "transfer_in" | "transfer_diff";
  title: string; title_en: string; subtitle?: string | null;
  doc_no: string; date: string;
  watermark?: string | null;
  seller: { name: string; name_en?: string | null; tax_id?: string | null; branch_label?: string | null; address?: string | null; phone?: string | null };
  party?: DocParty | null;
  refs: { label: string; value: string }[];
  table?: DocTable | null;
  totals?: { label: string; value: string; strong?: boolean }[];
  payments?: { label: string; value: string }[];
  sections?: { title: string; tone?: "ok" | "warn" | "error" | "info" | "none"; lines: { label: string; value: string }[] }[];
  notes?: string[];
  signatures?: string[];
  internal?: boolean;
  issued_by?: string | null;
  /** จากแม่แบบใบเสร็จของแบรนด์ (0171): โลโก้ · ข้อความใต้หัว · เงื่อนไขท้ายเอกสาร · คำขอบคุณ */
  brand?: { logo_url?: string | null; company_logo_url?: string | null; logo_size?: "s" | "m" | "l"; header_lines?: string[]; footer_title?: string | null; footer_lines?: string[]; thank_you?: string | null;
    /** การจัดหน้า A4 จากแท็บ "ออกแบบ" */
    design?: Partial<Pick<ReceiptDesign, "doc_logos" | "doc_layout" | "doc_brand_logo_h" | "doc_company_logo_h" | "doc_accent" | "doc_font" | "doc_name_size" | "doc_style" | "doc_table_h">>;
    /** แบบทางการ: ป้ายที่แก้เอง · ผู้เซ็น (null = ไม่มีช่องเซ็น) · หมายเหตุประจำเอกสาร */
    labels?: Partial<Record<DocLabelKey, string>>; signatures?: DocSignature[] | null; remarks?: string | null } | null;
};
export type OrderDocItem = {
  kind: DocPayload["kind"]; key: string; title: string; doc_no: string | null; stage: string;
  available: boolean; reason?: string | null; url?: string | null; internal?: boolean; status?: string | null; at?: string | null;
};
