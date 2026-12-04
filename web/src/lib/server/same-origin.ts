// ตรวจว่าคำขอมาจากหน้าเว็บของเราเอง (กันเว็บอื่นยิงคำขอแทนผู้ใช้ — CSRF)
//   หลัง proxy (Render) req.nextUrl.host = โดเมนภายใน ไม่ใช่โดเมนจริง → ต้องเทียบกับ x-forwarded-host / host ด้วย
//   (เดิมเทียบแค่ nextUrl.host → บนเว็บจริงปฏิเสธทุกคำขอ "origin": แชร์ลิงก์/คืนสินค้า/ตั้งราคา/ค่าคอม/EDC ฯลฯ)
//   เบราว์เซอร์ข้ามเว็บตั้ง Origin/Host/x-forwarded-host ปลอมไม่ได้ จึงยังกันได้เหมือนเดิม
import type { NextRequest } from "next/server";

export function requestHosts(req: NextRequest): Set<string> {
  const fwd = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  return new Set([fwd, req.headers.get("host"), req.nextUrl.host].filter((h): h is string => !!h).map((h) => h.toLowerCase()));
}

/** true = มาจากโดเมนเดียวกัน · ไม่มี Origin = ผ่าน (คำขอจากเซิร์ฟเวอร์/สคริปต์) เว้นแต่ required */
export function isSameOrigin(req: NextRequest, opts: { required?: boolean } = {}): boolean {
  const o = req.headers.get("origin");
  if (!o) return !opts.required;
  try { return requestHosts(req).has(new URL(o).host.toLowerCase()); } catch { return false; }
}
