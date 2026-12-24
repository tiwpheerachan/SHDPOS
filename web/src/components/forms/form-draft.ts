// ร่างแบบฟอร์มในหน้าสร้าง/แก้ (แยกไฟล์เพื่อไม่ให้หน้ารวมโหลดตัวแก้ฟอร์มทั้งตัว)
import type { FormField, FormLayout, FormStyle, FormTpl, PublicOpts, Visibility } from "@/lib/forms";
import { cleanAccess, type FormAccess } from "@/lib/form-access";

export type Draft = { id: string | null; version: number; brand_id: string; name: string; description: string; pass_pct: number; fields: FormField[]; layout: FormLayout; access: FormAccess; visibility: Visibility; cover: string | null; public_opts: PublicOpts; public_token: string | null; mine: boolean; /** หน้าตาฟอร์ม (0186) */ style: FormStyle; /** ใช้ฟอร์มนี้เป็นเทมเพลต */ from: { id: string; name: string } | null };
export type BuilderTab = "cells" | "questions" | "responses" | "people" | "settings";
export const blankDraft = (brand: string): Draft => ({ id: null, version: 0, brand_id: brand, name: "", description: "", pass_pct: 80, fields: [], layout: "standard", access: cleanAccess(null), visibility: "team", cover: null, public_opts: {}, public_token: null, mine: true, style: "form", from: null });
/** copy = ใช้เป็นเทมเพลต: คำถาม สูตร และหน้าตามาครบ · ค่ารายสาขาและคนรับผลเป็นของฟอร์มเดิม ต้องตั้งเอง */
export const toDraft = (f: FormTpl, copy = false): Draft => ({ id: copy ? null : f.id, version: f.version, brand_id: f.brand_id ?? "", name: copy ? `${f.name} 2`.slice(0, 120) : f.name, description: f.description, pass_pct: f.pass_pct, layout: f.layout ?? "standard", access: copy ? { ...cleanAccess(f.access), send: cleanAccess(null).send } : cleanAccess(f.access), fields: f.fields.map((x) => (copy ? { ...x, values: undefined } : { ...x })), style: f.style ?? "form", from: copy ? { id: f.id, name: f.name } : null,
  visibility: copy && f.visibility === "public" ? "team" : f.visibility ?? "team", cover: f.cover ?? null, public_opts: { ...(f.public_opts ?? {}) }, public_token: copy ? null : f.public_token ?? null, mine: copy || f.mine });
/** ตัวฟอร์มที่ส่งให้เซิร์ฟเวอร์ */
export const formBody = (d: Draft, fields: FormField[]) => ({ id: d.id, version: d.version, brand_id: d.brand_id || null, name: d.name, description: d.description, pass_pct: d.pass_pct, fields, layout: d.layout, access: d.access, visibility: d.visibility, cover: d.cover, public_opts: d.public_opts, style: d.style, ...(d.id || !d.from ? {} : { from: d.from.id }) });
