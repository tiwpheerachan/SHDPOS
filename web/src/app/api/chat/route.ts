// =====================================================================
// /api/chat — แชทในแอป (0179) · สิทธิ์ chat.use ทุกคำสั่ง + ต้องเป็นสมาชิกห้อง
//   GET ?kind=unread                         → { n, rooms, marks, last, news[] }  ข้อความ/ห้องที่ค้าง + ข้อความใหม่ไว้แจ้งเตือน
//   GET ?kind=threads                        → ห้องของฉัน + สมาชิก + ข้อความล่าสุด
//   GET ?kind=people&q=                      → คนในระบบที่คุยได้
//   GET ?kind=profile&pid=                   → การ์ดโปรไฟล์ (chat.profile) ตำแหน่ง/แผนก/หัวหน้าจาก Feishu + สาขาจากทะเบียนพนักงาน
//   GET ?kind=messages&thread=[&after=rev | &before=id&n=]  → ข้อความ · after = ใหม่/แก้/ยกเลิกหลัง rev (ไม่ข้ามข้อความ)
//   GET ?kind=search&q=[&thread=]            → ค้นหาในห้องของฉัน
//   GET ?kind=library&type=image|file|data|link|req[&thread=][&before=id] → คลังของห้อง (ไม่ใส่ thread = ทุกห้องของฉัน)
//   GET ?kind=days&thread=&month=YYYY-MM     → วันที่มีข้อความ (ปฏิทินย้อนแชท) · ?kind=pins&thread= · ?kind=saved
//   GET ?kind=file&id=[&thumb=1][&dl=1]      → พาไปลิงก์ไฟล์ชั่วคราว (10 นาที)
//   GET ?kind=icon&thread=&v=                → รูปกลุ่ม (v = รุ่นของรูป จำในเบราว์เซอร์ได้)
//   GET ?kind=stickers → สติกเกอร์ของฉัน · ?kind=sticker&id= → รูปสติกเกอร์ · POST sticker {id,on} เก็บ/เอาออก (chat.sticker) อัปโหลดที่ /api/chat/files
//   POST typing {thread,on} กำลังพิมพ์ (คืนใน kind=messages → typing[]) · translate {id|text,to} แปล th/en/zh (chat.translate)
//   GET ?kind=table&id=                      → ตารางเต็มที่ส่งจากชีต
//   GET ?kind=requests[&with=pid]            → คำขอที่รอฉัน + ที่ฉันขอ · with = เรื่องที่ค้างกับคนนั้น (chat.requests)
//   GET ?kind=pulse · ?kind=cards&refs=kind:id,…  → ป้ายแจ้งเตือนคำขอ · สถานะล่าสุดของการ์ด
//   GET ?kind=teams                          → กลุ่มสำเร็จรูป (ทีมสาขา/ผู้อนุมัติ)
//   POST {action}: profile {nick,phone,photo?} แก้โปรไฟล์ตัวเอง (profile.edit) · dm {pid} · group {title,pids} · send {thread,cid,body,reply,att[]} · edit {id,body} · unsend {id}
//                  read {thread,id} · add {thread,pids} · remove {thread,pid} · leave {thread} · rename {thread,title} · mute {thread,on} · mark {thread,on} ทำเป็นยังไม่อ่าน · read_all {upto}
//                  look {thread,emoji,color} · about {thread,about} · rules {thread,edit,add,post} · admin {thread,pid,on}  ตั้งค่ากลุ่ม (chat.group · 0190) — รูปจริงส่งที่ /api/chat/files
//                  table {thread,sheet_id,name,from,cols,rows}  (sheet.share + เปิดชีตนั้นได้) · share_sheet {thread,sheet_id} (เจ้าของไฟล์)
//                  pin_thread {thread,on} (≤5) · clear {thread} ลบห้องฝั่งฉัน · hide {id} ลบข้อความฝั่งฉัน · save {id,on} · pin {id,on} · react {id,emoji,on} · forward {id,threads[]}
// =====================================================================
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PosError, requireSameOrigin } from "@/lib/server/pos-context";
import { access, type SheetAccessRow } from "@/lib/sheets/access";
import { CHAT_BUCKET, MSG_COLS, PIN_COLS, organized, chatCtx, dbError, directory, grouped, groupToEdit, memberOf, personView, pidOf, setTyping, sysNote, typingIn, viewRows, type ChatCtx, type MsgRow } from "@/lib/server/chat";
import { myRequests, requestCards, requestPulse, requestsWith, teamSuggest } from "@/lib/server/chat-requests";
import { personCard, saveMyProfile } from "@/lib/server/person-card";
import { keepSticker, myStickers, stickerExists, stickerFile, stickersAllowed } from "@/lib/server/chat-stickers";
import { translate } from "@/lib/server/chat-translate";
import { aiProvider } from "@/lib/server/ai-text";
import { isLang } from "@/lib/chat-lang";
import { isReqKind, reqKey, type ReqRef } from "@/lib/chat-requests";
import { CHAT_ATT_MAX, CHAT_BODY_MAX, CHAT_FWD_MAX, GROUP_ABOUT_MAX, GROUP_COLORS, LIB_KINDS, REACTIONS, cleanAppHref, cleanTable, type ChatAtt, type ChatInbox, type ChatThread, type GroupInfo, type LibKind } from "@/lib/chat-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d: unknown, s = 200) => NextResponse.json(d, { status: s, headers: { "Cache-Control": "no-store" } });
const fail = (e: unknown) => { if (e instanceof PosError) return reply({ error: e.message }, e.status); console.error("[chat]", e); return reply({ error: "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง" }, 500); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (x: unknown, what = "รหัส") => { const s = String(x ?? ""); if (!UUID.test(s)) throw new PosError(`${what}ไม่ถูกต้อง`); return s; };
const int = (x: unknown) => { const n = Number(x); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
const PAGE = 40, NOT_YET = "ฟีเจอร์นี้รออัปเดตฐานข้อมูล (0180)", NO_LOOK = "ฟีเจอร์นี้รออัปเดตฐานข้อมูล (0190)";
const refsOf = (s: string | null): ReqRef[] => (s ?? "").split(",").slice(0, 60).map((x) => x.split(":")).filter((x) => isReqKind(x[0]) && UUID.test(x[1] ?? "")).map(([kind, id]) => ({ kind, id }) as ReqRef);
const likeEsc = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const one = (x: unknown) => (Array.isArray(x) ? x[0] : x);
const must = <T,>(r: { data: T; error: { message: string } | null }): T => { if (r.error) throw dbError(r.error.message); return r.data; };

async function threadsOf(sb: SupabaseClient, c: ChatCtx): Promise<ChatThread[]> {
  type Raw = { id: string; kind: "dm" | "group"; title: string | null; role: string; muted: boolean; rev: number; last_message_at: string; last_read_id: number; unread: number; last: { body: string | null; sender_key: string; sender_name: string; kind: string; deleted: boolean; att: string | null } | null; pinned_at: string | null; info: GroupInfo | null; members: { k: string; role: "owner" | "member"; read: number }[] | null };
  const [rows, marked, d, on] = await Promise.all([
    // ห้องที่กดค้างไว้
    sb.rpc("pos_chat_threads", { p_person: c.key }).then((r) => must(r) as Raw[]), sb.from("chat_members").select("thread_id").eq("person_key", c.key).eq("marked", true).then((r) => new Set(((must(r) ?? []) as { thread_id: string }[]).map((x) => x.thread_id))), directory(sb),
    c.can.presence ? sb.from("admin_presence").select("email").gte("updated_at", new Date(Date.now() - 120_000).toISOString()).limit(500).then((r) => new Set((r.data ?? []).map((x) => String(x.email).toLowerCase()))) : Promise.resolve(null),
  ]);
  return rows.map((t) => {
    const members = (t.members ?? []).map((m) => ({ ...personView(d, m.k), role: m.role, read: Number(m.read), ...(on ? { online: on.has(m.k) } : {}) }));
    const other = members.find((m) => m.pid !== c.pid);
    return { id: t.id, kind: t.kind, title: t.kind === "dm" ? other?.name ?? "—" : t.title ?? "", avatar: t.kind === "dm" ? other?.avatar ?? null : null, mine: t.role === "owner", muted: t.muted, pinned: !!t.pinned_at, marked: marked.has(t.id), rev: Number(t.rev), at: t.last_message_at, unread: t.unread, read: Number(t.last_read_id),
      last: t.last ? { body: t.last.body ?? "", name: t.last.sender_name, me: t.last.sender_key === c.key, deleted: t.last.deleted, system: t.last.kind === "system", att: t.last.att } : null, members, info: t.info ? { ...t.info, photo: t.info.photo ? /([0-9a-f]{8})[0-9a-f-]*\.jpg$/.exec(t.info.photo)?.[1] ?? "1" : null } : null };
  });
}

/** ชีตที่ผู้ส่งเปิดได้จริง (กันส่ง/อ้างไฟล์ที่ไม่มีสิทธิ์) */
async function sheetFor(sb: SupabaseClient, c: ChatCtx, id: string) {
  if (!c.can.useSheet) throw new PosError("ไม่มีสิทธิ์ใช้ชีตงาน", 403);
  const [r, g] = await Promise.all([sb.from("app_sheets").select("id,title,owner_key,visibility,share_mode,shared_with,shared_groups,deleted_at").eq("id", id).maybeSingle(), sb.from("guide_group_members").select("group_id").eq("person_key", c.key)]);
  const row = must(r) as (SheetAccessRow & { id: string; title: string; deleted_at: string | null }) | null;
  if (!row || row.deleted_at || access({ key: c.key, groups: (g.data ?? []).map((x) => String(x.group_id)), can: { history: false, revert: false, revertDenied: false } }, row) === "none") throw new PosError("เปิดชีตนี้ไม่ได้", 404);
  return row;
}

async function resolveAtt(sb: SupabaseClient, c: ChatCtx, thread: string, input: unknown): Promise<ChatAtt[]> {
  if (!Array.isArray(input) || !input.length) return [];
  if (input.length > CHAT_ATT_MAX) throw new PosError(`แนบได้ไม่เกิน ${CHAT_ATT_MAX} รายการต่อข้อความ`);
  const out: ChatAtt[] = [];
  for (const a of input as Record<string, unknown>[]) {
    if (a?.t === "link") { const href = cleanAppHref(a.href); if (!href) throw new PosError("ลิงก์ไม่ถูกต้อง"); out.push({ t: "link", href, label: String(a.label ?? "").trim().slice(0, 120) || href }); }
    else if (a?.t === "sheet") { const s = await sheetFor(sb, c, uuid(a.id, "ชีต")); out.push({ t: "sheet", id: s.id, title: s.title }); }
    else if (a?.t === "stk") { stickersAllowed(c); out.push({ t: "stk", id: await stickerExists(sb, a.id) }); }
    else if (a?.t === "req") {
      if (!c.can.requests || !isReqKind(a.kind)) throw new PosError("ไม่มีสิทธิ์แชร์คำขอในแชท", 403);
      const ref = { kind: a.kind, id: uuid(a.id, "คำขอ") }, card = (await requestCards(sb, c, [ref]))[reqKey(ref)];
      if (!card) throw new PosError("ไม่พบคำขอ หรือไม่มีสิทธิ์เห็นคำขอนี้", 404);
      out.push({ t: "req", ...ref, no: card.no });
    }
    else if (a?.t === "file" || a?.t === "table") {
      // แนบได้เฉพาะของที่ตัวเองอัปโหลดในห้องนี้
      const f = must(await sb.from("chat_files").select("id,kind,name,mime,size,w,h,thumb_path,data").eq("id", uuid(a.id, "ไฟล์")).eq("thread_id", thread).eq("uploader_key", c.key).maybeSingle());
      if (!f) throw new PosError("ไม่พบไฟล์ที่แนบ", 404);
      if (f.kind === "file") out.push({ t: "file", id: f.id, name: f.name, mime: f.mime ?? "", size: Number(f.size ?? 0), ...(f.w && f.h ? { w: f.w, h: f.h } : {}), ...(f.thumb_path ? { thumb: true } : {}) });
      else { const d = f.data as { cols: string[]; rows: (string | number | null)[][]; from: string }; out.push({ t: "table", id: f.id, name: f.name, from: d.from ?? "", cols: d.cols, rows: d.rows.length, preview: d.rows.slice(0, 4).map((r) => r.slice(0, 6)) }); }
    } else throw new PosError("สิ่งแนบไม่ถูกต้อง");
  }
  return out;
}
/** หน้าตากลุ่มแบบไม่ใช้รูปจริง: อีโมจิ 1 ตัว (หรือไม่มี) + สีจากชุดที่กำหนด */
function lookOf(b: Record<string, unknown>) {
  const emoji = String(b.emoji ?? "").trim(), color = String(b.color ?? "").toLowerCase();
  if (emoji && (emoji.length > 16 || !/^\p{Extended_Pictographic}/u.test(emoji) || [...new Intl.Segmenter().segment(emoji)].length !== 1)) throw new PosError("เลือกอีโมจิได้ 1 ตัว");
  if (color && !GROUP_COLORS.includes(color)) throw new PosError("สีไม่ถูกต้อง");
  return { emoji: emoji || null, color: color || null };
}
async function keysOf(sb: SupabaseClient, c: ChatCtx, pids: unknown) {
  const d = await directory(sb), list = Array.isArray(pids) ? [...new Set(pids.map(String))].slice(0, 200) : [];
  return list.map((p) => d.byPid.get(p)).filter((p): p is NonNullable<typeof p> => !!p && p.active && p.key !== c.key);
}

export async function GET(req: NextRequest) {
  try {
    const c = await chatCtx(req), sb = supabaseAdmin(), sp = req.nextUrl.searchParams, kind = sp.get("kind");
    if (kind === "unread") return reply({ ...(one(must(await sb.rpc("pos_chat_inbox", { p_person: c.key }))) as ChatInbox), me: c.pid });
    if (kind === "threads") return reply({ me: { pid: c.pid, name: c.name }, can: { sheet: c.can.useSheet, share_sheet: c.can.shareSheet, requests: c.can.requests, profile: c.can.profile, group: c.can.group, edit: c.can.edit && !!c.actor, sticker: c.can.sticker, translate: c.can.translate && !!aiProvider(), look: c.can.group && (await grouped(sb)), organize: await organized(sb) }, items: await threadsOf(sb, c) });
    if (kind === "profile") { if (!c.can.profile && !(c.can.edit && sp.get("pid") === c.pid)) throw new PosError("ไม่มีสิทธิ์ดูโปรไฟล์เพื่อนร่วมงาน", 403); return reply(await personCard(sb, c, String(sp.get("pid") ?? "").slice(0, 40))); }
    if (kind === "people") {
      const q = (sp.get("q") ?? "").trim().toLowerCase().slice(0, 60), d = await directory(sb);
      const items = [...d.byKey.values()].filter((p) => p.active && p.key !== c.key && (!q || `${p.name} ${p.branch} ${p.title ?? ""}`.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name, "th")).slice(0, 80).map((p) => personView(d, p.key));
      return reply({ items });
    }
    if (kind === "requests" || kind === "pulse" || kind === "cards") {
      if (!c.can.requests) return reply(kind === "cards" ? { cards: {} } : { wait: [], mine: [], done: [], items: [] });
      if (kind === "pulse") return reply(await requestPulse(sb, c));
      if (kind === "cards") return reply({ cards: await requestCards(sb, c, refsOf(sp.get("refs"))) });
      return reply(sp.get("with") ? { items: await requestsWith(sb, c, String(sp.get("with"))) } : await myRequests(sb, c));
    }
    if (kind === "teams") {
      const d = await directory(sb);
      return reply({ items: (await teamSuggest(sb, c)).map(({ pids, ...t }) => ({ ...t, people: pids.map((p) => d.byPid.get(p)).filter((p) => p?.active).map((p) => personView(d, p!.key)) })).filter((t) => t.people.length) });
    }
    if (kind === "search") {
      const q = (sp.get("q") ?? "").trim().slice(0, 80); if (q.length < 2) return reply({ items: [] });
      if (!(await organized(sb))) {
        const mine = (must(await sb.from("chat_members").select("thread_id").eq("person_key", c.key).is("left_at", null)) ?? []) as { thread_id: string }[], only = sp.get("thread") ? uuid(sp.get("thread"), "ห้อง") : null, ids = mine.map((x) => x.thread_id).filter((x) => !only || x === only);
        const old = ids.length ? ((must(await sb.from("chat_messages").select(`thread_id,${MSG_COLS}`).in("thread_id", ids).eq("kind", "user").is("deleted_at", null).ilike("body", `%${likeEsc(q)}%`).order("id", { ascending: false }).limit(30)) ?? []) as unknown as (MsgRow & { thread_id: string })[]) : [];
        return reply({ items: old.map((m) => ({ id: Number(m.id), thread: m.thread_id, name: m.sender_name, me: m.sender_key === c.key, body: m.body.slice(0, 300), at: m.created_at })) });
      }
      const rows = (must(await sb.rpc("pos_chat_search", { p_person: c.key, p_thread: sp.get("thread") ? uuid(sp.get("thread"), "ห้อง") : null, p_like: `%${likeEsc(q)}%` })) ?? []) as (MsgRow & { thread_id: string })[];
      return reply({ items: rows.map((m) => ({ id: Number(m.id), thread: m.thread_id, name: m.sender_name, me: m.sender_key === c.key, body: String(m.body).slice(0, 200), at: m.created_at })) });
    }
    if (kind === "file" || kind === "table") {
      const f = must(await sb.from("chat_files").select("thread_id,kind,name,mime,path,thumb_path,data").eq("id", uuid(sp.get("id"), "ไฟล์")).maybeSingle());
      if (!f || f.kind !== kind) throw new PosError("ไม่พบไฟล์", 404);
      await memberOf(sb, f.thread_id, c.key);
      if (kind === "table") return reply({ name: f.name, ...(f.data as object) });
      const inline = !sp.get("dl") && /^(image|video|audio)\/|^application\/pdf$/.test(f.mime ?? "");
      const s = await sb.storage.from(CHAT_BUCKET).createSignedUrl(sp.get("thumb") && f.thumb_path ? f.thumb_path : f.path, 600, inline ? undefined : { download: f.name });
      if (s.error || !s.data) throw Error(s.error?.message ?? "sign");
      return NextResponse.redirect(s.data.signedUrl, { status: 302, headers: { "Cache-Control": "private, max-age=300" } });
    }
    if (kind === "stickers") { stickersAllowed(c); return reply({ items: await myStickers(sb, c) }); }
    if (kind === "sticker") { const f = await stickerFile(sb, sp.get("id")); return new NextResponse(f.data, { headers: { "Content-Type": f.mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=31536000, immutable" } }); }
    if (kind === "icon") {
      if (!(await grouped(sb))) throw new PosError(NO_LOOK, 503);
      const id = uuid(sp.get("thread"), "ห้อง"); await memberOf(sb, id, c.key);
      const t = must(await sb.from("chat_threads").select("photo_path").eq("id", id).single()) as { photo_path: string | null }; if (!t.photo_path) throw new PosError("ไม่มีรูปกลุ่ม", 404);
      const f = await sb.storage.from(CHAT_BUCKET).download(t.photo_path); if (f.error || !f.data) throw Error(f.error?.message ?? "icon");
      return new NextResponse(await f.data.arrayBuffer(), { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=604800, immutable" } });
    }
    if (["saved", "library", "days", "pins"].includes(kind ?? "") && !(await organized(sb))) throw new PosError(NOT_YET, 503);
    if (kind === "saved") {
      const rows = (must(await sb.rpc("pos_chat_saved", { p_person: c.key })) ?? []) as (MsgRow & { thread_id: string })[];
      return reply({ items: rows.map((m) => ({ id: Number(m.id), thread: m.thread_id, name: m.sender_name, me: m.sender_key === c.key, body: m.body.slice(0, 300), at: m.created_at, att: m.attachments })) });
    }
    if (kind === "library") {
      const type = sp.get("type") as LibKind, n = 60; if (!LIB_KINDS.includes(type)) throw new PosError("ชนิดไม่ถูกต้อง");
      const rows = (must(await sb.rpc("pos_chat_library", { p_person: c.key, p_thread: sp.get("thread") ? uuid(sp.get("thread"), "ห้อง") : null, p_kind: type, p_before: int(sp.get("before")) || null, p_limit: n })) ?? []) as { message_id: number; thread_id: string; sender_key: string; sender_name: string; created_at: string; att: ChatAtt }[];
      return reply({ items: rows.map((x) => ({ msg: Number(x.message_id), thread: x.thread_id, name: x.sender_name, me: x.sender_key === c.key, at: x.created_at, a: x.att })), more: new Set(rows.map((x) => x.message_id)).size >= n });
    }
    const thread = uuid(sp.get("thread"), "ห้อง");
    await memberOf(sb, thread, c.key);
    if (kind === "days") {
      const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(sp.get("month") ?? ""); if (!m) throw new PosError("เดือนไม่ถูกต้อง");
      const end = new Date(Date.UTC(+m[1], +m[2], 0)).toISOString().slice(0, 10);
      const rows = (must(await sb.rpc("pos_chat_days", { p_person: c.key, p_thread: thread, p_from: `${m[0]}-01`, p_to: end })) ?? []) as { day: string; n: number; first_id: number }[];
      return reply({ items: rows.map((x) => ({ day: String(x.day).slice(0, 10), n: x.n, id: Number(x.first_id) })) });
    }
    if (kind === "pins") {
      const cl = must(await sb.from("chat_members").select("cleared_id").eq("thread_id", thread).eq("person_key", c.key).single()) as { cleared_id: number };
      const rows = (must(await sb.from("chat_messages").select(PIN_COLS).eq("thread_id", thread).not("pinned_at", "is", null).is("deleted_at", null).gt("id", cl.cleared_id).order("pinned_at", { ascending: false }).limit(20)) ?? []) as unknown as MsgRow[];
      return reply({ items: await viewRows(sb, thread, rows, c.key) });
    }
    if (kind === "messages") {
      const after = sp.get("after"), before = int(sp.get("before"));
      const reads = sb.from("chat_members").select("person_key,last_read_id").eq("thread_id", thread).is("left_at", null).then((r) => (must(r) ?? []).map((x) => ({ pid: pidOf(x.person_key), read: Number(x.last_read_id) })));
      const delta = after !== null, n = delta ? 199 : Math.min(300, int(sp.get("n")) || PAGE);
      const [res, rd] = await Promise.all([!(await organized(sb)) ? (delta ? sb.from("chat_messages").select(MSG_COLS).eq("thread_id", thread).gt("rev", Math.max(0, Math.floor(Number(after)) || 0)).order("rev", { ascending: true }).limit(200) : (before ? sb.from("chat_messages").select(MSG_COLS).eq("thread_id", thread).lt("id", before) : sb.from("chat_messages").select(MSG_COLS).eq("thread_id", thread)).order("id", { ascending: false }).limit(n + 1)) : sb.rpc("pos_chat_messages", { p_person: c.key, p_thread: thread, p_after: delta ? Math.max(0, Math.floor(Number(after)) || 0) : null, p_before: delta ? null : before || null, p_limit: n + 1 }), reads]);
      let rows = (must(res) ?? []) as unknown as MsgRow[];
      const more = delta ? rows.length === 200 : rows.length > n;
      if (!delta) rows = rows.slice(0, n).reverse();
      return reply({ items: await viewRows(sb, thread, rows, c.key), more, reads: rd, typing: typingIn(thread, c.pid).filter((p) => rd.some((x) => x.pid === p)) });
    }
    return reply({ error: "ไม่รู้จักคำสั่ง" }, 400);
  } catch (e) { return fail(e); }
}

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    const c = await chatCtx(req), sb = supabaseAdmin();
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    if (b.action === "profile") { await saveMyProfile(sb, c, b); return reply({ ok: true }); }
    if (b.action === "translate") {
      if (!c.can.translate) throw new PosError("ไม่มีสิทธิ์แปลภาษาในแชท", 403);
      if (!isLang(b.to)) throw new PosError("เลือกภาษาไทย อังกฤษ หรือจีน");
      if (b.id === undefined) return reply(await translate(c.key, String(b.text ?? ""), b.to));
      const m = must(await sb.from("chat_messages").select("thread_id,body").eq("id", int(b.id)).eq("kind", "user").is("deleted_at", null).maybeSingle()) as { thread_id: string; body: string } | null;
      if (!m) throw new PosError("ไม่พบข้อความนี้", 404);
      await memberOf(sb, m.thread_id, c.key); if ((await organized(sb)) && !must(await sb.rpc("pos_chat_sees", { p_person: c.key, p_thread: m.thread_id, p_message: int(b.id) }))) throw new PosError("ไม่พบข้อความนี้", 404);
      return reply(await translate(c.key, m.body, b.to));
    }
    if (b.action === "sticker") { await keepSticker(sb, c, b.id, !!b.on); return reply({ ok: true }); }
    if (b.action === "dm") {
      const [p] = await keysOf(sb, c, [b.pid]); if (!p) throw new PosError("ไม่พบคนนี้ในระบบ", 404);
      return reply({ id: must(await sb.rpc("pos_chat_open_dm", { p_a: c.key, p_b: p.key })) });
    }
    if (b.action === "group") {
      if (!c.can.group) throw new PosError("ไม่มีสิทธิ์สร้างกลุ่มแชท", 403);
      const look = (await grouped(sb)) ? lookOf(b) : {};
      const title = String(b.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120), people = await keysOf(sb, c, b.pids);
      if (!title) throw new PosError("กรุณาตั้งชื่อกลุ่ม"); if (!people.length) throw new PosError("เลือกสมาชิกอย่างน้อย 1 คน");
      const t = must(await sb.from("chat_threads").insert({ kind: "group", title, created_by: c.key, ...look }).select("id").single()) as { id: string };
      must(await sb.from("chat_members").insert([{ thread_id: t.id, person_key: c.key, role: "owner" }, ...people.map((p) => ({ thread_id: t.id, person_key: p.key, role: "member" }))]));
      await sysNote(sb, c, t.id, { t: "sys", e: "create", title });
      return reply({ id: t.id });
    }
    if (b.action === "read_all") { must(await sb.rpc("pos_chat_read_all", { p_person: c.key, p_upto: int(b.upto) })); return reply({ ok: true }); }
    if (b.action === "edit" || b.action === "unsend") {
      const body = String(b.body ?? "").trim(), id = int(b.id);
      if (b.action === "edit" && (!body || body.length > CHAT_BODY_MAX)) throw new PosError("ข้อความว่างหรือยาวเกินไป");
      const m = must(await sb.rpc("pos_chat_change", { p_id: id, p_sender: c.key, p_body: b.action === "edit" ? body : null })) as MsgRow & { thread_id: string };
      return reply({ item: (await viewRows(sb, m.thread_id, [m], c.key))[0] });
    }
    if (["react", "pin", "save", "hide", "forward", "pin_thread", "clear"].includes(String(b.action)) && !(await organized(sb))) throw new PosError(NOT_YET, 503);
    if (b.action === "react" || b.action === "pin") {
      if (b.action === "react" && !REACTIONS.includes(String(b.emoji))) throw new PosError("รีแอ็กชันไม่ถูกต้อง");
      const m = must(await sb.rpc("pos_chat_touch", { p_person: c.key, p_id: int(b.id), p_op: b.action, p_on: !!b.on, p_val: b.action === "react" ? String(b.emoji) : c.name })) as MsgRow & { thread_id: string };
      return reply({ item: (await viewRows(sb, m.thread_id, [m], c.key))[0] });
    }
    if (b.action === "save" || b.action === "hide") { must(await sb.rpc("pos_chat_mark", { p_person: c.key, p_id: int(b.id), p_kind: b.action, p_on: b.action === "hide" ? true : !!b.on })); return reply({ ok: true }); }
    if (b.action === "forward") {
      const to = [...new Set((Array.isArray(b.threads) ? b.threads : []).map((x) => uuid(x, "ห้อง")))];
      if (!to.length || to.length > CHAT_FWD_MAX) throw new PosError(`เลือกห้องปลายทาง 1–${CHAT_FWD_MAX} ห้อง`);
      const m = must(await sb.from("chat_messages").select(`thread_id,${MSG_COLS}`).eq("id", int(b.id)).eq("kind", "user").is("deleted_at", null).maybeSingle()) as unknown as (MsgRow & { thread_id: string }) | null;
      if (!m || !must(await sb.rpc("pos_chat_sees", { p_person: c.key, p_thread: m.thread_id, p_message: int(b.id) }))) throw new PosError("ไม่พบข้อความนี้", 404);
      // สิทธิ์เดียวกับตอนส่งเอง: ข้อมูลชีตต้องมี sheet.share · ไฟล์ชีต/คำขอต้องเปิดเห็นเอง
      const keep = m.attachments.filter((a) => a.t !== "fwd" && a.t !== "sys" && a.t !== "grp"), was = m.attachments.find((a) => a.t === "fwd");
      if (keep.some((a) => a.t === "table") && !c.can.shareSheet) throw new PosError("ไม่มีสิทธิ์ส่งต่อข้อมูลจากชีต (sheet.share)", 403);
      const plain = await resolveAtt(sb, c, m.thread_id, keep.filter((a) => a.t !== "file" && a.t !== "table"));
      for (const t of to) await memberOf(sb, t, c.key);
      for (const t of to) {
        const own: ChatAtt[] = [];
        for (const a of keep) if (a.t === "file" || a.t === "table") {
          const f = must(await sb.from("chat_files").select("kind,name,mime,size,w,h,path,thumb_path,data,sheet_id").eq("id", a.id).eq("thread_id", m.thread_id).maybeSingle()) as Record<string, unknown> | null; if (!f) throw new PosError("ไม่พบไฟล์", 404);
          const x = must(await sb.from("chat_files").insert({ ...f, thread_id: t, uploader_key: c.key }).select("id").single()) as { id: string }; own.push({ ...a, id: x.id });
        }
        must(await sb.rpc("pos_chat_send", { p_thread: t, p_sender: c.key, p_name: c.name, p_client: crypto.randomUUID(), p_body: m.body, p_reply: null, p_att: [...own, ...plain, was ?? { t: "fwd", name: m.sender_name, at: m.created_at }] }));
      }
      return reply({ ok: true, n: to.length });
    }
    // เครื่องหน้าร้านสลับคนใช้: ข้อความค้างของคนเดิมต้องไม่ถูกส่งในชื่อคนใหม่ (401 = หน้าเว็บเก็บไว้รอเจ้าของกลับมา)
    if (b.action === "send" && b.as && b.as !== c.pid) throw new PosError("ผู้ใช้ในเครื่องเปลี่ยนแล้ว", 401);
    const thread = uuid(b.thread, "ห้อง"), my = await memberOf(sb, thread, c.key);
    if (b.action === "typing") { setTyping(thread, c.pid, !!b.on); return reply({ ok: true }); }
    if (b.action === "send") {
      const body = String(b.body ?? "").trim();
      if (body.length > CHAT_BODY_MAX) throw new PosError(`ข้อความยาวเกิน ${CHAT_BODY_MAX.toLocaleString()} ตัวอักษร`);
      const att = await resolveAtt(sb, c, thread, b.att);
      if (!body && !att.length) throw new PosError("ข้อความว่าง");
      const m = must(await sb.rpc("pos_chat_send", { p_thread: thread, p_sender: c.key, p_name: c.name, p_client: uuid(b.cid), p_body: body, p_reply: int(b.reply) || null, p_att: att })) as MsgRow; setTyping(thread, c.pid, false);
      return reply({ item: (await viewRows(sb, thread, [m], c.key))[0] });
    }
    if (b.action === "read") { must(await sb.rpc("pos_chat_read", { p_person: c.key, p_thread: thread, p_id: int(b.id) })); return reply({ ok: true }); }
    if (b.action === "mark") { must(await sb.from("chat_members").update({ marked: !!b.on }).eq("thread_id", thread).eq("person_key", c.key)); return reply({ ok: true }); }
    if (b.action === "pin_thread") { must(await sb.rpc("pos_chat_pin_thread", { p_person: c.key, p_thread: thread, p_on: !!b.on })); return reply({ ok: true }); }
    if (b.action === "clear") { must(await sb.rpc("pos_chat_clear", { p_person: c.key, p_thread: thread })); return reply({ ok: true }); }
    if (b.action === "mute") { must(await sb.from("chat_members").update({ muted: !!b.on }).eq("thread_id", thread).eq("person_key", c.key)); return reply({ ok: true }); }
    if (b.action === "table") {
      if (!c.can.shareSheet) throw new PosError("ไม่มีสิทธิ์แชร์ข้อมูลจากชีต (sheet.share)", 403);
      const s = await sheetFor(sb, c, uuid(b.sheet_id, "ชีต"));
      let t; try { t = cleanTable(b.cols, b.rows); } catch (e) { throw new PosError((e as Error).message); }
      const from = `${s.title}${b.from ? ` · ${String(b.from).slice(0, 80)}` : ""}`;
      const f = must(await sb.from("chat_files").insert({ thread_id: thread, uploader_key: c.key, kind: "table", name: String(b.name ?? "").trim().slice(0, 160) || s.title, data: { ...t, from }, sheet_id: s.id }).select("id,name").single()) as { id: string; name: string };
      await sb.from("app_sheet_events").insert({ sheet_id: s.id, kind: "shared", actor_key: c.key, actor_name: c.name, detail: { via: "chat", thread, columns: t.cols, rows: t.rows.length } });
      return reply({ item: { t: "table", id: f.id, name: f.name, from, cols: t.cols, rows: t.rows.length, preview: t.rows.slice(0, 4).map((r) => r.slice(0, 6)) } });
    }
    const g2 = await grouped(sb), T = must(await (g2 ? sb.from("chat_threads").select("kind,title,add_by") : sb.from("chat_threads").select("kind,title")).eq("id", thread).single()) as { kind: string; title: string | null; add_by?: string };
    if (["look", "about", "rules", "admin"].includes(String(b.action)) && !g2) throw new PosError(NO_LOOK, 503);
    if (b.action === "share_sheet") {
      // ให้คนในห้องเปิดไฟล์ได้: เพิ่มชื่อเข้า "แชร์รายคน" ของไฟล์ (เจ้าของไฟล์ + sheet.share เท่านั้น · ไฟล์ส่วนตัว → ดูอย่างเดียว)
      const s = await sheetFor(sb, c, uuid(b.sheet_id, "ชีต"));
      if (s.owner_key !== c.key || !c.can.shareSheet) throw new PosError("ให้สิทธิ์เปิดไฟล์ได้เฉพาะเจ้าของไฟล์ที่มีสิทธิ์แชร์", 403);
      if (s.visibility === "team") return reply({ ok: true, mode: s.share_mode });
      const ms = must(await sb.from("chat_members").select("person_key").eq("thread_id", thread).is("left_at", null)) ?? [];
      const before = { visibility: s.visibility, share_mode: s.share_mode, shared_with: s.shared_with, shared_groups: s.shared_groups };
      const priv = s.visibility === "private";
      const after = { visibility: "people", share_mode: priv ? "view" : s.share_mode, shared_with: [...new Set([...(priv ? [] : s.shared_with ?? []), ...ms.map((m) => String(m.person_key)).filter((k) => k !== c.key)])].slice(0, 300), shared_groups: priv ? [] : s.shared_groups ?? [] };
      must(await sb.from("app_sheets").update(after).eq("id", s.id));
      await sb.from("app_sheet_events").insert({ sheet_id: s.id, kind: "shared", actor_key: c.key, actor_name: c.name, detail: { ...after, via: "chat" } });
      await sb.from("audit_logs").insert({ action: "sheet_share", actor_id: c.actor, actor_name: c.name, ref_table: "app_sheets", ref_id: s.id, ref_no: s.title.slice(0, 80), before_data: before, after_data: after });
      return reply({ ok: true, mode: after.share_mode });
    }
    if (T.kind !== "group") throw new PosError("ใช้ได้เฉพาะห้องกลุ่ม");
    if (b.action === "add") {
      if (T.add_by === "admin" && my.role !== "owner") throw new PosError("กลุ่มนี้ให้เฉพาะผู้ดูแลเพิ่มสมาชิก", 403);
      const people = await keysOf(sb, c, b.pids); if (!people.length) throw new PosError("เลือกสมาชิกอย่างน้อย 1 คน");
      const v2 = await organized(sb);
      must(await sb.from("chat_members").upsert(people.map((p) => ({ thread_id: thread, person_key: p.key, left_at: null, ...(v2 ? { hidden: false } : {}) })), { onConflict: "thread_id,person_key" }));
      await sysNote(sb, c, thread, { t: "sys", e: "add", names: people.map((p) => p.name) });
      return reply({ ok: true });
    }
    if (b.action === "leave") {
      must(await sb.from("chat_members").update({ left_at: new Date().toISOString(), role: "member" }).eq("thread_id", thread).eq("person_key", c.key));
      const rest = must(await sb.from("chat_members").select("person_key,role").eq("thread_id", thread).is("left_at", null).order("joined_at")) ?? [];
      if (rest.length && !rest.some((m) => m.role === "owner")) must(await sb.from("chat_members").update({ role: "owner" }).eq("thread_id", thread).eq("person_key", rest[0].person_key));
      await sysNote(sb, c, thread, { t: "sys", e: "leave" });
      return reply({ ok: true });
    }
    if (b.action === "rename") {
      await groupToEdit(sb, c, thread);
      const title = String(b.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120); if (!title) throw new PosError("กรุณาตั้งชื่อกลุ่ม"); if (title === T.title) return reply({ ok: true });
      must(await sb.from("chat_threads").update({ title }).eq("id", thread)); await sysNote(sb, c, thread, { t: "sys", e: "rename", title });
      return reply({ ok: true });
    }
    if (b.action === "look") {
      await groupToEdit(sb, c, thread); must(await sb.from("chat_threads").update({ ...lookOf(b), photo_path: null }).eq("id", thread)); await sysNote(sb, c, thread, { t: "grp", e: "photo" });
      return reply({ ok: true });
    }
    if (b.action === "about") {
      const g = await groupToEdit(sb, c, thread), about = String(b.about ?? "").trim(); if (about.length > GROUP_ABOUT_MAX) throw new PosError(`รายละเอียดยาวเกิน ${GROUP_ABOUT_MAX} ตัวอักษร`);
      if (about !== g.about) { must(await sb.from("chat_threads").update({ about }).eq("id", thread)); await sysNote(sb, c, thread, { t: "grp", e: "about" }); }
      return reply({ ok: true });
    }
    if (my.role !== "owner") throw new PosError("ทำได้เฉพาะผู้ดูแลกลุ่ม", 403);
    if (b.action === "rules" || b.action === "admin") {
      if (!c.can.group) throw new PosError("ไม่มีสิทธิ์ตั้งค่ากลุ่มแชท", 403);
      if (b.action === "rules") {
        const set = Object.fromEntries((["edit", "add", "post"] as const).filter((k) => b[k] !== undefined).map((k) => { if (b[k] !== "all" && b[k] !== "admin") throw new PosError("ค่าไม่ถูกต้อง"); return [`${k}_by`, b[k]]; }));
        if (!Object.keys(set).length) throw new PosError("ค่าไม่ถูกต้อง");
        must(await sb.from("chat_threads").update(set).eq("id", thread)); await sysNote(sb, c, thread, { t: "grp", e: "rules" });
        return reply({ ok: true });
      }
      const p = (await directory(sb)).byPid.get(String(b.pid ?? "")); if (!p) throw new PosError("ไม่พบสมาชิก", 404);
      if (must(await sb.rpc("pos_chat_admin", { p_by: c.key, p_thread: thread, p_person: p.key, p_on: !!b.on }))) await sysNote(sb, c, thread, { t: "grp", e: b.on ? "admin" : "unadmin", names: [p.name] });
      return reply({ ok: true });
    }
    if (b.action === "remove") {
      const d = await directory(sb), p = d.byPid.get(String(b.pid ?? "")); if (!p || p.key === c.key) throw new PosError("ไม่พบสมาชิก", 404);
      must(await sb.from("chat_members").update({ left_at: new Date().toISOString(), role: "member" }).eq("thread_id", thread).eq("person_key", p.key));
      await sysNote(sb, c, thread, { t: "sys", e: "remove", names: [p.name] });
      return reply({ ok: true });
    }
    return reply({ error: "ไม่รู้จักคำสั่ง" }, 400);
  } catch (e) { return fail(e); }
}
