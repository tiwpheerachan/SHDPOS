"use client";
// ตัวอย่างหน้าจอ (ข้อมูลสมมติ) สำหรับคู่มือ "ตารางนับสต๊อก" (หลังบ้าน) และ "รอบนับตามตาราง" (หน้าร้าน)
//   ใช้เมื่อยังไม่มีตาราง/รอบจริง หรือในโหมดพาทำที่กดเริ่มนับจริงไม่ได้ — ชิ้นส่วนพื้นฐานอยู่ใน ./kit.tsx
import type { ComponentType, ReactNode } from "react";
import { Camera } from "lucide-react";
import type { T3 } from "@/lib/guide/types";
import { Frame, Pill, Btn, Row, useTx } from "./kit";

function X({ t }: { t: T3 }) { const tx = useTx(); return <>{tx(t)}</>; }
function Note({ children }: { children: T3 }) { const tx = useTx(); return <p className="text-[10.5px] text-muted">{tx(children)}</p>; }
function Chip({ on, children }: { on?: boolean; children: ReactNode }) {
  return <span className={`inline-flex items-center h-5 px-1.5 rounded-md border text-[10px] ${on ? "bg-brand text-white border-brand" : "border-line bg-surface"}`}>{children}</span>;
}

const WD: T3[] = [["จ.", "Mon", "周一"], ["อ.", "Tue", "周二"], ["พ.", "Wed", "周三"], ["พฤ.", "Thu", "周四"], ["ศ.", "Fri", "周五"], ["ส.", "Sat", "周六"], ["อา.", "Sun", "周日"]];

// ── หลังบ้าน: ฟอร์มตั้งตารางนับ (ถามทีละข้อ) ──
function PlanForm() {
  const N = ({ n }: { n: number }) => <span className="h-4 w-4 shrink-0 rounded-full bg-brand text-white grid place-items-center text-[9px] font-bold">{n}</span>;
  return (
    <Frame title={<X t={["ตั้งตารางนับ — ตอบ 5 ข้อ", "New count schedule — 5 questions", "新建盘点计划 — 5 题"]} />}>
      <div className="flex items-center gap-1.5"><N n={1} /><b><X t={["นับอะไร", "What to count", "盘点什么"]} /></b></div>
      <div className="grid grid-cols-3 gap-1">
        {([["นับกล่อง", "Box count", "按箱"], ["นับ SN", "SN count", "SN 盘点"], ["ให้พนักงานเลือก", "Staff choose", "员工选择"]] as T3[]).map((t, i) => (
          <span key={i} className={`rounded-lg border px-1.5 py-1 text-[10.5px] ${i === 0 ? "border-brand bg-brand/[0.06] font-semibold" : "border-line"}`}><X t={t} /></span>))}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap"><N n={2} /><b><X t={["สาขาไหน", "Which branches", "哪些门店"]} /></b><Chip on><X t={["ทุกสาขา (30)", "All branches (30)", "全部门店（30）"]} /></Chip><Chip>Dreame 10</Chip><Chip>Anker 11</Chip></div>
      <div className="flex items-center gap-1.5 flex-wrap"><N n={3} /><b><X t={["บ่อยแค่ไหน", "How often", "多久一次"]} /></b>
        <Chip on><X t={["ทุกวัน", "Every day", "每天"]} /></Chip><Chip><X t={["ทุกสัปดาห์", "Every week", "每周"]} /></Chip><Chip><X t={["ทุก 2 สัปดาห์", "Every 2 weeks", "每 2 周"]} /></Chip><Chip><X t={["ทุกเดือน", "Every month", "每月"]} /></Chip><Chip><X t={["กำหนดเอง", "Custom", "自定义"]} /></Chip></div>
      <div className="flex items-center gap-1.5 flex-wrap"><N n={4} /><b><X t={["เวลาไหน", "What time", "什么时间"]} /></b><Chip on>20:00</Chip><Chip on><X t={["2 ชม.", "2 h", "2 小时"]} /></Chip><span className="text-[10px] text-muted"><X t={["ต้องเสร็จ 22:00", "due 22:00", "截止 22:00"]} /></span></div>
      <div className="flex items-center gap-1.5"><N n={5} /><b><X t={["ตั้งชื่อ", "Name it", "命名"]} /></b><span className="text-[10.5px] truncate"><X t={["นับกล่อง ประจำวัน (ทุกสาขา)", "Box count daily (All branches)", "按箱盘点 每日（全部门店）"]} /></span></div>
      <Row><span className="text-muted"><X t={["ตั้งค่าเพิ่มเติม ▾ ค่าแนะนำ: ทั้งสาขา · ขายต่อได้ · Blind · ไม่บังคับรูป", "More settings ▾ Defaults: whole branch · cut-off · blind · no photo", "更多设置 ▾ 默认：全店 · 不冻结 · 盲盘 · 不拍照"]} /></span></Row>
      <div className="rounded-lg bg-brand/[0.06] border border-brand/20 px-2 py-1">
        <p className="font-semibold text-[10.5px]"><X t={["นับกล่อง · ทุกวัน 20:00–22:00 · ทุกสาขา (30)", "Box count · Daily 20:00–22:00 · All branches (30)", "按箱盘点 · 每天 20:00–22:00 · 全部门店（30）"]} /></p>
        <p className="text-[10px] text-muted"><X t={["6 รอบถัดไป: อ. 08/12 · พ. 09/12 · พฤ. 10/12 …", "Next 6: Tue 08/12 · Wed 09/12 · Thu 10/12 …", "接下来 6 轮：周二 08/12 · 周三 09/12 · 周四 10/12 …"]} /></p>
      </div>
      <div className="flex justify-end"><Btn primary hl><X t={["บันทึก", "Save", "保存"]} /></Btn></div>
    </Frame>);
}

