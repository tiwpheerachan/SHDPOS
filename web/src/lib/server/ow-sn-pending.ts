// =====================================================================
// บิล "รอแก้ SN" (OW sn_pending) — วินิจฉัยทีละ SN + แก้ให้เองเมื่อพร้อม
//   ตามเอกสาร OW 21 ธ.ค.: บิลที่ SN ยังอยู่คลังอื่น = sn_pending แก้ได้ภายใน 7 วัน · รับของเข้าสาขาแล้ว PATCH บิลเดิม
//   ทุก SN ในบิล → ถามคลังกลางว่าอยู่ไหน (serial-check โดยไม่นับบิลนี้เอง · OW ยังไม่เปิด = GET /v1/serials)
//     ready             อยู่คลังสาขา ขายได้แล้ว
//     wrong_warehouse   อยู่คลังอื่น → ผูกคำขอโอนเข้าสาขา (0173) หรือเสนอ "ขอโอนให้"
//     in_transit        กำลังโอนมา → รอ
//     unknown/wrong_sku/not_sellable/on_other_sale/missing → ต้องแก้ SN (เสนอ SN ที่ใกล้เคียงในคลังสาขา กรณีพิมพ์/สแกนผิด)
//   ทุก SN พร้อม → PATCH บิลเดิม (SN เดิม · expectedVersion) ให้ OW ส่ง JST ต่อเอง — ไม่ต้องมีคนกด
//   ข้อความสรุปลง reason ของคิว → งาน/แจ้งเตือนของสาขา (ow-issues) อัปเดตตามจริงเอง
// =====================================================================
import { supabaseAdmin } from "@/lib/supabase/admin";
import { owCall, opKey as makeOpKey } from "./ow-write";
import { owWarehouseOf } from "./ow-branch";
import { owSerialLookup, owSerialsInWarehouse } from "./ow-serials";
import { checkSerialAtBranch } from "./ow-sn-transfer";
import { saleOutcome, type OwSale, type OwSaleLine, type OwSaleBody } from "./ow-sales";

export type SnState = "ready" | "wrong_warehouse" | "in_transit" | "wrong_sku" | "unknown" | "not_sellable" | "on_other_sale" | "missing" | "not_synced" | "unchecked";
export type SnDiagItem = {
  line: number; sku: string; sn: string | null; state: SnState; message: string;
  found?: { warehouseId: string; warehouseName?: string | null; sku?: string | null } | null;
  request?: { id: string; order_no: string | null; status: string } | null;
  suggestions?: string[];
};
export type SnVerdict = "ready" | "waiting_transfer" | "needs_request" | "needs_fix" | "unchecked" | "expired" | "resolved";
export type SnDiag = {
  at: string; event_id: string; order_no: string | null; branch_id: string | null; sale_id: string; sale_status: string;
  editable_until: string | null; hours_left: number | null; items: SnDiagItem[]; verdict: SnVerdict; summary: string; healed?: boolean;
};

const FIX: SnState[] = ["wrong_sku", "unknown", "not_sellable", "on_other_sale", "missing"];
const OPEN_REQ = ["sending", "draft", "submitted", "reviewed", "picklist_created", "shipped", "in_transit", "dispatch_partial", "closed"];

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length];
}
/** SN ที่ใกล้เคียง (พิมพ์/สแกนผิด 1–2 ตัว หรือสลับตัว) จากรายการ SN ที่อยู่คลังสาขาจริง */
export function nearestSerials(sn: string, pool: string[], max = 3): string[] {
  const s = sn.toUpperCase();
  return pool.map((p) => ({ p, d: lev(s, p) })).filter((x) => x.d > 0 && x.d <= (s.length >= 8 ? 2 : 1)).sort((a, b) => a.d - b.d).slice(0, max).map((x) => x.p);
}

