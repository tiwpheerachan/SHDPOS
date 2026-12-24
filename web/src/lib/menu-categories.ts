// เมนูหมวดหน้าขายจาก MDM: ปุ่มหลัก = L2 · ตัวกรองย่อย = L3 · ไม่มีหมวด = กลุ่ม "ยังไม่จัดหมวด" (ไม่ซ่อนสินค้า)
export type MenuCat = { id: string; parent_id: string | null; level: number; name: string | null; name_th: string | null; name_en: string | null; name_zh: string | null; parent_name: string | null };
export type MenuItem = { id: string; label: string; n: number };
export const NO_CAT = "none";
type P = { menu_l2?: string | null; menu_l3?: string | null };

const labelOf = (c: MenuCat | undefined, id: string, pick: (c: MenuCat) => string | null) => (c && (pick(c) || c.name)) || `#${id}`;
/** นับจากสินค้าที่เห็นจริง · มากไปน้อย · "ยังไม่จัดหมวด" อยู่ท้ายสุด · ชื่อซ้ำกันต่อท้ายด้วยหมวดแม่ */
export function menuOf(products: P[], cats: Map<string, MenuCat>, level: "menu_l2" | "menu_l3", pick: (c: MenuCat) => string | null, noneLabel: string): MenuItem[] {
  const n = new Map<string, number>();
  for (const p of products) { const k = p[level] || NO_CAT; n.set(k, (n.get(k) ?? 0) + 1); }
  const rows = [...n].filter(([id]) => id !== NO_CAT).map(([id, c]) => ({ id, label: labelOf(cats.get(id), id, pick), n: c }));
  const same = new Map<string, number>(); for (const r of rows) same.set(r.label, (same.get(r.label) ?? 0) + 1);
  for (const r of rows) { const pn = cats.get(r.id)?.parent_name; if ((same.get(r.label) ?? 0) > 1 && pn) r.label += ` (${pn})`; }
  rows.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  const none = n.get(NO_CAT);
  return none ? [...rows, { id: NO_CAT, label: noneLabel, n: none }] : rows;
}
export const inMenu = (p: P, l2: string, l3: string) => (l2 === "all" || (p.menu_l2 || NO_CAT) === l2) && (l3 === "all" || (p.menu_l3 || NO_CAT) === l3);

const KEY = "shd:menu-cats:v1";
export function cachedMenuCats(): MenuCat[] { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; } }
/** ชื่อหมวดล่าสุด · ออฟไลน์/ล้มเหลวใช้ที่จำไว้ */
export async function loadMenuCats(): Promise<MenuCat[]> {
  try {
    const r = await fetch("/api/pos/menu-categories", { cache: "no-store" });
    const j = await r.json();
    if (!r.ok || !j.ready) return cachedMenuCats();
    try { localStorage.setItem(KEY, JSON.stringify(j.categories)); } catch { /* พื้นที่เต็ม */ }
    return j.categories as MenuCat[];
  } catch { return cachedMenuCats(); }
}
