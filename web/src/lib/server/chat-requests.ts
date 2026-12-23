// คำขออนุมัติในแชท — อ่านอย่างเดียว: โอนสินค้า · คืน/ยกเลิกบิล · ปรับสต๊อก · ผลนับ
//   ใครเห็น: สาขาอยู่ในขอบเขต + มีสิทธิ์ดูเรื่องนั้น หรือเป็นผู้ขอ · ใครตัดสินได้: สิทธิ์อนุมัติของเรื่องนั้น + สาขาในขอบเขต + ไม่ใช่เรื่องของตัวเอง
//   การตัดสินจริงทำที่ API เดิม (ดู lib/chat-requests.ts) ซึ่งตรวจซ้ำทุกข้อ
import type { SupabaseClient } from "@supabase/supabase-js";
import { ROLE_MATRIX, isSuperadmin, type PermissionKey } from "@/lib/permissions";
import { branchesOfBrands } from "@/lib/sso/scope";
import type { AppAuthz } from "@/lib/sso/types";
import type { EmployeeRole } from "@/lib/types";
import { owConfig } from "@/lib/server/ow-gateway";
import { directory, pidOf, type ChatCtx } from "@/lib/server/chat";
import { REQ_KINDS, reqKey, type ReqCard, type ReqCards, type ReqKind, type ReqRef, type ReqStatus } from "@/lib/chat-requests";

const APPROVE: Record<ReqKind, PermissionKey> = { transfer: "transfer.approve", return: "return.approve", adjust: "inventory.adjust_approve", count: "inventory.count_approve" };
const VIEW: Record<ReqKind, PermissionKey[]> = {
  transfer: ["transfer.approve", "transfer.request", "transfer.receive"], return: ["return.approve", "return.view", "return.create"],
  adjust: ["inventory.adjust_approve", "inventory.adjust"], count: ["inventory.count_approve"],
};
const HREF: Record<ReqKind, (id: string) => string> = { transfer: (id) => `/admin/transfers?doc=${id}`, return: () => "/admin/returns", adjust: () => "/pos/adjust", count: (id) => `/admin/work/count/${id}` };

// ── ใครมีสิทธิ์อะไรที่สาขาไหน (ทั้งบริษัท · จำ 60 วินาที) ──
export type Person = { id: string; key: string; name: string; perms: Set<string>; branches: Set<string> | null };
let people: { until: number; p: Promise<Map<string, Person>> } | null = null;
const KEYS = [...new Set([...Object.values(APPROVE), ...Object.values(VIEW).flat(), "chat.use", "chat.requests"])] as PermissionKey[];
export function staffRights(sb: SupabaseClient): Promise<Map<string, Person>> {
  if (people && people.until > Date.now()) return people.p;
  const p = (async () => {
    const [e, eb, ebr, br, bb] = await Promise.all([
      sb.from("employees").select("id,email,first_name,last_name,nickname,role,data_scope,home_branch_id,permission_overrides,brand_access,status,app_access").limit(5000),
      sb.from("employee_branches").select("employee_id,branch_id").limit(20000), sb.from("employee_brands").select("employee_id,brand_id").limit(20000),
      sb.from("branches").select("id,brand_id").limit(5000), sb.from("branch_brands").select("branch_id,brand_id").limit(20000),
    ]);
    for (const r of [e, eb, ebr, br, bb]) if (r.error) throw Error(r.error.message);
    const group = (rows: Record<string, string>[], v: string) => { const m = new Map<string, string[]>(); for (const r of rows) m.set(r.employee_id, [...(m.get(r.employee_id) ?? []), r[v]]); return m; };
    const mb = group((eb.data ?? []) as never, "branch_id"), mr = group((ebr.data ?? []) as never, "brand_id");
    const pairs = [...(br.data ?? []).map((x) => ({ branch_id: x.id as string, brand_id: x.brand_id as string | null })), ...((bb.data ?? []) as { branch_id: string; brand_id: string }[])];
    const out = new Map<string, Person>();
    for (const x of (e.data ?? []) as Record<string, unknown>[]) {
      if (x.status !== "active" || x.app_access === false) continue;
      const id = String(x.id), email = String(x.email ?? "").toLowerCase(), sup = !!email && isSuperadmin(email), ov = (x.permission_overrides ?? {}) as Record<string, string>;
      const perms = new Set<string>(KEYS.filter((k) => sup || (ov[k] ? ov[k] === "allow" : ROLE_MATRIX[x.role as EmployeeRole]?.[k]?.effect === "allow")));
      const own = [...new Set([...(mb.get(id) ?? []), ...(x.home_branch_id ? [String(x.home_branch_id)] : [])])], brands = mr.get(id) ?? [];
      const branches = sup || x.data_scope === "company" ? null : x.data_scope === "brand" && brands.length ? branchesOfBrands(brands, x.brand_access as AppAuthz["brand_access"], pairs) : own;
      out.set(id, { id, key: email || `emp:${id}`, name: String(x.nickname || [x.first_name, x.last_name].filter(Boolean).join(" ") || "—"), perms, branches: branches && new Set(branches) });
    }
    return out;
  })();
  people = { until: Date.now() + 60_000, p };
  p.catch(() => { people = null; });
  return p;
}
export const forgetRights = () => { people = null; };
const sees = (p: Person, b: string) => p.branches === null || p.branches.has(b);