/** วินิจฉัยบิล sn_pending 1 ใบ (อ่านอย่างเดียว) */
export async function diagnoseSnPending(eventId: string, opts: { ignoreExpiry?: boolean } = {}): Promise<SnDiag> {
  const sb = supabaseAdmin();
  const ev = await sb.from("pos_integration_events").select("id,aggregate_id,response,payload").eq("id", eventId).single();
  if (ev.error || !ev.data) throw new Error("ไม่พบรายการ");
  const resp = (ev.data.response ?? {}) as { request?: OwSaleBody; sale?: OwSale };
  if (!resp.sale?.id) throw new Error("รายการนี้ยังไม่มีบิลใน OW");
  const ord = await sb.from("orders").select("id,order_no,branch_id").eq("client_uuid", ev.data.aggregate_id).maybeSingle();
  const branchId = (ord.data?.branch_id as string | undefined) ?? null, orderId = (ord.data?.id as string | undefined) ?? null;
  const latest = await owCall<OwSale & { lines?: OwSaleLine[] }>("GET", `sales/${encodeURIComponent(resp.sale.id)}`, undefined, 8_000);
  const sale = latest.ok && latest.data ? latest.data : resp.sale;
  const until = sale.editableUntil ?? null, hoursLeft = until ? Math.round((Date.parse(until) - Date.now()) / 36e5) : null;
  const base = { at: new Date().toISOString(), event_id: eventId, order_no: (ord.data?.order_no as string | undefined) ?? null, branch_id: branchId, sale_id: sale.id, sale_status: sale.status, editable_until: until, hours_left: hoursLeft };
  if (sale.status !== "sn_pending") return { ...base, items: [], verdict: "resolved", summary: `บิลไม่ได้รอแก้ SN แล้ว (สถานะ ${sale.status})` };
  if (!branchId) return { ...base, items: [], verdict: "unchecked", summary: "ไม่พบบิลใน POS" };
  if (until && Date.parse(until) < Date.now() && !opts.ignoreExpiry) return { ...base, items: [], verdict: "expired", summary: "เกินช่วงแก้บิล 7 วันแล้ว — ต้องให้ทีมคลังกลาง/บัญชีแก้ใน OW/JST" };

  const wh = await owWarehouseOf(branchId);
  const lines: OwSaleLine[] = (latest.data?.lines?.length ? latest.data.lines : resp.request?.lines) ?? [];
  const reqs = await sb.from("pos_ow_sn_transfer_requests").select("id,serial_no,order_no,status,created_at").eq("branch_id", branchId).in("status", OPEN_REQ).order("created_at", { ascending: false });
  const reqOf = (sn: string) => (reqs.data ?? []).find((r) => r.serial_no === sn) ?? null;
  const items: SnDiagItem[] = [];
  const inBill = new Set(lines.flatMap((l) => (l.serials ?? []).map((s) => s.toUpperCase())));

  await Promise.all(lines.map(async (l, idx) => {
    const sns = (l.serials ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean);
    for (let k = sns.length; k < l.qty; k++) items.push({ line: idx, sku: l.sku, sn: null, state: "missing", message: `บรรทัด ${idx + 1} (${l.sku}) ยังขาด SN อีก ${l.qty - sns.length} ตัว` });
    await Promise.all(sns.map(async (sn) => {
      const it: SnDiagItem = { line: idx, sku: l.sku, sn, state: "unchecked", message: "" };
      const v = await checkSerialAtBranch(branchId, l.sku, sn, sale.id).catch(() => ({ mode: "skipped" as const, reason: "error" as const }));
      if (v.mode === "checked") {
        const r = v.result, f = r.found;
        if (f) it.found = { warehouseId: f.warehouseId, warehouseName: f.warehouseName ?? null, sku: f.sku };
        switch (r.code) {
          case null: it.state = "ready"; break;
          case "serial_wrong_warehouse": it.state = "wrong_warehouse"; break;
          case "serial_not_in_stock": it.state = f?.status === "in_transit" ? "in_transit" : "not_sellable"; break;
          case "serial_wrong_sku": it.state = "wrong_sku"; break;
          case "serial_not_sellable": it.state = "not_sellable"; break;
          case "serial_on_other_sale": it.state = "on_other_sale"; break;
          case "serial_not_in_ow": it.state = "not_synced"; break;
          default: it.state = "unknown";
        }
        it.message = r.message ?? "";
      } else {
        // OW ยังไม่เปิด serial-check → ดูตำแหน่ง SN ตรง ๆ (บิล sn_pending ยังไม่ตัดสต๊อก → SN ของบิลนี้ยังเป็น in_stock)
        const s = await owSerialLookup(sn);
        if (s.error) { it.state = "unchecked"; it.message = s.error; }
        else if (!s.found || !s.data) it.state = "unknown";
        else {
          const d = s.data;
          if (d.warehouseId) it.found = { warehouseId: d.warehouseId, sku: d.sku };
          if (d.sku && d.sku.toUpperCase() !== l.sku.toUpperCase()) it.state = "wrong_sku";
          else if (d.status === "in_transit") it.state = "in_transit";
          else if (wh && d.warehouseId && d.warehouseId !== wh) it.state = d.status === "in_stock" ? "wrong_warehouse" : "not_sellable";
          else if (d.status === "sold") it.state = "on_other_sale";
          else if (d.status !== "in_stock" || (d.stockType && d.stockType !== "sellable")) it.state = "not_sellable";
          else it.state = "ready";
        }
      }
      const rq = reqOf(sn);
      if (rq && ["wrong_warehouse", "in_transit", "not_sellable"].includes(it.state)) it.request = { id: rq.id as string, order_no: (rq.order_no as string | null) ?? null, status: rq.status as string };
      items.push(it);
    }));
  }));
  items.sort((a, b) => a.line - b.line || String(a.sn).localeCompare(String(b.sn)));

  // เสนอ SN ที่ใกล้เคียงในคลังสาขา (สแกน/พิมพ์ผิด) — เฉพาะที่ยังไม่ขายใน POS และไม่อยู่ในบิลนี้
  const needSuggest = items.filter((i) => i.sn && (i.state === "unknown" || i.state === "wrong_sku"));
  if (wh && needSuggest.length) {
    const bySku = new Map<string, string[]>();
    for (const sku of new Set(needSuggest.map((i) => i.sku))) bySku.set(sku, await owSerialsInWarehouse(wh, sku, 5_000).catch(() => []));
    const all = [...new Set([...bySku.values()].flat())];
    const sold = all.length ? new Set(((await sb.from("serials").select("serial_no").in("serial_no", all.slice(0, 5_000)).eq("status", "sold").neq("sold_order_id", orderId ?? "00000000-0000-0000-0000-000000000000")).data ?? []).map((x) => x.serial_no as string)) : new Set<string>();
    for (const i of needSuggest) {
      const pool = (bySku.get(i.sku) ?? []).filter((p) => !sold.has(p) && !inBill.has(p));
      const near = nearestSerials(i.sn!, pool);
      if (near.length) i.suggestions = near;
    }
  }

  const has = (s: SnState) => items.some((i) => i.state === s);
  const verdict: SnVerdict = items.length && items.every((i) => i.state === "ready") ? "ready"
    : items.some((i) => FIX.includes(i.state)) ? "needs_fix"
    : items.some((i) => i.state === "wrong_warehouse" && !i.request) ? "needs_request"
    : has("unchecked") || has("not_synced") ? "unchecked" : "waiting_transfer";
  const n = (s: SnState) => items.filter((i) => i.state === s).length;
  const parts = [
    n("ready") ? `พร้อม ${n("ready")}` : "",
    n("wrong_warehouse") ? `อยู่คลังอื่น ${n("wrong_warehouse")}${items.some((i) => i.state === "wrong_warehouse" && !i.request) ? " (ยังไม่ขอโอน)" : " (ขอโอนแล้ว)"}` : "",
    n("in_transit") ? `กำลังโอนมา ${n("in_transit")}` : "",
    n("not_synced") ? `รอคลังกลางซิงก์ ${n("not_synced")}` : "",
    FIX.reduce((s, x) => s + n(x), 0) ? `ต้องแก้ SN ${FIX.reduce((s, x) => s + n(x), 0)}` : "",
    n("unchecked") ? `ตรวจไม่ได้ ${n("unchecked")}` : "",
  ].filter(Boolean).join(" · ");
  const next = verdict === "ready" ? "ระบบส่งแก้บิลให้เอง"
    : verdict === "needs_fix" ? (items.some((i) => i.suggestions?.length) ? "แก้ SN (มี SN ใกล้เคียงในคลังสาขาให้เลือก)" : "แก้ SN ให้ตรงเครื่องที่ขายจริง")
    : verdict === "needs_request" ? "กด “ขอโอนเข้าสาขา” ให้ SN ที่อยู่คลังอื่น"
    : verdict === "waiting_transfer" ? "รอสาขารับของ — รับแล้วระบบส่งแก้บิลให้เอง" : "รอคลังกลางตอบ แล้วระบบตรวจใหม่เอง";
  const due = hoursLeft != null && hoursLeft <= 48 ? " · ⚠ ใกล้ครบกำหนดแก้บิล (ไม่ถึง 2 วัน)" : "";
  return { ...base, items, verdict, summary: `รอแก้ SN: ${parts || "—"} → ${next}${due}` };
}

