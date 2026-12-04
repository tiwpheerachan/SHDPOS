"use client";
// แบบฝึก: ตั้งคำถามให้ AI — 3 โจทย์สุ่ม · ตรวจว่าคำถามมี ตัวชี้วัด · ช่วงเวลา · มิติ (แยกตาม) · ตัวกรองที่โจทย์ระบุ · การเทียบ/จัดอันดับเมื่อจำเป็น
//   หลังส่ง: เห็นคำถามตัวอย่างที่ดี เพื่อเทียบและนำไปใช้ถามจริงในหน้า AI
import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { T3 } from "@/lib/guide/types";
import { Brief, rng, useT, type SimProps, type Task } from "./shell";

type Crit = { label: T3; re: RegExp; hint: T3 };
const METRIC: Crit = { label: ["ระบุตัวชี้วัด (เช่น ยอดขาย กำไร จำนวนบิล ชิ้น)", "Names a metric (sales, profit, bills, units)", "指明指标（销售额、利润、单数、件数）"], re: /ยอด|รายได้|กำไร|บิล|ชิ้น|จำนวน|ส่วนลด|ลูกค้า|ขายได้|มูลค่า|sales|revenue|profit|bill|unit|order|discount|销售|利润|单|件/i, hint: ["บอกให้ชัดว่าอยากรู้ \"อะไร\" เช่น ยอดขายสุทธิ หรือ จำนวนชิ้น", "Say exactly what to measure, e.g. net sales or units", "说明要看什么，如净销售额或件数"] };
const TIME: Crit = { label: ["ระบุช่วงเวลา", "States a time period", "说明时间范围"], re: /วันนี้|เมื่อวาน|สัปดาห์|อาทิตย์|เดือน|ปี|ไตรมาส|\d+\s*วัน|ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย|ต\.ค|พ\.ย|ธ\.ค|ล่าสุด|ที่ผ่านมา|today|yesterday|week|month|quarter|year|last \d+|今天|本周|本月|季度|年/i, hint: ["ไม่บอกช่วงเวลา AI ต้องเดา — ใส่ เช่น \"เดือนนี้\" \"7 วันล่าสุด\" \"ไตรมาสที่แล้ว\"", "Without a period the AI guesses — add \"this month\", \"last 7 days\"…", "不给时间 AI 只能猜 — 加「本月」「近7天」等"] };
const COMPARE: Crit = { label: ["มีการเทียบ (กับช่วงก่อน/ปีก่อน/กันเอง)", "Includes a comparison", "包含对比"], re: /เทียบ|เปรียบ|กับ.*(ก่อน|ที่แล้ว)|vs|โต|เพิ่มขึ้น|ลดลง|เปลี่ยนแปลง|growth|compare|versus|change|对比|比较|增长/i, hint: ["โจทย์ถามเรื่อง \"ดีขึ้นหรือแย่ลง\" ต้องสั่งให้เทียบกับช่วงก่อนด้วย", "\"Better or worse?\" needs a comparison with a previous period", "问「变好或变差」需与上期对比"] };
const RANK: Crit = { label: ["ขอให้จัดอันดับ/เรียง (สูงสุด–ต่ำสุด)", "Asks for a ranking", "要求排名"], re: /อันดับ|สูงสุด|มากสุด|มากที่สุด|ต่ำสุด|น้อยสุด|ขายดี|ท็อป|top|best|worst|rank|highest|lowest|排名|最高|最低|畅销/i, hint: ["โจทย์อยากรู้ว่า \"ตัวไหนดีสุด/แย่สุด\" ใส่คำว่า \"10 อันดับ\" \"สูงสุด\" ช่วยให้ได้ตารางที่ใช้ได้ทันที", "Ask for \"top 10\" / \"highest\" to get a usable ranking", "加「前10」「最高」得到可用排名"] };
const dim = (re: RegExp, th: string, en: string, zh: string): Crit => ({ label: [`แยกตาม${th}`, `Broken down by ${en}`, `按${zh}拆分`], re, hint: [`โจทย์ต้องการดูราย${th} ใส่คำว่า "แยกตาม${th}" หรือ "ราย${th}"`, `Add "by ${en}" to break it down`, `加「按${zh}」拆分`] });
const filt = (re: RegExp, th: string, en: string, zh: string): Crit => ({ label: [`กรองเฉพาะ ${th}`, `Filtered to ${en}`, `筛选 ${zh}`], re, hint: [`โจทย์สนใจเฉพาะ ${th} — ใส่ชื่อนี้ในคำถาม ไม่อย่างนั้นได้ข้อมูลทั้งบริษัท`, `Include "${en}" or you'll get company-wide data`, `须写明 ${zh}，否则是全公司数据`] });