// ── แถวกลาง ก่อนตัดตามสิทธิ์คนดู ──
type Raw = ReqRef & { no: string; status: ReqStatus; branch: string; to?: string; by: string | null; at: string; reason?: string; note?: string | null; amount?: number; lines: ReqCard["lines"]; more?: number; counted?: number; counters?: string[]; decidedBy?: string | null; decidedAt?: string | null; decidedNote?: string | null };
type Filter = { ids?: string[]; pending?: boolean; by?: string; branches?: string[] | null };
const src = () => { try { return owConfig().source; } catch { return null; } };
const rowsOf = <T,>(r: { data: unknown; error: { message: string } | null }): T[] => { if (r.error) throw Error(r.error.message); return (r.data ?? []) as T[]; };
const since = () => new Date(Date.now() - 7 * 86400_000).toISOString();

async function load(sb: SupabaseClient, kind: ReqKind, f: Filter): Promise<Raw[]> {
  if (f.branches && !f.branches.length && !f.by && !f.ids) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cut = (q: any, id: string, pend: string, by: string, at: string, branch = "branch_id") => {
    if (f.ids) q = q.in(id, f.ids);
    if (f.pending) q = q.eq("status", pend);
    if (f.by) q = q.eq(by, f.by).or(`${at}.gte.${since()},status.eq.${pend}`);
    if (f.branches) q = q.in(branch, f.branches);
    return q.order(at, { ascending: false }).limit(60);
  };
  if (kind === "transfer") {
    const s = src(); if (!s) return [];
    type T = { pos_transfer_id: string; transfer_no: string; from_branch_id: string; to_branch_id: string; status: string; created_at: string; updated_at: string; pos_snapshot: { requested_by?: string; approved_by?: string; approval_note?: string; note?: string; items?: { sku: string; name: string; qty_requested: number }[] } };
    const r = rowsOf<T>(await cut(sb.from("pos_ow_transfers").select("pos_transfer_id,transfer_no,from_branch_id,to_branch_id,status,created_at,updated_at,pos_snapshot").eq("source", s), "pos_transfer_id", "pending_approval", "pos_snapshot->>requested_by", "created_at", "from_branch_id"));
    return r.map((t) => { const p = t.pos_snapshot ?? {}, st: ReqStatus = t.status === "pending_approval" || t.status === "draft" ? "pending" : t.status === "rejected" ? "rejected" : t.status === "cancelled" ? "cancelled" : "approved";
      return { kind, id: t.pos_transfer_id, no: t.transfer_no, status: st, branch: t.from_branch_id, to: t.to_branch_id, by: p.requested_by ?? null, at: t.created_at, note: p.note, lines: (p.items ?? []).map((i) => ({ sku: i.sku, name: i.name, qty: Number(i.qty_requested) })),
        ...(st !== "pending" ? { decidedBy: p.approved_by ?? null, decidedAt: null, decidedNote: p.approval_note ?? null } : {}) }; });
  }
  if (kind === "return") {
    type R = { id: string; return_no: string; kind: string; type: string; status: string; branch_id: string; requested_by: string | null; approved_by: string | null; approved_at: string | null; decided_note: string | null; reason_note: string | null; refund_amount: number; created_at: string; needs_approval: boolean | null };
    const r = rowsOf<R>(await cut(sb.from("returns").select("id,return_no,kind,type,status,branch_id,requested_by,approved_by,approved_at,decided_note,reason_note,refund_amount,created_at,needs_approval"), "id", "pending_approval", "requested_by", "created_at"));
    const it = r.length ? rowsOf<{ return_id: string; sku: string; name: string; qty: number }>(await sb.from("return_items").select("return_id,sku,name,qty").in("return_id", r.map((x) => x.id)).limit(1000)) : [];
    return r.map((x) => ({ kind, id: x.id, no: x.return_no, status: x.status === "pending_approval" ? "pending" : x.status === "rejected" ? "rejected" : x.status === "cancelled" ? "cancelled" : "approved", branch: x.branch_id, by: x.requested_by, at: x.created_at,
      reason: x.kind === "void" ? "void" : x.type === "exchange" ? "exchange" : "return", note: x.reason_note, amount: Number(x.refund_amount), lines: it.filter((i) => i.return_id === x.id).map((i) => ({ sku: i.sku, name: i.name, qty: Number(i.qty) })),
      decidedBy: x.approved_by, decidedAt: x.approved_at, decidedNote: x.decided_note }));
  }
  if (kind === "adjust") {
    type A = { id: string; adj_no: string; branch_id: string; reason_code: string; note: string | null; status: string; lines: { sku: string; name: string; delta: number }[]; total_value: number; requested_by: string; requested_at: string; decided_by: string | null; decided_at: string | null; decision_note: string | null };
    const r = rowsOf<A>(await cut(sb.from("pos_stock_adjustments").select("id,adj_no,branch_id,reason_code,note,status,lines,total_value,requested_by,requested_at,decided_by,decided_at,decision_note"), "id", "pending", "requested_by", "requested_at"));
    return r.map((x) => ({ kind, id: x.id, no: x.adj_no, status: x.status as ReqStatus, branch: x.branch_id, by: x.requested_by, at: x.requested_at, reason: x.reason_code, note: x.note, amount: Number(x.total_value), lines: (x.lines ?? []).map((l) => ({ sku: l.sku, name: l.name, qty: Number(l.delta) })), decidedBy: x.decided_by, decidedAt: x.decided_at, decidedNote: x.decision_note }));
  }
  type C = { id: string; count_no: string; branch_id: string; status: string; submitted_by: string | null; submitted_at: string | null; created_by: string | null; created_at: string; approved_by: string | null; approved_at: string | null; cancelled_by: string | null; cancelled_at: string | null; cancel_reason: string | null; note: string | null };
  const r = rowsOf<C>(await cut(sb.from("pos_count_sessions").select("id,count_no,branch_id,status,submitted_by,submitted_at,created_by,created_at,approved_by,approved_at,cancelled_by,cancelled_at,cancel_reason,note"), "id", "review", "submitted_by", "created_at")).filter((x) => x.submitted_at);
  // เฉพาะรายการที่ต่าง + ใครนับ (ผู้นับตัดสินเองไม่ได้)
  const each = await Promise.all(r.map(async (x) => {
    const [d, n, who] = await Promise.all([
      sb.from("pos_count_lines").select("sku,name,variance,variance_value").eq("session_id", x.id).neq("variance", 0).order("variance_value").limit(200),
      sb.from("pos_count_lines").select("sku", { count: "exact", head: true }).eq("session_id", x.id),
      sb.from("pos_count_lines").select("count1_by,count2_by").eq("session_id", x.id).limit(5000),
    ]);
    return { diff: rowsOf<{ sku: string; name: string; variance: number; variance_value: number }>(d), n: n.count ?? 0, who: [...new Set(rowsOf<{ count1_by: string | null; count2_by: string | null }>(who).flatMap((l) => [l.count1_by, l.count2_by]).filter(Boolean))] as string[] };
  }));
  return r.map((x, i) => ({ kind, id: x.id, no: x.count_no, status: x.status === "review" ? "pending" : x.status === "approved" ? "approved" : x.status === "cancelled" ? "rejected" : "cancelled", branch: x.branch_id, by: x.submitted_by ?? x.created_by, at: x.submitted_at!, note: x.note,
    amount: each[i].diff.reduce((s, l) => s + Number(l.variance_value ?? 0), 0), counted: each[i].n, counters: each[i].who, lines: each[i].diff.map((l) => ({ sku: l.sku, name: l.name, qty: Number(l.variance) })),
    decidedBy: x.approved_by ?? x.cancelled_by, decidedAt: x.approved_at ?? x.cancelled_at, decidedNote: x.cancel_reason }));
}

