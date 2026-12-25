// =====================================================================
// อ่าน + ตรวจชีตแม่แบบ "แผนค่าคอมมิชชัน" (3 ชีต) → แผนพร้อมใช้ (lib/commission/engine Plan) + ปัญหารายช่อง
//   ฟังก์ชันล้วน (ไม่แตะฐานข้อมูล) — บริบท (แบรนด์/หมวด/สินค้า/สาขา/คน/แผนในระบบ) เซิร์ฟเวอร์โหลดตามสิทธิ์ผู้ใช้
//   ใช้ร่วม: แผง "ปัญหา" (template-lint) · พรีวิว (จำลองยอดจริง) · นำไปใช้ (/api/admin/commission apply_sheet ตรวจซ้ำ)
//   ตรวจ: อ้างแผน/รายการไม่มีจริง · ผู้รับผิดชอบหาย/ยังไม่ผูกคน · ขั้นไม่เรียง · % เกิน 50 (น่าสงสัย) / เกิน 100 · ส่วนแบ่งรวม > 100% (ผิด) / < 100% (เตือน)
//         แผนซ้อนช่วงเวลา+ขอบเขตเดียวกัน (ในชีต/ในระบบ) · คนนอกสาขาของแผน · วันที่กลับด้าน/ปี พ.ศ.-ค.ศ. · SKU/หมวด/แบรนด์/สาขาไม่พบหรือนอกสิทธิ์
//         กำไรขั้นต้นต้องมีสิทธิ์ดูต้นทุน · รุ่นในชีตไม่ตรงรุ่นในระบบ (มีคนนำไปใช้ก่อน)
// =====================================================================
import { addr } from "../sheets/model";
import type { Cell, Workbook } from "../sheets/model";
import { templateColumnMap, templateRecords, templateSheetsOf, type SheetTemplate, type T3, type TemplateBinding, type TplRecord } from "../sheets/templates";
import { goalMissing, goalMonths } from "./goals";
import { autoEnd, lineKeyOf, type Person, type Plan, type PlanLine, type Split } from "./engine";

