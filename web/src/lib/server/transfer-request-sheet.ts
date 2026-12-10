// =====================================================================
// แม่แบบ "ขอโอนสินค้าเข้าสาขา" (transfer_request) — พรีวิว + นำไปใช้ฝั่งเซิร์ฟเวอร์
//   พรีวิว: จับคู่ SKU/บาร์โค้ด · สาขาต้นทาง/ปลายทาง (รหัส/ชื่อ) · ของพร้อมโอนที่ต้นทางจาก stock_levels (สูตรเดียวกับ lib/stock: Available)
//           ต้นทางว่าง = แนะนำสาขาใกล้สุด (lib/geo) ที่มีของพอ + ผูกคลัง OneWarehouse · รวมยอดที่ขอซ้ำต่อ (ต้นทาง × สินค้า)
//           สิทธิ์: transfer.request + ต้นทางอยู่ในสาขาที่เห็น (ตรงกับ /api/pos/ow-transfers create · posContext) · บัญชีต้องผูกพนักงาน
//   นำไปใช้: แบ่งตาม (ต้นทาง → ปลายทาง) → POST /api/pos/ow-transfers {action:"create", auto_approve:false} ทีละใบ (≤ 50 รายการ/ใบ)
//           = "คำขอรออนุมัติ" เสมอ (ต้นทาง/สายอนุมัติอนุมัติเองที่หน้าโอนย้าย) · ไม่อนุมัติ ไม่สแกน ไม่ส่งของ ไม่ตัดสต๊อกจากชีต
//           ยกเลิกคำขอ = ต้นทางปฏิเสธ/ยกเลิกที่หน้าโอนย้าย (ย้อนผ่านชีตไม่ได้)
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PermissionKey } from "@/lib/permissions";
import { hasPerm } from "@/lib/sso/guard";
import { visibleBranchIds } from "@/lib/sso/scope";
import { owConfig } from "@/lib/server/ow-gateway";
import { coordOf, haversineKm } from "@/lib/geo";
import { stockView } from "@/lib/stock";
import { addr, type Workbook } from "@/lib/sheets/model";
import { templateFingerprint, templateRecords, validateAgainstTemplate, type SheetTemplate, type TemplateBinding } from "@/lib/sheets/templates";
import type { Who } from "@/lib/server/sheet-templates";
import type { Preview, PvCol, PvMsg, PvRow } from "@/lib/server/sheet-preview";
import type { Branch, StockLevel } from "@/lib/types";

type Lang = "th" | "en" | "zh";
export type TransferGroup = { from: string; to: string; note: string; lines: { product_id: string; sku: string; qty: number }[]; rows: number[] };
export type TransferPlan = { kind: "transfer_request"; groups: TransferGroup[] };
type Br = { id: string; code: string; name: string; name_th: string | null; is_active: boolean; branch_type: string | null };