type Sc = { brief: T3; crits: Crit[]; good: T3 };
const POOL: Sc[] = [
  { brief: ["ผู้จัดการเขตอยากรู้ว่าเดือนนี้ สาขาไหนขายได้มากที่สุด", "The area manager wants to know which branch sold the most this month", "区域经理想知道本月哪个门店卖得最多"], crits: [METRIC, TIME, dim(/สาขา|branch|门店/i, "สาขา", "branch", "门店"), RANK], good: ["ยอดขายสุทธิเดือนนี้ แยกตามสาขา เรียงจากมากไปน้อย 10 อันดับ", "Net sales this month by branch, top 10 highest first", "本月按门店的净销售额，前10名从高到低"] },
  { brief: ["เจ้าของอยากรู้ว่ายอดขายแบรนด์ MOVA 7 วันล่าสุด ดีขึ้นหรือแย่ลงจาก 7 วันก่อนหน้า", "The owner wants to know if MOVA sales in the last 7 days improved vs the 7 days before", "老板想知道 MOVA 近7天销售较前7天变好还是变差"], crits: [METRIC, TIME, filt(/mova/i, "แบรนด์ MOVA", "MOVA", "MOVA"), COMPARE], good: ["ยอดขายแบรนด์ MOVA 7 วันล่าสุด เทียบกับ 7 วันก่อนหน้า เพิ่มขึ้นหรือลดลงกี่ %", "MOVA sales in the last 7 days vs the previous 7 days — % change", "MOVA 近7天销售额与前7天对比，变化百分比"] },
  { brief: ["หัวหน้าสาขาอยากรู้ว่าเมื่อวานช่วงชั่วโมงไหนลูกค้าเยอะ จะได้จัดคนให้พอ", "A branch lead wants to know which hours were busiest yesterday to plan staffing", "店长想知道昨天哪个时段客人最多以安排人手"], crits: [METRIC, TIME, dim(/ชั่วโมง|เวลา|ช่วงเวลา|hour|time|小时|时段/i, "ชั่วโมง", "hour", "小时")], good: ["จำนวนบิลเมื่อวาน แยกตามชั่วโมง", "Number of bills yesterday by hour", "昨天按小时的单数"] },
  { brief: ["ฝ่ายการตลาดอยากรู้ 10 สินค้าขายดีที่สุดของไตรมาสที่แล้ว (นับเป็นชิ้น)", "Marketing wants last quarter's top 10 products by units", "市场部想知道上季度按件数的前10畅销商品"], crits: [METRIC, TIME, dim(/สินค้า|sku|รุ่น|product|商品/i, "สินค้า", "product", "商品"), RANK], good: ["10 สินค้าขายดีที่สุดไตรมาสที่แล้ว นับเป็นจำนวนชิ้น", "Top 10 products last quarter by units sold", "上季度按件数前10畅销商品"] },
  { brief: ["ผู้บริหารอยากรู้ว่าเดือนนี้ช่องทางไหน (หน้าร้าน/ออนไลน์) ทำกำไรมากกว่า เทียบกับเดือนก่อน", "Execs want to know which channel made more profit this month vs last month", "管理层想知道本月哪个渠道利润更高并与上月对比"], crits: [METRIC, TIME, dim(/ช่องทาง|หน้าร้าน|ออนไลน์|channel|渠道/i, "ช่องทาง", "channel", "渠道"), COMPARE], good: ["กำไรขั้นต้นเดือนนี้ แยกตามช่องทางขาย เทียบกับเดือนก่อน", "Gross profit this month by sales channel vs last month", "本月按渠道的毛利与上月对比"] },
  { brief: ["หัวหน้าสาขารังสิตอยากรู้ว่าพนักงานคนไหนขายได้มากที่สุดในสัปดาห์นี้", "The Rangsit branch lead wants to know which staff sold the most this week", "Rangsit 店长想知道本周谁卖得最多"], crits: [METRIC, TIME, filt(/รังสิต|rangsit/i, "สาขารังสิต", "Rangsit branch", "Rangsit 门店"), dim(/พนักงาน|คนขาย|staff|salesperson|员工|销售员/i, "พนักงาน", "staff", "员工"), RANK], good: ["ยอดขายสัปดาห์นี้ของสาขารังสิต แยกตามพนักงานขาย เรียงจากมากไปน้อย", "This week's sales at Rangsit by salesperson, highest first", "本周 Rangsit 门店按销售员的销售额，从高到低"] },
  { brief: ["บัญชีอยากรู้ว่าเดือนที่แล้วให้ส่วนลดรวมเท่าไร แยกตามแบรนด์", "Accounting wants total discounts given last month by brand", "财务想知道上月按品牌的折扣总额"], crits: [{ ...METRIC, re: /ส่วนลด|discount|折扣/i, label: ["ระบุตัวชี้วัดคือ \"ส่วนลด\"", "The metric is \"discount\"", "指标为「折扣」"], hint: ["โจทย์ถามเรื่องส่วนลด ไม่ใช่ยอดขาย", "The question is about discounts, not sales", "问的是折扣不是销售额"] }, TIME, dim(/แบรนด์|ยี่ห้อ|brand|品牌/i, "แบรนด์", "brand", "品牌")], good: ["ส่วนลดรวมเดือนที่แล้ว แยกตามแบรนด์", "Total discounts last month by brand", "上月按品牌的折扣总额"] },
];

