"use client";
// แผง "เป้ายอดขายสาขา" ในชีตค่าคอม — เห็นเป้าของสาขาก่อน แล้วเลือกทีละรายการว่า "แค่ดู" หรือ "ใช้คิดค่าคอม"
//   ค่าเริ่มต้น = แค่ดู (เป้าไม่มีผลกับค่าคอม) · เลือกใช้ = เขียนลงช่องของแถวนั้นในแท็บเป้าและขั้น (ย้อนด้วย Undo ของชีตได้ · มีผลจริงเมื่อนำชีตไปใช้)
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Drawer } from "@/components/ui";
import { GlassTabs } from "@/components/work/count-shared";
import { BranchGoals } from "@/components/admin/branch-goals";
import { addr, parseAddr, type Cell, type Workbook } from "@/lib/sheets/model";
import { setCells } from "@/lib/sheets/ops";
import { optLabel, templateColumnMap, templateRecords, templateSheetsOf, type SheetTemplate, type TemplateBinding, type TplRecord } from "@/lib/sheets/templates";
import { autoEnd, type Plan } from "@/lib/commission/engine";

type Lang = "th" | "en" | "zh";
const TIERS = [1, 2, 3, 4] as const;
const num = (x: unknown) => (typeof x === "number" ? x : null);
const split = (s: unknown) => String(s ?? "").split(/[,\n;、，]+/).map((x) => x.trim()).filter(Boolean);

