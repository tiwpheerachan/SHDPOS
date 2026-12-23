"use client";
// =====================================================================
// ตารางสิทธิ์รายแบรนด์ (คน × แบรนด์ × ฟีเจอร์) — ในหน้าต่างแก้ไขผู้ใช้ /admin/permissions
//   แถว "เห็นแบรนด์" (ตามขอบเขต / เห็น / ไม่เห็น) · "สาขา" (ทุกสาขา / เลือกบางสาขาของแบรนด์)
//   แถวฟีเจอร์ (ตามสิทธิ์หลัก / ✓ / ✗) — ช่องที่ "ตามสิทธิ์หลัก" แสดงผลจริงแบบจาง
//   ตัวบังคับจริงอยู่ที่ API (lib/sso/access.ts) — ตารางนี้แค่บันทึก employees.brand_access
// =====================================================================
import { useState } from "react";
import { Check, X, Minus, ChevronDown, Eye, EyeOff, Store, RotateCcw } from "lucide-react";
import type { EmployeeRole, PermissionEffect } from "@/lib/types";
import type { PermissionKey } from "@/lib/permissions";
import { baseEffect } from "@/lib/permissions-ui";

export type BrandAccess = Record<string, { visible?: boolean; branches?: string[]; perms?: Record<string, "allow" | "deny"> }>;
type L3 = (th: string, en: string, zh: string) => string;
const FEATS: { k: PermissionKey; th: string; en: string; zh: string; hint: string }[] = [
  { k: "sales.view", th: "ยอดขาย", en: "Sales", zh: "销售", hint: "แดชบอร์ด · ยอดขาย · เปรียบเทียบ · ผู้ช่วย AI" },
  { k: "report.cost", th: "ต้นทุน / กำไร", en: "Cost / profit", zh: "成本/利润", hint: "ต้นทุน กำไรขั้นต้น ในทุกรายงาน" },
  { k: "customer.view", th: "ข้อมูลลูกค้า", en: "Customer data", zh: "客户资料", hint: "ชื่อ/เบอร์/ประวัติซื้อ · หน้าลูกค้า · ชื่อลูกค้าในบิล" },
  { k: "customer.insights", th: "วิเคราะห์ CRM", en: "CRM insights", zh: "CRM 分析", hint: "แท็บวิเคราะห์ CRM (ต้องเห็นข้อมูลลูกค้าด้วย)" },
  { k: "inventory.view", th: "สต๊อก", en: "Inventory", zh: "库存", hint: "สต๊อกคงเหลือรายสาขา" },
  { k: "finance.view", th: "การเงิน", en: "Finance", zh: "财务", hint: "หน้าการเงิน (ต้องเห็นยอดขายด้วย)" },
  { k: "commission.view", th: "ดูค่าคอม", en: "View commission", zh: "查看佣金", hint: "แผน/ผลค่าคอมของแบรนด์นี้ (ต้องเห็นยอดขายด้วย)" },
  { k: "commission.manage", th: "ตั้งค่าคอม", en: "Set commission", zh: "设置佣金", hint: "นำชีตแผนค่าคอมของแบรนด์นี้ไปใช้ / ย้อนรุ่น" },
  { k: "price.list", th: "ตั้งราคาหลัก", en: "Set list prices", zh: "设置标价", hint: "ราคาหลักของสินค้าแบรนด์นี้ (นำเข้า/ชีต/แผงตั้งราคา)" },
  { k: "price.period", th: "ตั้งราคาช่วงเวลา", en: "Set period prices", zh: "设置时段价", hint: "ราคาโปร/ช่วงเวลาของแบรนด์นี้" },
];

