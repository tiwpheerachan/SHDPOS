"use client";
// =====================================================================
// นโยบายรับคืนรายแบรนด์ (0157) — แท็บ "นโยบายรับคืน" ในหน้า คืน/เปลี่ยนสินค้า
//   ค่าเริ่มต้นทุกแบรนด์ + แบรนด์ที่ตั้งเอง: วันรับคืน คืนเงิน/เปลี่ยน/เคลม · เกินกำหนด = ห้าม หรือ อนุมัติ+เหตุผล · ต้องอนุมัติไหมต่อการกระทำ
//   ปรับรายหมวดสินค้าได้ · ข้อความถึงพนักงาน (แสดงบนบิลที่หน้าร้าน) · แก้ได้เฉพาะสิทธิ์ return.policy_manage (+ แบรนด์ที่เห็นได้)
// =====================================================================
import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { Plus, Save, Trash2, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useToast } from "@/components/toast-host";
import { Button, Card, Input, Badge } from "@/components/ui";

type Pol = { id?: string; brand_id: string | null; refund_days: number; exchange_days: number; claim_days: number; over_window: "block" | "approval";
  approve_refund: boolean; approve_exchange: boolean; approve_claim: boolean; category_overrides: Record<string, { refund_days?: number; exchange_days?: number; claim_days?: number }>; note: string | null; updated_at?: string };
type Data = { policies: Pol[]; brands: { id: string; name: string }[]; categories: { id: string; name_th: string }[]; can_edit: boolean; can_edit_default: boolean };
const NEW = (brand: string | null): Pol => ({ brand_id: brand, refund_days: 7, exchange_days: 14, claim_days: 365, over_window: "approval", approve_refund: true, approve_exchange: false, approve_claim: false, category_overrides: {}, note: "" });

