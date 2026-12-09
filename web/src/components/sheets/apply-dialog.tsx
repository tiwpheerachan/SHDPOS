"use client";
// =====================================================================
// "นำไปใช้กับระบบ" — ส่งข้อมูลจากชีตเข้าเส้นทางนำเข้าเดิมของระบบ (ไม่เขียนตารางสินค้า/ราคาเอง)
//   ① เลือกแม่แบบ: ราคาสินค้า (→ ImportPricesModal + /api/admin/pricing) · ต้นทุน (→ /api/admin/costs preview/apply)
//   ② จับคู่คอลัมน์ (เดาจากหัวตารางไทย/อังกฤษ) ③ ตรวจ: SKU ไม่พบ · ตัวเลขผิด · ซ้ำ · สูตรผิด → พรีวิว เดิม → ใหม่
//   ④ ยืนยัน → เส้นทางเดิมตรวจสิทธิ์/บันทึก audit เอง ⑤ บันทึกประวัติ "applied" ของชีตพร้อมจำนวน
// =====================================================================
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Check, CircleDollarSign, Loader2, Tags, Upload, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal, Select } from "@/components/ui";
import { useSession } from "@/lib/store/session";
import { can, canAnyBrand } from "@/lib/permissions";
import { Engine, FErr, formatValue } from "@/lib/sheets/formula";
import { colName, dateFromSerial, extent, type Workbook } from "@/lib/sheets/model";
import { HEADERS, type ColKey } from "@/lib/pricing/import-parse";
import { ImportPricesModal, MAP_HEAD, type PData } from "@/components/admin/price-import";
import { formatInt, formatTHB } from "@/lib/money";
import { useToast } from "@/components/toast-host";
import { resolveTemplate, templateColumnMap, templateRecords, type TemplateBinding } from "@/lib/sheets/templates";
import { priceTemplateGrid } from "@/lib/sheets/template-grid";
import { CommissionApplyDialog } from "@/components/sheets/commission-apply";

type Tpl = "price" | "cost";
type Field = { key: string; th: string; en: string; zh: string; required?: boolean };
const PRICE_FIELDS: Field[] = [
  { key: "sku", th: "SKU / รหัสสินค้า", en: "SKU", zh: "SKU", required: true },
  { key: "new_list", th: "ราคาหลักใหม่", en: "New list price", zh: "新标价" },
  { key: "special", th: "ราคาพิเศษ / ส่วนลด", en: "Special price / discount", zh: "特价 / 折扣" },
  { key: "start", th: "วันเริ่ม", en: "Start date", zh: "开始日期" },
  { key: "end", th: "วันสิ้นสุด", en: "End date", zh: "结束日期" },
  { key: "branches", th: "สาขา", en: "Branches", zh: "门店" },
  { key: "type", th: "ประเภทราคา", en: "Price type", zh: "价格类型" },
  { key: "promo", th: "ชื่อโปร", en: "Promo name", zh: "促销名称" },
  { key: "rounding", th: "ปัดเศษ", en: "Rounding", zh: "取整" },
];
const COST_FIELDS: Field[] = [
  { key: "sku", th: "SKU / รหัสสินค้า", en: "SKU", zh: "SKU", required: true },
  { key: "cost", th: "ต้นทุนใหม่", en: "New cost", zh: "新成本", required: true },
];
type CostPreview = { matched: { product_id: string; sku: string; name: string; old: number; cost: number }[]; unknown: string[]; invalid: { sku: string; raw: string }[]; unchanged: number };
type Issue = { row: number; sku: string; msg: string };

