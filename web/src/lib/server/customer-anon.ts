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

/** สิทธิ์รายคอลัมน์หน้าลูกค้า (lib/field-access: phone/email/tax/birth/spend/points) — ตัดค่าออกทุกระดับก่อนส่ง */
const PERSON_LISTS = new Set(["rows", "customers", "people", "top", "at_risk", "winback", "nudge2", "corp_top", "orders"]);
export function stripCustomerFields<T>(v: T, hidden: string[]): T {
  if (!hidden.length) return v;
  const H = new Set(hidden);
  const keys: Record<string, string> = { phone: "phone", customer_phone: "phone", email: "email", tax_id: "tax", address: "tax", tax_address: "tax", billing_address: "tax", birth_date: "birth",
    points: "points", store_credit: "points", balance_points: "points", balance_credit: "points", points_delta: "points", credit_delta: "points" };
  const walk = (x: unknown, inPerson: boolean, depth: number): void => {
    if (!x || typeof x !== "object" || depth > 8) return;
    if (Array.isArray(x)) { for (const y of x) walk(y, inPerson, depth + 1); return; }
    const o = x as Record<string, unknown>;
    for (const [k, val] of Object.entries(o)) {
      const f = keys[k];
      if (f && H.has(f)) { o[k] = null; continue; }
      if (H.has("spend") && inPerson && (k === "spend" || k === "grand_total" || k === "line_total" || k === "unit_price" || k === "avg_spend")) { o[k] = null; continue; }
      walk(val, inPerson || PERSON_LISTS.has(k), depth + 1);
    }
  };
  walk(v, false, 0);
  // โปรไฟล์คนเดียว: สรุปยอดของคนนั้น
  const r = v as Record<string, unknown>;
  if (H.has("spend") && r && typeof r === "object") {
    if (r.stat && typeof r.stat === "object") Object.assign(r.stat as object, { spend: null, avg: null });
    for (const k of ["byBrand", "byBranch"]) if (Array.isArray(r[k])) for (const g of r[k] as Record<string, unknown>[]) g.spend = null;
  }
  return v;
}
