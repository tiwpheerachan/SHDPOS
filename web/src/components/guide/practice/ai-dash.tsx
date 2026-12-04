"use client";
// แบบฝึก: ออกแบบแดชบอร์ด — 2 โจทย์สุ่ม · เลือกตัวชี้วัด มิติ ชนิดกราฟ ช่วงเวลา การเทียบ ตัวกรอง ให้ตอบคำถามผู้บริหารได้จริง
import { useMemo, useState } from "react";
import { BarChart3, LineChart, PieChart, Table2, Gauge } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { T3 } from "@/lib/guide/types";
import { Brief, rng, useT, type SimProps, type Task } from "./shell";

const METRICS: [string, T3][] = [["sales", ["ยอดขายสุทธิ", "Net sales", "净销售额"]], ["profit", ["กำไรขั้นต้น", "Gross profit", "毛利"]], ["bills", ["จำนวนบิล", "Bills", "单数"]], ["units", ["จำนวนชิ้น", "Units", "件数"]], ["avg", ["บิลเฉลี่ย", "Avg bill", "客单价"]], ["discount", ["ส่วนลด", "Discount", "折扣"]]];
const DIMS: [string, T3][] = [["none", ["ไม่แยก (ตัวเลขรวม)", "None (total)", "不拆分（合计）"]], ["day", ["รายวัน", "By day", "按天"]], ["hour", ["รายชั่วโมง", "By hour", "按小时"]], ["branch", ["สาขา", "Branch", "门店"]], ["brand", ["แบรนด์", "Brand", "品牌"]], ["product", ["สินค้า", "Product", "商品"]], ["staff", ["พนักงาน", "Staff", "员工"]], ["channel", ["ช่องทาง", "Channel", "渠道"]], ["payment", ["วิธีชำระ", "Payment method", "付款方式"]]];
const CHARTS: [string, T3, typeof BarChart3][] = [["kpi", ["ตัวเลขใหญ่ (KPI)", "Big number (KPI)", "大数字"], Gauge], ["bar", ["กราฟแท่ง", "Bar", "柱状图"], BarChart3], ["line", ["กราฟเส้น", "Line", "折线图"], LineChart], ["pie", ["กราฟวงกลม", "Pie", "饼图"], PieChart], ["table", ["ตาราง", "Table", "表格"], Table2]];
const PERIODS: [string, T3][] = [["today", ["วันนี้", "Today", "今天"]], ["7d", ["7 วันล่าสุด", "Last 7 days", "近7天"]], ["month", ["เดือนนี้", "This month", "本月"]], ["30d", ["30 วันล่าสุด", "Last 30 days", "近30天"]], ["quarter", ["ไตรมาสนี้", "This quarter", "本季度"]]];

type Sc = { brief: T3; metric: string[]; dim: string[]; chart: string[]; period: string[]; compare: boolean; filter: string | null; why: T3 };
const POOL: Sc[] = [
  { brief: ["\"ยอดขายเดือนนี้แต่ละสาขาเป็นยังไงบ้าง เทียบกับเดือนก่อน\"", "\"How is each branch doing this month vs last month?\"", "「本月各门店销售与上月相比如何？」"], metric: ["sales"], dim: ["branch"], chart: ["bar", "table"], period: ["month"], compare: true, filter: null, why: ["เทียบหลายสาขา = กราฟแท่ง/ตาราง · ต้องเปิดเทียบช่วงก่อน", "Comparing branches → bar/table · turn on comparison", "比较门店 → 柱状图/表格 · 开启对比"] },
  { brief: ["\"แนวโน้มยอดขาย 30 วันล่าสุดขึ้นหรือลง\"", "\"Is the sales trend over the last 30 days going up or down?\"", "「近30天销售趋势是上升还是下降？」"], metric: ["sales"], dim: ["day"], chart: ["line"], period: ["30d"], compare: false, filter: null, why: ["แนวโน้มตามเวลา = กราฟเส้นรายวัน", "Trend over time → daily line chart", "时间趋势 → 按天折线图"] },
  { brief: ["\"ลูกค้าจ่ายด้วยวิธีไหนบ้าง สัดส่วนเท่าไร (เดือนนี้)\"", "\"Which payment methods do customers use, and in what share (this month)?\"", "「本月客户的付款方式及占比？」"], metric: ["sales", "bills"], dim: ["payment"], chart: ["pie", "bar"], period: ["month"], compare: false, filter: null, why: ["สัดส่วนของทั้งหมด (ไม่กี่กลุ่ม) = กราฟวงกลม หรือแท่ง", "Share of a whole (few groups) → pie or bar", "整体占比（少量分组）→ 饼图或柱状图"] },
  { brief: ["\"วันนี้สาขาเราขายได้เท่าไรแล้ว\" (หัวหน้าเปิดดูบนมือถือ)", "\"How much has our branch sold today?\" (viewed on a phone)", "「今天本店卖了多少？」（手机查看）"], metric: ["sales"], dim: ["none"], chart: ["kpi"], period: ["today"], compare: false, filter: "branch", why: ["คำถามเดียว ตัวเลขเดียว = KPI ตัวใหญ่ + กรองเฉพาะสาขาตัวเอง", "One question, one number → big KPI, filtered to your branch", "一个问题一个数字 → 大 KPI，筛选本店"] },
  { brief: ["\"สินค้า MOVA ตัวไหนขายดีที่สุดในไตรมาสนี้ (นับชิ้น)\"", "\"Which MOVA products sell best this quarter (by units)?\"", "「本季度哪些 MOVA 商品最畅销（按件）？」"], metric: ["units"], dim: ["product"], chart: ["bar", "table"], period: ["quarter"], compare: false, filter: "brand", why: ["จัดอันดับสินค้า = แท่ง/ตาราง · ต้องกรองแบรนด์ MOVA · นับเป็นชิ้น", "Ranking products → bar/table · filter MOVA · count units", "商品排名 → 柱状/表格 · 筛选 MOVA · 按件"] },
  { brief: ["\"ช่วงไหนของวันคนซื้อเยอะ 7 วันล่าสุด จะได้จัดกะพนักงาน\"", "\"Which hours are busiest over the last 7 days, for staff scheduling?\"", "「近7天一天中哪些时段最忙，用于排班？」"], metric: ["bills"], dim: ["hour"], chart: ["bar", "line"], period: ["7d"], compare: false, filter: null, why: ["ความหนาแน่นลูกค้า = จำนวนบิล แยกรายชั่วโมง", "Customer traffic = bills by hour", "客流 = 按小时的单数"] },
];