const self = (r: Raw, emp: string) => (r.kind === "adjust" ? r.by === emp : r.kind === "count" ? !!r.counters?.includes(emp) : false);
const mayDecide = (r: Raw, p: Person) => p.perms.has(APPROVE[r.kind]) && sees(p, r.branch) && !self(r, p.id);
const maySee = (r: Raw, p: Person) => r.by === p.id || ((sees(p, r.branch) || (!!r.to && sees(p, r.to))) && VIEW[r.kind].some((k) => p.perms.has(k)));

async function view(sb: SupabaseClient, rows: Raw[], me: Person, staff: Map<string, Person>): Promise<ReqCard[]> {
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap((r) => [r.branch, r.to]).filter(Boolean))] as string[];
  const names = new Map(rowsOf<{ id: string; name: string; name_th: string | null }>(await sb.from("branches").select("id,name,name_th").in("id", ids)).map((b) => [b.id, b.name_th || b.name]));
  const gone = [...new Set(rows.flatMap((r) => [r.by, r.decidedBy]).filter((x): x is string => !!x && !staff.has(x)))];
  const extra = gone.length ? new Map(rowsOf<{ id: string; first_name: string; last_name: string | null; nickname: string | null }>(await sb.from("employees").select("id,first_name,last_name,nickname").in("id", gone)).map((e) => [e.id, e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ")])) : new Map<string, string>();
  const nm = (id?: string | null) => (id ? staff.get(id)?.name ?? extra.get(id) ?? null : null);
  return rows.map((r) => {
    // คนที่ดูแลสาขานั้นโดยตรงขึ้นก่อนคนที่เห็นทั้งบริษัท
    const ap = r.status === "pending" ? [...staff.values()].filter((p) => mayDecide(r, p)).sort((a, b) => (a.branches?.size ?? 9999) - (b.branches?.size ?? 9999) || a.name.localeCompare(b.name, "th")) : [];
    const { counters: _c, lines, by, branch, to, note, decidedBy, more: _m, ...rest } = r;
    return { ...rest, branch: names.get(branch) ?? "—", ...(to ? { to: names.get(to) ?? "—" } : {}), by: nm(by), mine: by === me.id, note: note ?? undefined, lines: lines.slice(0, 6), more: Math.max(0, lines.length - 6), can: r.status === "pending" && mayDecide(r, me), self: self(r, me.id),
      approvers: ap.filter((p) => p.perms.has("chat.use")).slice(0, 5).map((p) => ({ pid: pidOf(p.key), name: p.name })), approversMore: Math.max(0, ap.length - 5), decidedBy: nm(decidedBy), href: HREF[r.kind](r.id) };
  });
}

const meOf = async (sb: SupabaseClient, c: ChatCtx) => { const staff = await staffRights(sb); return { staff, me: c.actor ? staff.get(c.actor) ?? null : null }; };
const waitingFor = async (sb: SupabaseClient, p: Person) => (await Promise.all(REQ_KINDS.filter((k) => p.perms.has(APPROVE[k])).map((k) => load(sb, k, { pending: true, branches: p.branches && [...p.branches] })))).flat().filter((r) => mayDecide(r, p));
const byNew = (a: { at: string }, b: { at: string }) => b.at.localeCompare(a.at);

/** กล่องคำขอของฉัน: รอฉันตัดสิน · ที่ฉันขอ (ที่ยังค้างทั้งหมด + ที่ตัดสินแล้ว 7 วันล่าสุด) */
export async function myRequests(sb: SupabaseClient, c: ChatCtx): Promise<{ wait: ReqCard[]; mine: ReqCard[] }> {
  const { staff, me } = await meOf(sb, c); if (!me) return { wait: [], mine: [] };
  const [w, m] = await Promise.all([waitingFor(sb, me), Promise.all(REQ_KINDS.map((k) => load(sb, k, { by: me.id }))).then((x) => x.flat())]);
  const cards = await view(sb, [...w, ...m.filter((r) => !w.some((x) => reqKey(x) === reqKey(r)))], me, staff);
  return { wait: cards.filter((r) => r.can).sort(byNew), mine: cards.filter((r) => r.mine).sort(byNew) };
}
/** ป้ายแจ้งเตือน: เรื่องที่รอฉัน + เรื่องของฉันที่ตัดสินแล้ว (เลขที่เท่านั้น) */
export async function requestPulse(sb: SupabaseClient, c: ChatCtx) {
  const r = await myRequests(sb, c), s = (x: ReqCard) => ({ kind: x.kind, id: x.id, no: x.no, at: x.at, by: x.by, status: x.status });
  return { wait: r.wait.map(s), done: r.mine.filter((x) => x.status !== "pending").map(s) };
}
/** ในห้องคู่: เรื่องที่ค้างอยู่กับคนนี้ (เฉพาะที่ฉันมีสิทธิ์เห็น) */
export async function requestsWith(sb: SupabaseClient, c: ChatCtx, pid: string): Promise<ReqCard[]> {
  const { staff, me } = await meOf(sb, c); if (!me) return [];
  const d = await directory(sb), key = d.byPid.get(pid)?.key, other = key ? [...staff.values()].find((p) => p.key === key) : undefined; if (!other) return [];
  return (await view(sb, (await waitingFor(sb, other)).filter((r) => maySee(r, me)), me, staff)).sort(byNew);
}
/** สถานะล่าสุดของการ์ดในข้อความ — ไม่มีสิทธิ์/ไม่พบ = null */
export async function requestCards(sb: SupabaseClient, c: ChatCtx, refs: ReqRef[]): Promise<ReqCards> {
  const out: ReqCards = Object.fromEntries(refs.map((r) => [reqKey(r), null])), { staff, me } = await meOf(sb, c);
  if (!me || !refs.length) return out;
  const rows = (await Promise.all(REQ_KINDS.map((k) => { const ids = [...new Set(refs.filter((r) => r.kind === k).map((r) => r.id))]; return ids.length ? load(sb, k, { ids }) : []; }))).flat().filter((r) => maySee(r, me));
  for (const x of await view(sb, rows, me, staff)) out[reqKey(x)] = x;
  return out;
}

// ── กลุ่มสำเร็จรูป: ทีมสาขา · ผู้อนุมัติของสาขา ──
export async function teamSuggest(sb: SupabaseClient, c: ChatCtx): Promise<{ key: string; name: string; kind: "branch" | "approvers"; pids: string[] }[]> {
  const { staff, me } = await meOf(sb, c); if (!me) return [];
  const [br, em] = await Promise.all([sb.from("branches").select("id,name,name_th").limit(5000), sb.from("employees").select("id,home_branch_id").limit(5000)]);
  const home = new Map(rowsOf<{ id: string; home_branch_id: string | null }>(em).map((e) => [e.id, e.home_branch_id])), out: Awaited<ReturnType<typeof teamSuggest>> = [], chat = [...staff.values()].filter((p) => p.id !== me.id && p.perms.has("chat.use"));
  const mine = home.get(me.id);
  for (const b of rowsOf<{ id: string; name: string; name_th: string | null }>(br).filter((x) => sees(me, x.id)).sort((a, z) => Number(z.id === mine) - Number(a.id === mine) || (a.name_th || a.name).localeCompare(z.name_th || z.name, "th"))) {
    const team = chat.filter((p) => home.get(p.id) === b.id), name = b.name_th || b.name;
    if (team.length) out.push({ key: `b:${b.id}`, name, kind: "branch", pids: team.map((p) => pidOf(p.key)) });
    if (b.id === mine) { const ap = chat.filter((p) => sees(p, b.id) && Object.values(APPROVE).some((k) => p.perms.has(k))); if (ap.length) out.push({ key: `a:${b.id}`, name, kind: "approvers", pids: ap.map((p) => pidOf(p.key)) }); }
  }
  return out.slice(0, 40);
}
