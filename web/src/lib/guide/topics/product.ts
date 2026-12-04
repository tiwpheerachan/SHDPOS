import type { GuideTopic } from "../types";

// สินค้า & ราคา — แคตตาล็อก · เปิดขาย · ระงับขาย/กันสต๊อก · ตั้งราคา (ตาราง Excel / ราคาช่วงเวลา / นำเข้าไฟล์)
//   หน้า /admin/products (โหมดใช้งานจริง) · ปุ่มแก้ไขทุกอย่างต้องติ๊ก "เปิดโหมดแก้ไข" ก่อน
export const PRODUCT: GuideTopic[] = [
  // ───────────── 1) ค้นหาสินค้า + ดูราคา ─────────────
  {
    id: "product-catalog-tour",
    group: "product",
    title: ["ค้นหาสินค้าและดูราคา", "Find products & check prices", "查找商品与查看价格"],
    summary: ["รู้จักแท็บสินค้า: ตัวเลขสรุป ช่องค้นหา ตัวกรองสถานะ และตารางที่กดดูราคาได้", "Tour the Products tab: summary tiles, search, status filters and the price-ready grid", "认识商品页：汇总、搜索、状态筛选与可点开定价的表格"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 3,
    perm: "product.view",
    steps: [
      {
        title: ["แคตตาล็อกสินค้าทุกแบรนด์", "The all-brand catalog", "全品牌商品目录"],
        body: ["หน้านี้รวมสินค้าทุก SKU จากคลังกลาง (Dataverse) และสินค้าที่อยู่ใน POS แล้ว\nใช้หาสินค้า ดูราคาที่หน้าร้านใช้จริง และเช็กว่าตัวไหนยังขายไม่ได้", "This page lists every SKU from the central catalog (Dataverse) plus items already in POS.\nUse it to find products, see the live store price and spot what can't be sold yet.", "此页汇总中央目录（Dataverse）的全部 SKU 及已进入 POS 的商品。\n可查找商品、查看门店实际售价，并发现尚不能销售的商品。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-main-tabs",
        title: ["2 แท็บหลัก", "Two main tabs", "两个主标签"],
        body: ["\"สินค้า\" = ดูและจัดการรายสินค้า\n\"ตั้งราคา\" = ตั้งราคาหลายรายการแบบตาราง Excel ราคาช่วงเวลา และประวัติราคา", "\"Products\" = browse and manage items.\n\"Pricing\" = Excel-style price sheet, period prices and price history.", "「商品」= 浏览与管理商品\n「定价」= Excel 式批量定价、时段价格与价格历史"],
      },
      {
        target: "prod-catalog-kpi",
        title: ["ตัวเลขสรุปตามตัวกรอง", "Summary for the current filter", "按筛选的汇总"],
        body: ["บอกจำนวน SKU ที่กรองอยู่ ตัวที่อยู่ใน POS/เปิดขาย ตัวที่ยังไม่มีราคา และตัวที่กำลังใช้ราคาโปร\nช่อง \"ยังไม่มีราคา\" เป็นสีเตือน = ควรรีบตั้งราคา เพราะหน้าร้านขายไม่ได้", "Shows filtered SKUs, items in POS / on sale, items with no price and items on promo now.\nA warning-coloured \"no price\" tile means the store can't sell those yet.", "显示筛选后的 SKU、已在 POS/在售、无价格、正在促销的数量。\n「无价格」为警示色 = 门店还无法销售，应尽快定价。"],
      },
      {
        target: "prod-catalog-search",
        title: ["ค้นหาสินค้า", "Search", "搜索商品"],
        body: ["พิมพ์ชื่อ SKU หรือรหัส JST ได้เลย ข้าง ๆ มีตัวเลือกแบรนด์และการเรียง (ขายดีก่อน / ราคา / สต๊อก / ชื่อ)", "Type a name, SKU or JST code. Next to it you can pick a brand and a sort order (best sellers, price, stock, name).", "输入名称、SKU 或 JST 编码。旁边可选品牌和排序（畅销、价格、库存、名称）。"],
      },
      {
        target: "prod-pos-filter",
        title: ["กรองตามสถานะใน POS", "Filter by POS status", "按 POS 状态筛选"],
        body: ["ทั้งหมด · อยู่ใน POS · เปิดขาย · รอตั้งราคา · ยังไม่นำเข้า\nเลือก \"รอตั้งราคา\" หรือ \"ยังไม่นำเข้า\" เพื่อหางานที่ค้างอยู่", "All · In POS · On sale · No price · Not in POS.\nPick \"No price\" or \"Not in POS\" to find pending work.", "全部 · 已在 POS · 在售 · 待定价 · 未导入。\n选「待定价」或「未导入」可找到待处理商品。"],
      },
      {
        target: "prod-cond-filter",
        title: ["กรองตามสภาพสินค้า", "Filter by condition", "按商品状态筛选"],
        body: ["ค่าเริ่มต้นแสดงเฉพาะ \"ของใหม่\" ถ้าต้องการดูตัวโชว์ ของชำรุด หรืออะไหล่ ให้เลือก \"ไม่ใช่ของใหม่\" หรือ \"ทุกสภาพ\"", "By default only \"New\" items show. Choose \"Not new\" or \"Any\" to include display units, defective items or spare parts.", "默认只显示「全新」。要看展示机、损坏品或配件，请选「非全新」或「全部状态」。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["ตารางสินค้า", "The product grid", "商品表格"],
        body: ["ดับเบิลคลิกแถว (หรือปุ่ม \"ตั้งราคา\" ท้ายแถว) = เปิดแผงราคาของสินค้านั้น: ราคาปกติ ราคาโปร กราฟ และขายได้ที่ราคาไหน\nคลิกขวา = เมนูลัด เช่น ดูโปรของสินค้านี้ ตั้งของแถม\nกดหัวคอลัมน์ ▾ เพื่อเรียงหรือกรอง", "Double-click a row (or its \"Price\" button) to open the price panel: list price, promo prices, chart and what sold at which price.\nRight-click = shortcuts such as \"See this product's promotions\" or \"Set up a gift\".\nUse ▾ on a header to sort or filter.", "双击行（或行末「定价」）打开该商品价格面板：标价、促销价、图表与各价位销量。\n右键 = 快捷菜单，如查看此商品促销、设置赠品。\n点表头 ▾ 可排序或筛选。"],
        tip: ["ลากคลุมหลายแถวเพื่อเลือก แล้วใช้ปุ่มด้านบนกับแถวที่เลือกได้ เช่น ตั้งราคาหลายรายการ หรือตรวจและเปิดขาย", "Drag across rows to select several, then use the buttons above on just those rows (bulk pricing, review & enable…).", "拖选多行后，可对所选行使用上方按钮（批量定价、审核上架等）。"],
      },
      {
        target: "prod-bulk-pricing-btn",
        title: ["ตั้งราคาหลายรายการ", "Bulk pricing", "批量定价"],
        body: ["ใช้กับทุกแถวที่กรองอยู่ (หรือแถวที่เลือก) เลือกได้ว่าจะตั้งในหน้าต่าง เปิดในตาราง Excel ดาวน์โหลดไฟล์ หรือนำเข้าไฟล์", "Applies to all filtered rows (or the selected ones). Choose to price in a panel, open the Excel sheet, download a file or import one.", "作用于所有筛选行（或所选行）。可选在面板中定价、打开 Excel 表、下载文件或导入文件。"],
      },
      {
        title: ["เรียบร้อย!", "All set!", "完成！"],
        body: ["ต่อไปลองดูคู่มือ \"นำสินค้าใหม่เข้า POS และเปิดขาย\" หรือ \"ตรวจและเปิดขายหลายรายการ\" เพื่อเคลียร์สินค้าที่ยังขายไม่ได้", "Next, try \"Bring a new product into POS & enable it\" or \"Review & enable many products\" to clear items that can't be sold yet.", "接下来可看「新商品导入 POS 并上架」或「批量审核上架」，处理尚不能销售的商品。"],
      },
    ],
  },

  // ───────────── 2) นำสินค้าใหม่เข้า POS + เปิดขาย (ทีละตัว) ─────────────
  {
    id: "product-enable-new",
    group: "product",
    title: ["นำสินค้าใหม่เข้า POS และเปิดขาย", "Bring a new product into POS & enable it", "新商品导入 POS 并上架"],
    summary: ["สินค้าที่ยังไม่อยู่ใน POS: หาให้เจอ → ตั้งราคาปกติ (ระบบสร้างให้แบบปิดขาย) → ตรวจหมวด/แบรนด์/SN แล้วเปิดขาย → เช็กผล", "Item not in POS yet: find it → set a list price (created off sale) → check category/brand/SN and enable → verify", "未在 POS 的商品：找到 → 设标价（创建为未上架）→ 核对类别/品牌/SN 后上架 → 检查结果"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 6,
    perm: "price.list",
    steps: [
      {
        title: ["ทำไมสินค้าบางตัวขายไม่ได้", "Why some items can't be sold", "为何有些商品不能卖"],
        body: ["หน้าร้านจะเห็นและขายสินค้าได้ต้องครบ 2 ด่าน:\n① อยู่ใน POS และมีราคาปกติ > 0\n② ผ่านการตรวจ (แบรนด์ · หมวดหมู่ · ยืนยันว่าติดตาม SN หรือไม่) แล้วกด \"เปิดขาย\"\nสินค้าที่ยังปิดขาย หน้าขายจะไม่แสดงเลย", "To show up and sell at the till an item must pass 2 gates:\n① be in POS with a list price > 0\n② be reviewed (brand · category · SN tracking decision) and switched \"On sale\".\nOff-sale items don't appear on the sell screen at all.", "门店要能看到并销售商品，需通过 2 关：\n① 已在 POS 且标价 > 0\n② 已审核（品牌 · 类别 · 是否跟踪 SN）并点「上架」。\n未上架商品在收银页面完全不显示。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไขก่อน", "Turn on editing first", "先开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่มตั้งราคา/เปิดขายจึงจะใช้ได้\nปกติระบบล็อกไว้ทุกครั้งที่เปิดหน้าใหม่ กันแก้ราคาผิดโดยไม่ตั้งใจ", "Tick \"Enable editing\" so the price and enable buttons work.\nThe page re-locks every time it's opened, to prevent accidental price changes.", "勾选「开启编辑」后定价/上架按钮才可用。\n每次打开页面都会重新锁定，防止误改价格。"],
        tip: ["ราคาที่ยืนยันแล้วมีผลกับหน้าร้านทันที — แก้เสร็จแล้วติ๊กปิดทุกครั้ง", "Confirmed prices hit the stores immediately — switch it off when you're done.", "确认后的价格立即在门店生效 — 完成后请关闭。"],
      },
      {
        target: "prod-pos-filter",
        title: ["กรอง \"ยังไม่นำเข้า\"", "Filter \"Not in POS\"", "筛选「未导入」"],
        body: ["กด \"ยังไม่นำเข้า\" เพื่อดูเฉพาะ SKU ในคลังกลางที่ยังไม่มีใน POS\n(\"รอตั้งราคา\" = อยู่ใน POS แล้วแต่ราคายังเป็น 0)", "Click \"Not in POS\" to list central-catalog SKUs that aren't in POS yet.\n(\"No price\" = already in POS but the price is still 0.)", "点「未导入」只看中央目录中尚未进入 POS 的 SKU。\n（「待定价」= 已在 POS 但价格仍为 0。）"],
        tip: ["ไม่เห็นตัวโชว์/ของชำรุด? ตัวกรองสภาพตั้งต้นที่ \"ของใหม่\" — เปลี่ยนเป็น \"ทุกสภาพ\"", "Can't see display/damaged units? The condition filter starts at \"New\" — switch to \"Any\".", "看不到展示机/残次品？状况筛选默认「全新」— 改为「全部状态」。"],
      },
      {
        target: "prod-catalog-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["ฝึกค้นหาสินค้า", "Practice: search the product", "练习：搜索商品"],
        body: ["พิมพ์ชื่อรุ่น SKU หรือรหัส JST ลงช่องค้นหา (อย่างน้อย 2 ตัวอักษร) ตารางจะเหลือเฉพาะที่ตรง\nการค้นหาไม่เปลี่ยนข้อมูลใด ๆ ลองได้เต็มที่", "Type a model name, SKU or JST code (at least 2 characters) — the grid narrows to matches.\nSearching changes nothing, so try freely.", "输入型号、SKU 或 JST 编码（至少 2 个字符），表格只显示匹配项。\n搜索不会修改任何数据，可放心尝试。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["เปิดแผงตั้งราคา", "Open the price panel", "打开定价面板"],
        body: ["ดับเบิลคลิกแถว (หรือเลือกแถวแล้วกด Enter / คลิกขวา › \"ดูสินค้านี้\") แผงตั้งราคาจะเปิดด้านขวา\nแถวที่ยังไม่อยู่ใน POS มีป้าย \"ยังไม่อยู่ใน POS — ตั้งราคาปกติแล้วระบบสร้างให้\"", "Double-click the row (or select it and press Enter / right-click › \"View this product\") — the price panel opens on the right.\nRows not in POS are tagged \"Not in POS — set a list price and it's created\".", "双击该行（或选中后按 Enter / 右键 ›「查看此商品」），右侧打开定价面板。\n未在 POS 的行标注「未在 POS — 设标价后自动创建」。"],
      },
      {
        target: "price-dlg-kind",
        title: ["เลือก \"ราคาปกติ (ถาวร)\"", "Choose \"List price (permanent)\"", "选择「标价（长期）」"],
        body: ["สินค้าที่ยังไม่อยู่ใน POS ระบบเลือก \"ราคาปกติ\" ให้เอง เพราะต้องมีราคาปกติก่อนเสมอ\nราคาโปร/ช่วงเวลาตั้งได้หลังมีราคาปกติแล้วเท่านั้น", "For items not in POS the panel starts on \"List price\" — a list price must exist first.\nPromo/period prices can only be set once there's a list price.", "未在 POS 的商品会自动选「标价」，因为必须先有标价。\n有标价后才能设置促销/时段价。"],
      },
      {
        target: "price-dlg-table",
        title: ["กรอกช่อง \"ราคาใหม่ ฿\"", "Fill \"New price\"", "填写「新价」"],
        body: ["ติ๊กแถว SKU ที่จะตั้ง แล้วพิมพ์ราคา (ราคารวม VAT) ในช่องสีม่วง\nดูประกอบจากคอลัมน์ อ้างอิง · ขายจริง 90 วัน · ทุน (GP แสดงใต้ช่องราคา) และคอลัมน์ \"ตรวจ\" จะขึ้น \"จะสร้างสินค้าใน POS ให้ (ยังไม่เปิดขาย)\"", "Tick the SKU row and type the price (VAT included) in the purple cell.\nUse Ref. · Sold 90d · Cost (GP shows under the cell); the \"Check\" column says \"Will be created in POS (not on sale yet)\".", "勾选 SKU 行，在紫色格输入价格（含税）。\n参考「参考价 · 90天实售 · 成本」（毛利显示在价格格下方）；「检查」列会显示「将在 POS 中创建（暂不销售）」。"],
        tip: ["คำเตือนสีส้ม เช่น \"ต่ำกว่าต้นทุน\" \"GP เหลือ …%\" \"ต่ำกว่าอ้างอิง …%\" ยังบันทึกได้ แต่ควรตรวจซ้ำ · สีแดง (ราคา ≤ 0) บันทึกไม่ได้", "Amber warnings like \"Below cost\", \"GP only …%\", \"…% below ref\" still save but deserve a second look · red (price ≤ 0) can't be saved.", "橙色警告如「低于成本」「毛利仅…%」「低于参考…%」仍可保存但应复核 · 红色（价格 ≤ 0）无法保存。"],
      },
      {
        target: "price-dlg-reason",
        action: "input",
        expect: { minLength: 3, example: "สินค้าใหม่ ตั้งราคาครั้งแรก" },
        title: ["ฝึกใส่เหตุผล", "Practice: enter the reason", "练习：填写原因"],
        body: ["ราคาปกติต้องมีเหตุผลอย่างน้อย 3 ตัวอักษร (เก็บในประวัติราคา) พิมพ์เอง หรือกดชิปสำเร็จรูป เช่น \"สินค้าใหม่ ตั้งราคาครั้งแรก\"\nขั้นนี้ยังไม่บันทึกอะไร", "A list price needs a reason of 3+ characters (kept in price history). Type it or tap a preset chip such as \"New product — first price\".\nNothing is saved yet.", "标价需填写至少 3 个字符的原因（记入价格历史）。可自行输入或点预设，如「新品首次定价」。\n此步尚未保存。"],
      },
      {
        target: "price-dlg-review",
        title: ["กด \"ตรวจสอบก่อนบันทึก →\"", "Press \"Review before saving →\"", "点「保存前检查 →」"],
        body: ["ปุ่มนี้กดได้เมื่อมีราคาอย่างน้อย 1 แถวและใส่เหตุผลแล้ว ระบบจะพาไปหน้าสรุปก่อน→หลัง ยังไม่บันทึก", "It becomes clickable once at least one row has a price and the reason is filled. It opens a before → after summary — still not saved.", "至少一行有价格且填写原因后即可点击，打开前后对比摘要 — 仍未保存。"],
        tip: ["ปุ่มเทา? ดูแถบล่าง: \"มีแถวที่ตั้งไม่ได้ — ดูคอลัมน์ตรวจ\" หรือ \"กรอกเหตุผล\"", "Button greyed out? The bottom bar says \"Some rows can't be saved — see Check\" or \"Enter a reason\".", "按钮变灰？底栏会提示「部分行无法保存」或「填写原因」。"],
      },
      {
        target: "price-dlg-confirm",
        title: ["ยืนยันตั้งราคา (ปุ่มที่บันทึกจริง)", "Confirm (the button that saves)", "确认定价（真正保存的按钮）"],
        body: ["อ่านตารางก่อน→หลังและคำเตือน ติ๊ก \"ตรวจแล้ว ถูกต้อง\" แล้วกด \"ยืนยันตั้งราคา\" — ปุ่มนี้คือการบันทึกจริง\nระบบสร้างสินค้าใน POS ให้แบบ \"ยังไม่เปิดขาย\" และแจ้งจำนวนที่สร้าง", "Read the before → after table and warnings, tick \"Checked\", then press \"Confirm\" — this is the real save.\nThe product is created in POS as \"not on sale\" and you're told how many were created.", "查看前后对比和警告，勾选「已确认」后点「确认定价」— 这才是真正保存。\n商品在 POS 中创建为「未上架」，并提示创建数量。"],
        tip: ["ฝึกเฉย ๆ? กด \"กลับไปแก้\" หรือปิดแผงได้เลย ไม่มีอะไรถูกบันทึก", "Just practising? Press \"Back\" or close the panel — nothing is saved.", "只是练习？点「返回」或关闭面板 — 不会保存任何内容。"],
      },
      {
        title: ["เปิดขายสินค้านี้", "Enable the product", "上架商品"],
        body: ["ถ้าแผงขึ้นแถบเหลือง \"สินค้านี้ยังปิดขายอยู่\" กด \"เปิดขายสินค้านี้ →\"\nหรือปิดแผง แล้วคลิกขวาที่แถว › \"ตรวจและเปิดขายสินค้านี้\"\nแผงตรวจจะเปิดขึ้น: เลือกหมวดหมู่ แบรนด์ ยืนยันติดตาม SN ใส่เหตุผล แล้วกด \"เปิดขาย 1 รายการที่พร้อม\"", "If the panel shows the yellow bar \"This product is not on sale yet\", press \"Enable for sale →\".\nOr close the panel and right-click the row › \"Review & enable this product\".\nIn the review panel set category, brand, SN tracking and a reason, then press \"Enable 1 ready\".", "若面板显示黄色「该商品尚未上架」，点「上架此商品 →」。\n或关闭面板，右键该行 ›「审核上架此商品」。\n在审核面板设置类别、品牌、SN 跟踪与原因，点「上架 1 项」。"],
        tip: ["ต้องมีสิทธิ์ \"ตรวจและเปิดขาย\" ด้วย ถ้าไม่เห็นปุ่ม/เมนู ให้ขอสิทธิ์จากผู้ดูแล", "You also need the \"Review & enable\" permission — ask an admin if the button/menu is missing.", "还需要「审核上架」权限 — 若无按钮/菜单请联系管理员。"],
      },
      {
        target: "prod-pos-filter",
        title: ["ตรวจผลในตาราง", "Check the result in the grid", "在表格中检查结果"],
        body: ["กด \"เปิดขาย\" แล้วค้นหาสินค้าเดิม — คอลัมน์ \"สถานะ POS\" ต้องเป็น \"เปิดขาย\" และ \"ราคาขายตอนนี้\" ตรงกับที่ตั้ง\nถ้ายังอยู่ใน \"อยู่ใน POS\" แต่ไม่อยู่ใน \"เปิดขาย\" แปลว่ายังไม่ผ่านขั้นเปิดขาย", "Click \"On sale\" and search the item again — \"POS status\" must read \"On sale\" and \"Selling now\" must match your price.\nIf it's under \"In POS\" but not \"On sale\", the enable step hasn't been done.", "点「在售」并再次搜索 —「POS 状态」应为「在售」，「当前售价」与所设一致。\n若在「已在 POS」但不在「在售」，说明还未完成上架。"],
      },
      {
        title: ["หน้าร้านขายได้แล้ว", "Ready to sell", "门店可以销售了"],
        body: ["สินค้าขึ้นที่หน้าขายภายในไม่กี่นาที (เฉพาะสาขาที่ขายแบรนด์นั้น) ถ้ามีหลายตัวใช้คู่มือ \"ตรวจและเปิดขายหลายรายการ\" จะเร็วกว่า\nอย่าลืมติ๊กปิดโหมดแก้ไข", "The item appears at the till within minutes (in branches that sell that brand). For many items use \"Review & enable many products\" — much faster.\nRemember to switch editing off.", "商品几分钟内出现在收银页（仅限销售该品牌的门店）。数量多时用「批量审核上架」更快。\n别忘了关闭编辑。"],
      },
    ],
  },

  // ───────────── 2b) ตั้งราคาทีละสินค้าด้วยแผงตั้งราคา (ใหม่) ─────────────
  {
    id: "product-set-price",
    group: "product",
    title: ["วิธีตั้งราคาสินค้า (แผงตั้งราคา) ทีละขั้น", "How to set a product price (price panel), step by step", "如何设置商品价格（定价面板）逐步教学"],
    summary: ["ตั้งราคาปกติ (ทันที/ล่วงหน้า) หรือราคาโปรมีวันเริ่ม–จบ · อ่านคำเตือนต้นทุน/GP · ยืนยัน · ย้อนราคาเดิมได้", "Set a list price (now or scheduled) or a dated promo price · read cost/GP warnings · confirm · restore old prices", "设置标价（立即/预设）或带起止日期的促销价 · 查看成本/毛利警告 · 确认 · 可恢复旧价"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 8,
    perm: "price.list",
    steps: [
      {
        title: ["ราคามี 2 แบบ", "Two kinds of price", "两种价格"],
        body: ["ราคาปกติ (ถาวร) = ราคาฐานทุกสาขาจนกว่าจะเปลี่ยน ต้องใส่เหตุผล มีผลทันทีหรือตั้งล่วงหน้าได้\nราคาโปร / ช่วงเวลา = ทับราคาปกติเฉพาะวันที่และสาขาที่เลือก หมดเวลาแล้วกลับราคาปกติเอง\nทุกราคาเป็นราคารวม VAT", "List price (permanent) = the base price everywhere until changed; needs a reason; applies now or on a scheduled date.\nPromo / period price = overrides the list price only for the chosen dates and branches, then reverts by itself.\nAll prices include VAT.", "标价（长期）= 各门店的基础价，直到再次修改；需原因；可立即或预设生效。\n促销/时段价 = 仅在所选日期和门店覆盖标价，到期自动恢复。\n所有价格均含税。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" — ถ้าไม่ติ๊ก แผงตั้งราคาจะดูได้อย่างเดียว ปุ่มราคาปกติ/ราคาโปรเป็นสีเทา", "Tick \"Enable editing\" — otherwise the price panel is read-only and both price buttons are greyed out.", "勾选「开启编辑」— 否则定价面板只读，两种价格按钮均为灰色。"],
      },
      {
        target: "prod-catalog-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["ฝึกค้นหาสินค้าที่จะตั้งราคา", "Practice: find the product", "练习：查找要定价的商品"],
        body: ["พิมพ์ชื่อ/SKU อย่างน้อย 2 ตัวอักษร ตารางจะกรองให้ทันที", "Type at least 2 characters of a name/SKU — the grid filters instantly.", "输入至少 2 个字符的名称/SKU，表格立即筛选。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["ดับเบิลคลิกแถวเพื่อเปิดแผง", "Double-click a row to open the panel", "双击行打开面板"],
        body: ["ดับเบิลคลิก (หรือ Enter / คลิกขวา › \"ตั้งราคาสินค้านี้\") แผงจะรวม SKU ทุกตัวในรุ่นเดียวกันให้ เช่น หลายสี — ตั้งพร้อมกันได้", "Double-click (or Enter / right-click › \"Set this product's price\"). The panel groups every SKU of the same model, e.g. colours — price them together.", "双击（或 Enter / 右键 ›「为此商品定价」）。面板会汇总同一型号的所有 SKU（如不同颜色），可一起定价。"],
      },
      {
        target: "price-dlg-table",
        title: ["อ่านตาราง SKU", "Read the SKU table", "读懂 SKU 表"],
        body: ["ราคาปกติ · ขายตอนนี้ (สีแดง + ชื่อโปร = มีโปรทับอยู่) · อ้างอิง · ขายจริง 90 วัน · ทุน · ราคาใหม่ · เปลี่ยน % · ตรวจ\nติ๊กช่องซ้ายเฉพาะ SKU ที่จะเปลี่ยน — แถวที่ไม่ติ๊กจะไม่ถูกแตะ", "List · Now (red + promo name = a promo is active) · Ref. · Sold 90d · Cost · New price · Change % · Check.\nTick only the SKUs to change — unticked rows are untouched.", "标价 · 当前（红色+促销名=有促销）· 参考 · 90天实售 · 成本 · 新价 · 变动% · 检查。\n只勾选要修改的 SKU — 未勾选的行不受影响。"],
      },
      {
        target: "price-dlg-add",
        action: "input",
        expect: { minLength: 2, example: "dash cam" },
        title: ["ฝึกค้นหาเพิ่ม SKU", "Practice: add another SKU", "练习：添加其他 SKU"],
        body: ["อยากตั้งราคาให้ SKU อื่นพร้อมกัน? พิมพ์ชื่อ/รหัสอย่างน้อย 2 ตัวอักษร แล้วกด \"+ เพิ่ม\" จากรายการที่ขึ้น (สะกดต่างกันเล็กน้อยก็หาเจอ)", "Want to price another SKU at the same time? Type 2+ characters of a name/code and click \"+ Add\" in the results (minor spelling differences are fine).", "想同时为其他 SKU 定价？输入至少 2 个字符，在结果中点「+ 添加」（拼写略有差异也能找到）。"],
      },
      {
        target: "price-dlg-fill",
        title: ["ใส่ราคาให้หลายแถวทีเดียว", "Fill many rows at once", "一次填充多行"],
        body: ["เลือก \"ราคาใหม่\" / \"ลดจากราคาปกติ ฿\" / \"ลดจากราคาปกติ %\" ใส่ตัวเลข เลือกการปัดเศษ แล้วกด \"ใส่\" — ทุกแถวที่ติ๊กได้ราคาทันที\n\"ใช้ราคาอ้างอิง\" = เติมราคาอ้างอิงให้ทุกแถวที่ติ๊ก · \"ล้าง\" = ลบที่กรอก", "Pick \"New price\" / \"Minus from list\" / \"Minus % from list\", type a number, choose rounding and press \"Apply\" — every ticked row is filled.\n\"Use reference\" fills reference prices · \"Clear\" wipes what you typed.", "选择「新价」/「从标价减额」/「从标价减 %」，输入数值并选取整方式，点「应用」— 所有勾选行立即填入。\n「用参考价」填入参考价 ·「清除」清空已填。"],
      },
      {
        title: ["อ่านคอลัมน์ \"ตรวจ\" ทุกครั้ง", "Always read the \"Check\" column", "务必查看「检查」列"],
        body: ["สีแดง (บันทึกไม่ได้): ราคาต้อง > 0 · ราคาโปรแต่ยังไม่มีราคาปกติ\nสีส้ม (บันทึกได้ แต่ควรทบทวน): ต่ำกว่าต้นทุน · GP เหลือต่ำกว่า 5% · ต่ำกว่าราคาอ้างอิงเกิน 20% · เปลี่ยนเกิน 30% จากเดิม · ราคาโปรสูงกว่าราคาปกติ · เท่าราคาเดิม (จะไม่เปลี่ยน)", "Red (can't save): price must be > 0 · promo price with no list price.\nAmber (saves, but review): below cost · GP under 5% · over 20% below reference · over 30% change · promo above list · same as current (no change).", "红色（无法保存）：价格须 > 0 · 无标价却设促销价。\n橙色（可保存但需复核）：低于成本 · 毛利低于 5% · 低于参考价超 20% · 变动超 30% · 促销价高于标价 · 与原价相同（不会变更）。"],
        tip: ["GP คิดจากราคาก่อน VAT (ราคา ÷ 1.07) เทียบต้นทุน — ถ้าไม่เห็นคอลัมน์ทุน แปลว่าไม่มีสิทธิ์ดูต้นทุน", "GP uses the pre-VAT price (price ÷ 1.07) vs cost — no Cost column means you lack the cost permission.", "毛利按税前价（价格 ÷ 1.07）与成本计算 — 看不到成本列说明没有查看成本的权限。"],
      },
      {
        target: "price-dlg-kind",
        title: ["เลือกแบบราคา", "Choose the price kind", "选择价格类型"],
        body: ["\"ราคาปกติ (ถาวร)\" → ต้องใส่เหตุผล + เลือกเวลามีผล\n\"ราคาโปร / ช่วงเวลา\" → ต้องใส่ชื่อ วันที่ และสาขา\nสลับไปมาได้ ราคาที่กรอกในตารางไม่หาย", "\"List price (permanent)\" → needs a reason + when it applies.\n\"Promo / period\" → needs a name, dates and branches.\nYou can switch; typed prices stay.", "「标价（长期）」→ 需原因 + 生效时间。\n「促销/时段价」→ 需名称、日期和门店。\n可来回切换，已填价格不丢失。"],
      },
      {
        target: "price-dlg-when",
        title: ["ราคาปกติ: ทันที หรือ ตั้งล่วงหน้า", "List price: now or scheduled", "标价：立即或预设"],
        body: ["\"ทันที\" = ทุกสาขาใช้ราคาใหม่หลังยืนยัน\n\"ตั้งล่วงหน้า\" = เลือกวัน+เวลาในอนาคต (ปุ่มลัด พรุ่งนี้ / ต้นเดือนหน้า) หน้าร้านเปลี่ยนเองเมื่อถึงเวลา และยกเลิกได้ก่อนถึงเวลาจากกล่อง \"ราคาปกติที่ตั้งล่วงหน้า\"", "\"Now\" = all branches switch right after confirming.\n\"Schedule\" = pick a future date + time (shortcuts: Tomorrow / 1st next month); POS switches by itself and you can cancel before then from \"Scheduled list prices\".", "「立即」= 确认后所有门店立即使用新价。\n「预设」= 选择未来日期+时间（快捷：明天/下月 1 日），到时自动切换，生效前可在「预设标价」中取消。"],
        tip: ["ราคาล่วงหน้าที่รอใช้จะแสดงเป็นตัวสีฟ้า \"→ ราคา · วันเวลา\" ใต้ราคาปกติในตาราง", "Pending scheduled prices show in blue \"→ price · date\" under the list price in the table.", "待生效的预设价以蓝色「→ 价格 · 时间」显示在标价下方。"],
      },
      {
        target: "price-dlg-reason",
        action: "input",
        expect: { minLength: 3, example: "ปรับตามราคาแบรนด์" },
        title: ["ฝึกใส่เหตุผลการเปลี่ยนราคา", "Practice: reason for the change", "练习：改价原因"],
        body: ["พิมพ์อย่างน้อย 3 ตัวอักษร หรือกดชิป เช่น \"ปรับตามราคาแบรนด์\" \"ปรับลดเพื่อระบายสต๊อก\" (ชิปจะรวมเหตุผลที่เคยใช้ของ SKU นี้ด้วย)", "Type 3+ characters or tap a chip such as \"Brand price update\" or \"Lower to clear stock\" (chips include reasons used before on these SKUs).", "输入至少 3 个字符或点选预设，如「品牌调价」「降价清库存」（预设包含这些 SKU 以往用过的原因）。"],
      },
      {
        title: ["ถ้าเป็นราคาโปร: กรอก 4 อย่าง", "For a promo price: 4 things", "促销价：填写 4 项"],
        body: ["① ชื่อราคา (เห็นในรายงาน/หน้าร้าน) + ประเภท (ประจำเดือน · เปิดตัว · เคลียร์สต๊อก · อีเวนต์ · สมาชิก · อื่น ๆ)\n② ช่วงเวลา — ปุ่มลัด ถึงสิ้นเดือน / 7 วัน / 30 วัน / เดือนหน้า\n③ สาขา — ทุกสาขา หรือเลือก (ปุ่ม \"ที่ขายแบรนด์นี้\" เลือกให้เร็ว)\n④ ถ้ามีกล่องเหลือง \"มีราคาโปรอื่นทับช่วงเวลานี้\" อ่านว่าราคาไหนจะชนะ", "① Price name (seen in reports/POS) + type (Monthly · Launch · Clearance · Event · Member · Other).\n② Period — shortcuts To month end / 7 days / 30 days / Next month.\n③ Branches — all, or choose (\"Selling this brand\" picks quickly).\n④ If the yellow box \"Overlaps with other promos\" appears, read which price wins.", "① 价格名称（报表/门店可见）+ 类型（月度·上市·清仓·活动·会员·其他）。\n② 时段 — 快捷：至月底 / 7 天 / 30 天 / 下月。\n③ 门店 — 全部或选择（「售此品牌」快速选择）。\n④ 若出现黄色「与其他促销时间重叠」，看清哪个价格优先。"],
        tip: ["กติกาทับกัน: ราย SKU > รายหมวด > รายแบรนด์ · ระดับเดียวกัน โปรที่เริ่มทีหลังชนะ", "Overlap rule: SKU > category > brand · same level: the later start wins.", "重叠规则：SKU > 类别 > 品牌 · 同级时后开始者优先。"],
      },
      {
        target: "price-dlg-review",
        title: ["ตรวจสอบก่อนบันทึก", "Review before saving", "保存前检查"],
        body: ["กด \"ตรวจสอบก่อนบันทึก →\" ระบบสรุปให้อ่านเป็นประโยค เช่น \"เปลี่ยนราคาปกติ 2 SKU — มีผลทุกสาขาทันที\" พร้อมตารางก่อน→หลัง", "Press \"Review before saving →\". You get a plain summary, e.g. \"Change the list price of 2 SKU — live in all branches now\", with a before → after table.", "点「保存前检查 →」，系统以句子总结（如「修改 2 个 SKU 标价 — 立即生效」）并附前后对比表。"],
      },
      {
        target: "price-dlg-confirm",
        title: ["ติ๊กยืนยัน แล้ว \"ยืนยันตั้งราคา\"", "Tick, then \"Confirm\"", "勾选后点「确认定价」"],
        body: ["ตรวจราคาเดิม → ใหม่ และคำเตือนอีกครั้ง ติ๊ก \"ตรวจแล้ว ถูกต้อง\" แล้วกด \"ยืนยันตั้งราคา\" — ปุ่มนี้บันทึกจริง ทุกการเปลี่ยนเก็บประวัติว่าใคร เมื่อไร เหตุผลอะไร", "Check before → new and the warnings once more, tick \"Checked\", then press \"Confirm\" — this really saves. Every change logs who, when and why.", "再次核对原价→新价及警告，勾选「已确认」后点「确认定价」— 这一步真正保存。每次修改都会记录操作人、时间和原因。"],
        tip: ["\"กลับไปแก้\" = กลับหน้ากรอกโดยไม่บันทึก", "\"Back\" returns to the form without saving.", "「返回」= 不保存回到填写页。"],
      },
      {
        target: "price-dlg-tabs",
        title: ["ประวัติ & เทมเพลต", "History & templates", "历史与模板"],
        body: ["แท็บ \"ประวัติ & เทมเพลต\": ดูทุกครั้งที่ราคาเปลี่ยน กด \"นำ … กลับมา\" เพื่อเติมราคาเดิมกลับเข้าฟอร์ม (ยังต้องยืนยันอีกครั้ง)\nโปรที่เคยใช้กด \"ใช้อีกครั้ง\" ได้ — ระบบกรอกชื่อ/ประเภท/วิธีลด/สาขาให้ เริ่มวันนี้ ระยะเท่าเดิม", "\"History & templates\": every price change is listed; \"Restore …\" puts an old price back into the form (you still confirm).\nPast promos have \"Use again\" — name/type/discount/branches are filled, starting today for the same length.", "「历史与模板」：列出每次价格变更，点「恢复…」把旧价填回表单（仍需确认）。\n以往促销可点「再次使用」— 自动填写名称/类型/折扣/门店，从今天开始、时长相同。"],
      },
      {
        title: ["ตรวจผลที่ตารางและหน้าร้าน", "Verify in the grid and at the till", "在表格和门店验证"],
        body: ["คอลัมน์ \"ราคาขายตอนนี้\" ในตารางสินค้าต้องเป็นราคาใหม่ (ถ้าเป็นราคาโปรจะเห็นชื่อโปรในคอลัมน์ \"ชื่อโปร\")\nที่หน้าขาย ราคาโปรแสดงเป็นตัวแดงพร้อมราคาปกติขีดฆ่า หน้าร้านอัปเดตสมุดราคาทุก ~5 นาที และเซิร์ฟเวอร์ตรวจราคาซ้ำตอนชำระทุกบิล\nเสร็จแล้วปิดโหมดแก้ไข", "\"Selling now\" in the product grid should show the new price (promo prices also show in \"Promo\").\nAt the till a promo price is red with the list price struck through. Stores refresh prices every ~5 minutes and the server re-checks every bill at payment.\nSwitch editing off when done.", "商品表的「当前售价」应显示新价（促销价会在「促销」列显示名称）。\n收银页促销价为红色并划掉标价。门店约每 5 分钟刷新价格，付款时服务器复核每张账单。\n完成后关闭编辑。"],
      },
    ],
  },

  // ───────────── 2c) ตั้งราคาสินค้าใหม่ครบวงจร (ใหม่) ─────────────
  {
    id: "product-price-full-cycle",
    group: "product",
    title: ["ตั้งราคาสินค้าใหม่ครบวงจร: ราคา → เปิดขาย → ตรวจที่หน้าร้าน", "New product end to end: price → enable → check at the till", "新品全流程：定价 → 上架 → 门店核对"],
    summary: ["ทำครบในรอบเดียวจนหน้าร้านขายได้จริง และรู้วิธีไล่หาสาเหตุเมื่อหน้าร้านยังไม่เห็นสินค้า/ราคา", "Do it all in one pass until the till can really sell it, and know how to troubleshoot when the till doesn't show it", "一次完成直到门店真正可售，并学会排查门店看不到商品/价格的原因"],
    pages: ["/admin/products", "/pos/sell"],
    start: "/admin/products?tab=products",
    minutes: 10,
    perm: "price.list",
    steps: [
      {
        title: ["3 ช่วงของงานนี้", "The 3 phases", "三个阶段"],
        body: ["① ตั้งราคาปกติ (ระบบสร้างสินค้าใน POS แบบปิดขาย)\n② ตรวจแล้วเปิดขาย (หมวด · แบรนด์ · SN)\n③ ตรวจที่หน้าร้าน: ค้นหาเจอ ราคาตรง ใส่ตะกร้าได้\nข้ามช่วงไหน หน้าร้านก็ยังขายไม่ได้", "① Set the list price (POS creates the item, off sale)\n② Review and enable (category · brand · SN)\n③ Check at the till: findable, right price, can be added to a cart.\nSkip any phase and the store still can't sell it.", "① 设标价（系统在 POS 创建，未上架）\n② 审核并上架（类别 · 品牌 · SN）\n③ 门店核对：能搜到、价格正确、能加入购物车。\n跳过任一阶段，门店都无法销售。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["① เปิดโหมดแก้ไข", "① Turn on editing", "① 开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" (ต้องมีสิทธิ์ตั้งราคาปกติ และ \"ตรวจและเปิดขาย\")", "Tick \"Enable editing\" (you need list-price and \"Review & enable\" permissions).", "勾选「开启编辑」（需要标价和「审核上架」权限）。"],
      },
      {
        target: "prod-catalog-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["① ฝึกค้นหาสินค้าใหม่", "① Practice: search the new item", "① 练习：搜索新品"],
        body: ["พิมพ์ชื่อหรือ SKU ของสินค้าใหม่ แล้วดูคอลัมน์ \"สถานะ POS\" ว่าเป็น \"ยังไม่นำเข้า\" หรือ \"ปิดขาย/รอตรวจ\"", "Type the new item's name or SKU and look at \"POS status\": \"Not in POS\" or \"Off/pending\".", "输入新品名称或 SKU，查看「POS 状态」是「未导入」还是「未上架」。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["① เปิดแผงตั้งราคา", "① Open the price panel", "① 打开定价面板"],
        body: ["ดับเบิลคลิกแถวสินค้า แผงตั้งราคาเปิดด้านขวา", "Double-click the product row; the price panel opens on the right.", "双击商品行，右侧打开定价面板。"],
      },
      {
        target: "price-dlg-table",
        title: ["① กรอกราคาใหม่", "① Type the new price", "① 输入新价"],
        body: ["อยู่ที่ \"ราคาปกติ (ถาวร)\" ติ๊ก SKU แล้วกรอกช่อง \"ราคาใหม่ ฿\" (รวม VAT) ดูคอลัมน์ \"ตรวจ\" ว่าไม่มีสีแดง", "On \"List price (permanent)\", tick the SKU and type in \"New price\" (VAT incl.). Make sure \"Check\" shows nothing red.", "在「标价（长期）」下勾选 SKU，填写「新价」（含税），确认「检查」列没有红色。"],
      },
      {
        target: "price-dlg-reason",
        action: "input",
        expect: { minLength: 3, example: "สินค้าใหม่ ตั้งราคาครั้งแรก" },
        title: ["① ฝึกใส่เหตุผล", "① Practice: the reason", "① 练习：原因"],
        body: ["พิมพ์เหตุผลอย่างน้อย 3 ตัวอักษร เช่น \"สินค้าใหม่ ตั้งราคาครั้งแรก\" แล้วกด \"ตรวจสอบก่อนบันทึก →\" ติ๊กยืนยัน และกด \"ยืนยันตั้งราคา\" เพื่อบันทึกจริง", "Type a reason of 3+ characters such as \"New product — first price\", then press \"Review before saving →\", tick and press \"Confirm\" to really save.", "输入至少 3 个字符的原因，如「新品首次定价」，再点「保存前检查 →」，勾选后点「确认定价」真正保存。"],
        tip: ["ถึงตรงนี้สินค้าอยู่ใน POS แล้วแต่ \"ยังไม่เปิดขาย\" — หน้าร้านยังไม่เห็น", "At this point the item is in POS but \"not on sale\" — the till can't see it yet.", "此时商品已在 POS，但「未上架」— 门店仍看不到。"],
      },
      {
        title: ["② เข้าแผงตรวจและเปิดขาย", "② Open the review panel", "② 打开审核上架面板"],
        body: ["กด \"เปิดขายสินค้านี้ →\" บนแถบเหลืองในแผง หรือปิดแผงแล้วคลิกขวาที่แถว › \"ตรวจและเปิดขายสินค้านี้\"\nทางลัด: ปุ่ม \"ตรวจและเปิดขาย\" ใช้กับสินค้าที่ยังไม่อยู่ใน POS ได้ด้วย — ระบบถามยืนยันแล้วเพิ่มเข้า POS (ปิดขาย) ให้ก่อน และตั้งราคาในแผงตรวจได้เลย", "Press \"Enable for sale →\" on the yellow bar, or close the panel and right-click the row › \"Review & enable this product\".\nShortcut: \"Review & enable\" also works on items not in POS — after a confirmation it adds them (off sale) and you can price them right in the review panel.", "点面板黄色条上的「上架此商品 →」，或关闭面板后右键 ›「审核上架此商品」。\n捷径：「审核上架」也适用于未导入的商品 — 确认后先加入 POS（未上架），并可在审核面板中直接定价。"],
      },
      {
        target: "prod-activate-table",
        title: ["② ตรวจหมวด แบรนด์ SN ราคา", "② Check category, brand, SN, price", "② 核对类别、品牌、SN、价格"],
        body: ["ช่องขอบแดง = ยังขาด · ✦ = ค่าที่ระบบแนะนำ (หมวดเดาจากชื่อ · SN ตามหมวด · ราคาจากอ้างอิง/ขายจริงเฉลี่ย)\nปุ่ม \"ติดตาม/ไม่ติดตาม\" SN: เครื่องที่มีเลขเครื่องควรติดตาม — หน้าร้านจะต้องสแกน SN ทุกชิ้นตอนขาย", "Red border = missing · ✦ = suggested (category from the name · SN by category · price from reference/avg sold).\nThe SN \"Track / No\" button: devices with a serial number should be tracked — the till must then scan an SN for every unit sold.", "红框 = 缺失 · ✦ = 系统建议（类别按名称 · SN 按类别 · 价格取参考/实售均价）。\nSN「跟踪/不跟踪」：有序列号的设备应跟踪 — 门店销售时须逐件扫描 SN。"],
      },
      {
        target: "prod-activate-submit",
        action: "input",
        expect: { minLength: 3, example: "เปิดขายสินค้าใหม่ ธ.ค." },
        title: ["② ฝึกใส่เหตุผลแล้วเปิดขาย", "② Practice: reason, then enable", "② 练习：填原因后上架"],
        body: ["ช่องเหตุผลต้องมีอย่างน้อย 3 ตัวอักษร เลือก \"เปิดขายทันที\" แล้วกดปุ่มม่วง \"เปิดขาย 1 รายการที่พร้อม\" — ปุ่มนี้คือขั้นที่บันทึกจริง", "The reason needs 3+ characters. Choose \"Enable now\" and press the purple \"Enable 1 ready\" — that button is the real save.", "原因至少 3 个字符。选「立即上架」后点紫色「上架 1 项」— 该按钮才是真正保存。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["② ตรวจในตารางสินค้า", "② Check in the product grid", "② 在商品表中检查"],
        body: ["สถานะ POS ต้องเป็น \"เปิดขาย\" · \"ราคาหลัก\" และ \"ราคาขายตอนนี้\" ต้องตรงกับที่ตั้ง (ถ้าต่างกัน = มีราคาโปรทับอยู่ ดูคอลัมน์ \"ชื่อโปร\")", "POS status must be \"On sale\" · \"List price\" and \"Selling now\" should match (if they differ, a promo is active — see \"Promo\").", "POS 状态应为「在售」·「标价」与「当前售价」应一致（不同则有促销覆盖，看「促销」列）。"],
      },
      {
        path: "/pos/sell",
        target: "pos-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["③ ฝึกค้นหาที่หน้าขาย", "③ Practice: search at the till", "③ 练习：在收银页搜索"],
        body: ["พิมพ์ชื่อหรือ SKU ของสินค้าใหม่ในช่องค้นหาของหน้าขาย — แค่ค้นหายังไม่สร้างบิล", "Type the new item's name or SKU in the till's search box — searching doesn't create a bill.", "在收银页搜索框输入新品名称或 SKU — 搜索不会生成账单。"],
        tip: ["หน้าขายแสดงเฉพาะสินค้าของแบรนด์ที่สาขานี้ขาย — ต้องเลือกสาขาให้ถูกก่อน", "The till only lists brands this branch sells — make sure the right branch is selected.", "收银页只显示本店销售的品牌 — 请先选对门店。"],
      },
      {
        target: "pos-products",
        title: ["③ ดูราคาบนการ์ดสินค้า", "③ Check the price on the card", "③ 查看商品卡价格"],
        body: ["ราคาปกติแสดงตัวดำ · ราคาโปรแสดงตัวแดงพร้อมราคาปกติขีดฆ่า (ชี้ค้างดูชื่อโปรและวันหมด)\nป้าย \"ระงับขาย\" = ถูกระงับที่สาขานี้ ใส่ตะกร้าไม่ได้", "List prices are black · promo prices are red with the list price struck through (hover for promo name and end date).\nA \"Blocked\" badge = blocked at this branch, can't be added.", "标价为黑色 · 促销价为红色并划掉标价（悬停查看促销名与结束日）。\n「停售」标签 = 本店停售，无法加入购物车。"],
      },
      {
        title: ["③ หน้าร้านยังไม่เห็น/ราคาไม่ตรง ไล่ตามนี้", "③ Till doesn't show it / wrong price? Check this", "③ 门店看不到/价格不对？依次排查"],
        body: ["1. สถานะ POS เป็น \"เปิดขาย\" แล้วหรือยัง\n2. สาขานี้ขายแบรนด์นั้นไหม (ตั้งแบรนด์ของสาขาในข้อมูลสาขา)\n3. ราคาเพิ่งเปลี่ยน? หน้าร้านอัปเดตทุก ~5 นาที — รอหรือรีเฟรชหน้า\n4. ราคาต่างจากที่ตั้ง? อาจมีราคาโปรทับ (ดู \"ชื่อโปร\" / ราคาช่วงเวลา) หรือถูกระงับขาย\nถ้าราคาเปลี่ยนระหว่างกดชำระ เซิร์ฟเวอร์จะแจ้ง หน้าร้านโหลดราคาใหม่และปรับตะกร้าให้", "1. Is POS status \"On sale\"?\n2. Does this branch sell that brand (branch brand settings)?\n3. Just changed? The till refreshes every ~5 minutes — wait or reload.\n4. Different price? A promo may override it (see \"Promo\" / period prices) or it may be blocked.\nIf a price changes during checkout the server flags it, the till reloads prices and updates the cart.", "1. POS 状态是否「在售」？\n2. 本店是否销售该品牌（门店品牌设置）？\n3. 刚改价？门店约每 5 分钟刷新 — 等待或刷新页面。\n4. 价格不同？可能有促销覆盖（看「促销」/时段价）或已停售。\n结账时价格变动，服务器会提示，门店自动重新加载价格并更新购物车。"],
      },
      {
        title: ["ครบวงจรแล้ว", "Full cycle complete", "全流程完成"],
        body: ["กลับไปหลังบ้านแล้วติ๊กปิดโหมดแก้ไข ถ้าต้องการโปรต่อ ใช้คู่มือ \"ตั้งราคาช่วงเวลา / ราคาโปร\" หรือ \"สร้างโปร\"", "Go back to the back office and switch editing off. For a promo next, see \"Period prices / promo prices\" or \"Create a promo\".", "回到后台关闭编辑。如需促销，请看「时段价格/促销价」或「新建促销」。"],
      },
    ],
  },

  // ───────────── 3) ตรวจและเปิดขายหลายรายการ ─────────────
  {
    id: "product-bulk-activate",
    group: "product",
    title: ["ตรวจและเปิดขายหลายรายการ", "Review & enable many products", "批量审核上架"],
    summary: ["เปิดขายทีละหลายสิบตัว: ระบบเติมหมวด/SN/ราคาแนะนำให้ ตรวจ แก้เฉพาะที่ผิด แล้วกดเดียวจบ", "Enable dozens at once: category, SN and price are suggested — fix only what's wrong and go", "一次上架多个：系统建议类别/SN/价格，只改错的，一键完成"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 7,
    perm: "product.bulk_activate",
    steps: [
      {
        title: ["เงื่อนไขเปิดขาย", "What enabling requires", "上架条件"],
        body: ["ทุกตัวต้องมีครบ: ราคา > 0 · แบรนด์ · หมวดหมู่ · ตัดสินใจว่าติดตาม SN หรือไม่ (เซิร์ฟเวอร์ตรวจซ้ำ)\nแผงนี้เติมค่าแนะนำให้ก่อน เราตรวจและแก้เฉพาะที่ผิด", "Each item needs: price > 0 · brand · category · an SN-tracking decision (the server re-checks).\nThe panel pre-fills suggestions; you check and fix only what's wrong.", "每个商品须具备：价格 > 0 · 品牌 · 类别 · 是否跟踪 SN（服务器复核）。\n面板先填入建议值，你只需核对并修正错误。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่ม \"ตรวจและเปิดขาย\" จะปรากฏบนแถบเครื่องมือ", "Tick \"Enable editing\" — the \"Review & enable\" button appears in the toolbar.", "勾选「开启编辑」，工具栏会出现「审核上架」按钮。"],
      },
      {
        target: "prod-pos-filter",
        title: ["เลือกกลุ่มสถานะ", "Pick a status group", "选择状态范围"],
        body: ["\"อยู่ใน POS\" หรือ \"รอตั้งราคา\" = สินค้าที่อยู่ในระบบแล้ว · \"ยังไม่นำเข้า\" ก็ใช้ได้ ระบบจะถามยืนยันแล้วเพิ่มเข้า POS (ปิดขาย) ให้ก่อน\nสินค้าที่เปิดขายอยู่แล้วจะถูกข้ามเอง", "\"In POS\" or \"No price\" = items already in the system · \"Not in POS\" works too — after a confirmation they're added to POS (off sale) first.\nItems already on sale are skipped automatically.", "「已在 POS」或「待定价」= 已在系统的商品 ·「未导入」也可以 — 确认后先加入 POS（未上架）。\n已在售的商品会自动跳过。"],
      },
      {
        target: "prod-catalog-search",
        action: "input",
        expect: { minLength: 2, example: "dreame" },
        title: ["ฝึกกรองด้วยคำค้น", "Practice: narrow with a search", "练习：用搜索缩小范围"],
        body: ["พิมพ์ชื่อแบรนด์/รุ่นเพื่อให้เหลือเฉพาะกลุ่มที่ต้องการ (หรือใช้ช่องเลือกแบรนด์ข้าง ๆ)", "Type a brand/model to narrow to the group you want (or use the brand dropdown beside it).", "输入品牌/型号缩小到所需范围（或用旁边的品牌下拉）。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["เลือกแถว (หรือไม่เลือก)", "Select rows (or not)", "选择行（或不选）"],
        body: ["ไม่เลือกแถว = ใช้ทุกแถวที่กรองอยู่ · ลากคลุมแถว/Shift+ลูกศร = ใช้เฉพาะที่เลือก (ครั้งละไม่เกิน 2,000 รายการที่ยังปิดขาย)\nคลิกขวาที่แถว › \"ตรวจและเปิดขาย — N แถวที่เลือก\" ก็ได้", "No selection = every filtered row · drag/Shift+arrows = only those rows (up to 2,000 off-sale items per run).\nOr right-click › \"Review & enable N selected rows\".", "不选 = 所有筛选行 · 拖选/Shift+方向键 = 仅所选（每次最多 2,000 个未上架商品）。\n也可右键 ›「审核上架选中 N 行」。"],
      },
      {
        target: "prod-bulk-activate-btn",
        action: "click",
        title: ["กด \"ตรวจและเปิดขาย\"", "Click \"Review & enable\"", "点击「审核上架」"],
        body: ["แผงตรวจจะเปิดด้านขวา (ลากขอบเพื่อขยายได้) พร้อมรายการทั้งหมดที่ยังปิดขาย", "The review panel opens on the right (drag its edge to widen) listing every off-sale item.", "右侧打开审核面板（可拖动边缘加宽），列出所有未上架商品。"],
      },
      {
        target: "prod-activate-table",
        title: ["ตรวจค่าแนะนำ ✦", "Check the ✦ suggestions", "核对 ✦ 建议值"],
        body: ["หมวด ✦ = เดาจากชื่อสินค้า (เช่น มีคำว่า กล้องติดรถ → กล้องติดรถยนต์)\nSN ✦ = ตามหมวด: กล้องติดรถยนต์ · เครื่องทำความสะอาด · หูฟัง/ลำโพง · พาวเวอร์แบงค์/ชาร์จ แนะนำให้ติดตาม\nราคา ✦อ้างอิง / ✦เฉลี่ย = ราคาอ้างอิง หรือราคาขายจริงเฉลี่ย 90 วัน (เฉพาะตัวที่ราคายังเป็น 0)", "Category ✦ = guessed from the name (e.g. \"dash cam\" → Car cameras).\nSN ✦ = by category: car cameras · cleaning devices · audio · power banks/chargers are suggested for tracking.\nPrice ✦ref / ✦avg = reference price or 90-day average sold price (only for items still at 0).", "类别 ✦ = 按名称推断（如含「行车记录仪」→ 行车记录仪类）。\nSN ✦ = 按类别：行车记录仪、清洁设备、耳机/音箱、充电宝/充电器建议跟踪。\n价格 ✦参考/✦均价 = 参考价或 90 天实售均价（仅限价格仍为 0 的商品）。"],
        tip: ["ค่าแนะนำเป็นแค่จุดเริ่ม — ราคาเฉลี่ยอาจรวมช่วงลดราคามาด้วย ตรวจก่อนทุกครั้ง", "Suggestions are just a start — an average may include discounted periods. Always check.", "建议值只是起点 — 均价可能包含打折期，务必核对。"],
      },
      {
        target: "prod-activate-setall",
        title: ["ตั้งทีเดียวทุกแถวที่ติ๊ก", "Set all ticked rows at once", "批量设置勾选行"],
        body: ["เลือก หมวดหมู่… / ติดตาม SN… (ตามหมวด · ติดตามทุกตัว · ไม่ติดตามทุกตัว) / แบรนด์… / ราคา… (ใช้ราคาอ้างอิง · ใช้ราคาขายจริงเฉลี่ย 90 วัน) ระบบใส่ให้ทุกแถวที่ติ๊กอยู่ทันที", "Pick Category… / Serial tracking… (by category · track all · none) / Brand… / Price… (reference · 90-day avg) and it's applied to every ticked row.", "选择 类别… / SN 跟踪…（按类别 · 全部跟踪 · 全不跟踪）/ 品牌… / 价格…（参考价 · 90 天均价），立即应用于所有勾选行。"],
        tip: ["ติ๊กออกแถวที่ไม่ใช่กลุ่มเดียวกันก่อนใช้ \"ตั้งทีเดียว\" ไม่งั้นค่าจะไปทับทุกแถว", "Untick rows that don't belong before using bulk set, or they get overwritten too.", "批量设置前先取消不同类的行，否则也会被覆盖。"],
      },
      {
        target: "prod-activate-filter",
        title: ["เก็บตกตัวที่ยังขาด", "Mop up what's missing", "补齐缺失项"],
        body: ["กด \"ยังขาดข้อมูล\" เพื่อดูเฉพาะแถวที่สถานะแดง \"ขาด ราคา · แบรนด์ · หมวด\" แล้วแก้ทีละแถว จนตัวเลข \"พร้อมเปิด\" ครบ", "Click \"Missing info\" to see only rows marked red \"missing price · brand · category\", fix them, until \"Ready\" covers everything.", "点「缺信息」只看标红「缺 价格·品牌·类别」的行，逐一修正，直到「就绪」全部覆盖。"],
      },
      {
        target: "prod-activate-submit",
        action: "input",
        expect: { minLength: 3, example: "เปิดขายล็อตใหม่ ธ.ค." },
        title: ["ฝึกใส่เหตุผล", "Practice: the reason", "练习：填写原因"],
        body: ["ช่องเหตุผล (อย่างน้อย 3 ตัวอักษร) บันทึกในประวัติของทุกสินค้า ระบบใส่ค่าเริ่มต้นไว้ให้ — แก้ให้สื่อความ เช่น ชื่อล็อตสินค้า", "The reason (3+ characters) is logged on every item. A default is filled in — make it meaningful, e.g. the stock lot.", "原因（至少 3 个字符）记入每个商品的历史。已有默认值 — 建议改成有意义的内容，如批次名。"],
      },
      {
        title: ["เลือกโหมดแล้วกดปุ่มม่วง", "Choose a mode, press the purple button", "选择模式后点紫色按钮"],
        body: ["\"เปิดขายทันที\" = เปิดเฉพาะตัวที่พร้อม (ตัวที่ขาดถูกข้าม ไม่ทำให้ทั้งชุดล้ม)\n\"บันทึกการตรวจ (ยังไม่เปิด)\" = เก็บหมวด/SN/ราคาไว้ก่อน ยังไม่ขาย\nกดปุ่มม่วง \"เปิดขาย N รายการที่พร้อม\" = บันทึกจริง ผลสำเร็จ/ไม่สำเร็จพร้อมเหตุผลแสดงด้านล่าง", "\"Enable now\" = enables only ready items (incomplete ones are skipped, the rest still go through).\n\"Save review only\" = stores category/SN/price without selling yet.\nThe purple \"Enable N ready\" button is the real save; results with reasons appear below.", "「立即上架」= 只上架就绪商品（缺信息的跳过，不影响其他）。\n「仅保存」= 先保存类别/SN/价格，暂不销售。\n紫色「上架 N 项」才是真正保存；成功/失败及原因显示在下方。"],
        tip: ["ราคาที่ตั้งในแผงนี้บันทึกเป็น 1 ชุด — ผิดทั้งชุดย้อนได้ที่ ตั้งราคา › ประวัติราคา", "Prices set here are one batch — undo it under Pricing › Price history.", "此处设置的价格为一批 — 可在 定价 › 价格历史 整批撤销。"],
      },
      {
        title: ["ตรวจผลแล้วปิดโหมดแก้ไข", "Verify, then lock editing", "核对后关闭编辑"],
        body: ["กดตัวกรอง \"เปิดขาย\" ดูว่าสินค้าขึ้นครบ สินค้าที่เปิดแล้วขายที่หน้าร้านได้ภายในไม่กี่นาที\nปิดโหมดแก้ไขเมื่อเสร็จ", "Use the \"On sale\" filter to confirm they're all there; enabled items reach the stores within minutes.\nSwitch editing off when finished.", "用「在售」筛选确认全部到位；上架商品几分钟内门店可售。\n完成后关闭编辑。"],
      },
    ],
  },

  // ───────────── 4) ระงับขาย / กันสต๊อก ─────────────
  {
    id: "product-sale-controls",
    group: "product",
    title: ["ระงับขาย / กันสต๊อก", "Block sales / hold stock", "停售 / 锁定库存"],
    summary: ["หยุดขายบางสาขาหรือทุกสาขา (มีวันสิ้นสุดได้) หรือกันจำนวนไว้ให้ลูกค้าจอง/ออนไลน์ — และปล่อยคืนเมื่อจบงาน", "Stop selling at some or all branches (optionally until a date), or set stock aside for a reservation/online — then release it", "在部分或全部门店停售（可设截止），或为预订/线上锁定库存 — 结束后释放"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 6,
    perm: "product.sale_block",
    steps: [
      {
        title: ["2 เครื่องมือ ใช้ต่างกัน", "Two tools, two jobs", "两个工具，各有用途"],
        body: ["ระงับขาย = ห้ามขายสินค้านั้นเลย (ที่สาขาที่เลือก) เช่น มีปัญหา รอเรียกคืน ราคายังไม่ถูก\nกันสต๊อก = กันจำนวนไว้ไม่ให้ขาย แต่ของยังอยู่ในคลัง เช่น ลูกค้าจอง 2 ชิ้น ตัวโชว์ รอ QC กันให้ออนไลน์", "Block sales = the item can't be sold at all (at chosen branches): defects, recalls, wrong price…\nHold stock = set a quantity aside so it can't be sold, still on hand: a customer reserved 2, display units, awaiting QC, kept for online.", "停售 = 该商品完全不能卖（在所选门店）：问题品、召回、价格未定等。\n锁定库存 = 预留数量不可售，但仍在库：客户预订 2 件、展示样品、待质检、留给线上。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่ม \"ระงับขาย/กันสต๊อก\" จะปรากฏบนแถบเครื่องมือ", "Tick \"Enable editing\" — the \"Block / hold\" button appears in the toolbar.", "勾选「开启编辑」，工具栏出现「停售/锁定」按钮。"],
      },
      {
        target: "prod-catalog-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["ฝึกค้นหาสินค้าที่จะควบคุม", "Practice: find the item", "练习：查找商品"],
        body: ["พิมพ์ชื่อ/SKU ของสินค้าที่ต้องระงับหรือกันสต๊อก", "Type the name/SKU of the item to block or hold.", "输入要停售或锁定的商品名称/SKU。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["เลือกแถว", "Select the rows", "选择行"],
        body: ["ลากคลุมแถวที่ต้องการ (หลายตัวได้) แล้วกดปุ่มบนแถบ หรือคลิกขวาที่แถว › \"ระงับขาย — N แถว\" / \"กันสต๊อกสินค้านี้\"\nต้องเป็นสินค้าที่อยู่ใน POS แล้วเท่านั้น", "Drag across the rows (several is fine) then use the toolbar button, or right-click › \"Block sales — N row(s)\" / \"Hold stock for this product\".\nOnly items already in POS can be controlled.", "拖选所需行（可多选）后点工具栏按钮，或右键 ›「停售 N 行」/「锁定此商品库存」。\n只能控制已在 POS 的商品。"],
        tip: ["ไม่เลือกแถวแล้วกดปุ่ม = เปิดดูรายการที่มีผลอยู่ทั้งหมด (ยกเลิก/ปล่อยได้ แต่สร้างใหม่ไม่ได้)", "Pressing the button with nothing selected only shows active entries (lift/release, but not create).", "不选行直接点 = 只查看所有生效记录（可解除/释放，不能新建）。"],
      },
      {
        target: "prod-sale-controls-btn",
        action: "click",
        title: ["กด \"ระงับขาย/กันสต๊อก\"", "Click \"Block / hold\"", "点击「停售/锁定」"],
        body: ["แผง \"ควบคุมการขาย\" เปิดด้านขวา หัวแผงบอกจำนวนสินค้าที่เลือก", "The \"Sales controls\" panel opens on the right; the header shows how many items are selected.", "右侧打开「销售控制」面板，标题显示所选商品数。"],
      },
      {
        target: "prod-ctl-tabs",
        title: ["เลือกแท็บ", "Pick a tab", "选择标签"],
        body: ["\"ระงับขาย\" หรือ \"กันสต๊อก\" — แต่ละแท็บมีฟอร์มและรายการที่มีผลอยู่ของตัวเอง (เห็นเฉพาะแท็บที่มีสิทธิ์)", "\"Block sales\" or \"Hold stock\" — each has its own form and active list (you only see tabs you have permission for).", "「停售」或「锁定库存」— 各有表单与生效列表（只显示有权限的标签）。"],
      },
      {
        title: ["ฟอร์มระงับขาย", "The block form", "停售表单"],
        body: ["เลือก \"ทุกสาขา\" หรือ \"เลือกสาขา\" (มีช่องค้นหาสาขา)\nเหตุผล ≥ 3 ตัวอักษร — หน้าร้านเห็นข้อความนี้ · \"ถึงวันที่\" ไม่ใส่ = ระงับจนกว่าจะยกเลิก\nชิปสำเร็จรูป: สินค้ามีปัญหา/รอเรียกคืน · ราคายังไม่ถูกต้อง · ยังไม่พร้อมขาย · ขายเฉพาะออนไลน์", "Choose \"All branches\" or \"Pick branches\" (with a branch search).\nReason of 3+ characters — stores see it · \"Until\" empty = blocked until lifted.\nPreset chips: product issue/recall · price not confirmed · not launched yet · online only.", "选「全部门店」或「选择门店」（可搜索门店）。\n原因至少 3 个字符 — 门店可见 ·「截止」留空 = 直到解除。\n预设：商品问题/召回 · 价格未确认 · 未上市 · 仅线上。"],
      },
      {
        target: "prod-ctl-form",
        action: "input",
        expect: { minLength: 3, example: "ราคายังไม่ถูกต้อง" },
        title: ["ฝึกพิมพ์เหตุผล (แท็บระงับขาย)", "Practice: type the reason (Block tab)", "练习：输入原因（停售标签）"],
        body: ["ในแท็บระงับขาย (เลือก \"ทุกสาขา\") พิมพ์เหตุผลในช่องแรก เช่น \"ราคายังไม่ถูกต้อง\"\nยังไม่มีอะไรถูกบันทึก จนกว่าจะกดปุ่มแดง \"ระงับขาย N รายการ · …\"", "On the Block tab (with \"All branches\"), type the reason in the first box, e.g. \"Price not confirmed\".\nNothing is saved until you press the red \"Block N item(s) · …\" button.", "在停售标签（选「全部门店」）的第一个框输入原因，如「价格未确认」。\n点红色「停售 N 项 · …」按钮前不会保存。"],
      },
      {
        title: ["ฟอร์มกันสต๊อก", "The hold form", "锁定表单"],
        body: ["เลือกสินค้า (จากที่เลือกไว้) · สาขา · จำนวน · หมดอายุ (ไม่ใส่ = จนกว่าจะปล่อย) · เหตุผล เช่น ชื่อลูกค้าที่จอง/เลขออเดอร์\nกด \"กัน N ชิ้น\" — ยอด \"ขายได้\" ลดทันที แต่ของในคลังไม่หาย", "Choose product (from your selection) · branch · quantity · expiry (empty = until released) · reason, e.g. the customer's name / order no.\nPress \"Hold N\" — \"available\" drops at once but on-hand stock stays.", "选择商品（来自所选）· 门店 · 数量 · 到期（留空 = 直到释放）· 原因，如预订客户名/订单号。\n点「锁定 N」—「可售」立即减少，库存不变。"],
        tip: ["กันสต๊อกทำทีละสินค้า × สาขา — ถ้าลูกค้าจองหลายสาขา ต้องสร้างแยกแต่ละสาขา", "Holds are per product × branch — reservations at several branches need one each.", "锁定按 商品 × 门店 逐条建立 — 多个门店需分别建立。"],
      },
      {
        target: "prod-ctl-list",
        title: ["รายการที่มีผลอยู่", "Active entries", "生效记录"],
        body: ["เห็นใครตั้ง เมื่อไร ถึงเมื่อไร กด \"ยกเลิกระงับ\" / \"ปล่อย\" เมื่อหมดความจำเป็น ติ๊ก \"แสดงที่จบแล้ว\" เพื่อดูย้อนหลัง (หมดอายุ/ยกเลิกแล้ว)", "See who set it, when and until when. Press \"Lift\" / \"Release\" when done; tick \"Show ended\" for history (expired/lifted).", "可见设置人、时间与截止。完成后点「解除」/「释放」；勾选「显示已结束」查看历史。"],
      },
      {
        title: ["ที่หน้าร้านเห็นอะไร", "What the till sees", "门店会看到什么"],
        body: ["ระงับขาย: การ์ดสินค้ามีป้าย \"ระงับขาย\" กดใส่ตะกร้าจะขึ้นเตือนพร้อมเหตุผล และเซิร์ฟเวอร์ปฏิเสธบิลจริง\nถ้าสินค้านั้นเป็นของแถมในโปร ระบบเปลี่ยนไปใช้ของแถมสำรองให้\nกันสต๊อก: จำนวนที่ขายได้ลดลงตามที่กัน", "Block: the card shows a \"Blocked\" badge, adding it shows a warning with the reason, and the server really rejects the bill.\nIf it's a promo gift, the backup gift is used instead.\nHold: the sellable quantity drops by the held amount.", "停售：商品卡显示「停售」标签，加入时提示原因，服务器会真正拒绝账单。\n若为促销赠品，系统改用备选赠品。\n锁定：可售数量相应减少。"],
      },
      {
        title: ["ข้อผิดพลาดที่เจอบ่อย", "Common mistakes", "常见错误"],
        body: ["• ลูกค้าจองแต่ใช้ \"ระงับขาย\" → ทั้งสาขาขายไม่ได้เลย ควรใช้ \"กันสต๊อก\"\n• ระงับ \"ทุกสาขา\" ทั้งที่ปัญหาอยู่สาขาเดียว\n• ลืมปล่อย/ยกเลิก → ใส่ \"ถึงวันที่\"/\"หมดอายุ\" ไว้ตั้งแต่แรกจะปลอดภัยกว่า", "• Customer reservation but you used \"Block\" → nobody at the branch can sell it; use \"Hold\".\n• Blocking \"All branches\" when only one branch has the issue.\n• Forgetting to lift/release → set \"Until\"/\"Expires\" from the start.", "• 客户预订却用了「停售」→ 全店都卖不了，应使用「锁定」。\n• 问题只在一家店却停售「全部门店」。\n• 忘记解除/释放 → 一开始就设好「截止」/「到期」更安全。"],
      },
    ],
  },

  // ───────────── 5) ตั้งราคาด้วยตาราง Excel ─────────────
  {
    id: "product-price-sheet",
    group: "product",
    title: ["ตั้งราคาหลัก/ราคาโปรด้วยตาราง Excel", "Set prices in the Excel-style sheet", "用 Excel 表设置标价/促销价"],
    summary: ["กรอกราคาหลายสินค้าเหมือน Excel · ราคาพิเศษใส่เป็นราคา/ลดบาท/ลด % · บันทึกร่าง/แชร์ · ตรวจด้วยกฎ + AI ก่อนใช้จริง", "Type many prices like Excel · special as a price/baht off/% off · save/share drafts · rules + AI check before applying", "像 Excel 批量填价 · 特价可填价格/减额/减% · 存草稿/分享 · 应用前规则+AI 检查"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=pricing&sub=sheet",
    minutes: 8,
    perm: "price.list",
    steps: [
      {
        title: ["เมื่อไรใช้ตาราง Excel", "When to use the sheet", "何时用 Excel 表"],
        body: ["เหมาะกับงานหลายสินค้าพร้อมกัน เช่น ปรับราคาทั้งแบรนด์ หรือทำราคาโปรเดือนหน้า 50 SKU\nกรอกในเว็บได้เลย ไม่ต้องดาวน์โหลดไฟล์ และทุกแถวถูกตรวจก่อนใช้จริงเสมอ", "Best for many items at once, e.g. repricing a brand or next month's promo for 50 SKUs.\nType right in the browser — no file needed — and every row is checked before it goes live.", "适合同时处理多个商品，如整个品牌调价或下月 50 个 SKU 的促销。\n直接在网页填写，无需下载文件，生效前每行都会检查。"],
      },
      {
        path: "/admin/products?tab=pricing&sub=sheet",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ไม่งั้นตารางเป็น \"ดูอย่างเดียว\"", "Tick \"Enable editing\" — otherwise the sheet is read-only.", "勾选「开启编辑」，否则表格只读。"],
      },
      {
        target: "prod-pricing-subtabs",
        title: ["แท็บย่อยของการตั้งราคา", "Pricing sub-tabs", "定价子标签"],
        body: ["ตั้งราคา (ตาราง Excel) · ราคาช่วงเวลา / โปร · ประวัติราคา — สลับได้ ค่าที่กรอกไม่หาย", "Set prices (sheet) · Period prices / promos · Price history — switching keeps what you typed.", "定价（表格）· 时段价/促销 · 价格历史 — 切换不丢失已填内容。"],
      },
      {
        target: "prod-sheet-scope",
        title: ["เลือกขอบเขตสินค้า", "Choose the product scope", "选择商品范围"],
        body: ["กดเพื่อเลือกแบรนด์/หมวด/สถานะ แล้วติ๊กเฉพาะสินค้าที่ต้องการ ตารางจะเหลือแค่นั้น\nส่งจากหน้าสินค้าก็ได้: คลิกขวาที่แถว › \"เปิดในตาราง Excel ตั้งราคา\"", "Pick brands/categories/status and tick just the products you need — the sheet shrinks to them.\nOr send from the product grid: right-click › \"Open in pricing sheet\".", "选择品牌/类别/状态，只勾选需要的商品，表格只显示这些。\n也可在商品表右键 ›「在定价表中打开」。"],
      },
      {
        target: "prod-sheet-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["ฝึกค้นหาในตาราง", "Practice: search the sheet", "练习：在表中搜索"],
        body: ["พิมพ์ชื่อ/SKU เพื่อกรองแถวในตาราง (ไม่ลบสิ่งที่กรอกไว้ในแถวอื่น)", "Type a name/SKU to filter the rows (entries in other rows are kept).", "输入名称/SKU 筛选行（其他行已填内容不会丢失）。"],
      },
      {
        target: "prod-sheet-grid",
        title: ["ช่องเทา = ดู · ช่องเหลือง = กรอก", "Grey = read · yellow = type", "灰色=查看 · 黄色=填写"],
        body: ["ดูได้: ทุน · ราคาหลักปัจจุบัน · ราคาขายตอนนี้ · ราคาอ้างอิง · ขายจริงเฉลี่ย 90 วัน\nกรอกได้: ราคาหลักใหม่ · ราคาพิเศษ/ส่วนลด · เริ่ม · ถึง · สาขา · ประเภทราคา · ชื่อโปร · ปัดเศษ\nผลลัพธ์: \"ราคาขายสุดท้าย\" และ \"ตรวจ\" คำนวณให้ทันที", "Read: cost · current list · selling now · reference · 90-day avg sold.\nEditable: new list price · special/discount · start · end · branches · price type · promo name · rounding.\nResults: \"Final price\" and \"Check\" update instantly.", "只读：成本 · 当前标价 · 当前售价 · 参考价 · 90天实售均价。\n可填：新标价 · 特价/折扣 · 开始 · 结束 · 门店 · 价格类型 · 促销名 · 取整。\n结果：「最终售价」和「检查」即时计算。"],
        tip: ["คีย์ลัด: ลูกศร/Tab/Enter · F2 แก้ช่อง · ⌘C/⌘V · ⌘D เติมลง · ⌘Z ย้อน · ⌘S บันทึกร่าง · ช่องวันที่/ตัวเลือก กด Enter เพื่อเปิด", "Keys: arrows/Tab/Enter · F2 edit · ⌘C/⌘V · ⌘D fill down · ⌘Z undo · ⌘S save draft · Enter opens date/dropdown cells.", "快捷键：方向键/Tab/Enter · F2 编辑 · ⌘C/⌘V · ⌘D 向下填充 · ⌘Z 撤销 · ⌘S 保存草稿 · 日期/下拉格按 Enter 打开。"],
      },
      {
        title: ["ช่อง \"ราคาพิเศษ / ส่วนลด\" ใส่ได้ 3 แบบ", "\"Special / discount\" accepts 3 forms", "「特价/折扣」可填 3 种"],
        body: ["• 1990 = ราคาพิเศษ 1,990 บาท\n• -10% หรือ ลด 10% = ลด 10% จากราคาหลัก\n• -200 หรือ ลด 200 = ลด 200 บาท\nแล้วใส่ เริ่ม/ถึง · สาขา (ว่าง = ทุกสาขา) · ประเภทราคา · ชื่อโปร · ปัดเศษ (ใช้กับแบบลด)", "• 1990 = special price 1,990\n• -10% or \"10% off\" = 10% off the list price\n• -200 or \"200 off\" = 200 off\nThen fill start/end · branches (blank = all) · price type · promo name · rounding (for discounts).", "• 1990 = 特价 1,990\n• -10% 或「10% off」= 标价减 10%\n• -200 或「200 off」= 减 200\n再填开始/结束 · 门店（空=全部）· 价格类型 · 促销名 · 取整（用于折扣）。"],
        tip: ["ใส่ทั้ง \"ราคาหลักใหม่\" และ \"ราคาพิเศษ\" ในแถวเดียวได้ — ส่วนลดจะคิดจากราคาหลักใหม่", "You can fill both \"New list price\" and \"Special\" in one row — the discount is computed from the new list price.", "同一行可同时填「新标价」和「特价」— 折扣按新标价计算。"],
      },
      {
        title: ["คอลัมน์ \"ตรวจ\" บอกอะไร", "What the \"Check\" column tells you", "「检查」列说明"],
        body: ["ผิด (แถวถูกข้าม): ราคาหลักไม่ถูกต้อง · ยังไม่มีราคาหลักแต่ใส่ราคาพิเศษ · ราคาหลังลด ≤ 0 · วันสิ้นสุดก่อนวันเริ่ม · อ่านวันที่/สาขาไม่ได้\nเตือน: ราคาพิเศษสูงกว่าราคาหลัก · ลดเกิน 50% · ต่ำกว่าทุน · ต่ำกว่าที่เคยขายจริงเกิน 20% · ราคาหลักเท่าเดิม\nแถบล่างบอกจำนวน \"แก้\" และ \"ผิด\"", "Errors (row skipped): invalid list price · special with no list price · price ≤ 0 after discount · end before start · unreadable date/branch.\nWarnings: special above list · over 50% off · below cost · over 20% below actual sold · same list price.\nThe bottom bar counts \"edited\" and \"errors\".", "错误（跳过该行）：标价无效 · 无标价却填特价 · 折后价 ≤ 0 · 结束早于开始 · 日期/门店无法识别。\n警告：特价高于标价 · 折扣超 50% · 低于成本 · 低于实售超 20% · 标价相同。\n底栏统计「已编辑」和「错误」数。"],
      },
      {
        target: "prod-sheet-paste",
        title: ["วางจาก Excel ตาม SKU", "Paste from Excel by SKU", "按 SKU 从 Excel 粘贴"],
        body: ["คัดลอก 2 คอลัมน์ \"SKU + ค่า\" จาก Excel มาวาง เลือกว่าจะใส่คอลัมน์ไหน แล้วกด \"ใส่ในตาราง\" — จับคู่ตาม SKU ไม่ต้องเรียงแถว", "Copy two columns \"SKU + value\" from Excel, choose the target column and press \"Fill the sheet\" — matched by SKU, row order doesn't matter.", "从 Excel 复制「SKU + 值」两列，选择目标列后点「填入表格」— 按 SKU 匹配，无需对齐行。"],
      },
      {
        title: ["ใส่ค่าเดียวกันทั้งคอลัมน์", "Fill a whole column", "整列填充"],
        body: ["ปุ่ม \"ใส่ทั้งคอลัมน์\" = ใส่ค่าเดียวกันให้ทุกแถวที่แสดง เช่น วันเริ่ม/ถึง ชื่อโปร ประเภทราคา\nหรือเลือกช่วงแล้ว ⌘D / คลิกขวา › \"เติมลง\"", "\"Fill column\" puts one value in every shown row, e.g. start/end, promo name, price type.\nOr select a range and ⌘D / right-click › \"Fill down\".", "「整列填充」为所有显示行填入同一值，如开始/结束、促销名、价格类型。\n或选中范围后 ⌘D / 右键 ›「向下填充」。"],
      },
      {
        target: "prod-sheet-drafts",
        title: ["ร่าง · แชร์ · เวอร์ชัน", "Drafts · sharing · versions", "草稿 · 分享 · 版本"],
        body: ["ยังไม่บันทึกเป็นร่าง = เก็บในเครื่องนี้เท่านั้น (\"ในเครื่อง\") · บันทึกเป็นร่าง = เปิดจากเครื่องอื่นได้ บันทึกอัตโนมัติ แชร์ให้หัวหน้าตรวจ และย้อนเวอร์ชันได้", "Not saved as a draft = kept on this device only (\"Local\") · saved as a draft = open elsewhere, autosaves, share with a manager and restore versions.", "未存为草稿 = 仅保存在本机（「本机」）· 存为草稿 = 可在其他设备打开、自动保存、分享给主管、恢复版本。"],
        tip: ["ร่างไม่ใช่ราคาจริง — หน้าร้านยังไม่เห็นจนกว่าจะกดตรวจและยืนยันนำเข้า", "A draft isn't live — stores see nothing until you check and confirm the import.", "草稿不是正式价格 — 检查并确认导入前门店看不到。"],
      },
      {
        target: "prod-sheet-submit",
        title: ["ตรวจ (กฎ + AI) แล้วตั้งราคาจริง", "Check (rules + AI) & apply", "检查（规则+AI）并应用"],
        body: ["กดปุ่มนี้ ระบบส่งแถวที่แก้เข้าขั้นตอนนำเข้า: ตรวจทุกแถวด้วยกฎ + AI แสดงผ่าน/เตือน/ผิด ก่อน→หลัง\nอ่านข้อสังเกต ติ๊กยืนยัน แล้วกด \"ยืนยันนำเข้า\" — ปุ่มนั้นคือการบันทึกจริง", "This sends edited rows into the import step: every row is checked by rules + AI and shown as pass/warn/error with before → after.\nRead the notes, tick to acknowledge, then press \"Confirm import\" — that's the real save.", "点此将已编辑行送入导入流程：规则+AI 逐行检查，显示通过/警告/错误及前后对比。\n阅读提示并勾选确认，再点「确认导入」— 这才是真正保存。"],
      },
      {
        title: ["ผิดทั้งชุด? ย้อนได้", "Whole batch wrong? Undo it", "整批出错？可撤销"],
        body: ["ทุกครั้งที่ยืนยันเก็บเป็น 1 ชุดในแท็บ \"ประวัติราคา\" กด \"ย้อนกลับทั้งชุด\" (ใส่เหตุผล) ราคาหลักกลับค่าเดิม และราคาช่วงเวลาที่ชุดนั้นสร้างถูกยกเลิก\nเสร็จแล้วปิดโหมดแก้ไข", "Each confirmation is one batch in \"Price history\". \"Undo batch\" (with a reason) restores list prices and cancels that batch's period prices.\nSwitch editing off when done.", "每次确认在「价格历史」中为一批。「撤销整批」（需原因）恢复标价并取消该批创建的时段价。\n完成后关闭编辑。"],
      },
    ],
  },

  // ───────────── 6) ราคาช่วงเวลา / โปร ─────────────
  {
    id: "product-period-price",
    group: "product",
    title: ["ตั้งราคาช่วงเวลา / ราคาโปร", "Period prices / promo prices", "时段价格 / 促销价"],
    summary: ["ราคาที่ทับราคาหลักตามวันที่ วัน/เวลา และสาขา ราย SKU/หมวด/แบรนด์ หมดช่วงแล้วกลับราคาปกติเอง — พร้อมวิธีเช็กว่า \"มีผลจริงไหม\"", "Prices that override the list price by date, day/time and branch — per SKU/category/brand — reverting on their own, plus how to check they really apply", "按日期、星期/时段与门店覆盖标价（SKU/类别/品牌），到期自动恢复 — 以及如何确认「是否生效」"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=pricing&sub=period",
    minutes: 8,
    perm: "price.period",
    steps: [
      {
        title: ["ราคาช่วงเวลาคืออะไร", "What is a period price?", "什么是时段价格"],
        body: ["ใช้เมื่ออยากให้ \"ราคา\" ลดลงเองในช่วงหนึ่ง เช่น โปรทั้งเดือน Payday Happy hour ทุกศุกร์ 17:00–19:00\nหน้าร้านไม่ต้องกดอะไร หมดช่วงแล้วกลับเป็นราคาหลักเอง", "Use it when the price itself should drop for a while: a month-long promo, Payday, happy hour every Friday 17:00–19:00.\nNothing to tap at the till; it reverts to the list price by itself.", "用于某段时间价格自动下降：整月促销、发薪日、每周五 17:00–19:00 欢乐时段。\n门店无需操作，到期自动恢复标价。"],
      },
      {
        path: "/admin/products?tab=pricing&sub=period",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่ม \"ตั้งราคารายกลุ่มสินค้า\" และปุ่มจัดการในแต่ละรายการจะปรากฏ", "Tick \"Enable editing\" — \"Group pricing\" and the per-rule action buttons appear.", "勾选「开启编辑」，出现「按商品组定价」及各规则的操作按钮。"],
      },
      {
        target: "prod-period-bar",
        action: "input",
        expect: { minLength: 2, example: "Payday" },
        title: ["ฝึกค้นหาโปรที่มีอยู่", "Practice: search existing promos", "练习：搜索现有促销"],
        body: ["ก่อนสร้างใหม่ ค้นดูก่อนว่ามีโปรชื่อนี้อยู่แล้วไหม พิมพ์ในช่อง \"ค้นหาชื่อโปร\" · เลื่อนเดือนด้วยลูกศร · กรองประเภทราคาได้", "Before creating, check whether a promo already exists: type in \"Search promo\" · move months with the arrows · filter by price type.", "新建前先查是否已有同名促销：在「搜索促销」中输入 · 用箭头切换月份 · 可按价格类型筛选。"],
        tip: ["ตัวเลขด้านบน: กำลังใช้ · รอเริ่ม · หยุดอยู่ · หมดแล้ว · หมดใน 7 วัน · สินค้าได้ราคาโปรตอนนี้ — กดตัวเลขเพื่อกรอง", "Tiles above: Live · Upcoming · Paused · Ended · Ending in 7 days · Products on promo now — click a tile to filter.", "上方数字：生效中 · 待开始 · 已暂停 · 已结束 · 7 天内结束 · 促销中商品 — 点击可筛选。"],
      },
      {
        target: "prod-group-pricing",
        action: "click",
        title: ["กด \"ตั้งราคารายกลุ่มสินค้า\"", "Click \"Group pricing\"", "点「按商品组定价」"],
        body: ["แผงตั้งราคาช่วงเวลาเปิดขึ้น มี 5 ขั้นเรียงลงมา", "The period-price panel opens with 5 numbered sections.", "打开时段价格面板，共 5 个步骤。"],
      },
      {
        target: "prod-rule-name",
        action: "input",
        expect: { minLength: 2, example: "โปร Payday ธ.ค." },
        title: ["① ฝึกตั้งชื่อ + เลือกประเภท", "① Practice: name + type", "① 练习：名称+类型"],
        body: ["ชื่ออย่างน้อย 2 ตัวอักษร (เห็นในรายงานและหน้าร้าน) แล้วกดชิปประเภท: ประจำเดือน · เปิดตัว · เคลียร์สต๊อก · อีเวนต์ · สมาชิก · อื่น ๆ", "A name of 2+ characters (shown in reports and at the till), then tap a type chip: Monthly · Launch · Clearance · Event · Member · Other.", "名称至少 2 个字符（报表和门店可见），再点类型：月度 · 上市 · 清仓 · 活动 · 会员 · 其他。"],
      },
      {
        target: "prod-rule-scope",
        title: ["② ใช้กับสินค้าไหน", "② Which products", "② 适用商品"],
        body: ["\"เลือกสินค้า\" = ติ๊กราย SKU · \"ทั้งหมวด\" = เลือกหมวด (+แบรนด์) · \"ทั้งแบรนด์\" = ทุกสินค้าของแบรนด์", "\"Pick SKUs\" = tick each SKU · \"Category\" = a category (+brand) · \"Whole brand\" = every product of the brand.", "「选择商品」= 逐个勾选 SKU ·「整个类别」= 选类别（+品牌）·「整个品牌」= 该品牌所有商品。"],
      },
      {
        target: "prod-rule-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["② ฝึกค้นหา SKU ที่จะใส่", "② Practice: find SKUs to add", "② 练习：查找要加入的 SKU"],
        body: ["(แบบ \"เลือกสินค้า\") พิมพ์ SKU/ชื่อ กรองด้วยแบรนด์/หมวด แล้วติ๊กในรายการ หรือกด \"เลือกทั้งหมดที่พบ\" — สินค้าที่เลือกขึ้นเป็นชิปด้านล่าง", "(\"Pick SKUs\" mode) type an SKU/name, filter by brand/category, tick in the list or press \"Select all found\" — chosen items appear as chips below.", "（「选择商品」模式）输入 SKU/名称，按品牌/类别筛选，在列表中勾选或点「全选结果」— 已选商品以标签显示在下方。"],
      },
      {
        target: "prod-rule-dates",
        title: ["③ ช่วงเวลา", "③ Period", "③ 时段"],
        body: ["ปุ่มลัด: ถึงสิ้นเดือนนี้ · ทั้งเดือนหน้า · 7 วัน\nเริ่ม = 00:00 ของวันเริ่ม · ถึง = สิ้นวัน 23:59 (เวลาไทย)\nใต้ช่องวันที่เลือก \"เฉพาะวัน\" (อา–ส) และ \"เวลา\" ได้ — นอกวัน/เวลานั้นกลับราคาหลัก", "Shortcuts: Until month end · All next month · 7 days.\nStart = 00:00 of the first day · End = 23:59 of the last day (Bangkok time).\nBelow, pick \"Only on\" days (Sun–Sat) and a time window — outside it the list price applies.", "快捷：至本月底 · 整个下月 · 7 天。\n开始 = 首日 00:00 · 结束 = 末日 23:59（曼谷时间）。\n下方可选「仅限」星期与时间段 — 之外恢复标价。"],
        tip: ["ตั้งโปร 1–7 ธ.ค. ให้ใส่ \"ถึง\" = 7 ธ.ค. (ระบบนับถึงสิ้นวันให้แล้ว) ไม่ต้องใส่ 8 ธ.ค.", "For a 1–7 Dec promo, set End = 7 Dec (it already runs to end of day) — not 8 Dec.", "1–7 日促销请把结束设为 7 日（已算到当日结束），不用设 8 日。"],
      },
      {
        target: "prod-rule-branches",
        title: ["④ สาขา", "④ Branches", "④ 门店"],
        body: ["ติ๊ก \"ทุกสาขา\" หรือเอาติ๊กออกแล้วเลือกเฉพาะสาขา (รายการแสดงสาขาของแบรนด์ที่เลือก)", "Tick \"All branches\" or untick and choose specific ones (the list shows the selected brand's branches).", "勾选「所有门店」或取消后选择特定门店（列表显示所选品牌的门店）。"],
      },
      {
        target: "prod-rule-value",
        title: ["⑤ ราคา", "⑤ Price", "⑤ 价格"],
        body: ["เลือก \"ลดเป็น %\" · \"ลดเป็นบาท\" · \"ตั้งราคาเลย (รวม VAT)\" แล้วใส่ตัวเลข + การปัดเศษ (ปัดเป็นบาท · ปัดลงหลักสิบ · ลงท้ายด้วย 9 · ไม่ปัด)\nถ้าเลือกสินค้าเดียว ระบบบอกว่าเท่ากับลดกี่บาท/กี่ %", "Choose \"% off\" · \"Baht off\" · \"Set price (incl. VAT)\", enter the number + rounding (to baht · down to 10 · end with 9 · none).\nWith a single product it shows the equivalent baht/% off.", "选择「按%减」·「按金额减」·「直接定价（含税）」，输入数值+取整（取整到元 · 向下到十 · 尾数 9 · 不取整）。\n只选一个商品时会显示相当于减多少元/百分比。"],
        tip: ["% ต้องน้อยกว่า 100 · สินค้าที่ราคาจะ ≤ 0 ถูกข้าม (ขายราคาหลัก) · ถ้าเห็นทุน จะมีเตือน \"ต่ำกว่าต้นทุน\"", "% must be under 100 · items that would go ≤ 0 are skipped (keep list price) · with cost access you'll see \"below cost\" warnings.", "% 须小于 100 · 价格 ≤ 0 的商品会跳过（保持标价）· 有成本权限时会提示「低于成本」。"],
      },
      {
        target: "prod-rule-preview",
        title: ["ดูตัวอย่างราคาที่หน้าร้านจะเห็น", "Preview the till price", "预览门店价格"],
        body: ["ตารางแสดง ราคาหลัก → ราคาใหม่ · ลด % · GP (เขียว/ส้ม/แดง ถ้ามีสิทธิ์ดูทุน) แสดงสูงสุด 200 แถว ใช้เช็กก่อนบันทึก", "Shows list → new · % off · GP (green/amber/red with cost access), up to 200 rows — check before saving.", "显示 标价 → 新价 · 折扣% · 毛利（有成本权限时绿/橙/红），最多 200 行 — 保存前核对。"],
      },
      {
        target: "prod-rule-save",
        title: ["\"บันทึกราคา\" (ปุ่มที่บันทึกจริง)", "\"Save price\" (the real save)", "「保存价格」（真正保存）"],
        body: ["ปุ่มกดได้เมื่อครบ: ชื่อ ≥ 2 ตัว · ค่า > 0 · มีสินค้า · วันที่ถูก · เลือกสาขาแล้ว\nกดแล้วกฎมีผลตามช่วงที่ตั้ง หน้าร้านอัปเดตภายใน ~5 นาที เซิร์ฟเวอร์ตรวจราคาซ้ำทุกบิล", "Enabled once: name ≥ 2 chars · value > 0 · products chosen · valid dates · branches set.\nThe rule then applies in its window; stores refresh within ~5 minutes and the server re-checks every bill.", "满足以下条件可点击：名称≥2字 · 数值>0 · 已选商品 · 日期有效 · 已选门店。\n保存后按时段生效，门店约 5 分钟内更新，服务器复核每张账单。"],
      },
      {
        title: ["เช็ก \"มีผลจริงไหม\"", "Check \"Actually applied?\"", "查看「是否生效」"],
        body: ["ในรายการจะบอก ขอบเขต · มีราคา · เปิดขาย · ได้ราคานี้ และเหตุผลถ้าไม่มีผล:\n• หยุดอยู่ — หน้าร้านใช้ราคาหลัก\n• ไม่มีสินค้าในขอบเขต\n• สินค้ายังไม่มีราคาหลัก (ราคาหลัก 0 คิดไม่ได้)\n• ถูกกฎที่เจาะจงกว่า/เริ่มทีหลังทับ\n• มีผล แต่สินค้าทั้งหมดยังปิดขาย\nกดลูกศรดูรายสินค้าว่า \"ได้ราคานี้\" หรือ \"ถูก … ทับ\"", "Each rule shows scope · priced · on sale · winning and the reason if it doesn't apply:\n• Paused — POS uses list price\n• No products in scope\n• No list price (0 can't be discounted)\n• Overridden by a more specific / later rule\n• Applies, but all products are off sale\nUse the arrow to see per product \"Applied\" or \"Overridden by …\".", "每条规则显示 范围 · 有价 · 在售 · 生效 及未生效原因：\n• 已暂停 — 门店用标价\n• 范围内无商品\n• 商品无标价（0 无法计算）\n• 被更具体/更晚开始的规则覆盖\n• 已生效但商品均未上架\n点箭头查看每个商品「生效」或「被…覆盖」。"],
        tip: ["กติกา: ราย SKU > รายหมวด > ทั้งแบรนด์ · ระดับเดียวกัน โปรที่เริ่มทีหลังชนะ", "Rule: SKU > category > brand · same level: the later start wins.", "规则：SKU > 类别 > 品牌 · 同级后开始者优先。"],
      },
      {
        title: ["จัดการระหว่างทาง", "Manage it along the way", "过程中管理"],
        body: ["ปุ่มในแต่ละรายการ: แก้ไข · ทำซ้ำเดือนถัดไป (เปิดแผงที่กรอกให้แล้ว เลื่อนวันไป 1 เดือน — ตรวจแล้วกดบันทึก) · หยุดชั่วคราว/ใช้ต่อ · ยกเลิกกฎ (หน้าร้านกลับราคาหลักทันที)\nเสร็จแล้วปิดโหมดแก้ไข", "Per rule: Edit · Duplicate to next month (opens a pre-filled panel shifted 1 month — check and save) · Pause/Resume · Cancel rule (POS returns to the list price at once).\nSwitch editing off when done.", "每条规则：编辑 · 复制到下月（打开已预填、顺延 1 个月的面板 — 核对后保存）· 暂停/恢复 · 取消规则（门店立即恢复标价）。\n完成后关闭编辑。"],
      },
    ],
  },
  // ───────────── 7) นำเข้าราคาจาก Excel ─────────────
  {
    id: "product-import-prices",
    group: "product",
    title: ["นำเข้าราคาจากไฟล์ Excel", "Import prices from an Excel file", "从 Excel 文件导入价格"],
    summary: ["ดาวน์โหลดเทมเพลต กรอกในเครื่อง แล้วนำเข้า — AI อ่านคอลัมน์ให้ ตรวจก่อนยืนยัน ย้อนกลับทั้งชุดได้", "Download a template, fill it offline, import — AI maps the columns, you review, and the batch can be undone", "下载模板、本地填写、导入 — AI 识别列，确认前检查，可整批撤销"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=pricing",
    minutes: 4,
    perm: "price.list",
    steps: [
      {
        title: ["ตั้งราคาจำนวนมากจากไฟล์", "Price lots of items from a file", "用文件批量定价"],
        body: ["เหมาะกับใบราคาจากแบรนด์ หรือเมื่อทีมเตรียมราคาใน Excel มาแล้ว\nใช้เทมเพลตของระบบ หรือไฟล์ของตัวเองก็ได้ ขอแค่มีคอลัมน์ SKU และคอลัมน์ราคา", "Great for brand price lists or prices your team prepared in Excel.\nUse the system template or your own file — it just needs a SKU column and a price column.", "适合品牌价目表或团队在 Excel 中准备好的价格。\n可用系统模板或自己的文件，只需有 SKU 列和价格列。"],
      },
      {
        path: "/admin/products?tab=pricing",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่ม \"นำเข้าราคา\" จึงจะปรากฏ", "Tick \"Enable editing\" so the \"Import prices\" button appears.", "勾选「开启编辑」后才会出现「导入价格」按钮。"],
      },
      {
        target: "prod-download-template",
        title: ["ดาวน์โหลดเทมเพลต", "Download the template", "下载模板"],
        body: ["กรองสินค้าก่อนดาวน์โหลดได้: แบรนด์ หมวด สถานะ เลือกบาง SKU หรือเฉพาะที่มีสต๊อกในสาขา\nระบบเติมราคาปัจจุบันให้ทุกแถว เรากรอกเฉพาะช่องสีเหลืองที่อยากเปลี่ยน", "Filter before downloading: brand, category, status, specific SKUs or only items stocked in chosen branches.\nCurrent prices are pre-filled — only fill the yellow cells you want to change.", "下载前可筛选：品牌、类别、状态、指定 SKU 或仅门店有库存的商品。\n当前价格已预填，只需填写想修改的黄色格。"],
        tip: ["ช่องสาขาเว้นว่าง = ทุกสาขา · ราคาพิเศษใส่เป็นราคา ลดบาท หรือ % ก็ได้", "Empty branch = all branches · special price can be a price, baht off or %.", "门店留空 = 所有门店 · 特价可填价格、减额或百分比。"],
      },
      {
        target: "prod-import-prices",
        action: "click",
        title: ["กด \"นำเข้าราคา\"", "Click \"Import prices\"", "点击「导入价格」"],
        body: ["หน้าต่างนำเข้าราคาจากไฟล์จะเปิดขึ้น", "The import window opens.", "打开从文件导入价格窗口。"],
      },
      {
        target: "prod-import-file",
        title: ["เลือกไฟล์ .xlsx / .csv", "Choose a .xlsx / .csv file", "选择 .xlsx / .csv 文件"],
        body: ["ถ้าไม่ใช่เทมเพลตของระบบ AI จะอ่านว่าคอลัมน์ไหนคือ SKU ราคาหลักใหม่ หรือราคาโปร — ตรวจและแก้การจับคู่ได้ก่อนไปต่อ\nแถวที่ราคาไม่เปลี่ยนจะถูกข้ามเอง", "If it isn't the system template, AI works out which column is SKU, new list price or promo price — check and fix the mapping first.\nRows whose price doesn't change are skipped.", "若非系统模板，AI 会判断哪列是 SKU、新标价或促销价 — 可先核对并修改映射。\n价格不变的行会自动跳过。"],
      },
      {
        title: ["ตรวจพรีวิวทีละแถว", "Review the preview", "逐行检查预览"],
        body: ["ทุกแถวมีผล ผ่าน / เตือน / ผิด พร้อมราคาก่อน→หลัง (ตรวจด้วยกฎ + AI) เช่น ต่ำกว่าต้นทุน ราคาต่ำผิดปกติ ราคาพิเศษสูงกว่าราคาหลัก\nแถวที่ผิดจะถูกข้าม ใส่ชื่อชุดนำเข้า แล้วติ๊กยืนยันว่าตรวจข้อสังเกตแล้ว", "Each row shows pass / warn / error with before → after (rules + AI): below cost, suspiciously low, special above list…\nError rows are skipped. Give the batch a name and tick that you've reviewed the notes.", "每行显示通过/警告/错误及前后价格（规则 + AI）：低于成本、异常低价、特价高于标价等。\n错误行会被跳过。填写批次名称并勾选已检查提示。"],
      },
      {
        title: ["ยืนยันนำเข้า", "Confirm the import", "确认导入"],
        body: ["กด \"ยืนยันนำเข้า\" ระบบบันทึกเป็น 1 ชุด แล้วพาไปที่แท็บ \"ประวัติราคา\"", "Press \"Confirm import\". It's saved as one batch and you're taken to \"Price history\".", "点「确认导入」，保存为一批并跳转到「价格历史」。"],
      },
      {
        path: "/admin/products?tab=pricing&sub=history",
        target: "prod-price-history",
        title: ["ประวัติและย้อนกลับทั้งชุด", "History & undo a batch", "历史与整批撤销"],
        body: ["ทุกการนำเข้าอยู่ที่นี่ ใครทำ เมื่อไร เปลี่ยนกี่รายการ\nกด \"ย้อนกลับทั้งชุด\" (ใส่เหตุผล) ราคาหลักกลับเป็นค่าก่อนนำเข้า และราคาช่วงเวลาที่ชุดนั้นสร้างถูกยกเลิก", "Every import is listed here — who, when, how many changed.\nPress \"Undo batch\" (with a reason): list prices go back and period prices from that batch are cancelled.", "所有导入都在此列出 — 操作人、时间、修改数量。\n点「撤销整批」（需填原因）：标价恢复，该批创建的时段价格被取消。"],
        tip: ["ถ้ามีคนแก้ราคาสินค้าไหนหลังนำเข้า ระบบจะไม่ทับตัวนั้นและแจ้งให้ทราบ", "If someone changed a product's price after the import, that item isn't overwritten and you're told.", "若导入后有人改过某商品价格，系统不会覆盖并会提示。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ราคาใหม่มีผลที่หน้าร้านตามช่วงที่ตั้ง ปิดโหมดแก้ไขเมื่อทำเสร็จ", "New prices apply in stores for their set period. Switch editing off when finished.", "新价格按设定时段在门店生效。完成后关闭编辑。"],
      },
    ],
  },
];
