import type { QuizBank } from "./types";

// ข้อสอบท้ายบท — หน้าร้านเพิ่มเติม (topics/pos-more.ts)
export const BANK: QuizBank = {
  // ── เข้าสู่ระบบหน้าร้าน ──
  "posx-login": [
    {
      q: ["วิธีหลักในการเข้าสู่ระบบหน้าร้านคืออะไร", "What is the main way to sign in at the store?", "门店登录的主要方式是什么？"],
      choices: [
        ["รหัส PIN พนักงาน", "Staff PIN", "员工 PIN"],
        ["บัญชีกลาง SHD", "SHD central account", "SHD 中央账号"],
        ["ใช้ชื่อผู้ใช้ของหัวหน้า", "The supervisor's login", "主管的账号"],
        ["ไม่ต้องเข้าสู่ระบบ", "No sign-in needed", "无需登录"],
      ],
      answer: 1,
      explain: ["บัญชีกลาง SHD คือวิธีหลัก ส่วน PIN พนักงานเป็นวิธีสำรอง", "The SHD central account is the main method; the staff PIN is the backup.", "SHD 中央账号是主要方式，员工 PIN 为备用。"],
    },
    {
      q: ["ใส่ PIN แล้วระบบแสดงรายชื่อหลายคนให้เลือก แปลว่าอะไร", "After entering a PIN a list of names appears. Why?", "输入 PIN 后出现多个名字让选择，这说明什么？"],
      choices: [
        ["PIN ผิด", "The PIN is wrong", "PIN 错误"],
        ["ต้องเลือกสาขาก่อน", "You must pick a branch first", "需先选门店"],
        ["ระบบล่ม", "The system is down", "系统故障"],
        ["PIN นี้ตรงกับพนักงานหลายคน ต้องเลือกชื่อตัวเองให้ถูก", "The PIN matches several employees — pick your own name", "该 PIN 匹配多名员工，须选对自己的名字"],
      ],
      answer: 3,
      explain: ["PIN ซ้ำกันหลายคนจะให้เลือกชื่อ ต้องเลือกให้ถูกเพราะบิลและบันทึกผูกกับชื่อนั้น ควรขอแอดมินตั้ง PIN ไม่ให้ซ้ำ", "A shared PIN asks you to pick a name; pick correctly because bills and logs are tied to it. Ask for a unique PIN.", "PIN 重复时需选名字，务必选对，因为单据与记录都绑定该名字。建议设置不重复的 PIN。"],
    },
    {
      q: ["ก่อนส่งเครื่องขายให้เพื่อนร่วมงานใช้ต่อ ควรทำอะไร", "Before handing the till to a colleague, what should you do?", "把收银机交给同事前应做什么？"],
      choices: [
        ["กด “ออกจากระบบ / สลับผู้ใช้” แล้วให้เขาเข้าด้วยบัญชีหรือ PIN ของตัวเอง", "Tap “Log out / switch user” and let them sign in with their own account or PIN", "点「退出 / 切换用户」，让对方用自己的账号或 PIN 登录"],
        ["ปิดหน้าจอเฉย ๆ", "Just turn off the screen", "直接关屏"],
        ["บอกรหัส PIN ของเราให้เพื่อน", "Tell them your PIN", "把自己的 PIN 告诉对方"],
        ["ไม่ต้องทำอะไร ใช้ชื่อเดิมได้", "Nothing — keep using your name", "什么都不用做，继续用原名字"],
      ],
      answer: 0,
      explain: ["ถ้าไม่สลับผู้ใช้ บิลใหม่จะไปเป็นชื่อคนเดิม ทำให้ยอดขายและความรับผิดชอบผิดคน", "Without switching, new bills go under the previous person's name.", "不切换的话，新单据会记在前一人名下。"],
    },
    {
      q: ["ระบบเลือกสาขาให้อัตโนมัติหลังเข้าสู่ระบบในกรณีใด", "When is the branch picked automatically after sign-in?", "登录后什么情况下会自动选择门店？"],
      choices: [
        ["ทุกครั้ง", "Always", "每次都会"],
        ["เฉพาะหัวหน้า", "Only for supervisors", "仅主管"],
        ["เฉพาะคนที่ดูแลสาขาเดียว", "Only if you cover exactly one branch", "仅负责单一门店的人"],
        ["ไม่เคยเลือกให้", "Never", "从不"],
      ],
      answer: 2,
      explain: ["ระบบเลือกให้เฉพาะคนที่มีสาขาเดียว คนที่ดูแลหลายสาขาต้องเลือกเองที่หน้าขายก่อนรับเงิน", "Only single-branch users get it automatically; others pick it on the sell screen before payment.", "仅单店人员自动选择；多店人员需在收款前于销售页自行选择。"],
    },
    {
      q: ["บัญชีกลางขึ้นกล่องสีเหลือง “ยังไม่ได้รับสิทธิ์ใช้งาน SHD POS” ต้องทำอย่างไร", "The central account shows a yellow “not granted access to SHD POS” box. What now?", "中央账号显示黄色提示「尚未获得 SHD POS 使用权限」，怎么办？"],
      choices: [
        ["กดเข้าสู่ระบบซ้ำหลายครั้ง", "Keep pressing sign in", "反复点登录"],
        ["ติดต่อแอดมินให้เพิ่มสิทธิ์", "Ask an admin to grant access", "联系管理员开通权限"],
        ["ใช้บัญชีของเพื่อนแทน", "Use a colleague's account", "借用同事账号"],
        ["ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据"],
      ],
      answer: 1,
      explain: ["บัญชียังไม่ได้รับสิทธิ์ ต้องให้แอดมินเพิ่มสิทธิ์ ห้ามใช้บัญชีคนอื่น", "The account lacks access — an admin must grant it. Never use someone else's account.", "账号未获授权，须由管理员开通，切勿借用他人账号。"],
    },
  ],

  // ── แดชบอร์ดสาขา ──
  "posx-dashboard": [
    {
      q: ["แดชบอร์ดหน้าร้านแสดงข้อมูลของสาขาใด", "Which branch does the store dashboard show?", "门店仪表板显示哪个门店的数据？"],
      choices: [
        ["ทุกสาขารวมกัน", "All branches combined", "所有门店合计"],
        ["สาขาที่เลือกอยู่บนแถบด้านบน", "The branch selected in the top bar", "顶部所选门店"],
        ["สาขาที่ขายดีที่สุด", "The best-selling branch", "销量最好的门店"],
        ["สาขาบ้านของพนักงาน", "The employee's home branch only", "员工所属门店"],
      ],
      answer: 1,
      explain: ["แสดงเฉพาะสาขาที่เลือกบนแถบด้านบน และรีเฟรชเองประมาณทุก 45 วินาที", "Only the branch selected in the top bar, refreshing about every 45 seconds.", "仅显示顶部所选门店，约每 45 秒自动刷新。"],
    },
    {
      q: ["UPT บนแดชบอร์ดหมายถึงอะไร", "What does UPT mean on the dashboard?", "仪表板上的 UPT 是什么意思？"],
      choices: [
        ["ยอดเงินต่อชั่วโมง", "Sales per hour", "每小时销售额"],
        ["จำนวนบิลที่ยกเลิก", "Voided bills", "作废单数"],
        ["จำนวนชิ้นต่อบิล", "Units per bill", "每单件数"],
        ["กำไรต่อชิ้น", "Profit per unit", "每件利润"],
      ],
      answer: 2,
      explain: ["UPT = จำนวนชิ้นต่อบิล ถ้าต่ำแปลว่าลูกค้าซื้อทีละชิ้น ลองแนะนำอุปกรณ์เสริม", "UPT = units per bill; low UPT suggests offering accessories.", "UPT = 每单件数，偏低时可推荐配件。"],
    },
    {
      q: ["ตัวเลข % บนการ์ดเทียบกับอะไร", "What does the % on each card compare against?", "卡片上的 % 与什么比较？"],
      choices: [
        ["ช่วงก่อนหน้าที่ยาวเท่ากัน", "The previous period of the same length", "等长的上一时段"],
        ["เป้าหมายประจำเดือน", "The monthly target", "月度目标"],
        ["สาขาอื่น", "Other branches", "其他门店"],
        ["ปีที่แล้วทั้งปี", "The whole of last year", "去年全年"],
      ],
      answer: 0,
      explain: ["ระบบเทียบกับช่วงก่อนหน้าที่ยาวเท่ากับช่วงที่เลือก", "It compares with the previous period of the same length as the one selected.", "与所选时段等长的上一时段比较。"],
    },
    {
      q: ["การ์ด “สินค้าใกล้หมด” ควรใช้ทำอะไร", "What should you do with the “Low stock” card?", "「库存偏低」卡片应如何使用？"],
      choices: [
        ["ไม่ต้องสนใจ ระบบเติมให้เอง", "Ignore it — restocking is automatic", "不用管，系统会自动补货"],
        ["ลบสินค้าออกจากระบบ", "Delete those products", "删除这些商品"],
        ["ปรับสต๊อกให้เป็นศูนย์", "Adjust them to zero", "把库存调为零"],
        ["ขอโอนจากสาขาอื่นหรือแจ้งหัวหน้าก่อนของขาด", "Request a transfer or tell a supervisor before it runs out", "缺货前申请调拨或告知主管"],
      ],
      answer: 3,
      explain: ["รายการที่ถึงหรือต่ำกว่าจุดสั่งซื้อ ควรขอโอนหรือแจ้งหัวหน้าก่อนลูกค้ามาแล้วไม่มีของ", "Items at or below reorder point — request a transfer or escalate before the shelf is empty.", "达到或低于补货点的商品，应在缺货前申请调拨或上报。"],
    },
    {
      q: ["ถ้าเปิดกะอยู่ การ์ดเงินสดรับบอกอะไรเพิ่ม", "With a shift open, what extra does the cash card show?", "开班时现金卡还显示什么？"],
      choices: [
        ["ยอดโอนเข้าธนาคาร", "Bank transfers", "银行转账额"],
        ["เงินสดที่ควรมีในลิ้นชัก", "Expected cash in the drawer", "钱箱应有现金"],
        ["ค่าคอมของพนักงาน", "Staff commission", "员工提成"],
        ["จำนวนลูกค้าใหม่", "New customers", "新客户数"],
      ],
      answer: 1,
      explain: ["การ์ดเงินสดแสดง “เงินสดที่ควรมี” ใช้เทียบกับเงินจริงก่อนปิดกะ", "It shows expected cash, to compare with the real count before closing the shift.", "显示「应有现金」，交班前与实点现金核对。"],
    },
  ],

  // ── งานของฉัน ──
  "posx-work": [
    {
      q: ["แท็บที่เปิดมาเป็นค่าเริ่มต้นในหน้างานของฉันคืออะไร", "Which tab opens by default in My work?", "「我的工作」默认打开哪个标签？"],
      choices: [
        ["รายการงาน", "Task list", "任务列表"],
        ["ปฏิทินงาน", "Task calendar", "任务日历"],
        ["ปฏิทินขาย", "Sales calendar", "销售日历"],
        ["ภาพรวม", "Overview", "概览"],
      ],
      answer: 2,
      explain: ["หน้าเปิดมาที่ปฏิทินขาย ส่วนภาพรวม รายการงาน และปฏิทินงานอยู่แท็บถัดไป", "It opens on the Sales calendar; Overview, Task list and Task calendar are the other tabs.", "默认打开销售日历，其余为概览、任务列表和任务日历。"],
    },
    {
      q: ["พนักงานขายเห็นยอดอะไรในปฏิทินขาย", "What sales does a salesperson see in the sales calendar?", "销售员在销售日历中能看到什么销售？"],
      choices: [
        ["เฉพาะยอดของตัวเอง", "Only their own sales", "仅自己的业绩"],
        ["ยอดทั้งบริษัท", "The whole company", "全公司"],
        ["ยอดทุกสาขาในแบรนด์", "All branches of the brand", "品牌全部门店"],
        ["ไม่เห็นยอดเลย", "No sales at all", "完全看不到"],
      ],
      answer: 0,
      explain: ["ปฏิทินขายแสดงตามสิทธิ์: พนักงานขายเห็น “ยอดของฉัน” หัวหน้าเห็นตามสาขา/แบรนด์ที่ดูแล", "It follows access: salespeople see “My sales”, supervisors see the branches/brands they manage.", "按权限显示：销售员看「我的业绩」，主管看所负责门店/品牌。"],
    },
    {
      q: ["บิล “ขายก่อน รอปิดบิล” นับในยอดขายของปฏิทินขายหรือไม่", "Do “Sell now, close later” bills count in the sales calendar total?", "「先售待结单」单据计入销售日历的销售额吗？"],
      choices: [
        ["นับทันทีที่รับเงิน", "Yes, as soon as paid", "收款即计入"],
        ["นับครึ่งหนึ่ง", "Half of it counts", "计入一半"],
        ["นับเฉพาะของหัวหน้า", "Only for supervisors", "仅主管计入"],
        ["ไม่นับ แสดงแยกจนกว่าจะปิดบิล", "No — shown separately until the bill closes", "不计入，结单前单独显示"],
      ],
      answer: 3,
      explain: ["บิลรอปิดแสดงแยก ยังไม่รวมในยอดขายจนกว่าจะปิดบิล", "Pending bills are shown separately and only count once closed.", "待结单单独显示，结单后才计入销售额。"],
    },
    {
      q: ["งานที่มีป้าย “บิลรอปิด” หรือ “บิล → JST” ปิดอย่างไร", "How do tasks tagged “Pending bill” or “Bill → JST” get closed?", "带「待结单据」或「单据 → JST」标签的任务如何关闭？"],
      choices: [
        ["ต้องกดเสร็จเองทุกครั้ง", "You must mark them done manually", "必须手动标记完成"],
        ["ปิดเองเมื่อรายการต้นทางเสร็จ", "They close by themselves when the source is resolved", "来源处理完后自动关闭"],
        ["หัวหน้าต้องลบทิ้ง", "A supervisor deletes them", "由主管删除"],
        ["หายไปเองหลัง 24 ชั่วโมง", "They vanish after 24 hours", "24 小时后自动消失"],
      ],
      answer: 1,
      explain: ["งานที่ระบบสร้างจากรายการต้นทาง จะปิดเองเมื่อบิลหรือใบโอนต้นทางเสร็จ", "System tasks close automatically when the source bill or transfer is resolved.", "系统任务在来源单据或调拨处理完后自动关闭。"],
    },
    {
      q: ["ตัวเลือก “ส่งต่อโดยฉัน” แสดงงานแบบใด", "What does “Assigned by me” show?", "「我分派的」显示哪些任务？"],
      choices: [
        ["งานที่คุณมอบให้คนอื่น", "Tasks you gave to others", "您交给他人的任务"],
        ["งานที่มอบให้คุณ", "Tasks assigned to you", "分派给您的任务"],
        ["งานทั้งทีม", "All team tasks", "整个团队的任务"],
        ["งานที่เสร็จแล้วเท่านั้น", "Only finished tasks", "仅已完成任务"],
      ],
      answer: 0,
      explain: ["ของฉัน = งานที่มอบให้คุณ · ส่งต่อโดยฉัน = งานที่คุณมอบให้คนอื่น · ทีมที่ดูแล = เฉพาะหัวหน้า", "Mine = assigned to you · Assigned by me = given to others · My team = supervisors only.", "我的 = 分派给您 · 我分派的 = 您交给他人 · 我管理的团队 = 仅主管。"],
    },
  ],

  // ── ขายก่อน รอปิดบิล ──
  "posx-deferred": [
    {
      q: ["สถานการณ์ใดควรใช้ “ขายก่อน รอปิดบิล”", "When should you use “Sell now, close later”?", "什么情况应使用「先售待结单」？"],
      choices: [
        ["ลูกค้ายังไม่ตัดสินใจซื้อ", "The customer hasn't decided yet", "顾客尚未决定购买"],
        ["ลูกค้าอยากได้ส่วนลดเพิ่ม", "The customer wants an extra discount", "顾客想要更多折扣"],
        ["ลูกค้าจ่ายและรับของแล้ว แต่ SN ยังไม่เข้าระบบหรือรอยืนยันราคา", "The customer paid and took the goods, but the SN isn't in the system or the price is pending", "顾客已付款取货，但 SN 未入系统或价格待确认"],
        ["ลูกค้าจะมารับของวันหลัง", "The customer will collect another day", "顾客改天来取货"],
      ],
      answer: 2,
      explain: ["ใช้เมื่อขายจริงแล้วแต่ข้อมูลยังไม่ครบ ลูกค้าที่ยังไม่ตัดสินใจใช้ใบเสนอราคา ส่วนมารับวันหลังใช้ “รอรับของ”", "It's for real sales with incomplete data. Undecided customers get a quotation; later collection uses Pickups.", "用于已实际销售但资料不全。未决定的顾客用报价单，改天取货用「待取货」。"],
    },
    {
      q: ["ช่องใดบังคับกรอกในหน้าต่าง “ขายก่อน” ก่อนรับชำระ", "Which field is required in the “Sell now” dialog before payment?", "「先售」弹窗中收款前必须填写哪一项？"],
      choices: [
        ["อีเมลลูกค้า", "Customer email", "客户邮箱"],
        ["เหตุผลที่ต้องขายก่อน / ข้อมูลที่ยังขาด", "Reason / missing information", "先售原因 / 缺少的资料"],
        ["รหัสคูปอง", "Coupon code", "优惠券码"],
        ["รูปถ่ายสินค้า", "A product photo", "商品照片"],
      ],
      answer: 1,
      explain: ["ต้องกรอกเหตุผลก่อนรับชำระ เพื่อให้คนที่มาปิดบิลต่อรู้ว่าขาดอะไร", "The reason is required so whoever closes it knows what's missing.", "收款前必须填写原因，让后续结单的人知道缺什么。"],
    },
    {
      q: ["ปุ่ม “ตรวจและปิดบิล” จะกดได้เมื่อใด", "When can you press “Verify & close bill”?", "什么时候可以点「核对并结单」？"],
      choices: [
        ["ทันทีที่เปิดรายการ", "As soon as the item is open", "一打开项目就可以"],
        ["เมื่อหัวหน้าเข้าสู่ระบบ", "When a supervisor is logged in", "主管登录时"],
        ["หลังผ่านไป 24 ชั่วโมง", "After 24 hours", "24 小时之后"],
        ["เมื่อยืนยันส่งมอบสินค้าแล้วและรับเงินครบ", "When delivery is confirmed and payment is complete", "确认已交付且已收齐款时"],
      ],
      answer: 3,
      explain: ["ต้องติ๊กยืนยันส่งมอบและรับเงินครบก่อน แล้วระบบจะตรวจสินค้า ราคา สต๊อก และ SN จริงตอนปิดบิล", "Delivery must be confirmed and payment complete; then price, stock and SNs are checked on close.", "须确认交付并收齐款，结单时系统会核对价格、库存和 SN。"],
    },
    {
      q: ["ตอนปิดบิล ระบบเรียกเก็บเงินลูกค้าใหม่หรือไม่", "Does closing the bill charge the customer again?", "结单时会再次向顾客收款吗？"],
      choices: [
        ["ไม่ ใช้เงินรับเดิมที่บันทึกไว้", "No — it uses the payments already recorded", "不会，使用已记录的收款"],
        ["ใช่ ต้องรับเงินใหม่ทั้งหมด", "Yes, the full amount again", "会，重新收全款"],
        ["เก็บเฉพาะ VAT", "Only VAT is collected", "只收增值税"],
        ["แล้วแต่พนักงาน", "Up to the staff", "由员工决定"],
      ],
      answer: 0,
      explain: ["การปิดบิลไม่เรียกเก็บเงินใหม่ ระบบเก็บเลขอ้างอิงเดิมไว้ ห้ามรับเงินซ้ำ", "Closing never charges again; original references are kept — never collect twice.", "结单不会重新收款，系统保留原参考号，切勿重复收款。"],
    },
    {
      q: ["ราคาขายจริงต่างจากราคากลาง ใครปิดบิลได้", "If the actual price differs from the list price, who can close the bill?", "实际售价与标准价不同时，谁可以结单？"],
      choices: [
        ["พนักงานคนไหนก็ได้", "Any staff member", "任何员工"],
        ["เฉพาะลูกค้า", "Only the customer", "只有顾客"],
        ["หัวหน้าที่มีสิทธิ์แก้ราคา", "A supervisor with price-override permission", "有改价权限的主管"],
        ["ปิดไม่ได้เลย", "Nobody", "无法结单"],
      ],
      answer: 2,
      explain: ["ราคาต่างจากราคากลางต้องให้หัวหน้าที่มีสิทธิ์แก้ราคาเป็นคนปิดบิล", "A different price needs a supervisor with price-override permission.", "价格不同须由有改价权限的主管结单。"],
    },
  ],

  // ── รอลูกค้ารับของ ──
  "posx-pickups": [
    {
      q: ["นโยบายร้านเรื่องลูกค้ามารับของภายหลังคืออะไร", "What is the store policy for later pickups?", "门店对稍后取货的政策是什么？"],
      choices: [
        ["รับมัดจำ 30% ก่อน", "Take a 30% deposit", "先收 30% 定金"],
        ["ไม่รับมัดจำ ลูกค้าจ่ายเต็มและออกบิลก่อน", "No deposits — the customer pays in full and the bill is issued first", "不收定金，顾客先全额付款并出单"],
        ["จ่ายตอนมารับของ", "Pay at pickup", "取货时付款"],
        ["จ่ายครึ่งหนึ่งตอนสั่ง", "Pay half when ordering", "下单时付一半"],
      ],
      answer: 1,
      explain: ["ร้านไม่รับมัดจำ ต้องจ่ายเต็มและออกบิลก่อน แล้วค่อยมารับของ", "No deposits: full payment and a bill first, collection later.", "不收定金：先全额付款出单，之后取货。"],
    },
    {
      q: ["ของที่รอลูกค้ามารับ ต้องจัดการอย่างไรในร้าน", "How should goods awaiting pickup be handled in store?", "待取商品在店内应如何处理？"],
      choices: [
        ["วางขายปกติจนกว่าลูกค้าจะมา", "Keep selling them until the customer comes", "顾客来之前照常销售"],
        ["นับรวมในรอบตรวจนับ", "Include them in stock counts", "计入盘点"],
        ["ส่งกลับคลัง", "Send them back to the warehouse", "退回仓库"],
        ["แยกเก็บ ไม่ขายซ้ำ และไม่นับในรอบตรวจนับ", "Store apart, never resell, exclude from counts", "单独存放、不再售、盘点不计入"],
      ],
      answer: 3,
      explain: ["ของเป็นของลูกค้าแล้ว (ตัดสต๊อกตอนขาย) จึงต้องแยกเก็บ ไม่ขายซ้ำ และไม่นับ", "They already belong to the customer (stock deducted at sale).", "商品已属顾客（销售时已扣库存），须单独存放、不再售、不计入盘点。"],
    },
    {
      q: ["ขายไปแล้วแต่ลืมติ๊ก “ลูกค้ามารับของภายหลัง” ต้องทำอย่างไร", "You sold but forgot to tick “Customer picks up later”. What now?", "已售出但忘了勾选「顾客稍后取货」，怎么办？"],
      choices: [
        ["กด “ตั้งจากเลขบิล” ในหน้ารอรับของ", "Use “From bill no.” on the Pickups page", "在待取货页点「按单号设置」"],
        ["ยกเลิกบิลแล้วขายใหม่", "Void and resell", "作废后重新销售"],
        ["ปรับสต๊อกเพิ่ม", "Adjust stock up", "调增库存"],
        ["ทำไม่ได้", "It can't be done", "无法处理"],
      ],
      answer: 0,
      explain: ["ใช้ปุ่ม “ตั้งจากเลขบิล” ใส่เลขบิลที่ขายแล้ว วันนัดและหมายเหตุ ไม่ต้องยกเลิกบิล", "Use “From bill no.” with the sold bill number, date and note — no need to void.", "用「按单号设置」填已售单号、日期与备注，无需作废。"],
    },
    {
      q: ["สแกน SN แล้วขึ้นแดง “ไม่ใช่เครื่องในบิลนี้” ต้องทำอย่างไร", "A scanned SN shows “not a unit on this bill”. What should you do?", "扫描 SN 显示「不是此单据中的机器」，怎么办？"],
      choices: [
        ["ส่งมอบไปก่อน แล้วค่อยแก้", "Hand it over and fix later", "先交付再处理"],
        ["พิมพ์ SN ใหม่ให้ตรงกับบิล", "Type the bill's SN instead", "手动输入单据上的 SN"],
        ["ห้ามส่งมอบเครื่องนั้น หาเครื่องที่ SN ตรงกับบิล", "Don't hand over that unit; find the unit whose SN matches the bill", "不得交付该机，找出与单据 SN 一致的机器"],
        ["ปรับสต๊อกเครื่องนั้นออก", "Adjust that unit out of stock", "把该机调出库存"],
      ],
      answer: 2,
      explain: ["SN ต้องตรงกับเครื่องในบิล ไม่ตรง = ห้ามส่งมอบ", "The SN must match the bill; a mismatch means do not hand over.", "SN 必须与单据一致，不符即不得交付。"],
    },
    {
      q: ["ข้อมูลใดบังคับกรอกก่อนกด “ส่งมอบ”", "What is required before pressing “Hand over”?", "点「交付」前必须填写什么？"],
      choices: [
        ["เลขบัญชีธนาคารลูกค้า", "Customer bank account", "客户银行账号"],
        ["ชื่อผู้มารับ", "Receiver name", "取货人姓名"],
        ["รูปบัตรประชาชน", "An ID card photo", "身份证照片"],
        ["ลายเซ็นหัวหน้า", "Supervisor signature", "主管签名"],
      ],
      answer: 1,
      explain: ["ต้องกรอกชื่อผู้มารับ (และควรตรวจบัตร/ใบเสร็จก่อน) ระบบบันทึกลงประวัติ", "Receiver name is required (check ID/receipt first); it's saved to the history.", "须填写取货人姓名（先核对证件/收据），并记入历史。"],
    },
  ],

  // ── ใบเสนอราคา: สร้าง ──
  "posx-quote-create": [
    {
      q: ["ถ้าไม่แก้ วันยืนราคาของใบเสนอราคาตั้งต้นกี่วัน", "By default, how many days is a quotation valid?", "报价单默认有效几天？"],
      choices: [
        ["3 วัน", "3 days", "3 天"],
        ["30 วัน", "30 days", "30 天"],
        ["7 วัน", "7 days", "7 天"],
        ["ไม่มีวันหมดอายุ", "Never expires", "永不过期"],
      ],
      answer: 2,
      explain: ["ค่าตั้งต้นคือ 7 วัน ระบบคำนวณวัน “ยืนราคาถึง” ให้", "The default is 7 days; the valid-until date is calculated.", "默认 7 天，系统自动计算有效期至。"],
    },
    {
      q: ["บันทึกใบเสนอราคาแล้ว สถานะเริ่มต้นคืออะไร", "After saving a new quotation, what is its status?", "新报价保存后的状态是什么？"],
      choices: [
        ["ส่งแล้ว", "Sent", "已发送"],
        ["ร่าง", "Draft", "草稿"],
        ["ตอบรับ", "Accepted", "已接受"],
        ["แปลงเป็นบิล", "Converted", "已成交"],
      ],
      answer: 0,
      explain: ["ใบใหม่ได้เลข QT-… และสถานะ “ส่งแล้ว” ทันที ส่วน “ร่าง” เกิดจากการทำสำเนา", "New quotes get a QT-… number and status “Sent”; “Draft” comes from duplicating.", "新报价获得 QT-… 编号并为「已发送」；「草稿」来自复制。"],
    },
    {
      q: ["ราคาที่แก้ในบรรทัดใบเสนอราคา ไปอยู่ในตะกร้าตอนแปลงเป็นบิลหรือไม่", "Do prices edited on quotation lines carry into the cart on conversion?", "报价行中修改的价格会在转单时带入购物车吗？"],
      choices: [
        ["ใช่ ตรงทุกบาท", "Yes, exactly", "会，完全一致"],
        ["ใช่ แต่ปัดเศษ", "Yes, rounded", "会，但四舍五入"],
        ["ขึ้นกับสาขา", "Depends on branch", "取决于门店"],
        ["ไม่ ตะกร้าใช้ราคาขายปัจจุบัน ต้องใส่ส่วนลดเองตามสิทธิ์", "No — the cart uses current prices; apply a discount within your limit", "不会，购物车用当前售价，需在权限内自行加折扣"],
      ],
      answer: 3,
      explain: ["ตอนแปลงระบบใส่สินค้าตามจำนวน แต่ราคาเป็นราคาขายปัจจุบัน ราคาพิเศษต้องใส่เป็นส่วนลด", "Conversion adds items by quantity at current prices; special prices need a discount.", "转单按数量加入商品但用当前售价，特价需以折扣处理。"],
    },
    {
      q: ["ใบเสนอราคาเก็บไว้ที่ไหน และต้องระวังอะไร", "Where are quotations stored and what's the risk?", "报价单存在哪里？需注意什么？"],
      choices: [
        ["เก็บบนเซิร์ฟเวอร์ ไม่มีวันหาย", "On the server, never lost", "存在服务器，不会丢失"],
        ["เก็บในเครื่องนี้ ล้างข้อมูลในเครื่องแล้วจะหาย ควรส่งออกไฟล์เก็บไว้", "On this device — clearing local data erases them, so export a copy", "存在本机，清除本机数据会丢失，应导出备份"],
        ["เก็บในอีเมลลูกค้า", "In the customer's email", "存在客户邮箱"],
        ["เก็บที่ JST", "In JST", "存在 JST"],
      ],
      answer: 1,
      explain: ["ใบเสนอราคาอยู่ในเครื่องนี้ “ล้างข้อมูลในเครื่อง” จะลบไปด้วย ใช้ปุ่ม “ส่งออก” เก็บสำเนา", "They live on this device; “Clear local data” erases them — use “Export”.", "报价单在本机，「清除本机数据」会删除，请用「导出」备份。"],
    },
  ],

  // ── ใบเสนอราคา: ติดตาม/แปลง ──
  "posx-quote-convert": [
    {
      q: ["ใบเสนอราคาขึ้นสถานะ “หมดอายุ” เมื่อใด", "When does a quotation become “Expired”?", "报价何时变为「已过期」？"],
      choices: [
        ["เลยวันยืนราคาแล้วแต่ยังไม่แปลงเป็นบิล (ระบบตั้งเอง)", "Past its valid date and not converted (set automatically)", "超过有效期且未转单（系统自动）"],
        ["เมื่อพนักงานกดหมดอายุ", "When staff mark it expired", "员工手动标记时"],
        ["เมื่อลูกค้าปฏิเสธ", "When the customer declines", "客户拒绝时"],
        ["หลังแปลงเป็นบิล", "After conversion", "转单之后"],
      ],
      answer: 0,
      explain: ["ระบบตั้ง “หมดอายุ” เองเมื่อเลยวันยืนราคาและยังไม่ได้แปลงหรือยกเลิก", "It's set automatically once past the valid date while not converted or cancelled.", "超过有效期且未转单/取消时系统自动标记。"],
    },
    {
      q: ["อัตราปิดการขายคำนวณอย่างไร", "How is the conversion rate calculated?", "成交率如何计算？"],
      choices: [
        ["ใบทั้งหมด ÷ บิลทั้งหมด", "All quotes ÷ all bills", "全部报价 ÷ 全部单据"],
        ["มูลค่าที่แปลง ÷ มูลค่ารวม", "Converted value ÷ total value", "成交金额 ÷ 总金额"],
        ["ใบที่แปลงเป็นบิล ÷ ใบที่ส่งออกไปแล้ว (ไม่นับร่าง)", "Converted ÷ quotes already sent (drafts excluded)", "已成交 ÷ 已发出的报价（不含草稿）"],
        ["ใบที่ตอบรับ ÷ ใบที่หมดอายุ", "Accepted ÷ expired", "已接受 ÷ 已过期"],
      ],
      answer: 2,
      explain: ["นับเฉพาะใบที่ส่งออกไปแล้วเป็นตัวหาร ร่างไม่นับ", "Only quotes already sent count in the denominator; drafts don't.", "分母只算已发出的报价，不含草稿。"],
    },
    {
      q: ["ต้องเปลี่ยนราคาหรือใบหมดอายุแล้ว ควรทำอย่างไร", "Prices changed or the quote expired. What should you do?", "价格变了或报价过期，应怎么做？"],
      choices: [
        ["ลบใบเดิม", "Delete the original", "删除原报价"],
        ["แก้วันที่ในใบเดิม", "Edit the date on the original", "修改原报价日期"],
        ["แปลงเป็นบิลไปก่อน", "Convert it anyway", "先转单再说"],
        ["กด “ทำสำเนา” ได้ใบใหม่สถานะร่าง ยืนราคา 7 วันจากวันนี้", "Tap “Duplicate” — a new Draft valid 7 days from today", "点「复制」生成新草稿，自今日起有效 7 天"],
      ],
      answer: 3,
      explain: ["ทำสำเนาได้เลขใหม่ สถานะร่าง ใบเดิมยังอยู่เป็นหลักฐาน", "Duplicate gives a new number as Draft; the original stays as a record.", "复制生成新编号草稿，原单保留备查。"],
    },
    {
      q: ["กด “แปลงเป็นบิลขาย” แล้วเกิดอะไรกับตะกร้าเดิมในหน้าขาย", "What happens to the existing sell-screen cart when you convert?", "点「转为销售单」后，销售页原有购物车会怎样？"],
      choices: [
        ["รวมกับของในใบเสนอราคา", "It merges with the quote items", "与报价商品合并"],
        ["ถูกล้าง แล้วใส่สินค้าตามใบเสนอราคา", "It's cleared and replaced with the quote items", "被清空并换成报价商品"],
        ["ถูกพักบิลให้อัตโนมัติ", "It's held automatically", "自动挂单"],
        ["ไม่เปลี่ยน", "Nothing changes", "不变"],
      ],
      answer: 1,
      explain: ["ระบบล้างตะกร้าเดิม ถ้ามีของค้างให้พักบิลก่อนแปลง", "The cart is cleared — hold any open cart before converting.", "原购物车会被清空，如有商品请先挂单。"],
    },
    {
      q: ["ปุ่ม “ตอบรับ” ในรายละเอียดใบเสนอราคาแสดงเมื่อใบอยู่สถานะใด", "The “Accepted” button appears when the quote is in which status?", "「已接受」按钮在报价处于什么状态时出现？"],
      choices: [
        ["ส่งแล้ว", "Sent", "已发送"],
        ["ร่าง", "Draft", "草稿"],
        ["หมดอายุ", "Expired", "已过期"],
        ["ยกเลิก", "Cancelled", "已取消"],
      ],
      answer: 0,
      explain: ["กด “ตอบรับ” ได้เมื่อใบอยู่สถานะ “ส่งแล้ว” และลูกค้าตกลง", "“Accepted” is available when the quote is “Sent” and the customer agrees.", "报价为「已发送」且客户同意时可点「已接受」。"],
    },
  ],

  // ── สต๊อกสาขา ──
  "posx-stock": [
    {
      q: ["ลูกค้าถามว่ามีของกี่ชิ้น ควรตอบตามคอลัมน์ใด", "A customer asks how many are available. Which column do you use?", "顾客问有几件，应看哪一列？"],
      choices: [
        ["คงเหลือ", "On hand", "现有"],
        ["จุดสั่งซื้อ", "Reorder", "补货点"],
        ["จอง/พักตรวจ", "Held", "占用"],
        ["ขายได้", "Sellable", "可售"],
      ],
      answer: 3,
      explain: ["ขายได้ = คงเหลือ − จอง/พักตรวจ ของที่จองไว้หรือพักตรวจขายไม่ได้", "Sellable = on hand − held; held units can't be sold.", "可售 = 现有 − 占用，被占用的不能卖。"],
    },
    {
      q: ["คอลัมน์ “จอง/พักตรวจ” รวมอะไรบ้าง", "What does the “Held” column include?", "「占用」列包含什么？"],
      choices: [
        ["ของที่ขายไปแล้ววันนี้", "Units sold today", "今日已售"],
        ["ใบโอนขาออกที่ยังไม่ส่ง + ของพักตรวจ", "Outgoing transfers not yet shipped + quarantine", "未发出的调出单 + 待检商品"],
        ["ของที่ลูกค้าคืน", "Returned units", "顾客退回的商品"],
        ["ของที่สั่งซื้อเพิ่ม", "Units on order", "已订购商品"],
      ],
      answer: 1,
      explain: ["จอง/พักตรวจ = ของที่ถูกกันไว้ เช่น รอโอนออก หรือพักตรวจ", "Held = reserved units, such as pending outgoing transfers or quarantine.", "占用 = 被预留的库存，如待调出或待检。"],
    },
    {
      q: ["ยอดในหน้าสต๊อกไม่ตรงกับของจริงบนชั้น ควรทำอย่างไร", "The stock page doesn't match the shelf. What should you do?", "库存页与货架实物不符，应怎么做？"],
      choices: [
        ["ใช้เมนูตรวจนับหรือปรับสต๊อก", "Use Stock count or Stock adjustment", "使用盘点或库存调整"],
        ["แก้ตัวเลขในหน้านี้โดยตรง", "Edit the number on this page", "直接在此页修改"],
        ["ไม่ต้องทำอะไร", "Do nothing", "什么都不做"],
        ["ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据"],
      ],
      answer: 0,
      explain: ["หน้าสต๊อกดูอย่างเดียว ยอดเปลี่ยนผ่านตรวจนับ ปรับสต๊อก รับของ โอน ขาย และคืน", "The stock page is view-only; quantities change through counts, adjustments, receipts, transfers, sales and returns.", "库存页仅供查看，数量通过盘点、调整、入库、调拨、销售和退货变化。"],
    },
    {
      q: ["อยากรู้ว่าสาขาอื่นมีสินค้านี้กี่ชิ้น ดูที่ไหน", "Where do you see how many units other branches have?", "在哪里查看其他门店有多少件？"],
      choices: [
        ["แท็บ Ledger", "Ledger tab", "Ledger 标签"],
        ["แท็บ Serial", "Serial tab", "Serial 标签"],
        ["แท็บ “ตามสาขา” ในรายละเอียดสินค้า", "The “By location” tab in item details", "商品详情中的「按门店」标签"],
        ["แดชบอร์ด", "The dashboard", "仪表板"],
      ],
      answer: 2,
      explain: ["กดแถวสินค้าเพื่อเปิดรายละเอียด แล้วดูแท็บ “ตามสาขา” จากนั้นขอโอนจากสาขาที่มี", "Open the item and check “By location”, then request a transfer from a branch that has it.", "打开商品详情看「按门店」，再向有货门店申请调拨。"],
    },
    {
      q: ["ตารางสต๊อกเรียงลำดับอย่างไร", "How is the stock table sorted?", "库存表如何排序？"],
      choices: [
        ["ตามชื่อ ก–ฮ", "By name A–Z", "按名称排序"],
        ["ตามราคาสูงไปต่ำ", "By price, high to low", "按价格从高到低"],
        ["ตามวันที่รับเข้า", "By receipt date", "按入库日期"],
        ["คงเหลือน้อยไปมาก ของที่ต้องเติมอยู่บนสุด", "Least to most on hand, so restock items are on top", "按现有量从少到多，需补货的在最上面"],
      ],
      answer: 3,
      explain: ["ตารางเรียงจากคงเหลือน้อยไปมากเสมอ", "It's always sorted from least to most on hand.", "始终按现有量从少到多排序。"],
    },
  ],

  // ── ปรับสต๊อก: ขอปรับ ──
  "posx-adjust-request": [
    {
      q: ["ในระบบจริง หลังกด “ส่งขออนุมัติ” สต๊อกเปลี่ยนเมื่อใด", "In live mode, when does stock change after “Submit for approval”?", "正式系统中点「提交审批」后，库存何时变化？"],
      choices: [
        ["ทันที", "Immediately", "立即"],
        ["หลังผู้มีสิทธิ์คนอื่นอนุมัติ", "After another approver approves", "其他有权限者批准后"],
        ["ตอนปิดกะ", "At shift close", "交班时"],
        ["สิ้นเดือน", "At month end", "月底"],
      ],
      answer: 1,
      explain: ["สต๊อกยังไม่เปลี่ยนจนกว่าหัวหน้า/ผู้มีสิทธิ์ที่ไม่ใช่คนขอจะอนุมัติ", "Nothing changes until a supervisor/approver other than the requester approves.", "在非申请人的主管/有权限者批准前库存不变。"],
    },
    {
      q: ["เหตุผลใดต้องกรอกหมายเหตุเสมอ", "Which reasons always require a note?", "哪些原因必须填写备注？"],
      choices: [
        ["ของเสีย/ชำรุด และ สูญหาย", "Damaged and Lost", "损坏和丢失"],
        ["หมดอายุ และ พบสินค้าเพิ่ม", "Expired and Found extra", "过期和发现多余"],
        ["แก้ยอดผิด และ ใช้ภายใน/ตัวโชว์", "Correct wrong count and Internal use/display", "更正错误数量和内部使用/展示机"],
        ["ไม่ต้องกรอกเลย", "None", "都不用填"],
      ],
      answer: 2,
      explain: ["“แก้ยอดผิด” และ “ใช้ภายใน / ตัวโชว์” ต้องอธิบายเสมอ", "“Correct wrong count” and “Internal use / display unit” always need an explanation.", "「更正错误数量」和「内部使用 / 展示机」必须说明。"],
    },
    {
      q: ["ตัดสินค้ามี SN ออกจากสต๊อก ต้องทำอะไรเพิ่ม", "When deducting serial-tracked items, what else is needed?", "扣减有 SN 的商品时还需做什么？"],
      choices: [
        ["ถ่ายรูปกล่อง", "Photograph the box", "拍包装照片"],
        ["ไม่ต้องทำอะไร", "Nothing", "什么都不用"],
        ["โทรหาคลังกลาง", "Call the central warehouse", "致电中央仓"],
        ["สแกน SN ให้ครบตามจำนวนที่ตัด", "Scan one SN per unit deducted", "按扣减数量扫齐 SN"],
      ],
      answer: 3,
      explain: ["สินค้ามี SN ที่ตัดออกต้องสแกน SN ให้ครบ ระบบจะเปลี่ยนสถานะ SN ตามเหตุผล เช่น ชำรุด/หาย", "Each deducted serial unit needs its SN; the SN status follows the reason (damaged/lost).", "扣减的 SN 商品须扫齐 SN，SN 状态随原因变化（损坏/丢失）。"],
    },
    {
      q: ["สินค้ามี SN ที่ “พบเพิ่ม” ควรเอาเข้าสต๊อกอย่างไร", "How should extra serial-tracked units that turn up be added?", "多出来的 SN 商品应如何入库？"],
      choices: [
        ["ใช้การรับสินค้าเข้า", "Use goods receipt", "使用入库"],
        ["ใช้ปรับสต๊อก “พบสินค้าเพิ่ม”", "Use the “Found extra” adjustment", "用「发现多余」调整"],
        ["ขายออกไปเลย", "Just sell them", "直接卖掉"],
        ["ไม่ต้องบันทึก", "Don't record them", "不用记录"],
      ],
      answer: 0,
      explain: ["คำแนะนำในระบบ: “พบสินค้าเพิ่ม” สำหรับสินค้า SN ให้ใช้การรับเข้า", "The system hint says serial items that turn up should go through goods receipt.", "系统提示：多出的 SN 商品请使用入库。"],
    },
  ],

  // ── ปรับสต๊อก: อนุมัติ ──
  "posx-adjust-approve": [
    {
      q: ["คุณส่งใบขอปรับเองและมีสิทธิ์อนุมัติด้วย จะอนุมัติใบนั้นได้หรือไม่", "You submitted a request and also hold approval rights. Can you approve it?", "您自己提交了申请且有审批权限，能自己批准吗？"],
      choices: [
        ["ได้ทันที", "Yes, right away", "可以，立即批准"],
        ["ได้ถ้ามูลค่าน้อย", "Yes if the value is small", "金额小就可以"],
        ["ไม่ได้ ต้องให้ผู้มีสิทธิ์คนอื่นอนุมัติ", "No — another approver must", "不能，须由其他有权限者批准"],
        ["ได้ถ้าเป็นเจ้าของร้าน", "Yes if you're the owner", "店主就可以"],
      ],
      answer: 2,
      explain: ["ใบของตัวเองจะขึ้นว่า “ให้คนอื่นอนุมัติ” แต่ยกเลิกเองได้ตอนยังรออนุมัติ", "Your own requests show “Needs another approver”; you can still cancel them while pending.", "自己的申请显示「需由他人审批」，待审批时可自行取消。"],
    },
    {
      q: ["กดไม่อนุมัติ ต้องทำอะไร", "What is required to reject a request?", "驳回申请需要什么？"],
      choices: [
        ["ใส่เหตุผลอย่างน้อย 3 ตัวอักษร", "A reason of at least 3 characters", "填写至少 3 个字符的原因"],
        ["ไม่ต้องใส่อะไร", "Nothing", "什么都不用"],
        ["แนบรูปถ่าย", "Attach a photo", "附照片"],
        ["ให้ผู้ขอเซ็นรับทราบ", "The requester's signature", "申请人签字"],
      ],
      answer: 0,
      explain: ["การไม่อนุมัติต้องมีเหตุผล ส่วนการอนุมัติใส่หมายเหตุได้แต่ไม่บังคับ", "Rejections need a reason; approval notes are optional.", "驳回须写原因，批准备注可选。"],
    },
    {
      q: ["กด “ยืนยันอนุมัติ + ปรับสต๊อก” แล้วเกิดอะไร", "What happens after “Confirm approve + adjust stock”?", "点「确认批准并调整库存」后会怎样？"],
      choices: [
        ["ส่งต่อให้เจ้าของอนุมัติอีกชั้น", "It goes to the owner for a second approval", "转给店主二次审批"],
        ["สต๊อกถูกปรับทันที และระบบยังกันสต๊อกติดลบ", "Stock is adjusted immediately, still blocking negative stock", "立即调整库存，仍防止负库存"],
        ["รอปิดกะก่อน", "It waits for shift close", "等交班后"],
        ["ไม่มีอะไรเปลี่ยน", "Nothing changes", "什么都不变"],
      ],
      answer: 1,
      explain: ["อนุมัติแล้วสต๊อกเปลี่ยนครั้งเดียวทันที และไม่ยอมให้ติดลบ", "Approval adjusts stock once, immediately, without allowing negatives.", "批准后立即一次性调整库存，且不允许负数。"],
    },
    {
      q: ["ก่อนอนุมัติรายการมูลค่าสูงหรือ SN ที่หาย ควรทำอะไร", "Before approving high-value items or missing SNs, what should you do?", "批准高价值或 SN 丢失的项目前应做什么？"],
      choices: [
        ["อนุมัติไปก่อน ตรวจทีหลัง", "Approve first, check later", "先批准后核查"],
        ["ให้ผู้ขออนุมัติเอง", "Let the requester approve", "让申请人自己批准"],
        ["ลบใบขอปรับ", "Delete the request", "删除申请"],
        ["ดูของจริงหรือหลักฐานก่อน", "Check the physical goods or evidence first", "先查看实物或凭证"],
      ],
      answer: 3,
      explain: ["การอนุมัติคือการยืนยันว่าเรื่องเกิดขึ้นจริง ควรตรวจของ/หลักฐานก่อนเสมอ", "Approval confirms it really happened, so verify goods/evidence first.", "批准即确认属实，应先核实实物/凭证。"],
    },
  ],

  // ── ตรวจรายการรับชำระ ──
  "posx-recovery": [
    {
      q: ["ระหว่างรับเงินเน็ตหลุด ลูกค้าถามว่าต้องจ่ายใหม่ไหม ควรทำอะไรก่อน", "The connection dropped during payment and the customer asks whether to pay again. What first?", "收款中断网，顾客问是否要重新付款，应先做什么？"],
      choices: [
        ["ให้ลูกค้าจ่ายใหม่ทันที", "Have them pay again right away", "让顾客立即重新付款"],
        ["ยกเลิกบิลทั้งหมด", "Void everything", "全部作废"],
        ["เปิดหน้า “ตรวจรายการรับชำระ” แล้วกดตรวจสอบล่าสุด", "Open “Checkout recovery” and tap Refresh", "打开「收款核查」并点刷新"],
        ["ปิดเครื่องแล้วเปิดใหม่", "Restart the device", "重启设备"],
      ],
      answer: 2,
      explain: ["ต้องตรวจผลเดิมก่อนเสมอ บิลอาจถูกบันทึกไปแล้ว ไม่งั้นจะเก็บเงินซ้ำ", "Always check the earlier result first — the bill may already be recorded.", "务必先核查原结果，单据可能已记录，否则会重复收款。"],
    },
    {
      q: ["สถานะ “บันทึกกลางแล้ว” ยืนยันอะไร", "What does “Recorded centrally” confirm?", "「已中央记录」确认了什么？"],
      choices: [
        ["มีบิลใน POS ส่วนกลางแล้ว (ไม่ได้แปลว่าเงินเข้าธนาคารแล้ว)", "A central POS bill exists (not that money reached the bank)", "中央 POS 已有单据（不代表已到银行）"],
        ["เงินเข้าบัญชีธนาคารแล้ว", "Money is in the bank", "款项已到银行"],
        ["ลูกค้ารับของแล้ว", "The customer has the goods", "顾客已取货"],
        ["ส่งข้อมูลเข้า JST แล้ว", "Data has reached JST", "已传入 JST"],
      ],
      answer: 0,
      explain: ["บันทึกกลางยืนยันบิลใน POS เท่านั้น ถ้าลูกค้าถูกหักเงินแต่ยังไม่จบ ให้ตรวจสลิป/EDC และแจ้งหัวหน้า", "It confirms the POS bill only; if charged but unfinished, check the slip/EDC and escalate.", "只确认 POS 单据；若已扣款未完成，请核对凭条/EDC 并上报。"],
    },
    {
      q: ["รายการ “บันทึกกลางแล้ว” ต้องกดปุ่มใด", "For a “Recorded” item, which button do you use?", "对「已中央记录」项目应点哪个按钮？"],
      choices: [
        ["ยืนยันว่าไม่ได้รับเงิน / ปลดจอง", "Confirm unpaid / release", "确认未收款 / 解除预留"],
        ["รับชำระใหม่", "Take payment again", "重新收款"],
        ["ลบรายการ", "Delete it", "删除"],
        ["รับทราบผลบันทึกบิล", "Acknowledge recorded sale", "确认已记录单据"],
      ],
      answer: 3,
      explain: ["กด “รับทราบผลบันทึกบิล” เพื่อล้างรายการค้างในเครื่อง ขายสำเร็จแล้ว ห้ามรับเงินซ้ำ", "“Acknowledge recorded sale” clears the stuck checkout; the sale is done — don't charge again.", "点「确认已记录单据」清除本机卡住的收款；已成交，勿重复收款。"],
    },
    {
      q: ["เมื่อใดที่ระบบไม่ยอมให้ปลดจอง", "When does the system refuse to release a checkout?", "什么时候系统不允许解除预留？"],
      choices: [
        ["เมื่อเป็นบิลเล็ก", "For small bills", "小额单据"],
        ["เมื่อมีการบันทึกรับชำระบางส่วนแล้ว ต้องให้หัวหน้าตรวจก่อน", "When some payment was already recorded — a supervisor must review", "已记录部分收款时，须主管先核查"],
        ["หลังเที่ยงคืน", "After midnight", "午夜之后"],
        ["เมื่อไม่มีสินค้า SN", "When there are no serial items", "没有 SN 商品时"],
      ],
      answer: 1,
      explain: ["มีเงินที่บันทึกไว้แล้วห้ามปลดเอง ต้องให้หัวหน้าตรวจ · ไม่แน่ใจก็อย่าปลด", "If any payment was recorded, release is blocked until a supervisor reviews; when unsure, don't release.", "已有收款记录则禁止自行解除，须主管核查；不确定就不要解除。"],
    },
  ],

  // ── เครื่องพิมพ์ใบเสร็จ ──
  "posx-printer": [
    {
      q: ["วิธีต่อเครื่องพิมพ์ที่ระบบแนะนำบนคอมทั่วไป (ไม่ใช่ Sunmi) คืออะไร", "Which connection is recommended on a normal computer (not Sunmi)?", "普通电脑（非 Sunmi）推荐哪种连接方式？"],
      choices: [
        ["Serial", "Serial", "串口"],
        ["Print Bridge", "Print Bridge", "Print Bridge"],
        ["USB ตรงจากเบราว์เซอร์", "USB from the browser", "浏览器直连 USB"],
        ["ไดรเวอร์ในเครื่อง", "System driver", "系统驱动"],
      ],
      answer: 2,
      explain: ["USB ตรงจากเบราว์เซอร์ไม่ต้องลงโปรแกรม พิมพ์ทันที และภาษาไทยออกถูก", "USB from the browser needs no install, prints instantly and handles Thai correctly.", "浏览器直连 USB 无需安装、即时打印且泰文正确。"],
    },
    {
      q: ["ใช้ Safari แล้วกดเชื่อมต่อ USB ไม่ได้ ควรทำอย่างไร", "USB won't connect in Safari. What should you do?", "在 Safari 中 USB 连不上，怎么办？"],
      choices: [
        ["เปิดด้วย Chrome หรือ Edge", "Open the page in Chrome or Edge", "改用 Chrome 或 Edge 打开"],
        ["ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据"],
        ["เปลี่ยนขนาดกระดาษ", "Change the paper size", "更换纸张尺寸"],
        ["ใช้ PIN อื่น", "Use another PIN", "换个 PIN"],
      ],
      answer: 0,
      explain: ["Safari ใช้ USB ไม่ได้ ต้องใช้ Chrome หรือ Edge (หรือเลือกไดรเวอร์ในเครื่อง)", "Safari can't use USB — use Chrome or Edge (or the system driver).", "Safari 不支持 USB，请用 Chrome 或 Edge（或系统驱动）。"],
    },
    {
      q: ["กด “ทดสอบพิมพ์ใบเสร็จ” แล้ว ระบบสร้างบิลขายหรือไม่", "Does “Print a test receipt” create a sale?", "「打印测试小票」会生成销售单吗？"],
      choices: [
        ["สร้างบิล 0 บาท", "It creates a zero bill", "生成零元单据"],
        ["สร้างบิลจริงแล้วต้องยกเลิก", "It creates a real bill to void", "生成真实单据需作废"],
        ["สร้างเฉพาะในโหมดสาธิต", "Only in demo mode", "仅演示模式生成"],
        ["ไม่สร้าง พิมพ์ใบตัวอย่างที่เขียนว่าไม่ใช่ใบเสร็จจริง", "No — it prints a sample marked as not a real receipt", "不会，只打印标注非正式小票的样张"],
      ],
      answer: 3,
      explain: ["ใบทดสอบมีข้อความ “ทดสอบการพิมพ์ — ไม่ใช่ใบเสร็จจริง” และไม่สร้างบิล", "The test print is marked “TEST PRINT — not a real receipt” and creates no bill.", "测试小票标有「打印测试 — 非正式小票」，不生成单据。"],
    },
    {
      q: ["ทำไมใบเสร็จภาษาไทยจึงพิมพ์ถูกกับเครื่องพิมพ์ทุกยี่ห้อ", "Why does Thai print correctly on any printer brand?", "为什么任何品牌打印机都能正确打印泰文？"],
      choices: [
        ["เพราะใช้ฟอนต์ของเครื่องพิมพ์", "It uses the printer's font", "使用打印机字体"],
        ["เพราะระบบส่งใบเสร็จเป็นรูปภาพ", "Receipts are sent as images", "小票以图片形式发送"],
        ["เพราะแปลงเป็นภาษาอังกฤษ", "Text is converted to English", "转换成英文"],
        ["เพราะต้องลงฟอนต์ไทยในเครื่องพิมพ์", "A Thai font is installed on the printer", "打印机装了泰文字体"],
      ],
      answer: 1,
      explain: ["ระบบวาดใบเสร็จเป็นรูปแล้วส่งไปพิมพ์ ภาพตัวอย่างจึงตรงกับของจริง", "The receipt is rendered as an image, so the preview matches the print.", "小票先渲染成图片再打印，所以预览与实际一致。"],
    },
    {
      q: ["ถ้าต่อเครื่องพิมพ์ผ่านแบบ USB ตรงไว้แล้ว ครั้งถัดไปต้องเลือกเครื่องใหม่หรือไม่", "Once USB is connected, do you have to pick the printer again next time?", "USB 连接过一次后，下次还需重新选择打印机吗？"],
      choices: [
        ["ต้องเลือกทุกครั้ง", "Yes, every time", "每次都要"],
        ["ต้องเลือกทุกวัน", "Yes, every day", "每天都要"],
        ["ไม่ต้อง ระบบต่อให้อัตโนมัติ", "No — it reconnects automatically", "不用，系统自动连接"],
        ["ต้องติดต่อแอดมิน", "You must ask an admin", "须联系管理员"],
      ],
      answer: 2,
      explain: ["เลือกครั้งเดียว ครั้งต่อไประบบต่อให้เอง (แต่เว็บจริงกับ localhost ต้องเชื่อมต่อแยกกัน)", "Pick once and it reconnects automatically (the live site and localhost each need it once).", "选择一次后自动连接（正式网站与 localhost 需各连一次）。"],
    },
  ],

  // ── จอลูกค้า / การแสดงผล / ข้อมูลในเครื่อง ──
  "posx-device": [
    {
      q: ["เปลี่ยนโหมดสีหรือภาษาในหน้าตั้งค่า มีผลกับเครื่องใด", "Changing theme or language in Settings affects which devices?", "在设置中修改主题或语言会影响哪些设备？"],
      choices: [
        ["เฉพาะเครื่องนี้", "This device only", "仅本机"],
        ["ทุกเครื่องในสาขา", "Every device in the branch", "门店所有设备"],
        ["ทุกเครื่องในบริษัท", "Every device in the company", "公司所有设备"],
        ["เฉพาะจอลูกค้า", "Only the customer display", "仅客显屏"],
      ],
      answer: 0,
      explain: ["การตั้งค่าในหน้านี้เป็นของเครื่องนี้เท่านั้น", "Settings on this page apply to this device only.", "此页设置仅作用于本机。"],
    },
    {
      q: ["ปุ่มยืนยันล้างข้อมูลในเครื่องกดไม่ได้ เพราะอะไร", "The confirm button for clearing local data is disabled. Why?", "清除本机数据的确认按钮不可点，为什么？"],
      choices: [
        ["ไม่มีสิทธิ์แอดมิน", "You're not an admin", "不是管理员"],
        ["เครื่องพิมพ์ยังไม่พร้อม", "The printer isn't ready", "打印机未就绪"],
        ["ยังไม่ได้เปิดกะ", "No shift is open", "未开班"],
        ["ยังมีบิลรอซิงก์ ถ้าล้างตอนนี้บิลจะหาย", "Bills are still pending sync and would be lost", "仍有待同步单据，清除会丢失"],
      ],
      answer: 3,
      explain: ["ระบบกันไม่ให้ล้างจนกว่ารอซิงก์ = 0 เพราะบิลที่ยังไม่ส่งขึ้นเซิร์ฟเวอร์จะหาย", "It's blocked until pending sync is 0, since unsent bills would be lost.", "待同步为 0 前禁止清除，否则未上传的单据会丢失。"],
    },
    {
      q: ["ใครเพิ่มหรือแก้รูป/วิดีโอบนจอลูกค้าได้", "Who can add or edit customer display images/videos?", "谁可以添加或编辑客显屏图片/视频？"],
      choices: [
        ["ทุกคน", "Everyone", "所有人"],
        ["คนที่มีสิทธิ์ “จอลูกค้า / แบนเนอร์”", "People with the “Customer display” permission", "拥有「客显屏」权限的人"],
        ["เฉพาะแคชเชียร์", "Cashiers only", "仅收银员"],
        ["ลูกค้า", "Customers", "顾客"],
      ],
      answer: 1,
      explain: ["ต้องมีสิทธิ์ “จอลูกค้า / แบนเนอร์” คนอื่นดูได้อย่างเดียว", "It needs the “Customer display” permission; others can only view.", "需要「客显屏」权限，其他人仅可查看。"],
    },
    {
      q: ["หน้าตั้งค่าขึ้น “ซิงก์ไม่สำเร็จ” ควรทำอย่างไร", "Settings shows “sync failed” bills. What should you do?", "设置页显示「同步失败」，应怎么做？"],
      choices: [
        ["ล้างข้อมูลในเครื่องทันที", "Clear local data right away", "立即清除本机数据"],
        ["ปล่อยไว้ ระบบจัดการเอง", "Leave it", "放着不管"],
        ["แจ้งหัวหน้า อย่าปล่อยค้าง", "Tell your supervisor; don't leave it", "告知主管，不要搁置"],
        ["ขายใหม่ซ้ำ", "Ring the sale up again", "重新再卖一次"],
      ],
      answer: 2,
      explain: ["บิลที่ซิงก์ไม่สำเร็จต้องมีคนตรวจ แจ้งหัวหน้า ห้ามล้างข้อมูลหรือขายซ้ำ", "Failed bills need attention — escalate; don't clear data or re-ring the sale.", "同步失败的单据需处理，请上报，切勿清除数据或重复销售。"],
    },
    {
      q: ["ตัวอย่างจอลูกค้าในหน้าตั้งค่า กระทบจอลูกค้าจริงที่เปิดอยู่หรือไม่", "Does the customer display preview in Settings affect the live display?", "设置中的客显屏预览会影响正在使用的客显屏吗？"],
      choices: [
        ["ไม่กระทบ ใช้ข้อมูลสมมุติ", "No — it uses sample data", "不会，使用示例数据"],
        ["กระทบ จอจริงจะเปลี่ยนตาม", "Yes, the real display changes too", "会，实际屏幕同步变化"],
        ["กระทบเฉพาะเครื่อง Sunmi", "Only on Sunmi", "仅 Sunmi 会"],
        ["กระทบเฉพาะตอนชำระเงิน", "Only during payment", "仅付款时会"],
      ],
      answer: 0,
      explain: ["ตัวอย่างใช้ข้อมูลสมมุติ ไม่กระทบจอลูกค้าจริง", "The preview uses sample data and doesn't touch the live display.", "预览使用示例数据，不影响实际客显屏。"],
    },
  ],
};
