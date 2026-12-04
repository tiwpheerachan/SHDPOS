import type { QuizBank } from "./types";

// ข้อสอบมาตรฐาน (ดูรูปแบบใน ./types.ts)
// หมวด สินค้า & ราคา · โปรโมชั่น · สต๊อก
export const BANK: QuizBank = {
  // ───────────── สินค้า & ราคา ─────────────
  "product-catalog-tour": [
    {
      q: ["อยากหาสินค้าที่ยังขายไม่ได้เพราะยังไม่มีราคา ควรเลือกตัวกรองสถานะไหน", "To find items that can't be sold yet because they have no price, which status filter do you pick?", "要找因尚未定价而无法销售的商品，应选哪个状态筛选？"],
      choices: [
        ["เปิดขาย", "Enabled", "已开售"],
        ["รอตั้งราคา", "Awaiting price", "待定价"],
        ["อยู่ใน POS", "In POS", "已在 POS"],
        ["ทั้งหมด", "All", "全部"],
      ],
      answer: 1,
      explain: ["\"รอตั้งราคา\" และ \"ยังไม่นำเข้า\" ใช้หางานที่ค้างอยู่", "\"Awaiting price\" and \"Not imported\" show the pending work.", "「待定价」和「未导入」用于找出待处理的商品。"],
    },
    {
      q: ["ตัวเลข \"ยังไม่มีราคา\" ขึ้นสีเตือน หมายความว่าอะไร", "The \"No price yet\" tile is highlighted as a warning. What does it mean?", "「尚无价格」显示为警告色，代表什么？"],
      choices: [
        ["สินค้าเหล่านั้นกำลังใช้ราคาโปร", "Those items are on a promo price", "这些商品正在使用促销价"],
        ["สินค้าเหล่านั้นสต๊อกหมด", "Those items are out of stock", "这些商品已缺货"],
        ["ควรรีบตั้งราคา เพราะหน้าร้านยังขายไม่ได้", "Set prices soon — the store can't sell them yet", "应尽快定价，因为门店还无法销售"],
        ["ราคาต่ำกว่าต้นทุน", "The price is below cost", "价格低于成本"],
      ],
      answer: 2,
      explain: ["สินค้าที่ไม่มีราคาหน้าร้านขายไม่ได้ จึงควรตั้งราคาก่อน", "Items without a price can't be sold in store, so price them first.", "没有价格的商品门店无法销售，需先定价。"],
    },
    {
      q: ["เปิดหน้าสินค้าแล้วไม่เห็นตัวโชว์หรือของชำรุด เพราะอะไร", "You don't see display units or damaged items on the Products tab. Why?", "在商品页看不到展示机或残次品，为什么？"],
      choices: [
        ["ค่าเริ่มต้นแสดงเฉพาะ \"ของใหม่\" ต้องเปลี่ยนตัวกรองสภาพสินค้า", "By default only \"New\" items show — change the condition filter", "默认只显示「全新」，需更改商品状况筛选"],
        ["ของพวกนี้ไม่อยู่ในระบบ", "Those items aren't in the system", "这些商品不在系统中"],
        ["ต้องเปิดโหมดแก้ไขก่อน", "You must turn on edit mode first", "需先开启编辑模式"],
        ["ต้องดาวน์โหลด Excel ถึงจะเห็น", "You only see them in the Excel download", "只有下载 Excel 才能看到"],
      ],
      answer: 0,
      explain: ["ตัวกรองสภาพสินค้าตั้งต้นที่ \"ของใหม่\" เลือก \"ไม่ใช่ของใหม่\" หรือ \"ทุกสภาพ\" เพื่อดูตัวโชว์/ชำรุด/อะไหล่", "The condition filter defaults to \"New\"; pick \"Not new\" or \"All conditions\".", "状况筛选默认为「全新」，选「非全新」或「全部状况」即可。"],
    },
    {
      q: ["ต้องการเปิดแผงราคาของสินค้าหนึ่งตัว ทำอย่างไร", "How do you open the price panel for one product?", "如何打开某个商品的价格面板？"],
      choices: [
        ["คลิกขวาที่หัวคอลัมน์", "Right-click the column header", "右键点击列标题"],
        ["ดาวน์โหลดไฟล์ราคา", "Download the price file", "下载价格文件"],
        ["ไปที่หน้าสต๊อก", "Go to the Stock page", "前往库存页"],
        ["ดับเบิลคลิกแถว หรือกดปุ่ม \"ตั้งราคา\" ท้ายแถว", "Double-click the row or press \"Set price\" at the row end", "双击该行或点行尾的「定价」按钮"],
      ],
      answer: 3,
      explain: ["ดับเบิลคลิกแถว (หรือปุ่มตั้งราคา) เปิดแผงราคาปกติ ราคาโปร กราฟ และราคาที่ขายได้", "Double-click (or the Set price button) opens the regular/promo price panel and charts.", "双击（或定价按钮）会打开常规价、促销价及图表面板。"],
    },
    {
      q: ["อยากทำงานกับหลายสินค้าพร้อมกัน เช่น ตั้งราคาหลายรายการ ต้องเลือกแถวอย่างไร", "To act on many items at once (e.g. bulk pricing), how do you select rows?", "要一次处理多个商品（如批量定价），如何选择行？"],
      choices: [
        ["ต้องกดทีละแถวแล้วบันทึกทีละครั้ง", "Click each row and save one by one", "逐行点击并逐个保存"],
        ["ลากคลุมหลายแถว แล้วใช้ปุ่มด้านบน", "Drag across rows, then use the toolbar buttons", "拖选多行，然后使用上方按钮"],
        ["พิมพ์ SKU ทั้งหมดลงในช่องค้นหาพร้อมกัน", "Type all SKUs into the search box at once", "在搜索框一次输入所有 SKU"],
        ["ทำไม่ได้ ต้องใช้หน้าอื่น", "You can't — use another page", "无法操作，需用其他页面"],
      ],
      answer: 1,
      explain: ["ลากคลุมแถวเพื่อเลือก ถ้าไม่เลือกเลย ปุ่มจะใช้กับทุกแถวที่กรองอยู่", "Drag to select; with nothing selected, the buttons apply to all filtered rows.", "拖选即可；若不选，按钮作用于所有筛选出的行。"],
    },
  ],

  "product-enable-new": [
    {
      q: ["ก่อนจะตั้งราคาหรือเปิดขายสินค้าในหน้าสินค้า ต้องทำอะไรก่อน", "What must you do before setting prices or enabling products?", "在商品页定价或开售前必须先做什么？"],
      choices: [
        ["ติ๊ก \"เปิดโหมดแก้ไข\"", "Tick \"Edit mode\"", "勾选「开启编辑模式」"],
        ["ออกจากระบบแล้วเข้าใหม่", "Log out and log in again", "退出后重新登录"],
        ["ไปที่หน้าร้านก่อน", "Open the POS screen first", "先打开门店收银页"],
        ["นับสต๊อกสินค้านั้น", "Count the item's stock", "盘点该商品库存"],
      ],
      answer: 0,
      explain: ["ระบบล็อกการแก้ไขไว้กันแก้ราคาผิดโดยไม่ตั้งใจ ต้องเปิดโหมดแก้ไขก่อน", "Editing is locked to prevent accidental price changes; turn on edit mode first.", "系统默认锁定以防误改价格，需先开启编辑模式。"],
    },
    {
      q: ["หลังตั้งราคาปกติให้สินค้าที่ยังไม่อยู่ใน POS แล้วยืนยัน จะเกิดอะไรขึ้น", "After confirming a regular price for an item not yet in POS, what happens?", "为尚未在 POS 的商品确认常规价后会怎样？"],
      choices: [
        ["หน้าร้านขายได้ทันที", "The store can sell it immediately", "门店可立即销售"],
        ["ไม่เกิดอะไรจนกว่าจะนำเข้าไฟล์", "Nothing until you import a file", "在导入文件前不会有变化"],
        ["ระบบสร้างสินค้าใน POS ให้ แต่ยัง \"ปิดขาย\" อยู่", "The system creates it in POS, but it stays disabled", "系统会在 POS 中创建该商品，但仍为「停售」"],
        ["ระบบลบสินค้าเดิมแล้วสร้างใหม่", "The old item is deleted and recreated", "系统删除旧商品并重新创建"],
      ],
      answer: 2,
      explain: ["ตั้งราคาแล้วสินค้าถูกสร้างแบบยังไม่เปิดขาย ต้องตรวจหมวด แบรนด์ SN แล้วกดเปิดขายอีกขั้น", "It's created disabled; you still review category, brand, SN and enable it.", "商品以停售状态创建，还需检查类别、品牌、SN 后再开售。"],
    },
    {
      q: ["ตอนกดเปิดขาย ระบบให้ตรวจ/เลือกอะไรบ้าง", "When enabling a product, what does the system ask you to review?", "开售时系统要求核对哪些内容？"],
      choices: [
        ["สีและขนาดรูปสินค้า", "Image color and size", "商品图片颜色与尺寸"],
        ["หมวดหมู่ แบรนด์ และติดตาม SN หรือไม่", "Category, brand, and whether to track SN", "类别、品牌以及是否追踪 SN"],
        ["ชื่อพนักงานขาย", "The salesperson's name", "销售员姓名"],
        ["จำนวนสต๊อกทุกสาขา", "Stock in every branch", "各门店库存数量"],
      ],
      answer: 1,
      explain: ["หน้าตรวจเปิดขายให้เลือกหมวดหมู่ แบรนด์ และยืนยันการติดตาม SN", "The enable screen asks for category, brand and SN tracking.", "开售页面要求选择类别、品牌并确认 SN 追踪。"],
    },
    {
      q: ["กรอกราคาใหม่แล้วคอลัมน์ \"ตรวจ\" ขึ้นคำเตือน ควรทำอย่างไร", "After entering a new price, the \"Check\" column shows a warning. What should you do?", "输入新价格后「检查」列出现警告，应怎么做？"],
      choices: [
        ["ไม่ต้องสนใจ กดยืนยันได้เลย", "Ignore it and confirm", "忽略并直接确认"],
        ["ปิดหน้าต่างแล้วเริ่มใหม่ทุกครั้ง", "Always close and start over", "每次都关闭重来"],
        ["ลบสินค้านั้นทิ้ง", "Delete the product", "删除该商品"],
        ["อ่านคำเตือนก่อนยืนยัน เช่น ราคาต่ำกว่าทุนหรือเปลี่ยนแรง", "Read it before confirming — e.g. below cost or a big change", "确认前先阅读，例如低于成本或变动过大"],
      ],
      answer: 3,
      explain: ["คำเตือนบอกปัญหาอย่างราคาต่ำกว่าทุนหรือเปลี่ยนแรง ต้องอ่านก่อนยืนยัน", "Warnings flag below-cost or sharp changes; read them before confirming.", "警告提示低于成本或大幅变动，确认前须阅读。"],
    },
    {
      q: ["ไม่เห็นปุ่ม \"เปิดขายสินค้านี้\" ทั้งที่เปิดโหมดแก้ไขแล้ว น่าจะเป็นเพราะอะไร", "Edit mode is on but you don't see \"Enable this product\". Likely reason?", "已开启编辑模式却看不到「开售此商品」，可能原因？"],
      choices: [
        ["ยังไม่มีสิทธิ์ \"ตรวจและเปิดขาย\" ต้องขอจากผู้ดูแล", "You lack the \"Review & enable\" permission — ask an admin", "缺少「审核并开售」权限，需向管理员申请"],
        ["สินค้านั้นขายดีเกินไป", "The product sells too well", "该商品太畅销"],
        ["ต้องรอข้ามวันก่อน", "You must wait until tomorrow", "需等到第二天"],
        ["ต้องพิมพ์ใบนับก่อน", "You must print a count sheet first", "需先打印盘点单"],
      ],
      answer: 0,
      explain: ["การเปิดขายต้องมีสิทธิ์ \"ตรวจและเปิดขาย\" แยกจากสิทธิ์ตั้งราคา", "Enabling needs the separate \"Review & enable\" permission.", "开售需要单独的「审核并开售」权限。"],
    },
  ],

  "product-bulk-activate": [
    {
      q: ["สินค้าต้องมีข้อมูลครบอะไรบ้างก่อนเปิดขายได้", "What must each item have before it can be enabled?", "商品开售前必须具备哪些信息？"],
      choices: [
        ["รูปสินค้าและคำบรรยาย", "Image and description", "图片与描述"],
        ["สต๊อกอย่างน้อย 1 ชิ้นทุกสาขา", "At least 1 in stock at every branch", "每家门店至少 1 件库存"],
        ["ราคา > 0 · แบรนด์ · หมวดหมู่ · ยืนยันการติดตาม SN", "Price > 0 · brand · category · SN tracking confirmed", "价格 > 0 · 品牌 · 类别 · 确认 SN 追踪"],
        ["ราคาโปรและของแถม", "Promo price and a gift", "促销价与赠品"],
      ],
      answer: 2,
      explain: ["ต้องครบ 4 อย่าง: ราคา แบรนด์ หมวด และ SN", "All four are required: price, brand, category, SN.", "四项必须齐全：价格、品牌、类别、SN。"],
    },
    {
      q: ["ค่าที่มีเครื่องหมาย ✦ ในแผงตรวจหมายถึงอะไร", "What does a value marked ✦ in the review panel mean?", "审核面板中带 ✦ 的值代表什么？"],
      choices: [
        ["ค่าที่ผิดและต้องลบ", "A wrong value to delete", "错误值，需删除"],
        ["ค่าที่ระบบแนะนำให้ ต้องตรวจก่อน", "A value suggested by the system — review it", "系统建议的值，需核对"],
        ["ค่าที่หัวหน้าอนุมัติแล้ว", "A value already approved by a manager", "主管已批准的值"],
        ["ค่าที่ล็อกแก้ไม่ได้", "A locked value that can't change", "锁定不可修改的值"],
      ],
      answer: 1,
      explain: ["✦ คือค่าแนะนำ เช่น หมวดเดาจากชื่อ ราคาจากราคาอ้างอิง ควรตรวจและแก้ถ้าผิด", "✦ marks suggestions (e.g. category guessed from name); check and fix if wrong.", "✦ 表示系统建议（如按名称猜测类别），有误需修正。"],
    },
    {
      q: ["ถ้าบางตัวในชุดยังขาดข้อมูล ตอนกดเปิดขายจะเกิดอะไรขึ้น", "If some items in the batch are still missing data, what happens when you enable?", "若批次中部分商品仍缺信息，开售时会怎样？"],
      choices: [
        ["ทั้งชุดล้ม ต้องเริ่มใหม่", "The whole batch fails", "整批失败，需重来"],
        ["ระบบเปิดขายตัวนั้นทั้งที่ข้อมูลไม่ครบ", "Those items get enabled anyway", "系统照样开售这些商品"],
        ["ระบบลบตัวที่ขาดข้อมูลทิ้ง", "Incomplete items are deleted", "系统删除缺信息的商品"],
        ["ตัวที่ขาดข้อมูลถูกข้าม ตัวที่ครบเปิดขายตามปกติ", "Incomplete items are skipped; complete ones are enabled", "缺信息的被跳过，齐全的正常开售"],
      ],
      answer: 3,
      explain: ["ตัวที่ยังขาดข้อมูลถูกข้าม ไม่ทำให้ทั้งชุดล้ม", "Incomplete items are skipped without failing the batch.", "缺信息的商品被跳过，不影响整批。"],
    },
    {
      q: ["ตั้งราคาผิดทั้งชุดจากแผงตรวจและเปิดขาย จะย้อนกลับได้ที่ไหน", "You set a whole batch of wrong prices from this panel. Where can you roll it back?", "在此面板批量设错价格，在哪里整批撤销？"],
      choices: [
        ["ตั้งราคา › ประวัติราคา (ย้อนกลับทั้งชุด)", "Pricing › Price history (roll back the batch)", "定价 › 价格历史（整批撤销）"],
        ["หน้าสต๊อก › สมุดเข้า-ออก", "Stock › Ledger", "库存 › 出入库账"],
        ["ต้องแก้ทีละตัวเท่านั้น", "Only by editing each item", "只能逐个修改"],
        ["ย้อนกลับไม่ได้", "It can't be undone", "无法撤销"],
      ],
      answer: 0,
      explain: ["ราคาที่ตั้งในแผงนี้บันทึกเป็น 1 ชุด ย้อนกลับทั้งชุดได้ที่ประวัติราคา", "Prices from this panel are saved as one batch you can roll back in Price history.", "此面板的价格存为一批，可在价格历史中整批撤销。"],
    },
    {
      q: ["สินค้ากลุ่มเดียวกันหลายสิบตัวต้องใช้หมวดเดียวกัน วิธีที่เร็วที่สุดคืออะไร", "Dozens of similar items need the same category. Fastest way?", "几十个同类商品需设同一类别，最快的方法？"],
      choices: [
        ["แก้ทีละแถว", "Edit row by row", "逐行修改"],
        ["ส่งไฟล์ให้ผู้ดูแลแก้", "Send a file to an admin", "发文件给管理员修改"],
        ["ใช้แถบ \"ตั้งค่าทีเดียวทุกแถวที่ติ๊ก\" เลือกหมวด", "Use the \"apply to all ticked rows\" bar to set category", "用「一次应用到所有勾选行」栏设置类别"],
        ["เปิดขายก่อนแล้วค่อยแก้ทีหลัง", "Enable first and fix later", "先开售再修改"],
      ],
      answer: 2,
      explain: ["แถบตั้งค่าทีเดียวใส่หมวด/SN/แบรนด์/ราคาให้ทุกแถวที่ติ๊กทันที", "The bulk bar sets category/SN/brand/price on every ticked row.", "批量栏可为所有勾选行设置类别/SN/品牌/价格。"],
    },
  ],

  "product-sale-controls": [
    {
      q: ["สินค้ามีปัญหา รอเรียกคืน ไม่อยากให้หน้าร้านขายเลย ควรใช้อะไร", "A product has a defect pending recall and must not be sold. What do you use?", "商品有问题待召回，不希望门店销售，应使用什么？"],
      choices: [
        ["กันสต๊อก", "Hold stock", "保留库存"],
        ["ระงับขาย", "Block sales", "禁止销售"],
        ["ตั้งราคาเป็น 0", "Set the price to 0", "把价格设为 0"],
        ["สร้างโปรส่วนลด", "Create a discount promo", "创建折扣促销"],
      ],
      answer: 1,
      explain: ["ระงับขายทำให้หน้าร้านใส่สินค้านั้นลงตะกร้าไม่ได้ และเซิร์ฟเวอร์ปฏิเสธบิล", "Block sales stops it being added to carts; the server rejects such bills.", "禁止销售后门店无法加入购物车，服务器也会拒绝该单。"],
    },
    {
      q: ["ลูกค้าโทรจองสินค้า 2 ชิ้นไว้ จะมารับพรุ่งนี้ ควรทำอย่างไร", "A customer reserved 2 units to pick up tomorrow. What should you do?", "顾客电话预订 2 件明天来取，应怎么做？"],
      choices: [
        ["กันสต๊อก 2 ชิ้นที่สาขานั้น ใส่เหตุผลเป็นชื่อลูกค้า", "Hold 2 units at that branch, with the customer's name as reason", "在该门店保留 2 件，原因填顾客姓名"],
        ["ระงับขายทุกสาขา", "Block sales at all branches", "所有门店禁止销售"],
        ["ปรับยอดสต๊อกลด 2 ชิ้น", "Adjust stock down by 2", "将库存调减 2 件"],
        ["โอนสินค้าออกจากสาขา", "Transfer the items out", "将商品调出门店"],
      ],
      answer: 0,
      explain: ["กันสต๊อกลดยอด \"ขายได้\" แต่ของยังอยู่ในคลัง เหมาะกับการจอง", "Holding lowers \"sellable\" while the goods stay in stock — ideal for reservations.", "保留库存会减少「可售」数量但货仍在库，适合预订。"],
    },
    {
      q: ["ตั้งระงับขายโดยไม่ใส่ \"ถึงวันที่\" จะเป็นอย่างไร", "You block sales without an end date. What happens?", "设置禁止销售但未填「截止日期」会怎样？"],
      choices: [
        ["มีผลแค่วันนี้", "It lasts only today", "仅当天有效"],
        ["ระบบไม่ยอมบันทึก", "It won't save", "系统无法保存"],
        ["มีผลจนกว่าจะกดยกเลิก", "It stays until someone cancels it", "一直有效直到取消"],
        ["มีผล 7 วันแล้วหมดเอง", "It expires after 7 days", "7 天后自动失效"],
      ],
      answer: 2,
      explain: ["ไม่ใส่วันสิ้นสุด = ระงับจนกว่าจะยกเลิก จึงต้องจำไปยกเลิกเมื่อจบงาน", "No end date means until cancelled — remember to cancel it later.", "不填截止日期即一直有效，结束后记得取消。"],
    },
    {
      q: ["สินค้าที่ถูกระงับขายเป็นของแถมในโปรด้วย ระบบจัดการอย่างไร", "A blocked product is also a gift in a promo. How does the system handle it?", "被禁止销售的商品同时是促销赠品，系统如何处理？"],
      choices: [
        ["ยังแถมตัวนั้นต่อตามปกติ", "It keeps giving that item", "照常赠送该商品"],
        ["ยกเลิกโปรทั้งหมดทันที", "It cancels the whole promo", "立即取消整个促销"],
        ["หน้าร้านต้องลบของแถมเองทุกบิล", "Staff must remove the gift on every bill", "门店需每单手动删除赠品"],
        ["เปลี่ยนไปใช้ของแถมสำรองให้", "It switches to the backup gift", "改用备用赠品"],
      ],
      answer: 3,
      explain: ["ระงับขายรวมถึงของแถม ระบบจะใช้ของแถมสำรองแทน", "Blocking covers gifts too; the system uses the backup gift.", "禁止销售也适用于赠品，系统会改用备用赠品。"],
    },
    {
      q: ["อยากดูรายการระงับขาย/กันสต๊อกที่มีผลอยู่ทั้งหมด ทำอย่างไร", "How do you see all active blocks and holds?", "如何查看所有生效中的禁售/保留？"],
      choices: [
        ["ไปหน้ารายงานยอดขาย", "Go to the sales report", "前往销售报表"],
        ["ไม่เลือกแถวใด แล้วกดปุ่ม \"ระงับขาย/กันสต๊อก\"", "Select no rows and press \"Block / hold\"", "不选任何行，直接点「禁售/保留」按钮"],
        ["ค้นชื่อ \"ระงับ\" ในช่องค้นหา", "Search \"block\" in the search box", "在搜索框搜「禁售」"],
        ["ดาวน์โหลดเทมเพลตราคา", "Download the price template", "下载价格模板"],
      ],
      answer: 1,
      explain: ["กดปุ่มโดยไม่เลือกแถวจะเปิดรายการที่มีผลอยู่ทั้งหมด ยกเลิก/ปล่อยได้จากที่นั่น", "Pressing it with no selection lists everything active, where you can cancel/release.", "不选行点按钮会列出所有生效项，可在此取消/释放。"],
    },
  ],

  "product-price-sheet": [
    {
      q: ["ในตาราง Excel ตั้งราคา ช่องสาขาเว้นว่างหมายความว่าอะไร", "In the price sheet, what does an empty branch cell mean?", "在定价表中，门店栏留空表示什么？"],
      choices: [
        ["ใช้กับทุกสาขา", "Applies to all branches", "适用于所有门店"],
        ["ไม่ใช้กับสาขาใดเลย", "Applies to no branch", "不适用任何门店"],
        ["ใช้เฉพาะสาขาของเรา", "Only your own branch", "仅适用于自己的门店"],
        ["ระบบจะถามทีหลัง", "The system will ask later", "系统稍后询问"],
      ],
      answer: 0,
      explain: ["สาขาว่าง = ทุกสาขา", "Blank branch = all branches.", "门店留空 = 所有门店。"],
    },
    {
      q: ["ราคาที่กรอกในตารางเป็นราคาแบบไหน", "What kind of price do you enter in the sheet?", "表格中填写的是哪种价格？"],
      choices: [
        ["ราคาก่อน VAT", "Price before VAT", "不含增值税价"],
        ["ราคาต้นทุน", "Cost price", "成本价"],
        ["ราคารวม VAT", "Price including VAT", "含增值税价"],
        ["ราคาส่ง", "Wholesale price", "批发价"],
      ],
      answer: 2,
      explain: ["ราคาในตารางตั้งราคาเป็นราคารวม VAT", "Prices in the sheet include VAT.", "表中价格为含增值税价。"],
    },
    {
      q: ["มีราคาอยู่ในไฟล์ Excel ของตัวเองแล้ว วิธีกรอกที่ง่ายที่สุดคืออะไร", "You already have prices in your own Excel file. Easiest way to fill them in?", "已在自己的 Excel 中有价格，最简单的填写方法？"],
      choices: [
        ["พิมพ์ใหม่ทีละช่อง", "Retype each cell", "逐格重新输入"],
        ["ต้องเรียงแถวให้ตรงกับตารางก่อนวาง", "Sort rows to match the sheet before pasting", "先按表格排序再粘贴"],
        ["ส่งไฟล์ให้ฝ่ายไอที", "Send the file to IT", "把文件发给 IT"],
        ["คัดลอก 2 คอลัมน์ \"SKU + ราคา\" มาวาง ระบบจับคู่ตาม SKU", "Copy the \"SKU + price\" columns and paste — matched by SKU", "复制「SKU + 价格」两列粘贴，系统按 SKU 匹配"],
      ],
      answer: 3,
      explain: ["วางตาม SKU ได้เลย ไม่ต้องเรียงแถวให้ตรง", "Paste by SKU; rows don't need to be in the same order.", "按 SKU 粘贴即可，无需对齐行顺序。"],
    },
    {
      q: ["กรอกเสร็จแล้ว ก่อนราคาจะใช้จริงระบบทำอะไร", "After filling in, what does the system do before prices go live?", "填写完后，价格生效前系统会做什么？"],
      choices: [
        ["ใช้ทันทีโดยไม่ตรวจ", "Applies them immediately without checks", "不检查立即生效"],
        ["ตรวจทุกแถว (กฎ + AI) แสดงผ่าน/เตือน/ผิด แล้วให้ยืนยัน", "Checks every row (rules + AI) as pass/warn/error, then asks you to confirm", "逐行检查（规则 + AI）显示通过/警告/错误，再让你确认"],
        ["ส่งอีเมลให้ลูกค้า", "Emails customers", "给顾客发邮件"],
        ["รอผู้ดูแลอนุมัติ 1 วัน", "Waits a day for admin approval", "等待管理员一天审批"],
      ],
      answer: 1,
      explain: ["กด \"ตรวจ (กฎ + AI) แล้วตั้งราคาจริง\" ระบบตรวจ เช่น ต่ำกว่าทุน โปรสูงกว่าราคาหลัก ก่อนยืนยัน", "\"Check (rules + AI) and apply\" flags below-cost, promo above base, etc. before you confirm.", "「检查（规则+AI）后定价」会在确认前标出低于成本、促销价高于原价等问题。"],
    },
    {
      q: ["อยากให้หัวหน้าตรวจราคาก่อนใช้จริง ควรทำอย่างไร", "You want a manager to review prices before they go live. What do you do?", "希望主管在生效前审核价格，应怎么做？"],
      choices: [
        ["บันทึกเป็นร่างบนเซิร์ฟเวอร์แล้วแชร์ให้หัวหน้า", "Save a draft on the server and share it", "保存为服务器草稿并分享给主管"],
        ["ถ่ายภาพหน้าจอส่งไลน์", "Send a screenshot", "截图发送"],
        ["ตั้งราคาจริงไปก่อนแล้วค่อยแก้", "Apply first and fix later", "先生效再修改"],
        ["พิมพ์ใบนับ", "Print a count sheet", "打印盘点单"],
      ],
      answer: 0,
      explain: ["ตารางบันทึกเป็นร่างได้หลายร่าง แชร์ให้หัวหน้าตรวจ และย้อนเวอร์ชันได้", "Drafts can be saved, shared for review and versioned.", "可保存多个草稿、分享审核并回退版本。"],
    },
  ],

  "product-period-price": [
    {
      q: ["ราคาช่วงเวลาเหมาะกับงานแบบไหน", "When should you use a period price?", "时段价格适合什么场景？"],
      choices: [
        ["ให้พนักงานกดเลือกส่วนลดเองที่หน้าร้าน", "Let staff pick a discount at the till", "让店员在收银时自行选择折扣"],
        ["แจกคูปองท้ายบิล", "Give an end-of-bill coupon", "发放整单优惠券"],
        ["ให้ราคาลดเองในช่วงหนึ่ง เช่น โปรทั้งเดือน แล้วกลับราคาหลักเอง", "Prices drop automatically for a period (e.g. a month) then revert", "在某时段自动降价（如整月促销），结束后自动恢复"],
        ["ปรับต้นทุนสินค้า", "Update product costs", "调整商品成本"],
      ],
      answer: 2,
      explain: ["ราคาช่วงเวลาลดราคาอัตโนมัติตามช่วง หมดเวลากลับเป็นราคาหลัก", "Period prices apply automatically and revert to the base price afterwards.", "时段价格自动生效，结束后恢复原价。"],
    },
    {
      q: ["มีโปรทั้งแบรนด์และโปรราย SKU ทับกันในสินค้าเดียว ราคาไหนชนะ", "A brand-wide promo and a SKU promo overlap on one item. Which wins?", "整个品牌促销与单个 SKU 促销重叠，哪个生效？"],
      choices: [
        ["โปรทั้งแบรนด์", "The brand-wide promo", "整个品牌促销"],
        ["ราคาที่ถูกกว่าเสมอ", "Always the cheaper one", "总是更便宜的"],
        ["โปรที่สร้างก่อน", "The one created first", "先创建的"],
        ["โปรราย SKU เพราะเจาะจงกว่า", "The SKU promo, because it's more specific", "单个 SKU 促销，因为更具体"],
      ],
      answer: 3,
      explain: ["ราย SKU ชนะรายหมวด ชนะทั้งแบรนด์ ถ้าระดับเดียวกัน โปรที่เริ่มทีหลังชนะ", "SKU beats category beats brand; at the same level, the later start wins.", "SKU 优先于类别，类别优先于品牌；同级时后开始的优先。"],
    },
    {
      q: ["บันทึกราคาช่วงเวลาแล้วคอลัมน์ \"มีผลจริงไหม\" บอกว่าไม่มีผล สาเหตุที่เป็นไปได้คืออะไร", "After saving, \"Actually effective?\" says no. A possible reason?", "保存后「是否实际生效」显示否，可能原因？"],
      choices: [
        ["ถูกกฎที่เจาะจงกว่าทับ หรือสินค้ายังปิดขาย", "A more specific rule overrides it, or the item is disabled", "被更具体的规则覆盖，或商品仍停售"],
        ["หน้าจอยังไม่รีเฟรช", "The screen hasn't refreshed", "页面尚未刷新"],
        ["ชื่อโปรยาวเกินไป", "The promo name is too long", "促销名称太长"],
        ["ยังไม่ได้พิมพ์ใบเสร็จ", "No receipt printed yet", "尚未打印收据"],
      ],
      answer: 0,
      explain: ["ระบบบอกเหตุผล เช่น ถูกกฎที่เจาะจงกว่าทับ หรือสินค้ายังปิดขาย", "It shows the reason, e.g. overridden by a more specific rule or item disabled.", "系统会说明原因，如被更具体规则覆盖或商品停售。"],
    },
    {
      q: ["ตั้งราคาช่วงเวลาแล้ว หน้าร้านจะเห็นราคาใหม่เมื่อไร", "After setting a period price, when do stores see it?", "设置时段价格后，门店何时看到新价格？"],
      choices: [
        ["พรุ่งนี้เช้า", "Tomorrow morning", "明天早上"],
        ["ภายในประมาณ 5 นาที และเซิร์ฟเวอร์ตรวจราคาซ้ำทุกบิล", "Within about 5 minutes, and the server re-checks every bill", "约 5 分钟内，且服务器每单复核价格"],
        ["ต้องให้หน้าร้านกดดาวน์โหลดราคาเอง", "Only after the store downloads prices manually", "需门店手动下载价格"],
        ["หลังปิดงวดสิ้นเดือน", "After month-end closing", "月末结账后"],
      ],
      answer: 1,
      explain: ["หน้าร้านอัปเดตภายใน ~5 นาที และเซิร์ฟเวอร์คิดราคาซ้ำทุกบิล", "Stores update within ~5 minutes; the server re-prices every bill.", "门店约 5 分钟内更新，服务器每单重新计价。"],
    },
    {
      q: ["กด \"ยกเลิกกฎ\" ราคาช่วงเวลา หน้าร้านจะเป็นอย่างไร", "You press \"Cancel rule\" on a period price. What happens in store?", "点击时段价格的「取消规则」后门店会怎样？"],
      choices: [
        ["ยังใช้ราคาโปรจนหมดเดือน", "Keeps the promo price until month end", "促销价持续到月底"],
        ["ขายสินค้านั้นไม่ได้", "The item can't be sold", "该商品无法销售"],
        ["กลับไปใช้ราคาหลักทันที", "Goes back to the base price immediately", "立即恢复原价"],
        ["ราคากลายเป็น 0", "The price becomes 0", "价格变为 0"],
      ],
      answer: 2,
      explain: ["ยกเลิกกฎแล้วหน้าร้านกลับไปใช้ราคาหลักทันที", "Cancelling reverts the store to the base price right away.", "取消后门店立即恢复原价。"],
    },
  ],

  "product-import-prices": [
    {
      q: ["ใช้ไฟล์ Excel ของตัวเอง (ไม่ใช่เทมเพลต) นำเข้าราคาได้ไหม", "Can you import prices from your own Excel file (not the template)?", "能用自己的 Excel 文件（非模板）导入价格吗？"],
      choices: [
        ["ไม่ได้ ต้องใช้เทมเพลตเท่านั้น", "No, only the template works", "不能，只能用模板"],
        ["ได้ แต่ต้องแปลงเป็น PDF ก่อน", "Yes, but convert to PDF first", "可以，但需先转为 PDF"],
        ["ได้ เฉพาะไฟล์ที่มีคอลัมน์เดียว", "Only single-column files", "仅限单列文件"],
        ["ได้ ขอแค่มีคอลัมน์ SKU และราคา AI จะช่วยจับคู่คอลัมน์", "Yes — it just needs SKU and price columns; AI maps them", "可以，只需有 SKU 和价格列，AI 会匹配列"],
      ],
      answer: 3,
      explain: ["ไฟล์อะไรก็ได้ที่มี SKU + ราคา AI อ่านคอลัมน์ให้ และแก้การจับคู่ได้ก่อนไปต่อ", "Any file with SKU + price works; AI maps columns and you can correct them.", "任何含 SKU + 价格的文件均可，AI 匹配列且可修正。"],
    },
    {
      q: ["ในพรีวิว แถวที่ผลตรวจเป็น \"ผิด\" จะเป็นอย่างไร", "In the preview, what happens to rows marked \"Error\"?", "预览中标为「错误」的行会怎样？"],
      choices: [
        ["ถูกข้าม ไม่นำเข้า", "They're skipped, not imported", "被跳过，不导入"],
        ["นำเข้าตามปกติ", "They're imported normally", "照常导入"],
        ["ทำให้ทั้งไฟล์นำเข้าไม่ได้", "The whole file is rejected", "整个文件无法导入"],
        ["ระบบแก้ราคาให้เอง", "The system fixes the price itself", "系统自动修正价格"],
      ],
      answer: 0,
      explain: ["แถวที่ผิดถูกข้าม แถวอื่นยังนำเข้าได้", "Error rows are skipped; the rest still import.", "错误行被跳过，其余照常导入。"],
    },
    {
      q: ["นำเข้าราคาผิดทั้งไฟล์ ต้องแก้อย่างไร", "You imported a whole file of wrong prices. How do you fix it?", "整份文件导入了错误价格，如何处理？"],
      choices: [
        ["แก้ราคาทีละตัวด้วยมือ", "Fix each price by hand", "逐个手动修改价格"],
        ["ไปที่ \"ประวัติราคา\" แล้วกด \"ย้อนกลับทั้งชุด\" ใส่เหตุผล", "Open \"Price history\" and press \"Roll back batch\" with a reason", "到「价格历史」点「整批撤销」并填原因"],
        ["นำเข้าไฟล์เปล่าทับ", "Import an empty file over it", "导入空文件覆盖"],
        ["ระงับขายสินค้าทั้งหมด", "Block all products", "禁止销售全部商品"],
      ],
      answer: 1,
      explain: ["ย้อนกลับทั้งชุดคืนราคาหลักเป็นค่าก่อนนำเข้า และยกเลิกราคาช่วงเวลาที่ชุดนั้นสร้าง", "Rolling back restores base prices and cancels period prices that batch created.", "整批撤销会恢复原价并取消该批创建的时段价格。"],
    },
    {
      q: ["ถ้ามีคนแก้ราคาสินค้าบางตัวหลังนำเข้า แล้วเราย้อนกลับทั้งชุด สินค้าตัวนั้นจะเป็นอย่างไร", "Someone edited an item's price after the import, then you roll back the batch. What happens to that item?", "导入后有人改了某商品价格，再整批撤销时该商品会怎样？"],
      choices: [
        ["ถูกย้อนกลับเหมือนตัวอื่น", "It's rolled back like the rest", "与其他一样被撤销"],
        ["ราคาถูกลบเป็น 0", "Its price is cleared to 0", "价格被清为 0"],
        ["ระบบไม่ทับตัวนั้น และแจ้งให้ทราบ", "The system won't overwrite it and tells you", "系统不覆盖该商品并提示你"],
        ["ย้อนกลับไม่ได้ทั้งชุด", "The whole rollback is blocked", "整批撤销被阻止"],
      ],
      answer: 2,
      explain: ["ระบบไม่ทับราคาที่มีคนแก้หลังนำเข้า เพื่อไม่ให้งานของคนอื่นหาย", "It won't overwrite later edits, so others' work isn't lost.", "系统不会覆盖之后的修改，避免他人工作丢失。"],
    },
    {
      q: ["ในเทมเพลตที่ดาวน์โหลด ต้องกรอกอะไร", "In the downloaded template, what do you fill in?", "下载的模板中需要填写什么？"],
      choices: [
        ["ทุกช่องใหม่ทั้งหมด", "Every cell from scratch", "从头填写所有格子"],
        ["ชื่อสินค้าและแบรนด์", "Product name and brand", "商品名称和品牌"],
        ["เลขบิลขาย", "Sales bill numbers", "销售单号"],
        ["เฉพาะช่องสีเหลืองที่อยากเปลี่ยน ระบบเติมราคาปัจจุบันไว้ให้", "Only the yellow cells you want to change — current prices are prefilled", "只填想修改的黄色格，当前价格已预填"],
      ],
      answer: 3,
      explain: ["เทมเพลตเติมราคาปัจจุบันให้ทุกแถว กรอกเฉพาะช่องเหลืองที่จะเปลี่ยน แถวที่ราคาไม่เปลี่ยนถูกข้ามเอง", "Current prices are prefilled; edit only yellow cells. Unchanged rows are skipped.", "模板预填当前价格，只改黄色格；未变动的行自动跳过。"],
    },
  ],

  // ───────────── โปรโมชั่น ─────────────
  "promo-create": [
    {
      q: ["อยากให้หน้าร้านใส่ของแถมราคา 0 ให้อัตโนมัติเมื่อลูกค้าซื้อสินค้าที่กำหนด ควรเลือกโปรแบบไหน", "You want the store to auto-add a free gift when a set item is bought. Which promo type?", "希望顾客购买指定商品时门店自动加入免费赠品，选哪种促销？"],
      choices: [
        ["ลดท้ายบิล / คูปอง", "End-of-bill discount / coupon", "整单折扣 / 优惠券"],
        ["ซื้อแล้วแถมสินค้า", "Buy & get a gift", "买即赠"],
        ["ลดราคาสินค้าที่เลือก", "Discount on selected items", "指定商品折扣"],
        ["ราคาช่วงเวลา", "Period price", "时段价格"],
      ],
      answer: 1,
      explain: ["แบบ \"ซื้อแล้วแถมสินค้า\" หน้าร้านใส่ของแถมราคา 0 ให้อัตโนมัติ", "\"Buy & get a gift\" auto-adds the gift at 0 THB.", "「买即赠」会自动以 0 泰铢加入赠品。"],
    },
    {
      q: ["อยากให้ราคาลดเองทั้งเดือนโดยพนักงานไม่ต้องกดอะไร ควรใช้อะไร", "You want prices to drop for the whole month with no staff action. What do you use?", "希望整月自动降价、店员无需操作，应使用什么？"],
      choices: [
        ["สินค้าและราคา › ตั้งราคา › ราคาช่วงเวลา / โปร", "Products › Pricing › Period / promo prices", "商品与价格 › 定价 › 时段价格/促销"],
        ["โปรลดราคาสินค้าที่เลือก", "A selected-item discount promo", "指定商品折扣促销"],
        ["คูปองท้ายบิล", "An end-of-bill coupon", "整单优惠券"],
        ["กันสต๊อก", "Hold stock", "保留库存"],
      ],
      answer: 0,
      explain: ["โปรในแคมเปญต้องให้พนักงานกดหรือเงื่อนไขครบ ถ้าอยากให้ลดเองใช้ราคาช่วงเวลา", "Campaign promos need staff action or conditions; automatic drops use period prices.", "活动促销需店员操作或满足条件；自动降价用时段价格。"],
    },
    {
      q: ["ทำไมควรติ๊ก \"ถ้าของแถมหมด ยังขายสินค้าหลักได้\"", "Why tick \"Still sell the main item if the gift runs out\"?", "为何要勾选「赠品用完仍可销售主商品」？"],
      choices: [
        ["เพื่อให้ได้ของแถม 2 ชิ้น", "To give two gifts", "为了送两件赠品"],
        ["เพื่อให้โปรหมดอายุเร็วขึ้น", "To end the promo sooner", "让促销更快结束"],
        ["เพื่อลดราคาสินค้าหลัก", "To discount the main item", "为主商品打折"],
        ["ไม่งั้นเมื่อของแถมหมด หน้าร้านจะชำระเงินไม่ได้จนกว่าจะเติมของ", "Otherwise the store can't check out once gifts run out", "否则赠品用完后门店将无法结账"],
      ],
      answer: 3,
      explain: ["ถ้าไม่ติ๊ก ของแถมหมดแล้วหน้าร้านจะชำระเงินบิลนั้นไม่ได้", "Without it, checkout is blocked when the gift is out of stock.", "不勾选时，赠品缺货会导致无法结账。"],
    },
    {
      q: ["ของแถมตั้งแบบ \"ได้ 1 ชิ้น\" และเรียงไว้หลายตัว หมายความว่าอย่างไร", "Gifts set to \"Get 1\" with several items listed in order. What does that mean?", "赠品设为「得 1 件」并排列了多个，代表什么？"],
      choices: [
        ["แถมทุกตัวพร้อมกัน", "All are given together", "全部同时赠送"],
        ["ลูกค้าต้องจ่ายเพิ่มสำหรับตัวที่สอง", "The customer pays for the second", "第二件需顾客付费"],
        ["ให้ตัวแรก ถ้าหมดใช้ตัวถัดไป และหน้าร้านเปลี่ยนได้", "Gives the first; if it's out, the next one — staff can switch", "先送第一个，缺货则用下一个，门店可更换"],
        ["สุ่มของแถมให้ลูกค้า", "A random gift is chosen", "随机赠送"],
      ],
      answer: 2,
      explain: ["\"ได้ 1 ชิ้น\" เรียงลำดับไว้ ตัวแรกหมดใช้ตัวถัดไป", "\"Get 1\" uses the list in order, falling back when one is out.", "「得 1 件」按顺序使用，缺货时换下一个。"],
    },
    {
      q: ["ตั้งโปรกับสินค้าที่ยังไม่เปิดขาย จะเกิดอะไรขึ้น", "You create a promo for an item that isn't enabled yet. What happens?", "为尚未开售的商品创建促销会怎样？"],
      choices: [
        ["โปรถูกบันทึกเป็นแบบร่าง ต้องเปิดขายสินค้าก่อน", "The promo is saved as a draft — enable the item first", "促销存为草稿，需先开售商品"],
        ["ระบบเปิดขายสินค้าให้อัตโนมัติ", "The item is enabled automatically", "系统自动开售商品"],
        ["โปรใช้ได้ทันที", "The promo works immediately", "促销立即可用"],
        ["ระบบลบสินค้านั้น", "The item is deleted", "系统删除该商品"],
      ],
      answer: 0,
      explain: ["สินค้ายังไม่เปิดขาย โปรเป็นแบบร่าง เปิดขายที่หน้าสินค้าและราคาก่อน", "With the item disabled, the promo stays a draft until you enable it.", "商品未开售时促销为草稿，需先在商品与价格页开售。"],
    },
    {
      q: ["คูปองท้ายบิลที่จำกัดกลุ่มลูกค้าหรือจำนวนต่อคน หน้าร้านต้องทำอะไรก่อนใช้", "For a coupon limited by customer group or per-person count, what must the store do first?", "限制顾客群或每人次数的优惠券，门店使用前须做什么？"],
      choices: [
        ["พิมพ์ใบเสร็จก่อน", "Print the receipt first", "先打印收据"],
        ["เลือกลูกค้าในบิลก่อน", "Select the customer on the bill", "先在单据中选择顾客"],
        ["ขออนุมัติจากผู้จัดการทุกครั้ง", "Get manager approval every time", "每次请经理批准"],
        ["ปิดโหมดแก้ไข", "Turn off edit mode", "关闭编辑模式"],
      ],
      answer: 1,
      explain: ["ระบบต้องรู้ว่าเป็นลูกค้าคนไหนจึงตรวจกลุ่ม/จำนวนต่อคนได้", "The system needs the customer to check group and per-person limits.", "系统需知道顾客身份才能核对群组和每人限制。"],
    },
  ],

  "promo-by-product": [
    {
      q: ["ลูกค้าถามว่า \"ตัวนี้มีโปรไหม\" วิธีตอบที่เร็วที่สุดในหน้าแคมเปญคืออะไร", "A customer asks \"Is there a promo on this?\" Fastest way on the Campaigns page?", "顾客问「这款有促销吗」，在活动页最快的方法？"],
      choices: [
        ["ไล่เปิดแคมเปญทีละอัน", "Open each campaign one by one", "逐个打开活动"],
        ["ดาวน์โหลด Excel ทั้งหมด", "Download all to Excel", "全部下载 Excel"],
        ["สลับเป็นมุมมอง \"ตามสินค้า\" แล้วพิมพ์ชื่อหรือ SKU", "Switch to \"By product\" view and type the name or SKU", "切换到「按商品」视图并输入名称或 SKU"],
        ["โทรถามฝ่ายการตลาด", "Call marketing", "打电话问市场部"],
      ],
      answer: 2,
      explain: ["มุมมองตามสินค้าแสดงโปรทุกตัวของสินค้านั้นในแถวเดียว", "The By-product view shows every promo of that item in one row.", "「按商品」视图在一行显示该商品的所有促销。"],
    },
    {
      q: ["อยู่หน้าสินค้าแล้วอยากรู้ว่าสินค้าตัวหนึ่งมีโปรอะไร ทางลัดคืออะไร", "On the Products page, what's the shortcut to see an item's promos?", "在商品页想知道某商品有哪些促销，捷径是？"],
      choices: [
        ["คลิกขวาที่แถว › \"ดูโปรที่สินค้านี้มีอยู่\"", "Right-click the row › \"View this product's promos\"", "右键该行 ›「查看此商品的促销」"],
        ["ดับเบิลคลิกรูปสินค้า", "Double-click the product image", "双击商品图片"],
        ["กดปุ่มนำเข้าราคา", "Press Import prices", "点击导入价格"],
        ["เปิดหน้าสต๊อก", "Open the Stock page", "打开库存页"],
      ],
      answer: 0,
      explain: ["คลิกขวาที่แถวจะพามาหน้ามุมมองตามสินค้าพร้อมค้นให้", "The right-click menu jumps to the By-product view with the search filled in.", "右键菜单会跳转到「按商品」视图并自动搜索。"],
    },
    {
      q: ["ตัวกรอง 🎀 \"เป็นของแถม\" ใช้ดูอะไร", "What does the 🎀 \"Is a gift\" filter show?", "🎀「作为赠品」筛选显示什么？"],
      choices: [
        ["สินค้าที่มีส่วนลดเป็น %", "Items with a % discount", "有百分比折扣的商品"],
        ["สินค้าที่ห่อของขวัญได้", "Items that can be gift-wrapped", "可礼品包装的商品"],
        ["สินค้าที่หมดอายุโปร", "Items with expired promos", "促销已过期的商品"],
        ["สินค้าที่ถูกแจกเป็นของแถมในโปรอื่น", "Items given away as gifts in other promos", "在其他促销中作为赠品的商品"],
      ],
      answer: 3,
      explain: ["🎀 คือสินค้านี้ถูกใช้เป็นของแถมในโปรอื่น", "🎀 means this item is a gift in another promo.", "🎀 表示该商品在其他促销中作为赠品。"],
    },
    {
      q: ["อยากแก้โปรที่เห็นในแถวสินค้า ทำอย่างไร", "How do you edit a promo shown in a product row?", "如何编辑商品行中显示的促销？"],
      choices: [
        ["ลบโปรแล้วสร้างใหม่", "Delete and recreate it", "删除后重新创建"],
        ["กดป้ายโปรนั้นเพื่อเปิดแก้ไขทีละขั้น", "Click that promo badge to edit it step by step", "点击该促销标签逐步编辑"],
        ["แก้ในหน้าสต๊อก", "Edit it on the Stock page", "在库存页编辑"],
        ["ต้องให้ผู้ดูแลระบบแก้เท่านั้น", "Only a system admin can", "只能由系统管理员修改"],
      ],
      answer: 1,
      explain: ["กดป้ายโปรในแถวเพื่อเปิดแก้ไขโปรนั้นได้ทันที", "Clicking a badge opens that promo for editing.", "点击标签即可打开该促销进行编辑。"],
    },
  ],

  "promo-usage": [
    {
      q: ["ข้อมูลในแท็บ \"วิเคราะห์การใช้งาน\" มาจากไหน", "Where does the \"Usage analytics\" tab get its data?", "「使用分析」标签的数据来自哪里？"],
      choices: [
        ["การประมาณของ AI", "AI estimates", "AI 估算"],
        ["ข้อมูลที่ฝ่ายการตลาดกรอกเอง", "Numbers typed in by marketing", "市场部手动填写"],
        ["บิลขายจริง", "Real sales bills", "真实销售单"],
        ["ยอดสต๊อกคงเหลือ", "Stock on hand", "库存结余"],
      ],
      answer: 2,
      explain: ["ดึงจากบิลจริง บอกจำนวนใช้ ส่วนลด และยอดขายที่เกิด", "It's pulled from real bills: uses, discounts and sales generated.", "数据来自真实单据：使用次数、折扣与带来的销售额。"],
    },
    {
      q: ["โปรหนึ่งมีส่วนลดรวมสูงมาก แต่ยอดขายที่เกิดน้อย ควรตีความอย่างไร", "A promo has a high total discount but low sales generated. How to read it?", "某促销折扣总额很高但带来的销售额很少，如何解读？"],
      choices: [
        ["อาจต้องทบทวนหรือปรับโปร", "The promo may need review or adjustment", "可能需要检讨或调整促销"],
        ["โปรนี้ได้ผลดีมาก", "The promo works very well", "该促销效果很好"],
        ["ระบบคำนวณผิดแน่นอน", "The system must be wrong", "系统肯定算错了"],
        ["ควรเพิ่มส่วนลดอีก", "Increase the discount further", "应进一步加大折扣"],
      ],
      answer: 0,
      explain: ["ลดไปมากแต่ขายได้น้อย แปลว่าโปรอาจไม่คุ้ม ควรทบทวน", "Big discounts with little sales suggest the promo may not pay off.", "折扣大但销售少，说明促销可能不划算，应检讨。"],
    },
    {
      q: ["อยากรู้ว่าพนักงานคนไหนใช้โปรบ่อยที่สุด ทำอย่างไร", "You want to know which staff use promos most. What do you do?", "想知道哪位员工最常使用促销，怎么做？"],
      choices: [
        ["เปิดมุมมองตามสินค้า", "Open the By-product view", "打开「按商品」视图"],
        ["ดูในหน้าสต๊อก", "Check the Stock page", "查看库存页"],
        ["ถามหัวหน้าสาขา", "Ask the branch manager", "询问店长"],
        ["เลือก \"แยกตาม\" พนักงาน", "Choose \"Group by\" staff", "选择「按员工」分组"],
      ],
      answer: 3,
      explain: ["แยกตามมิติได้: แคมเปญ สาขา แบรนด์ พนักงาน ช่วงเวลา", "You can break down by campaign, branch, brand, staff or time.", "可按活动、门店、品牌、员工或时段拆分。"],
    },
    {
      q: ["ไฟล์ Excel ที่ดาวน์โหลดจากแท็บนี้มีอะไร", "What's in the Excel file downloaded from this tab?", "从此标签下载的 Excel 包含什么？"],
      choices: [
        ["เฉพาะยอดรวมของเดือน", "Only the monthly total", "仅月度总额"],
        ["รายการใช้ทุกบิลตามตัวกรอง เช่น วันที่ เลขบิล แคมเปญ ส่วนลด ยอดสุทธิ", "Every use per bill under the filter: date, bill no., campaign, discount, net", "按筛选列出每单使用：日期、单号、活动、折扣、净额"],
        ["รายชื่อลูกค้าทั้งหมดในระบบ", "All customers in the system", "系统中所有顾客"],
        ["ต้นทุนสินค้าทุกตัว", "Every product's cost", "所有商品成本"],
      ],
      answer: 1,
      explain: ["ได้รายการใช้ทุกบิลตามตัวกรองที่ตั้งไว้", "It lists every bill-level use matching your filters.", "按筛选列出每单的使用记录。"],
    },
  ],

  // ───────────── สต๊อก ─────────────
  "stock-overview": [
    {
      q: ["ตัวเลข \"พร้อมขาย\" คิดอย่างไร", "How is \"Sellable\" calculated?", "「可售」如何计算？"],
      choices: [
        ["เท่ากับคงเหลือทั้งหมด", "Equal to all on-hand stock", "等于全部结余"],
        ["คงเหลือ บวกของระหว่างทาง", "On hand plus in transit", "结余加在途"],
        ["คงเหลือ หักจอง พักตรวจ และที่กันไว้", "On hand minus reserved, quarantined and held", "结余减去预订、待检与保留"],
        ["ยอดขายเฉลี่ยต่อวัน", "Average daily sales", "日均销量"],
      ],
      answer: 2,
      explain: ["พร้อมขาย = ของที่หน้าร้านขายได้จริง หลังหักจอง พักตรวจ และที่กันไว้", "Sellable is what the store can actually sell after reserved, quarantined and held stock.", "可售 = 扣除预订、待检、保留后门店实际可卖数量。"],
    },
    {
      q: ["แถบตรวจสมุดขึ้นสีแดง หมายความว่าอะไร", "The ledger check bar is red. What does it mean?", "账本核对栏显示红色，代表什么？"],
      choices: [
        ["มีบางรายการที่สมุดไม่ตรงกับยอดคงเหลือ ควรตรวจ", "Some entries don't match on-hand stock — investigate", "部分记录与结余不符，应检查"],
        ["สต๊อกหมดทุกสาขา", "Stock is out at every branch", "所有门店缺货"],
        ["ยอดขายวันนี้ต่ำ", "Today's sales are low", "今日销量低"],
        ["ระบบกำลังอัปเดต ไม่ต้องทำอะไร", "It's updating — nothing to do", "系统更新中，无需处理"],
      ],
      answer: 0,
      explain: ["เขียว = ตรงครบ · แดง = มีรายการไม่ตรง ควรตรวจและหาสาเหตุรายการ \"ไม่ระบุที่มา\"", "Green = all matched; red = mismatches to check, including unexplained entries.", "绿 = 全部一致；红 = 有不符，需检查包括「来源不明」的记录。"],
    },
    {
      q: ["อยากดูกราฟเข้า-ออกเฉพาะการเคลื่อนไหวจริง ไม่รวมการปรับยอด ทำอย่างไร", "To see only real in/out movement without adjustments in the chart, what do you do?", "想在图表中只看实际出入库、不含调整，怎么做？"],
      choices: [
        ["เลือกช่วง 90 วัน", "Pick the 90-day range", "选择 90 天"],
        ["ดาวน์โหลด Excel แล้วลบเอง", "Download Excel and delete them yourself", "下载 Excel 自行删除"],
        ["เปลี่ยนไปแท็บรายสาขา", "Switch to the By-branch tab", "切换到「按门店」标签"],
        ["ติ๊ก \"ไม่รวมการปรับยอด\"", "Tick \"Exclude adjustments\"", "勾选「不含调整」"],
      ],
      answer: 3,
      explain: ["ติ๊ก \"ไม่รวมการปรับยอด\" กราฟจะเหลือเฉพาะการเข้า-ออกจริง", "Ticking \"Exclude adjustments\" leaves only real movements.", "勾选「不含调整」后只显示实际出入库。"],
    },
    {
      q: ["แชร์ลิงก์ภาพนิ่งหน้าภาพรวมสต๊อกให้หัวหน้า ข้อมูลอะไรจะไม่แสดง", "When sharing a snapshot link of the stock overview, what is hidden?", "分享库存概览快照链接时，哪些数据不显示？"],
      choices: [
        ["ยอดคงเหลือ", "On-hand quantities", "结余数量"],
        ["มูลค่าต้นทุน", "Cost value", "成本金额"],
        ["ชื่อสาขา", "Branch names", "门店名称"],
        ["กราฟเข้า-ออก", "The in/out chart", "出入库图表"],
      ],
      answer: 1,
      explain: ["ลิงก์ภาพนิ่งไม่แสดงมูลค่าต้นทุน", "Snapshot links don't show cost value.", "快照链接不显示成本金额。"],
    },
    {
      q: ["ในส่วน \"แยกประเภท\" กดประเภท เช่น \"โอนออก\" จะเกิดอะไรขึ้น", "In the \"By type\" breakdown, what happens when you click a type such as \"Transfer out\"?", "在「按类型」中点击如「调出」的类型会怎样？"],
      choices: [
        ["เปิดสมุดเข้า-ออกที่กรองเฉพาะประเภทนั้น", "Opens the ledger filtered to that type", "打开只筛选该类型的出入库账"],
        ["สร้างใบโอนใหม่", "Creates a new transfer", "新建调拨单"],
        ["ลบรายการประเภทนั้น", "Deletes entries of that type", "删除该类型的记录"],
        ["ดาวน์โหลดไฟล์ทันที", "Downloads a file immediately", "立即下载文件"],
      ],
      answer: 0,
      explain: ["กดประเภทแล้วพาไปสมุดที่กรองประเภทนั้นให้", "Clicking a type opens the ledger pre-filtered.", "点击类型会打开已筛选的账本。"],
    },
  ],

  "stock-products-sn": [
    {
      q: ["ตัวกรอง \"SN ไม่เท่ายอด\" หมายความว่าอะไร", "What does the \"SN ≠ qty\" filter mean?", "「SN 与数量不符」筛选代表什么？"],
      choices: [
        ["สินค้าที่ไม่มี SN", "Items without serials", "无 SN 的商品"],
        ["สินค้าที่ขายหมดแล้ว", "Sold-out items", "已售罄商品"],
        ["ยอดในระบบไม่ตรงกับจำนวน SN ที่อยู่ในสาขา ควรนับ/สแกนให้ครบ", "System quantity differs from serials in the branch — count/scan", "系统数量与门店 SN 数不符，应盘点/扫描"],
        ["สินค้าที่มีราคาผิด", "Items with wrong prices", "价格错误的商品"],
      ],
      answer: 2,
      explain: ["ยอดกับจำนวน SN ไม่ตรงกัน ควรนับหรือสแกนให้ครบ", "Quantity and serial count differ; count or scan to fix.", "数量与 SN 数不一致，应盘点或扫描。"],
    },
    {
      q: ["ในตารางรายสาขาของสินค้า ปุ่ม \"ขอโอนจากสาขานี้\" ทำอะไร", "In a product's by-branch table, what does \"Request transfer from this branch\" do?", "在商品的按门店表中，「从此门店申请调拨」做什么？"],
      choices: [
        ["โอนสินค้าทันทีโดยไม่ต้องอนุมัติ", "Moves stock instantly without approval", "无需审批立即调拨"],
        ["เปิดใบขอโอนให้เลย", "Opens a transfer request for you", "直接打开调拨申请单"],
        ["ลบสต๊อกของสาขานั้น", "Removes that branch's stock", "删除该门店库存"],
        ["พิมพ์ใบนับ", "Prints a count sheet", "打印盘点单"],
      ],
      answer: 1,
      explain: ["ปุ่มนี้เปิดใบขอโอนจากสาขานั้นให้ทันที", "It opens a transfer request from that branch.", "该按钮直接打开从该门店的调拨申请。"],
    },
    {
      q: ["ในรายการ SN กดแถวที่มีเลขบิลจะเห็นอะไร", "In the serial list, clicking a row with a bill number shows what?", "在 SN 列表中点击带单号的行会看到什么？"],
      choices: [
        ["ใบนับสต๊อก", "A count sheet", "盘点单"],
        ["ราคาต้นทุน", "Cost price", "成本价"],
        ["หน้าตั้งโปร", "The promo setup page", "促销设置页"],
        ["รายละเอียดบิลเต็ม", "The full bill details", "完整单据详情"],
      ],
      answer: 3,
      explain: ["กดแถวที่มีเลขบิลเปิดรายละเอียดบิลเต็ม ส่วนกดตัว SN ดูเส้นทางของชิ้นนั้น", "A row with a bill opens full bill details; clicking the SN shows its journey.", "点带单号的行打开完整单据；点 SN 则显示其流转路径。"],
    },
    {
      q: ["ช่องค้นหาเหนือตารางรายการ SN ค้นอะไรได้บ้าง", "What can the search box above the serial list find?", "SN 列表上方的搜索框可以搜什么？"],
      choices: [
        ["ทั้ง SN และเลขบิล", "Both serials and bill numbers", "SN 和单号均可"],
        ["เฉพาะชื่อพนักงาน", "Only staff names", "仅员工姓名"],
        ["เฉพาะชื่อสาขา", "Only branch names", "仅门店名称"],
        ["เฉพาะราคา", "Only prices", "仅价格"],
      ],
      answer: 0,
      explain: ["ค้นได้ทั้ง SN และเลขบิล", "It searches both serials and bill numbers.", "可同时搜索 SN 和单号。"],
    },
  ],

  "stock-trace-sn": [
    {
      q: ["ลูกค้านำเครื่องมาเคลม อยากรู้ว่าชิ้นนี้ขายไปบิลไหนและผ่านสาขาไหนมา ควรใช้อะไร", "A customer brings a unit for a claim. To see which bill sold it and where it's been, use what?", "顾客拿机器来保修，想知道它由哪张单售出、经过哪些门店，应使用什么？"],
      choices: [
        ["รายงานยอดขายรายเดือน", "The monthly sales report", "月度销售报表"],
        ["ตั้งราคาช่วงเวลา", "Period prices", "时段价格"],
        ["ตามรอย SN — ยิงบาร์โค้ดหรือพิมพ์ SN", "Trace SN — scan or type the serial", "SN 追踪 — 扫码或输入 SN"],
        ["หน้าคำแนะนำเติมของ", "The restock advice page", "补货建议页"],
      ],
      answer: 2,
      explain: ["ตามรอย SN เรียงทุกการรับเข้า โอน ขาย คืน ของชิ้นนั้นเป็นไทม์ไลน์", "Trace SN lays out every receipt, transfer, sale and return as a timeline.", "SN 追踪以时间线列出该件的入库、调拨、销售与退货。"],
    },
    {
      q: ["ระบบขึ้นคำเตือนในเส้นทางของ SN ว่าสถานะ POS กับคลังกลางไม่ตรงกัน หมายความว่าอะไร", "The trace shows a warning that POS and the central warehouse disagree. What does it mean?", "追踪显示 POS 与中央仓库状态不一致的警告，代表什么？"],
      choices: [
        ["SN ปลอม ต้องทิ้งสินค้า", "The serial is fake — discard the item", "SN 是假的，需丢弃商品"],
        ["POS กับคลังกลาง (JST) เห็นสถานะไม่ตรงกัน และระบบบอกว่าควรทำอะไร", "POS and JST see different statuses; the system says what to do", "POS 与 JST 状态不一致，系统会提示该怎么做"],
        ["ต้องรีสตาร์ทเครื่อง", "Restart the device", "需重启设备"],
        ["ไม่มีความหมาย ปล่อยไว้ได้", "It means nothing — ignore it", "没有意义，可忽略"],
      ],
      answer: 1,
      explain: ["คำเตือนบอกว่า POS กับ JST ไม่ตรงกัน พร้อมแนะนำสิ่งที่ควรทำ", "It flags a POS/JST mismatch with a suggested action.", "警告提示 POS 与 JST 不一致，并给出建议操作。"],
    },
    {
      q: ["อยู่หน้าสต๊อกอยู่แล้ว อยากตามรอย SN โดยไม่เปลี่ยนหน้า ทำอย่างไร", "You're already on the Stock page. How do you trace an SN without leaving it?", "已在库存页，想不换页追踪 SN，怎么做？"],
      choices: [
        ["พิมพ์ SN ในช่อง \"ตามรอย SN\" มุมขวาบนแล้ว Enter", "Type the SN in the \"Trace SN\" box at top right and press Enter", "在右上角「SN 追踪」框输入 SN 并回车"],
        ["ดาวน์โหลด Excel แล้วค้น", "Download Excel and search", "下载 Excel 再搜索"],
        ["เปิดหน้าแคมเปญ", "Open Campaigns", "打开活动页"],
        ["ทำไม่ได้ ต้องไปหน้าตามรอยเท่านั้น", "You can't — only on the trace page", "不行，只能去追踪页"],
      ],
      answer: 0,
      explain: ["หน้าสต๊อกมีช่องตามรอย SN เปิดแผงตามรอยด้านขวา เชื่อม สาขา → สินค้า → SN", "The Stock page's trace box opens a side panel linking branch → product → SN.", "库存页的追踪框会打开侧栏，联通门店 → 商品 → SN。"],
    },
    {
      q: ["อยากให้ทีมอื่นเห็นข้อมูล SN หน้าเดียวกับเรา ควรทำอย่างไร", "You want another team to see the same SN page. What do you do?", "想让其他团队看到同一 SN 页面，怎么做？"],
      choices: [
        ["พิมพ์ป้ายส่งไป", "Print a label and send it", "打印标签寄过去"],
        ["ถ่ายภาพหน้าจอทุกขั้น", "Screenshot every step", "逐步截图"],
        ["สร้างใบนับ SN", "Create an SN count", "创建 SN 盘点单"],
        ["กด \"แชร์ลิงก์\" ส่งให้ทีม", "Press \"Share link\" and send it", "点击「分享链接」发给团队"],
      ],
      answer: 3,
      explain: ["แชร์ลิงก์ SN ให้ทีมอื่นเปิดดูหน้าเดียวกันได้ทันที", "A shared SN link opens the same page for others.", "分享 SN 链接，他人即可打开同一页面。"],
    },
  ],

  "stock-count-sheet": [
    {
      q: ["สินค้าตัวหนึ่ง \"SN ไม่เท่ายอด\" ในสาขาเดียว ควรทำอย่างไร", "One item shows \"SN ≠ qty\" at one branch. What should you do?", "某商品在一家门店显示「SN 与数量不符」，应怎么做？"],
      choices: [
        ["นับสต๊อกทั้งร้านใหม่หมด", "Recount the whole store", "整店重新盘点"],
        ["นับเจาะจุดเฉพาะสินค้านั้นในสาขานั้น ด้วยใบนับ", "Spot-count just that item at that branch with a count sheet", "用盘点单只针对该门店该商品盘点"],
        ["ปรับยอดให้ตรงทันทีโดยไม่นับ", "Adjust stock to match without counting", "不盘点直接调整"],
        ["ระงับขายทุกสาขา", "Block sales everywhere", "所有门店禁售"],
      ],
      answer: 1,
      explain: ["ไม่ต้องนับทั้งร้าน นับเฉพาะสินค้านั้นในสาขานั้นก็พอ", "No need to count the whole store — just that item at that branch.", "无需整店盘点，只盘该门店该商品即可。"],
    },
    {
      q: ["ก่อนกดสร้างใบนับ SN ต้องเลือกอะไรก่อน", "What must be selected before creating an SN count?", "创建 SN 盘点单前必须先选择什么？"],
      choices: [
        ["สาขาที่จะนับ", "The branch to count", "要盘点的门店"],
        ["ช่วงวันที่ 90 วัน", "A 90-day range", "90 天日期范围"],
        ["พนักงานที่จะนับ", "The staff who will count", "负责盘点的员工"],
        ["ราคาสินค้า", "The product price", "商品价格"],
      ],
      answer: 0,
      explain: ["ต้องเลือกสาขาก่อน (กด \"ดู SN สาขานี้\" หรือเลือกที่ตัวกรองด้านบน)", "A branch must be chosen first (via \"View this branch's SN\" or the top filter).", "需先选门店（点「查看此门店 SN」或在上方筛选）。"],
    },
    {
      q: ["ใบนับ SN ที่ระบบสร้างเป็นแบบ \"ปิดตา\" หมายความว่าอะไร", "The SN count is \"blind\". What does that mean?", "系统创建的 SN 盘点单是「盲盘」，代表什么？"],
      choices: [
        ["ไม่ต้องสแกน แค่ติ๊ก", "No scanning, just ticking", "无需扫描，只需勾选"],
        ["นับได้เฉพาะตอนกลางคืน", "Counting only at night", "只能在夜间盘点"],
        ["ผู้นับไม่เห็นยอดในระบบ", "Counters can't see the system quantity", "盘点人看不到系统数量"],
        ["ไม่บันทึกผลนับ", "Results aren't saved", "不保存盘点结果"],
      ],
      answer: 2,
      explain: ["ปิดตาเพื่อให้นับตามของจริง ไม่ถูกตัวเลขในระบบชี้นำ", "Blind counting keeps counters from being biased by system numbers.", "盲盘使盘点不受系统数字影响。"],
    },
    {
      q: ["หลังสร้างใบนับ SN แล้ว พนักงานไปนับที่ไหน", "After an SN count is created, where do staff do the counting?", "创建 SN 盘点单后，员工到哪里盘点？"],
      choices: [
        ["หน้าตั้งราคา", "The pricing page", "定价页"],
        ["หน้าแคมเปญ", "The campaigns page", "活动页"],
        ["บนกระดาษเท่านั้น", "On paper only", "只能在纸上"],
        ["หน้าร้าน › นับสต๊อก แล้วสแกน SN ทีละกล่อง", "POS › Stock count, scanning each box's SN", "门店 › 库存盘点，逐箱扫描 SN"],
      ],
      answer: 3,
      explain: ["พนักงานไปที่หน้าร้าน › นับสต๊อก แล้วสแกน SN", "Staff go to POS › Stock count and scan serials.", "员工到门店 › 库存盘点扫描 SN。"],
    },
    {
      q: ["นับเสร็จแล้ว ยอดสต๊อกจะถูกปรับอย่างไร", "After the count, how is stock adjusted?", "盘点完成后库存如何调整？"],
      choices: [
        ["ปรับตามขั้นตอนอนุมัติของการนับ และตามดูได้ในสมุดเข้า-ออก", "Through the count approval flow, visible in the ledger", "按盘点审批流程调整，可在出入库账查看"],
        ["ไม่ถูกปรับ ต้องแก้มือ", "It isn't — fix it by hand", "不会调整，需手动修改"],
        ["ปรับทันทีโดยไม่มีบันทึก", "Instantly, with no record", "立即调整且无记录"],
        ["รอปิดงวดสิ้นปี", "At year-end closing", "等年底结账"],
      ],
      answer: 0,
      explain: ["ผลนับปรับยอดผ่านการอนุมัติ และมีบันทึกในสมุดเข้า-ออก", "Results adjust stock via approval and are recorded in the ledger.", "盘点结果经审批调整，并记录在出入库账中。"],
    },
  ],

  "stock-advice": [
    {
      q: ["คำแนะนำเติมของคำนวณจากอะไร", "What is restock advice based on?", "补货建议基于什么计算？"],
      choices: [
        ["ยอดขายเฉลี่ย 30 วันล่าสุด (ขาย − คืน)", "Average sales over the last 30 days (sales − returns)", "近 30 天平均销量（销售 − 退货）"],
        ["ราคาขายของคู่แข่ง", "Competitor prices", "竞争对手价格"],
        ["ความเห็นของผู้จัดการ", "The manager's opinion", "经理的意见"],
        ["ยอดขายปีที่แล้ว", "Last year's sales", "去年销量"],
      ],
      answer: 0,
      explain: ["ระบบใช้ยอดขายเฉลี่ย 30 วันล่าสุด หักคืนแล้ว", "It uses the last 30 days' average net of returns.", "使用近 30 天扣除退货后的平均销量。"],
    },
    {
      q: ["ในส่วน \"แนะนำเติมของ\" ถ้าไม่มีสาขาไหนเหลือพอให้โอน ควรกดอะไร", "In Restock, if no branch has enough to transfer, what do you press?", "在「补货建议」中若没有门店库存足够调拨，应点什么？"],
      choices: [
        ["ขอโอน", "Request transfer", "申请调拨"],
        ["สร้างใบนับ", "Create count", "创建盘点单"],
        ["สร้างงานสั่งเข้า", "Create purchase task", "创建进货任务"],
        ["ดู/ตั้งโปร", "View/set promo", "查看/设置促销"],
      ],
      answer: 2,
      explain: ["ไม่มีสาขาเหลือพอ ให้สร้างงานสั่งเข้าแทนการขอโอน", "If no branch has surplus, create a purchase task instead.", "无门店有余量时，改为创建进货任务。"],
    },
    {
      q: ["สินค้าค้างทุกสาขา ระบบแนะนำให้ทำอะไร", "An item is slow-moving at every branch. What does the system suggest?", "某商品在所有门店都滞销，系统建议什么？"],
      choices: [
        ["โอนไปสาขาอื่น", "Transfer it to another branch", "调往其他门店"],
        ["ปรับยอดเป็น 0", "Adjust stock to 0", "库存调为 0"],
        ["สร้างงานสั่งเข้าเพิ่ม", "Order more", "追加进货"],
        ["กด \"ดู/ตั้งโปร\" ไปหน้าแคมเปญเพื่อระบายสต๊อก", "Use \"View/set promo\" to clear stock via a campaign", "点「查看/设置促销」到活动页清库存"],
      ],
      answer: 3,
      explain: ["ค้างทุกสาขาโอนไปไหนก็ไม่ช่วย ระบบแนะนำทำโปรระบายสต๊อก", "When it's slow everywhere, transfers won't help — a promo is suggested.", "各店都滞销时调拨无效，系统建议做促销清库存。"],
    },
    {
      q: ["ความผิดปกติ เช่น ยอดติดลบ อยากมอบให้คนรับผิดชอบตามต่อ ควรกดอะไร", "For an anomaly like negative stock, how do you hand it to someone to follow up?", "对负库存等异常，想交给负责人跟进，应点什么？"],
      choices: [
        ["ขอโอน", "Request transfer", "申请调拨"],
        ["สร้างงาน (ไปอยู่ใน งานของฉัน ของผู้รับผิดชอบ)", "Create task (goes to the assignee's My tasks)", "创建任务（进入负责人的「我的任务」）"],
        ["ดาวน์โหลด Excel", "Download Excel", "下载 Excel"],
        ["ไม่ต้องทำอะไร ระบบแก้เอง", "Nothing — it self-corrects", "无需处理，系统自动修复"],
      ],
      answer: 1,
      explain: ["กด \"สร้างงาน\" มอบให้ผู้รับผิดชอบตามต่อในหน้างานของฉัน หรือ \"สร้างใบนับ\" เพื่อนับเจาะจุด", "\"Create task\" assigns follow-up in My tasks; or \"Create count\" for a spot count.", "「创建任务」交给负责人在「我的任务」跟进；或「创建盘点单」做定点盘点。"],
    },
  ],

  "stock-cost-import": [
    {
      q: ["ต้นทุนที่นำเข้าเป็นราคาแบบไหน", "What kind of figure is the imported cost?", "导入的成本是哪种价格？"],
      choices: [
        ["ราคาขายรวม VAT", "Selling price incl. VAT", "含增值税售价"],
        ["ราคาโปร", "Promo price", "促销价"],
        ["ราคาก่อน VAT ต่อชิ้น", "Per-unit price before VAT", "不含增值税的单件价格"],
        ["ราคาต่อกล่องรวมค่าส่ง", "Per-box price incl. shipping", "含运费的每箱价格"],
      ],
      answer: 2,
      explain: ["ต้นทุน = ราคาก่อน VAT ต่อชิ้น ใช้คิดมูลค่าสต๊อกและกำไรขั้นต้น", "Cost is the per-unit pre-VAT price, used for stock value and gross profit.", "成本 = 不含税单件价，用于计算库存价值与毛利。"],
    },
    {
      q: ["ถ้าต้นทุนไม่อัปเดต จะกระทบอะไร", "If costs aren't kept up to date, what is affected?", "若成本未更新，会影响什么？"],
      choices: [
        ["หน้าร้านขายไม่ได้", "The store can't sell", "门店无法销售"],
        ["มูลค่าสต๊อกและกำไรที่เห็นในรายงานจะเพี้ยน", "Stock value and profit in reports will be off", "报表中的库存价值和利润会失真"],
        ["ราคาขายเปลี่ยนเอง", "Selling prices change by themselves", "售价自动变化"],
        ["SN หาย", "Serials disappear", "SN 丢失"],
      ],
      answer: 1,
      explain: ["ต้นทุนใช้คิดมูลค่าสต๊อกและกำไร ไม่อัปเดตแล้วตัวเลขจะเพี้ยน", "Cost drives stock value and profit, so stale costs distort them.", "成本决定库存价值与利润，不更新会失真。"],
    },
    {
      q: ["ในแม่แบบ แถวที่ช่อง \"ต้นทุนใหม่\" เว้นว่างจะเป็นอย่างไร", "In the template, what happens to rows with a blank \"New cost\"?", "模板中「新成本」留空的行会怎样？"],
      choices: [
        ["ไม่ถูกแก้", "They aren't changed", "不会被修改"],
        ["ต้นทุนกลายเป็น 0", "Cost becomes 0", "成本变为 0"],
        ["ทั้งไฟล์นำเข้าไม่ได้", "The whole file fails", "整个文件无法导入"],
        ["ระบบใช้ราคาขายแทน", "Selling price is used instead", "系统改用售价"],
      ],
      answer: 0,
      explain: ["แถวที่เว้นว่างจะไม่ถูกแก้ กรอกเฉพาะตัวที่ต้องการเปลี่ยน", "Blank rows are left untouched; fill only what changes.", "留空的行不变，只填需要修改的。"],
    },
    {
      q: ["ขั้นตรวจก่อนบันทึก ระบบเตือนเมื่อไร", "At the review step, when does the system warn you?", "保存前检查时，系统何时发出警告？"],
      choices: [
        ["ทุกแถวเสมอ", "On every row", "每一行都会"],
        ["เฉพาะเมื่อต้นทุนลดลง", "Only when cost decreases", "仅在成本下降时"],
        ["ไม่มีการเตือน", "Never", "不会警告"],
        ["เมื่อเปลี่ยนแรง ≥50% · SKU ไม่พบ · ค่าไม่ถูกต้อง", "On changes ≥50%, unknown SKUs or invalid values", "变动 ≥50%、SKU 未找到或数值无效时"],
      ],
      answer: 3,
      explain: ["ระบบเตือนเมื่อเปลี่ยนแรง ≥50% หา SKU ไม่พบ หรือค่าไม่ถูกต้อง", "It warns on ≥50% changes, unknown SKUs and invalid values.", "变动 ≥50%、SKU 未找到或数值无效时警告。"],
    },
    {
      q: ["นำเข้าต้นทุนผิดทั้งไฟล์ แก้อย่างไร", "You imported a whole file of wrong costs. How do you fix it?", "整份文件导入了错误成本，如何处理？"],
      choices: [
        ["แก้ในหน้าตั้งราคา", "Fix it on the pricing page", "在定价页修改"],
        ["รอรอบนำเข้าถัดไป", "Wait for the next import", "等下次导入"],
        ["แท็บ \"ประวัติ / ย้อนกลับ\" แล้วย้อนกลับทั้งชุด", "Use the \"History / rollback\" tab to roll back the batch", "在「历史/撤销」标签整批撤销"],
        ["ลบสินค้าแล้วสร้างใหม่", "Delete and recreate the products", "删除商品后重建"],
      ],
      answer: 2,
      explain: ["ทุกชุดที่นำเข้าเก็บในประวัติ ย้อนกลับทั้งชุดได้", "Every import batch is kept in history and can be rolled back.", "每批导入都有记录，可整批撤销。"],
    },
  ],

  "stock-ledger": [
    {
      q: ["สมุดเข้า-ออกสต๊อกบันทึกรายการอย่างไร", "How are entries recorded in the stock ledger?", "库存出入库账如何记录？"],
      choices: [
        ["พนักงานต้องกรอกเองทุกครั้ง", "Staff type each one in", "员工每次手动填写"],
        ["บันทึกอัตโนมัติทุกการเปลี่ยนยอด เช่น ขาย คืน โอน นับ ปรับยอด", "Automatically for every change: sales, returns, transfers, counts, adjustments", "每次库存变动自动记录：销售、退货、调拨、盘点、调整"],
        ["บันทึกเฉพาะการขาย", "Only sales are recorded", "只记录销售"],
        ["บันทึกสัปดาห์ละครั้ง", "Once a week", "每周记录一次"],
      ],
      answer: 1,
      explain: ["ทุกการเปลี่ยนยอดลงสมุดอัตโนมัติ จึงตอบได้เสมอว่าของหายไปไหน", "Every change is logged automatically, so you can always explain where stock went.", "每次变动自动记录，可随时查明库存去向。"],
    },
    {
      q: ["ในสมุด จำนวนที่ขึ้นเครื่องหมาย − (สีแดง) หมายความว่าอะไร", "In the ledger, what does a − (red) quantity mean?", "账本中带 −（红色）的数量代表什么？"],
      choices: [
        ["ของเข้า", "Stock in", "入库"],
        ["ข้อผิดพลาดของระบบ", "A system error", "系统错误"],
        ["สินค้าที่ถูกระงับขาย", "A blocked product", "被禁售的商品"],
        ["ของออก", "Stock out", "出库"],
      ],
      answer: 3,
      explain: ["+ = เข้า (เขียว) · − = ออก (แดง)", "+ = in (green); − = out (red).", "+ = 入库（绿）；− = 出库（红）。"],
    },
    {
      q: ["อยากหาทุกรายการของใบโอนใบหนึ่งในสมุด ทำอย่างไร", "How do you find every entry of one transfer document in the ledger?", "如何在账本中找出某张调拨单的所有记录？"],
      choices: [
        ["พิมพ์เลขใบโอนในช่องค้นหา", "Type the transfer number in the search box", "在搜索框输入调拨单号"],
        ["ดาวน์โหลดทั้งปีแล้วหาเอง", "Download the whole year and look", "下载全年数据自己找"],
        ["ไปหน้าคำแนะนำ", "Go to the advice page", "前往建议页"],
        ["ค้นด้วยเลขบัตรประชาชนลูกค้า", "Search by customer ID number", "按顾客身份证号搜索"],
      ],
      answer: 0,
      explain: ["ช่องค้นหาค้นได้ทั้ง SKU ชื่อ และเลขเอกสาร (เลขบิล เลขใบโอน)", "Search covers SKU, name and document numbers (bill, transfer).", "搜索支持 SKU、名称及单据号（销售单、调拨单）。"],
    },
    {
      q: ["ทำไม \"คงเหลือหลังรายการ\" ในสมุดจึงตรงกับยอดคงเหลือจริงเสมอ", "Why does \"Balance after entry\" always match the real on-hand stock?", "为何「该笔后结余」总与实际结余一致？"],
      choices: [
        ["เพราะพนักงานตรวจทุกวัน", "Staff check it daily", "因为员工每天核对"],
        ["เพราะดึงจากไฟล์ Excel", "It's pulled from Excel", "因为取自 Excel"],
        ["เพราะคำนวณย้อนจากยอดจริงปัจจุบัน", "It's calculated backwards from the current real balance", "因为从当前实际结余倒推计算"],
        ["เพราะปัดเศษให้ตรง", "It's rounded to match", "因为四舍五入凑整"],
      ],
      answer: 2,
      explain: ["ยอดหลังรายการคำนวณย้อนจากยอดจริงปัจจุบัน จึงตรงเสมอ", "It's computed backwards from the current actual balance.", "从当前实际结余倒推计算，因此始终一致。"],
    },
    {
      q: ["กดชื่อสินค้าในสมุดจะเห็นอะไร", "Clicking a product name in the ledger shows what?", "在账本中点击商品名称会看到什么？"],
      choices: [
        ["หน้าตั้งราคาของสินค้านั้น", "That product's pricing page", "该商品的定价页"],
        ["สมุดเฉพาะสินค้านั้นพร้อมกราฟยอดคงเหลือ 60 วัน", "That product's own ledger with a 60-day balance chart", "该商品专属账本及 60 天结余图"],
        ["รายชื่อลูกค้าที่ซื้อ", "Customers who bought it", "购买过的顾客名单"],
        ["หน้าสร้างโปร", "The promo creation page", "促销创建页"],
      ],
      answer: 1,
      explain: ["กดชื่อสินค้าเปิดสมุดเฉพาะสินค้านั้นพร้อมกราฟ 60 วัน ส่วนกดเลขเอกสารเปิดบิล/ใบโอน", "The product name opens its ledger with a 60-day chart; the doc number opens the bill/transfer.", "点商品名打开其账本及 60 天图；点单号打开单据/调拨单。"],
    },
  ],
};
