// ชนิดข้อมูลแชท ใช้ร่วมหน้าเว็บ/เซิร์ฟเวอร์ (ไม่มีอีเมล — คนอ้างด้วย pid ที่เซิร์ฟเวอร์สร้าง)
import { type ReqKind } from "@/lib/chat-requests";
export type ChatAtt =
  | { t: "file"; id: string; name: string; mime: string; size: number; w?: number; h?: number; thumb?: boolean }
  | { t: "table"; id: string; name: string; from: string; cols: string[]; rows: number; preview: (string | number | null)[][] }
  | { t: "sheet"; id: string; title: string }
  | { t: "link"; href: string; label: string }
  /** คำขออนุมัติ: เก็บแค่เลขที่ — รายละเอียด/สถานะอ่านสดตามสิทธิ์คนดู */
  | { t: "req"; kind: ReqKind; id: string; no: string }
  /** สติกเกอร์ */
  | { t: "stk"; id: string }
  /** ส่งต่อมาจากใคร/เมื่อไร */
  | { t: "fwd"; name: string; at: string }
  | { t: "sys"; e: "create" | "add" | "remove" | "leave" | "rename"; names?: string[]; title?: string }
  /** เปลี่ยนการตั้งค่ากลุ่ม (0190) · แยกชนิดจาก sys เพื่อให้หน้าเว็บรุ่นก่อนแสดงเป็นข้อความกลาง */
  | { t: "grp"; e: "photo" | "about" | "admin" | "unadmin" | "rules"; names?: string[] };
/** กลุ่ม: หน้าตา + กติกา · photo = รหัสรุ่นของรูป (เปลี่ยนเมื่อเปลี่ยนรูป) */
export type WhoCan = "all" | "admin";
export type GroupLook = { photo: string | null; emoji: string | null; color: string | null };
export type GroupInfo = GroupLook & { about: string; edit: WhoCan; add: WhoCan; post: WhoCan };
export const GROUP_COLORS = ["#6a4ce2", "#1b64be", "#0e7f86", "#2f7d43", "#b0700b", "#c2452d", "#b8327a", "#4a5568"], GROUP_ABOUT_MAX = 500, GROUP_PHOTO_MAX = 300_000;
/** สิ่งแนบที่หน้าเว็บส่งขึ้นไป — เซิร์ฟเวอร์เติมรายละเอียดเองจากฐานข้อมูล */
export type ChatAttIn = { t: "file" | "table" | "sheet" | "stk"; id: string } | { t: "link"; href: string; label: string } | { t: "req"; kind: ReqKind; id: string };
export type ChatMsg = { id: number; rev: number; cid: string; kind: "user" | "system"; me: boolean; from: string; name: string; body: string; reply: { id: number; name: string; body: string } | null; att: ChatAtt[]; at: string; edited: boolean; deleted: boolean;
  /** รีแอ็กชัน · me = ฉันกดด้วย */ re?: { e: string; n: number; me: boolean; who: string[] }[]; /** ชื่อคนปักหมุดข้อความ */ pin?: string; /** ฉันบันทึกไว้ */ saved?: boolean };
export type ChatPerson = { pid: string; name: string; avatar: string | null; title: string | null; branch: string; online?: boolean };
/** การ์ดโปรไฟล์ · live = ตำแหน่ง/แผนก/หัวหน้ามาจาก Feishu สด ๆ · boss.pid = null คือหัวหน้าไม่ได้อยู่ในแอป */
export type ChatProfile = ChatPerson & { me: boolean; active: boolean; live: boolean; en: string | null; role: string | null; departments: string[]; company: string | null; city: string | null; home: { name: string; code: string | null; province: string | null } | null; care: string[]; brands: string[];
  boss: (Omit<ChatPerson, "pid"> & { pid: string | null; chart: boolean }) | null; team: ChatPerson[]; groups: { id: string; title: string }[]; /** เฉพาะผู้จัดการพนักงาน หรือของตัวเอง */ email: string | null; /** เจ้าตัวกรอกเอง */ phone: string | null; /** การ์ดของตัวเองที่แก้ได้ · own = ใช้รูปที่อัปโหลดเอง */ mine: { nick: string; full: string; own: boolean } | null; seen?: string | null };
