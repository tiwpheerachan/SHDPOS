"use client";
// =====================================================================
// เปิดข้อมูลจากหน้าระบบเป็น "ชีตแม่แบบ" (หัวตาราง/คอลัมน์ล็อก · ตรวจค่า · นำไปใช้ผ่านเส้นทางเดิม)
//   await openTemplateSheet("price", rows, { title, source, navigate })
//     rows = [{ sku, name, new_list, ... }] ตามคีย์คอลัมน์ของแม่แบบ (lib/sheets/templates)
//   สร้างไฟล์ (POST /api/admin/sheets) → ผูกแม่แบบ (POST /api/admin/sheets/ops bind_template) → ไปหน้าแก้
// =====================================================================
import { addr, type Cell } from "./model";
import { templateById, templateSheet } from "./templates";

export async function openTemplateSheet(templateId: string, rows: Record<string, unknown>[], o: { title: string; source?: string; lang?: "th" | "en" | "zh"; navigate?: (href: string) => void }): Promise<string> {
  const t = templateById(templateId);
  if (!t) throw new Error("ไม่พบแม่แบบ");
  const sh = templateSheet(t, undefined, o.lang ?? "th");
  const max = Math.min(rows.length, t.maxRows, Math.floor(45_000 / t.columns.length));
  for (let i = 0; i < max; i++) t.columns.forEach((c, ci) => {
    const v = rows[i][c.key];
    if (v == null || v === "") return;
    const cell: Cell = { v: typeof v === "number" || typeof v === "boolean" ? v : String(v), ...(c.info ? { st: { fc: "#6b7280" } } : {}) };
    sh.cells[addr(t.headerRow + 1 + i, ci)] = cell;
  });
  sh.rows = Math.max(200, max + 50);
  const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", title: o.title.slice(0, 200), source: o.source ?? (typeof window !== "undefined" ? window.location.pathname : null), data: { sheets: [sh] } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `สร้างไฟล์ไม่สำเร็จ (${r.status})`);
  const b = await fetch("/api/admin/sheets/ops", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bind_template", id: j.id, template: { id: t.id, sheet: sh.name } }) });
  if (!b.ok) { const e = await b.json().catch(() => ({})); throw new Error(e.error || "ผูกแม่แบบไม่สำเร็จ"); }
  const href = `/admin/sheets/${j.id}`;
  if (o.navigate) o.navigate(href); else if (typeof window !== "undefined") window.location.href = href;
  return j.id as string;
}
