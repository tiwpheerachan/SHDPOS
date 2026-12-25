"use client";
// =====================================================================
// แถบช่วยกรอก "แผนค่าคอมมิชชัน" (เหนือตาราง · เฉพาะชีตแม่แบบค่าคอม) — ผู้ใช้ไม่เห็นแท็บชีตด้านล่าง จึงบอกตรงนี้:
//   ① แผน → ② เป้าและขั้น (ค่าคอมรายสินค้า · 1 แถว = 1 สินค้า/กลุ่มสินค้า) → ③ ส่วนแบ่ง · กดเพื่อสลับแท็บ · แท็บที่เปิดอยู่เน้นสี
//   “เพิ่มสินค้าหลายตัว” = เลือกหลาย SKU → เพิ่ม 1 แถวต่อ SKU ค่าคอมเริ่มต้นเท่ากัน (แก้ทีละแถวได้) · ชื่อสินค้าเติมให้เพื่อให้ตรวจง่าย
//   ไฟล์รุ่นเก่า (ไม่มีช่องแบบง่าย) → บอกให้สร้างชีตใหม่จากหน้าค่าคอม
// =====================================================================
import { useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Info, ListPlus, Package, Target, Trash2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal } from "@/components/ui";
import { addr, parseAddr, type Cell, type Workbook } from "@/lib/sheets/model";
import { optLabel, templateColumnMap, templateRowCells, templateSheetsOf, type SheetTemplate, type TemplateBinding } from "@/lib/sheets/templates";
import { EXAMPLE_PREFIX, brandBranchToken } from "@/lib/commission/sheet";
import { exampleRows } from "@/lib/sheets/model";
import { addTemplateExamples, asExample, withoutExamples } from "@/lib/sheets/examples";
import { ProductPicker } from "@/components/sheets/template-pickers";
import { lazyPanel } from "@/components/ui/lazy-view";

const CommissionGoals = lazyPanel(() => import("@/components/sheets/commission-goals").then((m) => m.CommissionGoals));

