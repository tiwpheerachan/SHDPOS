import type { T3 } from "../types";
import type { QuizBank, QuizQuestion } from "./types";

// ข้อสอบมาตรฐาน (ดูรูปแบบใน ./types.ts) — หมวด: เริ่มต้นใช้งาน · หน้าขาย · ลูกค้า · ยอดขาย/รายงาน · โอนย้าย · ทีม
const Q = (q: T3, choices: T3[], answer: number, explain: T3): QuizQuestion => ({ q, choices, answer, explain });

export const BANK: QuizBank = {
  // ───────────────────────── เริ่มต้นใช้งาน ─────────────────────────
  "basic-tour": [
    { q: ["อยากลองกดบันทึกส่วนลดจริง ๆ เพื่อฝึก แต่ไม่อยากให้ส่วนลดนั้นใช้ได้จริงที่หน้าร้าน ทำอย่างไร", "You want to practise saving a discount without it going live. How?", "想练习保存折扣但不希望真正生效，怎么办？"], choices: [["บันทึกจริงแล้วค่อยลบทิ้ง", "Save for real, then delete it", "真实保存后再删除"], ["เปิดคู่มือแล้วสลับเป็นโหมด \"พาทำ (ไม่บันทึกจริง)\" แล้วลองทำได้เลย", "Open the guide and switch to \"Practice (not saved)\", then try it", "打开指南切换到「实操（不保存）」后操作"], ["ทำตอนร้านปิด", "Do it after the store closes", "关店后再操作"], ["ขอให้หัวหน้าทำให้ดู", "Ask the manager to do it", "请主管演示"]], answer: 1, explain: ["โหมดพาทำจำลองทุกการบันทึก ไม่มีอะไรเข้าระบบจริง — บันทึกจริงแล้วลบอาจมีลูกค้าใช้ไปก่อนหรือทิ้งประวัติไว้", "Practice mode simulates every save; saving for real then deleting can be used meanwhile and leaves history.", "实操模式仅模拟保存；真实保存再删除可能期间被使用并留下记录。"] },
    { q: ["พนักงานใหม่อ่านภาษาไทยช้า อยากให้คู่มืออ่านให้ฟังระหว่างทำตาม ทำอย่างไร", "A new staff member reads slowly and wants the guide read aloud while following along. How?", "新员工阅读较慢，希望边做边听指南朗读，怎么办？"], choices: [["ขอให้หัวหน้าอ่านให้ฟัง", "Ask the leader to read it", "请组长朗读"], ["กดรูปลำโพง 🔊 ในกล่องคู่มือ ระบบอ่านทุกขั้นตามภาษาที่เลือก", "Tap 🔊 in the guide box — every step is read aloud in the chosen language", "点指南框中的 🔊，按所选语言朗读每步"], ["เปลี่ยนเป็นภาษาอังกฤษ", "Switch to English", "切换为英文"], ["ไม่มีวิธี", "There's no way", "没有办法"]], answer: 1, explain: ["โหมดลำโพงใช้เสียงของเครื่อง ฟรี ปรับความเร็วได้ และจำการตั้งค่าไว้", "Speaker mode uses the device voice — free, adjustable speed, remembered.", "朗读模式使用设备语音，免费、可调语速并记住设置。"] },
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
      ["เช้านี้เปิดหน้าขายแล้วเห็นข้อความ \"ยังไม่ได้เปิดกะ\" พร้อมปุ่มเปิดกะ ลูกค้ายืนรออยู่ ควรทำอย่างไร", "This morning the sell page says \"No shift open\" with an open-shift button, and a customer is waiting. What do you do?", "早上打开收银页显示“未开班”并有开班按钮，顾客在等。怎么办？"],
      [
        ["ขายไปก่อน แล้วค่อยเปิดกะตอนบ่าย", "Sell first, open the shift in the afternoon", "先卖，下午再开班"],
        ["ใช้บัญชีของเพื่อนที่เปิดกะไว้แล้วขายแทน", "Use a colleague's login that has a shift open", "用已开班同事的账号代卖"],
        ["กดเปิดกะให้เรียบร้อยก่อน แล้วจึงเริ่มบิล", "Open the shift first, then start the bill", "先开好班，再开始开单"],
        ["สลับไปสาขาอื่นที่เปิดกะอยู่", "Switch to another branch that has a shift open", "切换到已开班的其他门店"],
      ],
      2,
      ["หน้าขายจะไม่ให้เปิดบิลจนกว่าจะเปิดกะ เพราะทุกบิลผูกกับสาขาและกะ — ใช้บัญชีคนอื่นหรือสาขาอื่นทำให้ยอดและค่าคอมผิดคน", "The sell page won't open a bill without a shift; every bill is tied to a branch and shift. Another login or branch puts sales and commission in the wrong place.", "未开班无法开单，每张单都绑定门店和班次；用别人的账号或其他门店会导致业绩和提成记错。"],
    ),
    Q(
      ["ยิง SN เครื่องที่ลูกค้าเลือกจากตู้โชว์ แล้วขึ้นสีแดง \"SN … ไม่ได้อยู่ที่สาขานี้\" ควรทำอย่างไร", "You scan the SN of the unit the customer picked and get a red \"SN … is not at this branch\". What now?", "扫描顾客挑选机器的 SN，红色提示“SN … 不在本门店”。怎么办？"],
      [
        ["ไม่ขายเครื่องนี้ หยิบเครื่องที่อยู่สาขานี้มาสแกนแทน และแจ้งหัวหน้าตรวจ SN ที่ผิดปกติ", "Don't sell this unit; scan one that belongs to this branch and report the odd SN to a lead", "不卖这台，改扫本店的机器，并请主管核查异常 SN"],
        ["พิมพ์ SN ของเครื่องอื่นที่ผ่านแทน แล้วส่งเครื่องนี้ให้ลูกค้า", "Type another unit's SN that passes and hand over this one", "输入另一台能通过的 SN，把这台交给顾客"],
        ["ขายเป็นสินค้าไม่มี SN", "Sell it as a non-serial item", "当作无 SN 商品卖"],
        ["รีเฟรชหน้าจนกว่าจะผ่าน", "Refresh until it passes", "刷新直到通过"],
      ],
      0,
      ["ระบบบล็อก SN ที่ไม่อยู่สาขานี้เพื่อกันสต๊อก SN เพี้ยน ต้องขายเครื่องที่อยู่สาขาจริงและส่งมอบเครื่องเดียวกับ SN ในบิล", "SNs not at this branch are blocked to keep SN stock correct — sell a unit that's really here and hand over the same unit as on the bill.", "系统拦截不在本店的 SN 以防库存错乱 — 应销售本店实有机器，并交付与单据 SN 相同的机器。"],
    ),
    Q(
      ["การ์ดสินค้าขึ้นป้าย \"หมด\" แต่ลูกค้ายืนยันว่าเห็นของบนชั้น คุณแตะการ์ดแล้วสินค้าเข้าตะกร้าพร้อมคำเตือน ตอนกดชำระจะเกิดอะไรขึ้น", "A card shows \"Out\" but the customer saw one on the shelf. Tapping adds it with a warning. What happens at Pay?", "商品卡显示“缺货”，但顾客说货架上有。点击后加入购物车并有提醒。点收款时会怎样？"],
      [
        ["ขายได้เสมอ เพราะคำเตือนเป็นแค่สีส้ม", "It always sells — the warning is only orange", "总能卖出，提醒只是橙色"],
        ["ระบบสร้างสต๊อกเพิ่มให้อัตโนมัติ", "The system creates stock automatically", "系统自动增加库存"],
        ["ระบบลบสินค้าออกจากตะกร้าเงียบ ๆ", "The item is silently removed", "商品被悄悄移除"],
        ["ระบบกลางจองสต๊อกจริงตอนกดชำระ ถ้าไม่พอจะขึ้น \"สต๊อกที่ขายได้ไม่พอ\" และรับเงินไม่ได้ ต้องให้หัวหน้าตรวจสต๊อก", "The central system reserves real stock at Pay; if short it shows \"Not enough sellable stock\" and payment is blocked — have a lead check the stock", "收款时中央系统实际预留库存，不足会提示“可售库存不足”并无法收款 — 请主管核查库存"],
      ],
      3,
      ["แตะการ์ดหมดได้แต่การจองสต๊อกตอนชำระเป็นตัวตัดสิน ของบนชั้นที่ระบบไม่เห็นอาจยังไม่ได้รับเข้า/รับโอน ต้องแก้ที่สต๊อก ไม่ใช่ฝืนขาย", "Tapping is allowed, but the stock reservation at Pay decides. A shelf item the system doesn't know may not have been received yet — fix the stock, don't force the sale.", "可以点，但收款时的库存预留才决定能否成交。货架上系统不认识的商品可能尚未入库/收调拨 — 应修正库存，而非强行销售。"],
    ),
    Q(
      ["คุณกำลังล็อกอินอยู่ แต่ \"น้อย\" เป็นคนเชียร์และปิดการขายบิลนี้ ต้องทำอะไรก่อนกดชำระ", "You're logged in, but colleague \"Noi\" actually closed this sale. What before Pay?", "你在登录，但实际促成本单的是同事“Noi”。收款前要做什么？"],
      [
        ["ไม่ต้องทำอะไร ระบบแบ่งยอดให้ทุกคนในกะ", "Nothing — sales are shared across the shift", "无需操作，业绩由班次内平分"],
        ["เลือก \"น้อย\" ในช่องพนักงานขาย", "Pick \"Noi\" in the salesperson field", "在销售员栏选择“Noi”"],
        ["ให้น้อยล็อกอินใหม่แล้วสแกนสินค้าใหม่ทั้งหมด", "Make Noi log in and rescan everything", "让 Noi 重新登录并重扫全部商品"],
        ["จดชื่อน้อยไว้ในหมายเหตุ", "Write Noi's name in a note", "在备注里写 Noi 的名字"],
      ],
      1,
      ["ช่องพนักงานขายใช้คิดยอดและค่าคอมรายคน ถ้าไม่เลือก ระบบใส่ชื่อคนที่ล็อกอิน (คุณ) ให้", "The salesperson field drives per-person sales and commission; left empty it defaults to the logged-in person (you).", "销售员栏用于个人业绩和提成；不选则默认登录者（你）。"],
    ),
    Q(
      ["สินค้าที่ลูกค้าเลือกมีป้าย \"ตัวโชว์ เกรด B\" ควรทำอย่างไรก่อนรับเงิน", "The chosen item carries a \"Display unit grade B\" badge. What before payment?", "顾客选的商品带“展示机 B 级”标签。收款前要做什么？"],
      [
        ["ไม่ต้องบอก เพราะราคาเท่ากัน", "Nothing — the price is the same", "不用说，价格一样"],
        ["เปลี่ยนเป็นของแถม 0 บาทเสมอ", "Always make it a 0-price gift", "一律改成 0 元赠品"],
        ["แจ้งสภาพสินค้าให้ลูกค้ารู้และยอมรับก่อนชำระ", "Tell the customer its condition and get agreement before paying", "告知顾客商品状态并征得同意后再收款"],
        ["ลบออกแล้วขายเครื่องใหม่แทนโดยไม่ถาม", "Remove it and sell a new one without asking", "直接删掉换新机，不询问"],
      ],
      2,
      ["ป้ายตัวโชว์/ชำรุด/อะไหล่/ตัวอย่าง = ไม่ใช่ของใหม่ ระบบเตือนให้แจ้งลูกค้าก่อนชำระเสมอ", "Display/damaged/spare/sample badges mean not new — the system reminds you to tell the customer before payment.", "展示机/残次/配件/样品标签表示非全新，系统提醒收款前必须告知顾客。"],
    ),
    Q(
      ["คุณเปิดหน้ารับชำระไปแล้ว ลูกค้าขอเพิ่มเคสอีกชิ้น คุณกดยกเลิก เพิ่มเคส แล้วกดชำระ ขึ้น \"มีรายการรับชำระเดิมค้างอยู่\" (ยังไม่ได้รับเงินเลย) ควรทำอย่างไร", "You opened payment, the customer adds a case, you cancel, add it and press Pay — \"A previous payment is still pending\" (no money taken yet). What now?", "已打开收款，顾客又加一个保护壳，你取消、加入后再点收款，提示“存在未完成的收款”（尚未收款）。怎么办？"],
      [
        ["เปิด \"ตรวจรายการรับชำระ\" ตรวจสถานะ แล้วกด \"ยืนยันว่าไม่ได้รับเงิน / ปลดจอง\" จากนั้นกดชำระใหม่", "Open Checkout recovery, check the status, \"Confirm not paid / release\", then Pay again", "打开“收款核查”查看状态，点“确认未收款 / 释放预留”，再重新收款"],
        ["ล้างข้อมูลเบราว์เซอร์", "Clear browser data", "清除浏览器数据"],
        ["ขายเคสเป็นอีกบิลโดยใช้เครื่องอื่น", "Sell the case on another till", "在另一台收银机单独卖保护壳"],
        ["รับเงินลูกค้าก่อน แล้วค่อยแก้ทีหลัง", "Take the money first and sort it out later", "先收钱，之后再处理"],
      ],
      0,
      ["ระบบกันเก็บเงินซ้ำจากรายการจองเดิม ต้องตรวจที่ศูนย์ตรวจสอบก่อน ถ้ายังไม่ได้รับเงินจริงจึงปลดจองได้", "The system prevents a double charge from the earlier reservation; check recovery first and release only if no money was actually taken.", "系统防止原预留被重复收款；须先在核查中心检查，确实未收款才可释放。"],
    ),
    Q(
      ["กดยืนยันรับเงินแล้ว แผงใบเสร็จขึ้น \"พิมพ์ไม่สำเร็จ\" ควรทำอย่างไร", "After confirming payment, the receipt panel shows \"Print failed\". What do you do?", "确认收款后，小票面板显示“打印失败”。怎么办？"],
      [
        ["ยกเลิกบิลแล้วขายใหม่", "Void the bill and sell again", "作废后重新销售"],
        ["บิลบันทึกแล้ว — ตรวจเครื่องพิมพ์แล้วกดพิมพ์ใหม่ หรือพิมพ์ซ้ำจากรายการบิล ห้ามขายซ้ำ", "The bill is saved — check the printer and print again or reprint from the bill list; never sell twice", "单据已保存 — 检查打印机后重打或在账单列表补打，切勿重复销售"],
        ["ให้ลูกค้าจ่ายเงินอีกครั้ง", "Ask the customer to pay again", "让顾客再付一次"],
        ["ปิดหน้าจอแล้วเปิดใหม่ บิลจะหายไป", "Close and reopen; the bill disappears", "关闭再打开，单据会消失"],
      ],
      1,
      ["การพิมพ์แยกจากการขาย พิมพ์ไม่ออกไม่ทำให้บิลล้ม ขายซ้ำ = ลูกค้าจ่ายสองครั้งและสต๊อกตัดสองครั้ง", "Printing is separate from the sale; a failed print doesn't undo the bill. Selling again means double charge and double stock deduction.", "打印与销售分离，打印失败不影响单据；重复销售 = 顾客付两次、库存扣两次。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนการเปิดบิลขาย 1 ใบให้ถูกต้อง", "Put the steps of one sale in order", "请将一笔销售的步骤排序"],
      items: [
        ["ตรวจสาขาและเปิดกะ", "Check the branch and open the shift", "确认门店并开班"],
        ["สแกน/ค้นสินค้าลงตะกร้า และสแกน SN ให้ครบ", "Scan/search items into the cart and scan all SNs", "扫码/搜索商品加入购物车并扫满 SN"],
        ["เลือกพนักงานขายและผูกลูกค้า", "Pick the salesperson and link the customer", "选择销售员并绑定客户"],
        ["ใส่ส่วนลด/โปร แล้วแจ้งยอดสุทธิกับลูกค้า", "Apply discounts/promos and tell the customer the net total", "使用折扣/促销并告知顾客实付金额"],
        ["กดชำระ รับเงิน ตรวจเงินเข้า แล้วกดยืนยัน", "Press Pay, take payment, verify funds, then Confirm", "点收款、收款、核实到账后确认"],
        ["พิมพ์ใบเสร็จ แล้วกด \"ขายใหม่\"", "Print the receipt, then \"New sale\"", "打印小票，然后点“新订单”"],
      ],
      explain: ["ต้องตรวจสาขา/กะก่อนจึงเปิดบิลได้ ข้อมูลในตะกร้า (SN คนขาย ลูกค้า ส่วนลด) ต้องครบก่อนกดชำระ เพราะหลังรับเงินแก้ไม่ได้", "Branch/shift come first; everything in the cart (SN, salesperson, customer, discounts) must be complete before Pay, because it can't be changed after payment.", "必须先确认门店/班次才能开单；购物车信息（SN、销售员、客户、折扣）须在收款前完成，收款后无法修改。"],
    },
  ],
  "pos-customer-points": [
    Q(
      ["ลูกค้าบอกชื่อ \"สมชาย\" ค้นแล้วเจอ \"สมชาย\" 3 คน ควรทำอย่างไร", "The customer says \"Somchai\" and the search shows three Somchais. What do you do?", "顾客说叫“Somchai”，搜索出 3 个同名。怎么办？"],
      [
        ["เลือกคนแรกในรายการ", "Pick the first one", "选第一个"],
        ["ขอเบอร์โทร แล้วทวนเบอร์ 4 ตัวท้ายกับรายชื่อก่อนเลือก", "Ask for the phone and match the last 4 digits before picking", "询问电话，核对后 4 位再选择"],
        ["สร้างลูกค้าใหม่อีกคนให้ไม่สับสน", "Create a new customer to avoid confusion", "再新建一个避免混淆"],
        ["เลือกคนที่มีแต้มมากที่สุด", "Pick the one with the most points", "选积分最多的"],
      ],
      1,
      ["ชื่อซ้ำกันได้ เบอร์แม่นกว่า — ผูกผิดคน แต้มและประวัติไปอยู่กับคนอื่น", "Names repeat; phones are precise. The wrong person gets the points and history.", "姓名会重复，电话更准确；绑错人积分和记录都会给别人。"],
    ),
    Q(
      ["ค้นเบอร์ 0891112222 ไม่เจอ ลูกค้ายืนยันว่าไม่เคยสมัคร ขั้นตอนที่ถูกคือ", "Searching 0891112222 finds nothing, and the customer has never signed up. The right steps are:", "搜索 0891112222 无结果，顾客确认从未注册。正确做法是："],
      [
        ["ปิดหน้าต่าง แล้วขายแบบไม่มีลูกค้า", "Close the sheet and sell without a customer", "关闭窗口，不绑定客户直接卖"],
        ["ไปสร้างที่หลังบ้านเท่านั้น", "Create them only in the back office", "只能去后台创建"],
        ["พิมพ์ชื่อลงช่องค้นหาแทนแล้วรอ", "Type the name in the search box and wait", "改在搜索框输入姓名然后等待"],
        ["กด \"สร้างลูกค้าใหม่ “0891112222”\" (เบอร์ถูกเติมให้) กรอกชื่อ แล้ว \"บันทึกและเลือก\"", "Tap \"Create new customer “0891112222”\" (phone prefilled), enter the name, then \"Save & select\"", "点“创建新客户“0891112222””（电话已填入），填写姓名后“保存并选择”"],
      ],
      3,
      ["คำค้นที่เป็นตัวเลขถูกเติมลงช่องเบอร์ให้อัตโนมัติ เหลือแค่กรอกชื่อ (ช่องบังคับ) แล้วบันทึก ลูกค้าถูกผูกกับบิลทันที", "A numeric search term is prefilled into Phone; just add the required name and save — the customer is linked immediately.", "数字搜索词会自动填入电话，只需填写必填的姓名并保存，客户即绑定到本单。"],
    ),
    Q(
      ["ลูกค้าใหม่ไม่ยอมให้อีเมลและวันเกิด จะสร้างสมาชิกได้ไหม", "A new customer won't give email or birthday. Can you still create them?", "新顾客不愿提供邮箱和生日，还能创建会员吗？"],
      [
        ["ได้ — ช่องบังคับมีแค่ชื่อ แต่ควรขอเบอร์ไว้ค้นครั้งหน้า", "Yes — only the name is required, but do ask for a phone for next time", "可以 — 只有姓名必填，但应留电话方便下次查找"],
        ["ไม่ได้ ทุกช่องบังคับ", "No, every field is required", "不行，所有字段必填"],
        ["ได้ แต่ต้องใส่เลขผู้เสียภาษีแทน", "Yes, but a tax ID is then required", "可以，但必须改填税号"],
        ["ได้ เฉพาะเมื่อหัวหน้าอนุมัติ", "Only with supervisor approval", "需主管批准才行"],
      ],
      0,
      ["ฟอร์มบังคับแค่ชื่อ อีเมล วันเกิด และเลขภาษีไม่บังคับ — วันเกิดมีไว้ให้ได้แต้มพิเศษวันเกิด", "Only the name is required; email, birthday and tax ID are optional — the birthday enables birthday points.", "仅姓名必填；邮箱、生日、税号为选填 — 填生日可获生日积分。"],
    ),
    Q(
      ["บิลยอด 350 บาท ลูกค้ามี 1,000 แต้ม อยากใช้แต้มจ่ายทั้งหมด ระบบจะให้ใช้ได้สูงสุดกี่แต้ม", "The bill is 350 baht and the customer has 1,000 points and wants to pay it all with points. What's the maximum?", "账单 350 泰铢，顾客有 1,000 积分想全部用积分付。最多能用多少？"],
      [
        ["1,000 แต้ม", "1,000 points", "1,000 分"],
        ["350 แต้ม บิลเป็น 0 บาท", "350 points, bill becomes 0", "350 分，账单为 0"],
        ["349 แต้ม — ต้องเหลือให้จ่ายอย่างน้อย 1 บาท", "349 points — at least 1 baht must remain to pay", "349 分 — 至少要留 1 泰铢支付"],
        ["ใช้แต้มกับบิลต่ำกว่า 500 บาทไม่ได้", "Points can't be used under 500 baht", "低于 500 泰铢不能用积分"],
      ],
      2,
      ["1 แต้ม = 1 บาท และระบบไม่รับบิลยอด 0 ปุ่ม \"ใช้แต้ม\" จึงใส่ให้สูงสุดเท่ายอดลบ 1 บาท", "1 point = 1 baht and zero-total bills aren't accepted, so \"Use points\" fills the total minus 1 baht.", "1 分 = 1 泰铢，且系统不接受 0 元账单，因此“使用积分”最多填到总额减 1 泰铢。"],
    ),
    Q(
      ["ใต้ชื่อลูกค้าขึ้นตัวแดง \"หมดอายุ 200 แต้ม · 15 ธ.ค.\" ควรทำอย่างไร", "Under the customer's name you see red \"expires 200 pts · 15 Dec\". What's best?", "客户名下出现红字“到期 200 分 · 12月15日”。最好怎么做？"],
      [
        ["ไม่ต้องบอก เดี๋ยวลูกค้าเสียใจ", "Say nothing so they're not upset", "不说，免得顾客难过"],
        ["แนะนำให้ลูกค้าใช้แต้มที่ใกล้หมดอายุกับบิลนี้", "Suggest using the expiring points on this bill", "建议顾客在本单使用即将到期的积分"],
        ["โอนแต้มให้ลูกค้าคนอื่น", "Transfer the points to another customer", "把积分转给其他顾客"],
        ["ขอให้หัวหน้าขยายวันหมดอายุทุกครั้ง", "Always ask a lead to extend the expiry", "每次都请主管延期"],
      ],
      1,
      ["แถบแต้มบอกแต้มที่จะหมดใน 30 วันเพื่อให้พนักงานชวนใช้ก่อน ลูกค้าได้ประโยชน์และประทับใจ", "The bar flags points expiring within 30 days so staff can suggest using them — the customer benefits.", "积分栏标出 30 天内到期的积分，方便员工提醒使用，顾客受益。"],
    ),
    Q(
      ["ลูกค้าบอกว่าเป็นสมาชิกอยู่แล้ว แต่ค้นเบอร์ปัจจุบันไม่เจอ (อาจสมัครด้วยเบอร์เก่า) ควรทำอย่างไรก่อนสร้างใหม่", "The customer says they're a member, but their current phone isn't found (maybe an old number). What first?", "顾客说已是会员，但查不到现在的电话（可能用旧号注册）。新建前应先做什么？"],
      [
        ["ค้นด้วยชื่อหรือรหัสสมาชิกก่อน เจอแล้วใช้รายเดิม", "Search by name or member code first; use the existing record if found", "先按姓名或会员号搜索，找到就用原记录"],
        ["สร้างใหม่ทันที แต้มจะรวมกันเอง", "Create a new one; points merge automatically", "直接新建，积分会自动合并"],
        ["บอกลูกค้าว่าไม่มีสมาชิกในระบบ", "Tell them they're not in the system", "告诉顾客系统里没有"],
        ["ใช้บัญชีของคนในครอบครัวแทน", "Use a family member's account", "用家人的账户代替"],
      ],
      0,
      ["หน้าร้านไม่บล็อกการสร้างซ้ำ ถ้าสร้างใหม่แต้มจะแตกเป็น 2 บัญชี — ค้นด้วยชื่อ/รหัสสมาชิกก่อน ถ้าซ้ำแล้วให้หัวหน้ารวมรายชื่อที่หลังบ้าน", "The POS doesn't block duplicates; a new record splits the points. Search by name/member code first; duplicates must be merged by a lead in the back office.", "收银端不拦截重复，新建会让积分分散。先按姓名/会员号查；重复的需主管在后台合并。"],
    ),
    Q(
      ["ขายเสร็จแล้วเพิ่งนึกได้ว่าลืมผูกลูกค้า ลูกค้าถามหาแต้ม บทเรียนที่ถูกคือข้อใด", "After the sale you realise you forgot to link the customer and they ask about points. What's the right lesson?", "成交后才想起忘了绑定客户，顾客问积分。正确的结论是？"],
      [
        ["แต้มจะเข้าเองภายในวันนั้น", "Points will arrive later that day anyway", "积分当天会自动到账"],
        ["ยกเลิกบิลแล้วขายใหม่ได้ทุกครั้งโดยไม่ต้องถาม", "Just void and resell any time without asking", "随时作废重开即可，无需询问"],
        ["ให้แต้มลูกค้าด้วยการลดราคาบิลถัดไปเอง", "Compensate by discounting their next bill yourself", "自己在下单打折补偿"],
        ["ต้องผูกลูกค้าก่อนกดชำระ แต้มไม่เข้าอัตโนมัติหลังขาย — แจ้งหัวหน้าเพื่อดำเนินการต่อ", "Link before Pay; points aren't added automatically afterwards — tell a supervisor how to proceed", "必须在收款前绑定，事后不会自动加积分 — 请主管处理"],
      ],
      3,
      ["แต้มคิดตอนบันทึกบิลกับลูกค้าที่ผูกไว้ ฝึกถามเบอร์ก่อนกดชำระทุกบิล เรื่องที่ผิดพลาดแล้วให้หัวหน้าตัดสินใจ", "Points are calculated when the bill is saved with the linked customer. Ask for the phone before Pay every time; let a supervisor handle mistakes.", "积分在保存单据时按绑定客户计算。每单收款前先问电话；出错交由主管处理。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนผูกลูกค้าและใช้แต้มในบิล", "Order the steps to link a customer and use points", "将绑定客户并使用积分的步骤排序"],
      items: [
        ["กด \"เลือก / สร้างลูกค้า\" แล้วค้นด้วยเบอร์โทร", "Tap \"Select / create customer\" and search by phone", "点“选择/创建客户”并按电话搜索"],
        ["เจอ → แตะเลือก / ไม่เจอ → สร้างลูกค้าใหม่", "Found → tap to select / not found → create", "找到 → 点选 / 找不到 → 新建"],
        ["ตรวจแต้ม ระดับ และแต้มใกล้หมดอายุ", "Check points, tier and expiring points", "查看积分、等级及即将到期积分"],
        ["กด \"ใช้แต้ม\" ปรับจำนวนตามที่ลูกค้าต้องการ", "Tap \"Use points\" and adjust the amount", "点“使用积分”并调整数量"],
        ["ชำระเงินสำเร็จ → แต้มถูกหัก/ได้แต้มใหม่", "Payment succeeds → points deducted / earned", "付款成功 → 扣除/获得积分"],
      ],
      explain: ["ต้องผูกลูกค้าก่อนถึงจะเห็นแต้มและใช้แต้มได้ และแต้มเปลี่ยนจริงเมื่อชำระสำเร็จเท่านั้น", "You must link the customer before you can see and use points, and points only change once payment succeeds.", "必须先绑定客户才能看到和使用积分，积分仅在付款成功后才真正变动。"],
    },
  ],
  "pos-payment": [
    Q(
      ["ลูกค้าโชว์หน้าจอ \"โอนสำเร็จ\" พร้อมเพย์ แต่แอปธนาคารร้านยังไม่เห็นเงินเข้า ควรทำอย่างไร", "The customer shows a PromptPay \"transfer successful\" screen, but the shop's bank app shows nothing. What do you do?", "顾客出示 PromptPay“转账成功”画面，但门店银行 App 未到账。怎么办？"],
      [
        ["ติ๊กยืนยันแล้วบันทึกไปก่อน เดี๋ยวเงินก็เข้า", "Tick and record it; the money will come", "先勾选记录，钱迟早会到"],
        ["ให้ลูกค้าโอนซ้ำอีกครั้งทันที", "Ask the customer to transfer again right away", "让顾客立即再转一次"],
        ["ยังไม่ติ๊ก — ตรวจชื่อผู้รับ/ยอด/เวลาในสลิป เช็กแอปร้านอีกครั้ง ถ้ายังไม่เข้าให้หัวหน้าช่วยตรวจหรือเปลี่ยนช่องทาง", "Don't tick yet — check payee/amount/time on the slip, re-check the shop app; if still nothing, ask a supervisor or use another method", "先不勾选 — 核对凭证收款人/金额/时间，再查门店 App；仍未到账请主管协助或换方式"],
        ["ยกเลิกบิลทันที", "Void the bill immediately", "立即作废账单"],
      ],
      2,
      ["การติ๊กคือคุณรับรองเองว่าเห็นเงินเข้า ระบบไม่ได้เช็กธนาคารให้ ถ้าบันทึกทั้งที่เงินไม่เข้า ร้านเสียเงินและชื่อคุณเป็นผู้ยืนยัน · ให้โอนซ้ำก่อนตรวจอาจทำให้ลูกค้าจ่ายสองครั้ง", "The tick is your own confirmation; the system doesn't check the bank. Recording unpaid money costs the shop under your name. Asking for a second transfer before checking may double-charge.", "勾选是你本人确认到账，系统不查银行；未到账就记录会让门店损失且由你负责。未核实就让顾客重转可能导致重复付款。"],
    ),
    Q(
      ["บิล 30,000 บาท ลูกค้าจ่ายบัตร 20,000 ที่เหลือโอน ทำอย่างไรถูกต้อง", "A 30,000 bill: 20,000 by card, the rest by transfer. What's correct?", "30,000 泰铢账单：刷卡 20,000，其余转账。正确做法？"],
      [
        ["เลือกบัตร แก้จำนวนเป็น 20,000 กรอกข้อมูลแล้วเพิ่ม → เลือกโอนเงิน ระบบใส่ 10,000 ให้ → ตรวจเงินเข้าแล้วเพิ่ม → ยอดค้าง 0 จึงยืนยัน", "Card, change amount to 20,000, fill details, Add → Transfer, 10,000 is filled → verify, Add → confirm at 0 remaining", "选刷卡，金额改为 20,000，填写后添加 → 选转账，自动填 10,000 → 核实后添加 → 待付为 0 再确认"],
        ["บันทึกบัตร 30,000 แล้วจดหมายเหตุว่าโอน 10,000", "Record 30,000 by card and note the transfer", "记录刷卡 30,000，备注转账 10,000"],
        ["แยกเป็น 2 บิล", "Split into two bills", "拆成两张单"],
        ["บันทึกโอนทั้งหมด 30,000", "Record the whole 30,000 as transfer", "全部记为转账 30,000"],
      ],
      0,
      ["หน้ารับชำระรองรับแบ่งจ่าย บันทึกแต่ละช่องทางตามจริง ยอดแยกช่องทางในกะและการเงินจึงถูก", "Split payment is supported; record each method as it really happened so shift and finance breakdowns are right.", "支持分开付款；按实际记录每种方式，班次和财务分类才正确。"],
    ),
    Q(
      ["ลูกค้ารูดบัตรที่เครื่อง EDC ธนาคาร A แต่คุณเลือกเครื่อง EDC ธนาคาร B ในระบบ ผลคืออะไร", "The card was swiped on bank A's EDC but you picked bank B's terminal. What's the impact?", "顾客在 A 银行 EDC 刷卡，你却选了 B 银行终端。有何影响？"],
      [
        ["ไม่มีผล เลือกเครื่องไหนก็ได้", "None — any terminal will do", "没影响，选哪台都行"],
        ["ลูกค้าได้แต้มน้อยลง", "The customer earns fewer points", "顾客积分变少"],
        ["ใบเสร็จพิมพ์ไม่ออก", "The receipt won't print", "小票无法打印"],
        ["ค่าธรรมเนียมบัตร (MDR) และการกระทบยอดรายเครื่องกับธนาคารผิด", "Card fees (MDR) and per-terminal bank reconciliation go wrong", "刷卡手续费（MDR）和按终端对账出错"],
      ],
      3,
      ["เครื่อง EDC ผูกกับอัตรา MDR และยอดที่ธนาคารโอนเข้า เลือกผิดเครื่อง ฝ่ายการเงินกระทบยอดไม่ตรง", "Each terminal ties to an MDR rate and the bank's settlement; the wrong one breaks finance reconciliation.", "每台 EDC 对应 MDR 费率和银行结算，选错会导致财务对账不符。"],
    ),
    Q(
      ["กรอกเลขอ้างอิงแล้ว จำนวนเงินถูก แต่ปุ่ม \"เพิ่มช่องทาง\" ยังกดไม่ได้ (จ่ายโอนเงิน) สาเหตุที่น่าจะเป็นที่สุด", "Reference entered, amount right, but \"Add payment\" is still disabled (bank transfer). Most likely cause?", "已填参考号、金额正确，但“添加付款”仍不可点（转账）。最可能原因？"],
      [
        ["ยังไม่ได้เลือกพนักงานขาย", "No salesperson selected", "未选销售员"],
        ["ยังไม่ได้ติ๊ก \"ตรวจสอบแล้วว่ารายการรับชำระนี้สำเร็จ\"", "The \"I verified this payment succeeded\" box isn't ticked", "未勾选“已核实收款成功”"],
        ["ลูกค้ายังไม่มีแต้ม", "The customer has no points", "顾客没有积分"],
        ["ต้องปิดกะก่อน", "The shift must be closed first", "必须先关班"],
      ],
      1,
      ["\"เพิ่มช่องทาง\" ต้องมีทั้งเลขอ้างอิง (หรือเลขอนุมัติ) และติ๊กยืนยัน และจำนวนต้องไม่เกินยอดค้าง", "\"Add payment\" needs a reference (or approval code) and the tick, and the amount can't exceed the remaining.", "“添加付款”需要参考号（或授权码）和勾选，且金额不能超过待付。"],
    ),
    Q(
      ["ระบบจริง: กดเพิ่มช่องทางไปแล้วเพิ่งเห็นว่าเลือก \"บัตรเครดิต\" ทั้งที่ลูกค้าโอนเงิน ควรทำอย่างไร", "Live system: after adding, you notice you chose \"Credit card\" but the customer transferred. What now?", "正式系统：添加后才发现选了“信用卡”，顾客实际是转账。怎么办？"],
      [
        ["กดถังขยะลบเอง แล้วบันทึกใหม่", "Delete it with the trash icon and re-add", "点垃圾桶删除后重新添加"],
        ["เพิ่มรายการโอนซ้ำอีกรายการ", "Add another transfer entry on top", "再加一笔转账"],
        ["ลบเองไม่ได้ — แจ้งหัวหน้าตรวจแก้ ห้ามเก็บเงินเพิ่ม", "You can't delete it — ask a supervisor to review; never collect more", "无法自行删除 — 请主管核查，切勿多收"],
        ["ปล่อยไว้ ไม่มีผลอะไร", "Leave it; nothing matters", "不管它，没影响"],
      ],
      2,
      ["ในโหมดจริง รายการรับชำระที่บันทึกแล้วลบเองไม่ได้ ต้องให้หัวหน้าตรวจ จึงต้องเลือกช่องทางให้ถูกก่อนกดเพิ่ม", "In live mode recorded payments can't be deleted by staff; a supervisor must review — choose the method carefully before Add.", "正式模式下已记录的付款员工无法删除，须主管核查 — 添加前务必选对方式。"],
    ),
    Q(
      ["บันทึกบัตรไปแล้ว 1 รายการ (ยังเหลือยอดโอน) แล้วหน้าจอปิดไปเพราะเผลอกด ควรทำอย่างไร", "One card payment is recorded (transfer still due) when the window closes by accident. What now?", "已记录一笔刷卡（尚欠转账部分），窗口不小心关闭。怎么办？"],
      [
        ["กดชำระเงินใหม่กับตะกร้าเดิม รายการบัตรที่บันทึกไว้จะกลับมา แล้วเก็บเฉพาะยอดที่เหลือ", "Press Pay again with the same cart; the recorded card payment returns — collect only the remainder", "用同一购物车再点收款，已记录的刷卡会恢复，只收剩余部分"],
        ["ให้ลูกค้ารูดบัตรใหม่ทั้งหมด", "Have the customer swipe the full amount again", "让顾客重新刷全额"],
        ["ล้างตะกร้าแล้วเริ่มบิลใหม่", "Clear the cart and start over", "清空购物车重开"],
        ["ยกเลิกบิลแล้วขายใหม่", "Void and resell", "作废后重新销售"],
      ],
      0,
      ["ระบบจำรายการรับชำระที่บันทึกแล้วของ checkout เดิมไว้ เปิดใหม่จะกลับมาครบ เก็บเงินซ้ำ = ลูกค้าจ่ายสองครั้ง", "Recorded payments for that checkout are remembered and restored on reopen; charging again means paying twice.", "该结账的已记录付款会被保存并在重新打开时恢复；再收一次 = 顾客付两次。"],
    ),
    Q(
      ["ลูกค้าต้องการผ่อน 10 เดือน แต่การ์ดเครื่อง EDC ที่รองรับผ่อนแสดงแค่ 3/6 เดือน ควรทำอย่างไร", "The customer wants a 10-month plan but the installment terminals only list 3/6 months. What do you do?", "顾客想分 10 期，但支持分期的 EDC 只显示 3/6 期。怎么办？"],
      [
        ["เลือก 6 เดือนในระบบ แต่รูดผ่อน 10 เดือนที่เครื่อง", "Record 6 months but swipe 10 on the terminal", "系统选 6 期，刷卡机刷 10 期"],
        ["บันทึกเป็นบัตรเครดิตธรรมดา", "Record it as a normal credit card", "记成普通信用卡"],
        ["พิมพ์ 10 ลงหมายเหตุ", "Type 10 in a note", "在备注里写 10"],
        ["แจ้งลูกค้าว่าเครื่องสาขานี้ไม่รองรับ 10 เดือน เสนอแผนที่มี หรือแจ้งฝ่ายการเงินเพิ่มแผน", "Tell the customer this branch's terminals don't offer 10 months; offer the available plans or ask finance to add one", "告知顾客本店终端不支持 10 期，提供现有方案或请财务增加"],
      ],
      3,
      ["แผนผ่อนผูกกับเครื่อง EDC ในทะเบียน บันทึกไม่ตรงกับที่รูดจริง = กระทบยอดกับธนาคารผิด", "Installment plans belong to registered terminals; recording something different from the actual swipe breaks reconciliation.", "分期方案绑定登记的 EDC；记录与实际刷卡不符会导致对账错误。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนรับชำระด้วยบัตรผ่านเครื่อง EDC", "Order the steps for a card payment via EDC", "将通过 EDC 刷卡收款的步骤排序"],
      items: [
        ["เลือกช่องทาง \"บัตรเครดิต\"", "Choose \"Credit card\"", "选择“信用卡”"],
        ["เลือกเครื่อง EDC ที่รูดจริง", "Pick the terminal actually used", "选择实际刷卡的 EDC"],
        ["กรอกเลขบัตร 4 ตัวท้ายและเลขอนุมัติจากสลิป", "Enter the last 4 digits and approval code from the slip", "按签购单填写卡号后 4 位和授权码"],
        ["ติ๊กยืนยันว่ารายการสำเร็จ แล้วกด \"เพิ่มช่องทาง\"", "Tick verified, then \"Add payment\"", "勾选已核实，再点“添加付款”"],
        ["ยอดค้างเป็น 0 แล้วกดยืนยันปิดบิล", "Remaining is 0 → confirm the bill", "待付为 0 → 确认结单"],
      ],
      explain: ["ข้อมูลเครื่องและสลิปต้องครบก่อนติ๊กยืนยัน และปุ่มยืนยันกดได้เมื่อยอดค้างเป็น 0 เท่านั้น", "Terminal and slip details come before the verification tick, and Confirm only works when nothing remains.", "终端与签购单信息须在勾选前填好，且仅当待付为 0 时才能确认。"],
    },
  ],
  "pos-discount": [
    Q(
      ["ลูกค้าขอส่วนลด 8% แต่สิทธิ์ของคุณคือ 5% และสินค้านี้ไม่มีโปรตั้งไว้ ควรทำอย่างไร", "The customer asks for 8% off, your limit is 5%, and there's no preset promo. What do you do?", "顾客要 8% 折扣，你的权限是 5%，且无预设促销。怎么办？"],
      [
        ["ใส่ 5% สองครั้ง (รายการ + ท้ายบิล) ให้รวมเป็น 8%", "Apply 5% twice (item + bill) to reach 8%", "单品 5% + 整单 5% 凑够 8%"],
        ["กรอก 8% แล้วกด \"ขออนุมัติ\" ให้หัวหน้าที่ระดับถึงกรอก PIN ของตัวเอง", "Enter 8% and press \"Approval\" so an eligible supervisor enters their own PIN", "输入 8% 后点“审批”，由有权主管本人输入 PIN"],
        ["ลดราคาสินค้าโดยแก้ราคาขาย", "Lower the product price itself", "直接改商品售价"],
        ["ปฏิเสธลูกค้าทันที ระบบไม่รองรับ", "Refuse — the system can't do it", "直接拒绝，系统不支持"],
      ],
      1,
      ["เกินเพดาน ระบบเปลี่ยนปุ่มเป็นขออนุมัติ 8% อยู่ในช่วงที่หัวหน้าขึ้นไปอนุมัติได้ · การแตกส่วนลดเพื่อเลี่ยงเพดานคือการหลบการอนุมัติ ตรวจย้อนได้", "Above your limit the button becomes an approval request; 8% is within supervisor range. Splitting discounts to dodge the limit is evading approval and is traceable.", "超出上限时按钮变为申请审批，8% 在主管可批范围内。拆分折扣规避上限属于逃避审批，可被追溯。"],
    ),
    Q(
      ["ลูกค้าองค์กรขอส่วนลด 25% สำหรับซื้อจำนวนมาก ใครอนุมัติได้", "A corporate buyer wants 25% off a bulk order. Who can approve?", "企业客户批量购买要 25% 折扣，谁能审批？"],
      [
        ["หัวหน้าสาขาทุกคน", "Any supervisor", "任何主管"],
        ["พนักงานที่อายุงานมากที่สุด", "The most senior staff member", "工龄最长的员工"],
        ["ลูกค้าเอง", "The customer", "顾客本人"],
        ["ระดับ HQ ขึ้นไป (เกิน 20%)", "HQ level or above (over 20%)", "总部级及以上（超过 20%）"],
      ],
      3,
      ["ระดับผู้อนุมัติตามขนาดส่วนลด: ไม่เกิน 10% หัวหน้า · ไม่เกิน 20% ผู้จัดการ · เกิน 20% HQ", "Approver level by size: ≤10% supervisor · ≤20% manager · over 20% HQ.", "审批级别按折扣大小：≤10% 主管 · ≤20% 经理 · >20% 总部。"],
    ),
    Q(
      ["ปุ่ม % ของบรรทัดสินค้ามีจุดสีม่วง หมายความว่าอะไร และควรทำอะไรก่อน", "The % button on a line has a purple dot. What does it mean and what first?", "行上的 % 按钮有紫点，是什么意思？应先做什么？"],
      [
        ["มีส่วนลดที่หลังบ้านตั้งไว้ให้สินค้านี้ — กดแล้วใช้จากแท็บ \"ส่วนลดที่ตั้งไว้\" ก่อนกำหนดเอง", "A preset discount exists for this item — use it from \"Preset discounts\" before any custom discount", "后台为该商品设了预设折扣 — 先在“预设折扣”页使用，再考虑自定义"],
        ["สินค้านี้ห้ามลดราคา", "This item can't be discounted", "该商品禁止打折"],
        ["คุณถูกระงับสิทธิ์ส่วนลด", "Your discount right is suspended", "你的折扣权限被停用"],
        ["สต๊อกใกล้หมด", "Stock is low", "库存不足"],
      ],
      0,
      ["โปรที่ตั้งไว้ผ่านการอนุมัติแล้วและรายงานแยกแคมเปญได้ ใช้ก่อนส่วนลดกดเองเสมอ", "Preset promos are pre-approved and reported per campaign — always use them before manual discounts.", "预设促销已获批且可按活动统计，务必优先于手动折扣使用。"],
    ),
    Q(
      ["หัวหน้าออกไปพักและโทรมาบอก PIN ให้คุณกดอนุมัติส่วนลดเอง ควรทำอย่างไร", "The supervisor is on break and phones you their PIN to approve the discount yourself. What do you do?", "主管在休息，电话告诉你 PIN 让你自己审批。怎么办？"],
      [
        ["กดเลย เพราะหัวหน้าอนุญาตแล้ว", "Enter it — they agreed", "直接输，主管已同意"],
        ["กดได้ถ้าส่วนลดไม่เกิน 10%", "Fine if it's 10% or less", "不超过 10% 就可以"],
        ["ไม่กด PIN แทน — รอหัวหน้า หรือให้ผู้มีสิทธิ์คนอื่นในสาขากรอกเอง", "Don't enter it — wait, or have another eligible approver at the branch enter their own", "不代输 — 等主管，或请本店其他有权人员本人输入"],
        ["ใช้ PIN ของตัวเองแทน", "Use your own PIN instead", "用自己的 PIN"],
      ],
      2,
      ["ระบบบันทึกชื่อผู้อนุมัติไว้ตรวจย้อน การกด PIN แทนทำให้หลักฐานผิดคน และผู้ขออนุมัติเองถูกตัดออกจากรายชื่อผู้อนุมัติอยู่แล้ว", "Approvals are logged by approver; entering someone else's PIN falsifies the record, and the requester can never approve themselves.", "系统按审批人记录；代输 PIN 会造成记录失真，且申请人本身不在审批人名单中。"],
    ),
    Q(
      ["คุณเป็นหัวหน้า เพดาน 10% ลูกค้าขอลด 500 บาทจากสินค้า 4,000 บาท จะเกิดอะไรขึ้น", "You're a supervisor with a 10% limit. The customer wants 500 off a 4,000 item. What happens?", "你是主管，上限 10%。顾客要在 4,000 的商品上减 500。会怎样？"],
      [
        ["ใส่ได้เลย เพราะกรอกเป็นบาท ไม่ใช่ %", "Applies directly — it's an amount, not a %", "可直接用，因为是金额不是 %"],
        ["เท่ากับ 12.5% เกินเพดาน — ต้องขออนุมัติจากผู้จัดการขึ้นไป", "It's 12.5%, above the limit — needs manager-level approval", "相当于 12.5%，超出上限 — 需经理及以上审批"],
        ["ระบบลดให้ 400 บาทอัตโนมัติ", "It auto-reduces to 400", "系统自动改为 400"],
        ["ระบบไม่ให้ลดเป็นบาท", "Amount discounts aren't allowed", "不允许按金额打折"],
      ],
      1,
      ["ส่วนลดเป็นบาทถูกแปลงเป็น % เพื่อเทียบเพดาน 500/4,000 = 12.5% อยู่ในช่วง 10–20% จึงต้องเป็นผู้จัดการขึ้นไป", "Amounts are converted to %: 500/4,000 = 12.5%, in the 10–20% band, so manager level or above.", "金额会换算成 %：500/4,000 = 12.5%，处于 10–20% 区间，需经理及以上。"],
    ),
    Q(
      ["ลูกค้ามีคูปองทั้งบิล 2 ใบ อยากใช้พร้อมกัน", "The customer has two whole-bill coupons and wants to use both.", "顾客有两张整单券想同时使用。"],
      [
        ["ใช้ได้ทั้ง 2 ใบ", "Both can be used", "两张都能用"],
        ["ใบที่ 2 ใส่เป็นส่วนลดท้ายบิลแทน", "Enter the second as a bill discount", "第二张改为整单折扣"],
        ["แยกบิลเป็น 2 ใบให้ใช้ใบละคูปอง โดยไม่ต้องถามใคร", "Split into two bills without asking anyone", "不经同意拆成两单各用一张"],
        ["คูปองทั้งบิลใช้ได้ 1 ใบต่อบิล — แนะนำใบที่ลดได้มากกว่า", "One whole-bill coupon per bill — suggest the one that saves more", "整单券每单限一张 — 建议用减免更多的那张"],
      ],
      3,
      ["เมื่อใช้คูปองแล้ว ช่องคูปองจะถูกแทนด้วยแถบคูปองที่ใช้อยู่ ใส่ใบที่ 2 ไม่ได้ การเลี่ยงด้วยส่วนลดกดเองหรือแยกบิลต้องได้รับอนุญาต", "Once a coupon is applied the input is replaced by the active coupon bar; a second can't be added. Working around it needs authorisation.", "使用一张后输入框被已用券条替代，无法再加第二张；绕过需获授权。"],
    ),
    Q(
      ["บรรทัดที่ใช้โปรอยู่แล้ว คุณกรอกส่วนลดกดเองเพิ่ม ระบบขึ้น \"ยืนยันลดซ้ำ?\" ควรทำอย่างไร", "A line already has a promo; you add a manual discount and see \"Confirm double discount?\". What do you do?", "某行已有促销，你再加手动折扣，弹出“确认重复折扣？”。怎么办？"],
      [
        ["ยืนยันเฉพาะเมื่อได้รับอนุญาตให้ลด 2 ชั้นจริง ไม่งั้นกดยกเลิก", "Confirm only if a double discount is really authorised; otherwise cancel", "仅在确有授权双重折扣时确认，否则取消"],
        ["ยืนยันทุกครั้ง ลูกค้าจะพอใจ", "Always confirm — customers like it", "总是确认，顾客会满意"],
        ["ปิดหน้าขายแล้วเปิดใหม่", "Close and reopen the sell page", "关闭并重开收银页"],
        ["ลบสินค้าแล้วใส่ใหม่ให้คำเตือนหาย", "Remove and re-add the item to clear the warning", "删掉商品再加回去消除提醒"],
      ],
      0,
      ["ระบบถามเพื่อกันลดซ้ำโดยไม่ตั้งใจ ยืนยันแล้วบรรทัดมีป้าย \"ลด 2 ชั้น\" ตรวจย้อนได้", "The prompt prevents accidental stacking; confirmed lines carry a \"2 discounts\" tag that's auditable.", "提示用于防止误叠加；确认后该行带“双重折扣”标签，可追溯。"],
    ),
    {
      type: "order",
      q: ["เรียงลำดับการให้ส่วนลดที่ถูกต้อง", "Put the discount steps in the right order", "将折扣步骤按正确顺序排列"],
      items: [
        ["ดูโปรแนะนำ / ส่วนลดที่ตั้งไว้ของสินค้า แล้วใช้ก่อน", "Check suggested promos / preset item discounts and use them first", "先看推荐优惠 / 商品预设折扣并优先使用"],
        ["ใส่คูปองทั้งบิล (ถ้ามี 1 ใบ)", "Apply a whole-bill coupon (one, if any)", "使用整单券（若有，一张）"],
        ["ถ้ายังต้องลดเพิ่ม ใช้ส่วนลดกดเองตามเพดานสิทธิ์", "If more is needed, use a manual discount within your limit", "仍需优惠时，在权限内使用手动折扣"],
        ["เกินสิทธิ์ → ขออนุมัติ ให้หัวหน้ากรอก PIN เอง", "Over the limit → request approval; the supervisor enters their own PIN", "超出权限 → 申请审批，由主管本人输入 PIN"],
        ["ตรวจแถวส่วนลดในสรุปยอด แล้วแจ้งยอดสุทธิกับลูกค้า", "Check the discount rows and tell the customer the net", "核对汇总中的折扣行并告知顾客实付"],
      ],
      explain: ["โปร/คูปองที่ตั้งไว้ผ่านการอนุมัติแล้วจึงมาก่อน ส่วนลดกดเองเป็นทางเลือกสุดท้ายและต้องอยู่ในเพดานหรือได้รับอนุมัติ", "Preset promos/coupons are pre-approved so they come first; manual discounts are the last resort, within limit or approved.", "预设促销/优惠券已获批故优先；手动折扣为最后手段，须在权限内或经审批。"],
    },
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
    Q(
      ["ลูกค้าพร้อมจ่าย แต่เน็ตหลุดกดชำระแล้วขึ้น \"เชื่อม Checkout กลางไม่สำเร็จ\" ควรทำอย่างไรกับตะกร้า", "The customer is ready but the network dropped and Pay shows \"Could not reach central Checkout\". What do you do with the cart?", "顾客准备付款，但断网，点收款提示“连接中央结账失败”。购物车怎么处理？"],
      [
        ["ล้างตะกร้า แล้วยิงใหม่ตอนเน็ตกลับ", "Clear it and rescan later", "清空，网络恢复后重扫"],
        ["พักบิล (F4) ไว้ รอเน็ตกลับแล้วเรียกบิลคืนมาชำระ ยังไม่รับเงิน", "Hold it (F4), wait for the network, resume and pay — don't take money yet", "挂单（F4），等网络恢复后取回再收款，先不收钱"],
        ["รับเงินไปก่อน แล้วค่อยออกบิลพรุ่งนี้", "Take the money now and bill tomorrow", "先收钱，明天再开单"],
        ["ปิดกะทันที", "Close the shift immediately", "立即关班"],
      ],
      1,
      ["พักบิลเก็บตะกร้าไว้ครบ ไม่ต้องยิงใหม่ การรับเงินก่อนมีบิลทำให้ตรวจย้อนไม่ได้", "Holding keeps the cart intact; taking money before a bill exists leaves no trace.", "挂单可完整保存购物车；在没有单据前收钱无法追溯。"],
    ),
    Q(
      ["พักบิลไว้ที่เครื่อง POS 1 แล้วลูกค้าเดินไปจ่ายที่เครื่อง POS 2 พนักงานเครื่อง 2 เรียกบิลนี้ได้ไหม", "A bill held on till 1; the customer goes to till 2. Can till 2 resume it?", "在 1 号机挂单，顾客走到 2 号机付款。2 号机能取回吗？"],
      [
        ["ไม่ได้ — บิลที่พักเก็บอยู่ในเครื่องที่พัก ต้องกลับไปเรียกที่เครื่อง 1", "No — held bills live on the device that held them; resume on till 1", "不能 — 挂单保存在挂单的设备上，须回 1 号机取回"],
        ["ได้ ทุกเครื่องเห็นเหมือนกัน", "Yes, all tills share them", "可以，所有设备共享"],
        ["ได้ ถ้าใช้ชื่อลูกค้าค้นหา", "Yes, by searching the customer name", "按客户名搜索就可以"],
        ["ได้ หลังรอ 1 ชั่วโมง", "Yes, after an hour", "等 1 小时后可以"],
      ],
      0,
      ["บิลที่พักเก็บในเครื่องนั้นเท่านั้น และไม่ได้จองสต๊อก ให้เรียกคืนที่เครื่องเดิม", "Held bills are stored only on that device and don't reserve stock — resume on the same till.", "挂单仅存于该设备且不预留库存 — 请在原设备取回。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนพักบิลแล้วกลับมาขายต่อ", "Order the steps to hold a bill and resume it", "将挂单并恢复销售的步骤排序"],
      items: [
        ["ลูกค้ายังไม่พร้อมจ่าย → กด F4 (หรือปุ่มพัก) พักบิล", "Customer not ready → press F4 (or the hold button)", "顾客未准备好 → 按 F4（或挂单按钮）"],
        ["ขายลูกค้าคนถัดไปตามปกติ", "Serve the next customer normally", "正常接待下一位顾客"],
        ["ลูกค้าคนแรกกลับมา → กดปุ่มบิลที่พัก", "First customer returns → open held bills", "第一位顾客回来 → 打开挂单列表"],
        ["เลือกบิล กด \"เรียกคืน\"", "Pick the bill and press \"Resume\"", "选中单据点“取回”"],
        ["ตรวจตะกร้า/สต๊อก แล้วกดชำระเงิน", "Re-check the cart/stock, then Pay", "核对购物车/库存后收款"],
      ],
      explain: ["พักบิลแล้วขายคนต่อไปได้ทันที เมื่อเรียกคืนต้องตรวจตะกร้าใหม่เพราะบิลพักไม่ได้จองสต๊อก", "Holding frees the till; on resume re-check the cart since held bills don't reserve stock.", "挂单后可立即接待下一位；取回时需重新核对，因为挂单不预留库存。"],
    },
    {
      q: ["ที่หน้า “พักบิล” มีตะกร้าหนึ่งป้ายอายุสีแดง “1d 2h” และตะกร้าหน้าขายตอนนี้มีของลูกค้าอีกคนอยู่ คุณกด “เรียกกลับมาขาย” แล้วปุ่มเปลี่ยนเป็น “ยืนยันแทนที่” ควรทำอย่างไร", "On Held orders a cart has a red “1d 2h” age chip, and the sell cart currently has another customer's items. You tap “Resume sale” and it changes to “Replace cart”. What now?", "「挂单」页有一个购物车时长标签为红色「1d 2h」，而销售页购物车里有另一位顾客的商品。点「恢复销售」后按钮变为「确认替换」，应怎么做？"],
      choices: [
        ["กดยืนยันแทนที่ทันที ของลูกค้าอีกคนหายไม่เป็นไร", "Tap Replace at once — losing the other cart is fine", "直接确认替换，另一位顾客的商品丢了也没关系"],
        ["กลับไปพักตะกร้าที่ค้างอยู่ก่อน แล้วค่อยเรียกตะกร้านี้ และตรวจสต๊อกเพราะพักมานานเกิน 24 ชม.", "Go back and hold the open cart first, then resume this one — and re-check stock since it's been held over 24h", "先回去把当前购物车挂单，再恢复这一单——并因已挂超过 24 小时重新确认库存"],
        ["ลบบิลที่พักทิ้ง", "Delete the held cart", "删除该挂单"],
        ["ปิดกะก่อน", "Close the shift first", "先交班"],
      ],
      answer: 1,
      explain: ["“ยืนยันแทนที่” จะล้างตะกร้าหน้าขายเดิม — พักไว้ก่อนจะไม่เสียของใคร · ป้ายแดง = พักเกิน 24 ชม. บิลพักไม่กันสต๊อก ของอาจถูกขายไปแล้ว", "“Replace cart” clears the current sell cart — hold it first so nothing is lost · red = held over 24h; held carts don't reserve stock, so items may already be sold.", "「确认替换」会清空当前销售购物车——先挂单就不会丢失 · 红色 = 挂单超过 24 小时，挂单不预留库存，商品可能已被卖掉。"],
    },
  ],
  "pos-returns": [
    Q(
      ["5 นาทีก่อนคุณออกบิลผิดสาขา (ดูแล 2 สาขา) ลูกค้ายังยืนอยู่ ควรทำอย่างไร", "Five minutes ago you rang a bill under the wrong branch (you cover two). The customer is still here. What now?", "5 分钟前你把账单开错了门店（你负责两家店），顾客还在。怎么办？"],
      [
        ["ทำ \"คืนสินค้า\" บางชิ้น", "Do a partial return", "做部分退货"],
        ["ปล่อยไว้ ให้บัญชีแก้ตอนสิ้นเดือน", "Leave it for accounting at month end", "留给会计月底处理"],
        ["\"ยกเลิกบิล\" พร้อมเหตุผล (หรือส่งคำขอให้หัวหน้า) แล้วขายใหม่ในสาขาที่ถูก", "\"Void\" the bill with a reason (or request it from a supervisor), then resell under the right branch", "填写原因“作废”（或提交主管审批），再在正确门店重新销售"],
        ["แก้ชื่อสาขาในบิล", "Edit the branch on the bill", "直接修改单据门店"],
      ],
      2,
      ["บิลที่ไม่ควรเกิดขึ้นเลยใช้ \"ยกเลิกบิล\" ซึ่งคืนทั้งบิล — บิลแก้สาขาเองไม่ได้", "A bill that should never have existed is voided (whole bill reversed); you can't edit a bill's branch.", "本不该存在的单据应“作废”（整单冲回），单据门店无法修改。"],
    ),
    Q(
      ["ลูกค้านำหูฟัง 1 ใน 2 ชิ้น (มี SN) ที่ซื้อเมื่อ 3 วันก่อนมาคืน กล่องแกะแล้ว ควรเลือกอย่างไร", "A customer returns 1 of 2 serialised headphones bought 3 days ago; the box is opened. How do you record it?", "顾客退回 3 天前买的 2 副耳机中的 1 副（有 SN），已开箱。怎么选？"],
      [
        ["ติ๊กสินค้า จำนวน 1 เลือก SN ของชิ้นที่นำมาคืนจริง สภาพ \"กล่องเปิดแล้ว\"", "Tick the item, qty 1, pick the SN actually returned, condition \"Opened box\"", "勾选商品，数量 1，选择实际退回的 SN，状态“已开箱”"],
        ["ติ๊กทั้ง 2 ชิ้น สภาพ \"ขายต่อได้\"", "Tick both units as \"Sellable\"", "两件都选“可再售”"],
        ["จำนวน 1 สภาพ \"ขายต่อได้\" ไม่ต้องเลือก SN", "Qty 1, \"Sellable\", no SN", "数量 1、“可再售”，不选 SN"],
        ["ยกเลิกทั้งบิล แล้วขายชิ้นที่เหลือใหม่", "Void the bill and resell the remaining unit", "整单作废，再重新卖剩下那件"],
      ],
      0,
      ["คืนไม่ครบทุกชิ้นต้องเลือก SN ที่คืนจริง และของที่แกะกล่องไม่ใช่ \"ขายต่อได้\" — จะแยกไปพักตรวจ ไม่เข้าสต๊อกขาย", "For partial returns you must pick the real SN, and an opened box isn't \"sellable\" — it goes to quarantine, not sellable stock.", "部分退货须选实际 SN，已开箱不属于“可再售”— 会进入待检，不回可售库存。"],
    ),
    Q(
      ["ลูกค้านำสินค้าที่ซื้อเมื่อ 45 วันก่อนมาคืน (ร้านยังรับคืน) พิมพ์ค้นที่หน้าคืนสินค้าแล้วไม่ขึ้นในตารางบิลล่าสุด ควรทำอย่างไร", "A customer returns something bought 45 days ago (the shop still accepts it). Typing on the Returns page shows nothing in the recent-bills table. What now?", "顾客退回 45 天前买的商品（门店仍接受），在退货页输入后最近单据表没有结果。怎么办？"],
      [
        ["ปฏิเสธลูกค้า เพราะเกิน 7 วัน", "Refuse — it's over 7 days", "超过 7 天，拒绝"],
        ["สร้างบิลใหม่แล้วคืนจากบิลนั้น", "Create a new bill and return against it", "新开一张单再从中退"],
        ["คืนเงินสดจากลิ้นชักโดยไม่บันทึก", "Refund cash from the drawer without recording", "直接从钱箱退现金不登记"],
        ["พิมพ์เลขบิลเต็มจากใบเสร็จลูกค้า แล้วกด Enter หรือ \"ค้นหา\" ให้ระบบค้นจากระบบกลาง", "Type the full bill number from the receipt and press Enter or \"Search\" to look it up centrally", "输入小票上的完整单号，按回车或“搜索”到中央系统查找"],
      ],
      3,
      ["ตารางในหน้าคืนสินค้าค้นจากบิล 30 วันในเครื่องนี้ ไม่เจอให้กด Enter/ค้นหาด้วยเลขบิลเต็ม ระบบจะค้นจากระบบกลางให้ (นโยบายรับคืนกี่วันเป็นเรื่องของร้าน ไม่ใช่ข้อจำกัดของหน้าจอ)", "The Returns table searches this device's last 30 days; if it's not there, press Enter/Search with the full bill number to look it up centrally (the return-window policy is the shop's, not the screen's).", "退货页表格只搜本机近 30 天单据；找不到时用完整单号按回车/搜索，系统会到中央系统查找（可退天数属门店政策，非页面限制）。"],
    ),
    Q(
      ["กำลังจะทำรายการเปลี่ยนสินค้าเป็นรุ่นที่แพงกว่า ขณะที่หน้าขายมีตะกร้าของลูกค้าอีกคนค้างอยู่ ควรทำอะไรก่อน", "You're about to process an exchange to a pricier model while another customer's cart is open on the sell page. What first?", "要处理换成更贵型号的换货，而收银页还有另一位顾客的购物车。先做什么？"],
      [
        ["ไม่ต้องทำอะไร สองหน้าแยกกัน", "Nothing — the pages are separate", "无需操作，两个页面互不影响"],
        ["พักบิลของลูกค้าอีกคน (F4) ก่อน เพราะเมื่อเปลี่ยนสินค้าสำเร็จ ระบบจะล้างตะกร้าหน้าขายเพื่อใส่สินค้าใหม่", "Hold the other cart (F4) first — a successful exchange clears the sell cart to load the new items", "先挂起另一位顾客的单（F4）— 换货成功后系统会清空收银购物车放入新商品"],
        ["ปิดกะก่อน", "Close the shift first", "先关班"],
        ["ทำบนเครื่องของเพื่อนเท่านั้น", "Only do it on a colleague's till", "只能在同事的收银机上做"],
      ],
      1,
      ["เมื่อเปลี่ยนสินค้าได้รับอนุมัติทันที ระบบล้างตะกร้า ใส่สินค้าใหม่ + ลูกค้าเดิม แล้วพาไปหน้าขายเพื่อเก็บเงินเป็นบิลใหม่", "An immediately approved exchange clears the cart, loads the new items + same customer and takes you to the sell page to charge a new bill.", "换货当即获批时，系统清空购物车，放入新商品和原客户，并跳转收银页作为新单收款。"],
    ),
    Q(
      ["คุณไม่มีสิทธิ์อนุมัติการคืน แล้วกดยืนยันคืนสินค้า จะเกิดอะไรขึ้น", "You lack return-approval rights and press Confirm on a return. What happens?", "你没有退货审批权，点了确认退货。会怎样？"],
      [
        ["ระบบคืนเงินและสต๊อกทันที", "Refund and stock happen immediately", "立即退款并回库"],
        ["ระบบไม่ให้กดเลย", "You can't press it at all", "根本无法点击"],
        ["เป็นคำขอ \"รออนุมัติ\" — หัวหน้ากดอนุมัติ/ปฏิเสธในตารางคำขอ", "It becomes a \"Pending\" request — a supervisor approves/rejects in the requests table", "成为“待审批”申请 — 主管在申请表中批准/拒绝"],
        ["ระบบส่งอีเมลให้ลูกค้า", "An email goes to the customer", "系统给顾客发邮件"],
      ],
      2,
      ["หน้าคืนจะเตือน \"ต้องขออนุมัติจากหัวหน้า\" และรายการเข้าตารางคำขอ 30 วันพร้อมสถานะรออนุมัติ", "The page warns \"Needs supervisor approval\" and the request appears in the 30-day table as pending.", "页面提示“需主管审批”，申请进入 30 天列表并显示待审批。"],
    ),
    Q(
      ["บิลนี้เข้า JST แล้ว การคืนได้รับอนุมัติ พนักงานอยากเอาเครื่องที่รับคืน (ขายต่อได้) วางขายทันที ทำได้ไหม", "This bill is already in JST and the return is approved. Staff want to put the returned (sellable) unit back on sale immediately. Can they?", "此单已进入 JST，退货已批准。员工想立即把退回的（可再售）机器上架。可以吗？"],
      [
        ["ได้ทันที", "Yes, right away", "可以，马上"],
        ["ได้ ถ้าลดราคา", "Yes, if discounted", "降价就可以"],
        ["ได้ ถ้าหัวหน้าอนุญาตด้วยวาจา", "Yes, with verbal supervisor OK", "主管口头同意就行"],
        ["ยังไม่ได้ — ต้องรอทีมคลังกลางทำรับคืนใน JST ก่อน (ระบบสร้างงานให้แล้ว)", "Not yet — wait for the central team to receive it in JST (a task was created)", "还不行 — 需等中央仓在 JST 完成退货入库（系统已建任务）"],
      ],
      3,
      ["บิลที่เข้า JST แล้ว สต๊อกจะกลับหลังทีมคลังกลางรับคืนใน JST และกด \"ทำใน JST แล้ว\"", "For JST bills, stock returns only after the central team receives it in JST and marks \"Done in JST\".", "已进 JST 的单据，需中央仓在 JST 收货并标记“已在 JST 处理”后库存才恢复。"],
    ),
    Q(
      ["หลังอนุมัติคืนเงิน ระบบโอนเงินคืนให้ลูกค้าเองหรือไม่", "After a refund is approved, does the system send the money back itself?", "退款获批后，系统会自动把钱退给顾客吗？"],
      [
        ["ไม่ — คืนเงินตามช่องทางและขั้นตอนที่ร้านกำหนด", "No — refund through the shop's channel and process", "不会 — 按门店规定的渠道和流程退款"],
        ["ใช่ โอนเข้าบัญชีลูกค้าทันที", "Yes, instantly to the customer's account", "会，立即转入顾客账户"],
        ["ใช่ เฉพาะบัตรเครดิต", "Yes, card payments only", "仅信用卡会"],
        ["ใช่ ภายใน 7 วัน", "Yes, within 7 days", "会，7 天内"],
      ],
      0,
      ["ระบบคิดยอดคืนและบันทึก แต่ไม่ได้โอนเงินให้ — ช่องทางคืนเงินที่เลือกคือบันทึกว่าร้านคืนด้วยวิธีไหน", "The system calculates and records the refund but doesn't pay it; the chosen refund method records how the shop refunds.", "系统计算并记录退款，但不会代为付款；所选退款方式仅记录门店如何退款。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนคืนสินค้าบางชิ้นจากบิลเดิม", "Order the steps for a partial return", "将部分退货的步骤排序"],
      items: [
        ["หาบิลเดิม (เลขบิล/ชื่อลูกค้า)", "Find the original bill (number/customer name)", "查找原单（单号/客户姓名）"],
        ["ตรวจรายการและ SN ในบิลกับของที่ลูกค้านำมา", "Match the bill's items and SNs with what was brought back", "核对单据商品及 SN 与带回实物"],
        ["ติ๊กชิ้นที่คืน ใส่จำนวน SN และสภาพ", "Tick returned items; set qty, SN and condition", "勾选退回商品，填写数量、SN 和状态"],
        ["เลือกวิธี เหตุผล และช่องทางคืนเงิน", "Choose action, reason and refund method", "选择方式、原因和退款渠道"],
        ["กดยืนยัน (หรือรอหัวหน้าอนุมัติ)", "Confirm (or wait for approval)", "确认（或等待主管审批）"],
      ],
      explain: ["ต้องยืนยันว่าเป็นของจากบิลนี้จริงก่อนเลือกชิ้น และข้อมูลชิ้น/สภาพต้องครบก่อนเลือกวิธีคืนและยืนยัน", "Confirm the goods belong to this bill before selecting them, and complete item/condition details before choosing the action and confirming.", "先确认商品确属本单再勾选，商品/状态信息完整后再选方式并确认。"],
    },
    {
      q: ["ลูกค้าไม่มีใบเสร็จ แต่ถือกล่องหูฟังที่มี SN มาขอคืน ที่หน้า “รายการบิล” หาบิลเดิมเร็วที่สุดอย่างไร", "The customer has no receipt but brings an earphone box with an SN. On Orders, what's the fastest way to find the original bill?", "顾客没有小票，但拿着带 SN 的耳机盒来退货。在「账单列表」如何最快找到原单？"],
      choices: [
        ["ไล่ดูบิลทุกใบในเดือนนั้น", "Scroll through every bill that month", "逐张翻看当月所有单据"],
        ["ยิง SN ในช่องค้นหา (เลือกช่วง 30 วัน/กำหนดเองถ้าซื้อนาน) ดูคอลัมน์ “พบจาก” ว่าเจอจาก SN", "Scan the SN into the search (set 30 days / Custom if it's older) and check the “Matched by” column says SN", "在搜索框扫 SN（较久的选 30 天/自定义），看「匹配」列显示按 SN 命中"],
        ["ปฏิเสธการคืนเพราะไม่มีใบเสร็จ", "Refuse because there's no receipt", "没有小票就拒绝退货"],
        ["ค้นด้วยชื่อสินค้าแล้วเดาเอา", "Search the product name and guess", "按商品名搜索后猜一张"],
      ],
      answer: 1,
      explain: ["ช่องค้นหาหน้ารายการบิลหาได้ทั้งเลขบิล ลูกค้า/เบอร์ SKU SN ยอด เลขอ้างอิง และพนักงาน — SN ชี้บิลที่ขายเครื่องนั้นตรงตัว ถ้าขึ้น “+ อีก n บิลนอกช่วงนี้” ให้กดขยายช่วง", "The Orders search covers bill no., customer/phone, SKU, SN, amount, payment ref and staff — an SN points to the exact bill that sold that unit; if “+ n more outside this range” appears, tap it to widen the range.", "账单列表搜索支持单号、客户/电话、SKU、SN、金额、支付参考号和员工——SN 能精准指向售出该机的单据；出现「+ 范围外另有 n 张」时点击扩大范围。"],
    },
    {
      q: ["ที่หน้าคืนสินค้า ตารางบิลล่าสุดขึ้นสถานะคืนของบิลลูกค้าว่า “มีคำขอรออนุมัติ” ควรทำอย่างไร", "On Returns, the recent-bills table shows the customer's bill as “Request pending”. What should you do?", "在退货页，最近单据表显示该顾客单据为「有待审批」，应怎么做？"],
      choices: [
        ["ส่งคำขอคืนซ้ำอีกครั้งให้แน่ใจ", "Send another return request to be sure", "再提交一次退货申请以确保"],
        ["อย่าส่งซ้ำ ตามคำขอเดิมในตาราง “คำขอคืน/ยกเลิก” (ต้องดำเนินการ) และแจ้งหัวหน้าให้อนุมัติ", "Don't resend — follow the existing one in the “Return / void requests” table (Needs action) and ask a supervisor to approve", "不要重复提交——在「退货/作废申请」表（待处理）跟进原申请并请主管审批"],
        ["ยกเลิกบิลทั้งใบแทน", "Void the whole bill instead", "改为作废整单"],
        ["คืนเงินสดจากลิ้นชักไปก่อน", "Refund cash from the drawer first", "先从钱箱退现金"],
      ],
      answer: 1,
      explain: ["สถานะคืนในตารางบอกก่อนเลือกบิล: คืนได้ / มีคำขอรออนุมัติ / คืนครบแล้ว / ยกเลิกแล้ว / ยังไม่ซิงก์ — คำขอที่รออยู่ต้องตามให้จบ ไม่ใช่สร้างใหม่", "The return status warns you before picking the bill: returnable / request pending / fully returned / voided / not synced — a pending request must be followed up, not duplicated.", "退货状态在选单前就提示：可退 / 有待审批 / 已全退 / 已作废 / 未同步——待审批的申请应跟进，而非重复提交。"],
    },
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
    Q(
      ["ในระบบจริง ช่อง \"เงินสดตั้งต้น\" ตอนเปิดกะกดแก้ไม่ได้ เพราะอะไร", "In the live system the \"opening cash\" field is locked when opening a shift. Why?", "正式系统开班时“期初现金”无法修改，为什么？"],
      [
        ["ระบบเสีย ต้องแจ้งไอที", "It's broken; call IT", "系统故障，要找 IT"],
        ["ต้องให้เจ้าของกรอกเท่านั้น", "Only the owner may fill it", "只有店主能填"],
        ["หน้าร้านรับชำระแบบไม่ใช้เงินสด จึงล็อกไว้", "Checkout is cashless, so it's locked", "门店为无现金收款，因此锁定"],
        ["ต้องปิดกะเก่าก่อนถึงจะกรอกได้", "You must close the old shift first", "须先关旧班才能填"],
      ],
      2,
      ["โหมดจริงรับชำระแบบไม่ใช้เงินสด ช่องเงินสดตั้งต้นจึงถูกล็อก ไม่ใช่ข้อผิดพลาด", "Live mode is cashless, so opening cash is locked by design — not an error.", "正式模式为无现金收款，期初现金按设计锁定，并非错误。"],
    ),
    Q(
      ["ตอนปิดกะ นับเงินได้น้อยกว่า \"เงินสดที่ควรมี\" 200 บาท (ขึ้นสีแดง) ควรทำอย่างไร", "At close, the count is 200 short of \"expected cash\" (red). What do you do?", "关班时点钞比“应有现金”少 200（红色）。怎么办？"],
      [
        ["กรอกตามยอดที่นับได้จริง ปิดกะ แล้วแจ้งหัวหน้าตรวจหาสาเหตุ", "Enter the actual count, close, and tell a supervisor to investigate", "按实际点数填写并关班，再请主管查原因"],
        ["แก้ตัวเลขให้ตรงกับยอดที่ควรมี", "Type the expected figure so it matches", "改成应有金额让它对上"],
        ["เติมเงินส่วนตัวให้ครบแล้วกรอกตามยอดที่ควรมี", "Top up with your own money and enter the expected figure", "自掏腰包补齐再按应有金额填写"],
        ["ไม่ปิดกะจนกว่าจะหาเงินเจอ", "Don't close until you find the money", "找到钱之前不关班"],
      ],
      0,
      ["ส่วนต่างที่บันทึกตามจริงช่วยหาจุดผิดพลาด หัวหน้าดูประวัติกะและส่วนต่างย้อนหลังได้ — แก้ตัวเลขให้ตรงคือปิดบังปัญหา", "Recording the real difference helps find the error; supervisors review shift variances. Faking a match hides the problem.", "如实记录差额有助于查错，主管可回看班次差额；改数字凑平只会掩盖问题。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนของกะ 1 รอบ", "Order the steps of one shift", "将一个班次的步骤排序"],
      items: [
        ["เปิดกะ: เลือกพนักงานที่เข้ากะ (และเงินตั้งต้นถ้าร้านใช้)", "Open the shift: pick the staff on shift (and opening cash if used)", "开班：选择当班员工（及期初现金，如适用）"],
        ["ขายระหว่างวัน ดูสรุปกะได้ที่หน้ากะ", "Sell during the day; check the shift summary page", "日间销售，可在班次页查看汇总"],
        ["หมดกะ กด \"ปิดกะ\"", "At the end, press \"Close shift\"", "下班时点“关班”"],
        ["นับเงินจริงแล้วกรอก ดูส่วนต่าง", "Count the real cash, enter it, check the difference", "实际点钞后填写，查看差额"],
        ["กดยืนยันปิดกะ", "Confirm closing", "确认关班"],
      ],
      explain: ["ทุกบิลผูกกับกะที่เปิดอยู่ ปิดกะจึงสรุปยอดและส่วนต่างของช่วงนั้นได้ถูกต้อง", "Every bill ties to the open shift, so closing summarises that period and its variance correctly.", "每张单据绑定当前班次，关班时才能正确汇总该时段及差额。"],
    },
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
    Q(
      ["ส่งตรวจผลนับแล้ว รอบเปลี่ยนเป็น \"ต้องนับซ้ำ\" และมีบางรายการถูกไฮไลต์ ควรทำอย่างไร", "After submitting, the round becomes \"Recount required\" with some items highlighted. What now?", "提交后轮次变为“需复盘”，部分商品被高亮。怎么办？"],
      [
        ["อนุมัติเองให้จบรอบ", "Approve it yourself to finish", "自己审批结束"],
        ["ยกเลิกรอบแล้วเปิดใหม่ทั้งร้าน", "Cancel and restart the whole store", "取消后全店重开"],
        ["แก้ตัวเลขให้เท่ายอดในระบบ", "Change the numbers to match the system", "把数字改成系统数"],
        ["นับรายการที่ไฮไลต์ใหม่ (บางรอบกำหนดให้คนอื่นนับซ้ำ)", "Recount the highlighted items (some rounds require a different counter)", "重新盘点高亮商品（部分轮次要求换人复盘）"],
      ],
      3,
      ["ผลต่างเกินเกณฑ์ที่ตั้งไว้ต้องนับซ้ำ ผู้นับอนุมัติเองไม่ได้ และการแก้ให้ตรงระบบทำให้การนับไร้ความหมาย", "Differences above the threshold must be recounted; counters can't approve their own count, and matching the system defeats the purpose.", "差异超阈值须复盘；盘点人不能自审，改成系统数则盘点失去意义。"],
    ),
    Q(
      ["ระหว่างนับ เจอเครื่องที่ลูกค้าจ่ายเงินครบแล้วรอมารับวางอยู่หลังร้าน ควรทำอย่างไร", "While counting you find units the customer has fully paid for and will pick up later. What do you do?", "盘点时发现顾客已付清待取的机器放在后场。怎么办？"],
      [
        ["นับรวมไปด้วยตามปกติ", "Count them as usual", "照常计入"],
        ["แยกไว้และไม่ต้องนับ เพราะระบบตัดสต๊อกไปแล้ว", "Set them aside and don't count them — stock was already deducted", "单独放好不计入，因为系统已扣库存"],
        ["ขายให้ลูกค้าคนอื่นก่อน", "Sell them to someone else", "先卖给别的顾客"],
        ["ลบออกจากรายการรอรับ", "Remove them from Pickups", "从待取货中删除"],
      ],
      1,
      ["ของรอรับเป็นของที่ขายแล้ว ถ้านับรวม จะดูเหมือนของเกินและปรับสต๊อกผิด", "Pickup items are already sold; counting them shows a false surplus and a wrong adjustment.", "待取货已售出，计入会造成虚盈并错误调整库存。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนนับสต๊อก 1 รอบ", "Order the steps of a stock count", "将一次盘点的步骤排序"],
      items: [
        ["เปิดรอบนับ ตั้งขอบเขตและโหมด (เช่น Freeze)", "Open a round; set scope and mode (e.g. Freeze)", "开启盘点轮，设置范围和模式（如 Freeze）"],
        ["เข้าไปในรอบนับ", "Enter the round", "进入盘点轮"],
        ["กรอกจำนวนของจริง / สแกน SN ทุกชิ้นที่เห็น", "Enter real quantities / scan every SN you see", "填写实际数量 / 扫描看到的每个 SN"],
        ["กด \"ส่งตรวจ\" แล้วยืนยันในหน้าต่างยืนยันส่งผลนับ (นับซ้ำถ้าเกินเกณฑ์)", "Press \"Submit\" and confirm in the confirm window (recount if over threshold)", "点“提交”并在确认窗口确认（超阈值则复盘）"],
        ["ผู้มีสิทธิ์อนุมัติ ระบบปรับสต๊อกตามผลต่าง", "An approver approves; stock is adjusted", "审批人批准，系统按差异调整库存"],
      ],
      explain: ["ตั้งค่าก่อนนับ นับตามของจริง ส่งตรวจ แล้วให้คนอื่นที่มีสิทธิ์อนุมัติ — ผลต่างปรับสต๊อกครั้งเดียวตอนอนุมัติ", "Set up, count reality, submit, then someone else with rights approves — the variance is applied once at approval.", "先设置，按实物盘点，提交后由其他有权人员审批 — 差异在审批时一次调整。"],
    },
    {
      q: ["ในตารางรอบนับ รอบหนึ่งเป็นแบบ Blind คอลัมน์ผลต่างขึ้น “ซ่อนจนอนุมัติ” ส่วนความคืบหน้าขึ้น 60% หมายความว่าอะไร", "In the count list a Blind count shows “Hidden until approved” for variance and 60% progress. What does that mean?", "盘点列表中某盲盘的差异显示「批准前隐藏」，进度 60%，这表示什么？"],
      choices: [
        ["ระบบเสีย ต้องเปิดรอบใหม่", "The system is broken — open a new count", "系统故障，需要重开盘点"],
        ["รอบปิดตา: ผู้นับไม่เห็นยอดระบบ/ผลต่างเพื่อให้นับตามของจริง และยังนับไม่ครบ (60%) ต้องนับต่อ", "Blind count: counters can't see system qty/variance so they count what's really there, and it's only 60% done — keep counting", "盲盘：盘点人看不到系统数/差异以按实物盘点，且仅完成 60%——需继续盘点"],
        ["นับครบแล้ว รออนุมัติ", "It's complete and awaiting approval", "已盘完，等待审批"],
        ["ผลต่างเป็น 0 แน่นอน", "The variance is definitely 0", "差异一定为 0"],
      ],
      answer: 1,
      explain: ["Blind ซ่อนยอดระบบและผลต่างไว้จนกว่าจะอนุมัติ เพื่อกันนับตามตัวเลข · คอลัมน์ “ความคืบหน้า” บอกเปอร์เซ็นต์รายการที่นับแล้ว ยังไม่ถึง 100% = ยังมีรายการค้างนับ", "Blind hides system qty and variance until approval so nobody counts to the number · “Progress” shows the % of lines counted; under 100% means lines are still uncounted.", "盲盘在批准前隐藏系统数和差异，避免照数字盘点 ·「进度」显示已盘行的百分比，未到 100% 表示仍有未盘项目。"],
    },
  ],
  "pos-count-run": [
    {
      q: ["เปิดงานของฉัน เห็นการ์ดรอบนับเขียนว่า \"Nok รับรอบนี้ · ช่วยนับได้\" และคุณว่างอยู่ ควรทำอย่างไร", "In My work a round card says \"Taken by Nok · you can help\" and you're free. What do you do?", "我的工作中某轮卡片显示「Nok 负责 · 可协助」，您正好有空，怎么做？"],
      choices: [
        ["เปิดรอบนับใหม่ของตัวเองที่หน้านับสต๊อก", "Open your own new count on the count page", "在盘点页新开一张自己的盘点"],
        ["กด \"นับต่อ\" ที่การ์ดนั้นแล้วช่วยนับในรอบเดียวกัน", "Press \"Continue\" on that card and help in the same round", "点该卡片的「继续盘点」在同一轮协助"],
        ["รอให้ Nok นับคนเดียว", "Leave it all to Nok", "让 Nok 一个人盘"],
        ["ขอให้หัวหน้ายกเลิกรอบ", "Ask the leader to cancel it", "请主管取消该轮"],
      ],
      answer: 1,
      explain: ["คนแรกที่กดเริ่มเป็นผู้รับผิดชอบ แต่คนอื่นเข้าไปช่วยนับรอบเดียวกันได้ ระบบบันทึกชื่อผู้นับรายรายการ · เปิดรอบใหม่ซ้อนสินค้าเดียวกันไม่ได้และทำให้ผลสับสน", "The first to start owns the round, but others can help in the same round — each line records who counted it. Opening a second count on the same items isn't allowed and muddles results.", "先开始者负责，但其他人可在同一轮协助，系统按行记录盘点人。对同一商品另开盘点不被允许且会混淆结果。"],
    },
    {
      q: ["รอบนับเริ่ม 20:00 ตอนนี้ 10:00 ของวันเดียวกัน ปุ่มขึ้น \"เริ่มนับก่อนเวลา\" กดได้หรือไม่", "A round starts at 20:00; it's 10:00 the same day and the button says \"Start early\". Can you press it?", "某轮 20:00 开始，现在是当天 10:00，按钮显示「提前开始」，能点吗？"],
      choices: [
        ["ไม่ได้ ต้องรอ 20:00 เท่านั้น", "No, only at 20:00", "不能，必须等到 20:00"],
        ["ได้ เพราะเริ่มก่อนเวลาได้ไม่เกิน 12 ชม.", "Yes — you can start up to 12 h early", "能，最多可提前 12 小时"],
        ["ได้ทุกเมื่อ แม้ล่วงหน้าหลายวัน", "Yes, any time, even days ahead", "能，提前几天都行"],
        ["ต้องขอหัวหน้าอนุมัติก่อน", "Only with the leader's approval", "须先经主管批准"],
      ],
      answer: 1,
      explain: ["ระบบให้เริ่มก่อนเวลาได้สูงสุด 12 ชม. (10:00 ถึง 20:00 = 10 ชม. จึงกดได้) ก่อนหน้านั้นปุ่มจะขึ้น \"ยังไม่ถึงเวลา\"", "You may start up to 12 h before the start time (10:00 to 20:00 is 10 h, so it's allowed); earlier than that the button shows \"Not yet\".", "最多可提前 12 小时开始（10:00 到 20:00 为 10 小时，可以点）；更早则显示「未到时间」。"],
    },
    {
      q: ["รอบนี้ตารางให้เลือกวิธีนับ คุณมีเวลา 30 นาที แต่มีหุ่นยนต์ดูดฝุ่นที่มี SN 40 เครื่อง และหัวหน้าอยากรู้ว่าเครื่องไหนหาย ควรเลือกอะไร", "The schedule lets you choose. You have 30 minutes, there are 40 serialised robot vacuums, and the leader wants to know which unit is missing. Which do you pick?", "本轮可选方式。您有 30 分钟，有 40 台带 SN 的扫地机器人，主管想知道是哪台丢了。选哪种？"],
      choices: [
        ["นับแบบกล่อง เพราะเร็วกว่า", "Box count, because it's faster", "按箱，因为更快"],
        ["นับแบบ SN เพราะนับกล่องจะไม่ระบุเครื่องและไม่ปรับยอดสินค้ามี SN", "Serial count — a box count can't identify units and doesn't post serial items", "序列号盘点 — 按箱无法识别是哪台，也不调整 SN 商品"],
        ["ไม่ต้องนับสินค้ามี SN", "Skip the serial items", "不盘 SN 商品"],
        ["เลือกอะไรก็ได้ ผลเหมือนกัน", "Either — same result", "随便选，结果一样"],
      ],
      answer: 1,
      explain: ["นับกล่องรู้แค่จำนวน สินค้ามี SN จะเห็นผลต่างแต่ไม่ปรับยอดอัตโนมัติ · ถ้าต้องรู้ว่าเครื่องไหนหายต้องสแกน SN ทุกเครื่อง — ถ้าไม่ทันเวลา ขอหัวหน้าขยายเวลา", "A box count only gives quantity; serial items show a variance but aren't posted. To know which unit is missing you must scan every SN — if time is short, ask for an extension.", "按箱只得到数量，SN 商品只显示差异不自动调整。要知道哪台丢失必须逐台扫 SN — 时间不够请主管延长。"],
    },
    {
      q: ["รอบนี้มีป้าย \"ตารางนี้บังคับแนบรูป\" นับครบแล้วแต่ยังไม่มีรูป กด \"ส่งตรวจ\" แล้วปุ่มยืนยันกดไม่ได้ ควรทำอย่างไร", "This round shows \"Required by schedule\". You've counted everything but have no photos, and the confirm button is disabled. What now?", "本轮显示「必须附照片」。已盘完但没有照片，确认按钮无法点击，怎么办？"],
      choices: [
        ["ปิดหน้าต่าง กด \"ถ่ายรูป\" ในกล่องรูปหลักฐาน (หรือกล้องในแถว) แล้วส่งตรวจใหม่", "Close the window, press \"Take photo\" in the evidence box (or a row camera), then submit again", "关闭窗口，在照片证据框点「拍照」（或行内相机），再重新提交"],
        ["ขอให้เพื่อนส่งแทน", "Ask a colleague to submit instead", "请同事代为提交"],
        ["ยกเลิกรอบนับ", "Cancel the count", "取消盘点"],
        ["รอให้ระบบส่งเองเมื่อครบเวลา", "Wait for the system to auto-submit", "等系统到时自动提交"],
      ],
      answer: 0,
      explain: ["ตารางที่บังคับรูปต้องมีอย่างน้อย 1 รูปก่อนส่งตรวจ (เซิร์ฟเวอร์ตรวจซ้ำด้วย) · ถ่ายชั้นวาง/กล่อง/ป้าย SN ให้ชัด แล้วส่งใหม่", "Photo-required schedules need at least 1 photo before submitting (the server checks too). Photograph shelves/boxes/SN labels clearly, then submit again.", "强制拍照的计划提交前须至少 1 张照片（服务器也会检查）。拍清货架/箱子/SN 标签后重新提交。"],
    },
    {
      q: ["สาขาผูก OneWarehouse: นับได้ 5 · POS 5 · คลังกลาง 4 (ช่องสีส้ม) ชี้ที่ตัวเลขเห็น \"บิลรอเข้า JST 1\" หมายความว่าอะไร", "OneWarehouse branch: counted 5 · POS 5 · central 4 (orange). Hovering shows \"pending bills 1\". What does it mean?", "绑定 OneWarehouse 的门店：实盘 5 · POS 5 · 中央仓 4（橙色），悬停显示「待同步单 1」，这代表什么？"],
      choices: [
        ["ของหาย 1 ชิ้น ต้องปรับสต๊อกทันที", "One unit is lost — adjust stock now", "丢了 1 件，立即调整库存"],
        ["คอลัมน์คลังกลางผิด ให้แก้เลขเอง", "The central column is wrong — edit it", "中央仓列错了，自己改"],
        ["มีบิลขายที่ยังไม่ถูกตัดใน JST ทำให้ยอดเทียบต่างชั่วคราว — ตรวจสาเหตุก่อน ไม่ใช่ของหายเสมอไป", "A sale hasn't been deducted in JST yet, so the comparison differs temporarily — check the cause; it isn't necessarily a loss", "有销售单尚未在 JST 扣减，造成暂时差异 — 先查原因，不一定是丢货"],
        ["ต้องนับให้ได้ 4 ตามคลังกลาง", "Count again until you get 4", "重盘直到得到 4"],
      ],
      answer: 2,
      explain: ["คลังกลาง = ยอดใน OW/JST − บิลที่ขายแล้วแต่ JST ยังไม่ตัด และอาจต่างจากของจองหรือล็อกใน JST หรือของระหว่างโอน · คอลัมน์นี้อ่านอย่างเดียว ให้แจ้งหัวหน้าไปตรวจ/ปรับที่ OneWarehouse", "Central = OW/JST on-hand − bills sold but not yet deducted in JST; it can also differ due to reserved/locked stock in JST or items in transit. The column is read-only — tell your leader to check/adjust in OneWarehouse.", "中央仓 = OW/JST 库存 − 已售但 JST 未扣减的单据，也可能因 JST 预留/锁定或调拨在途而不同。此列只读 — 请主管到 OneWarehouse 核查/调整。"],
    },
    {
      q: ["กด \"ส่งตรวจ\" แล้วหน้าต่างยืนยันขึ้นชื่อ \"Beam\" แต่คุณคือ Nok (Beam ลืมออกจากระบบ) ควรทำอย่างไร", "You press \"Submit\" and the confirm window says \"Beam\", but you're Nok (Beam forgot to log out). What should you do?", "点「提交」后确认窗口显示「Beam」，但您是 Nok（Beam 忘了退出），怎么做？"],
      choices: [
        ["กดยืนยันไปเลย ชื่อไม่สำคัญ", "Confirm anyway — the name doesn't matter", "直接确认，名字无所谓"],
        ["ไม่กดยืนยัน ออกจากระบบแล้วเข้าด้วยบัญชีของตัวเองก่อนส่ง", "Don't confirm — log out and sign in with your own account first", "不要确认 — 先退出并用自己的账户登录"],
        ["เซ็นชื่อตัวเองในหมายเหตุ", "Sign your name in the note", "在备注中签自己的名字"],
        ["ให้ Beam มาเซ็นแทน", "Have Beam sign for you", "让 Beam 代签"],
      ],
      answer: 1,
      explain: ["ระบบบันทึกชื่อผู้นับ/ผู้ส่งและเวลาจากบัญชีที่ล็อกอินอยู่ (ไม่มีการเซ็นชื่อ) ถ้าส่งด้วยบัญชีคนอื่น ประวัติจะผิดคน", "Counter/submitter names and times come from the logged-in account (no signature). Submitting under someone else's account records the wrong person.", "盘点人/提交人及时间取自登录账户（无签名），用他人账户提交会记错人。"],
    },
    {
      q: ["การ์ดรอบนับขึ้นป้ายสีแดง \"เลยมา 25 นาที\" และยังไม่มีใครรับ ควรทำอย่างไร", "A round card shows red \"25 min overdue\" and nobody has taken it. What do you do?", "某轮卡片红色显示「已超时 25 分钟」且无人领取，怎么做？"],
      choices: [
        ["ไม่ต้องทำอะไร ระบบยกเลิกให้เอง", "Nothing — the system cancels it", "不用管，系统会自动取消"],
        ["กด \"เริ่มนับ\" ทันที (ระบบบันทึกว่าช้า) หรือแจ้งหัวหน้าให้เลื่อน/ขยายเวลา", "Press \"Start count\" now (it's flagged late) or ask the leader to move/extend it", "立即点「开始盘点」（会标记迟）或请主管改期/延长"],
        ["เปิดรอบนับใหม่เองที่หน้านับสต๊อก", "Open a new count yourself on the count page", "在盘点页自己新开盘点"],
        ["รอรอบหน้า", "Wait for the next round", "等下一轮"],
      ],
      answer: 1,
      explain: ["รอบที่เลยเวลายังเริ่มได้ แต่จะมีป้าย \"ช้า\" ให้หัวหน้าเห็น · ถ้ามีเหตุจำเป็น หัวหน้าเลื่อนหรือขยายเวลาได้จากหลังบ้าน และทุกครั้งเก็บประวัติ", "Overdue rounds can still be started but are flagged \"late\" for the leader. If there's a reason, the leader can move or extend it in the back office — every change is logged.", "逾期轮次仍可开始，但会标记「迟」。如有原因，主管可在后台改期或延长，每次都有记录。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนับรอบตามตารางที่หน้าร้าน", "Order the steps of a scheduled count at the store", "将门店排程盘点的步骤排序"],
      items: [
        ["เปิด งานของฉัน › รอบนับสต๊อก แล้วกด \"เริ่มนับ\" ที่การ์ด", "Open My work › Stock counts and press \"Start count\" on the card", "打开 我的工作 › 盘点轮次，点卡片上的「开始盘点」"],
        ["เลือกนับแบบกล่องหรือแบบ SN (ถ้าตารางให้เลือก)", "Choose box or serial count (if the schedule allows)", "选择按箱或序列号盘点（若计划允许）"],
        ["นับ/สแกนของจริง และถ่ายรูปหลักฐาน", "Count/scan what's really there and take photo evidence", "按实物盘点/扫码并拍照取证"],
        ["กด \"ส่งตรวจ\" แล้วยืนยันชื่อผู้นับในหน้าต่างยืนยัน", "Press \"Submit\" and confirm your name in the confirm window", "点「提交」并在确认窗口确认盘点人"],
        ["นับซ้ำถ้าถูกขอ แล้วรอผู้มีสิทธิ์อนุมัติ", "Recount if asked, then wait for an approver", "如需复盘则复盘，然后等待审批"],
      ],
      explain: ["รับรอบจากงานของฉัน → เลือกวิธี → นับพร้อมหลักฐาน → ยืนยันส่ง → นับซ้ำ/อนุมัติ · ผู้นับอนุมัติเองไม่ได้", "Take the round in My work → choose method → count with evidence → confirm submission → recount/approval. Counters can't approve their own count.", "在我的工作领取轮次 → 选方式 → 带证据盘点 → 确认提交 → 复盘/审批。盘点人不能自批。"],
    },
    {
      q: ["พนักงานหน้าร้านอยากรู้ว่ารอบนับเมื่อวานของสาขาตัวเองนับตรงไหม ดูได้ที่ไหน", "A store staff member wants to know whether yesterday's count at their branch matched. Where?", "门店员工想知道自己门店昨天的盘点是否一致，在哪里看？"],
      choices: [
        ["งานของฉัน › รอบนับสต๊อก › ปฏิทิน — ชิปเขียว = ตรงครบ เหลือง = มีผลต่าง · กดวันแล้วกดแถวเพื่อดูรายสินค้า", "My work › Stock counts › Calendar — green = matched, amber = differences · tap the day then the row for products", "我的工作 › 盘点轮次 › 日历 — 绿 = 一致，黄 = 有差异 · 点日期再点行看商品"],
        ["ต้องขอหัวหน้าส่งไฟล์ให้", "Ask the leader to send a file", "请主管发文件"],
        ["หน้าขายสินค้า", "The sell screen", "销售页面"],
        ["ดูไม่ได้เลย", "It can't be seen", "无法查看"],
      ],
      answer: 0,
      explain: ["หน้าร้านเห็นปฏิทินเดียวกับหลังบ้าน (เฉพาะสาขาที่ดูแล) ดูได้อย่างเดียว — มีปุ่มเริ่ม/นับต่อเมื่อถึงเวลา ส่วนเลื่อน/ยกเลิกเป็นงานของหัวหน้า", "Stores see the same calendar as the back office (only their branches), read-only — with Start/Continue when due; moving or cancelling is for leaders.", "门店与后台看到同一日历（仅自己的门店），只读 — 到时有开始/继续按钮；改期/取消由主管操作。"],
    },
    {
      q: ["AI สืบหาสาเหตุบอกว่า \"SN ขายแล้วกับบิล X แต่เครื่องยังอยู่ในร้าน\" (บิลนี้ไม่ได้รอลูกค้ามารับ) ควรทำอะไรก่อน", "The AI says \"SN sold on bill X is still in the store\" (not a pickup bill). What first?", "AI 显示「SN 已随账单 X 售出但仍在店内」（非待取货账单），首先应做什么？"],
      choices: [
        ["ปรับสต๊อกเพิ่มทันที", "Adjust stock up immediately", "立即调增库存"],
        ["ตรวจบิล X ว่าส่งมอบ SN ไหนให้ลูกค้า — อาจส่งเครื่องผิดตัว", "Check bill X for which serial the customer got — the wrong unit may have been handed over", "核对账单 X 实际交付的 SN — 可能交错了机器"],
        ["ลบ SN ออกจากระบบ", "Delete the serial", "删除该 SN"],
        ["ไม่ต้องทำอะไร", "Nothing", "无需处理"]
      ],
      answer: 1,
      explain: ["เครื่องที่ขายแล้วแต่ยังอยู่ มักแปลว่าลูกค้าได้เครื่อง SN อื่นไป (ประกัน/คืนสินค้าจะผิด) ต้องตรวจบิลและติดต่อลูกค้าก่อน", "A sold unit still on site usually means the customer got another serial (warranty/returns will be wrong) — check the bill and contact the customer first.", "已售机器仍在店通常意味着客户拿到了其他 SN（保修/退货会出错）— 先核对账单并联系客户。"],
    },
    {
      q: ["นับแบบ Cut-off ที่หน้าร้าน: พนักงานนับชั้นได้ 5 ชิ้น ระหว่างนั้นขายไป 1 ชิ้น แล้วค่อยกดบันทึกยอด ผลจะเป็นอย่างไร", "Cut-off count (store): staff counted 5 on the shelf, 1 sold meanwhile, then they saved the line. What happens?", "门店 Cut-off 盘点：员工点到货架 5 件，期间售出 1 件后才保存该行，结果如何？"],
      choices: [
        ["ตรงพอดี เพราะระบบล็อกสต๊อกไว้", "Matches, because stock is frozen", "一致，因为库存被冻结"],
        ["เกิน +1 เพราะยอดระบบ ณ ตอนกดบันทึกหักบิลนั้นไปแล้ว — AI จะชี้บิลนั้นเป็นหลักฐาน", "Over by +1, because the system qty at save time already deducted that bill — the AI points to that bill as evidence", "多 +1，因为保存时系统数已扣减该账单 — AI 会将该账单列为证据"],
        ["ขาด −1", "Short by −1", "少 −1"],
        ["ระบบไม่ให้บันทึก", "The system blocks saving", "系统不允许保存"]
      ],
      answer: 1,
      explain: ["Cut-off จำยอดระบบ ณ วินาทีที่กดบันทึกรายการนั้น บิลที่เข้าระบบก่อนกดบันทึกถูกหักแล้ว แต่ของที่นับไปก่อนหน้ารวมชิ้นที่ขายไว้ จึงเกิน +1 · ควรบันทึกทันทีหลังนับแต่ละรายการ", "Cut-off captures system qty the moment the line is saved. The bill saved before that was already deducted, but the shelf count included that unit — so +1. Save each line right after counting it.", "Cut-off 在保存该行时截取系统数。保存前入系统的账单已扣减，但点货时包含该件，因此多 +1。应每盘完一行立即保存。"],
    },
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
    Q(
      ["ใบโอนระบุ 5 เครื่อง แต่กล่องมี 4 เครื่อง และมี 1 SN ที่ไม่อยู่ในใบโอน ควรทำอย่างไร", "The transfer lists 5 units, the box has 4, and one SN isn't on the document. What do you do?", "调拨单写 5 台，箱内 4 台，且有 1 个 SN 不在单上。怎么办？"],
      [
        ["สแกน 5 SN ตามใบเพื่อให้ครบ", "Scan the 5 SNs from the document so it's complete", "按单扫 5 个 SN 凑齐"],
        ["ไม่รับทั้งใบ ส่งกลับทันที", "Reject the whole transfer and send it back", "整单拒收立即退回"],
        ["สแกนเฉพาะ SN ที่มาถึงจริง ระบบจะแยกเป็น ขาด / ไม่ตรง ให้ติดตามเป็นเคส", "Scan only the SNs that actually arrived; the system marks missing / unexpected as cases to follow up", "只扫实际到货的 SN，系统会标出缺少/不符并立案跟进"],
        ["รับแบบไม่สแกน แล้วแก้สต๊อกทีหลัง", "Receive without scanning and fix stock later", "不扫直接收，之后再改库存"],
      ],
      2,
      ["สแกนตามของจริงเสมอ ระบบเทียบกับใบโอนและเปิดเคสผลต่างให้ทีมติดตาม", "Always scan what physically arrived; the system compares with the document and opens discrepancy cases.", "始终按实物扫描，系统与调拨单比对并开立差异案例。"],
    ),
    Q(
      ["เผลอยิง SN เดิมซ้ำ 2 ครั้งระหว่างสแกนรับ ระบบจะทำอย่างไร", "You accidentally scan the same SN twice while receiving. What does the system do?", "收货时不小心把同一 SN 扫了两次，系统会怎样？"],
      [
        ["แจ้งว่า \"ซ้ำ\" และไม่นับเพิ่ม", "Flags it as a duplicate and doesn't count it again", "提示“重复”且不重复计数"],
        ["นับเป็น 2 เครื่อง", "Counts it as two units", "算作 2 台"],
        ["ยกเลิกใบโอนทั้งใบ", "Cancels the whole transfer", "取消整张调拨单"],
        ["ส่ง SN นั้นกลับต้นทาง", "Sends that SN back to the source", "把该 SN 退回发货方"],
      ],
      0,
      ["ผลการสแกนแยกเป็น ครบ / ขาด / ไม่ตรง / ซ้ำ ให้เห็นทันที ไม่ต้องกังวลว่านับเกิน", "Scan results show OK / missing / unexpected / duplicate instantly, so nothing is double-counted.", "扫描结果即时显示齐全/缺少/不符/重复，不会重复计数。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนรับสินค้าโอนเข้าสาขา", "Order the steps to receive an incoming transfer", "将调拨收货的步骤排序"],
      items: [
        ["เปิดใบโอนที่มีป้าย \"เข้า\"", "Open the transfer marked \"In\"", "打开标有“入”的调拨单"],
        ["กด \"สแกนรับ\" ยิง SN ของจริง / กรอกจำนวนสินค้าไม่มี SN", "Press \"Scan receive\"; scan real SNs / enter qty for non-SN items", "点“扫描收货”，扫实物 SN / 填写无 SN 商品数量"],
        ["ตรวจผล ครบ / ขาด / ไม่ตรง / ซ้ำ", "Check results: OK / missing / unexpected / duplicate", "查看结果：齐全/缺少/不符/重复"],
        ["กด \"รับสินค้า\"", "Press \"Receive\"", "点“收货”"],
        ["ติดตามผลต่างที่ระบบเปิดเป็นเคส", "Follow up the discrepancy cases opened", "跟进系统开立的差异案例"],
      ],
      explain: ["ต้องสแกนก่อนกดรับ ระบบจึงรู้ว่า SN ไหนมาถึงจริง ส่วนที่ไม่ตรงถูกบันทึกเป็นผลต่างหลังกดรับ", "Scan before pressing Receive so the system knows which SNs arrived; mismatches are recorded as discrepancies on receipt.", "须先扫描再点收货，系统才知道哪些 SN 到货；不符项在收货后记为差异。"],
    },
    {
      q: ["เปิดหน้าโอนย้ายสินค้าตอนเช้า อยากรู้ว่าใบไหนเป็นงานของคุณที่ต้องทำก่อน ดูตรงไหน", "Opening Transfers in the morning, how do you see which transfers are your job first?", "早上打开调拨页，如何先看到哪些单据是您要处理的？"],
      choices: [
        ["ไล่อ่านทุกใบในชิป “ทั้งหมด”", "Read every transfer under “All”", "在「全部」里逐张查看"],
        ["ชิป/กล่อง “รอฉันทำ” แล้วอ่านคอลัมน์ “ต้องทำ” ของแต่ละแถว", "The “Needs me” chip/tile, then read each row's “Next step” column", "「待我处理」标签/方块，再看每行的「下一步」列"],
        ["หาตัวเลือกทิศทางที่มุมขวาบน", "Look for the direction select at the top right", "在右上角找方向下拉框"],
        ["ดูเฉพาะใบที่ “เสร็จแล้ว”", "Look only at “Done” transfers", "只看「完成」的单据"],
      ],
      answer: 1,
      explain: ["“รอฉันทำ” รวมใบที่ขั้นตอนตอนนี้เป็นหน้าที่ของคุณ (รับเข้า/สแกนออก/ยืนยันส่ง/อนุมัติ) และคอลัมน์ “ต้องทำ” บอกงานถัดไป · ชิปทิศทาง ขาเข้า/ขาออก อยู่ในแถวเดียวกับชิปกลุ่มงานแล้ว", "“Needs me” gathers transfers whose current step is yours (receive / scan out / dispatch / approve), and “Next step” spells out the job · the Incoming/Outgoing chips now sit in the same row as the work chips.", "「待我处理」汇集当前步骤由您负责的单据（收货/扫出/发货/审批），「下一步」列写明要做的事 · 入库/出库方向标签已与工作标签同一行。"],
    },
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
    Q(
      ["ผู้ขายส่งของมา 10 ชิ้น แต่ใบส่งของเขียน 12 ชิ้น ควรรับเข้าอย่างไร", "The supplier delivered 10 units but the delivery note says 12. How do you receive?", "供应商送来 10 件，但送货单写 12 件。怎么收货？"],
      [
        ["รับ 12 ตามใบส่งของ", "Receive 12 as per the note", "按送货单收 12"],
        ["รับ 10 ตามของจริง ใส่เลข PO/หมายเหตุ แล้วแจ้งหัวหน้าเรื่องส่วนต่าง", "Receive the 10 actually delivered, add the PO/note, and report the shortfall", "按实收 10 件入库，填写 PO/备注，并报告差额"],
        ["ไม่รับเลยจนกว่าของจะครบ", "Receive nothing until it's complete", "等货齐了再收"],
        ["รับ 12 แล้วนับสต๊อกปรับทีหลัง", "Receive 12 and fix it at the next count", "先收 12，盘点时再调"],
      ],
      1,
      ["รับเข้าตามของจริงเสมอ เลข PO และหมายเหตุช่วยตรวจย้อนกับใบส่งของได้", "Always receive what actually arrived; the PO and note let you reconcile with the delivery note.", "始终按实物收货，PO 和备注便于与送货单核对。"],
    ),
    Q(
      ["กด \"รับเข้าสต๊อก\" สำเร็จแล้ว สินค้าจะขายที่หน้าขายได้เมื่อไร", "After \"Receive into stock\" succeeds, when can the items be sold?", "“入库”成功后，商品何时可在收银页销售？"],
      [
        ["หลังหัวหน้าอนุมัติ", "After a supervisor approves", "主管批准后"],
        ["พรุ่งนี้หลังซิงก์กลางคืน", "Tomorrow after the overnight sync", "明天夜间同步后"],
        ["หลังนับสต๊อกรอบถัดไป", "After the next stock count", "下次盘点后"],
        ["ทันที — ระบบออกเลขใบรับและเพิ่มสต๊อกเลย", "Immediately — a receipt number is issued and stock increases", "立即 — 系统生成入库单号并增加库存"],
      ],
      3,
      ["รับเข้าแล้วสต๊อกเพิ่มทันทีและลงสมุดสต๊อก จึงต้องตรวจจำนวนให้ตรงก่อนกด", "Stock increases immediately and is logged, so check quantities before pressing.", "入库后库存立即增加并记入台账，因此提交前务必核对数量。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนรับสินค้าจากผู้ขายเข้าสต๊อก", "Order the steps to receive goods from a supplier", "将供应商到货入库的步骤排序"],
      items: [
        ["กรอกชื่อผู้จัดจำหน่าย เลข PO และหมายเหตุ", "Enter supplier, PO number and note", "填写供应商、PO 号和备注"],
        ["ค้นชื่อ/SKU แล้วเพิ่มสินค้า", "Search name/SKU and add products", "搜索名称/SKU 并添加商品"],
        ["แก้จำนวนให้ตรงของจริง", "Set quantities to what actually arrived", "按实物调整数量"],
        ["กด \"รับเข้าสต๊อก\"", "Press \"Receive into stock\"", "点“入库”"],
        ["ตรวจในประวัติรับเข้าล่าสุด", "Check it in recent receipts", "在最近入库记录中核对"],
      ],
      explain: ["หัวเอกสารช่วยตรวจย้อน จำนวนต้องตรงของจริงก่อนกดรับ เพราะสต๊อกเพิ่มทันที", "The header supports traceability; quantities must match reality before receiving because stock increases at once.", "单据头便于追溯；数量须与实物一致再入库，因为库存会立即增加。"],
    },
    {
      q: ["ที่หน้ารับสินค้าเข้า มีตาราง “รอรับเข้า / มีผลต่าง” แสดงใบโอนจากคลังกลาง ค้างรับ 5 ชิ้น ควรรับของชุดนี้อย่างไร", "On Goods receipt, the “Awaiting receipt / discrepancies” table shows a central-warehouse transfer with 5 units outstanding. How do you receive them?", "在入库页，「待收货 / 有差异」表显示一张中央仓调拨单待收 5 件，应如何收货？"],
      choices: [
        ["สร้างใบรับเข้าใหม่ในหน้านี้ 5 ชิ้น", "Create a new goods receipt here for 5 units", "在此页新建 5 件入库单"],
        ["ไปสแกนรับที่หน้า “โอนย้ายสินค้า” (กดลิงก์หรือคลิกแถว) ตาม SN จริง", "Receive it on the “Transfers” page (tap the link or the row), scanning the real SNs", "到「调拨」页按实物扫 SN 收货（点链接或点击该行）"],
        ["ขอปรับสต๊อกเพิ่ม 5 ชิ้น", "Request a +5 stock adjustment", "申请库存调整 +5"],
        ["รอให้ระบบรับเองอัตโนมัติ", "Wait for the system to receive it", "等系统自动收货"],
      ],
      answer: 1,
      explain: ["ของโอนจากสาขา/คลังต้องรับที่หน้าโอนสินค้า (สแกน SN ตามจริง) — ถ้ารับซ้ำในหน้ารับสินค้าเข้า สต๊อกจะเกินจริง หน้านี้ใช้รับของจากผู้จัดจำหน่ายโดยตรงเท่านั้น", "Branch/warehouse transfers are received on Transfers (scan real SNs) — receiving them again here would overstate stock. This page is only for direct supplier deliveries.", "门店/仓库调拨须在调拨页收货（按实物扫 SN）——在入库页重复收货会使库存虚高。此页仅用于供应商直送。"],
    },
  ],
  "pos-sn-gifts": [
    Q(
      ["ยิง SN ในช่องค้นหาแล้วขึ้น \"SN … อยู่ในตะกร้าแล้ว\" หมายความว่าอะไร", "Scanning an SN in search shows \"SN … is already in the cart\". What does it mean?", "在搜索框扫 SN 提示“SN … 已在购物车中”，是什么意思？"],
      [
        ["ระบบเพิ่มให้อีกชิ้นแล้ว", "Another unit was added", "又加了一件"],
        ["เครื่องนี้ถูกสแกนเข้าบิลนี้แล้ว — ตรวจบรรทัดในตะกร้า ไม่ต้องเพิ่มซ้ำ", "This unit is already on this bill — check the cart line; don't add again", "这台已在本单 — 检查购物车行，无需重复添加"],
        ["SN นี้ขายไปแล้ว", "The SN is already sold", "该 SN 已售出"],
        ["ต้องสร้างสินค้าใหม่", "A new product must be created", "需新建商品"],
      ],
      1,
      ["ระบบกัน SN ซ้ำในบิลเดียวกัน ถ้าลูกค้าซื้อ 2 เครื่อง ต้องยิง SN ของอีกเครื่องที่ต่างกัน", "The same SN can't appear twice on a bill; for two units scan the second unit's own SN.", "同一单不能出现重复 SN；买两台需扫第二台自己的 SN。"],
    ),
    Q(
      ["ลูกค้าซื้อ 3 เครื่อง แต่บรรทัดมีจำนวน 2 พอสแกน SN ที่ 3 ในหน้าต่าง SN ขึ้น \"สแกนครบจำนวนแล้ว\" ควรทำอย่างไร", "The customer buys 3 but the line qty is 2; the third SN shows \"Quantity reached\". What now?", "顾客买 3 台但行数量为 2，扫第 3 个 SN 提示“已达到数量”。怎么办？"],
      [
        ["สแกนซ้ำจนกว่าจะเข้า", "Keep scanning until it goes in", "反复扫直到成功"],
        ["ใส่ SN ที่ 3 ในหมายเหตุ", "Put the third SN in a note", "把第 3 个 SN 写在备注"],
        ["ขายเครื่องที่ 3 เป็นอีกบิล", "Sell the third on another bill", "第 3 台另开一单"],
        ["บันทึก/ปิดหน้าต่าง SN เพิ่มจำนวนในตะกร้าเป็น 3 แล้วสแกน SN ที่ 3", "Save/close the SN window, raise the cart qty to 3, then scan the third SN", "保存/关闭 SN 窗口，把数量改为 3，再扫第 3 个 SN"],
      ],
      3,
      ["จำนวน SN ที่สแกนได้ต้องไม่เกินจำนวนในบรรทัด เพิ่มจำนวนก่อนแล้วจึงสแกนเพิ่ม", "Scanned SNs can't exceed the line quantity — raise the quantity first.", "扫描的 SN 不能超过行数量 — 先增加数量。"],
    ),
    Q(
      ["กดชำระแล้วขึ้น \"SN ไม่ตรงกับคลังกลาง (JST) 1 รายการ\" เพื่อนแนะนำให้พิมพ์ SN ของอีกเครื่องที่ผ่านแทน ควรทำอย่างไร", "At Pay you get \"1 SN not valid in JST\". A colleague suggests typing another unit's SN that passes. What should you do?", "收款时提示“1 个 SN 与 JST 不符”。同事建议改填另一台能通过的 SN。应该怎么做？"],
      [
        ["ไม่ทำตาม — สแกน SN จากตัวเครื่องจริงอีกครั้ง ถ้ายังไม่ผ่าน หยิบเครื่องที่ถูกต้องและส่งมอบเครื่องนั้น แล้วแจ้งหัวหน้า", "Don't — rescan the real unit; if it still fails, take a valid unit and hand over that one, and tell a lead", "不照做 — 从实物重新扫描；仍不通过就换一台有效机器并交付该台，同时告知主管"],
        ["ทำตาม เพราะลูกค้ารีบ", "Do it — the customer is in a hurry", "照做，顾客赶时间"],
        ["ลบ SN ออกแล้วขายแบบไม่มี SN", "Delete the SN and sell without one", "删除 SN 按无 SN 销售"],
        ["ปิดหน้าจอแล้วเปิดใหม่", "Close and reopen the screen", "关闭重开页面"],
      ],
      0,
      ["ของที่ส่งมอบต้องเป็นเครื่องเดียวกับ SN ในบิล การสลับ SN ทำให้ประกัน การคืน และสต๊อก SN ผิดทั้งระบบ", "The unit handed over must match the bill's SN; swapping SNs breaks warranty, returns and SN stock everywhere.", "交付的机器必须与单据 SN 一致；调换 SN 会破坏保修、退货和全系统 SN 库存。"],
    ),
    Q(
      ["ลูกค้าบอกไม่ต้องการของแถมจากแคมเปญที่ระบบใส่ให้ แต่กดลบบรรทัดไม่ได้ เพราะอะไร และควรทำอย่างไร", "The customer doesn't want the campaign gift the system added, and you can't delete it. Why, and what do you do?", "顾客不要系统加入的活动赠品，但无法删除。为什么？怎么办？"],
      [
        ["เครื่องค้าง ให้รีสตาร์ท", "The device froze; restart", "设备卡住，重启"],
        ["ใส่ส่วนลดเท่าราคาของแถมแทน", "Add a discount equal to the gift's value", "改为打与赠品等值的折扣"],
        ["ของแถมแคมเปญคิดจากสิทธิ์ ลบเองไม่ได้ — แจ้งหัวหน้าตัดสินใจ", "Campaign gifts follow eligibility and can't be deleted — ask a supervisor to decide", "活动赠品按资格计算不能自行删除 — 请主管决定"],
        ["เปลี่ยนเป็นของแถมกดเองแล้วลบ", "Convert it to a manual gift and delete it", "改成手动赠品再删除"],
      ],
      2,
      ["บรรทัด \"ของแถมแคมเปญ\" ไม่มีปุ่มลบและแก้จำนวนไม่ได้ เพราะระบบคิดจากเงื่อนไขแคมเปญ", "\"Campaign gift\" lines have no delete button or qty control because the campaign rules drive them.", "“活动赠品”行没有删除按钮，也不能改数量，因为由活动规则决定。"],
    ),
    Q(
      ["เหนือตะกร้ามีกล่องแดงพร้อมปุ่ม \"ตรวจสิทธิ์ของแถมอีกครั้ง\" และกดชำระไม่ผ่าน ควรทำอย่างไร", "A red box with \"Re-check gift eligibility\" sits above the cart and Pay won't go through. What do you do?", "购物车上方出现红框和“重新检查赠品资格”按钮，收款无法通过。怎么办？"],
      [
        ["ลบสินค้าทั้งหมดแล้วเริ่มใหม่", "Delete everything and start again", "删除全部重来"],
        ["กดปุ่ม \"ตรวจสิทธิ์ของแถมอีกครั้ง\" ให้โหลดสิทธิ์สำเร็จ แล้วจึงกดชำระ", "Press \"Re-check gift eligibility\" until it loads, then Pay", "点“重新检查赠品资格”直到加载成功，再收款"],
        ["เปิด \"ขายก่อน\" เพื่อข้ามการตรวจ", "Turn on \"Sell now\" to skip the check", "开启“先售”跳过检查"],
        ["รอพรุ่งนี้", "Wait until tomorrow", "等到明天"],
      ],
      1,
      ["โหลดสิทธิ์ของแถมไม่สำเร็จ ระบบจะไม่ให้รับชำระจนกว่าจะตรวจใหม่ เพื่อไม่ให้ลูกค้าได้/เสียของแถมผิด", "If gift eligibility failed to load, payment is blocked until re-checked so customers don't get wrong gifts.", "赠品资格加载失败时，重新检查前无法收款，以免赠品给错。"],
    ),
    Q(
      ["ตอนกดชำระขึ้น \"กรุณาสแกน SN ของแถมให้ครบจำนวน\" ควรทำอย่างไร", "At Pay you see \"Please scan all gift SNs\". What do you do?", "收款时提示“请扫满赠品 SN”。怎么办？"],
      [
        ["ลบของแถมออก", "Remove the gift", "删除赠品"],
        ["ใส่ SN ของสินค้าหลักซ้ำให้ของแถม", "Reuse the main item's SN for the gift", "把主商品 SN 重复填给赠品"],
        ["ข้ามไป ไม่ต้องสนใจ", "Ignore it", "忽略"],
        ["สแกน SN ของตัวของแถมที่จะส่งมอบให้ครบ", "Scan the SN of each gift unit you'll hand over", "扫描将交付的每件赠品的 SN"],
      ],
      3,
      ["ของแถมที่เป็นสินค้ามี SN ต้องสแกนเหมือนสินค้าขาย เพื่อให้ตัดสต๊อกถูกเครื่อง", "Serialised gifts are scanned like sold items so the right units are deducted.", "带 SN 的赠品与商品一样需要扫描，以扣对机器。"],
    ),
    Q(
      ["ปุ่มรูปของขวัญ (ทำเป็นของแถม 0 บาท) ที่บรรทัดสินค้าปกติ ควรใช้เมื่อไร", "When should you use the gift icon (make it a 0-price gift) on a normal line?", "普通商品行上的礼物按钮（设为 0 元赠品）应在何时使用？"],
      [
        ["ตามนโยบายร้าน/ที่หัวหน้าอนุมัติเท่านั้น เพราะของแถมถูกบันทึกพร้อมต้นทุนในบิล", "Only per shop policy / supervisor approval — gifts are recorded with cost on the bill", "仅按门店政策/主管批准使用 — 赠品连同成本记入单据"],
        ["ทุกครั้งที่ลูกค้าขอ", "Whenever the customer asks", "顾客要求就用"],
        ["เมื่อสินค้าไม่มีราคา", "When the item has no price", "商品没定价时"],
        ["เพื่อลบของแถมแคมเปญ", "To remove a campaign gift", "用来删除活动赠品"],
      ],
      0,
      ["ของแถมกดเองไม่ได้มาจากแคมเปญ จึงต้องมีเหตุผลรองรับ ทุกรายการตรวจย้อนได้ในรายงาน", "Manual gifts don't come from a campaign, so they need justification; every one is traceable in reports.", "手动赠品不属于活动，必须有依据，每笔都可在报表中追溯。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนขายมือถือมี SN ที่ได้ของแถมจากแคมเปญ", "Order the steps to sell a serialised phone with a campaign gift", "将销售带 SN 手机并获活动赠品的步骤排序"],
      items: [
        ["ผูกลูกค้าก่อน ให้สิทธิ์ของแถมคิดถูกคน", "Link the customer first so gift eligibility is right", "先绑定客户，确保赠品资格正确"],
        ["ยิง SN ของเครื่องที่จะส่งมอบ", "Scan the SN of the unit you'll hand over", "扫描将交付机器的 SN"],
        ["ตรวจตัวนับ SN เป็นสีเขียว (ครบ)", "Check the SN counter is green (complete)", "确认 SN 计数为绿色（已满）"],
        ["ตรวจ/เปลี่ยนของแถม และสแกน SN ของแถม (ถ้ามี)", "Check/change the gift and scan its SN (if any)", "检查/更换赠品并扫描其 SN（如有）"],
        ["กดชำระ ระบบตรวจ SN กับคลังกลางก่อนรับเงิน", "Press Pay; SNs are checked with JST before payment", "点收款，系统先与中央仓校验 SN"],
      ],
      explain: ["สิทธิ์ของแถมบางแคมเปญขึ้นกับลูกค้า จึงผูกก่อน SN ต้องครบทั้งสินค้าและของแถมก่อนกดชำระ", "Some gift rights depend on the customer, so link first; SNs for both item and gift must be complete before Pay.", "部分赠品资格与客户相关，故先绑定；商品与赠品的 SN 都须在收款前扫满。"],
    },
  ],
  "pos-tax-invoice": [
    Q(
      ["ลูกค้าขอใบกำกับภาษีเต็มรูปของบิลเมื่อวาน แต่ในแท็บเอกสารคุณไม่เห็นปุ่มออกใบกำกับ ควรทำอย่างไร", "A customer wants a full tax invoice for yesterday's bill, but you see no issue button in Documents. What do you do?", "顾客要昨天账单的完整税票，但你在文档页看不到开票按钮。怎么办？"],
      [
        ["ทำใบกำกับในโปรแกรมอื่นให้ลูกค้าเอง", "Make one in another program", "用其他软件自己做一张"],
        ["บอกลูกค้าว่าออกไม่ได้", "Tell them it can't be done", "告诉顾客开不了"],
        ["คุณยังไม่มีสิทธิ์ออกใบกำกับเต็มรูป — ให้ผู้มีสิทธิ์ออกให้ หรือให้ลูกค้าขอผ่าน QR บนใบเสร็จ", "You lack the full-tax-invoice permission — have an authorised person issue it, or let the customer request via the receipt QR", "你没有开具完整税票的权限 — 请有权人员开具，或让顾客通过小票二维码申请"],
        ["ยกเลิกบิลแล้วขายใหม่", "Void and resell", "作废后重新销售"],
      ],
      2,
      ["ปุ่มออกใบกำกับเห็นเฉพาะคนที่มีสิทธิ์ ใบกำกับต้องออกจากระบบเพื่อให้เลขเอกสารต่อเนื่องและตรวจย้อนได้", "The issue button only shows for authorised users; invoices must come from the system so numbering stays sequential and auditable.", "开票按钮仅对有权限者显示；税票须由系统开具，编号才连续可审计。"],
    ),
    Q(
      ["ลูกค้าให้เลขผู้เสียภาษีมา 12 หลัก ควรทำอย่างไร", "The customer gives a 12-digit tax ID. What do you do?", "顾客给的纳税人识别号只有 12 位。怎么办？"],
      [
        ["ขอให้ลูกค้าตรวจและให้เลข 13 หลักที่ถูกต้อง — ระบบไม่ออกให้ถ้าไม่ครบ 13 หลัก", "Ask the customer to check and give the correct 13 digits — the system won't issue otherwise", "请顾客核对并提供正确的 13 位 — 不足 13 位系统不会开具"],
        ["เติม 0 ข้างหน้าให้ครบ", "Pad it with a leading 0", "前面补 0 凑够"],
        ["ใส่ไว้ช่องโทรศัพท์แทน", "Put it in the phone field", "填到电话栏"],
        ["ออกโดยเว้นเลขภาษีว่าง", "Issue it with the tax ID blank", "税号留空直接开"],
      ],
      0,
      ["เลขผู้เสียภาษีต้องมี 13 หลัก การเดาเลขทำให้ใบกำกับผิดและต้องยกเลิกออกใหม่", "Tax IDs have 13 digits; guessing makes the invoice wrong and it would have to be cancelled and reissued.", "纳税人识别号为 13 位；猜测会导致税票错误，需作废重开。"],
    ),
    Q(
      ["ผู้ซื้อเป็นบริษัทที่ใช้ที่อยู่สำนักงานใหญ่ ช่อง \"สาขา\" ควรกรอกอย่างไร", "The buyer is a company using its head-office address. What goes in \"Branch\"?", "购买方为使用总部地址的公司，“分支机构”栏怎么填？"],
      [
        ["ใส่ชื่อสาขาของร้านเรา", "Our shop's branch name", "填我们门店的名称"],
        ["ใส่ 99999", "Enter 99999", "填 99999"],
        ["ใส่เลขผู้เสียภาษีซ้ำ", "Repeat the tax ID", "重复填税号"],
        ["เว้นว่าง = สำนักงานใหญ่", "Leave it blank = head office", "留空 = 总部"],
      ],
      3,
      ["ช่องสาขาเว้นว่างหมายถึงสำนักงานใหญ่ ใส่เลขสาขาเฉพาะเมื่อผู้ซื้อเป็นสาขาของบริษัท", "A blank branch means head office; enter a branch number only for a company branch.", "分支机构留空即总部，仅当购买方为公司分支时才填分支编号。"],
    ),
    Q(
      ["ออกใบกำกับไปแล้ว ลูกค้าแจ้งว่าชื่อบริษัทสะกดผิด ควรทำอย่างไร", "After issuing, the customer says the company name is misspelled. What do you do?", "开具后顾客说公司名称拼错。怎么办？"],
      [
        ["ออกใบที่สองโดยไม่ยกเลิกใบแรก", "Issue a second one without cancelling the first", "不作废第一张直接再开一张"],
        ["ใช้ \"แก้ข้อมูลผู้ซื้อ (ยกเลิกใบเดิม…)\" ใส่ข้อมูลใหม่และเหตุผล ระบบยกเลิกใบเดิมและออกเลขใหม่", "Use \"Edit buyer details (cancel the original…)\" with new details and a reason; the original is cancelled and a new number issued", "用“修改购买方信息（作废原发票…）”，填写新信息和原因；原票作废并生成新编号"],
        ["แก้ชื่อในไฟล์ PDF เอง", "Edit the PDF yourself", "自己改 PDF"],
        ["ยกเลิกบิลขาย", "Void the sale", "作废销售单"],
      ],
      1,
      ["ใบกำกับที่ออกแล้วแก้ตรง ๆ ไม่ได้ ต้องยกเลิกพร้อมเหตุผลแล้วออกใบใหม่ เลขเดิมไม่ถูกนำกลับมาใช้", "Issued invoices can't be edited; cancel with a reason and reissue — the old number is never reused.", "已开税票不能直接修改，须注明原因作废后重开，旧号不再使用。"],
    ),
    Q(
      ["ลูกค้าสแกน QR บนใบเสร็จแล้วกรอกขอใบกำกับเต็มรูป ฝั่งร้านจะเห็นอะไร", "The customer scanned the receipt QR and requested a full tax invoice. What does the shop see?", "顾客扫小票二维码并申请了完整税票，门店会看到什么？"],
      [
        ["ไม่มีอะไร ต้องให้ลูกค้าโทรมา", "Nothing — they must phone in", "什么都没有，须顾客来电"],
        ["อีเมลแจ้งเตือนเท่านั้น", "Only an email", "只有一封邮件"],
        ["แถบสีเหลือง \"ลูกค้าขอใบกำกับภาษีเต็มรูปผ่านลิงก์ใบเสร็จ\" ในแท็บเอกสารของบิล พร้อมปุ่มตรวจข้อมูลแล้วออก", "A yellow banner \"Customer requested a full tax invoice via the receipt link\" in the bill's Documents tab with a review-and-issue button", "账单文档页出现黄色提示“客户通过收据链接申请完整增值税发票”及核对开具按钮"],
        ["ใบกำกับถูกออกให้อัตโนมัติ", "The invoice is issued automatically", "税票自动开出"],
      ],
      2,
      ["คำขอของลูกค้าเติมข้อมูลในฟอร์มให้ แต่ยังต้องมีคนที่มีสิทธิ์ตรวจแล้วกดออก ออกแล้วลิงก์ของลูกค้าจะมีปุ่มดูใบกำกับ", "The request prefills the form, but an authorised person still reviews and issues it; then the customer's link shows the invoice.", "申请会自动填好表单，但仍需有权人员核对后开具；开具后顾客链接会显示税票。"],
    ),
    Q(
      ["บิลมีใบกำกับเต็มรูปแล้ว ลูกค้าได้ของมีรอยเล็กน้อย ร้านตกลงชดเชย 500 บาทโดยไม่รับคืนสินค้า ใช้เอกสารอะไร", "The bill has a full tax invoice. The item has a small scratch and the shop agrees to compensate 500 without a return. Which document?", "该单已开完整税票。商品有轻微划痕，门店同意补偿 500 且不退货。用什么单据？"],
      [
        ["ใบลดหนี้ (ต้องมีสิทธิ์) กรอกยอดรวม VAT ช่องทางคืนเงิน และเหตุผล", "A credit note (needs permission): amount incl. VAT, refund method and reason", "贷项通知单（需权限）：含 VAT 金额、退款方式及原因"],
        ["คืนสินค้าทั้งชิ้นแล้วขายใหม่ราคาถูกลง", "Return the item and resell it cheaper", "整件退货再低价重卖"],
        ["ส่วนลดท้ายบิลย้อนหลัง", "A retroactive bill discount", "追加整单折扣"],
        ["จ่ายเงินสดจากลิ้นชักโดยไม่บันทึก", "Pay cash from the drawer without recording", "从钱箱付现金不登记"],
      ],
      0,
      ["ใบลดหนี้ใช้ลดราคาหลังขายโดยไม่มีสินค้าคืน สต๊อกไม่เปลี่ยน และลดได้ไม่เกินยอดคงเหลือที่ระบบบอก", "Credit notes reduce price after sale without a return; stock is unchanged and the amount is capped by the remaining creditable amount.", "贷项通知单用于售后降价且无退货，库存不变，金额不超过系统显示的可减免余额。"],
    ),
    Q(
      ["ลูกค้าทำใบเสร็จหาย ขอสำเนา ควรทำอย่างไร", "The customer lost the receipt and wants a copy. What do you do?", "顾客丢了小票想要副本。怎么办？"],
      [
        ["ขายบิลใหม่ให้ลูกค้า", "Ring up a new bill", "重新开一张销售单"],
        ["เขียนใบเสร็จด้วยมือ", "Handwrite a receipt", "手写一张收据"],
        ["บอกว่าทำไม่ได้", "Say it's not possible", "说做不到"],
        ["เปิดบิลแล้วกด \"พิมพ์ซ้ำ\" (พิมพ์ว่า สำเนา / REPRINT) หรือส่งลิงก์/PDF จากแท็บเอกสาร", "Open the bill and press \"Reprint\" (marked COPY / REPRINT) or send the link/PDF from Documents", "打开账单点“补打”（标注副本 / 补打）或从文档页发送链接/PDF"],
      ],
      3,
      ["พิมพ์ซ้ำจะมีคำว่าสำเนากำกับ ไม่ใช่บิลใหม่ ยอดขายไม่เปลี่ยน", "A reprint is marked as a copy — not a new bill — and sales don't change.", "补打会标注为副本，并非新单，销售额不变。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนออกใบกำกับภาษีเต็มรูปให้ลูกค้า", "Order the steps to issue a full tax invoice", "将开具完整税票的步骤排序"],
      items: [
        ["หาบิลด้วยเลขบิลหรือชื่อลูกค้า", "Find the bill by number or customer name", "按单号或客户姓名查找账单"],
        ["เปิดบิล", "Open the bill", "打开账单"],
        ["ไปแท็บ \"เอกสาร\"", "Go to the \"Documents\" tab", "进入“文档”页"],
        ["ตรวจ/กรอกข้อมูลผู้ซื้อ: ชื่อ เลข 13 หลัก สาขา ที่อยู่", "Check/enter buyer: name, 13-digit ID, branch, address", "核对/填写购买方：名称、13 位税号、分支、地址"],
        ["กดออกใบกำกับ", "Press issue", "点开具"],
        ["ส่งลิงก์หรือ PDF ให้ลูกค้า", "Send the link or PDF to the customer", "把链接或 PDF 发给顾客"],
      ],
      explain: ["ข้อมูลผู้ซื้อต้องถูกก่อนกดออก เพราะเลขเอกสารรันต่อเนื่องและแก้ได้ด้วยการยกเลิกออกใบใหม่เท่านั้น", "Buyer details must be right before issuing, since numbers are sequential and corrections require cancel-and-reissue.", "开具前购买方信息必须正确，因为编号连续，更正只能作废重开。"],
    },
    {
      q: ["ลูกค้าโทรมาขอใบกำกับภาษีของบิลเมื่อสัปดาห์ก่อน จำเลขบิลไม่ได้ ให้มาแค่เบอร์โทร ที่หน้า “รายการบิล” ควรทำอย่างไร", "A customer phones for a tax invoice of last week's bill but only gives their phone number. On Orders, what do you do?", "顾客来电要上周单据的税票，只记得电话号码。在「账单列表」应怎么做？"],
      choices: [
        ["บอกว่าต้องมีเลขบิลเท่านั้น", "Say the bill number is required", "告诉对方必须有单号"],
        ["เลือกช่วง “7 วัน” หรือ “30 วัน” แล้วพิมพ์เบอร์โทรในช่องค้นหา ตรวจคอลัมน์ “พบจาก” แล้วเปิดบิล", "Set the range to “7 days” or “30 days”, type the phone in search, check “Matched by”, then open the bill", "把范围设为「7 天」或「30 天」，在搜索框输入电话，看「匹配」列后打开单据"],
        ["ขายบิลใหม่ให้แล้วออกใบกำกับ", "Make a new sale and issue the invoice", "重新开单再开税票"],
        ["ค้นที่หน้าสต๊อกสินค้า", "Search on the Stock page", "在库存页搜索"],
      ],
      answer: 1,
      explain: ["ช่องค้นหาหน้ารายการบิลค้นด้วยเบอร์โทรได้ (4 ตัวท้ายก็ได้) และบอกว่าเจอจากอะไร — ตรวจยอด/สินค้ากับลูกค้าก่อนออกเอกสาร", "The Orders search accepts phone numbers (even the last 4 digits) and shows what matched — confirm the amount/items with the customer before issuing.", "账单列表搜索支持电话（后 4 位也可）并显示命中原因——开票前先与顾客核对金额/商品。"],
    },
  ],
  "pos-troubleshoot": [
    Q(
      ["กดยืนยันรับเงินแล้วหน้าจอค้าง ลูกค้าถูกหักบัตรแล้ว คุณไม่แน่ใจว่าบิลบันทึกหรือยัง ควรทำอย่างไร", "You pressed Confirm, the screen froze, the card was charged, and you're unsure the bill saved. What now?", "点确认后屏幕卡住，顾客已扣款，你不确定单据是否保存。怎么办？"],
      [
        ["ให้ลูกค้ารูดบัตรใหม่อีกครั้ง", "Have the customer swipe again", "让顾客再刷一次"],
        ["เปิด \"ตรวจรายการรับชำระ\" — ถ้า \"บันทึกกลางแล้ว\" แปลว่ามีบิลแล้ว ห้ามเก็บเงินซ้ำ ถ้าไม่แน่ใจแจ้งหัวหน้า", "Open Checkout recovery — \"Saved centrally\" means the bill exists; never charge again; if unsure, tell a supervisor", "打开“收款核查” — “已中央记录”表示单据已存在，切勿再收；不确定就告知主管"],
        ["ยกเลิกบิลล่าสุดแล้วขายใหม่", "Void the latest bill and resell", "作废最新单据再重卖"],
        ["ปิดกะทันที", "Close the shift", "立即关班"],
      ],
      1,
      ["ศูนย์ตรวจสอบบอกสถานะจริงของรายการก่อนรับเงินซ้ำ การให้รูดซ้ำโดยไม่ตรวจเสี่ยงหักเงินลูกค้าสองครั้ง", "Recovery shows the real status before any second charge; re-swiping without checking risks charging twice.", "核查中心会显示真实状态；不核查就重刷可能重复扣款。"],
    ),
    Q(
      ["ไอคอน Wi-Fi มุมขวาบนเป็นสีส้มมีขีด กดชำระแล้วขึ้น \"เชื่อม Checkout กลางไม่สำเร็จ\" ควรทำอย่างไร", "The Wi-Fi icon is orange and crossed; Pay shows \"Could not reach central Checkout\". What do you do?", "右上 Wi-Fi 图标为橙色划线，点收款提示“连接中央结账失败”。怎么办？"],
      [
        ["รับเงินไปก่อน แล้วออกบิลทีหลัง", "Take the money now and bill later", "先收钱后开单"],
        ["ล้างตะกร้าแล้วให้ลูกค้ากลับมาใหม่", "Clear the cart and ask them to come back", "清空购物车让顾客改天再来"],
        ["กดชำระซ้ำรัว ๆ จนผ่าน", "Keep pressing Pay until it works", "连续猛点收款直到成功"],
        ["พักบิล (F4) รอเน็ตกลับ แล้วเรียกบิลคืนมาชำระ — ยังไม่รับเงินจนกว่าระบบพร้อม", "Hold the bill (F4), wait for the network, resume and pay — no money until the system is ready", "挂单（F4），等网络恢复取回再收款 — 系统就绪前不收钱"],
      ],
      3,
      ["ระบบจริงต้องจองสต๊อกและบันทึกบิลกับระบบกลาง ออฟไลน์อยู่จึงรับชำระไม่ได้ พักบิลไว้ไม่ต้องยิงใหม่", "The live system must reserve stock and save centrally, so payment can't happen offline; holding keeps the cart.", "正式系统需与中央系统预留库存并保存单据，离线无法收款；挂单可保留购物车。"],
    ),
    Q(
      ["กดชำระแล้วขึ้น \"สินค้ายังไม่ได้ตั้งราคา 1 รายการ\" ควรทำอย่างไร", "Pay shows \"1 item has no price yet\". What do you do?", "点收款提示“1 个商品尚未定价”。怎么办？"],
      [
        ["ให้หัวหน้าแบรนด์ตั้งราคาที่หลังบ้าน หรือเปิด \"ขายก่อน\" เพื่อกรอกราคาขายจริงให้หัวหน้าตรวจ", "Ask the brand lead to set the price, or use \"Sell now\" to enter the actual price for review", "请品牌负责人在后台定价，或开启“先售”填写实际售价供主管审核"],
        ["ทำเป็นของแถม 0 บาท", "Make it a 0-price gift", "设为 0 元赠品"],
        ["ใส่ส่วนลดติดลบ", "Add a negative discount", "加负折扣"],
        ["ขายเป็นสินค้าตัวอื่นที่ราคาใกล้เคียง", "Sell it as a similar-priced product", "当作价格相近的其他商品卖"],
      ],
      0,
      ["ระบบห้ามออกบิล 0 บาทสำหรับสินค้าขาย ทางออกที่ถูกคือให้ตั้งราคา หรือขายก่อนแล้วให้หัวหน้าตรวจราคา", "Zero-price sale lines are blocked; set the price, or sell now and let a lead review the price.", "禁止 0 元销售行；应定价，或先售后由主管审核价格。"],
    ),
    Q(
      ["กดชำระแล้วขึ้น \"ราคาเปลี่ยน — อัปเดต 1 รายการในตะกร้าแล้ว\" ควรทำอย่างไร", "Pay shows \"Prices changed — updated 1 cart line\". What now?", "点收款提示“价格已变动 — 已更新 1 项”。怎么办？"],
      [
        ["ใช้ราคาเดิมที่บอกลูกค้าไว้ โดยใส่ส่วนลดชดเชยเองเกินสิทธิ์", "Keep the old price with a manual discount above your limit", "按之前报价，自行超权限打折补差"],
        ["รีเฟรชหน้าจนราคาเดิมกลับมา", "Refresh until the old price comes back", "刷新到旧价格恢复"],
        ["แจ้งยอดใหม่กับลูกค้า แล้วกดชำระอีกครั้ง", "Tell the customer the new total, then press Pay again", "告知顾客新金额后再次收款"],
        ["ยกเลิกการขาย", "Cancel the sale", "取消销售"],
      ],
      2,
      ["ราคาช่วงเวลาเริ่ม/หมดระหว่างขาย ระบบปรับราคาในตะกร้าให้ตรงเซิร์ฟเวอร์ ต้องยืนยันยอดใหม่กับลูกค้าก่อนรับเงิน", "A timed price started/ended mid-sale; the cart was aligned with the server — confirm the new total before taking money.", "销售中时段价格开始/结束，购物车已与服务器同步，收款前须与顾客确认新金额。"],
    ),
    Q(
      ["ลูกค้าถือสินค้าแบรนด์ X มาจากโซนจัดแสดง แต่ค้นในหน้าขายไม่เจอเลย สาขานี้ไม่ได้ขายแบรนด์ X สาเหตุและทางแก้คือ", "A customer brings a brand-X item from a display area, but search finds nothing; this branch doesn't sell brand X. Cause and fix?", "顾客从展示区拿来 X 品牌商品，但收银页搜不到；本店不销售 X 品牌。原因和解决？"],
      [
        ["ระบบเสีย ต้องรีสตาร์ท", "The system is broken; restart", "系统坏了，重启"],
        ["หน้าขายแสดงเฉพาะแบรนด์ที่สาขาขาย — ขายไม่ได้ตอนนี้ ให้หัวหน้าตรวจการตั้งค่าแบรนด์ของสาขา", "The sell page shows only brands the branch sells — it can't be sold now; ask a lead to check the branch's brands", "收银页只显示本店销售的品牌 — 现在无法销售，请主管检查门店品牌设置"],
        ["ขายเป็นสินค้าแบรนด์อื่นที่คล้ายกัน", "Sell it as a similar item of another brand", "当作其他品牌的类似商品卖"],
        ["สร้างสินค้าใหม่ในหน้าขาย", "Create the product from the sell page", "在收银页新建商品"],
      ],
      1,
      ["สินค้าในหน้าขายกรองตามแบรนด์ของสาขา การยิง SN แบรนด์ที่สาขาไม่ได้ขายก็จะถูกบล็อกเช่นกัน", "Sell-page products are filtered by the branch's brands; scanning an SN of an unsold brand is blocked too.", "收银页商品按门店品牌筛选；扫描本店不售品牌的 SN 同样会被拦截。"],
    ),
    Q(
      ["หลังขาย หัวแผงใบเสร็จขึ้น \"บันทึกบิลแล้ว · JST ยังไม่รับ\" ควรทำอย่างไร", "After the sale, the receipt panel header says \"Saved · JST rejected\". What do you do?", "成交后小票面板标题显示“已保存 · JST 拒收”。怎么办？"],
      [
        ["ยกเลิกบิลแล้วขายใหม่ทันที", "Void and resell immediately", "立即作废重卖"],
        ["ให้ลูกค้าคืนของ", "Ask the customer to return the goods", "让顾客退货"],
        ["ไม่ต้องสนใจ", "Ignore it", "不用理会"],
        ["บิลอยู่ในระบบแล้ว — เปิดบิลดูสาเหตุ แล้วแจ้งหัวหน้า/ทีมคลังกลางแก้ แล้วค่อยส่งใหม่", "The bill exists — open it to see the cause, tell the lead/central team to fix it, then resend", "单据已存在 — 打开查看原因，告知主管/中央仓修正后重新发送"],
      ],
      3,
      ["บิลถูกบันทึกแล้ว แค่คลังกลางยังไม่รับ (เช่น SKU ยังไม่เปิดใน JST หรือสต๊อก JST ไม่พอ) การขายซ้ำจะทำให้ยอดซ้ำ", "The bill is saved; only the central warehouse hasn't accepted it (e.g. SKU not enabled, JST stock short). Reselling duplicates the sale.", "单据已保存，只是中央仓未接收（如未开通 SKU、JST 库存不足）；重卖会导致重复销售。"],
    ),
    Q(
      ["ใส่คูปองแล้วขึ้นสีแดง \"กรุณาเลือกลูกค้าสมาชิกก่อนใช้สิทธิ์\" ควรทำอย่างไร", "A coupon shows red \"Please select a member customer first\". What do you do?", "使用优惠券提示红字“请先选择会员客户”。怎么办？"],
      [
        ["ผูกลูกค้าสมาชิกกับบิล แล้วใส่คูปองอีกครั้ง", "Link the member customer to the bill, then apply the coupon again", "先给本单绑定会员客户，再重新使用优惠券"],
        ["ใช้ส่วนลดท้ายบิลเท่ามูลค่าคูปองแทน", "Use an equal bill discount instead", "改用等额整单折扣"],
        ["ผูกลูกค้าคนอื่นที่เป็นสมาชิก", "Link some other member", "绑定其他会员"],
        ["ใช้คูปองไม่ได้ตลอดไป", "The coupon can never be used", "这张券永远不能用"],
      ],
      0,
      ["คูปองบางแบบจำกัดเฉพาะสมาชิกหรือกลุ่มลูกค้า ต้องผูกลูกค้าตัวจริงก่อน การผูกคนอื่นคือการใช้สิทธิ์แทน", "Some coupons are member- or segment-only; link the real customer first — linking someone else is misusing their rights.", "部分券仅限会员或特定客群，须先绑定本人；绑定他人属于冒用权益。"],
    ),
    {
      type: "order",
      q: ["เจอ \"มีรายการรับชำระเดิมค้างอยู่\" เรียงขั้นตอนแก้ให้ถูก", "You hit \"A previous payment is still pending\". Order the fix", "遇到“存在未完成的收款”，请将处理步骤排序"],
      items: [
        ["อ่านข้อความแจ้งเตือนให้ครบ", "Read the alert in full", "完整阅读提示"],
        ["เปิดเมนู \"ตรวจรายการรับชำระ\"", "Open Checkout recovery", "打开“收款核查”"],
        ["ดูสถานะรายการ (บันทึกกลางแล้ว / กำลังรับชำระ / ยกเลิกก่อนรับเงิน)", "Check the status (saved centrally / collecting / cancelled before payment)", "查看状态（已中央记录 / 收款中 / 收款前取消）"],
        ["ยังไม่ได้รับเงินจริง → ปลดจอง · ไม่แน่ใจ → แจ้งหัวหน้า", "No money taken → release · unsure → tell a supervisor", "确实未收款 → 释放 · 不确定 → 告知主管"],
        ["กลับหน้าขาย แล้วกดชำระใหม่", "Return to the sell page and Pay again", "回到收银页重新收款"],
      ],
      explain: ["ต้องรู้สถานะจริงก่อนตัดสินใจ ปลดจองได้เฉพาะเมื่อมั่นใจว่ายังไม่ได้รับเงิน เพื่อกันการเก็บเงินซ้ำ", "Know the real status before acting; release only when sure no money was taken, to prevent double charging.", "先了解真实状态再处理；只有确定未收款才释放，以防重复收款。"],
    },
  ],

  // ───────────────────────── ลูกค้า ─────────────────────────
  "cust-history": [
    Q(
      ["ลูกค้าโทรมาถามว่า \"เคยซื้อหูฟังที่สาขาอื่นเมื่อปีที่แล้ว ยังอยู่ในประกันไหม\" คุณอยู่คนละสาขา ควรทำอย่างไร", "A customer calls: \"I bought headphones at another branch last year — still under warranty?\" You're at a different branch. What do you do?", "客户来电：「去年在别的门店买的耳机还在保修吗？」你在另一家门店，应怎么做？"],
      [
        ["บอกให้ลูกค้าไปถามสาขาที่ซื้อเอง", "Tell them to ask the branch where they bought it", "让客户自己去购买门店问"],
        ["ค้นชื่อ/เบอร์ลูกค้า เปิดโปรไฟล์ แล้วดู \"ประวัติการซื้อ\" ซึ่งรวมบิลทุกสาขา", "Search their name/phone, open the profile and check Purchase history, which includes every branch", "搜索姓名/电话，打开档案查看包含所有门店的「购买记录」"],
        ["ขอให้ลูกค้าส่งรูปใบเสร็จมาก่อนเท่านั้น", "Only accept a photo of the receipt", "只能让客户先发小票照片"],
        ["เปิดหน้ายอดขายแล้วไล่ดูทุกบิลของปีที่แล้ว", "Scroll through every bill from last year in Sales", "在销售页逐张翻看去年的单据"],
      ],
      1,
      ["โปรไฟล์ลูกค้ารวมบิลจากทุกสาขาพร้อมรายการสินค้าและสถานะ จึงตอบเรื่องประกัน/เคลมได้ทันทีโดยไม่ต้องโยนให้สาขาอื่น", "The profile shows bills from every branch with items and status, so you can answer warranty questions immediately.", "客户档案汇总所有门店单据及商品与状态，可立即回答保修问题。"],
    ),
    Q(
      ["หัวหน้าอยากโทรชวนลูกค้าที่ไม่ได้มาซื้อนานแล้วให้กลับมา ควรเริ่มจากตรงไหน", "Your manager wants to call customers who haven't bought in a long time. Where do you start?", "主管想致电召回很久没来的客户，应从哪里开始？"],
      [
        ["กดกลุ่ม \"หายไป\" ในแถบกลุ่มลูกค้า", "Tap the \"Lost\" segment", "点「流失」分组"],
        ["กดกลุ่ม \"ลูกค้าใหม่\"", "Tap the \"New\" segment", "点「新客户」分组"],
        ["เรียงตามชื่อ A–Z", "Sort by name A–Z", "按姓名 A–Z 排序"],
        ["กดปุ่มตัดแต้มหมดอายุ", "Press Expire points", "点清理过期积分"],
      ],
      0,
      ["กลุ่ม \"หายไป\" คือคนที่เคยซื้อแต่ไม่กลับมานาน เหมาะกับการโทรชวนกลับ (ติดต่อเฉพาะคนที่ยินยอม PDPA)", "\"Lost\" = past buyers who haven't returned — ideal for win-back calls (only contact those who consented).", "「流失」= 曾购买但久未回来的客户，适合召回（仅联系已同意者）。"],
    ),
    Q(
      ["ลูกค้าบอกว่า \"แต้มหายไป 300 แต้ม\" คุณควรดูตรงไหนก่อนตอบ", "A customer says \"300 points disappeared\". What do you check first?", "客户说「少了 300 积分」，应先查看哪里？"],
      [
        ["กลุ่มลูกค้าในหน้าภาพรวม", "The segment chart on Overview", "概览页的客户分组"],
        ["ยอดซื้อเฉลี่ยต่อบิล", "Average spend per bill", "客单价"],
        ["\"ประวัติแต้ม & เครดิต\" ในโปรไฟล์ ที่บอกทุกการได้/ใช้/หมดอายุ/ปรับมือ", "\"Points & credit history\" in the profile — every earn, redeem, expiry and manual adjustment", "档案中的「积分与储值记录」— 所有获得/使用/过期/手动调整"],
        ["เติมแต้มคืนให้ 300 แต้มทันที", "Add 300 points back right away", "立即补回 300 积分"],
      ],
      2,
      ["ประวัติแต้มบอกว่าแต้มหายเพราะใช้ หมดอายุ หรือถูกปรับ และโยงกลับไปที่บิลได้ — ตรวจก่อน อย่าเติมให้โดยไม่รู้สาเหตุ", "The points history shows whether points were redeemed, expired or adjusted, linked to bills — check before adding anything back.", "积分记录显示是使用、过期还是调整，并可追溯单据 — 先查明原因，勿直接补分。"],
    ),
    Q(
      ["ลูกค้ามีแต้มแบรนด์ A 500 แต้ม วันนี้มาซื้อสินค้าแบรนด์ B แล้วขอใช้แต้มนั้น ข้อใดถูก", "A customer has 500 points with brand A and wants to use them on a brand B purchase today. Which is right?", "客户有 A 品牌 500 积分，今天买 B 品牌商品想用这些积分，哪项正确？"],
      [
        ["ใช้ได้ เพราะแต้มรวมทุกแบรนด์", "Yes, points are pooled across brands", "可以，积分全品牌通用"],
        ["ใช้ได้ครึ่งเดียว", "Only half can be used", "只能用一半"],
        ["ให้ผู้ดูแลย้ายแต้มไปแบรนด์ B ทุกครั้ง", "Have an admin move the points to brand B each time", "每次让管理员把积分转到 B 品牌"],
        ["ใช้ไม่ได้ — แต้มและเครดิตแยกกระเป๋าตามแบรนด์ ใช้ได้เฉพาะแบรนด์นั้น", "No — points and credit are kept in per-brand wallets and only work with that brand", "不可以 — 积分与储值按品牌分钱包，只能在该品牌使用"],
      ],
      3,
      ["กระเป๋าสิทธิ์แยกแบรนด์ แต้มแบรนด์ A ใช้กับแบรนด์ A เท่านั้น อธิบายลูกค้าอย่างสุภาพ", "Wallets are per brand — brand A points work with brand A only. Explain politely.", "钱包按品牌区分 — A 品牌积分只能用于 A 品牌，请礼貌说明。"],
    ),
    Q(
      ["ลูกค้าซื้อแล้วบอกว่าจะกลับมาซื้ออุปกรณ์เสริมสัปดาห์หน้า คุณอยากเตือนตัวเองให้โทรหา ควรใช้อะไร", "A customer says they'll come back for accessories next week; you want a reminder to call. What do you use?", "客户说下周再来买配件，你想提醒自己致电，应使用什么？"],
      [
        ["เพิ่ม \"งานติดตาม\" ในโปรไฟล์พร้อมวันนัด แล้วติ๊กเมื่อโทรแล้ว", "Add a follow-up task with a due date in the profile, tick it after calling", "在档案中添加带日期的跟进任务，致电后打勾"],
        ["จดใส่กระดาษแปะเครื่อง", "Write it on a sticky note", "写在便利贴上"],
        ["ปรับแต้มพร้อมหมายเหตุ", "Adjust points with a note", "调整积分并写备注"],
        ["บันทึกในช่องอีเมลของลูกค้า", "Type it into their email field", "写在客户邮箱栏"],
      ],
      0,
      ["งานติดตามรวมอยู่ที่แท็บ \"ติดตามลูกค้า\" ทั้งทีมเห็น งานเลยกำหนดขึ้นสีแดง จึงไม่ลืม", "Follow-ups gather in the Follow-ups tab for the team; overdue ones turn red.", "跟进任务汇总在「客户跟进」标签，团队可见，逾期变红。"],
    ),
    Q(
      ["ข้อใดเป็นการใช้ข้อมูลลูกค้าที่ \"ไม่ถูกต้อง\"", "Which use of customer data is NOT acceptable?", "以下哪项客户数据用法「不正确」？"],
      [
        ["เปิดดูประวัติซื้อเพื่อเช็คประกัน", "Checking purchase history for warranty", "查看购买记录核对保修"],
        ["ส่งรายชื่อและเบอร์ลูกค้าให้เพื่อนที่ขายประกันภายนอก", "Sending customer names and phones to a friend who sells insurance", "把客户名单和电话发给外部卖保险的朋友"],
        ["โทรหาลูกค้าที่ยินยอมรับข่าวสาร", "Calling customers who consented to news", "致电已同意接收资讯的客户"],
        ["บันทึกมุมมองไว้ใช้ในทีม", "Saving a view for the team", "保存视图供团队使用"],
      ],
      1,
      ["ข้อมูลลูกค้าเป็นข้อมูลส่วนบุคคลตาม PDPA ห้ามส่งออกนอกบริษัท และติดต่อเฉพาะคนที่ยินยอม", "Customer data is personal data under PDPA — never share it outside the company, and only contact those who consented.", "客户资料属 PDPA 个人信息，不得外传，仅联系已同意者。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนตอบลูกค้าที่ถามเรื่องบิลเก่าจากหน้าลูกค้า", "Order the steps to answer a customer asking about an old bill", "按顺序排列从客户页查询旧单据的步骤"],
      items: [
        ["เปิดแท็บ \"รายชื่อลูกค้า\"", "Open the Customers list tab", "打开「客户列表」标签"],
        ["พิมพ์ชื่อหรือเบอร์ในช่องค้นหา", "Type the name or phone in search", "在搜索框输入姓名或电话"],
        ["กดแถวลูกค้าเพื่อเปิดโปรไฟล์", "Tap the row to open the profile", "点击客户行打开档案"],
        ["ดู \"ประวัติการซื้อ\" หาบิลที่ถาม", "Find the bill in Purchase history", "在「购买记录」中找到该单据"],
      ],
      explain: ["ค้นให้เจอคนก่อน → เปิดโปรไฟล์ → ดูประวัติการซื้อซึ่งรวมทุกสาขา", "Find the person → open profile → read the cross-branch purchase history.", "先找到客户 → 打开档案 → 查看跨门店购买记录。"],
    },
  ],
  "cust-manage": [
    Q(
      ["ลูกค้าโทรมาขอสมัครสมาชิก บอกชื่อและเบอร์ 081-234-5678 ก่อนกด \"ลูกค้าใหม่\" ควรทำอะไร", "A customer phones to sign up, giving a name and 081-234-5678. Before pressing \"New customer\", what should you do?", "客户来电要注册会员，提供姓名和 081-234-5678。点「新客户」前应做什么？"],
      [
        ["ไม่ต้องทำอะไร ระบบกันเบอร์ซ้ำให้อยู่แล้ว", "Nothing — the system blocks duplicate phones", "无需操作，系统会阻止重复电话"],
        ["ใส่ชื่อเล่นไว้ก่อน ค่อยแก้ทีหลัง", "Enter a nickname now and fix it later", "先填昵称，以后再改"],
        ["ค้นเบอร์ในช่องค้นหาก่อน ถ้าเจออยู่แล้วให้ใช้รายเดิม", "Search the phone first; if found, use that record", "先在搜索框查电话，已存在就用原记录"],
        ["ขอเลขผู้เสียภาษีก่อนเสมอ", "Always ask for a tax ID first", "必须先要税号"],
      ],
      2,
      ["ฟอร์มสร้างลูกค้าไม่ได้ห้ามเบอร์ซ้ำ ถ้าไม่ค้นก่อนจะเกิด 2 รายการที่แต้มและบิลแยกกัน", "The create form doesn't block duplicate phones — skip the search and you get two records with split points and bills.", "新建表单不阻止重复电话，不先搜索会产生两条积分与单据分开的记录。"],
    ),
    Q(
      ["ในฟอร์ม \"สร้างลูกค้าใหม่\" ช่องไหนที่ไม่กรอกแล้วกดบันทึกไม่ได้", "In the New customer form, which field must be filled before Save works?", "「新建客户」表单中，哪一栏不填就无法保存？"],
      [
        ["ชื่อลูกค้า", "Customer name", "客户姓名"],
        ["เบอร์โทร", "Phone", "电话"],
        ["อีเมล", "Email", "邮箱"],
        ["เลขผู้เสียภาษี", "Tax ID", "税号"],
      ],
      0,
      ["มีแค่ชื่อที่บังคับ (มี *) แต่ควรใส่เบอร์ทุกครั้ง เพราะเป็นตัวค้นหาที่หน้าขายและใช้ตรวจรายชื่อซ้ำ", "Only the name is required (*), but always add the phone — it's how staff find customers and how duplicates are detected.", "只有姓名必填（*），但务必填电话 — 它用于收银查找和重复检测。"],
    ),
    Q(
      ["ลูกค้าแจ้งว่าบิลเมื่อวานแต้มไม่เข้า 50 แต้ม หัวหน้าตรวจแล้วอนุมัติให้เติม ข้อใดทำถูกที่สุด", "Yesterday's bill missed 50 points; your supervisor checked and approved adding them. What's the best way?", "客户昨天单据少了 50 积分，主管核实后批准补发，最佳做法是？"],
      [
        ["เติม 50 แต้มโดยไม่ต้องเลือกแบรนด์", "Add 50 points without choosing a brand", "不选品牌直接加 50 分"],
        ["เปิดโปรไฟล์ → \"+ เติม/ปรับ\" → แต้ม → เลือกแบรนด์ของบิล → 50 → หมายเหตุอ้างเลขบิล → บันทึก", "Open profile → \"+ Top up / adjust\" → Points → the bill's brand → 50 → note citing the bill → Save", "打开档案 →「+ 充值/调整」→ 积分 → 选单据品牌 → 50 → 备注写单号 → 保存"],
        ["เติมเป็นเครดิต 50 บาทแทน", "Add 50 of credit instead", "改为充 50 储值"],
        ["ให้ลูกค้าซื้อบิลใหม่แล้วค่อยรวม", "Ask them to make a new purchase to combine", "让客户再买一单再合并"],
      ],
      1,
      ["ต้องเลือกแบรนด์ (ไม่เลือกบันทึกไม่ได้) และใส่เหตุผลอ้างบิล เพื่อให้ตรวจย้อนได้ในประวัติแต้ม", "A brand is required (Save is disabled without it), and a note citing the bill keeps it auditable in the points history.", "必须选品牌（否则无法保存），备注写单号便于在积分记录中追溯。"],
    ),
    Q(
      ["ต้องการ \"หัก\" แต้มที่เติมผิดไป 20 แต้ม ควรใส่จำนวนอย่างไร", "You need to deduct 20 points that were added by mistake. What amount do you enter?", "需扣回误加的 20 积分，数量应怎么填？"],
      [
        ["20 แล้วเขียนหมายเหตุว่า \"หัก\"", "20 with a note saying \"deduct\"", "填 20，备注写「扣除」"],
        ["0.20", "0.20", "0.20"],
        ["-20", "-20", "-20"],
        ["หักไม่ได้ ต้องลบลูกค้าแล้วสร้างใหม่", "You can't; delete and recreate the customer", "无法扣，只能删除客户重建"],
      ],
      2,
      ["ใส่ค่าติดลบเพื่อหัก เช่น -20 (แต้มต้องเป็นจำนวนเต็ม) และใส่หมายเหตุเหตุผล", "Enter a negative number to deduct, e.g. -20 (points are whole numbers), with a reason.", "填负数即扣除，如 -20（积分为整数），并写明原因。"],
    ),
    Q(
      ["พนักงานติ๊ก \"ยินยอมรับข่าวสาร\" ให้ลูกค้าทุกคนเพื่อจะได้ส่งโปรได้เยอะ ๆ ถูกต้องไหม", "A staff member ticks marketing consent for every customer so more promos can be sent. Is that right?", "员工为所有客户都勾选「同意接收资讯」以便多发促销，对吗？"],
      [
        ["ถูก เพราะลูกค้าส่วนใหญ่ไม่ว่าอะไร", "Yes, most customers don't mind", "对，大多数客户不介意"],
        ["ถูก ถ้าเลือกแค่ช่องทาง LINE", "Yes, if only LINE is selected", "对，只要只选 LINE"],
        ["ไม่ถูก ต้องติ๊กเฉพาะเมื่อลูกค้าตกลงจริง และเลือกเฉพาะช่องทางที่ลูกค้ายอม", "No — tick it only when the customer really agrees, and only for the channels they allow", "不对 — 仅在客户确实同意时勾选，并只选客户允许的渠道"],
        ["ไม่ถูก เพราะหน้านี้ไม่มีเรื่องการยินยอม", "No, because this page has no consent setting", "不对，因为本页没有同意设置"],
      ],
      2,
      ["การยินยอมตาม PDPA ต้องมาจากลูกค้าจริง แยกช่องทาง SMS / อีเมล / LINE / โทรศัพท์ และถอนได้ทุกเมื่อ", "PDPA consent must really come from the customer, per channel (SMS / Email / LINE / Phone), and can be withdrawn anytime.", "PDPA 同意须真实来自客户，按渠道（短信/邮箱/LINE/电话）区分，且可随时撤回。"],
    ),
    Q(
      ["\"ตรวจลูกค้าซ้ำ\" พบเบอร์เดียวกัน 2 รายการ: \"สมชาย ใจดี\" กับ \"สมหญิง ใจดี\" ควรทำอย่างไร", "Duplicate check finds one phone on two records: \"Somchai Jaidee\" and \"Somying Jaidee\". What should you do?", "重复检查发现同一电话有两条记录：「Somchai Jaidee」和「Somying Jaidee」，应怎么做？"],
      [
        ["กดรวมทันที เพราะเบอร์เดียวกันคือคนเดียวกัน", "Merge right away — same phone means same person", "立即合并，同号即同人"],
        ["ตรวจกับลูกค้าก่อน อาจเป็นคนในบ้านเดียวกันคนละคน — รวมเฉพาะเมื่อแน่ใจ เพราะรวมแล้วแยกคืนไม่ได้", "Check first — they may be two family members; merge only when sure, because a merge can't be split back", "先核实 — 可能是两位家人；确定后才合并，合并后无法拆分"],
        ["ลบรายการที่มีบิลน้อยกว่าทิ้ง", "Delete the record with fewer bills", "删除单数少的记录"],
        ["เปลี่ยนเบอร์ของคนหนึ่งเป็นเบอร์มั่ว ๆ", "Change one record's phone to a random number", "把其中一人电话改成随便的号码"],
      ],
      1,
      ["ปุ่ม \"รวมเป็นคนเดียว\" ทำงานทันทีไม่ถามซ้ำ และย้ายบิล แต้ม เครดิตไปรวม — ต้องแน่ใจว่าเป็นคนเดียวกันจริง", "\"Merge into one\" runs immediately with no second prompt and moves bills, points and credit — be sure it's the same person.", "「合并为一人」立即执行无二次确认，并转移单据、积分、储值 — 必须确认是同一人。"],
    ),
    Q(
      ["ก่อนกด \"ตัดแต้มหมดอายุ\" ทั้งระบบ ควรทำอะไรก่อน", "Before running \"Expire points\" system-wide, what should you do first?", "全系统「清理过期积分」前应先做什么？"],
      [
        ["ตรวจกฎอายุแต้ม และดูรายชื่อแต้มใกล้หมดอายุเพื่อชวนลูกค้ามาใช้ก่อน เพราะย้อนกลับไม่ได้", "Check the validity rule and the expiring list to nudge customers first — it can't be undone", "检查积分有效期规则并查看即将过期名单提醒客户 — 因为无法撤销"],
        ["ไม่ต้องทำอะไร กดได้เลยทุกวัน", "Nothing, run it daily", "无需操作，每天点即可"],
        ["รวมลูกค้าซ้ำทั้งหมดก่อน", "Merge all duplicates first", "先合并所有重复客户"],
        ["ปิดการสะสมแต้มก่อน", "Turn off point earning first", "先关闭积分累积"],
      ],
      0,
      ["การตัดแต้มหมดอายุหักแต้มจากลูกค้าทุกคนในครั้งเดียวและย้อนกลับไม่ได้ ตรวจกฎและแจ้งลูกค้าล่วงหน้า", "Expiry deducts from everyone at once and is irreversible — check the rule and warn customers ahead.", "清理过期积分一次扣除所有客户且不可撤销，先核对规则并提前通知客户。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนเพิ่มลูกค้าใหม่จากหลังบ้านให้ถูกต้อง", "Order the steps to add a new customer from the back office", "按顺序排列在后台新建客户的步骤"],
      items: [
        ["ค้นเบอร์ในช่องค้นหาเพื่อเช็คว่ายังไม่มี", "Search the phone to make sure they don't exist", "搜索电话确认尚不存在"],
        ["กด \"ลูกค้าใหม่\"", "Press \"New customer\"", "点「新客户」"],
        ["กรอกชื่อ (บังคับ) และเบอร์ตัวเลขล้วน", "Fill the name (required) and a digits-only phone", "填写姓名（必填）和纯数字电话"],
        ["ใส่อีเมล/เลขผู้เสียภาษีถ้ามี", "Add email/tax ID if available", "如有则填邮箱/税号"],
        ["กด \"บันทึก\" แล้วระบบเปิดโปรไฟล์ให้", "Press \"Save\" — the profile opens", "点「保存」，系统打开档案"],
      ],
      explain: ["ค้นก่อนกันซ้ำเสมอ → สร้าง → กรอกช่องบังคับ → ช่องเสริม → บันทึก", "Always search first to avoid duplicates → create → required field → optional fields → save.", "先搜索防重复 → 新建 → 必填 → 选填 → 保存。"],
    },
  ],
  "cust-loyalty-rules": [
    Q(
      ["ร้านตั้ง \"ซื้อทุก 100 บาท ได้ 1 แต้ม\" ลูกค้าจ่ายสุทธิ 1,250 บาท (ไม่มีกฎอื่น) จะได้กี่แต้ม", "The rule is \"every 100 THB earns 1 point\". A customer pays 1,250 THB net (no other rules). How many points?", "规则为「每 100 泰铢得 1 分」，客户实付 1,250 泰铢（无其他规则），可得几分？"],
      [
        ["13 แต้ม", "13 points", "13 分"],
        ["12.5 แต้ม", "12.5 points", "12.5 分"],
        ["12 แต้ม", "12 points", "12 分"],
        ["125 แต้ม", "125 points", "125 分"],
      ],
      2,
      ["คิดจากยอดสุทธิและปัดเศษลง 1,250 ÷ 100 = 12.5 → 12 แต้ม", "Calculated on net paid and rounded down: 1,250 ÷ 100 = 12.5 → 12.", "按实付净额计算并向下取整：1,250 ÷ 100 = 12.5 → 12。"],
    ),
    Q(
      ["วันเสาร์มีกฎ \"สุดสัปดาห์ ×2\" และ \"Happy hour ×3\" ทำงานพร้อมกัน บิลนี้ได้ตัวคูณเท่าไร", "On Saturday both \"Weekend ×2\" and \"Happy hour ×3\" multiplier rules apply. What multiplier does the bill get?", "周六同时适用「周末 ×2」和「欢乐时光 ×3」倍数规则，该单倍数为？"],
      [
        ["×5 (บวกกัน)", "×5 (added)", "×5（相加）"],
        ["×6 (คูณกัน)", "×6 (multiplied)", "×6（相乘）"],
        ["×2 (กฎแรกที่สร้าง)", "×2 (first rule created)", "×2（最先创建的）"],
        ["×3 (ใช้ตัวคูณสูงสุด)", "×3 (the highest multiplier wins)", "×3（取最高倍数）"],
      ],
      3,
      ["หลายกฎคูณแต้มทำงานพร้อมกัน ระบบใช้ตัวคูณสูงสุด ไม่บวกหรือคูณซ้อน", "When several multiplier rules apply, the highest one is used — not added or stacked.", "多条倍数规则同时生效时取最高值，不相加也不叠乘。"],
    ),
    Q(
      ["ตั้งกฎ \"วันเกิดรับ 200 แต้ม\" แล้ว แต่ลูกค้าวันเกิดมาซื้อกลับไม่ได้แต้มพิเศษ สาเหตุที่น่าจะเป็นคืออะไร", "You set \"Birthday +200\", but a birthday customer didn't get it. What's the likely cause?", "已设「生日送 200 分」，但生日客户没拿到，最可能原因是？"],
      [
        ["พนักงานไม่ได้เลือกลูกค้าในบิล หรือเพิ่งตั้งวันเกิดไม่ถึง 30 วัน", "The customer wasn't selected on the bill, or the birthday was set less than 30 days ago", "单据未选择客户，或生日设置未满 30 天"],
        ["ลูกค้าจ่ายด้วยเงินสด", "They paid cash", "客户付现金"],
        ["กฎวันเกิดใช้ได้เฉพาะวันจันทร์", "Birthday rules only work on Mondays", "生日规则只在周一有效"],
        ["ต้องกดปุ่มตัดแต้มหมดอายุก่อน", "Expire points must be run first", "需先清理过期积分"],
      ],
      0,
      ["กฎที่มีเงื่อนไขลูกค้าต้องมีลูกค้าในบิล และแต้มวันเกิดเริ่มนับหลังตั้งวันเกิด 30 วัน (กันโกง)", "Customer-condition rules need a customer on the bill, and birthday points start 30 days after the birthday is set (anti-abuse).", "含客户条件的规则需单据有客户，且生日积分在设置 30 天后才生效（防滥用）。"],
    ),
    Q(
      ["อยากให้ซื้อ \"ฟิล์มกันรอย\" ได้แต้มเพิ่มชิ้นละ 10 แต้ม ควรเลือกชนิดกฎใด", "You want each screen protector sold to earn 10 extra points. Which rule type?", "想让每卖一件「保护膜」多得 10 分，选哪种规则？"],
      [
        ["คูณแต้ม", "Multiplier", "积分倍数"],
        ["แต้มรายชิ้น", "Per item", "按件积分"],
        ["โบนัสต่อบิล", "Bill bonus", "每单奖励"],
        ["ระดับสมาชิก", "Membership tier", "会员等级"],
      ],
      1,
      ["\"แต้มรายชิ้น\" ให้แต้มเพิ่มต่อชิ้นของสินค้า/หมวดที่เลือก ส่วนโบนัสต่อบิลให้ต่อบิล", "\"Per item\" gives extra points per unit of chosen products/categories; bill bonus is per bill.", "「按件积分」按所选商品/类别每件加分；每单奖励按单计算。"],
    ),
    Q(
      ["ก่อนประกาศโปรแต้มใหม่ให้ลูกค้ารู้ ควรตรวจอย่างไรว่ากฎคิดถูก", "Before announcing a new points promo, how do you check the rules calculate correctly?", "对外公布新积分活动前，如何确认规则计算正确？"],
      [
        ["รอดูบิลจริงสัปดาห์หน้า", "Wait for real bills next week", "等下周真实单据"],
        ["ถามพนักงานหน้าร้าน", "Ask store staff", "问门店员工"],
        ["ใช้ \"ลองคำนวณแต้ม\" ใส่สาขา ยอด ช่องทาง วันเวลา แล้วดูว่ากฎไหนทำงาน", "Use the points simulator with branch, amount, channel and date/time to see which rules fire", "用「积分试算」输入门店、金额、渠道、时间查看生效规则"],
        ["ปิดกฎอื่นทั้งหมดก่อน", "Turn off all other rules", "先关闭其他所有规则"],
      ],
      2,
      ["ตัวจำลองบอกแต้มที่จะได้และกฎที่ทำงาน ช่วยจับกฎที่ตั้งผิดก่อนลูกค้าเห็น", "The simulator shows the points and which rules fire, catching mistakes before customers see them.", "试算显示可得积分和生效规则，在客户看到前发现错误。"],
    ),
    Q(
      ["แบรนด์ X อยากได้อัตราแต้มต่างจากแบรนด์อื่น แต่แบรนด์อื่นใช้ค่าเดิม ควรทำอย่างไร", "Brand X wants a different earning rate; other brands keep the current one. What do you do?", "X 品牌想要不同积分比例，其他品牌保持不变，应怎么做？"],
      [
        ["แก้ \"ค่าเริ่มต้น (ทุกแบรนด์)\"", "Edit \"Default (all brands)\"", "修改「默认（所有品牌）」"],
        ["เลือกแบรนด์ X ในตัวเลือกแบรนด์ แล้วตั้งค่าเฉพาะแบรนด์นั้น", "Choose brand X in the brand picker and set its own values", "在品牌选择中选 X 品牌并单独设置"],
        ["สร้างกฎพิเศษ ×1 ให้ทุกแบรนด์", "Create a ×1 special rule for all brands", "为所有品牌建 ×1 特别规则"],
        ["ทำไม่ได้ ต้องใช้อัตราเดียวทั้งบริษัท", "Impossible — one rate for the whole company", "做不到，全公司只能一个比例"],
      ],
      1,
      ["ค่าเริ่มต้นใช้กับแบรนด์ที่ยังไม่ตั้งเอง เลือกแบรนด์เพื่อตั้งทับเฉพาะแบรนด์ (มี • = ตั้งเองแล้ว)", "Default applies where a brand hasn't customised; pick a brand to override it (• = customised).", "默认适用于未自定义的品牌；选择品牌可单独覆盖（带 • 表示已自定义）。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างกฎ \"สุดสัปดาห์แต้ม ×2\" ให้ถูก", "Order the steps to create a \"Weekend ×2\" rule", "按顺序排列创建「周末 ×2」规则的步骤"],
      items: [
        ["เลือกแบรนด์ที่จะตั้ง", "Pick the brand", "选择品牌"],
        ["ไปแท็บ \"กฎพิเศษ\"", "Open the Rules tab", "进入「特别规则」标签"],
        ["กดแบบสำเร็จรูป \"เสาร์-อาทิตย์ ×2\" หรือ \"เพิ่มกฎ\"", "Tap the \"Weekend ×2\" template or \"Add rule\"", "点「周末 ×2」模板或「添加规则」"],
        ["ตั้งช่วงวันเวลา สาขา/ช่องทาง แล้วบันทึก", "Set the date/time window, branches/channels, then save", "设置时间、门店/渠道后保存"],
        ["ทดสอบด้วยตัวลองคำนวณแต้ม", "Test it in the points simulator", "用积分试算测试"],
      ],
      explain: ["เลือกแบรนด์ → แท็บกฎพิเศษ → เริ่มจากแม่แบบ/เพิ่มกฎ → ตั้งเงื่อนไขและบันทึก → ลองคำนวณก่อนประกาศ", "Brand → Rules tab → template/add → conditions & save → simulate before announcing.", "品牌 → 特别规则 → 模板/添加 → 设条件并保存 → 公布前试算。"],
    },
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
      ["ในมุมมอง “ตาราง” ของหน้าการเงิน กดตัวเลขในช่อง (เช่น ยอดบัตรของสาขาหนึ่งในวันหนึ่ง) จะเกิดอะไรขึ้น", "In the Finance “Tables” view, what happens when you click a cell number (e.g. one branch's card total on one day)?", "在财务页「表格」视图中点击单元格数字（如某门店某日的刷卡合计）会怎样？"],
      [
        ["ไปแท็บรายการรับเงินที่กรองเฉพาะการชำระของช่องนั้น", "It opens the payment ledger filtered to just that cell's payments", "跳到只含该格收款的收款明细"],
        ["แก้ไขตัวเลขในช่องได้ทันที", "You can edit the number directly", "可直接修改数字"],
        ["ลบรายการนั้นออกจากรายงาน", "It removes the row from the report", "从报表中删除该行"],
        ["ส่งอีเมลหาสาขา", "It emails the branch", "给门店发邮件"],
      ],
      0,
      ["ทุกตัวเลขในตารางกดดูที่มาได้ — ตัวเลขในช่องพาไปรายการรับเงินที่กรองตามวัน/สาขา/วิธีรับเงินของช่องนั้น ข้อมูลจริงแก้จากตารางนี้ไม่ได้", "Every number is drillable — a cell takes you to the ledger filtered by that day/branch/method. Real data can't be edited here.", "每个数字都可下钻 — 单元格会跳到按该日/门店/方式筛选的收款明细；此处无法修改真实数据。"],
    ),
    Q(
      ["ตารางค่าธรรมเนียมบัตรขึ้น “?” ในช่องค่าธรรมเนียม หมายความว่าอะไร", "The card-fee table shows “?” for a fee. What does it mean?", "刷卡手续费表显示「?」表示什么？"],
      [
        ["ค่าธรรมเนียมเป็น 0 บาท", "The fee is 0 baht", "手续费为 0"],
        ["ยังไม่ได้ตั้งอัตรา MDR ของธนาคาร/บริการนั้น จึงยังไม่ทราบค่าธรรมเนียม (ไม่ใช่ 0)", "No MDR rate is set for that bank/service yet, so the fee is unknown (not 0)", "该银行/服务尚未设置 MDR 费率，手续费未知（非 0）"],
        ["ธนาคารปฏิเสธรายการ", "The bank declined the payment", "银行拒绝了交易"],
        ["บิลถูกยกเลิก", "The bill was voided", "账单已作废"],
      ],
      1,
      ["ค่าธรรมเนียมใช้ที่บิล POS บันทึกจริงก่อน ไม่มีจึงประมาณจากอัตรา MDR ที่มีผล ณ วันขาย (ป้าย “ประมาณ”) ถ้ายังไม่มีอัตราจะขึ้น “?” — ตั้งอัตราได้ที่หน้ารับชำระ", "Fees use what POS bills recorded first, else an estimate from the MDR rate effective that day (“est.”). With no rate it shows “?” — set rates in Payments.", "手续费优先取 POS 实记，否则按当日有效 MDR 费率估算（标「估」）；无费率显示「?」— 在收款页设置费率。"],
    ),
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
        ["ต้นทางมีของพร้อมโอนไม่พอ — ถ้าต้นทางเป็นสาขา ระบบจะไม่ยอมสร้างใบ", "The source lacks available stock — from a branch source the transfer won't be created", "调出方可调库存不足 — 调出方为门店时系统不会建单"],
        ["ราคาสูงเกินไป", "The price is too high", "价格太高"],
        ["ปลายทางเต็ม", "The destination is full", "目的地已满"],
        ["ไม่มีผลอะไร", "It has no effect", "没有影响"],
      ],
      0,
      ["\"ขอเกิน!\" = จำนวนเกิน \"พร้อมโอนที่ต้นทาง\" ถ้าต้นทางเป็นสาขา ระบบจะปฏิเสธตอนสร้างใบ (ของพร้อมโอนไม่พอ) ให้ลดจำนวน หรือแยกขอส่วนที่เหลือจากอีกสาขา", "\"Over request!\" = more than \"available at source\". From a branch source the transfer is refused at creation (not enough available) — lower the quantity or request the rest from another branch.", "「超量申请！」= 超过“调出方可调”数量。调出方为门店时，建单时即被拒绝（可调量不足）— 请减少数量或向其他门店申请其余部分。"],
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
      ["รับโอนมือถือ (มี SN) แล้วเจอเครื่องหนึ่งจอแตก ควรแจ้งอย่างไร", "Receiving a transfer of serialised phones, you find one with a cracked screen. How do you report it?", "接收带 SN 的手机调拨时，发现一台屏幕碎裂。应如何上报？"],
      [
        ["ไม่สแกนเครื่องนั้น แล้วเลือก SN จากรายการเพื่อแจ้งชำรุดก่อนยืนยันรับ", "Skip scanning it and pick its SN to report damage before confirming receipt", "不扫描该机，在确认收货前从列表选 SN 报损"],
        ["รับเข้าตามปกติ แล้วรอแจ้งตอนนับสต๊อกสิ้นเดือน", "Receive normally and report it at the month-end stock count", "正常收货，月底盘点时再报"],
        ["สแกนรับเครื่องนั้นก่อน แล้วกด \"แจ้งปัญหา\" เลือก \"ชำรุด\" และเลือก SN นั้นจากรายการที่รับแล้วทันที", "Scan-receive that unit first, then press \"Report problem\", choose \"Damaged\" and pick that SN from the received list right away", "先扫描收下该机，再立即点“报告问题”，选“损坏”并从已收 SN 中选择该 SN"],
        ["วางขายไปก่อน ถ้าลูกค้าเจอค่อยเคลม", "Put it on sale; claim if a customer notices", "先上架，顾客发现再理赔"],
      ],
      2,
      ["การแจ้ง \"ชำรุด\" / \"SN ผิด\" ของสินค้ามี SN เลือกจาก SN ที่รับเข้าแล้วเท่านั้น จึงต้องสแกนรับก่อน แล้วแจ้งทันทีหลังรับ (ก่อนนำไปขาย) — เครื่องนั้นถูกพักตรวจ ขายไม่ได้จนหัวหน้าตัดสิน", "Damaged / wrong-SN reports for serialised items pick from SNs already received, so receive first and report right after (before it can be sold) — the unit is quarantined until a lead decides.", "带 SN 商品的“损坏/SN 错”上报只能从已收 SN 中选择，因此须先收货，收货后立即上报（在销售前）— 该机被暂扣不可售，直到主管处理。"],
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
      ["พนักงานขายคนใหม่ทำงานเหมือน \"น้องเอ\" ทุกอย่าง (สาขาเดียวกัน) วิธีที่เร็วและพลาดน้อยที่สุดคืออะไร", "A new salesperson does exactly the same job as \"A\" in the same branch. What's the fastest, safest way to set access?", "新销售与同店的「A」职责完全相同，最快且不易出错的方法是？"],
      [
        ["ตั้งสิทธิ์ทีละข้อเองทั้งหมด", "Set every permission by hand", "逐项手动设置所有权限"],
        ["ให้ใช้บัญชีของน้องเอร่วมกัน", "Let them share A's account", "让其共用 A 的账号"],
        ["ใช้ \"คัดลอกสิทธิ์จาก…\" เลือกน้องเอ ตรวจสาขา/PIN แล้วบันทึก", "Use \"Copy access from…\", choose A, check branches/PIN, then save", "用「复制权限自…」选 A，核对门店/PIN 后保存"],
        ["ตั้งบทบาทเป็นเจ้าของกิจการไปก่อน", "Make them Owner for now", "先设为企业主"],
      ],
      2,
      ["คัดลอกได้ทั้งบทบาท ขอบเขต สาขา เพดานส่วนลด และสิทธิ์ทั้งหมด แต่ไม่รวม PIN และยังไม่บันทึกจนกด \"บันทึก\"", "Copy brings role, scope, branches, discount cap and all permissions — not the PIN — and nothing applies until you Save.", "复制包含角色、范围、门店、折扣上限及所有权限，但不含 PIN，点「保存」前不生效。"],
    ),
    Q(
      ["พนักงานบ่นว่า \"เข้าระบบได้ แต่ทุกหน้าว่างเปล่า ไม่เห็นข้อมูลเลย\" ตรวจแล้วขอบเขตเป็น \"สาขาที่ระบุ\" สาเหตุที่น่าจะเป็นคือ", "A staff member says \"I can sign in but every page is empty.\" Their scope is \"Specific branches\". Most likely cause?", "员工说「能登录但所有页面都是空的」，其范围为「指定门店」，最可能原因是？"],
      [
        ["ยังไม่ได้เลือกสาขาที่เข้าถึงได้", "No accessible branches were selected", "未选择可访问门店"],
        ["PIN สั้นเกินไป", "The PIN is too short", "PIN 太短"],
        ["เพดานส่วนลดเป็น 0", "The discount cap is 0", "折扣上限为 0"],
        ["ยังไม่ได้ตั้งสิทธิ์รายคอลัมน์", "Column access isn't set", "未设置按列权限"],
      ],
      0,
      ["ขอบเขตสาขาต้องเลือกสาขาด้วย ไม่งั้นไม่เห็นข้อมูลใดเลย (ตารางจะขึ้น \"ยังไม่ผูกสาขา\")", "Branch scope needs branches picked, otherwise nothing is visible (the table shows \"No branch\").", "门店范围必须选门店，否则看不到数据（表中显示「未绑定门店」）。"],
    ),
    Q(
      ["อยากให้หัวหน้ากะคนหนึ่ง \"ยกเลิกบิลได้ แต่ต้องมีผู้จัดการกดอนุมัติ\" ควรตั้งสิทธิ์ข้อนั้นเป็นอะไร", "You want one supervisor to be able to void bills but only with a manager's approval. Which state?", "想让某主管可以作废单据但须经理批准，该项应设为？"],
      [
        ["อนุญาต", "Allow", "允许"],
        ["ตาม role", "By role", "按角色"],
        ["ห้าม", "Deny", "禁止"],
        ["อนุมัติก่อน", "Needs approval", "需审批"],
      ],
      3,
      ["4 ระดับ: ตาม role · อนุญาต · อนุมัติก่อน · ห้าม — \"อนุมัติก่อน\" = ทำได้เมื่อมีคนอนุมัติ", "Four states: By role · Allow · Needs approval · Deny — \"Needs approval\" = allowed once someone approves.", "4 种状态：按角色·允许·需审批·禁止 —「需审批」= 有人批准后才能操作。"],
    ),
    Q(
      ["พนักงานลืม PIN หน้าขาย คุณเปิดแผงแก้ไขของเขาแล้ว ควรทำอย่างไร", "A staff member forgot their POS PIN. You've opened their edit panel. What do you do?", "员工忘了收银 PIN，你已打开其编辑面板，应怎么做？"],
      [
        ["ใส่ PIN ใหม่เป็นตัวเลข 4–6 หลักในช่อง PIN แล้วบันทึก และแจ้งเขาแบบส่วนตัว", "Type a new 4–6 digit PIN and save, then tell them privately", "输入新的 4–6 位数字 PIN 并保存，再私下告知"],
        ["ให้ใช้ PIN ของเพื่อนร่วมกะไปก่อน", "Let them use a colleague's PIN for now", "先用同班同事的 PIN"],
        ["ปิดใช้งานบัญชีแล้วสร้างใหม่", "Deactivate and create a new account", "停用账号后重建"],
        ["เว้นช่อง PIN ว่างแล้วบันทึก ระบบจะสุ่มให้", "Leave PIN blank and save — the system generates one", "PIN 留空保存，系统会随机生成"],
      ],
      0,
      ["ช่อง PIN ของคนเดิม: เว้นว่าง = คง PIN เดิม ใส่ใหม่ = เปลี่ยน ต้องเป็นตัวเลข 4–6 หลัก ห้ามใช้ PIN ร่วมกันเพราะบิลผูกกับคนล็อกอิน", "For existing people: blank keeps the PIN, a new value changes it (4–6 digits). Never share PINs — bills are tied to whoever signs in.", "已有人员：留空保留原 PIN，填写即修改（4–6 位数字）。切勿共用，单据绑定登录者。"],
    ),
    Q(
      ["ผู้จัดการกดดูใน \"ตารางสิทธิ์\" แล้วเผลอกดช่องหนึ่ง จะเกิดอะไรขึ้น", "A manager browsing the Matrix view accidentally clicks a cell. What happens?", "经理在「权限表」中误点了一个单元格，会发生什么？"],
      [
        ["ไม่มีอะไร ต้องกดบันทึกก่อน", "Nothing until Save is pressed", "在点保存前无变化"],
        ["ระบบถามยืนยันก่อนเปลี่ยน", "It asks for confirmation", "系统先询问确认"],
        ["สิทธิ์ช่องนั้นเปลี่ยนเป็นสถานะถัดไปและบันทึกทันที — ต้องกดวนกลับให้ถูก", "That permission cycles to the next state and saves immediately — click back to the right state", "该权限切换到下一状态并立即保存 — 需再点回正确状态"],
        ["บัญชีคนนั้นถูกปิดใช้งาน", "That person is deactivated", "该账号被停用"],
      ],
      2,
      ["กดช่องในตารางสิทธิ์ = เปลี่ยนและบันทึกทันที ไม่มีปุ่มยืนยัน ใช้ตารางนี้ดูภาพรวมเป็นหลัก", "Matrix cells save instantly with no confirm — use the matrix mainly for review.", "权限表单元格点击即保存且无确认，主要用于查看。"],
    ),
    Q(
      ["พนักงานลาออกวันนี้ ควรจัดการบัญชีอย่างไร", "A staff member leaves today. How should you handle their account?", "员工今天离职，账号应如何处理？"],
      [
        ["เปลี่ยน PIN เป็น 0000 แล้วปล่อยไว้", "Change the PIN to 0000 and leave it", "把 PIN 改为 0000 后不管"],
        ["ปิดใช้งาน (เอาติ๊ก \"เปิดใช้งาน\" ออกแล้วบันทึก หรือกดถังขยะท้ายแถว) — ประวัติเดิมยังอยู่ กู้คืนได้", "Deactivate (untick Active and save, or the bin icon) — history stays and it can be restored", "停用（取消「启用」并保存，或点垃圾桶）— 历史保留，可恢复"],
        ["ให้คนใหม่ใช้บัญชีนี้ต่อ", "Give this account to the replacement", "让接替者继续用这个账号"],
        ["ลบบิลที่เขาเคยขายออก", "Delete the bills they sold", "删除其销售过的单据"],
      ],
      1,
      ["ปิดใช้งานหยุดการเข้าใช้ทันทีแต่เก็บประวัติและยอดขายเดิมไว้ ห้ามส่งต่อบัญชีให้คนอื่น", "Deactivating stops access at once while keeping history and sales; never hand an account to someone else.", "停用立即阻止登录但保留历史与业绩，切勿把账号转给他人。"],
    ),
    Q(
      ["สาขาขาย 3 แบรนด์ แต่พนักงานคนนี้ดูแลแค่แบรนด์เดียว และไม่ควรเห็นต้นทุน ควรตั้งที่ไหน", "The branch sells 3 brands but this person handles only one, and shouldn't see cost. Where do you set this?", "门店卖 3 个品牌，但此人只负责一个且不应看到成本，在哪里设置？"],
      [
        ["เปลี่ยนบทบาทเป็นผู้ตรวจสอบ", "Change the role to Auditor", "角色改为审计"],
        ["ตั้งเพดานส่วนลดเป็น 0", "Set the discount cap to 0", "折扣上限设为 0"],
        ["ลบแบรนด์อื่นออกจากสาขา", "Remove the other brands from the branch", "从门店删除其他品牌"],
        ["ส่วน \"รายแบรนด์\" (จำกัดแบรนด์) และ \"รายคอลัมน์\" (ซ่อนช่องต้นทุน) ในแผงเดียวกัน", "The \"Per brand\" section (limit brands) and \"Columns\" (hide cost fields) in the same panel", "同一面板的「按品牌」（限制品牌）和「按列」（隐藏成本栏）"],
      ],
      3,
      ["รายแบรนด์จำกัดว่าเห็น/ใช้ฟีเจอร์ของแบรนด์ไหน รายคอลัมน์ซ่อนช่องข้อมูลบางช่องรายหน้า โดยไม่ต้องเปลี่ยนบทบาท", "Per brand limits which brands' features they see/use; Columns hides specific fields per page — no role change needed.", "按品牌限制可见/可用品牌功能；按列按页隐藏字段，无需改角色。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนแก้สิทธิ์ของพนักงาน 1 คนให้ถูก", "Order the steps to change one person's access", "按顺序排列修改个人权限的步骤"],
      items: [
        ["ค้นชื่อในช่องค้นหาแล้วกดแถวของคนนั้น", "Search the name and click their row", "搜索姓名并点击其行"],
        ["ตรวจบทบาทและขอบเขตข้อมูล", "Check role and data scope", "检查角色与数据范围"],
        ["เลือกสาขาที่เข้าถึงได้", "Pick accessible branches", "选择可访问门店"],
        ["ปรับเฉพาะสิทธิ์รายข้อที่ต่างจากบทบาท", "Change only the permissions that differ from the role", "只调整与角色不同的逐项权限"],
        ["กด \"บันทึก\"", "Press \"Save\"", "点「保存」"],
      ],
      explain: ["หาคน → บทบาท/ขอบเขต → สาขา → สิทธิ์ที่ต่าง → บันทึก (มีผลทันที และบันทึกในประวัติการแก้ไข)", "Find → role/scope → branches → differing permissions → save (applies at once and is logged).", "找人 → 角色/范围 → 门店 → 不同的权限 → 保存（立即生效并记录）。"],
    },
  ],
  "team-add-person": [
    Q(
      ["กด \"เพิ่มคน\" แล้วค้นชื่อพนักงานใหม่ ขึ้น \"ไม่พบในระบบกลาง\" ควรทำอย่างไร", "In \"Add person\" the new hire shows \"Not found\" in the central directory. What do you do?", "「添加人员」搜索新人显示「未找到」，应怎么做？"],
      [
        ["ใช้บัญชีของหัวหน้าไปก่อน", "Use the supervisor's account for now", "先用主管账号"],
        ["ติดต่อ HR/IT ให้สร้างบัญชีในระบบกลาง (SSO / Lark) ก่อน แล้วค่อยค้นใหม่", "Ask HR/IT to create the central (SSO / Lark) account first, then search again", "请 HR/IT 先在中央系统（SSO / Lark）建账号，再重新搜索"],
        ["สร้างลูกค้าใหม่ชื่อพนักงานแทน", "Create a customer with their name", "用其姓名新建一个客户"],
        ["พิมพ์ชื่อสั้นลงเหลือ 1 ตัวอักษร", "Shorten the search to 1 character", "把搜索缩短为 1 个字符"],
      ],
      1,
      ["คนที่จะเพิ่มต้องมีบัญชีในระบบกลางก่อน หน้านี้ค้นจาก SSO / Lark เท่านั้น (พิมพ์อย่างน้อย 2 ตัวอักษร)", "People must exist in the central directory first; this page searches SSO / Lark only (2+ characters).", "人员须先在中央系统存在；本页只搜索 SSO / Lark（至少 2 个字符）。"],
    ),
    Q(
      ["ค้นแล้วชื่อขึ้นป้าย \"มีแล้ว · แก้ไข\" หมายความว่าอะไร", "A search result shows \"Exists · edit\". What does it mean?", "搜索结果显示「已有」，表示什么？"],
      [
        ["คนนี้อยู่ในระบบแล้ว กดเพื่อเปิดแก้สิทธิ์ ไม่ต้องเพิ่มซ้ำ", "They're already in the system — click to edit, don't add again", "此人已在系统中，点击编辑，无需重复添加"],
        ["บัญชีถูกล็อก", "The account is locked", "账号被锁定"],
        ["ต้องสร้างบัญชีใหม่อีกรอบ", "You must create the account again", "需再新建一次"],
        ["ยังไม่มี PIN", "They have no PIN", "尚无 PIN"],
      ],
      0,
      ["ระบบเทียบอีเมลกับรายชื่อเดิม ถ้ามีแล้วจะเปิดแผงแก้ไขของคนนั้นแทนการเพิ่มใหม่", "Emails are matched to existing users; if found, their edit panel opens instead of adding a new one.", "系统按邮箱匹配现有用户，已存在则打开编辑面板而非新增。"],
    ),
    Q(
      ["เพิ่มพนักงานใหม่แล้วไม่ได้แก้อะไรเลย กดบันทึกทันที ปัญหาที่จะเจอคืออะไร", "You add a new hire and press Save without changing anything. What problem will they hit?", "添加新人后什么都没改就保存，会出现什么问题？"],
      [
        ["ไม่มีปัญหา ค่าเริ่มต้นครบแล้ว", "No problem — defaults are complete", "没问题，默认已完整"],
        ["บทบาทจะกลายเป็นเจ้าของกิจการ", "Their role becomes Owner", "角色变为企业主"],
        ["ยังไม่ได้เลือกสาขา จึงไม่เห็นข้อมูลสาขาใด และยังใช้ PIN 1234 ที่เดาง่าย", "No branch is selected so they see no branch data, and they still have the guessable PIN 1234", "未选门店看不到任何门店数据，且仍是易猜的 PIN 1234"],
        ["บัญชีจะถูกปิดใช้งานทันที", "The account is deactivated immediately", "账号立即被停用"],
      ],
      2,
      ["ค่าเริ่มต้น: พนักงานขาย · สาขาที่ระบุ (ยังไม่มีสาขา) · ส่วนลด 5% · PIN 1234 — ต้องเลือกสาขาและเปลี่ยน PIN", "Defaults: Staff · Specific branches (none yet) · 5% discount · PIN 1234 — pick branches and change the PIN.", "默认：店员 · 指定门店（尚无门店）· 折扣 5% · PIN 1234 — 需选门店并改 PIN。"],
    ),
    Q(
      ["ข้อใดเป็น PIN ที่ระบบยอมรับ", "Which PIN will the system accept?", "以下哪个 PIN 系统会接受？"],
      [
        ["123", "123", "123"],
        ["1234567", "1234567", "1234567"],
        ["AB12", "AB12", "AB12"],
        ["482913", "482913", "482913"],
      ],
      3,
      ["PIN ต้องเป็นตัวเลข 4–6 หลักเท่านั้น และควรเดายาก ไม่ใช่ 1234", "The PIN must be 4–6 digits only — and hard to guess, not 1234.", "PIN 须为 4–6 位纯数字，且应难猜，不要用 1234。"],
    ),
    Q(
      ["ก่อนกด \"เพิ่มคน\" ให้พนักงานที่เคยทำงานแล้วกลับมาใหม่ ควรเช็คอะไร", "Before pressing \"Add person\" for someone returning to work, what should you check?", "为返岗员工点「添加人员」前，应检查什么？"],
      [
        ["ค้นในรายชื่อโดยตั้งสถานะเป็น \"ทุกสถานะ\" ถ้าเจอในสถานะปิดใช้งาน ให้กด \"กู้คืน\" แทนเพิ่มใหม่", "Search the list with status set to \"All\"; if they're deactivated, press \"Restore\" instead of adding", "将状态设为「全部」搜索名单，若处于停用则点「恢复」而非新增"],
        ["ไม่ต้องเช็ค เพิ่มใหม่ได้เลย", "No need — just add", "无需检查，直接添加"],
        ["ดูยอดขายเก่าของเขาก่อน", "Look at their old sales first", "先看其旧业绩"],
        ["ลบบัญชีเก่าทิ้งก่อน", "Delete the old account first", "先删除旧账号"],
      ],
      0,
      ["ตัวกรองตั้งต้นแสดงแค่ \"ใช้งานอยู่\" คนที่ถูกปิดจะไม่โผล่ การกู้คืนเก็บประวัติเดิมไว้ครบ", "The default filter shows Active only, hiding deactivated people; restoring keeps their history.", "默认筛选只显示启用者，停用者被隐藏；恢复可保留历史。"],
    ),
    Q(
      ["บันทึกคนใหม่แล้ว จะรู้ได้อย่างไรว่าเขาเข้าระบบได้จริง", "After saving a new person, how do you confirm they can actually sign in?", "保存新人后，如何确认其确实能登录？"],
      [
        ["ดูว่าเพดานส่วนลดเป็น 5%", "Check the discount cap is 5%", "看折扣上限是否为 5%"],
        ["ดูในคอลัมน์เข้าใช้ว่ามีป้าย SSO และ/หรือ PIN (ไม่ใช่ \"เข้าไม่ได้\") แล้วให้เขาลองล็อกอินจริง", "Check the login column shows SSO and/or PIN (not \"No login\"), then have them try signing in", "看登录列显示 SSO 和/或 PIN（不是「无法登录」），再让其实际登录"],
        ["รอให้ระบบส่งอีเมลยืนยัน", "Wait for a confirmation email", "等待系统发确认邮件"],
        ["เปิดตารางสิทธิ์แล้วกดทุกช่อง", "Open the matrix and click every cell", "打开权限表点所有单元格"],
      ],
      1,
      ["มีอีเมล = เข้าหลังบ้านด้วย SSO ได้ · มี PIN = เข้าหน้าขายได้ ถ้าไม่มีทั้งคู่ ตารางขึ้น \"เข้าไม่ได้\"", "Email = back-office SSO sign-in · PIN = till sign-in. With neither, the table shows \"No login\".", "有邮箱 = 可 SSO 登录后台 · 有 PIN = 可登录收银。两者都无则显示「无法登录」。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนเพิ่มพนักงานใหม่เข้าระบบ", "Order the steps to add a new staff member", "按顺序排列添加新员工的步骤"],
      items: [
        ["ค้นในรายชื่อก่อนว่ายังไม่มี", "Search the list to make sure they're not there", "先在名单搜索确认不存在"],
        ["กด \"เพิ่มคน\" แล้วค้นชื่อ/อีเมลในระบบกลาง", "Press \"Add person\" and search the central directory", "点「添加人员」并在中央目录搜索"],
        ["กดชื่อคนนั้นเพื่อเปิดแผงตั้งค่า", "Click the person to open the setup panel", "点击此人打开设置面板"],
        ["ตั้งบทบาท ขอบเขต เลือกสาขา และ PIN", "Set role, scope, branches and PIN", "设置角色、范围、门店和 PIN"],
        ["กด \"บันทึก\" แล้วให้ลองล็อกอิน", "Press \"Save\" and have them try signing in", "点「保存」并让其试登录"],
      ],
      explain: ["เช็คซ้ำ → ค้นจากระบบกลาง → เปิดแผง → ตั้งค่าครบ (โดยเฉพาะสาขา) → บันทึกแล้วทดสอบ", "Check duplicates → central search → open panel → full setup (especially branches) → save and test.", "查重 → 中央搜索 → 打开面板 → 完整设置（尤其门店）→ 保存并测试。"],
    },
  ],
  "team-org-folders": [
    Q(
      ["หัวหน้าเขตอยากดูว่าร้านสาขาเซ็นทรัลมีใครบ้าง และให้สิทธิ์น้องใหม่ในร้านนั้นเร็ว ๆ ควรใช้หน้าใด", "An area manager wants to see who's in one store and quickly set a newcomer's access. Which page?", "区域经理想查看某门店有哪些人并快速给新人设权限，应用哪个页面？"],
      [
        ["หน้ายอดขาย", "Sales", "销售页"],
        ["หน้าลูกค้า", "Customers", "客户页"],
        ["ผังองค์กร (โฟลเดอร์ทีม) → เปิดโฟลเดอร์ร้าน → กดชื่อคน → ตั้งสิทธิ์", "Org chart (team folders) → open the store folder → click the person → set access", "组织架构（团队文件夹）→ 打开门店文件夹 → 点人员 → 设权限"],
        ["หน้าตั้งค่าเครื่องพิมพ์", "Printer settings", "打印机设置"],
      ],
      2,
      ["แต่ละโฟลเดอร์คือหนึ่งร้าน เปิดแล้วเห็นรายชื่อ กดคนเพื่อเปิดแผงตั้งสิทธิ์ได้ทันที", "Each folder is a store; open it to see the roster and click a person to open their access panel.", "每个文件夹是一家门店，打开可见名单，点人员即打开权限面板。"],
    ),
    Q(
      ["จำชื่อพนักงานได้แต่ไม่รู้ว่าอยู่ร้านไหน ควรทำอย่างไร", "You remember a staff name but not their store. What do you do?", "记得员工姓名但不知道在哪家店，应怎么做？"],
      [
        ["พิมพ์ชื่อในช่องค้นหาร้านหรือคน โฟลเดอร์ที่มีคนตรงจะบอก \"พบ x\"", "Type the name in the store/people search — matching folders show \"match x\"", "在门店/人员搜索中输入姓名，匹配的文件夹显示「匹配 x」"],
        ["เปิดทุกโฟลเดอร์ทีละอัน", "Open every folder one by one", "逐个打开所有文件夹"],
        ["กด \"ดึงข้อมูลจาก SSO\"", "Press \"Sync from SSO\"", "点「同步 SSO」"],
        ["ไปหน้ายอดขายแล้วค้นบิล", "Search bills in Sales", "去销售页搜单据"],
      ],
      0,
      ["ช่องค้นหารับทั้งชื่อสาขา แบรนด์ และชื่อพนักงาน", "The search accepts branch, brand and staff names.", "搜索框支持门店、品牌和员工姓名。"],
    ),
    Q(
      ["HR เพิ่งย้ายพนักงานไปอีกสาขาในระบบกลาง แต่ผังองค์กรยังแสดงสาขาเดิม ควรทำอย่างไร", "HR just moved someone to another branch in the central system, but the org chart still shows the old one. What do you do?", "HR 刚在中央系统给员工调店，但组织架构仍显示旧门店，应怎么做？"],
      [
        ["ลบพนักงานแล้วเพิ่มใหม่", "Delete and re-add the person", "删除后重新添加"],
        ["รอให้ปีหน้าระบบอัปเดตเอง", "Wait until next year", "等明年自动更新"],
        ["เปลี่ยนชื่อโฟลเดอร์ร้าน", "Rename the store folder", "改门店文件夹名称"],
        ["กด \"ดึงข้อมูลจาก SSO\" เพื่อดึงข้อมูลล่าสุด", "Press \"Sync from SSO\" to pull the latest data", "点「同步 SSO」获取最新数据"],
      ],
      3,
      ["ปุ่มดึงข้อมูลจาก SSO ใช้เมื่อมีพนักงานใหม่หรือย้ายสาขาในระบบกลาง", "Sync from SSO is for new hires or branch moves made in the central system.", "中央系统有新员工或调店时使用「同步 SSO」。"],
    ),
    Q(
      ["ในแผงตั้งสิทธิ์อย่างเร็วของผังองค์กร อยากจำกัดให้เห็นเฉพาะบางแบรนด์ ควรทำอย่างไร", "In the org chart's quick access panel you want to limit someone to certain brands. What do you do?", "在组织架构的快速权限面板中想限制此人只看某些品牌，应怎么做？"],
      [
        ["กด \"หน้ากำหนดสิทธิ์เต็ม\" แล้วตั้งในส่วนรายแบรนด์", "Click \"Full permissions page\" and use the per-brand section", "点「完整权限页」并在按品牌部分设置"],
        ["ตั้งทุกสิทธิ์เป็น \"ห้าม\"", "Set every permission to Deny", "把所有权限设为禁止"],
        ["ย้ายคนไปโฟลเดอร์อื่น", "Move them to another folder", "把人移到其他文件夹"],
        ["ทำไม่ได้", "It can't be done", "做不到"],
      ],
      0,
      ["แผงในผังองค์กรใช้ปรับสิทธิ์รายข้ออย่างเร็ว งานละเอียดเช่นรายแบรนด์/รายคอลัมน์ทำที่หน้ากำหนดสิทธิ์เต็ม", "The org panel is for quick per-feature changes; per-brand/column details live on the full permissions page.", "组织架构面板用于快速逐项调整；按品牌/按列需在完整权限页设置。"],
    ),
    Q(
      ["ต้องการดูเฉพาะร้านของแบรนด์เดียว ทำอย่างไรเร็วที่สุด", "You want to see only one brand's stores. Fastest way?", "只想看某一品牌的门店，最快的方法是？"],
      [
        ["เลื่อนหาเอง", "Scroll and look", "自己滚动查找"],
        ["กดชิปแบรนด์นั้นด้านบน", "Tap that brand's chip at the top", "点上方该品牌标签"],
        ["กดสายอนุมัติ", "Press Approval line", "点审批线"],
        ["ดึงข้อมูลจาก SSO", "Sync from SSO", "同步 SSO"],
      ],
      1,
      ["ชิปแบรนด์กรองให้เหลือเฉพาะโฟลเดอร์ร้านของแบรนด์นั้น", "Brand chips filter the folders to that brand's stores.", "品牌标签可筛选出该品牌的门店文件夹。"],
    ),
    Q(
      ["ในรายชื่อทีม ตัวเลขข้างชื่อพนักงานบอกจำนวน \"สิทธิ์ที่ตั้งเอง\" มาก ๆ ควรตีความอย่างไร", "In the roster, someone shows a high count of custom permissions. How should you read it?", "名单中某人的「自定义权限」数量很多，应如何理解？"],
      [
        ["เขาขายเก่งที่สุด", "They're the top seller", "他业绩最好"],
        ["บัญชีเขาเสีย", "Their account is broken", "账号坏了"],
        ["เขาถูกตั้งต่างจากบทบาทหลายข้อ — ควรตรวจว่ายังจำเป็นไหม หรือควรเปลี่ยนบทบาทแทน", "They differ from their role in many places — check if it's still needed or if the role should change", "与角色差异多 — 应检查是否仍需要或是否应改角色"],
        ["เขายังไม่มี PIN", "They have no PIN", "尚无 PIN"],
      ],
      2,
      ["สิทธิ์ตั้งเองเยอะ = ดูแลยาก ควรทบทวนเป็นระยะ", "Lots of custom permissions are hard to maintain — review them regularly.", "自定义权限多难维护，应定期复查。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งสิทธิ์คนในร้านผ่านโฟลเดอร์ทีม", "Order the steps to set a store member's access via team folders", "按顺序排列通过团队文件夹设置门店人员权限的步骤"],
      items: [
        ["ค้นหาหรือกรองแบรนด์เพื่อหาร้าน", "Search or filter by brand to find the store", "搜索或按品牌筛选找到门店"],
        ["กดโฟลเดอร์ร้าน", "Open the store folder", "打开门店文件夹"],
        ["กดชื่อคนในรายชื่อทีม", "Click the person in the roster", "在名单中点击人员"],
        ["ปรับสิทธิ์ในแผงด้านขวา", "Adjust access in the right panel", "在右侧面板调整权限"],
      ],
      explain: ["หาร้าน → เปิดโฟลเดอร์ → เลือกคน → ตั้งสิทธิ์ (ละเอียดกว่านี้ไปหน้ากำหนดสิทธิ์เต็ม)", "Find store → open folder → pick person → set access (full page for finer settings).", "找门店 → 打开文件夹 → 选人 → 设权限（更细设置去完整权限页）。"],
    },
  ],
  "team-approval-line": [
    Q(
      ["พนักงานสาขา A สร้างคำขอโอนของจากสาขา B ใครต้องกดอนุมัติ ของจึงจะเริ่มเคลื่อน", "Branch A staff request a transfer from branch B. Who must approve before goods move?", "A 门店员工申请从 B 门店调货，需谁批准货物才会移动？"],
      [
        ["ใครก็ได้ในสาขา A", "Anyone at branch A", "A 门店任何人"],
        ["คนในสายอนุมัติของสาขาต้นทาง (B)", "Someone on the source branch (B) approval line", "调出门店（B）审批线上的人"],
        ["ลูกค้า", "The customer", "客户"],
        ["ไม่ต้องอนุมัติ ของเคลื่อนทันที", "No approval — goods move at once", "无需审批，立即移动"],
      ],
      1,
      ["ทุกคนสร้างคำขอได้ แต่ของเคลื่อนเมื่อผู้อนุมัติของสาขาต้นทางกดอนุมัติเท่านั้น", "Anyone can request, but goods move only after the source branch's approver approves.", "任何人可申请，但须调出门店审批人批准后货物才移动。"],
    ),
    Q(
      ["แบรนด์ X ตั้งผู้อนุมัติไว้ทั้งแบรนด์ แต่สาขาใหญ่ของแบรนด์ X อยากให้ผู้จัดการสาขาตัวเองอนุมัติคนเดียว ควรตั้งอย่างไร", "Brand X has brand-wide approvers, but its flagship wants only its own manager to approve. How do you set it?", "X 品牌设了品牌审批人，但其旗舰店只想由本店经理审批，应如何设置？"],
      [
        ["ลบผู้อนุมัติระดับแบรนด์ทิ้ง", "Delete the brand approvers", "删除品牌审批人"],
        ["ให้ผู้จัดการสาขาเป็นผู้อนุมัติทั้งแบรนด์", "Make that manager approver for the whole brand", "让该经理审批整个品牌"],
        ["ตั้งแบบ \"ตามสาขา\" สำหรับสาขานั้น เลือกผู้จัดการ และติ๊ก \"ใช้เฉพาะรายชื่อนี้\"", "Use \"By branch\" for that branch, pick the manager and tick \"Use only these\"", "对该门店用「按门店」，选经理并勾选「仅用本名单」"],
        ["ปิดการโอนของสาขานั้น", "Disable transfers for that branch", "关闭该门店调拨"],
      ],
      2,
      ["ระดับสาขาตั้งทับระดับแบรนด์ได้ และ \"ใช้เฉพาะรายชื่อนี้\" จะไม่รวมผู้อนุมัติของแบรนด์", "Branch level overrides brand level, and \"Use only these\" excludes the brand approvers.", "门店级可覆盖品牌级，「仅用本名单」会排除品牌审批人。"],
    ),
    Q(
      ["ผู้อนุมัติหลักลาพักร้อน 1 สัปดาห์ ใบโอนค้างหมด ควรป้องกันล่วงหน้าอย่างไร", "The main approver is on leave for a week and transfers pile up. How should this have been prevented?", "主审批人休假一周导致调拨单积压，应如何预防？"],
      [
        ["เลือกผู้อนุมัติไว้หลายคนในสายเดียวกัน", "Pick several approvers on the same line", "在同一审批线选择多位审批人"],
        ["ให้ผู้อนุมัติฝากรหัสผ่านไว้", "Have the approver leave their password", "让审批人留下密码"],
        ["ปิดสายอนุมัติไปเลย", "Turn the approval line off", "直接关闭审批线"],
        ["ให้สาขาปลายทางอนุมัติเอง", "Let the receiving branch approve itself", "让调入门店自行审批"],
      ],
      0,
      ["เลือกได้หลายคนเผื่อคนหลักไม่อยู่ ห้ามฝากรหัสผ่านหรือใช้บัญชีแทนกัน", "Pick several people in case the main one is away; never share passwords or accounts.", "可多选以防主审批人不在；切勿共享密码或账号。"],
    ),
    Q(
      ["ถ้ายังไม่ได้ตั้งสายอนุมัติให้แบรนด์หนึ่งเลย ใครอนุมัติใบโอนได้", "If no approval line is set for a brand, who can approve its transfers?", "某品牌尚未设置审批线时，谁能审批其调拨？"],
      [
        ["ไม่มีใคร ใบโอนจะค้างตลอด", "Nobody — transfers are stuck forever", "没有人，调拨单永远卡住"],
        ["ทุกคนในบริษัท", "Everyone in the company", "公司所有人"],
        ["เฉพาะเจ้าของกิจการ", "Only the owner", "只有企业主"],
        ["คนที่มีสิทธิ์ \"อนุมัติโอน\" เดิมของแต่ละคน", "People who have the \"approve transfer\" permission", "具有「审批调拨」权限的人"],
      ],
      3,
      ["ถ้ายังไม่ตั้ง ระบบย้อนไปใช้สิทธิ์ \"อนุมัติโอน\" ของแต่ละคน", "If unset, the system falls back to each person's \"approve transfer\" permission.", "未设置时沿用每人的「审批调拨」权限。"],
    ),
    Q(
      ["ตั้งเสร็จแล้วอยากตรวจว่าสาขาหนึ่งตอนนี้ใครกดอนุมัติได้จริง ดูตรงไหน", "After setting up, where do you check who can actually approve for a branch right now?", "设置后，在哪里查看某门店现在实际谁能审批？"],
      [
        ["หน้ายอดขาย", "Sales page", "销售页"],
        ["บรรทัด \"อนุมัติได้จริง\" ในแต่ละสาขาของหน้าสายอนุมัติ", "The \"Can approve\" line under each branch on the approval page", "审批页各门店的「实际可审批」行"],
        ["ประวัติแต้มลูกค้า", "Customer points history", "客户积分记录"],
        ["ใบเสร็จล่าสุด", "The latest receipt", "最新小票"],
      ],
      1,
      ["บรรทัด \"อนุมัติได้จริง\" รวมผลของระดับแบรนด์ ระดับสาขา และค่าที่ตั้งทับแล้ว", "\"Can approve\" combines brand level, branch level and overrides.", "「实际可审批」综合了品牌级、门店级及覆盖设置。"],
    ),
    Q(
      ["\"ตามแบรนด์\" กับ \"ตามสาขา\" ต่างกันอย่างไร", "What's the difference between \"By brand\" and \"By branch\"?", "「按品牌」与「按门店」有何区别？"],
      [
        ["ไม่ต่างกัน", "No difference", "没有区别"],
        ["ตามแบรนด์ใช้กับใบโอนขาเข้าเท่านั้น", "By brand applies to incoming transfers only", "按品牌只用于调入"],
        ["ตามแบรนด์ครอบทุกสาขาของแบรนด์ · ตามสาขาใช้เฉพาะสาขานั้นและตั้งทับของแบรนด์ได้", "By brand covers every branch of the brand · by branch is that branch only and can override the brand", "按品牌覆盖该品牌所有门店 · 按门店仅限该门店并可覆盖品牌设置"],
        ["ตามสาขาใช้ได้เฉพาะเจ้าของกิจการ", "By branch is owner-only", "按门店仅企业主可用"],
      ],
      2,
      ["ตั้งตามแบรนด์เป็นค่ากลาง แล้วใช้ตามสาขาเฉพาะจุดที่ต่าง", "Set brand-level as the baseline and use branch-level only where it differs.", "以品牌级为基础，仅在不同处使用门店级。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งผู้อนุมัติโอนของแบรนด์", "Order the steps to set a brand's transfer approvers", "按顺序排列设置品牌调拨审批人的步骤"],
      items: [
        ["เปิดผังองค์กรแล้วกด \"สายอนุมัติ\"", "Open the org chart and press \"Approval line\"", "打开组织架构并点「审批线」"],
        ["เลือกโหมด \"ตามแบรนด์\"", "Choose \"By brand\"", "选择「按品牌」"],
        ["กด \"แก้ไข\" ที่แบรนด์ที่ต้องการ", "Press \"Edit\" on the brand", "在目标品牌点「编辑」"],
        ["ค้นและติ๊กผู้อนุมัติ (หลายคนได้) แล้วบันทึก", "Search and tick approvers (several allowed), then save", "搜索并勾选审批人（可多选）后保存"],
        ["ตรวจบรรทัด \"อนุมัติได้จริง\"", "Check the \"Can approve\" line", "检查「实际可审批」行"],
      ],
      explain: ["เปิดหน้าสายอนุมัติ → เลือกระดับ → แก้ไขแบรนด์ → เลือกคนแล้วบันทึก → ตรวจผลจริง", "Open approval line → choose level → edit brand → pick people & save → verify.", "打开审批线 → 选层级 → 编辑品牌 → 选人保存 → 核对结果。"],
    },
  ],
  "team-staff-performance": [
    Q(
      ["เมื่อวานน้องเอกับน้องบีเข้ากะเดียวกัน น้องบีปิดการขายแต่ล็อกอินเครื่องของน้องเอ ยอดจะไปที่ใคร", "Yesterday A and B shared a shift; B closed a sale on A's logged-in till. Whose sales is it?", "昨天 A 和 B 同班，B 在 A 登录的收银机上成交，业绩算谁的？"],
      [
        ["แบ่งครึ่งอัตโนมัติ", "Split in half automatically", "自动各半"],
        ["น้องบีเสมอ", "Always B", "总是 B"],
        ["ไม่นับให้ใคร", "Nobody", "不算任何人"],
        ["พนักงานขายที่บันทึกในบิล — จึงต้องเลือกคนขายให้ถูกตอนเปิดบิล", "The salesperson recorded on the bill — so pick the right salesperson when ringing up", "单据上记录的销售员 — 所以开单时要选对销售员"],
      ],
      3,
      ["ผลงานนับตามพนักงานขายในบิล เลือกคนขายผิด = ยอดไปผิดคน", "Performance counts the salesperson on the bill; the wrong pick sends sales to the wrong person.", "业绩按单据上的销售员计算，选错就算错人。"],
    ),
    Q(
      ["อยากเทียบพนักงานตำแหน่งเดียวกันข้ามสาขาและแบรนด์ ควรใช้มุมมองไหน", "You want to compare people in the same position across branches and brands. Which view?", "想跨门店和品牌对比同职位人员，应用哪个视图？"],
      [
        ["ตามตำแหน่ง", "By position", "按职位"],
        ["แดชบอร์ด", "Dashboard", "仪表盘"],
        ["ตาราง", "Table", "表格"],
        ["ประวัติแต้ม", "Points history", "积分记录"],
      ],
      0,
      ["มุมมอง \"ตามตำแหน่ง\" จัดกลุ่มคนตำแหน่งเดียวกันให้เทียบกันได้ยุติธรรม", "\"By position\" groups the same role for a fair comparison.", "「按职位」把同职位人员分组公平对比。"],
    ),
    Q(
      ["หัวหน้าอยากรู้ว่าพนักงานคนหนึ่งขายดีช่วงเวลาไหน และสินค้าตัวไหนขายได้มาก ควรดูที่ไหน", "A supervisor wants to know one person's peak hour and best-selling products. Where?", "主管想了解某员工的销售高峰时段和畅销商品，应看哪里？"],
      [
        ["ตารางอันดับยอดขายอย่างเดียว", "Only the ranking table", "只看排名表"],
        ["กดชื่อคนนั้นเพื่อเปิดแดชบอร์ดรายบุคคล", "Click their name to open the personal dashboard", "点击其姓名打开个人仪表盘"],
        ["หน้าลูกค้า", "The Customers page", "客户页"],
        ["หน้าสายอนุมัติ", "The approval line page", "审批线页"],
      ],
      1,
      ["แดชบอร์ดรายบุคคลมีช่วงเวลาขายดี แนวโน้ม สินค้าขายดีของคนนั้น และบิลล่าสุด", "The personal dashboard shows peak hour, trend, their top products and recent bills.", "个人仪表盘含高峰时段、趋势、其畅销商品和最近单据。"],
    ),
    Q(
      ["ต้องการส่งหน้าผลงานของน้องเอให้ผู้จัดการเขตดูตรงคนเลย ทำอย่างไร", "You want to send A's performance page directly to the area manager. How?", "想把 A 的业绩页直接发给区域经理，怎么做？"],
      [
        ["ถ่ายรูปหน้าจอทุกส่วน", "Screenshot every section", "截图所有部分"],
        ["บอกให้ผู้จัดการค้นเอง", "Tell them to look it up", "让经理自己找"],
        ["คัดลอกลิงก์หน้าแดชบอร์ดรายบุคคล (มี ?person=) ส่งให้", "Copy the personal dashboard link (with ?person=) and send it", "复制个人仪表盘链接（含 ?person=）发送"],
        ["ส่งออกข้อมูลลูกค้า", "Export customer data", "导出客户数据"],
      ],
      2,
      ["ลิงก์มี ?person= จึงเปิดตรงคนนั้นได้ (ผู้รับต้องมีสิทธิ์ดูผลงานพนักงาน)", "The link carries ?person= so it opens that person directly (the receiver needs staff-performance access).", "链接含 ?person= 可直接打开该人（接收者需有查看业绩权限）。"],
    ),
    Q(
      ["ยอดผลงานพนักงานเดือนนี้ดูน้อยผิดปกติ สิ่งแรกที่ควรเช็คคืออะไร", "This month's staff figures look unusually low. What should you check first?", "本月员工业绩异常偏低，首先应检查什么？"],
      [
        ["ตัวกรองช่วงวันที่และสาขาด้านบน (ใช้ชุดเดียวกับหน้ายอดขาย)", "The date range and branch filters at the top (shared with the Sales page)", "顶部日期与门店筛选（与销售页共用）"],
        ["เปลี่ยน PIN ของทุกคน", "Change everyone's PIN", "修改所有人 PIN"],
        ["ตัดแต้มหมดอายุ", "Expire points", "清理过期积分"],
        ["ลบพนักงานที่ยอดน้อย", "Remove low performers", "删除业绩低的员工"],
      ],
      0,
      ["ผลงานพนักงานใช้ตัวกรองวันที่/สาขาเดียวกับหน้ายอดขาย ถ้าเลือกช่วงสั้นหรือสาขาเดียว ยอดจะดูน้อย", "Staff performance uses the Sales page's date/branch filters — a short range or single branch makes totals look low.", "员工业绩使用销售页的日期/门店筛选，范围短或只选一店时数字会偏低。"],
    ),
    Q(
      ["อยากเทียบผลงานสองคนแบบละเอียดเคียงกัน ควรไปที่ไหน", "You want a detailed side-by-side comparison of two people. Where?", "想详细并排对比两人业绩，应去哪里？"],
      [
        ["หน้าลูกค้า", "Customers", "客户页"],
        ["หน้า \"เทียบผล\" แล้วเลือกเทียบ \"พนักงานขาย\"", "The Compare page, choosing Salesperson", "「对比」页并选择「销售员」"],
        ["ตารางสิทธิ์", "The permission matrix", "权限表"],
        ["หน้าตั้งกฎแต้ม", "Loyalty rules", "积分规则页"],
      ],
      1,
      ["หน้าเทียบผลรองรับการเทียบพนักงานขายแบบละเอียด", "The Compare page supports detailed salesperson comparisons.", "对比页支持详细的销售员对比。"],
    ),
    {
      type: "order",
      q: ["เรียงขั้นตอนดูผลงานรายคนของพนักงาน 1 คน", "Order the steps to review one person's performance", "按顺序排列查看个人业绩的步骤"],
      items: [
        ["เปิดหน้ายอดขาย แท็บ \"ผลงานพนักงาน\"", "Open Sales › Staff performance", "打开销售 ›「员工业绩」"],
        ["ตั้งช่วงวันที่และสาขา", "Set the date range and branch", "设置日期与门店"],
        ["หาชื่อในอันดับยอดขาย", "Find the name in the ranking", "在排名中找到姓名"],
        ["กดชื่อเพื่อเปิดแดชบอร์ดรายบุคคล", "Click the name to open the personal dashboard", "点姓名打开个人仪表盘"],
      ],
      explain: ["เปิดแท็บ → ตั้งตัวกรอง → หาคน → เปิดแดชบอร์ด ตั้งตัวกรองก่อนจึงอ่านตัวเลขได้ถูก", "Open tab → filters → find → open dashboard. Set filters first so the numbers are right.", "打开标签 → 设筛选 → 找人 → 打开仪表盘。先设筛选数字才准确。"],
    },
  ],
};

