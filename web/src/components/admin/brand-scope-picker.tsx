"use client";
// ขอบเขต "แบรนด์ที่ระบุ": เลือกแบรนด์ แล้วแต่ละแบรนด์เลือก ทั้งแบรนด์ (สาขาใหม่เข้าเอง) หรือ เฉพาะบางสาขา
//   pick[brandId] = null → ทั้งแบรนด์ · [ids] → เฉพาะสาขา · [] → ยังไม่เลือกสาขา (บันทึกไม่ได้ เพราะว่างในฐานข้อมูลหมายถึงทุกสาขา)
import { useState } from "react";
import { AlertTriangle, Building2, Check, Plus, Search, Store, X } from "lucide-react";
import type { BrandAccess } from "@/components/admin/brand-access-editor";

export type BrandPick = Record<string, string[] | null>;
type L3 = (th: string, en: string, zh: string) => string;
type Br = { id: string; name: string; brand_ids: string[] };

/** ค่าที่บันทึกไว้ → ตัวเลือกบนจอ (รวมแบรนด์ที่เคยเปิดเองทีละแบรนด์) */
export function pickFrom(brandIds: string[], access: BrandAccess): BrandPick {
  const ids = [...new Set([...brandIds, ...Object.entries(access).filter(([, v]) => v.visible === true).map(([k]) => k)])].filter((b) => access[b]?.visible !== false);
  return Object.fromEntries(ids.map((b) => [b, access[b]?.branches?.length ? [...access[b]!.branches!] : null]));
}
/** ตัวเลือกบนจอ → ค่าที่บันทึก: สาขาของแต่ละแบรนด์อยู่ใน brand_access · แบรนด์ที่ไม่ได้เลือกไม่เหลือกฎค้าง */
export function pickToAccess(pick: BrandPick, access: BrandAccess): BrandAccess {
  const out: BrandAccess = {};
  for (const [b, br] of Object.entries(pick)) {
    const e: BrandAccess[string] = {};
    if (br?.length) e.branches = br;
    if (access[b]?.perms && Object.keys(access[b]!.perms!).length) e.perms = access[b]!.perms;
    if (Object.keys(e).length) out[b] = e;
  }
  return out;
}
/** เปลี่ยนมาใช้ขอบเขตแบรนด์: ถ้าเคยปิดทีละแบรนด์ไว้ เริ่มจากแบรนด์ที่เหลือ · ถ้าเดิมผูกบางสาขา (limitTo) คงแค่สาขานั้น ไม่ขยายเป็นทั้งแบรนด์เอง */
export function pickFromHidden(access: BrandAccess, brands: { id: string }[], limitTo: string[] = [], branches: Br[] = []): BrandPick {
  const pick = pickFrom(Object.values(access).some((v) => v.visible === false) ? brands.map((b) => b.id) : [], access);
  if (limitTo.length) for (const b of Object.keys(pick)) if (!pick[b]) { const own = branches.filter((x) => limitTo.includes(x.id) && x.brand_ids.includes(b)).map((x) => x.id); if (own.length) pick[b] = own; }
  return pick;
}
export const pickError = (pick: BrandPick, L: L3, nameOf: (id: string) => string): string | null => {
  const ids = Object.keys(pick);
  if (!ids.length) return L("เลือกอย่างน้อย 1 แบรนด์", "Choose at least one brand", "请至少选择一个品牌");
  const bad = ids.find((b) => pick[b] && !pick[b]!.length);
  return bad ? L(`เลือกสาขาของ ${nameOf(bad)} หรือเปลี่ยนเป็น “ทั้งแบรนด์”`, `Pick branches for ${nameOf(bad)} or switch to “Whole brand”`, `请选择 ${nameOf(bad)} 的门店，或改为「整个品牌」`) : null;
};

