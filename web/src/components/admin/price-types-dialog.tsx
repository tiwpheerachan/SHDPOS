"use client";
// =====================================================================
// ประเภทราคา (ป้ายของราคาช่วงเวลา) — ดู/เพิ่ม/ปิด · usePriceTypes() โหลดประเภทที่เพิ่มเองให้ป้ายทุกหน้าแสดงถูก
//   เพิ่ม/ปิดได้เมื่อมีสิทธิ์ price.type_manage · ประเภทตั้งต้น 6 แบบปิดไม่ได้ · ไม่มีปุ่มลบ (กฎเก่าอ้างอิงอยู่)
//   ปลอดภัย: ตัวคิดราคา (pos_effective_prices) ไม่ใช้ประเภทราคาในการคำนวณ — เป็นป้ายสำหรับกรอง/รายงานเท่านั้น
// =====================================================================
import { useCallback, useEffect, useState } from "react";
import { Lock, Plus, Tag } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Input, Modal } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { registerPriceTypes } from "@/lib/pricing/rules";

export type PriceTypeView = { code: string; th: string; en: string | null; zh: string | null; color: string | null; builtin: boolean; active: boolean };
type State = { types: PriceTypeView[]; can_manage: boolean; ready: boolean };
const reg = (types: PriceTypeView[]) => registerPriceTypes(types.filter((x) => !x.builtin).map((x) => ({ code: x.code, th: x.th, en: x.en, zh: x.zh, color: x.color, active: x.active })));

/** โหลดประเภทราคา (รวมที่เพิ่มเอง) แล้วลงทะเบียนให้ PRICE_TYPE() ใช้ */
export function usePriceTypes() {
  const [st, setSt] = useState<State | null>(null);
  const load = useCallback(async () => {
    try { const r = await fetch("/api/admin/price-types", { cache: "no-store" }); const j = await r.json(); if (r.ok) { reg(j.types ?? []); setSt(j as State); } } catch { /* ออฟไลน์ — ใช้ 6 ค่าเดิม */ }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { st, reload: load, setSt: (s: State) => { reg(s.types); setSt(s); } };
}

export function PriceTypesDialog({ onClose, onChanged }: { onClose: () => void; onChanged?: () => void }) {
  const { L, locale } = useI18n();
  const toast = useToast();
  const { st, setSt } = usePriceTypes();
  const [f, setF] = useState({ th: "", en: "", zh: "" }), [busy, setBusy] = useState(false);
  const label = (x: PriceTypeView) => (locale === "en" ? x.en || x.th : locale === "zh" ? x.zh || x.en || x.th : x.th);
  const post = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/price-types", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw Error(j.error || `HTTP ${r.status}`);
      if (st) setSt({ ...st, types: j.types });
      onChanged?.(); return true;
    } catch (e) { toast.push({ tone: "danger", title: e instanceof Error ? e.message : String(e) }); return false; } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} size="md" title={<span className="inline-flex items-center gap-2"><Tag size={16} />{L("ประเภทราคา", "Price types", "价格类型")}</span>}>
      <div data-guide="price-types-dialog" className="space-y-3 text-[13px]">
        <p className="text-[12px] text-muted">{L("ประเภทราคาเป็นป้ายของราคาช่วงเวลา ใช้กรองและดูรายงาน — ไม่มีผลกับการคิดราคา (ราคาที่ชนะดูจาก SKU > หมวด > แบรนด์ และวันเริ่ม) จึงเพิ่มเองได้อย่างปลอดภัย", "Price types label period prices for filtering and reports — they don't affect price calculation (winner = SKU > category > brand, then start date), so adding new ones is safe", "价格类型仅为时段价格的标签，用于筛选和报表 — 不影响计价，因此可安全新增")}</p>
        {!st ? <p className="text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</p> : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {st.types.map((x) => (
              <li key={x.code} className="flex items-center gap-2 px-3 py-2">
                <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-[12px] ${x.builtin ? "bg-brand/12 text-brand" : "bg-violet-500/12 text-violet-600 dark:text-violet-300"} ${x.active ? "" : "opacity-50 line-through"}`}>{label(x)}</span>
                <span className="font-mono text-[11px] text-muted">{x.code}</span>
                <span className="flex-1" />
                {x.builtin ? <span className="inline-flex items-center gap-1 text-[11px] text-muted"><Lock size={11} />{L("ตั้งต้น", "Built-in", "内置")}</span>
                  : st.can_manage ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => void post({ action: "toggle", code: x.code, active: !x.active })}>{x.active ? L("ปิดใช้", "Disable", "停用") : L("เปิดใช้", "Enable", "启用")}</Button> : null}
              </li>))}
          </ul>)}
        {st && !st.ready ? <p className="text-[12px] text-warn">{L("ยังเพิ่มประเภทไม่ได้ — ผู้ดูแลระบบต้องรัน migration 0150_price_types ก่อน", "Adding types needs migration 0150_price_types", "需先运行迁移 0150")}</p> : null}
        {st?.can_manage && st.ready ? (
          <form className="rounded-xl border border-dashed border-line p-3 space-y-2" onSubmit={async (e) => { e.preventDefault(); if (await post({ action: "add", ...f })) { toast.push({ tone: "ok", title: L(`เพิ่ม "${f.th}" แล้ว`, `Added "${f.th}"`, `已添加“${f.th}”`) }); setF({ th: "", en: "", zh: "" }); } }}>
            <p className="text-[12px] font-semibold">{L("เพิ่มประเภทใหม่", "Add a new type", "新增类型")}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Input aria-label={L("ชื่อภาษาไทย", "Thai name", "泰文名称")} placeholder={L("ชื่อไทย เช่น ราคาแฟลชเซล", "Thai name, e.g. ราคาแฟลชเซล", "泰文名称")} value={f.th} onChange={(e) => setF({ ...f, th: e.target.value })} />
              <Input aria-label="English" placeholder="English (Flash sale)" value={f.en} onChange={(e) => setF({ ...f, en: e.target.value })} />
              <Input aria-label="中文" placeholder="中文（闪购价）" value={f.zh} onChange={(e) => setF({ ...f, zh: e.target.value })} />
            </div>
            <Button type="submit" size="sm" variant="primary" disabled={busy || f.th.trim().length < 2}><Plus size={13} />{L("เพิ่มประเภท", "Add type", "添加类型")}</Button>
          </form>) : st && !st.can_manage ? <p className="text-[12px] text-muted">{L("เพิ่ม/ปิดประเภทได้เมื่อมีสิทธิ์ \"เพิ่ม/ปิดประเภทราคา\"", "Adding/disabling needs the \"price types\" permission", "需要价格类型权限")}</p> : null}
      </div>
    </Modal>
  );
}
