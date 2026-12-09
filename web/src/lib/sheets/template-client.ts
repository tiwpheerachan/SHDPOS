"use client";
// =====================================================================
// เปิดข้อมูลจากหน้าระบบเป็น "ชีตแม่แบบ" (หัวตาราง/คอลัมน์ล็อก · ตรวจค่า · นำไปใช้ผ่านเส้นทางเดิม)
//   await openTemplateSheet("price", rows, { title, source, navigate })
//     rows = [{ sku, name, new_list, ... }] ตามคีย์คอลัมน์ของแม่แบบ (lib/sheets/templates)
//   สร้างไฟล์ (POST /api/admin/sheets) → ผูกแม่แบบ (POST /api/admin/sheets/ops bind_template) → ไปหน้าแก้
// =====================================================================
import { templateById, templateSheetWithRows } from "./templates";

export async function openTemplateSheet(templateId: string, rows: Record<string, unknown>[], o: { title: string; source?: string; lang?: "th" | "en" | "zh"; navigate?: (href: string) => void }): Promise<string> {
  const t = templateById(templateId);
  if (!t) throw new Error("ไม่พบแม่แบบ");
  const sh = templateSheetWithRows(t, rows, o.lang ?? "th").sheet;
  const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", title: o.title.slice(0, 200), source: o.source ?? (typeof window !== "undefined" ? window.location.pathname : null), data: { sheets: [sh] } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `สร้างไฟล์ไม่สำเร็จ (${r.status})`);
  const b = await fetch("/api/admin/sheets/ops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bind_template", id: j.id, template: { id: t.id, sheet: sh.name, v: t.version } }) });
  if (!b.ok) { const e = await b.json().catch(() => ({})); throw new Error(e.error || "ผูกแม่แบบไม่สำเร็จ"); }
  const href = `/admin/sheets/${j.id}`;
  if (o.navigate) o.navigate(href); else if (typeof window !== "undefined") window.location.href = href;
  return j.id as string;
}

/** สร้างชีตจากแม่แบบโดยให้เซิร์ฟเวอร์เติมข้อมูลตั้งต้นเอง (ตรวจสิทธิ์ + สิทธิ์รายแบรนด์ที่เซิร์ฟเวอร์ — ข้อมูลอ่อนไหว เช่น ต้นทุน ไม่ผ่านเบราว์เซอร์ก่อนสร้าง)
 *   prefill: { mode: "blank" } | { mode: "current", scope: "stocked"|"all" } | { mode: "count_run", run_id } | { mode: "campaign", campaign_id } | { mode: "filter", brand_id?, status?, q? } */
export async function createFromTemplate(templateId: string, prefill: Record<string, unknown>, o: { title?: string; source?: string; lang?: "th" | "en" | "zh"; navigate?: (href: string) => void }): Promise<{ id: string; rows: number; truncated: boolean }> {
  const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create_from_template", template: templateId, prefill, title: o.title, lang: o.lang ?? "th", source: o.source ?? (typeof window !== "undefined" ? window.location.pathname : null) }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `สร้างไฟล์ไม่สำเร็จ (${r.status})`);
  const href = `/admin/sheets/${j.id}`;
  if (o.navigate) o.navigate(href); else if (typeof window !== "undefined") window.location.href = href;
  return { id: j.id, rows: j.rows ?? 0, truncated: !!j.truncated };
}
