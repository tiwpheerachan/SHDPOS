import type { T3 } from "../types";
import type { QuizBank, QuizQuestion } from "./types";

// ข้อสอบมาตรฐาน (ดูรูปแบบใน ./types.ts) — หมวด: เริ่มต้นใช้งาน · หน้าขาย · ลูกค้า · ยอดขาย/รายงาน · โอนย้าย · ทีม
const Q = (q: T3, choices: T3[], answer: number, explain: T3): QuizQuestion => ({ q, choices, answer, explain });

export const BANK: QuizBank = {
  // ───────────────────────── เริ่มต้นใช้งาน ─────────────────────────
  "basic-tour": [
    Q(
      ["อยากไปหน้าบิลใบหนึ่งเร็ว ๆ โดยรู้แค่เลขบิล ควรทำอย่างไร", "You only know a bill number and want to jump to it fast. What do you do?", "只知道单号，想快速跳到该账单，应怎么做？"],
      [
        ["ไล่เปิดเมนูทีละหน้าจนเจอ", "Open every menu one by one until you find it", "逐个打开菜单直到找到"],
        ["พิมพ์เลขบิลในช่องค้นหาทุกอย่าง (Ctrl + K)", "Type the bill number in global search (Ctrl + K)", "在全局搜索中输入单号（Ctrl + K）"],
        ["กดปุ่มคู่มือ", "Press the guide button", "点击指南按钮"],
        ["เปลี่ยนภาษาแล้วรีเฟรชหน้า", "Change language and refresh", "切换语言后刷新页面"],
      ],
      1,
      ["ช่องค้นหาทุกอย่างรับชื่อหน้า เลขบิล SKU หรือคำถาม แล้วพาไปที่นั่น ปุ่มลัดคือ Ctrl + K (Mac: ⌘ + K)", "Global search takes a page name, bill number, SKU or question and jumps there. Shortcut: Ctrl + K (Mac: ⌘ + K).", "全局搜索可输入页面名、单号、SKU 或问题并直接跳转，快捷键 Ctrl + K（Mac：⌘ + K）。"],
    ),
    Q(
      ["ไม่เห็นเมนูที่ต้องใช้ทำงาน ควรทำอย่างไร", "You can't see a menu you need for your work. What should you do?", "看不到工作需要的菜单，该怎么办？"],
      [
        ["ใช้บัญชีของเพื่อนที่เห็นเมนูนั้น", "Use a colleague's account that has it", "借用能看到该菜单的同事账号"],
        ["ล้างแคชเบราว์เซอร์จนกว่าจะขึ้น", "Clear the browser cache until it appears", "清除浏览器缓存直到出现"],
        ["ขอสิทธิ์จากผู้ดูแลที่หน้า \"สิทธิ์การใช้งาน\"", "Ask an admin for access on the Permissions page", "请管理员在「权限」页开通"],
        ["เปลี่ยนภาษาเป็น English", "Switch the language to English", "把语言切换为英语"],
      ],
      2,
      ["เมนูที่เห็นขึ้นกับสิทธิ์ของแต่ละคน ต้องให้ผู้ดูแลเปิดสิทธิ์ให้ ห้ามใช้บัญชีคนอื่น", "Menus depend on each person's permissions — an admin must grant access. Never use someone else's account.", "可见菜单取决于个人权限，需管理员开通，切勿使用他人账号。"],
    ),
    Q(
      ["ตัวเลือกแบรนด์ / สาขาที่แถบด้านบนใช้ทำอะไร", "What does the brand / branch picker at the top do?", "顶部的品牌/门店选择器有什么用？"],
      [
        ["กรองข้อมูลทั้งหน้าให้เหลือเฉพาะแบรนด์หรือสาขาที่สนใจ", "Narrows the whole page's data to the brands or branches you pick", "将整页数据筛选为所选品牌或门店"],
        ["ย้ายตัวเองไปทำงานสาขาอื่นถาวร", "Permanently moves you to another branch", "把自己永久调到其他门店"],
        ["เปลี่ยนราคาสินค้าของสาขา", "Changes the branch's product prices", "修改门店商品价格"],
        ["สร้างสาขาใหม่", "Creates a new branch", "新建门店"],
      ],
      0,
      ["แถบเลือกแบรนด์/สาขาเป็นตัวกรอง ใช้กับรายงานเกือบทุกหน้า ไม่ได้แก้ข้อมูลใด ๆ", "It's a filter used by almost every report page; it doesn't change any data.", "它只是筛选器，适用于大多数报表，不会修改数据。"],
    ),
    Q(
      ["เห็นจุดสีม่วงกระพริบบนปุ่มคู่มือ หมายความว่าอะไร", "A purple dot is blinking on the guide button. What does it mean?", "指南按钮上有紫色闪烁点，表示什么？"],
      [
        ["ระบบมีข้อผิดพลาด", "The system has an error", "系统出错"],
        ["มีบิลรอให้คุณอนุมัติ", "A bill is waiting for your approval", "有账单等待你审批"],
        ["อินเทอร์เน็ตหลุด", "The internet is disconnected", "网络已断开"],
        ["หน้านี้มีคู่มือที่คุณยังไม่เคยเปิด", "This page has guides you haven't opened yet", "本页有你尚未查看的指南"],
      ],
      3,
      ["จุดสีม่วงกระพริบ = หน้านี้มีคู่มือที่ยังไม่เคยเปิด กดปุ่มคู่มือเพื่อเลือกเรื่องที่อยากเรียน", "A blinking purple dot means this page has guides you haven't opened. Press the guide button to pick one.", "紫色闪烁点表示本页有未查看的指南，点击指南按钮即可选择学习。"],
    ),
  ],

  // ───────────────────────── หน้าขาย ─────────────────────────
  "pos-sell": [
    Q(
      ["ก่อนเริ่มขายบิลแรกของวัน ต้องทำอะไรให้เรียบร้อย", "Before the first sale of the day, what must be done?", "当天第一笔销售前，必须先完成什么？"],
      [
        ["พิมพ์ใบเสร็จทดสอบ", "Print a test receipt", "打印测试小票"],
        ["เลือกสาขาให้ถูก และเปิดกะ", "Pick the correct branch and open a shift", "选对门店并开班"],
        ["นับสต๊อกทั้งร้าน", "Count the whole store's stock", "盘点全店库存"],
        ["สร้างลูกค้าใหม่ 1 คน", "Create one new customer", "新建一位客户"],
      ],
      1,
      ["บิลทุกใบผูกกับสาขาและกะที่เปิดอยู่ ยอดขายจึงไปถูกสาขาและถูกคน ถ้ายังไม่เปิดกะ หน้าขายจะพาไปเปิดกะก่อน", "Every bill is tied to the branch and open shift, so sales land on the right branch and person. Without a shift, the page sends you to open one.", "每张账单都绑定门店和当前班次，销售额才能归到正确门店和人员；未开班时页面会先引导开班。"],
    ),
    Q(
      ["ยิง SN ของเครื่องที่ขายไปแล้ว หรือไม่ได้อยู่สาขานี้ จะเกิดอะไรขึ้น", "You scan the SN of a unit that's already sold or not at this branch. What happens?", "扫描一台已售出或不在本门店的设备 SN，会怎样？"],
      [
        ["ระบบใส่ตะกร้าให้ตามปกติ", "It goes into the cart as normal", "照常加入购物车"],
        ["ระบบสร้างสินค้าใหม่ให้อัตโนมัติ", "The system creates a new product", "系统自动新建商品"],
        ["ระบบเตือนและไม่ให้ขาย", "The system warns you and blocks the sale", "系统提示并禁止销售"],
        ["ระบบโอนเครื่องจากสาขาอื่นมาให้ทันที", "The system instantly transfers the unit from another branch", "系统立即从其他门店调拨过来"],
      ],
      2,
      ["SN ที่ขายแล้ว ไม่อยู่สาขานี้ หรือเป็นแบรนด์ที่สาขาไม่ได้ขาย ระบบจะเตือนและไม่ให้ขาย กันขายเครื่องผิดตัว", "An SN that's sold, not at this branch, or of a brand the branch doesn't sell is blocked with a warning — this prevents selling the wrong unit.", "已售出、不在本店或本店不经营品牌的 SN 会被提示并禁止销售，防止卖错机器。"],
    ),
    Q(
      ["สินค้าที่ต้องมี SN แต่ยังสแกนไม่ครบจำนวน จะเป็นอย่างไร", "An item that needs SNs hasn't had all SNs scanned. What happens?", "需要 SN 的商品尚未扫满数量，会怎样？"],
      [
        ["กดชำระเงินไม่ได้จนกว่าจะสแกนครบ", "You can't proceed to payment until all are scanned", "扫满之前无法结账"],
        ["ขายได้ แล้วค่อยเติม SN พรุ่งนี้", "You can sell and add SNs tomorrow", "可以先卖，明天再补 SN"],
        ["ระบบสุ่ม SN ให้เอง", "The system assigns random SNs", "系统随机分配 SN"],
        ["ราคาจะลดลงอัตโนมัติ", "The price drops automatically", "价格自动降低"],
      ],
      0,
      ["ปุ่มบาร์โค้ดจะเป็นสีส้มถ้ายังไม่ครบ และกดชำระเงินไม่ได้ ต้องสแกน SN ให้ครบจำนวนก่อน", "The barcode button stays orange and payment is blocked until all SNs are scanned.", "条码按钮在未扫满时为橙色，且无法结账，必须先扫满 SN。"],
    ),
    Q(
      ["ถ้าไม่ได้เลือก \"พนักงานขาย\" ในบิล ระบบจะนับยอดให้ใคร", "If you don't pick a salesperson on the bill, who gets the sale?", "如果账单未选择销售员，业绩算谁的？"],
      [
        ["ไม่นับให้ใครเลย", "Nobody", "不计入任何人"],
        ["หัวหน้าสาขา", "The branch manager", "店长"],
        ["หารเท่ากันทุกคนในกะ", "Split equally among everyone on shift", "班次内所有人平分"],
        ["คนที่ล็อกอินอยู่", "The person currently logged in", "当前登录的人"],
      ],
      3,
      ["ถ้าไม่เลือก ระบบใช้ชื่อคนที่ล็อกอินอยู่ ควรเลือกคนที่ปิดการขายจริง เพราะใช้คิดยอดขายและค่าคอมรายคน", "It defaults to the logged-in user. Pick the person who actually closed the sale — it drives per-person sales and commission.", "默认算当前登录者。应选择实际成交的人，因为用于计算个人业绩和提成。"],
    ),
    Q(
      ["สินค้ามีป้าย \"ตัวโชว์\" หรือ \"ชำรุด\" ต้องทำอะไรก่อนรับเงิน", "An item is tagged \"display\" or \"damaged\". What must you do before taking payment?", "商品带有「展示机」或「残损」标签，收款前必须做什么？"],
      [
        ["ไม่ต้องทำอะไร ขายได้ตามปกติ", "Nothing, sell as normal", "无需处理，照常销售"],
        ["แจ้งสภาพสินค้าให้ลูกค้ารู้", "Tell the customer the item's condition", "告知客户商品状况"],
        ["เปลี่ยนเป็นของแถม ฿0 เสมอ", "Always make it a free gift", "一律改成赠品"],
        ["ลบออกจากตะกร้า", "Remove it from the cart", "从购物车删除"],
      ],
      1,
      ["ป้ายตัวโชว์/ชำรุด = ต้องแจ้งสภาพให้ลูกค้ารู้ก่อนรับเงิน เพื่อไม่ให้เกิดปัญหาภายหลัง", "Display/damaged tags mean you must tell the customer the condition before taking payment.", "展示机/残损标签表示收款前必须告知客户商品状况。"],
    ),
  ],

  "pos-customer-points": [
    Q(
      ["ค้นหาลูกค้าด้วยอะไรแม่นที่สุด และช่วยกันสร้างลูกค้าซ้ำ", "What's the most accurate way to search a customer and avoid duplicates?", "用什么查找客户最准确、且能避免重复建档？"],
      [
        ["เบอร์โทรศัพท์", "Phone number", "电话号码"],
        ["ชื่อเล่น", "Nickname", "昵称"],
        ["ยอดซื้อครั้งล่าสุด", "Last purchase amount", "上次消费金额"],
        ["สาขาที่ซื้อ", "Branch they bought at", "购买门店"],
      ],
      0,
      ["ค้นด้วยเบอร์โทรแม่นที่สุด ช่วยไม่ให้สร้างลูกค้าคนเดิมซ้ำ ฝึกถามเบอร์โทรลูกค้าทุกบิล", "Phone number is the most accurate and prevents duplicate customers. Make asking for it a habit on every bill.", "用电话号码查找最准确，可避免重复建档，养成每单询问电话的习惯。"],
    ),
    Q(
      ["ลูกค้าใช้แต้มเป็นส่วนลด อัตราคือเท่าไร", "When a customer redeems points as a discount, what's the rate?", "客户用积分抵扣时，兑换比例是多少？"],
      [
        ["10 แต้ม = 1 บาท", "10 points = 1 THB", "10 积分 = 1 泰铢"],
        ["1 แต้ม = 10 บาท", "1 point = 10 THB", "1 积分 = 10 泰铢"],
        ["1 แต้ม = 1 บาท", "1 point = 1 THB", "1 积分 = 1 泰铢"],
        ["ขึ้นกับพนักงานตั้งเอง", "Whatever the staff decides", "由店员自定"],
      ],
      2,
      ["กด \"ใช้แต้ม\" เพื่อหักเป็นส่วนลด 1 แต้ม = 1 บาท แก้จำนวนแต้มได้ หรือกดยกเลิก", "Press \"Use points\" to deduct as a discount at 1 point = 1 THB; you can edit the amount or cancel.", "点击「使用积分」抵扣，1 积分 = 1 泰铢，可修改数量或取消。"],
    ),
    Q(
      ["แต้มสะสมจากบิลนี้เข้ากระเป๋าลูกค้าเมื่อไร", "When do the points earned on this bill reach the customer's wallet?", "本单获得的积分何时进入客户账户？"],
      [
        ["ทันทีที่เลือกลูกค้า", "As soon as the customer is selected", "选择客户后立即"],
        ["หลังชำระเงินสำเร็จ", "After payment succeeds", "付款成功后"],
        ["สิ้นเดือน", "At month end", "月底"],
        ["เมื่อหัวหน้าอนุมัติ", "When a manager approves", "主管审批后"],
      ],
      1,
      ["หน้าขายโชว์ \"จะได้แต้มสะสม\" ให้บอกลูกค้าได้ แต่แต้มจริงเข้ากระเป๋าหลังชำระเงินสำเร็จ และพิมพ์บนใบเสร็จ", "The till shows \"points to earn\", but points are credited only after payment succeeds and are printed on the receipt.", "收银页会显示「将获得积分」，但积分在付款成功后才入账，并打印在小票上。"],
    ),
    Q(
      ["ทำไมควรใส่วันเกิดตอนสร้างลูกค้าใหม่", "Why should you enter the birthday when creating a new customer?", "为什么新建客户时要填写生日？"],
      [
        ["เป็นช่องบังคับ ไม่ใส่บันทึกไม่ได้", "It's required — you can't save without it", "是必填项，不填无法保存"],
        ["ใช้ออกใบกำกับภาษีเต็มรูป", "It's needed for a full tax invoice", "开具正式税票需要"],
        ["ใช้คำนวณอายุประกันสินค้า", "It's used to calculate warranty", "用于计算保修期"],
        ["ลูกค้าจะได้แต้มพิเศษวันเกิดตามกฎที่ร้านตั้ง", "The customer gets birthday bonus points per store rules", "客户可按门店规则获得生日积分"],
      ],
      3,
      ["ช่องบังคับมีแค่ชื่อ วันเกิดช่วยให้ลูกค้าได้แต้มพิเศษวันเกิด ส่วนใบกำกับเต็มรูปใช้เลขผู้เสียภาษี", "Only the name is required. A birthday unlocks birthday bonus points; full tax invoices need the tax ID instead.", "只有姓名必填。生日可让客户获得生日积分；正式税票需要的是税号。"],
    ),
  ],

  "pos-payment": [
    Q(
      ["ก่อนเพิ่มช่องทางชำระ ต้องกรอก/ทำอะไรให้ครบ", "What must be completed before you can add a payment method line?", "添加一笔付款方式前，必须完成什么？"],
      [
        ["เลขอ้างอิง และติ๊ก \"ตรวจสอบแล้วว่ารายการรับชำระนี้สำเร็จ\"", "The reference number and the \"verified this payment succeeded\" tick", "参考号，并勾选「已核实此笔付款成功」"],
        ["ชื่อและเบอร์โทรลูกค้า", "Customer name and phone", "客户姓名和电话"],
        ["ลายเซ็นหัวหน้า", "A manager's signature", "主管签名"],
        ["รูปถ่ายบัตรประชาชนลูกค้า", "A photo of the customer's ID", "客户身份证照片"],
      ],
      0,
      ["ไม่ครบเลขอ้างอิง + ติ๊กยืนยัน ปุ่มเพิ่มช่องทางจะกดไม่ได้ ทั้งสองอย่างช่วยให้การเงินกระทบยอดได้", "Without the reference and the confirmation tick, the add button stays disabled — both let finance reconcile.", "缺少参考号和确认勾选时无法添加，两者用于财务对账。"],
    ),
    Q(
      ["การติ๊ก \"ตรวจสอบแล้วว่ารายการรับชำระนี้สำเร็จ\" หมายถึงอะไร", "What does ticking \"verified this payment succeeded\" mean?", "勾选「已核实此笔付款成功」代表什么？"],
      [
        ["ธนาคารยืนยันให้อัตโนมัติแล้ว", "The bank confirmed it automatically", "银行已自动确认"],
        ["ลูกค้าบอกว่าโอนแล้ว ก็พอ", "The customer said they paid, that's enough", "客户说已付即可"],
        ["คุณเป็นคนยืนยันเองว่าเห็นเงินเข้าจริงแล้ว", "You personally confirm you saw the money arrive", "由你本人确认已看到款项到账"],
        ["หัวหน้าตรวจสอบแล้ว", "A manager has checked it", "主管已审核"],
      ],
      2,
      ["การติ๊กนี้คือคุณยืนยันเอง ไม่ใช่ธนาคารยืนยันอัตโนมัติ ต้องดูเงินเข้าจริงก่อนทุกครั้ง", "This tick is your own confirmation, not an automatic bank check — always see the money arrive first.", "该勾选是你本人确认，并非银行自动确认，务必先确认款项到账。"],
    ),
    Q(
      ["ทำไมต้องเลือกเครื่อง EDC ให้ตรงเครื่องที่รูดจริง", "Why must you pick the exact EDC terminal that was actually used?", "为什么必须选择实际刷卡的那台 EDC？"],
      [
        ["เพื่อให้ใบเสร็จสวยขึ้น", "So the receipt looks nicer", "让小票更美观"],
        ["เพราะใช้คิดค่าธรรมเนียมบัตรและกระทบยอดกับธนาคาร", "It's used for card fees and bank reconciliation", "用于计算刷卡手续费和银行对账"],
        ["เพื่อให้ลูกค้าได้แต้มมากขึ้น", "So the customer earns more points", "让客户获得更多积分"],
        ["ไม่สำคัญ เลือกเครื่องไหนก็ได้", "It doesn't matter, any terminal is fine", "无所谓，选哪台都行"],
      ],
      1,
      ["เครื่อง EDC แต่ละเครื่องผูกกับธนาคารและอัตราค่าธรรมเนียม เลือกผิดจะกระทบยอดไม่ตรง", "Each EDC is tied to a bank and fee rate; picking the wrong one breaks reconciliation.", "每台 EDC 绑定银行和费率，选错会导致对账不符。"],
    ),
    Q(
      ["ลูกค้าแบ่งจ่าย 2 ช่องทาง จะกดยืนยันปิดบิลได้เมื่อไร", "A customer splits payment across 2 methods. When can you confirm the bill?", "客户分两种方式付款，何时可以确认结单？"],
      [
        ["เมื่อบันทึกช่องทางแรกเสร็จ", "After recording the first method", "记录完第一种方式后"],
        ["เมื่อหัวหน้ากรอก PIN", "When a manager enters a PIN", "主管输入 PIN 后"],
        ["เมื่อยอดค้างชำระเป็น 0", "When the outstanding balance is 0", "待付金额为 0 时"],
        ["เมื่อลูกค้าเซ็นสลิป", "When the customer signs the slip", "客户签单后"],
      ],
      2,
      ["แก้ยอดช่องทางแรกให้เป็นส่วนที่จ่าย กดเพิ่ม แล้วทำช่องทางถัดไปจน \"ยอดค้างชำระ\" เป็น 0 (สีเขียว) จึงยืนยันได้", "Enter the first method's share, add it, repeat for the next until the outstanding balance is 0 (green) — then confirm.", "先填第一种方式的金额并添加，再录下一种，直到待付金额为 0（绿色）才能确认。"],
    ),
    Q(
      ["ในโหมดจริง ถ้าบันทึกยอดช่องทางผิดไปแล้ว ทำอย่างไร", "In live mode, you recorded a payment line with the wrong amount. What now?", "正式模式下，已记录的付款金额填错了，怎么办？"],
      [
        ["ลบรายการเองได้ทันที", "Delete the line yourself right away", "自己立即删除"],
        ["ยกเลิกบิลแล้วขายใหม่ทุกครั้ง", "Always void the bill and resell", "每次都作废重开"],
        ["ปล่อยไว้ ระบบแก้เอง", "Leave it — the system fixes it", "不管，系统会自动修正"],
        ["ลบเองไม่ได้ ต้องให้หัวหน้าตรวจแก้ — จึงควรกรอกให้ถูกตั้งแต่แรก", "You can't delete it yourself; a manager must review — so enter it right the first time", "无法自行删除，需主管审核修改，所以要一次填对"],
      ],
      3,
      ["ในโหมดจริง รายการที่บันทึกแล้วลบเองไม่ได้ ต้องให้หัวหน้าตรวจแก้ จึงต้องกรอกยอดให้ถูกตั้งแต่แรก", "In live mode recorded lines can't be deleted by staff; a manager must correct them, so enter amounts carefully.", "正式模式下已记录的款项不能自行删除，需主管修正，务必一次填对。"],
    ),
  ],

  "pos-discount": [
    Q(
      ["ส่วนลดแบบไหนควรใช้ก่อนเสมอ", "Which kind of discount should you always use first?", "应优先使用哪种折扣？"],
      [
        ["ส่วนลดท้ายบิลที่พิมพ์เอง", "A bill discount you type in yourself", "自己输入的整单折扣"],
        ["โปรที่หลังบ้านตั้งไว้", "Promotions set up in the back office", "后台已设置的促销"],
        ["ส่วนลดรายการที่พิมพ์เป็นบาท", "A line discount typed in THB", "手动输入金额的单品折扣"],
        ["ลดราคาโดยแก้ราคาสินค้า", "Editing the product price", "直接改商品价格"],
      ],
      1,
      ["โปรที่ตั้งไว้ผ่านการอนุมัติแล้ว ระบบคิดยอดให้เอง และรายงานแยกได้ชัด จึงควรใช้ก่อน", "Preset promotions are already approved, calculated automatically and reported cleanly — use them first.", "后台促销已经审批、系统自动计算且报表清晰，应优先使用。"],
    ),
    Q(
      ["ให้ส่วนลดเกินเพดานสิทธิ์ของตัวเอง จะเกิดอะไรขึ้น", "You give a discount above your limit. What happens?", "折扣超过自己的权限上限，会怎样？"],
      [
        ["ระบบเปิดหน้าขออนุมัติ ให้หัวหน้ากรอก PIN ยืนยัน", "An approval screen opens for a manager to enter their PIN", "系统弹出审批，需主管输入 PIN 确认"],
        ["ระบบตัดส่วนลดเหลือเท่าเพดานเงียบ ๆ", "The system silently caps it", "系统悄悄降到上限"],
        ["ส่วนลดเข้าบิลได้เลย", "The discount is applied anyway", "折扣直接生效"],
        ["บิลถูกยกเลิกอัตโนมัติ", "The bill is voided automatically", "账单自动作废"],
      ],
      0,
      ["พนักงานแต่ละคนมีเพดานส่วนลด เกินแล้วต้องให้หัวหน้ากรอก PIN อนุมัติ และระบบบันทึกว่าใครอนุมัติ", "Each person has a discount cap; above it a manager must approve with their PIN, and the approver is recorded.", "每人有折扣上限，超出需主管输入 PIN 审批，系统会记录审批人。"],
    ),
    Q(
      ["หัวหน้าไม่อยู่ แต่เคยบอก PIN ไว้ พนักงานกรอก PIN ของหัวหน้าเองได้ไหม", "The manager is away but once told you their PIN. Can you enter it yourself?", "主管不在但曾告诉过你 PIN，你可以自己输入吗？"],
      [
        ["ได้ ถ้าหัวหน้าอนุญาตทางวาจา", "Yes, if they allowed it verbally", "可以，只要主管口头同意"],
        ["ได้ ถ้าส่วนลดไม่เกิน 10%", "Yes, if the discount is under 10%", "可以，只要折扣不超过 10%"],
        ["ไม่ได้ — ห้ามใช้ PIN ของคนอื่น ทุกการอนุมัติตรวจย้อนได้", "No — never use someone else's PIN; every approval is traceable", "不可以——禁止使用他人 PIN，每次审批都可追溯"],
        ["ได้ ถ้าเป็นลูกค้าประจำ", "Yes, for a regular customer", "可以，只要是老客户"],
      ],
      2,
      ["ห้ามใช้ PIN ของคนอื่นเด็ดขาด ระบบบันทึกผู้อนุมัติทุกครั้ง การใช้ PIN แทนกันทำให้ความรับผิดชอบผิดคน", "Never use another person's PIN. Every approval is logged to the PIN owner.", "绝不能用他人 PIN，每次审批都记录在 PIN 主人名下。"],
    ),
    Q(
      ["ถ้าต้องการลดราคาทั้งบิล ใช้อะไร", "To discount the whole bill, what do you use?", "要对整单打折，应使用什么？"],
      [
        ["ปุ่มของขวัญที่บรรทัดสินค้า", "The gift button on a line", "商品行的礼物按钮"],
        ["ปุ่ม % ที่บรรทัดสินค้า", "The % button on a line", "商品行的 % 按钮"],
        ["พักบิลแล้วเรียกคืน", "Hold and resume the bill", "挂单后取回"],
        ["แถว \"ส่วนลดท้ายบิล\" (เป็น % หรือบาท)", "The \"bill discount\" row (% or THB)", "「整单折扣」一行（按 % 或金额）"],
      ],
      3,
      ["ปุ่ม % ที่บรรทัด = ลดเฉพาะชิ้นนั้น ส่วนลดท้ายบิล = ลดทั้งบิล เป็น % หรือบาทก็ได้", "The line % button discounts one item; the bill discount row discounts the whole bill in % or THB.", "行内 % 只折该商品；整单折扣对整张账单打折，可按 % 或金额。"],
    ),
  ],

  "pos-hold": [
    Q(
      ["ลูกค้าไปหยิบของเพิ่ม แต่มีลูกค้าคนต่อไปรออยู่ ควรทำอย่างไร", "A customer goes to grab more items while the next customer is waiting. What do you do?", "客户去拿更多商品，下一位客户在等，该怎么办？"],
      [
        ["พักบิลไว้ (F4) แล้วขายคนต่อไป", "Hold the bill (F4) and serve the next customer", "挂单（F4）后接待下一位"],
        ["ล้างตะกร้าทิ้ง แล้วค่อยยิงใหม่", "Clear the cart and rescan later", "清空购物车，稍后重扫"],
        ["ให้คนต่อไปรอจนกว่าคนแรกจะกลับมา", "Make the next customer wait", "让下一位等第一位回来"],
        ["ปิดกะแล้วเปิดใหม่", "Close and reopen the shift", "交班后重新开班"],
      ],
      0,
      ["พักบิล (ปุ่มกลาง หรือ F4) ไว้ก่อน แล้วขายคนต่อไปได้เลย ไม่ต้องลบตะกร้าทิ้ง", "Hold the bill (middle button or F4) and serve the next customer — no need to clear the cart.", "先挂单（中间按钮或 F4），即可接待下一位，无需清空购物车。"],
    ),
    Q(
      ["บิลที่พักไว้นาน ๆ มีความเสี่ยงอะไร", "What's the risk with a bill held for a long time?", "挂单时间过长有什么风险？"],
      [
        ["ราคาจะเพิ่มขึ้นอัตโนมัติ", "Prices rise automatically", "价格自动上涨"],
        ["บิลไม่ได้จองสต๊อก ของอาจถูกขายไปก่อน", "The held bill doesn't reserve stock — items may be sold to someone else", "挂单不预留库存，商品可能先被卖掉"],
        ["ลูกค้าจะเสียแต้มทั้งหมด", "The customer loses all points", "客户积分全部清零"],
        ["บิลจะถูกส่งเข้าบัญชีทันที", "The bill is posted to accounting immediately", "账单会立即入账"],
      ],
      1,
      ["บิลที่พักเก็บอยู่ในเครื่องนี้ และไม่ได้จองสต๊อก ถ้าพักนาน ของอาจถูกขายไปก่อน", "Held bills are stored on this device and don't reserve stock, so items may sell out meanwhile.", "挂单保存在本机且不预留库存，挂太久商品可能被卖掉。"],
    ),
    Q(
      ["ลูกค้าจ่ายเงินครบแล้ว แต่จะมารับของวันหลัง ควรทำอย่างไร", "The customer pays in full but will pick up later. What should you do?", "客户已全额付款但改天取货，应怎么做？"],
      [
        ["พักบิลไว้จนกว่าลูกค้ามา", "Hold the bill until they come", "挂单直到客户来"],
        ["ยังไม่รับเงิน ให้มาจ่ายวันรับของ", "Don't take payment yet", "先不收款，取货时再付"],
        ["ติ๊ก \"ลูกค้ามารับของภายหลัง\" ก่อนกดชำระเงิน", "Tick \"customer picks up later\" before paying", "付款前勾选「客户稍后取货」"],
        ["ขายตามปกติแล้วเก็บของไว้หลังร้านเฉย ๆ", "Sell normally and just keep the item in the back", "照常销售，把货放后面就行"],
      ],
      2,
      ["ติ๊ก \"ลูกค้ามารับของภายหลัง\" ก่อนชำระ บิลปิดตามปกติ ของจะไปอยู่เมนู \"รอรับของ\" จนกว่าลูกค้ามารับ", "Tick \"picks up later\" before paying; the bill closes normally and the item waits in \"Pending pickup\".", "付款前勾选「稍后取货」，账单正常关闭，商品进入「待取货」直到客户来取。"],
    ),
    Q(
      ["ปุ่มลัดใดถูกต้อง", "Which shortcut is correct?", "以下哪个快捷键正确？"],
      [
        ["F2 = พักบิล", "F2 = hold bill", "F2 = 挂单"],
        ["F4 = ชำระเงิน", "F4 = pay", "F4 = 结账"],
        ["Esc = ล้างตะกร้า", "Esc = clear cart", "Esc = 清空购物车"],
        ["F4 = พักบิล · F2 = ชำระเงิน · / = ค้นหา", "F4 = hold · F2 = pay · / = search", "F4 = 挂单 · F2 = 结账 · / = 搜索"],
      ],
      3,
      ["จำไว้: F4 = พักบิล · F2 = ชำระเงิน · / = ไปช่องค้นหา", "Remember: F4 = hold, F2 = pay, / = search.", "记住：F4 = 挂单 · F2 = 结账 · / = 搜索。"],
    ),
  ],

  "pos-returns": [
    Q(
      ["\"ยกเลิกบิล\" ต่างจาก \"คืน/เปลี่ยนสินค้า\" อย่างไร", "How does \"void bill\" differ from \"return/exchange\"?", "「作废账单」与「退换货」有何不同？"],
      [
        ["ยกเลิก = บิลนั้นไม่เกิดขึ้นเลย คืนทุกชิ้น · คืน/เปลี่ยน = ลูกค้านำบางชิ้นมาคืน เปลี่ยน หรือเคลม", "Void = the bill never happened, everything back · Return/exchange = some items returned, swapped or claimed", "作废 = 账单视为未发生、全部退回 · 退换 = 部分商品退回、换货或保修"],
        ["เหมือนกันทุกอย่าง", "They're the same", "完全相同"],
        ["ยกเลิกใช้กับบิลเก่า คืนใช้กับบิลวันนี้", "Void is for old bills, return for today's", "作废用于旧单，退货用于当天单"],
        ["ยกเลิกไม่ต้องมีบิลเดิม", "Void doesn't need the original bill", "作废不需要原账单"],
      ],
      0,
      ["ยกเลิก = ออกบิลผิด คืนทั้งบิล · คืน/เปลี่ยน = บางชิ้น เปลี่ยนรุ่น หรือเคลมประกัน และทั้งสองแบบต้องเริ่มจากบิลเดิมเสมอ", "Void = wrong bill, reverse it all; return/exchange = some items, swaps or warranty. Both always start from the original bill.", "作废 = 开错单整单撤销；退换 = 部分商品、换型号或保修。两者都必须从原账单开始。"],
    ),
    Q(
      ["กดยกเลิกบิล ต้องกรอกอะไรเสมอ", "When voiding a bill, what must you always enter?", "作废账单时必须填写什么？"],
      [
        ["เลขบัญชีลูกค้า", "The customer's bank account", "客户银行账号"],
        ["เหตุผลการยกเลิก", "The reason for the void", "作废原因"],
        ["PIN ของลูกค้า", "The customer's PIN", "客户 PIN"],
        ["รูปสินค้า", "A photo of the product", "商品照片"],
      ],
      1,
      ["เหตุผลเป็นช่องบังคับ ถ้าไม่มีสิทธิ์อนุมัติ จะกลายเป็นคำขอรอหัวหน้าอนุมัติ", "A reason is mandatory. Without approval rights it becomes a request awaiting a manager.", "原因为必填项；若无审批权限，会变成等待主管审批的申请。"],
    ),
    Q(
      ["ลูกค้าคืนสินค้าสภาพ \"กล่องเปิด/ชำรุด\" ของจะไปอยู่ที่ไหน", "A returned item is \"opened box/damaged\". Where does it go?", "客户退回的商品为「已拆封/残损」，会去哪里？"],
      [
        ["กลับเข้าสต๊อกขายทันที", "Straight back to sellable stock", "立即回到可售库存"],
        ["ถูกลบออกจากระบบ", "Deleted from the system", "从系统中删除"],
        ["แยกไปพักตรวจ ไม่เข้าสต๊อกขาย", "Set aside for inspection, not sellable stock", "单独存放待检，不进入可售库存"],
        ["ส่งให้ลูกค้าคนถัดไปเป็นของแถม", "Given away as a free gift", "作为赠品送给下一位客户"],
      ],
      2,
      ["เฉพาะสภาพ \"ขายต่อได้\" เท่านั้นที่กลับเข้าสต๊อกขาย กล่องเปิด/ชำรุด/ตัดทิ้งแยกไปพักตรวจ", "Only \"resellable\" goes back to sellable stock; opened/damaged/scrap is set aside for inspection.", "只有「可再售」才回到可售库存，拆封/残损/报废另行待检。"],
    ),
    Q(
      ["หลังอนุมัติคืนเงิน ระบบโอนเงินคืนให้ลูกค้าเองหรือไม่", "After a refund is approved, does the system send the money back to the customer?", "退款审批后，系统会自动把钱退给客户吗？"],
      [
        ["ใช่ โอนเข้าบัญชีลูกค้าทันที", "Yes, instantly to the customer's account", "会，立即转入客户账户"],
        ["ใช่ แต่รอ 7 วัน", "Yes, after 7 days", "会，但需等 7 天"],
        ["ใช่ ถ้าลูกค้าจ่ายด้วยบัตร", "Yes, if they paid by card", "会，只要是刷卡付款"],
        ["ไม่ — ต้องคืนเงินตามช่องทางที่ร้านกำหนด", "No — refund through the store's set process", "不会——需按门店规定的渠道退款"],
      ],
      3,
      ["ระบบคิดยอดคืนจากบิลจริงให้ แต่ไม่ได้โอนเงินคืนเอง ต้องคืนเงินตามช่องทางที่ร้านกำหนด", "The system computes the refund from the real bill but doesn't pay it out; refund via the store's process.", "系统按实际账单计算退款金额，但不会自动退款，需按门店规定渠道退还。"],
    ),
    Q(
      ["เปลี่ยนสินค้าแล้วรุ่นใหม่แพงกว่า ต้องเก็บเงินเพิ่มที่ไหน", "After an exchange the new model costs more. Where do you collect the difference?", "换货后新型号更贵，差价在哪里收？"],
      [
        ["ที่หน้าขาย เป็นบิลใหม่", "At the till, as a new bill", "在收银页开新单收取"],
        ["เก็บเงินสดใส่ลิ้นชักโดยไม่ต้องบันทึก", "Put cash in the drawer without recording", "收现金放抽屉，不必记录"],
        ["แก้ยอดในบิลเดิม", "Edit the total on the original bill", "修改原账单金额"],
        ["ไม่ต้องเก็บ", "Don't collect it", "不用收"],
      ],
      0,
      ["ระบบคำนวณว่าต้อง \"เก็บเพิ่ม\" หรือ \"ทอนคืน\" ถ้าต้องเก็บเพิ่ม ให้ไปเก็บที่หน้าขายเป็นบิลใหม่", "The system shows whether to collect more or give change; extra payment is collected at the till as a new bill.", "系统会算出需「补收」或「找退」，需补收时到收银页开新单收取。"],
    ),
  ],

  "pos-shift": [
    Q(
      ["ทำไมต้องเปิดกะก่อนขาย", "Why must you open a shift before selling?", "为什么销售前必须开班？"],
      [
        ["เพื่อเปิดเครื่องพิมพ์", "To turn on the printer", "为了打开打印机"],
        ["ทุกบิลผูกกับกะ ตอนปิดกะระบบจึงสรุปยอดและส่วนต่างเงินให้", "Every bill is tied to the shift, so closing it summarises sales and cash variance", "每张账单都绑定班次，交班时系统才能汇总销售和现金差额"],
        ["เพื่อให้ลูกค้าได้แต้ม", "So customers get points", "为了让客户获得积分"],
        ["เพื่อดาวน์โหลดราคาใหม่", "To download new prices", "为了下载新价格"],
      ],
      1,
      ["ต้องเปิดกะก่อนจึงขายได้ ทุกบิลระหว่างกะผูกกับกะนั้น ตอนปิดกะระบบสรุปยอดและส่วนต่างเงิน", "You must open a shift to sell; bills in the shift are tied to it, and closing it summarises sales and variance.", "必须开班才能销售，班内账单都归属该班次，交班时汇总销售与差额。"],
    ),
    Q(
      ["ตอนปิดกะ ช่อง \"เงินสดที่นับได้\" ควรกรอกอย่างไร", "When closing a shift, how should you fill in \"cash counted\"?", "交班时「实点现金」应如何填写？"],
      [
        ["กรอกตามตัวเลข \"เงินสดที่ควรมี\"", "Copy the \"expected cash\" figure", "照抄「应有现金」"],
        ["เว้นว่างไว้", "Leave it blank", "留空"],
        ["นับเงินในลิ้นชักจริง แล้วกรอกตามที่นับได้", "Count the drawer for real and enter what you counted", "实际清点抽屉并填写清点结果"],
        ["กรอก 0 ทุกครั้ง", "Always enter 0", "每次填 0"],
      ],
      2,
      ["นับจริงทุกครั้ง อย่ากรอกตามตัวเลขที่ควรมี ส่วนต่างช่วยให้หาจุดผิดพลาดได้เร็ว", "Always count for real — never copy the expected figure. The variance helps find mistakes fast.", "每次都要实际清点，不要照抄应有金额，差额能帮助快速发现问题。"],
    ),
    Q(
      ["ส่วนต่างเงินตอนปิดกะขึ้นเป็นสีแดง หมายความว่าอะไร", "The cash variance shows red at shift close. What does it mean?", "交班时现金差额显示为红色，表示什么？"],
      [
        ["เงินขาด", "Cash is short", "现金短缺"],
        ["เงินเกิน", "Cash is over", "现金多出"],
        ["เงินตรงพอดี", "Cash matches exactly", "现金完全相符"],
        ["ระบบออฟไลน์", "The system is offline", "系统离线"],
      ],
      0,
      ["ระบบเทียบกับเงินสดที่ควรมี (เงินตั้งต้น + เงินสดจากการขาย): สีแดง = ขาด · สีเขียว = ตรง/เกิน", "It compares with expected cash (float + cash sales): red = short, green = exact/over.", "系统与应有现金（备用金 + 现金销售）比较：红色 = 短缺，绿色 = 相符/多出。"],
    ),
    Q(
      ["ตอนเปิดกะ ทำไมต้องเลือกพนักงานที่เข้ากะพร้อมกัน", "When opening a shift, why select the staff working with you?", "开班时为什么要选择同班员工？"],
      [
        ["เพื่อให้ทุกคนได้ค่าคอมเท่ากัน", "So everyone gets equal commission", "让大家提成相同"],
        ["เพื่อเปิดลิ้นชักเงิน", "To open the cash drawer", "为了打开钱箱"],
        ["ไม่จำเป็น เลือกหรือไม่เลือกก็ได้ผลเหมือนกัน", "It's not necessary, makes no difference", "没必要，选不选都一样"],
        ["ระบบจะเก็บยอดขายแยกรายคนให้อัตโนมัติ", "So the system tracks sales per person automatically", "系统会自动按人统计销售额"],
      ],
      3,
      ["เลือกพนักงานที่เข้ากะพร้อมกัน ระบบจะเก็บยอดขายแยกรายคนให้อัตโนมัติ", "Selecting co-workers lets the system track sales per person automatically.", "选择同班员工后，系统会自动按人统计销售额。"],
    ),
  ],

  "pos-count": [
    Q(
      ["ระหว่างนับสต๊อกสินค้ามี SN แนะนำให้ตั้งค่าแบบใด", "For items with SNs, which count mode is recommended?", "盘点有 SN 的商品，建议选择哪种模式？"],
      [
        ["ขายต่อได้ (Cut-off)", "Keep selling (Cut-off)", "继续销售（Cut-off）"],
        ["ล็อกสต๊อก (Freeze) ห้ามขาย/รับ/โอน", "Freeze — no sales, receipts or transfers", "冻结库存（Freeze）——禁止销售/收货/调拨"],
        ["ไม่ต้องเปิดรอบ นับในกระดาษพอ", "No round, paper is enough", "不用开盘点轮次，纸上记录即可"],
        ["นับเฉพาะของที่ขายดี", "Only count best sellers", "只盘点畅销品"],
      ],
      1,
      ["Freeze ล็อกไม่ให้ของเคลื่อนไหวระหว่างนับ แม่นที่สุด จึงแนะนำสำหรับสินค้ามี SN", "Freeze stops stock movements during the count — the most accurate, recommended for SN items.", "冻结模式在盘点期间禁止库存变动，最准确，推荐用于 SN 商品。"],
    ),
    Q(
      ["สินค้าไม่มี SN และไม่มีของจริงอยู่เลย ควรกรอกอย่างไร", "A non-SN item has none on hand. What do you enter?", "无 SN 商品实际一件都没有，应怎么填？"],
      [
        ["เว้นช่องว่างไว้", "Leave the field blank", "留空"],
        ["กรอกตามยอดในระบบ", "Enter the system quantity", "填系统数量"],
        ["กรอก 0", "Enter 0", "填 0"],
        ["ลบสินค้าออกจากรอบนับ", "Remove the item from the count", "把商品从盘点中删除"],
      ],
      2,
      ["ช่องว่าง = ยังไม่นับ (ไม่ใช่ 0) ถ้าไม่มีของจริง ๆ ต้องกรอก 0", "Blank means \"not counted yet\", not zero. If there's truly none, enter 0.", "留空表示「尚未盘点」而非 0，确实没有就填 0。"],
    ),
    Q(
      ["ผลนับขึ้น \"ขายแล้วแต่ยังอยู่\" ควรทำอะไร", "A count result says \"sold but still here\". What should you do?", "盘点结果显示「已售但仍在店」，应怎么做？"],
      [
        ["ตรวจบิลที่อ้างทันที เพราะอาจส่งเครื่องผิดชิ้นให้ลูกค้า", "Check the referenced bill now — the wrong unit may have been given to a customer", "立即核查相关账单，可能交错了机器给客户"],
        ["นำไปขายต่อได้เลย", "Just sell it again", "直接再卖"],
        ["ไม่ต้องสนใจ", "Ignore it", "不用理会"],
        ["ลบ SN นั้นทิ้ง", "Delete that SN", "删除该 SN"],
      ],
      0,
      ["\"ขายแล้วแต่ยังอยู่\" อาจแปลว่าส่งเครื่องผิดชิ้นให้ลูกค้า ต้องตรวจบิลที่อ้างทันที", "\"Sold but still here\" may mean the wrong unit went to a customer — check the bill immediately.", "「已售但仍在店」可能表示交给客户的机器错了，需立即核查账单。"],
    ),
    Q(
      ["ใครอนุมัติผลนับเพื่อปรับสต๊อกได้", "Who can approve the count result to adjust stock?", "谁可以审批盘点结果来调整库存？"],
      [
        ["คนที่นับเอง", "The person who counted", "盘点人自己"],
        ["ลูกค้า", "The customer", "客户"],
        ["ใครก็ได้ในร้าน", "Anyone in the store", "店里任何人"],
        ["ผู้มีสิทธิ์อนุมัติ (ผู้นับอนุมัติเองไม่ได้)", "Someone with approval rights — not the counter", "有审批权限的人（盘点人不能自批）"],
      ],
      3,
      ["ผลต่างจะปรับเข้าสต๊อกหลังผู้มีสิทธิ์อนุมัติเท่านั้น ผู้นับอนุมัติเองไม่ได้", "Differences are applied only after approval by an authorised person; the counter can't self-approve.", "差异只有在有权限者审批后才调整库存，盘点人不能自批。"],
    ),
  ],

  "pos-transfer-receive": [
    Q(
      ["ตอนสแกนรับของโอน ควรสแกนอย่างไร", "When scanning in a transfer, how should you scan?", "扫描接收调拨货品时，应如何扫描？"],
      [
        ["สแกนตามรายการในใบโอน", "Scan according to the transfer document", "按调拨单列表扫描"],
        ["สแกนตามของจริงที่ได้รับเสมอ", "Always scan the goods you actually received", "始终按实际收到的货扫描"],
        ["สแกนแค่ชิ้นแรกก็พอ", "Scanning the first item is enough", "扫第一件即可"],
        ["ไม่ต้องสแกน กดรับได้เลย", "No need to scan, just receive", "不用扫，直接接收"],
      ],
      1,
      ["สแกนตามของจริงเสมอ อย่าสแกนตามใบ ของขาด/เกินจะถูกเปิดเป็นเคสให้ติดตาม", "Always scan what physically arrived, not the paperwork; shortages/extras become cases to follow up.", "始终按实物扫描，不要照单扫描，短缺/多出会建立跟进案例。"],
    ),
    Q(
      ["ถ้าไม่กดรับของโอนในระบบ จะเกิดอะไรขึ้น", "What happens if you don't receive the transfer in the system?", "如果不在系统中确认接收调拨，会怎样？"],
      [
        ["สต๊อกของสาขาไม่เพิ่ม และระบบไม่รู้ว่า SN ไหนมาถึง", "Branch stock doesn't increase and the system doesn't know which SNs arrived", "门店库存不会增加，系统也不知道哪些 SN 已到"],
        ["ระบบรับให้อัตโนมัติหลัง 1 ชั่วโมง", "It auto-receives after 1 hour", "1 小时后系统自动接收"],
        ["ไม่มีผลอะไร ขายได้ตามปกติ", "No effect, sell as usual", "没影响，照常销售"],
        ["ของจะถูกส่งกลับต้นทาง", "The goods are sent back", "货物会被退回"],
      ],
      0,
      ["ต้องกดรับในระบบ สต๊อกของสาขาจึงเพิ่ม และระบบรู้ว่า SN ไหนมาถึงจริง", "You must receive it so branch stock increases and the system knows which SNs really arrived.", "必须在系统确认接收，门店库存才会增加，系统也才知道哪些 SN 实际到达。"],
    ),
    Q(
      ["สินค้าไม่มี SN ในใบโอน รับเข้าอย่างไร", "How do you receive non-SN items on a transfer?", "调拨单中无 SN 的商品如何接收？"],
      [
        ["สแกนบาร์โค้ดกล่องซ้ำหลายครั้ง", "Scan the box barcode repeatedly", "反复扫描外箱条码"],
        ["ไม่ต้องรับ", "Don't receive them", "不用接收"],
        ["กรอกจำนวนที่รับจริง", "Enter the quantity actually received", "填写实际收到的数量"],
        ["ใส่ตามจำนวนในใบเสมอ", "Always enter the document quantity", "一律按单据数量"],
      ],
      2,
      ["สินค้ามี SN สแกนทีละ SN ส่วนสินค้าไม่มี SN ให้กรอกจำนวนที่รับจริง", "SN items are scanned one by one; non-SN items get the actual received quantity.", "有 SN 的逐个扫描；无 SN 的填写实际收到数量。"],
    ),
    Q(
      ["ต้องการขอของจากสาขาอื่น ทำที่ไหน", "You want to request goods from another branch. Where do you do it?", "想向其他门店要货，在哪里操作？"],
      [
        ["โทรหาสาขานั้นอย่างเดียว", "Just phone that branch", "只打电话给那家门店"],
        ["หน้ารับสินค้าเข้าสต๊อก (จากผู้ขาย)", "The goods receipt (from supplier) page", "供应商收货页"],
        ["หน้าขาย", "The selling screen", "收银页"],
        ["ฟอร์มขอโอนที่หลังบ้าน (หมวด \"โอนย้ายสินค้า\")", "The transfer request form in the back office (Transfers)", "后台的调拨申请表（「调拨」类）"],
      ],
      3,
      ["การขอของจากสาขาอื่นใช้ฟอร์มขอโอนที่หลังบ้าน ระบบจะหาสาขาที่มีของให้", "Requests to other branches use the back-office transfer request form, which finds branches with stock.", "向其他门店要货使用后台的调拨申请表，系统会找到有货门店。"],
    ),
  ],

  "pos-goods-receipt": [
    Q(
      ["หน้า \"รับสินค้าเข้าสต๊อก (จากผู้ขาย)\" ใช้เมื่อไร", "When do you use \"Goods receipt (from supplier)\"?", "何时使用「供应商收货入库」？"],
      [
        ["เมื่อรับของโอนจากสาขาอื่น", "When receiving a transfer from another branch", "接收其他门店调拨时"],
        ["เมื่อผู้จัดจำหน่ายส่งของถึงสาขาโดยตรง", "When a supplier delivers straight to the branch", "供应商直接送货到门店时"],
        ["เมื่อลูกค้าคืนสินค้า", "When a customer returns an item", "客户退货时"],
        ["เมื่อนับสต๊อกเจอของเกิน", "When a count finds extra stock", "盘点发现多货时"],
      ],
      1,
      ["ใช้เมื่อผู้จัดจำหน่ายส่งของถึงสาขาโดยตรง ไม่ใช่โอนจากสาขา/คลัง สต๊อกเพิ่มและบันทึกลงสมุดสต๊อก", "Use it when a supplier delivers directly — not for transfers. Stock increases and is logged in the stock ledger.", "用于供应商直接送货（非门店/仓库调拨），库存增加并记入库存台账。"],
    ),
    Q(
      ["สาขาที่ผูกคลังกลาง OneWarehouse รับของจากผู้ขายอย่างไร", "How does a branch linked to OneWarehouse receive supplier goods?", "绑定 OneWarehouse 中央仓的门店如何接收供应商货品？"],
      [
        ["รับผ่านคลังกลาง (หน้านี้รับไม่ได้)", "Through the central warehouse — this page can't be used", "通过中央仓接收（本页不可用）"],
        ["รับในหน้านี้ได้ตามปกติ", "On this page as usual", "照常在本页接收"],
        ["สร้างบิลขายติดลบ", "Create a negative sale", "开负数销售单"],
        ["ใช้หน้านับสต๊อกแทน", "Use the stock count page", "改用盘点页"],
      ],
      0,
      ["สาขาที่ผูกคลังกลาง OneWarehouse รับเข้าในหน้านี้ไม่ได้ ต้องรับผ่านคลังกลาง", "OneWarehouse-linked branches can't receive here; receive through the central warehouse.", "绑定 OneWarehouse 的门店不能在本页收货，需通过中央仓。"],
    ),
    Q(
      ["ทำไมควรกรอกชื่อผู้จัดจำหน่ายและเลข PO", "Why fill in the supplier name and PO number?", "为什么要填写供应商名称和 PO 号？"],
      [
        ["เพื่อให้ลูกค้าเห็นบนใบเสร็จ", "So customers see it on receipts", "让客户在小票上看到"],
        ["เพื่อคิดค่าคอมพนักงาน", "To calculate staff commission", "用于计算员工提成"],
        ["ช่วยตรวจย้อนกับใบส่งของได้", "So you can trace back to the delivery note", "便于与送货单核对追溯"],
        ["ไม่จำเป็นเลย", "It isn't needed at all", "完全没必要"],
      ],
      2,
      ["ข้อมูลใบรับ (ผู้จัดจำหน่าย เลข PO หมายเหตุ) ช่วยให้ตรวจย้อนกับใบส่งของได้", "Supplier, PO and notes let you trace the receipt back to the delivery note.", "收货单信息（供应商、PO、备注）便于与送货单核对。"],
    ),
    Q(
      ["กดรับเข้าสต๊อกไปแล้ว แต่จำนวนผิด ควรทำอย่างไร", "You've received stock but the quantity was wrong. What do you do?", "已入库但数量填错，应怎么做？"],
      [
        ["รับซ้ำอีกใบให้ยอดถูก", "Receive another document to fix the total", "再收一张单凑对数量"],
        ["ขายของออกไปให้ยอดตรง", "Sell items to make it match", "把货卖掉来对上数量"],
        ["ปล่อยไว้ ไว้นับสต๊อกรอบหน้า", "Leave it for the next count", "留到下次盘点"],
        ["แจ้งหัวหน้าทำรายการปรับสต๊อก", "Ask a manager to make a stock adjustment", "通知主管做库存调整"],
      ],
      3,
      ["ถ้ารับผิด ให้แจ้งหัวหน้าทำรายการปรับสต๊อก ทุกการเปลี่ยนยอดจะถูกบันทึกตรวจย้อนได้", "If received wrongly, ask a manager to post a stock adjustment — every change is traceable.", "收错时请主管做库存调整，所有变动都可追溯。"],
    ),
  ],

  // ───────────────────────── ลูกค้า ─────────────────────────
  "cust-history": [
    Q(
      ["ลูกค้ามาเคลมสินค้า อยากรู้ว่าเคยซื้ออะไรจากสาขาไหน ดูตรงไหน", "A customer comes to claim warranty. Where do you see what they bought and where?", "客户来保修，想知道他在哪家店买过什么，看哪里？"],
      [
        ["ประวัติการซื้อในโปรไฟล์ลูกค้า (รวมทุกสาขา)", "Purchase history in the customer profile (all branches)", "客户档案中的购买记录（含所有门店）"],
        ["หน้าเปิด-ปิดกะ", "The shift page", "开班/交班页"],
        ["หน้านับสต๊อก", "The stock count page", "盘点页"],
        ["ถามลูกค้าอย่างเดียว", "Just ask the customer", "只能问客户"],
      ],
      0,
      ["ประวัติการซื้อรวมทุกบิลของลูกค้าจากทุกสาขา พร้อมรายการ ยอด และสถานะ ใช้ตอนเคลมหรือถามประกัน", "Purchase history lists every bill from all branches with items, totals and status — for claims and warranty.", "购买记录汇总客户在所有门店的账单、商品、金额和状态，用于保修查询。"],
    ),
    Q(
      ["ลูกค้าถามว่า \"แต้มหายไปไหน\" ดูที่ใด", "A customer asks \"where did my points go?\". Where do you look?", "客户问「我的积分去哪了」，查看哪里？"],
      [
        ["กลุ่มลูกค้า VIP", "The VIP segment", "VIP 客户分组"],
        ["ประวัติแต้ม & เครดิต", "Points & credit history", "积分与余额记录"],
        ["แท็บภาพรวม", "The overview tab", "概览标签"],
        ["งานติดตาม", "Follow-up tasks", "跟进任务"],
      ],
      1,
      ["ประวัติแต้ม & เครดิตบอกทุกการได้ ใช้ หมดอายุ และปรับมือ ตรวจย้อนได้ว่ามาจากบิลไหน", "Points & credit history shows every earn, use, expiry and manual adjustment, traceable to bills.", "积分与余额记录显示所有获得、使用、过期和手动调整，并可追溯到账单。"],
    ),
    Q(
      ["ลูกค้ามีแต้มแบรนด์ A จะใช้แต้มนั้นซื้อสินค้าแบรนด์ B ได้ไหม", "A customer has brand A points. Can they use them on brand B?", "客户有 A 品牌积分，能用来买 B 品牌商品吗？"],
      [
        ["ได้ทุกแบรนด์", "Yes, any brand", "任何品牌都可以"],
        ["ได้ ถ้าสาขาเดียวกัน", "Yes, at the same branch", "同一门店就可以"],
        ["ไม่ได้ แต้มแยกตามแบรนด์ ใช้ได้เฉพาะแบรนด์นั้น", "No, points are per brand and only usable with that brand", "不可以，积分按品牌区分，只能用于该品牌"],
        ["ได้ ถ้าหัวหน้าอนุมัติ", "Yes, with manager approval", "主管审批即可"],
      ],
      2,
      ["กระเป๋าสิทธิ์แยกแบรนด์ แต้มและเครดิตของแบรนด์ไหนใช้ได้เฉพาะกับแบรนด์นั้น", "Wallets are per brand: points and credit only work with the brand they belong to.", "权益钱包按品牌区分，积分和余额只能用于所属品牌。"],
    ),
    Q(
      ["ข้อใดถูกต้องเรื่องการใช้ข้อมูลลูกค้า (PDPA)", "Which is correct about using customer data (PDPA)?", "关于使用客户数据（PDPA），哪项正确？"],
      [
        ["ส่งรายชื่อให้บริษัทพาร์ทเนอร์ได้", "You may send the list to partner companies", "可以把名单发给合作公司"],
        ["โทรหาลูกค้าทุกคนได้ตามสะดวก", "You may call any customer anytime", "可以随时给所有客户打电话"],
        ["ดาวน์โหลดไปเก็บในมือถือส่วนตัวได้", "You may keep a copy on your personal phone", "可以下载存到个人手机"],
        ["ติดต่อเฉพาะลูกค้าที่ยินยอมรับข่าวสาร และห้ามส่งรายชื่อออกนอกบริษัท", "Contact only customers who consented, and never send the list outside the company", "只联系同意接收信息的客户，禁止把名单发到公司外"],
      ],
      3,
      ["ข้อมูลลูกค้าเป็นข้อมูลส่วนบุคคล ติดต่อเฉพาะคนที่ยินยอมรับข่าวสาร และห้ามส่งรายชื่อออกนอกบริษัท", "Customer data is personal data: contact only those who consented and never share the list outside the company.", "客户数据属于个人信息：只联系已同意者，禁止将名单外传。"],
    ),
  ],

  "cust-manage": [
    Q(
      ["เจอลูกค้าคนเดียวกันถูกสร้างไว้ 2 รายการ (เบอร์ซ้ำ) ควรทำอย่างไร", "The same customer exists twice (same phone). What should you do?", "同一客户被建了两条记录（电话重复），该怎么办？"],
      [
        ["ใช้ \"ตรวจลูกค้าซ้ำ\" แล้วรวมเป็นรายเดียว", "Use \"check duplicates\" and merge them into one", "使用「检查重复客户」合并为一条"],
        ["ลบรายการหนึ่งทิ้ง", "Delete one of them", "删除其中一条"],
        ["ปล่อยไว้ทั้งสองรายการ", "Leave both", "两条都保留"],
        ["เปลี่ยนเบอร์ของรายการหนึ่ง", "Change the phone on one", "修改其中一条的电话"],
      ],
      0,
      ["รวมรายชื่อซ้ำ ประวัติซื้อและแต้มจะรวมกัน ทำให้แต้มถูกคนและวิเคราะห์ได้แม่น", "Merging combines purchase history and points, so points are correct and analysis is accurate.", "合并后购买记录和积分会合在一起，积分准确、分析也更精准。"],
    ),
    Q(
      ["จะหักแต้มลูกค้า 10 แต้ม ทำอย่างไร", "How do you deduct 10 points from a customer?", "如何扣除客户 10 积分？"],
      [
        ["ลบลูกค้าแล้วสร้างใหม่", "Delete and recreate the customer", "删除客户后重建"],
        ["กด \"+ เติม/ปรับ\" ใส่จำนวน -10 พร้อมหมายเหตุ", "Press \"+ Top up/adjust\", enter -10 with a note", "点「+ 充值/调整」，输入 -10 并填写备注"],
        ["แก้ยอดในบิลเก่า", "Edit an old bill", "修改旧账单"],
        ["รอให้แต้มหมดอายุเอง", "Wait for points to expire", "等积分自然过期"],
      ],
      1,
      ["ใส่ตัวเลขติดลบเพื่อหักได้ และใส่หมายเหตุทุกครั้งว่าทำไมปรับ รายการขึ้นในประวัติแต้มตรวจย้อนได้", "Enter a negative number to deduct and always add a reason; it appears in the points history.", "输入负数即可扣除，务必填写调整原因，记录会出现在积分历史中。"],
    ),
    Q(
      ["ก่อนกด \"ตัดแต้มหมดอายุ\" ต้องระวังอะไร", "What must you watch out for before running \"expire points\"?", "执行「清除过期积分」前要注意什么？"],
      [
        ["ต้องทำทีละลูกค้า", "It must be done one customer at a time", "必须逐个客户操作"],
        ["ต้องปิดกะก่อน", "You must close the shift first", "必须先交班"],
        ["ทำแล้วย้อนกลับไม่ได้ — ตรวจกฎอายุแต้มก่อน", "It can't be undone — check the expiry rules first", "执行后无法撤销——先检查积分有效期规则"],
        ["ลูกค้าจะได้แต้มคืนอัตโนมัติ", "Customers get the points back automatically", "客户会自动退回积分"],
      ],
      2,
      ["ตัดแต้มหมดอายุทำกับลูกค้าทุกคนในครั้งเดียว และย้อนกลับไม่ได้ ตรวจกฎอายุแต้มที่หน้า \"แต้มสะสม\" ก่อน", "It runs for all customers at once and can't be undone — check the expiry rule on the Loyalty page first.", "该操作一次处理所有客户且不可撤销，请先在「积分」页确认有效期规则。"],
    ),
    Q(
      ["แก้วันเกิดลูกค้าวันนี้ แต้มวันเกิดจะเริ่มใช้ได้เมื่อไร", "You edit a customer's birthday today. When do birthday points start to apply?", "今天修改客户生日，生日积分何时开始生效？"],
      [
        ["ทันที", "Immediately", "立即"],
        ["ปีหน้า", "Next year", "明年"],
        ["ไม่มีวันได้", "Never", "永远不会"],
        ["หลัง 30 วัน (กันการแก้เพื่อรับแต้ม)", "After 30 days (to prevent gaming)", "30 天后（防止为领积分而改生日）"],
      ],
      3,
      ["แต้มวันเกิดเริ่มนับหลัง 30 วันจากการแก้ เพื่อกันการแก้วันเกิดเพื่อรับแต้ม", "Birthday points start 30 days after an edit, to stop people changing the date to get points.", "修改后 30 天才计生日积分，防止为领积分而改生日。"],
    ),
  ],

  "cust-loyalty-rules": [
    Q(
      ["กฎแต้มสะสมคิดเป็นลำดับชั้นอย่างไร", "In what layers are loyalty points calculated?", "积分规则按什么层级计算？"],
      [
        ["อัตราหลัก → ตัวคูณตามระดับสมาชิก → กฎพิเศษ", "Base rate → tier multiplier → special rules", "基础比例 → 会员等级倍数 → 特别规则"],
        ["พนักงานคิดเองทุกบิล", "Staff calculate each bill manually", "店员每单手动计算"],
        ["คิดตามจำนวนชิ้นเท่านั้น", "Only by number of items", "只按件数计算"],
        ["กฎพิเศษ → อัตราหลัก", "Special rules → base rate", "特别规则 → 基础比例"],
      ],
      0,
      ["กฎมี 3 ชั้น: อัตราหลัก → ตัวคูณตามระดับสมาชิก → กฎพิเศษ (วันเกิด สุดสัปดาห์ Happy hour) ระบบคิดให้เองทุกบิล", "Three layers: base rate → tier multiplier → special rules (birthday, weekend, happy hour). Applied automatically.", "三层：基础比例 → 会员倍数 → 特别规则（生日、周末、Happy hour），系统自动计算。"],
    ),
    Q(
      ["มีกฎคูณแต้มหลายกฎตรงกับบิลพร้อมกัน ระบบใช้อย่างไร", "Several multiplier rules match a bill at once. What does the system do?", "多条倍数规则同时匹配一张账单，系统如何处理？"],
      [
        ["คูณทุกกฎต่อกัน", "Multiplies all of them together", "全部连乘"],
        ["ใช้ตัวคูณสูงสุด", "Uses the highest multiplier", "取最高倍数"],
        ["ใช้กฎที่สร้างล่าสุด", "Uses the newest rule", "使用最新建立的规则"],
        ["ไม่ใช้กฎใดเลย", "Uses none", "全部不使用"],
      ],
      1,
      ["กฎแบบคูณแต้ม ถ้าตรงหลายกฎพร้อมกัน ระบบใช้ตัวคูณสูงสุด", "For multiplier rules, when several match the system uses the highest multiplier.", "倍数类规则同时匹配多条时，系统取最高倍数。"],
    ),
    Q(
      ["ตั้งกฎ \"วันเกิดรับ 200 แต้ม\" แล้ว แต่บิลหนึ่งไม่ได้แต้ม สาเหตุที่น่าจะเป็นคือ", "You set \"birthday +200 points\" but a bill got none. Most likely cause?", "已设「生日送 200 积分」，但某张账单没拿到，最可能的原因是？"],
      [
        ["ยอดบิลสูงเกินไป", "The bill total was too high", "账单金额太高"],
        ["จ่ายด้วยบัตรเครดิต", "Paid by credit card", "使用信用卡付款"],
        ["ไม่ได้เลือกลูกค้าในบิล", "No customer was selected on the bill", "账单未选择客户"],
        ["ขายช่วงเช้า", "It was sold in the morning", "早上销售"],
      ],
      2,
      ["กฎที่มีเงื่อนไขลูกค้า (วันเกิด ลูกค้าใหม่) ต้องเลือกลูกค้าในบิลจึงจะได้แต้ม", "Rules with customer conditions (birthday, new customer) only apply when a customer is selected on the bill.", "带客户条件的规则（生日、新客）需在账单中选择客户才会生效。"],
    ),
    Q(
      ["ก่อนประกาศกฎใหม่ให้ลูกค้ารู้ ควรตรวจอย่างไร", "Before announcing a new rule to customers, how should you check it?", "向客户公布新规则前，应如何检查？"],
      [
        ["ขายบิลจริงทดสอบ แล้วยกเลิก", "Make a real sale and void it", "开真实账单测试再作废"],
        ["รอดูรายงานสิ้นเดือน", "Wait for the month-end report", "等月底报表"],
        ["ถามพนักงานหน้าร้าน", "Ask store staff", "问门店员工"],
        ["ใช้ \"ลองคำนวณแต้ม\" ใส่สาขา ยอด ช่องทาง วันเวลา", "Use \"try point calculation\" with branch, amount, channel and time", "使用「试算积分」输入门店、金额、渠道和时间"],
      ],
      3,
      ["\"ลองคำนวณแต้ม\" บอกว่าบิลแบบนั้นได้กี่แต้มและจากกฎไหน ใช้ตรวจกฎก่อนประกาศ โดยไม่ต้องขายจริง", "\"Try calculation\" shows how many points such a bill earns and from which rules — check without real sales.", "「试算积分」显示此类账单可得多少积分及来自哪些规则，无需真实销售即可检查。"],
    ),
  ],

  // ───────────────────────── ยอดขาย & รายงาน ─────────────────────────
  "sales-read": [
    Q(
      ["ตั้งตัวกรองในหน้ายอดขายแล้วสลับไปแท็บอื่น ตัวกรองเป็นอย่างไร", "You set filters on the Sales page, then switch tabs. What happens to the filters?", "在销售页设置筛选后切换标签，筛选会怎样？"],
      [
        ["ใช้กับทุกแท็บเหมือนเดิม", "They still apply to every tab", "仍适用于所有标签"],
        ["ถูกล้างทิ้ง", "They're cleared", "被清除"],
        ["ใช้เฉพาะแท็บแรก", "Only apply to the first tab", "只用于第一个标签"],
        ["ต้องตั้งใหม่ทุกแท็บ", "Must be set again on each tab", "每个标签都要重设"],
      ],
      0,
      ["แต่ละแท็บดูยอดชุดเดียวกันคนละมุม ตัวกรองที่ตั้งไว้ใช้กับทุกแท็บ", "Each tab shows the same data from a different angle; filters apply to all tabs.", "各标签从不同角度看同一组数据，筛选适用于所有标签。"],
    ),
    Q(
      ["อยากดูยอดรายชั่วโมงหรือกำไร ควรเลือกแหล่งข้อมูลใด", "You want hourly sales or profit. Which data source should you pick?", "想看分时销售或利润，应选择哪个数据源？"],
      [
        ["Lark (ระบบเดิม)", "Lark (legacy)", "Lark（旧系统）"],
        ["POS (ระบบนี้)", "POS (this system)", "POS（本系统）"],
        ["รวม POS + Lark เท่านั้น", "Only POS + Lark combined", "只能 POS + Lark 合并"],
        ["แหล่งใดก็ได้ผลเหมือนกัน", "Any source gives the same result", "哪个来源都一样"],
      ],
      1,
      ["ยอด Lark ไม่มีเวลาขายและต้นทุน ถ้าต้องดูรายชั่วโมงหรือกำไร ให้เลือก POS", "Lark data has no sale time or cost, so for hourly or profit analysis choose POS.", "Lark 数据没有销售时间和成本，看分时或利润请选 POS。"],
    ),
    Q(
      ["แค่อยากเช็กยอดวันนี้เร็ว ๆ ควรเลือกช่วงวันที่ใด", "You just want to check today's sales quickly. Which date range?", "只想快速查看今天的销售，应选哪个日期范围？"],
      [
        ["ทั้งหมด", "All time", "全部"],
        ["ปีนี้ (YTD)", "Year to date", "今年（YTD）"],
        ["วันนี้", "Today", "今天"],
        ["30 วัน", "30 days", "30 天"],
      ],
      2,
      ["ช่วงยาวมากจะโหลดช้า ถ้าแค่อยากเช็กวันนี้ เลือก \"วันนี้\" จะเร็วที่สุด", "Long ranges load slowly; for today's check, \"Today\" is fastest.", "范围越长加载越慢，只看今天选「今天」最快。"],
    ),
    Q(
      ["ดูแลแค่ 2 สาขา อยากให้ทุกหน้ารายงานกรองเฉพาะ 2 สาขานี้ ทำอย่างไร", "You manage only 2 branches and want every report filtered to them. How?", "只管理 2 家门店，想让所有报表都只显示这两家，怎么做？"],
      [
        ["ตั้งตัวกรองใหม่ทุกหน้า", "Set filters again on each page", "每页重新设置筛选"],
        ["ขอให้ผู้ดูแลลบสาขาอื่น", "Ask an admin to delete the other branches", "请管理员删除其他门店"],
        ["ดาวน์โหลด Excel แล้วกรองเอง", "Download Excel and filter yourself", "下载 Excel 自己筛选"],
        ["เลือกที่แถบแบรนด์/สาขาด้านบนครั้งเดียว", "Pick them once in the top brand/branch bar", "在顶部品牌/门店栏选择一次即可"],
      ],
      3,
      ["เลือกแบรนด์/สาขาที่แถบด้านบนครั้งเดียว ทุกหน้ารายงานจะกรองตามให้", "Pick brands/branches once in the top bar and every report page follows.", "在顶部栏选一次品牌/门店，所有报表页都会随之筛选。"],
    ),
  ],

  "sales-drill-tabs": [
    Q(
      ["ในแท็บรายสาขา กดแถวสาขาหนึ่งจะเกิดอะไรขึ้น", "In the Branch tab, what happens when you click a branch row?", "在门店标签中点击某门店行会怎样？"],
      [
        ["เจาะดูภาพรวมของสาขานั้นทันที", "It drills into that branch's overview", "立即钻取查看该门店概况"],
        ["ลบสาขานั้น", "Deletes the branch", "删除该门店"],
        ["เปิดหน้าขายของสาขานั้น", "Opens that branch's till", "打开该门店收银页"],
        ["ส่งอีเมลหาสาขา", "Emails the branch", "给门店发邮件"],
      ],
      0,
      ["กดแถวไหน = เจาะดูภาพรวมของสาขานั้นทันที", "Clicking a row drills into that branch's overview.", "点击任意行即钻取该门店概况。"],
    ),
    Q(
      ["สาขาหนึ่งมีบิลยกเลิกเยอะผิดปกติ (ตัวเลขสีแดง) ควรทำอย่างไร", "One branch has unusually many voided bills (red). What should you do?", "某门店作废单异常多（红色数字），应怎么做？"],
      [
        ["ไม่ต้องสนใจ", "Ignore it", "不用理会"],
        ["ถามสาขาว่าเกิดอะไรขึ้น", "Ask the branch what happened", "询问门店发生了什么"],
        ["ปิดสาขาทันที", "Close the branch immediately", "立即关闭门店"],
        ["ลบบิลยกเลิกออกจากรายงาน", "Remove voided bills from the report", "从报表删除作废单"],
      ],
      1,
      ["บิลยกเลิกเยอะผิดปกติเป็นสัญญาณเตือน ควรถามสาขาเพื่อหาสาเหตุ", "Abnormally many voids is a warning sign — ask the branch to find the cause.", "作废单异常多是警示信号，应询问门店查明原因。"],
    ),
    Q(
      ["แท็บใดเหมาะใช้วางแผนสั่งของหรือโอนของเข้าสาขา", "Which tab helps plan ordering or transferring stock to branches?", "哪个标签适合用于规划订货或调货？"],
      [
        ["ผลงานพนักงาน", "Staff performance", "员工业绩"],
        ["รายการบิล", "Bills", "账单列表"],
        ["รายสินค้า (สินค้าขายดี จำนวนชิ้น ยอดต่อ SKU)", "Products (best sellers, units, sales per SKU)", "按商品（畅销品、件数、每个 SKU 销售额）"],
        ["แบรนด์เท่านั้น", "Brands only", "只看品牌"],
      ],
      2,
      ["แท็บรายสินค้าบอกสินค้าขายดี จำนวนชิ้น และยอดต่อ SKU ใช้วางแผนสั่งของหรือโอนของได้", "The Products tab shows best sellers, units and sales per SKU — useful for ordering and transfers.", "按商品标签显示畅销品、件数和每 SKU 销售额，可用于订货或调货规划。"],
    ),
    Q(
      ["วิธีใดทำให้เห็นภาพชัดที่สุดเมื่อไล่ดูหลายแท็บ", "What gives the clearest picture when going through several tabs?", "浏览多个标签时，怎样最清晰？"],
      [
        ["ตั้งตัวกรองต่างกันในแต่ละแท็บ", "Use different filters on each tab", "每个标签设不同筛选"],
        ["ไม่ใช้ตัวกรองเลย", "Use no filters at all", "完全不用筛选"],
        ["เปิดหลายเบราว์เซอร์พร้อมกัน", "Open several browsers at once", "同时开多个浏览器"],
        ["กรองแบรนด์ก่อน แล้วค่อยสลับแท็บ", "Filter by brand first, then switch tabs", "先筛选品牌，再切换标签"],
      ],
      3,
      ["ตัวกรองชุดเดียวใช้ได้ทุกแท็บ กรองแบรนด์ก่อน แล้วค่อยสลับแท็บ จะเห็นภาพชัดที่สุด", "One filter set works across tabs — filter the brand first, then switch tabs.", "一组筛选适用于所有标签，先筛品牌再切标签最清晰。"],
    ),
  ],

  "sales-bills-grid": [
    Q(
      ["ค้นหาบิลเก่าแล้วไม่เจอ ควรลองอะไรก่อน", "You search for an old bill and can't find it. What do you try first?", "搜索旧账单找不到，应先尝试什么？"],
      [
        ["ขยายช่วงวันที่ — การค้นหาดูเฉพาะช่วงที่เลือกอยู่", "Widen the date range — search only looks within the selected range", "扩大日期范围——搜索只在所选范围内进行"],
        ["รีสตาร์ทคอมพิวเตอร์", "Restart the computer", "重启电脑"],
        ["สร้างบิลใหม่", "Create a new bill", "新建账单"],
        ["เปลี่ยนภาษา", "Change language", "切换语言"],
      ],
      0,
      ["การค้นหาดูเฉพาะช่วงวันที่ที่เลือกอยู่ หาบิลเก่าไม่เจอให้ขยายช่วงวันที่ก่อน", "Search only covers the selected date range — widen it to find older bills.", "搜索只覆盖所选日期范围，找旧单请先扩大范围。"],
    ),
    Q(
      ["อยากนับจำนวนชิ้นหรือดูราคาต่อหน่วย ควรเลือกมุมมองใด", "To count units or see unit prices, which mode should you use?", "要统计件数或查看单价，应选哪种视图？"],
      [
        ["ต่อบิล", "Per bill", "按账单"],
        ["ต่อรายการสินค้า", "Per line item", "按商品明细"],
        ["แผนภาพ", "Diagram", "流程图"],
        ["แผนที่", "Map", "地图"],
      ],
      1,
      ["\"ต่อรายการสินค้า\" = 1 แถวต่อสินค้า 1 รายการ เหมาะกับการนับชิ้น/ดูราคาต่อหน่วย", "\"Per line item\" gives one row per product line — best for counting units and unit prices.", "「按商品明细」每个商品一行，适合统计件数和单价。"],
    ),
    Q(
      ["ลากเลือกหลายช่องในตาราง จะเห็นอะไร", "What do you see when you drag-select several cells?", "在表格中拖选多个单元格，会看到什么？"],
      [
        ["ข้อมูลถูกลบ", "The data is deleted", "数据被删除"],
        ["ตารางเรียงใหม่", "The table re-sorts", "表格重新排序"],
        ["ผลรวมและค่าเฉลี่ยด้านล่าง", "The sum and average at the bottom", "底部显示合计和平均值"],
        ["บิลถูกพิมพ์ออกมา", "The bills get printed", "账单被打印"],
      ],
      2,
      ["ลากเลือกหลายช่องจะเห็นผลรวมและค่าเฉลี่ยด้านล่าง คลิกขวาที่ช่องเพื่อคัดลอก/กรอง/เรียงได้", "Selecting cells shows sum and average below; right-click a cell to copy, filter or sort.", "拖选多个单元格会在底部显示合计和平均值；右键可复制/筛选/排序。"],
    ),
    Q(
      ["ปุ่มส่งออก Excel ในตารางบิล ส่งออกอะไร", "What does the Excel export in the bill grid export?", "账单表格的 Excel 导出会导出什么？"],
      [
        ["ทุกบิลตั้งแต่เปิดระบบ", "Every bill since go-live", "系统上线以来的所有账单"],
        ["เฉพาะบิลวันนี้", "Only today's bills", "只有今天的账单"],
        ["ข้อมูลลูกค้าทั้งหมด", "All customer data", "全部客户数据"],
        ["เฉพาะแถวและคอลัมน์ที่เห็นตามตัวกรองตอนนี้", "Only the rows and columns currently visible under your filters", "只导出当前筛选下可见的行和列"],
      ],
      3,
      ["Excel ส่งออกเฉพาะแถวและคอลัมน์ที่เห็นตามตัวกรอง และเพราะมีข้อมูลลูกค้า ส่งไฟล์ออกนอกบริษัทต้องระวัง", "Excel exports only visible rows/columns under the filters; it may contain customer data, so be careful sharing outside.", "Excel 只导出当前可见的行列；可能含客户数据，外传需谨慎。"],
    ),
  ],

  "sales-bill-trace": [
    Q(
      ["\"ที่มาของบิล\" ใช้ทำอะไร", "What is the \"bill trace\" for?", "「账单溯源」有什么用？"],
      [
        ["ดูว่าบิลผ่านขั้นไหนแล้ว ตั้งแต่ขาย รับเงิน ตัดสต๊อก ถึงส่งเข้าคลังกลาง/บัญชี", "See every stage the bill has passed — sale, payment, stock cut, to warehouse/accounting", "查看账单经过的各环节——销售、收款、扣库存直到中央仓/财务"],
        ["แก้ราคาในบิล", "Edit prices on the bill", "修改账单价格"],
        ["ยกเลิกบิลโดยไม่ต้องอนุมัติ", "Void the bill without approval", "无需审批即可作废"],
        ["เพิ่มแต้มให้ลูกค้า", "Add points to the customer", "给客户加积分"],
      ],
      0,
      ["ที่มาของบิลบอกเส้นทางบิลตั้งแต่ขายจนถึงคลังกลาง/บัญชี ใช้ตอบคำถามลูกค้าหรือตามปัญหาได้เร็ว", "The trace shows the bill's path from sale to warehouse/accounting — great for answering questions and chasing issues.", "账单溯源显示从销售到中央仓/财务的全过程，便于快速答复和排查问题。"],
    ),
    Q(
      ["ขั้นในแผนภาพเป็นสีเหลือง หมายความว่าอะไร", "A stage in the diagram is yellow. What does it mean?", "流程图中某环节为黄色，表示什么？"],
      [
        ["เรียบร้อย", "Done", "已完成"],
        ["ต้องติดตาม", "Needs follow-up", "需要跟进"],
        ["ไม่เกี่ยวข้อง", "Not applicable", "不相关"],
        ["บิลถูกลบ", "The bill was deleted", "账单被删除"],
      ],
      1,
      ["เขียว = เรียบร้อย · เหลือง = ต้องติดตาม · แดง = มีปัญหา · เทา = ไม่เกี่ยวข้อง", "Green = done, yellow = needs follow-up, red = problem, grey = not applicable.", "绿 = 完成 · 黄 = 需跟进 · 红 = 有问题 · 灰 = 不相关。"],
    ),
    Q(
      ["อยากส่งบิลนี้ให้เพื่อนร่วมงานเปิดดู ทำอย่างไรง่ายที่สุด", "What's the easiest way to send this bill to a colleague?", "想把这张账单发给同事查看，最简单的方法是？"],
      [
        ["ถ่ายรูปหน้าจอ", "Take a screenshot", "截屏"],
        ["พิมพ์เลขบิลให้ไปหาเอง", "Type out the bill number for them to search", "把单号发给对方自己找"],
        ["กดปุ่มรูปลิงก์ข้างปุ่มเปิดบิล เพื่อคัดลอกลิงก์บิล", "Press the link icon next to the open button to copy the bill link", "点击打开按钮旁的链接图标复制账单链接"],
        ["ส่งออก Excel ทั้งตาราง", "Export the whole grid to Excel", "把整张表导出为 Excel"],
      ],
      2,
      ["ปุ่มรูปลิงก์ข้างปุ่มเปิดบิล = คัดลอกลิงก์บิลนี้ ส่งให้เพื่อนร่วมงานได้ทันที", "The link icon copies a link to this bill to share with colleagues.", "链接图标可复制该账单链接，直接发给同事。"],
    ),
    Q(
      ["เปิดบิลจาก Lark (ระบบเดิม) ทำไมเห็นแค่รายละเอียดแบบย่อ", "Why does a Lark (legacy) bill open only as a short detail view?", "为什么打开 Lark（旧系统）账单只显示简要详情？"],
      [
        ["เพราะบิลนั้นถูกยกเลิก", "Because the bill was voided", "因为该账单已作废"],
        ["เพราะคุณไม่มีสิทธิ์", "Because you lack permission", "因为你没有权限"],
        ["เพราะอินเทอร์เน็ตช้า", "Because the internet is slow", "因为网速慢"],
        ["เพราะไม่มีข้อมูลขั้นตอนเหมือนบิล POS", "Because it has no stage data like POS bills", "因为它没有 POS 账单那样的环节数据"],
      ],
      3,
      ["บิลจาก Lark ไม่มีข้อมูลขั้นตอนเหมือน POS จึงเปิดเป็นรายละเอียดบิลแบบย่อ", "Lark bills lack the stage data POS bills have, so they open as a short detail view.", "Lark 账单没有 POS 那样的环节数据，因此只显示简要详情。"],
    ),
  ],

  "report-dashboard": [
    Q(
      ["ก่อนสรุปตัวเลขส่งหัวหน้า ควรเช็กอะไรก่อนทุกครั้ง", "Before sending numbers to your manager, what should you always check first?", "向主管汇报数字前，每次都应先检查什么？"],
      [
        ["ข้อมูลล่าสุดเมื่อไร (POS / Lark ขาดกี่วัน)", "How fresh the data is (POS / Lark days missing)", "数据更新时间（POS / Lark 缺几天）"],
        ["สีของกราฟ", "The chart colours", "图表颜色"],
        ["ภาษาของหน้า", "The page language", "页面语言"],
        ["จำนวนผู้ใช้ออนไลน์", "How many users are online", "在线用户数"],
      ],
      0,
      ["ถ้าขึ้นสีส้ม \"ขาด x วัน\" แปลว่ายอด Lark ช่วงล่าสุดยังไม่ครบ เช็กจุดนี้ก่อนสรุปตัวเลขทุกครั้ง", "An orange \"missing x days\" means recent Lark data is incomplete — check freshness before reporting.", "若显示橙色「缺 x 天」表示 Lark 近期数据不完整，汇报前务必检查。"],
    ),
    Q(
      ["กดการ์ดตัวเลขบนแดชบอร์ด จะได้อะไร", "What happens when you click a number card on the dashboard?", "点击仪表盘上的数字卡片会怎样？"],
      [
        ["ตัวเลขถูกรีเซ็ต", "The number resets", "数字被重置"],
        ["เห็นที่มาของตัวเลข และรายการบิลที่ประกอบเป็นตัวเลขนี้", "You see where the number comes from and the bills behind it", "看到数字来源及组成它的账单"],
        ["ระบบส่งรายงานทางอีเมล", "A report is emailed", "系统发送邮件报表"],
        ["การ์ดถูกซ่อน", "The card is hidden", "卡片被隐藏"],
      ],
      1,
      ["กดการ์ดเพื่อเปิดแผงที่มาของตัวเลข แยกเป็นยอดขาย บิลเฉลี่ย ชิ้น และรายการบิลที่ประกอบเป็นตัวเลข", "Clicking opens the number's source panel with breakdowns and the bills behind it.", "点击会打开数字来源面板，显示拆分和对应账单。"],
    ),
    Q(
      ["เห็นตัวเลขบนแดชบอร์ดแปลก ๆ ควรทำอย่างไรก่อนตัดสินใจ", "A dashboard number looks odd. What should you do before acting on it?", "仪表盘上数字看起来异常，决策前应怎么做？"],
      [
        ["ตัดสินใจทันทีตามตัวเลข", "Act on it immediately", "立即按数字决策"],
        ["รีเฟรชจนตัวเลขเปลี่ยน", "Refresh until it changes", "刷新直到数字变化"],
        ["กดเจาะลงไปเรื่อย ๆ จนเห็นบิลจริง", "Drill down until you see the actual bills", "逐层钻取直到看到真实账单"],
        ["ลบการ์ดนั้นออก", "Remove that card", "删除该卡片"],
      ],
      2,
      ["ตัวเลขไหนดูแปลก ให้กดเจาะ (แยกตาม สาขา แบรนด์ สินค้า ฯลฯ) จนเห็นบิลจริงก่อนตัดสินใจเสมอ", "Always drill down (by branch, brand, product…) to the real bills before deciding.", "数字异常时，务必逐层钻取（按门店、品牌、商品等）看到真实账单再决策。"],
    ),
    Q(
      ["ช่วงวันที่เริ่มต้นของแดชบอร์ดหลักคือเท่าไร", "What is the main dashboard's default date range?", "主仪表盘的默认日期范围是？"],
      [
        ["วันนี้", "Today", "今天"],
        ["7 วัน", "7 days", "7 天"],
        ["ปีนี้", "This year", "今年"],
        ["30 วันล่าสุด", "Last 30 days", "最近 30 天"],
      ],
      3,
      ["ค่าเริ่มต้นคือ 30 วันล่าสุด เปลี่ยนเป็นวันนี้/เดือนนี้ได้ ทุกการ์ดจะคำนวณใหม่", "The default is the last 30 days; change it to today/this month and all cards recalculate.", "默认为最近 30 天，可改为今天/本月，所有卡片会重新计算。"],
    ),
  ],

  "report-save-view": [
    Q(
      ["\"มุมมอง\" (saved view) จำอะไรไว้บ้าง", "What does a saved view remember?", "保存的「视图」会记住什么？"],
      [
        ["ช่วงวันที่ ตัวกรอง และแท็บที่เห็นตอนกดบันทึก", "The date range, filters and tab you had when saving", "保存时的日期范围、筛选和标签"],
        ["เฉพาะชื่อหน้า", "Only the page name", "只有页面名称"],
        ["รหัสผ่านของคุณ", "Your password", "你的密码"],
        ["ตัวเลขยอดขายแบบคงที่ตลอดไป", "Frozen sales numbers forever", "永久固定的销售数字"],
      ],
      0,
      ["มุมมองจำทุกอย่างที่เห็นตอนกดบันทึก (ช่วงวันที่ ตัวกรอง แท็บ) กดครั้งเดียวก็กลับมาเหมือนเดิม", "A view remembers everything on screen when saved — date range, filters, tab.", "视图会记住保存时的一切（日期、筛选、标签），一键恢复。"],
    ),
    Q(
      ["บันทึกมุมมองด้วยช่วง \"30 วันล่าสุด\" เปิดอีกครั้งสัปดาห์หน้าจะเป็นอย่างไร", "You saved a view with \"last 30 days\". Opening it next week shows…", "用「最近 30 天」保存的视图，下周再打开会显示？"],
      [
        ["วันที่เดิมตอนบันทึก", "The same dates as when saved", "保存时的原日期"],
        ["30 วันล่าสุดนับจากวันที่เปิด (เลื่อนตามวันจริง)", "The last 30 days from the day you open it (rolls forward)", "从打开当天算起的最近 30 天（随日期滚动）"],
        ["ข้อมูลว่าง", "Empty data", "空数据"],
        ["ทั้งหมดตั้งแต่เปิดระบบ", "All data since go-live", "上线以来全部数据"],
      ],
      1,
      ["ช่วงแบบสัมพัทธ์ เช่น \"30 วันล่าสุด\" จะเลื่อนตามวันจริงทุกครั้งที่เปิด ไม่ล็อกวันที่ตายตัว", "Relative ranges like \"last 30 days\" roll forward each time you open the view.", "「最近 30 天」等相对范围每次打开都会随实际日期滚动。"],
    ),
    Q(
      ["ติ๊ก \"แชร์ให้ทีม\" แล้ว คนในทีมจะเห็นข้อมูลแบบใด", "After ticking \"share with team\", what data do teammates see?", "勾选「分享给团队」后，团队成员看到什么数据？"],
      [
        ["ข้อมูลทุกสาขาเหมือนคนแชร์", "All branches, same as the sharer", "与分享者一样看到所有门店"],
        ["ไม่เห็นตัวเลขเลย", "No numbers at all", "看不到任何数字"],
        ["ข้อมูลตามสิทธิ์สาขาของตัวเองเท่านั้น", "Only data within their own branch permissions", "只看到自己门店权限内的数据"],
        ["เฉพาะข้อมูลของวันนี้", "Only today's data", "只有今天的数据"],
      ],
      2,
      ["แชร์ทีมแล้ว แต่ละคนยังเห็นข้อมูลตามสิทธิ์สาขาของตัวเองเท่านั้น", "Shared views still respect each viewer's own branch permissions.", "分享后，每人仍只能看到自己门店权限内的数据。"],
    ),
    Q(
      ["จุดสีส้มบนปุ่มมุมมอง หมายความว่าอะไร", "What does an orange dot on the View button mean?", "视图按钮上的橙色圆点表示什么？"],
      [
        ["มุมมองถูกลบ", "The view was deleted", "视图已被删除"],
        ["มีคนแชร์มุมมองใหม่ให้", "Someone shared a new view", "有人分享了新视图"],
        ["ข้อมูลล่าช้า", "Data is delayed", "数据延迟"],
        ["มีการเปลี่ยนที่ยังไม่บันทึก", "There are unsaved changes", "有未保存的更改"],
      ],
      3,
      ["จุดสีส้ม = มีการเปลี่ยนที่ยังไม่บันทึก กด \"บันทึกทับ\" หรือ \"บันทึกเป็นมุมมองใหม่\" ได้", "Orange dot = unsaved changes; choose \"overwrite\" or \"save as new view\".", "橙点 = 有未保存的更改，可选「覆盖保存」或「另存为新视图」。"],
    ),
  ],

  "report-share-team": [
    Q(
      ["แก้ตัวกรองในมุมมองตารางที่บันทึกไว้ แต่ไม่ได้กด \"บันทึกการเปลี่ยนแปลง\" จะเป็นอย่างไร", "You change filters on a saved grid view but don't press \"save changes\". What happens?", "修改已保存表格视图的筛选但没点「保存更改」，会怎样？"],
      [
        ["มุมมองยังเป็นแบบเดิม", "The view stays as it was", "视图保持原样"],
        ["ระบบบันทึกให้อัตโนมัติ", "It's saved automatically", "系统自动保存"],
        ["มุมมองถูกลบ", "The view is deleted", "视图被删除"],
        ["ทุกคนในทีมเห็นการเปลี่ยนทันที", "Everyone sees the change immediately", "团队成员立即看到更改"],
      ],
      0,
      ["แก้ตัวกรองแล้วจะมีปุ่ม \"บันทึกการเปลี่ยนแปลง\" ขึ้นมา ไม่กด = มุมมองยังเป็นแบบเดิม", "After changes a \"save changes\" button appears; if you don't press it, the view stays unchanged.", "修改后会出现「保存更改」按钮，不点则视图保持原样。"],
    ),
    Q(
      ["จะเปิดหน้าต่างแชร์ของมุมมองตาราง ต้องกดที่ไหน", "Where do you open the share window for a grid view?", "如何打开表格视图的分享窗口？"],
      [
        ["ปุ่มดาวน์โหลด Excel", "The Excel download button", "Excel 下载按钮"],
        ["ปุ่ม ⋯ บนแท็บมุมมอง แล้วเลือก \"แชร์\"", "The ⋯ button on the view tab, then \"Share\"", "视图标签上的 ⋯ 按钮，再选「分享」"],
        ["ปุ่มคู่มือ", "The guide button", "指南按钮"],
        ["คลิกขวาที่ช่องในตาราง", "Right-click a cell", "右键单元格"],
      ],
      1,
      ["กดปุ่ม ⋯ บนแท็บมุมมองที่เปิดอยู่ แล้วเลือก \"แชร์ · ใครเห็นได้บ้าง · ลิงก์\"", "Press ⋯ on the open view tab and choose \"Share · who can see · link\".", "点击当前视图标签上的 ⋯，选择「分享 · 谁可查看 · 链接」。"],
    ),
    Q(
      ["ไอคอนลูกโลกบนแท็บมุมมอง หมายความว่าอะไร", "What does a globe icon on a view tab mean?", "视图标签上的地球图标表示什么？"],
      [
        ["มุมมองนี้เป็นภาษาอังกฤษ", "The view is in English", "该视图为英文"],
        ["แชร์ทีมแล้ว", "Shared with the team", "已分享给团队"],
        ["มีลิงก์สาธารณะ", "It has a public link", "有公开链接"],
        ["ข้อมูลมาจากต่างประเทศ", "Data comes from abroad", "数据来自海外"],
      ],
      2,
      ["ไอคอนคน = แชร์ทีมแล้ว · ไอคอนลูกโลก = มีลิงก์สาธารณะ", "Person icon = shared with team; globe icon = has a public link.", "人形图标 = 已分享团队；地球图标 = 有公开链接。"],
    ),
    Q(
      ["ต้องการส่งมุมมองให้คนนอกที่ไม่มีบัญชีในระบบ ใช้อะไร", "You need to send a view to someone with no account. What do you use?", "要把视图发给没有系统账号的外部人员，用什么？"],
      [
        ["แชร์ให้ทุกคนในทีม", "Share with the whole team", "分享给整个团队"],
        ["เพิ่มชื่อในช่อง \"เพิ่มคน\"", "Add their name under \"add people\"", "在「添加人员」中加名字"],
        ["ให้ยืมบัญชีของคุณ", "Lend them your account", "借给他你的账号"],
        ["ลิงก์สาธารณะ", "A public link", "公开链接"],
      ],
      3,
      ["แชร์ทีม/รายคนใช้กับคนในระบบ ถ้าต้องส่งให้คนนอกที่ไม่มีบัญชี ใช้ลิงก์สาธารณะ", "Team/person sharing is for system users; for outsiders without accounts, use a public link.", "团队/个人分享面向系统用户；没有账号的外部人员请用公开链接。"],
    ),
  ],

  "report-public-link": [
    Q(
      ["ลิงก์สาธารณะแบบ \"ภาพนิ่ง ณ ตอนนี้\" เหมาะกับงานใด", "What is a \"snapshot\" public link best for?", "「当前快照」公开链接最适合什么场景？"],
      [
        ["สรุปปิดเดือนที่ตัวเลขต้องคงที่", "A month-end summary where numbers must stay fixed", "数字需固定的月结汇总"],
        ["ดูยอดขายสดตลอดวัน", "Watching live sales all day", "全天查看实时销售"],
        ["แก้ไขข้อมูลบิล", "Editing bill data", "修改账单数据"],
        ["ให้คนนอกล็อกอินเข้าระบบ", "Letting outsiders log in", "让外部人员登录系统"],
      ],
      0,
      ["ภาพนิ่ง = ตัวเลขคงที่ตามตอนสร้าง ไม่เปลี่ยนอีก เหมาะกับสรุปปิดเดือน · ข้อมูลสด = เห็นตัวเลขล่าสุดทุกครั้งที่เปิด", "Snapshot freezes numbers at creation — good for month-end; live shows the latest each time.", "快照在创建时固定数字，适合月结；实时链接每次打开都显示最新数据。"],
    ),
    Q(
      ["ส่งลิงก์สาธารณะผิดคน ควรทำอะไรทันที", "You sent a public link to the wrong person. What do you do right away?", "公开链接发错人了，应立即做什么？"],
      [
        ["รอให้ลิงก์หมดอายุเอง", "Wait for it to expire", "等链接自然过期"],
        ["กด \"ปิดใช้\" ลิงก์นั้นทันที", "Press \"disable\" on that link immediately", "立即对该链接点「停用」"],
        ["สร้างลิงก์ใหม่อีกอัน", "Create another link", "再建一个新链接"],
        ["ลบมุมมองตาราง", "Delete the grid view", "删除表格视图"],
      ],
      1,
      ["ส่งลิงก์ผิดคน กด \"ปิดใช้\" ทันที คนที่ถือลิงก์จะเปิดไม่ได้อีก", "Disable the link immediately — whoever holds it can no longer open it.", "立即停用，持有链接的人将无法再打开。"],
    ),
    Q(
      ["ส่งลิงก์ให้คนนอกบริษัท ควรตั้งวันหมดอายุอย่างไร", "When sending a link outside the company, how should you set expiry?", "发链接给公司外部人员，过期时间应如何设置？"],
      [
        ["ไม่หมดอายุ", "Never expire", "永不过期"],
        ["1 ปี เผื่อไว้", "1 year, just in case", "1 年，以防万一"],
        ["ตั้งอายุสั้นไว้ก่อน", "Keep it short", "先设短一些"],
        ["ไม่ต้องตั้ง ระบบตั้งให้", "Don't set it, the system decides", "不用设，系统自定"],
      ],
      2,
      ["ส่งให้คนนอกบริษัท ตั้งอายุสั้นไว้ก่อนปลอดภัยกว่า พอหมดอายุลิงก์จะเปิดไม่ได้เอง", "For outsiders, a short expiry is safer; the link stops working once expired.", "发给外部人员时设短期更安全，过期后链接自动失效。"],
    ),
    Q(
      ["คนที่เปิดลิงก์สาธารณะจะเห็นอะไร", "What does someone opening a public link see?", "打开公开链接的人能看到什么？"],
      [
        ["ทุกเมนูในระบบ", "Every menu in the system", "系统所有菜单"],
        ["ต้นทุนและข้อมูลลูกค้าครบ", "Full cost and customer data", "完整成本和客户数据"],
        ["หน้าล็อกอิน", "A login page", "登录页"],
        ["เฉพาะรายการนี้ ไม่มีเมนูอื่น ไม่มีต้นทุนและข้อมูลลูกค้า", "Only this item — no other menus, no cost or customer data", "只有该内容，无其他菜单、无成本和客户数据"],
      ],
      3,
      ["ลิงก์สาธารณะเปิดได้โดยไม่ต้องล็อกอิน เห็นเฉพาะรายการนี้ ไม่มีเมนูอื่น ไม่มีต้นทุนและข้อมูลลูกค้า", "Public links need no login and show only this item — no menus, cost or customer data.", "公开链接无需登录，只显示该内容，不含其他菜单、成本和客户数据。"],
    ),
  ],

  "report-download": [
    Q(
      ["อยากส่งภาพรายงานเข้ากลุ่มแชตทันที ควรดาวน์โหลดแบบใด", "You want to drop the report into a chat right away. Which download?", "想马上把报表发到聊天群，应下载哪种格式？"],
      [
        ["รูปภาพ PNG", "PNG image", "PNG 图片"],
        ["CSV", "CSV", "CSV"],
        ["Excel สรุป", "Excel summary", "Excel 汇总"],
        ["ไม่มีแบบใดเหมาะ", "None of them fits", "都不合适"],
      ],
      0,
      ["PDF = หน้ารายงาน A4 · PNG = ส่งในแชตได้ทันที · Excel สรุป = ทุกตัวเลขแยกหมวด · CSV = รายการบิลตามตัวกรอง", "PDF = A4 report, PNG = ready for chat, Excel summary = all figures, CSV = bill rows under filters.", "PDF = A4 报表 · PNG = 可直接发聊天 · Excel 汇总 = 所有数字 · CSV = 筛选后的账单明细。"],
    ),
    Q(
      ["\"คัดลอกลิงก์สำหรับทีม\" ต่างจาก \"ลิงก์แชร์ภาพนิ่ง\" อย่างไร", "How does \"copy team link\" differ from a \"snapshot share link\"?", "「复制团队链接」与「快照分享链接」有何不同？"],
      [
        ["เหมือนกันทุกอย่าง", "They're identical", "完全一样"],
        ["ลิงก์ทีม ผู้รับต้องล็อกอินและเห็นตามสิทธิ์ตัวเอง · ภาพนิ่ง ไม่ต้องล็อกอิน ตัวเลข ณ ตอนนี้ ไม่มีข้อมูลลูกค้า", "Team link needs login and follows the viewer's rights; snapshot needs no login, freezes numbers, no customer data", "团队链接需登录并按本人权限显示；快照无需登录、固定当前数字、无客户数据"],
        ["ลิงก์ทีมไม่ต้องล็อกอิน", "The team link needs no login", "团队链接无需登录"],
        ["ลิงก์ภาพนิ่งเห็นข้อมูลลูกค้าครบ", "The snapshot link shows full customer data", "快照链接含完整客户数据"],
      ],
      1,
      ["ลิงก์ทีมเปิดมุมมองเดียวกัน แต่ต้องล็อกอินและเห็นตามสิทธิ์ ลิงก์ภาพนิ่งไม่ต้องล็อกอิน ไม่มีข้อมูลลูกค้า และเลือกอายุได้", "The team link reopens the same view with login and permissions; the snapshot link needs no login, hides customer data and has an expiry.", "团队链接需登录并按权限显示同一视图；快照链接无需登录、无客户数据、可设有效期。"],
    ),
    Q(
      ["งานกระทบยอดรายบิล ควรใช้ไฟล์จากที่ใด", "For bill-by-bill reconciliation, which export should you use?", "逐单对账应使用哪个导出？"],
      [
        ["รูปภาพ PNG ของภาพรวม", "A PNG of the overview", "概览的 PNG 图片"],
        ["PDF ของแดชบอร์ด", "A PDF of the dashboard", "仪表盘 PDF"],
        ["Excel จากตารางบิล (แท็บรายการบิล)", "Excel from the bill grid (Bills tab)", "账单表格（账单标签）的 Excel"],
        ["ลิงก์ภาพนิ่ง", "A snapshot link", "快照链接"],
      ],
      2,
      ["ในแท็บรายการบิล ปุ่ม Excel ส่งออกเฉพาะแถว/คอลัมน์ที่เห็น เหมาะกับงานกระทบยอดรายบิล", "The Excel button in the Bills tab exports visible rows/columns — ideal for per-bill reconciliation.", "账单标签的 Excel 按钮导出可见行列，适合逐单对账。"],
    ),
    Q(
      ["สร้างลิงก์ภาพนิ่งไว้แล้ว อยากยกเลิก ทำที่ไหน", "You created a snapshot link and want to cancel it. Where?", "已创建快照链接，想取消，在哪里操作？"],
      [
        ["ลบรายงานทั้งหน้า", "Delete the whole report", "删除整个报表"],
        ["ยกเลิกไม่ได้", "It can't be cancelled", "无法取消"],
        ["ติดต่อผู้รับให้ลบเอง", "Ask the recipient to delete it", "请接收人自己删除"],
        ["รายการ \"ลิงก์ที่ฉันสร้าง\" ในหน้าต่างแชร์เดียวกัน", "The \"links I created\" list in the same share window", "同一分享窗口中的「我创建的链接」列表"],
      ],
      3,
      ["ลิงก์ภาพนิ่งที่สร้างไว้ ยกเลิกได้จากรายการ \"ลิงก์ที่ฉันสร้าง\" ในหน้าต่างเดียวกัน", "Snapshot links can be revoked from \"links I created\" in the same window.", "已创建的快照链接可在同一窗口的「我创建的链接」中撤销。"],
    ),
  ],

  "report-shares-manage": [
    Q(
      ["ทำไมควรตรวจหน้า \"ลิงก์ที่แชร์\" เป็นประจำ", "Why review the \"Shared links\" page regularly?", "为什么要定期检查「已分享链接」页？"],
      [
        ["เพื่อไม่ให้มีลิงก์ค้างที่ไม่ควรเปิดได้", "So no stale links stay open that shouldn't", "避免存在不该再能打开的遗留链接"],
        ["เพื่อเพิ่มยอดขาย", "To increase sales", "为了提高销量"],
        ["เพื่อเปลี่ยนรหัสผ่าน", "To change passwords", "为了改密码"],
        ["ไม่จำเป็นต้องตรวจ", "There's no need", "没有必要"],
      ],
      0,
      ["หน้านี้รวมทุกลิงก์สาธารณะ ตรวจเป็นประจำเพื่อไม่ให้มีลิงก์ค้างที่ไม่ควรเปิดได้", "It gathers every public link; review it regularly so no stale links stay open.", "该页汇总所有公开链接，定期检查以免有遗留链接仍可打开。"],
    ),
    Q(
      ["ลิงก์ที่ \"ยังไม่เคยเปิด\" มานาน ควรพิจารณาอย่างไร", "A link that has \"never been opened\" for a long time — what should you consider?", "长期「从未打开」的链接，应如何考虑？"],
      [
        ["ขยายอายุเป็นไม่หมดอายุ", "Extend it to never expire", "延长为永不过期"],
        ["พิจารณาปิด — อาจส่งไม่ถึงผู้รับหรือไม่จำเป็นแล้ว", "Consider disabling it — it may not have reached anyone or is no longer needed", "考虑停用——可能未送达或已不需要"],
        ["ส่งซ้ำให้คนอื่น", "Resend it to others", "转发给其他人"],
        ["ไม่ต้องทำอะไร", "Do nothing", "什么都不做"],
      ],
      1,
      ["ลิงก์ที่ยังไม่เคยเปิดนาน ๆ อาจส่งไม่ถึงผู้รับ หรือไม่จำเป็นแล้ว — พิจารณาปิด", "A long-unopened link may never have reached its recipient or is no longer needed — consider disabling it.", "长期未打开的链接可能未送达或已不需要，应考虑停用。"],
    ),
    Q(
      ["พนักงานทั่วไปเห็นลิงก์ของใครในหน้านี้", "Whose links does a regular user see on this page?", "普通员工在此页能看到谁的链接？"],
      [
        ["ของทุกคนในบริษัท", "Everyone's in the company", "公司所有人的"],
        ["ของทุกคนในสาขาเดียวกัน", "Everyone's in the same branch", "同门店所有人的"],
        ["เฉพาะลิงก์ที่ตัวเองสร้าง", "Only links they created", "只有自己创建的"],
        ["ไม่เห็นเลย", "None", "看不到任何链接"],
      ],
      2,
      ["ผู้มีสิทธิ์ตรวจสอบ (audit) เห็นลิงก์ของทุกคน คนทั่วไปเห็นเฉพาะลิงก์ที่ตัวเองสร้าง", "Audit-permission users see everyone's links; others see only their own.", "有审计权限者可看到所有人的链接，普通用户只看到自己创建的。"],
    ),
    Q(
      ["อยากรู้ว่าใครเปลี่ยนวันหมดอายุของลิงก์ เมื่อไร ดูที่ใด", "Where do you see who changed a link's expiry and when?", "想知道谁在何时修改了链接有效期，看哪里？"],
      [
        ["หน้าเปิด-ปิดกะ", "The shift page", "开班/交班页"],
        ["ประวัติการซื้อของลูกค้า", "Customer purchase history", "客户购买记录"],
        ["ตารางบิล", "The bill grid", "账单表格"],
        ["ประวัติการแชร์ล่าสุด", "Recent sharing history", "最近分享记录"],
      ],
      3,
      ["ประวัติการแชร์บอกว่าใครสร้าง ปิด เปลี่ยนวันหมดอายุ หรือแชร์ให้ใคร เมื่อไร ใช้ตรวจย้อนหลังได้", "Sharing history shows who created, disabled, changed expiry or shared, and when — for audit.", "分享记录显示谁在何时创建、停用、改有效期或分享，可用于追溯。"],
    ),
  ],

  "report-compare": [
    Q(
      ["อยากเทียบยอดเดือนนี้กับเดือนเดียวกันปีที่แล้ว ใช้โหมดใด", "To compare this month with the same month last year, which mode?", "想比较本月与去年同月，应用哪种模式？"],
      [
        ["เทียบช่วงเวลา", "Compare periods", "对比时间段"],
        ["เทียบรายการ", "Compare items", "对比项目"],
        ["ผลงานพนักงาน", "Staff performance", "员工业绩"],
        ["แดชบอร์ด AI", "AI dashboard", "AI 仪表盘"],
      ],
      0,
      ["\"เทียบรายการ\" = สาขา A กับ B · \"เทียบช่วงเวลา\" = ช่วงนี้กับช่วงก่อนหน้า ปีที่แล้ว หรือวันที่กำหนดเอง", "\"Compare items\" is A vs B; \"compare periods\" is now vs previous, last year or custom dates.", "「对比项目」= A 对 B；「对比时间段」= 本期对上期、去年或自定义日期。"],
    ),
    Q(
      ["เทียบรายการได้กี่รายการพร้อมกัน", "How many items can you compare at once?", "一次最多可以对比几个项目？"],
      [
        ["1 รายการ", "1", "1 个"],
        ["อย่างน้อย 2 สูงสุด 4", "At least 2, up to 4", "至少 2 个，最多 4 个"],
        ["ไม่จำกัด", "Unlimited", "无限制"],
        ["2 รายการเท่านั้น", "Exactly 2", "只能 2 个"],
      ],
      1,
      ["เลือกอย่างน้อย 2 รายการ สูงสุด 4 แต่ละรายการได้สีและตัวอักษร A B C D", "Pick at least 2 and up to 4; each gets a colour and letter A–D.", "至少选 2 个、最多 4 个，每个对应颜色和字母 A–D。"],
    ),
    Q(
      ["AI ที่อธิบายว่า \"ทำไมต่างกัน\" อ่านข้อมูลอะไร", "What data does the \"why different\" AI read?", "解释「为何不同」的 AI 读取哪些数据？"],
      [
        ["รายบิลและข้อมูลลูกค้าทั้งหมด", "All bill-level and customer data", "所有账单明细和客户数据"],
        ["รหัสผ่านพนักงาน", "Staff passwords", "员工密码"],
        ["เฉพาะตัวเลขในหน้านี้", "Only the figures on this page", "只读取本页上的数字"],
        ["อีเมลของบริษัท", "Company emails", "公司邮件"],
      ],
      2,
      ["AI อ่านเฉพาะตัวเลขในหน้านี้ ไม่เห็นข้อมูลรายบิลหรือข้อมูลลูกค้า", "The AI only reads figures on this page — no bill-level or customer data.", "AI 只读取本页数字，看不到账单明细或客户数据。"],
    ),
    Q(
      ["\"สะพานยอด\" แยกส่วนต่างยอดขายเป็นอะไร", "How does the \"sales bridge\" break down the difference?", "「销售桥」把差额拆分为什么？"],
      [
        ["สาขา × แบรนด์", "Branch × brand", "门店 × 品牌"],
        ["เงินสด × บัตร", "Cash × card", "现金 × 刷卡"],
        ["วัน × ชั่วโมง", "Day × hour", "日 × 小时"],
        ["จำนวนบิล × ชิ้นต่อบิล × ราคาต่อชิ้น", "Bills × items per bill × price per item", "账单数 × 每单件数 × 单价"],
      ],
      3,
      ["สะพานยอดแยกส่วนต่างเป็น จำนวนบิล × ชิ้นต่อบิล × ราคาต่อชิ้น ช่วยบอกว่าต่างเพราะลูกค้าน้อยลง ซื้อน้อยชิ้นลง หรือราคาต่ำลง", "The bridge splits the gap into bills × items per bill × price per item — fewer customers, smaller baskets or lower prices.", "销售桥将差额拆为 账单数 × 每单件数 × 单价，看出是客流、客单件数还是单价的变化。"],
    ),
  ],

  "report-finance": [
    Q(
      ["ยอด \"รับชำระ\" ในหน้าการเงินคืออะไร", "What is \"payments received\" on the Finance page?", "财务页的「收款」金额是什么？"],
      [
        ["ยอดที่ลูกค้าจ่ายตามบิล ยังไม่ใช่เงินเข้าบัญชีจริง", "What customers paid per bills — not yet confirmed bank deposits", "按账单客户支付的金额，并非银行实际到账"],
        ["เงินเข้าบัญชีธนาคารที่ยืนยันแล้ว", "Confirmed bank deposits", "已确认的银行到账"],
        ["กำไรสุทธิ", "Net profit", "净利润"],
        ["ยอดหลังหักภาษี", "Amount after tax", "税后金额"],
      ],
      0,
      ["\"รับชำระ\" คือยอดที่ลูกค้าจ่ายตามบิล ยังไม่ใช่เงินเข้าบัญชีจริง เพราะยังไม่เชื่อม statement ธนาคาร", "\"Received\" is what customers paid per bills, not actual bank deposits — bank statements aren't linked yet.", "「收款」是按账单客户支付的金额，尚未对接银行流水，并非实际到账。"],
    ),
    Q(
      ["ส่วน \"ต้องตรวจสอบ\" แสดงบิลแบบใด", "What bills appear under \"Needs review\"?", "「需检查」部分显示哪些账单？"],
      [
        ["บิลที่ยอดสูงที่สุด", "The highest-value bills", "金额最高的账单"],
        ["บิลที่บันทึกการชำระไม่ครบ เช่น ไม่ระบุวิธีชำระ", "Bills with incomplete payment records, e.g. no payment method", "付款记录不完整的账单，如未注明付款方式"],
        ["บิลของลูกค้า VIP", "VIP customers' bills", "VIP 客户账单"],
        ["บิลที่ถูกยกเลิกทั้งหมด", "All voided bills", "所有作废账单"],
      ],
      1,
      ["บิลที่บันทึกการชำระไม่ครบทำให้กระทบยอดกับธนาคารไม่ได้ กดดูบิลแล้วแจ้งสาขาแก้", "Bills with incomplete payment info can't be reconciled; open them and ask the branch to fix.", "付款记录不完整的账单无法与银行对账，点开后通知门店修正。"],
    ),
    Q(
      ["ยอด Lark ช้าเกินกี่วันจึงขึ้นสีเตือนในหน้าการเงิน", "How many days late must Lark data be to show a warning on Finance?", "Lark 数据延迟超过几天会在财务页显示警告？"],
      [
        ["1 ชั่วโมง", "1 hour", "1 小时"],
        ["7 วัน", "7 days", "7 天"],
        ["เกิน 2 วัน", "More than 2 days", "超过 2 天"],
        ["ไม่เคยเตือน", "It never warns", "从不警告"],
      ],
      2,
      ["แถบความสดบอกบิล POS ล่าสุดและยอด Lark ถึงวันไหน ถ้า Lark ช้าเกิน 2 วันจะขึ้นสีเตือน", "The freshness bar shows the latest POS bill and Lark date; Lark more than 2 days late shows a warning.", "新鲜度栏显示最新 POS 账单和 Lark 数据日期，Lark 延迟超过 2 天会警告。"],
    ),
    Q(
      ["อยากรู้ว่าบิลไหนจ่ายด้วย QR ทำอย่างไร", "How do you find which bills were paid by QR?", "想知道哪些账单是用 QR 付款的，怎么做？"],
      [
        ["ไล่เปิดบิลทีละใบ", "Open every bill one by one", "逐张打开账单"],
        ["ถามแต่ละสาขา", "Ask each branch", "询问每家门店"],
        ["ดาวน์โหลด PDF", "Download a PDF", "下载 PDF"],
        ["กดชิ้นกราฟหรือรายการ QR ในส่วน \"เงินมาทางไหน\"", "Click the QR slice or row under \"where money comes from\"", "在「资金来源」中点击 QR 的图块或行"],
      ],
      3,
      ["ส่วน \"เงินมาทางไหน\" แสดงสัดส่วนแต่ละวิธี กดชิ้นกราฟหรือรายการเพื่อดูบิลของวิธีนั้น", "\"Where money comes from\" shows each method's share; click a slice or row to see its bills.", "「资金来源」显示各方式占比，点击图块或行即可查看对应账单。"],
    ),
  ],

  "report-ai-dashboard": [
    Q(
      ["AI ในหน้าผู้ช่วย ได้รับข้อมูลอะไรไปบ้าง", "What data does the AI assistant receive?", "AI 助手会收到哪些数据？"],
      [
        ["แค่ตัวเลขสรุป ไม่ได้รับชื่อ/เบอร์ลูกค้า", "Only summary figures — no customer names or phones", "只有汇总数字，不含客户姓名/电话"],
        ["รายชื่อลูกค้าพร้อมเบอร์โทร", "Customer names with phone numbers", "客户名单及电话"],
        ["รหัส PIN ของพนักงาน", "Staff PINs", "员工 PIN"],
        ["ข้อมูลบัตรเครดิตลูกค้า", "Customers' card data", "客户信用卡信息"],
      ],
      0,
      ["AI ได้แค่ตัวเลขสรุป ไม่ได้รับชื่อหรือเบอร์ลูกค้า ระบบคำนวณจากข้อมูลจริงและตรวจตัวเลขทุกการ์ด", "The AI gets only summary figures, never customer names or phones; numbers are computed from real data and checked.", "AI 只获得汇总数字，不会收到客户姓名或电话；数字由真实数据计算并校验。"],
    ),
    Q(
      ["เปิดแดชบอร์ดที่บันทึกไว้อีกครั้ง ตัวเลขเป็นอย่างไร", "When you reopen a saved dashboard, what about the numbers?", "再次打开已保存的仪表盘，数字会怎样？"],
      [
        ["เป็นตัวเลขเดิมตอนบันทึก", "Same as when saved", "保持保存时的数字"],
        ["คำนวณใหม่จากของจริงทุกครั้งที่เปิด", "Recalculated from real data each time", "每次打开都按真实数据重新计算"],
        ["ว่างเปล่าต้องสร้างใหม่", "Empty, must rebuild", "空白需重建"],
        ["เป็นตัวเลขสุ่ม", "Random numbers", "随机数字"],
      ],
      1,
      ["บันทึกแล้วเปิดซ้ำได้จาก \"ที่บันทึกไว้\" ข้อมูลจะคำนวณใหม่จากของจริงทุกครั้งที่เปิด", "Reopen from \"Saved\"; data is recalculated from real figures every time.", "可从「已保存」重新打开，每次都会按真实数据重新计算。"],
    ),
    Q(
      ["ไม่รู้จะเริ่มสร้างแดชบอร์ดอย่างไร วิธีที่เร็วที่สุดคือ", "Not sure how to start a dashboard. What's the quickest way?", "不知如何开始建仪表盘，最快的方法是？"],
      [
        ["เขียนสูตร Excel เอง", "Write Excel formulas yourself", "自己写 Excel 公式"],
        ["ส่งอีเมลขอทีม IT", "Email the IT team", "发邮件给 IT 团队"],
        ["กดแม่แบบ เช่น \"สรุปยอดขาย\"", "Click a template such as \"sales summary\"", "点击模板，如「销售汇总」"],
        ["ดาวน์โหลด CSV แล้วทำกราฟเอง", "Download CSV and chart it yourself", "下载 CSV 自己做图"],
      ],
      2,
      ["กดแม่แบบสักอัน เช่น สรุปยอดขาย จะได้แดชบอร์ดทันทีจากข้อมูลจริง แล้วค่อยถาม/สั่งปรับต่อ", "Click a template like sales summary to get a dashboard instantly, then ask or tweak.", "点击「销售汇总」等模板可立即生成仪表盘，再继续提问或调整。"],
    ),
    Q(
      ["ข้อสังเกตที่ AI ให้มา อยากเก็บไว้ทำต่อ ทำอย่างไร", "You want to act on an AI observation later. What do you do?", "想把 AI 给出的观察留着后续处理，怎么做？"],
      [
        ["จดใส่กระดาษ", "Write it on paper", "写在纸上"],
        ["ถ่ายรูปหน้าจอ", "Take a screenshot", "截屏"],
        ["ส่งออก PDF", "Export a PDF", "导出 PDF"],
        ["กดเพิ่มเป็นงานติดตาม จะไปอยู่ในรายการงานของคุณ", "Add it as a follow-up task — it goes into your task list", "点击添加为跟进任务，会进入你的任务列表"],
      ],
      3,
      ["ข้อสังเกตจาก AI กดเพิ่มเป็นงานติดตามได้ จะไปอยู่ในรายการงานของคุณ", "AI observations can be added as follow-up tasks in your task list.", "AI 的观察可添加为跟进任务，进入你的任务列表。"],
    ),
  ],

  // ───────────────────────── โอนย้ายสินค้า ─────────────────────────
  "tf-overview": [
    Q(
      ["ใบโอนมีขั้นตอนตามลำดับใด", "In what order do transfer stages go?", "调拨单的环节顺序是？"],
      [
        ["สร้างคำขอ → อนุมัติ → สแกนออก → จัดส่ง → รับเข้า", "Request → approve → scan out → ship → receive", "创建申请 → 审批 → 扫描出库 → 发运 → 接收入库"],
        ["จัดส่ง → สร้างคำขอ → รับเข้า", "Ship → request → receive", "发运 → 创建申请 → 接收"],
        ["รับเข้า → อนุมัติ → สแกนออก", "Receive → approve → scan out", "接收 → 审批 → 扫描出库"],
        ["อนุมัติ → จัดส่ง (ไม่ต้องสแกน)", "Approve → ship (no scanning)", "审批 → 发运（无需扫描）"],
      ],
      0,
      ["ใบโอน 5 ขั้น: สร้างคำขอ → อนุมัติ → สแกนออก → จัดส่ง → รับเข้า สต๊อกตัด/เพิ่มตามขั้นจริง", "Five stages: request → approve → scan out → ship → receive; stock moves at the real stages.", "五个环节：申请 → 审批 → 扫描出库 → 发运 → 接收，库存按实际环节变动。"],
    ),
    Q(
      ["ตัวกรอง \"รอฉันทำ\" แสดงใบแบบใด", "What does the \"Waiting on me\" filter show?", "「待我处理」筛选显示哪些单？"],
      [
        ["ใบทั้งหมดในบริษัท", "All transfers in the company", "公司所有调拨单"],
        ["ใบที่ขั้นตอนตอนนี้เป็นหน้าที่ของคุณ", "Transfers whose current step is your job", "当前环节由你负责的单"],
        ["ใบที่เสร็จแล้ว", "Completed transfers", "已完成的单"],
        ["ใบที่ถูกปฏิเสธ", "Rejected transfers", "被拒绝的单"],
      ],
      1,
      ["\"รอฉันทำ\" = ใบที่ขั้นตอนตอนนี้เป็นหน้าที่ของคุณ เริ่มวันด้วยการกดทุกเช้าจะไม่มีใบค้าง", "\"Waiting on me\" lists transfers whose current step is yours — check it every morning so nothing gets stuck.", "「待我处理」显示当前环节由你负责的单，每天早上查看就不会积压。"],
    ),
    Q(
      ["เปิดใบโอนแล้วไม่เห็นปุ่มอนุมัติ ทั้งที่ใบรออนุมัติอยู่ สาเหตุคืออะไร", "You open a transfer waiting for approval but see no approve button. Why?", "打开一张待审批的调拨单却看不到审批按钮，原因是？"],
      [
        ["ระบบเสีย", "The system is broken", "系统坏了"],
        ["ต้องรีเฟรชหน้า 3 ครั้ง", "You must refresh 3 times", "需刷新 3 次"],
        ["ปุ่มขึ้นตามขั้นและสิทธิ์ — ไม่ใช่ตาของคุณ ระบบจะบอกว่ารออีกฝั่ง", "Buttons follow stage and permissions — it's not your turn, and it says who it's waiting on", "按钮按环节和权限显示——不是你的环节，系统会提示在等哪一方"],
        ["ต้องเปลี่ยนภาษา", "You must change language", "需切换语言"],
      ],
      2,
      ["ปุ่มที่กดได้จะขึ้นตามขั้นและสิทธิ์ของคุณ ถ้าไม่ใช่ตาของเรา จะบอกว่ารออีกฝั่ง", "Available buttons depend on stage and your permissions; if it isn't your turn, it shows who it's waiting on.", "可用按钮取决于环节和权限；不是你的环节时会显示在等哪一方。"],
    ),
    Q(
      ["อยากรู้ว่าใครทำอะไรกับใบโอนนี้ เมื่อไร ดูที่ใด", "Where do you see who did what on this transfer, and when?", "想知道谁在何时对这张调拨单做了什么，看哪里？"],
      [
        ["ตารางบิลขาย", "The sales bill grid", "销售账单表格"],
        ["หน้าลูกค้า", "The customer page", "客户页"],
        ["หน้าเปิด-ปิดกะ", "The shift page", "开班/交班页"],
        ["แท็บ Timeline ของใบโอน", "The transfer's Timeline tab", "调拨单的 Timeline 标签"],
      ],
      3,
      ["แท็บ Timeline แสดงทุกเหตุการณ์ของใบนี้ตามเวลา ใช้ตรวจย้อนหลังเมื่อมีคำถาม", "The Timeline tab lists every event in order — use it to trace back.", "Timeline 标签按时间列出所有事件，可用于追溯。"],
    ),
  ],

  "tf-request-stock": [
    Q(
      ["ใครเป็นคนเปิด \"คำขอสินค้าเข้าสาขา\"", "Who opens a \"request stock into branch\"?", "谁发起「申请商品入店」？"],
      [
        ["สาขาปลายทาง (สาขาที่ต้องการของ)", "The destination branch (the one needing stock)", "目的门店（需要货的门店）"],
        ["สาขาต้นทาง", "The source branch", "来源门店"],
        ["คนขับรถ", "The driver", "司机"],
        ["ลูกค้า", "The customer", "客户"],
      ],
      0,
      ["สาขาปลายทางเป็นคนเปิดคำขอ ระบบจะหาสาขาที่มีของพร้อมโอนและเรียงจากใกล้สุดให้", "The destination branch opens the request; the system finds branches with stock, nearest first.", "由目的门店发起申请，系统会按距离由近到远列出有货门店。"],
    ),
    Q(
      ["รายการสาขาต้นทางในฟอร์มเรียงอย่างไร", "How is the list of source branches ordered?", "表单中的来源门店按什么排序？"],
      [
        ["ตามตัวอักษร", "Alphabetically", "按字母顺序"],
        ["จากใกล้ที่สุดที่มีของ", "Nearest branch with stock first", "按有货且距离最近排序"],
        ["จากยอดขายสูงสุด", "By highest sales", "按销售额最高"],
        ["สุ่ม", "Randomly", "随机"],
      ],
      1,
      ["สาขาต้นทางเรียงจากใกล้ที่สุดที่มีของ (ป้าย \"ใกล้สุด\") พร้อมระยะทางและจำนวนพร้อมโอน", "Sources are sorted nearest-first among those with stock (\"nearest\" tag), with distance and available qty.", "来源门店按有货且最近排序（「最近」标签），并显示距离和可调数量。"],
    ),
    Q(
      ["ขอจำนวนได้สูงสุดเท่าไร", "What's the most you can request?", "最多能申请多少数量？"],
      [
        ["ไม่จำกัด", "Unlimited", "不限"],
        ["เท่ากับยอดสต๊อกทั้งหมดของต้นทาง รวมของที่กันไว้", "The source's total stock including reserved", "来源门店全部库存（含预留）"],
        ["ไม่เกินที่ต้นทางพร้อมโอน (ไม่รวมของที่กันไว้/พักตรวจ)", "Up to what the source has available (excluding reserved/quarantined)", "不超过来源门店可调数量（不含预留/待检）"],
        ["ครั้งละ 1 ชิ้น", "1 unit at a time", "每次 1 件"],
      ],
      2,
      ["จำนวนขอได้ไม่เกินที่ต้นทางพร้อมโอน ไม่รวมของที่กันไว้หรือพักตรวจ", "You can request up to the source's available quantity — reserved/quarantined stock excluded.", "申请数量不能超过来源门店可调数量，不含预留或待检库存。"],
    ),
    Q(
      ["ส่งคำขอแล้ว ขั้นต่อไปคืออะไร", "After sending a request, what's next?", "提交申请后，下一步是什么？"],
      [
        ["ของออกเดินทางทันที", "The goods ship immediately", "货物立即出发"],
        ["สต๊อกเข้าสาขาเราทันที", "Stock enters our branch immediately", "库存立即进入本门店"],
        ["ต้องโทรยืนยันกับฝ่าย IT", "Call IT to confirm", "需打电话给 IT 确认"],
        ["รอสาขาต้นทางอนุมัติ (ใบจะขึ้นใน \"รอฉันทำ\" ของต้นทาง)", "Wait for the source branch to approve (it shows in their \"Waiting on me\")", "等待来源门店审批（会出现在其「待我处理」中）"],
      ],
      3,
      ["กด \"ส่งคำขอ → รอต้นทางอนุมัติ\" สาขาต้นทางจะเห็นใบใน \"รอฉันทำ\" และกดอนุมัติเพื่อเริ่มโอน", "After \"send request\", the source sees it in \"Waiting on me\" and approves to start the transfer.", "提交后，来源门店会在「待我处理」看到并审批，调拨才开始。"],
    ),
  ],

  "tf-create": [
    Q(
      ["ตอนเพิ่มสินค้าในใบโอน ขึ้นตัวแดง \"ขอเกิน!\" หมายความว่าอะไร", "Adding items shows a red \"Over request!\". What does it mean?", "添加商品时出现红色「超量申请！」，表示什么？"],
      [
        ["ต้นทางมีของไม่พอ ใบจะติดตอนสแกนออก", "The source doesn't have enough — the transfer will get stuck at scan-out", "来源库存不足，出库扫描时会卡住"],
        ["ราคาสูงเกินไป", "The price is too high", "价格太高"],
        ["ปลายทางเต็ม", "The destination is full", "目的地已满"],
        ["ไม่มีผลอะไร", "It has no effect", "没有影响"],
      ],
      0,
      ["\"ขอเกิน!\" แปลว่าต้นทางมีไม่พอ ใบจะติดตอนสแกนออก ควรแก้จำนวนให้ไม่เกินที่พร้อมโอน", "\"Over request!\" means the source is short and the transfer will stall at scan-out — reduce the quantity.", "「超量申请！」表示来源库存不足，出库扫描会卡住，应减少数量。"],
    ),
    Q(
      ["สินค้าที่มีไอคอนบาร์โค้ด (มี SN) ใส่จำนวนอย่างไร", "How do you set quantity for items with a barcode icon (SN items)?", "带条码图标（有 SN）的商品如何设置数量？"],
      [
        ["พิมพ์จำนวนได้เลย", "Just type the quantity", "直接输入数量"],
        ["สแกน SN ทีละเครื่อง จำนวน = จำนวน SN ที่ยิง", "Scan each SN; quantity = number of SNs scanned", "逐台扫描 SN，数量 = 扫描的 SN 数"],
        ["ไม่ต้องใส่ ระบบเดาเอง", "Leave it — the system guesses", "不填，系统自动猜"],
        ["ใส่ 1 เสมอ", "Always 1", "一律填 1"],
      ],
      1,
      ["สินค้ามี SN ต้องสแกนทีละเครื่อง จำนวน = จำนวน SN ที่ยิง สินค้าทั่วไปพิมพ์จำนวนได้เลย", "SN items must be scanned one by one — quantity equals SNs scanned. Other items take a typed quantity.", "有 SN 的商品必须逐台扫描，数量 = 扫描的 SN 数；普通商品可直接输入数量。"],
    ),
    Q(
      ["ส่งใบโอนแล้ว ใบจะไปรออนุมัติจากใคร", "After submitting a transfer, who must approve it?", "提交调拨单后，由谁审批？"],
      [
        ["สาขาปลายทาง", "The destination branch", "目的门店"],
        ["ลูกค้า", "The customer", "客户"],
        ["ตามสายอนุมัติของสาขาต้นทาง", "The source branch's approval line", "来源门店的审批线"],
        ["ไม่ต้องอนุมัติ", "No approval needed", "无需审批"],
      ],
      2,
      ["ใบจะไปรออนุมัติตามสายอนุมัติของสาขาต้นทาง", "It waits for the source branch's approval line.", "调拨单会等待来源门店审批线审批。"],
    ),
    Q(
      ["ข้อใดเลือกต้นทาง/ปลายทางไม่ได้", "Which source/destination choice is not allowed?", "以下哪种来源/目的地选择不被允许？"],
      [
        ["คลังไปสาขา", "Warehouse to branch", "仓库到门店"],
        ["สาขาไปคลัง", "Branch to warehouse", "门店到仓库"],
        ["สาขา A ไปสาขา B", "Branch A to branch B", "门店 A 到门店 B"],
        ["ต้นทางและปลายทางเป็นที่เดียวกัน", "The same place as both source and destination", "来源和目的地是同一地点"],
      ],
      3,
      ["ต้นทางและปลายทางต้องไม่ใช่ที่เดียวกัน", "Source and destination must be different places.", "来源和目的地必须不同。"],
    ),
  ],

  "tf-ship": [
    Q(
      ["สต๊อกต้นทางถูกตัดเมื่อไร", "When is the source branch's stock deducted?", "来源门店的库存何时扣减？"],
      [
        ["ตอนกดเรียกรถ", "When you call the courier", "叫车时"],
        ["ตอนยืนยันส่งมอบสินค้า (ของออกจากร้านจริง)", "When you confirm handover (goods actually leave)", "确认交接货物时（货物实际离店）"],
        ["ตอนสร้างใบโอน", "When the transfer is created", "创建调拨单时"],
        ["ตอนปลายทางรับของ", "When the destination receives", "目的地收货时"],
      ],
      1,
      ["สต๊อกต้นทางตัดตอนยืนยันส่งมอบ ไม่ใช่ตอนเรียกรถ อย่ากดก่อนของออกจริง", "Source stock is deducted at handover confirmation, not when calling the courier — don't press it early.", "来源库存在确认交接时扣减，不是叫车时，货未离店不要提前点。"],
    ),
    Q(
      ["ใครกดปุ่มอนุมัติใบโอนได้", "Who can press the approve button on a transfer?", "谁能点击调拨单的审批按钮？"],
      [
        ["คนที่อยู่ในสายอนุมัติของสาขาต้นทาง", "People on the source branch's approval line", "来源门店审批线上的人"],
        ["ใครก็ได้ที่เปิดใบ", "Anyone who opens it", "任何打开单据的人"],
        ["คนขับรถ", "The driver", "司机"],
        ["สาขาปลายทางเท่านั้น", "Only the destination branch", "只有目的门店"],
      ],
      0,
      ["ปุ่มอนุมัติขึ้นเฉพาะคนที่อยู่ในสายอนุมัติของสาขาต้นทาง", "The approve button only appears for people on the source branch's approval line.", "审批按钮只对来源门店审批线上的人显示。"],
    ),
    Q(
      ["ยิง SN ผิดเครื่องระหว่างสแกนออก ทำอย่างไร", "You scanned the wrong SN during scan-out. What do you do?", "出库扫描时扫错了 SN，怎么办？"],
      [
        ["ยกเลิกใบโอนทั้งใบ", "Cancel the whole transfer", "取消整张调拨单"],
        ["ปล่อยไว้ ปลายทางจะแก้เอง", "Leave it for the destination to fix", "不管，目的地会处理"],
        ["กดถังขยะที่ SN นั้นเพื่อลบออก แล้วสแกนตัวที่ถูก", "Press the bin icon on that SN to remove it, then scan the right one", "点击该 SN 的垃圾桶删除，再扫描正确的"],
        ["ส่งเครื่องนั้นไปด้วย", "Ship that unit anyway", "把那台也一起发走"],
      ],
      2,
      ["รายการที่สแกนแล้ว ยิงผิดกดถังขยะเพื่อลบออกได้ และต้องครบตามจำนวนก่อนบันทึก", "In the scanned list, press the bin to remove a wrong SN; the count must be complete before saving.", "已扫描列表中可点垃圾桶删除错误 SN，数量必须扫满才能保存。"],
    ),
    Q(
      ["ทำไมต้องสแกน SN ตอนส่งออก", "Why scan SNs when shipping out?", "为什么出库时要扫描 SN？"],
      [
        ["เพื่อพิมพ์ใบเสร็จ", "To print a receipt", "为了打印小票"],
        ["เพื่อให้ลูกค้าได้แต้ม", "So customers get points", "让客户获得积分"],
        ["เพื่อเปลี่ยนราคาสินค้า", "To change product prices", "为了改价格"],
        ["ยืนยันว่าเครื่องไหนออกไปจริง ปลายทางใช้ตรวจตอนรับ", "To confirm exactly which units left; the destination checks against it", "确认实际发出哪些机器，目的地收货时据此核对"],
      ],
      3,
      ["สแกน SN ตอนส่งออกยืนยันว่าเครื่องไหนออกไปจริง ปลายทางจะใช้รายการนี้ตรวจตอนรับ", "Scanning out records exactly which units left; the destination checks against this list.", "出库扫描记录实际发出的机器，目的地收货时据此核对。"],
    ),
  ],

  "tf-receive": [
    Q(
      ["สแกนรับแล้วเจอ SN ที่ไม่อยู่ในใบโอน (นอกใบโอน) ระบบทำอย่างไร", "You scan an SN that isn't on the transfer. What does the system do?", "扫描到不在调拨单上的 SN，系统会怎样？"],
      [
        ["รับไว้ที่ \"พักตรวจ\" (ขายไม่ได้) และเปิดเคสพิสูจน์ที่มา", "Holds it in \"quarantine\" (not sellable) and opens a case to verify its origin", "放入「待检」（不可售）并开案核实来源"],
        ["ใส่เข้าสต๊อกขายทันที", "Adds it to sellable stock", "立即加入可售库存"],
        ["ลบ SN นั้นทิ้ง", "Deletes the SN", "删除该 SN"],
        ["ส่งกลับต้นทางอัตโนมัติ", "Sends it back automatically", "自动退回来源"],
      ],
      0,
      ["SN นอกใบโอนจะถูกรับไว้ที่ \"พักตรวจ\" ขายไม่ได้ และเปิดเคสพิสูจน์ที่มา", "Off-document SNs go to quarantine (not sellable) and a case is opened to prove origin.", "单外 SN 会放入「待检」不可售，并开案核实来源。"],
    ),
    Q(
      ["SN ที่ต้นทางส่งมาแต่ไม่พบตอนรับ (ขาด) จะเป็นอย่างไร", "An SN that was sent but not found on receipt (missing) — what happens?", "来源已发出但收货时未找到的 SN（短缺）会怎样？"],
      [
        ["หายจากระบบทันที", "It disappears from the system", "立即从系统消失"],
        ["ค้างไว้ \"ติดตาม\" ไม่หายจากระบบ", "It stays under \"tracking\", not removed", "保留在「跟踪」中，不会消失"],
        ["ถือว่ารับแล้ว", "It's treated as received", "视为已收到"],
        ["คืนเงินให้ปลายทาง", "The destination is refunded", "给目的地退款"],
      ],
      1,
      ["SN ที่ขาดจะค้างไว้ \"ติดตาม\" ไม่หายจากระบบ จนกว่าจะปิดเคส", "Missing SNs stay under tracking and aren't dropped until the case is closed.", "短缺 SN 会保留在「跟踪」中，直到结案。"],
    ),
    Q(
      ["เจอของชำรุดตอนรับ ควรแจ้งเมื่อไร", "You find damaged goods on receipt. When should you report it?", "收货时发现残损，应何时上报？"],
      [
        ["หลังขายไปแล้ว", "After it's sold", "卖出后"],
        ["สิ้นเดือน", "At month end", "月底"],
        ["ก่อนกดยืนยันรับเข้า", "Before confirming receipt", "确认入库之前"],
        ["ไม่ต้องแจ้ง", "No need", "无需上报"],
      ],
      2,
      ["แจ้งปัญหา (ปุ่มแดง) ก่อนกดยืนยันรับเข้า จะตามเรื่องได้ง่ายที่สุด ของจะถูกพักไว้ ขายไม่ได้จนตรวจเสร็จ", "Report issues (red button) before confirming receipt — easiest to follow up; items are held unsellable until checked.", "在确认入库前用红色按钮上报最容易跟进，货物会被暂扣不可售直到检查完毕。"],
    ),
    Q(
      ["ของมาไม่ครบในรอบเดียว ทำอย่างไร", "Goods didn't all arrive in one go. What do you do?", "货物没有一次到齐，怎么办？"],
      [
        ["รอจนครบแล้วค่อยรับทั้งหมด", "Wait until everything arrives", "等全部到齐再收"],
        ["ปฏิเสธทั้งใบ", "Reject the whole transfer", "拒收整张单"],
        ["สร้างใบโอนใหม่", "Create a new transfer", "新建调拨单"],
        ["รับเป็นรอบได้ — ยืนยันรับส่วนที่มาถึงก่อน", "Receive in rounds — confirm what has arrived", "可分批接收——先确认已到部分"],
      ],
      3,
      ["กด \"ยืนยันรับเข้า\" แล้วสต๊อกเข้าสาขาทันที รับไม่ครบรับเป็นรอบได้", "Confirming receipt adds stock immediately; partial deliveries can be received in rounds.", "确认入库后库存立即增加，未到齐可分批接收。"],
    ),
  ],

  "tf-discrepancy": [
    Q(
      ["ปิดรับใบโอนแล้ว แต่ยังมีผลต่างค้าง ใบนี้จะอยู่ในกลุ่มใด", "The transfer is received but a discrepancy is still open. Which group is it in?", "调拨单已收货但差异未处理，会在哪个分组？"],
      [
        ["มีปัญหา", "Has issues", "有问题"],
        ["เสร็จแล้ว", "Done", "已完成"],
        ["ถูกลบ", "Deleted", "已删除"],
        ["รออนุมัติสร้าง", "Awaiting creation approval", "等待创建审批"],
      ],
      0,
      ["สถานะผลต่างแยกจากสถานะใบโอน ใบที่ยังมีผลต่างค้างจะอยู่ในกลุ่ม \"มีปัญหา\"", "Discrepancy status is separate from transfer status; open discrepancies keep it under \"Has issues\".", "差异状态独立于调拨单状态，有未处理差异的单会在「有问题」中。"],
    ),
    Q(
      ["ของที่ \"พักตรวจ\" จะถูกปล่อยขายเมื่อไร", "When is quarantined stock released for sale?", "「待检」货物何时可以放行销售？"],
      [
        ["อัตโนมัติหลัง 7 วัน", "Automatically after 7 days", "7 天后自动"],
        ["เมื่อมีคนตัดสินใจ \"ปล่อยขายหลังตรวจ\"", "When someone decides \"release for sale after inspection\"", "有人决定「检查后放行销售」时"],
        ["ทันทีที่รับเข้า", "As soon as received", "收货后立即"],
        ["ไม่มีวันขายได้", "Never", "永远不可售"],
      ],
      1,
      ["ของที่พักตรวจจะไม่ถูกขายอัตโนมัติ ต้องมีคนตัดสินใจทุกครั้ง ช่วยให้สต๊อกและ SN ตรงกับของจริง", "Quarantined stock is never released automatically — someone must decide each time.", "待检货物不会自动放行，每次都需有人决定。"],
    ),
    Q(
      ["ใบส่งคืนต้นทาง ของมี SN ต้องทำอะไรก่อนยืนยันส่ง", "On a return to source, what must you do with SN items before confirming shipment?", "退回来源时，有 SN 的商品在确认发出前必须做什么？"],
      [
        ["ถ่ายรูปกล่อง", "Photograph the box", "拍外箱照片"],
        ["ไม่ต้องทำอะไร", "Nothing", "无需操作"],
        ["สแกน SN ที่ส่งคืนให้ครบ", "Scan all returned SNs", "扫满所有退回的 SN"],
        ["โทรแจ้งต้นทาง", "Phone the source", "打电话通知来源"],
      ],
      2,
      ["ใบส่งคืน: ร่าง → รออนุมัติ → อนุมัติ → ส่งคืน → รับคืน → ปิดงาน ของมี SN ต้องสแกน SN ที่ส่งคืนให้ครบก่อนยืนยันส่ง", "Return doc: draft → pending → approved → shipped → received → closed. SN items must all be scanned before shipping.", "退货单：草稿 → 待审批 → 已批准 → 退回 → 已收回 → 结案；有 SN 的须扫满才能确认发出。"],
    ),
    Q(
      ["ผู้รับต้องการปิดเคส SN ไม่มา แต่การปิดแบบนี้ต้องให้หัวหน้าอนุมัติ ต้องทำอย่างไร", "The receiver wants to close a missing-SN case that needs manager approval. What do they do?", "收货方想关闭需主管审批的 SN 未到案例，应怎么做？"],
      [
        ["ปิดเองได้เลย", "Close it themselves", "自己直接关闭"],
        ["ลบรายการผลต่างทิ้ง", "Delete the discrepancy line", "删除差异记录"],
        ["ยืม PIN หัวหน้ามากด", "Borrow the manager's PIN", "借用主管 PIN"],
        ["กด \"ขออนุมัติปิด\" แล้วรอหัวหน้ากด", "Press \"request close approval\" and wait for the manager", "点击「申请审批关闭」并等待主管处理"],
      ],
      3,
      ["ปิดเคสบางแบบต้องให้หัวหน้าอนุมัติ ผู้รับกด \"ขออนุมัติปิด\" แล้วรอหัวหน้ากด", "Some closures need manager approval: the receiver requests it and waits for the manager.", "部分结案需主管审批：收货方点「申请审批关闭」，等主管处理。"],
    ),
  ],

  // ───────────────────────── ทีม & สิทธิ์ ─────────────────────────
  "team-person-perm": [
    Q(
      ["ตั้งขอบเขตข้อมูลเป็น \"สาขา\" แต่ลืมเลือกสาขาที่เข้าถึงได้ จะเกิดอะไรขึ้น", "You set data scope to \"branch\" but forget to pick accessible branches. What happens?", "数据范围设为「门店」却忘了选择可访问门店，会怎样？"],
      [
        ["คนนั้นจะไม่เห็นข้อมูลอะไรเลย", "The person sees no data at all", "此人将看不到任何数据"],
        ["เห็นทุกสาขา", "They see every branch", "能看到所有门店"],
        ["ระบบเลือกสาขาให้อัตโนมัติ", "The system picks branches automatically", "系统自动选择门店"],
        ["บันทึกไม่ได้", "It can't be saved", "无法保存"],
      ],
      0,
      ["ขอบเขต \"สาขา\" ต้องเลือกสาขาที่เข้าถึงได้ด้านล่างด้วย ไม่งั้นจะไม่เห็นข้อมูลอะไรเลย", "Branch scope needs accessible branches selected below, otherwise the person sees nothing.", "「门店」范围需在下方选择可访问门店，否则看不到任何数据。"],
    ),
    Q(
      ["พนักงานใหม่ทำงานเหมือนพนักงานคนหนึ่งที่มีอยู่แล้ว วิธีตั้งสิทธิ์ที่เร็วที่สุดคือ", "A new hire does the same job as an existing employee. Fastest way to set permissions?", "新员工与某位现有员工职责相同，最快的设权限方法是？"],
      [
        ["ติ๊กสิทธิ์ทีละข้อเอง", "Tick each permission by hand", "逐项手动勾选"],
        ["\"คัดลอกสิทธิ์จากคนอื่น\" เลือกชื่อคนนั้น แล้วบันทึก", "\"Copy permissions from\" that person, then save", "使用「复制他人权限」选择该人后保存"],
        ["ให้ใช้บัญชีของคนนั้นร่วมกัน", "Let them share that person's account", "让他们共用该账号"],
        ["ตั้งเป็นเจ้าของระบบ", "Make them a system owner", "设为系统所有者"],
      ],
      1,
      ["คัดลอกสิทธิ์จากคนอื่น ระบบคัดลอกบทบาท ขอบเขต สาขา และสิทธิ์ทั้งหมดมาให้ แล้วกดบันทึก", "Copying from another person brings over role, scope, branches and all permissions — then save.", "复制他人权限会带入角色、范围、门店和全部权限，然后保存。"],
    ),
    Q(
      ["สิทธิ์รายข้อมี 4 ทาง ข้อใดถูกต้อง", "Each permission has 4 options. Which list is correct?", "单项权限有 4 种选项，哪项正确？"],
      [
        ["อ่าน · เขียน · ลบ · แชร์", "Read · write · delete · share", "读 · 写 · 删 · 分享"],
        ["เปิด · ปิด · ซ่อน · ล็อก", "On · off · hide · lock", "开 · 关 · 隐藏 · 锁定"],
        ["ตาม role · อนุญาต · อนุมัติก่อน · ห้าม", "Per role · allow · approval first · deny", "按角色 · 允许 · 先审批 · 禁止"],
        ["ระดับ 1 · 2 · 3 · 4", "Level 1 · 2 · 3 · 4", "等级 1 · 2 · 3 · 4"],
      ],
      2,
      ["ทุกฟีเจอร์มี 4 ทาง: ตาม role · อนุญาต · อนุมัติก่อน · ห้าม ปรับเฉพาะข้อที่ต่างจากบทบาทจะดูแลง่ายกว่า", "Each feature has: per role, allow, approval first, deny. Only override what differs from the role.", "每个功能有 4 种：按角色 · 允许 · 先审批 · 禁止；只调整与角色不同的项更易维护。"],
    ),
    Q(
      ["จะปิดบัญชีพนักงานที่ลาออก ทำอย่างไร", "How do you deactivate the account of someone who left?", "如何停用已离职员工的账号？"],
      [
        ["เปลี่ยน PIN เป็น 0000", "Change the PIN to 0000", "把 PIN 改成 0000"],
        ["ลบสาขาของคนนั้น", "Delete their branch", "删除其门店"],
        ["ปล่อยไว้ ระบบปิดเอง", "Leave it, the system will", "不管，系统会自动停用"],
        ["เอาติ๊ก \"เปิดใช้งาน\" ออก แล้วบันทึก", "Untick \"active\" and save", "取消勾选「启用」并保存"],
      ],
      3,
      ["ติ๊ก \"เปิดใช้งาน\" ออกเพื่อปิดบัญชีคนนี้ แล้วกดบันทึก การเปลี่ยนทุกครั้งถูกบันทึกในประวัติ", "Untick \"active\" and save to deactivate; every change is logged.", "取消「启用」并保存即可停用，所有变更都会记录。"],
    ),
  ],

  "team-add-person": [
    Q(
      ["ก่อนเพิ่มพนักงานใหม่เข้าระบบ ต้องมีอะไรก่อน", "What must exist before adding a new employee to the system?", "添加新员工到系统前必须先有什么？"],
      [
        ["บัญชีในระบบกลางของบริษัท (SSO)", "An account in the company's central system (SSO)", "公司中央系统（SSO）账号"],
        ["บิลขายอย่างน้อย 1 ใบ", "At least one sales bill", "至少一张销售单"],
        ["รูปถ่ายหน้าตรง", "A passport photo", "证件照"],
        ["อีเมลส่วนตัว", "A personal email", "个人邮箱"],
      ],
      0,
      ["คนที่จะใช้ระบบต้องมีบัญชีในระบบกลางของบริษัทก่อน แล้วจึงเพิ่มเข้ามาและให้สิทธิ์", "Users need an account in the company's central system first; then you add them and grant rights.", "用户需先在公司中央系统有账号，之后再添加并授权。"],
    ),
    Q(
      ["ค้นชื่อแล้วขึ้น \"มีแล้ว · แก้ไข\" หมายความว่าอะไร", "A search result shows \"exists · edit\". What does that mean?", "搜索结果显示「已存在 · 编辑」，表示什么？"],
      [
        ["ชื่อซ้ำกัน ต้องสร้างใหม่", "Duplicate name, create a new one", "重名，需新建"],
        ["คนนี้อยู่ในระบบแล้ว กดเพื่อแก้สิทธิ์ได้เลย", "This person is already in the system — click to edit permissions", "此人已在系统中，点击即可编辑权限"],
        ["บัญชีถูกระงับ", "The account is suspended", "账号已被停用"],
        ["ต้องรออนุมัติ", "Pending approval", "等待审批"],
      ],
      1,
      ["\"มีแล้ว · แก้ไข\" แปลว่าคนนี้อยู่ในระบบแล้ว กดเพื่อแก้สิทธิ์ได้เลย ไม่ต้องเพิ่มซ้ำ", "\"Exists · edit\" means they're already in the system — click to edit instead of adding again.", "「已存在 · 编辑」表示此人已在系统中，直接点击编辑，无需重复添加。"],
    ),
    Q(
      ["คนใหม่ได้ PIN เริ่มต้น 1234 ควรทำอย่างไร", "A new person gets the default PIN 1234. What should happen?", "新员工默认 PIN 为 1234，应怎么做？"],
      [
        ["ใช้ 1234 ร่วมกันทั้งร้านได้", "The whole store can share 1234", "全店共用 1234"],
        ["ไม่ต้องเปลี่ยน", "No need to change it", "不需要修改"],
        ["ให้พนักงานเปลี่ยนเป็นของตัวเองโดยเร็ว ห้ามใช้ PIN ร่วมกัน", "Have them change it to their own soon — never share PINs", "让员工尽快改为自己的 PIN，禁止共用"],
        ["เขียนติดไว้ที่เครื่อง POS", "Write it on the POS terminal", "写在 POS 机上"],
      ],
      2,
      ["ให้พนักงานเปลี่ยน PIN 1234 เป็นของตัวเองโดยเร็ว ห้ามใช้ PIN ร่วมกัน เพราะทุกการกระทำผูกกับเจ้าของ PIN", "Have them change 1234 to their own PIN quickly — never share PINs, since actions are tied to the PIN owner.", "让员工尽快把 1234 改成自己的 PIN，禁止共用，因为操作都记在 PIN 主人名下。"],
    ),
    Q(
      ["ค่าเริ่มต้นของคนใหม่ที่เพิ่มเข้าระบบคืออะไร", "What are the defaults for a newly added person?", "新添加人员的默认设置是？"],
      [
        ["บทบาทเจ้าของ · ขอบเขตทั้งบริษัท", "Owner role · company-wide scope", "所有者角色 · 全公司范围"],
        ["ไม่มีบทบาท · ไม่มีสิทธิ์", "No role · no rights", "无角色 · 无权限"],
        ["บทบาทหัวหน้า · ส่วนลดไม่จำกัด", "Manager role · unlimited discount", "主管角色 · 折扣无上限"],
        ["บทบาทพนักงาน · ขอบเขตสาขา · ส่วนลดสูงสุด 5% · PIN 1234", "Staff role · branch scope · max 5% discount · PIN 1234", "员工角色 · 门店范围 · 最高折扣 5% · PIN 1234"],
      ],
      3,
      ["ค่าเริ่มต้นคือ บทบาทพนักงาน · ขอบเขตสาขา · ส่วนลดสูงสุด 5% · PIN 1234 แล้วเลือกสาขาที่ทำงานก่อนบันทึก", "Defaults: staff role, branch scope, max 5% discount, PIN 1234 — then pick their branch and save.", "默认：员工角色 · 门店范围 · 最高折扣 5% · PIN 1234，选好工作门店后保存。"],
    ),
  ],

  "team-org-folders": [
    Q(
      ["ในหน้าผังองค์กร แต่ละโฟลเดอร์คืออะไร", "On the org page, what is each folder?", "组织架构页中，每个文件夹代表什么？"],
      [
        ["หนึ่งร้าน จัดกลุ่มตามแบรนด์", "One store, grouped by brand", "一家门店，按品牌分组"],
        ["หนึ่งพนักงาน", "One employee", "一名员工"],
        ["หนึ่งเดือนของยอดขาย", "One month of sales", "一个月的销售"],
        ["หนึ่งสินค้า", "One product", "一个商品"],
      ],
      0,
      ["แต่ละโฟลเดอร์คือหนึ่งร้าน จัดกลุ่มตามแบรนด์ เห็นจำนวนคนในทีมบนหน้าโฟลเดอร์", "Each folder is one store, grouped by brand, showing team size on the cover.", "每个文件夹代表一家门店，按品牌分组，封面显示团队人数。"],
    ),
    Q(
      ["มีพนักงานใหม่หรือย้ายสาขาในระบบกลาง แต่ยังไม่ขึ้นในโฟลเดอร์ ทำอย่างไร", "A new or transferred employee in the central system isn't showing in the folders. What do you do?", "中央系统中有新员工或调店员工，但文件夹里还没显示，怎么办？"],
      [
        ["สร้างพนักงานใหม่ด้วยมือ", "Create the employee by hand", "手动新建员工"],
        ["กดปุ่ม \"ดึงข้อมูลจาก SSO\"", "Press \"sync from SSO\"", "点击「从 SSO 同步」"],
        ["รอ 1 เดือน", "Wait a month", "等一个月"],
        ["ลบโฟลเดอร์แล้วสร้างใหม่", "Delete and recreate the folder", "删除文件夹再新建"],
      ],
      1,
      ["มีพนักงานใหม่หรือย้ายสาขาในระบบกลาง กดปุ่ม \"ดึงข้อมูลจาก SSO\" เพื่อดึงข้อมูลล่าสุดเข้ามา", "Press \"sync from SSO\" to pull the latest people and branch moves from the central system.", "点击「从 SSO 同步」即可拉取中央系统的最新人员和调店信息。"],
    ),
    Q(
      ["ต้องตั้งสิทธิ์ละเอียด เช่น เห็นเฉพาะบางแบรนด์/คอลัมน์ ควรไปที่ใด", "You need detailed settings like brand/column visibility. Where do you go?", "需要设置细项（如品牌/列可见性），应去哪里？"],
      [
        ["ปุ่ม \"สายอนุมัติ\"", "The \"approval line\" button", "「审批线」按钮"],
        ["หน้ายอดขาย", "The Sales page", "销售页"],
        ["กด \"หน้ากำหนดสิทธิ์เต็ม\"", "Press \"full permissions page\"", "点击「完整权限页」"],
        ["ปุ่มดึงข้อมูลจาก SSO", "The SSO sync button", "SSO 同步按钮"],
      ],
      2,
      ["แผงในผังองค์กรปรับสิทธิ์รายข้อได้เร็ว ถ้าต้องตั้งละเอียด เช่น แบรนด์/คอลัมน์ กด \"หน้ากำหนดสิทธิ์เต็ม\"", "The org panel handles quick per-item changes; for brand/column detail, open the full permissions page.", "组织页面板可快速调单项权限；品牌/列等细项请打开「完整权限页」。"],
    ),
    Q(
      ["กดรูปคนในโฟลเดอร์ร้าน จะเกิดอะไรขึ้น", "What happens when you click a person's photo in a store folder?", "点击门店文件夹中的人物头像会怎样？"],
      [
        ["ส่งข้อความหาคนนั้น", "Sends them a message", "给此人发消息"],
        ["ลบคนนั้นออกจากทีม", "Removes them from the team", "将此人移出团队"],
        ["เปิดยอดขายของร้าน", "Opens the store's sales", "打开门店销售"],
        ["เปิดสิทธิ์ของคนนั้นเลย", "Opens that person's permissions directly", "直接打开此人的权限"],
      ],
      3,
      ["กดโฟลเดอร์เพื่อเปิดดูทีมของร้าน กดรูปคนในโฟลเดอร์ = เปิดสิทธิ์ของคนนั้นเลย", "Clicking the folder opens the team; clicking a person's photo opens their permissions directly.", "点击文件夹打开团队；点击人物头像直接打开其权限。"],
    ),
  ],

  "team-approval-line": [
    Q(
      ["ของในใบโอนจะเริ่มเคลื่อนเมื่อไร", "When do goods on a transfer start moving?", "调拨单上的货物何时开始流转？"],
      [
        ["เมื่อคนในสายอนุมัติของสาขาต้นทางกดอนุมัติ", "When someone on the source branch's approval line approves", "来源门店审批线上的人审批后"],
        ["ทันทีที่สร้างคำขอ", "As soon as the request is created", "申请创建后立即"],
        ["เมื่อปลายทางกดรับ", "When the destination receives", "目的地确认接收时"],
        ["เมื่อเจ้าของบริษัทอนุมัติเท่านั้น", "Only when the company owner approves", "只有公司老板审批后"],
      ],
      0,
      ["ทุกคนสร้างคำขอโอนได้ แต่ของจะเริ่มเคลื่อนเมื่อคนในสายอนุมัติของสาขาต้นทางกดอนุมัติเท่านั้น", "Anyone can request, but goods move only after someone on the source branch's approval line approves.", "任何人都可申请，但只有来源门店审批线上的人审批后货物才流转。"],
    ),
    Q(
      ["ตั้งผู้อนุมัติ \"ตามแบรนด์\" ต่างจาก \"ตามสาขา\" อย่างไร", "How does an approver set \"by brand\" differ from \"by branch\"?", "「按品牌」与「按门店」设置审批人有何不同？"],
      [
        ["ตามแบรนด์ = เฉพาะสาขาเดียว", "By brand = one branch only", "按品牌 = 仅一家门店"],
        ["ตามแบรนด์ = ครอบทุกสาขาของแบรนด์ · ตามสาขา = เฉพาะสาขานั้น (ตั้งทับของแบรนด์ได้)", "By brand covers all its branches; by branch is just that branch (can override brand)", "按品牌覆盖该品牌所有门店；按门店仅限该门店（可覆盖品牌设置）"],
        ["เหมือนกันทุกอย่าง", "They're identical", "完全一样"],
        ["ตามสาขาใช้กับคลังเท่านั้น", "By branch is for warehouses only", "按门店只适用于仓库"],
      ],
      1,
      ["ตามแบรนด์ = ครอบทุกสาขาของแบรนด์ · ตามสาขา = เฉพาะสาขานั้น และตั้งทับของแบรนด์ได้", "By brand covers every branch of the brand; by branch applies to one branch and can override the brand setting.", "按品牌覆盖该品牌所有门店；按门店只针对该门店，可覆盖品牌设置。"],
    ),
    Q(
      ["ถ้ายังไม่ได้ตั้งสายอนุมัติ ระบบใช้อะไรตัดสินว่าใครอนุมัติได้", "If no approval line is set, how does the system decide who can approve?", "如果尚未设置审批线，系统如何决定谁能审批？"],
      [
        ["ไม่มีใครอนุมัติได้", "Nobody can approve", "没人能审批"],
        ["ทุกคนอนุมัติได้", "Everyone can approve", "所有人都能审批"],
        ["ใช้สิทธิ์ \"อนุมัติโอน\" เดิมของแต่ละคนแทน", "Each person's existing \"approve transfer\" permission", "沿用每人原有的「审批调拨」权限"],
        ["เฉพาะคนที่สร้างคำขอ", "Only the requester", "只有申请人"],
      ],
      2,
      ["ถ้ายังไม่ตั้ง ระบบจะใช้สิทธิ์ \"อนุมัติโอน\" เดิมของแต่ละคนแทน", "Without a line, each person's existing \"approve transfer\" permission is used.", "未设置时，系统沿用每人原有的「审批调拨」权限。"],
    ),
    Q(
      ["ทำไมควรเลือกผู้อนุมัติมากกว่า 1 คน", "Why pick more than one approver?", "为什么应选择多于一位审批人？"],
      [
        ["เพื่อให้ต้องอนุมัติ 2 ชั้นทุกใบ", "So every transfer needs two approvals", "让每张单都需两级审批"],
        ["ระบบบังคับ", "The system requires it", "系统强制要求"],
        ["เพื่อให้ได้ค่าคอม", "So they earn commission", "为了拿提成"],
        ["เผื่อคนหลักไม่อยู่ ใบโอนจะไม่ค้าง", "In case the main approver is away, so transfers don't get stuck", "以防主审批人不在，调拨单不会卡住"],
      ],
      3,
      ["เลือกหลายคนได้ เผื่อคนหลักไม่อยู่ ใบโอนจะไม่ค้าง (ตั้งระดับสาขา ติ๊ก \"ใช้เฉพาะรายชื่อนี้\" เพื่อไม่รวมผู้อนุมัติของแบรนด์)", "Multiple approvers cover absences so transfers don't stall. At branch level, tick \"use only this list\" to exclude brand approvers.", "多选审批人可避免主审批人不在时卡单；门店级可勾选「仅用此名单」以排除品牌审批人。"],
    ),
  ],

  "team-staff-performance": [
    Q(
      ["หลายคนเข้ากะพร้อมกัน ยอดขายของบิลจะนับให้ใคร", "Several people share a shift. Whose sales does a bill count toward?", "多人同班时，账单业绩算谁的？"],
      [
        ["พนักงานขายที่บันทึกในบิล", "The salesperson recorded on the bill", "账单上记录的销售员"],
        ["หารเท่ากันทุกคน", "Split equally", "所有人平分"],
        ["คนที่เปิดกะ", "Whoever opened the shift", "开班的人"],
        ["หัวหน้าสาขา", "The branch manager", "店长"],
      ],
      0,
      ["กรณีเข้ากะพร้อมกันหลายคน ยอดจะนับตามพนักงานขายที่บันทึกในบิล จึงต้องเลือกคนขายให้ถูกทุกบิล", "With several on shift, sales count to the salesperson recorded on each bill — so pick it correctly.", "多人同班时按账单上记录的销售员计算业绩，所以每单都要选对销售员。"],
    ),
    Q(
      ["อยากเทียบคนตำแหน่งเดียวกันข้ามสาขา/แบรนด์ ใช้มุมมองใด", "To compare people in the same role across branches/brands, which view?", "想跨门店/品牌比较同岗位人员，用哪个视图？"],
      [
        ["แดชบอร์ด", "Dashboard", "仪表盘"],
        ["ตามตำแหน่ง", "By position", "按岗位"],
        ["ตาราง", "Table", "表格"],
        ["แผนที่", "Map", "地图"],
      ],
      1,
      ["สามมุมมอง: แดชบอร์ด · ตาราง (ละเอียด เรียงได้) · ตามตำแหน่ง (เทียบคนตำแหน่งเดียวกันข้ามสาขา/แบรนด์)", "Three views: dashboard, table, and by position — which compares the same role across branches/brands.", "三个视图：仪表盘 · 表格 · 按岗位（跨门店/品牌比较同岗位）。"],
    ),
    Q(
      ["อยากส่งหน้าผลงานของพนักงานคนหนึ่งให้หัวหน้า ทำอย่างไร", "You want to send one employee's performance page to a manager. How?", "想把某员工的业绩页发给主管，怎么做？"],
      [
        ["ถ่ายรูปหน้าจอทีละส่วน", "Screenshot it piece by piece", "分段截屏"],
        ["พิมพ์ตัวเลขส่งทางแชต", "Type the numbers into chat", "把数字打到聊天里"],
        ["ส่งลิงก์หน้านั้น (มี ?person=)", "Send that page's link (with ?person=)", "发送该页链接（带 ?person=）"],
        ["ส่งออก CSV รายการบิลทั้งหมด", "Export all bills to CSV", "导出全部账单 CSV"],
      ],
      2,
      ["ลิงก์หน้าผลงานรายบุคคล (?person=) ส่งให้หัวหน้าเปิดหน้าเดียวกันได้", "The individual performance link (?person=) opens the same page for your manager.", "个人业绩页链接（?person=）可让主管打开同一页面。"],
    ),
    Q(
      ["อยากเทียบผลงานสองคนแบบละเอียด ควรไปที่ใด", "To compare two people in detail, where should you go?", "想详细比较两人业绩，应去哪里？"],
      [
        ["หน้าสิทธิ์การใช้งาน", "The Permissions page", "权限页"],
        ["หน้านับสต๊อก", "The stock count page", "盘点页"],
        ["หน้าลูกค้า", "The Customers page", "客户页"],
        ["หน้า \"เทียบผล\" เลือกเทียบ \"พนักงานขาย\"", "The Compare page, comparing \"salesperson\"", "「对比」页，选择对比「销售员」"],
      ],
      3,
      ["อยากเทียบสองคนแบบละเอียด ไปหน้า \"เทียบผล\" แล้วเลือกเทียบ \"พนักงานขาย\"", "For detailed two-person comparison, use the Compare page with the \"salesperson\" dimension.", "要详细比较两人，请到「对比」页选择「销售员」维度。"],
    ),
  ],
};
