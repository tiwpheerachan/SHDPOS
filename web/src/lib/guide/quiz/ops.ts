import type { QuizBank } from "./types";

// ข้อสอบมาตรฐาน (ดูรูปแบบใน ./types.ts)
// หมวด งานหลังร้าน: เอกสาร · ส่วนลด · ปิดงวด · EDC · เช็กลิสต์สิ้นเดือน · บิลรอปิด · งาน · อนุมัติ · บันทึกการแก้ไข · Audit log
//   เน้นสถานการณ์จริง + ข้อเรียงลำดับสำหรับงานหลายขั้น
export const BANK: QuizBank = {
  // ───────────── ศูนย์เอกสาร ─────────────
  "ops-documents": [
    {
      q: ["ลูกค้าโทรมาขอสำเนาใบเสร็จเดือนที่แล้ว จำได้แค่สินค้าที่ซื้อ ควรทำอย่างไรในศูนย์เอกสาร", "A customer wants last month's receipt copy and only remembers the product. What do you do in the Document Center?", "客户要上月小票副本，只记得买了什么商品。在单据中心应怎么做？"],
      choices: [
        ["เลือกหมวด “บิลขาย” ตั้งช่วงวันที่ แล้วพิมพ์ SKU หรือชื่อสินค้าในช่องค้นหา", "Pick “Sales bill”, set the dates, then type the SKU or product name in search", "选「销售单」，设日期，再在搜索框输入 SKU 或商品名"],
        ["บอกลูกค้าว่าต้องมีเลขบิลเท่านั้น", "Tell them you need the bill number", "告诉客户必须提供单号"],
        ["ดาวน์โหลด Excel ทั้งหมดแล้วไล่หาเอง", "Download everything to Excel and hunt manually", "全部下载 Excel 手动查找"],
        ["ไปหน้าโอนย้าย", "Go to the Transfers page", "去调拨页"],
      ],
      answer: 0,
      explain: ["ช่องค้นหารับเลขเอกสาร ชื่อลูกค้า และ SKU/ชื่อสินค้าในบิล", "Search accepts document numbers, customer names and SKUs/product names inside bills.", "搜索支持单号、客户名以及单据内的 SKU/商品名。"],
    },
    {
      q: ["บัญชีขอใบลดหนี้ของบิล POS-1234 แต่ไม่รู้เลขใบลดหนี้ ค้นอย่างไรเร็วที่สุด", "Accounting wants the credit note for bill POS-1234 but not its number. Fastest way?", "财务要 POS-1234 的贷项通知单但不知单号，最快怎么找？"],
      choices: [
        ["ไล่ดูทีละหน้า", "Scroll page by page", "逐页翻看"],
        ["เลือกหมวด “ใบลดหนี้” แล้วค้นด้วยเลขบิลเดิม POS-1234", "Pick “Credit note” and search the original bill POS-1234", "选「贷项通知单」，搜原单号 POS-1234"],
        ["ค้นด้วยชื่อพนักงาน", "Search by the cashier's name", "按收银员搜索"],
        ["ใบลดหนี้ไม่อยู่ในศูนย์เอกสาร", "Credit notes aren't in the Document Center", "贷项不在单据中心"],
      ],
      answer: 1,
      explain: ["คอลัมน์ “อ้างอิง” เก็บเลขบิลต้นทาง จึงค้นด้วยเลขบิลเดิมได้", "The Reference column stores the source bill number, so search by it.", "「参考」列保存原单号，可直接搜索。"],
    },
    {
      q: ["อยากพิมพ์ใบกำกับภาษีเต็มรูปของบิลหนึ่งเป็น PDF ทำอย่างไร", "How do you print a bill's full tax invoice as PDF?", "如何把某单的完整增值税发票打印成 PDF？"],
      choices: [
        ["จับภาพหน้าจอตาราง", "Screenshot the grid", "截图表格"],
        ["ดาวน์โหลด Excel หน้านี้", "Download Excel (this page)", "下载本页 Excel"],
        ["คลิกขวาที่แถวใบกำกับภาษี แล้วเลือก “ดูเอกสาร / ดาวน์โหลด PDF / พิมพ์”", "Right-click the tax-invoice row and choose “View / download PDF / print”", "右键发票行，选「查看 / 下载 PDF / 打印」"],
        ["ไปหน้าตั้งค่า", "Go to Settings", "去设置页"],
      ],
      answer: 2,
      explain: ["แถวที่มีไอคอนเอกสารมีแบบฟอร์มจริง เปิดแล้วกด PDF หรือพิมพ์ได้", "Rows with a document icon have a real form you can save as PDF or print.", "带单据图标的行有真实表单，可存 PDF 或打印。"],
    },
    {
      q: ["หัวหน้าขอไฟล์รายการใบโอน 5 ใบที่เลือกไว้ ทำอย่างไร", "A manager wants a file listing 5 chosen transfers. What do you do?", "主管要 5 张所选调拨单的清单文件，怎么做？"],
      choices: [
        ["ติ๊ก 5 แถวแล้วกด “Excel ดัชนีที่เลือก”", "Tick the 5 rows and click “Excel index of selected”", "勾选 5 行，点「所选索引 Excel」"],
        ["ดาวน์โหลดทีละใบ", "Download one at a time", "逐张下载"],
        ["คัดลอกเลขทีละใบไปวาง", "Copy each number by hand", "逐个复制单号"],
        ["ขอฝ่าย IT", "Ask IT", "找 IT"],
      ],
      answer: 0,
      explain: ["ติ๊กหลายแถวแล้วใช้ Excel ดัชนี / พิมพ์ / เปิด PDF ที่เลือกได้ในครั้งเดียว", "Tick rows to export an Excel index, print or open PDFs in one go.", "勾选多行即可一次导出索引 Excel、打印或打开 PDF。"],
    },
    {
      q: ["พนักงานคนหนึ่งไม่เห็นหมวด “บิลขาย” ในศูนย์เอกสารเลย สาเหตุที่น่าจะเป็นที่สุดคืออะไร", "A staff member doesn't see the “Sales bill” category at all. Most likely reason?", "某员工在单据中心完全看不到「销售单」类别，最可能原因？"],
      choices: [
        ["ระบบเสีย", "The system is broken", "系统故障"],
        ["ไม่มีสิทธิ์ดูยอดขาย จึงไม่เห็นเอกสารประเภทนั้น", "They lack sales access, so that type is hidden", "没有销售查看权限，因此该类型被隐藏"],
        ["ยังไม่มีใครขายของ", "Nobody has sold anything", "还没人卖东西"],
        ["ต้องกดรีเฟรช 3 ครั้ง", "They must refresh three times", "需刷新三次"],
      ],
      answer: 1,
      explain: ["แต่ละหมวดเปิดตามสิทธิ์ของประเภทนั้น เห็นเฉพาะที่เปิดที่หน้าต้นทางได้", "Each category follows its own permission — you only see what you could open on its source page.", "每个类别按其权限显示，只看到你在来源页能打开的。"],
    },
    {
      q: ["ต้องการดาวน์โหลดรายงานค่าคอมมิชชัน แต่ไม่รู้อยู่หน้าไหน ไปที่ไหนก่อน", "You need the commission report but don't know which page it's on. Where first?", "需要佣金报表但不知在哪页，先去哪？"],
      choices: [
        ["หมวด “รายงานทั้งหมด” ในศูนย์เอกสาร แล้วกดการ์ดค่าคอมมิชชัน", "Document Center › “All reports”, then the Commission card", "单据中心 ›「全部报表」，再点佣金卡片"],
        ["หมวด “บิลขาย”", "The “Sales bill” category", "「销售单」类别"],
        ["หน้าตั้งค่า", "Settings", "设置页"],
        ["ถามเพื่อน", "Ask a colleague", "问同事"],
      ],
      answer: 0,
      explain: ["“รายงานทั้งหมด” รวมทุกรายงานที่ดาวน์โหลดได้ พร้อมลิงก์ไปหน้านั้น", "“All reports” lists every downloadable report with a link to its page.", "「全部报表」汇总所有可下载报表并链接到对应页面。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนส่งไฟล์เอกสารของสาขาหนึ่งเดือนที่แล้วให้บัญชี", "Order the steps to send one branch's documents from last month to accounting", "排列把某门店上月单据发给财务的步骤"],
      items: [
        ["เปิดศูนย์เอกสาร", "Open the Document Center", "打开单据中心"],
        ["เลือกหมวดที่ต้องการ", "Pick the category", "选择类别"],
        ["ตั้งช่วงวันที่และสาขา", "Set the dates and branch", "设置日期和门店"],
        ["กด “Excel ทั้งหมดตามตัวกรอง”", "Click “Excel (all filtered)”", "点「Excel（全部筛选结果）」"],
      ],
      explain: ["เปิดหน้า → เลือกหมวด → กรอง → ดาวน์โหลด", "Open → category → filter → download", "打开 → 类别 → 筛选 → 下载"],
    },
  ],

  // ───────────── ประวัติส่วนลด ─────────────
  "ops-discounts": [
    {
      q: ["ผู้จัดการสงสัยว่าพนักงานคนหนึ่งให้ส่วนลดท้ายบิลบ่อยผิดปกติในเดือนนี้ ควรเริ่มอย่างไร", "A manager suspects one cashier gives bill discounts too often this month. Where to start?", "经理怀疑某员工本月整单折扣过多，应从哪里开始？"],
      choices: [
        ["ดูยอดขายรวมของเดือน", "Look at the month's total sales", "看本月总销售额"],
        ["ดูสมการสต๊อกในหน้าปิดงวด", "Check the stock equation on the period page", "看结账页的库存等式"],
        ["เลือก 30 วัน กรองที่มา “ส่วนลดท้ายบิล” แล้วดูคอลัมน์ผู้ให้ส่วนลด", "Choose 30 days, filter source “Bill discount”, then read “Given by”", "选 30 天，筛选来源「整单折扣」，再看「折扣给予人」"],
        ["ลบบิลที่น่าสงสัย", "Delete the suspicious bills", "删除可疑单据"],
      ],
      answer: 2,
      explain: ["กรองช่วงเวลาและที่มา แล้วคอลัมน์ “ผู้ให้ส่วนลด” บอกทั้งพนักงานและผู้อนุมัติ", "Filter the range and source; “Given by” shows both the cashier and any approver.", "筛选时间和来源后，「折扣给予人」会显示收银员及审批人。"],
    },
    {
      q: ["อยากรู้ว่าคูปองรหัส NEWYEAR50 ถูกใช้ไปกี่บิล ทำอย่างไรเร็วที่สุด", "You want to know how many bills used coupon NEWYEAR50. Fastest way?", "想知道优惠码 NEWYEAR50 用了多少张单据，最快怎么做？"],
      choices: [
        ["พิมพ์ NEWYEAR50 ในช่องค้นหาของหน้าประวัติส่วนลด", "Type NEWYEAR50 in the discount-history search", "在折扣记录页搜索框输入 NEWYEAR50"],
        ["นับจากใบเสร็จทีละใบ", "Count receipts one by one", "逐张数小票"],
        ["ดูในหน้าปิดงวด", "Look on the period page", "在结账页查看"],
        ["ไปที่ Audit log", "Go to the Audit log", "去审计日志"],
      ],
      answer: 0,
      explain: ["ช่องค้นหารับทั้งเลขบิลและรหัสคูปอง/โปร แสดงทุกบิลที่ใช้โค้ดนั้น", "Search takes bill numbers and coupon/promo codes and lists every bill that used the code.", "搜索支持单号和优惠码/促销码，列出所有使用该码的单据。"],
    },
    {
      q: ["เปิดบิลในแผงขวาแล้ว ช่อง “ส่งไป JST” ขึ้น ⚠ สีแดง หมายความว่าอะไร", "In the bill side panel, “Sent to JST” shows a red ⚠. Meaning?", "在单据侧面板中「发送到 JST」显示红色 ⚠，代表什么？"],
      choices: [
        ["ลูกค้ายังไม่จ่ายเงิน", "The customer hasn't paid", "客户尚未付款"],
        ["ส่วนลดที่ส่งไป JST ไม่ตรงกับที่ควรเป็น ต้องตามแก้", "The discount sent to JST differs from expected — follow up", "发送到 JST 的折扣与应为值不符，需跟进"],
        ["บิลถูกยกเลิก", "The bill was voided", "单据已作废"],
        ["สาขาไม่มีของแถม", "The branch has no gifts", "门店没有赠品"],
      ],
      answer: 1,
      explain: ["✓ เขียว = ตรง · ⚠ แดง = ไม่ตรง ทั้งระดับรายสินค้า (lineDiscount) และทั้งบิล (billDiscount)", "Green ✓ = match · red ⚠ = mismatch, at line (lineDiscount) or bill (billDiscount) level.", "绿色 ✓ = 一致 · 红色 ⚠ = 不一致，涉及单品（lineDiscount）或整单（billDiscount）。"],
    },
    {
      q: ["ช่อง JST ของบิลหนึ่งขึ้นว่า “ไม่ได้ส่งคลังกลาง” ควรเข้าใจว่าอย่างไร", "A bill's JST box says “Not sent to central warehouse”. How should you read it?", "某单据 JST 栏显示「未发送到中央仓」，应如何理解？"],
      choices: [
        ["บิลหายจากระบบ", "The bill is lost", "单据丢失"],
        ["ต้องยกเลิกบิลแล้วขายใหม่", "Void and re-sell the bill", "作废后重新销售"],
        ["ส่วนลดเกินสิทธิ์", "The discount exceeded limits", "折扣超出权限"],
        ["สาขานั้นยังไม่ได้ผูกกับคลังกลาง ไม่ใช่บิลหาย", "That branch isn't linked to the central warehouse yet — the bill isn't lost", "该门店尚未绑定中央仓，并非单据丢失"],
      ],
      answer: 3,
      explain: ["ข้อความนี้บอกสถานะการเชื่อมต่อของสาขา บิลยังอยู่ครบ", "It describes the branch's link status; the bill is intact.", "这是门店的连接状态，单据完好。"],
    },
    {
      q: ["ในรายละเอียดบิล ของแถมจะปรากฏอย่างไร", "How do gifts appear in a bill's discount details?", "赠品在单据折扣详情中如何显示？"],
      choices: [
        ["เป็นส่วนลดท้ายบิล", "As a bill discount", "作为整单折扣"],
        ["เป็นบรรทัดราคา 0 ต่อจากส่วนลด ก่อนยอดสุทธิ", "As price-0 lines after the discounts, before the net total", "作为价格 0 的行，位于折扣之后、净额之前"],
        ["ไม่แสดงเลย", "They aren't shown", "完全不显示"],
        ["แสดงเป็นแต้มที่ใช้", "As points used", "显示为已用积分"],
      ],
      answer: 1,
      explain: ["ลำดับคือ ยอดก่อนลด → ส่วนลดแต่ละก้อน → ของแถม (ราคา 0) → ยอดสุทธิ", "The order is pre-discount → each discount → gifts (price 0) → net total.", "顺序为 折前金额 → 各项折扣 → 赠品（价格 0）→ 净额。"],
    },
    {
      q: ["ทำไมหน้าประวัติส่วนลดไม่มีบิลที่ขายราคาเต็มเลย", "Why doesn't the discount history show any full-price bills?", "为什么折扣记录页没有任何原价单据？"],
      choices: [
        ["เพราะหน้านี้แสดงเฉพาะบิลที่มีส่วนลด", "Because the page lists only discounted bills", "因为此页只列出有折扣的单据"],
        ["เพราะบิลราคาเต็มถูกลบ", "Full-price bills were deleted", "原价单据被删除"],
        ["เพราะยังไม่ได้เลือกสาขา", "No branch is selected", "未选择门店"],
        ["เพราะต้องเลือก 90 วัน", "You must choose 90 days", "需要选 90 天"],
      ],
      answer: 0,
      explain: ["หน้านี้ตั้งใจแสดงเฉพาะบิลที่มีส่วนลด เพื่อตรวจที่มาของส่วนลด", "It's designed to show only discounted bills so you can audit discount sources.", "此页专门只显示有折扣的单据，用于核查折扣来源。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตรวจว่าบิลที่สงสัยลดถูกต้องและส่ง JST ตรง", "Order the steps to verify a suspicious bill's discount and its JST figures", "排列核查可疑单据折扣及 JST 数据的步骤"],
      items: [
        ["เลือกช่วงเวลา", "Choose the period", "选择时间范围"],
        ["ค้นเลขบิลในช่องค้นหา", "Search the bill number", "搜索单号"],
        ["สลับเป็นมุมมองตาราง แล้วกดแถวบิลเพื่อเปิดแผงขวา", "Switch to Table and click the bill row to open the side panel", "切换到表格并点击单据行打开侧面板"],
        ["ไล่ที่มาของส่วนลดแต่ละก้อน", "Walk through each discount source", "逐项查看折扣来源"],
        ["เทียบกับค่าที่ส่ง JST (✓/⚠)", "Compare with what JST received (✓/⚠)", "对比发送到 JST 的值（✓/⚠）"],
      ],
      explain: ["ต้องอยู่ในช่วงเวลาที่ถูกก่อนจึงค้นเจอ จากนั้นเปิดบิลในแผงขวาดูที่มา แล้วจึงเทียบ JST", "The right period must be selected before search finds it; then open the side panel, read sources and compare JST.", "须先选对时间范围才能搜到，再打开侧面板查看来源并对比 JST。"],
    },
    {
      q: ["เปิดหน้าประวัติส่วนลดแล้ว ข้อสังเกตอัตโนมัติขึ้นว่า “ส่วนลดท้ายบิลไม่มีผู้อนุมัติ 3 บิล” ทางที่เร็วที่สุดในการดูบิลเหล่านั้นคืออะไร", "Automatic insights say “3 bill discounts without approval”. Fastest way to see those bills?", "自动洞察显示「3 单整单折扣无审批」，最快查看这些单据的方法？"],
      choices: [
        ["ค้นเลขบิลทีละใบ", "Search each bill number", "逐张搜索单号"],
        ["กด “ดูบิล” ที่ข้อสังเกตนั้น ระบบกรองและพาไปมุมมองตารางให้", "Click “View” on that insight — it filters and jumps to the table", "点击该洞察的「查看」— 自动筛选并跳到表格"],
        ["ดาวน์โหลด Excel แล้วกรองเอง", "Download Excel and filter yourself", "下载 Excel 自行筛选"],
        ["ถามแคชเชียร์", "Ask the cashier", "询问收银员"],
      ],
      answer: 1,
      explain: ["ข้อสังเกตทุกข้อกดได้ ระบบกรองเฉพาะบิลที่เกี่ยวข้องแล้วสลับไปตารางให้ทันที", "Every insight is clickable — it filters to the related bills and switches to the table.", "每条洞察可点击 — 自动筛选相关单据并切换到表格。"],
    },
    {
      q: ["อยากรู้ว่าบิลที่ลดเยอะผิดปกติ เกิดอะไรขึ้นตั้งแต่ขายจนเข้า JST ควรกดอะไรในแผงขวา", "To see what happened to an unusually discounted bill from sale to JST, what do you click in the side panel?", "想查看异常折扣单据从销售到 JST 的全过程，应在侧面板点什么？"],
      choices: [
        ["ติดตามออเดอร์", "Track order", "追踪订单"],
        ["ดาวน์โหลด Excel", "Download Excel", "下载 Excel"],
        ["ปิดแผงแล้วเปิดใหม่", "Close and reopen the panel", "关闭后重新打开面板"],
        ["รีเฟรชหน้า", "Refresh the page", "刷新页面"],
      ],
      answer: 0,
      explain: ["“ติดตามออเดอร์” เปิดแผนภาพที่มาของบิลทุกขั้น · กดปุ่ม ↑ ↓ เพื่อเลื่อนดูบิลก่อน/ถัดไปได้โดยไม่ต้องปิดแผง", "“Track order” opens the bill's full trace · use ↑ ↓ to move between bills without closing.", "「追踪订单」打开单据全流程图 · 按 ↑ ↓ 切换上一单/下一单无需关闭面板。"],
    },
  ],

  // ───────────── ปิดงวด ─────────────
  "ops-period-close": [
    {
      q: ["วันที่ 2 ธ.ค. จะปิดงวดเดือน พ.ย. แต่ปุ่ม “ยืนยันปิดงวด” กดไม่ได้ และกล่องตรวจขึ้น “กะที่ยังไม่ปิด: 1” ควรทำอย่างไร", "On 2 Dec you try to close November, but “Confirm close” is disabled and the checks show “Open shifts: 1”. What should you do?", "12 月 2 日要结 11 月的账，但「确认结账」无法点击，检查栏显示「未关闭班次：1」。应怎么做？"],
      choices: [
        ["ให้สาขาปิดกะที่ค้างที่เครื่อง POS ก่อน แล้วกลับมาโหลดเดือนนั้นใหม่", "Have the store close the open shift on the POS, then reload the month", "让门店先在 POS 关闭该班次，再回来重新加载该月"],
        ["เปิดงวดใหม่ก่อนแล้วค่อยปิด", "Reopen the period first, then close", "先重新开启再结账"],
        ["รอให้ระบบปิดกะเองอัตโนมัติสิ้นเดือนหน้า", "Wait for the system to auto-close it next month", "等系统下月自动关班"],
        ["ใส่หมายเหตุว่า “มีกะค้าง” แล้วกดปิด", "Add a note “shift open” and close anyway", "备注「有未关班次」后强行结账"],
      ],
      answer: 0,
      explain: ["รายการค้างทุกข้อต้องเป็น 0 ทั้งหน้าจอและเซิร์ฟเวอร์จึงจะปิดได้ กะค้างต้องปิดที่หน้าร้าน", "Every open item must be 0 — screen and server both enforce it. Open shifts are closed at the till.", "所有待办项须为 0，界面和服务器都会检查。未关班次需在收银端关闭。"],
    },
    {
      q: ["วันที่ 20 ธ.ค. หัวหน้าอยากปิดงวดเดือน ธ.ค. ให้เสร็จก่อนหยุดยาว แต่ปุ่ม “ปิดงวด” เป็นสีจาง ทำไม", "On 20 Dec a lead wants to close December before the holidays, but “Close period” is greyed out. Why?", "12 月 20 日主管想在长假前结 12 月的账，但「结账」按钮是灰色的，为什么？"],
      choices: [
        ["ยังมีบิลยกเลิกในเดือน", "There are voided bills in the month", "该月有作废单据"],
        ["ไม่ได้ดาวน์โหลด Excel ก่อน", "Excel wasn't downloaded first", "没先下载 Excel"],
        ["สมการสต๊อกไม่สมดุล", "The stock equation is out of balance", "库存等式不平衡"],
        ["เดือนปัจจุบันยังไม่จบ — ปิดได้หลังสิ้นเดือนเท่านั้น", "The current month hasn't ended — you can only close after month end", "当月尚未结束——只能在月末之后结账"],
      ],
      answer: 3,
      explain: ["งวดปัจจุบันปิดไม่ได้ ทั้งปุ่มและเซิร์ฟเวอร์จะปฏิเสธจนกว่าจะพ้นสิ้นเดือน", "The current period can't be closed; button and server both refuse until the month is over.", "当前期间不能结账，月末前按钮和服务器都会拒绝。"],
    },
    {
      q: ["กล่อง “ตรวจก่อนปิดงวด” ขึ้น “บิลค้างส่งที่ยังไม่ลงบัญชี: 2” ต้องไปเคลียร์ที่ไหน", "Pre-close checks show “Deferred bills not yet posted: 2”. Where do you clear them?", "结账前检查显示「未入账的待发货单据：2」，去哪里处理？"],
      choices: [
        ["หน้าอนุมัติคำขอ", "The Approvals page", "审批页"],
        ["หน้า “บิลรอปิด” — เติม SN รับเงินให้ครบ แล้วตรวจและปิดบิล", "The “Pending bills” page — fill SNs, collect payment, then verify & close", "「待结单据」页——补 SN、收齐款项后核对结单"],
        ["หน้าศูนย์เอกสาร", "The Document Center", "单据中心"],
        ["ลบบิลออกจากหน้าปิดงวด", "Delete them from the period page", "在结账页删除"],
      ],
      answer: 1,
      explain: ["บิลขายก่อน-ปิดทีหลังต้องปิดบิลที่หน้า “บิลรอปิด” ให้ลงบัญชีก่อน", "Sell-now-complete-later bills must be closed on “Pending bills” so they post.", "先售后补单据需在「待结单据」页结单入账。"],
    },
    {
      q: ["ปิดงวด พ.ย. ไปแล้ว พนักงานพยายามบันทึกการรับคืนสินค้าวันนี้ (ธ.ค.) ของบิลที่ขายใน พ.ย. จะเกิดอะไรขึ้น", "November is closed. Today (December) staff record a return for a bill sold in November. What happens?", "11 月已结账。今天（12 月）员工为 11 月销售的单据办理退货，会怎样？"],
      choices: [
        ["ระบบปฏิเสธ ต้องเปิดงวด พ.ย. ใหม่ก่อน", "Refused — November must be reopened first", "被拒绝，须先重新开启 11 月"],
        ["บันทึกได้ และไปลงงวดปัจจุบัน (ธ.ค.)", "It's allowed and goes into the current period (December)", "可以办理，计入当前期间（12 月）"],
        ["บันทึกได้ และแก้ตัวเลขของ พ.ย. ย้อนหลัง", "Allowed, and it edits November's figures", "可以办理，并回改 11 月数据"],
        ["บิลเดิมถูกลบอัตโนมัติ", "The original bill is deleted automatically", "原单据被自动删除"],
      ],
      answer: 1,
      explain: ["รายการคืน/ลดหนี้ที่ทำวันนี้ลงงวดปัจจุบันเสมอ จึงไม่ติดล็อกของเดือนที่ปิด และไม่ย้อนไปแก้ตัวเลขที่ปิดไว้", "Returns/credit notes made today always land in the current period — not blocked, and closed figures stay unchanged.", "今天做的退货/贷项单总计入当前期间，不受锁定，也不会改动已结账数据。"],
    },
    {
      q: ["ก่อนปิดงวด บัญชีอยากตรวจตัวเลขก่อน ควรส่งอะไรให้", "Before closing, accounting wants to review the numbers. What do you send?", "结账前财务想先核对数字，应发送什么？"],
      choices: [
        ["ภาพหน้าจอรายการเดือน", "A screenshot of the month list", "月份列表截图"],
        ["ไฟล์ Audit log", "An Audit log export", "审计日志导出"],
        ["ไฟล์ Excel สรุปงวดจากปุ่ม Excel บนหัวงวด", "The period-summary Excel from the header's Excel button", "期间标题上 Excel 按钮导出的期间汇总"],
        ["รายการใบเสร็จทั้งเดือนทีละใบ", "Every receipt of the month one by one", "整月小票逐张发送"],
      ],
      answer: 2,
      explain: ["ไฟล์ Excel มีทั้งยอดขาย หักคืน/ลดหนี้ ยอดสุทธิ VAT รับชำระตามช่องทาง และสต๊อก ครบในไฟล์เดียว", "The Excel holds sales, returns/credit notes, net, VAT, payments by method and stock in one file.", "Excel 一个文件包含销售、退货/贷项、净额、增值税、按方式收款和库存。"],
    },
    {
      q: ["ในหน้าต่างยืนยันปิดงวด ช่อง “หมายเหตุ” จำเป็นต้องกรอกไหม", "In the close confirmation, is the “Note” field required?", "结账确认窗口中「备注」是否必填？"],
      choices: [
        ["บังคับ อย่างน้อย 5 ตัวอักษร", "Required, at least 5 characters", "必填，至少 5 个字符"],
        ["บังคับเฉพาะสาขาใหญ่", "Required only for large branches", "仅大门店必填"],
        ["ไม่บังคับ แต่ใส่ไว้ช่วยให้ตรวจย้อนได้ง่าย", "Optional, but helps later review", "可选，但填写便于日后追溯"],
        ["ห้ามกรอก", "Must be left blank", "不得填写"],
      ],
      answer: 2,
      explain: ["หมายเหตุตอนปิดไม่บังคับ (ที่บังคับคือ “เหตุผล” ตอนเปิดงวดใหม่ อย่างน้อย 5 ตัวอักษร)", "The close note is optional (the reopen “reason” is the one that's required, 5+ characters).", "结账备注可选（重新开启的「原因」才必填，至少 5 个字符）。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนปิดงวดเดือนที่แล้วของสาขาหนึ่ง", "Order the steps to close last month for one branch", "排列为某门店结上月账的步骤"],
      items: [
        ["เลือกสาขาและเดือนที่จบแล้ว", "Choose the branch and the ended month", "选择门店和已结束的月份"],
        ["เคลียร์รายการค้างให้เป็น 0 ทุกข้อ", "Clear every open item to 0", "把所有待办项清零"],
        ["ตรวจยอดขายสุทธิและสมการสต๊อก", "Check net sales and the stock equation", "核对销售净额与库存等式"],
        ["ดาวน์โหลด Excel ส่งบัญชี", "Download Excel for accounting", "下载 Excel 交财务"],
        ["กด “ปิดงวด” แล้ว “ยืนยันปิดงวด”", "Click “Close period”, then “Confirm close”", "点「结账」再点「确认结账」"],
      ],
      explain: ["เคลียร์ของค้างก่อน ตัวเลขจึงนิ่ง แล้วค่อยตรวจ เก็บไฟล์ และปิด", "Clear open items first so figures settle, then check, save the file and close.", "先处理待办让数字稳定，再核对、存档、结账。"],
    },
    {
      type: "order",
      q: ["กดปิดงวดเสร็จแล้ว เรียงสิ่งที่เกิดขึ้นตามลำดับ", "After confirming the close, order what happens", "确认结账后，排列随后发生的事"],
      items: [
        ["ระบบตรวจรายการค้างอีกครั้งที่เซิร์ฟเวอร์", "The server re-checks open items", "服务器再次检查待办项"],
        ["เก็บภาพรายงาน ณ ตอนนั้นเป็น version ใหม่", "The report snapshot is saved as a new version", "当时的报告快照保存为新 version"],
        ["เดือนนั้นขึ้นกุญแจเขียว “ปิดแล้ว · vX”", "The month shows a green lock “Closed · vX”", "该月显示绿色锁「已结账 · vX」"],
        ["การบันทึกย้อนหลังเข้าเดือนนั้นถูกปฏิเสธ", "Backdated entries into that month are refused", "该月的补录会被拒绝"],
      ],
      explain: ["เซิร์ฟเวอร์ตรวจซ้ำก่อนล็อก แล้วเก็บ version และเริ่มกันบันทึกย้อนหลัง", "The server re-checks before locking, stores the version, then blocks backdating.", "服务器先复查再锁定、保存 version，然后阻止补录。"],
    },
  ],

  "ops-period-net-vat": [
    {
      q: ["เดือนนี้ขายรวม 500,000 คืนเงินจากการรับคืน 20,000 และออกใบลดหนี้ส่วนลด 5,000 ยอดขายสุทธิคือเท่าไร", "This month: sales 500,000, refunds from returns 20,000, discount credit notes 5,000. What are net sales?", "本月销售 500,000，退货退款 20,000，折扣贷项单 5,000。销售净额是多少？"],
      choices: [
        ["475,000", "475,000", "475,000"],
        ["480,000", "480,000", "480,000"],
        ["495,000", "495,000", "495,000"],
        ["525,000", "525,000", "525,000"],
      ],
      answer: 0,
      explain: ["ยอดขาย − คืนเงินจากการรับคืน − ใบลดหนี้ส่วนลด = 500,000 − 20,000 − 5,000 = 475,000", "Sales − refunds − discount credit notes = 500,000 − 20,000 − 5,000 = 475,000.", "销售 − 退款 − 折扣贷项 = 500,000 − 20,000 − 5,000 = 475,000。"],
    },
    {
      q: ["บิล 3 ใบถูกยกเลิกในเดือน ยอดรวม 12,000 ตัวเลขนี้อยู่ตรงไหนของรายงานงวด", "3 bills totalling 12,000 were voided this month. Where does that appear in the period report?", "本月有 3 张单据作废，共 12,000。它在期间报告哪里？"],
      choices: [
        ["หักออกจากยอดขายสุทธิอีกรอบ", "Deducted again from net sales", "再次从销售净额中扣除"],
        ["แสดงแยกในรายการที่ไม่ถูกหักซ้ำ และไม่นับในยอดขายตั้งแต่ต้น", "Listed separately under items not deducted twice, never counted in sales", "在不重复扣减明细中单列，从一开始就不计入销售"],
        ["รวมอยู่ในคืนเงินจากการรับคืน", "Included in return refunds", "计入退货退款"],
        ["ไม่ปรากฏที่ไหนเลย", "Nowhere", "完全不出现"],
      ],
      answer: 1,
      explain: ["บิลยกเลิกไม่ถูกนับเป็นยอดขาย จึงแค่แสดงแยกไว้อ้างอิง ไม่หักซ้ำ", "Voided bills are never counted as sales, so they're shown separately for reference — not deducted again.", "作废单据从不计入销售，仅单列供参考，不重复扣减。"],
    },
    {
      q: ["ใบลดหนี้ที่ออกพร้อมการรับคืนสินค้า ถูกนับในยอดขายสุทธิอย่างไร", "How do credit notes issued with a product return count in net sales?", "随退货开具的贷项单如何计入销售净额？"],
      choices: [
        ["หักซ้ำอีกครั้งจากยอดขาย", "Deducted from sales a second time", "从销售额再扣一次"],
        ["บวกกลับเข้ายอดขาย", "Added back to sales", "加回销售额"],
        ["แสดงไว้อ้างอิงเท่านั้น เพราะเงินคืนอยู่ในใบรับคืนแล้ว", "Shown for reference only — the refund is already in the return doc", "仅供参考，因为退款已含在退货单中"],
        ["นับเป็นใบลดหนี้ส่วนลด", "Counted as a discount credit note", "计为折扣贷项单"],
      ],
      answer: 2,
      explain: ["ถ้าหักทั้งเงินคืนและใบลดหนี้ของการคืนเดียวกัน ยอดจะถูกหักซ้ำ ระบบจึงเก็บไว้เป็นอ้างอิง", "Deducting both the refund and its credit note would double count, so the note is reference only.", "若同时扣退款和其贷项单会重复扣减，因此贷项单仅供参考。"],
    },
    {
      q: ["ยอดขายสุทธิต่ำผิดปกติ ตรวจพบว่าบิลเดียวกันถูกทั้งรับคืนเงินและออกใบลดหนี้ส่วนลด ควรทำอย่างไร", "Net sales look too low; one bill got both a return refund and a discount credit note. What should you do?", "销售净额异常偏低，发现同一单据既退了款又开了折扣贷项单。应怎么做？"],
      choices: [
        ["ปล่อยไว้ เพราะระบบจะแก้เอง", "Leave it — the system fixes itself", "不管，系统会自动修正"],
        ["ลบบิลขายเดิม", "Delete the original sale", "删除原销售单"],
        ["ปิดงวดไปก่อนแล้วค่อยดู", "Close the period and look later", "先结账再说"],
        ["ตรวจกับสาขาว่าลดซ้ำจริงหรือไม่ และแก้ด้วยเอกสารกลับรายการก่อนปิดงวด", "Check with the branch whether it was double-reduced and correct it with a reversing document before closing", "与门店核实是否重复扣减，并在结账前用冲销单据更正"],
      ],
      answer: 3,
      explain: ["เอกสารที่ลงบัญชีแล้วแก้ตรง ๆ ไม่ได้ ต้องใช้เอกสารกลับรายการ และควรเคลียร์ก่อนตัวเลขถูกล็อก", "Posted documents can't be edited directly — use a reversing document, ideally before figures are locked.", "已入账单据不能直接修改，需用冲销单据，最好在数字锁定前处理。"],
    },
    {
      q: ["สมการสต๊อกขึ้น “✗ ไม่สมดุล” ความหมายคืออะไร", "The stock equation shows “✗ Out of balance”. What does it mean?", "库存等式显示「✗ 不平衡」，代表什么？"],
      choices: [
        ["ยกมา ± การเคลื่อนไหว ไม่เท่ากับคงเหลือปลายงวด ต้องหาว่ารายการไหนผิด", "Opening ± movements ≠ closing — find which entry is wrong", "期初 ± 变动 ≠ 期末，需找出哪笔有误"],
        ["สต๊อกหมดทุกตัว", "Everything is out of stock", "所有商品缺货"],
        ["ยังไม่ได้นับสต๊อกปีนี้", "No stock count this year", "今年未盘点"],
        ["ราคาทุนผิด", "Cost prices are wrong", "成本价错误"],
      ],
      answer: 0,
      explain: ["สมการนับเป็นชิ้น ถ้าไม่ลงตัวแปลว่ามีการเคลื่อนไหวที่ต้องตรวจ", "The equation is in units; if it doesn't add up, some movement needs checking.", "等式以件计，若不吻合说明有变动需核查。"],
    },
    {
      q: ["ต้องเทียบเงินเข้าบัญชีธนาคารกับระบบ ควรดูส่วนไหนของรายงานงวด", "You need to compare bank deposits with the system. Which part of the period report?", "要把银行入账与系统对比，应看期间报告哪部分？"],
      choices: [
        ["สมการสต๊อก", "The stock equation", "库存等式"],
        ["รับชำระตามช่องทาง และเงินเข้า-ออกลิ้นชัก", "Payments by method, and drawer cash in/out", "按方式收款及钱箱进出"],
        ["รายการเดือนด้านซ้าย", "The month list on the left", "左侧月份列表"],
        ["ประวัติ version", "The version history", "version 历史"],
      ],
      answer: 1,
      explain: ["ส่วนนี้แยกเงินตามวิธีรับชำระ (เงินสด บัตร พร้อมเพย์ ฯลฯ) ใช้เทียบเงินเข้าธนาคาร", "It splits money by method (cash, card, PromptPay, etc.) for comparing with deposits.", "此部分按方式（现金、刷卡、PromptPay 等）拆分，用于对比银行入账。"],
    },
  ],

  "ops-period-reopen": [
    {
      q: ["หลังปิดงวด ต.ค. พบบิลวันที่ 28 ต.ค. ที่ลืมลง และบัญชียืนยันว่าต้องลงในเดือน ต.ค. ควรทำอย่างไร", "After closing October you find a missed bill from 28 Oct, and accounting confirms it must go into October. What do you do?", "10 月结账后发现 10 月 28 日漏记一张单据，财务确认必须记入 10 月。怎么做？"],
      choices: [
        ["ลงวันที่ปัจจุบันแทน", "Record it with today's date", "改用今天日期录入"],
        ["ลบ version เดิมทิ้ง", "Delete the old version", "删除旧 version"],
        ["ให้ผู้มีสิทธิ์เปิดงวด ต.ค. ใหม่พร้อมเหตุผล ลงบิล แล้วปิดอีกครั้งในวันเดียวกัน", "Have someone with permission reopen October with a reason, post the bill, and close again the same day", "由有权限者填写原因重新开启 10 月，录入单据后当天再次结账"],
        ["แก้ไฟล์ Excel ที่ส่งบัญชีไปแล้ว", "Edit the Excel already sent", "修改已发出的 Excel"],
      ],
      answer: 2,
      explain: ["เปิดงวดใหม่ทำให้บันทึกย้อนหลังได้ชั่วคราว ลงเสร็จแล้วต้องปิดใหม่เพื่อออก version ถัดไป", "Reopening allows backdating temporarily; after posting, close again to issue the next version.", "重新开启可暂时补录，录入后需再次结账生成下一个 version。"],
    },
    {
      q: ["หัวหน้าที่มีสิทธิ์ “ปิดงวด” ไม่เห็นปุ่ม “เปิดงวดใหม่” ในเดือนที่ปิดแล้ว เพราะอะไร", "A lead with “close period” permission can't see “Reopen period” on a closed month. Why?", "有「结账」权限的主管在已结账月份看不到「重新开启」按钮，为什么？"],
      choices: [
        ["การเปิดงวดใหม่ต้องมีสิทธิ์แยก (period.reopen)", "Reopening needs a separate permission (period.reopen)", "重新开启需要单独权限（period.reopen）"],
        ["ต้องรอครบ 30 วันหลังปิด", "You must wait 30 days after closing", "需等结账后满 30 天"],
        ["ต้องดาวน์โหลด Excel ก่อน", "Excel must be downloaded first", "需先下载 Excel"],
        ["เดือนนั้นยังไม่จบ", "That month hasn't ended", "该月尚未结束"],
      ],
      answer: 0,
      explain: ["สิทธิ์ปิดกับสิทธิ์เปิดใหม่แยกกัน เพื่อไม่ให้คนเดียวปิด-เปิดแก้ตัวเลขได้เอง", "Close and reopen are separate rights so one person can't close and reopen at will.", "结账和重新开启权限分开，防止一人随意结账后再开启修改数字。"],
    },
    {
      q: ["ในหน้าต่างเปิดงวดใหม่ พิมพ์เหตุผลว่า “แก้” แล้วกดยืนยันไม่ได้ เพราะอะไร", "In the reopen window you type “fix” and can't confirm. Why?", "在重新开启窗口输入「改」后无法确认，为什么？"],
      choices: [
        ["ต้องพิมพ์เป็นภาษาอังกฤษ", "It must be in English", "必须用英文"],
        ["เหตุผลต้องยาวอย่างน้อย 5 ตัวอักษร", "The reason needs at least 5 characters", "原因至少 5 个字符"],
        ["ต้องแนบไฟล์", "A file must be attached", "必须附文件"],
        ["ต้องให้ผู้ปิดคนเดิมกด", "Only the original closer can confirm", "只有原结账人能确认"],
      ],
      answer: 1,
      explain: ["เหตุผลบังคับและต้องอย่างน้อย 5 ตัวอักษร ควรบอกให้ชัด เช่น วันที่หรือเลขบิลที่ตกหล่น", "The reason is required and must be 5+ characters — be specific, e.g. the date or missed bill number.", "原因必填且至少 5 个字符，应写清楚，如漏记的日期或单号。"],
    },
    {
      q: ["เปิดงวดใหม่แล้วลงบิลเพิ่ม หน้าจอขึ้นแถบสีส้มบอกส่วนต่างเทียบ version ล่าสุด หมายความว่าอะไร", "After reopening and posting, an orange bar shows a difference vs the latest version. Meaning?", "重新开启并补录后，橙色栏显示与最新 version 的差额，代表什么？"],
      choices: [
        ["ข้อมูลเสียหาย ต้องลบ version", "Data is corrupted — delete the version", "数据损坏需删除 version"],
        ["ยอดสดต่างจากรายงานที่ปิดไว้ ต้องปิดงวดอีกครั้งเพื่อออก version ใหม่", "Live figures differ from the closed report — close again to issue a new version", "实时数据与已结账报告不同——需再次结账生成新 version"],
        ["ระบบปิดงวดให้แล้วอัตโนมัติ", "The system already closed it automatically", "系统已自动结账"],
        ["ต้องเปิดงวดอีกเดือนหนึ่งด้วย", "You must reopen another month too", "还需重新开启另一个月"],
      ],
      answer: 1,
      explain: ["แถบเตือนคือสัญญาณให้ปิดงวดซ้ำ ระบบไม่ปิดให้เอง", "The warning is your cue to close again — it doesn't close itself.", "该提示是提醒再次结账，系统不会自动结账。"],
    },
    {
      q: ["บัญชีถามว่าตัวเลขเดือน ก.ย. ตอนปิดครั้งแรก (v1) เป็นเท่าไร ทั้งที่ตอนนี้ปิดเป็น v2 แล้ว ดูได้ไหม", "Accounting asks what September looked like at the first close (v1), though it's now v2. Can you see it?", "财务问 9 月第一次结账（v1）时的数字，现在已是 v2，还能查看吗？"],
      choices: [
        ["ไม่ได้ เพราะ v2 ทับ v1 แล้ว", "No, v2 overwrote v1", "不能，v2 已覆盖 v1"],
        ["ได้เฉพาะถ้าดาวน์โหลด Excel ไว้", "Only if Excel was saved", "仅当当时下载了 Excel"],
        ["ได้ กด v1 ในรายงานที่ปิดไว้ จะเห็นภาพ ณ ตอนปิดครั้งนั้น", "Yes — click v1 under closed reports to see the snapshot from that close", "可以，在已结账报告中点 v1 即可看到当时的快照"],
        ["ต้องขอ IT กู้ข้อมูล", "Ask IT to restore data", "需请 IT 恢复"],
      ],
      answer: 2,
      explain: ["ทุก version ถูกเก็บไว้ กดดูได้ และกด “กลับไปดูยอดสด” เพื่อกลับ", "Every version is kept; click to view and “Back to live figures” to return.", "所有 version 都保留，点击查看，再点「返回实时数据」返回。"],
    },
    {
      q: ["ใครเปิดงวดใหม่และเพราะอะไร ดูได้จากที่ไหน", "Where can you see who reopened a period and why?", "在哪里能看到谁重新开启了期间以及原因？"],
      choices: [
        ["หัวงวด แสดงชื่อผู้เปิดใหม่ เวลา และเหตุผล", "The period header shows who reopened, when and the reason", "期间标题显示重新开启人、时间和原因"],
        ["ไม่มีการบันทึก", "It isn't recorded", "没有记录"],
        ["ในใบเสร็จ", "On receipts", "在小票上"],
        ["เฉพาะในหน้าสต๊อก", "Only on the stock page", "仅在库存页"],
      ],
      answer: 0,
      explain: ["เหตุผลถูกบันทึกใน log และแสดงที่หัวงวดพร้อมชื่อผู้เปิดและเวลา", "The reason is logged and shown in the header with who and when.", "原因记入日志，并在期间标题显示开启人和时间。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนแก้บิลตกหล่นในเดือนที่ปิดแล้ว", "Order the steps to fix a missed bill in a closed month", "排列修正已结账月份漏记单据的步骤"],
      items: [
        ["เลือกเดือนที่มีกุญแจเขียว", "Pick the month with the green lock", "选择带绿色锁的月份"],
        ["กด “เปิดงวดใหม่” และใส่เหตุผล", "Click “Reopen period” and enter a reason", "点「重新开启」并填写原因"],
        ["ลงรายการที่ตกหล่น", "Post the missed entry", "录入漏记项"],
        ["ตรวจแถบส่วนต่างเทียบ version เดิม", "Check the difference bar vs the old version", "查看与旧 version 的差额提示"],
        ["ปิดงวดอีกครั้งเพื่อออก version ใหม่", "Close again to issue a new version", "再次结账生成新 version"],
      ],
      explain: ["เปิด → ลง → ตรวจส่วนต่าง → ปิดใหม่ ในวันเดียวกัน ไม่ปล่อยงวดค้างเปิด", "Reopen → post → check the difference → close again, the same day — never leave it open.", "开启 → 录入 → 核对差额 → 再结账，同一天完成，不要让期间一直开着。"],
    },
  ],

  // ───────────── รับชำระ / EDC ─────────────
  "ops-edc-registry": [
    {
      q: ["ธนาคารส่งไฟล์ MID/TID ชุดใหม่มา ซึ่งมีเครื่องเดิมหลายเครื่องอยู่ด้วย ถ้านำเข้าซ้ำจะเกิดอะไรขึ้น", "The bank sends a new MID/TID file that includes many existing terminals. What happens if you import it?", "银行发来新的 MID/TID 文件，包含许多已有终端。导入后会怎样？"],
      choices: [
        ["เครื่องเดิมถูกสร้างซ้ำเป็นสองแถว", "Existing terminals are duplicated", "已有终端会重复创建"],
        ["นำเข้าไม่ได้ ต้องลบของเดิมก่อน", "Import fails; delete old ones first", "无法导入，需先删除旧的"],
        ["เครื่องที่ธนาคาร+TID ตรงกันจะถูกอัปเดตและเติม MID ที่ขาด ไม่สร้างซ้ำ", "Terminals with the same bank + TID are updated and missing MIDs filled — no duplicates", "同银行+TID 的终端会更新并补齐 MID，不重复创建"],
        ["ระบบแก้ไฟล์ต้นฉบับของธนาคาร", "The bank's original file is modified", "会修改银行原文件"],
      ],
      answer: 2,
      explain: ["ระบบอ่านไฟล์ในเครื่องโดยไม่แก้ต้นฉบับ และใช้ธนาคาร+TID เป็นตัวจับคู่", "The file is read on the device without changes, and bank + TID is the match key.", "文件在本机读取不修改原件，以银行+TID 作为匹配键。"],
    },
    {
      q: ["หลังเลือกไฟล์นำเข้า บางแถวมีขอบสีส้ม ควรทำอย่างไรก่อนกด “นำเข้า”", "After choosing the import file, some rows have an orange border. What do you do before “Import”?", "选择导入文件后，部分行带橙色边框。点「导入」前应怎么做？"],
      choices: [
        ["ผูกสาขาให้แถวเหล่านั้น เพราะระบบเดาสาขาไม่ได้", "Link those rows to a branch — the system couldn't guess it", "为这些行绑定门店——系统未能猜出"],
        ["ลบแถวนั้นออกจากไฟล์ Excel", "Delete them from the Excel", "从 Excel 删除这些行"],
        ["ไม่ต้องสนใจ", "Ignore them", "无需理会"],
        ["เปลี่ยนธนาคารของทั้งไฟล์", "Change the bank for the whole file", "更改整个文件的银行"],
      ],
      answer: 0,
      explain: ["ขอบสีส้ม = ยังไม่ผูกสาขา ตรวจและเลือกสาขาให้ถูกก่อนนำเข้า", "Orange = not linked to a branch; check and pick the right one before importing.", "橙色 = 未绑定门店，导入前请核对并选择正确门店。"],
    },
    {
      q: ["พนักงานบัญชีเห็นเลข MID/TID ถูกปิดบางส่วน และไม่มีปุ่ม “แสดงเลขเต็ม” เพราะอะไร", "An accountant sees masked MID/TID numbers and no “Show full numbers” button. Why?", "财务看到 MID/TID 部分遮蔽，且没有「显示完整号码」按钮，为什么？"],
      choices: [
        ["เครื่องนั้นเลิกใช้แล้ว", "That terminal is retired", "该终端已停用"],
        ["ธนาคารยังไม่ส่งเลขเต็ม", "The bank hasn't sent full numbers", "银行尚未提供完整号码"],
        ["ต้องดาวน์โหลด Excel ก่อน", "Excel must be downloaded first", "需先下载 Excel"],
        ["เฉพาะคนที่มีสิทธิ์จัดการ EDC เท่านั้นที่ดูเลขเต็มได้", "Only people with EDC manage permission can see full numbers", "只有有 EDC 管理权限的人能看完整号码"],
      ],
      answer: 3,
      explain: ["เลขเต็มเป็นข้อมูลอ่อนไหว จึงเปิดให้เฉพาะผู้มีสิทธิ์จัดการ EDC", "Full numbers are sensitive, so only EDC managers can reveal them.", "完整号码属敏感信息，仅 EDC 管理者可查看。"],
    },
    {
      q: ["หาเครื่อง EDC ที่ส่งซ่อมแล้วปลดระวางไปไม่เจอในรายการ ควรทำอย่างไร", "You can't find a terminal that was retired after repair. What do you do?", "找不到维修后已停用的终端，应怎么做？"],
      choices: [
        ["นำเข้าไฟล์ธนาคารใหม่", "Re-import the bank file", "重新导入银行文件"],
        ["เปลี่ยนตัวกรองสถานะเป็น “ทุกสถานะ” เพราะค่าเริ่มต้นซ่อนเครื่องที่เลิกใช้", "Set status filter to “All statuses” — retired ones are hidden by default", "把状态筛选改为「所有状态」——默认隐藏已停用终端"],
        ["เครื่องถูกลบถาวรแล้ว", "It was permanently deleted", "已被永久删除"],
        ["ค้นด้วยชื่อพนักงาน", "Search by staff name", "按员工姓名搜索"],
      ],
      answer: 1,
      explain: ["ค่าเริ่มต้น “ยังไม่เลิกใช้” ซ่อนเครื่องที่เลิกใช้ ต้องเปลี่ยนตัวกรองเพื่อดู", "The default “Not retired” hides retired terminals; change the filter to see them.", "默认「未停用」会隐藏已停用终端，需更改筛选才能看到。"],
    },
    {
      q: ["ช่อง “บริการที่ยังไม่มีอัตรา MDR” มีตัวเลข 3 ผลกระทบคืออะไร", "The “services without an MDR rate” tile shows 3. What's the impact?", "「未设 MDR 费率的服务」显示 3，有什么影响？"],
      choices: [
        ["รูดบัตรบริการนั้นไม่ได้", "Those services can't be charged", "这些服务无法刷卡"],
        ["เครื่องจะถูกปิดใช้งาน", "Terminals get disabled", "终端会被停用"],
        ["ค่าธรรมเนียมของบิลจากบริการนั้นจะบันทึกเป็น 0 จนกว่าจะตั้งอัตรา ทำให้กำไรสูงเกินจริง", "Fees for those bills record as 0 until a rate is set, overstating profit", "这些服务的单据手续费记为 0，直到设置费率，会高估利润"],
        ["ไม่มีผลอะไร", "No effect", "没有影响"],
      ],
      answer: 2,
      explain: ["ขายได้ปกติ แต่ต้นทุนค่าธรรมเนียมหายไป ควรตั้งอัตราให้ครบ", "Sales work, but the fee cost is missing — set the rates.", "可以正常销售，但手续费成本缺失，应补齐费率。"],
    },
    {
      q: ["ควรกดโล่ “ยืนยันเครื่อง” ให้เป็นสีเขียวเมื่อไร", "When should you click the shield to mark a terminal verified?", "何时应点击盾牌将终端标为已确认？"],
      choices: [
        ["หลังตรวจเลข MID/TID กับเอกสารธนาคารแล้วว่าตรงกัน", "After checking its MID/TID against bank documents", "与银行文件核对 MID/TID 一致后"],
        ["ทันทีที่นำเข้าไฟล์", "Right after importing", "导入后立即"],
        ["เมื่อเครื่องมียอดขายครั้งแรก", "When it makes its first sale", "终端首次有交易时"],
        ["ทุกสิ้นเดือน", "Every month end", "每月末"],
      ],
      answer: 0,
      explain: ["การยืนยันหมายถึงตรวจกับเอกสารจริงแล้ว และทุกการแก้ไขถูกบันทึกประวัติ", "Verifying means you've checked real documents; every change is logged.", "确认代表已与真实文件核对，所有修改都有记录。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนำเข้าทะเบียน EDC จากไฟล์ธนาคาร", "Order the steps to import the EDC registry from the bank file", "排列从银行文件导入 EDC 登记的步骤"],
      items: [
        ["กดนำเข้าไฟล์ธนาคาร", "Click import bank file", "点导入银行文件"],
        ["เลือกไฟล์ .xlsx", "Choose the .xlsx file", "选择 .xlsx 文件"],
        ["ผูกสาขาให้แถวขอบสีส้ม", "Link branches for orange rows", "为橙色行绑定门店"],
        ["กด “นำเข้า”", "Click “Import”", "点「导入」"],
        ["ตรวจเลขกับเอกสารแล้วกดยืนยันเครื่อง", "Check numbers against documents and verify terminals", "与文件核对号码后确认终端"],
      ],
      explain: ["นำเข้าก่อน แล้วค่อยยืนยันทีละเครื่องหลังตรวจกับเอกสารธนาคาร", "Import first, then verify each terminal after checking bank documents.", "先导入，再逐台与银行文件核对后确认。"],
    },
  ],

  "ops-edc-mdr": [
    {
      q: ["สัญญาธนาคาร: อัตรา 1.60% ไม่มีค่าคงที่ และคิด VAT 7% บนค่าธรรมเนียม ถ้ารูด 10,000 บาท ค่าธรรมเนียมคือเท่าไร", "Contract: 1.60%, no fixed fee, 7% VAT on the fee. On a 10,000 THB charge, what's the fee?", "合同：费率 1.60%，无固定费，手续费加收 7% VAT。刷 10,000 泰铢手续费是多少？"],
      choices: [
        ["160.00", "160.00", "160.00"],
        ["171.20", "171.20", "171.20"],
        ["167.00", "167.00", "167.00"],
        ["1,600.00", "1,600.00", "1,600.00"],
      ],
      answer: 1,
      explain: ["10,000 × 1.60% = 160 แล้ว × 1.07 = 171.20 ช่องตัวอย่างในฟอร์มคำนวณให้ดูแบบเดียวกัน", "10,000 × 1.60% = 160, × 1.07 = 171.20 — the form's example works it out the same way.", "10,000 × 1.60% = 160，× 1.07 = 171.20，表单示例同样计算。"],
    },
    {
      q: ["ธนาคารแจ้งปรับอัตราบัตรเครดิตจาก 1.60% เป็น 1.50% เริ่ม 1 ม.ค. ควรทำอย่างไร", "The bank lowers the credit-card rate from 1.60% to 1.50% from 1 Jan. What do you do?", "银行通知信用卡费率自 1 月 1 日起由 1.60% 降为 1.50%。应怎么做？"],
      choices: [
        ["ลบอัตราเดิมแล้วเพิ่มใหม่", "Delete the old rate and add a new one", "删除旧费率再新增"],
        ["แก้ตัวเลขในอัตราเดิมเป็น 1.50%", "Edit the old rate to 1.50%", "把旧费率改成 1.50%"],
        ["เพิ่มอัตรา 1.50% มีผล 1 ม.ค. — อัตราเดิมของชุดเดียวกันจะถูกปิดก่อนวันนั้นอัตโนมัติ", "Add a 1.50% rate effective 1 Jan — the old one for the same set ends automatically before that date", "新增 1.50% 费率，生效日 1 月 1 日——同组旧费率会在此前自动结束"],
        ["รอธนาคารแก้ในระบบให้", "Wait for the bank to change it", "等银行在系统中修改"],
      ],
      answer: 2,
      explain: ["เพิ่มอัตราใหม่พร้อมวันที่มีผล ประวัติอัตราเดิมยังอยู่ บิลก่อน 1 ม.ค. ยังคิดอัตราเดิม", "Add the new rate with its date; old history stays and bills before 1 Jan keep the old rate.", "新增带生效日的费率，旧历史保留，1 月 1 日前的单据仍按旧费率。"],
    },
    {
      q: ["จะตั้งอัตราผ่อน 0% 10 เดือน ต้องเลือกอะไรเพิ่มจากบริการทั่วไป", "Setting a rate for 0% 10-month installments — what extra do you choose compared with a normal service?", "设置 0% 分 10 期的费率，与普通服务相比需额外选择什么？"],
      choices: [
        ["ประเภทบัตร Amex เท่านั้น", "Only Amex as card type", "只能选 Amex 卡类型"],
        ["สาขาที่ใช้", "The branch", "门店"],
        ["เลขเครื่อง TID", "The terminal TID", "终端 TID"],
        ["แผนผ่อน (จำนวนเดือน) เช่น 10 เดือน", "The installment plan (months), e.g. 10", "分期方案（月数），如 10 个月"],
      ],
      answer: 3,
      explain: ["บริการผ่อนต้องเลือกจำนวนเดือน เพราะแต่ละแผนมีอัตราต่างกัน", "Installments need the month count since each plan has its own rate.", "分期需选择月数，因为每种方案费率不同。"],
    },
    {
      q: ["พนักงานคนหนึ่งเปิดแท็บอัตรา MDR ได้ แต่ไม่มีปุ่ม “เพิ่มอัตรา” เพราะอะไร", "A staff member can open MDR rates but has no “Add rate” button. Why?", "某员工能打开费率页，但没有「添加费率」按钮，为什么？"],
      choices: [
        ["ทุกคนดูได้ แต่เพิ่ม/สิ้นสุดอัตราได้เฉพาะคนที่มีสิทธิ์ตั้งอัตรา MDR", "Everyone can view; only those with the MDR-rate permission can add or end rates", "人人可看，只有有 MDR 费率权限的人能添加/结束费率"],
        ["อัตราครบทุกบริการแล้ว", "All services already have rates", "所有服务都已有费率"],
        ["ต้องเลือกสาขาก่อน", "A branch must be chosen first", "需先选门店"],
        ["วันนี้เป็นวันหยุดธนาคาร", "It's a bank holiday", "今天银行休息"],
      ],
      answer: 0,
      explain: ["การดูกับการแก้อัตราแยกสิทธิ์กัน", "Viewing and editing rates are separate permissions.", "查看与修改费率是不同权限。"],
    },
    {
      q: ["กล่อง “บริการที่ยังไม่มีอัตรา” แสดง “KBANK · ผ่อน 6 เดือน” วิธีที่เร็วและพลาดน้อยที่สุดคืออะไร", "The “services without a rate” box lists “KBANK · installment 6 months”. Quickest, least error-prone fix?", "「未设费率的服务」列出「KBANK · 分期 6 个月」，最快且最不易出错的做法？"],
      choices: [
        ["พิมพ์ทุกช่องเองจากศูนย์", "Type every field from scratch", "从头手动填写所有字段"],
        ["กดรายการนั้นในกล่อง ฟอร์มจะเติมธนาคาร/บริการ/แผนให้ แล้วกรอกอัตราตามสัญญา", "Click that item — the form pre-fills bank/service/plan — then enter the contract rate", "点击该项，表单会预填银行/服务/方案，再按合同填费率"],
        ["ลบเครื่อง EDC ที่มีบริการนั้น", "Delete terminals with that service", "删除有该服务的终端"],
        ["ปิดบริการผ่อนในเครื่อง", "Turn off installments on the terminal", "关闭终端的分期服务"],
      ],
      answer: 1,
      explain: ["รายการในกล่องนี้มาจากเครื่องที่ใช้งานจริง กดแล้วได้ฟอร์มที่กรอกชุดข้อมูลให้ถูกแล้ว", "The box comes from live terminals; clicking gives a form with the right set already filled.", "此框来自使用中的终端，点击即得已预填正确组合的表单。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งอัตรา MDR ใหม่ตามสัญญาธนาคาร", "Order the steps to set a new MDR rate from the bank contract", "排列按银行合同设置新 MDR 费率的步骤"],
      items: [
        ["เปิดแท็บ “อัตรา MDR”", "Open the “MDR rates” tab", "打开「手续费率」标签"],
        ["กด “เพิ่มอัตรา” หรือกดบริการที่ยังไม่มีอัตรา", "Click “Add rate” or a service without a rate", "点「添加费率」或未设费率的服务"],
        ["เลือกธนาคาร บริการ ประเภทบัตร", "Choose bank, service, card type", "选择银行、服务、卡类型"],
        ["กรอกอัตรา % ค่าคงที่ วันที่มีผล และติ๊ก VAT ถ้ามี", "Enter rate %, fixed fee, effective date and tick VAT if applicable", "填写费率%、固定费、生效日期，如有 VAT 请勾选"],
        ["ตรวจช่องตัวอย่างแล้วกด “บันทึก”", "Check the example, then click “Save”", "核对示例后点「保存」"],
      ],
      explain: ["ช่องตัวอย่าง 10,000 บาทช่วยเช็กก่อนบันทึกว่ากรอกถูก", "The 10,000 THB example lets you sanity-check before saving.", "10,000 泰铢示例可在保存前帮助核对。"],
    },
  ],

  "ops-edc-txns": [
    {
      q: ["กำลังรูดบัตร 25,900 บาท เน็ตหลุดกลางทาง ไม่แน่ใจว่าตัดเงินลูกค้าแล้วหรือยัง ควรทำอย่างไร", "Mid-charge of 25,900 THB the network drops; you're unsure whether the card was charged. What do you do?", "刷卡 25,900 泰铢时网络中断，不确定是否已扣款。应怎么做？"],
      choices: [
        ["รูดใหม่ทันทีอีกรอบ", "Swipe again immediately", "立即再刷一次"],
        ["ลบรายการ “รอผล” ทิ้ง", "Delete the pending record", "删除「待处理」记录"],
        ["ดูสลิป/เครื่อง EDC แล้วกด “บันทึกผล” ของรายการที่รอผลอยู่ตามความจริง ไม่สร้างรายการใหม่", "Check the slip/terminal and “Record” the pending item's real result — don't create a new one", "查看小票/终端，按实际情况对待处理交易点「记录」，不要新建"],
        ["ขอเงินสดจากลูกค้าเพิ่ม", "Ask the customer for cash too", "向客户再收现金"],
      ],
      answer: 2,
      explain: ["รายการรอผลยังอยู่ให้ตามต่อ และ op_key กันการเรียกเก็บซ้ำ ห้ามรูดซ้ำโดยยังไม่รู้ผลรอบแรก", "The pending record stays to follow up and op_key prevents double charging — never re-swipe without knowing the first result.", "待处理记录仍在可跟进，op_key 防止重复收款——在不知首次结果前不要重刷。"],
    },
    {
      q: ["กดสร้างรายการซ้ำด้วยรหัสรายการเดิม ระบบขึ้น “รายการซ้ำ (กันเก็บซ้ำ)” หมายความว่าอะไร", "Re-submitting with the same op_key shows “Duplicate blocked”. Meaning?", "用同一 op_key 重复提交，显示「已防重复」，代表什么？"],
      choices: [
        ["ระบบไม่สร้างรายการใหม่ ใช้รายการเดิมต่อ", "Nothing new is created; the original record is used", "不会新建，沿用原记录"],
        ["ลูกค้าถูกตัดเงินสองครั้ง", "The customer was charged twice", "客户被扣两次"],
        ["เครื่อง EDC เสีย", "The terminal is broken", "终端故障"],
        ["ต้องเปลี่ยนเครื่อง", "You must switch terminals", "需更换终端"],
      ],
      answer: 0,
      explain: ["op_key ทำให้กดซ้ำได้อย่างปลอดภัย ไม่เกิดรายการคู่", "op_key makes re-submits safe — no duplicate records.", "op_key 使重复提交安全，不会产生重复记录。"],
    },
    {
      q: ["ในฟอร์มเริ่มรายการชำระ ไม่เห็นเครื่อง EDC เครื่องใหม่ในรายการให้เลือก สาเหตุที่น่าจะเป็นคืออะไร", "In the new-charge form a newly added terminal isn't in the list. Likely cause?", "新收款表单中看不到新增的终端，可能原因？"],
      choices: [
        ["ต้องรีสตาร์ทเครื่อง POS", "Restart the POS", "需重启 POS"],
        ["เครื่องยังไม่ได้ยืนยัน หรือสถานะไม่ใช่ “ใช้งาน” — ฟอร์มแสดงเฉพาะเครื่องที่ใช้งานและยืนยันแล้ว", "It isn't verified or isn't “installed” — the form lists only installed, verified terminals", "尚未确认或状态不是「使用中」——表单只显示使用中且已确认的终端"],
        ["ยังไม่มีอัตรา MDR", "It has no MDR rate yet", "尚未设 MDR 费率"],
        ["เงินในเครื่องไม่พอ", "Not enough money in the terminal", "终端内余额不足"],
      ],
      answer: 1,
      explain: ["กันการเรียกเก็บผ่านเครื่องที่ยังไม่ผ่านการตรวจ", "It prevents charging through unchecked devices.", "防止通过未核验的设备收款。"],
    },
    {
      q: ["ลูกค้ารูดแล้วอนุมัติ แต่เปลี่ยนใจก่อนปิดยอดเครื่อง แคชเชียร์ void ที่เครื่อง EDC แล้ว ในระบบต้องทำอะไรต่อ", "A charge was approved, then the customer changed their mind; the cashier voided it on the terminal before settlement. What next in the system?", "交易已批准，客户在结算前反悔，收银员已在终端作废。系统里接下来做什么？"],
      choices: [
        ["ไม่ต้องทำอะไร", "Nothing", "不用做任何事"],
        ["บันทึกผลเป็น “ปฏิเสธ”", "Record it as “Declined”", "记录为「拒绝」"],
        ["สร้างรายการติดลบ", "Create a negative transaction", "创建负数交易"],
        ["กด “ยกเลิก” ท้ายแถวรายการนั้น ให้เป็น “ยกเลิก” และไม่นับใน “ควรได้”", "Click “Void” on that row so it becomes “Voided” and leaves “Expected”", "点该行末「作废」，使其变为「已作废」并不计入应收"],
      ],
      answer: 3,
      explain: ["ถ้าไม่ void ในระบบ ยอดนั้นจะค้างใน “ควรได้” และกระทบยอดไม่ตรง", "Without voiding here, it stays in “Expected” and reconciliation won't match.", "若不在系统作废，该金额会留在应收中导致对账不符。"],
    },
    {
      q: ["บันทึกผลรายการที่อนุมัติ ควรกรอกอะไรให้ตรงสลิปที่สุด เพราะใช้จับคู่กับธนาคาร", "When recording an approved result, what must exactly match the slip because it's used to match the bank?", "记录批准结果时，哪一项必须与小票完全一致，因为用于与银行匹配？"],
      choices: [
        ["ชื่อลูกค้า", "Customer name", "客户姓名"],
        ["รหัสอนุมัติ", "The approval code", "批准码"],
        ["หมายเหตุ", "The note", "备注"],
        ["เวลาที่บันทึก", "The time recorded", "记录时间"],
      ],
      answer: 1,
      explain: ["การกระทบยอดจับคู่ด้วยรหัสอนุมัติ + ยอด พิมพ์ผิดตัวเดียวจะไปค้างในกล่องจับคู่ไม่ได้", "Reconciliation matches on approval code + amount; one typo leaves it unmatched.", "对账按批准码 + 金额匹配，错一个字符就无法匹配。"],
    },
    {
      q: ["ก่อนปิดยอดวัน ช่อง “รอผล / ต้องกู้คืน” ควรเป็นเท่าไร", "Before the daily close, what should “Pending / recover” be?", "日结前「待处理」应为多少？"],
      choices: [
        ["0", "0", "0"],
        ["เท่ากับจำนวนเครื่อง", "Equal to the number of terminals", "等于终端数量"],
        ["ไม่สำคัญ", "Doesn't matter", "无所谓"],
        ["เท่ากับรายการที่ปฏิเสธ", "Equal to declined items", "等于拒绝的数量"],
      ],
      answer: 0,
      explain: ["รายการรอผลไม่ถูกนับใน “ควรได้” ต้องบันทึกผลให้หมดก่อนกระทบยอด", "Pending items aren't in “Expected”, so record them all before reconciling.", "待处理交易不计入应收，对账前须全部记录结果。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนรับชำระบัตรผ่านเครื่อง EDC ให้ถูกวิธี", "Order the steps for a card payment through an EDC terminal", "排列通过 EDC 终端刷卡收款的正确步骤"],
      items: [
        ["กด “เริ่มรายการชำระ”", "Click “New charge”", "点「新收款」"],
        ["เลือกเครื่อง วิธีชำระ และใส่จำนวนเงิน", "Pick terminal, method and amount", "选择终端、方式并填金额"],
        ["กด “สร้าง (รอผล)”", "Click “Create · pending”", "点「创建」（待处理）"],
        ["รูดบัตรที่เครื่อง EDC", "Charge the card on the terminal", "在终端刷卡"],
        ["กด “บันทึกผล” ใส่รหัสอนุมัติและ Ref จากสลิป", "Click “Record” and enter the approval code and ref from the slip", "点「记录」填写小票批准码和参考号"],
      ],
      explain: ["สร้างรายการรอผลก่อนเรียกเก็บ ถ้าเกิดปัญหากลางทางจะยังมีรายการให้ตาม", "Create the pending record before charging so there's something to follow up if it fails midway.", "收款前先建待处理记录，中途出问题也有记录可跟进。"],
    },
  ],

  "ops-edc-recon": [
    {
      q: ["สาขาสยาม วันที่ 5 “ควรได้” 48,500 แต่ “เงินเข้าจริง” 46,500 ป้าย “ไม่ตรง” ขั้นแรกที่ควรทำคืออะไร", "Siam branch, day 5: expected 48,500, actual 46,500, tagged “Diff”. First step?", "Siam 门店 5 日：应收 48,500，实收 46,500，标记「不符」。第一步做什么？"],
      choices: [
        ["กดแถวนั้น ดูแยกตามเครื่องและกะว่าส่วนต่าง 2,000 อยู่ที่ไหน แล้วดูรายการที่ยังขึ้น “รอ”", "Click the row, check by terminal and shift where the 2,000 gap sits, then look at items still marked “wait”", "点击该行，按终端和班次查看 2,000 差额在哪，再看仍显示「待」的交易"],
        ["หักเงินเดือนแคชเชียร์ 2,000", "Deduct 2,000 from the cashier's pay", "扣收银员 2,000 工资"],
        ["ลบ statement แล้วอัปโหลดใหม่", "Clear the statement and re-upload", "清除对账单重新上传"],
        ["แก้ยอด “ควรได้” ให้เท่าเงินเข้า", "Edit expected to equal actual", "把应收改成与实收一致"],
      ],
      answer: 0,
      explain: ["รายละเอียดแยกเครื่อง/กะ/รายการช่วยชี้ว่าเงินขาดตรงไหน ก่อนสรุปว่าใครผิด", "The terminal/shift/transaction breakdown pinpoints the gap before blaming anyone.", "按终端/班次/交易的明细可在追责前找出差额位置。"],
    },
    {
      q: ["อัปโหลด statement ของ KBANK แต่ลืมเลือก “ธนาคารของไฟล์” ความเสี่ยงคืออะไร", "You uploaded a KBANK statement but forgot to pick the file's bank. What's the risk?", "上传了 KBANK 对账单但忘了选文件所属银行，风险是什么？"],
      choices: [
        ["ไฟล์อัปโหลดไม่ได้", "The upload fails", "无法上传"],
        ["ยอดทุกแถวเป็น 0", "Every amount becomes 0", "所有金额变为 0"],
        ["รหัสอนุมัติที่บังเอิญซ้ำกับธนาคารอื่นอาจจับคู่ผิดธนาคาร", "Approval codes that happen to repeat at another bank may match the wrong bank", "与其他银行偶然重复的批准码可能误配到错误银行"],
        ["รายการ POS ถูกลบ", "POS transactions get deleted", "POS 交易被删除"],
      ],
      answer: 2,
      explain: ["เมื่อระบุธนาคาร ระบบจับคู่เฉพาะรายการของธนาคารเดียวกัน และจะเตือนถ้าไม่ได้เลือก", "With the bank set, matching is limited to that bank; the import warns if it's missing.", "指定银行后只与同一银行交易匹配；未选择时导入会提示。"],
    },
    {
      q: ["แถวของเมื่อวานขึ้น “รอ” ทั้งที่อัปโหลด statement ของเมื่อวานแล้ว น่าจะเป็นเพราะอะไรมากที่สุด", "Yesterday's row shows “Wait” even though yesterday's statement is uploaded. Most likely reason?", "已上传昨天的对账单，昨天的行仍显示「待」，最可能的原因？"],
      choices: [
        ["ระบบเสีย", "The system is broken", "系统故障"],
        ["ยังไม่พบเงินของวันนั้นในไฟล์ — เงินบัตรมักเข้าวันทำการถัดไป ให้รอ statement ถัดไปก่อน", "None of that day's money is in the file yet — card money usually lands next business day; wait for the next statement", "文件中尚无当天款项——刷卡款通常下个工作日入账，先等下一份对账单"],
        ["แคชเชียร์โกงเงิน", "The cashier stole money", "收银员贪污"],
        ["ต้องเปิดงวดใหม่", "The period must be reopened", "需重新开启期间"],
      ],
      answer: 1,
      explain: ["“รอ” = มี statement แล้วแต่ยังไม่พบเงินของวันนั้น ถ้าค้างหลายวันจึงค่อยตรวจรหัสอนุมัติ", "“Wait” = statement loaded but none of that day's money found; only if it lingers do you check approval codes.", "「待」= 已有对账单但未见当天款项；持续多天时再核对批准码。"],
    },
    {
      q: ["กล่อง “ในธนาคาร แต่ไม่พบใน POS” มีรายการ 1,990 บาท สาเหตุที่พบบ่อยที่สุดคืออะไร", "“In bank, not in POS” lists 1,990 THB. Most common cause?", "「银行有·POS无」列出 1,990 泰铢，最常见原因？"],
      choices: [
        ["ธนาคารโอนเงินผิด", "The bank paid wrongly", "银行转错账"],
        ["ลูกค้าจ่ายเกิน", "The customer overpaid", "客户多付"],
        ["รายการยังรอผล/ไม่ได้บันทึกผล หรือกรอกรหัสอนุมัติผิด จึงไม่มีรายการอนุมัติที่รหัสตรง", "The charge is still pending/unrecorded or its approval code was mistyped, so no approved record has that code", "交易仍待处理/未记录结果，或批准码填错，因此没有批准码相符的已批交易"],
        ["เครื่อง EDC ถูกขโมย", "A terminal was stolen", "终端被盗"],
      ],
      answer: 2,
      explain: ["จับคู่ได้เฉพาะรายการที่ “อนุมัติ” และรหัสตรง ให้หาสลิปแล้วตรวจการบันทึกผล", "Only “approved” records with the same code can match — find the slip and check its recorded result.", "只有「已批准」且批准码相同的交易能匹配——找到小票并核对记录结果。"],
    },
    {
      q: ["รหัสอนุมัติตรงกับธนาคาร แต่ยอดในระบบ 5,000 ส่วนธนาคาร 4,900 ระบบแสดงอย่างไร", "Approval code matches, but our record is 5,000 and the bank shows 4,900. How does the system show it?", "批准码一致，但系统 5,000，银行 4,900。系统如何显示？"],
      choices: [
        ["จับคู่ให้ แต่แถวของวันนั้นขึ้น “ไม่ตรง” พร้อมส่วนต่าง +100", "It matches them, but that day's row shows “Diff” with +100", "会匹配，但当天行显示「不符」及差额 +100"],
        ["ไม่จับคู่เลย", "No match at all", "完全不匹配"],
        ["ขึ้น “ตรง” เพราะรหัสเหมือนกัน", "“Matched”, since codes are equal", "因批准码相同显示「匹配」"],
        ["ลบรายการธนาคารทิ้ง", "It deletes the bank row", "删除银行记录"],
      ],
      answer: 0,
      explain: ["ระบบเลือกรายการที่ยอดใกล้กันก่อน ถ้าไม่มีจะจับคู่ด้วยรหัสอย่างเดียว ส่วนต่าง ≥ 1 บาทจะขึ้น “ไม่ตรง”", "It prefers a close amount, otherwise matches on code alone; a gap of 1 THB or more shows “Diff”.", "优先匹配金额相近的交易，否则仅按批准码匹配；差额 ≥ 1 泰铢显示「不符」。"],
    },
    {
      q: ["หัวหน้าต้องการลบ statement ที่อัปโหลดผิดไฟล์ไป 1 ไฟล์ จึงกด “ล้าง” ผลคืออะไร", "A lead wants to remove one wrongly uploaded statement and clicks “Clear”. Result?", "主管想删除一个上传错误的对账单，点了「清」，结果是？"],
      choices: [
        ["ลบเฉพาะไฟล์ล่าสุด", "Only the latest file is removed", "只删除最新文件"],
        ["ไม่มีอะไรเกิดขึ้น", "Nothing happens", "什么也不会发生"],
        ["ลบรายการชำระ EDC ทั้งหมด", "All EDC transactions are deleted", "删除全部 EDC 交易"],
        ["ลบ statement ที่นำเข้าทั้งหมดทุกไฟล์ ต้องอัปโหลดไฟล์ที่ถูกใหม่ทั้งหมด", "Every imported statement is removed — all correct files must be uploaded again", "删除全部已导入对账单——所有正确文件都需重新上传"],
      ],
      answer: 3,
      explain: ["“ล้าง” ลบ statement ทั้งหมด (ระบบถามยืนยันก่อน) ใช้ด้วยความระวัง", "“Clear” removes all statements (after a confirm prompt) — use it carefully.", "「清」会删除全部对账单（会先确认），请谨慎使用。"],
    },
    {
      q: ["สาขามีรายการ “รอผล” 2 รายการที่ยังไม่บันทึกผล ผลต่อการกระทบยอดคืออะไร", "A branch has 2 “pending” charges not yet recorded. Effect on reconciliation?", "门店有 2 笔「待处理」未记录结果，对对账有何影响？"],
      choices: [
        ["ไม่มีผล", "None", "没有影响"],
        ["“ควรได้” จะต่ำกว่าความจริง เพราะนับเฉพาะรายการอนุมัติ และเงินที่เข้าจะไปค้างในกล่อง “ในธนาคาร แต่ไม่พบใน POS”", "“Expected” comes out too low since only approved count, and their deposits sit in “In bank, not in POS”", "「应收」偏低（只计已批准），其入账会留在「银行有·POS无」"],
        ["ระบบนับเป็นอนุมัติให้เอง", "They're counted as approved automatically", "系统自动视为已批准"],
        ["ยอดจะถูกนับสองครั้ง", "They're counted twice", "会被重复计算"],
      ],
      answer: 1,
      explain: ["ต้องบันทึกผลรายการรอผลให้หมดก่อนกระทบยอด ตัวเลขจึงเทียบกันได้", "Record every pending charge before reconciling so the numbers compare.", "对账前须记录所有待处理交易，数字才能对比。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนกระทบยอด EDC ประจำวัน", "Order the daily EDC reconciliation steps", "排列每日 EDC 对账步骤"],
      items: [
        ["ปิดรายการ “รอผล” ในแท็บรายการชำระให้เป็น 0", "Bring “Pending” to 0 on the Transactions tab", "在交易标签把「待处理」清零"],
        ["ไปแท็บ “สรุปรายวัน” และเลือกธนาคารของไฟล์", "Go to “Daily close” and pick the file's bank", "进入「日结」并选文件所属银行"],
        ["อัปโหลด CSV ของ statement", "Upload the statement CSV", "上传对账单 CSV"],
        ["กดแถว “ไม่ตรง” ดูแยกเครื่อง/กะ", "Click “Diff” rows and check by terminal/shift", "点「不符」行按终端/班次查看"],
        ["ตามรายการในกล่องจับคู่ไม่ได้ แล้วส่งออกเก็บไว้", "Chase the unmatched lists, then export a copy", "追查未匹配列表后导出留存"],
      ],
      explain: ["ข้อมูลฝั่งเราต้องครบก่อน แล้วจึงนำเข้าฝั่งธนาคารมาเทียบ", "Our side must be complete before bringing in the bank's side to compare.", "先确保我方数据完整，再导入银行数据对比。"],
    },
  ],

  // ───────────── เช็กลิสต์สิ้นเดือน ─────────────
  "ops-month-end": [
    {
      q: ["วันที่ 1 ธ.ค. จะเริ่มงานสิ้นเดือนของ พ.ย. ควรเริ่มจากอะไรก่อน", "On 1 Dec you start November's month end. What first?", "12 月 1 日开始 11 月月末工作，先做什么？"],
      choices: [
        ["กดปิดงวดทันที", "Close the period immediately", "立即结账"],
        ["ส่ง Excel ให้บัญชี", "Send Excel to accounting", "把 Excel 发给财务"],
        ["เปิดหน้าปิดงวด ดูรายการค้างของ พ.ย. ว่ามีอะไรบ้าง", "Open the period page and see what's open for November", "打开结账页查看 11 月有哪些待办项"],
        ["ล้าง statement เก่า", "Clear old statements", "清除旧对账单"],
      ],
      answer: 2,
      explain: ["รู้ก่อนว่ามีอะไรค้าง จะได้ไปเคลียร์ถูกหน้า แล้วค่อยกลับมาปิด", "Knowing what's open tells you which pages to clear before coming back to close.", "先了解待办项，才知道去哪些页面处理，再回来结账。"],
    },
    {
      q: ["รายการค้างข้อไหนที่จัดการได้ที่หน้า “บิลรอปิด”", "Which open item do you handle on the “Pending bills” page?", "哪一项待办在「待结单据」页处理？"],
      choices: [
        ["กะที่ยังไม่ปิด", "Open shifts", "未关闭班次"],
        ["บิลค้างส่งที่ยังไม่ลงบัญชี", "Deferred bills not yet posted", "未入账的待发货单据"],
        ["รอบนับสต๊อกที่ยังไม่ปิด", "Open stock counts", "未关闭的盘点"],
        ["อัตรา MDR ที่ขาด", "Missing MDR rates", "缺少的 MDR 费率"],
      ],
      answer: 1,
      explain: ["บิลขายก่อน-ปิดทีหลังต้องปิดบิลให้ลงบัญชี ที่หน้า “บิลรอปิด”", "Sell-now-complete-later bills are posted on “Pending bills”.", "先售后补单据在「待结单据」页结单入账。"],
    },
    {
      q: ["ทำไมต้องปิดบิลรอปิดของ พ.ย. ให้เสร็จก่อนปิดงวด พ.ย.", "Why must November's pending bills be closed before closing November?", "为什么 11 月的待结单据必须在 11 月结账前处理？"],
      choices: [
        ["เพราะบิลลงตามวันขายจริงใน พ.ย. ถ้างวดปิดไปแล้วจะปิดบิลนั้นไม่ได้ และระบบไม่ยอมให้ปิดงวดขณะยังค้าง", "Bills post on their real sale date in November; once closed they can't post — and the period won't close while they're open", "单据按 11 月实际销售日入账，结账后无法入账，且有未结单据时系统不允许结账"],
        ["เพราะลูกค้าจะได้แต้มเพิ่ม", "So customers get extra points", "为了让客户多得积分"],
        ["เพราะจะลดค่าธรรมเนียม EDC", "To reduce EDC fees", "为了降低 EDC 手续费"],
        ["ไม่จำเป็น ปิดงวดได้เลย", "It's not needed", "不需要"],
      ],
      answer: 0,
      explain: ["บิลค้างเป็นหนึ่งใน 4 ข้อที่ต้องเป็น 0 และวันที่ในเดือนที่ปิดแล้วจะบันทึกไม่ได้", "Pending bills are one of the 4 must-be-zero checks, and dates in a closed month can't be saved.", "待结单据是 4 项须为 0 的检查之一，且已结账月份的日期不能录入。"],
    },
    {
      q: ["ยอด “บัตรเครดิต” ในรับชำระตามช่องทางของหน้าปิดงวด ควรสอดคล้องกับอะไร", "On the period page, card totals under payments by method should agree with what?", "结账页按方式收款中的刷卡合计应与什么一致？"],
      choices: [
        ["สมการสต๊อก", "The stock equation", "库存等式"],
        ["จำนวนใบโอน", "The number of transfers", "调拨单数量"],
        ["ยอดส่วนลดท้ายบิล", "Bill discounts", "整单折扣"],
        ["ยอด EDC ที่กระทบกับ statement ธนาคารแล้ว", "The EDC totals reconciled with the bank statement", "已与银行对账单核对的 EDC 合计"],
      ],
      answer: 3,
      explain: ["กระทบยอด EDC ก่อน แล้วยอดบัตรในงวดจะเชื่อถือได้", "Reconcile EDC first, then card totals in the period can be trusted.", "先完成 EDC 对账，结账中的刷卡合计才可信。"],
    },
    {
      q: ["แถว EDC ของวันที่ 30 พ.ย. ยังขึ้น “รอ” ในวันที่ 1 ธ.ค. ควรทำอย่างไร", "On 1 Dec the EDC row for 30 Nov still shows “Wait”. What do you do?", "12 月 1 日，11 月 30 日的 EDC 行仍显示「待」，怎么做？"],
      choices: [
        ["ถือว่าเงินหาย แจ้งความ", "Treat it as lost money and report it", "视为丢钱并报案"],
        ["รอ statement ของวันทำการถัดไป เพราะเงินบัตรวันสุดท้ายมักเข้าวันถัดไป", "Wait for the next business day's statement — last-day card money usually lands then", "等下个工作日的对账单——月末最后一天的刷卡款通常那时入账"],
        ["ลบรายการของวันที่ 30", "Delete the 30th's transactions", "删除 30 日的交易"],
        ["ปิดงวดแล้วลืมไป", "Close the period and forget it", "结账后不再理会"],
      ],
      answer: 1,
      explain: ["“รอ” วันเดียวเป็นเรื่องปกติ ถ้าค้างหลายวันจึงตามรหัสอนุมัติ", "One day of “Wait” is normal; chase approval codes only if it lingers.", "「待」一天属正常，持续多天再追查批准码。"],
    },
    {
      q: ["ดูแล 4 สาขา ปิดงวดสาขาแรกเสร็จแล้ว งานสิ้นเดือนเสร็จหรือยัง", "You manage 4 branches and closed the first one. Is month end done?", "负责 4 家门店，已结完第一家，月末工作完成了吗？"],
      choices: [
        ["เสร็จแล้ว ระบบปิดให้ทุกสาขา", "Yes, it closes all branches", "完成，系统会关闭所有门店"],
        ["เสร็จ ถ้าดาวน์โหลด Excel แล้ว", "Yes, if Excel was downloaded", "下载了 Excel 就算完成"],
        ["ยัง ปิดงวดทำทีละสาขา ต้องทำให้ครบทั้ง 4 สาขา", "No — periods close one branch at a time; do all 4", "没有——按门店逐一结账，需完成全部 4 家"],
        ["ยัง ต้องรอบัญชีกดให้", "No, accounting must click it", "没有，需财务点击"],
      ],
      answer: 2,
      explain: ["งวดแยกตามสาขา แต่ละสาขามีรายการค้างและ version ของตัวเอง", "Periods are per branch, each with its own open items and versions.", "期间按门店区分，各自有待办项和 version。"],
    },
    {
      type: "order",
      q: ["เรียงเช็กลิสต์สิ้นเดือนให้ถูกลำดับ", "Put the month-end checklist in order", "排列月末清单的正确顺序"],
      items: [
        ["ดูรายการค้างของเดือนในหน้าปิดงวด", "See the month's open items on the period page", "在结账页查看当月待办项"],
        ["ปิดบิลรอปิดและเคลียร์ของค้างอื่น", "Close pending bills and clear other open items", "结清待结单据并处理其他待办"],
        ["กระทบยอด EDC กับ statement ธนาคาร", "Reconcile EDC with the bank statement", "EDC 与银行对账单对账"],
        ["เทียบรับชำระตามช่องทางและสมการสต๊อก", "Compare payments by method and the stock equation", "对比按方式收款与库存等式"],
        ["ดาวน์โหลด Excel แล้วปิดงวดทีละสาขา", "Download Excel, then close each branch", "下载 Excel 后逐家门店结账"],
      ],
      explain: ["เคลียร์ → กระทบยอด → ตรวจตัวเลข → เก็บไฟล์และปิด", "Clear → reconcile → check figures → save the file and close.", "清理 → 对账 → 核对数字 → 存档并结账。"],
    },
  ],

  // ───────────── บิลรอปิด ─────────────
  "ops-deferred": [
    {
      q: ["หน้าร้านขายเครื่องไปก่อนเพราะสินค้ายังไม่เปิดขายในระบบ ลูกค้าจ่ายครบแล้ว วันนี้ได้ SN มาแล้ว ต้องทำอะไรในหน้าบิลรอปิด", "The store sold a unit before the product was active; the customer paid in full. Today you have the SN. What do you do on Pending bills?", "门店在商品未启用时先售出，客户已全额付款，今天拿到了 SN。在待结单据页做什么？"],
      choices: [
        ["สร้างบิลขายใหม่และเก็บเงินลูกค้าอีกครั้ง", "Create a new sale and charge the customer again", "新建销售单再向客户收一次款"],
        ["เปิดรายการ เติม SN ติ๊กยืนยันส่งมอบ แล้วกด “ตรวจและปิดบิล”", "Open the item, enter the SN, tick delivery, then “Verify & close bill”", "打开项目，填 SN，勾选已交付，再点「核对并结单」"],
        ["ยกเลิกรายการ", "Cancel the item", "取消项目"],
        ["รอให้ระบบปิดเองสิ้นเดือน", "Wait for it to close itself at month end", "等月末自动结单"],
      ],
      answer: 1,
      explain: ["ระบบเก็บเงินที่รับไว้แล้ว ปิดบิลโดยไม่เรียกเก็บใหม่ ห้ามรับเงินซ้ำ", "Money already taken is kept; closing doesn't charge again — never collect twice.", "已收款项已保存，结单不会再收款——切勿重复收款。"],
    },
    {
      q: ["ปุ่ม “ตรวจและปิดบิล” กดไม่ได้ ทั้งที่เติม SN ครบแล้ว สาเหตุที่น่าจะเป็นคืออะไร", "“Verify & close bill” is disabled even though all SNs are in. Likely cause?", "已填齐 SN，但「核对并结单」仍无法点击，可能原因？"],
      choices: [
        ["ยังไม่ได้ติ๊กยืนยันส่งมอบ หรือรับเงินยังไม่เท่ายอดขาย", "Delivery isn't ticked, or payment doesn't equal the sale total yet", "未勾选已交付，或收款尚未等于销售额"],
        ["ยังไม่ได้ส่งต่องาน", "The task wasn't handed off", "任务未转交"],
        ["ยังไม่ได้ปักหมุด", "It isn't pinned", "未置顶"],
        ["ต้องรอ 24 ชั่วโมง", "You must wait 24 hours", "需等 24 小时"],
      ],
      answer: 0,
      explain: ["ปุ่มเปิดเมื่อส่งมอบแล้วและรับเงินเท่ายอดขายพอดี", "It enables only when delivered and paid equals the sale total.", "只有已交付且收款等于销售额时才可点击。"],
    },
    {
      q: ["ลูกค้ามัดจำไว้ 5,000 จากยอด 32,900 วันนี้มารับของและจ่ายส่วนที่เหลือ ทำอย่างไร", "A customer left a 5,000 deposit on 32,900 and today collects the item and pays the rest. What do you do?", "客户在 32,900 中付了 5,000 定金，今天来取货并付余款。怎么做？"],
      choices: [
        ["สร้างบิลใหม่ 27,900", "Create a new 27,900 bill", "新建 27,900 的单据"],
        ["คืนเงินมัดจำแล้วขายใหม่เต็มจำนวน", "Refund the deposit and sell again in full", "退定金再按全额重新销售"],
        ["บันทึกเป็นเงินเข้าลิ้นชัก", "Log it as drawer cash in", "记为钱箱存入"],
        ["กด “รับชำระเพิ่ม” ในรายการนั้น 27,900 แล้วยืนยันส่งมอบและปิดบิล", "Click “Take more payment” on that item for 27,900, then confirm delivery and close", "在该项目点「追加收款」27,900，再确认交付并结单"],
      ],
      answer: 3,
      explain: ["เงินทุกก้อนเก็บไว้กับรายการเดียว พอครบยอดจะขึ้น “รับชำระครบแล้ว”", "All payments stay on the same item; once complete it shows “Fully paid”.", "所有款项都保存在同一项目，收齐后显示「已全额收款」。"],
    },
    {
      q: ["ลูกค้าเปลี่ยนใจไม่เอาแล้ว แต่จ่ายมัดจำไปแล้ว ปุ่มยกเลิกในรายการนี้ใช้ได้ไหม", "The customer changes their mind but already paid a deposit. Can you use Cancel on this item?", "客户反悔但已付定金。此项目能用取消吗？"],
      choices: [
        ["ได้ ระบบคืนเงินให้อัตโนมัติ", "Yes, it refunds automatically", "可以，系统自动退款"],
        ["ไม่ได้ ยกเลิกได้เฉพาะเมื่อยังไม่รับเงินและยังไม่ส่งของ และต้องใส่เหตุผล", "No — cancel works only when nothing is paid or delivered, with a reason", "不能——只有未收款且未发货时才能取消，并需填写原因"],
        ["ได้ ถ้าเป็นหัวหน้า", "Yes, if you're a lead", "主管可以"],
        ["ได้ ภายใน 24 ชั่วโมง", "Yes, within 24 hours", "24 小时内可以"],
      ],
      answer: 1,
      explain: ["รายการที่มีเงินหรือของออกไปแล้ว ต้องจัดการเรื่องเงิน/ของให้เรียบร้อยก่อน ไม่ใช้ปุ่มยกเลิก", "Once money or goods have moved, settle those first — the cancel button isn't for that.", "一旦已有收款或发货，需先处理款项/货物，不能直接取消。"],
    },
    {
      q: ["บิลรอปิดที่ขายวันที่ 29 พ.ย. ถูกปิดบิลวันที่ 3 ธ.ค. ยอดขายจะไปลงวันไหน", "A pending bill sold on 29 Nov is closed on 3 Dec. Which date do the sales land on?", "11 月 29 日售出的待结单据在 12 月 3 日结单，销售计入哪天？"],
      choices: [
        ["3 ธ.ค. วันที่กดปิด", "3 Dec, the close date", "12 月 3 日（结单日）"],
        ["วันที่บันทึกรายการครั้งแรก", "The date first recorded", "首次录入日期"],
        ["29 พ.ย. วันขายจริง", "29 Nov, the actual sale date", "11 月 29 日（实际销售日）"],
        ["สิ้นเดือน ธ.ค.", "End of December", "12 月末"],
      ],
      answer: 2,
      explain: ["ระบบเก็บวันขายจริงแยกจากวันบันทึกและวันปิดบิล และลงยอดตามวันขายจริง", "The actual sale date is stored separately and sales post on it.", "实际销售日与录入日、结单日分开保存，销售按实际销售日计入。"],
    },
    {
      q: ["ช่อง “ค้างเกิน 24 ชั่วโมง” มีตัวเลข 4 ควรทำอย่างไร", "“Over 24 hours” shows 4. What should you do?", "「超过 24 小时」显示 4，应怎么做？"],
      choices: [
        ["ไล่ปิดหรือส่งต่องานให้คนตาม เพราะบิลค้างทำให้ปิดงวดเดือนนั้นไม่ได้", "Close them or hand them off — pending bills block that month's close", "逐一结单或转交跟进人——待结单据会阻止该月结账"],
        ["ไม่ต้องทำอะไร", "Nothing", "什么都不做"],
        ["ลบรายการทั้งหมด", "Delete them all", "全部删除"],
        ["เปลี่ยนวันขายจริงเป็นวันนี้", "Change the sale date to today", "把实际销售日改为今天"],
      ],
      answer: 0,
      explain: ["ใช้ปุ่ม “ส่งต่อ” มอบงานให้คนตามต่อ และเคลียร์ก่อนสิ้นเดือน", "Use “Hand off” to assign follow-up and clear them before month end.", "用「转交」指派跟进人，并在月末前处理完。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนปิดบิลรอปิด", "Order the steps to close a pending bill", "排列结清待结单据的步骤"],
      items: [
        ["เลือกสาขาแล้วเปิดการ์ดรายการ", "Choose the branch and open the item card", "选门店并打开项目卡片"],
        ["เติม SN ที่ส่งมอบจริงแล้วกดบันทึกข้อมูล", "Enter the delivered SNs and save", "填写实际交付 SN 并保存"],
        ["รับชำระส่วนที่ขาด (ถ้ามี)", "Collect any balance", "收取余款（如有）"],
        ["ติ๊กยืนยันว่าส่งมอบสินค้าแล้ว", "Tick that the goods were delivered", "勾选已交付商品"],
        ["กด “ตรวจและปิดบิล”", "Click “Verify & close bill”", "点「核对并结单」"],
      ],
      explain: ["ข้อมูลและเงินต้องครบก่อน ปุ่มปิดบิลจึงกดได้ และระบบตรวจซ้ำอีกรอบก่อนปิด", "Data and payment must be complete before the close button works; it re-checks before closing.", "资料和款项齐全后才能结单，系统结单前会再次核对。"],
    },
  ],

  // ───────────── งาน ─────────────
  "ops-work-create": [
    {
      q: ["หัวหน้าบอกพนักงานปากเปล่าให้ตามเอกสารประกันลูกค้าภายในพรุ่งนี้ 15:00 แต่กลัวลืม ควรทำอย่างไร", "A lead verbally asks staff to chase a customer's warranty papers by 3 pm tomorrow, but fears it'll be forgotten. What should they do?", "主管口头让员工明天 15:00 前跟进客户保修单，但怕忘记。应怎么做？"],
      choices: [
        ["สร้างงาน ใส่ผู้รับผิดชอบและกำหนดเสร็จพรุ่งนี้ 15:00", "Create a task with the assignee and due time tomorrow 15:00", "创建任务，设负责人与截止时间明天 15:00"],
        ["เขียนโน้ตแปะหน้าจอ", "Stick a note on the screen", "在屏幕上贴便签"],
        ["ส่งข้อความหาในแชตส่วนตัว", "Send a private chat message", "发私聊消息"],
        ["บอกซ้ำพรุ่งนี้เช้า", "Repeat it tomorrow morning", "明早再说一遍"],
      ],
      answer: 0,
      explain: ["งานในระบบมีกำหนดส่ง เห็นใน “งานของฉัน” และขึ้นสีแดงเมื่อเกินกำหนด", "A system task has a due time, shows in “My work” and turns red when overdue.", "系统任务有截止时间，会出现在「我的工作」中，逾期显示红色。"],
    },
    {
      q: ["กรอกชื่องานแล้วกด “บันทึก” ไม่ได้ ช่องไหนน่าจะยังขาด", "You typed a title but can't save. Which field is likely missing?", "已填任务名却无法保存，可能缺哪一项？"],
      choices: [
        ["รายละเอียด", "Details", "详情"],
        ["ความสำคัญ", "Priority", "优先级"],
        ["ข้อความส่งต่อ", "Hand-off note", "转派说明"],
        ["ผู้รับผิดชอบ", "Assignee", "负责人"],
      ],
      answer: 3,
      explain: ["ต้องเลือกผู้รับผิดชอบก่อนจึงบันทึกได้", "An assignee is required to save.", "必须选择负责人才能保存。"],
    },
    {
      q: ["สร้างงานใหม่แล้วอยากตั้งสถานะเป็น “กำลังทำ” ทันที แต่ช่องสถานะเปลี่ยนไม่ได้ เพราะอะไร", "Creating a task, you want status “In progress” right away but can't change it. Why?", "新建任务时想直接设为「进行中」却改不了，为什么？"],
      choices: [
        ["ต้องเป็นหัวหน้า", "You must be a lead", "必须是主管"],
        ["สถานะเปลี่ยนได้หลังสร้างงานแล้ว", "Status can be changed only after the task exists", "任务建立后才能更改状态"],
        ["ต้องตั้งความสำคัญ “เร่งด่วน”", "Priority must be “urgent”", "优先级须为「紧急」"],
        ["ระบบเสีย", "A bug", "系统故障"],
      ],
      answer: 1,
      explain: ["ตอนสร้างตั้งความสำคัญได้ ส่วนสถานะ (รอทำ → กำลังทำ → ติดขัด → เสร็จ) เปลี่ยนหลังสร้าง", "On creation you set priority; status (to do → in progress → blocked → done) changes afterwards.", "创建时可设优先级，状态（待办 → 进行中 → 受阻 → 完成）需创建后更改。"],
    },
    {
      q: ["พนักงานเดิมลาป่วย ต้องส่งงานให้อีกคนรับต่อ ควรทำอะไรให้คนรับงานไม่ต้องถามซ้ำ", "The assignee is off sick; you hand the task to someone else. What helps the new person avoid asking again?", "原负责人请病假，需转交他人。怎样让接手人不必再问？"],
      choices: [
        ["ลบงานแล้วสร้างใหม่", "Delete and recreate the task", "删除后重建任务"],
        ["เปลี่ยนความสำคัญเป็นต่ำ", "Lower the priority", "把优先级改低"],
        ["เปลี่ยนผู้รับผิดชอบและเขียนข้อความส่งต่อว่าทำถึงไหน ขาดอะไร", "Change the assignee and write a hand-off note on progress and what's missing", "更换负责人并写转派说明：做到哪、还缺什么"],
        ["ไม่ต้องทำอะไร", "Nothing", "什么都不做"],
      ],
      answer: 2,
      explain: ["ข้อความส่งต่อถูกเก็บในประวัติงาน คนรับต่อเห็นบริบทครบ", "The hand-off note stays in the task history so the next person has full context.", "转派说明保留在任务历史中，接手人能看到完整背景。"],
    },
    {
      q: ["ในรายชื่อผู้รับผิดชอบ ชื่อที่มีคำว่า “· หัวหน้า” ต่อท้ายหมายถึงอะไร", "In the assignee list, what does “· lead” after a name mean?", "负责人列表中名字后带「· 主管」代表什么？"],
      choices: [
        ["คนนั้นเป็นระดับหัวหน้า", "That person is a supervisor", "该人员为主管级"],
        ["คนนั้นลาออกแล้ว", "That person has left", "该人员已离职"],
        ["คนนั้นมีงานเกินกำหนด", "That person has overdue tasks", "该人员有逾期任务"],
        ["คนนั้นอยู่สาขาอื่น", "That person is at another branch", "该人员在其他门店"],
      ],
      answer: 0,
      explain: ["ช่วยให้เลือกมอบงานให้หัวหน้าหรือพนักงานได้ถูกคน", "It helps you assign to a supervisor or staff correctly.", "便于正确选择分派给主管或员工。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างงานให้ทีม", "Order the steps to create a task for the team", "排列为团队创建任务的步骤"],
      items: [
        ["กด “สร้างงาน”", "Click “New task”", "点「新建任务」"],
        ["ใส่ชื่องานและรายละเอียด", "Enter the title and details", "填写任务名和详情"],
        ["เลือกสาขาและผู้รับผิดชอบ", "Choose branch and assignee", "选择门店和负责人"],
        ["ตั้งความสำคัญและกำหนดเสร็จ", "Set priority and due time", "设定优先级和截止时间"],
        ["กด “บันทึก”", "Click “Save”", "点「保存」"],
      ],
      explain: ["ข้อมูลครบก่อนบันทึก ผู้รับจะเห็นงานพร้อมกำหนดส่งทันที", "Fill everything before saving so the assignee sees the task with its due time at once.", "保存前填齐，负责人立刻能看到带截止时间的任务。"],
    },
  ],

  "ops-work-track": [
    {
      q: ["หัวหน้าอยากรู้ว่าใครในทีมถืองานเกินกำหนดมากที่สุด ดูที่ไหน", "A lead wants to know who on the team has the most overdue tasks. Where to look?", "主管想知道团队中谁逾期任务最多，看哪里？"],
      choices: [
        ["ปฏิทินขาย", "Sales calendar", "销售日历"],
        ["แท็บภาพรวม เลือกขอบเขต “ทีมที่ดูแล” แล้วดู “ภาระงานของทีม”", "Overview tab, scope “My team”, then “Team workload”", "概览标签，范围选「我管理的团队」，看「团队工作量」"],
        ["หน้า Audit log", "The Audit log", "审计日志"],
        ["หน้าศูนย์เอกสาร", "The Document Center", "单据中心"],
      ],
      answer: 1,
      explain: ["“ภาระงานของทีม” ในภาพรวมแสดงจำนวนงานและงานเกินกำหนดรายคน (ขอบเขตทีมเห็นเฉพาะหัวหน้า)", "“Team workload” in Overview shows tasks and overdue counts per person (team scope is for leads).", "概览中的「团队工作量」显示每人任务数和逾期数（团队范围仅主管可见）。"],
    },
    {
      q: ["ตัวเลข “เกินกำหนด 3” ในภาพรวม กดแล้วจะเกิดอะไรขึ้น", "What happens when you click “Overdue 3” on the Overview?", "点击概览中的「已逾期 3」会怎样？"],
      choices: [
        ["งานทั้ง 3 ถูกปิดอัตโนมัติ", "The 3 tasks close automatically", "3 个任务自动关闭"],
        ["ส่งอีเมลเตือนทุกคน", "Everyone gets an email", "给所有人发邮件"],
        ["พาไปรายการ/ปฏิทินที่กรองเฉพาะงานเกินกำหนดไว้ให้", "It jumps to the list/calendar filtered to overdue tasks", "跳转到已筛选逾期任务的列表/日历"],
        ["ไม่มีอะไรเกิดขึ้น", "Nothing", "什么也不会发生"],
      ],
      answer: 2,
      explain: ["ช่องตัวเลขในภาพรวมกดได้ทุกช่อง เป็นทางลัดไปยังรายการที่กรองแล้ว", "Every count on the Overview is clickable — a shortcut to the filtered view.", "概览中的每个数字都可点击，是跳转到已筛选视图的捷径。"],
    },
    {
      q: ["มีงานป้าย “บิลรอปิด” อยู่ในรายการ ควรปิดงานนี้เองหรือไม่", "A task tagged “Pending bill” is in your list. Should you close it yourself?", "列表中有标签为「待结单据」的任务，需要自己关闭吗？"],
      choices: [
        ["ไม่ต้อง — เป็นงานที่ระบบสร้าง และปิดเองเมื่อบิลถูกปิดหรือยกเลิก ให้ไปจัดการตัวบิล", "No — it's a system task that closes itself when the bill is closed or cancelled; handle the bill", "不必——这是系统任务，单据结清或取消后自动关闭；去处理单据即可"],
        ["ต้องกดเสร็จทันที", "Mark it done right away", "立即标为完成"],
        ["ต้องลบทิ้ง", "Delete it", "删除它"],
        ["ส่งต่อให้ IT", "Hand it to IT", "转交 IT"],
      ],
      answer: 0,
      explain: ["งานระบบ เช่น “บิลรอปิด” / “บิล → JST” ปิดตามสถานะจริงของเอกสาร", "System tasks such as “Pending bill” / “Bill → JST” follow the document's real status.", "「待结单据」/「单据 → JST」等系统任务随单据实际状态关闭。"],
    },
    {
      q: ["อยากเห็นงานเป็น 4 คอลัมน์ตามสถานะและเปลี่ยนสถานะเร็ว ๆ ใช้อะไร", "You want tasks in 4 status columns with quick status changes. What do you use?", "想按状态分 4 列查看任务并快速改状态，用什么？"],
      choices: [
        ["ปฏิทินงานของฉัน", "My calendar", "我的日历"],
        ["ปฏิทินขาย", "Sales calendar", "销售日历"],
        ["ดาวน์โหลด Excel", "Download Excel", "下载 Excel"],
        ["มุมมอง “บอร์ด” ในแท็บรายการงาน", "The “Board” view in the Task list tab", "任务列表标签中的「看板」视图"],
      ],
      answer: 3,
      explain: ["บอร์ดแยกคอลัมน์ตามสถานะ เปลี่ยนสถานะได้จากช่องเลือกใต้การ์ด", "The board splits columns by status; change status from the selector under each card.", "看板按状态分列，可在卡片下方选择框更改状态。"],
    },
    {
      q: ["งานสำคัญจมอยู่ท้ายรายการบ่อย ๆ จะทำให้อยู่บนสุดได้อย่างไร", "An important task keeps sinking down the list. How do you keep it on top?", "重要任务总沉到列表底部，如何置顶？"],
      choices: [
        ["ตั้งกำหนดส่งเป็นเมื่อวาน", "Set the due date to yesterday", "把截止日设为昨天"],
        ["กดปุ่มหมุดเพื่อปักงานไว้บนสุด", "Click the pin to keep it on top", "点图钉将其置顶"],
        ["สร้างงานซ้ำหลายงาน", "Create several duplicates", "创建多个重复任务"],
        ["เปลี่ยนชื่องานให้ขึ้นต้นด้วย A", "Rename it to start with A", "改名以 A 开头"],
      ],
      answer: 1,
      explain: ["หมุดใช้ปักงานสำคัญไว้บนสุดโดยไม่ต้องบิดข้อมูลงาน", "The pin keeps important tasks on top without distorting task data.", "图钉可置顶重要任务，无需篡改任务数据。"],
    },
    {
      q: ["ข้อมูลงานในหน้านี้อัปเดตบ่อยแค่ไหนโดยไม่ต้องกดโหลดใหม่", "How often do tasks on this page refresh without reloading?", "此页任务多久自动刷新一次？"],
      choices: [
        ["ทุก 30 วินาที", "Every 30 seconds", "每 30 秒"],
        ["ทุก 1 ชั่วโมง", "Every hour", "每 1 小时"],
        ["วันละครั้ง", "Once a day", "每天一次"],
        ["ไม่อัปเดตเลย", "Never", "从不"],
      ],
      answer: 0,
      explain: ["รีเฟรชเองทุก 30 วินาที เห็นงานใหม่และการเปลี่ยนสถานะเกือบทันที", "It refreshes every 30 seconds, so new tasks and status changes show almost at once.", "每 30 秒自动刷新，新任务和状态变化几乎即时可见。"],
    },
  ],

  // ───────────── อนุมัติ ─────────────
  "ops-approvals": [
    {
      q: ["พนักงานขอส่วนลดท้ายบิล 3,000 บาท เหตุผล “ลูกค้าประจำ” บนบิล 12,900 สิ่งที่ควรทำก่อนกดคืออะไร", "Staff request a 3,000 THB bill discount on a 12,900 bill, reason “regular customer”. What first?", "员工在 12,900 的单据上申请 3,000 泰铢整单折扣，原因「老客户」。先做什么？"],
      choices: [
        ["กด ✓ ทันทีเพราะเป็นลูกค้าประจำ", "Approve at once — regular customer", "立即批准——老客户"],
        ["ปฏิเสธทุกคำขอส่วนลด", "Reject every discount request", "拒绝所有折扣申请"],
        ["อ่านเหตุผลและยอด เทียบว่าสมเหตุผลไหม หรือมีโปรที่ใช้แทนได้ ไม่แน่ใจให้โทรถามหน้าร้าน", "Read reason and amount, judge if it's reasonable or a promo fits; if unsure, call the store", "阅读原因和金额，判断是否合理或有可替代促销；不确定就致电门店"],
        ["รอให้คำขอหมดอายุเอง", "Let it expire", "等申请自动过期"],
      ],
      answer: 2,
      explain: ["การตัดสินถูกบันทึกชื่อคุณเป็นผู้อนุมัติ จึงควรตรวจเหตุผลและยอดก่อนทุกครั้ง", "Your name is recorded as approver, so always check the reason and amount first.", "你的名字会记录为审批人，因此每次都要先核对原因和金额。"],
    },
    {
      q: ["กล่อง “คืน/ยกเลิกบิล รออนุมัติ” ขึ้นเลข 3 สีส้ม จะตัดสินอย่างไร", "The “Returns / voids to approve” tile shows 3 in amber. How do you decide them?", "「待审批退货/作废」方块显示橙色 3，如何处理？"],
      choices: [
        ["กดกล่องเพื่อไปหน้าคืนสินค้า แล้วตัดสินที่นั่น", "Click the tile to open the Returns page and decide there", "点击方块进入退货页处理"],
        ["รอให้ตัวเลขหายเอง", "Wait for the number to clear itself", "等数字自动消失"],
        ["โทรให้หน้าร้านยกเลิกคำขอ", "Call the store to cancel them", "致电门店取消申请"],
        ["เปลี่ยนช่วงเวลาเป็น 90 วัน", "Change the range to 90 days", "把范围改为 90 天"],
      ],
      answer: 0,
      explain: ["แต่ละกล่องพาไปหน้าที่อนุมัติจริงของเรื่องนั้น", "Each tile opens the page where that kind is decided.", "每个方块都会打开对应的实际审批页面。"],
    },
    {
      q: ["หัวหน้าสาขา A ไม่เห็นคำขอของสาขา B ในหน้าอนุมัติ เป็นเพราะอะไร", "Branch A's lead can't see branch B's requests. Why?", "A 门店主管看不到 B 门店的申请，为什么？"],
      choices: [
        ["คำขอของสาขา B ถูกลบ", "B's requests were deleted", "B 门店的申请被删除"],
        ["หน้าอนุมัติแสดงเฉพาะสาขาที่คุณดูแล", "The page shows only branches you manage", "此页只显示你负责的门店"],
        ["ต้องกด “ทั้งหมด” ก่อน", "You must click “All” first", "需先点「全部」"],
        ["สาขา B ไม่มีพนักงาน", "Branch B has no staff", "B 门店没有员工"],
      ],
      answer: 1,
      explain: ["คำขอกรองตามสาขาที่คุณมีสิทธิ์ดูแล", "Requests are filtered to branches within your access.", "申请按你有权限的门店筛选。"],
    },
    {
      q: ["หัวหน้าใส่ PIN อนุมัติส่วนลดที่หน้าร้านไม่ได้ ทั้งที่ระดับถึง สาเหตุที่ควรตรวจก่อนคืออะไร", "A supervisor with enough authority can't approve a discount by PIN at the till. What do you check first?", "权限足够的主管无法在门店用 PIN 批准折扣，先检查什么？"],
      choices: [
        ["สต๊อกสินค้าหมด", "The product is out of stock", "商品缺货"],
        ["ลูกค้าไม่ได้เป็นสมาชิก", "The customer isn't a member", "顾客不是会员"],
        ["กะยังไม่ปิด", "The shift isn't closed", "尚未关班"],
        ["หัวหน้ายังไม่ได้ตั้ง PIN หรือเครื่องออฟไลน์", "The supervisor has no PIN set, or the till is offline", "主管尚未设置 PIN，或设备离线"],
      ],
      answer: 3,
      explain: ["เซิร์ฟเวอร์เป็นผู้ตรวจ PIN จึงต้องออนไลน์และหัวหน้าต้องมี PIN แล้ว", "The server checks the PIN, so the till must be online and the supervisor must have one.", "PIN 由服务器验证，因此须联网且主管已设置 PIN。"],
    },
    {
      q: ["ต้องการอนุมัติใบโอนย้ายสินค้า ควรไปที่ไหน", "You need to approve a stock transfer. Where do you go?", "需要审批调拨单，去哪里？"],
      choices: [
        ["หน้าปิดงวด", "The period page", "结账页"],
        ["หน้าศูนย์เอกสาร", "The Document Center", "单据中心"],
        ["หน้าโอนย้ายสินค้า ซึ่งมีขั้นอนุมัติของตัวเอง", "The Transfers page, which has its own approval step", "调拨页，有自己的审批步骤"],
        ["หน้าบันทึกการแก้ไข", "The Activity log", "操作日志"],
      ],
      answer: 2,
      explain: ["ใบโอนย้ายอนุมัติในหน้าโอนย้ายสินค้า ส่วนประวัติการตัดสินทั้งหมดดูได้ใน Audit log", "Transfers are approved on the Transfers page; all decisions are also in the Audit log.", "调拨单在调拨页审批；所有决定也可在审计日志查看。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนอนุมัติส่วนลดเกินสิทธิ์ที่หน้าร้าน", "Order the steps to approve an over-limit discount at the till", "排列门店审批超权限折扣的步骤"],
      items: [
        ["พนักงานใส่ส่วนลด ระบบแจ้งว่าเกินสิทธิ์", "Staff enter the discount; the system says it's over the limit", "员工输入折扣，系统提示超出权限"],
        ["หัวหน้าอ่านเปอร์เซ็นต์และเหตุผล", "The supervisor reads the percent and reason", "主管查看百分比和原因"],
        ["เลือกชื่อผู้อนุมัติ แล้วเจ้าตัวใส่ PIN", "Pick the approver, who enters their own PIN", "选择审批人，由本人输入 PIN"],
        ["ส่วนลดเข้าบิล แล้วรับเงินตามปกติ", "The discount applies; take payment as usual", "折扣计入单据，正常收款"],
      ],
      explain: ["เจ้าของ PIN ถูกบันทึกเป็นผู้อนุมัติ และรายการขึ้นในศูนย์อนุมัติพร้อมเลขบิล", "The PIN owner is recorded as approver, and it appears in the approval centre with the bill number.", "PIN 所有者被记录为审批人，并连同单号显示在审批中心。"],
    },
  ],

  // ───────────── บันทึกการแก้ไข ─────────────
  "ops-activity": [
    {
      q: ["เครื่อง EDC เครื่องหนึ่งถูกเปลี่ยนสาขาที่ติดตั้งโดยไม่มีใครยอมรับ อยากรู้ว่าใครแก้ ควรดูที่ไหน", "A terminal's installed branch was changed and no one admits it. Where do you find who did it?", "某 EDC 终端的安装门店被改，没人承认。在哪里查谁改的？"],
      choices: [
        ["บันทึกการแก้ไข กรองประเภทข้อมูลแล้วกางแถวดูค่าก่อน → หลัง", "Activity log — filter by data type and expand to see before → after", "操作日志——按数据类型筛选并展开查看修改前 → 后"],
        ["ศูนย์เอกสาร", "The Document Center", "单据中心"],
        ["หน้าปิดงวด", "The period page", "结账页"],
        ["หน้าอนุมัติ", "The Approvals page", "审批页"],
      ],
      answer: 0,
      explain: ["บันทึกการแก้ไขเก็บว่าใครแก้ ฟิลด์ไหน ค่าเดิม→ใหม่ และเวลา รวมถึงเครื่อง EDC", "The activity log records who, which field, old→new and when — EDC terminals included.", "操作日志记录操作人、字段、旧值→新值和时间，包括 EDC 终端。"],
    },
    {
      q: ["ในแถวที่กางออก ค่าที่ขีดฆ่าสีแดงคืออะไร", "In an expanded row, what is the red struck-through value?", "展开行中红色删除线的值是什么？"],
      choices: [
        ["ค่าที่ผิดพลาด", "An error", "错误值"],
        ["ค่าใหม่", "The new value", "新值"],
        ["ค่าเดิมก่อนแก้", "The old value before the edit", "修改前的旧值"],
        ["ค่าที่ถูกลบทั้งรายการ", "A deleted item", "被删除的项目"],
      ],
      answer: 2,
      explain: ["ค่าเดิมขีดฆ่าสีแดง → ลูกศร → ค่าใหม่สีเขียว", "Old value red and struck → arrow → new value green.", "旧值红色删除线 → 箭头 → 新值绿色。"],
    },
    {
      q: ["พนักงานทั่วไปเปิดบันทึกการแก้ไขแล้วเห็นแต่ของตัวเอง ถูกต้องไหม", "A regular staff member sees only their own edits in the activity log. Is that right?", "普通员工打开操作日志只看到自己的记录，正常吗？"],
      choices: [
        ["ไม่ถูก ระบบเสีย", "No, it's a bug", "不正常，系统故障"],
        ["ถูก คนที่มีสิทธิ์ดู audit เท่านั้นที่เห็นของทุกคน", "Yes — only people with audit permission see everyone's", "正常——只有有审计权限的人能看全部"],
        ["ถูก เพราะยังไม่ได้เลือกสาขา", "Yes, because no branch is selected", "正常，因为没选门店"],
        ["ไม่ถูก ต้องดาวน์โหลดก่อน", "No, download first", "不正常，需先下载"],
      ],
      answer: 1,
      explain: ["สิทธิ์ audit.view ทำให้เห็นของทุกคน ไม่มีสิทธิ์เห็นเฉพาะของตัวเอง", "audit.view shows everyone's; without it you see only your own.", "audit.view 可看全部，没有则只看自己的。"],
    },
    {
      q: ["อยากดูเฉพาะรายการที่ถูกลบในเดือนนี้ ใช้ตัวกรองไหน", "You want only deletions this month. Which filter?", "只想看本月的删除记录，用哪个筛选？"],
      choices: [
        ["ตัวกรองคน", "Person filter", "人员筛选"],
        ["ตัวกรองประเภทข้อมูล", "Data type filter", "数据类型筛选"],
        ["ช่องค้นหา", "Search box", "搜索框"],
        ["ตัวกรองการกระทำ เลือก “ลบ”", "Action filter set to “Deleted”", "动作筛选选「删除」"],
      ],
      answer: 3,
      explain: ["ตัวกรองการกระทำมี เพิ่ม · แก้ไข · ลบ", "The action filter has Created · Edited · Deleted.", "动作筛选有 新增 · 编辑 · 删除。"],
    },
    {
      q: ["ต้องการดูว่าใครยกเลิกบิลขายเมื่อวาน ควรใช้หน้าไหน", "You need to see who voided a sale yesterday. Which page?", "要查昨天谁作废了销售单，用哪个页面？"],
      choices: [
        ["Audit log — เหตุการณ์หน้าร้าน เช่น ขาย ยกเลิกบิล เปิดลิ้นชัก อยู่ที่นี่", "Audit log — store events like sales, voids and drawer opens live there", "审计日志——销售、作废、开钱箱等门店事件在此"],
        ["บันทึกการแก้ไข", "Activity log", "操作日志"],
        ["ศูนย์เอกสาร", "Document Center", "单据中心"],
        ["งานของฉัน", "My work", "我的工作"],
      ],
      answer: 0,
      explain: ["บันทึกการแก้ไขเน้นการแก้ข้อมูลหลังบ้านรายฟิลด์ ส่วนเหตุการณ์หน้าร้านอยู่ใน Audit log", "The activity log covers field-level backend edits; store events are in the Audit log.", "操作日志针对后台字段级修改，门店事件在审计日志中。"],
    },
    {
      q: ["ต้องส่งหลักฐานการแก้สิทธิ์ผู้ใช้ให้ผู้บริหาร ทำอย่างไร", "You must send evidence of user-permission edits to management. How?", "需要把用户权限修改的证据发给管理层，怎么做？"],
      choices: [
        ["ถ่ายรูปหน้าจอทีละแถว", "Photograph each row", "逐行拍照"],
        ["กรองประเภทข้อมูลสิทธิ์ แล้วดาวน์โหลด/แชร์ ไฟล์มีคอลัมน์ ฟิลด์: เดิม→ใหม่", "Filter the permission data type, then download/share — the file has a field: old→new column", "筛选权限数据类型后下载/分享——文件含「字段: 旧→新」列"],
        ["คัดลอกไปพิมพ์ใหม่", "Retype it", "复制后重打"],
        ["ไม่มีทางทำได้", "It isn't possible", "无法做到"],
      ],
      answer: 1,
      explain: ["ดาวน์โหลด/แชร์ได้เฉพาะรายการที่กรองอยู่ พร้อมคอลัมน์การเปลี่ยนแปลง", "Download/share takes the filtered rows with a changes column.", "下载/分享当前筛选记录，并带变更列。"],
    },
  ],

  // ───────────── Audit log ─────────────
  "ops-audit": [
    {
      q: ["เงินในลิ้นชักขาด 1,000 บาทเมื่อวาน อยากดูว่ามีการเปิดลิ้นชักหรือปรับเงินช่วงไหน ทำอย่างไร", "The drawer was 1,000 THB short yesterday. You want to see drawer opens or cash adjustments. How?", "昨天钱箱短款 1,000 泰铢，想看何时开过钱箱或调整过现金。怎么做？"],
      choices: [
        ["ดูในหน้าปิดงวด", "Check the period page", "看结账页"],
        ["ถามพนักงานทีละคน", "Ask each staff member", "逐个询问员工"],
        ["Audit log เลือกช่วง 7D กรองประเภท “เปิดลิ้นชัก”/“ปรับเงิน” แล้วเปิดดูรายละเอียดแต่ละแถว", "Audit log: range 7D, filter “Drawer” / “Cash adjust”, then open each row", "审计日志：选 7D，筛选「开钱箱」/「现金调整」，再逐行查看详情"],
        ["ดูในบันทึกการแก้ไข", "Check the activity log", "看操作日志"],
      ],
      answer: 2,
      explain: ["Audit log เก็บเหตุการณ์หน้าร้านถึงวินาที พร้อมพนักงานและสาขา", "The Audit log records store events to the second with employee and branch.", "审计日志精确到秒记录门店事件及员工和门店。"],
    },
    {
      q: ["ผู้จัดการขอให้ลบเหตุการณ์ยกเลิกบิลที่กดผิดออกจาก Audit log ทำได้ไหม", "A manager asks to delete a mistaken void event from the Audit log. Possible?", "经理要求从审计日志删除一条误操作的作废记录，可以吗？"],
      choices: [
        ["ได้ ถ้ามีสิทธิ์ audit.view", "Yes, with audit.view", "有 audit.view 就可以"],
        ["ไม่ได้ Audit log เพิ่มอย่างเดียว ไม่มีใครแก้หรือลบได้", "No — the Audit log is append-only; nobody can edit or delete it", "不可以——审计日志只增不改，任何人都不能修改或删除"],
        ["ได้ ภายใน 24 ชั่วโมง", "Yes, within 24 hours", "24 小时内可以"],
        ["ได้ ถ้าเปิดงวดใหม่", "Yes, after reopening the period", "重新开启期间后可以"],
      ],
      answer: 1,
      explain: ["ความน่าเชื่อถือของ Audit log มาจากการที่แก้ไม่ได้ ให้บันทึกคำอธิบายในเอกสารอื่นแทน", "Its trustworthiness comes from being unchangeable — document explanations elsewhere.", "审计日志的可信度来自不可更改，解释请另行记录。"],
    },
    {
      q: ["ไอคอนไวไฟขีดฆ่าในแถวเหตุการณ์หมายถึงอะไร", "What does a crossed-out Wi-Fi icon on an event row mean?", "事件行上划线的 Wi-Fi 图标代表什么？"],
      choices: [
        ["ทำรายการตอนเครื่องออฟไลน์", "It was done while offline", "离线时完成的操作"],
        ["เหตุการณ์ล้มเหลว", "The event failed", "事件失败"],
        ["ถูกลบแล้ว", "It was deleted", "已被删除"],
        ["เป็นข้อมูลตัวอย่าง", "It's demo data", "是示例数据"],
      ],
      answer: 0,
      explain: ["รายการทำตอนออฟไลน์แล้วซิงก์ภายหลัง ช่วยอธิบายเวลาที่อาจดูแปลก", "Done offline and synced later — explains timings that may look odd.", "离线操作后同步，可解释看似异常的时间。"],
    },
    {
      q: ["อยากดูทุกเหตุการณ์ของบิล POS-5521 ทำอย่างไรเร็วที่สุด", "You want every event for bill POS-5521. Fastest way?", "想看单据 POS-5521 的所有事件，最快怎么做？"],
      choices: [
        ["กรองประเภททีละประเภท", "Filter each event type in turn", "逐个类型筛选"],
        ["เลือกช่วง “ทั้งหมด” แล้วไล่อ่าน", "Choose “All” and read through", "选「全部」后逐条看"],
        ["ไปหน้าศูนย์เอกสาร", "Go to the Document Center", "去单据中心"],
        ["พิมพ์ POS-5521 ในช่องค้นหาเลขอ้างอิง (และขยายช่วงเวลาถ้าเป็นบิลเก่า)", "Type POS-5521 in the reference search (widen the range for old bills)", "在参考号搜索框输入 POS-5521（旧单据需扩大时间范围）"],
      ],
      answer: 3,
      explain: ["ช่องค้นหารับเลขบิล/อ้างอิงหรือชื่อพนักงาน ค่าเริ่มต้นดู 7 วัน", "Search takes bill/reference numbers or employee names; the default range is 7 days.", "搜索支持单号/参考号或员工名，默认范围为 7 天。"],
    },
    {
      q: ["ป้ายสีแดงในคอลัมน์การกระทำบอกอะไร", "What do red tags in the action column indicate?", "动作列中的红色标签表示什么？"],
      choices: [
        ["เหตุการณ์ที่ล้มเหลว", "Failed events", "失败的事件"],
        ["เหตุการณ์เสี่ยง เช่น ยกเลิกบิล แก้ราคา ปรับเงิน เปลี่ยนสิทธิ์ ควรตรวจเป็นประจำ", "Risky events — void, price override, cash adjust, permission change — review regularly", "高风险事件——作废、改价、现金调整、权限变更——应定期检查"],
        ["ยอดขายสูง", "High sales", "高销售额"],
        ["ข้อมูลตัวอย่าง", "Demo data", "示例数据"],
      ],
      answer: 1,
      explain: ["สีแดงช่วยให้เห็นเหตุการณ์ที่ควรตรวจก่อน", "Red helps you spot what to review first.", "红色帮助你优先发现需检查的事件。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนสืบเหตุการณ์ยกเลิกบิลที่น่าสงสัยใน Audit log", "Order the steps to investigate a suspicious void in the Audit log", "排列在审计日志中调查可疑作废的步骤"],
      items: [
        ["เลือกช่วงเวลาให้ครอบคลุม", "Pick a range that covers it", "选择覆盖的时间范围"],
        ["กรองประเภทเหตุการณ์ “ยกเลิกบิล”", "Filter event type “Void”", "筛选事件类型「作废」"],
        ["ค้นเลขบิลหรือชื่อพนักงาน", "Search the bill number or employee", "搜索单号或员工"],
        ["กดแถวเพื่ออ่านรายละเอียด", "Click the row for details", "点击行查看详情"],
        ["ส่งออก CSV/PDF เป็นหลักฐาน", "Export CSV/PDF as evidence", "导出 CSV/PDF 作为证据"],
      ],
      explain: ["แคบลงทีละชั้น (เวลา → ประเภท → คำค้น) แล้วอ่านรายละเอียดและเก็บหลักฐาน", "Narrow step by step (time → type → search), then read details and keep evidence.", "逐层缩小（时间 → 类型 → 关键词），再看详情并留存证据。"],
    },
  ],
  "ops-sheets": [
    {
      q: ["เปิดรายงานคูปองใน Excel ของแอป ช่องพนักงานช่องหนึ่งขึ้นป้าย \"ยังไม่จับคู่\" และช่องเลขบิลมีไอคอนใบเสร็จ ข้อใดถูก", "You opened the coupon report in app Excel: one staff cell shows \"unmatched\" and bill cells have a receipt icon. Which is correct?", "在应用 Excel 中打开优惠券报表：某员工单元格显示「未匹配」，单号带收据图标。哪项正确？"],
      choices: [
        ["กดไอคอนแล้วระบบพาออกจากชีตไปหน้ายอดขายเสมอ", "The icon always navigates away from the sheet to the Sales page", "点图标总是离开表格跳到销售页"],
        ["กดไอคอนเปิดบิลในแผงด้านขวาโดยไม่ออกจากชีต · ช่องที่ยังไม่จับคู่ดับเบิลคลิกเลือกคนด้วย @ ได้ ซึ่งเปลี่ยนแค่ช่องนั้น และไฟล์ .xlsx ที่ดาวน์โหลดยังเป็นข้อความเดิม", "The icon opens the bill in a side panel without leaving the sheet · an unmatched cell can be double-clicked to pick a person with @, which changes only that cell, and the downloaded .xlsx still has the same text", "图标在右侧面板打开账单且不离开表格 · 未匹配单元格可双击用 @ 选人，只改该单元格，下载的 .xlsx 仍是原文本"],
        ["เลือกคนในช่องแล้วระบบแก้การจับคู่พนักงานขาย Lark ทั้งระบบให้ทันที", "Picking a person also rewrites the system-wide Lark salesperson mapping", "选人后系统立即改写全系统的 Lark 销售员匹配"],
        ["ดาวน์โหลด .xlsx แล้วเลขบิลกลายเป็นลิงก์/ตัวเลข", "Downloaded .xlsx turns bill numbers into links/numbers", "下载 .xlsx 后单号变成链接/数字"],
      ],
      answer: 1,
      explain: ["ช่องเลขบิลผูกบิลจริงหลังเซิร์ฟเวอร์ตรวจสิทธิ์/สาขา แล้วเปิดในแผงข้าง (มีปุ่มเปิดในแท็บใหม่) · ป้ายคนที่เลือกเองเป็นค่าในช่องเท่านั้น ไม่แตะการจับคู่ของระบบ · ค่าในช่องยังเป็นข้อความ ไฟล์ดาวน์โหลดจึงเหมือนเดิม", "Bill cells are linked only after the server checks permission/branch, and open in a side panel (with open-in-new-tab) · a person you pick is just the cell value — system mappings are untouched · cell values stay text, so downloads are unchanged", "单号仅在服务器校验权限/门店后关联，并在侧面板打开（可新标签页打开）· 自选人员只是单元格值，不改系统匹配 · 值仍为文本，下载不变"],
    },
    {
      q: ["ในชีตแม่แบบราคา คุณพิมพ์ประเภทราคาว่า \"ราคาพนักงาน\" ซึ่งไม่มีในรายการ และช่องปัดเศษพิมพ์ว่า \"ปัดขึ้น\" ระบบจะทำอย่างไร", "In the price template you typed the price type \"Staff price\" (not in the list) and rounding \"round up\". What does the system do?", "在价格模板中输入了列表中没有的价格类型「员工价」和取整「向上取整」，系统会怎样？"],
      choices: [
        ["รับค่าตามที่พิมพ์ทั้งสองช่อง", "Accepts both as typed", "两个都按输入接受"],
        ["ประเภทราคาเพิ่มเป็นประเภทใหม่ได้ (ถ้ามีสิทธิ์ เพราะเป็นแค่ป้าย) แต่ปัดเศษเพิ่มไม่ได้ — แผงปัญหาเสนอตัวเลือกที่ใกล้ที่สุดให้กดแก้", "The price type can be added as a new type (with permission — it's only a label) but rounding can't be extended — the Issues panel suggests the closest option to apply", "价格类型可新增（有权限，仅为标签），取整不能新增 — 问题面板会建议最接近的选项"],
        ["ระบบแก้เป็น \"ราคาพิเศษอื่น ๆ\" และ \"ปัดเป็นบาท\" ให้เองโดยไม่บอก", "Silently changes them to \"Other\" and \"Round to baht\"", "系统悄悄改为「其他」和「取整到元」"],
        ["ลบแถวนั้นทิ้ง", "Deletes the row", "删除该行"],
      ],
      answer: 1,
      explain: ["ประเภทราคาไม่มีผลกับการคิดราคา (ตัวคิดดู SKU > หมวด > แบรนด์ และวันเริ่ม) จึงเพิ่มได้ผ่าน \"+ เพิ่มประเภทใหม่\" เมื่อมีสิทธิ์ price.type_manage · ปัดเศษเปลี่ยนราคาที่คิดได้จริง จึงล็อกไว้ 4 แบบ — ค่าที่พิมพ์ผิดถูกขีดแดง และไม่มีอะไรถูกแก้เองจนกว่าคุณจะกดคำแก้", "Price types don't affect the computed price, so \"+ Add new type\" works with price.type_manage · rounding changes the actual price, so it's locked to 4 options — the typo is underlined red and nothing changes until you click a fix", "价格类型不影响计价，可在有权限时新增 · 取整会改变实际价格，因此锁定为 4 种 — 输错会标红，点修正前不会自动修改"],
    },
    {
      q: ["พรีวิวชีตแม่แบบราคาแสดงแถวหนึ่งว่า \"ราคาพิเศษใหม่จะไม่มีผล — กฎเดิมมีลำดับเหนือกว่า\" และอีกแถวเตือนราคาหลัก 1,990 → 19,900 ควรทำอย่างไร", "The price-template preview says one row's \"new special price won't apply — an existing rule wins\" and warns another row's list price 1,990 → 19,900. What should you do?", "价格模板预览提示一行「新特价不会生效 — 原规则优先」，另一行标价 1,990 → 19,900 被警告。应该怎么做？"],
      choices: [
        ["กดนำไปใช้เลย เพราะเป็นแค่คำเตือน", "Apply right away — they're only warnings", "直接应用，只是警告"],
        ["แก้ในชีต (ปรับวันเริ่ม/หยุดกฎเดิมที่หน้าตั้งราคา · แก้ 19,900 เป็น 1,990 หรือใช้คำแก้จาก AI ตรวจ) แล้วกดพรีวิวใหม่ก่อนนำไปใช้", "Fix it in the sheet (adjust the start date / pause the old rule in Pricing · correct 19,900 to 1,990 or accept the AI check's fix), then refresh the preview before applying", "在表格中修正（调整开始日期/在定价页暂停原规则 · 把 19,900 改为 1,990 或采用 AI 建议），重新预览后再应用"],
        ["ลบไฟล์แล้วตั้งราคาทีละตัว", "Delete the file and set prices one by one", "删除文件逐个定价"],
        ["เปิด 2 แท็บเทียบแล้วกดนำไปใช้จากแท็บหลังแก้", "Open the two tabs and apply from the After tab", "打开两个标签页并从修改后标签应用"],
      ],
      answer: 1,
      explain: ["พรีวิวจำลองด้วยตัวคิดราคาเดียวกับหน้าร้าน — กฎที่เริ่มทีหลัง (ระดับ SKU) ชนะ ทำให้ราคาใหม่ไม่มีผล และ ×10 มักเป็นพิมพ์ศูนย์เกิน · แก้ชีตแล้วพรีวิวเดิมไม่สด ต้องพรีวิวใหม่ ปุ่มนำไปใช้จึงจะกดได้ (หน้าแท็บที่สองไว้ดูเทียบเท่านั้น)", "The preview uses the same price engine as the POS — a later-starting SKU rule wins so the new price wouldn't apply, and ×10 is usually an extra zero · editing makes the old preview stale; refresh it to re-enable Apply (the second-tab page is view-only).", "预览使用与门店相同的计价规则 — 较晚开始的 SKU 规则优先，新价格不会生效；×10 通常是多输了一个 0 · 修改后旧预览失效，需重新预览才能应用（第二个标签页仅供查看）。"],
    },
    {
      q: ["คุณสร้างชีตจากแม่แบบ \"ผลนับสต๊อก\" โดยเลือกรอบนับของสาขา กรอกยอดนับในชีต พรีวิวผ่าน แล้วกด \"นำไปใช้\" พร้อมติ๊ก \"ส่งตรวจหลังบันทึก\" ผลคืออะไร", "You create a sheet from the \"Stock count results\" template using a count run, fill in the counts, the preview is clean, and you apply with \"Submit for review after saving\" ticked. What happens?", "您用盘点轮次从「盘点结果」模板创建工作表，填写数量，预览无误后勾选「保存后提交审核」并应用，结果如何？"],
      choices: [
        ["สต๊อกในระบบถูกปรับตามชีตทันที", "System stock is adjusted from the sheet immediately", "系统库存立即按表格调整"],
        ["ผลนับถูกบันทึกเข้ารอบนับโดยมีชื่อคุณเป็นผู้นับ แล้วส่งตรวจ — ระบบอาจสั่งนับซ้ำตามเกณฑ์ ส่วนการอนุมัติ/ปรับสต๊อกยังทำที่หน้านับโดยผู้มีสิทธิ์อนุมัติ", "Counts are saved into the count session with you as the counter and submitted — a recount may be required by the thresholds; approval/stock adjustment still happens in the count screen by an approver", "数量以您为盘点人保存并提交 — 可能按阈值要求复盘；审批/调整库存仍由审批人在盘点页完成"],
        ["ระบบอนุมัติรอบนับให้อัตโนมัติเพราะพรีวิวผ่านแล้ว", "The count is approved automatically because the preview passed", "因预览通过，系统自动审批"],
        ["ระบบลบรอบนับเดิมแล้วสร้างใหม่จากชีต", "The count run is replaced by the sheet", "系统删除原盘点轮次并按表格重建"],
      ],
      answer: 1,
      explain: ["แม่แบบผลนับนำไปใช้ผ่าน /api/pos/count เดิม: บันทึกผลนับ (ผู้นับ = ผู้ใช้ชีต) และส่งตรวจถ้าเลือก — ไม่มีการอนุมัติจากชีตเด็ดขาด หัวหน้าที่มีสิทธิ์ inventory.count_approve อนุมัติและปรับสต๊อกที่หน้านับสต๊อก", "The count template applies through the existing /api/pos/count: saves counts (counter = the sheet user) and submits if chosen — the sheet never approves; a supervisor with inventory.count_approve approves and adjusts stock in the count screen.", "盘点模板通过原 /api/pos/count 应用：保存数量（盘点人=表格用户），可选提交 — 表格绝不审批；有 inventory.count_approve 的主管在盘点页审批并调整库存。"],
    },
    {
      q: ["ชีตแม่แบบ \"สินค้าในแคมเปญ\" ไม่มี 3 SKU ที่อยู่ในแคมเปญตอนนี้ (ลบแถวออกไป) พรีวิวแสดง \"จะเอาออก 3\" ข้อใดถูก", "Your \"Campaign SKUs\" sheet no longer has 3 SKUs that are in the campaign now; the preview shows \"3 removed\". Which is true?", "「活动商品」表格中删掉了活动里现有的 3 个 SKU，预览显示「移除 3」。哪项正确？"],
      choices: [
        ["นำไปใช้ได้ทันที ระบบเอาออกเงียบ ๆ", "Apply right away; they're removed silently", "可直接应用，系统静默移除"],
        ["ต้องติ๊ก \"ยืนยันเอาสินค้าออกจากแคมเปญ 3 รายการ\" ก่อนปุ่มยืนยันจะกดได้ และย้อนได้ที่ประวัติ › การนำไปใช้ (ถ้ารายการยังไม่ถูกแก้ต่อ)", "You must tick \"Confirm removing 3 product(s)\" before you can confirm, and it can be undone from History › Applies (if the list wasn't edited since)", "必须勾选「确认移除 3 项」才能确认，且可在历史 › 应用中撤销（若之后未被修改）"],
        ["ระบบไม่ยอมเอาออก ต้องไปลบที่หน้าแคมเปญเท่านั้น", "Removals are refused; only the campaign page can remove", "系统拒绝移除，只能在活动页删除"],
        ["SKU ที่หายจากชีตจะถูกปิดขายด้วย", "The missing SKUs are also taken off sale", "缺少的 SKU 也会被下架"],
      ],
      answer: 1,
      explain: ["การเอาออกจากแคมเปญต้องยืนยันชัดเจนเสมอ ระบบบันทึกผ่านตัวบันทึกแคมเปญเดิม (ตรวจสินค้า/สิทธิ์/ประวัติ) และเก็บรายการเดิมไว้ — กด \"ย้อนการนำไปใช้\" ได้ถ้ารายการในแคมเปญยังเป็นแบบที่ชีตตั้งไว้", "Removals always need an explicit confirmation; the existing campaign save is used (product/permission checks, audit) and the previous list is kept — \"Undo apply\" works while the campaign list is still what the sheet set.", "移除始终需要明确确认；使用原活动保存流程并保留原列表 — 只要活动列表仍为表格设置的内容，即可「撤销应用」。"],
    },
    {
      q: ["คุณกรองหน้ารายงานไว้เฉพาะสาขาเดียว และไม่มีสิทธิ์เห็นต้นทุน แล้วกด \"เปิดใน Excel ของแอป\" ชีตที่ได้จะมีข้อมูลอะไร", "You filtered a report to one branch and you can't see costs, then press \"Open in app Excel\". What does the new sheet contain?", "您把报表筛选为一个门店，且无权查看成本，然后点「在应用 Excel 中打开」。新工作表包含什么？"],
      choices: [
        ["ทุกสาขา รวมต้นทุน", "All branches, including costs", "所有门店，包括成本"],
        ["ชุดเดียวกับไฟล์ที่ดาวน์โหลด — เฉพาะสาขาที่กรอง ไม่มีต้นทุน", "Exactly what the download has — the filtered branch, no costs", "与下载文件相同 — 仅筛选的门店，不含成本"],
        ["ตารางว่าง ต้องวางข้อมูลเอง", "An empty grid you paste into", "空表，需要自己粘贴"],
        ["เฉพาะ 100 แถวแรกที่เห็นบนจอ", "Only the first 100 rows on screen", "仅屏幕上的前 100 行"],
      ],
      answer: 1,
      explain: ["ปุ่มใช้คอลัมน์และแถวชุดเดียวกับการดาวน์โหลด Excel — ตามตัวกรอง และตัดข้อมูลที่คุณไม่มีสิทธิ์เห็นเหมือนไฟล์", "The button uses the same columns and rows as the Excel download — filtered, and anything you can't see is left out just like the file.", "该按钮使用与 Excel 下载相同的列和行 — 按筛选，且与文件一样不含您无权查看的数据。"],
    },
    {
      q: ["คุณนำเข้าไฟล์ Excel ของตัวเองที่มี 300,000 ช่อง ในหน้าชีตงาน จะเกิดอะไรขึ้น", "You import your own Excel file with 300,000 cells on the Sheets page. What happens?", "您在工作表页面导入一个有 300,000 个单元格的 Excel 文件，会怎样？"],
      choices: [
        ["ระบบตัดแถวท้ายทิ้งเงียบ ๆ", "Trailing rows are silently dropped", "末尾行被静默删除"],
        ["ระบบถามก่อน: เปิดเฉพาะแถวแรกที่ไม่เกิน 200,000 ช่อง หรือยกเลิก — ต้องการทั้งไฟล์ให้แจ้งทิว (ผู้ดูแลระบบ) ขยายเพดาน", "You're asked first: open only the first rows up to 200,000 cells, or cancel — for the whole file ask Tiw (system admin) to raise the limit", "先询问：仅打开不超过 200,000 个单元格的前几行，或取消 — 需要整个文件请联系 Tiw（系统管理员）提高上限"],
        ["เปิดครบทุกช่องเสมอ ไม่มีเพดาน", "It always opens every cell; there is no limit", "总是全部打开，没有上限"],
        ["เปิดครบทุกแถวแต่ตัวเลขถูกปัด", "All rows open but numbers are rounded", "全部行打开但数字被四舍五入"],
      ],
      answer: 1,
      explain: ["ไฟล์ทั่วไป (สร้างเอง/นำเข้า) สูงสุด 200,000 ช่อง — เกินแล้วไม่ตัดเงียบ ๆ แต่ถามก่อน · ผู้ดูแลที่มีสิทธิ์ \"ขยายเพดานชีต\" ตั้งเพดานรายไฟล์ได้ · รายงานจากระบบ (ยอดขาย/การเงิน/สต๊อก ฯลฯ) เปิดได้ใหญ่กว่า เพราะต้องใช้ประมวลผล", "Regular files (created/imported) hold up to 200,000 cells — beyond that you're asked instead of a silent cut · an admin with \"Raise sheet limit\" can set a per-file limit · system reports (sales/finance/stock…) can be bigger because they're needed for processing", "普通文件（自建/导入）最多 200,000 个单元格 — 超出时不会静默截断，而是先询问 · 拥有「提高工作表上限」权限的管理员可为单个文件设定上限 · 系统报表（销售/财务/库存等）因需处理可以更大"],
    },
    {
      q: ["อยากเปิดตารางจากหน้ายอดขายเพื่อแก้และใส่สูตรต่อในแอป ควรกดปุ่มไหน", "You want to take a sales report table and keep working on it with formulas in the app. Which button?", "想把销售报表的数据在应用内继续编辑并加公式，应点哪个按钮？"],
      choices: [
        ["ดาวน์โหลด Excel แล้วส่งในแชต", "Export Excel and send it in chat", "导出 Excel 后在聊天中发送"],
        ["เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开"],
        ["แชร์ลิงก์", "Share link", "分享链接"],
        ["พิมพ์ PDF", "Print PDF", "打印 PDF"],
      ],
      answer: 1,
      explain: ["ปุ่ม \"เปิดใน Excel ของแอป\" สร้างชีตงานจากข้อมูลชุดนั้นทันที แก้ ใส่สูตร แชร์ และดาวน์โหลดได้", "\"Open in app Excel\" turns that data into a sheet you can edit, add formulas to, share and download.", "「在应用 Excel 中打开」会立刻把数据变成可编辑、可加公式、可共享和下载的工作表。"],
    },
    {
      q: ["ช่อง D10 ต้องการผลรวมของ D2 ถึง D9 ควรพิมพ์อะไร", "D10 should total D2 to D9. What do you type?", "D10 要汇总 D2 到 D9，应输入什么？"],
      choices: [
        ["SUM D2-D9", "SUM D2-D9", "SUM D2-D9"],
        ["=SUM(D2:D9)", "=SUM(D2:D9)", "=SUM(D2:D9)"],
        ["=D2:D9", "=D2:D9", "=D2:D9"],
        ["+SUM[D2,D9]", "+SUM[D2,D9]", "+SUM[D2,D9]"],
      ],
      answer: 1,
      explain: ["สูตรต้องขึ้นต้นด้วย = และใช้ช่วงแบบ D2:D9", "Formulas start with = and ranges look like D2:D9.", "公式以 = 开头，区域写作 D2:D9。"],
    },
    {
      q: ["ระหว่างแก้ มีแถบเหลือง \"มีคนบันทึกไฟล์นี้หลังคุณเปิด\" หมายความว่าอะไร", "A yellow bar says \"Someone else saved this file after you opened it\". What does it mean?", "出现黄色提示「有人在您打开后保存了此文件」，意味着什么？"],
      choices: [
        ["ไฟล์เสีย ต้องนำเข้าใหม่", "The file is broken; re-import it", "文件损坏，需重新导入"],
        ["งานของคุณยังไม่ถูกบันทึก ต้องเลือกโหลดฉบับล่าสุดหรือบันทึกทับ", "Your changes aren't saved yet; choose Load latest or Overwrite", "您的修改尚未保存，需选择加载最新或覆盖"],
        ["ระบบรวมงานสองคนให้อัตโนมัติแล้ว", "The system merged both edits automatically", "系统已自动合并两人的修改"],
        ["ไม่ต้องทำอะไร", "Nothing to do", "无需操作"],
      ],
      answer: 1,
      explain: ["ระบบกันการทับกันเงียบ ๆ ด้วยเลขเวอร์ชัน — คุณต้องเลือกเองว่าจะเอาฉบับไหน", "Versions prevent silent overwrites — you decide which copy wins.", "版本号防止悄悄覆盖 — 由您决定保留哪一版。"],
    },
    {
      q: ["พนักงานมีสิทธิ์ sheet.apply แต่ไม่มีสิทธิ์ตั้งราคา (price.list) กด \"นำไปใช้กับระบบ\" แม่แบบราคา จะเกิดอะไร", "Someone has sheet.apply but no price.list permission and applies the price template. What happens?", "某人有 sheet.apply 但没有 price.list 权限，应用价格模板会怎样？"],
      choices: [
        ["ราคาเปลี่ยนทันที", "Prices change immediately", "价格立即更改"],
        ["ระบบไม่ยอมบันทึก เพราะต้องมีสิทธิ์ของข้อมูลปลายทางด้วย", "Saving is refused — the target data's permission is also required", "保存被拒绝 — 还需要目标数据的权限"],
        ["เปลี่ยนเฉพาะสาขาของตัวเอง", "Only their own branch changes", "只更改自己的门店"],
        ["ส่งไปรออนุมัติเสมอ", "It always goes for approval", "总是提交审批"],
      ],
      answer: 1,
      explain: ["การนำไปใช้ผ่านเส้นทางนำเข้าเดิมซึ่งตรวจสิทธิ์ของข้อมูลนั้นเอง ต้องมีทั้งสองสิทธิ์", "Applying goes through the original import route, which checks its own permission — both are needed.", "应用会经过原有导入流程，并校验其自身权限 — 两项权限都需要。"],
    },
    {
      q: ["ก่อนลากเติมสูตร =B2*$E$1 ลงไปหลายแถว ส่วน $E$1 จะเป็นอย่างไร", "You fill =B2*$E$1 down several rows. What happens to $E$1?", "将 =B2*$E$1 向下填充多行，$E$1 会怎样？"],
      choices: [
        ["เลื่อนเป็น E2, E3 ตาม", "It shifts to E2, E3…", "依次变为 E2、E3…"],
        ["คงเป็น $E$1 ทุกแถว ส่วน B2 เลื่อนเป็น B3, B4", "It stays $E$1 while B2 becomes B3, B4…", "保持 $E$1，而 B2 变为 B3、B4…"],
        ["กลายเป็น #REF!", "It becomes #REF!", "变成 #REF!"],
        ["สูตรถูกลบ", "The formula is removed", "公式被删除"],
      ],
      answer: 1,
      explain: ["$ ล็อกแถว/คอลัมน์ไว้ ส่วนที่ไม่ได้ล็อกจะเลื่อนตามตำแหน่งใหม่", "$ locks the row/column; unlocked parts follow the new position.", "$ 锁定行/列，未锁定部分随新位置移动。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนอัปเดตต้นทุนจากไฟล์ซัพพลายเออร์ผ่านชีตงาน", "Order the steps to update costs from a supplier file via sheets", "排列通过工作表用供应商文件更新成本的步骤"],
      items: [
        ["นำเข้าไฟล์ Excel ของซัพพลายเออร์", "Import the supplier's Excel file", "导入供应商的 Excel 文件"],
        ["กด \"นำไปใช้กับระบบ\" แล้วเลือกแม่แบบต้นทุน", "Press \"Apply to system\" and pick the Costs template", "点「应用到系统」并选择成本模板"],
        ["จับคู่คอลัมน์ SKU และต้นทุนใหม่", "Map the SKU and new cost columns", "映射 SKU 和新成本列"],
        ["ตรวจ SKU ไม่พบ / ซ้ำ / เดิม → ใหม่", "Review unknown / duplicate SKUs and old → new", "检查未知/重复 SKU 及原 → 新"],
        ["ใส่เหตุผลแล้วยืนยันบันทึก", "Enter a reason and confirm", "填写原因并确认保存"],
      ],
      explain: ["นำเข้า → เลือกแม่แบบ → จับคู่ → ตรวจ → ยืนยันพร้อมเหตุผล (ย้อนกลับทั้งชุดได้ภายหลัง)", "Import → template → map → review → confirm with a reason (the batch can be undone later).", "导入 → 模板 → 映射 → 检查 → 填原因确认（之后可整批撤销）。"],
    },
    {
      q: ["เพื่อนร่วมทีมแก้ช่อง B5 ผิดเมื่อชั่วโมงก่อน และหลังจากนั้นมีคนแก้ช่องอื่นอีกหลายครั้ง ถ้าอยากคืนเฉพาะ B5 ควรทำอย่างไร", "A teammate changed B5 wrongly an hour ago and others edited other cells afterwards. How do you put back only B5?", "同事一小时前改错了 B5，之后其他人又改了别的单元格。只想恢复 B5 应该怎么做？"],
      choices: [
        ["กู้คืนทั้งไฟล์เป็นเวอร์ชันเมื่อชั่วโมงก่อน", "Restore the whole file to the version from an hour ago", "把整个文件恢复到一小时前的版本"],
        ["เปิด ประวัติ → หาการแก้ B5 → กด \"ย้อนช่องนี้\"", "Open History → find the B5 change → press \"Revert cell\"", "打开 历史 → 找到 B5 的修改 → 点「撤销此单元格」"],
        ["กด Ctrl+Z ไปเรื่อย ๆ", "Keep pressing Ctrl+Z", "一直按 Ctrl+Z"],
        ["ลบไฟล์แล้วนำเข้าใหม่", "Delete the file and import it again", "删除文件后重新导入"],
      ],
      answer: 1,
      explain: ["\"ย้อนช่องนี้\" คืนเฉพาะช่องนั้น การแก้ของคนอื่นยังอยู่ครบ และบันทึกเป็นเวอร์ชันใหม่ \"ย้อนโดย <ชื่อ>\" — กู้คืนทั้งไฟล์จะทำให้งานของคนอื่นหายไปด้วย", "\"Revert cell\" restores just that cell, keeps everyone else's edits, and is saved as a new version \"reverted by <name>\" — restoring the whole file would also undo the others' work.", "「撤销此单元格」只恢复该单元格，保留其他人的修改，并保存为新版本「由<姓名>撤销」— 恢复整个文件会连他人的工作一起撤销。"],
    },
    {
      q: ["กด \"ย้อนการแก้ครั้งนี้\" แล้วระบบเตือนว่า \"มี 2 รายการที่ถูกแก้ต่อหลังจากนั้น\" หมายความว่าอะไร", "You press \"Revert this save\" and get \"2 items changed again later\". What does it mean?", "点「撤销此次修改」后提示「有 2 项之后被修改」，意味着什么？"],
      choices: [
        ["ระบบลบประวัติ 2 รายการนั้นไปแล้ว", "The system deleted those 2 history entries", "系统已删除这 2 条历史"],
        ["มีคนแก้ 2 ช่องนั้นต่อหลังการบันทึกครั้งนั้น — เลือก \"ข้ามรายการที่ชน\" เพื่อคงค่าล่าสุด หรือ \"บังคับย้อน\" เพื่อทับ", "Someone edited those 2 cells after that save — choose \"Skip conflicts\" to keep the latest values or \"Force\" to overwrite them", "那次保存之后有人又改了这 2 个单元格 — 选「跳过冲突」保留最新值，或「强制」覆盖"],
        ["ไฟล์เสีย ต้องนำเข้าใหม่", "The file is broken; re-import it", "文件损坏，需重新导入"],
        ["ต้องเป็นเจ้าของกิจการเท่านั้นจึงย้อนได้", "Only the business owner can revert", "只有企业主才能撤销"],
      ],
      answer: 1,
      explain: ["การย้อนไม่ทับงานที่คนอื่นแก้ต่อเงียบ ๆ — ต้องเลือกเอง และทุกการย้อนเป็นเวอร์ชันใหม่ ไม่มีอะไรถูกลบ", "Reverting never silently overwrites later work — you choose, and every revert is a new version; nothing is deleted.", "撤销不会悄悄覆盖之后的修改 — 由您选择，且每次撤销都是新版本，不会删除任何内容。"],
    },
    {
      q: ["ต้องการให้รหัสสินค้า 000123 แสดงเลข 0 นำหน้าครบ 6 หลัก ควรทำอย่างไร", "You want product code 000123 to keep its leading zeros (6 digits). What should you do?", "想让商品编码 000123 保留 6 位前导零，应怎么做？"],
      choices: [
        ["พิมพ์ช่องว่างนำหน้า", "Type a space in front", "在前面输入空格"],
        ["ตั้งรูปแบบตัวเลขกำหนดเอง 000000 (หรือรูปแบบข้อความ)", "Use the custom number format 000000 (or the Text format)", "使用自定义数字格式 000000（或文本格式）"],
        ["ใช้สูตร =ROUND(A2,6)", "Use =ROUND(A2,6)", "使用 =ROUND(A2,6)"],
        ["ทำไม่ได้ใน Excel ของแอป", "It can't be done in the app", "应用内无法做到"],
      ],
      answer: 1,
      explain: ["รหัส 000000 บังคับให้แสดง 6 หลักโดยเติม 0 ข้างหน้า ค่าจริงยังเป็นตัวเลข 123 ใช้คำนวณได้", "The code 000000 forces 6 digits padded with zeros; the stored value is still the number 123", "代码 000000 强制显示 6 位并补零，实际值仍是数字 123"],
    },
    {
      q: ["ตั้งตรวจสอบข้อมูล \"จำนวนเต็ม 0–100\" แบบการแจ้งเตือน \"หยุด\" แล้วมีคนพิมพ์ 500 จะเกิดอะไรขึ้น", "A cell has validation \"Whole number 0–100\" with a \"Stop\" alert and someone types 500. What happens?", "单元格设置了“整数 0–100”验证且警告为“停止”，有人输入 500 会怎样？"],
      choices: [
        ["บันทึก 500 ได้ตามปกติ", "500 is saved normally", "正常保存 500"],
        ["ระบบเปลี่ยนเป็น 100 ให้เอง", "It is changed to 100 automatically", "自动改为 100"],
        ["ขึ้นข้อความเตือนและไม่บันทึก ต้องแก้ใหม่หรือยกเลิก", "An alert appears and it is not saved — retry or cancel", "弹出警告且不保存 — 需重试或取消"],
        ["ไฟล์ถูกล็อกทั้งไฟล์", "The whole file gets locked", "整个文件被锁定"],
      ],
      answer: 2,
      explain: ["\"หยุด\" ไม่ยอมรับค่าที่ผิดกฎ · \"คำเตือน\" จะถามก่อน · \"ข้อมูล\" แค่แจ้งแล้วบันทึก", "\"Stop\" rejects invalid values · \"Warning\" asks first · \"Information\" only notifies and keeps the value", "“停止”拒绝无效值 ·“警告”会先询问 ·“信息”仅提示并保留"],
    },
    {
      q: ["อยากให้ยอดขาย 10 อันดับสูงสุดในคอลัมน์ถูกระบายสีอัตโนมัติ และเปลี่ยนเองเมื่อข้อมูลเปลี่ยน ใช้อะไร", "You want the top 10 sales values in a column coloured automatically, updating when data changes. What do you use?", "希望列中销售额前 10 名自动着色并随数据更新，应使用什么？"],
      choices: [
        ["ระบายสีพื้นด้วยมือทีละช่อง", "Fill each cell by hand", "逐个手动填充颜色"],
        ["จัดรูปแบบตามเงื่อนไข → มากสุด 10 อันดับ", "Conditional formatting → Top 10 items", "条件格式 → 前 10 项"],
        ["เรียงข้อมูลแล้วใส่สีแถวบน", "Sort and colour the top rows", "排序后给前几行着色"],
        ["ใส่หมายเหตุในช่อง", "Add a note to the cells", "给单元格添加注释"],
      ],
      answer: 1,
      explain: ["กฎ \"มากสุด N อันดับ\" คำนวณใหม่ทุกครั้งที่ข้อมูลเปลี่ยน · จัดการลำดับกฎได้ที่ \"จัดการกฎ\"", "The \"Top N\" rule recalculates whenever data changes · reorder rules in \"Manage rules\"", "“前 N 项”规则会随数据变化重新计算 · 可在“管理规则”中调整顺序"],
    },
    {
      q: ["แทนที่คำว่า \"BKK\" เป็น \"กรุงเทพ\" เฉพาะช่องที่มีแค่คำนั้นทั้งช่อง (ไม่แตะ \"BKK-01\") ต้องติ๊กตัวเลือกใด", "Replace \"BKK\" with \"Bangkok\" only where the whole cell is exactly that word (leave \"BKK-01\" alone). Which option?", "只在整个单元格恰好为“BKK”时替换为“曼谷”（不影响“BKK-01”），应勾选哪个选项？"],
      choices: [
        ["ตรงตัวพิมพ์", "Match case", "区分大小写"],
        ["ตรงทั้งช่อง", "Match entire cell", "单元格匹配"],
        ["ค้นทั้งไฟล์", "Search the whole workbook", "在整个工作簿中查找"],
        ["ใช้ * แทนตัวอักษร", "Use * as a wildcard", "使用 * 通配符"],
      ],
      answer: 1,
      explain: ["\"ตรงทั้งช่อง\" เปลี่ยนเฉพาะช่องที่ค่าทั้งหมดตรงคำค้น · \"แทนที่ทั้งหมด\" บอกจำนวนที่เปลี่ยน และ Ctrl+Z ย้อนได้", "\"Match entire cell\" changes only cells whose whole value matches · \"Replace all\" reports the count and Ctrl+Z undoes it", "“单元格匹配”只修改整个值匹配的单元格 ·“全部替换”会显示数量，Ctrl+Z 可撤销"],
    },
    {
      q: ["ใช้ \"ลบรายการซ้ำ\" แล้วติ๊กเฉพาะคอลัมน์ \"รหัสลูกค้า\" ผลคืออะไร", "You run \"Remove duplicates\" ticking only the \"Customer code\" column. What is the result?", "执行“删除重复项”且只勾选“客户编码”列，结果是什么？"],
      choices: [
        ["ลบทุกแถวที่มีรหัสลูกค้า", "Every row with a customer code is deleted", "删除所有带客户编码的行"],
        ["แถวที่รหัสลูกค้าซ้ำจะเหลือแถวแรกแถวเดียว และระบบบอกว่าลบกี่แถว", "Rows with a repeated customer code keep only the first one, and it reports how many were removed", "客户编码重复的行只保留第一行，并显示删除数量"],
        ["ลบเฉพาะคอลัมน์รหัสลูกค้า", "Only the customer code column is deleted", "只删除客户编码列"],
        ["รวมยอดของแถวที่ซ้ำ", "Sums the duplicate rows", "汇总重复行"],
      ],
      answer: 1,
      explain: ["ระบบเทียบเฉพาะคอลัมน์ที่ติ๊ก เก็บแถวแรก ลบแถวที่ซ้ำ แล้วแจ้ง \"ลบ X แถว · เหลือ Y แถว\" (ย้อนได้ด้วย Ctrl+Z)", "Only ticked columns are compared; the first row is kept, duplicates removed, and it reports \"removed X · Y remain\" (Ctrl+Z undoes it)", "只比较勾选的列，保留第一行、删除重复行，并提示“删除 X 行 · 保留 Y 行”（Ctrl+Z 可撤销）"],
    },
    {
      q: ["ตั้งชื่อช่วง ยอดขาย = Data!$D$2:$D$500 แล้ว สูตรใดถูกต้อง", "After defining the name Sales = Data!$D$2:$D$500, which formula is correct?", "定义名称 Sales = Data!$D$2:$D$500 后，哪个公式正确？"],
      choices: [
        ["=SUM(\"ยอดขาย\")", "=SUM(\"Sales\")", "=SUM(\"Sales\")"],
        ["=SUM(ยอดขาย)", "=SUM(Sales)", "=SUM(Sales)"],
        ["=SUM(Data!ยอดขาย:D500)", "=SUM(Data!Sales:D500)", "=SUM(Data!Sales:D500)"],
        ["=ยอดขาย()", "=Sales()", "=Sales()"],
      ],
      answer: 1,
      explain: ["ใช้ชื่อแทนช่วงได้ตรง ๆ โดยไม่ใส่เครื่องหมายคำพูด · จัดการชื่อที่แท็บสูตร → จัดการชื่อ", "Use the name directly in place of the range, without quotes · manage names in Formulas → Name manager", "直接用名称代替区域，不加引号 · 在 公式 → 名称管理器 中管理"],
    },
    {
      q: ["ป้องกันชีตแล้ว แต่ต้องการให้พนักงานกรอกได้เฉพาะคอลัมน์ \"จำนวนนับ\" ต้องทำอะไร", "The sheet will be protected, but staff must still fill in the \"Counted\" column. What do you do?", "工作表要受保护，但员工仍需填写“盘点数”列，应怎么做？"],
      choices: [
        ["แชร์แบบดูอย่างเดียว", "Share as view-only", "以仅查看方式共享"],
        ["ปลดล็อกช่องคอลัมน์นั้นก่อน แล้วค่อยป้องกันชีต", "Unlock that column's cells first, then protect the sheet", "先解锁该列单元格，再保护工作表"],
        ["ซ่อนคอลัมน์อื่นทั้งหมด", "Hide all other columns", "隐藏所有其他列"],
        ["ป้องกันโครงสร้างไฟล์", "Protect the workbook structure", "保护工作簿结构"],
      ],
      answer: 1,
      explain: ["เมื่อป้องกันชีต ทุกช่องถูกล็อก ยกเว้นช่องที่ \"ปลดล็อก\" ไว้ (มุมมอง → ปลดล็อกช่อง หรือ จัดรูปแบบเซลล์ → การป้องกัน)", "Protecting locks every cell except those marked unlocked (View → Unlock cells, or Format cells → Protection)", "保护后所有单元格被锁定，事先“解锁”的除外（视图 → 解锁单元格，或 设置单元格格式 → 保护）"],
    },
    {
      q: ["ในคอลัมน์ \"ผู้รับผิดชอบ\" อยากเลือกคนจากรายชื่อพนักงานพร้อมรูป แทนการพิมพ์ชื่อเอง ทำอย่างไร", "In the \"Owner\" column you want to pick people from the staff directory with avatars instead of typing names. How?", "在“负责人”列中想从员工目录（带头像）选人，而不是手动输入，怎么做？"],
      choices: [
        ["พิมพ์ @ ในช่อง (หรือตั้งชนิดคอลัมน์เป็นบุคคล) แล้วค้นชื่อและเลือก", "Type @ in the cell (or set the column type to Person), then search and pick", "在单元格输入 @（或将列类型设为人员），然后搜索并选择"],
        ["คัดลอกชื่อจากแชตมาวาง", "Copy names from chat and paste", "从聊天复制姓名粘贴"],
        ["ใช้สูตร =PERSON()", "Use =PERSON()", "使用 =PERSON()"],
        ["ใส่รูปภาพลงในช่อง", "Insert pictures into the cells", "在单元格插入图片"],
      ],
      answer: 0,
      explain: ["@ เปิดตัวเลือกคนแบบ Lark ค้นได้จากชื่อ ชื่อเล่น อีเมล หรือรหัส · ช่องแสดงเป็นชิปรูป + ชื่อ ส่วนสูตร กรอง เรียง และไฟล์ .xlsx เห็นเป็นชื่อธรรมดา", "@ opens a Lark-style people picker searchable by name, nickname, email or code · the cell shows avatar chips while formulas, filters, sorting and the .xlsx see plain names", "@ 打开 Lark 式选人框，可按姓名、昵称、邮箱或工号搜索 · 单元格显示头像标签，公式、筛选、排序和 .xlsx 看到普通姓名"],
    },
    {
      q: ["คอลัมน์ \"เสร็จแล้ว\" ตั้งชนิดเป็นช่องติ๊ก อยากนับว่ามีกี่งานที่ติ๊กแล้ว สูตรใดถูก", "The \"Done\" column is a Checkbox type. Which formula counts the ticked tasks?", "“已完成”列为复选框类型，哪个公式统计已勾选的任务？"],
      choices: [
        ["=COUNTIF(D2:D100,TRUE)", "=COUNTIF(D2:D100,TRUE)", "=COUNTIF(D2:D100,TRUE)"],
        ["=COUNTIF(D2:D100,\"☑\")", "=COUNTIF(D2:D100,\"☑\")", "=COUNTIF(D2:D100,\"☑\")"],
        ["=SUM(D2:D100)", "=SUM(D2:D100)", "=SUM(D2:D100)"],
        ["นับไม่ได้ เพราะเป็นรูปช่องติ๊ก", "It can't be counted because it's an icon", "无法统计，因为是图标"],
      ],
      answer: 0,
      explain: ["ช่องติ๊กเก็บค่า TRUE/FALSE จริง จึงใช้ COUNTIF/IF ได้ตามปกติ และไฟล์ .xlsx ได้ค่า TRUE/FALSE", "Checkboxes store real TRUE/FALSE values, so COUNTIF/IF work normally and the .xlsx gets TRUE/FALSE", "复选框存储真实的 TRUE/FALSE，因此 COUNTIF/IF 可正常使用，.xlsx 中也是 TRUE/FALSE"],
    },
    {
      q: ["คุณกับเพื่อนแก้ชีตที่แชร์พร้อมกัน เพื่อนแทรกแถวใหม่ไว้เหนือแถว 3 ขณะที่คุณพิมพ์ค่าในช่อง A10 อยู่ ค่าของคุณจะไปอยู่ที่ไหน", "You and a colleague co-edit a shared sheet. They insert a row above row 3 while you type into A10. Where does your value end up?", "您与同事协同编辑共享表。对方在第 3 行上方插入一行，同时您在 A10 输入值。您的值最终在哪里？"],
      choices: [
        ["A10 เสมอ ทับข้อมูลที่เลื่อนลงมา", "Always A10, overwriting the shifted data", "始终在 A10，覆盖下移的数据"],
        ["A11 — ระบบเลื่อนการแก้ของคุณตามแถวที่แทรก ข้อมูลไม่ทับกัน", "A11 — the system shifts your edit with the inserted row, nothing is overwritten", "A11 — 系统随插入行移动您的修改，不会覆盖"],
        ["การแก้ของคุณหาย ต้องพิมพ์ใหม่", "Your edit is lost and must be retyped", "您的修改丢失，需重新输入"],
        ["ระบบล็อกไฟล์ไม่ให้แก้จนกว่าเพื่อนจะเสร็จ", "The file is locked until your colleague finishes", "文件被锁定直到同事完成"],
      ],
      answer: 1,
      explain: ["เซิร์ฟเวอร์เรียงลำดับการแก้และเลื่อนตำแหน่งการแก้ที่เกิดพร้อมกันตามการแทรก/ลบแถว — แถวเดิมของคุณ (แถว 10) เลื่อนเป็น 11 ทุกเครื่องจึงเห็นตรงกัน", "The server orders the edits and shifts concurrent edits with row inserts/deletes — your original row 10 became row 11, so every screen matches.", "服务器为修改排序，并随插入/删除行调整同时发生的修改 — 原第 10 行变为第 11 行，所有屏幕一致。"],
    },
    {
      q: ["ในชีตแม่แบบตั้งราคา คุณให้ \"AI ช่วยทำ\" จัดรูปแบบคอลัมน์ SKU ให้ถูกต้อง ข้อใดถูก", "In a price template sheet you ask \"AI assist\" to clean the SKU column. Which is true?", "在定价模板表中，您让「AI 助手」整理 SKU 列。哪项正确？"],
      choices: [
        ["AI แก้ชีตและอัปเดตราคาในระบบให้ทันที", "The AI edits the sheet and updates system prices immediately", "AI 立即修改表格并更新系统价格"],
        ["AI แสดงตัวอย่าง เดิม → ใหม่ คุณกดใช้เอง ประวัติบันทึกว่า AI ช่วย (โดยคุณ) และราคายังต้องกด \"นำไปใช้กับระบบ\" ผ่านหน้าตรวจเดิม", "The AI shows a before → after preview; you apply it yourself, history logs \"AI assist (by you)\", and prices still need \"Apply to system\" through the usual review", "AI 先显示原 → 新预览，由您应用，历史记录「AI 助手（由您）」，价格仍需通过原有审核「应用到系统」"],
        ["AI เพิ่มคอลัมน์ใหม่แทรกกลางตารางแม่แบบได้", "The AI can insert a new column in the middle of the template", "AI 可以在模板中间插入新列"],
        ["AI ส่งเบอร์โทรลูกค้าทุกคนไปด้วยเสมอ", "The AI always receives every customer phone number", "AI 总会收到所有客户电话"],
      ],
      answer: 1,
      explain: ["AI ตอบเป็นข้อเสนอให้ดูก่อนเสมอ ไม่มีอะไรบันทึกเอง · คอลัมน์แม่แบบล็อก (เพิ่มได้แค่คอลัมน์ช่วยทางขวา) · ข้อมูลส่วนบุคคลถูกปิดบังก่อนส่ง · การเข้าระบบยังผ่านหน้าตรวจเดิม", "The AI only proposes — nothing is saved until you apply. Template columns are locked (helper columns only on the right), personal data is masked before sending, and system changes still go through the usual review.", "AI 只提出建议，应用前不会保存。模板列锁定（仅可在右侧加辅助列），个人信息发送前隐去，系统更改仍经原有审核。"],
    },
    {
      q: ["คุณเปิดยอดขายใน Excel ของแอป แถบบนขึ้น “แก้ได้บางคอลัมน์” คอลัมน์ “สถานะติดตาม” (เพิ่มเอง) มี ✎ ส่วนยอดเงินมี 🔒 และคุณมีสิทธิ์แค่ “เฉพาะบิลที่ตัวเองขาย” ถ้าแก้ยอดเงินบางแถว แก้สถานะติดตามของบิลคนอื่น และแทรกแถวบิลใหม่เอง แล้วกดนำไปใช้ จะเกิดอะไรขึ้น", "You open Sales in app Excel: the bar says “Some columns editable”, the custom column “Follow-up” has ✎ and amounts show 🔒, and you only have “own bills only”. You edit some amounts, change Follow-up on someone else's bill and insert a new bill row, then apply. What happens?", "在应用 Excel 中打开销售：显示“部分列可改”，自定义列“跟进状态”有 ✎，金额显示 🔒，您只有“仅自己的账单”权限。若改了金额、改了他人账单的跟进状态并插入新账单行后应用，会怎样？"],
      choices: [
        ["ระบบบันทึกทุกอย่างตามชีต รวมยอดเงินด้วย", "Everything is saved as in the sheet, including amounts", "全部按表格保存，包括金额"],
        ["ยอดเงินไม่ถูกส่งเข้าระบบเลย (ข้อมูลบิลจริงล็อก) · พรีวิวขึ้นบิลของคนอื่นเป็น “แก้ได้เฉพาะรายการที่คุณบันทึก/ขายเอง” และแถวที่แทรกเป็น “ไม่ได้มาจากข้อมูลที่เปิด” — ต้องแก้ให้หมดก่อน ปุ่มยืนยันจึงกดได้", "Amounts are never sent (real bill data is locked) · the preview flags the other person's bill as “only records you created/sold” and the inserted row as “not from the opened data” — fix them before the confirm button works", "金额不会写入（真实账单锁定）· 预览将他人账单标为“只能修改您自己录入/销售的记录”，插入行标为“不来自打开的数据” — 全部修正后才能确认"],
        ["ระบบข้ามแถวที่ไม่มีสิทธิ์แล้วบันทึกส่วนที่เหลือเงียบ ๆ", "Rows without rights are silently skipped and the rest saved", "无权限的行被悄悄跳过，其余保存"],
        ["ชีตถูกลบเพราะแก้ข้อมูลบิลจริง", "The sheet is deleted for editing real bill data", "因修改真实账单数据，表格被删除"],
      ],
      answer: 1,
      explain: ["ชีตจากยอดขายผูกคอลัมน์ที่แก้ได้ (✎) และบิลในชุดไว้ตั้งแต่ตอนเปิดที่เซิร์ฟเวอร์ · ยอดเงิน/สินค้า/สาขาไม่มีทางกลับเข้าระบบ · สิทธิ์ตรวจรายบิล (สาขา/แบรนด์ที่เห็น + เฉพาะบิลตัวเอง) และแถวที่ไม่ได้มาจากข้อมูลที่เปิดถือว่าผิด — นำไปใช้ได้เมื่อไม่มีข้อผิดเลย ไม่มีการข้ามเงียบ", "Sales sheets bind the editable (✎) columns and the opened bills on the server at open time · amounts/items/branch can never go back · rights are checked per bill (visible branches/brands + own bills only) and rows not from the opened data are errors — apply only works with zero errors, nothing is skipped silently", "销售表在打开时由服务器绑定可改列（✎）与账单 · 金额/商品/门店永不回写 · 按单检查权限（可见门店/品牌 + 仅自己账单），非打开数据的行为错误 — 无错误才能应用，不会悄悄跳过"],
    },
    {
      q: ["ชีตที่เปิดจากรายงาน “การเงิน” แถบบนขึ้น “ภาพนิ่ง ดูอย่างเดียว · แก้ในชีตได้แต่ไม่กระทบระบบ” ข้อใดถูก", "A sheet opened from the Finance report shows “Snapshot · edits stay in this sheet, never the system”. Which is true?", "从“财务”报表打开的表格显示“快照 · 修改只在表内，不影响系统”。哪项正确？"],
      choices: [
        ["แก้ตัวเลขแล้วกด “นำไปใช้กับระบบ” เพื่อปรับยอดเงิน", "Edit numbers and press “Apply to system” to adjust money", "修改数字后点“应用到系统”调整金额"],
        ["ใช้ชีตเป็นสำเนาทำงาน ใส่สูตร แชร์ ดาวน์โหลดได้ แต่ไม่มีปุ่มนำไปใช้ และแม้ผูกแม่แบบราคา/ต้นทุนก็ถูกปฏิเสธ — ยอดเงินจากบิลจริงแก้ไม่ได้", "Use it as a working copy — formulas, share, download — but there's no apply button and even binding a price/cost template is refused; amounts from real bills can't be changed", "可作为工作副本使用 — 公式、共享、下载 — 但没有应用按钮，绑定价格/成本模板也会被拒绝；真实账单金额无法修改"],
        ["แก้ไม่ได้เลยแม้แต่ในชีต", "It can't be edited at all, even in the sheet", "表内也完全不能改"],
        ["ระบบรีเฟรชตัวเลขในชีตทุก 5 นาที", "The system refreshes the numbers every 5 minutes", "系统每 5 分钟刷新数字"],
      ],
      answer: 1,
      explain: ["ทะเบียนที่มาของชีตกำหนดว่า การเงิน/ยอดขาย/คืนสินค้า/คูปอง/สมุดสต๊อก/ค่าคอม/เอกสาร/โอนย้าย เป็นภาพนิ่ง — ชีตยังแก้ได้เพื่อทำงานต่อ แต่เซิร์ฟเวอร์ไม่ยอมให้นำไปใช้หรือผูกแม่แบบจากไฟล์นี้", "The sheet-source registry marks finance/sales/returns/coupons/stock ledger/commission/documents/transfers as snapshots — still editable for your own work, but the server refuses applying or binding a template from them", "表格来源登记将财务/销售/退货/优惠券/库存账/佣金/单据/调拨标为快照 — 仍可在表内工作，但服务器拒绝从中应用或绑定模板"],
    },
  ],
};