/** PATCH บิลเดิม (SN เดิม) ให้ OW ตรวจใหม่และส่ง JST — ใช้เมื่อทุก SN อยู่คลังสาขาพร้อมขายแล้ว */
async function resubmitSnPending(eventId: string): Promise<{ ok: boolean; status: string; reason: string | null }> {
  const sb = supabaseAdmin();
  const { data: ev, error } = await sb.from("pos_integration_events").select("id,event_key,attempts,response").eq("id", eventId).single();
  if (error || !ev) throw new Error("ไม่พบรายการ");
  const resp = (ev.response ?? {}) as { request?: OwSaleBody; sale?: OwSale };
  const latest = await owCall<OwSale & { lines?: OwSaleLine[] }>("GET", `sales/${encodeURIComponent(resp.sale!.id)}`);
  if (!latest.ok || !latest.data) throw new Error(`อ่านบิลล่าสุดจาก OW ไม่ได้: ${latest.error?.message ?? latest.status}`);
  const sale = latest.data;
  if (sale.status !== "sn_pending") return { ok: true, status: sale.status, reason: null };
  const lines = sale.lines?.length ? sale.lines : resp.request?.lines ?? [];
  const r = await owCall<OwSale>("PATCH", `sales/${encodeURIComponent(sale.id)}`, { opKey: makeOpKey("sale-sn-ready", ev.event_key, String(sale.version)), expectedVersion: sale.version, lines });
  const out = r.ok && r.data ? saleOutcome(r, ev.attempts) : { state: "blocked" as const, reason: `ส่งแก้บิลอัตโนมัติไม่สำเร็จ: ${r.error?.code}: ${r.error?.message}` };
  await sb.from("pos_integration_events").update({
    state: out.state, reason: out.reason,
    response: { ...resp, sale: r.data ?? sale, error: r.error ?? null, http: r.status, at: new Date().toISOString(), sn_healed_at: r.ok ? new Date().toISOString() : undefined },
    updated_at: new Date().toISOString(),
  }).eq("id", eventId);
  return { ok: r.ok && r.data?.status !== "sn_pending", status: r.data?.status ?? sale.status, reason: out.reason ?? null };
}

