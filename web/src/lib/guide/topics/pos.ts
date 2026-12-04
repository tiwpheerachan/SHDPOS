import type { GuideTopic } from "../types";

// หน้าขาย (หน้าร้าน /pos/**) — ขาย ชำระเงิน พักบิล คืนสินค้า กะ นับสต๊อก รับของ/รับโอน
export const POS: GuideTopic[] = [
  // ------------------------------------------------------------------
  // 1) ขายสินค้า
  // ------------------------------------------------------------------
  {
    id: "pos-sell",
    group: "pos",
    title: ["ขายสินค้า (เปิดบิล)", "Make a sale", "收银销售"],
    summary: ["สแกน/ค้นสินค้า → ตะกร้า → พนักงานขาย → ส่วนลด → ชำระเงิน → ใบเสร็จ", "Scan/search → cart → salesperson → discount → pay → receipt", "扫码/搜索 → 购物车 → 销售员 → 折扣 → 收款 → 小票"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 3,
    perm: "pos.sell",
    steps: [
      {
        title: ["ขายสินค้า 1 บิล ตั้งแต่ต้นจนจบ", "One sale, start to finish", "完整完成一笔销售"],
        body: ["คู่มือนี้พาเปิดบิลขายทีละขั้น: หาสินค้า → ใส่ตะกร้า → เลือกคนขาย → ใส่ส่วนลด → รับเงิน → ได้ใบเสร็จ\nก่อนขายต้อง \"เลือกสาขา\" และ \"เปิดกะ\" ให้เรียบร้อย ถ้ายังไม่เปิดกะ หน้านี้จะมีปุ่มพาไปเปิดกะก่อน", "This guide walks through one sale: find items → cart → salesperson → discount → payment → receipt.\nYou must pick a branch and open a shift first — if no shift is open, this page shows a button to open one.", "本指南逐步完成一笔销售：找商品 → 加入购物车 → 选销售员 → 折扣 → 收款 → 小票。\n销售前须先选择门店并开班；若未开班，本页会显示开班按钮。"],
        tip: ["บิลทุกใบผูกกับสาขาและกะที่เปิดอยู่ ยอดขายจึงไปถูกสาขาและถูกคน", "Every bill is tied to the current branch and shift, so sales land in the right place.", "每张单据都绑定当前门店与班次，业绩归属准确。"],
      },
      {
        target: "pos-branch",
        title: ["สาขาที่กำลังขาย", "Selling branch", "当前门店"],
        body: ["ตรวจชื่อสาขาตรงนี้ก่อนเริ่มขายทุกครั้ง ถ้าดูแลหลายสาขา กดเพื่อสลับได้\nราคา สต๊อก และโปรที่เห็นในหน้าขายจะเปลี่ยนตามสาขาที่เลือก", "Check the branch here before every sale; tap to switch if you cover several.\nPrices, stock and promotions follow the selected branch.", "每次销售前确认此处门店；负责多店可点击切换。\n价格、库存和促销随所选门店变化。"],
      },
      {
        target: "pos-search",
        title: ["สแกนหรือค้นหาสินค้า", "Scan or search", "扫码或搜索"],
        body: ["ยิงบาร์โค้ด หรือพิมพ์ชื่อ/SKU แล้วกด Enter สินค้าจะลงตะกร้าทันที\nยิงเลข SN ของเครื่องก็ได้ ระบบรู้เองว่าเป็นสินค้าอะไร แบรนด์ไหน และใส่ SN ให้ในบรรทัดเลย", "Scan a barcode or type a name/SKU and press Enter — it goes straight into the cart.\nYou can also scan a unit's SN: the system finds the product and brand and fills the SN for you.", "扫描条码或输入名称/SKU 后回车，商品直接加入购物车。\n也可扫描机器 SN，系统自动识别商品与品牌并填入 SN。"],
        tip: ["ปุ่มลัด: กด / เพื่อไปช่องค้นหา · ถ้า SN ขายไปแล้ว ไม่อยู่สาขานี้ หรือเป็นแบรนด์ที่สาขาไม่ได้ขาย ระบบจะเตือนและไม่ให้ขาย", "Shortcut: / jumps to search. If an SN is already sold, at another branch, or a brand this branch doesn't sell, you'll be warned and blocked.", "快捷键：/ 跳到搜索。若 SN 已售出、不在本店或本店不售该品牌，系统会提示并阻止销售。"],
      },
      {
        target: "pos-categories",
        title: ["กรองตามหมวด", "Filter by category", "按分类筛选"],
        body: ["กดหมวดเพื่อดูเฉพาะกลุ่มสินค้า เหมาะตอนลูกค้ายังไม่รู้รุ่นที่ต้องการ\nสาขาที่ขายหลายแบรนด์จะมีแถบเลือกแบรนด์อยู่ด้านบนด้วย", "Tap a category to narrow the list — handy when the customer is still browsing.\nMulti-brand branches also get a brand filter above.", "点击分类只看该组商品，适合顾客还未确定型号时。\n多品牌门店上方还有品牌筛选。"],
      },
      {
        target: "pos-products",
        title: ["การ์ดสินค้า", "Product cards", "商品卡片"],
        body: ["แตะการ์ดเพื่อใส่ตะกร้า บนการ์ดบอกราคา (ราคาแดง = ราคาโปรช่วงเวลา) และจำนวนที่เหลือ\nป้าย \"หมด\" / ตัวเลขสีส้ม = สต๊อกน้อย · \"ระงับขาย\" = ขายที่สาขานี้ไม่ได้ · ป้ายตัวโชว์/ชำรุด = ต้องแจ้งสภาพลูกค้าก่อนรับเงิน", "Tap a card to add it. Cards show price (red = time-limited price) and stock left.\n\"Out\" / orange number = low stock · \"Blocked\" = can't sell here · display/damaged tag = tell the customer the condition before payment.", "点击卡片加入购物车。卡片显示价格（红色=限时价）和剩余库存。\n「缺货」/橙色数字=库存少 ·「停售」=本店不可售 · 展示机/损坏标签=收款前须告知顾客。"],
      },
      {
        target: "pos-salesperson",
        title: ["เลือกพนักงานขาย", "Pick the salesperson", "选择销售员"],
        body: ["เลือกว่าใครเป็นคนปิดการขายบิลนี้ ระบบใช้คิดยอดขายและค่าคอมรายคน\nถ้าไม่เลือก ระบบจะใช้ชื่อคนที่ล็อกอินอยู่", "Choose who closed this sale — used for per-person sales and commission.\nIf left empty, the logged-in user is used.", "选择本单成交人，用于个人业绩与提成。\n不选则默认当前登录人。"],
      },
      {
        target: "pos-cart",
        title: ["ตะกร้าสินค้า", "The cart", "购物车"],
        body: ["แต่ละบรรทัดปรับได้: ปุ่ม − / + เปลี่ยนจำนวน · ปุ่มของขวัญ = ทำเป็นของแถม ฿0 · ปุ่ม % = ส่วนลดรายการ · ปุ่มบาร์โค้ด = สแกน SN\nสินค้าที่ต้องมี SN ต้องสแกนให้ครบจำนวน (ปุ่มเป็นสีส้มถ้ายังไม่ครบ) ไม่งั้นกดชำระเงินไม่ได้", "Each line: − / + changes qty · gift button = free gift (0 THB) · % = line discount · barcode = scan SN.\nSerial-tracked items need one SN per unit (button stays orange until complete), otherwise you can't pay.", "每行可调整：−/+ 改数量 · 礼物按钮=设为赠品（0 泰铢） · % =单品折扣 · 条码按钮=扫 SN。\n需 SN 的商品须按数量扫齐（未齐按钮为橙色），否则无法收款。"],
        tip: ["ของแถมจากแคมเปญจะเข้าตะกร้าเอง ลบไม่ได้ แต่บางแคมเปญให้กด \"เปลี่ยนของแถม\" เลือกตัวอื่นได้", "Campaign gifts are added automatically and can't be removed; some let you \"Change gift\".", "活动赠品自动加入且不可删除，部分活动可「更换赠品」。"],
      },
      {
        target: "pos-promo",
        title: ["โปรและคูปอง", "Promotions & coupons", "促销与优惠券"],
        body: ["ถ้ามีโปรที่ตรงกับตะกร้า ระบบจะขึ้น \"แนะนำ\" ให้กด \"ใช้เลย\" ได้ทันที\nหรือกด \"เลือกแคมเปญส่วนลด\" เพื่อดูทั้งหมด หรือพิมพ์รหัสคูปองแล้วกด \"ใช้\"", "If a promotion fits the cart, a \"Suggested\" card appears — tap \"Apply\".\nOr tap \"Choose promotion\" to see all, or type a coupon code and tap \"Apply\".", "若有适用促销，会出现「推荐」，点「使用」即可。\n也可点「选择优惠」查看全部，或输入优惠券码后点「使用」。"],
      },
      {
        target: "pos-totals",
        title: ["ตรวจยอดก่อนรับเงิน", "Check the totals", "核对金额"],
        body: ["ดูยอดรวม ส่วนลดรายการ ส่วนลดท้ายบิล คูปอง แต้มที่ใช้ และ VAT ให้ครบ\nยอดสุทธิตัวใหญ่ = ยอดที่ต้องเก็บจากลูกค้า แจ้งลูกค้าก่อนรับเงินทุกครั้ง", "Review subtotal, line and bill discounts, coupon, points and VAT.\nThe big grand total is what the customer pays — confirm it with them first.", "核对小计、单品/整单折扣、优惠券、积分抵扣和增值税。\n大号应付金额即顾客需支付金额，收款前请告知顾客。"],
      },
      {
        target: "pos-pay-button",
        title: ["กดชำระเงิน", "Press Pay", "点击收款"],
        body: ["กดปุ่มนี้ (หรือ F2) เพื่อเปิดหน้ารับชำระ เลือกช่องทาง บันทึกเลขอ้างอิง แล้วยืนยัน\nดูวิธีรับเงินแบบละเอียดได้ในคู่มือ \"รับชำระหลายช่องทาง\"", "Press this (or F2) to open payment, pick the method, record the reference and confirm.\nSee the \"Take payment\" guide for details.", "点击此按钮（或 F2）打开收款，选择方式、记录参考号并确认。\n详见「多种方式收款」指南。"],
        tip: ["กดไม่ได้เมื่อ: สินค้ายังไม่ตั้งราคา · SN ยังไม่ครบ · มีส่วนลดที่ตั้งไว้แต่ยังไม่ใช้ (ระบบจะถามยืนยันก่อน)", "Blocked when: an item has no price · SNs incomplete · a preset discount is unused (you'll be asked to confirm).", "以下情况无法收款：商品未定价 · SN 未扫齐 · 有未使用的预设折扣（会先询问确认）。"],
      },
      {
        title: ["ขายเสร็จ = ได้ใบเสร็จ", "Done — receipt ready", "完成 — 生成小票"],
        body: ["หลังยืนยันรับเงิน จะเห็นตัวอย่างใบเสร็จ กด \"พิมพ์ใบเสร็จ\" หรือ \"พิมพ์/PDF\" แล้วกด \"ขายใหม่\" เพื่อเริ่มบิลถัดไป\nต่อไปลองดูคู่มือ \"เลือกลูกค้าและสะสมแต้ม\" และ \"พักบิล / เรียกบิลคืน\"", "After confirming payment you'll see the receipt preview: tap \"Print receipt\" or \"Print/PDF\", then \"New sale\".\nNext, try the \"Customers & points\" and \"Hold / resume bills\" guides.", "确认收款后显示小票预览：点「打印收据」或「打印/PDF」，再点「新订单」开始下一单。\n接下来可看「客户与积分」和「挂单/取单」指南。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 2) เลือก/เพิ่มลูกค้า + แต้ม
  // ------------------------------------------------------------------
  {
    id: "pos-customer-points",
    group: "pos",
    title: ["เลือกลูกค้าและสะสม/ใช้แต้ม", "Customers & points at the till", "收银时选客户与积分"],
    summary: ["ค้นหาหรือสร้างลูกค้าใหม่ ผูกกับบิล ดูแต้ม ใช้แต้มเป็นส่วนลด", "Find or create a customer, link to the bill, use points as a discount", "查找或新建客户、绑定单据、积分抵扣"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 2,
    perm: "pos.sell",
    steps: [
      {
        title: ["ทำไมต้องผูกลูกค้ากับบิล", "Why link a customer", "为什么要绑定客户"],
        body: ["บิลที่มีลูกค้า = ลูกค้าได้แต้มสะสม ใช้สิทธิ์ระดับสมาชิกได้ และร้านเห็นประวัติซื้อไว้ติดตามบริการหลังการขาย\nคู่มือนี้สอนค้นหา/สร้างลูกค้า และการใช้แต้มเป็นส่วนลด", "A bill with a customer earns points, applies tier perks, and keeps purchase history for after-sales.\nThis guide covers finding/creating customers and redeeming points.", "绑定客户的单据可累积积分、享受会员等级权益，并留下购买记录便于售后。\n本指南介绍查找/新建客户和积分抵扣。"],
      },
      {
        target: "pos-customer",
        action: "click",
        title: ["กด \"เลือก / สร้างลูกค้า\"", "Tap \"Select / create customer\"", "点击「选择/创建客户」"],
        body: ["กดช่องนี้เพื่อเปิดหน้าต่างค้นหาลูกค้า (ถ้าเลือกไว้แล้ว กดที่ชื่อเพื่อเปลี่ยน หรือกด X เพื่อล้าง)", "Tap here to open customer search (if one is selected, tap the name to change or X to clear).", "点击此处打开客户搜索（已选客户可点姓名更换，或点 X 清除）。"],
      },
      {
        target: "pos-customer-search",
        title: ["ค้นด้วยชื่อหรือเบอร์โทร", "Search by name or phone", "按姓名或电话搜索"],
        body: ["พิมพ์ชื่อ เบอร์โทร หรือรหัสสมาชิก แล้วแตะรายชื่อที่ต้องการ ระบบจะผูกเข้ากับบิลทันที\nรายชื่อบอกแต้มคงเหลือของลูกค้าด้วย", "Type a name, phone or member code and tap the right person — they're linked to the bill at once.\nResults also show each customer's points.", "输入姓名、电话或会员码，点选对应客户即绑定到本单。\n结果中也显示客户积分。"],
        tip: ["ค้นด้วยเบอร์โทรแม่นที่สุด ช่วยกันสร้างลูกค้าซ้ำ", "Searching by phone is most reliable and avoids duplicates.", "按电话搜索最准确，可避免重复建档。"],
      },
      {
        target: "pos-customer-create",
        title: ["ไม่เจอ? สร้างลูกค้าใหม่", "Not found? Create one", "找不到？新建客户"],
        body: ["ปุ่มนี้ขึ้นเมื่อพิมพ์คำค้นแล้ว กรอกชื่อ (บังคับ) เบอร์โทร อีเมล วันเกิด และเลขผู้เสียภาษี (ถ้าต้องการใบกำกับเต็มรูป) แล้วกด \"บันทึกและเลือก\"", "This appears once you type something. Fill name (required), phone, email, birthday and tax ID (for a full tax invoice), then \"Save & select\".", "输入关键字后出现此按钮。填写姓名（必填）、电话、邮箱、生日及税号（开具完整税票时），点「保存并选择」。"],
        tip: ["ใส่วันเกิดไว้ ลูกค้าจะได้แต้มพิเศษวันเกิดตามกฎที่ร้านตั้ง", "Add the birthday so the customer gets birthday points under your rules.", "填写生日，顾客可按规则获得生日积分。"],
      },
      {
        target: "pos-customer",
        title: ["แต้ม ระดับ และแต้มใกล้หมดอายุ", "Points, tier and expiring points", "积分、等级与即将过期"],
        body: ["เมื่อเลือกลูกค้าแล้ว ใต้ชื่อจะเห็นแต้มคงเหลือ ป้ายระดับสมาชิก (เช่น Gold ×1.5) และแต้มที่ใกล้หมดอายุใน 30 วัน\nกด \"ใช้แต้ม\" เพื่อหักเป็นส่วนลด (1 แต้ม = 1 บาท) แก้จำนวนแต้มได้ หรือกด \"ยกเลิก\"", "Once selected, you'll see points, tier badge (e.g. Gold ×1.5) and points expiring within 30 days.\nTap \"Use points\" to redeem as a discount (1 pt = 1 THB); edit the amount or \"Cancel\".", "选中后可见积分、会员等级（如 Gold ×1.5）及 30 天内到期积分。\n点「使用积分」抵扣（1 分 = 1 泰铢），可修改数量或「取消」。"],
        tip: ["ถ้ามีแต้มใกล้หมดอายุ ชวนลูกค้าใช้ก่อน — ลูกค้าประทับใจ และลดแต้มค้างในระบบ", "If points are about to expire, suggest using them — customers appreciate it.", "若积分即将过期，建议顾客先使用。"],
      },
      {
        target: "pos-totals",
        title: ["\"จะได้แต้มสะสม\"", "\"Points to earn\"", "「将获积分」"],
        body: ["ในสรุปยอดจะขึ้นแต้มที่ลูกค้าจะได้จากบิลนี้ (คิดตามกฎของแบรนด์ ระดับสมาชิก และกฎพิเศษช่วงเวลา) บอกลูกค้าได้เลย\nแต้มจริงจะเข้ากระเป๋าลูกค้าหลังชำระเงินสำเร็จ และพิมพ์บนใบเสร็จ", "The summary shows points this bill will earn (brand rate, tier and time-based rules) — tell the customer.\nPoints are credited after payment and shown on the receipt.", "汇总中显示本单将获得的积分（按品牌规则、等级和限时规则），可告知顾客。\n付款成功后积分入账并打印在小票上。"],
      },
      {
        title: ["เรียบร้อย!", "All set!", "完成！"],
        body: ["ฝึกให้เป็นนิสัย: ถามเบอร์โทรลูกค้าทุกบิล\nหัวหน้า/เจ้าของดูประวัติลูกค้าทั้งหมดได้ที่หลังบ้าน › ลูกค้า (คู่มือ \"ดูลูกค้าและประวัติซื้อ\")", "Make it a habit: ask for the phone number on every bill.\nManagers can see full customer history in Back office › Customers (\"Customer history\" guide).", "养成习惯：每单询问顾客电话。\n主管可在后台 › 客户查看完整记录（「客户与购买记录」指南）。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 3) รับชำระหลายช่องทาง
  // ------------------------------------------------------------------
  {
    id: "pos-payment",
    group: "pos",
    title: ["รับชำระหลายช่องทาง", "Take payment (split methods)", "多种方式收款"],
    summary: ["บัตร พร้อมเพย์ โอน EDC ผ่อน — แบ่งจ่ายได้ และต้องบันทึกเลขอ้างอิงทุกครั้ง", "Card, PromptPay, transfer, EDC, instalment — split and always record a reference", "刷卡、PromptPay、转账、EDC、分期 — 可拆分，须记录参考号"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 3,
    perm: "pos.sell",
    steps: [
      {
        title: ["รับเงินให้ถูกและตรวจย้อนได้", "Take payment you can reconcile", "可对账的收款"],
        body: ["หน้ารับชำระเป็นแบบไม่ใช้เงินสด: บัตรเครดิต QR พร้อมเพย์ บัตรเดบิต โอนเงิน เครื่อง EDC และผ่อนชำระ\nทุกรายการต้องตรวจเงินเข้าจริงก่อน แล้วบันทึกเลขอ้างอิง เพื่อให้ฝ่ายการเงินกระทบยอดได้", "Payment is cashless: credit card, PromptPay QR, debit card, bank transfer, EDC terminal and instalment.\nVerify each payment really succeeded, then record its reference so finance can reconcile.", "收款为无现金方式：信用卡、PromptPay 二维码、借记卡、转账、EDC 终端和分期。\n每笔都须确认到账，并记录参考号以便财务对账。"],
        tip: ["ต้องมีสินค้าในตะกร้าก่อน ปุ่มชำระเงินถึงจะกดได้", "Add items to the cart first, otherwise Pay is disabled.", "需先有商品，收款按钮才可用。"],
      },
      {
        target: "pos-pay-button",
        action: "click",
        title: ["เปิดหน้ารับชำระ", "Open payment", "打开收款"],
        body: ["กดปุ่มชำระเงิน (หรือ F2)", "Press Pay (or F2).", "点击收款（或 F2）。"],
      },
      {
        target: "pos-pay-methods",
        title: ["เลือกช่องทาง", "Choose the method", "选择方式"],
        body: ["แตะช่องทางที่ลูกค้าจ่าย\n· บัตร/EDC/ผ่อน: เลือกเครื่อง EDC ที่รูดจริง กรอกเลขบัตร 4 ตัวท้าย และเลขอนุมัติ (ผ่อน: เลือกจำนวนงวด)\n· โอนเงิน: เลือกธนาคารที่รับเงิน\n· พร้อมเพย์: ระบบสร้าง QR ตามยอด ให้ลูกค้าสแกน", "Tap the customer's method.\n· Card/EDC/instalment: pick the actual EDC terminal, enter last 4 digits and approval code (instalment: months)\n· Transfer: pick the receiving bank\n· PromptPay: a QR for the amount is generated for the customer to scan", "点选顾客的付款方式。\n· 刷卡/EDC/分期：选择实际刷卡的 EDC，填卡号后4位和授权码（分期选期数）\n· 转账：选择收款银行\n· PromptPay：按金额生成二维码供顾客扫码"],
        tip: ["เลือกเครื่อง EDC ให้ถูกเครื่อง เพราะใช้คิดค่าธรรมเนียมบัตรและกระทบยอดกับธนาคาร", "Pick the right EDC terminal — it drives card fees and bank reconciliation.", "务必选对 EDC 终端，用于计算手续费和银行对账。"],
      },
      {
        target: "pos-pay-reference",
        title: ["เลขอ้างอิง + ติ๊กยืนยัน", "Reference + confirm tick", "参考号 + 确认勾选"],
        body: ["กรอกเลขอ้างอิงจากสลิปหรือรายงานธนาคาร แล้วติ๊ก \"ตรวจสอบแล้วว่ารายการรับชำระนี้สำเร็จ\"\nไม่ครบ 2 อย่างนี้ ปุ่มเพิ่มช่องทางจะกดไม่ได้", "Enter the reference from the slip or bank report, and tick \"I verified this payment succeeded\".\nWithout both, you can't add the payment.", "填写凭证或银行报告上的参考号，并勾选「已核实收款成功」。\n两者缺一则无法添加。"],
        tip: ["การติ๊กนี้คือคุณยืนยันเอง ไม่ใช่ธนาคารยืนยันอัตโนมัติ — ดูเงินเข้าจริงก่อนทุกครั้ง", "This tick is your own confirmation, not an automatic bank result — always check the money arrived.", "此勾选是你本人确认，并非银行自动确认 — 务必先确认到账。"],
      },
      {
        target: "pos-pay-add",
        title: ["ใส่จำนวนเงินแล้วกด \"เพิ่มช่องทาง\"", "Enter amount, tap \"Add payment\"", "输入金额，点「添加方式」"],
        body: ["ระบบใส่ยอดค้างให้อัตโนมัติ ถ้าลูกค้าแบ่งจ่าย ให้แก้เป็นยอดของช่องทางแรก กดเพิ่ม แล้วเลือกช่องทางถัดไปทำซ้ำ\nพร้อมเพย์ใช้ปุ่ม \"ลูกค้าสแกนจ่ายแล้ว — บันทึก\" ใต้ QR แทน", "The remaining amount is pre-filled. For a split, change it to the first method's share, add, then repeat with the next method.\nFor PromptPay use \"Customer paid — record\" under the QR.", "系统自动填入未付金额。若拆分支付，改为第一种方式的金额后添加，再选下一种重复操作。\nPromptPay 请用二维码下方的「已支付」按钮。"],
      },
      {
        target: "pos-pay-summary",
        title: ["ดูยอดค้างชำระ", "Watch the remaining balance", "查看未付金额"],
        body: ["ด้านขวาแสดงทุกช่องทางที่บันทึกแล้วและ \"ยอดค้างชำระ\" — ต้องเป็น 0 (สีเขียว) ถึงจะยืนยันได้\nแบ่งจ่ายมากกว่า 1 ช่องทางจะมีป้าย \"แบ่งจ่ายหลายช่องทาง\"", "The right side lists recorded payments and the \"Remaining\" amount — it must reach 0 (green) to confirm.\nMore than one method shows a \"Split payment\" badge.", "右侧列出已记录的收款及「未付金额」，须为 0（绿色）才能确认。\n多种方式会显示「拆分支付」标记。"],
        tip: ["ในโหมดจริง รายการที่บันทึกแล้วลบเองไม่ได้ ต้องให้หัวหน้าตรวจแก้ — กรอกยอดให้ถูกตั้งแต่แรก", "In live mode recorded payments can't be deleted by you — a supervisor must fix them, so enter amounts carefully.", "正式模式下已记录的收款不能自行删除，需主管处理，请仔细填写。"],
      },
      {
        target: "pos-pay-confirm",
        title: ["ยืนยันปิดบิล", "Confirm the sale", "确认结单"],
        body: ["เมื่อยอดค้างเป็น 0 กดยืนยัน ระบบบันทึกบิล ตัดสต๊อก ให้แต้มลูกค้า และเปิดตัวอย่างใบเสร็จ", "When the balance is 0, confirm: the bill is saved, stock deducted, points credited and the receipt preview opens.", "未付金额为 0 后确认：系统保存单据、扣减库存、发放积分并打开小票预览。"],
      },
      {
        title: ["รับเงินครบแล้ว", "Payment complete", "收款完成"],
        body: ["ถ้าลูกค้าจ่ายครบแต่จะมารับของทีหลัง ให้ติ๊ก \"ลูกค้ามารับของภายหลัง\" ก่อนกดชำระเงิน (ดูคู่มือ \"พักบิล / เรียกบิลคืน\")\nสรุปเงินแต่ละช่องทางของวันดูได้ที่หน้ากะ", "If the customer pays in full but collects later, tick \"Customer picks up later\" before paying (see \"Hold / resume bills\").\nDaily totals by method are on the Shift page.", "若顾客已付清但稍后取货，请在收款前勾选「顾客稍后取货」（见「挂单/取单」）。\n当日各方式汇总可在班次页查看。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 4) ส่วนลด
  // ------------------------------------------------------------------
  {
    id: "pos-discount",
    group: "pos",
    title: ["ให้ส่วนลดในบิล", "Give discounts", "给予折扣"],
    summary: ["ส่วนลดรายการ ส่วนลดท้ายบิล โปรที่ตั้งไว้ และการขออนุมัติเมื่อเกินสิทธิ์", "Line and bill discounts, preset promotions, and approval when over your limit", "单品/整单折扣、预设促销及超权限审批"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 2,
    perm: "pos.discount",
    steps: [
      {
        title: ["ส่วนลดมี 3 แบบ", "Three kinds of discount", "三种折扣"],
        body: ["1) โปรที่หลังบ้านตั้งไว้ (ระบบคิดยอดให้เอง)\n2) ส่วนลดรายการ — ลดเฉพาะสินค้าชิ้นนั้น\n3) ส่วนลดท้ายบิล — ลดทั้งบิล\nใช้โปรที่ตั้งไว้ก่อนเสมอ เพราะผ่านการอนุมัติแล้ว และรายงานแยกได้ชัด", "1) Preset promotions from back office (calculated for you)\n2) Line discount — one item only\n3) Bill discount — the whole bill\nPrefer preset promotions: they're pre-approved and report cleanly.", "1) 后台预设促销（系统自动计算）\n2) 单品折扣 — 仅该商品\n3) 整单折扣 — 整张单据\n优先使用预设促销：已获审批，报表清晰。"],
      },
      {
        target: "pos-promo",
        title: ["โปรแนะนำและคูปอง", "Suggested promos & coupons", "推荐促销与优惠券"],
        body: ["การ์ด \"แนะนำ\" คือโปรที่คุ้มที่สุดของตะกร้านี้ กด \"ใช้เลย\"\nถ้าขึ้น \"ซื้อเพิ่มอีก … ได้โปร\" ใช้ชวนลูกค้าซื้อเพิ่มได้", "The \"Suggested\" card is the best promo for this cart — tap \"Apply\".\n\"Add … THB more for …\" is a great upsell prompt.", "「推荐」卡片是本购物车最划算的促销，点「使用」。\n出现「再买…可享…」时可引导顾客加购。"],
      },
      {
        target: "pos-line-discount",
        title: ["ส่วนลดรายการ (ปุ่ม %)", "Line discount (% button)", "单品折扣（% 按钮）"],
        body: ["กด % ที่บรรทัดสินค้า ถ้ามีจุดสีม่วง = มีส่วนลดที่ตั้งไว้สำหรับสินค้านี้ให้กดเลือก\nหรือกรอกเป็น % / จำนวนบาทเองได้ตามสิทธิ์ของคุณ", "Tap % on the line. A purple dot means a preset discount exists for this item.\nOr enter a % / baht amount within your limit.", "点该行的 %。紫色圆点表示该商品有预设折扣可选。\n也可在权限内输入百分比或金额。"],
        tip: ["ปุ่มนี้เห็นเมื่อมีสินค้าในตะกร้าแล้ว", "Visible once the cart has items.", "购物车有商品后才会出现。"],
      },
      {
        target: "pos-bill-discount",
        title: ["ส่วนลดท้ายบิล", "Bill discount", "整单折扣"],
        body: ["กดแถว \"ส่วนลดท้ายบิล\" เพื่อลดทั้งบิลเป็น % หรือบาท ระบบแยกบรรทัดส่วนลดรายการ โปรรายสินค้า และคูปองให้เห็นชัด", "Tap the \"Bill discount\" row to discount the whole bill by % or baht. Line discounts, item promos and coupons are shown separately.", "点「整单折扣」行，按百分比或金额对整单打折。单品折扣、商品促销和优惠券分别显示。"],
      },
      {
        title: ["เกินสิทธิ์ = ขออนุมัติ", "Over your limit = approval", "超权限需审批"],
        body: ["พนักงานแต่ละคนมีเพดานส่วนลด ถ้าให้เกิน ระบบจะเปิดหน้าขออนุมัติให้หัวหน้ากรอก PIN ยืนยัน แล้วส่วนลดจึงเข้าบิล\nระบบบันทึกว่าใครอนุมัติไว้ทุกครั้ง", "Each employee has a discount ceiling. Going over opens an approval prompt where a supervisor enters their PIN, then the discount applies.\nThe approver is always recorded.", "每位员工有折扣上限。超出时弹出审批，由主管输入 PIN 确认后折扣生效。\n系统会记录审批人。"],
        tip: ["ห้ามใช้ PIN ของคนอื่นเอง — ทุกการอนุมัติตรวจย้อนได้", "Never use someone else's PIN — every approval is auditable.", "切勿使用他人 PIN — 所有审批可追溯。"],
      },
      {
        title: ["พร้อมให้ส่วนลดแล้ว", "Ready to discount", "可以打折了"],
        body: ["ก่อนรับเงิน ถ้ามีส่วนลดที่ตั้งไว้แต่ลืมใช้ ระบบจะถามยืนยันก่อน ช่วยไม่ให้ลูกค้าเสียสิทธิ์\nต่อไปดูคู่มือ \"รับชำระหลายช่องทาง\"", "Before payment, you'll be asked if a preset discount was left unused — so customers never miss out.\nNext: the \"Take payment\" guide.", "收款前若有未使用的预设折扣，系统会先提醒，避免顾客错失优惠。\n下一步：「多种方式收款」指南。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 5) พักบิล / เรียกบิลคืน
  // ------------------------------------------------------------------
  {
    id: "pos-hold",
    group: "pos",
    title: ["พักบิล / เรียกบิลคืน", "Hold / resume bills", "挂单 / 取单"],
    summary: ["พักตะกร้าไว้ขายลูกค้าคนถัดไป แล้วเรียกกลับมาขายต่อ + ขายก่อน/รับของทีหลัง", "Park a cart, serve the next customer, resume later + sell-now / pick-up-later", "挂起购物车接待下一位，稍后取回 + 先售/稍后取货"],
    pages: ["/pos/sell", "/pos/holds"],
    start: "/pos/sell",
    minutes: 2,
    perm: "pos.sell",
    steps: [
      {
        title: ["ลูกค้ายังไม่พร้อมจ่าย?", "Customer not ready to pay?", "顾客还没准备好付款？"],
        body: ["เช่น ลูกค้าไปหยิบของเพิ่ม หรือรอโทรถามที่บ้าน — พักบิลไว้ก่อน แล้วขายลูกค้าคนต่อไปได้เลย ไม่ต้องลบตะกร้าทิ้ง", "E.g. they're picking more items or calling home — hold the bill and serve the next customer without clearing the cart.", "例如顾客去拿更多商品或打电话 — 先挂单，直接接待下一位，无需清空购物车。"],
      },
      {
        target: "pos-cart-actions",
        title: ["ปุ่มพักบิล", "Hold button", "挂单按钮"],
        body: ["3 ปุ่มนี้คือ: ถังขยะ = ล้างตะกร้า · ปุ่มพัก (ตรงกลาง) = พักบิล (หรือกด F4) · ลิ้นชัก = เปิดลิ้นชักเงิน (ต้องมีสิทธิ์)\nบิลที่พักจะใช้ชื่อลูกค้า หรือจำนวนรายการ+ยอด เป็นชื่อเรียก", "These are: bin = clear cart · middle pause = hold bill (or F4) · drawer = open cash drawer (permission needed).\nHeld bills are labelled by customer name or item count + total.", "依次为：垃圾桶=清空 · 中间暂停=挂单（或 F4）· 钱箱=打开钱箱（需权限）。\n挂单以客户名或件数+金额命名。"],
      },
      {
        target: "pos-hold-list",
        title: ["ดูบิลที่พักไว้", "See held bills", "查看挂单"],
        body: ["ตัวเลขบนปุ่มนี้ = จำนวนบิลที่พักอยู่ กดเพื่อเลือกบิลแล้วกด \"เรียกคืน\" ตะกร้าจะกลับมาเหมือนเดิม", "The number shows how many bills are on hold. Tap, pick one and \"Resume\" — the cart comes back as it was.", "按钮上的数字为挂单数量。点击后选中并「取回」，购物车恢复原样。"],
        tip: ["บิลที่พักเก็บอยู่ในเครื่องนี้ ไม่ได้จองสต๊อก — ถ้าพักนาน ของอาจถูกขายไปก่อน", "Held bills live on this device and don't reserve stock — items may sell out if held too long.", "挂单保存在本机且不占库存 — 挂太久商品可能被卖掉。"],
      },
      {
        path: "/pos/holds",
        target: "pos-hold-resume",
        title: ["หน้า \"บิลที่พักไว้\"", "The Held orders page", "「挂单」页面"],
        body: ["ดูบิลที่พักทั้งหมดเป็นการ์ด พร้อมเวลา จำนวนชิ้น และยอด กด \"เรียกบิลคืน\" แล้วระบบพาไปหน้าขายพร้อมตะกร้า หรือกดถังขยะเพื่อลบ", "All held bills as cards with time, qty and total. Tap resume to jump to the sell screen with that cart, or the bin to delete.", "以卡片显示所有挂单（时间、数量、金额）。点「取回」跳回销售页并恢复购物车，或点垃圾桶删除。"],
        tip: ["ในโหมดจริงมีแท็บ \"ขายก่อน · รอปิดบิล\" สำหรับบิลที่ขายไปแล้วแต่รอเติม SN/ข้อมูล", "In live mode there's also a \"Sell now · close later\" tab for sold bills waiting for SN/details.", "正式模式下另有「先售 · 待结单」标签，用于已售但待补 SN/资料的单据。"],
      },
      {
        path: "/pos/sell",
        target: "pos-later-options",
        title: ["จ่ายแล้ว แต่รับของทีหลัง", "Paid now, collect later", "已付款，稍后取货"],
        body: ["ติ๊ก \"ลูกค้ามารับของภายหลัง\" (ใส่วันนัดรับได้) ก่อนกดชำระเงิน บิลปิดตามปกติ และของจะไปอยู่ในเมนู \"รอรับของ\" จนกว่าลูกค้ามารับ\nปุ่ม \"ออเดอร์จอง\" ด้านขวาใช้ดู/ส่งมอบของที่จองไว้", "Tick \"Customer picks up later\" (optionally a date) before paying. The bill closes normally and items wait in \"Pickups\" until collected.\nThe \"Reserved\" button on the right lists reserved orders to deliver.", "收款前勾选「顾客稍后取货」（可选日期）。单据正常结单，商品进入「待取货」直到顾客取走。\n右侧「预留单」可查看/交付预留商品。"],
      },
      {
        title: ["ไม่ต้องลบตะกร้าอีกแล้ว", "No more clearing carts", "不用再清空购物车"],
        body: ["จำไว้: F4 = พักบิล · F2 = ชำระเงิน · / = ค้นหา\nเมื่อลูกค้ามารับของ ให้ไปที่เมนู \"รอรับของ\" เพื่อส่งมอบ", "Remember: F4 = hold · F2 = pay · / = search.\nWhen the customer comes to collect, hand over from the \"Pickups\" menu.", "记住：F4=挂单 · F2=收款 · /=搜索。\n顾客来取货时，到「待取货」菜单交付。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 6) คืนสินค้า / ยกเลิกบิล
  // ------------------------------------------------------------------
  {
    id: "pos-returns",
    group: "pos",
    title: ["คืนสินค้า / ยกเลิกบิล", "Returns & voids", "退货 / 作废单据"],
    summary: ["หาบิลเดิม → เลือกชิ้นที่คืน → คืนเงิน/เปลี่ยน/เคลม · หรือยกเลิกทั้งบิล", "Find the bill → pick items → refund/exchange/claim · or void the whole bill", "查找原单 → 选择退货商品 → 退款/换货/保修 · 或作废整单"],
    pages: ["/pos/returns", "/pos/orders"],
    start: "/pos/orders",
    minutes: 3,
    perm: "return.create",
    steps: [
      {
        title: ["คืน กับ ยกเลิก ต่างกันอย่างไร", "Return vs void", "退货与作废的区别"],
        body: ["ยกเลิกบิล = บิลนั้นไม่เกิดขึ้นเลย (เช่น ออกบิลผิด) คืนทุกชิ้นพร้อมกัน\nคืน/เปลี่ยนสินค้า = ลูกค้านำบางชิ้นมาคืน เปลี่ยนรุ่น หรือเคลมประกัน\nทั้งสองแบบต้องเริ่มจากบิลเดิมเสมอ", "Void = the bill should never have happened (e.g. keyed wrong); everything comes back.\nReturn/exchange = the customer brings back some items, swaps, or claims warranty.\nBoth always start from the original bill.", "作废=该单据不应存在（如开错），全部退回。\n退/换货=顾客退回部分商品、换型号或保修。\n两者都必须从原单开始。"],
      },
      {
        target: "pos-orders-search",
        title: ["หาบิลเดิม", "Find the bill", "查找原单"],
        body: ["ที่หน้า \"รายการบิล\" ค้นด้วยเลขบิล ชื่อหรือเบอร์ลูกค้า เลือกช่วง วันนี้/7 วัน และสถานะได้", "On the Orders page, search by bill no., customer name or phone; filter today/7 days and status.", "在「单据列表」按单号、客户名或电话搜索，可筛选今天/7天及状态。"],
      },
      {
        target: "pos-order-row",
        action: "click",
        title: ["เปิดบิล", "Open the bill", "打开单据"],
        body: ["กดเลขบิลเพื่อเปิดรายละเอียด: รายการ ไทม์ไลน์ เอกสาร และ Audit", "Tap the bill number to open details: items, timeline, documents and audit.", "点击单号打开详情：商品、时间线、文档与审计。"],
      },
      {
        target: "pos-order-void",
        title: ["ยกเลิกทั้งบิล", "Void the whole bill", "作废整单"],
        body: ["กด \"ยกเลิกบิล\" แล้วกรอกเหตุผล (บังคับ) ระบบกลางคิดยอดคืนเงินจากบิลจริง\nถ้าคุณไม่มีสิทธิ์อนุมัติ จะเป็นคำขอรอหัวหน้าอนุมัติที่หน้า คืน/เปลี่ยนสินค้า", "Tap \"Void\" and give a reason (required). The server computes the refund from the real bill.\nWithout approval rights it becomes a request for a supervisor on the Returns page.", "点「作废」并填写原因（必填），系统按原单计算退款。\n若无审批权限，将生成申请，由主管在退换货页审批。"],
        tip: ["ระบบไม่ได้โอนเงินคืนให้ลูกค้าเอง — คืนเงินตามช่องทางที่ร้านกำหนด", "The system does not refund the customer's money itself — refund via your store's process.", "系统不会自动退款给顾客 — 请按门店流程退款。"],
      },
      {
        target: "pos-order-return",
        title: ["คืนบางชิ้น / เปลี่ยนสินค้า", "Return some items / exchange", "部分退货 / 换货"],
        body: ["กดปุ่ม \"คืน / เปลี่ยนสินค้า\" ระบบพาไปหน้าคืนพร้อมเลขบิลนี้ให้เลย", "Tap \"Returns\" to jump to the return screen with this bill loaded.", "点「退/换货」跳转到退货页并自动带入本单。"],
      },
      {
        path: "/pos/returns",
        target: "pos-return-search",
        title: ["หรือค้นบิลที่หน้าคืนสินค้า", "Or search on the Returns page", "或在退货页搜索"],
        body: ["พิมพ์เลขบิลแล้วกด Enter / \"ค้นหา\" จะเห็นรายการสินค้าในบิล ติ๊กชิ้นที่คืน ใส่จำนวน เลือก SN ที่คืน และสภาพสินค้า", "Type the bill number and press Enter / Search. Tick items to return, set qty, choose the returned SNs and condition.", "输入单号回车/点搜索，勾选退货商品、填数量、选择退回的 SN 和商品状态。"],
        tip: ["เฉพาะสภาพ \"ขายต่อได้\" เท่านั้นที่กลับเข้าสต๊อกขาย — กล่องเปิด/ชำรุด/ตัดทิ้ง แยกไปพักตรวจ", "Only \"sellable\" goes back to sellable stock — opened box/defective/scrap are set aside.", "仅「可再售」回到可售库存 — 开箱/损坏/报废单独存放。"],
      },
      {
        target: "pos-return-form",
        title: ["เลือกวิธีคืนและเหตุผล", "Choose type and reason", "选择方式与原因"],
        body: ["เลือก คืนเงิน / เปลี่ยนสินค้า / เคลมประกัน แล้วเลือกเหตุผล (ชำรุด ผิดรุ่น เปลี่ยนใจ ฯลฯ)\nถ้าเปลี่ยนสินค้า ให้เพิ่มสินค้าใหม่ ระบบคำนวณว่าต้อง \"เก็บเพิ่ม\" หรือ \"ทอนคืน\"", "Pick Refund / Exchange / Claim and a reason (defective, wrong item, changed mind…).\nFor an exchange add the new items; the system shows whether to collect more or refund.", "选择退款/换货/保修及原因（损坏、错货、改主意等）。\n换货时添加新商品，系统计算需「补收」还是「找零」。"],
      },
      {
        target: "pos-return-submit",
        title: ["ยืนยัน", "Confirm", "确认"],
        body: ["กดยืนยัน ถ้าต้องอนุมัติ ระบบจะส่งเป็นคำขอรอหัวหน้า\nบิลที่เข้า JST แล้ว สต๊อกจะกลับหลังทีมคลังกลางทำรับคืนใน JST (ระบบสร้างงานให้อัตโนมัติ)", "Confirm. If approval is needed it's sent as a request.\nFor bills already in JST, stock returns after the central team processes it in JST (a task is created automatically).", "点击确认。需审批时会作为申请提交。\n已进入 JST 的单据，库存待中央仓在 JST 处理后才回库（系统自动建任务）。"],
      },
      {
        target: "pos-return-requests",
        title: ["ติดตามคำขอ", "Track requests", "跟踪申请"],
        body: ["ตารางนี้รวมคำขอคืน/ยกเลิกใน 30 วัน พร้อมสถานะ \"รออนุมัติ\" และสถานะ JST หัวหน้ากด \"อนุมัติ\" / \"ปฏิเสธ\" ได้ที่นี่", "This table lists return/void requests from the last 30 days with approval and JST status. Supervisors approve or reject here.", "此表列出 30 天内的退货/作废申请及审批、JST 状态，主管可在此批准或拒绝。"],
      },
      {
        title: ["คืนสินค้าเสร็จแล้ว", "Return done", "退货完成"],
        body: ["ถ้าเปลี่ยนสินค้าแล้วต้องเก็บเงินเพิ่ม ให้ไปเก็บที่หน้าขายเป็นบิลใหม่\nทุกการคืน/ยกเลิกบันทึกใน audit ตรวจย้อนได้", "If an exchange needs extra payment, charge it as a new bill on the sell screen.\nEvery return/void is logged in the audit trail.", "换货需补款时，在销售页作为新单收取。\n所有退货/作废均记入审计日志。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 7) เปิด-ปิดกะ
  // ------------------------------------------------------------------
  {
    id: "pos-shift",
    group: "pos",
    title: ["เปิด-ปิดกะ และนับเงิน", "Open / close a shift", "开班 / 交班与点钱"],
    summary: ["เปิดกะก่อนขาย เลือกเพื่อนร่วมกะ ดูยอดระหว่างวัน ปิดกะพร้อมนับเงิน", "Open before selling, add teammates, watch totals, close and count", "销售前开班、添加同班、查看业绩、交班点钱"],
    pages: ["/pos/shift"],
    start: "/pos/shift",
    minutes: 2,
    perm: "shift.open",
    steps: [
      {
        title: ["กะ = ช่วงเวลาทำงานของทีม", "A shift = your team's work session", "班次=团队的工作时段"],
        body: ["ต้องเปิดกะก่อนจึงจะขายได้ ทุกบิลระหว่างกะจะผูกกับกะนั้น ตอนปิดกะระบบสรุปยอดและส่วนต่างเงินให้", "You must open a shift to sell. Every bill in the shift is tied to it; closing gives a summary and cash variance.", "必须开班才能销售。班内所有单据都归属该班次，交班时系统汇总业绩与现金差异。"],
      },
      {
        target: "pos-shift-open",
        title: ["เปิดกะ", "Open the shift", "开班"],
        body: ["กรอกเงินสดตั้งต้นในลิ้นชัก (ถ้าร้านใช้) แล้วเลือกพนักงานที่เข้ากะพร้อมกัน ระบบจะเก็บยอดขายแยกรายคนให้อัตโนมัติ", "Enter the opening cash in the drawer (if used) and pick teammates on this shift — sales are tracked per person.", "填写钱箱初始现金（如使用），并选择同班员工，系统自动按人统计业绩。"],
        tip: ["ในโหมดจริงช่องเงินสดตั้งต้นถูกล็อก เพราะหน้าร้านรับชำระแบบไม่ใช้เงินสด", "In live mode the opening-cash field is locked because the store is cashless.", "正式模式下初始现金栏被锁定，因门店为无现金收款。"],
      },
      {
        target: "pos-shift-open-button",
        title: ["กด \"เปิดกะ\"", "Tap \"Open shift\"", "点「开班」"],
        body: ["ระบบออกเลขกะ แล้วพาไปหน้าขายทันที", "A shift number is issued and you're taken to the sell screen.", "系统生成班次号并跳转到销售页。"],
      },
      {
        target: "pos-shift-summary",
        title: ["สรุปกะระหว่างวัน", "Shift summary", "班次汇总"],
        body: ["เมื่อเปิดกะแล้ว หน้านี้แสดงยอดขายรวม จำนวนบิล เงินสด และเงินสดที่ควรมีในลิ้นชัก พร้อมรายการบิลล่าสุดของกะ", "Once open, see total sales, bill count, cash and expected cash in the drawer, plus recent bills.", "开班后显示总销售额、单数、现金及钱箱应有现金，以及本班最近单据。"],
      },
      {
        target: "pos-shift-close",
        action: "click",
        title: ["ปิดกะ", "Close the shift", "交班"],
        body: ["เมื่อหมดกะ กด \"ปิดกะ\" เพื่อเปิดหน้าสรุปและนับเงิน", "At the end, tap \"Close shift\" to open the count screen.", "下班时点「交班」打开汇总与点钱界面。"],
      },
      {
        target: "pos-shift-counted",
        title: ["กรอกเงินสดที่นับได้", "Enter counted cash", "填写实点现金"],
        body: ["นับเงินในลิ้นชักจริงแล้วกรอก ระบบเทียบกับ \"เงินสดที่ควรมี\" (เงินตั้งต้น + เงินสดจากการขาย) และโชว์ส่วนต่างทันที\nสีแดง = ขาด · สีเขียว = ตรง/เกิน แล้วกด \"ปิดกะ\" ยืนยัน", "Count the drawer and enter it. It's compared with expected cash (opening + cash sales) and the variance shows instantly.\nRed = short · green = even/over. Then confirm \"Close shift\".", "清点钱箱后填写，系统与「应有现金」（初始+现金销售）对比并即时显示差异。\n红色=短款 · 绿色=持平/长款，再点「交班」确认。"],
        tip: ["นับจริงทุกครั้ง อย่ากรอกตามตัวเลขที่ควรมี — ส่วนต่างช่วยให้หาจุดผิดพลาดได้เร็ว", "Always count for real — don't copy the expected figure; variances help catch mistakes early.", "务必实际清点，不要照抄应有金额 — 差异有助于及早发现问题。"],
      },
      {
        title: ["ปิดกะเรียบร้อย", "Shift closed", "交班完成"],
        body: ["ระบบบันทึกผลและพากลับหน้าแรก กะถัดไปเปิดใหม่ได้ทันที\nหัวหน้าดูประวัติกะและส่วนต่างย้อนหลังได้ที่หลังบ้าน", "The result is saved and you return to the start screen; the next shift can open right away.\nManagers can review shift history and variances in back office.", "结果已保存并返回首页，下一班可立即开班。\n主管可在后台查看班次历史与差异。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 8) นับสต๊อก
  // ------------------------------------------------------------------
  {
    id: "pos-count",
    group: "pos",
    title: ["นับสต๊อกหน้าร้าน (สแกน SN)", "Stock count at the store (scan SN)", "门店盘点（扫 SN）"],
    summary: ["เปิดรอบนับ → นับจำนวน/สแกน SN → ส่งตรวจ → นับซ้ำ → อนุมัติปรับสต๊อก", "Open a count → count qty / scan SN → submit → recount → approve", "开盘点 → 点数/扫 SN → 提交 → 复盘 → 审批调整"],
    pages: ["/pos/count"],
    start: "/pos/count",
    minutes: 4,
    perm: "inventory.count",
    steps: [
      {
        title: ["ทำไมต้องนับสต๊อก", "Why count stock", "为什么要盘点"],
        body: ["นับของจริงเทียบกับยอดในระบบ เพื่อหาของหาย ของวางผิดที่ หรือ SN ที่ไม่ตรง\nผลต่างจะปรับเข้าสต๊อกหลังผู้มีสิทธิ์อนุมัติเท่านั้น ผู้นับอนุมัติเองไม่ได้", "Compare physical stock with the system to find missing, misplaced or mismatched SNs.\nVariances only post after an authorised approver signs off — counters can't approve their own counts.", "将实物与系统对比，找出丢失、错放或 SN 不符。\n差异须经授权人审批后才调整库存，盘点人不能自行审批。"],
      },
      {
        target: "pos-count-new",
        title: ["เปิดรอบนับ", "Open a count", "开盘点"],
        body: ["กด \"เปิดรอบนับ\" แล้วตั้งค่า:\n· ขอบเขต: ทั้งร้าน / ตามหมวด / ตามแบรนด์ / เลือกสินค้า / นับเปิดระบบ\n· ระหว่างนับ: ล็อกสต๊อก (Freeze) ห้ามขาย/รับ/โอน — แม่นสุด หรือ ขายต่อได้ (Cut-off)\n· Blind count: ผู้นับไม่เห็นยอดในระบบ\n· เกณฑ์นับซ้ำ: ผลต่างเกินกี่ชิ้น/% /บาท ต้องนับใหม่", "Tap \"New count\" and set:\n· Scope: whole branch / category / brand / selected SKUs / opening count\n· During the count: Freeze (block sales/receipts/transfers — most accurate) or Cut-off (keep selling)\n· Blind count: counters can't see system qty\n· Recount threshold by qty / % / value", "点「新建盘点」并设置：\n· 范围：全店/品类/品牌/指定商品/开业盘点\n· 盘点期间：冻结（禁止销售/收货/调拨，最准确）或不冻结\n· 盲盘：盘点人看不到系统数\n· 复盘阈值：按数量/百分比/金额"],
        tip: ["สินค้ามี SN แนะนำ Freeze · ของที่ลูกค้าจ่ายแล้วรอมารับ ระบบตัดสต๊อกไปแล้ว ให้แยกไว้และไม่ต้องนับ", "For serial items use Freeze. Paid items awaiting pickup are already deducted — set them aside and don't count them.", "SN 商品建议冻结。已付款待取货的商品已扣库存，请单独放置不要计入。"],
      },
      {
        target: "pos-count-row",
        action: "click",
        title: ["เข้าไปในรอบนับ", "Open the count", "进入盘点单"],
        body: ["กดแถวรอบนับเพื่อเริ่มนับ ตารางบอกความคืบหน้า ผลต่าง และสถานะของแต่ละรอบ", "Tap a count row to start. The list shows progress, variance and status.", "点击盘点行开始。列表显示进度、差异和状态。"],
      },
      {
        target: "pos-count-qty",
        title: ["กรอกจำนวนที่นับได้", "Enter counted qty", "填写实盘数量"],
        body: ["สินค้าไม่มี SN: กรอกจำนวนที่นับได้จริง ช่องว่าง = ยังไม่นับ (ไม่ใช่ 0) ถ้าไม่มีของจริงๆ ให้กรอก 0\nระบบบันทึกอัตโนมัติระหว่างนับ", "Non-serial items: enter the real count. Blank means not counted (not 0) — if there's none, type 0.\nProgress autosaves.", "无 SN 商品：填写实际数量。空白=未盘（不是0），确实没有请填0。\n系统自动保存。"],
      },
      {
        target: "pos-count-sn",
        title: ["สแกน SN ทีละเครื่อง", "Scan each SN", "逐台扫描 SN"],
        body: ["สินค้ามี SN: กดปุ่มนี้แล้วยิงบาร์โค้ด SN ทุกชิ้นที่เห็นจริง (ไม่ต้องดูว่าระบบมีอะไร) แล้วกดบันทึก ไม่เจอเลยให้บันทึกโดยไม่สแกน\nหลังส่งตรวจ ระบบแยกผลราย SN: ตรง / หาย / ขายแล้วแต่ยังอยู่ / ของที่อื่น / สินค้าอื่น / ไม่รู้จัก", "Serial items: tap this and scan every unit you physically find (ignore what the system says), then save. Found none? Save with 0.\nAfter submitting, each SN is classed: match / missing / sold but present / other location / wrong product / unknown.", "SN 商品：点此按钮，扫描实际看到的每台机器（不看系统数据）后保存；一台都没有则直接保存。\n提交后按 SN 分类：一致/缺失/已售仍在/他处/非本商品/未知。"],
        tip: ["\"ขายแล้วแต่ยังอยู่\" อาจแปลว่าส่งเครื่องผิดชิ้นให้ลูกค้า — ตรวจบิลที่อ้างทันที", "\"Sold but present\" may mean the customer got a different unit — check the referenced bill right away.", "「已售仍在」可能意味着给顾客发错了机器 — 请立即核查相关单据。"],
      },
      {
        target: "pos-count-submit",
        title: ["ส่งตรวจ", "Submit", "提交"],
        body: ["นับครบแล้วกด \"ส่งตรวจ\" ถ้าผลต่างเกินเกณฑ์ รอบจะกลายเป็น \"ต้องนับซ้ำ\" และรายการที่ไฮไลต์ต้องนับใหม่ (บางรอบกำหนดให้คนอื่นนับซ้ำ)", "When done, tap \"Submit\". Lines over the threshold go to \"Recount\" and must be counted again (some counts require a different person).", "盘完点「提交」。超出阈值的行进入「需复盘」须重新盘点（部分盘点要求由他人复盘）。"],
      },
      {
        target: "pos-count-approve",
        title: ["อนุมัติผลนับ", "Approve the count", "审批盘点"],
        body: ["หัวหน้าตรวจนับขาด/นับเกิน และมูลค่า แล้วกด \"อนุมัติ\" ระบบปรับสต๊อกตามผลต่างครั้งเดียว ส่งออก Excel เป็นรายงานได้\nสาขาที่ใช้คลังกลาง OneWarehouse จะได้เป็นรายงานผลต่างไปปรับใน OneWarehouse แทน", "A supervisor reviews short/over quantities and value, then taps \"Approve\" — stock is adjusted once. Export to Excel for the record.\nOneWarehouse branches get a variance report to adjust in OneWarehouse instead.", "主管核对盘亏/盘盈数量与金额后点「批准」，系统一次性调整库存，可导出 Excel。\n使用中央仓的门店则生成差异报告，到 OneWarehouse 调整。"],
      },
      {
        title: ["นับเสร็จแล้ว", "Count complete", "盘点完成"],
        body: ["นับสม่ำเสมอ (เช่น นับหมุนเวียนทุกสัปดาห์) ช่วยให้สต๊อกแม่น และขายได้ไม่สะดุด\nถ้าต้องยกเลิกรอบ ต้องใส่เหตุผล และจะไม่มีการปรับสต๊อก", "Counting regularly (e.g. weekly cycle counts) keeps stock accurate and sales smooth.\nCancelling a count requires a reason and posts nothing.", "定期盘点（如每周循环盘点）可保持库存准确、销售顺畅。\n取消盘点须填写原因，且不会调整库存。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 9) รับโอนเข้าสาขา
  // ------------------------------------------------------------------
  {
    id: "pos-transfer-receive",
    group: "pos",
    title: ["รับสินค้าโอนเข้าสาขา", "Receive a transfer", "接收调拨"],
    summary: ["ดูใบโอนขาเข้า สแกน SN ที่ได้รับจริง แล้วกดรับสินค้า", "Open incoming transfers, scan received SNs, then receive", "查看入库调拨，扫描实收 SN 后确认收货"],
    pages: ["/pos/transfers"],
    start: "/pos/transfers",
    minutes: 3,
    perm: "transfer.receive",
    steps: [
      {
        title: ["ของมาส่งที่ร้านแล้ว", "Goods have arrived", "货物已到店"],
        body: ["เมื่อสาขาอื่นหรือคลังส่งของมา ต้องกดรับในระบบ สต๊อกของสาขาจึงเพิ่ม และระบบรู้ว่า SN ไหนมาถึงจริง", "When another branch or warehouse ships to you, receive it in the system so your stock increases and the system knows which SNs really arrived.", "其他门店或仓库发货后，需在系统中收货，门店库存才会增加，并确认哪些 SN 实际到货。"],
      },
      {
        target: "pos-transfer-stats",
        title: ["ภาพรวมใบโอน", "Transfer overview", "调拨概览"],
        body: ["ดูจำนวนใบที่ \"รอรับเข้า\" \"รอส่งออก\" \"ระหว่างทาง\" และ \"มีปัญหา\" ได้ในแวบเดียว", "See how many are to receive, to ship, in transit, and with issues at a glance.", "一眼查看待收货、待发货、运输中和异常的数量。"],
      },
      {
        target: "pos-transfer-buckets",
        title: ["กรองตามสถานะ", "Filter by status", "按状态筛选"],
        body: ["เลือก กำลังดำเนินการ / มีปัญหา / เสร็จแล้ว / ทั้งหมด และเลือกขาเข้า-ขาออกที่มุมขวาบน", "Choose Active / Issues / Done / All, and incoming/outgoing at the top right.", "选择进行中/异常/完成/全部，右上角可选入库/出库。"],
      },
      {
        target: "pos-transfer-row",
        action: "click",
        title: ["เปิดใบโอน", "Open a transfer", "打开调拨单"],
        body: ["กดใบโอนที่มีป้าย \"เข้า\" เพื่อดูรายการสินค้า ไทม์ไลน์ และสถานะการซิงก์", "Tap a transfer marked \"In\" to see items, timeline and sync status.", "点击标为「入」的调拨单，查看商品、时间线和同步状态。"],
      },
      {
        target: "pos-transfer-scan",
        title: ["สแกนรับทีละ SN", "Scan in each SN", "逐个扫入 SN"],
        body: ["กด \"สแกนรับ\" แล้วยิง SN ที่ได้รับจริง ระบบเทียบกับที่ส่งมา: ครบ / ขาด / ไม่ตรง (ไม่ได้อยู่ในใบ) / ซ้ำ\nสินค้าไม่มี SN ให้กรอกจำนวนที่รับจริง", "Tap \"Scan in\" and scan the SNs you actually received. They're checked against what was shipped: complete / missing / not shipped / duplicate.\nFor non-serial items enter the received qty.", "点「扫入」扫描实收 SN，系统与发货比对：齐全/缺/不符（不在单内）/重复。\n无 SN 商品填写实收数量。"],
        tip: ["สแกนตามของจริงเสมอ อย่าสแกนตามใบ — ของขาด/เกินจะถูกเปิดเป็นเคสให้ติดตาม", "Scan what's really in the box, not what the paper says — shortages/extras become cases to follow up.", "按实物扫描，不要照单扫 — 缺货/多货会生成跟进案例。"],
      },
      {
        target: "pos-transfer-receive",
        title: ["กด \"รับสินค้า\"", "Tap \"Receive\"", "点「收货」"],
        body: ["ตรวจครบแล้วกดรับ สต๊อกของที่ได้รับจะเข้าสาขาทันที ส่วนที่ไม่ตรงจะถูกบันทึกเป็นผลต่างให้ทีมติดตาม", "Once checked, tap Receive. Received stock enters your branch immediately; mismatches are recorded as discrepancies to follow up.", "核对后点「收货」，实收库存立即入店；不符部分记为差异供跟进。"],
      },
      {
        title: ["รับของเรียบร้อย", "Received", "收货完成"],
        body: ["ดูไทม์ไลน์ของใบโอนได้ทุกเมื่อ ถ้าจะขอของจากสาขาอื่น ใช้ฟอร์มขอโอนที่หลังบ้าน (คู่มือหมวด \"โอนย้ายสินค้า\")", "You can view the transfer timeline anytime. To request stock from another branch, use the transfer request in back office (see \"Transfers\" guides).", "可随时查看调拨时间线。如需向其他门店要货，请在后台使用调拨申请（见「调拨」指南）。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 10) รับสินค้าเข้า (จากผู้จัดจำหน่าย)
  // ------------------------------------------------------------------
  {
    id: "pos-goods-receipt",
    group: "pos",
    title: ["รับสินค้าเข้าสต๊อก (จากผู้ขาย)", "Goods receipt (from supplier)", "供应商入库"],
    summary: ["บันทึกของที่รับจากผู้จัดจำหน่าย: ผู้ขาย เลข PO สินค้า จำนวน", "Record goods from a supplier: supplier, PO, items, qty", "记录供应商来货：供应商、采购单号、商品、数量"],
    pages: ["/pos/receive"],
    start: "/pos/receive",
    minutes: 2,
    perm: "inventory.adjust",
    steps: [
      {
        title: ["รับของเข้าร้านโดยตรง", "Receive directly into the store", "直接入库"],
        body: ["ใช้เมื่อผู้จัดจำหน่ายส่งของถึงสาขาโดยตรง (ไม่ใช่โอนจากสาขา/คลัง) สต๊อกจะเพิ่มและบันทึกลงสมุดสต๊อก", "Use when a supplier delivers straight to the branch (not a branch/warehouse transfer). Stock increases and is logged in the ledger.", "用于供应商直接送货到门店（非门店/仓库调拨），库存增加并记入库存台账。"],
        tip: ["สาขาที่ผูกคลังกลาง OneWarehouse รับเข้าในหน้านี้ไม่ได้ ต้องรับผ่านคลังกลาง", "Branches linked to OneWarehouse can't receive here — receive via the central warehouse.", "绑定中央仓的门店不能在此入库，须经中央仓。"],
      },
      {
        target: "pos-receive-header",
        title: ["ข้อมูลใบรับ", "Receipt details", "入库信息"],
        body: ["กรอกชื่อผู้จัดจำหน่าย เลข PO/อ้างอิง และหมายเหตุ ช่วยให้ตรวจย้อนกับใบส่งของได้", "Enter supplier, PO/reference and a note so you can trace it back to the delivery note.", "填写供应商、采购单号/参考号和备注，便于与送货单核对。"],
      },
      {
        target: "pos-receive-pick",
        title: ["เพิ่มสินค้า", "Add items", "添加商品"],
        body: ["ค้นชื่อ/SKU เลือกสินค้าจากรายการ แล้วกด + จากนั้นแก้จำนวนที่รับในตาราง (เห็นยอดคงเหลือเดิมเทียบด้วย)", "Search name/SKU, pick the product and tap +, then set the received qty in the table (current on-hand shown alongside).", "搜索名称/SKU，选择商品后点 +，再在表格中修改入库数量（旁边显示现有库存）。"],
      },
      {
        target: "pos-receive-submit",
        title: ["กด \"รับเข้าสต๊อก\"", "Tap \"Receive\"", "点「入库」"],
        body: ["ตรวจจำนวนให้ตรงกับของจริงแล้วกด ระบบออกเลขใบรับ และเพิ่มสต๊อกทันที", "Check quantities against the actual goods, then tap. A receipt number is issued and stock increases.", "核对数量与实物一致后点击，系统生成入库单号并增加库存。"],
      },
      {
        target: "pos-receive-recent",
        title: ["ประวัติรับเข้าล่าสุด", "Recent receipts", "最近入库"],
        body: ["ดูใบรับล่าสุด พร้อมผู้ขาย เวลา และจำนวนชิ้นที่รับ", "See recent receipts with supplier, time and units.", "查看最近入库单、供应商、时间与件数。"],
      },
      {
        title: ["รับเข้าเรียบร้อย", "Done", "完成"],
        body: ["สินค้าพร้อมขายที่หน้าขายทันที ถ้ารับผิด ให้แจ้งหัวหน้าทำรายการปรับสต๊อก", "Items are sellable right away. If you received wrongly, ask a supervisor to make a stock adjustment.", "商品立即可售。若入库有误，请主管进行库存调整。"],
      },
    ],
  },
];
