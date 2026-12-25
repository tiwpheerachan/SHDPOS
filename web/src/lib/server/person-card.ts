// การ์ดโปรไฟล์เพื่อนร่วมงาน — ตำแหน่ง/แผนก/บริษัท/หัวหน้า ดึงสดจาก Feishu ผ่านระบบกลาง · สาขาและแบรนด์จากทะเบียนพนักงานของแอป
//   ไม่เขียนกลับไปที่ Feishu · เจ้าตัวแก้ได้เฉพาะรูป ชื่อเล่น เบอร์ (เก็บในทะเบียนพนักงานของแอป) · ระบบกลางช้า/ล่ม = ใช้ค่าที่ซิงก์ไว้ และบอกหน้าเว็บว่าไม่ใช่ข้อมูลสด
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDirectoryUser, getEffective } from "@/lib/sso/central";
import type { CentralAssignment, CentralPerson } from "@/lib/sso/types";
import { directory, forgetPeople, personView, type ChatCtx } from "@/lib/server/chat";
import { PosError } from "@/lib/server/pos-context";
import { OWN_BUCKET, centralProfile, ownPhoto } from "@/lib/server/person-photo";
import { GROUP_PHOTO_MAX, NICK_MAX, type ChatProfile } from "@/lib/chat-types";

type Central = { p: CentralPerson | null; a: CentralAssignment[] };
const seen = new Map<string, { at: number; v: Central }>();
const KEEP = 10 * 60_000, WAIT = 4000;
async function central(email: string | null, union: string | null): Promise<Central | null> {
  const k = email || union; if (!k) return null;
  const hit = seen.get(k); if (hit && Date.now() - hit.at < KEEP) return hit.v;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const v = await Promise.race([
      Promise.all([getDirectoryUser(email ? { email } : { union_id: union! }), getEffective(k).catch(() => null)]).then(([p, e]) => ({ p, a: e?.assignments ?? [] })),
      new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); }),
    ]);
    if (!v.p) return null;
    if (seen.size > 500) seen.clear();
    seen.set(k, { at: Date.now(), v }); return v;
  } catch { return null; } finally { clearTimeout(timer); }
}

type Emp = { id: string; first_name: string | null; last_name: string | null; nickname: string | null; phone: string | null; photo_url: string | null; email: string | null; role: string; home_branch_id: string | null; status: string; union_id: string | null; job_title: string | null; manager_union_id: string | null; central_branch: string | null; central_department: string | null };
const rows = <T,>(r: { data: unknown; error: { message: string } | null }): T[] => { if (r.error) throw Error(r.error.message); return (r.data ?? []) as T[]; };
const text = (x: unknown) => String(x ?? "").replace(/\s+/g, " ").trim() || null;
const uniq = (l: (string | null)[]) => [...new Set(l.filter((x): x is string => !!x))];

const fullOf = (e: Pick<Emp, "first_name" | "last_name">) => [e.first_name, e.last_name].filter(Boolean).join(" ");
// ซิงก์จากระบบกลางใส่ชื่อเต็มลงช่องชื่อเล่นไว้ → ถือว่ายังไม่ได้ตั้ง
const nickOf = (e: Pick<Emp, "first_name" | "last_name" | "nickname">) => { const n = text(e.nickname) ?? ""; return n === text(e.first_name) || n === fullOf(e) ? "" : n; };

