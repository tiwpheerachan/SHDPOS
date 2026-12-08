"use client";
// =====================================================================
// เจาะข้อมูลลูกค้าหลายชั้น (หน้าลูกค้า: ภาพรวม + วิเคราะห์ CRM)
//   กดตัวเลข/แท่ง/ช่องไหนก็ได้ → หน้าต่างนี้: สรุปกลุ่ม + ข้อสังเกตอัตโนมัติ + แยกตามมิติถัดไป (กดต่อได้เรื่อย ๆ)
//   + รายชื่อลูกค้าจริง (เปิดโปรไฟล์/โทร) + Excel + สร้างงานติดตามทั้งกลุ่ม · ย้อนกลับได้ทุกชั้นจากแถบเส้นทาง
//   ข้อมูล: /api/admin/customers?drill=1 → pos_crm_drill (0111)
// =====================================================================
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2, ChevronRight, FileDown, ListPlus, Check, Phone, ArrowLeft } from "lucide-react";
import { formatCompact, formatInt } from "@/lib/money";
import { tr } from "@/lib/i18n/tr";
import { downloadExcel } from "@/lib/export";
import { useToast } from "@/components/toast-host";
import { CountUp, useArmed, EASE } from "@/components/admin/motion";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type L3 = (th: string, en: string, zh: string) => string;
export type DrillDim = "seg4" | "rfm" | "rec_band" | "spend_band" | "bills_band" | "cohort" | "corp" | "source" | "brand" | "branch" | "month" | "staff";
export type DrillFilter = Partial<Record<DrillDim | "new_days" | "active_days" | "returning_days" | "at_risk" | "repeat" | "gap_band", string | string[]>>;
export type DrillStart = { title: string; f: DrillFilter; by?: DrillDim; task?: string };
type Step = { f: DrillFilter; by: DrillDim; label: string };
type Group = { k: string | null; label: string; n: number; spend: number; bills: number };
type Person = { id: string; name: string; phone: string | null; spend: number; bills: number; rec: number; seg4: string; rfm: string; first_d: string };
type Res = { all: number; n: number; spend: number; bills: number; repeat: number; corp: number; avg_rec: number | null; active90: number; groups: Group[]; people: Person[] };

const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mLabel = (m: string) => {
  if (!/^\d{4}-\d{2}$/.test(m)) return m;
  const mi = +m.slice(5) - 1, y = +m.slice(0, 4);
  return tr(`${TH_M[mi]} ${String(y + 543).slice(2)}`, `${EN_M[mi]} ${String(y).slice(2)}`, `${y}年${mi + 1}月`);
};
const DIM_ORDER: DrillDim[] = ["rfm", "seg4", "brand", "branch", "rec_band", "spend_band", "bills_band", "staff", "month", "cohort", "corp", "source"];

