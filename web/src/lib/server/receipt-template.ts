// =====================================================================
// แม่แบบใบเสร็จฝั่งเซิร์ฟเวอร์ (0171) — ใช้ร่วม: /api/pos/receipt-template (หน้าร้าน) + เอกสารออนไลน์ /doc/[token]
//   ลำดับ: ค่าเริ่มต้นในโค้ด ← ข้อมูลบริษัทจาก env ← แม่แบบกลาง ← แม่แบบของแบรนด์สาขา
// =====================================================================
import { supabaseAdmin } from "@/lib/supabase/admin";
import { mergeReceipt, sanitizeReceipt, type ReceiptTemplate } from "@/lib/receipt-template";
import { companyByKey } from "@/lib/companies";

/** logo_url = โลโก้หัวใบเสร็จ (แบรนด์) · company_logo_url = โลโก้บริษัทผู้ออกเอกสาร (ใช้ในใบเสร็จ/ใบกำกับออนไลน์) */
export type BranchReceiptServer = { template: ReceiptTemplate; logo_url: string | null; company_logo_url: string | null; brand: { id: string; name: string } | null };

/** ข้อมูลบริษัทจาก env (ใช้เมื่อแม่แบบกลางยังไม่ได้กรอก) */
function envCompany(): Partial<ReceiptTemplate> {
  return sanitizeReceipt({
    company_name: process.env.NEXT_PUBLIC_COMPANY_NAME || undefined,
    tax_id: process.env.NEXT_PUBLIC_COMPANY_TAX_ID || undefined,
    company_address: process.env.COMPANY_ADDRESS || undefined,
    company_phone: process.env.COMPANY_PHONE || undefined,
  });
}

export async function resolveBranchReceipt(branchId: string | null | undefined): Promise<BranchReceiptServer> {
  const sb = supabaseAdmin();
  const brandId = branchId ? ((await sb.from("branches").select("brand_id").eq("id", branchId).maybeSingle()).data?.brand_id as string | null) ?? null : null;
  const [tpl, brand] = await Promise.all([
    sb.from("pos_receipt_templates").select("brand_id,config").or(brandId ? `brand_id.is.null,brand_id.eq.${brandId}` : "brand_id.is.null"),
    brandId ? sb.from("brands").select("id,name,logo_url").eq("id", brandId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (tpl.error) throw new Error(tpl.error.message);
  const base = sanitizeReceipt((tpl.data ?? []).find((t) => t.brand_id === null)?.config);
  const own = brandId ? sanitizeReceipt((tpl.data ?? []).find((t) => t.brand_id === brandId)?.config) : null;
  // ช่องบริษัทที่แม่แบบกลางเว้นว่าง → ใช้ env
  const env = envCompany();
  const merged = { ...env, ...Object.fromEntries(Object.entries(base).filter(([k, v]) => !(typeof v === "string" && v === "" && k in env))) };
  const template = mergeReceipt(merged, own);
  const b = brand.data as { id: string; name: string; logo_url?: string | null } | null;
  const companyLogo = companyByKey(template.company_key)?.logo ?? null;
  // หัวใบเสร็จ: โลโก้ที่แบรนด์อัปโหลดเอง → โลโก้แบรนด์ในระบบ → (ไม่มีแบรนด์) โลโก้ของค่ากลาง → โลโก้บริษัท
  const logo = (brandId ? own?.logo_url || b?.logo_url : null) || base.logo_url || companyLogo;
  return { template, logo_url: template.show_logo ? logo : null, company_logo_url: companyLogo, brand: b ? { id: b.id, name: b.name } : null };
}