export async function personCard(sb: SupabaseClient, c: ChatCtx, pid: string): Promise<ChatProfile> {
  const d = await directory(sb), who = d.byPid.get(pid); if (!who) throw new PosError("ไม่พบคนนี้ในระบบ", 404);
  const all = rows<Emp>(await sb.from("employees").select("id,first_name,last_name,nickname,phone,photo_url,email,role,home_branch_id,status,union_id,job_title,manager_union_id,central_branch,central_department").limit(5000));
  const keyOf = (e: Emp) => (e.email ? e.email.toLowerCase() : `emp:${e.id}`), me = all.find((e) => keyOf(e) === who.key) ?? null, mail = who.key.includes("@") ? who.key : null;
  const none = Promise.resolve({ data: [], error: null });
  const [live, eb, ebr, br, bd, org, mine, theirs, on] = await Promise.all([
    central(mail, me?.union_id ?? null),
    me ? sb.from("employee_branches").select("branch_id").eq("employee_id", me.id) : none, me ? sb.from("employee_brands").select("brand_id").eq("employee_id", me.id) : none,
    sb.from("branches").select("id,code,name,name_th,province,brand_id").limit(5000), sb.from("brands").select("id,name").limit(1000),
    sb.from("org_positions").select("employee_id,reports_to").limit(5000),
    sb.from("chat_members").select("thread_id").eq("person_key", c.key).is("left_at", null), who.key === c.key ? none : sb.from("chat_members").select("thread_id").eq("person_key", who.key).is("left_at", null),
    c.can.presence && mail ? sb.from("admin_presence").select("updated_at").eq("email", mail).maybeSingle().then((r) => (r.data?.updated_at as string | undefined) ?? null) : Promise.resolve(null),
  ]);
  const p = live?.p, job = live?.a.find((a) => a.is_primary) ?? live?.a[0];
  // หัวหน้า: ตาม Feishu ก่อน · Feishu ไม่ระบุ → ผังองค์กรในแอป
  const links = rows<{ employee_id: string; reports_to: string | null }>(org), byId = new Map(all.map((e) => [e.id, e])), bossUnion = p ? p.manager_union_id || null : me?.manager_union_id ?? null;
  const viaFeishu = bossUnion ? all.find((e) => e.union_id === bossUnion && e.id !== me?.id) : undefined, chart = me ? links.find((o) => o.employee_id === me.id && o.reports_to && o.reports_to !== me.id)?.reports_to : null, viaChart = !viaFeishu && !text(p?.manager) && chart ? byId.get(chart) : undefined, boss = viaFeishu ?? viaChart;
  // หัวหน้าไม่ได้อยู่ในแอป → รูปกับตำแหน่งจาก Feishu
  const out = !boss && p?.manager_union_id && text(p.manager) ? (await central(null, p.manager_union_id))?.p : null;
  const team = me ? all.filter((e) => e.id !== me.id && e.status === "active" && ((me.union_id && e.manager_union_id === me.union_id) || (!e.manager_union_id && links.some((o) => o.employee_id === e.id && o.reports_to === me.id)))) : [];
  const B = new Map(rows<{ id: string; code: string; name: string; name_th: string | null; province: string | null; brand_id: string | null }>(br).map((b) => [b.id, b])), brand = new Map(rows<{ id: string; name: string }>(bd).map((b) => [b.id, b.name]));
  const home = me?.home_branch_id ? B.get(me.home_branch_id) : undefined, care = rows<{ branch_id: string }>(eb).map((x) => B.get(x.branch_id)).filter((b): b is NonNullable<typeof b> => !!b && b.id !== home?.id);
  const ours = rows<{ thread_id: string }>(mine).map((x) => x.thread_id), both = rows<{ thread_id: string }>(theirs).map((x) => x.thread_id).filter((x) => ours.includes(x));
  const groups = both.length ? rows<{ id: string; title: string | null }>(await sb.from("chat_threads").select("id,title").in("id", both.slice(0, 200)).eq("kind", "group")) : [];
  const base = personView(d, who.key);
  return {
    ...base, avatar: base.avatar ?? p?.avatar_url ?? null, me: who.key === c.key, active: who.active, live: !!p,
    en: text(p?.en_name) !== base.name ? text(p?.en_name) : null, title: text(p?.job_title) ?? text(job?.job_title) ?? text(me?.job_title), role: me?.role ?? who.role ?? null,
    departments: uniq(p?.departments?.length ? p.departments.map(text) : [text(job?.department) ?? text(me?.central_department)]), company: text(job?.company), city: text(p?.city),
    home: home ? { name: home.name_th || home.name, code: home.code, province: text(home.province) } : text(job?.branch) || text(me?.central_branch) ? { name: (text(job?.branch) ?? text(me?.central_branch))!, code: null, province: null } : null,
    care: uniq(care.map((b) => b.name_th || b.name)).sort((a, b) => a.localeCompare(b, "th")), brands: uniq([...rows<{ brand_id: string }>(ebr).map((x) => brand.get(x.brand_id) ?? null), home?.brand_id ? brand.get(home.brand_id) ?? null : null]),
    boss: boss ? { ...personView(d, keyOf(boss)), chart: !!viaChart } : text(p?.manager) ? { pid: null, name: text(p?.manager)!, avatar: out?.avatar_url ?? null, title: text(out?.job_title), branch: "", chart: false } : null,
    team: team.map((e) => personView(d, keyOf(e))).sort((a, b) => a.name.localeCompare(b.name, "th")).slice(0, 100), groups: groups.map((g) => ({ id: g.id, title: g.title ?? "" })),
    phone: text(me?.phone), mine: me && who.key === c.key && c.actor === me.id && c.can.edit ? { nick: nickOf(me), full: fullOf(me), own: !!ownPhoto(me.photo_url) } : null,
    email: c.can.contact || who.key === c.key ? mail : null, ...(c.can.presence ? { seen: on } : {}),
  };
}

