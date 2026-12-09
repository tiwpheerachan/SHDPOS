"use client";
// =====================================================================
// สร้างชีตจากแม่แบบ (หน้า /admin/sheets) — เฉพาะแม่แบบที่ผู้ใช้มีสิทธิ์ (รายการจากเซิร์ฟเวอร์)
//   ① เลือกแม่แบบ: คำอธิบาย · ตัวอย่างคอลัมน์ · ระบบที่เกี่ยวข้อง · นำไปใช้ได้ / ตรวจทานเท่านั้น
//   ② ข้อมูลตั้งต้น: ว่าง · ค่าปัจจุบัน (ราคา/ต้นทุน) · จากรอบนับ · จากแคมเปญ · ตามตัวกรองสินค้า  → เซิร์ฟเวอร์เติมให้ (ตรวจสิทธิ์/แบรนด์)
// =====================================================================
import { useEffect, useState } from "react";
import { ArrowLeft, Info, LayoutTemplate, Loader2, Lock, Upload } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal, Select } from "@/components/ui";
import { TEMPLATES, type SheetTemplate } from "@/lib/sheets/templates";
import { createFromTemplate } from "@/lib/sheets/template-client";

type Sources = { runs?: { id: string; plan_name: string; branch_name: string; run_date: string; phase: string; count_no: string | null; lines: number | null; startable?: boolean; kind_allowed?: "qty" | "sn" | "choose"; blind?: boolean }[]; campaigns?: { id: string; name: string; code: string | null; starts_at: string | null; ends_at: string | null; active: boolean }[]; brands?: { id: string; name: string }[]; plans?: { code: string; name: string; version: number; status: string; brand_id: string | null }[] };

