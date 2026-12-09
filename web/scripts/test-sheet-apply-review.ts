// =====================================================================
// ทดสอบ "นำไปใช้กับระบบ" ของชีตแม่แบบ ผลนับสต๊อก · สินค้าในแคมเปญ · ข้อมูลสินค้าหลายรายการ — ข้อมูลจริงไม่เปลี่ยน
//   รัน: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/test-sheet-apply-review.ts
//   ① แม่แบบ: นำไปใช้ผ่านเซิร์ฟเวอร์ · สิทธิ์สร้าง (inventory.count ใหม่)
//   ② ผลนับ (ฐานข้อมูลจำลองในหน่วยความจำ — ไม่มีรอบนับจริงถูกสร้าง): แถว→บรรทัดรอบนับ · SN · SKU นอกรอบ · Blind ไม่หลุดยอดระบบ/ผลนับคนอื่น
//      · นับซ้ำ (เฉพาะรายการนับซ้ำ · คนอื่นนับ) · สถานะส่งตรวจแล้ว · ผู้รับผิดชอบ · สิทธิ์ · ส่งตรวจได้เมื่อครบ · แผน → /api/pos/count record (+submit) ไม่มี approve
//   ③ แคมเปญ (แคมเปญจริง อ่านอย่างเดียว): เพิ่ม/เอาออก · ต้องยืนยันการเอาออก · เนื้อคำขอบันทึก = ข้อมูลเดิมทุกช่อง · สิทธิ์ admin · ย้อน (ชน/ไม่ชน)
//   ④ ข้อมูลสินค้า (สินค้าจริง อ่านอย่างเดียว): แผนแยกเปิดขาย/แก้ฟิลด์/ปิดขาย · ต้องมีเหตุผล · ไม่มี price.list = ผิด · ย้อน (ข้ามช่องที่ถูกแก้ต่อ)
//   ⑤ ฐานข้อมูลจริง "ในธุรกรรมที่ย้อนกลับ" (ROLLBACK) ด้วยพนักงานทดสอบชั่วคราวในธุรกรรม: pos_count_open/record/submit (สาขา [UAT]) ·
//      pos_save_campaign (แคมเปญ [TEST]) ด้วยเนื้อคำขอจาก campaignSaveBody · pos_review_product + pos_import_prices/pos_revert_price_batch — ไม่มีอะไรค้างในระบบ
//   ผู้ใช้สมมติ (synthetic authz) ไม่ใช่พนักงานจริง · Caller ปลอมจับคำขอที่จะส่งเข้าเส้นทางเดิม (ไม่ยิงจริง)
// =====================================================================
import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEMPLATES, newBinding, serverApply, templateAllowed, templateById, templateSheetWithRows } from "../src/lib/sheets/templates";
import { addr, type Workbook } from "../src/lib/sheets/model";
import { buildPreview, reconcile, type ApplyPlan, type Preview } from "../src/lib/server/sheet-preview";
import { templateRows, type Who } from "../src/lib/server/sheet-templates";
import { applyPlan, campaignFieldDiff, campaignSaveBody, revertApply, CAMPAIGN_FIELDS } from "../src/lib/server/sheet-apply";
import type { Caller, RouteKey } from "../src/lib/server/internal-route";
import type { AppAuthz } from "../src/lib/sso/types";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const DB = process.env.SUPABASE_DB_URL!;
let fails = 0, passes = 0;
const ok = (c: boolean | undefined, m: string, extra?: unknown) => { if (c) { passes++; console.log(`  ✓ ${m}`); } else { fails++; console.error(`  ✕ ${m}`, extra !== undefined ? JSON.stringify(extra).slice(0, 900) : ""); } };
const psql = (sql: string) => execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-At", "-q"], { input: sql, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const U = (n: number) => `bbbbbbbb-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ACT = U(1), OTHER = U(2);

const ALL = ["sheet.use", "sheet.apply", "product.view", "sales.view", "price.list", "inventory.count", "inventory.count_approve", "campaign.manage", "admin.permission_manage", "product.bulk_activate", "admin.product_manage", "report.cost"];
function who(name: string, o: { allow?: string[]; deny?: string[]; employee?: string | null; scope?: string } = {}): Who {
  const ov: Record<string, string> = {};
  for (const k of o.allow ?? ALL) ov[k] = "allow";
  for (const k of o.deny ?? []) ov[k] = "deny";
  return { email: `zz-apply-${name}@test.invalid`, authz: { allowed: true, isSuperadmin: false, employee_id: o.employee === undefined ? ACT : o.employee, role: "staff", data_scope: o.scope ?? "company", branch_ids: [], brand_ids: [], max_discount_percent: 0, permission_overrides: ov, field_access: {}, brand_access: {} } as AppAuthz };
}
const OWNER = who("owner");
const wbOf = (sh: ReturnType<typeof templateSheetWithRows>["sheet"]): Workbook => ({ sheets: [sh as unknown as Workbook["sheets"][number]] });
const setCell = (wb: Workbook, a: string, v: unknown) => { if (v === null) delete wb.sheets[0].cells[a]; else wb.sheets[0].cells[a] = { v: v as never }; };

// Caller ปลอม: จับคำขอที่จะส่งเข้าเส้นทางเดิม
type Call = { k: RouteKey; method: string; body: Record<string, unknown> };
function stub(reply: (c: Call) => { status: number; json: Record<string, unknown> } = () => ({ status: 200, json: { ok: true } })): { call: Caller; calls: Call[] } {
  const calls: Call[] = [];
  return { calls, call: async (k, method, body) => { const c = { k, method, body: body as Record<string, unknown> }; calls.push(c); return reply(c); } };
}

// ฐานข้อมูลจำลอง (เฉพาะตารางรอบนับ) — ตัวกรองแบบ PostgREST ที่ใช้จริงในโค้ด
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mockSb(t: Record<string, Record<string, unknown>[]>): SupabaseClient {
  const from = (name: string) => {
    let rows = [...(t[name] ?? [])]; let head = false, cnt = false, rng: [number, number] | null = null, lim: number | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const b: any = {
      select: (_c?: string, o?: { count?: string; head?: boolean }) => { if (o?.head) head = true; if (o?.count) cnt = true; return b; },
      eq: (k: string, v: unknown) => { rows = rows.filter((r) => r[k] === v); return b; },
      neq: (k: string, v: unknown) => { rows = rows.filter((r) => r[k] !== v); return b; },
      in: (k: string, vs: unknown[]) => { rows = rows.filter((r) => vs.includes(r[k])); return b; },
      is: (k: string, v: unknown) => { rows = rows.filter((r) => (r[k] ?? null) === v); return b; },
      gte: (k: string, v: string) => { rows = rows.filter((r) => String(r[k]) >= v); return b; },
      lte: (k: string, v: string) => { rows = rows.filter((r) => String(r[k]) <= v); return b; },
      order: () => b, not: () => b, limit: (n: number) => { lim = n; return b; }, range: (f: number, to: number) => { rng = [f, to]; return b; },
      single: async () => ({ data: rows[0] ?? null, error: rows[0] ? null : { message: `mock ${name}: not found` } }),
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => { let out = rows; if (rng) out = out.slice(rng[0], rng[1] + 1); if (lim != null) out = out.slice(0, lim); return Promise.resolve({ data: head ? null : out, error: null, count: cnt ? rows.length : null }).then(res, rej); },
    };
    return b;
  };
  return { from, storage: { from: () => ({ createSignedUrls: async () => ({ data: [] }) }) }, rpc: async () => ({ data: null, error: { message: "mock: no rpc" } }) } as unknown as SupabaseClient;
}