export function ReturnPolicyPanel() {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const toast = useToast();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [edit, setEdit] = useState<Record<string, Pol>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [addBrand, setAddBrand] = useState("");
  const key = (p: Pol) => p.brand_id ?? "default";
  const load = useCallback(async () => {
    try { const r = await fetch("/api/admin/returns/policy", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); setEdit(Object.fromEntries((j.policies as Pol[]).map((p) => [key(p), { ...p, note: p.note ?? "" }]))); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const brandName = (id: string | null) => (id ? d?.brands.find((b) => b.id === id)?.name ?? id : L("ค่าเริ่มต้นทุกแบรนด์", "Default (all brands)", "所有品牌默认"));
  const catName = (id: string) => d?.categories.find((c) => c.id === id)?.name_th ?? id;
  const upd = (k: string, patch: Partial<Pol>) => setEdit((e) => ({ ...e, [k]: { ...e[k], ...patch } }));

  async function save(p: Pol, del = false) {
    setBusy(key(p));
    try {
      const r = await fetch("/api/admin/returns/policy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(del ? { action: "delete", brand_id: p.brand_id } : p) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      toast.push({ tone: "ok", title: del ? L("ลบนโยบายแบรนด์แล้ว — ใช้ค่าเริ่มต้น", "Brand policy removed — default applies", "已删除，使用默认") : L(`บันทึกนโยบาย ${brandName(p.brand_id)} แล้ว`, `Saved policy for ${brandName(p.brand_id)}`, "已保存") });
      if (del) setEdit((e) => { const n = { ...e }; delete n[key(p)]; return n; });
      await load();
    } catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(null); }
  }

  if (err) return <Card className="p-4 text-sm text-danger">{err}</Card>;
  if (!d) return <Card className="p-10 text-center text-sm text-muted">{L("กำลังโหลด…", "Loading…", "加载中…")}</Card>;
  const rows = Object.values(edit).sort((a, b) => (a.brand_id === null ? -1 : b.brand_id === null ? 1 : brandName(a.brand_id).localeCompare(brandName(b.brand_id))));
  const unused = d.brands.filter((b) => !edit[b.id]);

  const num = (k: string, p: Pol, f: "refund_days" | "exchange_days" | "claim_days", lab: string, ro: boolean) => (
    <label className="block"><span className="text-[11.5px] text-muted">{lab}</span>
      <div className="flex items-center gap-1.5 mt-0.5"><Input type="number" min={0} max={3650} disabled={ro} value={p[f]} onChange={(e) => upd(k, { [f]: Number(e.target.value) } as Partial<Pol>)} className="!h-11 !w-24 text-center tnum text-base" /><span className="text-[12px] text-muted">{L("วัน", "days", "天")}</span></div>
    </label>);
  const tog = (k: string, p: Pol, f: "approve_refund" | "approve_exchange" | "approve_claim", lab: string, ro: boolean) => (
    <button type="button" disabled={ro} onClick={() => upd(k, { [f]: !p[f] } as Partial<Pol>)} aria-pressed={p[f]}
      className={clsx("h-10 px-3 rounded-xl border text-[12.5px] font-medium", p[f] ? "border-warn bg-warn/10 text-warn" : "border-ok bg-ok/10 text-ok")}>
      {lab}: {p[f] ? L("ต้องอนุมัติ", "approval", "需审批") : L("ไม่ต้องอนุมัติ", "no approval", "免审批")}
    </button>);

  return (
    <div data-guide="returns-policy" className="space-y-4">
      <Card className="p-4 text-[12.5px] text-muted flex items-start gap-2"><ShieldCheck size={16} className="text-brand shrink-0 mt-0.5" />
        <span>{L("นับวันจากวันขายจริงของบิล (เวลาไทย) · ใช้นโยบายของแบรนด์สินค้า (ไม่มี = แบรนด์สาขา → ค่าเริ่มต้น) · ตั้งรายหมวดได้ · ระบบกลางบังคับตอนส่งคำขอทุกครั้ง หน้าร้านเห็นป้าย \"คืนเงินได้ถึง …\" บนบิล",
          "Counted from the bill's actual sale date (Bangkok time) · the item's brand policy applies (else the branch brand → default) · per-category overrides · enforced by the server on every request; staff see “Refund until …” badges on the bill",
          "按单据实际销售日计算 · 使用商品品牌政策（否则门店品牌→默认）· 可按类别覆盖 · 服务器强制执行")}</span></Card>
      {rows.map((p) => { const k = key(p); const ro = !d.can_edit || (p.brand_id === null && !d.can_edit_default); return (
        <Card key={k} className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold flex items-center gap-2">{brandName(p.brand_id)}{p.brand_id === null ? <Badge tone="info">{L("ใช้กับแบรนด์ที่ไม่ได้ตั้ง", "Applies where not set", "未设置品牌适用")}</Badge> : null}</p>
            {p.updated_at ? <span className="text-[11px] text-muted">{L("แก้ล่าสุด", "Updated", "更新")} {new Date(p.updated_at).toLocaleString(locale === "th" ? "th-TH" : "en-GB")}</span> : <Badge tone="warn">{L("ยังไม่บันทึก", "Not saved", "未保存")}</Badge>}
          </div>
          <div className="flex flex-wrap gap-4">
            {num(k, p, "refund_days", L("คืนเงินภายใน", "Refund within", "退款期限"), ro)}
            {num(k, p, "exchange_days", L("เปลี่ยนสินค้าภายใน", "Exchange within", "换货期限"), ro)}
            {num(k, p, "claim_days", L("เคลม/รับประกันภายใน", "Claim/warranty within", "保修期限"), ro)}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-muted">{L("เกินกำหนด:", "Over the window:", "超期：")}</span>
            {(["block", "approval"] as const).map((v) => (
              <button key={v} type="button" disabled={ro} onClick={() => upd(k, { over_window: v })} className={clsx("h-10 px-3 rounded-xl border text-[12.5px] font-medium", p.over_window === v ? "border-brand bg-brand/10 text-brand" : "border-line text-muted")}>
                {v === "block" ? L("ห้ามทำรายการ", "Block", "禁止") : L("ทำได้ ถ้ามีเหตุผล + อนุมัติ", "Allow with reason + approval", "需原因+审批")}</button>))}
          </div>
          <div className="flex flex-wrap gap-2">
            {tog(k, p, "approve_refund", L("คืนเงิน", "Refund", "退款"), ro)}{tog(k, p, "approve_exchange", L("เปลี่ยนสินค้า", "Exchange", "换货"), ro)}{tog(k, p, "approve_claim", L("เคลม", "Claim", "保修"), ro)}
          </div>
          <Input disabled={ro} value={p.note ?? ""} onChange={(e) => upd(k, { note: e.target.value })} placeholder={L("ข้อความถึงพนักงาน (แสดงบนบิลที่หน้าร้าน) เช่น สินค้าต้องครบกล่อง ไม่มีรอยใช้งาน", "Note shown to staff on the bill", "显示给店员的说明")} className="!h-11" />
          <div className="space-y-1.5">
            <p className="text-[12px] text-muted">{L("ปรับรายหมวดสินค้า (เว้นว่าง = ตามแบรนด์)", "Per-category overrides (blank = brand value)", "按类别覆盖（空=按品牌）")}</p>
            {Object.entries(p.category_overrides ?? {}).map(([cid, o]) => (
              <div key={cid} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="min-w-[140px] font-medium">{catName(cid)}</span>
                {(["refund_days", "exchange_days", "claim_days"] as const).map((f) => (
                  <Input key={f} type="number" disabled={ro} value={o[f] ?? ""} placeholder={f === "refund_days" ? L("คืนเงิน", "Refund", "退款") : f === "exchange_days" ? L("เปลี่ยน", "Exchange", "换货") : L("เคลม", "Claim", "保修")}
                    onChange={(e) => upd(k, { category_overrides: { ...p.category_overrides, [cid]: { ...o, [f]: e.target.value === "" ? undefined : Number(e.target.value) } } })} className="!h-9 !w-24 text-center tnum" />))}
                {!ro ? <button type="button" aria-label={L("ลบ", "Remove", "删除")} onClick={() => { const n = { ...p.category_overrides }; delete n[cid]; upd(k, { category_overrides: n }); }} className="h-9 w-9 grid place-items-center text-muted hover:text-danger"><Trash2 size={14} /></button> : null}
              </div>))}
            {!ro ? <select className="input !h-9 !w-auto text-[12px]" value="" onChange={(e) => e.target.value && upd(k, { category_overrides: { ...p.category_overrides, [e.target.value]: {} } })}>
              <option value="">+ {L("เพิ่มหมวด", "Add category", "添加类别")}</option>{d.categories.filter((c) => !(c.id in (p.category_overrides ?? {}))).map((c) => <option key={c.id} value={c.id}>{c.name_th}</option>)}</select> : null}
          </div>
          {!ro ? <div className="flex gap-2 justify-end">
            {p.brand_id !== null && p.id ? <Button variant="ghost" className="!h-10" disabled={!!busy} onClick={() => void save(p, true)}><Trash2 size={14} />{L("ใช้ค่าเริ่มต้นแทน", "Use default", "改用默认")}</Button> : null}
            <Button variant="primary" className="!h-10" loading={busy === k} onClick={() => void save(p)}><Save size={14} />{L("บันทึก", "Save", "保存")}</Button>
          </div> : <p className="text-[11.5px] text-muted text-right">{L("ดูอย่างเดียว — ต้องมีสิทธิ์ \"ตั้งนโยบายรับคืน\"", "Read-only — requires “Manage return policy”", "只读")}</p>}
        </Card>); })}
      {d.can_edit && unused.length ? (
        <Card className="p-4 flex flex-wrap items-center gap-2">
          <select className="input !h-11 !w-auto" value={addBrand} onChange={(e) => setAddBrand(e.target.value)}><option value="">{L("เลือกแบรนด์ที่จะตั้งนโยบายเอง…", "Pick a brand to customise…", "选择品牌…")}</option>{unused.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <Button variant="soft" className="!h-11" disabled={!addBrand} onClick={() => { const def = edit.default; setEdit((e) => ({ ...e, [addBrand]: { ...(def ? { ...def, id: undefined, updated_at: undefined } : NEW(addBrand)), brand_id: addBrand, category_overrides: {} } })); setAddBrand(""); }}><Plus size={15} />{L("เพิ่มนโยบายแบรนด์", "Add brand policy", "添加品牌政策")}</Button>
        </Card>) : null}
    </div>
  );
}
