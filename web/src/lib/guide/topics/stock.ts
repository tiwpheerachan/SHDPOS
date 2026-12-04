import type { GuideTopic } from "../types";

// สต๊อก & SN — หน้า /admin/inventory (แท็บ ?tab=overview|branches|products|ledger|advice) + /admin/serials
//   + งานนับ/ปรับที่หน้าร้าน (/pos/count · /pos/adjust) สำหรับบท "นับสิ้นเดือน" และ "แก้สต๊อกไม่ตรง"
export const STOCK: GuideTopic[] = [
  // ───────────── 1) ภาพรวมสต๊อก ─────────────
  {
    id: "stock-overview",
    group: "stock",
    title: ["ดูภาพรวมสต๊อก", "Stock overview", "库存概览"],
    summary: ["ยอดคงเหลือ พร้อมขาย จอง ระหว่างทาง กราฟเข้า-ออกรายวัน และสินค้าที่เคลื่อนไหวมากสุด", "On-hand, available, reserved, in transit, daily in/out chart and top movers", "在库、可售、预留、在途、每日进出图表与变动最多的商品"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=overview",
    minutes: 4,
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
        tip: ["ตัวเลขดูแปลก? ดูก่อนว่ายังค้างตัวกรองสาขาเดียวไว้หรือไม่ — เป็นสาเหตุที่พบบ่อยที่สุด", "Numbers look odd? First check you haven't left a single-branch filter on — the most common cause.", "数字异常？先检查是否仍停留在单一门店筛选 — 这是最常见的原因。"],
      },
      {
        target: "stock-integrity",
        title: ["สมุดตรงกับยอดคงเหลือไหม", "Does the ledger match?", "流水与库存是否一致"],
        body: ["แถบเขียว = ทุกการเปลี่ยนยอดถูกบันทึกครบและตรงกับยอดคงเหลือ\nแถบแดง = มีบางรายการไม่ตรง ควรตรวจ · ถ้ามีรายการ \"ไม่ระบุที่มา\" ให้หาสาเหตุด้วย", "Green = every change is recorded and matches on-hand.\nRed = some rows don't match — investigate · entries \"without a source\" should be explained too.", "绿色 = 所有变动均有记录且与库存一致。\n红色 = 部分不一致，需检查 · 「无来源」记录也应查明原因。"],
        tip: ["เจอแถบแดงหรือรายการไม่ระบุที่มา → ทำตามคู่มือ \"แก้ปัญหาสต๊อกไม่ตรง\"", "Red bar or entries without a source? Follow the \"Fix stock that doesn't match\" guide.", "出现红色或无来源记录 → 请按「库存不符排查」指南处理。"],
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
        body: ["อยากรู้ว่า SN ไหนอยู่สาขาไหน → คู่มือ \"สินค้า & SN\"\nอยากรู้ว่าควรเติมของหรือโอนอะไร → คู่มือ \"คำแนะนำเติมของ / โอน\"\nยอดไม่ตรง → คู่มือ \"แก้ปัญหาสต๊อกไม่ตรง\"", "Where is each serial? → \"Products & serials\" guide.\nWhat to restock or transfer? → \"Restock / transfer advice\" guide.\nNumbers don't match? → \"Fix stock that doesn't match\".", "想知道 SN 在哪家门店 →「商品与SN」指南。\n想知道该补货或调拨什么 →「补货/调拨建议」指南。\n数量不符 →「库存不符排查」。"],
      },
    ],
  },

  // ───────────── 2) สินค้า & SN ─────────────
  {
    id: "stock-products-sn",
    group: "stock",
    title: ["สินค้า & SN: หาว่าอยู่สาขาไหน", "Products & serials: where is it?", "商品与SN：在哪家门店"],
    summary: ["ค้นสินค้า → ดูแยกรายสาขา → SN ทุกตัว (อยู่ไหน สถานะ ขายเมื่อ บิลไหน) พร้อมฝึกค้นจริง", "Search a product → by branch → every serial (where, status, sold when, which bill) — with hands-on search practice", "搜索商品 → 按门店 → 每个 SN（位置、状态、售出时间、单号），含实操搜索练习"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=products",
    minutes: 6,
    perm: "inventory.view",
    steps: [
      {
        title: ["ตาราง 2 ชั้นที่เชื่อมกัน", "Two linked tables", "两层联动表格"],
        body: ["ชั้นแรกคือรายสินค้า (ยอด/SN รวม) กดสินค้าเพื่อลงไปชั้นที่สอง: แยกรายสาขา และรายการ SN ทุกตัวของสินค้านั้น\nใช้ตอบคำถามประจำวัน เช่น \"รุ่นนี้เหลือที่สาขาไหน\" \"SN นี้ขายไปบิลไหน\"", "Level 1 lists products (totals and serial counts). Click a product to drill into level 2: its branches and every serial.\nIt answers daily questions like \"which branch still has this model?\" or \"which bill sold this serial?\".", "第一层为商品列表（数量/SN 汇总），点击商品进入第二层：按门店拆分及该商品全部 SN。\n可回答日常问题，如「这款哪家店还有」「这个 SN 卖在哪张单」。"],
      },
      {
        path: "/admin/inventory?tab=products",
        target: "stock-sn-search",
        action: "input",
        expect: { minLength: 2, example: "iPhone" },
        title: ["ฝึกค้นหาสินค้า", "Practise: search a product", "练习：搜索商品"],
        body: ["พิมพ์ชื่อรุ่น SKU หรือแบรนด์อย่างน้อย 2 ตัวอักษร ตารางด้านล่างจะเหลือเฉพาะที่ตรง\nลองพิมพ์ชื่อสินค้าที่ร้านคุณขายจริง หรือกด \"ใส่ตัวอย่าง\"", "Type at least 2 characters of a model, SKU or brand — the table narrows down.\nTry a product your store really sells, or press \"Fill example\".", "输入型号、SKU 或品牌至少 2 个字符，下表只显示匹配项。\n可输入门店实际销售的商品，或点「填入示例」。"],
        tip: ["ค้นแล้วไม่เจอ? ลองพิมพ์สั้นลง (เช่นแค่ชื่อรุ่น) และดูว่าตัวกรองด่วนยังค้างที่ \"มีของ\" อยู่หรือไม่ — สินค้าหมดจะไม่ขึ้น", "Nothing found? Type less (just the model name) and check the quick filter isn't stuck on \"In stock\" — sold-out items are hidden then.", "搜不到？试着输入更短（只输型号），并检查快速筛选是否停在「有货」— 缺货商品不会显示。"],
      },
      {
        target: "stock-sn-chips",
        title: ["ตัวกรองด่วน", "Quick filters", "快速筛选"],
        body: ["มีของ · มี SN · SN ไม่เท่ายอด · มี SN ขายแล้ว · มีพักตรวจ · ไม่มีของ · ทั้งหมด (ตัวเลขข้างชื่อ = จำนวนสินค้า)\n\"SN ไม่เท่ายอด\" = ยอดในระบบไม่ตรงกับจำนวน SN ที่อยู่ในสาขา ควรนับ/สแกนให้ครบ", "In stock · Serialized · Serial mismatch · Has sold serials · Quarantined · No stock · All (the number = product count).\n\"Serial mismatch\" = on-hand doesn't equal the serials at the branch — a count is needed.", "有货 · 有SN · SN不符 · 有已售SN · 暂扣 · 无货 · 全部（数字 = 商品数）。\n「SN不符」= 系统库存与门店 SN 数不一致，需要盘点/扫码。"],
      },
      {
        target: "stock-sn-products",
        action: "click",
        title: ["กดที่สินค้า", "Click a product", "点击商品"],
        body: ["คอลัมน์บอกคงเหลือ พร้อมขาย พักตรวจ อยู่ที่สาขาไหนกี่ชิ้น SN ในสาขา SN ขายแล้ว และ \"ต่าง\"\nกดแถวสินค้าที่สนใจเพื่อดูรายละเอียด", "Columns show on-hand, available, quarantine, qty per branch, serials here, serials sold and \"Diff\".\nClick a product row to open its details.", "各列显示在库、可售、待检、各门店件数、在店SN、已售SN与「差异」。\n点击感兴趣的商品行查看详情。"],
        tip: ["\"ต่าง\" = ยอดในระบบ − SN ที่อยู่ในสาขา (พร้อมขาย + จอง + ชำรุด) ไม่ใช่ 0 = ควรนับ", "\"Diff\" = on hand − serials at the branch (sellable + reserved + defective). Non-zero means count it.", "「差异」= 系统库存 − 在店 SN（可售+预留+损坏），不为 0 即应盘点。"],
      },
      {
        target: "stock-sn-branches",
        title: ["แยกรายสาขา", "Per-branch breakdown", "按门店拆分"],
        body: ["แต่ละสาขา: ยอดในระบบ · SN ในสาขา · SN ขายจากสาขานี้ · ต่าง (✓ = ตรง)\nกด \"ดู SN สาขานี้\" เพื่อกรองรายการ SN · \"ตามรอยสาขา\" ดูสต๊อกทั้งสาขา · \"ขอโอนจากสาขานี้\" เปิดใบขอโอนที่กรอกสาขาต้นทาง สินค้า และจำนวนให้แล้ว", "Per branch: on-hand · serials here · serials sold here · diff (✓ = matches).\n\"Serials here\" filters the list · \"Trace branch\" shows the branch's stock · \"Request transfer\" opens a request pre-filled with source branch, product and qty.", "每个门店：系统库存 · 在店SN · 本店售出SN · 差异（✓ = 一致）。\n「看本店SN」筛选列表 ·「追溯」查看门店库存 ·「申请调拨」打开已预填来源门店、商品与数量的申请。"],
        tip: ["ปุ่ม \"ขอโอนจากสาขานี้\" ขึ้นเฉพาะสาขาที่ยังมีของ (ยอดมากกว่า 0)", "\"Request transfer\" only appears for branches that still have stock (qty above 0).", "「申请调拨」只在仍有库存（大于 0）的门店显示。"],
      },
      {
        target: "stock-sn-status-chips",
        title: ["กรองสถานะของ SN", "Filter serials by status", "按状态筛选 SN"],
        body: ["ทั้งหมด · อยู่ในสาขา · พร้อมขาย · ชำรุด · ขายแล้ว · โอนออก\n\"อยู่ในสาขา\" รวมพร้อมขาย + จอง + ชำรุด = ของที่ต้องเห็นบนชั้นหรือห้องสต๊อกจริง", "All · At branch · Sellable · Defective · Sold · Transferred.\n\"At branch\" = sellable + reserved + defective = what should physically be on the shelf or in the stock room.", "全部 · 在店 · 可售 · 损坏 · 已售 · 调出。\n「在店」= 可售 + 预留 + 损坏 = 货架或库房里应实际存在的数量。"],
      },
      {
        target: "stock-sn-list-search",
        action: "input",
        expect: { minLength: 3 },
        title: ["ฝึกค้น SN หรือเลขบิล", "Practise: find a serial or bill", "练习：查找 SN 或单号"],
        body: ["ช่องนี้ค้นได้ทั้ง SN และเลขบิล ลองพิมพ์ 3–4 ตัวท้ายของ SN ที่อยู่บนกล่อง หรือเลขบิลที่ลูกค้าถือมา", "This box finds both serials and bill numbers. Try the last 3–4 characters of a serial on a box, or the bill number the customer brought.", "此框可搜 SN 与单号。试输入包装盒上 SN 的后 3–4 位，或顾客带来的单号。"],
        tip: ["ไม่ต้องพิมพ์ SN เต็ม — พิมพ์บางส่วนก็หาเจอ ช่วยได้มากเวลาฉลากเลือน", "No need for the full serial — part of it works, handy when a label is worn.", "无需输入完整 SN — 输入部分即可，标签模糊时很有用。"],
      },
      {
        target: "stock-sn-list",
        title: ["อ่านรายการ SN", "Read the serial list", "阅读 SN 列表"],
        body: ["SN · สถานะ · อยู่ที่/ขายจาก · รับเข้า · อายุในคลัง · ขายเมื่อ · เลขบิล · เคลื่อนไหวล่าสุด · หมายเหตุ\nกดหัวคอลัมน์เพื่อเรียง เช่น เรียง \"อายุในคลัง\" มาก→น้อย เพื่อหาเครื่องที่ค้างนาน (ควรขายก่อน)", "Serial · status · location / sold from · received · age · sold at · bill · last change · note.\nClick a header to sort — e.g. sort \"Age\" high→low to find units sitting longest (sell them first).", "SN · 状态 · 位置/售出门店 · 入库 · 库龄 · 售出时间 · 单号 · 最近变动 · 备注。\n点列头排序，如按「库龄」降序找出放最久的机器（应先卖）。"],
        tip: ["หมายเหตุ \"ยืนยัน/ปรับตามคลังกลาง (JST)\" = ระบบปรับสถานะ SN ให้ตรงกับคลังกลาง ไม่ใช่มีคนแก้มือ", "A \"Synced with JST\" note means the system aligned the serial with the central warehouse — not a manual edit.", "备注「与JST同步」表示系统按中央仓校正了 SN 状态，并非人工修改。"],
      },
      {
        target: "stock-sn-list",
        title: ["กด SN หรือกดเลขบิล", "Click a serial or a bill", "点 SN 或单号"],
        body: ["กดตัว SN = ดูเส้นทางของชิ้นนั้น (รับเข้า โอน ขาย คืน)\nกดแถวที่มีเลขบิล = เปิดรายละเอียดบิลเต็ม (ลูกค้า ราคา วิธีจ่าย) โดยไม่ต้องออกจากหน้านี้", "Click the serial = its journey (received, transferred, sold, returned).\nClick a row with a bill = full bill details (customer, price, payment) without leaving the page.", "点 SN = 该件的流转（入库、调拨、售出、退货）。\n点有单号的行 = 打开完整账单（顾客、价格、支付方式），无需离开此页。"],
      },
      {
        title: ["ดาวน์โหลด และกลับรายสินค้า", "Export and go back", "导出并返回"],
        body: ["ปุ่ม Excel มีทั้งชั้นรายสินค้าและชั้นรายการ SN (ได้ตามตัวกรองที่เลือก)\nกด \"กลับรายสินค้า\" มุมซ้ายบนเพื่อเลือกสินค้าตัวอื่น", "Both levels have an Excel button (exports what's filtered).\nClick \"Back to products\" at the top-left to pick another product.", "两层都有 Excel 按钮（按当前筛选导出）。\n点左上角「返回」选择其他商品。"],
      },
      {
        title: ["ข้อผิดพลาดที่พบบ่อย", "Common mistakes", "常见错误"],
        body: ["• เห็น \"ต่าง\" แล้วรีบขอปรับยอดทันที — ควรนับ/สแกนให้แน่ก่อน (ดูคู่มือ \"พิมพ์ใบนับ / สร้างใบนับ SN\")\n• ลืมว่าตัวกรองสาขาด้านบนยังเลือกไว้ จึงคิดว่าของหาย\n• ของ \"โอนออก / ระหว่างทาง\" ยังไม่ถึงปลายทาง ไม่ใช่ของหาย — ตามที่หน้าโอนย้าย", "• Seeing \"Diff\" and requesting an adjustment straight away — count/scan first (see the count-sheet guide).\n• Forgetting a branch filter is still on and thinking stock is missing.\n• \"Transferred / in transit\" units haven't arrived yet — not lost; follow up on Transfers.", "• 看到「差异」就立刻申请调整 — 应先盘点/扫码确认（见盘点指南）。\n• 忘了上方门店筛选仍开着，误以为丢货。\n• 「调出/在途」尚未到达，不是丢失 — 请在调拨页跟进。"],
      },
    ],
  },

  // ───────────── 3) ตามรอย SN / สินค้า ─────────────
  {
    id: "stock-trace-sn",
    group: "stock",
    title: ["ตามรอย SN / สินค้า", "Trace a serial or product", "追溯 SN / 商品"],
    summary: ["สแกน SN แล้วรู้ทันทีว่าเป็นสินค้าอะไร อยู่ไหน เดินทางผ่านที่ไหนมา สถานะประกัน และตรงกับคลังกลางไหม", "Scan a serial to see the product, where it is, its journey, warranty and whether the central warehouse agrees", "扫描 SN 即可看到商品、位置、流转路径、保修以及与中央仓是否一致"],
    pages: ["/admin/serials", "/admin/inventory"],
    start: "/admin/serials",
    minutes: 4,
    perm: "inventory.view",
    steps: [
      {
        title: ["ชิ้นนี้ไปไหนมาบ้าง", "Where has this unit been?", "这件商品去过哪里"],
        body: ["ใช้เมื่อลูกค้านำเครื่องมาเคลม หาของไม่เจอ หรืออยากรู้ว่าชิ้นนี้ขายไปบิลไหน\nทุกการรับเข้า โอน ขาย คืน ของ SN นั้นจะเรียงเป็นไทม์ไลน์", "Use it for warranty claims, missing units or finding which bill sold a unit.\nEvery receipt, transfer, sale and return of that serial is laid out as a timeline.", "适用于保修、找不到货或查询售出单号。\n该 SN 的每次入库、调拨、销售、退货都会按时间线排列。"],
      },
      {
        path: "/admin/serials",
        target: "stock-serial-input",
        action: "input",
        expect: { minLength: 4 },
        title: ["ฝึกยิงบาร์โค้ดหรือพิมพ์ SN", "Practise: scan or type the SN", "练习：扫码或输入 SN"],
        body: ["คลิกช่องนี้แล้วยิงบาร์โค้ด SN หรือพิมพ์ SN (อย่างน้อย 4 ตัวอักษร) แล้วกด Enter / ค้นหา", "Click the box, then scan the serial barcode or type it (at least 4 characters) and press Enter / Find.", "点击此框后扫描 SN 条码或输入 SN（至少 4 个字符），再按回车/查询。"],
        tip: ["หน้านี้ค้น SN ทั้งตัว ต่างจากรายการ SN ในหน้าสต๊อกที่ค้นบางส่วนได้ — ถ้าจำได้แค่บางส่วน ให้ไปค้นที่แท็บ \"สินค้า & SN\" ก่อน", "This page looks up the whole serial; the stock page's serial list accepts partial text — if you only remember part, search there first.", "此页需完整 SN；库存页的 SN 列表可模糊搜索 — 只记得部分时请先去「商品与SN」搜索。"],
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
        tip: ["ถ้า POS กับคลังกลาง (JST) เห็นสถานะไม่ตรงกัน ระบบจะขึ้นคำเตือนพร้อมบอกว่าควรทำอะไร เช่น \"POS ขายแล้ว แต่ JST ยังเห็นว่าอยู่ในสต๊อก\" = บิลยังไม่เข้า JST", "If POS and the central warehouse (JST) disagree, a warning explains what to do — e.g. \"Sold in POS but in stock in JST\" means the sale hasn't reached JST yet.", "若 POS 与中央仓（JST）状态不一致，会提示应如何处理，如「POS 已售但 JST 仍有库存」表示销售单尚未进入 JST。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-sn-trace",
        title: ["ตามรอยจากหน้าสต๊อก", "Trace from the stock page", "从库存页追溯"],
        body: ["พิมพ์ SN ในช่องนี้แล้ว Enter แผงตามรอยสต๊อกจะเปิดด้านขวา เชื่อม 3 ระดับ: สาขา → สินค้า → SN กดไปมาและย้อนกลับได้\nระดับสินค้าบอกว่าอยู่สาขาไหน ล็อตไหน อายุเท่าไร (เข้าก่อน-ออกก่อน)", "Type a serial here and press Enter — the stock-trace panel opens, linking 3 levels: branch → product → serial; click through and go back.\nThe product level shows branches, lots and age (first-in, first-out).", "在此输入 SN 并回车，右侧打开库存追溯面板，连通 3 层：门店 → 商品 → SN，可来回点击与返回。\n商品层显示所在门店、批次与库龄（先进先出）。"],
      },
      {
        title: ["ใช้กับงานจริง", "Real-life uses", "实际应用"],
        body: ["• ลูกค้าเคลม: สแกน SN → ดูบิลที่ขาย วันที่ขาย และประกันเหลือ\n• ของหาย: ดูเหตุการณ์ล่าสุดว่าอยู่สาขาไหน / ระหว่างโอนใบไหน\n• สถานะไม่ตรงคลังกลาง: ทำตามข้อความเตือน หรือแจ้งทีมคลังกลาง", "• Claims: scan → see the bill, sale date and warranty left.\n• Missing unit: the last event shows the branch or the transfer it's on.\n• Central mismatch: follow the warning, or notify the central warehouse team.", "• 保修：扫码 → 查看售出单、日期与剩余保修。\n• 丢件：最新事件显示所在门店或所在调拨单。\n• 与中央仓不符：按提示处理或通知中央仓团队。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["แชร์ลิงก์ SN ให้ทีมอื่นเปิดดูหน้าเดียวกันได้ทันที ถ้าเจอชิ้นที่หายหรือผิดสาขา ใช้คู่มือ \"พิมพ์ใบนับ / สร้างใบนับ SN\" หรือ \"แก้ปัญหาสต๊อกไม่ตรง\" ต่อ", "Share the serial link so others open the same page. Missing or misplaced units? Continue with the count-sheet or \"Fix stock that doesn't match\" guides.", "分享 SN 链接，他人可打开同一页面。若发现丢失或门店不符，请继续看盘点指南或「库存不符排查」。"],
      },
    ],
  },

  // ───────────── 4) พิมพ์ใบนับ / สร้างใบนับ SN ─────────────
  {
    id: "stock-count-sheet",
    group: "stock",
    title: ["พิมพ์ใบนับ / สร้างใบนับ SN", "Print a count sheet / open a serial count", "打印盘点单 / 创建 SN 盘点"],
    summary: ["นับ SN ของสินค้าตัวเดียวในสาขาเดียวแบบเจาะจุด — พิมพ์ใบไปเดินนับ หรือเปิดใบนับให้หน้าร้านสแกน แล้วตามจนอนุมัติ", "Spot-count one product's serials at one branch — print a sheet, or open a count for the store to scan, then follow it to approval", "针对单一门店的单一商品抽盘 SN — 打印盘点单或创建盘点供门店扫码，并跟进至审批"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=products",
    minutes: 6,
    perm: "inventory.count",
    steps: [
      {
        title: ["นับเจาะจุดเมื่อยอดไม่ตรง", "Spot-count when numbers disagree", "数量不符时抽盘"],
        body: ["เมื่อ \"SN ไม่เท่ายอด\" ไม่ต้องนับทั้งร้าน แค่นับสินค้าตัวนั้นในสาขานั้น มี 2 วิธี:\n🖨️ พิมพ์ใบนับ — กระดาษมีรายการ SN ที่ควรอยู่ ให้ติ๊กพบ/ไม่พบ (ไม่เปลี่ยนสต๊อก)\n📋 สร้างใบนับ SN — เปิดรอบนับในระบบให้หน้าร้านสแกน ผลนับปรับสต๊อกได้หลังอนุมัติ", "When serials don't match, don't count the whole store — just that product at that branch. Two ways:\n🖨️ Print count sheet — a paper list of expected serials to tick found / missing (stock unchanged).\n📋 Open serial count — a count in the system the store scans; results can adjust stock after approval.", "SN 不符时无需全店盘点，只盘该门店的该商品。两种方式：\n🖨️ 打印盘点单 — 纸质列出应有 SN，勾选有/无（不改库存）。\n📋 创建 SN 盘点 — 系统中的盘点任务供门店扫码，审批后可调整库存。"],
      },
      {
        path: "/admin/inventory?tab=products",
        target: "stock-sn-chips",
        title: ["หาสินค้าที่ยอดไม่ตรง", "Find mismatched products", "找出不符的商品"],
        body: ["กด \"SN ไม่เท่ายอด\" เพื่อดูเฉพาะสินค้าที่ควรนับ ตัวเลขข้างปุ่มบอกว่ามีกี่รายการ", "Click \"Serial mismatch\" to list only products that need a count; the number shows how many.", "点「SN不符」只看需要盘点的商品，旁边数字为数量。"],
      },
      {
        target: "stock-sn-search",
        action: "input",
        expect: { minLength: 2 },
        title: ["ฝึกค้นสินค้าที่จะนับ", "Practise: search the item to count", "练习：搜索要盘点的商品"],
        body: ["ถ้ารู้อยู่แล้วว่าจะนับรุ่นไหน พิมพ์ชื่อรุ่นหรือ SKU ที่นี่ได้เลย (อย่างน้อย 2 ตัวอักษร)", "If you already know the model, type its name or SKU here (at least 2 characters).", "若已知要盘的型号，可直接在此输入名称或 SKU（至少 2 个字符）。"],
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
        body: ["ดูคอลัมน์ \"ต่าง\" (+ = ระบบมากกว่า SN ที่เจอ, − = SN มากกว่ายอด) แล้วกด \"ดู SN สาขานี้\" ที่สาขาที่ยอดต่าง\nปุ่มสร้างใบนับจะกดไม่ได้จนกว่าจะเลือกสาขา", "Read the \"Diff\" column (+ = system above serials found, − = more serials than on-hand), then click \"Serials here\" on that branch.\nThe count button stays disabled until a branch is chosen.", "查看「差异」列（+ = 系统多于 SN，− = SN 多于库存），在该门店点「看本店SN」。\n未选门店时无法创建盘点。"],
        tip: ["ถ้าเลือกสาขาที่ตัวกรองด้านบนของหน้าสต๊อกไว้แล้ว ข้ามขั้นนี้ได้", "If you already picked a branch in the stock page filter, skip this step.", "若已在库存页上方筛选了门店，可跳过此步。"],
      },
      {
        target: "stock-sn-status-chips",
        title: ["ดูเฉพาะ SN ที่ควรอยู่ในสาขา", "Show only serials that should be there", "只看应在店的 SN"],
        body: ["เลือก \"อยู่ในสาขา\" เพื่อเห็น SN ที่ระบบเชื่อว่าอยู่บนชั้น/ห้องสต๊อก (พร้อมขาย + จอง + ชำรุด) — ชุดเดียวกับที่จะขึ้นในใบนับ", "Choose \"At branch\" to see serials the system believes are on the shelf / in the stock room (sellable + reserved + defective) — the same set the count sheet prints.", "选「在店」查看系统认为在货架/库房的 SN（可售+预留+损坏）— 与盘点单打印的相同。"],
      },
      {
        target: "stock-sn-print",
        title: ["วิธีที่ 1: พิมพ์ใบนับ", "Option 1: print the count sheet", "方式 1：打印盘点单"],
        body: ["ได้ใบนับพร้อม SN ที่ควรอยู่ในสาขา ช่อง ☐พบ / ☐ไม่พบ บรรทัดว่าง \"SN ที่เจอเพิ่ม\" 5 บรรทัด และช่องเซ็นผู้นับ/ผู้ตรวจ\nเดินนับ: เจอกล่องไหนติ๊ก \"พบ\" · ไม่เจอติ๊ก \"ไม่พบ\" · เจอ SN ที่ไม่อยู่ในใบให้เขียนในบรรทัดว่าง", "Prints the expected serials with ☐ found / ☐ missing boxes, 5 blank \"Extra SN\" lines and counter / checker signatures.\nWalk and count: tick \"Found\" for each box you see, \"Missing\" if not, and write any serial not on the list in the blank lines.", "打印应在店 SN，含 ☐有 / ☐无、5 行「额外SN」空白行以及盘点人/复核人签名。\n盘点时：看到的勾「有」，找不到勾「无」，清单外的 SN 写在空白行。"],
        tip: ["ใบกระดาษไม่ปรับสต๊อกเอง — ถ้าเจอของขาด/เกินจริง ให้สร้างใบนับ SN หรือขอปรับสต๊อกต่อ", "A paper sheet doesn't change stock — if units really are missing or extra, open a serial count or request an adjustment next.", "纸质盘点单不会改库存 — 若确实缺/多，请再创建 SN 盘点或申请调整。"],
      },
      {
        target: "stock-sn-count",
        title: ["วิธีที่ 2: สร้างใบนับ SN", "Option 2: open a serial count", "方式 2：创建 SN 盘点"],
        body: ["ระบบเปิดรอบนับเฉพาะสินค้านี้ในสาขานี้ แบบ \"ปิดตา\" (ผู้นับไม่เห็นยอดระบบ) และ \"ขายต่อได้ (Cut-off)\" — หน้าร้านยังขายได้ระหว่างนับ\nจะขึ้นข้อความ \"สร้างใบนับ … แล้ว\" พร้อมเลขรอบนับ ให้แจ้งเลขนี้กับหน้าร้าน", "Opens a count for just this product at this branch — \"blind\" (counters can't see system qty) and \"Cut-off\" (the store keeps selling while counting).\nA \"Count … created\" message shows the count number — pass it to the store.", "为该门店的此商品创建盲盘（盘点人看不到系统数量），模式为「Cut-off」（盘点期间可继续销售）。\n会显示「已创建盘点…」及盘点单号，请告知门店。"],
        tip: ["ถ้าขึ้นว่า \"มีรอบนับที่ยังไม่ปิดซึ่งรวมสินค้าเหล่านี้อยู่แล้ว\" แปลว่ามีรอบนับค้าง — ไปปิดหรือยกเลิกรอบเดิมที่หน้าร้านก่อน", "If you see \"an open count already includes these products\", a count is still open — finish or cancel it at the store first.", "若提示「已有未关闭的盘点包含这些商品」，表示有盘点未结束 — 请先在门店完成或取消原盘点。"],
      },
      {
        path: "/pos/count",
        target: "pos-count-row",
        title: ["หน้าร้าน: เปิดรอบนับนั้น", "At the store: open that count", "门店：打开该盘点"],
        body: ["พนักงานไปที่ หน้าร้าน › นับสต๊อก แล้วกดแถวที่มีเลขรอบนับตรงกับที่แจ้ง", "Staff go to POS › Stock count and tap the row with the count number you gave them.", "店员进入 POS › 盘点，点击与告知单号一致的那一行。"],
      },
      {
        target: "pos-count-sn",
        title: ["สแกน SN ทุกกล่องที่เห็นจริง", "Scan every unit you can see", "扫描看到的每一台"],
        body: ["สินค้ามี SN ต้องสแกนทีละชิ้น กรอกเป็นจำนวนอย่างเดียวไม่ได้ · ไม่เจอเลยให้กดบันทึกโดยไม่สแกน\nหลังส่งตรวจ ระบบแยกผลราย SN: ตรง / หาย / ขายแล้วแต่ยังอยู่ / ของที่อื่น / สินค้าอื่น / ไม่รู้จัก", "Serial items must be scanned one by one — typing a quantity isn't accepted · found none? save without scanning.\nAfter submitting, results are split per serial: match / missing / sold but present / belongs elsewhere / other product / unknown.", "SN 商品须逐件扫描，不能只填数量 · 一台没找到就不扫直接保存。\n提交后按 SN 分类：一致 / 缺失 / 已售仍在 / 属于别处 / 其他商品 / 未知。"],
        tip: ["สแกนซ้ำ SN เดิมระบบจะเตือน ไม่นับเบิ้ล ไม่ต้องกังวล", "Scanning the same serial twice is flagged, not double-counted.", "重复扫描同一 SN 会提示，不会重复计数。"],
      },
      {
        target: "pos-count-submit",
        title: ["ส่งตรวจ → อนุมัติ", "Submit → approve", "提交 → 审批"],
        body: ["กด \"ส่งตรวจ\" ถ้า SN ไม่ตรงจะต้องนับซ้ำโดยพนักงานอีกคน จากนั้นหัวหน้าที่มีสิทธิ์อนุมัติผลนับ (ต้องไม่ใช่คนนับ) กด \"อนุมัติ\" ระบบจึงปรับสต๊อกตามผลต่างครั้งเดียว", "Tap \"Submit\". Serial mismatches require a recount by another staff member; then an approver (not a counter) taps \"Approve\" and stock is adjusted once by the variance.", "点「提交」。SN 不符需由另一名员工复盘；之后有权限的主管（不能是盘点人）点「批准」，系统按差异调整一次库存。"],
      },
      {
        path: "/admin/inventory?tab=ledger",
        target: "stock-ledger-types",
        title: ["ตรวจผลในสมุดเข้า-ออก", "Check the result in the ledger", "在流水中核对结果"],
        body: ["หลังอนุมัติ กดชิป \"ปรับตามนับ / JST\" จะเห็นรายการปรับของรอบนับนี้ พร้อมเลขเอกสาร ผู้ทำ และยอดหลังรายการ\nกลับไปแท็บ \"สินค้า & SN\" คอลัมน์ \"ต่าง\" ของสินค้านี้ควรกลับเป็น ✓", "After approval, click the \"Count / JST adjust\" chip to see this count's adjustment with document, person and balance after.\nBack on \"Products & serials\", this product's \"Diff\" should return to ✓.", "审批后点「盘点/JST 调整」标签，可见本次盘点的调整记录、单号、操作人与结余。\n回到「商品与SN」，该商品的「差异」应恢复为 ✓。"],
        tip: ["สาขาที่ผูกคลังกลาง OneWarehouse: การอนุมัติเป็นเพียงรายงานผลต่าง ไม่ปรับยอดใน POS — ต้องไปปรับที่ OneWarehouse", "Branches linked to OneWarehouse: approval only produces a variance report, POS stock isn't changed — adjust in OneWarehouse.", "绑定 OneWarehouse 的门店：审批只生成差异报告，不改 POS 库存 — 需在 OneWarehouse 调整。"],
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
    minutes: 4,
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
        body: ["แจ้งเติมเมื่อขายได้อีกไม่ถึงกี่วัน (1–60) · เติมให้พอขายกี่วัน (7–120) · ถือว่าค้างเมื่ออยู่เกินกี่วัน (14–720)\nปรับตัวเลขแล้วรายการด้านล่างคำนวณใหม่ทันที (เป็นการดูอย่างเดียว ไม่เปลี่ยนข้อมูลใคร)", "Restock when cover is under N days (1–60) · refill to N days (7–120) · aged after N days (14–720).\nChange a number and the lists recalculate at once (view only — nothing is saved for others).", "可售天数低于 N 天提醒补货（1–60）· 补至 N 天（7–120）· 超过 N 天视为滞留（14–720）。\n修改后下方列表立即重算（仅查看，不影响他人）。"],
        tip: ["ช่วงเทศกาล/โปรใหญ่ ให้เพิ่ม \"เติมให้พอขาย\" เพราะยอดขายจะสูงกว่าค่าเฉลี่ย 30 วัน", "Before a festival or big promo, raise \"Refill to\" — sales will beat the 30-day average.", "节日或大促前请调高「补至」天数，因为销量会高于 30 天平均。"],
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
    summary: ["อัปเดตต้นทุนสินค้าทีละมาก ๆ: แม่แบบ → กรอก \"ต้นทุนใหม่\" → อัปโหลด → ตรวจ → ใส่ที่มา → บันทึก (ย้อนกลับทั้งชุดได้)", "Bulk-update product costs: template → fill \"New cost\" → upload → review → add a source → save (whole batch revertible)", "批量更新商品成本：模板 → 填「新成本」→ 上传 → 检查 → 填来源 → 保存（可整批撤销）"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=overview",
    minutes: 6,
    perm: "product.cost_manage",
    steps: [
      {
        title: ["ทำไมต้องมีต้นทุน", "Why costs matter", "为何需要成本"],
        body: ["ต้นทุน (ราคาก่อน VAT ต่อชิ้น) ใช้คิดมูลค่าสต๊อกและกำไรขั้นต้นในรายงาน ถ้าต้นทุนไม่อัปเดต กำไรที่เห็นจะเพี้ยน\nควรนำเข้าทุกครั้งที่ซัพพลายเออร์แจ้งราคาทุนใหม่ หรือมีสินค้าเข้าใหม่", "Cost (per unit, ex VAT) drives stock value and gross profit in reports — stale costs mean wrong profit.\nImport whenever a supplier sends new cost prices or new products arrive.", "成本（每件不含税）用于计算库存价值与报表毛利，成本过时会导致毛利失真。\n供应商更新成本价或有新品到货时都应导入。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-cost-import-btn",
        action: "click",
        title: ["กด \"นำเข้าต้นทุน\"", "Click \"Import costs\"", "点击「导入成本」"],
        body: ["ปุ่มนี้เห็นเฉพาะผู้มีสิทธิ์ดูและนำเข้าต้นทุน แผงนำเข้าจะเปิดด้านขวา (ลากขอบเพื่อขยาย หรือกดเต็มจอได้)", "Only people allowed to see and import costs have this button. The import panel opens on the right (drag its edge or go full screen).", "仅有查看和导入成本权限者可见。右侧打开导入面板（可拖动边缘或全屏）。"],
        tip: ["ไม่เห็นปุ่ม = ยังไม่มีสิทธิ์ \"จัดการต้นทุนสินค้า\" ให้ขอจากผู้ดูแลระบบ", "No button = you lack the \"manage product cost\" permission — ask an admin.", "看不到按钮 = 缺少「管理商品成本」权限，请联系管理员。"],
      },
      {
        target: "stock-cost-template",
        title: ["① ดาวน์โหลดแม่แบบ", "① Download the template", "① 下载模板"],
        body: ["\"สินค้าที่มีสต๊อก/เปิดขาย\" = ไฟล์สั้น เฉพาะที่ใช้งานจริง (แนะนำ) · \"สินค้าทั้งหมด\" = ทุก SKU\nไฟล์มี SKU · ชื่อ · แบรนด์ · คงเหลือรวม · ต้นทุนปัจจุบัน · ต้นทุนใหม่ (คอลัมน์สีฟ้า)", "\"Stocked / on-sale products\" = a short file of what's actually used (recommended) · \"All products\" = every SKU.\nColumns: SKU · name · brand · on hand · current cost · new cost (blue column).", "「有库存/在售」= 只含实际使用的商品（推荐）·「全部商品」= 所有 SKU。\n列：SKU · 名称 · 品牌 · 在库 · 当前成本 · 新成本（蓝色列）。"],
      },
      {
        title: ["กรอกไฟล์ให้ถูก", "Fill the file correctly", "正确填写文件"],
        body: ["• กรอกเฉพาะคอลัมน์ \"ต้นทุนใหม่ (ไม่รวม VAT)\" เป็นตัวเลขต่อชิ้น เช่น 12500\n• ไม่ต้องแก้คอลัมน์ \"ต้นทุนปัจจุบัน\" — ระบบไม่อ่านคอลัมน์นี้\n• แถวที่ไม่ต้องการเปลี่ยน ปล่อยว่างไว้ — ระบบข้ามให้\n• อย่าเปลี่ยน SKU ในไฟล์", "• Fill only \"New cost (ex VAT)\" with a per-unit number, e.g. 12500.\n• Don't edit \"Current cost\" — it isn't read.\n• Leave rows you don't want changed blank — they're skipped.\n• Don't change SKUs in the file.", "• 只填「新成本（不含税）」，每件数字，如 12500。\n• 不要修改「当前成本」— 系统不读取此列。\n• 不想改的行留空 — 系统会跳过。\n• 不要改动文件中的 SKU。"],
        tip: ["ผิดบ่อยที่สุด: ใส่ราคารวม VAT หรือใส่ราคาขายแทนต้นทุน → กำไรในรายงานจะต่ำ/สูงผิดจริง", "Most common mistake: entering a VAT-inclusive price or the selling price instead of cost → reported profit becomes wrong.", "最常见错误：填了含税价或售价而非成本 → 报表毛利失真。"],
      },
      {
        target: "stock-cost-upload",
        title: ["② อัปโหลดไฟล์", "② Upload the file", "② 上传文件"],
        body: ["เลือกไฟล์ .xlsx / .csv หรือลากมาวาง ระบบหาหัวคอลัมน์ SKU และต้นทุนให้เอง (ใช้ไฟล์ของตัวเองก็ได้ ขอแค่มี 2 คอลัมน์นี้)\nขั้นนี้ยังไม่บันทึกอะไร แค่เปิดหน้าตรวจ", "Choose a .xlsx / .csv file or drop it in — SKU and cost columns are detected (your own file works if it has those two).\nNothing is saved yet; it only opens the review.", "选择 .xlsx/.csv 或拖入，系统自动识别 SKU 与成本列（自有文件只要有这两列即可）。\n此步不保存，只打开检查。"],
        tip: ["ขึ้นว่า \"ไม่พบหัวคอลัมน์ SKU และต้นทุน\" = หัวคอลัมน์ถูกเปลี่ยนชื่อ ให้ใช้แม่แบบจากที่นี่", "\"Couldn't find SKU and cost columns\" = headers were renamed — use the template from here.", "提示「未找到 SKU 与成本列」= 列名被改了，请使用此处的模板。"],
      },
      {
        target: "stock-cost-review",
        title: ["③ ตรวจก่อนบันทึก", "③ Review before saving", "③ 保存前检查"],
        body: ["ป้ายสรุป: จะเปลี่ยน · เท่าเดิม · SKU ไม่พบ · ค่าไม่ถูกต้อง · เปลี่ยนแรง ≥50%\nตารางแสดง เดิม → ใหม่ และ % (แดง = ทุนขึ้น, เขียว = ทุนลง) แถวที่เปลี่ยนแรงจะไฮไลต์", "Summary tags: to change · unchanged · unknown SKUs · invalid · changes ≥50%.\nThe table shows old → new and % (red = cost up, green = cost down); big changes are highlighted.", "汇总标签：将修改 · 不变 · SKU 未找到 · 无效 · 变动 ≥50%。\n表格显示旧 → 新及 %（红 = 成本上升，绿 = 下降），大幅变动会高亮。"],
        tip: ["เห็น +900% หรือ −90% มักเป็นการพิมพ์ศูนย์เกิน/ขาด — แก้ในไฟล์แล้วอัปโหลดใหม่ ดีกว่าบันทึกไปก่อน", "+900% or −90% is usually an extra / missing zero — fix the file and upload again rather than saving.", "出现 +900% 或 −90% 多半是多打/少打了 0 — 请改文件后重新上传，而不是先保存。"],
      },
      {
        target: "stock-cost-reason",
        action: "input",
        expect: { minLength: 3, example: "ใบแจ้งราคาซัพพลายเออร์ ธ.ค." },
        title: ["ฝึกใส่ที่มาของต้นทุน", "Practise: enter the cost source", "练习：填写成本来源"],
        body: ["พิมพ์ที่มาอย่างน้อย 3 ตัวอักษร เช่น \"ใบแจ้งราคาซัพพลายเออร์ ธ.ค.\" — ปุ่มบันทึกจะกดได้เมื่อมีที่มาแล้ว\nช่องนี้ช่วยให้คนอื่นรู้ภายหลังว่าตัวเลขมาจากไหน (การพิมพ์ยังไม่บันทึกอะไร)", "Type a source of at least 3 characters, e.g. \"Supplier price notice, Dec\" — the save button unlocks once a source is entered.\nIt tells others later where the numbers came from (typing saves nothing).", "输入至少 3 个字符的来源，如「12月供应商报价」— 填写后保存按钮才可用。\n便于他人日后了解数字来源（输入本身不保存）。"],
      },
      {
        title: ["④ กดบันทึก", "④ Save", "④ 保存"],
        body: ["ปุ่ม \"บันทึก N รายการ\" ข้างช่องที่มา คือปุ่มที่ทำให้ต้นทุนเปลี่ยนจริง — กดเมื่อตรวจครบแล้วเท่านั้น\nบันทึกเฉพาะแถวที่ \"จะเปลี่ยน\" · SKU ไม่พบ / ค่าไม่ถูกต้อง ไม่ถูกบันทึก", "The \"Save N\" button next to the source box is what really changes costs — press it only after reviewing.\nOnly \"to change\" rows are saved · unknown SKUs / invalid values are not.", "来源框旁的「保存 N 条」按钮才会真正修改成本 — 检查完再按。\n只保存「将修改」的行 · 未找到的 SKU / 无效值不保存。"],
      },
      {
        target: "stock-cost-tabs",
        title: ["ประวัติ / ย้อนกลับ", "History / revert", "历史 / 撤销"],
        body: ["แท็บ \"ประวัติ / ย้อนกลับ\" เก็บทุกชุดที่นำเข้า ใครทำ เมื่อไร ไฟล์ไหน กี่แถว เปลี่ยนกี่รายการ และกด \"ย้อนกลับ\" ทั้งชุดได้ถ้านำเข้าผิด", "The \"History / revert\" tab keeps every batch — who, when, which file, rows and changes — and \"Revert\" undoes a whole batch if it was wrong.", "「历史/撤销」标签保存每批导入（操作人、时间、文件、行数、修改数），导入有误可点「撤销」整批恢复。"],
        tip: ["รายการที่ถูกแก้ต้นทุนต่อหลังชุดนั้น จะไม่ถูกย้อน (ระบบแจ้งว่าข้ามกี่รายการ) — กันไม่ให้ทับงานที่คนอื่นแก้ทีหลัง", "Items whose cost was edited again after that batch are skipped (you're told how many) — so later edits aren't overwritten.", "该批之后又被修改过成本的商品不会撤销（会提示跳过数量），以免覆盖他人后来的修改。"],
      },
      {
        title: ["ตรวจผลและเสร็จสิ้น", "Verify and finish", "核对并完成"],
        body: ["มูลค่าตามทุนในหน้าภาพรวม (ถ้ามีสิทธิ์) และกำไรขั้นต้นในรายงานจะใช้ต้นทุนใหม่ทันที — สุ่มดูสินค้า 2–3 ตัวว่าตัวเลขสมเหตุผล", "Value at cost on the overview (if permitted) and gross profit in reports use the new costs right away — spot-check 2–3 products.", "概览中的成本价值（有权限时）与报表毛利立即采用新成本 — 抽查 2–3 个商品是否合理。"],
      },
    ],
  },

  // ───────────── 7) สมุดเข้า-ออก ─────────────
  {
    id: "stock-ledger",
    group: "stock",
    title: ["สมุดเข้า-ออกสต๊อก", "Stock in/out ledger", "库存进出流水"],
    summary: ["ทุกการเปลี่ยนยอด: เวลา สาขา สินค้า ประเภท จำนวน ยอดหลังรายการ เอกสาร และผู้ทำ — ฝึกค้นเลขเอกสารได้", "Every stock change: time, branch, product, type, qty, balance after, document and who — with document-search practice", "每次库存变动：时间、门店、商品、类型、数量、结余、单据与操作人 — 含单号搜索练习"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=ledger",
    minutes: 4,
    perm: "inventory.view",
    steps: [
      {
        title: ["สมุดบัญชีของสต๊อก", "The stock's account book", "库存的账本"],
        body: ["ทุกการเปลี่ยนยอด (ขาย คืน รับ/ส่งโอน ปรับตาม JST นับ ปรับยอด ชำรุด ส่งเคลม/รับเคลม ยอดยกมา) ถูกบันทึกที่นี่อัตโนมัติ ใช้ตอบคำถาม \"ของหายไปไหน\" ได้เสมอ", "Every change (sale, return, transfer in/out, JST sync, count, adjustment, write-off, claim out/in, opening) is logged here automatically — the answer to \"where did it go?\".", "每次变动（销售、退货、调入/调出、JST 同步、盘点、调整、报损、送修/修回、期初）都会自动记录 — 随时回答「货去哪了」。"],
      },
      {
        path: "/admin/inventory?tab=ledger",
        target: "stock-ledger-filters",
        action: "input",
        expect: { minLength: 3, example: "TF-" },
        title: ["ฝึกค้นเลขเอกสาร", "Practise: search a document", "练习：搜索单号"],
        body: ["ช่องค้นหาค้นได้ทั้ง SKU ชื่อ และเลขเอกสาร (เลขบิล เลขใบโอน) ลองพิมพ์ \"TF-\" เพื่อดูรายการจากใบโอน หรือพิมพ์เลขบิลจริง\nข้าง ๆ เป็นช่วงวันที่ (ค่าเริ่มต้น 30 วันล่าสุด) ปุ่ม Excel ดาวน์โหลดตามตัวกรอง", "The search box finds SKUs, names and document numbers (bills, transfers). Try \"TF-\" for transfer entries, or a real bill number.\nNext to it is the date range (last 30 days by default); Excel exports what's filtered.", "搜索框可搜 SKU、名称与单号（账单、调拨单）。试输入「TF-」查看调拨记录，或输入真实单号。\n旁边是日期范围（默认近 30 天），Excel 导出当前筛选结果。"],
        tip: ["หาไม่เจอทั้งที่มั่นใจว่ามีรายการ → ขยายช่วงวันที่ย้อนหลังก่อน และดูตัวกรองสาขาด้านบน", "Sure it exists but can't find it? Widen the date range first and check the branch filter above.", "确信存在却找不到 → 先扩大日期范围，并检查上方门店筛选。"],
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
        target: "stock-ledger-table",
        title: ["หาจุดที่ยอดเริ่มเพี้ยน", "Find where it went wrong", "找出开始异常的那一笔"],
        body: ["กดชื่อสินค้าที่สงสัย แล้วไล่ดูแถวย้อนหลัง: ยอดหลังรายการลดลงตรงไหนโดยไม่มีเอกสารที่ควรมี หรือมีการปรับยอด/ชำรุดที่ไม่คาดคิด ดูคอลัมน์ผู้ทำและหมายเหตุประกอบ", "Click the suspect product and read back through the rows: where did the balance drop without the expected document, or an unexpected adjustment / write-off appear? Check the person and note columns.", "点可疑商品逐行回看：结余在哪一笔无对应单据却下降，或出现意外的调整/报损？结合操作人与备注列判断。"],
      },
      {
        title: ["ใช้คู่กับภาพรวม", "Use it with the overview", "与概览配合使用"],
        body: ["ในแท็บภาพรวม กดประเภทใน \"แยกตามประเภท\" จะเปิดสมุดที่กรองประเภทนั้นให้ทันที · ในแผงตามรอยก็มีปุ่มไปสมุดของสาขา/สินค้านั้น", "On the overview, clicking a type under \"By movement type\" opens the ledger filtered to it · the trace panel also links to the branch/product ledger.", "在概览中点「按类型」中的类型会直接打开该类型流水 · 追溯面板也可跳转到门店/商品流水。"],
      },
    ],
  },

  // ───────────── 8) นับสต๊อกสิ้นเดือนทั้งสาขา ─────────────
  {
    id: "stock-month-end-count",
    group: "stock",
    title: ["นับสต๊อกสิ้นเดือนทั้งสาขา", "Month-end full-branch stock count", "月末全店盘点"],
    summary: ["เตรียมร้าน → เปิดรอบนับทั้งร้าน (Freeze/Cut-off · ปิดตา · เกณฑ์นับซ้ำ) → นับ/สแกน → ส่งตรวจ → นับซ้ำ → อนุมัติ → ตรวจผลในสมุด", "Prepare → open a whole-branch count (Freeze/Cut-off · blind · recount rules) → count/scan → submit → recount → approve → verify in the ledger", "准备 → 开全店盘点（冻结/Cut-off · 盲盘 · 复盘阈值）→ 点数/扫码 → 提交 → 复盘 → 审批 → 在流水中核对"],
    pages: ["/pos/count", "/admin/inventory"],
    start: "/pos/count",
    minutes: 8,
    perm: "inventory.count",
    steps: [
      {
        title: ["นับสิ้นเดือนเพื่ออะไร", "Why a month-end count", "为什么月末盘点"],
        body: ["ตรวจของจริงทั้งสาขาเทียบกับระบบ ให้ยอดยกไปเดือนหน้าถูกต้อง หาของหาย/วางผิดที่ และ SN ที่ไม่ตรง\nผลต่างปรับเข้าสต๊อกหลังผู้มีสิทธิ์อนุมัติเท่านั้น และผู้นับอนุมัติเองไม่ได้", "Check every physical item against the system so next month starts with correct balances, and find missing / misplaced items and serial mismatches.\nVariances post only after an authorised approval, and counters can't approve their own count.", "全店实物与系统核对，确保下月期初准确，并找出丢失/错放及 SN 不符。\n差异只在有权限者审批后入账，盘点人不能自批。"],
      },
      {
        title: ["เตรียมก่อนนับ", "Before you start", "盘点前准备"],
        body: ["• รับใบโอนที่ของมาถึงแล้วให้เรียบร้อย (ของที่ยัง \"ระหว่างทาง\" ไม่อยู่ในยอดสาขา)\n• ของที่ลูกค้าจ่ายแล้วรอมารับ ระบบตัดสต๊อกไปแล้ว — แยกไว้ ไม่ต้องนับ\n• ของชำรุด/รับคืน ไม่ควรอยู่บนชั้นขาย ให้แยกโซน\n• แบ่งคนนับตามโซน และกำหนดหัวหน้าที่จะอนุมัติ (คนละคนกับคนนับ)", "• Receive transfers that have physically arrived (units still \"in transit\" aren't in the branch balance).\n• Paid items awaiting pickup are already deducted — set them aside, don't count them.\n• Damaged / returned items shouldn't sit on the sales shelf — separate them.\n• Split counters by zone and pick an approver who isn't counting.", "• 已到货的调拨先完成收货（「在途」不计入门店库存）。\n• 已付款待取的商品已扣库存 — 单独放置，不要计入。\n• 损坏/退回品不应在销售货架 — 分区存放。\n• 按区域分配盘点人，并指定不参与盘点的审批人。"],
        tip: ["ห้ามเปิดรอบนับซ้อนสินค้าเดียวกัน — ถ้ามีใบนับเจาะจุดค้างอยู่ ให้ปิดหรือยกเลิกก่อน", "Counts can't overlap on the same products — finish or cancel any open spot count first.", "同一商品不能重复开盘点 — 若有未结束的抽盘，请先完成或取消。"],
      },
      {
        path: "/pos/count",
        target: "pos-count-new",
        title: ["เปิดรอบนับ: ขอบเขต \"ทั้งร้าน\"", "Open a count: scope \"Whole branch\"", "开盘点：范围选「全店」"],
        body: ["กด \"เปิดรอบนับ\" แล้วเลือกขอบเขต \"ทั้งร้าน\" (มีตัวเลือกอื่น: ตามหมวด / ตามแบรนด์ / เลือกสินค้า / นับเปิดระบบ)\nช่องโซนและหมายเหตุไม่บังคับ เช่น \"นับสิ้นเดือน ธ.ค.\"", "Tap \"New count\" and choose scope \"Whole branch\" (others: category / brand / selected SKUs / opening).\nZone and note are optional, e.g. \"December month-end count\".", "点「新建盘点」，范围选「全店」（其他：按品类 / 按品牌 / 指定商品 / 开业盘点）。\n区域与备注选填，如「12月月末盘点」。"],
        tip: ["ขอบเขตเกิน 5,000 รายการระบบจะไม่ให้เปิด — แบ่งเป็นหลายรอบตามหมวดหรือแบรนด์", "Scopes over 5,000 lines are refused — split into several counts by category or brand.", "范围超过 5,000 行会被拒绝 — 请按品类或品牌拆成多次盘点。"],
      },
      {
        target: "pos-count-new",
        title: ["เลือกโหมด: Freeze หรือ Cut-off", "Pick a mode: Freeze or Cut-off", "选择模式：冻结或 Cut-off"],
        body: ["🔒 ล็อกสต๊อก (Freeze): สินค้าในรอบห้ามขาย/รับเข้า/โอน จนกว่าจะอนุมัติหรือยกเลิก — แม่นที่สุด แนะนำสำหรับนับสิ้นเดือนนอกเวลาขายและสินค้า SN\n🛒 ขายต่อได้ (Cut-off): ระบบจำยอด ณ วินาทีที่นับแต่ละรายการ แล้วปรับเฉพาะส่วนต่าง ไม่ทับการขายที่เกิดหลังนับ", "🔒 Freeze: items in the count can't be sold / received / transferred until approval or cancel — the most accurate; recommended for month-end outside opening hours and for serial items.\n🛒 Cut-off: the system remembers the balance at the moment each line is counted and posts only the difference, never overwriting later sales.", "🔒 冻结：盘点内商品在审批或取消前禁止销售/入库/调拨 — 最准确，建议非营业时间的月末盘点及 SN 商品使用。\n🛒 Cut-off：系统记录每行盘点那一刻的数量，只调整差额，不覆盖之后的销售。"],
        tip: ["เลือก Freeze แล้วขึ้นว่ามีตะกร้ากำลังชำระเงิน = รอให้ขายเสร็จก่อน หรือเปลี่ยนเป็น Cut-off", "Freeze refused because a checkout is in progress? Wait for the sale to finish, or use Cut-off.", "选冻结时提示有正在结账的购物车 = 等结账完成，或改用 Cut-off。"],
      },
      {
        target: "pos-count-new",
        title: ["ปิดตา + เกณฑ์นับซ้ำ + ผู้นับ", "Blind + recount rules + counters", "盲盘 + 复盘阈值 + 盘点人"],
        body: ["• ปิดตา (Blind): ผู้นับไม่เห็นยอดระบบจนกว่าจะส่งตรวจ — กันนับตามตัวเลข (เปิดไว้เป็นค่าเริ่มต้น)\n• เกณฑ์ต้องนับซ้ำ: ผลต่างเกินกี่ชิ้น / % / มูลค่า · ใส่ 0 ชิ้น = ต่างแม้ชิ้นเดียวก็ต้องนับซ้ำ · สินค้า SN ที่ไม่ตรงต้องนับซ้ำเสมอ\n• \"รอบนับซ้ำต้องเป็นพนักงานคนละคน\" (ติ๊กไว้เป็นค่าเริ่มต้น)\n• ผู้รับผิดชอบนับ: ไม่เลือก = ทุกคนที่มีสิทธิ์นับได้", "• Blind: counters don't see system qty until submit — stops counting to the number (on by default).\n• Recount threshold: variance above N pcs / % / value · 0 pcs = any difference needs a recount · serial mismatches always need one.\n• \"Recount must be a different person\" (ticked by default).\n• Counters: none selected = anyone with count permission.", "• 盲盘：提交前看不到系统数量，防止照数填写（默认开启）。\n• 复盘阈值：差异超过 N 件 / % / 金额 · 0 件 = 有任何差异都需复盘 · SN 不符必定复盘。\n•「复盘须由另一人」（默认勾选）。\n• 盘点人：不选 = 所有有权限者均可盘点。"],
      },
      {
        target: "pos-count-row",
        action: "click",
        title: ["เข้าไปในรอบนับ", "Open the count", "进入盘点单"],
        body: ["กดแถวรอบนับเพื่อเริ่ม หัวตารางบอกความคืบหน้า (นับแล้ว/ทั้งหมด) และเกณฑ์นับซ้ำ ใช้ช่องค้นหา SKU/ชื่อ เพื่อกระโดดไปสินค้าที่อยู่ตรงหน้า", "Tap the count row to start. The header shows progress (counted / total) and the recount threshold; use the SKU / name search to jump to the item in front of you.", "点击盘点行开始。表头显示进度（已盘/总数）与复盘阈值；用 SKU/名称搜索跳到眼前的商品。"],
      },
      {
        target: "pos-count-qty",
        title: ["สินค้าไม่มี SN: กรอกจำนวนจริง", "Non-serial items: enter the real qty", "无 SN 商品：填写实际数量"],
        body: ["กรอกจำนวนที่นับได้ · ช่องว่าง = ยังไม่นับ (ไม่ใช่ 0) ถ้าไม่มีของจริง ๆ ให้กรอก 0\nระบบบันทึกอัตโนมัติระหว่างนับ หลายคนนับพร้อมกันคนละโซนได้", "Enter what you counted · blank = not counted (not 0); if there's truly none, type 0.\nProgress autosaves; several people can count different zones at once.", "填写实盘数量 · 空白 = 未盘（不是 0），确实没有请填 0。\n自动保存，多人可同时分区盘点。"],
        tip: ["ส่งตรวจไม่ได้เพราะ \"ยังมีรายการที่ไม่ได้นับ\" → กรอกยอด หรือกด \"ข้าม\" พร้อมเหตุผล (เช่น ของอยู่ระหว่างซ่อม) — รายการที่ข้ามจะไม่ถูกปรับสต๊อก", "Can't submit because \"lines not counted\"? Enter a qty or \"Skip\" with a reason (e.g. under repair) — skipped lines aren't adjusted.", "因「仍有未盘行」无法提交 → 填写数量或点「跳过」并填原因（如维修中）— 跳过的行不调整库存。"],
      },
      {
        target: "pos-count-sn",
        title: ["สินค้ามี SN: สแกนทุกชิ้น", "Serial items: scan every unit", "SN 商品：逐台扫描"],
        body: ["กดปุ่มสแกน แล้วยิงบาร์โค้ด SN ทุกชิ้นที่เห็นจริง (ไม่ต้องดูว่าระบบมีอะไร) แล้วกดบันทึก · ไม่เจอเลยให้บันทึกโดยไม่สแกน\nกรอกเป็นจำนวนอย่างเดียวไม่ได้ และ SN เดียวกันนับซ้ำในสินค้าอื่นไม่ได้", "Tap scan and shoot every unit you physically see (don't look at what the system has), then save · none found? save without scanning.\nTyping only a quantity isn't accepted, and one serial can't be counted under two products.", "点扫描，扫所有实际看到的 SN（不必看系统），然后保存 · 一台没有就不扫直接保存。\n不能只填数量，同一 SN 不能在两个商品下重复计数。"],
      },
      {
        target: "pos-count-submit",
        title: ["ส่งตรวจ", "Submit", "提交"],
        body: ["นับครบแล้วกด \"ส่งตรวจ\" · รายการที่ต่างเกินเกณฑ์จะถูกไฮไลต์และรอบกลายเป็น \"ต้องนับซ้ำ\" · ถ้าไม่มีอะไรเกิน รอบไป \"รอตรวจทาน/อนุมัติ\"", "When finished tap \"Submit\" · lines over the threshold are highlighted and the count becomes \"Recount\" · otherwise it moves to \"Review\".", "盘完点「提交」· 超出阈值的行会高亮，盘点变为「需复盘」· 否则进入「待审批」。"],
      },
      {
        title: ["นับซ้ำโดยอีกคน", "Recount by someone else", "由他人复盘"],
        body: ["ให้พนักงานคนอื่นนับเฉพาะรายการที่ไฮไลต์ (ผู้นับรอบแรกนับซ้ำรายการตัวเองไม่ได้) แล้วกดส่งตรวจอีกครั้ง\nรายการที่ต้องนับซ้ำกด \"ข้าม\" ไม่ได้", "Another staff member recounts only the highlighted lines (the first counter can't recount their own), then submits again.\nRecount lines can't be skipped.", "由另一名员工只复盘高亮行（首轮盘点人不能复盘自己的行），然后再次提交。\n需复盘的行不能跳过。"],
      },
      {
        target: "pos-count-approve",
        title: ["หัวหน้าอนุมัติ", "Supervisor approves", "主管审批"],
        body: ["ผู้มีสิทธิ์อนุมัติผลนับ (ต้องไม่ใช่คนที่นับในรอบนี้) ดูนับขาด/นับเกิน มูลค่าผลต่าง และผลตรวจราย SN แล้วกด \"อนุมัติ\" → ยืนยัน ระบบปรับสต๊อกตามผลต่างครั้งเดียว (กดซ้ำไม่ปรับซ้ำ)", "A count approver (who didn't count in this session) reviews short / over, variance value and the per-serial results, then taps \"Approve\" → confirm. Stock is adjusted once (pressing again won't double-post).", "有盘点审批权限且未参与本次盘点的人查看盘亏/盘盈、差异金额与逐 SN 结果，点「批准」→ 确认，系统按差异调整一次（重复点击不会重复调整）。"],
        tip: ["\"ขายแล้วแต่ยังอยู่\" อาจแปลว่าส่งเครื่องผิดชิ้นให้ลูกค้า — ตรวจบิลที่อ้าง ติดต่อลูกค้า และแก้ SN ในบิลก่อนอนุมัติ · สาขาผูก OneWarehouse จะได้รายงานผลต่างไปปรับใน OneWarehouse แทน", "\"Sold but present\" may mean the customer got a different unit — check the bill, contact the customer and fix the bill's serial before approving · OneWarehouse-linked branches get a variance report to adjust in OneWarehouse instead.", "「已售仍在」可能是给顾客发错机器 — 审批前核对单据、联系顾客并更正单据 SN · 绑定 OneWarehouse 的门店则得到差异报告，在 OneWarehouse 调整。"],
      },
      {
        path: "/admin/inventory?tab=ledger",
        target: "stock-ledger-types",
        title: ["ตรวจผลที่หลังบ้าน", "Verify in the back office", "在后台核对"],
        body: ["ที่สมุดเข้า-ออก กดชิป \"ปรับตามนับ / JST\" เพื่อดูทุกบรรทัดที่รอบนับนี้ปรับ (เลขเอกสาร ผู้ทำ ยอดหลังรายการ)\nจากนั้นดูแถบตรวจสมุดในแท็บภาพรวม ควรเป็นสีเขียว", "In the ledger, click the \"Count / JST adjust\" chip to see every line this count adjusted (document, person, balance after).\nThen the integrity bar on the overview should be green.", "在进出流水中点「盘点/JST 调整」标签查看本次盘点调整的每一行（单号、操作人、结余）。\n之后概览页的核对栏应为绿色。"],
      },
      {
        title: ["สรุปลำดับงาน", "The flow in one line", "流程小结"],
        body: ["เตรียมร้าน → เปิดรอบ (ทั้งร้าน · โหมด · ปิดตา · เกณฑ์) → นับ/สแกน → ส่งตรวจ → นับซ้ำโดยอีกคน → อนุมัติโดยคนที่ไม่ได้นับ → ตรวจสมุด\nยกเลิกรอบได้ (ต้องใส่เหตุผล) จะไม่มีการปรับสต๊อก แต่รอบที่อนุมัติแล้วยกเลิกไม่ได้", "Prepare → open (whole branch · mode · blind · threshold) → count/scan → submit → recount by another person → approve by a non-counter → check the ledger.\nA count can be cancelled with a reason (nothing posts), but an approved count can't be cancelled.", "准备 → 开盘点（全店 · 模式 · 盲盘 · 阈值）→ 点数/扫码 → 提交 → 他人复盘 → 未参与盘点者审批 → 核对流水。\n可填写原因取消盘点（不调整库存），但已审批的盘点不能取消。"],
      },
    ],
  },

  // ───────────── 9) แก้ปัญหาสต๊อกไม่ตรง ─────────────
  {
    id: "stock-fix-mismatch",
    group: "stock",
    title: ["แก้ปัญหาสต๊อกไม่ตรง", "Fix stock that doesn't match", "库存不符排查"],
    summary: ["ไล่หาสาเหตุทีละขั้น: แถบตรวจสมุด → ความผิดปกติ → SN ไม่เท่ายอด → สมุดเข้า-ออก → ตามรอย SN → นับเจาะจุด → ขอปรับพร้อมอนุมัติ", "Step-by-step diagnosis: integrity bar → anomalies → serial mismatch → ledger → serial trace → spot count → adjustment with approval", "逐步排查：核对栏 → 异常 → SN 不符 → 进出流水 → 追溯 SN → 抽盘 → 申请调整并审批"],
    pages: ["/admin/inventory"],
    start: "/admin/inventory?tab=overview",
    minutes: 8,
    perm: "inventory.view",
    steps: [
      {
        title: ["อาการที่พบบ่อย", "Typical symptoms", "常见症状"],
        body: ["• หน้าร้านบอกของหมด แต่ระบบว่ายังมี (หรือกลับกัน)\n• สแกน SN ขายไม่ได้ เพราะระบบว่าอยู่สาขาอื่น\n• ยอดติดลบ\nกฎทอง: หาสาเหตุก่อนแก้ยอด — ถ้าแก้ยอดทันที ปัญหาเดิมจะกลับมาอีก", "• The store says it's out, the system says there's stock (or vice versa).\n• A serial won't sell because the system puts it at another branch.\n• Negative stock.\nGolden rule: find the cause before fixing the number — or the problem comes back.", "• 门店说没货，系统说有（或相反）。\n• SN 无法销售，因为系统显示在别的门店。\n• 负库存。\n黄金法则：先找原因再改数量 — 否则问题会反复。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-branch-filter",
        title: ["① เลือกสาขาที่มีปัญหา", "① Pick the branch", "① 选择问题门店"],
        body: ["เลือกสาขาที่สงสัย ตัวเลขและแถบตรวจทั้งหน้าจะเหลือเฉพาะสาขานั้น", "Choose the suspect branch — numbers and the integrity bar narrow to it.", "选择可疑门店，页面数字与核对栏只显示该门店。"],
      },
      {
        target: "stock-integrity",
        title: ["② ดูแถบตรวจสมุด", "② Read the integrity bar", "② 查看核对栏"],
        body: ["แดง = สมุดไม่ตรงยอดคงเหลือ · มีข้อความ \"รายการไม่ระบุที่มา\" = มีการเปลี่ยนยอดที่ไม่มีเอกสารอ้างอิง ต้องหาว่าใครทำ ทำไม", "Red = ledger doesn't match on-hand · \"entries without a source\" = changes with no document — find out who and why.", "红色 = 流水与库存不符 ·「无来源记录」= 无单据的变动 — 需查明谁做的、为什么。"],
      },
      {
        path: "/admin/inventory?tab=advice",
        target: "stock-advice-anomaly",
        title: ["③ ดูรายการความผิดปกติ", "③ Check the anomaly list", "③ 查看异常列表"],
        body: ["ระบบรวมไว้ให้แล้ว 3 แบบ: SN ไม่เท่ายอด · ยอดติดลบ · ปรับยอดไม่ระบุที่มา\nกดชื่อสินค้าเพื่อตามรอย · \"สร้างใบนับ\" นับเจาะจุดได้ทันที · \"สร้างงาน\" มอบให้คนตามต่อ", "Three kinds are listed for you: serial mismatch · negative stock · unexplained adjustment.\nClick a product to trace it · \"Spot count\" opens a count at once · \"Create task\" hands it to someone.", "系统已汇总 3 类：SN 不符 · 负库存 · 无来源调整。\n点商品名追溯 ·「创建盘点」立即抽盘 ·「创建任务」分派跟进。"],
      },
      {
        path: "/admin/inventory?tab=products",
        target: "stock-sn-search",
        action: "input",
        expect: { minLength: 2 },
        title: ["④ ฝึกค้นสินค้าที่สงสัย", "④ Practise: search the suspect product", "④ 练习：搜索可疑商品"],
        body: ["พิมพ์ชื่อรุ่นหรือ SKU ของสินค้าที่มีปัญหา แล้วกดแถวสินค้าเพื่อดูคอลัมน์ \"ต่าง\" รายสาขา", "Type the model or SKU of the problem item, then click its row to see \"Diff\" per branch.", "输入问题商品的型号或 SKU，点击该行查看各门店「差异」。"],
      },
      {
        target: "stock-sn-branches",
        title: ["⑤ อ่านคอลัมน์ \"ต่าง\" รายสาขา", "⑤ Read \"Diff\" per branch", "⑤ 查看各门店「差异」"],
        body: ["+ = ยอดระบบมากกว่า SN ในสาขา (มักเป็นของหาย / ขายผิดชิ้น / SN ยังไม่ถูกบันทึก)\n− = SN มากกว่ายอด (มักเป็นรับเข้าที่ยอดไม่ขึ้น / โอนที่ยังไม่กดรับ)", "+ = system qty above serials at the branch (often lost, wrong unit sold, or serial not recorded).\n− = more serials than qty (often a receipt that didn't post, or a transfer not yet received).", "+ = 系统数量多于在店 SN（常见：丢失、发错机器、SN 未登记）。\n− = SN 多于数量（常见：入库未过账、调拨未确认收货）。"],
      },
      {
        path: "/admin/inventory?tab=ledger",
        target: "stock-ledger-filters",
        action: "input",
        expect: { minLength: 2 },
        title: ["⑥ ฝึกค้นในสมุดเข้า-ออก", "⑥ Practise: search the ledger", "⑥ 练习：搜索进出流水"],
        body: ["พิมพ์ SKU หรือชื่อสินค้าเดียวกัน แล้วขยายช่วงวันที่ย้อนไปถึงวันที่ยอดยังถูก ไล่ดูว่าแถวไหนทำให้ยอดเพี้ยน", "Type the same SKU or name, widen the dates back to when the count was still right, and find the row where it went off.", "输入相同 SKU 或名称，把日期扩大到数量仍正确的时候，找出导致偏差的那一行。"],
      },
      {
        target: "stock-ledger-types",
        title: ["⑦ กรองประเภทที่น่าสงสัย", "⑦ Filter suspicious types", "⑦ 筛选可疑类型"],
        body: ["เลือก \"ปรับยอด\" \"ชำรุด / ตัดจำหน่าย\" \"ปรับตามนับ / JST\" ก่อน — เป็นจุดที่ยอดเปลี่ยนโดยไม่มีการขาย แล้วดูผู้ทำและหมายเหตุ\nถ้าเป็น \"โอนออก\" ที่ปลายทางยังไม่รับ ของอยู่ระหว่างทาง ไม่ได้หาย", "Start with \"Manual adjust\", \"Damage / write-off\" and \"Count / JST adjust\" — where stock changes without a sale — and read who and the note.\nA \"Transfer out\" the destination hasn't received is in transit, not lost.", "先选「调整」「损坏/报损」「盘点/JST 调整」— 这些是非销售导致的变动，再看操作人与备注。\n目的地尚未收货的「调出」属于在途，并非丢失。"],
      },
      {
        path: "/admin/inventory?tab=overview",
        target: "stock-sn-trace",
        action: "input",
        expect: { minLength: 4 },
        title: ["⑧ ตามรอย SN ที่หาย", "⑧ Trace the missing serial", "⑧ 追溯缺失的 SN"],
        body: ["พิมพ์ SN ที่หาไม่เจอแล้วกด Enter ดูเหตุการณ์ล่าสุด: อยู่สาขาไหน อยู่ในใบโอนใบไหน หรือขายไปบิลไหนแล้ว", "Type the missing serial and press Enter. The latest event shows the branch, the transfer it's on, or the bill that sold it.", "输入找不到的 SN 并回车，最新事件显示所在门店、所在调拨单或已售出的单据。"],
        tip: ["ที่หน้า \"ตามรอย SN\" (/admin/serials) จะเห็นการเทียบกับคลังกลาง JST ด้วย เช่น \"POS อยู่สาขา A แต่ JST อยู่สาขา B — ตรวจใบโอน\"", "The \"Trace a serial\" page (/admin/serials) also compares with JST, e.g. \"POS says branch A, JST says branch B — check the transfer\".", "「追溯 SN」页（/admin/serials）还会与 JST 对比，如「POS 在 A 店，JST 在 B 店 — 请检查调拨单」。"],
      },
      {
        title: ["สาเหตุที่เจอบ่อยและวิธีแก้", "Common causes and fixes", "常见原因与处理"],
        body: ["• ใบโอนยังไม่กดรับ → ให้ปลายทางรับใบโอน (ไม่ใช่ปรับยอด)\n• ขายผิดชิ้น (บิลระบุ SN หนึ่ง แต่ให้อีกเครื่อง) → แก้ SN ในบิลและติดต่อลูกค้า\n• บิลยังไม่เข้าคลังกลาง → ดูที่มาของบิลในหน้ายอดขาย\n• ของหาย/เสียจริง → นับยืนยัน แล้วขอปรับสต๊อก", "• Transfer not received → have the destination receive it (don't adjust).\n• Wrong unit sold (bill says one serial, customer got another) → fix the bill's serial and contact the customer.\n• Bill not in the central warehouse → check the bill's trace in Sales.\n• Really lost / damaged → confirm by counting, then request an adjustment.", "• 调拨未收货 → 让目的门店确认收货（不要调整）。\n• 发错机器（单据为一个 SN，实际给了另一台）→ 更正单据 SN 并联系顾客。\n• 单据未进入中央仓 → 在销售页查看单据来源。\n• 确实丢失/损坏 → 先盘点确认，再申请调整。"],
      },
      {
        path: "/admin/inventory?tab=products",
        target: "stock-sn-count",
        title: ["⑨ นับยืนยันก่อนแก้", "⑨ Confirm by counting first", "⑨ 先盘点确认"],
        body: ["เปิดสินค้านั้น เลือกสาขา แล้วกด \"สร้างใบนับ SN\" (ปิดตา · ขายต่อได้) ให้หน้าร้านสแกน ผลนับที่อนุมัติแล้วจะปรับยอดให้เอง — มักไม่ต้องขอปรับแยก", "Open the product, pick the branch and press \"Open serial count\" (blind · cut-off) for the store to scan. An approved count adjusts stock itself — often no separate adjustment is needed.", "打开该商品、选门店后点「创建 SN 盘点」（盲盘 · Cut-off）让门店扫码。审批后的盘点会自动调整库存 — 通常无需另行申请调整。"],
      },
      {
        path: "/pos/adjust",
        target: "posx-adjust-reason",
        title: ["⑩ ถ้ายังต้องแก้: ขอปรับสต๊อก", "⑩ If still needed: request an adjustment", "⑩ 仍需修正：申请库存调整"],
        body: ["ที่หน้าร้าน › ปรับสต๊อก เลือกเหตุผลให้ตรงความจริง (ชำรุด · สูญหาย · พบเพิ่ม · แก้ยอดผิด …) ใส่หมายเหตุที่อธิบายสาเหตุที่หาเจอ เพิ่มสินค้า/SN แล้วกด \"ส่งขออนุมัติ\"\nสต๊อกเปลี่ยนหลังผู้อนุมัติ (คนละคนกับผู้ขอ) อนุมัติแล้วเท่านั้น", "In POS › Stock adjust, choose the true reason (damaged · lost · found · correction …), write a note explaining the cause you found, add items/serials and tap \"Submit for approval\".\nStock changes only after an approver (not the requester) approves.", "在 POS › 库存调整中选择真实原因（损坏 · 丢失 · 盘盈 · 更正…），在备注中说明查到的原因，添加商品/SN 后点「提交审批」。\n只有审批人（非申请人）批准后库存才会变化。"],
        tip: ["สาขาที่ผูกคลังกลาง OneWarehouse ต้องปรับยอดที่ OneWarehouse — POS ไม่แก้ยอดเอง", "OneWarehouse-linked branches adjust in OneWarehouse — POS won't change their stock.", "绑定 OneWarehouse 的门店须在 OneWarehouse 调整 — POS 不自行修改。"],
      },
      {
        title: ["ปิดงานและกันไม่ให้เกิดซ้ำ", "Close it and prevent repeats", "结案并防止再发"],
        body: ["ตรวจว่าแถบตรวจสมุดกลับเป็นสีเขียว และ \"ต่าง\" ของสินค้านั้นเป็น ✓\nบันทึกสาเหตุใน \"สร้างงาน\" ถ้าต้องตามต่อ และนัดนับหมุนเวียนสินค้ามูลค่าสูงเป็นประจำ", "Check the integrity bar is green again and the product's \"Diff\" shows ✓.\nRecord the cause in a task if follow-up is needed, and schedule regular cycle counts for high-value items.", "确认核对栏恢复绿色、该商品「差异」显示 ✓。\n如需跟进可用「创建任务」记录原因，并对高价值商品定期循环盘点。"],
      },
    ],
  },
];