export type CRef = { id: string; name: string };
export type CBranch = { id: string; code: string; name: string; brand_id: string | null };
export type CProduct = { id: string; sku: string; name_th: string; brand_id: string | null; category_id: string | null };
export type CPerson = { key: string; name: string; branches: string[]; role: string; active: boolean };
export type CExisting = { code: string; version: number; name: string; brand_id: string | null; starts_at: string; ends_at: string; status: string; lines: PlanLine[] };
export type CommissionCtx = {
  today: string;
  brands: CRef[]; brandsOutside?: CRef[]; categories: CRef[]; products: CProduct[];
  branches: CBranch[]; branchesOutside?: CBranch[]; people: CPerson[]; existing: CExisting[];
  /** ผู้ใช้ดูต้นทุนแบรนด์นี้ได้ไหม (กำไรขั้นต้น) */
  costOk?: (brand: string | null) => boolean;
  /** รหัสแผนที่มีในระบบแต่อยู่นอกแบรนด์ที่เห็น — ใช้ซ้ำไม่ได้ */
  codesOutside?: string[];
  /** สาขา → แบรนด์ที่ขาย (branch_brands · ร้านหลายแบรนด์) — ใช้ขยาย “<แบรนด์> ทุกสาขา” */
  branchBrands?: Record<string, string[]>;
  /** เป้ายอดขายรายเดือนของสาขา: สาขา → { YYYY-MM-01: เป้า } */
  storeTargets?: Record<string, Record<string, number>>;
};
/** ช่องสาขา: “ทุกสาขา” (= ว่าง) · “<แบรนด์> ทุกสาขา” = ทุกสาขาที่ขายแบรนด์นั้น (เฉพาะสาขาที่ผู้ใช้เห็น) · นอกนั้น = รหัส/ชื่อสาขา */
export const ALL_BRANCH_TOKENS = ["ทุกสาขา", "all branches", "全部门店"];
export const brandBranchToken = (brand: string, lang: "th" | "en" | "zh" = "th") => (lang === "en" ? `${brand} (all branches)` : lang === "zh" ? `${brand} 全部门店` : `${brand} ทุกสาขา`);
export function parseBrandBranchToken(s: string): string | null {
  const m = /^(.+?)\s*(?:ทุกสาขา|\(all branches\)|all branches|全部门店)$/i.exec(s.trim()) ?? /^ทุกสาขา\s*(?:ของ\s*)?(.+)$/i.exec(s.trim());
  return m ? m[1].trim() || null : null;
}
/** แถวตัวอย่าง (ปุ่ม “ดูตัวอย่างที่กรอกแล้ว”) — รหัสขึ้นต้นนี้นำไปใช้ไม่ได้ */
export const EXAMPLE_PREFIX = "EXAMPLE-";
/** รหัสแผนใหม่ที่แนะนำ: แบรนด์ (A–Z 0–9) + ปีเดือน ค.ศ. 2 หลัก เช่น 70MAI-2612 · ชนกับที่มี → -2, -3, … */
export function suggestPlanCode(brand: string, ymd: string, taken: Set<string>): string {
  const base = `${brand.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "PLAN"}-${ymd.slice(2, 4)}${ymd.slice(5, 7)}`;
  if (!taken.has(base.toUpperCase())) return base;
  for (let i = 2; i < 100; i++) if (!taken.has(`${base}-${i}`.toUpperCase())) return `${base}-${i}`;
  return `${base}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}
/** สาขาที่เห็นของแบรนด์ (แบรนด์หลักของสาขา หรือขายแบรนด์นั้นผ่าน branch_brands) */
export const branchesOfBrand = (ctx: Pick<CommissionCtx, "branches" | "branchBrands">, brandId: string) => ctx.branches.filter((b) => b.brand_id === brandId || (ctx.branchBrands?.[b.id] ?? []).includes(brandId));
export type CFix = { label: T3; sheet: string; set: Record<string, Cell | null> };
export type CIssue = { sheet: string; cell: string; r: number; col: string | null; level: "error" | "warn" | "info"; code: string; msg: T3; fixes?: CFix[]; /** รหัสแผนของแถว (ถ้ารู้) */ plan?: string };
export type CPlanOut = Plan & { expect_version: number | null; row: number; existing: CExisting | null };
export type CAnalysis = { plans: CPlanOut[]; issues: CIssue[]; sheets: { plan: string; targets: string; splits: string }; rows: number };

const L3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const low = (s: unknown) => String(s ?? "").trim().toLowerCase();
const splitList = (s: unknown) => String(s ?? "").split(/[,\n;、，]+/).map((x) => x.trim()).filter(Boolean);
const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US");

/** SKU ทั้งหมดที่ชีต "เป้าและขั้น" อ้างถึง (ทุกแถว ไม่ดูขอบเขต — เกินได้ไม่เป็นไร) → เซิร์ฟเวอร์โหลดเฉพาะสินค้าเหล่านี้แทนทั้งแคตตาล็อก */
export function commissionSheetSkus(wb: Workbook, t: SheetTemplate, b: TemplateBinding): string[] {
  const T = templateSheetsOf(wb, t, b).find((x) => x.part === "targets");
  if (!T) return [];
  return [...new Set(templateRecords(wb, T.t, T.b).flatMap((x) => splitList(x.rec.skus)))];
}

/** ตรวจ + แปลงทั้งไฟล์ */
export function analyzeCommission(wb: Workbook, t: SheetTemplate, b: TemplateBinding, ctx: CommissionCtx): CAnalysis {
  const parts = templateSheetsOf(wb, t, b);
  const P = parts.find((x) => x.part == null)!, T = parts.find((x) => x.part === "targets")!, S = parts.find((x) => x.part === "splits")!;
  const issues: CIssue[] = [];
  const recP = templateRecords(wb, P.t, P.b), recT = templateRecords(wb, T.t, T.b), recS = templateRecords(wb, S.t, S.b);
  const cm = { P: templateColumnMap(P.t), T: templateColumnMap(T.t), S: templateColumnMap(S.t) };
  const at = (which: "P" | "T" | "S", r: number, k: string | null) => (k && cm[which][k] != null ? addr(r, cm[which][k]) : addr(r, 0));
  const sheetOf = { P: P.b.sheet, T: T.b.sheet, S: S.b.sheet };
  let tagPlan: string | null = null;
  const push = (which: "P" | "T" | "S", r: number, k: string | null, level: CIssue["level"], code: string, msg: T3, fixes?: CFix[]) => issues.push({ sheet: sheetOf[which], cell: at(which, r, k), r, col: k, level, code, msg, ...(fixes?.length ? { fixes } : {}), ...(tagPlan ? { plan: tagPlan } : {}) });
  const cellOf = (which: "P" | "T" | "S", x: TplRecord, k: string) => x.raw[k];
  const setFix = (which: "P" | "T" | "S", r: number, k: string, v: Cell["v"], label: T3, old?: Cell): CFix => ({ label, sheet: sheetOf[which], set: { [at(which, r, k)]: { v, ...(old?.st ? { st: old.st } : {}) } } });

  const brandBy = new Map(ctx.brands.map((x) => [low(x.name), x]));
  const outBrand = new Map((ctx.brandsOutside ?? []).map((x) => [low(x.name), x]));
  const catBy = new Map(ctx.categories.map((x) => [low(x.name), x]));
  const skuBy = new Map(ctx.products.map((p) => [p.sku.trim().toUpperCase(), p]));
  const skuLoose = new Map(ctx.products.map((p) => [p.sku.replace(/[\s\-_./]/g, "").toUpperCase(), p]));
  const brBy = new Map<string, CBranch>(); for (const x of ctx.branches) { brBy.set(low(x.code), x); brBy.set(low(x.name), x); }
  const brOut = new Map<string, CBranch>(); for (const x of ctx.branchesOutside ?? []) { brOut.set(low(x.code), x); brOut.set(low(x.name), x); }
  const peopleByKey = new Map(ctx.people.map((p) => [p.key, p]));
  const peopleByName = new Map<string, CPerson[]>(); for (const p of ctx.people) { const k = low(p.name); peopleByName.set(k, [...(peopleByName.get(k) ?? []), p]); for (const part of p.name.split("·")) { const kk = low(part); if (kk && kk !== k) peopleByName.set(kk, [...(peopleByName.get(kk) ?? []), p]); } }
  const existingBy = new Map(ctx.existing.map((e) => [e.code.toUpperCase(), e]));
  /** รหัสที่มีในระบบแต่อยู่นอกแบรนด์ที่ผู้ใช้เห็น (ไม่บอกรายละเอียด — กันชนรหัส) */
  const outsideCodes = new Set((ctx.codesOutside ?? []).map((c) => c.toUpperCase()));

  /** ช่องบุคคล → [{k,n}] (ผูกแล้ว) · ข้อความ → หาจากชื่อ (ตรงคนเดียว = ผูกให้ · ไม่ใช่ = เตือน) */
  const persons = (which: "P" | "T" | "S", x: TplRecord, k: string, many: boolean, required: boolean, what: T3): Person[] => {
    const v = x.rec[k];
    if (v == null || v === "") { if (required) push(which, x.r, k, "error", `${k}_required`, L3(`ต้องระบุ${what.th}`, `${what.en} is required`, `必须填写${what.zh}`)); return []; }
    if (Array.isArray(v)) {
      const ppl = (v as Person[]).map((p) => ({ k: String(p.k), n: String(p.n) }));
      for (const p of ppl) { const hit = peopleByKey.get(p.k); if (hit && !hit.active) push(which, x.r, k, "warn", "person_inactive", L3(`${p.n} ไม่ได้ใช้งานแล้ว`, `${p.n} is inactive`, `${p.n} 已停用`)); }
      return many ? ppl : ppl.slice(0, 1);
    }
    const out: Person[] = [];
    for (const nm of many ? splitList(v) : [String(v).trim()]) {
      const hits = peopleByName.get(low(nm)) ?? [];
      if (hits.length === 1) { out.push({ k: hits[0].key, n: hits[0].name }); push(which, x.r, k, "info", "person_by_name", L3(`“${nm}” ผูกกับ ${hits[0].name} ให้อัตโนมัติ — ใช้ @ เลือกคนเพื่อความชัดเจน`, `“${nm}” matched ${hits[0].name} — use @ to pick explicitly`, `“${nm}”已匹配 ${hits[0].name}`)); }
      else { out.push({ k: "", n: nm }); push(which, x.r, k, "warn", "person_unlinked", L3(`“${nm}” ยังไม่ได้ผูกกับคนในระบบ${hits.length > 1 ? ` (ชื่อซ้ำ ${hits.length} คน)` : ""} — พิมพ์ @ แล้วเลือกคน`, `“${nm}” isn't linked to a person${hits.length > 1 ? ` (${hits.length} matches)` : ""} — type @ and pick`, `“${nm}”未关联人员 — 输入 @ 选择`)); }
    }
    return many ? out : out.slice(0, 1);
  };
  const branchIds = (which: "P" | "T" | "S", x: TplRecord, k: string): string[] => {
    const out: string[] = [];
    const list = splitList(x.rec[k]);
    if (list.some((nm) => ALL_BRANCH_TOKENS.includes(low(nm)))) return []; // “ทุกสาขา” = ไม่จำกัดสาขา
    for (const nm of list) {
      const hit = brBy.get(low(nm));
      if (hit) { out.push(hit.id); continue; }
      const bt = parseBrandBranchToken(nm);
      const bb = bt ? brandBy.get(low(bt)) ?? outBrand.get(low(bt)) ?? null : null;
      if (bb) {
        const ids = branchesOfBrand(ctx, bb.id).map((y) => y.id);
        if (!ids.length) push(which, x.r, k, "error", "brand_no_branches", L3(`“${nm}”: ไม่มีสาขาของแบรนด์ ${bb.name} ที่คุณดูแล`, `“${nm}”: no ${bb.name} branches in your scope`, `“${nm}”：您范围内没有 ${bb.name} 门店`));
        out.push(...ids); continue;
      }
      push(which, x.r, k, "error", brOut.has(low(nm)) ? "branch_outside" : "branch_unknown", brOut.has(low(nm)) ? L3(`สาขา “${nm}” อยู่นอกสาขาที่คุณดูแล`, `Branch “${nm}” is outside your branches`, `门店“${nm}”不在您的范围内`) : L3(`ไม่พบสาขา “${nm}”`, `Branch “${nm}” not found`, `未找到门店“${nm}”`));
    }
    return [...new Set(out)];
  };
  const yearOk = (ymd: string | null, which: "P" | "T" | "S", x: TplRecord, k: string) => {
    if (!ymd) return true;
    const y = Number(ymd.slice(0, 4));
    if (y >= 2020 && y <= 2100) return true;
    const fixY = y > 2400 ? y - 543 : y < 2000 && y > 1400 ? y + 543 : null;
    push(which, x.r, k, "error", "year_be_ce", L3(`ปี ${y} ผิดปกติ — สับสน พ.ศ./ค.ศ. หรือไม่?${fixY ? ` (น่าจะ ${fixY})` : ""}`, `Year ${y} looks wrong — BE/CE mix-up?${fixY ? ` (probably ${fixY})` : ""}`, `年份 ${y} 异常 — 佛历/公历混淆？`),
      fixY ? [setFix(which, x.r, k, `${fixY}${ymd.slice(4)}`, L3(`แก้เป็นปี ${fixY}`, `Use year ${fixY}`, `改为 ${fixY} 年`), cellOf(which, x, k))] : undefined);
    return false;
  };

  // ════════ ① แผน ════════
  const plans: CPlanOut[] = [];
  const codeSeen = new Map<string, number>();
  /** ช่วยกรอก (ไม่เก็บในแผน): คิดค่าคอมจาก + ค่าคอม % ทั้งแบรนด์ */
  const meta = new Map<string, { basis: string | null; rate: number | null; row: number }>();
  for (const x of recP) {
    const code = String(x.rec.code ?? "").trim();
    tagPlan = code || null;
    if (!code) continue;
    const cu = code.toUpperCase();
    if (codeSeen.has(cu)) { push("P", x.r, "code", "error", "code_dup", L3(`รหัสแผนซ้ำกับแถว ${codeSeen.get(cu)! + 1}`, `Duplicate plan code (row ${codeSeen.get(cu)! + 1})`, `计划代码重复`)); continue; }
    codeSeen.set(cu, x.r);
    if (cu.startsWith(EXAMPLE_PREFIX)) push("P", x.r, "code", "error", "example_row", L3("แถวตัวอย่าง — ดูวิธีกรอกแล้วลบ (ปุ่ม “ลบแถวตัวอย่าง”) หรือเปลี่ยนรหัสก่อนนำไปใช้", "Example row — remove it (“Remove examples”) or change the code before applying", "示例行 — 应用前请删除或改代码"));
    const name = String(x.rec.name ?? "").trim();
    if (name && (name.length < 2 || name.length > 160)) push("P", x.r, "name", "error", "name_len", L3("ชื่อแผนต้องยาว 2–160 ตัวอักษร", "Plan name must be 2–160 characters", "计划名称需 2–160 字符"));
    // แบรนด์
    const bName = String(x.rec.brand ?? "").trim();
    let brand: CRef | null = bName ? brandBy.get(low(bName)) ?? null : null;
    if (bName && !brand) {
      if (outBrand.has(low(bName))) push("P", x.r, "brand", "error", "brand_outside", L3(`แบรนด์ “${bName}” อยู่นอกแบรนด์ที่คุณดูแล — ตั้งค่าคอมไม่ได้`, `Brand “${bName}” is outside your brands`, `品牌“${bName}”不在您的权限内`));
      else {
        const cand = ctx.brands.filter((y) => low(y.name).includes(low(bName)) || low(bName).includes(low(y.name))).slice(0, 2);
        push("P", x.r, "brand", "error", "brand_unknown", L3(`ไม่พบแบรนด์ “${bName}”${cand.length ? ` — หมายถึง ${cand.map((c) => c.name).join(" / ")}?` : ""}`, `Brand “${bName}” not found${cand.length ? ` — ${cand.map((c) => c.name).join(" / ")}?` : ""}`, `未找到品牌“${bName}”`),
          cand.map((c) => setFix("P", x.r, "brand", c.name, L3(`ใช้ ${c.name}`, `Use ${c.name}`, `使用 ${c.name}`), cellOf("P", x, "brand"))));
      }
      brand = null;
    }
    const period = (x.rec.period as Plan["period_type"]) || "monthly";
    const start = typeof x.rec.start === "string" ? x.rec.start : null;
    const endRaw = typeof x.rec.end === "string" ? x.rec.end : null;
    const okS = yearOk(start, "P", x, "start"), okE = yearOk(endRaw, "P", x, "end");
    const end = endRaw ?? (start ? autoEnd(period, start) : null);
    if (start && okS && period === "monthly" && start.slice(8) !== "01") push("P", x.r, "start", "warn", "period_align", L3("รอบรายเดือนแต่วันเริ่มไม่ใช่วันที่ 1 — ตั้งรอบเป็น “กำหนดเอง” ถ้าตั้งใจ", "Monthly plan not starting on the 1st — use Custom if intended", "按月计划未从 1 号开始"));
    if (start && okS && period === "quarterly" && !(start.slice(8) === "01" && ["01", "04", "07", "10"].includes(start.slice(5, 7)))) push("P", x.r, "start", "warn", "period_align", L3("รอบรายไตรมาสควรเริ่ม 1 ม.ค./1 เม.ย./1 ก.ค./1 ต.ค.", "Quarterly plans should start on a quarter's first day", "季度计划应从季初开始"));
    if (start && endRaw && okS && okE && period !== "custom" && endRaw !== autoEnd(period, start)) push("P", x.r, "end", "warn", "period_end", L3(`วันสิ้นสุดไม่ตรงรอบ (${autoEnd(period, start)}) — ปล่อยว่างให้ระบบคิด หรือเปลี่ยนรอบเป็นกำหนดเอง`, `End date doesn't match the period (${autoEnd(period, start)})`, `结束日期与周期不符`), [setFix("P", x.r, "end", null, L3("ล้าง (ให้ระบบคิด)", "Clear (auto)", "清空（自动）"), cellOf("P", x, "end"))]);
    if (start && end && okS && okE && end >= start && (Date.parse(end) - Date.parse(start)) / 86400000 > 366) push("P", x.r, "end", "warn", "long_period", L3("ช่วงแผนยาวเกิน 1 ปี — ตรวจปีอีกครั้ง", "Plan longer than a year — check the year", "计划超过一年"));
    if (start && end && end < start) { /* กฎแถว date_order แจ้งแล้ว */ }
    const status = (x.rec.status as Plan["status"]) || "draft";
    const owner = persons("P", x, "owner", false, true, L3("ผู้รับผิดชอบ", "a responsible person", "负责人"))[0] ?? null;
    const approvers = persons("P", x, "approvers", true, false, L3("ผู้อนุมัติ", "approvers", "审批人"));
    const brs = branchIds("P", x, "branches");
    if (brand) for (const id of brs) { const bb = ctx.branches.find((y) => y.id === id); if (bb?.brand_id && bb.brand_id !== brand.id) push("P", x.r, "branches", "warn", "branch_brand", L3(`สาขา ${bb.code} เป็นของแบรนด์อื่น — ยอดแบรนด์นี้ที่สาขานั้นอาจน้อย/ไม่มี`, `Branch ${bb.code} belongs to another brand`, `门店 ${bb.code} 属于其他品牌`)); }
    const ex = existingBy.get(cu) ?? null;
    const ver = typeof x.rec.ver === "number" ? x.rec.ver : null;
    if (ex && ver != null && ver !== ex.version) push("P", x.r, "code", "error", "version_conflict", L3(`แผนนี้ในระบบเป็นรุ่น ${ex.version} แล้ว (ชีตเปิดจากรุ่น ${ver}) — มีคนนำไปใช้ก่อน เปิดชีตใหม่จากหน้าค่าคอมแล้วแก้อีกครั้ง`, `The system has v${ex.version} (sheet based on v${ver}) — reopen from the commission page`, `系统已是 v${ex.version}`));
    else if (ex && ver == null) push("P", x.r, "code", "info", "update_existing", L3(`รหัสนี้มีในระบบแล้ว (รุ่น ${ex.version} · ${ex.name}) — นำไปใช้ = สร้างรุ่น ${ex.version + 1}`, `Code exists (v${ex.version} · ${ex.name}) — applying creates v${ex.version + 1}`, `代码已存在 — 将创建 v${ex.version + 1}`));
    // รหัสแผน: ไม่มีในระบบ = แผนใหม่ · มีแล้ว = แก้แผนเดิม (รุ่นใหม่) — แบรนด์ต้องตรงกับแผนเดิม (กันพิมพ์รหัสชนแผนแบรนด์อื่น)
    if (!ex && outsideCodes.has(cu)) push("P", x.r, "code", "error", "code_taken", L3(`รหัส ${code} ถูกใช้แล้วโดยแผนที่คุณไม่มีสิทธิ์ — ใช้รหัสอื่น (กด “+ แผนใหม่”)`, `Code ${code} is used by a plan outside your access — use another code`, `代码已被使用`));
    if (!ex && !outsideCodes.has(cu)) push("P", x.r, "code", "info", "new_plan", L3(`รหัสใหม่ — นำไปใช้ = สร้างแผนใหม่ “${code}” (อยากแก้แผนเดิม กดช่องรหัสแล้วเลือกแผนจากรายการ)`, `New code — applying creates plan “${code}” (to edit an existing plan, pick it from the code list)`, `新代码 — 应用后创建新计划`));
    if (ex && ex.brand_id && brand && ex.brand_id !== brand.id) push("P", x.r, "brand", "error", "brand_changed", L3(`รหัส ${code} เป็นแผนของแบรนด์อื่นอยู่แล้ว — ใช้รหัสใหม่ (กด “+ แผนใหม่” ในช่องรหัส) หรือเลือกแบรนด์เดิม`, `Code ${code} already belongs to another brand's plan — use a new code (“+ New plan”) or keep its brand`, `代码 ${code} 已属于其他品牌的计划`));
    meta.set(code.toUpperCase(), { basis: typeof x.rec.basis === "string" ? x.rec.basis : null, rate: typeof x.rec.rate === "number" ? x.rec.rate : null, row: x.r });
    plans.push({
      code, name, brand_id: brand?.id ?? null, period_type: period, starts_at: start ? `${start}T00:00:00+07:00` : "", ends_at: end ? `${addDay(end)}T00:00:00+07:00` : "",
      status, owner_key: owner?.k || null, owner_name: owner?.n ?? "", approvers: approvers.filter((p) => p.k || p.n), branch_ids: brs, include_legacy: x.rec.legacy !== false,
      lines: [], splits: [], note: typeof x.rec.note === "string" ? x.rec.note.trim() || null : null, expect_version: ver, row: x.r, existing: ex,
    });
  }
  const planBy = new Map(plans.map((p) => [p.code.toUpperCase(), p]));

  // ════════ ② เป้าและขั้น ════════
  const lineSeen = new Map<string, number>(), lineRow = new Map<string, number>();
  for (const x of recT) {
    const pc = String(x.rec.plan ?? "").trim();
    const plan = planBy.get(pc.toUpperCase());
    tagPlan = plan?.code ?? (pc || null);
    if (!pc) continue;
    if (!plan) { push("T", x.r, "plan", "error", "plan_unknown", L3(`ไม่พบรหัสแผน “${pc}” ในชีต${sheetOf.P}`, `Plan code “${pc}” not in the ${sheetOf.P} sheet`, `计划表中没有“${pc}”`), nearCodes(pc).map((c) => setFix("T", x.r, "plan", c, L3(`ใช้ ${c}`, `Use ${c}`, `使用 ${c}`), cellOf("T", x, "plan")))); continue; }
    // แบบง่าย: ขอบเขตว่าง + มี SKU = เลือก SKU · มีหมวด = หมวด · ชื่อรายการว่าง = ตั้งจาก SKU/หมวด
    const skuList = splitList(x.rec.skus), catTxt = String(x.rec.category ?? "").trim();
    const scope = (x.rec.scope as PlanLine["scope"]) || (skuList.length ? "sku" : catTxt ? "category" : "brand");
    const hasRate = typeof x.rec.rate === "number" || [1, 2, 3, 4].some((n) => x.rec[`t${n}_rate`] != null);
    let name = String(x.rec.line ?? "").trim();
    if (!name) {
      if (scope === "sku" && skuList.length) name = skuList.length > 3 ? `${skuList.slice(0, 3).join(", ")} +${skuList.length - 3}` : skuList.join(", ");
      else if (scope === "category" && catTxt) name = catTxt;
      else if (scope === "brand" && hasRate) name = "ทั้งแบรนด์";
      else continue;
    }
    const lk = lineKeyOf(name);
    const dk = `${plan.code.toUpperCase()}|${lk}`;
    if (lineSeen.has(dk)) { push("T", x.r, "line", "error", "line_dup", L3(`รายการ “${name}” ซ้ำในแผนเดียวกัน (แถว ${lineSeen.get(dk)! + 1})`, `Line “${name}” duplicated in the plan`, `条目重复`)); continue; }
    lineSeen.set(dk, x.r); lineRow.set(dk, x.r);
    let category_id: string | null = null; const product_ids: string[] = [];
    if (scope === "category" || (x.rec.category != null && x.rec.category !== "")) {
      const cn = String(x.rec.category ?? "").trim();
      const c = cn ? catBy.get(low(cn)) : null;
      if (scope === "category" && !cn) push("T", x.r, "category", "error", "category_required", L3("ขอบเขต “หมวด” ต้องระบุหมวด", "Category scope needs a category", "类别范围需填写类别"));
      else if (cn && !c) { const cand = ctx.categories.filter((y) => low(y.name).includes(low(cn)) || low(cn).includes(low(y.name))).slice(0, 2); push("T", x.r, "category", "error", "category_unknown", L3(`ไม่พบหมวด “${cn}”`, `Category “${cn}” not found`, `未找到类别“${cn}”`), cand.map((y) => setFix("T", x.r, "category", y.name, L3(`ใช้ ${y.name}`, `Use ${y.name}`, `使用 ${y.name}`), cellOf("T", x, "category")))); }
      else if (c) category_id = c.id;
      if (scope !== "category" && cn) push("T", x.r, "category", "warn", "category_ignored", L3("ใส่หมวดแต่ขอบเขตไม่ใช่ “หมวด” — ระบบไม่ใช้หมวดนี้", "Category given but scope isn't Category — ignored", "范围不是类别，类别将被忽略"));
    }
    if (scope === "sku") {
      const list = skuList;
      if (!list.length) push("T", x.r, "skus", "error", "skus_required", L3("ขอบเขต “เลือก SKU” ต้องใส่ SKU อย่างน้อย 1 ตัว", "SKU scope needs at least one SKU", "SKU 范围至少需 1 个 SKU"));
      for (const s of list) {
        const p = skuBy.get(s.toUpperCase()) ?? null;
        if (p) { product_ids.push(p.id); if (plan.brand_id && p.brand_id && p.brand_id !== plan.brand_id) push("T", x.r, "skus", "warn", "sku_brand", L3(`${p.sku} เป็นสินค้าแบรนด์อื่น`, `${p.sku} belongs to another brand`, `${p.sku} 属于其他品牌`)); continue; }
        const loose = skuLoose.get(s.replace(/[\s\-_./]/g, "").toUpperCase());
        push("T", x.r, "skus", "error", "sku_unknown", L3(`ไม่พบ SKU “${s}”${loose ? ` — หมายถึง ${loose.sku}?` : " (หรืออยู่นอกแบรนด์ที่คุณเห็น)"}`, `SKU “${s}” not found${loose ? ` — ${loose.sku}?` : ""}`, `未找到 SKU“${s}”`),
          loose ? [setFix("T", x.r, "skus", splitList(x.rec.skus).map((y) => (y === s ? loose.sku : y)).join(", "), L3(`ใช้ ${loose.sku}`, `Use ${loose.sku}`, `使用 ${loose.sku}`), cellOf("T", x, "skus"))] : undefined);
      }
    } else if (x.rec.skus) push("T", x.r, "skus", "warn", "skus_ignored", L3("ใส่ SKU แต่ขอบเขตไม่ใช่ “เลือก SKU” — ระบบไม่ใช้", "SKUs given but scope isn't SKUs — ignored", "范围不是 SKU，将被忽略"));
    const metric = (x.rec.metric as PlanLine["metric"]) || "sales";
    if (metric === "margin" && ctx.costOk && !ctx.costOk(plan.brand_id)) push("T", x.r, "metric", "error", "margin_no_cost", L3("วัดจากกำไรขั้นต้นต้องมีสิทธิ์ดูต้นทุนของแบรนด์นี้ (report.cost)", "Margin targets need cost access for this brand", "按毛利需成本权限"));
    else if (metric === "margin" && !ctx.costOk) push("T", x.r, "metric", "error", "margin_no_cost", L3("วัดจากกำไรขั้นต้นต้องมีสิทธิ์ดูต้นทุน (report.cost)", "Margin targets need cost access", "按毛利需成本权限"));
    // เป้ามาจาก: “เป้ายอดขายของสาขา” = ใช้เป้ารายเดือนที่หัวหน้าตั้งในหน้ายอดขาย · ว่าง/กำหนดเอง = เป้าสาขาไม่มีผล
    const store = x.rec.target_from === "branch";
    if (store && metric !== "sales") push("T", x.r, "metric", "error", "store_target_metric", L3("เป้าของสาขาเป็นยอดขาย (บาท) — “วัดจาก” ต้องเป็นยอดขาย", "The branch target is in sales (THB) — “Measure” must be Sales", "门店目标为销售额 — “衡量”须为销售额"), [setFix("T", x.r, "metric", null, L3("วัดจากยอดขาย", "Measure sales", "按销售额"), cellOf("T", x, "metric"))]);
    if (store && typeof x.rec.target === "number") push("T", x.r, "target", "warn", "store_target_typed", L3("ใช้เป้าของสาขาอยู่ — ตัวเลขในช่องเป้าไม่ถูกใช้", "Using the branch target — the number typed here is ignored", "使用门店目标 — 此处数字不生效"), [setFix("T", x.r, "target", null, L3("ลบตัวเลขนี้", "Clear it", "清除"), cellOf("T", x, "target"))]);
    const target = !store && typeof x.rec.target === "number" ? x.rec.target : null;
    if (target === 0) push("T", x.r, "target", "warn", "target_zero", L3("เป้าเป็น 0 — ทุกคนถึงเป้าทันที", "Target is 0 — everyone reaches it", "目标为 0"));
    // นับยอดของ: “รวมสาขาที่เลือก” = รวมทั้งแผนเฉพาะสาขาที่เลือก (เป้าเดียว) · ตัวคิดเดิมไม่ต้องเปลี่ยน
    const creditRaw = (x.rec.credit as string) || (store ? "branch" : "seller");
    if (store && creditRaw !== "branch") push("T", x.r, "credit", "error", "store_target_credit", L3("เป้าของสาขาใช้ได้กับ “รวมทั้งสาขา” เท่านั้น (แต่ละสาขาเทียบเป้าของตัวเอง)", "The branch target only works with “Branch total” (each branch against its own target)", "门店目标仅适用于“门店合计”"), [setFix("T", x.r, "credit", "รวมทั้งสาขา", L3("เปลี่ยนเป็นรวมทั้งสาขา", "Use Branch total", "改为门店合计"), cellOf("T", x, "credit"))]);
    const credit = (creditRaw === "branches" ? "plan" : creditRaw) as PlanLine["credit"];
    const tier_on = (store ? "pct" : (x.rec.tier_on as PlanLine["tier_on"]) || (target ? "pct" : "abs")) as PlanLine["tier_on"];
    if (store && x.rec.tier_on === "abs") push("T", x.r, "tier_on", "warn", "store_target_abs", L3("ใช้เป้าของสาขาอยู่ — ขั้นคิดเป็น % ของเป้าเสมอ", "Using the branch target — tiers are always % of target", "使用门店目标 — 档位按目标%"), [setFix("T", x.r, "tier_on", null, L3("ล้างช่องนี้", "Clear", "清空"), cellOf("T", x, "tier_on"))]);
    if (tier_on === "pct" && !target && !store) push("T", x.r, "tier_on", "error", "pct_no_target", L3("ขั้นนับจาก % ของเป้า แต่ยังไม่ได้ใส่เป้า", "Tiers are % of target but no target is set", "按目标%但未设目标"));
    const pay = (x.rec.pay as PlanLine["pay"]) || "percent";
    // ขั้น
    const tiers: { min: number; rate: number; n: number }[] = [];
    for (let n = 1; n <= 4; n++) {
      const mn = x.rec[`t${n}_min`], rt = x.rec[`t${n}_rate`];
      if (mn == null && rt == null) continue;
      if (mn == null || rt == null) { push("T", x.r, mn == null ? `t${n}_min` : `t${n}_rate`, "error", "tier_pair", L3(`ขั้น ${n} ต้องมีทั้ง “ถึง” และ “อัตรา”`, `Tier ${n} needs both “from” and “rate”`, `第${n}档需同时填写起点和费率`)); continue; }
      tiers.push({ min: Number(mn), rate: Number(rt), n });
    }
    // แบบง่าย: ไม่กรอกขั้น → “ค่าคอม (แบบง่าย)” = ขั้นเดียวตั้งแต่ 0 (ได้ทุกบาท/ทุกชิ้น)
    const simple = typeof x.rec.rate === "number" ? x.rec.rate : null;
    if (!tiers.length && simple != null) tiers.push({ min: store ? 100 : 0, rate: simple, n: 0 }); // ใช้เป้าสาขา + แบบง่าย = ได้เมื่อถึงเป้า 100%
    else if (tiers.length && simple != null) push("T", x.r, "rate", "warn", "rate_ignored", L3("กรอกขั้นแล้ว — ช่อง “ค่าคอม (แบบง่าย)” ไม่ถูกใช้ (ลบช่องใดช่องหนึ่ง)", "Tiers are filled — “Rate (simple)” is ignored (clear one of them)", "已填写档位 — 简单费率不使用"));
    if (!tiers.length) push("T", x.r, "rate", "error", "tier_none", L3("ใส่ “ค่าคอม (แบบง่าย)” เช่น 3 (= 3% ของยอด) หรือกรอกขั้น 1 (ถึง + อัตรา)", "Enter “Rate (simple)” e.g. 3 (= 3% of sales) or fill tier 1 (from + rate)", "填写简单费率（如 3）或第 1 档"));
    for (let i = 1; i < tiers.length; i++) {
      if (tiers[i].min <= tiers[i - 1].min) push("T", x.r, `t${tiers[i].n}_min`, "error", "tier_order", L3(`ขั้น ${tiers[i].n} (${fmt(tiers[i].min)}) ต้องมากกว่าขั้น ${tiers[i - 1].n} (${fmt(tiers[i - 1].min)}) — ขั้นต้องเรียงจากน้อยไปมาก`, `Tier ${tiers[i].n} must be above tier ${tiers[i - 1].n} — tiers must ascend`, `档位须递增`));
      else if (tiers[i].rate < tiers[i - 1].rate) push("T", x.r, `t${tiers[i].n}_rate`, "warn", "tier_rate_down", L3(`ขั้น ${tiers[i].n} ได้อัตราน้อยกว่าขั้นก่อน — ขายมากขึ้นได้น้อยลง ตั้งใจหรือไม่?`, `Tier ${tiers[i].n} pays less than the tier below — intended?`, `更高档费率更低`));
    }
    for (const tt of tiers) {
      if (pay === "percent" && tt.rate > 100) push("T", x.r, tt.n ? `t${tt.n}_rate` : "rate", "error", "rate_over_100", L3(`อัตรา ${fmt(tt.rate)}% เกิน 100%`, `Rate ${fmt(tt.rate)}% exceeds 100%`, `费率超过 100%`));
      else if (pay === "percent" && tt.rate > 50) push("T", x.r, tt.n ? `t${tt.n}_rate` : "rate", "warn", "rate_suspicious", L3(`อัตรา ${fmt(tt.rate)}% ของยอดขาย สูงผิดปกติ — ตั้งใจหรือไม่?`, `${fmt(tt.rate)}% of sales is unusually high`, `费率异常偏高`), [setFix("T", x.r, tt.n ? `t${tt.n}_rate` : "rate", tt.rate / 10, L3(`แก้เป็น ${fmt(tt.rate / 10)}%`, `Use ${fmt(tt.rate / 10)}%`, `改为 ${fmt(tt.rate / 10)}%`), cellOf("T", x, tt.n ? `t${tt.n}_rate` : "rate"))]);
      else if (pay === "percent" && tt.rate > 0 && tt.rate < 0.1) push("T", x.r, tt.n ? `t${tt.n}_rate` : "rate", "warn", "rate_fraction", L3(`อัตรา ${tt.rate}% ต่ำมาก — หมายถึง ${fmt(tt.rate * 100)}% หรือไม่? (ช่องนี้ใส่เป็นเลขเปอร์เซ็นต์)`, `${tt.rate}% is tiny — did you mean ${fmt(tt.rate * 100)}%?`, `费率过低 — 是否为 ${fmt(tt.rate * 100)}%？`), [setFix("T", x.r, tt.n ? `t${tt.n}_rate` : "rate", Math.round(tt.rate * 10000) / 100, L3(`แก้เป็น ${fmt(tt.rate * 100)}%`, `Use ${fmt(tt.rate * 100)}%`, `改为 ${fmt(tt.rate * 100)}%`), cellOf("T", x, tt.n ? `t${tt.n}_rate` : "rate"))]);
      if (tier_on === "pct" && tt.min > 300) push("T", x.r, tt.n ? `t${tt.n}_min` : "rate", "warn", "tier_pct_high", L3(`ขั้นที่ ${fmt(tt.min)}% ของเป้า — สูงผิดปกติ (ช่องนี้คือ % ของเป้า)`, `Tier at ${fmt(tt.min)}% of target — unusually high`, `目标的 ${fmt(tt.min)}% 偏高`));
    }
    // สาขาที่นับยอด (รุ่น 2) · รุ่น 1 = “สาขา (รายการนี้)”
    const brKey = "count_branches" in x.rec ? "count_branches" : "branches";
    const brs = branchIds("T", x, brKey);
    if (creditRaw === "branches" && !brs.length) push("T", x.r, brKey, "error", "count_branches_required", L3("“รวมสาขาที่เลือก” ต้องเลือกสาขาในช่อง “สาขาที่นับยอด” (เช่น 70mai ท่าพระ)", "“Selected branches combined” needs branches in “Branches counted”", "“所选门店合计”需选择门店"));
    if (plan.branch_ids.length) for (const id of brs) if (!plan.branch_ids.includes(id)) { const bb = ctx.branches.find((y) => y.id === id); push("T", x.r, brKey, "warn", "branch_not_in_plan", L3(`สาขา ${bb?.code ?? id} ไม่อยู่ในสาขาของแผน`, `Branch ${bb?.code ?? id} isn't in the plan's branches`, `门店不在计划内`)); }
    if (store) {
      const ids = brs.length ? brs : plan.branch_ids.length ? plan.branch_ids : plan.brand_id ? branchesOfBrand(ctx, plan.brand_id).map((y) => y.id) : [];
      const bn = (id: string) => { const y = ctx.branches.find((z) => z.id === id); return y?.name || y?.code || id; }, few = (l: string[]) => `${l.slice(0, 3).map(bn).join(", ")}${l.length > 3 ? ` +${l.length - 3}` : ""}`;
      const months = plan.starts_at && plan.ends_at ? goalMonths(plan.starts_at, plan.ends_at) : [];
      const none = ctx.storeTargets && months.length ? ids.filter((id) => goalMissing(months, ctx.storeTargets![id]).length) : [];
      if (none.length) push("T", x.r, "target_from", "warn", "store_target_missing", L3(`${none.length} จาก ${ids.length} สาขายังไม่ตั้งเป้ายอดขายครบช่วงแผน (${few(none)}) — สาขาเหล่านี้ยังไม่ได้ค่าคอมจนกว่าจะตั้งเป้าที่หน้ายอดขาย › เป้าหมาย`, `${none.length} of ${ids.length} branches have no sales target for the whole plan (${few(none)}) — no commission there until a target is set in Sales › Targets`, `${none.length}/${ids.length} 家门店未设目标（${few(none)}）— 设置前无佣金`));
      const multi = ids.filter((id) => { const y = ctx.branches.find((z) => z.id === id); return new Set([...(y?.brand_id ? [y.brand_id] : []), ...(ctx.branchBrands?.[id] ?? [])]).size > 1; });
      if (multi.length) push("T", x.r, "target_from", "warn", "store_target_multi", L3(`${few(multi)} ขายหลายแบรนด์ แต่เป้าเป็นยอดรวมทั้งสาขา ส่วนแผนนี้นับเฉพาะแบรนด์ของแผน — ถึงเป้ายากกว่าที่เห็นในหน้ายอดขาย`, `${few(multi)} sells several brands: the target covers the whole branch but this plan counts one brand — harder to reach than on the sales page`, `${few(multi)} 经营多品牌：目标为全店，本计划仅计一个品牌`));
      if (scope !== "brand" || (x.rec.channel && x.rec.channel !== "all") || x.rec.min_price || x.rec.no_discount === true || x.rec.new_cust === true) push("T", x.r, "target_from", "warn", "store_target_partial", L3("เป้าเป็นยอดทั้งสาขา แต่รายการนี้นับแค่บางส่วน (มีเงื่อนไขสินค้า/ช่องทาง/ราคา) — ยอดที่เทียบกับเป้าจะน้อยกว่ายอดจริงของสาขา", "The target covers all branch sales but this line counts only part of them (product/channel/price conditions)", "目标为全店销售，但本条仅计部分销售"));
    }
    plan.lines.push({ key: lk, name, scope, brand_id: plan.brand_id, category_id: scope === "category" ? category_id : null, product_ids: scope === "sku" ? [...new Set(product_ids)] : [], branch_ids: brs,
      metric, target, credit, tier_on, pay, ...(store ? { target_from: "branch" as const } : {}), tiers: tiers.map(({ min, rate }) => ({ min, rate })), min_price: typeof x.rec.min_price === "number" ? x.rec.min_price : null,
      no_discount: x.rec.no_discount === true, deduct_returns: x.rec.deduct_returns !== false, channel: (x.rec.channel as string) || "all", new_cust: x.rec.new_cust === true,
      note: typeof x.rec.note === "string" ? x.rec.note.trim() || null : null });
  }
  // รายการในแผนเดียวกันขอบเขตเดียวกัน → ยอดเข้ารายการแรกเท่านั้น (เจาะจงสุดชนะ · เท่ากัน = แถวบนชนะ)
  for (const p of plans) { tagPlan = p.code; for (let i = 1; i < p.lines.length; i++) for (let j = 0; j < i; j++) { const a = p.lines[i], b2 = p.lines[j];
    const same = a.scope === b2.scope && (a.scope === "brand" || (a.scope === "category" && a.category_id === b2.category_id) || (a.scope === "sku" && a.product_ids.some((x) => b2.product_ids.includes(x))));
    if (same) { const rr = lineRow.get(`${p.code.toUpperCase()}|${a.key}`); push("T", rr ?? p.row, "scope", "warn", "line_shadowed", L3(`รายการ “${a.name}” ขอบเขตเดียวกับ “${b2.name}” ในแผนเดียวกัน — สินค้า 1 ชิ้นเข้าได้รายการเดียว (แถวบนได้ก่อน) “${a.name}” จะไม่ได้ยอด${a.scope === "sku" ? "ของ SKU ที่ซ้ำ" : ""} · แยกเป็นอีกแผนถ้าต้องการนับซ้อน`, `Line “${a.name}” has the same scope as “${b2.name}” in this plan — a sale counts in one line only (upper row wins) · use a separate plan to stack`, `条目“${a.name}”与“${b2.name}”范围相同 — 同一笔只计入一个条目`)); break; } } }
  // ช่วยกรอกในชีตแผน: “คิดค่าคอมจาก” + “ค่าคอม % (ทั้งแบรนด์)”
  for (const p of plans) {
    const m = meta.get(p.code.toUpperCase()); if (!m) continue; tagPlan = p.code;
    if (!p.lines.length && m.rate != null && (m.basis === "brand" || !m.basis)) {
      if (m.rate > 100) push("P", p.row, "rate", "error", "rate_over_100", L3(`ค่าคอม ${fmt(m.rate)}% เกิน 100%`, `${fmt(m.rate)}% exceeds 100%`, `超过 100%`));
      else if (m.rate > 50) push("P", p.row, "rate", "warn", "rate_suspicious", L3(`ค่าคอม ${fmt(m.rate)}% ของยอดขาย สูงผิดปกติ — ตั้งใจหรือไม่?`, `${fmt(m.rate)}% of sales is unusually high`, `费率异常偏高`));
      p.lines.push({ key: lineKeyOf("ทั้งแบรนด์"), name: "ทั้งแบรนด์", scope: "brand", brand_id: p.brand_id, category_id: null, product_ids: [], branch_ids: [], metric: "sales", target: null, credit: "seller", tier_on: "abs", pay: "percent", tiers: [{ min: 0, rate: m.rate }],
        min_price: null, no_discount: false, deduct_returns: true, channel: "all", new_cust: false, note: null });
      continue;
    }
    if (m.basis === "brand" && !p.lines.length) { push("P", p.row, "rate", "error", "plan_rate_required", L3("คิดจากยอดขายทั้งแบรนด์: ใส่ “ค่าคอม % (ทั้งแบรนด์)” เช่น 1.5 — หรือเพิ่มรายการในแท็บ ‘เป้าและขั้น’", "Whole-brand sales: enter “Commission %” e.g. 1.5 — or add lines in the ‘Targets & tiers’ tab", "全品牌：填写佣金 %，或在“目标与档位”添加条目")); continue; }
    if (m.rate != null && p.lines.length) push("P", p.row, "rate", "warn", "rate_unused", L3(`มีรายการในแท็บ ‘${sheetOf.T}’ แล้ว — ช่อง “ค่าคอม %” ของแผนไม่ถูกใช้ (ใช้ % ในแต่ละแถวของแท็บนั้น)`, `There are lines in ‘${sheetOf.T}’ — the plan's “Commission %” is not used`, `已有条目 — 计划的佣金 % 不使用`));
    if ((m.basis === "sku" || m.basis === "category") && !p.lines.length) { push("P", p.row, "basis", "error", "plan_no_lines", L3(`ไปตั้ง${m.basis === "sku" ? "รายสินค้า" : "รายหมวด"}ที่แท็บ ‘${sheetOf.T}’ — 1 แถว = 1 ${m.basis === "sku" ? "สินค้า/กลุ่มสินค้า" : "หมวด"} ใส่ SKU แล้วใส่ “ค่าคอม (แบบง่าย)”`, `Set ${m.basis === "sku" ? "per-product" : "per-category"} rates in the ‘${sheetOf.T}’ tab — 1 row = 1 ${m.basis === "sku" ? "product/group" : "category"}, enter SKUs and a simple rate`, `请在“${sheetOf.T}”分页设置 — 每行一个商品/组`)); continue; }
    if ((m.basis === "sku" || m.basis === "category") && p.lines.some((l) => l.scope !== m.basis)) push("P", p.row, "basis", "warn", "basis_mismatch", L3(`“คิดค่าคอมจาก” = ${m.basis === "sku" ? "รายสินค้า" : "รายหมวด"} แต่ในแท็บ ‘${sheetOf.T}’ มีรายการขอบเขตอื่นด้วย — ระบบคิดตามแท็บเป้าและขั้น`, `“Based on” says ${m.basis} but ‘${sheetOf.T}’ has other scopes — the Targets tab is what counts`, `依据与条目范围不一致`));
  }
  for (const p of plans) if (!p.lines.length && !issues.some((i) => i.code === "plan_no_lines" && i.plan === p.code) && (tagPlan = p.code)) push("P", p.row, "code", "error", "plan_no_lines", L3(`แผน ${p.code} ยังไม่มีรายการในชีต${sheetOf.T}`, `Plan ${p.code} has no lines in ${sheetOf.T}`, `计划 ${p.code} 没有条目`));

  // ════════ ③ ส่วนแบ่ง ════════
  const splitRows = new Map<string, { r: number; s: Split }[]>();
  for (const x of recS) {
    const pc = String(x.rec.plan ?? "").trim();
    if (!pc) continue;
    const plan = planBy.get(pc.toUpperCase());
    tagPlan = plan?.code ?? pc;
    if (!plan) { push("S", x.r, "plan", "error", "plan_unknown", L3(`ไม่พบรหัสแผน “${pc}” ในชีต${sheetOf.P}`, `Plan code “${pc}” not in the ${sheetOf.P} sheet`, `计划表中没有“${pc}”`), nearCodes(pc).map((c) => setFix("S", x.r, "plan", c, L3(`ใช้ ${c}`, `Use ${c}`, `使用 ${c}`), cellOf("S", x, "plan")))); continue; }
    const ln = String(x.rec.line ?? "").trim();
    const line = ln ? plan.lines.find((l) => l.key === lineKeyOf(ln)) : null;
    if (ln && !line) { push("S", x.r, "line", "error", "line_unknown", L3(`ไม่พบรายการ “${ln}” ในแผน ${plan.code}`, `Line “${ln}” not found in plan ${plan.code}`, `计划中没有条目“${ln}”`), plan.lines.filter((l) => l.key.includes(lineKeyOf(ln)) || lineKeyOf(ln).includes(l.key)).slice(0, 2).map((l) => setFix("S", x.r, "line", l.name, L3(`ใช้ ${l.name}`, `Use ${l.name}`, `使用 ${l.name}`), cellOf("S", x, "line")))); continue; }
    const role = x.rec.role as Split["role"] | undefined;
    if (!role) continue;
    const person = persons("S", x, "person", false, role === "person", L3("บุคคล (บทบาท “บุคคลที่ระบุ”)", "a person (role “Named person”)", "人员"))[0] ?? null;
    if (person && (role === "seller" || role === "team")) push("S", x.r, "person", "warn", "person_ignored", L3("บทบาทคนขาย/ทีม ไม่ใช้ช่องบุคคล — ระบบจ่ายตามคนขายในบิล", "Seller/team roles ignore the person column", "销售员/团队角色忽略人员列"));
    const share = (x.rec.share as Split["share"]) || "pool_pct";
    const value = Number(x.rec.value ?? 0);
    if ((share === "pool_pct" || share === "sales_pct") && value > 100) push("S", x.r, "value", "error", "share_over_100", L3(`${fmt(value)}% เกิน 100%`, `${fmt(value)}% exceeds 100%`, `超过 100%`));
    else if (share === "sales_pct" && value > 50) push("S", x.r, "value", "warn", "share_suspicious", L3(`${fmt(value)}% ของยอดขาย สูงผิดปกติ`, `${fmt(value)}% of sales is unusually high`, `销售额比例异常偏高`));
    else if (share === "pool_pct" && value > 50 && role !== "seller" && role !== "team") push("S", x.r, "value", "warn", "share_suspicious", L3(`${fmt(value)}% ของก้อนไปที่ ${role === "person" ? person?.n ?? "บุคคล" : role} — สูงผิดปกติ ตรวจอีกครั้ง`, `${fmt(value)}% of the pool to one role — unusually high`, `单一角色占比过高`));
    // คนนอกสาขาของแผน
    if (person?.k && plan.branch_ids.length) { const pp = peopleByKey.get(person.k); if (pp && pp.branches.length && !pp.branches.some((b2) => plan.branch_ids.includes(b2))) push("S", x.r, "person", "warn", "person_outside", L3(`${person.n} ไม่ได้อยู่สาขาที่ร่วมแผนนี้ — ตั้งใจหรือไม่?`, `${person.n} isn't at any of the plan's branches`, `${person.n} 不在计划门店`)); }
    const s: Split = { line: line ? line.key : null, role, person: person && (person.k || person.n) ? person : null, share, value, stake: typeof x.rec.stake === "string" ? x.rec.stake.trim() || null : null, note: typeof x.rec.note === "string" ? x.rec.note.trim() || null : null };
    plan.splits.push(s);
    splitRows.set(plan.code, [...(splitRows.get(plan.code) ?? []), { r: x.r, s }]);
  }
  // ส่วนแบ่งรวมต่อรายการ
  for (const p of plans) {
    tagPlan = p.code;
    const rows = splitRows.get(p.code) ?? [];
    if (!rows.length) continue;
    for (const l of p.lines) {
      const app = rows.filter((x) => x.s.line == null || x.s.line === l.key);
      if (!app.length) continue;
      const sum = app.filter((x) => x.s.share === "pool_pct").reduce((a, x) => a + x.s.value, 0);
      if (sum > 100 + 1e-9) for (const x of app.filter((y) => y.s.share === "pool_pct")) push("S", x.r, "value", "error", "split_over_100", L3(`ส่วนแบ่งของรายการ “${l.name}” รวม ${fmt(sum)}% เกิน 100%`, `Pool shares for “${l.name}” total ${fmt(sum)}% (> 100%)`, `“${l.name}”分配合计 ${fmt(sum)}% 超过 100%`));
      else if (sum > 0 && sum < 100 - 1e-9) push("S", app.find((y) => y.s.share === "pool_pct")!.r, "value", "warn", "split_under_100", L3(`ส่วนแบ่งของรายการ “${l.name}” รวม ${fmt(sum)}% — อีก ${fmt(100 - sum)}% ของก้อนจะไม่มีใครได้`, `Pool shares for “${l.name}” total ${fmt(sum)}% — ${fmt(100 - sum)}% stays unpaid`, `“${l.name}”分配合计 ${fmt(sum)}%，其余不发放`));
      const fixedAll = app.filter((x) => x.s.line == null && x.s.share === "fixed");
      if (fixedAll.length && p.lines.length > 1 && l === p.lines[1]) for (const x of fixedAll) push("S", x.r, "line", "warn", "fixed_per_line", L3(`เงินก้อนที่ไม่ระบุรายการ จ่ายแยกทุกรายการที่ถึงขั้น (สูงสุด ×${p.lines.length}) — ระบุรายการถ้าตั้งใจจ่ายครั้งเดียว`, `A fixed bonus without a line pays per reached line (up to ×${p.lines.length}) — set a line to pay once`, `未指定条目的固定奖金按每个达档条目发放`));
      if (sum > 0 && !app.some((x) => x.s.share === "pool_pct" && (x.s.role === "seller" || x.s.role === "team"))) push("S", app.find((y) => y.s.share === "pool_pct")!.r, "role", "warn", "no_seller_share", L3(`รายการ “${l.name}” ไม่มีส่วนของคนขาย/ทีม — คนขายจะไม่ได้ค่าคอมจากรายการนี้`, `“${l.name}” has no seller/team share — sellers get nothing`, `“${l.name}”没有销售员份额`));
    }
  }

  // ════════ แผนซ้อนกัน (ช่วงเวลาทับ + แบรนด์เดียวกัน + ขอบเขตทับ) ════════
  const prodBy = new Map(ctx.products.map((p) => [p.id, p]));
  const overlapLines = (a: PlanLine, b2: PlanLine) => {
    if (a.scope === "brand" || b2.scope === "brand") return true;
    if (a.scope === "category" && b2.scope === "category") return a.category_id === b2.category_id;
    if (a.scope === "sku" && b2.scope === "sku") return a.product_ids.some((x) => b2.product_ids.includes(x));
    const [c, s] = a.scope === "category" ? [a, b2] : [b2, a];
    return s.product_ids.some((x) => prodBy.get(x)?.category_id === c.category_id);
  };
  const live = (st: string) => st !== "cancelled";
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i]; tagPlan = p.code; if (!p.brand_id || !p.starts_at || !live(p.status)) continue;
    const others: { code: string; name: string; brand_id: string | null; starts_at: string; ends_at: string; status: string; lines: PlanLine[]; where: T3 }[] = [
      ...plans.slice(i + 1).map((q) => ({ ...q, where: L3("ในชีตนี้", "in this sheet", "本表") })),
      ...ctx.existing.filter((e) => !planBy.has(e.code.toUpperCase())).map((e) => ({ ...e, where: L3("ในระบบ", "in the system", "系统中") })),
    ];
    for (const q of others) {
      if (q.brand_id !== p.brand_id || !live(q.status) || !q.starts_at) continue;
      if (!(Date.parse(q.starts_at) < Date.parse(p.ends_at) && Date.parse(p.starts_at) < Date.parse(q.ends_at))) continue;
      if (!p.lines.some((a) => q.lines.some((b2) => overlapLines(a, b2)))) continue;
      // แหล่งตัวเลขเดียวต่อแบรนด์: แผน "ใช้งาน" 2 แผนที่ทับกัน (แบรนด์+ช่วง+สินค้า) = ห้าม · ร่าง/ปิดแล้ว = เตือน
      if (p.status === "active" && q.status === "active") { push("P", p.row, "status", "error", "plan_competing", L3(`มีแผนใช้งานอยู่แล้วสำหรับแบรนด์/ช่วง/สินค้าเดียวกัน: ${q.code} (${q.name}) ${q.where.th} — แบรนด์หนึ่งมีแผนใช้งานได้ชุดเดียวต่อรอบ: ใช้รหัสแผนเดิมเพื่อทำรุ่นใหม่ หรือปิดรอบ/ยกเลิกแผนเดิมก่อน`, `An active plan already covers this brand/period/products: ${q.code} (${q.name}) ${q.where.en} — one active plan per brand and period: reuse its code (new version) or close/cancel it first`, `已有覆盖相同品牌/期间/商品的生效计划 ${q.code} — 每个品牌每期仅一个生效计划`)); continue; }
      push("P", p.row, "code", "warn", "plan_overlap", L3(`ซ้อนกับแผน ${q.code} (${q.name}) ${q.where.th} — ช่วงเวลาและสินค้าทับกัน ยอดเดียวกันจะได้ค่าคอมจากทั้งสองแผน`, `Overlaps plan ${q.code} (${q.name}) ${q.where.en} — same period and products; the same sale earns from both`, `与计划 ${q.code} 重叠 — 同一笔销售将重复计佣`));
    }
  }
  return { plans, issues, sheets: { plan: sheetOf.P, targets: sheetOf.T, splits: sheetOf.S }, rows: recP.length };

  function nearCodes(pc: string) { const u = pc.toUpperCase().replace(/[\s\-_./]/g, ""); return plans.map((p) => p.code).filter((c) => { const v = c.toUpperCase().replace(/[\s\-_./]/g, ""); return v === u || v.includes(u) || u.includes(v); }).slice(0, 2); }
}
function addDay(ymd: string) { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }

/** ชีตเป้าและขั้น แถว r → ชื่อแบรนด์ของแผนในแถวนั้น (ให้ตัวเลือกสินค้าแสดงเฉพาะแบรนด์ของแผน) */
export function commissionBrandHint(wb: Workbook, t: SheetTemplate, b: TemplateBinding, sheet: string, r: number): string | null {
  const parts = templateSheetsOf(wb, t, b);
  const T = parts.find((x) => x.part === "targets"), P = parts.find((x) => x.part == null);
  if (!T || !P || T.b.sheet !== sheet) return null;
  const sh = wb.sheets.find((s) => s.name === sheet), ps = wb.sheets.find((s) => s.name === P.b.sheet);
  const cT = templateColumnMap(T.t), cP = templateColumnMap(P.t);
  const code = String(sh?.cells[addr(r, cT.plan)]?.v ?? "").trim().toUpperCase();
  if (!code || !ps) return null;
  for (const [k, c] of Object.entries(ps.cells)) { const m = /^A(\d+)$/.exec(k); if (m && String(c.v ?? "").trim().toUpperCase() === code) { const v = ps.cells[addr(Number(m[1]) - 1, cP.brand)]?.v; return v ? String(v) : null; } }
  return null;
}

/** แผนที่นำไปใช้ได้ (ข้อมูลครบ + ไม่มีข้อผิดในแถวของแผน/รายการ/ส่วนแบ่ง) */
export function applicablePlans(a: CAnalysis): CPlanOut[] {
  return a.plans.filter((p) => p.name && p.brand_id && p.starts_at && p.ends_at && p.owner_name && p.lines.length && p.ends_at > p.starts_at);
}

