"use client";
// ตัวอย่างหน้าจอ (ข้อมูลสมมติ) สำหรับคู่มือ "รู้จักแท็บ" — แต่ละเมนู/แท็บหน้าตาเป็นอย่างไรเมื่อมีข้อมูลจริง
//   ชิ้นส่วนพื้นฐานอยู่ใน ./kit.tsx · ชิ้นส่วนเฉพาะไฟล์นี้: TabBar · Kpis · Grid · Bars
import type { ComponentType, ReactNode } from "react";
import type { T3 } from "@/lib/guide/types";
import { Frame, Pill, Btn, Row, Steps, useTx } from "./kit";

type Cell = string | T3 | ReactNode;
const isT3 = (x: unknown): x is T3 => Array.isArray(x) && x.length === 3 && x.every((s) => typeof s === "string");

/** แถบแท็บจำลอง (on = แท็บที่เลือก) */
function TabBar({ items, on }: { items: T3[]; on: number }) {
  const tx = useTx();
  return (
    <div className="flex flex-wrap gap-0.5 rounded-xl border border-line bg-surface2/70 p-0.5 w-fit max-w-full">
      {items.map((t, i) => <span key={i} className={`h-6 px-2 rounded-lg text-[10.5px] inline-flex items-center whitespace-nowrap ${i === on ? "bg-brand text-white font-semibold ring-2 ring-brand/40" : "text-muted"}`}>{tx(t)}</span>)}
    </div>);
}
/** การ์ดตัวเลข */
function Kpis({ items }: { items: [T3, string, ("ok" | "warn" | "danger" | "brand")?][] }) {
  const tx = useTx();
  const c = { ok: "text-ok", warn: "text-warn", danger: "text-danger", brand: "text-brand" };
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(items.length, 4)}, minmax(0, 1fr))` }}>
      {items.map(([l, v, tone], i) => <div key={i} className="rounded-lg border border-line bg-surface px-2 py-1"><p className="text-[9.5px] text-muted truncate">{tx(l)}</p><p className={`text-[13px] font-bold tabular-nums ${tone ? c[tone] : ""}`}>{v}</p></div>)}
    </div>);
}
/** ตารางเล็ก (hl = แถวที่ไฮไลต์) */
function Grid({ head, rows, hl }: { head: (T3 | string)[]; rows: Cell[][]; hl?: number }) {
  const tx = useTx();
  const show = (c: Cell) => (isT3(c) ? tx(c) : c);
  return (
    <div className="rounded-lg border border-line overflow-hidden">
      <table className="w-full text-[10.5px]">
        <thead className="bg-surface2/80"><tr>{head.map((h, i) => <th key={i} className="text-left font-semibold px-1.5 py-1 whitespace-nowrap">{typeof h === "string" ? h : tx(h)}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className={`border-t border-line ${i === hl ? "bg-brand/[0.07]" : "bg-surface"}`}>{r.map((c, j) => <td key={j} className="px-1.5 py-1 whitespace-nowrap">{show(c)}</td>)}</tr>)}</tbody>
      </table>
    </div>);
}
/** แท่งสัดส่วนแนวนอน */
function Bars({ items }: { items: [T3 | string, number, string][] }) {
  const tx = useTx();
  return (
    <div className="space-y-1">{items.map(([l, pct, v], i) => (
      <div key={i} className="flex items-center gap-1.5"><span className="w-20 truncate text-[10.5px]">{isT3(l) ? tx(l) : l}</span><span className="flex-1 h-2 rounded-full bg-surface2 overflow-hidden"><i className="block h-full bg-brand/70 rounded-full" style={{ width: `${pct}%` }} /></span><span className="w-14 text-right tabular-nums text-[10.5px]">{v}</span></div>))}
    </div>);
}
function Note({ children }: { children: T3 }) { const tx = useTx(); return <p className="text-[10.5px] text-muted">{tx(children)}</p>; }
function X({ t }: { t: T3 }) { const tx = useTx(); return <>{tx(t)}</>; }

// ── ข้อความที่ใช้ซ้ำ ──
const W = {
  branch: ["สาขา", "Branch", "门店"] as T3, product: ["สินค้า", "Product", "商品"] as T3, sales: ["ยอดขาย", "Sales", "销售额"] as T3,
  bills: ["บิล", "Bills", "单数"] as T3, status: ["สถานะ", "Status", "状态"] as T3, qty: ["จำนวน", "Qty", "数量"] as T3, date: ["วันที่", "Date", "日期"] as T3,
  time: ["เวลา", "Time", "时间"] as T3, name: ["ชื่อ", "Name", "姓名"] as T3, brand: ["แบรนด์", "Brand", "品牌"] as T3, by: ["ผู้ทำ", "By", "操作人"] as T3,
};

// ═════════ เมนูหลังบ้าน ═════════
const SECTIONS: [T3, T3[]][] = [
  [["ภาพรวม", "Overview", "概览"], [["แดชบอร์ด", "Dashboard", "仪表板"], ["งานของฉัน", "My work", "我的任务"], ["การเรียนรู้ & สอบ", "Learning & quizzes", "学习与测验"], ["ผู้ช่วย AI", "AI assistant", "AI 助手"], ["การเงิน ▸ 3", "Finance ▸ 3", "财务 ▸ 3"]]],
  [["การขาย", "Sales", "销售"], [["ยอดขาย ▸ 2", "Sales ▸ 2", "销售 ▸ 2"], ["แคมเปญ & ส่วนลด ▸ 3", "Campaigns & discounts ▸ 3", "活动与折扣 ▸ 3"], ["ลูกค้า & แต้ม ▸ 2", "Customers & loyalty ▸ 2", "客户与积分 ▸ 2"], ["ผังสาขา", "Branch map", "门店地图"]]],
  [["ปฏิบัติการ", "Operations", "运营"], [["สต๊อก ▸ 3", "Stock ▸ 3", "库存 ▸ 3"], ["โอนย้าย", "Transfers", "调拨"], ["สินค้าและราคา", "Products & pricing", "商品与价格"], ["บิลรอปิด", "Pending bills", "待结账"]]],
  [["เอกสาร", "Documents", "文档"], [["ศูนย์เอกสาร", "Document Center", "文档中心"]]],
  [["ควบคุม", "Control", "管控"], [["เชื่อมระบบ ▸ 4", "Integrations ▸ 4", "系统对接 ▸ 4"], ["คำขออนุมัติ", "Approvals", "审批"], ["ผู้ใช้ & ประวัติ ▸ 4", "Users & logs ▸ 4", "用户与日志 ▸ 4"]]],
];
function MenuDemo({ sec }: { sec: number }) {
  const tx = useTx();
  return (
    <Frame title={<X t={["เมนูหลัก", "Main menu", "主菜单"]} />}>
      {SECTIONS.map(([h, items], i) => (
        <div key={i} className={i === sec ? "" : "opacity-40"}>
          <p className="text-[9.5px] uppercase tracking-wide text-muted font-semibold">{tx(h)}</p>
          <div className="flex flex-wrap gap-1 mt-0.5">{items.map((t, j) => <span key={j} className={`px-1.5 py-0.5 rounded-md text-[10.5px] ${i === sec ? "bg-brand/10 text-brand font-medium" : "bg-surface2"}`}>{tx(t)}</span>)}</div>
        </div>))}
      <Note>{["▸ ตัวเลข = เมนูกลุ่มที่มีหน้าย่อย (เปิดแล้วมีแถบแท็บด้านบน)", "▸ number = a group with sub-pages (opens with a tab bar on top)", "▸ 数字 = 含子页面的菜单组（打开后顶部有标签栏）"]}</Note>
    </Frame>);
}
const HubBar = () => (
  <Frame title={<X t={["สต๊อก", "Stock", "库存"]} />}>
    <TabBar items={[["สต๊อก", "Stock", "库存"], ["ความเคลื่อนไหวสต๊อก", "Stock Movement", "库存变动"], ["ตามรอย SN", "Serial tracking", "序列追踪"]]} on={0} />
    <Note>{["กดเมนูกลุ่มอีกครั้ง ระบบพากลับหน้าย่อยที่เปิดล่าสุด", "Opening the group again returns you to the sub-page you used last", "再次打开该组会回到上次使用的子页面"]}</Note>
  </Frame>);

// ═════════ ยอดขาย ═════════
const SALES_TABS: T3[] = [["รายการบิล", "Bills", "账单"], ["ภาพรวม", "Overview", "总览"], ["รายสาขา", "Branches", "门店"], ["แบรนด์", "Brands", "品牌"], ["รายสินค้า", "Products", "商品"], ["ผลงานพนักงาน", "Staff performance", "员工业绩"]];
const SalesBills = () => (
  <Frame title={<TabBar items={SALES_TABS} on={0} />}>
    <Grid head={[["เลขบิล", "Bill no.", "单号"], W.time, W.branch, ["ยอดสุทธิ", "Net", "净额"], ["แหล่ง", "Source", "来源"]]} hl={0} rows={[
      ["S01-0412", "10:42", "CTW", "12,990", <Pill key="p" tone="brand">POS</Pill>], ["S01-0411", "10:15", "CTW", "1,290", <Pill key="p" tone="brand">POS</Pill>], ["L-88213", "09:58", "MBK", "4,590", <Pill key="l" tone="sky">Lark</Pill>]]} />
    <Note>{["กดทั้งแถว = เปิดที่มาของบิล · หัวคอลัมน์กรอง/เรียงแบบ Excel", "Click a row = bill trace · column headers filter/sort like Excel", "点击整行 = 单据溯源 · 列头可像 Excel 一样筛选/排序"]}</Note>
  </Frame>);
const SalesOverview = () => (
  <Frame title={<TabBar items={SALES_TABS} on={1} />}>
    <Kpis items={[[W.sales, "฿1.24M", "brand"], [W.bills, "386"], [["ต่อบิล", "Per bill", "客单价"], "฿3,212"], [["เทียบช่วงก่อน", "vs prev.", "环比"], "+8.4%", "ok"]]} />
    <Bars items={[[["เงินสด", "Cash", "现金"], 38, "38%"], [["บัตร/EDC", "Card/EDC", "刷卡"], 41, "41%"], [["โอน/QR", "Transfer/QR", "转账/QR"], 21, "21%"]]} />
  </Frame>);
const SalesBranch = () => (
  <Frame title={<TabBar items={SALES_TABS} on={2} />}>
    <Grid head={[W.branch, W.sales, W.bills, ["ส่วนลด", "Discount", "折扣"], ["ยกเลิก", "Voids", "作废"]]} hl={0} rows={[["CTW", "฿412,300", "121", "฿8,400", "1"], ["MBK", "฿298,750", "97", "฿5,120", "0"], ["ICS", "฿201,040", "66", "฿3,300", "2"]]} />
    <Note>{["กดชื่อสาขา = กลับไปแท็บภาพรวมโดยกรองเฉพาะสาขานั้น", "Click a branch = Overview filtered to that branch", "点击门店 = 以该门店筛选回到总览"]}</Note>
  </Frame>);
const SalesBrand = () => (
  <Frame title={<TabBar items={SALES_TABS} on={3} />}>
    <Bars items={[["70mai", 46, "฿571K"], ["Dreame", 31, "฿384K"], ["Xiaomi", 15, "฿186K"], [["อื่น ๆ", "Others", "其他"], 8, "฿99K"]]} />
    <Note>{["แบรนด์นับจากสินค้าที่ขาย (สาขาที่ขายหลายแบรนด์ก็แยกได้)", "Brands come from the products sold (works for multi-brand branches)", "品牌按所售商品统计（多品牌门店也能区分）"]}</Note>
  </Frame>);
const SalesProduct = () => (
  <Frame title={<TabBar items={SALES_TABS} on={4} />}>
    <Grid head={[["#", "#", "#"], W.product, ["ชิ้น", "Units", "件数"], W.sales, ["ราคาเฉลี่ย", "Avg price", "均价"]]} hl={0} rows={[["1", "Dash Cam A810", "64", "฿415,360", "฿6,490"], ["2", "Robot L10s", "21", "฿251,790", "฿11,990"], ["3", "Tire inflator", "88", "฿113,520", "฿1,290"]]} />
  </Frame>);
const SalesStaff = () => (
  <Frame title={<TabBar items={SALES_TABS} on={5} />}>
    <Row hl><span className="h-6 w-6 rounded-full bg-lavender/60 grid place-items-center text-[10px] font-bold">NP</span><span className="flex-1"><b>Nicha P.</b> · CTW</span><span className="tabular-nums font-semibold">฿186,400</span></Row>
    <Kpis items={[[W.bills, "54"], [["ต่อบิล", "Per bill", "客单价"], "฿3,452"], [["อันดับในทีม", "Team rank", "团队排名"], "#2", "brand"]]} />
  </Frame>);
const SalesCompare = () => (
  <Frame title={<X t={["เปรียบเทียบ", "Compare", "对比"]} />}>
    <TabBar items={[["เทียบรายการ", "Items", "项目"], ["เทียบช่วงเวลา", "Periods", "时段"]]} on={0} />
    <Grid head={[W.brand, W.sales, ["ส่วนต่าง", "Diff", "差额"]]} rows={[["70mai", "฿571K", <span key="a" className="text-ok">+12%</span>], ["Dreame", "฿384K", <span key="b" className="text-danger">−6%</span>]]} />
    <Note>{["“ทำไมต่างกัน” หาตัวขับส่วนต่างให้อัตโนมัติ", "“Why different” finds the drivers automatically", "「为何不同」自动找出差异驱动因素"]}</Note>
  </Frame>);

// ═════════ การเงิน ═════════
const FinOverview = () => (
  <Frame title={<X t={["การเงิน", "Finance", "财务"]} />}>
    <Kpis items={[[["รับชำระ", "Collected", "收款"], "฿1.21M", "brand"], [["ค่าธรรมเนียม (ประมาณ)", "Fees (est.)", "手续费(估)"], "฿9,870"], [["ต้องตรวจสอบ", "Needs review", "待核查"], "3", "warn"]]} />
    <Bars items={[[["บัตร/EDC", "Card/EDC", "刷卡"], 41, "฿496K"], [["เงินสด", "Cash", "现金"], 38, "฿460K"], [["QR พร้อมเพย์", "PromptPay QR", "PromptPay"], 21, "฿254K"]]} />
  </Frame>);
const PAY_TABS: T3[] = [["ทะเบียนเครื่อง", "Terminals", "设备"], ["อัตรา MDR", "MDR rates", "手续费率"], ["รายการชำระ", "Transactions", "交易"], ["สรุปรายวัน", "Daily close", "日结"]];
const PayDevices = () => (
  <Frame title={<TabBar items={PAY_TABS} on={0} />}>
    <Grid head={[["รหัสเครื่อง", "Asset code", "设备编号"], ["ผู้รับชำระ", "Acquirer", "收单行"], W.branch, W.status]} rows={[["EDC-CTW-01", "KBank", "CTW", <Pill key="a" tone="ok"><X t={["ยืนยันแล้ว", "Verified", "已确认"]} /></Pill>], ["EDC-MBK-02", "SCB", "MBK", <Pill key="b" tone="warn"><X t={["ยังไม่ยืนยัน", "Unverified", "未确认"]} /></Pill>]]} />
  </Frame>);
const PayMdr = () => (
  <Frame title={<TabBar items={PAY_TABS} on={1} />}>
    <Grid head={[["ผู้รับชำระ", "Acquirer", "收单行"], ["บริการ", "Service", "服务"], ["อัตรา", "Rate", "费率"]]} rows={[["KBank", "Visa/Master", "1.60%"], ["KBank", ["ผ่อน 10 ด.", "10-mo installment", "分期10期"], "0.80%"], ["SCB", "QR", "0.00%"]]} />
  </Frame>);
const PayTxns = () => (
  <Frame title={<TabBar items={PAY_TABS} on={2} />}>
    <Kpis items={[[["อนุมัติ", "Approved", "批准"], "212", "ok"], [["รอผล / ต้องกู้คืน", "Pending / recover", "待定"], "1", "warn"], [["ปฏิเสธ", "Declined", "拒绝"], "4", "danger"]]} />
    <Grid head={[W.time, ["บิล", "Bill", "单"], ["ยอด", "Amount", "金额"], W.status]} hl={1} rows={[["10:42", "S01-0412", "12,990", <Pill key="a" tone="ok"><X t={["อนุมัติ", "Approved", "批准"]} /></Pill>], ["10:31", "S01-0410", "3,490", <Pill key="b" tone="warn"><X t={["รอผล", "Pending", "待定"]} /></Pill>]]} />
  </Frame>);
const PayRecon = () => (
  <Frame title={<TabBar items={PAY_TABS} on={3} />}>
    <Grid head={[W.date, W.branch, ["ควรได้", "Expected", "应收"], ["เงินเข้าจริง", "Actual", "实收"], ["กระทบยอด", "Reconcile", "对账"]]} rows={[["03/12", "CTW", "84,300", "84,300", <Pill key="a" tone="ok"><X t={["ตรง", "Matched", "一致"]} /></Pill>], ["03/12", "MBK", "41,900", "40,400", <Pill key="b" tone="danger"><X t={["ไม่ตรง", "Diff", "不符"]} /></Pill>]]} />
  </Frame>);
const Periods = () => (
  <Frame title={<X t={["ปิดงวดบัญชี", "Period close", "关账"]} />}>
    <Row><span className="flex-1"><X t={["พ.ย. 2026 · CTW", "Nov 2026 · CTW", "2026年11月 · CTW"]} /></span><Pill tone="warn"><X t={["จบเดือนแล้ว · รอปิด", "Month ended · awaiting close", "月末 · 待关账"]} /></Pill></Row>
    <Row><span className="flex-1"><X t={["ต.ค. 2026 · CTW", "Oct 2026 · CTW", "2026年10月 · CTW"]} /></span><Pill tone="ok"><X t={["ปิดแล้ว", "Closed", "已关账"]} /></Pill></Row>
    <Kpis items={[[["ยอดขายสุทธิ", "Net sales", "净销售额"], "฿2.84M"], [["ภาษีขายสุทธิ", "Net output VAT", "销项税"], "฿185,800"]]} />
    <div className="flex gap-1"><Btn primary hl><X t={["ปิดงวด", "Close period", "关账"]} /></Btn><Btn><X t={["เปิดงวดใหม่", "Reopen period", "重新开账"]} /></Btn></div>
  </Frame>);

// ═════════ แคมเปญ & ส่วนลด ═════════
const PromoManage = () => (
  <Frame title={<TabBar items={[["จัดการแคมเปญ", "Manage", "管理"], ["วิเคราะห์การใช้งาน", "Usage analytics", "使用分析"]]} on={0} />}>
    <div className="flex items-center gap-1"><TabBar items={[["ตามสินค้า", "By product", "按商品"], ["ตาราง", "Table", "表格"], ["การ์ด", "Cards", "卡片"]]} on={1} /><span className="ml-auto"><Btn primary><X t={["+ สร้างโปร", "+ New promotion", "+ 新建促销"]} /></Btn></span></div>
    <Grid head={[["แคมเปญ", "Campaign", "活动"], ["สิทธิ์", "Benefit", "权益"], W.status]} rows={[["12.12 70mai", ["ลด 10%", "10% off", "减10%"], <Pill key="a" tone="ok"><X t={["เปิดอยู่", "Active", "进行中"]} /></Pill>], ["Dreame gift", ["ซื้อ A แถม B", "Buy A get B", "买A送B"], <Pill key="b" tone="muted"><X t={["ปิด", "Off", "已关"]} /></Pill>]]} />
  </Frame>);
const PromoUsage = () => (
  <Frame title={<TabBar items={[["จัดการแคมเปญ", "Manage", "管理"], ["วิเคราะห์การใช้งาน", "Usage analytics", "使用分析"]]} on={1} />}>
    <div className="flex flex-wrap items-center gap-1"><Pill tone="brand"><X t={["90 วัน", "90d", "90天"]} /></Pill><Pill><X t={["โปร ▾", "Promo ▾", "促销 ▾"]} /></Pill><Pill><X t={["สาขา ▾", "Branch ▾", "门店 ▾"]} /></Pill><Pill><X t={["แบรนด์ ▾", "Brand ▾", "品牌 ▾"]} /></Pill><Pill><X t={["พนักงาน ▾", "Staff ▾", "员工 ▾"]} /></Pill><span className="ml-auto"><Btn primary>Excel</Btn></span></div>
    <Kpis items={[[["ใช้ไป", "Uses", "使用次数"], "318 ▲12%"], [["ส่วนลดรวม", "Total discount", "折扣合计"], "฿96,400"], [["ยอดขายที่เกิด", "Sales driven", "带动销售"], "฿1.02M", "ok"], [["เฉลี่ย/บิล", "Avg/bill", "单均"], "฿303"]]} />
    <Note>{["ตัวกรองแถวเดียว · เทียบช่วงก่อนหน้า · แนวโน้มรายวัน · ข้อสังเกต · แยก 6 มิติ (โปร สาขา แบรนด์ พนักงาน วัน ชั่วโมง) — กดตัวเลข/แท่งเพื่อดูบิลจริงและกรองทั้งหน้า", "One-row filters · vs previous period · daily trend · observations · 6 breakdowns (promo, branch, brand, staff, weekday, hour) — click numbers/bars for the real bills and to filter the page", "单行筛选 · 对比上期 · 每日趋势 · 洞察 · 6 个维度 — 点击数字/条查看单据并筛选整页"]}</Note>
  </Frame>);
const PromoDiscounts = () => (
  <Frame title={<X t={["ประวัติส่วนลด", "Discount history", "折扣明细"]} />}>
    <Kpis items={[[["บิลที่มีส่วนลด", "Discounted bills", "折扣单数"], "142"], [["ส่วนลดรวม", "Total discount", "折扣合计"], "฿61,250", "warn"]]} />
    <Grid head={[["บิล", "Bill", "单"], ["ส่วนลดรายการ", "Line disc.", "行折扣"], ["ส่วนลดท้ายบิล", "Bill disc.", "整单折扣"], ["ผู้ให้ส่วนลด", "Given by", "给予人"], "JST"]} rows={[["S01-0412", "500", "0", "Nicha", <Pill key="a" tone="ok">✓</Pill>], ["S01-0399", "0", "300", "Krit", <Pill key="b" tone="warn">…</Pill>]]} />
  </Frame>);
const PromoDisplay = () => (
  <Frame title={<X t={["จอลูกค้า", "Customer display", "客显"]} />}>
    <div className="flex items-center gap-1"><Pill tone="brand">70mai</Pill><span className="ml-auto"><Btn primary><X t={["อัปโหลดรูป/วิดีโอ", "Upload image/video", "上传图片/视频"]} /></Btn></span></div>
    <div className="grid grid-cols-3 gap-1.5">{["#1 · 6s", "#2 · 8s", "#3 · ▶"].map((s, i) => <div key={i} className="aspect-video rounded-md bg-gradient-to-br from-lavender/60 to-mint/60 grid place-items-end p-1 text-[9.5px] font-semibold">{s}</div>)}</div>
    <Note>{["แสดงตอนจอลูกค้าว่าง (ยังไม่มีสินค้าในตะกร้า) เลื่อนวนเอง", "Shown when the customer screen is idle (empty cart), rotating automatically", "客显空闲（购物车为空）时自动轮播"]}</Note>
  </Frame>);

// ═════════ ลูกค้า & แต้ม ═════════
const CUST_TABS: T3[] = [["ภาพรวม", "Overview", "概览"], ["วิเคราะห์ CRM", "CRM insights", "CRM 分析"], ["รายชื่อลูกค้า", "Customers", "客户列表"], ["ติดตามลูกค้า", "Follow-ups", "客户跟进"]];
const CustDash = () => (
  <Frame title={<TabBar items={CUST_TABS} on={0} />}>
    <Kpis items={[[["ลูกค้าทั้งหมด", "Customers", "客户总数"], "8,412"], [["ใหม่ 30 วัน", "New (30d)", "新增(30天)"], "264", "ok"], [["ซื้อซ้ำ", "Repeat", "复购"], "31%"], [["งานค้าง", "Open tasks", "待办"], "12", "warn"]]} />
    <Note>{["กดส่วนต่าง ๆ = ไปแท็บรายชื่อพร้อมตัวกรอง", "Click any part = jump to the list with that filter", "点击任一部分 = 带筛选跳到客户列表"]}</Note>
  </Frame>);
const CustCrm = () => (
  <Frame title={<TabBar items={CUST_TABS} on={1} />}>
    <Grid head={[["กลุ่ม RFM", "RFM segment", "RFM 分组"], ["คน", "People", "人数"], ["ควรทำ", "Action", "建议"]]} hl={1} rows={[[["ลูกค้าชั้นดี", "Champions", "优质客户"], "412", ["ดูแลพิเศษ", "Reward", "重点维护"]], [["เสี่ยงหาย", "At risk", "流失风险"], "938", ["โทรดึงกลับ", "Win back", "电话召回"]], [["ซื้อครั้งเดียว", "One-time", "仅购一次"], "3,120", ["ชวนซื้อครั้งที่ 2", "2nd purchase", "促成二次购买"]]]} />
  </Frame>);
const CustList = () => (
  <Frame title={<TabBar items={CUST_TABS} on={2} />}>
    <div className="flex gap-1"><Pill tone="brand"><X t={["ทั้งหมด", "All", "全部"]} /></Pill><Pill>VIP</Pill><Pill><X t={["หายไป", "Lapsed", "流失"]} /></Pill></div>
    <Grid head={[W.name, ["เบอร์โทร", "Phone", "电话"], ["ยอดซื้อสะสม", "Total spend", "累计消费"], ["แต้ม", "Points", "积分"]]} hl={0} rows={[["Somchai K.", "081-xxx-1234", "฿48,900", "489"], ["Pim T.", "089-xxx-5521", "฿12,300", "123"]]} />
  </Frame>);
const CustFollow = () => (
  <Frame title={<TabBar items={CUST_TABS} on={3} />}>
    <div className="flex gap-1"><Pill tone="brand"><X t={["ค้างอยู่ 12", "Open 12", "待办 12"]} /></Pill><Pill tone="danger"><X t={["เกินกำหนด 3", "Overdue 3", "逾期 3"]} /></Pill><Pill><X t={["วันนี้", "Today", "今天"]} /></Pill></div>
    <Row hl><span className="flex-1"><X t={["โทรชวนซื้อครั้งที่ 2 · Pim T.", "Call for 2nd purchase · Pim T.", "致电促成二购 · Pim T."]} /></span><Pill tone="danger"><X t={["เกิน 2 วัน", "2d overdue", "逾期2天"]} /></Pill></Row>
  </Frame>);
const LOY_TABS: T3[] = [["อัตราและระดับสมาชิก", "Earning & tiers", "积分比例与等级"], ["กฎพิเศษ", "Rules", "特别规则"], ["แต้มใกล้หมดอายุ", "Expiring", "即将过期"]];
const LoyEarn = () => (
  <Frame title={<TabBar items={LOY_TABS} on={0} />}>
    <Row><span className="flex-1"><X t={["ทุก ฿100 = 1 แต้ม", "Every ฿100 = 1 point", "每 ฿100 = 1 积分"]} /></span><Pill tone="brand">70mai</Pill></Row>
    <Grid head={[["ระดับ", "Tier", "等级"], ["ยอดสะสมขั้นต่ำ", "Min. spend", "最低累计"], ["ตัวคูณ", "Multiplier", "倍数"]]} rows={[["Silver", "฿0", "×1"], ["Gold", "฿30,000", "×1.5"], ["Platinum", "฿100,000", "×2"]]} />
  </Frame>);
const LoyRules = () => (
  <Frame title={<TabBar items={LOY_TABS} on={1} />}>
    <Row hl><span className="flex-1"><X t={["แต้ม ×2 ทุกวันเสาร์", "Double points on Saturdays", "周六双倍积分"]} /></span><Pill tone="ok"><X t={["ใช้อยู่", "Live", "生效中"]} /></Pill></Row>
    <Row><span className="flex-1"><X t={["เดือนเกิด +100 แต้ม", "Birthday month +100", "生日月 +100"]} /></span><Pill tone="ok"><X t={["ใช้อยู่", "Live", "生效中"]} /></Pill></Row>
    <Note>{["ทดลองคิดแต้มได้ในตัวจำลองก่อนเปิดใช้จริง", "Try the simulator before turning a rule on", "启用前可用模拟器试算"]}</Note>
  </Frame>);
const LoyExpiring = () => (
  <Frame title={<TabBar items={LOY_TABS} on={2} />}>
    <Grid head={[["ลูกค้า", "Customer", "客户"], ["แต้มที่จะหมด", "Expiring pts", "将过期"], ["หมดวันที่", "Expires", "到期日"]]} rows={[["Somchai K.", "320", "31/12"], ["Pim T.", "85", "31/12"]]} />
  </Frame>);

// ═════════ สต๊อก ═════════
const STOCK_TABS: T3[] = [["ภาพรวม", "Overview", "概览"], ["รายสาขา", "By branch", "按门店"], ["สินค้า & SN", "Products & serials", "商品与SN"], ["สมุดเข้า-ออก", "In/out ledger", "进出流水"], ["คำแนะนำ & แจ้งเตือน", "Advice & alerts", "建议与提醒"]];
const StockOverview = () => (
  <Frame title={<TabBar items={STOCK_TABS} on={0} />}>
    <Kpis items={[[["คงเหลือ (ชิ้น)", "On hand", "现有"], "12,480"], [["พร้อมขาย", "Available", "可售"], "11,902", "ok"], [["ระหว่างทาง", "In transit", "在途"], "214"], [["หมด / ใกล้หมด", "Out / low", "缺货/低"], "37", "warn"]]} />
    <Row><Pill tone="ok">✓</Pill><X t={["สมุดตรงกับยอดคงเหลือทุกรายการ", "Ledger matches on-hand for every row", "流水与库存全部一致"]} /></Row>
  </Frame>);
const StockBranches = () => (
  <Frame title={<TabBar items={STOCK_TABS} on={1} />}>
    <Grid head={[W.branch, ["คงเหลือ", "On hand", "现有"], ["ขาย", "Sold", "已售"], ["หมด", "Out", "缺货"], ["สมุด", "Ledger", "流水"]]} hl={1} rows={[["CTW", "1,204", "312", "4", <Pill key="a" tone="ok"><X t={["ตรง", "OK", "一致"]} /></Pill>], ["MBK", "860", "205", "9", <Pill key="b" tone="danger">2</Pill>]]} />
  </Frame>);
const StockProducts = () => (
  <Frame title={<TabBar items={STOCK_TABS} on={2} />}>
    <Grid head={[W.product, ["ในคลัง", "In stock", "在库"], ["ขายแล้ว", "Sold", "已售"], ["ยอดในระบบ", "System qty", "系统数"], ["ต่าง", "Diff", "差异"]]} hl={0} rows={[["Dash Cam A810", "42", "318", "43", <span key="d" className="text-danger font-semibold">1</span>], ["Robot L10s", "15", "96", "15", "0"]]} />
    <Note>{["กดสินค้า = รายการ SN ทุกตัว · กด SN = เส้นทางรายชิ้น", "Click a product = every serial · click a serial = its journey", "点击商品 = 全部 SN · 点击 SN = 单件轨迹"]}</Note>
  </Frame>);
const StockLedger = () => (
  <Frame title={<TabBar items={STOCK_TABS} on={3} />}>
    <Grid head={[W.time, W.product, ["ประเภท", "Type", "类型"], W.qty, ["คงเหลือหลังรายการ", "Balance after", "结余"], ["เอกสาร", "Document", "单据"]]} rows={[["10:42", "A810", <Pill key="a" tone="brand"><X t={["ขาย", "Sale", "销售"]} /></Pill>, "−1", "42", "S01-0412"], ["09:10", "A810", <Pill key="b" tone="ok"><X t={["รับโอน", "Transfer in", "调入"]} /></Pill>, "+10", "43", "TF-2211"]]} />
  </Frame>);
const StockAdvice = () => (
  <Frame title={<TabBar items={STOCK_TABS} on={4} />}>
    <Row hl><span className="flex-1"><X t={["เติมของ: A810 ที่ MBK พอขายอีก 3 วัน", "Restock: A810 at MBK covers 3 days", "补货：MBK 的 A810 仅够卖 3 天"]} /></span><Btn primary><X t={["สร้างใบขอโอน", "Request transfer", "创建调拨申请"]} /></Btn></Row>
    <Row><span className="flex-1"><X t={["ของค้าง: L10s ที่ ICS อายุ 120 วัน", "Aged: L10s at ICS, 120 days", "滞销：ICS 的 L10s 已 120 天"]} /></span><Pill tone="warn"><X t={["แนะนำโอนไป CTW", "Move to CTW", "建议调至 CTW"]} /></Pill></Row>
    <Row><span className="flex-1"><X t={["ผิดปกติ: SN ไม่เท่ายอด 1 รายการ", "Anomaly: serials ≠ qty (1)", "异常：SN 与数量不符 (1)"]} /></span><Pill tone="danger"><X t={["สร้างใบนับ", "Create count", "创建盘点"]} /></Pill></Row>
  </Frame>);
const StockMovement = () => (
  <Frame title={<X t={["ความเคลื่อนไหวสต๊อก", "Stock Movement", "库存变动"]} />}>
    <TabBar items={[["สต๊อก", "Stock", "库存"], ["ทั้งหมด", "All", "全部"]]} on={0} />
    <Grid head={[W.time, ["เหตุการณ์", "Event", "事件"], W.by]} rows={[["10:42", ["ขาย · S01-0412", "Sale · S01-0412", "销售 · S01-0412"], "Nicha"], ["10:05", ["ปรับสต๊อก", "Adjustment", "库存调整"], "Krit"], ["09:00", ["เปิดกะ", "Shift Open", "开班"], "Nicha"]]} />
  </Frame>);
const StockSerialPage = () => (
  <Frame title={<X t={["ตามรอย SN", "Serial tracking", "序列追踪"]} />}>
    <div className="h-7 rounded-lg border border-brand bg-surface px-2 flex items-center text-[11px]">SN: 7M2A810X0042</div>
    <Steps items={["WH", "TF-2211", "CTW", "S01-0412"]} current={3} />
    <Note>{["คลังกลาง → ใบโอน → รับเข้าสาขา → ขายในบิล", "Warehouse → transfer → branch receipt → sold on bill", "中央仓 → 调拨单 → 门店入库 → 售出单据"]}</Note>
  </Frame>);

// ═════════ สินค้าและราคา ═════════
const MainProd = ({ on }: { on: number }) => <TabBar items={[["สินค้า", "Products", "商品"], ["ตั้งราคา", "Pricing", "定价"]]} on={on} />;
const PRICE_SUB: T3[] = [["ตั้งราคา (ตาราง Excel)", "Set prices (Excel sheet)", "定价（Excel 表格）"], ["ราคาช่วงเวลา / โปร", "Period prices / promos", "时段价/促销"], ["ประวัติราคา", "Price history", "价格历史"]];
const ProdCatalog = () => (
  <Frame title={<MainProd on={0} />}>
    <Grid head={[["SKU", "SKU", "SKU"], W.product, ["ราคา", "Price", "价格"], W.status]} hl={1} rows={[["70M-A810", "Dash Cam A810", "6,490", <Pill key="a" tone="ok"><X t={["เปิดขาย", "On sale", "在售"]} /></Pill>], ["DRM-L10S", "Robot L10s", "—", <Pill key="b" tone="warn"><X t={["รอตั้งราคา", "Missing price", "待定价"]} /></Pill>]]} />
    <Note>{["กดสินค้า = แผงรายละเอียด/ตั้งราคารายตัว", "Click a product = detail & pricing panel", "点击商品 = 详情与单品定价面板"]}</Note>
  </Frame>);
const ProdSheet = () => (
  <Frame title={<MainProd on={1} />}>
    <TabBar items={PRICE_SUB} on={0} />
    <Grid head={[["SKU", "SKU", "SKU"], ["ราคาปกติ", "List price", "标价"], ["ราคาใหม่", "New price", "新价"]]} rows={[["70M-A810", "6,490", <span key="a" className="px-1 rounded bg-warn/15">5,990</span>], ["DRM-L10S", "11,990", ""]]} />
    <div className="flex gap-1"><Btn><X t={["บันทึกร่าง", "Save draft", "保存草稿"]} /></Btn><Btn primary hl><X t={["ตรวจ & นำเข้า", "Check & import", "检查并导入"]} /></Btn></div>
  </Frame>);
const ProdPeriod = () => (
  <Frame title={<MainProd on={1} />}>
    <TabBar items={PRICE_SUB} on={1} />
    <Kpis items={[[["กำลังใช้", "Live", "生效中"], "6", "ok"], [["รอเริ่ม", "Upcoming", "待开始"], "2"], [["หมดใน 7 วัน", "Ending in 7 days", "7天内结束"], "1", "warn"]]} />
    <Row hl><span className="flex-1"><X t={["โปร 12.12 · 70mai · 1–12 ธ.ค.", "12.12 promo · 70mai · Dec 1–12", "12.12 促销 · 70mai · 12月1–12日"]} /></span><Pill tone="ok"><X t={["มีผลครบ", "Applies to all", "全部生效"]} /></Pill></Row>
  </Frame>);
const ProdHistory = () => (
  <Frame title={<MainProd on={1} />}>
    <TabBar items={PRICE_SUB} on={2} />
    <Grid head={[W.time, W.product, ["เดิม → ใหม่", "Old → new", "原 → 新"], W.by]} rows={[["03/12 14:20", "A810", "6,990 → 6,490", "Tiw"], ["01/12 09:00", ["ทั้งชุด 24 รายการ", "Batch of 24", "批量 24 项"], "—", "Ann"]]} />
    <Note>{["นำเข้าแต่ละครั้ง = 1 ชุด ย้อนกลับทั้งชุดได้", "Each import is one batch and can be rolled back", "每次导入为一批，可整批回滚"]}</Note>
  </Frame>);
const MORE: T3[] = [["สต๊อกสาขา", "Branch stock", "门店库存"], ["ค่าคอมมิชชัน", "Commission", "佣金"], ["งานติดฟิล์ม", "Car film", "汽车贴膜"]];
const ProdBranchStock = () => (
  <Frame title={<TabBar items={MORE} on={0} />}>
    <Grid head={[W.product, "CTW", "MBK", "ICS"]} rows={[["A810", "42", "3", "18"], ["L10s", "6", "0", "15"]]} />
  </Frame>);
const ProdCommission = () => (
  <Frame title={<TabBar items={MORE} on={1} />}>
    <Grid head={[["ขั้นยอด", "Sales tier", "业绩档"], ["ค่าคอม", "Commission", "佣金"]]} rows={[["฿0–100,000", "1.0%"], ["฿100,001–300,000", "1.5%"], ["฿300,001+", "2.0%"]]} />
  </Frame>);
function ProdFilm() {
  const tx = useTx();
  return (
  <Frame title={<TabBar items={MORE} on={2} />}>
    <Steps items={["Toyota", "Yaris", tx(["บานหน้า", "Front", "前挡"]), "40%"]} current={3} />
    <Grid head={[["ตำแหน่ง", "Position", "位置"], ["ความเข้ม", "Shade", "透光"], ["ราคา", "Price", "价格"], ["ฟุต", "Feet", "英尺"]]} rows={[[["บานหน้า", "Front", "前挡"], "40%", "3,500", "6"]]} />
  </Frame>);
}

// ═════════ งานของฉัน ═════════
const WORK_TABS: T3[] = [["ปฏิทินขาย", "Sales calendar", "销售日历"], ["ภาพรวม", "Overview", "概览"], ["รายการงาน", "Task list", "任务列表"], ["ปฏิทินงาน", "Task calendar", "任务日历"]];
const WorkSales = () => (
  <Frame title={<TabBar items={WORK_TABS} on={0} />}>
    <div className="grid grid-cols-7 gap-0.5">{[38, 52, 41, 66, 90, 120, 74].map((v, i) => <div key={i} className="rounded bg-surface border border-line p-0.5 text-center"><p className="text-[9px] text-muted">{i + 1}</p><p className={`text-[9.5px] font-semibold ${v > 80 ? "text-ok" : ""}`}>{v}K</p></div>)}</div>
    <Note>{["ยอดขายรายวันเฉพาะสาขาที่คุณมีสิทธิ์ · กดวัน = เจาะดู", "Daily sales for your permitted branches · click a day to drill", "仅显示有权限门店的每日销售 · 点击日期深入"]}</Note>
  </Frame>);
const WorkToday = () => (
  <Frame title={<TabBar items={WORK_TABS} on={1} />}>
    <Kpis items={[[["ค้างอยู่", "Open", "待办"], "9"], [["เกินกำหนด", "Overdue", "逾期"], "2", "danger"], [["วันนี้", "Today", "今天"], "3", "brand"], [["เสร็จสัปดาห์นี้", "Done this week", "本周完成"], "14", "ok"]]} />
  </Frame>);
const WorkList = () => (
  <Frame title={<TabBar items={WORK_TABS} on={2} />}>
    <div className="flex gap-1"><TabBar items={[["ของฉัน", "Mine", "我的"], ["ส่งต่อโดยฉัน", "Assigned by me", "我分派的"], ["ทีมที่ดูแล", "My team", "我的团队"]]} on={0} /></div>
    <Row hl><span className="flex-1"><X t={["นับสต๊อกเจาะจุด A810", "Spot count A810", "抽盘 A810"]} /></span><Pill tone="warn"><X t={["กำลังทำ", "In progress", "进行中"]} /></Pill></Row>
    <Row><span className="flex-1"><X t={["โทรหาลูกค้า VIP 5 ราย", "Call 5 VIP customers", "致电 5 位 VIP"]} /></span><Pill><X t={["รอทำ", "To do", "待办"]} /></Pill></Row>
  </Frame>);
const WorkCal = () => (
  <Frame title={<TabBar items={WORK_TABS} on={3} />}>
    <div className="grid grid-cols-7 gap-0.5">{Array.from({ length: 14 }).map((_, i) => <div key={i} className="h-7 rounded bg-surface border border-line p-0.5 text-[9px] text-muted">{i + 1}{i === 4 || i === 9 ? <i className="block mt-0.5 h-1.5 rounded-full bg-brand/70" /> : null}</div>)}</div>
  </Frame>);

// ═════════ การเรียนรู้ ═════════
const LEARN_TABS: T3[] = [["การเรียนของฉัน", "My learning", "我的学习"], ["ความคืบหน้าทีม", "Team progress", "团队进度"], ["ตรวจข้อเขียน", "Grade written", "批改问答"], ["กำหนดการเรียน", "Assign chapters", "分配章节"], ["ข้อสอบ", "Questions", "试题"], ["กลุ่ม & สมาชิก", "Groups & members", "小组与成员"]];
const LearnMe = () => (
  <Frame title={<TabBar items={LEARN_TABS} on={0} />}>
    <Row hl><span className="flex-1"><X t={["บทบังคับ: ขายและรับเงิน", "Required: selling & payment", "必修：销售与收款"]} /></span><Pill tone="warn"><X t={["ครบกำหนด 3 วัน", "Due in 3 days", "3天后到期"]} /></Pill></Row>
    <Row><span className="flex-1"><X t={["รู้จักหน้าหลังบ้าน", "Back-office tour", "认识后台"]} /></span><Pill tone="ok"><X t={["ผ่าน 90%", "Passed 90%", "通过 90%"]} /></Pill></Row>
  </Frame>);
const LearnTeam = () => (
  <Frame title={<TabBar items={LEARN_TABS} on={1} />}>
    <Grid head={[W.name, ["เรียนจบ", "Done", "完成"], ["คะแนนเฉลี่ย", "Avg score", "平均分"]]} rows={[["Nicha", "8/10", "88%"], ["Krit", "3/10", "61%"]]} />
  </Frame>);
const LearnReview = () => (
  <Frame title={<TabBar items={LEARN_TABS} on={2} />}>
    <Row hl><span className="flex-1"><X t={["Krit · ข้อเขียน: อธิบายขั้นรับคืน", "Krit · written: explain returns", "Krit · 问答：说明退货流程"]} /></span><Btn primary><X t={["ให้คะแนน", "Grade", "评分"]} /></Btn></Row>
  </Frame>);
const LearnAssign = () => (
  <Frame title={<TabBar items={LEARN_TABS} on={3} />}>
    <Row><span className="flex-1"><X t={["ทีม CTW · 4 บท · ภายใน 15 ธ.ค.", "Team CTW · 4 chapters · by Dec 15", "CTW 团队 · 4 章 · 12月15日前"]} /></span><Pill><X t={["ผ่าน ≥ 80%", "Pass ≥ 80%", "及格 ≥ 80%"]} /></Pill></Row>
  </Frame>);
const LearnBank = () => (
  <Frame title={<TabBar items={LEARN_TABS} on={4} />}>
    <Row><Pill tone="brand"><X t={["ตัวเลือก", "Choice", "单选"]} /></Pill><span className="flex-1"><X t={["ลูกค้าขอคืนของ ต้องเปิดเมนูไหน", "Customer wants a refund — which menu?", "客户要退货，应打开哪个菜单？"]} /></span></Row>
    <Row><Pill tone="sky"><X t={["เรียงลำดับ", "Order", "排序"]} /></Pill><span className="flex-1"><X t={["ขั้นตอนปิดกะ", "Shift-close steps", "关班步骤"]} /></span></Row>
  </Frame>);
const LearnGroups = () => (
  <Frame title={<TabBar items={LEARN_TABS} on={5} />}>
    <Row><span className="flex-1"><b>CTW Team</b> · <X t={["หัวหน้า: Nicha · สมาชิก 6", "Leader: Nicha · 6 members", "组长：Nicha · 6 名成员"]} /></span></Row>
  </Frame>);

// ═════════ ผู้ใช้ & ประวัติ ═════════
const SEC_TABS: T3[] = [["ผู้ใช้", "Users", "用户"], ["บันทึกการแก้ไข", "Activity log", "操作日志"], ["ลิงก์ที่แชร์", "Shared links", "共享链接"], ["บันทึกการใช้งาน", "Audit log", "审计日志"]];
const UsersList = () => (
  <Frame title={<TabBar items={SEC_TABS} on={0} />}>
    <TabBar items={[["รายชื่อ", "List", "列表"], ["ตารางสิทธิ์", "Matrix", "权限表"]]} on={0} />
    <Grid head={[W.name, ["บทบาท", "Role", "角色"], W.branch, ["เข้าใช้", "Login", "登录"]]} hl={0} rows={[["Nicha P.", ["หัวหน้าสาขา", "Manager", "店长"], "CTW", "SSO"], ["Krit S.", ["พนักงานขาย", "Cashier", "收银员"], "MBK", "PIN"]]} />
  </Frame>);
const UsersMatrix = () => (
  <Frame title={<TabBar items={SEC_TABS} on={0} />}>
    <TabBar items={[["รายชื่อ", "List", "列表"], ["ตารางสิทธิ์", "Matrix", "权限表"]]} on={1} />
    <Grid head={[W.name, ["ดูยอดขาย", "View sales", "查看销售"], ["ตั้งราคา", "Set prices", "定价"], ["อนุมัติโอน", "Approve transfer", "审批调拨"]]} rows={[["Nicha P.", "✓", "✓", "✓"], ["Krit S.", "✓", "—", "—"]]} />
  </Frame>);
const UsersActivity = () => (
  <Frame title={<TabBar items={SEC_TABS} on={1} />}>
    <Row><span className="flex-1"><b>Ann</b> · <X t={["แก้สาขา CTW", "edited branch CTW", "编辑门店 CTW"]} /></span><span className="text-muted">14:20</span></Row>
    <div className="rounded-lg border border-line bg-surface px-2 py-1 text-[10.5px]"><X t={["เบอร์โทร", "Phone", "电话"]} />: <s className="text-danger">02-111-2222</s> → <b className="text-ok">02-111-3333</b></div>
  </Frame>);
const UsersShares = () => (
  <Frame title={<TabBar items={SEC_TABS} on={2} />}>
    <Grid head={[["ลิงก์", "Link", "链接"], ["หมดอายุ", "Expires", "到期"], ["เปิดดู", "Views", "浏览"], W.status]} rows={[[["ยอดขาย ธ.ค.", "Dec sales", "12月销售"], "31/12", "24", <Pill key="a" tone="ok"><X t={["ใช้งาน", "Active", "有效"]} /></Pill>], [["สต๊อก CTW", "CTW stock", "CTW 库存"], "01/12", "7", <Pill key="b"><X t={["หมดอายุ", "Expired", "已过期"]} /></Pill>]]} />
  </Frame>);
const UsersAudit = () => (
  <Frame title={<TabBar items={SEC_TABS} on={3} />}>
    <Grid head={[W.time, ["การกระทำ", "Action", "操作"], W.by]} rows={[["10:44", ["ยกเลิกบิล S01-0402", "Void S01-0402", "作废 S01-0402"], "Nicha"], ["10:30", ["ให้ส่วนลด", "Discount", "折扣"], "Krit"]]} />
  </Frame>);

// ═════════ ผังสาขา ═════════
const OrgFolders = () => (
  <Frame title={<X t={["โฟลเดอร์ทีม", "Team folders", "团队文件夹"]} />}>
    <div className="grid grid-cols-3 gap-1.5">{["70mai CTW", "Dreame MBK", "Xiaomi ICS"].map((s, i) => <div key={i} className={`rounded-lg p-1.5 bg-gradient-to-br from-lavender/50 to-aqua/30 border ${i === 0 ? "border-brand" : "border-line"}`}><p className="text-[10px] font-semibold truncate">{s}</p><p className="text-[9.5px] text-muted">{6 - i} <X t={["คน", "people", "人"]} /></p></div>)}</div>
  </Frame>);
const OrgChart = () => (
  <Frame title={<X t={["ผังทีม · CTW", "Team chart · CTW", "团队架构 · CTW"]} />}>
    <div className="flex flex-col items-center gap-1"><Pill tone="brand"><X t={["หัวหน้าสาขา · Nicha", "Manager · Nicha", "店长 · Nicha"]} /></Pill><span className="text-muted">│</span><div className="flex gap-1"><Pill>Krit</Pill><Pill>May</Pill><Pill>Ton</Pill></div></div>
  </Frame>);
const OrgApprovals = () => (
  <Frame title={<X t={["สายอนุมัติ", "Approval line", "审批线"]} />}>
    <Grid head={[W.brand, W.branch, ["ผู้อนุมัติโอนย้าย", "Transfer approver", "调拨审批人"]]} rows={[["70mai", ["ทุกสาขา", "All branches", "全部门店"], "Ann"], ["Dreame", "MBK", "Nicha"]]} />
  </Frame>);

// ═════════ เชื่อมระบบ ═════════
const OW_TABS: T3[] = [["จับคู่สินค้า", "Matching", "匹配"], ["ส่งบิลขาย", "Sales to OW", "销售推送"], ["ตรวจความตรงกัน", "Reconciliation", "核对"], ["ผูกสาขา", "Branch links", "门店绑定"], ["พนักงานขาย JST", "JST salespeople", "JST销售员"], ["ตรวจ SKU รายตัว", "SKU lookup", "SKU查询"], ["ข้อมูลต้นทาง", "Source data", "源数据"], ["ซิงก์อัตโนมัติ", "Auto sync", "自动同步"]];
const OwMatch = () => (
  <Frame title={<TabBar items={OW_TABS} on={0} />}>
    <Kpis items={[[["สินค้าของเรา", "Our products", "我方商品"], "4,912"], [["จับคู่ใน OW", "Matched in OW", "已匹配"], "4,870", "ok"], [["ยังไม่พบใน OW", "Not in OW", "OW 未找到"], "42", "warn"], [["ยอดไม่ตรง", "Qty differs", "数量不符"], "6", "danger"]]} />
  </Frame>);
const OwFlows = () => (
  <Frame title={<TabBar items={OW_TABS} on={1} />}>
    <Grid head={[["บิล", "Bill", "单"], ["สถานะส่ง", "Push status", "推送状态"]]} rows={[["S01-0412", <Pill key="a" tone="ok"><X t={["ส่งแล้ว", "Sent", "已推送"]} /></Pill>], ["S01-0410", <Pill key="b" tone="warn"><X t={["รอ SN", "SN pending", "待SN"]} /></Pill>], ["S01-0401", <Pill key="c" tone="danger"><X t={["ล้มเหลว · ลองใหม่", "Failed · retry", "失败 · 重试"]} /></Pill>]]} />
  </Frame>);
const OwSetup = () => (
  <Frame title={<TabBar items={OW_TABS} on={3} />}>
    <Grid head={[["สาขา POS", "POS branch", "POS 门店"], ["คลัง OW", "OW warehouse", "OW 仓库"], ["สาขาขาย", "Sales shop", "销售店铺"]]} rows={[["CTW", "WH-CTW", "SHOP-CTW"], ["MBK", "WH-MBK", <Pill key="a" tone="warn"><X t={["ยังไม่ผูก", "Not linked", "未绑定"]} /></Pill>]]} />
  </Frame>);
const CatalogSync = () => (
  <Frame title={<TabBar items={[["1 อ่าน & เติมรายละเอียด", "1 Read & fill details", "1 读取并补充"], ["2 ตรวจ & นำเข้า", "2 Review & import", "2 审核并导入"], ["3 ผูกคลังกับสาขา", "3 Map warehouse to branch", "3 仓库关联门店"]]} on={1} />}>
    <Row hl><span className="flex-1"><X t={["พร้อมนำเข้า 128 รายการ", "128 ready to import", "128 项可导入"]} /></span><Btn primary><X t={["นำเข้า", "Import", "导入"]} /></Btn></Row>
  </Frame>);
const Dataverse = () => (
  <Frame title={<TabBar items={[["ยอดขาย (Lark)", "Sales (Lark)", "销售 (Lark)"], ["แคตตาล็อก & แบรนด์", "Catalog & brands", "目录与品牌"]]} on={0} />}>
    <Kpis items={[[["บรรทัดขาย", "Sales lines", "销售行"], "182,440"], [["ดึงล่าสุด", "Last pull", "最近拉取"], "10:00", "ok"]]} />
    <Note>{["ดึงทุกชั่วโมง · หลังวันเริ่มใช้ POS ไม่นับซ้ำ", "Pulled hourly · not double-counted after POS go-live", "每小时拉取 · POS 上线后不重复计算"]}</Note>
  </Frame>);
const SysStatus = () => (
  <Frame title={<X t={["สถานะการเชื่อมต่อ", "Connection status", "连接状态"]} />}>
    <Row><Pill tone="ok">●</Pill><span className="flex-1">Dataverse</span><span className="text-muted">10:00</span></Row>
    <Row><Pill tone="ok">●</Pill><span className="flex-1">Lark</span><span className="text-muted">10:00</span></Row>
    <Row hl><Pill tone="danger">●</Pill><span className="flex-1">OneWarehouse</span><span className="text-danger text-[10px]"><X t={["หมดเวลาเชื่อมต่อ", "Timed out", "连接超时"]} /></span></Row>
  </Frame>);

// ═════════ ศูนย์เอกสาร ═════════
const DOC_TYPES: T3[] = [["ทุกประเภท", "All types", "全部类型"], ["ใบเสร็จ", "Receipt", "小票"], ["ลดหนี้", "Credit", "贷记"], ["เสนอราคา", "Quote", "报价"], ["โอนย้าย", "Transfer", "调拨"]];
const DOC_ROWS: Cell[][][] = [
  [["S01-0412", ["ใบเสร็จ", "Receipt", "小票"], "12,990"], ["CN-0031", ["ลดหนี้", "Credit", "贷记"], "−1,290"], ["QT-0107", ["เสนอราคา", "Quote", "报价"], "48,500"], ["TF-2211", ["โอนย้าย", "Transfer", "调拨"], "10"]],
  [["S01-0412", ["ใบเสร็จ", "Receipt", "小票"], "12,990"], ["S01-0411", ["ใบเสร็จ", "Receipt", "小票"], "1,290"]],
  [["CN-0031", ["ลดหนี้", "Credit", "贷记"], "−1,290"], ["CN-0030", ["ลดหนี้", "Credit", "贷记"], "−590"]],
  [["QT-0107", ["เสนอราคา", "Quote", "报价"], "48,500"], ["QT-0106", ["เสนอราคา", "Quote", "报价"], "9,900"]],
  [["TF-2211", ["โอนย้าย", "Transfer", "调拨"], "10"], ["TF-2209", ["โอนย้าย", "Transfer", "调拨"], "4"]],
];
function DocsDemo({ on }: { on: number }) {
  return (
    <Frame title={<X t={["ศูนย์เอกสาร", "Document Center", "文档中心"]} />}>
      <TabBar items={DOC_TYPES} on={on} />
      <Grid head={[["เลขที่", "No.", "编号"], ["ประเภท", "Type", "类型"], ["ยอด/จำนวน", "Amount/qty", "金额/数量"]]} rows={DOC_ROWS[on]} />
    </Frame>);
}

// ═════════ เมนูหน้าร้าน (POS) ═════════
function PosMenu({ group }: { group: number }) {
  const tx = useTx();
  const G: T3[][] = [
    [["แดชบอร์ด", "Dashboard", "仪表板"], ["งานของฉัน", "My work", "我的工作"], ["ขายสินค้า", "Sell", "销售"], ["ตรวจรายการรับชำระ", "Checkout recovery", "收款核查"]],
    [["รายการบิล", "Orders", "订单"], ["พักบิล", "Held Orders", "挂单"], ["คืน / เปลี่ยนสินค้า", "Return / Exchange", "退换货"], ["รอรับของ", "Pickups", "待取货"], ["ใบเสนอราคา", "Quotation", "报价单"]],
    [["สต๊อกสินค้า", "Inventory", "库存"], ["โอนย้ายสินค้า", "Stock transfer", "调拨"], ["รับสินค้าเข้า", "Goods Receipt", "入库收货"], ["นับสต๊อก", "Stock count", "盘点"], ["ปรับสต๊อก", "Stock Adjustment", "库存调整"]],
  ];
  return (
    <Frame title={<X t={["แถบเมนูหน้าร้าน", "Store-front menu bar", "门店菜单栏"]} />}>
      <div className="flex flex-wrap gap-1">{G.flatMap((g, gi) => g.map((t, i) => <span key={`${gi}-${i}`} className={`px-1.5 py-0.5 rounded-md text-[10.5px] ${gi === group ? "bg-brand text-white font-medium" : "bg-surface2 text-muted opacity-60"}`}>{tx(t)}</span>))}</div>
    </Frame>);
}
const PosHolds = () => (
  <Frame title={<TabBar items={[["ขายก่อน · รอปิดบิล", "Sell now · close later", "先售 · 待结单"], ["พักตะกร้าทั่วไป (2)", "Held carts (2)", "挂单购物车 (2)"]]} on={1} />}>
    <div className="grid grid-cols-3 gap-1 text-[10px]">
      <span className="rounded-md border border-line bg-surface px-1.5 py-1"><X t={["บิลที่พัก", "Held", "挂单"]} /> <b>2</b></span>
      <span className="rounded-md border border-line bg-surface px-1.5 py-1"><X t={["มูลค่ารอขาย", "Value", "待售"]} /> <b>฿12,860</b></span>
      <span className="rounded-md border border-danger/40 bg-surface px-1.5 py-1 text-danger"><X t={["ค้างเกิน 24 ชม.", "Over 24h", "超24小时"]} /> <b>1</b></span>
    </div>
    <div className="grid grid-cols-[auto_1fr_auto_auto] gap-x-2 text-[9.5px] text-muted px-2"><span><X t={["อายุ", "Age", "时长"]} /></span><span><X t={["ชื่อบิล · ขาดอะไร", "Label · missing", "名称 · 缺少"]} /></span><span><X t={["ยอด", "Total", "金额"]} /></span><span><X t={["ทำต่อ", "Next step", "下一步"]} /></span></div>
    <Row hl><Pill tone="warn">5h</Pill><span className="flex-1 min-w-0 truncate"><X t={["ตะกร้า #2 · ยังไม่รับเงิน — รับที่หน้าขาย", "Cart #2 · not paid — pay at sell screen", "购物车 #2 · 未收款 — 在销售页收款"]} /></span><b className="text-[10.5px]">฿8,270</b><Btn primary><X t={["เรียกกลับมาขาย", "Resume sale", "恢复销售"]} /></Btn></Row>
    <Row><Pill tone="danger">1d 2h</Pill><span className="flex-1 min-w-0 truncate"><X t={["คุณสมชาย · ยังไม่ระบุลูกค้า", "Somchai · no customer yet", "Somchai · 未指定客户"]} /></span><b className="text-[10.5px]">฿4,590</b><Btn><X t={["เรียกกลับมาขาย", "Resume sale", "恢复销售"]} /></Btn></Row>
    <p className="text-[10px] text-muted"><X t={["ป้ายอายุ: เกิน 4 ชม. ส้ม · เกิน 24 ชม. แดง · ตะกร้าหน้าขายมีของอยู่ ปุ่มจะเปลี่ยนเป็น “ยืนยันแทนที่”", "Age chip: over 4h amber · over 24h red · if the sell cart has items the button becomes “Replace cart”", "时长标签：超过4小时橙 · 超过24小时红 · 销售页购物车有商品时按钮变为「确认替换」"]} /></p>
  </Frame>);

export const TAB_DEMOS: Record<string, ComponentType> = {
  "tab-menu-overview": () => <MenuDemo sec={0} />,
  "tab-menu-sales": () => <MenuDemo sec={1} />,
  "tab-menu-ops": () => <MenuDemo sec={2} />,
  "tab-menu-docs": () => <MenuDemo sec={3} />,
  "tab-menu-control": () => <MenuDemo sec={4} />,
  "tab-hub-bar": HubBar,
  "tab-sales-bills": SalesBills,
  "tab-sales-overview": SalesOverview,
  "tab-sales-branch": SalesBranch,
  "tab-sales-brand": SalesBrand,
  "tab-sales-product": SalesProduct,
  "tab-sales-staff": SalesStaff,
  "tab-sales-compare": SalesCompare,
  "tab-fin-overview": FinOverview,
  "tab-pay-devices": PayDevices,
  "tab-pay-mdr": PayMdr,
  "tab-pay-txns": PayTxns,
  "tab-pay-recon": PayRecon,
  "tab-periods": Periods,
  "tab-promo-manage": PromoManage,
  "tab-promo-usage": PromoUsage,
  "tab-promo-discounts": PromoDiscounts,
  "tab-promo-display": PromoDisplay,
  "tab-cust-dashboard": CustDash,
  "tab-cust-crm": CustCrm,
  "tab-cust-list": CustList,
  "tab-cust-followup": CustFollow,
  "tab-loy-earn": LoyEarn,
  "tab-loy-rules": LoyRules,
  "tab-loy-expiring": LoyExpiring,
  "tab-stock-overview": StockOverview,
  "tab-stock-branches": StockBranches,
  "tab-stock-products": StockProducts,
  "tab-stock-ledger": StockLedger,
  "tab-stock-advice": StockAdvice,
  "tab-stock-movement": StockMovement,
  "tab-stock-serials": StockSerialPage,
  "tab-prod-catalog": ProdCatalog,
  "tab-prod-sheet": ProdSheet,
  "tab-prod-period": ProdPeriod,
  "tab-prod-history": ProdHistory,
  "tab-prod-branchstock": ProdBranchStock,
  "tab-prod-commission": ProdCommission,
  "tab-prod-film": ProdFilm,
  "tab-work-sales": WorkSales,
  "tab-work-today": WorkToday,
  "tab-work-list": WorkList,
  "tab-work-calendar": WorkCal,
  "tab-learn-me": LearnMe,
  "tab-learn-team": LearnTeam,
  "tab-learn-review": LearnReview,
  "tab-learn-assign": LearnAssign,
  "tab-learn-bank": LearnBank,
  "tab-learn-groups": LearnGroups,
  "tab-users-list": UsersList,
  "tab-users-matrix": UsersMatrix,
  "tab-users-activity": UsersActivity,
  "tab-users-shares": UsersShares,
  "tab-users-audit": UsersAudit,
  "tab-org-folders": OrgFolders,
  "tab-org-chart": OrgChart,
  "tab-org-approvals": OrgApprovals,
  "tab-ow-match": OwMatch,
  "tab-ow-flows": OwFlows,
  "tab-ow-setup": OwSetup,
  "tab-cs-steps": CatalogSync,
  "tab-dv-tabs": Dataverse,
  "tab-sys-status": SysStatus,
  "tab-docs-all": () => <DocsDemo on={0} />,
  "tab-docs-receipt": () => <DocsDemo on={1} />,
  "tab-docs-credit": () => <DocsDemo on={2} />,
  "tab-docs-quote": () => <DocsDemo on={3} />,
  "tab-docs-transfer": () => <DocsDemo on={4} />,
  "tab-pos-sell": () => <PosMenu group={0} />,
  "tab-pos-bills": () => <PosMenu group={1} />,
  "tab-pos-stock": () => <PosMenu group={2} />,
  "tab-pos-holds": PosHolds,
};