// ── หลังบ้าน: ปฏิทินรอบนับรายเดือน ──
type CTone = "ok" | "diff" | "miss" | "act" | "up" | "ghost";
const CT: Record<CTone, string> = { ok: "bg-ok/12 border-ok/30 text-ok", diff: "bg-warn/14 border-warn/35 text-warn", miss: "bg-danger/12 border-danger/35 text-danger", act: "bg-sky-100 border-sky-300 text-sky-800", up: "bg-surface border-line", ghost: "border-dashed border-line text-muted" };
function CChip({ tone, t }: { tone: CTone; t: T3 }) { return <span className={`block rounded border px-1 text-[9px] leading-[14px] truncate ${CT[tone]}`}><X t={t} /></span>; }
function Rounds() {
  const cells: [number, [CTone, T3][], string?][] = [
    [7, [["ok", ["กล่อง 30/30 ✓", "Box 30/30 ✓", "按箱 30/30 ✓"]]]],
    [8, [["diff", ["กล่อง 30/30 · ต่าง 3", "Box 30/30 · 3 diff", "按箱 30/30 · 差异 3"]], ["ok", ["SN 30/30 ✓", "SN 30/30 ✓", "SN 30/30 ✓"]]]],
    [9, [["miss", ["กล่อง 28/30 · พลาด 2", "Box 28/30 · 2 missed", "按箱 28/30 · 漏 2"]]]],
    [10, [["act", ["กล่อง 12/30 · รออนุมัติ 5", "Box 12/30 · 5 to approve", "按箱 12/30 · 待审 5"]]], "today"],
    [11, [["up", ["กล่อง · 30 สาขา", "Box · 30 br.", "按箱 · 30 店"]]]],
    [12, [["up", ["กล่อง · 30 สาขา", "Box · 30 br.", "按箱 · 30 店"]]]],
    [13, [["ghost", ["กล่อง · ตามแผน", "Box · planned", "按箱 · 计划中"]]]],
  ];
  return (
    <Frame title={<X t={["รอบนับ (ปฏิทิน) · ธันวาคม", "Rounds (calendar) · December", "轮次（日历）· 十二月"]} />}>
      <div className="grid grid-cols-5 gap-1">
        {([["รอบเดือนนี้ 780", "Rounds 780", "本月 780"], ["เสร็จ 210", "Done 210", "完成 210"], ["มีผลต่าง 3", "Diff 3", "差异 3"], ["พลาด 2", "Missed 2", "漏盘 2"], ["รอถึงวัน 540", "Upcoming 540", "待进行 540"]] as T3[]).map((t, i) => (
          <span key={i} className={`rounded-lg border px-1 py-0.5 text-[9.5px] text-center ${i === 2 ? "border-warn/40 text-warn" : i === 3 ? "border-danger/40 text-danger" : "border-line"}`}><X t={t} /></span>))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {WD.map((t, i) => <span key={i} className="text-[9.5px] text-muted px-0.5"><X t={t} /></span>)}
        {cells.map(([d, chips, flag]) => (
          <div key={d} className={`min-h-[58px] rounded-md border p-0.5 space-y-0.5 ${flag ? "border-brand ring-1 ring-brand bg-brand/[0.05]" : "border-line bg-surface"}`}>
            <span className={`text-[9.5px] tabular-nums ${flag ? "font-bold text-brand" : ""}`}>{d}</span>
            {chips.map(([tone, t], i) => <CChip key={i} tone={tone} t={t} />)}
          </div>))}
      </div>
      <Note>{["เขียว ตรงครบ · เหลือง มีผลต่าง · แดง พลาด · ฟ้า กำลังนับ/รออนุมัติ · เส้นประ ตามแผน — กดวันเพื่อดูรายสาขา", "Green match · amber differences · red missed · blue counting/to approve · dashed planned — tap a day for branches", "绿 一致 · 黄 差异 · 红 漏盘 · 蓝 盘点中/待审 · 虚线 计划中 — 点日期看各门店"]}</Note>
    </Frame>);
}

// ── แผงรายวัน: แท็บสถานะ + แถวละบรรทัด ──
function Day() {
  const tabs: [T3, number, boolean?][] = [[["ทั้งหมด", "All", "全部"], 30, true], [["ยังไม่เริ่ม", "Not started", "未开始"], 4], [["รออนุมัติ", "To approve", "待审批"], 2], [["ตรงครบ ✓", "Match ✓", "一致 ✓"], 21], [["มีผลต่าง", "Differences", "有差异"], 2], [["พลาด", "Missed", "漏盘"], 1]];
  const rows: [string, T3, "ok" | "warn" | "danger" | "sky", string, T3, string][] = [
    ["Dreame Siam", ["เลยเวลา", "Missed", "逾期"], "danger", "—", ["", "", ""], ""],
    ["Anker Central", ["อนุมัติแล้ว", "Approved", "已审批"], "ok", "Nok 20:05", ["ต่าง 3 รายการ −2 +1 · −฿1,180", "3 lines differ −2 +1 · −฿1,180", "差异 3 项 −2 +1 · −฿1,180"], "2"],
    ["70mai Rangsit", ["อนุมัติแล้ว", "Approved", "已审批"], "ok", "Beam 20:12", ["✓ ตรงครบ", "✓ All match", "✓ 全部一致"], "1"],
    ["Dreame Mega", ["รออนุมัติ", "To approve", "待审批"], "sky", "Mint 20:30", ["✓ ตรงครบ", "✓ All match", "✓ 全部一致"], "0"],
  ];
  return (
    <Frame title={<X t={["พ. 09/12/2026 · 30 รอบ", "Wed 09/12/2026 · 30 rounds", "周三 09/12/2026 · 30 轮"]} />}>
      <div className="flex flex-wrap gap-1">{tabs.map(([t, n, on], i) => <Chip key={i} on={on}><X t={t} /> {n}</Chip>)}</div>
      <div className="rounded-lg border border-line divide-y divide-line bg-surface">
        {rows.map(([b, st, tone, who, diff, ph], i) => (
          <div key={i} className={`flex items-center gap-1.5 px-1.5 py-1 text-[10.5px] ${tone === "danger" ? "bg-danger/5" : ""}`}>
            <span className="w-3 h-3 rounded border border-line shrink-0" />
            <b className="w-20 truncate">{b}</b><Pill tone={tone}><X t={st} /></Pill>
            <span className="w-14 truncate text-muted">{who}</span>
            <span className={`flex-1 truncate ${i === 1 ? "text-warn font-semibold" : "text-ok"}`}><X t={diff} /></span>
            {ph ? <span className="text-muted inline-flex items-center gap-0.5"><Camera size={9} />{ph}</span> : null}
            <span className={`px-1 rounded ${i === 0 ? "ring-2 ring-brand animate-pulse" : ""}`}>⋯</span>
          </div>))}
      </div>
      <Note>{["กดแถว = รายละเอียดรอบนับ · ⋯ / คลิกขวา = เลื่อน · ขยายเวลา · ปรับเวลา · ยกเลิก · ประวัติ (หัวหน้า) · ติ๊กหลายแถว = ทำพร้อมกัน", "Tap a row = round detail · ⋯ / right-click = move · extend · set time · cancel · history (leaders) · tick rows = bulk", "点击行 = 轮次详情 · ⋯ / 右键 = 改期 · 延长 · 调整时间 · 取消 · 历史（主管）· 勾选多行 = 批量"]}</Note>
    </Frame>);
}

// ── รายละเอียดรอบนับ: หัวรอบ + รูป + รายสินค้า ──
function Detail() {
  const rows: [string, string, number, number, number, string, number][] = [
    ["MOVA-Z200", "Mova Z200", 28, 28, 28, "Nok 20:11", 0],
    ["RLZ72CE-1", "Robot X40", 10, 9, 8, "Nok 20:14", -2],
    ["PS850", "Blender PS850", 10, 10, 11, "Beam 20:20", 1],
  ];
  return (
    <Frame title={<span className="flex items-center gap-1 flex-wrap">Anker Central <Pill tone="sky"><X t={["รออนุมัติ", "To approve", "待审批"]} /></Pill></span>}>
      <div className="grid grid-cols-3 gap-1 text-[10px]">
        <span><span className="text-muted block"><X t={["แบบนับ", "Type", "类型"]} /></span><X t={["นับกล่อง", "Box count", "按箱"]} /></span>
        <span><span className="text-muted block"><X t={["ผู้เริ่ม", "Started", "开始"]} /></span>Nok · 20:05</span>
        <span><span className="text-muted block"><X t={["ส่งตรวจ", "Submitted", "提交"]} /></span>Nok · 20:41</span>
      </div>
      <div className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="w-9 h-9 rounded-md bg-surface2 border border-line grid place-items-center text-muted"><Camera size={11} /></span>)}</div>
      <div className="flex flex-wrap gap-1"><Chip><X t={["ทั้งหมด 30", "All 30", "全部 30"]} /></Chip><Chip on><X t={["เฉพาะที่ต่าง 2", "Differences 2", "仅差异 2"]} /></Chip><Chip><X t={["ยังไม่นับ 0", "Not counted 0", "未盘 0"]} /></Chip><Chip><X t={["ข้าม 1", "Skipped 1", "跳过 1"]} /></Chip></div>
      <div className="rounded-lg border border-line overflow-hidden">
        <table className="w-full text-[10px]">
          <thead className="bg-surface2/80"><tr>{([["สินค้า", "Product", "商品"], ["ระบบ", "System", "系统"], ["คลังกลาง", "Central", "中央仓"], ["นับได้", "Counted", "实盘"], ["ต่าง", "Diff", "差异"], ["ผู้นับ", "By", "盘点人"]] as T3[]).map((h, i) => <th key={i} className="text-left font-semibold px-1 py-0.5"><X t={h} /></th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i} className={`border-t border-line ${r[6] ? "bg-warn/5" : "bg-surface"}`}>
              <td className="px-1 py-0.5">{r[1]}</td><td className="px-1 tabular-nums">{r[2]}</td><td className="px-1 tabular-nums">{r[3]}</td>
              <td className="px-1 tabular-nums font-semibold">{r[4]}</td><td className={`px-1 tabular-nums ${r[6] < 0 ? "text-danger font-semibold" : r[6] > 0 ? "text-warn font-semibold" : "text-muted"}`}>{r[6] > 0 ? `+${r[6]}` : r[6] < 0 ? `−${-r[6]}` : "0"}</td>
              <td className="px-1 text-muted">{r[5]}</td>
            </tr>))}</tbody>
        </table>
      </div>
      <div className="flex justify-between"><Btn>Excel</Btn><Btn primary hl><X t={["เปิดหน้ารอบนับ", "Open count page", "打开盘点页"]} /></Btn></div>
    </Frame>);
}

