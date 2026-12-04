"use client";
import { tx } from "@/lib/ai/studio/i18n";
// =====================================================================
// ปรับการ์ดแบบคลิกเดียว (กดที่หัวการ์ดในแดชบอร์ด AI) — ไม่ต้องพิมพ์
//   ชนิดกราฟ (เลือกจากไอคอน เฉพาะที่เข้ากับข้อมูล) · แยกตาม · แยกซ้อน · ตัวชี้วัด · ช่วงเวลา · เทียบช่วงก่อน · อันดับ · เรียง · ความกว้าง
//   + คำแนะนำอัจฉริยะตามการ์ดนั้น (แยกตามมิติที่ยังไม่ได้ดู / ดูรายสัปดาห์ / เปลี่ยนเป็นสัดส่วน) + สั่ง AI ด้วยข้อความ · ทำสำเนา · ลบ
// =====================================================================
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BarChart3, BarChartHorizontal, LineChart, AreaChart, PieChart, Table2, Grid3x3, Flame, ScatterChart, Layers, Percent, Hash, Trophy, X, Copy, Trash2, Sparkles, Send, ArrowDownWideNarrow, ArrowUpWideNarrow, Maximize2, Minimize2, GitCompareArrows, Wand2 } from "lucide-react";
import type { Dataset, StudioWidget, Viz, Bucket, Measure } from "@/lib/ai/studio/types";

type L3 = (th: string, en: string, zh: string) => string;
const VIZ: { v: Viz; icon: typeof BarChart3; th: string; need: "none" | "one" | "two" | "time" }[] = [
  { v: "kpi", icon: Hash, th: "ตัวเลข", need: "none" }, { v: "kpi_top", icon: Trophy, th: "อันดับ 1", need: "one" },
  { v: "bar", icon: BarChart3, th: "แท่ง", need: "one" }, { v: "hbar", icon: BarChartHorizontal, th: "แท่งนอน", need: "one" },
  { v: "line", icon: LineChart, th: "เส้น", need: "time" }, { v: "area", icon: AreaChart, th: "พื้นที่", need: "time" },
  { v: "donut", icon: PieChart, th: "วงกลม", need: "one" }, { v: "table", icon: Table2, th: "ตาราง", need: "one" },
  { v: "stacked_bar", icon: Layers, th: "แท่งซ้อน", need: "two" }, { v: "bar100", icon: Percent, th: "แท่ง 100%", need: "two" },
  { v: "pivot", icon: Grid3x3, th: "ตารางไขว้", need: "two" }, { v: "heatmap", icon: Flame, th: "ความร้อน", need: "two" },
  { v: "scatter", icon: ScatterChart, th: "กระจาย", need: "one" },
];
const BUCKETS: [Bucket, string][] = [["day", "วัน"], ["week", "สัปดาห์"], ["month", "เดือน"], ["quarter", "ไตรมาส"]];

