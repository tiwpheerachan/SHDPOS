import type { GuideTopic } from "../types";

// =====================================================================
// AI & แดชบอร์ด — หลักสูตรเต็ม (เจ้าของเน้นว่าสำคัญมาก: ให้ทีมใช้เป็นจริง)
//   หน้าหลัก /admin/insights (สิทธิ์ report.employee_perf) · AI คืน "สเปก" เท่านั้น เบราว์เซอร์คำนวณจากข้อมูลจริง
//   ไม่ซ้ำกับหัวข้อ "report-ai-dashboard" ใน sales.ts (นั่นคือทัวร์สั้น) — ที่นี่ลงลึกทีละทักษะ
// =====================================================================

const P = "report.employee_perf";
const PAGE = "/admin/insights";

// คำบอกช่วงเวลา (ใช้ในขั้นฝึกพิมพ์)
const TIME = "(วันนี้|เมื่อวาน|สัปดาห์|อาทิตย์|เดือน|ปีนี้|ปีที่แล้ว|ไตรมาส|\\d{1,3}\\s*วัน|ช่วงนี้|ช่วงก่อน|today|yesterday|week|month|year|quarter|\\d+\\s*days|今天|昨天|周|月|年|季度|\\d+\\s*天)";
const MEASURE = "(ยอด|บิล|ชิ้น|ส่วนลด|กำไร|ขายดี|รายได้|sales|revenue|bill|units|discount|profit|销售|单|件|折扣|利润)";
const DIM = "(สาขา|แบรนด์|พนักงาน|สินค้า|หมวด|ช่องทาง|วิธีชำระ|วันในสัปดาห์|ชั่วโมง|รายวัน|รายสัปดาห์|รายเดือน|branch|brand|staff|product|category|channel|payment|weekday|hour|门店|品牌|员工|商品|类别|渠道|支付|星期|小时)";