// ── หน้าร้าน: กระดานรอบนับ ──
function Board() {
  return (
    <Frame title={<X t={["งานของฉัน › รอบนับสต๊อก", "My work › Stock counts", "我的工作 › 盘点轮次"]} />}>
      <p className="text-[10px] font-semibold text-brand"><X t={["ตอนนี้ · 2", "NOW · 2", "现在 · 2"]} /></p>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg border border-danger/40 bg-surface p-1.5 space-y-1">
          <p className="font-semibold truncate"><X t={["นับประจำสัปดาห์", "Weekly count", "每周盘点"]} /> <Pill tone="danger"><X t={["เลยเวลา", "Overdue", "逾期"]} /></Pill></p>
          <p className="text-danger text-[10.5px] font-semibold"><X t={["เลยมา 25 นาที", "25 min overdue", "已超时 25 分钟"]} /></p>
          <p className="text-[10px] text-muted"><X t={["ให้เลือกตอนเริ่ม · 0 รูป · ต้องแนบรูป", "Choose at start · 0 photos · photo required", "开始时选择 · 0 张 · 须附照片"]} /></p>
          <p className="text-[10px] text-muted"><X t={["ยังไม่มีใครรับ — คนแรกที่กดเริ่มเป็นผู้รับผิดชอบ", "Nobody yet — first to start owns it", "尚无人负责 — 先开始者负责"]} /></p>
          <Btn primary hl><X t={["เริ่มนับ", "Start count", "开始盘点"]} /></Btn>
        </div>
        <div className="rounded-lg border border-brand/30 bg-surface p-1.5 space-y-1">
          <p className="font-semibold truncate"><X t={["นับหมวดมือถือ", "Phones count", "手机盘点"]} /> <Pill tone="sky"><X t={["กำลังนับ", "Counting", "盘点中"]} /></Pill></p>
          <p className="text-[10.5px] font-medium"><X t={["เหลือ 1 ชม. 10 นาที", "1h 10m left", "剩余 1 小时 10 分"]} /></p>
          <p className="text-[10px] text-muted"><X t={["Nok รับรอบนี้ · 20:05 · ช่วยนับได้", "Taken by Nok · 20:05 · you can help", "Nok 负责 · 20:05 · 可协助"]} /></p>
          <div className="h-1.5 rounded-full bg-surface2 overflow-hidden"><i className="block h-full w-3/5 bg-brand" /></div>
          <Btn primary><X t={["นับต่อ", "Continue", "继续盘点"]} /></Btn>
        </div>
      </div>
      <p className="text-[10px] font-semibold text-warn"><X t={["รออนุมัติ · 1", "AWAITING APPROVAL · 1", "待审批 · 1"]} /></p>
      <p className="text-[10px] font-semibold text-muted"><X t={["ใกล้ถึง · 1 — เริ่มในอีก 3 ชม. (เริ่มก่อนได้สูงสุด 12 ชม.)", "UPCOMING · 1 — starts in 3h (can start up to 12h early)", "即将开始 · 1 — 3 小时后（最多可提前 12 小时）"]} /></p>
    </Frame>);
}

