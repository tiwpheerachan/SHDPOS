import type { QuizBank } from "./types";

// ข้อสอบมาตรฐาน — งานหลังร้าน (เอกสาร · ส่วนลด · ปิดงวด · EDC · บิลรอปิด · งาน · อนุมัติ · บันทึกการแก้ไข · audit)
export const BANK: QuizBank = {
  "ops-documents": [
    {
      q: ["ลูกค้ามาขอสำเนาใบลดหนี้ แต่จำได้แค่เลขบิลขายเดิม ควรทำอย่างไรในศูนย์เอกสาร", "A customer wants a credit-note copy but only remembers the original bill number. What do you do in the Document Center?", "客户要贷记单副本，但只记得原销售单号。在单据中心该怎么做？"],
      choices: [
        ["บอกลูกค้าว่าหาไม่ได้ ต้องมีเลขใบลดหนี้", "Tell them it can't be found without the credit-note number", "告诉客户没有贷记单号就查不到"],
        ["เลือกประเภท “ลดหนี้” แล้วค้นด้วยเลขบิลขายเดิม", "Pick the “Credit” type and search by the original bill number", "选择「贷记」类型，用原销售单号搜索"],
        ["ไปเปิดหน้าขายแล้วพิมพ์ใบเสร็จใหม่", "Go to the sell screen and reprint a receipt", "去销售页重新打印小票"],
        ["ดาวน์โหลด CSV ทั้งหมดแล้วไล่หาเอง", "Download the full CSV and search by hand", "下载全部 CSV 手动查找"],
      ],
      answer: 1,
      explain: ["ใบลดหนี้เก็บเลขบิลต้นทางไว้ในช่อง “ลูกค้า / ปลายทาง” จึงค้นด้วยเลขบิลเดิมได้เลย", "Credit notes store the original bill number in the “Party” column, so you can search by it directly.", "贷记单在「客户/目的」栏保存原单号，可直接用它搜索。"],
    },
    {
      q: ["ใบโอนย้ายในศูนย์เอกสารแสดงยอดเงินเป็น “—” แปลว่าอะไร", "Transfers show “—” as the amount in the Document Center. What does that mean?", "单据中心里调拨单金额显示「—」，表示什么？"],
      choices: [
        ["ใบโอนผิดพลาด ต้องลบทิ้ง", "The transfer is broken and must be deleted", "调拨单出错需删除"],
        ["ยังไม่ได้อนุมัติ", "It hasn't been approved yet", "尚未审批"],
        ["ใบโอนย้ายไม่มียอดเงิน เป็นเรื่องปกติ", "Transfers have no amount — that's normal", "调拨单本身没有金额，属正常"],
        ["ต้องสิทธิ์การเงินจึงเห็นยอด", "You need finance permission to see the amount", "需要财务权限才能看到金额"],
      ],
      answer: 2,
      explain: ["ใบโอนย้ายเป็นการย้ายของ ไม่ใช่การขาย จึงไม่มียอดเงินและแสดง “—”", "A transfer moves goods, it isn't a sale, so it has no amount and shows “—”.", "调拨是移动货物而非销售，因此没有金额，显示「—」。"],
    },
    {
      q: ["ต้องการส่งไฟล์เฉพาะใบเสร็จของเดือนนี้ให้บัญชี โดยไม่เอาคอลัมน์สถานะ ทำอย่างไรเร็วที่สุด", "You need to send accounting only receipts, without the status column. Fastest way?", "要只把小票发给财务，且不含状态列，最快的方法是？"],
      choices: [
        ["กรองประเภท “ใบเสร็จ” ซ่อนคอลัมน์สถานะใน “คอลัมน์” แล้วกด CSV", "Filter “Receipt”, hide Status in “Columns”, then click CSV", "筛选「小票」，在「列」中隐藏状态，再点 CSV"],
        ["กด CSV ทั้งหมดแล้วลบเองใน Excel", "Export everything to CSV and delete rows in Excel", "全部导出 CSV 再在 Excel 中删除"],
        ["จับภาพหน้าจอทีละหน้า", "Take screenshots page by page", "逐页截图"],
        ["ขอให้ผู้ดูแลระบบดึงข้อมูลให้", "Ask an admin to pull the data", "请管理员导出数据"],
      ],
      answer: 0,
      explain: ["CSV/PDF ดาวน์โหลดเฉพาะรายการที่กรองอยู่และคอลัมน์ที่แสดงอยู่ จึงกรองและซ่อนคอลัมน์ก่อนได้เลย", "CSV/PDF export only the filtered rows and visible columns, so filter and hide first.", "CSV/PDF 只导出当前筛选的行和可见列，先筛选并隐藏列即可。"],
    },
    {
      q: ["ศูนย์เอกสารแสดงเอกสารของสาขาไหนบ้าง", "Which branches' documents does the Document Center show?", "单据中心显示哪些门店的单据？"],
      choices: [
        ["ทุกสาขาในบริษัทเสมอ", "Always every branch in the company", "始终显示公司所有门店"],
        ["เฉพาะสาขาที่ล็อกอินอยู่ตอนนี้", "Only the branch you're logged into", "仅当前登录门店"],
        ["เฉพาะสาขาหลักของแบรนด์", "Only the brand's main branch", "仅品牌主店"],
        ["สาขาที่คุณมีสิทธิ์มองเห็น", "The branches you're allowed to see", "你有权限查看的门店"],
      ],
      answer: 3,
      explain: ["หน้านี้กรองตามสาขาที่คุณมีสิทธิ์ (ใบโอนแสดงถ้าต้นทางหรือปลายทางเป็นสาขาของคุณ)", "It filters to branches you can access (a transfer shows if either end is yours).", "页面按你有权限的门店筛选（调拨单只要调出或调入是你的门店即显示）。"],
    },
  ],

  "ops-discounts": [
    {
      q: ["อยากรู้ว่าบิลไหนใช้รหัสคูปอง SUMMER10 บ้าง ทำอย่างไร", "You want every bill that used coupon code SUMMER10. How?", "想找出所有使用优惠码 SUMMER10 的单据，怎么做？"],
      choices: [
        ["เปิดทีละบิลในหน้ายอดขาย", "Open bills one by one on the Sales page", "在销售页逐单打开"],
        ["พิมพ์ SUMMER10 ในช่องค้นหาเลขบิล/รหัสคูปอง", "Type SUMMER10 in the bill/coupon search box", "在单号/优惠码搜索框输入 SUMMER10"],
        ["กรองที่มา “ของแถม”", "Filter source “Gifts”", "筛选来源「赠品」"],
        ["ไปหน้าศูนย์เอกสาร", "Go to the Document Center", "去单据中心"],
      ],
      answer: 1,
      explain: ["ช่องค้นหาในหน้าประวัติส่วนลดค้นได้ทั้งเลขบิลและรหัสคูปอง/รหัสโปร", "The discount-history search matches both bill numbers and coupon/promo codes.", "折扣记录的搜索同时匹配单号和优惠码/促销码。"],
    },
    {
      q: ["ในรายละเอียดบิล ช่อง “ที่ส่งไป JST” ขึ้น ⚠ สีแดง หมายถึงอะไร", "In a bill's details, “Sent to JST” shows a red ⚠. What does it mean?", "单据详情中「已发送到 JST」显示红色 ⚠，表示什么？"],
      choices: [
        ["ส่วนลดที่ส่งไป JST ไม่ตรงกับที่ระบบเราคำนวณ ต้องตามแก้", "The discount sent to JST doesn't match our calculation — follow up", "发到 JST 的折扣与本系统计算不一致，需跟进"],
        ["บิลถูกยกเลิกแล้ว", "The bill was voided", "单据已作废"],
        ["ลูกค้าใช้แต้มเกินสิทธิ์", "The customer redeemed too many points", "客户积分使用超限"],
        ["JST ยังไม่เปิดใช้งาน", "JST isn't enabled", "JST 未启用"],
      ],
      answer: 0,
      explain: ["ระบบเทียบ lineDiscount/billDiscount ที่ส่งจริงกับค่าที่ควรเป็น ✓ เขียว = ตรง · ⚠ แดง = ไม่ตรง", "It compares the lineDiscount/billDiscount actually sent with the expected values: green ✓ = match, red ⚠ = mismatch.", "系统对比实际发送的 lineDiscount/billDiscount 与应为值：绿色 ✓ = 一致，红色 ⚠ = 不一致。"],
    },
    {
      q: ["ผู้จัดการสงสัยว่าพนักงานให้ส่วนลดท้ายบิลเยอะผิดปกติ ควรกรองที่มาแบบไหน", "A manager suspects staff give too many bill-level discounts. Which source filter?", "经理怀疑员工整单折扣过多，应选哪个来源筛选？"],
      choices: [
        ["คูปอง/แคมเปญ", "Coupon/campaign", "优惠券/活动"],
        ["ใช้แต้ม", "Points redeemed", "积分抵扣"],
        ["ส่วนลดท้ายบิล", "Bill discount", "整单折扣"],
        ["โปรรายสินค้า", "Product promo", "商品促销"],
      ],
      answer: 2,
      explain: ["ส่วนลดท้ายบิลคือส่วนลดที่พนักงานให้เองทั้งบิล คอลัมน์ “ผู้ให้ส่วนลด” บอกชื่อพนักงานและผู้อนุมัติ", "Bill discount is the one staff give manually on the whole bill; “Given by” shows the cashier and approver.", "整单折扣是员工手动给整单的折扣，「折扣给予人」显示收银员和审批人。"],
    },
    {
      q: ["บิลขึ้นว่า “บิลนี้ไม่ได้ส่งคลังกลาง (สาขายังไม่ผูก)” ควรเข้าใจว่าอย่างไร", "A bill says “Not sent to central warehouse (branch not linked)”. What does it mean?", "单据显示「未发送到中央仓（门店未绑定）」，应如何理解？"],
      choices: [
        ["บิลหาย ต้องขายใหม่", "The bill is lost and must be re-sold", "单据丢失需重新销售"],
        ["ส่วนลดผิด", "The discount is wrong", "折扣错误"],
        ["ต้องรอ 24 ชั่วโมงแล้วจะส่งเอง", "Wait 24 hours and it sends itself", "等 24 小时会自动发送"],
        ["สาขานั้นยังไม่ได้ผูกกับคลังกลาง จึงไม่มีการส่ง ไม่ใช่บิลหาย", "That branch isn't linked to the central warehouse yet, so nothing is sent — the bill isn't lost", "该门店尚未绑定中央仓所以未发送，并非单据丢失"],
      ],
      answer: 3,
      explain: ["ข้อความนี้แปลว่าสาขาไม่ได้เชื่อมคลังกลาง บิลยังอยู่ในระบบเราครบ", "It means the branch isn't connected to the central warehouse; the bill is still complete in our system.", "表示该门店未接入中央仓，单据在本系统中完整存在。"],
    },
    {
      q: ["หน้าประวัติส่วนลดแสดงบิลแบบไหน", "Which bills does the Discount history page show?", "折扣记录页显示哪些单据？"],
      choices: [
        ["ทุกบิลในช่วงเวลาที่เลือก", "Every bill in the period", "所选期间的所有单据"],
        ["เฉพาะบิลที่มีส่วนลดหรือของแถม", "Only bills with a discount or gift", "仅有折扣或赠品的单据"],
        ["เฉพาะบิลที่ใช้คูปอง", "Only bills that used a coupon", "仅使用优惠券的单据"],
        ["เฉพาะบิลที่ยกเลิก", "Only voided bills", "仅作废单据"],
      ],
      answer: 1,
      explain: ["หน้านี้แสดงเฉพาะบิลที่มีส่วนลด แยกที่มาของแต่ละก้อนให้ตรวจ", "It lists only discounted bills, splitting each discount by source.", "此页只列出有折扣的单据，并按来源拆分每项折扣。"],
    },
  ],

  "ops-period-close": [
    {
      q: ["วันนี้วันที่ 20 ต้องการปิดงวดของเดือนนี้ แต่ปุ่ม “ปิดงวด” กดไม่ได้ เพราะอะไร", "It's the 20th and you want to close this month, but “Close period” is disabled. Why?", "今天 20 号，想结本月的账，但「结账」按钮无法点击，为什么？"],
      choices: [
        ["ปิดงวดได้หลังสิ้นเดือนเท่านั้น", "A period can only be closed after the month ends", "只能在月末之后结账"],
        ["ต้องดาวน์โหลด Excel ก่อน", "You must download Excel first", "必须先下载 Excel"],
        ["ระบบล่ม", "The system is down", "系统故障"],
        ["ต้องปิดทุกสาขาพร้อมกัน", "All branches must close together", "所有门店必须同时结账"],
      ],
      answer: 0,
      explain: ["งวดปัจจุบันยังไม่จบเดือน ปุ่มจะขึ้นข้อความ “ปิดได้หลังสิ้นเดือน”", "The current period hasn't ended; the button hints “Can close after month end”.", "当前期间尚未结束，按钮提示「月末后才能结账」。"],
    },
    {
      q: ["หน้าต่างยืนยันปิดงวดบอก “ยังมีรายการค้าง 2 รายการ” ต้องทำอย่างไร", "The close window says “2 open items”. What do you do?", "结账窗口提示「还有 2 项待处理」，该怎么办？"],
      choices: [
        ["กดยืนยันซ้ำหลายครั้ง", "Click confirm several times", "多次点击确认"],
        ["ใส่หมายเหตุว่าจะแก้ทีหลัง แล้วปิด", "Add a note saying you'll fix it later, then close", "备注稍后处理后结账"],
        ["เคลียร์รายการค้าง เช่น ปิดกะ อนุมัติ/ปฏิเสธคำขอคืน ลงบัญชีบิลค้างส่ง หรือปิดรอบนับ แล้วจึงปิด", "Clear them — close shifts, decide return requests, post deferred bills or close counts — then close", "先处理——关闭班次、审批退货申请、入账待发货单据或关闭盘点——再结账"],
        ["เปลี่ยนไปปิดเดือนถัดไปแทน", "Close next month instead", "改为结下个月"],
      ],
      answer: 2,
      explain: ["ปุ่มยืนยันปิดงวดกดไม่ได้จนกว่ารายการค้างทุกข้อจะเป็น 0", "Confirm close stays disabled until every open item is 0.", "所有待处理项为 0 之前，确认结账按钮无法点击。"],
    },
    {
      q: ["หลังปิดงวดแล้ว เกิดอะไรขึ้นกับบิลที่ลงวันที่ในเดือนนั้น", "After closing, what happens to bills dated in that month?", "结账后，日期在该月的单据会怎样？"],
      choices: [
        ["ถูกลบออกจากระบบ", "They are deleted", "被删除"],
        ["บันทึกเพิ่มย้อนหลังเข้างวดนั้นไม่ได้", "No new backdated entries can be added to that period", "不能再向该期间补录"],
        ["ถูกย้ายไปเดือนถัดไป", "They move to next month", "移到下个月"],
        ["กลายเป็นบิลยกเลิก", "They become voided", "变为作废单据"],
      ],
      answer: 1,
      explain: ["ปิดงวด = ล็อก บิล/การเคลื่อนไหวสต๊อก/เงินลิ้นชักที่ลงวันที่ในงวดนั้นเพิ่มไม่ได้ ข้อมูลเดิมยังอยู่ครบ", "Closing locks the period: bills, stock movements and drawer cash dated in it can't be added; existing data stays.", "结账即锁定：该期间日期的单据、库存变动、钱箱现金不能再录入，原有数据保留。"],
    },
    {
      q: ["ทุกครั้งที่กดปิดงวด ระบบเก็บอะไรไว้", "What does the system keep each time a period is closed?", "每次结账系统会保存什么？"],
      choices: [
        ["ไม่เก็บอะไร แค่ล็อก", "Nothing, it just locks", "什么都不保存，只锁定"],
        ["สำเนาบิลทุกใบเป็น PDF", "A PDF of every bill", "每张单据的 PDF"],
        ["รูปหน้าจอ", "A screenshot", "截图"],
        ["ภาพรายงาน ณ ตอนปิดเป็น version พร้อมผู้ปิดและเวลา", "A snapshot of the report as a version, with who closed it and when", "当时报告的快照作为 version，含结账人和时间"],
      ],
      answer: 3,
      explain: ["รายงานแต่ละครั้งเก็บเป็น v1, v2 … ย้อนดูได้ในกล่อง “รายงานที่ปิดไว้”", "Each close is kept as v1, v2 … and viewable under “Closed reports”.", "每次结账保存为 v1、v2 …，可在「已结账报告」中查看。"],
    },
    {
      q: ["ไอคอนกุญแจสีส้มในรายการเดือนหมายถึงอะไร", "What does an orange lock icon in the month list mean?", "月份列表中的橙色锁图标表示什么？"],
      choices: [
        ["จบเดือนแล้วแต่ยังไม่ปิดงวด", "The month has ended but isn't closed yet", "月份已结束但尚未结账"],
        ["ปิดแล้วเรียบร้อย", "Closed successfully", "已成功结账"],
        ["งวดปัจจุบัน", "The current period", "当前期间"],
        ["ตัวเลขไม่สมดุล", "Figures are out of balance", "数字不平衡"],
      ],
      answer: 0,
      explain: ["เขียว = ปิดแล้ว · ส้ม = จบเดือนรอปิด · เทา = งวดปัจจุบัน", "Green = closed · orange = ended, awaiting close · grey = current period.", "绿 = 已结账 · 橙 = 已结束待结账 · 灰 = 当前期间。"],
    },
  ],

  "ops-period-net-vat": [
    {
      q: ["ยอดขายสุทธิในรายงานงวดคำนวณอย่างไร", "How is net sales calculated in the period report?", "期间报告中的销售净额如何计算？"],
      choices: [
        ["ยอดขาย + VAT", "Sales + VAT", "销售额 + 增值税"],
        ["ยอดขาย − บิลยกเลิก − ใบลดหนี้ทุกใบ", "Sales − voids − every credit note", "销售额 − 作废 − 所有贷项单"],
        ["ยอดขาย − เงินคืนจากการรับคืน − ใบลดหนี้ส่วนลด", "Sales − refunds from returns − discount credit notes", "销售额 − 退货退款 − 折扣贷项单"],
        ["ยอดเงินเข้าธนาคาร", "Bank deposits", "银行入账金额"],
      ],
      answer: 2,
      explain: ["บิลยกเลิกไม่ถูกนับในยอดขายตั้งแต่ต้น และใบลดหนี้จากการรับคืนไม่หักซ้ำ จึงหักแค่เงินคืนกับใบลดหนี้ส่วนลด", "Voids are never in sales, and return credit notes aren't deducted again — so only refunds and discount credit notes are subtracted.", "作废单据本就不计入销售，退货贷项单也不重复扣减，因此只扣退款和折扣贷项单。"],
    },
    {
      q: ["ทำไมใบลดหนี้จากการรับคืนแสดงไว้ “อ้างอิง” แต่ไม่หักจากยอดขาย", "Why are return credit notes shown as “reference” and not deducted?", "为什么退货贷项单只作「参考」而不扣减？"],
      choices: [
        ["เพราะเงินคืนอยู่ในใบรับคืนแล้ว หักอีกจะกลายเป็นหักซ้ำ", "The refund is already in the return doc; deducting again would double-count", "退款已含在退货单中，再扣就重复了"],
        ["เพราะใบลดหนี้ไม่มีผลทางภาษี", "Credit notes have no tax effect", "贷项单没有税务影响"],
        ["เพราะยังไม่ได้อนุมัติ", "They aren't approved yet", "尚未审批"],
        ["เพราะเป็นข้อมูลตัวอย่าง", "They're demo data", "它们是示例数据"],
      ],
      answer: 0,
      explain: ["รายการ “หัก คืนเงิน” นับเงินคืนจากการรับคืนไปแล้ว ใบลดหนี้ที่ผูกกับการรับคืนจึงแสดงไว้อ้างอิงเท่านั้น", "“Less refunds” already counts the return refund, so the linked credit note is reference only.", "「减 退款」已计入退货退款，关联的贷项单仅供参考。"],
    },
    {
      q: ["วันนี้ (เดือนธันวาคม) รับคืนสินค้าของบิลเดือนพฤศจิกายนที่ปิดงวดแล้ว รายการคืนนี้ลงงวดไหน", "Today (December) you take a return for a bill from a closed November. Which period does it go to?", "今天（12 月）对已结账 11 月的单据办理退货，该退货计入哪个期间？"],
      choices: [
        ["พฤศจิกายน ระบบเปิดงวดให้อัตโนมัติ", "November — the system reopens it automatically", "11 月，系统自动重新开启"],
        ["ทำไม่ได้ ต้องรอเปิดงวด", "Not possible until the period is reopened", "无法办理，需等重新开启"],
        ["ไม่ลงงวดไหนเลย", "No period at all", "不计入任何期间"],
        ["ธันวาคม (งวดปัจจุบัน)", "December (the current period)", "12 月（当前期间）"],
      ],
      answer: 3,
      explain: ["รายการคืน/ลดหนี้ที่ทำวันนี้ลงงวดปัจจุบัน ไม่ย้อนกลับไปแก้เดือนที่ปิดแล้ว", "Returns/credit notes made today go to the current period, not back into a closed month.", "今天做的退货/贷项单计入当前期间，不回改已结账月份。"],
    },
    {
      q: ["สมการสต๊อกขึ้น “✗ ไม่สมดุล” ควรทำอย่างไร", "The stock equation shows “✗ Out of balance”. What should you do?", "库存等式显示「✗ 不平衡」，应该怎么做？"],
      choices: [
        ["ไม่ต้องทำอะไร เป็นเรื่องปกติ", "Nothing, it's normal", "无需处理，属正常"],
        ["ตรวจการเคลื่อนไหวสต๊อกของงวดนั้น เพราะยกมา ± การเคลื่อนไหว ไม่เท่ากับคงเหลือ", "Investigate the period's stock movements — opening ± movements doesn't equal closing", "核查该期间的库存变动——期初 ± 变动不等于期末"],
        ["ลบสินค้าที่ไม่ตรงออก", "Delete the mismatched products", "删除不符的商品"],
        ["ปิดงวดซ้ำจนกว่าจะสมดุล", "Close repeatedly until it balances", "反复结账直到平衡"],
      ],
      answer: 1,
      explain: ["สมดุล = ยกมาต้นงวด ± การเคลื่อนไหว = คงเหลือปลายงวด ถ้าไม่ลงตัวแปลว่ามีรายการที่ต้องตรวจ", "Balanced means opening ± movements = closing; otherwise something needs checking.", "平衡即期初 ± 变动 = 期末；不平衡表示有需核查的项目。"],
    },
    {
      q: ["ภาษีขายสุทธิ (Net output VAT) ดูได้ที่ไหนในหน้าปิดงวด", "Where is net output VAT shown on the Period close page?", "销项税净额在结账页的哪里？"],
      choices: [
        ["ใต้ช่อง “ยอดขายสุทธิ”", "Under the “Net sales” tile", "「销售净额」数字下方"],
        ["ในหน้าศูนย์เอกสาร", "On the Document Center", "在单据中心"],
        ["ต้องคำนวณเองจากยอดขาย × 7%", "You must compute sales × 7% yourself", "需自行用销售额 × 7% 计算"],
        ["ในกล่องสมการสต๊อก", "In the stock equation box", "在库存等式框中"],
      ],
      answer: 0,
      explain: ["ช่องยอดขายสุทธิแสดงภาษีขายสุทธิไว้ด้านล่าง และอยู่ในไฟล์ Excel สรุปงวดด้วย", "The Net sales tile shows net output VAT below it; it's also in the period Excel.", "「销售净额」下方显示销项税净额，期间 Excel 中也有。"],
    },
  ],

  "ops-period-reopen": [
    {
      q: ["การเปิดงวดใหม่ต้องใส่อะไรบังคับ", "What is required to reopen a period?", "重新开启期间必须填写什么？"],
      choices: [
        ["รหัสผ่านเจ้าของ", "The owner's password", "店主密码"],
        ["ไฟล์ Excel ของงวด", "The period Excel file", "期间 Excel 文件"],
        ["เหตุผลอย่างน้อย 5 ตัวอักษร ซึ่งจะถูกบันทึกใน log", "A reason of at least 5 characters, which is logged", "至少 5 个字符的原因，会记入日志"],
        ["ลายเซ็นฝ่ายบัญชี", "Accounting's signature", "财务签名"],
      ],
      answer: 2,
      explain: ["ปุ่มยืนยันเปิดงวดกดได้เมื่อใส่เหตุผลครบ และเหตุผลแสดงที่หัวงวดพร้อมชื่อผู้เปิด", "Confirm reopen enables once a reason is entered; it's shown in the period header with who reopened it.", "填写原因后才能确认重新开启，原因会与开启人一起显示在期间标题中。"],
    },
    {
      q: ["หลังเปิดงวดใหม่ รายงาน version เดิมเป็นอย่างไร", "After reopening, what happens to the old report version?", "重新开启后，原 version 报告会怎样？"],
      choices: [
        ["ถูกลบทิ้ง", "It's deleted", "被删除"],
        ["ยังเก็บไว้ครบ และปิดใหม่จะได้ version ถัดไป", "It's kept, and the next close creates the next version", "完整保留，再次结账生成下一个 version"],
        ["ถูกเขียนทับด้วยยอดใหม่", "It's overwritten with new figures", "被新数据覆盖"],
        ["ย้ายไปงวดถัดไป", "It moves to the next period", "移到下一期间"],
      ],
      answer: 1,
      explain: ["รายงานเดิมเก็บไว้เสมอ เช่น v1 ยังอยู่ และปิดอีกครั้งจะได้ v2", "Old reports always remain — e.g. v1 stays and the next close becomes v2.", "旧报告始终保留——如 v1 仍在，再次结账为 v2。"],
    },
    {
      q: ["พนักงานบัญชีมีสิทธิ์ปิดงวด แต่ไม่เห็นปุ่ม “เปิดงวดใหม่” เพราะอะไร", "An accountant can close periods but doesn't see “Reopen period”. Why?", "会计有结账权限却看不到「重新开启」，为什么？"],
      choices: [
        ["งวดนั้นยังไม่ปิดอยู่แล้ว หรือไม่มีสิทธิ์ “เปิดงวดใหม่” ที่แยกจากสิทธิ์ปิดงวด", "The period isn't closed, or they lack the separate “reopen period” permission", "该期间未结账，或缺少独立的「重新开启」权限"],
        ["ต้องใช้มือถือ", "It only works on mobile", "只能在手机上用"],
        ["ต้องรอ 30 วัน", "You must wait 30 days", "需等 30 天"],
        ["ปุ่มนี้มีเฉพาะสาขาหลัก", "Only the main branch has it", "仅主店有此按钮"],
      ],
      answer: 0,
      explain: ["ปุ่มเปิดงวดใหม่ขึ้นเฉพาะงวดที่ปิดแล้ว และผู้ใช้ต้องมีสิทธิ์เปิดงวดใหม่ ซึ่งแยกจากสิทธิ์ปิดงวด", "Reopen appears only on closed periods and requires the reopen permission, separate from close.", "「重新开启」只在已结账期间显示，且需要独立于结账的重新开启权限。"],
    },
    {
      q: ["หลังเปิดงวดและลงบิลที่ตกหล่นแล้ว เห็นแถบส้มว่า “ยอดขายสุทธิสดต่างจากรายงานที่ปิดไว้” ควรทำอะไรต่อ", "After reopening and posting the missed bill, an orange bar says live net sales differ from the closed report. Next step?", "重新开启并补录后，橙色提示实时销售净额与已结账报告不同，下一步？"],
      choices: [
        ["เพิกเฉย แถบจะหายเอง", "Ignore it; it disappears on its own", "忽略，会自动消失"],
        ["ลบบิลที่เพิ่งลง", "Delete the bill you just posted", "删除刚补录的单据"],
        ["เปิดงวดใหม่อีกครั้ง", "Reopen again", "再次重新开启"],
        ["ปิดงวดอีกครั้งเพื่อออกรายงาน version ใหม่", "Close the period again to issue a new version", "再次结账生成新 version 报告"],
      ],
      answer: 3,
      explain: ["แถบนี้เตือนว่ายอดเปลี่ยนจาก version ล่าสุด ต้องปิดงวดอีกครั้งเพื่อล็อกและออก version ใหม่", "It warns the figures changed since the last version — close again to lock and issue a new one.", "提示数字较最新 version 已变化，需再次结账锁定并生成新 version。"],
    },
  ],

  "ops-edc-registry": [
    {
      q: ["พนักงานทั่วไปเห็นเลข MID/TID เป็น ••••1234 แต่เจ้าของเห็นเต็ม เพราะอะไร", "Staff see MID/TID as ••••1234 but the owner sees full numbers. Why?", "普通员工看到 MID/TID 为 ••••1234，店主却能看到完整号码，为什么？"],
      choices: [
        ["ข้อมูลของพนักงานเสียหาย", "The staff's data is corrupted", "员工数据损坏"],
        ["เลขเต็มเห็นได้เฉพาะคนที่มีสิทธิ์จัดการ EDC", "Full numbers are visible only with EDC manage permission", "只有有 EDC 管理权限的人能看完整号码"],
        ["ต้องนำเข้าไฟล์ใหม่", "The file needs re-importing", "需重新导入文件"],
        ["เครื่องยังไม่ได้ยืนยัน", "The terminal isn't verified", "终端尚未确认"],
      ],
      answer: 1,
      explain: ["เลขถูกมาสก์ไว้ คนที่มีสิทธิ์จัดการ EDC เท่านั้นกด “แสดงเลขเต็ม” ได้", "Numbers are masked; only EDC managers can click “Show full numbers”.", "号码已遮蔽，只有 EDC 管理者能点「显示完整号码」。"],
    },
    {
      q: ["นำเข้าไฟล์ธนาคารรอบใหม่ที่มีเครื่องเดิม (ธนาคาร+TID เดียวกัน) อยู่ด้วย ผลคืออะไร", "You import a new bank file that includes existing terminals (same bank + TID). What happens?", "导入的新银行文件包含已有终端（同银行+TID），结果是？"],
      choices: [
        ["สร้างเครื่องซ้ำ ต้องลบเอง", "Duplicates are created; delete them manually", "会重复创建，需手动删除"],
        ["นำเข้าไม่ได้ทั้งไฟล์", "The whole import fails", "整个导入失败"],
        ["อัปเดตเครื่องเดิมและเติม MID ที่ขาด ไม่สร้างซ้ำ", "Existing terminals are updated with missing MIDs — no duplicates", "更新已有终端并补齐 MID，不会重复"],
        ["ไฟล์ต้นฉบับถูกแก้ไข", "The original file gets modified", "原文件被修改"],
      ],
      answer: 2,
      explain: ["ระบบจับคู่ด้วยธนาคาร+TID แล้วอัปเดต อ่านไฟล์ในเครื่องโดยไม่แก้ไฟล์ต้นฉบับ", "It matches on bank + TID and updates, reading the file locally without changing the original.", "系统按银行+TID 匹配并更新，在本机读取不修改原文件。"],
    },
    {
      q: ["ควรกดยืนยันเครื่อง (โล่สีเขียว) เมื่อไร", "When should you verify a terminal (green shield)?", "何时应确认终端（绿色盾牌）？"],
      choices: [
        ["หลังตรวจเลขกับเอกสารธนาคารแล้ว", "After checking its numbers against bank documents", "与银行文件核对号码之后"],
        ["ทันทีหลังนำเข้า", "Immediately after import", "导入后立即"],
        ["เมื่อเครื่องมียอดขายครั้งแรก", "When it makes its first sale", "终端首次有交易时"],
        ["ไม่ต้องกด ระบบทำให้เอง", "Never — the system does it", "无需点击，系统自动完成"],
      ],
      answer: 0,
      explain: ["การยืนยันหมายถึงคนตรวจแล้วว่าเลขตรงกับเอกสารธนาคาร หลังนำเข้าระบบก็แนะนำให้ตรวจแล้วกดยืนยันรายเครื่อง", "Verifying means someone checked the numbers against bank documents; after import you're prompted to verify each one.", "确认表示已有人与银行文件核对过号码；导入后也会提示逐台确认。"],
    },
    {
      q: ["ช่อง “บริการที่ยังไม่มีอัตรา MDR” มีค่า 3 ผลกระทบคืออะไร", "“Services without MDR rate” shows 3. What's the impact?", "「未设 MDR 费率的服务」显示 3，有什么影响？"],
      choices: [
        ["เครื่องเหล่านั้นรูดบัตรไม่ได้", "Those terminals can't take cards", "这些终端无法刷卡"],
        ["ยอดขายหายไปจากรายงาน", "Sales disappear from reports", "销售从报告中消失"],
        ["ธนาคารจะระงับบัญชี", "The bank will suspend the account", "银行会冻结账户"],
        ["ค่าธรรมเนียมของบิลจากบริการนั้นจะบันทึกเป็น 0 จนกว่าจะตั้งอัตรา", "Fees for bills on those services record as 0 until a rate is set", "设费率前，这些服务的单据手续费记为 0"],
      ],
      answer: 3,
      explain: ["ขายได้ตามปกติ แต่ค่าธรรมเนียมเป็น 0 ทำให้ต้นทุนต่ำกว่าจริง ควรตั้งอัตรา MDR ให้ครบ", "Sales still work, but fees are 0 and costs are understated — set the MDR rates.", "可正常销售，但手续费为 0 导致成本被低估，应补设 MDR 费率。"],
    },
  ],

  "ops-edc-mdr": [
    {
      q: ["ธนาคารแจ้งปรับอัตราบัตรเครดิตจาก 1.60% เป็น 1.50% ตั้งแต่ 1 ม.ค. ควรทำอย่างไร", "The bank cuts the credit-card rate from 1.60% to 1.50% from Jan 1. What do you do?", "银行通知自 1 月 1 日起信用卡费率由 1.60% 降至 1.50%，怎么做？"],
      choices: [
        ["ลบอัตราเดิมแล้วเพิ่มใหม่", "Delete the old rate and add a new one", "删除旧费率再新增"],
        ["เพิ่มอัตราใหม่ 1.50% มีผล 1 ม.ค. อัตราเดิมของชุดเดียวกันจะถูกปิดให้อัตโนมัติ", "Add a new 1.50% rate effective Jan 1 — the old one in the same set ends automatically", "新增 1.50%、1 月 1 日生效的费率，同组旧费率自动结束"],
        ["แก้ตัวเลขในบิลเก่าทุกใบ", "Edit the figure on every old bill", "修改所有旧单据的数字"],
        ["รอธนาคารแก้ในระบบให้", "Wait for the bank to change it in our system", "等银行在系统中修改"],
      ],
      answer: 1,
      explain: ["เพิ่มอัตราพร้อมวันที่มีผล ระบบปิดอัตราเดิมก่อนวันเริ่มใหม่ ประวัติอัตราเดิมยังอยู่", "Add the rate with its effective date; the old rate ends just before it and stays in history.", "添加带生效日期的费率，旧费率在新日期前结束并保留在历史中。"],
    },
    {
      q: ["อัตรา 1.60% ไม่มีค่าคงที่ ธนาคารคิด VAT 7% บนค่าธรรมเนียม รูด 10,000 บาท ค่าธรรมเนียมเท่าไร", "Rate 1.60%, no fixed fee, bank adds 7% VAT on the fee. On a 10,000 THB charge, what's the fee?", "费率 1.60%，无固定费，银行对手续费加收 7% VAT。刷 10,000 泰铢手续费是多少？"],
      choices: [
        ["160.00", "160.00", "160.00"],
        ["167.00", "167.00", "167.00"],
        ["171.20", "171.20", "171.20"],
        ["1,600.00", "1,600.00", "1,600.00"],
      ],
      answer: 2,
      explain: ["10,000 × 1.60% = 160 แล้ว × 1.07 (VAT) = 171.20 ตรงกับช่องตัวอย่างในฟอร์ม", "10,000 × 1.60% = 160, × 1.07 (VAT) = 171.20 — the form's example shows the same.", "10,000 × 1.60% = 160，× 1.07（VAT）= 171.20，与表单示例一致。"],
    },
    {
      q: ["ใครกรอกหรือสิ้นสุดอัตรา MDR ได้", "Who can add or end MDR rates?", "谁可以添加或结束 MDR 费率？"],
      choices: [
        ["ทุกคนที่เข้าหน้ารับชำระได้", "Anyone who can open the Payments page", "能进入收款页的所有人"],
        ["เฉพาะพนักงานแคชเชียร์", "Only cashiers", "仅收银员"],
        ["ธนาคารเท่านั้น", "Only the bank", "只有银行"],
        ["เฉพาะคนที่มีสิทธิ์ตั้งอัตรา MDR (เช่น เจ้าของ/บัญชี)", "Only people with the MDR-rate permission (e.g. owner/accounting)", "仅有 MDR 费率权限的人（如店主/财务）"],
      ],
      answer: 3,
      explain: ["คนอื่นดูได้อย่างเดียว ระบบขึ้น “ดูได้อย่างเดียว (ต้องมีสิทธิ์ตั้งอัตรา MDR)”", "Others are view-only — the page says “View only (requires MDR rate permission)”.", "其他人仅可查看，页面显示「仅可查看（需要 MDR 费率权限）」。"],
    },
    {
      q: ["วิธีที่เร็วที่สุดในการตั้งอัตราให้บริการที่เครื่องใช้อยู่แต่ยังไม่มีอัตรา คืออะไร", "Fastest way to set a rate for a service in use that has none?", "为使用中但无费率的服务设置费率，最快的方法是？"],
      choices: [
        ["กดปุ่มบริการนั้นในกล่อง “บริการที่เครื่องใช้อยู่แต่ยังไม่มีอัตรา” ฟอร์มจะกรอกธนาคาร/บริการให้แล้ว", "Click that service in the “Services in use without a rate” box — the form is pre-filled", "在「使用中但未设费率的服务」框中点击该服务，表单已预填"],
        ["นำเข้าไฟล์ธนาคารใหม่", "Re-import the bank file", "重新导入银行文件"],
        ["แก้ที่ทะเบียนเครื่อง", "Edit it in the terminal registry", "在终端登记中修改"],
        ["รอให้ระบบเดาอัตราเอง", "Let the system guess the rate", "让系统自动猜测费率"],
      ],
      answer: 0,
      explain: ["กล่องนี้ไล่จากเครื่องที่ใช้งานอยู่ กดแล้วเปิดฟอร์มพร้อมธนาคาร บริการ และแผนผ่อนที่ถูกต้อง", "The box is built from active terminals; clicking opens the form with the right bank, service and plan.", "此框根据使用中终端生成，点击即打开已填好银行、服务和分期方案的表单。"],
    },
  ],

  "ops-edc-txns": [
    {
      q: ["ทำไมต้องสร้างรายการ “รอผล” ก่อนรูดบัตร", "Why create a “Pending” transaction before swiping?", "为什么刷卡前要先建「待处理」交易？"],
      choices: [
        ["เพื่อให้ได้ส่วนลด", "To get a discount", "为了获得折扣"],
        ["ถ้าเน็ตหลุดหรือเครื่องค้าง รายการยังอยู่ให้ตามต่อ และกันเรียกเก็บซ้ำ", "If the network drops or the terminal hangs, it's still there to follow up, and double charging is prevented", "网络中断或终端卡住时记录仍在可跟进，并防止重复收款"],
        ["ธนาคารบังคับ", "The bank requires it", "银行强制要求"],
        ["เพื่อพิมพ์ใบเสร็จ", "To print a receipt", "为了打印小票"],
      ],
      answer: 1,
      explain: ["รายการรอผลเป็นหลักฐานว่าเริ่มเรียกเก็บแล้ว และรหัสรายการ (op_key) กันสร้างซ้ำ", "A pending record proves collection started, and the op_key blocks duplicates.", "待处理记录证明已开始收款，op_key 防止重复创建。"],
    },
    {
      q: ["ช่องรอผล/ต้องกู้คืนมีค่า 2 ก่อนปิดยอดวัน ควรทำอะไร", "“Pending / recover” shows 2 before the daily close. What should you do?", "日结前「待处理/需恢复」为 2，该怎么做？"],
      choices: [
        ["ยกเลิกทั้งสองรายการทันที", "Void both immediately", "立即作废两笔"],
        ["สร้างรายการใหม่ทับ", "Create new ones over them", "新建交易覆盖"],
        ["ตรวจสลิปแล้วกด “บันทึกผล” ให้ครบทุกรายการ", "Check the slips and “Record” a result for each", "核对小票后逐笔「记录」结果"],
        ["ปล่อยไว้ พรุ่งนี้ค่อยดู", "Leave them until tomorrow", "留到明天再处理"],
      ],
      answer: 2,
      explain: ["รายการค้างต้องปิดด้วยผลจริงจากสลิป (อนุมัติ/ปฏิเสธ/ตรวจสอบ) ไม่งั้นยอด “ควรได้” จะไม่ครบ", "Pending items must be closed with the real slip result (approved/declined/error), otherwise the expected total is incomplete.", "待处理项须按小票实际结果（批准/拒绝/核查）关闭，否则应收合计不完整。"],
    },
    {
      q: ["ตอนบันทึกผลแบบ “อนุมัติ” ข้อมูลไหนสำคัญที่สุดสำหรับการกระทบยอดกับธนาคาร", "When recording an “Approved” result, which field matters most for bank reconciliation?", "记录「批准」结果时，哪个字段对银行对账最重要？"],
      choices: [
        ["รหัสอนุมัติจากสลิป", "The approval code from the slip", "小票上的批准码"],
        ["ชื่อพนักงาน", "The staff name", "员工姓名"],
        ["หมายเหตุ", "The note", "备注"],
        ["เวลาบันทึก", "The record time", "记录时间"],
      ],
      answer: 0,
      explain: ["ระบบจับคู่ statement กับรายการด้วยรหัสอนุมัติ + ยอด กรอกผิดจะจับคู่ไม่ได้", "Statements are matched by approval code + amount; a wrong code won't match.", "对账单按批准码 + 金额匹配，填错就无法匹配。"],
    },
    {
      q: ["ในหน้าต่าง “เริ่มรายการชำระ EDC” ไม่เห็นเครื่องที่ต้องการในรายการ สาเหตุที่น่าจะเป็นคืออะไร", "In “New EDC charge” the terminal you want isn't listed. Most likely reason?", "在「新收款」中找不到想要的终端，最可能的原因？"],
      choices: [
        ["ยอดเงินมากเกินไป", "The amount is too high", "金额过高"],
        ["ยังไม่ได้ใส่เลขบิล", "No bill number entered", "未填单号"],
        ["ต้องเปิดหน้าใหม่ทุกครั้ง", "You must reload every time", "每次都要重新加载"],
        ["เครื่องนั้นไม่ได้อยู่สถานะใช้งาน หรือยังไม่ได้ยืนยัน", "That terminal isn't installed/active or isn't verified", "该终端不在使用状态或尚未确认"],
      ],
      answer: 3,
      explain: ["รายการเครื่องแสดงเฉพาะเครื่องที่ใช้งานอยู่และยืนยันแล้ว", "The terminal list shows only installed, verified terminals.", "终端列表只显示使用中且已确认的终端。"],
    },
    {
      q: ["ลูกค้าขอยกเลิกหลังรูดผ่าน และ void ที่เครื่อง EDC แล้วก่อนปิดยอด ในระบบควรทำอะไร", "The customer cancels after approval and you voided it on the EDC before settlement. What in the system?", "客户在批准后取消，且已在结算前于 EDC 作废，系统中应怎么做？"],
      choices: [
        ["สร้างรายการติดลบ", "Create a negative transaction", "新建负数交易"],
        ["กด “ยกเลิก” ที่แถวรายการนั้น", "Click “Void” on that transaction row", "在该交易行点「作废」"],
        ["บันทึกผลเป็น “ปฏิเสธ”", "Record it as “Declined”", "记录为「拒绝」"],
        ["ไม่ต้องทำอะไร", "Do nothing", "无需操作"],
      ],
      answer: 1,
      explain: ["รายการที่อนุมัติแล้วมีปุ่ม “ยกเลิก” สถานะจะเป็น void และไม่นับใน “ควรได้”", "Approved rows have “Void”; the status becomes voided and leaves the expected total.", "已批准行有「作废」按钮，状态变为已作废，不计入应收。"],
    },
  ],

  "ops-edc-recon": [
    {
      q: ["“ควรได้” ในสรุปรายวันนับรายการแบบไหน", "Which transactions count toward “Expected” in Daily close?", "日结中「应收」计入哪些交易？"],
      choices: [
        ["ทุกรายการรวมรอผล", "All, including pending", "全部，包括待处理"],
        ["เฉพาะรายการที่ปฏิเสธ", "Only declined ones", "仅已拒绝的"],
        ["เฉพาะรายการที่อนุมัติ (ไม่รวมยกเลิก/ปฏิเสธ/รอผล)", "Only approved ones (no voids/declines/pending)", "仅已批准的（不含作废/拒绝/待处理）"],
        ["เฉพาะเงินสด", "Only cash", "仅现金"],
      ],
      answer: 2,
      explain: ["ควรได้ = ผลรวมรายการ EDC ที่อนุมัติของวันนั้นในสาขานั้น", "Expected = the sum of that branch's approved EDC transactions for the day.", "应收 = 该门店当天已批准 EDC 交易的合计。"],
    },
    {
      q: ["ก่อนอัปโหลด statement CSV ควรทำอะไร", "What should you do before uploading a statement CSV?", "上传对账单 CSV 前应做什么？"],
      choices: [
        ["เลือก “ธนาคารของไฟล์” ให้ตรง เพื่อกันรหัสอนุมัติซ้ำข้ามธนาคาร", "Choose the file's bank so approval codes don't match across banks", "选择文件所属银行，避免不同银行批准码误匹配"],
        ["ลบรายการชำระทั้งหมด", "Delete all transactions", "删除所有交易"],
        ["กด “สร้างตัวอย่าง”", "Click “Sample”", "点击「示例」"],
        ["ปิดงวดก่อน", "Close the period first", "先结账"],
      ],
      answer: 0,
      explain: ["ระบบจับคู่เฉพาะธนาคารเดียวกัน ถ้าไม่เลือกจะเตือน “ไม่ได้เลือกธนาคาร”", "Matching is limited to the same bank; skipping it triggers a “no acquirer” warning.", "系统只在同一银行内匹配，未选择会提示「无收单行」。"],
    },
    {
      q: ["กล่อง “POS อนุมัติ แต่ธนาคารยังไม่มา” มีรายการค้างหลายวัน ควรตรวจอะไรก่อน", "“Approved in POS, not yet in bank” has items for several days. What to check first?", "「POS已批·银行未到」有多天的未匹配项，应先查什么？"],
      choices: [
        ["ลบรายการเหล่านั้น", "Delete those transactions", "删除这些交易"],
        ["ปิดงวดใหม่", "Close the period again", "重新结账"],
        ["เปลี่ยนเครื่อง EDC", "Replace the EDC terminal", "更换 EDC 终端"],
        ["เทียบรหัสอนุมัติในสลิปกับที่บันทึกไว้ และดูว่าธนาคารยังไม่โอนหรือไม่", "Compare the slip's approval code with what was recorded, and whether the bank hasn't paid yet", "核对小票批准码与记录，并确认银行是否尚未入账"],
      ],
      answer: 3,
      explain: ["สาเหตุหลักคือเงินยังไม่เข้า หรือรหัสอนุมัติที่บันทึกไม่ตรงกับ statement", "Usually the money hasn't arrived yet, or the recorded approval code doesn't match the statement.", "通常是尚未入账，或记录的批准码与对账单不符。"],
    },
    {
      q: ["อยากรู้ว่าวันที่ยอดไม่ตรง ส่วนต่างมาจากเครื่องไหนหรือพนักงานคนไหน ทำอย่างไร", "On a mismatched day, how do you see which terminal or staff the difference came from?", "对账不符的日子，如何查看差额来自哪台终端或哪位员工？"],
      choices: [
        ["ดาวน์โหลด CSV แล้วคำนวณเอง", "Download CSV and calculate yourself", "下载 CSV 自行计算"],
        ["กดแถววันนั้น เพื่อดูยอดแยกตามเครื่องและตามกะ/พนักงาน", "Click that day's row to see totals by terminal and by shift/staff", "点击该日行，查看按终端及班次/员工的合计"],
        ["ไปหน้า Audit log", "Go to the Audit log", "去审计日志"],
        ["ถามธนาคาร", "Ask the bank", "询问银行"],
      ],
      answer: 1,
      explain: ["รายละเอียดด้านขวาแยกยอดตามเครื่อง EDC ตามกะ/พนักงาน และบอกว่ารายการไหนจับคู่ได้แล้ว", "The side panel splits totals by terminal and by shift/staff and marks which items matched.", "右侧详情按终端、班次/员工拆分合计，并标记已匹配项。"],
    },
  ],

  "ops-deferred": [
    {
      q: ["ปุ่ม “ตรวจและปิดบิล” จะกดได้เมื่อไร", "When does “Verify & close bill” become clickable?", "「核对并结单」何时可以点击？"],
      choices: [
        ["ทันทีที่เปิดรายการ", "As soon as the item is opened", "打开项目后立即"],
        ["เมื่อใส่ SN อย่างเดียว", "Once SNs are entered", "只要填了 SN"],
        ["เมื่อยืนยันส่งมอบแล้ว และรับเงินเท่ากับยอดขายพอดี", "When delivery is confirmed and payment equals the sale total exactly", "确认交付且已收金额正好等于销售额时"],
        ["เมื่อหัวหน้าอนุมัติในหน้าอนุมัติ", "When a lead approves it on the Approvals page", "主管在审批页批准后"],
      ],
      answer: 2,
      explain: ["ต้องครบทั้งสองเงื่อนไข และระบบตรวจสินค้า ราคา สต๊อก SN อีกครั้งตอนปิด", "Both conditions are required, and product, price, stock and SN are re-checked on close.", "两个条件缺一不可，结单时还会再次核对商品、价格、库存和 SN。"],
    },
    {
      q: ["ลูกค้าจ่ายมัดจำไว้แล้ว ตอนปิดบิลระบบจะเรียกเก็บเงินอีกไหม", "The customer already paid. Will closing the bill charge again?", "客户已付款，结单时系统会再次收款吗？"],
      choices: [
        ["ไม่ การปิดบิลใช้เงินรับเดิม และเก็บเลขอ้างอิงไว้ ห้ามรับซ้ำ", "No — closing uses the prior payments and keeps their references; never collect twice", "不会——结单使用原有收款并保留参考号，禁止重复收款"],
        ["ใช่ ต้องรูดใหม่ทั้งหมด", "Yes, charge the full amount again", "会，需全额重新收款"],
        ["ใช่ แต่เฉพาะ VAT", "Yes, but only the VAT", "会，但只收增值税"],
        ["ขึ้นกับสาขา", "Depends on the branch", "取决于门店"],
      ],
      answer: 0,
      explain: ["ปิดบิลไม่เรียกเก็บเงินใหม่ ถ้ายังขาดให้ใช้ “รับชำระเพิ่ม” เฉพาะส่วนที่ขาด", "Closing doesn't charge again; if short, use “Take more payment” for just the balance.", "结单不会重新收款；若不足，用「追加收款」只收余额。"],
    },
    {
      q: ["บิลรอปิดที่ยังไม่ลงบัญชีส่งผลต่อการปิดงวดอย่างไร", "How do unposted pending bills affect period close?", "未入账的待结单据如何影响结账？"],
      choices: [
        ["ไม่มีผล", "No effect", "没有影响"],
        ["ถูกปิดให้อัตโนมัติตอนปิดงวด", "They auto-close at period close", "结账时自动结清"],
        ["ถูกย้ายไปเดือนถัดไป", "They move to next month", "移到下个月"],
        ["ทำให้ปิดงวดเดือนนั้นไม่ได้ จนกว่าจะเคลียร์", "They block that month's close until cleared", "在处理完之前阻止该月结账"],
      ],
      answer: 3,
      explain: ["“บิลค้างส่งที่ยังไม่ลงบัญชี” เป็นหนึ่งในรายการตรวจก่อนปิดงวดที่ต้องเป็น 0", "“Deferred bills not yet posted” is a pre-close check that must be 0.", "「未入账的待发货单据」是结账前检查项之一，必须为 0。"],
    },
    {
      q: ["จะยกเลิกรายการบิลรอปิดได้ในกรณีใด", "When can a pending bill be cancelled?", "什么情况下可以取消待结单据？"],
      choices: [
        ["ทุกกรณี ตราบใดที่ยังไม่ปิดบิล", "Any time before it's closed", "结单前任何时候"],
        ["เมื่อยังไม่รับเงินและยังไม่ส่งของ และต้องใส่เหตุผล", "Only when nothing is paid or delivered, with a reason", "仅在未收款且未发货时，并需填写原因"],
        ["เมื่อลูกค้าโทรมาขอ", "Whenever the customer calls", "客户来电要求时"],
        ["เฉพาะเจ้าของร้าน", "Only by the owner", "仅店主可以"],
      ],
      answer: 1,
      explain: ["ช่องยกเลิกขึ้นเฉพาะรายการที่ยังไม่รับเงินและยังไม่ส่งมอบ เหตุผลต้องมีอย่างน้อย 3 ตัวอักษร", "The cancel field appears only when unpaid and undelivered; the reason needs at least 3 characters.", "取消栏只在未收款且未交付时出现，原因至少 3 个字符。"],
    },
    {
      q: ["สต๊อกของบิลรอปิดถูกจัดการอย่างไร", "How is stock handled for a pending bill?", "待结单据的库存如何处理？"],
      choices: [
        ["ถูกกันจำนวนไว้ และตัด On Hand เมื่อปิดบิลสำเร็จ", "It's reserved, and On Hand is deducted when the bill closes", "库存被预留，结单成功后扣减 On Hand"],
        ["ตัด On Hand ทันทีตั้งแต่สร้าง", "On Hand is deducted immediately at creation", "创建时立即扣减 On Hand"],
        ["ไม่กระทบสต๊อกเลย", "Stock isn't affected at all", "完全不影响库存"],
        ["ย้ายไปคลังพักตรวจ", "It moves to quarantine", "移到待检仓"],
      ],
      answer: 0,
      explain: ["สต๊อกขายได้ถูกกันไว้สำหรับรายการที่มีสต๊อก ส่วน On Hand ตัดตอนปิดบิล จึงไม่ขายเครื่องเดียวกันซ้ำ", "Sellable stock is reserved; On Hand drops at close, so the same unit isn't sold twice.", "可售库存被预留，On Hand 在结单时扣减，避免同一件重复销售。"],
    },
  ],

  "ops-work-create": [
    {
      q: ["สร้างงานใหม่แล้วกด “บันทึก” ไม่ได้ น่าจะขาดอะไร", "You can't click “Save” on a new task. What's probably missing?", "新建任务时无法点「保存」，可能缺少什么？"],
      choices: [
        ["กำหนดเสร็จ", "Due time", "截止时间"],
        ["ชื่องาน หรือผู้รับผิดชอบ", "The title or the assignee", "任务名称或负责人"],
        ["ข้อความส่งต่อ", "The hand-off note", "转派说明"],
        ["รายละเอียด", "The details", "详情"],
      ],
      answer: 1,
      explain: ["ปุ่มบันทึกต้องมีชื่องานและผู้รับผิดชอบ ช่องอื่นไม่บังคับ", "Save needs a title and an assignee; other fields are optional.", "保存需要任务名称和负责人，其他字段可选。"],
    },
    {
      q: ["เวลาส่งต่องานให้คนอื่น ควรเขียนอะไรในช่อง “ข้อความอัปเดต / เหตุผลส่งต่อ”", "When handing off a task, what goes in “Update note / hand-off reason”?", "转派任务时，「更新说明/转派原因」应写什么？"],
      choices: [
        ["เว้นว่างไว้", "Leave it blank", "留空"],
        ["ชื่อตัวเอง", "Your own name", "自己的名字"],
        ["สิ่งที่ผู้รับงานต่อควรรู้ เช่น ทำถึงไหนแล้ว ติดอะไร", "What the next person should know — progress so far, blockers", "接手人需要了解的内容——进度、卡点"],
        ["เบอร์โทรลูกค้าเท่านั้น", "Only the customer's phone number", "只写客户电话"],
      ],
      answer: 2,
      explain: ["ข้อความนี้อยู่ในประวัติงาน ช่วยให้คนรับต่อทำต่อได้ทันทีโดยไม่ต้องถามซ้ำ", "It stays in the task history so the next person can continue without asking again.", "说明会保留在任务历史中，接手人无需再问即可继续。"],
    },
    {
      q: ["ตอนสร้างงานใหม่ ทำไมเปลี่ยนช่องสถานะไม่ได้", "Why can't you change the status while creating a new task?", "新建任务时为什么不能修改状态？"],
      choices: [
        ["สถานะเปลี่ยนได้หลังสร้างงานแล้ว งานใหม่เริ่มที่สถานะแรกเสมอ", "Status can be changed once the task exists; new tasks always start at the first status", "任务建立后才能改状态，新任务总是从初始状态开始"],
        ["ต้องเป็นหัวหน้าเท่านั้น", "Only leads can", "只有主管可以"],
        ["ระบบผิดพลาด", "It's a bug", "系统错误"],
        ["ต้องใส่กำหนดเสร็จก่อน", "You must set a due time first", "必须先设截止时间"],
      ],
      answer: 0,
      explain: ["ช่องสถานะปิดไว้สำหรับงานใหม่ เปิดแก้ได้เมื่อเปิดงานเดิมมาแก้ไข", "The status field is locked for new tasks and editable when you reopen an existing one.", "新任务的状态栏被锁定，打开已有任务编辑时才可修改。"],
    },
    {
      q: ["งานที่เลยกำหนดเสร็จจะแสดงอย่างไร", "How are tasks past their due time shown?", "超过截止时间的任务如何显示？"],
      choices: [
        ["หายไปจากรายการ", "They disappear from the list", "从列表中消失"],
        ["ถูกปิดอัตโนมัติ", "They close automatically", "自动关闭"],
        ["ย้ายไปให้หัวหน้า", "They move to the lead", "转给主管"],
        ["ขึ้นสีแดง “เกินกำหนด” ในรายการและปฏิทิน", "They show red “Overdue” in lists and the calendar", "在列表和日历中显示红色「已逾期」"],
      ],
      answer: 3,
      explain: ["งานเกินกำหนดยังเปิดอยู่ แต่ขึ้นสีแดงและนับในช่อง “เกินกำหนด” ให้ตามก่อน", "Overdue tasks stay open but turn red and count under “Overdue” for priority follow-up.", "逾期任务仍保持开启，但显示红色并计入「已逾期」以优先跟进。"],
    },
  ],

  "ops-work-track": [
    {
      q: ["หัวหน้าอยากเห็นงานของลูกทีมทั้งหมด ควรเลือกอะไร", "A lead wants to see all of their team's tasks. What to choose?", "主管想看全部团队任务，应选择什么？"],
      choices: [
        ["ของฉัน", "Mine", "我的"],
        ["ส่งต่อโดยฉัน", "Assigned by me", "我分派的"],
        ["ทีมที่ดูแล", "My team", "我管理的团队"],
        ["ปฏิทินขาย", "Sales calendar", "销售日历"],
      ],
      answer: 2,
      explain: ["“ทีมที่ดูแล” แสดงงานของทั้งทีม และขึ้นเฉพาะผู้ที่มีสิทธิ์ดูงานทีม", "“My team” shows the whole team's tasks and appears only for those allowed to see team work.", "「我管理的团队」显示全队任务，仅对有团队查看权限的人显示。"],
    },
    {
      q: ["กดช่อง “เกินกำหนด” ในแถวตัวเลขด้านบน จะเกิดอะไรขึ้น", "What happens when you click the “Overdue” count at the top?", "点击上方的「已逾期」数字会怎样？"],
      choices: [
        ["ลบงานที่เกินกำหนดทั้งหมด", "All overdue tasks are deleted", "删除所有逾期任务"],
        ["พาไปแท็บรายการงานที่กรองงานที่ยังเปิดไว้ให้", "It jumps to the task list filtered to open tasks", "跳转到已筛选未完成任务的任务列表"],
        ["ส่งแจ้งเตือนให้ทุกคน", "It notifies everyone", "通知所有人"],
        ["ไม่มีอะไรเกิดขึ้น", "Nothing happens", "没有反应"],
      ],
      answer: 1,
      explain: ["ช่องตัวเลขทุกช่องกดได้ พาไปรายการหรือปฏิทินที่กรองไว้", "Every count is clickable and opens the filtered list or calendar.", "每个数字都可点击，跳转到已筛选的列表或日历。"],
    },
    {
      q: ["งานที่มีป้าย “บิลรอปิด” ปิดอย่างไร", "How does a task tagged “Pending bill” get closed?", "带「待结单据」标签的任务如何关闭？"],
      choices: [
        ["ปิดเองเมื่อบิลต้นทางถูกปิดหรือยกเลิก", "It closes itself when the source bill is closed or cancelled", "来源单据结清或取消时自动关闭"],
        ["ต้องลบทิ้ง", "It must be deleted", "必须删除"],
        ["ต้องให้เจ้าของปิด", "Only the owner can close it", "只能由店主关闭"],
        ["ปิดอัตโนมัติทุกเที่ยงคืน", "It closes automatically at midnight", "每晚午夜自动关闭"],
      ],
      answer: 0,
      explain: ["งานที่ผูกกับบิลรอปิดจะเสร็จตามสถานะบิลจริง ไม่ต้องปิดเอง", "Tasks linked to a pending bill follow the real bill status — no manual closing.", "关联待结单据的任务随单据实际状态完成，无需手动关闭。"],
    },
    {
      q: ["อยากย้ายงานจาก “กำลังทำ” เป็น “ติดขัด” อย่างรวดเร็ว ทำอย่างไร", "Fastest way to move a task from “In progress” to “Blocked”?", "如何快速把任务从「进行中」改为「受阻」？"],
      choices: [
        ["ลบงานแล้วสร้างใหม่", "Delete and recreate it", "删除后重建"],
        ["ไปแท็บปฏิทินขาย", "Go to the Sales calendar tab", "去销售日历标签"],
        ["ปักหมุดงาน", "Pin the task", "置顶任务"],
        ["ในแท็บรายการงาน สลับเป็น “บอร์ด” แล้วเลือกสถานะใต้การ์ด", "In Task list, switch to “Board” and choose the status under the card", "在任务列表切换到「看板」，在卡片下方选择状态"],
      ],
      answer: 3,
      explain: ["มุมมองบอร์ดมีช่องเลือกสถานะใต้การ์ดแต่ละใบ เปลี่ยนได้ทันที", "Board view has a status selector under each card for instant changes.", "看板视图每张卡片下都有状态选择框，可即时更改。"],
    },
  ],

  "ops-approvals": [
    {
      q: ["ต้องการดูเฉพาะคำขอที่ยังไม่มีใครตัดสิน ทำอย่างไร", "You want only undecided requests. How?", "只想看尚未处理的申请，怎么做？"],
      choices: [
        ["กด “รออนุมัติ” ที่มุมขวาบน", "Click “Pending” at the top right", "点击右上角「待审批」"],
        ["เรียงตามวันที่", "Sort by date", "按日期排序"],
        ["ไปหน้า Audit log", "Go to the Audit log", "去审计日志"],
        ["ดาวน์โหลดไฟล์", "Download a file", "下载文件"],
      ],
      answer: 0,
      explain: ["ตัวเลือก ทั้งหมด / รออนุมัติ ใช้กรองคำขอที่ยังรอตัดสิน", "The All / Pending toggle filters to requests still awaiting a decision.", "全部/待审批切换可筛选仍待处理的申请。"],
    },
    {
      q: ["ทำไมผู้จัดการสาขา A ไม่เห็นคำขอของสาขา B", "Why doesn't branch A's manager see branch B's requests?", "为什么 A 店经理看不到 B 店的申请？"],
      choices: [
        ["คำขอของสาขา B ถูกลบ", "Branch B's requests were deleted", "B 店申请被删除"],
        ["ระบบยังไม่ซิงก์", "The system hasn't synced", "系统尚未同步"],
        ["หน้านี้แสดงเฉพาะสาขาที่ผู้ใช้มีสิทธิ์ดูแล", "The page shows only branches the user is allowed to manage", "此页只显示用户有权负责的门店"],
        ["ต้องกดรีเฟรช 3 ครั้ง", "You must refresh 3 times", "需刷新 3 次"],
      ],
      answer: 2,
      explain: ["คำขอถูกกรองตามสาขาที่คุณมีสิทธิ์มองเห็น", "Requests are filtered by the branches you can see.", "申请按你有权查看的门店筛选。"],
    },
    {
      q: ["ก่อนกด ✓ อนุมัติส่วนลดเกินสิทธิ์ ควรดูอะไร", "Before clicking ✓ on an over-limit discount, what should you check?", "批准超权限折扣前应查看什么？"],
      choices: [
        ["สีของป้ายสถานะ", "The status tag colour", "状态标签颜色"],
        ["เหตุผลใต้ประเภทคำขอ ยอดเงิน และผู้ขอ", "The reason under the type, the amount and the requester", "类型下方的原因、金额和申请人"],
        ["จำนวนคำขอทั้งหมดในหน้า", "The total number of requests", "页面申请总数"],
        ["ไม่ต้องดู อนุมัติได้เลย", "Nothing — just approve", "无需查看直接批准"],
      ],
      answer: 1,
      explain: ["การตัดสินถูกบันทึกในชื่อคุณ จึงควรอ่านเหตุผล ยอดเงิน และผู้ขอทุกครั้ง", "Decisions are recorded under your name, so always read the reason, amount and requester.", "决定会以你的名义记录，务必查看原因、金额和申请人。"],
    },
    {
      q: ["ทำไมบางแถวไม่มีปุ่ม ✓ / ✕", "Why do some rows have no ✓ / ✕ buttons?", "为什么有些行没有 ✓ / ✕ 按钮？"],
      choices: [
        ["ผู้ใช้ไม่มีสิทธิ์ดู", "You lack view permission", "无查看权限"],
        ["คำขอนั้นหมดอายุและถูกลบ", "The request expired and was deleted", "申请已过期被删除"],
        ["ต้องเลื่อนหน้าจอไปขวา", "You need to scroll right", "需向右滚动"],
        ["คำขอนั้นตัดสินไปแล้ว (อนุมัติหรือปฏิเสธ)", "That request is already decided (approved or rejected)", "该申请已处理（批准或拒绝）"],
      ],
      answer: 3,
      explain: ["ปุ่มขึ้นเฉพาะคำขอที่ “รออนุมัติ” คำขอที่ตัดสินแล้วแสดงชื่อผู้อนุมัติแทน", "Buttons appear only on pending requests; decided ones show the approver instead.", "按钮只在「待审批」申请上显示，已处理的显示审批人。"],
    },
  ],

  "ops-activity": [
    {
      q: ["พบว่าข้อมูลสาขาถูกเปลี่ยน อยากรู้ว่าใครแก้และค่าเดิมเป็นอะไร ควรดูที่ไหน", "A branch setting changed. To see who edited it and the old value, where do you look?", "门店设置被修改，想知道谁改的、原值是多少，应在哪里看？"],
      choices: [
        ["บันทึกการแก้ไข กรองประเภท “สาขา” แล้วกางรายการดูค่าก่อน → หลัง", "Activity log — filter type “Branch” and expand to see before → after", "操作日志——筛选类型「门店」并展开查看修改前 → 后"],
        ["ศูนย์เอกสาร", "Document Center", "单据中心"],
        ["หน้าปิดงวด", "Period close", "结账页"],
        ["หน้าอนุมัติ", "Approvals", "审批页"],
      ],
      answer: 0,
      explain: ["บันทึกการแก้ไขเก็บผู้แก้ ฟิลด์ ค่าเดิม ค่าใหม่ และเวลา ของการแก้ไขหลังบ้าน", "The Activity log records who, which field, old/new values and when for backend edits.", "操作日志记录后台修改的操作人、字段、新旧值和时间。"],
    },
    {
      q: ["ในรายละเอียดการแก้ไข ค่าที่ขีดฆ่าสีแดงคืออะไร", "In the change details, what is the red struck-through value?", "修改详情中红色删除线的值是什么？"],
      choices: [
        ["ค่าที่ผิดกฎ", "An invalid value", "违规的值"],
        ["ค่าที่ยังไม่บันทึก", "An unsaved value", "未保存的值"],
        ["ค่าเดิมก่อนแก้ไข", "The old value before the edit", "修改前的旧值"],
        ["ค่าที่ถูกลบทั้งรายการ", "A value from a deleted item", "已删除项的值"],
      ],
      answer: 2,
      explain: ["รูปแบบคือ ค่าเดิม (แดง ขีดฆ่า) → ค่าใหม่ (เขียว)", "The format is old value (red, struck) → new value (green).", "格式为 旧值（红色删除线）→ 新值（绿色）。"],
    },
    {
      q: ["พนักงานที่ไม่มีสิทธิ์ดู audit เปิดหน้าบันทึกการแก้ไข จะเห็นอะไร", "A staff member without audit permission opens the Activity log. What do they see?", "无审计权限的员工打开操作日志，会看到什么？"],
      choices: [
        ["ของทุกคน", "Everyone's edits", "所有人的修改"],
        ["เฉพาะการแก้ไขของตัวเอง", "Only their own edits", "仅自己的修改"],
        ["ไม่เห็นอะไรเลย", "Nothing at all", "什么都看不到"],
        ["เฉพาะของหัวหน้า", "Only their lead's edits", "仅主管的修改"],
      ],
      answer: 1,
      explain: ["คนที่มีสิทธิ์ดู audit เห็นทุกคน คนอื่นเห็นเฉพาะของตัวเอง และตัวกรองคนจะไม่แสดง", "Audit-permitted users see everyone; others see only their own, without the person filter.", "有审计权限的人看全部，其他人只看自己的，且不显示人员筛选。"],
    },
    {
      q: ["เหตุการณ์แบบไหนควรไปดูใน Audit log แทนบันทึกการแก้ไข", "Which events belong in the Audit log rather than the Activity log?", "哪类事件应在审计日志而非操作日志中查看？"],
      choices: [
        ["การแก้ชื่อสาขา", "Renaming a branch", "修改门店名称"],
        ["การเพิ่มสินค้าในหลังบ้าน", "Adding a product in the backend", "后台新增商品"],
        ["การแก้สิทธิ์พนักงานรายฟิลด์", "Field-level permission edits", "字段级权限修改"],
        ["การขาย ยกเลิกบิล และเปิดลิ้นชักที่หน้าร้าน", "Sales, voids and drawer opens at the store", "门店的销售、作废和开钱箱"],
      ],
      answer: 3,
      explain: ["บันทึกการแก้ไขเน้นการแก้ข้อมูลหลังบ้านรายฟิลด์ ส่วนเหตุการณ์หน้าร้านอยู่ใน Audit log", "The Activity log covers field-level backend edits; store events are in the Audit log.", "操作日志侧重后台字段级修改，门店事件在审计日志中。"],
    },
  ],

  "ops-audit": [
    {
      q: ["ทำไม Audit log จึงใช้เป็นหลักฐานได้", "Why can the Audit log serve as evidence?", "为什么审计日志可以作为证据？"],
      choices: [
        ["เพราะเป็นแบบเพิ่มอย่างเดียว ไม่มีใครแก้หรือลบได้", "It's append-only — nobody can edit or delete it", "它只增不改，任何人都无法修改或删除"],
        ["เพราะเจ้าของตรวจทุกรายการ", "The owner reviews every entry", "店主审核每条记录"],
        ["เพราะพิมพ์ออกมาได้", "It can be printed", "可以打印"],
        ["เพราะเก็บแค่ 7 วัน", "It only keeps 7 days", "只保存 7 天"],
      ],
      answer: 0,
      explain: ["บันทึกแบบ append-only ทำให้ข้อมูลไม่ถูกแก้ภายหลัง ตรวจย้อนได้จริง", "Append-only means records can't be altered later, so they're trustworthy.", "只增记录不能事后修改，因此可信可追溯。"],
    },
    {
      q: ["สงสัยว่ามีการยกเลิกบิลผิดปกติเมื่อวาน ควรตั้งตัวกรองอย่างไร", "You suspect unusual voids yesterday. How do you filter?", "怀疑昨天有异常作废，应如何筛选？"],
      choices: [
        ["ช่วง “ทั้งหมด” และประเภท “เข้าระบบ”", "Range “All”, type “Login”", "范围「全部」、类型「登录」"],
        ["ค้นชื่อสินค้า", "Search a product name", "搜索商品名称"],
        ["ช่วง 7D และประเภท “ยกเลิกบิล” แล้วดูแถวของเมื่อวาน", "Range 7D, type “Void”, then look at yesterday's rows", "范围 7D、类型「作废」，再查看昨天的记录"],
        ["ไปหน้าศูนย์เอกสาร", "Go to the Document Center", "去单据中心"],
      ],
      answer: 2,
      explain: ["เลือกช่วงที่ครอบคลุมเมื่อวานแล้วกรองประเภทเหตุการณ์ที่สงสัย", "Pick a range covering yesterday and filter to the suspected event type.", "选择覆盖昨天的范围并筛选可疑事件类型。"],
    },
    {
      q: ["แถวที่มีไอคอนไวไฟขีดฆ่าหมายถึงอะไร", "What does a crossed Wi-Fi icon on a row mean?", "带划线 Wi-Fi 图标的行表示什么？"],
      choices: [
        ["ข้อมูลเสียหาย", "The data is corrupt", "数据损坏"],
        ["เหตุการณ์ทำตอนเครื่องออฟไลน์ แล้วซิงก์ภายหลัง", "The event happened offline and synced later", "该事件在离线时发生，之后同步"],
        ["ถูกลบไปแล้ว", "It was deleted", "已被删除"],
        ["ยังไม่อนุมัติ", "Not yet approved", "尚未审批"],
      ],
      answer: 1,
      explain: ["ไอคอนนี้บอกว่าทำตอนออฟไลน์ ช่วยอธิบายเวลาที่ข้อมูลเข้าระบบช้ากว่าเหตุการณ์จริง", "It marks offline actions — useful when data arrived later than the real event.", "此图标表示离线操作，可解释数据晚于实际事件进入系统的情况。"],
    },
    {
      q: ["ต้องส่งรายการเหตุการณ์ที่กรองไว้ให้ฝ่ายบัญชีเป็นเอกสารแนบ ทำอย่างไร", "You must send the filtered events to accounting as an attachment. How?", "需要把筛选后的事件作为附件发给财务，怎么做？"],
      choices: [
        ["คัดลอกทีละแถว", "Copy row by row", "逐行复制"],
        ["เปิดรายละเอียดทุกแถวแล้วจับภาพ", "Open every row and screenshot it", "逐行打开并截图"],
        ["ขอสิทธิ์ฐานข้อมูล", "Request database access", "申请数据库权限"],
        ["กด CSV หรือ PDF ซึ่งดาวน์โหลดเฉพาะรายการที่กรองอยู่", "Click CSV or PDF — it downloads just the filtered events", "点击 CSV 或 PDF，只下载当前筛选的事件"],
      ],
      answer: 3,
      explain: ["ปุ่ม CSV/PDF ส่งออกรายการที่กรองอยู่ พร้อมเวลา การกระทำ พนักงาน สาขา Ref ยอด และรายละเอียด", "CSV/PDF export the filtered events with time, action, employee, branch, ref, amount and details.", "CSV/PDF 导出当前筛选事件，含时间、动作、员工、门店、参考号、金额和详情。"],
    },
  ],
};