/** แก้โปรไฟล์ตัวเอง: nick/phone = ข้อความ (ว่าง = ลบ) · photo = data URL jpeg ที่ครอบแล้ว, null = กลับไปใช้รูปจาก Feishu, ไม่ส่ง = คงเดิม */
export async function saveMyProfile(sb: SupabaseClient, c: ChatCtx, b: { nick?: unknown; phone?: unknown; photo?: unknown }) {
  if (!c.can.edit) throw new PosError("ไม่มีสิทธิ์แก้โปรไฟล์ตัวเอง", 403);
  if (!c.actor) throw new PosError("บัญชีนี้ยังไม่อยู่ในทะเบียนพนักงาน ให้ผู้ดูแลเพิ่มก่อน", 409);
  const [was] = rows<Emp>(await sb.from("employees").select("id,first_name,last_name,nickname,phone,photo_url,email").eq("id", c.actor)); if (!was) throw new PosError("ไม่พบข้อมูลพนักงานของคุณ", 404);
  const nick = String(b.nick ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim(), phone = String(b.phone ?? "").replace(/\s+/g, " ").trim(), digits = phone.replace(/\D/g, "");
  if (nick.length > NICK_MAX) throw new PosError(`ชื่อเล่นยาวได้ไม่เกิน ${NICK_MAX} ตัวอักษร`);
  if (phone && (!/^\+?[\d\s()-]{3,24}$/.test(phone) || digits.length < 4 || digits.length > 15)) throw new PosError("เบอร์ติดต่อไม่ถูกต้อง ใส่ได้เฉพาะตัวเลข เว้นวรรค ขีด และ +");
  const set: Partial<Emp> = { nickname: nick || was.first_name, phone: phone || null };
  let put: string | null = null;
  if (typeof b.photo === "string") {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(b.photo.slice(0, GROUP_PHOTO_MAX * 2)), buf = Buffer.from(m?.[1] ?? "", "base64");
    if (buf.length < 100 || buf.length > GROUP_PHOTO_MAX || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) throw new PosError("รูปโปรไฟล์ไม่ถูกต้อง ลองเลือกรูปใหม่");
    put = `staff-photos/${crypto.randomUUID()}.jpg`;
    const up = await sb.storage.from(OWN_BUCKET).upload(put, buf, { contentType: "image/jpeg", upsert: false }); if (up.error) throw Error(up.error.message);
    set.photo_url = sb.storage.from(OWN_BUCKET).getPublicUrl(put).data.publicUrl;
  } else if (b.photo === null) set.photo_url = (await centralProfile(was.email))?.avatar_url ?? null;
  const up = await sb.from("employees").update(set).eq("id", c.actor); if (up.error) throw Error(up.error.message);
  forgetPeople();
  // รูปเก่าที่ตั้งเองไม่มีที่ไหนใช้แล้ว และลิงก์เป็นสาธารณะ → เอาออก (รูปจาก Feishu ไม่แตะ)
  const old = "photo_url" in set ? ownPhoto(was.photo_url) : null; if (old) await sb.storage.from(OWN_BUCKET).remove([old]).catch(() => undefined);
  const did = [nickOf(was) !== nick && "nickname", (text(was.phone) ?? "") !== phone && "phone", "photo_url" in set && "photo"].filter(Boolean);
  if (did.length) await sb.from("audit_logs").insert({ action: "profile_edit", actor_id: c.actor, actor_name: c.name, ref_table: "employees", ref_id: c.actor, ref_no: fullOf(was).slice(0, 80), before_data: { nickname: was.nickname }, after_data: { nickname: set.nickname, changed: did } });
}
