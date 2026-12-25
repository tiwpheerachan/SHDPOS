// =====================================================================
// พรีวิวชีตแม่แบบ "แผนค่าคอมมิชชัน" — ปัจจุบัน (แผนในระบบ) vs หลังแก้ (ชีต) + จำลองด้วยยอดขายจริงของ "รอบเต็มล่าสุด" (อ่านอย่างเดียว)
//   แถว: แผน (ผู้รับผิดชอบ/สถานะ/ค่าคอมรวม/% ต่อยอด) · รายการ (เป้า/ขั้น/ส่วนแบ่ง/ยอด/ค่าคอม) · รายคน (ค่าคอมโดยประมาณ ปัจจุบัน → หลังแก้)
//   ยอดจริง = pos_commission_facts (POS + Lark ก่อนเปิด POS) ตามแบรนด์ที่ผู้ใช้เห็น · กำไรขั้นต้นเฉพาะผู้มีสิทธิ์ต้นทุนของแบรนด์นั้น
// =====================================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import { addr, type Workbook } from "@/lib/sheets/model";
import { templateFingerprint, type SheetTemplate, type T3, type TemplateBinding } from "@/lib/sheets/templates";
import { analyzeCommission, applicablePlans } from "@/lib/commission/sheet";
import { addDays, computePlan, lastFullPeriod, type Plan, type PlanResult } from "@/lib/commission/engine";
import { commissionCtx, factsFor, namesFor } from "@/lib/server/commission";
import { hasPerm } from "@/lib/sso/guard";
import type { Lang, Preview, PvCol, PvFinding, PvMsg, PvRow } from "@/lib/server/sheet-preview";
import type { Who } from "@/lib/server/sheet-templates";

const L3 = (th: string, en: string, zh: string): T3 => ({ th, en, zh });
const r2 = (n: number) => Math.round(n * 100) / 100;
const ymdOf = (iso: string, endExcl = false) => new Date(Date.parse(iso) + 7 * 3600_000 - (endExcl ? 1 : 0)).toISOString().slice(0, 10);

