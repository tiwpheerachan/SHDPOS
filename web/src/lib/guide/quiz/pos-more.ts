import type { QuizBank } from "./types";

// ข้อสอบท้ายบท — หน้าร้านเพิ่มเติม (topics/pos-more.ts)
export const BANK: QuizBank = {
  // ── เข้าสู่ระบบหน้าร้าน ──
  "posx-login": [
    {
      q: ["หน้าเข้าสู่ระบบหน้าร้าน (/pos) เข้าได้ด้วยวิธีใด", "How do you sign in on the store sign-in page (/pos)?", "门店登录页（/pos）用什么方式登录？"],
      choices: [
        ["รหัส PIN พนักงาน", "Staff PIN", "员工 PIN"],
        ["บัญชีกลาง SHD", "SHD central account", "SHD 中央账号"],
        ["ใช้ชื่อผู้ใช้ของหัวหน้า", "The supervisor's login", "主管的账号"],
        ["ไม่ต้องเข้าสู่ระบบ", "No sign-in needed", "无需登录"],
      ],
      answer: 1,
      explain: ["หน้าเข้าสู่ระบบใช้บัญชีกลาง SHD อย่างเดียว — PIN พนักงานย้ายไปอยู่ในเมนู “สลับบัญชี” และเห็นเฉพาะเจ้าของกิจการ", "The sign-in page uses only the SHD central account — the staff PIN moved to “Switch account” and only owners see it.", "登录页仅使用 SHD 中央账号 — 员工 PIN 已移至「切换账号」，仅企业主可见。"],
    },
    {
      q: ["ใครเห็นตัวเลือก “เข้าด้วย PIN พนักงาน” ในเมนูสลับบัญชี", "Who sees “Sign in with staff PIN” in the Switch account menu?", "谁能在「切换账号」中看到「使用员工 PIN 登录」？"],
      choices: [
        ["พนักงานทุกคน", "Every employee", "所有员工"],
        ["หัวหน้ากะขึ้นไป", "Supervisors and above", "主管及以上"],
        ["เฉพาะเจ้าของกิจการ (และผู้ดูแลสูงสุด)", "Owners only (and the super-admin)", "仅企业主（及超级管理员）"],
        ["คนที่ล็อกอินด้วย PIN อยู่แล้ว", "Whoever is already signed in by PIN", "已用 PIN 登录的人"],
      ],
      answer: 2,
      explain: ["ตัวเลือก PIN อยู่ในเมนูสลับบัญชีเฉพาะเจ้าของกิจการ และเซิร์ฟเวอร์ตรวจซ้ำว่าคนที่กดเป็นเจ้าของจริง — หลังสลับแล้วเครื่องเป็นชื่อพนักงาน จะสลับอีกครั้งเจ้าของต้องเข้าด้วยบัญชีกลางก่อน", "The PIN option is in Switch account for owners only, and the server re-checks the caller is an owner — after switching the device is the staff member, so the owner must sign in with the central account to switch again.", "PIN 选项仅企业主可见，服务器也会复核操作者是企业主 — 切换后设备为该员工身份，再次切换需企业主先用中央账号登录。"],
    },
    {
      q: ["เจ้าของสลับด้วย PIN แล้วระบบแสดงรายชื่อหลายคนให้เลือก แปลว่าอะไร", "During an owner's PIN switch a list of names appears. Why?", "企业主用 PIN 切换时出现多个名字让选择，这说明什么？"],
      choices: [
        ["PIN ผิด", "The PIN is wrong", "PIN 错误"],
        ["ต้องเลือกสาขาก่อน", "You must pick a branch first", "需先选门店"],
        ["ระบบล่ม", "The system is down", "系统故障"],
        ["PIN นี้ตรงกับพนักงานหลายคน ต้องเลือกชื่อพนักงานให้ถูกคน", "The PIN matches several employees — pick the right person", "该 PIN 匹配多名员工，须选对员工"],
      ],
      answer: 3,
      explain: ["PIN ซ้ำกันหลายคนจะให้เลือกชื่อ ต้องเลือกให้ถูกเพราะบิลและบันทึกผูกกับชื่อนั้น ควรขอแอดมินตั้ง PIN ไม่ให้ซ้ำ", "A shared PIN asks you to pick a name; pick correctly because bills and logs are tied to it. Ask for a unique PIN.", "PIN 重复时需选名字，务必选对，因为单据与记录都绑定该名字。建议设置不重复的 PIN。"],
    },
    {
      q: ["ก่อนส่งเครื่องขายให้เพื่อนร่วมงานใช้ต่อ ควรทำอะไร", "Before handing the till to a colleague, what should you do?", "把收银机交给同事前应做什么？"],
      choices: [
        ["กด “ออกจากระบบ / สลับผู้ใช้” แล้วให้เขาเข้าด้วยบัญชีกลางของตัวเอง (หรือให้เจ้าของสลับให้ด้วย PIN)", "Tap “Log out / switch user” and let them sign in with their own central account (or have an owner switch them by PIN)", "点「退出 / 切换用户」，让对方用自己的中央账号登录（或由企业主用 PIN 切换）"],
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
    {
      q: ["พนักงานกะเช้าเข้าระบบค้างไว้ คุณมารับกะบ่ายแล้วเห็นชื่อเขาบนเครื่อง ลูกค้ารออยู่ ควรทำอย่างไร", "The morning staffer is still signed in when you take over the afternoon shift and a customer is waiting. What do you do?", "早班同事仍登录着，您接下午班时顾客正在等，应怎么做？"],
      choices: [
        ["ขายต่อในชื่อเขาไปก่อน เดี๋ยวค่อยแจ้งหัวหน้า", "Sell under their name for now and tell the supervisor later", "先用他的名字卖，之后再告诉主管"],
        ["กด “ออกจากระบบ / สลับผู้ใช้” แล้วเข้าด้วยบัญชีกลางของตัวเองก่อนเปิดบิล", "Tap “Log out / switch user” and sign in with your own central account before opening the bill", "点「退出 / 切换用户」，用自己的中央账号登录后再开单"],
        ["ปิดเบราว์เซอร์แล้วเปิดใหม่ ระบบจะเปลี่ยนชื่อให้เอง", "Close and reopen the browser — the name changes by itself", "关闭并重开浏览器，名字会自动更换"],
        ["ขอ PIN ของเพื่อนมาใช้ร่วมกัน", "Ask for their PIN and share it", "向同事要 PIN 共用"],
      ],
      answer: 1,
      explain: ["ทุกบิล การคืน และบันทึกการใช้งานผูกกับชื่อที่เข้าระบบ ต้องสลับผู้ใช้ก่อนขายเสมอ ไม่อย่างนั้นยอดและความรับผิดชอบจะไปเป็นของคนเดิม", "Every bill, return and log is tied to the signed-in name, so always switch user before selling — otherwise sales and accountability go to the previous person.", "所有单据、退货和记录都绑定登录者，销售前务必切换用户，否则业绩和责任都会算到前一人。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนเริ่มงานหน้าร้านจนพร้อมขายบิลแรก", "Order the steps from arriving at the store to being ready for the first sale", "将从到店到可以开第一单的步骤排序"],
      items: [
        ["เปิดหน้า /pos", "Open /pos", "打开 /pos"],
        ["เข้าด้วยบัญชีกลาง SHD (หรือให้เจ้าของสลับให้ด้วย PIN)", "Sign in with the SHD central account (or have an owner switch you by PIN)", "使用 SHD 中央账号登录（或由企业主用 PIN 切换）"],
        ["ไปหน้าขายแล้วตรวจ/เลือกสาขาที่ยืนขายจริง", "Go to the sell screen and check/pick the branch you're at", "进入销售页，核对/选择实际所在门店"],
        ["เปิดกะถ้ายังไม่ได้เปิด", "Open a shift if none is open", "若未开班则先开班"],
        ["เริ่มสแกนสินค้าลงตะกร้า", "Start scanning items into the cart", "开始扫描商品加入购物车"],
      ],
      explain: ["ตอนเข้าสู่ระบบยังไม่ต้องเลือกสาขา แต่ต้องเลือกสาขาที่หน้าขายและมีกะเปิดอยู่ก่อนรับเงิน เพราะราคา สต๊อก โปร และกะผูกกับสาขา", "No branch is needed at sign-in, but you must pick it on the sell screen and have a shift open before payment, since prices, stock, promotions and shifts belong to the branch.", "登录时无需选门店，但收款前须在销售页选好门店并已开班，因为价格、库存、促销和班次都归属门店。"],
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
    {
      q: ["บ่าย 3 โมง หัวหน้าถามว่า “ตอนนี้ในลิ้นชักควรมีเงินสดเท่าไร” ดูจากแดชบอร์ดตรงไหน", "At 3 pm the supervisor asks how much cash should be in the drawer. Where on the dashboard do you look?", "下午 3 点主管问钱箱里现在应有多少现金，看仪表板哪里？"],
      choices: [
        ["กราฟยอดขายรายชั่วโมง", "The hourly sales chart", "每小时销售图"],
        ["การ์ดสินค้าใกล้หมด", "The low-stock card", "库存偏低卡片"],
        ["ยอดขายรวมทั้งวัน เพราะเท่ากับเงินสด", "Total sales — it equals the cash", "全天销售额，因为等于现金"],
        ["การ์ดเงินสดรับ หรือส่วนกะ ที่บอก “เงินสดที่ควรมี” (เมื่อเปิดกะอยู่)", "The cash card or shift section showing “expected cash” (with a shift open)", "现金卡或班次区显示的「应有现金」（开班中）"],
      ],
      answer: 3,
      explain: ["เมื่อเปิดกะ ระบบคำนวณเงินสดที่ควรมี = เงินทอนตั้งต้น + เงินสดขาย ยอดขายรวมมีทั้งโอน บัตร จึงไม่เท่ากับเงินสด", "With a shift open it shows expected cash = opening float + cash sales. Total sales include transfers and cards, so it isn't the cash figure.", "开班时系统计算应有现金 = 备用金 + 现金销售。总销售额含转账和刷卡，不等于现金。"],
    },
    {
      q: ["แดชบอร์ดบอกว่าช่วง 12:00–13:00 ขายดีที่สุดทุกวัน แต่พนักงานพักเที่ยงพร้อมกัน ควรใช้ข้อมูลนี้อย่างไร", "The dashboard shows 12:00–13:00 is the busiest hour every day, yet everyone takes lunch then. How should you use this?", "仪表板显示每天 12:00–13:00 最忙，但员工同时午休，应如何利用？"],
      choices: [
        ["สลับเวลาพักเที่ยงให้มีคนอยู่หน้าร้านช่วงพีค และเติมของก่อนเที่ยง", "Stagger lunch breaks so someone is on the floor at peak, and restock before noon", "错开午休，保证高峰有人在店，并在中午前补货"],
        ["ปิดร้านช่วงเที่ยง", "Close the store at lunchtime", "中午关店"],
        ["ไม่ต้องทำอะไร เป็นแค่สถิติ", "Nothing — it's just a statistic", "不用做什么，只是统计"],
        ["ลดราคาช่วงบ่ายแทน", "Cut prices in the afternoon instead", "改为下午降价"],
      ],
      answer: 0,
      explain: ["กราฟรายชั่วโมงใช้จัดคนเข้ากะ เวลาพัก และเติมของก่อนช่วงพีค", "Hourly sales are for planning staffing, breaks and restocking before the peak.", "每小时销售用于安排人手、休息时间和高峰前补货。"],
    },
    {
      q: ["วันนี้การ์ด “คืนสินค้า” และ “ส่วนลดรวม” สูงกว่าปกติมาก ควรทำอะไร", "Today the “Returns” and “Total discount” figures are far above normal. What should you do?", "今天「退货」和「折扣合计」远高于平时，应怎么做？"],
      choices: [
        ["ไม่ต้องสนใจ เพราะยอดขายยังดี", "Ignore it — sales are still good", "不用管，销售额还不错"],
        ["ปิดกะทันทีเพื่อหยุดตัวเลข", "Close the shift right away to stop the numbers", "立即交班以停止数字增长"],
        ["ตรวจสอบว่าบิลไหนให้ส่วนลด/คืนมาก แล้วแจ้งหัวหน้าถ้าผิดปกติ", "Check which bills had the big discounts/returns and tell the supervisor if something's off", "查看哪些单据折扣/退货多，异常时告知主管"],
        ["ลบบิลที่มีส่วนลดออก", "Delete the discounted bills", "删除有折扣的单据"],
      ],
      answer: 2,
      explain: ["ส่วนลดหรือคืนสินค้าที่สูงผิดปกติเป็นสัญญาณที่ควรตรวจสอบ กด “รายการบิล” เพื่อดูบิลทั้งหมดได้", "Unusually high discounts or returns are a signal to investigate; “Orders” lists all bills.", "折扣或退货异常偏高是需要核查的信号，可点「订单」查看全部单据。"],
    },
    {
      type: "order",
      q: ["เรียงลำดับการใช้แดชบอร์ดตรวจสาขาก่อนปิดกะ", "Order how to use the dashboard to check the branch before closing the shift", "将交班前用仪表板检查门店的步骤排序"],
      items: [
        ["เลือกช่วงเวลา “วันนี้”", "Choose “Today”", "选择「今天」"],
        ["ดูตัวเลขหลัก ยอดขาย บิล และเงินสดที่ควรมี", "Read the key numbers: sales, bills and expected cash", "查看销售额、单数和应有现金"],
        ["ดูสัดส่วนช่องทางชำระเพื่อเตรียมกระทบยอด", "Check the payment mix to prepare reconciliation", "查看付款构成，准备对账"],
        ["ดูสินค้าใกล้หมดแล้วขอโอน/แจ้งหัวหน้า", "Check low stock and request a transfer / tell the supervisor", "查看库存偏低并申请调拨/告知主管"],
      ],
      explain: ["เริ่มจากช่วงเวลาให้ถูก อ่านตัวเลขหลัก เตรียมยอดแต่ละช่องทางสำหรับปิดกะ แล้วจัดการของใกล้หมดก่อนวันถัดไป", "Set the period first, read the key numbers, prepare per-channel totals for closing, then handle low stock before tomorrow.", "先选对时段，看关键指标，准备各渠道金额用于交班，再处理库存偏低。"],
    },
  ],

  // ── งานของฉัน ──
  "posx-work": [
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
    {
      q: ["คุณรับงาน “ตามลูกค้าที่ค้างรับของ” แต่ต้องลาพรุ่งนี้ และงานยังไม่เสร็จ ควรทำอย่างไร", "You own the task “chase customers with pending pickups”, but you're off tomorrow and it isn't done. What do you do?", "您负责「跟进待取货顾客」任务，但明天请假且任务未完成，应怎么做？"],
      choices: [
        ["ปล่อยไว้ กลับมาค่อยทำ", "Leave it until you return", "放着，回来再做"],
        ["กดเสร็จไปก่อนให้ตัวเลขดูดี", "Mark it done so the numbers look good", "先标记完成让数字好看"],
        ["ลบงานทิ้ง", "Delete the task", "删除任务"],
        ["เปิดงาน เปลี่ยนผู้รับผิดชอบเป็นเพื่อน และเขียนเหตุผล/สิ่งที่ทำไปแล้วในข้อความอัปเดต", "Open it, change the assignee to a colleague and write the reason / progress in the update", "打开任务，把负责人改为同事，并在更新说明中写明原因和进度"],
      ],
      answer: 3,
      explain: ["การส่งต่องานต้องเปลี่ยนผู้รับผิดชอบพร้อมเหตุผลและบริบท ให้คนรับต่อทำได้เลยโดยไม่ต้องถามซ้ำ", "Hand-offs need a new assignee plus reason and context so the next person can act without asking.", "转交须更换负责人并附原因和背景，让接手人无需再问即可执行。"],
    },
    {
      q: ["ในแท็บภาพรวม กล่อง “เกินกำหนด” มีกรอบแดงและเลข 3 ควรทำอะไรก่อน", "On the Overview tab the “Overdue” box has a red ring showing 3. What first?", "概览标签中「已逾期」带红框显示 3，应先做什么？"],
      choices: [
        ["กดกล่อง “เกินกำหนด” เพื่อเปิดรายการแล้วเคลียร์งานพวกนั้นก่อน", "Tap “Overdue” to open those tasks and clear them first", "点「已逾期」打开列表并优先处理"],
        ["สร้างงานใหม่ 3 งาน", "Create 3 new tasks", "新建 3 个任务"],
        ["เปลี่ยนไปแท็บปฏิทินขาย", "Switch to the sales calendar", "切换到销售日历"],
        ["รอให้ระบบปิดให้เอง", "Wait for the system to close them", "等系统自动关闭"],
      ],
      answer: 0,
      explain: ["กดกล่องเพื่อกระโดดไปรายการนั้น งานเกินกำหนดควรตามก่อน ส่วนงานที่ระบบปิดเองมีเฉพาะงานที่ระบบสร้าง", "Tapping a box jumps to that list; overdue work comes first. Only system-created tasks close themselves.", "点方框可跳到对应列表，逾期任务应优先处理；只有系统生成的任务会自动关闭。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนมอบงานให้เพื่อนร่วมงานอย่างถูกต้อง", "Order the steps to assign a task to a colleague properly", "将正确分派任务给同事的步骤排序"],
      items: [
        ["กด “สร้างงาน”", "Tap “New task”", "点「新建任务」"],
        ["ใส่ชื่องานและรายละเอียด (บริบท สิ่งที่ขาด ผลที่ต้องการ)", "Enter title and details (context, what's missing, expected result)", "填写任务名称与详情（背景、缺什么、期望结果）"],
        ["เลือกสาขา ผู้รับผิดชอบ ความสำคัญ และกำหนดเสร็จ", "Pick branch, assignee, priority and due date", "选择门店、负责人、优先级与截止时间"],
        ["บันทึก แล้วติดตามใน “ส่งต่อโดยฉัน”", "Save, then follow it under “Assigned by me”", "保存后在「我分派的」中跟进"],
      ],
      explain: ["งานที่ดีต้องมีรายละเอียดให้คนรับทำได้เอง มีผู้รับผิดชอบและกำหนดเสร็จ แล้วติดตามจากมุมมอง “ส่งต่อโดยฉัน”", "A good task has self-explanatory details, an owner and a due date; track it from “Assigned by me”.", "好的任务应有可自行执行的详情、负责人和截止时间，并在「我分派的」中跟进。"],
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
    {
      q: ["ลูกค้ารับเครื่องไปแล้วและโอนเงินครบ แต่ SN ของเครื่องนั้นยังไม่เข้าระบบ จึงสแกนขายไม่ได้ ควรทำอย่างไร", "The customer has paid by transfer and taken the unit, but its SN isn't in the system yet so you can't scan it. What do you do?", "顾客已转账并取走机器，但该机 SN 尚未入系统无法扫描，应怎么做？"],
      choices: [
        ["ขายเป็นสินค้าตัวอื่นที่มี SN ไปก่อน", "Sell it as another unit that has an SN", "先用另一台有 SN 的机器出单"],
        ["ติ๊ก “ขายก่อน” ใส่วันเวลาขายจริง ราคาจริง เหตุผล บันทึกรับชำระ แล้วกลับมาเติม SN และปิดบิลทีหลัง", "Tick “Sell now”, enter the real sale time, real price and reason, record the payment, then add the SN and close later", "勾选「先售」，填写实际时间、实际价格与原因并记录收款，之后补 SN 再结单"],
        ["ไม่ออกบิล จดในกระดาษไว้", "Don't bill it — write it on paper", "不出单，记在纸上"],
        ["คืนเงินลูกค้าแล้วให้มาซื้อใหม่", "Refund the customer and ask them to buy again", "退款让顾客重新购买"],
      ],
      answer: 1,
      explain: ["“ขายก่อน รอปิดบิล” มีไว้สำหรับขายจริงที่ข้อมูลยังไม่ครบ เก็บเงินและหลักฐานไว้ที่เซิร์ฟเวอร์ ห้ามสแกน SN ของเครื่องอื่นแทน", "“Sell now, close later” exists for real sales with incomplete data; payment and evidence are kept on the server. Never scan another unit's SN instead.", "「先售待结单」用于资料不全的真实销售，收款与凭证保存在服务器。切勿用其他机器的 SN 代替。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งแต่ขายก่อนจนปิดบิลสำเร็จ", "Order the steps from “sell now” to a closed bill", "将从「先售」到成功结单的步骤排序"],
      items: [
        ["ติ๊ก “ขายก่อน” ที่หน้าขาย กรอกเหตุผลและรับชำระ", "Tick “Sell now” at the sell screen, give a reason and take payment", "在销售页勾选「先售」，填写原因并收款"],
        ["เปิดรายการใน พักบิล → ขายก่อน · รอปิดบิล", "Open it under Held orders → Sell now · close later", "在 挂单 → 先售 · 待结单 中打开"],
        ["เติม SN ที่ส่งมอบจริงแล้วบันทึกข้อมูล", "Enter the delivered SNs and save", "填写实际交付的 SN 并保存"],
        ["ติ๊กยืนยันว่าส่งมอบสินค้าแล้ว", "Tick “Confirm goods delivered”", "勾选「确认已交付商品」"],
        ["กด “ตรวจและปิดบิล”", "Tap “Verify & close bill”", "点「核对并结单」"],
      ],
      explain: ["ปุ่มตรวจและปิดบิลกดได้เมื่อยืนยันส่งมอบและรับเงินครบ ระบบตรวจสินค้า ราคา สต๊อก และ SN จริงก่อนออกบิล", "Verify & close is enabled only after delivery is confirmed and payment is complete; the system checks product, price, stock and real SNs first.", "确认交付且收齐款后才能结单，系统会先核对商品、价格、库存和真实 SN。"],
    },
    {
      q: ["SN ล็อตใหม่เพิ่งเข้าระบบ หัวหน้าขอให้ปิดทุกรายการ “ขายก่อน” ที่รอ SN อยู่ให้หมดวันนี้ หาให้ครบเร็วที่สุดอย่างไร", "A new batch of SNs just arrived in the system. Your supervisor wants every “Sell now” item waiting for an SN closed today. Fastest way to find them all?", "新一批 SN 刚入系统，主管要求今天结掉所有等 SN 的「先售」项目，如何最快找全？"],
      choices: [
        ["เปิดทีละแถวดูว่าขาดอะไร", "Open each row to see what's missing", "逐行打开查看缺什么"],
        ["กดชิป “ขาด SN” ในแถบเครื่องมือของตาราง แล้วไล่ “ปิดบิลต่อ” ทีละแถว", "Tap the “Missing SN” chip in the table toolbar, then work through “Continue closing” row by row", "点表格工具栏的「缺 SN」标签，再逐行点「继续结单」"],
        ["ดูประวัติที่ปิดแล้ว", "Open the closed history", "查看已结历史"],
        ["ค้นด้วยชื่อลูกค้าทีละคน", "Search each customer by name", "逐个按客户姓名搜索"],
      ],
      answer: 1,
      explain: ["ชิปกรองด่วน (ค้างเกิน 24 ชม. · ขาด SN · ค้างรับเงิน · ยังไม่ส่งมอบ · ข้อมูลไม่ครบ) ดึงรายการตามสิ่งที่ขาดได้ทันที และคอลัมน์ “ขาดอะไร” ยืนยันอีกชั้น", "Quick-filter chips (over 24h · missing SN · unpaid · not delivered · data issues) pull items by what's missing at once, and the “Missing” column confirms it.", "快速筛选标签（超过 24 小时 · 缺 SN · 未收款 · 未交付 · 资料不全）可按缺失项立即筛出，「缺少」列再次确认。"],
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
      q: ["ลูกค้าโทรมาขอวางมัดจำ 30% ไว้ก่อนแล้วค่อยจ่ายส่วนที่เหลือตอนมารับ ควรตอบอย่างไร", "A customer calls asking to leave a 30% deposit and pay the rest at pickup. How do you respond?", "顾客来电想先付 30% 定金，取货时再付余款，怎么回复？"],
      choices: [
        ["รับมัดจำได้ แล้วตั้งรอรับ", "Accept the deposit and set up a pickup", "收定金并设为待取"],
        ["รับเงินสดไว้ในลิ้นชักโดยไม่ออกบิล", "Keep the cash in the drawer without a bill", "收现金放钱箱但不出单"],
        ["แจ้งว่าร้านไม่รับมัดจำ ต้องจ่ายเต็มและออกบิลก่อน แล้วค่อยมารับของภายหลังได้", "Explain the store takes no deposits — pay in full and get the bill first, then collect later", "说明门店不收定金，须先全额付款出单，之后可再来取货"],
        ["ให้จองผ่านใบเสนอราคาแทนพร้อมเก็บเงิน", "Take the money against a quotation instead", "改用报价单并收钱"],
      ],
      answer: 2,
      explain: ["นโยบายคือไม่รับมัดจำ ลูกค้าต้องจ่ายเต็มและมีบิลก่อน การรอรับของใช้กับบิลที่จ่ายครบแล้วเท่านั้น", "Policy is no deposits; pickups only apply to fully paid, billed orders.", "政策为不收定金，待取货只适用于已全额付款并出单的订单。"],
    },
    {
      q: ["ภรรยาของลูกค้ามารับของแทน ถือใบเสร็จมา ช่องชื่อผู้รับขึ้นชื่อสามีไว้แล้ว ควรทำอย่างไร", "The customer's wife comes to collect with the receipt; the receiver box shows the husband's name. What do you do?", "顾客的妻子拿着小票来代取，取货人栏已显示丈夫的名字，应怎么做？"],
      choices: [
        ["ตรวจใบเสร็จ/บัตร แก้ชื่อผู้รับเป็นชื่อภรรยา และใส่หมายเหตุว่ามารับแทน แล้วจึงส่งมอบ", "Check receipt/ID, change the receiver to the wife's name, note she's collecting on his behalf, then hand over", "核对小票/证件，把取货人改为妻子姓名并备注代取，再交付"],
        ["ปล่อยชื่อสามีไว้ เพราะเป็นเจ้าของบิล", "Leave the husband's name — he owns the bill", "保留丈夫名字，因为他是单据主人"],
        ["ปฏิเสธทุกกรณี ต้องให้เจ้าของบิลมาเอง", "Refuse in all cases — only the bill owner may collect", "一律拒绝，必须本人来取"],
        ["ส่งมอบโดยไม่ต้องตรวจอะไร", "Hand over without checking anything", "不核对直接交付"],
      ],
      answer: 0,
      explain: ["ชื่อผู้รับต้องเป็นคนที่มารับจริง (อย่างน้อย 2 ตัวอักษร) หลังตรวจบัตรหรือใบเสร็จ ประวัติจะบันทึกชื่อนี้ไว้ใช้ตรวจย้อนหลัง", "The receiver must be the person actually collecting (2+ characters), after checking ID or the receipt; history keeps this name for later checks.", "取货人须为实际来取的人（至少 2 个字符），并先核对证件或小票，历史记录会保存此姓名以备追溯。"],
    },
    {
      q: ["ลูกค้าซื้อหูฟัง 3 ชิ้น (ไม่มี SN) วันนี้ขอรับไปก่อน 1 ชิ้น ควรทำอย่างไร", "The customer bought 3 earphones (no SN) and wants just 1 today. What do you do?", "顾客买了 3 副耳机（无 SN），今天只想先取 1 副，怎么做？"],
      choices: [
        ["ต้องส่งมอบครบ 3 ชิ้นเท่านั้น", "You must hand over all 3", "必须一次交付 3 副"],
        ["ยกเลิกรายการรอรับแล้วตั้งใหม่", "Cancel the pickup and set it up again", "取消待取后重新设置"],
        ["ทำคืนสินค้า 2 ชิ้น", "Return 2 of them", "退掉 2 副"],
        ["แก้ช่อง “ส่งมอบ” จาก 3 เป็น 1 แล้วส่งมอบ อีก 2 ชิ้นยังค้างรับ สถานะเป็น “รับบางส่วน”", "Change “Hand over” from 3 to 1 and hand over; 2 stay pending and status becomes “Partly picked up”", "把「交付」从 3 改为 1 再交付，剩余 2 副待取，状态为「部分取货」"],
      ],
      answer: 3,
      explain: ["ส่งมอบบางส่วนได้ ช่องจำนวนตั้งต้นเป็นจำนวนที่ค้างทั้งหมด ลดลงได้แต่เกินไม่ได้", "Partial handovers are allowed; the qty box starts at the full remaining qty and can be lowered but not exceeded.", "可部分交付；数量框默认为全部待取数，可调低但不能超过。"],
    },
    {
      type: "order",
      q: ["ลูกค้ามารับโทรศัพท์ที่จ่ายเงินไว้แล้ว เรียงขั้นตอนส่งมอบให้ถูก", "A customer comes for a phone already paid for. Order the handover steps", "顾客来取已付款的手机，将交付步骤排序"],
      items: [
        ["ค้นเลขบิลหรือเบอร์โทรในหน้ารอรับของ", "Search the bill no. or phone on the Pickups page", "在待取货页搜索单号或电话"],
        ["เปิดบิลและดูรายการที่ค้าง", "Open the bill and check what's remaining", "打开单据查看待取内容"],
        ["สแกน SN ของเครื่องให้ตรงกับบิล", "Scan the unit's SN so it matches the bill", "扫描机器 SN 与单据相符"],
        ["ตรวจบัตร/ใบเสร็จ แล้วกรอกชื่อผู้มารับ", "Check ID/receipt and enter the receiver name", "核对证件/小票并填写取货人"],
        ["กด “ส่งมอบ … ชิ้น”", "Tap “Hand over … pcs”", "点「交付 … 件」"],
      ],
      explain: ["หาบิล → เช็กของค้าง → สแกน SN ให้ตรง → ยืนยันตัวตนและชื่อผู้รับ → กดส่งมอบเป็นขั้นสุดท้ายเมื่อของถึงมือลูกค้า", "Find the bill → check remaining → scan matching SN → verify identity and receiver → tap hand over last, when the goods reach the customer.", "找单 → 查待取 → 扫对 SN → 核对身份与取货人 → 商品交到顾客手上时最后点交付。"],
    },
    {
      q: ["เช้านี้หัวหน้าให้โทรตามลูกค้าที่เลยวันนัดรับของ เปิดหน้า “รอรับของ” แล้วควรทำอะไรก่อน", "This morning your supervisor asks you to call customers past their pickup date. On “Customer pickups”, what do you do first?", "今早主管让你致电逾期未取货的顾客。在「待客户取货」页应先做什么？"],
      choices: [
        ["ไล่อ่านทุกแถวทีละบรรทัด", "Read every row one by one", "逐行阅读所有行"],
        ["กดกล่อง “เกินวันนัด” (หรือชิป “เลยนัด”) แล้วโทรจากเบอร์ในตาราง", "Tap the “Overdue” tile (or the “Overdue” chip) and call from the phone numbers in the table", "点「已逾期」方块（或「已逾期」标签），再按表中电话致电"],
        ["เลือกตัวกรอง “ปิดแล้ว”", "Choose the “Closed” filter", "选择「已关闭」筛选"],
        ["ดาวน์โหลด Excel แล้วหาเบอร์ในไฟล์", "Download Excel and look for phone numbers in it", "下载 Excel 后在文件里找电话"],
      ],
      answer: 1,
      explain: ["กล่องสรุปและชิปความเร่งด่วนกรองตารางได้ทันที แถวเลยนัดเป็นพื้นแดง และกดเบอร์โทรในตารางเพื่อโทรได้เลย — ไฟล์ Excel ไม่รวมเบอร์โทรลูกค้า", "The tiles and urgency chips filter the table instantly; overdue rows are red and you can tap the phone number to call — the Excel file excludes customer phones.", "汇总块和紧急度标签可立即筛选，逾期行为红色，点表中电话即可拨打——Excel 不含客户电话。"],
    },
    {
      q: ["ลูกค้ามารับของและขอดูใบกำกับภาษีของบิลนี้ด้วย ระหว่างเปิดแผงส่งมอบอยู่ ทำอย่างไรเร็วที่สุด", "A customer collecting goods also wants to see the bill's tax invoice. With the handover panel open, what's quickest?", "顾客取货时还想看该单的税票。交付面板已打开，最快怎么做？"],
      choices: [
        ["ปิดแผง ไปหน้ารายการบิล ค้นบิลใหม่", "Close the panel, go to Orders and search again", "关闭面板，去账单列表重新搜索"],
        ["กดแท็บ “บิลและเอกสาร” ในแผงเดียวกัน", "Tap the “Bill & documents” tab in the same panel", "在同一面板点「单据与文件」标签"],
        ["บอกให้ลูกค้ากลับมาวันหลัง", "Tell the customer to come back another day", "让顾客改天再来"],
        ["ยกเลิกรายการรอรับก่อน", "Cancel the pickup first", "先取消待取货"],
      ],
      answer: 1,
      explain: ["แผงส่งมอบมี 2 แท็บ: “ส่งมอบ” และ “บิลและเอกสาร” — ดูบิลขายและเอกสารได้โดยไม่ต้องออกจากหน้านี้", "The handover panel has two tabs: “Hand over” and “Bill & documents” — see the sales bill and its documents without leaving the page.", "交付面板有两个标签：「交付」和「单据与文件」——不离开本页即可查看销售单和文件。"],
    },
  ],

  // ── ใบเสนอราคา: สร้าง ──
  "posx-quote-create": [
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
        ["เก็บในเครื่องนี้ ล้างข้อมูลในเครื่องแล้วจะหาย ควรดาวน์โหลด Excel เก็บไว้", "On this device — clearing local data erases them, so download an Excel copy", "存在本机，清除本机数据会丢失，应下载 Excel 备份"],
        ["เก็บในอีเมลลูกค้า", "In the customer's email", "存在客户邮箱"],
        ["เก็บที่ JST", "In JST", "存在 JST"],
      ],
      answer: 1,
      explain: ["ใบเสนอราคาอยู่ในเครื่องนี้ “ล้างข้อมูลในเครื่อง” จะลบไปด้วย ใช้ปุ่ม “ส่งออก” เก็บสำเนา", "They live on this device; “Clear local data” erases them — use “Export”.", "报价单在本机，「清除本机数据」会删除，请用「导出」备份。"],
    },
    {
      q: ["ลูกค้าองค์กรขอใบเสนอราคา 8% ต่ำกว่าราคาขาย แต่สิทธิ์ส่วนลดของคุณได้แค่ 5% ควรทำอย่างไร", "A corporate customer wants a quote 8% below the selling price, but your discount limit is 5%. What do you do?", "企业客户要求报价比售价低 8%，但您的折扣权限只有 5%，怎么做？"],
      choices: [
        ["ใส่ราคา −8% ในใบเสนอราคาไปเลย เดี๋ยวตอนขายค่อยว่ากัน", "Quote −8% anyway and sort it out at the sale", "先报 −8%，卖的时候再说"],
        ["ปฏิเสธลูกค้าทันที", "Refuse the customer immediately", "直接拒绝客户"],
        ["ขอหัวหน้าที่มีสิทธิ์อนุมัติก่อนเสนอราคา −8% เพราะตอนแปลงเป็นบิลต้องใส่ส่วนลดใหม่ตามสิทธิ์จริง", "Get a supervisor with enough authority to approve before quoting −8%, because at conversion the discount must be re-applied within real permissions", "先请有权限的主管批准再报 −8%，因为转单时须按实际权限重新加折扣"],
        ["เปลี่ยนราคาสินค้าในระบบให้ถูกลง", "Change the product's price in the system", "在系统里把商品价格改低"],
      ],
      answer: 2,
      explain: ["ราคาที่แก้ในใบเสนอราคาไม่ตามไปในบิล ตะกร้าใช้ราคาขายปัจจุบันแล้วต้องใส่ส่วนลดตามสิทธิ์ของคนขาย จึงห้ามเสนอเกินสิทธิ์ที่ให้ได้จริง", "Quote prices don't carry into the bill; the cart uses current prices and the discount must fit the seller's permission, so never quote beyond what can be given.", "报价改价不会带入单据，购物车用当前售价，折扣受销售员权限限制，因此不得超出实际可给的折扣报价。"],
    },
    {
      q: ["เพื่อนออกใบเสนอราคาที่เครื่องขาย 1 เมื่อวาน วันนี้ลูกค้ามาที่เครื่องขาย 2 แต่ค้นไม่เจอ เพราะอะไร", "A colleague made a quote on till 1 yesterday; today you can't find it on till 2. Why?", "同事昨天在 1 号收银机开了报价，今天在 2 号机找不到，为什么？"],
      choices: [
        ["ใบเสนอราคาเก็บในเครื่องที่สร้าง เครื่องอื่นไม่เห็น ต้องไปเปิด/แปลงที่เครื่อง 1", "Quotes are stored on the device that created them; open/convert it on till 1", "报价保存在创建它的设备上，须到 1 号机打开/转单"],
        ["ใบเสนอราคาถูกลบอัตโนมัติทุกคืน", "Quotes are deleted automatically every night", "报价每晚自动删除"],
        ["ต้องรอซิงก์ 24 ชั่วโมง", "You have to wait 24 hours for sync", "需等待 24 小时同步"],
        ["ใบหมดอายุแล้วจึงหายไป", "It expired, so it disappeared", "已过期所以消失"],
      ],
      answer: 0,
      explain: ["ใบเสนอราคาเก็บในเครื่องนี้แยกตามสาขา ไม่ได้ขึ้นเซิร์ฟเวอร์ ใบหมดอายุยังแสดงอยู่ในรายการ (สถานะหมดอายุ)", "Quotes live on the device, per branch, not on the server. Expired quotes still show in the list with status Expired.", "报价保存在本机并按门店区分，不在服务器上。过期报价仍显示在列表中（状态为已过期）。"],
    },
    {
      q: ["ลูกค้าขอให้ยืนราคาถึงสิ้นเดือน (อีก 20 วัน) ต้องใส่ช่อง “ยืนราคาถึง (วัน)” อย่างไร", "The customer wants the price held to month-end, 20 days away. What goes in “Valid until (days)”?", "顾客希望价格保持到月底（还有 20 天），「有效期（天）」填什么？"],
      choices: [
        ["ใส่วันที่ เช่น 30/11", "A date, e.g. 30/11", "日期，如 30/11"],
        ["เว้นว่างไว้ ระบบรู้เอง", "Leave it blank — the system knows", "留空，系统会自动判断"],
        ["ใส่ 7 เพราะเป็นค่ามาตรฐาน", "7, because that's the default", "填 7，因为是默认值"],
        ["ใส่ตัวเลข 20 ระบบคำนวณวันยืนราคาถึง = วันนี้ + 20 วัน", "The number 20 — valid until is calculated as today + 20 days", "填数字 20，系统计算有效期至 = 今天 + 20 天"],
      ],
      answer: 3,
      explain: ["ช่องนี้รับเฉพาะตัวเลขจำนวนวัน ว่างไว้ = 7 วัน พ้นวันนั้นใบจะขึ้น “หมดอายุ” เอง", "The box takes a number of days only; blank = 7. After that date the quote shows Expired.", "此栏只接受天数，留空=7 天，过期后自动显示「已过期」。"],
    },
    {
      q: ["ลูกค้าต้องการ 3 เครื่องรุ่นเดียวกัน คุณกดเลือกสินค้า + 3 ครั้ง ผลคืออะไร และควรทำอย่างไร", "The customer wants 3 of the same model and you tap the product + three times. What happens, and what's better?", "顾客要 3 台同型号，您选商品后点了 3 次 +，结果如何？更好的做法是？"],
      choices: [
        ["ระบบรวมเป็นบรรทัดเดียวจำนวน 3 อัตโนมัติ", "It merges into one line of qty 3 automatically", "系统自动合并为数量 3 的一行"],
        ["ได้ 3 บรรทัดแยกกัน ควรลบให้เหลือบรรทัดเดียวแล้วแก้จำนวนเป็น 3", "You get 3 separate lines; better to keep one line and set qty to 3", "会得到 3 行，应删到剩一行并把数量改为 3"],
        ["ระบบไม่ยอมให้เพิ่มซ้ำ", "It won't let you add the same product twice", "系统不允许重复添加"],
        ["ราคาจะลดลงอัตโนมัติ", "The price drops automatically", "价格自动降低"],
      ],
      answer: 1,
      explain: ["การกด + กับสินค้าเดิมเพิ่มบรรทัดใหม่ทุกครั้ง ใบที่มีบรรทัดซ้ำอ่านยากและตรวจยาก ให้ปรับจำนวนในบรรทัดเดียว", "Each + adds a new line, even for the same product; duplicate lines are hard to read and check, so adjust qty on one line.", "每次点 + 都会新增一行，重复行难以阅读核对，应在一行内调整数量。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนออกใบเสนอราคาให้ถูกต้อง", "Order the steps to create a quotation", "将开具报价单的步骤排序"],
      items: [
        ["กด “เพิ่ม”", "Tap “Add”", "点「新增」"],
        ["ใส่ชื่อลูกค้า เบอร์ และจำนวนวันยืนราคา", "Enter customer name, phone and validity days", "填写客户姓名、电话和有效天数"],
        ["เลือกสินค้าแล้วกด +", "Pick products and tap +", "选择商品并点 +"],
        ["ปรับจำนวน/ราคาในแต่ละบรรทัด", "Adjust qty/price on each line", "调整每行数量/价格"],
        ["ตรวจยอดแล้วกด “บันทึก”", "Check the total and tap “Save”", "核对合计后点「保存」"],
      ],
      explain: ["ข้อมูลลูกค้าก่อน → ใส่สินค้า → ปรับจำนวน/ราคา → ตรวจยอดบนปุ่มบันทึก แล้วจึงบันทึก ได้เลข QT-… สถานะ “ส่งแล้ว”", "Customer details → items → qty/price → check the total on the Save button, then save to get QT-… with status Sent.", "先填客户 → 加商品 → 调数量/价格 → 核对保存按钮上的合计后保存，获得 QT-…，状态「已发送」。"],
    },
    {
      q: ["ลูกค้าขอให้ส่งใบเสนอราคาทาง LINE แต่หน้านี้ไม่มีปุ่มพิมพ์ ควรทำอย่างไร", "The customer wants the quotation sent via LINE, but there's no print button. What do you do?", "顾客要求通过 LINE 发送报价，但此页没有打印按钮，怎么办？"],
      choices: [
        ["ถ่ายรูปหน้าจอทั้งตารางส่งไป", "Screenshot the whole table and send it", "截图整个表格发送"],
        ["กด “คัดลอกข้อความแจ้งลูกค้า” (ในรายละเอียดหรือเมนู ⋯ ของแถว) แล้ววางใน LINE", "Tap “Copy message for customer” (in the details or the row's ⋯ menu) and paste it into LINE", "点「复制客户消息」（在详情或行的 ⋯ 菜单中）后粘贴到 LINE"],
        ["ส่งลิงก์แชร์ของหน้า", "Send the page's share link", "发送页面分享链接"],
        ["ดาวน์โหลด Excel ทั้งหมดส่งให้ลูกค้า", "Download the full Excel and send it", "下载全部 Excel 发给顾客"],
      ],
      answer: 1,
      explain: ["ระบบคัดลอกเลขที่ QT-… รายการ ยอดรวม และวันยืนราคาเป็นข้อความให้ — หน้านี้ไม่มีลิงก์แชร์ และไฟล์ Excel มีข้อมูลลูกค้าคนอื่น ห้ามส่งให้ลูกค้า", "It copies the QT-… number, items, total and valid-until date as text — this page has no share link, and the Excel holds other customers' data, so never send it.", "系统会把 QT-… 编号、商品、合计和有效期复制为文字——此页无分享链接，Excel 含其他客户资料，切勿发给顾客。"],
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
    {
      q: ["ลูกค้ากลับมาตกลงซื้อตามใบเสนอราคา แต่ในตะกร้าหน้าขายตอนนี้มีของของลูกค้าอีกคนค้างอยู่ ควรทำอะไรก่อนกดแปลง", "The customer returns to buy per the quote, but the sell-screen cart holds another customer's items. What first?", "顾客回来按报价购买，但销售页购物车里还有另一位顾客的商品，转单前应先做什么？"],
      choices: [
        ["กดแปลงได้เลย ระบบรวมตะกร้าให้", "Convert straight away — the carts merge", "直接转单，系统会合并"],
        ["พักบิลของลูกค้าคนเดิมไว้ก่อน แล้วค่อยกดแปลงเป็นบิลขาย", "Hold the other customer's bill first, then convert", "先把另一位顾客的单挂起，再转单"],
        ["ลบใบเสนอราคาแล้วคีย์ใหม่", "Delete the quote and key it again", "删除报价重新录入"],
        ["ทำสำเนาใบเสนอราคาก่อน", "Duplicate the quote first", "先复制报价"],
      ],
      answer: 1,
      explain: ["การแปลงจะล้างตะกร้าเดิมทั้งหมด ถ้ามีของค้างต้องพักบิลไว้ก่อน", "Converting clears the current cart, so hold any items already there first.", "转单会清空当前购物车，如有商品须先挂单。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งแต่ลูกค้าตกลงจนเป็นบิลขาย", "Order the steps from customer agreement to a completed sale", "将从顾客同意到完成销售的步骤排序"],
      items: [
        ["เปิดใบเสนอราคาจากตาราง", "Open the quotation from the table", "在表格中打开报价单"],
        ["กด “ตอบรับ” บันทึกว่าลูกค้ายืนยัน", "Tap “Accepted” to record the agreement", "点「已接受」记录客户确认"],
        ["กด “แปลงเป็นบิลขาย” ไปหน้าขาย", "Tap “Convert to sale” to go to the sell screen", "点「转为销售单」进入销售页"],
        ["ตรวจตะกร้า ใส่ส่วนลดตามที่เสนอ (ในสิทธิ์) และสแกน SN", "Check the cart, apply the quoted discount (within limits) and scan SNs", "核对购物车，按报价加折扣（权限内）并扫 SN"],
        ["รับเงินตามขั้นตอนขายปกติ", "Take payment as a normal sale", "按正常销售流程收款"],
      ],
      explain: ["ใบเสนอราคาเป็นแค่จุดเริ่ม ตอนแปลงระบบใช้ราคาขายปัจจุบัน จึงต้องตรวจตะกร้าและใส่ส่วนลดเองก่อนรับเงิน", "The quote is a starting point; conversion uses current prices, so check the cart and apply discounts before payment.", "报价只是起点，转单使用当前售价，收款前须核对购物车并自行加折扣。"],
    },
    {
      q: ["ในตารางใบเสนอราคา แถวหนึ่งเป็นพื้นส้ม คอลัมน์ยืนราคาขึ้น “เหลือ 1 วัน” ลูกค้าโทรมาตกลงซื้อและจะมาที่ร้านเดี๋ยวนี้ วิธีที่เร็วที่สุดคืออะไร", "One quotation row is amber and shows “1 days left”. The customer calls to accept and is coming now. Fastest way?", "报价表中有一行为橙色，有效期显示「剩 1 天」。顾客来电确认购买并马上到店，最快的做法是？"],
      choices: [
        ["ทำสำเนาใหม่ก่อนทุกครั้ง", "Always duplicate it first", "每次都先复制一份"],
        ["รอให้หมดอายุแล้วค่อยออกใหม่", "Wait for it to expire and re-issue", "等过期后重新开"],
        ["กด “แปลงเป็นบิล” ท้ายแถว (พักตะกร้าที่ค้างก่อนถ้ามี) แล้วรับเงินที่หน้าขาย", "Tap “To sale” at the end of the row (hold any open cart first), then take payment at the sell screen", "点行尾「转为销售」（若有未完成购物车先挂单），再到销售页收款"],
        ["ลบใบแล้วคีย์ขายใหม่", "Delete it and key the sale again", "删除报价重新录入销售"],
      ],
      answer: 2,
      explain: ["แถวส้ม = เหลือ ≤2 วัน ยังเปิดอยู่ ปุ่ม “แปลงเป็นบิล” ท้ายแถวพาไปหน้าขายพร้อมสินค้าและลูกค้าได้ทันที ไม่ต้องเปิดรายละเอียดก่อน", "Amber = ≤2 days left and still open; the row's “To sale” button goes straight to the sell screen with items and customer — no need to open details first.", "橙色 = 剩 ≤2 天且仍有效；行尾「转为销售」直接带商品和客户进入销售页，无需先打开详情。"],
    },
  ],

  // ── สต๊อกสาขา ──
  "posx-stock": [
    {
      q: ["ลูกค้าถามว่ามีของกี่ชิ้น ควรตอบตามคอลัมน์ใด", "A customer asks how many are available. Which column do you use?", "顾客问有几件，应看哪一列？"],
      choices: [
        ["คงเหลือ", "On hand", "现有"],
        ["จุดสั่งซื้อ", "Reorder", "补货点"],
        ["จองแล้ว", "Reserved", "已预留"],
        ["พร้อมขาย", "Sellable", "可售"],
      ],
      answer: 3,
      explain: ["พร้อมขาย = คงเหลือ − จองแล้ว − พักตรวจ ของที่จองไว้หรือพักตรวจขายไม่ได้", "Sellable = on hand − reserved − quarantine; reserved or quarantined units can't be sold.", "可售 = 现有 − 已预留 − 待检，被预留或待检的不能卖。"],
    },
    {
      q: ["คอลัมน์ “พร้อมขาย” (หัวสีเขียว) คำนวณจากอะไร", "How is the “Sellable” column (green header) calculated?", "「可售」列（绿色表头）如何计算？"],
      choices: [
        ["คงเหลือ + กำลังส่งเข้า", "On hand + incoming", "现有 + 在途调入"],
        ["คงเหลือ − จองแล้ว − พักตรวจ", "On hand − reserved − quarantine", "现有 − 已预留 − 待检"],
        ["คงเหลือ − ขายวันนี้", "On hand − sold today", "现有 − 今日已售"],
        ["จุดสั่งซื้อ − คงเหลือ", "Reorder point − on hand", "补货点 − 现有"],
      ],
      answer: 1,
      explain: ["จองแล้ว = ใบโอนขาออกที่ยังไม่ถึงปลายทาง · พักตรวจ = ชำรุด/SN ผิด ขายไม่ได้ · “กำลังส่งเข้า” ยังไม่นับจนกว่าจะรับเข้า", "Reserved = outgoing transfers not yet arrived · quarantine = damaged / wrong SN, not sellable · “Incoming” doesn't count until received.", "已预留 = 未到达的调出单 · 待检 = 损坏/SN 错误不可售 ·「在途调入」收货前不计入。"],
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
      q: ["ลูกค้าถามหาสินค้า หน้าสต๊อกขึ้น คงเหลือ 2 · จองแล้ว 1 · พักตรวจ 1 · พร้อมขาย 0 ควรตอบอย่างไร", "A customer asks for an item: On hand 2 · Reserved 1 · Quarantine 1 · Sellable 0. What do you say?", "顾客询问商品：现有 2 · 已预留 1 · 待检 1 · 可售 0，怎么回答？"],
      choices: [
        ["มี 2 ชิ้น ขายได้เลย", "We have 2, ready to sell", "有 2 件，马上可卖"],
        ["ไปหยิบของที่พักตรวจมาขาย", "Grab the quarantined units and sell them", "去拿待检的商品来卖"],
        ["ตอนนี้ไม่มีของที่ขายได้ แล้วเปิดแท็บ “ตามสาขา” หาสาขาที่มีเพื่อขอโอนหรือแนะนำลูกค้า", "Nothing is sellable right now — open “By location” to find another branch for a transfer or to refer the customer", "目前没有可售的，打开「按门店」找有货门店申请调拨或推荐顾客"],
        ["ปรับสต๊อกให้ขายได้ 2", "Adjust stock so 2 are sellable", "调整库存使可售为 2"],
      ],
      answer: 2,
      explain: ["ของที่จองแล้ว (ใบโอนขาออกที่ยังไม่ถึงปลายทาง) หรือพักตรวจขายไม่ได้ ต้องตอบตาม “พร้อมขาย” และหาของจากสาขาอื่น", "Reserved units (outgoing transfers not yet arrived) or quarantined ones can't be sold; answer with “Sellable” and source from another branch.", "已预留（未到达的调出单）或待检的商品不能卖，应按「可售」回答并从其他门店调货。"],
    },
    {
      q: ["อยากรู้ว่าสินค้านี้จะพอขายอีกกี่วันก่อนหมด ดูที่ไหน", "You want to know how many days of stock are left for an item. Where do you look?", "想知道某商品还能卖几天，看哪里？"],
      choices: [
        ["แท็บ “ภาพรวม” ในแผงรายละเอียดสินค้า (ขาย/วัน และพอขายกี่วัน)", "The “Overview” tab in the item details panel (sales/day and days of stock)", "商品详情面板的「概览」标签（日均销量和可售天数）"],
        ["คอลัมน์จุดสั่งซื้อ", "The reorder column", "补货点列"],
        ["กล่องสรุป SKU ทั้งหมด", "The total SKU box", "SKU 总数方框"],
        ["หน้าแดชบอร์ด กราฟรายชั่วโมง", "The dashboard's hourly chart", "仪表板每小时图"],
      ],
      answer: 0,
      explain: ["กดแถวสินค้าเพื่อเปิดแผงขวา แท็บภาพรวมบอกขาย/วัน พอขายกี่วัน รวมทุกสาขา และขาย 30 วัน", "Tap the row to open the panel; Overview shows sales/day, days of stock, all branches and 30-day sales.", "点商品行打开右侧面板，概览显示日均、可售天数、全门店和 30 天销量。"],
    },
    {
      type: "order",
      q: ["ของบนชั้นหมด ลูกค้าต้องการ เรียงขั้นตอนหาของให้ลูกค้า", "The shelf is empty and a customer wants the item. Order the steps to source it", "货架缺货而顾客需要，将找货步骤排序"],
      items: [
        ["ค้น SKU/ชื่อในหน้าสต๊อก", "Search the SKU/name on the stock page", "在库存页搜索 SKU/名称"],
        ["ดูช่อง “พร้อมขาย” ของสาขาตัวเอง", "Check this branch's “Sellable”", "查看本店「可售」"],
        ["เปิดรายละเอียด → แท็บ “ตามสาขา” ดูสาขาที่มีของ", "Open details → “By location” to find a branch with stock", "打开详情 →「按门店」查看有货门店"],
        ["ขอโอนจากสาขาที่มีมากที่สุดหรือแจ้งหัวหน้า", "Request a transfer from the branch with the most, or tell the supervisor", "向库存最多的门店申请调拨或告知主管"],
      ],
      explain: ["ค้นให้เจอ → เช็กพร้อมขาย → หาสาขาที่มี → ขอโอน หน้าสต๊อกดูอย่างเดียว ไม่ได้แก้ยอด", "Find → check sellable → locate stock → request a transfer. The stock page is view-only.", "查找 → 看可售 → 找有货门店 → 申请调拨。库存页仅供查看。"],
    },
    {
      q: ["ลูกค้าถือกล่องเครื่องมาถามว่าเครื่องนี้ (มี SN บนกล่อง) เป็นของสาขาเราหรือไม่ ตรวจเร็วที่สุดอย่างไร", "A customer brings a boxed unit (SN on the box) and asks if it came from your branch. Quickest check?", "顾客拿着包装（箱上有 SN）问这台是否本店的，最快怎么查？"],
      choices: [
        ["ไล่ดูแท็บ Serial ของทุกสินค้า", "Browse the Serial tab of every product", "逐个查看所有商品的 Serial 标签"],
        ["ยิง SN ในช่องค้นหาหน้าสต๊อก ระบบขึ้นแถบ “SN … = สินค้า … · อยู่สาขานี้/อยู่ที่สาขา …”", "Scan the SN into the stock search; a bar shows “SN … = product … · at this branch / at branch …”", "在库存页搜索框扫 SN，系统显示「SN … = 商品 … · 在本店 / 在 … 门店」"],
        ["ขอปรับสต๊อกเพื่อตรวจ", "Request an adjustment to check", "申请库存调整来核查"],
        ["บอกลูกค้าว่าตรวจไม่ได้", "Tell the customer it can't be checked", "告诉顾客无法查询"],
      ],
      answer: 1,
      explain: ["ช่องค้นหาหน้าสต๊อกรับ SKU ชื่อ บาร์โค้ด และ SN — ถ้าเป็น SN ระบบถามเซิร์ฟเวอร์ให้ (อ่านอย่างเดียว) และมีปุ่มเปิดสินค้านั้น", "The stock search takes SKU, name, barcode and SN — for an SN it asks the server (read-only) and offers a button to open that product.", "库存搜索支持 SKU、名称、条码和 SN——SN 会查询服务器（只读），并提供打开该商品的按钮。"],
    },
    {
      q: ["ชิป “ติดลบ” มีตัวเลข 1 หมายความว่าอะไร และควรทำอะไร", "The “Negative” chip shows 1. What does it mean and what should you do?", "「负库存」标签显示 1，表示什么？应怎么做？"],
      choices: [
        ["ของขายดีมาก ไม่ต้องทำอะไร", "It sells very well — nothing to do", "卖得很好，无需处理"],
        ["ยอดในระบบต่ำกว่า 0 มีการขาย/ตัดของที่ระบบไม่รู้ว่ามี — แจ้งหัวหน้าให้ตรวจนับ", "System qty is below 0 — something was sold/deducted that the system didn't know it had; ask a supervisor for a count", "系统数量小于 0——卖出/扣减了系统不知道存在的货，请主管安排盘点"],
        ["มีของกำลังส่งเข้า", "Goods are on the way in", "有货物在途调入"],
        ["มีลูกค้าจองไว้", "A customer has reserved it", "有顾客预留"],
      ],
      answer: 1,
      explain: ["สต๊อกติดลบเป็นสัญญาณยอดเพี้ยน (เช่น รับเข้าไม่ได้บันทึก) ต้องตรวจนับแล้วปรับให้ถูก ไม่ใช่ปล่อยไว้", "Negative stock signals wrong figures (e.g. an unrecorded receipt) — count and correct it; don't leave it.", "负库存说明数量有误（如入库未登记），需盘点并更正，不能放着不管。"],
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
    {
      q: ["พนักงานทำหูฟังตกแตก 1 ชิ้นขณะจัดชั้น ควรทำอย่างไร", "A staffer drops and breaks one pair of earphones while shelving. What should be done?", "员工上架时摔坏了一副耳机，应怎么做？"],
      choices: [
        ["ทิ้งไปเงียบ ๆ แล้วรอรอบนับสต๊อก", "Bin it quietly and wait for the next count", "悄悄丢掉，等下次盘点"],
        ["ทำคืนสินค้าจากบิลเก่า", "Process a return on an old bill", "用旧单据做退货"],
        ["ขายลดราคาให้ลูกค้าโดยไม่บอก", "Sell it at a discount without saying", "打折卖给顾客且不告知"],
        ["สร้างใบขอปรับ เหตุผล “ของเสีย/ชำรุด” ใส่หมายเหตุ เช่น “ตกแตกระหว่างจัดเรียง” แล้วส่งขออนุมัติ", "Create an adjustment request with reason “Damaged”, note e.g. “dropped while shelving”, and submit for approval", "新建调整申请，原因选「损坏」，备注如「上架时摔坏」，提交审批"],
      ],
      answer: 3,
      explain: ["ของเสียต้องผ่านใบขอปรับและคนอนุมัติ สต๊อกจะลดหลังอนุมัติเท่านั้น และมีหลักฐานว่าเกิดอะไรขึ้น", "Damage goes through an approved adjustment request; stock drops only after approval and the reason is on record.", "损坏须走调整申请并经审批，批准后库存才减少，且有记录可查。"],
    },
    {
      q: ["นับสต๊อกแล้วพบเคสโทรศัพท์ (ไม่มี SN) เกินระบบ 2 ชิ้น เพราะเคยคีย์รับของผิด ควรเลือกเหตุผลอะไร", "A count finds 2 extra phone cases (no SN) because a receipt was keyed wrong. Which reason?", "盘点发现手机壳（无 SN）比系统多 2 个，原因是之前入库录错，应选什么原因？"],
      choices: [
        ["ของเสีย/ชำรุด", "Damaged", "损坏"],
        ["“แก้ยอดผิด” ใส่ +2 พร้อมหมายเหตุอธิบาย (บังคับ)", "“Correct wrong count” with +2 and an explanatory note (required)", "「更正错误数量」填 +2 并写备注（必填）"],
        ["สูญหาย", "Lost", "丢失"],
        ["ไม่ต้องทำอะไร", "Nothing", "什么都不用做"],
      ],
      answer: 1,
      explain: ["แก้ยอดผิดเพิ่มหรือลดได้ และบังคับหมายเหตุ ส่วน “พบสินค้าเพิ่ม” ก็ใช้กับของไม่มี SN ได้ แต่ถ้าสาเหตุคือคีย์ผิด “แก้ยอดผิด” อธิบายได้ตรงกว่า", "Correct wrong count can add or deduct and needs a note. “Found extra” also works for non-serial items, but when the cause is a keying error, “Correct wrong count” describes it best.", "更正错误数量可增可减且必须备注。「发现多余」也适用于无 SN 商品，但原因是录入错误时，「更正错误数量」更准确。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนส่งใบขอปรับสต๊อก", "Order the steps to submit a stock adjustment request", "将提交库存调整申请的步骤排序"],
      items: [
        ["เลือกเหตุผล", "Choose the reason", "选择原因"],
        ["เขียนหมายเหตุว่าเกิดอะไรขึ้น", "Write a note on what happened", "填写经过说明"],
        ["ค้นและเพิ่มสินค้า", "Search and add the items", "搜索并添加商品"],
        ["ใส่จำนวน และสแกน SN ถ้าตัดสินค้ามี SN", "Enter qty, and scan SNs when deducting serial items", "填写数量，扣减 SN 商品时扫 SN"],
        ["กด “ส่งขออนุมัติ”", "Tap “Submit for approval”", "点「提交审批」"],
      ],
      explain: ["สต๊อกยังไม่เปลี่ยนตอนส่ง จะเปลี่ยนเมื่อมีคนอื่นอนุมัติแล้วเท่านั้น", "Stock doesn't change on submit — only when someone else approves.", "提交时库存不变，只有他人批准后才变更。"],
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
    {
      q: ["มีใบขอปรับ “สูญหาย” โทรศัพท์ 1 เครื่อง มูลค่าสูง หมายเหตุเขียนแค่ “หาไม่เจอ” ควรทำอย่างไร", "A request says “Lost”, one high-value phone, note only “can't find it”. What do you do?", "有一张「丢失」申请，一台高价手机，备注只写「找不到」，怎么做？"],
      choices: [
        ["อนุมัติทันทีเพราะพนักงานขอมาแล้ว", "Approve straight away since staff asked", "员工申请了就直接批准"],
        ["เพิกเฉยไว้ ไม่ต้องตัดสิน", "Ignore it without deciding", "放着不处理"],
        ["ตรวจหาของจริง/หลักฐาน (เช่น ประวัติ SN) ก่อน ถ้ายังไม่ชัดให้ไม่อนุมัติพร้อมเหตุผลให้ไปตรวจเพิ่ม", "Check the goods/evidence (e.g. SN history) first; if still unclear, reject with a reason asking for more checks", "先核查实物/凭证（如 SN 记录），仍不清楚就驳回并写原因要求再查"],
        ["อนุมัติแล้วค่อยถามทีหลัง", "Approve now and ask later", "先批准再问"],
      ],
      answer: 2,
      explain: ["อนุมัติ = ปรับสต๊อกและมูลค่าทันที รายการมูลค่าสูงหรือ SN ที่หายต้องตรวจก่อน การไม่อนุมัติต้องใส่เหตุผลอย่างน้อย 3 ตัวอักษร", "Approval changes stock and value immediately; high-value or missing-SN items need checking first. Rejection requires a reason of 3+ characters.", "批准会立即调整库存和金额；高价值或 SN 丢失须先核查。驳回须填写至少 3 个字符的原因。"],
    },
    {
      q: ["ใบขอปรับของคุณเองไม่มีปุ่มอนุมัติ ขึ้นว่า “ให้คนอื่นอนุมัติ” แต่คุณพบว่าใส่จำนวนผิด ทำอะไรได้", "Your own request shows “Needs another approver” and you realise the qty is wrong. What can you do?", "您自己的申请显示「需由他人审批」，但发现数量填错，可以怎么做？"],
      choices: [
        ["กด “ยกเลิก” ใบของตัวเอง แล้วสร้างใบใหม่ที่ถูกต้อง", "“Cancel” your own request and create a correct one", "「取消」自己的申请，再新建正确的"],
        ["ขอให้เพื่อนอนุมัติไปก่อนแล้วค่อยปรับอีกรอบ", "Ask a colleague to approve it and fix it later", "请同事先批准，之后再调一次"],
        ["แก้จำนวนในใบเดิมได้เลย", "Edit the qty on the same request", "直接在原申请修改数量"],
        ["ปล่อยไว้จนหมดอายุ", "Leave it to expire", "放着等过期"],
      ],
      answer: 0,
      explain: ["คนขอยกเลิกใบตัวเองได้ตอนยังรออนุมัติ ไม่ควรอนุมัติของผิดแล้วไปแก้ทีหลัง", "Requesters can cancel their own pending requests; never approve a wrong one to fix later.", "申请人可在待审批时取消自己的申请，不应批准错误申请再事后修正。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนอนุมัติใบขอปรับสต๊อก", "Order the steps to approve an adjustment request", "将审批库存调整申请的步骤排序"],
      items: [
        ["เปิดแท็บ “ใบขอปรับ”", "Open the “Requests” tab", "打开「调整申请单」标签"],
        ["เลือกตัวกรอง “รออนุมัติ”", "Filter “Pending”", "筛选「待审批」"],
        ["อ่านเหตุผล รายการ มูลค่า และตรวจของจริง", "Read reason, items, value and check the goods", "阅读原因、明细、金额并核实实物"],
        ["กด “อนุมัติ” หรือ X", "Tap “Approve” or X", "点「批准」或 X"],
        ["ยืนยันในหน้าต่าง (ไม่อนุมัติต้องใส่เหตุผล)", "Confirm in the dialog (rejections need a reason)", "在弹窗确认（驳回须填原因）"],
      ],
      explain: ["ตรวจก่อนตัดสินเสมอ และการยืนยันอนุมัติจะปรับสต๊อกทันที", "Always check before deciding; confirming approval adjusts stock immediately.", "决定前务必核查，确认批准会立即调整库存。"],
    },
    {
      q: ["ที่แท็บ “ใบขอปรับ” กล่อง “อนุมัติแล้ว” และ “มูลค่าที่อนุมัติ” ขึ้นเป็น “—” อยากดูตัวเลขย้อนหลังต้องทำอย่างไร", "On “Requests”, the “Approved” and “Approved value” tiles show “—”. How do you see the historical figures?", "在「调整申请」标签，「已批准」和「已批准金额」显示「—」，如何查看历史数据？"],
      choices: [
        ["รีเฟรชหน้าจนกว่าจะขึ้น", "Refresh until they appear", "刷新直到出现"],
        ["เลือกชิป “ทั้งหมด” ระบบจะโหลดย้อนหลังและแสดงตัวเลข", "Choose the “All” chip — history loads and the numbers appear", "选「全部」标签，系统加载历史并显示数字"],
        ["ให้ผู้ขอส่งใบใหม่", "Ask the requester to resend", "让申请人重新提交"],
        ["ดูได้เฉพาะหลังบ้าน", "Only visible in the back office", "只能在后台查看"],
      ],
      answer: 1,
      explain: ["มุมมอง “รออนุมัติ” โหลดเฉพาะใบที่ค้าง ตัวเลขอนุมัติแล้ว/ไม่อนุมัติ/มูลค่าจึงแสดงเมื่อเลือก “ทั้งหมด” (ล่าสุด 100 ใบ)", "The “Pending” view loads only open requests, so approved/rejected/value figures appear once you pick “All” (latest 100).", "「待审批」视图只加载待处理申请，选择「全部」后才显示已批准/未批准/金额（最近 100 张）。"],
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
        ["“รับทราบ” (ปุ่มในแถว · ชื่อเต็ม รับทราบผลบันทึกบิล)", "“Acknowledge” (row button · full name: Acknowledge recorded sale)", "「确认」（行内按钮 · 全称：确认已记录单据）"],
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
    {
      q: ["ลูกค้ารูดบัตรผ่านแล้ว แต่จอค้าง พอเปิดหน้านี้รายการขึ้น “หมดเวลาจอง · รอตรวจผล” ไม่มีบิล ควรทำอย่างไร", "The card went through but the screen froze; this page shows “expired · review”, no bill. What do you do?", "顾客刷卡成功但屏幕卡住，此页显示「预留超时 · 待核查」且无单据，应怎么做？"],
      choices: [
        ["กดปลดจองแล้วรูดบัตรใหม่", "Release it and swipe the card again", "解除预留后重新刷卡"],
        ["ตรวจสลิป/เครื่อง EDC ยืนยันว่าหักเงินแล้ว แล้วแจ้งหัวหน้า ห้ามรูดซ้ำและห้ามปลดจอง", "Check the slip/EDC to confirm the charge, tell the supervisor — don't charge again or release", "核对凭条/EDC 确认已扣款并告知主管，不要重刷也不要解除预留"],
        ["บอกลูกค้าว่าระบบล่ม ให้กลับมาใหม่พรุ่งนี้", "Tell the customer the system is down, come back tomorrow", "告诉顾客系统故障，明天再来"],
        ["กดรับทราบผลบันทึกบิล", "Tap “Acknowledge recorded sale”", "点「确认已记录单据」"],
      ],
      answer: 1,
      explain: ["ปลดจองใช้เฉพาะเมื่อมั่นใจว่าไม่ได้รับเงินเลย ถ้าลูกค้าถูกหักเงินแล้วต้องตรวจหลักฐานและให้หัวหน้าดู ไม่เก็บเงินซ้ำ", "Release only when you're sure nothing was taken. If the customer was charged, check evidence and escalate — never charge twice.", "只有确定完全未收款才可解除预留；若顾客已被扣款，须核对凭证并上报，切勿重复收款。"],
    },
    {
      q: ["รายการขึ้น “บันทึกกลางแล้ว” พร้อมเลขบิล ลูกค้าถามว่าต้องจ่ายอีกไหม", "An item shows “Recorded centrally” with a bill no. The customer asks if they must pay again.", "项目显示「已中央记录」并有单号，顾客问是否要再付一次。"],
      choices: [
        ["ต้องจ่ายใหม่เพราะจอค้าง", "Yes, because the screen froze", "要，因为屏幕卡住了"],
        ["ปลดจองแล้วเปิดบิลใหม่", "Release and start a new bill", "解除预留后重新开单"],
        ["ไม่ต้องจ่ายซ้ำ บิลขายสำเร็จแล้ว กด “รับทราบผลบันทึกบิล”", "No — the sale is done; tap “Acknowledge recorded sale”", "不用再付，销售已成功，点「确认已记录单据」"],
        ["ให้ลูกค้าโอนเพิ่มเพื่อความชัวร์", "Ask for another transfer to be safe", "为保险起见让顾客再转一次"],
      ],
      answer: 2,
      explain: ["บันทึกกลางแล้ว = บิลขายสำเร็จ กดรับทราบเพื่อล้างรายการค้างในเครื่อง ห้ามรับเงินซ้ำ", "Recorded centrally = the sale succeeded; acknowledge to clear the stuck checkout on the device and never charge again.", "已中央记录 = 销售成功，点确认清除本机卡住的项目，切勿重复收款。"],
    },
    {
      type: "order",
      q: ["ระหว่างรับเงินเน็ตหลุด เรียงขั้นตอนที่ถูกต้อง", "The connection dropped during payment. Order the correct steps", "收款中断网，将正确步骤排序"],
      items: [
        ["เปิดหน้า “ตรวจรายการรับชำระ”", "Open “Checkout recovery”", "打开「收款核查」"],
        ["กด “ตรวจสอบล่าสุด”", "Tap “Refresh”", "点「刷新」"],
        ["อ่านสถานะของรายการนั้น", "Read that item's status", "查看该项目状态"],
        ["บันทึกกลางแล้ว → รับทราบ / ไม่ได้รับเงินแน่นอน → ปลดจอง / ไม่แน่ใจ → แจ้งหัวหน้า", "Recorded → acknowledge / definitely unpaid → release / unsure → escalate", "已记录 → 确认 / 确定未收款 → 解除预留 / 不确定 → 上报"],
      ],
      explain: ["ตรวจผลจากเซิร์ฟเวอร์ก่อนเสมอ แล้วจึงตัดสินตามสถานะ เพื่อไม่ให้เก็บเงินลูกค้าซ้ำ", "Always check the server result first, then act on the status, so the customer is never charged twice.", "务必先查服务器结果再按状态处理，避免重复收款。"],
    },
    {
      q: ["หลังเน็ตกลับมา หน้า “ตรวจรายการรับชำระ” มีบิล “บันทึกกลางแล้ว” ที่ยังไม่รับทราบ 5 บิล ทุกบิลตรวจแล้วว่าขายสำเร็จ วิธีที่เร็วและถูกต้องที่สุดคืออะไร", "After the connection returns, “Checkout recovery” shows 5 recorded bills not yet acknowledged, all confirmed as sold. What's the fastest correct way?", "网络恢复后，「收款核查」有 5 张已中央记录但未确认的单据，均已确认成交。最快且正确的做法是？"],
      choices: [
        ["ปลดจองทั้ง 5 บิล", "Release all 5", "解除全部 5 张预留"],
        ["กด “รับทราบทั้งหมด (5)” (หรือติ๊กแล้วกด “รับทราบที่เลือก”)", "Tap “Acknowledge all (5)” (or tick them and tap “Acknowledge selected”)", "点「全部确认（5）」（或勾选后点「确认所选」）"],
        ["ขายใหม่ทั้ง 5 บิลเพื่อให้ได้ใบเสร็จ", "Re-sell all 5 to get receipts", "重新销售 5 张以取得小票"],
        ["ปล่อยไว้ ระบบลบเองตอนปิดกะ", "Leave them; they clear at shift close", "不管，交班时自动清除"],
      ],
      answer: 1,
      explain: ["บิลที่บันทึกกลางแล้วรับทราบหลายบิลพร้อมกันได้ด้วยช่องติ๊กหรือ “รับทราบทั้งหมด” — การกระทำเดียวกับปุ่มรายแถว ห้ามปลดจองหรือขายซ้ำ", "Recorded bills can be acknowledged together via the tick boxes or “Acknowledge all” — the same action as the row button. Never release or re-sell them.", "已中央记录的单据可通过勾选或「全部确认」一起确认——与行内按钮效果相同。切勿解除或重复销售。"],
    },
    {
      q: ["ในกลุ่ม “ต้องจัดการตอนนี้” มีแถวสถานะแดง “มีรับชำระค้าง · รอหัวหน้าตรวจ” คุณควรทำอย่างไร", "In “Needs action now” a row shows red “Partly paid · supervisor review”. What should you do?", "「需立即处理」中有一行红色「已部分收款 · 待主管核查」，应怎么做？"],
      choices: [
        ["กด “ปลดจอง” ให้ลูกค้าจ่ายใหม่ทั้งหมด", "Tap “Release” and have the customer pay everything again", "点「解除预留」让顾客全部重付"],
        ["อ่านคอลัมน์ “สิ่งที่ต้องทำ” ตรวจสลิป/EDC แล้วแจ้งหัวหน้า ห้ามปลดจองเอง", "Read the “Next step” column, check the slip/EDC and escalate — don't release it yourself", "看「下一步」列，核对凭条/EDC 并上报主管，不要自行解除"],
        ["กด “รับทราบ” ให้จบ", "Tap “Acknowledge” to finish", "点「确认」结束"],
        ["ลบแถวออกจากตาราง", "Delete the row", "删除该行"],
      ],
      answer: 1,
      explain: ["มีการบันทึกรับเงินบางส่วนแล้ว ระบบไม่ให้ปลดจอง — ทำตามคอลัมน์ “สิ่งที่ต้องทำ” และให้หัวหน้าตรวจ จะได้ไม่เก็บเงินซ้ำหรือคืนผิด", "Some payment is already recorded, so release is blocked — follow the “Next step” column and let a supervisor review to avoid double charging or wrong refunds.", "已记录部分收款，系统禁止解除——按「下一步」列操作并由主管核查，避免重复收款或错误退款。"],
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
      q: ["เปิดร้านเช้านี้ กดพิมพ์ใบเสร็จแล้วไม่มีอะไรออก ไฟเครื่องพิมพ์ติด ควรตรวจอะไรก่อน", "This morning nothing prints though the printer light is on. What do you check first?", "今早打印没有反应，但打印机灯亮着，先检查什么？"],
      choices: [
        ["ล้างข้อมูลในเครื่องทันที", "Clear local data immediately", "立即清除本机数据"],
        ["ซื้อเครื่องพิมพ์ใหม่", "Buy a new printer", "买新打印机"],
        ["ยกเลิกบิลแล้วขายใหม่", "Void the bill and sell again", "作废单据重新销售"],
        ["เปิด “วิธีแก้”: กระดาษ ฝาปิด ใช้ Chrome/Edge ถอดเสียบ USB แล้ว “เปลี่ยนเครื่องพิมพ์” แล้วกดทดสอบพิมพ์", "Open “Troubleshooting”: paper, cover, Chrome/Edge, replug USB then “Change printer”, then test print", "展开「排查方法」：纸张、盖子、Chrome/Edge、拔插 USB 后「更换打印机」，再测试打印"],
      ],
      answer: 3,
      explain: ["รายการตรวจในหน้าตั้งค่าไล่สาเหตุที่พบบ่อย และทดสอบพิมพ์ไม่สร้างบิลขาย จึงลองได้ปลอดภัย", "The Settings checklist covers common causes, and a test print creates no sale, so it's safe to try.", "设置页的检查清单涵盖常见原因，测试打印不会生成销售单，可放心尝试。"],
    },
    {
      q: ["ใช้ม้วนกระดาษ 58 มม. แต่ตั้งไว้ 80 มม. จะเกิดอะไรและควรแก้อย่างไร", "You use 58 mm rolls but the setting says 80 mm. What happens and how do you fix it?", "使用 58 毫米纸卷但设置为 80 毫米，会怎样？如何修正？"],
      choices: [
        ["ใบเสร็จอาจถูกตัดขอบ/ล้นกระดาษ ให้เปลี่ยนขนาดเป็น 58 มม. แล้วดูตัวอย่างและทดสอบพิมพ์", "The receipt may be cut off or overflow; set 58 mm, check the preview and test print", "小票可能被截断或溢出，改为 58 毫米并查看预览、测试打印"],
        ["ไม่มีผลอะไร ระบบปรับให้เอง", "No effect — it adjusts automatically", "没影响，系统会自动调整"],
        ["ต้องเปลี่ยนวิธีต่อเป็น Serial", "You must switch to Serial", "必须改用串口"],
        ["ต้องเปลี่ยนภาษาเป็นอังกฤษ", "You must switch to English", "必须改为英文"],
      ],
      answer: 0,
      explain: ["ขนาดกระดาษต้องตรงกับม้วนจริง ตัวอย่างทางขวาเปลี่ยนตามขนาดที่เลือก", "Paper size must match the actual roll; the preview follows the selected size.", "纸张尺寸须与实际纸卷一致，右侧预览随所选尺寸变化。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งค่าเครื่องพิมพ์ใบเสร็จเครื่องใหม่", "Order the steps to set up a new receipt printer", "将设置新小票打印机的步骤排序"],
      items: [
        ["เลือกวิธีต่อเครื่องพิมพ์ (แนะนำ USB)", "Choose how the printer connects (USB recommended)", "选择连接方式（推荐 USB）"],
        ["กดเชื่อมต่อจนสถานะขึ้น “พร้อมพิมพ์”", "Connect until it shows “Ready to print”", "连接直至显示「可打印」"],
        ["เลือกขนาดกระดาษให้ตรงม้วนจริง", "Pick the paper size matching the roll", "选择与纸卷一致的尺寸"],
        ["กด “ทดสอบพิมพ์ใบเสร็จ”", "Tap “Print a test receipt”", "点「打印测试小票」"],
      ],
      explain: ["ต่อให้ได้ก่อน ตั้งกระดาษ แล้วทดสอบ ใบทดสอบมีคำว่าไม่ใช่ใบเสร็จจริงและไม่สร้างบิล", "Connect, set paper, then test; the test slip is marked not a real receipt and creates no bill.", "先连接、设纸张，再测试；测试单标明非正式小票且不生成单据。"],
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
    {
      q: ["พนักงานชาวจีนมาประจำเครื่องขายเครื่องหนึ่ง อยากให้เมนูเป็นภาษาจีนเฉพาะเครื่องนั้น ทำอย่างไร", "A Chinese-speaking staffer works one till and wants Chinese menus on that till only. How?", "一位讲中文的员工固定使用某台收银机，希望该机菜单为中文，怎么做？"],
      choices: [
        ["ขอแอดมินเปลี่ยนภาษาทั้งบริษัท", "Ask the admin to change the company language", "请管理员更改全公司语言"],
        ["หน้าตั้งค่า → การแสดงผล → เลือก 中文 มีผลทันทีเฉพาะเครื่องนี้", "Settings → Appearance → pick 中文; it applies instantly to this device only", "设置 → 外观 → 选择中文，立即生效且仅影响本机"],
        ["ล้างข้อมูลในเครื่องแล้วเลือกภาษาใหม่", "Clear local data and choose again", "清除本机数据后重新选择"],
        ["เปลี่ยนภาษาของเบราว์เซอร์อย่างเดียว", "Change only the browser language", "只改浏览器语言"],
      ],
      answer: 1,
      explain: ["โหมดสีและภาษาในหน้าตั้งค่าเก็บแยกตามเครื่อง ไม่กระทบเครื่องอื่น", "Theme and language in Settings are stored per device and don't affect others.", "设置中的主题和语言按设备保存，不影响其他设备。"],
    },
    {
      type: "order",
      q: ["ข้อมูลในเครื่องแสดงราคาผิด ต้องการล้างข้อมูลอย่างปลอดภัย เรียงขั้นตอน", "Local data shows wrong prices and you want to clear it safely. Order the steps", "本机数据价格显示错误，需安全清除，将步骤排序"],
      items: [
        ["เปิดหน้าตั้งค่า → แหล่งข้อมูล", "Open Settings → Data source", "打开设置 → 数据源"],
        ["ตรวจว่าบิลรอซิงก์เป็น 0 (ถ้าไม่ใช่ รอ/แจ้งหัวหน้า)", "Check pending sync is 0 (if not, wait / escalate)", "确认待同步为 0（否则等待/上报）"],
        ["ส่งออกใบเสนอราคาที่ต้องเก็บไว้", "Export any quotations you need to keep", "导出需保留的报价单"],
        ["กดล้างข้อมูลในเครื่องแล้วยืนยัน", "Tap Clear local data and confirm", "点清除本机数据并确认"],
      ],
      explain: ["ล้างแล้วบิลที่ยังไม่ซิงก์และใบเสนอราคาในเครื่องจะหาย ระบบจึงล็อกปุ่มยืนยันเมื่อยังมีบิลรอซิงก์", "Clearing loses unsynced bills and local quotations, which is why confirm is locked while bills are pending.", "清除会丢失未同步单据和本机报价单，因此有待同步单据时确认按钮会被锁定。"],
    },
  ],
  // ── ขายสินค้าที่ยังไม่มีในระบบ (รอผูก SKU) ──
  "posx-pending-sku": [
    {
      q: ["สแกนแล้วขึ้นว่าไม่พบสินค้า แต่ของมาถึงร้านแล้วและลูกค้าจะซื้อ ควรทำอย่างไร", "A scan says “not found”, but the goods are here and the customer wants them. What do you do?", "扫描显示“未找到”，但商品已到店且顾客要买，应怎么做？"],
      choices: [
        ["ปฏิเสธการขายจนกว่าจะรับเข้าคลัง", "Refuse the sale until it's received", "在入库前拒绝销售"],
        ["กด “เพิ่มสินค้าที่ยังไม่มีในระบบ” กรอกชื่อ ราคา จำนวน แล้วชำระผ่านขายก่อน", "Use “Add an item not yet in the system”, enter name, price, qty and pay via Sell now", "点“添加系统中尚无的商品”，填写名称、价格、数量，经“先售”收款"],
        ["ขายเป็นสินค้าอื่นที่ราคาใกล้เคียง", "Ring it up as a different product with a similar price", "用价格相近的其他商品代替"],
        ["จดใส่กระดาษแล้วไม่ต้องบันทึก", "Write it on paper and skip the system", "记在纸上不录系统"],
      ],
      answer: 1,
      explain: ["ใช้ “สินค้าที่ยังไม่มีในระบบ” — รับเงินและพิมพ์ใบรับเงินได้ทันที หลังบ้านผูก SKU จริงทีหลัง ห้ามขายเป็นสินค้าอื่นเพราะสต๊อกและ SN จะผิด", "Use “item not yet in the system” — payment and receipt now, the back office maps the real SKU later. Never ring it up as another product: stock and SN would be wrong.", "使用“系统中尚无的商品”— 立即收款并打印收据，后台稍后绑定真实 SKU。切勿用其他商品代替，否则库存与 SN 会出错。"],
    },
    {
      q: ["บิลที่มีสินค้ารอผูก SKU จะตัดสต๊อกและส่งเข้า JST เมื่อไร", "When does a bill with pending-SKU items deduct stock and go to JST?", "含待绑定 SKU 商品的单据何时扣库存并发送 JST？"],
      choices: [
        ["ทันทีที่รับเงิน", "As soon as payment is taken", "收款后立即"],
        ["ตอนพิมพ์ใบรับเงิน", "When the receipt prints", "打印收据时"],
        ["หลังหลังบ้านผูก SKU ครบทุกบรรทัดแล้วกดปิดบิลจริง", "After the back office maps every line and the real bill is closed", "后台绑定全部行并正式结单之后"],
        ["ไม่ส่งเลย", "Never", "从不发送"],
      ],
      answer: 2,
      explain: ["ระหว่างรอผูก ยังไม่เป็นบิลขาย จึงยังไม่ตัดสต๊อก ไม่ส่ง JST/คลังกลาง ไม่ให้แต้ม · ปิดบิลจริงแล้วจึงทำทั้งหมดพร้อมกัน", "While pending it isn't a sales bill yet, so no stock deduction, no JST/central warehouse posting and no points; all of that happens when the real bill closes.", "待绑定期间尚非销售单，因此不扣库存、不发送 JST/中央仓、不给积分；正式结单时一并处理。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนขายสินค้าที่ยังไม่มีในระบบให้ถูก", "Put the steps for selling an item not in the system in order", "将销售系统中尚无商品的步骤排序"],
      items: [
        ["หน้าร้านกรอกชื่อ ราคา จำนวน แบรนด์ บาร์โค้ด/SN รูป", "Store enters name, price, qty, brand, barcode/SN, photo", "门店填写名称、价格、数量、品牌、条码/SN、照片"],
        ["ชำระผ่านขายก่อน แล้วพิมพ์ใบรับเงินให้ลูกค้า", "Pay via Sell now and print the customer's receipt", "经“先售”收款并给顾客打印收据"],
        ["หลังบ้านผูก SKU ที่ “สินค้ารอผูก SKU”", "Back office maps the SKU in “Pending SKU items”", "后台在“待绑定 SKU 商品”绑定 SKU"],
        ["ตรวจ SN แล้วกด “ตรวจและปิดบิล”", "Check SN and press “Verify & close bill”", "核对 SN 后点“核对并结单”"],
      ],
      explain: ["กรอกข้อมูล → รับเงิน+ใบรับเงิน → หลังบ้านผูก SKU → ปิดบิลจริง (ตัดสต๊อก/ส่ง JST)", "Enter details → payment + receipt → back office maps SKU → close the real bill (stock/JST).", "填写信息 → 收款+收据 → 后台绑定 SKU → 正式结单（扣库存/发 JST）。"],
    },
  ],
};