/** วินิจฉัย + เก็บผล + แก้เองถ้าพร้อม (ใช้ทั้ง worker และปุ่ม "ตรวจตอนนี้") */
export async function healSnPending(eventId: string): Promise<SnDiag> {
  const sb = supabaseAdmin();
  const d = await diagnoseSnPending(eventId);
  if (d.verdict === "ready") {
    const r = await resubmitSnPending(eventId);
    d.healed = r.ok;
    d.summary = r.ok ? `ส่งแก้บิลอัตโนมัติแล้ว (SN อยู่คลังสาขาครบ) → ${r.status}` : `SN พร้อมครบ แต่คลังกลางยังไม่รับการแก้: ${r.reason ?? r.status}`;
  }
  const cur = await sb.from("pos_integration_events").select("response,reason").eq("id", eventId).single();
  const resp = (cur.data?.response ?? {}) as Record<string, unknown>;
  // reason เปลี่ยนเฉพาะเมื่อผลวินิจฉัยเปลี่ยน → งาน/แจ้งเตือนไม่เด้งซ้ำทุกรอบ
  const patch: Record<string, unknown> = { response: { ...resp, sn_diag: d } };
  if (!d.healed && d.verdict !== "resolved" && cur.data?.reason !== d.summary) patch.reason = d.summary;
  await sb.from("pos_integration_events").update(patch).eq("id", eventId);
  return d;
}

