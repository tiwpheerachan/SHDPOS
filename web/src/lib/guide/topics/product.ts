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
    summary: ["สินค้าที่ยังไม่อยู่ใน POS: ตั้งราคาปกติ → ระบบสร้างให้ (ยังปิดขาย) → ตรวจแล้วเปิดขาย", "Item not in POS yet: set a list price → POS creates it (off sale) → review and enable", "未在 POS 的商品：设标价 → 系统创建（未上架）→ 审核后上架"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 4,
    perm: "price.list",
    steps: [
      {
        title: ["ทำไมสินค้าบางตัวขายไม่ได้", "Why some items can't be sold", "为何有些商品不能卖"],
        body: ["สินค้าที่ยังไม่นำเข้า POS หรือยังไม่เปิดขาย หน้าร้านจะสแกนขายไม่ได้\nขั้นตอนคือ ① ตั้งราคาปกติ ② ระบบสร้างสินค้าใน POS ให้แบบ \"ยังไม่เปิดขาย\" ③ ตรวจราคา แบรนด์ หมวด SN แล้วกดเปิดขาย", "Items not in POS, or not enabled, can't be scanned at the till.\nThe flow: ① set a list price ② POS creates the item as \"off sale\" ③ check price, brand, category and SN, then enable.", "未导入 POS 或未上架的商品，门店无法扫码销售。\n流程：① 设标价 ② 系统在 POS 中创建为「未上架」③ 核对价格、品牌、类别、SN 后上架。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไขก่อน", "Turn on editing first", "先开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" เพื่อให้ตั้งราคาและเปิดขายได้\nปกติระบบล็อกไว้ กันการแก้ราคาผิดโดยไม่ตั้งใจ", "Tick \"Enable editing\" so you can price and enable items.\nIt's locked by default to prevent accidental price changes.", "勾选「开启编辑」才能定价和上架。\n默认锁定，防止误改价格。"],
        tip: ["การเปลี่ยนราคามีผลกับหน้าร้านทันที — แก้เสร็จแล้วติ๊กปิดทุกครั้ง", "Price changes hit the stores immediately — switch it off when you're done.", "价格变更会立即在门店生效 — 完成后请关闭。"],
      },
      {
        target: "prod-pos-filter",
        title: ["หาสินค้าที่ยังไม่นำเข้า", "Find items not in POS", "找到未导入的商品"],
        body: ["กด \"ยังไม่นำเข้า\" เพื่อดูเฉพาะ SKU ที่ยังไม่มีใน POS หรือค้นชื่อ/SKU ที่ช่องค้นหาโดยตรง", "Click \"Not in POS\" to list only SKUs missing from POS, or search the name/SKU directly.", "点「未导入」只看 POS 中没有的 SKU，或直接搜索名称/SKU。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["เปิดแผงตั้งราคา", "Open the price panel", "打开定价面板"],
        body: ["ดับเบิลคลิกแถวสินค้า แผงตั้งราคาจะเปิดด้านขวา\nแถวที่ยังไม่อยู่ใน POS จะมีป้าย \"ยังไม่อยู่ใน POS — ตั้งราคาปกติแล้วระบบสร้างให้\"", "Double-click the product row; the price panel opens on the right.\nRows not in POS are tagged \"Not in POS — set a list price and it will be created\".", "双击商品行，右侧打开定价面板。\n未在 POS 的行会标注「未在 POS — 设标价后系统自动创建」。"],
      },
      {
        title: ["กรอกราคาปกติ", "Enter the list price", "填写标价"],
        body: ["ในแผง เลือก \"ราคาปกติ\" แล้วกรอกช่อง \"ราคาใหม่\" (ราคารวม VAT)\nดูช่วยตัดสินใจได้จากราคาอ้างอิง ราคาขายจริงเฉลี่ย 90 วัน และต้นทุน/GP ในแถวเดียวกัน แล้วใส่เหตุผล เช่น \"สินค้าใหม่ ตั้งราคาครั้งแรก\"", "In the panel choose \"List price\" and fill \"New price\" (VAT included).\nUse the reference price, 90-day average sold price and cost/GP on the same row to decide, then add a reason such as \"New product, first price\".", "在面板中选「标价」，填写「新价格」（含税）。\n可参考同一行的参考价、90 天实售均价与成本/毛利，并填写原因，如「新品首次定价」。"],
        tip: ["ราคาต่ำกว่าทุนหรือเปลี่ยนแรง ระบบจะขึ้นคำเตือนในคอลัมน์ \"ตรวจ\" — อ่านก่อนยืนยัน", "If the price is below cost or changes sharply, a warning appears in the \"Check\" column — read it before confirming.", "若低于成本或变动过大，「检查」列会提示 — 确认前请阅读。"],
      },
      {
        title: ["ตรวจสอบแล้วยืนยัน", "Review, then confirm", "核对后确认"],
        body: ["กด \"ตรวจสอบก่อนบันทึก →\" ระบบแสดงก่อน→หลังทุกแถว ติ๊กยืนยันแล้วกด \"ยืนยันตั้งราคา\"\nระบบสร้างสินค้าใน POS ให้ แต่ยัง \"ปิดขาย\" อยู่", "Click \"Review before saving →\". You'll see before → after for every row; tick to confirm and press \"Confirm pricing\".\nThe item is created in POS but stays \"off sale\".", "点「保存前检查 →」，查看每行前后对比，勾选确认后点「确认定价」。\n商品已在 POS 创建，但仍为「未上架」。"],
      },
      {
        title: ["กดเปิดขาย", "Enable the product", "上架商品"],
        body: ["ในแผงเดียวกันจะเห็น \"สินค้านี้ยังปิดขายอยู่\" กด \"เปิดขายสินค้านี้ →\" ระบบพาไปหน้าตรวจ ให้เลือกหมวดหมู่ แบรนด์ และยืนยันว่าติดตาม SN หรือไม่ แล้วกดเปิดขาย", "The same panel shows \"This product is off sale\". Click \"Enable this product →\" to open the review panel, set category, brand and SN tracking, then enable.", "面板会显示「此商品仍未上架」。点「上架此商品 →」进入审核面板，设置类别、品牌与是否跟踪 SN 后上架。"],
        tip: ["ต้องมีสิทธิ์ \"ตรวจและเปิดขาย\" ด้วย ถ้าไม่เห็นปุ่ม ให้ขอสิทธิ์จากผู้ดูแล", "You also need the \"Review & enable\" permission — ask an admin if the button is missing.", "还需要「审核上架」权限 — 若无按钮请联系管理员。"],
      },
      {
        title: ["หน้าร้านขายได้แล้ว", "Ready to sell", "门店可以销售了"],
        body: ["สินค้าขึ้นที่หน้าร้านภายในไม่กี่นาที ถ้ามีหลายตัวให้ใช้คู่มือ \"ตรวจและเปิดขายหลายรายการ\" จะเร็วกว่ามาก\nอย่าลืมติ๊กปิดโหมดแก้ไข", "The item appears at the till within a few minutes. For many items, use \"Review & enable many products\" — much faster.\nRemember to switch editing off.", "商品几分钟内出现在门店。数量多时请用「批量审核上架」，更快。\n别忘了关闭编辑。"],
      },
    ],
  },

  // ───────────── 3) ตรวจและเปิดขายหลายรายการ ─────────────
  {
    id: "product-bulk-activate",
    group: "product",
    title: ["ตรวจและเปิดขายหลายรายการ", "Review & enable many products", "批量审核上架"],
    summary: ["เปิดขายทีละหลายสิบตัว: ระบบเติมหมวด/SN/ราคาแนะนำให้ ตรวจแล้วกดเดียวจบ", "Enable dozens at once: category, SN and price are suggested for you — review and go", "一次上架多个：系统建议类别/SN/价格，核对后一键完成"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 4,
    perm: "product.bulk_activate",
    steps: [
      {
        title: ["เปิดขายทีเดียวหลายตัว", "Enable many at once", "一次上架多个"],
        body: ["ทุกตัวต้องมีครบ 4 อย่างก่อนเปิดขาย: ราคา > 0 · แบรนด์ · หมวดหมู่ · ยืนยันว่าติดตาม SN หรือไม่\nแผงนี้ช่วยเติมค่าแนะนำให้ก่อน แล้วให้เราตรวจและแก้เฉพาะที่ผิด", "Each item needs 4 things before going on sale: price > 0 · brand · category · SN tracking decision.\nThis panel pre-fills suggestions so you only fix what's wrong.", "每个商品上架前须具备 4 项：价格 > 0 · 品牌 · 类别 · 是否跟踪 SN。\n此面板先填入建议值，你只需修正有误的部分。"],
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
        title: ["เลือกกลุ่มที่จะเปิดขาย", "Choose the group to enable", "选择要上架的范围"],
        body: ["กรองให้เหลือเฉพาะที่ต้องการ เช่น แบรนด์เดียว + \"อยู่ใน POS\" หรือ \"รอตั้งราคา\"\nไม่เลือกแถว = ใช้ทุกแถวที่กรองอยู่ · ลากคลุมแถว = ใช้เฉพาะแถวที่เลือก", "Filter down to what you need, e.g. one brand + \"In POS\" or \"No price\".\nNo selection = every filtered row · drag across rows = only those rows.", "先筛选所需范围，如单一品牌 +「已在 POS」或「待定价」。\n不选行 = 所有筛选行 · 拖选 = 仅所选行。"],
      },
      {
        target: "prod-bulk-activate-btn",
        action: "click",
        title: ["กด \"ตรวจและเปิดขาย\"", "Click \"Review & enable\"", "点击「审核上架」"],
        body: ["แผงตรวจจะเปิดด้านขวา พร้อมรายการสินค้าทั้งหมดที่เลือก", "The review panel opens on the right with every selected item.", "右侧打开审核面板，列出所选商品。"],
      },
      {
        target: "prod-activate-table",
        title: ["ตรวจทีละแถว", "Check each row", "逐行核对"],
        body: ["ค่าที่มีเครื่องหมาย ✦ คือค่าที่ระบบแนะนำ: หมวดเดาจากชื่อสินค้า · SN ตามหมวด · ราคาจากราคาอ้างอิงหรือราคาขายจริงเฉลี่ย 90 วัน\nช่องขอบแดง = ยังขาด · ติ๊กออกได้ถ้าไม่อยากเปิดตัวนั้น", "Values marked ✦ are suggestions: category guessed from the name · SN by category · price from the reference or 90-day average sold price.\nRed border = missing · untick any item you don't want to enable.", "带 ✦ 的是系统建议值：类别按名称推断 · SN 按类别 · 价格取参考价或 90 天实售均价。\n红框 = 缺失 · 不想上架的可取消勾选。"],
      },
      {
        target: "prod-activate-setall",
        title: ["ตั้งค่าทีเดียวทุกแถวที่ติ๊ก", "Set values for all ticked rows", "批量设置勾选行"],
        body: ["เลือกหมวดหมู่ / ติดตาม SN / แบรนด์ / ราคา จากแถบนี้ ระบบจะใส่ให้ทุกแถวที่ติ๊กอยู่ทันที ประหยัดเวลามากเมื่อเป็นสินค้ากลุ่มเดียวกัน", "Pick category / SN tracking / brand / price here and it's applied to every ticked row — a big time-saver for similar items.", "在此选择类别/SN 跟踪/品牌/价格，立即应用到所有勾选行，同类商品时非常省时。"],
      },
      {
        target: "prod-activate-filter",
        title: ["ดูว่าตัวไหนพร้อม", "See what's ready", "查看哪些已就绪"],
        body: ["สลับ \"พร้อมเปิด\" / \"ยังขาดข้อมูล\" เพื่อเก็บตกเฉพาะตัวที่ยังไม่ครบ", "Switch between \"Ready\" and \"Missing info\" to mop up incomplete items.", "切换「就绪」/「缺信息」，补齐未完成的商品。"],
      },
      {
        target: "prod-activate-submit",
        title: ["ใส่เหตุผลแล้วกดเปิดขาย", "Add a reason and enable", "填写原因后上架"],
        body: ["พิมพ์เหตุผล (อย่างน้อย 3 ตัวอักษร เก็บในประวัติ) เลือก \"เปิดขายทันที\" หรือ \"บันทึกการตรวจ (ยังไม่เปิด)\" แล้วกดปุ่มสีม่วง\nตัวที่ยังขาดข้อมูลจะถูกข้าม ไม่ทำให้ทั้งชุดล้ม", "Type a reason (3+ characters, logged), choose \"Enable now\" or \"Save review only\", then press the purple button.\nIncomplete items are skipped — they don't block the rest.", "填写原因（至少 3 个字符，记入历史），选「立即上架」或「仅保存」，再点紫色按钮。\n缺信息的会被跳过，不影响其他商品。"],
        tip: ["ราคาที่ตั้งในแผงนี้บันทึกเป็น 1 ชุด ย้อนกลับทั้งชุดได้ที่ ตั้งราคา › ประวัติราคา", "Prices set here are saved as one batch — undo it under Pricing › Price history.", "此处设置的价格保存为一批，可在 定价 › 价格历史 整批撤销。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ผลลัพธ์แสดงที่ด้านล่างแผง (สำเร็จ/ไม่สำเร็จพร้อมเหตุผล) สินค้าที่เปิดแล้วขายที่หน้าร้านได้ภายในไม่กี่นาที\nปิดโหมดแก้ไขเมื่อทำเสร็จ", "Results appear at the bottom (succeeded / failed with reasons). Enabled items reach the stores within minutes.\nSwitch editing off when finished.", "结果显示在面板底部（成功/失败及原因）。上架商品几分钟内可在门店销售。\n完成后关闭编辑。"],
      },
    ],
  },

  // ───────────── 4) ระงับขาย / กันสต๊อก ─────────────
  {
    id: "product-sale-controls",
    group: "product",
    title: ["ระงับขาย / กันสต๊อก", "Block sales / hold stock", "停售 / 锁定库存"],
    summary: ["หยุดขายสินค้าบางสาขาหรือทุกสาขา หรือกันจำนวนไว้ให้ลูกค้าจอง/ออนไลน์", "Stop selling an item at some or all branches, or set stock aside for a reservation or online", "在部分或全部门店停售，或为预订/线上锁定库存"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=products",
    minutes: 3,
    perm: "product.sale_block",
    steps: [
      {
        title: ["ควบคุมการขาย 2 แบบ", "Two kinds of sales control", "两种销售控制"],
        body: ["ระงับขาย = หน้าร้านใส่สินค้านั้นลงตะกร้าไม่ได้ เช่น สินค้ามีปัญหา รอเรียกคืน ราคายังไม่ถูก\nกันสต๊อก = กันจำนวนไว้ไม่ให้ขาย (ของยังอยู่ในคลัง) เช่น ลูกค้าจองไว้ หรือกันไว้ให้ออนไลน์", "Block sales = stores can't add the item to a cart (recall, wrong price…).\nHold stock = set a quantity aside so it can't be sold (still on hand), e.g. a customer reservation or online allocation.", "停售 = 门店无法将商品加入购物车（问题品、待召回、价格未定等）。\n锁定库存 = 预留数量不可销售（仍在库），如客户预订或留给线上。"],
      },
      {
        path: "/admin/products?tab=products",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่ม \"ระงับขาย/กันสต๊อก\" จะปรากฏบนแถบเครื่องมือ", "Tick \"Enable editing\" — the \"Block / hold\" button appears in the toolbar.", "勾选「开启编辑」，工具栏出现「停售/锁定」按钮。"],
      },
      {
        target: "prod-catalog-grid",
        title: ["เลือกสินค้า", "Select products", "选择商品"],
        body: ["ค้นหาสินค้า แล้วลากคลุมแถวที่ต้องการ (เลือกหลายตัวได้)\nหรือคลิกขวาที่แถว › \"ระงับขาย\" / \"กันสต๊อกสินค้านี้\"", "Search for the product, then drag across the rows you want (several is fine).\nOr right-click a row › \"Block sales\" / \"Hold stock for this product\".", "搜索商品后拖选所需行（可多选）。\n或右键行 ›「停售」/「锁定此商品库存」。"],
        tip: ["ไม่เลือกแถวแล้วกดปุ่ม = เปิดดูรายการที่มีผลอยู่ทั้งหมด (ยกเลิก/ปล่อยได้)", "Pressing the button with nothing selected just shows active entries (lift / release them there).", "不选行直接点按钮 = 查看所有生效记录（可解除/释放）。"],
      },
      {
        target: "prod-sale-controls-btn",
        action: "click",
        title: ["กดปุ่มระงับขาย/กันสต๊อก", "Click Block / hold", "点击停售/锁定"],
        body: ["แผงควบคุมการขายจะเปิดด้านขวา", "The sales-control panel opens on the right.", "右侧打开销售控制面板。"],
      },
      {
        target: "prod-ctl-tabs",
        title: ["เลือกแท็บ", "Pick a tab", "选择标签"],
        body: ["\"ระงับขาย\" หรือ \"กันสต๊อก\" — แต่ละแท็บมีฟอร์มของตัวเองและรายการที่มีผลอยู่", "\"Block sales\" or \"Hold stock\" — each tab has its own form and active list.", "「停售」或「锁定库存」— 每个标签有各自表单与生效列表。"],
      },
      {
        target: "prod-ctl-form",
        title: ["กรอกรายละเอียด", "Fill in the details", "填写详情"],
        body: ["ระงับขาย: เลือกทุกสาขาหรือบางสาขา · เหตุผล (หน้าร้านเห็น) · ถึงวันที่ (ไม่ใส่ = จนกว่าจะยกเลิก)\nกันสต๊อก: สินค้า · สาขา · จำนวน · หมดอายุ · เหตุผล เช่น ชื่อลูกค้าที่จอง/เลขออเดอร์\nกดชิปเหตุผลสำเร็จรูปเพื่อกรอกเร็วขึ้น", "Block: all or some branches · reason (shown in store) · until (empty = until lifted).\nHold: product · branch · qty · expiry · reason, e.g. customer name / order no.\nTap a preset reason chip to fill it faster.", "停售：全部或部分门店 · 原因（门店可见）· 截止日期（留空 = 直到解除）。\n锁定：商品 · 门店 · 数量 · 到期 · 原因（如预订客户名/订单号）。\n可点预设原因快速填写。"],
        tip: ["ระงับขายรวมถึงของแถมด้วย — ถ้าสินค้าเป็นของแถม ระบบจะเปลี่ยนไปใช้ของแถมสำรองให้", "Blocks also cover gifts — if the item is a gift, the backup gift is used instead.", "停售也适用于赠品 — 若该商品为赠品，系统会改用备选赠品。"],
      },
      {
        target: "prod-ctl-list",
        title: ["รายการที่มีผลอยู่", "Active entries", "生效记录"],
        body: ["เห็นว่าใครตั้ง เมื่อไร ถึงเมื่อไร กด \"ยกเลิกระงับ\" หรือ \"ปล่อย\" เมื่อหมดความจำเป็น ทุกครั้งบันทึกประวัติ", "See who set it, when and until when. Press \"Lift\" or \"Release\" when no longer needed — everything is logged.", "可见设置人、时间与截止。完成后点「解除」或「释放」，所有操作均有记录。"],
      },
      {
        title: ["มีผลทันที", "Takes effect immediately", "立即生效"],
        body: ["ระงับขาย: เซิร์ฟเวอร์ปฏิเสธบิลที่มีสินค้านี้จริง · กันสต๊อก: ยอด \"ขายได้\" ลดลงทันทีแต่ของในคลังไม่หาย\nอย่าลืมยกเลิก/ปล่อยเมื่อจบงาน", "Block: the server really rejects bills with this item · Hold: \"available\" drops at once but on-hand stays.\nRemember to lift / release when done.", "停售：服务器会真正拒绝含该商品的账单 · 锁定：「可售」立即减少，但库存不变。\n结束后记得解除/释放。"],
      },
    ],
  },

  // ───────────── 5) ตั้งราคาด้วยตาราง Excel ─────────────
  {
    id: "product-price-sheet",
    group: "product",
    title: ["ตั้งราคาหลัก/ราคาโปรด้วยตาราง Excel", "Set prices in the Excel-style sheet", "用 Excel 表设置标价/促销价"],
    summary: ["กรอกราคาหลายสินค้าในตารางเหมือน Excel · บันทึกร่าง/แชร์ได้ · ตรวจด้วยกฎ + AI ก่อนใช้จริง", "Type many prices in an Excel-like grid · save/share drafts · rules + AI check before applying", "像 Excel 一样批量填价 · 可存草稿/分享 · 应用前规则+AI 检查"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=pricing&sub=sheet",
    minutes: 5,
    perm: "price.list",
    steps: [
      {
        title: ["ที่ตั้งราคาหลัก", "Where list prices are set", "设置标价的地方"],
        body: ["ราคาหลัก (ราคาปกติ) คือราคาที่หน้าร้านใช้เมื่อไม่มีโปร\nตาราง Excel นี้ตั้งได้ทั้งราคาหลักใหม่และราคาพิเศษ/ส่วนลดพร้อมช่วงวัน กรอกเสร็จแล้วระบบตรวจก่อนใช้จริงเสมอ", "The list price is what stores charge when there's no promo.\nThis sheet sets new list prices and special prices/discounts with dates; everything is checked before it goes live.", "标价是无促销时门店使用的价格。\n此表可设置新标价及带日期的特价/折扣，生效前系统都会检查。"],
      },
      {
        path: "/admin/products?tab=pricing&sub=sheet",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ช่องในตารางจึงจะกรอกได้", "Tick \"Enable editing\" so the cells become editable.", "勾选「开启编辑」后才能在表格中填写。"],
      },
      {
        target: "prod-pricing-subtabs",
        title: ["แท็บย่อยของการตั้งราคา", "Pricing sub-tabs", "定价子标签"],
        body: ["ตั้งราคา (ตาราง Excel) · ราคาช่วงเวลา / โปร · ประวัติราคา\nสลับไปมาได้ ค่าที่กรอกในตารางไม่หาย", "Set prices (Excel sheet) · Period prices / promos · Price history.\nSwitching tabs keeps what you typed.", "定价（Excel 表）· 时段价/促销 · 价格历史。\n切换标签不会丢失已填内容。"],
      },
      {
        target: "prod-sheet-scope",
        title: ["เลือกสินค้าที่จะตั้งราคา", "Choose what to price", "选择要定价的商品"],
        body: ["กดเพื่อเลือกแบรนด์ หมวด สถานะ แล้วติ๊กเฉพาะสินค้าที่ต้องการ ตารางจะเหลือแค่นั้น ทำงานง่ายขึ้น", "Pick brands, categories and status, then tick just the products you need — the sheet shrinks to them.", "选择品牌、类别、状态，再勾选需要的商品，表格只显示这些。"],
      },
      {
        target: "prod-sheet-grid",
        title: ["กรอกในช่องสีเหลือง", "Type in the yellow cells", "在黄色格中填写"],
        body: ["ช่องเหลือง = กรอกได้: ราคาหลักใหม่ · ราคาพิเศษ/ส่วนลด · เริ่ม/ถึง · สาขา · ประเภทราคา · ปัดเศษ · ชื่อโปร\nใช้คีย์บอร์ดเหมือน Excel: ลูกศร/Tab/Enter · ⌘C/⌘V · ⌘D เติมลง · ⌘Z ย้อน · ⌘S บันทึกร่าง", "Yellow = editable: new list price · special price/discount · start/end · branches · price type · rounding · promo name.\nKeyboard works like Excel: arrows/Tab/Enter · ⌘C/⌘V · ⌘D fill down · ⌘Z undo · ⌘S save draft.", "黄色格可编辑：新标价 · 特价/折扣 · 开始/结束 · 门店 · 价格类型 · 取整 · 促销名。\n键盘操作同 Excel：方向键/Tab/Enter · ⌘C/⌘V · ⌘D 向下填充 · ⌘Z 撤销 · ⌘S 保存草稿。"],
        tip: ["ช่องสาขาเว้นว่าง = ทุกสาขา · ราคาเป็นราคารวม VAT", "Empty branch cell = all branches · prices include VAT.", "门店留空 = 所有门店 · 价格含税。"],
      },
      {
        target: "prod-sheet-paste",
        title: ["วางจาก Excel ตาม SKU", "Paste from Excel by SKU", "按 SKU 从 Excel 粘贴"],
        body: ["มีราคาอยู่ในไฟล์ Excel แล้ว? คัดลอก 2 คอลัมน์ \"SKU + ราคา\" มาวางที่นี่ ระบบจับคู่ให้ตาม SKU ไม่ต้องเรียงแถวให้ตรง", "Already have prices in Excel? Copy two columns \"SKU + price\" and paste here — matched by SKU, row order doesn't matter.", "Excel 里已有价格？复制「SKU + 价格」两列粘贴到这里，按 SKU 自动匹配，无需对齐行。"],
      },
      {
        target: "prod-sheet-drafts",
        title: ["ร่าง · แชร์ · เวอร์ชัน", "Drafts · sharing · versions", "草稿 · 分享 · 版本"],
        body: ["บันทึกเป็นร่างบนเซิร์ฟเวอร์ได้หลายร่าง เปิดต่อจากเครื่องอื่นได้ แชร์ให้หัวหน้าตรวจก่อน และย้อนเวอร์ชันได้\nระบบบันทึกอัตโนมัติระหว่างกรอก", "Save several drafts on the server, continue on another device, share with a manager to check, and restore older versions.\nAutosaves while you type.", "可在服务器保存多份草稿，换设备继续，分享给主管审核，并可恢复旧版本。\n填写时自动保存。"],
      },
      {
        target: "prod-sheet-submit",
        title: ["ตรวจแล้วตั้งราคาจริง", "Check, then apply", "检查后正式定价"],
        body: ["กด \"ตรวจ (กฎ + AI) แล้วตั้งราคาจริง\" ระบบตรวจทุกแถว (ต่ำกว่าทุน ราคาผิดปกติ โปรสูงกว่าราคาหลัก ฯลฯ) แสดงผ่าน/เตือน/ผิด\nตรวจข้อสังเกตแล้วติ๊กยืนยัน จากนั้นกดยืนยันนำเข้า", "Press \"Check (rules + AI) & apply\". Every row is checked (below cost, odd prices, promo above list…) and marked pass / warn / error.\nReview the notes, tick to acknowledge, then confirm.", "点「检查（规则 + AI）并应用」，逐行检查（低于成本、价格异常、促销价高于标价等），标记通过/警告/错误。\n阅读提示并勾选确认后提交。"],
        tip: ["ทุกครั้งที่ยืนยันเก็บเป็น 1 ชุด — ผิดพลาดย้อนกลับทั้งชุดได้ที่ \"ประวัติราคา\"", "Each confirmation is one batch — undo the whole batch in \"Price history\" if needed.", "每次确认为一批 — 出错可在「价格历史」整批撤销。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["หน้าร้านใช้ราคาใหม่ตามช่วงที่ตั้ง ถ้าต้องการโปรที่มีวันเริ่ม-จบชัดเจน ดูคู่มือ \"ราคาช่วงเวลา / โปร\" ต่อได้เลย\nปิดโหมดแก้ไขเมื่อทำเสร็จ", "Stores pick up the new prices for the set period. For promos with clear start/end dates, see \"Period prices / promos\" next.\nSwitch editing off when done.", "门店将按设定时段使用新价格。需要明确起止日期的促销，请继续看「时段价/促销」。\n完成后关闭编辑。"],
      },
    ],
  },

  // ───────────── 6) ราคาช่วงเวลา / โปร ─────────────
  {
    id: "product-period-price",
    group: "product",
    title: ["ตั้งราคาช่วงเวลา / ราคาโปร", "Period prices / promo prices", "时段价格 / 促销价"],
    summary: ["ราคาที่ทับราคาหลักตามวันที่และสาขา หมดช่วงแล้วกลับราคาปกติเอง ไม่ต้องกดอะไรที่หน้าร้าน", "Prices that override the list price by date and branch and revert on their own — nothing to tap at the till", "按日期和门店覆盖标价，到期自动恢复 — 门店无需操作"],
    pages: ["/admin/products"],
    start: "/admin/products?tab=pricing&sub=period",
    minutes: 4,
    perm: "price.period",
    steps: [
      {
        title: ["ราคาช่วงเวลาคืออะไร", "What is a period price?", "什么是时段价格"],
        body: ["ใช้เมื่ออยากให้ราคาลดลงเองในช่วงหนึ่ง เช่น ราคาโปรทั้งเดือน หรือ Payday\nตั้งได้ทั้งราย SKU รายหมวด หรือทั้งแบรนด์ เลือกสาขาได้ หมดเวลาแล้วกลับเป็นราคาหลักเอง", "Use it when the price itself should drop for a while, e.g. a month-long promo or Payday.\nSet it per SKU, category or whole brand, for chosen branches; it reverts to the list price automatically.", "用于某段时间内自动降价，如整月促销或发薪日。\n可按 SKU、类别或整个品牌设置，可选门店，到期自动恢复标价。"],
      },
      {
        path: "/admin/products?tab=pricing&sub=period",
        target: "prod-edit-mode",
        action: "click",
        title: ["เปิดโหมดแก้ไข", "Turn on editing", "开启编辑"],
        body: ["ติ๊ก \"เปิดโหมดแก้ไข\" ปุ่ม \"ตั้งราคารายกลุ่มสินค้า\" จะปรากฏมุมขวาบน", "Tick \"Enable editing\" — the \"Group pricing\" button appears top-right.", "勾选「开启编辑」，右上角出现「按商品组定价」按钮。"],
      },
      {
        target: "prod-period-bar",
        title: ["ดูราคาช่วงเวลารายเดือน", "Browse by month", "按月查看"],
        body: ["เลื่อนเดือนด้วยลูกศร ค้นชื่อโปร หรือกรองประเภทราคา\nแต่ละรายการบอกสถานะ (กำลังใช้ / รอเริ่ม / หยุดอยู่ / หมดแล้ว) และ \"มีผลจริงไหม\" กี่สินค้า", "Move between months with the arrows, search a promo name or filter by price type.\nEach rule shows its status (Live / Upcoming / Paused / Ended) and how many products it actually applies to.", "用箭头切换月份，搜索促销名或按价格类型筛选。\n每条规则显示状态（生效中/待开始/已暂停/已结束）及实际生效商品数。"],
        tip: ["กติกาเมื่อโปรทับกัน: ราย SKU ชนะรายหมวด ชนะทั้งแบรนด์ · ระดับเดียวกัน โปรที่เริ่มทีหลังชนะ · สินค้าราคาหลัก 0 คิดราคาโปรไม่ได้", "When rules overlap: SKU beats category beats brand · same level: the later start wins · list price 0 means the rule can't apply.", "规则重叠时：SKU > 类别 > 品牌 · 同级时后开始者优先 · 标价为 0 时规则无法计算。"],
      },
      {
        target: "prod-group-pricing",
        action: "click",
        title: ["สร้างราคาช่วงเวลาใหม่", "Create a new period price", "新建时段价格"],
        body: ["กด \"ตั้งราคารายกลุ่มสินค้า\" แผงตั้งราคาช่วงเวลาจะเปิดขึ้น", "Click \"Group pricing\" to open the period-price panel.", "点「按商品组定价」打开时段价格面板。"],
      },
      {
        title: ["กรอกทีละส่วน", "Fill it in section by section", "逐项填写"],
        body: ["① ชื่อและประเภทราคา เช่น \"โปรเดือน ธ.ค. 70mai\"\n② ใช้กับสินค้าไหน: เลือก SKU / ทั้งหมวด / ทั้งแบรนด์\n③ ราคา: ตั้งเป็นราคาใหม่ หรือลดบาท/ลด % + ปัดเศษ — ดูตัวอย่างราคาที่หน้าร้านจะเห็นได้ทันที\n④ ช่วงเวลา (เลือกเฉพาะวัน/เวลาได้) และสาขาที่ใช้ราคานี้", "① Name and price type, e.g. \"Dec 70mai promo\".\n② Which products: SKUs / whole category / whole brand.\n③ Price: a new price, or baht/% off + rounding — the store-price preview updates live.\n④ Period (optionally certain days/hours) and the branches that use it.", "① 名称与价格类型，如「12月 70mai 促销」。\n② 适用商品：SKU / 整个类别 / 整个品牌。\n③ 价格：新价格，或减额/减% + 取整 — 实时预览门店价格。\n④ 时段（可限特定日期/时间）与适用门店。"],
        tip: ["หน้าร้านอัปเดตราคาภายใน ~5 นาที และเซิร์ฟเวอร์ตรวจราคาซ้ำทุกบิล", "Stores refresh prices within ~5 minutes and the server re-checks every bill.", "门店约 5 分钟内更新价格，服务器会复核每张账单。"],
      },
      {
        title: ["บันทึก แล้วตรวจผล", "Save, then check the result", "保存并检查结果"],
        body: ["กด \"บันทึกราคา\" รายการใหม่จะขึ้นในตาราง ดูคอลัมน์ \"มีผลจริงไหม\" ถ้าขึ้นว่าไม่มีผล ระบบบอกเหตุผล เช่น ถูกกฎที่เจาะจงกว่าทับ หรือสินค้ายังปิดขาย", "Press \"Save price\". The new rule appears in the list; check \"Actually applied?\" — if not, the reason is shown (overridden by a more specific rule, items off sale…).", "点「保存价格」，新规则出现在列表中。查看「是否生效」— 若未生效会显示原因（被更具体的规则覆盖、商品未上架等）。"],
      },
      {
        title: ["จัดการระหว่างทาง", "Manage it along the way", "过程中管理"],
        body: ["ในแต่ละรายการกดได้: แก้ไข · หยุดชั่วคราว/ใช้ต่อ · ทำซ้ำเดือนถัดไป · ยกเลิกกฎ (หน้าร้านกลับไปใช้ราคาหลักทันที)\nกดลูกศรเพื่อดูสินค้าที่ได้ราคานี้จริง", "Per rule you can: edit · pause / resume · duplicate to next month · cancel (stores return to the list price at once).\nUse the arrow to see which products actually get this price.", "每条规则可：编辑 · 暂停/恢复 · 复制到下月 · 取消（门店立即恢复标价）。\n点箭头查看实际获得该价格的商品。"],
      },
      {
        title: ["เรียบร้อย", "All done", "完成"],
        body: ["อยากได้โปรที่พนักงานกดเลือกเอง เช่น ซื้อแถม หรือคูปองท้ายบิล ให้ใช้หน้า แคมเปญ › \"สร้างโปร\" แทน (ดูคู่มือหมวดโปรโมชั่น)", "Need a promo staff apply by tapping — buy-and-get gifts or bill coupons? Use Campaigns › \"New promotion\" instead (see the Promotions guides).", "需要店员手动选择的促销（买赠、整单券）？请改用 活动 ›「新建促销」（见促销指南）。"],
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
