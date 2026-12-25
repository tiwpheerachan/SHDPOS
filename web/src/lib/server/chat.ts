// แชทในแอป — ตัวตน/สิทธิ์/แปลงข้อมูล (ใช้ที่ /api/chat และ /api/chat/files) · ฐานข้อมูล 0179
//   คนในแชทอ้างด้วย pid (HMAC ของคีย์คน) — หน้าเว็บไม่เห็นอีเมลเพื่อนร่วมงาน
import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SSO_COOKIE, readSession } from "@/lib/sso/session-cookie";
import { resolveAuthz } from "@/lib/sso/grants";
import { hasPerm } from "@/lib/sso/guard";
import { listPeople, personOf } from "@/lib/server/guide";
import { PosError } from "@/lib/server/pos-context";
import type { ChatAtt, ChatMsg, ChatPerson } from "@/lib/chat-types";

export const CHAT_BUCKET = "chat-files";
export type ChatCtx = { key: string; pid: string; name: string; actor: string | null; can: { shareSheet: boolean; useSheet: boolean; presence: boolean; requests: boolean; /** ดูการ์ดโปรไฟล์ */ profile: boolean; /** เห็นอีเมลเพื่อนร่วมงาน */ contact: boolean; /** สร้าง/ตั้งค่ากลุ่ม */ group: boolean; /** แก้โปรไฟล์ตัวเอง */ edit: boolean; /** สติกเกอร์ */ sticker: boolean; /** แปลภาษา */ translate: boolean } };

export const pidOf = (key: string) => crypto.createHmac("sha256", process.env.SSO_SESSION_SECRET ?? "").update(`chat:${key}`).digest("hex").slice(0, 20);

// หน้าเว็บถามถี่ (ทุก 3–20 วินาที) → จำผลตรวจสิทธิ์ 30 วินาทีต่อคุกกี้ · ถอนสิทธิ์มีผลภายใน 30 วินาที
const seen = new Map<string, { until: number; ctx: ChatCtx }>();
export async function chatCtx(req: NextRequest): Promise<ChatCtx> {
  const raw = req.cookies.get(SSO_COOKIE)?.value, profile = readSession(raw);
  if (!profile || !raw) throw new PosError("กรุณาเข้าสู่ระบบ", 401);
  const k = crypto.createHash("sha256").update(raw).digest("hex"), hit = seen.get(k);
  if (hit && hit.until > Date.now()) return hit.ctx;
  const authz = await resolveAuthz(profile), me = personOf(profile);
  if (!me || !authz.allowed || !hasPerm(profile.email, authz, "chat.use")) { seen.delete(k); throw new PosError("ไม่มีสิทธิ์ใช้แชท", 403); }
  const ctx: ChatCtx = { key: me.key, pid: pidOf(me.key), name: me.name, actor: authz.employee_id ?? null, can: { shareSheet: hasPerm(profile.email, authz, "sheet.use") && hasPerm(profile.email, authz, "sheet.share"), useSheet: hasPerm(profile.email, authz, "sheet.use"), requests: hasPerm(profile.email, authz, "chat.requests"), profile: hasPerm(profile.email, authz, "chat.profile"), group: hasPerm(profile.email, authz, "chat.group"), edit: hasPerm(profile.email, authz, "profile.edit"), sticker: hasPerm(profile.email, authz, "chat.sticker"), translate: hasPerm(profile.email, authz, "chat.translate"), contact: hasPerm(profile.email, authz, "admin.employee_manage"), presence: hasPerm(profile.email, authz, "presence.view") } };
  if (seen.size > 500) seen.clear();
  seen.set(k, { until: Date.now() + 30_000, ctx });
  return ctx;
}

type Person = { key: string; name: string; role?: string; branch: string; active: boolean; avatar: string | null; title: string | null };
let dir: { until: number; p: Promise<Directory> } | null = null;
export type Directory = { byKey: Map<string, Person>; byPid: Map<string, Person> };
export function directory(sb: SupabaseClient): Promise<Directory> {
  if (dir && dir.until > Date.now()) return dir.p;
  const p = listPeople(sb).then((list) => ({ byKey: new Map(list.map((x) => [x.key, x])), byPid: new Map(list.map((x) => [pidOf(x.key), x])) }));
  dir = { until: Date.now() + 60_000, p };
  p.catch(() => { dir = null; });
  return p;
}
/** มีคนเปลี่ยนชื่อ/รูป → อ่านรายชื่อใหม่ในคำขอถัดไป */
export const forgetPeople = () => { dir = null; };
export const personView = (d: Directory, key: string, fallback?: string): ChatPerson => { const p = d.byKey.get(key); return { pid: pidOf(key), name: p?.name ?? fallback ?? "—", avatar: p?.avatar ?? null, title: p?.title ?? null, branch: p?.branch ?? "" }; };

