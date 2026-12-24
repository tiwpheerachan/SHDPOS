// ใครกรอก/ใครดูแบบฟอร์มได้ (0183) — ใช้ร่วมหน้าเว็บและเซิร์ฟเวอร์ · จำกัดเพิ่มจากสิทธิ์และสาขาที่มีอยู่แล้ว ไม่เคยเปิดเกินสิทธิ์
export type AccessList = { roles: string[]; people: string[] };
/** ส่งผลให้ใครเมื่อกรอกเสร็จ (แจ้งเตือนในแอป) · assigner = คนที่มอบงานนั้น */
export type SendTo = { people: string[]; assigner: boolean };
export type FormAccess = { fill: AccessList; view: AccessList; send: SendTo };
export const FORM_ROLES = ["staff", "supervisor", "manager", "brand_admin", "hq", "auditor", "owner"] as const;
export type FormViewer = { id: string | null; role: string; /** ผู้ดูแลสูงสุด หรือคนที่แก้แม่แบบนี้ได้ */ manages: boolean };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = (v: unknown): AccessList => {
  const o = (v ?? {}) as { roles?: unknown; people?: unknown }, arr = (x: unknown) => (Array.isArray(x) ? [...new Set(x.map(String))] : []);
  return { roles: arr(o.roles).filter((r) => (FORM_ROLES as readonly string[]).includes(r)), people: arr(o.people).filter((p) => UUID.test(p)).slice(0, 300) };
};
export const cleanAccess = (v: unknown): FormAccess => { const o = (v ?? {}) as { fill?: unknown; view?: unknown; send?: { assigner?: unknown } }; return { fill: list(o.fill), view: list(o.view), send: { people: list(o.send).people, assigner: !!o.send?.assigner } }; };
export const isOpen = (l: AccessList) => !l.roles.length && !l.people.length;
const inList = (l: AccessList, w: FormViewer) => l.roles.includes(w.role) || (!!w.id && l.people.includes(w.id));
/** กรอกได้: ไม่ได้จำกัด หรืออยู่ในรายชื่อ */
export const mayFill = (a: FormAccess, w: FormViewer) => isOpen(a.fill) || inList(a.fill, w) || w.manages;
/** ดูผลของทุกคนได้ · คนกรอกที่ไม่อยู่ในรายชื่อคนดู ยังเห็นเฉพาะผลที่ตัวเองส่ง */
export const mayView = (a: FormAccess, w: FormViewer) => isOpen(a.view) || inList(a.view, w) || (!!w.id && a.send.people.includes(w.id)) || w.manages;