type Lang = "th" | "en" | "zh";
export type GuideLookups = { brands: string[]; branches: { code: string; name: string }[]; brand_groups?: { brand: string; codes: string[] }[] } | null;
export function CommissionGuideBar({ wb, tpl, binding, si, lang, canEdit, lk, onSwitch, onAddRows, onReplace }: {
  wb: Workbook; tpl: SheetTemplate; binding: TemplateBinding; si: number; lang: Lang; canEdit: boolean; lk?: GuideLookups;
  onSwitch: (si: number) => void; onAddRows: (si: number, cells: Record<string, Cell | null>) => void;
  /** แก้หลายชีตในครั้งเดียว (ใส่/ลบแถวตัวอย่าง) */ onReplace?: (next: Workbook, msg: string) => void;
}) {
  const { L } = useI18n();
  const parts = useMemo(() => templateSheetsOf(wb, tpl, binding), [wb, tpl, binding]);
  const cur = wb.sheets[si]?.name.toLowerCase();
  const at = parts.find((x) => x.b.sheet.toLowerCase() === cur);
  const [bulk, setBulk] = useState(false), [exBusy, setExBusy] = useState(false), [goals, setGoals] = useState(false);
  if (!at) return null;
  const hasEx = wb.sheets.some((s) => exampleRows(s).size > 0);
  /** ใส่ตัวอย่างที่กรอกแล้ว (รหัส EXAMPLE-… · ตรวจเจอว่าเป็นตัวอย่าง นำไปใช้ไม่ได้จนกว่าจะลบ/เปลี่ยนรหัส) */
  const addExamples = async () => {
    if (!onReplace) return;
    setExBusy(true);
    try {
      const brand = lk?.brands.find((b) => /70mai/i.test(b)) ?? lk?.brands[0] ?? "70mai";
      const grp = lk?.brand_groups?.find((g) => g.brand === brand);
      const thaPhra = lk?.branches.find((b) => /ท่าพระ|tha ?phra/i.test(b.name) && (!grp || grp.codes.includes(b.code)))?.code ?? grp?.codes[0] ?? lk?.branches[0]?.code ?? "";
      const thaName = lk?.branches.find((b) => b.code === thaPhra)?.name ?? thaPhra;
      let skus: { sku: string; name: string }[] = [];
      try { const r = await fetch("/api/admin/sheets/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "product", q: brand, brand }) }); const j = await r.json(); skus = (j.items ?? []).slice(0, 2); } catch { /* ไม่มีเน็ต — ใช้ตัวอย่างไม่มี SKU */ }
      const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), start = `${today.slice(0, 8)}01`;
      const me = L("ผู้รับผิดชอบ", "Owner", "负责人");
      const P = [
        { code: `${EXAMPLE_PREFIX}1`, name: L(`[ตัวอย่าง] ${brand} ทั้งแบรนด์ 1.5%`, `[Example] ${brand} whole brand 1.5%`, `[示例] ${brand} 全品牌 1.5%`), brand, basis: "brand", rate: 1.5, period: "monthly", start, status: "draft", owner: me, note: L("ทุกคนได้ 1.5% ของยอดที่ตัวเองขาย ไม่ต้องกรอกแท็บอื่น", "Everyone earns 1.5% of their own sales — no other tab needed", "每人按本人销售额 1.5%") },
        { code: `${EXAMPLE_PREFIX}2`, name: L(`[ตัวอย่าง] ${brand} ค่าคอมรายสินค้า`, `[Example] ${brand} per-product rates`, `[示例] ${brand} 按商品`), brand, basis: "sku", period: "monthly", start, status: "draft", owner: me, note: L("แต่ละสินค้าได้ไม่เท่ากัน — ดูแท็บเป้าและขั้น", "Different rate per product — see Targets", "商品费率不同 — 见目标与档位") },
        { code: `${EXAMPLE_PREFIX}3`, name: L(`[ตัวอย่าง] ${brand} เป้าสาขา ${thaName}`, `[Example] ${brand} ${thaName} branch target`, `[示例] ${brand} ${thaName} 门店目标`), brand, basis: "brand", period: "monthly", start, status: "draft", owner: me, note: L("ยอดทั้งสาขาถึงเป้า → แบ่งคนขาย/ผู้จัดการ/หัวหน้า", "Branch total reaches target → split seller/manager/supervisor", "门店达标 → 分配") },
      ];
      const T = [
        ...(skus[0] ? [{ plan: `${EXAMPLE_PREFIX}2`, skus: skus[0].sku, names: skus[0].name, rate: 3 }] : []),
        ...(skus[1] ? [{ plan: `${EXAMPLE_PREFIX}2`, skus: skus[1].sku, names: skus[1].name, rate: 200, pay: "per_unit" }] : []),
        { plan: `${EXAMPLE_PREFIX}3`, line: L(`ยอดสาขา ${thaName}`, `${thaName} branch sales`, `${thaName} 门店销售`), scope: "brand", credit: "branch", count_branches: thaPhra || brandBranchToken(brand, lang), target: 300000, tier_on: "pct", t1_min: 100, t1_rate: 2, t2_min: 120, t2_rate: 3 },
      ];
      const S = [
        { plan: `${EXAMPLE_PREFIX}3`, role: "seller", share: "pool_pct", value: 80, stake: L("คนขายตามยอดตัวเอง", "Sellers by own sales", "销售员按个人") },
        { plan: `${EXAMPLE_PREFIX}3`, role: "manager", share: "pool_pct", value: 15, stake: L("ผู้จัดการสาขา", "Branch manager", "店长") },
        { plan: `${EXAMPLE_PREFIX}3`, role: "supervisor", share: "pool_pct", value: 5, stake: L("หัวหน้าเขต", "Area supervisor", "区域主管") },
      ];
      let next = wb;
      for (const [x, rows] of parts.map((x) => [x, x.part === null ? P : x.part === "targets" ? T : S] as const)) {
        const i = next.sheets.findIndex((s) => s.name === x.b.sheet); if (i < 0) continue;
        let last = x.t.headerRow; for (const [k, c] of Object.entries(next.sheets[i].cells)) { const p = parseAddr(k); if (p && p.r > last && p.c < x.t.columns.length && c.v != null && c.v !== "") last = p.r; }
        const cells: Record<string, Cell> = {};
        rows.forEach((rec, j) => { const rc = templateRowCells(x.t, rec as Record<string, unknown>, last + 1 + j, lang); for (const k of Object.keys(rc)) rc[k] = asExample(rc[k]); Object.assign(cells, rc); });
        next = { ...next, sheets: next.sheets.map((s, k) => (k === i ? { ...s, cells: { ...s.cells, ...cells } } : s)) };
      }
      onReplace(next, L("ใส่แถวตัวอย่างทั้ง 3 แท็บแล้ว (ตัวเอียง · ป้าย “ตัวอย่าง” ที่หัวแถว) — ระบบไม่ตรวจ/ไม่นำไปใช้ · ลบได้ด้วย “ลบแถวตัวอย่างทั้งหมด” · แก้ช่องไหน แถวนั้นกลายเป็นข้อมูลจริง", "Example rows added on all 3 tabs (italic · “Example” row badge) — never checked/applied · remove with “Remove all examples” · editing a cell turns its row into real data", "已在 3 个分页加入示例行"));
    } finally { setExBusy(false); }
  };
  const removeExamples = () => { if (onReplace) onReplace(withoutExamples(wb), L("ลบแถวตัวอย่างทั้งหมดแล้ว", "All example rows removed", "已删除全部示例行")); };
  const idx = (part: string | null) => wb.sheets.findIndex((s) => s.name.toLowerCase() === parts.find((x) => x.part === part)?.b.sheet.toLowerCase());
  const tgt = parts.find((x) => x.part === "targets");
  const simple = !!tgt?.t.columns.some((c) => c.key === "rate");
  const tabs: { part: string | null; label: string }[] = [
    { part: null, label: L("① แผน", "① Plans", "① 计划") },
    { part: "targets", label: L("② เป้าและขั้น — ค่าคอมรายสินค้า", "② Targets — per-product rates", "② 目标与档位 — 按商品费率") },
    { part: "splits", label: L("③ ส่วนแบ่ง — ใครได้เท่าไร", "③ Splits — who gets what", "③ 分配 — 谁得多少") },
  ];
  const msg = at.part === null
    ? L("1 แถว = 1 แผน · “คิดค่าคอมจาก” = ยอดขายทั้งแบรนด์ → ใส่ % ในช่องถัดไปได้เลย · แต่ละสินค้าได้ไม่เท่ากัน → ตั้ง % ค่าคอมรายสินค้าได้ที่แท็บ ‘เป้าและขั้น’ — 1 แถว = 1 สินค้า/กลุ่มสินค้า",
      "1 row = 1 plan · “Based on” = whole-brand sales → just enter a % in the next column · different rates per product → set them in the ‘Targets & tiers’ tab — 1 row = 1 product/group",
      "每行一个计划 · 全品牌 → 直接填 % · 商品费率不同 → 在“目标与档位”设置，每行一个商品/组")
    : at.part === "targets"
      ? L("1 แถว = 1 สินค้า/กลุ่มสินค้า: ใส่รหัสแผน → เลือก SKU (Enter/ดับเบิลคลิก) → ใส่ “ค่าคอม (แบบง่าย)” เช่น 3 = 3% ของยอด (หรือ “จ่ายแบบ” = บาทต่อชิ้น) · ชื่อสินค้าเติมให้อัตโนมัติจาก SKU เพื่อให้ตรวจง่าย · เป้า/ขั้นไม่บังคับ (ใส่เมื่ออยากให้ขายถึงเป้าแล้วได้มากขึ้น)",
        "1 row = 1 product/group: plan code → pick SKUs (Enter/double-click) → “Rate (simple)” e.g. 3 = 3% of sales (or “Pay as” = THB per unit) · product names fill in from the SKU so it's easy to check · targets/tiers are optional",
        "每行一个商品/组：计划代码 → 选 SKU → 简单费率（如 3 = 3%）· 商品名称自动填写 · 目标/档位可选")
      : L("ใครได้เท่าไร: ไม่กรอกเลย = คนขายได้ 100% ตามยอดตัวเอง · เพิ่มแถวเมื่อต้องแบ่งให้ผู้จัดการ/หัวหน้า/บุคคล (รวม % ของก้อนไม่เกิน 100)",
        "Who gets what: leave empty = sellers get 100% of their own · add rows to share with manager/supervisor/person (pool % ≤ 100)",
        "谁得多少：不填 = 销售员 100% · 需要分给店长/主管/个人时添加行");
  return (
    <div data-guide="commission-sheet-guide" className="rounded-xl border border-brand/30 bg-brand/5 px-3 py-2 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map((x) => { const i = idx(x.part); const on = at.part === x.part; return (
          <button key={x.label} type="button" disabled={i < 0} onClick={() => onSwitch(i)} data-guide={x.part === "targets" ? "commission-sheet-tab-targets" : undefined}
            className={`h-7 px-2.5 rounded-lg text-[12px] inline-flex items-center gap-1 border ${on ? "bg-brand text-white border-brand font-semibold" : x.part === "targets" ? "border-brand/50 text-brand bg-surface hover:bg-brand/10" : "border-line bg-surface hover:bg-surface2"}`}>{x.label}</button>); })}
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          {at.part !== "splits" ? <Button size="sm" variant="soft" data-guide="commission-goals-open" onClick={() => setGoals(true)}><Target size={13} />{L("เป้ายอดขายสาขา", "Branch targets", "门店销售目标")}</Button> : null}
          {at.part === null ? <Button size="sm" variant="soft" onClick={() => onSwitch(idx("targets"))}>{L("ไปตั้งรายสินค้า", "Set per-product rates", "设置商品费率")}<ArrowRight size={13} /></Button> : null}
          {canEdit && onReplace ? (hasEx ? <Button size="sm" variant="ghost" data-guide="commission-example-remove" onClick={removeExamples}><Trash2 size={13} />{L("ลบแถวตัวอย่างทั้งหมด", "Remove all examples", "删除全部示例")}</Button>
            : <Button size="sm" variant="soft" data-guide="commission-example" loading={exBusy} onClick={() => void addExamples()}><BookOpen size={13} />{L("ดูตัวอย่างที่กรอกแล้ว", "Show a filled example", "查看填写示例")}</Button>) : null}
          {at.part === "targets" && simple && canEdit ? <Button size="sm" variant="primary" data-guide="commission-bulk-add" onClick={() => setBulk(true)}><ListPlus size={13} />{L("เพิ่มสินค้าหลายตัว", "Add many products", "批量添加商品")}</Button> : null}
        </span>
      </div>
      <p className="text-[12px] text-ink/80 flex items-start gap-1.5"><Info size={13} className="mt-0.5 shrink-0 text-brand" />{msg}</p>
      {!simple ? <p className="text-[11.5px] text-warn">{L("ไฟล์นี้สร้างจากแม่แบบรุ่นเก่า — ยังไม่มีช่อง “คิดค่าคอมจาก” และ “ค่าคอม (แบบง่าย)” · สร้างชีตใหม่จากหน้าค่าคอม (ปุ่ม “ตั้งค่าคอมแบรนด์นี้”) เพื่อใช้แบบง่าย", "This file uses the older template — no “Based on” / “Rate (simple)” columns · create a new sheet from the commission page to use the simple mode", "此文件为旧版模板 — 请从佣金页新建表格以使用简单模式")}</p> : null}
      {goals ? <CommissionGoals wb={wb} tpl={tpl} binding={binding} lang={lang} canEdit={canEdit} onClose={() => setGoals(false)} onReplace={onReplace} /> : null}
      {bulk && tgt ? <BulkAdd wb={wb} tpl={tpl} binding={binding} lang={lang} onClose={() => setBulk(false)} onAdd={(cells) => { onAddRows(idx("targets"), cells); setBulk(false); }} /> : null}
    </div>
  );
}