// ── หน้าร้าน: เลือกวิธีนับ ──
function Choose() {
  return (
    <Frame title={<X t={["เลือกวิธีนับ", "Choose how to count", "选择盘点方式"]} />}>
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg border border-line p-1.5 space-y-0.5"><p className="font-semibold"><X t={["นับแบบกล่อง", "Box count", "按箱盘点"]} /></p>
          <p className="text-[10px]"><X t={["เร็ว · กรอกจำนวน 1 กล่อง = 1 ชิ้น", "Fast · enter qty, 1 box = 1 unit", "快速 · 1箱=1件"]} /></p>
          <p className="text-[10px] text-warn"><X t={["สินค้ามี SN: เห็นผลต่าง แต่ไม่ปรับยอด", "Serial items: variance shown, not posted", "序列号商品：显示差异不调整"]} /></p></div>
        <div className="rounded-lg border border-brand bg-brand/[0.06] p-1.5 space-y-0.5"><p className="font-semibold"><X t={["นับแบบ SN", "Serial count", "序列号盘点"]} /></p>
          <p className="text-[10px]"><X t={["ละเอียด · สแกนทุกเครื่อง รู้ว่าเครื่องไหนหาย/เกิน", "Detailed · scan every unit to see which is missing/extra", "详细 · 逐台扫描"]} /></p>
          <p className="text-[10px] text-muted"><X t={["สินค้าไม่มี SN ยังกรอกจำนวน", "Non-serial items still by qty", "非序列号仍按数量"]} /></p></div>
      </div>
    </Frame>);
}

