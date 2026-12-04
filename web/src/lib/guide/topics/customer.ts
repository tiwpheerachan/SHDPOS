import type { GuideTopic } from "../types";

// ลูกค้า & แต้ม — หลังบ้าน /admin/customers และ /admin/loyalty
export const CUSTOMER: GuideTopic[] = [
  // ------------------------------------------------------------------
  // 1) ดูลูกค้าและประวัติซื้อ
  // ------------------------------------------------------------------
  {
    id: "cust-history",
    group: "customer",
    title: ["ดูลูกค้าและประวัติซื้อ", "Customer list & purchase history", "客户与购买记录"],
    summary: ["ค้นหาลูกค้า กรองกลุ่ม เปิดโปรไฟล์ดูยอดซื้อ แต้ม และบิลย้อนหลังทุกสาขา", "Search, filter by segment, open a profile with spend, points and bills across branches", "搜索客户、按分组筛选、查看跨门店消费、积分和单据"],
    pages: ["/admin/customers"],
    start: "/admin/customers?tab=list",
    minutes: 3,
    perm: "customer.view",
    steps: [
      {
        title: ["รู้จักลูกค้าของเรา", "Know your customers", "了解你的客户"],
        body: ["หน้านี้รวมลูกค้าจากทุกสาขาและทุกแบรนด์ไว้ที่เดียว เห็นว่าใครซื้อบ่อย ใครหายไป และเคยซื้ออะไร\nใช้วางแผนติดตามลูกค้า ให้บริการหลังการขาย และทำโปรให้ตรงกลุ่ม", "All customers from every branch and brand in one place — who buys often, who's gone quiet, and what they bought.\nUse it for follow-ups, after-sales and targeted promotions.", "汇总所有门店与品牌的客户 — 谁常买、谁流失、买过什么。\n用于客户跟进、售后服务和精准促销。"],
      },
      {
        target: "cust-tabs",
        title: ["4 มุมมอง", "Four views", "四个视图"],
        body: ["ภาพรวม = ตัวเลขสำคัญและกราฟ · วิเคราะห์ CRM = RFM กลุ่มเก่า-ใหม่ ข้ามแบรนด์ · รายชื่อลูกค้า = ตารางค้นหา · ติดตามลูกค้า = งานโทร/นัดหมายที่ต้องทำ", "Overview = key numbers and charts · CRM insights = RFM, cohorts, cross-brand · Customers = searchable list · Follow-ups = calls/appointments to do.", "概览=关键数字与图表 · CRM 分析=RFM、同期群、跨品牌 · 客户列表=可搜索表格 · 客户跟进=待办电话/预约。"],
      },
      {
        target: "cust-search",
        title: ["ค้นหาลูกค้า", "Search customers", "搜索客户"],
        body: ["พิมพ์ชื่อ เบอร์โทร อีเมล หรือรหัสสมาชิก ข้างๆ มีตัวเรียง (ยอดซื้อ ซื้อล่าสุด จำนวนบิล แต้ม ชื่อ) และตัวกรองช่วงซื้อล่าสุด", "Type a name, phone, email or member code. Next to it: sort (spend, recent, bills, points, name) and a recency filter.", "输入姓名、电话、邮箱或会员码。旁边可排序（消费、最近、单数、积分、姓名）并按最近购买筛选。"],
      },
      {
        target: "cust-segments",
        title: ["กลุ่มลูกค้า", "Segments", "客户分组"],
        body: ["กดเพื่อดูเฉพาะ ลูกค้าใหม่ / ซื้อซ้ำ / VIP / หายไป ตัวเลขข้างชื่อคือจำนวนคนในกลุ่ม\nกลุ่ม \"หายไป\" เหมาะกับการโทรชวนกลับมาซื้อ", "Tap to show New / Returning / VIP / Lost only; the number is the group size.\n\"Lost\" is ideal for win-back calls.", "点击仅显示 新客户/回头客/VIP/流失，数字为人数。\n「流失」适合电话召回。"],
      },
      {
        target: "cust-row",
        action: "click",
        title: ["เปิดโปรไฟล์ลูกค้า", "Open a profile", "打开客户档案"],
        body: ["กดแถวลูกค้าเพื่อเปิดรายละเอียดด้านขวา", "Tap a customer row to open the profile panel.", "点击客户行打开右侧详情。"],
      },
      {
        target: "cust-rfm",
        title: ["ซื้อล่าสุด · ความถี่ · ยอดซื้อ", "Recency · frequency · spend", "最近 · 频次 · 消费"],
        body: ["4 ช่องนี้สรุปพฤติกรรมลูกค้า: ซื้อล่าสุดเมื่อไหร่ ซื้อกี่บิล ยอดรวม และเฉลี่ยต่อบิล\nด้านล่างมียอดแยกแบรนด์/สาขา และสาขาที่ลงทะเบียนครั้งแรก", "These four tiles summarise behaviour: last purchase, number of bills, total spend and average per bill.\nBelow: spend by brand/branch and where they first registered.", "四个格汇总客户行为：最近购买、单数、总消费、单均。\n下方有按品牌/门店的消费及首次注册门店。"],
      },
      {
        target: "cust-wallet",
        title: ["กระเป๋าสิทธิ์แยกแบรนด์", "Wallets by brand", "按品牌的权益钱包"],
        body: ["แต้มและเครดิตแยกตามแบรนด์ ลูกค้าใช้แต้มแบรนด์ไหนได้เฉพาะกับแบรนด์นั้น", "Points and credit are kept per brand — a brand's points can only be used with that brand.", "积分和储值按品牌分开，只能在对应品牌使用。"],
      },
      {
        target: "cust-history",
        title: ["ประวัติการซื้อ", "Purchase history", "购买记录"],
        body: ["ทุกบิลของลูกค้าจากทุกสาขา พร้อมรายการสินค้า ยอด และสถานะ (บิลที่ยกเลิกมีป้ายบอก) — ใช้ตอนลูกค้ามาเคลมหรือถามประกัน", "Every bill from every branch with items, totals and status (voided bills are marked) — handy for claims and warranty questions.", "所有门店的全部单据，含商品、金额和状态（作废单有标记）— 用于保修与售后查询。"],
      },
      {
        target: "cust-ledger",
        title: ["ประวัติแต้ม & เครดิต", "Points & credit history", "积分与储值记录"],
        body: ["ทุกการได้แต้ม ใช้แต้ม หมดอายุ และปรับมือ ตรวจย้อนได้ว่ามาจากบิลไหน — ตอบลูกค้าได้ทันทีเมื่อถามว่าแต้มหายไปไหน", "Every earn, redeem, expiry and manual adjustment, traceable to its bill — answer \"where did my points go?\" instantly.", "每次获得、使用、过期和手动调整积分，可追溯到单据 — 即时回答「积分去哪了」。"],
      },
      {
        target: "cust-followup",
        title: ["งานติดตาม", "Follow-up tasks", "跟进任务"],
        body: ["เพิ่มงาน เช่น \"โทรเช็คความพอใจ\" พร้อมวันนัด งานจะไปรวมที่แท็บ \"ติดตามลูกค้า\" กดเครื่องหมายถูกเมื่อทำเสร็จ งานเลยกำหนดขึ้นสีแดง", "Add a task like \"call to check satisfaction\" with a due date. It shows in the Follow-ups tab; tick it when done. Overdue tasks turn red.", "添加任务如「致电回访」并设日期，任务汇总到「客户跟进」标签；完成后打勾，逾期显示红色。"],
      },
      {
        title: ["ใช้ข้อมูลให้เกิดยอดขาย", "Turn data into sales", "让数据带来销售"],
        body: ["ลองดูแท็บ \"วิเคราะห์ CRM\" เพื่อหากลุ่มลูกค้าที่ควรติดตาม และปุ่มมุมมอง/แชร์ด้านบนเพื่อบันทึกหรือส่งต่อหน้านี้", "Try the \"CRM insights\" tab to find groups worth following up, and the views/share buttons at the top to save or share this page.", "可查看「CRM 分析」找出值得跟进的客户群，并用上方视图/分享按钮保存或分享本页。"],
        tip: ["ข้อมูลลูกค้าเป็นข้อมูลส่วนบุคคล (PDPA) — ติดต่อเฉพาะลูกค้าที่ยินยอมรับข่าวสาร และห้ามส่งรายชื่อออกนอกบริษัท", "Customer data is personal data (PDPA) — only contact customers who consented, and never share lists outside the company.", "客户资料属个人信息（PDPA）— 仅联系已同意的客户，不得外传名单。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 2) จัดการข้อมูลลูกค้า
  // ------------------------------------------------------------------
  {
    id: "cust-manage",
    group: "customer",
    title: ["เพิ่มลูกค้า ปรับแต้ม และรวมรายชื่อซ้ำ", "Add customers, adjust points, merge duplicates", "新建客户、调整积分、合并重复"],
    summary: ["สร้างลูกค้าจากหลังบ้าน เติม/ปรับแต้มรายแบรนด์ ตรวจลูกค้าซ้ำ ตัดแต้มหมดอายุ", "Create customers, top up/adjust brand points, find duplicates, expire points", "后台新建客户、按品牌调整积分、检查重复、清理过期积分"],
    pages: ["/admin/customers"],
    start: "/admin/customers?tab=list",
    minutes: 3,
    perm: "customer.manage",
    steps: [
      {
        title: ["ดูแลฐานลูกค้าให้สะอาด", "Keep the customer base clean", "保持客户数据整洁"],
        body: ["ข้อมูลลูกค้าที่ถูกต้อง = แต้มถูกคน ยอดซื้อไม่กระจัดกระจาย และวิเคราะห์ได้แม่น\nคู่มือนี้สำหรับผู้ดูแลลูกค้า: เพิ่มลูกค้า ปรับแต้ม รวมรายชื่อซ้ำ", "Accurate customer data = points go to the right person, spend isn't scattered, and analysis is reliable.\nThis guide is for customer admins: add, adjust points, merge duplicates.", "准确的客户资料 = 积分归属正确、消费不分散、分析可靠。\n本指南面向客户管理员：新建、调整积分、合并重复。"],
      },
      {
        target: "cust-new",
        title: ["ลูกค้าใหม่", "New customer", "新客户"],
        body: ["สร้างลูกค้าจากหลังบ้านได้ เช่น ลูกค้าที่ติดต่อทางโทรศัพท์ (ปกติพนักงานสร้างจากหน้าขายตอนเปิดบิล)", "Create customers from back office, e.g. phone enquiries (staff usually create them at the till).", "可在后台新建客户，如电话咨询客户（通常店员在收银时创建）。"],
      },
      {
        target: "cust-dupes",
        title: ["ตรวจลูกค้าซ้ำ", "Check duplicates", "检查重复"],
        body: ["ระบบหาลูกค้าที่น่าจะเป็นคนเดียวกัน (เช่น เบอร์โทรซ้ำ) ให้ตรวจแล้วรวมเป็นรายเดียว ประวัติซื้อและแต้มจะรวมกัน", "Finds likely duplicates (e.g. same phone) so you can review and merge them; history and points combine.", "系统找出可能重复的客户（如电话相同），核对后合并，购买记录与积分一并合并。"],
      },
      {
        target: "cust-expire",
        title: ["ตัดแต้มหมดอายุ", "Expire points", "清理过期积分"],
        body: ["หักแต้มที่เลยอายุออกจากลูกค้าทุกคนในครั้งเดียว ระบบจะถามยืนยันก่อนทำ", "Deducts expired points from every customer in one go; you'll be asked to confirm.", "一次性扣除所有客户的过期积分，执行前会确认。"],
        tip: ["ทำแล้วย้อนกลับไม่ได้ — ตรวจกฎอายุแต้มที่หน้า \"แต้มสะสม\" ก่อน", "This can't be undone — check the points validity rule on the Loyalty page first.", "无法撤销 — 请先在「积分」页确认积分有效期规则。"],
      },
      {
        target: "cust-row",
        action: "click",
        title: ["เปิดลูกค้าที่ต้องการ", "Open the customer", "打开客户"],
        body: ["กดแถวลูกค้าเพื่อเปิดโปรไฟล์", "Tap the customer row to open the profile.", "点击客户行打开档案。"],
      },
      {
        target: "cust-wallet",
        title: ["เติม / ปรับแต้มหรือเครดิต", "Top up / adjust points or credit", "充值/调整积分或储值"],
        body: ["กด \"+ เติม/ปรับ\" (หรือ \"ปรับ\" ที่แบรนด์) เลือก แต้ม หรือ เครดิต เลือกแบรนด์ ใส่จำนวน (ใส่ลบเพื่อหักได้ เช่น -10) และหมายเหตุ แล้วบันทึก", "Tap \"+ Top up / adjust\" (or \"Adjust\" on a brand), choose points or credit, the brand, the amount (negative to deduct, e.g. -10) and a note, then save.", "点「+ 充值/调整」（或品牌旁「调整」），选积分或储值、品牌、数量（负数为扣减，如 -10）和备注后保存。"],
        tip: ["ใส่หมายเหตุทุกครั้งว่าทำไมปรับ — รายการนี้ขึ้นในประวัติแต้มและตรวจย้อนได้", "Always note why — it appears in the points history and is audited.", "务必注明原因 — 会出现在积分记录中并可追溯。"],
      },
      {
        target: "cust-birthday",
        title: ["วันเกิด ระดับ และการยินยอม", "Birthday, tier and consent", "生日、等级与同意"],
        body: ["แก้วันเกิดได้ (แต้มวันเกิดเริ่มนับหลัง 30 วัน กันการแก้เพื่อรับแต้ม) ดูระดับสมาชิกปัจจุบัน และด้านล่างบันทึกการยินยอมรับข่าวสาร (PDPA)", "Edit the birthday (birthday points start after 30 days to prevent abuse), see the current tier, and below record marketing consent (PDPA).", "可修改生日（生日积分 30 天后生效，防止滥用），查看当前等级，下方记录营销同意（PDPA）。"],
      },
      {
        title: ["เสร็จแล้ว", "Done", "完成"],
        body: ["ทุกการแก้ไขถูกบันทึกไว้ในประวัติ ต่อไปลองตั้งกฎแต้มสะสมในคู่มือ \"ตั้งกฎแต้มสะสม\"", "Every change is logged. Next, set up earning rules in the \"Loyalty rules\" guide.", "所有修改均有记录。下一步可看「积分规则」指南。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 3) ตั้งกฎแต้มสะสม
  // ------------------------------------------------------------------
  {
    id: "cust-loyalty-rules",
    group: "customer",
    title: ["ตั้งกฎแต้มสะสม", "Loyalty rules", "积分规则"],
    summary: ["อัตราได้แต้ม ระดับสมาชิก กฎพิเศษช่วงวันเวลา และลองคำนวณก่อนใช้จริง", "Earning rate, tiers, time-based special rules, and a simulator", "积分比例、会员等级、限时特别规则及试算"],
    pages: ["/admin/loyalty"],
    start: "/admin/loyalty",
    minutes: 4,
    perm: "loyalty.manage",
    steps: [
      {
        title: ["แต้มทำงานอัตโนมัติทุกบิล", "Points apply automatically", "积分自动计算"],
        body: ["ตั้งกฎครั้งเดียว ทุกบิลที่มีลูกค้าจะได้แต้มเอง พนักงานไม่ต้องคิด\nกฎมี 3 ชั้น: อัตราหลัก → ตัวคูณตามระดับสมาชิก → กฎพิเศษ (เช่น วันเกิด สุดสัปดาห์ Happy hour)", "Set rules once and every bill with a customer earns points automatically.\nThree layers: base rate → tier multiplier → special rules (birthday, weekend, happy hour…).", "规则设一次，所有绑定客户的单据自动获得积分。\n三层：基础比例 → 等级倍数 → 特别规则（生日、周末、欢乐时光等）。"],
      },
      {
        target: "cust-loyalty-brand",
        title: ["เลือกแบรนด์", "Pick a brand", "选择品牌"],
        body: ["\"ค่าเริ่มต้น (ทุกแบรนด์)\" ใช้กับทุกแบรนด์ที่ยังไม่ได้ตั้งเอง เลือกแบรนด์เพื่อตั้งค่าเฉพาะแบรนด์นั้น (แบรนด์ที่มี • = ตั้งค่าเองแล้ว)", "\"Default (all brands)\" applies wherever a brand hasn't customised. Pick a brand to override (• = already customised).", "「默认（所有品牌）」适用于未单独设置的品牌。选择品牌可单独设置（带 • 的已自定义）。"],
      },
      {
        target: "cust-loyalty-kpi",
        title: ["ผลของโปรแกรมแต้ม", "Programme results", "积分计划成效"],
        body: ["แต้มที่ให้ ใช้ และหมดอายุใน 30 วัน และแต้มคงค้าง กดการ์ดเพื่อเจาะดูว่ามาจากบิล/ลูกค้าไหน", "Points issued, redeemed and expired in 30 days, plus outstanding. Tap a card to drill into the bills/customers behind it.", "30 天发放、使用、过期积分及未使用积分。点卡片可查看对应单据/客户。"],
      },
      {
        target: "cust-loyalty-program",
        title: ["อัตราได้แต้มหลัก", "Base earning rate", "基础积分比例"],
        body: ["ตั้ง \"ซื้อทุก … บาท ได้ … แต้ม\" (คิดจากยอดสุทธิ ปัดเศษลง) ยอดขั้นต่ำต่อบิล เพดานแต้มต่อบิล อายุแต้ม (เดือน) และเปิด/ปิดการสะสม\nบันทึกแล้วมีผลกับบิลถัดไปทันที", "Set \"every … THB earns … points\" (on net paid, rounded down), minimum spend, max points per bill, validity (months) and on/off.\nSaved changes apply from the next bill.", "设置「每消费…泰铢得…分」（按实付净额向下取整）、每单最低消费、每单上限、有效期（月）及开关。\n保存后下一单即生效。"],
      },
      {
        target: "cust-loyalty-tiers",
        title: ["ระดับสมาชิก", "Membership tiers", "会员等级"],
        body: ["ระดับคิดจากยอดซื้อ 12 เดือนย้อนหลัง ระดับสูงได้ตัวคูณแต้มมากขึ้น ปรับระดับอัตโนมัติทุกครั้งที่ซื้อ\nเริ่มเร็วด้วย \"ใช้ชุดแนะนำ 4 ระดับ\" แล้วแก้ชื่อ ยอด ตัวคูณ สี และสิทธิพิเศษ", "Tiers use 12-month spend; higher tiers get a bigger multiplier and upgrade automatically on each purchase.\nStart with \"Use recommended 4 tiers\", then edit name, threshold, multiplier, colour and perks.", "等级按近 12 个月消费计算，等级越高倍数越大，每次消费自动升级。\n可先用「使用推荐的 4 个等级」，再修改名称、门槛、倍数、颜色和权益。"],
      },
      {
        target: "cust-loyalty-simulator",
        title: ["ลองคำนวณแต้ม", "Points simulator", "积分试算"],
        body: ["ใส่สาขา ยอดสุทธิ ช่องทาง วันเวลา (และสินค้า) เพื่อดูว่าบิลแบบนี้ได้กี่แต้ม และได้จากกฎไหนบ้าง — ตรวจกฎก่อนประกาศให้ลูกค้ารู้", "Enter branch, net amount, channel, date/time (and product) to see the points and which rules fire — check before announcing to customers.", "输入门店、净额、渠道、时间（及商品），查看可得积分和生效规则 — 对外公布前先验证。"],
      },
      {
        target: "cust-loyalty-tabs",
        action: "click",
        title: ["ไปที่ \"กฎพิเศษ\"", "Go to \"Rules\"", "进入「特别规则」"],
        body: ["กดแท็บ \"กฎพิเศษ\" (ตัวเลขสีเขียว = จำนวนกฎที่กำลังใช้) แท็บ \"แต้มใกล้หมดอายุ\" ใช้ดูรายชื่อลูกค้าที่ควรชวนมาใช้แต้ม", "Tap the \"Rules\" tab (green number = active rules). The \"Expiring\" tab lists customers to nudge before points expire.", "点「特别规则」标签（绿色数字=生效规则数）。「即将过期」标签列出应提醒使用积分的客户。"],
      },
      {
        target: "cust-loyalty-templates",
        title: ["เริ่มจากแบบสำเร็จรูป", "Start from a template", "从模板开始"],
        body: ["กดแบบที่ต้องการ เช่น วันเกิดรับ 200 แต้ม · เดือนเกิดแต้ม ×2 · ลูกค้าใหม่ +100 · เสาร์-อาทิตย์ ×2 · Happy hour ระบบเติมค่าให้ แล้วปรับต่อได้", "Tap a template — Birthday +200, Birthday month ×2, New customer +100, Weekend ×2, Happy hour — it's pre-filled for you to tweak.", "点选模板 — 生日送200分、生日月×2、新客户+100、周末×2、欢乐时光 — 自动填好后可再调整。"],
      },
      {
        target: "cust-loyalty-add-rule",
        action: "click",
        title: ["หรือเพิ่มกฎเอง", "Or add your own rule", "或自行添加规则"],
        body: ["กด \"เพิ่มกฎ\" เพื่อเปิดฟอร์มกฎใหม่", "Tap \"Add rule\" to open a new rule form.", "点「添加规则」打开新规则表单。"],
      },
      {
        target: "cust-loyalty-kind",
        title: ["เลือกชนิดกฎ", "Choose the rule type", "选择规则类型"],
        body: ["คูณแต้ม = คูณแต้มฐานของบิล (หลายกฎพร้อมกันใช้ตัวคูณสูงสุด)\nแต้มรายชิ้น = ซื้อสินค้า/หมวดที่เลือกได้แต้มเพิ่มต่อชิ้น\nโบนัสต่อบิล = ได้แต้มเพิ่มต่อบิล ตั้งยอดขั้นต่ำได้\nจากนั้นกำหนดลูกค้าที่ได้สิทธิ์ ช่วงวันเวลา สาขา/ช่องทาง แล้วกด \"บันทึก\"", "Multiplier = multiplies base points (highest wins if several apply)\nPer item = extra points per unit of chosen products/categories\nBill bonus = extra points per bill, optional minimum spend\nThen set eligible customers, date/time window, branches/channels and \"Save\".", "积分倍数 = 基础积分加倍（多条同时生效取最高）\n按件积分 = 所选商品/类别每件额外积分\n每单奖励 = 每单额外积分，可设最低消费\n然后设置适用客户、日期时间、门店/渠道，点「保存」。"],
        tip: ["กฎที่มีเงื่อนไขลูกค้า (วันเกิด ลูกค้าใหม่) ต้องเลือกลูกค้าในบิลจึงจะได้แต้ม", "Rules with a customer condition (birthday, first purchase) only apply when a customer is on the bill.", "含客户条件的规则（生日、首购）须在单据上选择客户才生效。"],
      },
      {
        title: ["ตั้งกฎเรียบร้อย", "Rules ready", "规则设置完成"],
        body: ["กฎแบ่งเป็น กำลังใช้ / ยังไม่เริ่ม / ปิด-หมดช่วง เปิดปิดหรือแก้ได้ทุกเมื่อ\nหน้าขายจะโชว์ \"จะได้แต้มสะสม\" ตามกฎเหล่านี้ให้พนักงานบอกลูกค้าได้ทันที", "Rules are grouped Active / Scheduled / Off-ended and can be toggled or edited anytime.\nThe till shows \"Points to earn\" from these rules so staff can tell customers right away.", "规则按 生效中/未开始/已关闭 分组，可随时开关或编辑。\n收银页会按这些规则显示「将获积分」，店员可即时告知顾客。"],
      },
    ],
  },
];