export function AiDashSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const tx = useT();
  const items = useMemo(() => { const r = rng(seed); return [...POOL].sort(() => r() - 0.5).slice(0, 2); }, [seed]);
  const blank = { metric: "", dim: "", chart: "", period: "", compare: false, filter: "" };
  const [a, setA] = useState([{ ...blank }, { ...blank }]);
  const set = (i: number, p: Partial<typeof blank>) => setA((xs) => xs.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const submit = () => {
    const tasks: Task[] = items.flatMap((sc, i) => {
      const x = a[i]; const n = `${i + 1}`;
      return [
        { label: [`โจทย์ ${n}: ตัวชี้วัดถูก`, `Q${n}: right metric`, `题${n}：指标正确`], ok: sc.metric.includes(x.metric), hint: [`ใช้ ${sc.metric.map((m) => METRICS.find((y) => y[0] === m)![1][0]).join(" หรือ ")}`, `Use ${sc.metric.map((m) => METRICS.find((y) => y[0] === m)![1][1]).join(" or ")}`, `用 ${sc.metric.map((m) => METRICS.find((y) => y[0] === m)![1][2]).join(" 或 ")}`] },
        { label: [`โจทย์ ${n}: แยกตามมิติถูก`, `Q${n}: right breakdown`, `题${n}：维度正确`], ok: sc.dim.includes(x.dim), hint: [`แยกตาม ${DIMS.find((y) => y[0] === sc.dim[0])![1][0]}`, `By ${DIMS.find((y) => y[0] === sc.dim[0])![1][1]}`, `按 ${DIMS.find((y) => y[0] === sc.dim[0])![1][2]}`] },
        { label: [`โจทย์ ${n}: ชนิดกราฟเหมาะกับคำถาม`, `Q${n}: suitable chart`, `题${n}：图表合适`], ok: sc.chart.includes(x.chart), hint: sc.why },
        { label: [`โจทย์ ${n}: ช่วงเวลาถูก`, `Q${n}: right period`, `题${n}：时间正确`], ok: sc.period.includes(x.period), hint: [`ช่วงเวลา: ${PERIODS.find((y) => y[0] === sc.period[0])![1][0]}`, `Period: ${PERIODS.find((y) => y[0] === sc.period[0])![1][1]}`, `时间：${PERIODS.find((y) => y[0] === sc.period[0])![1][2]}`] },
        { label: [`โจทย์ ${n}: ${sc.compare ? "เปิดเทียบช่วงก่อน" : "ไม่จำเป็นต้องเทียบ"}`, `Q${n}: ${sc.compare ? "comparison on" : "no comparison needed"}`, `题${n}：${sc.compare ? "开启对比" : "无需对比"}`], ok: x.compare === sc.compare, hint: [sc.compare ? "คำถามมีคำว่า \"เทียบกับเดือนก่อน\"" : "คำถามไม่ได้ขอเทียบ การเทียบทำให้อ่านยากขึ้นเปล่า ๆ", sc.compare ? "The question asks \"vs last month\"" : "No comparison was asked — it just adds clutter", sc.compare ? "问题要求「与上月对比」" : "未要求对比，只会增加干扰"] },
        { label: [`โจทย์ ${n}: ตัวกรองถูก`, `Q${n}: right filter`, `题${n}：筛选正确`], ok: (sc.filter ?? "") === x.filter, hint: sc.filter === "branch" ? ["กรองเฉพาะสาขาของตัวเอง", "Filter to your own branch", "筛选本店"] : sc.filter === "brand" ? ["กรองเฉพาะแบรนด์ MOVA", "Filter to MOVA", "筛选 MOVA"] : ["คำถามดูทั้งหมด ไม่ต้องกรอง", "No filter — the question is company-wide", "无需筛选"] },
      ] as Task[];
    });
    onFinish(tasks);
  };
  const sel = "w-full h-10 rounded-xl border border-line bg-bg px-2.5 text-[13px]";
  return (
    <div className="max-w-[920px] mx-auto space-y-3">
      <Brief title={["โจทย์: ผู้บริหารถามคำถาม — ออกแบบการ์ดแดชบอร์ดที่ตอบได้ทันที", "Scenario: an exec asks — design the dashboard card that answers it", "情景：管理者提问 — 设计能直接回答的卡片"]} lines={[["เลือกให้ครบ: ตัวชี้วัด · แยกตาม · ชนิดกราฟ · ช่วงเวลา · เทียบ · ตัวกรอง", "Pick: metric · breakdown · chart · period · comparison · filter", "选择：指标 · 维度 · 图表 · 时间 · 对比 · 筛选"], ["หลักจำ: เทียบหลายกลุ่ม = แท่ง · แนวโน้ม = เส้น · สัดส่วน = วงกลม · ตัวเลขเดียว = KPI", "Rule of thumb: compare groups = bar · trend = line · share = pie · one number = KPI", "口诀：比较=柱状 · 趋势=折线 · 占比=饼图 · 单值=KPI"]]} />
      {items.map((sc, i) => (
        <div key={i} className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
          <p className="text-[13.5px] font-semibold">{L(`โจทย์ ${i + 1}`, `Question ${i + 1}`, `问题 ${i + 1}`)}: <span className="font-normal">{tx(sc.brief)}</span></p>
          <div className="grid gap-2 sm:grid-cols-3">
            <select value={a[i].metric} onChange={(e) => set(i, { metric: e.target.value })} className={sel}><option value="">{L("ตัวชี้วัด…", "Metric…", "指标…")}</option>{METRICS.map(([k, t]) => <option key={k} value={k}>{tx(t)}</option>)}</select>
            <select value={a[i].dim} onChange={(e) => set(i, { dim: e.target.value })} className={sel}><option value="">{L("แยกตาม…", "Breakdown…", "维度…")}</option>{DIMS.map(([k, t]) => <option key={k} value={k}>{tx(t)}</option>)}</select>
            <select value={a[i].period} onChange={(e) => set(i, { period: e.target.value })} className={sel}><option value="">{L("ช่วงเวลา…", "Period…", "时间…")}</option>{PERIODS.map(([k, t]) => <option key={k} value={k}>{tx(t)}</option>)}</select>
          </div>
          <div className="flex flex-wrap gap-1.5">{CHARTS.map(([k, t, I]) => <button key={k} onClick={() => set(i, { chart: k })} className={`h-9 px-3 rounded-xl border text-[12.5px] inline-flex items-center gap-1.5 ${a[i].chart === k ? "border-brand bg-brand/[0.07] font-semibold" : "border-line"}`}><I size={14} />{tx(t)}</button>)}</div>
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <label className="flex items-center gap-2"><input type="checkbox" checked={a[i].compare} onChange={(e) => set(i, { compare: e.target.checked })} />{L("เทียบกับช่วงก่อน", "Compare with previous period", "与上期对比")}</label>
            <select value={a[i].filter} onChange={(e) => set(i, { filter: e.target.value })} className="h-9 rounded-xl border border-line bg-bg px-2.5 text-[12.5px]"><option value="">{L("ไม่กรอง", "No filter", "不筛选")}</option><option value="branch">{L("เฉพาะสาขาของฉัน", "My branch only", "仅本店")}</option><option value="brand">{L("เฉพาะแบรนด์ MOVA", "MOVA only", "仅 MOVA")}</option></select>
          </div>
        </div>))}
      <button onClick={submit} disabled={a.some((x) => !x.metric || !x.dim || !x.chart || !x.period)} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold disabled:opacity-40">{L("สร้างแดชบอร์ด & ส่งงาน", "Build dashboard & submit", "生成仪表板并提交")}</button>
    </div>
  );
}