/** worker: ไล่บิล sn_pending (ตรวจซ้ำไม่ถี่กว่าทุก 10 นาที ยกเว้น force) */
export async function autoHealSnPending(source: string, opts: { limit?: number; force?: boolean; branchId?: string | null } = {}): Promise<{ checked: number; healed: number }> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.from("pos_integration_events").select("id,aggregate_id,response")
    .eq("source", source).eq("event_type", "sale.committed").in("state", ["delivered", "blocked"]).eq("response->sale->>status", "sn_pending")
    .order("updated_at").limit(100);
  if (error) throw new Error("อ่านบิลรอแก้ SN ไม่สำเร็จ: " + error.message);
  let rows = (data ?? []) as { id: string; aggregate_id: string; response: { sn_diag?: SnDiag } | null }[];
  if (opts.branchId) {
    const o = rows.length ? (await sb.from("orders").select("client_uuid").eq("branch_id", opts.branchId).in("client_uuid", rows.map((r) => r.aggregate_id))).data ?? [] : [];
    const ok = new Set(o.map((x) => x.client_uuid as string));
    rows = rows.filter((r) => ok.has(r.aggregate_id));
  }
  if (!opts.force) rows = rows.filter((r) => { const at = r.response?.sn_diag?.at; return !at || Date.now() - Date.parse(at) > 10 * 60_000; });
  rows = rows.slice(0, opts.limit ?? 8);
  let healed = 0;
  for (const r of rows) {
    try { if ((await healSnPending(r.id)).healed) healed++; }
    catch (e) { console.error("[ow-sn-pending]", r.id, e instanceof Error ? e.message : e); }
  }
  return { checked: rows.length, healed };
}

/** บิลรอแก้ SN ของสาขา (สำหรับหน้าร้าน) — ใช้ผลวินิจฉัยที่เก็บไว้ */
export async function listSnPending(source: string, branchId: string) {
  const sb = supabaseAdmin();
  const ord = await sb.from("orders").select("client_uuid,order_no,grand_total,created_at").eq("branch_id", branchId).gte("created_at", new Date(Date.now() - 14 * 86400_000).toISOString()).limit(2000);
  const om = new Map((ord.data ?? []).map((o) => [o.client_uuid as string, o]));
  if (!om.size) return [];
  const ids = [...om.keys()];
  const out: { event_id: string; order_no: string | null; grand_total: number | null; created_at: string; diag: SnDiag | null }[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const ev = await sb.from("pos_integration_events").select("id,aggregate_id,response").eq("source", source).eq("event_type", "sale.committed").eq("response->sale->>status", "sn_pending").in("aggregate_id", ids.slice(i, i + 200));
    for (const e of ev.data ?? []) {
      const o = om.get(e.aggregate_id as string)!;
      out.push({ event_id: e.id as string, order_no: (o.order_no as string) ?? null, grand_total: o.grand_total != null ? Number(o.grand_total) : null, created_at: o.created_at as string, diag: ((e.response as { sn_diag?: SnDiag } | null)?.sn_diag) ?? null });
    }
  }
  return out.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** แก้ SN ทีละตัว (เปลี่ยน SN ผิด → SN ที่ถูก หรือเติม SN ที่ขาด) แล้ว PATCH บิลผ่าน patchSaleSerials (ตรวจซ้ำครบทุกกติกา) */
export async function fixOneSerial(eventId: string, actor: string, line: number, oldSn: string | null, newSn: string, reason: string) {
  const sb = supabaseAdmin();
  const ev = await sb.from("pos_integration_events").select("response").eq("id", eventId).single();
  const lines = ((ev.data?.response as { request?: OwSaleBody } | null)?.request?.lines ?? []) as OwSaleLine[];
  const l = lines[line];
  if (!l) throw new Error("ไม่พบบรรทัดนี้ในบิล");
  const cur = (l.serials ?? []).map((s) => s.trim().toUpperCase());
  const nx = newSn.trim().toUpperCase();
  if (!nx) throw new Error("ระบุ SN ใหม่");
  let next: string[];
  if (oldSn) { const i = cur.indexOf(oldSn.trim().toUpperCase()); if (i < 0) throw new Error("SN เดิมไม่อยู่ในบรรทัดนี้แล้ว — โหลดใหม่"); next = cur.map((s, k) => (k === i ? nx : s)); }
  else { if (cur.length >= l.qty) throw new Error("บรรทัดนี้มี SN ครบแล้ว"); next = [...cur, nx]; }
  const { patchSaleSerials } = await import("./ow-sales");
  const r = await patchSaleSerials(eventId, actor, reason, { [line]: next });
  await healSnPending(eventId).catch(() => null);
  return r;
}
