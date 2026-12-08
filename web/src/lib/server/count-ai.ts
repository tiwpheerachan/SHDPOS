// =====================================================================
// AI สืบหาสาเหตุผลต่างของรอบนับ (0146) — ใช้ร่วม /api/admin/count-plans และ /api/pos/count-runs (ผู้เรียกตรวจสิทธิ์/สาขาก่อน)
//   1) รวบรวมหลักฐานรายสินค้าที่ต่าง (อ่านอย่างเดียว ไม่เขียนสต๊อก):
//      • สมุดสต๊อก (stock_movements) ช่วงเปิดรอบ → หลังนับ: เทียบ "เวลาที่บันทึกเข้าระบบ" (created_at) กับ "เวลาที่นับ" (count1_at/count2_at)
//        ยอดระบบ sys1/sys2 = qty_on_hand ณ วินาทีที่กดบันทึกยอดนับรายการนั้น (cut-off รายบรรทัด — ดู pos_count_record ใน 0072)
//        → รายการที่บันทึกก่อนเวลานับ "รวมอยู่ในยอดระบบแล้ว" · ที่บันทึกหลังเวลานับ "ไม่รวม" · บิลออฟไลน์ (occurred_at ก่อนนับ แต่ created_at หลังนับ) = ของออกไปแล้วแต่ระบบยังไม่ตัด
//      • ใบโอนค้าง (transfers) · ของพักตรวจ/กัน/จอง (stock_levels, pos_stock_holds) · ขายก่อนออกบิล (pos_deferred_sales) · รอลูกค้ารับ (pos_order_pickups)
//      • SN (sn_check): ขายแล้วแต่ยังอยู่ · อยู่สาขาอื่น · ผิดรุ่น · หาย (ตำแหน่ง/เวลาที่เห็นล่าสุด) · ยอดคลังกลาง (OneWarehouse) · ผลนับครั้งก่อน (ต่างซ้ำ?) · การนับซ้ำ
//   2) กฎตายตัว → findings (ระดับ · ความมั่นใจ · หลักฐานอ้างอิงเลขบิล/ใบโอน)
//   3) aiJson() ด้วยข้อเท็จจริงที่ไม่มีข้อมูลส่วนบุคคล (ไม่มีชื่อพนักงาน/ลูกค้า/ต้นทุน) → สรุปสั้น + จัดอันดับสาเหตุ + ขั้นต่อไป
//      ไม่มีคีย์/AI ล้ม → สรุปจากแม่แบบ · ผลเก็บใน pos_count_ai (แคชตาม fingerprint ของรอบ)
// =====================================================================
import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aiJson, aiProvider } from "@/lib/server/ai-text";
import { owCentral } from "@/lib/server/count-central";

export type T3 = [string, string, string];
export type EvKind = "bill" | "transfer" | "count" | "sn" | "deferred" | "pickup" | "movement" | "hold" | "central";
export type Evidence = { kind: EvKind; ref: string; label: T3; at?: string | null };
export type Severity = "high" | "medium" | "low";
export type Finding = { code: string; severity: Severity; confidence: number; text: T3; evidence: Evidence[]; explains?: number | null };
export type ProductCase = {
  product_id: string; sku: string | null; name: string | null; track_serial: boolean;
  sys: number | null; counted: number | null; diff: number; count_at: string | null; counted_by: string | null; recount: { c1: number | null; c2: number | null } | null;
  findings: Finding[]; confidence: number; cause: T3; likelihood: number; ai: boolean;
};
export type CountAi = {
  session_id: string; run_id: string | null; count_no: string; branch_name: string; generated_at: string; provider: string | null; fingerprint: string;
  summary: T3; next_steps: T3[]; products: ProductCase[]; totals: { lines: number; plus: number; minus: number; explained: number };
  stale?: boolean;
};

const BKK = 7 * 3600_000;
const fmt = (iso: string | null | undefined) => (iso ? `${new Date(Date.parse(iso) + BKK).toISOString().slice(8, 10)}/${new Date(Date.parse(iso) + BKK).toISOString().slice(5, 7)} ${new Date(Date.parse(iso) + BKK).toISOString().slice(11, 16)}` : "—");
const n = (v: unknown) => (v == null ? null : Number(v));
const q = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
const THAI = /[฀-๿]/;
const one = (s: unknown, max = 600) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
const empName = (e: Record<string, unknown>) => (e.nickname as string) || [e.first_name, e.last_name].filter(Boolean).join(" ");

const SUBMITTED = ["review", "recount", "approved"];

/** fingerprint ของรอบ — เปลี่ยนเมื่อสถานะ/ยอดนับ/เวลานับเปลี่ยน (ผลเก่า = ล้าสมัย) */
export async function countFingerprint(sb: SupabaseClient, sessionId: string) {
  const [s, ls] = await Promise.all([
    sb.from("pos_count_sessions").select("status,version").eq("id", sessionId).single(),
    sb.from("pos_count_lines").select("product_id,variance,count1,count2,count1_at,count2_at,skipped").eq("session_id", sessionId).order("product_id").limit(5000),
  ]);
  if (s.error) throw new Error(s.error.message);
  const h = createHash("md5").update(`${s.data.status}|${s.data.version}|`);
  for (const l of ls.data ?? []) h.update(`${l.product_id}:${l.variance}:${l.count1}:${l.count2}:${l.count1_at}:${l.count2_at}:${l.skipped};`);
  return h.digest("hex");
}

/** ผลที่เก็บไว้ (null = ยังไม่เคยวิเคราะห์) + stale ถ้ารอบเปลี่ยนหลังวิเคราะห์ */
export async function cachedCountAi(sb: SupabaseClient, sessionId: string): Promise<CountAi | null> {
  const r = await sb.from("pos_count_ai").select("fingerprint,result").eq("session_id", sessionId).maybeSingle();
  if (r.error || !r.data) return null;
  const fp = await countFingerprint(sb, sessionId);
  return { ...(r.data.result as CountAi), stale: fp !== r.data.fingerprint };
}

type Line = Record<string, unknown>;
type Mv = { product_id: string; type: string; qty_delta: number; ref_table: string | null; ref_id: string | null; ref_no: string | null; occurred_at: string; created_at: string; serial_id: string | null };

const MV_LABEL: Record<string, T3> = {
  sale: ["ขาย", "sale", "销售"], return: ["รับคืน", "return", "退货"], exchange_in: ["เปลี่ยนสินค้า (รับเข้า)", "exchange in", "换货入"], exchange_out: ["เปลี่ยนสินค้า (ออก)", "exchange out", "换货出"],
  receive: ["รับสินค้าเข้า", "goods receipt", "收货"], transfer_out: ["โอนออก", "transfer out", "调出"], transfer_in: ["รับโอนเข้า", "transfer in", "调入"],
  count_adjust: ["ปรับจากการนับ", "count adjustment", "盘点调整"], damage: ["ของเสีย", "damage", "损坏"], claim_out: ["ส่งเคลม", "claim out", "送修"], claim_in: ["รับเคลมคืน", "claim in", "修回"],
  manual_adjust: ["ปรับยอดมือ", "manual adjustment", "手工调整"], opening: ["ยอดยกมา", "opening", "期初"],
};
const evKind = (t: string): EvKind => (["sale", "return", "exchange_in", "exchange_out"].includes(t) ? "bill" : t.startsWith("transfer") ? "transfer" : "movement");