export async function memberOf(sb: SupabaseClient, thread: string, key: string): Promise<{ role: string; last_read_id: number }> {
  const r = await sb.from("chat_members").select("role,last_read_id").eq("thread_id", thread).eq("person_key", key).is("left_at", null).maybeSingle();
  if (r.error) throw Error(r.error.message);
  if (!r.data) throw new PosError("คุณไม่ได้อยู่ในห้องนี้", 403);
  return { role: String(r.data.role), last_read_id: Number(r.data.last_read_id) };
}

// กำลังพิมพ์: อยู่ในหน่วยความจำของเซิร์ฟเวอร์ 7 วินาที ไม่เขียนฐานข้อมูล (หลายเครื่องเซิร์ฟเวอร์ = อาจไม่เห็นข้ามเครื่อง แต่แชทไม่พัง)
const typing = new Map<string, Map<string, number>>();
export function setTyping(thread: string, pid: string, on: boolean) {
  const m = typing.get(thread) ?? new Map<string, number>(); if (on) m.set(pid, Date.now() + 7000); else m.delete(pid);
  if (typing.size > 1000) for (const [k, v] of typing) if (![...v.values()].some((t) => t > Date.now())) typing.delete(k);
  if (m.size) typing.set(thread, m); else typing.delete(thread);
}
export const typingIn = (thread: string, not: string) => [...(typing.get(thread) ?? [])].filter(([p, t]) => p !== not && t > Date.now()).map(([p]) => p);

// ยังไม่ลง 0190 → กลุ่มใช้แบบเดิม (สร้าง/เปลี่ยนชื่อ/เพิ่ม/นำออก) และซ่อนรูป รายละเอียด ผู้ดูแลหลายคน กติกา
let grp = false, grpAt = 0;
export async function grouped(sb: SupabaseClient): Promise<boolean> {
  if (grp || Date.now() - grpAt < 60_000) return grp;
  const r = await sb.from("chat_threads").select("post_by").limit(1);
  if (r.error && !/PGRST204|42703/.test(r.error.code ?? "") && !/does not exist|schema cache/i.test(r.error.message)) throw Error(r.error.message);
  grp = !r.error; grpAt = Date.now(); return grp;
}
/** ห้องกลุ่มที่ฉันแก้ชื่อ/รูป/รายละเอียดได้ */
export async function groupToEdit(sb: SupabaseClient, c: ChatCtx, thread: string): Promise<{ title: string | null; about: string }> {
  const [my, r] = await Promise.all([memberOf(sb, thread, c.key), (await grouped(sb)) ? sb.from("chat_threads").select("kind,title,about,edit_by").eq("id", thread).single() : sb.from("chat_threads").select("kind,title").eq("id", thread).single().then((x) => ({ ...x, data: x.data && { ...x.data, about: "", edit_by: "admin" } }))]);
  if (r.error || !r.data) throw Error(r.error?.message ?? "thread");
  if (r.data.kind !== "group") throw new PosError("ใช้ได้เฉพาะห้องกลุ่ม");
  if (!c.can.group) throw new PosError("ไม่มีสิทธิ์ตั้งค่ากลุ่มแชท", 403);
  if (my.role !== "owner" && r.data.edit_by !== "all") throw new PosError("ทำได้เฉพาะผู้ดูแลกลุ่ม", 403);
  return r.data;
}
/** ข้อความระบบในห้อง (ใครทำอะไร) */
export async function sysNote(sb: SupabaseClient, c: ChatCtx, thread: string, a: Extract<ChatAtt, { t: "sys" | "grp" }>) {
  const r = await sb.rpc("pos_chat_send", { p_thread: thread, p_sender: c.key, p_name: c.name, p_client: crypto.randomUUID(), p_body: "", p_reply: null, p_att: [a], p_kind: "system" });
  if (r.error) throw dbError(r.error.message);
}

