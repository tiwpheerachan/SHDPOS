// =====================================================================
// "หน้าเดียวกัน" สำหรับแถบใครกำลังดูหน้านี้ — path + พารามิเตอร์ที่ระบุเอกสาร (เช่น ?doc= ?person=)
//   ใช้ทั้งฝั่งเซิร์ฟเวอร์ (/api/admin/presence) และหน้าเว็บ ให้ตรงกันเสมอ
//   พารามิเตอร์อื่น (ตัวกรอง แท็บ ช่วงวันที่) ไม่นับ — ดูหน้าเดียวกันแม้กรองต่างกัน
// =====================================================================
export const PRESENCE_KEY_PARAMS = ["doc", "person", "id", "sheet", "order", "customer", "sku", "no", "ref"] as const;

export function presenceKey(path: string): string {
  const [rawPath, qs = ""] = String(path || "/").split("#")[0].split("?");
  const p = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath || "/";
  const sp = new URLSearchParams(qs);
  const parts: string[] = [];
  for (const k of PRESENCE_KEY_PARAMS) { const v = sp.get(k); if (v) parts.push(`${k}=${v}`); }
  return parts.length ? `${p}?${parts.join("&")}` : p;
}

/** pathname ของ key (ใช้ค้นแบบขึ้นต้นด้วยในฐานข้อมูล) */
export const presencePathname = (key: string) => key.split("?")[0];