/** วิเคราะห์ใหม่ (เรียก AI ถ้ามีคีย์) แล้วบันทึกแคช */
export async function analyzeCount(sb: SupabaseClient, sessionId: string, actorId: string | null): Promise<CountAi> {
  const s = (await sb.from("pos_count_sessions").select("id,count_no,branch_id,status,mode,count_kind,ow_linked,created_at,submitted_at,approved_at,run_id").eq("id", sessionId).single());
  if (s.error) throw new Error(s.error.message);
  const sess = s.data as Record<string, unknown>;
  if (!SUBMITTED.includes(sess.status as string)) throw new Error("count_not_submitted");
  const branch = sess.branch_id as string;
  const fingerprint = await countFingerprint(sb, sessionId);
  const [linesR, brR] = await Promise.all([
    sb.from("pos_count_lines").select("product_id,sku,name,track_serial,snapshot_qty,sys1,sys2,final_sys,count1,count2,final_qty,variance,skipped,count1_by,count1_at,count2_by,count2_at,sn_check,missing_sns").eq("session_id", sessionId).limit(5000),
    sb.from("branches").select("id,name,name_th").eq("id", branch).maybeSingle(),
  ]);
  if (linesR.error) throw new Error(linesR.error.message);
  const branchName = ((brR.data?.name_th as string) || (brR.data?.name as string)) ?? "";
  const all = (linesR.data ?? []) as Line[];
  const diffOf = (l: Line) => {
    if (l.skipped) return 0;
    if (l.variance != null) return Number(l.variance);
    const c = n(l.count2 ?? l.count1), sy = n(l.sys2 ?? l.sys1);
    return c != null && sy != null ? c - sy : 0;
  };
  const snBad = (l: Line) => Array.isArray(l.sn_check) && (l.sn_check as { verdict?: string }[]).some((x) => x.verdict && x.verdict !== "match");
  const lines = all.filter((l) => diffOf(l) !== 0 || snBad(l)).sort((a, b) => Math.abs(diffOf(b)) - Math.abs(diffOf(a))).slice(0, 60);
  const P = lines.map((l) => l.product_id as string);

  const created = sess.created_at as string;
  const lastCount = lines.reduce((m, l) => Math.max(m, Date.parse(((l.count2_at ?? l.count1_at) as string) ?? created)), Date.parse(created));
  const winTo = new Date(Math.max(lastCount + 24 * 3600_000, Date.parse((sess.submitted_at as string) ?? created))).toISOString();
  const winFrom = new Date(Date.parse(created) - 2 * 3600_000).toISOString();

  const none = { data: [] as Record<string, unknown>[] };
  const [mvR, trItems, lvR, holdR, defR, pkR, prevS] = P.length ? await Promise.all([
    sb.from("stock_movements").select("product_id,type,qty_delta,ref_table,ref_id,ref_no,occurred_at,created_at,serial_id").eq("branch_id", branch).in("product_id", P)
      .or(`occurred_at.gte.${winFrom},created_at.gte.${winFrom}`).lte("occurred_at", winTo).order("created_at").limit(3000),
    sb.from("transfer_items").select("transfer_id,product_id,qty_requested,qty_shipped,qty_received").in("product_id", P).limit(3000),
    sb.from("stock_levels").select("product_id,qty_on_hand,qty_reserved,qty_reserved_order,qty_quarantine,qty_held").eq("branch_id", branch).in("product_id", P),
    sb.from("pos_stock_holds").select("product_id,qty,reason,status,created_at").eq("branch_id", branch).in("product_id", P).eq("status", "active"),
    sb.from("pos_deferred_sales").select("id,state,delivered,occurred_at,draft,reserved_items").eq("branch_id", branch).eq("state", "pending").limit(500),
    sb.from("pos_order_pickups").select("order_id,status,items,created_at").eq("branch_id", branch).in("status", ["pending", "partial"]).limit(1000),
    sb.from("pos_count_sessions").select("id,count_no,created_at,status").eq("branch_id", branch).neq("id", sessionId).in("status", ["approved", "review", "recount"]).order("created_at", { ascending: false }).limit(40),
  ]) : [none, none, none, none, none, none, none];

  const mvs = ((mvR.data ?? []) as unknown as Mv[]).filter((m) => !(m.type === "count_adjust" && m.ref_id === sessionId));
  // ใบโอนที่ยังไม่จบ ของสาขานี้
  const trIds = [...new Set(((trItems.data ?? []) as Record<string, unknown>[]).map((x) => x.transfer_id as string))];
  const trR = trIds.length ? await sb.from("transfers").select("id,transfer_no,from_branch_id,to_branch_id,status,shipped_at,received_at,created_at").in("id", trIds.slice(0, 900))
    .or(`from_branch_id.eq.${branch},to_branch_id.eq.${branch}`).in("status", ["approved", "picking", "packed", "shipped", "in_transit", "partial_received"]) : none;
  const TR = new Map(((trR.data ?? []) as Record<string, unknown>[]).map((t) => [t.id as string, t]));
  const LV = new Map(((lvR.data ?? []) as Record<string, unknown>[]).map((x) => [x.product_id as string, x]));
  // บิลรอรับของ (ไม่ดึงชื่อ/เบอร์ลูกค้า)
  const pickups = (pkR.data ?? []) as Record<string, unknown>[];
  const pkOrders = pickups.map((p) => p.order_id as string);
  const ordR = pkOrders.length ? await sb.from("orders").select("id,order_no").in("id", pkOrders.slice(0, 900)) : none;
  const ORD = new Map(((ordR.data ?? []) as Record<string, unknown>[]).map((o) => [o.id as string, o.order_no as string]));
  // ผลนับครั้งก่อน
  const prevSess = (prevS.data ?? []) as Record<string, unknown>[];
  const prevL = prevSess.length && P.length ? await sb.from("pos_count_lines").select("session_id,product_id,variance,skipped").in("session_id", prevSess.map((x) => x.id as string)).in("product_id", P).limit(5000) : none;
  const PS = new Map(prevSess.map((x) => [x.id as string, x]));
  // คนนับ (ชื่อใช้แสดงในหน้า — ไม่ส่งให้ AI)
  const people = [...new Set(lines.flatMap((l) => [l.count1_by, l.count2_by]).filter(Boolean) as string[])];
  const empR = people.length ? await sb.from("employees").select("id,first_name,last_name,nickname").in("id", people) : none;
  const E = new Map(((empR.data ?? []) as Record<string, unknown>[]).map((e) => [e.id as string, empName(e)]));
  // SN หาย: ตำแหน่ง/สถานะล่าสุด
  const missing = [...new Set(lines.flatMap((l) => ((l.missing_sns as string[]) ?? [])))].slice(0, 300);
  const serR = missing.length ? await sb.from("serials").select("id,serial_no,product_id,branch_id,status,sold_order_id,updated_at").in("serial_no", missing) : none;
  const SER = new Map(((serR.data ?? []) as Record<string, unknown>[]).map((x) => [String(x.serial_no).toUpperCase().trim(), x]));
  const serIds = ((serR.data ?? []) as Record<string, unknown>[]).map((x) => x.id as string);
  const lastMvR = serIds.length ? await sb.from("stock_movements").select("serial_id,type,ref_no,branch_id,occurred_at").in("serial_id", serIds).order("occurred_at", { ascending: false }).limit(1000) : none;
  const LASTMV = new Map<string, Record<string, unknown>>();
  for (const m of (lastMvR.data ?? []) as Record<string, unknown>[]) if (!LASTMV.has(m.serial_id as string)) LASTMV.set(m.serial_id as string, m);
  const soldIds = [...new Set(((serR.data ?? []) as Record<string, unknown>[]).map((x) => x.sold_order_id as string).filter(Boolean))];
  const brIds = [...new Set([...((serR.data ?? []) as Record<string, unknown>[]).map((x) => x.branch_id as string), ...((lastMvR.data ?? []) as Record<string, unknown>[]).map((x) => x.branch_id as string), ...[...TR.values()].flatMap((t) => [t.from_branch_id as string, t.to_branch_id as string])].filter(Boolean))];
  const [soldR, bnR] = await Promise.all([
    soldIds.length ? sb.from("orders").select("id,order_no").in("id", soldIds) : Promise.resolve(none),
    brIds.length ? sb.from("branches").select("id,name,name_th").in("id", brIds) : Promise.resolve(none),
  ]);
  const SOLD = new Map(((soldR.data ?? []) as Record<string, unknown>[]).map((o) => [o.id as string, o.order_no as string]));
  const BN = new Map(((bnR.data ?? []) as Record<string, unknown>[]).map((b) => [b.id as string, ((b.name_th as string) || (b.name as string)) ?? ""]));
  // ยอดคลังกลาง (ถ้าผูก) — จำกัดเวลา ไม่ให้หน้าค้าง
  let central = new Map<string, number | null>();
  if (sess.ow_linked) {
    try {
      const c = await Promise.race([owCentral(sessionId, branch, true), new Promise<null>((r) => setTimeout(() => r(null), 9000))]) as { ok?: boolean; items?: { product_id: string; central: number | null }[] } | null;
      if (c?.ok) central = new Map((c.items ?? []).map((x) => [x.product_id, x.central]));
    } catch { /* อ่านไม่ได้ = ไม่ใช้ */ }
  }

  const products: ProductCase[] = lines.map((l) => {
    const pid = l.product_id as string, diff = diffOf(l);
    const t = ((l.count2_at ?? l.count1_at) as string | null) ?? null, tn = t ? Date.parse(t) : Date.parse(created);
    const sys = n(l.final_sys ?? l.sys2 ?? l.sys1), counted = n(l.final_qty ?? l.count2 ?? l.count1);
    const F: Finding[] = [];
    const add = (f: Finding) => F.push(f);
    const fits = (qty: number, sign: 1 | -1) => (Math.sign(diff) === sign ? (Math.abs(diff) === qty ? 0.85 : qty > 0 && qty < Math.abs(diff) ? 0.55 : 0.3) : 0);
    const mine = mvs.filter((m) => m.product_id === pid);
    const ev = (m: Mv): Evidence => ({ kind: evKind(m.type), ref: m.ref_no ?? "", label: [`${MV_LABEL[m.type]?.[0] ?? m.type} ${m.ref_no ?? ""} (${m.qty_delta > 0 ? "+" : ""}${q(Number(m.qty_delta))}) ${fmt(m.occurred_at)}`, `${MV_LABEL[m.type]?.[1] ?? m.type} ${m.ref_no ?? ""} (${m.qty_delta > 0 ? "+" : ""}${q(Number(m.qty_delta))}) ${fmt(m.occurred_at)}`, `${MV_LABEL[m.type]?.[2] ?? m.type} ${m.ref_no ?? ""} (${m.qty_delta > 0 ? "+" : ""}${q(Number(m.qty_delta))}) ${fmt(m.occurred_at)}`], at: m.occurred_at });

    // (1) บันทึกเข้าระบบหลังเวลานับ แต่เกิดจริงก่อนนับ (บิลออฟไลน์/ซิงก์ช้า) → ยอดระบบตอนนับยังไม่รวม
    const late = mine.filter((m) => Date.parse(m.created_at) > tn && Date.parse(m.occurred_at) <= tn);
    if (late.length) {
      const net = late.reduce((s2, m) => s2 + Number(m.qty_delta), 0);
      const c = fits(Math.abs(net), net < 0 ? -1 : 1);
      if (net !== 0) add({ code: "late_sync", severity: c >= 0.8 ? "high" : c ? "medium" : "low", confidence: c || 0.25, explains: c ? net : null,
        text: [`มีรายการที่เกิดก่อนนับ แต่เข้าระบบหลังนับ (เช่น บิลออฟไลน์ซิงก์ช้า) รวม ${net > 0 ? "+" : ""}${q(net)} ชิ้น — ตอนนับของ${net < 0 ? "ออกไปแล้วแต่ระบบยังไม่ตัด" : "เข้ามาแล้วแต่ระบบยังไม่บวก"} จึงเห็นผลต่าง${c >= 0.8 ? " (อธิบายผลต่างได้ครบ)" : ""}`,
          `Movements that happened before the count but reached the system after it (e.g. an offline bill synced late) total ${net > 0 ? "+" : ""}${q(net)} — at count time the system had not ${net < 0 ? "deducted" : "added"} them${c >= 0.8 ? " (fully explains the variance)" : ""}`,
          `有发生在盘点前但盘点后才进入系统的记录（如离线账单延迟同步），合计 ${net > 0 ? "+" : ""}${q(net)} 件 — 盘点时系统尚未${net < 0 ? "扣减" : "增加"}${c >= 0.8 ? "（可完全解释差异）" : ""}`],
        evidence: late.map(ev) });
    }
    // (2) บันทึกในระบบไม่นานก่อนกดบันทึกยอดนับ (≤60 นาที) → รวมในยอดระบบแล้ว ถ้าเดินนับก่อนรายการนี้ ผลจะต่างตามนั้น
    const near = mine.filter((m) => { const c2 = Date.parse(m.created_at); return c2 <= tn && c2 >= tn - 3600_000 && c2 >= Date.parse(created) - 600_000 && Date.parse(m.occurred_at) >= tn - 3600_000; });
    if (near.length) {
      const net = near.reduce((s2, m) => s2 + Number(m.qty_delta), 0);
      const c = fits(Math.abs(net), net < 0 ? 1 : -1);
      if (net !== 0) add({ code: "during_count", severity: c >= 0.8 ? "high" : c ? "medium" : "low", confidence: c ? Math.min(0.75, c) : 0.2, explains: c ? -net : null,
        text: [`${net < 0 ? "ขาย/ของออก" : "รับของเข้า"} ${q(Math.abs(net))} ชิ้น ภายใน 1 ชม. ก่อนกดบันทึกยอดนับรายการนี้ — ยอดระบบ (cut-off ณ วินาทีที่บันทึก) รวมรายการนี้แล้ว ถ้าเดินนับก่อนรายการนี้เกิด ผลนับจะ${net < 0 ? "เกิน" : "ขาด"} ${q(Math.abs(net))} — ควรนับใหม่เฉพาะรายการนี้`,
          `${net < 0 ? "Sold / out" : "Received"} ${q(Math.abs(net))} within 1 h before this line was saved — the system qty (cut-off at save time) already includes it; if the shelf was counted before it happened the count shows ${net < 0 ? "over" : "short"} by ${q(Math.abs(net))} — recount this line`,
          `本行保存前 1 小时内${net < 0 ? "售出/出库" : "入库"} ${q(Math.abs(net))} 件 — 系统数（保存时截取）已包含；若在其发生前已点货，盘点结果会${net < 0 ? "多" : "少"} ${q(Math.abs(net))} — 建议复盘该行`],
        evidence: near.map(ev) });
    }
    // (3) บันทึกหลังนับ (ภายใน 24 ชม.) — ไม่อยู่ในยอดระบบตอนนับ ถ้าของเคลื่อนจริงก่อนนับแต่มาบันทึกทีหลัง จะอธิบายผลต่างได้
    const after = mine.filter((m) => Date.parse(m.occurred_at) > tn && Date.parse(m.occurred_at) <= tn + 24 * 3600_000);
    if (after.length) {
      const net = after.reduce((s2, m) => s2 + Number(m.qty_delta), 0);
      const c = fits(Math.abs(net), net < 0 ? -1 : 1);
      if (c) add({ code: "after_count", severity: c >= 0.8 ? "medium" : "low", confidence: Math.min(0.6, c), explains: net,
        text: [`หลังนับมี${net < 0 ? "ของออก" : "ของเข้า"} ${q(Math.abs(net))} ชิ้น (ไม่รวมในยอดระบบตอนนับ) ตรงกับผลต่าง — ถ้าของ${net < 0 ? "ออกจากร้านจริงก่อนนับ (ส่งของก่อนเปิดบิล/โอนก่อนกดส่ง)" : "มาถึงจริงก่อนนับแต่กดรับทีหลัง"} ผลต่างจะหายเมื่อปรับตามเอกสาร`,
          `After the count ${net < 0 ? "outflows" : "inflows"} of ${q(Math.abs(net))} were recorded (not in the count-time system qty) matching the variance — if the goods ${net < 0 ? "physically left before the count (handed over before billing / shipped before confirming)" : "arrived before the count but were received later"}, the documents explain it`,
          `盘点后记录了${net < 0 ? "出库" : "入库"} ${q(Math.abs(net))} 件（不含在盘点时系统数中），与差异一致 — 若货物${net < 0 ? "在盘点前已实际离店（先交货后开单/先发后确认）" : "在盘点前已到店但稍后才收货"}，则单据可解释差异`],
        evidence: after.map(ev) });
    }
    // (4) ใบโอนค้าง
    for (const it of ((trItems.data ?? []) as Record<string, unknown>[]).filter((x) => x.product_id === pid)) {
      const tr = TR.get(it.transfer_id as string); if (!tr) continue;
      const inbound = tr.to_branch_id === branch, st = tr.status as string;
      const shipped = Number(it.qty_shipped ?? 0), recv = Number(it.qty_received ?? 0), reqd = Number(it.qty_requested ?? 0);
      const other = BN.get((inbound ? tr.from_branch_id : tr.to_branch_id) as string) ?? "";
      const evd: Evidence = { kind: "transfer", ref: tr.transfer_no as string, label: [`ใบโอน ${tr.transfer_no} · ${inbound ? "เข้าจาก" : "ออกไป"} ${other} · ${st}`, `Transfer ${tr.transfer_no} · ${inbound ? "in from" : "out to"} ${other} · ${st}`, `调拨单 ${tr.transfer_no} · ${inbound ? "来自" : "调往"} ${other} · ${st}`], at: (tr.shipped_at ?? tr.created_at) as string };
      if (inbound && ["shipped", "in_transit", "partial_received"].includes(st)) {
        const open = Math.max(0, shipped - recv), c = fits(open, 1);
        add({ code: "transfer_in_pending", severity: c >= 0.8 ? "high" : c ? "medium" : "low", confidence: c || 0.2, explains: c ? open : null,
          text: [`ใบโอนเข้า ${tr.transfer_no} ส่งมาแล้ว ${q(open)} ชิ้นแต่ยังไม่กดรับ — ถ้าของถึงร้านและถูกนับไปแล้ว ผลนับจะเกินระบบ ให้กดรับใบโอน`, `Inbound transfer ${tr.transfer_no} has ${q(open)} shipped but not received — if the goods arrived and were counted, the count exceeds the system; receive the transfer`, `调入单 ${tr.transfer_no} 已发出 ${q(open)} 件但未收货 — 若货已到店并被盘点，实盘会多于系统；请确认收货`], evidence: [evd] });
      } else if (!inbound && ["approved", "picking", "packed"].includes(st)) {
        const qty = shipped || reqd, c = fits(qty, -1);
        add({ code: "transfer_out_packing", severity: c >= 0.8 ? "high" : c ? "medium" : "low", confidence: c || 0.2, explains: c ? -qty : null,
          text: [`ใบโอนออก ${tr.transfer_no} กำลังจัด/แพ็ก ${q(qty)} ชิ้น (ระบบยังไม่ตัด) — ถ้าแยกของไว้ในกล่องแล้วไม่ได้นับ ผลนับจะขาด ตรวจกล่องรอส่ง`, `Outbound transfer ${tr.transfer_no} is being picked/packed (${q(qty)}, not yet deducted) — if those units were set aside and not counted, the count is short; check the outgoing boxes`, `调出单 ${tr.transfer_no} 正在拣货/打包 ${q(qty)} 件（系统未扣）— 若已装箱未计入，实盘会少；请检查待发箱`], evidence: [evd] });
      } else if (!inbound && ["shipped", "in_transit"].includes(st)) {
        const c = fits(shipped, 1);
        if (c) add({ code: "transfer_out_shipped", severity: "medium", confidence: Math.min(0.6, c), explains: shipped,
          text: [`ใบโอนออก ${tr.transfer_no} กดส่งแล้ว ${q(shipped)} ชิ้น (ระบบตัดแล้ว) แต่ของอาจยังไม่ออกจากร้านจริง`, `Outbound transfer ${tr.transfer_no} was marked shipped (${q(shipped)}, already deducted) but the goods may still be in the store`, `调出单 ${tr.transfer_no} 已标记发货 ${q(shipped)} 件（已扣减），但货物可能仍在店内`], evidence: [evd] });
      }
    }
    // (5) ของพักตรวจ / กันไว้
    const lv = LV.get(pid);
    const quar = Number(lv?.qty_quarantine ?? 0), held = Number(lv?.qty_held ?? 0);
    if (quar > 0) { const c = fits(quar, -1); add({ code: "quarantine", severity: c >= 0.8 ? "medium" : "low", confidence: c ? Math.min(0.6, c) : 0.15, explains: c ? -quar : null,
      text: [`มีของพักตรวจ ${q(quar)} ชิ้น (ชำรุด/รอตรวจ) — มักเก็บแยกจากชั้นขาย ตรวจว่านับรวมหรือไม่`, `${q(quar)} unit(s) in quarantine (damaged / under inspection) — often stored apart; check whether they were counted`, `有 ${q(quar)} 件暂扣（损坏/待检）— 通常分开存放，请确认是否计入`], evidence: [] }); }
    const holds = ((holdR.data ?? []) as Record<string, unknown>[]).filter((h) => h.product_id === pid);
    const hq = holds.reduce((s2, h) => s2 + Number(h.qty ?? 0), 0) || held;
    if (hq > 0) { const c = fits(hq, -1); add({ code: "stock_hold", severity: "low", confidence: c ? Math.min(0.5, c) : 0.1, explains: c ? -hq : null,
      text: [`กันสต๊อกไว้ ${q(hq)} ชิ้น — ถ้าของที่กันถูกแยกเก็บ อาจไม่ได้นับ`, `${q(hq)} unit(s) on hold — if set aside elsewhere they may have been missed`, `已锁定 ${q(hq)} 件 — 若另行存放可能漏盘`], evidence: holds.map((h) => ({ kind: "hold" as const, ref: one(h.reason, 60), label: [`กันไว้ ${q(Number(h.qty))} · ${one(h.reason, 60)}`, `Hold ${q(Number(h.qty))} · ${one(h.reason, 60)}`, `锁定 ${q(Number(h.qty))} · ${one(h.reason, 60)}`] as T3, at: h.created_at as string })) }); }
    // (6) ขายก่อนออกบิล (ส่งของให้ลูกค้าแล้ว แต่สต๊อกยังไม่ตัด)
    let defQ = 0; const defEv: Evidence[] = [];
    for (const d of (defR.data ?? []) as Record<string, unknown>[]) {
      const items = [...(((d.draft as Record<string, unknown>)?.items as Record<string, unknown>[]) ?? [])].filter((x) => x.product_id === pid && x.kind !== "service");
      const qty = items.reduce((s2, x) => s2 + Number(x.qty ?? 0), 0);
      if (qty && d.delivered && Date.parse(d.occurred_at as string) <= tn) { defQ += qty; defEv.push({ kind: "deferred", ref: String(d.id).slice(0, 8), label: [`ขายรอออกบิล ${String(d.id).slice(0, 8)} · ส่งของแล้ว ${q(qty)} ชิ้น ${fmt(d.occurred_at as string)}`, `Deferred sale ${String(d.id).slice(0, 8)} · delivered ${q(qty)} ${fmt(d.occurred_at as string)}`, `待开单销售 ${String(d.id).slice(0, 8)} · 已交货 ${q(qty)} 件 ${fmt(d.occurred_at as string)}`], at: d.occurred_at as string }); }
    }
    if (defQ) { const c = fits(defQ, -1); add({ code: "deferred_delivered", severity: c >= 0.8 ? "high" : c ? "medium" : "low", confidence: c || 0.25, explains: c ? -defQ : null,
      text: [`ขายรอออกบิล ส่งของให้ลูกค้าแล้ว ${q(defQ)} ชิ้น แต่ยังไม่ออกบิล (สต๊อกยังไม่ตัด) — ของไม่อยู่ในร้านจริง ผลนับจึงขาด ให้ปิดบิลรอออก`, `Deferred sales delivered ${q(defQ)} unit(s) without a final bill yet (stock not deducted) — the goods are gone so the count is short; post the deferred sale`, `待开单销售已交货 ${q(defQ)} 件但未开单（未扣库存）— 实物已离店故盘少；请完成开单`], evidence: defEv }); }
    // (7) รอลูกค้ามารับ (ขายแล้ว ตัดสต๊อกแล้ว แต่ของยังอยู่ในร้าน)
    let pkQ = 0; const pkEv: Evidence[] = [];
    for (const p of pickups) {
      for (const it of ((p.items as Record<string, unknown>[]) ?? []).filter((x) => x.product_id === pid)) {
        const left = Number(it.qty ?? 0) - Number(it.picked_qty ?? 0) - Number(it.returned_qty ?? 0);
        if (left > 0 && Date.parse(p.created_at as string) <= tn) { pkQ += left; const no = ORD.get(p.order_id as string) ?? ""; pkEv.push({ kind: "pickup", ref: no, label: [`บิล ${no} รอลูกค้ามารับ ${q(left)} ชิ้น`, `Bill ${no} awaiting pickup ${q(left)}`, `账单 ${no} 待客户取货 ${q(left)} 件`], at: p.created_at as string }); }
      }
    }
    if (pkQ) { const c = fits(pkQ, 1); add({ code: "pickup_waiting", severity: c >= 0.8 ? "high" : c ? "medium" : "low", confidence: c || 0.25, explains: c ? pkQ : null,
      text: [`ของที่ขายแล้วรอลูกค้ามารับ ${q(pkQ)} ชิ้น ยังอยู่ในร้าน (สต๊อกตัดตอนขายแล้ว) — ถ้านับรวมไป ผลนับจะเกิน ควรแยกเก็บและไม่นับ`, `${q(pkQ)} sold unit(s) still in store awaiting pickup (already deducted) — counting them makes the count high; store them apart and exclude`, `已售待取货 ${q(pkQ)} 件仍在店内（销售时已扣）— 若计入会盘多；应分开存放不计入`], evidence: pkEv }); }
    // (8) SN
    const chk = Array.isArray(l.sn_check) ? (l.sn_check as Record<string, string>[]) : [];
    for (const x of chk.filter((y) => y.verdict === "sold")) {
      const waiting = pkEv.some((e) => e.ref && e.ref === x.ref);
      add({ code: waiting ? "sn_sold_pickup" : "sn_sold_present", severity: waiting ? "low" : "high", confidence: waiting ? 0.7 : 0.75, explains: null,
        text: waiting ? [`SN ${x.sn} เป็นของบิล ${x.ref} ที่รอลูกค้ามารับ — ไม่ผิดปกติ แต่ไม่ควรนับรวม`, `SN ${x.sn} belongs to bill ${x.ref} awaiting pickup — normal, but exclude it from the count`, `SN ${x.sn} 属于待取货账单 ${x.ref} — 正常，但不应计入`]
          : [`SN ${x.sn} ขายไปแล้วกับบิล ${x.ref ?? "—"} แต่เครื่องยังอยู่ในร้าน — อาจส่งมอบเครื่องผิดตัว (ลูกค้าได้ SN อื่น) ตรวจบิลและ SN ที่ส่งมอบ`, `SN ${x.sn} was sold on bill ${x.ref ?? "—"} but is still in the store — the wrong unit may have been handed over; check the bill and the delivered SN`, `SN ${x.sn} 已随账单 ${x.ref ?? "—"} 售出但仍在店内 — 可能交错了机器；请核对账单与交付的 SN`],
        evidence: x.ref ? [{ kind: "bill", ref: x.ref, label: [`บิล ${x.ref}`, `Bill ${x.ref}`, `账单 ${x.ref}`] }] : [] });
    }
    for (const x of chk.filter((y) => y.verdict === "other_branch")) add({ code: "sn_other_branch", severity: "medium", confidence: 0.6, explains: null,
      text: [`SN ${x.sn} ในระบบอยู่สาขา ${x.ref ?? "อื่น"} แต่เจอที่นี่ — อาจย้ายของโดยไม่ทำใบโอน หรือรับโอนไม่ครบ`, `SN ${x.sn} is at ${x.ref ?? "another branch"} in the system but was found here — moved without a transfer, or a transfer not fully received`, `SN ${x.sn} 系统中在 ${x.ref ?? "其他门店"}，却在此处找到 — 可能未做调拨单或收货不全`], evidence: [{ kind: "sn", ref: x.sn, label: [`SN ${x.sn} · ${x.ref ?? ""}`, `SN ${x.sn} · ${x.ref ?? ""}`, `SN ${x.sn} · ${x.ref ?? ""}`] }] });
    for (const x of chk.filter((y) => y.verdict === "wrong_product")) add({ code: "sn_wrong_product", severity: "medium", confidence: 0.6, explains: null,
      text: [`SN ${x.sn} เป็นของรุ่น ${x.other_sku ?? "อื่น"} — สแกนผิดรุ่นหรือรับเข้าผิด SKU`, `SN ${x.sn} belongs to ${x.other_sku ?? "another model"} — scanned under the wrong model or received under the wrong SKU`, `SN ${x.sn} 属于 ${x.other_sku ?? "其他型号"} — 扫错型号或入库 SKU 错误`], evidence: [{ kind: "sn", ref: x.sn, label: [`SN ${x.sn} → ${x.other_sku ?? ""}`, `SN ${x.sn} → ${x.other_sku ?? ""}`, `SN ${x.sn} → ${x.other_sku ?? ""}`] }] });
    for (const x of chk.filter((y) => y.verdict === "unknown" || y.verdict === "not_sellable")) add({ code: `sn_${x.verdict}`, severity: "low", confidence: 0.4, explains: null,
      text: x.verdict === "unknown" ? [`SN ${x.sn} ไม่มีในระบบ — สแกนผิด หรือของเข้ามาโดยไม่ได้รับเข้าระบบ`, `SN ${x.sn} isn't in the system — mis-scan, or goods arrived without being received`, `SN ${x.sn} 不在系统中 — 扫错或未入库`]
        : [`SN ${x.sn} สถานะ ${x.status} (ไม่พร้อมขาย) แต่อยู่บนชั้น`, `SN ${x.sn} is ${x.status} (not sellable) but on the shelf`, `SN ${x.sn} 状态 ${x.status}（不可售）却在货架上`], evidence: [{ kind: "sn", ref: x.sn, label: [`SN ${x.sn}`, `SN ${x.sn}`, `SN ${x.sn}`] }] });
    const miss = ((l.missing_sns as string[]) ?? []);
    if (miss.length) {
      const evs: Evidence[] = miss.slice(0, 20).map((sn) => {
        const sr = SER.get(sn.toUpperCase().trim()); const lm = sr ? LASTMV.get(sr.id as string) : undefined;
        const where = lm ? `${MV_LABEL[lm.type as string]?.[0] ?? lm.type} ${lm.ref_no ?? ""} @ ${BN.get(lm.branch_id as string) ?? ""} ${fmt(lm.occurred_at as string)}` : sr ? `${sr.status} @ ${BN.get(sr.branch_id as string) ?? ""}` : "—";
        const whereEn = lm ? `${MV_LABEL[lm.type as string]?.[1] ?? lm.type} ${lm.ref_no ?? ""} @ ${BN.get(lm.branch_id as string) ?? ""} ${fmt(lm.occurred_at as string)}` : sr ? `${sr.status} @ ${BN.get(sr.branch_id as string) ?? ""}` : "—";
        const whereZh = lm ? `${MV_LABEL[lm.type as string]?.[2] ?? lm.type} ${lm.ref_no ?? ""} @ ${BN.get(lm.branch_id as string) ?? ""} ${fmt(lm.occurred_at as string)}` : sr ? `${sr.status} @ ${BN.get(sr.branch_id as string) ?? ""}` : "—";
        return { kind: "sn" as const, ref: sn, label: [`SN ${sn} หาย · เห็นล่าสุด: ${where}`, `SN ${sn} missing · last seen: ${whereEn}`, `SN ${sn} 缺失 · 最后记录：${whereZh}`] as T3, at: (lm?.occurred_at as string) ?? null };
      });
      add({ code: "sn_missing", severity: "high", confidence: 0.6, explains: -miss.length,
        text: [`ไม่เจอ ${miss.length} SN ที่ระบบบอกว่าอยู่ในสาขา — ดูเอกสารล่าสุดของแต่ละเครื่อง (ขาย/โอน) แล้วตามหาจุดเก็บอื่น/ตัวโชว์`, `${miss.length} serial(s) the system places here weren't found — check each unit's latest document (sale/transfer) and other storage / display spots`, `有 ${miss.length} 个系统显示在店的 SN 未找到 — 查看每台最近单据（销售/调拨）并检查其他存放处/展示机`], evidence: evs });
    }
    // (9) คลังกลาง
    const cen = central.get(pid);
    if (cen != null && counted != null) {
      if (cen === counted && sys !== counted) add({ code: "central_agrees_count", severity: "medium", confidence: 0.55, explains: null,
        text: [`ยอดคลังกลาง (OneWarehouse/JST) = ${q(cen)} ตรงกับที่นับได้ — ยอด POS อาจคลาดจากคลังกลาง (มีรายการที่ไม่ได้ผ่าน POS)`, `Central stock (OneWarehouse/JST) = ${q(cen)} matches the count — the POS figure may have drifted (something bypassed POS)`, `中央仓（OneWarehouse/JST）= ${q(cen)} 与实盘一致 — POS 数可能偏差（有未经 POS 的操作）`], evidence: [{ kind: "central", ref: "OW", label: [`คลังกลาง ${q(cen)}`, `Central ${q(cen)}`, `中央仓 ${q(cen)}`] }] });
      else if (cen === sys) add({ code: "central_agrees_pos", severity: "low", confidence: 0.3, explains: null,
        text: [`ยอดคลังกลาง = ${q(cen)} ตรงกับ POS — ทั้งสองระบบตรงกัน ผลต่างน่าจะเป็นของจริงบนชั้น (หาย/นับพลาด)`, `Central = ${q(cen)} matches POS — both systems agree, so the gap is likely physical (loss or miscount)`, `中央仓 = ${q(cen)} 与 POS 一致 — 差异可能是实物问题（丢失或漏盘）`], evidence: [{ kind: "central", ref: "OW", label: [`คลังกลาง ${q(cen)}`, `Central ${q(cen)}`, `中央仓 ${q(cen)}`] }] });
    }
    // (10) นับซ้ำ
    const c1 = n(l.count1), c2 = n(l.count2);
    if (c2 != null && c1 != null) {
      if (c1 !== c2) add({ code: "recount_changed", severity: "medium", confidence: 0.45, explains: null,
        text: [`นับรอบแรก ${q(c1)} นับซ้ำ ${q(c2)} — ตัวเลขไม่นิ่ง มีโอกาสนับพลาด ควรนับอีกครั้งพร้อมพยาน`, `First count ${q(c1)}, recount ${q(c2)} — the figure isn't stable, a miscount is likely; count again with a witness`, `初盘 ${q(c1)}，复盘 ${q(c2)} — 数字不稳定，可能漏盘；请有人陪同再盘`], evidence: [{ kind: "count", ref: "recount", label: [`${q(c1)} → ${q(c2)}`, `${q(c1)} → ${q(c2)}`, `${q(c1)} → ${q(c2)}`] }] });
      else add({ code: "recount_same", severity: "low", confidence: 0.3, explains: null,
        text: [`นับซ้ำได้เท่าเดิม (${q(c2)}) — ผลต่างน่าจะเป็นของจริง ไม่ใช่นับพลาด`, `Recount gave the same figure (${q(c2)}) — the variance is probably real, not a miscount`, `复盘结果相同（${q(c2)}）— 差异可能真实存在，而非漏盘`], evidence: [] });
    }
    // (11) ผลนับครั้งก่อน
    const past = ((prevL.data ?? []) as Record<string, unknown>[]).filter((x) => x.product_id === pid && !x.skipped && x.variance != null && Number(x.variance) !== 0);
    if (past.length) {
      const same = past.filter((x) => Math.sign(Number(x.variance)) === Math.sign(diff)).length;
      add({ code: "recurring", severity: same >= 2 ? "high" : "medium", confidence: same >= 2 ? 0.6 : 0.4, explains: null,
        text: [`สินค้านี้ต่างมาแล้ว ${past.length} ครั้งในรอบก่อน ๆ ที่สาขานี้ (ทิศเดียวกัน ${same} ครั้ง) — เป็นปัญหาซ้ำ ควรตรวจกระบวนการ/จุดเก็บ/กล้อง`, `This item differed in ${past.length} earlier count(s) at this branch (${same} in the same direction) — recurring; review process, storage spots and CCTV`, `该商品在本店之前 ${past.length} 次盘点中有差异（同方向 ${same} 次）— 属反复问题，请检查流程/存放点/监控`],
        evidence: past.slice(0, 5).map((x) => { const ps = PS.get(x.session_id as string); const v = Number(x.variance); return { kind: "count" as const, ref: (ps?.count_no as string) ?? "", label: [`${ps?.count_no ?? ""} ${fmt(ps?.created_at as string)} ต่าง ${v > 0 ? "+" : ""}${q(v)}`, `${ps?.count_no ?? ""} ${fmt(ps?.created_at as string)} diff ${v > 0 ? "+" : ""}${q(v)}`, `${ps?.count_no ?? ""} ${fmt(ps?.created_at as string)} 差异 ${v > 0 ? "+" : ""}${q(v)}`] as T3, at: (ps?.created_at as string) ?? null }; }) });
    }
    if (!F.some((f) => f.confidence >= 0.4)) add({ code: "unexplained", severity: "low", confidence: 0.2, explains: null,
      text: [`ไม่พบเอกสารที่อธิบายผลต่าง ${diff > 0 ? "+" : ""}${q(diff)} — ${diff < 0 ? "ตรวจจุดเก็บอื่น ตัวโชว์ ของในกล่องรอส่ง และกล้องวงจรปิด" : "ตรวจของที่ยังไม่ได้รับเข้า/รับคืนที่ยังไม่บันทึก และสินค้าที่วางปนรุ่น"}`, `No document explains the ${diff > 0 ? "+" : ""}${q(diff)} variance — ${diff < 0 ? "check other storage, display units, outgoing boxes and CCTV" : "check unreceived deliveries, unrecorded returns and mixed-up models"}`, `没有单据可解释 ${diff > 0 ? "+" : ""}${q(diff)} 的差异 — ${diff < 0 ? "检查其他存放处、展示机、待发箱与监控" : "检查未入库到货、未登记退货及混放型号"}`], evidence: [] });
    F.sort((a, b) => b.confidence - a.confidence);
    const top = F[0];
    const by = (l.count2_by ?? l.count1_by) as string | null;
    return {
      product_id: pid, sku: (l.sku as string) ?? null, name: (l.name as string) ?? null, track_serial: !!l.track_serial, sys, counted, diff,
      count_at: t, counted_by: by ? E.get(by) ?? null : null, recount: c2 != null ? { c1, c2 } : null,
      findings: F, confidence: Math.round((top?.confidence ?? 0) * 100) / 100, cause: top?.text ?? ["—", "—", "—"], likelihood: top?.confidence ?? 0, ai: false,
    };
  });

  const totals = {
    lines: products.filter((p) => p.diff !== 0).length,
    plus: products.reduce((s2, p) => s2 + (p.diff > 0 ? p.diff : 0), 0), minus: products.reduce((s2, p) => s2 + (p.diff < 0 ? -p.diff : 0), 0),
    explained: products.filter((p) => p.confidence >= 0.55).length,
  };
  let summary = templateSummary(products, totals);
  let next = templateNext(products);
  let provider: string | null = null;

  // ── AI: ส่งเฉพาะข้อเท็จจริง (ไม่มีชื่อคน/ลูกค้า/ต้นทุน) ──
  if (products.length && aiProvider()) {
    const facts = {
      count: { mode: sess.mode, kind: sess.count_kind, status: sess.status, cutoff_rule: "system qty is captured per line at the moment the count of that line is saved (cut-off); movements saved before that are included in system qty, movements saved after are not" },
      totals,
      items: products.slice(0, 40).map((p) => ({ sku: p.sku, product: (p.name ?? "").slice(0, 60), system: p.sys, counted: p.counted, diff: p.diff, recount: p.recount,
        findings: p.findings.slice(0, 5).map((f) => ({ code: f.code, severity: f.severity, confidence: f.confidence, explains_qty: f.explains ?? null, detail: f.text[1].slice(0, 300) })) })),
    };
    const sys = "You are a retail stock-count auditor for a Thai electronics retailer. Using ONLY the facts given (rule-based findings with evidence), write a short investigation. Do not invent documents or people. Reply as JSON: {\"summary\":{\"th\":string,\"en\":string,\"zh\":string},\"items\":[{\"sku\":string,\"cause\":{\"th\":string,\"en\":string,\"zh\":string},\"likelihood\":number}],\"next_steps\":[{\"th\":string,\"en\":string,\"zh\":string}]}. summary: 2-3 sentences. items: one per SKU, the most likely cause in one sentence, likelihood 0-1 (be calibrated; unexplained = low). next_steps: at most 4 concrete actions. th = Thai, en = English only (no Thai characters), zh = Simplified Chinese only (no Thai characters). No line breaks inside strings.";
    type AiOut = { summary?: { th?: string; en?: string; zh?: string }; items?: { sku?: string; cause?: { th?: string; en?: string; zh?: string }; likelihood?: number }[]; next_steps?: { th?: string; en?: string; zh?: string }[] };
    const out = await aiJson<AiOut>(sys, JSON.stringify(facts), { timeoutMs: 30_000, maxTokens: 1800 });
    const t3 = (x: { th?: string; en?: string; zh?: string } | undefined, fb: T3): T3 => {
      const th = one(x?.th), en = one(x?.en), zh = one(x?.zh);
      return th && en && zh && !THAI.test(en) && !THAI.test(zh) ? [th, en, zh] : fb;
    };
    if (out && out.summary) {
      provider = aiProvider();
      summary = t3(out.summary, summary);
      const steps = (out.next_steps ?? []).slice(0, 4).map((x) => t3(x, ["", "", ""])).filter((x) => x[0]);
      if (steps.length) next = steps;
      const bySku = new Map((out.items ?? []).map((x) => [String(x.sku ?? ""), x]));
      for (const p of products) {
        const a = bySku.get(p.sku ?? ""); if (!a?.cause) continue;
        const c = t3(a.cause, ["", "", ""]); if (!c[0]) continue;
        p.cause = c; p.ai = true;
        const lk = Number(a.likelihood); if (Number.isFinite(lk)) p.likelihood = Math.max(0, Math.min(1, lk));
      }
    }
  }

  const result: CountAi = {
    session_id: sessionId, run_id: (sess.run_id as string) ?? null, count_no: sess.count_no as string, branch_name: branchName, generated_at: new Date().toISOString(),
    provider, fingerprint, summary, next_steps: next, products, totals,
  };
  const up = await sb.from("pos_count_ai").upsert({ session_id: sessionId, run_id: (sess.run_id as string) ?? null, branch_id: branch, fingerprint, provider, result, created_by: actorId, updated_at: new Date().toISOString() });
  if (up.error) throw new Error(up.error.message);
  return result;
}