// ── หน้าร้าน: หน้ารอบนับ (หัวจอ + คอลัมน์ใหม่) ──
function Sheet() {
  const head: T3[] = [["สินค้า", "Product", "商品"], ["ระบบ", "System", "系统"], ["คลังกลาง", "Central WH", "中央仓"], ["นับได้", "Counted", "实盘"], ["ผู้นับ · เวลา", "By · time", "盘点人 · 时间"], ["รูป", "Photo", "照片"]];
  const rows: [string, string, string, string, string, string, boolean][] = [
    ["Robot X40 (SN)", "5", "4", "5", "Nok · 20:11", "1", true],
    ["Cable USB-C", "12", "12", "12", "Nok · 20:14", "—", false],
    ["Filter set", "8", "8", "7", "Beam · 20:20", "2", true],
  ];
  return (
    <Frame title={<span className="flex items-center gap-1 flex-wrap">CNT-0412 <Pill tone="brand"><X t={["นับแบบกล่อง", "Box count", "按箱"]} /></Pill><Pill tone="warn"><X t={["นับประจำสัปดาห์ · เหลือ 40 นาที", "Weekly count · 40 min left", "每周盘点 · 剩 40 分钟"]} /></Pill></span>}>
      <div className="rounded-lg border border-warn/30 bg-warn/5 px-2 py-1 text-[10.5px] flex items-center gap-1"><X t={["รูปหลักฐาน (3) · ตารางนี้บังคับแนบรูป", "Photo evidence (3) · required by schedule", "照片证据 (3) · 必须附照片"]} /><span className="ml-auto"><Btn primary><X t={["ถ่ายรูป", "Take photo", "拍照"]} /></Btn></span></div>
      <div className="rounded-lg border border-line overflow-hidden">
        <table className="w-full text-[10.5px]">
          <thead className="bg-surface2/80"><tr>{head.map((h, i) => <th key={i} className="text-left font-semibold px-1.5 py-1 whitespace-nowrap"><X t={h} /></th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i} className="border-t border-line bg-surface">
              <td className="px-1.5 py-1 whitespace-nowrap">{r[0]}{i === 0 ? <span className="block text-[9.5px] text-warn"><X t={["นับแบบกล่อง: SN ไม่ปรับยอดอัตโนมัติ", "Box count: SN not auto-posted", "按箱：SN 不自动调整"]} /></span> : null}</td>
              <td className="px-1.5 py-1 tabular-nums">{r[1]}</td>
              <td className="px-1.5 py-1 tabular-nums"><span className={r[6] ? "px-1 rounded bg-warn/15 text-warn font-semibold" : ""}>{r[2]}</span></td>
              <td className="px-1.5 py-1 tabular-nums font-semibold">{r[3]}</td>
              <td className="px-1.5 py-1 text-muted whitespace-nowrap">{r[4]}</td>
              <td className="px-1.5 py-1"><span className="inline-flex items-center gap-0.5"><Camera size={10} />{r[5]}</span></td>
            </tr>))}</tbody>
        </table>
      </div>
      <Note>{["ช่องสีส้ม = ยอดนับ / POS / คลังกลาง ไม่ตรงกัน · กดกล้องในแถวเพื่อแนบรูปรายสินค้า", "Orange = counted / POS / central don't match · tap the camera in a row to attach a photo of that item", "橙色 = 实盘/POS/中央仓不一致 · 点行内相机为该商品拍照"]}</Note>
      <div className="flex justify-end"><Btn primary hl><X t={["ส่งตรวจ", "Submit", "提交"]} /></Btn></div>
    </Frame>);
}

