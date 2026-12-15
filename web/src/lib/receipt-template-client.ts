// =====================================================================
// แม่แบบใบเสร็จฝั่งหน้าร้าน — โหลดจาก /api/pos/receipt-template ต่อสาขา แล้วจำไว้ (หน่วยความจำ + localStorage)
//   buildReceipt() อ่านจากที่จำไว้เมื่อผู้เรียกไม่ได้ส่งแม่แบบมา → พิมพ์ซ้ำจากหน้าอื่น/ตอนออฟไลน์ ได้หน้าตาเดียวกัน
// =====================================================================
import { mergeReceipt, sanitizeReceipt, type ReceiptTemplate } from "./receipt-template";

export type BranchReceipt = { template: ReceiptTemplate; logo_url: string | null; company_logo_url?: string | null; brand: { id: string; name: string } | null };
const KEY = "shd.receipt-template.v1:";
const mem = new Map<string, BranchReceipt>();

function fromStore(branchId: string): BranchReceipt | null {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY + branchId) : null;
    if (!raw) return null;
    const j = JSON.parse(raw) as BranchReceipt;
    return { ...j, template: mergeReceipt(null, sanitizeReceipt(j.template)) };
  } catch { return null; }
}

/** แม่แบบที่จำไว้ของสาขา (ไม่ยิงเน็ต) — ไม่มี = null (ใช้หน้าตาเดิม) */
export function cachedReceiptTemplate(branchId?: string | null): ReceiptTemplate | null {
  return cachedBranchReceipt(branchId)?.template ?? null;
}
export function cachedBranchReceipt(branchId?: string | null): BranchReceipt | null {
  if (!branchId) return null;
  const m = mem.get(branchId);
  if (m) return m;
  const s = fromStore(branchId);
  if (s) mem.set(branchId, s);
  return s;
}

/** โหลดแม่แบบล่าสุดของสาขา (ล้มเหลว/ออฟไลน์ = คืนที่จำไว้) */
export async function loadBranchReceipt(branchId: string): Promise<BranchReceipt | null> {
  try {
    const r = await fetch(`/api/pos/receipt-template?branch=${encodeURIComponent(branchId)}`, { cache: "no-store" });
    if (!r.ok) return cachedBranchReceipt(branchId);
    const j = (await r.json()) as BranchReceipt;
    const v: BranchReceipt = { template: mergeReceipt(null, sanitizeReceipt(j.template)), logo_url: j.logo_url ?? null, company_logo_url: j.company_logo_url ?? null, brand: j.brand ?? null };
    mem.set(branchId, v);
    try { localStorage.setItem(KEY + branchId, JSON.stringify(v)); } catch { /* โหมดส่วนตัว/เต็ม — ใช้หน่วยความจำ */ }
    return v;
  } catch { return cachedBranchReceipt(branchId); }
}