export function CardEditor({ w, ds, anchor, L, onPatch, onAsk, onDuplicate, onRemove, onClose }: {
  w: StudioWidget; ds: Dataset | undefined; anchor: DOMRect; L: L3;
  onPatch: (p: Partial<StudioWidget>) => void; onAsk: (text: string) => void; onDuplicate: () => void; onRemove: () => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: anchor.left, top: anchor.bottom + 6 });
  const [text, setText] = useState("");
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const W = el.offsetWidth, H = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    let left = Math.min(anchor.left, vw - W - 12), top = anchor.bottom + 6;
    if (top + H > vh - 12) top = Math.max(12, anchor.top - H - 6);
    if (top + H > vh - 12) top = Math.max(12, vh - H - 12);
    setPos({ left: Math.max(12, left), top });
  }, [anchor]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);

  const q = w.query;
  const dims = (ds?.fields ?? []).filter((f) => f.role === "dimension" || f.role === "time");
  const meas = (ds?.fields ?? []).filter((f) => f.role === "measure");
  const g = q.groupBy ?? [];
  const isTime = g[0] ? ds?.fields.find((f) => f.key === g[0].field)?.role === "time" : false;
  const okViz = (n: (typeof VIZ)[number]["need"]) => n === "none" || (n === "one" && g.length >= 1) || (n === "two" && g.length >= 2) || (n === "time" && isTime);
  const m0 = q.measures?.[0];
  const setGroup = (i: number, field: string | null) => {
    const next = [...g];
    if (field === null) next.splice(i, 1);
    else { const isT = ds?.fields.find((f) => f.key === field)?.role === "time"; next[i] = { field, ...(isT ? { bucket: "day" as Bucket } : {}) }; }
    let viz = w.viz;
    if (next.length === 0) viz = "kpi";
    else if (next.length >= 2 && !["stacked_bar", "bar100", "pivot", "heatmap", "table"].includes(viz)) viz = "stacked_bar";
    else if (next.length === 1 && ["stacked_bar", "bar100", "pivot", "heatmap"].includes(viz)) viz = ds?.fields.find((f) => f.key === next[0].field)?.role === "time" ? "area" : "bar";
    else if (next.length === 1 && viz === "kpi") viz = "bar";
    else if (next.length === 1 && (viz === "line" || viz === "area") && ds?.fields.find((f) => f.key === next[0].field)?.role !== "time") viz = "bar";
    onPatch({ viz, query: { ...q, groupBy: next, sort: undefined }, y: undefined });
  };
  const setMeasure = (key: string) => {
    const f = meas.find((x) => x.key === key); if (!f) return;
    const m: Measure = { as: key, agg: f.unit === "days" ? "avg" : "sum", field: key, label: f.label, unit: f.unit };
    onPatch({ query: { ...q, measures: [m], derived: undefined, sort: undefined }, y: [key] });
  };
  // คำแนะนำตามการ์ดนี้
  const used = new Set(g.map((x) => x.field));
  const tips: { label: string; run: () => void }[] = [];
  for (const k of ["branch", "brand", "salesperson", "channel", "payment", "category", "segment", "status"]) {
    const f = dims.find((x) => x.key === k); if (!f || used.has(k)) continue;
    if (g.length === 0) tips.push({ label: L(`แยกตาม${f.label}`, `By ${tx(f.label)}`, `按${tx(f.label)}`), run: () => setGroup(0, k) });
    else if (g.length === 1) tips.push({ label: L(`ซ้อนด้วย${f.label}`, `Stack by ${tx(f.label)}`, `叠加${tx(f.label)}`), run: () => setGroup(1, k) });
    if (tips.length >= 3) break;
  }
  const timeF = dims.find((f) => f.role === "time");
  if (timeF && !isTime) tips.push({ label: L("ดูเป็นแนวโน้มตามเวลา", "Show as trend over time", "按时间趋势"), run: () => onPatch({ viz: "area", query: { ...q, groupBy: [{ field: timeF.key, bucket: "day" }], sort: undefined } }) });
  if (g.length === 2 && w.viz !== "bar100") tips.push({ label: L("เปลี่ยนเป็นสัดส่วน 100%", "Show as 100% share", "改为百分比"), run: () => onPatch({ viz: "bar100" }) });
  if (g.length >= 1 && w.viz !== "table") tips.push({ label: L("ดูเป็นตารางพร้อมสัดส่วน", "Table with share", "表格含占比"), run: () => onPatch({ viz: "table", query: { ...q, measures: (q.measures ?? []).map((m, i) => (i === 0 ? { ...m, share: true } : m)) } }) });

  const chip = (on: boolean) => `h-7 px-2.5 rounded-full text-[11.5px] border transition whitespace-nowrap ${on ? "bg-ink text-surface border-ink" : "border-line text-muted hover:text-ink hover:border-ink/40"}`;
  const Sec = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="space-y-1.5"><p className="text-[10.5px] font-medium uppercase tracking-wider text-muted">{t}</p>{children}</div>;

  return createPortal(
    <div className="fixed inset-0 z-[85]" onMouseDown={onClose}>
      <div ref={box} data-guide="ai-card-editor" onMouseDown={(e) => e.stopPropagation()} style={pos}
        className="fixed w-[380px] max-w-[calc(100vw-24px)] max-h-[min(640px,calc(100vh-24px))] overflow-auto rounded-2xl border border-line bg-surface shadow-pop animate-pop">
        <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur px-4 pt-3 pb-2 border-b border-line flex items-center gap-2">
          <Wand2 size={14} className="text-brand" />
          <input value={w.title} onChange={(e) => onPatch({ title: e.target.value })} className="flex-1 min-w-0 bg-transparent text-[13.5px] font-semibold outline-none" />
          <button onClick={onClose} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={14} /></button>
        </div>
        <div className="p-4 space-y-4">
          {/* คำแนะนำอัจฉริยะ */}
          {tips.length ? (
            <Sec t={L("แนะนำสำหรับการ์ดนี้", "Suggested for this card", "建议")}>
              <div data-guide="ai-card-tips" className="flex flex-wrap gap-1.5">{tips.slice(0, 5).map((t) => <button key={t.label} onClick={t.run} className="h-7 px-2.5 rounded-full text-[11.5px] bg-brand/[0.08] text-brand hover:bg-brand/15 inline-flex items-center gap-1"><Sparkles size={11} />{t.label}</button>)}</div>
            </Sec>
          ) : null}

          <Sec t={L("ชนิดกราฟ", "Chart type", "图表类型")}>
            <div data-guide="ai-card-viz" className="grid grid-cols-5 gap-1.5">
              {VIZ.map(({ v, icon: I, th, need }) => { const ok = okViz(need), on = w.viz === v; return (
                <button key={v} disabled={!ok} onClick={() => onPatch({ viz: v })} title={ok ? tx(th) : L(`${tx(th)} — ต้องมี${need === "two" ? "การแยก 2 มิติ" : need === "time" ? "มิติเวลา" : "การแยกตาม"}`, `${tx(th)} — needs ${need === "two" ? "2 group-by dimensions" : need === "time" ? "a time dimension" : "a group-by"}`, `${tx(th)} — 需要${need === "two" ? "2 个分组维度" : need === "time" ? "时间维度" : "分组"}`)}
                  className={`h-14 rounded-xl border flex flex-col items-center justify-center gap-1 text-[10px] transition disabled:opacity-25 ${on ? "border-brand bg-brand/[0.08] text-brand" : "border-line hover:border-ink/40"}`}><I size={16} />{tx(th)}</button>); })}
            </div>
          </Sec>

          <Sec t={L("แยกตาม", "Break down by", "按维度")}>
            <div data-guide="ai-card-dims" className="flex flex-wrap gap-1.5">
              <button onClick={() => setGroup(0, null)} className={chip(g.length === 0)}>{L("ไม่แยก (รวม)", "None (total)", "不拆分")}</button>
              {dims.map((f) => <button key={f.key} onClick={() => setGroup(0, f.key)} className={chip(g[0]?.field === f.key)}>{tx(f.label)}</button>)}
            </div>
            {g.length >= 1 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[11px] text-muted self-center mr-1">{L("ซ้อนด้วย", "Then by", "再按")}</span>
                <button onClick={() => g.length > 1 && setGroup(1, null)} className={chip(g.length < 2)}>{L("ไม่ซ้อน", "None", "无")}</button>
                {dims.filter((f) => f.key !== g[0].field).map((f) => <button key={f.key} onClick={() => setGroup(1, f.key)} className={chip(g[1]?.field === f.key)}>{tx(f.label)}</button>)}
              </div>
            ) : null}
            {isTime ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[11px] text-muted self-center mr-1">{L("ช่วงละ", "Per", "每")}</span>
                {BUCKETS.map(([b, l]) => <button key={b} onClick={() => onPatch({ query: { ...q, groupBy: [{ ...g[0], bucket: b }, ...g.slice(1)] } })} className={chip(g[0].bucket === b)}>{tx(l)}</button>)}
              </div>
            ) : null}
          </Sec>

          <Sec t={L("ตัวชี้วัด", "Measure", "指标")}>
            <div data-guide="ai-card-measure" className="flex flex-wrap gap-1.5">{meas.map((f) => <button key={f.key} onClick={() => setMeasure(f.key)} className={chip(m0?.field === f.key && (q.measures?.length ?? 0) === 1)}>{tx(f.label)}</button>)}</div>
            {(q.measures?.length ?? 0) > 1 || q.derived?.length ? <p className="text-[10.5px] text-muted">{L("การ์ดนี้ใช้สูตร/หลายตัวชี้วัด — กดเลือกด้านบนจะแทนด้วยตัวเดียว", "This card uses formulas — picking replaces them", "此卡片使用公式/多个指标 — 选择后将替换为单一指标")}</p> : null}
          </Sec>

          <Sec t={L("ตัวเลือก", "Options", "选项")}>
            <div data-guide="ai-card-options" className="flex flex-wrap gap-1.5">
              <button onClick={() => onPatch({ compare: !w.compare })} className={`${chip(!!w.compare)} inline-flex items-center gap-1`}><GitCompareArrows size={12} />{L("เทียบช่วงก่อน", "vs previous", "对比上期")}</button>
              {g.length ? <>
                <button onClick={() => onPatch({ query: { ...q, sort: { by: m0?.as ?? "", dir: "desc" } } })} className={`${chip(q.sort?.dir === "desc")} inline-flex items-center gap-1`}><ArrowDownWideNarrow size={12} />{L("มาก→น้อย", "High→low", "降序")}</button>
                <button onClick={() => onPatch({ query: { ...q, sort: { by: m0?.as ?? "", dir: "asc" } } })} className={`${chip(q.sort?.dir === "asc")} inline-flex items-center gap-1`}><ArrowUpWideNarrow size={12} />{L("น้อย→มาก", "Low→high", "升序")}</button>
              </> : null}
              {w.viz !== "kpi" && w.viz !== "kpi_top" ? <button onClick={() => onPatch({ span: w.span === 2 ? 1 : 2 })} className={`${chip(false)} inline-flex items-center gap-1`}>{w.span === 2 ? <Minimize2 size={12} /> : <Maximize2 size={12} />}{w.span === 2 ? L("ครึ่งจอ", "Half", "半宽") : L("เต็มจอ", "Full", "全宽")}</button> : null}
            </div>
            {g.length && !isTime ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[11px] text-muted self-center mr-1">{L("แสดง", "Show", "显示")}</span>
                {[5, 10, 15, 0].map((n) => <button key={n} onClick={() => onPatch({ query: { ...q, limit: n || undefined } })} className={chip((q.limit ?? 0) === n)}>{n ? L(`${n} อันดับ`, `Top ${n}`, `前${n}`) : L("ทั้งหมด", "All", "全部")}</button>)}
              </div>
            ) : null}
          </Sec>

          {/* สั่ง AI */}
          <div data-guide="ai-card-ai" className="rounded-xl bg-brand/[0.05] border border-brand/20 p-2.5 space-y-2">
            <p className="text-[11.5px] font-medium flex items-center gap-1.5 text-brand"><Sparkles size={12} />{L("ให้ AI ปรับการ์ดนี้", "Ask AI about this card", "让 AI 调整")}</p>
            <div className="flex flex-wrap gap-1.5">
              {[L("อธิบายการ์ดนี้ว่าบอกอะไร", "Explain this card", "解释"), L("หาสาเหตุที่ตัวเลขเปลี่ยน", "Why did it change?", "为何变化"), L("ทำให้การ์ดนี้ช่วยตัดสินใจได้ดีขึ้น", "Make it more useful", "更有用")].map((s) => (
                <button key={s} onClick={() => onAsk(s)} className="h-7 px-2.5 rounded-full text-[11px] border border-brand/25 bg-surface hover:border-brand text-ink/80">{s}</button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) onAsk(text); }} placeholder={L("เช่น ‘เพิ่มเส้นเป้าหมาย’ ‘แยกเฉพาะ Dreame’", "e.g. ‘only Dreame’", "例如")} className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-line bg-surface text-[12px]" />
              <button disabled={!text.trim()} onClick={() => onAsk(text)} className="h-8 w-8 grid place-items-center rounded-lg bg-brand text-brandInk disabled:opacity-40"><Send size={13} /></button>
            </div>
          </div>

          <div data-guide="ai-card-actions" className="flex gap-2 pt-1 border-t border-line">
            <button onClick={onDuplicate} className="flex-1 h-8 rounded-lg border border-line text-[12px] inline-flex items-center justify-center gap-1.5 hover:bg-surface2"><Copy size={12} />{L("ทำสำเนา", "Duplicate", "复制")}</button>
            <button onClick={onRemove} className="flex-1 h-8 rounded-lg border border-danger/30 text-danger text-[12px] inline-flex items-center justify-center gap-1.5 hover:bg-danger/5"><Trash2 size={12} />{L("ลบการ์ด", "Remove", "删除")}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