export const AI: GuideTopic[] = [
  // ─────────────────────────────── 1 ───────────────────────────────
  {
    id: "ai-intro",
    group: "ai",
    title: ["รู้จักผู้ช่วย AI และความปลอดภัยของข้อมูล", "Meet the AI assistant & how your data stays safe", "认识 AI 助手与数据安全"],
    summary: ["AI ช่วยอะไรได้ ตัวเลขมาจากไหน ข้อมูลอะไรถูกส่งออกไป และอะไรไม่ถูกส่ง", "What the AI does, where the numbers come from, and what is (and isn't) sent out", "AI 能做什么、数字从哪来、哪些数据会发送出去、哪些不会"],
    pages: [PAGE],
    start: PAGE,
    minutes: 4,
    perm: P,
    steps: [
      {
        title: ["ผู้ช่วย AI ทำอะไรให้เราได้", "What the AI assistant does", "AI 助手能做什么"],
        body: ["ถามเป็นภาษาคน เช่น “สาขาไหนยอดตก และตกเพราะอะไร” แล้วได้แดชบอร์ดที่มีตัวเลข KPI กราฟ ตาราง บทสรุป และข้อสังเกตพร้อมหลักฐาน\nใช้ได้กับยอดขาย สินค้า สต๊อก และกลุ่มลูกค้า — ไม่ต้องรู้สูตร ไม่ต้องทำ Excel เอง", "Ask in plain words, e.g. “Which branches dropped and why?”, and get a dashboard with KPIs, charts, tables, a summary and evidence-backed insights.\nWorks on sales, products, stock and customer segments — no formulas or Excel needed.", "用日常语言提问，如「哪些门店下滑、为什么」，即可得到含 KPI、图表、表格、摘要和有依据洞察的仪表盘。\n适用于销售、商品、库存和客户分群 — 无需公式或 Excel。"],
        tip: ["ไม่แน่ใจว่าจะถามอะไร? เริ่มจากแม่แบบก่อน — ได้แดชบอร์ดทันที แล้วค่อยถาม AI ต่อจากตรงนั้น", "Not sure what to ask? Start from a template — you get a dashboard instantly, then follow up with the AI.", "不确定问什么？先用模板立即得到仪表盘，再让 AI 继续深入。"],
      },
      {
        title: ["AI ไม่ได้ “คิดตัวเลขเอง”", "The AI does not invent numbers", "AI 不会自己「编」数字"],
        body: ["AI ทำหน้าที่ออกแบบ “คำสั่งคำนวณ” (ใช้ข้อมูลชุดไหน ตัวชี้วัดอะไร แยกตามอะไร กรองอะไร) แล้วเบราว์เซอร์ของเราเป็นคนคำนวณจากข้อมูลจริง\nก่อนแสดงผล ระบบตรวจทุกการ์ดด้วยข้อมูลจริงอีกรอบ การ์ดที่คำนวณไม่ได้จะถูกส่งกลับให้ AI แก้", "The AI only designs the calculation (which dataset, measure, breakdown, filters). Your browser computes the numbers from real data.\nBefore showing anything, every card is re-checked against real data; broken cards go back to the AI to fix.", "AI 只负责设计「计算指令」（用哪个数据集、什么指标、按什么拆分、如何筛选），数字由你的浏览器用真实数据计算。\n显示前系统会用真实数据再检查每张卡片，算不出的卡片会退回 AI 修正。"],
        tip: ["ตัวเลขคำนวณถูกเสมอ “ตามคำสั่ง” แต่ AI อาจเลือกคำสั่งผิดได้ (เช่น ลืมตัดบิลยกเลิก) — จึงต้องตรวจที่มาเสมอ ดูบท “เจาะที่มาของตัวเลข”", "Numbers are always computed correctly for the given spec — but the AI can pick the wrong spec (e.g. forget to exclude voids). Always verify; see the “Drill into the numbers” chapter.", "数字总是按指令正确计算，但 AI 可能选错指令（如忘记排除作废单）。务必核对来源，见「下钻核对数字」一章。"],
      },
      {
        title: ["ข้อมูลอะไรถูกส่งให้ AI", "What is sent to the AI", "哪些内容会发给 AI"],
        body: ["ส่งเฉพาะ “โครงข้อมูล” (ชื่อคอลัมน์ จำนวนแถว ค่าที่พบบ่อย เช่น ชื่อสาขา/แบรนด์) และ “ผลรวม” จากการทดลองคำนวณครั้งละไม่เกิน 40 แถว\nไม่ส่ง: บิลรายใบ ชื่อลูกค้า เบอร์โทร ชุดข้อมูลลูกค้าในหน้านี้ไม่มีชื่อ/เบอร์ตั้งแต่ต้น", "Only the data structure (column names, row counts, common values like branch/brand names) and aggregated results of up to 40 rows per test query are sent.\nNever sent: individual bills, customer names or phone numbers. The customer dataset here has no names/phones at all.", "仅发送「数据结构」（列名、行数、常见值如门店/品牌名）和每次试算不超过 40 行的「汇总结果」。\n不会发送：单张单据、客户姓名、电话。此页的客户数据集本来就没有姓名/电话。"],
        tip: ["ข้อความที่เราพิมพ์ถามจะถูกส่งให้ AI — ห้ามพิมพ์ชื่อ เบอร์ หรือข้อมูลส่วนตัวของลูกค้าลงในช่องถาม", "Whatever you type in the question box is sent to the AI — never type customer names, phones or personal data there.", "你输入的问题会发送给 AI — 切勿在提问框输入客户姓名、电话或个人信息。"],
      },
      {
        target: "ai-sources",
        title: ["ข้อมูล 4 ชุดที่ AI ใช้ได้", "The 4 datasets the AI can use", "AI 可用的 4 个数据集"],
        body: ["ยอดขายรายบิล (POS + ระบบเดิม Lark) · ยอดขายรายสินค้า · สต๊อกปัจจุบัน · ลูกค้า (กลุ่ม/ยอดสะสม ไม่มีชื่อ/เบอร์)\nตัวเลขข้างชื่อ = จำนวนแถวที่โหลดมาแล้ว ถ้ายังหมุนอยู่แปลว่ากำลังโหลด", "Sales by bill (POS + legacy Lark) · Sales by item · Current stock · Customers (segments/spend, no names/phones).\nThe number beside each = rows loaded; a spinner means still loading.", "按单销售（POS + 旧系统 Lark）· 按商品销售 · 当前库存 · 客户（分群/累计消费，无姓名/电话）。\n名称旁的数字 = 已加载行数，转圈表示仍在加载。"],
        tip: ["รอให้ตัวเลขจำนวนแถวขึ้นครบ (หยุดหมุน) ก่อนถาม — ถ้าถามตอนยังโหลด AI จะเห็นข้อมูลไม่ครบ", "Wait for the row counts to appear (no spinner) before asking — while loading, the AI sees incomplete data.", "等行数显示完整（停止转圈）后再提问 — 加载中提问 AI 看到的数据不完整。"],
      },
      {
        target: "ai-templates",
        action: "click",
        title: ["ทางลัด: แม่แบบ", "Shortcut: templates", "捷径：模板"],
        body: ["แม่แบบได้แดชบอร์ดทันทีจากข้อมูลจริง ไม่ต้องรอ AI — เหมาะเป็นจุดเริ่มต้นทุกวัน\nลองกดแม่แบบสักอัน เช่น “ภาพรวมผู้บริหาร” (โหมดพาทำกด “ทำให้ดู” ได้) — การเปิดแม่แบบไม่ได้บันทึกอะไร", "Templates build a dashboard instantly from real data — no waiting for the AI. A great daily starting point.\nTry clicking one, e.g. “Executive overview” (in practice mode press “Show me”) — opening a template saves nothing.", "模板可立即用真实数据生成仪表盘，无需等待 AI — 适合作为每天的起点。\n试着点一个，如「管理层总览」（练习模式可点「演示」）— 打开模板不会保存任何内容。"],
        tip: ["ชี้เมาส์ค้างที่ชื่อแม่แบบจะเห็นคำอธิบายว่ามีการ์ดอะไรบ้าง · บนจอเล็กแถบนี้เลื่อนซ้าย-ขวาได้", "Hover a template name to see which cards it contains · on small screens this bar scrolls sideways.", "鼠标悬停模板名称可查看包含哪些卡片 · 小屏幕上此栏可左右滑动。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { minLength: 10, example: ["ยอดขายสุทธิ 30 วันล่าสุด แยกตามสาขา เทียบช่วงก่อน สาขาไหนตกมากสุด", "Net sales last 30 days by branch vs previous period — which branch dropped most?", "最近 30 天净销售额按门店对比上期，哪家门店下滑最多？"] },
        title: ["ช่องถาม AI", "The ask box", "提问框"],
        body: ["พิมพ์คำถามธุรกิจได้เลย AI จะตั้งสมมติฐานหลายมุม → ทดลองคำนวณ → ออกแบบการ์ด → ตรวจทุกการ์ด แล้วสรุปให้\nมีแดชบอร์ดเปิดอยู่ = ถามต่อ/สั่งปรับแดชบอร์ดนั้นได้\nลองพิมพ์คำถามแรก ยังไม่ต้องกดส่ง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Type a business question. The AI forms hypotheses → test-computes → designs cards → verifies every card → summarizes.\nWith a dashboard open, you can follow up or ask it to adjust that dashboard.\nTry typing a first question — don't send yet (optional — press Next and we'll fill in an example)", "直接输入业务问题。AI 会多角度假设 → 试算 → 设计卡片 → 校验每张卡片 → 总结。\n已打开仪表盘时，可追问或让它调整该仪表盘。\n试着输入第一个问题，先不要发送（可选 — 点下一步自动填入示例）"],
        tip: ["ช่องว่างอยู่จะมีคำถามตัวอย่างหมุนเวียน กด “ใช้คำถามนี้ ↵” เพื่อหยิบมาแก้ต่อ · Enter = ส่ง · Shift+Enter = ขึ้นบรรทัดใหม่", "When empty, the box cycles example questions — click “Use this ↵” to grab one and edit it · Enter = send · Shift+Enter = new line.", "框为空时会轮播示例问题，点「使用 ↵」即可取用后修改 · Enter = 发送 · Shift+Enter = 换行。"],
      },
      {
        target: "ai-skills",
        title: ["ทักษะวิเคราะห์ 1 คลิก", "1-click analysis skills", "一键分析技能"],
        body: ["คำถามสำเร็จรูปที่ใช้บ่อย เช่น “ทำไมบิลเฉลี่ยลด” “สินค้าที่ต้องเติมด่วนรายสาขา” กดแล้วระบบเปิดชุดข้อมูลที่ต้องใช้ให้เองแล้วส่งให้ AI", "Ready-made questions like “Why is the average bill down?” or “Urgent restock by branch”. Clicking enables the needed dataset and sends it to the AI.", "常用的现成问题，如「为何客单价下降」「各门店急需补货商品」。点击后会自动启用所需数据集并发给 AI。"],
        tip: ["กดทักษะแล้วคำถามถูกส่งให้ AI ทันที (ใช้เวลาคิดสักพัก) — กดทีละอัน รอผลก่อนค่อยกดอันถัดไป", "A skill sends its question to the AI right away (it takes a while) — click one at a time and wait for the result.", "技能会立即把问题发给 AI（需要一点时间）— 一次点一个，等结果出来再点下一个。"],
      },
      {
        title: ["ถ้า AI ใช้งานไม่ได้", "If the AI is unavailable", "如果 AI 不可用"],
        body: ["ถ้าเชื่อมต่อ AI ไม่ได้ ระบบจะทำ “ร่างอัตโนมัติ” จากโครงข้อมูลแทน (ไม่ได้ใช้ AI) และขึ้นข้อความสีส้มบอกเหตุผล\nบรรทัดใต้ชื่อแดชบอร์ดจะบอกผู้ออกแบบ (Claude / DeepSeek / ร่างอัตโนมัติ) จำนวนครั้งที่ทดลองคำนวณ และจุดที่ตัวตรวจแก้ให้", "If the AI can't be reached, the system builds an “auto draft” from the data structure (no AI) and shows an orange note explaining why.\nThe line under the dashboard name shows the designer (Claude / DeepSeek / auto draft), number of test queries and auto-fixes.", "若无法连接 AI，系统会根据数据结构生成「自动草稿」（未使用 AI），并以橙色提示说明原因。\n仪表盘名称下方一行会显示设计者（Claude / DeepSeek / 自动草稿）、试算次数和自动修正处数。"],
        tip: ["เห็น “ร่างอัตโนมัติ” บ่อย ๆ ให้แจ้งผู้ดูแลระบบตรวจการเชื่อมต่อ AI — ระหว่างนั้นแม่แบบยังใช้ได้เต็มที่", "Seeing “auto draft” often? Ask the admin to check the AI connection — templates still work fully meanwhile.", "经常看到「自动草稿」？请管理员检查 AI 连接 — 期间模板仍可正常使用。"],
      },
      {
        title: ["พร้อมเรียนบทต่อไป", "Ready for the next chapter", "准备进入下一章"],
        body: ["จำ 3 ข้อ: ① ตัวเลขมาจากข้อมูลจริงที่เราโหลด ② AI ไม่เห็นข้อมูลส่วนตัวลูกค้า ③ ตรวจที่มาก่อนตัดสินใจเสมอ\nตัวเลขต้นทุน/กำไรจะเห็นเฉพาะคนที่มีสิทธิ์ดูต้นทุน", "Remember 3 things: ① numbers come from the real data you loaded ② the AI never sees customer personal data ③ always verify before deciding.\nCost/profit figures appear only for people with cost permission.", "记住 3 点：① 数字来自你加载的真实数据 ② AI 看不到客户个人信息 ③ 决策前务必核对来源。\n成本/利润仅对有成本权限的人显示。"],
        tip: ["โหมดพาทำ: กดปุ่มจริงได้ทุกปุ่ม การบันทึก/แชร์ถูกจำลอง ไม่ไปถึงเซิร์ฟเวอร์ — แต่การถาม AI ทำงานจริง (อ่านอย่างเดียว)", "Practice mode: press any real button — saves/shares are simulated and never reach the server, but AI questions really run (read-only).", "练习模式：可点击任何真实按钮 — 保存/共享仅模拟、不会提交到服务器，但向 AI 提问是真实运行的（只读）。"],
      },
    ],
  },

  // ─────────────────────────────── 2 ───────────────────────────────
  {
    id: "ai-data-range",
    group: "ai",
    title: ["เลือกข้อมูลและช่วงเวลาให้ถูกก่อนถาม", "Pick the right data & date range before asking", "提问前选对数据与时间范围"],
    summary: ["AI ตอบได้เฉพาะข้อมูลที่โหลดไว้ — เลือกชุดข้อมูล ช่วงวันที่ และมุมมองให้ตรงคำถาม", "The AI only answers from loaded data — match datasets, date range and view to your question", "AI 只能基于已加载数据作答 — 让数据集、日期范围和视图与问题一致"],
    pages: [PAGE],
    start: PAGE,
    minutes: 5,
    perm: P,
    steps: [
      {
        title: ["ทำไมต้องเลือกก่อนถาม", "Why choose before asking", "为什么要先选再问"],
        body: ["AI เห็นเฉพาะข้อมูลที่หน้าเว็บโหลดไว้ ถ้าเลือกช่วง 30 วัน แล้วถามเรื่อง “ทั้งปี” AI จะตอบได้แค่ 30 วันนั้น\nคำในคำถามช่วยให้ AI เลือกการแบ่งช่วง (รายวัน/สัปดาห์) แต่ “ช่วงข้อมูลจริง” มาจากปุ่มด้านบนเท่านั้น", "The AI sees only the data the page has loaded. If you pick 30 days and ask about “the whole year”, it can only answer for those 30 days.\nWords in your question help it choose daily/weekly buckets, but the actual data range comes only from the buttons above.", "AI 只能看到页面已加载的数据。若选 30 天却问「全年」，它只能回答这 30 天。\n问题中的词有助于 AI 选择按日/按周，但「实际数据范围」只由上方按钮决定。"],
        tip: ["ช่วงยาว (ปีนี้/ทั้งหมด) โหลดนานกว่า — เริ่มจาก 30 วันก่อน แล้วค่อยขยายถ้าจำเป็น", "Long ranges (this year/all) load slower — start with 30 days and widen only if needed.", "长范围（今年/全部）加载更慢 — 先用 30 天，需要时再扩大。"],
      },
      {
        target: "ai-sources",
        title: ["เปิดเฉพาะชุดข้อมูลที่ต้องใช้", "Turn on only what you need", "只开启需要的数据集"],
        body: ["กดเพื่อเปิด/ปิด ยิ่งเปิดหลายชุดยิ่งโหลดนาน และ AI ต้องเลือกมากขึ้น\nถามเรื่องสินค้า/หมวด/SKU → ต้องเปิด “ยอดขายรายสินค้า” · ถามเรื่องบิล พนักงาน วิธีชำระ → “ยอดขายรายบิล”", "Click to toggle. More datasets = slower loading and more for the AI to choose from.\nProducts/categories/SKUs → need “Sales by item”. Bills, staff, payment → “Sales by bill”.", "点击开关。数据集越多加载越慢，AI 的选择也越多。\n问商品/类别/SKU → 需开启「按商品销售」；问单据、员工、支付方式 → 「按单销售」。"],
        tip: ["ปุ่มที่เปิดอยู่มีขอบม่วงและตัวเลขจำนวนแถว · ชี้เมาส์ที่ปุ่มเพื่อดูว่าชุดนั้นมีอะไร · กดแม่แบบหรือทักษะวิเคราะห์ ระบบเปิดชุดที่ต้องใช้ให้เอง", "Active buttons have a purple border and a row count · hover to see what each holds · templates and skills switch on what they need automatically.", "已开启的按钮有紫色边框和行数 · 悬停查看内容 · 模板和分析技能会自动开启所需数据集。"],
      },
      {
        target: "ai-range",
        action: "click",
        title: ["เลือกช่วงวันที่", "Pick the date range", "选择日期范围"],
        body: ["7 วัน · 30 วัน · เดือนนี้ · ปีนี้ · ทั้งหมด — ลองกดเลือกสักช่วง\nระบบโหลด “ช่วงก่อนหน้ายาวเท่ากัน” มาด้วยเพื่อเทียบ เช่น 30 วันล่าสุด เทียบกับ 30 วันก่อนหน้านั้น (เลือก “ทั้งหมด” จะไม่มีการเทียบ)", "7 days · 30 days · This month · This year · All — try clicking one.\nIt also loads the previous period of equal length for comparison, e.g. last 30 days vs the 30 days before. “All” has no comparison.", "7 天 · 30 天 · 本月 · 今年 · 全部 — 试着点一个。\n系统还会加载等长的上一期用于对比，如最近 30 天对比之前 30 天。选「全部」则无对比。"],
        tip: ["“เดือนนี้” ณ วันที่ 4 จะเทียบกับ 4 วันก่อนหน้า (ปลายเดือนที่แล้ว) ไม่ใช่ทั้งเดือนที่แล้ว — อย่าสรุปว่ายอดตกเพราะเทียบกับปลายเดือนที่ขายดี", "“This month” on the 4th compares with the 4 days before (end of last month), not the whole previous month — don't conclude a drop just because month-end was strong.", "4 号选「本月」会对比前 4 天（上月末），而不是整个上月 — 别因月末旺季就判定下滑。"],
      },
      {
        target: "ai-view",
        title: ["ใช้มุมมองตารางที่บันทึกไว้", "Use a saved sheet view", "使用已保存的表格视图"],
        body: ["เลือก “มุมมอง: …” เพื่อใช้ช่วงวันที่และตัวกรองของมุมมองตารางยอดขายที่บันทึกไว้ เช่น เฉพาะ POS หรือเฉพาะแบรนด์เดียว\nตัวเลขใน AI จะตรงกับตารางยอดขายของมุมมองนั้น ช่วยให้ตรวจเทียบง่าย", "Pick “View: …” to reuse the dates and filters of a saved sales-sheet view, e.g. POS only or one brand.\nAI numbers then match that view's sales sheet, which makes cross-checking easy.", "选择「视图：…」可沿用已保存销售表视图的日期和筛选，如仅 POS 或单一品牌。\nAI 的数字将与该视图的销售表一致，便于核对。"],
        tip: ["เลือกมุมมองแล้วปุ่มช่วงวันที่จะหายไป (ใช้ช่วงของมุมมองแทน) — อยากกลับมาเลือกเอง ให้เลือก “ยอดขายตามช่วงวันที่”", "Once a view is picked the date buttons disappear (the view's range is used) — choose “Sales by date range” to pick dates yourself again.", "选择视图后日期按钮会隐藏（改用视图的范围）— 选「按日期」即可重新自选日期。"],
      },
      {
        title: ["รายบิล vs รายสินค้า", "By bill vs by item", "按单 vs 按商品"],
        body: ["รายบิล: 1 แถว = 1 บิล มีทั้งบิลขายและบิลยกเลิก/คืน (มีช่อง “นับเป็นยอดขาย”) วิธีชำระ ช่องทาง พนักงาน ส่วนลด\nรายสินค้า: 1 แถว = สินค้า 1 รายการในบิลที่ขายแล้ว (ไม่รวมบิลยกเลิก) มี SKU หมวด ประเภทการขาย ของแถม\nยอดรวมสองชุดอาจไม่เท่ากันพอดี — อย่าเอามาเทียบกันตรง ๆ", "By bill: 1 row = 1 bill, including voided/returned bills (with an “is sale” flag), payment, channel, staff, discount.\nBy item: 1 row = 1 item line in sold bills (voids excluded), with SKU, category, sale type, gifts.\nTheir totals may not match exactly — don't compare them directly.", "按单：1 行 = 1 张单据，含销售单和作废/退货单（有「计入销售」标记）、支付方式、渠道、员工、折扣。\n按商品：1 行 = 已售单据中的 1 个商品行（不含作废单），含 SKU、类别、销售类型、赠品。\n两者合计可能不完全相等 — 不要直接对比。"],
        tip: ["คำถาม “ขายอะไรดี” ต้องเปิดรายสินค้า · “ใครขาย/จ่ายด้วยอะไร” ต้องเปิดรายบิล — ลืมเปิด AI จะตอบได้ไม่ตรง", "“What sells” needs By item · “who sold / how they paid” needs By bill — forget it and the AI can't answer properly.", "「卖什么好」需开按商品 ·「谁卖的/怎么付」需开按单 — 忘开 AI 就答不准。"],
      },
      {
        title: ["สต๊อก และ ลูกค้า", "Stock and customers", "库存与客户"],
        body: ["สต๊อก: ภาพ ณ ตอนนี้ (ไม่มีมิติเวลา) — คงเหลือ พร้อมขาย จอง พักตรวจ พอขายอีกกี่วัน (คิดจากยอดขาย POS 30 วัน) สถานะ หมด/ใกล้หมด/ไม่เคลื่อนไหว\nลูกค้า: กลุ่ม ระดับ ซื้อล่าสุด ยอดสะสม จำนวนแบรนด์ที่ซื้อ แต้ม — ไม่มีชื่อ/เบอร์", "Stock: a snapshot right now (no time axis) — on hand, available, reserved, quarantine, days of stock (from 30-day POS sales), status out/low/no movement.\nCustomers: segment, tier, last purchase, total spend, brands bought, points — no names/phones.", "库存：当前快照（无时间维度）— 结存、可售、预留、待检、可售天数（按 POS 30 天销量）、状态 缺货/低库存/滞销。\n客户：分群、等级、最近购买、累计消费、购买品牌数、积分 — 无姓名/电话。"],
        tip: ["ช่วงวันที่ไม่มีผลกับสต๊อก — ถาม “สต๊อกเดือนที่แล้ว” จะได้คำตอบเป็นสต๊อกวันนี้", "The date range doesn't affect stock — asking for “last month's stock” still returns today's stock.", "日期范围不影响库存 — 问「上月库存」得到的仍是今天的库存。"],
      },
      {
        title: ["POS กับระบบเดิม (Lark)", "POS vs legacy (Lark)", "POS 与旧系统（Lark）"],
        body: ["ยอดขายรายบิลรวมทั้งบิลจากระบบใหม่ (POS) และยอดจากระบบเดิม Lark (ช่อง “แหล่งข้อมูล”) ข้อมูล Lark ดึงเข้ามาเป็นรอบ ๆ และรายละเอียดน้อยกว่า เช่น บางบิลไม่มีชั่วโมง ไม่มีต้นทุน\nกำไรขั้นต้นคิดได้เฉพาะบิล POS ที่มีต้นทุน", "Sales by bill includes both new POS bills and legacy Lark sales (the “source” field). Lark data is imported periodically and has less detail — some bills lack hour or cost.\nGross profit is only available for POS bills with cost.", "按单销售同时包含新 POS 单据和旧系统 Lark 的销售（「数据来源」字段）。Lark 数据定期导入，细节较少 — 部分单据无小时或成本。\n毛利仅适用于有成本的 POS 单据。"],
        tip: ["อยากดูเฉพาะระบบใหม่ ใช้ตัวกรอง “แหล่งข้อมูล” เลือก POS หรือพิมพ์ในคำถามว่า “เฉพาะบิล POS”", "To see only the new system, filter “source” to POS or write “POS bills only” in your question.", "只看新系统：将「数据来源」筛选为 POS，或在问题中写「仅 POS 单据」。"],
      },
      {
        title: ["เช็กลิสต์ก่อนถาม", "Checklist before asking", "提问前检查清单"],
        body: ["✓ เปิดชุดข้อมูลที่ตรงเรื่อง ✓ ช่วงวันที่ตรงกับคำถาม ✓ ใช้มุมมองตารางถ้าต้องการกรองแบบเดียวกับรายงาน ✓ รอตัวเลขจำนวนแถวขึ้นครบ (หยุดหมุน) แล้วค่อยถาม", "✓ Right datasets on ✓ Date range matches the question ✓ Use a sheet view if you need report-identical filters ✓ Wait for row counts to finish loading, then ask.", "✓ 开启相关数据集 ✓ 日期范围与问题一致 ✓ 需要与报表一致的筛选时使用表格视图 ✓ 等行数加载完成（停止转圈）再提问。"],
        tip: ["ถามแล้วตัวเลขดูแปลก ให้ย้อนมาเช็กลิสต์นี้ก่อน — ส่วนใหญ่มาจากช่วงวันที่หรือชุดข้อมูลไม่ตรง", "Strange numbers? Re-check this list first — it's usually the wrong range or dataset.", "数字奇怪？先回看这张清单 — 通常是日期范围或数据集不对。"],
      },
    ],
  },

  // ─────────────────────────────── 3 ───────────────────────────────
  {
    id: "ai-ask-well",
    group: "ai",
    title: ["ถามคำถามธุรกิจให้ได้คำตอบที่ดี", "Ask business questions that get good answers", "提出能得到好答案的业务问题"],
    summary: ["สูตร 5 ส่วน: ตัวชี้วัด + ช่วงเวลา + มิติ + ตัวกรอง + การเปรียบเทียบ — ฝึกพิมพ์จริงในช่องถาม", "The 5-part formula: measure + time + breakdown + filter + comparison — with hands-on typing practice", "五要素公式：指标 + 时间 + 维度 + 筛选 + 对比 — 在提问框实际练习"],
    pages: [PAGE],
    start: PAGE,
    minutes: 8,
    perm: P,
    steps: [
      {
        title: ["สูตรคำถาม 5 ส่วน", "The 5-part question formula", "五要素提问公式"],
        body: ["① ตัวชี้วัด — ยอดขายสุทธิ จำนวนบิล บิลเฉลี่ย ชิ้น ส่วนลด กำไร\n② ช่วงเวลา — 7 วัน 30 วัน เดือนนี้ รายสัปดาห์\n③ มิติ (แยกตาม) — สาขา แบรนด์ พนักงาน สินค้า หมวด วัน ชั่วโมง\n④ ตัวกรอง — เฉพาะแบรนด์/สาขา/ช่องทางไหน\n⑤ เปรียบเทียบ — เทียบช่วงก่อน ใครโต ใครหด", "① Measure — net sales, bills, average bill, units, discount, profit\n② Time — 7 days, 30 days, this month, weekly\n③ Breakdown — branch, brand, staff, product, category, weekday, hour\n④ Filter — which brand/branch/channel only\n⑤ Comparison — vs previous period, who grew, who shrank", "① 指标 — 净销售额、单数、客单价、件数、折扣、利润\n② 时间 — 7 天、30 天、本月、按周\n③ 维度 — 门店、品牌、员工、商品、类别、星期、小时\n④ 筛选 — 仅某品牌/门店/渠道\n⑤ 对比 — 对比上期、谁增长谁下滑"],
        tip: ["ไม่ต้องครบทั้ง 5 ส่วนทุกครั้ง แต่ ① ตัวชี้วัด และ ② ช่วงเวลา ควรมีเสมอ", "You don't need all 5 every time, but ① measure and ② time should always be there.", "不必每次 5 项都有，但 ① 指标 和 ② 时间 应始终包含。"],
      },
      {
        title: ["คำถามแย่ vs คำถามดี", "Weak vs strong questions", "差问题 vs 好问题"],
        body: ["✗ “ยอดขายเป็นไง” — กว้างเกิน AI ต้องเดาทุกอย่าง\n✓ “ยอดขายสุทธิ 30 วันล่าสุด แยกตามสาขา เทียบช่วงก่อน สาขาไหนตกมากสุด และตกเพราะจำนวนบิลหรือบิลเฉลี่ย”\nคำถามที่ดีจบด้วย “สิ่งที่เราจะตัดสินใจ” เช่น ควรวางคนวันไหน ควรเติมของอะไร", "✗ “How are sales?” — too broad, the AI must guess everything.\n✓ “Net sales last 30 days by branch vs previous period — which branch dropped most, and was it fewer bills or a lower average bill?”\nGood questions end with the decision you need, e.g. which day to staff, what to restock.", "✗「销售怎么样」— 太宽泛，AI 只能全靠猜。\n✓「最近 30 天净销售额按门店拆分并对比上期，哪家门店下滑最多？是单数减少还是客单价下降？」\n好问题以「要做的决策」结尾，如哪天加人、补什么货。"],
        tip: ["อ่านคำถามของตัวเองแล้วถามว่า “ได้คำตอบนี้แล้วฉันจะทำอะไรต่อ” ถ้าตอบไม่ได้ แปลว่าคำถามยังกว้างไป", "Read your question and ask “what will I do with this answer?” — if you can't say, it's still too broad.", "读一遍问题并自问「拿到答案后我要做什么」— 答不出来说明问题仍太宽。"],
      },
      {
        title: ["ใช้คำที่ตรงกับข้อมูล", "Use words that match the data", "使用与数据一致的词"],
        body: ["ระบบมีตัวชี้วัด: ยอดขายสุทธิ ยอดก่อนส่วนลด ส่วนลด จำนวนชิ้น จำนวนบิล กำไรขั้นต้น (ถ้ามีสิทธิ์) · สินค้า: จำนวน ยอดขาย ราคาต่อชิ้น · สต๊อก: พร้อมขาย มูลค่า พอขายอีก (วัน)\nใช้คำเหล่านี้ AI จะเลือกคอลัมน์ได้แม่นขึ้น", "Available measures: net sales, gross before discount, discount, units, bills, gross profit (with permission) · Items: qty, amount, unit price · Stock: available, value, days of stock.\nUsing these words helps the AI pick the right columns.", "可用指标：净销售额、折前金额、折扣、件数、单数、毛利（需权限）· 商品：数量、销售额、单价 · 库存：可售、价值、可售天数。\n使用这些词，AI 选列会更准确。"],
        tip: ["พิมพ์ชื่อสาขา/แบรนด์/สินค้าให้ตรงกับที่เห็นในระบบ (เช่น ชื่อแบรนด์ภาษาอังกฤษ) AI จะกรองได้แม่นกว่า", "Spell branch/brand/product names exactly as the system shows them (e.g. English brand names) so the AI filters precisely.", "门店/品牌/商品名称请与系统显示一致（如英文品牌名），AI 筛选更准确。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: `^(?=.*${MEASURE})(?=.*${TIME})`, minLength: 8, example: ["ยอดขายสุทธิ 30 วันล่าสุด เทียบช่วงก่อน", "Net sales last 30 days vs previous period", "最近 30 天净销售额，对比上期"] },
        title: ["ฝึก ①+②: ตัวชี้วัด + ช่วงเวลา", "Practice ①+②: measure + time", "练习 ①+②：指标 + 时间"],
        body: ["พิมพ์คำถามที่มี “ตัวชี้วัด” และ “ช่วงเวลา” อย่างน้อยอย่างละ 1 อย่าง ยังไม่ต้องกด Enter (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Type a question with at least one measure and one time phrase — don't press Enter yet (optional — press Next and we'll fill in an example)", "输入至少包含一个指标和一个时间词的问题，先不要按 Enter（可选 — 点下一步自动填入示例）"],
        tip: ["ช่วงเวลาในคำถามควรตรงกับปุ่มช่วงวันที่ที่เลือกไว้ด้านบน", "The time in your question should match the date-range button selected above.", "问题中的时间应与上方选中的日期范围一致。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: `^(?=.*${MEASURE})(?=.*${TIME})(?=.*(แยก|ตาม|ราย|by|per|each|按|每))(?=.*${DIM})`, minLength: 15, example: ["ยอดขายสุทธิ 30 วันล่าสุด แยกตามสาขา เทียบช่วงก่อน", "Net sales last 30 days by branch vs previous period", "最近 30 天净销售额按门店拆分，对比上期"] },
        title: ["ฝึก ③: เพิ่มมิติ “แยกตาม”", "Practice ③: add a breakdown", "练习 ③：加入「按…拆分」"],
        body: ["ต่อคำถามเดิม ให้มีคำว่า “แยกตาม…” หรือ “ราย…” เช่น แยกตามสาขา รายแบรนด์ รายสัปดาห์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Extend your question with “by …” or “per …”, e.g. by branch, by brand, weekly (optional — press Next and we'll fill in an example)", "在原问题上加入「按…」或「每…」，如按门店、按品牌、按周（可选 — 点下一步自动填入示例）"],
        tip: ["ช่วงยาวเกิน 2 เดือน ใช้ “รายสัปดาห์” แทน “รายวัน” กราฟจะอ่านง่ายกว่ามาก", "For ranges over about 2 months, ask “weekly” instead of “daily” — much easier to read.", "超过约两个月的范围，用「按周」代替「按日」，图表更易读。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "^(?=.*(เทียบ|ช่วงก่อน|vs|compare|โต|หด|เพิ่มขึ้น|ลดลง|对比|上期|增长|下滑))(?=.*(ทำไม|เพราะ|ไหน|ใคร|อะไร|ควร|why|which|who|what|should|为什么|哪|谁|什么|应该))", minLength: 25, example: ["ยอดขายสุทธิ Dreame 30 วันล่าสุด แยกตามสาขา เทียบช่วงก่อน สาขาไหนตกมากสุด และตกเพราะจำนวนบิลหรือบิลเฉลี่ย", "Dreame net sales last 30 days by branch vs previous period — which branch dropped most, and was it fewer bills or a lower average bill?", "Dreame 最近 30 天净销售额按门店对比上期，哪家门店下滑最多？是单数减少还是客单价下降？"] },
        title: ["ฝึก ④+⑤: ตัวกรอง + เปรียบเทียบ + สิ่งที่อยากรู้", "Practice ④+⑤: filter + comparison + the decision", "练习 ④+⑤：筛选 + 对比 + 想知道什么"],
        body: ["เติมตัวกรอง (เช่น ชื่อแบรนด์) คำว่า “เทียบ…” และปิดท้ายด้วยคำถามที่ต้องการคำตอบ เช่น “สาขาไหน… เพราะอะไร” (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Add a filter (e.g. a brand name), a “compare/vs” phrase, and finish with what you want to know, e.g. “which branch … and why” (optional — press Next and we'll fill in an example)", "加入筛选（如品牌名）、「对比…」，最后写出想知道的问题，如「哪家门店…为什么」（可选 — 点下一步自动填入示例）"],
        tip: ["ปิดท้ายด้วย “ทำไม” หรือ “ควรทำอะไร” AI จะเขียนข้อสังเกตพร้อมหลักฐานให้ ไม่ใช่แค่กราฟ", "End with “why” or “what should we do” and the AI writes evidence-backed insights, not just charts.", "以「为什么」或「该怎么做」结尾，AI 会写出有依据的洞察，而不只是图表。"],
      },
      {
        target: "ai-intent",
        title: ["ปรับอันเดิม หรือ สร้างใหม่", "Edit this one or build new", "调整当前还是新建"],
        body: ["ถ้ามีแดชบอร์ดเปิดอยู่ ระบบเดาจากคำถาม: คำว่า “เพิ่ม เปลี่ยน ทำไม อธิบาย” = ปรับอันนี้ · “แดชบอร์ดใหม่ สร้างใหม่” = สร้างใหม่\nเดาผิดก็กดเลือกเองได้ที่ปุ่มนี้", "With a dashboard open, it guesses from your words: “add, change, why, explain” = edit this one · “new dashboard, from scratch” = build new.\nIf it guesses wrong, pick it yourself here.", "已打开仪表盘时，系统根据用词判断：「添加、修改、为什么、解释」= 调整当前；「新仪表盘、重新做」= 新建。\n判断错了可在此手动选择。"],
        tip: ["อยากได้แดชบอร์ดแยกอีกอันโดยไม่แตะอันที่เปิดอยู่ ให้กด “สร้างแดชบอร์ดใหม่” ก่อนส่ง", "Want a separate dashboard without touching the open one? Pick “Build a new one” before sending.", "想另建仪表盘而不改动当前的？发送前选「新建」。"],
      },
      {
        target: "ai-send",
        action: "click",
        title: ["ส่งคำถาม", "Send the question", "发送问题"],
        body: ["กดปุ่มเพื่อให้ AI เริ่มทำงาน (หรือกด Enter ในช่องถาม · Shift+Enter = ขึ้นบรรทัดใหม่)", "Click to start the AI (or press Enter in the box · Shift+Enter = new line).", "点击让 AI 开始工作（或在框内按 Enter · Shift+Enter = 换行）。"],
        tip: ["โหมดพาทำ: การถาม AI ทำงานจริง (อ่านข้อมูลอย่างเดียว ไม่บันทึกอะไร) — รอให้เสร็จก่อนกดอย่างอื่น ไม่อยากรอก็กด “ถัดไป” ข้ามได้", "Practice mode: asking the AI really runs (read-only, nothing saved) — wait for it to finish, or skip with Next.", "练习模式：向 AI 提问是真实运行的（只读，不保存）— 请等待完成，或点「下一步」跳过。"],
      },
      {
        target: "ai-progress",
        title: ["ดู AI ทำงานทีละขั้น", "Watch the AI work step by step", "逐步查看 AI 的工作"],
        body: ["“ทดสอบ: …” = AI กำลังลองคำนวณจริงเพื่อหาหลักฐาน · “ตรวจทุกการ์ด” = ตัวตรวจรันการ์ดทั้งหมด · สีส้ม = กำลังแก้/ใช้ร่างสำรอง\nใช้เวลานานไปก็กด “หยุด” แล้วถามให้แคบลง", "“Test: …” = the AI is computing real numbers for evidence · “Checking every card” = the validator runs all cards · Orange = fixing / fallback.\nTaking too long? Press Stop and ask a narrower question.", "「测试：…」= AI 正在用真实数据试算找依据 ·「校验每张卡片」= 校验器运行全部卡片 · 橙色 = 修正中/使用备用草稿。\n太久就点「停止」，改问更窄的问题。"],
        tip: ["ระหว่างรอ อ่านบรรทัด “ทดสอบ: …” — บอกว่า AI กำลังพิสูจน์สมมติฐานอะไร ช่วยให้รู้ว่ามันเข้าใจคำถามถูกไหม", "While waiting, read the “Test: …” lines — they show which hypotheses the AI is checking, so you can tell whether it understood you.", "等待时阅读「测试：…」行 — 显示 AI 在验证哪些假设，可据此判断它是否理解了问题。"],
      },
      {
        target: "ai-followups",
        title: ["ถามต่อให้ลึกขึ้น", "Dig deeper with follow-ups", "追问挖得更深"],
        body: ["หลังได้คำตอบ AI จะแนะนำคำถามต่อจากแดชบอร์ดนี้ กดได้เลย หรือพิมพ์เองในช่องเดิม — AI จำบทสนทนาและแดชบอร์ดที่เปิดอยู่\nถาม “อะไร” ก่อน แล้วค่อยถาม “ทำไม” และ “ควรทำอะไร”", "After an answer, the AI suggests follow-ups based on this dashboard — click one or type your own. It remembers the conversation and the open dashboard.\nAsk “what” first, then “why”, then “what should we do”.", "得到答案后，AI 会根据此仪表盘推荐追问，点击即可，或在原框自行输入 — AI 记得对话和当前仪表盘。\n先问「是什么」，再问「为什么」和「该怎么做」。"],
        tip: ["คำถามต่อที่ได้ผลดี: “เจาะเฉพาะสาขาที่ตกมากสุด” “แยกต่อตามแบรนด์” “สรุปเป็น 3 สิ่งที่ต้องทำสัปดาห์นี้”", "Follow-ups that work well: “Focus on the branch that dropped most”, “Break that down by brand”, “Summarize as 3 actions for this week”.", "效果好的追问：「只看下滑最多的门店」「再按品牌拆分」「总结为本周 3 项行动」。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { minLength: 15, example: ["เพิ่มการ์ดเจาะสาขาที่ยอดตกมากสุด แยกตามแบรนด์และสินค้า แล้วสรุป 3 สิ่งที่ควรทำสัปดาห์นี้", "Add a card focusing on the branch with the biggest drop, by brand and product, then summarize 3 actions for this week", "添加一张聚焦下滑最多门店的卡片，按品牌和商品拆分，并总结本周 3 项行动"] },
        title: ["ฝึกถามต่อ (ปรับแดชบอร์ดเดิม)", "Practice a follow-up (edit this dashboard)", "练习追问（调整当前仪表盘）"],
        body: ["เมื่อมีแดชบอร์ดเปิดอยู่ ช่องเดิมกลายเป็น “ถามต่อ / สั่งปรับแดชบอร์ด” ลองพิมพ์คำสั่งเจาะต่อ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nกดส่งเมื่ออยากเห็นผลจริง", "With a dashboard open, the same box becomes “Follow up / adjust”. Type a drill-down instruction (optional — press Next and we'll fill in an example)\nSend it when you want to see the real result.", "已打开仪表盘时，同一个框变为「追问 / 调整」。输入一条深挖指令（可选 — 点下一步自动填入示例）\n想看真实结果时再发送。"],
        tip: ["คำว่า “เพิ่ม/เปลี่ยน/ทำไม” ทำให้ระบบเลือก “ปรับแดชบอร์ดนี้” ให้เอง — ดูป้าย “เดาจากคำถาม” ข้างปุ่มก่อนส่ง", "Words like “add/change/why” make it pick “Edit this dashboard” automatically — check the “auto” label before sending.", "「添加/修改/为什么」等词会让系统自动选择「调整当前」— 发送前看一下「自动」标记。"],
      },
      {
        title: ["สรุปบทนี้", "Chapter summary", "本章小结"],
        body: ["1 คำถาม = 1 การตัดสินใจ · ใส่ครบ 5 ส่วนเท่าที่ทำได้ · ช่วงเวลาในคำถามต้องตรงกับปุ่มช่วงวันที่ · ถามต่อทีละชั้นแทนการถามทุกอย่างในประโยคเดียว", "1 question = 1 decision · Include as many of the 5 parts as you can · Time in the question must match the date button · Follow up layer by layer instead of asking everything at once.", "1 个问题 = 1 个决策 · 尽量包含 5 个要素 · 问题里的时间要与日期按钮一致 · 逐层追问，不要一句话问完所有事。"],
        tip: ["AI ไม่รู้ว่า “ฉัน” หรือ “สาขาของฉัน” คือใคร — ระบุชื่อสาขา/ชื่อพนักงานให้ชัด", "The AI doesn't know who “me” or “my branch” is — name the branch/person explicitly.", "AI 不知道「我」或「我的门店」是谁 — 请明确写出门店/员工名称。"],
      },
    ],
  },

  // ─────────────────────────────── 4 ───────────────────────────────
  {
    id: "ai-templates",
    group: "ai",
    title: ["ใช้แม่แบบแดชบอร์ดสำเร็จรูป", "Use ready-made dashboard templates", "使用现成仪表盘模板"],
    summary: ["12 แม่แบบใน 3 กลุ่ม ได้ผลทันทีจากข้อมูลจริง แล้วอ่านบทวิเคราะห์อัตโนมัติและให้ AI ช่วยสรุป", "12 templates in 3 groups — instant results from real data, then read the auto-analysis and let the AI summarize", "3 组共 12 个模板，用真实数据即时出结果，再阅读自动分析并让 AI 总结"],
    pages: [PAGE],
    start: PAGE,
    minutes: 5,
    perm: P,
    steps: [
      {
        title: ["แม่แบบมีอะไรบ้าง", "What templates exist", "有哪些模板"],
        body: ["ยอดขาย: ภาพรวมผู้บริหาร · ผลงานรายสาขา · ช่วงเวลาขาย · เจาะแบรนด์ · สินค้าและหมวด · ส่วนลดและโปรโมชั่น · ช่องทางและการชำระเงิน\nคนและลูกค้า: พนักงานขาย · ลูกค้า\nสต๊อกและการเงิน: สุขภาพสต๊อก · กำไรขั้นต้น (เฉพาะผู้มีสิทธิ์ดูต้นทุน) · ยกเลิกและคืน", "Sales: Executive overview · Branch performance · Sales timing · Brand deep-dive · Products & categories · Discounts & promotions · Channels & payments\nPeople & customers: Sales staff · Customers\nStock & finance: Stock health · Gross profit (cost permission only) · Voids & returns", "销售：管理层总览 · 门店业绩 · 销售时段 · 品牌深挖 · 商品与类别 · 折扣与促销 · 渠道与支付\n人员与客户：销售员工 · 客户\n库存与财务：库存健康 · 毛利（仅限成本权限）· 作废与退货"],
        tip: ["ไม่เห็น “กำไรขั้นต้น” = บัญชีนี้ไม่มีสิทธิ์ดูต้นทุน ไม่ใช่ระบบเสีย", "No “Gross profit”? This account lacks cost permission — nothing is broken.", "看不到「毛利」= 此账号无成本权限，并非系统故障。"],
      },
      {
        target: "ai-range",
        action: "click",
        title: ["ตั้งช่วงวันที่ก่อน", "Set the date range first", "先设置日期范围"],
        body: ["แม่แบบใช้ช่วงวันที่ที่เลือกอยู่ และเทียบกับช่วงก่อนหน้ายาวเท่ากันให้อัตโนมัติ — ลองกดเลือกช่วง เช่น 30 วัน", "Templates use the selected range and automatically compare with the previous period of equal length — try picking one, e.g. 30 days.", "模板使用当前所选范围，并自动对比等长的上一期 — 试着选一个，如 30 天。"],
        tip: ["เปลี่ยนช่วงหลังเปิดแม่แบบแล้วก็ได้ ทุกการ์ดคำนวณใหม่จากข้อมูลช่วงใหม่ ไม่ต้องกดแม่แบบซ้ำ", "You can change the range after opening a template — every card recalculates for the new range.", "打开模板后也可更改范围，所有卡片会按新范围重新计算。"],
      },
      {
        target: "ai-templates",
        title: ["ชี้ดูคำอธิบาย", "Hover for a description", "悬停查看说明"],
        body: ["เอาเมาส์ชี้ที่แม่แบบเพื่อดูว่ามีการ์ดอะไรบ้าง ถ้าแม่แบบต้องใช้ชุดข้อมูลที่ยังไม่เปิด ระบบจะเปิดให้เองแล้วสร้างเมื่อโหลดเสร็จ", "Hover a template to see its cards. If it needs a dataset that's off, the system turns it on and builds once loaded.", "鼠标悬停可查看模板包含哪些卡片。若需要未开启的数据集，系统会自动开启并在加载后生成。"],
        tip: ["บนจอเล็กแถบแม่แบบเลื่อนซ้าย-ขวาได้ — มีมากกว่าที่เห็น", "On small screens the template bar scrolls sideways — there are more than you see.", "小屏幕上模板栏可左右滑动 — 实际比看到的多。"],
      },
      {
        target: "ai-templates",
        action: "click",
        title: ["ลองกดแม่แบบ", "Click a template", "点一个模板"],
        body: ["เริ่มจาก “ภาพรวมผู้บริหาร” ได้ภาพรวมครบ: KPI เทียบช่วงก่อน สาขา/แบรนด์ใครโต-ใครหด สินค้าทำยอด แนวโน้ม วันขายดี และ POS vs Lark", "Start with “Executive overview” for the full picture: KPIs vs previous, which branches/brands grew or shrank, top products, trend, best weekdays and POS vs Lark.", "先从「管理层总览」开始：KPI 对比上期、门店/品牌增减、畅销商品、趋势、旺日以及 POS vs Lark。"],
        tip: ["แม่แบบที่เปิดอยู่เป็นปุ่มสีเข้ม · กดแม่แบบอื่นจะแทนแดชบอร์ดที่เปิดอยู่ (อยากเก็บไว้ให้บันทึกก่อน)", "The open template shows dark · clicking another replaces the current dashboard (save first if you want to keep it).", "当前模板按钮为深色 · 点其他模板会替换当前仪表盘（想保留请先保存）。"],
      },
      {
        target: "ai-biz",
        title: ["วิเคราะห์เชิงธุรกิจอัตโนมัติ", "Automatic business analysis", "自动业务分析"],
        body: ["คำนวณทันทีจากยอดขายรายบิล ไม่ต้องรอ AI: ยอดเปลี่ยน = จำนวนบิล × บิลเฉลี่ย (บอกตัวขับหลัก) · สาขา/แบรนด์ที่ดึงยอดขึ้น-ลงมากสุด · ส่วนลดเปลี่ยนกี่จุด · 3 สาขาแรกทำยอดกี่ % · วันขายดี/เบา · สัดส่วน POS\nกด “กรองดู” หรือ “ให้ AI เจาะต่อ” ได้ทุกข้อ", "Computed instantly from sales by bill, no AI wait: sales change = bills × average bill (main driver) · branch/brand moving sales most · discount change in points · top-3 branch share · best/slowest weekday · POS share.\nEach item has “Filter” or “Ask AI”.", "基于按单销售即时计算，无需等 AI：销售变化 = 单数 × 客单价（指出主因）· 拉动/拖累最多的门店与品牌 · 折扣变化几个百分点 · 前 3 门店占比 · 最旺/最淡星期 · POS 占比。\n每条都可「筛选查看」或「让 AI 深挖」。"],
        tip: ["เริ่มจากข้อที่บอกยอดหายหรือส่วนลดเพิ่มก่อนเสมอ — เลือกเรื่องสำคัญที่สุด 1 เรื่องแล้วกด “กรองดู”", "Always start with items about drops or rising discounts — pick the single most important one and press “Filter”.", "始终先看下滑或折扣上升的条目 — 选出最重要的一条，点「筛选查看」。"],
      },
      {
        target: "ai-card",
        title: ["การ์ด KPI ด้านบน", "KPI cards on top", "顶部 KPI 卡片"],
        body: ["KPI อยู่บนสุดเสมอ (ไม่เกิน 6 ใบ) ลูกศรและ % คือการเปลี่ยนแปลงเทียบช่วงก่อนหน้า การ์ด “อันดับ 1” บอกว่าใครนำและนำเท่าไร", "KPIs always sit on top (max 6). Arrows and % show change vs the previous period. “Top 1” cards show who leads and by how much.", "KPI 总在最上方（最多 6 张）。箭头和 % 表示与上期相比的变化。「第一名」卡片显示谁领先、领先多少。"],
        tip: ["กดตัวเลข/กราฟในการ์ดเพื่อเจาะดูรายการที่อยู่เบื้องหลังได้ทันที", "Click a number or chart in a card to drill into the rows behind it.", "点击卡片中的数字/图表即可下钻查看背后的明细。"],
      },
      {
        target: "ai-insights",
        title: ["ให้ AI สรุปแดชบอร์ดนี้", "Let the AI summarize this dashboard", "让 AI 总结此仪表盘"],
        body: ["แม่แบบยังไม่มีบทสรุป กดปุ่มนี้ให้ AI เขียนบทสรุปและข้อสังเกตจากตัวเลขจริง แต่ละข้อมี “หลักฐาน” กำกับ กด “เพิ่มเป็นงานติดตาม” เพื่อเก็บเป็นสิ่งที่ต้องทำ", "Templates have no summary yet — click this to let the AI write a summary and insights from real numbers, each with “evidence”. Use “Add as task” to keep it as a to-do.", "模板本身没有摘要 — 点此让 AI 根据真实数字写摘要和洞察，每条附「依据」。点「加为任务」可存为待办。"],
        tip: ["งานติดตามเก็บไว้ในเบราว์เซอร์เครื่องนี้ เปลี่ยนเครื่องจะไม่เห็น", "Follow-up tasks are stored in this browser only — they won't appear on another device.", "跟进任务仅保存在本浏览器，换设备看不到。"],
      },
      {
        title: ["แม่แบบไหนตอบคำถามไหน", "Which template answers what", "哪个模板回答什么"],
        body: ["“สาขาไหนอ่อน” → ผลงานรายสาขา · “วางคนวันไหน/กี่โมง” → ช่วงเวลาขาย · “โปรคุ้มไหม” → ส่วนลดและโปรโมชั่น · “ใครต้องโค้ช” → พนักงานขาย · “ของอะไรต้องเติม/ค้าง” → สุขภาพสต๊อก · “ลูกค้ากลุ่มไหนหาย” → ลูกค้า · “ยกเลิกผิดปกติไหม” → ยกเลิกและคืน", "“Which branch is weak” → Branch performance · “When to staff” → Sales timing · “Was the promo worth it” → Discounts & promotions · “Who needs coaching” → Sales staff · “What to restock / what's stuck” → Stock health · “Which customers are lapsing” → Customers · “Unusual voids?” → Voids & returns", "「哪家门店弱」→ 门店业绩 ·「何时排班」→ 销售时段 ·「促销值不值」→ 折扣与促销 ·「谁需要辅导」→ 销售员工 ·「补什么/什么滞销」→ 库存健康 ·「哪些客户流失」→ 客户 ·「作废是否异常」→ 作废与退货"],
        tip: ["จำง่าย ๆ: คำถาม “ใคร” → พนักงาน/สาขา · “อะไร” → สินค้า · “เมื่อไร” → ช่วงเวลาขาย", "Rule of thumb: “who” → staff/branches · “what” → products · “when” → sales timing.", "简记：「谁」→ 员工/门店 ·「什么」→ 商品 ·「何时」→ 销售时段。"],
      },
      {
        target: "ai-dash-name",
        title: ["แม่แบบคือจุดเริ่ม", "Templates are a starting point", "模板只是起点"],
        body: ["เปิดแม่แบบ → ปรับการ์ด/ตัวกรองให้ตรงงานของเรา → บันทึกเป็นแดชบอร์ดของตัวเอง ครั้งหน้าเปิดจาก “ที่บันทึกไว้” ได้เลย", "Open a template → adjust cards/filters to your job → save it as your own dashboard. Next time open it from “Saved”.", "打开模板 → 按工作调整卡片/筛选 → 另存为自己的仪表盘，下次从「已保存」直接打开。"],
        tip: ["ตั้งชื่อใหม่ในช่องชื่อแดชบอร์ดก่อนบันทึก เช่น “ภาพรวม 7 วัน – ประชุมเช้าวันจันทร์” จะหาเจอง่ายในรายการที่บันทึกไว้", "Rename it in the dashboard name box before saving, e.g. “7-day overview – Monday meeting”, so it's easy to find later.", "保存前在仪表盘名称框中改名，如「7 天总览 – 周一晨会」，之后更容易找到。"],
      },
    ],
  },

  // ─────────────────────────────── 5 ───────────────────────────────
  {
    id: "ai-build",
    group: "ai",
    title: ["สร้างแดชบอร์ดใหม่ด้วย AI ตั้งแต่ต้น", "Build a new dashboard with AI from scratch", "用 AI 从零创建仪表盘"],
    summary: ["บอกเป้าหมายให้ชัด ดู AI ทดลองคำนวณ ตรวจบทสรุปกับหลักฐาน แล้วเติม/ปรับการ์ดจนใช้งานได้", "State a clear goal, watch the AI test-compute, check the summary against evidence, then add/adjust cards", "明确目标，查看 AI 试算，用依据核对摘要，再增补/调整卡片"],
    pages: [PAGE],
    start: PAGE,
    minutes: 7,
    perm: P,
    steps: [
      {
        title: ["เมื่อไรควรสร้างจากศูนย์", "When to build from scratch", "何时从零创建"],
        body: ["ใช้เมื่อไม่มีแม่แบบตรงเรื่อง เช่น ติดตามแบรนด์ใหม่ เปิดสาขาใหม่ หรือแคมเปญเฉพาะ\nแดชบอร์ดที่ดีควรตอบคำถามเดียวให้จบ ไม่ใช่รวมทุกอย่าง", "When no template fits — e.g. tracking a new brand, a new branch or a specific campaign.\nA good dashboard fully answers one question rather than showing everything.", "当没有合适模板时使用，如跟踪新品牌、新门店或特定活动。\n好的仪表盘应完整回答一个问题，而不是什么都放。"],
        tip: ["เขียนเป้าหมาย 1 ประโยคก่อน: “แดชบอร์ดนี้ช่วยให้ ___ ตัดสินใจเรื่อง ___” แล้วค่อยพิมพ์", "Write one sentence first: “This dashboard helps ___ decide ___”, then type it.", "先写一句话：「这个仪表盘帮助 ___ 决定 ___」，再输入。"],
      },
      {
        target: "ai-sources",
        title: ["เตรียมข้อมูล", "Prepare the data", "准备数据"],
        body: ["เปิดชุดข้อมูลที่เกี่ยวข้องและเลือกช่วงวันที่ให้ตรงเป้าหมาย (ทวนบท “เลือกข้อมูลและช่วงเวลา”)", "Turn on the related datasets and choose the date range for your goal (see “Pick the right data & date range”).", "开启相关数据集，并按目标选择日期范围（参见「选对数据与时间范围」）。"],
        tip: ["ถ้ามีแดชบอร์ดเปิดอยู่ ให้เลือก “สร้างแดชบอร์ดใหม่” ใต้ช่องถาม ไม่อย่างนั้น AI จะปรับอันเดิม", "If a dashboard is open, choose “Build a new one” under the ask box — otherwise the AI edits the current one.", "若已打开仪表盘，请在提问框下选「新建」，否则 AI 会修改当前仪表盘。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "(แดชบอร์ด|ติดตาม|ภาพรวม|วิเคราะห์|dashboard|track|overview|analy|仪表盘|跟踪|总览|分析)", minLength: 25, example: ["แดชบอร์ดติดตามยอดขายแบรนด์ Dreame รายสาขา 30 วันล่าสุด เทียบช่วงก่อน สำหรับผู้จัดการเขต พร้อมสินค้าขายดี 10 อันดับ อัตราส่วนลด และสาขาที่ต้องช่วยด่วน", "Dashboard tracking Dreame sales by branch, last 30 days vs previous, for area managers — with top 10 products, discount rate and branches needing urgent help", "跟踪 Dreame 各门店最近 30 天销售（对比上期）的仪表盘，供区域经理使用 — 含前 10 畅销商品、折扣率及急需支援的门店"] },
        title: ["เขียนเป้าหมายของแดชบอร์ด", "Write the dashboard goal", "写出仪表盘目标"],
        body: ["บอกว่า “แดชบอร์ดนี้ไว้ติดตามอะไร ใครใช้ อยากเห็นอะไรบ้าง” ยิ่งชัด การ์ดยิ่งตรง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Say what the dashboard tracks, who uses it and what they need to see. The clearer, the better the cards (optional — press Next and we'll fill in an example)", "说明「此仪表盘跟踪什么、谁用、想看到什么」，越清楚卡片越准（可选 — 点下一步自动填入示例）"],
        tip: ["บอก “ใครใช้” ด้วย เช่น ผู้จัดการเขต/หัวหน้าสาขา AI จะเลือกระดับรายละเอียดให้เหมาะ", "Say who uses it, e.g. area manager or branch lead — the AI picks the right level of detail.", "写明使用者，如区域经理或店长 — AI 会选择合适的细节层级。"],
      },
      {
        target: "ai-send",
        action: "click",
        title: ["กด “ให้ AI ออกแบบ”", "Click “Design with AI”", "点击「AI 设计」"],
        body: ["AI จะอ่านโครงข้อมูล ตั้งสมมติฐาน ทดลองคำนวณหลายครั้ง แล้วส่งแดชบอร์ดให้ตัวตรวจ", "The AI reads the data structure, forms hypotheses, runs several test computations, then submits the dashboard to the validator.", "AI 会读取数据结构、提出假设、多次试算，然后把仪表盘交给校验器。"],
        tip: ["โหมดพาทำ: AI ออกแบบจริง ใช้เวลาสักครู่ แต่ยังไม่มีอะไรถูกบันทึกจนกว่าจะกดบันทึก — ไม่อยากรอ กด “ถัดไป” ข้ามได้", "Practice mode: the AI really designs it (takes a moment), but nothing is saved until you press Save — skip with Next if you don't want to wait.", "练习模式：AI 会真实设计（需要一会儿），但在点保存前不会保存任何内容 — 不想等可点「下一步」跳过。"],
      },
      {
        target: "ai-progress",
        title: ["ระหว่างรอ", "While you wait", "等待期间"],
        body: ["AI ทดลองคำนวณได้ราว 16 ครั้งก่อนต้องส่งงาน ถ้าการ์ดไหนคำนวณไม่ได้ ตัวตรวจจะส่งกลับให้แก้จนผ่าน\nถ้า AI ไม่ส่งงานหรือใช้รอบเกิน ระบบใช้ “ร่างอัตโนมัติ” แทน", "The AI may run about 16 test queries before it must submit. Cards that fail are sent back until they pass.\nIf the AI doesn't submit or runs out of rounds, an “auto draft” is used instead.", "AI 在提交前约可试算 16 次。校验失败的卡片会退回修改直至通过。\n若 AI 未提交或超出轮次，系统改用「自动草稿」。"],
        tip: ["อยากหยุดกลางทาง กด “หยุด” (อยู่ตำแหน่งเดียวกับปุ่มส่ง) แล้วถามให้แคบลง เช่น ตัดเหลือ 1–2 เรื่อง", "Stop anytime with “Stop” (where the Send button was), then ask something narrower, e.g. cut to 1–2 topics.", "可随时点「停止」（在发送按钮的位置），再问得更窄，如只保留 1–2 个主题。"],
      },
      {
        target: "ai-meta",
        title: ["ใครออกแบบ ตรวจไปกี่จุด", "Who designed it, what was fixed", "谁设计的、修正了几处"],
        body: ["บรรทัดนี้บอกผู้ออกแบบ จำนวนครั้งที่ทดลองคำนวณ และจุดที่ตัวตรวจแก้อัตโนมัติ ถ้าเห็น “ร่างอัตโนมัติ” = ไม่ได้ใช้ AI ในรอบนี้", "This line shows the designer, number of test queries and auto-fixes. “Auto draft” means the AI wasn't used this time.", "此行显示设计者、试算次数和自动修正处数。看到「自动草稿」表示本次未使用 AI。"],
        tip: ["“แก้อัตโนมัติ” หลายจุดไม่ได้แปลว่าผิด — คือตัวตรวจจัดกราฟให้อ่านง่ายขึ้น แต่ควรดูการ์ดเหล่านั้นอีกรอบ", "Many auto-fixes doesn't mean wrong — the validator tidied the charts — but give those cards a second look.", "自动修正多不代表错误 — 校验器只是整理了图表，但值得再看一眼这些卡片。"],
      },
      {
        target: "ai-insights",
        title: ["อ่านบทสรุปและหลักฐาน", "Read the summary and evidence", "阅读摘要与依据"],
        body: ["ข้อสังเกตสีส้ม = ต้องระวัง · สีเขียว = ดี ทุกข้อควรมี “หลักฐาน” เป็นตัวเลข เทียบกับการ์ดว่าตรงกันไหมก่อนเชื่อ", "Orange insights = caution · Green = good. Each should cite numeric “evidence” — check it against the cards before trusting it.", "橙色洞察 = 需注意 · 绿色 = 良好。每条应附数字「依据」，先与卡片核对再相信。"],
        tip: ["ข้อสังเกตไหนไม่มีหลักฐานเป็นตัวเลข ให้ถาม AI ต่อว่า “ข้อ … มีหลักฐานอะไร” ก่อนนำไปใช้", "An insight without numeric evidence? Ask “What's the evidence for …?” before using it.", "没有数字依据的洞察，先追问「…的依据是什么」再使用。"],
      },
      {
        target: "ai-add-card",
        action: "click",
        title: ["เพิ่มการ์ดเอง", "Add a card yourself", "自己添加卡片"],
        body: ["ปุ่มนี้เพิ่มการ์ดเริ่มต้น (ยอดขายแยกตามสาขา) แล้วเปิดแผงปรับให้ทันที เลือกกราฟ/ข้อมูลเองได้ ไม่ต้องพิมพ์ — ลองกดดู (ยังไม่บันทึกจนกว่าจะกดบันทึกแดชบอร์ด)", "This adds a starter card (sales by branch) and opens its editor right away — pick chart and data yourself, no typing. Try it (nothing is saved until you save the dashboard).", "此按钮会添加一张初始卡片（按门店的销售额）并立即打开编辑面板，可自行选择图表和数据。试一下（保存仪表盘前不会保存）。"],
        tip: ["แผงปรับจะเปิดค้าง — กด Esc หรือกดนอกแผงเพื่อปิดก่อนไปขั้นต่อไป · ไม่อยากได้การ์ดนี้ กด “ลบการ์ด” ในแผง", "The editor stays open — press Esc or click outside to close it before moving on · don't want the card? Press “Remove” in the editor.", "编辑面板会保持打开 — 继续前按 Esc 或点外部关闭 · 不需要这张卡片可在面板中点「删除」。"],
      },
      {
        target: "ai-followups",
        title: ["ขัดเกลาด้วยการถามต่อ", "Refine with follow-ups", "用追问打磨"],
        body: ["สั่งปรับเป็นภาษาคนได้ เช่น “เพิ่มตารางไขว้ สาขา × แบรนด์” “เปลี่ยนแนวโน้มเป็นรายสัปดาห์” “สรุปให้ผู้บริหาร 3 ข้อ”", "Adjust in plain words, e.g. “Add a branch × brand pivot”, “Make trends weekly”, “3-point exec summary”.", "用日常语言调整，如「加入门店 × 品牌交叉表」「趋势改为按周」「给管理层的三点摘要」。"],
        tip: ["สั่งทีละเรื่องได้ผลดีกว่าสั่ง 5 เรื่องในประโยคเดียว และกด “ย้อนกลับ” ได้ถ้าไม่ชอบผล", "One change per message works better than five at once — and Undo is there if you don't like the result.", "每次只提一个修改比一次提五个效果更好 — 不满意可撤销。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { minLength: 12, example: ["เพิ่มตารางไขว้ สาขา × แบรนด์ และเปลี่ยนกราฟแนวโน้มเป็นรายสัปดาห์", "Add a branch × brand pivot and make the trend chart weekly", "添加门店 × 品牌交叉表，并把趋势图改为按周"] },
        title: ["ฝึกสั่งปรับเป็นภาษาคน", "Practice a plain-language adjustment", "练习用日常语言调整"],
        body: ["ลองพิมพ์คำสั่งปรับแดชบอร์ด 1–2 เรื่อง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nกดส่งเมื่ออยากเห็นผลจริง", "Type an instruction that adjusts 1–2 things (optional — press Next and we'll fill in an example)\nSend it when you want to see the real result.", "输入调整 1–2 处的指令（可选 — 点下一步自动填入示例）\n想看真实结果时再发送。"],
        tip: ["ระบุการ์ดให้ชัดว่าแก้อันไหน เช่น “การ์ดยอดขายรายสาขา” AI จะไม่ไปแก้การ์ดอื่นโดยไม่ตั้งใจ", "Name the card you mean, e.g. “the branch sales card”, so the AI doesn't change others by accident.", "明确指出要改哪张卡片，如「门店销售卡片」，避免 AI 误改其他卡片。"],
      },
      {
        title: ["แดชบอร์ดที่ดีหน้าตาเป็นอย่างไร", "What a good dashboard looks like", "好仪表盘长什么样"],
        body: ["KPI 4–6 ใบ + แนวโน้ม 1 ใบ + การแยกตามมิติสำคัญ 2–3 ใบ + ตาราง 1 ใบไว้ดูรายละเอียด\nระบบรับได้สูงสุด 18 การ์ด (KPI ไม่เกิน 6) การ์ดที่ซ้ำกันจะถูกตัดออกอัตโนมัติ", "4–6 KPIs + 1 trend + 2–3 key breakdowns + 1 detail table.\nUp to 18 cards (max 6 KPIs); duplicate cards are removed automatically.", "4–6 个 KPI + 1 个趋势 + 2–3 个关键维度拆分 + 1 个明细表。\n最多 18 张卡片（KPI 最多 6 张），重复卡片会被自动删除。"],
        tip: ["ก่อนบันทึก ลบการ์ดที่ “ดูแล้วไม่ได้ตัดสินใจอะไร” ออก — แดชบอร์ดยิ่งกระชับ ยิ่งถูกเปิดใช้จริง", "Before saving, delete cards that don't drive a decision — leaner dashboards get used more.", "保存前删掉「看了也不影响决策」的卡片 — 越精简越常被使用。"],
      },
    ],
  },

  // ─────────────────────────────── 6 ───────────────────────────────
  {
    id: "ai-edit-cards",
    group: "ai",
    title: ["ปรับการ์ด: ชนิดกราฟ · แยกตาม · ตัวชี้วัด", "Edit cards: chart type · breakdown · measure", "调整卡片：图表类型 · 维度 · 指标"],
    summary: ["กดหัวการ์ดเพื่อเปลี่ยนกราฟ มิติ ตัวชี้วัด การเทียบ อันดับ หรือสั่ง AI ปรับเฉพาะการ์ดนั้น", "Click a card title to change chart, breakdown, measure, comparison, top-N — or ask the AI to adjust just that card", "点击卡片标题即可更换图表、维度、指标、对比、前 N 名，或让 AI 只调整这张卡片"],
    pages: [PAGE],
    start: PAGE,
    minutes: 7,
    perm: P,
    steps: [
      {
        title: ["ทุกการ์ดปรับได้ด้วยคลิก", "Every card is click-adjustable", "每张卡片都可点击调整"],
        body: ["ยังไม่มีแดชบอร์ด? กดแม่แบบสักอันก่อน แล้วกลับมาทำตามขั้นต่อไป\nการปรับการ์ดไม่ต้องพิมพ์ และเห็นผลทันทีจากข้อมูลจริง", "No dashboard yet? Click any template first, then continue.\nAdjusting cards needs no typing and updates instantly from real data.", "还没有仪表盘？先点一个模板再继续。\n调整卡片无需输入，结果即时按真实数据更新。"],
        tip: ["การปรับการ์ดไม่เรียก AI จึงเร็วทันที — ใช้ปรับรูปแบบ ส่วน AI ใช้เมื่อต้องการ “ความหมาย”", "Card edits don't call the AI, so they're instant — use them for format; use the AI when you need meaning.", "调整卡片不调用 AI，所以即时生效 — 用于调整形式；需要「解读」时再用 AI。"],
      },
      {
        target: "ai-card-title",
        action: "click",
        title: ["กดหัวการ์ด", "Click a card title", "点击卡片标题"],
        body: ["กดที่ชื่อการ์ด (หรือปุ่ม “ปรับ” ที่โผล่ตอนชี้) แผงปรับการ์ดจะเปิดข้าง ๆ การ์ดนั้น", "Click the card's title (or the “Edit” button on hover) to open its editor next to the card.", "点击卡片名称（或悬停时出现的「调整」按钮），编辑面板会在卡片旁打开。"],
        tip: ["การ์ดที่กำลังแก้จะมีขอบม่วง · แผงปิดได้ด้วย Esc หรือกดนอกแผง", "The card being edited gets a purple outline · close the editor with Esc or by clicking outside.", "正在编辑的卡片带紫色边框 · 按 Esc 或点外部关闭面板。"],
      },
      {
        target: "ai-card-editor",
        action: "input",
        expect: { minLength: 4, example: ["ยอดขายสุทธิรายสาขา (เทียบช่วงก่อน)", "Net sales by branch (vs previous)", "各门店净销售额（对比上期）"] },
        title: ["ตั้งชื่อการ์ดให้สื่อความ", "Give the card a clear name", "给卡片起个清楚的名字"],
        body: ["ชื่อการ์ดอยู่บนสุดของแผง พิมพ์แก้ได้ทันที ลองตั้งชื่อที่บอก “วัดอะไร แยกตามอะไร” (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "The card name sits at the top of the editor and can be edited directly. Try a name that says what is measured and how it's split (optional — press Next and we'll fill in an example)", "卡片名称位于面板顶部，可直接修改。试着起一个说明「衡量什么、按什么拆分」的名字（可选 — 点下一步自动填入示例）"],
        tip: ["ชื่อการ์ดไปอยู่ในไฟล์ Excel และลิงก์แชร์ด้วย — ตั้งให้คนอื่นอ่านแล้วเข้าใจโดยไม่ต้องถาม", "Card names appear in the Excel export and shared links — make them clear to others.", "卡片名称会出现在 Excel 导出和共享链接中 — 让别人一看就懂。"],
      },
      {
        target: "ai-card-tips",
        title: ["คำแนะนำสำหรับการ์ดนี้", "Suggestions for this card", "此卡片的建议"],
        body: ["ระบบแนะนำมุมที่ยังไม่ได้ดู เช่น “แยกตามแบรนด์” “ดูเป็นแนวโน้มตามเวลา” “ดูเป็นตารางพร้อมสัดส่วน” กดครั้งเดียวเปลี่ยนเลย", "It suggests angles you haven't looked at, e.g. “By brand”, “Show as trend over time”, “Table with share”. One click applies it.", "系统推荐尚未查看的角度，如「按品牌」「按时间趋势」「表格含占比」，一键应用。"],
        tip: ["ลองกดได้ไม่ต้องกลัว ไม่ชอบก็กดปุ่มย้อนกลับบนแถบชื่อแดชบอร์ด", "Try them freely — use Undo in the dashboard toolbar if you don't like the result.", "可放心尝试 — 不满意可用仪表盘工具栏的撤销。"],
      },
      {
        target: "ai-card-viz",
        title: ["ชนิดกราฟ", "Chart type", "图表类型"],
        body: ["ปุ่มที่จางกดไม่ได้เพราะไม่เข้ากับข้อมูล: เส้น/พื้นที่ ต้องมีมิติเวลา · แท่งซ้อน แท่ง 100% ตารางไขว้ แผนที่ความร้อน ต้องแยก 2 มิติ · ตัวเลข KPI ต้องไม่แยก", "Faded buttons don't fit the data: line/area need a time axis · stacked, 100%, pivot, heatmap need 2 breakdowns · KPI needs no breakdown.", "变淡的按钮与数据不匹配：折线/面积需时间维度 · 堆叠、100%、交叉表、热力图需 2 个维度 · KPI 不能拆分。"],
        tip: ["ชี้เมาส์ที่ปุ่มจางจะบอกว่าขาดอะไร เช่น “ต้องมีมิติเวลา” — เพิ่มมิตินั้นในส่วน “แยกตาม” ก่อน", "Hover a faded button to see what's missing, e.g. “needs a time dimension” — add it under “Break down by” first.", "悬停变淡的按钮可看缺少什么，如「需要时间维度」— 先在「按维度」中添加。"],
      },
      {
        target: "ai-card-dims",
        title: ["แยกตาม · ซ้อนด้วย · ช่วงละ", "Break down by · then by · per", "按 · 再按 · 每"],
        body: ["เลือกมิติหลัก (เช่น สาขา) และมิติที่สอง (ซ้อนด้วย แบรนด์) ถ้าเป็นเวลาเลือกได้ว่า “ช่วงละ” วัน สัปดาห์ เดือน ไตรมาส\nช่วงยาวควรดูรายสัปดาห์/เดือน จะเห็นแนวโน้มชัดกว่ารายวัน", "Pick the main breakdown (e.g. branch) and a second one (then by brand). For time, choose per day/week/month/quarter.\nFor long ranges, weekly/monthly shows trends more clearly than daily.", "选择主维度（如门店）和第二维度（再按品牌）。时间维度可选每日/周/月/季度。\n时间较长时按周/月比按日更能看清趋势。"],
        tip: ["“ไม่แยก (รวม)” = ตัวเลขเดียว เหมาะกับการ์ด KPI · ถ้ากลุ่มเยอะ ใช้แท่งนอนหรือตาราง จะอ่านง่ายกว่า", "“None (total)” = one number, ideal for KPIs · many groups? Horizontal bars or a table read better.", "「不拆分」= 单一数字，适合 KPI · 分组多时用横条或表格更易读。"],
      },
      {
        target: "ai-card-measure",
        title: ["ตัวชี้วัด", "Measure", "指标"],
        body: ["เปลี่ยนสิ่งที่วัด เช่น ยอดขายสุทธิ → จำนวนบิล หรือ ส่วนลด\nถ้าการ์ดใช้สูตร (เช่น บิลเฉลี่ย % ส่วนลด) การกดเลือกตัวชี้วัดจะแทนสูตรด้วยตัวเดียว — ใช้ “ย้อนกลับ” ได้ถ้าเผลอ", "Change what is measured, e.g. net sales → bills or discount.\nIf the card uses a formula (average bill, discount %), picking a measure replaces it with a single one — use Undo if needed.", "更换衡量内容，如净销售额 → 单数或折扣。\n若卡片使用公式（客单价、折扣率），选择指标会替换为单一指标 — 误操作可用「撤销」。"],
        tip: ["อยากได้สูตร เช่น “บิลเฉลี่ย” หรือ “% ส่วนลด” ให้สั่งผ่านช่อง AI ด้านล่าง — ปุ่มตรงนี้เลือกได้ทีละตัวชี้วัด", "Need a formula like average bill or discount %? Ask in the AI box below — these buttons pick one measure at a time.", "需要客单价、折扣率等公式？请在下方 AI 框中提出 — 这里的按钮一次只选一个指标。"],
      },
      {
        target: "ai-card-options",
        title: ["ตัวเลือก", "Options", "选项"],
        body: ["เทียบช่วงก่อน · เรียงมาก→น้อย / น้อย→มาก · ครึ่งจอ/เต็มจอ · แสดง 5/10/15 อันดับ หรือทั้งหมด", "Compare with previous · sort high→low / low→high · half/full width · show top 5/10/15 or all.", "对比上期 · 降序/升序 · 半宽/全宽 · 显示前 5/10/15 名或全部。"],
        tip: ["การ์ดที่ใช้ตัดสินใจ เปิด “เทียบช่วงก่อน” เสมอ — ตัวเลขเดี่ยว ๆ ไม่บอกว่าดีขึ้นหรือแย่ลง", "Turn on “vs previous” for decision cards — a lone number doesn't say better or worse.", "决策类卡片务必开启「对比上期」— 单独一个数字看不出变好还是变差。"],
      },
      {
        target: "ai-card-ai",
        action: "input",
        expect: { minLength: 6, example: ["แยกเฉพาะแบรนด์ Dreame เป็นรายสัปดาห์ และเทียบช่วงก่อน", "Only Dreame, weekly, compared with the previous period", "仅 Dreame，按周，并对比上期"] },
        title: ["สั่ง AI ปรับเฉพาะการ์ดนี้", "Ask the AI about this card only", "让 AI 只调整这张卡片"],
        body: ["ลองพิมพ์สิ่งที่อยากให้การ์ดนี้เป็น (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) หรือใช้ปุ่มลัด “อธิบายการ์ดนี้” “หาสาเหตุที่ตัวเลขเปลี่ยน” “ทำให้ช่วยตัดสินใจได้ดีขึ้น”\nกด Enter หรือปุ่มส่งเมื่อพร้อมให้ AI ทำงานจริง", "Type what you want this card to become (optional — press Next and we'll fill in an example), or use the shortcuts “Explain this card”, “Why did it change?”, “Make it more useful”.\nPress Enter or Send when you want the AI to really run.", "输入你希望这张卡片变成什么（可选 — 点下一步自动填入示例），或用快捷按钮「解释」「为何变化」「更有用」。\n想让 AI 真正执行时按 Enter 或发送。"],
        tip: ["สั่งเฉพาะการ์ดนี้ AI จะไม่ไปแตะการ์ดอื่น — ปลอดภัยกว่าสั่งทั้งแดชบอร์ด", "Card-level requests leave other cards untouched — safer than asking about the whole dashboard.", "针对单卡的指令不会动到其他卡片 — 比改整个仪表盘更安全。"],
      },
      {
        target: "ai-card-actions",
        title: ["ทำสำเนา หรือ ลบ", "Duplicate or remove", "复制或删除"],
        body: ["ทำสำเนาไว้ลองเปลี่ยนแบบอื่นโดยไม่เสียของเดิม · ลบการ์ดที่ไม่ช่วยตัดสินใจ\nแผงปิดได้ด้วย Esc หรือกดนอกแผง การเปลี่ยนมีผลทันที", "Duplicate to experiment without losing the original · remove cards that don't help decisions.\nClose with Esc or by clicking outside; changes apply immediately.", "复制后可尝试其他样式而不丢原卡 · 删除无助决策的卡片。\n按 Esc 或点外部关闭，修改即时生效。"],
        tip: ["อยากเทียบ 2 แบบ เช่น แท่ง vs เส้น ให้ทำสำเนาแล้วเปลี่ยนเฉพาะสำเนา ดูคู่กันแล้วค่อยลบอันที่แพ้", "To compare two styles (bar vs line), duplicate, change only the copy, view side by side, then delete the loser.", "想比较两种样式（柱状 vs 折线）就复制一张只改副本，并排看后删掉较差的。"],
      },
      {
        target: "ai-undo",
        title: ["ย้อนกลับ / ทำซ้ำ", "Undo / redo", "撤销 / 重做"],
        body: ["เปลี่ยนแล้วไม่ชอบ กดย้อนกลับได้ (จำได้ราว 40 ขั้น) รวมถึงการเปลี่ยนที่ AI ทำให้", "Don't like a change? Undo it (about 40 steps remembered), including changes the AI made.", "不满意可撤销（约记录 40 步），包括 AI 做的修改。"],
        tip: ["ปุ่มทางขวาของย้อนกลับคือ “ทำซ้ำ” — ย้อนเกินไปกดเดินหน้ากลับได้", "The button right of Undo is Redo — went back too far? Step forward again.", "撤销右边的是「重做」— 撤销过头可再前进。"],
      },
      {
        title: ["ทำไมกราฟเปลี่ยนเอง", "Why a chart changed by itself", "为什么图表会自己变"],
        body: ["ตัวตรวจจัดกราฟให้อ่านง่ายตามหลักการ: วงกลมเกิน 6 กลุ่ม → 5 อันดับ + “อื่น ๆ” · แท่งตั้งเกิน 12 หมวด → แท่งนอน 15 อันดับ · กราฟเส้นที่ไม่ใช่เวลา → แท่ง · ค่าติดลบในวงกลม → แท่ง", "The validator keeps charts readable: donut with >6 groups → top 5 + “Others” · vertical bar with >12 categories → horizontal top 15 · line without time → bar · negative values in a donut → bar.", "校验器会让图表易读：环形图超过 6 组 → 前 5 + 「其他」· 竖条超过 12 类 → 横条前 15 · 非时间的折线 → 柱状 · 环形图含负值 → 柱状。"],
        tip: ["อยากได้วงกลมจริง ๆ ให้ตั้ง “แสดง 5 อันดับ” เอง ตัวตรวจจะไม่เปลี่ยนเป็นแท่ง", "Really want a donut? Set “Top 5” yourself so the validator keeps it.", "确实想要环形图？自己设为「前 5 名」，校验器就会保留。"],
      },
    ],
  },

  // ─────────────────────────────── 7 ───────────────────────────────
  {
    id: "ai-filters",
    group: "ai",
    title: ["ตัวกรองทั้งแดชบอร์ด", "Dashboard-wide filters", "仪表盘全局筛选"],
    summary: ["กรองครั้งเดียวมีผลทุกการ์ด — จากแถบตัวกรอง บทวิเคราะห์อัตโนมัติ หรือการเจาะข้อมูล", "One filter applies to every card — from the filter bar, the auto-analysis or a drill-down", "一次筛选作用于所有卡片 — 来自筛选栏、自动分析或下钻"],
    pages: [PAGE],
    start: PAGE,
    minutes: 5,
    perm: P,
    steps: [
      {
        title: ["กรองทีเดียว ทุกการ์ดเปลี่ยน", "Filter once, every card follows", "筛选一次，所有卡片跟随"],
        body: ["ตัวกรองทั้งแดชบอร์ดใช้กับทุกการ์ดที่มีช่องข้อมูลนั้น เช่น กรองแบรนด์ = Dreame การ์ดยอดขาย สินค้า พนักงาน จะเหลือเฉพาะ Dreame ทั้งหมด\n(ต้องเปิดแดชบอร์ดก่อน แถบนี้จึงโผล่)", "Dashboard filters apply to every card that has that field, e.g. brand = Dreame narrows sales, product and staff cards all at once.\n(Open a dashboard first for this bar to appear.)", "全局筛选作用于所有包含该字段的卡片，如品牌 = Dreame，销售、商品、员工卡片会同时只显示 Dreame。\n（需先打开仪表盘才会出现此栏。）"],
        tip: ["ลองกรอง-ล้างได้ไม่จำกัด ตัวกรองแค่ซ่อนข้อมูลบนจอ ไม่ลบข้อมูลจริง", "Filter and clear as often as you like — filters only hide data on screen, nothing is deleted.", "可随意筛选和清除 — 筛选只隐藏屏幕上的数据，不会删除任何数据。"],
      },
      {
        target: "ai-filters",
        title: ["แถบตัวกรอง", "The filter bar", "筛选栏"],
        body: ["มีปุ่มทุกมิติที่มีในข้อมูล เช่น สาขา แบรนด์ ช่องทาง วิธีชำระ พนักงาน หมวด แหล่งข้อมูล ประเภทลูกค้า วัน ชั่วโมง\nกดแล้วติ๊กได้หลายค่า มีจำนวนแถวกำกับ ค้นหาค่าได้ เลือกทั้งหมด/ล้างได้\nแถบนี้ติดอยู่บนจอเวลาเลื่อนลง", "There's a button for every dimension in the data — branch, brand, channel, payment, staff, category, source, customer type, weekday, hour.\nTick several values (with row counts), search values, select all/clear.\nThe bar stays pinned as you scroll.", "数据中每个维度都有按钮 — 门店、品牌、渠道、支付方式、员工、类别、数据来源、客户类型、星期、小时。\n可多选（附行数）、搜索、全选/清除。\n向下滚动时此栏固定在顶部。"],
        tip: ["ติ๊กหลายค่าในปุ่มเดียว = “หรือ” (สาขา A หรือ B) · กรองหลายปุ่ม = “และ” (สาขา A และ แบรนด์ X)", "Several values in one button = OR (branch A or B) · several buttons = AND (branch A and brand X).", "同一按钮多选 = 或（门店 A 或 B）· 多个按钮 = 且（门店 A 且 品牌 X）。"],
      },
      {
        title: ["ป้ายตัวกรองพิเศษ", "Special filter chips", "特殊筛选标签"],
        body: ["ตัวกรองที่มาจากการเจาะกราฟเวลา (เช่น สัปดาห์ 2026-11-23) จะขึ้นเป็นป้ายสีม่วง กด × เพื่อเอาออก", "Filters from drilling into a time chart (e.g. week 2026-11-23) appear as purple chips — click × to remove.", "从时间图下钻产生的筛选（如 2026-11-23 那周）会显示为紫色标签，点 × 移除。"],
        tip: ["ป้ายม่วงไม่อยู่ในปุ่มตัวกรองปกติ — ถ้ายอดแปลก ให้มองหาป้ายม่วงข้างแถบด้วย", "Purple chips don't appear inside the regular filter buttons — if numbers look odd, look for chips beside the bar too.", "紫色标签不在常规筛选按钮内 — 数字异常时也要看看栏旁的紫色标签。"],
      },
      {
        target: "ai-biz",
        title: ["กรองจากบทวิเคราะห์", "Filter from the analysis", "从分析中筛选"],
        body: ["ข้อไหนมีปุ่ม “กรองดู” เช่น “สาขาที่ยอดหายมากสุด” กดแล้วทั้งแดชบอร์ดจะเหลือเฉพาะสาขานั้นทันที", "Items with “Filter”, e.g. “Biggest drop branch”, narrow the whole dashboard to that branch in one click.", "带「筛选查看」的条目，如「下滑最多的门店」，一键将整个仪表盘限定为该门店。"],
        tip: ["กด “กรองดู” แล้วอยากกลับมาดูทั้งหมด ให้ล้างตัวกรองนั้นที่แถบตัวกรอง", "After “Filter”, clear it in the filter bar to see everything again.", "点了「筛选查看」想看全部，请在筛选栏清除该筛选。"],
      },
      {
        target: "ai-drill-hint",
        title: ["กรองจากการเจาะข้อมูล", "Filter from a drill-down", "从下钻中筛选"],
        body: ["กดส่วนของกราฟ → ลิ้นชักเจาะข้อมูลเปิด → ปุ่ม “กรองทั้งแดชบอร์ดด้วยค่านี้” (ดูบทเจาะที่มาของตัวเลข)", "Click a chart part → the drill drawer opens → “Filter the whole dashboard by this” (see the drill-down chapter).", "点击图表某部分 → 打开下钻抽屉 → 「用此值筛选整个仪表盘」（见下钻一章）。"],
        tip: ["เจาะก่อน กรองทีหลัง: ดูในลิ้นชักให้แน่ใจว่าเป็นส่วนที่ต้องการ แล้วค่อยกรองทั้งแดชบอร์ด", "Drill first, filter second: confirm it's the right slice in the drawer, then filter the whole dashboard.", "先下钻后筛选：在抽屉里确认是所需部分，再筛选整个仪表盘。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { minLength: 10, example: ["ทำไมยอดในตัวกรองที่เลือกอยู่ถึงลดลง และควรแก้ที่อะไรก่อน", "Why did sales drop for the current filter, and what should we fix first?", "当前筛选范围的销售为何下降？应先改进什么？"] },
        title: ["AI รู้ว่ากรองอะไรอยู่", "The AI knows your filters", "AI 知道当前筛选"],
        body: ["บรรทัด “กำลังดู” บอกตัวกรองที่ใช้อยู่ และทุกครั้งที่ถาม AI ระบบส่งตัวกรองไปด้วย เช่น กรองสาขาอยู่แล้วถาม “ทำไมยอดตก” = ถามเฉพาะสาขานั้น\nลองพิมพ์คำถามต่อจากตัวกรองที่ใช้อยู่ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "The “Viewing” line lists active filters, and they're sent with every question — filtering a branch then asking “why did sales drop” asks about that branch only.\nTry typing a question about the current filter (optional — press Next and we'll fill in an example)", "「正在查看」一行列出当前筛选，提问时会一并发送 — 已筛选门店再问「为何下滑」即只针对该门店。\n试着针对当前筛选输入问题（可选 — 点下一步自动填入示例）"],
        tip: ["กรองไว้แล้วไม่ต้องพิมพ์ชื่อสาขาซ้ำ — แต่ถ้าจะถามเรื่องอื่น ให้ล้างตัวกรองก่อน", "No need to retype the branch if it's filtered — but clear filters before asking about something else.", "已筛选门店就无需再写门店名 — 但问其他事前请先清除筛选。"],
      },
      {
        title: ["ข้อควรระวัง", "Watch out", "注意事项"],
        body: ["การ์ดที่ไม่มีช่องนั้นจะไม่ถูกกรอง เช่น กรอง “วิธีชำระ” แล้วการ์ดสต๊อกหรือยอดขายรายสินค้ายังเป็นยอดรวมเดิม — อ่านหัวการ์ดให้ดีก่อนสรุป\nตัวกรองถูกบันทึกไปกับแดชบอร์ดด้วย เปิดครั้งหน้าจะยังกรองอยู่", "Cards without that field aren't filtered — e.g. filtering “payment” leaves stock or item-sales cards at their full totals. Read card titles before concluding.\nFilters are saved with the dashboard and remain next time.", "没有该字段的卡片不会被筛选 — 如筛选「支付方式」后，库存或按商品销售卡片仍是总数。下结论前看清卡片标题。\n筛选会随仪表盘保存，下次打开仍生效。"],
        tip: ["ก่อนบันทึก ล้างตัวกรองชั่วคราวออก เว้นแต่ตั้งใจให้แดชบอร์ดนี้กรองถาวร (เช่น แดชบอร์ดของแบรนด์เดียว)", "Before saving, clear temporary filters — unless the dashboard is meant to stay filtered (e.g. one brand).", "保存前清除临时筛选 — 除非仪表盘本就应固定筛选（如单一品牌）。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["กรองเพื่อ “เจาะเรื่องเดียว” แล้วล้างเมื่อเปลี่ยนเรื่อง — ตัวกรองค้างเป็นสาเหตุอันดับต้น ๆ ที่ทำให้ตัวเลขดู “ผิด”", "Filter to focus on one topic, then clear when switching — leftover filters are a top reason numbers look “wrong”.", "筛选用于「聚焦一件事」，换主题时清除 — 遗留筛选是数字看起来「不对」的常见原因。"],
        tip: ["นิสัยดี: ก่อนส่งภาพหน้าจอให้ใคร มองบรรทัด “กำลังดู” ทุกครั้งว่ากรองอะไรอยู่", "Good habit: before sending a screenshot, check the “Viewing” line for active filters.", "好习惯：发截图前先看「正在查看」行有哪些筛选。"],
      },
    ],
  },

  // ─────────────────────────────── 8 ───────────────────────────────
  {
    id: "ai-drill-verify",
    group: "ai",
    title: ["เจาะที่มาของตัวเลขและตรวจความถูกต้อง", "Drill into the numbers & verify them", "下钻数字来源并核对准确性"],
    summary: ["อย่าเชื่อทันที: กดเจาะดูรายการจริง เปิดบิล ดูตารางข้อมูล และเทียบกับหน้ายอดขาย", "Never trust blindly: drill to real rows, open bills, use the data table, and cross-check with the sales page", "不要盲信：下钻到明细、打开单据、查看数据表，并与销售页核对"],
    pages: [PAGE],
    start: PAGE,
    minutes: 8,
    perm: P,
    steps: [
      {
        title: ["ตรวจ 3 ชั้นก่อนตัดสินใจ", "3 levels of checking", "决策前三层核对"],
        body: ["① เจาะกราฟดูว่าตัวเลขมาจากอะไร ② ดูรายการจริง/ตารางข้อมูล ③ เทียบยอดรวมกับหน้ายอดขาย\nยิ่งเรื่องใหญ่ (ย้ายคน ปิดโปร สั่งของ) ยิ่งต้องตรวจครบ 3 ชั้น", "① Drill into the chart to see what makes up the number ② Look at actual rows / the data table ③ Cross-check totals with the sales page.\nThe bigger the decision (moving staff, stopping a promo, ordering stock), the more you need all 3.", "① 下钻图表看数字由什么构成 ② 查看明细/数据表 ③ 与销售页核对合计。\n决策越大（调人、停促销、订货），越要做完三层。"],
        tip: ["ตั้งกติกาทีม: ตัวเลขที่ใช้สั่งงาน ต้องเปิดดูรายการจริงอย่างน้อย 1 ครั้ง", "Team rule: any number used to assign work must be drilled to real rows at least once.", "团队规则：用于安排工作的数字至少下钻看一次明细。"],
      },
      {
        target: "ai-drill-hint",
        title: ["กดที่กราฟเพื่อเจาะ", "Click the chart to drill", "点击图表下钻"],
        body: ["กดแท่ง ชิ้นวงกลม จุด แถวตาราง หรือช่องในตารางไขว้ของการ์ดไหนก็ได้ ระบบเปิดลิ้นชักเจาะข้อมูลของส่วนนั้น", "Click any bar, slice, point, table row or pivot cell on any card to open the drill drawer for that part.", "点击任一卡片的柱、扇区、点、表格行或交叉表单元格，即可打开该部分的下钻抽屉。"],
        tip: ["ตารางไขว้กดได้ทีละช่อง — เจาะคู่ สาขา × แบรนด์ ที่ผิดปกติได้ตรงจุด", "In a pivot each cell is clickable — drill straight into an odd branch × brand pair.", "交叉表每个单元格都可点 — 可直接下钻异常的门店 × 品牌组合。"],
      },
      {
        target: "ai-drill",
        title: ["ในลิ้นชักเจาะข้อมูล", "Inside the drill drawer", "下钻抽屉内容"],
        body: ["ด้านบน: KPI ของส่วนนั้นและ % ของทั้งหมด · แนวโน้ม · แยกย่อยตามมิติอื่น (กดเจาะต่อได้หลายชั้น ย้อนกลับ 1 ชั้นได้) · รายการจริงเรียงจากมากไปน้อย", "Top: KPIs for that part and % of total · trend · breakdowns by other dimensions (drill further, step back one level) · actual rows sorted high to low.", "顶部：该部分的 KPI 与占总数 % · 趋势 · 按其他维度拆分（可多层下钻、可返回一层）· 明细按从大到小排序。"],
        tip: ["เจาะหลายชั้นแล้วหลง ดูเส้นทางด้านบนลิ้นชัก แล้วกดย้อนกลับทีละชั้น", "Lost after several levels? Check the path at the top of the drawer and step back one level at a time.", "多层下钻后迷路？看抽屉顶部的路径，逐层返回。"],
      },
      {
        target: "ai-drill-rows",
        title: ["รายการจริง = หลักฐาน", "Actual rows = evidence", "明细 = 证据"],
        body: ["แสดงสูงสุด 100 รายการแรก เลขบิลกดได้ เปิดบิลนั้นในหน้ายอดขาย (แท็บใหม่) — ลองเปิด 1–2 บิลที่ยอดสูงสุดดูว่าเป็นการขายจริง ไม่ใช่บิลผิดปกติ", "Shows up to the first 100 rows. Bill numbers are links that open the bill on the sales page (new tab) — open the top 1–2 to confirm they're real sales, not anomalies.", "最多显示前 100 条。单号可点击，在销售页（新标签）打开该单据 — 打开金额最高的 1–2 张，确认是真实销售而非异常单。"],
        tip: ["ยอดพุ่งเพราะบิลใหญ่บิลเดียว (เช่น ขายส่ง) ไม่ใช่แนวโน้ม — อย่าเอาไปตั้งเป้าทั้งสาขา", "A spike from a single huge bill (e.g. wholesale) is not a trend — don't set branch targets on it.", "单张大额单（如批发）造成的峰值不是趋势 — 不要据此设门店目标。"],
      },
      {
        target: "ai-drill-apply",
        title: ["กรองทั้งแดชบอร์ดด้วยค่านี้", "Filter the whole dashboard by this", "用此值筛选整个仪表盘"],
        body: ["เจอส่วนที่น่าสนใจแล้ว กดปุ่มนี้ให้ทุกการ์ดเหลือเฉพาะส่วนนั้น เพื่อดูเรื่องเดียวกันจากหลายมุม", "Found something interesting? Press this to narrow every card to it and see the same story from many angles.", "发现有意思的部分后，点此让所有卡片只显示该部分，从多角度看同一件事。"],
        tip: ["กดแล้วลิ้นชักปิดเอง และตัวกรองไปขึ้นที่แถบตัวกรอง — อย่าลืมล้างเมื่อเปลี่ยนเรื่อง", "The drawer closes and the filter appears in the filter bar — remember to clear it when switching topics.", "点后抽屉自动关闭，筛选出现在筛选栏 — 换主题时记得清除。"],
      },
      {
        target: "ai-canvas-grid",
        action: "click",
        title: ["สลับไปตารางข้อมูล", "Switch to the data table", "切换到数据表"],
        body: ["กด “ตารางข้อมูล (แบบ Excel)” เพื่อดูข้อมูลรายแถวที่อยู่หลังแดชบอร์ด (สลับมุมมองเฉย ๆ ไม่ได้บันทึกอะไร)", "Click “Data table (Excel-like)” to see the row-level data behind the dashboard (just a view switch, nothing is saved).", "点击「数据表」查看仪表盘背后的逐行数据（只是切换视图，不会保存任何内容）。"],
        tip: ["กลับมาดูแดชบอร์ด กดปุ่ม “แดชบอร์ด” ข้าง ๆ — การ์ดยังอยู่ครบ", "Press “Dashboard” beside it to go back — your cards are all still there.", "点旁边的「仪表盘」返回 — 卡片都还在。"],
      },
      {
        target: "ai-grid",
        title: ["ตารางข้อมูลแบบ Excel", "The Excel-like data table", "类 Excel 数据表"],
        body: ["เลือกชุดข้อมูล ค้นหาทุกคอลัมน์ กดหัวคอลัมน์เพื่อกรอง (ติ๊กค่า/ช่วงตัวเลข/มีคำว่า) และเรียง ซ่อนคอลัมน์ได้ มีแถวผลรวม ใช้ตัวกรองทั้งแดชบอร์ดด้วย (ปิดได้) และส่งออก Excel ตามที่กรอง", "Pick a dataset, search all columns, click headers to filter (tick values / number range / contains) and sort, hide columns, see totals, apply dashboard filters (can toggle off), export filtered rows to Excel.", "选择数据集、全列搜索、点列标题筛选（勾选值/数值范围/包含）与排序、隐藏列、查看合计行、同时应用全局筛选（可关闭），并按筛选结果导出 Excel。"],
        tip: ["กรองในตารางแล้วกด Excel จะได้ไฟล์เฉพาะแถวที่กรอง — เหมาะส่งให้สาขาตรวจบิลของตัวเอง", "Filter the table, then Excel exports only those rows — handy for sending a branch its own bills to check.", "表格筛选后导出 Excel 仅含筛选行 — 适合发给门店核对自己的单据。"],
      },
      {
        path: "/admin/sales",
        title: ["เทียบกับหน้ายอดขาย", "Cross-check with the sales page", "与销售页核对"],
        body: ["ตั้งช่วงวันที่และตัวกรองให้เหมือนกัน แล้วเทียบยอดขายสุทธิรวมกับการ์ด KPI ใน AI ควรตรงกันหรือใกล้เคียงมาก\nถ้าต่าง มักมาจาก: ช่วงวันที่ไม่ตรง · ตัวกรองค้าง · นับ/ไม่นับบิลยกเลิก · POS vs Lark · ใช้ยอดรายสินค้าแทนรายบิล", "Set the same date range and filters, then compare total net sales with the AI KPI card — they should match or be very close.\nCommon causes of differences: different range · leftover filter · voids included/excluded · POS vs Lark · item totals used instead of bill totals.", "设置相同日期和筛选，比较净销售合计与 AI 的 KPI 卡 — 应一致或非常接近。\n常见差异原因：日期不一致 · 遗留筛选 · 是否计入作废单 · POS vs Lark · 用了按商品合计而非按单合计。"],
        tip: ["เปิดสองแท็บเบราว์เซอร์คู่กัน (ผู้ช่วย AI กับหน้ายอดขาย) จะเทียบง่ายกว่าสลับไปมา", "Open the AI page and the sales page in two browser tabs side by side — easier than switching back and forth.", "将 AI 页和销售页开在两个浏览器标签并排对照，比来回切换更方便。"],
      },
      {
        title: ["สัญญาณว่าการ์ดอาจผิด", "Red flags on a card", "卡片可能有误的信号"],
        body: ["• ขึ้นหมายเหตุ “ไม่มีข้อมูลตามเงื่อนไข” • ตัวเลขเป็นศูนย์หรือกลมผิดปกติ • % เปลี่ยนแปลงสูงมากจากฐานเล็ก • การ์ดบิลที่ไม่ได้กรองเฉพาะบิลขาย (รวมยกเลิก)\nเจอแล้วสั่ง AI ให้ชัด เช่น “การ์ดยอดขายรายสาขา ให้นับเฉพาะบิลขาย ไม่รวมยกเลิก”", "• A “no data for these conditions” note • Zero or suspiciously round numbers • Huge % change from a tiny base • Bill cards not limited to sales (voids included).\nThen tell the AI precisely, e.g. “On the branch sales card, count sold bills only, exclude voids.”", "• 出现「无符合条件的数据」提示 • 数字为零或异常整齐 • 小基数导致巨大 % 变化 • 单据卡片未限定销售单（含作废）。\n发现后明确告诉 AI，如「门店销售卡片只计销售单，不含作废」。"],
        tip: ["เจอการ์ดผิด จดไว้ว่าผิดเพราะอะไร (เช่น ลืมตัดบิลยกเลิก) แล้วใส่เงื่อนไขนั้นในคำถามครั้งหน้าตั้งแต่ต้น", "Found a wrong card? Note why (e.g. voids not excluded) and put that condition in your question from the start next time.", "发现错误卡片就记下原因（如未排除作废单），下次提问时一开始就写进条件。"],
      },
    ],
  },

  // ─────────────────────────────── 9 ───────────────────────────────
  {
    id: "ai-read-charts",
    group: "ai",
    title: ["อ่านกราฟและตัวเลขให้ถูก", "Read charts and numbers correctly", "正确解读图表与数字"],
    summary: ["แนวโน้ม สัดส่วน การเทียบช่วงก่อน ค่าผิดปกติ และการแยกยอดเป็นบิล × บิลเฉลี่ย", "Trends, shares, period comparisons, outliers, and splitting sales into bills × average bill", "趋势、占比、与上期对比、异常值，以及把销售拆成单数 × 客单价"],
    pages: [PAGE],
    start: PAGE,
    minutes: 7,
    perm: P,
    steps: [
      {
        title: ["อ่าน 3 อย่างก่อนดูกราฟ", "Read 3 things before the chart", "看图前先读三样"],
        body: ["① ชื่อและคำอธิบายการ์ด ② ช่วงวันที่ที่เลือกอยู่ ③ หน่วย — บาท ชิ้น % วัน หรือจำนวน\nหลายครั้งที่ “อ่านผิด” เพราะดูยอดเงินเป็นจำนวนชิ้น หรือดูข้อมูลคนละช่วง", "① Card title and subtitle ② The selected date range ③ The unit — baht, pieces, %, days or count.\nMany misreads come from taking money for pieces or looking at a different period.", "① 卡片标题与副标题 ② 当前日期范围 ③ 单位 — 泰铢、件、%、天或数量。\n很多误读来自把金额当件数，或看错时间段。"],
        tip: ["ชี้เมาส์ที่กราฟจะเห็นตัวเลขจริงของจุดนั้น — อย่ากะจากความสูงของแท่ง", "Hover a chart to see the exact value — don't estimate from bar heights.", "悬停图表可看到精确数值 — 不要凭柱高估算。"],
      },
      {
        target: "ai-card",
        title: ["KPI และการเทียบช่วงก่อน", "KPIs and period comparison", "KPI 与上期对比"],
        body: ["% บนการ์ด KPI = เปลี่ยนจากช่วงก่อนหน้ายาวเท่ากัน ดูทั้ง % และตัวเลขจริง: +50% จาก 2 บิลเป็น 3 บิล ไม่ได้มีความหมายเท่า +5% ของทั้งบริษัท", "The % on a KPI = change vs the previous equal-length period. Read both % and the absolute value: +50% from 2 to 3 bills means far less than +5% company-wide.", "KPI 上的 % = 与等长上期相比的变化。同时看 % 和绝对值：从 2 单到 3 单的 +50%，远不如全公司 +5% 有意义。"],
        tip: ["ลูกศรลงไม่ได้แปลว่าแย่เสมอ — เช่น “ส่วนลด” ลดลงคือเรื่องดี อ่านชื่อตัวชี้วัดก่อนตีความ", "A down arrow isn't always bad — e.g. a falling “discount” is good. Read the measure name first.", "下降箭头不一定是坏事 — 如「折扣」下降是好事。先看指标名再解读。"],
      },
      {
        title: ["การ์ด “อันดับ 1”", "“Top 1” cards", "「第一名」卡片"],
        body: ["บอกว่าใครนำ (สาขา แบรนด์ สินค้า พนักงาน) พร้อมยอดและการเปลี่ยนแปลง ใช้ดูเร็ว ๆ แต่ควรดูตารางอันดับเต็มด้วย เพราะอันดับ 2–3 อาจห่างกันนิดเดียว", "Shows who leads (branch, brand, product, staff) with value and change. Good for a glance, but check the full ranking — #2–3 may be very close.", "显示谁领先（门店、品牌、商品、员工）及数值和变化。适合快速浏览，但应查看完整排名 — 第 2–3 名可能相差很小。"],
        tip: ["ใช้การ์ดอันดับ 1 ชมคนเก่ง แต่ใช้ตารางอันดับเต็มหาคนที่ต้องช่วย", "Use Top-1 cards to praise; use the full ranking to find who needs help.", "用第一名卡片表扬；用完整排名找需要帮助的人。"],
      },
      {
        title: ["กราฟเส้น/พื้นที่: แนวโน้ม", "Line/area: trends", "折线/面积：趋势"],
        body: ["ดูทิศทางหลายสัปดาห์ ไม่ใช่วันเดียว · วันหยุด/สิ้นเดือน/วันเงินเดือนออกมักพุ่งเป็นปกติ · วันล่าสุดอาจยังไม่จบวัน ยอดจึงต่ำกว่าจริง\nถ้ารายวันแกว่งมาก เปลี่ยนเป็น “ช่วงละ สัปดาห์”", "Look at direction across weeks, not a single day · holidays/month-end/payday spikes are normal · the latest day may be incomplete and look low.\nIf daily values swing a lot, switch to “per week”.", "看多周的方向，而非某一天 · 假日/月末/发薪日冲高属正常 · 最近一天可能未结束，数值偏低。\n若按日波动太大，改为「每周」。"],
        tip: ["วันนี้ยังไม่จบ — เวลาอ่านแนวโน้มให้ดูถึงเมื่อวาน อย่าตกใจกับจุดสุดท้ายที่ต่ำ", "Today isn't over — read trends up to yesterday and don't panic over a low last point.", "今天还没结束 — 读趋势看到昨天即可，别被偏低的最后一点吓到。"],
      },
      {
        title: ["แท่ง/แท่งนอน: จัดอันดับ", "Bars: rankings", "柱状/横条：排名"],
        body: ["เหมาะกับการเทียบว่าใครมากใครน้อย ระวังการ์ดที่ตั้ง “แสดง 10 อันดับ” จะไม่เห็นที่เหลือ และกลุ่ม “อื่น ๆ” คือผลรวมของที่ตัดออก", "Great for who's higher or lower. Watch for cards limited to “top 10” — the rest are hidden, and “Others” is the sum of what was cut.", "适合比较高低。注意设为「前 10 名」的卡片看不到其余，「其他」是被截去部分的合计。"],
        tip: ["อยากรู้ว่า “อื่น ๆ” มีใครบ้าง ตั้ง “ทั้งหมด” ในตัวเลือกการ์ดชั่วคราว", "To see who's inside “Others”, temporarily set “All” in the card options.", "想看「其他」里有谁，临时在卡片选项中设为「全部」。"],
      },
      {
        title: ["วงกลม/แท่ง 100%: สัดส่วน", "Donut/100% bars: shares", "环形/100% 柱：占比"],
        body: ["สัดส่วนเพิ่มไม่ได้แปลว่ายอดเพิ่ม — ถ้ายอดรวมลดลง ส่วนแบ่งของแบรนด์หนึ่งอาจเพิ่มทั้งที่ยอดของมันลดลง ดูคู่กับตัวเลขจริงเสมอ", "A rising share doesn't mean rising sales — if the total shrinks, a brand's share can rise while its sales fall. Always read alongside absolute values.", "占比上升不代表销售上升 — 总额下降时，某品牌占比可能上升而其销售额却下降。务必结合绝对值看。"],
        tip: ["อ่านสัดส่วนคู่กับยอดรวมในการ์ด KPI ด้านบนเสมอ", "Always read shares together with the KPI totals on top.", "始终结合顶部 KPI 总额解读占比。"],
      },
      {
        title: ["ตารางไขว้และแผนที่ความร้อน", "Pivots and heatmaps", "交叉表与热力图"],
        body: ["ดู 2 มิติพร้อมกัน เช่น สาขา × แบรนด์ หรือ วัน × ชั่วโมง สีเข้ม = ค่าสูง ตารางไขว้มี % ของแถวและยอดรวม ใช้หาจุดแข็ง/จุดอ่อนเฉพาะคู่ เช่น สาขา A ขายแบรนด์ X ได้น้อยผิดปกติ", "Two dimensions at once, e.g. branch × brand or weekday × hour. Darker = higher. Pivots show row % and totals — use them to spot specific pairs, e.g. branch A unusually weak on brand X.", "同时看两个维度，如门店 × 品牌或星期 × 小时，颜色越深数值越高。交叉表含行占比和合计，用于发现特定组合，如 A 店卖 X 品牌异常少。"],
        tip: ["ใช้ % ของแถว เพื่อเทียบสาขาใหญ่กับสาขาเล็กอย่างยุติธรรม", "Use row % to compare big and small branches fairly.", "用行占比公平比较大店与小店。"],
      },
      {
        title: ["กราฟกระจาย", "Scatter plots", "散点图"],
        body: ["เช่น จำนวนบิล (แกนหนึ่ง) กับ บิลเฉลี่ย (อีกแกน) แยก 4 มุม: บิลเยอะ-บิลใหญ่ = ดาวเด่น · บิลเยอะ-บิลเล็ก = ควรฝึกขายเพิ่ม/ขายพ่วง · บิลน้อย-บิลใหญ่ = ขายเก่งแต่ลูกค้าน้อย · จุดที่หลุดกลุ่ม = ควรเจาะดู", "E.g. bills on one axis, average bill on the other. Four corners: many & big = stars · many & small = coach upselling · few & big = strong closer, low traffic · points far from the cloud = drill in.", "如一轴为单数、另一轴为客单价。四个角：多且大 = 明星 · 多但小 = 需练连带销售 · 少但大 = 会卖但客流少 · 离群点 = 需下钻。"],
        tip: ["กดจุดที่หลุดกลุ่มเพื่อเจาะดูว่าเป็นใคร ก่อนตัดสินว่าเก่งหรืออ่อน", "Click an outlying point to see who it is before judging.", "点击离群点看是谁，再下判断。"],
      },
      {
        title: ["แยกยอดขาย = บิล × บิลเฉลี่ย", "Sales = bills × average bill", "销售 = 单数 × 客单价"],
        body: ["ยอดตกเพราะ “บิลน้อยลง” (คนเข้าร้าน/ปิดการขายน้อย) หรือ “บิลเล็กลง” (ขายพ่วงน้อย ลดราคาหนัก) วิธีแก้ต่างกันมาก — บทวิเคราะห์อัตโนมัติบอกตัวขับหลักให้แล้ว", "Did sales fall from fewer bills (traffic/closing) or smaller bills (less upselling, deeper discounts)? The fixes differ — the auto-analysis already names the main driver.", "销售下降是因为单数减少（客流/成交）还是客单变小（连带少、折扣深）？对策完全不同 — 自动分析已指出主因。"],
        tip: ["ถาม AI ตรง ๆ ได้: “ยอดที่เปลี่ยนมาจากจำนวนบิลหรือบิลเฉลี่ย แยกตามสาขา”", "Ask the AI directly: “Did the change come from bill count or average bill, by branch?”", "可直接问 AI：「按门店看，变化来自单数还是客单价？」"],
      },
      {
        title: ["ค่าผิดปกติ (outlier)", "Outliers", "异常值"],
        body: ["ยอดพุ่ง/ดิ่งผิดปกติในวันเดียวหรือสาขาเดียว ให้เจาะดูก่อนสรุป อาจเป็นบิลใหญ่บิลเดียว บิลยกเลิก ข้อมูล Lark เข้าช้า หรือสาขาปิดปรับปรุง", "A sudden spike or dip on one day or branch — drill in before concluding. It may be one big bill, a void, late Lark data or a branch closed for renovation.", "某天或某店突然冲高/骤降 — 先下钻再下结论。可能是单张大单、作废、Lark 数据延迟或门店装修停业。"],
        tip: ["ค่าผิดปกติที่หาสาเหตุได้แล้ว ให้เพิ่มเป็นงานติดตามพร้อมเหตุผล เดือนหน้าจะไม่ต้องสืบซ้ำ", "Once an outlier is explained, add it as a follow-up task with the reason so nobody re-investigates next month.", "查明原因的异常值加为跟进任务并写明原因，下月就不用再查。"],
      },
      {
        title: ["สรุปการอ่าน", "Reading summary", "解读小结"],
        body: ["ดูหน่วยและช่วงก่อน → ดูทิศทางไม่ใช่จุดเดียว → % คู่กับตัวเลขจริง → สัดส่วนคู่กับยอด → แยกตัวขับ → เจาะค่าผิดปกติ", "Check unit & period → look at direction, not one point → % with absolutes → shares with totals → split the drivers → drill into outliers.", "先看单位与时间 → 看方向而非单点 → % 配合绝对值 → 占比配合总额 → 拆分驱动因素 → 下钻异常值。"],
        tip: ["ฝึกอ่านกับแม่แบบ “ภาพรวมผู้บริหาร” ทุกเช้าสัก 1 สัปดาห์ จะอ่านกราฟได้เร็วขึ้นมาก", "Practise on the “Executive overview” template every morning for a week — you'll read charts much faster.", "每天早上用「管理层总览」模板练习一周，读图速度会快很多。"],
      },
    ],
  },

  // ─────────────────────────────── 10 ───────────────────────────────
  {
    id: "ai-save-manage",
    group: "ai",
    title: ["บันทึก ตั้งชื่อ และจัดการแดชบอร์ด", "Save, name and manage dashboards", "保存、命名与管理仪表盘"],
    summary: ["บันทึกแล้วเปิดซ้ำได้ด้วยข้อมูลล่าสุด บันทึกเป็นอันใหม่ ลบ และส่งออก Excel", "Saved dashboards reopen with live data; save as new, delete and export to Excel", "保存后可用最新数据重新打开；另存为、删除与导出 Excel"],
    pages: [PAGE],
    start: PAGE,
    minutes: 5,
    perm: P,
    steps: [
      {
        title: ["บันทึกอะไรไปบ้าง", "What gets saved", "保存了什么"],
        body: ["บันทึกการ์ด ตัวกรอง และแหล่งข้อมูล (ชุดข้อมูล ช่วงวันที่ มุมมองตาราง การตั้งค่าตาราง) — ไม่ได้บันทึกตัวเลข เปิดครั้งหน้าระบบคำนวณใหม่จากข้อมูลล่าสุดเสมอ\nเช่น ตั้ง “30 วัน” ไว้ เปิดพรุ่งนี้จะเป็น 30 วันล่าสุดของพรุ่งนี้", "Cards, filters and sources (datasets, date range, sheet view, table settings) are saved — not the numbers. Reopening always recomputes from the latest data.\nE.g. saved with “30 days”, opening tomorrow shows the 30 days up to tomorrow.", "保存的是卡片、筛选和数据来源（数据集、日期范围、表格视图、表格设置），不保存数字。再次打开总会用最新数据重新计算。\n如保存时为「30 天」，明天打开就是截至明天的 30 天。"],
        tip: ["อยากได้ตัวเลขแช่แข็ง ณ วันนี้ ให้ใช้ลิงก์ภาพนิ่งหรือส่งออก Excel แทน — การบันทึกเก็บแค่ “สูตร”", "Need numbers frozen as of today? Use a snapshot link or Excel export — saving stores only the recipe.", "需要定格今天的数字？请用快照链接或导出 Excel — 保存只存「配方」。"],
      },
      {
        target: "ai-dash-name",
        action: "input",
        expect: { minLength: 6, example: ["ยอดขายรายสาขา Dreame – ดูทุกจันทร์", "Branch sales Dreame – Monday review", "Dreame 门店销售 – 每周一查看"] },
        title: ["ตั้งชื่อให้ค้นง่าย", "Give it a findable name", "起一个好找的名字"],
        body: ["ลองพิมพ์ชื่อในช่องนี้ แนะนำรูปแบบ: เรื่อง + ขอบเขต + ใช้เมื่อไร เช่น “ยอดขายรายสาขา Dreame – ดูทุกจันทร์” (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Type a name here. Suggested pattern: topic + scope + when used, e.g. “Branch sales Dreame – Monday review” (optional — press Next and we'll fill in an example)", "在此输入名称。建议格式：主题 + 范围 + 使用时机，如「Dreame 门店销售 – 每周一查看」（可选 — 点下一步自动填入示例）"],
        tip: ["ชื่อที่ AI ตั้งให้มักยาวและกว้าง — เปลี่ยนเป็นชื่อที่ทีมค้นเจอ เช่น ขึ้นต้นด้วยชื่อแบรนด์หรือทีม", "AI-given names tend to be long and vague — rename so the team can find it, e.g. start with the brand or team.", "AI 起的名字往往冗长笼统 — 改成团队好找的名字，如以品牌或团队开头。"],
      },
      {
        target: "ai-save",
        action: "click",
        title: ["บันทึก", "Save", "保存"],
        body: ["กดบันทึก ระบบจะขึ้นแจ้งว่าบันทึกแล้ว และลิงก์ในแถบที่อยู่จะมี ?dash=… ใช้เปิดตรงได้", "Click Save. You'll get a confirmation, and the address bar gets ?dash=… for direct opening.", "点击保存，会提示已保存，地址栏会出现 ?dash=… 可直接打开。"],
        tip: ["โหมดพาทำ: กดบันทึกได้ ระบบแค่จำลอง ไม่สร้างแดชบอร์ดจริง (จะขึ้นข้อความแจ้ง) — ทำจริงให้ปิดคู่มือหรือสลับเป็นโหมดอธิบายก่อน", "Practice mode: Save is simulated — no dashboard is really created (you'll see a notice). To save for real, close the guide or switch to explain mode first.", "练习模式：保存仅模拟，不会真正创建仪表盘（会显示提示）。要真正保存，请先关闭指南或切换到讲解模式。"],
      },
      {
        target: "ai-save-new",
        title: ["บันทึกเป็นอันใหม่", "Save as new", "另存为"],
        body: ["อยากได้อีกแบบโดยไม่ทับของเดิม (เช่น เวอร์ชันเฉพาะแบรนด์) กดปุ่มนี้ — ปุ่มโผล่หลังบันทึกครั้งแรกแล้ว", "Want a variant without overwriting (e.g. a single-brand version)? Use this — it appears after the first save.", "想要另一个版本又不覆盖原件（如单品牌版）就点此 — 首次保存后才出现。"],
        tip: ["ใช้ทำเวอร์ชันย่อยรายแบรนด์/สาขาจากแดชบอร์ดแม่ — เปลี่ยนตัวกรอง แก้ชื่อ แล้วกดบันทึกเป็นอันใหม่", "Use it to spin per-brand/branch versions from one master — change the filter, rename, then Save as new.", "可从主仪表盘衍生各品牌/门店版本 — 改筛选、改名后点另存为。"],
      },
      {
        target: "ai-saved",
        title: ["รายการที่บันทึกไว้", "Saved list", "已保存列表"],
        body: ["มุมขวาบน: บอกว่าเป็น “ของฉัน” “แชร์ให้ทีมแล้ว” หรือ “โดย …” (คนอื่นแชร์มา) ชี้แล้วกดถังขยะเพื่อลบได้เฉพาะของตัวเอง", "Top right: marked “Mine”, “Shared with team” or “by …” (shared by others). Hover and click the bin to delete — your own only.", "右上角：标注「我的」「已共享」或「作者 …」（他人共享）。悬停点垃圾桶可删除 — 仅限自己的。"],
        tip: ["แดชบอร์ดที่คนอื่นแชร์มา ถ้าเราแก้แล้วกดบันทึก จะได้เป็นอันใหม่ของเรา ไม่ทับของเจ้าของ", "If you edit someone else's shared dashboard and save, it becomes your own new copy — the owner's stays untouched.", "编辑他人共享的仪表盘并保存，会成为你自己的新副本，不会覆盖原主的。"],
      },
      {
        target: "ai-excel",
        title: ["ส่งออก Excel", "Export to Excel", "导出 Excel"],
        body: ["ได้ไฟล์ตัวเลขของทุกการ์ด (การ์ด · กลุ่ม · ตัวชี้วัด · ค่า) ตามตัวกรองที่ใช้อยู่ ใช้แนบรายงานหรือทำต่อใน Excel", "Downloads every card's numbers (card · group · measure · value) with current filters — attach to reports or continue in Excel.", "下载所有卡片的数字（卡片 · 分组 · 指标 · 数值），按当前筛选，可附在报告或在 Excel 继续处理。"],
        tip: ["ไฟล์ Excel คือตัวเลข ณ ตอนกด — ส่งต่อเมื่อไร ให้บอกช่วงวันที่และตัวกรองไปด้วย", "The Excel file is a point-in-time copy — mention the date range and filters when you forward it.", "Excel 是点击时刻的数字 — 转发时请注明日期范围和筛选。"],
      },
      {
        title: ["จัดระเบียบ", "Keep it tidy", "保持整洁"],
        body: ["ทุกเดือนลบแดชบอร์ดที่ไม่ได้ใช้ · ตั้งชื่อเป็นมาตรฐานเดียวกันทั้งทีม · แดชบอร์ดที่ใช้ร่วมกันให้มีเจ้าของคนเดียวดูแล", "Monthly, delete unused dashboards · use one naming standard across the team · give shared dashboards one owner.", "每月删除不用的仪表盘 · 全队统一命名规范 · 共享仪表盘指定一位负责人。"],
        tip: ["ตั้งชื่อตามรูปแบบ “ทีม – เรื่อง – ความถี่” เช่น “หน้าร้าน – ส่วนลด – รายสัปดาห์”", "Name as “team – topic – cadence”, e.g. “Stores – discounts – weekly”.", "命名格式「团队 – 主题 – 频率」，如「门店 – 折扣 – 每周」。"],
      },
    ],
  },

  // ─────────────────────────────── 11 ───────────────────────────────
  {
    id: "ai-share",
    group: "ai",
    title: ["แชร์แดชบอร์ดให้ทีมหรือผ่านลิงก์", "Share dashboards with the team or by link", "与团队或通过链接共享仪表盘"],
    summary: ["แชร์ทีม รายคน หรือลิงก์สาธารณะ (สด/ภาพนิ่ง หมดอายุได้) พร้อมประวัติการแชร์", "Share with the team, specific people or a public link (live/snapshot, with expiry) — with sharing history", "共享给团队、指定人员或公开链接（实时/快照、可设到期），并有共享记录"],
    pages: [PAGE],
    start: PAGE,
    minutes: 5,
    perm: P,
    steps: [
      {
        title: ["แชร์ได้ 3 แบบ", "3 ways to share", "三种共享方式"],
        body: ["① ทีม — ทุกคนที่ใช้ผู้ช่วย AI ได้ ② รายคน — พิมพ์ชื่อเพิ่มทีละคน ③ ลิงก์สาธารณะ — คนนอกเปิดได้โดยไม่ต้องล็อกอิน เห็นเฉพาะแดชบอร์ดนี้", "① Team — everyone who can use the AI assistant ② People — add by name ③ Public link — opens without login and shows only this dashboard.", "① 团队 — 所有能用 AI 助手的人 ② 指定人员 — 按姓名添加 ③ 公开链接 — 无需登录即可打开，仅显示此仪表盘。"],
        tip: ["คนในบริษัทใช้แชร์ทีม/รายคนก่อนเสมอ — ไม่มีลิงก์หลุดออกไปข้างนอก", "For colleagues, share with team/people first — no link can leak outside.", "同事之间优先用团队/指定人员共享 — 不会有链接外泄。"],
      },
      {
        target: "ai-share",
        action: "click",
        title: ["เปิดศูนย์แชร์", "Open the share center", "打开共享中心"],
        body: ["กด “แชร์” ถ้ายังไม่ได้บันทึก ระบบจะบันทึกให้ก่อน", "Click “Share”. If not saved yet, it saves first.", "点击「共享」，若尚未保存会先自动保存。"],
        tip: ["โหมดพาทำ: แดชบอร์ดที่ยังไม่เคยบันทึกต้องบันทึกก่อน ซึ่งถูกจำลองไว้ ศูนย์แชร์จึงไม่เปิด — ให้เปิดแดชบอร์ดที่บันทึกไว้แล้วจาก “ที่บันทึกไว้” มาฝึกแทน", "Practice mode: an unsaved dashboard must be saved first, which is simulated, so the share center won't open — open an already-saved one from “Saved” to practise.", "练习模式：未保存的仪表盘需先保存，而保存是模拟的，因此共享中心不会打开 — 请从「已保存」打开已保存的仪表盘来练习。"],
      },
      {
        target: "share-tab-people",
        action: "click",
        title: ["แท็บ “ใครเห็นได้”", "The “Who can see” tab", "「谁可以看」标签"],
        body: ["กดแท็บ “ใครเห็นได้” (ศูนย์แชร์เปิดมาที่แท็บนี้อยู่แล้ว) เปิด/เลิกแชร์ทีม และเพิ่ม/เอาคนออกได้ที่นี่\nเฉพาะเจ้าของแดชบอร์ดที่แก้การแชร์ได้ คนที่ได้รับแชร์จะเห็นในรายการ “ที่บันทึกไว้” ของเขา", "Click “Who can see” (the share center opens on it). Turn team sharing on/off and add/remove people here.\nOnly the owner can change sharing. Recipients see it in their “Saved” list.", "点「可见人员」（共享中心默认打开此标签），在此开启/取消团队共享，添加/移除人员。\n只有所有者可修改共享。被共享者会在其「已保存」中看到。"],
        tip: ["เห็นข้อความ “เฉพาะเจ้าของแก้การแชร์ได้” = แดชบอร์ดนี้คนอื่นแชร์มา ให้ขอเจ้าของเพิ่มคน", "“Only the owner can change sharing” = someone else owns it — ask them to add people.", "显示「仅所有者可更改」= 他人所有，请让所有者添加人员。"],
      },
      {
        target: "share-team",
        title: ["แชร์ทั้งทีมในคลิกเดียว", "Share with the whole team in one click", "一键共享给整个团队"],
        body: ["ปุ่ม “แชร์ให้ทีม” ทำให้ทุกคนที่ใช้ผู้ช่วย AI ได้เห็นแดชบอร์ดนี้ในรายการ “ที่บันทึกไว้” ของเขา\nแชร์แล้วปุ่มนี้จะหายไป และมีแถว “ทีม” ด้านบนพร้อมลิงก์ “เลิกแชร์ทีม”", "“Share with team” lets everyone who uses the AI assistant see this dashboard in their “Saved” list.\nOnce shared the button disappears and a “Team” row appears above with “Stop team sharing”.", "「共享给团队」让所有使用 AI 助手的人在其「已保存」中看到此仪表盘。\n共享后按钮消失，上方出现「团队」行及「取消团队共享」。"],
        tip: ["ทีมเปิดดูได้แต่แก้ทับของคุณไม่ได้ — ถ้าเขาแก้แล้วบันทึก จะได้เป็นสำเนาของเขาเอง", "The team can open it but can't overwrite yours — if they edit and save, it becomes their own copy.", "团队可以打开但无法覆盖你的版本 — 他们修改保存后会成为自己的副本。"],
      },
      {
        target: "share-add-person",
        action: "input",
        expect: { minLength: 2, example: ["สมชาย", "Somchai", "Somchai"] },
        title: ["เพิ่มรายคน", "Add specific people", "添加指定人员"],
        body: ["พิมพ์ชื่อในช่อง “เพิ่มคน — พิมพ์ชื่อ” แล้วกดชื่อที่ขึ้นมา (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nคนที่ถูกเพิ่มจะขึ้นในรายการด้านบน กดปุ่มท้ายแถวเพื่อเอาออก", "Type a name in “Add people — type a name”, then click the match (optional — press Next and we'll fill in an example)\nAdded people appear in the list above; use the button at the end of a row to remove them.", "在「添加人员」中输入姓名并点击匹配结果（可选 — 点下一步自动填入示例）\n已添加的人会出现在上方列表，点行尾按钮可移除。"],
        tip: ["พิมพ์แค่ 2–3 ตัวแรกของชื่อก็พอ ระบบแสดงไม่เกิน 8 ชื่อ — ไม่เจอให้พิมพ์เพิ่ม", "Type just the first 2–3 letters — up to 8 matches show; type more if yours isn't listed.", "输入姓名前 2–3 个字即可 — 最多显示 8 个结果，找不到就多输入几个字。"],
      },
      {
        target: "share-tab-links",
        action: "click",
        title: ["ลิงก์สาธารณะ", "Public links", "公开链接"],
        body: ["กดแท็บ “ลิงก์สาธารณะ” · ต้องมีสิทธิ์ “แชร์รายงาน” · ตั้งชื่อผู้ถือลิงก์ · เลือก “ข้อมูลสด” หรือ “ภาพนิ่ง ณ ตอนนี้” · ตั้งหมดอายุ 1/7/30/90 วัน 1 ปี หรือไม่หมด · ปิด-เปิดลิงก์ได้ และดูได้ว่าเปิดกี่ครั้ง ล่าสุดเมื่อไร", "Click “Public links” · needs the “share reports” permission · label the holder · choose “Live” or “Snapshot now” · expiry 1/7/30/90 days, 1 year or never · disable/enable and see open counts and last opened.", "点「公开链接」· 需「共享报表」权限 · 标注持有人 · 选择「实时」或「当前快照」· 到期 1/7/30/90 天、1 年或永不 · 可停用/启用并查看打开次数和最近时间。"],
        tip: ["ไม่เห็นฟอร์ม “สร้างลิงก์ใหม่” = บัญชีนี้ยังไม่มีสิทธิ์ “แชร์รายงาน”", "No “New link” form? This account lacks the “share reports” permission.", "看不到「新建链接」表单 = 此账号没有「共享报表」权限。"],
      },
      {
        target: "share-new-link",
        action: "input",
        expect: { minLength: 3, example: ["ผู้จัดการเขตภาคเหนือ", "North area manager", "北区经理"] },
        title: ["ตั้งชื่อผู้ถือลิงก์", "Name the link holder", "填写链接持有人"],
        body: ["ช่องแรกของ “สร้างลิงก์ใหม่” ถามว่า “ลิงก์นี้ให้ใคร?” พิมพ์ตำแหน่งหรือทีมของคนที่จะได้ลิงก์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "The first box in “New link” asks who the link is for — type the role or team receiving it (optional — press Next and we'll fill in an example)", "「新建链接」的第一个框询问「此链接给谁」— 输入接收者的职位或团队（可选 — 点下一步自动填入示例）"],
        tip: ["ชื่อผู้ถือช่วยตอนตรวจย้อน — เห็นจำนวนครั้งที่เปิดแล้วรู้ทันทีว่าใครใช้ลิงก์ไหน", "The holder name helps later audits — open counts instantly tell you who used which link.", "持有人名称便于日后追溯 — 看打开次数就知道谁在用哪个链接。"],
      },
      {
        target: "share-live-snapshot",
        title: ["สด vs ภาพนิ่ง", "Live vs snapshot", "实时 vs 快照"],
        body: ["ภาพนิ่ง = ผลรวมของแต่ละการ์ด ณ ตอนแชร์ ไม่เปลี่ยนอีก ไม่มีข้อมูลรายแถว — เหมาะกับรายงานประชุม\nสด = คำนวณจากยอดขายล่าสุดในขอบเขตของผู้แชร์ทุกครั้งที่เปิด (ไม่มีต้นทุน/ข้อมูลลูกค้า) — เหมาะกับคนที่ต้องติดตามต่อเนื่อง", "Snapshot = each card's totals at share time, frozen, no row-level data — good for meeting reports.\nLive = recomputed from the sharer's latest in-scope sales on every open (no cost/customer data) — good for ongoing tracking.", "快照 = 共享时各卡片的汇总，固定不变，无逐行数据 — 适合会议报告。\n实时 = 每次打开按共享者权限范围内的最新销售重新计算（不含成本/客户数据）— 适合持续跟踪。"],
        tip: ["ส่งเข้ากลุ่มประชุมใช้ “ภาพนิ่ง” — ทุกคนเห็นตัวเลขเดียวกันแม้เปิดคนละวัน", "For meeting groups use “Snapshot” — everyone sees the same numbers even on different days.", "发到会议群请用「快照」— 即使不同日期打开，大家看到的数字也一样。"],
      },
      {
        target: "share-expiry",
        title: ["ตั้งวันหมดอายุ", "Set the expiry", "设置到期"],
        body: ["เลือก 1 วัน · 7 วัน · 30 วัน (ค่าเริ่มต้น) · 90 วัน · 1 ปี · ไม่หมดอายุ — หมดอายุแล้วลิงก์เปิดไม่ได้เอง ไม่ต้องตามปิด", "Choose 1 day · 7 days · 30 days (default) · 90 days · 1 year · never — expired links stop working on their own.", "可选 1 天 · 7 天 · 30 天（默认）· 90 天 · 1 年 · 永不 — 到期后链接自动失效，无需手动关闭。"],
        tip: ["คนนอกบริษัทใช้ 7 วันพอ · อย่าใช้ “ไม่หมดอายุ” กับลิงก์ที่ส่งออกนอกทีม", "7 days is enough for outsiders · avoid “never” for links leaving the team.", "外部人员 7 天足够 · 发出团队外的链接不要用「永不」。"],
      },
      {
        target: "share-create",
        action: "click",
        title: ["สร้างลิงก์", "Create the link", "创建链接"],
        body: ["กดปุ่มสร้าง ลิงก์ใหม่จะขึ้นในรายการด้านล่าง พร้อมปุ่มคัดลอก — โหมดพาทำจะจำลองให้ดูเฉย ๆ ไม่สร้างลิงก์จริง", "Press create — the new link appears in the list below with a copy button. In practice mode this is only simulated; no real link is made.", "点创建，新链接会出现在下方列表并带复制按钮 — 练习模式下仅模拟，不会真正创建链接。"],
        tip: ["ส่งลิงก์ทางแชตส่วนตัวหรืออีเมล ไม่โพสต์ในกลุ่มสาธารณะ", "Send links by private chat or email — never in public groups.", "通过私聊或邮件发送链接 — 切勿发到公开群。"],
      },
      {
        target: "share-link-list",
        title: ["จัดการลิงก์ที่สร้างแล้ว", "Manage existing links", "管理已有链接"],
        body: ["แต่ละลิงก์มีป้ายสถานะ (ใช้งานอยู่ · ปิดใช้แล้ว · หมดอายุ) แก้ชื่อผู้ถือได้ คัดลอกลิงก์ เปลี่ยนวันหมดอายุ ปิดใช้/เปิดใช้อีกครั้ง หรือลบลิงก์", "Each link shows its status (active · disabled · expired); you can edit the holder, copy the link, change expiry, disable/re-enable or delete it.", "每个链接显示状态（使用中 · 已停用 · 已过期），可修改持有人、复制链接、更改到期、停用/重新启用或删除。"],
        tip: ["ใช้เสร็จแล้วกด “ปิดใช้” แทนการลบ — ประวัติการเปิดยังอยู่ให้ตรวจย้อนได้", "Done with a link? Disable it rather than delete — its open history stays for audits.", "用完的链接请「停用」而非删除 — 打开记录会保留以便追溯。"],
      },
      {
        target: "share-tab-history",
        action: "click",
        title: ["ประวัติการแชร์", "Sharing history", "共享记录"],
        body: ["กดแท็บ “ประวัติการแชร์” ดูว่าใครสร้าง/ปิดลิงก์ เปลี่ยนวันหมดอายุ หรือแชร์ให้ใคร เมื่อไร — ตรวจย้อนหลังได้เสมอ", "Click “Share history” to see who created/disabled links, changed expiry or shared with whom, and when — always auditable.", "点「共享记录」查看谁在何时创建/停用链接、修改到期或共享给谁 — 随时可追溯。"],
        tip: ["สงสัยว่าลิงก์รั่ว ดูที่นี่ก่อนว่าใครสร้าง แล้วปิดลิงก์นั้นทันที", "Suspect a leak? Check here who created the link, then disable it right away.", "怀疑链接外泄？先在此查看是谁创建的，然后立即停用。"],
      },
      {
        title: ["หลักแชร์อย่างปลอดภัย", "Safe-sharing rules", "安全共享原则"],
        body: ["ในบริษัทใช้ทีม/รายคนก่อน · คนนอกใช้ลิงก์ที่มีวันหมดอายุ · ส่งให้ที่ประชุมใช้ภาพนิ่ง · ใช้เสร็จแล้วปิดลิงก์ · ตั้งชื่อผู้ถือลิงก์ทุกครั้ง", "Inside the company use team/people first · outsiders get links with expiry · meetings get snapshots · disable links when done · always label the holder.", "公司内部优先用团队/指定人员 · 外部人员用带到期的链接 · 会议用快照 · 用完停用链接 · 每次都标注持有人。"],
        tip: ["ลิงก์สาธารณะใครได้ไปก็เปิดได้ — อย่าโพสต์ในกลุ่มแชตสาธารณะ", "Anyone with a public link can open it — never post it in public chat groups.", "任何拿到公开链接的人都能打开 — 切勿发到公开群聊。"],
      },
    ],
  },

  // ─────────────────────────────── 12 ───────────────────────────────
  {
    id: "ai-finance-analyst",
    group: "ai",
    title: ["นักวิเคราะห์การเงิน AI", "The AI finance analyst", "AI 财务分析师"],
    summary: ["ให้ AI สรุปภาพการเงินของช่วงที่เลือก: ทำไม ควรทำอะไร ความเสี่ยง และถามต่อได้", "Let the AI summarize the selected period's finances: why, what to do, risks — and ask follow-ups", "让 AI 总结所选期间的财务：原因、建议、风险，并可追问"],
    pages: ["/admin/finance"],
    start: "/admin/finance",
    minutes: 5,
    perm: "finance.view",
    steps: [
      {
        title: ["AI ที่อ่านตัวเลขการเงิน", "An AI that reads your finance page", "读懂财务页的 AI"],
        body: ["นักวิเคราะห์การเงินอ่านเฉพาะตัวเลขสรุปบนหน้านี้ (ไม่มีรายบิล/ข้อมูลลูกค้า) เทียบสองช่วง แล้วสรุปเป็นภาษาคน", "The finance analyst reads only this page's summary numbers (no bills or customer data), compares two periods and explains in plain words.", "财务分析师只读取本页的汇总数字（无单据/客户数据），对比两期并用通俗语言总结。"],
        tip: ["ใช้คู่กับการปิดงวด: วิเคราะห์ก่อนปิด จะเห็นจุดผิดปกติที่ต้องตรวจก่อนล็อกตัวเลข", "Pair it with period close: analyze before closing to catch anomalies before numbers are locked.", "配合结账使用：结账前先分析，在数字锁定前发现异常。"],
      },
      {
        target: "fin-kpis",
        title: ["ตั้งช่วงและขอบเขตก่อน", "Set the period and scope first", "先设定期间与范围"],
        body: ["เลือกช่วงวันที่ สาขา แบรนด์ ให้ตรงสิ่งที่อยากรู้ AI จะวิเคราะห์จากตัวเลขที่เห็นอยู่ตอนนี้", "Choose dates, branches and brands for what you want to know — the AI analyzes exactly the numbers shown.", "按需求选择日期、门店、品牌 — AI 只分析当前显示的数字。"],
        tip: ["ตั้งตัวกรองให้เสร็จก่อนกดวิเคราะห์ — เปลี่ยนทีหลังต้องวิเคราะห์ใหม่", "Finish setting filters before analyzing — changing them later means re-running.", "分析前先设好筛选 — 之后修改需要重新分析。"],
      },
      {
        target: "ai-fin-analyze",
        action: "click",
        title: ["กด “วิเคราะห์ด้วย AI”", "Click “Analyze with AI”", "点击「AI 分析」"],
        body: ["AI จะอ่านตัวเลขทั้งหน้า เทียบสองช่วง และหาสาเหตุ", "The AI reads every number, compares both periods and looks for causes.", "AI 会读取全部数字、对比两期并寻找原因。"],
        tip: ["โหมดพาทำ: AI วิเคราะห์จริง (อ่านอย่างเดียว ไม่บันทึกอะไร) ใช้เวลาสักครู่ — กดแล้วรอจนผลขึ้น", "Practice mode: the AI really analyzes (read-only, nothing saved) and takes a moment — wait for the result.", "练习模式：AI 会真实分析（只读，不保存），需要一会儿 — 请等待结果。"],
      },
      {
        target: "ai-fin-result",
        title: ["อ่านผลวิเคราะห์", "Read the analysis", "阅读分析结果"],
        body: ["หัวข้อสรุป · ทำไมตัวเลขเป็นแบบนี้ · สิ่งที่ควรทำ · ความเสี่ยงเรื่องเงิน\nก่อนลงมือ ให้ตรวจกับส่วน “เงินมาทางไหน” และ “รายสาขา” บนหน้าเดียวกัน", "Headline · why · what to do · money risks.\nBefore acting, verify against “How money came in” and the branch section on this page.", "标题 · 原因 · 建议行动 · 资金风险。\n行动前，请与本页「收款方式」和门店部分核对。"],
        tip: ["“สิ่งที่ควรทำ” ข้อไหนจะลงมือ ให้สร้างเป็นงานในหน้างานของฉันพร้อมผู้รับผิดชอบ", "For any “what to do” item you'll act on, create a task in My work with an owner.", "要执行的「建议行动」请在「我的工作」中建任务并指定负责人。"],
      },
      {
        target: "ai-fin-ask",
        action: "input",
        expect: { minLength: 10, pattern: "(ไหน|ทำไม|อะไร|เท่าไร|ควร|เทียบ|which|why|what|how|should|compare|哪|为什么|什么|多少|应该|对比)", example: ["สาขาไหนสัดส่วนเงินสดสูงผิดปกติ และควรตรวจอะไร", "Which branch has an unusually high cash share, and what should we check?", "哪家门店现金占比异常偏高？应检查什么？"] },
        title: ["ถามต่อ", "Ask a follow-up", "继续追问"],
        body: ["ลองพิมพ์คำถามต่อ เช่น เรื่องเงินสดผิดปกติ ค่าธรรมเนียมบัตร หรือสาขาที่ยอดโอนสูง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) กดส่งเมื่ออยากได้คำตอบจริง", "Type a follow-up, e.g. unusual cash, card fees, or branches with high transfers (optional — press Next and we'll fill in an example). Send it when you want a real answer.", "输入追问，如现金异常、刷卡手续费或转账偏高的门店（可选 — 点下一步自动填入示例），想要真实回答时再发送。"],
        tip: ["ขอให้ตอบเป็นตัวเลข เช่น “…สูงกว่าเดือนก่อนกี่ %” คำตอบจะตรวจสอบได้", "Ask for numbers, e.g. “…by how many % vs last month”, so the answer can be checked.", "提问时要求给出数字，如「…比上月高多少 %」，答案才可核对。"],
      },
      {
        title: ["ตัวกรองเปลี่ยน = วิเคราะห์ใหม่", "Filters changed = re-run", "筛选变了 = 重新分析"],
        body: ["ถ้าเปลี่ยนช่วงหรือตัวกรองหลังวิเคราะห์ จะขึ้นป้าย “ตัวกรองเปลี่ยน — กดวิเคราะห์ใหม่” ผลเดิมยังเป็นของตัวเลขชุดเก่า อย่าเอาไปใช้", "Changing dates or filters after analysis shows “Filters changed — re-run”. The old result belongs to the old numbers — don't use it.", "分析后若修改日期或筛选，会显示「筛选已变 — 请重新分析」。旧结果对应旧数字，请勿使用。"],
        tip: ["ป้ายสีส้มอยู่ข้างปุ่มวิเคราะห์ — เห็นเมื่อไรให้กด “วิเคราะห์ใหม่” ก่อนอ่านต่อ", "The orange label sits beside the analyze button — whenever you see it, press “Re-analyze” before reading on.", "橙色标签在分析按钮旁 — 一看到就先点「重新分析」再往下读。"],
      },
      {
        title: ["ใช้ให้เป็นนิสัย", "Make it a habit", "养成习惯"],
        body: ["ปิดงวดหรือประชุมการเงินทุกครั้ง: ตั้งช่วง → วิเคราะห์ → จดสิ่งที่ควรทำ → ตรวจตัวเลขต้นทาง → มอบหมายคนรับผิดชอบ", "Every closing or finance meeting: set the period → analyze → note actions → verify source numbers → assign owners.", "每次结账或财务会议：设定期间 → 分析 → 记下行动 → 核对源数字 → 指派负责人。"],
        tip: ["คัดลอกหัวข้อสรุปไปใส่รายงานประชุม แล้วแนบตัวเลขต้นทางที่ตรวจแล้วไปด้วย", "Copy the headline into your meeting notes and attach the verified source numbers with it.", "把标题摘要复制到会议记录，并附上已核对的源数字。"],
      },
    ],
  },

  // ─────────────────────────────── 13 ───────────────────────────────
  {
    id: "ai-elsewhere",
    group: "ai",
    title: ["AI ในหน้าอื่น: เทียบผล · สรุปบิล · ค้นหา", "AI elsewhere: compare · bill summary · search", "其他页面的 AI：对比 · 单据摘要 · 搜索"],
    summary: ["ให้ AI อธิบายว่าทำไมผลต่างกัน อ่านสรุปบิลจาก AI และส่งคำถามจากช่องค้นหาไปผู้ช่วย AI", "Let the AI explain differences, read AI bill summaries, and send questions from search to the AI assistant", "让 AI 解释差异、阅读 AI 单据摘要，并从搜索框把问题发给 AI 助手"],
    pages: ["/admin/compare"],
    start: "/admin/compare",
    minutes: 6,
    perm: "report.compare",
    steps: [
      {
        title: ["AI อยู่หลายที่ในระบบ", "AI appears in several places", "系统多处都有 AI"],
        body: ["นอกจากหน้าผู้ช่วย AI ยังมี: นักวิเคราะห์ในหน้าเปรียบเทียบ · AI สรุปบิลในหน้าที่มาของบิล (และใบโอน) · คำถามจากช่องค้นหาด้านบน", "Besides the AI assistant page: the analyst on the Compare page · AI bill summaries in the bill trace (and transfers) · questions from the top search box.", "除 AI 助手页外，还有：对比页的分析师 · 单据来源（及调拨单）中的 AI 摘要 · 顶部搜索框的提问。"],
        tip: ["ทุกจุดที่มีลูกแก้วม่วงขยับ = มี AI ช่วยอยู่ตรงนั้น", "Wherever you see the moving purple orb, AI help is available.", "看到会动的紫色光球，就表示那里有 AI 帮助。"],
      },
      {
        target: "compare-mode",
        title: ["เลือกสิ่งที่จะเทียบ", "Choose what to compare", "选择对比对象"],
        body: ["เทียบรายการ (สาขา/แบรนด์/พนักงาน) หรือเทียบช่วงเวลา เลือกอย่างน้อย 2 รายการ", "Compare items (branches/brands/staff) or periods — pick at least 2.", "对比项目（门店/品牌/员工）或时段，至少选 2 项。"],
        tip: ["เทียบช่วงเวลา เหมาะกับคำถาม “ก่อน-หลังจัดโปร” · เทียบรายการ เหมาะกับ “สาขา A vs B”", "Compare periods for “before vs after a promo” · compare items for “branch A vs B”.", "对比时段适合「促销前后」· 对比项目适合「门店 A vs B」。"],
      },
      {
        target: "compare-why",
        title: ["“ทำไมต่างกัน” แบบอัตโนมัติ", "Automatic “why different”", "自动「为何不同」"],
        body: ["ระบบคำนวณสาเหตุที่ต่างกันให้ก่อนจากตัวเลข (ไม่ใช้ AI) ใช้เป็นหลักฐานเทียบกับคำอธิบายของ AI", "The page computes the causes of differences from numbers first (no AI) — use it as evidence against the AI's explanation.", "页面先用数字计算差异原因（不用 AI）— 可作为核对 AI 解释的依据。"],
        tip: ["ถ้าคำอธิบายของ AI ไม่ตรงกับตัวเลขในกล่องนี้ ให้เชื่อกล่องนี้ก่อน แล้วถาม AI ซ้ำ", "If the AI's explanation disagrees with this box, trust the box and ask the AI again.", "若 AI 的解释与此框不符，以此框为准并再问一次 AI。"],
      },
      {
        target: "compare-ai",
        action: "click",
        title: ["นักวิเคราะห์ AI", "The AI analyst", "AI 分析师"],
        body: ["กดปุ่มวิเคราะห์ในกล่องนี้ให้ AI อธิบาย: ทำไม · ควรทำอะไรต่อ · ข้อควรระวัง แล้วกดคำถามแนะนำหรือพิมพ์ถามต่อ AI อ่านเฉพาะตัวเลขในหน้านี้ (ต้องเลือกอย่างน้อย 2 รายการก่อน)", "Press the analyze button in this box: why · what to do · watch-outs, then click suggested questions or type follow-ups. It reads only this page's numbers (pick at least 2 items first).", "点此框中的分析按钮让 AI 解释：原因 · 下一步 · 注意事项，再点推荐问题或继续追问。它只读取本页数字（需先选至少 2 项）。"],
        tip: ["ได้ผลแล้วมีช่อง “ถามต่อ” ท้ายกล่อง ลองถาม เช่น “ถ้าจะให้ B ไล่ทัน A ควรเริ่มที่สาขาไหน”", "After the result, a follow-up box appears at the bottom — try “Where should B start to catch up with A?”", "出结果后底部有追问框 — 试问「B 要追上 A 应从哪家门店开始？」"],
      },
      {
        path: "/admin/sales?tab=bills",
        target: "sales-open-bill",
        action: "click",
        title: ["เปิดบิลสักใบ", "Open any bill", "打开任一单据"],
        body: ["ในหน้ายอดขาย กดปุ่มท้ายแถวเพื่อเปิดที่มาของบิล", "On the sales page, click the button at the end of a row to open the bill trace.", "在销售页，点击行尾按钮打开单据来源。"],
        tip: ["เลือกบิลที่มีเรื่องจริง (เช่น ค้างส่ง JST หรือมีการคืน) จะเห็นประโยชน์ของสรุป AI ชัดที่สุด", "Pick a bill with a real issue (e.g. pending JST or a return) to see the AI summary at its most useful.", "选一张真有问题的单据（如待传 JST 或有退货），最能体现 AI 摘要的价值。"],
      },
      {
        target: "ai-brief",
        title: ["AI สรุปบิล", "AI bill summary", "AI 单据摘要"],
        body: ["หัวข้อสรุปหนึ่งบรรทัด · ป้ายสถานะ (เรียบร้อย/ต้องติดตาม/มีปัญหา) · ประเด็นที่มีจุดสี กดแล้วกระโดดไปขั้นนั้น · ขั้นตอนถัดไป\nบรรทัดล่างบอกว่าสรุปโดย AI หรือสรุปอัตโนมัติจากกฎ ปุ่มหมุนมุมขวา = สรุปใหม่", "One-line headline · status pill (all good / needs follow-up / issue) · coloured points that jump to that step · next steps.\nThe footer says whether AI or rules wrote it; the refresh button re-summarizes.", "一行标题 · 状态标签（正常/需跟进/有问题）· 带色点的要点，点击跳到该环节 · 下一步。\n底部注明由 AI 还是规则生成；右上刷新按钮可重新摘要。"],
        tip: ["AI สรุปจากสถานะและตัวเลขของบิล ไม่ได้ส่งชื่อ/เบอร์ลูกค้า — แต่ก่อนตอบลูกค้า ให้ดูขั้นจริงในแผนภาพด้วย", "The summary uses the bill's statuses and numbers, no customer names/phones — still check the actual steps before answering a customer.", "摘要基于单据状态和数字，不发送客户姓名/电话 — 回复客户前仍应查看流程图中的实际环节。"],
      },
      {
        target: "global-search",
        action: "click",
        title: ["ถามจากช่องค้นหา", "Ask from the search box", "从搜索框提问"],
        body: ["กดช่องค้นหาด้านบน (หรือกด Ctrl/⌘ + K ที่ไหนก็ได้) หน้าต่างค้นหาจะเปิดขึ้น", "Click the top search box (or press Ctrl/⌘ + K anywhere) to open the search window.", "点顶部搜索框（或在任意位置按 Ctrl/⌘ + K）打开搜索窗口。"],
        tip: ["ช่องเดียวกันค้นเลขบิล เบอร์ลูกค้า SN SKU ใบโอน และพนักงานได้ด้วย — เป็นทางลัดไปทุกที่", "The same box finds bills, phone numbers, SNs, SKUs, transfers and staff — a shortcut to anywhere.", "同一个框还能搜单号、电话、SN、SKU、调拨单和员工 — 通往任何地方的捷径。"],
      },
      {
        target: "cmd-input",
        action: "input",
        expect: { minLength: 6, example: ["สาขาไหนขายดีสุดเดือนนี้", "Which branch sold best this month?", "本月哪家门店卖得最好？"] },
        title: ["พิมพ์เป็นคำถาม", "Type it as a question", "以问题形式输入"],
        body: ["พิมพ์คำถามที่มีคำอย่าง “ไหน ทำไม เท่าไร เทียบ” (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nแถวบนสุดจะเป็น “ถามผู้ช่วย AI: …” กดแถวนั้นเพื่อไปหน้าผู้ช่วย AI แล้วถามต่อได้เลย", "Type a question with words like “which, why, how much, compare” (optional — press Next and we'll fill in an example)\nThe top row becomes “Ask AI assistant: …” — click it to continue on the AI page.", "输入含「哪、为什么、多少、对比」等词的问题（可选 — 点下一步自动填入示例）\n最上面一行会变成「询问 AI 助手：…」，点击即可到 AI 页继续。"],
        tip: ["ไม่เห็นแถว “ถามผู้ช่วย AI” = ประโยคยังไม่เหมือนคำถาม ลองเติมคำว่า “ไหน” “เท่าไร” หรือเครื่องหมาย ?", "No “Ask AI assistant” row? It doesn't look like a question yet — add “which”, “how much” or a question mark.", "没有「询问 AI 助手」行？句子还不像问题 — 加上「哪」「多少」或问号。"],
      },
    ],
  },

  // ─────────────────────────────── 14 ───────────────────────────────
  {
    id: "ai-role-questions",
    group: "ai",
    title: ["ตัวอย่างคำถามตามบทบาท", "Example questions by role", "按角色的示例问题"],
    summary: ["ฝึกพิมพ์คำถามจริงของพนักงานขาย หัวหน้าสาขา ผู้บริหาร การตลาด และคนดูแลสต๊อก", "Practice real questions for sales staff, branch leads, executives, marketing and stock planners", "练习销售员、店长、管理层、市场与库存人员的真实问题"],
    pages: [PAGE],
    start: PAGE,
    minutes: 8,
    perm: P,
    steps: [
      {
        title: ["แต่ละบทบาทถามไม่เหมือนกัน", "Each role asks differently", "不同角色问法不同"],
        body: ["ฝึกพิมพ์ตามบทบาทของตัวเอง (ไม่ต้องกดส่งทุกข้อ) จำโครง: ตัวชี้วัด + ช่วงเวลา + แยกตาม + ตัวกรอง + เทียบ + สิ่งที่จะตัดสินใจ", "Practice the questions for your own role (no need to send each). Remember: measure + time + breakdown + filter + comparison + the decision.", "按自己的角色练习（不必每条都发送）。记住：指标 + 时间 + 维度 + 筛选 + 对比 + 要做的决策。"],
        tip: ["ทุกข้อในบทนี้กด “ถัดไป” ได้เลย ระบบใส่ตัวอย่างให้ดู — จะกดส่งข้อไหนให้ AI ทำจริงก็ได้", "Press Next on each step to see an example filled in — send any of them if you want the AI to run it for real.", "每一步点「下一步」都会自动填入示例 — 想让 AI 真正执行哪条就发送哪条。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "^(?=.*(พนักงาน|คน|staff|salesperson|员工|销售员))(?=.*(บิลเฉลี่ย|ชิ้นต่อบิล|ส่วนลด|ยอด|average bill|units per bill|discount|sales|客单价|件数|折扣|销售))", minLength: 20, example: ["พนักงานขายสาขาสยาม 30 วันล่าสุด ใครบิลเฉลี่ยและชิ้นต่อบิลสูงสุด ใครให้ส่วนลดสูงผิดปกติ", "Sales staff at the Siam branch, last 30 days — who has the highest average bill and units per bill, and who gives unusually high discounts?", "暹罗店销售员最近 30 天 — 谁的客单价和每单件数最高？谁的折扣异常偏高？"] },
        title: ["หัวหน้าทีมขาย / พนักงานขาย", "Sales lead / salesperson", "销售主管 / 销售员"],
        body: ["ดูผลงานรายคน: บิลเฉลี่ย ชิ้นต่อบิล ส่วนลด — ใช้หาจุดที่ต้องโค้ช ไม่ใช่จับผิด (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Per-person performance: average bill, units per bill, discount — to find coaching points, not to blame (optional — press Next and we'll fill in an example)", "按人看业绩：客单价、每单件数、折扣 — 用于找辅导点，而非挑错（可选 — 点下一步自动填入示例）"],
        tip: ["AI ไม่รู้ว่า “ฉัน” คือใคร — ใส่ชื่อสาขาหรือชื่อพนักงานให้ชัด", "The AI doesn't know who “I” am — name the branch or person.", "AI 不知道「我」是谁 — 请写明门店或员工名称。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "^(?=.*(สาขา|branch|门店))(?=.*(วัน|ชั่วโมง|เวลา|สต๊อก|สต็อก|พนักงาน|hour|day|time|stock|staff|天|小时|时段|库存|员工))", minLength: 20, example: ["สาขาสยาม 7 วันล่าสุด วันไหนและชั่วโมงไหนขายดี ควรวางพนักงานกี่คนช่วงไหน", "Siam branch, last 7 days — which days and hours sell best, and how many staff should we schedule when?", "暹罗店最近 7 天 — 哪天哪个时段卖得最好？各时段应安排几名员工？"] },
        title: ["หัวหน้าสาขา", "Branch lead", "店长"],
        body: ["วางคนตามช่วงขายดี ดูสินค้าที่ต้องเติม และเทียบกับสัปดาห์ก่อน (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Staff to peak hours, find items to restock, compare with last week (optional — press Next and we'll fill in an example)", "按旺时排班、找需补货商品、与上周对比（可选 — 点下一步自动填入示例）"],
        tip: ["ถามแบบนี้ทุกวันศุกร์ ใช้วางตารางกะของสัปดาห์หน้า", "Ask this every Friday to plan next week's shifts.", "每周五问一次，用来排下周的班。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "^(?=.*(เทียบ|ช่วงก่อน|vs|compare|对比|上期))(?=.*(แบรนด์|สาขา|brand|branch|品牌|门店))", minLength: 25, example: ["ภาพรวม 30 วันล่าสุด เทียบช่วงก่อน แบรนด์ไหนโต แบรนด์ไหนหด และยอดพึ่งพา 3 สาขาแรกมากเกินไปไหม", "Overview of the last 30 days vs previous period — which brands grew, which shrank, and do we rely too much on the top 3 branches?", "最近 30 天总览对比上期 — 哪些品牌增长、哪些下滑？是否过度依赖前 3 家门店？"] },
        title: ["ผู้บริหาร", "Executive", "管理层"],
        body: ["มองภาพรวม: ใครโต ใครหด ความเสี่ยงจากการพึ่งพาไม่กี่สาขา/แบรนด์ และสรุป 3 ข้อสำหรับประชุม (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Big picture: who grows/shrinks, concentration risk on a few branches/brands, and a 3-point meeting summary (optional — press Next and we'll fill in an example)", "看全局：谁增长谁下滑、依赖少数门店/品牌的风险，以及会议用三点摘要（可选 — 点下一步自动填入示例）"],
        tip: ["ปิดท้ายคำถามด้วย “สรุปให้ผู้บริหาร 3 ข้อ” จะได้ข้อความพร้อมใช้ในประชุม", "End with “3-point exec summary” to get text ready for the meeting.", "结尾加上「给管理层的三点摘要」，即可得到会议可用的文字。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "(ส่วนลด|โปร|ของแถม|ลูกค้า|กลุ่ม|สมาชิก|discount|promo|gift|customer|segment|member|折扣|促销|赠品|客户|分群|会员)", minLength: 20, example: ["ส่วนลดและของแถม 30 วันล่าสุด แยกตามแบรนด์ อัตราส่วนลดเปลี่ยนไปกี่จุด และยอดเพิ่มคุ้มกับส่วนลดไหม", "Discounts and gifts last 30 days by brand — how many points did the discount rate change, and was the extra sales worth it?", "最近 30 天按品牌的折扣与赠品 — 折扣率变化了几个百分点？增加的销售是否值得？"] },
        title: ["การตลาด", "Marketing", "市场"],
        body: ["ประเมินโปร ส่วนลด ของแถม และกลุ่มลูกค้า เช่น “กลุ่มลูกค้าไหนควรดึงกลับ” (เปิดชุดข้อมูลลูกค้าก่อน) (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Evaluate promos, discounts, gifts and customer segments, e.g. “Which segments should we win back?” (turn on the customer dataset first) (optional — press Next and we'll fill in an example)", "评估促销、折扣、赠品和客户分群，如「哪些客户群需要召回」（先开启客户数据集）（可选 — 点下一步自动填入示例）"],
        tip: ["ถามเรื่องกลุ่มลูกค้าต้องเปิดชุดข้อมูล “ลูกค้า” ก่อน ไม่อย่างนั้น AI ตอบได้แค่จากบิล", "Turn on the “Customers” dataset before asking about segments — otherwise the AI can only use bills.", "问客户分群前先开启「客户」数据集，否则 AI 只能基于单据作答。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { pattern: "(สต๊อก|สต็อก|เติม|หมด|ใกล้หมด|ไม่เคลื่อนไหว|ค้าง|โอน|stock|restock|out of stock|slow|库存|补货|缺货|滞销|调拨)", minLength: 15, example: ["สินค้าที่พอขายไม่ถึง 7 วันรายสาขา และของไม่เคลื่อนไหว 30 วัน มูลค่าเท่าไร ควรโอนไปสาขาไหน", "Items with under 7 days of stock by branch, and stock with no movement in 30 days — what's it worth and where should we transfer it?", "各门店可售不足 7 天的商品，以及 30 天无动销的库存 — 价值多少？应调拨到哪家门店？"] },
        title: ["คนดูแลสต๊อก / จัดซื้อ", "Stock / purchasing", "库存 / 采购"],
        body: ["หาของที่ต้องเติมด่วน ของค้างที่ควรโอน และมูลค่าที่จมอยู่ (เปิดชุดข้อมูลสต๊อกก่อน) (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Find urgent restocks, stuck items to transfer, and tied-up value (turn on the stock dataset first) (optional — press Next and we'll fill in an example)", "找出急需补货、应调拨的滞销品及积压价值（先开启库存数据集）（可选 — 点下一步自动填入示例）"],
        tip: ["ช่วงวันที่ไม่มีผลกับสต๊อก (เป็นภาพ ณ ตอนนี้) แต่ “พอขายอีกกี่วัน” คิดจากยอดขาย POS 30 วัน", "The date range doesn't affect stock (it's a snapshot), but “days of stock” uses 30-day POS sales.", "日期范围不影响库存（为当前快照），但「可售天数」按 POS 30 天销量计算。"],
      },
      {
        target: "ai-skills",
        title: ["ไม่รู้จะถามอะไร เริ่มที่นี่", "Not sure what to ask? Start here", "不知道问什么？从这里开始"],
        body: ["ทักษะวิเคราะห์จัดกลุ่มตามเรื่อง: ยอดขาย · สาขาและแบรนด์ · สินค้า · พนักงาน · ช่องทางและเวลา · สต๊อก · ลูกค้า กดแล้วค่อยถามต่อให้ตรงงานตัวเอง", "Analysis skills grouped by topic: sales · branches & brands · products · staff · channels & time · stock · customers. Click one, then follow up for your own needs.", "分析技能按主题分组：销售 · 门店与品牌 · 商品 · 员工 · 渠道与时间 · 库存 · 客户。点一个，再按自己需要追问。"],
        tip: ["กดทักษะแล้วดูว่า AI ถามแบบไหน จำโครงประโยคไว้ใช้กับคำถามของตัวเอง", "Click a skill and study how it's phrased — reuse the structure for your own questions.", "点一个技能看看它是怎么问的 — 把句式用到自己的问题上。"],
      },
      {
        title: ["เก็บคำถามประจำไว้ใช้ซ้ำ", "Keep your regular questions", "保存常用问题"],
        body: ["คำถามที่ถามทุกสัปดาห์ ให้ทำเป็นแดชบอร์ดแล้วบันทึก ครั้งหน้าเปิดได้ทันทีไม่ต้องรอ AI", "Questions you ask every week — turn them into a dashboard and save it; next time it opens instantly without waiting for the AI.", "每周都问的问题，做成仪表盘并保存，下次无需等 AI 即可打开。"],
        tip: ["ตั้งชื่อแดชบอร์ดตามบทบาท เช่น “หัวหน้าสาขา – ทุกศุกร์” คนรับช่วงงานต่อจะหาเจอทันที", "Name dashboards by role, e.g. “Branch lead – every Friday”, so whoever takes over finds them right away.", "按角色命名仪表盘，如「店长 – 每周五」，接手的人一眼就能找到。"],
      },
    ],
  },

  // ─────────────────────────────── 15 ───────────────────────────────
  {
    id: "ai-pitfalls",
    group: "ai",
    title: ["ข้อผิดพลาดที่พบบ่อยและวิธีแก้", "Common mistakes and how to fix them", "常见错误与解决方法"],
    summary: ["คำถามกว้างเกิน ลืมช่วงเวลา เทียบไม่เท่ากัน POS vs Lark เชื่อ AI ทันที และอื่น ๆ", "Too-broad questions, wrong period, unfair comparisons, POS vs Lark, trusting the AI blindly, and more", "问题太宽、时间不对、对比不公平、POS 与 Lark、盲信 AI 等"],
    pages: [PAGE],
    start: PAGE,
    minutes: 7,
    perm: P,
    steps: [
      {
        title: ["① คำถามกว้างเกิน", "① Question too broad", "① 问题太宽泛"],
        body: ["อาการ: ได้แดชบอร์ดทั่ว ๆ ไปที่ไม่ตอบอะไร\nแก้: ใส่ตัวชี้วัด มิติ และ “สิ่งที่จะตัดสินใจ” เช่น “ควรเติมสินค้าอะไรที่สาขาสยามสัปดาห์นี้”", "Symptom: a generic dashboard that answers nothing.\nFix: add measure, breakdown and the decision, e.g. “What should Siam restock this week?”", "症状：得到一个什么都没回答的通用仪表盘。\n解决：加入指标、维度和「要做的决策」，如「本周暹罗店该补什么货」。"],
        tip: ["ทดสอบง่าย ๆ: ถ้าคำถามไม่มีชื่อสาขา/แบรนด์ ตัวชี้วัด หรือช่วงเวลาเลย แปลว่ากว้างเกิน", "Quick test: no branch/brand, measure or time at all? It's too broad.", "快速检查：问题里没有门店/品牌、指标或时间？那就太宽了。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { minLength: 20, example: ["สินค้าที่พอขายไม่ถึง 7 วันของสาขาสยาม มีอะไรบ้าง และควรเติมอะไรก่อนในสัปดาห์นี้", "Which items at the Siam branch have under 7 days of stock, and what should we restock first this week?", "暹罗店哪些商品可售不足 7 天？本周应先补什么？"] },
        title: ["ฝึกแก้คำถามกว้าง", "Practice: fix a broad question", "练习：改写宽泛的问题"],
        body: ["ลองเขียน “ยอดขายเป็นไง” ใหม่ ให้มีตัวชี้วัด ขอบเขต และสิ่งที่จะตัดสินใจ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Rewrite “How are sales?” so it has a measure, a scope and the decision you need (optional — press Next and we'll fill in an example)", "把「销售怎么样」改写成含指标、范围和要做的决策的问题（可选 — 点下一步自动填入示例）"],
        tip: ["ถามเรื่องสต๊อก อย่าลืมเปิดชุดข้อมูล “สต๊อก” ด้านบนก่อนส่ง", "Asking about stock? Turn on the “Stock” dataset above before sending.", "问库存前别忘了先开启上方的「库存」数据集。"],
      },
      {
        target: "ai-range",
        title: ["② ช่วงเวลาไม่ตรงกับคำถาม", "② Period doesn't match the question", "② 时间与问题不符"],
        body: ["อาการ: ถาม “ปีนี้” แต่ปุ่มเลือก 30 วัน คำตอบจึงเป็นแค่ 30 วัน\nแก้: ตั้งช่วงที่ปุ่มนี้ก่อนถามทุกครั้ง แล้วพิมพ์ช่วงเดียวกันในคำถาม", "Symptom: asking about “this year” while 30 days is selected gives a 30-day answer.\nFix: set the range here before every question and mention the same period in it.", "症状：问「今年」却选了 30 天，答案只有 30 天。\n解决：每次提问前先在此设定范围，问题中也写同样的时间。"],
        tip: ["เปิดแดชบอร์ดที่บันทึกไว้ ช่วงวันที่จะกลับเป็นค่าที่บันทึก — ดูปุ่มช่วงทุกครั้งหลังเปิด", "Opening a saved dashboard restores its saved range — check the range buttons every time.", "打开已保存的仪表盘会恢复其保存的范围 — 每次打开后都看一下范围按钮。"],
      },
      {
        title: ["③ เทียบไม่เท่ากัน", "③ Unfair comparisons", "③ 对比不公平"],
        body: ["• เดือนนี้ที่ยังไม่จบ เทียบกับทั้งเดือนก่อน • สาขาใหญ่เทียบสาขาเล็กด้วยยอดรวม • ช่วงที่มีโปรใหญ่เทียบช่วงปกติ\nแก้: เทียบช่วงยาวเท่ากัน (ระบบทำให้) ใช้ค่าต่อบิล/ต่อวัน หรือสัดส่วน และบอกบริบทให้ AI รู้", "• A partial month vs a full previous month • Big vs small branch by total sales • A big-promo period vs a normal one.\nFix: compare equal-length periods (built in), use per-bill/per-day values or shares, and tell the AI the context.", "• 未结束的本月对比完整上月 • 用总额比较大店与小店 • 大促期对比平常期。\n解决：对比等长时期（系统已内置），用每单/每日值或占比，并告诉 AI 背景。"],
        tip: ["บอกบริบทในคำถามได้เลย เช่น “ช่วงก่อนมีโปร 11.11” AI จะไม่สรุปว่ายอดตกผิดปกติ", "Give context in your question, e.g. “the previous period had the 11.11 promo”, so the AI won't call it an abnormal drop.", "在问题中说明背景，如「上期有 11.11 促销」，AI 就不会判定为异常下滑。"],
      },
      {
        title: ["④ สับสน POS กับ Lark", "④ Mixing up POS and Lark", "④ 混淆 POS 与 Lark"],
        body: ["ข้อมูล Lark (ระบบเดิม) เข้ามาเป็นรอบ และบางช่องว่าง เช่น ชั่วโมง ต้นทุน — กำไรคิดได้เฉพาะบิล POS ที่มีต้นทุน\nแก้: อย่าสรุปว่า “สาขานี้ไม่มีกำไร/ไม่ขายช่วงเช้า” ถ้ายอดส่วนใหญ่มาจาก Lark ใช้ตัวกรอง “แหล่งข้อมูล” แยกดู", "Legacy Lark data arrives in batches and some fields are empty (hour, cost) — profit only covers POS bills with cost.\nFix: don't conclude “no profit / no morning sales” for a branch whose sales are mostly Lark. Use the “source” filter to separate them.", "旧系统 Lark 数据分批导入，部分字段为空（小时、成本）— 利润只覆盖有成本的 POS 单据。\n解决：若某店销售主要来自 Lark，不要断言「无利润/早上没销售」。用「数据来源」筛选区分。"],
        tip: ["สาขาที่เพิ่งเปิดใช้ POS ช่วงแรกยอดส่วนใหญ่ยังมาจาก Lark — ดูตัวกรอง “แหล่งข้อมูล” ก่อนเทียบสาขา", "Branches new to POS still have mostly Lark sales at first — check the “source” filter before comparing branches.", "刚上线 POS 的门店初期销售多来自 Lark — 比较门店前先看「数据来源」筛选。"],
      },
      {
        title: ["⑤ เอายอดรายบิลไปเทียบรายสินค้า", "⑤ Comparing bill totals with item totals", "⑤ 用按单合计比按商品合计"],
        body: ["รายบิลมีบิลยกเลิกปนอยู่ (ถ้าไม่กรอง) ส่วนรายสินค้าไม่รวมบิลยกเลิกและนับยอดรายบรรทัด ตัวเลขจึงไม่เท่ากันพอดี\nแก้: เรื่องบิล/คน/ช่องทาง ใช้รายบิล เรื่องสินค้า/หมวด ใช้รายสินค้า", "By-bill data contains voids (unless filtered); by-item excludes voids and sums line amounts, so totals differ.\nFix: bills/people/channels → by bill; products/categories → by item.", "按单数据含作废单（除非筛选），按商品不含作废且按行合计，所以合计不同。\n解决：单据/人员/渠道用按单；商品/类别用按商品。"],
        tip: ["ไม่แน่ใจว่าการ์ดใช้ชุดไหน กดหัวการ์ดดูในแผงปรับ หรือถาม AI “การ์ดนี้ใช้ข้อมูลชุดไหน”", "Unsure which dataset a card uses? Open its editor or ask the AI “which data does this card use?”", "不确定卡片用哪个数据集？打开编辑面板或问 AI「这张卡片用的是哪组数据」。"],
      },
      {
        title: ["⑥ เชื่อข้อสังเกตของ AI ทันที", "⑥ Trusting AI insights instantly", "⑥ 立刻相信 AI 洞察"],
        body: ["AI อาจตีความผิดหรือเลือกตัวกรองผิด\nแก้: ดู “หลักฐาน” ใต้ข้อสังเกต → เจาะกราฟดูรายการจริง → เทียบกับหน้ายอดขาย ก่อนสั่งงานใคร", "The AI can misinterpret or choose the wrong filter.\nFix: read the “evidence” → drill to actual rows → cross-check with the sales page before assigning work.", "AI 可能误读或选错筛选。\n解决：看洞察下的「依据」→ 下钻看明细 → 与销售页核对，再安排工作。"],
        tip: ["ยิ่งข้อสังเกตฟังดูน่าตกใจ ยิ่งต้องตรวจละเอียด — เปิดบิลจริงอย่างน้อย 2–3 ใบ", "The more alarming an insight sounds, the more carefully you check — open at least 2–3 real bills.", "洞察听起来越惊人越要仔细核对 — 至少打开 2–3 张真实单据。"],
      },
      {
        title: ["⑦ ลืมตัวกรองค้าง", "⑦ Forgotten filters", "⑦ 忘记遗留筛选"],
        body: ["อาการ: ยอดดูต่ำผิดปกติ เพราะยังกรองสาขา/แบรนด์จากครั้งก่อน (ตัวกรองบันทึกไปกับแดชบอร์ดด้วย)\nแก้: ดูบรรทัด “กำลังดู” และแถบตัวกรองทุกครั้ง ล้างเมื่อเปลี่ยนเรื่อง", "Symptom: numbers look oddly low because a branch/brand filter from last time is still on (filters are saved with dashboards).\nFix: check the “Viewing” line and filter bar every time; clear when switching topics.", "症状：数字异常偏低，因为上次的门店/品牌筛选还在（筛选随仪表盘保存）。\n解决：每次查看「正在查看」和筛选栏，换主题时清除。"],
        tip: ["ป้ายม่วงข้างแถบตัวกรองก็เป็นตัวกรองเหมือนกัน — กด × ให้หมดเมื่อเปลี่ยนเรื่อง", "Purple chips beside the filter bar are filters too — clear them with × when switching topics.", "筛选栏旁的紫色标签也是筛选 — 换主题时点 × 全部清除。"],
      },
      {
        title: ["⑧ ใส่ข้อมูลส่วนตัวในคำถาม", "⑧ Personal data in questions", "⑧ 在问题中写个人信息"],
        body: ["ข้อความที่พิมพ์ถูกส่งให้ AI ภายนอก ห้ามพิมพ์ชื่อ เบอร์ เลขบัตร ของลูกค้า\nแก้: ถามเป็นกลุ่ม เช่น “ลูกค้ากลุ่ม VIP ที่ไม่ได้ซื้อเกิน 90 วัน”", "What you type is sent to an external AI — never type customer names, phones or ID numbers.\nFix: ask about groups, e.g. “VIP customers with no purchase in 90+ days”.", "你输入的内容会发给外部 AI — 切勿输入客户姓名、电话或证件号。\n解决：按群体提问，如「超过 90 天未购买的 VIP 客户」。"],
        tip: ["ต้องตามลูกค้ารายคน ใช้หน้าลูกค้า (CRM) ในระบบแทน ไม่ต้องผ่าน AI", "Need to follow up one customer? Use the Customers (CRM) page, not the AI.", "需要跟进某位客户？请用系统的客户（CRM）页，不要通过 AI。"],
      },
      {
        target: "ai-send",
        title: ["⑨ AI ช้าหรือวนนาน", "⑨ AI is slow or looping", "⑨ AI 太慢或打转"],
        body: ["แก้: กด “หยุด” → ถามให้แคบลง หรือปิดชุดข้อมูลที่ไม่ใช้ → ลองแม่แบบที่ใกล้เคียงแล้วปรับเอง\nถ้าขึ้น “ร่างอัตโนมัติ” แปลว่ารอบนี้ไม่ได้ใช้ AI ลองถามใหม่ภายหลัง", "Fix: press Stop → ask more narrowly or turn off unused datasets → try a close template and adjust it.\n“Auto draft” means the AI wasn't used this time — try again later.", "解决：点「停止」→ 问得更窄或关闭不用的数据集 → 试用相近模板再调整。\n出现「自动草稿」表示本次未使用 AI — 稍后再试。"],
        tip: ["ระหว่าง AI ทำงาน ปุ่ม “หยุด” อยู่ตำแหน่งเดียวกับปุ่มส่ง", "While the AI works, the Stop button sits where the Send button was.", "AI 工作时，「停止」按钮就在发送按钮的位置。"],
      },
      {
        title: ["สรุป: กันพลาด 5 ข้อ", "Summary: 5 safeguards", "小结：五条防错"],
        body: ["ตั้งช่วงก่อนถาม · ถามแคบและมีเป้าหมาย · เทียบให้เท่ากัน · ตรวจหลักฐานและที่มา · ไม่ใส่ข้อมูลส่วนตัว", "Set the period first · ask narrow, goal-driven questions · compare fairly · check evidence and sources · no personal data.", "先定时间 · 问题要窄且有目标 · 公平对比 · 核对依据与来源 · 不写个人信息。"],
        tip: ["พิมพ์ 5 ข้อนี้ติดไว้ข้างจอสัก 2 สัปดาห์ จนเป็นนิสัย", "Keep these 5 next to your screen for two weeks until they become habit.", "把这 5 条贴在屏幕旁两周，直到养成习惯。"],
      },
    ],
  },

  // ─────────────────────────────── 16 ───────────────────────────────
  {
    id: "ai-routine",
    group: "ai",
    title: ["กิจวัตรรายวัน/รายสัปดาห์ด้วย AI", "Daily & weekly routines with AI", "用 AI 建立每日/每周例行"],
    summary: ["5 นาทีทุกเช้า ทบทวนทุกจันทร์ และสรุปทุกเดือน — เปลี่ยนตัวเลขเป็นงานที่ต้องทำ", "5 minutes every morning, a Monday review and a monthly wrap-up — turn numbers into actions", "每天早上 5 分钟、每周一复盘、每月总结 — 把数字变成行动"],
    pages: [PAGE],
    start: PAGE,
    minutes: 6,
    perm: P,
    steps: [
      {
        title: ["ทำไมต้องเป็นกิจวัตร", "Why make it a routine", "为什么要成为例行"],
        body: ["AI มีประโยชน์ที่สุดเมื่อดูสม่ำเสมอ เห็นปัญหาเร็ว แก้ได้ทัน และวัดผลได้ว่าสิ่งที่ทำไปได้ผลไหม", "The AI helps most when used regularly — spot problems early, act in time, and measure whether actions worked.", "定期使用 AI 效果最好 — 及早发现问题、及时处理，并衡量行动是否有效。"],
        tip: ["ตั้งเวลาเดิมทุกวัน เช่น ก่อนเปิดร้าน 10 นาที จะทำได้ต่อเนื่องกว่า “ว่างเมื่อไรค่อยดู”", "Use the same time daily, e.g. 10 minutes before opening — far more consistent than “whenever I'm free”.", "每天固定时间，如开店前 10 分钟 — 比「有空再看」更能坚持。"],
      },
      {
        target: "ai-saved",
        title: ["ทุกเช้า: เปิดแดชบอร์ดประจำ", "Every morning: open your regular dashboard", "每天早上：打开常用仪表盘"],
        body: ["เปิดแดชบอร์ดที่บันทึกไว้ (เช่น “ยอดขายรายสาขา 7 วัน”) ตัวเลขคำนวณใหม่จากข้อมูลล่าสุดทันที", "Open your saved dashboard (e.g. “Branch sales – 7 days”); it recomputes from the latest data instantly.", "打开已保存的仪表盘（如「门店销售 – 7 天」），会立即用最新数据重新计算。"],
        tip: ["เก็บลิงก์ ?dash=… ไว้ในบุ๊กมาร์กของเบราว์เซอร์ กดครั้งเดียวเปิดแดชบอร์ดประจำได้เลย", "Bookmark the ?dash=… link in your browser — one click opens your daily dashboard.", "把 ?dash=… 链接加入浏览器书签，一键打开常用仪表盘。"],
      },
      {
        target: "ai-biz",
        title: ["อ่านบทวิเคราะห์อัตโนมัติก่อน", "Read the auto-analysis first", "先读自动分析"],
        body: ["ดูข้อสีส้มก่อน (ยอดหาย ส่วนลดเพิ่ม) เลือก 1 เรื่องที่สำคัญที่สุดวันนี้ แล้วกด “กรองดู” หรือ “ให้ AI เจาะต่อ”", "Start with the orange items (drops, rising discounts). Pick today's single most important one, then “Filter” or “Ask AI”.", "先看橙色条目（下滑、折扣上升），选出今天最重要的一件，然后「筛选查看」或「让 AI 深挖」。"],
        tip: ["เลือกแค่ 1 เรื่องต่อวัน ทำให้จบ ดีกว่าจด 10 เรื่องแต่ไม่ได้ทำสักเรื่อง", "Pick just one issue a day and finish it — better than noting ten and doing none.", "每天只选一件事并做完 — 胜过记下十件却一件没做。"],
      },
      {
        target: "ai-insights",
        title: ["เปลี่ยนเป็นงานติดตาม", "Turn it into a follow-up task", "转为跟进任务"],
        body: ["ข้อสังเกตที่ต้องลงมือ กด “เพิ่มเป็นงานติดตาม” แล้วแจ้งคนรับผิดชอบ พรุ่งนี้เช้าเช็กว่าตัวเลขดีขึ้นไหม", "For insights that need action, click “Add as task” and tell the owner. Tomorrow morning, check if the numbers improved.", "需要行动的洞察点「加为任务」并通知负责人，明早检查数字是否改善。"],
        tip: ["งานติดตามจากข้อสังเกตเก็บในเบราว์เซอร์เครื่องนี้ — งานที่ต้องมอบให้คนอื่น ให้สร้างในหน้างานของฉันด้วย", "Insight tasks live in this browser only — for work assigned to others, also create it in My work.", "洞察任务只保存在本浏览器 — 要分派给他人的工作请同时在「我的工作」中创建。"],
      },
      {
        title: ["ทุกจันทร์: ทบทวนสัปดาห์", "Every Monday: weekly review", "每周一：周复盘"],
        body: ["ตั้งช่วง 7 วัน → แม่แบบ “ภาพรวมผู้บริหาร” และ “พนักงานขาย” → สินค้าที่ต้องเติม (สุขภาพสต๊อก) → ถาม AI “สรุปให้ผู้บริหาร 3 ข้อ” → กำหนด 1–3 สิ่งที่ทีมจะทำสัปดาห์นี้", "Set 7 days → “Executive overview” and “Sales staff” templates → restock needs (Stock health) → ask the AI for a “3-point exec summary” → set 1–3 team actions for the week.", "设为 7 天 → 「管理层总览」与「销售员工」模板 → 补货需求（库存健康）→ 让 AI 「给管理层三点摘要」→ 定下本周 1–3 项团队行动。"],
        tip: ["ใช้แม่แบบเดิมทุกสัปดาห์ ตัวเลขจะเทียบกันได้ตรง ๆ", "Use the same templates every week so the numbers compare directly.", "每周使用相同模板，数字才能直接对比。"],
      },
      {
        target: "ai-ask",
        action: "input",
        expect: { minLength: 20, example: ["สรุปภาพรวม 7 วันล่าสุดให้ผู้บริหาร 3 ข้อ เทียบช่วงก่อน พร้อม 1–3 สิ่งที่ทีมควรทำสัปดาห์นี้", "Summarize the last 7 days vs previous for management in 3 points, plus 1–3 team actions for this week", "用 3 点向管理层总结最近 7 天（对比上期），并给出本周团队 1–3 项行动"] },
        title: ["ฝึกพิมพ์คำถามทบทวนสัปดาห์", "Practice the weekly-review question", "练习每周复盘提问"],
        body: ["ลองพิมพ์คำขอสรุปประจำสัปดาห์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nตั้งช่วงเป็น 7 วันก่อนส่ง เพื่อให้ตรงกับคำถาม", "Type your weekly summary request (optional — press Next and we'll fill in an example)\nSet the range to 7 days before sending so it matches.", "输入每周摘要请求（可选 — 点下一步自动填入示例）\n发送前把范围设为 7 天，与问题一致。"],
        tip: ["ใช้ประโยคเดิมทุกสัปดาห์ (คัดลอกเก็บไว้) ผลสรุปจะเทียบกันได้ง่าย", "Reuse the exact same sentence weekly (keep a copy) so summaries are easy to compare.", "每周使用同一句话（保存一份），摘要便于比较。"],
      },
      {
        target: "ai-share",
        title: ["แชร์ให้ทีมเห็นตัวเลขเดียวกัน", "Share so everyone sees the same numbers", "共享，让大家看同一组数字"],
        body: ["แชร์แดชบอร์ดประจำสัปดาห์ให้ทีม หรือส่งลิงก์ภาพนิ่งให้ที่ประชุม — ทุกคนคุยจากตัวเลขชุดเดียวกัน", "Share the weekly dashboard with the team, or send a snapshot link to the meeting — everyone discusses the same numbers.", "将每周仪表盘共享给团队，或发快照链接给会议 — 大家基于同一组数字讨论。"],
        tip: ["ที่ประชุมใช้ลิงก์ “ภาพนิ่ง” · ทีมที่ต้องติดตามทุกวันใช้แชร์ทีมหรือลิงก์ “ข้อมูลสด”", "Meetings: a “Snapshot” link · daily followers: team sharing or a “Live” link.", "会议用「快照」链接 · 需要每日跟进的团队用团队共享或「实时」链接。"],
      },
      {
        title: ["ทุกเดือน: มองภาพใหญ่", "Every month: the big picture", "每月：看全局"],
        body: ["ตั้ง “เดือนนี้” หลังจบเดือน หรือ “ปีนี้” → เจาะแบรนด์ · กำไรขั้นต้น (ถ้ามีสิทธิ์) · ลูกค้า (กลุ่มที่ควรดึงกลับ) · ยกเลิกและคืน → ลบแดชบอร์ดที่ไม่ใช้แล้ว", "After month-end use “This month”, or “This year” → Brand deep-dive · Gross profit (with permission) · Customers (segments to win back) · Voids & returns → delete dashboards you no longer use.", "月结后选「本月」或「今年」→ 品牌深挖 · 毛利（需权限）· 客户（需召回的分群）· 作废与退货 → 删除不再使用的仪表盘。"],
        tip: ["รอให้ข้อมูล Lark ของเดือนเข้าครบก่อนสรุปเดือน (ดูรอบดึงล่าสุดในหน้ายอดขายระบบเดิม)", "Wait for the month's Lark data to arrive before the monthly wrap-up (check the latest pull on the legacy sales page).", "月度总结前先等当月 Lark 数据导入完整（在旧系统销售页查看最近一次拉取）。"],
      },
      {
        title: ["วัดผลสิ่งที่ทำ", "Measure what you did", "衡量行动效果"],
        body: ["สัปดาห์ถัดไปใช้การเทียบช่วงก่อนดูว่าสิ่งที่ทำ (ย้ายคน จัดโปร โอนของ) ได้ผลไหม — นี่คือหัวใจของการใช้ข้อมูลตัดสินใจ", "Next week, use the previous-period comparison to see if your actions (moving staff, promos, transfers) worked — this is the heart of data-driven decisions.", "下周用与上期对比查看行动（调人、促销、调拨）是否有效 — 这正是数据驱动决策的核心。"],
        tip: ["จดไว้ว่าทำอะไร วันไหน — สัปดาห์หน้าจะได้รู้ว่าตัวเลขที่เปลี่ยนมาจากสิ่งที่ทำจริงหรือไม่", "Note what you did and when — next week you'll know whether the change really came from it.", "记下做了什么、哪天做的 — 下周才能判断数字变化是否真的来自该行动。"],
      },
      {
        title: ["เริ่มพรุ่งนี้เลย", "Start tomorrow", "明天就开始"],
        body: ["บันทึกแดชบอร์ดประจำ 1 อัน วันนี้ แล้วเปิดทุกเช้า 5 นาที — ทำต่อเนื่อง 2 สัปดาห์ จะเริ่มเห็นรูปแบบของร้านตัวเอง", "Save one regular dashboard today and open it for 5 minutes every morning — after 2 weeks you'll start seeing your store's patterns.", "今天保存一个常用仪表盘，每天早上看 5 分钟 — 坚持 2 周就会看出自己门店的规律。"],
        tip: ["เริ่มจากแม่แบบ “ภาพรวมผู้บริหาร” ช่วง 7 วัน แล้วบันทึกเป็นแดชบอร์ดประจำของตัวเองวันนี้เลย", "Start with the “Executive overview” template on 7 days and save it as your own daily dashboard today.", "今天就用 7 天的「管理层总览」模板，另存为自己的每日仪表盘。"],
      },
    ],
  },
];