export function dimName(L: L3, d: DrillDim) {
  return ({
    seg4: L("กลุ่มลูกค้า", "Segment", "分组"), rfm: L("กลุ่ม RFM", "RFM group", "RFM"), rec_band: L("ซื้อล่าสุด", "Last purchase", "最近购买"),
    spend_band: L("ระดับยอดสะสม", "Spend band", "消费段"), bills_band: L("จำนวนบิล", "Bills", "单数"), cohort: L("เดือนที่ซื้อครั้งแรก", "First-purchase month", "首购月"),
    corp: L("บุคคล/นิติบุคคล", "Individual/corporate", "个人/企业"), source: L("แหล่งข้อมูล", "Source", "来源"), brand: L("แบรนด์", "Brand", "品牌"),
    branch: L("สาขา", "Branch", "门店"), month: L("เดือนที่ซื้อ", "Purchase month", "购买月"), staff: L("พนักงานขาย", "Salesperson", "销售员"),
  } as Record<DrillDim, string>)[d];
}
export function valueLabel(L: L3, d: DrillDim, k: string | null, fallback = "—") {
  if (k === null) return fallback;
  const M: Partial<Record<DrillDim, Record<string, string>>> = {
    seg4: { new: L("ลูกค้าใหม่", "New", "新客户"), returning: L("ซื้อซ้ำ", "Returning", "回头客"), vip: "VIP", lost: L("หายไป", "Lost", "流失") },
    rfm: { champions: L("ลูกค้าชั้นดี", "Champions", "优质客户"), new_recent: L("ลูกค้าใหม่ล่าสุด", "New recent", "新近客户"), need_care: L("ต้องดูแล", "Needs care", "需关怀"),
      big_once: L("ซื้อครั้งเดียวยอดสูง", "Big one-time", "单次大额"), dormant: L("กำลังห่างหาย", "Drifting", "渐流失"), cant_lose: L("ห้ามเสีย", "Can't lose", "不能失去"), lost: L("หายไปแล้ว", "Lost", "已流失") },
    rec_band: { 0: L("≤ 30 วัน", "≤30d", "≤30天"), 1: L("31–90 วัน", "31–90d", "31–90天"), 2: L("91–180 วัน", "91–180d", "91–180天"), 3: L("181–365 วัน", "181–365d", "181–365天"), 4: L("เกิน 1 ปี", ">1y", ">1年") },
    spend_band: { 0: "< ฿1k", 1: "฿1k–5k", 2: "฿5k–20k", 3: "฿20k–50k", 4: "฿50k+" },
    bills_band: { "1": L("1 บิล", "1 bill", "1单"), "2": L("2 บิล", "2 bills", "2单"), "3-4": L("3–4 บิล", "3–4 bills", "3–4单"), "5+": L("5 บิลขึ้นไป", "5+ bills", "5单以上") },
    corp: { true: L("นิติบุคคล", "Corporate", "企业"), false: L("บุคคล", "Individual", "个人") },
    source: { lark: L("Lark (ระบบเดิม)", "Lark (legacy)", "Lark"), pos: "POS" },
  };
  if (d === "cohort" || d === "month") return mLabel(k);
  return M[d]?.[k] ?? k;
}
/** ที่มาของข้อมูล: หลังบ้าน (/api/admin/customers) หรือหน้าแชร์สาธารณะ (/api/share/page?token=) */
export type CustSrc = (part: "overview" | "crm" | "drill", q: Record<string, string>) => string;
export const adminSrc = (brandId?: string | null, branchId?: string | null): CustSrc => (part, q) => {
  const p = new URLSearchParams({ [part]: "1", ...q }); if (brandId) p.set("brand_id", brandId); if (branchId) p.set("branch_id", branchId);
  return `/api/admin/customers?${p}`;
};
const nextDim = (f: DrillFilter, cur?: DrillDim): DrillDim => DIM_ORDER.find((d) => d !== cur && f[d] === undefined) ?? "month";