// ── หน้าร้าน: ยืนยันส่งผลนับ ──
function Confirm() {
  return (
    <Frame title={<X t={["ยืนยันส่งผลนับ", "Confirm submission", "确认提交"]} />}>
      <Row><span className="h-6 w-6 rounded-full bg-brand/20 grid place-items-center text-[10px] font-bold">N</span><span><span className="block text-[10px] text-muted"><X t={["ยืนยันส่งผลนับโดย", "Submitted by", "提交人"]} /></span><b>Nok Siriporn</b> <span className="text-muted">· 14/12 20:41</span></span></Row>
      <Row><X t={["CNT-0412 · นับแบบกล่อง · นับแล้ว 42 / 42 รายการ · รูปหลักฐาน 3 รูป", "CNT-0412 · Box count · 42 / 42 lines · 3 photos", "CNT-0412 · 按箱 · 已盘 42 / 42 · 3 张照片"]} /></Row>
      <Note>{["ชื่อและเวลาบันทึกจากบัญชีที่ล็อกอินอยู่ — ไม่ต้องเซ็นชื่อ", "Name and time come from the logged-in account — no signature needed", "姓名与时间取自登录账户 — 无需签名"]}</Note>
      <div className="flex justify-end gap-1"><Btn><X t={["กลับไปนับต่อ", "Back", "返回"]} /></Btn><Btn primary hl><X t={["ยืนยันส่งตรวจ", "Confirm & submit", "确认提交"]} /></Btn></div>
    </Frame>);
}

export const COUNT_DEMOS: Record<string, ComponentType> = {
  "count-plan": PlanForm,
  "count-rounds": Rounds,
  "count-day": Day,
  "count-detail": Detail,
  "count-board": Board,
  "count-choose": Choose,
  "count-sheet": Sheet,
  "count-confirm": Confirm,
};
