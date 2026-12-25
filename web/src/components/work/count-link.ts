// ลิงก์รอบนับสต๊อกแบบเดิม (?view=counts…) → อยู่ใน "งานสาขา" แล้ว (?view=jobs&sub=counts|plans&cv=…)
//   ลิงก์ในแจ้งเตือน เอกสาร และที่เคยแชร์ไว้จึงยังเปิดเจอรอบเดิม · คืน null = ไม่ใช่ลิงก์แบบเดิม
export type CountView = "list" | "calendar" | "days" | "review";
export const COUNT_VIEWS: CountView[] = ["list", "calendar", "days", "review"];

/** ค่าใน URL ตอนนี้ — useSearchParams ไม่รู้เมื่อเราเขียน URL เองด้วย replaceState จึงอ่านจากแถบที่อยู่จริง */
export const urlParam = (k: string): string | null => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get(k));

export function fromOldCountLink(search: string, admin: boolean): string | null {
  const p = new URLSearchParams(search);
  if (p.get("view") !== "counts") return null;
  const sub = p.get("sub");
  p.set("view", "jobs");
  p.delete("sub");
  if (!admin) return p.toString();
  p.set("sub", sub === "plans" ? "plans" : "counts");
  if (sub === "days" || sub === "review") p.set("cv", sub);
  else if (p.get("day")) p.set("cv", "calendar");
  return p.toString();
}
