import type { GuideTopic } from "../types";

// โปรโมชั่น & ของแถม — หน้า /admin/campaigns (หน้า /admin/coupons ถูกรวมเข้าที่นี่แล้ว)
//   สร้างโปร 3 แบบ (ของแถม / ลดราคาสินค้า / คูปองท้ายบิล) · มุมมองตามสินค้า · วิเคราะห์การใช้งาน
export const PROMO: GuideTopic[] = [
  // ───────────── 1) สร้างโปรด้วยปุ่ม "สร้างโปร" ─────────────
  {
    id: "promo-create",
    group: "promo",
    title: ["สร้างโปร: ของแถม / ลดราคาสินค้า / คูปอง", "Create a promo: gift / product discount / coupon", "新建促销：赠品 / 商品折扣 / 优惠券"],
    summary: ["ใช้ปุ่ม \"สร้างโปร\" ตั้งโปรทีละขั้น พร้อมประโยคสรุปว่าลูกค้าได้อะไร", "Use \"New promotion\" to set up a promo step by step, with a live summary of what customers get", "用「新建促销」逐步设置，实时显示顾客可获得的优惠"],
    pages: ["/admin/campaigns", "/admin/coupons"],
    start: "/admin/campaigns",
    minutes: 5,
    perm: "campaign.manage",
    steps: [
      {
        title: ["โปรแบบไหนดี", "Which kind of promo?", "选哪种促销"],
        body: ["มี 3 แบบ:\n🎁 ซื้อแล้วแถมสินค้า — หน้าร้านใส่ของแถม ฿0 ให้อัตโนมัติ\n🏷️ ลดราคาสินค้าที่เลือก — พนักงานกดปุ่ม % ที่สินค้าในตะกร้า แล้วเลือกโปร\n🎟️ ลดท้ายบิล / คูปอง — ยอดถึงแล้วหน้าร้านเห็นการ์ดแนะนำ หรือพิมพ์รหัสคูปอง", "Three kinds:\n🎁 Buy & get a free item — the till adds the gift free (0 THB) automatically.\n🏷️ Discount selected products — staff tap % on the item in the cart and pick the promo.\n🎟️ Bill discount / coupon — once the total qualifies the till suggests it, or staff type the code.", "共 3 种：\n🎁 买赠 — 收银自动加入 0 元赠品。\n🏷️ 指定商品减价 — 店员在购物车商品上点 % 选择促销。\n🎟️ 整单折扣/优惠券 — 达到金额时收银提示，或输入券码。"],
        tip: ["ถ้าอยากให้ราคาลดเองโดยไม่ต้องกดอะไร (เช่น ราคาโปรทั้งเดือน) ใช้ สินค้าและราคา › ตั้งราคา › ราคาช่วงเวลา / โปร แทน", "Want the price to drop by itself with no tapping (e.g. a month-long promo)? Use Products & prices › Pricing › Period prices instead.", "若想无需操作自动降价（如整月促销），请改用 商品与价格 › 定价 › 时段价/促销。"],
      },
      {
        path: "/admin/campaigns",
        target: "promo-create-btn",
        action: "click",
        title: ["กด \"สร้างโปร\"", "Click \"New promotion\"", "点击「新建促销」"],
        body: ["แผงสร้างโปรจะเปิดด้านขวา", "The promotion panel opens on the right.", "右侧打开新建促销面板。"],
      },
      {
        target: "promo-type-list",
        action: "click",
        title: ["เลือกแบบโปร", "Pick the type", "选择类型"],
        body: ["กดเลือก 1 แบบ แต่ละแบบมีตัวอย่างและบอกว่าหน้าร้านใช้ยังไง\nคู่มือนี้อธิบายแบบ \"ซื้อแล้วแถมสินค้า\" เป็นหลัก อีก 2 แบบขั้นตอนคล้ายกัน", "Click one type — each shows an example and how the till uses it.\nThis guide follows \"Buy & get a free item\"; the other two work the same way.", "点选一种类型，每种都有示例和门店用法说明。\n本指南以「买赠」为例，另两种步骤类似。"],
        tip: ["ต้องการตั้งค่าละเอียด เช่น รูปปก กลุ่มแบรนด์ ช่องทาง → กด \"เปิดฟอร์มเต็ม\" ด้านล่างรายการ", "Need every option (cover image, brand scope, channels)? Use \"Open the full form\" below the list.", "需要全部选项（封面、品牌范围、渠道）？点列表下方「打开完整表单」。"],
      },
      {
        title: ["① ลูกค้าซื้ออะไร", "① What does the customer buy?", "① 顾客购买什么"],
        body: ["ค้นหาสินค้าด้วยชื่อหรือ SKU แล้วกดเพิ่ม เลือกได้ว่า\n• เฉพาะสินค้าที่เลือก / ซื้อตัวใดตัวหนึ่งในรายการ\n• สินค้าใดก็ได้ (ทุกสินค้าตามแบรนด์/สาขาที่ตั้ง)\nและกำหนดจำนวนซื้อขั้นต่ำได้", "Search by name or SKU and add products. Choose\n• only the selected products / any one of them\n• any product (everything within the set brands/branches)\nand an optional minimum quantity.", "按名称或 SKU 搜索并添加商品。可选\n• 仅所选商品 / 其中任意一个\n• 任意商品（按所设品牌/门店）\n并可设置最低购买数量。"],
        tip: ["สินค้าที่ยังไม่เปิดขาย โปรจะถูกบันทึกเป็นแบบร่าง — เปิดขายสินค้าก่อนที่หน้า สินค้าและราคา", "If an item isn't on sale yet, the promo saves as a draft — enable the product first under Products & prices.", "若商品未上架，促销会存为草稿 — 请先在商品与价格中上架。"],
      },
      {
        title: ["② แถมอะไร", "② What's the gift?", "② 赠送什么"],
        body: ["ค้นหาของแถม (แถมข้ามแบรนด์ได้) แล้วเลือกรูปแบบ\n• ได้ทุกชิ้น — แถมทุกรายการพร้อมกัน\n• ได้ 1 ชิ้น — เรียงลำดับไว้ ตัวแรกหมดใช้ตัวถัดไป หน้าร้านเปลี่ยนได้\nเห็นสต๊อกของแถมรวมทุกสาขาทันที", "Search for the gift (cross-brand is fine) and choose\n• Get every item — all gifts together\n• Get 1 item — ordered list; if the first runs out the next is used, staff can switch\nGift stock across all branches is shown right there.", "搜索赠品（可跨品牌），并选择\n• 全部赠送 — 所有赠品一起\n• 赠 1 件 — 按顺序，首个缺货用下一个，门店可更换\n可直接看到全部门店的赠品库存。"],
        tip: ["ติ๊ก \"ถ้าของแถมหมด ยังขายสินค้าหลักได้\" ไว้ ไม่งั้นเมื่อของแถมหมด หน้าร้านจะชำระเงินไม่ได้จนกว่าจะเติมของ", "Tick \"If the gift runs out, the main item can still be sold\" — otherwise the till can't check out once gifts run out.", "建议勾选「赠品缺货仍可销售主商品」，否则赠品缺货时门店无法结账。"],
      },
      {
        title: ["③ เมื่อไร / ที่ไหน", "③ When / where", "③ 时间 / 门店"],
        body: ["เลือกช่วงวันด่วน (วันนี้–สิ้นเดือน · 7 วัน · 30 วัน · ไม่กำหนดวันจบ) หรือกำหนดเอง\nกด \"+ เฉพาะบางวัน / ช่วงเวลา\" เพื่อจำกัดเช่น ทุกเสาร์–อาทิตย์ หรือ 17:00–20:00 แล้วเลือกสาขา (ว่าง = ทุกสาขา)", "Use quick ranges (to month-end · 7 days · 30 days · no end) or set your own.\n\"+ Only certain days / hours\" limits it, e.g. weekends or 17:00–20:00. Then choose branches (empty = all).", "可用快捷时段（至月底 · 7 天 · 30 天 · 不设结束）或自定义。\n点「+ 仅特定日期/时段」限制如周末或 17:00–20:00，再选门店（留空 = 全部）。"],
      },
      {
        target: "promo-name-active",
        title: ["ชื่อแคมเปญและเปิดใช้", "Name and switch on", "名称与启用"],
        body: ["ระบบตั้งชื่อให้อัตโนมัติ แก้ได้ · ติ๊ก \"เปิดใช้งานทันที\" ถ้าต้องการให้หน้าร้านเห็นเลย (ไม่ติ๊ก = เก็บไว้ก่อน)", "A name is suggested (editable) · tick \"Turn on now\" to make it live right away (untick to keep it off).", "系统自动命名（可修改）· 勾选「立即启用」即刻生效（不勾选 = 暂不启用）。"],
      },
      {
        target: "promo-summary",
        title: ["อ่านประโยคสรุป", "Read the summary", "阅读摘要"],
        body: ["กล่องนี้อัปเดตทันทีที่แก้ค่า บอกเป็นภาษาคนว่าลูกค้าซื้ออะไร ได้อะไร ใช้ได้เมื่อไร ที่ไหน — อ่านแล้วตรงใจค่อยบันทึก", "This box updates as you edit and says in plain words what the customer buys, gets, when and where — save only when it reads right.", "此框随修改实时更新，用通俗语言说明顾客买什么、得到什么、何时何地 — 确认无误再保存。"],
      },
      {
        target: "promo-save",
        title: ["บันทึก", "Save", "保存"],
        body: ["กดบันทึก (ของแถม / ส่วนลดสินค้า / คูปอง) โปรจะขึ้นในรายการแคมเปญ และหน้าร้านใช้ได้ตามช่วงเวลาที่ตั้ง", "Press save (gift / product discount / coupon). The promo appears in the campaign list and the stores use it in the set window.", "点保存（赠品/商品折扣/优惠券），促销出现在活动列表中，门店按设定时间使用。"],
        tip: ["แบบลดท้ายบิล/คูปอง: ถ้าจำกัดกลุ่มลูกค้าหรือจำนวนต่อคน หน้าร้านต้องเลือกลูกค้าในบิลก่อนใช้", "Bill discount/coupon: if you limit the customer group or uses per person, the till must attach a customer to the bill first.", "整单折扣/券：若限制客户群或每人次数，门店需先在账单中选择客户。"],
      },
      {
        title: ["เสร็จแล้ว!", "Done!", "完成！"],
        body: ["ดูว่าสินค้าแต่ละตัวมีโปรอะไรบ้างได้ที่คู่มือ \"ดูโปรตามสินค้า\" และวัดผลได้ที่ \"วิเคราะห์การใช้โปร/คูปอง\"", "See which promos each product has in \"Promotions by product\", and measure results in \"Promo / coupon usage analytics\".", "在「按商品查看促销」查看每个商品的促销，在「促销/券使用分析」衡量效果。"],
      },
    ],
  },

  // ───────────── 2) มุมมองตามสินค้า ─────────────
  {
    id: "promo-by-product",
    group: "promo",
    title: ["ดูโปรตามสินค้า", "Promotions by product", "按商品查看促销"],
    summary: ["พิมพ์ชื่อสินค้าแล้วรู้ทันทีว่ามีโปรอะไรอยู่: แถม ลดราคา หรือเป็นของแถมของโปรอื่น", "Type a product and instantly see its promos: gift, discount or being someone else's gift", "输入商品即可看到其促销：买赠、减价或作为其他促销的赠品"],
    pages: ["/admin/campaigns"],
    start: "/admin/campaigns",
    minutes: 2,
    perm: "campaign.manage",
    steps: [
      {
        title: ["สินค้านี้มีโปรอะไร?", "What promos does this item have?", "这个商品有什么促销？"],
        body: ["ลูกค้าถามบ่อยว่า \"ตัวนี้มีโปรไหม\" มุมมองตามสินค้าตอบได้ในไม่กี่วินาที และช่วยเช็กว่าโปรทับกันหรือเปล่า", "Customers often ask \"any deal on this?\" — the by-product view answers in seconds and helps spot overlapping promos.", "顾客常问「这个有优惠吗」— 按商品视图几秒即可回答，并可检查促销是否重叠。"],
      },
      {
        path: "/admin/campaigns",
        target: "promo-view-product",
        action: "click",
        title: ["สลับเป็น \"ตามสินค้า\"", "Switch to \"By product\"", "切换到「按商品」"],
        body: ["กดปุ่ม \"ตามสินค้า\" ข้างปุ่มสร้างโปร (ปุ่มไอคอนข้าง ๆ = มุมมองตาราง และการ์ด)", "Click \"By product\" next to New promotion (the icon buttons beside it are the table and card views).", "点新建促销旁的「按商品」（旁边图标为表格和卡片视图）。"],
      },
      {
        target: "promo-product-search",
        title: ["พิมพ์ชื่อสินค้าหรือ SKU", "Type a product or SKU", "输入商品或 SKU"],
        body: ["รายการจะเหลือเฉพาะสินค้าที่ตรง ข้าง ๆ กรองแบรนด์ และเลือก \"ใช้อยู่ + ตั้งเวลาไว้\" หรือ \"ทั้งหมด (รวมหมดอายุ/ปิด)\" ได้", "The list narrows to matches. Next to it filter by brand and choose \"Live + scheduled\" or \"All (incl. expired/off)\".", "列表只显示匹配项。旁边可按品牌筛选，并选「进行中+已排期」或「全部（含过期/停用）」。"],
        tip: ["จากหน้าสินค้า คลิกขวาที่แถว › \"ดูโปรที่สินค้านี้มีอยู่\" ก็มาที่นี่พร้อมค้นให้เลย", "From the product grid, right-click a row › \"See this product's promotions\" to land here pre-searched.", "在商品表中右键 ›「查看此商品促销」可直接跳转到此并自动搜索。"],
      },
      {
        target: "promo-product-type",
        title: ["กรองตามประเภทโปร", "Filter by promo type", "按促销类型筛选"],
        body: ["🎁 ซื้อแล้วแถม · 🏷️ ส่วนลดสินค้า · 🎀 เป็นของแถม (สินค้านี้ถูกแจกในโปรอื่น) ตัวเลขบอกจำนวนสินค้าแต่ละแบบ", "🎁 Buy & get · 🏷️ Product discount · 🎀 Is a gift (this item is given away in another promo). Counts show how many items each.", "🎁 买赠 · 🏷️ 商品折扣 · 🎀 作为赠品（在其他促销中被赠送）。数字为各类商品数。"],
      },
      {
        target: "promo-product-table",
        title: ["อ่านป้ายโปรในแต่ละแถว", "Read the promo tags", "查看每行促销标签"],
        body: ["แถวละ 1 สินค้า ป้ายสีบอกชนิดโปรและสถานะ (กำลังใช้ / ตั้งเวลาไว้ / หมดอายุ / ปิดอยู่)\nกดป้ายเพื่อเปิดแก้ไขโปรนั้นทีละขั้น · โปรทั้งบิลที่ใช้กับทุกสินค้าแสดงแยกไว้ด้านบน", "One row per product; coloured tags show the promo type and status (Live / Scheduled / Expired / Off).\nClick a tag to edit that promo step by step · bill-wide promos are listed separately above.", "每行一个商品，彩色标签显示促销类型与状态（进行中/已排期/已过期/停用）。\n点标签可逐步编辑该促销 · 整单促销单独显示在上方。"],
      },
      {
        title: ["พร้อมตอบลูกค้าแล้ว", "Ready to answer customers", "可以回答顾客了"],
        body: ["ถ้าสินค้าที่ขายช้าไม่มีโปรเลย ลองสร้างโปรของแถมหรือส่วนลดด้วยคู่มือ \"สร้างโปร\"", "If a slow seller has no promo at all, try creating a gift or discount with the \"Create a promo\" guide.", "若滞销商品没有任何促销，可用「新建促销」指南创建赠品或折扣。"],
      },
    ],
  },

  // ───────────── 3) วิเคราะห์การใช้งาน ─────────────
  {
    id: "promo-usage",
    group: "promo",
    title: ["วิเคราะห์การใช้โปร / คูปอง", "Promo / coupon usage analytics", "促销/券使用分析"],
    summary: ["ใช้ไปกี่ครั้ง ส่วนลดรวมเท่าไร ยอดขายที่เกิด แยกตามแคมเปญ สาขา แบรนด์ พนักงาน และดาวน์โหลด Excel", "Uses, total discount and revenue driven — by campaign, branch, brand, staff — with Excel export", "使用次数、折扣总额、带动销售 — 按活动、门店、品牌、员工拆分，可导出 Excel"],
    pages: ["/admin/campaigns", "/admin/coupons"],
    start: "/admin/campaigns",
    minutes: 3,
    perm: "campaign.manage",
    steps: [
      {
        title: ["โปรคุ้มไหม?", "Is the promo worth it?", "促销值得吗？"],
        body: ["แท็บนี้ดึงจากบิลจริง บอกว่าแต่ละโปรถูกใช้กี่ครั้ง ลดไปเท่าไร และสร้างยอดขายเท่าไร ใช้ตัดสินใจว่าจะทำต่อ ปรับ หรือหยุด", "This tab reads real bills: how often each promo was used, how much it gave away and how much revenue it drove — use it to keep, tweak or stop promos.", "此标签基于真实账单：各促销使用次数、让利金额与带动销售，帮助决定继续、调整或停止。"],
      },
      {
        path: "/admin/campaigns",
        target: "promo-tabs",
        action: "click",
        title: ["เปิดแท็บ \"วิเคราะห์การใช้งาน\"", "Open \"Usage analytics\"", "打开「使用分析」"],
        body: ["กดแท็บ \"วิเคราะห์การใช้งาน\" (แท็บ \"จัดการแคมเปญ\" คือรายการโปรทั้งหมด)", "Click the \"Usage analytics\" tab (\"Manage\" is the list of all promos).", "点「使用分析」标签（「管理」为全部促销列表）。"],
      },
      {
        target: "promo-usage-filter",
        title: ["ตั้งตัวกรอง", "Set filters", "设置筛选"],
        body: ["เลือกช่วงวันที่ แคมเปญ สาขา แบรนด์ หรือพนักงาน ตัวเลขทั้งหน้าจะเปลี่ยนตาม", "Choose dates, campaign, branch, brand or staff — every number on the page follows.", "选择日期、活动、门店、品牌或员工，页面所有数字随之变化。"],
      },
      {
        target: "promo-usage-kpi",
        title: ["ตัวเลขหลัก", "Key numbers", "关键指标"],
        body: ["จำนวนการใช้ · ส่วนลดรวม · ยอดขายที่เกิด · เฉลี่ยส่วนลดต่อบิล\nถ้าส่วนลดรวมสูงแต่ยอดขายที่เกิดน้อย อาจต้องทบทวนโปร", "Total uses · total discount · revenue driven · average discount per bill.\nHigh discount but little revenue? Time to rethink the promo.", "使用次数 · 折扣总额 · 带动销售 · 每单平均折扣。\n若折扣高但销售少，可能需要调整促销。"],
      },
      {
        target: "promo-usage-breakdown",
        title: ["แยกตามมิติ", "Break it down", "按维度拆分"],
        body: ["เลือกแยกตาม แคมเปญ / สาขา / แบรนด์ / พนักงาน / ช่วงเวลา เพื่อดูว่าที่ไหนใช้มาก ใครใช้บ่อย", "Break down by campaign / branch / brand / staff / time to see where and by whom it's used most.", "按活动/门店/品牌/员工/时间拆分，看哪里用得多、谁用得多。"],
      },
      {
        target: "promo-usage-export",
        title: ["ดาวน์โหลด Excel", "Export to Excel", "导出 Excel"],
        body: ["ได้รายการใช้ทุกบิลตามตัวกรอง: วันที่ เลขบิล แคมเปญ โค้ด สินค้า สาขา พนักงาน ลูกค้า ส่วนลด ยอดสุทธิ\nด้านล่างสลับดู \"รายการใช้\" หรือ \"ตามสินค้า\" ได้", "Get every use per bill for the current filter: date, bill no., campaign, code, product, branch, staff, customer, discount, net.\nBelow, switch between \"Usage log\" and \"By product\".", "导出当前筛选下每张账单的使用记录：日期、单号、活动、券码、商品、门店、员工、客户、折扣、净额。\n下方可切换「明细」或「按商品」。"],
      },
      {
        title: ["ใช้ข้อมูลตัดสินใจ", "Act on it", "据此决策"],
        body: ["อยากดูสรุปเร็วรายแคมเปญ กดไอคอนกราฟที่การ์ด/แถวของแคมเปญนั้นในแท็บ \"จัดการแคมเปญ\" ได้เลย", "For a quick per-campaign summary, click the chart icon on that campaign's card/row in the \"Manage\" tab.", "如需单个活动快报，在「管理」标签中点该活动卡片/行上的图表图标。"],
      },
    ],
  },
];