export function CommissionGoals({ wb, tpl, binding, lang, canEdit, onClose, onReplace }: { wb: Workbook; tpl: SheetTemplate; binding: TemplateBinding; lang: Lang; canEdit: boolean; onClose: () => void; onReplace?: (next: Workbook, msg: string) => void }) {
  const { L } = useI18n();
  const parts = useMemo(() => templateSheetsOf(wb, tpl, binding), [wb, tpl, binding]);
  const P = parts.find((x) => x.part === null)!, T = parts.find((x) => x.part === "targets")!, cm = templateColumnMap(T.t), pm = templateColumnMap(P.t), supported = cm.target_from != null;
  const plans = useMemo(() => templateRecords(wb, P.t, P.b).filter((x) => x.rec.code), [wb, P]), lines = useMemo(() => templateRecords(wb, T.t, T.b).filter((x) => x.rec.plan), [wb, T]);
  const [code, setCode] = useState(""), plan = plans.find((x) => String(x.rec.code) === code) ?? plans[0], mine = plan ? lines.filter((x) => String(x.rec.plan).trim().toUpperCase() === String(plan.rec.code).trim().toUpperCase()) : [];
  const start = typeof plan?.rec.start === "string" ? plan.rec.start : "", end = typeof plan?.rec.end === "string" ? plan.rec.end : start ? autoEnd((plan!.rec.period as Plan["period_type"]) || "monthly", start) : "";
  const ti = wb.sheets.findIndex((s) => s.name === T.b.sheet), pi = wb.sheets.findIndex((s) => s.name === P.b.sheet), edit = canEdit && !!onReplace && supported;
  const label = (k: string, v: string) => optLabel(T.t.columns.find((c) => c.key === k)!, v, lang);
  const put = (r: number, v: Record<string, Cell["v"] | null>) => Object.fromEntries(Object.entries(v).filter(([k]) => cm[k] != null).map(([k, x]) => [addr(r, cm[k]), x == null ? null : { v: x }])) as Record<string, Cell | null>;
  const write = (r: number, v: Record<string, Cell["v"] | null>, msg: string) => onReplace?.(setCells(wb, ti, put(r, v)), msg);
  const blank = Object.fromEntries(TIERS.flatMap((n) => [[`t${n}_min`, null], [`t${n}_rate`, null]])) as Record<string, null>;
  const use = (x: TplRecord) => {
    // มีขั้นเป็น % ของเป้าอยู่แล้ว = ใช้ต่อ · นอกนั้นเริ่มที่ "ถึงเป้า 100% ได้อัตราเดิม"
    const keep = TIERS.some((n) => num(x.rec[`t${n}_min`]) != null) && num(x.rec.target) != null && x.rec.tier_on !== "abs";
    write(x.r, { target_from: label("target_from", "branch"), credit: label("credit", "branch"), target: null, tier_on: null, rate: null, ...(keep ? {} : { ...blank, t1_min: 100, t1_rate: num(x.rec.rate) ?? num(x.rec.t1_rate) }) }, L("ใช้เป้าสาขาคิดค่าคอมในรายการนี้แล้ว", "This line now uses branch targets", "此条目已使用门店目标"));
  };
  const drop = (x: TplRecord) => write(x.r, { target_from: null, credit: null, tier_on: null, ...blank, rate: num(x.rec.t1_rate) ?? num(x.rec.rate) }, L("เป้าสาขาไม่มีผลกับรายการนี้แล้ว", "Branch targets no longer affect this line", "门店目标不再影响此条目"));
  const add = () => {
    if (!onReplace || !plan) return;
    let last = T.t.headerRow; for (const [k, c] of Object.entries(wb.sheets[ti].cells)) { const p = parseAddr(k); if (p && p.r > last && p.c < T.t.columns.length && c.v != null && c.v !== "") last = p.r; }
    const rate = num(plan.rec.rate), next = setCells(wb, ti, put(last + 1, { plan: String(plan.rec.code), line: L("ถึงเป้าสาขา", "Branch target", "门店达标"), scope: label("scope", "brand"), credit: label("credit", "branch"), target_from: label("target_from", "branch"), t1_min: 100, t1_rate: rate }));
    // ช่อง "ค่าคอม % (ทั้งแบรนด์)" ในแท็บแผนย้ายมาเป็นอัตราของขั้น จะได้ไม่มีเลขค้างที่ไม่ถูกใช้
    onReplace(rate != null && pm.rate != null ? setCells(next, pi, { [addr(plan.r, pm.rate)]: null }) : next, L("เพิ่มรายการที่ใช้เป้าสาขาแล้ว", "Added a line that uses branch targets", "已添加使用门店目标的条目"));
  };
  const unit = (x: TplRecord) => (x.rec.pay === "per_unit" ? L("บาทต่อชิ้น", "THB per unit", "元/件") : x.rec.pay === "fixed" ? L("บาท", "THB", "元") : L("% ของยอดขาย", "% of sales", "% 销售额"));
  const cell = (x: TplRecord, k: string, aria: string) => <input key={`${k}:${String(x.rec[k] ?? "")}`} aria-label={aria} inputMode="decimal" disabled={!edit} defaultValue={num(x.rec[k]) ?? ""} placeholder="–"
    onBlur={(e) => { const t = e.target.value.replace(/,/g, "").trim(), v = t === "" ? null : Number(t); if (v !== null && !(v >= 0)) { e.target.value = String(x.rec[k] ?? ""); return; } if (v !== num(x.rec[k])) write(x.r, { [k]: v }, L("แก้ขั้นแล้ว", "Tier updated", "档位已更新")); }} className="input h-9 w-20 text-right tnum text-[13.5px]" />;
  return (
    <Drawer open onClose={onClose} width="md" sizeKey="commission-goals" title={L("เป้ายอดขายสาขา", "Branch sales targets", "门店销售目标")} subtitle={L("ดูเป้าก่อน แล้วเลือกว่าจะเอามาคิดค่าคอมหรือไม่", "See the targets, then decide whether they affect commission", "先查看目标，再决定是否计入佣金")}>
      <div className="p-5 space-y-6" data-guide="commission-goals-panel">
        {plans.length > 1 ? <label className="block text-[13px]">{L("แผน", "Plan", "计划")}<select value={String(plan?.rec.code ?? "")} onChange={(e) => setCode(e.target.value)} className="input w-full h-10 mt-1">{plans.map((x) => <option key={x.r} value={String(x.rec.code)}>{String(x.rec.code)}{x.rec.name ? ` · ${String(x.rec.name)}` : ""}</option>)}</select></label> : null}
        {!plan ? <p className="text-[13.5px] text-muted">{L("เพิ่มแผนในแท็บแผนก่อน แล้วกลับมาเปิดแผงนี้", "Add a plan in the Plans tab first", "请先在计划分页添加计划")}</p>
          : !plan.rec.brand || !start || !end || end < start ? <p className="text-[13.5px] text-muted">{L("ใส่แบรนด์และวันเริ่มของแผนก่อน จึงจะดึงเป้าของสาขามาให้ดูได้", "Fill the plan's brand and start date to see branch targets", "请先填写计划的品牌和开始日期")}</p>
          : <BranchGoals brand={String(plan.rec.brand)} from={start} to={end} only={split(plan.rec.branches)} />}
        {plan ? <section className="space-y-3">
          <h3 className="text-[14px] font-semibold">{L("เอาเป้านี้มาคิดค่าคอมไหม", "Use these targets for commission?", "是否用于计算佣金")}</h3>
          {!supported ? <p className="text-[13px] text-muted">{L("ไฟล์นี้สร้างจากแม่แบบรุ่นก่อน จึงดูเป้าได้อย่างเดียว ถ้าจะใช้เป้าสาขาให้เปิดแผนจากหน้าค่าคอมเป็นชีตใหม่", "This file uses an older template, so targets are view-only. Open the plan as a new sheet from the commission page to use them.", "此文件为旧版模板，仅可查看。请从佣金页以新表格打开计划。")}</p> : null}
          {supported && !mine.length ? <div className="space-y-2"><p className="text-[13px] text-muted">{L("แผนนี้ยังไม่ใช้เป้า ค่าคอมคิดจากยอดขายตามอัตราปกติ", "This plan doesn't use targets; commission follows the normal rate", "此计划未使用目标，按常规费率计算")}</p>
            {edit ? <Button size="sm" onClick={add}><Plus size={14} />{L("ใช้เป้าสาขาคิดค่าคอม", "Use branch targets", "使用门店目标")}</Button> : null}</div> : null}
          {supported ? mine.map((x) => { const on = x.rec.target_from === "branch", bad = x.rec.metric && x.rec.metric !== "sales", shown = TIERS.filter((n) => num(x.rec[`t${n}_min`]) != null || num(x.rec[`t${n}_rate`]) != null), tiers = shown.length ? shown : ([1] as const), next = TIERS.find((n) => !shown.includes(n)); return (
            <div key={x.r} className="rounded-2xl border border-line bg-surface px-4 py-3 space-y-3">
              <div className="flex flex-wrap items-center gap-2"><span className="flex-1 min-w-[140px] text-[13.5px] font-medium break-words">{String(x.rec.line || x.rec.skus || x.rec.category || L("ทั้งแบรนด์", "Whole brand", "整个品牌"))}</span>
                {bad && !on ? <span className="text-[12.5px] text-muted">{L("รายการนี้ไม่ได้วัดจากยอดขาย ใช้เป้าสาขาไม่ได้", "Not measured by sales, so branch targets can't apply", "非按销售额衡量，无法使用")}</span>
                  : edit ? <GlassTabs<"see" | "use"> size="sm" value={on ? "use" : "see"} onChange={(v) => { if ((v === "use") !== on) (on ? drop : use)(x); }} label={L("ผลของเป้าสาขา", "Effect of branch targets", "门店目标作用")} items={[{ key: "see", label: L("แค่ดู", "View only", "仅查看") }, { key: "use", label: L("ใช้คิดค่าคอม", "Use", "计入佣金"), "data-guide": "commission-goals-use" }]} />
                    : <span className="text-[12.5px] text-muted">{on ? L("ใช้คิดค่าคอม", "Used", "计入佣金") : L("แค่ดู", "View only", "仅查看")}</span>}</div>
              {on ? <div className="space-y-2 text-[13px]">
                {tiers.map((n) => <div key={n} className="flex flex-wrap items-center gap-2"><span>{L("ถึง", "At", "达")}</span>{cell(x, `t${n}_min`, L(`ขั้น ${n} ถึงกี่ % ของเป้า`, `Tier ${n}: % of target`, `第${n}档 目标%`))}<span>{L("% ของเป้า ได้", "% of target, pay", "% 目标，得")}</span>{cell(x, `t${n}_rate`, L(`ขั้น ${n} อัตรา`, `Tier ${n} rate`, `第${n}档费率`))}<span>{unit(x)}</span></div>)}
                {edit && next && shown.length ? <button type="button" onClick={() => write(x.r, { [`t${next}_min`]: Math.max(0, ...shown.map((n) => num(x.rec[`t${n}_min`]) ?? 0)) + 20, [`t${next}_rate`]: Math.max(0, ...shown.map((n) => num(x.rec[`t${n}_rate`]) ?? 0)) }, L("เพิ่มขั้นแล้ว", "Tier added", "已添加档位"))} className="inline-flex items-center gap-1 font-medium text-brand hover:underline"><Plus size={14} />{L("เพิ่มขั้น", "Add a tier", "添加档位")}</button> : null}
                <p className="text-[12.5px] text-muted">{L("แต่ละสาขาเทียบเป้าของตัวเอง สาขาที่ยังไม่ถึงขั้นแรกหรือยังไม่ตั้งเป้าจะยังไม่ได้ค่าคอมจากรายการนี้", "Each branch is measured against its own target. Below the first tier, or with no target, this line pays nothing.", "各店对照自身目标；未达第一档或未设目标则本条无佣金。")}</p>
              </div> : null}
            </div>); }) : null}
          {supported ? <p className="text-[12.5px] text-muted">{L("ที่เลือกไว้เขียนลงแท็บเป้าและขั้นของชีตนี้ จะมีผลเมื่อกดนำไปใช้กับระบบ", "Your choice is written to the Targets tab and takes effect once the sheet is applied", "选择会写入“目标与档位”分页，应用到系统后生效")}</p> : null}
        </section> : null}
      </div>
    </Drawer>
  );
}