export function TemplatePicker({ allowed, onClose, onCreated }: { allowed: string[] | null; onClose: () => void; onCreated: (id: string) => void }) {
  const { L, locale } = useI18n();
  const list = TEMPLATES.filter((t) => (allowed ?? []).includes(t.id));
  const [t, setT] = useState<SheetTemplate | null>(null);
  const [src, setSrc] = useState<Sources | null>(null), [srcErr, setSrcErr] = useState("");
  const [mode, setMode] = useState("blank"), [scope, setScope] = useState<"stocked" | "all">("stocked");
  const [runId, setRunId] = useState(""), [campId, setCampId] = useState(""), [brand, setBrand] = useState(""), [status, setStatus] = useState<"all" | "active" | "inactive">("inactive"), [q, setQ] = useState("");
  const [planCode, setPlanCode] = useState("");
  const [title, setTitle] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [startRun, setStartRun] = useState(false), [kind, setKind] = useState<"" | "qty" | "sn">("");
  const run = src?.runs?.find((r) => r.id === runId);

  useEffect(() => {
    if (!t) return;
    setSrc(null); setSrcErr(""); setErr("");
    setMode(t.prefill === "current" ? "current" : t.prefill === "filter" ? "filter" : "blank");
    let alive = true;
    void fetch(`/api/admin/sheets?kind=template_sources&template=${t.id}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); if (alive) setSrc(j); })
      .catch((e) => { if (alive) { setSrcErr(e instanceof Error ? e.message : String(e)); setSrc({}); } });
    return () => { alive = false; };
  }, [t]);

  const prefill = (): Record<string, unknown> => {
    if (mode === "current" && t?.id === "commission") return { mode, code: planCode || undefined, brand_id: brand || undefined };
    if (mode === "current") return { mode, scope, brand_id: brand || undefined };
    if (mode === "count_run") return { mode, run_id: runId, ...(run?.startable ? { start: startRun, kind: kind || undefined } : {}) };
    if (mode === "campaign") return { mode, campaign_id: campId };
    if (mode === "filter") return { mode, brand_id: brand || undefined, status, q: q.trim() || undefined };
    return { mode: "blank" };
  };
  const ready = !!t && (mode !== "count_run" || (!!runId && (!run?.startable || (startRun && (run.kind_allowed !== "choose" || !!kind))))) && (mode !== "campaign" || !!campId);
  async function create() {
    if (!t) return;
    setBusy(true); setErr("");
    try { const r = await createFromTemplate(t.id, prefill(), { title: title.trim() || undefined, source: "/admin/sheets", lang: locale as "th", navigate: () => undefined }); onCreated(r.id); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); setBusy(false); }
  }

  const Badge = ({ x }: { x: SheetTemplate }) => x.apply
    ? <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-ok/10 text-ok text-[10.5px] font-medium"><Upload size={10} />{L("นำไปใช้กับระบบได้", "Can apply to system", "可应用到系统")}</span>
    : <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-warn/15 text-warn text-[10.5px] font-medium"><Info size={10} />{L("ตรวจทานเท่านั้น", "Review only", "仅核对")}</span>;
  const opt = (v: string, label: string, sub?: string, disabled?: boolean) => (
    <label className={`flex items-start gap-2 rounded-xl border p-2.5 cursor-pointer ${mode === v ? "border-brand bg-brand/5" : "border-line hover:bg-surface2"} ${disabled ? "opacity-50 pointer-events-none" : ""}`}>
      <input type="radio" name="tpl-prefill" className="mt-0.5" checked={mode === v} onChange={() => setMode(v)} disabled={disabled} />
      <span className="min-w-0"><span className="block text-[12.5px] font-medium">{label}</span>{sub ? <span className="block text-[11.5px] text-muted">{sub}</span> : null}</span>
    </label>);
  const brandSel = (
    <Select value={brand} onChange={(e) => setBrand(e.target.value)} className="!h-9">
      <option value="">{L("ทุกแบรนด์ที่ฉันเห็น", "All brands I can see", "我可见的所有品牌")}</option>
      {(src?.brands ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
    </Select>);

  return (
    <Modal open onClose={busy ? () => undefined : onClose} size="xl"
      title={<span className="inline-flex items-center gap-2"><LayoutTemplate size={16} />{t ? L(t.th, t.en, t.zh) : L("สร้างจากแม่แบบ", "New from template", "从模板创建")}</span>}
      footer={<div className="flex w-full items-center justify-between gap-2">
        {t ? <Button variant="ghost" onClick={() => setT(null)} disabled={busy}><ArrowLeft size={14} />{L("เลือกแม่แบบอื่น", "Other templates", "其他模板")}</Button> : <span className="text-[11.5px] text-muted">{L("แสดงเฉพาะแม่แบบที่คุณมีสิทธิ์ · * ต้องกรอก · ขอบประ = ไม่บังคับ · เทา = ระบบเติมให้", "Only templates you may use · * required · dashed = optional · grey = system-filled", "仅显示有权限的模板 · * 必填 · 虚线=可选 · 灰色=系统填充")}</span>}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>{L("ยกเลิก", "Cancel", "取消")}</Button>
          {t ? <Button data-guide="sheet-template-create" variant="primary" loading={busy} disabled={!ready} onClick={() => void create()}>{L("สร้างชีต", "Create sheet", "创建工作表")}</Button> : null}
        </div></div>}>
      {!t ? (
        <div data-guide="sheet-template-list" className="grid gap-2 sm:grid-cols-2">
          {allowed == null ? <p className="sm:col-span-2 py-6 text-center text-muted"><Loader2 size={16} className="inline animate-spin" /></p> : null}
          {allowed != null && !list.length ? <p className="sm:col-span-2 rounded-xl border border-line p-4 text-[12.5px] text-muted inline-flex items-center gap-2"><Lock size={14} />{L("คุณยังไม่มีสิทธิ์ใช้แม่แบบใด — ขอสิทธิ์ของระบบนั้น ๆ (เช่น ตั้งราคา, นำเข้าต้นทุน, ตารางนับ, แคมเปญ)", "You don't have permission for any template yet — ask for the related permission (pricing, cost import, count plans, campaigns)", "您暂无任何模板权限")}</p> : null}
          {list.map((x) => (
            <button key={x.id} data-guide={`sheet-template-${x.id}`} onClick={() => setT(x)} className="text-left rounded-xl border border-line p-3 hover:bg-surface2 hover:border-brand/50 transition-colors space-y-1.5">
              <span className="flex items-center gap-2 font-semibold text-[13.5px]"><LayoutTemplate size={15} className="text-brand shrink-0" />{L(x.th, x.en, x.zh)}<span className="ml-auto"><Badge x={x} /></span></span>
              <span className="block text-[12px] text-muted">{L(x.desc.th, x.desc.en, x.desc.zh)}</span>
              <span className="flex flex-wrap gap-1">{x.columns.map((c) => <span key={c.key} title={[c.hint ? L(c.hint.th, c.hint.en, c.hint.zh) : "", c.sys ? `→ ${c.sys}` : ""].filter(Boolean).join("\n")} className={`h-5 px-1.5 rounded text-[10.5px] inline-flex items-center ${c.info ? "bg-surface2 text-muted" : c.required ? "bg-brand/15 text-brand font-semibold" : "border border-dashed border-brand/40 text-brand"}`}>{L(c.th, c.en, c.zh)}{c.required ? " *" : ""}</span>)}</span>
              <span className="block text-[11px] text-muted">{L("อัปเดต/เกี่ยวข้องกับ", "Updates / relates to", "关联系统")}: <b className="font-medium text-ink">{L(x.system.th, x.system.en, x.system.zh)}</b></span>
            </button>))}
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-[12px]"><Badge x={t} /><span className="text-muted">{L(t.desc.th, t.desc.en, t.desc.zh)}</span></div>
          <details data-guide="sheet-template-mapping" className="rounded-xl border border-line">
            <summary className="cursor-pointer px-3 py-2 text-[12.5px] font-medium">{L("คอลัมน์นี้ไปที่ไหนในระบบ (ดูการเชื่อม)", "Where each column goes in the system", "各列对应的系统字段")}</summary>
            <table className="w-full text-[11.5px]"><tbody className="divide-y divide-line/60">{t.columns.map((c) => (
              <tr key={c.key}><td className="px-3 py-1 whitespace-nowrap font-medium">{L(c.th, c.en, c.zh)}{c.required ? <span className="text-danger"> *</span> : c.info ? <span className="text-muted"> · {L("ระบบเติม", "system-filled", "系统填充")}</span> : <span className="text-muted"> · {L("ไม่บังคับ", "optional", "可选")}</span>}</td>
                <td className="px-3 py-1 font-mono text-[10.5px] text-muted" translate="no">{c.sys}</td>
                <td className="px-3 py-1 text-muted">{c.opts ? c.opts.map((o) => L(o.th, o.en, o.zh)).join(" · ") : c.hint ? L(c.hint.th, c.hint.en, c.hint.zh) : ""}</td></tr>))}</tbody></table>
          </details>
          {!t.apply ? <p className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-[12.5px] inline-flex items-start gap-2 w-full"><Info size={14} className="mt-0.5 shrink-0 text-warn" />{L("ตรวจทานเท่านั้น ยังไม่นำเข้าระบบอัตโนมัติ — ใช้ตรวจ/แชร์/ดาวน์โหลด แล้วทำรายการจริงในหน้าของระบบนั้น", "Review only — not imported automatically. Use it to check/share/download, then act in that system's own page", "仅供核对，暂不自动导入 — 用于检查/共享/下载，实际操作请在对应页面完成")}</p> : null}
          <div data-guide="sheet-template-prefill" className="space-y-2">
            <p className="text-[12.5px] font-semibold">{L("ข้อมูลตั้งต้น", "Starting data", "初始数据")}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {opt("blank", L("ชีตว่าง (หัวตารางแม่แบบ)", "Blank (template header only)", "空白（仅模板表头）"))}
              {t.prefill === "current" && t.id === "commission" ? opt("current", L("แผนค่าคอมปัจจุบันในระบบ", "Current commission plans", "当前佣金计划"), L("แก้แล้วนำไปใช้ = แผนรุ่นใหม่ (รุ่นเดิมเก็บไว้ ย้อนได้)", "Edit, then apply = new plan version (old kept, revertible)", "修改后应用 = 新版本"), src != null && !src.plans?.length) : null}
              {t.prefill === "current" && t.id !== "commission" ? opt("current", t.id === "cost" ? L("ต้นทุนปัจจุบันในระบบ", "Current costs", "当前成本") : L("ราคาปัจจุบันในระบบ", "Current prices", "当前价格"), L("เฉพาะสินค้า/แบรนด์ที่คุณมีสิทธิ์เห็น · แก้คอลัมน์ใหม่แล้วนำไปใช้", "Only products/brands you may see · edit the new column, then apply", "仅限您可见的商品/品牌")) : null}
              {t.prefill === "count_run" ? opt("count_run", L("จากรอบนับสต๊อก", "From a stock count run", "来自盘点轮次"), L("45 วันล่าสุด ในสาขาที่คุณดูแล · กรอกผลนับในชีตแล้วนำไปใช้ได้ · นับแบบปิดยอดจะซ่อนยอดระบบ", "Last 45 days in your branches · fill counts in the sheet and apply · blind counts hide system qty", "近45天 · 在表格填写后应用 · 盲盘隐藏系统数量"), src != null && !src.runs?.length) : null}
              {t.prefill === "campaign" ? opt("campaign", L("จากแคมเปญ", "From a campaign", "来自活动"), L("SKU ร่วมรายการ + ของแถม + ช่วงวันที่", "Eligible SKUs + gifts + dates", "参与 SKU + 赠品 + 日期"), src != null && !src.campaigns?.length) : null}
              {t.prefill === "filter" ? opt("filter", L("ตามตัวกรองสินค้า", "From a product filter", "按商品筛选"), L("แบรนด์ · สถานะเปิดขาย · ค้นหา", "Brand · on-sale status · search", "品牌 · 状态 · 搜索")) : null}
            </div>
            {src == null ? <p className="text-[12px] text-muted inline-flex items-center gap-1.5"><Loader2 size={12} className="animate-spin" />{L("กำลังโหลดตัวเลือก…", "Loading options…", "加载选项…")}</p> : null}
            {srcErr ? <p className="text-[12px] text-danger">{srcErr}</p> : null}
            {mode === "current" && t.id === "commission" ? <div className="grid gap-2 sm:grid-cols-2">
              <Select value={planCode} onChange={(e) => setPlanCode(e.target.value)} className="!h-9"><option value="">{L("ทุกแผน (ตามแบรนด์)", "All plans (by brand)", "全部计划")}</option>{(src?.plans ?? []).map((p) => <option key={p.code} value={p.code}>{p.code} · {p.name} (v{p.version})</option>)}</Select>
              {brandSel}</div> : null}
            {mode === "current" && t.id !== "commission" ? <div className="grid gap-2 sm:grid-cols-2">
              <Select value={scope} onChange={(e) => setScope(e.target.value as "stocked" | "all")} className="!h-9"><option value="stocked">{L("สินค้าที่มีสต๊อก/เปิดขาย", "Stocked / on-sale products", "有库存/在售")}</option><option value="all">{L("สินค้าทั้งหมด", "All products", "全部商品")}</option></Select>
              {brandSel}</div> : null}
            {mode === "count_run" ? <div className="space-y-2">
              <Select value={runId} onChange={(e) => { setRunId(e.target.value); setStartRun(false); setKind(""); }} className="!h-9">
              <option value="">{L("— เลือกรอบนับ —", "— choose a count run —", "— 选择盘点轮次 —")}</option>
              {(src?.runs ?? []).map((r) => <option key={r.id} value={r.id}>{r.run_date} · {r.branch_name} · {r.plan_name}{r.count_no ? ` · ${r.count_no}` : ""}{r.lines != null ? ` (${r.lines})` : ""}{r.startable ? ` · ${L("ยังไม่เริ่ม", "not started", "未开始")}` : ""}</option>)}</Select>
              {run?.startable ? <div data-guide="sheet-template-start-run" className="rounded-xl border border-brand/30 bg-brand/5 p-2.5 space-y-1.5 text-[12.5px]">
                <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={startRun} onChange={(e) => setStartRun(e.target.checked)} />
                  <span><b>{L("เริ่มรอบนับ (รับงาน) แล้วเปิดเป็นชีต", "Start the count (claim it) and open as a sheet", "开始盘点（认领）并打开为表格")}</b><span className="block text-[11.5px] text-muted">{L("ผู้รับผิดชอบรอบ = คุณ · ระบบกำหนดรายการสินค้าตามตารางนับ · ต้องมีสิทธิ์นับสาขานี้", "You become the run's owner · items come from the count plan · needs count permission for this branch", "您成为负责人 · 商品按盘点计划生成")}{run.blind ? ` · ${L("นับแบบปิดยอด", "blind count", "盲盘")}` : ""}</span></span></label>
                {run.kind_allowed === "choose" ? <div className="flex flex-wrap gap-3 pl-6">
                  {([["qty", L("นับแบบกล่อง (จำนวน)", "Box count (qty)", "按数量")], ["sn", L("นับแบบ SN", "SN count", "按序列号")]] as const).map(([v, lab]) => <label key={v} className="inline-flex items-center gap-1.5"><input type="radio" name="tpl-kind" checked={kind === v} onChange={() => setKind(v)} disabled={!startRun} />{lab}</label>)}
                </div> : null}
              </div> : null}
            </div> : null}
            {mode === "campaign" ? <Select value={campId} onChange={(e) => setCampId(e.target.value)} className="!h-9">
              <option value="">{L("— เลือกแคมเปญ —", "— choose a campaign —", "— 选择活动 —")}</option>
              {(src?.campaigns ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ""}{c.active ? "" : ` · ${L("ปิดอยู่", "inactive", "未启用")}`}</option>)}</Select> : null}
            {mode === "filter" ? <div className="grid gap-2 sm:grid-cols-3">
              {brandSel}
              <Select value={status} onChange={(e) => setStatus(e.target.value as "all")} className="!h-9"><option value="inactive">{L("ยังไม่เปิดขาย", "Not on sale", "未上架")}</option><option value="active">{L("เปิดขายแล้ว", "On sale", "已上架")}</option><option value="all">{L("ทุกสถานะ", "Any status", "全部状态")}</option></Select>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ", "Search SKU / name", "搜索 SKU / 名称")} className="input !h-9" /></div> : null}
          </div>
          <label className="block"><span className="text-[12px] text-muted">{L("ชื่อไฟล์ (เว้นว่าง = ตั้งให้อัตโนมัติ)", "File name (blank = automatic)", "文件名（留空自动）")}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className="input w-full !h-9" /></label>
          {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
        </div>)}
    </Modal>
  );
}