export function BrandAccessEditor({ L, value, onChange, brands, branches, role, overrides, scope, scopeBrandIds, scopeBranchIds }: {
  L: L3; value: BrandAccess; onChange: (v: BrandAccess) => void;
  brands: { id: string; name: string }[]; branches: { id: string; name: string; brand_ids: string[] }[];
  role: EmployeeRole; overrides: Record<string, PermissionEffect>; scope: string; scopeBrandIds?: string[]; scopeBranchIds: string[];
}) {
  const [openBr, setOpenBr] = useState<string | null>(null);
  const set = (b: string, fn: (e: BrandAccess[string]) => BrandAccess[string]) => {
    const next = { ...value }; const e = fn({ ...(next[b] ?? {}), perms: { ...(next[b]?.perms ?? {}) } });
    if (e.perms && !Object.keys(e.perms).length) delete e.perms;
    if (e.branches && !e.branches.length) delete e.branches;
    if (e.visible === undefined) delete e.visible;
    if (Object.keys(e).length) next[b] = e; else delete next[b];
    onChange(next);
  };
  const global = (k: PermissionKey) => (overrides[k] ?? baseEffect(role, k)) === "allow";
  const inScope = (b: string) => {
    if (scope === "brand") return (scopeBrandIds ?? []).includes(b);
    if (scope === "company" || role === "owner" || role === "hq") return true;
    return branches.some((x) => scopeBranchIds.includes(x.id) && x.brand_ids.includes(b));
  };
  const visibleEff = (b: string) => value[b]?.visible ?? inScope(b);
  const changed = brands.filter((b) => (scope === "brand" ? Object.keys(value[b.id]?.perms ?? {}).length : b.id in value)).length;

  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted mr-auto">{L("สิทธิ์รายแบรนด์", "Per-brand access", "按品牌权限")} <span className="normal-case font-normal">· {L(`ตั้งเอง ${changed} แบรนด์`, `${changed} customised`, `已设 ${changed}`)}</span></h4>
        {changed ? <button onClick={() => onChange({})} className="text-[11px] text-muted hover:text-ink inline-flex items-center gap-1"><RotateCcw size={12} />{L("กลับเป็นตามสิทธิ์หลักทั้งหมด", "Reset all", "全部重置")}</button> : null}
      </div>
      <p className="text-[11.5px] text-muted leading-relaxed">{L("กดช่องเพื่อสลับ: ", "Click to cycle: ", "点击切换：")}<b className="text-ink">–</b> {L("ตามสิทธิ์หลัก", "inherit", "继承")} → <b className="text-ok">✓</b> {L("อนุญาตเฉพาะแบรนด์นี้", "allow", "允许")} → <b className="text-danger">✕</b> {L("ห้ามเฉพาะแบรนด์นี้", "deny", "禁止")} · {L("ระบบกรองข้อมูลที่เซิร์ฟเวอร์ทุกหน้า รวมลิงก์แชร์", "Enforced server-side on every page and share link", "服务器端强制")}</p>
      <div className="overflow-auto rounded-2xl border border-line">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-surface2/70">
            <tr>
              <th className="text-left font-medium text-muted px-3 py-2 min-w-[150px] sticky left-0 bg-surface2/95">{L("ฟีเจอร์ \\ แบรนด์", "Feature \\ brand", "功能 \\ 品牌")}</th>
              {brands.map((b) => <th key={b.id} className="px-2 py-2 font-semibold min-w-[86px]">{b.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {/* เห็นแบรนด์ + สาขา: ขอบเขตแบรนด์เลือกจากตัวเลือกด้านบนแล้ว */}
            {scope !== "brand" ? <><tr className="border-t border-line">
              <td className="px-3 py-2 sticky left-0 bg-surface"><p className="font-medium flex items-center gap-1.5"><Eye size={12} />{L("เห็นแบรนด์นี้", "Brand visible", "可见")}</p><p className="text-[10.5px] text-muted">{L("– = ตามขอบเขตข้อมูล", "– = by data scope", "– = 按数据范围")}</p></td>
              {brands.map((b) => {
                const v = value[b.id]?.visible, eff = visibleEff(b.id);
                return (
                  <td key={b.id} className="px-1.5 py-1.5 text-center">
                    <button onClick={() => set(b.id, (e) => ({ ...e, visible: v === undefined ? !eff : v === !inScope(b.id) ? undefined : !v }))}
                      title={v === undefined ? L("ตามขอบเขตข้อมูล", "By data scope", "按数据范围") : v ? L("เห็น (กำหนดเอง)", "Visible (set)", "可见（已设置）") : L("ไม่เห็น (กำหนดเอง)", "Hidden (set)", "隐藏（已设置）")}
                      className={`h-8 w-full rounded-lg border inline-flex items-center justify-center gap-1 transition ${v === undefined ? "border-dashed border-line text-muted" : v ? "border-ok/40 bg-ok/10 text-ok" : "border-danger/40 bg-danger/10 text-danger"}`}>
                      {eff ? <Eye size={13} className={v === undefined ? "opacity-50" : ""} /> : <EyeOff size={13} className={v === undefined ? "opacity-50" : ""} />}
                    </button>
                  </td>
                );
              })}
            </tr>
            {/* สาขา */}
            <tr className="border-t border-line">
              <td className="px-3 py-2 sticky left-0 bg-surface"><p className="font-medium flex items-center gap-1.5"><Store size={12} />{L("สาขา", "Branches", "门店")}</p><p className="text-[10.5px] text-muted">{L("จำกัดบางสาขาของแบรนด์", "Limit to some branches", "仅限部分门店")}</p></td>
              {brands.map((b) => {
                const sel = value[b.id]?.branches ?? [], own = branches.filter((x) => x.brand_ids.includes(b.id));
                return (
                  <td key={b.id} className="px-1.5 py-1.5 text-center relative">
                    <button disabled={!visibleEff(b.id)} onClick={() => setOpenBr(openBr === b.id ? null : b.id)} className={`h-8 w-full rounded-lg border text-[11px] inline-flex items-center justify-center gap-0.5 disabled:opacity-30 ${sel.length ? "border-brand/50 bg-brand/[0.06]" : "border-line text-muted"}`}>
                      {sel.length ? L(`${sel.length} สาขา`, `${sel.length}`, `${sel.length}`) : L("ทุกสาขา", "All", "全部")}<ChevronDown size={11} />
                    </button>
                    {openBr === b.id ? (
                      <div className="absolute z-30 top-full mt-1 left-1/2 -translate-x-1/2 w-60 max-h-64 overflow-auto rounded-xl border border-line bg-surface shadow-pop p-1.5 text-left">
                        <button onClick={() => set(b.id, (e) => ({ ...e, branches: [] }))} className="w-full px-2 py-1.5 rounded-lg hover:bg-surface2 text-[12px] flex items-center gap-2">{!sel.length ? <Check size={12} className="text-ok" /> : <span className="w-3" />}{L("ทุกสาขาที่เห็นได้", "All visible branches", "全部")}</button>
                        {own.map((x) => { const on = sel.includes(x.id); return (
                          <button key={x.id} onClick={() => set(b.id, (e) => ({ ...e, branches: on ? sel.filter((y) => y !== x.id) : [...sel, x.id] }))} className="w-full px-2 py-1.5 rounded-lg hover:bg-surface2 text-[12px] flex items-center gap-2">
                            <span className={`h-3.5 w-3.5 rounded border grid place-items-center ${on ? "bg-brand border-brand text-brandInk" : "border-line"}`}>{on ? <Check size={10} /> : null}</span><span className="truncate">{x.name}</span>
                          </button>); })}
                        {!own.length ? <p className="px-2 py-2 text-[11px] text-muted">{L("ไม่มีสาขาของแบรนด์นี้", "No branches", "无门店")}</p> : null}
                        <button onClick={() => setOpenBr(null)} className="mt-1 w-full h-7 rounded-lg bg-surface2 text-[11px]">{L("เสร็จ", "Done", "完成")}</button>
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
            </> : null}
            {FEATS.map((f) => (
              <tr key={f.k} className="border-t border-line">
                <td className="px-3 py-2 sticky left-0 bg-surface" title={f.hint}><p className="font-medium">{L(f.th, f.en, f.zh)}</p><p className="text-[10.5px] text-muted truncate max-w-[180px]">{f.hint}</p></td>
                {brands.map((b) => {
                  const o = value[b.id]?.perms?.[f.k], eff = o ? o === "allow" : global(f.k), off = !visibleEff(b.id);
                  const next = o === undefined ? "allow" : o === "allow" ? "deny" : undefined;
                  return (
                    <td key={b.id} className="px-1.5 py-1.5 text-center">
                      <button disabled={off} onClick={() => set(b.id, (e) => { const p = { ...(e.perms ?? {}) }; if (next) p[f.k] = next; else delete p[f.k]; return { ...e, perms: p }; })}
                        title={off ? L("ไม่เห็นแบรนด์นี้", "Brand hidden", "品牌已隐藏") : o === undefined ? L(`ตามสิทธิ์หลัก (${eff ? "อนุญาต" : "ห้าม"})`, `Inherit (${eff ? "allow" : "deny"})`, `继承（${eff ? "允许" : "禁止"}）`) : o === "allow" ? L("อนุญาตเฉพาะแบรนด์นี้", "Allowed for this brand", "仅此品牌允许") : L("ห้ามเฉพาะแบรนด์นี้", "Denied for this brand", "仅此品牌禁止")}
                        className={`h-8 w-full rounded-lg border inline-flex items-center justify-center transition disabled:opacity-25 ${off ? "border-line" : o === undefined ? "border-dashed border-line" : o === "allow" ? "border-ok/40 bg-ok/10 text-ok" : "border-danger/40 bg-danger/10 text-danger"}`}>
                        {off ? <Minus size={12} className="text-muted" /> : eff ? <Check size={14} className={o === undefined ? "text-ok/45" : ""} /> : <X size={14} className={o === undefined ? "text-danger/45" : ""} />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Summary L={L} brands={brands} value={value} eff={(b, k) => visibleEff(b) && (value[b]?.perms?.[k] ? value[b]?.perms?.[k] === "allow" : global(k))} />
    </section>
  );
}

function Summary({ L, brands, eff }: { L: L3; brands: { id: string; name: string }[]; value: BrandAccess; eff: (b: string, k: PermissionKey) => boolean }) {
  return (
    <div className="rounded-xl bg-surface2/60 px-3 py-2.5 text-[11.5px] space-y-0.5">
      <p className="font-medium mb-1">{L("สรุปสิ่งที่คนนี้จะเห็น", "What this person will see", "此人可见")}</p>
      {FEATS.map((f) => { const on = brands.filter((b) => eff(b.id, f.k)).map((b) => b.name); return (
        <p key={f.k}><span className="text-muted">{L(f.th, f.en, f.zh)}:</span> {on.length === brands.length ? <b>{L("ทุกแบรนด์", "All brands", "全部品牌")}</b> : on.length ? <b>{on.join(", ")}</b> : <span className="text-danger">{L("ไม่เห็น", "None", "无")}</span>}</p>
      ); })}
    </div>
  );
}