function detect(tpl: Tpl, heads: string[]): Record<string, number> {
  const m: Record<string, number> = {};
  const used = new Set<number>();
  const pick = (k: string, test: (h: string) => boolean) => { const i = heads.findIndex((h, j) => !used.has(j) && test(h.trim())); if (i >= 0) { m[k] = i; used.add(i); } };
  if (tpl === "price") {
    for (const [k, re] of HEADERS) if (k !== "name") pick(k, (h) => re.test(h));
    if (m.new_list == null && m.special == null) pick("new_list", (h) => /^(price|ราคา|ราคาขาย|selling ?price|list ?price|ราคาหลัก)$/i.test(h));
  } else {
    pick("sku", (h) => /^(sku|รหัสสินค้า|รหัส|item ?code|product ?code)$/i.test(h) || /sku/i.test(h));
    pick("cost", (h) => /ต้นทุนใหม่|new ?cost/i.test(h));
    if (m.cost == null) pick("cost", (h) => /(ต้นทุน|cost)/i.test(h) && !/ปัจจุบัน|current|เดิม|old/i.test(h));
  }
  return m;
}

/** initialTpl = ไฟล์ผูกแม่แบบราคา/ต้นทุน → เลือกปลายทาง + จับคู่คอลัมน์ให้ทันที (si = ชีตแม่แบบ) */
/** แม่แบบแผนค่าคอม → นำไปใช้ผ่านเซิร์ฟเวอร์ (/api/admin/commission) · อื่น ๆ = ราคา/ต้นทุนตามเดิม */
export function ApplyDialog(props: Parameters<typeof ApplyDialogBase>[0]) {
  if (props.binding?.id === "commission") return <CommissionApplyDialog sheetId={props.sheetId} onClose={props.onClose} />;
  return <ApplyDialogBase {...props} />;
}
function ApplyDialogBase({ wb, si, sheetId, title, onClose, initialTpl, binding, onApplied }: { wb: Workbook; si: number; sheetId: string; title: string; onClose: () => void; initialTpl?: Tpl;
  /** ไฟล์ผูกแม่แบบ → จับคอลัมน์ตามแม่แบบ (ไม่เดาจากหัวตาราง) · ราคาใช้ตารางเดียวกับพรีวิว (priceTemplateGrid) */ binding?: TemplateBinding | null;
  /** นำไปใช้สำเร็จ (ใช้เปิดผล "ตรงตามพรีวิว n/n") */ onApplied?: () => void }) {
  const boundT = binding ? resolveTemplate(binding) : null;
  const { L } = useI18n();
  const toast = useToast();
  const { employee } = useSession();
  const eng = useMemo(() => new Engine(wb), [wb]);
  const sh = wb.sheets[si];
  const ex = useMemo(() => extent(sh), [sh]);
  const [tpl, setTpl] = useState<Tpl | null>(initialTpl ?? null);
  const [headerRow, setHeaderRow] = useState(binding ? resolveTemplate(binding)?.headerRow ?? 0 : 0);
  const heads = useMemo(() => Array.from({ length: ex.cols }, (_, c) => { const v = eng.value(si, headerRow, c); return v == null || v instanceof FErr ? "" : formatValue(v); }), [eng, si, headerRow, ex.cols]);
  const [map, setMap] = useState<Record<string, number>>(() => (boundT ? templateColumnMap(boundT) : initialTpl ? detect(initialTpl, heads) : {}));
  const fields = tpl === "price" ? PRICE_FIELDS : COST_FIELDS;
  const choose = (t: Tpl) => { setTpl(t); setMap(detect(t, heads)); setCostPv(null); setErr(""); };
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [costPv, setCostPv] = useState<(CostPreview & { issues: Issue[]; dupes: Issue[] }) | null>(null), [reason, setReason] = useState("");
  const [priceCtx, setPriceCtx] = useState<{ data: PData; grid: unknown[][] } | null>(null);
  const permHint = tpl === "price" ? (canAnyBrand(employee, "price.list") || canAnyBrand(employee, "price.period")) : tpl === "cost" ? can(employee, "product.cost_manage") && can(employee, "report.cost") : true;

  // แถวข้อมูล (ใต้หัวตาราง) — ใช้ค่าที่คำนวณแล้ว (สูตรได้ผลลัพธ์)
  const rowsIdx = useMemo(() => { const out: number[] = []; for (let r = headerRow + 1; r < ex.rows; r++) out.push(r); return out; }, [headerRow, ex.rows]);
  const val = (r: number, c: number | undefined) => (c == null || c < 0 ? null : eng.value(si, r, c));
  const log = async (detail: Record<string, unknown>) => {
    await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "event", id: sheetId, kind: "applied", detail }) }).catch(() => undefined);
  };

  async function previewCost() {
    setBusy(true); setErr(""); setCostPv(null);
    try {
      const issues: Issue[] = [], dupes: Issue[] = [];
      const seen = new Map<string, number>(); const rows: { sku: string; cost: string | number }[] = [];
      for (const r of rowsIdx) {
        const s = val(r, map.sku), c = val(r, map.cost);
        const sku = s == null || s instanceof FErr ? "" : String(s).trim();
        if (!sku) continue;
        if (c instanceof FErr) { issues.push({ row: r + 1, sku, msg: L(`สูตรผิด ${c.code}`, `Formula error ${c.code}`, `公式错误 ${c.code}`) }); continue; }
        if (c == null || c === "") continue;
        const n = typeof c === "number" ? c : Number(String(c).replace(/[,\s฿]/g, ""));
        if (!Number.isFinite(n) || n < 0) { issues.push({ row: r + 1, sku, msg: L(`ต้นทุน “${String(c)}” ไม่ใช่ตัวเลขที่ถูกต้อง`, `Cost “${String(c)}” is not a valid number`, `成本“${String(c)}”不是有效数字`) }); continue; }
        const k = sku.toUpperCase();
        if (seen.has(k)) { dupes.push({ row: r + 1, sku, msg: L(`ซ้ำกับแถว ${seen.get(k)} — ใช้แถวแรก`, `Duplicate of row ${seen.get(k)} — first row used`, `与第 ${seen.get(k)} 行重复 — 使用第一行`) }); continue; }
        seen.set(k, r + 1); rows.push({ sku, cost: n });
      }
      if (!rows.length) throw Error(L("ไม่มีแถวที่มี SKU และต้นทุน", "No rows with SKU and cost", "没有包含 SKU 和成本的行"));
      const res = await fetch("/api/admin/costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", rows }) });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      setCostPv({ ...(j as CostPreview), issues, dupes });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function applyCost() {
    if (!costPv) return;
    setBusy(true); setErr("");
    try {
      const res = await fetch("/api/admin/costs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "apply", file_name: `ชีตงาน: ${title}`.slice(0, 200), reason, rows: costPv.matched.map((m) => ({ product_id: m.product_id, cost: m.cost })) }) });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      await log({ template: "cost", changed: costPv.matched.length, unknown: costPv.unknown.length, invalid: costPv.invalid.length + costPv.issues.length, duplicates: costPv.dupes.length, unchanged: costPv.unchanged, batch_id: j?.batch_id ?? null, sheet: sh.name });
      toast.push({ tone: "ok", title: L(`บันทึกต้นทุน ${costPv.matched.length} รายการแล้ว`, `Saved ${costPv.matched.length} costs`, `已保存 ${costPv.matched.length} 项成本`), body: L("ย้อนกลับทั้งชุดได้ที่หน้าสินค้า → นำเข้าต้นทุน → ประวัติ", "Undo the batch from Products → Import costs → History", "可在商品 → 导入成本 → 历史中撤销") });
      if (onApplied) onApplied(); else onClose();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function previewPrice() {
    setBusy(true); setErr("");
    try {
      if (boundT && binding) {
        // ชีตแม่แบบ: ตารางเดียวกับที่พรีวิวที่เซิร์ฟเวอร์ใช้ → ผลตรวจในหน้านำเข้า = ผลพรีวิว
        const { grid } = priceTemplateGrid(boundT, templateRecords(wb, boundT, binding));
        if (grid.length < 2) throw Error(L("ไม่มีแถวข้อมูล", "No data rows", "没有数据行"));
        const res = await fetch("/api/admin/pricing?view=products", { cache: "no-store" });
        const j = await res.json(); if (!res.ok) throw Error(j.error);
        setPriceCtx({ data: j as PData, grid });
        return;
      }
      const use = PRICE_FIELDS.filter((f) => map[f.key] != null && map[f.key] >= 0);
      const head = use.map((f) => MAP_HEAD[f.key as ColKey]);
      const body: unknown[][] = [];
      for (const r of rowsIdx) {
        const row = use.map((f) => {
          const v = val(r, map[f.key]);
          if (v instanceof FErr) return v.code;
          const fmt = sh.cells[`${colName(map[f.key])}${r + 1}`]?.fmt;
          if (typeof v === "number" && (fmt === "date" || fmt === "datetime")) { const d = dateFromSerial(v); return d.toISOString().slice(0, 10); }
          return v;
        });
        if (row.every((x) => x == null || x === "")) continue;
        body.push(row);
      }
      if (!body.length) throw Error(L("ไม่มีแถวข้อมูล", "No data rows", "没有数据行"));
      const res = await fetch("/api/admin/pricing?view=products", { cache: "no-store" });
      const j = await res.json(); if (!res.ok) throw Error(j.error);
      setPriceCtx({ data: j as PData, grid: [head, ...body] });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  if (priceCtx) return (
    <ImportPricesModal data={priceCtx.data} initialGrid={{ grid: priceCtx.grid, name: title }} onClose={() => setPriceCtx(null)}
      onDone={(r) => { void log({ template: "price", list_changed: r?.list_changed ?? 0, rules_created: r?.rules_created ?? 0, rows: r?.rows ?? 0, batch_id: r?.batch_id ?? null, sheet: sh.name }); if (onApplied) onApplied(); else onClose(); }} />
  );

  const mappedOk = tpl === "price" ? map.sku != null && map.sku >= 0 && ((map.new_list ?? -1) >= 0 || (map.special ?? -1) >= 0) : tpl === "cost" ? (map.sku ?? -1) >= 0 && (map.cost ?? -1) >= 0 : false;
  return (
    <Modal open onClose={onClose} size="xl" title={<span className="inline-flex items-center gap-2"><Upload size={16} />{L("นำไปใช้กับระบบ", "Apply to system", "应用到系统")}</span>}
      footer={<div className="flex w-full items-center justify-between gap-2">
        <span className="text-[11.5px] text-muted">{L("ข้อมูลผ่านการตรวจและสิทธิ์ของหน้าเดิม (ราคา/ต้นทุน) ทุกครั้ง · ย้อนกลับทั้งชุดได้", "Always goes through the original import checks & permissions · batch can be undone", "始终经过原导入流程的校验与权限 · 可整批撤销")}</span>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>
          {tpl === "cost" && costPv ? <Button variant="primary" loading={busy} disabled={!costPv.matched.length || reason.trim().length < 3} onClick={() => void applyCost()} data-guide="sheet-apply-confirm"><Check size={14} />{L(`ยืนยันบันทึก ${costPv.matched.length} รายการ`, `Confirm ${costPv.matched.length} changes`, `确认 ${costPv.matched.length} 项`)}</Button>
            : tpl ? <Button variant="primary" loading={busy} disabled={!mappedOk} onClick={() => void (tpl === "cost" ? previewCost() : previewPrice())} data-guide="sheet-apply-preview"><ArrowRight size={14} />{L("ตรวจและดูตัวอย่าง", "Check & preview", "检查并预览")}</Button> : null}
        </div></div>}>
      <div className="space-y-4 text-sm" data-guide="sheet-apply-dialog">
        <div className="grid gap-2 sm:grid-cols-2">
          {([["price", Tags, L("ราคาสินค้า", "Product prices", "商品价格"), L("SKU + ราคาหลักใหม่ และ/หรือ ราคาพิเศษ (+ วันเริ่ม–สิ้นสุด, สาขา)", "SKU + new list price and/or special price (+ dates, branches)", "SKU + 新标价和/或特价（+ 日期、门店）")],
            ["cost", CircleDollarSign, L("ต้นทุนสินค้า", "Product costs", "商品成本"), L("SKU + ต้นทุนใหม่", "SKU + new cost", "SKU + 新成本")]] as const).map(([k, Icon, t, d]) => (
            <button key={k} onClick={() => choose(k)} disabled={!!initialTpl && initialTpl !== k} title={initialTpl && initialTpl !== k ? L("ไฟล์นี้ผูกแม่แบบอื่น", "This file is bound to another template", "此文件绑定了其他模板") : undefined} className={`text-left rounded-xl border p-3 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${tpl === k ? "border-brand bg-brand/5 ring-2 ring-brand/20" : "border-line hover:bg-surface2"}`}>
              <span className="flex items-center gap-2 font-semibold"><Icon size={16} className="text-brand" />{t}</span>
              <span className="block text-[12px] text-muted mt-1">{d}</span>
            </button>))}
        </div>
        {tpl && !permHint ? <p className="rounded-xl border border-warn/40 bg-warn/5 px-3 py-2 text-[12.5px] text-warn inline-flex items-start gap-1.5"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{tpl === "price" ? L("คุณยังไม่มีสิทธิ์ตั้งราคา (price.list / price.period) — ระบบจะไม่ยอมบันทึก", "You lack price permissions (price.list / price.period) — saving will be refused", "您没有定价权限 — 将无法保存") : L("ต้องมีสิทธิ์ดูต้นทุน + นำเข้าต้นทุน — ระบบจะไม่ยอมบันทึก", "Needs view-cost + import-cost permissions — saving will be refused", "需要查看成本和导入成本权限 — 将无法保存")}</p> : null}
        {tpl ? (
          <div className="rounded-xl border border-line p-3 space-y-2" data-guide="sheet-apply-map">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="font-semibold">{L("จับคู่คอลัมน์", "Map columns", "映射列")}</span>
              <span className="text-muted">· {L("ชีต", "Sheet", "工作表")} “{sh.name}” · {L("แถวหัวตาราง", "Header row", "表头行")}</span>
              <Select value={String(headerRow)} onChange={(e) => { const h = Number(e.target.value); setHeaderRow(h); setCostPv(null); setMap(detect(tpl, Array.from({ length: ex.cols }, (_, c) => { const v = eng.value(si, h, c); return v == null || v instanceof FErr ? "" : formatValue(v); }))); }} className="w-20 !h-8">
                {Array.from({ length: Math.min(15, Math.max(1, ex.rows)) }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</Select>
              <span className="text-muted">· {L(`${formatInt(rowsIdx.length)} แถวข้อมูล`, `${formatInt(rowsIdx.length)} data rows`, `${formatInt(rowsIdx.length)} 行数据`)}</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((f) => (
                <label key={f.key} className="block">
                  <span className="text-[11.5px] text-muted">{L(f.th, f.en, f.zh)}{f.required ? " *" : ""}</span>
                  <Select value={String(map[f.key] ?? -1)} onChange={(e) => { setMap({ ...map, [f.key]: Number(e.target.value) }); setCostPv(null); }} className="!h-9">
                    <option value="-1">{L("— ไม่ใช้ —", "— not used —", "— 不使用 —")}</option>
                    {heads.map((h, i) => <option key={i} value={i}>{colName(i)} · {h || L("(ว่าง)", "(blank)", "（空）")}</option>)}
                  </Select>
                </label>))}
            </div>
            {tpl === "price" ? <p className="text-[11.5px] text-muted">{L("ต้องมี SKU และอย่างน้อย 1 คอลัมน์ราคา · ขั้นถัดไปเปิดหน้าตรวจนำเข้าราคาเดิมของระบบ (เดิม → ใหม่ · SKU ไม่พบ · ซ้ำ · เตือนต่ำกว่าทุน) ก่อนยืนยัน", "Needs SKU and at least one price column · next opens the system's price-import review (old → new, unknown, duplicates, below-cost warnings) before you confirm", "需 SKU 和至少一个价格列 · 下一步打开系统原有的价格导入审核")}</p> : null}
          </div>
        ) : <p className="text-[12.5px] text-muted">{L("เลือกว่าจะนำข้อมูลชีตนี้ไปอัปเดตอะไร", "Choose what this sheet should update", "选择此工作表要更新的内容")}</p>}
        {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
        {costPv ? (
          <div className="space-y-3" data-guide="sheet-apply-diff">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              {[[L("จะเปลี่ยน", "Will change", "将变更"), costPv.matched.length, "text-ok"], [L("เท่าเดิม", "Unchanged", "不变"), costPv.unchanged, "text-muted"], [L("SKU ไม่พบ", "Unknown SKU", "未知 SKU"), costPv.unknown.length, "text-danger"], [L("ค่าไม่ถูกต้อง", "Invalid", "无效"), costPv.invalid.length + costPv.issues.length, "text-danger"], [L("ซ้ำ", "Duplicates", "重复"), costPv.dupes.length, "text-warn"]].map(([a, n, cls]) => (
                <div key={String(a)} className="rounded-xl border border-line py-2"><b className={`block text-[18px] tnum ${cls}`}>{formatInt(Number(n))}</b><span className="text-[11px] text-muted">{a}</span></div>))}
            </div>
            {costPv.matched.length ? (
              <div className="rounded-xl border border-line overflow-auto max-h-[38vh]">
                <table className="w-full text-[12px]"><thead className="sticky top-0 bg-[#132436] text-white text-[11px]"><tr><th className="text-left px-2 py-1.5 font-medium">SKU</th><th className="text-left px-2 py-1.5 font-medium">{L("สินค้า", "Product", "商品")}</th><th className="text-right px-2 py-1.5 font-medium">{L("เดิม", "Old", "原")}</th><th className="px-1" /><th className="text-right px-2 py-1.5 font-medium">{L("ใหม่", "New", "新")}</th><th className="text-right px-2 py-1.5 font-medium">%</th></tr></thead>
                  <tbody className="divide-y divide-line/60">{costPv.matched.slice(0, 500).map((m) => { const pct = m.old ? ((m.cost - m.old) / m.old) * 100 : null; return (
                    <tr key={m.product_id}><td className="px-2 py-1 font-mono" translate="no">{m.sku}</td><td className="px-2 py-1 truncate max-w-[260px]">{m.name}</td><td className="px-2 py-1 text-right tnum text-muted">{formatTHB(m.old, false)}</td><td className="text-muted"><ArrowRight size={11} /></td><td className="px-2 py-1 text-right tnum font-semibold">{formatTHB(m.cost, false)}</td>
                      <td className={`px-2 py-1 text-right tnum ${pct != null && Math.abs(pct) >= 30 ? "text-warn font-semibold" : "text-muted"}`}>{pct == null ? "—" : `${pct > 0 ? "+" : ""}${pct.toFixed(1)}`}</td></tr>); })}</tbody></table>
              </div>) : null}
            {[...costPv.unknown.map((s) => ({ sku: s, msg: L("ไม่พบ SKU ในระบบ", "SKU not found", "未找到 SKU"), row: 0 })), ...costPv.invalid.map((x) => ({ sku: x.sku, msg: L(`ค่า “${x.raw}” ไม่ถูกต้อง`, `Invalid “${x.raw}”`, `无效“${x.raw}”`), row: 0 })), ...costPv.issues, ...costPv.dupes].slice(0, 200).map((x, i) => (
              <p key={i} className="text-[12px] flex items-center gap-1.5"><XCircle size={12} className="text-danger shrink-0" /><span className="font-mono" translate="no">{x.sku}</span>{x.row ? <span className="text-muted">{L(`แถว ${x.row}`, `row ${x.row}`, `第 ${x.row} 行`)}</span> : null}<span className="text-muted">— {x.msg}</span></p>))}
            <label className="block"><span className="text-[12px] text-muted">{L("เหตุผล / ที่มาของต้นทุน (บันทึกในประวัติ)", "Reason / cost source (kept in history)", "原因/成本来源（记录在历史中）")} *</span>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className="input w-full" placeholder={L("เช่น ใบเสนอราคาซัพพลายเออร์ ธ.ค.", "e.g. supplier quote Dec", "如：供应商12月报价")} /></label>
          </div>) : busy ? <p className="text-muted inline-flex items-center gap-1.5 text-[12.5px]"><Loader2 size={13} className="animate-spin" />{L("กำลังตรวจ…", "Checking…", "检查中…")}</p> : null}
      </div>
    </Modal>
  );
}
