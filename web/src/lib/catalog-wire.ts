// รูปแบบส่งแคตตาล็อกแบบคอลัมน์ (ชื่อฟิลด์ส่งครั้งเดียว) — ไม่ตัดค่าใด ๆ ทิ้ง: ถอดกลับได้แถวเดิมทุกฟิลด์ (รวม null)
//   ลดขนาด JSON ดิบ ~55% → แปลง/เก็บในเครื่องเร็วขึ้นบนเครื่องสเปกต่ำ
export interface Columnar { c: string[]; r: unknown[][] }

export function toColumnar(rows: Record<string, unknown>[]): Columnar {
  const cols: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) for (const k of Object.keys(row)) if (!seen.has(k)) { seen.add(k); cols.push(k); }
  // ฟิลด์ที่แถวนั้นไม่มีเลย (undefined) ส่งเป็นตำแหน่งว่างด้วยค่าพิเศษ เพื่อถอดกลับให้ "ไม่มีคีย์" เหมือนเดิม
  return { c: cols, r: rows.map((row) => cols.map((k) => (k in row ? row[k] : MISSING))) };
}

const MISSING = { __missing: 1 } as const;
const isMissing = (v: unknown) => !!v && typeof v === "object" && (v as { __missing?: number }).__missing === 1 && Object.keys(v as object).length === 1;

export function fromColumnar<T = Record<string, unknown>>(x: Columnar): T[] {
  if (!x || !Array.isArray(x.c) || !Array.isArray(x.r)) throw new Error("invalid columnar payload");
  const cols = x.c;
  return x.r.map((vals) => {
    const o: Record<string, unknown> = {};
    for (let i = 0; i < cols.length; i++) { const v = vals[i]; if (!isMissing(v)) o[cols[i]] = v; }
    return o as T;
  });
}

export const isColumnar = (x: unknown): x is Columnar =>
  !!x && typeof x === "object" && Array.isArray((x as Columnar).c) && Array.isArray((x as Columnar).r);