export function BrandScopePicker({ L, pick, onChange, brands, branches, homeBranchId }: { L: L3; pick: BrandPick; onChange: (p: BrandPick) => void; brands: { id: string; name: string }[]; branches: Br[]; homeBranchId?: string | null }) {
  const [q, setQ] = useState(""), [adding, setAdding] = useState(false);
  const at = (b: string) => branches.filter((x) => x.brand_ids.includes(b));
  const chosen = brands.filter((b) => b.id in pick);
  const t = q.trim().toLowerCase();
  const rest = brands.filter((b) => !(b.id in pick) && (!t || b.name.toLowerCase().includes(t))).map((b) => ({ ...b, n: at(b.id).length })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const seen = new Set(chosen.flatMap((b) => pick[b.id] ?? at(b.id).map((x) => x.id)));
  const home = homeBranchId ? branches.find((x) => x.id === homeBranchId) : null;
  const open = adding || !chosen.length;
  const seg = (on: boolean) => `h-8 px-3 rounded-lg text-[12px] inline-flex items-center gap-1.5 ${on ? "bg-surface shadow-sm font-semibold text-ink" : "text-muted hover:text-ink"}`;
  return (
    <section data-guide="team-drawer-brands" className="space-y-2.5">
      <div className="flex items-center gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted flex-1">{L("แบรนด์และสาขาที่เข้าถึงได้", "Brands & branches", "可访问的品牌与门店")} <span className="normal-case font-normal">· {L(`${chosen.length} แบรนด์ · ${seen.size} สาขา`, `${chosen.length} brands · ${seen.size} branches`, `${chosen.length} 品牌 · ${seen.size} 门店`)}</span></h4>
        {chosen.length ? <button onClick={() => setAdding(!adding)} aria-expanded={adding} className="h-8 px-3 rounded-lg bg-brand/10 text-brand text-[12px] font-semibold inline-flex items-center gap-1">{adding ? L("เสร็จ", "Done", "完成") : <><Plus size={13} />{L("เพิ่มแบรนด์", "Add brand", "添加品牌")}</>}</button> : null}
      </div>
      {open ? (
        <div className="rounded-2xl border border-brand/30 bg-brand/[0.03] p-3 space-y-2">
          <div className="relative"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาแบรนด์", "Search brands", "搜索品牌")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
          <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">{rest.map((b) => <button key={b.id} onClick={() => { onChange({ ...pick, [b.id]: null }); setQ(""); setAdding(true); }} className="h-8 px-3 rounded-lg border border-line bg-surface text-[12px] inline-flex items-center gap-1.5 hover:border-brand/50"><Plus size={12} className="text-brand" />{b.name}<span className="text-[11px] text-muted tnum">{b.n ? L(`${b.n} สาขา`, `${b.n} br.`, `${b.n} 店`) : L("ยังไม่มีสาขา", "no branch", "暂无门店")}</span></button>)}
            {!rest.length ? <p className="text-[12px] text-muted py-1">{L("ไม่พบแบรนด์", "No brand found", "未找到品牌")}</p> : null}</div>
        </div>) : null}
      {chosen.map((b) => { const own = at(b.id), sel = pick[b.id]; return (
        <div key={b.id} className="rounded-2xl border border-line p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13.5px] font-semibold flex-1 min-w-[90px]" translate="no">{b.name}</p>
            <div className="inline-flex rounded-[10px] bg-surface2 p-0.5">
              <button aria-pressed={!sel} onClick={() => onChange({ ...pick, [b.id]: null })} className={seg(!sel)}><Building2 size={13} />{L("ทั้งแบรนด์", "Whole brand", "整个品牌")}</button>
              <button aria-pressed={!!sel} disabled={!own.length} onClick={() => !sel && onChange({ ...pick, [b.id]: [] })} className={`${seg(!!sel)} disabled:opacity-40`}><Store size={13} />{L("เฉพาะบางสาขา", "Some branches", "部分门店")}</button>
            </div>
            <button onClick={() => { const n = { ...pick }; delete n[b.id]; onChange(n); }} aria-label={L(`เอา ${b.name} ออก`, `Remove ${b.name}`, `移除 ${b.name}`)} className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-danger/10"><X size={14} /></button>
          </div>
          {!sel ? <p className="text-[12px] text-muted">{own.length ? L(`เห็นทั้ง ${own.length} สาขา สาขาที่เปิดใหม่ของแบรนด์นี้เห็นอัตโนมัติ`, `Sees all ${own.length} branches, including new ones added later`, `可见全部 ${own.length} 家门店，新开门店自动包含`) : L("แบรนด์นี้ยังไม่มีสาขา เมื่อเพิ่มสาขาจะเห็นอัตโนมัติ", "No branches yet; new ones will be included automatically", "暂无门店，新增后自动可见")}</p> : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 text-[11.5px]"><span className={sel.length ? "text-muted" : "text-danger"}>{sel.length ? L(`เลือก ${sel.length} จาก ${own.length} สาขา`, `${sel.length} of ${own.length} selected`, `已选 ${sel.length}/${own.length}`) : L("ยังไม่ได้เลือกสาขา", "No branch selected", "尚未选择门店")}</span>{sel.length ? <button onClick={() => onChange({ ...pick, [b.id]: [] })} className="text-muted hover:text-ink">{L("ล้าง", "Clear", "清除")}</button> : null}</div>
              <div className="flex flex-wrap gap-1.5">{[...own, ...branches.filter((x) => sel.includes(x.id) && !own.includes(x))].map((x) => { const on = sel.includes(x.id); return <button key={x.id} aria-pressed={on} onClick={() => onChange({ ...pick, [b.id]: on ? sel.filter((y) => y !== x.id) : [...sel, x.id] })} className={`px-2.5 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1 ${on ? "border-brand bg-brand/10 text-ink" : "border-line text-muted hover:bg-surface2"}`}>{on ? <Check size={12} className="text-brand" /> : null}{x.name}</button>; })}</div>
            </div>)}
        </div>); })}
      {home && chosen.length && !seen.has(home.id) ? <p className="text-[12px] text-warn flex items-start gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" />{L(`สาขาประจำของคนนี้คือ ${home.name} ซึ่งไม่อยู่ในรายการ — จะขายหรือดูข้อมูลสาขานั้นไม่ได้`, `Home branch ${home.name} isn't included — they won't be able to sell or view data there`, `其所属门店 ${home.name} 不在范围内 — 将无法在该店销售或查看数据`)}</p> : null}
    </section>);
}