export const NICK_MAX = 40;
/** สติกเกอร์: รหัส = ชื่อไฟล์ · ต่อคนเก็บได้ STICKER_MAX ตัว */
export const STICKER_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(png|webp|gif)$/, STICKER_MAX = 60, STICKER_SIZE = 1024 * 1024;
export type ChatMember = ChatPerson & { role: "owner" | "member"; read: number };
export type ChatThread = { id: string; kind: "dm" | "group"; title: string; avatar: string | null; mine: boolean; muted: boolean; /** ปักหมุดไว้บนสุด (สูงสุด 5) */ pinned: boolean; /** ฉันกด "ยังไม่อ่าน" ไว้เอง */ marked: boolean; rev: number; at: string; unread: number; read: number; last: { body: string; name: string; me: boolean; deleted: boolean; system: boolean; att: string | null } | null; members: ChatMember[]; /** เฉพาะห้องกลุ่ม */ info: GroupInfo | null };
/** ข้อความที่ยังไม่อ่าน (ใช้แจ้งเตือน) */
export type ChatNews = { id: number; thread: string; kind: "dm" | "group"; title: string | null; name: string; body: string; att: string | null; at: string };
/** ค้างอยู่เท่าไร: n = ข้อความ · rooms = ห้อง · marks = ห้องที่กดค้างไว้เอง · last = ข้อความล่าสุดที่รู้จัก */
export type ChatInbox = { n: number; rooms: number; marks: number; last: number; news: ChatNews[] };
export type ChatTable = { cols: string[]; rows: (string | number | null)[][]; from: string };

export const CHAT_BODY_MAX = 4000, CHAT_FILE_MAX = 20 * 1024 * 1024, CHAT_ATT_MAX = 10;
export const CHAT_PIN_MAX = 5, CHAT_FWD_MAX = 5, REACTIONS = ["👍", "❤️", "😂", "🎉", "🙏", "✅", "👀", "😢"];
/** คลังของห้อง/ทุกห้อง */
export const LIB_KINDS = ["image", "file", "data", "link", "req"] as const;
export type LibKind = (typeof LIB_KINDS)[number];
export type LibItem = { msg: number; thread: string; name: string; me: boolean; at: string; a: ChatAtt };
export const TABLE_ROWS_MAX = 2000, TABLE_COLS_MAX = 40;
/** นามสกุลที่รับ → ชนิดไฟล์ (ไม่รับไฟล์รันได้/HTML/SVG) */
export const CHAT_EXT: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", heic: "image/heic", heif: "image/heif", pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel", csv: "text/csv", tsv: "text/tab-separated-values", txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", doc: "application/msword", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ppt: "application/vnd.ms-powerpoint", zip: "application/zip", mp4: "video/mp4", mov: "video/quicktime", mp3: "audio/mpeg", m4a: "audio/mp4",
};
export const extOf = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "").toLowerCase();

/** ลิงก์หน้าในแอปเท่านั้น (กันลิงก์หลอกไปเว็บอื่น) */
export function cleanAppHref(x: unknown): string | null {
  const s = String(x ?? "").slice(0, 500);
  return /^\/(admin|pos)(\/|\?|$)/.test(s) && !/[\s\\<>"]/.test(s) && !s.includes("//") ? s : null;
}
/** ตารางจากชีต: ตรวจรูปแบบ + จำกัดขนาด (โยนข้อความเมื่อผิด) */
export function cleanTable(cols: unknown, rows: unknown): { cols: string[]; rows: (string | number | null)[][] } {
  if (!Array.isArray(cols) || !cols.length) throw new Error("เลือกอย่างน้อย 1 คอลัมน์");
  if (cols.length > TABLE_COLS_MAX) throw new Error(`ส่งได้ไม่เกิน ${TABLE_COLS_MAX} คอลัมน์`);
  if (!Array.isArray(rows) || !rows.length) throw new Error("ไม่มีแถวข้อมูลให้ส่ง");
  if (rows.length > TABLE_ROWS_MAX) throw new Error(`ส่งได้ไม่เกิน ${TABLE_ROWS_MAX.toLocaleString()} แถว`);
  const n = cols.length;
  return {
    cols: cols.map((c, i) => String(c ?? "").trim().slice(0, 120) || `คอลัมน์ ${i + 1}`),
    rows: rows.map((r) => { const a = Array.isArray(r) ? r : []; return Array.from({ length: n }, (_, i) => { const v = a[i]; return typeof v === "number" && Number.isFinite(v) ? v : v === null || v === undefined || v === "" ? null : String(v).slice(0, 500); }); }),
  };
}