const L3 = (th: string, en: string, zh: string) => ({ th, en, zh });
const pick = (lang: Lang) => (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
const nrm = (s: unknown) => String(s ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** ใช้ในสคริปต์ทดสอบ: แทนการอ่านฐานข้อมูล (สาขา/สินค้า/สต๊อก/การผูก OW) */
export type TrDeps = { branches?: Br[]; products?: { id: string; sku: string; name_th: string; is_active: boolean; track_serial: boolean | null }[]; barcodes?: { product_id: string; barcode: string }[]; stock?: Partial<StockLevel>[]; owLinked?: Set<string> | null; visible?: string[] | null };

export async function previewTransferRequest(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number, deps: TrDeps = {}): Promise<Preview> {
  const L = pick(lang);
  const recs = templateRecords(wb, t, b);
  const v = validateAgainstTemplate(wb, t, b, { maxIssues: 5000 });
  const byRow = new Map<number, PvMsg[]>();
  for (const i of v.issues) { if (i.row < 0) continue; byRow.set(i.row, [...(byRow.get(i.row) ?? []), { level: i.level, code: `tpl:${i.code}`, text: `${i.cell}: ${L(i.msg.th, i.msg.en, i.msg.zh)}` }]); }
  const skus = [...new Set(recs.map((x) => String(x.rec.sku ?? "").trim()).filter(Boolean))];

  // ── ข้อมูลระบบ ──
  const branches: Br[] = deps.branches ?? (((await sb.from("branches").select("id,code,name,name_th,is_active,branch_type").order("code")).data ?? []) as Br[]);
  let products = deps.products;
  if (!products) {
    products = [];
    for (let i = 0; i < skus.length; i += 200) { const r = await sb.from("products").select("id,sku,name_th,is_active,track_serial").in("sku", skus.slice(i, i + 200)); products.push(...((r.data ?? []) as typeof products)); }
  }
  const bySku = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
  // บาร์โค้ด (SKU ไม่ตรง → ลองเป็นบาร์โค้ด)
  const miss = skus.filter((s) => !bySku.has(s.toUpperCase()));
  if (miss.length) {
    const bc = deps.barcodes ?? (((await sb.from("product_barcodes").select("product_id,barcode").in("barcode", miss.slice(0, 500))).data ?? []) as { product_id: string; barcode: string }[]);
    const ids = [...new Set(bc.map((x) => x.product_id))].filter((id) => !products!.some((p) => p.id === id));
    if (ids.length && !deps.products) { const r = await sb.from("products").select("id,sku,name_th,is_active,track_serial").in("id", ids); products.push(...((r.data ?? []) as typeof products)); }
    for (const x of bc) { const p = products.find((q) => q.id === x.product_id); if (p) bySku.set(String(x.barcode).toUpperCase(), p); }
  }
  const pids = [...new Set([...bySku.values()].map((p) => p.id))];
  const stock: Partial<StockLevel>[] = deps.stock ?? [];
  if (!deps.stock) for (let i = 0; i < pids.length; i += 300) { const r = await sb.from("stock_levels").select("branch_id,product_id,qty_on_hand,qty_otwo,qty_reserved,qty_reserved_order,qty_quarantine,qty_held").in("product_id", pids.slice(i, i + 300)); stock.push(...((r.data ?? []) as Partial<StockLevel>[])); }
  const avail = new Map<string, number>();
  for (const s of stock) avail.set(`${s.branch_id}:${s.product_id}`, stockView(s).available);
  let owLinked = deps.owLinked;
  if (owLinked === undefined) {
    try { const src = owConfig().source; const r = await sb.from("pos_warehouse_links").select("branch_id").eq("source", src); owLinked = new Set((r.data ?? []).map((x) => x.branch_id as string)); }
    catch { owLinked = null; } // ยังไม่ตั้งค่า OW = สร้างคำขอผ่านชีตไม่ได้
  }
  const vb = deps.visible !== undefined ? deps.visible : await visibleBranchIds(w.authz);
  const canReq = hasPerm(w.email, w.authz, "transfer.request" as PermissionKey);

  // ── จับคู่สาขา (รหัส / ชื่อ / ชื่อไทย · "รหัส · ชื่อ") ──
  const brKey = new Map<string, Br | null>();
  const addKey = (k: string, br: Br) => { const n = nrm(k); if (!n) return; const cur = brKey.get(n); brKey.set(n, cur === undefined || cur?.id === br.id ? br : null); };
  for (const br of branches) { addKey(br.code, br); addKey(br.name, br); if (br.name_th) addKey(br.name_th, br); }
  const findBr = (raw: unknown): Br | null | undefined => {
    const s = nrm(raw); if (!s) return undefined;
    const hit = brKey.get(s) ?? brKey.get(nrm(String(raw).split(/[·|-]/)[0]));
    return hit ?? null;
  };
  const bName = (br: Br) => `${br.code} · ${br.name_th || br.name}`;
  const km = (a: Br, z: Br) => { const ca = coordOf(a as unknown as Branch), cz = coordOf(z as unknown as Branch); return ca && cz ? haversineKm(ca, cz) : null; };

  // ── รายแถว ──
  const blockers: string[] = [];
  if (!canReq) blockers.push(L("ไม่มีสิทธิ์ขอโอนสินค้า (transfer.request)", "No transfer.request permission", "无调拨申请权限"));
  if (!w.authz.employee_id) blockers.push(L("บัญชีนี้ไม่ได้ผูกพนักงาน — สร้างคำขอโอนไม่ได้", "Account not linked to an employee", "账号未关联员工"));
  if (owLinked === null) blockers.push(L("ยังไม่ได้ตั้งค่าการเชื่อม OneWarehouse — ขอโอนผ่านหน้าโอนย้าย", "OneWarehouse isn't configured — request on the transfers page", "未配置 OneWarehouse"));
  const used = new Map<string, number>(); // ต้นทาง:สินค้า → จำนวนที่ขอสะสม
  const out: PvRow[] = [];
  const groups = new Map<string, TransferGroup>();
  const reasons = new Map<string, Set<string>>(), needBy = new Map<string, string>();
  for (const x of recs) {
    const msgs: PvMsg[] = [...(byRow.get(x.r) ?? [])];
    const sku = String(x.rec.sku ?? "").trim(), p = bySku.get(sku.toUpperCase());
    const qty = typeof x.rec.qty === "number" ? Math.floor(x.rec.qty) : 0;
    if (!p) msgs.push({ level: "error", code: "unknown_sku", text: L("ไม่พบ SKU/บาร์โค้ดในระบบ", "SKU/barcode not found", "未找到 SKU/条码") });
    else if (!p.is_active) msgs.push({ level: "warn", code: "inactive", text: L("สินค้านี้ปิดขายอยู่", "Product is not on sale", "商品未上架") });
    if (p?.track_serial) msgs.push({ level: "info", code: "serial", text: L("สินค้ามี SN — ต้นทางสแกน SN ตอนส่งออก (ไม่ต้องใส่ในชีต)", "Serialized — the source scans SNs when shipping", "序列号商品 — 调出方发货时扫描") });
    const to = findBr(x.rec.to);
    if (to === null) msgs.push({ level: "error", code: "unknown_to", text: L(`ไม่พบสาขาปลายทาง “${x.rec.to}”`, `Destination “${x.rec.to}” not found`, `未找到调入门店“${x.rec.to}”`) });
    else if (to && !to.is_active) msgs.push({ level: "error", code: "inactive_to", text: L("สาขาปลายทางปิดอยู่", "Destination branch is inactive", "调入门店已停用") });
    let from = findBr(x.rec.from);
    let suggested = false, dist: number | null = null;
    const availOf = (br: Br) => (p ? (avail.get(`${br.id}:${p.id}`) ?? 0) - (used.get(`${br.id}:${p.id}`) ?? 0) : 0);
    if (from === undefined && p && to && qty > 0) {
      // แนะนำ: สาขาจริง (ไม่ใช่คลัง) ที่เปิดอยู่ · ผูก OW · มีของพร้อมโอนพอ → ใกล้สุดก่อน แล้วของมากสุด
      const cand = branches.filter((br) => br.id !== to.id && br.is_active && br.branch_type !== "warehouse" && (!owLinked || owLinked.has(br.id)) && availOf(br) >= qty)
        .map((br) => ({ br, d: km(br, to), a: availOf(br) })).sort((a, z) => (a.d ?? 1e9) - (z.d ?? 1e9) || z.a - a.a);
      if (cand.length) { from = cand[0].br; suggested = true; dist = cand[0].d; msgs.push({ level: "info", code: "suggested", text: L(`แนะนำ ${bName(from)}${dist != null ? ` (${dist.toFixed(1)} กม.)` : ""} — มีของ ${cand[0].a} · ตัวเลือกอื่น: ${cand.slice(1, 3).map((c) => c.br.code).join(", ") || "—"}`, `Suggested ${bName(from)}${dist != null ? ` (${dist.toFixed(1)} km)` : ""} — ${cand[0].a} available`, `推荐 ${bName(from)}`) }); }
      else msgs.push({ level: "error", code: "no_source", text: L("ไม่มีสาขาที่มีของพร้อมโอนพอ (และผูกคลัง OneWarehouse) — ใส่สาขาต้นทางเองหรือลดจำนวน", "No branch has enough available stock (and an OneWarehouse link) — set a source or lower the qty", "没有门店有足够可用库存") });
    } else if (from === undefined) msgs.push({ level: "error", code: "need_from", text: L("ระบุสาขาต้นทาง หรือกรอก SKU/จำนวน/ปลายทางให้ครบเพื่อให้ระบบแนะนำ", "Set a source, or complete SKU/qty/destination for a suggestion", "请填写调出门店") });
    else if (from === null) msgs.push({ level: "error", code: "unknown_from", text: L(`ไม่พบสาขาต้นทาง “${x.rec.from}”`, `Source “${x.rec.from}” not found`, `未找到调出门店“${x.rec.from}”`) });
    if (from && to) {
      if (from.id === to.id) msgs.push({ level: "error", code: "same_branch", text: L("ต้นทางและปลายทางต้องต่างกัน", "Source and destination must differ", "调出与调入不能相同") });
      if (from.branch_type === "warehouse") msgs.push({ level: "error", code: "from_warehouse", text: L("ขอจากคลังกลาง: สร้างที่หน้าโอนย้าย (คลังกลางจัดการยอดเอง)", "Requests from the central warehouse are made on the transfers page", "从中央仓申请请在调拨页操作") });
      if (!from.is_active) msgs.push({ level: "error", code: "inactive_from", text: L("สาขาต้นทางปิดอยู่", "Source branch is inactive", "调出门店已停用") });
      if (owLinked && (!owLinked.has(from.id) || !owLinked.has(to.id))) msgs.push({ level: "error", code: "not_mapped", text: L("สาขาต้นทาง/ปลายทางยังไม่ผูกคลัง OneWarehouse — ขอโอนคู่นี้ที่หน้าโอนย้าย", "Source/destination isn't linked to OneWarehouse — request this pair on the transfers page", "门店未关联 OneWarehouse") });
      if (vb !== null && !vb.includes(from.id)) msgs.push({ level: "error", code: "from_scope", text: L(`ต้องมีสิทธิ์ขอโอนที่สาขาต้นทาง ${from.code} (ระบบตรวจสิทธิ์ที่ต้นทาง)`, `You need transfer rights at the source ${from.code}`, `需要调出门店 ${from.code} 的权限`) });
      if (p && !suggested && from.branch_type !== "warehouse") {
        const a = availOf(from);
        if (qty > a) msgs.push({ level: "error", code: "short", text: L(`ของพร้อมโอนที่ ${from.code} ไม่พอ (พร้อม ${Math.max(0, a)} / ขอ ${qty})`, `Not enough available at ${from.code} (${Math.max(0, a)} / ${qty})`, `${from.code} 可用不足（${Math.max(0, a)} / ${qty}）`) });
      }
    }
    const a0 = p && from ? (avail.get(`${from.id}:${p.id}`) ?? 0) - (used.get(`${from.id}:${p.id}`) ?? 0) : null;
    const st: PvRow["status"] = msgs.some((m) => m.level === "error") ? "error" : msgs.some((m) => m.level === "warn") ? "warn" : "ok";
    if (st !== "error" && p && from && to && qty > 0) {
      used.set(`${from.id}:${p.id}`, (used.get(`${from.id}:${p.id}`) ?? 0) + qty);
      const k = `${from.id}>${to.id}`;
      const g = groups.get(k) ?? { from: from.id, to: to.id, note: "", lines: [], rows: [] };
      const ex = g.lines.find((l) => l.product_id === p.id);
      if (ex) { ex.qty += qty; msgs.push({ level: "info", code: "merged", text: L("สินค้าซ้ำในคำขอเดียวกัน — รวมจำนวนเป็นบรรทัดเดียว", "Same product in the same request — quantities merged", "同一申请重复商品 — 已合并数量") }); }
      else g.lines.push({ product_id: p.id, sku: p.sku, qty });
      g.rows.push(x.r); groups.set(k, g);
      const rs = typeof x.rec.note === "string" ? x.rec.note.trim() : "";
      if (rs) reasons.set(k, (reasons.get(k) ?? new Set()).add(rs.slice(0, 80)));
      const nb = typeof x.rec.need_by === "string" ? x.rec.need_by : null;
      if (nb && (!needBy.has(k) || nb < needBy.get(k)!)) needBy.set(k, nb);
    }
    out.push({
      r: x.r, cell: addr(x.r, 0), sku: p?.sku ?? sku, name: p?.name_th ?? null, product_id: p?.id ?? null, status: st, msgs,
      cells: {
        qty: { cur: null, next: qty || null, changed: st !== "error" },
        from: { cur: x.rec.from ?? null, next: from ? bName(from) : null, changed: suggested },
        to: { cur: null, next: to ? bName(to) : null },
        avail: { cur: a0, next: a0 != null && qty ? a0 - qty : a0 },
        km: { cur: null, next: from && to ? (km(from, to) != null ? Math.round(km(from, to)! * 10) / 10 : null) : null },
      },
    });
  }
  // แบ่งใบละไม่เกิน 50 รายการ (ตรงกับเส้นทางสร้างใบโอน)
  const plan: TransferGroup[] = [];
  for (const [k, g] of groups) {
    const rs = [...(reasons.get(k) ?? [])].join(" / "), nb = needBy.get(k);
    const note = [L("คำขอจากชีต", "Sheet request", "表格申请"), rs, nb ? L(`ต้องการภายใน ${nb}`, `needed by ${nb}`, `需要日期 ${nb}`) : ""].filter(Boolean).join(" · ").slice(0, 200);
    for (let i = 0; i < g.lines.length; i += 50) plan.push({ ...g, note, lines: g.lines.slice(i, i + 50) });
  }
  const notes = [
    L(`จะสร้างคำขอโอน ${plan.length} ใบ (แบ่งตาม ต้นทาง → ปลายทาง) · สถานะ “รออนุมัติ” เสมอ — ต้นทาง/สายอนุมัติเป็นผู้อนุมัติที่หน้าโอนย้าย`, `Creates ${plan.length} transfer request(s) (one per source → destination) · always “awaiting approval” — approved by the source/approval chain on the transfers page`, `将创建 ${plan.length} 张调拨申请 · 始终“待审批”`),
    L("ชีตไม่อนุมัติ ไม่สแกน ไม่ส่งของ และไม่ตัดสต๊อก — สต๊อกจองเมื่อต้นทางอนุมัติตามขั้นตอนเดิม", "The sheet never approves, scans, ships or moves stock — stock is reserved when the source approves", "表格不审批/不扫描/不发货/不动库存"),
    L("ของพร้อมโอน = มีในคลัง + ระหว่างส่งออก − จองโอน − จองบิล − พักตรวจ − กันสต๊อก (สูตรเดียวกับหน้าสต๊อก) ณ ตอนพรีวิว", "Available = on hand + out − reserved − held/quarantine (same as the stock page), at preview time", "可用 = 在库 + 在途出 − 预留 − 隔离/保留"),
  ];
  for (const x of blockers) notes.push(`⛔ ${x}`);
  const cols: PvCol[] = [
    { key: "qty", fmt: "int", ...L3("จำนวนที่ขอ", "Qty requested", "申请数量") },
    { key: "from", fmt: "text", ...L3("จากสาขา", "From", "调出") },
    { key: "to", fmt: "text", ...L3("ไปสาขา", "To", "调入") },
    { key: "avail", fmt: "int", ...L3("พร้อมโอนที่ต้นทาง → หลังขอ", "Available at source → after", "调出可用 → 申请后") },
    { key: "km", fmt: "num", ...L3("ระยะทาง (กม.)", "Distance (km)", "距离（公里）") },
  ];
  const st = { rows: out.length, changed: 0, ok: 0, warn: 0, error: 0, skip: 0, remove: 0 };
  for (const r of out) { st[r.status]++; if (r.status !== "error") st.changed++; }
  const structural = v.issues.filter((i) => i.code === "header" || i.code === "sheet_missing" || i.code === "too_many_rows").length;
  const blocking = st.error + structural + blockers.length;
  return {
    template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: new Date().toISOString(), lang,
    columns: cols, rows: out, findings: [], notes, stats: st, blocking, can_cost: false, review_only: false,
    applyable: blocking === 0 && plan.length > 0 && v.structureOk,
    apply_opts: { blockers }, context: { requests: plan.length, lines: plan.reduce((s, g) => s + g.lines.length, 0) },
    plan: { kind: "transfer_request", groups: plan },
  };
}
