import type { QuizBank } from "./types";

// ข้อสอบมาตรฐาน (ดูรูปแบบใน ./types.ts)
// หมวด สินค้า & ราคา · โปรโมชั่น · สต๊อก
const BASE: QuizBank = {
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
      q: ["ในมุมมอง \"แผนผัง\" กลุ่มของแถม \"เลือกได้ 1 ตัว\" มีของแถม #1 และ #2 (เส้นประ) หมายความว่าอย่างไร", "In the \"Map\" view a \"Pick 1\" gift group shows gift #1 and #2 (dashed). What does it mean?", "「关系图」中「任选1件」赠品组有 #1 和 #2（虚线），代表什么？"],
      choices: [
        ["ลูกค้าได้ทั้ง #1 และ #2", "The customer gets both #1 and #2", "顾客同时获得 #1 和 #2"],
        ["ลูกค้าได้ 1 ตัว — ระบบให้ #1 ก่อน ถ้า #1 หมดจึงใช้ #2 ที่เป็นตัวสำรอง", "The customer gets one — #1 first, and #2 is the backup if #1 is out", "顾客得1件 — 先给 #1，#1 缺货时用备选 #2"],
        ["#2 คือของแถมที่ถูกยกเลิกแล้ว", "#2 is a cancelled gift", "#2 是已取消的赠品"],
        ["#2 แถมเฉพาะลูกค้า VIP", "#2 is for VIP customers only", "#2 仅限 VIP"],
      ],
      answer: 1,
      explain: ["กลุ่มเลือกได้ = ได้ 1 ตัว ลำดับคือลำดับสำรอง (เส้นประ = ตัวสำรอง) หน้าร้านกดเปลี่ยนได้", "A pick group gives one item; the order is the fallback order (dashed = backup); the store can switch.", "任选组只给1件，顺序即备选顺序（虚线=备选），门店可更换。"],
    },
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
    { q: ["การ์ด \"ส่วนลดรวม\" ขึ้น ▲35% อยากรู้ว่ามาจากบิลไหนและสาขาไหนดันขึ้น ทำอย่างไร", "The \"Total discount\" card shows ▲35%. How do you find which bills and branch drove it?", "「优惠总额」显示 ▲35%，如何找出是哪些单据和门店带动的？"], choices: [["ดาวน์โหลด Excel แล้วนั่งหาเอง", "Download Excel and search manually", "下载 Excel 手动查找"], ["กดการ์ดเพื่อดูบิลจริง แล้วเลือก \"แยกตาม\" สาขา — แท่งจางคือช่วงก่อน กดแท่งสาขาที่โตเพื่อดูบิลและกรองทั้งหน้า", "Click the card for the real bills, then break down by branch — faint bars are the previous period; click the growing branch to see its bills and filter the page", "点卡片看真实单据，再按门店拆分 — 浅色为上期，点增长的门店查看单据并筛选整页"], ["รอสิ้นเดือนดูรายงาน", "Wait for the month-end report", "等月底报表"], ["ปิดโปรทันที", "Turn the promo off right away", "立即关闭促销"]], answer: 1, explain: ["▲▼ เทียบกับช่วงก่อนหน้าที่ยาวเท่ากัน ทุกตัวเลข/แท่งกดดูบิลที่มาได้ และกรองทั้งหน้าได้", "▲▼ compares with the previous period of equal length; every number/bar opens its bills and can filter the page.", "▲▼ 与等长上期对比，每个数字/条都可查看单据并筛选整页。"] },
    { q: ["กำลังแก้โปร \"ลด 20 บาท\" อยู่ อยากรู้ว่าใช้ไปแล้วกี่ครั้ง สาขาไหนใช้เยอะ ก่อนตัดสินใจเพิ่มจำนวนสิทธิ์ ทำอย่างไรเร็วที่สุด", "You're editing a \"20 THB off\" promo and want its uses by branch before raising the quota. Fastest way?", "正在编辑「减 20 泰铢」促销，想在提高名额前看使用次数与门店，最快怎么做？"], choices: [["ปิดลิ้นชักแล้วไปหาในแท็บวิเคราะห์", "Close the drawer and search in the analytics tab", "关闭面板去分析页查找"], ["กดปุ่ม \"วิเคราะห์การใช้งาน\" ที่หัวลิ้นชักแก้โปร — รายงานเปิดซ้อน ปิดแล้วแก้ต่อได้", "Press \"Usage analytics\" in the edit drawer header — the report opens on top; close it to keep editing", "点击编辑面板顶部「使用分析」— 报表叠加打开，关闭后继续编辑"], ["ดาวน์โหลด Excel ทั้งหมด", "Download the full Excel", "下载全部 Excel"], ["ถามหน้าร้าน", "Ask the stores", "询问门店"]], answer: 1, explain: ["รายงานล็อกเฉพาะโปรนี้ แยกสาขา/แบรนด์/พนักงาน/เวลา และไม่ทำให้สิ่งที่แก้ค้างหาย", "The report is locked to this promo with breakdowns, and your unsaved edits stay.", "报表锁定该促销并按维度拆分，未保存的修改不会丢失。"] },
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
      explain: ["แยกตามมิติได้: โปร สาขา แบรนด์ พนักงาน วันในสัปดาห์ ชั่วโมง — กดแถวพนักงานเพื่อดูบิลของคนนั้น", "Break down by promo, branch, brand, staff, weekday or hour — click a staff row to see their bills.", "可按促销、门店、品牌、员工、星期、小时拆分 — 点击员工行查看其单据。"],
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
      q: ["สินค้าขึ้นสถานะ \"ควรโอนช่วย\" ควรทำอะไร", "A product shows \"Transfer\". What should you do?", "商品显示「建议调拨」，应怎么做？"],
      choices: [
        ["สั่งซื้อจากซัพพลายเออร์ทันที", "Order from the supplier right away", "立即向供应商订货"],
        ["กดขอโอนจากสาขาที่ระบบแนะนำ เพราะมีของเหลือพอ", "Request a transfer from the suggested branch, which has spare stock", "向系统建议的门店申请调拨，该店有余量"],
        ["ปรับยอดสต๊อกให้เพิ่มขึ้น", "Adjust the stock figure upwards", "手动调高库存"],
        ["ปิดขายสินค้านั้น", "Stop selling the product", "停售该商品"],
      ],
      answer: 1,
      explain: ["บางสาขาขาดแต่สาขาอื่นมีเหลือเกินพอขาย 30 วัน โอนช่วยเร็วกว่าสั่งใหม่", "One branch is short while another holds more than 30 days of cover — moving stock beats reordering.", "部分门店缺货，而他店超过 30 天销量，调拨比订货更快。"],
    },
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
      q: ["แผง SN ขึ้นว่า \"ใบโอนปิดแล้ว แต่ไม่พบว่ามีการรับชิ้นนี้\" ควรทำอะไรก่อน", "The SN panel says \"The transfer is closed, but this unit was never received\". What first?", "SN 面板提示「调拨单已关闭，但未收到此件」，首先应做什么？"],
      choices: [
        ["คีย์ขายไปก่อน", "Sell it anyway", "先录入销售"],
        ["เปิดรายงานผลต่างของใบโอน แล้วตรวจกับสาขาปลายทาง", "Open the transfer's discrepancy report and check with the destination", "打开调拨差异报告并与收货门店核对"],
        ["ลบ SN ออกจากระบบ", "Delete the serial", "从系统删除 SN"],
        ["ไม่ต้องทำอะไร", "Do nothing", "无需处理"],
      ],
      answer: 1,
      explain: ["ของออกจากต้นทางแล้วแต่ปลายทางไม่ได้รับ ต้องหาว่าอยู่ที่ไหนก่อน", "It left the source but never arrived — find out where it is first.", "货已发出但未收到，需先查明去向。"],
    },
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

// ───────────── ข้อสอบเพิ่มเติม (แยกบล็อกตามหมวด · คีย์ซ้ำกับ BASE ได้ ระบบรวมต่อท้ายให้) ─────────────
// สินค้า & ราคา · โปรโมชั่น
const PRODUCT_PROMO_MORE: QuizBank = {
  "product-catalog-tour": [
    {
      q: ["ลูกค้าถามราคาสินค้าตัวหนึ่ง คอลัมน์ \"ราคาหลัก\" เป็น 2,990 แต่ \"ราคาขายตอนนี้\" เป็น 2,590 ตัวแดง หมายความว่าอะไร", "A customer asks about an item: \"List price\" is 2,990 but \"Selling now\" shows 2,590 in red. What does that mean?", "顾客询价：「标价」2,990，但「当前售价」显示红色 2,590。这代表什么？"],
      choices: [
        ["ระบบคำนวณผิด ต้องแจ้งไอที", "The system miscalculated — call IT", "系统算错了，需通知 IT"],
        ["มีราคาโปร/ราคาช่วงเวลาทับอยู่ — หน้าร้านขาย 2,590 ดูชื่อโปรได้ที่คอลัมน์ \"ชื่อโปร\"", "A promo/period price is active — the till sells at 2,590; see the \"Promo\" column for its name", "有促销/时段价覆盖 — 门店按 2,590 销售，促销名见「促销」列"],
        ["ราคา 2,590 คือต้นทุน", "2,590 is the cost", "2,590 是成本"],
        ["สินค้านี้ถูกระงับขาย", "The item is blocked", "该商品已停售"],
      ],
      answer: 1,
      explain: ["\"ราคาขายตอนนี้\" คือราคาที่หน้าร้านใช้จริง ถ้าต่างจากราคาหลักแปลว่ามีราคาช่วงเวลาทับ ชื่อโปรและวันหมดอยู่ในคอลัมน์ถัดไป", "\"Selling now\" is the live till price; when it differs from the list price a period price is active — its name and end date are in the next columns.", "「当前售价」是门店实际价格；与标价不同说明有时段价，促销名和结束日在后面几列。"],
    },
    {
      q: ["ทีมต้องการรายการสินค้าที่ \"อยู่ใน POS แต่ราคายังเป็น 0\" ของแบรนด์เดียวเพื่อส่งให้ฝ่ายราคา ควรทำอย่างไร", "The team needs a list of one brand's items that are \"in POS but still priced 0\" for the pricing team. What do you do?", "团队需要某品牌「已在 POS 但价格为 0」的商品清单交给定价组，怎么做？"],
      choices: [
        ["เลือกแบรนด์ + ตัวกรอง \"รอตั้งราคา\" แล้วกดปุ่ม Excel ดาวน์โหลดตามที่กรอง", "Pick the brand + the \"No price\" filter, then press Excel to download what's filtered", "选择品牌 +「待定价」筛选，再点 Excel 下载筛选结果"],
        ["ไล่จดทีละแถวจากหน้าขาย", "Copy row by row from the till", "在收银页逐行抄写"],
        ["กรอง \"ยังไม่นำเข้า\"", "Filter \"Not in POS\"", "筛选「未导入」"],
        ["เปิดตาราง Excel ตั้งราคาแล้วกดตรวจ", "Open the pricing sheet and run the check", "打开定价表并运行检查"],
      ],
      answer: 0,
      explain: ["\"รอตั้งราคา\" = อยู่ใน POS แต่ราคา 0 (\"ยังไม่นำเข้า\" คืออีกกลุ่ม) ปุ่ม Excel ดาวน์โหลดตามตัวกรองที่เห็นอยู่", "\"No price\" = in POS with price 0 (\"Not in POS\" is a different group); the Excel button exports the current filter.", "「待定价」= 已在 POS 但价格为 0（「未导入」是另一组）；Excel 按钮导出当前筛选结果。"],
    },
  ],
  "product-enable-new": [
    {
      q: ["ตั้งราคาปกติให้สินค้าใหม่และกด \"ยืนยันตั้งราคา\" แล้ว แต่พนักงานหน้าร้านค้นหาไม่เจอ สาเหตุที่น่าจะเป็นที่สุดคืออะไร", "You set a new item's list price and pressed \"Confirm\", but the till can't find it. What's the most likely cause?", "已为新品设标价并点「确认定价」，但门店搜不到。最可能的原因是？"],
      choices: [
        ["ราคาต้องรอ 24 ชั่วโมง", "Prices take 24 hours", "价格需等 24 小时"],
        ["ต้องดาวน์โหลดเทมเพลตก่อน", "You must download the template first", "必须先下载模板"],
        ["สินค้ายังอยู่สถานะ \"ยังไม่เปิดขาย\" — ต้องตรวจหมวด/แบรนด์/SN แล้วกดเปิดขาย", "The item is still \"not on sale\" — review category/brand/SN and enable it", "商品仍是「未上架」— 需核对类别/品牌/SN 后上架"],
        ["ลืมใส่ราคาโปร", "You forgot a promo price", "忘了设促销价"],
      ],
      answer: 2,
      explain: ["ตั้งราคาปกติให้สินค้าที่ยังไม่อยู่ใน POS ระบบสร้างสินค้าแบบ \"ยังไม่เปิดขาย\" หน้าขายไม่แสดงสินค้าปิดขาย ต้องผ่านขั้นตรวจและเปิดขายก่อน", "A list price on a new item creates it \"not on sale\"; the till hides off-sale items until they're reviewed and enabled.", "为新品设标价会创建为「未上架」；收银页不显示未上架商品，需审核上架后才可见。"],
    },
    {
      q: ["ช่อง \"ตรวจ\" ขึ้นสีส้ม \"GP เหลือ 3.2%\" ตอนตั้งราคาสินค้าใหม่ ควรทำอย่างไร", "The \"Check\" column shows amber \"GP only 3.2%\" while pricing a new item. What should you do?", "为新品定价时「检查」列显示橙色「毛利仅 3.2%」，应怎么做？"],
      choices: [
        ["ยืนยันไปก่อน เพราะสีส้มไม่สำคัญ", "Confirm anyway — amber doesn't matter", "直接确认，橙色不重要"],
        ["ทบทวนราคากับต้นทุนก่อน — สีส้มบันทึกได้แต่เตือนว่ากำไรต่ำกว่า 5%", "Review price vs cost first — amber still saves but warns GP is under 5%", "先复核价格与成本 — 橙色可保存但提示毛利低于 5%"],
        ["ระบบจะไม่ให้บันทึก ต้องลบสินค้า", "It can't be saved; delete the item", "系统不允许保存，需删除商品"],
        ["เปลี่ยนเป็นราคาโปรแทน", "Switch to a promo price instead", "改设促销价"],
      ],
      answer: 1,
      explain: ["คำเตือนสีส้ม (ต่ำกว่าทุน · GP < 5% · ต่ำกว่าอ้างอิง > 20% · เปลี่ยน > 30%) ยังบันทึกได้แต่ควรตรวจ สีแดงเท่านั้นที่บันทึกไม่ได้", "Amber warnings (below cost · GP < 5% · >20% below ref · >30% change) still save but deserve review; only red blocks saving.", "橙色警告（低于成本 · 毛利<5% · 低于参考>20% · 变动>30%）可保存但需复核；只有红色无法保存。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนำสินค้าใหม่ (ยังไม่อยู่ใน POS) ให้ขายได้ที่หน้าร้าน", "Order the steps to make a new item (not in POS) sellable at the till", "将新品（未在 POS）变为门店可售的步骤排序"],
      items: [
        ["ติ๊ก \"เปิดโหมดแก้ไข\"", "Tick \"Enable editing\"", "勾选「开启编辑」"],
        ["กรอง \"ยังไม่นำเข้า\" แล้วดับเบิลคลิกแถวสินค้า", "Filter \"Not in POS\" and double-click the row", "筛选「未导入」并双击商品行"],
        ["กรอกราคาใหม่ + เหตุผล แล้ว \"ตรวจสอบก่อนบันทึก →\" และ \"ยืนยันตั้งราคา\"", "Enter the price + reason, then \"Review before saving →\" and \"Confirm\"", "填写新价+原因，点「保存前检查 →」再「确认定价」"],
        ["เปิดแผงตรวจ ตั้งหมวด/แบรนด์/SN แล้วกดเปิดขาย", "Open the review panel, set category/brand/SN and enable", "打开审核面板，设类别/品牌/SN 后上架"],
        ["ตรวจสถานะ \"เปิดขาย\" แล้วปิดโหมดแก้ไข", "Check it's \"On sale\", then switch editing off", "确认「在售」后关闭编辑"],
      ],
      explain: ["ต้องปลดล็อกก่อน → หาและเปิดแผง → ตั้งราคาปกติ (ระบบสร้างแบบปิดขาย) → ตรวจแล้วเปิดขาย → ตรวจผลและล็อกกลับ", "Unlock → find and open → list price (created off sale) → review and enable → verify and lock again.", "先解锁 → 找到并打开 → 设标价（创建为未上架）→ 审核上架 → 核对并重新锁定。"],
    },
  ],
  "product-set-price": [
    {
      q: ["ต้องการขึ้นราคาปกติสินค้าตั้งแต่ 00:00 วันที่ 1 เดือนหน้า (ไม่ใช่ตอนนี้) ในแผงตั้งราคาควรเลือกอะไร", "You need a list-price increase from 00:00 on the 1st of next month (not now). What do you pick in the price panel?", "需要从下月 1 日 00:00 起上调标价（不是现在），在定价面板应选什么？"],
      choices: [
        ["ราคาโปร / ช่วงเวลา เริ่มวันที่ 1", "Promo / period price starting on the 1st", "促销/时段价，从 1 日开始"],
        ["ราคาปกติ › ทันที แล้วค่อยมาแก้วันที่ 1", "List price › Now, then fix it on the 1st", "标价 › 立即，1 日再改"],
        ["ราคาปกติ › \"ตั้งล่วงหน้า\" แล้วกด \"ต้นเดือนหน้า\"", "List price › \"Schedule\", then press \"1st next month\"", "标价 ›「预设」，点「下月 1 日」"],
        ["ไม่มีวิธี ต้องรอถึงวันที่ 1", "There's no way; wait until the 1st", "没办法，只能等到 1 日"],
      ],
      answer: 2,
      explain: ["ราคาปกติตั้งล่วงหน้าได้ (วัน+เวลาในอนาคต) หน้าร้านเปลี่ยนเองเมื่อถึงเวลา และยกเลิกได้ก่อนถึงเวลา ราคาโปรไม่เหมาะเพราะหมดช่วงแล้วจะกลับราคาเดิม", "List prices can be scheduled (future date + time); the till switches by itself and you can cancel before then. A promo would revert at its end.", "标价可预设（未来日期+时间），到时自动切换且之前可取消。促销价到期会恢复原价，不适合。"],
    },
    {
      q: ["เลือก \"ราคาโปร / ช่วงเวลา\" แล้วคอลัมน์ตรวจขึ้นสีแดง \"ยังไม่มีราคาปกติ\" ต้องทำอย่างไร", "On \"Promo / period\" the Check column shows red \"No list price\". What must you do?", "选「促销/时段价」后检查列显示红色「尚无标价」，该怎么办？"],
      choices: [
        ["สลับไป \"ราคาปกติ (ถาวร)\" ตั้งราคาปกติก่อน แล้วค่อยตั้งราคาโปร", "Switch to \"List price (permanent)\", set it first, then the promo", "切换到「标价（长期）」先设标价，再设促销价"],
        ["ติ๊กยืนยันแล้วกดบันทึกได้เลย", "Just tick and save", "直接勾选并保存"],
        ["ใส่ราคาโปรให้สูงขึ้น", "Make the promo price higher", "把促销价调高"],
        ["เลือกทุกสาขาแทน", "Choose all branches instead", "改选所有门店"],
      ],
      answer: 0,
      explain: ["สีแดงบันทึกไม่ได้ — ราคาโปรต้องมีราคาปกติ > 0 เป็นฐานก่อน", "Red blocks saving — a promo price needs a list price > 0 as its base.", "红色无法保存 — 促销价需要标价 > 0 作为基础。"],
    },
    {
      q: ["สินค้ารุ่นหนึ่งมี 3 สี ต้องการลดทุกสีลง 10% จากราคาปกติ วิธีที่เร็วที่สุดในแผงตั้งราคาคืออะไร", "A model comes in 3 colours; you want all 10% off the list price. What's fastest in the price panel?", "某型号有 3 种颜色，全部按标价减 10%，在定价面板最快的方法是？"],
      choices: [
        ["คิดเลขเองแล้วพิมพ์ทีละแถว", "Work it out and type each row", "自己计算逐行输入"],
        ["เปิดแผงทีละสีสามครั้ง", "Open the panel three times, one per colour", "每种颜色分别打开面板三次"],
        ["ใช้ \"ใช้ราคาอ้างอิง\"", "Use \"Use reference\"", "用「用参考价」"],
        ["ติ๊กทั้ง 3 SKU แล้วใช้แถบ \"ใส่ราคาให้แถวที่เลือก\" เลือก \"ลดจากราคาปกติ %\" ใส่ 10 + ปัดเศษ แล้วกด \"ใส่\"", "Tick all 3 SKUs, use the fill bar: \"Minus % from list\", 10 + rounding, then \"Apply\"", "勾选 3 个 SKU，用填充栏选「从标价减 %」输入 10 + 取整，点「应用」"],
      ],
      answer: 3,
      explain: ["แผงรวม SKU ทั้งรุ่นให้ แถบใส่ราคาคำนวณ % จากราคาปกติให้ทุกแถวที่ติ๊กพร้อมปัดเศษ", "The panel groups the model's SKUs; the fill bar computes % off each ticked row's list price with rounding.", "面板汇总同型号 SKU；填充栏按各勾选行标价计算折扣并取整。"],
    },
    {
      q: ["ตั้งราคาโปรใหม่แล้วขึ้นกล่องเหลือง \"มีราคาโปรอื่นทับช่วงเวลานี้ — โปรเดิมยังถูกใช้ในช่วงที่ทับ\" หมายความว่าอะไร", "After setting a promo you see \"Overlaps with other promos — the existing promo still wins in the overlap\". What does it mean?", "设置新促销后出现「与其他促销重叠 — 重叠期间仍使用原促销」，代表什么？"],
      choices: [
        ["ราคาใหม่จะลบโปรเดิมทิ้ง", "The new price deletes the old promo", "新价格会删除原促销"],
        ["ในวันที่ทับกัน หน้าร้านยังใช้โปรเดิม (ระดับเดียวกัน โปรที่เริ่มทีหลังชนะ) — ปรับวันหรือหยุดโปรเดิมถ้าต้องการให้ราคาใหม่มีผล", "On overlapping days the till keeps the existing promo (same level: later start wins) — adjust dates or pause the old one if you want the new price", "重叠日期门店仍用原促销（同级后开始者优先）— 若要新价生效需调整日期或暂停原促销"],
        ["ระบบจะใช้ราคาที่ถูกกว่าเสมอ", "The cheaper price always wins", "总是使用较便宜的价格"],
        ["บันทึกไม่ได้", "It can't be saved", "无法保存"],
      ],
      answer: 1,
      explain: ["กติกา: ราย SKU > หมวด > แบรนด์ · ระดับเดียวกัน โปรที่เริ่มทีหลังชนะ — ไม่ได้เลือกราคาที่ถูกกว่า", "Rule: SKU > category > brand · same level: later start wins — it doesn't pick the cheaper price.", "规则：SKU > 类别 > 品牌 · 同级后开始者优先 — 不是选便宜的。"],
    },
    {
      q: ["เมื่อวานตั้งราคาปกติผิด อยากนำราคาเดิมกลับมา ทำอย่างไรเร็วที่สุด", "Yesterday's list price was wrong and you want the old one back. Fastest way?", "昨天设错标价，想恢复原价，最快的方法？"],
      choices: [
        ["แท็บ \"ประวัติ & เทมเพลต\" กด \"นำ … กลับมา\" ที่รายการนั้น แล้วยืนยันตั้งราคาอีกครั้ง", "In \"History & templates\" press \"Restore …\" on that entry, then confirm again", "在「历史与模板」点该记录的「恢复…」，再次确认定价"],
        ["ลบสินค้าแล้วสร้างใหม่", "Delete and recreate the product", "删除商品重新创建"],
        ["ใส่ราคาโปรเท่าราคาเดิมไปตลอด", "Add a permanent promo at the old price", "长期设一个等于原价的促销"],
        ["ขอไอทีแก้ฐานข้อมูล", "Ask IT to edit the database", "请 IT 改数据库"],
      ],
      answer: 0,
      explain: ["ประวัติราคามีปุ่มนำราคาเดิมกลับมา ระบบเติมราคาและเหตุผล \"นำราคาเดิมกลับมาใช้\" ให้ เราแค่ตรวจและยืนยัน", "Price history has a restore button that fills the old price and the reason \"Restore previous price\"; you just review and confirm.", "价格历史有恢复按钮，自动填入原价及原因「恢复原价」，只需核对确认。"],
    },
    {
      q: ["ทำไมคอลัมน์ \"ทุน\" และ GP ไม่ขึ้นในแผงตั้งราคาของพนักงานบางคน", "Why don't \"Cost\" and GP show in some staff members' price panel?", "为什么有些员工的定价面板不显示「成本」和毛利？"],
      choices: [
        ["สินค้าไม่มีต้นทุน", "The item has no cost", "商品没有成本"],
        ["ต้องเปิดโหมดแก้ไข", "Editing must be on", "需开启编辑"],
        ["เขาไม่มีสิทธิ์ดูต้นทุน — ระบบซ่อนคอลัมน์ตามสิทธิ์", "They lack the cost permission — columns are hidden by permission", "他们没有查看成本的权限 — 按权限隐藏列"],
        ["ต้องกดดาวน์โหลด Excel", "They must download Excel", "需下载 Excel"],
      ],
      answer: 2,
      explain: ["ทุน/GP แสดงเฉพาะผู้ที่มีสิทธิ์ดูต้นทุน และคอลัมน์บางตัวซ่อนตามสิทธิ์ข้อมูลรายคนได้", "Cost/GP only show for users with the cost permission; some columns can also be hidden per person.", "成本/毛利仅对有成本权限的人显示，部分列也可按个人权限隐藏。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนเปลี่ยนราคาปกติสินค้าหนึ่งตัวในแผงตั้งราคา", "Order the steps to change one item's list price in the price panel", "在定价面板修改一个商品标价的步骤排序"],
      items: [
        ["เปิดโหมดแก้ไข แล้วดับเบิลคลิกแถวสินค้า", "Enable editing and double-click the product row", "开启编辑并双击商品行"],
        ["เลือก \"ราคาปกติ (ถาวร)\" และติ๊ก SKU ที่จะเปลี่ยน", "Choose \"List price (permanent)\" and tick the SKU", "选「标价（长期）」并勾选 SKU"],
        ["กรอกราคาใหม่ อ่านคอลัมน์ตรวจ ใส่เหตุผลและเวลามีผล", "Type the new price, read Check, add a reason and when it applies", "输入新价，查看检查列，填写原因和生效时间"],
        ["กด \"ตรวจสอบก่อนบันทึก →\"", "Press \"Review before saving →\"", "点「保存前检查 →」"],
        ["ติ๊ก \"ตรวจแล้ว ถูกต้อง\" แล้วกด \"ยืนยันตั้งราคา\"", "Tick \"Checked\" and press \"Confirm\"", "勾选「已确认」后点「确认定价」"],
      ],
      explain: ["ปลดล็อกและเปิดแผง → เลือกแบบราคาและแถว → กรอก+ตรวจ+เหตุผล → หน้าสรุป → ติ๊กยืนยัน (บันทึกจริง)", "Unlock and open → kind and rows → fill + check + reason → summary → tick and confirm (the real save).", "解锁打开 → 选类型和行 → 填写+检查+原因 → 摘要 → 勾选确认（真正保存）。"],
    },
    {
      q: ["ตั้งราคาปกติล่วงหน้าไว้วันที่ 15 แต่แบรนด์เลื่อนการขึ้นราคา จะยกเลิกอย่างไร", "You scheduled a list price for the 15th but the brand postponed. How do you cancel it?", "预设了 15 日生效的标价，但品牌推迟调价，如何取消？"],
      choices: [
        ["ตั้งราคาเดิมซ้ำอีกครั้งทันที", "Re-enter the current price now", "立即再设一次原价"],
        ["รอให้มีผลแล้วค่อยแก้กลับ", "Let it apply, then change it back", "等生效后再改回"],
        ["ระงับขายสินค้าในวันที่ 15", "Block the item on the 15th", "15 日停售该商品"],
        ["ในกล่อง \"ราคาปกติที่ตั้งล่วงหน้า (รอใช้)\" กดปุ่มยกเลิก 🚫 ที่รายการนั้น", "In \"Scheduled list prices\" press the cancel 🚫 button on that entry", "在「预设标价」中点该条目的取消 🚫 按钮"],
      ],
      answer: 3,
      explain: ["ราคาล่วงหน้าที่ยังไม่ถึงเวลายกเลิกได้จากกล่อง \"ราคาปกติที่ตั้งล่วงหน้า\" ในแผงตั้งราคา (โหมดราคาปกติ)", "A pending scheduled price can be cancelled from \"Scheduled list prices\" in the panel (list-price mode).", "未到时的预设价可在定价面板（标价模式）的「预设标价」中取消。"],
    },
  ],
  "product-price-full-cycle": [
    {
      q: ["สินค้าเปิดขายแล้ว ราคาถูกต้อง แต่สาขา A ค้นหาไม่เจอ ขณะที่สาขา B เจอ ควรตรวจอะไรก่อน", "The item is on sale with the right price; branch A can't find it but branch B can. What do you check first?", "商品已上架且价格正确，A 店搜不到但 B 店能搜到，先查什么？"],
      choices: [
        ["ราคาโปรของสาขา A", "Branch A's promo price", "A 店的促销价"],
        ["สาขา A ขายแบรนด์นั้นหรือไม่ (ตั้งแบรนด์ของสาขา) — หน้าขายแสดงเฉพาะแบรนด์ที่สาขาขาย", "Whether branch A sells that brand (branch brand settings) — the till only lists brands the branch sells", "A 店是否销售该品牌（门店品牌设置）— 收银只显示本店销售的品牌"],
        ["ต้นทุนสินค้า", "The item's cost", "商品成本"],
        ["ลบแล้วสร้างสินค้าใหม่", "Delete and recreate the item", "删除重建商品"],
      ],
      answer: 1,
      explain: ["หน้าขายกรองสินค้าตามแบรนด์ของสาขา (แบรนด์หลัก + แบรนด์ที่สาขาขาย) ถ้าสาขาไม่ได้ผูกแบรนด์นั้นจะไม่เห็น", "The till filters by the branch's brands (main brand + brands it sells); if the brand isn't linked it won't show.", "收银按门店品牌筛选（主品牌+销售品牌），未关联则看不到。"],
    },
    {
      q: ["เพิ่งเปลี่ยนราคาปกติเมื่อ 2 นาทีก่อน หน้าร้านยังเห็นราคาเดิม แล้วพนักงานกดชำระ จะเกิดอะไรขึ้น", "You changed a list price 2 minutes ago; the till still shows the old price and staff press pay. What happens?", "2 分钟前刚改标价，门店仍显示旧价，店员点付款会怎样？"],
      choices: [
        ["บิลผ่านด้วยราคาเดิม ไม่มีใครรู้", "The bill goes through at the old price unnoticed", "按旧价成交，无人察觉"],
        ["เครื่องค้างจนต้องรีสตาร์ต", "The device freezes until restarted", "设备卡死需重启"],
        ["เซิร์ฟเวอร์ตรวจราคาแล้วแจ้งว่าราคาเปลี่ยน หน้าร้านโหลดราคาใหม่ ปรับตะกร้า และให้ตรวจยอดกับลูกค้าก่อนกดชำระอีกครั้ง", "The server re-checks, flags the change, the till reloads prices, updates the cart and asks staff to confirm the total before paying again", "服务器复核并提示价格变动，门店重新加载价格、更新购物车，需与顾客确认金额后再付款"],
        ["ระบบลดราคาให้ลูกค้าอัตโนมัติ", "The customer gets an automatic discount", "系统自动给顾客打折"],
      ],
      answer: 2,
      explain: ["หน้าร้านรีเฟรชสมุดราคาทุก ~5 นาที แต่เซิร์ฟเวอร์ตรวจราคาซ้ำทุกบิล ถ้าไม่ตรง หน้าร้านโหลดใหม่และอัปเดตบรรทัดในตะกร้าพร้อมเตือน", "The till refreshes prices every ~5 minutes, but the server re-checks every bill; on a mismatch the till reloads and updates cart lines with a warning.", "门店约 5 分钟刷新价格，但服务器复核每张账单；不一致时门店重新加载并更新购物车行并提示。"],
    },
    {
      q: ["ที่หน้าขาย การ์ดสินค้าแสดงราคา 1,790 ตัวแดง และ 1,990 ขีดฆ่า หมายความว่าอะไร", "At the till a card shows 1,790 in red with 1,990 struck through. What does that mean?", "收银页商品卡显示红色 1,790，1,990 被划掉，代表什么？"],
      choices: [
        ["มีราคาช่วงเวลา/โปรมีผลอยู่ 1,790 ราคาปกติ 1,990 — ชี้ค้างเพื่อดูชื่อโปรและวันหมด", "A period/promo price of 1,790 is active over a list price of 1,990 — hover for the promo name and end date", "有 1,790 的时段/促销价生效，标价 1,990 — 悬停查看促销名与结束日"],
        ["สินค้าชำรุดลดราคา", "Damaged goods discount", "残次品打折"],
        ["ต้องกดปุ่ม % เพื่อให้ได้ราคานี้", "Staff must tap % to get this price", "需点 % 才能获得此价"],
        ["ราคาผิด ต้องแจ้งหลังบ้าน", "Price error — report to back office", "价格错误，需通知后台"],
      ],
      answer: 0,
      explain: ["ราคาช่วงเวลามีผลอัตโนมัติ หน้าร้านแสดงราคาโปรตัวแดงคู่ราคาปกติขีดฆ่า ไม่ต้องกดอะไร", "Period prices apply automatically; the till shows the promo in red beside the struck-through list price — nothing to tap.", "时段价自动生效，门店以红色显示促销价并划掉标价，无需操作。"],
    },
    {
      q: ["อยากตั้งราคาและเปิดขายสินค้าใหม่ 40 ตัวที่ยังไม่อยู่ใน POS ให้เร็วที่สุด ควรใช้วิธีไหน", "You need to price and enable 40 new items not yet in POS as fast as possible. Which way?", "要尽快为 40 个未导入的新品定价并上架，用哪种方法？"],
      choices: [
        ["เปิดแผงตั้งราคาทีละตัว 40 ครั้ง", "Open the price panel 40 times", "逐个打开定价面板 40 次"],
        ["สร้างโปรของแถม", "Create a gift promo", "创建买赠促销"],
        ["ตั้งราคาช่วงเวลาทั้งแบรนด์", "A brand-wide period price", "整个品牌的时段价"],
        ["กรอง \"ยังไม่นำเข้า\" แล้วกด \"ตรวจและเปิดขาย\" — ยืนยันเพิ่มเข้า POS แล้วตั้งราคา/หมวด/SN ในแผงเดียว", "Filter \"Not in POS\" and press \"Review & enable\" — confirm adding to POS, then set price/category/SN in one panel", "筛选「未导入」点「审核上架」— 确认加入 POS 后在一个面板设价格/类别/SN"],
      ],
      answer: 3,
      explain: ["\"ตรวจและเปิดขาย\" ใช้กับสินค้าที่ยังไม่อยู่ใน POS ได้ ระบบเพิ่มให้แบบปิดขายก่อน แล้วตั้งราคา (บันทึกเป็นชุด) หมวด SN และเปิดขายได้ในครั้งเดียว", "\"Review & enable\" works on items not in POS: they're added off sale, then price (saved as a batch), category, SN and enabling happen in one go.", "「审核上架」适用于未导入商品：先以未上架加入，再一次完成定价（整批保存）、类别、SN 与上架。"],
    },
    {
      q: ["ตรวจที่ตารางสินค้าแล้วพบว่าสถานะ POS เป็น \"ปิดขาย/รอตรวจ\" แต่ราคาถูกต้อง ขั้นไหนที่ยังไม่ได้ทำ", "The grid shows POS status \"Off/pending\" though the price is right. Which phase is missing?", "表格显示 POS 状态「未上架」但价格正确，缺了哪个阶段？"],
      choices: [
        ["ตั้งราคาปกติ", "Setting the list price", "设置标价"],
        ["ตรวจและเปิดขาย", "Review & enable", "审核上架"],
        ["นำเข้าไฟล์ Excel", "Importing an Excel file", "导入 Excel"],
        ["ตั้งราคาช่วงเวลา", "Setting a period price", "设置时段价"],
      ],
      answer: 1,
      explain: ["ราคาถูกแล้วแต่ยังปิดขาย = ยังไม่ผ่านขั้นตรวจ (หมวด/แบรนด์/SN) และกดเปิดขาย", "Priced but off sale = the review (category/brand/SN) and enable step hasn't been done.", "已定价但未上架 = 尚未完成审核（类别/品牌/SN）和上架。"],
    },
    {
      type: "order",
      q: ["เรียง 3 ช่วงงานให้สินค้าใหม่ขายได้จริง (รวมการตรวจ)", "Order the phases that make a new item truly sellable (including checks)", "将使新品真正可售的阶段排序（含核对）"],
      items: [
        ["ตั้งราคาปกติ (ระบบสร้างสินค้าใน POS แบบปิดขาย)", "Set the list price (POS creates it off sale)", "设标价（POS 创建为未上架）"],
        ["ตรวจหมวด/แบรนด์/SN แล้วเปิดขาย", "Review category/brand/SN and enable", "核对类别/品牌/SN 并上架"],
        ["ตรวจในตารางว่า \"เปิดขาย\" และ \"ราคาขายตอนนี้\" ถูก", "Check the grid shows \"On sale\" and the right \"Selling now\"", "在表格确认「在售」且「当前售价」正确"],
        ["ค้นหาที่หน้าขายและดูราคาบนการ์ดสินค้า", "Search at the till and check the card price", "在收银页搜索并查看商品卡价格"],
      ],
      explain: ["ราคา → เปิดขาย → ตรวจหลังบ้าน → ตรวจหน้าร้าน ข้ามขั้นใดหน้าร้านก็ขายไม่ได้หรือราคาไม่ตรง", "Price → enable → back-office check → till check; skipping any leaves the item unsellable or mispriced.", "定价 → 上架 → 后台核对 → 门店核对；跳过任一步都可能无法销售或价格不对。"],
    },
    {
      q: ["ระหว่างฝึกตามคู่มือ คุณพิมพ์ราคาและเหตุผลในแผงตั้งราคาแล้ว แต่ยังไม่อยากให้มีผลจริง ควรทำอย่างไร", "While practising you typed a price and reason in the panel but don't want it to go live. What do you do?", "练习时已在面板填了价格和原因，但不想真正生效，该怎么办？"],
      choices: [
        ["ปิดแผงหรือกด \"กลับไปแก้\" — ไม่มีอะไรถูกบันทึกจนกว่าจะกด \"ยืนยันตั้งราคา\"", "Close the panel or press \"Back\" — nothing saves until \"Confirm\" is pressed", "关闭面板或点「返回」— 未点「确认定价」前不会保存"],
        ["กด \"ตรวจสอบก่อนบันทึก →\" แล้วรอ", "Press \"Review before saving →\" and wait", "点「保存前检查 →」后等待"],
        ["ต้องตั้งราคาเดิมกลับทีหลัง", "You'll have to restore the old price later", "之后需恢复原价"],
        ["ปิดโหมดแก้ไขแล้วค่าที่กรอกจะถูกบันทึกเป็นร่าง", "Lock editing and the values save as a draft", "关闭编辑后会存为草稿"],
      ],
      answer: 0,
      explain: ["การบันทึกจริงเกิดที่ปุ่ม \"ยืนยันตั้งราคา\" ในหน้าสรุปเท่านั้น ขั้นก่อนหน้าเป็นการกรอก/ตรวจ", "The real save happens only at \"Confirm\" on the summary; earlier steps are just filling and checking.", "只有摘要页的「确认定价」才真正保存，之前都是填写/检查。"],
    },
    {
      q: ["พนักงานใส่สินค้าใหม่ลงตะกร้าแล้วระบบให้สแกน SN ทุกชิ้น แต่สินค้านี้เป็นสายชาร์จไม่มีเลขเครื่อง เกิดจากอะไร", "The till demands an SN scan for every unit of a new charging cable that has no serial. Why?", "新上架的充电线没有序列号，收银却要求逐件扫 SN，原因是？"],
      choices: [
        ["หน้าร้านตั้งค่าผิด", "The till is misconfigured", "门店设置错误"],
        ["ต้องสร้างโปรของแถมก่อน", "A gift promo is needed first", "需先建买赠促销"],
        ["ตอนเปิดขายตั้ง \"ติดตาม SN\" ไว้ — ต้องแก้นโยบาย SN ของสินค้าเป็น \"ไม่ติดตาม\"", "It was enabled with \"Track SN\" — change the item's SN policy to \"No\"", "上架时设了「跟踪 SN」— 需把商品 SN 策略改为「不跟踪」"],
        ["สายชาร์จทุกเส้นต้องสแกน SN เสมอ", "All cables always need SN scans", "所有充电线都必须扫 SN"],
      ],
      answer: 2,
      explain: ["การตัดสินใจติดตาม SN ตอนเปิดขายมีผลที่หน้าร้าน: ติดตาม = ต้องสแกน SN ทุกชิ้น อุปกรณ์เสริมที่ไม่มีเลขเครื่องควรเลือกไม่ติดตาม", "The SN decision at enabling drives the till: tracked = scan every unit. Accessories without serials should be \"No\".", "上架时的 SN 决定会影响收银：跟踪 = 逐件扫描。无序列号的配件应选「不跟踪」。"],
    },
  ],
  "product-bulk-activate": [
    {
      q: ["กดเปิดขาย 60 รายการ ผลขึ้น \"สำเร็จ 52 · ไม่สำเร็จ 8\" ควรทำอะไรต่อ", "You enabled 60 items and see \"52 done · 8 failed\". What next?", "上架 60 项后显示「成功 52 · 失败 8」，接下来做什么？"],
      choices: [
        ["ยกเลิกทั้งชุดแล้วเริ่มใหม่", "Undo everything and start over", "全部撤销重来"],
        ["อ่านเหตุผลรายตัวในรายการไม่สำเร็จ แก้ข้อมูลที่ขาด แล้วกดเปิดขายเฉพาะตัวที่เหลือ", "Read each failure's reason, fix the missing data, then enable just those", "查看每项失败原因，补齐后只上架剩余的"],
        ["ไม่ต้องทำอะไร ระบบจะลองใหม่เอง", "Nothing — it retries by itself", "无需处理，系统会自动重试"],
        ["ปิดโหมดแก้ไขแล้วเปิดใหม่", "Toggle editing off and on", "关闭再打开编辑"],
      ],
      answer: 1,
      explain: ["ตัวที่ไม่ผ่านไม่ทำให้ทั้งชุดล้ม ผลแสดงรายตัวพร้อมเหตุผล แก้แล้วทำซ้ำเฉพาะส่วนที่เหลือ", "Failures don't sink the batch; results list each one with a reason — fix and rerun just those.", "失败项不影响整批，结果逐项列出原因 — 修正后只重跑剩余项。"],
    },
    {
      q: ["ใช้ \"ตั้งให้ทุกแถวที่ติ๊ก › หมวดหมู่ = กล้องติดรถยนต์\" แล้วพบว่าสายชาร์จในชุดเดียวกันก็กลายเป็นกล้องด้วย ผิดตรงไหน", "You used bulk \"Category = Car cameras\" and the charging cables in the same batch became cameras too. What went wrong?", "用批量「类别 = 行车记录仪」后，同批充电线也变成了记录仪，哪里错了？"],
      choices: [
        ["ไม่ได้ติ๊กออกแถวที่ไม่ใช่กลุ่มเดียวกันก่อนใช้ \"ตั้งทีเดียว\"", "Rows of a different kind weren't unticked before bulk-setting", "批量设置前没取消不同类商品的勾选"],
        ["ระบบเดาหมวดผิด", "The system guessed wrong", "系统猜错了"],
        ["ต้องกรอง \"พร้อมเปิด\" ก่อน", "You must filter \"Ready\" first", "需先筛选「就绪」"],
        ["หมวดกล้องรวมสายชาร์จอยู่แล้ว", "The camera category includes cables", "记录仪类本就包含充电线"],
      ],
      answer: 0,
      explain: ["\"ตั้งให้ทุกแถวที่ติ๊ก\" ใส่ค่าให้ทุกแถวที่ติ๊กอยู่ — ติ๊กออกแถวอื่นก่อน หรือแก้รายแถว", "Bulk set applies to every ticked row — untick the others first or edit per row.", "批量设置应用于所有勾选行 — 先取消其他行或逐行修改。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนเปิดขายสินค้าแบรนด์เดียว 30 ตัวพร้อมกัน", "Order the steps to enable 30 items of one brand at once", "一次上架同一品牌 30 个商品的步骤排序"],
      items: [
        ["เปิดโหมดแก้ไข แล้วกรองแบรนด์ + \"อยู่ใน POS\"", "Enable editing, filter the brand + \"In POS\"", "开启编辑，筛选品牌 +「已在 POS」"],
        ["กด \"ตรวจและเปิดขาย\"", "Press \"Review & enable\"", "点「审核上架」"],
        ["ตรวจค่าแนะนำ ✦ และใช้ \"ตั้งให้ทุกแถวที่ติ๊ก\"", "Check ✦ suggestions and use bulk set", "核对 ✦ 建议并批量设置"],
        ["กด \"ยังขาดข้อมูล\" แล้วเก็บตกจนครบ", "Use \"Missing info\" and fill the gaps", "点「缺信息」补齐"],
        ["ใส่เหตุผล เลือก \"เปิดขายทันที\" แล้วกดปุ่มม่วง", "Add a reason, choose \"Enable now\", press the purple button", "填原因，选「立即上架」，点紫色按钮"],
      ],
      explain: ["กรองกลุ่ม → เปิดแผง → ตรวจ/ตั้งทีเดียว → เก็บตกตัวที่ขาด → เหตุผลและเปิดขาย", "Filter → open → review/bulk set → fill gaps → reason and enable.", "筛选 → 打开 → 核对/批量设置 → 补齐 → 原因并上架。"],
    },
  ],
  "product-sale-controls": [
    {
      q: ["แบรนด์แจ้งเรียกคืนรุ่นหนึ่งเฉพาะล็อตที่ส่งไปสาขา C เท่านั้น ควรตั้งอย่างไร", "A brand recalls one model, only the lot sent to branch C. How do you set it?", "品牌召回某型号，仅限发往 C 店的批次，应如何设置？"],
      choices: [
        ["กันสต๊อกทุกสาขา", "Hold stock at all branches", "所有门店锁定库存"],
        ["ระงับขาย \"ทุกสาขา\" ไม่มีวันสิ้นสุด", "Block \"All branches\" with no end", "停售「全部门店」不设截止"],
        ["ปิดขายสินค้าในแผงตรวจ", "Switch the product off sale", "在审核面板下架商品"],
        ["ระงับขาย › \"เลือกสาขา\" เลือกสาขา C ใส่เหตุผล \"สินค้ามีปัญหา / รอเรียกคืน\"", "Block › \"Pick branches\" → branch C, reason \"Product issue / recall\"", "停售 ›「选择门店」选 C 店，原因「商品问题/召回」"],
      ],
      answer: 3,
      explain: ["ระงับขายเลือกเฉพาะสาขาได้ สาขาอื่นยังขายตามปกติ การปิดขายสินค้าจะหยุดขายทุกสาขา", "Blocks can target specific branches so others keep selling; switching the product off sale stops it everywhere.", "停售可只针对特定门店，其他门店照常销售；下架则所有门店都停。"],
    },
    {
      q: ["ลูกค้าจองหูฟัง 1 ชิ้นจะมารับวันเสาร์ แต่กลัวลืมปล่อยถ้าลูกค้าไม่มา ควรตั้งอย่างไร", "A customer reserved 1 headset for Saturday pickup; you worry you'll forget to release it if they don't come. How do you set it?", "顾客预订 1 副耳机周六取货，担心对方没来时忘记释放，应如何设置？"],
      choices: [
        ["กันสต๊อก 1 ชิ้นที่สาขานั้น ใส่ \"หมดอายุ\" เป็นเย็นวันเสาร์ และใส่ชื่อลูกค้าในเหตุผล", "Hold 1 at that branch with \"Expires\" on Saturday evening and the customer's name as the reason", "在该店锁定 1 件，「到期」设为周六晚上，原因填顾客名"],
        ["ระงับขายจนถึงวันเสาร์", "Block sales until Saturday", "停售到周六"],
        ["ย้ายสินค้าไปเก็บหลังร้านโดยไม่บันทึก", "Move it to the back room without recording", "不记录直接放到后仓"],
        ["กันสต๊อกโดยไม่ใส่วันหมดอายุ", "Hold with no expiry", "锁定且不设到期"],
      ],
      answer: 0,
      explain: ["กันสต๊อกหักเฉพาะจำนวนที่จอง ของยังอยู่ในคลัง ใส่หมดอายุไว้ ระบบปล่อยคืนเองเมื่อถึงเวลา", "A hold removes only the reserved qty (still on hand); with an expiry it releases itself on time.", "锁定只扣预订数量（仍在库）；设置到期后会自动释放。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนระงับขายสินค้า 3 ตัวที่ราคายังไม่ถูก (ทุกสาขา)", "Order the steps to block 3 items whose price isn't confirmed (all branches)", "将 3 个价格未确认商品停售（全部门店）的步骤排序"],
      items: [
        ["เปิดโหมดแก้ไข", "Enable editing", "开启编辑"],
        ["ค้นหาแล้วลากเลือก 3 แถว", "Search and drag-select the 3 rows", "搜索并拖选 3 行"],
        ["กด \"ระงับขาย/กันสต๊อก\" เลือกแท็บระงับขาย", "Press \"Block / hold\" and choose the Block tab", "点「停售/锁定」选停售标签"],
        ["เลือก \"ทุกสาขา\" ใส่เหตุผล \"ราคายังไม่ถูกต้อง\"", "Choose \"All branches\", reason \"Price not confirmed\"", "选「全部门店」，原因「价格未确认」"],
        ["กดปุ่มแดง \"ระงับขาย 3 รายการ · ทุกสาขา\"", "Press the red \"Block 3 item(s) · all branches\"", "点红色「停售 3 项 · 全部门店」"],
      ],
      explain: ["ปลดล็อก → เลือกสินค้า → เปิดแผง/แท็บ → กรอกสาขาและเหตุผล → กดปุ่มแดงเพื่อบันทึกจริง", "Unlock → select → open panel/tab → branches and reason → red button to save.", "解锁 → 选择 → 打开面板/标签 → 门店与原因 → 红色按钮保存。"],
    },
  ],
  "product-price-sheet": [
    {
      q: ["ในช่อง \"ราคาพิเศษ / ส่วนลด\" พิมพ์ -15% กับสินค้าราคาหลัก 2,000 ปัดเป็นบาท ราคาขายสุดท้ายคือเท่าไร", "In \"Special / discount\" you type -15% on an item listed at 2,000 with baht rounding. What's the final price?", "在「特价/折扣」输入 -15%，标价 2,000，取整到元，最终售价是多少？"],
      choices: [
        ["1,985", "1,985", "1,985"],
        ["15", "15", "15"],
        ["1,700", "1,700", "1,700"],
        ["2,000 (เพราะต้องพิมพ์คำว่า ลด)", "2,000 (you must type the word for discount)", "2,000（必须写“减”字）"],
      ],
      answer: 2,
      explain: ["-15% = ลด 15% จากราคาหลัก → 2,000 × 0.85 = 1,700 · ถ้าพิมพ์ -15 (ไม่มี %) จะเป็นลด 15 บาท", "-15% = 15% off the list → 2,000 × 0.85 = 1,700 · typing -15 (no %) would mean 15 off.", "-15% = 标价减 15% → 2,000 × 0.85 = 1,700 · 输入 -15（无 %）则是减 15 元。"],
    },
    {
      q: ["แถบล่างขึ้น \"แก้ 24 · ผิด 3\" แล้วกดตรวจและตั้งราคาจริง 3 แถวที่ผิดจะเป็นอย่างไร", "The bottom bar says \"24 edited · 3 errors\" and you run Check & apply. What happens to the 3 error rows?", "底栏显示「已编辑 24 · 错误 3」，运行检查并应用后这 3 行会怎样？"],
      choices: [
        ["ถูกบันทึกด้วยราคา 0", "Saved at price 0", "以 0 价保存"],
        ["ทำให้ทั้ง 24 แถวไม่ถูกบันทึก", "Block all 24 rows from saving", "导致 24 行都无法保存"],
        ["ระบบแก้ให้เองอัตโนมัติ", "Fixed automatically", "系统自动修正"],
        ["ถูกข้าม — แก้ตามข้อความในคอลัมน์ \"ตรวจ\" แล้วส่งใหม่", "They're skipped — fix them per the \"Check\" message and resubmit", "被跳过 — 按「检查」列提示修正后重新提交"],
      ],
      answer: 3,
      explain: ["แถวที่ผิดจะถูกข้ามในขั้นนำเข้า แถวอื่นไปต่อได้ คอลัมน์ \"ตรวจ\" บอกเหตุผล เช่น วันสิ้นสุดก่อนวันเริ่ม", "Error rows are skipped at import while others proceed; \"Check\" explains why, e.g. end before start.", "错误行在导入时被跳过，其他行继续；「检查」列说明原因，如结束早于开始。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนทำราคาโปรเดือนหน้า 50 SKU ด้วยตาราง Excel ให้หัวหน้าตรวจก่อนใช้จริง", "Order the steps to prepare next month's promo for 50 SKUs in the sheet, with a manager check before going live", "用 Excel 表准备下月 50 个 SKU 促销并经主管审核后生效的步骤排序"],
      items: [
        ["เปิดโหมดแก้ไข และเลือกขอบเขตสินค้า", "Enable editing and choose the product scope", "开启编辑并选择商品范围"],
        ["กรอกราคาพิเศษ เริ่ม/ถึง ชื่อโปร (ใช้ใส่ทั้งคอลัมน์ได้)", "Fill special price, start/end, promo name (fill column helps)", "填写特价、开始/结束、促销名（可整列填充）"],
        ["แก้แถวที่คอลัมน์ \"ตรวจ\" แจ้งผิด", "Fix rows the \"Check\" column flags as errors", "修正「检查」列标出的错误行"],
        ["บันทึกเป็นร่างแล้วแชร์ให้หัวหน้าตรวจ", "Save as a draft and share it with the manager", "存为草稿并分享给主管审核"],
        ["กด \"ตรวจ (กฎ + AI) แล้วตั้งราคาจริง\" และยืนยันนำเข้า", "Press \"Check (rules + AI) & apply\" and confirm the import", "点「检查（规则+AI）并应用」并确认导入"],
      ],
      explain: ["เตรียมขอบเขต → กรอก → แก้จุดผิด → ร่าง+แชร์ให้ตรวจ → ตรวจกฎ/AI และยืนยัน (ราคามีผลจริงเฉพาะขั้นสุดท้าย)", "Scope → fill → fix errors → draft + share → rules/AI check and confirm (prices only go live at the last step).", "范围 → 填写 → 修正 → 草稿+分享 → 规则/AI 检查并确认（只有最后一步才生效）。"],
    },
  ],
  "product-period-price": [
    {
      q: ["ตั้งราคาโปร 1–7 ธ.ค. ไว้แล้ว วันนี้ 3 ธ.ค. แต่หน้าร้านยังขายราคาเดิม ควรตรวจอะไรก่อน", "You set a 1–7 Dec promo; it's 3 Dec but the till still sells the old price. What do you check first?", "设置了 12 月 1–7 日促销，今天 3 日门店仍按原价卖，先查什么？"],
      choices: [
        ["คอลัมน์ \"มีผลจริงไหม\" ของโปรนั้น — ดูว่าหยุดอยู่ ถูกกฎอื่นทับ สินค้าไม่มีราคาหลัก หรือสาขาไม่อยู่ในรายการ", "That rule's \"Actually applied?\" column — paused, overridden, no list price, or branch not included", "该规则的「是否生效」列 — 是否暂停、被覆盖、无标价或门店不在范围"],
        ["ลบโปรแล้วสร้างใหม่ทันที", "Delete and recreate it right away", "立即删除重建"],
        ["บอกหน้าร้านให้ลดเองด้วยปุ่ม %", "Tell the store to discount manually with %", "让门店手动按 % 打折"],
        ["รอถึงวันที่ 8", "Wait until the 8th", "等到 8 日"],
      ],
      answer: 0,
      explain: ["รายการราคาช่วงเวลาบอกเหตุผลที่ไม่มีผลให้เลย และกดลูกศรดูรายสินค้าว่าถูกกฎไหนทับ ถ้าเพิ่งแก้ หน้าร้านอัปเดตภายใน ~5 นาที", "The period list explains why a rule isn't applying; the arrow shows per product which rule overrides it. After a fresh edit stores update within ~5 minutes.", "时段价列表直接说明未生效原因，点箭头可看每个商品被哪条规则覆盖。刚修改时门店约 5 分钟内更新。"],
    },
    {
      q: ["อยากให้ราคาโปรใช้เฉพาะทุกวันศุกร์ 17:00–19:00 ตลอดเดือน ต้องตั้งตรงไหน", "You want the promo only on Fridays 17:00–19:00 all month. Where do you set that?", "想让促销整月仅在每周五 17:00–19:00 生效，在哪里设置？"],
      choices: [
        ["สร้าง 4 โปรแยกแต่ละศุกร์", "Create 4 separate rules, one per Friday", "为每个周五分别建 4 条规则"],
        ["ขั้น ③ ช่วงเวลา: ตั้งทั้งเดือน แล้วเลือก \"เฉพาะวัน\" = ศ และ \"เวลา\" 17:00–19:00", "Step ③ Period: the whole month, \"Only on\" = Fri, \"Time\" 17:00–19:00", "步骤③时段：设整月，「仅限」= 五，「时间」17:00–19:00"],
        ["ตั้งในหน้าร้านทุกวันศุกร์", "Set it at the till every Friday", "每周五在门店设置"],
        ["ทำไม่ได้", "It isn't possible", "无法实现"],
      ],
      answer: 1,
      explain: ["ราคาช่วงเวลาจำกัดวันในสัปดาห์และช่วงเวลาได้ นอกวัน/เวลานั้นกลับราคาหลักเอง", "Period prices can be limited by weekday and time window; outside it the list price applies.", "时段价可限定星期与时间段，之外自动恢复标价。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างราคาช่วงเวลาลด 10% ทั้งหมวดสำหรับบางสาขา", "Order the steps to create a 10%-off period price for a category at some branches", "为部分门店的某类别创建减 10% 时段价的步骤排序"],
      items: [
        ["เปิดโหมดแก้ไข กด \"ตั้งราคารายกลุ่มสินค้า\"", "Enable editing, press \"Group pricing\"", "开启编辑，点「按商品组定价」"],
        ["ตั้งชื่อและประเภทราคา", "Set the name and price type", "填写名称与价格类型"],
        ["เลือก \"ทั้งหมวด\" + แบรนด์/หมวด", "Choose \"Category\" + brand/category", "选「整个类别」+ 品牌/类别"],
        ["กำหนดช่วงเวลาและเลือกสาขา", "Set the period and choose branches", "设时段并选门店"],
        ["เลือก \"ลดเป็น %\" ใส่ 10 ดูตัวอย่าง แล้วกด \"บันทึกราคา\"", "Choose \"% off\", enter 10, check the preview, press \"Save price\"", "选「按%减」输入 10，查看预览后点「保存价格」"],
      ],
      explain: ["แผงเรียงตามขั้น ① ชื่อ ② สินค้า ③ ช่วงเวลา ④ สาขา ⑤ ราคา แล้วบันทึก", "The panel follows ① name ② products ③ period ④ branches ⑤ price, then save.", "面板顺序：①名称 ②商品 ③时段 ④门店 ⑤价格，然后保存。"],
    },
  ],
  "product-import-prices": [
    {
      q: ["ฝ่ายจัดซื้อส่งไฟล์ราคาแบรนด์มา คอลัมน์ชื่อ \"Item Code\" และ \"RRP\" ไม่ใช่เทมเพลตของระบบ ต้องทำอย่างไร", "Purchasing sends a brand price file with columns \"Item Code\" and \"RRP\" — not the system template. What do you do?", "采购发来品牌价目表，列名为「Item Code」和「RRP」，不是系统模板，怎么办？"],
      choices: [
        ["ต้องพิมพ์ใหม่ลงเทมเพลตทั้งหมด", "Retype it all into the template", "全部重新录入模板"],
        ["นำเข้าไม่ได้", "It can't be imported", "无法导入"],
        ["นำเข้าได้เลย — AI จับคู่คอลัมน์ SKU/ราคาให้ ตรวจและแก้การจับคู่ก่อนไปต่อ", "Import it — AI maps SKU/price columns; check and fix the mapping before continuing", "直接导入 — AI 匹配 SKU/价格列，继续前核对并修正"],
        ["เปลี่ยนชื่อไฟล์เป็น template.xlsx", "Rename the file to template.xlsx", "把文件改名为 template.xlsx"],
      ],
      answer: 2,
      explain: ["ไฟล์ของตัวเองใช้ได้ ขอแค่มีคอลัมน์ SKU และราคา AI ช่วยอ่านคอลัมน์ และเราตรวจการจับคู่ได้ก่อนพรีวิว", "Your own file works if it has SKU and price columns; AI reads them and you can check the mapping before the preview.", "自有文件只要有 SKU 和价格列即可；AI 识别列，预览前可核对映射。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนำเข้าราคาจากไฟล์ Excel", "Order the steps to import prices from an Excel file", "从 Excel 导入价格的步骤排序"],
      items: [
        ["เปิดโหมดแก้ไข แล้วดาวน์โหลดเทมเพลต (กรองสินค้าได้)", "Enable editing and download the template (filterable)", "开启编辑并下载模板（可筛选）"],
        ["กรอกช่องสีเหลืองในเครื่อง", "Fill the yellow cells offline", "在本地填写黄色格"],
        ["กด \"นำเข้าราคา\" แล้วเลือกไฟล์", "Press \"Import prices\" and choose the file", "点「导入价格」并选择文件"],
        ["ตรวจพรีวิว ผ่าน/เตือน/ผิด ใส่ชื่อชุดและติ๊กยืนยัน", "Review pass/warn/error, name the batch and tick", "核对通过/警告/错误，填写批次名并勾选"],
        ["กด \"ยืนยันนำเข้า\" แล้วดูที่ประวัติราคา", "Press \"Confirm import\" and check Price history", "点「确认导入」并查看价格历史"],
      ],
      explain: ["เทมเพลต → กรอก → นำเข้า → ตรวจพรีวิว → ยืนยัน (บันทึก 1 ชุด ย้อนกลับได้)", "Template → fill → import → review → confirm (one batch, undoable).", "模板 → 填写 → 导入 → 预览核对 → 确认（一批，可撤销）。"],
    },
  ],
  "promo-create": [
    {
      q: ["ต้องการโปร \"MOVA-Z200 ลด 10% เมื่อซื้อ 2 ชิ้นขึ้นไป\" ที่พนักงานเป็นคนกดใช้ ควรเลือกแบบไหนและตั้งอะไร", "You want \"MOVA-Z200 10% off when buying 2 or more\", applied by staff. Which type and settings?", "想要「MOVA-Z200 买 2 件以上减 10%」由店员点选使用，选哪种类型怎么设？"],
      choices: [
        ["คูปองท้ายบิล ขั้นต่ำ 2 บาท", "Bill coupon with a minimum of 2", "整单券，最低消费 2"],
        ["ลดราคาสินค้าที่เลือก: เพิ่ม MOVA-Z200 ซื้อขั้นต่ำ 2 ลด 10%", "Discount selected products: add MOVA-Z200, min qty 2, 10% off", "指定商品减价：添加 MOVA-Z200，最少 2 件，减 10%"],
        ["ซื้อแล้วแถมสินค้า", "Buy & get a free item", "买赠"],
        ["ราคาช่วงเวลาทั้งแบรนด์", "A brand-wide period price", "整个品牌的时段价"],
      ],
      answer: 1,
      explain: ["ส่วนลดสินค้าที่เลือกกำหนดสินค้าและจำนวนขั้นต่ำต่อบรรทัดได้ หน้าร้านเห็นจุดสีฟ้าแล้วกด % เลือกโปร", "Product discounts set the items and a per-line minimum; the till shows a blue dot and staff tap % to pick it.", "商品折扣可设商品与每行最少件数；收银显示蓝点，店员点 % 选择。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างโปรด้วยปุ่ม \"สร้างโปร\"", "Order the steps to create a promo with \"New promotion\"", "用「新建促销」创建促销的步骤排序"],
      items: [
        ["กด \"สร้างโปร\" และเลือกแบบโปร", "Press \"New promotion\" and pick the type", "点「新建促销」并选择类型"],
        ["กรอกเงื่อนไขของแบบนั้น (สินค้า/ของแถม/ส่วนลด/รหัส)", "Fill that type's conditions (products/gifts/discount/code)", "填写该类型条件（商品/赠品/折扣/券码）"],
        ["ตั้งเมื่อไร / ที่ไหน", "Set when / where", "设置时间/门店"],
        ["ตรวจชื่อ ติ๊ก \"เปิดใช้งานทันที\" และอ่านประโยคสรุป", "Check the name, tick \"Turn on now\" and read the summary", "检查名称，勾选「立即启用」并阅读摘要"],
        ["กดปุ่มบันทึก", "Press save", "点保存"],
      ],
      explain: ["เลือกแบบ → เงื่อนไข → เวลา/สาขา → ชื่อ/เปิดใช้/สรุป → บันทึก", "Type → conditions → when/where → name/on/summary → save.", "类型 → 条件 → 时间/门店 → 名称/启用/摘要 → 保存。"],
    },
  ],
  "promo-gift-choice": [
    {
      q: ["โปรแถมแบบ \"ได้ 1 ชิ้น\" ตัวหลักคือ A สำรอง 1 คือ B วันนี้ A หมดที่สาขา ลูกค้าซื้อสินค้าหลัก จะเกิดอะไรขึ้น", "A \"Gets one\" gift promo: first is A, backup 1 is B. A is out at the branch today and a customer buys the main item. What happens?", "「赠送一件」：首选 A，备选1 为 B。今天门店 A 缺货，顾客购买主商品，会怎样？"],
      choices: [
        ["ชำระเงินไม่ได้", "Payment is blocked", "无法付款"],
        ["ลูกค้าได้ทั้ง A และ B", "The customer gets both A and B", "顾客同时获得 A 和 B"],
        ["ระบบใส่ B ให้อัตโนมัติ (ตัวถัดไปที่ขายได้)", "B is added automatically (the next sellable option)", "系统自动加入 B（下一个可售选项）"],
        ["ต้องสร้างโปรใหม่", "A new promo must be created", "必须新建促销"],
      ],
      answer: 2,
      explain: ["ระบบเลือกตัวแรกตามลำดับที่ขายได้ (เปิดขาย ไม่ถูกระงับ ของพอ) A หมดจึงใช้ B", "The first option in order that can be sold (on sale, not blocked, enough stock) is used; A is out so B is used.", "按顺序选第一个可售选项（已上架、未停售、库存足够）；A 缺货则用 B。"],
    },
    {
      q: ["ลูกค้าอยากได้ของแถมสำรอง (B) แทนตัวหลัก (A) ที่ยังมีของ พนักงานทำได้ไหม", "The customer prefers backup gift B over first gift A (which is in stock). Can staff do that?", "顾客想要备选 B 而不是有货的首选 A，店员可以操作吗？"],
      choices: [
        ["ได้ — กด \"เปลี่ยนของแถม\" ที่บรรทัดของแถมในตะกร้าแล้วเลือก B", "Yes — tap \"Change gift\" on the gift line in the cart and choose B", "可以 — 在购物车赠品行点「更换赠品」选 B"],
        ["ไม่ได้ ต้องให้หลังบ้านแก้ลำดับ", "No, the back office must reorder", "不行，需后台调整顺序"],
        ["ได้ โดยลบของแถมแล้วเพิ่ม B เป็นสินค้าขายราคาเต็ม", "Yes, by deleting the gift and adding B at full price", "可以，删除赠品再按全价加 B"],
        ["ได้เฉพาะผู้จัดการสาขา", "Only branch managers can", "只有店长可以"],
      ],
      answer: 0,
      explain: ["แบบ \"ได้ 1 ชิ้น\" หน้าร้านเปลี่ยนตัวเลือกได้จากเมนู \"เปลี่ยนของแถม\" ตัวที่หมด/ระงับจะเลือกไม่ได้", "With \"Gets one\" the till can switch via \"Change gift\"; out-of-stock/blocked options are disabled.", "「赠送一件」可在门店通过「更换赠品」切换，缺货/停售选项不可选。"],
    },
    {
      q: ["ของแถมทุกตัวในกลุ่มหมดหมด และไม่ได้ติ๊ก \"ถ้าของแถมหมด ยังขายสินค้าหลักได้\" ผลที่หน้าร้านคืออะไร", "Every gift option is out and \"If gifts run out, still allow the sale\" wasn't ticked. What happens at the till?", "所有赠品选项都缺货，且未勾选「赠品缺货仍可销售」，门店会怎样？"],
      choices: [
        ["ระบบข้ามของแถมให้เอง", "The gift is skipped automatically", "系统自动跳过赠品"],
        ["ลูกค้าได้ส่วนลดแทน", "The customer gets a discount instead", "顾客改得折扣"],
        ["ระบบเลือกสินค้าอื่นแถมแทน", "Another product is given instead", "系统改赠其他商品"],
        ["ของแถมตัวแรกยังอยู่ในตะกร้าแต่ชำระไม่ผ่าน จนกว่าพนักงานจะเอาของแถมที่หมดออก หรือมีการเติมของ/เพิ่มสำรอง", "The first gift stays in the cart but payment fails until staff remove the out-of-stock gift, or it is restocked / given a backup", "首选赠品仍在购物车但无法付款，直到店员移除缺货赠品，或补货/添加备选"],
      ],
      answer: 3,
      explain: ["ไม่ติ๊ก = ไม่ข้ามของแถมให้เอง พนักงานต้องกดเอาออกทีละบิล ควรติ๊กไว้ หรือใส่สำรองที่ของเยอะ", "Unticked = never skipped automatically; staff must remove it on each bill. Tick it, or add a well-stocked backup.", "未勾选 = 不会自动跳过；店员须逐单移除。建议勾选或添加库存充足的备选。"],
    },
    {
      q: ["ตัวเลือก \"ได้ทุกชิ้น / ได้ 1 ชิ้น\" ไม่ปรากฏในขั้นแถมอะไร เพราะอะไร", "The \"Gets all / Gets one\" choice doesn't appear in the gift step. Why?", "赠品步骤中没有出现「全部赠送/赠送一件」选项，为什么？"],
      choices: [
        ["ยังไม่ได้เปิดโหมดแก้ไข", "Editing isn't on", "未开启编辑"],
        ["ยังมีของแถมแค่ 1 ตัว — ต้องเพิ่มอย่างน้อย 2 ตัว", "There's only 1 gift — add at least 2", "只有 1 个赠品 — 需至少添加 2 个"],
        ["ต้องเลือก \"สินค้าใดก็ได้\" ก่อน", "You must choose \"Any product\" first", "需先选「任意商品」"],
        ["แบรนด์ไม่รองรับ", "The brand doesn't support it", "品牌不支持"],
      ],
      answer: 1,
      explain: ["ตัวเลือกนี้ขึ้นเมื่อมีของแถมตั้งแต่ 2 ตัวขึ้นไป", "The choice appears once there are 2 or more gifts.", "有 2 个及以上赠品时才出现该选项。"],
    },
    {
      q: ["ระงับขายของแถมตัวหลัก (A) เพราะพบปัญหา โปรแถมแบบ \"ได้ 1 ชิ้น\" ที่มี B เป็นสำรองจะเป็นอย่างไร", "You block the first gift A due to a defect. What happens to the \"Gets one\" promo with B as backup?", "因质量问题停售首选赠品 A，以 B 为备选的「赠送一件」促销会怎样？"],
      choices: [
        ["ใช้ B แทนโดยอัตโนมัติ — A จะเลือกไม่ได้ที่หน้าร้าน", "B is used automatically — A can't be chosen at the till", "自动改用 B — 门店无法选 A"],
        ["โปรหยุดทำงานทั้งหมด", "The whole promo stops", "整个促销停止"],
        ["ยังแถม A ต่อ", "A is still given", "仍赠送 A"],
        ["ต้องลบ A ออกจากโปรก่อนจึงจะขายได้", "A must be removed from the promo before selling", "必须先从促销中删除 A 才能销售"],
      ],
      answer: 0,
      explain: ["ของแถมที่ถูกระงับขายนับว่าขายไม่ได้ ระบบข้ามไปตัวสำรองถัดไปเอง", "A blocked gift counts as unsellable, so the next backup is used automatically.", "停售的赠品视为不可售，系统自动使用下一个备选。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างโปร \"ซื้อเครื่องดูดฝุ่น แถม 1 ชิ้น: ไส้กรอง → ถุงเก็บฝุ่น\"", "Order the steps for \"Buy a vacuum, get 1: filter → dust bag\"", "「买吸尘器送 1 件：滤网 → 集尘袋」的步骤排序"],
      items: [
        ["กด \"สร้างโปร\" เลือก \"ซื้อแล้วแถมสินค้า\"", "Press \"New promotion\", choose \"Buy & get a free item\"", "点「新建促销」选「买赠」"],
        ["ค้นและเพิ่มเครื่องดูดฝุ่นในขั้นลูกค้าซื้ออะไร", "Search and add the vacuum under what's bought", "在购买商品中搜索添加吸尘器"],
        ["เพิ่มไส้กรองและถุงเก็บฝุ่นเป็นของแถม แล้วเลือก \"ได้ 1 ชิ้น\"", "Add filter and dust bag as gifts, choose \"Gets one\"", "添加滤网和集尘袋为赠品，选「赠送一件」"],
        ["จัดลำดับให้ไส้กรองเป็นตัวหลัก ถุงเก็บฝุ่นเป็นสำรอง", "Order filter first, dust bag as backup", "排序：滤网为首选，集尘袋为备选"],
        ["ตั้งเวลา/สาขา อ่านสรุป แล้วกด \"บันทึกของแถม\"", "Set when/where, read the summary, press \"Save gift\"", "设时间/门店，阅读摘要，点「保存赠品」"],
      ],
      explain: ["แบบโปร → สินค้าที่ต้องซื้อ → ของแถม 2 ตัว + ได้ 1 ชิ้น → ลำดับสำรอง → เวลา/สรุป/บันทึก", "Type → what's bought → 2 gifts + Gets one → backup order → when/summary/save.", "类型 → 购买商品 → 2 个赠品+赠送一件 → 备选顺序 → 时间/摘要/保存。"],
    },
    {
      q: ["อยากให้ลูกค้าซื้อ 2 เครื่องได้ของแถม 2 ชุด ต้องตั้งอะไร", "You want buying 2 units to give 2 gift sets. What do you set?", "想让买 2 台送 2 套赠品，需设置什么？"],
      choices: [
        ["ซื้อขั้นต่ำ 2", "Min. quantity 2", "最少 2 件"],
        ["จำนวนของแถม 2", "Gift qty 2", "赠送数量 2"],
        ["ได้ทุกชิ้น", "Gets all of them", "全部赠送"],
        ["\"แถมทุกชิ้นที่ซื้อ\"", "\"One set per item\"", "「每件一套」"],
      ],
      answer: 3,
      explain: ["\"แถมทุกชิ้นที่ซื้อ\" = ซื้อ 2 ได้ 2 ชุด · \"แถม 1 ชุดต่อบิล\" = ซื้อกี่ชิ้นก็ได้ 1 ชุด", "\"One set per item\" = buy 2, get 2 · \"1 set per bill\" = one set however many are bought.", "「每件一套」= 买 2 送 2 ·「每单一套」= 无论买多少送一套。"],
    },
  ],
  "promo-coupon": [
    {
      q: ["ต้องการ \"ซื้อครบ 3,000 ลด 200\" ทั้งบิล ควรตั้งอย่างไร", "You want \"spend 3,000, get 200 off\" on the whole bill. How do you set it?", "想要整单「满 3,000 减 200」，应如何设置？"],
      choices: [
        ["ลดราคาสินค้าที่เลือก ลด 200", "Discount selected products, 200 off", "指定商品减价，减 200"],
        ["ลดท้ายบิล/คูปอง › ลดเป็นบาท 200 · ซื้อครบขั้นต่ำ 3000", "Bill discount/coupon › Baht off 200 · minimum spend 3000", "整单折扣/优惠券 › 按金额 200 · 最低消费 3000"],
        ["ลดท้ายบิล › ลดเป็น % 200", "Bill discount › 200 percent", "整单折扣 › 按 % 200"],
        ["ราคาช่วงเวลา ลด 200 ทุกสินค้า", "A period price 200 off everything", "全部商品时段价减 200"],
      ],
      answer: 1,
      explain: ["ส่วนลดท้ายบิลคิดจากยอดรวม ใส่ \"ลดเป็นบาท\" + \"ซื้อครบขั้นต่ำ\" ส่วน % ต้องน้อยกว่า 100", "A bill discount uses the total: \"Baht off\" + \"Minimum spend\"; percent must be under 100.", "整单折扣按总额：「按金额」+「最低消费」；百分比须小于 100。"],
    },
    {
      q: ["คูปอง VIP ลด 10% ตั้ง \"ใครใช้ได้ = VIP\" พนักงานพิมพ์รหัสแล้วใช้ไม่ได้ สาเหตุที่น่าจะเป็นคืออะไร", "A VIP 10% coupon (\"Who = VIP\") won't apply when staff type the code. Most likely cause?", "VIP 9 折券（适用=VIP），店员输入券码却无法使用，最可能的原因？"],
      choices: [
        ["รหัสต้องพิมพ์ตัวเล็ก", "The code must be lowercase", "券码必须小写"],
        ["ต้องมีของแถมก่อน", "A gift is needed first", "需先有赠品"],
        ["ยังไม่ได้เลือกลูกค้าในบิล — คูปองที่จำกัดกลุ่ม/ต่อคนต้องผูกลูกค้าก่อน", "No customer attached to the bill — segment/per-customer coupons need one", "账单未选择顾客 — 限定群体/每人次数的券需先关联顾客"],
        ["คูปองใช้ได้เฉพาะออนไลน์", "Coupons are online only", "券仅限线上"],
      ],
      answer: 2,
      explain: ["จำกัดกลุ่มลูกค้าหรือจำนวนต่อคน ระบบต้องรู้ว่าลูกค้าคือใคร จึงต้องเลือกลูกค้าในบิลก่อน", "With segment or per-customer limits the system must know the customer, so attach one first.", "限定群体或每人次数时系统需知道顾客身份，须先选择顾客。"],
    },
    {
      q: ["ตั้งคูปองลด 15% แต่กังวลว่าบิลใหญ่ ๆ จะลดเยอะเกินงบ ควรทำอย่างไร", "A 15% coupon might give too much on big bills. What should you do?", "15% 优惠券可能让大额账单优惠过多，应怎么做？"],
      choices: [
        ["ใส่ \"ลดสูงสุด (บาท)\" เช่น 500", "Set \"Max off\", e.g. 500", "设置「最高优惠」，如 500"],
        ["เปลี่ยนเป็น 1.5%", "Change it to 1.5%", "改为 1.5%"],
        ["จำกัดให้ใช้ได้รวม 1 ครั้ง", "Limit total uses to 1", "总次数限 1 次"],
        ["ห้ามใช้กับลูกค้าใหม่", "Exclude new customers", "排除新客"],
      ],
      answer: 0,
      explain: ["แบบ % มีช่อง \"ลดสูงสุด\" กันส่วนลดเกินงบ ตัวอย่างใต้ช่องแสดงผลทันที", "Percent coupons have a \"Max off\" cap; the example below updates instantly.", "百分比券有「最高优惠」封顶，下方示例即时更新。"],
    },
    {
      q: ["พิมพ์รหัสคูปอง \"ปีใหม่2026\" ในช่องรหัส แต่ระบบไม่รับตัวอักษรไทย ควรทำอย่างไร", "You type a Thai-word code into the code box and the Thai letters are rejected. What should you do?", "在券码框输入泰文券码，泰文字母不被接受，应怎么做？"],
      choices: [
        ["ใช้ช่องชื่อแคมเปญแทน", "Use the campaign name instead", "改用活动名称"],
        ["ปล่อยว่างไว้", "Leave it empty", "留空"],
        ["ติดต่อไอทีเพื่อเปิดภาษาไทย", "Ask IT to enable Thai", "请 IT 开启泰文"],
        ["ใช้ A–Z ตัวเลข และ - ยาว 3–30 ตัว เช่น NEWYEAR26 หรือกด \"สุ่มใหม่\"", "Use A–Z, digits and -, 3–30 characters, e.g. NEWYEAR26, or press \"Random\"", "使用 A–Z、数字和 -，3–30 位，如 NEWYEAR26，或点「随机」"],
      ],
      answer: 3,
      explain: ["รหัสคูปองรับเฉพาะ A–Z 0–9 และ - (แปลงเป็นตัวใหญ่ให้) เพื่อให้พิมพ์ที่หน้าร้านได้ง่าย", "Codes accept only A–Z, 0–9 and - (auto-uppercased) so they're easy to type at the till.", "券码仅接受 A–Z、0–9 和 -（自动大写），便于门店输入。"],
    },
    {
      q: ["ลูกค้ามียอด 2,700 และมีคูปอง \"ซื้อครบ 3,000 ลด 200\" หน้าร้านจะเห็นอะไร", "A customer's bill is 2,700 and there's a \"spend 3,000 get 200 off\" coupon. What does the till show?", "顾客账单 2,700，有「满 3,000 减 200」券，门店会看到什么？"],
      choices: [
        ["ระบบลด 200 ให้ทันที", "200 off is applied immediately", "立即减 200"],
        ["แถบ \"ซื้อเพิ่มอีก 300 ได้โปร …\" ช่วยชวนลูกค้าซื้อเพิ่ม", "An \"Add 300 more for …\" nudge to upsell", "「再买 300 可享 …」提示，便于加购"],
        ["ไม่มีอะไรขึ้นเลย", "Nothing at all", "什么都不显示"],
        ["ข้อความผิดพลาด", "An error message", "错误信息"],
      ],
      answer: 1,
      explain: ["เมื่อยอดใกล้ถึงขั้นต่ำ หน้าร้านแสดงว่าต้องซื้อเพิ่มอีกเท่าไรจึงได้โปร เมื่อถึงแล้วจะขึ้นการ์ด \"แนะนำ … ใช้เลย\"", "Near the minimum the till shows how much more is needed; once reached a \"Suggested … Apply\" card appears.", "接近门槛时门店提示还差多少；达到后显示「推荐 … 使用」卡片。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างคูปอง NEWYEAR26 ลด 5% สำหรับทุกคน ใช้ได้รวม 500 ครั้ง", "Order the steps to create coupon NEWYEAR26, 5% off, everyone, 500 uses total", "创建券 NEWYEAR26（减 5%、所有人、共 500 次）的步骤排序"],
      items: [
        ["กด \"สร้างโปร\" เลือก \"ลดท้ายบิล / คูปอง\"", "Press \"New promotion\", choose \"Bill discount / coupon\"", "点「新建促销」选「整单折扣/优惠券」"],
        ["เลือก \"ลดเป็น %\" ใส่ 5", "Choose \"Percent off\", enter 5", "选「百分比」输入 5"],
        ["ตั้งรหัส NEWYEAR26 · ใครใช้ได้ = ทุกคน · ใช้ได้รวม 500", "Code NEWYEAR26 · Who = Everyone · Total uses 500", "券码 NEWYEAR26 · 适用=所有人 · 总次数 500"],
        ["ตั้งช่วงวันและสาขา", "Set dates and branches", "设日期和门店"],
        ["อ่านสรุปแล้วกด \"บันทึกคูปอง\"", "Read the summary and press \"Save coupon\"", "阅读摘要后点「保存优惠券」"],
      ],
      explain: ["แบบโปร → ค่าลด → รหัส/สิทธิ์ → เวลา/สาขา → สรุปและบันทึก", "Type → discount → code/limits → when/where → summary and save.", "类型 → 折扣 → 券码/限制 → 时间/门店 → 摘要并保存。"],
    },
  ],
  "promo-by-product": [
    {
      q: ["ลูกค้าถามว่า \"กล้องรุ่นนี้ถ้าซื้อจะได้อะไรแถมไหม\" แต่ในมุมมองตามสินค้าไม่มีป้ายโปรเลย ทั้งที่จำได้ว่าเคยมีโปร ควรตรวจอะไร", "A customer asks about gifts on a camera; the by-product view shows no tags, but you remember a promo. What do you check?", "顾客问某相机有无赠品；按商品视图没有标签，但记得曾有促销，应查什么？"],
      choices: [
        ["สลับเป็น \"ทั้งหมด (รวมหมดอายุ/ปิด)\" ดูว่าโปรหมดอายุหรือถูกปิดไปแล้ว", "Switch to \"All (incl. expired/off)\" to see if it ended or was turned off", "切换到「全部（含过期/停用）」查看是否已过期或停用"],
        ["รีสตาร์ตเครื่อง", "Restart the device", "重启设备"],
        ["สร้างโปรใหม่ทันที", "Create a new promo immediately", "立即新建促销"],
        ["ไปดูที่หน้าสต๊อก", "Look at the stock page", "去看库存页"],
      ],
      answer: 0,
      explain: ["ค่าเริ่มต้นแสดงเฉพาะ \"ใช้อยู่ + ตั้งเวลาไว้\" โปรที่หมดอายุหรือปิดต้องเปลี่ยนเป็น \"ทั้งหมด\" จึงเห็น", "By default only \"Live + scheduled\" shows; expired or switched-off promos appear under \"All\".", "默认只显示「进行中+已排期」；过期或停用的需切换到「全部」。"],
    },
    {
      q: ["อยากรู้ว่าสินค้า X ถูกใช้เป็น \"ของแถม\" ในโปรอื่นบ้างไหม (เพื่อกันสต๊อกไม่พอ) ใช้ตัวกรองไหน", "You want to know whether item X is given away as a gift in other promos (to plan stock). Which filter?", "想知道商品 X 是否在其他促销中作为赠品（以规划库存），用哪个筛选？"],
      choices: [
        ["🎁 ซื้อแล้วแถม", "🎁 Buy & get", "🎁 买赠"],
        ["🏷️ ส่วนลดสินค้า", "🏷️ Product discount", "🏷️ 商品折扣"],
        ["🎀 เป็นของแถม", "🎀 Is a gift", "🎀 作为赠品"],
        ["ตัวกรองแบรนด์", "The brand filter", "品牌筛选"],
      ],
      answer: 2,
      explain: ["🎀 เป็นของแถม = สินค้านี้ถูกแจกในโปรอื่น ใช้วางแผนสต๊อกของแถม", "🎀 Is a gift = this item is given away in another promo — useful for gift stock planning.", "🎀 作为赠品 = 该商品在其他促销中被赠送 — 便于规划赠品库存。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตอบลูกค้าว่าสินค้ามีโปรอะไร แล้วแก้โปรที่ตั้งผิด", "Order the steps to tell a customer an item's promos, then fix a wrong promo", "告诉顾客商品有何促销并修正错误促销的步骤排序"],
      items: [
        ["เปิดหน้าแคมเปญ กด \"ตามสินค้า\"", "Open Campaigns and press \"By product\"", "打开活动页点「按商品」"],
        ["พิมพ์ชื่อสินค้าหรือ SKU", "Type the product name or SKU", "输入商品名或 SKU"],
        ["อ่านป้ายสี: ชนิดโปรและสถานะ", "Read the coloured tags: type and status", "查看彩色标签：类型与状态"],
        ["กดป้ายโปรที่ผิดเพื่อเปิดแก้ทีละขั้น แล้วบันทึก", "Click the wrong promo's tag to edit step by step, then save", "点错误促销标签逐步编辑后保存"],
      ],
      explain: ["สลับมุมมอง → ค้นหา → อ่านป้าย → กดป้ายเพื่อแก้", "Switch view → search → read tags → click a tag to edit.", "切换视图 → 搜索 → 看标签 → 点标签编辑。"],
    },
  ],
  "promo-usage": [
    {
      q: ["หัวหน้าอยากรู้ว่าคูปอง NEWYEAR26 ถูกใช้ที่สาขาไหนมากที่สุดในเดือนนี้ ควรทำอย่างไร", "A manager wants to know which branch used coupon NEWYEAR26 most this month. What do you do?", "主管想知道本月哪家门店用 NEWYEAR26 最多，怎么做？"],
      choices: [
        ["นับจากใบเสร็จทีละใบ", "Count receipts one by one", "逐张数小票"],
        ["แท็บ \"วิเคราะห์การใช้งาน\" ตั้งช่วงวันเดือนนี้ + แคมเปญนั้น แล้วเลือกแยกตาม \"สาขา\"", "\"Usage analytics\": this month + that campaign, then break down by \"Branch\"", "「使用分析」：选本月+该活动，再按「门店」拆分"],
        ["ดูที่หน้าสต๊อก", "Check the stock page", "看库存页"],
        ["เปิดมุมมองตามสินค้า", "Open the by-product view", "打开按商品视图"],
      ],
      answer: 1,
      explain: ["ตัวกรองช่วงวัน/แคมเปญ แล้วแยกตามมิติ สาขา/แบรนด์/พนักงาน/ช่วงเวลา ตอบได้ทันที", "Filter dates/campaign, then break down by branch/brand/staff/time for an instant answer.", "筛选日期/活动后按门店/品牌/员工/时间拆分即可。"],
    },
    {
      q: ["ฝ่ายบัญชีต้องการรายละเอียดทุกบิลที่ใช้โปรในเดือนนี้พร้อมเลขบิลและส่วนลด ควรให้อะไร", "Accounting needs every bill that used a promo this month, with bill no. and discount. What do you give them?", "财务需要本月所有使用促销的账单明细（含单号与折扣），应提供什么？"],
      choices: [
        ["ภาพหน้าจอ KPI", "A screenshot of the KPIs", "KPI 截图"],
        ["รายชื่อแคมเปญ", "The campaign list", "活动列表"],
        ["ตั้งตัวกรองเดือนนี้ แล้วกด \"ดาวน์โหลด Excel\" — ได้รายการใช้ทุกบิล (วันที่ เลขบิล แคมเปญ โค้ด สินค้า สาขา พนักงาน ลูกค้า ส่วนลด ยอดสุทธิ)", "Filter this month and press \"Export to Excel\" — every use per bill (date, bill no., campaign, code, product, branch, staff, customer, discount, net)", "筛选本月后点「导出 Excel」— 每张账单的使用记录（日期、单号、活动、券码、商品、门店、员工、客户、折扣、净额）"],
        ["ข้อมูลจากมุมมองตามสินค้า", "The by-product view", "按商品视图"],
      ],
      answer: 2,
      explain: ["Excel จากแท็บนี้มีรายการใช้รายบิลตามตัวกรองที่ตั้ง เหมาะส่งต่อให้บัญชี", "The Excel export lists each use per bill for the current filter — ideal for accounting.", "该标签的 Excel 按当前筛选列出每张账单的使用记录，适合交给财务。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนประเมินว่าโปรหนึ่ง \"คุ้มไหม\"", "Order the steps to judge whether a promo is worth it", "评估某促销「是否值得」的步骤排序"],
      items: [
        ["เปิดแท็บ \"วิเคราะห์การใช้งาน\"", "Open \"Usage analytics\"", "打开「使用分析」"],
        ["ตั้งช่วงวันและเลือกแคมเปญนั้น", "Set dates and choose that campaign", "设日期并选该活动"],
        ["อ่าน จำนวนการใช้ · ส่วนลดรวม · ยอดขายที่เกิด", "Read uses · total discount · revenue driven", "查看 使用次数 · 折扣总额 · 带动销售"],
        ["แยกตามสาขา/พนักงานเพื่อหาจุดที่ใช้มาก/น้อย", "Break down by branch/staff to see where it's used", "按门店/员工拆分找出使用多少"],
        ["ตัดสินใจทำต่อ ปรับ หรือหยุด แล้วแก้ที่แท็บจัดการแคมเปญ", "Decide keep/tweak/stop and change it under Manage", "决定继续/调整/停止，并在管理标签修改"],
      ],
      explain: ["เปิดแท็บ → ตัวกรอง → ตัวเลขหลัก → แยกมิติ → ตัดสินใจและแก้แคมเปญ", "Open → filter → key numbers → breakdown → decide and edit.", "打开 → 筛选 → 关键指标 → 拆分 → 决策并修改。"],
    },
  ],
};

// สต๊อก & SN
const STOCK_MORE: QuizBank = {
  "stock-overview": [
    {
      q: ["อยู่หน้าภาพรวม เห็นสินค้าตัวหนึ่งใกล้หมดที่บางสาขา อยากดูสต๊อกทั้งหมดของสาขานั้น ทำอย่างไรเร็วที่สุด", "On the overview, a product is running low at one branch and you want that branch's whole stock. What's the quickest way?", "在概览中发现某商品在一家门店将缺货，想看该店全部库存，最快怎么做？"],
      choices: [
        ["กดสินค้าเปิดแผงขวา แล้วกดชื่อสาขา", "Click the product to open the right panel, then click the branch", "点击商品打开右侧面板，再点门店"],
        ["ดาวน์โหลด Excel แล้วค้นเอง", "Download Excel and search it yourself", "下载 Excel 自行查找"],
        ["ออกไปเปิดหน้าโอนย้าย", "Leave and open the transfers page", "离开并打开调拨页"],
        ["นำเข้าต้นทุนใหม่", "Import costs again", "重新导入成本"],
      ],
      answer: 0,
      explain: ["แผงสินค้าทางขวาเทียบทุกสาขาไว้ให้ กดชื่อสาขาจะไปแท็บรายสาขาของสาขานั้นทันที", "The right panel compares every branch; clicking one opens it in the By branch tab.", "右侧面板对比各门店，点击门店即进入「按门店」中的该店。"],
    },
    {
      q: ["หัวหน้าถามว่า \"สาขา A ขายได้จริงกี่ชิ้น\" คุณเห็นคงเหลือ 10 จอง 2 พักตรวจ 1 กันไว้ 1 ควรตอบเท่าไร", "Your manager asks how many units branch A can really sell. You see on hand 10, reserved 2, quarantine 1, held 1. What do you answer?", "主管问 A 店实际可卖几件。你看到在库 10、预留 2、待检 1、锁定 1，应回答多少？"],
      choices: [
        ["10 ชิ้น", "10", "10 件"],
        ["8 ชิ้น", "8", "8 件"],
        ["6 ชิ้น", "6", "6 件"],
        ["12 ชิ้น", "12", "12 件"],
      ],
      answer: 2,
      explain: ["พร้อมขาย = คงเหลือ − จอง − พักตรวจ − กันไว้ = 10 − 2 − 1 − 1 = 6", "Available = on hand − reserved − quarantine − held = 10 − 2 − 1 − 1 = 6.", "可售 = 在库 − 预留 − 待检 − 锁定 = 10 − 2 − 1 − 1 = 6。"],
    },
    {
      q: ["ตัวเลขทุกช่องในหน้าภาพรวมดูน้อยผิดปกติ ทั้งที่เมื่อวานยังปกติ ควรตรวจอะไรก่อน", "Every figure on the overview looks unusually low, though yesterday it was fine. What should you check first?", "概览页所有数字异常偏低，昨天还正常。应先检查什么？"],
      choices: [
        ["ตัวกรองสาขาว่ายังเลือกสาขาเดียวค้างไว้หรือไม่", "Whether a single branch is still selected in the branch filter", "门店筛选是否仍停留在单一门店"],
        ["ขอปรับสต๊อกเพิ่มทุกสาขาทันที", "Request stock increases at every branch right away", "立即为所有门店申请增加库存"],
        ["นำเข้าต้นทุนใหม่", "Import new costs", "导入新成本"],
        ["ลบมุมมองที่บันทึกไว้ทั้งหมด", "Delete all saved views", "删除所有已保存视图"],
      ],
      answer: 0,
      explain: ["ตัวกรองสาขาเปลี่ยนตัวเลขทั้งหน้า ค้างสาขาเดียวไว้คือสาเหตุที่พบบ่อยที่สุด ห้ามรีบแก้ยอด", "The branch filter changes every figure; a leftover single-branch filter is the usual cause — never rush to adjust stock.", "门店筛选会改变整页数字，遗留单店筛选是最常见原因 — 切勿急于调整库存。"],
    },
    {
      q: ["แถบตรวจสมุดเป็นสีเขียว แต่มีข้อความ \"มี 3 รายการไม่ระบุที่มา ควรตรวจ\" ควรทำอย่างไร", "The integrity bar is green but says \"3 entries without a source — review\". What should you do?", "核对栏为绿色，但提示「3 条无来源记录，需检查」。应怎么做？"],
      choices: [
        ["ไม่ต้องทำอะไร เพราะแถบเป็นสีเขียวแล้ว", "Nothing — the bar is green", "无需处理，因为已是绿色"],
        ["ยกเลิกบิลขายล่าสุด 3 บิล", "Void the last 3 sales", "作废最近 3 张销售单"],
        ["นับสต๊อกทั้งร้านใหม่ทันที", "Recount the whole store immediately", "立即全店重新盘点"],
        ["หาว่าใครเปลี่ยนยอดโดยไม่มีเอกสาร และทำไม (เช่นดูความผิดปกติ \"ปรับยอดไม่ระบุที่มา\")", "Find who changed stock without a document and why (e.g. the \"Unexplained adjust\" anomaly)", "查明谁在无单据情况下改了库存及原因（如查看「无来源调整」异常）"],
      ],
      answer: 3,
      explain: ["ยอดอาจตรง แต่การเปลี่ยนยอดที่ไม่มีที่มาเป็นจุดเสี่ยง ต้องสืบหาผู้ทำและเหตุผล", "Balances may match, but changes without a source are a risk — trace who did them and why.", "数量可能一致，但无来源变动存在风险，需查明操作人与原因。"],
    },
  ],
  "stock-products-sn": [
    {
      q: ["ลูกค้าถือเลขบิลมาถามว่าได้เครื่อง SN อะไรไป แต่จำได้แค่รุ่น ควรทำอย่างไรเร็วที่สุด", "A customer has a bill number and asks which serial they got; you only know the model. What's fastest?", "顾客拿着单号问拿到的是哪个 SN，你只知道型号。最快的做法是？"],
      choices: [
        ["ค้นรุ่นในแท็บสินค้า & SN → กดสินค้า → พิมพ์เลขบิลในช่อง \"ค้นหา SN / เลขบิล\"", "Search the model in Products & serials → open it → type the bill in \"Search SN / bill\"", "在「商品与SN」搜型号 → 打开 → 在「搜索SN/单号」输入单号"],
        ["ดาวน์โหลด Excel ทุกสาขามาหาเอง", "Download every branch's Excel and look manually", "下载所有门店 Excel 手动查找"],
        ["สร้างใบนับ SN", "Open a serial count", "创建 SN 盘点"],
        ["ขอปรับสต๊อก", "Request a stock adjustment", "申请库存调整"],
      ],
      answer: 0,
      explain: ["ช่องค้นหาในรายการ SN ค้นได้ทั้ง SN และเลขบิล จึงเจอแถวของบิลนั้นทันที", "The serial-list search matches both serials and bill numbers, so the bill's row appears at once.", "SN 列表搜索可匹配 SN 与单号，立即找到该单据所在行。"],
    },
    {
      q: ["สาขา B คอลัมน์ \"ต่าง\" ของรุ่นหนึ่งเป็น +2 หมายความว่าอะไร และควรทำอะไรต่อ", "At branch B a model shows \"Diff\" +2. What does it mean and what next?", "B 店某型号「差异」为 +2，代表什么？下一步？"],
      choices: [
        ["มีของเกิน 2 ชิ้น ให้ขอปรับลดทันที", "2 extra units — request a decrease now", "多出 2 件，立即申请调减"],
        ["ยอดระบบมากกว่า SN ที่อยู่ในสาขา 2 ชิ้น — ควรนับ/สแกนยืนยันก่อน", "System qty is 2 above the serials at the branch — count/scan to confirm first", "系统数量比在店 SN 多 2 — 应先盘点/扫码确认"],
        ["มี SN ขายไปแล้ว 2 ชิ้น ซึ่งเป็นเรื่องปกติ", "2 serials were sold — that's normal", "已售 2 个 SN，属正常"],
        ["ระบบคำนวณผิด ไม่ต้องสนใจ", "The system is wrong — ignore it", "系统算错，忽略即可"],
      ],
      answer: 1,
      explain: ["ต่าง = ยอดในระบบ − SN ในสาขา ค่า + แปลว่าระบบมากกว่า SN ที่เห็น ต้องนับยืนยันก่อนแก้ยอด", "Diff = on hand − serials at the branch; + means the system has more than the serials found. Confirm by counting before fixing.", "差异 = 系统库存 − 在店 SN，正数表示系统多于实际 SN，修正前需盘点确认。"],
    },
    {
      q: ["ลูกค้าอยากได้รุ่นหนึ่ง สาขาคุณหมด แต่สาขา C มี 3 ชิ้น วิธีที่เร็วและถูกต้องคืออะไร", "A customer wants a model your branch is out of; branch C has 3. What's the quick, correct way?", "顾客要的型号本店缺货，C 店有 3 件。快速正确的做法？"],
      choices: [
        ["โทรให้สาขา C ส่งมาเลยโดยไม่ต้องมีเอกสาร", "Phone branch C to send it with no paperwork", "电话让 C 店直接寄来，无需单据"],
        ["ขอปรับเพิ่มสต๊อกสาขาตัวเองก่อนแล้วขาย", "Adjust your own stock up, then sell", "先调增本店库存再销售"],
        ["สร้างใบนับ SN ที่สาขา C", "Open a serial count at branch C", "在 C 店创建 SN 盘点"],
        ["กด \"ขอโอนจากสาขานี้\" ที่แถวสาขา C — ได้ใบขอโอนที่กรอกสาขา สินค้า และจำนวนให้แล้ว", "Click \"Request transfer\" on branch C's row — a request pre-filled with branch, product and qty", "在 C 店行点「申请调拨」— 生成已预填门店、商品与数量的申请"],
      ],
      answer: 3,
      explain: ["ปุ่มขอโอนเปิดใบขอโอนที่กรอกข้อมูลให้ ของเดินทางมีเอกสารและสมุดบันทึกครบ", "The request button opens a pre-filled transfer request so the movement is documented and logged.", "申请调拨按钮打开预填申请，货物流转有单据且记入流水。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนหาว่า SN ของรุ่นหนึ่งอยู่สาขาไหนบ้าง", "Order the steps to find which branches hold a model's serials", "排列查找某型号 SN 所在门店的步骤"],
      items: [
        ["เปิดแท็บ \"สินค้า & SN\"", "Open the \"Products & serials\" tab", "打开「商品与SN」标签"],
        ["พิมพ์ชื่อรุ่นหรือ SKU ในช่องค้นหาสินค้า", "Type the model or SKU in the product search", "在商品搜索框输入型号或 SKU"],
        ["กดแถวสินค้าเพื่อเปิดรายละเอียด", "Click the product row to open details", "点击商品行打开详情"],
        ["ดูตารางแยกรายสาขา แล้วกด \"ดู SN สาขานี้\"", "Read the per-branch table and click \"Serials here\"", "查看按门店表并点「看本店SN」"],
      ],
      explain: ["แท็บ → ค้นสินค้า → เปิดสินค้า → ดูรายสาขาและกรอง SN ของสาขานั้น", "Tab → search → open the product → read the branch table and filter that branch's serials.", "标签 → 搜索 → 打开商品 → 看门店表并筛选该店 SN。"],
    },
  ],
  "stock-trace-sn": [
    {
      q: ["ลูกค้ามาเคลมบอกว่าซื้อที่สาขานี้ แต่สแกน SN แล้วเส้นทางบอกว่าขายจากอีกสาขา ควรทำอย่างไร", "A customer claims they bought here, but the serial's journey says it was sold by another branch. What do you do?", "顾客称在本店购买，但 SN 流转显示由另一门店售出。应怎么做？"],
      choices: [
        ["ปฏิเสธการเคลมทันที", "Refuse the claim immediately", "立即拒绝保修"],
        ["ใช้ข้อมูลบิลในเส้นทาง (บิล วันที่ สาขา) ยืนยันกับลูกค้า แล้วดำเนินการเคลมตามบิลนั้น", "Use the bill info on the journey (bill, date, branch) to confirm with the customer and process the claim against that bill", "用流转中的单据信息（单号、日期、门店）与顾客确认，并按该单据处理保修"],
        ["ขอปรับสต๊อกให้ SN มาอยู่สาขานี้", "Adjust stock so the serial belongs to this branch", "调整库存让 SN 归属本店"],
        ["สร้างใบนับ SN", "Open a serial count", "创建 SN 盘点"],
      ],
      answer: 1,
      explain: ["เส้นทาง SN บอกบิลที่ขายจริง เคลมได้ทุกสาขาโดยอ้างบิลนั้น ไม่ต้องแก้สต๊อก", "The journey shows the real sale bill; the claim can be handled anywhere against that bill — no stock change needed.", "流转显示真实销售单，任何门店都可凭该单处理保修，无需改库存。"],
    },
    {
      q: ["ตามรอย SN แล้วขึ้นเตือน \"POS ขายแล้ว แต่ JST ยังเห็นว่าอยู่ในสต๊อก\" สาเหตุที่น่าจะเป็นคืออะไร", "The trace warns \"Sold in POS but in stock in JST\". What's the likely cause?", "追溯提示「POS 已售但 JST 仍有库存」，可能原因？"],
      choices: [
        ["SN นี้ถูกขโมย", "The unit was stolen", "该机器被盗"],
        ["ลูกค้าคืนสินค้าแล้ว", "The customer returned it", "顾客已退货"],
        ["บิลขายยังไม่เข้า JST — ตรวจที่มาของบิลในหน้ายอดขาย", "The sale hasn't reached JST yet — check the bill's trace in Sales", "销售单尚未进入 JST — 在销售页查看单据来源"],
        ["ต้องสร้าง SN ใหม่", "A new serial must be created", "需新建 SN"],
      ],
      answer: 2,
      explain: ["ข้อความเตือนอธิบายว่าบิลขายยังไม่ถึงคลังกลาง ให้ดูขั้นตอนของบิลในหน้ายอดขาย", "The warning explains the sale hasn't reached the central warehouse; follow the bill's steps in Sales.", "提示说明销售单尚未到达中央仓，请在销售页查看单据流程。"],
    },
    {
      q: ["หน้า \"ตามรอย SN\" ค้นไม่เจอ เพราะคุณจำ SN ได้แค่ 4 ตัวท้าย ควรทำอย่างไร", "\"Trace a serial\" finds nothing because you only remember the last 4 characters. What now?", "只记得 SN 后 4 位，「追溯 SN」查不到。怎么办？"],
      choices: [
        ["ไปแท็บ \"สินค้า & SN\" เปิดรุ่นนั้น แล้วค้น 4 ตัวท้ายในช่อง \"ค้นหา SN / เลขบิล\" เพื่อหา SN เต็ม", "Go to \"Products & serials\", open the model and search the last 4 characters in \"Search SN / bill\" to get the full serial", "到「商品与SN」打开该型号，在「搜索SN/单号」输入后 4 位找到完整 SN"],
        ["พิมพ์ SN ใหม่ขึ้นมาเอง", "Make up a new serial", "自己编一个 SN"],
        ["ขอปรับสต๊อก", "Request an adjustment", "申请库存调整"],
        ["บอกลูกค้าว่าตรวจไม่ได้", "Tell the customer it can't be checked", "告诉顾客无法查询"],
      ],
      answer: 0,
      explain: ["รายการ SN ในหน้าสต๊อกค้นบางส่วนได้ เมื่อได้ SN เต็มแล้วค่อยกดดูเส้นทาง", "The stock page's serial list accepts partial text; once you have the full serial, open its journey.", "库存页 SN 列表支持部分搜索，得到完整 SN 后再查看流转。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตรวจเครื่องที่ลูกค้านำมาเคลม", "Order the steps to check a unit brought in for a claim", "排列检查保修机器的步骤"],
      items: [
        ["เปิดหน้า \"ตามรอย SN\"", "Open the \"Trace a serial\" page", "打开「追溯 SN」页"],
        ["ยิงบาร์โค้ดหรือพิมพ์ SN แล้วกด Enter", "Scan or type the serial and press Enter", "扫码或输入 SN 后回车"],
        ["ดูสินค้า สถานะ และประกันเหลือกี่วัน", "Check the product, status and warranty left", "查看商品、状态与剩余保修"],
        ["ดูเส้นทางว่าขายจากบิลไหน วันไหน", "Read the journey for the selling bill and date", "在流转中查看售出单号与日期"],
      ],
      explain: ["เปิดหน้า → สแกน → ตรวจข้อมูลสินค้า/ประกัน → ยืนยันบิลที่ขายจากเส้นทาง", "Open → scan → check product / warranty → confirm the selling bill from the journey.", "打开 → 扫码 → 核对商品/保修 → 从流转确认售出单。"],
    },
  ],
  "stock-count-sheet": [
    {
      q: ["กด \"สร้างใบนับ SN\" แล้วขึ้นว่า \"มีรอบนับที่ยังไม่ปิดซึ่งรวมสินค้าเหล่านี้อยู่แล้ว\" ควรทำอย่างไร", "\"Open serial count\" says \"an open count already includes these products\". What do you do?", "点「创建 SN 盘点」提示「已有未关闭的盘点包含这些商品」。怎么办？"],
      choices: [
        ["กดซ้ำหลาย ๆ ครั้งจนผ่าน", "Keep clicking until it works", "反复点击直到成功"],
        ["ขอปรับสต๊อกแทน", "Request an adjustment instead", "改为申请调整"],
        ["เปลี่ยนไปนับสินค้าตัวอื่น", "Count a different product", "改盘其他商品"],
        ["ไปที่หน้าร้าน › นับสต๊อก ทำรอบเดิมให้เสร็จหรือยกเลิกพร้อมเหตุผลก่อน", "Go to POS › Stock count and finish the existing count, or cancel it with a reason, first", "到 POS › 盘点先完成原盘点，或填写原因取消"],
      ],
      answer: 3,
      explain: ["ระบบไม่ให้เปิดรอบนับซ้อนสินค้าเดียวกัน ต้องปิดรอบเดิมก่อน", "Counts can't overlap on the same products; close the existing one first.", "同一商品不能重复开盘点，需先结束原盘点。"],
    },
    {
      q: ["พิมพ์ใบนับไปเดินนับ เจอ 2 กล่องที่ SN ไม่มีในใบ ควรทำอย่างไร", "Counting from the printed sheet, you find 2 boxes whose serials aren't listed. What do you do?", "按打印的盘点单盘点，发现 2 箱 SN 不在单上。应怎么做？"],
      choices: [
        ["เขียน SN ในบรรทัด \"SN ที่เจอเพิ่ม\" แล้วให้ระบบตรวจด้วยใบนับ SN หรือตามรอยว่าเป็นของสาขาไหน", "Write them on the \"Extra SN\" lines, then verify via a serial count or trace where they belong", "写在「额外SN」行，再用 SN 盘点核实或追溯其归属"],
        ["เอากล่องไปเก็บหลังร้านโดยไม่บันทึก", "Put them away without recording", "放到后面不记录"],
        ["ขายออกไปก่อนเลย", "Sell them first", "先卖掉"],
        ["ขีดฆ่า SN อื่นในใบทิ้ง", "Cross out other serials on the sheet", "划掉单上其他 SN"],
      ],
      answer: 0,
      explain: ["ใบนับมีบรรทัดสำหรับ SN ที่เจอเพิ่ม กระดาษไม่ปรับสต๊อกเอง ต้องตรวจในระบบต่อ (อาจเป็นของสาขาอื่นหรือรับเข้ายังไม่บันทึก)", "The sheet has lines for extra serials; paper doesn't change stock, so verify in the system (they may belong elsewhere or a receipt wasn't recorded).", "盘点单有额外 SN 行；纸质单不改库存，需在系统核实（可能属于别店或入库未登记）。"],
    },
    {
      q: ["อยากให้หน้าร้านนับรุ่นนี้ตอนนี้เลย แต่ไม่อยากหยุดขาย ใบนับที่สร้างจากหน้าสต๊อกเหมาะไหม", "You want the store to count this model now without stopping sales. Is the count opened from the stock page suitable?", "想让门店立即盘点此型号又不停售，从库存页创建的盘点合适吗？"],
      choices: [
        ["ไม่เหมาะ เพราะล็อกสต๊อกห้ามขาย", "No — it freezes stock and blocks sales", "不合适，会冻结库存禁止销售"],
        ["ไม่เหมาะ เพราะต้องนับทั้งร้าน", "No — it counts the whole store", "不合适，需全店盘点"],
        ["เหมาะ เพราะเป็นแบบ \"ขายต่อได้ (Cut-off)\" และปิดตา เฉพาะสินค้านี้ในสาขานี้", "Yes — it's \"Cut-off\" (selling continues) and blind, for this product at this branch only", "合适，它是「Cut-off」（可继续销售）且盲盘，只针对该门店的此商品"],
        ["เหมาะ เพราะไม่ต้องมีใครอนุมัติ", "Yes — no approval is needed", "合适，因为无需审批"],
      ],
      answer: 2,
      explain: ["ใบนับ SN จากหน้าสต๊อกเปิดแบบ Cut-off + ปิดตา ขายต่อได้ ระบบปรับเฉพาะส่วนต่าง และยังต้องอนุมัติ", "The serial count from the stock page uses Cut-off + blind; sales continue, only the difference is posted, and it still needs approval.", "库存页创建的 SN 盘点为 Cut-off + 盲盘，可继续销售，只调整差额，仍需审批。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนับเจาะจุดสินค้าที่ \"SN ไม่เท่ายอด\"", "Order the steps for a spot count of a \"Serial mismatch\" product", "排列对「SN不符」商品抽盘的步骤"],
      items: [
        ["กดตัวกรอง \"SN ไม่เท่ายอด\" แล้วเปิดสินค้านั้น", "Click \"Serial mismatch\" and open the product", "点「SN不符」并打开该商品"],
        ["เลือกสาขาที่ยอดต่าง (\"ดู SN สาขานี้\")", "Pick the branch with the difference (\"Serials here\")", "选择有差异的门店（「看本店SN」）"],
        ["กด \"สร้างใบนับ SN\" แล้วแจ้งเลขรอบนับกับหน้าร้าน", "Press \"Open serial count\" and give the count number to the store", "点「创建 SN 盘点」并告知门店盘点单号"],
        ["หน้าร้านสแกน SN แล้วส่งตรวจ", "The store scans serials and submits", "门店扫描 SN 并提交"],
        ["ผู้มีสิทธิ์อนุมัติผลนับ แล้วตรวจในสมุดเข้า-ออก", "An approver approves, then check the ledger", "审批人批准后在进出流水核对"],
      ],
      explain: ["หาสินค้า → เลือกสาขา → สร้างใบนับ → หน้าร้านสแกนส่งตรวจ → อนุมัติและตรวจผลในสมุด", "Find → choose branch → open count → store scans and submits → approve and verify in the ledger.", "找商品 → 选门店 → 创建盘点 → 门店扫码提交 → 审批并在流水核对。"],
    },
  ],
  "stock-advice": [
    {
      q: ["สัปดาห์หน้ามีโปรใหญ่ คาดว่าขายได้มากกว่าปกติ ควรปรับเกณฑ์ไหนในแท็บคำแนะนำ", "A big promo starts next week and sales should beat normal. Which advice setting do you change?", "下周有大促，预计销量高于平时。应调整建议页哪个设置？"],
      choices: [
        ["ลด \"ถือว่าค้างเมื่ออยู่เกิน\"", "Lower \"Aged after\"", "降低「滞留阈值」"],
        ["เพิ่ม \"เติมให้พอขาย\" (วัน) เพื่อให้จำนวนแนะนำเติมมากขึ้น", "Raise \"Refill to\" (days) so suggested quantities grow", "调高「补至」天数，使建议补货量增加"],
        ["ไม่ต้องปรับ ระบบรู้เองว่ามีโปร", "Nothing — the system knows about promos", "无需调整，系统自动知道有促销"],
        ["ลบรายการแนะนำทั้งหมด", "Clear all suggestions", "清除所有建议"],
      ],
      answer: 1,
      explain: ["ระบบคิดจากยอดเฉลี่ย 30 วัน ถ้าคาดว่าจะขายเร็วขึ้น ให้เพิ่มวันที่ต้องการให้พอขาย", "Advice uses the 30-day average; if you expect faster sales, raise the days of cover to refill to.", "建议基于 30 天平均，预计销量上升时应调高补至天数。"],
    },
    {
      q: ["ในส่วน \"ของค้าง\" รุ่นหนึ่งขึ้นว่า \"ค้างทุกสาขา — พิจารณาทำโปร/ลดราคา\" ควรทำอย่างไร", "In Aged stock, a model shows \"Slow everywhere — consider a promotion\". What do you do?", "滞留库存中某型号显示「各店都滞销 — 考虑促销」。应怎么做？"],
      choices: [
        ["โอนไปสาขาอื่นทันที", "Transfer it to another branch right away", "立即调往其他门店"],
        ["ขอปรับตัดจำหน่าย", "Request a write-off", "申请报损"],
        ["สร้างใบนับ", "Open a count", "创建盘点"],
        ["กด \"ดู/ตั้งโปร\" ไปหน้าแคมเปญเพื่อจัดโปรระบายสต๊อก", "Click \"Promotions\" to go to Campaigns and set up a clearance promo", "点「促销」到活动页设置清库存促销"],
      ],
      answer: 3,
      explain: ["ถ้าค้างทุกสาขา การโอนไม่ช่วย ระบบจึงพาไปหน้าแคมเปญเพื่อทำโปร", "If it's slow everywhere, transferring won't help — the button takes you to Campaigns.", "各店都滞销时调拨无济于事，按钮会带你去活动页做促销。"],
    },
    {
      type: "order",
      q: ["เรียงงานประจำเช้าในแท็บคำแนะนำ", "Order the morning routine in the Advice tab", "排列建议页的每日早间流程"],
      items: [
        ["ตรวจเกณฑ์ (แจ้งเติม · เติมให้พอ · ค้างเมื่อ) ให้เหมาะกับช่วงนี้", "Check the thresholds (restock · refill to · aged after) suit this period", "检查阈值（补货 · 补至 · 滞留）是否适合当前"],
        ["① เติมของ: กด \"ขอโอน\" หรือ \"สร้างงานสั่งเข้า\"", "① Restock: press \"Request\" or \"Create order task\"", "① 补货：点「申请」或「创建采购任务」"],
        ["② ของค้าง: โอนไปสาขาที่ขายดีกว่า หรือตั้งโปร", "② Aged: move to a better-selling branch or set a promo", "② 滞留：调往更畅销门店或设促销"],
        ["③ ความผิดปกติ: สร้างใบนับ หรือสร้างงานให้คนตามต่อ", "③ Anomalies: spot count or create a follow-up task", "③ 异常：创建盘点或分派跟进任务"],
      ],
      explain: ["ตั้งเกณฑ์ก่อน แล้วเคลียร์ตามลำดับ ① กันของขาด → ② ของค้าง → ③ ความผิดปกติ", "Set thresholds first, then clear ① (avoid stock-outs) → ② aged → ③ anomalies.", "先设阈值，再依次处理 ①（防断货）→ ② 滞留 → ③ 异常。"],
    },
  ],
  "stock-cost-import": [
    {
      q: ["ซัพพลายเออร์แจ้งราคาทุนรวม VAT 7% ที่ 10,700 ต่อชิ้น ควรกรอกช่อง \"ต้นทุนใหม่\" เท่าไร", "A supplier quotes 10,700 per unit including 7% VAT. What goes in \"New cost\"?", "供应商报价含 7% 增值税每件 10,700，「新成本」应填多少？"],
      choices: [
        ["10,700", "10,700", "10,700"],
        ["11,449", "11,449", "11,449"],
        ["10,000", "10,000", "10,000"],
        ["ราคาขายหน้าร้าน", "The shelf selling price", "门店售价"],
      ],
      answer: 2,
      explain: ["ต้นทุนในระบบเป็นราคาก่อน VAT ต่อชิ้น: 10,700 ÷ 1.07 = 10,000", "System cost is per unit ex VAT: 10,700 ÷ 1.07 = 10,000.", "系统成本为每件不含税：10,700 ÷ 1.07 = 10,000。"],
    },
    {
      q: ["หน้าตรวจขึ้นสินค้าตัวหนึ่ง +900% และปุ่มบันทึกยังกดไม่ได้ ควรทำอย่างไร", "Review shows one item at +900% and the save button is disabled. What should you do?", "检查页某商品显示 +900%，保存按钮不可用。应怎么做？"],
      choices: [
        ["แก้ตัวเลขในไฟล์ (น่าจะพิมพ์ศูนย์เกิน) อัปโหลดใหม่ แล้วใส่ที่มาอย่างน้อย 3 ตัวอักษรเพื่อปลดล็อกปุ่มบันทึก", "Fix the file (probably an extra zero), re-upload, then enter a source of 3+ characters to unlock saving", "改文件（可能多打了 0）后重新上传，再填写至少 3 个字符的来源以解锁保存"],
        ["บันทึกไปก่อนแล้วค่อยแก้ทีหลัง", "Save now and fix later", "先保存以后再改"],
        ["ลบแท็บประวัติ", "Delete the history tab", "删除历史标签"],
        ["ใส่ต้นทุนเป็น 0", "Set the cost to 0", "把成本设为 0"],
      ],
      answer: 0,
      explain: ["ระบบไฮไลต์การเปลี่ยนแรง ≥50% ให้ตรวจ และปุ่มบันทึกต้องมีที่มาอย่างน้อย 3 ตัวอักษร แก้ไฟล์ก่อนบันทึกดีที่สุด", "Changes ≥50% are highlighted for review, and saving needs a source of at least 3 characters — fix the file before saving.", "≥50% 的变动会高亮提示，保存需至少 3 个字符的来源 — 最好先改文件再保存。"],
    },
    {
      q: ["นำเข้าต้นทุนผิดเมื่อวาน วันนี้เพื่อนแก้ต้นทุน 5 ตัวในชุดนั้นไปแล้ว ถ้ากดย้อนกลับชุดเมื่อวาน จะเกิดอะไรกับ 5 ตัวนั้น", "Yesterday's import was wrong; today a colleague edited 5 of those items. If you revert yesterday's batch, what happens to those 5?", "昨天导入有误，今天同事已改了其中 5 个商品。若撤销昨天的批次，这 5 个会怎样？"],
      choices: [
        ["ถูกย้อนกลับเป็นค่าก่อนเมื่อวานทั้งหมด", "They're all reset to the pre-yesterday values", "全部恢复到昨天之前的值"],
        ["ถูกลบออกจากระบบ", "They're deleted from the system", "从系统中删除"],
        ["ไม่ถูกย้อน ระบบข้ามและแจ้งจำนวนที่ข้าม เพื่อไม่ทับงานที่แก้ทีหลัง", "They're skipped and counted in the message, so later edits aren't overwritten", "不会撤销，系统跳过并提示数量，以免覆盖后来的修改"],
        ["ระบบไม่ให้ย้อนกลับทั้งชุด", "The whole batch can't be reverted", "整批都不能撤销"],
      ],
      answer: 2,
      explain: ["การย้อนกลับข้ามรายการที่ถูกแก้หลังชุดนั้น และบอกว่าข้ามกี่รายการ", "Revert skips items edited after that batch and tells you how many were skipped.", "撤销会跳过该批之后被修改的商品，并提示跳过数量。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนำเข้าต้นทุนจาก Excel", "Order the steps to import costs from Excel", "排列从 Excel 导入成本的步骤"],
      items: [
        ["กด \"นำเข้าต้นทุน\" แล้วดาวน์โหลดแม่แบบ", "Click \"Import costs\" and download the template", "点「导入成本」并下载模板"],
        ["กรอกเฉพาะคอลัมน์ \"ต้นทุนใหม่ (ไม่รวม VAT)\"", "Fill only \"New cost (ex VAT)\"", "只填「新成本（不含税）」"],
        ["อัปโหลดไฟล์ .xlsx / .csv", "Upload the .xlsx / .csv file", "上传 .xlsx/.csv 文件"],
        ["ตรวจ เดิม → ใหม่ % และคำเตือน", "Review old → new, % and warnings", "检查旧 → 新、% 与提示"],
        ["ใส่ที่มาของต้นทุน แล้วกด \"บันทึก N รายการ\"", "Enter the cost source and press \"Save N\"", "填写成本来源并点「保存 N 条」"],
      ],
      explain: ["แม่แบบ → กรอก → อัปโหลด → ตรวจ → ใส่ที่มาแล้วบันทึก (ย้อนกลับได้ที่แท็บประวัติ)", "Template → fill → upload → review → source and save (revert from History).", "模板 → 填写 → 上传 → 检查 → 填来源并保存（可在历史中撤销）。"],
    },
  ],
  "stock-ledger": [
    {
      q: ["ผู้จัดการถามว่าใบโอน TF-1234 ตัดสต๊อกสาขาไหนไปเท่าไร ควรทำอย่างไรในสมุด", "The manager asks which branch transfer TF-1234 deducted and by how much. What do you do in the ledger?", "经理问调拨单 TF-1234 从哪家店扣了多少库存。在流水中怎么做？"],
      choices: [
        ["ค้นชื่อสินค้าทีละตัว", "Search each product name one by one", "逐个搜索商品名"],
        ["พิมพ์ TF-1234 ในช่องค้นหา (ตรวจช่วงวันที่ให้ครอบคลุม) แล้วดูแถว \"โอนออก\"", "Type TF-1234 in search (make sure the dates cover it) and read the \"Transfer out\" rows", "在搜索框输入 TF-1234（确保日期范围覆盖）并查看「调出」行"],
        ["ดาวน์โหลดภาพรวมเป็น Excel", "Export the overview to Excel", "将概览导出 Excel"],
        ["เปิดแท็บคำแนะนำ", "Open the Advice tab", "打开建议标签"],
      ],
      answer: 1,
      explain: ["สมุดค้นเลขเอกสารได้ แต่จะเห็นเฉพาะในช่วงวันที่เลือก (ค่าเริ่มต้น 30 วัน)", "The ledger searches document numbers, but only within the selected dates (30 days by default).", "流水可搜单号，但只在所选日期范围内（默认 30 天）。"],
    },
    {
      q: ["สินค้าตัวหนึ่งยอดหายไป 3 ชิ้นโดยไม่มีบิลขาย ควรกรองประเภทไหนในสมุดก่อน", "An item lost 3 units with no sale bill. Which ledger types do you filter first?", "某商品少了 3 件且无销售单。应先在流水中筛选哪些类型？"],
      choices: [
        ["ขาย", "Sale", "销售"],
        ["รับโอน", "Transfer in", "调入"],
        ["ยอดยกมา", "Opening", "期初"],
        ["ปรับยอด · ชำรุด / ตัดจำหน่าย · ปรับตามนับ / JST", "Manual adjust · Damage / write-off · Count / JST adjust", "调整 · 损坏/报损 · 盘点/JST 调整"],
      ],
      answer: 3,
      explain: ["ประเภทเหล่านี้คือการเปลี่ยนยอดที่ไม่ใช่การขาย ดูผู้ทำและหมายเหตุเพื่อหาสาเหตุ", "These are non-sale changes; read the person and note to find the cause.", "这些是非销售变动，结合操作人与备注找原因。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนหาว่ายอดสินค้าเริ่มผิดตั้งแต่เมื่อไร", "Order the steps to find when a product's balance went wrong", "排列找出商品数量从何时出错的步骤"],
      items: [
        ["เปิดแท็บสมุดเข้า-ออก และเลือกสาขา", "Open the ledger tab and pick the branch", "打开进出流水并选择门店"],
        ["ค้น SKU และขยายช่วงวันที่ย้อนไปถึงช่วงที่ยอดยังถูก", "Search the SKU and widen the dates back to when it was right", "搜索 SKU 并把日期扩大到数量正确时"],
        ["กดชื่อสินค้าเพื่อดูสมุดเฉพาะตัวพร้อมกราฟ 60 วัน", "Click the product for its own ledger and 60-day chart", "点商品名查看专属流水与 60 天图"],
        ["ไล่ \"คงเหลือหลังรายการ\" หาแถวที่ทำให้เพี้ยน แล้วกดเลขเอกสาร", "Follow \"Balance after\" to the row that broke it and open its document", "沿「结余」找到导致偏差的那一行并点开单据"],
      ],
      explain: ["เลือกสาขา → ค้นและขยายวันที่ → ดูสมุดรายสินค้า → ไล่ยอดหลังรายการจนเจอเอกสารต้นเหตุ", "Branch → search and widen dates → product ledger → follow balance-after to the culprit document.", "选门店 → 搜索并扩大日期 → 商品流水 → 沿结余找到问题单据。"],
    },
  ],
  "stock-month-end-count": [
    {
      q: ["นับสิ้นเดือนหลังปิดร้าน มีสินค้า SN เยอะ อยากได้ผลแม่นที่สุด ควรเลือกโหมดไหน", "Month-end count after closing, many serial items, maximum accuracy wanted. Which mode?", "打烊后月末盘点，SN 商品多，追求最准确。选哪个模式？"],
      choices: [
        ["ขายต่อได้ (Cut-off)", "Cut-off", "Cut-off"],
        ["ไม่ใช้โหมดใด ๆ", "No mode at all", "不选模式"],
        ["ล็อกสต๊อก (Freeze)", "Freeze", "冻结（Freeze）"],
        ["นับเปิดระบบ", "Opening count", "开业盘点"],
      ],
      answer: 2,
      explain: ["Freeze ห้ามขาย/รับ/โอนสินค้าในรอบจนอนุมัติหรือยกเลิก จึงแม่นที่สุด แนะนำสำหรับสินค้า SN", "Freeze blocks sale / receipt / transfer of counted items until approval or cancel — the most accurate, recommended for serial items.", "冻结在审批或取消前禁止销售/入库/调拨，最准确，推荐用于 SN 商品。"],
    },
    {
      q: ["ร้านต้องเปิดขายระหว่างนับสิ้นเดือน ถ้าเลือก Cut-off แล้วมีการขายหลังจากนับสินค้านั้นไปแล้ว ผลจะเป็นอย่างไร", "The store must stay open during the count. With Cut-off, what happens to a sale made after that item was counted?", "盘点期间必须营业。选 Cut-off 后，若某商品盘完后又有销售，结果如何？"],
      choices: [
        ["ระบบจำยอด ณ วินาทีที่นับ แล้วปรับเฉพาะส่วนต่าง — การขายหลังนับไม่ถูกเขียนทับ", "The system remembers the balance at count time and posts only the difference — the later sale isn't overwritten", "系统记录盘点时的数量，只调整差额 — 之后的销售不会被覆盖"],
        ["ยอดที่นับจะเขียนทับการขาย ทำให้สต๊อกเพี้ยน", "The counted qty overwrites the sale, corrupting stock", "盘点数量覆盖销售，导致库存错误"],
        ["ระบบยกเลิกบิลนั้นอัตโนมัติ", "The bill is voided automatically", "系统自动作废该单"],
        ["ต้องนับใหม่ทั้งร้าน", "The whole store must be recounted", "必须全店重盘"],
      ],
      answer: 0,
      explain: ["Cut-off บันทึกยอดระบบตอนนับแต่ละรายการ และปรับเฉพาะผลต่าง จึงขายต่อได้อย่างปลอดภัย", "Cut-off records the system qty when each line is counted and posts only the variance, so selling continues safely.", "Cut-off 记录每行盘点时的系统数量，只调整差异，因此可安全继续销售。"],
    },
    {
      q: ["สินค้าไม่มี SN ชิ้นหนึ่งไม่มีของบนชั้นเลย พนักงานปล่อยช่องว่างไว้แล้วกดส่งตรวจ ระบบไม่ยอม เพราะอะไร", "A non-serial item has none on the shelf. Staff left it blank and pressed Submit — it's refused. Why?", "某无 SN 商品货架上一件都没有，店员留空并提交，被拒绝。为什么？"],
      choices: [
        ["เพราะต้องสแกน SN", "Because a serial must be scanned", "因为必须扫 SN"],
        ["เพราะช่องว่าง = ยังไม่นับ ต้องกรอก 0 หรือกด \"ข้าม\" พร้อมเหตุผล", "Because blank = not counted; enter 0 or \"Skip\" with a reason", "因为空白 = 未盘，需填 0 或「跳过」并填原因"],
        ["เพราะต้องให้หัวหน้านับเอง", "Because the supervisor must count it", "因为必须由主管亲自盘"],
        ["เพราะสินค้านี้ถูกล็อก", "Because the item is locked", "因为该商品被锁定"],
      ],
      answer: 1,
      explain: ["ระบบแยก \"ยังไม่นับ\" (ว่าง) กับ \"นับได้ 0\" ชัดเจน กันการลืมนับ", "Blank (not counted) and 0 (counted, none) are different, preventing forgotten lines.", "系统严格区分空白（未盘）与 0（已盘为零），防止漏盘。"],
    },
    {
      q: ["ส่งตรวจแล้ว 4 รายการขึ้น \"ต้องนับซ้ำ\" คนที่นับรอบแรกจะนับซ้ำเองได้ไหม", "After submit, 4 lines need a recount. Can the first-round counter recount them?", "提交后 4 行「需复盘」。首轮盘点人可以自己复盘吗？"],
      choices: [
        ["ได้ ถ้าเป็นหัวหน้า", "Yes, if they're a supervisor", "可以，如果是主管"],
        ["ได้ ถ้ากดข้ามรายการก่อน", "Yes, after skipping the lines", "可以，先跳过这些行"],
        ["ไม่ต้องนับซ้ำ กดอนุมัติได้เลย", "No recount needed — just approve", "无需复盘，直接审批"],
        ["ไม่ได้ ต้องให้พนักงานคนอื่นนับ (เมื่อเปิดตัวเลือก \"รอบนับซ้ำต้องเป็นคนละคน\" ซึ่งเป็นค่าเริ่มต้น)", "No — another staff member must recount (with \"recount must be a different person\", the default)", "不可以 — 须由另一名员工复盘（默认开启「复盘须由另一人」）"],
      ],
      answer: 3,
      explain: ["รายการนับซ้ำต้องเป็นคนละคนกับผู้นับรอบแรก และรายการนับซ้ำข้ามไม่ได้", "Recount lines must be counted by someone other than the first counter, and they can't be skipped.", "复盘行必须由首轮盘点人以外的人盘点，且不能跳过。"],
    },
    {
      q: ["หัวหน้าสาขาช่วยนับด้วยในรอบนี้ แล้วจะกดอนุมัติเอง ระบบจะเป็นอย่างไร", "The branch supervisor helped count this session and now tries to approve. What happens?", "门店主管本次也参与盘点，然后想自己审批。会怎样？"],
      choices: [
        ["อนุมัติได้ตามปกติ", "Approval goes through normally", "正常审批通过"],
        ["ระบบไม่ให้ — ผู้อนุมัติต้องไม่ใช่คนที่นับในรอบนี้ ต้องให้ผู้มีสิทธิ์คนอื่นอนุมัติ", "Refused — the approver must not have counted in this session; another approver must do it", "被拒绝 — 审批人不能参与本次盘点，须由其他有权限者审批"],
        ["อนุมัติได้แต่ไม่ปรับสต๊อก", "Approved but stock isn't adjusted", "可审批但不调整库存"],
        ["ระบบยกเลิกรอบนับ", "The count is cancelled", "盘点被取消"],
      ],
      answer: 1,
      explain: ["แยกหน้าที่คนนับกับคนอนุมัติ เพื่อกันการปรับยอดให้ตัวเอง", "Counting and approving are separated so nobody can approve their own variance.", "盘点与审批分离，防止自盘自批。"],
    },
    {
      q: ["ผลตรวจราย SN ขึ้น \"ขายแล้วแต่ยังอยู่\" 1 เครื่อง ก่อนอนุมัติควรทำอะไร", "Per-serial results show 1 unit \"sold but present\". What should happen before approval?", "逐 SN 结果显示 1 台「已售仍在」。审批前应做什么？"],
      choices: [
        ["ตรวจบิลที่อ้าง ติดต่อลูกค้า และแก้ SN ในบิลให้ถูก เพราะอาจส่งเครื่องผิดชิ้น", "Check the referenced bill, contact the customer and correct the bill's serial — the wrong unit may have been handed over", "核对相关单据、联系顾客并更正单据 SN — 可能发错了机器"],
        ["ขายเครื่องนั้นซ้ำอีกครั้ง", "Sell that unit again", "再卖一次那台"],
        ["ลบ SN นั้นออกจากระบบ", "Delete that serial from the system", "从系统删除该 SN"],
        ["อนุมัติไปเลย ไม่ต้องสนใจ", "Approve and ignore it", "直接审批不用管"],
      ],
      answer: 0,
      explain: ["บิลระบุ SN นี้แต่เครื่องยังอยู่ แปลว่าลูกค้าอาจได้อีกเครื่อง ต้องแก้ให้ตรงเพื่อเรื่องประกันและสต๊อก", "The bill names this serial yet it's still here — the customer likely got another unit; fix it for warranty and stock accuracy.", "单据记录此 SN 但机器仍在，顾客可能拿了另一台，需更正以保证保修与库存准确。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนับสต๊อกสิ้นเดือนทั้งสาขา", "Order the steps of a month-end full-branch count", "排列月末全店盘点的步骤"],
      items: [
        ["เตรียมร้าน: รับใบโอนที่ถึงแล้ว แยกของรอลูกค้ามารับ", "Prepare: receive arrived transfers, set aside items awaiting pickup", "准备：完成已到调拨收货，分开待取商品"],
        ["เปิดรอบนับ: ทั้งร้าน · เลือกโหมด · ปิดตา · เกณฑ์นับซ้ำ", "Open the count: whole branch · mode · blind · recount threshold", "开盘点：全店 · 模式 · 盲盘 · 复盘阈值"],
        ["นับจำนวน / สแกน SN ทุกชิ้น แล้วส่งตรวจ", "Count quantities / scan every serial, then submit", "点数/逐件扫 SN 后提交"],
        ["พนักงานอีกคนนับซ้ำรายการที่ไฮไลต์", "Another staff member recounts the highlighted lines", "另一名员工复盘高亮行"],
        ["ผู้อนุมัติที่ไม่ได้นับ กดอนุมัติ", "An approver who didn't count approves", "未参与盘点的审批人批准"],
        ["ตรวจรายการ \"ปรับตามนับ / JST\" ในสมุดเข้า-ออก", "Check \"Count / JST adjust\" entries in the ledger", "在流水中核对「盘点/JST 调整」记录"],
      ],
      explain: ["เตรียม → เปิดรอบ → นับ/ส่งตรวจ → นับซ้ำ → อนุมัติ → ตรวจผลในสมุด", "Prepare → open → count/submit → recount → approve → verify in the ledger.", "准备 → 开盘点 → 盘点/提交 → 复盘 → 审批 → 流水核对。"],
    },
    {
      q: ["สาขาคุณผูกคลังกลาง OneWarehouse หลังหัวหน้าอนุมัติผลนับ ยอดใน POS ยังไม่เปลี่ยน ควรเข้าใจว่าอย่างไร", "Your branch is linked to OneWarehouse. After approval, POS stock hasn't changed. What does that mean?", "本店绑定 OneWarehouse。审批后 POS 库存未变，应如何理解？"],
      choices: [
        ["ระบบเสีย ต้องอนุมัติซ้ำ", "The system broke — approve again", "系统故障，需再次审批"],
        ["ต้องขอปรับสต๊อกใน POS เพิ่มอีกครั้ง", "Request another adjustment in POS", "需在 POS 再申请调整"],
        ["ปกติ — การอนุมัติเป็นรายงานผลต่าง ให้นำไปปรับยอดที่ OneWarehouse (ส่งออก Excel ได้)", "Normal — approval produces a variance report; adjust in OneWarehouse (Excel export available)", "正常 — 审批生成差异报告，请到 OneWarehouse 调整（可导出 Excel）"],
        ["ต้องยกเลิกรอบนับ", "The count must be cancelled", "必须取消盘点"],
      ],
      answer: 2,
      explain: ["สาขาที่ใช้สต๊อกจากคลังกลาง POS ไม่แก้ยอดเอง ผลนับเป็นรายงานไปปรับที่ OneWarehouse", "For central-warehouse branches POS doesn't change stock; the count becomes a report to adjust in OneWarehouse.", "使用中央仓库存的门店 POS 不自行改库存，盘点结果作为报告到 OneWarehouse 调整。"],
    },
  ],
  "stock-fix-mismatch": [
    {
      q: ["หน้าร้านบอกว่าหาเครื่อง SN หนึ่งไม่เจอ แต่ระบบว่ายังอยู่สาขา สิ่งแรกที่ควรทำคืออะไร", "The store can't find a serial the system says is at the branch. What's the first thing to do?", "门店找不到某 SN，系统却显示在店。第一步应做什么？"],
      choices: [
        ["ขอปรับสต๊อก \"สูญหาย\" ทันที", "Request a \"Lost\" adjustment right away", "立即申请「丢失」调整"],
        ["ตามรอย SN ดูเหตุการณ์ล่าสุด (อยู่ในใบโอนไหน / ขายไปบิลไหน / JST ว่าอย่างไร)", "Trace the serial and read its latest events (which transfer / which bill / what JST says)", "追溯 SN 查看最新事件（在哪张调拨单 / 哪张销售单 / JST 怎么显示）"],
        ["ยกเลิกบิลล่าสุดของสาขา", "Void the branch's latest bill", "作废门店最新单据"],
        ["ปิดการขายสินค้านั้นทุกสาขา", "Block that product at every branch", "在所有门店停售该商品"],
      ],
      answer: 1,
      explain: ["หาสาเหตุก่อนแก้ยอดเสมอ เส้นทาง SN มักบอกได้ทันทีว่าของไปอยู่ไหน", "Always find the cause before fixing numbers; the serial's journey usually shows where it went.", "修正前务必先查原因，SN 流转通常能立即显示去向。"],
    },
    {
      q: ["สาขา D คอลัมน์ \"ต่าง\" เป็น −1 (มี SN มากกว่ายอด) สาเหตุที่น่าจะเป็นคืออะไร", "Branch D shows \"Diff\" −1 (more serials than qty). What's a likely cause?", "D 店「差异」为 −1（SN 多于数量）。可能原因？"],
      choices: [
        ["ลูกค้าคืนเงินแล้ว", "A customer got a refund", "顾客已退款"],
        ["ราคาสินค้าผิด", "The price is wrong", "价格错误"],
        ["รับเข้าที่ยอดไม่ขึ้น หรือใบโอนที่ยังไม่กดรับ", "A receipt that didn't post, or a transfer not yet received", "入库未过账，或调拨尚未确认收货"],
        ["ต้นทุนยังไม่นำเข้า", "Costs haven't been imported", "成本尚未导入"],
      ],
      answer: 2,
      explain: ["ค่า − แปลว่า SN ในสาขามากกว่ายอดระบบ มักมาจากเอกสารรับเข้า/รับโอนที่ยังไม่สมบูรณ์", "A negative diff means more serials than system qty — usually an incomplete receipt or transfer receipt.", "负差异表示在店 SN 多于系统数量，通常是入库或调拨收货未完成。"],
    },
    {
      q: ["ตรวจแล้วพบว่าของ 2 ชิ้นอยู่ในใบโอนที่ปลายทางยังไม่กดรับ ควรแก้อย่างไร", "You find 2 units are on a transfer the destination hasn't received. How do you fix it?", "发现 2 件在目的门店尚未确认收货的调拨单上。怎么处理？"],
      choices: [
        ["ให้สาขาปลายทางรับใบโอน — ไม่ต้องปรับยอด", "Have the destination receive the transfer — no adjustment needed", "让目的门店确认收货 — 无需调整"],
        ["ขอปรับเพิ่มที่ปลายทาง 2 ชิ้น", "Request +2 at the destination", "在目的门店申请调增 2 件"],
        ["ขอปรับลดที่ต้นทาง 2 ชิ้น", "Request −2 at the source", "在来源门店申请调减 2 件"],
        ["ลบใบโอน", "Delete the transfer", "删除调拨单"],
      ],
      answer: 0,
      explain: ["ของระหว่างทางไม่ได้หาย การรับใบโอนจะย้ายยอดให้ถูกเอง ถ้าปรับยอดซ้ำจะทำให้เกินภายหลัง", "In-transit stock isn't lost; receiving moves it correctly. Adjusting as well would double-count later.", "在途货物并未丢失，确认收货即可正确转移；再调整会导致重复计算。"],
    },
    {
      q: ["ในสมุดเห็นรายการ \"ปรับยอด\" −3 ไม่มีหมายเหตุ โดยพนักงานคนหนึ่งเมื่อคืน ควรทำอย่างไร", "The ledger shows a \"Manual adjust\" −3 with no note, by one staff member last night. What do you do?", "流水中有一笔无备注的「调整」−3，由某员工昨晚操作。应怎么做？"],
      choices: [
        ["ปรับ +3 กลับทันที", "Immediately adjust +3 back", "立即调回 +3"],
        ["ไม่ต้องทำอะไร", "Do nothing", "不用处理"],
        ["ลบรายการในสมุด", "Delete the ledger entry", "删除流水记录"],
        ["กดเลขเอกสารดูรายละเอียด สอบถามผู้ทำ และใช้ \"สร้างงาน\" ตามต่อถ้ายังไม่ชัด", "Open the document, ask the person, and create a follow-up task if it's unclear", "点开单据查看、询问操作人，若不清楚则「创建任务」跟进"],
      ],
      answer: 3,
      explain: ["สมุดบอกผู้ทำและเอกสาร ให้หาเหตุผลก่อน การปรับกลับโดยไม่รู้สาเหตุอาจทำให้ผิดซ้ำ และสมุดไม่มีปุ่มลบรายการ", "The ledger shows who and which document — find the reason first; a blind reversal can make it worse, and the ledger has no delete button.", "流水显示操作人与单据 — 先查原因；盲目冲回可能更糟，且流水没有删除按钮。"],
    },
    {
      q: ["นับยืนยันแล้วว่าเครื่องหายจริง 1 เครื่อง (สาขาไม่ได้ผูก OneWarehouse) ทางที่ถูกต้องคืออะไร", "A count confirms 1 unit is really lost (branch not linked to OneWarehouse). What's the right path?", "盘点确认确实丢失 1 台（门店未绑定 OneWarehouse）。正确做法？"],
      choices: [
        ["แก้ตัวเลขในหน้าภาพรวมเอง", "Edit the number on the overview", "在概览直接改数字"],
        ["ถ้าเป็นใบนับในระบบ ให้หัวหน้าอนุมัติผลนับ หรือขอปรับสต๊อกเหตุผล \"สูญหาย\" พร้อม SN และหมายเหตุ แล้วรอผู้อื่นอนุมัติ", "If it was a system count, have it approved; or request a \"Lost\" adjustment with the serial and a note, approved by someone else", "若为系统盘点则由主管审批；或申请「丢失」调整并附 SN 与备注，由他人审批"],
        ["นำเข้าต้นทุนเป็น 0", "Import a cost of 0", "导入成本为 0"],
        ["ขายเครื่องอื่นแทนโดยใช้ SN นั้น", "Sell another unit under that serial", "用该 SN 销售另一台"],
      ],
      answer: 1,
      explain: ["สต๊อกเปลี่ยนได้ผ่านเอกสารที่มีการอนุมัติเท่านั้น (ผลนับหรือใบขอปรับ) และคนขอ/คนอนุมัติต้องเป็นคนละคน", "Stock only changes through approved documents (a count or an adjustment request), with requester and approver being different people.", "库存只能通过已审批的单据（盘点或调整申请）变更，且申请人与审批人须不同。"],
    },
    {
      q: ["สาขาที่ผูกคลังกลาง OneWarehouse ยอด SN ไม่ตรง ควรแก้ยอดที่ไหน", "A OneWarehouse-linked branch has a serial mismatch. Where is the stock corrected?", "绑定 OneWarehouse 的门店 SN 不符，应在哪里修正库存？"],
      choices: [
        ["ที่ OneWarehouse — POS ไม่แก้ยอดของสาขาที่ผูกคลังกลาง", "In OneWarehouse — POS doesn't change linked branches' stock", "在 OneWarehouse — POS 不修改绑定门店的库存"],
        ["ที่หน้าปรับสต๊อกใน POS", "On the POS stock-adjust page", "在 POS 库存调整页"],
        ["ที่หน้านำเข้าต้นทุน", "On the cost import page", "在成本导入页"],
        ["ที่หน้าตั้งราคา", "On the pricing page", "在定价页"],
      ],
      answer: 0,
      explain: ["สาขาที่ใช้คลังกลาง ยอดจริงอยู่ที่ OneWarehouse POS ใช้นับเพื่อตรวจและออกรายงานผลต่าง", "For central-warehouse branches the real stock lives in OneWarehouse; POS counts only check and report the variance.", "使用中央仓的门店真实库存在 OneWarehouse，POS 盘点仅用于核对并输出差异报告。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนไล่หาสาเหตุสต๊อกไม่ตรง", "Order the steps to diagnose a stock mismatch", "排列排查库存不符的步骤"],
      items: [
        ["ดูแถบตรวจสมุดและรายการความผิดปกติของสาขานั้น", "Check the integrity bar and anomaly list for that branch", "查看该门店的核对栏与异常列表"],
        ["เปิดสินค้าในแท็บ \"สินค้า & SN\" ดูคอลัมน์ \"ต่าง\" รายสาขา", "Open the product in \"Products & serials\" and read \"Diff\" per branch", "在「商品与SN」打开商品看各店「差异」"],
        ["ค้นสินค้าในสมุดเข้า-ออก หาแถวที่ทำให้ยอดเพี้ยน", "Search the product in the ledger and find the row that broke it", "在流水中搜索商品，找出导致偏差的行"],
        ["ตามรอย SN ที่หาย", "Trace the missing serials", "追溯缺失的 SN"],
        ["นับยืนยัน แล้วค่อยขอปรับพร้อมอนุมัติถ้ายังจำเป็น", "Confirm by counting, then request an approved adjustment if still needed", "盘点确认，必要时再申请调整并审批"],
      ],
      explain: ["จากภาพกว้างไปหาจุด: แถบตรวจ/ความผิดปกติ → ต่างรายสาขา → สมุด → ตามรอย SN → นับยืนยันแล้วค่อยแก้", "From broad to specific: integrity/anomalies → branch diff → ledger → serial trace → confirm by count, then fix.", "由面到点：核对/异常 → 门店差异 → 流水 → 追溯 SN → 盘点确认后再修正。"],
    },
    {
      q: ["ตามรอย SN แล้วเห็น \"POS อยู่สาขา A แต่ JST อยู่สาขา B — ตรวจใบโอน\" หมายความว่าอะไร", "The trace says \"POS: branch A, JST: branch B — check the transfer\". What does it mean?", "追溯显示「POS 在 A 店，JST 在 B 店 — 请检查调拨单」，代表什么？"],
      choices: [
        ["SN ถูกขายไปแล้ว", "The serial has been sold", "该 SN 已售出"],
        ["ต้องสร้างสินค้าใหม่", "A new product must be created", "需新建商品"],
        ["ลูกค้าคืนสินค้า", "A customer returned it", "顾客已退货"],
        ["ระบบสองฝั่งเห็นที่อยู่ต่างกัน มักเกิดจากใบโอนที่ยังไม่ครบขั้นตอน ให้ตรวจใบโอนของ SN นี้", "The two systems disagree on location — usually a transfer not fully completed; check this serial's transfer", "两个系统位置不一致 — 通常是调拨未完成全部步骤，请检查该 SN 的调拨单"],
      ],
      answer: 3,
      explain: ["ข้อความเตือนชี้ว่าที่อยู่ใน POS กับคลังกลางไม่ตรง ให้ตรวจใบโอนก่อนแก้ยอดใด ๆ", "The warning flags a location mismatch between POS and the central warehouse — check the transfer before changing any stock.", "提示表明 POS 与中央仓位置不一致 — 修改库存前先检查调拨单。"],
    },
  ],
  "stock-count-plan": [
    {
      q: ["ต้องการให้ทุกสาขานับสต๊อกสิ้นเดือนทุกเดือน ควรตั้งความถี่อย่างไร", "You want every branch to count at every month-end. How should you set the frequency?", "希望每个门店每月月末盘点，频率应如何设置？"],
      choices: [
        ["รายเดือน เลือกวันที่ 31", "Monthly, pick the 31st", "每月，选 31 日"],
        ["\"ทุกเดือน\" แล้วกด \"วันสุดท้าย\"", "\"Every month\", then tap \"Last day\"", "「每月」然后点「最后一天」"],
        ["รายวัน ทุก 30 วัน", "Daily, every 30 days", "每天，每 30 天"],
        ["รายสัปดาห์ ทุก 4 สัปดาห์", "Weekly, every 4 weeks", "每周，每 4 周"],
      ],
      answer: 1,
      explain: ["เดือนที่ไม่มีวันที่ 31 (เช่น ก.พ. เม.ย.) จะถูกข้าม · \"วันสุดท้าย\" ตรงสิ้นเดือนทุกเดือน ส่วนทุก 30 วัน/4 สัปดาห์จะค่อย ๆ เลื่อนออกจากสิ้นเดือน", "Months without a 31st (Feb, Apr…) would be skipped. \"Last day\" hits every month-end, while every 30 days / 4 weeks drifts away from it.", "没有 31 日的月份（如 2 月、4 月）会被跳过。「最后一天」每月都落在月末，而每 30 天/4 周会逐渐偏离。"],
    },
    {
      q: ["ตั้งตารางแบบ \"นับกล่อง\" หลังอนุมัติ สินค้ามี SN นับได้ 4 แต่ระบบมี 5 จะเกิดอะไรขึ้น", "A box-count round is approved: a serial product counted 4 but the system has 5. What happens?", "按箱盘点审批后：某 SN 商品盘到 4 台、系统有 5 台，会怎样？"],
      choices: [
        ["ระบบตัด SN ที่เก่าที่สุดออก 1 ตัว", "The oldest SN is removed", "系统删除最旧的一个 SN"],
        ["ระบบสุ่มตัด SN 1 ตัว", "A random SN is removed", "随机删除一个 SN"],
        ["เห็นผลต่าง −1 แต่ไม่ปรับยอด ต้องตามด้วยรอบนับแบบ SN เพื่อหาว่าเครื่องไหนหาย", "The −1 variance is shown but not posted — follow up with an SN count to find which unit", "显示 −1 差异但不调整 — 需再做 SN 盘点找出是哪台"],
        ["รอบนับถูกยกเลิกอัตโนมัติ", "The round is cancelled automatically", "轮次自动取消"],
      ],
      answer: 2,
      explain: ["นับกล่องรู้แค่จำนวน ไม่รู้ว่า \"เครื่องไหน\" หาย ระบบจึงแสดงผลต่างแต่ไม่ตัด SN ใด ๆ ต้องนับแบบ SN ตาม", "A box count only knows the quantity, not which unit is missing — so the variance is shown but no SN is removed; an SN count must follow.", "按箱只知道数量，不知道是哪台缺失 — 只显示差异不删除 SN，需再做 SN 盘点。"],
    },
    {
      q: ["สาขาเปิดขายถึง 21:00 อยากให้นับหมวดมือถือทุกคืนโดยร้านยังขายได้ระหว่างนับ ควรเลือกโหมดใด", "A branch trades until 21:00 and you want a nightly phones count while it can still sell. Which mode?", "门店营业到 21:00，希望每晚盘点手机且盘点期间仍可销售，选哪种模式？"],
      choices: [
        ["Freeze — ล็อกสต๊อก", "Freeze", "冻结"],
        ["Cut-off — ขายต่อได้ ระบบจำยอด ณ วินาทีที่นับแต่ละรายการ", "Cut-off — keep selling; qty is captured when each line is counted", "Cut-off — 可继续销售，按每行盘点时刻记录"],
        ["ปิดตารางไว้ แล้วนับในกระดาษ", "Turn the schedule off and count on paper", "停用计划用纸盘点"],
        ["Blind count อย่างเดียวพอ", "Blind count alone is enough", "只用盲盘即可"],
      ],
      answer: 1,
      explain: ["Cut-off ปรับเฉพาะส่วนต่าง ณ เวลาที่นับ ไม่ทับการขายหลังนับ ร้านขายต่อได้ · Freeze ทำให้ลูกค้าซื้อสินค้าในรอบไม่ได้จนกว่าจะอนุมัติ", "Cut-off posts only the variance at count time and doesn't overwrite later sales, so the store keeps selling. Freeze blocks those items until approval.", "Cut-off 只按盘点时刻调整差异，不覆盖之后的销售，门店可继续营业；冻结会在审批前禁止销售这些商品。"],
    },
    {
      q: ["วันนี้สาขาสยามมีลูกค้าแน่นร้าน รอบนับ 20:00–22:00 ยังไม่มีใครเริ่ม หัวหน้าอยากเลื่อนไป 1 ชั่วโมงเฉพาะวันนี้ ควรทำอย่างไร", "Siam is packed today; its 20:00–22:00 round hasn't started. The leader wants to move just today's round by 1 hour. What to do?", "今天暹罗店客流很多，20:00–22:00 轮次尚未开始。主管只想把今天这一轮推迟 1 小时，怎么做？"],
      choices: [
        ["แก้ตารางหลักให้เริ่ม 21:00", "Edit the schedule to start at 21:00", "把计划改为 21:00 开始"],
        ["ยกเลิกรอบแล้วรอสัปดาห์หน้า", "Cancel the round and wait for next week", "取消本轮等下周"],
        ["กดวันนี้ในปฏิทิน › แถวสาขาสยาม กด ⋯ › \"เลื่อน +1 ชม.\"", "Tap today on the calendar › on Siam's row press ⋯ › \"Move +1 h\"", "在日历点今天 › 暹罗店行点 ⋯ ›「顺延 1 小时」"],
        ["บอกพนักงานให้เริ่มช้าเอง", "Tell staff to just start late", "让员工自己晚点开始"],
      ],
      answer: 2,
      explain: ["การเลื่อนรายรอบเปลี่ยนเฉพาะรอบนั้น ตารางหลักไม่เปลี่ยน และบันทึกในประวัติ · แก้ตารางหลักจะกระทบทุกรอบที่ยังไม่เริ่ม · ปล่อยให้เริ่มช้าจะถูกบันทึกว่า \"ช้า\"", "Moving a single round changes only that round, keeps the schedule and is logged in history. Editing the schedule affects every unstarted round; starting late gets flagged \"late\".", "单轮改期只影响本轮、计划不变并记入历史；修改计划会影响所有未开始的轮次；迟开始会被标记「迟」。"],
    },
    {
      q: ["รอบนับหนึ่งมีพนักงานกดเริ่มนับไปแล้ว หัวหน้าเปิด \"เลื่อน / ขยายเวลา\" จะเปลี่ยนอะไรได้", "Staff have already started a round. What can the leader change in \"Reschedule / extend\"?", "员工已开始某轮。主管在「改期/延长」中能改什么？"],
      choices: [
        ["ได้ทั้งเวลาเริ่มและเวลาที่ต้องเสร็จ", "Both start and due time", "开始和截止时间都能改"],
        ["เฉพาะเวลาที่ต้องเสร็จ (ขยายเวลา)", "Only the due time (extend)", "只能改截止时间（延长）"],
        ["เปลี่ยนแบบนับจากกล่องเป็น SN", "Switch the type from box to SN", "把按箱改成 SN"],
        ["แก้อะไรไม่ได้เลย", "Nothing at all", "什么都不能改"],
      ],
      answer: 1,
      explain: ["รอบที่เริ่มแล้วช่องเวลาเริ่มถูกล็อก ขยายได้เฉพาะเวลาที่ต้องเสร็จ (มีปุ่มลัด +30 นาที ถึง +1 วัน) และทุกครั้งบันทึกในประวัติ", "Once started, the start time is locked; only the due time can be extended (shortcuts +30 min to +1 day), and every change is logged.", "已开始的轮次开始时间被锁定，只能延长截止时间（快捷 +30 分钟至 +1 天），每次都会记录。"],
    },
    {
      q: ["สาขาเคยมีของหายบ่อย หัวหน้าอยากได้หลักฐานว่ามีการนับจริงทุกรอบ ควรตั้งอะไรเพิ่ม", "A branch has had frequent losses; the leader wants proof every round was really counted. What should be added?", "某门店常丢货，主管希望每轮都有确实盘点的证据，应加设什么？"],
      choices: [
        ["ติ๊ก \"ต้องถ่ายรูปหลักฐาน\" — พนักงานต้องแนบรูปอย่างน้อย 1 รูปก่อนส่งตรวจ", "Tick \"Require photo evidence\" — staff must attach at least 1 photo before submitting", "勾选「需拍照取证」— 员工提交前须至少附 1 张照片"],
        ["เพิ่มเกณฑ์นับซ้ำเป็น 10 ชิ้น", "Raise the recount threshold to 10 units", "把复盘阈值提高到 10 件"],
        ["ปิด Blind count", "Turn off blind count", "关闭盲盘"],
        ["ตั้งเวลาเสร็จ 7 วัน", "Set a 7-day window", "时限设为 7 天"],
      ],
      answer: 0,
      explain: ["บังคับรูปทำให้ส่งตรวจไม่ได้จนกว่าจะมีรูป และหลังบ้านเห็นจำนวนรูปทุกรอบ (ตัวเลขแดงถ้ายังไม่มี) · ปิด Blind หรือเพิ่มเกณฑ์ทำให้ตรวจจับปัญหาได้น้อยลง", "Required photos block submission until one is attached, and the back office sees photo counts for every round (red when missing). Turning off blind or loosening thresholds catches less.", "强制拍照在附照片前无法提交，后台可看到每轮照片数（缺失显示红色）。关闭盲盘或放宽阈值会更难发现问题。"],
    },
    {
      q: ["ร้านปิดวันหยุดนักขัตฤกษ์ รอบนับวันนั้นยังไม่มีใครเริ่ม ควรทำอย่างไร", "The store is closed for a public holiday and that day's round hasn't started. What should you do?", "门店公共假日休息，当天轮次无人开始，应怎么做？"],
      choices: [
        ["ลบตารางนับทิ้ง", "Delete the schedule", "删除盘点计划"],
        ["ปล่อยไว้ให้ขึ้นเลยกำหนด", "Leave it to go overdue", "放着让它逾期"],
        ["กดวันนั้นในปฏิทิน › แถวสาขา กด ⋯ › \"ยกเลิกรอบนี้…\" ใส่เหตุผล เช่น ปิดร้านวันหยุด (กู้คืนได้ภายหลัง)", "Tap that day on the calendar › on the branch row press ⋯ › \"Cancel round…\" with a reason like \"store closed\" (can be restored later)", "在日历点该日 › 门店行点 ⋯ ›「取消本轮…」并填原因如「门店休息」（之后可恢复）"],
        ["ปิดสวิตช์ \"เปิดใช้\" ของตารางถาวร", "Switch the schedule off permanently", "永久关闭计划的「启用」开关"],
      ],
      answer: 2,
      explain: ["ยกเลิกเฉพาะรอบนั้นพร้อมเหตุผล (อย่างน้อย 3 ตัวอักษร) ตารางยังทำงานตามปกติ และกู้คืนได้จากเมนูของรอบ · ลบหรือปิดตารางกระทบทุกรอบ", "Cancel just that round with a reason (min 3 characters); the schedule keeps running and the round can be restored from its menu. Deleting or disabling affects every round.", "只取消该轮并填原因（至少 3 个字），计划照常运行，可从菜单恢复；删除或停用会影响所有轮次。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งตารางนับใหม่", "Order the steps to create a count schedule", "将新建盘点计划的步骤排序"],
      items: [
        ["กด \"ตั้งตารางนับ\"", "Press \"New schedule\"", "点「新建计划」"],
        ["ข้อ 1–2: เลือกนับอะไร และสาขาไหน", "Q1–2: choose what to count and which branches", "第 1–2 题：选择盘点什么和哪些门店"],
        ["ข้อ 3–4: เลือกบ่อยแค่ไหน และเวลาไหน", "Q3–4: choose how often and what time", "第 3–4 题：选择频率和时间"],
        ["ข้อ 5: ตรวจชื่อที่ระบบตั้งให้ (แก้ได้)", "Q5: check the suggested name (editable)", "第 5 题：检查建议名称（可修改）"],
        ["ตรวจสรุป + 6 รอบถัดไป แล้วกด \"บันทึก\"", "Check the summary and next 6 rounds, then \"Save\"", "检查摘要与接下来 6 轮后点「保存」"],
      ],
      explain: ["ฟอร์มถามทีละข้อบนลงล่าง ค่าพิเศษอยู่ใน \"ตั้งค่าเพิ่มเติม\" (ไม่ต้องแตะก็ได้) และกล่องสรุปท้ายฟอร์มช่วยยืนยันว่าวันเวลาตรงที่ตั้งใจก่อนบันทึก", "The form asks one question at a time, top to bottom; special options sit in \"More settings\" (optional), and the summary at the end confirms the dates before you save.", "表单自上而下逐题提问，特殊选项在「更多设置」中（可不动），底部摘要帮助保存前确认日期。"],
    },
    {
      q: ["ในปฏิทินรอบนับ (ทุกสาขา) วันที่ผ่านมาขึ้นชิปสีเหลือง \"กล่อง 30/30 · ต่าง 3 สาขา\" หมายความว่าอะไร", "On the count calendar (all branches) a past day shows an amber chip \"Box 30/30 · 3 with diff\". What does it mean?", "盘点日历（全部门店）中某过去日期显示黄色标签「按箱 30/30 · 3 店有差异」，代表什么？"],
      choices: [
        ["มี 3 สาขาไม่ได้นับ", "3 branches didn't count", "3 个门店没盘点"],
        ["ทุกสาขานับเสร็จแล้ว แต่ 3 สาขานับได้ไม่ตรงกับระบบ — กดวันนั้นเพื่อดูว่าสาขาไหน ขาด/เกินเท่าไร", "Every branch finished, but 3 didn't match the system — tap the day to see which ones and by how much", "所有门店已完成，但 3 店与系统不一致 — 点该日查看是哪些门店、差多少"],
        ["ยังไม่ถึงวันนับ", "The count day hasn't come yet", "尚未到盘点日"],
        ["ระบบยกเลิกรอบ 3 สาขา", "The system cancelled 3 rounds", "系统取消了 3 个门店的轮次"],
      ],
      answer: 1,
      explain: ["30/30 = เสร็จครบ · สีเหลือง = มีผลต่าง · สีแดงถึงจะหมายถึงพลาด/เลยกำหนด · เส้นประ = ตามแผนยังไม่ถึง", "30/30 = all finished · amber = differences · red would mean missed/overdue · dashed = planned, not yet.", "30/30 = 全部完成 · 黄色 = 有差异 · 红色才表示漏盘/逾期 · 虚线 = 计划中未到。"],
    },
    {
      q: ["อยากเห็นผลต่างรายรอบของสาขาเดียวตลอดทั้งเดือน (เช่น \"ต่าง 2 รายการ −1 +0 · −฿590\") ทำอย่างไรเร็วที่สุด", "You want to see each round's variance for one branch across the month (e.g. \"2 diff −1 +0 · −฿590\"). Fastest way?", "想查看某一门店整月每轮的差异（如「差异 2 项 −1 +0 · −฿590」），最快的方法？"],
      choices: [
        ["ดาวน์โหลด Excel ทุกวัน", "Download Excel every day", "每天下载 Excel"],
        ["เปิดแท็บงานประจำ", "Open the Repeating tab", "打开「重复任务」标签"],
        ["ในปฏิทิน เลือกสาขานั้นที่ช่อง \"ทุกสาขา\" — ชิปจะแสดงรายรอบพร้อมผลต่างหรือ \"✓ ตรงครบ\"", "On the calendar pick that branch in \"All branches\" — chips then show each round with its variance or \"✓ All match\"", "在日历的「全部门店」中选择该店 — 标签显示每轮差异或「✓ 全部一致」"],
        ["แก้ตารางนับให้เหลือสาขาเดียว", "Edit the schedule down to one branch", "把计划改成只有一家门店"],
      ],
      answer: 2,
      explain: ["เลือกสาขาเดียว ปฏิทินเปลี่ยนจากชิปรวมเป็นชิปรายรอบที่บอกผลต่าง (รายการ · ขาด/เกิน · มูลค่า) ทันที โดยไม่ต้องแก้ตาราง", "Choosing one branch switches the calendar from combined chips to per-round chips with the variance (lines · short/over · value) — no schedule change needed.", "选一家门店后，日历立即从汇总标签变为显示差异的单轮标签（项数 · 短少/溢余 · 金额），无需修改计划。"],
    },
    {
      q: ["หัวหน้าอยากรู้ว่าสาขาที่ \"มีผลต่าง\" เมื่อวาน ขาดสินค้าตัวไหน กี่ชิ้น มูลค่าเท่าไร ทำอย่างไรเร็วที่สุด", "A leader wants to know which products a \"Differences\" branch was short yesterday, by how many and how much. Fastest way?", "主管想知道昨天「有差异」的门店缺了哪些商品、多少件、多少钱，最快的方法？"],
      choices: [
        ["กดเมื่อวานในปฏิทิน › แท็บ \"มีผลต่าง\" › กดแถวสาขา › กรอง \"เฉพาะที่ต่าง\" ในรายละเอียดรอบนับ", "Tap yesterday › \"Differences\" tab › tap the branch row › filter \"Differences only\" in the round detail", "点昨天 ›「有差异」标签 › 点门店行 › 在轮次详情中筛选「仅差异」"],
        ["โทรถามพนักงานสาขา", "Phone the branch staff", "打电话问门店员工"],
        ["ดาวน์โหลดยอดขายเมื่อวาน", "Download yesterday's sales", "下载昨天的销售"],
        ["แก้ตารางนับเป็นนับ SN", "Change the schedule to an SN count", "把计划改成 SN 盘点"],
      ],
      answer: 0,
      explain: ["แผงรายวันมีแท็บสถานะพร้อมจำนวน กดแถวจะเห็นรายสินค้า ระบบ/คลังกลาง/นับได้/ต่าง (ชิ้น · บาท) ผู้นับ และรูปหลักฐาน — กรองเฉพาะที่ต่างแล้วดาวน์โหลด Excel ได้", "The day panel has status tabs with counts; a row opens the per-product table (system/central/counted/diff qty and ฿/counted by) and photo evidence — filter to differences and export to Excel.", "当日面板有带数量的状态标签；点击行可看商品明细（系统/中央仓/实盘/差异件数与金额/盘点人）与照片 — 筛选差异后可导出 Excel。"],
    },
    {
      q: ["วันนี้มี 6 สาขายังไม่เริ่มนับ ทุกสาขาขอเวลาเพิ่ม 1 ชั่วโมง ทำอย่างไรเร็วที่สุด", "Six branches haven't started today's count and all ask for one more hour. Fastest way?", "今天有 6 个门店尚未开始盘点，都要求延长 1 小时，最快的方法？"],
      choices: [
        ["แก้ตารางหลักให้ยาวขึ้น 1 ชม.", "Edit the schedule to be 1 h longer", "把计划时长加 1 小时"],
        ["เปิดแผงวันนี้ › กด \"เลือกที่ยังไม่นับ\" › กด \"ขยายเวลา +1 ชม.\" ครั้งเดียว", "Open today's panel › \"Select not counted\" › press \"Extend +1 h\" once", "打开今天面板 ›「选择未盘点」› 点一次「延长 1 小时」"],
        ["ยกเลิกทั้ง 6 รอบ", "Cancel all six rounds", "取消 6 个轮次"],
        ["ปล่อยให้ขึ้นว่าพลาด", "Let them show as missed", "任由显示漏盘"],
      ],
      answer: 1,
      explain: ["ติ๊กหลายแถวแล้วทำพร้อมกันได้ — ขยายเฉพาะรอบวันนี้ ตารางหลักไม่เปลี่ยน และทุกรอบบันทึกในประวัติ", "Tick several rows and act once — only today's rounds are extended, the schedule stays, and each round logs it in history.", "勾选多行一次操作 — 只延长今天的轮次，计划不变，每轮都会记入历史。"],
    },
    {
      q: ["รอบนับแบบ Cut-off: พนักงานนับชั้นได้ 5 ชิ้น ระหว่างนั้นขายไป 1 ชิ้น แล้วค่อยกดบันทึกยอด ผลจะเป็นอย่างไร", "Cut-off count: staff counted 5 on the shelf, 1 sold meanwhile, then they saved the line. What happens?", "Cut-off 盘点：员工点到货架 5 件，期间售出 1 件后才保存该行，结果如何？"],
      choices: [
        ["ตรงพอดี เพราะระบบล็อกสต๊อกไว้", "Matches, because stock is frozen", "一致，因为库存被冻结"],
        ["เกิน +1 เพราะยอดระบบ ณ ตอนกดบันทึกหักบิลนั้นไปแล้ว — AI จะชี้บิลนั้นเป็นหลักฐาน", "Over by +1, because the system qty at save time already deducted that bill — the AI points to that bill as evidence", "多 +1，因为保存时系统数已扣减该账单 — AI 会将该账单列为证据"],
        ["ขาด −1", "Short by −1", "少 −1"],
        ["ระบบไม่ให้บันทึก", "The system blocks saving", "系统不允许保存"]
      ],
      answer: 1,
      explain: ["Cut-off จำยอดระบบ ณ วินาทีที่กดบันทึกรายการนั้น บิลที่เข้าระบบก่อนกดบันทึกถูกหักแล้ว แต่ของที่นับไปก่อนหน้ารวมชิ้นที่ขายไว้ จึงเกิน +1 · ควรบันทึกทันทีหลังนับแต่ละรายการ", "Cut-off captures system qty the moment the line is saved. The bill saved before that was already deducted, but the shelf count included that unit — so +1. Save each line right after counting it.", "Cut-off 在保存该行时截取系统数。保存前入系统的账单已扣减，但点货时包含该件，因此多 +1。应每盘完一行立即保存。"],
    },
    {
      q: ["ต้องการส่งผลนับให้ผู้ตรวจสอบภายนอกดูโดยไม่ต้องล็อกอิน ควรทำอย่างไร", "You want an outside auditor to see the result without signing in. What do you do?", "希望外部审计无需登录即可查看结果，应怎么做？"],
      choices: [
        ["คัดลอกลิงก์ในระบบ /admin/work?view=counts&run=…", "Copy the in-app link /admin/work?view=counts&run=…", "复制系统内链接 /admin/work?view=counts&run=…"],
        ["แชร์ › ลิงก์สาธารณะ ใส่ชื่อผู้ถือ เลือกภาพนิ่ง ตั้งวันหมดอายุ (ไม่แสดงต้นทุน/มูลค่าบาท) — ทำได้หลังส่งตรวจ", "Share › Public link with a holder name, snapshot and an expiry (no cost or baht value) — after submission", "分享 › 公开链接，填写持有人、选快照并设有效期（不显示成本/金额）— 提交后可用"],
        ["ส่งรหัสผ่านของตัวเองให้", "Give them your password", "把自己的密码给对方"],
        ["แคปหน้าจอระหว่าง Blind count", "Screenshot during the blind count", "盲盘期间截图"]
      ],
      answer: 1,
      explain: ["ลิงก์ในระบบต้องล็อกอินและมีสิทธิ์ · ลิงก์สาธารณะเปิดได้เลย มีชื่อผู้ถือ วันหมดอายุ ปิดใช้ได้ และตัดต้นทุน/ข้อมูลลูกค้าออกเสมอ", "In-app links need sign-in and permission. Public links open directly, carry a holder name and expiry, can be disabled, and always strip cost and customer data.", "系统内链接需登录和权限。公开链接可直接打开，有持有人与有效期，可停用，并始终去除成本与客户信息。"],
    },
    {
      q: ["เปิดแผง \"สาเหตุที่เป็นไปได้\" ซ้ำ ระบบเรียก AI ใหม่ทุกครั้งหรือไม่", "Reopening the \"Possible causes\" panel — does it call the AI every time?", "再次打开「可能原因」面板会每次调用 AI 吗？"],
      choices: [
        ["เรียกใหม่ทุกครั้ง", "Yes, every time", "每次都调用"],
        ["ไม่ — ใช้ผลที่เก็บไว้ ถ้าผลนับเปลี่ยนจะเตือนให้กด \"วิเคราะห์ใหม่\"", "No — the saved result is shown; if the count changed you're prompted to \"Re-analyse\"", "不会 — 显示已保存结果；盘点有变会提示「重新分析」"],
        ["ไม่เคยเก็บผล", "Results are never saved", "从不保存结果"],
        ["ต้องลบรอบก่อน", "You must delete the round first", "必须先删除轮次"]
      ],
      answer: 1,
      explain: ["ผลวิเคราะห์เก็บต่อรอบนับ เปิดซ้ำไม่เสียเวลา/ค่า AI · กด \"วิเคราะห์ใหม่\" เมื่อต้องการบังคับคำนวณใหม่", "The analysis is stored per count round, so reopening costs no time or AI fees · press \"Re-analyse\" to force a fresh run.", "分析结果按盘点轮次保存，再次打开不耗时也不产生 AI 费用 · 需要时点「重新分析」强制重新计算。"],
    },
  ],
};

// โอนย้ายสินค้า (ข้อสอบหลักของบท tf-* อยู่ใน core.ts — ที่นี่คือข้อเพิ่ม)
const TRANSFER_MORE: QuizBank = {
  "tf-overview": [
    {
      q: ["ลูกค้าโทรถามว่าเครื่องที่โอนมาให้ \"ตอนนี้อยู่ไหน\" ในใบโอนควรดูจุดใดถึงตอบได้เร็วที่สุด", "A customer asks where the unit being transferred to them is right now. Where on the transfer do you look first?", "顾客来电问调给他的机器「现在在哪」，应先看调拨单的哪里？"],
      choices: [
        ["ปุ่มพิมพ์ใบ CO", "The Print CO button", "打印 CO 按钮"],
        ["กล่อง \"มอนิเตอร์สต๊อก — ของอยู่ไหนตอนนี้\" (จองส่ง · กำลังส่งออก · พร้อมขาย ฝั่งปลายทาง)", "The “Stock monitor — where is it now” box (reserved · outbound · sellable at destination)", "「库存位置监控」框（预留 · 出库在途 · 调入方可售）"],
        ["หน้ายอดขาย", "The sales page", "销售页"],
        ["ปุ่มแชร์ฟอร์ม", "The Share button", "分享按钮"],
      ],
      answer: 1,
      explain: ["มอนิเตอร์สต๊อกแสดงยอดทั้งต้นทางและปลายทางแยกสถานะ จึงบอกได้ทันทีว่าของยังจองอยู่ที่ต้นทาง กำลังเดินทาง หรือเข้าพร้อมขายแล้ว", "The stock monitor shows both ends split by state, so you can tell at once whether it's still reserved, on the way or already sellable.", "库存监控按状态显示两端数量，可立即判断货是仍在预留、在途还是已可售。"],
    },
    {
      q: ["ใบโอนรออนุมัติมาตั้งแต่เมื่อวานเช้า (เกิน 24 ชม.) จะไปโผล่ในกลุ่มใดเพิ่ม", "A transfer has been awaiting approval since yesterday morning (over 24h). Which extra group does it appear in?", "一张调拨单从昨天早上起待审批（超过 24 小时），会额外出现在哪一组？"],
      choices: [
        ["เสร็จแล้ว", "Done", "完成"],
        ["มีปัญหา", "Issues", "异常"],
        ["ไม่โผล่ที่ไหนเลย", "Nowhere else", "不会出现在别处"],
        ["เกินเวลา", "Overdue", "逾期"],
      ],
      answer: 3,
      explain: ["เพดานเวลา: รออนุมัติ 24 ชม. · รอสแกน/ส่ง 48 ชม. · ระหว่างทาง/รับไม่ครบ 72 ชม. นับจากวันสร้างใบ เกินแล้วขึ้นกลุ่ม \"เกินเวลา\" พร้อมป้าย \"ค้าง x วัน\"", "Limits: approval 24h · scan/ship 48h · in transit/partial 72h from creation. Beyond that it shows under “Overdue” with an “x days overdue” tag.", "时限：审批 24 小时 · 扫描/发货 48 小时 · 在途/部分接收 72 小时（从建单起算）。超时会出现在「逾期」并带「逾期 x 天」标记。"],
    },
    {
      q: ["ในรายการเห็นใบหนึ่งสถานะ \"ปิดรับโดยมีส่วนขาด\" หมายความว่าอะไร", "A transfer shows “Closed with shortage”. What does that mean?", "列表中某单显示「结单·有缺量」，代表什么？"],
      choices: [
        ["ปลายทางปิดรับแล้ว แต่ยังมีของที่ไม่มาถึง ต้องตามเคสส่วนขาดต่อ", "The destination closed receiving, but some goods never arrived — the shortage still needs follow-up", "调入方已结单，但仍有货未到，需继续跟进缺量案件"],
        ["รับครบทุกชิ้นแล้ว", "Everything was received", "已全部收齐"],
        ["ใบถูกยกเลิก", "The transfer was cancelled", "单据已取消"],
        ["ยังไม่ได้อนุมัติ", "It hasn't been approved", "尚未审批"],
      ],
      answer: 0,
      explain: ["\"ปิดรับโดยมีส่วนขาด\" ต่างจาก \"เสร็จสิ้น · รับครบ\" — ของบางส่วนไม่มาถึง และเคสส่วนขาดยังรอตัดสิน", "“Closed with shortage” differs from “Completed · full” — some goods didn't arrive and the shortage cases still await a decision.", "「结单·有缺量」不同于「已完成·齐」— 部分货未到，缺量案件仍待处理。"],
    },
  ],
  "tf-request-stock": [
    {
      q: ["สาขาคุณต้องการหูฟัง 5 ชิ้น ระบบแนะนำ: อันดับ 1 \"ใกล้สุด\" 3 กม. พร้อมโอน 1 · อันดับ 2 อยู่ 12 กม. พร้อมโอน 8 ควรทำอย่างไร", "You need 5 headphones. Suggestions: #1 “Nearest” 3 km with 1 available · #2 at 12 km with 8 available. What should you do?", "你需要 5 副耳机。推荐：第 1「最近」3 公里可调 1 · 第 2 在 12 公里可调 8。应怎么做？"],
      choices: [
        ["เลือกอันดับ 1 แล้วพิมพ์จำนวน 5", "Pick #1 and type 5", "选第 1 并填 5"],
        ["ส่งคำขอ 5 ใบ ใบละ 1 ชิ้นไปอันดับ 1", "Send five 1-unit requests to #1", "向第 1 发 5 张各 1 件的申请"],
        ["เลือกอันดับ 2 ที่มีพอ ขอ 5 ชิ้นในใบเดียว", "Pick #2, which has enough, and request 5 in one transfer", "选够数的第 2，一张单申请 5 件"],
        ["รอจนอันดับ 1 มีของครบ", "Wait until #1 has enough", "等第 1 补够货"],
      ],
      answer: 2,
      explain: ["จำนวนที่ขอใส่เกินยอดพร้อมโอนของต้นทางไม่ได้ ไม่จำเป็นต้องเลือกอันดับ 1 เสมอ สาขาที่มีพอในใบเดียวจบเร็วกว่า", "You can't exceed the source's available qty, and #1 isn't mandatory — one transfer from a branch with enough is faster.", "申请数量不能超过调出方可调数量，也不必总选第 1 — 从够数的门店一单调完更快。"],
    },
    {
      q: ["หลังกด \"ส่งคำขอ\" สาขาต้นทางโทรมาว่ายอดพร้อมขายหูฟังของเขาลดลงทันที ทั้งที่ของยังอยู่บนชั้น เพราะอะไร", "Right after you send a request, the source calls: their sellable headphone count dropped though the goods are still on the shelf. Why?", "你发送申请后，调出方来电说耳机可售数立即减少，但货还在架上。为什么？"],
      choices: [
        ["ระบบผิดพลาด ต้องแจ้ง IT", "A system bug — call IT", "系统故障，需报 IT"],
        ["ระบบจองจำนวนนั้นไว้ที่ต้นทางตั้งแต่สร้างคำขอ ถ้าปฏิเสธ/ยกเลิกยอดจองจะคืนเอง", "The qty is reserved at the source from the moment the request is created; reject/cancel releases it", "从建单起即在调出方预留该数量，拒绝/取消后会自动释放"],
        ["สต๊อกถูกตัดไปแล้วเพราะของส่งออกแล้ว", "Stock was deducted because the goods shipped", "货已发出所以已扣库存"],
        ["ลูกค้าจองไว้", "A customer reserved them", "顾客预订了"],
      ],
      answer: 1,
      explain: ["การสร้างใบโอนจากสาขาจะจองของที่ต้นทางทันที (พร้อมขายลด แต่ของยังอยู่) จึงไม่ควรส่งคำขอซ้ำเผื่อไว้", "Creating a transfer from a branch reserves source stock at once (sellable drops, goods stay) — so don't send duplicate “just in case” requests.", "从门店建调拨单会立即预留调出库存（可售减少，货仍在），所以不要重复发「以防万一」的申请。"],
    },
    {
      q: ["ค้นหาสินค้าในฟอร์มขอสินค้าเข้าแล้วขึ้น \"มี 0 สาขา\" ควรทำอย่างไร", "Searching in the request form shows “in 0 branches”. What should you do?", "申请表中搜索商品显示「0 店」，应怎么做？"],
      choices: [
        ["ส่งคำขอไปสาขาใดก็ได้", "Send the request to any branch", "随便发给某家门店"],
        ["ใส่จำนวนติดลบ", "Enter a negative quantity", "填负数"],
        ["กดส่งคำขอซ้ำหลายครั้ง", "Press send several times", "多次点击发送"],
        ["ไม่มีสาขาไหนมีของพร้อมโอน — ต้องสั่งเข้าจากคลัง/ฝ่ายจัดซื้อแทน", "No branch has available stock — order from the warehouse/purchasing instead", "没有门店有可调库存 — 需改向仓库/采购订货"],
      ],
      answer: 3,
      explain: ["ระบบแสดงเฉพาะสาขาที่มีของพร้อมโอนมากกว่า 0 ถ้าไม่มีเลยจะขึ้น \"ยังไม่มีสาขาใดมีสินค้านี้พร้อมโอน\" ขอโอนไม่ได้", "Only branches with available stock above 0 are listed; with none, it says no branch has it and you can't request a transfer.", "只列出可调库存大于 0 的门店；若没有，会提示暂无门店有货，无法申请调拨。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนการขอสินค้าเข้าสาขาให้ถูก", "Put the stock-request steps in order", "将申请调入的步骤排序"],
      items: [
        ["กด \"ขอสินค้าเข้า\" และตรวจสาขาของฉัน (ปลายทาง)", "Click “Request stock” and check My branch (destination)", "点「申请调入」并确认我的门店（调入）"],
        ["ค้นหาและเลือกสินค้าให้ตรง SKU", "Search and pick the item with the right SKU", "搜索并选择正确 SKU 的商品"],
        ["เลือกสาขาต้นทางจากรายการที่เรียงใกล้สุด", "Choose a source from the nearest-first list", "从按距离排序的列表中选择调出门店"],
        ["ใส่จำนวนไม่เกิน \"สูงสุด\"", "Enter a quantity within the “max”", "填写不超过「最多」的数量"],
        ["กด \"ส่งคำขอ → รอต้นทางอนุมัติ\"", "Press “Send request”", "点「发送申请」"],
      ],
      explain: ["ปลายทางเลือกตัวเองก่อน (ระยะทางคิดจากปลายทาง) → สินค้า → ต้นทาง → จำนวน → ส่ง แล้วรอต้นทางอนุมัติ", "Destination first (distances use it) → product → source → qty → send, then wait for the source to approve.", "先定调入方（距离据此计算）→ 商品 → 调出方 → 数量 → 发送，然后等调出方审批。"],
    },
  ],
  "tf-create": [
    {
      q: ["ตอนเปิดใบโอน ยิง SN เครื่องหนึ่งแล้วระบบเด้งแดง \"SN นี้กำลังอยู่ระหว่างโอนในใบอื่นแล้ว\" ควรทำอย่างไร", "Creating a transfer, you scan an SN and get a red “This SN is already in transit”. What should you do?", "建调拨单时扫一个 SN 弹出红色「该 SN 已在途」，应怎么做？"],
      choices: [
        ["ไม่ใส่เครื่องนั้น ตรวจว่าใบไหนถือ SN นี้อยู่ แล้วหยิบเครื่องอื่นที่อยู่ในสต๊อกจริง", "Leave that unit out, check which transfer holds the SN, and use another unit actually in stock", "不要用这台，查明哪张单占用此 SN，改用确实在库的另一台"],
        ["พิมพ์ SN ใหม่ที่คิดขึ้นเอง", "Type a made-up SN", "自己编一个 SN"],
        ["ใส่จำนวนแทนการสแกน", "Type a quantity instead of scanning", "改填数量不扫码"],
        ["ยิงซ้ำจนกว่าจะผ่าน", "Rescan until it passes", "重复扫到通过为止"],
      ],
      answer: 0,
      explain: ["ระบบจอง SN กลาง กันเครื่องเดียวถูกโอน/ขายซ้ำ SN ที่ขายแล้วหรือกำลังโอนจะไม่ถูกรับ ต้องใช้เครื่องที่อยู่ในสต๊อกจริง", "SNs are locked centrally so one unit can't be transferred/sold twice; sold or in-transit SNs are refused — use a unit really in stock.", "SN 集中锁定，防止同一台被重复调拨/销售；已售或在途的 SN 会被拒绝，需使用确实在库的设备。"],
    },
    {
      q: ["ใส่สินค้าครบแล้ว แต่ปุ่ม \"ส่งคำขออนุมัติ\" กดไม่ได้ และมีตัวแดงใต้ช่องต้นทาง/ปลายทาง น่าจะเพราะอะไร", "Items are added but “Send for approval” is disabled and there's red text under From/To. Most likely cause?", "商品已加好，但「提交审批」无法点击，调出/调入下方有红字。最可能的原因？"],
      choices: [
        ["ยังไม่ได้เขียนเหตุผล", "No reason was written", "没写原因"],
        ["ต้องเปิดโหมดแก้ไขก่อน", "Edit mode must be on", "需先开启编辑模式"],
        ["ต้นทางกับปลายทางเลือกเป็นที่เดียวกัน", "Source and destination are the same place", "调出与调入选了同一地点"],
        ["สินค้าแพงเกินไป", "The items are too expensive", "商品太贵"],
      ],
      answer: 2,
      explain: ["ต้นทางและปลายทางต้องไม่ใช่สาขาเดียวกัน ระบบขึ้นตัวแดงและล็อกปุ่มส่ง เหตุผลไม่บังคับ", "Source and destination must differ — it shows red text and locks submit. The reason field is optional.", "调出与调入不能相同，会显示红字并锁定提交按钮；原因栏为选填。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนเปิดใบโอนส่งของออกให้ถูก", "Order the steps to create an outgoing transfer", "将新建发货调拨单的步骤排序"],
      items: [
        ["กด \"ขอโอน\"", "Click “Request transfer”", "点「申请调拨」"],
        ["เลือกต้นทาง → ปลายทาง (คนละที่)", "Choose From → To (different places)", "选择调出 → 调入（不同地点）"],
        ["ค้นหา/ยิงบาร์โค้ดเพิ่มสินค้า และดูยอดพร้อมโอนแต่ละแถว", "Search/scan to add items and check each row's availability", "搜索/扫码加商品并核对每行可调数"],
        ["สินค้ามี SN กด \"สแกน SN\" ทีละเครื่อง", "For SN items, “Scan SN” unit by unit", "有 SN 商品点「扫码」逐台扫描"],
        ["เขียนเหตุผล แล้วกด \"ส่งคำขออนุมัติ\"", "Write a reason, then “Send for approval”", "填写原因后点「提交审批」"],
      ],
      explain: ["เลือกต้นทางก่อนเพิ่มสินค้า เพราะยอดพร้อมโอนแต่ละแถวคิดจากต้นทาง แล้วค่อยสแกน SN ใส่เหตุผล และส่ง", "Pick the source before adding items (availability is per source), then scan SNs, add a reason and submit.", "先选调出方再加商品（可调数按调出方计算），再扫 SN、填原因并提交。"],
    },
  ],
  "tf-ship": [
    {
      q: ["สแกน SN ครบทุกรายการแล้ว แต่ปุ่ม \"ยืนยันสแกนออก\" ยังเป็นสีเทา พบว่ารายการหนึ่งขอ 3 เครื่องแต่ยิงไป 4 ควรทำอย่างไร", "Every item is scanned but “Confirm scan-out” is still grey; one line asks for 3 units but you scanned 4. What do you do?", "已扫完所有商品但「确认出库」仍是灰色；某行申请 3 台却扫了 4 台。怎么办？"],
      choices: [
        ["กดย้ำหลาย ๆ ครั้ง", "Click it repeatedly", "反复点击"],
        ["ส่งไปทั้ง 4 เครื่องเลย", "Ship all 4", "4 台全发"],
        ["ยกเลิกใบโอนทั้งใบ", "Cancel the whole transfer", "取消整张单"],
        ["เปิดสแกน SN ลบเครื่องที่เกินด้วยถังขยะให้เหลือ 3 แล้วบันทึก", "Open Scan SN, bin the extra unit so there are exactly 3, then save", "打开扫码，用垃圾桶删去多扫的那台只留 3 台，再保存"],
      ],
      answer: 3,
      explain: ["ยืนยันสแกนออกได้เมื่อจำนวน SN ของทุกรายการ \"เท่ากับ\" ที่ขอพอดี ขาดหรือเกินก็กดไม่ได้", "Scan-out unlocks only when each item's SN count exactly equals the requested qty — short or over keeps it locked.", "只有每个商品的 SN 数恰好等于申请数量才能确认出库，少或多都不行。"],
    },
    {
      q: ["พนักงานกด \"เรียกรถ\" และ \"รถมารับแล้ว\" แต่รถยังจอดรอ ของยังไม่ขึ้นรถ สต๊อกต้นทางในระบบตอนนี้เป็นอย่างไร", "Staff pressed “Call carrier” and “Carrier arrived”, but goods aren't on the truck yet. What is the source's system stock now?", "员工已点「叫车」和「车已到」，但货还没上车。此时调出方系统库存如何？"],
      choices: [
        ["ยังไม่ถูกตัดออกจากชั้น — จะย้ายออกตอนกด \"ยืนยันส่งมอบสินค้า\" เท่านั้น", "Not moved off the shelf yet — it only moves on “Confirm handover”", "尚未离架 — 只有点「确认交付」才会移出"],
        ["ถูกตัดไปตั้งแต่กดเรียกรถ", "Deducted when the carrier was called", "叫车时已扣"],
        ["เข้าสต๊อกปลายทางแล้ว", "Already in the destination's stock", "已进入调入方库存"],
        ["หายไปจากระบบ", "Gone from the system", "从系统消失"],
      ],
      answer: 0,
      explain: ["เรียกรถ/รถมารับเป็นการประสานขนส่ง ยังไม่ตัดยอด การยืนยันส่งมอบจึงย้ายของออกจากต้นทางเป็น \"กำลังส่งออก\" — อย่ากดก่อนของขึ้นรถจริง", "Call/arrival is coordination only; “Confirm handover” moves goods out of the source into “outbound” — don't press it before they're loaded.", "叫车/车到只是协调运输；「确认交付」才把货从调出方移到「出库在途」— 货未上车前别点。"],
    },
    {
      q: ["ใบโอนรออนุมัติจากสาขาคุณ เปิดดูแล้วพบว่าขอผิดรุ่น ควรทำอย่างไร", "A transfer awaits your approval but the wrong model was requested. What should you do?", "一张待你审批的调拨单申请错了型号，应怎么做？"],
      choices: [
        ["อนุมัติไปก่อน แล้วค่อยส่งรุ่นที่ถูก", "Approve it and ship the right model anyway", "先批准，再发正确型号"],
        ["ใส่หมายเหตุว่า \"ขอผิดรุ่น\" แล้วกด \"ปฏิเสธ\" ยอดจองต้นทางจะคืนทันที", "Write “wrong model” in the note and press “Reject” — the source reservation is released at once", "在备注写「型号有误」后点「拒绝」，调出预留立即释放"],
        ["ปล่อยไว้ไม่ต้องทำอะไร", "Leave it", "不管它"],
        ["ลบใบโอนทิ้ง", "Delete the transfer", "删除调拨单"],
      ],
      answer: 1,
      explain: ["ช่องหมายเหตุอนุมัติ-ปฏิเสธจะขึ้นในใบให้ผู้ขอเห็นเหตุผล การปฏิเสธคืนยอดจองที่ต้นทางทันที", "The approval/rejection note is shown on the transfer so the requester sees why; rejecting releases the source reservation immediately.", "审批备注会显示在单上让申请人看到原因；拒绝会立即释放调出预留。"],
    },
    {
      type: "order",
      q: ["เรียงงานฝั่งต้นทางตั้งแต่ได้ใบจนของออกจากร้าน", "Order the source-side work from receiving the request to goods leaving", "将调出方从收到单据到货物离店的工作排序"],
      items: [
        ["ตรวจรายการแล้วกด \"อนุมัติ\"", "Check the items and press “Approve”", "核对商品后点「批准」"],
        ["กด \"สแกน SN\" ยิงเครื่องที่ส่งจริงให้ครบแล้วบันทึก", "“Scan SN” every unit actually sent, then save", "点「扫码」扫满实际发出的设备并保存"],
        ["กด \"ยืนยันสแกนออก\"", "Press “Confirm scan-out”", "点「确认出库」"],
        ["กด \"เรียกรถ\" → \"รถมารับแล้ว\" และเลือกขนส่ง", "“Call carrier” → “Carrier arrived” and pick the carrier", "「叫车」→「车已到」并选择承运商"],
        ["กด \"ยืนยันส่งมอบสินค้า\" ตอนของขึ้นรถจริง", "“Confirm handover” when goods are actually loaded", "货物真正上车时点「确认交付」"],
      ],
      explain: ["อนุมัติ → สแกน SN ครบ → ยืนยันสแกนออก (แพ็ค) → ประสานรถ → ยืนยันส่งมอบ (ตัดของออกจากต้นทาง)", "Approve → full SN scan → confirm scan-out (packed) → coordinate the truck → confirm handover (goods leave the source).", "批准 → 扫满 SN → 确认出库（打包）→ 协调车辆 → 确认交付（货物离开调出方）。"],
    },
  ],
  "tf-receive": [
    {
      q: ["ใบส่งมา 5 เครื่อง แต่วันนี้กล่องมาถึงแค่ 3 เครื่อง (อีกกล่องตามมาพรุ่งนี้) ควรทำอย่างไร", "The transfer shipped 5 units but only 3 arrived today (another box comes tomorrow). What should you do?", "单上发出 5 台，今天只到了 3 台（另一箱明天到）。应怎么做？"],
      choices: [
        ["รอจนครบ 5 เครื่องแล้วค่อยรับทั้งหมด ระหว่างนี้วางขายไปก่อน", "Wait for all 5 before receiving; sell them meanwhile", "等 5 台齐了再收，期间先卖"],
        ["กด \"ปิดรับ (ยอมรับส่วนขาด)\" ทันที", "Press “Close with shortage” right away", "立即点「接受缺量结单」"],
        ["สแกน 3 เครื่องที่มาถึงแล้ว \"ยืนยันรับเข้า\" รอบแรก พรุ่งนี้รับรอบสอง", "Scan the 3 that arrived and “Confirm receive” as round one; receive round two tomorrow", "扫描已到的 3 台并「确认入库」作为第一轮，明天收第二轮"],
        ["ปฏิเสธทั้งใบ", "Reject the whole transfer", "拒收整张单"],
      ],
      answer: 2,
      explain: ["รับเป็นรอบได้ ใบจะเป็น \"รับไม่ครบ\" และบันทึกใน \"รอบรับเข้า\" ไม่ควรปิดรับส่วนขาดถ้ายังมีของตามมา และไม่ควรขายของที่ยังไม่ได้รับเข้าระบบ", "You can receive in rounds — the transfer becomes “Partial” and each round is logged. Don't close with shortage while more is coming, and don't sell goods not yet received in the system.", "可分批收货，单据变为「部分接收」并记录每轮。仍有货要到时不要接受缺量结单，也不要销售尚未入系统的货。"],
    },
    {
      q: ["รับเข้าเรียบร้อยแล้ว ระหว่างจัดเรียงพบว่าเครื่องหนึ่งจอแตก (SN ตรงใบ) ควรทำอย่างไร", "After receiving, you find one unit (SN matched) has a cracked screen. What do you do?", "收货后整理时发现一台（SN 匹配）屏幕碎裂，怎么办？"],
      choices: [
        ["กด \"แจ้งปัญหา\" เลือก \"ชำรุด\" และ SN เครื่องนั้น — เครื่องย้ายไปพักตรวจ ขายไม่ได้", "Press “Report problem”, choose “Damaged” and that SN — the unit moves to quarantine, unsellable", "点「报告问题」选「损坏」及该 SN — 该机转入暂扣，不可售"],
        ["วางขายลดราคาเอง", "Put it on sale at a discount yourself", "自行打折出售"],
        ["ลบ SN ออกจากระบบ", "Delete the SN from the system", "从系统删除该 SN"],
        ["โอนกลับทั้งใบ", "Reverse the whole transfer", "整单退回"],
      ],
      answer: 0,
      explain: ["แจ้งชำรุดเลือกจาก SN ที่รับเข้าแล้วได้ ระบบย้ายเครื่องนั้นจาก \"รับแล้ว\" ไป \"พักตรวจ\" แล้วค่อยตัดสินส่งคืน/ซ่อม/ปล่อยขาย ไม่ต้องโอนกลับทั้งใบ", "Damage is reported against an already-received SN; that unit moves from received to quarantine for a return/repair/release decision — no need to reverse everything.", "损坏可针对已入库的 SN 上报，该机从「已收」转入「暂扣」，再决定退回/维修/放行，无需整单退回。"],
    },
    {
      q: ["รับของอยู่ เพื่อนร่วมงานเผลอยิงเครื่องเดิมซ้ำอีกครั้ง ตัวนับในป๊อปอัปจะเป็นอย่างไร", "While receiving, a colleague accidentally scans the same unit again. What happens to the counter in the pop-up?", "收货时同事不小心把同一台又扫了一次，弹窗计数会怎样？"],
      choices: [
        ["นับเพิ่มเป็น 2 เครื่อง ต้องลบเอง", "It counts 2 units; you must delete one", "计为 2 台，需手动删除"],
        ["ไม่เพิ่ม — SN ที่อยู่ในรายการแล้วระบบไม่ใส่ซ้ำ ตัวนับคงเดิม", "Nothing changes — an SN already in the list isn't added again, so the counter stays", "不变 — 已在列表中的 SN 不会重复加入，计数保持不变"],
        ["ระบบปิดใบโอนทันที", "The transfer closes immediately", "调拨单立即关闭"],
        ["เครื่องนั้นถูกพักตรวจ", "That unit is quarantined", "该机被暂扣"],
      ],
      answer: 1,
      explain: ["ช่องสแกนไม่เพิ่ม SN ที่มีอยู่แล้ว และตอนยืนยันรับ ระบบก็ไม่นับ SN ที่รับไปแล้วซ้ำ จึงยิงพลาดซ้ำได้โดยสต๊อกไม่เกิน", "The scan box ignores an SN already listed, and on confirm the system never re-counts an SN already received — an accidental rescan can't inflate stock.", "扫描框会忽略已在列表中的 SN，确认入库时也不会重复计算已收的 SN，误扫不会多出库存。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนรับของเข้าสาขาให้ถูก", "Order the steps to receive goods", "将收货入库步骤排序"],
      items: [
        ["กด \"รอฉันทำ\" แล้วเปิดใบที่ของมาถึง", "Open the arrived transfer from “My queue”", "在「待我处理」打开已到货的单"],
        ["กด \"สแกน SN\" ยิงทุกเครื่องที่ได้มาจริง", "“Scan SN” every unit you actually got", "点「扫码」扫描实际收到的每台"],
        ["อ่านผลเทียบ ตรง/ขาด/นอกใบโอน แล้วบันทึก", "Read matched/missing/not-in-order, then save", "查看匹配/缺/不在单结果后保存"],
        ["นับสินค้าไม่มี SN ให้ตรงของจริง", "Count non-serial items against the real goods", "清点无 SN 商品与实物一致"],
        ["กด \"ยืนยันรับเข้า\"", "Press “Confirm receive”", "点「确认入库」"],
        ["เครื่องชำรุด/SN ผิด กด \"แจ้งปัญหา\" ให้พักตรวจ", "Damaged/wrong units: “Report problem” to quarantine them", "损坏/SN 错误的设备点「报告问题」暂扣"],
      ],
      explain: ["สแกนและตรวจก่อน → ยืนยันรับเข้า → เครื่องที่มีปัญหาแจ้งให้พักตรวจทันทีก่อนวางขาย", "Scan and check first → confirm receive → report problem units into quarantine before anything goes on sale.", "先扫描核对 → 确认入库 → 有问题的设备在上架前立即上报暂扣。"],
    },
  ],
  "tf-discrepancy": [
    {
      q: ["ของมาไม่ครบ 1 ชิ้น ต้นทางบอกว่า \"น่าจะแยกกล่อง กำลังเช็กอยู่\" ควรกด \"ปิดรับ (ยอมรับส่วนขาด)\" ตอนนี้เลยหรือไม่", "One unit is short. The source says “probably a separate box, checking now”. Should you press “Close with shortage” now?", "少到 1 件，调出方说「可能分箱了，正在查」。现在要点「接受缺量结单」吗？"],
      choices: [
        ["กดเลย เพราะปิดแล้วระบบตัดยอดให้ทันที", "Yes — closing writes it off at once", "要，结单会立即核销"],
        ["กดเลย แล้วลบเคสทิ้ง", "Yes, then delete the case", "要，然后删除案件"],
        ["ยังไม่ควร — รับไม่ครบไม่เท่ากับของหาย ติดตามกับต้นทางก่อน", "Not yet — short isn't lost; follow up with the source first", "暂时不要 — 未收齐≠丢失，先与调出方跟进"],
        ["ปฏิเสธทั้งใบ", "Reject the whole transfer", "拒收整张单"],
      ],
      answer: 2,
      explain: ["\"รับไม่ครบ\" ≠ \"ของหาย\" อาจส่งแยกกล่อง ปิดรับใช้เมื่อแน่ใจว่าไม่มีของตามมา และแม้ปิดแล้วก็ยังไม่ตัดยอดจนหัวหน้าอนุมัติปิดเคส", "Short ≠ lost — it may be in another box. Close only when nothing more is coming; even then nothing is written off until a supervisor approves the case.", "未收齐≠丢失，可能分箱。确定不会再有货时才结单；即便结单，主管批准结案前也不会核销。"],
    },
    {
      q: ["พนักงานรับของ (ไม่ใช่หัวหน้า) อยากปิดเคสของชำรุดที่ตรวจแล้วว่ายังขายได้ ต้องทำอย่างไร", "A receiving clerk (not a supervisor) wants to close a damaged case that turned out sellable. What must they do?", "收货员（非主管）想关闭一个检查后仍可售的损坏案件，应怎么做？"],
      choices: [
        ["กด \"ส่งอนุมัติปิด\" ให้หัวหน้าเลือก \"ปล่อยขายหลังตรวจ\"", "Press “Request close” so a supervisor chooses “Release to sale”", "点「送审结案」由主管选择「放行」"],
        ["ขายไปได้เลย ไม่ต้องทำอะไร", "Just sell it", "直接卖"],
        ["ใช้ PIN หัวหน้ากดเอง", "Use the supervisor's PIN", "用主管 PIN 自己操作"],
        ["ลบเคสออก", "Delete the case", "删除案件"],
      ],
      answer: 0,
      explain: ["ของพักตรวจไม่ถูกปล่อยขายอัตโนมัติ ผู้รับขออนุมัติปิด แล้วหัวหน้าเป็นคนเลือกปล่อยขายหรือตัดจำหน่าย", "Quarantined goods never auto-release; the receiver requests closure and the supervisor picks release or write-off.", "暂扣货物不会自动放行；收货人送审，由主管选择放行或报废。"],
    },
    {
      q: ["ใบส่งคืนได้รับอนุมัติแล้ว แต่ปุ่ม \"ยืนยันส่งคืน\" กดไม่ได้ (สินค้ามี SN) สาเหตุน่าจะเป็นอะไร", "A return doc is approved but “Confirm return” is disabled (serial item). Likely cause?", "退回单已获批，但「确认退回」无法点击（有 SN 商品）。可能原因？"],
      choices: [
        ["ยังไม่ได้กรอกเลขติดตาม", "No tracking number entered", "未填快递单号"],
        ["ยังไม่ได้เลือกขนส่ง", "No carrier chosen", "未选承运商"],
        ["ต้องรอต้นทางอนุมัติอีกรอบ", "The source must approve again", "需调出方再审批一次"],
        ["ยังสแกน SN ของที่จะส่งคืนไม่ครบ", "The returned SNs haven't all been scanned", "退回 SN 未扫满"],
      ],
      answer: 3,
      explain: ["สินค้ามี SN ต้องสแกน SN ของเครื่องที่ใส่กล่องจริงให้ครบก่อน ปุ่มยืนยันส่งคืนจึงจะปลดล็อก (ขนส่ง/เลขติดตามไม่ได้ล็อกปุ่ม)", "For serial items every boxed unit's SN must be scanned before “Confirm return” unlocks (carrier/tracking don't lock it).", "有 SN 的商品需先扫满实际装箱设备的 SN，「确认退回」才会解锁（承运/单号不影响）。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนใบส่งคืนต้นทางตั้งแต่เปิดจนปิดงาน", "Order a return-to-source doc from opening to closing", "将退回调出方单据从开单到结案排序"],
      items: [
        ["ในกล่องผลต่าง กด \"ส่งคืนต้นทาง\" (เปิดใบส่งคืน = ร่าง)", "In the discrepancy box press “Return to source” (draft return opens)", "在差异框点「退回调出方」（生成草稿退回单）"],
        ["ปลายทางกด \"ส่งคำขอตรวจ\" แล้วหัวหน้ากด \"อนุมัติ\"", "Destination presses “Request approval”; supervisor presses “Approve”", "调入方点「送审」，主管点「批准」"],
        ["สแกน SN ที่ส่งคืน เลือกขนส่ง+เลขติดตาม แล้ว \"ยืนยันส่งคืน\"", "Scan returned SNs, set carrier + tracking, then “Confirm return”", "扫描退回 SN，选承运+单号后「确认退回」"],
        ["ต้นทางสแกนรับคืน ของเข้าพักตรวจ", "Source scans the units back; they go to quarantine", "调出方扫码收回，货物进入暂扣"],
        ["หัวหน้าตรวจสภาพ เลือก ปล่อยขาย/ส่งซ่อม/ตัดจำหน่าย (ปิดงาน)", "Supervisor inspects: release / repair / dispose (closed)", "主管检查：放行/维修/报废（结案）"],
      ],
      explain: ["ร่าง → รออนุมัติ → อนุมัติ → ส่งคืน → รับคืน → ปิดงาน ของที่รับคืนเข้าพักตรวจก่อนเสมอ ไม่ขายอัตโนมัติ", "Draft → pending → approved → ship → receive → closed; returned goods always land in quarantine first, never auto-sold.", "草稿 → 待批 → 已批 → 退回 → 收回 → 结案；收回的货总是先进入暂扣，不会自动销售。"],
    },
  ],
  "tf-sn-mismatch": [
    {
      q: ["รับโอนแล้ว SN ไม่ตรงใบโอน: ใบส่ง A, B, C แต่กล่องมี A, B, X ระบบจะทำอย่างไรเมื่อกดยืนยันรับเข้า", "Serials don't match: the transfer shipped A, B, C but the box has A, B, X. What happens when you confirm receive?", "SN 与调拨单不符：单上发 A、B、C，箱内是 A、B、X。确认入库时系统会怎样？"],
      choices: [
        ["เอา X แทน C ให้อัตโนมัติ ใบจบ", "Swaps X in for C automatically; done", "自动用 X 顶替 C，单据完成"],
        ["A, B เข้าพร้อมขาย · X พักตรวจและเปิดเคส · C ค้างติดตาม ใบเป็น \"รับไม่ครบ\"", "A, B become sellable · X quarantined with a case · C tracked; transfer is “Partial”", "A、B 可售 · X 暂扣并开案 · C 跟踪；单据为「部分接收」"],
        ["ปฏิเสธการรับทั้งใบ", "Rejects the whole receipt", "拒收整单"],
        ["รับทั้ง 3 เครื่องเข้าพร้อมขาย", "Receives all 3 as sellable", "3 台全部可售入库"],
      ],
      answer: 1,
      explain: ["ระบบไม่ \"แทนค่า\" SN ที่ขาดด้วย SN ที่เกิน — บันทึกเป็นสองเรื่องแยกกัน เพราะ X อาจเป็นเครื่องของสาขาอื่น", "The system never substitutes an extra SN for a missing one — they're logged as two separate cases, since X may belong elsewhere.", "系统不会用多出的 SN 顶替缺少的 SN — 记录为两个独立案件，因为 X 可能属于别处。"],
    },
    {
      q: ["พนักงานเห็นเครื่อง X ไม่อยู่ในใบ เลยไม่สแกนและวางขายเลย ผิดตรงไหน", "A clerk saw unit X wasn't on the transfer, didn't scan it and put it on sale. What went wrong?", "员工看到 X 不在单上，没扫描就直接上架销售。错在哪里？"],
      choices: [
        ["ไม่ผิด เพราะของอยู่ในมือแล้ว", "Nothing — the unit is in hand", "没错，货已在手"],
        ["ผิดแค่ที่ไม่ได้ถ่ายรูป", "Only that no photo was taken", "只是没拍照"],
        ["ต้องสแกนทุกเครื่องที่ได้มา ให้ระบบพัก X ไว้และตรวจที่มา ไม่ใช่ขายเครื่องที่ระบบไม่รู้ว่าอยู่ที่เรา", "Every unit received must be scanned so X is quarantined and its origin checked — never sell a unit the system doesn't know is here", "收到的每台都要扫描，让系统暂扣 X 并核查来源 — 不能卖系统不知道在此的设备"],
        ["ผิดที่ไม่ได้ยกเลิกใบ", "That the transfer wasn't cancelled", "没取消单据"],
      ],
      answer: 2,
      explain: ["สแกนทุกเครื่องในกล่อง เครื่องนอกใบโอนจะถูกรับเข้าแบบพักตรวจ ขายไม่ได้ และระบบตรวจว่า SN นี้ควรอยู่สาขาไหน/ขายไปแล้วหรือยัง", "Scan every unit in the box; not-in-order units are received into quarantine (unsellable) and the system checks where the SN belongs or whether it was sold.", "扫描箱内每台设备；不在单的设备以暂扣方式入库（不可售），系统会核查该 SN 归属哪家门店或是否已售。"],
    },
    {
      q: ["เคส \"นอกใบโอน\" ของเครื่อง X แสดงที่มา \"อยู่ในสต๊อก (สาขา B)\" และสาขา B ยืนยันว่าแพ็คผิด ควรเลือกอะไร", "The “Not in order” case for X shows origin “in stock (Branch B)”, and Branch B confirms they packed the wrong unit. What do you choose?", "X 的「不在单」案例显示来源「在库（B 店）」，B 店确认装错。应选什么？"],
      choices: [
        ["ส่งคืนต้นทาง", "Return to source", "退回调出方"],
        ["ยืนยันสูญหาย", "Confirm lost", "确认丢失"],
        ["ส่งทดแทน", "Send replacement", "补发"],
        ["ปิดรับ (ยอมรับส่วนขาด)", "Close with shortage", "接受缺量结单"],
      ],
      answer: 0,
      explain: ["เครื่องที่แพ็คผิดควรกลับเจ้าของ: \"ส่งคืนต้นทาง\" เปิดใบส่งคืนให้ ส่วน \"ยอมรับที่ปลายทาง\" ใช้เมื่อตกลงให้เก็บไว้ขายที่นี่", "A mis-packed unit should go home: “Return to source” opens a return doc. “Accept here” is only when it's agreed you keep and sell it.", "装错的设备应归还：「退回调出方」会生成退回单；「此处接收」仅用于同意留在此处销售时。"],
    },
    {
      q: ["หลังส่ง X คืนแล้ว ยังเหลือเคส C (ขาด) สาขาต้นทางหาไม่เจอแต่ลูกค้ารอเครื่องอยู่ ควรทำอะไรก่อน", "After returning X, case C (missing) remains. The source can't find it but a customer is waiting. What first?", "退回 X 后仍有 C（缺少）案件。调出方找不到但顾客在等，先做什么？"],
      choices: [
        ["กด \"ยอมรับที่ปลายทาง\" ที่เคส C", "Press “Accept here” on case C", "在 C 案件点「此处接收」"],
        ["ลบเคส C ทิ้ง", "Delete case C", "删除 C 案件"],
        ["รอเฉย ๆ จนสิ้นเดือน", "Just wait until month end", "等到月底"],
        ["กด \"ส่งทดแทน\" ให้ระบบสร้างใบโอนใหม่ 1 ชิ้นอ้างอิงเคส แล้วค่อยให้หัวหน้าตัดสินเคส C ทีหลัง", "Press “Send replacement” to create a linked 1-unit transfer; let a supervisor decide case C later", "点「补发」新建关联此案的 1 件调拨单，C 案件稍后由主管处理"],
      ],
      answer: 3,
      explain: ["\"ส่งทดแทน\" สร้างใบใหม่ต้นทาง → ปลายทาง 1 ชิ้น (รอต้นทางอนุมัติ) ได้ของให้ลูกค้าก่อน ส่วนเคส C ยังต้องให้หัวหน้าเลือก พบที่ต้นทาง/ยืนยันสูญหาย", "“Send replacement” creates a new 1-unit source → destination transfer (awaiting approval) to serve the customer; case C still needs a supervisor's found/lost decision.", "「补发」会新建 1 件调出 → 调入单（待审批）先满足顾客；C 案件仍需主管选择找到/丢失。"],
    },
    {
      q: ["ในป๊อปอัปสแกนรับเข้า ขึ้น \"คาด 3 · พบจริง 3 · ตรง 2 · ขาด 1 · นอกใบโอน 1\" ข้อใดถูก", "The receive pop-up shows “Expected 3 · Scanned 3 · Matched 2 · Missing 1 · Not in order 1”. Which is true?", "入库弹窗显示「应收 3 · 实收 3 · 匹配 2 · 缺 1 · 不在单 1」。哪项正确？"],
      choices: [
        ["ครบถูกต้องแล้ว เพราะยิงได้ 3 เท่ากับที่คาด", "All correct — 3 scanned equals 3 expected", "已全部正确，扫了 3 台等于应收 3"],
        ["จำนวนเท่ากันแต่ตัวเครื่องไม่ตรง 1 เครื่อง — ยังไม่ \"ครบถูกต้อง ✓\"", "Counts match but one unit is a different SN — it is not “All correct ✓”", "数量相同但有 1 台 SN 不符 — 不是「全部正确 ✓」"],
        ["ต้องยิงเพิ่มอีก 3 เครื่อง", "You must scan 3 more", "需再扫 3 台"],
        ["ระบบคำนวณผิด", "The system miscalculated", "系统算错了"],
      ],
      answer: 1,
      explain: ["ระบบเทียบรายตัว SN ไม่ใช่แค่จำนวน 3 = 3 แต่เครื่องหนึ่งเป็นคนละ SN จึงมีทั้ง \"ขาด\" และ \"นอกใบโอน\" อย่างละ 1", "It compares SN by SN, not just counts: 3 = 3 but one unit is a different SN, so there's one “missing” and one “not in order”.", "系统逐个 SN 比对而非仅比数量：3 = 3，但有一台 SN 不同，所以「缺」和「不在单」各 1。"],
    },
    {
      q: ["หัวหน้ากด \"ยอมรับที่ปลายทาง\" ให้เครื่อง X แล้ว เคส C (ขาด) จะเป็นอย่างไร", "A supervisor pressed “Accept here” for unit X. What happens to case C (missing)?", "主管对 X 点了「此处接收」，C（缺少）案件会怎样？"],
      choices: [
        ["ยังเปิดอยู่ ต้องตัดสินแยก (พบที่ต้นทาง / ยืนยันสูญหาย / ส่งทดแทน)", "Still open — decided separately (found at source / confirm lost / replacement)", "仍未结 — 需单独处理（源门店找到 / 确认丢失 / 补发）"],
        ["ปิดให้อัตโนมัติ", "Closed automatically", "自动关闭"],
        ["C กลับเข้าสต๊อกต้นทางเอง", "C goes back into source stock by itself", "C 自动回到调出库存"],
        ["ใบโอนถูกยกเลิก", "The transfer is cancelled", "调拨单被取消"],
      ],
      answer: 0,
      explain: ["การยอมรับ SN นอกใบโอนไม่ทำให้เคส SN ที่ขาดปิดหรือกลับเข้าสต๊อกต้นทางเอง สองเคสต้องตัดสินแยกกันเสมอ", "Accepting a not-in-order SN neither closes the missing-SN case nor returns it to source stock — the two are always decided separately.", "接收不在单的 SN 不会关闭缺少 SN 的案件，也不会让其回到调出库存 — 两者始终分开处理。"],
    },
    {
      type: "order",
      q: ["รับโอนแล้ว SN ไม่ตรงใบโอน — เรียงสิ่งที่ควรทำ", "Serials don't match the transfer — put the actions in order", "收货 SN 与调拨单不符 — 将处理步骤排序"],
      items: [
        ["สแกนทุกเครื่องที่อยู่ในกล่องจริง รวมเครื่องที่ไม่อยู่ในใบ", "Scan every unit actually in the box, including unlisted ones", "扫描箱内所有实物，包括不在单上的"],
        ["อ่านผล ตรง/ขาด/นอกใบโอน แล้วบันทึก", "Read matched/missing/not in order, then save", "查看匹配/缺/不在单后保存"],
        ["กด \"ยืนยันรับเข้า\" (เครื่องตรงเข้าขาย เครื่องนอกใบโอนพักตรวจ)", "“Confirm receive” (matches sellable, extras quarantined)", "「确认入库」（匹配可售，多出暂扣）"],
        ["ดู \"ที่มา\" ของเครื่องนอกใบโอนแล้วเลือก ส่งคืนต้นทาง/ยอมรับ", "Check the extra unit's origin, then return to source / accept", "查看多出设备「来源」后选择退回/接收"],
        ["ตาม SN ที่ขาด: ส่งทดแทน หรือให้หัวหน้าเลือก พบที่ต้นทาง/ยืนยันสูญหาย", "Chase the missing SN: replacement, or a supervisor's found/lost decision", "追踪缺少 SN：补发，或由主管选择找到/丢失"],
      ],
      explain: ["สแกนให้ครบก่อน → รับส่วนที่ตรง → ตัดสินเครื่องแปลกปลอมตามที่มา → ตามเครื่องที่ขาดแยกเป็นอีกเคส", "Scan everything → receive the matches → decide on strangers by origin → chase the missing as a separate case.", "先扫全 → 接收匹配的 → 按来源处理陌生设备 → 缺少的作为独立案件追踪。"],
    },
  ],
  "tf-cancel-reverse": [
    {
      q: ["ใบโอนอนุมัติแล้ว แต่ยังไม่ได้สแกนออก ลูกค้าที่สาขาต้นทางมาซื้อเครื่องนั้นพอดี ต้นทางควรทำอย่างไรกับใบโอน", "A transfer is approved but not scanned out, and a customer at the source wants that very unit. What should the source do with the transfer?", "调拨单已批准但未出库，恰好有顾客在调出门店要买这台。调出方应如何处理调拨单？"],
      choices: [
        ["ส่งไปก่อนแล้วค่อยโอนกลับ", "Ship it, then reverse it", "先发出再退回"],
        ["ลบใบโอนในฐานข้อมูล", "Delete it in the database", "在数据库删除单据"],
        ["ปล่อยใบไว้ แล้วขายเครื่องที่ถูกจองไป", "Leave it and sell the reserved unit", "放着不管，直接卖已预留的那台"],
        ["คุยกับปลายทางแล้วกด \"ยกเลิกใบ\" (ใส่เหตุผล) ยอดจองคืนให้ขายได้", "Agree with the destination, then press “Cancel” (with a reason) — the reservation is released so it can be sold", "与调入方沟通后点「取消单」（填原因），预留释放即可销售"],
      ],
      answer: 3,
      explain: ["ก่อนสแกนออก (อนุมัติแล้ว) ต้นทางยกเลิกใบได้ ระบบคืนยอดจองทันที หลังสแกนออกแล้วปุ่มยกเลิกจะหายไป", "Before scan-out (approved) the source can cancel and the reservation is released at once; after scan-out the Cancel button is gone.", "出库前（已批准）调出方可取消，预留立即释放；出库后取消按钮会消失。"],
    },
    {
      q: ["ของส่งถึงปลายทางและรับเข้าครบแล้ว แต่ผู้จัดการบอกว่าส่งผิดสาขา ต้องย้ายกลับทั้งหมด ควรใช้ปุ่มไหน", "Goods arrived and were fully received, but the manager says it went to the wrong branch and everything must go back. Which button?", "货已到并全部入库，但经理说调错了门店，需全部送回。用哪个按钮？"],
      choices: [
        ["\"โอนกลับ\" ที่ฝั่งปลายทาง — สร้างใบใหม่ปลายทาง → ต้นทาง พร้อม SN ที่รับไว้", "“Reverse” on the destination side — creates a new destination → source transfer with the received SNs", "调入方的「退回」— 新建 调入 → 调出 单并带上已收 SN"],
        ["\"ปฏิเสธ\"", "“Reject”", "「拒绝」"],
        ["\"ยกเลิกใบ\"", "“Cancel”", "「取消单」"],
        ["\"ปิดรับ (ยอมรับส่วนขาด)\"", "“Close with shortage”", "「接受缺量结单」"],
      ],
      answer: 0,
      explain: ["หลังรับเข้า (รับครบหรือรับไม่ครบ) ยกเลิก/ปฏิเสธไม่ได้แล้ว ต้อง \"โอนกลับ\" ซึ่งเป็นใบใหม่ที่ต้องผ่านอนุมัติ สแกนออก ส่ง รับ ตามปกติ", "After receiving (full or partial) you can't cancel/reject; use “Reverse”, a new transfer that goes through approve, scan-out, ship and receive as usual.", "收货后（全部或部分）不能取消/拒绝，需用「退回」— 新单照常经过审批、出库、发货、收货。"],
    },
    {
      q: ["ของอยู่ระหว่างทาง (สแกนออกและส่งมอบแล้ว) ปลายทางบอกว่าไม่ต้องการแล้ว ทำอย่างไรถูก", "Goods are in transit (scanned out and handed over) and the destination no longer wants them. What's correct?", "货在途（已出库并交付），调入方说不要了。正确做法？"],
      choices: [
        ["ต้นทางกดยกเลิกใบ", "The source cancels", "调出方点取消"],
        ["ปลายทางรับเข้าตามจริงก่อน แล้วค่อย \"โอนกลับ\"", "The destination receives what arrives, then “Reverses” it", "调入方先按实收入库，再「退回」"],
        ["ไม่ต้องรับ ปล่อยใบค้างไว้", "Don't receive; leave it hanging", "不收货，让单据挂着"],
        ["ลบ SN ทั้งหมดออก", "Delete all the SNs", "删除所有 SN"],
      ],
      answer: 1,
      explain: ["ยกเลิกได้เฉพาะก่อนสแกนออก เมื่อของออกไปแล้วต้องรับเข้าให้ตรงของจริงก่อน แล้วโอนกลับ ปล่อยค้างจะเข้ากลุ่มเกินเวลาและสต๊อกค้างเป็น \"กำลังส่งออก\"", "Cancel only works before scan-out. Once goods have left, receive them to match reality, then reverse. Leaving it hanging makes it overdue and keeps stock stuck as “outbound”.", "只有出库前能取消。货已发出就要先按实收入库再退回；挂着不管会逾期，库存也会一直卡在「出库在途」。"],
    },
    {
      q: ["รับเข้า 10 เครื่องแล้ว พบชำรุด 1 เครื่อง ต้องส่งกลับต้นทางเฉพาะเครื่องนั้น ควรใช้วิธีใด", "10 units received, 1 is damaged and only that one must go back to the source. Which way?", "已收 10 台，其中 1 台损坏，只需把这台送回调出方。用哪种方式？"],
      choices: [
        ["โอนกลับทั้งใบ แล้วให้ต้นทางส่ง 9 เครื่องมาใหม่", "Reverse the whole transfer and have the source resend 9", "整单退回，再让调出方重发 9 台"],
        ["ยกเลิกใบ", "Cancel the transfer", "取消调拨单"],
        ["แจ้งปัญหา \"ชำรุด\" เลือก SN นั้น แล้วกด \"ส่งคืนต้นทาง\" (ใบส่งคืน)", "Report “Damaged” with that SN, then “Return to source” (return doc)", "报告「损坏」并选该 SN，再点「退回调出方」（退回单）"],
        ["ปรับสต๊อกลบออก 1 เครื่อง", "Adjust stock down by 1", "库存调减 1 台"],
      ],
      answer: 2,
      explain: ["ปัญหาบางเครื่องใช้ใบส่งคืนจากเคสผลต่างจะตรงจุดกว่า ส่วน \"โอนกลับ\" ใช้เมื่อต้องย้ายของที่รับไว้กลับทั้งใบ", "For a few bad units, a return doc from the discrepancy case is precise; “Reverse” is for sending the whole received transfer back.", "少数问题设备用差异案件生成退回单更精准；「退回」用于整单送回已收货物。"],
    },
    {
      q: ["ทำไมพนักงานต้นทางมองไม่เห็นปุ่ม \"ยกเลิกใบ\" ในใบที่สถานะ \"แพ็ค/สแกนออกแล้ว\"", "Why can't the source clerk see “Cancel” on a transfer that is “Packed”?", "为什么调出方员工在「已打包」的单上看不到「取消单」？"],
      choices: [
        ["ไม่มีสิทธิ์ดูหน้าโอน", "They can't view transfers", "无权查看调拨页"],
        ["ต้องเปลี่ยนภาษา", "They must switch language", "需切换语言"],
        ["ต้องรีเฟรชหน้า", "They must refresh", "需刷新页面"],
        ["ยกเลิกได้เฉพาะสถานะ \"อนุมัติแล้ว\" ก่อนสแกนออก — สแกนออกแล้วระบบปิดปุ่มยกเลิก", "Cancel is only offered while “Approved” before scan-out — once scanned out it's removed", "只有出库前「已批准」状态才能取消 — 出库后系统移除取消按钮"],
      ],
      answer: 3,
      explain: ["ปุ่มยกเลิกขึ้นเฉพาะฝั่งต้นทางตอนใบอนุมัติแล้วแต่ยังไม่สแกนออก กันการยกเลิกใบที่ SN ถูกผูกกับการส่งแล้ว", "Cancel only appears for the source while approved and not yet scanned out, so a transfer with SNs committed to shipping can't be cancelled.", "取消按钮仅在已批准且未出库时对调出方显示，防止已绑定发货 SN 的单被取消。"],
    },
    {
      type: "order",
      q: ["เรียงวิธีย้อนกลับตามขั้นของใบโอน จากเร็วที่สุดไปช้าที่สุด", "Order the undo options by transfer stage, earliest to latest", "按调拨阶段由早到晚排列撤回方式"],
      items: [
        ["รออนุมัติ → ผู้อนุมัติกด \"ปฏิเสธ\"", "Pending approval → approver presses “Reject”", "待审批 → 审批人点「拒绝」"],
        ["อนุมัติแล้ว ยังไม่สแกนออก → ต้นทางกด \"ยกเลิกใบ\"", "Approved, not scanned out → source presses “Cancel”", "已批准未出库 → 调出方点「取消单」"],
        ["สแกนออก/ระหว่างทาง → รอปลายทางรับเข้าตามจริง", "Scanned out / in transit → wait for the destination to receive", "已出库/在途 → 等调入方按实收入库"],
        ["รับเข้าแล้ว → ปลายทางกด \"โอนกลับ\" (ใบใหม่)", "Received → destination presses “Reverse” (new transfer)", "已入库 → 调入方点「退回」（新单）"],
      ],
      explain: ["ก่อนของออกใช้ปฏิเสธ/ยกเลิก (คืนยอดจอง) เมื่อของออกไปแล้วต้องรับเข้าก่อนแล้วโอนกลับเป็นใบใหม่", "Before goods leave: reject/cancel (releases the reservation). After they leave: receive first, then reverse as a new transfer.", "货物离开前：拒绝/取消（释放预留）。离开后：先收货，再以新单退回。"],
    },
  ],
  "tf-full-flow": [
    {
      type: "order",
      q: ["เรียงขั้นตอนของใบโอนปกติ (ของมาครบ) จากต้นจนจบ", "Order a normal transfer (everything arrives) from start to finish", "按顺序排列一张正常调拨单（全部到齐）的流程"],
      items: [
        ["สร้างคำขอ — ระบบจองของที่ต้นทาง", "Create the request — stock is reserved at the source", "创建申请 — 调出方预留库存"],
        ["ผู้อนุมัติของต้นทางกด “อนุมัติ”", "The source approver presses “Approve”", "调出方审批人点「批准」"],
        ["ต้นทางสแกน SN ครบแล้วกด “ยืนยันสแกนออก”", "The source scans all SNs and presses “Confirm scan-out”", "调出方扫满 SN 后点「确认出库」"],
        ["เรียกรถ → รถมารับ → “ยืนยันส่งมอบสินค้า”", "Call carrier → arrived → “Confirm handover”", "叫车 → 车到 →「确认交付」"],
        ["ปลายทางสแกน SN รับแล้วกด “ยืนยันรับเข้า”", "The destination scans SNs in and presses “Confirm receive”", "调入方扫描入库后点「确认入库」"],
      ],
      explain: ["5 ขั้นหลัก: สร้าง → อนุมัติ → สแกนออก → จัดส่ง → รับเข้า ข้ามหรือสลับไม่ได้ เพราะแต่ละปุ่มต้องการสถานะของขั้นก่อนหน้า", "The 5 main stages — create → approve → scan out → dispatch → receive — can't be skipped or swapped; each button needs the previous stage's status.", "5 个主要阶段：创建 → 审批 → 出库 → 发货 → 收货，不能跳过或调换，每个按钮都依赖上一阶段的状态。"],
    },
    {
      q: ["สาขา A มีหูฟัง 5 เครื่อง สาขา B ส่งคำขอ 3 เครื่อง และยังไม่มีใครอนุมัติ หน้าสต๊อกของสาขา A จะเห็นอะไร", "Branch A has 5 earbuds. Branch B requests 3 and nobody has approved yet. What does A's stock show?", "门店 A 有 5 台耳机，门店 B 申请了 3 台，尚未有人审批。门店 A 的库存显示什么？"],
      choices: [
        ["บนชั้น 5 · พร้อมขาย 5 — ยังไม่มีผลจนกว่าจะอนุมัติ", "On hand 5 · available 5 — nothing changes until approval", "在库 5 · 可售 5 — 审批前无变化"],
        ["บนชั้น 2 · พร้อมขาย 2", "On hand 2 · available 2", "在库 2 · 可售 2"],
        ["บนชั้น 5 · พร้อมขาย 2 · จองส่ง 3", "On hand 5 · available 2 · reserved 3", "在库 5 · 可售 2 · 预留 3"],
        ["บนชั้น 5 · พร้อมขาย 5 · กำลังส่งออก 3", "On hand 5 · available 5 · outbound 3", "在库 5 · 可售 5 · 出库在途 3"],
      ],
      answer: 2,
      explain: ["ระบบจองตั้งแต่ส่งคำขอ ไม่ใช่ตอนอนุมัติ: พร้อมขายลด แต่ของยังอยู่บนชั้น · ถ้าถูกปฏิเสธ ยอดจองคืนทันที", "Stock is reserved when the request is sent, not on approval: available drops but goods stay on the shelf · a rejection releases it at once.", "发送申请时即预留，而非审批时：可售减少但货仍在架上 · 被拒则立即释放。"],
    },
    {
      q: ["พนักงานต้นทางกด “ยืนยันส่งมอบสินค้า” ตั้งแต่ตอนเรียกรถ แต่รถมาจริงอีก 3 ชั่วโมง ระหว่างนั้นเกิดอะไรกับสต๊อกในระบบ", "A source clerk pressed “Confirm handover” when calling the carrier, but the truck came 3 hours later. What happened to system stock meanwhile?", "调出方员工在叫车时就点了「确认交付」，车 3 小时后才到。期间系统库存发生了什么？"],
      choices: [
        ["ไม่มีอะไรเปลี่ยน ตัดตอนรถมารับ", "Nothing — it moves when the truck arrives", "没有变化 — 车到时才扣"],
        ["ของหายจากชั้นในระบบ (ย้ายเป็นกำลังส่งออก) ทั้งที่ยังวางอยู่ในร้าน — สต๊อกในระบบไม่ตรงของจริง 3 ชั่วโมง", "Goods left the shelf in the system (moved to outbound) while still in the shop — system stock was wrong for 3 hours", "系统中货已离架（转为出库在途）而实物仍在店内 — 3 小时内库存与实物不符"],
        ["ปลายทางได้รับของเข้าสต๊อกทันที", "The destination received the stock immediately", "调入方立即入库"],
        ["ยอดจองถูกคืนให้ต้นทาง", "The reservation was released", "预留被释放"],
      ],
      answer: 1,
      explain: ["“ยืนยันส่งมอบ” คือจุดที่ของออกจากชั้นต้นทางจริง เรียกรถ/รถมารับยังไม่ตัดยอด ควรกดเมื่อของขึ้นรถแล้วเท่านั้น", "“Confirm handover” is when goods leave the source's shelf; calling/arrival don't move stock — press it only once goods are on the truck.", "「确认交付」才是货离开调出方货架的时点；叫车/车到不扣库存 — 货上车后再点。"],
    },
    {
      q: ["ใบส่ง SN 111, 222, 333 แต่กล่องที่ปลายทางได้มี 111, 222, 999 ระบบจะทำอย่างไรเมื่อสแกนครบแล้วกด “ยืนยันรับเข้า”", "The transfer shipped SN 111, 222, 333 but the box holds 111, 222, 999. What happens after scanning all and pressing “Confirm receive”?", "调拨单发出 SN 111、222、333，箱内却是 111、222、999。扫完点「确认入库」后会怎样？"],
      choices: [
        ["ใช้ 999 แทน 333 ให้อัตโนมัติ ใบเสร็จสิ้น", "999 replaces 333 automatically; the transfer completes", "自动用 999 顶替 333，单据完成"],
        ["ไม่ให้รับจนกว่าจะตรงทั้งหมด", "Receiving is blocked until everything matches", "全部一致前不能收货"],
        ["รับ 111, 222 เข้าพร้อมขาย · 999 เข้าพักตรวจ + เปิดเคส · 333 ค้างติดตาม · ใบเป็น “รับไม่ครบ”", "111, 222 become sellable · 999 goes to quarantine + a case · 333 is tracked as missing · the transfer is “Partial”", "111、222 入可售 · 999 进暂扣并开案 · 333 作为缺少跟踪 · 单据为「部分接收」"],
        ["ทั้ง 3 เครื่องเข้าพักตรวจ", "All 3 go to quarantine", "3 台全部暂扣"],
      ],
      answer: 2,
      explain: ["ระบบเทียบทีละ SN และไม่ “แทนค่า” — เครื่องแปลกปลอมอาจเป็นของสาขาอื่น จึงพักไว้ตรวจที่มา ส่วนเครื่องที่ขาดเปิดตามแยกกัน", "Matching is per SN with no “substitution” — a stranger may belong to another branch, so it's quarantined while its origin is checked; the missing unit is chased separately.", "逐个 SN 比对，绝不「顶替」— 陌生设备可能属于其他门店，故暂扣查来源；缺少的另行跟踪。"],
    },
    {
      q: ["รับไม่ครบ 1 เครื่อง ต้นทางยืนยันว่าส่งไปกล่องเดียวและไม่มีของตามมาแล้ว ปลายทางควรทำอย่างไรต่อ", "One unit is short. The source confirms it was a single box and nothing else is coming. What should the destination do?", "少收 1 台，调出方确认只发了一箱且不会再有货。调入方应怎么做？"],
      choices: [
        ["กด “ปิดรับ (ยอมรับส่วนขาด)” แล้วตามเคส “ขาด” ต่อจนหัวหน้าตัดสิน", "Press “Close with shortage”, then follow the “Missing” case until a supervisor decides", "点「结单·接受缺量」，再跟进「缺」案直到主管裁定"],
        ["ปรับสต๊อกลบเอง 1 เครื่อง", "Adjust stock down by 1 yourself", "自行库存调减 1 台"],
        ["ปล่อยใบไว้ “รับไม่ครบ” ไปเรื่อย ๆ", "Leave it “Partial” indefinitely", "一直保持「部分接收」"],
        ["กด “โอนกลับ” ทั้งใบ", "Press “Reverse” for the whole transfer", "整单点「退回」"],
      ],
      answer: 0,
      explain: ["ปิดรับทำให้ใบจบและเปิดเคสขาดราย SN แต่ยังไม่ตัดยอด — ยอดค้างเป็นกำลังส่งออก+จองที่ต้นทางจนหัวหน้าเลือก พบที่ต้นทาง/ส่งทดแทน/ยืนยันสูญหาย", "Closing ends the transfer and opens per-SN missing cases without writing anything off — the shortfall stays outbound+reserved at the source until a supervisor picks found / replacement / lost.", "结单会结束单据并按 SN 开缺货案，但不核销 — 缺量在调出方保持出库在途+预留，直到主管选择找到/补发/确认丢失。"],
    },
    {
      q: ["เครื่องที่ส่งคืนไปถึงต้นทาง และต้นทางสแกนรับคืนแล้ว เครื่องนี้ขายได้ทันทีหรือไม่", "A returned unit reached the source and was scanned back in. Can it be sold right away?", "退回的设备已到调出方并扫描收回，能立即销售吗？"],
      choices: [
        ["ได้ทันที เพราะรับคืนแล้ว", "Yes, it's been received", "可以，已收回"],
        ["ได้ ถ้าเป็นสินค้าไม่มี SN", "Yes, if it's non-serial", "无 SN 商品可以"],
        ["ไม่ได้ ต้องรอปลายทางยืนยันอีกครั้ง", "No, the destination must confirm again", "不行，需调入方再次确认"],
        ["ไม่ได้ อยู่ “พักตรวจ” จนหัวหน้าตรวจสภาพแล้วกด “ปล่อยขาย”", "No — it's quarantined until a supervisor inspects and presses “Release”", "不行 — 处于「暂扣」，直到主管检查后点「放行」"],
      ],
      answer: 3,
      explain: ["ของคืนเข้าพักตรวจเสมอ ไม่ขายอัตโนมัติ หัวหน้าเลือก ปล่อยขาย / ส่งซ่อม / ตัดจำหน่าย แล้วใบส่งคืนจึงปิดงาน", "Returned goods always land in quarantine and are never auto-sellable; a supervisor picks Release / Repair / Dispose, then the return doc closes.", "退回货物一律进入暂扣、不自动可售；主管选择放行/维修/报废后退回单才结案。"],
    },
    {
      q: ["ใบโอนสถานะ “แพ็ค/สแกนออกแล้ว” ปลายทางโทรมาบอกว่าไม่ต้องการแล้ว ทำอย่างไรถูก", "A transfer is “Packed” and the destination calls to say they no longer want it. What's correct?", "调拨单状态为「已打包」，调入方来电说不要了。正确做法？"],
      choices: [
        ["ต้นทางกด “ยกเลิกใบ”", "The source presses “Cancel”", "调出方点「取消单」"],
        ["ผู้อนุมัติกด “ปฏิเสธ”", "The approver presses “Reject”", "审批人点「拒绝」"],
        ["ยกเลิกไม่ได้แล้ว — ส่งตามปกติ ให้ปลายทางรับเข้าแล้ว “โอนกลับ”", "Cancel is no longer possible — ship as normal; the destination receives, then “Reverses”", "已无法取消 — 照常发货，调入方收货后「退回」"],
        ["ลบ SN ออกจากใบ", "Remove the SNs from the transfer", "从单中删除 SN"],
      ],
      answer: 2,
      explain: ["หลังยืนยันสแกนออก SN ถูกล็อกกับการส่งแล้ว ปุ่มยกเลิกจึงหายไป ทางเดียวคือรับเข้าแล้วโอนกลับเป็นใบใหม่", "After scan-out the SNs are locked to the shipment and Cancel disappears; the only route is receive, then reverse as a new transfer.", "确认出库后 SN 已锁定，取消按钮消失；唯一办法是收货后以新单退回。"],
    },
    {
      q: ["ระบบยังไม่มีใบโอนเลย แต่พนักงานใหม่อยากฝึกขั้นขอสินค้า ทำได้แค่ไหนโดยไม่สร้างข้อมูลจริง", "There are no transfers yet but a new hire wants to practise requesting. How far can they go without creating real data?", "系统还没有调拨单，新员工想练习申请。在不产生真实数据的情况下能做到哪一步？"],
      choices: [
        ["ทำไม่ได้เลยจนกว่าจะมีใบโอน", "Nothing until transfers exist", "有调拨单前什么都做不了"],
        ["เปิด “ขอสินค้าเข้า” ค้นสินค้า เลือกสาขา ใส่จำนวนได้ครบ แล้วกด “ยกเลิก” แทน “ส่งคำขอ”", "Open “Request stock”, search, pick a branch, enter a qty — then press “Cancel” instead of “Send request”", "打开「申请调入」，搜索、选门店、填数量 — 然后点「取消」而非「发送申请」"],
        ["ส่งคำขอจริงแล้วค่อยลบในฐานข้อมูล", "Send a real request, then delete it in the database", "发送真实申请后在数据库删除"],
        ["ต้องสร้างใบแล้วให้ต้นทางปฏิเสธทุกครั้ง", "Must create one and have the source reject it each time", "必须建单再让调出方拒绝"],
      ],
      answer: 1,
      explain: ["ฟอร์มขอสินค้าใช้สต๊อกจริงของสาขา จึงฝึกได้แม้ไม่มีใบโอน — ปุ่มที่สร้างข้อมูลจริงคือ “ส่งคำขอ” เท่านั้น ส่วนขั้นหลังจากนั้นดูจากตัวอย่างหน้าจอในคู่มือ", "The request form reads real branch stock, so it works with no transfers — only “Send request” creates data; later stages are shown by the guide's sample screens.", "申请表单读取门店真实库存，因此没有调拨单也能练 — 只有「发送申请」会生成数据；之后的阶段可看指南中的示例界面。"],
    },
  ],
  "tf-roles-status": [
    {
      q: ["สาขาต้นทางตั้งสายอนุมัติไว้ 2 คน (หัวหน้า A และ B) ผู้จัดการสาขาอื่นที่มีสิทธิ์อนุมัติแต่ไม่อยู่ในรายชื่อ จะอนุมัติใบนี้ได้หรือไม่", "The source branch's approval line lists 2 people (Supervisors A and B). A manager from another branch has the approve right but isn't listed. Can they approve?", "调出门店审批链设了 2 人（主管 A、B）。另一门店有审批权但不在名单中的店长能否审批此单？"],
      choices: [
        ["ได้ เพราะมีสิทธิ์อนุมัติ", "Yes, they have the approve right", "可以，有审批权"],
        ["ได้ ถ้าเป็นสาขาปลายทาง", "Yes, if they're the destination", "若是调入方可以"],
        ["ได้ทุกคนในบริษัท", "Anyone in the company can", "公司里任何人都可以"],
        ["ไม่ได้ — เมื่อตั้งสายไว้ อนุมัติได้เฉพาะคนในรายชื่อ (และเจ้าของ/ผู้ดูแลสูงสุด)", "No — once a line is set, only the listed people (plus owners/super-admins) can approve", "不可以 — 设了审批链后，仅名单中的人（及老板/超级管理员）可审批"],
      ],
      answer: 3,
      explain: ["สายอนุมัติของสาขาต้นทางมีผลเหนือสิทธิ์ทั่วไป ถ้าไม่ตั้งสาย จึงใช้สิทธิ์อนุมัติ + ขอบเขตสาขาต้นทาง", "The source branch's approval line overrides the general right; only when no line is set does the approve right + source-branch scope apply.", "调出门店审批链优先于一般权限；只有未设审批链时才按审批权 + 调出门店范围判断。"],
    },
    {
      q: ["หัวหน้า A อยู่ในสายอนุมัติของสาขา A และเปิดใบด้วย “ขอโอน” ส่งของจากสาขา A ไปสาขา B ใบจะเริ่มที่สถานะไหน", "Supervisor A is in Branch A's approval line and creates a “Request transfer” from A to B. Which status does it start in?", "主管 A 在门店 A 的审批链中，用「申请调拨」建了 A → B 的单。单据从哪个状态开始？"],
      choices: [
        ["รออนุมัติ", "Awaiting approval", "待审批"],
        ["อนุมัติแล้ว — อนุมัติอัตโนมัติเพราะคนเปิดเป็นผู้อนุมัติของต้นทาง", "Approved — auto-approved because the creator approves for the source", "已批准 — 建单人是调出方审批人，自动批准"],
        ["ระหว่างทาง", "In transit", "运输中"],
        ["ร่าง", "Draft", "草稿"],
      ],
      answer: 1,
      explain: ["“ขอโอน” โดยผู้อนุมัติของต้นทางจะข้ามขั้นรออนุมัติ — แต่ “ขอสินค้าเข้า” จะรออนุมัติเสมอ", "A “Request transfer” by a source approver skips the approval wait — but “Request stock” always waits for approval.", "调出方审批人用「申请调拨」会跳过待审批 —「申请调入」则始终需等待审批。"],
    },
    {
      q: ["ใบโอนสถานะ “รับไม่ครบ” รอของรอบสอง พนักงานปลายทางหาใบนี้ไม่เจอใน “รอฉันทำ” ควรไปดูที่ไหน", "A “Partial” transfer is waiting for a second round, and the destination clerk can't find it in “My queue”. Where should they look?", "「部分接收」的单在等第二批，调入方员工在「待我处理」里找不到。该去哪里找？"],
      choices: [
        ["กลุ่ม “มีปัญหา”", "The “Issues” filter", "「异常」"],
        ["กลุ่ม “เสร็จแล้ว”", "The “Done” filter", "「完成」"],
        ["ต้องให้ต้นทางส่งใบใหม่", "The source must send a new transfer", "需调出方重新发单"],
        ["ใบหายไปแล้ว", "It's gone", "单据已消失"],
      ],
      answer: 0,
      explain: ["“รอฉันทำ” นับเฉพาะรออนุมัติ/รอสแกนออก-ส่ง/ระหว่างทาง ส่วนรับไม่ครบถูกจัดไว้ใน “มีปัญหา” (หรือ “ทั้งหมด”)", "“My queue” only counts awaiting approval / scan-out-ship / in transit; partial transfers are grouped under “Issues” (or “All”).", "「待我处理」只含待审批/待出库发货/运输中；部分接收归入「异常」（或「全部」）。"],
    },
    {
      q: ["ใบไหน “ยังยกเลิกได้” โดยฝั่งต้นทาง", "Which transfer can still be cancelled by the source?", "以下哪张单调出方仍可取消？"],
      choices: [
        ["แพ็ค/สแกนออกแล้ว", "Packed", "已打包"],
        ["ระหว่างทาง", "In transit", "运输中"],
        ["อนุมัติแล้ว (ยังไม่สแกนออก)", "Approved (not yet scanned out)", "已批准（尚未出库）"],
        ["รับไม่ครบ", "Partial", "部分接收"],
      ],
      answer: 2,
      explain: ["ยกเลิกได้เฉพาะหลังอนุมัติแต่ก่อนสแกนออก (ก่อนหน้านั้นใช้ปฏิเสธ) หลังสแกนออกต้องรับเข้าแล้วโอนกลับ", "Cancel only works after approval and before scan-out (before that, use Reject); after scan-out, receive then reverse.", "只有批准后、出库前可取消（之前用拒绝）；出库后需先收货再退回。"],
    },
    {
      q: ["หัวหน้ารายงานเจ้าของว่า “ใบ TF นี้ของมาครบแล้ว” แต่ป้ายสถานะเป็นสีส้ม “ปิดรับโดยมีส่วนขาด” รายงานนี้ถูกหรือไม่", "A supervisor tells the owner “this TF arrived in full”, but its tag is orange “Closed with shortage”. Is the report right?", "主管向老板汇报「这张 TF 已全部到齐」，但标签是橙色「结单·有缺量」。汇报对吗？"],
      choices: [
        ["ถูก เพราะใบปิดแล้ว", "Yes, the transfer is closed", "对，单已结"],
        ["ผิด — ใบปิดแล้วแต่มีของที่ไม่มาถึง และเคสขาดยังต้องตามจนตัดสิน", "Wrong — it's closed but some goods never arrived, and the missing case still needs a decision", "错 — 单已结但有货未到，缺货案仍需裁定"],
        ["ถูก ถ้าไม่มีป้ายแดง", "Yes, if there's no red tag", "没有红色标签就对"],
        ["ผิด เพราะใบยังไม่ได้อนุมัติ", "Wrong, it isn't approved yet", "错，因为还未审批"],
      ],
      answer: 1,
      explain: ["“เสร็จสิ้น · รับครบ” (เขียว) เท่านั้นที่แปลว่ามาครบ สีส้มคือปิดรับพร้อมส่วนขาด ซึ่งยังมีเคสค้าง", "Only green “Completed · full” means everything arrived; orange means closed with a shortage that still has an open case.", "只有绿色「已完成·齐」表示全部到齐；橙色表示带缺量结单，仍有未结案件。"],
    },
    {
      q: ["เจ้าของถามว่าหูฟัง 3 เครื่องในใบที่ “ระหว่างทาง” ตอนนี้นับอยู่ที่ไหนในสต๊อก ตอบอย่างไรถูก", "The owner asks where 3 earbuds on an “In transit” transfer are counted right now. What's the right answer?", "老板问「运输中」单上的 3 台耳机现在计在库存哪里。正确回答？"],
      choices: [
        ["อยู่ในพร้อมขายของปลายทางแล้ว", "Already in the destination's sellable stock", "已在调入方可售"],
        ["หายจากระบบชั่วคราว", "Temporarily gone from the system", "暂时从系统消失"],
        ["ยังพร้อมขายที่ต้นทาง", "Still sellable at the source", "仍在调出方可售"],
        ["“กำลังส่งออก” ที่ต้นทาง (ยังจองไว้) จนกว่าปลายทางจะยืนยันรับเข้า", "“Outbound” at the source (still reserved) until the destination confirms receipt", "调出方的「出库在途」（仍预留），直到调入方确认入库"],
      ],
      answer: 3,
      explain: ["หลังส่งมอบ ของย้ายจากบนชั้นไปเป็นกำลังส่งออก (On the Way Out) ที่ต้นทาง และเข้าพร้อมขายปลายทางตอนรับเข้าเท่านั้น — ดูได้ในกล่อง “มอนิเตอร์สต๊อก”", "After handover goods move from on-hand to outbound (On the Way Out) at the source, and become sellable at the destination only on receipt — see the “Stock monitor” box.", "交付后货物在调出方由在库转为出库在途，只有收货时才进入调入方可售 — 可在「库存监控」查看。"],
    },
    {
      type: "order",
      q: ["เรียงสถานะของเคสผลต่างที่ส่งคืนต้นทาง จากเริ่มจนจบ", "Order the statuses of a discrepancy case that is returned to the source", "按顺序排列一个退回调出方的差异案件状态"],
      items: [
        ["รอตรวจสอบ — เปิดเคสตอนรับ", "Reviewing — case opened at receipt", "待核 — 收货时开案"],
        ["กำลังส่งคืน — มีใบส่งคืนผูกอยู่", "Returning — a return doc is attached", "退回中 — 已关联退回单"],
        ["ต้นทางรับคืน → พักตรวจ", "Source receives it back → quarantine", "调出方收回 → 暂扣"],
        ["แก้ไขแล้ว — หัวหน้าเลือกผลตรวจ ใบส่งคืนปิดงาน", "Resolved — supervisor picks the outcome; return doc closed", "已处理 — 主管选择检查结果，退回单结案"],
      ],
      explain: ["สถานะผลต่างแยกจากสถานะใบโอน ใบอาจปิดรับแล้ว แต่เคสยังเดินต่อจนแก้ไขแล้ว และระหว่างนั้นใบอยู่ในกลุ่ม “มีปัญหา”", "Discrepancy status is separate from the transfer's: the transfer may be closed while the case keeps moving to Resolved, staying under “Issues” meanwhile.", "差异状态独立于调拨单状态：单可能已结，但案件继续推进到已处理，期间单据一直在「异常」。"],
    },
  ],
};

// ยอดขาย & รายงาน (ข้อสอบหลักของบท sales-/report-* อยู่ใน core.ts — ที่นี่คือข้อเพิ่ม)
const SALES_MORE: QuizBank = {
  "sales-read": [
    {
      q: ["หน้ายอดขายขึ้น “รวมยอดรอผูก SKU ฿3,000” เงินก้อนนี้คืออะไร และนับในยอดขายหรือยัง", "The Sales page shows “Awaiting-SKU total ฿3,000”. What is it, and is it in sales yet?", "销售页显示「待绑定 SKU 合计 ฿3,000」，这是什么？已计入销售额了吗？"],
      choices: [
        ["บิลยกเลิก ไม่ต้องสนใจ", "Voided bills — ignore them", "作废单据，无需理会"],
        ["ขายสินค้าที่ยังไม่มี SKU รับเงินแล้วแต่ยังไม่เป็นบิลจริง — ยังไม่รวมในยอดขาย จะนับเมื่อผูก SKU และปิดบิล", "Items sold without a SKU — paid but not yet a real bill; not in sales until the SKU is linked and the bill posted", "销售了尚无 SKU 的商品 — 已收款但未成正式单；绑定 SKU 并结单后才计入"],
        ["รวมในยอดขายแล้ว และจะนับซ้ำอีกครั้งตอนปิดบิล", "Already in sales, and counted again when posted", "已计入销售，结单时会再计一次"],
        ["ยอดจากระบบเดิม Lark", "Legacy Lark sales", "旧系统 Lark 的销售"],
      ],
      answer: 1,
      explain: ["ยอดรอผูก SKU แสดงแยก ไม่อยู่ในยอดขาย/กราฟ พอหลังบ้านผูก SKU แล้วปิดบิล จะเป็นบิลจริง (ป้าย “เคยรอผูก SKU”) นับครั้งเดียวไม่ซ้ำ", "Awaiting-SKU money is shown separately, outside sales/charts. Once the SKU is linked and the bill posted it becomes a real bill (tagged “Was awaiting SKU”), counted once.", "待绑定金额单独显示，不计入销售/图表；绑定 SKU 并结单后成为正式单（标「曾待绑定 SKU」），只计一次。"],
    },
    {
      type: "order",
      q: ["ผู้จัดการเขตขอยอดขาย Dreame เดือนนี้ เฉพาะบิลจาก POS เรียงขั้นตอนในหน้ายอดขาย", "An area manager wants this month's Dreame sales from POS bills only. Put the steps in order on the Sales page.", "区域经理要本月 Dreame 仅来自 POS 的销售额，请在销售页排列步骤。"],
      items: [
        ["เลือกช่วงวันที่ \"เดือนนี้ (MTD)\"", "Pick the \"This month (MTD)\" range", "选择「本月（MTD）」日期范围"],
        ["เปิดตัวกรองละเอียด เลือกแบรนด์ Dreame", "Open the detailed filter and choose Dreame", "打开详细筛选并选择 Dreame"],
        ["เลือกแหล่งข้อมูล POS", "Choose the POS data source", "选择 POS 数据来源"],
        ["ดูป้ายความสดของข้อมูลว่าโหลดครบแล้ว", "Check the freshness label shows the data is loaded", "查看数据新鲜度标签确认已加载完成"],
        ["สลับแท็บที่ต้องการอ่าน เช่น ภาพรวม หรือ รายสาขา", "Switch to the tab you need, e.g. Overview or By branch", "切换到需要的标签，如总览或按门店"],
      ],
      explain: ["ตัวกรองและแหล่งข้อมูลใช้กับทุกแท็บ ตั้งครั้งเดียวแล้วค่อยสลับแท็บ และเช็กความสดก่อนส่งตัวเลข", "Filters and source apply to every tab — set them once, then switch tabs, and check freshness before sharing numbers.", "筛选和数据来源适用于所有标签 — 设一次再切换，发送数据前先确认新鲜度。"],
    },
    {
      q: ["ปุ่มตัวกรองละเอียดขึ้นเลข 3 แต่ยอดที่เห็นน้อยผิดปกติ ควรตรวจอะไรก่อน", "The detailed filter button shows 3 and the totals look unusually low. What should you check first?", "详细筛选按钮显示 3，而金额异常偏低，应先检查什么？"],
      choices: [
        ["รีสตาร์ทเครื่อง", "Restart the computer", "重启电脑"],
        ["ข้อมูลหาย ต้องแจ้ง IT", "Data is lost — call IT", "数据丢失，联系 IT"],
        ["เปิดตัวกรองดูว่ามีอะไรถูกกรองค้างอยู่ 3 เรื่อง (รวมแถบแบรนด์/สาขาด้านบน)", "Open it and see which 3 filters are still applied (plus the brand/branch bar at the top)", "打开查看仍生效的 3 项筛选（以及顶部品牌/门店栏）"],
        ["เปลี่ยนภาษา", "Change the language", "切换语言"],
      ],
      answer: 2,
      explain: ["ตัวเลขบนปุ่มบอกจำนวนเรื่องที่กำลังกรอง ตัวกรองที่ค้างไว้ (และแถบขอบเขตด้านบน) มักเป็นเหตุให้ยอดดูน้อย", "The number on the button counts active filters; leftover filters (and the top scope bar) are the usual reason totals look low.", "按钮上的数字是生效的筛选数，残留筛选（及顶部范围栏）常导致金额偏低。"],
    },
    {
      q: ["ต้องการดูยอดขายรายชั่วโมงของวันนี้ เพื่อจัดคนเข้ากะ แต่เลือก \"รวม POS + Lark\" อยู่ ควรทำอย่างไร", "You need today's hourly sales to plan shifts, but \"POS + Lark\" is selected. What should you do?", "需要今天的分时销售来排班，但当前选择了「POS + Lark」，应怎么做？"],
      choices: [
        ["เลือกแหล่งข้อมูล POS เพราะยอด Lark ไม่มีเวลาขาย", "Choose POS — Lark sales have no time of sale", "选择 POS，因为 Lark 数据没有销售时间"],
        ["เลือก Lark เพราะละเอียดกว่า", "Choose Lark — it's more detailed", "选择 Lark，因为更详细"],
        ["เลือกช่วง \"ทั้งหมด\"", "Choose the \"All\" range", "选择「全部」范围"],
        ["ใช้แบบรวมได้ ผลเหมือนกัน", "Keep combined — same result", "保持合并，结果相同"],
      ],
      answer: 0,
      explain: ["ยอด Lark ไม่มีเวลาขายและต้นทุน งานรายชั่วโมงหรือกำไรต้องดูจาก POS", "Lark data has no sale time or cost, so hourly or profit analysis must use POS.", "Lark 数据没有销售时间和成本，分时或利润分析须用 POS。"],
    },
  ],
  "sales-drill-tabs": [
    {
      type: "order",
      q: ["ยอดแบรนด์หนึ่งตกในเดือนนี้ เรียงขั้นตอนเจาะหาว่ายอดตกที่ไหน", "One brand's sales dropped this month. Order the steps to find where.", "某品牌本月销售下滑，请排列找出原因的步骤。"],
      items: [
        ["กรองแบรนด์นั้นก่อน", "Filter to that brand first", "先筛选该品牌"],
        ["เปิดแท็บรายสาขา ดูสาขาที่ยอดน้อยหรือบิลยกเลิกเยอะ", "Open By branch — look for low sales or many voids", "打开按门店，查看低销售或作废多的门店"],
        ["กดแถวสาขานั้นเพื่อเจาะดูภาพรวมของสาขา", "Click that branch row to drill into its overview", "点该门店行查看其总览"],
        ["เปิดแท็บรายสินค้า ดู SKU ที่ยอดหายไป", "Open By product to see which SKUs dropped", "打开按商品查看下滑的 SKU"],
      ],
      explain: ["ตัวกรองชุดเดียวใช้ทุกแท็บ กรองแบรนด์ก่อนแล้วไล่จากสาขาไปสินค้า จะเห็นต้นเหตุชัดที่สุด", "One filter set applies to all tabs — filter the brand, then go branch → product for the clearest picture.", "同一组筛选适用于所有标签 — 先筛品牌，再从门店到商品，最清楚。"],
    },
    {
      q: ["ต้องการวางแผนโอนของเข้าสาขาที่ขายดี ควรดูข้อมูลอะไรเป็นหลัก", "You want to plan transfers into branches that sell well. What data do you rely on?", "想规划向畅销门店调货，主要看什么数据？"],
      choices: [
        ["% สมาชิกในแท็บรายสาขา", "Member % in By branch", "按门店中的会员 %"],
        ["แท็บรายสินค้า (จำนวนชิ้นต่อ SKU) ร่วมกับกรองสาขาปลายทาง", "By product (units per SKU) with the destination branch filtered", "按商品（每 SKU 件数）并筛选目标门店"],
        ["ส่วนลดเฉลี่ยต่อบิล", "Average discount per bill", "每单平均折扣"],
        ["จำนวนบิลยกเลิก", "Number of voided bills", "作废单数量"],
      ],
      answer: 1,
      explain: ["แท็บรายสินค้าบอกสินค้าขายดีและจำนวนชิ้นต่อ SKU กรองสาขาแล้วจะรู้ว่าควรโอนอะไรเข้าไป", "By product shows best sellers and units per SKU; filter the branch to see what to send.", "按商品显示畅销品及每 SKU 件数，筛选门店即可知道该调什么。"],
    },
    {
      q: ["ในแท็บภาพรวม เห็นกราฟอันดับพนักงานขายแล้วอยากรู้ผลงานของคนอันดับ 1 ทำอย่างไรเร็วที่สุด", "On Overview you see the salesperson ranking and want the top person's details. Fastest way?", "在总览看到销售员排名，想看第一名详情，最快方法？"],
      choices: [
        ["ส่งออก Excel แล้วกรองเอง", "Export to Excel and filter", "导出 Excel 自行筛选"],
        ["ไปหน้าพนักงานแล้วค้นชื่อ", "Go to the Employees page and search", "去员工页搜索"],
        ["ถามหัวหน้าสาขา", "Ask the branch head", "问门店负责人"],
        ["กดที่ชื่อในกราฟ ระบบพาไปแท็บที่เกี่ยวข้องหรือเปิดผลงานรายคนให้", "Click the name in the chart — it jumps to the related tab or opens the person's performance", "点图表中的姓名，系统会跳到相关标签或打开个人业绩"],
      ],
      answer: 3,
      explain: ["กราฟและอันดับในแท็บภาพรวมกดได้ เพื่อเจาะไปยังแท็บหรือผลงานรายคนที่เกี่ยวข้อง", "Charts and rankings on Overview are clickable and drill into the related tab or person.", "总览中的图表和排名可点击，直接钻取到相关标签或个人。"],
    },
  ],
  "sales-bills-grid": [
    {
      type: "order",
      q: ["ฝ่ายบัญชีขอไฟล์บิลที่จ่ายด้วยบัตร เมื่อวาน เฉพาะคอลัมน์ที่จำเป็น เรียงขั้นตอนในแท็บรายการบิล", "Accounting wants yesterday's card-paid bills, with only the needed columns. Order the steps in the Bills tab.", "财务要昨天刷卡支付的单据、只含所需列。请在单据标签中排列步骤。"],
      items: [
        ["เลือกช่วงวันที่ \"เมื่อวาน\"", "Pick \"Yesterday\" as the range", "选择「昨天」"],
        ["กดกรวยที่หัวคอลัมน์วิธีชำระ เลือกบัตร", "Use the funnel on the payment column and pick card", "点支付方式列的漏斗选择刷卡"],
        ["เลือกคอลัมน์ที่จะแสดง ซ่อนคอลัมน์ที่ไม่ใช้", "Choose visible columns and hide the rest", "选择显示列，隐藏不需要的列"],
        ["กดส่งออก Excel", "Click Export Excel", "点导出 Excel"],
      ],
      explain: ["ส่งออก Excel ได้เฉพาะแถวและคอลัมน์ที่เห็นตามตัวกรองตอนนั้น จึงต้องกรองและจัดคอลัมน์ก่อน", "Excel export contains only the rows and columns currently visible, so filter and pick columns first.", "Excel 只导出当前可见的行和列，因此先筛选并设置列。"],
    },
    {
      q: ["ลูกค้าโทรมาถามบิลของตัวเอง จำได้แค่เบอร์โทร ควรหาบิลอย่างไร", "A customer calls about their bill and only remembers their phone number. How do you find it?", "顾客来电询问单据，只记得电话号码，如何查找？"],
      choices: [
        ["พิมพ์เบอร์โทรในช่องค้นหา และขยายช่วงวันที่ให้ครอบคลุมวันที่ซื้อ", "Type the phone number in search and widen the date range to cover the purchase", "在搜索框输入电话，并扩大日期范围覆盖购买日"],
        ["ไล่เลื่อนดูทุกบิล", "Scroll through every bill", "逐张翻看所有单据"],
        ["ไปหน้าตั้งค่า", "Go to Settings", "去设置页"],
        ["บอกลูกค้าว่าหาไม่ได้", "Tell the customer it can't be found", "告诉顾客查不到"],
      ],
      answer: 0,
      explain: ["ช่องค้นหาค้นได้ทั้งเลขบิล ชื่อลูกค้า เบอร์โทร และ SKU แต่ดูเฉพาะช่วงวันที่ที่เลือกอยู่", "Search matches bill number, customer name, phone and SKU — but only within the selected date range.", "搜索可匹配单号、顾客姓名、电话和 SKU，但仅限所选日期范围。"],
    },
    {
      q: ["อยากรู้ยอดรวมของบิล 12 ใบที่เลือกไว้ในตารางเร็ว ๆ โดยไม่ต้องส่งออก ทำอย่างไร", "You want the total of 12 bills in the grid quickly, without exporting. How?", "想快速得到表格中 12 张单据的合计而不导出，怎么做？"],
      choices: [
        ["ใช้เครื่องคิดเลข", "Use a calculator", "用计算器"],
        ["ลากเลือกช่องยอดเงินของ 12 แถว แล้วดูผลรวม/ค่าเฉลี่ยด้านล่าง", "Drag-select the 12 amount cells and read the sum/average below", "拖选 12 行的金额单元格，查看下方合计/平均"],
        ["พิมพ์รายงานออกมา", "Print the report", "打印报表"],
        ["สร้างลิงก์ภาพนิ่ง", "Create a snapshot link", "创建快照链接"],
      ],
      answer: 1,
      explain: ["ตารางทำงานแบบ Excel ลากเลือกหลายช่องจะเห็นผลรวมและค่าเฉลี่ยด้านล่างทันที", "The grid works like Excel — select cells to see the sum and average at the bottom.", "表格类似 Excel，选中多个单元格底部即显示合计和平均。"],
    },
  ],
  "sales-bill-trace": [
    {
      type: "order",
      q: ["ลูกค้าถามว่า \"บิลนี้ตัดสต๊อก/ส่งเข้าคลังกลางแล้วหรือยัง\" เรียงขั้นตอนตรวจ", "A customer asks whether their bill has been deducted from stock / sent to the central warehouse. Order the checking steps.", "顾客问「这张单是否已扣库存/送到中央仓」，请排列检查步骤。"],
      items: [
        ["พิมพ์เลขบิลหรือเบอร์ลูกค้าในช่องค้นหา", "Type the bill number or customer phone in search", "在搜索框输入单号或顾客电话"],
        ["กดปุ่มเปิดบิลท้ายแถว (หรือดับเบิลคลิกแถว)", "Click the open-bill button at the row end (or double-click)", "点行末的打开按钮（或双击行）"],
        ["ดูมุมมอง \"แผนภาพ\" ว่าขั้นไหนเขียว/เหลือง/แดง", "In the \"Diagram\" view see which steps are green/yellow/red", "在「流程图」中查看各步骤为绿/黄/红"],
        ["กดขั้นที่เหลือง/แดงเพื่อดูรายละเอียด แล้วส่งต่อทีมที่ดูแลขั้นนั้น", "Click a yellow/red step for details and pass it to the team responsible", "点黄/红步骤查看详情并转交负责团队"],
      ],
      explain: ["แผนภาพเห็นทุกขั้นในแถวเดียว ขั้นที่ต้องตามจะเป็นสีเหลือง/แดงและบอกชื่อขั้นด้านบน", "The diagram shows every step in one row; steps to follow up are yellow/red and named at the top.", "流程图一行显示所有步骤，需跟进的为黄/红并在顶部标出。"],
    },
    {
      q: ["อยากรู้ลำดับเวลาว่าบิลถูกชำระเงิน แล้วตัดสต๊อกตอนกี่โมง ควรเปิดมุมมองใด", "You want to know when a bill was paid and when stock was deducted. Which view?", "想知道单据何时付款、何时扣库存，应打开哪个视图？"],
      choices: [
        ["แผนภาพ", "Diagram", "流程图"],
        ["เอกสาร", "Documents", "单据"],
        ["ไทม์ไลน์", "Timeline", "时间线"],
        ["ตารางบิล", "Bills grid", "单据表"],
      ],
      answer: 2,
      explain: ["ไทม์ไลน์เรียงเหตุการณ์ตามเวลา · แผนภาพเห็นทุกขั้นในแถวเดียว · เอกสารรวมใบเสร็จ/ใบกำกับ/ใบลดหนี้", "Timeline orders events by time · Diagram shows all steps in a row · Documents lists receipts/invoices/credit notes.", "时间线按时间排列事件 · 流程图一行显示步骤 · 单据汇总收据/发票/贷项单。"],
    },
    {
      q: ["ลูกค้าขอสำเนาใบกำกับภาษีของบิลเก่า และอยากดูใบลดหนี้ที่เคยออกด้วย ควรดูที่ไหนในแผงที่มาของบิล", "A customer wants a copy of an old bill's tax invoice and any credit note issued. Where in the bill-trace panel?", "顾客要旧单的税票副本及曾开的贷项单，应看单据溯源面板的哪里？"],
      choices: [
        ["มุมมอง \"เอกสาร\"", "The \"Documents\" view", "「单据」视图"],
        ["มุมมอง \"แผนภาพ\"", "The \"Diagram\" view", "「流程图」视图"],
        ["สรุป AI ด้านบน", "The AI summary at the top", "顶部 AI 摘要"],
        ["หน้าตั้งค่า", "The Settings page", "设置页"],
      ],
      answer: 0,
      explain: ["มุมมองเอกสารรวมใบเสร็จ ใบกำกับ และใบลดหนี้ที่เกี่ยวข้องกับบิลนั้นไว้ที่เดียว", "The Documents view gathers the receipts, invoices and credit notes linked to that bill.", "「单据」视图汇集该单相关的收据、发票和贷项单。"],
    },
  ],
  "report-dashboard": [
    {
      type: "order",
      q: ["การ์ดยอดขายบนแดชบอร์ดลดลง 30% เรียงขั้นตอนหาที่มาก่อนรายงานหัวหน้า", "The sales card on the dashboard is down 30%. Order the steps to find out why before reporting.", "仪表板销售卡片下降 30%，向上级汇报前请排列追查步骤。"],
      items: [
        ["เช็กความสดของข้อมูล POS/Lark ว่าขาดกี่วัน", "Check POS/Lark freshness for missing days", "检查 POS/Lark 数据是否缺天"],
        ["กดการ์ดตัวเลขเพื่อเปิดแผงที่มา", "Click the number card to open its source panel", "点数字卡片打开来源面板"],
        ["เลือก \"แยกตาม\" เช่น สาขา แล้วกดรายการที่ลดมากที่สุด", "Choose \"Break down by\" e.g. branch and click the biggest drop", "选择「按…拆分」如门店，点降幅最大的项"],
        ["เจาะต่อจนเห็นรายการบิลจริง", "Keep drilling until you see the actual bills", "继续钻取直到看到实际单据"],
      ],
      explain: ["ยอดลดอาจเป็นแค่ยอด Lark ยังไม่เข้า จึงเช็กความสดก่อน แล้วค่อยเจาะจนถึงบิลจริง", "A drop may just be missing Lark data, so check freshness first, then drill down to real bills.", "下降可能只是 Lark 数据未到，先查新鲜度，再钻取到实际单据。"],
    },
    {
      q: ["ป้าย Lark บนแดชบอร์ดขึ้นสีส้ม \"ขาด 2 วัน\" ตอนจะส่งยอดเมื่อวานให้หัวหน้า ควรทำอย่างไร", "The Lark freshness badge is orange \"2 days missing\" just as you're sending yesterday's sales. What should you do?", "准备发送昨日销售时，仪表板 Lark 标签显示橙色「缺 2 天」，应怎么做？"],
      choices: [
        ["ส่งไปได้เลย ตัวเลขครบแล้ว", "Send it — the numbers are complete", "直接发送，数据已完整"],
        ["ลบยอด Lark ออกจากรายงาน", "Remove Lark from the report", "从报表中删除 Lark"],
        ["เปลี่ยนช่วงเป็นปีนี้", "Switch the range to this year", "把范围改为今年"],
        ["แจ้งว่ายอด Lark ช่วงล่าสุดยังไม่ครบ หรือรอให้ข้อมูลเข้าครบก่อนส่ง", "Note that recent Lark sales are incomplete, or wait until they arrive", "注明最近的 Lark 数据不完整，或等数据到齐再发"],
      ],
      answer: 3,
      explain: ["สีส้ม \"ขาด x วัน\" = ยอด Lark ช่วงล่าสุดยังไม่ครบ ตัวเลขรวมจะต่ำกว่าจริง", "Orange \"x days missing\" means recent Lark sales aren't in yet, so totals are understated.", "橙色「缺 x 天」表示最近的 Lark 数据尚未到齐，合计会偏低。"],
    },
    {
      q: ["เจาะลงไปจนเจอว่ายอดตกมาจาก \"สาขา A · สินค้า X\" อยากให้ทั้งแดชบอร์ดแสดงเฉพาะส่วนนี้ ทำอย่างไร", "You drilled down to \"Branch A · Product X\" and want the whole dashboard filtered to it. How?", "钻取到「门店 A · 商品 X」，想让整个仪表板只显示这部分，怎么做？"],
      choices: [
        ["ตั้งตัวกรองใหม่ทีละตัว", "Set each filter again by hand", "手动逐个重新设置筛选"],
        ["กดปุ่ม \"กรองทั้งหน้าด้วยเส้นทางนี้\"", "Press \"Filter the whole page by this path\"", "点「用此路径筛选整页」"],
        ["ดาวน์โหลด PDF", "Download a PDF", "下载 PDF"],
        ["เปลี่ยนแบรนด์ในแท็บด้านบน", "Change the brand tab at the top", "切换顶部品牌标签"],
      ],
      answer: 1,
      explain: ["ปุ่ม \"กรองทั้งหน้าด้วยเส้นทางนี้\" นำเส้นทางที่เจาะไปกรองทั้งแดชบอร์ดให้ในคลิกเดียว", "\"Filter the whole page by this path\" applies the drill path to the entire dashboard in one click.", "「用此路径筛选整页」一键将钻取路径应用到整个仪表板。"],
    },
  ],
  "report-save-view": [
    {
      type: "order",
      q: ["เรียงขั้นตอนบันทึกมุมมอง \"ยอด Dreame เดือนนี้\" และแชร์ให้ทีม", "Order the steps to save a \"Dreame this month\" view and share it with the team.", "请排列保存「Dreame 本月」视图并分享给团队的步骤。"],
      items: [
        ["ตั้งช่วงวันที่ \"เดือนนี้\" และกรองแบรนด์ Dreame", "Set the range to \"This month\" and filter Dreame", "设置「本月」并筛选 Dreame"],
        ["เลือกแท็บที่ต้องการให้เปิดขึ้นมา", "Pick the tab it should open on", "选择要打开的标签"],
        ["กดปุ่มมุมมอง แล้วเลือก \"บันทึกมุมมองนี้\"", "Click the Views button and choose \"Save this view\"", "点视图按钮并选「保存此视图」"],
        ["ตั้งชื่อที่จำง่าย และติ๊ก \"แชร์ให้ทีม\"", "Give it a clear name and tick \"Share with team\"", "取个易记的名称并勾选「分享给团队」"],
      ],
      explain: ["มุมมองจำทุกอย่างที่เห็นตอนกดบันทึก จึงต้องตั้งรายงานให้เรียบร้อยก่อน", "A view remembers everything visible when you save, so set the report up first.", "视图会记住保存时所见的一切，因此先把报表设好。"],
    },
    {
      q: ["แก้ตัวกรองในมุมมองที่บันทึกไว้ แล้วเห็นจุดสีส้มบนปุ่มมุมมอง อยากเก็บเป็นอีกมุมมองหนึ่งโดยไม่ทับของเดิม ควรกดอะไร", "After changing filters on a saved view, an orange dot appears. You want a separate view without overwriting. What do you press?", "修改已保存视图的筛选后出现橙点，想另存而不覆盖原视图，应点什么？"],
      choices: [
        ["\"บันทึกทับ\"", "\"Overwrite\"", "「覆盖保存」"],
        ["ลบมุมมองเดิมก่อน", "Delete the old view first", "先删除原视图"],
        ["\"บันทึกเป็นมุมมองใหม่\"", "\"Save as new view\"", "「另存为新视图」"],
        ["ปิดหน้าแล้วเปิดใหม่", "Close and reopen the page", "关闭页面再打开"],
      ],
      answer: 2,
      explain: ["จุดส้ม = มีการเปลี่ยนที่ยังไม่บันทึก เลือก \"บันทึกทับ\" ถ้าจะแก้ของเดิม หรือ \"บันทึกเป็นมุมมองใหม่\" ถ้าจะแยก", "Orange dot = unsaved changes. \"Overwrite\" updates the old one; \"Save as new view\" keeps it separate.", "橙点 = 有未保存更改。「覆盖保存」更新原视图；「另存为新视图」则另存。"],
    },
    {
      q: ["บันทึกมุมมองไว้บนคอมที่ออฟฟิศ วันนี้เปิดจากมือถือจะเจอไหม", "You saved a view on the office PC. Will it be there on your phone today?", "在办公室电脑保存的视图，今天用手机打开能看到吗？"],
      choices: [
        ["เจอ เพราะมุมมองเก็บบนเซิร์ฟเวอร์", "Yes — views are stored on the server", "能，视图保存在服务器"],
        ["ไม่เจอ เก็บแค่ในเครื่องนั้น", "No — it's only on that PC", "不能，只存在那台电脑"],
        ["เจอเฉพาะถ้าแชร์ทีม", "Only if shared with the team", "仅在分享给团队时可见"],
        ["ต้องส่งออกไฟล์แล้วนำเข้า", "You must export and import a file", "须导出再导入文件"],
      ],
      answer: 0,
      explain: ["มุมมองเก็บบนเซิร์ฟเวอร์ เปิดจากเครื่องไหนก็เจอ และลบมุมมองของตัวเองได้จากรายการ", "Views live on the server, so they follow you to any device; you can delete your own from the list.", "视图存储在服务器，任何设备都能看到，自己的视图可在列表中删除。"],
    },
  ],
  "report-share-team": [
    {
      type: "order",
      q: ["เรียงขั้นตอนแชร์มุมมองตารางบิลให้หัวหน้าสาขา 2 คน", "Order the steps for sharing a bills-grid view with two branch heads.", "请排列将单据表视图分享给两位门店负责人的步骤。"],
      items: [
        ["ตั้งตัวกรอง/คอลัมน์ แล้วกด + สร้างมุมมองใหม่และตั้งชื่อ", "Set filters/columns, press + to create a view and name it", "设好筛选/列，点 + 新建视图并命名"],
        ["กดปุ่ม ⋯ บนแท็บมุมมองนั้น", "Click ⋯ on that view's tab", "点该视图标签上的 ⋯"],
        ["เลือก \"แชร์ · ใครเห็นได้บ้าง · ลิงก์\"", "Choose \"Share · who can see · links\"", "选择「分享 · 谁可见 · 链接」"],
        ["ในแท็บใครเห็นได้ พิมพ์ชื่อในช่อง \"เพิ่มคน\" ทีละคน", "In the people tab, add each person in \"Add people\"", "在可见人员标签中逐个「添加人员」"],
      ],
      explain: ["ต้องมีมุมมองที่บันทึกไว้ก่อน แล้วแชร์ผ่านเมนู ⋯ ของมุมมองนั้น รายคนหรือทั้งทีมก็ได้", "You need a saved view first, then share it via its ⋯ menu — per person or the whole team.", "须先有已保存视图，再通过其 ⋯ 菜单分享 — 可按人或整个团队。"],
    },
    {
      q: ["แชร์มุมมองให้ผู้จัดการสาขา B ที่ดูแลแค่สาขา B ในมุมมองมีบิลทุกสาขา ผู้จัดการ B จะเห็นอะไร", "You share a view containing all branches' bills with Branch B's manager, who only covers Branch B. What will they see?", "将含所有门店单据的视图分享给只负责 B 店的经理，他会看到什么？"],
      choices: [
        ["บิลทุกสาขาเหมือนคนแชร์", "All branches, like the sharer", "与分享者一样看到所有门店"],
        ["ไม่เห็นอะไรเลย", "Nothing at all", "什么都看不到"],
        ["เฉพาะบิลสาขา B ตามสิทธิ์ของตัวเอง", "Only Branch B bills, per their own access", "按自身权限只看到 B 店单据"],
        ["เห็นทุกอย่างรวมต้นทุน", "Everything including cost", "看到包括成本在内的一切"],
      ],
      answer: 2,
      explain: ["การแชร์แชร์ \"มุมมอง\" (ตัวกรอง/คอลัมน์) แต่ผู้รับเห็นข้อมูลตามสิทธิ์สาขาของตัวเองเท่านั้น", "Sharing shares the view (filters/columns), but each recipient sees data only within their own branch access.", "分享的是视图（筛选/列），接收者只能看到自己权限内的门店数据。"],
    },
    {
      q: ["แก้ตัวกรองในมุมมองที่แชร์ทีมแล้ว อยากให้ทุกคนเห็นแบบใหม่ ต้องทำอะไร", "You changed filters on a team-shared view and want everyone to see the new version. What must you do?", "修改了已分享给团队的视图筛选，想让所有人看到新版本，须做什么？"],
      choices: [
        ["ไม่ต้องทำอะไร ระบบบันทึกให้เอง", "Nothing — it saves automatically", "无需操作，系统自动保存"],
        ["กด \"บันทึกการเปลี่ยนแปลง\" ที่ขึ้นมา", "Press the \"Save changes\" button that appears", "点出现的「保存更改」"],
        ["สร้างลิงก์สาธารณะใหม่", "Create a new public link", "新建公开链接"],
        ["ลบแล้วสร้างมุมมองใหม่ทุกครั้ง", "Delete and recreate the view each time", "每次删除再新建视图"],
      ],
      answer: 1,
      explain: ["แก้แล้วไม่กด \"บันทึกการเปลี่ยนแปลง\" มุมมองจะยังเป็นแบบเดิมสำหรับทุกคน", "Without pressing \"Save changes\", the view stays as it was for everyone.", "不点「保存更改」，视图对所有人仍保持原样。"],
    },
  ],
  "report-public-link": [
    {
      type: "order",
      q: ["ต้องส่งสรุปปิดเดือนให้ผู้ตรวจสอบภายนอกดู 7 วัน เรียงขั้นตอนสร้างลิงก์", "You must send a month-end summary to an external auditor for 7 days. Order the link steps.", "须把月结汇总发给外部审计查看 7 天，请排列创建链接步骤。"],
      items: [
        ["เปิดแท็บมุมมองที่จะแชร์ แล้วกด ⋯ → \"แชร์\"", "Open the view tab, then ⋯ → \"Share\"", "打开要分享的视图标签，点 ⋯ → 「分享」"],
        ["กดแท็บ \"ลิงก์สาธารณะ\"", "Click the \"Public links\" tab", "点「公开链接」标签"],
        ["พิมพ์ชื่อผู้ถือลิงก์ เช่น \"ผู้สอบบัญชีภายนอก\"", "Type the holder's name, e.g. \"External auditor\"", "输入链接持有人，如「外部审计」"],
        ["เลือก \"ภาพนิ่ง ณ ตอนนี้\" และหมดอายุ 7 วัน", "Choose \"Snapshot now\" and 7-day expiry", "选择「当前快照」和 7 天有效期"],
        ["กด \"สร้างลิงก์\" แล้วคัดลอกส่ง", "Press \"Create link\" and copy it", "点「创建链接」并复制发送"],
      ],
      explain: ["ภาพนิ่งทำให้ตัวเลขคงที่ตามตอนสร้าง เหมาะกับปิดเดือน และตั้งอายุสั้นเมื่อส่งคนนอก", "A snapshot freezes the numbers — ideal for month-end — and a short expiry is safer for outsiders.", "快照冻结数据，适合月结；发给外部人员时设短有效期更安全。"],
    },
    {
      q: ["ผู้จัดการเขตอยากเปิดลิงก์แล้วเห็นยอดล่าสุดทุกครั้งตลอดไตรมาส ควรเลือกแบบใด", "An area manager wants the link to show the latest numbers every time for the whole quarter. Which kind?", "区域经理希望整个季度打开链接都看到最新数据，应选哪种？"],
      choices: [
        ["ภาพนิ่ง ไม่หมดอายุ", "Snapshot, no expiry", "快照，不过期"],
        ["ข้อมูลสด ตั้งหมดอายุ 90 วัน", "Live data, 90-day expiry", "实时数据，90 天有效"],
        ["ภาพนิ่ง 1 วัน แล้วสร้างใหม่ทุกวัน", "Snapshot for 1 day, recreated daily", "快照 1 天，每天重建"],
        ["ส่ง PDF ทุกวัน", "Send a PDF daily", "每天发送 PDF"],
      ],
      answer: 1,
      explain: ["ข้อมูลสด = เปิดเมื่อไรเห็นตัวเลขล่าสุด ส่วนอายุ 90 วันครอบคลุมไตรมาสและหมดเองเมื่อครบ", "Live shows the latest numbers whenever opened; a 90-day expiry covers the quarter and ends automatically.", "实时数据每次打开都是最新；90 天有效期覆盖一个季度并自动失效。"],
    },
    {
      q: ["ลิงก์ที่ส่งให้เอเจนซีหมดงานแล้ว แต่อาจต้องใช้อีกเดือนหน้า ควรทำอย่างไร", "A link sent to an agency is no longer needed but may be needed again next month. What should you do?", "发给代理商的链接暂时不用，但下月可能还要用，应怎么做？"],
      choices: [
        ["กด \"ปิดใช้\" ไว้ก่อน เปิดใช้ใหม่ได้ภายหลัง", "Press \"Disable\" now — you can re-enable later", "先点「停用」，以后可重新启用"],
        ["ลบมุมมองตารางทิ้ง", "Delete the table view", "删除表格视图"],
        ["ปล่อยไว้เหมือนเดิม", "Leave it as is", "保持不变"],
        ["เปลี่ยนเป็นไม่หมดอายุ", "Make it never expire", "改为永不过期"],
      ],
      answer: 0,
      explain: ["\"ปิดใช้\" หยุดลิงก์ทันทีแต่เปิดใหม่ได้ · ลบ = หายถาวร · ปล่อยไว้เสี่ยงข้อมูลรั่ว", "\"Disable\" stops the link at once but can be undone · Delete is permanent · leaving it open is a leak risk.", "「停用」立即生效且可恢复 · 删除为永久 · 放着不管有泄露风险。"],
    },
  ],
  "report-download": [
    {
      type: "order",
      q: ["เรียงขั้นตอนเตรียมสไลด์ประชุมยอดขายประจำสัปดาห์จากหน้ายอดขาย", "Order the steps to prepare a weekly sales slide from the Sales page.", "请排列从销售页准备每周销售会议幻灯片的步骤。"],
      items: [
        ["เลือกช่วง 7 วัน และตัวกรองที่ต้องการ", "Pick 7 days and the filters you need", "选择 7 天及所需筛选"],
        ["เปิดแท็บภาพรวม ตรวจตัวเลขให้ครบ", "Open Overview and check the numbers are complete", "打开总览确认数据完整"],
        ["กดดาวน์โหลด เลือก PDF หรือรูปภาพ PNG", "Click Download and choose PDF or PNG image", "点下载选择 PDF 或 PNG 图片"],
        ["นำไฟล์ไปใส่สไลด์", "Put the file into your slides", "将文件放入幻灯片"],
      ],
      explain: ["PDF/PNG ได้หน้ารายงานตามที่เห็นอยู่ จึงต้องตั้งช่วงและตัวกรองก่อนดาวน์โหลด", "PDF/PNG capture the report as currently shown, so set range and filters before downloading.", "PDF/PNG 按当前所见导出，因此先设好范围和筛选再下载。"],
    },
    {
      q: ["หัวหน้าอยากได้ไฟล์ที่มีทุกตัวเลขในหน้ารายงาน แยกหมวด เพื่อเอาไปคำนวณต่อ ควรเลือกแบบใด", "Your boss wants a file with every figure on the page, by section, for further calculation. Which format?", "上级要一个包含页面所有数据、按类别分开以便再计算的文件，选哪种？"],
      choices: [
        ["รูปภาพ PNG", "PNG image", "PNG 图片"],
        ["PDF", "PDF", "PDF"],
        ["Excel สรุป", "Excel summary", "Excel 汇总"],
        ["ลิงก์ภาพนิ่ง", "Snapshot link", "快照链接"],
      ],
      answer: 2,
      explain: ["Excel สรุป = ทุกตัวเลขในหน้า แยกหมวด เอาไปคำนวณต่อได้ ส่วน PDF/PNG เป็นภาพ CSV เป็นรายการบิล", "Excel summary has every figure by section for calculation; PDF/PNG are images, CSV is the bill list.", "Excel 汇总含页面所有数据并分类，可再计算；PDF/PNG 是图像，CSV 是单据列表。"],
    },
    {
      q: ["อยากส่งรายงานให้เพื่อนร่วมงานที่มีบัญชีในระบบ และให้เขาเห็นตามสิทธิ์ของตัวเอง ควรใช้อะไร", "You want to send the report to a colleague who has an account, showing data per their own access. What do you use?", "想把报表发给有系统账号的同事，并按其权限显示，应使用什么？"],
      choices: [
        ["ลิงก์แชร์ภาพนิ่ง", "Snapshot share link", "快照分享链接"],
        ["CSV ทางอีเมล", "CSV by email", "邮件发送 CSV"],
        ["ถ่ายรูปหน้าจอ", "A screenshot", "截图"],
        ["\"คัดลอกลิงก์สำหรับทีม\"", "\"Copy link for team\"", "「复制团队链接」"],
      ],
      answer: 3,
      explain: ["ลิงก์ทีมเปิดมุมมองเดียวกัน ผู้รับต้องล็อกอินและเห็นตามสิทธิ์ตัวเอง ส่วนภาพนิ่งไม่ต้องล็อกอินและตัวเลขคงที่", "The team link opens the same view; the recipient logs in and sees their own scope. A snapshot needs no login and is frozen.", "团队链接打开同一视图，接收者须登录并按自身权限查看；快照无需登录且数据固定。"],
    },
  ],
  "report-shares-manage": [
    {
      type: "order",
      q: ["ตรวจลิงก์ที่แชร์ประจำเดือน เรียงขั้นตอนให้ถูก", "Order the steps of a monthly shared-link review.", "请排列每月检查分享链接的步骤。"],
      items: [
        ["กรองสถานะ \"ใช้งานอยู่\"", "Filter status to \"Active\"", "筛选状态为「使用中」"],
        ["ไล่ดูผู้ถือลิงก์ หมดอายุ และจำนวนครั้งที่เปิด", "Scan holder, expiry and open count", "查看持有人、有效期和打开次数"],
        ["ลิงก์ที่ไม่จำเป็นหรือไม่เคยเปิดนาน ๆ กด \"ปิดใช้\"", "Disable links that are unneeded or long unopened", "停用不需要或久未打开的链接"],
        ["ดูประวัติการแชร์ล่าสุดว่ามีใครแชร์อะไรผิดปกติไหม", "Check recent sharing history for anything unusual", "查看最近分享历史有无异常"],
      ],
      explain: ["ตรวจเฉพาะลิงก์ที่ยังเปิดได้ก่อน ปิดลิงก์ที่ไม่ควรค้าง แล้วตรวจประวัติย้อนหลัง", "Review only live links first, close what shouldn't stay open, then check the history.", "先检查仍可访问的链接，关闭不该保留的，再查看历史。"],
    },
    {
      q: ["จำได้แค่ว่าเคยส่งลิงก์ให้ \"ทีมการตลาด\" แต่ไม่รู้ว่าลิงก์ไหน หาอย่างไรเร็วที่สุด", "You only remember sending a link to \"Marketing team\". Fastest way to find it?", "只记得曾把链接发给「市场团队」，如何最快找到？"],
      choices: [
        ["พิมพ์ \"การตลาด\" ในช่องค้นหา ซึ่งค้นชื่อผู้ถือลิงก์ รายการ และคนสร้าง", "Type \"marketing\" in search — it matches holder, item and creator", "在搜索框输入「市场」— 可匹配持有人、项目和创建者"],
        ["เปิดทีละลิงก์", "Open each link one by one", "逐个打开链接"],
        ["ถามทีมการตลาด", "Ask the marketing team", "问市场团队"],
        ["ลบลิงก์ทั้งหมดแล้วสร้างใหม่", "Delete all links and recreate", "删除所有链接后重建"],
      ],
      answer: 0,
      explain: ["การตั้งชื่อผู้ถือลิงก์ตอนสร้างช่วยให้ค้นหาเจอเร็ว ช่องค้นหาดูทั้งผู้ถือลิงก์ ชื่อรายการ และคนสร้าง", "Naming the holder when creating makes it searchable; search covers holder, item name and creator.", "创建时填写持有人便于搜索；搜索涵盖持有人、项目名称和创建者。"],
    },
    {
      q: ["ลิงก์ที่ให้พาร์ทเนอร์จะหมดอายุพรุ่งนี้ แต่ต้องใช้ต่ออีก 2 สัปดาห์ ทำอย่างไร", "A partner's link expires tomorrow but is needed for 2 more weeks. What do you do?", "合作方的链接明天到期，但还需用两周，怎么办？"],
      choices: [
        ["สร้างลิงก์ใหม่แล้วส่งใหม่", "Create and send a new link", "新建并重新发送链接"],
        ["ปล่อยให้หมดอายุ", "Let it expire", "让其过期"],
        ["เปลี่ยนวันหมดอายุในช่องวันที่ของลิงก์นั้นในตาราง", "Change the expiry date in that link's date cell in the table", "在表格中修改该链接的到期日期"],
        ["เปลี่ยนเป็นข้อมูลสด", "Switch it to live data", "改为实时数据"],
      ],
      answer: 2,
      explain: ["ตารางลิงก์เปลี่ยนวันหมดอายุได้ทันทีในช่องวันที่ ลิงก์เดิมใช้ต่อได้ไม่ต้องส่งใหม่", "The links table lets you edit the expiry date inline, so the same link keeps working.", "链接表可直接修改到期日期，原链接继续有效，无需重发。"],
    },
  ],
  "report-compare": [
    {
      type: "order",
      q: ["เรียงขั้นตอนเทียบยอดสาขา A กับสาขา B แล้วให้ AI อธิบาย", "Order the steps to compare Branch A with Branch B and get an AI explanation.", "请排列对比门店 A 与 B 并让 AI 解释的步骤。"],
      items: [
        ["เลือกโหมด \"เทียบรายการ\"", "Choose \"Compare items\" mode", "选择「对比项目」模式"],
        ["เลือกมิติ \"สาขา\"", "Choose the \"Branch\" dimension", "选择「门店」维度"],
        ["เพิ่มสาขา A และ B", "Add Branch A and B", "添加门店 A 和 B"],
        ["อ่านตารางคะแนนและ \"ทำไมต่างกัน\"", "Read the scoreboard and \"Why different\"", "阅读计分表和「为何不同」"],
        ["กด \"ให้ AI อธิบายว่าทำไมต่างกัน\"", "Press \"Ask AI why they differ\"", "点「让 AI 解释差异原因」"],
      ],
      explain: ["ตั้งโหมด → มิติ → รายการ ก่อน แล้วอ่านผลที่ระบบคำนวณ จากนั้นให้ AI สรุปเหตุผลและสิ่งที่ควรทำต่อ", "Set mode → dimension → items, read the computed result, then let AI summarise reasons and next steps.", "先设模式 → 维度 → 项目，阅读计算结果，再让 AI 总结原因和后续行动。"],
    },
    {
      q: ["สาขา A ยอดน้อยกว่าสาขา B สะพานยอดบอกว่าจำนวนบิลใกล้กัน แต่ \"ชิ้นต่อบิล\" ของ A ต่ำกว่ามาก ควรโฟกัสเรื่องใด", "Branch A sells less than B. The bridge shows similar bill counts but much lower \"units per bill\" at A. What should A focus on?", "门店 A 销售低于 B，销售桥显示单数相近但 A 的「每单件数」低很多，A 应关注什么？"],
      choices: [
        ["เพิ่มจำนวนลูกค้าเข้าร้าน", "Bring more customers in", "增加进店顾客"],
        ["ขึ้นราคาสินค้า", "Raise prices", "提高售价"],
        ["ลดจำนวนพนักงาน", "Cut staff", "减少员工"],
        ["ขายพ่วง/เพิ่มชิ้นต่อบิล เช่น แนะนำอุปกรณ์เสริม", "Cross-sell to raise units per bill, e.g. accessories", "交叉销售提高每单件数，如推荐配件"],
      ],
      answer: 3,
      explain: ["สะพานยอดแยกส่วนต่างเป็น จำนวนบิล × ชิ้นต่อบิล × ราคาต่อชิ้น ส่วนที่ต่างมากคือจุดที่ควรแก้", "The bridge splits the gap into bills × units per bill × price per unit; the biggest gap is what to fix.", "销售桥将差额拆为 单数 × 每单件数 × 单价，差距最大的部分就是改进重点。"],
    },
    {
      q: ["อยากเทียบยอด Dreame กับ Xiaomi และ Roborock พร้อมกันในหน้าเดียว ทำได้ไหม", "Can you compare Dreame, Xiaomi and Roborock together on one page?", "能否在同一页同时对比 Dreame、小米和 Roborock？"],
      choices: [
        ["ไม่ได้ เทียบได้แค่ 2 รายการ", "No — only 2 items", "不能，只能对比 2 项"],
        ["ได้ — โหมดเทียบรายการ มิติแบรนด์ เลือกได้ 2–4 รายการ (A B C D)", "Yes — Compare items, Brand dimension, 2–4 items (A B C D)", "能 — 对比项目模式、品牌维度，可选 2–4 项（A B C D）"],
        ["ต้องเปิด 3 แท็บเบราว์เซอร์", "Open three browser tabs", "须开 3 个浏览器标签"],
        ["ต้องใช้โหมดเทียบช่วงเวลา", "Use Compare periods mode", "须用对比时间段模式"],
      ],
      answer: 1,
      explain: ["เทียบรายการเลือกได้อย่างน้อย 2 สูงสุด 4 รายการ แต่ละรายการได้สีและตัวอักษร A B C D", "Compare items takes at least 2 and up to 4 entries, each with its own colour and letter A–D.", "对比项目至少 2 项、最多 4 项，各有颜色和字母 A–D。"],
    },
  ],
  "report-finance": [
    {
      type: "order",
      q: ["ทุกเช้าเจ้าของตรวจเงินจากการขายเมื่อวาน เรียงขั้นตอนในหน้าการเงิน", "Each morning the owner checks yesterday's takings. Order the steps on the Finance page.", "企业主每天早上核查昨天的收款，请排列财务页的步骤。"],
      items: [
        ["ดูข้อมูลถึงเมื่อไร (บิล POS ล่าสุด / ยอด Lark)", "Check data freshness (last POS bill / Lark)", "查看数据时效（最新 POS 单 / Lark）"],
        ["อ่านตัวเลขหลักเทียบช่วงก่อนหน้า", "Read the headline numbers vs the previous period", "阅读与上期对比的主要数据"],
        ["ดู \"เงินมาทางไหน\" และรายสาขาแยกวิธีรับเงิน", "Check \"Where money came from\" and per-branch by payment method", "查看「资金来源」及按门店分支付方式"],
        ["เปิด \"ต้องตรวจสอบ\" แล้วแจ้งสาขาแก้บิลที่บันทึกการชำระไม่ครบ", "Open \"Needs review\" and ask branches to fix bills with incomplete payment records", "打开「需核查」并通知门店修正支付记录不完整的单据"],
      ],
      explain: ["เช็กความสดก่อนเชื่อตัวเลข แล้วดูภาพรวม → ช่องทาง/สาขา → รายการที่ต้องแก้", "Confirm freshness before trusting numbers, then overview → channel/branch → items to fix.", "先确认时效再信任数据，然后总览 → 渠道/门店 → 需修正项。"],
    },
    {
      q: ["สาขาหนึ่งมีบิลไม่ระบุวิธีชำระหลายใบ ทำให้กระทบยอดกับธนาคารไม่ได้ ควรทำอย่างไร", "A branch has several bills with no payment method, so bank reconciliation fails. What should you do?", "某门店多张单据未注明支付方式，导致无法与银行对账，应怎么办？"],
      choices: [
        ["ปล่อยไว้ ยอดรวมถูกอยู่แล้ว", "Leave it — totals are right anyway", "不管，合计本来就对"],
        ["ลบบิลเหล่านั้น", "Delete those bills", "删除这些单据"],
        ["กดดูรายการในส่วน \"ต้องตรวจสอบ\" แล้วแจ้งสาขาให้แก้", "Open them in \"Needs review\" and ask the branch to fix", "在「需核查」中查看并通知门店修正"],
        ["เปลี่ยนเป็นเงินสดทั้งหมดเอง", "Mark them all as cash yourself", "自行全部改为现金"],
      ],
      answer: 2,
      explain: ["ส่วน \"ต้องตรวจสอบ\" รวมบิลที่บันทึกการชำระไม่ครบ กดเพื่อดูบิลแล้วให้สาขาแก้ให้ถูก", "\"Needs review\" collects bills with incomplete payment records — open them and have the branch correct them.", "「需核查」汇集支付记录不完整的单据，查看后让门店更正。"],
    },
    {
      q: ["ฝ่ายบัญชีอยากได้ยอดรับชำระรายวันของเดือนนี้เป็น Excel ควรเลือกส่งออกแบบใด", "Accounting wants this month's daily takings in Excel. Which export do you choose?", "财务要本月每日收款的 Excel，应选哪种导出？"],
      choices: [
        ["สรุปรายวัน", "Daily summary", "每日汇总"],
        ["สรุปรายสาขา", "Branch summary", "门店汇总"],
        ["รูปภาพ PNG", "PNG image", "PNG 图片"],
        ["ลิงก์ภาพนิ่ง", "Snapshot link", "快照链接"],
      ],
      answer: 0,
      explain: ["ปุ่ม Excel ของหน้าการเงินเลือกได้ 3 แบบ: สรุปรายสาขา · สรุปรายวัน · รายการรับชำระทุกบิล", "Finance's Excel button offers 3 options: by branch · daily summary · every payment line.", "财务页 Excel 可选 3 种：按门店 · 每日汇总 · 每笔收款明细。"],
    },
  ],
  "report-ai-dashboard": [
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างแดชบอร์ดยอดขายด้วยผู้ช่วย AI แล้วแชร์ทีม", "Order the steps to build a sales dashboard with the AI assistant and share it with the team.", "请排列用 AI 助手创建销售仪表板并分享给团队的步骤。"],
      items: [
        ["เลือกชุดข้อมูล (ยอดขาย) และช่วงวันที่", "Pick the data source (sales) and date range", "选择数据集（销售）和日期范围"],
        ["กดแม่แบบ เช่น \"สรุปยอดขาย\"", "Click a template such as \"Sales summary\"", "点模板，如「销售汇总」"],
        ["พิมพ์สั่งปรับ เช่น \"เพิ่มกราฟรายสาขา\"", "Type a refinement, e.g. \"add a by-branch chart\"", "输入调整指令，如「添加按门店图表」"],
        ["ตั้งชื่อแล้วบันทึกแดชบอร์ด", "Name and save the dashboard", "命名并保存仪表板"],
        ["กดแชร์ให้ทีม", "Share it with the team", "分享给团队"],
      ],
      explain: ["เริ่มจากข้อมูลและแม่แบบ ปรับด้วยคำสั่ง แล้วบันทึกก่อนแชร์ — เปิดครั้งหน้าคำนวณใหม่จากของจริงเสมอ", "Start from data and a template, refine with prompts, save before sharing — it recalculates from live data each time.", "从数据和模板开始，用指令调整，保存后再分享 — 每次打开都按真实数据重新计算。"],
    },
    {
      q: ["มีแดชบอร์ดอยู่แล้ว แล้วพิมพ์ถาม AI ว่า \"สาขาไหนยอดตกมากที่สุดเดือนนี้\" ระบบให้เลือกอะไร", "With a dashboard already open you ask AI \"which branch dropped most this month\". What choice do you get?", "已有仪表板时向 AI 提问「本月哪家门店下降最多」，系统会让你选择什么？"],
      choices: [
        ["ให้ AI ปรับแดชบอร์ดอันนี้ หรือสร้างใหม่", "Have AI adjust this dashboard or create a new one", "让 AI 调整当前仪表板或新建"],
        ["ส่งอีเมลหรือ LINE", "Email or LINE", "发邮件或 LINE"],
        ["ลบแดชบอร์ดเดิมก่อน", "Delete the existing dashboard first", "先删除现有仪表板"],
        ["ไม่มีตัวเลือก AI ตอบเป็นข้อความเท่านั้น", "No choice — AI replies in text only", "没有选择，AI 只回复文字"],
      ],
      answer: 0,
      explain: ["เมื่อมีแดชบอร์ดอยู่แล้ว เลือกได้ว่าจะให้ AI ปรับอันนี้ หรือสร้างอันใหม่", "When a dashboard exists, you choose whether AI adjusts it or builds a new one.", "已有仪表板时，可选择让 AI 调整当前的或新建一个。"],
    },
    {
      q: ["เพื่อนร่วมงานกังวลว่าถาม AI แล้วข้อมูลลูกค้าจะรั่ว ควรตอบอย่างไร", "A colleague worries that asking the AI leaks customer data. What's the right answer?", "同事担心向 AI 提问会泄露顾客资料，应如何回答？"],
      choices: [
        ["AI เห็นทุกอย่าง ห้ามใช้", "AI sees everything — don't use it", "AI 能看到一切，不要使用"],
        ["AI เห็นเฉพาะเบอร์โทร", "AI only sees phone numbers", "AI 只看到电话号码"],
        ["AI ได้แค่ตัวเลขสรุป ไม่ได้รับชื่อ/เบอร์ลูกค้า", "AI only gets summary numbers, not customer names/phones", "AI 只获得汇总数据，不会拿到顾客姓名/电话"],
        ["ขึ้นกับว่าใช้มือถือหรือคอม", "It depends on phone vs computer", "取决于用手机还是电脑"],
      ],
      answer: 2,
      explain: ["ระบบคำนวณจากข้อมูลจริงในเครื่อง แล้วส่งให้ AI แค่ตัวเลขสรุป ไม่ส่งชื่อ/เบอร์ลูกค้า", "Calculations run on real data and only summary numbers go to the AI — no customer names or phones.", "计算基于真实数据，只把汇总数据发给 AI，不发送顾客姓名或电话。"],
    },
  ],
};

// ───────────── แผนค่าคอม (0154) ─────────────
const COMMISSION: QuizBank = {
  "commission-plans": [
    {
      q: ["หัวหน้าตั้งเป้าเดือนนี้ของสาขาไว้ในหน้ายอดขายแล้ว แต่ในแผนค่าคอมยังเลือก “แค่ดู” สาขาทำได้ถึงเป้า ค่าคอมจะเปลี่ยนไหม", "This month's branch target is set on the Sales page, but the commission plan says “View only”. The branch reaches it. Does commission change?", "销售页已设本月门店目标，但佣金计划选择“仅查看”。门店达标后佣金会变吗？"],
      choices: [
        ["ได้เพิ่มอัตโนมัติเมื่อถึงเป้า", "Yes, it goes up automatically", "会自动增加"],
        ["ไม่เปลี่ยน เป้ามีผลเมื่อเลือก “ใช้คิดค่าคอม” และนำชีตไปใช้", "No. The target counts only after choosing “Use” and applying the sheet", "不变，选择“计入佣金”并应用表格后才生效"],
        ["ค่าคอมเป็น 0 จนกว่าจะถึงเป้า", "It is 0 until the target is reached", "达标前为 0"],
      ],
      answer: 1,
      explain: ["ค่าเริ่มต้นคือแสดงเป้าให้เห็นอย่างเดียว คนตั้งค่าคอมเป็นคนเลือกว่าจะเอามาคิดหรือไม่", "By default the target is only shown. Whoever sets the plan decides whether it counts.", "默认仅显示目标，由设置计划的人决定是否计入。"],
    },
    {
      q: ["หัวหน้าทีมควรได้ 10% ของค่าคอม คนขายได้ 90% ตั้งในชีต “ส่วนแบ่ง” อย่างไร", "The team leader should get 10% of the commission and sellers 90%. How do you set it in the Splits sheet?", "组长得佣金 10%、销售员 90%，在「分配」表怎么设？"],
      choices: [
        ["2 แถว: บทบาท “คนขาย” % ของก้อน 90 · บทบาท “หัวหน้า/ซุปฯ” (หรือบุคคลที่ระบุ) % ของก้อน 10", "2 rows: role “Seller” pool % 90 · role “Supervisor” (or a named person) pool % 10", "2 行：角色「销售员」佣金池 90 ·「主管」（或指定人员）佣金池 10"],
        ["1 แถว: คนขาย 100 แล้วให้หัวหน้าไปขอส่วนแบ่งเอง", "1 row: seller 100 and the leader asks for a cut", "1 行：销售员 100，组长自行索取"],
        ["ใส่ 10 ในช่องเป้า", "Put 10 in the target column", "在目标列填 10"],
        ["แก้ในหน้าค่าคอมโดยตรง", "Edit directly on the commission page", "直接在佣金页修改"],
      ],
      answer: 0,
      explain: ["ส่วนแบ่งแบบ % ของก้อนรวมกันต้องไม่เกิน 100% (ไม่ถึง 100% ระบบเตือน) · หน้าค่าคอมเป็นหน้าดู แก้ผ่านชีตเท่านั้น", "Pool-% splits must total ≤ 100% (warned when below) · the commission page is a viewer; edits go through the sheet.", "佣金池比例合计不得超过 100%（不足会提醒）· 佣金页只用于查看，修改须通过表格。"],
    },
    {
      q: ["นำแผนไปใช้แล้วพบว่าตั้งอัตราผิด ต้องการกลับไปใช้แบบเดิมทันที ทำอย่างไร", "After applying, you find a wrong rate and want the previous plan back immediately. What do you do?", "应用后发现费率错了，想立即恢复原计划，怎么做？"],
      choices: [
        ["ลบแผนทิ้งแล้วสร้างใหม่", "Delete the plan and recreate it", "删除计划后重建"],
        ["เปิดรายละเอียดแผน › รุ่นและการเปลี่ยนแปลง › “ย้อนเป็นรุ่นนี้” ที่รุ่นก่อน (หรือ “ย้อนทั้งชุด”)", "Open plan details › Versions & changes › “Restore” on the previous version (or “Revert batch”)", "打开计划详情 › 版本与变更 › 在上一版本点「恢复」（或「整批撤销」）"],
        ["รอให้รอบจบก่อน", "Wait until the period ends", "等周期结束"],
        ["แก้ยอดขายของพนักงาน", "Edit the staff's sales", "修改员工销售额"],
      ],
      answer: 1,
      explain: ["ทุกการเปลี่ยนเป็นรุ่นใหม่ รุ่นเก่าไม่หาย — ย้อน = สร้างรุ่นใหม่ที่เนื้อหาเท่ารุ่นเดิม พร้อมบันทึกว่าใครย้อนเมื่อไร", "Every change is a new version and old ones are kept — restoring creates a new version equal to the old one, logged with who and when.", "每次变更都是新版本，旧版本保留 — 恢复会生成与旧版相同的新版本，并记录操作人和时间。"],
    },
    {
      q: ["อยากให้สาขา 70mai ท่าพระ ขายรวมถึง 300,000 แล้วได้ 2% ตั้งในแท็บเป้าและขั้นอย่างไร", "70mai Tha Phra should earn 2% once the branch total reaches ฿300,000. How do you set it in Targets & tiers?", "70mai 塔帕门店合计达 30 万得 2%，在目标与档位怎么设？"],
      choices: [
        ["นับยอดของ = รวมทั้งสาขา · สาขาที่นับยอด = 70mai ท่าพระ · เป้า 300000 · ขั้น1 ถึง 100 อัตรา 2", "Credit = Branch total · Branches counted = 70mai Tha Phra · target 300000 · tier 1 from 100 rate 2", "计入=门店合计 · 计入门店=70mai 塔帕 · 目标 300000 · 第1档 100 → 2"],
        ["ใส่ 2 ในช่อง “ค่าคอม % (ทั้งแบรนด์)”", "Put 2 in “Commission % (whole brand)”", "在全品牌佣金% 填 2"],
        ["นับยอดของ = รายคน แล้วเป้า 300000", "Credit = each seller with target 300000", "计入=个人，目标 300000"],
        ["ต้องสร้างแผนใหม่ทุกสาขา", "A new plan per branch is required", "每店必须新建计划"],
      ],
      answer: 0,
      explain: ["รวมทั้งสาขา = เป้าแยกทีละสาขาที่เลือก · ถ้าอยากรวมหลายสาขาเป็นเป้าเดียวใช้ “รวมสาขาที่เลือก” · ปุ่ม “ดูตัวอย่างที่กรอกแล้ว” มีแถวแบบนี้ให้ดู", "Branch total = one target per selected branch · to combine several branches into one target use “Selected branches combined” · “Show a filled example” includes this row.", "门店合计=每店一个目标 · 多店合并用“所选门店合计”。"],
    },
    {
      q: ["นำชีตแผนค่าคอมไปใช้ แล้วขึ้นหน้าต่าง “มีค่าคอมที่อาจจ่ายซ้ำ” พร้อมเงินที่จ่ายเกินโดยประมาณ ควรทำอย่างไร", "Applying a commission sheet shows “possible double payment” with an estimated extra amount. What should you do?", "应用佣金表时提示“可能重复计佣”，应怎么做？"],
      choices: [
        ["กดปิดแล้วลองใหม่จนกว่าจะผ่าน", "Close and retry until it passes", "关闭后反复重试"],
        ["อ่านว่าซ้อนกับแผน/กฎไหน ถ้าตั้งใจจ่ายสองทางให้ติ๊ก “ยืนยันว่าจ่ายซ้ำได้ตามตั้งใจ” ถ้าไม่ตั้งใจเลือก “ให้แผนนี้แทนที่รายการที่ซ้ำ” หรือแก้ขอบเขตในชีต", "Read which plan/rule overlaps; tick “I confirm the double payment is intended” if both should pay, otherwise choose “Make this plan replace the overlapping ones” or fix the scope in the sheet", "查看重叠对象：有意则勾选确认，否则选择替代或修改范围"],
        ["ลบแผนเดิมทิ้งทั้งหมด", "Delete all existing plans", "删除所有旧计划"],
        ["ไม่ต้องทำอะไร ระบบจะไม่จ่ายซ้ำเอง", "Nothing — the system never double pays", "无需处理"],
      ],
      answer: 1,
      explain: ["ข้ามแผนจ่ายซ้ำได้จริง (ในแผนเดียวกันเท่านั้นที่เจาะจงสุดชนะ) — ระบบจึงให้ยืนยัน และบันทึกชื่อผู้ยืนยันไว้", "Different plans really can both pay (only within one plan does the most specific line win) — so confirmation is required and recorded.", "跨计划确实会重复计佣 — 需确认并记录。"],
    },
    {
      q: ["อยากให้ R50i ได้ค่าคอม 3% แต่ R60i ได้ 200 บาท/ชิ้น ตั้งในชีตอย่างไร", "R50i should earn 3% but R60i THB 200 per unit. How do you set it in the sheet?", "R50i 佣金 3%，R60i 每件 200 泰铢，表格中怎么设？"],
      choices: [
        ["ใส่ % เดียวในช่อง “ค่าคอม % (ทั้งแบรนด์)”", "One % in “Commission % (whole brand)”", "在“佣金%（全品牌）”填一个 %"],
        ["แท็บ ‘เป้าและขั้น’ 2 แถว: แถวแรก SKU R50i ค่าคอม (แบบง่าย) 3 · แถวสอง SKU R60i ค่าคอม 200 + จ่ายแบบ = บาทต่อชิ้น (เป้า/ขั้นไม่ต้องกรอก)", "‘Targets & tiers’ tab, 2 rows: R50i with Rate (simple) 3 · R60i with Rate 200 + Pay as = THB per unit (no targets/tiers needed)", "“目标与档位”2 行：R50i 简单费率 3 · R60i 费率 200 + 每件金额（无需目标/档位）"],
        ["ตั้งในแท็บส่วนแบ่ง", "Set it in Splits", "在分配中设置"],
        ["ต้องกรอกขั้น 1–4 ทุกแถว", "Tiers 1–4 must be filled on every row", "每行必须填 1–4 档"],
      ],
      answer: 1,
      explain: ["1 แถว = 1 สินค้า/กลุ่มสินค้า · “ค่าคอม (แบบง่าย)” = ได้ทุกบาท/ทุกชิ้นไม่ต้องมีเป้า · ชื่อสินค้าเติมให้เองไว้ตรวจ · สินค้าเยอะใช้ “เพิ่มสินค้าหลายตัว”", "1 row = 1 product/group · “Rate (simple)” pays on every baht/unit without a target · names fill in for checking · many products → “Add many products”.", "每行一个商品/组 · 简单费率无需目标 · 商品多时用批量添加。"],
    },
    {
      q: ["อยากรู้ว่าสินค้า X ในแบรนด์ Anker ใครได้ค่าคอมเท่าไร และขายที่สาขาไหน ทำอย่างไรเร็วที่สุด", "You want to know who earned how much from product X in Anker, and at which branch. Fastest way?", "想知道 Anker 的商品 X 谁获佣多少、在哪个门店售出，最快怎么做？"],
      choices: [
        ["ดาวน์โหลดยอดขายทั้งเดือนแล้วคำนวณเอง", "Download the month's sales and calculate yourself", "下载整月销售自行计算"],
        ["กดการ์ด Anker › มองจาก “สินค้า” › กดสินค้า X — ตารางคนแสดงค่าคอมรายคน (รวมผู้จัดการ/หัวหน้า) และสาขา · กดคน = บรรทัดบิล", "Open the Anker card › view by “Products” › click X — the people table shows each earner (incl. managers/supervisors) and branches · click a person for bill lines", "点 Anker 卡片 › 按“商品”查看 › 点 X — 人员表显示每人佣金（含店长/主管）与门店 · 点人员看单据明细"],
        ["เปิดชีตแผนแล้วดูช่องเป้า", "Open the plan sheet and read the target column", "打开计划表看目标列"],
        ["ถามผู้จัดการสาขา", "Ask the branch manager", "问店长"],
      ],
      answer: 1,
      explain: ["หน้าค่าคอมแบ่งค่าคอมลงบรรทัดบิลด้วยตัวคิดเดียวกับแผน ผลรวมลูกเท่าพ่อเสมอ — เจาะได้ทุกลำดับ แบรนด์ › สาขา › คน › สินค้า › บิล", "The commission page splits commission to bill lines with the same engine as the plan, so children always sum to the parent — drill in any order brand › branch › person › product › bill.", "佣金页用与计划相同的引擎把佣金分摊到单据行，子项合计始终等于上级 — 可按任意顺序钻取。"],
    },
    {
      q: ["ผู้จัดการคนหนึ่งไม่เคยได้รับสิทธิ์อะไรเพิ่ม เขาจะเห็นการ์ด “ค่าคอมที่คาดว่าจะได้ของฉัน” ไหม", "A manager has no extra grants. Will they see the “My expected commission” card?", "一位店长没有额外授权，会看到“我的预计佣金”卡片吗？"],
      choices: [
        ["เห็น เพราะผู้จัดการเห็นค่าคอมอยู่แล้ว", "Yes, managers already see commission", "会，店长本来就能看佣金"],
        ["ไม่เห็น — “ดูค่าคอมของตัวเอง” ปิดเป็นค่าเริ่มต้นทุกตำแหน่ง (รวมเจ้าของ/HQ) ต้องติ๊กให้รายคนที่ ผู้ใช้ & สิทธิ์", "No — “View own commission” is off by default for every role (incl. owner/HQ); grant it per person under Users & permissions", "不会 —“查看本人佣金”所有职位默认关闭（含企业主/总部），需在用户与权限中逐人开启"],
        ["เห็นเฉพาะวันสิ้นเดือน", "Only at month end", "仅月底可见"],
        ["เห็นถ้าขายเกินเป้า", "Only if above target", "超过目标才可见"],
      ],
      answer: 1,
      explain: ["เจ้าของยืนยันให้ปิดเป็นค่าเริ่มต้น — เปิดให้เฉพาะคนที่ต้องการให้เห็นค่าคอมที่คาดว่าจะได้", "The owner chose off-by-default — grant it only to people who should see their expected commission.", "企业主确认默认关闭 — 仅对需要的人开启。"],
    },
  ],
};

export const BANK: QuizBank = {};
for (const b of [BASE, COMMISSION, PRODUCT_PROMO_MORE, STOCK_MORE, TRANSFER_MORE, SALES_MORE]) for (const [k, v] of Object.entries(b)) BANK[k] = [...(BANK[k] ?? []), ...v];