/** แผน → แถวของ 3 ชีต (สร้างชีตจากแผนในระบบ · ค่าตามคีย์คอลัมน์ · enum เป็นค่าระบบ) */
export function planToRows(plans: (Plan & { version?: number })[], names: { brand: (id: string | null) => string; category: (id: string | null) => string; sku: (id: string) => string; branch: (id: string) => string; product?: (id: string) => string }) {
  const P: Record<string, unknown>[] = [], T: Record<string, unknown>[] = [], S: Record<string, unknown>[] = [];
  const ymd = (iso: string, endExclusive = false) => { if (!iso) return null; const d = new Date(Date.parse(iso) + 7 * 3600_000 - (endExclusive ? 1 : 0)); return d.toISOString().slice(0, 10); };
  for (const p of plans) {
    // คิดค่าคอมจาก (ช่วยอ่าน · ไม่เก็บในแผน): ทุกรายการขอบเขตเดียวกัน = ขอบเขตนั้น
    const scopes = [...new Set(p.lines.map((l) => l.scope))];
    P.push({ code: p.code, name: p.name, brand: names.brand(p.brand_id), basis: scopes.length === 1 ? scopes[0] : null, period: p.period_type, start: ymd(p.starts_at), end: ymd(p.ends_at, true), status: p.status,
      owner: p.owner_name ? (p.owner_key ? [{ k: p.owner_key, n: p.owner_name }] : p.owner_name) : null, approvers: p.approvers.length ? p.approvers.filter((a) => a.k).map((a) => ({ k: a.k, n: a.n })) : null,
      branches: p.branch_ids.map(names.branch).join(", ") || null, legacy: p.include_legacy, note: p.note ?? null, ver: p.version ?? null });
    for (const l of p.lines) {
      const row: Record<string, unknown> = { plan: p.code, line: l.name, scope: l.scope, category: l.category_id ? names.category(l.category_id) : null, skus: l.product_ids.map(names.sku).join(", ") || null,
        names: names.product && l.product_ids.length ? l.product_ids.map(names.product).join(", ") : null,
        metric: l.metric, target: l.target, target_from: l.target_from ?? null, credit: l.credit === "plan" && l.branch_ids.length ? "branches" : l.credit, tier_on: l.tier_on, pay: l.pay, min_price: l.min_price, no_discount: l.no_discount || null, deduct_returns: l.deduct_returns ? null : false,
        channel: l.channel === "all" ? null : l.channel, new_cust: l.new_cust || null, branches: l.branch_ids.map(names.branch).join(", ") || null, count_branches: l.branch_ids.map(names.branch).join(", ") || null, note: l.note ?? null };
      // ขั้นเดียวเริ่มที่ 0 ไม่มีเป้า = แบบง่าย (ช่อง “ค่าคอม (แบบง่าย)”) · นอกนั้นเขียนเป็นขั้น
      if (l.tiers.length === 1 && l.tiers[0].min === 0 && l.target == null && !l.target_from) row.rate = l.tiers[0].rate;
      else l.tiers.slice(0, 4).forEach((t, i) => { row[`t${i + 1}_min`] = t.min; row[`t${i + 1}_rate`] = t.rate; });
      T.push(row);
    }
    for (const s of p.splits) S.push({ plan: p.code, line: s.line ? p.lines.find((l) => l.key === s.line)?.name ?? s.line : null, role: s.role, person: s.person ? (s.person.k ? [s.person] : s.person.n) : null, share: s.share, value: s.value, stake: s.stake ?? null, note: s.note ?? null });
  }
  return { P, T, S };
}
