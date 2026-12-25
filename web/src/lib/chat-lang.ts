// ดูภาษาของข้อความในเครื่อง (ไม่เรียก AI) — ใช้ตัดสินว่าต้องแปลไหม
export type Lang = "th" | "en" | "zh";
export const LANGS: Lang[] = ["th", "en", "zh"];
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);
export const TRANSLATE_MAX = 2000;
const URLS = /https?:\/\/\S+|\S+@\S+\.\S+/g;
/** null = ไม่มีอะไรให้แปล (ตัวเลข รหัสสินค้า ลิงก์ อีโมจิ คำสั้น ๆ) */
export function langOf(text: string): Lang | null {
  const s = text.replace(URLS, " ").replace(/[A-Za-z0-9_./#-]*\d[A-Za-z0-9_./#-]*/g, " ");
  const th = s.match(/[\u0e01-\u0e5b]/g)?.length ?? 0, zh = s.match(/[\u3400-\u9fff]/g)?.length ?? 0, en = s.match(/[A-Za-z]/g)?.length ?? 0;
  // อักษรจีน 1 ตัวมีเนื้อความเท่าหลายตัวอักษร · ข้อความไทยมักปนชื่อสินค้าอังกฤษ
  if (th >= 2 && th >= zh * 3 && th * 4 >= en) return "th";
  if (zh >= 1 && zh * 8 >= en) return "zh";
  return en >= 4 ? "en" : null;
}
/** ตัวเลขในต้นฉบับหายหรือเปลี่ยนในคำแปล (ราคา จำนวน เลขบิล) → เตือนให้เทียบต้นฉบับ */
export function numbersDiffer(a: string, b: string): boolean {
  const f = (s: string) => (s.normalize("NFKC").replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50)).replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).sort().join();
  return f(a) !== f(b);
}