export async function previewCommission(sb: SupabaseClient, w: Who, t: SheetTemplate, b: TemplateBinding, wb: Workbook, lang: Lang, sheetVersion: number): Promise<Preview> {
  const L = (th: string, en: string, zh: string) => (lang === "en" ? en : lang === "zh" ? zh : th);
  const ctx = await commissionCtx(sb, w, { wb, t, b }); // ชุดเดียวกับตัวตรวจชีตในคำขอนี้ (จำผลต่อคำขอ) · โหลดเฉพาะสินค้าที่ชีตอ้าง
  const a = analyzeCommission(wb, t, b, ctx);
  const ok = applicablePlans(a);
  const cur = new Map(ctx._plans.map((p) => [p.code.toUpperCase(), p]));
  const today = ctx.today;
  // ช่วงจำลองต่อแผน (รอบเต็มล่าสุด) — ใช้ช่วงเดียวกันทั้ง ปัจจุบัน/หลังแก้
  const win = new Map<string, { from: string; to: string; label: string }>();
  for (const p of ok) { const s = ymdOf(p.starts_at), e = ymdOf(p.ends_at, true); const lp = lastFullPeriod(p.period_type, s, e, today); win.set(p.code, { from: `${lp.from}T00:00:00+07:00`, to: `${addDays(lp.to, 1)}T00:00:00+07:00`, label: `${lp.from} – ${lp.to}` }); }
  const items: { plan: Plan; prefix: string; window: { from: string; to: string } }[] = [];
  for (const p of ok) { const wn = win.get(p.code)!; items.push({ plan: p, prefix: "n:", window: wn }); const c = cur.get(p.code.toUpperCase()); if (c) items.push({ plan: c, prefix: "c:", window: wn }); }
  let facts = null as Awaited<ReturnType<typeof factsFor>> | null, factErr = "";
  try { facts = await factsFor(sb, items); } catch (e) { factErr = e instanceof Error ? e.message : String(e); }
  const names = namesFor(ctx._people);
  const ectx = { staff: ctx._people.staff, ...names };
  const rows: PvRow[] = [], findings: PvFinding[] = [];
  const brandName = new Map(ctx.brands.map((x) => [x.id, x.name]));
  const issueByPlanRow = new Map<number, PvMsg[]>();
  const rowOfPlan = new Map(a.plans.map((p) => [p.code.toUpperCase(), p.row]));
  for (const i of a.issues) {
    const r = i.sheet === a.sheets.plan ? i.r : i.plan ? rowOfPlan.get(i.plan.toUpperCase()) : undefined;
    if (r != null) issueByPlanRow.set(r, [...(issueByPlanRow.get(r) ?? []), { level: i.level, code: i.code, text: `${i.sheet === a.sheets.plan ? "" : `${i.sheet}!`}${i.cell}: ${L(i.msg.th, i.msg.en, i.msg.zh)}` }]);
  }
  const otherIssues = a.issues.filter((i) => i.sheet !== a.sheets.plan && !(i.plan && rowOfPlan.has(i.plan.toUpperCase())));
  const tierTxt = (p: Plan | undefined, key: string) => { const l = p?.lines.find((x) => x.key === key); if (!l) return null; return (l.target_from ? `${L("เป้าสาขา", "Branch target", "门店目标")}: ` : "") + l.tiers.map((tt) => `${l.tier_on === "pct" && (l.target || l.target_from) ? `${tt.min}%` : tt.min.toLocaleString()}→${l.pay === "percent" ? `${tt.rate}%` : l.pay === "per_unit" ? `฿${tt.rate}/${L("ชิ้น", "pc", "件")}` : `฿${tt.rate.toLocaleString()}`}`).join(" · "); };
  const splitTxt = (p: Plan | undefined, key: string) => { if (!p) return null; const l = p.lines.find((x) => x.key === key); if (!l) return null; const sp = p.splits.filter((s) => s.line == null || s.line === key); if (!sp.length) return L("คนขาย 100%", "Seller 100%", "销售员 100%"); const rl = (r: string) => ({ seller: L("คนขาย", "Seller", "销售员"), team: L("ทีม", "Team", "团队"), manager: L("ผู้จัดการ", "Manager", "店长"), supervisor: L("หัวหน้า", "Supervisor", "主管"), person: L("บุคคล", "Person", "人员") } as Record<string, string>)[r] ?? r; return sp.map((s) => `${s.role === "person" ? s.person?.n ?? "?" : s.person ? `${rl(s.role)}:${s.person.n}` : rl(s.role)} ${s.share === "fixed" ? `฿${s.value}` : `${s.value}%${s.share === "sales_pct" ? L("ยอด", "sales", "额") : ""}`}`).join(", "); };
  const stL = (v: string) => ({ draft: L("ร่าง", "Draft", "草稿"), active: L("ใช้งาน", "Active", "生效"), closed: L("ปิดรอบแล้ว", "Closed", "已结束"), cancelled: L("ยกเลิก", "Cancelled", "已取消") } as Record<string, string>)[v] ?? v;
  let totalNext = 0, totalCur = 0, salesAll = 0;
  for (const p of a.plans) {
    const msgs = [...(issueByPlanRow.get(p.row) ?? [])];
    const good = ok.includes(p);
    const c = cur.get(p.code.toUpperCase());
    const costOk = ctx.costOk?.(p.brand_id) ?? false;
    const wn = win.get(p.code);
    const rn: PlanResult | null = good && facts ? computePlan(p, facts, { ...ectx, prefix: "n:" }) : null;
    const rc: PlanResult | null = good && facts && c ? computePlan(c, facts, { ...ectx, prefix: "c:" }) : null;
    const hasMargin = p.lines.some((l) => l.metric === "margin") || (c?.lines.some((l) => l.metric === "margin") ?? false);
    const hide = hasMargin && !costOk;
    if (rn) { totalNext += rn.total; salesAll += rn.sales; } if (rc) totalCur += rc.total;
    if (!good && !msgs.some((m) => m.level === "error")) msgs.push({ level: "error", code: "incomplete", text: L("แผนยังไม่ครบ (ชื่อ/แบรนด์/วันที่/ผู้รับผิดชอบ/รายการ)", "Plan incomplete (name/brand/dates/owner/lines)", "计划不完整") });
    if (rn?.unassigned) msgs.push({ level: "warn", code: "unassigned", text: L(`ค่าคอม ฿${rn.unassigned.toLocaleString()} ไม่มีผู้รับ (เช่น สาขาไม่มีผู้จัดการ/หัวหน้า)`, `฿${rn.unassigned.toLocaleString()} has no recipient (e.g. branch without manager)`, `฿${rn.unassigned.toLocaleString()} 无人领取`) });
    const changed = !c || JSON.stringify({ ...strip(c) }) !== JSON.stringify({ ...strip(p) });
    rows.push({ r: p.row, cell: addr(p.row, 0), sku: p.code, name: `${p.name}${c ? ` (v${c.version}${changed ? ` → v${c.version + 1}` : ""})` : ` (${L("ใหม่", "new", "新")})`}`, product_id: null,
      status: msgs.some((m) => m.level === "error") ? "error" : msgs.some((m) => m.level === "warn") ? "warn" : changed ? "ok" : "skip", msgs,
      cells: {
        owner: { cur: c?.owner_name ?? null, next: p.owner_name || null, changed: (c?.owner_name ?? null) !== (p.owner_name || null) },
        status: { cur: c ? stL(c.status) : null, next: stL(p.status), changed: (c?.status ?? null) !== p.status },
        period: { cur: c ? `${ymdOf(c.starts_at)} – ${ymdOf(c.ends_at, true)}` : null, next: p.starts_at ? `${ymdOf(p.starts_at)} – ${ymdOf(p.ends_at, true)}` : null, changed: !c || c.starts_at !== p.starts_at || c.ends_at !== p.ends_at },
        brand: { cur: c?.brand_id ? brandName.get(c.brand_id) ?? null : null, next: p.brand_id ? brandName.get(p.brand_id) ?? null : null, changed: (c?.brand_id ?? null) !== p.brand_id },
        sim_sales: { cur: rc && !hide ? rc.sales : null, next: rn && !hide ? rn.sales : null },
        sim_pay: { cur: rc && !hide ? rc.total : null, next: rn && !hide ? rn.total : null, changed: !!rn && !hide && (rc?.total ?? 0) !== rn.total, pct: rc && rn && rc.total ? Math.round(((rn.total - rc.total) / rc.total) * 1000) / 10 : null },
        cost_pct: { cur: rc && rc.sales && !hide ? r2((rc.total / rc.sales) * 100) : null, next: rn && rn.sales && !hide ? r2((rn.total / rn.sales) * 100) : null },
      } });
    if (!good) continue;
    // รายการ
    const keys = [...new Set([...p.lines.map((l) => l.key), ...(c?.lines.map((l) => l.key) ?? [])])];
    for (const k of keys) {
      const ln = p.lines.find((x) => x.key === k), lc = c?.lines.find((x) => x.key === k);
      const xn = rn?.lines.find((x) => x.key === k), xc = rc?.lines.find((x) => x.key === k);
      const tg = (l: typeof ln) => (l ? (l.target == null ? null : l.target) : null);
      rows.push({ r: null, cell: null, sku: `${p.code} · ${(ln ?? lc)!.name}`, name: ln ? L(`รายการ · ${ln.scope === "sku" ? `${ln.product_ids.length} SKU` : ln.scope === "category" ? "หมวด" : "ทั้งแบรนด์"} · นับ${ln.credit === "seller" ? "รายคน" : ln.credit === "branch" ? "รวมสาขา" : "รวมแผน"}`, `Line · ${ln.scope} · credit ${ln.credit}`, `条目 · ${ln.scope}`) : L("รายการนี้จะถูกเอาออก", "This line will be removed", "此条目将被移除"), product_id: null,
        status: !ln ? "remove" : "ok", msgs: [],
        cells: {
          target: { cur: tg(lc), next: tg(ln), changed: tg(lc) !== tg(ln) },
          tiers: { cur: tierTxt(c, k), next: tierTxt(p, k), changed: tierTxt(c, k) !== tierTxt(p, k) },
          splits: { cur: splitTxt(c, k), next: splitTxt(p, k), changed: splitTxt(c, k) !== splitTxt(p, k) },
          sim_sales: { cur: xc && !hide ? xc.sales : null, next: xn && !hide ? xn.sales : null },
          sim_pay: { cur: xc && !hide ? xc.paid : null, next: xn && !hide ? xn.paid : null, changed: !hide && (xc?.paid ?? 0) !== (xn?.paid ?? 0) },
        } });
    }
    // รายคน
    if (!hide) {
      const ppl = new Map<string, { name: string; cur: number; next: number }>();
      for (const x of rc?.byPerson ?? []) ppl.set(x.person, { name: x.name, cur: x.amount, next: 0 });
      for (const x of rn?.byPerson ?? []) { const o = ppl.get(x.person) ?? { name: x.name, cur: 0, next: 0 }; o.next = x.amount; ppl.set(x.person, o); }
      for (const [k, v] of [...ppl].sort((x, y) => y[1].next - x[1].next).slice(0, 300))
        rows.push({ r: null, cell: null, sku: v.name, name: L(`${p.code} · ค่าคอมโดยประมาณ (${wn?.label ?? ""})`, `${p.code} · estimated payout (${wn?.label ?? ""})`, `${p.code} · 预计佣金`), product_id: null, status: v.cur === v.next ? "skip" : "ok", msgs: k.startsWith("lark:") ? [{ level: "info", code: "lark_seller", text: L("คนขายจากระบบเดิม (Lark) ยังไม่ได้จับคู่กับพนักงาน — จับคู่ที่หน้า ยอดขาย › คนขาย", "Lark seller not matched to an employee yet", "Lark 销售员未匹配员工") }] : [],
          cells: { sim_pay: { cur: v.cur || null, next: v.next || null, changed: v.cur !== v.next, pct: v.cur ? Math.round(((v.next - v.cur) / v.cur) * 1000) / 10 : null } } });
    }
    if (rn && rn.sales > 0 && rn.total / rn.sales > 0.1) findings.push({ id: `cost_high:${p.code}`, severity: "medium", title: L(`${p.code}: ค่าคอมสูง ${r2((rn.total / rn.sales) * 100)}% ของยอดขาย`, `${p.code}: commission is ${r2((rn.total / rn.sales) * 100)}% of sales`, `${p.code}：佣金占销售额 ${r2((rn.total / rn.sales) * 100)}%`), detail: L(`จำลองจากยอดจริง ${wn?.label} — ฿${rn.total.toLocaleString()} จากยอด ฿${rn.sales.toLocaleString()}`, `Simulated on ${wn?.label} — ฿${rn.total.toLocaleString()} of ฿${rn.sales.toLocaleString()}`, `模拟期间 ${wn?.label}`), skus: [p.code] });
    if (rn && rn.sales === 0) findings.push({ id: `no_sales:${p.code}`, severity: "info", title: L(`${p.code}: ไม่มียอดที่เข้าเงื่อนไขในช่วงจำลอง ${wn?.label}`, `${p.code}: no qualifying sales in ${wn?.label}`, `${p.code}：模拟期间无符合条件的销售`), detail: L("ตรวจขอบเขตสินค้า/สาขา/เงื่อนไข หรือแบรนด์นี้ยังไม่มียอดในระบบ", "Check scope/branches/conditions — or the brand has no sales yet", "请检查范围/门店/条件"), skus: [p.code] });
    for (const wmsg of rn?.warnings ?? []) findings.push({ id: `warn:${p.code}:${wmsg}`, severity: "medium", title: `${p.code}: ${wmsg}`, detail: "", skus: [p.code] });
  }
  if (otherIssues.length) {
    const errs = otherIssues.filter((i) => i.level === "error"), warns = otherIssues.filter((i) => i.level === "warn");
    if (errs.length) findings.push({ id: "line_errors", severity: "high", title: L(`ข้อผิดในชีต${a.sheets.targets}/${a.sheets.splits} ${errs.length} จุด`, `${errs.length} error(s) in ${a.sheets.targets}/${a.sheets.splits}`, `${errs.length} 个错误`), detail: errs.slice(0, 8).map((i) => `${i.sheet}!${i.cell}: ${L(i.msg.th, i.msg.en, i.msg.zh)}`).join("\n"), skus: [] });
    if (warns.length) findings.push({ id: "line_warns", severity: "medium", title: L(`คำเตือนในชีต${a.sheets.targets}/${a.sheets.splits} ${warns.length} ข้อ`, `${warns.length} warning(s) in ${a.sheets.targets}/${a.sheets.splits}`, `${warns.length} 条警告`), detail: warns.slice(0, 8).map((i) => `${i.sheet}!${i.cell}: ${L(i.msg.th, i.msg.en, i.msg.zh)}`).join("\n"), skus: [] });
  }
  if (factErr) findings.push({ id: "system_fail", severity: "high", title: L("จำลองยอดไม่สำเร็จ", "Simulation failed", "模拟失败"), detail: factErr, skus: [] });
  const columns: PvCol[] = [
    { key: "sim_pay", fmt: "money", ...L3("ค่าคอม (จำลอง)", "Commission (sim.)", "佣金（模拟）") }, { key: "sim_sales", fmt: "money", ...L3("ยอดที่เข้าเงื่อนไข (จำลอง)", "Qualifying sales (sim.)", "符合条件销售额（模拟）") },
    { key: "cost_pct", fmt: "pct", ...L3("ค่าคอม/ยอด", "Commission/sales", "佣金/销售额") }, { key: "owner", fmt: "text", ...L3("ผู้รับผิดชอบ", "Responsible", "负责人") }, { key: "status", fmt: "text", ...L3("สถานะ", "Status", "状态") },
    { key: "period", fmt: "text", ...L3("ช่วงแผน", "Period", "周期") }, { key: "brand", fmt: "text", ...L3("แบรนด์", "Brand", "品牌") }, { key: "target", fmt: "num", ...L3("เป้า", "Target", "目标") },
    { key: "tiers", fmt: "text", ...L3("ขั้น → อัตรา", "Tiers → rate", "档位") }, { key: "splits", fmt: "text", ...L3("ส่วนแบ่ง", "Splits", "分配") },
  ];

  const notes = [
    L("ตัวเลข “จำลอง” คิดจากยอดขายจริงของรอบเต็มล่าสุด (รายเดือน = เดือนก่อน · รายไตรมาส = ไตรมาสก่อน · กำหนดเอง = ช่วงยาวเท่ากันที่จบเมื่อวาน) — ไม่ใช่ยอดของรอบแผนจริง", "“Simulated” figures use real sales of the last full period (monthly = last month · quarterly = last quarter · custom = same length ending yesterday)", "“模拟”数值使用最近完整周期的真实销售"),
    L("รวมยอดระบบเดิม (Lark) ก่อนสาขาเปิด POS เมื่อแผนเปิด “นับยอด Lark” · คนขาย Lark ที่ยังไม่จับคู่พนักงานแสดงเป็นชื่อในระบบเดิม", "Includes legacy (Lark) sales before POS go-live when the plan counts Lark · unmatched Lark sellers show their Lark name", "计入 Lark 销售时包含上线前数据"),
    L(`รวมทุกแผน: ค่าคอมจำลอง ฿${r2(totalNext).toLocaleString()}${totalCur ? ` (ปัจจุบัน ฿${r2(totalCur).toLocaleString()})` : ""} จากยอด ฿${r2(salesAll).toLocaleString()}`, `All plans: simulated ฿${r2(totalNext).toLocaleString()}${totalCur ? ` (current ฿${r2(totalCur).toLocaleString()})` : ""} on ฿${r2(salesAll).toLocaleString()} sales`, `全部计划：模拟佣金 ฿${r2(totalNext).toLocaleString()}`),
  ];
  const canApply = hasPerm(w.email, w.authz, "commission.manage");
  if (!canApply) notes.push(L("คุณยังไม่มีสิทธิ์ตั้งค่าคอม (commission.manage) — ดูพรีวิวได้แต่นำไปใช้ไม่ได้", "You lack commission.manage — preview only", "缺少 commission.manage 权限"));
  const st = { rows: rows.length, changed: 0, ok: 0, warn: 0, error: 0, skip: 0, remove: 0 };
  for (const r of rows) { st[r.status]++; if (r.status !== "skip" && r.status !== "error" && Object.values(r.cells).some((x) => x.changed)) st.changed++; if (r.status === "remove") st.changed++; }
  const errCount = a.issues.filter((i) => i.level === "error").length;
  const blocking = st.error + errCount + (factErr ? 1 : 0);
  return { template: t.id, fp: templateFingerprint(wb, t, b), sheet_version: sheetVersion, generated_at: new Date().toISOString(), lang, columns, rows, findings, notes, stats: st, blocking,
    can_cost: !!ctx.costOk && ctx.brands.some((x) => ctx.costOk!(x.id)), applyable: canApply && blocking === 0 && st.changed > 0 && ok.length > 0, review_only: false,
    context: { windows: Object.fromEntries([...win].map(([k, v]) => [k, v.label])), plans: ok.length } };
}
/** เนื้อหาที่เทียบว่า "เปลี่ยน" (ไม่รวมรุ่น/ผู้บันทึก) */
function strip(p: Plan) { return { name: p.name, brand_id: p.brand_id, period_type: p.period_type, s: Date.parse(p.starts_at), e: Date.parse(p.ends_at), status: p.status, owner_key: p.owner_key ?? null, owner_name: p.owner_name, approvers: p.approvers, branch_ids: [...p.branch_ids].sort(), include_legacy: p.include_legacy, lines: p.lines, splits: p.splits, note: p.note ?? null }; }
