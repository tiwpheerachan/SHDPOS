import type { GuideTopic } from "../types";

// สต๊อก & SN — หน้า /admin/inventory (แท็บ ?tab=overview|branches|products|ledger|advice) + /admin/serials
export const STOCK: GuideTopic[] = [
  // ───────────── 1) ภาพรวมสต๊อก ─────────────
  {
    id: "stock-overview",
    group: "stock",
    title: ["ดูภาพรวมสต๊อก", "Stock overview", "库存概览"],
    summary: ["ยอดคงเหลือ พร้อมขาย จอง ระหว่างทาง กราฟเข้า-ออกรายวัน และสินค้าที่เคลื่อนไหวมากสุด", "On-hand, available, reserved, in transit, daily in/out chart and top movers", "在库、可售、预留、在途、每日进出图表与变动最多的商品"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=overview",
    minutes: 3,
    perm: "inventory.view",
    steps: [
      {
        title: ["สต๊อกทั้งหมดในหน้าเดียว", "All your stock on one page", "一页看清全部库存"],
        body: ["หน้านี้บอกว่ามีของเท่าไร ขายได้เท่าไร และทุกการเข้า-ออกเกิดเมื่อไร เพราะอะไร ใครทำ — สืบย้อนได้ทุกชิ้น", "This page shows how much you have, how much can be sold, and when, why and by whom every movement happened — every unit is traceable.", "此页显示库存多少、可售多少，以及每次进出的时间、原因和操作人 — 每件都可追溯。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-tabs",
        title: ["5 แท็บของหน้าสต๊อก", "The five stock tabs", "库存页 5 个标签"],
        body: ["ภาพรวม · รายสาขา · สินค้า & SN · สมุดเข้า-ออก · คำแนะนำ & แจ้งเตือน\nแต่ละแท็บมีคู่มือแยก กดปุ่มคู่มือเพื่อเลือกเรียนต่อได้", "Overview · By branch · Products & serials · In/out ledger · Advice & alerts.\nEach tab has its own guide — open the guide button to continue.", "概览 · 按门店 · 商品与SN · 进出流水 · 建议与提醒。\n每个标签都有独立指南，可通过指南按钮继续学习。"],
      },
      {
        target: "stock-branch-filter",
        title: ["เลือกสาขาและช่วงวัน", "Pick a branch and period", "选择门店与时段"],
        body: ["เลือกทุกสาขาหรือสาขาเดียว และช่วง 7 / 30 / 90 วัน ตัวเลขและกราฟทั้งหน้าจะเปลี่ยนตาม", "Choose all branches or one, and a 7 / 30 / 90-day window — every number and chart follows.", "选择全部或单个门店，以及 7/30/90 天，页面数字与图表随之变化。"],
      },
      {
        target: "stock-integrity",
        title: ["สมุดตรงกับยอดคงเหลือไหม", "Does the ledger match?", "流水与库存是否一致"],
        body: ["แถบเขียว = ทุกการเปลี่ยนยอดถูกบันทึกครบและตรงกับยอดคงเหลือ\nแถบแดง = มีบางรายการไม่ตรง ควรตรวจ · ถ้ามีรายการ \"ไม่ระบุที่มา\" ให้หาสาเหตุด้วย", "Green = every change is recorded and matches on-hand.\nRed = some rows don't match — investigate · entries \"without a source\" should be explained too.", "绿色 = 所有变动均有记录且与库存一致。\n红色 = 部分不一致，需检查 · 「无来源」记录也应查明原因。"],
      },
      {
        target: "stock-kpis",
        title: ["ตัวเลขสำคัญ", "Key figures", "关键数字"],
        body: ["คงเหลือ · พร้อมขาย · มูลค่าตามทุน (ถ้ามีสิทธิ์) · จอง · ระหว่างทาง · พักตรวจ · กันไว้ · หมด/ใกล้หมด\n\"พร้อมขาย\" คือของที่หน้าร้านขายได้จริง = คงเหลือ หักจอง พักตรวจ และที่กันไว้", "On hand · available · value at cost (if permitted) · reserved · in transit · quarantine · held · out/low.\n\"Available\" is what stores can really sell = on hand minus reserved, quarantined and held.", "在库 · 可售 · 成本价值（有权限时）· 预留 · 在途 · 待检 · 锁定 · 缺货/低库存。\n「可售」= 在库减去预留、待检和锁定，是门店真正能卖的数量。"],
      },
      {
        target: "stock-chart",
        title: ["กราฟเข้า-ออกรายวัน", "Daily in/out chart", "每日进出图表"],
        body: ["แท่งเขียว = เข้า · แท่งแดง = ออก · เส้น = ยอดคงเหลือสิ้นวัน\nติ๊ก \"ไม่รวมการปรับยอด\" เพื่อดูเฉพาะการเข้า-ออกจริง กด Excel เพื่อดาวน์โหลดตัวเลขรายวัน", "Green bars = in · red bars = out · line = closing on-hand.\nTick \"Hide adjustments\" to see real flow only; Excel downloads the daily figures.", "绿柱 = 入 · 红柱 = 出 · 折线 = 日末库存。\n勾选「隐藏调整」只看真实进出；Excel 可下载每日数据。"],
      },
      {
        target: "stock-movers",
        title: ["แยกประเภท และสินค้าเคลื่อนไหวมาก", "By type and top movers", "按类型与变动最多"],
        body: ["ซ้าย: ยอดเปลี่ยนแยกตามประเภท (ขาย คืน รับโอน โอนออก ปรับยอด…) กดเพื่อเปิดสมุดเฉพาะประเภทนั้น\nขวา: สินค้าที่ออก/เข้ามากที่สุด กดเพื่อตามรอยสินค้านั้น", "Left: changes by type (sale, return, transfer in/out, adjustment…) — click to open the ledger for that type.\nRight: most-out / most-in products — click to trace a product.", "左：按类型的变动（销售、退货、调入/调出、调整…），点击打开该类型流水。\n右：出入库最多的商品，点击追溯该商品。"],
      },
      {
        target: "share-button",
        title: ["บันทึกมุมมอง / แชร์", "Save a view / share", "保存视图 / 分享"],
        body: ["บันทึกแท็บ สาขา และช่วงวันที่ใช้บ่อยเป็นมุมมอง หรือแชร์ลิงก์ภาพนิ่งให้หัวหน้าดู (ไม่แสดงมูลค่าต้นทุน)", "Save your usual tab, branch and period as a view, or share a snapshot link with your manager (cost values hidden).", "将常用的标签、门店和时段保存为视图，或分享快照链接给主管（不显示成本价值）。"],
      },
      {
        title: ["ต่อไปทำอะไรดี", "What next?", "下一步"],
        body: ["อยากรู้ว่า SN ไหนอยู่สาขาไหน → คู่มือ \"สินค้า & SN\"\nอยากรู้ว่าควรเติมของหรือโอนอะไร → คู่มือ \"คำแนะนำเติมของ / โอน\"", "Where is each serial? → \"Products & serials\" guide.\nWhat to restock or transfer? → \"Restock / transfer advice\" guide.", "想知道 SN 在哪家门店 →「商品与SN」指南。\n想知道该补货或调拨什么 →「补货/调拨建议」指南。"],
      },
    ],
  },

  // ───────────── 2) สินค้า & SN ─────────────
  {
    id: "stock-products-sn",
    group: "stock",
    title: ["สินค้า & SN: หาว่าอยู่สาขาไหน", "Products & serials: where is it?", "商品与SN：在哪家门店"],
    summary: ["ดูรายสินค้า → แยกรายสาขา → SN ทุกตัว (อยู่ไหน สถานะ ขายเมื่อ) กดเลขบิลดูบิลเต็ม", "Product → by branch → every serial (where, status, sold when) — click a bill to open it", "商品 → 按门店 → 每个 SN（位置、状态、售出时间），点单号看完整账单"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=products",
    minutes: 4,
    perm: "inventory.view",
    steps: [
      {
        title: ["ตาราง 2 ชั้นที่เชื่อมกัน", "Two linked tables", "两层联动表格"],
        body: ["ชั้นแรกคือรายสินค้า (ยอด/SN รวม) กดสินค้าเพื่อลงไปชั้นที่สอง: แยกรายสาขา และรายการ SN ทุกตัวของสินค้านั้น", "Level 1 lists products (totals and serial counts). Click a product to drill into level 2: its branches and every serial.", "第一层为商品列表（数量/SN 汇总），点击商品进入第二层：按门店拆分及该商品全部 SN。"],
      },
      {
        path: "/admin/inventory?tab=products",
        target: "stock-sn-search",
        title: ["ค้นหาสินค้า", "Search a product", "搜索商品"],
        body: ["พิมพ์ชื่อ SKU หรือแบรนด์ ตารางด้านล่างจะเหลือเฉพาะที่ตรง", "Type a name, SKU or brand — the table below narrows down.", "输入名称、SKU 或品牌，下方表格只显示匹配项。"],
      },
      {
        target: "stock-sn-chips",
        title: ["ตัวกรองด่วน", "Quick filters", "快速筛选"],
        body: ["มีของ · มี SN · SN ไม่เท่ายอด · มี SN ขายแล้ว ฯลฯ\n\"SN ไม่เท่ายอด\" = ยอดในระบบไม่ตรงกับจำนวน SN ที่อยู่ในสาขา ควรนับ/สแกนให้ครบ", "In stock · Serialized · Serial mismatch · Has sold serials, etc.\n\"Serial mismatch\" = on-hand doesn't equal the serials at the branch — a count is needed.", "有货 · 有SN · SN不符 · 有已售SN 等。\n「SN不符」= 系统库存与门店 SN 数不一致，需要盘点/扫码。"],
      },
      {
        target: "stock-sn-products",
        action: "click",
        title: ["กดที่สินค้า", "Click a product", "点击商品"],
        body: ["คอลัมน์บอกคงเหลือ พร้อมขาย พักตรวจ อยู่ที่สาขาไหนกี่ชิ้น SN ในสาขา SN ขายแล้ว และ \"ต่าง\"\nกดแถวสินค้าที่สนใจเพื่อดูรายละเอียด", "Columns show on-hand, available, quarantine, qty per branch, serials here, serials sold and \"Diff\".\nClick a product row to open its details.", "各列显示在库、可售、待检、各门店件数、在店SN、已售SN与「差异」。\n点击感兴趣的商品行查看详情。"],
      },
      {
        target: "stock-sn-branches",
        title: ["แยกรายสาขา", "Per-branch breakdown", "按门店拆分"],
        body: ["แต่ละสาขา: ยอดในระบบ · SN ในสาขา · SN ขายจากสาขานี้ · ต่าง\nกด \"ดู SN สาขานี้\" เพื่อกรองรายการ SN · \"ตามรอยสาขา\" ดูสต๊อกทั้งสาขา · \"ขอโอนจากสาขานี้\" เปิดใบขอโอนให้เลย", "Per branch: on-hand · serials here · serials sold here · diff.\n\"Serials here\" filters the list · \"Trace branch\" shows the branch's stock · \"Request transfer\" opens a transfer request.", "每个门店：系统库存 · 在店SN · 本店售出SN · 差异。\n「看本店SN」筛选列表 ·「追溯」查看门店库存 ·「申请调拨」直接打开调拨申请。"],
      },
      {
        target: "stock-sn-list",
        title: ["SN ทุกตัว", "Every serial", "全部 SN"],
        body: ["SN · สถานะ · อยู่ที่/ขายจาก · รับเข้า · อายุในคลัง · ขายเมื่อ · เลขบิล\nกดแถวที่มีเลขบิล = เปิดรายละเอียดบิลเต็ม · กดตัว SN = ดูเส้นทางของชิ้นนั้น", "Serial · status · location / sold from · received · age · sold at · bill.\nClick a row with a bill = full bill details · click the serial itself = its journey.", "SN · 状态 · 位置/售出门店 · 入库 · 库龄 · 售出时间 · 单号。\n点有单号的行 = 打开完整账单 · 点 SN 本身 = 查看其流转。"],
        tip: ["ช่องค้นหาด้านบนตารางนี้ค้นได้ทั้ง SN และเลขบิล", "The search box above this table finds both serials and bill numbers.", "此表上方搜索框可同时搜 SN 和单号。"],
      },
      {
        title: ["ต่อจากนี้", "From here", "接下来"],
        body: ["เจอยอดไม่ตรง? ใช้ปุ่ม \"พิมพ์ใบนับ\" หรือ \"สร้างใบนับ SN\" ในหน้าเดียวกัน (ดูคู่มือ \"พิมพ์ใบนับ / สร้างใบนับ SN\")\nปุ่ม Excel ดาวน์โหลดได้ทั้งรายสินค้าและรายการ SN", "Found a mismatch? Use \"Print count sheet\" or \"Open serial count\" on this screen (see the count-sheet guide).\nExcel exports both the product list and the serial list.", "发现不一致？在此页使用「打印盘点单」或「创建盘点」（见盘点指南）。\nExcel 可导出商品列表和 SN 列表。"],
      },
    ],
  },

  // ───────────── 3) ตามรอย SN / สินค้า ─────────────
  {
    id: "stock-trace-sn",
    group: "stock",
    title: ["ตามรอย SN / สินค้า", "Trace a serial or product", "追溯 SN / 商品"],
    summary: ["สแกน SN แล้วรู้ทันทีว่าเป็นสินค้าอะไร อยู่ไหน เดินทางผ่านที่ไหนมา และสถานะประกัน", "Scan a serial to see the product, where it is, its journey and warranty", "扫描 SN 即可看到商品、位置、流转路径与保修"],
    pages: ["/admin/serials", "/admin/inventory"],
    start: "/admin/serials",
    minutes: 3,
    perm: "inventory.view",
    steps: [
      {
        title: ["ชิ้นนี้ไปไหนมาบ้าง", "Where has this unit been?", "这件商品去过哪里"],
        body: ["ใช้เมื่อลูกค้านำเครื่องมาเคลม หาของไม่เจอ หรืออยากรู้ว่าชิ้นนี้ขายไปบิลไหน\nทุกการรับเข้า โอน ขาย คืน ของ SN นั้นจะเรียงเป็นไทม์ไลน์", "Use it for warranty claims, missing units or finding which bill sold a unit.\nEvery receipt, transfer, sale and return of that serial is laid out as a timeline.", "适用于保修、找不到货或查询售出单号。\n该 SN 的每次入库、调拨、销售、退货都会按时间线排列。"],
      },
      {
        path: "/admin/serials",
        target: "stock-serial-input",
        title: ["ยิงบาร์โค้ดหรือพิมพ์ SN", "Scan or type the SN", "扫码或输入 SN"],
        body: ["ยิงบาร์โค้ด SN หรือพิมพ์แล้วกด Enter / ค้นหา", "Scan the serial barcode, or type it and press Enter / Find.", "扫描 SN 条码，或输入后按回车/查询。"],
        tip: ["หน้าสต๊อกก็มีช่อง \"ตามรอย SN\" มุมขวาบน ใช้ได้เหมือนกันโดยไม่ต้องเปลี่ยนหน้า", "The stock page also has a \"Trace a serial\" box top-right — same result without leaving the page.", "库存页右上角也有「追溯SN」框，无需切换页面。"],
      },
      {
        target: "stock-serial-recent",
        title: ["ลองกด SN ล่าสุด", "Try a recent serial", "试试最近的 SN"],
        body: ["ยังไม่มี SN ในมือ? กด SN ที่เพิ่งเคลื่อนไหวในระบบเพื่อลองดูผลลัพธ์ หลังสแกนแล้วจะมีประวัติสแกนรอบนี้ให้กดกลับมาดูได้", "No serial at hand? Click a recently active one to see what the result looks like. After scanning, your scan history appears here.", "手头没有 SN？点一个最近变动的 SN 查看结果。扫描后此处会显示本次扫描记录。"],
      },
      {
        target: "stock-serial-actions",
        title: ["ข้อมูลสินค้าและปุ่มลัด", "Product info and shortcuts", "商品信息与快捷按钮"],
        body: ["เห็นรูป ชื่อ SKU ราคา สถานะ (อยู่ในคลัง / ระหว่างทาง / ขายแล้ว …) อายุในระบบ จำนวนสาขาที่ผ่าน และประกันเหลือกี่วัน\nปุ่ม คัดลอก · แชร์ลิงก์ · พิมพ์ป้าย", "See the photo, name, SKU, price, status (in stock / in transit / sold…), age, branches visited and warranty left.\nButtons: copy · share link · print label.", "可见图片、名称、SKU、价格、状态（在库/在途/已售…）、在系统时长、经过门店数与剩余保修。\n按钮：复制 · 分享链接 · 打印标签。"],
      },
      {
        target: "stock-serial-journey",
        title: ["เส้นทางของชิ้นนี้", "This item's journey", "此件商品的流转"],
        body: ["ไทม์ไลน์ทุกเหตุการณ์: รับเข้า ส่งออก ขายออก ส่งคืน พักตรวจ ผลต่าง พร้อมเวลา สาขา เอกสาร และอยู่ที่แต่ละที่นานเท่าไร", "A timeline of every event — received, shipped, sold, returned, quarantined, discrepancy — with time, branch, document and how long it stayed.", "所有事件的时间线 — 入库、出库、售出、退回、暂扣、差异 — 含时间、门店、单据与停留时长。"],
        tip: ["ถ้า POS กับคลังกลาง (JST) เห็นสถานะไม่ตรงกัน ระบบจะขึ้นคำเตือนพร้อมบอกว่าควรทำอะไร", "If POS and the central warehouse (JST) disagree, a warning explains what to do.", "若 POS 与中央仓（JST）状态不一致，会提示应如何处理。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-sn-trace",
        title: ["ตามรอยจากหน้าสต๊อก", "Trace from the stock page", "从库存页追溯"],
        body: ["พิมพ์ SN ในช่องนี้แล้ว Enter แผงตามรอยสต๊อกจะเปิดด้านขวา เชื่อม 3 ระดับ: สาขา → สินค้า → SN กดไปมาและย้อนกลับได้\nระดับสินค้าบอกว่าอยู่สาขาไหน ล็อตไหน อายุเท่าไร (เข้าก่อน-ออกก่อน)", "Type a serial here and press Enter — the stock-trace panel opens, linking 3 levels: branch → product → serial; click through and go back.\nThe product level shows branches, lots and age (first-in, first-out).", "在此输入 SN 并回车，右侧打开库存追溯面板，连通 3 层：门店 → 商品 → SN，可来回点击与返回。\n商品层显示所在门店、批次与库龄（先进先出）。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["แชร์ลิงก์ SN ให้ทีมอื่นเปิดดูหน้าเดียวกันได้ทันที ถ้าเจอชิ้นที่หายหรือผิดสาขา ใช้คู่มือ \"พิมพ์ใบนับ / สร้างใบนับ SN\" ต่อ", "Share the serial link so others open the same page. Missing or misplaced units? Continue with the count-sheet guide.", "分享 SN 链接，他人可打开同一页面。若发现丢失或门店不符，请继续看盘点指南。"],
      },
    ],
  },

  // ───────────── 4) พิมพ์ใบนับ / สร้างใบนับ SN ─────────────
  {
    id: "stock-count-sheet",
    group: "stock",
    title: ["พิมพ์ใบนับ / สร้างใบนับ SN", "Print a count sheet / open a serial count", "打印盘点单 / 创建 SN 盘点"],
    summary: ["นับ SN ของสินค้าตัวเดียวในสาขาเดียว — พิมพ์ใบไปเดินนับ หรือสร้างใบนับให้หน้าร้านสแกน", "Count one product's serials at one branch — print a sheet, or open a count for the store to scan", "盘点单一商品在单一门店的 SN — 打印盘点单或创建盘点供门店扫码"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=products",
    minutes: 3,
    perm: "inventory.count",
    steps: [
      {
        title: ["นับเจาะจุดเมื่อยอดไม่ตรง", "Spot-count when numbers disagree", "数量不符时抽盘"],
        body: ["เมื่อ \"SN ไม่เท่ายอด\" ไม่ต้องนับทั้งร้าน แค่นับสินค้าตัวนั้นในสาขานั้น มี 2 วิธี:\n🖨️ พิมพ์ใบนับ — กระดาษมีรายการ SN ที่ควรอยู่ ให้ติ๊กพบ/ไม่พบ\n📋 สร้างใบนับ SN — เปิดงานนับให้หน้าร้านสแกนในระบบ", "When serials don't match, don't count the whole store — just that product at that branch. Two ways:\n🖨️ Print count sheet — a paper list of expected serials to tick found / missing.\n📋 Open serial count — creates a count job the store scans in the system.", "SN 不符时无需全店盘点，只盘该门店的该商品。两种方式：\n🖨️ 打印盘点单 — 纸质列出应有 SN，勾选有/无。\n📋 创建 SN 盘点 — 生成盘点任务，门店在系统中扫码。"],
      },
      {
        path: "/admin/inventory?tab=products",
        target: "stock-sn-chips",
        title: ["หาสินค้าที่ยอดไม่ตรง", "Find mismatched products", "找出不符的商品"],
        body: ["กด \"SN ไม่เท่ายอด\" เพื่อดูเฉพาะสินค้าที่ควรนับ", "Click \"Serial mismatch\" to list only products that need a count.", "点「SN不符」只看需要盘点的商品。"],
      },
      {
        target: "stock-sn-products",
        action: "click",
        title: ["เปิดสินค้านั้น", "Open the product", "打开该商品"],
        body: ["กดแถวสินค้าเพื่อดูรายสาขาและ SN ทุกตัว", "Click the product row to see its branches and every serial.", "点击商品行查看各门店与全部 SN。"],
      },
      {
        target: "stock-sn-branches",
        title: ["เลือกสาขาที่จะนับ", "Choose the branch to count", "选择要盘点的门店"],
        body: ["กด \"ดู SN สาขานี้\" ที่สาขาที่ยอดต่าง ปุ่มสร้างใบนับต้องเลือกสาขาก่อน", "Click \"Serials here\" on the branch with a difference — opening a count needs a branch first.", "在有差异的门店点「看本店SN」— 创建盘点需先选门店。"],
        tip: ["ถ้าเลือกสาขาที่ตัวกรองด้านบนของหน้าสต๊อกไว้แล้ว ข้ามขั้นนี้ได้", "If you already picked a branch in the stock page filter, skip this step.", "若已在库存页上方筛选了门店，可跳过此步。"],
      },
      {
        target: "stock-sn-print",
        title: ["พิมพ์ใบนับ", "Print the count sheet", "打印盘点单"],
        body: ["ได้ใบนับพร้อม SN ที่ควรอยู่ในสาขา ช่องพบ/ไม่พบ ช่อง SN ที่เจอเพิ่ม และช่องเซ็นผู้นับ/ผู้ตรวจ", "Prints the expected serials with found / missing boxes, space for extra serials and counter / checker signatures.", "打印应在店的 SN，含有/无勾选、额外 SN 填写栏及盘点人/复核人签名。"],
      },
      {
        target: "stock-sn-count",
        title: ["หรือสร้างใบนับ SN", "Or open a serial count", "或创建 SN 盘点"],
        body: ["ระบบสร้างใบนับแบบปิดตา (ผู้นับไม่เห็นยอดระบบ) เฉพาะสินค้านี้ แล้วแจ้งเลขใบนับ\nพนักงานไปที่หน้าร้าน › นับสต๊อก แล้วสแกน SN ทีละกล่อง", "Creates a blind count (counters don't see system qty) for just this product and shows the count number.\nStaff go to POS › Stock count and scan serials box by box.", "系统为该商品创建盲盘（盘点人看不到系统数量）并显示盘点单号。\n店员在 POS › 盘点 中逐箱扫码 SN。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ผลนับจะปรับยอดตามขั้นตอนอนุมัติของการนับสต๊อก ตามดูการปรับได้ใน \"สมุดเข้า-ออก\"", "Count results adjust stock through the normal count approval flow — follow the change in the \"In/out ledger\".", "盘点结果按盘点审批流程调整库存，可在「进出流水」中查看。"],
      },
    ],
  },

  // ───────────── 5) คำแนะนำเติมของ / โอน ─────────────
  {
    id: "stock-advice",
    group: "stock",
    title: ["คำแนะนำเติมของ / โอน", "Restock / transfer advice", "补货/调拨建议"],
    summary: ["ระบบบอกว่าสาขาไหนของจะหมด ควรดึงจากไหน ของค้างควรโอนไปไหน และความผิดปกติที่ต้องตรวจ", "See which branches will run out and where to pull from, where to move aged stock, and anomalies to check", "哪些门店将缺货、从哪调货、滞留库存调往何处，以及需检查的异常"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=advice",
    minutes: 3,
    perm: "inventory.view",
    steps: [
      {
        title: ["ให้ระบบช่วยคิด", "Let the system do the maths", "让系统帮你计算"],
        body: ["คำนวณจากยอดขายเฉลี่ย 30 วันล่าสุด (ขาย − คืน) แบ่งเป็น 3 ส่วน: เติมของ · ของค้าง · ความผิดปกติ\nกดปุ่มในแต่ละแถวเพื่อลงมือได้ทันที", "Based on the last 30 days' average sales (sales − returns), split into three: restock · aged stock · anomalies.\nEach row has a button to act straight away.", "基于近 30 天平均销量（销售 − 退货），分为 3 部分：补货 · 滞留 · 异常。\n每行都有按钮可立即处理。"],
      },
      {
        path: "/admin/inventory?tab=advice",
        target: "stock-advice-rules",
        title: ["ตั้งเกณฑ์", "Set the thresholds", "设置阈值"],
        body: ["แจ้งเติมเมื่อขายได้อีกไม่ถึงกี่วัน · เติมให้พอขายกี่วัน · ถือว่าค้างเมื่ออยู่เกินกี่วัน\nปรับตัวเลขแล้วรายการด้านล่างคำนวณใหม่", "Restock when cover is under N days · refill to N days · aged after N days.\nChange a number and the lists below recalculate.", "可售天数低于 N 天提醒补货 · 补至 N 天 · 超过 N 天视为滞留。\n修改数字后下方列表重新计算。"],
      },
      {
        target: "stock-advice-restock",
        title: ["① แนะนำเติมของ", "① Restock", "① 建议补货"],
        body: ["แต่ละแถว: สาขาไหน พร้อมขายเท่าไร ขายวันละเท่าไร พอขายอีกกี่วัน ควรเติมเท่าไร และสาขาต้นทางที่ของเหลือเกิน\nกด \"ขอโอน\" เปิดใบขอโอนที่กรอกให้แล้ว · ถ้าไม่มีสาขาไหนเหลือพอ กด \"สร้างงานสั่งเข้า\"", "Each row: which branch, available, sold per day, days of cover, how much to add and a source branch with surplus.\n\"Request\" opens a pre-filled transfer request · if no branch has spare, \"Create order task\".", "每行：门店、可售、日销、可售天数、建议补货量及有富余的来源门店。\n点「申请」打开已预填的调拨申请 · 若无门店有富余，点「创建采购任务」。"],
      },
      {
        target: "stock-advice-aged",
        title: ["② ของค้าง", "② Aged stock", "② 滞留库存"],
        body: ["ของที่อยู่นานและขายช้าในสาขานั้น ระบบแนะนำสาขาที่ขายตัวนี้ได้ดีกว่าให้โอนไป\nถ้าค้างทุกสาขา จะมีปุ่ม \"ดู/ตั้งโปร\" ไปหน้าแคมเปญเพื่อระบายสต๊อก", "Items sitting long and selling slowly at a branch — the system suggests a branch that sells them better.\nIf it's slow everywhere, \"Promotions\" takes you to Campaigns to clear it.", "在某门店久放且滞销的商品，系统推荐卖得更好的门店调过去。\n若各店都滞销，「促销」按钮会跳到活动页清库存。"],
      },
      {
        target: "stock-advice-anomaly",
        title: ["③ ความผิดปกติที่ต้องตรวจ", "③ Anomalies to check", "③ 需检查的异常"],
        body: ["SN ไม่เท่ายอด · ยอดติดลบ · ปรับยอดไม่ระบุที่มา\nกด \"สร้างใบนับ\" เพื่อนับเจาะจุด หรือ \"สร้างงาน\" มอบให้ผู้รับผิดชอบตามต่อในหน้า งานของฉัน", "Serial mismatch · negative stock · adjustments without a source.\n\"Spot count\" opens a targeted count, or \"Create task\" assigns follow-up in My work.", "SN 不符 · 负库存 · 无来源调整。\n点「创建盘点」进行抽盘，或「创建任务」分派给负责人在「我的工作」跟进。"],
      },
      {
        title: ["ทำเป็นประจำ", "Make it a habit", "养成习惯"],
        body: ["เปิดแท็บนี้ทุกเช้า เคลียร์ส่วน ① ก่อนของขาด แล้วค่อยดู ② และ ③ ทุกส่วนดาวน์โหลด Excel ได้", "Open this tab every morning, clear ① before anything runs out, then look at ② and ③. Each section exports to Excel.", "每天早上打开此标签，先处理 ① 以免断货，再看 ② 和 ③。各部分均可导出 Excel。"],
      },
    ],
  },

  // ───────────── 6) นำเข้าต้นทุนจาก Excel ─────────────
  {
    id: "stock-cost-import",
    group: "stock",
    title: ["นำเข้าต้นทุนจาก Excel", "Import costs from Excel", "从 Excel 导入成本"],
    summary: ["อัปเดตต้นทุนสินค้าทีละมาก ๆ ใช้คิดมูลค่าสต๊อกและกำไรขั้นต้น ตรวจก่อนบันทึก ย้อนกลับได้", "Bulk-update product costs used for stock value and gross profit — reviewed before saving, revertible", "批量更新商品成本（用于库存价值与毛利），保存前检查，可撤销"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=overview",
    minutes: 3,
    perm: "product.cost_manage",
    steps: [
      {
        title: ["ทำไมต้องมีต้นทุน", "Why costs matter", "为何需要成本"],
        body: ["ต้นทุน (ราคาก่อน VAT ต่อชิ้น) ใช้คิดมูลค่าสต๊อกและกำไรขั้นต้นในรายงาน ถ้าต้นทุนไม่อัปเดต กำไรที่เห็นจะเพี้ยน", "Cost (per unit, ex VAT) drives stock value and gross profit in reports — stale costs mean wrong profit.", "成本（每件不含税）用于计算库存价值与报表毛利，成本过时会导致毛利失真。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-cost-import-btn",
        action: "click",
        title: ["กด \"นำเข้าต้นทุน\"", "Click \"Import costs\"", "点击「导入成本」"],
        body: ["ปุ่มนี้เห็นเฉพาะผู้มีสิทธิ์ดูและนำเข้าต้นทุน แผงนำเข้าจะเปิดด้านขวา", "Only people allowed to see and import costs have this button. The import panel opens on the right.", "仅有查看和导入成本权限者可见。右侧打开导入面板。"],
      },
      {
        target: "stock-cost-template",
        title: ["① ดาวน์โหลดแม่แบบ", "① Download the template", "① 下载模板"],
        body: ["เลือก \"สินค้าที่มีสต๊อก/เปิดขาย\" หรือ \"สินค้าทั้งหมด\" ไฟล์มี SKU ชื่อ แบรนด์ คงเหลือ ต้นทุนปัจจุบัน — กรอกแค่คอลัมน์ \"ต้นทุนใหม่\"", "Choose \"Stocked / on-sale items\" or \"All products\". The file has SKU, name, brand, on-hand and current cost — just fill \"New cost\".", "选「有库存/在售商品」或「全部商品」。文件含 SKU、名称、品牌、在库与当前成本 — 只需填「新成本」。"],
        tip: ["ใช้ไฟล์ของตัวเองก็ได้ ขอแค่มีคอลัมน์ SKU และคอลัมน์ต้นทุน · แถวที่เว้นว่างจะไม่ถูกแก้", "Your own file works too — just a SKU column and a cost column · blank rows aren't changed.", "也可用自己的文件，只需有 SKU 列和成本列 · 空行不会被修改。"],
      },
      {
        target: "stock-cost-upload",
        title: ["② อัปโหลดไฟล์", "② Upload the file", "② 上传文件"],
        body: ["เลือกไฟล์ .xlsx / .csv หรือลากมาวาง ระบบหาหัวคอลัมน์ให้เอง", "Choose a .xlsx / .csv file or drop it here — the columns are detected automatically.", "选择 .xlsx/.csv 文件或拖入，系统自动识别列。"],
      },
      {
        title: ["③ ตรวจก่อนบันทึก", "③ Review before saving", "③ 保存前检查"],
        body: ["ดูเดิม → ใหม่ และ % ที่เปลี่ยน · ระบบเตือนเมื่อเปลี่ยนแรง ≥50% · SKU ไม่พบ · ค่าไม่ถูกต้อง\nใส่ที่มาของต้นทุน เช่น \"ใบแจ้งราคาจากซัพพลายเออร์ ธ.ค.\" แล้วกดบันทึก", "Check old → new and % change · warnings for changes ≥50%, unknown SKUs and invalid values.\nEnter the cost source, e.g. \"Supplier price notice, Dec\", then save.", "查看旧 → 新及变动 % · 变动 ≥50%、SKU 未找到、数值无效时会提示。\n填写成本来源（如「12月供应商报价」）后保存。"],
      },
      {
        target: "stock-cost-tabs",
        title: ["ประวัติ / ย้อนกลับ", "History / revert", "历史 / 撤销"],
        body: ["แท็บ \"ประวัติ / ย้อนกลับ\" เก็บทุกชุดที่นำเข้า ใครทำ เมื่อไร กี่รายการ และย้อนกลับทั้งชุดได้ถ้านำเข้าผิด", "The \"History / revert\" tab keeps every batch — who, when, how many — and can undo a whole batch if it was wrong.", "「历史/撤销」标签保存每批导入（操作人、时间、数量），导入有误可整批撤销。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["มูลค่าสต๊อกในหน้าภาพรวมและกำไรขั้นต้นในรายงานจะใช้ต้นทุนใหม่ทันที", "Stock value on the overview and gross profit in reports use the new costs right away.", "概览页库存价值与报表毛利立即使用新成本。"],
      },
    ],
  },

  // ───────────── 7) สมุดเข้า-ออก ─────────────
  {
    id: "stock-ledger",
    group: "stock",
    title: ["สมุดเข้า-ออกสต๊อก", "Stock in/out ledger", "库存进出流水"],
    summary: ["ทุกการเปลี่ยนยอด: เวลา สาขา สินค้า ประเภท จำนวน ยอดหลังรายการ เอกสาร และผู้ทำ", "Every stock change: time, branch, product, type, qty, balance after, document and who", "每次库存变动：时间、门店、商品、类型、数量、结余、单据与操作人"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=ledger",
    minutes: 3,
    perm: "inventory.view",
    steps: [
      {
        title: ["สมุดบัญชีของสต๊อก", "The stock's account book", "库存的账本"],
        body: ["ทุกการเปลี่ยนยอด (ขาย คืน รับ/ส่งโอน ปรับตาม JST นับ ปรับยอด ชำรุด) ถูกบันทึกที่นี่อัตโนมัติ ใช้ตอบคำถาม \"ของหายไปไหน\" ได้เสมอ", "Every change (sale, return, transfer in/out, JST sync, count, adjustment, write-off) is logged here automatically — the answer to \"where did it go?\".", "每次变动（销售、退货、调入/调出、JST 同步、盘点、调整、报损）都会自动记录 — 随时回答「货去哪了」。"],
      },
      {
        path: "/admin/inventory?tab=ledger",
        target: "stock-ledger-filters",
        title: ["ค้นหาและช่วงวันที่", "Search and dates", "搜索与日期"],
        body: ["ค้นได้ทั้ง SKU ชื่อ และเลขเอกสาร (เลขบิล เลขใบโอน) เลือกช่วงวันที่ได้ ตัวกรองสาขาอยู่ด้านบน ปุ่ม Excel ดาวน์โหลดตามตัวกรอง", "Search by SKU, name or document number (bill, transfer), pick a date range; the branch filter is above. Excel exports what's filtered.", "可按 SKU、名称或单据号（账单、调拨单）搜索并选日期范围；门店筛选在上方。Excel 导出当前筛选结果。"],
      },
      {
        target: "stock-ledger-types",
        title: ["กรองตามประเภท", "Filter by type", "按类型筛选"],
        body: ["กดชิปสีเพื่อเลือกเฉพาะประเภท เช่น ขาย รับโอน โอนออก ปรับตามนับ/JST ปรับยอด ชำรุด/ตัดจำหน่าย เลือกได้หลายอัน กด \"ล้าง\" เพื่อเอาออก", "Tap colour chips to show only some types — sale, transfer in, transfer out, count/JST adjust, adjustment, write-off… several at once; \"Clear\" resets.", "点彩色标签只看某些类型 — 销售、调入、调出、盘点/JST 调整、调整、报损… 可多选，「清除」重置。"],
      },
      {
        target: "stock-ledger-table",
        title: ["อ่านแต่ละแถว", "Reading a row", "解读每一行"],
        body: ["จำนวน + = เข้า (เขียว) − = ออก (แดง) · \"คงเหลือหลังรายการ\" = ยอดของสินค้านั้นในสาขานั้นหลังรายการนี้\nกดเลขเอกสารเพื่อเปิดบิล/ใบโอน · กดชื่อสินค้าเพื่อดูสมุดเฉพาะสินค้านั้นพร้อมกราฟยอดคงเหลือ 60 วัน", "Qty + = in (green), − = out (red) · \"Balance after\" = that product's on-hand at that branch right after the entry.\nClick a document to open the bill/transfer · click a product for its own ledger with a 60-day balance chart.", "数量 + = 入（绿）− = 出（红）·「结余」= 该商品在该门店此笔后的库存。\n点单据号打开账单/调拨单 · 点商品名只看该商品流水并显示 60 天库存图。"],
        tip: ["ยอดหลังรายการคำนวณย้อนจากยอดจริงปัจจุบัน จึงตรงกับยอดคงเหลือเสมอ", "Balance after is derived back from today's real balance, so it always matches on-hand.", "结余由当前真实库存倒推，因此始终与库存一致。"],
      },
      {
        title: ["ใช้คู่กับภาพรวม", "Use it with the overview", "与概览配合使用"],
        body: ["ในแท็บภาพรวม กดประเภทใน \"แยกตามประเภท\" จะเปิดสมุดที่กรองประเภทนั้นให้ทันที · ในแผงตามรอยก็มีปุ่มไปสมุดของสาขา/สินค้านั้น", "On the overview, clicking a type under \"By movement type\" opens the ledger filtered to it · the trace panel also links to the branch/product ledger.", "在概览中点「按类型」中的类型会直接打开该类型流水 · 追溯面板也可跳转到门店/商品流水。"],
      },
    ],
  },
];