export function AiPromptSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const tx = useT();
  const items = useMemo(() => { const r = rng(seed); return [...POOL].sort(() => r() - 0.5).slice(0, 3); }, [seed]);
  const [ans, setAns] = useState<string[]>(["", "", ""]);
  const submit = () => {
    const tasks: Task[] = items.flatMap((sc, i) => [
      { label: [`โจทย์ ${i + 1}: คำถามชัดเจน ไม่สั้นเกินไป`, `Q${i + 1}: clear, not too short`, `题 ${i + 1}：清晰不过短`], ok: ans[i].trim().length >= 12, hint: ["คำถามสั้นเกินไป AI ตีความได้หลายแบบ", "Too short — the AI could read it many ways", "过短 AI 会有多种理解"] } as Task,
      ...sc.crits.map((c): Task => ({ label: [`โจทย์ ${i + 1}: ${c.label[0]}`, `Q${i + 1}: ${c.label[1]}`, `题 ${i + 1}：${c.label[2]}`], ok: c.re.test(ans[i]), hint: [`${c.hint[0]} · ตัวอย่างที่ดี: "${sc.good[0]}"`, `${c.hint[1]} · Good example: "${sc.good[1]}"`, `${c.hint[2]} · 好例子：「${sc.good[2]}」`] })),
    ]);
    onFinish(tasks);
  };
  return (
    <div className="max-w-[860px] mx-auto space-y-3">
      <Brief title={["หลักตั้งคำถามให้ AI ได้คำตอบที่ใช้ได้ทันที", "How to ask AI for an answer you can use right away", "向 AI 提出可直接使用的问题"]} lines={[
        ["ตัวชี้วัด — อยากรู้อะไร (ยอดขาย กำไร จำนวนบิล ชิ้น ส่วนลด)", "Metric — what to measure (sales, profit, bills, units, discount)", "指标 — 看什么（销售额、利润、单数、件数、折扣）"],
        ["ช่วงเวลา — วันนี้ / 7 วันล่าสุด / เดือนนี้ / ไตรมาสที่แล้ว", "Period — today / last 7 days / this month / last quarter", "时间 — 今天/近7天/本月/上季度"],
        ["แยกตาม — สาขา แบรนด์ สินค้า พนักงาน ช่องทาง ชั่วโมง", "Breakdown — branch, brand, product, staff, channel, hour", "拆分 — 门店、品牌、商品、员工、渠道、小时"],
        ["ตัวกรอง + การเทียบ/จัดอันดับ — เมื่อโจทย์ต้องการ", "Filter + comparison/ranking — when the question needs it", "筛选与对比/排名 — 按需"],
      ]} />
      {items.map((sc, i) => (
        <div key={i} className="rounded-2xl border border-line bg-surface p-3.5">
          <p className="text-[13px] font-semibold"><Sparkles size={14} className="inline text-brand mr-1" />{L(`โจทย์ ${i + 1}`, `Scenario ${i + 1}`, `情景 ${i + 1}`)}: <span className="font-normal">{tx(sc.brief)}</span></p>
          <textarea value={ans[i]} onChange={(e) => setAns((a) => a.map((x, k) => (k === i ? e.target.value : x)))} rows={2} placeholder={L("พิมพ์คำถามที่จะถาม AI…", "Type the question you'd ask the AI…", "输入你会问 AI 的问题…")} className="mt-2 w-full rounded-xl border border-line bg-bg px-3 py-2 text-[13.5px]" />
        </div>))}
      <button onClick={submit} disabled={ans.some((a) => !a.trim())} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold disabled:opacity-40">{L("ส่งคำถามให้ตรวจ", "Submit for checking", "提交检查")}</button>
    </div>
  );
}