function templateSummary(ps: ProductCase[], t: CountAi["totals"]): T3 {
  if (!ps.length) return ["ไม่มีรายการที่ต่าง", "No differing lines", "没有差异项"];
  const codes = new Map<string, number>();
  for (const p of ps) if (p.findings[0] && p.findings[0].code !== "unexplained") codes.set(p.findings[0].code, (codes.get(p.findings[0].code) ?? 0) + 1);
  const topCode = [...codes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const CN: Record<string, T3> = {
    late_sync: ["รายการเข้าระบบช้ากว่าเวลานับ", "movements recorded after the count", "盘点后才入系统的记录"], during_count: ["ขาย/รับของระหว่างนับ", "sales / receipts during the count", "盘点期间的销售/收货"],
    after_count: ["เอกสารที่บันทึกหลังนับ", "documents recorded after the count", "盘点后登记的单据"], transfer_in_pending: ["ใบโอนเข้าที่ยังไม่กดรับ", "inbound transfers not received", "未收货的调入单"],
    transfer_out_packing: ["ของในกล่องรอโอนออก", "goods packed for outbound transfers", "待调出已打包货物"], transfer_out_shipped: ["ใบโอนออกที่ของยังไม่ออกจริง", "shipped transfers still on site", "已发货但仍在店的调出"],
    quarantine: ["ของพักตรวจ", "quarantined stock", "暂扣库存"], stock_hold: ["ของที่กันไว้", "held stock", "锁定库存"], deferred_delivered: ["ขายรอออกบิลที่ส่งของแล้ว", "delivered deferred sales", "已交货的待开单销售"],
    pickup_waiting: ["ของรอลูกค้ามารับ", "goods awaiting pickup", "待取货商品"], sn_sold_present: ["SN ที่ขายแล้วแต่ยังอยู่", "sold serials still present", "已售仍在店的 SN"], sn_sold_pickup: ["SN รอลูกค้ารับ", "serials awaiting pickup", "待取货 SN"],
    sn_missing: ["SN หาย", "missing serials", "缺失 SN"], sn_other_branch: ["SN ผิดสาขา", "serials from other branches", "其他门店的 SN"], sn_wrong_product: ["SN ผิดรุ่น", "wrong-model serials", "型号不符 SN"],
    recurring: ["สินค้าที่ต่างซ้ำ", "recurring differences", "反复差异"], recount_changed: ["นับซ้ำได้ไม่เท่ากัน", "unstable recounts", "复盘不一致"], central_agrees_count: ["คลังกลางตรงกับที่นับ", "central stock matching the count", "中央仓与实盘一致"],
  };
  const tc = topCode ? CN[topCode] ?? [topCode, topCode, topCode] as T3 : null;
  return [
    `ต่าง ${t.lines} รายการ (ขาด ${q(t.minus)} · เกิน ${q(t.plus)} ชิ้น) · มีหลักฐานอธิบายได้ ${t.explained} รายการ${tc ? ` · สาเหตุที่พบบ่อยสุด: ${tc[0]}` : ""} (สรุปจากกฎ ไม่ได้ใช้ AI)`,
    `${t.lines} line(s) differ (short ${q(t.minus)} · over ${q(t.plus)}) · ${t.explained} explained by evidence${tc ? ` · most common cause: ${tc[1]}` : ""} (rule-based summary, no AI)`,
    `${t.lines} 项有差异（短少 ${q(t.minus)} · 多出 ${q(t.plus)} 件）· ${t.explained} 项有证据可解释${tc ? ` · 最常见原因：${tc[2]}` : ""}（规则摘要，未使用 AI）`,
  ];
}

function templateNext(ps: ProductCase[]): T3[] {
  const has = (c: string) => ps.some((p) => p.findings.some((f) => f.code === c && f.confidence >= 0.3));
  const out: T3[] = [];
  if (has("transfer_in_pending")) out.push(["กดรับใบโอนเข้าที่ค้าง แล้วดูว่าผลต่างหายหรือไม่", "Receive the pending inbound transfers, then see if the gap closes", "确认收货待收调入单，再看差异是否消除"]);
  if (has("deferred_delivered")) out.push(["ปิดบิลขายรอออกบิลที่ส่งของไปแล้ว", "Post the deferred sales that were already delivered", "完成已交货待开单销售的开单"]);
  if (has("pickup_waiting") || has("sn_sold_pickup")) out.push(["แยกของรอลูกค้ามารับออกจากชั้นขาย และไม่นับรวม", "Keep pickup-waiting goods apart from stock and exclude them from counts", "将待取货商品与库存分开，盘点时不计入"]);
  if (has("sn_sold_present")) out.push(["ตรวจบิลที่ SN ขายแล้วแต่ยังอยู่ — โทรยืนยันเครื่องที่ลูกค้าได้รับ", "Check bills whose sold SN is still here — confirm which unit the customer received", "核对已售 SN 仍在店的账单 — 确认客户实际收到的机器"]);
  if (has("during_count") || has("recount_changed")) out.push(["นับซ้ำเฉพาะรายการที่ต่าง ช่วงที่ไม่มีการขาย", "Recount only the differing lines at a quiet time", "在无销售时段只复盘差异项"]);
  if (has("sn_missing")) out.push(["ตามหา SN ที่หายตามเอกสารล่าสุดของแต่ละเครื่อง และจุดเก็บอื่น/ตัวโชว์", "Trace missing serials via each unit's latest document and other storage / display spots", "按每台最近单据追查缺失 SN，并检查其他存放处/展示机"]);
  if (has("recurring")) out.push(["สินค้าต่างซ้ำ: ทบทวนจุดเก็บ ขั้นตอนรับ-ส่ง และกล้องวงจรปิด", "Recurring items: review storage, receiving/handover steps and CCTV", "反复差异商品：检查存放、收发流程与监控"]);
  if (!out.length) out.push(["นับซ้ำรายการที่ต่างพร้อมพยาน แล้วตรวจกล้องวงจรปิดช่วงก่อนนับ", "Recount the differing lines with a witness, then review CCTV before the count", "有人陪同复盘差异项，并查看盘点前的监控"]);
  return out.slice(0, 5);
}