export function CustomerDrill({ L, start, brandId, branchId, onClose, onOpen, src, publicView }: {
  L: L3; start: DrillStart; brandId?: string | null; branchId?: string | null; onClose: () => void; onOpen?: (id: string) => void; src?: CustSrc; publicView?: boolean;
}) {
  const toast = useToast();
  const [steps, setSteps] = useState<Step[]>([{ f: start.f, by: start.by ?? nextDim(start.f), label: start.title }]);
  const cur = steps[steps.length - 1];
  const [d, setD] = useState<Res | null>(null), [err, setErr] = useState(""), [tab, setTab] = useState<"groups" | "people">("groups");
  const [taskOpen, setTaskOpen] = useState(false), [taskTitle, setTaskTitle] = useState(start.task ?? L(`ติดตาม: ${start.title}`, `Follow up: ${start.title}`, `跟进: ${start.title}`));
  const [taskDue, setTaskDue] = useState(() => new Date(Date.now() + 7 * 3600_000 + 7 * 86400_000).toISOString().slice(0, 10)), [busy, setBusy] = useState(false);

  const qs = (f: DrillFilter, by: DrillDim, limit = 200) => (src ?? adminSrc(brandId, branchId))("drill", { by, f: JSON.stringify(f), limit: String(limit) });
  useEffect(() => {
    let alive = true; setD(null); setErr("");
    void fetch(qs(cur.f, cur.by)).then(async (r) => { const j = await r.json(); if (!alive) return; if (r.ok) setD(j); else setErr(j.error ?? L("โหลดไม่สำเร็จ", "Failed to load", "加载失败")); })
      .catch(() => alive && setErr(L("โหลดไม่สำเร็จ", "Failed to load", "加载失败")));
    return () => { alive = false; };
  }, [cur, brandId, branchId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);

  const push = (g: Group) => {
    if (g.k === null) return;
    const f: DrillFilter = { ...cur.f };
    if (cur.by === "brand" || cur.by === "branch") f[cur.by] = [...((f[cur.by] as string[] | undefined) ?? []), g.k];
    else f[cur.by] = g.k;
    setSteps((s) => [...s, { f, by: nextDim(f, cur.by), label: `${dimName(L, cur.by)}: ${groupLabel(g)}` }]);
    setTab("groups");
  };
  const setBy = (by: DrillDim) => setSteps((s) => [...s.slice(0, -1), { ...cur, by }]);
  const groupLabel = (g: Group) => (cur.by === "brand" || cur.by === "branch" || cur.by === "staff" ? g.label : valueLabel(L, cur.by, g.k, g.label));

  const notes = useMemo(() => {
    if (!d || !d.n) return [] as string[];
    const out: string[] = [];
    const avg = d.spend / d.n;
    out.push(L(`${formatInt(d.n)} คน = ${((d.n / Math.max(1, d.all)) * 100).toFixed(1)}% ของลูกค้าที่ซื้อแล้วทั้งหมด`, `${formatInt(d.n)} people = ${((d.n / Math.max(1, d.all)) * 100).toFixed(1)}% of all buyers`, `${formatInt(d.n)} 人 = 全部已购客户的 ${((d.n / Math.max(1, d.all)) * 100).toFixed(1)}%`));
    const top = [...d.groups].sort((a, b) => b.n - a.n)[0];
    if (top && d.groups.length > 1) out.push(L(`${dimName(L, cur.by)}ที่มีลูกค้ามากสุด: ${groupLabel(top)} (${formatInt(top.n)} คน · ${((top.n / d.n) * 100).toFixed(0)}%)`, `Largest ${dimName(L, cur.by)}: ${groupLabel(top)} (${top.n})`, `客户最多的${dimName(L, cur.by)}：${groupLabel(top)}（${formatInt(top.n)} 人 · ${((top.n / d.n) * 100).toFixed(0)}%）`));
    out.push(L(`ซื้อซ้ำ ${((d.repeat / d.n) * 100).toFixed(0)}% · ซื้อใน 90 วัน ${((d.active90 / d.n) * 100).toFixed(0)}% · ห่างจากครั้งล่าสุดเฉลี่ย ${d.avg_rec ?? "—"} วัน`, `Repeat ${((d.repeat / d.n) * 100).toFixed(0)}% · active 90d ${((d.active90 / d.n) * 100).toFixed(0)}% · avg ${d.avg_rec}d since last`, `回购 ${((d.repeat / d.n) * 100).toFixed(0)}% · 90 天内购买 ${((d.active90 / d.n) * 100).toFixed(0)}% · 距上次购买平均 ${d.avg_rec ?? "—"} 天`));
    if (d.corp) out.push(L(`นิติบุคคล ${formatInt(d.corp)} ราย (${((d.corp / d.n) * 100).toFixed(0)}%)`, `${d.corp} corporate`, `企业客户 ${formatInt(d.corp)} 家（${((d.corp / d.n) * 100).toFixed(0)}%）`));
    out.push(L(`ยอดสะสมเฉลี่ย ฿${formatInt(Math.round(avg))}/คน`, `Avg ฿${formatInt(Math.round(avg))}/person`, `平均累计消费 ฿${formatInt(Math.round(avg))}/人`));
    return out;
  }, [d, cur.by]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportXls = () => {
    if (!d) return;
    if (tab === "groups") downloadExcel(`customers-${cur.by}.xls`, [{ key: "label", label: dimName(L, cur.by) }, { key: "n", label: L("ลูกค้า", "Customers", "客户") }, { key: "spend", label: L("ยอด", "Spend", "金额") }, { key: "bills", label: L("บิล", "Bills", "单") }], d.groups.map((g) => ({ ...g, label: groupLabel(g) })), cur.label);
    else downloadExcel("customers.xls", [{ key: "name", label: L("ชื่อ", "Name", "姓名") }, { key: "phone", label: L("เบอร์", "Phone", "电话") }, { key: "spend", label: L("ยอดสะสม", "Spend", "累计") }, { key: "bills", label: L("บิล", "Bills", "单") }, { key: "rec", label: L("ซื้อล่าสุด (วันก่อน)", "Days since last", "距今天数") }, { key: "first_d", label: L("ซื้อครั้งแรก", "First purchase", "首购") }], d.people, cur.label);
  };
  const createTasks = async () => {
    setBusy(true);
    try {
      const all = await (await fetch(qs(cur.f, cur.by, 5000))).json() as Res;
      const r = await fetch("/api/admin/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bulk", customer_ids: all.people.map((p) => p.id), title: taskTitle.trim(), due_date: taskDue, note: steps.map((s) => s.label).join(" › ") }) });
      const j = await r.json();
      if (r.ok) { toast.push({ tone: "ok", title: L(`สร้างงานติดตาม ${j.created} งาน`, `Created ${j.created} tasks`, `已建 ${j.created} 个任务`), body: j.skipped ? L(`ข้าม ${j.skipped} คนที่มีงานนี้อยู่แล้ว`, `Skipped ${j.skipped}`, `跳过 ${j.skipped} 位已有此任务的客户`) : undefined }); setTaskOpen(false); }
      else toast.push({ tone: "danger", title: j.error ?? "error" });
    } finally { setBusy(false); }
  };

  const filterDims = new Set(Object.keys(cur.f));
  const dims = DIM_ORDER.filter((x) => !filterDims.has(x) || x === "brand" || x === "branch");
  const gMax = Math.max(1, ...(d?.groups ?? []).map((g) => g.n));

  return createPortal(
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/25" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="drawer-in w-full max-w-[780px] h-full bg-bg border-l border-line shadow-pop flex flex-col">
        {/* หัว + เส้นทาง */}
        <div className="px-5 pt-4 pb-3 border-b border-line bg-surface">
          <div className="flex items-center gap-2">
            {steps.length > 1 ? <button onClick={() => setSteps((s) => s.slice(0, -1))} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted" title={L("ย้อนกลับ", "Back", "返回")}><ArrowLeft size={16} /></button> : null}
            <p className="flex-1 text-[15px] font-semibold truncate">{cur.label}</p>
            <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
          </div>
          {steps.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1 mt-1.5 text-[11.5px]">
              {steps.map((s, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  {i ? <ChevronRight size={11} className="text-muted" /> : null}
                  <button onClick={() => setSteps((st) => st.slice(0, i + 1))} disabled={i === steps.length - 1} className={i === steps.length - 1 ? "font-medium" : "text-muted hover:text-ink underline-offset-2 hover:underline"}>{s.label}</button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {err ? <p className="text-sm text-danger">{err}</p> : !d ? (
            <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-2xl bg-surface2/60 animate-pulse" />)}</div>
          ) : (
            <>
              {/* สรุปกลุ่ม */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-2xl overflow-hidden border border-line/70 bg-line/60">
                {[
                  { l: L("ลูกค้า", "Customers", "客户"), v: <CountUp value={d.n} /> },
                  { l: L("ยอดสะสม", "Spend", "累计"), v: <CountUp value={d.spend} format={(n) => `฿${formatCompact(n)}`} /> },
                  { l: L("เฉลี่ย/คน", "Avg/person", "人均"), v: <CountUp value={d.n ? d.spend / d.n : 0} format={(n) => `฿${formatInt(Math.round(n))}`} /> },
                  { l: L("ซื้อซ้ำ", "Repeat", "复购"), v: <CountUp value={d.n ? (d.repeat / d.n) * 100 : 0} format={(n) => `${n.toFixed(0)}%`} /> },
                ].map((x) => <div key={x.l} className="bg-surface p-3.5"><p className="text-[11px] text-muted">{x.l}</p><p className="text-xl font-semibold tnum mt-1">{x.v}</p></div>)}
              </div>
              {notes.length ? <ul className="rounded-2xl bg-surface border border-line/70 px-4 py-3 space-y-1 text-[12.5px]">{notes.map((n) => <li key={n} className="flex gap-2"><span className="text-muted">•</span>{n}</li>)}</ul> : null}

              {/* แท็บ + เครื่องมือ */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-surface2 p-0.5 text-[12.5px]">
                  {([["groups", L("แยกย่อย", "Breakdown", "细分")], ...(publicView ? [] : [["people", L(`รายชื่อ (${formatInt(d.n)})`, `People (${d.n})`, `名单 (${d.n})`)]] as const)] as const).map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} className={`h-8 px-3 rounded-[10px] transition ${tab === k ? "bg-surface shadow-sm font-medium" : "text-muted"}`}>{l}</button>
                  ))}
                </div>
                <span className="flex-1" />
                <button onClick={exportXls} className="h-8 px-3 rounded-lg border border-line bg-surface text-[12.5px] inline-flex items-center gap-1.5"><FileDown size={13} />Excel</button>
                <OpenInSheetButton size="xs" from={exportXls} disabled={!d || (tab === "groups" ? !d.groups.length : !d.people.length)} />
                {publicView ? null : <button onClick={() => setTaskOpen((v) => !v)} disabled={!d.n} className="h-8 px-3 rounded-lg bg-ink text-surface text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-40"><ListPlus size={13} />{L("สร้างงานติดตาม", "Create follow-ups", "建跟进")}</button>}
              </div>
              {taskOpen ? (
                <div className="rounded-2xl border border-line bg-surface p-3 flex flex-wrap items-end gap-2">
                  <label className="flex-1 min-w-[220px] text-[11px] text-muted">{L("ชื่องาน", "Title", "任务名")}<input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} className="mt-1 w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-sm text-ink" /></label>
                  <label className="text-[11px] text-muted">{L("กำหนด", "Due", "到期")}<input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} className="mt-1 block h-9 px-2 rounded-lg border border-line bg-surface text-sm text-ink" /></label>
                  <button onClick={() => void createTasks()} disabled={busy || !taskTitle.trim()} className="h-9 px-3 rounded-lg bg-brand text-brandInk text-sm inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}{L(`ยืนยัน ${formatInt(Math.min(d.n, 5000))} คน`, `Confirm ${Math.min(d.n, 5000)}`, "确认")}</button>
                  {d.n > 5000 ? <p className="w-full text-[11px] text-muted">{L("สร้างให้ 5,000 คนที่ยอดสูงสุด", "Top 5,000 by spend", "为消费最高的 5,000 位创建")}</p> : null}
                </div>
              ) : null}

              {tab === "groups" ? (
                <section className="rounded-2xl bg-surface border border-line/70 p-4">
                  <div className="flex flex-wrap items-center gap-1.5 mb-3">
                    <span className="text-[11.5px] text-muted mr-1">{L("แยกตาม", "Break down by", "按")}</span>
                    {dims.map((x) => (
                      <button key={x} onClick={() => setBy(x)} className={`h-7 px-2.5 rounded-full text-[11.5px] border transition ${cur.by === x ? "bg-ink text-surface border-ink" : "border-line text-muted hover:text-ink"}`}>{dimName(L, x)}</button>
                    ))}
                  </div>
                  {d.groups.length ? (
                    <ul className="space-y-0.5">
                      {d.groups.map((g, i) => <GroupRow key={`${g.k}-${i}`} label={groupLabel(g)} g={g} max={gMax} total={d.n} i={i} L={L} onClick={g.k !== null ? () => push(g) : undefined} />)}
                    </ul>
                  ) : <p className="text-xs text-muted py-6 text-center">{L("ไม่มีข้อมูล", "No data", "无数据")}</p>}
                  {cur.by === "brand" || cur.by === "branch" || cur.by === "month" || cur.by === "staff" ? <p className="text-[11px] text-muted mt-3">{L("ลูกค้า 1 คนอาจซื้อหลายแบรนด์/สาขา/เดือน — ยอดในแถวคือยอดบิลที่ซื้อในแถวนั้น", "A customer may appear in several rows; spend = bills in that row", "一位客户可能出现在多行（多品牌/门店/月份）— 行内金额 = 该行内的单据金额")}</p> : null}
                </section>
              ) : (
                <section className="rounded-2xl bg-surface border border-line/70 overflow-hidden">
                  <div className="overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-surface2 text-muted"><tr><th className="text-left font-medium px-4 py-2">{L("ลูกค้า", "Customer", "客户")}</th><th className="text-left font-medium px-2">{L("กลุ่ม", "Group", "分组")}</th><th className="text-right font-medium px-2">{L("ยอดสะสม", "Spend", "累计")}</th><th className="text-right font-medium px-2">{L("บิล", "Bills", "单")}</th><th className="text-right font-medium px-2">{L("ล่าสุด", "Last", "最近")}</th><th /></tr></thead>
                      <tbody>{d.people.map((p) => (
                        <tr key={p.id} className="border-t border-line/60 hover:bg-surface2/60 cursor-pointer" onClick={() => onOpen?.(p.id)}>
                          <td className="px-4 py-2"><p className="font-medium truncate max-w-[240px]">{p.name}</p><p className="text-[10.5px] text-muted">{p.phone ?? "—"}</p></td>
                          <td className="px-2 text-muted whitespace-nowrap">{valueLabel(L, "rfm", p.rfm)}</td>
                          <td className="px-2 text-right tnum">฿{formatInt(p.spend)}</td><td className="px-2 text-right tnum">{p.bills}</td>
                          <td className="px-2 text-right tnum whitespace-nowrap">{L(`${p.rec} วัน`, `${p.rec}d`, `${p.rec}天`)}</td>
                          <td className="pr-3" onClick={(e) => e.stopPropagation()}>{p.phone ? <a href={`tel:${p.phone}`} className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-ink"><Phone size={12} /></a> : null}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                  {d.n > d.people.length ? <p className="text-[11px] text-muted px-4 py-2 border-t border-line/60">{L(`แสดง ${formatInt(d.people.length)} คนยอดสูงสุด จาก ${formatInt(d.n)} — ดาวน์โหลด Excel หรือสร้างงานติดตามได้ทั้งกลุ่ม`, `Top ${d.people.length} of ${d.n}`, `显示消费最高的 ${formatInt(d.people.length)} 位，共 ${formatInt(d.n)} 位 — 可下载 Excel 或为整组创建跟进`)}</p> : null}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function GroupRow({ label, g, max, total, i, L, onClick }: { label: string; g: Group; max: number; total: number; i: number; L: L3; onClick?: () => void }) {
  const on = useArmed(i * 40);
  return (
    <li>
      <button onClick={onClick} disabled={!onClick} className="group w-full grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface2/70 disabled:hover:bg-transparent transition-colors">
        <span className="text-[12.5px] truncate">{label}</span>
        <span className="h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full bg-brand/75" style={{ width: on ? `${(g.n / max) * 100}%` : 0, transition: `width .8s ${EASE}` }} /></span>
        <span className="flex items-center gap-2 text-[12px] tnum whitespace-nowrap">
          <b>{formatInt(g.n)}</b><span className="text-muted text-[10.5px] w-9 text-right">{((g.n / Math.max(1, total)) * 100).toFixed(0)}%</span>
          <span className="text-muted text-[11px] w-16 text-right">฿{formatCompact(g.spend)}</span>
          <ChevronRight size={13} className={`text-muted transition-transform ${onClick ? "group-hover:translate-x-0.5" : "opacity-0"}`} />
        </span>
      </button>
      <span className="sr-only">{L("กดเพื่อเจาะต่อ", "Click to drill", "点击深入")}</span>
    </li>
  );
}