(async () => {
  // ────────────────────────────── ① แม่แบบ ──────────────────────────────
  console.log("① แม่แบบ: นำไปใช้ผ่านเซิร์ฟเวอร์ · สิทธิ์");
  for (const id of ["stock_count", "campaign_sku", "product_bulk"]) ok(serverApply(templateById(id)), `${id}: apply.server (นำไปใช้กับระบบได้)`);
  ok(!serverApply(templateById("price")) && !serverApply(templateById("cost")), "ราคา/ต้นทุนยังใช้หน้านำเข้าเดิม (ไม่ใช่ server)");
  ok(TEMPLATES.filter((t) => ["stock_count", "campaign_sku", "product_bulk"].includes(t.id)).every((t) => !/ตรวจทานเท่านั้น|review only/i.test(`${t.system.th} ${t.system.en} ${t.desc.th}`)), "ป้าย/คำอธิบายไม่มี “ตรวจทานเท่านั้น” แล้ว");
  const sc = templateById("stock_count")!;
  ok(templateAllowed(sc, (k) => k === "inventory.count"), "พนักงานที่มีแค่ inventory.count สร้างชีตผลนับได้");
  ok(!templateAllowed(sc, (k) => k === "sheet.use"), "ไม่มีสิทธิ์นับ = สร้างไม่ได้");

  // ────────────────────────────── ② ผลนับ (จำลอง) ──────────────────────────────
  console.log("② ผลนับสต๊อก (ฐานข้อมูลจำลองในหน่วยความจำ)");
  const BR = U(10), PL = U(11), RUN = U(12), SES = U(13), PA = U(21), PS = U(22), PC = U(23), PD = U(24);
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const SYS = { A: 98761, S: 98762, C: 98763, D: 98764 };
  const fixture = (over: { status?: string; assignees?: string[]; lines?: Partial<Record<string, Record<string, unknown>>>; photos?: number; require_photo?: boolean } = {}) => {
    const L = (pid: string, sku: string, ts: boolean, sys: number, extra: Record<string, unknown> = {}) => ({ session_id: SES, product_id: pid, sku, name: `[TEST] ${sku}`, track_serial: ts, unit_cost: 100, snapshot_qty: sys, sys1: null, sys2: null, final_sys: null, count1: null, count2: null, final_qty: null, variance: null, variance_value: null, skipped: false, skip_reason: null, needs_recount: false, count1_by: null, count1_at: null, count2_by: null, count2_at: null, sn_check: null, count1_sns: null, count2_sns: null, ...extra, ...(over.lines?.[sku] ?? {}) });
    return mockSb({
      pos_count_runs: [{ id: RUN, plan_id: PL, branch_id: BR, run_date: today, starts_at: new Date(Date.now() - 3600_000).toISOString(), due_at: new Date(Date.now() + 3600_000).toISOString(), status: "in_progress", session_id: SES, claimed_by: OTHER, claimed_at: new Date().toISOString(), history: [], cancel_reason: null }],
      pos_count_plans: [{ id: PL, name: "[TEST] plan", count_kind: "choose", require_photo: !!over.require_photo, mode: "cutoff", blind: true, scope_type: "products", scope: {} }],
      branches: [{ id: BR, name: "[TEST] BR", name_th: "[TEST] สาขาทดสอบ" }],
      pos_count_sessions: [{ id: SES, count_no: "SC-TEST-0001", status: over.status ?? "counting", count_kind: "sn", blind: true, mode: "cutoff", ow_linked: false, created_at: new Date().toISOString(), submitted_at: null, submitted_by: null, approved_at: null, approved_by: null, result: null, assignees: over.assignees ?? [], created_by: OTHER, recount_other: true, branch_id: BR }],
      pos_count_lines: [L(PA, "ZZ-A", false, SYS.A), L(PS, "ZZ-SN", true, SYS.S), L(PC, "ZZ-C", false, SYS.C, { count1: 5, count1_by: OTHER }), L(PD, "ZZ-D", false, SYS.D)],
      pos_count_photos: Array.from({ length: over.photos ?? 0 }, (_, i) => ({ id: U(90 + i), session_id: SES, product_id: null, path: "x", note: null, taken_by: null, taken_at: new Date().toISOString(), deleted_at: null })),
      employees: [], products: [],
    });
  };
  const COUNTER = who("counter", { allow: ["sheet.use", "sheet.apply", "inventory.count"] });
  const SI = (k: string) => sc.columns.findIndex((c) => c.key === k);
  const countWb = (rows: Record<string, unknown>[]) => wbOf(templateSheetWithRows(sc, rows, "th").sheet);
  const bS = newBinding(sc, countWb([]).sheets[0].name, { run_id: RUN });
  const pvOf = (mock: SupabaseClient, rows: Record<string, unknown>[], w: Who = COUNTER) => { const wb = countWb(rows); return buildPreview(mock, w, sc, { ...bS, sheet: wb.sheets[0].name }, wb, "th", 1); };
  // prefill (create_from_template) จากรอบนับจำลอง: Blind ซ่อนยอดระบบ
  const pre = await templateRows(fixture(), COUNTER, sc, { mode: "count_run", run_id: RUN }, "th");
  ok(pre.rows.length === 4 && pre.rows.every((r) => r.system == null) && !JSON.stringify(pre).includes(String(SYS.A)), "prefill จากรอบนับแบบปิดยอด: ไม่มียอดระบบในชีต");
  const rowsBase = [{ sku: "ZZ-A", counted: 10 }, { sku: "ZZ-SN", serial: "sn-1, SN-2" }, { sku: "ZZ-C", counted: 6 }, { sku: "ZZ-NOT-IN-RUN", counted: 1 }, { sku: "ZZ-D" }];
  const pv1 = await pvOf(fixture(), rowsBase);
  const row = (pv: Preview, sku: string) => pv.rows.find((r) => r.sku === sku)!;
  ok(row(pv1, "ZZ-NOT-IN-RUN").status === "error" && row(pv1, "ZZ-NOT-IN-RUN").msgs.some((m) => m.code === "not_in_run"), "SKU ไม่อยู่ในรอบนับ = ผิด");
  ok(pv1.blocking > 0 && !pv1.applyable, "มีแถวผิด → นำไปใช้ไม่ได้");
  ok(!JSON.stringify(pv1).match(/9876[1-4]/), "Blind: ไม่มียอดระบบหลุดในผลพรีวิวทั้งก้อน");
  ok(row(pv1, "ZZ-C").msgs.some((m) => m.code === "overwrite_other"), "ทับผลนับของพนักงานอื่น → เตือน");
  ok(row(pv1, "ZZ-D").status === "skip", "ช่องนับว่าง = ไม่เปลี่ยน");
  const pv2 = await pvOf(fixture(), rowsBase.filter((r) => r.sku !== "ZZ-NOT-IN-RUN"));
  const plan2 = pv2.plan as Extract<ApplyPlan, { kind: "stock_count" }>;
  ok(pv2.applyable && plan2?.kind === "stock_count" && plan2.lines.length === 3, `แผนบันทึก 3 บรรทัด (applyable ${pv2.applyable})`, pv2.notes);
  ok(plan2.lines.find((l) => l.sku === "ZZ-SN")?.sns?.join() === "SN-1,SN-2" && plan2.lines.find((l) => l.sku === "ZZ-A")?.qty === 10 && plan2.lines.find((l) => l.sku === "ZZ-SN")?.qty === undefined, "SN → รายการ SN (ตัวใหญ่) · ไม่มี SN → จำนวน");
  ok(pv2.apply_opts?.submit?.available === false && /1/.test(pv2.apply_opts.submit.blockers[0] ?? ""), "ยังเหลือรายการไม่ได้นับ → ส่งตรวจไม่ได้", pv2.apply_opts);
  ok(pv2.expect?.length === 3 && pv2.expect.every((e) => e.ref === SES), "ค่าที่คาด (ตรงตามพรีวิว) อ้างรอบนับนี้");
  const pvFull = await pvOf(fixture(), [...rowsBase.filter((r) => r.sku !== "ZZ-NOT-IN-RUN" && r.sku !== "ZZ-D"), { sku: "ZZ-D", counted: 0 }]);
  ok(pvFull.apply_opts?.submit?.available === true, "นับครบทุกบรรทัด → ส่งตรวจได้");
  const pvPh = await pvOf(fixture({ require_photo: true }), [...rowsBase.filter((r) => r.sku !== "ZZ-NOT-IN-RUN" && r.sku !== "ZZ-D"), { sku: "ZZ-D", counted: 0 }]);
  ok(pvPh.apply_opts?.submit?.available === false && pvPh.apply_opts.submit.blockers.some((b) => /รูป/.test(b)), "ตารางนับต้องมีรูป แต่ยังไม่มี → ส่งตรวจไม่ได้ (รูปยังแนบที่หน้านับ)");
  const pvSn = await pvOf(fixture(), [{ sku: "ZZ-SN", counted: 2 }, { sku: "ZZ-A", counted: 1 }]);
  ok(row(pvSn, "ZZ-SN").msgs.some((m) => m.code === "serial_scan_required"), "สินค้ามี SN กรอกแค่จำนวน = ผิด (ตรงกับ pos_count_record serial_scan_required)");
  const pvSn2 = await pvOf(fixture(), [{ sku: "ZZ-SN", counted: 3, serial: "A1,A2" }, { sku: "ZZ-A", counted: 1, serial: "A1" }]);
  ok(row(pvSn2, "ZZ-SN").msgs.some((m) => m.code === "sn_count"), "จำนวน ≠ จำนวน SN = ผิด");
  ok(row(pvSn2, "ZZ-A").msgs.some((m) => m.code === "sn_ignored"), "สินค้าไม่ติดตาม SN ใส่ SN → เตือนว่าไม่เก็บ");
  const pvDupSn = await pvOf(fixture(), [{ sku: "ZZ-SN", serial: "X1,X1" }]);
  ok(row(pvDupSn, "ZZ-SN").msgs.some((m) => m.code === "sn_dup"), "SN ซ้ำ = ผิด");
  // นับซ้ำ: เฉพาะรายการนับซ้ำ · ต้องไม่ใช่ผู้นับรอบแรก · Blind ไม่เปิดผลรอบแรกของคนอื่น
  const rc = fixture({ status: "recount", lines: { "ZZ-A": { count1: 4, count1_by: ACT, needs_recount: true }, "ZZ-C": { count1: 55501, count1_by: OTHER, needs_recount: true }, "ZZ-D": { count1: 2, count1_by: OTHER } } });
  const pvR = await pvOf(rc, [{ sku: "ZZ-A", counted: 9 }, { sku: "ZZ-C", counted: 7 }, { sku: "ZZ-D", counted: 3 }]);
  ok(row(pvR, "ZZ-A").msgs.some((m) => m.code === "recount_other"), "นับซ้ำรายการที่ตัวเองนับรอบแรก = ผิด (recount_other)");
  ok(row(pvR, "ZZ-D").msgs.some((m) => m.code === "not_in_recount"), "แก้รายการที่ไม่ต้องนับซ้ำ = ผิด");
  ok(row(pvR, "ZZ-C").status !== "error" && !JSON.stringify(pvR).includes("55501"), "Blind นับซ้ำ: ไม่หลุดผลรอบแรกของคนอื่น");
  const pvR2 = await pvOf(rc, [{ sku: "ZZ-C", counted: 7 }]);
  ok(pvR2.applyable && (pvR2.plan as Extract<ApplyPlan, { kind: "stock_count" }>).lines.length === 1 && pvR2.expect?.[0].round === 2, "นับซ้ำ: แผน 1 บรรทัด (count2)");
  const pvRev = await pvOf(fixture({ status: "review" }), [{ sku: "ZZ-A", counted: 1 }]);
  ok(!pvRev.applyable && pvRev.blocking > 0 && pvRev.notes.some((n) => /review/.test(n)), "รอบนับส่งตรวจแล้ว → แก้ไม่ได้");
  const pvAs = await pvOf(fixture({ assignees: [OTHER] }), [{ sku: "ZZ-A", counted: 1 }]);
  ok(!pvAs.applyable && pvAs.apply_opts?.blockers?.some((b) => /ผู้รับผิดชอบ/.test(b)), "ไม่ได้อยู่ในรายชื่อผู้รับผิดชอบ → นำไปใช้ไม่ได้");
  const pvNo = await pvOf(fixture(), [{ sku: "ZZ-A", counted: 1 }], who("noperm", { allow: ["sheet.use", "sheet.apply", "inventory.count_plan"], deny: ["inventory.count"] }));
  ok(!pvNo.applyable && pvNo.apply_opts?.blockers?.some((b) => /inventory\.count/.test(b)), "ไม่มีสิทธิ์นับ (มีแค่ตั้งตาราง) → นำไปใช้ไม่ได้");
  const pvNoEmp = await pvOf(fixture(), [{ sku: "ZZ-A", counted: 1 }], who("noemp", { allow: ["sheet.use", "sheet.apply", "inventory.count"], employee: null }));
  ok(!pvNoEmp.applyable, "บัญชีไม่ผูกพนักงาน → นำไปใช้ไม่ได้ (ต้องรู้ว่าใครนับ)");
  // แผน → เส้นทางเดิม
  const s1 = stub((c) => ({ status: 200, json: c.body.action === "record" ? { saved: 3, pending: 1 } : { status: "review", recount: 0 } }));
  const r1 = await applyPlan(sb, s1.call, pvFull.plan!, { submit: false });
  ok(s1.calls.length === 1 && s1.calls[0].k === "count" && s1.calls[0].body.action === "record" && (s1.calls[0].body.lines as unknown[]).length === 4, "นำไปใช้ = POST /api/pos/count {record} ครั้งเดียว (ไม่ส่งตรวจถ้าไม่เลือก)");
  ok(JSON.stringify(s1.calls[0].body.lines).includes('"sns":["SN-1","SN-2"]') && JSON.stringify(s1.calls[0].body.lines).includes('"qty":10'), "บรรทัด SN ส่ง sns · บรรทัดจำนวนส่ง qty (รูปแบบเดียวกับหน้านับ)");
  ok(r1.ok && r1.target_id === SES && !r1.snapshot?.approve, "ผลนำไปใช้อ้างรอบนับ");
  const s2 = stub((c) => ({ status: 200, json: c.body.action === "record" ? { saved: 4 } : { status: "recount", recount: 2 } }));
  const r2 = await applyPlan(sb, s2.call, pvFull.plan!, { submit: true });
  ok(s2.calls.map((c) => c.body.action).join() === "record,submit" && /นับซ้ำ 2/.test(r2.message), `ส่งตรวจถ้าเลือก → record แล้ว submit · ${r2.message}`);
  ok(![...s1.calls, ...s2.calls].some((c) => c.body.action === "approve"), "ไม่มีการอนุมัติจากชีตเด็ดขาด");
  const s3 = stub((c) => (c.body.action === "submit" ? { status: 409, json: { error: "ยังมีรายการที่ไม่ได้นับ" } } : { status: 200, json: {} }));
  const r3 = await applyPlan(sb, s3.call, pvFull.plan!, { submit: true });
  ok(r3.partial && !r3.ok && /ส่งตรวจไม่สำเร็จ/.test(r3.message), "บันทึกแล้วแต่ส่งตรวจไม่สำเร็จ → แจ้งผลบางส่วน");
  let e4 = ""; try { await applyPlan(sb, stub(() => ({ status: 409, json: { error: "count_not_assignee" } })).call, pvFull.plan!, {}); } catch (e) { e4 = String(e); }
  ok(/บันทึกผลนับไม่สำเร็จ/.test(e4), "เส้นทางเดิมปฏิเสธ → แจ้งข้อความของระบบ");
  let e5 = ""; try { await revertApply(sb, stub().call, { template: "stock_count", target_id: SES, snapshot: { session_id: SES } }, "ทดสอบย้อน"); } catch (e) { e5 = String(e); }
  ok(/ย้อนอัตโนมัติไม่ได้/.test(e5), "ผลนับย้อนอัตโนมัติไม่ได้ (บอกวิธีแก้)");

  // ────────────────────────────── ③ แคมเปญ ──────────────────────────────
  console.log("③ สินค้าในแคมเปญ (แคมเปญจริง อ่านอย่างเดียว · Caller ปลอม)");
  const camp = templateById("campaign_sku")!;
  const cmp = (await sb.from("campaigns").select("*").is("archived_at", null).eq("eligible_scope", "selected").order("created_at", { ascending: false }).limit(20)).data?.find((c) => true) ?? null;
  const KI = (k: string) => camp.columns.findIndex((c) => c.key === k);
  if (cmp) {
    const cr = (await templateRows(sb, OWNER, camp, { mode: "campaign", campaign_id: cmp.id }, "th")).rows;
    const curSkus = new Set(cr.map((r) => String(r.sku).toUpperCase()));
    const add = (await sb.from("products").select("id,sku,brand_id").eq("is_active", true).not("brand_id", "is", null).order("sku").limit(200)).data!.find((p) => !curSkus.has(p.sku.toUpperCase()))!;
    const wbK = wbOf(templateSheetWithRows(camp, cr.slice(1), "th").sheet);
    const n = cr.length - 1;
    setCell(wbK, addr(n + 1, KI("sku")), add.sku); setCell(wbK, addr(n + 1, KI("role")), "ร่วมรายการ");
    const bK = newBinding(camp, wbK.sheets[0].name, { campaign_id: cmp.id });
    const pvK = await buildPreview(sb, OWNER, camp, bK, wbK, "th", 1);
    const plK = pvK.plan as Extract<ApplyPlan, { kind: "campaign_sku" }>;
    ok(plK?.kind === "campaign_sku" && plK.version === Number(cmp.version), `แผนแคมเปญ “${cmp.name}” อ้างเวอร์ชันปัจจุบัน ${cmp.version}`);
    if (cr.length) ok(pvK.stats.remove === 1 && pvK.apply_opts?.confirm_remove === 1 && plK.removed === 1, "ลบแถว 1 → เอาออก 1 รายการ ต้องยืนยัน");
    ok(plK.eligible.some((x) => x.sku === add.sku), "แถวใหม่อยู่ในแผน (ร่วมรายการ)");
    const sysOk = pvK.findings.some((f) => f.id === "system_ok");
    ok(sysOk === pvK.applyable || !sysOk, `ตัวตรวจของหน้าแคมเปญ ${sysOk ? "ผ่าน" : "ไม่ผ่าน"} · applyable ${pvK.applyable}`, pvK.findings);
    // เนื้อคำขอบันทึก = ข้อมูลเดิมทุกช่อง
    const body = campaignSaveBody(cmp, plK.eligible, plK.gifts);
    ok(CAMPAIGN_FIELDS.every((f) => (f === "time_from" || f === "time_to" ? (cmp[f] == null ? body[f] === null : String(cmp[f]).startsWith(String(body[f]))) : JSON.stringify(body[f] ?? null) === JSON.stringify(cmp[f] ?? null))) && body.id === cmp.id && body.version === cmp.version, "campaignSaveBody: ทุกช่องของแคมเปญเท่าเดิม (+ id/เวอร์ชัน) · เวลาเป็น HH:MM");
    ok(campaignFieldDiff(cmp, { ...cmp }).length === 0 && campaignFieldDiff(cmp, { ...cmp, name: `${cmp.name}x` }).join() === "name" && campaignFieldDiff({ time_from: "22:00:00" }, { time_from: "22:00" }).length === 0, "campaignFieldDiff จับช่องที่เปลี่ยน (เวลา HH:MM = HH:MM:SS)");
    if (plK.removed) { let e = ""; try { await applyPlan(sb, stub().call, plK, {}); } catch (x) { e = String(x); } ok(/ยืนยัน/.test(e), "ไม่ยืนยันการเอาออก → ไม่ส่งคำขอ"); }
    const sk = stub();
    const rk = await applyPlan(sb, sk.call, plK, { confirm_remove: true });
    ok(sk.calls.length === 1 && sk.calls[0].k === "campaigns" && sk.calls[0].method === "POST" && sk.calls[0].body.id === cmp.id, "นำไปใช้ = POST /api/admin/campaigns (ตัวบันทึกเดิม) ครั้งเดียว");
    ok((sk.calls[0].body.eligible_products as { sku: string }[]).some((x) => x.sku === add.sku) && !(sk.calls[0].body.eligible_products as { sku: string }[]).some((x) => cr[0] && x.sku === cr[0].sku && cr[0].role === "eligible"), "คำขอมีแถวใหม่ และไม่มีแถวที่เอาออก");
    ok(rk.ok && (rk.snapshot?.before as unknown[]).length === cr.length && rk.items.some((i) => i.sku === add.sku), "เก็บรายการเดิมไว้ย้อน + รายการเปลี่ยน");
    const stale = { ...plK, version: plK.version - 1 };
    let es = ""; try { await applyPlan(sb, stub().call, stale, { confirm_remove: true }); } catch (x) { es = String(x); }
    ok(/ถูกแก้ระหว่างนี้/.test(es), "เวอร์ชันแคมเปญไม่ตรง → หยุด ให้พรีวิวใหม่");
    // ย้อน: รายการปัจจุบัน = ที่ชีตตั้ง → ส่งรายการเดิม · ไม่ตรง → ไม่ทับ
    const cur = (rk.snapshot!.before as { product_id: string; sku: string; role: string; gift_qty: number; gift_group: string | null; gift_priority: number }[]);
    const sv = stub();
    const rv = await revertApply(sb, sv.call, { template: "campaign_sku", target_id: cmp.id, snapshot: { campaign_id: cmp.id, before: [{ product_id: add.id, sku: add.sku, role: "eligible", gift_qty: 1, gift_group: null, gift_priority: 0 }], after: cur } }, "ทดสอบย้อน");
    ok(rv.ok && sv.calls.length === 1 && (sv.calls[0].body.eligible_products as { sku: string }[])[0]?.sku === add.sku, "ย้อน: รายการยังเป็นแบบที่ชีตตั้ง → บันทึกรายการเดิมผ่านตัวบันทึกเดิม");
    const sv2 = stub();
    const rv2 = await revertApply(sb, sv2.call, { template: "campaign_sku", target_id: cmp.id, snapshot: { campaign_id: cmp.id, before: cur, after: [{ product_id: add.id, sku: add.sku, role: "eligible", gift_qty: 1, gift_group: null, gift_priority: 0 }] } }, "ทดสอบย้อน");
    ok(!rv2.ok && !sv2.calls.length && rv2.conflicts.length === 1, "ย้อน: รายการถูกแก้ต่อแล้ว → ไม่ทับ (ไม่ส่งคำขอ)");
    // สิทธิ์: ไม่มี admin.permission_manage (ตัวบันทึกแคมเปญเดิมต้องมี) → นำไปใช้ไม่ได้
    const pvKn = await buildPreview(sb, who("campaign-only", { allow: ["sheet.use", "sheet.apply", "campaign.manage", "sales.view"] }), camp, bK, wbK, "th", 1);
    ok(!pvKn.applyable && pvKn.apply_opts?.blockers?.some((b) => /admin\.permission_manage/.test(b)), "มีแค่ campaign.manage → นำไปใช้ไม่ได้ (บอกเหตุผล)");
    // reconcile: คาดตามรายการปัจจุบัน → ตรง
    const rec = await reconcile(sb, OWNER, "campaign_sku", cur.map((x) => ({ product_id: x.product_id, sku: x.sku, ref: cmp.id, vals: { role: x.role, gift_qty: x.gift_qty, gift_group: x.gift_group, gift_priority: x.gift_priority } })));
    ok(rec.total === cur.length && rec.matched === rec.total, `reconcile แคมเปญ (รายการปัจจุบัน): ${rec.matched}/${rec.total}`);
    const rec2 = await reconcile(sb, OWNER, "campaign_sku", cur.slice(1).map((x) => ({ product_id: x.product_id, sku: x.sku, ref: cmp.id, vals: { role: x.role, gift_qty: x.gift_qty, gift_group: x.gift_group, gift_priority: x.gift_priority } })));
    if (cur.length >= 2) ok(rec2.mismatches.some((m) => m.field === "extra"), "reconcile แคมเปญ: รายการเกินจากที่คาด = ไม่ตรง");
    const rec3 = await reconcile(sb, OWNER, "campaign_sku", [...cur, { product_id: add.id, sku: add.sku, role: "eligible", gift_qty: 1, gift_group: null, gift_priority: 0 }].map((x) => ({ product_id: x.product_id, sku: x.sku, ref: cmp.id, vals: { role: x.role, gift_qty: x.gift_qty, gift_group: x.gift_group, gift_priority: x.gift_priority } })));
    ok(rec3.mismatches.some((m) => m.sku === add.sku && m.field === "missing"), "reconcile แคมเปญ: รายการที่คาดแต่ไม่มีในระบบ = ไม่ตรง");
  } else console.log("  · ไม่มีแคมเปญแบบเลือกสินค้า — ข้าม");

  // ────────────────────────────── ④ ข้อมูลสินค้า ──────────────────────────────
  console.log("④ ข้อมูลสินค้าหลายรายการ (สินค้าจริง อ่านอย่างเดียว · Caller ปลอม)");
  const bulk = templateById("product_bulk")!;
  const PI = (k: string) => bulk.columns.findIndex((c) => c.key === k);
  const inact = (await templateRows(sb, OWNER, bulk, { mode: "filter", status: "inactive" }, "th")).rows.filter((r) => Number(r.cur_price) > 0 && r.brand && r.category).slice(0, 2);
  const act = (await templateRows(sb, OWNER, bulk, { mode: "filter", status: "active" }, "th")).rows.slice(0, 2);
  const brandsAll = (await sb.from("brands").select("name").order("name").limit(5)).data!.map((b) => String(b.name));
  const rowsP = [...inact, ...act];
  const wbP = wbOf(templateSheetWithRows(bulk, rowsP, "th").sheet);
  if (inact[0]) setCell(wbP, addr(1, PI("activate")), true);
  if (inact[1]) setCell(wbP, addr(2, PI("brand")), brandsAll.find((b) => b !== inact[1].brand) ?? brandsAll[0]);
  setCell(wbP, addr(inact.length + 1, PI("activate")), false); // ปิดขาย
  const bP = newBinding(bulk, wbP.sheets[0].name);
  const pvP = await buildPreview(sb, OWNER, bulk, bP, wbP, "th", 1);
  const plP = pvP.plan as Extract<ApplyPlan, { kind: "product_bulk" }>;
  ok(plP?.kind === "product_bulk" && plP.items.length === (inact[0] ? 1 : 0) + (inact[1] ? 1 : 0) + 1, `แผนข้อมูลสินค้า ${plP?.items.length} รายการ (เฉพาะที่เปลี่ยน)`, pvP.rows.map((r) => [r.sku, r.status, r.msgs.map((m) => m.code)]));
  ok(pvP.apply_opts?.needs_reason === true, "ต้องใส่เหตุผล");
  const deact = plP.items.find((i) => i.deactivate);
  ok(!!deact && act[0] && deact.sku === act[0].sku, "ติ๊กเปิดขายออก → แผนปิดขาย (ผ่านหน้าตรวจสินค้า)");
  let er = ""; try { await applyPlan(sb, stub().call, plP, { reason: "x" }); } catch (e) { er = String(e); }
  ok(/เหตุผล/.test(er), "ไม่มีเหตุผล → ไม่ส่งคำขอ");
  const sp = stub((c) => ({ status: 200, json: c.k === "product_review_bulk" ? { ok: (c.body.items as unknown[]).length, failed: [], prices_changed: 0, batch_id: null } : { product: {} } }));
  const rp = await applyPlan(sb, sp.call, plP, { reason: "ทดสอบนำไปใช้" });
  const bulkCalls = sp.calls.filter((c) => c.k === "product_review_bulk"), patchCalls = sp.calls.filter((c) => c.k === "product_review");
  ok(bulkCalls.every((c) => c.body.reason === "ทดสอบนำไปใช้") && (!inact[0] || bulkCalls.some((c) => c.body.activate === true && (c.body.items as { product_id: string }[]).length === 1)), "เปิดขาย → bulk activate:true เฉพาะแถวที่เปิดขาย");
  ok(!inact[1] || bulkCalls.some((c) => c.body.activate === false && (c.body.items as { brand_id?: string }[])[0]?.brand_id !== undefined), "แก้แบรนด์ → bulk activate:false พร้อม brand_id");
  ok(patchCalls.length === 1 && (patchCalls[0].body.patch as { is_active?: boolean }).is_active === false && Number.isInteger(patchCalls[0].body.version), "ปิดขาย → PATCH /api/admin/product-review {is_active:false} พร้อมเวอร์ชันล่าสุด");
  ok(rp.rows.length === plP.items.length && !!rp.snapshot?.before && !!rp.snapshot?.after, "ผลรายตัว + ค่าก่อน/หลังไว้ย้อน");
  // แผนสมมติ (ไม่มีสินค้าที่พร้อมเปิดขายจริงในระบบตอนนี้): เปิดขาย 2 + แก้หมวด 1 + ราคา → แยกคำขอถูก + ผลรายตัว
  const ids3 = plP.items.slice(0, 1).map((p) => p.product_id);
  const synth = { kind: "product_bulk" as const, items: [
    ...(ids3[0] ? [{ product_id: ids3[0], sku: "S1", activate: true as const, price: 199 }] : []),
    { product_id: U(301), sku: "S2", activate: true as const }, { product_id: U(302), sku: "S3", category_id: U(303) },
  ] };
  const spf = stub((c) => ({ status: c.k === "product_review" ? 409 : 200, json: c.k === "product_review_bulk" ? { ok: 0, failed: (c.body.items as { product_id: string }[]).filter((i) => i.product_id === U(301)).map((i) => ({ product_id: i.product_id, sku: "S2", ok: false, error: "ยังขาดราคา / แบรนด์ / หมวดหมู่" })), batch_id: c.body.activate ? U(304) : null } : { error: "สินค้าถูกแก้โดยผู้อื่น" } }));
  const rpf = await applyPlan(sb, spf.call, synth, { reason: "ทดสอบนำไปใช้" });
  const bA = spf.calls.find((c) => c.k === "product_review_bulk" && c.body.activate === true), bB = spf.calls.find((c) => c.k === "product_review_bulk" && c.body.activate === false);
  ok((bA?.body.items as unknown[]).length === synth.items.filter((i) => "activate" in i).length && (bB?.body.items as { category_id?: string }[])[0]?.category_id === U(303) && !(bB?.body.items as { activate?: unknown }[])[0]?.activate, "เปิดขาย → bulk activate:true · แก้ฟิลด์อย่างเดียว → bulk activate:false (ไม่เปิดขายเกิน)");
  ok(!ids3[0] || (bA?.body.items as { product_id: string; price?: number }[]).find((i) => i.product_id === ids3[0])?.price === 199, "ราคาใหม่ส่งไปกับรายการ (ระบบทำเป็นชุดราคาย้อนได้)");
  ok(rpf.rows.some((r) => !r.ok && r.sku === "S2" && /ยังขาด/.test(r.error ?? "")) && rpf.partial && rpf.batch_id === U(304), "ระบบปฏิเสธรายตัว → ผลรายแถวพร้อมเหตุผล · เก็บเลขชุดราคาไว้ย้อน");
  const spd = stub((c) => ({ status: c.k === "product_review" ? 409 : 200, json: c.k === "product_review" ? { error: "สินค้าถูกแก้โดยผู้อื่น" } : { failed: [] } }));
  const rpd = await applyPlan(sb, spd.call, plP, { reason: "ทดสอบนำไปใช้" });
  ok(!deact || rpd.rows.some((r) => !r.ok && /ถูกแก้/.test(r.error ?? "")), "ปิดขายไม่สำเร็จ → ผลรายแถวพร้อมเหตุผลของระบบ");
  // ไม่มี price.list แต่เปลี่ยนราคา = ผิด (ระบบจะปฏิเสธทั้งชุด)
  const wbP2 = wbOf(templateSheetWithRows(bulk, rowsP.slice(0, 1), "th").sheet);
  setCell(wbP2, addr(1, PI("price")), Math.round(Number(rowsP[0]?.cur_price ?? 100) + 10));
  const pvNp = await buildPreview(sb, who("noprice", { deny: ["price.list"] }), bulk, newBinding(bulk, wbP2.sheets[0].name), wbP2, "th", 1);
  ok(pvNp.rows[0]?.msgs.some((m) => m.code === "no_price_perm" && m.level === "error"), "เปลี่ยนราคาแต่ไม่มี price.list = ผิด");
  const pvNb = await buildPreview(sb, who("nobulk", { deny: ["product.bulk_activate"] }), bulk, bP, wbP, "th", 1);
  ok(!pvNb.applyable && pvNb.apply_opts?.blockers?.some((b) => /bulk_activate/.test(b)), "ไม่มี product.bulk_activate → นำไปใช้ไม่ได้");
  const pvBr = await buildPreview(sb, who("branchscope", { scope: "branch" }), bulk, bP, wbP, "th", 1);
  ok(!pvBr.applyable, "ขอบเขตไม่ใช่ระดับบริษัท → นำไปใช้ไม่ได้ (ตรงกับ catalogAccess)");
  // ย้อน: คืนเฉพาะช่องที่ยังเป็นค่าที่ชีตตั้ง
  const real = (await sb.from("products").select("id,sku,name_th,price,brand_id,category_id,track_serial,is_active,serial_policy_confirmed,kind_policy_confirmed").in("id", plP.items.map((i) => i.product_id))).data!;
  const snapOf = (p: Record<string, unknown>) => ({ sku: p.sku, name: p.name_th, price: Number(p.price), brand_id: p.brand_id ?? null, category_id: p.category_id ?? null, track_serial: !!p.track_serial, is_active: !!p.is_active, serial_policy_confirmed: !!p.serial_policy_confirmed, kind_policy_confirmed: !!p.kind_policy_confirmed });
  const [p0, p1] = real;
  if (p0 && p1) {
    const before = { [p0.id]: { ...snapOf(p0), is_active: !p0.is_active }, [p1.id]: { ...snapOf(p1), is_active: !p1.is_active } };
    const after = { [p0.id]: snapOf(p0), [p1.id]: { ...snapOf(p1), is_active: !p1.is_active, brand_id: "zz" } }; // p1: ระบบตอนนี้ ≠ ค่าที่ชีตตั้ง → ชน
    const sr = stub();
    const rr = await revertApply(sb, sr.call, { template: "product_bulk", target_id: null, snapshot: { before, after, price_batches: [] } }, "ทดสอบย้อน");
    ok(sr.calls.length === 1 && sr.calls[0].body.product_id === p0.id && (sr.calls[0].body.patch as { is_active?: boolean }).is_active === !p0.is_active, "ย้อน: คืนค่าเดิมผ่าน PATCH product-review เฉพาะสินค้าที่ยังเป็นค่าที่ชีตตั้ง");
    ok(rr.conflicts.some((c) => c.sku === p1.sku), "ย้อน: ช่องที่ถูกแก้ต่อแล้ว → ข้าม (แจ้งชน)");
    const sr2 = stub();
    await revertApply(sb, sr2.call, { template: "product_bulk", target_id: null, snapshot: { before: {}, after: {}, price_batches: [U(77)] } }, "ทดสอบย้อน");
    ok(sr2.calls[0]?.k === "pricing" && sr2.calls[0].body.action === "revert_batch", "ย้อนชุดราคา → /api/admin/pricing revert_batch (ตัวย้อนเดิม)");
  }
  const rcp = await reconcile(sb, OWNER, "product_bulk", real.map((p) => ({ product_id: p.id, sku: p.sku, vals: { price: Number(p.price), brand_id: p.brand_id, is_active: p.is_active } })));
  ok(rcp.matched === rcp.total && rcp.total === real.length, `reconcile ข้อมูลสินค้า (ค่าปัจจุบัน): ${rcp.matched}/${rcp.total}`);

  // ────────────────────────────── ⑤ ฐานข้อมูลจริงในธุรกรรมที่ย้อนกลับ ──────────────────────────────
  console.log("⑤ RPC จริงในธุรกรรม ROLLBACK (พนักงานทดสอบชั่วคราว · ไม่มีอะไรค้าง)");
  const UAT = "2c770306-1611-4bb2-a4e3-34066a912dde";
  const tp = (await sb.from("stock_levels").select("product_id,qty_on_hand,products!inner(sku,track_serial,is_stocked)").eq("branch_id", UAT).neq("qty_on_hand", 0).limit(200)).data ?? [];
  const pick1 = tp.find((x) => { const p = (Array.isArray(x.products) ? x.products[0] : x.products) as { track_serial: boolean; is_stocked: boolean }; return !p.track_serial && p.is_stocked; });
  const pickS = tp.find((x) => { const p = (Array.isArray(x.products) ? x.products[0] : x.products) as { track_serial: boolean; is_stocked: boolean }; return p.track_serial && p.is_stocked; });
  const TE = "cccccccc-0000-4000-8000-000000000001";
  const emp = `insert into employees(id, employee_code, first_name, role, data_scope) values (${q(TE)}, 'ZZTEST-SHEET-APPLY', '[TEST] sheet apply', 'hq', 'company');`;
  if (pick1 && pickS) {
    const sku1 = ((Array.isArray(pick1.products) ? pick1.products[0] : pick1.products) as { sku: string }).sku, skuS = ((Array.isArray(pickS.products) ? pickS.products[0] : pickS.products) as { sku: string }).sku;
    const sns = ((await sb.from("serials").select("serial_no").eq("product_id", pickS.product_id).eq("branch_id", UAT).eq("status", "in_stock").limit(2)).data ?? []).map((x) => String(x.serial_no));
    const plan: ApplyPlan = { kind: "stock_count", session_id: "__S__", run_id: "__R__", branch_id: UAT, round: 1, lines: [{ product_id: pick1.product_id as string, sku: sku1, qty: Number(pick1.qty_on_hand) + 1 }, { product_id: pickS.product_id as string, sku: skuS, sns: sns.length ? sns : ["ZZ-TEST-SN-1"] }] };
    const cap = stub(); await applyPlan(sb, cap.call, plan, {});
    const lines = JSON.stringify(cap.calls[0].body.lines);
    const out = psql(`begin;
${emp}
create temp table zz_before as select sum(qty_on_hand) s, count(*) n from stock_levels where branch_id=${q(UAT)};
create temp table zz_s as select (pos_count_open(${q(TE)}, ${q(UAT)}, 'products', ${q(JSON.stringify({ product_ids: [pick1.product_id, pickS.product_id] }))}::jsonb, 'cutoff', true, '{"qty":0,"pct":0,"value":0,"recount_other":true}'::jsonb, '[TEST] sheet apply', '{}'::uuid[], 'sn', null)->>'id')::uuid id;
select 'rec', pos_count_record(${q(TE)}, (select id from zz_s), ${q(lines)}::jsonb);
select 'lines', json_agg(json_build_object('sku', sku, 'c1', count1, 'by', count1_by, 'sns', count1_sns) order by sku) from pos_count_lines where session_id=(select id from zz_s);
-- สาขาผูกคลังกลาง: เส้นทางเดิมตรวจ SN กับ OneWarehouse ก่อนส่งตรวจ (verifyOwSerials → pos_count_set_sn_check) — จำลองผลตรวจในธุรกรรม
select 'snchk', count(pos_count_set_sn_check(l.session_id, l.product_id, (select jsonb_agg(jsonb_build_object('sn', x, 'verdict', 'match')) from unnest(l.count1_sns) x))) from pos_count_lines l join pos_count_sessions s on s.id=l.session_id where l.session_id=(select id from zz_s) and l.track_serial and s.ow_linked;
select 'sub', pos_count_submit(${q(TE)}, (select id from zz_s));
select 'ses', status, posted, approved_at is null from pos_count_sessions where id=(select id from zz_s);
select 'stock', (select s from zz_before) = (select sum(qty_on_hand) from stock_levels where branch_id=${q(UAT)});
rollback;`);
    const get = (k: string) => out.split("\n").find((l) => l.startsWith(`${k}|`))?.slice(k.length + 1) ?? "";
    const ln = JSON.parse(get("lines") || "[]") as { sku: string; c1: number; by: string; sns: string[] | null }[];
    ok(ln.length === 2 && ln.every((l) => l.by === TE) && ln.find((l) => l.sku === sku1)?.c1 === Number(pick1.qty_on_hand) + 1 && (ln.find((l) => l.sku === skuS)?.sns?.length ?? 0) >= 1, `pos_count_record รับคำขอจากแผน: ผู้นับ = ผู้ใช้ชีต · ${sku1} = ${Number(pick1.qty_on_hand) + 1} · ${skuS} = SN`, ln);
    ok(/"status"\s*:\s*"(review|recount)"/.test(get("sub")), `pos_count_submit: ${get("sub").slice(0, 120)}`);
    ok(/^(review|recount)\|f\|t$/.test(get("ses")), `ส่งตรวจแล้วยังไม่อนุมัติ/ไม่ปรับสต๊อก (${get("ses")})`);
    ok(get("stock") === "t", "สต๊อกสาขาไม่เปลี่ยน (ไม่มีการอนุมัติ)");
  } else console.log("  · สาขา [UAT] ไม่มีสินค้าพอ — ข้ามรอบนับในธุรกรรม");

  const prods = (await sb.from("products").select("id,sku,name_th").eq("is_active", true).order("sku").limit(4)).data!;
  const row1 = { name: "[TEST] sheet apply campaign", description: "zz test", code: null, discount_type: "amount", discount_value: 0, max_discount: null, min_spend: 0, target_segment: "all", starts_at: "2026-12-01", ends_at: "2026-12-31", usage_limit: null, per_customer_limit: null, active: false, brand_ids: [], branch_ids: [], channels: [], is_automatic: true, promo_type: "gift", eligible_scope: "selected", eligible_min_qty: null, eligible_across_sku: true, gift_mode: "per_bill", gift_per_qty: 1, gift_cap: null, cover_url: null, days_of_week: [1, 3], time_from: "22:00", time_to: "02:00", gift_allow_skip: false };
  const refs1 = [{ product_id: prods[0].id, sku: prods[0].sku, name: prods[0].name_th, role: "eligible", gift_qty: 1, gift_group: null, gift_priority: 0 }, { product_id: prods[1].id, sku: prods[1].sku, name: prods[1].name_th, role: "gift", gift_qty: 1, gift_group: "A", gift_priority: 0 }];
  // แถวในฐานข้อมูลหลังบันทึกครั้งแรก (เวลาเป็น HH:MM:SS) → เนื้อคำขอครั้งที่สองจาก campaignSaveBody
  const dbLike = { ...row1, id: "__ID__", version: 1, time_from: "22:00:00", time_to: "02:00:00" };
  const el = [{ product_id: prods[2].id, sku: prods[2].sku, role: "eligible" as const, gift_qty: 1, gift_group: null, gift_priority: 0 }];
  const gf = [{ product_id: prods[1].id, sku: prods[1].sku, role: "gift" as const, gift_qty: 2, gift_group: "A", gift_priority: 0 }, { product_id: prods[3].id, sku: prods[3].sku, role: "gift" as const, gift_qty: 1, gift_group: "A", gift_priority: 1 }];
  const body = campaignSaveBody(dbLike, el, gf);
  const { id: _i, version: _v, eligible_products: _e, gift_products: _g, ...prow } = body; void _i; void _v; void _e; void _g;
  const refs2 = [...el, ...gf].map((x) => ({ ...x, name: "" }));
  const cout = psql(`begin;
${emp}
create temp table zz_c as select (pos_save_campaign(null, ${q(TE)}, 0, ${q(JSON.stringify(row1))}::jsonb, ${q(JSON.stringify(refs1))}::jsonb)->>'id')::uuid id;
create temp table zz_r1 as select to_jsonb(c) - 'version' - 'updated_at' j from campaigns c where id=(select id from zz_c);
select 'save2', pos_save_campaign((select id from zz_c), ${q(TE)}, 1, ${q(JSON.stringify(prow))}::jsonb, ${q(JSON.stringify(refs2))}::jsonb);
select 'same', (select j from zz_r1) = (select to_jsonb(c) - 'version' - 'updated_at' from campaigns c where id=(select id from zz_c));
select 'prods', json_agg(json_build_object('sku', sku, 'role', role, 'q', gift_qty, 'g', gift_group, 'p', gift_priority) order by role, gift_priority, sku) from campaign_products where campaign_id=(select id from zz_c);
rollback;`);
    const cg = (k: string) => cout.split("\n").find((l) => l.startsWith(`${k}|`))?.slice(k.length + 1) ?? "";
  ok(/"version"\s*:\s*2/.test(cg("save2")), "pos_save_campaign รับเนื้อคำขอจาก campaignSaveBody (เวอร์ชัน 2) — แคมเปญ [TEST] ในธุรกรรม");
  ok(cg("same") === "t", "ช่องอื่นของแคมเปญเท่าเดิมทุกช่อง (รวมเวลา 22:00–02:00 · วัน · ช่องว่าง)");
  const cp = JSON.parse(cg("prods") || "[]") as { sku: string; role: string; q: number; g: string | null; p: number }[];
  ok(cp.length === 3 && cp.some((x) => x.sku === prods[2].sku && x.role === "eligible") && cp.some((x) => x.sku === prods[1].sku && x.q === 2) && !cp.some((x) => x.sku === prods[0].sku), "รายการสินค้าเปลี่ยนตามแผน (เพิ่ม/แก้จำนวน/เอาออก · กลุ่ม+ลำดับสำรอง)", cp);
  const exists = psql(`select count(*) from campaigns where name='[TEST] sheet apply campaign'; select count(*) from employees where employee_code='ZZTEST-SHEET-APPLY';`).trim().split("\n");
  ok(exists.every((x) => x === "0"), "หลัง ROLLBACK ไม่มีแคมเปญ/พนักงานทดสอบค้างในระบบ");

  const rp1 = (await sb.from("products").select("id,sku,brand_id,category_id,review_version,price,is_active").not("brand_id", "is", null).not("category_id", "is", null).gt("price", 0).order("sku").limit(1)).data?.[0];
  const otherBrand = (await sb.from("brands").select("id").neq("id", rp1?.brand_id ?? "").limit(1)).data?.[0];
  if (rp1 && otherBrand) {
    const pout = psql(`begin;
${emp}
select 'r1', (pos_review_product(${q(rp1.id)}, ${q(TE)}, ${rp1.review_version}, ${q(JSON.stringify({ brand_id: otherBrand.id, serial_policy_confirmed: true, kind_policy_confirmed: true }))}::jsonb, '[TEST] sheet apply')->>'brand_id') = ${q(otherBrand.id)};
select 'r2', (pos_review_product(${q(rp1.id)}, ${q(TE)}, (select review_version from products where id=${q(rp1.id)}), ${q(JSON.stringify({ brand_id: rp1.brand_id }))}::jsonb, '[TEST] revert')->>'brand_id') = ${q(rp1.brand_id)};
create temp table zz_b as select (pos_import_prices(${q(TE)}, '{"title":"[TEST] sheet apply"}'::jsonb, ${q(JSON.stringify([{ product_id: rp1.id, list_price: Number(rp1.price) + 1 }]))}::jsonb)->>'batch_id')::uuid id;
select 'p1', price = ${Number(rp1.price) + 1} from products where id=${q(rp1.id)};
select 'rv', pos_revert_price_batch(${q(TE)}, (select id from zz_b), '[TEST] revert') is not null;
select 'p2', price = ${Number(rp1.price)} from products where id=${q(rp1.id)};
rollback;`);
    const pg = (k: string) => pout.split("\n").find((l) => l.startsWith(`${k}|`))?.slice(k.length + 1) ?? "";
    ok(pg("r1") === "t" && pg("r2") === "t", "pos_review_product: แก้แบรนด์แล้วย้อนกลับด้วยรูปแบบคำขอเดียวกับตัวย้อน (ในธุรกรรม)");
    ok(pg("p1") === "t" && pg("rv") === "t" && pg("p2") === "t", "pos_import_prices → pos_revert_price_batch คืนราคาเดิม (ในธุรกรรม)");
    const after = (await sb.from("products").select("brand_id,price,review_version").eq("id", rp1.id).single()).data!;
    ok(after.brand_id === rp1.brand_id && Number(after.price) === Number(rp1.price) && after.review_version === rp1.review_version, "สินค้าจริงไม่เปลี่ยนหลัง ROLLBACK");
  }

  console.log(`\nผล: ผ่าน ${passes} · ไม่ผ่าน ${fails}`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