/** เลือกหลาย SKU → 1 แถวต่อ SKU (รหัสแผน · SKU · ชื่อสินค้า · ค่าคอมเริ่มต้น · จ่ายแบบ) ต่อท้ายแท็บเป้าและขั้น */
function BulkAdd({ wb, tpl, binding, lang, onClose, onAdd }: { wb: Workbook; tpl: SheetTemplate; binding: TemplateBinding; lang: Lang; onClose: () => void; onAdd: (cells: Record<string, Cell | null>) => void }) {
  const { L } = useI18n();
  const parts = templateSheetsOf(wb, tpl, binding);
  const main = parts[0], tgt = parts.find((x) => x.part === "targets")!;
  const codes = useMemo(() => {
    const sh = wb.sheets.find((s) => s.name === main.b.sheet); const c = templateColumnMap(main.t).code ?? 0; const out: string[] = [];
    for (const [k, cell] of Object.entries(sh?.cells ?? {})) { const p = parseAddr(k); if (p && p.c === c && p.r > main.t.headerRow && typeof cell.v === "string" && cell.v.trim()) out.push(cell.v.trim()); }
    return [...new Set(out)];
  }, [wb, main]);
  const brandOf = (code: string) => { const sh = wb.sheets.find((s) => s.name === main.b.sheet); const m = templateColumnMap(main.t); for (const [k, cell] of Object.entries(sh?.cells ?? {})) { const p = parseAddr(k); if (p && p.c === (m.code ?? 0) && String(cell.v ?? "").trim() === code) return String(sh!.cells[addr(p.r, m.brand ?? 2)]?.v ?? "") || null; } return null; };
  const [plan, setPlan] = useState(codes[0] ?? ""), [rate, setRate] = useState("3"), [pay, setPay] = useState<"percent" | "per_unit">("percent");
  const [chosen, setChosen] = useState<{ sku: string; name: string }[]>([]), [pick, setPick] = useState<{ x: number; y: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const ok = plan && chosen.length && Number(rate) > 0;
  const add = () => {
    const sh = wb.sheets.find((s) => s.name === tgt.b.sheet); const m = templateColumnMap(tgt.t);
    let last = tgt.t.headerRow;
    for (const k of Object.keys(sh?.cells ?? {})) { const p = parseAddr(k); if (p && p.c < tgt.t.columns.length && p.r > last && String(sh!.cells[k].v ?? "") !== "") last = p.r; }
    const payCol = tgt.t.columns.find((c) => c.key === "pay")!;
    const cells: Record<string, Cell | null> = {};
    chosen.forEach((p, i) => {
      const r = last + 1 + i;
      cells[addr(r, m.plan)] = { v: plan }; cells[addr(r, m.skus)] = { v: p.sku };
      if (m.names != null) cells[addr(r, m.names)] = { v: p.name, st: { fc: "#6b7280" } };
      cells[addr(r, m.rate)] = { v: Number(rate) };
      if (pay === "per_unit") cells[addr(r, m.pay)] = { v: optLabel(payCol, "per_unit", lang) };
    });
    onAdd(cells);
  };
  return (
    <Modal open size="md" onClose={onClose} title={<span className="inline-flex items-center gap-2"><ListPlus size={16} />{L("เพิ่มสินค้าหลายตัว", "Add many products", "批量添加商品")}</span>}>
      <div className="space-y-3 text-[13px]" data-guide="commission-bulk-dialog">
        <p className="text-[12px] text-muted">{L("เลือกสินค้าหลายตัว → ระบบเพิ่ม 1 แถวต่อ 1 สินค้า ค่าคอมเริ่มต้นเท่ากัน แล้วค่อยแก้รายแถวในชีต", "Pick several products → one row per product with the same starting rate; edit each row in the sheet afterwards", "选择多个商品 → 每个商品一行，之后可逐行修改")}</p>
        <label className="block">{L("แผน", "Plan", "计划")}
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className="input w-full !h-9 mt-1">{codes.length ? codes.map((c) => <option key={c} value={c}>{c}</option>) : <option value="">{L("ยังไม่มีแผนในแท็บแผน", "No plans in the Plans tab yet", "计划表中还没有计划")}</option>}</select></label>
        <div className="flex gap-2">
          <label className="flex-1">{L("ค่าคอมเริ่มต้น", "Starting rate", "初始费率")}<input type="number" min={0} step="0.1" value={rate} onChange={(e) => setRate(e.target.value)} className="input w-full !h-9 mt-1" /></label>
          <label className="flex-1">{L("จ่ายแบบ", "Pay as", "支付方式")}<select value={pay} onChange={(e) => setPay(e.target.value as "percent" | "per_unit")} className="input w-full !h-9 mt-1"><option value="percent">{L("% ของยอดขาย", "% of sales", "销售额%")}</option><option value="per_unit">{L("บาทต่อชิ้น", "THB per unit", "每件金额")}</option></select></label>
        </div>
        <div>
          <button ref={btn} type="button" onClick={() => { const b = btn.current!.getBoundingClientRect(); setPick({ x: b.left, y: b.bottom + 4 }); }} className="h-9 px-3 rounded-lg border border-line inline-flex items-center gap-1.5 hover:bg-surface2"><Package size={14} />{L(`เลือกสินค้า${plan && brandOf(plan) ? ` (${brandOf(plan)})` : ""}`, "Pick products", "选择商品")}</button>
          <div className="mt-2 flex flex-wrap gap-1">{chosen.map((p) => <span key={p.sku} className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-full bg-brand/12 text-brand text-[11.5px]" translate="no">{p.sku}<span className="text-muted max-w-[160px] truncate">{p.name}</span><button type="button" aria-label="remove" onClick={() => setChosen((c) => c.filter((x) => x.sku !== p.sku))}><X size={11} /></button></span>)}</div>
        </div>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" disabled={!ok} onClick={add}>{L(`เพิ่ม ${chosen.length} แถว`, `Add ${chosen.length} rows`, `添加 ${chosen.length} 行`)}</Button></div>
      </div>
      {pick ? <ProductPicker x={pick.x} y={pick.y} chosen={chosen.map((c) => c.sku)} brand={plan ? brandOf(plan) : null} onClose={() => setPick(null)}
        onUnpick={(sku) => setChosen((c) => c.filter((x) => x.sku !== sku))} onPick={(p) => setChosen((c) => (c.some((x) => x.sku === p.sku) ? c : [...c, { sku: p.sku, name: p.name }]))} /> : null}
    </Modal>
  );
}

/** แม่แบบอื่น (ราคา/ต้นทุน/นับ/แคมเปญ/ข้อมูลสินค้า): ปุ่มตัวอย่าง + คำอธิบายสั้น — แถวตัวอย่างไม่ถูกตรวจ/นำไปใช้ */
export function TemplateExampleBar({ wb, tpl, binding, lang, canEdit, onReplace }: { wb: Workbook; tpl: SheetTemplate; binding: TemplateBinding; lang: Lang; canEdit: boolean; onReplace: (next: Workbook, msg: string) => void }) {
  const { L } = useI18n();
  const hasEx = wb.sheets.some((s) => exampleRows(s).size > 0);
  return (
    <div data-guide="sheet-example-bar" className="rounded-xl border border-line bg-surface2/60 px-3 py-1.5 flex flex-wrap items-center gap-2 text-[12px]">
      <Info size={13} className="text-brand" /><span className="text-ink/80 mr-auto">{L("ไม่แน่ใจว่ากรอกอะไร? แถวแรกที่ว่างมีตัวอย่างตัวเอียงในทุกช่อง (ไม่บันทึก) · หัวคอลัมน์มีโน้ตตัวอย่าง", "Not sure what to enter? The first empty row shows italic examples (not saved) · column headers carry example notes", "不确定填什么？首个空行显示斜体示例（不保存）")}</span>
      {canEdit ? (hasEx ? <Button size="sm" variant="ghost" data-guide="sheet-example-remove" onClick={() => onReplace(withoutExamples(wb), L("ลบแถวตัวอย่างทั้งหมดแล้ว", "All example rows removed", "已删除全部示例行"))}><Trash2 size={13} />{L("ลบแถวตัวอย่างทั้งหมด", "Remove all examples", "删除全部示例")}</Button>
        : <Button size="sm" variant="soft" data-guide="sheet-example-add" onClick={() => onReplace(addTemplateExamples(wb, tpl, binding, lang), L("ใส่แถวตัวอย่างแล้ว (ตัวเอียง · ป้าย “ตัวอย่าง”) — ระบบไม่ตรวจ/ไม่นำไปใช้ · แก้ช่องไหน แถวนั้นกลายเป็นข้อมูลจริง", "Example row added (italic · “Example” badge) — never checked/applied · editing turns it into real data", "已加入示例行"))}><BookOpen size={13} />{L("ดูตัวอย่างที่กรอกแล้ว", "Show a filled example", "查看填写示例")}</Button>) : null}
    </div>
  );
}
