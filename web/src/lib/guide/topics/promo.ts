import type { GuideTopic } from "../types";

// โปรโมชั่น & ของแถม — หน้า /admin/campaigns (หน้า /admin/coupons ถูกรวมเข้าที่นี่แล้ว)
//   สร้างโปร 3 แบบ (ของแถม / ลดราคาสินค้า / คูปองท้ายบิล) · มุมมองตามสินค้า · วิเคราะห์การใช้งาน
export const PROMO: GuideTopic[] = [
  // ───────────── 1) สร้างโปรด้วยปุ่ม "สร้างโปร" (ครบ 3 แบบ) ─────────────
  {
    id: "promo-create",
    group: "promo",
    title: ["สร้างโปร: ของแถม / ลดราคาสินค้า / คูปอง", "Create a promo: gift / product discount / coupon", "新建促销：赠品 / 商品折扣 / 优惠券"],
    summary: ["รู้ว่าควรใช้โปรแบบไหน ตั้งค่าแต่ละแบบครบทุกช่อง และหน้าร้านใช้ยังไง — พร้อมประโยคสรุปก่อนบันทึก", "Know which promo type to use, every field of each type and how the till uses it — with a live summary before saving", "了解该用哪种促销、每种的所有字段及门店用法 — 保存前有实时摘要"],
    pages: ["/admin/campaigns", "/admin/coupons"],
    start: "/admin/campaigns",
    minutes: 8,
    perm: "campaign.manage",
    steps: [
      {
        title: ["โปร 3 แบบ ใช้ต่างกัน", "Three promo types", "三种促销"],
        body: ["🎁 ซื้อแล้วแถมสินค้า — ครบเงื่อนไข หน้าร้านใส่ของแถมราคา 0 ให้อัตโนมัติ (ตัดสต๊อกของแถม)\n🏷️ ลดราคาสินค้าที่เลือก — สินค้าที่ร่วมโปรมีจุดสีฟ้าในตะกร้า พนักงานกดปุ่ม % ที่สินค้าแล้วเลือกโปร\n🎟️ ลดท้ายบิล / คูปอง — ยอดถึงแล้วหน้าร้านเห็นการ์ด \"แนะนำ\" กดใช้ได้ หรือพิมพ์รหัสคูปองที่ลูกค้าแจ้ง", "🎁 Buy & get a free item — when the condition is met the till adds the gift at 0 automatically (gift stock is deducted).\n🏷️ Discount selected products — eligible items show a blue dot in the cart; staff tap % on the item and pick the promo.\n🎟️ Bill discount / coupon — once the bill qualifies the till shows a \"Suggested\" card, or staff type the customer's code.", "🎁 买赠 — 满足条件时收银自动加入 0 元赠品（扣赠品库存）。\n🏷️ 指定商品减价 — 参与商品在购物车有蓝点，店员点商品上的 % 选择促销。\n🎟️ 整单折扣/优惠券 — 满额时收银显示「推荐」卡片，或输入顾客提供的券码。"],
        tip: ["อยากให้ \"ราคา\" ลดเองโดยไม่ต้องกดอะไร (เช่น ราคาโปรทั้งเดือน) ใช้ สินค้าและราคา › ตั้งราคา › ราคาช่วงเวลา / โปร แทน", "Want the price itself to drop with no tapping (e.g. a month-long promo price)? Use Products & prices › Pricing › Period prices instead.", "若想无需操作自动降价（如整月促销价），请改用 商品与价格 › 定价 › 时段价/促销。"],
      },
      {
        path: "/admin/campaigns",
        target: "promo-create-btn",
        action: "click",
        title: ["กด \"สร้างโปร\"", "Click \"New promotion\"", "点击「新建促销」"],
        body: ["แผงสร้างโปรจะเปิดด้านขวา (ลากขอบขยายได้)", "The promotion panel opens on the right (drag its edge to widen).", "右侧打开新建促销面板（可拖动边缘加宽）。"],
      },
      {
        target: "promo-type-list",
        action: "click",
        title: ["เลือกแบบโปร", "Pick the type", "选择类型"],
        body: ["กดเลือก 1 แบบ แต่ละการ์ดมีตัวอย่างและบอกว่าหน้าร้านใช้ยังไง เลือกผิดกด \"เปลี่ยนแบบ\" ที่หัวแผงได้ (เฉพาะโปรใหม่)", "Click one — each card shows an example and how the till uses it. Wrong choice? \"Change type\" in the header (new promos only).", "点选一种 — 每张卡片有示例和门店用法。选错可点标题栏「更改类型」（仅限新建）。"],
        tip: ["ต้องการรูปปก กลุ่มแบรนด์ ช่องทาง หรือผสมของแถมแน่นอน+แบบเลือก → \"เปิดฟอร์มเต็ม\" ใต้รายการ", "Need a cover image, brand scope, channels or a mix of fixed + pick-one gifts? Use \"Open the full form\" below the list.", "需要封面、品牌范围、渠道或混合固定+可选赠品 → 点列表下方「打开完整表单」。"],
      },
      {
        title: ["🎁 ของแถม: ตั้งอะไรบ้าง", "🎁 Gift: what to set", "🎁 赠品：需设置什么"],
        body: ["① ลูกค้าซื้ออะไร: \"เฉพาะสินค้าที่เลือก\" (ซื้อตัวใดตัวหนึ่งในรายการ) หรือ \"สินค้าใดก็ได้\" + ซื้อขั้นต่ำกี่ชิ้น\n② แถมอะไร: ค้นของแถม (ข้ามแบรนด์ได้) จำนวนต่อชิ้น · \"ได้ทุกชิ้น\" หรือ \"ได้ 1 ชิ้น\" (มีลำดับสำรอง) · \"แถม 1 ชุดต่อบิล\" หรือ \"แถมทุกชิ้นที่ซื้อ\"\n③ ติ๊ก \"ถ้าของแถมหมด ยังขายสินค้าหลักได้\"", "① What's bought: \"Selected products\" (any one of the list) or \"Any product\" + minimum quantity.\n② The gift: search it (any brand), qty each · \"Gets all of them\" or \"Gets one\" (with backups) · \"1 set per bill\" or \"One set per item\".\n③ Tick \"If gifts run out, still allow the sale\".", "① 购买什么：「指定商品」（列表任一）或「任意商品」+ 最少件数。\n② 赠品：搜索（可跨品牌）、每件数量 ·「全部赠送」或「赠送一件」（有备选）·「每单一套」或「每件一套」。\n③ 勾选「赠品缺货仍可销售」。"],
        tip: ["ไม่ติ๊กข้อ ③ = ของแถมหมดเมื่อไร หน้าร้านชำระเงินไม่ได้จนกว่าจะเติมของ", "Without ③, the till can't check out once gifts run out until restocked.", "不勾选 ③ = 赠品缺货时门店无法结账，直到补货。"],
      },
      {
        title: ["🏷️ ลดราคาสินค้า: ตั้งอะไรบ้าง", "🏷️ Product discount: what to set", "🏷️ 商品折扣：需设置什么"],
        body: ["① ลดสินค้าอะไร: ค้นแล้วเพิ่มสินค้า + ซื้อขั้นต่ำ (ชิ้นต่อบรรทัด)\n② ลดเท่าไร: % (ใส่ \"ลดสูงสุด\" กันลดเกินได้) หรือบาท · ระบบแสดงตัวอย่าง \"ยอด 1,000 → ลด … เหลือ …\"\n③ รหัสโปร (ใช้ภายใน พนักงานไม่ต้องพิมพ์) · ใครใช้ได้ · ใช้ได้รวมกี่ครั้ง · ต่อลูกค้า 1 คน", "① Which products: search and add + minimum qty (per line).\n② How much: % (with an optional \"Max off\" cap) or baht · an example \"1,000 → … off = …\" is shown.\n③ Promo code (internal, staff don't type it) · who can use it · total uses · per customer.", "① 哪些商品：搜索添加 + 最少件数（每行）。\n② 优惠多少：%（可设「最高优惠」）或金额 · 显示示例「1,000 → 减 … 剩 …」。\n③ 内部代码（店员无需输入）· 适用对象 · 总次数 · 每人次数。"],
      },
      {
        title: ["🎟️ ลดท้ายบิล / คูปอง: ตั้งอะไรบ้าง", "🎟️ Bill discount / coupon: what to set", "🎟️ 整单折扣/优惠券：需设置什么"],
        body: ["① ลดเท่าไร: % (+ลดสูงสุด) หรือบาท · ซื้อครบขั้นต่ำ (ว่าง = ไม่มีขั้นต่ำ)\n② รหัสคูปอง: ตัวอักษร A–Z ตัวเลข และ - ยาว 3–30 ตัว (กด \"สุ่มใหม่\" ได้) — ลูกค้าแจ้ง พนักงานพิมพ์\n③ ใครใช้ได้ (ทุกคน · ลูกค้าใหม่ · ซื้อซ้ำ · VIP · ที่หายไป) · จำนวนครั้งรวม · ต่อคน", "① How much: % (+max cap) or baht · minimum spend (empty = none).\n② Coupon code: A–Z, digits and - , 3–30 characters (\"Random\" generates one) — the customer gives it, staff type it.\n③ Who (everyone · new · returning · VIP · lapsed) · total uses · per customer.", "① 优惠多少：%（+上限）或金额 · 最低消费（留空=无门槛）。\n② 券码：A–Z、数字和 -，3–30 位（可点「随机」）— 顾客提供，店员输入。\n③ 适用对象（所有人·新客·复购·VIP·流失）· 总次数 · 每人次数。"],
        tip: ["จำกัดกลุ่มลูกค้าหรือจำนวนต่อคน = หน้าร้านต้องเลือกลูกค้าในบิลก่อนใช้", "Segment or per-customer limits = the till must attach a customer to the bill first.", "限制客户群或每人次数 = 门店须先在账单中选择顾客。"],
      },
      {
        target: "promo-when",
        title: ["เมื่อไร / ที่ไหน (ทุกแบบ)", "When / where (all types)", "时间/门店（所有类型）"],
        body: ["ปุ่มลัด: ถึงสิ้นเดือน · 7 วัน · 30 วัน · ไม่กำหนดวันจบ หรือเลือกวันเริ่ม/สิ้นสุดเอง (สิ้นสุดว่าง = ไม่กำหนด)\n\"+ เฉพาะบางวัน / ช่วงเวลา\" เช่น เสาร์–อาทิตย์ หรือ 17:00–20:00 · สาขา: ว่าง = ทุกสาขา", "Shortcuts: Until month end · 7 days · 30 days · No end date, or pick start/end (empty end = none).\n\"+ Only certain days / hours\", e.g. weekends or 17:00–20:00 · Branches: empty = all.", "快捷：至月底 · 7 天 · 30 天 · 不设结束，或自选起止（结束留空=不设）。\n「+ 仅特定日期/时段」如周末或 17:00–20:00 · 门店：留空=全部。"],
      },
      {
        target: "promo-name-active",
        title: ["ชื่อแคมเปญและเปิดใช้", "Name and switch on", "名称与启用"],
        body: ["ชื่อตั้งให้อัตโนมัติจากเงื่อนไข (แก้ได้ อย่างน้อย 2 ตัวอักษร) · ติ๊ก \"เปิดใช้งานทันที\" ถ้าต้องการให้หน้าร้านใช้ได้ตามช่วงเวลาเลย", "The name is generated from the conditions (editable, 2+ characters) · tick \"Turn on now\" so stores can use it in its window.", "名称根据条件自动生成（可改，至少 2 字）· 勾选「立即启用」以便门店在时段内使用。"],
        tip: ["ถ้ามีสินค้ายังไม่เปิดขาย จะขึ้นเตือนสีส้มและโปรถูกบันทึกแบบร่าง (ปิดอยู่) — เปิดขายสินค้าก่อน แล้วค่อยเปิดโปร", "If any item isn't on sale you'll see an amber warning and the promo saves as a draft (off) — enable the product first, then switch the promo on.", "若有未上架商品会出现橙色警告，促销存为草稿（停用）— 先上架商品再启用促销。"],
      },
      {
        target: "promo-summary",
        title: ["อ่านประโยคสรุป", "Read the summary", "阅读摘要"],
        body: ["3 บรรทัดนี้อัปเดตทันที: ซื้ออะไร/คูปองอะไร · ได้อะไร/ลดเท่าไร · เมื่อไร ที่ไหน เงื่อนไขเพิ่ม — อ่านแล้วตรงใจค่อยบันทึก", "These 3 lines update live: what's bought / which coupon · what's given / how much off · when, where and extra conditions — save only when it reads right.", "这 3 行实时更新：买什么/哪张券 · 得到什么/减多少 · 时间、门店及附加条件 — 确认无误再保存。"],
      },
      {
        target: "promo-save",
        title: ["บันทึก (ปุ่มที่บันทึกจริง)", "Save (the real save)", "保存（真正保存）"],
        body: ["ปุ่ม \"บันทึกของแถม / บันทึกส่วนลดสินค้า / บันทึกคูปอง\" กดได้เมื่อข้อมูลครบ กดแล้วโปรขึ้นในรายการแคมเปญทันที", "\"Save gift / Save product discount / Save coupon\" is enabled once everything required is filled; the promo then appears in the campaign list.", "「保存赠品/保存商品折扣/保存优惠券」在必填项齐全后可点，保存后立即出现在活动列表。"],
        tip: ["ปุ่มเทา? เช็ก: ยังไม่เลือกสินค้า/ของแถม · ค่าลด ≤ 0 หรือ % ≥ 100 · รหัสคูปองผิดรูปแบบ · วันสิ้นสุดก่อนวันเริ่ม · ชื่อสั้นเกิน", "Greyed out? Check: no product/gift chosen · discount ≤ 0 or % ≥ 100 · invalid code · end before start · name too short.", "按钮灰色？检查：未选商品/赠品 · 折扣 ≤ 0 或 % ≥ 100 · 券码格式错误 · 结束早于开始 · 名称过短。"],
      },
      {
        title: ["ตรวจผลก่อนวันจริง", "Verify before the big day", "正式开始前验证"],
        body: ["• สลับมุมมอง \"ตามสินค้า\" ค้นสินค้าดูว่าป้ายโปรขึ้นและสถานะถูก (กำลังใช้ / ตั้งเวลาไว้ / ปิดอยู่)\n• ลองใส่ตะกร้าที่หน้าขาย (ไม่ต้องชำระ) ดูว่าของแถม/จุดสีฟ้า/การ์ดแนะนำขึ้นจริง\n• หลังเริ่มโปร วัดผลที่แท็บ \"วิเคราะห์การใช้งาน\"", "• Switch to \"By product\", search the item and check the promo tag and status (Live / Scheduled / Off).\n• Try a cart at the till (don't pay) to see the gift / blue dot / suggestion card appear.\n• Once live, measure it under \"Usage analytics\".", "• 切换「按商品」，搜索商品检查促销标签与状态（进行中/已排期/停用）。\n• 在收银页试加购物车（不付款），看赠品/蓝点/推荐卡片是否出现。\n• 开始后在「使用分析」衡量效果。"],
      },
    ],
  },

  // ───────────── 1b) ของแถมแบบเลือกได้ / สำรอง (ใหม่) ─────────────
  {
    id: "promo-gift-choice",
    group: "promo",
    title: ["สร้างโปรของแถมแบบเลือกได้ / มีของแถมสำรอง", "Gift promo with a choice / backup gifts", "可选/备选赠品的买赠促销"],
    summary: ["แถม 1 ชิ้นจากหลายตัว เรียงลำดับสำรอง ตัวแรกหมดใช้ตัวถัดไป หน้าร้านเปลี่ยนได้ — และกันกรณีของแถมหมดจนขายไม่ได้", "Give 1 of several gifts in backup order — next one if the first runs out, the till can switch — and avoid sales getting stuck when gifts run out", "从多个赠品中赠 1 件，按备选顺序，首选缺货用下一个，门店可更换 — 并避免赠品缺货导致无法销售"],
    pages: ["/admin/campaigns"],
    start: "/admin/campaigns",
    minutes: 7,
    perm: "campaign.manage",
    steps: [
      {
        title: ["ของแถมแบบ \"ได้ 1 ชิ้น\" ทำงานยังไง", "How \"Gets one\" works", "「赠送一件」如何运作"],
        body: ["ของแถมในกลุ่มเดียวกันเรียงเป็น ตัวหลัก → สำรอง 1 → สำรอง 2 …\nหน้าร้านใส่ \"ตัวแรกที่ขายได้\" ให้อัตโนมัติ (ต้องเปิดขาย ไม่ถูกระงับ และของพอ)\nพนักงานกด \"เปลี่ยนของแถม\" ในตะกร้าเพื่อเลือกตัวอื่นได้ ตัวที่หมด/ระงับจะกดไม่ได้", "Gifts in the group are ordered first → backup 1 → backup 2 …\nThe till adds the first one that can be sold (on sale, not blocked, enough stock).\nStaff can tap \"Change gift\" in the cart to pick another; out-of-stock/blocked ones are disabled.", "同组赠品按 首选 → 备选1 → 备选2 … 排序。\n收银自动加入第一个可售的（已上架、未停售、库存足够）。\n店员可在购物车点「更换赠品」选择其他，缺货/停售的不可选。"],
      },
      {
        path: "/admin/campaigns",
        target: "promo-create-btn",
        action: "click",
        title: ["กด \"สร้างโปร\"", "Click \"New promotion\"", "点击「新建促销」"],
        body: ["แผงสร้างโปรเปิดด้านขวา", "The promotion panel opens on the right.", "右侧打开新建促销面板。"],
      },
      {
        target: "promo-type-list",
        action: "click",
        title: ["เลือก \"ซื้อแล้วแถมสินค้า\"", "Choose \"Buy & get a free item\"", "选择「买赠」"],
        body: ["กดการ์ดแรก 🎁 ซื้อแล้วแถมสินค้า", "Click the first card 🎁 Buy & get a free item.", "点第一张卡片 🎁 买赠。"],
      },
      {
        target: "promo-buy-scope",
        title: ["① ลูกค้าซื้ออะไร", "① What the customer buys", "① 顾客购买什么"],
        body: ["\"เฉพาะสินค้าที่เลือก\" = ซื้อตัวใดตัวหนึ่งในรายการ · \"สินค้าใดก็ได้\" = ทุกสินค้า (ตามแบรนด์/สาขาที่ตั้ง) แล้วกำหนด \"ซื้อขั้นต่ำ\" ด้วยปุ่ม − / +", "\"Selected products\" = any one of the list · \"Any product\" = everything (within the brand/branch scope), then set \"Min. quantity\" with − / +.", "「指定商品」= 列表任一 ·「任意商品」= 范围内全部，再用 − / + 设置「最少」件数。"],
      },
      {
        target: "promo-buy-search",
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["① ฝึกค้นหาสินค้าที่ต้องซื้อ", "① Practice: search the product to buy", "① 练习：搜索购买商品"],
        body: ["พิมพ์ชื่อ/SKU แล้วกดเลือกจากรายการที่ขึ้น (เพิ่มได้หลายตัว) — ตัวที่มีป้าย \"ยังไม่เปิดขาย\" จะทำให้โปรถูกบันทึกเป็นแบบร่าง", "Type a name/SKU and pick from the results (several is fine) — items tagged \"not on sale\" make the promo save as a draft.", "输入名称/SKU 并从结果中选择（可多个）— 标有「未上架」的商品会使促销存为草稿。"],
      },
      {
        target: "promo-gift-search",
        action: "input",
        expect: { minLength: 2, example: "filter" },
        title: ["② ฝึกค้นหาของแถม (ใส่อย่างน้อย 2 ตัว)", "② Practice: search gifts (add at least 2)", "② 练习：搜索赠品（至少加 2 个）"],
        body: ["ค้นแล้วกดเพิ่มของแถมทีละตัว แถมข้ามแบรนด์ได้ — เมื่อมี 2 ตัวขึ้นไป ตัวเลือก \"ได้ทุกชิ้น / ได้ 1 ชิ้น\" จะปรากฏ", "Search and add gifts one by one (any brand). With 2 or more, the \"Gets all / Gets one\" choice appears.", "搜索并逐个添加赠品（可跨品牌）。有 2 个及以上时出现「全部赠送/赠送一件」选项。"],
      },
      {
        target: "promo-gift-mode",
        title: ["② เลือก \"ได้ 1 ชิ้น\"", "② Choose \"Gets one\"", "② 选择「赠送一件」"],
        body: ["\"ได้ทุกชิ้น\" = แถมทุกรายการพร้อมกัน (แต่ละตัวเป็นของแถมแน่นอน)\n\"ได้ 1 ชิ้น\" = เรียงลำดับ ตัวแรกหมดใช้ตัวถัดไป หน้าร้านเปลี่ยนได้", "\"Gets all of them\" = every gift together (each one is fixed).\n\"Gets one\" = ordered; the next is used if the first is out, and the till can switch.", "「全部赠送」= 所有赠品一起（每个都是固定赠品）。\n「赠送一件」= 按顺序，首选缺货用下一个，门店可更换。"],
      },
      {
        target: "promo-gift-list",
        title: ["② จัดลำดับ ตัวหลัก / สำรอง", "② Order first / backups", "② 排列首选/备选"],
        body: ["ป้าย \"ตัวหลัก\" / \"สำรอง 1, 2…\" บอกลำดับ ใช้ลูกศร ▲▼ เลื่อน · ปุ่ม − / + = จำนวนที่แถม\nตัวเลขสีเขียว = ขายได้รวมทุกสาขากี่ชิ้น กี่สาขา · สีแดง \"ไม่มีของ\" = ควรเลื่อนลงหรือเปลี่ยนตัว", "Badges \"first\" / \"backup 1, 2…\" show the order; use ▲▼ to move · − / + = gift quantity.\nGreen numbers = sellable units and branches across the chain · red \"no stock\" = move it down or replace it.", "「首选」/「备选1、2…」标示顺序，用 ▲▼ 调整 · − / + = 赠送数量。\n绿色数字 = 全部门店可售件数与门店数 · 红色「无库存」= 应下移或更换。"],
        tip: ["ใส่ตัวที่ของเยอะที่สุดเป็นสำรองตัวสุดท้าย กันของแถมหมดกลางแคมเปญ", "Put the gift with the most stock as the last backup so the campaign never runs dry.", "把库存最多的赠品放在最后备选，避免活动中途断货。"],
      },
      {
        target: "promo-gift-per",
        title: ["② ต่อบิล หรือ ต่อชิ้น", "② Per bill or per item", "② 每单或每件"],
        body: ["\"แถม 1 ชุดต่อบิล\" = ซื้อกี่ชิ้นก็ได้ 1 ชุด · \"แถมทุกชิ้นที่ซื้อ\" = ซื้อ 2 ได้ 2 ชุด", "\"1 set per bill\" = one set however many are bought · \"One set per item\" = buy 2, get 2.", "「每单一套」= 无论买多少送一套 ·「每件一套」= 买 2 送 2。"],
      },
      {
        target: "promo-gift-skip",
        title: ["② ถ้าของแถมหมดทุกตัว", "② If every gift runs out", "② 若赠品全部缺货"],
        body: ["ติ๊ก = ขายสินค้าหลักต่อได้โดยไม่มีของแถม (หน้าร้านเห็นคำเตือน เซิร์ฟเวอร์ตรวจซ้ำ)\nไม่ติ๊ก = ระบบใส่ตัวแรกไว้ แต่ชำระเงินไม่ผ่าน ต้องให้ผู้ดูแลเพิ่มของแถมสำรองหรือเติมของ", "Ticked = the main item can still be sold without a gift (the till shows a warning; the server re-checks).\nUnticked = the first gift stays in the cart but payment fails until an admin adds a backup or restocks.", "勾选 = 无赠品也可继续销售主商品（门店有提示，服务器复核）。\n不勾选 = 购物车保留首选赠品但无法付款，需管理员添加备选或补货。"],
      },
      {
        target: "promo-when",
        title: ["③ เมื่อไร / ที่ไหน", "③ When / where", "③ 时间/门店"],
        body: ["เลือกช่วงวัน (ปุ่มลัดได้) · เฉพาะบางวัน/เวลา · สาขา (ว่าง = ทุกสาขา)", "Pick dates (shortcuts available) · optional days/hours · branches (empty = all).", "选择日期（可用快捷）· 可选星期/时段 · 门店（留空=全部）。"],
      },
      {
        target: "promo-summary",
        title: ["อ่านสรุป", "Read the summary", "阅读摘要"],
        body: ["บรรทัดที่ 2 ต้องอ่านว่า \"แถม ลูกค้าได้ 1 ชิ้น: A×1 → B×1 (ตัวแรกหมดใช้ตัวถัดไป)\" ลำดับลูกศรคือลำดับสำรอง", "Line 2 should read \"Get 1 of: A×1 → B×1\" — the arrows show the backup order.", "第 2 行应为「赠 1件：A×1 → B×1（首选缺货则用下一个）」— 箭头即备选顺序。"],
      },
      {
        target: "promo-save",
        title: ["\"บันทึกของแถม\"", "\"Save gift\"", "「保存赠品」"],
        body: ["กดเพื่อบันทึกจริง โปรขึ้นในรายการแคมเปญ", "Press to really save; the promo appears in the campaign list.", "点击真正保存，促销出现在活动列表。"],
        tip: ["แคมเปญที่ผสมของแถมแน่นอน + แบบเลือก 1 ต้องแก้ใน \"ฟอร์มเต็ม\" — แผงนี้บันทึกแบบเดียวทั้งหมด", "Campaigns mixing fixed and pick-one gifts must be edited in the full form — this panel saves one mode for all.", "混合固定与可选赠品的活动需在完整表单编辑 — 此面板只保存一种模式。"],
      },
      {
        title: ["ที่หน้าร้าน", "At the till", "在收银台"],
        body: ["ของแถมขึ้นในตะกร้าพร้อมป้าย \"ของแถมแคมเปญ\" ราคา 0\nมีเมนู \"เปลี่ยนของแถม\" บอกคงเหลือแต่ละตัว ตัวที่หมด/ระงับขายเลือกไม่ได้\nถ้าตัวที่เลือกไว้หมดระหว่างทาง ระบบเปลี่ยนเป็นตัวถัดไปให้และแจ้งเตือน · ถ้าระงับขายของแถมตัวหลัก ระบบใช้ตัวสำรองแทน", "The gift appears in the cart tagged \"Campaign gift\" at 0.\nA \"Change gift\" menu shows each option's stock; out-of-stock/blocked options can't be chosen.\nIf the chosen one runs out it switches to the next with a warning · blocking the first gift makes the backup take over.", "赠品以「活动赠品」标签、0 元出现在购物车。\n「更换赠品」菜单显示各选项库存，缺货/停售的不可选。\n所选赠品缺货时自动换下一个并提示 · 停售首选赠品则由备选接替。"],
      },
    ],
  },

  // ───────────── 1c) คูปองท้ายบิล (ใหม่) ─────────────
  {
    id: "promo-coupon",
    group: "promo",
    title: ["สร้างคูปองลดท้ายบิล (ซื้อครบ … ลด …)", "Create a bill coupon (spend X, get Y off)", "创建整单优惠券（满 X 减 Y）"],
    summary: ["ตั้งส่วนลด % หรือบาท ขั้นต่ำ รหัสคูปอง กลุ่มลูกค้า และโควตา — แล้วดูว่าหน้าร้านแนะนำ/ใช้คูปองยังไง", "Set % or baht off, minimum spend, code, customer group and quotas — and see how the till suggests/applies it", "设置%或金额折扣、最低消费、券码、客户群与配额 — 并了解门店如何推荐/使用"],
    pages: ["/admin/campaigns"],
    start: "/admin/campaigns",
    minutes: 6,
    perm: "campaign.manage",
    steps: [
      {
        title: ["คูปองท้ายบิลคืออะไร", "What a bill coupon is", "什么是整单优惠券"],
        body: ["ลดจากยอดทั้งบิล เช่น \"ซื้อครบ 3,000 ลด 200\" หรือ \"รหัส NEWYEAR ลด 5%\"\nหน้าร้านเห็นการ์ด \"แนะนำ … ใช้เลย\" เมื่อยอดถึง หรือพนักงานพิมพ์รหัสที่ลูกค้าแจ้ง", "A discount on the whole bill, e.g. \"spend 3,000 get 200 off\" or \"code NEWYEAR 5% off\".\nThe till shows a \"Suggested … Apply\" card once the bill qualifies, or staff type the code the customer gives.", "对整单打折，如「满 3,000 减 200」或「券码 NEWYEAR 减 5%」。\n满额时收银显示「推荐 … 使用」卡片，或店员输入顾客提供的券码。"],
      },
      {
        path: "/admin/campaigns",
        target: "promo-create-btn",
        action: "click",
        title: ["กด \"สร้างโปร\"", "Click \"New promotion\"", "点击「新建促销」"],
        body: ["แผงสร้างโปรเปิดด้านขวา", "The promotion panel opens on the right.", "右侧打开新建促销面板。"],
      },
      {
        target: "promo-type-list",
        action: "click",
        title: ["เลือก \"ลดท้ายบิล / คูปอง\"", "Choose \"Bill discount / coupon\"", "选择「整单折扣/优惠券」"],
        body: ["กดการ์ดที่ 3 🎟️", "Click the third card 🎟️.", "点第三张卡片 🎟️。"],
      },
      {
        target: "promo-disc-type",
        title: ["① ลดเป็น % หรือ บาท", "① Percent or baht off", "① 按%或按金额"],
        body: ["\"ลดเป็น %\" เหมาะกับบิลหลายขนาด (ใส่ \"ลดสูงสุด\" กันลดเกินงบ) · \"ลดเป็นบาท\" เหมาะกับ \"ซื้อครบ … ลด …\"", "\"Percent off\" suits any bill size (add \"Max off\" to cap it) · \"Baht off\" suits \"spend X get Y off\".", "「百分比」适合各种金额（可设「最高优惠」封顶）·「金额」适合「满 X 减 Y」。"],
      },
      {
        target: "promo-disc-value",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d+)?$", example: "200" },
        title: ["① ฝึกใส่ค่าลด", "① Practice: the discount value", "① 练习：折扣数值"],
        body: ["พิมพ์ตัวเลขอย่างเดียว เช่น 200 (บาท) หรือ 10 (%) — % ต้องไม่เกิน 99\nใต้ช่องจะแสดงตัวอย่าง \"ยอด … → ลด … เหลือ …\"", "Digits only, e.g. 200 (baht) or 10 (%) — % must be 99 or less.\nAn example \"… → … off = …\" appears below.", "只输入数字，如 200（元）或 10（%）— % 不超过 99。\n下方显示示例「… → 减 … 剩 …」。"],
      },
      {
        target: "promo-min-spend",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d+)?$", example: "3000" },
        title: ["① ฝึกใส่ยอดซื้อขั้นต่ำ", "① Practice: minimum spend", "① 练习：最低消费"],
        body: ["พิมพ์ยอดขั้นต่ำ เช่น 3000 · เว้นว่าง = ไม่มีขั้นต่ำ\nถ้ายอดใกล้ถึง หน้าร้านจะเห็น \"ซื้อเพิ่มอีก … ได้โปร …\" ช่วยชวนลูกค้าซื้อเพิ่ม", "Type the minimum, e.g. 3000 · empty = no minimum.\nWhen a bill is close, the till shows \"Add … more for …\" — a nudge to upsell.", "输入最低消费，如 3000 · 留空=无门槛。\n接近门槛时收银显示「再买 … 可享 …」，便于引导加购。"],
      },
      {
        target: "promo-code",
        action: "input",
        expect: { pattern: "^[A-Z0-9-]{3,30}$", example: "NEWYEAR26" },
        title: ["② ฝึกตั้งรหัสคูปอง", "② Practice: set the coupon code", "② 练习：设置券码"],
        body: ["ใช้ได้เฉพาะ A–Z ตัวเลข และ - ยาว 3–30 ตัว (ระบบแปลงเป็นตัวพิมพ์ใหญ่ให้) หรือกด \"สุ่มใหม่\"\nตั้งให้จำง่ายถ้าจะประกาศให้ลูกค้า เช่น NEWYEAR26", "Only A–Z, digits and -, 3–30 characters (auto-uppercased), or press \"Random\".\nMake it memorable if you'll announce it, e.g. NEWYEAR26.", "仅限 A–Z、数字和 -，3–30 位（自动转大写），或点「随机」。\n若要对外宣传请设好记的码，如 NEWYEAR26。"],
      },
      {
        target: "promo-limits",
        title: ["② ใครใช้ได้ และกี่ครั้ง", "② Who and how many times", "② 适用对象与次数"],
        body: ["ใครใช้ได้: ทุกคน · ลูกค้าใหม่ · ลูกค้าซื้อซ้ำ · VIP · ลูกค้าที่หายไป\nใช้ได้รวม (ครั้ง) · ต่อลูกค้า 1 คน — ว่าง = ไม่จำกัด", "Who: everyone · new · returning · VIP · lapsed.\nTotal uses · per customer — empty = unlimited.", "适用：所有人 · 新客 · 复购 · VIP · 流失客户。\n总次数 · 每人次数 — 留空=不限。"],
        tip: ["เลือกกลุ่มอื่นที่ไม่ใช่ \"ทุกคน\" หรือใส่ \"ต่อลูกค้า\" = หน้าร้านต้องเลือกลูกค้าในบิลก่อนใช้คูปอง", "Any group other than \"Everyone\", or a per-customer limit = the till must attach a customer first.", "选择「所有人」以外的群体或设每人次数 = 门店须先选择顾客。"],
      },
      {
        target: "promo-when",
        title: ["③ เมื่อไร / ที่ไหน", "③ When / where", "③ 时间/门店"],
        body: ["ช่วงวัน · เฉพาะบางวัน/เวลา · สาขา (ว่าง = ทุกสาขา)", "Dates · optional days/hours · branches (empty = all).", "日期 · 可选星期/时段 · 门店（留空=全部）。"],
      },
      {
        target: "promo-name-active",
        title: ["ชื่อและเปิดใช้", "Name and switch on", "名称与启用"],
        body: ["ชื่อตั้งอัตโนมัติ เช่น \"คูปอง NEWYEAR26 ลด 200 เมื่อซื้อครบ 3000\" แก้ได้ · ติ๊ก \"เปิดใช้งานทันที\"", "Auto-named, e.g. \"Coupon NEWYEAR26 200 off over 3000\" (editable) · tick \"Turn on now\".", "自动命名，如「优惠券 NEWYEAR26 满 3000 减 200」（可改）· 勾选「立即启用」。"],
      },
      {
        target: "promo-summary",
        title: ["อ่านสรุป", "Read the summary", "阅读摘要"],
        body: ["ต้องอ่านได้ว่า: คูปอง … · ซื้อครบ … / ลด … ทั้งบิล / วันที่ · สาขา · โควตา", "It should read: Coupon … · spend ≥ … / … off on the bill / dates · branches · quotas.", "应显示：优惠券 … · 满 … / 整单减 … / 日期 · 门店 · 配额。"],
      },
      {
        target: "promo-save",
        title: ["\"บันทึกคูปอง\"", "\"Save coupon\"", "「保存优惠券」"],
        body: ["กดเพื่อบันทึกจริง — ถ้ายังเทา ตรวจค่าลด > 0, % < 100, รหัส 3–30 ตัว และวันที่", "Press to really save — if greyed out, check value > 0, % < 100, a 3–30 character code and the dates.", "点击真正保存 — 若为灰色，检查折扣 > 0、% < 100、券码 3–30 位及日期。"],
      },
      {
        title: ["หน้าร้านใช้คูปองยังไง", "How the till applies it", "门店如何使用"],
        body: ["• ยอดถึง: การ์ดเขียว \"แนะนำ: … · ลด …\" กด \"ใช้เลย\"\n• ยอดใกล้ถึง: แถบส้ม \"ซื้อเพิ่มอีก … ได้โปร …\"\n• ลูกค้ามีรหัส: พิมพ์ในช่อง \"หรือพิมพ์รหัสคูปอง\" แล้วกด Enter · หรือกด \"เลือกแคมเปญส่วนลด\" เพื่อเลือกจากการ์ด\nใช้แล้วแสดงแถบดำพร้อมรหัสและยอดลด กด ✕ เพื่อเอาออก · ดูยอดใช้ที่แท็บ \"วิเคราะห์การใช้งาน\"", "• Bill qualifies: a green \"Suggested: … · … off\" card — press \"Apply\".\n• Close to it: an amber \"Add … more for …\" bar.\n• Customer has a code: type it in \"Or type coupon code\" and press Enter · or use \"Choose promotion\" to pick from cards.\nOnce applied a dark bar shows the code and discount; ✕ removes it · track uses under \"Usage analytics\".", "• 满额：绿色「推荐：… · 减 …」卡片，点「使用」。\n• 接近门槛：橙色「再买 … 可享 …」。\n• 顾客有券码：在「或输入优惠券码」输入后按 Enter · 或点「选择优惠」从卡片选择。\n使用后显示黑色条（券码与金额），点 ✕ 移除 · 在「使用分析」查看使用情况。"],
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
        action: "input",
        expect: { minLength: 2, example: "70mai" },
        title: ["ฝึกพิมพ์ชื่อสินค้าหรือ SKU", "Practice: type a product or SKU", "练习：输入商品或 SKU"],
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
