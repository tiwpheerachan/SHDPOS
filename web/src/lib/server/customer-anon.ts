// ตัดข้อมูลส่วนตัวลูกค้าออกจากข้อมูลที่ส่งออกลิงก์สาธารณะ (หน้าลูกค้า: ภาพรวม/วิเคราะห์ CRM/เจาะข้อมูล)
//   รายชื่อลูกค้า (top/at_risk/winback/nudge2/corp_top/people) → "ลูกค้าอันดับ N" ไม่มี id/เบอร์/อีเมล · คีย์ phone/email ทุกระดับ → null
const LISTS = new Set(["top", "at_risk", "winback", "nudge2", "corp_top", "people"]);
export function anonCustomers<T>(v: T, depth = 0): T {
  if (!v || typeof v !== "object" || depth > 6) return v;
  if (Array.isArray(v)) { for (const x of v) anonCustomers(x, depth + 1); return v; }
  const o = v as Record<string, unknown>;
  for (const [k, x] of Object.entries(o)) {
    if (k === "phone" || k === "email" || k === "customer_phone" || k === "customer_name") o[k] = null;
    else if (LISTS.has(k) && Array.isArray(x)) {
      x.forEach((p, i) => { if (p && typeof p === "object") Object.assign(p as Record<string, unknown>, { id: null, name: `ลูกค้าอันดับ ${i + 1}`, phone: null, email: null }); });
    } else if (x && typeof x === "object") anonCustomers(x, depth + 1);
  }
  return v;
}
