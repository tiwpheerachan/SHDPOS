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
    summary: ["ทุกขั้นของการเปิดบิล: ตรวจสาขา/กะ → หาสินค้า → SN → จำนวน → คนขาย → ลูกค้า → ส่วนลด/โปร/ของแถม → ชำระเงิน → ใบเสร็จ", "Every step of a bill: branch/shift → find items → SN → qty → salesperson → customer → discounts/promos/gifts → pay → receipt", "开单全流程：门店/班次 → 找商品 → SN → 数量 → 销售员 → 客户 → 折扣/促销/赠品 → 收款 → 小票"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 6,
    perm: "pos.sell",
    steps: [
      {
        title: ["ขายสินค้า 1 บิล ตั้งแต่ต้นจนจบ", "One sale, start to finish", "完整完成一笔销售"],
        body: ["ลำดับที่ถูกต้องของการเปิดบิล:\n1) ตรวจสาขา + เปิดกะ\n2) สแกน/ค้นสินค้าลงตะกร้า\n3) สแกน SN ให้ครบ และปรับจำนวน\n4) เลือกพนักงานขาย + ลูกค้า\n5) ใส่ส่วนลด/โปร ตรวจของแถม\n6) ตรวจยอด แจ้งลูกค้า → กดชำระเงิน\n7) รับเงิน ตรวจเงินเข้า → ยืนยัน → ใบเสร็จ\nคู่มือนี้ไม่ได้ให้คุณกดขายจริง — ลองกดดูได้ทุกปุ่มจนถึงก่อน \"ยืนยัน\" ในหน้ารับชำระ", "The right order for a bill:\n1) Check branch + open shift\n2) Scan/search items into the cart\n3) Scan all SNs and set quantities\n4) Pick salesperson + customer\n5) Apply discounts/promos, check gifts\n6) Check the total with the customer → Pay\n7) Take payment, verify funds → Confirm → receipt\nThis guide never completes a real sale — feel free to try every button up to \"Confirm\" in the payment window.", "正确的开单顺序：\n1) 确认门店并开班\n2) 扫码/搜索商品加入购物车\n3) 扫完所有 SN 并调整数量\n4) 选择销售员和客户\n5) 使用折扣/促销，检查赠品\n6) 与顾客核对金额 → 点收款\n7) 收款并核实到账 → 确认 → 小票\n本指南不会真的完成销售 — 在收款窗口点“确认”之前的按钮都可以试。"],
        tip: ["ปุ่มลัดที่ใช้บ่อย: / = ไปช่องค้นหา · F2 = ชำระเงิน · F4 = พักบิล", "Shortcuts: / = search box · F2 = pay · F4 = hold bill", "常用快捷键：/ = 搜索框 · F2 = 收款 · F4 = 挂单"],
      },
      {
        target: "pos-branch",
        title: ["1) ตรวจสาขาก่อนเสมอ", "1) Always check the branch", "1) 先确认门店"],
        body: ["ชื่อสาขาตรงนี้ = สาขาที่บิลจะถูกบันทึก ราคา สต๊อก โปร และของแถมที่เห็นจะเปลี่ยนตามสาขานี้\n· ยังไม่เลือกสาขา → หน้าขายจะให้เลือกสาขาก่อน\n· ยังไม่เปิดกะ → หน้าขายจะขึ้นปุ่ม \"เปิดกะ\" พาไปหน้ากะ", "This branch name is where the bill is recorded; prices, stock, promos and gifts follow it.\n· No branch yet → the page asks you to pick one first\n· No open shift → the page shows an \"Open shift\" button", "此处门店就是单据记账的门店，价格、库存、促销和赠品都随之变化。\n· 未选门店 → 页面会先要求选择门店\n· 未开班 → 页面显示“开班”按钮"],
        tip: ["คนที่ดูแลหลายสาขา: ขายผิดสาขา = ยอด สต๊อก และค่าคอมผิดที่ทั้งหมด ต้องยกเลิกบิลแล้วขายใหม่", "If you cover several branches: selling under the wrong one puts sales, stock and commission in the wrong place — the bill must be voided and redone.", "负责多家门店时：选错门店会导致业绩、库存和提成全部记错，只能作废重开。"],
      },
      {
        target: "pos-search",
        action: "input",
        expect: { minLength: 2, example: ["pro", "pro", "pro"] },
        title: ["2) ฝึกค้นหาสินค้า", "2) Practice searching", "2) 练习搜索商品"],
        body: ["ลองพิมพ์ชื่อสินค้า/รุ่นบางส่วนในช่องนี้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้ · ยังไม่ต้องกด Enter) — การ์ดสินค้าด้านล่างจะกรองตามทันที ค้นได้ทั้งชื่อไทย/อังกฤษ/จีน SKU และบาร์โค้ด\nเมื่อกด Enter:\n· ตรงบาร์โค้ด/SKU พอดี หรือเหลือผลเดียว → ลงตะกร้าทันที\n· ไม่เจอเลย และยาว 4 ตัวขึ้นไป → ระบบลองค้นเป็นเลข SN ให้", "Type part of a product name here (optional — press Next and we'll fill in a sample; no Enter yet) — the cards below filter instantly. Search works on Thai/English/Chinese names, SKU and barcode.\nOn Enter:\n· Exact barcode/SKU, or only one result → added to cart\n· Nothing found and 4+ characters → the system tries it as an SN", "在此输入商品名称的一部分（非必填 — 点下一步自动填入示例；先不按回车），下方商品卡会即时筛选。可搜中/英/泰名称、SKU 和条码。\n按回车时：\n· 条码/SKU 完全匹配或只剩一个结果 → 直接加入购物车\n· 无结果且 4 个字符以上 → 系统按 SN 查找"],
        tip: ["อะไหล่ (spare) จะไม่โชว์ในหน้าปกติ ต้องพิมพ์ค้นหาหรือสแกนถึงจะเห็น · ใส่ตะกร้าแล้วไม่ใช่การขาย — ลบได้ด้วยถังขยะที่บรรทัด", "Spare parts are hidden until you search or scan. Adding to the cart is not a sale — remove a line with its trash icon.", "配件默认不显示，需搜索或扫码才会出现。加入购物车不等于成交，可用行上的垃圾桶删除。"],
      },
      {
        title: ["ยิง SN ของเครื่องในช่องค้นหาได้เลย", "You can scan a unit's SN in the search box", "可直接在搜索框扫 SN"],
        body: ["ยิงบาร์โค้ด SN/IMEI ที่ตัวเครื่อง ระบบรู้เองว่าเป็นสินค้าอะไร แบรนด์ไหน แล้วใส่ตะกร้าพร้อม SN ในบรรทัด\nระบบจะไม่ให้ขาย และขึ้นแจ้งเตือนสีแดง ถ้า SN นั้น:\n· ขายออกไปแล้ว\n· เป็นแบรนด์ที่สาขานี้ไม่ได้ขาย\n· ไม่ได้อยู่ที่สาขานี้ (บอกว่าอยู่ที่ไหน)\n· ถูกจองอยู่ / รับคืนรอตรวจ / โอนออกแล้ว / ชำรุด-พักตรวจ / ตัดจำหน่าย / สูญหาย", "Scan the SN/IMEI barcode on the unit — the system finds the product and brand and adds it with the SN filled in.\nIt refuses (red alert) when the SN is:\n· already sold\n· a brand this branch doesn't sell\n· not at this branch (it shows where it is)\n· reserved / returned pending check / transferred out / defective-quarantined / written off / missing", "扫描机身 SN/IMEI 条码，系统自动识别商品和品牌，并带 SN 加入购物车。\n以下情况会红色提示并拒绝销售：\n· 已售出\n· 本店不销售该品牌\n· 不在本店（会显示所在位置）\n· 已预留 / 退回待检 / 已调出 / 损坏暂扣 / 已报废 / 丢失"],
        tip: ["ขึ้น \"สินค้านี้ยังไม่อยู่ในเครื่อง\" = แคตตาล็อกในเครื่องยังไม่อัปเดต ให้ซิงก์แล้วลองใหม่ · อย่าเลี่ยงไปขายเครื่องอื่นแทนโดยไม่แก้ SN", "\"Product not on this device yet\" = the local catalog is outdated; sync and retry. Never sell a different unit without fixing the SN.", "提示“商品尚未同步到本机”= 本机目录未更新，请同步后重试。不要拿别的机器替代而不改 SN。"],
      },
      {
        target: "pos-categories",
        title: ["กรองตามหมวด / แบรนด์", "Filter by category / brand", "按分类/品牌筛选"],
        body: ["กดหมวดเพื่อดูเฉพาะกลุ่มสินค้า เหมาะตอนลูกค้ายังไม่รู้รุ่น — แสดงเฉพาะหมวดที่มีสินค้า ตัวเลขคือจำนวนสินค้า กดหมวดแล้วมีหมวดย่อยให้เลือกต่อ สินค้าที่ต้นทางยังไม่ได้จัดหมวดอยู่ใน \"ยังไม่จัดหมวด\"\nสาขาที่ขายหลายแบรนด์จะมีปุ่มแบรนด์อยู่หน้าหมวด และชื่อแบรนด์บนการ์ดสินค้า\nด้านขวา: \"มีของ\" = ซ่อนสินค้าที่หมด · ปุ่มสลับมุมมองการ์ด/รายการ (ระบบจำให้)\nสินค้าที่มีของและขายบ่อยที่สาขานี้จะอยู่บนสุดเสมอ", "Tap a category to narrow the list — handy when the customer isn't sure of the model.\nOnly categories with products are shown; the number is how many. Pick one to see its subcategories; items the source hasn't categorised sit under \"Uncategorized\".\nMulti-brand branches also get brand buttons before the categories, and the brand name on each card.\nOn the right: \"In stock\" hides sold-out items · switch between cards and list (remembered).\nItems in stock that sell often here always come first.", "点分类只看该组商品，适合顾客还不确定型号时。\n只显示有商品的分类，数字为商品数。选中后可再选子分类；源头尚未分类的商品在“未分类”中。\n多品牌门店在分类前有品牌按钮，商品卡上也显示品牌。\n右侧：“有货”隐藏缺货商品 · 可切换卡片/列表视图（自动记住）。\n本店有货且热销的商品始终排在最前。"],
        tip: ["หาไม่เจอทั้งที่มีของ? ดูว่าค้างหมวด/แบรนด์ไว้หรือยัง — ตัวกรองหมวด แบรนด์ และคำค้นทำงานพร้อมกัน กด \"ทั้งหมด\" เพื่อล้างหมวด", "Can't find an item you know exists? Check whether a category/brand is still selected — category, brand and search filter together. Tap \"All\" to clear the category.", "明明有货却找不到？看看是否还选着某个分类/品牌 — 分类、品牌和搜索会同时生效，点“全部”清除分类。"],
      },
      {
        target: "pos-products",
        action: "click",
        title: ["อ่านป้ายบนการ์ดก่อนแตะ", "Read the card badges first", "点之前先看商品卡标签"],
        body: ["แตะการ์ดเพื่อใส่ตะกร้า ป้ายที่ต้องรู้:\n· ราคาแดง + ราคาขีดฆ่า = ราคาช่วงเวลา (โปรราคา)\n· \"โปร\" = สินค้าอยู่ในแคมเปญของแถม/โปร\n· \"หมด\" สีแดง / ตัวเลขสีส้ม = หมด / ใกล้หมด · \"เหลือ N\" = จำนวนขายได้\n· \"ระงับขาย\" = สาขานี้ห้ามขาย แตะแล้วไม่ลงตะกร้า\n· ตัวโชว์ / ชำรุด / อะไหล่ / ตัวอย่าง / รอตรวจสภาพ = ไม่ใช่ของใหม่ ต้องแจ้งลูกค้าก่อนรับเงิน (มี * = อ่านจากรหัสสินค้า ยังไม่ยืนยัน)\nลองแตะการ์ดสักใบ (หรือกด \"ทำให้ดู\" ในโหมดพาทำ) — สินค้าลงตะกร้าเพื่อใช้ฝึกขั้นถัดไป ใส่ตะกร้ายังไม่ใช่การขาย", "Tap a card to add it. Badges to know:\n· Red price + struck-through price = time-limited price\n· \"Promo\" = item is in a gift/promo campaign\n· Red \"Out\" / orange number = out / low stock · \"Left N\" = sellable qty\n· \"Blocked\" = not sellable here; tapping won't add it\n· Display / Damaged / Spare / Sample / Unverified = not new; tell the customer before payment (* = read from SKU code, unconfirmed)\nTry tapping a card (or \"Show me\" in Practice mode) — the item goes into the cart so you can practise the next steps. A cart is not a sale yet.", "点卡片加入购物车。需认识的标签：\n· 红色价格 + 划线价 = 时段价格\n· “促销” = 参加赠品/促销活动\n· 红色“缺货”/橙色数字 = 缺货/库存少 · “剩 N” = 可售数量\n· “停售” = 本店禁止销售，点了也不会加入\n· 展示机/残次/配件/样品/待核查 = 非全新，收款前须告知顾客（带 * = 由编码判断，未确认）\n试着点一张卡片（练习模式可点“演示”）— 商品进入购物车，供后续步骤练习。加入购物车还不算成交。"],
        tip: ["การ์ด \"หมด\" ยังแตะได้ (ระบบแค่เตือน) แต่ตอนกดชำระ ระบบกลางจะจองสต๊อกจริง ถ้าไม่พอจะขึ้น \"สต๊อกที่ขายได้ไม่พอ\" และรับเงินไม่ได้", "An \"Out\" card can still be tapped (just a warning), but at Pay the central system reserves real stock; if short you'll see \"Not enough sellable stock\" and can't take payment.", "“缺货”卡仍可点击（仅提醒），但点收款时中央系统会实际预留库存，不足会提示“可售库存不足”，无法收款。"],
      },
      {
        target: "pos-line-qty",
        title: ["3) ปรับจำนวน", "3) Set the quantity", "3) 调整数量"],
        body: ["ใช้ − / + ที่บรรทัดสินค้า (ยิงสินค้าเดิมซ้ำก็เพิ่มจำนวนได้) ถังขยะ = ลบบรรทัด\nสินค้ามี SN: ถ้าสแกน SN ครบแล้วจะลดจำนวนไม่ได้จนกว่าจะลบ SN ของชิ้นที่เอาออกก่อน — ระบบจะเปิดหน้าต่าง SN ให้", "Use − / + on the line (scanning the same item again also adds). Trash = remove the line.\nSN items: once SNs are filled you can't reduce qty until you delete the SN of the unit you remove — the SN window opens for you.", "用行上的 − / + 调整（重复扫同一商品也会加数量），垃圾桶 = 删除该行。\n有 SN 的商品：SN 已扫满时，需先删除要移除那件的 SN 才能减数量，系统会打开 SN 窗口。"],
        tip: ["ลูกค้าซื้อรุ่นเดียวกันหลายชิ้น กด + หรือยิงบาร์โค้ดซ้ำได้ — แต่สินค้ามี SN ต้องสแกน SN เพิ่มตามจำนวนใหม่ทุกครั้ง ปุ่ม SN จะกลับเป็นสีส้มเตือน", "Several of the same model? Tap + or scan the barcode again — but for SN items you must scan an SN for each new unit; the SN button turns orange as a reminder.", "同型号买多件可点 + 或重复扫码 — 但有 SN 的商品每加一件都要再扫 SN，SN 按钮会变回橙色提醒。"],
      },
      {
        target: "pos-line-serial",
        title: ["สแกน SN ให้ครบทุกชิ้น", "Scan an SN for every unit", "每件都要扫 SN"],
        body: ["ปุ่มบาร์โค้ดแสดง \"สแกนแล้ว/จำนวน\" เช่น 1/2 — สีส้ม = ยังไม่ครบ · สีเขียว = ครบ\nกดปุ่มแล้วยิง SN ต่อกันได้เลย กด \"บันทึก\" ในหน้าต่าง SN\nSN ที่กำลังโอนอยู่หรือขายไปแล้ว ระบบจะไม่รับ\nไม่ครบ = กดชำระแล้วระบบจะเด้งหน้าต่าง SN ให้สแกนก่อน", "The barcode button shows \"scanned/qty\", e.g. 1/2 — orange = incomplete, green = complete.\nTap it and scan SNs one after another, then Save in the SN window.\nSNs in transit or already sold are rejected.\nIncomplete = pressing Pay pops up the SN window first.", "条码按钮显示“已扫/数量”，如 1/2 — 橙色 = 未扫满，绿色 = 已扫满。\n点击后可连续扫描，在 SN 窗口点“保存”。\n在途或已售的 SN 会被拒绝。\n未扫满时点收款，会先弹出 SN 窗口。"],
        tip: ["สแกนจากเครื่องที่ยื่นให้ลูกค้าจริงเท่านั้น — SN ผิดชิ้นทำให้ประกันและการคืนสินค้ามีปัญหาภายหลัง", "Scan only the unit you actually hand over — a wrong SN breaks warranty and returns later.", "只扫实际交给顾客的那台 — SN 错误会影响日后保修和退货。"],
      },
      {
        target: "pos-salesperson",
        title: ["4) เลือกพนักงานขาย", "4) Pick the salesperson", "4) 选择销售员"],
        body: ["เลือกคนที่ปิดการขายบิลนี้ — ใช้คิดยอดขายและค่าคอมรายคน รายชื่อมาจากพนักงานของสาขานี้\nถ้าไม่เลือก ระบบใส่ชื่อคนที่ล็อกอินอยู่ให้", "Choose who closed this sale — it drives per-person sales and commission. The list is this branch's staff.\nIf left empty, the logged-in person is used.", "选择促成本单的人 — 用于个人业绩和提成，名单来自本店员工。\n不选则默认当前登录者。"],
        tip: ["ช่วยเพื่อนขายแล้วลืมเปลี่ยนชื่อ = ค่าคอมไปผิดคน ตรวจก่อนกดชำระทุกครั้ง", "Forgetting to switch the name when helping a colleague sends the commission to the wrong person — check before paying.", "帮同事收银忘了改名字，提成就会记错人 — 收款前务必检查。"],
      },
      {
        target: "pos-customer",
        title: ["ผูกลูกค้ากับบิล", "Link a customer", "绑定客户"],
        body: ["กด \"เลือก / สร้างลูกค้า\" แล้วค้นด้วยเบอร์โทร ไม่เจอก็สร้างใหม่ได้ทันที\nบิลที่มีลูกค้า = ได้แต้ม ใช้แต้ม/สิทธิ์สมาชิก และคูปองที่ต้องเป็นสมาชิกได้ (รายละเอียดในคู่มือ \"เลือกลูกค้าและสะสม/ใช้แต้ม\")", "Tap \"Select / create customer\" and search by phone; create one on the spot if not found.\nA linked customer earns points, can redeem points/member perks and member-only coupons (see \"Customer & points\").", "点“选择/创建客户”，按电话搜索，找不到可当场新建。\n绑定客户后可得积分、用积分/会员权益及会员专属优惠券（详见“选择客户与积分”）。"],
        tip: ["ผูกลูกค้าก่อนใส่คูปอง/โปร — สิทธิ์บางแคมเปญและของแถมขึ้นกับลูกค้า ถ้าผูกทีหลังให้ตรวจโปรและของแถมอีกครั้ง", "Link the customer before adding coupons/promos — some campaign and gift rights depend on the customer; if you link later, re-check promos and gifts.", "先绑定客户再用优惠券/促销 — 部分活动和赠品资格取决于客户，后绑定的话要重新检查优惠与赠品。"],
      },
      {
        target: "pos-line-discount",
        title: ["5) ส่วนลดรายการ", "5) Item discount", "5) 单品折扣"],
        body: ["ปุ่ม % ที่บรรทัด: จุดสีม่วง = มีส่วนลดที่หลังบ้านตั้งไว้ให้สินค้านี้ กดแล้วเลือก \"ใช้\" ได้เลย\nหรือแท็บ \"กำหนดเอง\" กรอก % หรือบาท — เกินเพดานสิทธิ์ของคุณ ปุ่มจะเปลี่ยนเป็น \"ขออนุมัติ\" ให้หัวหน้ากรอก PIN\nรายละเอียดในคู่มือ \"ให้ส่วนลดในบิล\"", "The % button on a line: a purple dot = a preset discount exists for this item; tap and Apply.\nOr use \"Custom\" for % or amount — above your limit, the button becomes an approval request for a supervisor PIN.\nDetails in \"Discounts\".", "行上的 % 按钮：紫点 = 后台为该商品设了预设折扣，点开直接“使用”。\n或在“自定义”输入 % 或金额 — 超出权限时按钮变为申请审批，需主管输入 PIN。\n详见“账单折扣”。"],
        tip: ["ก่อนกรอกส่วนลดเอง ดูจุดสีม่วงก่อน — ถ้ามีส่วนลดที่ตั้งไว้ ใช้อันนั้น เพราะผ่านการอนุมัติแล้วและรายงานแยกแคมเปญได้", "Before typing your own discount, look for the purple dot — a preset discount is already approved and reported per campaign.", "自己输入折扣前先看有没有紫点 — 预设折扣已审批，报表也能按活动区分。"],
      },
      {
        target: "pos-promo",
        title: ["โปร คูปอง และของแถม", "Promos, coupons and gifts", "促销、优惠券与赠品"],
        body: ["· การ์ด \"แนะนำ\" = โปรทั้งบิลที่คุ้มที่สุดตอนนี้ กด \"ใช้เลย\"\n· \"ซื้อเพิ่มอีก … ได้โปร\" = ใช้ชวนลูกค้าซื้อเพิ่ม\n· \"เลือกโปร\" = ดูทุกโปรที่ใช้กับบิลนี้ได้ หรือพิมพ์รหัสคูปองแล้วกด \"ใช้\" (คูปองทั้งบิลใช้ได้ 1 ใบต่อบิล)\n· ของแถมจากแคมเปญเข้าตะกร้าเอง รวมอยู่ในกล่อง \"ของแถมจากแคมเปญ\" (กด − เพื่อลด/เอาออกเมื่อของหมดหรือลูกค้าไม่รับ กด + หรือ \"ใส่กลับ\" เพื่อเพิ่มคืน) บางแคมเปญมีช่อง \"เปลี่ยนของแถม\"", "· \"Suggested\" card = the best whole-bill promo right now; tap Apply\n· \"Add … more for …\" = an upsell hint\n· \"Promotions\" lists every promo usable on this bill, or type a coupon code and Apply (one whole-bill coupon per bill)\n· Campaign gifts are added automatically in the \"campaign gifts\" box (tap − to reduce/remove when out of stock or declined, + or \"Add back\" to restore); some offer \"Change gift\"", "· “推荐”卡 = 当前最划算的整单优惠，点“使用”\n· “再买…可享…” = 用于引导加购\n· “选择优惠”列出本单可用的所有活动，或输入优惠券码点“使用”（整单券每单一张）\n· 活动赠品自动加入并归入“活动赠品”框（缺货或顾客不要时点 − 减少/移除，点 + 或“放回”恢复），部分活动可“更换赠品”"],
        tip: ["บางคูปองต้องเลือกลูกค้าสมาชิกก่อน (ขึ้น \"กรุณาเลือกลูกค้าสมาชิกก่อนใช้สิทธิ์\") · ของแถมที่มี SN ต้องสแกน SN ให้ครบเหมือนสินค้าขาย", "Some coupons need a member customer first (\"Please select a member customer\"). Gifts with SNs must be fully scanned too.", "部分优惠券需先选会员客户（提示“请先选择会员客户”）。有 SN 的赠品同样要扫满。"],
      },
      {
        target: "pos-totals",
        title: ["6) ตรวจยอดกับลูกค้า", "6) Confirm the total with the customer", "6) 与顾客核对金额"],
        body: ["อ่านจากบนลงล่าง: ยอดรวม → ส่วนลดรายการ → โปรรายสินค้า → ส่วนลดท้ายบิล → คูปอง → แต้มที่จะได้/ที่ใช้ → VAT\nตัวเลขใหญ่ = ยอดสุทธิที่ต้องเก็บ บอกลูกค้าก่อนกดชำระทุกครั้ง", "Read top to bottom: subtotal → item discounts → item promos → bill discount → coupon → points earned/used → VAT.\nThe big number is what to collect — tell the customer before pressing Pay.", "从上到下：小计 → 单品折扣 → 商品优惠 → 整单折扣 → 优惠券 → 将获/使用积分 → 增值税。\n大号数字为应收金额，点收款前务必告知顾客。"],
        tip: ["ทุกตัวเลขสีแดง = สิ่งที่ลดไป ถ้ามีแถวที่ไม่ได้ตั้งใจ (เช่น ส่วนลดค้างจากการฝึก) ให้แก้ก่อนกดชำระ · ชี้ค้างที่ \"จะได้แต้มสะสม\" เพื่อดูที่มาของแต้ม", "Every red number is a reduction — if a row looks unintended (e.g. a leftover practice discount), fix it before Pay. Hover \"Points to earn\" to see where points come from.", "所有红色数字都是减免 — 如有意外的行（如练习时留下的折扣），收款前先改掉。悬停“将获积分”可看积分来源。"],
      },
      {
        target: "pos-later-options",
        title: ["รับของทีหลัง / ขายก่อน", "Pick up later / sell now", "稍后取货 / 先售"],
        body: ["ตัดสินใจก่อนกดชำระ:\n· \"รับของเลย\" = ขายปกติ (ตั้งไว้ให้แล้ว)\n· \"มารับทีหลัง\" (ใส่วันนัดได้) = จ่ายเต็มวันนี้ ของไปอยู่เมนู \"รอรับของ\"\n· \"ขายก่อน\" = ยังเติม SN/ข้อมูลไม่ครบ ปิดบิลทีหลัง (ใช้กับโปรรายสินค้าและงานติดฟิล์มไม่ได้)\nเลือกได้อย่างเดียวต่อบิล", "Decide before Pay:\n· \"Take now\" = a normal sale (already selected)\n· \"Pick up later\" (optional date) = paid in full today, items go to Pickups\n· \"Sell now\" = close the bill later when SN/details are ready (not for item promos or film jobs)\nPick one per bill.", "收款前决定：\n· “立即取货” = 普通销售（默认已选）\n· “稍后取货”（可填日期）= 今天全额付款，商品进入“待取货”\n· “先售” = 资料齐全后再结单（不适用于商品优惠和贴膜工单）\n每单只能选一种。"],
        tip: ["ลืมติ๊กรอรับ แล้วชำระไปแล้ว? ตั้งเป็นรอรับจากเลขบิลได้ที่เมนู \"รอรับของ\" · ติ๊กไว้แล้วไม่ใช้ ให้เอาออกก่อนกดชำระ", "Forgot to tick pick-up-later and already paid? Set it from the bill number in Pickups. Untick it before Pay if you don't need it.", "忘了勾选稍后取货且已付款？可在“待取货”按单号补设。不需要时收款前请取消勾选。"],
      },
      {
        target: "pos-pay-button",
        title: ["7) กดชำระเงิน (F2) — ระบบตรวจอะไรบ้าง", "7) Pay (F2) — what gets checked", "7) 收款（F2）— 系统检查什么"],
        body: ["แถบสีเหนือปุ่มบอกสิ่งที่ยังขาดล่วงหน้า เช่น \"ใส่ SN อีก 1 ตัว\" กดที่แถบเพื่อไปแก้ได้ทันที\nก่อนเปิดหน้ารับชำระ ระบบตรวจ:\n· สินค้ายังไม่ตั้งราคา (0 บาท) → ไม่ให้ขาย\n· มีส่วนลดที่ตั้งไว้แต่ยังไม่ใช้ → ถามยืนยัน\n· SN ไม่ครบ → เปิดหน้าต่าง SN\n· สต๊อก/SN ในคลังกลาง (JST) ไม่พอหรือไม่ตรง → หยุดให้แก้\nผ่านแล้วระบบ \"จองสต๊อก\" ให้บิลนี้ แล้วเปิดหน้ารับชำระ — วิธีรับเงินอยู่ในคู่มือ \"รับชำระหลายช่องทาง\"", "Coloured bars above the button show what is still missing, e.g. \"1 SN to add\" — tap one to fix it.\nBefore the payment window opens, it checks:\n· unpriced items (0) → blocked\n· preset discounts not used → asks to confirm\n· missing SNs → opens the SN window\n· JST stock/SN short or mismatched → stop and fix\nThen it reserves stock for this bill and opens payment — see \"Multi-method payment\".", "按钮上方的彩色提示会提前显示缺少的内容（如“还需 1 个 SN”），点击即可处理。\n打开收款窗口前会检查：\n· 未定价商品（0）→ 禁止销售\n· 有预设折扣未使用 → 询问确认\n· SN 不全 → 打开 SN 窗口\n· JST 库存/SN 不足或不符 → 停止并要求修正\n通过后为本单预留库存并打开收款窗口 — 收款方法见“多方式收款”。"],
        tip: ["เปิดหน้ารับชำระแล้วกดยกเลิก แล้วไปแก้ตะกร้า ระบบจะเตือน \"มีรายการรับชำระเดิมค้างอยู่\" → เปิดเมนู \"ตรวจรายการรับชำระ\" กด \"ยืนยันว่าไม่ได้รับเงิน / ปลดจอง\" (ถ้ายังไม่ได้รับเงินจริง)", "If you open payment, cancel, then change the cart, you'll get \"A previous payment is still pending\" → open Checkout recovery and \"Confirm not paid / release\" (only if no money was taken).", "打开收款后取消再改购物车，会提示“存在未完成的收款” → 打开“收款核查”，点“确认未收款 / 释放预留”（仅限确实未收款）。"],
      },
      {
        target: "pos-receipt-actions",
        title: ["หลังขายสำเร็จ: ใบเสร็จและงานถัดไป", "After the sale: receipt and next steps", "成交后：小票与后续"],
        body: ["ยืนยันรับเงินแล้ว แผงตัวอย่างบิลจะเปิดทางขวา (ปุ่มเหล่านี้จะเห็นตอนนั้น):\n· \"พิมพ์ใบเสร็จ\" = พิมพ์เครื่องพิมพ์สลิป (ใบกำกับภาษีอย่างย่อ) · \"พิมพ์/PDF\" = พิมพ์ผ่านเบราว์เซอร์\n· \"เปิดลิ้นชัก\" (ต้องมีสิทธิ์) · \"ขายใหม่\" = เริ่มบิลถัดไป\n· ย่อแผงเก็บไว้ดูทีหลังได้ · บนแผงมีสถานะบิลใน JST และปุ่มดูที่มาของบิล", "After you confirm payment, a receipt panel opens on the right (these buttons appear then):\n· \"Print receipt\" = slip printer (abbreviated tax invoice) · \"Print/PDF\" = browser print\n· \"Open drawer\" (needs permission) · \"New sale\" = start the next bill\n· Minimize it to keep for later · it also shows the bill's JST status and a trace button", "确认收款后右侧打开小票面板（届时可见这些按钮）：\n· “打印收据” = 小票打印机（简易税票）· “打印/PDF” = 浏览器打印\n· “开钱箱”（需权限）· “新订单” = 开始下一单\n· 可最小化稍后查看 · 面板还显示 JST 状态和单据溯源按钮"],
        tip: ["พิมพ์ไม่ออก ≠ ขายไม่สำเร็จ — บิลบันทึกแล้ว กดพิมพ์ซ้ำได้ ห้ามขายซ้ำ · ลูกค้าขอใบกำกับเต็มรูป ดูคู่มือ \"ใบเสร็จและใบกำกับภาษีเต็มรูป\"", "A failed print ≠ a failed sale — the bill is saved; reprint, never re-sell. For a full tax invoice see \"Receipts & full tax invoices\".", "打印失败 ≠ 销售失败 — 单据已保存，可重新打印，切勿重复销售。需要完整税票请看“收据与完整税票”。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 2) เลือก/เพิ่มลูกค้า + แต้ม
  // ------------------------------------------------------------------
  {
    id: "pos-customer-points",
    group: "pos",
    title: ["เลือกลูกค้าและสะสม/ใช้แต้ม", "Customer & points at checkout", "选择客户与积分"],
    summary: ["ค้นลูกค้าด้วยเบอร์ · สร้างสมาชิกใหม่ให้ถูก (ไม่ซ้ำ) · อ่านแต้ม/ระดับ/แต้มใกล้หมดอายุ · ใช้แต้มเป็นส่วนลด · บอกแต้มที่จะได้", "Find by phone · create members correctly (no duplicates) · read points/tier/expiring · redeem points · tell points earned", "按电话找客户 · 正确新建会员（避免重复）· 查看积分/等级/即将到期 · 积分抵扣 · 告知可得积分"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 4,
    perm: "pos.sell",
    steps: [
      {
        title: ["ทำไมต้องผูกลูกค้าทุกบิล", "Why link a customer to every bill", "为什么每单都要绑定客户"],
        body: ["บิลที่มีลูกค้า:\n· ลูกค้าได้แต้มสะสม ใช้แต้มแทนเงิน และได้ตัวคูณตามระดับสมาชิก\n· ใช้คูปอง/แคมเปญที่จำกัดเฉพาะสมาชิกได้\n· ร้านเห็นประวัติซื้อ ติดตามประกันและบริการหลังการขายได้\n· ออกใบกำกับภาษีเต็มรูปได้เร็ว เพราะดึงข้อมูลภาษีของลูกค้ามาเติมให้", "With a customer on the bill:\n· they earn points, redeem points as money and get their tier multiplier\n· member-only coupons/campaigns become usable\n· the shop sees purchase history for warranty and after-sales\n· full tax invoices are faster — the customer's tax details prefill", "绑定客户后：\n· 顾客可得积分、用积分抵现，并享受等级倍数\n· 可使用会员专属优惠券/活动\n· 门店可查看购买记录，方便保修与售后\n· 开完整税票更快 — 自动带入客户税务资料"],
      },
      {
        target: "pos-customer",
        action: "click",
        title: ["กด \"เลือก / สร้างลูกค้า\"", "Tap \"Select / create customer\"", "点“选择/创建客户”"],
        body: ["กดช่องนี้เพื่อเปิดหน้าต่างค้นหาลูกค้า", "Tap here to open the customer search sheet.", "点这里打开客户搜索窗口。"],
        tip: ["ถ้ามีลูกค้าผูกอยู่แล้ว ช่องนี้จะเป็นชื่อลูกค้าแทน — แตะที่ชื่อเพื่อค้นหา/เปลี่ยนคน", "If a customer is already linked, this shows their name instead — tap the name to search or switch.", "如已绑定客户，此处显示其姓名 — 点姓名可搜索或更换。"],
      },
      {
        target: "pos-customer-search",
        action: "input",
        expect: { pattern: "\\d{3,}", example: ["0812345678", "0812345678", "0812345678"] },
        title: ["ฝึกค้นด้วยเบอร์โทร", "Practice: search by phone", "练习：按电话搜索"],
        body: ["ลองพิมพ์ตัวเลขเบอร์โทรอย่างน้อย 3 ตัว (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ระบบค้นให้อัตโนมัติขณะพิมพ์ (ค้นได้ทั้ง ชื่อ เบอร์โทร และรหัสสมาชิก)\nการพิมพ์ค้นหาไม่บันทึกอะไร ลองได้เลย", "Type at least 3 digits of a phone number (optional — press Next and we'll fill in a sample) — results appear as you type (name, phone and member code all work).\nSearching saves nothing, so go ahead.", "输入至少 3 位电话号码（非必填 — 点下一步系统自动填入示例），系统边输边搜（姓名、电话、会员号都可以）。\n搜索不会保存任何内容，放心试。"],
        tip: ["ถามเบอร์ก่อนถามชื่อเสมอ — ชื่อซ้ำกันได้ เบอร์แม่นกว่า และช่วยกันสร้างลูกค้าซ้ำ", "Ask for the phone before the name — names repeat, phones are precise and prevent duplicates.", "先问电话再问姓名 — 姓名会重复，电话更准确，也能避免重复建档。"],
      },
      {
        title: ["เลือกคนที่ถูกจากรายชื่อ", "Pick the right person", "选对客户"],
        body: ["แต่ละแถวบอก ชื่อ · เบอร์โทร · รหัสสมาชิก · แต้มคงเหลือ แตะแถวเพื่อผูกเข้ากับบิลทันที\nเจอชื่อคล้ายกันหลายคน ให้ทวนเบอร์ 4 ตัวท้ายกับลูกค้าก่อนแตะ", "Each row shows name · phone · member code · points. Tap a row to link it to the bill.\nSeveral similar names? Read back the last 4 digits of the phone before tapping.", "每行显示姓名 · 电话 · 会员号 · 积分，点一行即绑定到本单。\n有多个相似姓名时，先与顾客核对电话后 4 位。"],
        tip: ["แตะแถว = ผูกเข้าบิลและปิดหน้าต่างทันที ถ้าแตะผิดคน แตะชื่อในช่องลูกค้าเพื่อเลือกใหม่ได้", "Tapping a row links it and closes the sheet at once. Tapped the wrong person? Tap the name in the customer box to pick again.", "点一行即绑定并关闭窗口。点错人了？点客户栏里的姓名重新选择。"],
      },
      {
        target: "pos-customer-create",
        action: "click",
        title: ["ไม่เจอ? สร้างลูกค้าใหม่", "Not found? Create a customer", "找不到？新建客户"],
        body: ["ปุ่ม \"สร้างลูกค้าใหม่ “…”\" ขึ้นเมื่อพิมพ์คำค้นแล้ว\n· คำค้นเป็นตัวเลข → ระบบเติมให้ในช่องเบอร์โทร\n· คำค้นเป็นตัวอักษร → เติมให้ในช่องชื่อ\nกดปุ่มนี้เพื่อเปิดฟอร์ม แล้วฝึกกรอกทีละช่องในขั้นถัดไป", "The \"Create new customer “…”\" button appears once you've typed.\n· Digits → prefilled into Phone\n· Letters → prefilled into Name\nTap it to open the form, then practise each field in the next steps.", "输入后会出现“创建新客户“…””按钮。\n· 输入数字 → 自动填入电话\n· 输入文字 → 自动填入姓名\n点击打开表单，接下来逐项练习填写。"],
        tip: ["ระบบหน้าร้านไม่บล็อกเบอร์ซ้ำให้ — ค้นด้วยเบอร์ให้แน่ใจก่อนสร้าง ถ้าเผลอสร้างซ้ำ แจ้งหัวหน้ารวมรายชื่อที่หลังบ้าน › ลูกค้า", "The POS does not block duplicate phones — search by phone before creating. If you duplicated someone, ask a lead to merge them in Back office › Customers.", "收银端不会拦截重复电话 — 新建前先按电话搜索。若误建重复，请主管在后台 › 客户中合并。"],
      },
      {
        target: "pos-cust-new-name",
        action: "input",
        expect: { minLength: 2, example: ["สมชาย ใจดี", "Somchai Jaidee", "Somchai Jaidee"] },
        title: ["ชื่อลูกค้า * (ช่องบังคับช่องเดียว)", "Customer name * (the only required field)", "客户姓名 *（唯一必填）"],
        body: ["ลองพิมพ์ชื่อ-นามสกุลตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nพิมพ์ตามที่ลูกค้าสะกดให้ ไม่ใส่คำนำหน้า (คุณ/นาย) และไม่ใส่เบอร์ปนในช่องชื่อ", "Type a sample full name (optional — press Next and we'll fill in a sample).\nSpell it the way the customer does — no titles (Mr/Ms) and no phone numbers in the name.", "输入示例姓名（非必填 — 点下一步系统自动填入示例）。\n按顾客的拼写输入，不加称谓，也不要把电话写进姓名栏。"],
        tip: ["ถ้าคำค้นเป็นตัวอักษร ระบบเติมชื่อให้แล้ว — ตรวจตัวสะกดอีกครั้ง ชื่อนี้จะขึ้นบนใบเสร็จและใบกำกับ", "If you searched by name, it's prefilled — double-check the spelling; it appears on receipts and invoices.", "若按姓名搜索，系统已预填 — 再核对拼写，姓名会印在小票和发票上。"],
      },
      {
        target: "pos-cust-new-phone",
        action: "input",
        expect: { pattern: "^0\\d{8,9}$", example: ["0812345678", "0812345678", "0812345678"] },
        title: ["เบอร์โทร — ตัวเลขล้วน", "Phone — digits only", "电话 — 仅数字"],
        body: ["ลองพิมพ์เบอร์ตัวอย่าง 10 หลัก (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nไม่บังคับ แต่ควรใส่ทุกครั้ง เพราะใช้ค้นหาลูกค้าครั้งหน้า ถ้าค้นด้วยเบอร์มา ระบบเติมให้แล้ว", "Type a sample 10-digit number (optional — press Next and we'll fill in a sample).\nOptional, but always add it — it's how you'll find them next time. If you searched by phone it's already filled.", "输入 10 位示例号码（非必填 — 点下一步系统自动填入示例）。\n选填但每次都应填写 — 下次靠它查找客户。按电话搜索时已自动填入。"],
        tip: ["พิมพ์ติดกันไม่ต้องใส่ขีดหรือเว้นวรรค และขึ้นต้นด้วย 0 — ทวนเลขกับลูกค้าอีกครั้ง เบอร์ผิด 1 ตัว = ครั้งหน้าค้นไม่เจอ แล้วจะเกิดลูกค้าซ้ำ", "Type it without dashes or spaces, starting with 0, and read it back — one wrong digit means you won't find them next time and a duplicate gets created.", "连续输入，不加横线或空格，以 0 开头，并与顾客复核 — 错一位下次就搜不到，还会产生重复客户。"],
      },
      {
        target: "pos-cust-new-email",
        action: "input",
        expect: { pattern: "@", example: ["somchai@example.com", "somchai@example.com", "somchai@example.com"] },
        title: ["อีเมล (ไม่บังคับ)", "Email (optional)", "邮箱（选填）"],
        body: ["ลองพิมพ์อีเมลตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nใส่เมื่อลูกค้าอยากรับเอกสารทางอีเมล ไม่มีก็เว้นว่างได้", "Type a sample email (optional — press Next and we'll fill in a sample).\nAdd it when the customer wants documents by email; otherwise leave it blank.", "输入示例邮箱（非必填 — 点下一步系统自动填入示例）。\n顾客想通过邮件接收单据时填写，没有可留空。"],
        tip: ["อย่าใส่อีเมลของร้านหรือของพนักงานแทนลูกค้า — ข้อมูลลูกค้าต้องเป็นของลูกค้าจริงเท่านั้น (PDPA)", "Never enter the shop's or your own email for the customer — customer data must be the customer's own (PDPA).", "不要用门店或员工邮箱代替 — 客户资料必须是客户本人的（个人信息保护法）。"],
      },
      {
        target: "pos-cust-new-birthday",
        title: ["วันเกิด (ไม่บังคับ)", "Birthday (optional)", "生日（选填）"],
        body: ["เลือกวันเกิดจากปฏิทิน ใส่แล้วลูกค้าได้แต้มพิเศษวันเกิดตามกฎของร้าน\nวันที่ต้องไม่เกินวันนี้ ถ้าผิดจะขึ้น \"วันเกิดไม่ถูกต้อง\" และกดบันทึกไม่ได้", "Pick the date from the calendar; it enables birthday points under the shop's rules.\nIt can't be in the future — otherwise \"Invalid birthday\" appears and Save is disabled.", "用日历选择生日，填写后可按门店规则获得生日积分。\n不能晚于今天，否则显示“生日无效”且无法保存。"],
        tip: ["ถามเป็น \"วันเกิดรับแต้มพิเศษไหมคะ/ครับ\" ลูกค้ายินดีให้มากกว่าถามตรง ๆ", "Ask \"Would you like birthday bonus points?\" — customers share more readily than when asked directly.", "可以问“要不要登记生日领生日积分？” — 顾客更愿意提供。"],
      },
      {
        target: "pos-cust-new-taxid",
        action: "input",
        expect: { pattern: "^\\d{13}$", example: ["1234567890123", "1234567890123", "1234567890123"] },
        title: ["เลขผู้เสียภาษี (ไม่บังคับ)", "Tax ID (optional)", "纳税人识别号（选填）"],
        body: ["ลองพิมพ์เลขตัวอย่าง 13 หลัก (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nใส่เมื่อลูกค้าต้องการใบกำกับภาษีเต็มรูป ข้อมูลนี้จะถูกดึงไปเติมในฟอร์มออกใบกำกับให้อัตโนมัติ", "Type a sample 13-digit number (optional — press Next and we'll fill in a sample).\nAdd it when the customer wants a full tax invoice; it prefills the invoice form automatically.", "输入 13 位示例号码（非必填 — 点下一步系统自动填入示例）。\n顾客需要完整税票时填写，开票表单会自动带入。"],
        tip: ["ขอดูบัตร/หนังสือรับรองแล้วพิมพ์ตาม ไม่ต้องถามปากเปล่า — เลขภาษีผิด ต้องยกเลิกใบกำกับแล้วออกใหม่", "Copy it from the card or company certificate instead of asking verbally — a wrong tax ID means cancelling and reissuing the invoice.", "照着证件或公司证明输入，别靠口述 — 税号错误就得作废重开发票。"],
      },
      {
        target: "pos-cust-new-save",
        title: ["\"บันทึกและเลือก\" (ปุ่มนี้บันทึกจริง)", "\"Save & select\" (this really saves)", "“保存并选择”（会真实保存）"],
        body: ["ปุ่มนี้สร้างลูกค้าและผูกเข้าบิลทันที กดได้เมื่อมีชื่อแล้วและวันเกิดถูกต้อง\nในการฝึก ไม่ต้องกดปุ่มนี้ — ขั้นถัดไปจะพาปิดหน้าต่างโดยไม่บันทึก", "This creates the customer and links them to the bill. It's enabled once a name is entered and the birthday is valid.\nWhile practising, don't tap it — the next step closes the sheet without saving.", "此按钮会创建客户并立即绑定到本单，填了姓名且生日有效后才可点。\n练习时不要点 — 下一步会不保存直接关闭窗口。"],
        tip: ["\"ย้อนกลับ\" = กลับไปหน้าค้นหาโดยไม่บันทึก · ก่อนกดบันทึกจริง ทวนชื่อและเบอร์กับลูกค้าอีกรอบ", "\"Back\" returns to search without saving. Before saving for real, read the name and phone back to the customer.", "“返回”= 不保存回到搜索。真正保存前，再与顾客核对姓名和电话。"],
      },
      {
        target: "pos-customer-close",
        action: "click",
        title: ["ฝึกเสร็จ — ปิดหน้าต่าง", "Done practising — close the sheet", "练习完成 — 关闭窗口"],
        body: ["กดปุ่ม X เพื่อปิดหน้าต่างโดยไม่บันทึกอะไร (หรือกด Esc / แตะพื้นที่นอกกรอบ)", "Tap X to close without saving anything (or press Esc / tap outside).", "点 X 关闭窗口，不保存任何内容（或按 Esc / 点窗口外）。"],
        tip: ["ปิดหน้าต่างระหว่างกรอก = ข้อมูลที่พิมพ์ไว้หาย ถ้าจะสร้างจริงให้กดบันทึกก่อน", "Closing mid-form discards what you typed — save first if you meant to create the customer.", "填写中途关闭会丢失已输入内容 — 真要新建请先保存。"],
      },
      {
        target: "pos-customer",
        title: ["ลูกค้าที่เลือกแล้ว", "The linked customer", "已绑定的客户"],
        body: ["เมื่อเลือกแล้ว ช่องนี้จะแสดงชื่อและเบอร์ของลูกค้า\n· แตะที่ชื่อ = เปลี่ยนเป็นคนอื่น\n· กด X = เอาลูกค้าออกจากบิล", "Once linked, this shows the customer's name and phone.\n· Tap the name = switch to someone else\n· X = remove the customer from the bill", "绑定后此处显示客户姓名和电话。\n· 点姓名 = 更换客户\n· 点 X = 从本单移除客户"],
        tip: ["ทวนชื่อ+เบอร์ที่ขึ้นตรงนี้กับลูกค้าอีกครั้งก่อนกดชำระ — แต้มเข้าคนที่แสดงในช่องนี้เท่านั้น", "Read the name and phone shown here back to the customer before Pay — points go to whoever is shown here.", "收款前再与顾客核对此处的姓名和电话 — 积分只会记到这里显示的人。"],
      },
      {
        target: "pos-points",
        title: ["แต้ม ระดับ และแต้มใกล้หมดอายุ", "Points, tier and expiring points", "积分、等级与即将到期"],
        body: ["แถบนี้ขึ้นเมื่อลูกค้ามีแต้มหรือเครดิต:\n· ★ แต้มคงเหลือ — เป็นกระเป๋าแต้มของแบรนด์สาขานี้\n· ป้ายระดับ เช่น Gold ×1.5 = ได้แต้มคูณตามระดับ · \"อีก … → ระดับถัดไป\" = ยอดที่ต้องซื้อเพิ่มเพื่อขึ้นระดับ\n· ตัวแดง \"หมดอายุ … แต้ม · วันที่\" = แต้มที่จะหมดใน 30 วัน\n· ไอคอนกระเป๋าสีเขียว = เครดิตร้าน", "This bar shows when the customer has points or credit:\n· ★ points — the wallet for this branch's brand\n· Tier badge, e.g. Gold ×1.5 = points multiplier · \"… → next tier\" = spend needed to level up\n· Red \"expires … pts · date\" = points expiring within 30 days\n· Green wallet = store credit", "客户有积分或储值时显示此栏：\n· ★ 积分 — 本店品牌的积分钱包\n· 等级标签如 Gold ×1.5 = 积分倍数 · “还差… → 下一级” = 升级所需消费\n· 红字“到期…分 · 日期” = 30 天内到期的积分\n· 绿色钱包 = 门店储值"],
        tip: ["มีแต้มใกล้หมดอายุ ชวนลูกค้าใช้ก่อน — ลูกค้าประทับใจ และไม่เสียสิทธิ์", "Expiring points? Suggest using them now — customers appreciate it and lose nothing.", "有即将到期积分时，建议顾客先用 — 顾客满意也不浪费。"],
      },
      {
        target: "pos-points",
        title: ["ใช้แต้มเป็นส่วนลด", "Redeem points as a discount", "用积分抵扣"],
        body: ["กด \"ใช้แต้ม\" ระบบใส่จำนวนสูงสุดที่ใช้ได้ให้ (1 แต้ม = 1 บาท) แก้ตัวเลขเองได้ หรือกด \"ยกเลิก\"\nกติกา: ใช้ได้ไม่เกินแต้มที่มี และบิลต้องเหลือยอดให้จ่ายอย่างน้อย 1 บาท — ใช้แต้มจ่ายเต็ม 100% ไม่ได้\nแต้มถูกหักจริงเมื่อชำระเงินสำเร็จ", "Tap \"Use points\" — the maximum usable amount is filled in (1 point = 1 baht). Edit the number or Cancel.\nRules: no more than the balance, and at least 1 baht must remain to pay — points can't cover 100% of the bill.\nPoints are deducted only when payment succeeds.", "点“使用积分”，系统自动填入最多可用数（1 分 = 1 泰铢），可修改或“取消”。\n规则：不超过余额，且账单至少留 1 泰铢需支付 — 不能全额用积分。\n付款成功后才真正扣除。"],
        tip: ["ขึ้น \"แต้มคงเหลือถูกใช้หรือจองโดยบิลอื่น\" = แต้มถูกใช้ที่อื่นพร้อมกัน ให้ลดจำนวนแต้มแล้วลองใหม่", "\"Points were used or reserved by another bill\" = used elsewhere at the same time; lower the amount and retry.", "提示“积分已被其他单使用或预留”= 同时在别处使用，减少积分后重试。"],
      },
      {
        target: "pos-totals",
        title: ["\"จะได้แต้มสะสม\" — บอกลูกค้าได้เลย", "\"Points to earn\" — tell the customer", "“将获积分”— 直接告诉顾客"],
        body: ["ในสรุปยอดจะขึ้นแต้มที่ลูกค้าจะได้จากบิลนี้ คิดตามกฎแต้มของแบรนด์ ระดับสมาชิก และกฎพิเศษช่วงเวลา (ชี้ค้างเพื่อดูที่มาของแต้ม)\nแต้มเข้ากระเป๋าหลังชำระสำเร็จ และขึ้นบนตัวอย่างใบเสร็จว่า \"ได้รับ … แต้ม\"", "The totals show points this bill will earn, based on brand rules, tier and special time rules (hover to see the breakdown).\nThey land after payment succeeds and appear on the receipt preview as \"Earned … points\".", "汇总区显示本单将获积分，按品牌规则、会员等级及特殊时段规则计算（悬停查看明细）。\n付款成功后入账，并在小票预览显示“获得…积分”。"],
        tip: ["ชี้ค้างที่แถวแต้มเพื่อดูว่าแต้มมาจากกฎไหน (ฐาน / ระดับ / กฎพิเศษ) — ใช้ตอบลูกค้าที่ถามว่าทำไมได้แต้มเท่านี้", "Hover the points row to see which rule each part comes from (base / tier / special) — handy when a customer asks why.", "悬停积分行可看各部分来自哪条规则（基础/等级/特殊）— 顾客问起时好解释。"],
      },
      {
        title: ["ข้อผิดพลาดที่พบบ่อย", "Common mistakes", "常见错误"],
        body: ["✗ ขายไปแล้วค่อยนึกได้ว่าลืมผูกลูกค้า → แต้มไม่เข้าอัตโนมัติ ต้องผูกก่อนกดชำระ\n✗ สร้างลูกค้าใหม่ทั้งที่มีอยู่แล้ว → แต้มแตกเป็น 2 บัญชี\n✗ ผูกลูกค้าผิดคนเพราะชื่อเหมือน → ทวนเบอร์ทุกครั้ง\n✓ ฝึกให้เป็นนิสัย: \"ขอเบอร์โทรสะสมแต้มด้วยค่ะ/ครับ\" ทุกบิล", "✗ Remembering the customer after the sale → points aren't awarded automatically; link before Pay\n✗ Creating a customer who already exists → points split across two accounts\n✗ Linking the wrong person with a similar name → always read back the phone\n✓ Make it a habit: ask for the phone number on every bill", "✗ 成交后才想起没绑客户 → 不会自动获得积分，须在收款前绑定\n✗ 重复新建已有客户 → 积分分散到两个账户\n✗ 因姓名相似绑错人 → 每次核对电话\n✓ 养成习惯：每单都问“请问积分电话号码？”"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 3) รับชำระหลายช่องทาง
  // ------------------------------------------------------------------
  {
    id: "pos-payment",
    group: "pos",
    title: ["รับชำระหลายช่องทาง", "Multi-method payment", "多方式收款"],
    summary: ["บัตร/EDC/ผ่อน · QR พร้อมเพย์ · โอน · เลขอ้างอิง + ติ๊กยืนยันเงินเข้า · แบ่งจ่าย · ยอดค้าง 0 แล้วจึงยืนยัน · แก้ปัญหาเงินยังไม่เข้า", "Card/EDC/installment · PromptPay QR · transfer · reference + verified tick · split payment · confirm at 0 remaining · when funds haven't arrived", "银行卡/EDC/分期 · PromptPay 二维码 · 转账 · 参考号 + 核实勾选 · 分开付款 · 待付为 0 才确认 · 未到账怎么办"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 5,
    perm: "pos.sell",
    steps: [
      {
        title: ["รับเงินให้ถูก และตรวจย้อนได้", "Take payment correctly and traceably", "正确且可追溯地收款"],
        body: ["หน้ารับชำระเป็นแบบไม่ใช้เงินสด มี 6 ช่องทาง: บัตรเครดิต · QR พร้อมเพย์ · บัตรเดบิต · โอนเงิน · เครื่อง EDC · ผ่อนชำระ\nหลักสำคัญ: ระบบไม่ได้เช็กกับธนาคารเอง — คุณต้องเห็นเงินเข้า/สลิปอนุมัติจริงก่อน แล้วบันทึกเลขอ้างอิง ฝ่ายการเงินใช้เลขนี้กระทบยอด", "Checkout is cashless with 6 methods: credit card · PromptPay QR · debit card · bank transfer · EDC terminal · installment.\nKey rule: the system doesn't check the bank for you — see the funds/approved slip yourself, then record the reference; finance reconciles with it.", "收款为无现金方式，共 6 种：信用卡 · PromptPay 二维码 · 借记卡 · 银行转账 · EDC 刷卡机 · 分期。\n关键：系统不会自动向银行核实 — 您须亲眼确认到账/授权单，再记录参考号，财务据此对账。"],
      },
      {
        target: "pos-pay-button",
        action: "click",
        title: ["เปิดหน้ารับชำระ", "Open the payment window", "打开收款窗口"],
        body: ["เมื่อลูกค้าพร้อมจ่ายจริง กดปุ่มนี้ (หรือ F2) ระบบตรวจตะกร้า จองสต๊อกให้บิลนี้ แล้วเปิดหน้ารับชำระ\nขั้นถัดไปจะอธิบายแต่ละส่วนของหน้ารับชำระ — ถ้าหน้าต่างยังไม่เปิด อ่านคำอธิบายแล้วกด \"ถัดไป\" ได้\nโหมดพาทำ: กดได้ — ถ้าหน้าต่างไม่เปิด (ตะกร้าว่าง หรือระบบจริงต้องจองสต๊อกกับเซิร์ฟเวอร์ซึ่งโหมดพาทำไม่ส่งจริง) อ่านต่อด้วยปุ่มถัดไป", "When the customer is really ready, press this (or F2): it checks the cart, reserves stock for the bill and opens payment.\nThe next steps explain each part of the window — if it isn't open, read and press Next.\nPractice mode: tap it — if the window doesn't open (empty cart, or live stock reservation is not sent in practice), keep reading with Next.", "顾客确实准备付款时按此（或 F2）：系统检查购物车、为本单预留库存并打开收款窗口。\n后续步骤逐一说明窗口各部分 — 若窗口未打开，阅读后点“下一步”即可。\n练习模式：可以点 — 若窗口未打开（购物车为空，或练习模式不会真的向服务器预留库存），点下一步继续阅读。"],
        tip: ["แค่ฝึก อย่าเปิดหน้ารับชำระทิ้งไว้แล้วไปแก้ตะกร้า — จะเจอ \"มีรายการรับชำระเดิมค้างอยู่\" ต้องไปปลดจองที่ \"ตรวจรายการรับชำระ\"", "When just practising, don't open payment and then edit the cart — you'll hit \"A previous payment is still pending\" and must release it in Checkout recovery.", "只是练习时，不要打开收款后又改购物车 — 会出现“存在未完成的收款”，需到“收款核查”释放。"],
      },
      {
        target: "pos-pay-methods",
        title: ["1) เลือกช่องทางที่ลูกค้าจ่ายจริง", "1) Choose the method actually used", "1) 选择实际付款方式"],
        body: ["แตะช่องทางให้ตรงกับที่ลูกค้าจ่าย ช่องกรอกด้านล่างจะเปลี่ยนตามช่องทาง:\n· บัตรเครดิต/เดบิต/EDC/ผ่อน → เลือกเครื่อง EDC + เลขบัตร 4 ตัวท้าย + เลขอนุมัติ\n· โอนเงิน → เลือกธนาคารที่รับเงิน\n· QR พร้อมเพย์ → ระบบสร้าง QR ตามยอดค้างให้", "Tap the method the customer actually uses; the fields below change:\n· Credit/debit/EDC/installment → EDC terminal + last 4 digits + approval code\n· Bank transfer → receiving bank\n· PromptPay → a QR for the remaining amount", "选择顾客实际使用的方式，下方字段随之变化：\n· 信用卡/借记卡/EDC/分期 → 选择 EDC 机 + 卡号后 4 位 + 授权码\n· 银行转账 → 选择收款银行\n· PromptPay → 按待付金额生成二维码"],
        tip: ["เลือกผิดช่องทาง (เช่น จ่ายบัตรแต่กดโอน) = ยอดแยกตามช่องทางในกะและรายงานการเงินผิด", "Wrong method (e.g. card recorded as transfer) = wrong shift and finance breakdowns.", "方式选错（如刷卡记成转账）= 班次和财务分类统计出错。"],
      },
      {
        target: "pos-pay-edc",
        title: ["2) บัตร/ผ่อน: เลือกเครื่อง EDC ที่รูดจริง", "2) Card/installment: pick the terminal used", "2) 刷卡/分期：选择实际使用的 EDC"],
        body: ["สาขาที่มีทะเบียนเครื่อง EDC จะเห็นการ์ดเครื่อง (ธนาคาร · ชื่อเครื่อง · TID ท้าย) มี * = บังคับเลือก\nผ่อนชำระ: แต่ละเครื่องบอกแผนผ่อนที่รองรับ (เช่น 3/6/10 ด.) ถ้าไม่มีเครื่องที่รองรับ จะขึ้นให้แจ้งฝ่ายการเงิน\nสาขาที่ยังไม่มีทะเบียน EDC จะให้เลือกธนาคารผู้รับชำระแทน", "Branches with an EDC registry show terminal cards (bank · name · TID ending); * = required.\nInstallment: each terminal lists its plans (e.g. 3/6/10 mo); if none supports it you'll be told to contact finance.\nBranches without a registry pick the acquiring bank instead.", "已登记 EDC 的门店会显示终端卡片（银行 · 名称 · TID 尾号），带 * = 必选。\n分期：每台终端列出支持的期数（如 3/6/10 个月），若无支持终端会提示联系财务。\n未登记 EDC 的门店改为选择收单银行。"],
        tip: ["ต้องเลือกให้ตรงเครื่อง เพราะใช้คิดค่าธรรมเนียมบัตร (MDR) และกระทบยอดกับธนาคารรายเครื่อง", "Match the exact terminal — it drives card fees (MDR) and per-terminal bank reconciliation.", "必须选对终端 — 用于计算刷卡手续费（MDR）和按终端对账。"],
      },
      {
        target: "pos-pay-card",
        action: "input",
        expect: { pattern: "^\\d{4}$", example: ["1234", "1234", "1234"] },
        title: ["3) เลขบัตร 4 ตัวท้าย", "3) Card last 4 digits", "3) 卡号后 4 位"],
        body: ["ลองพิมพ์เลข 4 ตัวท้ายจากสลิป EDC (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nช่องนี้รับตัวเลขเท่านั้น ถ้ากรอก ต้องครบ 4 หลัก ไม่งั้นปุ่มเพิ่มช่องทางกดไม่ได้ (ช่องนี้ขึ้นเฉพาะบัตร/EDC/ผ่อน)", "Type the last 4 digits from the EDC slip (optional — press Next and we'll fill in a sample).\nDigits only; if filled it must be exactly 4, or Add payment stays disabled. (Shown only for card/EDC/installment.)", "输入 EDC 签购单上的卡号后 4 位（非必填 — 点下一步系统自动填入示例）。\n只能输数字，填写时必须满 4 位，否则无法添加付款。（仅刷卡/EDC/分期时显示）"],
        tip: ["ห้ามถามหรือจดเลขบัตรเต็มของลูกค้า — ระบบต้องการแค่ 4 ตัวท้ายบนสลิป", "Never ask for or write down the full card number — only the last 4 on the slip are needed.", "切勿询问或记录完整卡号 — 只需签购单上的后 4 位。"],
      },
      {
        target: "pos-pay-approval",
        action: "input",
        expect: { pattern: "^[A-Za-z0-9]{4,}$", example: ["123456", "123456", "123456"] },
        title: ["เลขอนุมัติ (Approval code)", "Approval code", "授权码"],
        body: ["ลองพิมพ์เลขอนุมัติตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nดูจากสลิป EDC บรรทัด APPR CODE / AUTH ใช้แทนเลขอ้างอิงได้ · ผ่อนชำระ: เลือกจำนวนงวดในช่องถัดไปให้ตรงกับสลิป", "Type a sample approval code (optional — press Next and we'll fill in a sample).\nIt's the APPR CODE / AUTH line on the EDC slip and can stand in for the reference. Installments: pick the plan months next to it to match the slip.", "输入示例授权码（非必填 — 点下一步系统自动填入示例）。\n见 EDC 签购单上的 APPR CODE / AUTH，可代替参考号。分期：在旁边选择与签购单一致的期数。"],
        tip: ["รูดไม่ผ่านจะไม่มีเลขอนุมัติ — ไม่มีเลขนี้ = ยังไม่ได้เงิน ห้ามบันทึก", "A declined card has no approval code — no code means no money, so don't record it.", "刷卡失败就没有授权码 — 没有授权码就是没收到钱，不要登记。"],
      },
      {
        target: "pos-pay-qr",
        title: ["QR พร้อมเพย์", "PromptPay QR", "PromptPay 二维码"],
        body: ["QR สร้างตาม \"ยอดค้าง\" พร้อมชื่อบัญชีร้าน ให้ลูกค้าสแกนแล้วตรวจชื่อผู้รับก่อนโอน (QR ขึ้นที่จอลูกค้าด้วยถ้ามี)\nเห็นเงินเข้าแล้ว: กรอกเลขอ้างอิง + ติ๊กยืนยัน แล้วกด \"ลูกค้าสแกนจ่ายแล้ว — บันทึก\"\nถ้าขึ้นว่ายังไม่มีบัญชีพร้อมเพย์ของสาขา = ใช้ QR ไม่ได้ ให้ผู้ดูแลตั้งค่าก่อน", "The QR is for the remaining amount with the shop's account name; the customer scans and checks the payee (also shown on the customer display).\nOnce funds arrive: enter the reference + tick, then \"Customer paid — record\".\nIf it says no PromptPay account is set for this branch, QR can't be used until an admin configures it.", "二维码按“待付金额”生成并显示门店户名，顾客扫码时核对收款人（客显屏同步显示）。\n确认到账后：填参考号 + 勾选，再点“已支付 — 记录”。\n若提示本店未配置 PromptPay 账户，则需管理员先设置。"],
        tip: ["ลูกค้าโชว์หน้าจอ \"โอนสำเร็จ\" ยังไม่พอ — ต้องเห็นเงินเข้าบัญชีร้าน/แจ้งเตือนธนาคารจริง", "A \"transfer successful\" screen on the customer's phone isn't enough — confirm the money in the shop account/bank alert.", "顾客手机上的“转账成功”画面不够 — 须确认门店账户/银行通知已到账。"],
      },
      {
        target: "pos-pay-reference",
        action: "input",
        expect: { minLength: 4, example: ["TXN20261204001", "TXN20261204001", "TXN20261204001"] },
        title: ["4) ฝึกกรอกเลขอ้างอิง", "4) Practice entering a reference", "4) 练习填写参考号"],
        body: ["ลองพิมพ์เลขอ้างอิงตัวอย่างในช่องนี้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) (ยังไม่บันทึก จนกว่าจะกด \"เพิ่มช่องทาง\")\nเลขอ้างอิงเอามาจาก: สลิปโอน · รายการในแอปธนาคารร้าน · สลิป EDC\nจากนั้นติ๊ก \"ตรวจสอบแล้วว่ารายการรับชำระนี้สำเร็จ\" — ขาดอย่างใดอย่างหนึ่ง ปุ่มเพิ่มช่องทางจะกดไม่ได้", "Type a sample reference here (nothing is saved until \"Add payment\").\nReferences come from: transfer slip · the shop's banking app · EDC slip.\nThen tick \"I verified this payment succeeded\" — without both, Add payment stays disabled.", "在此输入示例参考号（点“添加付款”前不会保存）。\n参考号来源：转账凭证 · 门店银行 App 记录 · EDC 签购单。\n再勾选“已核实收款成功” — 两者缺一，“添加付款”无法点击。"],
        tip: ["การติ๊กคือคุณรับรองเองว่าเห็นเงินเข้าจริง ไม่ใช่ธนาคารยืนยันอัตโนมัติ — ชื่อคุณถูกบันทึกกับรายการนี้", "The tick is your own statement that you saw the money — not an automatic bank confirmation; it's recorded under your name.", "勾选代表您本人确认已到账，并非银行自动确认，会以您的名义记录。"],
      },
      {
        target: "pos-pay-add",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d{1,2})?$", example: ["500", "500", "500"] },
        title: ["5) จำนวนเงิน → \"เพิ่มช่องทาง\"", "5) Amount → \"Add payment\"", "5) 金额 → “添加付款”"],
        body: ["ระบบใส่ \"ยอดค้าง\" ให้อัตโนมัติ ถ้าลูกค้าจ่ายช่องทางเดียว กด \"เพิ่มช่องทาง\" ได้เลย\nแบ่งจ่าย: แก้จำนวนเป็นยอดของช่องทางแรก → เพิ่ม → เลือกช่องทางถัดไป ระบบใส่ยอดที่เหลือให้ → ทำซ้ำ\nใส่เกินยอดค้างไม่ได้ (ไม่มีเงินทอนในหน้านี้)\nฝึกแบ่งจ่าย: ลองพิมพ์ 500 เป็นยอดของช่องทางแรก (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "The remaining amount is filled in; for a single method just press \"Add payment\".\nSplit: change the amount to the first method's share → Add → choose the next method (the remainder is filled) → repeat.\nYou can't enter more than the remaining amount (no change is given here).\nSplit-pay practice: type 500 as the first method's amount (optional — press Next and we'll fill in a sample).", "系统自动填入“待付金额”，单一方式直接点“添加付款”。\n分开付款：把金额改为第一种方式的部分 → 添加 → 选下一种方式（自动填剩余）→ 重复。\n不能超过待付金额（此处不找零）。\n分次付款练习：输入 500 作为第一种方式的金额（非必填 — 点下一步系统自动填入示例）。"],
        tip: ["ถามลูกค้าก่อนว่าแต่ละช่องทางจ่ายเท่าไร แล้วค่อยแก้ตัวเลข — ยอดที่เพิ่มแล้วลบเองไม่ได้ในระบบจริง", "Ask how much goes on each method before editing the amount — in the live system an added payment can't be deleted by you.", "先问清每种方式各付多少再改金额 — 正式系统中已添加的付款不能自行删除。"],
      },
      {
        target: "pos-pay-summary",
        title: ["6) ดูยอดค้างชำระ", "6) Check the remaining amount", "6) 查看待付金额"],
        body: ["ด้านขวาแสดงทุกช่องทางที่บันทึกแล้ว (ธนาคาร · 4 ตัวท้าย · เลขอนุมัติ · งวด) และ \"ยอดค้างชำระ\" — ต้องเป็น 0 (สีเขียว) ถึงจะยืนยันได้\nมากกว่า 1 ช่องทาง จะมีป้าย \"แบ่งจ่ายหลายช่องทาง\"", "The right side lists each recorded payment (bank · last 4 · approval · months) and the remaining amount — it must be 0 (green) to confirm.\nMore than one method shows a \"Split payment\" badge.", "右侧列出已记录的每笔付款（银行 · 后 4 位 · 授权码 · 期数）和“待付金额”— 须为 0（绿色）才能确认。\n多于一种方式时显示“分开付款”标签。"],
        tip: ["ระบบจริง: รายการที่บันทึกแล้วลบเองไม่ได้ ต้องให้หัวหน้าตรวจแก้ — ตรวจช่องทางและยอดก่อนกดเพิ่มทุกครั้ง · ปิดหน้าต่างแล้วเปิดใหม่ รายการที่บันทึกไว้จะกลับมาครบ ไม่ต้องเก็บเงินซ้ำ", "Live system: recorded payments can't be deleted by you — a supervisor must review. Check method and amount before Add. Closing and reopening restores recorded payments, so never charge twice.", "正式系统：已记录的付款不能自行删除，需主管核查 — 添加前务必核对方式和金额。关闭后重新打开会恢复已记录的付款，切勿重复收款。"],
      },
      {
        target: "pos-pay-confirm",
        action: "click",
        title: ["7) ยืนยันปิดบิล", "7) Confirm and close the bill", "7) 确认结单"],
        body: ["ปุ่มนี้กดได้เมื่อยอดค้างเป็น 0 เท่านั้น กดแล้วระบบ: บันทึกบิลกลาง → ตัดสต๊อก → ให้แต้มลูกค้า → เปิดตัวอย่างใบเสร็จ\nกดครั้งเดียวแล้วรอ (ปุ่มจะหมุน) อย่ากดซ้ำหรือปิดหน้าจอระหว่างบันทึก\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "Enabled only when the remaining amount is 0. It then: saves the central bill → deducts stock → awards points → opens the receipt preview.\nPress once and wait (it spins); don't double-press or close the screen while saving.\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "仅在待付为 0 时可点。之后系统：保存中央单据 → 扣库存 → 发积分 → 打开小票预览。\n只按一次并等待（按钮会转圈），保存中不要重复点击或关闭页面。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ปุ่มหมุนค้างนาน หรือหน้าจอหลุดระหว่างบันทึก → อย่าเก็บเงินใหม่ เปิดเมนู \"ตรวจรายการรับชำระ\" ดูสถานะก่อนเสมอ", "If it spins for long or the screen drops mid-save, don't charge again — check Checkout recovery first.", "若长时间转圈或保存中断线，不要重新收款 — 先到“收款核查”查看状态。"],
      },
      {
        title: ["ลูกค้าบอกว่าโอนแล้ว แต่เงินยังไม่เข้า", "Customer says they paid, but no funds yet", "顾客说已付，但未到账"],
        body: ["1) ยังไม่ติ๊กยืนยัน ยังไม่กดเพิ่มช่องทาง\n2) ขอดูสลิป ตรวจชื่อผู้รับ/ยอด/เวลา แล้วเช็กแอปธนาคารร้านอีกครั้ง\n3) ยังไม่เข้า → ให้หัวหน้าช่วยตรวจ หรือให้ลูกค้าจ่ายช่องทางอื่น\n4) ห้ามบันทึกเพื่อ \"ปิดบิลไปก่อน\" — ถ้าเงินไม่เข้าจริง ร้านเสียเงินและคุณเป็นผู้ยืนยัน", "1) Don't tick, don't Add payment yet\n2) Check the slip: payee/amount/time, then re-check the shop's banking app\n3) Still nothing → ask a supervisor, or use another method\n4) Never record it \"to close the bill for now\" — if the money never arrives, the shop loses it and you confirmed it", "1) 先不要勾选、不要添加付款\n2) 查看凭证：收款人/金额/时间，再查门店银行 App\n3) 仍未到账 → 请主管协助，或改用其他方式\n4) 切勿为了“先结单”而记录 — 若款项未到，门店损失且由您确认"],
        tip: ["ขอให้ลูกค้ารอที่ร้านระหว่างตรวจ — อย่าให้ลูกค้าออกจากร้านพร้อมสินค้าก่อนเห็นเงินเข้าจริง", "Ask the customer to wait while you check — never let them leave with the goods before funds are confirmed.", "请顾客在店内稍候核查 — 确认到账前不要让顾客带货离开。"],
      },
      {
        title: ["ระบบสะดุดกลางทาง ทำอย่างไร", "If something breaks mid-payment", "收款途中出问题怎么办"],
        body: ["· ปิดหน้าต่างไปก่อน → กดชำระเงินใหม่กับตะกร้าเดิม รายการที่บันทึกไว้จะกลับมา\n· ขึ้น \"มีรายการรับชำระเดิมค้างอยู่\" → เมนู \"ตรวจรายการรับชำระ\": ดูสถานะก่อนเก็บเงินซ้ำ (บันทึกกลางแล้ว = มีบิลแล้ว ห้ามรับซ้ำ · ยังไม่ได้รับเงิน = ปลดจองได้)\n· ไม่แน่ใจว่าลูกค้าถูกหักเงินหรือยัง → ตรวจสลิป/EDC และแจ้งหัวหน้า ห้ามเรียกเก็บใหม่", "· Window closed → press Pay again with the same cart; recorded payments come back\n· \"A previous payment is still pending\" → open Checkout recovery and check status before charging again (centrally saved = bill exists, never re-charge · not paid = release it)\n· Unsure if the customer was charged → check slip/EDC and tell a supervisor; never charge again", "· 窗口被关闭 → 用同一购物车再点收款，已记录付款会恢复\n· 提示“存在未完成的收款”→ 打开“收款核查”先看状态（已中央记录 = 已有单据，切勿重复收款 · 未收款 = 可释放）\n· 不确定顾客是否已扣款 → 核对凭证/EDC 并告知主管，切勿再次收款"],
        tip: ["ถ้าลูกค้าจ่ายครบแล้วแต่จะมารับของทีหลัง ให้เลือก \"มารับทีหลัง\" ก่อนกดชำระ (คู่มือ \"รอลูกค้ามารับของ\")", "If they paid in full but collect later, choose \"Pick up later\" before Pay (see \"Pickups\").", "若已付清但稍后取货，请在收款前选择“稍后取货”（见“待取货”）。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 4) ส่วนลด
  // ------------------------------------------------------------------
  {
    id: "pos-discount",
    group: "pos",
    title: ["ให้ส่วนลดในบิล", "Discounts", "账单折扣"],
    summary: ["ลำดับการใช้ส่วนลด: โปรที่ตั้งไว้ → คูปอง → ส่วนลดรายการ/ท้ายบิลตามสิทธิ์ · เพดานสิทธิ์และการขออนุมัติด้วย PIN · ลดซ้ำชั้น", "Discount order: preset promos → coupons → manual item/bill discounts within your limit · limits and PIN approval · stacked discounts", "折扣顺序：预设促销 → 优惠券 → 权限内的单品/整单手动折扣 · 权限上限与 PIN 审批 · 叠加折扣"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 5,
    perm: "pos.discount",
    steps: [
      {
        title: ["ส่วนลดมี 4 แบบ ใช้ตามลำดับนี้", "Four kinds of discount, in this order", "四种折扣，按此顺序使用"],
        body: ["1) โปรรายสินค้าที่หลังบ้านตั้งไว้ — ระบบใส่ให้และคิดยอดเอง (เอาออกได้)\n2) โปร/คูปองทั้งบิล — 1 ใบต่อบิล\n3) ส่วนลดรายการ (กดเอง) — ลดเฉพาะบรรทัดนั้น\n4) ส่วนลดท้ายบิล (กดเอง) — ลดทั้งบิล\nใช้ 1–2 ก่อนเสมอ เพราะผ่านการอนุมัติแล้วและรายงานแยกแคมเปญได้ชัด 3–4 ใช้ตามเพดานสิทธิ์ของคุณ", "1) Item promos preset in back office — added and calculated automatically (removable)\n2) Whole-bill promo/coupon — one per bill\n3) Item discount (manual) — that line only\n4) Bill discount (manual) — the whole bill\nAlways try 1–2 first: they're pre-approved and reported per campaign. 3–4 follow your personal limit.", "1) 后台预设的商品促销 — 系统自动使用并计算（可移除）\n2) 整单促销/优惠券 — 每单一张\n3) 单品折扣（手动）— 仅该行\n4) 整单折扣（手动）— 整张单\n优先用 1–2：已获批且可按活动统计；3–4 受个人权限上限限制。"],
      },
      {
        target: "pos-promo",
        title: ["โปรแนะนำและแคมเปญ", "Suggested promos and campaigns", "推荐优惠与活动"],
        body: ["การ์ด \"แนะนำ\" = โปรทั้งบิลที่ลดได้มากที่สุดกับตะกร้านี้ กด \"ใช้เลย\"\n\"เลือกโปร\" เปิดการ์ดคูปอง: แท็บ \"ใช้ได้กับบิลนี้\" กดใช้ได้ · แท็บ \"โค้ดทั้งหมด\" ดูเงื่อนไขอย่างเดียว\nการ์ดบอกขั้นต่ำ ยอดสูงสุดที่ลด สิทธิ์ที่เหลือ และกลุ่มลูกค้าที่ใช้ได้", "\"Suggested\" = the whole-bill promo that saves the most on this cart; tap Apply.\n\"Promotions\" opens coupon cards: \"Usable now\" can be applied · \"All codes\" is view-only.\nCards show minimum spend, max discount, uses left and eligible segment.", "“推荐”= 本购物车最省的整单优惠，点“使用”。\n“选择优惠”打开优惠卡：“可用”页可直接使用 · “全部”页仅查看。\n卡片显示门槛、最高减免、剩余次数及适用客群。"],
        tip: ["การ์ด \"แนะนำ\" คิดจากตะกร้าตอนนี้ — เพิ่ม/ลดสินค้าแล้วโปรที่แนะนำอาจเปลี่ยน ดูอีกครั้งก่อนกดชำระ", "The \"Suggested\" card is based on the current cart — adding or removing items can change it, so look again before Pay.", "“推荐”卡按当前购物车计算 — 增减商品后可能变化，收款前再看一次。"],
      },
      {
        target: "pos-coupon",
        action: "input",
        expect: { pattern: "^[A-Z0-9-]{3,}$", example: ["SAVE10", "SAVE10", "SAVE10"] },
        title: ["ฝึกพิมพ์รหัสคูปอง", "Practice typing a coupon code", "练习输入优惠券码"],
        body: ["ลองพิมพ์รหัสคูปองตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) (ระบบแปลงเป็นตัวพิมพ์ใหญ่ให้) — แค่พิมพ์ยังไม่ใช้คูปอง ต้องกด \"ใช้\" หรือ Enter\nถ้าเป็นรหัสโปรรายสินค้า ระบบจะใส่ให้ที่บรรทัดสินค้าแทน ถ้าใช้ไม่ได้จะขึ้นเหตุผลสีแดงใต้ช่อง เช่น ยอดไม่ถึงขั้นต่ำ ไม่อยู่ในช่วงเวลา ใช้ครบแล้ว หรือต้องเลือกลูกค้าสมาชิกก่อน", "Type a sample code (it's uppercased for you). Typing alone doesn't apply it — press \"Apply\" or Enter.\nAn item-promo code is applied on the item line instead. If not usable, a red reason shows below: below minimum, out of period, used up, or member required.", "输入示例券码（自动转大写）。仅输入不会使用，需点“使用”或回车。\n若是商品促销码，会改为套用到商品行。不可用时下方显示红色原因：未达门槛、不在时段、已用完或需先选会员。"],
        tip: ["พิมพ์ตัวเล็กก็ได้ ระบบแปลงเป็นตัวใหญ่ให้ · คูปองที่ต้องเป็นสมาชิก ให้ผูกลูกค้าก่อนกด \"ใช้\" ไม่งั้นจะขึ้นเหตุผลสีแดง", "Lowercase is fine — it's converted to uppercase. For member-only coupons, link the customer before Apply or you'll get a red reason.", "小写也可以，系统自动转大写。会员专属券请先绑定客户再点“使用”，否则会显示红色原因。"],
      },
      {
        target: "pos-line-discount",
        action: "click",
        title: ["ส่วนลดรายการ: แท็บ \"ส่วนลดที่ตั้งไว้\"", "Item discount: \"Preset discounts\" tab", "单品折扣：“预设折扣”页"],
        body: ["โปรที่ผูกกับสินค้า ระบบใส่ให้เองทันทีที่สินค้าเข้าตะกร้า (เลือกตัวที่ลดมากสุด) ไม่ใช้กด \"เอาออก\" ที่แถบเขียว เปลี่ยนใจกด \"ใส่กลับ\"\nเลือกโปรอื่น: กดปุ่ม % ที่บรรทัด (จุดสีม่วง = มีส่วนลดที่ยังไม่ได้ใช้ เช่น โปรเฉพาะกลุ่มลูกค้า) หน้าต่างจะเปิดแท็บ \"ส่วนลดที่ตั้งไว้\" ก่อน กด \"ใช้ −…\" ได้เลย หรือ \"เปลี่ยนมาใช้\" ถ้าจะสลับโปร\nใช้แล้วบรรทัดจะมีแถบเขียว \"โปร: … · เอาออก\"\nลองกดปุ่ม % ที่บรรทัดสินค้า (ต้องมีสินค้าในตะกร้าก่อน) — ถ้าหน้าต่างเปิดที่แท็บ \"ส่วนลดที่ตั้งไว้\" ให้แตะ \"กำหนดเอง\" เพื่อไปขั้นถัดไป", "Promos tied to a product are added automatically when it enters the cart (the best one). Don't want it? Tap \"Remove\" on the green bar; \"add back\" restores it.\nTo pick another: tap % on the line (purple dot = an unused preset discount, e.g. one for a customer segment). The window opens on \"Preset discounts\" — tap \"Apply −…\" or \"Switch\" to change promo.\nOnce applied, the line shows a green \"Promo: … · Remove\" bar.\nTap the % button on a cart line (the cart needs an item first) — if the window opens on \"Preset discounts\", tap \"Custom\" for the next step.", "绑定商品的优惠会在加入购物车时自动使用（取最优惠的一项）。不用可点绿色条的“移除”，改主意点“放回”。\n选择其他优惠：点行上的 %（紫点 = 有未使用的预设折扣，如限定客群），窗口先打开“预设折扣”页，点“使用 −…”，或“切换”更换优惠。\n使用后该行出现绿色“优惠：… · 移除”条。\n点购物车行上的 % 按钮（需先有商品）— 若窗口停在“预设折扣”，点“自定义”进入下一步。"],
        tip: ["ปุ่ม % จะเห็นเมื่อมีสินค้าในตะกร้าแล้ว และกดไม่ได้ถ้าคุณไม่มีสิทธิ์ให้ส่วนลดเลยและไม่มีโปรให้สินค้านั้น", "The % button appears once the cart has items; it's disabled if you have no discount right and no promo exists for the item.", "购物车有商品才出现 % 按钮；若您无折扣权限且该商品无促销，则不可点。"],
      },
      {
        target: "pos-discount-input",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d+)?$", example: ["5", "5", "5"] },
        title: ["แท็บ \"กำหนดเอง\": ฝึกกรอกส่วนลด", "\"Custom\" tab: practice a discount", "“自定义”页：练习输入折扣"],
        body: ["เลือก % หรือ ฿ แล้วลองพิมพ์ตัวเลข (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) (หรือกดปุ่มลัด 3/5/10/15% · 50/100/200/500) กล่องด้านล่างคำนวณ ยอดก่อนลด → ส่วนลด (เท่ากับกี่ %) → ยอดหลังลด ให้ดูก่อน\nการพิมพ์ยังไม่ใส่ส่วนลด — ต้องกด \"ใช้\" (ส่วนลดเป็นบาทเกินยอดสินค้าไม่ได้) ถ้าแค่ฝึก กดปิดหน้าต่าง", "Choose % or amount and type a number (or quick buttons 3/5/10/15% · 50/100/200/500). The box shows before → discount (as %) → after.\nTyping doesn't apply it — press \"Apply\" (an amount can't exceed the line). If practising, just close the window.", "选择 % 或金额后输入数字（或快捷键 3/5/10/15% · 50/100/200/500），下方显示折前 → 折扣（折合 %）→ 折后。\n输入不会生效，需点“应用”（金额不能超过商品金额）。练习时直接关闭窗口。"],
        tip: ["ปุ่มลัด 3/5/10/15% หรือ 50–500 บาท เร็วกว่าและพิมพ์ผิดน้อยกว่า · ลองพิมพ์ 15 ดูว่าปุ่มเปลี่ยนเป็น \"ขออนุมัติ\" ไหม จะรู้เพดานสิทธิ์ของตัวเอง", "Quick buttons (3/5/10/15% or 50-500 baht) are faster and avoid typos. Try 15 to see whether the button turns into an approval request — that shows your limit.", "快捷按钮（3/5/10/15% 或 50-500 泰铢）更快也不易输错。试输 15，看按钮是否变为申请审批，就知道自己的上限。"],
      },
      {
        title: ["เพดานสิทธิ์ส่วนลด", "Your discount limit", "折扣权限上限"],
        body: ["ค่าเริ่มต้น: พนักงาน 5% · หัวหน้า 10% · ผู้จัดการ 20% (เจ้าของปรับรายคนได้ในหน้าสิทธิ์)\nกรอกเกินเพดาน → ขึ้นเตือน \"เกินสิทธิ์ของคุณ (…%) — ต้องให้หัวหน้าอนุมัติ\" และปุ่มเปลี่ยนเป็น \"ขออนุมัติ\"\nระดับคนอนุมัติตามขนาดส่วนลด: ไม่เกิน 10% = หัวหน้าขึ้นไป · ไม่เกิน 20% = ผู้จัดการขึ้นไป · เกิน 20% = ระดับ HQ", "Defaults: staff 5% · supervisor 10% · manager 20% (owners can override per person in Permissions).\nAbove your limit → \"Exceeds your limit (…%) — supervisor approval required\" and the button becomes \"Approval\".\nApprover level by size: up to 10% = supervisor+ · up to 20% = manager+ · over 20% = HQ.", "默认：员工 5% · 主管 10% · 经理 20%（店主可在权限页按人调整）。\n超出上限 → 提示“超出您的权限（…%）— 需主管审批”，按钮变为“审批”。\n审批人级别按折扣大小：≤10% = 主管及以上 · ≤20% = 经理及以上 · >20% = 总部。"],
        tip: ["ส่วนลดเป็นบาทก็ถูกแปลงเป็น % เพื่อเทียบเพดาน — ลด 500 บาทจากของ 4,000 = 12.5%", "Amount discounts are converted to % for the limit check — 500 off a 4,000 item = 12.5%.", "金额折扣也会换算成 % 比较 — 4,000 的商品减 500 = 12.5%。"],
      },
      {
        target: "pos-approval",
        title: ["หน้าขออนุมัติ: หัวหน้ากรอก PIN เอง", "Approval: the supervisor enters their own PIN", "审批：由主管本人输入 PIN"],
        body: ["หน้าต่างบอกเหตุผล (เช่น ส่วนลด 12.5% เกินสิทธิ์ (5%)) และระดับที่ต้องใช้ ให้เลือกชื่อผู้อนุมัติ (เฉพาะคนในสาขาที่ระดับถึง และไม่ใช่ตัวคุณเอง) แล้วให้ \"เจ้าตัว\" กด PIN 4–6 หลัก → อนุมัติ ส่วนลดจึงเข้าบิล\nไม่มีผู้มีสิทธิ์ในสาขา → ขึ้นให้ติดต่อ HQ", "It shows the reason (e.g. 12.5% exceeds limit (5%)) and the required level. Pick the approver (only eligible people at this branch, never yourself), then they enter their 4–6 digit PIN → Approve; only then is the discount applied.\nNo eligible approver here → contact HQ.", "窗口显示原因（如 12.5% 超出权限 (5%)）和所需级别。选择审批人（仅本店级别足够者，不能是自己），由其本人输入 4–6 位 PIN → 批准后折扣才生效。\n本店无可审批人 → 联系总部。"],
        tip: ["ห้ามกด PIN ของหัวหน้าแทน แม้ได้รับอนุญาตทางวาจา — ระบบบันทึกชื่อผู้อนุมัติ ยอด และเวลาไว้ตรวจย้อน", "Never type a supervisor's PIN for them, even with verbal OK — the approver, amount and time are logged.", "即使口头同意也不能代输主管 PIN — 系统记录审批人、金额和时间以备追溯。"],
      },
      {
        target: "pos-bill-discount",
        title: ["ส่วนลดท้ายบิล", "Bill discount", "整单折扣"],
        body: ["กดแถว \"ส่วนลดท้ายบิล\" ลดทั้งบิลเป็น % หรือบาท ฐานคำนวณ = ยอดหลังหักส่วนลดรายการแล้ว\nเพดานสิทธิ์และการขออนุมัติใช้กติกาเดียวกับส่วนลดรายการ · กด \"รีเซ็ต\" เพื่อเอาส่วนลดออก", "Tap the \"Bill discount\" row to discount the whole bill by % or amount; the base is the total after item discounts.\nSame limit/approval rules as item discounts · \"Reset\" removes it.", "点“整单折扣”行，可按 % 或金额折整单，基数为扣除单品折扣后的金额。\n权限与审批规则同单品折扣 · 点“重置”取消。"],
        tip: ["จะลดเฉพาะชิ้นเดียว ใช้ส่วนลดรายการแทน — รายงานจะบอกได้ว่าลดที่สินค้าไหน · ส่วนลดท้ายบิลคิดหลังหักส่วนลดรายการแล้ว", "To discount one item only, use an item discount — reports then show which product was discounted. The bill discount is calculated after item discounts.", "只给单件打折请用单品折扣 — 报表才能看出折在哪件商品。整单折扣在单品折扣之后计算。"],
      },
      {
        title: ["ลดซ้ำชั้น — ระบบถามยืนยัน", "Stacked discounts — you'll be asked", "叠加折扣 — 系统会确认"],
        body: ["ระบบเปิดกล่อง \"ยืนยันลดซ้ำ?\" เมื่อ:\n· บรรทัดที่มีโปรอยู่แล้ว แล้วจะใส่ส่วนลดกดเองเพิ่ม (หรือกลับกัน)\n· โปรเดียวกันถูกใช้กับอีกบรรทัดแล้ว\nยืนยันแล้วบรรทัดจะมีป้าย \"ลด 2 ชั้น\" — ใช้เมื่อได้รับอนุญาตจริงเท่านั้น", "A \"Confirm double discount?\" box appears when:\n· a line already has a promo and you add a manual discount (or vice versa)\n· the same promo is already used on another line\nConfirmed lines get a \"2 discounts\" tag — only do it when actually authorised.", "以下情况会弹出“确认重复折扣？”：\n· 已有促销的行再加手动折扣（或反之）\n· 同一促销已用于另一行\n确认后该行显示“双重折扣”标签 — 仅在确有授权时使用。"],
        tip: ["เห็นป้าย \"ลด 2 ชั้น\" ที่ไม่ได้ตั้งใจ ให้เอาส่วนลดกดเองออก — สินค้านั้นได้โปรอยู่แล้ว", "See an unintended \"2 discounts\" tag? Remove your manual discount — the item already has a promo.", "出现非故意的“叠加 2 层”标签？移除手动折扣 — 该商品已有优惠。"],
      },
      {
        target: "pos-totals",
        title: ["ตรวจส่วนลดแยกแถวในสรุปยอด", "Check each discount row", "核对汇总中的各项折扣"],
        body: ["สรุปยอดแยกให้เห็น: ส่วนลดรายการ · โปรรายสินค้า · ส่วนลดท้ายบิล · คูปอง · ใช้แต้ม — ตัวเลขแดงทั้งหมดคือสิ่งที่ลดไป แจ้งยอดสุทธิให้ลูกค้าก่อนรับเงิน", "The totals split out item discounts · item promos · bill discount · coupon · points — every red figure is a reduction. Tell the customer the net before payment.", "汇总分别显示单品折扣 · 商品优惠 · 整单折扣 · 优惠券 · 积分，红色数字均为减免。收款前告知顾客实付金额。"],
        tip: ["เทียบยอดกับราคาที่ลูกค้าเห็นบนป้าย — ถ้าต่างกันมาก ไล่ดูทีละแถวสีแดงว่ามาจากส่วนลดไหนก่อนกดชำระ", "Compare with the price the customer saw on the tag — if it's far off, trace each red row to its discount before Pay.", "与顾客看到的标价对比 — 差别大时，收款前逐行查看红色折扣来源。"],
      },
      {
        title: ["พร้อมให้ส่วนลดแล้ว", "Ready to discount", "可以开始打折了"],
        body: ["ตอนกดชำระ ถ้ามีส่วนลดที่ตั้งไว้แต่ระบบใส่ให้เองไม่ได้และยังไม่ใช้ ระบบจะถาม \"มีส่วนลดที่ยังไม่ได้ใช้\" — เลือก \"กลับไปใช้ส่วนลด\" ถ้าลูกค้าควรได้\nข้อผิดพลาดที่พบบ่อย: ให้ส่วนลดกดเองทั้งที่มีโปรตั้งไว้ · ลืมว่าคูปองทั้งบิลใช้ได้ใบเดียว · ใช้ PIN คนอื่น", "At Pay, preset discounts that could not be added automatically and are unused trigger \"Unused preset discounts\" — choose \"Go back\" if the customer should get them.\nCommon mistakes: manual discount when a preset promo exists · forgetting only one whole-bill coupon per bill · using someone else's PIN.", "收款时若有无法自动使用且未用的预设折扣，会提示“有未使用的折扣”— 顾客应享受时选“返回使用”。\n常见错误：有预设促销却手动打折 · 忘记整单券每单仅一张 · 使用他人 PIN。"],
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
        body: ["3 ปุ่มนี้คือ: พักบิล (หรือกด F4) · ลิ้นชัก = เปิดลิ้นชักเงิน (ต้องมีสิทธิ์) · ล้าง = ล้างตะกร้า (ระบบถามยืนยันก่อน)\nตอนตะกร้าว่าง บิลที่พักไว้จะแสดงในตะกร้าให้กด \"ขายต่อ\" ได้เลย\nบิลที่พักจะใช้ชื่อลูกค้า หรือจำนวนรายการ+ยอด เป็นชื่อเรียก", "These are: Hold (or F4) · Drawer = open cash drawer (permission needed) · Clear = empty the cart (asks first).\nWhen the cart is empty, held bills are listed there — tap \"Resume\".\nHeld bills are labelled by customer name or item count + total.", "依次为：挂单（或 F4）· 钱箱=打开钱箱（需权限）· 清空=清空购物车（会先确认）。\n购物车为空时会直接列出挂单，点“继续”即可。\n挂单以客户名或件数+金额命名。"],
        tip: ["ถังขยะล้างทั้งตะกร้าทันที — ถ้าลูกค้าแค่ยังไม่พร้อม ใช้ปุ่มพักแทน · ปุ่มพัก/ถังขยะกดได้เมื่อมีสินค้าในตะกร้า · โหมดพาทำ: การพักบิลถูกจำลอง ไม่เก็บลงเครื่องจริง", "Trash clears the whole cart at once — if the customer just isn't ready, hold instead. Both need items in the cart. Practice mode: holding is simulated and not stored.", "垃圾桶会立即清空整车 — 顾客只是没准备好就用挂单。两者都需购物车有商品。练习模式：挂单仅模拟，不会保存。"],
      },
      {
        target: "pos-hold-list",
        action: "click",
        title: ["ดูบิลที่พักไว้", "See held bills", "查看挂单"],
        body: ["ตัวเลขบนปุ่มนี้ = จำนวนบิลที่พักอยู่ กดเพื่อเลือกบิลแล้วกด \"เรียกคืน\" ตะกร้าจะกลับมาเหมือนเดิม\nลองกดปุ่มนี้เพื่อเปิดรายการบิลที่พัก", "The number shows how many bills are on hold. Tap, pick one and \"Resume\" — the cart comes back as it was.\nTap it to open the held-bill list.", "按钮上的数字为挂单数量。点击后选中并「取回」，购物车恢复原样。\n点它打开挂单列表。"],
        tip: ["บิลที่พักเก็บอยู่ในเครื่องนี้ ไม่ได้จองสต๊อก — ถ้าพักนาน ของอาจถูกขายไปก่อน", "Held bills live on this device and don't reserve stock — items may sell out if held too long.", "挂单保存在本机且不占库存 — 挂太久商品可能被卖掉。"],
      },
      {
        path: "/pos/holds",
        target: "pos-hold-resume",
        action: "click",
        title: ["หน้า “พักบิล” แบบตาราง", "The Held orders grid", "「挂单」表格"],
        body: ["มุมมอง “พักตะกร้าทั่วไป” แสดงกล่องสรุป (บิลที่พัก · มูลค่ารอขาย · ค้างเกิน 24 ชม.) และตาราง: อายุ · ชื่อบิล · ลูกค้า · สินค้า · ชิ้น · ขาดอะไร · ยอด · พักเมื่อ\nป้ายอายุเปลี่ยนสี: เกิน 4 ชม. = ส้ม · เกิน 24 ชม. = แดง · คอลัมน์ “ขาดอะไร” บอกสิ่งที่ต้องทำต่อ เช่น ยังไม่ระบุลูกค้า / ยังไม่รับเงิน — รับที่หน้าขาย\nกด “เรียกกลับมาขาย” ระบบพาไปหน้าขายพร้อมตะกร้านั้น · ถังขยะ = ลบ (กดยืนยันอีกครั้ง)", "The “Held carts” view shows summary tiles (held bills · value waiting · over 24h) and a grid: age · label · customer · items · qty · missing · total · held at.\nAge chips change colour: over 4h = amber · over 24h = red · the “Missing” column says what's left, e.g. no customer yet / not paid — take payment at the sell screen.\nTap “Resume sale” to jump to the sell screen with that cart · bin = delete (tap again to confirm).", "「挂单购物车」视图显示汇总块（挂单数 · 待售金额 · 超过 24 小时）及表格：时长 · 名称 · 客户 · 商品 · 件数 · 缺少 · 金额 · 挂单于。\n时长标签变色：超过 4 小时 = 橙 · 超过 24 小时 = 红 ·「缺少」列说明还差什么，例如未指定客户 / 未收款 — 在销售页收款。\n点「恢复销售」跳回销售页并恢复该购物车 · 垃圾桶 = 删除（再点一次确认）。"],
        tip: ["ถ้าตะกร้าหน้าขายมีของค้างอยู่ ปุ่มจะเปลี่ยนเป็น “ยืนยันแทนที่” — กดอีกครั้งเพื่อแทนที่ หรือกลับไปพักตะกร้านั้นก่อน · บิลที่พักเก็บในเครื่องนี้และไม่กันสต๊อก · ระบบจริงมีมุมมอง “ขายก่อน · รอปิดบิล” แยกต่างหาก", "If the sell cart already has items, the button becomes “Replace cart” — tap again to replace, or go back and hold that cart first · held carts live on this device and don't reserve stock · live mode also has a separate “Sell now · close later” view.", "若销售页购物车已有商品，按钮会变成「确认替换」——再点一次替换，或先回去把该购物车挂单 · 挂单只存本机且不预留库存 · 正式系统另有「先售 · 待结单」视图。"],
      },
      {
        path: "/pos/sell",
        target: "pos-later-options",
        title: ["จ่ายแล้ว แต่รับของทีหลัง", "Paid now, collect later", "已付款，稍后取货"],
        body: ["เลือก \"มารับทีหลัง\" (ใส่วันนัดรับได้) ก่อนกดชำระเงิน บิลปิดตามปกติ และของจะไปอยู่ในเมนู \"รอรับของ\" จนกว่าลูกค้ามารับ\nถ้ามีของที่จองไว้ จะมีปุ่ม \"ออเดอร์จอง\" ให้ดู/ส่งมอบ", "Choose \"Pick up later\" (optionally a date) before paying. The bill closes normally and items wait in \"Pickups\" until collected.\nWhen there are reserved orders, a \"Reserved\" button appears here to view or deliver them.", "收款前选择「稍后取货」（可选日期）。单据正常结单，商品进入「待取货」直到顾客取走。\n有预留商品时，此处会出现「预留单」按钮供查看/交付。"],
        tip: ["\"พักบิล\" = ยังไม่จ่าย · \"รับของทีหลัง\" = จ่ายครบแล้ว — อย่าใช้พักบิลแทนการรับเงินล่วงหน้า", "\"Hold\" = not paid yet; \"pick up later\" = fully paid. Don't use hold as a way to take payment in advance.", "“挂单”= 尚未付款；“稍后取货”= 已全额付款。不要用挂单来预收款。"],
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
    title: ["คืนสินค้า / ยกเลิกบิล", "Returns & voids", "退货 / 作废"],
    summary: ["ยกเลิกทั้งบิล vs คืน/เปลี่ยน/เคลม · 3 ขั้น: หาบิล (QR/เลขบิล/เบอร์/สแกน SN) → เลือกชิ้น (สแกน SN · สภาพ · รูป · เหตุผล) → เลือกผล · เปลี่ยนสินค้าเป็นรายการเดียวที่ผูกบิลใหม่ ลูกค้าจ่ายแค่ส่วนต่าง · การอนุมัติ", "Void vs return/exchange/claim · 3 steps: find bill (QR/no./phone/scan SN) → pick units (scan SN · condition · photo · reason) → outcome · an exchange is one linked transaction, the customer pays only the difference · approvals", "整单作废与退/换/保修 · 3步：找单据（二维码/单号/电话/扫SN）→ 选商品（扫SN·状况·照片·原因）→ 选结果 · 换货为关联新单的一笔交易，顾客只付差价 · 审批"],
    pages: ["/pos/orders", "/pos/returns"],
    start: "/pos/orders",
    minutes: 6,
    perm: "return.create",
    steps: [
      {
        title: ["ยกเลิก หรือ คืน — เลือกให้ถูกก่อน", "Void or return — choose correctly first", "作废还是退货 — 先选对"],
        body: ["· ยกเลิกบิล = บิลนั้นไม่ควรเกิดขึ้นเลย (เช่น ออกบิลผิด ผูกผิดสาขา ลูกค้ายกเลิกทันที) → คืนทุกชิ้นพร้อมกัน\n· คืน/เปลี่ยน/เคลม = ลูกค้านำบางชิ้นหรือทั้งหมดกลับมาภายหลัง เพื่อคืนเงิน เปลี่ยนรุ่น หรือเคลมประกัน\nทั้งสองแบบต้องเริ่มจาก \"บิลเดิม\" เสมอ — ห้ามคืนโดยไม่มีบิลอ้างอิง", "· Void = the bill should never have happened (wrong bill, wrong branch, instant cancellation) → everything reversed at once\n· Return/exchange/claim = the customer brings some or all items back later for a refund, a different model or a warranty claim\nBoth always start from the original bill — never return without one.", "· 作废 = 这张单本不该发生（开错单、门店选错、顾客当场取消）→ 全部一次冲回\n· 退/换/保修 = 顾客之后带回部分或全部商品，退款、换型号或保修\n两种都必须从“原单”开始 — 没有原单不能退。"],
      },
      {
        target: "pos-orders-kpi",
        title: ["หน้า “รายการบิล” โดยย่อ", "The Orders page at a glance", "「账单列表」概览"],
        body: ["แถบตัวเลขบนสุด: ยอดขายสุทธิ (พร้อม % เทียบช่วงก่อนหน้า เช่น เมื่อวาน ณ เวลานี้) · บิล (ชิ้น/บิล) · เฉลี่ยต่อบิล · ยกเลิก / คืน · รับเงินด้วย (แถบสัดส่วนเงินสด/โอน/บัตร …)\nตัวเลขทั้งหมดคิดตามช่วงวันและตัวกรองที่เลือกอยู่ — เปลี่ยนช่วงหรือกดชิปแล้วตัวเลขเปลี่ยนตาม", "The top strip: net sales (with % vs the previous period, e.g. yesterday by now) · bills (items per bill) · average per bill · voids / returns · paid by (a mix bar of cash/transfer/card …).\nEvery figure follows the selected range and filters — change them and the numbers update.", "顶部数字条：净销售额（含与上一时段对比的 %，如昨天同一时间）· 单数（件/单）· 客单价 · 作废 / 退货 · 收款方式（现金/转账/刷卡…比例条）。\n所有数字随所选日期范围和筛选变化。"],
        tip: ["ชิปกรองในแถบตารางมีตัวเลขกำกับ: สถานะ (ทั้งหมด/สำเร็จ/ยกเลิก-คืน/มีปัญหา) · วิธีชำระ · มีลูกค้า/ทั่วไป — กดซ้ำเพื่อยกเลิก หรือกด “ล้าง”", "Table chips show counts: status (all/completed/voided-returned/issues) · payment method · customer/walk-in — tap again to clear, or tap “Clear”.", "表格标签都带数量：状态（全部/已完成/作废退货/有问题）· 付款方式 · 有客户/散客——再点一次取消，或点「清除」。"],
      },
      {
        target: "pos-orders-search",
        action: "input",
        expect: { minLength: 3, example: ["0001", "0001", "0001"] },
        title: ["ฝึกหาบิลเดิม (ค้นหาอัจฉริยะ)", "Practice finding the original bill (smart search)", "练习查找原单（智能搜索）"],
        body: ["ที่หน้า “รายการบิล” ช่องค้นหาช่องเดียวหาได้ทุกอย่าง: เลขบิล · ชื่อลูกค้า/เบอร์โทร · SKU/ชื่อสินค้า · SN · ยอดเงิน · เลขอ้างอิงการชำระ · ชื่อพนักงาน — ลองพิมพ์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nระหว่างค้น ตารางมีคอลัมน์ “พบจาก” บอกว่าแต่ละบิลเจอเพราะอะไร และแถบด้านบนสรุป “พบ n บิล · จาก SN 1 · จากเบอร์โทร 2 …”\nเลือกช่วงได้: วันนี้ / เมื่อวาน / 7 วัน / 30 วัน / กำหนดเอง (ไอคอนปฏิทิน)", "On the Orders page one search box finds everything: bill no. · customer name/phone · SKU/product · SN · amount · payment ref · staff name — try typing (optional — press Next for a sample).\nWhile searching, a “Matched by” column shows why each bill matched, and the bar above sums up “n bill(s) found · by SN 1 · by phone 2 …”.\nRanges: Today / Yesterday / 7 days / 30 days / Custom (calendar icon).", "在「账单列表」一个搜索框即可查找全部：单号 · 客户姓名/电话 · SKU/商品名 · SN · 金额 · 支付参考号 · 员工姓名——试着输入（非必填——点下一步填入示例）。\n搜索时表格出现「匹配」列说明每张单据为何命中，上方汇总「找到 n 张 · 按 SN 1 · 按电话 2 …」。\n范围：今天 / 昨天 / 7 天 / 30 天 / 自定义（日历图标）。"],
        tip: ["กด / ที่คีย์บอร์ดเพื่อไปช่องค้นหาทันที · ถ้าขึ้น “+ อีก n บิลนอกช่วงนี้” ให้กดเพื่อขยายช่วงวันอัตโนมัติ · ลูกค้าจำเลขบิลไม่ได้ ให้ยิง SN จากกล่อง หรือพิมพ์ 4 ตัวท้ายเบอร์โทร", "Press / to jump to the search box · if “+ n more outside this range” appears, tap it to widen the range · customer forgot the bill no.? Scan the SN on the box or type the last 4 phone digits.", "按 / 键直接跳到搜索框 · 出现「+ 范围外另有 n 张」时点击即可自动扩大日期范围 · 顾客记不得单号？扫包装上的 SN 或输入电话后 4 位。"],
      },
      {
        target: "pos-order-row",
        action: "click",
        title: ["เปิดบิล", "Open the bill", "打开账单"],
        body: ["กดเลขบิลสีม่วงเพื่อเปิดรายละเอียด หรือใช้คีย์บอร์ด ↑ ↓ เลือกแถวแล้วกด Enter\nคลิกขวาที่แถว (หรือปุ่ม ⋯) มีเมนูลัด: เปิดรายละเอียด · คัดลอกเลขบิล · พิมพ์ใบเสร็จซ้ำ · คืน / เปลี่ยนสินค้า · ดูที่มาของบิล · ยกเลิกบิล", "Tap the purple bill number to open its details, or use ↑ ↓ to pick a row and press Enter.\nRight-click a row (or ⋯) for shortcuts: open details · copy bill no. · reprint receipt · return / exchange · bill trace · void bill.", "点紫色单号打开详情，或用 ↑ ↓ 选择行后按 Enter。\n右键行（或 ⋯）有快捷菜单：打开详情 · 复制单号 · 补打小票 · 退/换货 · 查看账单来源 · 作废。"],
        tip: ["ไม่เจอบิลในตาราง ให้เปลี่ยนช่วงเป็น “30 วัน” หรือ “กำหนดเอง” และชิปสถานะเป็น “ทั้งหมด” · กด “แยกตามวัน” เพื่อดูบิลเป็นกลุ่มรายวันพร้อมยอดรวมแต่ละวัน", "Not in the table? Set the range to “30 days” or “Custom” and the status chip to “All” · tap “Group by day” to see bills grouped per day with daily totals.", "表格里找不到？把范围改为「30 天」或「自定义」，状态标签选「全部」· 点「按日分组」可按天分组并显示每日合计。"],
      },
      {
        target: "pos-order-body",
        title: ["ตรวจบิลก่อนทำรายการ", "Check the bill before acting", "操作前先核对账单"],
        body: ["แท็บต่าง ๆ ของบิล:\n· ภาพรวม — สถานะ คนขาย ลูกค้า สถานะคลังกลาง/JST และช่องทางที่จ่าย\n· รายการ — สินค้า จำนวน และ SN ของแต่ละชิ้น (ทวน SN กับเครื่องที่ลูกค้านำมา)\n· Timeline / เอกสาร / Audit — ประวัติ เอกสาร และใครทำอะไร", "Bill tabs:\n· Overview — status, salesperson, customer, OneWarehouse/JST status and payment methods\n· Items — products, quantities and each unit's SN (match it with the unit brought back)\n· Timeline / Documents / Audit — history, documents and who did what", "账单各页：\n· 概览 — 状态、销售员、客户、中央仓/JST 状态及付款方式\n· 商品 — 商品、数量及每件 SN（与顾客带回的机器核对）\n· 时间线 / 文档 / 审计 — 历史、单据及操作人"],
        tip: ["SN ของเครื่องที่ลูกค้านำมาไม่ตรงกับในบิล = อาจไม่ใช่เครื่องที่ขายจากบิลนี้ หยุดและแจ้งหัวหน้า", "If the returned unit's SN doesn't match the bill, it may not be the unit sold — stop and tell a supervisor.", "带回机器的 SN 与账单不符 = 可能不是本单售出的机器，暂停并告知主管。"],
      },
      {
        target: "pos-order-void",
        title: ["ยกเลิกทั้งบิล", "Void the whole bill", "作废整单"],
        body: ["กด \"ยกเลิกบิล\" → กรอกเหตุผล (บังคับ ไม่กรอกกดยืนยันไม่ได้) → ยืนยัน\nระบบจริง: ระบบกลางคิดยอดคืนเงินจากบิลจริงให้เอง · คุณมีสิทธิ์อนุมัติ = ยกเลิกทันที · ไม่มีสิทธิ์ = เป็นคำขอรอหัวหน้าที่หน้า \"คืน / เปลี่ยนสินค้า\"\nบิลที่ยกเลิกไม่ถูกลบ ยังอยู่ในระบบพร้อมเหตุผลเพื่อการตรวจสอบ", "Tap \"Void\" → enter a reason (required; Confirm stays disabled without it) → confirm.\nLive system: the central system computes the refund from the real bill · with approval rights it's voided at once · without, it becomes a request for a supervisor on the Returns page.\nVoided bills are never deleted; they stay with the reason for audit.", "点“作废”→ 填写原因（必填，否则无法确认）→ 确认。\n正式系统：中央系统按原单计算退款 · 有审批权限立即作废 · 无权限则成为待主管审批的申请（在“退/换货”页）。\n作废单不会删除，连同原因保留以备审计。"],
        tip: ["ระบบไม่ได้โอนเงินคืนลูกค้าให้ — คืนเงินตามช่องทางที่ร้านกำหนด · บิลที่เข้า JST แล้ว สต๊อกจะกลับหลังทีมคลังกลางทำรับคืนใน JST (ระบบสร้างงานให้)", "The system does not send money back — refund via the shop's process. For bills already in JST, stock returns after the central team receives it in JST (a task is created).", "系统不会自动退款给顾客 — 请按门店流程退款。已进入 JST 的单据，需中央仓在 JST 完成退货入库后库存才恢复（系统会建任务）。"],
      },
      {
        target: "pos-order-return",
        action: "click",
        title: ["คืนบางชิ้น / เปลี่ยน / เคลม", "Return some items / exchange / claim", "部分退货 / 换货 / 保修"],
        body: ["กด \"คืน / เปลี่ยนสินค้า\" ระบบพาไปหน้าคืนสินค้าพร้อมเลขบิลนี้ให้เลย", "Tap \"Returns / exchange\" — you go to the Returns page with this bill number filled in.", "点“退/换货”，跳转到退货页并自动带入此单号。"],
        tip: ["ใช้ปุ่มนี้ดีกว่าพิมพ์เลขบิลเอง — ไม่มีทางพิมพ์เลขผิด และได้บิลที่ตรวจแล้วจริง", "Using this button beats typing the number — no typos, and it's the bill you just checked.", "用这个按钮比手打单号好 — 不会输错，而且就是刚核对过的那张单。"],
      },
      {
        path: "/pos/returns",
        target: "pos-return-steps",
        title: ["คืน / เปลี่ยน 3 ขั้น: หาบิล → เลือกของ → เลือกผล", "3 steps: find bill → pick items → outcome", "3 步：找单据 → 选商品 → 选结果"],
        body: ["แถบด้านบนบอกว่าอยู่ขั้นไหน: ① หาบิล ② เลือกสินค้าที่คืน ③ เลือกผล (คืนเงิน / เปลี่ยนสินค้า / เคลม)\nขั้นที่ผ่านแล้วติ๊กถูก กดย้อนกลับไปแก้ได้ · ปุ่ม “ต่อไป / ยืนยัน” อยู่แถบล่างจอ นิ้วโป้งกดถึง", "The bar shows where you are: ① Find bill ② Pick items ③ Outcome (refund / exchange / claim).\nDone steps are ticked — tap to go back · the Next / Confirm button sits at the bottom, thumb-reachable.", "顶部显示当前步骤：① 找单据 ② 选择退回商品 ③ 选择结果（退款/换货/保修）。\n已完成步骤打勾，可点回修改 · 「下一步/确认」按钮在底部。"],
        tip: ["ปุ่มล่างกดไม่ได้ = ยังขาดอะไรสักอย่าง ข้อความข้างปุ่มบอกว่าขาดอะไร (เช่น “เลือกเหตุผลด้วย”)", "Bottom button disabled? The text beside it says what's missing (e.g. “Pick a reason”).", "底部按钮不可点 = 仍缺少信息，旁边文字会提示。"],
      },
      {
        target: "pos-return-search",
        action: "input",
        expect: { minLength: 3, example: ["0001", "0001", "0001"] },
        title: ["① หาบิล: สแกน QR ใบเสร็จ / เลขบิล / เบอร์ / SN", "① Find the bill: receipt QR / bill no. / phone / SN", "① 找单据：小票二维码/单号/电话/SN"],
        body: ["ช่องเดียวรับได้ทุกอย่าง: ยิง QR ท้ายใบเสร็จ · พิมพ์เลขบิล · เบอร์โทรลูกค้า 10 หลัก · หรือ “สแกน SN ของเครื่องที่ลูกค้าถือมา” ระบบหาบิลที่ขายเครื่องนั้นให้ทันที\nเจอบิลเดียว = ไปขั้น ② เลย · เจอหลายบิล = แตะเลือก", "One box takes everything: scan the receipt QR · type the bill no. · the customer's 10-digit phone · or scan the SN of the unit they brought — the bill that sold it is found instantly.\nOne match goes straight to step ②; several → tap the right one.", "一个输入框全部支持：扫描小票二维码 · 输入单号 · 顾客10位电话 · 或扫描顾客带来商品的SN，立即找到售出单据。\n唯一结果直接进入第②步；多个则点选。"],
        tip: ["ลูกค้าไม่มีใบเสร็จ ให้สแกน SN ที่ตัวเครื่อง — ตรงกว่าเบอร์โทร และกันคืนผิดบิล", "No receipt? Scan the SN on the unit — more exact than a phone number and prevents returning against the wrong bill.", "没有小票？扫描机身SN — 比电话更准确，避免退错单。"],
      },
      {
        target: "pos-return-requests",
        title: ["รายการที่ต้องดำเนินการ", "Items needing action", "待处理事项"],
        body: ["การ์ดด้านบนคือคำขอที่ค้าง: “รออนุมัติ” (หัวหน้ากดอนุมัติ/ปฏิเสธได้ที่นี่) · “อนุมัติแล้ว · รอขายของใหม่” (กด “ขายของใหม่ต่อ” เพื่อไปหน้าขาย) · “รอทำใน JST”", "Cards at the top are open items: “Pending” (supervisors approve/reject here) · “Approved · awaiting sale” (tap “Sell replacement”) · “Awaiting JST”.", "顶部卡片为待处理：「待审批」（主管可在此批准/拒绝）·「已批准·待售新品」（点「结算新品」）·「待JST」。"],
        tip: ["ลูกค้าไม่เอาของใหม่แล้ว → หัวหน้ากด “คืนเงินแทน” ที่การ์ด ระบบคืนเงินเต็มมูลค่าและปิดรายการเปลี่ยน", "Customer no longer wants the replacement → a supervisor taps “Refund instead” to refund in full and close the exchange.", "顾客不要新品 → 主管点「改退款」全额退款并关闭换货。"],
        demo: "pos-returns-requests",
      },
      {
        target: "pos-return-recent",
        title: ["หรือแตะบิลล่าสุด", "Or tap a recent bill", "或点选最近单据"],
        body: ["ไม่ต้องพิมพ์ก็ได้ — แตะการ์ดบิลล่าสุด 7 วันของสาขา ระบบดึงยอดที่คืนไปแล้ว/รออนุมัติล่าสุดจากระบบกลางให้ก่อนเข้าขั้น ②", "No typing needed — tap a recent bill (7 days, this branch). The latest returned/pending quantities are pulled from the server before step ②.", "无需输入 — 点选本店近7天单据，进入第②步前会从服务器获取最新已退/待审数量。"],
      },
      {
        target: "pos-return-scan-sn",
        title: ["② สแกน SN เลือกชิ้นที่คืนจริง", "② Scan the SN of the unit returned", "② 扫描实际退回的SN"],
        body: ["สินค้าที่มี SN: ยิง SN ที่ตัวเครื่องในช่องนี้ ระบบติ๊กชิ้นนั้นในบิลให้เอง (หรือแตะชิป SN ใต้สินค้า)\nSN ที่ไม่อยู่ในบิล หรือคืนไปแล้ว ระบบไม่ให้เลือก", "Items with SN: scan the unit's SN here and that exact unit is ticked on the bill (or tap the SN chip under the item).\nAn SN not on the bill, or already returned, can't be picked.", "有SN的商品：在此扫描机身SN，系统自动勾选该件（或点商品下方SN标签）。\n不在单据或已退的SN无法选择。"],
      },
      {
        target: "pos-return-policy",
        title: ["อายุบิล + นโยบายรับคืนของแบรนด์", "Bill age + brand return policy", "单据天数 + 品牌退货政策"],
        body: ["บนบิลบอก “ซื้อเมื่อ … · ผ่านมา N วัน” และป้ายต่อการกระทำ: “คืนเงินได้ถึง 10/12/69 ✓” (เขียว) · “เกินกำหนด 2 วัน · ต้องอนุมัติ” (เหลือง) · “เกินกำหนด ✕” (แดง = ทำไม่ได้)\nป้าย “ไม่ต้องรออนุมัติ” = แบรนด์ตั้งให้ทำได้ทันที (ค่าเริ่มต้น: เปลี่ยนสินค้า/เคลม) · ข้อความนโยบายของแบรนด์แสดงใต้ป้าย", "The bill shows “Purchased … · N days ago” and a badge per action: “Refund until 10/12 ✓” (green) · “Over by 2 days · needs approval” (amber) · “Over ✕” (red = not allowed).\n“No approval” = the brand allows it immediately (default: exchange/claim) · the brand's policy note appears below.", "单据显示「购买于… · 已过N天」及各操作标签：「退款至 10/12 ✓」（绿）·「超期2天·需审批」（黄）·「超期 ✕」（红=不可）。\n「免审批」= 品牌允许立即办理（默认：换货/保修）· 下方显示品牌说明。"],
        tip: ["ระบบกลางตรวจนโยบายซ้ำทุกครั้งที่ส่ง — แก้วันที่ในเครื่องก็ข้ามไม่ได้", "The server re-checks the policy on every request — changing the device date doesn't bypass it.", "服务器每次都会复核政策。"],
      },
      {
        target: "pos-return-items",
        title: ["แตะสินค้าที่คืน · จำนวน", "Tap returned items · qty", "点选退回商品 · 数量"],
        body: ["แตะแถวสินค้าที่ลูกค้านำมาคืน (หรือ “เลือกทั้งหมด”) · สินค้าไม่มี SN ปรับจำนวนด้วย − / +\nตัวเลขขวาคือ “มูลค่าคืน” ตามที่ลูกค้าจ่ายจริงหลังส่วนลดท้ายบิล · ของแถมมูลค่าคืน 0", "Tap the rows being returned (or “Select all”) · items without SN use − / +.\nThe right-hand figure is the return value actually paid after bill discounts · gifts return at 0.", "点选退回的商品行（或「全选」）· 无SN商品用 −/+ 调整数量。\n右侧为扣除整单折扣后的实付退货额 · 赠品为0。"],
        tip: ["“รออนุมัติ n” ในแถว = มีคำขอคืนชิ้นนั้นค้างอยู่แล้ว อย่าส่งซ้ำ", "“pending n” on a row = that unit already has an open request — don't send again.", "行内「待审批 n」= 已有该件的申请，勿重复提交。"],
      },
      {
        target: "pos-return-condition",
        title: ["สภาพ: ขายต่อได้ / ชำรุด / ไม่ครบกล่อง + รูป", "Condition: resellable / defective / incomplete box + photo", "状况：可再售/损坏/包装不全 + 照片"],
        body: ["แตะสภาพของจริงทุกชิ้น — เฉพาะ “ขายต่อได้” กลับเข้าสต๊อกขาย · “ชำรุด” และ “ไม่ครบกล่อง” เข้าพักตรวจ ขายไม่ได้จนตรวจเสร็จ\nกด “ถ่ายรูป” เก็บหลักฐานสภาพ (ไม่บังคับ) รูปแนบไปกับใบคืน หัวหน้า/หลังบ้านเปิดดูได้", "Tap the real condition of every unit — only “Resellable” goes back to sellable stock; “Defective” and “Incomplete box” go to inspection.\nTap “Photo” to keep evidence (optional); photos attach to the return for supervisors/back office.", "为每件点选实际状况 — 仅「可再售」回到可售库存；「损坏」「包装不全」进入待检。\n点「拍照」留证（可选），照片附在退货单上。"],
        tip: ["อย่าเลือก “ขายต่อได้” ให้ของที่แกะกล่อง/อุปกรณ์ไม่ครบ — ลูกค้าคนต่อไปจะได้ของไม่ครบ", "Never mark opened/incomplete items as resellable — the next customer gets an incomplete product.", "已拆封/缺件不要选「可再售」。"],
      },
      {
        target: "pos-return-reason",
        title: ["เหตุผล + หมายเหตุ", "Reason + note", "原因 + 备注"],
        body: ["แตะเหตุผลที่ตรงความจริง (บังคับ) แล้วพิมพ์อาการ/ตำหนิในหมายเหตุถ้ามี — ใช้ในรายงานหลังบ้าน “เหตุผลยอดฮิต” และช่วยหัวหน้าตัดสินใจ", "Tap the true reason (required) and add symptoms/marks in the note — used in the back-office “Top reasons” and by approvers.", "点选真实原因（必填），备注填写故障/瑕疵 — 用于后台「主要原因」及审批。"],
        tip: ["ลูกค้าเปลี่ยนใจ อย่าเลือก “ชำรุด” เพื่อให้คืนง่าย — รายงานคุณภาพสินค้าจะเพี้ยน", "Don't pick “Defective” for a change of mind — it skews quality reports.", "改主意不要选「损坏」。"],
      },
      {
        target: "pos-return-next",
        action: "click",
        title: ["กด “ต่อไป”", "Tap “Next”", "点「下一步」"],
        body: ["แถบล่างบอกจำนวนชิ้นและมูลค่าคืน · กด “ต่อไป” เพื่อเลือกผล", "The bottom bar shows units and return value · tap “Next” to choose the outcome.", "底部显示件数和退货额 · 点「下一步」选择结果。"],
      },
      {
        target: "pos-return-type",
        title: ["③ เลือกผล: คืนเงิน / เปลี่ยนสินค้า / เคลม", "③ Outcome: refund / exchange / claim", "③ 结果：退款/换货/保修"],
        body: ["· คืนเงิน = คืนตามที่จ่ายจริง เลือกช่องทาง (โอน/พร้อมเพย์/บัตร/เงินสด)\n· เปลี่ยนสินค้า = เลือกของใหม่ ระบบคิดส่วนต่างให้ ลูกค้าจ่ายเพิ่มหรือได้ทอน\n· เคลม = รับของเข้าเคลม ไม่คืนเงิน", "· Refund = what was actually paid, choose the method (transfer/PromptPay/card/cash)\n· Exchange = pick the new item; the difference is calculated — customer pays more or gets change\n· Claim = take in for warranty, no refund", "· 退款 = 按实付退回，选择方式\n· 换货 = 选新品，系统计算差价\n· 保修 = 收件保修，不退款"],
        tip: ["ลูกค้าอยากได้รุ่นอื่น ใช้ “เปลี่ยนสินค้า” อย่าทำคืนเงินแล้วขายใหม่แยก — ระบบจะผูกบิลเดิม ↔ บิลใหม่ และ SN เดิม → SN ใหม่ ให้ตามรอยได้", "Customer wants another model? Use Exchange, not refund + separate sale — the old ↔ new bills and old → new SN stay linked and traceable.", "想换型号请用「换货」，系统会关联新旧单据和新旧SN。"],
      },
      {
        target: "pos-return-over-reason",
        title: ["เกินกำหนด: ต้องมีเหตุผล", "Over the window: reason required", "超期：必须填写原因"],
        body: ["ถ้านโยบายแบรนด์ให้ “ทำได้ถ้ามีเหตุผล + อนุมัติ” จะมีช่องให้พิมพ์เหตุผล (บังคับ) แล้วรายการไปรอหัวหน้าอนุมัติ · ถ้าแบรนด์ตั้ง “ห้ามทำรายการ” ปุ่มนั้นจะกดไม่ได้", "If the brand allows “reason + approval”, a required reason box appears and the request waits for a supervisor · if the brand blocks it, that outcome can't be chosen.", "品牌允许「原因+审批」时需填写原因并等待主管审批；若品牌设为禁止，则无法选择。"],
      },
      {
        target: "pos-return-exchange",
        title: ["เปลี่ยนสินค้า: ของใหม่", "Exchange: the replacement", "换货：新品"],
        body: ["ทางลัด “ตัวใหม่รุ่นเดิม” → สแกน SN ตัวใหม่อย่างเดียวจบ (ระบบจับคู่ SN เดิม → SN ใหม่ให้)\nหรือสแกน SN/บาร์โค้ด หรือพิมพ์ชื่อ/SKU แล้วแตะ — เพิ่มได้หลายชิ้น\nทุกชิ้นถูกตรวจกับระบบกลางทันที: ป้ายเขียว “ขายได้” / แดง = SN อยู่สาขาอื่น ขายไปแล้ว ถูกจอง หรือสต๊อกไม่พอ", "Shortcut “Same model, new unit” → just scan the new SN (old SN → new SN is paired for you).\nOr scan an SN/barcode or type a name/SKU and tap — several items allowed.\nEach item is checked against the server instantly: green “Available” / red = SN at another branch, sold, reserved, or not enough stock.", "快捷「同型号新品」→ 只需扫描新SN（自动配对旧SN→新SN）。\n或扫描SN/条码、输入名称/SKU点选，可多件。\n每件即时核对：绿色「可售」/ 红色 = 在其他门店、已售、被预留或库存不足。"],
        tip: ["ค่าเริ่มต้น: เปลี่ยนสินค้าไม่ต้องรออนุมัติ — ยืนยันแล้วไปขายของใหม่ได้ทันที หลังบ้านทำเอกสาร OA/ใบลดหนี้ตามทีหลัง · ถ้าแบรนด์ตั้งให้ต้องอนุมัติ ระหว่างรอระบบไม่กันของใหม่ไว้", "Default: exchanges need no approval — confirm and sell the replacement right away; the back office handles OA/CN later · if the brand requires approval, the replacement isn't held while waiting.", "默认换货免审批 — 确认后可立即结算新品，后台稍后处理OA/贷项单 · 若品牌需审批，等待期间不预留新品。"],
        demo: "pos-returns-exchange",
      },
      {
        target: "pos-return-form",
        title: ["สรุปก่อนยืนยัน + ส่วนต่าง", "Summary + difference", "确认摘要 + 差价"],
        body: ["การ์ดสรุปแสดง: ของที่คืน (SN/สภาพ) · ของใหม่ · เหตุผล · ตัวเลขใหญ่ = เงินที่ลูกค้าต้องจ่ายเพิ่ม (สีส้ม) หรือได้คืน (สีเขียว)\nของใหม่ถูกกว่า → เลือกช่องทางทอนส่วนต่าง · ระบบกลางคิดยอดจริงอีกครั้งตอนยืนยัน", "The summary shows returned items (SN/condition) · new items · reason · the big number = what the customer pays (orange) or gets back (green).\nCheaper replacement → choose how to refund the difference · the server recalculates on confirm.", "摘要显示：退回商品（SN/状况）· 新品 · 原因 · 大数字 = 顾客补付（橙）或退还（绿）。\n新品更便宜 → 选择差价退还方式 · 服务器确认时重新计算。"],
      },
      {
        target: "pos-return-submit",
        action: "click",
        title: ["ยืนยัน / ส่งขออนุมัติ (ทำรายการจริง)", "Confirm / send for approval (real)", "确认/提交审批（真实）"],
        body: ["มีสิทธิ์อนุมัติ = เสร็จทันที · ไม่มีสิทธิ์ = เป็นคำขอรอหัวหน้า ยังไม่มีเงินหรือสต๊อกขยับ\nเน็ตหลุดระหว่างส่ง → มีแถบ “ส่งอีกครั้ง” ใช้รหัสเดิม ไม่เกิดรายการซ้ำ\nโหมดอธิบาย: ถ้าแค่ฝึก ไม่ต้องกด", "Approver = done immediately · otherwise it becomes a request; no money or stock moves yet.\nConnection dropped while sending → a “Resend” bar reuses the same id, no duplicates.\nExplain mode: if only practising, don't tap.", "有审批权=立即完成 · 否则成为待审申请，资金库存不动。\n发送时断网 → 出现「重发」，用原编号不会重复。\n讲解模式：仅练习请勿点击。"],
      },
      {
        target: "pos-return-done",
        title: ["ผลลัพธ์ + ขั้นต่อไป", "Result + next step", "结果 + 下一步"],
        body: ["จอผลบอกชัด: “อนุมัติแล้ว” (เขียว) หรือ “รออนุมัติ” (เหลือง) + เลข RT และสิ่งที่ต้องทำต่อ\nเปลี่ยนสินค้าที่อนุมัติแล้ว → กด “ไปขายของใหม่ · รับส่วนต่าง” ระบบใส่สินค้า/SN ใหม่ + ลูกค้าเดิมลงตะกร้า และ “เครดิตจากการคืน RT-…” ลงการชำระให้เอง ลูกค้าจ่ายเฉพาะส่วนต่าง", "The result screen says “Approved” (green) or “Pending” (amber) + the RT number and what to do next.\nApproved exchange → tap “Sell replacement · settle difference”: the new items/SN + customer go into the cart and “Return credit RT-…” is applied as a payment — the customer pays only the difference.", "结果页显示「已批准」（绿）或「待审批」（黄）+ RT单号及下一步。\n已批准换货 → 点「去结算新品」：新品/SN与顾客放入购物车，「退货抵扣 RT-…」自动作为付款，顾客只付差价。"],
        demo: "pos-returns-done",
      },
      {
        path: "/pos/sell",
        target: "pos-exchange-banner",
        title: ["หน้าขาย: แถบเปลี่ยนสินค้า", "Sell page: exchange banner", "销售页：换货横幅"],
        body: ["ตะกร้ามีแถบม่วง “กำลังขายสินค้าที่เปลี่ยนให้ลูกค้า” บอก RT · บิลเดิม · เครดิต · ยอดที่ลูกค้าจ่ายเพิ่ม/ได้ทอน\nกดชำระตามปกติ — รายการ “เครดิตจากการคืน” อยู่ในหน้าชำระแล้ว รับเงินแค่ส่วนที่เหลือ บิลใหม่ผูกกับใบคืนอัตโนมัติ", "The cart shows a purple “Selling an exchange replacement” banner with the RT · original bill · credit · amount to collect/refund.\nPay as usual — “Return credit” is already in the payment screen; collect only the rest. The new bill is linked to the return automatically.", "购物车显示紫色「正在销售换货商品」横幅：RT · 原单 · 抵扣 · 需补付/退还金额。\n照常结账 — 付款页已含「退货抵扣」，只收余额，新单自动关联退货单。"],
        tip: ["ของใหม่ถูกกว่าเครดิต = เครดิตจ่ายเต็มบิล ส่วนที่เหลือคืนลูกค้าตามช่องทางที่เลือกไว้ (เงินสดหักจากลิ้นชักกะให้เอง)", "Replacement cheaper than the credit = the credit pays the whole bill; the rest is refunded via the method chosen (cash is deducted from the shift drawer).", "新品低于抵扣 = 抵扣付全单，余额按所选方式退还（现金自动从班次扣除）。"],
        demo: "pos-returns-banner",
      },
      {
        title: ["ตามรอยได้ทุกที่", "Traceable everywhere", "处处可追溯"],
        body: ["· ที่มาของบิล (ปุ่มแผนภาพ) บิลเดิมแสดง RT → บิลใหม่ · บิลใหม่แสดง “เปลี่ยนสินค้าจาก RT-… บิลเดิม …”\n· ตามรอย SN: “คืนจากบิล X → เปลี่ยนเป็น SN Y (บิล Z)”\n· สมุดสต๊อก: รับคืน/ขายเปลี่ยนมีเลข RT กำกับ · บิลที่มีใบกำกับเต็มรูป ระบบออกใบลดหนี้ให้อัตโนมัติ", "· Order trace: the original bill shows RT → new bill; the new bill shows “Exchange from RT-… original bill …”\n· SN trace: “Returned from bill X → exchanged for SN Y (bill Z)”\n· Stock ledger: return/exchange lines carry the RT number · bills with a full tax invoice get a credit note automatically", "· 单据来源：原单显示 RT → 新单；新单显示「换货自 RT-…」\n· SN 追踪：「从单据X退回 → 换为SN Y（单据Z）」\n· 库存流水：退货/换货带 RT 单号 · 有正式发票的单据自动开贷项通知单"],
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
        action: "click",
        title: ["กด \"เปิดกะ\"", "Tap \"Open shift\"", "点「开班」"],
        body: ["ระบบออกเลขกะ แล้วพาไปหน้าขายทันที\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "A shift number is issued and you're taken to the sell screen.\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "系统生成班次号并跳转到销售页。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["เลือกเพื่อนร่วมกะให้ครบก่อนกด — ระบบแยกยอดขายรายคนจากรายชื่อนี้", "Select every teammate before tapping — per-person sales are split using this list.", "点之前先选齐同班同事 — 系统按此名单拆分个人业绩。"],
      },
      {
        target: "pos-shift-summary",
        title: ["สรุปกะระหว่างวัน", "Shift summary", "班次汇总"],
        body: ["เมื่อเปิดกะแล้ว หน้านี้แสดงยอดขายรวม จำนวนบิล เงินสด และเงินสดที่ควรมีในลิ้นชัก พร้อมรายการบิลล่าสุดของกะ", "Once open, see total sales, bill count, cash and expected cash in the drawer, plus recent bills.", "开班后显示总销售额、单数、现金及钱箱应有现金，以及本班最近单据。"],
        tip: ["\"เงินสดที่ควรมี\" = เงินตั้งต้น + เงินสดจากการขาย — แวะดูระหว่างวันจะได้ไม่ตกใจตอนนับปิดกะ", "\"Expected cash\" = opening float + cash sales — glance at it during the day so closing holds no surprises.", "“应有现金”= 备用金 + 现金销售 — 白天看一眼，交班点钱时心里有数。"],
      },
      {
        target: "pos-shift-close",
        action: "click",
        title: ["ปิดกะ", "Close the shift", "交班"],
        body: ["เมื่อหมดกะ กด \"ปิดกะ\" เพื่อเปิดหน้าสรุปและนับเงิน", "At the end, tap \"Close shift\" to open the count screen.", "下班时点「交班」打开汇总与点钱界面。"],
        tip: ["ก่อนปิดกะ เคลียร์บิลที่พักไว้และรายการรับชำระที่ค้างให้เรียบร้อย — ส่งต่อกะถัดไปแบบไม่มีงานค้าง", "Before closing, clear held bills and pending payments so the next shift starts clean.", "交班前先处理挂单和未完成的收款，让下一班干净接手。"],
      },
      {
        target: "pos-shift-counted",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d{1,2})?$", example: ["5000", "5000", "5000"] },
        title: ["กรอกเงินสดที่นับได้", "Enter counted cash", "填写实点现金"],
        body: ["นับเงินในลิ้นชักจริงแล้วกรอก (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ระบบเทียบกับ \"เงินสดที่ควรมี\" (เงินตั้งต้น + เงินสดจากการขาย) และโชว์ส่วนต่างทันที\nสีแดง = ขาด · สีเขียว = ตรง/เกิน แล้วกด \"ปิดกะ\" ยืนยัน", "Count the drawer and enter it. It's compared with expected cash (opening + cash sales) and the variance shows instantly.\nRed = short · green = even/over. Then confirm \"Close shift\".", "清点钱箱后填写，系统与「应有现金」（初始+现金销售）对比并即时显示差异。\n红色=短款 · 绿色=持平/长款，再点「交班」确认。"],
        tip: ["นับจริงทุกครั้ง อย่ากรอกตามตัวเลขที่ควรมี — ส่วนต่างช่วยให้หาจุดผิดพลาดได้เร็ว", "Always count for real — don't copy the expected figure; variances help catch mistakes early.", "务必实际清点，不要照抄应有金额 — 差异有助于及早发现问题。"],
      },
      {
        target: "pos-shift-close-confirm",
        action: "click",
        title: ["ยืนยัน \"ปิดกะ\"", "Confirm \"Close shift\"", "确认“交班”"],
        body: ["ดูส่วนต่างอีกครั้ง แล้วกด \"ปิดกะ\" ในหน้าต่างนี้ — ระบบบันทึกยอดนับและส่วนต่างของกะ\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "Check the variance once more, then tap \"Close shift\" in this window — the count and variance are recorded.\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "再看一次差额，然后在此窗口点“交班”— 系统记录实点金额与差额。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ส่วนต่างไม่เป็น 0 ไม่ต้องแก้ตัวเลขให้ตรง — กรอกตามจริงแล้วแจ้งหัวหน้าพร้อมเหตุผลที่คิดว่าเกิด", "A non-zero variance shouldn't be 'fixed' — enter the real count and tell your supervisor what you think happened.", "差额不为 0 也不要硬改数字 — 按实际填写，并向主管说明可能原因。"],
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
        body: ["นับของจริงเทียบกับยอดในระบบ เพื่อหาของหาย ของวางผิดที่ หรือ SN ที่ไม่ตรง\nผลต่างจะปรับเข้าสต๊อกหลังผู้มีสิทธิ์อนุมัติเท่านั้น ผู้นับอนุมัติเองไม่ได้\nบทนี้คือการเปิดรอบนับเอง (นับแบบ SN) — ถ้าหัวหน้าตั้งตารางนับไว้ รอบจะขึ้นใน งานของฉัน › รอบนับสต๊อก ให้กดเริ่มจากที่นั่น (ดูบท \"นับสต๊อกตามรอบที่หัวหน้าตั้ง\")", "Compare physical stock with the system to find missing, misplaced or mismatched SNs.\nVariances only post after an authorised approver signs off — counters can't approve their own counts.\nThis chapter covers opening a count yourself (serial count). If your leader set a schedule, rounds appear in My work › Stock counts — start from there (see \"Scheduled stock-count rounds\").", "将实物与系统对比，找出丢失、错放或 SN 不符。\n差异须经授权人审批后才调整库存，盘点人不能自行审批。\n本章介绍自行开盘点（序列号盘点）。若主管已设置盘点计划，轮次会出现在 我的工作 › 盘点轮次，请从那里开始（见「按排程盘点」）。"],
      },
      {
        target: "pos-count-new",
        action: "click",
        title: ["เปิดรอบนับเอง", "Start a count yourself", "自行开盘点"],
        body: ["หน้า \"นับสต๊อก\" รวมทุกอย่างไว้หน้าเดียว: แถบ \"ต้องทำตอนนี้\" ด้านบน (รอบที่ต้องเริ่ม/นับต่อ/ตรวจ) แล้วแท็บ \"รายวัน\" (ตารางแถวละวัน) กับ \"ปฏิทิน\" (รอบตามตาราง)\nกด \"เปิดรอบนับเอง\" เพื่อเปิดหน้าต่างตั้งค่า ขั้นถัดไปจะพาดูทีละส่วน (ขอบเขต → วิธีระหว่างนับ → เกณฑ์นับซ้ำ → โหมดการนับ → เริ่มนับ)", "The \"Stock count\" page has everything in one place: a \"Do now\" strip on top (rounds to start/continue/review), then the \"Daily\" tab (one row per day) and the \"Calendar\" tab (scheduled rounds).\nTap \"Start a count\" to open the settings. The next steps walk through each part (scope → during-count mode → recount threshold → counting mode → start).", "「盘点」页集中所有功能：顶部“现在要做”条（待开始/继续/审核），下方为“每日”标签（每天一行）与“日历”标签（排程轮次）。\n点「自行开盘点」打开设置，后续步骤逐项讲解（范围 → 盘点期间模式 → 复盘阈值 → 盘点模式 → 开始）。"],
        tip: ["นับช่วงร้านว่าง (เช้าก่อนเปิด/หลังปิด) แม่นกว่า และไม่ต้องล็อกสต๊อกนาน", "Count during quiet hours (before opening/after closing) — more accurate and less time with stock locked.", "在闲时（开店前/打烊后）盘点更准确，锁库存时间也更短。"],
      },
      {
        target: "pos-count-scope",
        action: "input",
        expect: { minLength: 2, example: ["หน้าร้าน", "Display area", "展示区"] },
        title: ["ขอบเขต และโซน", "Scope and zone", "范围与区域"],
        body: ["ขอบเขต: ทั้งร้าน / ตามหมวด / ตามแบรนด์ / เลือกสินค้า / นับเปิดระบบ (นับทุกตัวเพื่อตั้งยอดยกมา)\nโซน: ลองพิมพ์ชื่อจุดที่นับ เช่น หน้าร้าน ห้องสต๊อก (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "Scope: whole store / by category / by brand / chosen products / opening count (every item, to set opening balances).\nZone: try typing where you'll count, e.g. Display area or Stock room (optional — press Next and we'll fill in a sample).", "范围：全店 / 按分类 / 按品牌 / 指定商品 / 开业盘点（盘所有商品以设期初）。\n区域：试着输入盘点位置，如展示区、库房（非必填 — 点下一步系统自动填入示例）。"],
        tip: ["แบ่งรอบตามโซนหรือหมวดย่อย ๆ ดีกว่านับทั้งร้านทีเดียว — ผลต่างหาสาเหตุง่ายกว่า และล็อกสต๊อกสั้นกว่า", "Smaller rounds by zone or category beat one whole-store count — variances are easier to trace and locks are shorter.", "按区域或小分类分批盘点比一次盘全店好 — 差异更易追查，锁库时间也更短。"],
      },
      {
        target: "pos-count-mode",
        title: ["ระหว่างนับ: Freeze หรือ Cut-off", "During the count: Freeze or Cut-off", "盘点期间：冻结或截点"],
        body: ["· ล็อกสต๊อก (Freeze) — สินค้าในรอบนี้ห้ามขาย/รับ/โอนจนกว่าจะอนุมัติหรือยกเลิกรอบ แม่นที่สุด\n· ขายต่อได้ (Cut-off) — ระบบจำยอด ณ วินาทีที่นับแต่ละรายการ แล้วปรับเฉพาะส่วนต่าง", "· Freeze — items in this count can't be sold/received/transferred until approved or cancelled; most accurate\n· Cut-off — the system captures qty when each line is counted and posts only the variance", "· 冻结 — 本轮商品在审批或取消前禁止销售/收货/调拨，最准确\n· 截点 — 按每行盘点那一刻记录系统数，只调整差异"],
        tip: ["สินค้ามี SN แนะนำ Freeze · ของที่ลูกค้าจ่ายแล้วรอมารับ ระบบตัดสต๊อกไปแล้ว ให้แยกไว้และไม่ต้องนับ", "Use Freeze for SN items. Paid items awaiting pickup are already deducted — set them aside and don't count them.", "SN 商品建议冻结。已付款待取的货系统已扣库存 — 放一边不要盘。"],
      },
      {
        target: "pos-count-thr",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d+)?$", example: ["2", "2", "2"] },
        title: ["เกณฑ์ต้องนับซ้ำ", "Recount threshold", "复盘阈值"],
        body: ["ลองพิมพ์จำนวนชิ้นที่ยอมให้ต่างได้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nผลต่างเกินค่าใดค่าหนึ่ง (ชิ้น / % / บาท) รายการนั้นต้องนับซ้ำ · 0 ชิ้น = ต่างแม้ชิ้นเดียวก็นับซ้ำ · SN ไม่ตรงต้องนับซ้ำเสมอ\nติ๊กด้านล่างได้ถ้าต้องการให้คนอื่นเป็นผู้นับซ้ำ", "Type how many units of difference you'll tolerate (optional — press Next and we'll fill in a sample).\nIf any limit is exceeded (units / % / baht) the line must be recounted. 0 units = any difference triggers a recount; SN mismatches always do.\nTick the box below to require a different person for recounts.", "输入可容忍的差异件数（非必填 — 点下一步系统自动填入示例）。\n超过任一阈值（件/%/金额）该行需复盘。0 件 = 有差异就复盘；SN 不符一律复盘。\n可勾选下方要求由他人复盘。"],
        tip: ["ของราคาสูงใส่เกณฑ์มูลค่า (บาท) ด้วย — ต่างแค่ชิ้นเดียวก็เงินเยอะ", "For high-value items also set a baht threshold — a single unit can be a lot of money.", "高价商品也设金额阈值 — 差一件就是一大笔钱。"],
      },
      {
        target: "pos-count-blind",
        title: ["โหมดการนับ: มีรายการให้ตรวจ หรือ ไม่เห็นยอด", "Counting mode: guided or blind", "盘点模式：引导或盲盘"],
        body: ["· มีรายการให้ตรวจ (ค่าเริ่มต้นของรอบที่เปิดเอง) — เห็น \"ควรมี\" ของแต่ละสินค้าและรายการ SN ที่ต้องเจอ ติ๊กตามที่สแกน ระบบหักของที่ขายระหว่างนับให้เอง\n· ไม่เห็นยอด (Blind) — ผู้นับไม่เห็นยอดระบบจนกว่าจะส่งตรวจ กันนับให้ตรงตัวเลข\nด้านล่างเลือกผู้รับผิดชอบนับได้ (ไม่เลือก = ทุกคนที่มีสิทธิ์) และมีช่องหมายเหตุ", "· Guided (default for counts you open) — see each product's \"Expected\" qty and the SN checklist to tick off; sales during the count are deducted automatically.\n· Blind — counters can't see system qty until they submit, so they don't count to the number.\nBelow you can assign counters (none = anyone with permission) and add a note.", "· 引导盘点（自行开盘默认）— 显示每个商品的「应有」与需找到的 SN 清单，扫描打勾，盘点期间售出自动扣除。\n· 盲盘 — 提交前看不到系统数，避免凑数字。\n下方可指定盘点人（不选 = 所有有权限者）并填备注。"],
        tip: ["รอบตรวจสอบประจำเดือนหรือสงสัยของหาย ใช้แบบไม่เห็นยอด (Blind) · เช็กประจำวัน/ตามหาเครื่อง ใช้แบบมีรายการให้ตรวจ", "Use Blind for monthly audits or suspected loss · use Guided for daily checks and finding units.", "月度核查或怀疑丢货用盲盘 · 日常检查与找货用引导盘点。"],
      },
      {
        target: "pos-count-create",
        action: "click",
        title: ["กด \"เริ่มนับ\"", "Tap \"Start\"", "点“开始”"],
        body: ["ตรวจการตั้งค่าแล้วกด \"เริ่มนับ\" ระบบสร้างรอบนับและรายการสินค้าตามขอบเขต (เลือกสินค้า แต่ยังไม่เลือกสักตัว = กดไม่ได้)\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "Check the settings and tap \"Start\" — the count and its lines are created from the scope (chosen-products scope with nothing picked = disabled).\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "核对设置后点“开始”，系统按范围创建盘点单与明细（指定商品却一个未选 = 不可点）。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ถ้าเลือก Freeze ให้แจ้งทีมหน้าร้านก่อนกด — สินค้าในรอบจะขายไม่ได้ทันที", "If you chose Freeze, warn the floor team before starting — those items stop being sellable immediately.", "选择冻结时开始前先通知店员 — 这些商品会立即无法销售。"],
      },
      {
        target: "pos-count-row",
        action: "click",
        title: ["เปิดวันของรอบนับ", "Open the count's day", "打开盘点所在日期"],
        body: ["แท็บ \"รายวัน\": กดแถวของวัน (หรือพิมพ์เลข SC แล้ว Enter) ระบบเปิดหน้าวันนั้น: สรุป + ตารางนับ + แท็บ \"ประวัติ\" (ทุกรอบนับของวัน) — รอบที่เพิ่งเปิดอยู่ในแถววันนี้", "\"Daily\" tab: tap the day row (or type the SC number + Enter) to open that day: summary + count grid + a \"History\" tab (every count of the day). A count you just opened is in today's row.", "“每日”标签：点该天（或输入 SC 单号回车）打开当日页：汇总 + 盘点表格 + “历史”标签（当天所有盘点）。刚开的盘点在今天那一行。"],
        tip: ["ดูคอลัมน์ “ความคืบหน้า” ก่อนปิดวัน — ยังไม่ถึง 100% แปลว่ายังมีรายการไม่ได้นับ · ปุ่มเด่นสีม่วง = รอบที่ถึงคิวคุณทำ", "Check “Progress” before closing the day — under 100% means items are still uncounted · a highlighted purple button = a count waiting for you.", "收工前看「进度」列——未到 100% 表示仍有商品未盘 · 紫色高亮按钮 = 轮到您处理的盘点。"],
      },
      {
        target: "count-day-history-list",
        open: ["count-day-history"],
        action: "click",
        title: ["แท็บ \"ประวัติ\" → กด \"นับต่อ\"", "\"History\" tab → press \"Continue\"", "“历史”标签 → 点“继续盘点”"],
        body: ["ในหน้าวัน แท็บ \"ประวัติ\" แสดงทุกรอบของวัน กด \"นับต่อ\" ท้ายรอบที่ต้องนับ ระบบเปิดหน้ารอบนับเต็มจอ (ช่องสแกนใหญ่ + รายการสินค้า) · หรือนับในตาราง \"สรุป / นับ\" ของหน้าวันได้เลย", "On the day page the \"History\" tab lists every count of the day; press \"Continue\" on the one to count and the full-screen count page opens (big scan bar + item list) · or count right in the day page's \"Summary / count\" grid.", "当日页“历史”标签列出当天所有盘点；在要盘的那条点“继续盘点”打开全屏盘点页（大扫描栏+商品列表）· 也可直接在当日页“汇总/盘点”表格中盘点。"],
      },
      {
        target: "pos-count-qty",
        action: "input",
        expect: { pattern: "^\\d+$", example: ["3", "3", "3"] },
        title: ["กรอกจำนวนที่นับได้", "Enter counted qty", "填写实盘数量"],
        body: ["สินค้าไม่มี SN: ลองกรอกจำนวนที่นับได้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ช่องว่าง = ยังไม่นับ (ไม่ใช่ 0) ถ้าไม่มีของจริงๆ ให้กรอก 0\nระบบบันทึกอัตโนมัติระหว่างนับ", "Non-serial items: enter the real count. Blank means not counted (not 0) — if there's none, type 0.\nProgress autosaves.", "无 SN 商品：填写实际数量。空白=未盘（不是0），确实没有请填0。\n系统自动保存。"],
        tip: ["นับสองรอบก่อนกรอกถ้าของเยอะ และนับเป็นกอง ๆ ละ 5 หรือ 10 — ลดการนับพลาด", "For large quantities count twice, in piles of 5 or 10 — fewer miscounts.", "数量多时数两遍，按 5 或 10 一堆来数 — 减少错数。"],
      },
      {
        target: "pos-count-sn",
        title: ["สแกน SN ทีละเครื่อง", "Scan each SN", "逐台扫描 SN"],
        body: ["สินค้ามี SN: กดปุ่มนี้แล้วยิงบาร์โค้ด SN ทุกชิ้นที่เห็นจริง (ไม่ต้องดูว่าระบบมีอะไร) แล้วกดบันทึก ไม่เจอเลยให้บันทึกโดยไม่สแกน\nหลังส่งตรวจ ระบบแยกผลราย SN: ตรง / หาย / ขายแล้วแต่ยังอยู่ / ของที่อื่น / สินค้าอื่น / ไม่รู้จัก", "Serial items: tap this and scan every unit you physically find (ignore what the system says), then save. Found none? Save with 0.\nAfter submitting, each SN is classed: match / missing / sold but present / other location / wrong product / unknown.", "SN 商品：点此按钮，扫描实际看到的每台机器（不看系统数据）后保存；一台都没有则直接保存。\n提交后按 SN 分类：一致/缺失/已售仍在/他处/非本商品/未知。"],
        tip: ["\"ขายแล้วแต่ยังอยู่\" อาจแปลว่าส่งเครื่องผิดชิ้นให้ลูกค้า — ตรวจบิลที่อ้างทันที", "\"Sold but present\" may mean the customer got a different unit — check the referenced bill right away.", "「已售仍在」可能意味着给顾客发错了机器 — 请立即核查相关单据。"],
      },
      {
        target: "pos-count-submit",
        action: "click",
        title: ["ส่งตรวจ", "Submit", "提交"],
        body: ["นับครบแล้วกด \"ส่งตรวจ\" หน้าต่าง \"ยืนยันส่งผลนับ\" จะแสดงชื่อผู้ส่ง (บัญชีที่ล็อกอินอยู่) เวลา จำนวนรายการที่นับแล้ว และจำนวนรูป — ตรวจแล้วกด \"ยืนยันส่งตรวจ\"\nถ้าผลต่างเกินเกณฑ์ รอบจะกลายเป็น \"ต้องนับซ้ำ\" และรายการที่ไฮไลต์ต้องนับใหม่ (บางรอบกำหนดให้คนอื่นนับซ้ำ)\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "When done, tap \"Submit\". The \"Confirm submission\" window shows who is submitting (the logged-in account), the time, lines counted and photo count — check it and tap \"Confirm & submit\".\nLines over the threshold go to \"Recount\" and must be counted again (some counts require a different person).\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "盘完点「提交」，「确认提交」窗口会显示提交人（当前登录账户）、时间、已盘行数和照片数 — 核对后点「确认提交」。\n超出阈值的行进入「需复盘」须重新盘点（部分盘点要求由他人复盘）。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ส่งแล้วแก้เองไม่ได้ — ตรวจช่องที่ยังว่าง (ยังไม่นับ) ก่อนกด ถ้าตั้งใจข้ามให้ใช้ \"ข้ามรายการ\" พร้อมเหตุผล", "After submitting you can't edit — check blank (uncounted) lines first; to skip one on purpose, use Skip with a reason.", "提交后不能自行修改 — 先检查空白（未盘）行；要跳过请用“跳过”并填原因。"],
      },
      {
        target: "pos-count-approve",
        title: ["อนุมัติผลนับ", "Approve the count", "审批盘点"],
        body: ["หัวหน้าตรวจนับขาด/นับเกิน และมูลค่า แล้วกด \"อนุมัติ\" ระบบปรับสต๊อกตามผลต่างครั้งเดียว ส่งออก Excel เป็นรายงานได้\nสาขาที่ใช้คลังกลาง OneWarehouse จะได้เป็นรายงานผลต่างไปปรับใน OneWarehouse แทน", "A supervisor reviews short/over quantities and value, then taps \"Approve\" — stock is adjusted once. Export to Excel for the record.\nOneWarehouse branches get a variance report to adjust in OneWarehouse instead.", "主管核对盘亏/盘盈数量与金额后点「批准」，系统一次性调整库存，可导出 Excel。\n使用中央仓的门店则生成差异报告，到 OneWarehouse 调整。"],
        tip: ["ผลต่างมูลค่าสูง ให้สั่งนับซ้ำก่อนอนุมัติ — อนุมัติแล้วสต๊อกถูกปรับทันทีและย้อนไม่ได้ง่าย", "For big-value variances, order a recount before approving — approval adjusts stock immediately and isn't easily undone.", "差额金额大时先要求复盘再审批 — 审批后库存立即调整，不易撤回。"],
      },
      {
        title: ["นับเสร็จแล้ว", "Count complete", "盘点完成"],
        body: ["นับสม่ำเสมอ (เช่น นับหมุนเวียนทุกสัปดาห์) ช่วยให้สต๊อกแม่น และขายได้ไม่สะดุด\nถ้าต้องยกเลิกรอบ ต้องใส่เหตุผล และจะไม่มีการปรับสต๊อก", "Counting regularly (e.g. weekly cycle counts) keeps stock accurate and sales smooth.\nCancelling a count requires a reason and posts nothing.", "定期盘点（如每周循环盘点）可保持库存准确、销售顺畅。\n取消盘点须填写原因，且不会调整库存。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 8a) นับแบบมีรายการให้ตรวจ (guided · 0162) — ยอดที่ควรมี · SN checklist · ที่มาของตัวเลข
  // ------------------------------------------------------------------
  {
    id: "pos-count-guided",
    group: "pos",
    title: ["นับสต๊อกแบบมีรายการให้ตรวจ (ระบบบอกว่าควรมีเท่าไร)", "Guided stock count (the system shows what should be there)", "引导盘点（系统提示应有数量）"],
    summary: ["เริ่มรอบจากตารางหรือเปิดเอง → ยิง SN/SKU ในช่องสแกนใหญ่ → ดู \"ควรมี\" + ติ๊ก SN → ดูที่มาของตัวเลข → กรองที่ต่าง → ส่งตรวจ", "Start a scheduled or ad-hoc count → scan SN/SKU in the big box → check \"Expected\" and tick SNs → see where numbers come from → filter differences → submit", "从排程或自行开盘 → 在大扫描框扫 SN/SKU → 看「应有」并勾选 SN → 查看数字来源 → 筛选差异 → 提交"],
    pages: ["/pos/count"],
    start: "/pos/count",
    minutes: 5,
    perm: "inventory.count",
    steps: [
      {
        target: "pos-count-runs",
        title: ["หน้านับสต๊อก: ต้องทำตอนนี้ + 2 แท็บ", "The count page: to-do strip + 2 tabs", "盘点页：待办栏 + 2 个标签"],
        body: ["แถบ \"ต้องทำตอนนี้\" ด้านบนมีเฉพาะรอบที่ต้องลงมือ (เริ่มนับ / นับต่อ / ตรวจ-อนุมัติ)\nแท็บ \"รายวัน\" (ค่าเริ่มต้น) = ตารางแถวละวัน · \"ปฏิทิน\" = รอบตามตาราง (วันนี้เป็นช่องสีเต็ม)\nทุกรอบของวันดูได้ที่แท็บ \"ประวัติ\" ในหน้าวัน (กดแถววัน)\nกดเริ่มนับแล้วจะเปิดหน้ารอบนับแบบเต็มจอ · ไม่มีรอบตามตาราง กด \"เปิดรอบนับเอง\" ได้", "The \"To do now\" strip shows only rounds needing action (Start / Continue / Review).\nTabs: \"Daily\" (default) = one row per day · \"Calendar\" = scheduled rounds (today is a solid cell)\nEvery count of a day is in the \"History\" tab of the day page (tap the day row).\nStarting a round opens a full-page count. No schedule? Use \"Start a count\".", "顶部「现在要做」只显示需处理的轮次（开始/继续/审核）。\n标签：「每日」（默认）每天一行 ·「日历」排程（今天为实色格）。\n当天所有盘点在当日页“历史”标签（点该天）。\n开始后进入全屏盘点页。"],
        tip: ["รอบสีแดง \"เลยเวลา\" = ควรนับเสร็จแล้ว — เริ่มรอบนั้นก่อน", "A red \"Overdue\" round should already be done — start it first.", "红色「逾期」轮次应已完成 — 先做它。"],
      },
      {
        title: ["มีรายการให้ตรวจ ต่างจาก Blind อย่างไร", "Guided vs blind", "引导与盲盘的区别"],
        body: ["มีรายการให้ตรวจ: เห็น \"ควรมี\" และรายการ SN ที่ต้องเจอ — นับเร็ว ไม่พลาด เหมาะเช็กประจำวัน\nไม่เห็นยอด (Blind): ไม่เห็นตัวเลขจนกว่าจะส่งตรวจ — กันนับตามตัวเลข เหมาะการตรวจสอบ หลังส่งตรวจจะเห็น \"ควรมี\" และที่มาของตัวเลขเพื่อตรวจทาน\nหัวหน้าที่มีสิทธิ์อนุมัติผลนับ สลับโหมดของรอบได้ระหว่างนับ (บันทึกประวัติไว้)", "Guided: you see \"Expected\" and the SN checklist — fast, fewer misses; good for daily checks.\nBlind: no numbers until you submit — avoids counting to the number; good for audits. After submitting you see \"Expected\" and the number's source for review.\nSupervisors with count-approval rights can switch a round's mode while counting (it is logged).", "引导：看到「应有」与 SN 清单 — 快且少漏，适合日常检查。\n盲盘：提交前看不到数字 — 避免凑数，适合审计；提交后可查看「应有」与来源以复核。\n有盘点审批权限的主管可在盘点中切换模式（留有记录）。"],
      },
      {
        target: "pos-count-head",
        demo: "count-sheet",
        title: ["หน้ารอบนับเต็มจอ: หัวรอบ", "Full-screen count page: header", "全屏盘点页：抬头"],
        body: ["กด \"นับต่อ\" / \"เริ่มนับ\" จากแถบ \"ต้องทำตอนนี้\" หรือแท็บประวัติของวัน → ระบบเปิดหน้ารอบนับเต็มจอ\nหัวรอบบอก: สาขา · ชื่อรอบ (ตามตาราง/เปิดเอง) · \"ยอด ณ วันที่ … เวลา …\" = จุดตัดยอดตอนเปิดรอบ · แบบนับ (กล่อง/SN) · โหมด (มีรายการให้ตรวจ/ไม่เห็นยอด) · ความคืบหน้า · เวลาที่ต้องเสร็จ", "Press \"Continue\" / \"Start\" from the \"Do now\" strip or the day's History tab → the full-screen count page opens.\nThe header shows: branch · round name (scheduled/ad-hoc) · \"stock as of … at …\" = the cut-off when the count opened · kind (box/SN) · mode (checklist/blind) · progress · due time.", "从“现在要做”或当日历史标签点“继续/开始”→ 打开全屏盘点页。\n抬头显示：门店 · 轮次名称 · “截至……的库存”=开盘时的截止点 · 方式（按箱/SN）· 模式（清单/盲盘）· 进度 · 截止时间。"],
        tip: ["ไม่มีรอบที่กำลังนับ = ยังไม่เห็นหน้านี้ (ดูตัวอย่างแทน) — เปิดรอบนับเองได้จากปุ่ม \"เปิดรอบนับเอง\"", "No count in progress = you won't see this page yet (sample shown) — start one with \"Start a count\".", "没有进行中的盘点时看不到此页（显示示例）— 可用“自行开盘点”新建。"],
      },
      {
        target: "pos-count-mode-strip",
        title: ["แถบโหมดการนับในรอบ", "The mode bar inside a count", "盘点内的模式栏"],
        body: ["ในรอบนับ แถบนี้บอกว่าเป็นโหมดไหน · \"ควรมี\" อัปเดตเมื่อไร · ระหว่างนับขายไปกี่ชิ้น (หักออกให้แล้ว) และมีรายการที่ยอดในสมุดไม่ตรงยอดระบบไหม\nหัวหน้าเห็นปุ่มสลับโหมดที่ท้ายแถบ", "Inside a count this bar shows the current mode, when \"Expected\" was refreshed, how many units sold during the count (already deducted), and whether any line's ledger ≠ system qty.\nSupervisors see the switch-mode button at the end.", "盘点内此栏显示当前模式、「应有」更新时间、盘点期间售出件数（已扣除）以及是否有账面与系统不符。\n主管在末尾可见切换模式按钮。"],
        tip: ["ขายต่อได้ (Cut-off): ลูกค้าซื้อของระหว่างนับ ไม่ต้องตามไปนับ — \"ควรมี\" ลดลงให้เอง", "Cut-off: if a customer buys during the count, don't chase it — \"Expected\" drops by itself.", "截点模式：盘点中顾客购买无需追数 —「应有」会自动减少。"],
      },
      {
        target: "pos-count-scanbar",
        title: ["ช่องสแกนใหญ่: ยิงอะไรก็ได้", "The big scan box: scan anything", "大扫描框：扫什么都行"],
        body: ["ยิงต่อเนื่องได้เลย (ยิงรัว ๆ ระบบเข้าคิวให้) · ยิง SN → ระบบหาว่าเป็นสินค้าไหนแล้วติ๊กให้ (เจอ x / ควรมี y)\nยิงบาร์โค้ด/SKU → สินค้าไม่มี SN นับ +1 · สินค้ามี SN = เลือกสินค้านั้น แล้วยิง SN ต่อ (ใช้ได้ทั้งโหมด Blind)\nSN ไม่อยู่ในรายการ → บอกว่าระบบคิดว่าอยู่ที่ไหน · ซ้ำ → ไม่นับเพิ่ม · มีเสียง/สั่นบอกผล (ปุ่มลำโพงปิดเสียงได้) · ไม่มีเน็ต ระบบเก็บในเครื่องแล้วส่งให้ทีหลัง", "Scan continuously (bursts are queued) · an SN → we find its product and tick it (found x / expected y).\nA barcode/SKU → non-serial +1 · serial item = selects it, then keep scanning its SNs (works in blind mode too).\nOff-list SN → shows where the system thinks it is · duplicates aren't counted · sound/vibration feedback (mute with the speaker button) · offline scans are kept on the device and synced later.", "可连续扫描（快速扫描会排队）· 扫 SN → 自动匹配商品并打勾。\n扫条码/SKU → 无 SN 商品 +1 · SN 商品 = 选中后继续扫其 SN（盲盘也可用）。\n清单外 SN 显示系统位置 · 重复不计 · 声音/震动提示（可静音）· 离线时先存本机再同步。"],
      },
      {
        target: "pos-count-log",
        title: ["บันทึกการสแกน: ลบทีละชิ้นได้", "Scan log: remove any unit", "扫描记录：可逐件删除"],
        body: ["ทุกการยิงขึ้นเป็นแถว ใหม่สุดอยู่บน: เวลา · สินค้า · SN · ผล (✓ ตรงรายการ / ⚠ นอกรายการ / ✕ ซ้ำ ไม่นับ / ? ไม่พบ)\nยิงผิด กด ✕ ท้ายแถว ยอดลดทันที · กดแถวเพื่อเปิดแผงสินค้านั้น", "Every scan becomes a row, newest first: time · product · SN · result (✓ on list / ⚠ off-list / ✕ duplicate, ignored / ? not found).\nMis-scan? Tap ✕ and the count drops immediately · tap a row to open that product's panel.", "每次扫描一行，最新在上：时间·商品·SN·结果。扫错点 ✕ 立即扣减。"],
      },
      {
        target: "pos-count-reason",
        title: ["ไม่ตรง ต้องใส่เหตุผล + แนบไฟล์", "Mismatch → reason + attachments", "不符需填原因并附文件"],
        body: ["แผงสินค้า (ไม่ใช่ป๊อปอัป) แสดง ควรมี/นับได้/ต่าง · รายการ SN · รายชิ้นที่นับ · −/+\nถ้าไม่ตรง เลือกเหตุผล (ชำรุด / หาย / อยู่ระหว่างโอน / ยืมโชว์ / ลูกค้าคืนรอตรวจ / บันทึกผิด / อื่น ๆ) และพิมพ์อธิบาย · แนบรูป/PDF/วิดีโอได้ไม่จำกัด (ปุ่มกล้องบนมือถือ)\nโหมดมีรายการให้ตรวจ: ส่งตรวจไม่ได้จนกว่าทุกรายการที่ไม่ตรงมีเหตุผล (ตัวกรอง \"ต้องใส่เหตุผล\")", "The product panel (not a popup) shows expected/counted/diff · SN list · units counted · −/+.\nIf it doesn't match, pick a reason (damaged / missing / in transfer / on display / return awaiting check / recording error / other) and add detail · attach unlimited photos/PDF/videos (camera button on phones).\nGuided mode: you can't submit until every mismatch has a reason (use the \"Needs reason\" filter).", "商品面板显示应有/实盘/差异、SN 清单、单件与 −/+。不符时选原因并说明，可无限附照片/PDF/视频。引导模式下所有不符项须填原因才能提交。"],
      },
      {
        target: "pos-count-files",
        demo: "count-sheet",
        title: ["แนบไฟล์รายสินค้า (ไม่จำกัด)", "Attach files per item (unlimited)", "按商品附文件（不限）"],
        body: ["ในแผงสินค้า แนบรูป/PDF/วิดีโอ/เอกสารได้ไม่จำกัด เช่น รูปกล่องที่ชำรุด หรือใบรับของ — มือถือเปิดกล้องถ่ายได้ทันที · หัวหน้าเห็นไฟล์ตอนตรวจอนุมัติและในหน้าสรุปวัน", "In the item panel attach unlimited photos/PDFs/videos/documents, e.g. a damaged box or a delivery note — phones open the camera directly · supervisors see them when approving and on the day summary.", "在商品面板可附无限照片/PDF/视频/文档，如破损包装或收货单 — 手机可直接拍照 · 主管审批及当日汇总时可见。"],
      },
      {
        target: "pos-count-expected",
        title: ["\"ควรมี\" และที่มาของตัวเลข", "\"Expected\" and where it comes from", "「应有」及其来源"],
        body: ["\"ควรมี\" = ยอดในระบบตอนนี้ (รายการที่นับแล้ว = ยอด ณ วินาทีที่นับ) บรรทัดเล็กบอก: ขายไประหว่างนับ · ถูกจอง (ยังอยู่ในร้าน ต้องนับรวม) · พักตรวจ · กำลังมา (ยังไม่ถึง ไม่ต้องนับ)\nกดตัวเลข → \"ที่มาของตัวเลข\": ยอดหลังนับครั้งล่าสุด + รับ/โอน − ขาย ± คืน/ปรับ = ยอดในสมุด เทียบยอดระบบ พร้อมรายการบิล (กดดูที่มาบิลได้) และยอดคลังกลางถ้าผูกไว้\nไอคอน ⚠ = ยอดในสมุดไม่ตรงยอดระบบ หรือจำนวน SN ไม่เท่ายอด → นับตามจริงแล้วแจ้งหัวหน้า", "\"Expected\" = system qty now (counted lines = qty at the moment of counting). Small lines show: sold during count · reserved (still here, count it) · quarantined · incoming (not here yet, don't count).\nTap the number → \"Where the number comes from\": after last count + received/transfers − sales ± returns/adjustments = ledger balance vs system qty, with bill links and the central-warehouse qty if linked.\n⚠ = ledger ≠ system qty, or SNs on file ≠ qty → count what's there and tell a supervisor.", "「应有」= 当前系统数（已盘行为盘点那一刻的数）。小字显示：盘点期间售出 · 已预留（仍在店需计入）· 待检 · 在途（未到不计）。\n点数字 →「数字来源」：上次盘点后 + 收货/调入 − 销售 ± 退货/调整 = 账面余额，对比系统数，附单据链接及中央仓数量。\n⚠ = 账面与系统不符或 SN 数与数量不符 → 按实物盘并告知主管。"],
      },
      {
        target: "pos-count-sn",
        title: ["SN: ติ๊กตามรายการ", "SN: tick off the list", "SN：按清单打勾"],
        body: ["หน้าสแกน SN มีแถบ \"เจอแล้ว x / ควรมี y\" และแบ่งกลุ่ม: ยังไม่เจอ (ต้องตามหา) · เจอแล้ว · ไม่อยู่ในรายการ (บอกว่าระบบคิดว่าอยู่ที่ไหน) · ออกไประหว่างนับ (ไม่ต้องหา พร้อมเลขบิล) · กำลังมา (ไม่ต้องนับ)", "The SN window has a \"found x / expected y\" bar and groups: not found yet (go find) · found · not on the list (with where the system thinks it is) · left during the count (skip, with bill no.) · incoming (don't count).", "SN 窗口有「已找到 x / 应有 y」进度条并分组：尚未找到 · 已找到 · 不在清单（显示系统位置）· 盘点期间已出库（无需找，附单号）· 在途（不计）。"],
        tip: ["\"ออกไประหว่างนับ\" แต่เครื่องยังอยู่ = ลูกค้าอาจได้เครื่องอื่น — ตรวจบิลก่อนส่งตรวจ", "\"Left during the count\" but the unit is still here = the customer may have got another unit — check the bill before submitting.", "「盘点期间已出库」但机器仍在 = 顾客可能拿错机器 — 提交前核对单据。"],
      },
      {
        title: ["กรองที่ต่าง แล้วส่งตรวจ", "Filter differences, then submit", "筛选差异后提交"],
        body: ["ใช้ตัวกรอง ทั้งหมด / ยังไม่นับ / ต่าง / ครบ / ต้องใส่เหตุผล — ป้ายเขียว ✓ ครบ · แดง = ขาด · ส้ม = เกิน\nบนมือถือแต่ละสินค้าเป็นการ์ดมีปุ่ม −/+ และแถบล่างติดจอมีความคืบหน้า + ปุ่มบันทึก/ส่งตรวจ\nส่งตรวจแล้ว ระบบแจ้งหัวหน้า/ผู้ดูแลสาขาในศูนย์งาน ให้ตรวจที่หลังบ้าน (อนุมัติ / สั่งนับซ้ำบางรายการ / ไม่อนุมัติ)", "Use the filters All / To count / Differs / Matches — green ✓ matches · red = short · orange = over.\nOn phones each product is a card with −/+ buttons, and a sticky bottom bar shows progress plus Save/Submit.\nAfter submitting, branch supervisors get a work notification to review in the back office (approve / recount some lines / reject).", "使用筛选：全部 / 未盘 / 有差异 / 一致 / 需填原因。\n手机上每个商品为卡片，带 −/+ 按钮，底部固定栏显示进度与保存/提交。\n提交后系统通知门店主管在后台审核（批准/部分复盘/驳回）。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 8a2) นับรายวัน · สรุปวัน + AI · แชร์เพื่ออนุมัติ (0163–0164)
  // ------------------------------------------------------------------
  {
    id: "pos-count-daily",
    group: "pos",
    title: ["ผลนับรายวัน สรุป AI และส่งหัวหน้าอนุมัติ", "Daily count results, AI summary and approval", "每日盘点、AI 总结与审批"],
    summary: ["แท็บรายวัน → กดวัน → สรุปวัน (ควรมี/นับได้/SN/เหตุผล/ไฟล์) + AI สรุป → แชร์ลิงก์ → หัวหน้าที่มีสิทธิ์อนุมัติ", "Daily tab → open a day → summary (expected/counted/SN/reasons/files) + AI → share link → authorised supervisor approves", "每日标签 → 打开某天 → 汇总 + AI → 分享 → 有权限主管审批"],
    pages: ["/pos/count", "/admin/work"],
    start: "/pos/count",
    minutes: 4,
    perm: "inventory.count",
    steps: [
      {
        target: "count-days-table",
        title: ["ตารางรายวัน", "The daily table", "每日表格"],
        body: ["แถวละ 1 วัน: รอบตามตาราง/เริ่ม/อนุมัติ · แบบนับ (กล่อง/SN) · นับแล้ว/ทั้งหมด · SN เจอ/ควรมี · ต่าง (รายการ, ชิ้น −/+, มูลค่าสำหรับผู้ดูต้นทุนได้) · สถานะ (ครบ/มีผลต่าง/รออนุมัติ/อนุมัติแล้ว/พลาด) · ผู้นับ · ผู้อนุมัติ · ไฟล์\nกรองช่วงวัน/สถานะ/แบบนับ · ดาวน์โหลด Excel หรือเปิดในชีต · กดแถวเพื่อดูสรุปวันนั้น", "One row per day: rounds planned/started/approved · kind (box/SN) · counted/items · SN found/expected · variance (lines, −/+ qty, value if you can see cost) · status · counters · approver · files.\nFilter by range/status/kind · Excel or open in sheet · tap a row for that day's summary.", "每天一行：轮次、方式、已盘/全部、SN、差异、状态、盘点人、审批人、附件。可筛选与导出，点行查看当日汇总。"],
      },
      {
        target: "pos-count-row",
        action: "click",
        title: ["กดแถวของวัน → หน้าวัน", "Tap a day row → the day page", "点某天 → 当日页"],
        body: ["กดแถวใดก็ได้ (หรือพิมพ์เลข SC แล้ว Enter) ระบบเปิดหน้าเต็มของวันนั้น — ขั้นต่อไปสอนในหน้าวัน", "Tap any row (or type an SC number + Enter) to open that day's full page — the next steps happen there.", "点任意一行（或输入 SC 单号回车）打开当日完整页面 — 后续步骤在该页。"],
        tip: ["ยังไม่มีแถว = สาขานี้ยังไม่มีรอบนับในช่วงที่กรอง ลองขยายช่วงวัน หรือเปิดรอบนับเองก่อน", "No rows = no counts for this branch in the range — widen the range or start a count first.", "没有行=该门店在此范围内尚无盘点 — 扩大日期范围或先新建盘点。"],
      },
      {
        target: "count-day-ai",
        title: ["สรุปวัน + AI สรุปผลนับ", "Day summary + AI", "当日汇总 + AI"],
        body: ["หน้าเต็ม: KPI · สรุปตามกฎ (ตรง/ต่าง/SN หาย/ยังไม่มีเหตุผล) · \"AI สรุปผลนับวันนี้\" ดูการขาย/รับ/โอน/คืนช่วงที่นับ บอกสาเหตุที่เป็นไปได้และสิ่งที่ควรทำ (ไม่ส่งข้อมูลส่วนบุคคล)\nรายสินค้า: ควรมี/นับได้/ต่าง · SN ไม่เจอ/นอกรายการ · เหตุผล · ไฟล์แนบ · ผู้นับและเวลา", "Full page: KPIs · rule-based summary · \"AI summary of the day\" checks sales/receipts/transfers/returns around the count to suggest causes and actions (no personal data).\nPer product: expected/counted/diff · missing/off-list SNs · reasons · attachments · counter and time.", "全屏：KPI、规则总结与 AI 总结（不含个人信息）；逐商品显示应有/实盘/差异、SN、原因、附件、盘点人。"],
      },
      {
        target: "count-day-editbar",
        title: ["แถบสถานะ: กำลังแก้ไข / ดูอย่างเดียว", "Status bar: editing / view only", "状态栏：编辑中 / 只读"],
        body: ["บอกว่าวันนี้แก้ได้ไหม · \"บันทึกอัตโนมัติ\" (ไม่ต้องกดบันทึก) · ออฟไลน์ = เก็บไว้ในเครื่องแล้วส่งให้เองเมื่อกลับมาออนไลน์ · อนุมัติแล้ว = อ่านอย่างเดียว (หัวหน้ากด \"เปิดให้แก้ไข\" ได้ ต้องมีเหตุผล)", "Shows whether the day is editable · \"saved automatically\" (no save button) · offline = kept on the device and sent when back online · approved = read-only (a supervisor can \"Reopen\" with a reason).", "显示当天是否可编辑 · 自动保存 · 离线时先存本机、联网后自动发送 · 已批准=只读（主管可填写原因后“重开”）。"],
      },
      {
        target: "count-day-scanbar",
        title: ["ช่องสแกน: ยิง SN / บาร์โค้ด / SKU", "Scan bar: SN / barcode / SKU", "扫描栏：SN / 条码 / SKU"],
        body: ["ยิงต่อเนื่องได้เลย ระบบหาสินค้าให้และอัปเดตตารางด้านล่างทันที — ข้อความผลการยิงล่าสุดขึ้นข้างช่อง (เขียว = ตรง · เหลือง = นอกรายการ · แดง = ไม่พบ/ซ้ำ)", "Scan continuously — the product is found and the grid below updates instantly; the last scan result shows beside the bar (green = match · amber = off-list · red = not found/duplicate).", "可连续扫描 — 自动找到商品并即时更新下方表格；旁边显示最近结果（绿=一致 · 黄=清单外 · 红=未找到/重复）。"],
      },
      {
        target: "count-day-grid",
        title: ["ตารางนับแบบ Excel ในหน้าวัน", "The Excel-like grid on the day page", "当日页的表格"],
        body: ["แท็บ \"สรุป / นับ\": แถวละสินค้า — ควรมี · นับได้ (พิมพ์เลขในช่องได้เลย Enter/ลูกศรเลื่อนแถว วางตัวเลขจาก Excel ทั้งคอลัมน์ได้) · ต่าง · SN (กดขยายดูรายชิ้น) · เหตุผล (เลือกจากรายการ กันพิมพ์ผิด) · หมายเหตุ · ไฟล์/รูป (แนบไม่จำกัด กล้องบนมือถือ)\nช่องสแกนด้านบนอัปเดตตารางทันที · แก้ได้ทันทีจนกว่าหัวหน้าจะอนุมัติ (รออนุมัติก็แก้ได้ ระบบแจ้งหัวหน้าและติดป้าย \"แก้หลังส่ง\") · คอลัมน์ต่าง กด ✓ = ตรง (นับได้ = ควรมี) หรือ ✕ = ไม่ตรง แล้วกรอกยอดจริง+เหตุผล · ติ๊กหลายแถว (Shift = ช่วง) → ตรงทั้งหมด / เติมลง / ไฮไลต์ / คัดลอก · คลิกหัวคอลัมน์เพื่อเรียง · ซ่อนคอลัมน์ · Ctrl+F ค้นหา · Ctrl+D เติมจากแถวบน · อนุมัติแล้วอ่านอย่างเดียว — หัวหน้ากด \"เปิดให้แก้ไข\" (ต้องมีเหตุผล) ระบบสร้างรอบแก้ไขที่ปรับเฉพาะส่วนต่าง · สรุปผลและ AI อยู่แถบซ้าย กดรายการที่ต่างมากเพื่อไปที่แถว · แท็บ \"ประวัติ\" = รอบนับทั้งหมดของวันนั้น", "\"Summary / count\" tab: one row per product — expected · counted (type directly, Enter/arrows move rows, paste a column from Excel) · diff · SN (expand for units) · reason (pick from a list) · note · files/photos (unlimited, camera on phones).\nThe scan bar updates the grid live · editable until a supervisor approves (edits while awaiting approval notify the approver and are marked \"edited\") · in Diff press ✓ = match (counted = expected) or ✕ = mismatch then type the actual count + reason · tick rows (Shift = range) → all match / fill down / highlight / copy · click headers to sort · hide columns · Ctrl+F find · Ctrl+D fill from above · approved = read-only; a supervisor can \"Reopen\" (reason required), creating a correction count that posts only the difference · the summary and AI sit in the left sidebar; click a top variance to jump to its row · \"History\" tab = every count of that day.", "「汇总/盘点」标签：每个商品一行，可直接输入数量、选择原因、附文件；扫描即时更新；批准前均可编辑（待审批时修改会通知主管）；差异列 ✓ 一致 / ✕ 不符；可多选批量一致、向下填充、高亮、复制；批准后只读，主管可「重开」生成更正盘点。「历史」标签为当天所有盘点。"],
      },
      {
        target: "count-day-check",
        title: ["✓ ตรง · ✕ ไม่ตรง", "✓ match · ✕ mismatch", "✓ 一致 · ✕ 不符"],
        body: ["ในคอลัมน์ \"ต่าง\" ของสินค้าที่ไม่มี SN: ✓ = นับได้เท่าที่ควรมี (กดครั้งเดียวจบ) · ✕ = ไม่ตรง → กรอกยอดที่นับได้จริงและเลือกเหตุผล ตัวเลขต่างเป็นสีแดง (ขาด) / ส้ม (เกิน)", "In the \"Diff\" column for non-SN items: ✓ = counted equals expected (one tap) · ✕ = mismatch → type the actual count and pick a reason; the diff turns red (short) / orange (over).", "非SN商品的“差异”列：✓=实盘等于应有（一键）· ✕=不符 → 输入实盘并选原因；差异红色=短少、橙色=多出。"],
        tip: ["เลือกหลายแถว (Shift+คลิก) แล้วกด \"ตรงทั้งหมด\" ที่แถบด้านบนตาราง — เร็วสำหรับวันที่ของครบ", "Select many rows (Shift+click) and press \"All match\" on the bar above the grid — fast when everything is there.", "Shift+点击多选后点表格上方“全部一致”，货齐时最快。"],
      },
      {
        target: "count-day-share",
        title: ["แชร์เพื่ออนุมัติ — อนุมัติได้เฉพาะผู้มีสิทธิ์", "Share for approval — only authorised supervisors", "分享审批 — 仅限有权限者"],
        body: ["ปุ่ม \"แชร์เพื่ออนุมัติ\" สร้างลิงก์สรุปวัน (ไม่มีต้นทุน/มูลค่า) ใครมีลิงก์ดูได้อย่างเดียว\nปุ่มอนุมัติ / ให้นับซ้ำ / ไม่อนุมัติ ขึ้นเฉพาะคนที่ล็อกอิน มีสิทธิ์อนุมัติผลนับ สาขาอยู่ในขอบเขต และไม่ได้เป็นผู้นับ — เซิร์ฟเวอร์ตรวจซ้ำทุกครั้ง\nระบบบันทึกผู้อนุมัติ+เวลา และแจ้งผู้นับในศูนย์งาน", "\"Share for approval\" creates a day-summary link (no cost/value); anyone with it can only view.\nApprove / recount / reject appear only for signed-in users with count-approval rights for that branch who didn't count — the server re-checks every time.\nThe approver and time are recorded and counters are notified.", "「分享审批」生成当日汇总链接（无成本），持链接者仅可查看。审批按钮仅对已登录、有该门店审批权限且非盘点人显示，服务器每次复核；记录审批人与时间并通知盘点人。"],
        tip: ["หัวหน้าที่ยังไม่ล็อกอินจะเห็นปุ่ม \"เข้าสู่ระบบเพื่ออนุมัติ\" — กลับมาหน้าเดิมหลังล็อกอิน", "Supervisors who aren't signed in see \"Sign in to approve\" and return to the same page afterwards.", "未登录的主管会看到「登录以审批」，登录后返回原页面。"],
      },
      {
        target: "count-day-history-list",
        open: ["count-day-history"],
        title: ["แท็บ \"ประวัติ\" — ทุกรอบของวันนั้น", "\"History\" tab — every count that day", "“历史”标签 — 当天所有盘点"],
        body: ["เวลา · เลขรอบนับ · รอบ (ตามตาราง/เปิดเอง) · แบบนับ · ผู้นับ · สถานะ · ปุ่ม \"นับต่อ\" (รอบที่ยังนับอยู่ เปิดหน้ารอบนับเต็มจอ) หรือ \"ดู\"", "Time · count no. · round (scheduled/ad-hoc) · kind · counter · status · a \"Continue\" button (open counts, full-screen count page) or \"View\".", "时间 · 盘点单号 · 轮次 · 方式 · 盘点人 · 状态 · “继续盘点”（进行中，打开全屏盘点页）或“查看”。"],
      },
      {
        path: "/admin/work?view=counts&sub=review",
        target: "count-review-queue",
        title: ["หลังบ้าน: รออนุมัติการนับ", "Back office: counts to approve", "后台：待审批盘点"],
        body: ["หัวหน้าเห็นทุกรอบที่ส่งตรวจของสาขาในขอบเขต กดการ์ดเพื่อเปิดหน้าตรวจ: ควรมี vs นับได้ · บันทึกการสแกน · เหตุผล · ไฟล์แนบ → อนุมัติ (ปรับสต๊อกครั้งเดียว) / ติ๊กรายการแล้ว \"สั่งนับซ้ำ\" / ไม่อนุมัติพร้อมเหตุผล", "Supervisors see every submitted count in their branches; open one to review expected vs counted, scan log, reasons and files → approve (posts once) / tick lines and \"Recount\" / reject with a reason.", "主管查看辖区所有已提交盘点，打开后审核并批准、部分复盘或驳回。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 8b) รอบนับตามตาราง (งานของฉัน › รอบนับสต๊อก · 0144)
  // ------------------------------------------------------------------
  {
    id: "pos-count-run",
    group: "pos",
    title: ["นับสต๊อกตามรอบที่หัวหน้าตั้ง", "Scheduled stock-count rounds", "按排程盘点"],
    summary: ["ดูรอบนับในงานของฉัน → รับรอบ/ช่วยนับ → เลือกนับกล่องหรือ SN → นับพร้อมรูปหลักฐาน เทียบคลังกลาง → ยืนยันส่งตรวจ → นับซ้ำ → อนุมัติ", "See rounds in My work → take or help → choose box or SN → count with photo evidence and central-warehouse check → confirm & submit → recount → approval", "在我的工作查看轮次 → 领取/协助 → 选择按箱或 SN → 拍照取证并对比中央仓 → 确认提交 → 复盘 → 审批"],
    pages: ["/pos/work", "/pos/count"],
    start: "/pos/work?view=counts",
    minutes: 7,
    perm: "inventory.count",
    steps: [
      {
        demo: "count-board",
        title: ["รอบนับตามตารางคืออะไร", "What are scheduled rounds", "什么是排程盘点"],
        body: ["หัวหน้าตั้งตารางไว้ที่หลังบ้าน เช่น \"ทุกจันทร์ 20:00 ต้องเสร็จภายใน 2 ชม.\" — ถึงวัน รอบนับจะขึ้นให้ทุกคนในสาขาเห็นที่ งานของฉัน › \"รอบนับสต๊อก\"\nไม่ต้องรอใครสั่ง: ใครว่างกด \"เริ่มนับ\" ก่อน คนนั้นเป็นผู้รับผิดชอบ เพื่อนร่วมงานช่วยนับในรอบเดียวกันได้", "Leaders set a schedule in the back office, e.g. \"every Monday 20:00, finish within 2 h\". On the day, the round shows up for everyone in the branch under My work › \"Stock counts\".\nNo need to wait for instructions: whoever presses \"Start count\" first owns the round, and colleagues can help in the same round.", "主管在后台设置计划，如「每周一 20:00，2 小时内完成」。当天轮次会显示在门店所有人的 我的工作 ›「盘点轮次」中。\n无需等待指示：谁先点「开始盘点」谁负责，同事可在同一轮协助。"],
        tip: ["ถ้าแท็บ \"รอบนับสต๊อก\" ไม่ขึ้น แปลว่ายังไม่มีสิทธิ์นับสต๊อก หรือยังไม่ได้เลือกสาขา — แจ้งหัวหน้า", "No \"Stock counts\" tab? You lack the stock-count permission or haven't picked a branch — tell your leader.", "看不到「盘点轮次」标签？说明没有盘点权限或未选门店 — 请告知主管。"],
      },
      {
        path: "/pos/work",
        target: "count-run-alert",
        action: "click",
        title: ["แถบเตือน \"รอบนับวันนี้\"", "The \"Today's stock counts\" bar", "「今日盘点」提醒条"],
        body: ["ในแท็บอื่นของงานของฉัน ถ้ามีรอบที่ต้องนับตอนนี้ จะมีแถบเตือนด้านบน บอกจำนวนรอบ และ \"เลยเวลา\" เป็นสีแดงถ้ามีรอบช้า · ตัวเลขบนแท็บ \"รอบนับสต๊อก\" ก็บอกจำนวนเดียวกัน\nกดแถบนี้เพื่อไปที่รอบนับ", "On the other My work tabs, a bar appears on top when rounds are due now — it shows how many, with \"overdue\" in red. The badge on the \"Stock counts\" tab shows the same number.\nTap the bar to open the rounds.", "在我的工作其他标签中，有待盘点轮次时顶部会出现提醒条，显示数量，逾期显示红色。「盘点轮次」标签上的数字相同。\n点提醒条前往轮次。"],
        tip: ["แถบเป็นสีแดง = มีรอบเลยเวลาแล้ว ควรเริ่มทันทีหรือแจ้งหัวหน้าให้ขยายเวลา", "A red bar means a round is already overdue — start now or ask your leader to extend it.", "红色提醒条 = 已有轮次逾期 — 立即开始或请主管延长。"],
      },
      {
        target: "count-store-calendar",
        demo: "count-rounds",
        title: ["ปฏิทินรอบนับของสาขา", "Your branch's count calendar", "门店盘点日历"],
        body: ["แท็บ \"รอบนับสต๊อก\" เปิดมาเป็นปฏิทินรายเดือน (เห็นเฉพาะสาขาที่คุณดูแล): เขียว = นับตรงครบ · เหลือง = มีผลต่าง · แดง = พลาด · ฟ้า = กำลังนับ/รออนุมัติ · กรอบ = ยังไม่ถึง · เส้นประ = ตามแผน\nดูแล้วรู้ทันทีว่าพรุ่งนี้ต้องนับอะไร และวันที่ผ่านมานับตรงไหม · ปุ่ม \"วันนี้\" มุมขวาสลับไปดูการ์ดรอบของวันนี้", "The \"Stock counts\" tab opens as a month calendar (only branches you're allowed to see): green = matched · amber = differences · red = missed · blue = counting/to approve · outline = upcoming · dashed = planned.\nSee at a glance what to count tomorrow and whether past counts matched · the \"Today\" toggle switches to today's round cards.", "「盘点轮次」默认显示月历（仅您负责的门店）：绿 = 一致 · 黄 = 有差异 · 红 = 漏盘 · 蓝 = 盘点中/待审批 · 边框 = 未到 · 虚线 = 计划中。\n一眼看出明天要盘什么、过去是否一致 · 右上「今天」切换到今日轮次卡片。"],
      },
      {
        target: "count-day-tabs",
        demo: "count-day",
        title: ["กดวัน → ดูทุกรอบของวันนั้น", "Tap a day → every round that day", "点击日期 → 当天所有轮次"],
        body: ["แผงด้านขวามีแท็บสถานะ (ยังไม่เริ่ม · กำลังนับ · รออนุมัติ · ตรงครบ · มีผลต่าง · พลาด) และแถวละรอบ: ใครนับ เวลา ความคืบหน้า ผลต่าง รูป\nรอบที่ถึงเวลามีปุ่ม \"เริ่มนับ\" / \"นับต่อ\" ในแถวเลย — หน้าร้านดูได้อย่างเดียว เลื่อน/ยกเลิกต้องให้หัวหน้าทำ", "The right panel has status tabs (Not started · Counting · To approve · Match · Differences · Missed) and one row per round: who, time, progress, variance, photos.\nRounds that are due show \"Start\" / \"Continue\" right in the row — store staff can only view; moving or cancelling is for leaders.", "右侧面板有状态标签（未开始 · 盘点中 · 待审批 · 一致 · 有差异 · 漏盘），每轮一行：盘点人、时间、进度、差异、照片。\n到时的轮次行内有「开始」/「继续」— 门店仅可查看，改期/取消由主管操作。"],
      },
      {
        target: "count-run-detail",
        demo: "count-detail",
        title: ["กดแถว → ดูสินค้าที่นับ", "Tap a row → counted products", "点击行 → 已盘商品"],
        body: ["เห็นรายสินค้า: ระบบ · คลังกลาง · นับได้ · ต่าง · ผู้นับ · เวลา และรูปหลักฐาน · กรอง \"เฉพาะที่ต่าง\" เพื่อหาของที่ไม่ตรง\nระหว่างนับแบบ Blind ยอดระบบและผลต่างจะซ่อนจนกว่าจะส่งตรวจ", "See each product: system · central · counted · diff · counted by · time, plus photo evidence · filter \"Differences only\" to find mismatches.\nDuring a blind count, system qty and variance stay hidden until submission.", "查看每个商品：系统 · 中央仓 · 实盘 · 差异 · 盘点人 · 时间，以及照片证据 · 用「仅差异」筛选不一致的商品。\n盲盘期间系统数与差异在提交前隐藏。"],
      },
      {
        target: "count-ai-diff",
        demo: "count-detail",
        title: ["ผลต่างไม่ตรง → กด AI สืบหาสาเหตุ", "Variance → AI investigation", "有差异 → AI 追查原因"],
        body: ["หลังส่งตรวจ ถ้ามีรายการต่าง จะเห็นแผง \"สาเหตุที่เป็นไปได้\" กด \"AI สืบหาสาเหตุ\" (ต้องมีสิทธิ์) ระบบดูให้ว่ามีขาย/รับ/โอนระหว่างนับไหม บิลรอลูกค้ามารับ ขายรอออกบิล ใบโอนค้าง SN ขายแล้วแต่ยังอยู่ และผลนับครั้งก่อน\nแต่ละสินค้ามีสาเหตุที่น่าเป็นที่สุดพร้อม % ความมั่นใจ และเลขบิล/ใบโอนที่เป็นหลักฐาน ทำตาม \"ควรทำต่อ\" แล้วค่อยนับซ้ำ", "After submission, if lines differ you'll see a \"Possible causes\" panel. Press \"AI investigate\" (permission needed): it checks sales/receipts/transfers during the count, bills awaiting pickup, deferred sales, pending transfers, sold serials still present and past counts.\nEach product shows the most likely cause with a confidence % and the bill/transfer numbers as evidence. Follow the \"Next steps\", then recount.", "提交后若有差异，会显示「可能原因」面板。点「AI 追查原因」（需权限）：检查盘点期间的销售/收货/调拨、待取货账单、待开单销售、未完成调拨、已售仍在店的 SN 及历史盘点。\n每个商品显示最可能原因、置信度 % 以及作为证据的账单/调拨单号。按「后续步骤」处理后再复盘。"],
        tip: ["ยอดระบบในรอบนับคือยอด ณ วินาทีที่กดบันทึกรายการนั้น — ถ้าขายของชิ้นนั้นระหว่างเดินนับ ให้บันทึกทันทีหลังนับเสร็จทีละรายการ", "The system qty is taken the moment you save each line — if an item sells while you're counting, save each line right after counting it.", "系统数取自保存每行的那一刻 — 若盘点时该商品售出，请每盘完一行立即保存。"],
      },
      {
        target: "count-share",
        title: ["แชร์ผลนับให้หัวหน้า", "Share the result with your leader", "将结果分享给主管"],
        body: ["กด \"แชร์\" ในรายละเอียดรอบ แล้วกด \"คัดลอก\" ลิงก์ในระบบ ส่งในแชตให้หัวหน้า เปิดแล้วเจอรอบนี้ทันที · แผงรายวันมี \"แชร์วันนี้\" และ \"Excel ทั้งวัน\" · ปฏิทินมี \"ดาวน์โหลดผลนับ\" ทั้งเดือน", "Press \"Share\" in the round detail and \"Copy\" the in-app link to send in chat — your leader opens straight to this round · the day panel has \"Share day\" and \"Day Excel\" · the calendar has \"Download results\" for the month.", "在轮次详情点「分享」，「复制」系统内链接发到聊天 — 主管打开即见本轮 · 当日面板有「分享当日」和「当日 Excel」· 日历有当月「下载盘点结果」。"],
      },
      {
        target: "count-run-board",
        demo: "count-board",
        title: ["อ่านการ์ดรอบนับ (มุมมอง \"วันนี้\")", "Read the round cards (\"Today\" view)", "读懂轮次卡片（「今天」视图）"],
        body: ["รอบแบ่งเป็นกลุ่ม: ตอนนี้ · รออนุมัติ · ใกล้ถึง · เสร็จแล้ว (รอบเลยเวลาขึ้นก่อน)\nแต่ละการ์ด: ชื่อตาราง · วันและช่วงเวลา · นับถอยหลัง \"เหลือ …\" (สีส้มเมื่อเหลือไม่ถึง 30 นาที) หรือ \"เลยมา …\" สีแดง · แบบนับ · จำนวนรูป/ต้องแนบรูป · Freeze · ใครรับรอบ · แถบความคืบหน้า", "Rounds are grouped: Now · Awaiting approval · Upcoming · Finished (overdue first).\nEach card: schedule name · date and window · countdown \"… left\" (orange under 30 min) or red \"… overdue\" · count type · photos / photo required · Freeze · who took it · progress bar.", "轮次分组：现在 · 待审批 · 即将开始 · 已完成（逾期优先）。\n每张卡片：计划名 · 日期与时间窗 · 倒计时「剩余…」（不足 30 分钟变橙）或红色「已超时…」· 盘点类型 · 照片/须附照片 · 冻结 · 负责人 · 进度条。"],
        tip: ["\"Nok รับรอบนี้ · ช่วยนับได้\" = มีคนเริ่มแล้ว คุณกดเข้าไปช่วยนับรอบเดียวกันได้เลย ไม่ต้องเปิดรอบใหม่", "\"Taken by Nok · you can help\" means it's started — just tap in and help in the same round; don't open a new count.", "「Nok 负责 · 可协助」表示已开始 — 直接进入同一轮协助，不要新开盘点。"],
      },
      {
        target: "count-run-start",
        action: "click",
        title: ["กดเริ่มนับ / นับต่อ / นับซ้ำ", "Start / Continue / Recount", "开始 / 继续 / 复盘"],
        body: ["ปุ่มใหญ่ใต้การ์ดเปลี่ยนตามสถานะ:\n· เริ่มนับ — ถึงเวลาแล้ว (หรือเลยเวลา) · คนแรกที่กดเป็นผู้รับผิดชอบ\n· เริ่มนับก่อนเวลา — ทำได้ก่อนเวลาเริ่มไม่เกิน 12 ชม. (ก่อนนั้นขึ้น \"ยังไม่ถึงเวลา\")\n· นับต่อ / นับซ้ำ — กลับเข้าไปในรอบเดิม\n· ตรวจ/อนุมัติ หรือ ดูผล — หลังส่งตรวจแล้ว\nโหมดพาทำ: กดได้ ระบบจำลองให้ดู ไม่เปิดรอบจริง", "The big button changes with status:\n· Start count — it's time (or overdue); first to press owns it.\n· Start early — allowed up to 12 h before the start (before that: \"Not yet\").\n· Continue / Recount — back into the same round.\n· Review or View result — after submission.\nPractice mode: you can press it — it's simulated, no real round opens.", "大按钮随状态变化：\n· 开始盘点 — 已到时间（或逾期），先点者负责。\n· 提前开始 — 最多提前 12 小时（更早显示「未到时间」）。\n· 继续 / 复盘 — 回到同一轮。\n· 审核或查看结果 — 提交之后。\n练习模式：可以点 — 仅模拟，不会真正开启。"],
        tip: ["เริ่มช้ากว่ากำหนดก็ยังนับได้ แต่ระบบบันทึกว่า \"ช้า\" ให้หัวหน้าเห็น — ถ้ารู้ว่าไม่ทัน ขอให้หัวหน้าขยายเวลาก่อน", "You can still count after the due time, but it's flagged \"late\" for your leader — if you know you'll miss it, ask for an extension first.", "超时仍可盘点，但会标记「迟」给主管看 — 预计赶不上请先请主管延长。"],
      },
      {
        target: "count-kind-choose",
        demo: "count-choose",
        title: ["เลือก นับแบบกล่อง หรือ นับแบบ SN", "Choose box count or serial count", "选择按箱或序列号盘点"],
        body: ["ถ้าตารางให้พนักงานเลือก จะมีหน้าต่างนี้ขึ้นตอนกดเริ่ม (ถ้าหัวหน้ากำหนดไว้แล้วจะข้ามขั้นนี้):\n· นับแบบกล่อง — เร็ว กรอกจำนวนที่เหลือของทุกสินค้า (1 กล่อง = 1 ชิ้น) ไม่ต้องสแกน\n· นับแบบ SN — ละเอียด สแกนทุกเครื่อง รู้ว่าเครื่องไหนหาย/เกิน/ขายไปแล้ว · สินค้าไม่มี SN ยังกรอกจำนวน", "If the schedule lets staff choose, this window appears when you start (skipped if the leader fixed the type):\n· Box count — fast: enter the remaining qty of every product (1 box = 1 unit), no scanning.\n· Serial count — detailed: scan every unit to see which are missing/extra/sold; non-serial items still by qty.", "若计划允许员工选择，开始时会弹出此窗口（主管已指定则跳过）：\n· 按箱 — 快：输入每个商品剩余数量（1 箱 = 1 件），无需扫码。\n· 序列号 — 详细：逐台扫描，知道哪台缺失/多出/已售；无 SN 商品仍按数量。"],
        tip: ["ทำไมนับกล่องไม่ปรับยอดสินค้ามี SN: นับได้ 4 แต่ระบบมี 5 — ระบบไม่รู้ว่า \"เครื่องไหน\" หาย จึงแสดงผลต่างให้เห็นแต่ไม่ตัด SN ใดทิ้ง ต้องนับแบบ SN ตามเพื่อระบุเครื่อง", "Why box counts don't post serial items: you count 4, the system has 5 — it can't tell which unit is missing, so it shows the variance but removes no SN. A serial count is needed to identify the unit.", "为何按箱不调整 SN 商品：盘到 4 台、系统有 5 台 — 系统不知道是哪台丢了，所以只显示差异、不删除任何 SN，需再做 SN 盘点找出那台。"],
      },
      {
        demo: "count-sheet",
        title: ["หัวจอรอบนับ: แบบนับ + เวลาที่เหลือ", "Count header: type + time left", "盘点页头：类型 + 剩余时间"],
        body: ["หลังกดเริ่ม ระบบพาไปหน้ารอบนับ หัวจอมีป้าย \"นับแบบกล่อง\" หรือ \"นับแบบ SN\" และป้ายชื่อตารางพร้อมนับถอยหลัง \"เหลือ …\" (กลายเป็นสีแดง \"เลยมา …\" เมื่อเกินเวลา) รวมถึง Freeze/Cut-off และ Blind\nถ้าเป็นนับแบบกล่อง จะมีกล่องสีเขียวอมฟ้าเตือนว่า สินค้ามี SN เห็นผลต่างแต่ไม่ปรับยอดอัตโนมัติ และใต้ชื่อสินค้ามี SN ก็มีข้อความเตือนเดียวกัน", "After starting you land on the count page. The header shows \"Box count\" or \"Serial count\", the schedule name with a countdown \"… left\" (turns red \"… overdue\" when late), plus Freeze/Cut-off and Blind.\nIn a box count, a teal note reminds you that serial products show a variance but aren't auto-posted — the same note appears under each serial product.", "开始后进入盘点页。页头显示「按箱」或「序列号」、计划名与倒计时「剩余…」（超时变红「已超时…」），以及冻结/Cut-off 和盲盘。\n按箱盘点时，青色提示说明 SN 商品只显示差异不自动调整，每个 SN 商品名下也有同样提示。"],
      },
      {
        target: "pos-count-qty",
        action: "input",
        expect: { pattern: "^\\d+$", example: ["4", "4", "4"] },
        title: ["นับและกรอกจำนวน", "Count and enter quantities", "盘点并填写数量"],
        body: ["ลองกรอกจำนวนที่นับได้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ช่องว่าง = ยังไม่นับ (ไม่ใช่ 0) ถ้าไม่มีของจริงให้กรอก 0\nนับแบบกล่อง: ทุกสินค้ากรอกจำนวน รวมถึงสินค้ามี SN · นับแบบ SN: สินค้ามี SN กดปุ่ม \"สแกน SN\" แล้วยิงทุกเครื่องที่เห็นจริง\nระบบบันทึกอัตโนมัติระหว่างนับ ช่วยกันนับหลายคนพร้อมกันได้", "Try entering the counted qty (optional — press Next for a sample). Blank = not counted (not 0); if there's none, enter 0.\nBox count: every product by qty, serial items included. Serial count: for serial items press \"Scan SN\" and scan every unit you find.\nProgress autosaves, and several people can count at once.", "输入实盘数量（非必填 — 点下一步自动填入示例）。空白 = 未盘（不是 0），确实没有请填 0。\n按箱：所有商品填数量，含 SN 商品。序列号：SN 商品点「扫 SN」逐台扫描。\n系统自动保存，可多人同时盘点。"],
        tip: ["คอลัมน์ \"ผู้นับ · เวลา\" บันทึกชื่อและเวลาของคนที่กรอกแต่ละรายการอัตโนมัติ (↻ = คนนับซ้ำ) — ใช้บัญชีของตัวเองเสมอ อย่านับด้วยบัญชีเพื่อน", "The \"Counted by · time\" column records who entered each line and when (↻ = recount) — always use your own account, never a colleague's.", "「盘点人 · 时间」列自动记录每行的录入人和时间（↻ = 复盘人）— 务必用自己的账户。"],
      },
      {
        target: "count-evidence",
        demo: "count-sheet",
        title: ["ถ่ายรูปหลักฐาน", "Take photo evidence", "拍照取证"],
        body: ["กล่อง \"รูปหลักฐาน\": กด \"ถ่ายรูป\" (เปิดกล้อง) หรือ \"เลือกรูป\" เพื่อแนบรูปทั้งรอบ เช่น ชั้นวาง กองกล่อง\nรูปรายสินค้า: กดปุ่มกล้องในคอลัมน์ \"รูป\" ของแถวนั้น — ตัวเลขบนปุ่ม = จำนวนรูปของสินค้านั้น\nถ้าป้าย \"ตารางนี้บังคับแนบรูป\" ขึ้น ต้องมีอย่างน้อย 1 รูปก่อนส่งตรวจ (กล่องจะมีขอบสีส้มเตือน)", "\"Photo evidence\" box: press \"Take photo\" (camera) or \"Choose\" to attach round-level photos, e.g. shelves or box stacks.\nPer-item: tap the camera in that row's \"Photo\" column — the number on it is that item's photo count.\nIf \"Required by schedule\" shows, you need at least 1 photo before submitting (the box gets an orange outline).", "「照片证据」框：点「拍照」（相机）或「选择」附上整轮照片，如货架、箱堆。\n单品：点该行「照片」列的相机 — 按钮上的数字是该商品照片数。\n显示「必须附照片」时，提交前至少需 1 张（框会有橙色边框提醒）。"],
        tip: ["รูป JPG/PNG/WEBP/HEIC ไม่เกิน 10MB ครั้งละไม่เกิน 10 รูป · ถ่ายให้เห็นป้าย SN/บาร์โค้ดชัด · ลบได้เฉพาะรูปของตัวเองก่อนอนุมัติ (ระบบเก็บไฟล์จริงไว้เป็นหลักฐาน)", "JPG/PNG/WEBP/HEIC up to 10MB, max 10 per upload · make SN labels/barcodes readable · you can delete only your own photos before approval (the file is kept as evidence).", "JPG/PNG/WEBP/HEIC，单张 ≤10MB，每次 ≤10 张 · 拍清 SN 标签/条码 · 审批前只能删除自己的照片（原文件仍保留作证据）。"],
      },
      {
        target: "count-ow-col",
        demo: "count-sheet",
        title: ["คอลัมน์ \"คลังกลาง\" (สาขาผูก OneWarehouse)", "The \"Central WH\" column (OneWarehouse branches)", "「中央仓」列（绑定 OneWarehouse 的门店）"],
        body: ["สาขาที่ผูกคลังกลางจะเห็นยอด 3 ทาง: นับได้ · ระบบ POS · คลังกลาง\n\"คลังกลาง\" = ยอดใน OneWarehouse/JST − บิลที่ขายแล้วแต่ JST ยังไม่ตัด · ชี้ที่ตัวเลขเพื่อดูคงคลัง / บิลรอเข้า JST / ขายได้ (หักจองแล้ว)\nช่องสีส้ม = 3 ยอดไม่ตรงกัน · อ่านอย่างเดียว ไม่แก้ยอดคลังกลาง · กด \"อ่านใหม่\" เพื่อดึงยอดล่าสุด", "Linked branches see three numbers: counted · POS · central.\n\"Central WH\" = OneWarehouse/JST on-hand − bills sold but not yet deducted in JST. Hover the number for on-hand / pending bills / sellable (after locks).\nOrange cell = the three don't match. Read-only — it never changes central stock. Press \"Refresh\" for the latest.", "已绑定的门店可看到三个数：实盘 · POS · 中央仓。\n「中央仓」= OneWarehouse/JST 库存 − 已售但 JST 尚未扣减的单据。悬停可看库存 / 待同步单 / 可售（扣除锁定后）。\n橙色 = 三者不一致。只读，不会修改中央仓。点「刷新」获取最新数。"],
        tip: ["ยอดไม่ตรงไม่ได้แปลว่าของหายเสมอ: ของจองหรือถูกล็อกใน JST (ลดยอด \"ขายได้\" แต่ยังอยู่ในคลัง) · บิลที่ยังไม่ซิงก์เข้า JST · ของระหว่างโอน — ตรวจสาเหตุก่อน แล้วแจ้งหัวหน้าให้ปรับที่ OneWarehouse · รอบ Blind จะเห็นคอลัมน์นี้หลังส่งตรวจ", "A mismatch isn't always a loss: stock reserved/locked in JST (lowers \"sellable\" but still on hand) · bills not yet synced to JST · items in transit — find the cause, then ask your leader to adjust in OneWarehouse. Blind counts show this column after submission.", "不一致不一定是丢货：JST 中预留/锁定的库存（降低「可售」但仍在库）· 尚未同步到 JST 的单据 · 调拨在途 — 先查原因，再请主管在 OneWarehouse 调整。盲盘提交后才显示此列。"],
      },
      {
        target: "pos-count-submit",
        action: "click",
        demo: "count-confirm",
        title: ["ส่งตรวจ และยืนยันชื่อผู้นับ", "Submit and confirm who counted", "提交并确认盘点人"],
        body: ["นับครบแล้วกด \"ส่งตรวจ\" — หน้าต่าง \"ยืนยันส่งผลนับ\" แสดง \"ยืนยันส่งผลนับโดย\" ชื่อและรูปของคุณ เวลา เลขที่รอบ แบบนับ จำนวนรายการที่นับแล้ว และจำนวนรูป\nตรวจแล้วกด \"ยืนยันส่งตรวจ\" (หรือ \"กลับไปนับต่อ\") · ไม่ต้องเซ็นชื่อ ระบบใช้บัญชีที่ล็อกอินอยู่\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "When done press \"Submit\" — the \"Confirm submission\" window shows \"Submitted by\" with your name and photo, the time, count no., type, lines counted and photo count.\nCheck and press \"Confirm & submit\" (or \"Back\"). No signature — the logged-in account is used.\nPractice mode: go ahead — it's simulated, nothing is saved.", "盘完点「提交」— 「确认提交」窗口显示「提交人」您的姓名与头像、时间、单号、类型、已盘行数和照片数。\n核对后点「确认提交」（或「返回」）。无需签名，使用当前登录账户。\n练习模式：可直接点 — 仅模拟，不会保存。"],
        tip: ["ชื่อไม่ใช่คุณ? อย่ากดยืนยัน — ออกจากระบบแล้วเข้าด้วยบัญชีตัวเอง · ตารางบังคับรูปแต่ยังไม่มีรูป ปุ่มยืนยันจะกดไม่ได้ ให้ปิดหน้าต่างแล้วถ่ายรูปก่อน", "Not your name? Don't confirm — log out and sign in as yourself. If photos are required and none are attached, the confirm button is disabled — close it and take a photo first.", "不是您的名字？不要确认 — 退出后用自己的账户登录。若须附照片但没有，确认按钮不可点 — 关闭窗口先拍照。"],
      },
      {
        target: "count-run-start",
        title: ["ต้องนับซ้ำ", "Recount", "复盘"],
        body: ["ถ้าผลต่างเกินเกณฑ์ รอบเปลี่ยนเป็น \"ต้องนับซ้ำ\" — การ์ดในงานของฉันมีป้ายส้มและปุ่ม \"นับซ้ำ\" กดเข้าไปนับเฉพาะรายการที่ไฮไลต์ แล้วส่งตรวจอีกครั้ง\nถ้าตารางกำหนดให้นับซ้ำโดย \"คนละคน\" ผู้นับรอบแรกจะแก้รายการนั้นไม่ได้ — ส่งต่อให้เพื่อนร่วมงาน", "If variances exceed the threshold, the round becomes \"Recount\" — the card in My work shows an orange tag and a \"Recount\" button. Count only the highlighted lines and submit again.\nIf the schedule requires a different person, the first counter can't edit those lines — hand it to a colleague.", "若差异超阈值，轮次变为「需复盘」— 我的工作中的卡片显示橙色标签和「复盘」按钮。只盘高亮行后再次提交。\n若计划要求他人复盘，初盘人无法修改这些行 — 交给同事。"],
        tip: ["นับซ้ำตามของจริง อย่าแก้ให้เท่ายอดระบบ — คอลัมน์ผู้นับเก็บชื่อทั้งคนนับรอบแรกและรอบซ้ำ", "Recount what's really there — never type the system number. Both counters' names are kept.", "按实物复盘，不要照抄系统数 — 初盘与复盘人的姓名都会保留。"],
      },
      {
        target: "pos-count-approve",
        title: ["อนุมัติผลนับ", "Approval", "审批"],
        body: ["หัวหน้าหรือผู้มีสิทธิ์อนุมัติ (ไม่ใช่คนนับ) ตรวจนับขาด/นับเกินและมูลค่า แล้วกด \"อนุมัติ\" ระบบปรับสต๊อกตามผลต่างครั้งเดียว\n· นับแบบกล่อง: สินค้ามี SN ไม่ถูกปรับ (แสดงผลต่างไว้ให้นับ SN ตามต่อ)\n· สาขาผูก OneWarehouse: ได้เป็นรายงานผลต่างไปปรับใน OneWarehouse ยอดใน POS ไม่เปลี่ยน\nรอบในงานของฉันย้ายไปกลุ่ม \"เสร็จแล้ว\"", "A leader or approver (not the counter) reviews short/over quantities and value, then presses \"Approve\" — stock is adjusted once.\n· Box count: serial products are not posted (variance stays visible for an SN follow-up).\n· OneWarehouse branches: you get a variance report to adjust in OneWarehouse; POS stock doesn't change.\nThe round moves to \"Finished\" in My work.", "主管或审批人（非盘点人）核对盘亏/盘盈与金额后点「批准」，系统一次性调整库存。\n· 按箱：SN 商品不调整（差异保留，待 SN 复查）。\n· 绑定 OneWarehouse 的门店：生成差异报告，到 OneWarehouse 调整，POS 库存不变。\n轮次移到我的工作「已完成」。"],
        tip: ["ส่งแล้วแก้เองไม่ได้ ถ้าพบว่านับผิด ให้บอกผู้อนุมัติก่อนอนุมัติ", "You can't edit after submitting — if you spot a mistake, tell the approver before they approve.", "提交后不能自行修改 — 发现错误请在审批前告知审批人。"],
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
        title: ["กล่องสรุป 6 ช่อง (กดเพื่อกรอง)", "Six summary tiles (tap to filter)", "六个汇总块（点击筛选）"],
        body: ["รอฉันทำ · รอรับเข้า · รอส่งออก · ระหว่างทาง · มีปัญหา · ค้างเกินกำหนด\n“รอฉันทำ” = ใบที่ขั้นตอนตอนนี้เป็นหน้าที่ของคุณ (รับเข้า / สแกนออก / ยืนยันส่ง / อนุมัติ) · “ค้างเกินกำหนด” = ค้างสถานะเดิมนานเกินเกณฑ์ (อนุมัติ 24 ชม. · จัดส่ง 48 ชม. · ขนส่ง/รับ 72 ชม.)", "Needs me · To receive · To ship · In transit · Issues · Overdue.\n“Needs me” = transfers whose current step is yours (receive / scan out / dispatch / approve) · “Overdue” = stuck in a status beyond the SLA (approval 24h · dispatch 48h · transit/receive 72h).", "待我处理 · 待收货 · 待发货 · 运输中 · 异常 · 逾期。\n「待我处理」= 当前步骤由您负责的单据（收货 / 扫出 / 发货 / 审批）·「逾期」= 停留在同一状态超过时限（审批 24 小时 · 发货 48 小时 · 运输/收货 72 小时）。"],
        tip: ["เริ่มทุกวันที่ “รอฉันทำ” แล้วตามด้วย “ค้างเกินกำหนด” — ตัวเลขแดงคือสิ่งที่ต้องรีบทำ", "Start each day with “Needs me”, then “Overdue” — red numbers are urgent.", "每天先看「待我处理」，再看「逾期」——红色数字最紧急。"],
      },
      {
        target: "pos-transfer-buckets",
        title: ["ชิปกรอง: กลุ่มงาน + ทิศทาง", "Filter chips: work group + direction", "筛选标签：工作分组 + 方向"],
        body: ["ชิปแถวแรก: รอฉันทำ (เปิดมาเจอก่อน) · กำลังดำเนินการ · มีปัญหา · เสร็จแล้ว · ทั้งหมด — แต่ละชิปมีตัวเลขจำนวน\nชิปทิศทางอยู่ต่อกันในแถวเดียว: ทุกทิศ · ขาเข้า · ขาออก (ไม่ต้องหาที่มุมขวาบนแล้ว) · ช่องค้นหาหาได้ทั้งเลขโอน สาขา SKU และ SN", "First chips: Needs me (shown first) · Active · Issues · Done · All — each with a count.\nDirection chips sit in the same row: Both · Incoming · Outgoing (no longer a top-right select) · the search box finds transfer no., branch, SKU and SN.", "第一组标签：待我处理（默认优先显示）· 进行中 · 异常 · 完成 · 全部——均带数量。\n方向标签在同一行：全部方向 · 入库 · 出库（不再在右上角下拉选择）· 搜索框可查调拨单号、门店、SKU 和 SN。"],
        tip: ["ของมาส่งที่ร้าน: เลือก “ขาเข้า” หรือยิง SN จากกล่องในช่องค้นหา จะเจอใบโอนของกล่องนั้นทันที", "Goods at the door? Choose “Incoming”, or scan an SN from the box into search to find its transfer at once.", "货物到店：选「入库」，或在搜索框扫描箱上的 SN，立即找到对应调拨单。"],
      },
      {
        target: "pos-transfer-row",
        action: "click",
        title: ["อ่านคอลัมน์ “ต้องทำ” แล้วเปิดใบโอน", "Read “Next step”, then open the transfer", "看「下一步」列再打开调拨单"],
        body: ["แต่ละแถว: เลขโอน (จุดม่วง = รอฉันทำ) · ทิศทาง เข้า/ออก · คู่โอน · สถานะ · ต้องทำ · ชิ้น · ผลต่าง · อายุ — แถวที่รอคุณเป็นพื้นม่วงอ่อน แถวที่ค้างเกินกำหนดเป็นพื้นแดงอ่อน\nคอลัมน์ “ต้องทำ” บอกงานถัดไปเป็นประโยค เช่น “ของมาถึง — สแกน SN/ใส่จำนวน แล้วกดรับสินค้า” · กดแถวหรือปุ่ม “รับเข้า” ท้ายแถวเพื่อเปิดใบโอน", "Each row: transfer no. (purple dot = needs me) · direction in/out · other branch · status · next step · qty · issues · age — rows waiting for you are light purple, overdue rows light red.\nThe “Next step” column spells out the job, e.g. “Arrived — scan SN / enter qty, then receive” · tap the row or the “Receive” button at its end to open it.", "每行：调拨单号（紫点 = 待我处理）· 方向 入/出 · 对方门店 · 状态 · 下一步 · 件数 · 差异 · 时长——待您处理的行为浅紫色，逾期行为浅红色。\n「下一步」列直接写出要做的事，例如「已到 — 扫描SN/填数量后收货」· 点该行或行尾「收货」按钮打开调拨单。"],
        tip: ["ในใบโอนมีแท็บ ภาพรวม / Timeline และกล่อง “สิ่งที่ต้องทำตอนนี้” ด้านบน · คลิกขวาที่แถว: พิมพ์ใบ CO · คัดลอกเลขโอน/เลขพัสดุ · ดูใบโอนกับคู่นี้ทั้งหมด", "Inside: Overview / Timeline tabs and a “Next:” box on top · right-click a row: print CO · copy transfer/tracking no. · all transfers with this branch.", "单内有 概览 / 时间线 标签及顶部「下一步」提示框 · 右键行：打印 CO · 复制调拨/运单号 · 与该门店的全部调拨。"],
      },
      {
        target: "pos-transfer-scan",
        action: "click",
        title: ["สแกนรับทีละ SN", "Scan in each SN", "逐个扫入 SN"],
        body: ["กด \"สแกนรับ\" แล้วยิง SN ที่ได้รับจริง ระบบเทียบกับที่ส่งมา: ครบ / ขาด / ไม่ตรง (ไม่ได้อยู่ในใบ) / ซ้ำ\nสินค้าไม่มี SN ให้กรอกจำนวนที่รับจริง\nกด \"สแกนรับ\" ที่บรรทัดสินค้ามี SN เพื่อเปิดหน้าต่างสแกน", "Tap \"Scan in\" and scan the SNs you actually received. They're checked against what was shipped: complete / missing / not shipped / duplicate.\nFor non-serial items enter the received qty.\nTap \"Scan in\" on an SN line to open the scan window.", "点「扫入」扫描实收 SN，系统与发货比对：齐全/缺/不符（不在单内）/重复。\n无 SN 商品填写实收数量。\n在 SN 商品行点“扫入”打开扫描窗口。"],
        tip: ["สแกนตามของจริงเสมอ อย่าสแกนตามใบ — ของขาด/เกินจะถูกเปิดเป็นเคสให้ติดตาม", "Scan what's really in the box, not what the paper says — shortages/extras become cases to follow up.", "按实物扫描，不要照单扫 — 缺货/多货会生成跟进案例。"],
      },
      {
        target: "pos-serial-input",
        action: "input",
        expect: { pattern: "^[A-Za-z0-9-]{6,}$", example: ["SN2026TEST01", "SN2026TEST01", "SN2026TEST01"] },
        title: ["ฝึกยิง/พิมพ์ SN ที่ได้รับ", "Practise scanning a received SN", "练习扫入收到的 SN"],
        body: ["ลองพิมพ์ SN ตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) แล้วกด Enter หรือ + เพื่อเพิ่มลงรายการ\nเครื่องสแกนยิงต่อกันได้เลย ระบบกันซ้ำและกันเกินจำนวนให้", "Type a sample SN (optional — press Next and we'll fill in a sample), then Enter or + to add it.\nA scanner can fire them one after another; duplicates and over-count are blocked.", "输入示例 SN（非必填 — 点下一步系统自动填入示例），按回车或 + 加入列表。\n扫码枪可连续扫描，系统会拦截重复和超量。"],
        tip: ["ยิงจากสติกเกอร์บนตัวเครื่อง/กล่องจริงทีละชิ้น — ห้ามยิงจากใบโอนหรือรายการที่พิมพ์มา", "Scan from the sticker on each actual unit/box — never from the transfer sheet or a printed list.", "逐件扫实物/包装上的标签 — 不要扫调拨单或打印清单。"],
      },
      {
        target: "pos-serial-save",
        action: "click",
        title: ["บันทึก SN ที่สแกน", "Save the scanned SNs", "保存已扫 SN"],
        body: ["กด \"บันทึก\" เพื่อเก็บรายการ SN กลับไปที่บรรทัด แล้วจะเห็น ครบ / ขาด / ไม่ตรง / ซ้ำ ที่บรรทัดนั้น (ยังไม่ใช่การรับสินค้า)", "Tap Save to put the SN list back on the line — you'll then see complete / missing / not shipped / duplicate on it (this doesn't receive yet).", "点“保存”把 SN 列表带回该行，随后显示齐全/缺少/不符/重复（此时尚未收货）。"],
        tip: ["ขึ้น \"ไม่ตรง\" = SN ไม่ได้อยู่ในใบโอน วางเครื่องนั้นแยกไว้ อย่าเอาไปขาย จนกว่าจะเคลียร์เคส", "\"Not shipped\" = the SN isn't on this transfer — set that unit aside and don't sell it until the case is cleared.", "“不符”= 该 SN 不在本调拨单 — 单独放置，结案前不要销售。"],
      },
      {
        target: "pos-transfer-receive",
        action: "click",
        title: ["กด \"รับสินค้า\"", "Tap \"Receive\"", "点「收货」"],
        body: ["ตรวจครบแล้วกดรับ สต๊อกของที่ได้รับจะเข้าสาขาทันที ส่วนที่ไม่ตรงจะถูกบันทึกเป็นผลต่างให้ทีมติดตาม\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "Once checked, tap Receive. Received stock enters your branch immediately; mismatches are recorded as discrepancies to follow up.\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "核对后点「收货」，实收库存立即入店；不符部分记为差异供跟进。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ของขาด/เกินไม่ต้องรอ — กดรับตามของจริงได้เลย ระบบเปิดเคสผลต่างให้ทีมติดตามเอง", "Missing or extra items? Don't wait — receive what's really there; the system opens a variance case for follow-up.", "缺货或多货不用等 — 按实物收货，系统会自动开差异单跟进。"],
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
        target: "pos-receive-incoming",
        title: ["ของที่กำลังส่งเข้า: รับที่หน้าโอนสินค้า", "Incoming transfers: receive in Transfers", "在途调入：在调拨页收货"],
        body: ["กล่องสรุปบนสุด: ใบรอรับเข้า · ชิ้นที่ค้างรับ · ใบมีผลต่าง · รับเข้าวันนี้\nถ้ามีของโอนมาจากสาขา/คลัง ตาราง “รอรับเข้า / มีผลต่าง” จะขึ้น: เลขที่ใบโอน · จาก · สถานะ · ส่งมา (คาด) · รับแล้ว · ค้างรับ · ผลต่าง — แถวที่มีผลต่างเป็นพื้นแดงอ่อน\nใบโอนต้องรับที่หน้า “โอนย้ายสินค้า” (สแกน SN ตามจริง) — กดลิงก์ “สแกนรับที่หน้าโอนสินค้า” หรือคลิกแถว", "Top tiles: awaiting receipt · units outstanding · with discrepancy · received today.\nIf goods are on the way from a branch/warehouse, an “Awaiting receipt / discrepancies” table appears: transfer no. · from · status · expected · received · outstanding · discrepancy — rows with a discrepancy are light red.\nTransfers are received on the Transfers page (scan real SNs) — tap “Scan to receive in Transfers” or click the row.", "顶部汇总：待收货单 · 待收件数 · 有差异 · 今日入库。\n若有门店/仓库调入的货，会出现「待收货 / 有差异」表：调拨单号 · 来自 · 状态 · 应收 · 已收 · 待收 · 差异——有差异的行为浅红色。\n调拨单须在「调拨」页收货（按实物扫 SN）——点「前往调拨收货」链接或点击该行。"],
        tip: ["ของจากสาขา/คลังห้ามรับซ้ำในหน้านี้ — สต๊อกจะเกินจริง หน้านี้ใช้เฉพาะของที่ผู้จัดจำหน่ายส่งตรงถึงร้าน", "Never receive branch/warehouse goods again on this page — stock would be overstated. This page is only for supplier deliveries straight to the store.", "门店/仓库调入的货不要在此页重复入库——库存会虚高。此页仅用于供应商直送到店的货。"],
      },
      {
        target: "pos-receive-header",
        action: "input",
        expect: { minLength: 2, example: ["บริษัท ตัวอย่าง จำกัด", "Sample Supplier Co., Ltd.", "Sample Supplier Co., Ltd."] },
        title: ["ผู้จัดจำหน่าย", "Supplier", "供应商"],
        body: ["ลองพิมพ์ชื่อผู้จัดจำหน่ายตามใบส่งของ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nใช้ชื่อเดียวกันทุกครั้ง (สะกดเหมือนเดิม) จะค้นประวัติรับเข้าง่าย", "Type the supplier name from the delivery note (optional — press Next and we'll fill in a sample).\nUse the same spelling every time so receipt history is easy to search.", "按送货单输入供应商名称（非必填 — 点下一步系统自动填入示例）。\n每次用相同写法，方便查入库记录。"],
        tip: ["เทียบชื่อบนใบส่งของกับกล่องก่อนรับ — ของมาผิดร้าน/ผิดผู้ขาย ห้ามรับเข้า", "Check the delivery note against the boxes first — goods for another shop or supplier must not be received.", "先核对送货单与箱子 — 不是本店或供应商不符的货不要收。"],
      },
      {
        target: "pos-receive-po",
        action: "input",
        expect: { minLength: 3, example: ["PO-2026-0001", "PO-2026-0001", "PO-2026-0001"] },
        title: ["เลข PO / อ้างอิง", "PO / reference", "采购单号/参考号"],
        body: ["ลองพิมพ์เลข PO ตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nใส่เลขใบสั่งซื้อหรือเลขใบส่งของ ฝ่ายบัญชีใช้จับคู่กับใบแจ้งหนี้", "Type a sample PO number (optional — press Next and we'll fill in a sample).\nUse the purchase-order or delivery-note number — accounting matches it to the invoice.", "输入示例采购单号（非必填 — 点下一步系统自动填入示例）。\n填写采购单号或送货单号，财务用于与发票对账。"],
        tip: ["ไม่มีเลข PO ให้ใส่เลขใบส่งของแทน อย่าเว้นว่าง — ใบรับที่ไม่มีอ้างอิงตรวจย้อนยาก", "No PO? Use the delivery-note number instead of leaving it blank — receipts without a reference are hard to trace.", "没有采购单号就填送货单号，别留空 — 无参考号的入库单难以追溯。"],
      },
      {
        target: "pos-receive-note",
        action: "input",
        expect: { minLength: 3, example: ["ส่งครบตามใบส่งของ", "Matches the delivery note", "与送货单一致"] },
        title: ["หมายเหตุ", "Note", "备注"],
        body: ["ลองพิมพ์หมายเหตุตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nเช่น กล่องบุบ ของมาไม่ครบ ส่งตามมาทีหลัง", "Type a sample note (optional — press Next and we'll fill in a sample).\nE.g. dented box, short delivery, rest to follow.", "输入示例备注（非必填 — 点下一步系统自动填入示例）。\n如：箱子压坏、少送、余货后补。"],
        tip: ["ของมาไม่ครบ ให้รับเฉพาะที่มาจริง แล้วเขียนในหมายเหตุว่าขาดอะไร", "Short delivery? Receive only what arrived and note what's missing.", "少送时只收实到数量，并在备注写明缺什么。"],
      },
      {
        target: "pos-receive-pick",
        action: "input",
        expect: { minLength: 2, example: ["ANK", "ANK", "ANK"] },
        title: ["เพิ่มสินค้า: สแกนบาร์โค้ด หรือค้นแล้ว Enter", "Add items: scan a barcode or search + Enter", "添加商品：扫条码或搜索后回车"],
        body: ["ลองพิมพ์ชื่อ/SKU (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) รายการที่ตรงจะขึ้นใต้ช่องพร้อมยอดคงเหลือ แตะรายการหรือกด Enter เพื่อเพิ่ม · ยิงบาร์โค้ดจากกล่องก็เพิ่มได้ทันที\nในตาราง: คงเหลือ (เดิม) · รับเข้า (แก้จำนวนได้) · หลังรับ · ถังขยะ = ลบบรรทัด — ปุ่มด้านบนสรุป “+n ชิ้น · m รายการ”", "Try typing a name/SKU (optional — press Next for a sample). Matches appear below with on-hand qty; tap one or press Enter to add · scanning a box barcode adds it straight away.\nIn the table: on hand (before) · receive qty (editable) · after · bin = remove the line — the header sums up “+n units · m lines”.", "试着输入名称/SKU（非必填——点下一步填入示例），下方显示匹配商品及现有库存，点选或按 Enter 添加 · 扫描包装条码可直接添加。\n表格中：现有（原）· 入库量（可修改）· 入库后 · 垃圾桶 = 删除该行——顶部汇总「+n 件 · m 行」。"],
        tip: ["ยิงบาร์โค้ดทีละกล่องได้เลย ไม่ต้องคลิก · ตรวจคอลัมน์ “หลังรับ” ให้สมเหตุผลก่อนกดรับเข้า", "Scan box after box — no clicking needed · check the “After” column makes sense before receiving.", "可逐箱连续扫码，无需点击 · 入库前检查「入库后」列是否合理。"],
      },
      {
        target: "pos-receive-submit",
        action: "click",
        title: ["กด \"รับเข้าสต๊อก\"", "Tap \"Receive\"", "点「入库」"],
        body: ["ตรวจจำนวนให้ตรงกับของจริงแล้วกด ระบบออกเลขใบรับ และเพิ่มสต๊อกทันที\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "Check quantities against the actual goods, then tap. A receipt number is issued and stock increases.\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "核对数量与实物一致后点击，系统生成入库单号并增加库存。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ปุ่มกดไม่ได้ = ยังไม่มีสินค้าในตาราง หรือสาขาผูกคลังกลาง (ต้องรับผ่านคลังกลาง)", "Disabled = no items in the table, or the branch is linked to the central warehouse (receive there instead).", "不可点 = 表格中无商品，或门店已对接中央仓（需在中央仓入库）。"],
      },
      {
        target: "pos-receive-recent",
        title: ["ประวัติรับเข้าล่าสุด", "Recent receipts", "最近入库"],
        body: ["ตาราง “รับเข้าล่าสุด”: เลขที่รับเข้า · เวลา · ผู้จัดจำหน่าย · เลข PO · สินค้า · ชิ้น (+) · ผู้รับ · หมายเหตุ\nกดหัวคอลัมน์เพื่อเรียง/กรอง · คลิกขวาเพื่อคัดลอกเลขที่ · ดาวน์โหลดได้เฉพาะ Excel (ไม่มีลิงก์แชร์ เพราะมีชื่อผู้จัดจำหน่าย/ผู้รับภายใน)", "The “Recent receipts” table: receipt no. · time · supplier · PO · items · units (+) · received by · note.\nTap headers to sort/filter · right-click to copy the number · Excel download only (no share link — it contains internal supplier/receiver names).", "「最近入库」表：入库单号 · 时间 · 供应商 · 采购单 · 商品 · 件数（+）· 收货人 · 备注。\n点表头排序/筛选 · 右键复制单号 · 仅可下载 Excel（无分享链接，含内部供应商/收货人信息）。"],
        tip: ["ผู้จัดจำหน่ายโทรถามว่ารับของแล้วหรือยัง ค้นด้วยเลข PO ในตารางนี้ได้เลย", "Supplier asks if their delivery was received? Filter this table by PO number.", "供应商来电询问是否已收货时，可在此表按采购单号筛选。"],
      },
      {
        title: ["รับเข้าเรียบร้อย", "Done", "完成"],
        body: ["สินค้าพร้อมขายที่หน้าขายทันที ถ้ารับผิด ให้แจ้งหัวหน้าทำรายการปรับสต๊อก", "Items are sellable right away. If you received wrongly, ask a supervisor to make a stock adjustment.", "商品立即可售。若入库有误，请主管进行库存调整。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 11) ขายสินค้ามี SN และของแถม
  // ------------------------------------------------------------------
  {
    id: "pos-sn-gifts",
    group: "pos",
    title: ["ขายสินค้ามี SN และของแถม", "Selling serialised items & gifts", "销售带 SN 商品与赠品"],
    summary: ["สแกน SN ให้ตรงเครื่องจริง · กติกาหน้าต่าง SN · การตรวจ SN กับคลังกลาง · ของแถมแคมเปญอัตโนมัติ เปลี่ยนของแถม · ทำของแถมเอง · ปัญหาของแถมที่พบบ่อย", "Scan the real unit's SN · SN window rules · central SN checks · automatic campaign gifts and changing them · manual gifts · common gift problems", "扫描实物 SN · SN 窗口规则 · 中央仓 SN 校验 · 活动赠品自动加入与更换 · 手动赠品 · 赠品常见问题"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 5,
    perm: "pos.sell",
    steps: [
      {
        title: ["ทำไม SN ต้องตรงเครื่องที่ส่งให้ลูกค้า", "Why the SN must match the unit handed over", "为什么 SN 必须与交付的机器一致"],
        body: ["SN (Serial / IMEI) คือตัวตนของเครื่องแต่ละชิ้น ระบบใช้ SN เพื่อ:\n· ผูกประกันและการคืน/เคลมกับเครื่องจริง\n· ตามรอยว่าเครื่องเดินทางจากไหนมาไหน\n· ส่งบิลเข้าคลังกลาง (JST) ให้ตัดเครื่องถูกชิ้น\nสแกนผิดชิ้น = สต๊อก SN เพี้ยน และลูกค้าเคลมไม่ได้ในภายหลัง", "The SN (serial / IMEI) identifies each unit. It's used to:\n· tie warranty and returns/claims to the real unit\n· trace where the unit travelled\n· send the bill to the central warehouse (JST) so the right unit is deducted\nWrong unit scanned = SN stock goes wrong and the customer can't claim later.", "SN（序列号/IMEI）是每台机器的身份，用于：\n· 将保修与退货/保修申请绑定到实物\n· 追踪机器流转\n· 将单据传给中央仓（JST）扣对机器\n扫错 = SN 库存错乱，顾客日后无法保修。"],
      },
      {
        target: "pos-search",
        action: "input",
        expect: { minLength: 6, example: ["SN2026TEST01", "SN2026TEST01", "SN2026TEST01"] },
        title: ["วิธีเร็วที่สุด: ยิง SN ในช่องค้นหา", "Fastest: scan the SN in the search box", "最快：在搜索框扫 SN"],
        body: ["ยิงบาร์โค้ด SN ที่ตัวเครื่อง/กล่อง แล้ว Enter — ระบบหาสินค้าให้และใส่ SN ในบรรทัดเลย (ขึ้น \"เพิ่มจาก SN: …\")\nถ้า SN อยู่ในตะกร้าแล้ว จะเตือน \"SN … อยู่ในตะกร้าแล้ว\" ไม่เพิ่มซ้ำ\nลองพิมพ์ SN ตัวอย่างในช่องค้นหา (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) — SN ตัวอย่างไม่มีในระบบจริง ถ้ากด Enter จะขึ้นว่าไม่พบ ซึ่งเป็นเรื่องปกติ", "Scan the SN barcode on the unit/box and press Enter — it finds the product and fills the SN (\"Added from SN: …\").\nIf the SN is already in the cart you'll see \"SN … is already in the cart\"; nothing is added twice.\nTry typing a sample SN in the search box (optional — press Next and we'll fill in a sample) — it isn't a real SN, so Enter will say not found; that's expected.", "扫描机身/包装上的 SN 条码并回车 — 系统找到商品并填入 SN（“已按 SN 添加：…”）。\n若该 SN 已在购物车，会提示“SN … 已在购物车中”，不会重复添加。\n试着在搜索框输入示例 SN（非必填 — 点下一步系统自动填入示例） — 它不是真实 SN，按回车会提示未找到，这是正常的。"],
        tip: ["ยิงบาร์โค้ดที่เขียนว่า S/N หรือ IMEI เท่านั้น — บาร์โค้ดสินค้า (EAN) บนกล่องจะได้สินค้าแต่ไม่ได้ SN", "Scan only the barcode labelled S/N or IMEI — the product (EAN) barcode adds the item but not its SN.", "只扫标有 S/N 或 IMEI 的条码 — 包装上的商品条码（EAN）只能加商品，不带 SN。"],
      },
      {
        target: "pos-line-serial",
        action: "click",
        title: ["หรือเปิดหน้าต่าง SN ของบรรทัด", "Or open the line's SN window", "或打开该行的 SN 窗口"],
        body: ["สินค้าที่ต้องมี SN จะมีปุ่มบาร์โค้ด \"สแกนแล้ว/จำนวน\" (สีส้ม = ยังไม่ครบ) กดเพื่อเปิดหน้าต่างสแกน\n(ถ้ายังไม่มีสินค้ามี SN ในตะกร้า อ่านแล้วกด \"ถัดไป\")", "Items that need SNs have a barcode button \"scanned/qty\" (orange = incomplete). Tap it to open the scan window.\n(No SN item in the cart yet? Read and press Next.)", "需要 SN 的商品有条码按钮“已扫/数量”（橙色 = 未扫满），点击打开扫描窗口。\n（购物车里还没有带 SN 的商品？阅读后点“下一步”。）"],
        tip: ["ปุ่มสีเขียว = ครบแล้ว ไม่ต้องสแกนเพิ่ม · จะเปลี่ยนเครื่อง ให้เปิดหน้าต่างนี้ ลบ SN เดิมแล้วยิงเครื่องใหม่", "Green = complete, nothing more to scan. Swapping units? Open this window, delete the old SN and scan the new one.", "绿色 = 已扫满。要换机器时打开此窗口，删除旧 SN 再扫新的。"],
      },
      {
        target: "pos-serial-input",
        action: "input",
        expect: { pattern: "^[A-Za-z0-9-]{6,}$", example: ["SN2026TEST01", "SN2026TEST01", "SN2026TEST01"] },
        title: ["ฝึกพิมพ์ SN", "Practice typing an SN", "练习输入 SN"],
        body: ["ลองพิมพ์ SN ตัวอย่างในช่องนี้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) (ใช้เครื่องสแกนยิงต่อกันได้เลย) — กด Enter หรือ + เพื่อเพิ่มลงรายการ\nยังไม่บันทึกจนกว่าจะกด \"บันทึก (n/จำนวน)\" ถ้าแค่ฝึก กด \"ยกเลิก\"", "Type a sample SN here (a scanner can fire them one after another) — Enter or + adds it to the list.\nNothing is saved until \"Save (n/qty)\"; if practising, press Cancel.", "在此输入示例 SN（扫码枪可连续扫描）— 回车或 + 加入列表。\n点“保存 (n/数量)”前不会保存；练习时点“取消”。"],
        tip: ["เครื่องสแกนส่วนใหญ่กด Enter ให้เองหลังยิง — ยิงต่อกันได้ทันทีโดยไม่ต้องแตะจอ", "Most scanners send Enter after each read — just keep scanning without touching the screen.", "多数扫码枪扫完自动回车 — 可连续扫描，无需点屏幕。"],
      },
      {
        target: "pos-serial-save",
        title: ["ปุ่ม \"บันทึก (n/จำนวน)\"", "The \"Save (n/qty)\" button", "“保存 (n/数量)”按钮"],
        body: ["ตัวเลขบนปุ่มบอกว่าสแกนได้กี่ชิ้นจากที่ต้องการ กดแล้วระบบตรวจทีละ SN แล้วใส่ลงบรรทัดในตะกร้า\nตอนฝึกด้วย SN ตัวอย่าง ให้กด \"ยกเลิก\" แทน — SN ตัวอย่างไม่ใช่เครื่องจริง", "The number shows how many of the required units are scanned. Saving checks each SN, then puts them on the cart line.\nWhen practising with a sample SN, tap Cancel instead — it isn't a real unit.", "按钮数字表示已扫件数/所需件数。保存时逐个校验 SN 并写入购物车行。\n用示例 SN 练习时请点“取消” — 它不是真实机器。"],
        tip: ["บันทึกแล้วตัวนับลดลง = มี SN ถูกตัดออก (กำลังโอนหรือขายไปแล้ว) อ่านแจ้งเตือนสีแดงแล้วหยิบเครื่องอื่นมาสแกน", "If the count drops after saving, an SN was removed (in transit or sold) — read the red alert and scan another unit.", "保存后数量变少 = 有 SN 被剔除（在途或已售）— 看红色提示后换一台再扫。"],
      },
      {
        title: ["กติกาของหน้าต่าง SN", "SN window rules", "SN 窗口规则"],
        body: ["· SN ซ้ำในรายการ → \"SN นี้สแกนแล้ว\"\n· สแกนเกินจำนวน → \"สแกนครบจำนวนแล้ว หากเพิ่มชิ้นให้เพิ่มจำนวนในตะกร้าก่อน\"\n· กดบันทึกแล้ว ระบบตรวจทีละ SN: กำลังโอนอยู่ หรือขายไปแล้ว → ตัดออกพร้อมแจ้งเตือนสีแดง (ตัวนับอาจลดลง)\n· จะลดจำนวนสินค้า ต้องลบ SN ของชิ้นที่เอาออกก่อน", "· Duplicate SN → \"This SN is already scanned\"\n· Too many → \"Quantity reached. Increase cart quantity before scanning more.\"\n· On Save each SN is checked: in transit or already sold → dropped with a red alert (the count may drop)\n· To reduce quantity, delete the SN of the removed unit first", "· 重复 SN → “此序列号已扫描”\n· 超出数量 → “已达到数量，请先增加购物车数量”\n· 保存时逐个检查：在途或已售 → 移除并红色提示（计数可能减少）\n· 要减少数量，须先删除被移除那件的 SN"],
      },
      {
        title: ["ตรวจ SN กับคลังกลางตอนกดชำระ", "Central SN check at Pay", "收款时的中央仓 SN 校验"],
        body: ["สาขาที่ผูกคลังกลาง ระบบเช็ก SN กับ JST ก่อนรับเงิน:\n· \"SN ไม่ตรงกับคลังกลาง (JST) … รายการ\" → หยุด ให้สแกน SN จากเครื่องจริงใหม่ (อาจอยู่คลังอื่น ขายแล้ว ชำรุด หรือผิดรุ่น)\n· \"ตรวจ SN กับคลังกลางไม่ได้ตอนนี้\" → ขายต่อได้ แต่ถ้า JST ไม่รับ จะต้องแก้ SN ภายหลัง", "Branches linked to the central warehouse check SNs with JST before payment:\n· \"… SN not valid in JST\" → stop; rescan from the real unit (it may be elsewhere, sold, defective or a different model)\n· \"Could not verify SN with JST\" → you may continue, but fix the SN later if JST rejects", "绑定中央仓的门店收款前会与 JST 校验 SN：\n· “… 个 SN 与 JST 不符”→ 停止，从实物重新扫描（可能在其他仓、已售、损坏或型号不符）\n· “暂无法核对 SN”→ 可继续，但若 JST 拒收需事后修正 SN"],
        tip: ["ห้ามแก้ปัญหาด้วยการเอา SN ของเครื่องอื่นที่ \"ผ่าน\" มาใส่ — ของที่ส่งให้ลูกค้าต้องเป็นเครื่องเดียวกับ SN ในบิล", "Never \"fix\" it by entering another unit's SN that passes — the unit handed over must match the SN on the bill.", "切勿用另一台能“通过”的 SN 代替 — 交给顾客的机器必须与单据 SN 一致。"],
      },
      {
        target: "pos-promo",
        title: ["ของแถมจากแคมเปญเข้าเอง", "Campaign gifts are added automatically", "活动赠品自动加入"],
        body: ["เมื่อตะกร้าเข้าเงื่อนไขแคมเปญ ระบบเพิ่มของแถมให้เองในกล่อง \"ของแถมจากแคมเปญ\" พร้อมจำนวนตามสิทธิ์\nของหมดหรือลูกค้าไม่รับ → กด − เพื่อลด/เอาออก กด + หรือ \"ใส่กลับ\" เพื่อเพิ่มคืน (ให้เกินสิทธิ์ไม่ได้) ระบบบันทึกกับบิลว่าไม่ได้ให้กี่ชิ้นเพราะอะไร\nแคมเปญแบบ \"เลือก 1 จากกลุ่ม\" จะมีช่อง \"เปลี่ยนของแถม\" ใต้ชื่อ ตัวเลือกบอก ระงับขาย / หมด / เหลือ N\nสิทธิ์บางแคมเปญขึ้นกับลูกค้า — ผูกลูกค้าก่อนเพื่อให้ของแถมถูกต้อง", "When the cart qualifies, gifts are added automatically in the \"campaign gifts\" box with the entitled quantity.\nOut of stock or declined → tap − to reduce/remove, + or \"Add back\" to restore (never above the entitlement). The bill records how many were not given and why.\n\"Pick 1 from a group\" campaigns show \"Change gift\" under the name; options show blocked / out / left N.\nSome campaigns depend on the customer — link the customer first so gifts are right.", "购物车满足条件时自动将赠品加入“活动赠品”框，数量按资格计算。\n缺货或顾客不要 → 点 − 减少/移除，点 + 或“放回”恢复（不能超过资格）。单据会记录未给数量及原因。\n“多选一”活动在名称下有“更换赠品”，选项显示停售/缺货/剩 N。\n部分活动与客户相关 — 先绑定客户以确保赠品正确。"],
        tip: ["บอกลูกค้าก่อนเอาของแถมออกทุกครั้ง — ไม่เห็นปุ่ม − แปลว่ายังไม่มีสิทธิ์ \"เอาของแถมแคมเปญออก\" ให้หัวหน้าเปิดให้", "Always tell the customer before removing a gift. No − button means you lack the \"Remove campaign gifts\" permission — ask a supervisor.", "移除赠品前务必告知顾客。看不到 − 按钮表示没有“移除活动赠品”权限，请主管开通。"],
      },
      {
        title: ["ข้อความของแถมที่ต้องรู้", "Gift messages you should know", "需要了解的赠品提示"],
        body: ["· \"ของแถมไม่พอ\" เหนือปุ่มชำระ = ยังรับเงินไม่ได้ → เปลี่ยนของแถม (ถ้ามีให้เลือก) หรือแตะแถบนี้เพื่อเอาของแถมที่ไม่พอออกแล้วขายต่อ\n· \"ตรวจสิทธิ์ของแถมอีกครั้ง\" (ปุ่มในกล่องแดง) = โหลดสิทธิ์ไม่สำเร็จ ต้องกดตรวจใหม่ ไม่งั้นรับชำระไม่ได้\n· \"ของแถมนี้ยังขายไม่ได้ (ปิดขาย/ถูกระงับ)\" → กดเปลี่ยนของแถมเป็นตัวอื่น\n· \"สิทธิ์ของแถมเปลี่ยน\" → ตรวจสิทธิ์อีกครั้ง\n· \"กรุณาสแกน SN ของแถมให้ครบจำนวน\" → ของแถมที่มี SN ต้องสแกนเหมือนสินค้าขาย", "· \"Gift(s) out of stock\" above Pay = payment is blocked → change the gift (if there is a choice), or tap this bar to remove the short gifts and continue\n· \"Re-check gift eligibility\" (button in the red box) = loading failed; re-check or payment is blocked\n· \"This gift can't be sold yet (inactive/blocked)\" → change to another gift\n· \"Gift eligibility changed\" → re-check\n· \"Please scan all gift SNs\" → gifts with SNs must be scanned like sold items", "· 收款按钮上方“赠品不足” = 暂无法收款 → 更换赠品（如可选），或点击该提示移除不足的赠品后继续\n· “重新检查赠品资格”（红框内按钮）= 加载失败，需重新检查，否则无法收款\n· “该赠品暂不能售（停售/禁售）”→ 换成其他赠品\n· “赠品资格已变更”→ 重新检查\n· “请扫满赠品 SN”→ 带 SN 的赠品也要像商品一样扫描"],
      },
      {
        target: "pos-line-gift",
        title: ["ทำสินค้าเป็นของแถมเอง (฿0)", "Make an item a gift yourself (0)", "手动设为赠品（0 元）"],
        body: ["ปุ่มรูปของขวัญที่บรรทัดสินค้าปกติ = สลับเป็นของแถมราคา 0 (กดอีกครั้งเพื่อยกเลิก) ใช้กับของแถมที่ไม่ได้มาจากแคมเปญ เช่น หัวหน้าอนุมัติให้แถมพิเศษ\nบรรทัดของแถมจะขึ้นป้าย \"ของแถม\" บนตะกร้าและใบเสร็จ", "The gift icon on a normal line toggles it to a 0-price gift (tap again to undo). Use it for non-campaign gifts, e.g. a special freebie approved by a supervisor.\nGift lines show a \"Gift\" tag in the cart and on the receipt.", "普通行上的礼物按钮可切换为 0 元赠品（再点取消），用于非活动赠品，如主管批准的额外赠送。\n赠品行在购物车和小票上显示“赠品”标签。"],
        tip: ["ใช้ตามนโยบายร้านเท่านั้น — ของแถมทุกชิ้นถูกบันทึกในบิลพร้อมต้นทุนและแหล่งที่มา ตรวจย้อนได้ในรายงาน", "Only per shop policy — every gift is recorded on the bill with cost and source, visible in reports.", "仅按门店政策使用 — 每件赠品都连同成本和来源记录在单据中，报表可追溯。"],
      },
      {
        title: ["คืนสินค้าที่มีของแถม", "Returns involving gifts", "涉及赠品的退货"],
        body: ["ตอนคืนสินค้า หน้าคืนจะแสดงป้าย \"ของแถม\" ที่บรรทัดของแถม และ SN ของแต่ละชิ้น ให้ตรวจว่าลูกค้านำของแถมกลับมาด้วยหรือไม่ตามเงื่อนไขแคมเปญ แล้วเลือกคืนให้ตรงของจริง (ดูคู่มือ \"คืนสินค้า / ยกเลิกบิล\")", "On the Returns page, gift lines carry a \"Gift\" tag and each unit's SN. Check whether the gift came back as the campaign requires, and select exactly what was returned (see \"Returns & voids\").", "退货页中赠品行带“赠品”标签及每件 SN。按活动条款核对赠品是否一并退回，并按实物勾选（见“退货 / 作废”）。"],
      },
      {
        title: ["สรุป", "Recap", "小结"],
        body: ["✓ ยิง SN จากเครื่องที่ยื่นให้ลูกค้าเสมอ ครบทุกชิ้น รวมของแถมที่มี SN\n✓ ผูกลูกค้าก่อน เพื่อให้สิทธิ์ของแถมถูกต้อง\n✓ ของแถมหมดหรือลูกค้าไม่รับ — กด − เอาออก ระบบบันทึกไว้กับบิล\n✗ ห้ามสลับเครื่อง/SN เพื่อให้ผ่านการตรวจ", "✓ Always scan the SN of the unit you hand over — every unit, including serialised gifts\n✓ Link the customer first so gift eligibility is right\n✓ Gift out of stock or declined — tap − to remove it; the bill keeps a record\n✗ Never swap units/SNs to get past a check", "✓ 始终扫描交付机器的 SN — 每一件，包括带 SN 的赠品\n✓ 先绑定客户，确保赠品资格正确\n✓ 赠品缺货或顾客不要 — 点 − 移除，单据会留记录\n✗ 切勿为通过校验而调换机器/SN"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 12) ใบเสร็จ & ใบกำกับภาษีเต็มรูป
  // ------------------------------------------------------------------
  {
    id: "pos-tax-invoice",
    group: "pos",
    title: ["ใบเสร็จและใบกำกับภาษีเต็มรูป", "Receipts & full tax invoices", "收据与完整税票"],
    summary: ["ใบเสร็จ (ใบกำกับภาษีอย่างย่อ) · พิมพ์ซ้ำ · ลูกค้าขอใบกำกับเต็มรูปผ่าน QR · ออกใบกำกับเต็มรูปจากแท็บเอกสารของบิล · แก้ข้อมูลผู้ซื้อ · ใบลดหนี้", "Receipt (abbreviated tax invoice) · reprint · customer requests via QR · issue a full tax invoice from the bill's Documents tab · fix buyer details · credit notes", "收据（简易税票）· 补打 · 顾客扫码申请 · 在账单文档页开具完整税票 · 修改购买方信息 · 贷项通知单"],
    pages: ["/pos/orders"],
    start: "/pos/orders",
    minutes: 5,
    perm: "pos.sell",
    steps: [
      {
        title: ["เอกสาร 2 แบบที่ลูกค้าได้", "Two documents a customer can get", "顾客可获得的两种单据"],
        body: ["· ใบเสร็จ/สลิป = \"ใบกำกับภาษีอย่างย่อ\" พิมพ์หลังขายทุกบิล มีเลขบิล รายการ VAT 7% และ (ระบบจริง) QR ลิงก์ใบเสร็จออนไลน์\n· ใบกำกับภาษีเต็มรูป = ออกตามคำขอ ต้องมีชื่อผู้ซื้อ เลขผู้เสียภาษี 13 หลัก และที่อยู่ตามทะเบียน ออกได้จากแท็บ \"เอกสาร\" ของบิล (ต้องมีสิทธิ์ออกใบกำกับเต็มรูป)", "· Receipt/slip = an \"abbreviated tax invoice\", printed for every sale with bill no., items, 7% VAT and (live) a QR link to the online receipt\n· Full tax invoice = issued on request with buyer name, 13-digit tax ID and registered address, from the bill's \"Documents\" tab (requires the full-tax-invoice permission)", "· 收据/小票 = “简易税票”，每单打印，含单号、明细、7% 增值税，以及（正式系统）在线收据二维码\n· 完整税票 = 按需开具，须有购买方名称、13 位纳税人识别号及注册地址，在账单“文档”页开具（需开具完整税票权限）"],
      },
      {
        title: ["เตรียมตั้งแต่ตอนขาย", "Prepare at the time of sale", "销售时就做好准备"],
        body: ["ลูกค้าบอกตั้งแต่แรกว่าต้องการใบกำกับเต็มรูป:\n· ผูกลูกค้ากับบิล และกรอก \"เลขผู้เสียภาษี\" ตอนสร้างลูกค้า\n· ข้อมูลภาษีที่ลูกค้ามีอยู่ (ชื่อ/เลข/ที่อยู่/สาขา) จะถูกดึงมาเติมในฟอร์มออกใบกำกับให้อัตโนมัติ\nออกใบกำกับแล้ว ระบบเก็บข้อมูลภาษีที่ยังว่างไว้กับลูกค้า ครั้งหน้าเร็วขึ้น", "If the customer asks up front:\n· link them to the bill and fill \"Tax ID\" when creating them\n· their saved tax details (name/ID/address/branch) prefill the invoice form\nAfter issuing, any missing tax details are saved to the customer for next time.", "顾客一开始就说需要时：\n· 将客户绑定到账单，新建时填写“纳税人识别号”\n· 客户已存的税务信息（名称/税号/地址/分支）会自动带入开票表单\n开票后，客户缺少的税务信息会被保存，下次更快。"],
      },
      {
        target: "pos-orders-search",
        action: "input",
        expect: { minLength: 3, example: ["0001", "0001", "0001"] },
        title: ["ฝึกหาบิลที่ลูกค้าขอเอกสาร", "Practice finding the bill", "练习查找账单"],
        body: ["พิมพ์เลขบิล (จากใบเสร็จของลูกค้า) เบอร์โทร ชื่อลูกค้า SN หรือยอดเงินในช่องนี้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ตารางกรองทันที และคอลัมน์ “พบจาก” บอกว่าเจอเพราะอะไร\nบิลเก่ากว่าวันนี้ เลือกช่วง เมื่อวาน / 7 วัน / 30 วัน / กำหนดเอง ได้ที่แถบด้านซ้าย", "Type the bill no. (from the customer's receipt), phone, customer name, SN or amount (optional — press Next for a sample); the table filters instantly and the “Matched by” column shows why.\nOlder bills: switch to Yesterday / 7 days / 30 days / Custom on the left.", "输入单号（见顾客小票）、电话、客户姓名、SN 或金额（非必填——点下一步填入示例），表格即时筛选，「匹配」列说明命中原因。\n较早的单据：在左侧切换为 昨天 / 7 天 / 30 天 / 自定义。"],
        tip: ["ให้ลูกค้ายื่นใบเสร็จ แล้วพิมพ์เลขบิลตามนั้น — แม่นที่สุด · ไม่มีใบเสร็จ ใช้เบอร์โทรหรือยอดเงินแทน", "Ask for the receipt and type its bill no. — most precise · no receipt? Use the phone number or amount.", "请顾客出示小票并按单号搜索——最准确 · 没有小票就用电话或金额搜索。"],
      },
      {
        target: "pos-order-row",
        action: "click",
        title: ["เปิดบิล", "Open the bill", "打开账单"],
        body: ["กดเลขบิลเพื่อเปิดรายละเอียด (หรือ ↑ ↓ แล้ว Enter)\nปุ่มด้านล่างของบิลมี “พิมพ์ซ้ำ” (พิมพ์สลิปพร้อมคำว่า สำเนา / REPRINT) และ PDF · พิมพ์ซ้ำเร็ว ๆ ได้จากเมนูคลิกขวาที่แถวด้วย", "Tap the bill number (or ↑ ↓ then Enter). The footer has “Reprint” (slip marked COPY / REPRINT) and PDF · quick reprint is also in the row's right-click menu.", "点单号打开详情（或 ↑ ↓ 后按 Enter）。底部有「补打」（小票带「副本 / 补打」字样）和 PDF · 也可在行的右键菜单中快速补打。"],
        tip: ["พิมพ์ซ้ำมีคำว่า สำเนา / REPRINT เสมอ — ใช้แทนใบเดิมที่หายได้ แต่ไม่ใช่ใบกำกับเต็มรูป", "Reprints always say COPY / REPRINT — fine to replace a lost slip, but they are not a full tax invoice.", "重打的小票都带「副本/REPRINT」字样 — 可替代丢失的小票，但不是完整税票。"],
      },
      {
        target: "pos-order-docs-tab",
        action: "click",
        title: ["เปิดแท็บ \"เอกสาร\"", "Open the \"Documents\" tab", "打开“文档”页"],
        body: ["กดแท็บ \"เอกสาร\" เพื่อดูเอกสารทั้งหมดของบิลนี้", "Tap \"Documents\" to see every document for this bill.", "点“文档”查看本单所有单据。"],
        tip: ["แท็บเอกสารโหลดข้อมูลจากระบบกลาง ถ้าเน็ตช้าอาจใช้เวลาสักครู่ — รอให้ขึ้นครบก่อนกดออกใบ", "The Documents tab loads from the central system; on a slow network give it a moment before issuing anything.", "文档页从中央系统加载，网速慢时请稍候加载完再开票。"],
      },
      {
        target: "pos-order-body",
        title: ["เอกสารจัดตามขั้นของบิล", "Documents grouped by stage", "按环节分组的单据"],
        body: ["ระบบจริงจัดเอกสารเป็นกลุ่ม: ชำระเงิน (ใบเสร็จ ใบกำกับภาษี) · สต๊อก/SN · หลังการขาย (ใบรับประกัน ใบคืน ใบลดหนี้) ฯลฯ\nแต่ละใบกด \"ดู / PDF\" หรือคัดลอกลิงก์แชร์ส่งให้ลูกค้าได้ · ใบกำกับที่ยังไม่ได้ออก จะมีปุ่มออกใบกำกับ (เห็นเฉพาะคนที่มีสิทธิ์)", "Live documents are grouped: Payment (receipt, tax invoice) · Stock/SN · After-sales (warranty, return, credit note) etc.\nEach has \"View / PDF\" or a copy-share-link button for the customer · a tax invoice not yet issued shows an issue button (only for people with the permission).", "正式系统按环节分组：付款（收据、税票）· 库存/SN · 售后（保修卡、退货单、贷项通知单）等。\n每份可“查看 / PDF”或复制分享链接给顾客 · 未开具的税票会显示开票按钮（仅有权限者可见）。"],
        tip: ["ส่งลิงก์แชร์ให้ลูกค้าแทนการพิมพ์ — ลูกค้าเปิดดู/ดาวน์โหลด PDF เองได้ และประหยัดกระดาษ", "Send the share link instead of printing — the customer can view/download the PDF and you save paper.", "发送分享链接代替打印 — 顾客可自行查看/下载 PDF，也省纸。"],
      },
      {
        title: ["ลูกค้าขอผ่าน QR บนใบเสร็จ", "Customer requests via the receipt QR", "顾客通过小票二维码申请"],
        body: ["ลูกค้าสแกน QR บนใบเสร็จ → หน้าใบเสร็จออนไลน์ → \"ขอใบกำกับภาษีเต็มรูป\" กรอกข้อมูลผู้เสียภาษีเอง\nในแท็บเอกสารของบิลจะขึ้นแถบสีเหลือง \"ลูกค้าขอใบกำกับภาษีเต็มรูปผ่านลิงก์ใบเสร็จ\" พร้อมปุ่มตรวจข้อมูลแล้วออก — ข้อมูลที่ลูกค้ากรอกถูกเติมในฟอร์มให้\nออกแล้ว ลิงก์เดิมของลูกค้าจะมีปุ่มดูใบกำกับภาษี", "The customer scans the receipt QR → online receipt → \"Request full tax invoice\" and enters their tax details.\nThe bill's Documents tab then shows a yellow banner \"Customer requested a full tax invoice via the receipt link\" with a review-and-issue button; their details prefill the form.\nOnce issued, the customer's link shows a button to view it.", "顾客扫小票二维码 → 在线收据 → “申请完整增值税发票”并自行填写税务信息。\n账单文档页会出现黄色提示“客户通过收据链接申请完整增值税发票”及核对开具按钮，资料自动带入。\n开具后顾客原链接会出现查看按钮。"],
      },
      {
        target: "pos-tax-issue-open",
        action: "click",
        title: ["กดออกใบกำกับภาษี", "Tap Issue tax invoice", "点击开具税票"],
        body: ["แถว \"ใบกำกับภาษี\" ที่ยังไม่ได้ออก จะมีปุ่มออกใบกำกับ (เห็นเฉพาะคนที่มีสิทธิ์ออกใบกำกับเต็มรูป) กดเพื่อเปิดฟอร์มด้านล่าง ข้อมูลภาษีของลูกค้าที่มีอยู่จะถูกเติมให้\nถ้าลูกค้าขอผ่าน QR มาแล้ว ใช้ปุ่ม \"ตรวจข้อมูลแล้วออก\" ในแถบสีเหลืองแทน", "The unissued \"Tax invoice\" row has an issue button (only for people allowed to issue full tax invoices). Tap it to open the form below, prefilled with the customer's tax details.\nIf the customer already requested via QR, use the button in the yellow bar instead.", "尚未开具的“税票”行有开票按钮（仅有权限者可见），点击打开下方表单，会自动带入客户税务资料。\n若顾客已通过二维码申请，请改用黄色提示栏里的按钮。"],
        tip: ["ไม่เห็นปุ่ม = ไม่มีสิทธิ์ หรือบิลนี้ออกใบกำกับไปแล้ว — ดูเลขเอกสารในแถวเดียวกัน", "No button? You lack the permission or this bill already has an invoice — check the document number on that row.", "看不到按钮 = 没有权限或已开过税票 — 看同一行的单据号。"],
      },
      {
        target: "pos-tax-form",
        action: "input",
        expect: { minLength: 3, example: ["บริษัท ตัวอย่าง จำกัด", "Sample Co., Ltd.", "Sample Co., Ltd."] },
        title: ["ชื่อผู้ซื้อ / บริษัท *", "Buyer / company name *", "购买方/公司名称 *"],
        body: ["ลองพิมพ์ชื่อผู้ซื้อตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nสะกดให้ตรงตามหนังสือรับรองบริษัทหรือบัตรประชาชน รวมคำว่า บริษัท … จำกัด (มหาชน) ให้ครบ", "Type a sample buyer name (optional — press Next and we'll fill in a sample).\nSpell it exactly as on the company certificate or ID card, including the full legal suffix.", "输入示例购买方名称（非必填 — 点下一步系统自动填入示例）。\n按公司证明或身份证完全一致填写，包括完整的公司后缀。"],
        tip: ["ขอให้ลูกค้าส่งรูปหนังสือรับรองบริษัท/บัตรภาษี แล้วพิมพ์ตาม ช่วยลดการพิมพ์ผิด", "Ask the customer for a photo of the company certificate/tax card and copy from it — fewer typos.", "请顾客发公司证明/税卡照片照着输入 — 减少错字。"],
      },
      {
        target: "pos-tax-form",
        title: ["เลขผู้เสียภาษี · สาขา · โทรศัพท์", "Tax ID · branch · phone", "税号 · 分支 · 电话"],
        body: ["· เลขประจำตัวผู้เสียภาษี 13 หลัก * (ไม่ครบ 13 หลัก ระบบไม่ยอมออก)\n· สาขา — เว้นว่าง = สำนักงานใหญ่ · บริษัทที่มีสาขา ใส่เลขสาขา 5 หลัก เช่น 00001\n· โทรศัพท์ — ไม่บังคับ", "· 13-digit tax ID * (not 13 digits = won't issue)\n· Branch — blank = head office; companies with branches enter the 5-digit branch no., e.g. 00001\n· Phone — optional", "· 13 位纳税人识别号 *（不足 13 位无法开具）\n· 分支 — 留空 = 总部；有分支的公司填 5 位分支号，如 00001\n· 电话 — 选填"],
        tip: ["ลูกค้าบริษัทมักลืมบอกเลขสาขา — ถามทุกครั้ง ใบกำกับที่สาขาผิด ลูกค้านำไปเคลมภาษีซื้อไม่ได้", "Corporate buyers often forget the branch number — always ask; a wrong branch means they can't claim input VAT.", "公司客户常忘记分支号 — 每次都要问，分支错了顾客无法抵扣进项税。"],
      },
      {
        target: "pos-tax-address",
        action: "input",
        expect: { minLength: 10, example: ["99/1 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10000", "99/1 Sample Road, Sample District, Bangkok 10000", "99/1 Sample Road, Sample District, Bangkok 10000"] },
        title: ["ที่อยู่ตามทะเบียน *", "Registered address *", "注册地址 *"],
        body: ["ลองพิมพ์ที่อยู่ตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nใช้ที่อยู่ตามทะเบียนภาษี ไม่ใช่ที่อยู่จัดส่ง", "Type a sample address (optional — press Next and we'll fill in a sample).\nUse the tax-registered address, not a delivery address.", "输入示例地址（非必填 — 点下一步系统自动填入示例）。\n填写税务登记地址，不是收货地址。"],
        tip: ["ใส่รหัสไปรษณีย์ด้วยเสมอ และอย่าย่อชื่อเขต/อำเภอเอง", "Always include the postcode and don't abbreviate district names yourself.", "务必写上邮编，不要自行缩写区县名称。"],
      },
      {
        target: "pos-tax-submit",
        action: "click",
        title: ["ทวนข้อมูลแล้วกด \"ออกใบกำกับภาษี\"", "Read back, then tap \"Issue tax invoice\"", "核对后点“开具税票”"],
        body: ["กดปุ่มออกใบกำกับ = ออกจริงทันที เลขเอกสารรันต่อเนื่องรายสาขา ยกเลิกแล้วเลขไม่ถูกนำกลับมาใช้ — ทวนชื่อ เลข 13 หลัก สาขา และที่อยู่กับลูกค้าก่อนกดเสมอ\n\"ยกเลิก\" = ปิดฟอร์มโดยไม่ออก\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดู ไม่บันทึกจริง", "Issuing is immediate; numbers run sequentially per branch and cancelled numbers are never reused — read the name, 13-digit ID, branch and address back to the customer first.\n\"Cancel\" closes the form without issuing.\nPractice mode: go ahead and tap it — it is only simulated, nothing is saved.", "开具立即生效，单据号按门店连续编号，作废后号码不再使用 — 点之前务必与顾客核对名称、13 位税号、分支和地址。\n“取消”= 不开具并关闭表单。\n练习模式：可以直接点 — 仅模拟，不会真正保存。"],
        tip: ["ให้ลูกค้าดูหน้าจอแล้วยืนยันเองก่อนกด — ลดการออกใบใหม่แทนใบเดิมเพราะข้อมูลผิด", "Let the customer look at the screen and confirm before you tap — fewer replacement invoices due to errors.", "点之前让顾客看屏幕亲自确认 — 减少因信息错误重开发票。"],
      },
      {
        title: ["ข้อมูลผิด: ออกใบใหม่แทนใบเดิม", "Wrong details: issue a replacement", "信息有误：开具替换发票"],
        body: ["ถ้าออกไปแล้วข้อมูลผิด ใช้ลิงก์ \"แก้ข้อมูลผู้ซื้อ (ยกเลิกใบเดิม…)\" ใต้รายการเอกสาร กรอกข้อมูลใหม่ + \"เหตุผลที่ยกเลิกใบเดิม\" ระบบยกเลิกใบเดิม (ขีดฆ่าในรายการ) และออกเลขใหม่ให้\nห้ามแก้ด้วยการออกใบที่สองโดยไม่ยกเลิกใบแรก", "If issued with wrong details, use \"Edit buyer details (cancel the original…)\" below the list: enter new details + a reason; the original is cancelled (struck through) and a new number is issued.\nNever issue a second invoice without cancelling the first.", "若已开具但信息有误，点文档列表下方“修改购买方信息（作废原发票…）”，填写新信息和作废原因；原发票被作废（划线显示）并生成新编号。\n切勿不作废原票就再开第二张。"],
        tip: ["เขียนเหตุผลให้ชัด เช่น \"ชื่อบริษัทสะกดผิด ลูกค้าแจ้ง 5 ธ.ค.\" — ฝ่ายบัญชีใช้ตรวจตอนยื่นภาษี", "Write a clear reason, e.g. \"Company name misspelt, reported by customer on 5 Dec\" — accounting relies on it at tax filing.", "原因写清楚，如“公司名拼错，顾客 12 月 5 日告知”— 财务报税时要用。"],
      },
      {
        title: ["ใบลดหนี้ (ลดราคาหลังขาย)", "Credit notes (post-sale price reduction)", "贷项通知单（售后降价）"],
        body: ["· ลดราคา/ชดเชยหลังขาย โดยไม่มีสินค้าคืน → \"ออกใบลดหนี้\" ในแท็บเอกสาร (ต้องมีสิทธิ์ใบลดหนี้) กรอกจำนวนเงิน (รวม VAT) ช่องทางคืนเงิน และเหตุผล — ลดได้ไม่เกินยอดคงเหลือที่ระบบบอก สต๊อกไม่เปลี่ยน\n· คืนสินค้าจากบิลที่มีใบกำกับเต็มรูป → ระบบออกใบลดหนี้ให้อัตโนมัติ", "· Price reduction/compensation without a return → \"Issue credit note\" in Documents (credit-note permission): amount (incl. VAT), refund method and reason — up to the remaining creditable amount; stock is unchanged\n· Returns on bills with a full tax invoice → a credit note is issued automatically", "· 售后降价/补偿且无退货 → 在文档页“开具贷项通知单”（需相应权限）：金额（含 VAT）、退款方式及原因 — 不超过系统显示的可减免余额，库存不变\n· 已开完整税票的单据退货 → 系统自动开具贷项通知单"],
        tip: ["มีสินค้าคืนด้วย ให้ทำที่หน้าคืนสินค้าแทน อย่าออกใบลดหนี้เอง — ไม่งั้นสต๊อกไม่กลับ", "If goods come back too, use the Returns page instead of a credit note — otherwise stock won't be restored.", "若有退货请走退货页，不要单独开贷项通知单 — 否则库存不会回补。"],
      },
      {
        title: ["สรุป", "Recap", "小结"],
        body: ["ลำดับงานขอใบกำกับเต็มรูป: หาบิล → เปิดบิล → แท็บเอกสาร → ตรวจ/กรอกข้อมูลผู้ซื้อ → ออกใบกำกับ → ส่งลิงก์/PDF ให้ลูกค้า\nเอกสารทุกใบค้นย้อนหลังได้ที่หลังบ้าน › ศูนย์เอกสาร", "Full tax invoice flow: find bill → open it → Documents tab → check/enter buyer → issue → send the link/PDF.\nAll documents can be searched later in Back office › Documents.", "完整税票流程：找单 → 打开 → 文档页 → 核对/填写购买方 → 开具 → 发送链接/PDF。\n所有单据可在后台 › 单据中心回查。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 13) แก้ปัญหาที่พบบ่อยตอนขาย
  // ------------------------------------------------------------------
  {
    id: "pos-troubleshoot",
    group: "pos",
    title: ["แก้ปัญหาที่พบบ่อยตอนขาย", "Troubleshooting at the till", "收银常见问题排查"],
    summary: ["หาสินค้าไม่เจอ · หมด/ระงับขาย · SN ไม่ผ่าน · ยังไม่ตั้งราคา/ราคาเปลี่ยน · คูปองและของแถมใช้ไม่ได้ · ปุ่มรับเงินกดไม่ได้ · รายการรับชำระค้าง · เน็ตหลุด · พิมพ์ไม่ออก/JST ไม่รับ", "Product not found · out of stock/blocked · SN rejected · no price/price changed · coupon & gift errors · payment buttons disabled · pending checkout · offline · print failed/JST rejected", "找不到商品 · 缺货/停售 · SN 不通过 · 未定价/价格变动 · 优惠券与赠品错误 · 收款按钮不可点 · 未完成收款 · 断网 · 打印失败/JST 拒收"],
    pages: ["/pos/sell"],
    start: "/pos/sell",
    minutes: 6,
    perm: "pos.sell",
    steps: [
      {
        title: ["อ่านข้อความแจ้งเตือนก่อนเสมอ", "Always read the alert first", "先看提示信息"],
        body: ["เกือบทุกปัญหา ระบบจะขึ้นกล่องแจ้งเตือน (มุมจอ) บอกสาเหตุและวิธีแก้ — สีแดง = ทำต่อไม่ได้ ต้องแก้ก่อน · สีส้ม = เตือนให้ระวัง ทำต่อได้\nคู่มือนี้รวมข้อความที่เจอบ่อยและสิ่งที่ควรทำ", "For almost every problem an alert appears in the corner with the cause and fix — red = blocked until fixed · orange = caution, you can continue.\nThis guide collects the common messages and what to do.", "几乎所有问题都会在角落弹出提示，说明原因和处理方法 — 红色 = 必须先解决 · 橙色 = 提醒，可继续。\n本指南汇总常见提示及应对。"],
      },
      {
        target: "pos-search",
        title: ["หาสินค้าไม่เจอ", "Product not found", "找不到商品"],
        body: ["· \"ไม่พบสินค้า/SN\" → ตรวจตัวสะกด ลองค้นด้วย SKU/บาร์โค้ด หรือคำสั้นลง\n· อะไหล่ไม่โชว์ในหน้าปกติ ต้องพิมพ์ค้นหา\n· หน้าขายแสดงเฉพาะแบรนด์ที่สาขานี้ขาย — แบรนด์อื่นต้องให้หัวหน้าตั้งค่าแบรนด์ของสาขา\n· \"สินค้านี้ยังไม่อยู่ในเครื่อง\" → ซิงก์แคตตาล็อก (ไอคอนซิงก์มุมขวาบน) แล้วลองใหม่", "· \"No product or SN\" → check spelling, try SKU/barcode or a shorter word\n· Spare parts only appear when searched\n· The sell page shows only brands this branch sells — other brands need a lead to update the branch's brands\n· \"Product not on this device yet\" → sync the catalog (sync icon, top right) and retry", "· “未找到商品或 SN”→ 检查拼写，改用 SKU/条码或更短关键词\n· 配件需搜索才显示\n· 收银页只显示本店销售的品牌 — 其他品牌需主管设置门店品牌\n· “商品尚未同步到本机”→ 同步目录（右上同步图标）后重试"],
        tip: ["ลองค้นด้วยคำสั้นที่สุดที่เจาะจง เช่น เลขรุ่น \"Z200\" แทนชื่อเต็ม — ชื่อไทย/อังกฤษสะกดต่างกันบ่อย", "Search with the shortest distinctive term, like the model number \"Z200\", rather than the full name — Thai/English spellings vary.", "用最短且独特的词搜索，如型号“Z200”，而非全名 — 泰/英文拼写常不同。"],
      },
      {
        target: "pos-products",
        title: ["หมด / ระงับขาย", "Out of stock / blocked", "缺货 / 停售"],
        body: ["· \"ระงับขาย\" → สาขานี้ห้ามขายสินค้านี้ แตะแล้วขึ้นเหตุผล ใส่ตะกร้าไม่ได้ ต้องให้ผู้ดูแลยกเลิกการระงับ\n· \"หมด\" → ยังแตะได้แต่ระบบเตือน ตอนกดชำระจะติด \"สต๊อกที่ขายได้ไม่พอ (อาจถูกกันสต๊อก/จองไว้)\" หรือ \"สต๊อกในคลังกลาง (JST) ไม่พอ\"\nทางออก: ดูสต๊อกสาขาอื่นแล้วขอโอน หรือรับเงินเต็มแล้วให้ลูกค้ามารับทีหลังเมื่อของเข้า (ตามนโยบายร้าน)", "· \"Blocked\" → not sellable at this branch; tapping shows the reason and won't add it; an admin must lift the block\n· \"Out\" → still tappable with a warning; at Pay you'll hit \"Not enough sellable stock (may be reserved/held)\" or \"Not enough stock in JST\"\nOptions: check other branches and request a transfer, or (per shop policy) take full payment and let the customer pick up later", "· “停售”→ 本店不可售，点击显示原因且不会加入，需管理员解除\n· “缺货”→ 仍可点但会提醒，收款时会提示“可售库存不足（可能被保留/预留）”或“JST 库存不足”\n解决：查看其他门店库存并申请调拨，或（按门店政策）全额收款后让顾客稍后取货"],
        tip: ["ก่อนบอกลูกค้าว่าหมด ดูสต๊อกสาขาอื่นก่อน — เสนอขอโอน หรือให้ไปรับที่สาขาที่มีของ แทนการเสียการขาย", "Before telling a customer it's out, check other branches' stock — offer a transfer or pickup there instead of losing the sale.", "告诉顾客缺货前先查其他门店库存 — 提供调货或到有货门店取货，别丢单。"],
      },
      {
        title: ["SN ไม่ผ่าน", "SN rejected", "SN 不通过"],
        body: ["· ขายออกไปแล้ว / ไม่ได้อยู่ที่สาขานี้ / เป็นแบรนด์ที่สาขาไม่ได้ขาย / ถูกจอง / รับคืนรอตรวจ / โอนออก / ชำรุด / สูญหาย → เครื่องนี้ขายไม่ได้ หยิบเครื่องอื่นแล้วสแกนใหม่ และแจ้งหัวหน้าตรวจ SN ที่ผิดปกติ\n· \"กำลังอยู่ระหว่างโอน\" → ต้องรับโอนเข้าสาขาให้เสร็จก่อน\n· \"SN ไม่ตรงกับคลังกลาง (JST)\" → สแกนจากตัวเครื่องจริงอีกครั้ง", "· Sold / not at this branch / brand not sold here / reserved / returned pending check / transferred / defective / missing → this unit can't be sold; take another unit, rescan, and tell a lead about the odd SN\n· \"In transit\" → finish receiving the transfer first\n· \"SN not valid in JST\" → rescan from the actual unit", "· 已售 / 不在本店 / 本店不售该品牌 / 已预留 / 退回待检 / 已调出 / 损坏 / 丢失 → 此机不可售，换一台重扫，并请主管核查异常 SN\n· “在途中”→ 先完成调拨收货\n· “与 JST 不符”→ 从实物重新扫描"],
        tip: ["จดเลข SN และข้อความแจ้งเตือนไว้ส่งหัวหน้า — SN ผิดปกติบอกได้ว่าเคยส่งเครื่องผิดหรือสต๊อกเพี้ยนที่ไหน", "Note the SN and the alert text for your supervisor — odd SNs reveal past wrong handovers or stock errors.", "记下 SN 和提示内容交给主管 — 异常 SN 能揭示曾发错机或库存错误。"],
      },
      {
        title: ["ราคา: ยังไม่ตั้งราคา / ราคาเปลี่ยน", "Price: not set / changed", "价格：未定价 / 已变动"],
        body: ["· \"สินค้ายังไม่ได้ตั้งราคา\" → ระบบห้ามออกบิล 0 บาท ให้หัวหน้าแบรนด์ตั้งราคาที่หลังบ้าน หรือเปิด \"ขายก่อน\" เพื่อกรอกราคาขายจริงให้หัวหน้าตรวจ\n· \"ราคาเปลี่ยน — อัปเดต N รายการในตะกร้าแล้ว\" → ราคาช่วงเวลาเริ่ม/หมดระหว่างขาย ระบบแก้ราคาในตะกร้าให้แล้ว แจ้งยอดใหม่กับลูกค้าแล้วกดชำระอีกครั้ง\n· \"ยอดโปรไม่ตรงกับเซิร์ฟเวอร์\" → ถอดโปรแล้วใส่ใหม่ หรือรีเฟรชหน้า", "· \"Item(s) have no price yet\" → 0-price bills are blocked; ask the brand lead to set a price, or use \"Sell now\" to enter the actual price for review\n· \"Prices changed — updated N cart line(s)\" → a timed price started/ended; the cart was corrected; confirm the new total and pay again\n· \"Promotion total mismatch\" → remove and re-apply the promo, or refresh", "· “商品尚未定价”→ 禁止 0 元开单，请品牌负责人在后台定价，或开启“先售”填写实际售价供审核\n· “价格已变动 — 已更新 N 项”→ 时段价格开始/结束，购物车已更正，与顾客确认新金额后再次收款\n· “优惠金额不一致”→ 移除并重新使用优惠，或刷新页面"],
      },
      {
        target: "pos-coupon",
        title: ["คูปองใช้ไม่ได้", "Coupon won't apply", "优惠券无法使用"],
        body: ["ข้อความสีแดงใต้ช่องคูปองบอกเหตุผล:\n· ยอดหรือสินค้าร่วมรายการยังไม่ครบเงื่อนไข → ชวนซื้อเพิ่ม\n· ไม่อยู่ในช่วงเวลา สาขา หรือช่องทางนี้ → ใช้ไม่ได้ที่นี่\n· ใช้ครบแล้ว / ลูกค้าใช้สิทธิ์ครบแล้ว\n· กรุณาเลือกลูกค้าสมาชิกก่อน / ลูกค้าไม่อยู่ในกลุ่มที่ได้สิทธิ์\n· โปรเดียวกันใช้เป็นทั้งโปรรายสินค้าและคูปองทั้งบิลไม่ได้", "The red text under the coupon box gives the reason:\n· minimum spend or qualifying items not met → suggest adding items\n· outside the period, branch or channel → not usable here\n· fully used / customer already used their quota\n· select a member customer first / customer not in the eligible segment\n· the same promo can't be both an item promo and a bill coupon", "券码框下方红字说明原因：\n· 未达门槛或缺少参与商品 → 引导加购\n· 不在时段、门店或渠道内 → 此处不可用\n· 已用完 / 该顾客次数已用完\n· 请先选会员客户 / 顾客不在适用客群\n· 同一优惠不能同时作为商品优惠和整单券"],
        tip: ["ลองถอดโปรรายสินค้าที่ใช้อยู่ออกก่อน ถ้าเป็นโปรเดียวกับคูปอง แล้วกด \"ใช้\" ใหม่", "If an item promo from the same campaign is applied, remove it first, then Apply the coupon again.", "若已用了同一活动的商品优惠，先移除再重新“使用”优惠券。"],
      },
      {
        title: ["ของแถมขัดข้อง", "Gift problems", "赠品问题"],
        body: ["· \"กรุณาตรวจสิทธิ์ของแถมอีกครั้งก่อนรับชำระ\" → กดปุ่ม \"ตรวจสิทธิ์ของแถมอีกครั้ง\" ในกล่องแดงเหนือตะกร้า\n· ของแถมหมด/ระงับขาย → ใช้ช่อง \"เปลี่ยนของแถม\" ถ้ามี ไม่มีให้แจ้งหัวหน้า\n· \"สต๊อกที่ขายได้ไม่พอ … หรือเปลี่ยนของแถม\" → อาจเป็นของแถมที่ไม่พอ ไม่ใช่สินค้าหลัก", "· \"Re-check gift eligibility before payment\" → press \"Re-check gift eligibility\" in the red box above the cart\n· Gift out/blocked → use \"Change gift\" if offered; otherwise tell a lead\n· \"Not enough sellable stock … or change the free gift\" → it may be the gift that's short, not the main item", "· “收款前请重新检查赠品资格”→ 点购物车上方红框内“重新检查赠品资格”\n· 赠品缺货/停售 → 有“更换赠品”就换，没有就告知主管\n· “可售库存不足…或更换赠品”→ 可能是赠品不足，而非主商品"],
      },
      {
        title: ["ปุ่ม \"เพิ่มช่องทาง\" / \"ยืนยัน\" กดไม่ได้", "\"Add payment\" / \"Confirm\" disabled", "“添加付款”/“确认”不可点"],
        body: ["\"เพิ่มช่องทาง\" กดไม่ได้ ให้ไล่เช็ก:\n· ติ๊ก \"ตรวจสอบแล้ว…\" หรือยัง · มีเลขอ้างอิงหรือเลขอนุมัติหรือยัง\n· จำนวนเงินมากกว่า 0 และไม่เกินยอดค้าง\n· เลขบัตร 4 ตัวท้าย (ถ้ากรอก) ครบ 4 หลัก · เลือกเครื่อง EDC (ถ้าบังคับ) · ผ่อน: เลือกงวดแล้ว\n· พร้อมเพย์: สาขามีบัญชีพร้อมเพย์ที่ตั้งค่าแล้ว\n\"ยืนยัน\" กดไม่ได้ = ยอดค้างยังไม่เป็น 0", "If \"Add payment\" is disabled, check:\n· the \"I verified…\" tick · a reference or approval code\n· amount above 0 and not over the remaining\n· last 4 digits (if entered) are exactly 4 · EDC chosen (if required) · installment months chosen\n· PromptPay: the branch has a configured account\n\"Confirm\" disabled = the remaining amount isn't 0 yet", "“添加付款”不可点时逐项检查：\n· 是否勾选“已核实…” · 是否有参考号或授权码\n· 金额大于 0 且不超过待付\n· 卡号后 4 位（如填写）正好 4 位 · 已选 EDC（如必选）· 分期已选期数\n· PromptPay：门店已配置账户\n“确认”不可点 = 待付金额还不是 0"],
      },
      {
        title: ["\"มีรายการรับชำระเดิมค้างอยู่\"", "\"A previous payment is still pending\"", "“存在未完成的收款”"],
        body: ["เกิดเมื่อเคยเปิดหน้ารับชำระแล้วปิดไป แล้วตะกร้าเปลี่ยน ระบบกันไม่ให้เก็บเงินซ้ำ\nไปเมนู \"ตรวจรายการรับชำระ\":\n· \"บันทึกกลางแล้ว\" = บิลเกิดแล้ว ห้ามรับเงินซ้ำ → กด \"รับทราบผลบันทึกบิล\"\n· ยังไม่ได้รับเงินจริง → \"ยืนยันว่าไม่ได้รับเงิน / ปลดจอง\"\n· มีบันทึกรับชำระบางส่วน หรือไม่แน่ใจ → เก็บไว้ ให้หัวหน้าตรวจ", "It happens after the payment window was opened, closed, and the cart changed — the system blocks a second charge.\nOpen Checkout recovery:\n· \"Saved centrally\" = the bill exists; never charge again → acknowledge it\n· No money actually taken → \"Confirm not paid / release\"\n· Partial payments recorded or unsure → leave it for a supervisor", "在打开收款窗口后关闭、且购物车已改变时出现，用于防止重复收款。\n打开“收款核查”：\n· “已中央记录”= 单据已生成，切勿再收款 → 确认结果\n· 确实未收款 → “确认未收款 / 释放预留”\n· 已有部分收款记录或不确定 → 保留，交主管核查"],
      },
      {
        title: ["เน็ตหลุด / ออฟไลน์", "Network down / offline", "断网 / 离线"],
        body: ["ไอคอน Wi-Fi มุมขวาบน: สีเขียว = ออนไลน์ · ไอคอนขีดสีส้ม = ออฟไลน์ · ตัวเลข = รายการรอซิงก์ (กดเพื่อซิงก์ทันที)\nระบบจริงต้องจองสต๊อกและบันทึกบิลกับระบบกลาง ถ้าเชื่อมไม่ได้จะขึ้น \"ยังไม่พร้อมรับชำระ\" หรือ \"เชื่อม Checkout กลางไม่สำเร็จ\"\nให้พักบิล (F4) ไว้ รอเน็ตกลับมาแล้วเรียกบิลคืน — ยังไม่รับเงินจนกว่าระบบพร้อม", "Wi-Fi icon top right: green = online · orange crossed icon = offline · number = items waiting to sync (tap to sync now).\nThe live system must reserve stock and save the bill centrally; if it can't, you'll see \"Checkout unavailable\" or \"Could not reach central Checkout\".\nHold the bill (F4), wait for the network, then resume it — don't take money until the system is ready.", "右上 Wi-Fi 图标：绿色 = 在线 · 橙色划线 = 离线 · 数字 = 待同步项（点击立即同步）。\n正式系统需与中央系统预留库存并保存单据，连不上会提示“暂时无法结账”或“连接中央结账失败”。\n先挂单（F4），等网络恢复后取回 — 系统就绪前不要收款。"],
        tip: ["อย่ารีเฟรชหรือปิดแท็บระหว่างรอซิงก์ — รายการที่รอซิงก์อยู่ในเครื่องนี้ ต้องให้ส่งขึ้นให้เสร็จก่อน", "Don't refresh or close the tab while items are waiting to sync — they live on this device until sent.", "等待同步时不要刷新或关闭页面 — 待同步记录还在本机，需先发送完成。"],
      },
      {
        title: ["พิมพ์ไม่ออก / JST ไม่รับบิล", "Print failed / JST rejected the bill", "打印失败 / JST 拒收"],
        body: ["· \"พิมพ์ไม่สำเร็จ\" → บิลบันทึกแล้ว ขายสำเร็จ ห้ามขายซ้ำ ตรวจเครื่องพิมพ์ (คู่มือ \"ตั้งค่าเครื่องพิมพ์ใบเสร็จ\") แล้วกดพิมพ์ใหม่ หรือพิมพ์ซ้ำจากรายการบิล\n· หัวแผงใบเสร็จขึ้น \"บันทึกบิลแล้ว · JST ยังไม่รับ\" → บิลอยู่ในระบบแล้ว แต่คลังกลางยังไม่รับ เปิดบิลดูสาเหตุ (เช่น SKU ยังไม่เปิดใน JST สต๊อก JST ไม่พอ) แล้วแจ้งหัวหน้า/ทีมคลังกลาง", "· \"Print failed\" → the bill is saved and the sale is done; never re-sell. Check the printer (see \"Receipt printer setup\") and print again, or reprint from the bill list\n· Receipt panel header \"Saved · JST rejected\" → the bill exists but the central warehouse hasn't accepted it; open the bill for the cause (e.g. SKU not enabled in JST, JST stock short) and tell a lead/central team", "· “打印失败”→ 单据已保存、销售已完成，切勿重复销售。检查打印机（见“小票打印机设置”）后重打，或在账单列表补打\n· 小票面板标题“已保存 · JST 拒收”→ 单据已存在但中央仓未接收，打开账单查看原因（如 JST 未开通 SKU、JST 库存不足）并告知主管/中央仓"],
      },
      {
        path: "/pos/orders",
        target: "pos-orders-issues",
        action: "click",
        title: ["หน้ารายการบิล: บิลที่ต้องตรวจ", "Orders page: bills needing attention", "账单列表：需检查的单据"],
        body: ["ถ้ามีบิลที่ยังไม่ขึ้นระบบกลางหรือ JST ไม่รับ หน้า “รายการบิล” จะขึ้นแถบเตือนสีส้ม “มี n บิลต้องตรวจ” พร้อมสาเหตุแยกประเภท (รวมบิลนอกช่วงวันที่เลือก)\nกดชิป “มีปัญหา” (หรือปุ่ม “ดูเฉพาะบิลที่ต้องตรวจ”) เพื่อกรองเฉพาะบิลเหล่านั้น แล้วเปิดบิลดูสาเหตุ · มีบิลค้างส่ง กด “ส่งขึ้นระบบกลางอีกครั้ง”", "If bills haven't reached the central system or JST rejected them, Orders shows an amber banner “n bill(s) need attention” with causes by type (including bills outside the selected range).\nTap the “Issues” chip (or “Show bills needing attention”) to filter just those, then open each bill to see why · bills waiting to upload: tap “Retry upload”.", "若有单据未到中央系统或被 JST 拒收，「账单列表」会显示橙色提示「n 张单据需检查」并按类型列出原因（含所选范围外的单据）。\n点「有问题」标签（或「只看需检查的单据」）只筛出这些单据，再打开查看原因 · 有待上传单据时点「重新上传」。"],
        tip: ["บิลที่ JST ไม่รับ กด “ส่งใหม่” ในรายละเอียดบิล — ไม่ต้องเปิดบิลใหม่ และห้ามขายซ้ำ", "JST-rejected bill? Tap “Resend” in the bill details — don't open a new bill or sell again.", "JST 拒收的单据请在详情中点「重新发送」——不要重新开单或重复销售。"],
      },
      {
        title: ["เมื่อไรต้องเรียกหัวหน้า", "When to call a supervisor", "何时找主管"],
        body: ["เรียกหัวหน้าทันทีเมื่อ:\n· ลูกค้าถูกหักเงินแล้วแต่บิลไม่จบ หรือไม่แน่ใจว่าเงินเข้าหรือยัง\n· SN ผิดปกติ (ขายแล้วแต่ยังอยู่ / อยู่สาขาอื่น)\n· ต้องให้ส่วนลดเกินสิทธิ์ หรือต้องยกเลิกบิล\n· JST ไม่รับบิล\nจดเลขบิลและข้อความแจ้งเตือนไว้ให้หัวหน้า — ช่วยแก้ได้เร็วขึ้นมาก", "Call a supervisor right away when:\n· the customer was charged but the bill didn't finish, or you're unsure the money arrived\n· an SN looks wrong (sold but still here / at another branch)\n· a discount above your limit or a void is needed\n· JST rejected the bill\nNote the bill number and the exact alert text — it speeds up the fix.", "以下情况立即找主管：\n· 顾客已扣款但单据未完成，或不确定是否到账\n· SN 异常（已售却还在 / 在其他门店）\n· 需要超权限折扣或作废\n· JST 拒收\n记下单号和提示原文交给主管，能大大加快处理。"],
      },
    ],
  },
];