export type MsgRow = { id: number; rev: number; client_id: string; kind: "user" | "system"; sender_key: string; sender_name: string; body: string; reply_to: number | null; attachments: ChatAtt[]; created_at: string; edited_at: string | null; deleted_at: string | null; pinned_at?: string | null; pinned_name?: string | null };
export const MSG_COLS = "id,rev,client_id,kind,sender_key,sender_name,body,reply_to,attachments,created_at,edited_at,deleted_at";
export const PIN_COLS = `${MSG_COLS},pinned_at,pinned_name`;
// ฐานข้อมูลยังไม่ลง 0180 → แชทใช้แบบเดิมได้ตามปกติ และซ่อนฟีเจอร์ใหม่ (ถามซ้ำทุก 1 นาทีจนกว่าจะลง)
let org = false, orgAt = 0;
export async function organized(sb: SupabaseClient): Promise<boolean> {
  if (org || Date.now() - orgAt < 60_000) return org;
  const r = await sb.from("chat_reactions").select("message_id").limit(1);
  if (r.error && !/PGRST205|42P01/.test(r.error.code ?? "") && !/does not exist|schema cache/i.test(r.error.message)) throw Error(r.error.message);
  org = !r.error; orgAt = Date.now(); return org;
}
/** ข้อความสำหรับหน้าเว็บ — ยกเลิกแล้ว = ไม่ส่งเนื้อหา/สิ่งแนบออกไป (รวมที่ถูกอ้างถึงในข้อความตอบกลับ) */
export function msgView(m: MsgRow, me: string, replies: Map<number, MsgRow>): ChatMsg {
  const q = m.reply_to ? replies.get(Number(m.reply_to)) : undefined, gone = !!m.deleted_at;
  return { id: Number(m.id), rev: Number(m.rev), cid: m.client_id, kind: m.kind, me: m.sender_key === me, from: pidOf(m.sender_key), name: m.sender_name, body: gone ? "" : m.body,
    reply: q && !gone ? { id: Number(q.id), name: q.sender_name, body: q.deleted_at ? "" : q.body.slice(0, 160) || (q.attachments?.length ? "📎" : "") } : null,
    att: gone ? [] : m.attachments ?? [], at: m.created_at, edited: !!m.edited_at, deleted: gone, ...(m.pinned_at && !gone ? { pin: m.pinned_name ?? "" } : {}) };
}
export async function viewRows(sb: SupabaseClient, thread: string, rows: MsgRow[], me: string): Promise<ChatMsg[]> {
  const have = new Map(rows.map((r) => [Number(r.id), r])), want = [...new Set(rows.map((r) => Number(r.reply_to)).filter((x) => x && !have.has(x)))];
  if (want.length) { const r = await sb.from("chat_messages").select(MSG_COLS).eq("thread_id", thread).in("id", want); for (const x of (r.data ?? []) as unknown as MsgRow[]) have.set(Number(x.id), x); }
  const ids = rows.filter((r) => r.kind === "user" && !r.deleted_at).map((r) => Number(r.id)); if (!ids.length || !(await organized(sb))) return rows.map((r) => msgView(r, me, have));
  const [re, mk, d] = await Promise.all([sb.from("chat_reactions").select("message_id,person_key,emoji").in("message_id", ids).order("created_at", { ascending: true }).limit(5000), sb.from("chat_marks").select("message_id").eq("person_key", me).eq("kind", "save").in("message_id", ids), directory(sb)]);
  if (re.error || mk.error) throw Error((re.error ?? mk.error)!.message);
  const saved = new Set((mk.data ?? []).map((x) => Number(x.message_id))), by = new Map<number, Map<string, string[]>>();
  for (const x of (re.data ?? []) as { message_id: number; person_key: string; emoji: string }[]) { const m = by.get(Number(x.message_id)) ?? new Map<string, string[]>(); m.set(x.emoji, [...(m.get(x.emoji) ?? []), x.person_key]); by.set(Number(x.message_id), m); }
  return rows.map((r) => { const v = msgView(r, me, have), m = by.get(v.id);
    return { ...v, ...(m && !v.deleted ? { re: [...m].map(([e, ks]) => ({ e, n: ks.length, me: ks.includes(me), who: ks.slice(0, 20).map((k) => d.byKey.get(k)?.name ?? "—") })) } : {}), ...(saved.has(v.id) ? { saved: true } : {}) }; });
}
const DB_ERR: Record<string, [string, number]> = { chat_not_member: ["คุณไม่ได้อยู่ในห้องนี้", 403], chat_not_found: ["ไม่พบห้องแชท", 404], chat_not_yours: ["แก้ได้เฉพาะข้อความของตัวเอง", 403], chat_bad_reply: ["ไม่พบข้อความที่ตอบกลับ", 400], chat_pin_limit: ["ปักหมุดห้องได้สูงสุด 5 ห้อง เลิกปักห้องอื่นก่อน", 409], chat_msg_pin_limit: ["ปักหมุดข้อความได้สูงสุด 20 ข้อความต่อห้อง", 409], chat_no_message: ["ไม่พบข้อความนี้", 404], chat_admins_only: ["กลุ่มนี้ให้เฉพาะผู้ดูแลส่งข้อความ", 403], chat_not_admin: ["ทำได้เฉพาะผู้ดูแลกลุ่ม", 403], chat_no_person: ["ไม่พบสมาชิก", 404], chat_last_admin: ["กลุ่มต้องมีผู้ดูแลอย่างน้อย 1 คน ตั้งคนอื่นเป็นผู้ดูแลก่อน", 409], chat_self: ["เลือกคนอื่นเพื่อเริ่มคุย", 400] };
export function dbError(msg: string): Error { const k = Object.keys(DB_ERR).find((x) => msg.includes(x)); return k ? new PosError(DB_ERR[k][0], DB_ERR[k][1]) : Error(msg); }
