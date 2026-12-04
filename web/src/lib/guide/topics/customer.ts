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
    summary: ["เพิ่มสมาชิกใหม่ทีละช่องอย่างถูกต้อง (ค้นก่อนกันซ้ำ) · เติม/ปรับแต้มและเครดิตรายแบรนด์ · บันทึกการยินยอม PDPA · รวมรายชื่อเบอร์ซ้ำ · ตัดแต้มหมดอายุ", "Add a member field by field (search first to avoid duplicates) · top up/adjust brand points & credit · record PDPA consent · merge same-phone records · expire points", "逐项正确新建会员（先搜索防重复）· 按品牌充值/调整积分与储值 · 记录 PDPA 同意 · 合并同号码记录 · 清理过期积分"],
    pages: ["/admin/customers"],
    start: "/admin/customers?tab=list",
    minutes: 6,
    perm: "customer.manage",
    steps: [
      {
        title: ["ดูแลฐานลูกค้าให้สะอาด", "Keep the customer base clean", "保持客户数据整洁"],
        body: ["ข้อมูลลูกค้าที่ถูกต้อง = แต้มเข้าถูกคน ประวัติซื้อไม่กระจายหลายรายการ และวิเคราะห์ได้แม่น\nบทนี้ฝึก 4 งาน: ① ค้นก่อนสร้าง ② เพิ่มลูกค้าใหม่ ③ ปรับแต้ม/เครดิต + บันทึกการยินยอม ④ รวมรายชื่อซ้ำ และตัดแต้มหมดอายุ\nขั้นฝึกพิมพ์ทั้งหมดไม่บันทึกจริง — คู่มือจะบอกว่าปุ่มไหนคือปุ่มจบงานจริง", "Accurate data = points go to the right person, history isn't split, analysis is reliable.\nThis guide practises 4 jobs: ① search before creating ② add a customer ③ adjust points/credit + record consent ④ merge duplicates and expire points.\nPractice typing never saves — the guide tells you which button really finishes each job.", "准确的数据 = 积分归属正确、记录不分散、分析可靠。\n本课练习 4 项：① 先搜索再新建 ② 新建客户 ③ 调整积分/储值 + 记录同意 ④ 合并重复并清理过期积分。\n练习输入不会保存 — 指南会告诉你哪个按钮才真正完成操作。"],
        tip: ["พนักงานหน้าร้านส่วนใหญ่สร้างลูกค้าตอนเปิดบิลที่หน้าขาย หน้านี้ใช้กับลูกค้าที่ติดต่อทางโทรศัพท์/ออนไลน์ หรืองานแก้ข้อมูลของผู้ดูแล", "Store staff usually create customers at the till; this page is for phone/online contacts and admin clean-up.", "门店员工通常在收银时建客户；本页用于电话/线上客户及管理员整理数据。"],
      },
      {
        target: "cust-search",
        action: "input",
        expect: { pattern: "\\d{3,}", example: "0812345678" },
        title: ["① ค้นหาก่อนสร้างเสมอ", "① Always search first", "① 先搜索"],
        body: ["ลองพิมพ์เบอร์โทรของลูกค้าในช่องค้นหา (พิมพ์แค่บางส่วนก็ได้ เช่น 4 ตัวท้าย)\nถ้าเจอชื่ออยู่แล้ว → ใช้รายเดิม ไม่ต้องสร้างใหม่ · ถ้าไม่เจอ → ค่อยไปขั้นถัดไป", "Type the customer's phone in the search box (part of it is fine, e.g. the last 4 digits).\nFound → use that record, don't create another. Not found → go on.", "在搜索框输入客户电话（部分也可，如后 4 位）。\n找到 → 使用原记录，不要新建；没找到 → 继续下一步。"],
        tip: ["ช่องสร้างลูกค้าใหม่ไม่ได้ห้ามเบอร์ซ้ำ — ถ้าไม่ค้นก่อน จะได้ลูกค้า 2 รายการที่แต้มและบิลแยกกัน", "The new-customer form does not block a duplicate phone — skip the search and you get two records with split points and bills.", "新建表单不会阻止重复电话 — 不先搜索就会出现两条记录，积分和单据分开。"],
      },
      {
        target: "cust-new",
        action: "click",
        title: ["② กด \"ลูกค้าใหม่\"", "② Tap \"New customer\"", "② 点「新客户」"],
        body: ["ไม่เจอในระบบแน่แล้ว กดปุ่มนี้เพื่อเปิดหน้าต่าง \"สร้างลูกค้าใหม่\"", "Not in the system? Tap this to open the \"New customer\" window.", "确认系统中没有后，点此打开「新建客户」窗口。"],
      },
      {
        target: "cust-new-name",
        action: "input",
        expect: { minLength: 2, example: "สมชาย ใจดี" },
        title: ["ชื่อลูกค้า (ช่องบังคับช่องเดียว)", "Customer name (the only required field)", "客户姓名（唯一必填）"],
        body: ["ลองพิมพ์ชื่อ-นามสกุลจริงของลูกค้า ช่องนี้มีดอกจัน * = ต้องใส่ ถ้าว่างปุ่มบันทึกจะกดไม่ได้\nใช้ชื่อที่ลูกค้าบอก ไม่ใส่ชื่อเล่นอย่างเดียว เช่น \"พี่ตู่\" เพราะค้นหาและออกเอกสารยาก", "Type the customer's real full name. The * means required — Save stays disabled while it's empty.\nUse the name they give you, not just a nickname, so it's searchable and usable on documents.", "输入客户真实全名。带 * 为必填，空着无法保存。\n使用客户提供的姓名，不要只写昵称，方便搜索和开具单据。"],
      },
      {
        target: "cust-new-phone",
        action: "input",
        expect: { pattern: "^0\\d{8,9}$", example: "0812345678" },
        title: ["เบอร์โทร — ตัวเลขล้วน", "Phone — digits only", "电话 — 仅数字"],
        body: ["ลองพิมพ์เบอร์มือถือ 10 หลักขึ้นต้นด้วย 0 แบบไม่มีขีดหรือเว้นวรรค เช่น 0812345678\nระบบไม่บังคับใส่เบอร์ แต่เบอร์คือกุญแจหลักที่ใช้ค้นหาลูกค้าที่หน้าขายและใช้ตรวจหารายชื่อซ้ำ — ควรใส่ทุกครั้ง", "Type a 10-digit mobile starting with 0, no dashes or spaces, e.g. 0812345678.\nThe phone isn't mandatory, but it's the key used to find customers at the till and to detect duplicates — always fill it.", "输入以 0 开头的 10 位手机号，不加横线或空格，如 0812345678。\n电话非必填，但它是收银时查找客户和检测重复的关键 — 务必填写。"],
        tip: ["ระบบไม่ตรวจรูปแบบเบอร์ให้ พิมพ์ผิด 1 ตัว = ค้นไม่เจอและเกิดรายชื่อซ้ำ ทวนเบอร์กับลูกค้าทุกครั้ง", "The phone format isn't validated — one wrong digit means the customer can't be found and a duplicate appears. Read it back to the customer.", "系统不校验格式 — 错一位就搜不到并产生重复，请与客户复核号码。"],
      },
      {
        target: "cust-new-save",
        title: ["ปุ่มจบงาน = \"บันทึก\"", "The finishing button = \"Save\"", "完成按钮 =「保存」"],
        body: ["อีเมลและเลขผู้เสียภาษี 13 หลักไม่บังคับ (ใส่เลขภาษีเมื่อลูกค้าต้องการใบกำกับภาษีในนามตัวเอง/บริษัท)\nในงานจริง กด \"บันทึก\" แล้วระบบจะสร้างลูกค้าและเปิดโปรไฟล์ของคนนั้นให้ทันที (ต่อด้วยปรับแต้ม/บันทึกวันเกิดได้เลย)\nตอนฝึกนี้ยังไม่ต้องกด", "Email and the 13-digit tax ID are optional (add the tax ID when they need tax invoices in their own/company name).\nIn real work, press \"Save\" — the customer is created and their profile opens straight away (ready for points/birthday).\nDon't press it during this practice.", "邮箱和 13 位税号为选填（客户需以个人/公司名义开税票时填写税号）。\n实际操作时点「保存」，系统会创建客户并立即打开其档案（可接着调整积分/生日）。\n练习时先不要点。"],
      },
      {
        target: "cust-new-cancel",
        action: "click",
        title: ["ฝึกเสร็จ — กด \"ยกเลิก\"", "Practice done — press \"Cancel\"", "练习结束 — 点「取消」"],
        body: ["กด \"ยกเลิก\" เพื่อปิดหน้าต่างโดยไม่สร้างลูกค้าทดลองลงระบบ", "Press \"Cancel\" to close without creating a test customer.", "点「取消」关闭窗口，不创建测试客户。"],
      },
      {
        target: "cust-row",
        action: "click",
        title: ["③ เปิดโปรไฟล์ลูกค้า", "③ Open a customer profile", "③ 打开客户档案"],
        body: ["กดแถวลูกค้าคนไหนก็ได้เพื่อเปิดแผงโปรไฟล์ด้านขวา (ขั้นต่อไปเราจะฝึกโดยไม่บันทึก)", "Tap any customer row to open the profile panel (we'll practise without saving).", "点任一客户行打开右侧档案（接下来练习不会保存）。"],
      },
      {
        target: "cust-wallet",
        title: ["กระเป๋าแต้ม/เครดิตแยกแบรนด์", "Points/credit wallets by brand", "按品牌的积分/储值钱包"],
        body: ["แต่ละแบรนด์มีแต้มและเครดิตของตัวเอง กด \"+ เติม/ปรับ\" ด้านบน หรือ \"ปรับ\" ที่แถวแบรนด์ เพื่อเปิดฟอร์มปรับยอด\nลองกด \"+ เติม/ปรับ\" ตอนนี้ได้เลย", "Each brand keeps its own points and credit. Tap \"+ Top up / adjust\" at the top, or \"Adjust\" on a brand row, to open the adjustment form.\nTry \"+ Top up / adjust\" now.", "每个品牌有独立积分与储值。点上方「+ 充值/调整」或品牌行的「调整」打开调整表单。\n现在试点「+ 充值/调整」。"],
      },
      {
        target: "cust-adjust-amount",
        action: "input",
        expect: { pattern: "^-?\\d+$", example: "-10" },
        title: ["ฝึกใส่จำนวน (บวก = เพิ่ม · ลบ = หัก)", "Practise the amount (+ adds · − deducts)", "练习输入数量（正=增加·负=扣减）"],
        body: ["ฟอร์มนี้ต้องเลือก แต้ม หรือ เครดิต → เลือกแบรนด์ (ไม่เลือกบันทึกไม่ได้) → ใส่จำนวน → หมายเหตุ\nลองพิมพ์ -10 = หักออก 10 แต้ม · แต้มต้องเป็นจำนวนเต็ม (มีทศนิยมระบบตัดทิ้ง) · เครดิตเป็นจำนวนเงิน เติมเป็นบวก", "Choose Points or Credit → pick the brand (Save is disabled without it) → amount → note.\nTry -10 = deduct 10 points. Points are whole numbers (decimals are dropped); credit is money — top-ups are positive.", "选择积分或储值 → 选品牌（不选无法保存）→ 数量 → 备注。\n试输入 -10 = 扣 10 分。积分为整数（小数会被舍去）；储值为金额，充值为正数。"],
        tip: ["หมายเหตุไม่บังคับ แต่ควรใส่เหตุผลทุกครั้ง เช่น \"ชดเชยบิล S-1234 แต้มไม่เข้า\" — ขึ้นในประวัติแต้มให้ตรวจย้อนได้ · ปุ่มจบงานจริงคือ \"บันทึก\" ในฟอร์ม ตอนฝึกให้กด \"ยกเลิก\"", "The note is optional but always give a reason, e.g. \"compensate bill S-1234 missing points\" — it shows in the points history. The real finishing button is \"Save\" in the form; press \"Cancel\" when practising.", "备注选填，但务必写原因，如「补偿 S-1234 未入积分」— 会显示在积分记录中。真正完成按钮是表单内「保存」，练习时点「取消」。"],
      },
      {
        target: "cust-birthday",
        title: ["วันเกิดและระดับสมาชิก", "Birthday and tier", "生日与会员等级"],
        body: ["เลือกวันเกิดแล้วปุ่ม \"บันทึก\" จะโผล่ขึ้นมา (ห้ามเลือกวันในอนาคต) แต้มวันเกิดเริ่มใช้ได้หลังตั้งไปแล้ว 30 วัน กันการแก้วันเกิดเพื่อรับแต้ม\nระดับสมาชิกปรับอัตโนมัติทุกครั้งที่ซื้อ แก้มือที่นี่ไม่ได้", "Pick the birthday and a \"Save\" button appears (future dates aren't allowed). Birthday points start 30 days after it's set, to stop people editing it for points.\nThe tier updates automatically on each purchase and can't be edited here.", "选择生日后会出现「保存」按钮（不可选未来日期）。生日积分在设置 30 天后才生效，防止为积分改生日。\n会员等级每次消费自动更新，此处不可手改。"],
      },
      {
        target: "cust-consent",
        title: ["การยินยอมติดต่อ (PDPA)", "Contact consent (PDPA)", "联系同意（PDPA）"],
        body: ["ติ๊ก \"ยินยอมรับข่าวสาร/โปรโมชัน\" เฉพาะเมื่อลูกค้าตกลงจริง แล้วเลือกช่องทางที่ยอม: SMS · อีเมล · LINE · โทรศัพท์ จากนั้นกด \"บันทึก\" ที่ปรากฏด้านล่าง ระบบเก็บวันที่อัปเดตล่าสุดไว้", "Tick \"Consent to receive news / promotions\" only if the customer really agreed, choose the allowed channels — SMS · Email · LINE · Phone — then press the \"Save\" that appears. The last-updated date is kept.", "仅在客户确实同意时勾选「同意接收资讯/促销」，选择允许的渠道：短信 · 邮箱 · LINE · 电话，再点出现的「保存」。系统记录最后更新日期。"],
        tip: ["ลูกค้าถอนความยินยอมเมื่อไรก็ได้ — เอาติ๊กออกแล้วบันทึกทันทีที่ลูกค้าขอ", "Customers can withdraw anytime — untick and save as soon as they ask.", "客户可随时撤回同意 — 一经要求立即取消勾选并保存。"],
      },
      {
        target: "cust-dupes",
        title: ["④ ตรวจลูกค้าซ้ำ", "④ Check duplicates", "④ 检查重复"],
        body: ["ปิดแผงโปรไฟล์ แล้วกดปุ่มนี้ ระบบจับกลุ่มลูกค้าที่ใช้เบอร์โทรเดียวกัน (เทียบเฉพาะตัวเลข เช่น 081-234-5678 = 0812345678 · เบอร์สั้นกว่า 6 หลักไม่นำมาเทียบ)", "Close the profile and tap this. Customers sharing a phone number are grouped (digits only, so 081-234-5678 = 0812345678; numbers under 6 digits are skipped).", "关闭档案后点此。系统将电话相同的客户分组（仅比数字，081-234-5678 = 0812345678；少于 6 位不比较）。"],
      },
      {
        target: "cust-dupe-list",
        title: ["เลือกคนที่จะเก็บ แล้วรวม", "Pick the record to keep, then merge", "选择保留记录后合并"],
        body: ["แต่ละกลุ่มให้เลือกวงกลมหน้ารายการที่จะ \"เก็บไว้\" (หลัก) — ดูจากจำนวนบิล แต้ม และอีเมลประกอบ แล้วกด \"รวมเป็นคนเดียว\" บิล แต้ม และเครดิตของรายการอื่นจะย้ายมารวมที่คนนั้น", "In each group, select the record to \"Keep\" (primary) — use bill count, points and email to decide — then press \"Merge into one\". Bills, points and credit of the others move onto it.", "每组选择要「保留」的主记录（参考单数、积分、邮箱），再点「合并为一人」，其余记录的单据、积分和储值会并入该客户。"],
        tip: ["ปุ่มรวมทำงานทันทีโดยไม่ถามซ้ำ และรวมแล้วแยกกลับไม่ได้ — เบอร์เดียวกันอาจเป็นคนในบ้านเดียวกันคนละคน ตรวจชื่อให้แน่ก่อนกด", "Merge runs immediately without a second confirmation and cannot be split back — one phone may belong to two family members, so check names first.", "合并立即执行、无二次确认且无法拆分 — 同一电话可能属于两位家人，请先核对姓名。"],
      },
      {
        target: "cust-expire",
        title: ["ตัดแต้มหมดอายุ", "Expire points", "清理过期积分"],
        body: ["หักแต้มที่เกินอายุ (ค่าปกติ 12 เดือน) ออกจากลูกค้าทุกคนในครั้งเดียว ระบบถามยืนยันก่อน แล้วแจ้งว่าตัดไปทั้งหมดกี่แต้ม", "Deducts points past their validity (12 months by default) from every customer in one go; you confirm first and see how many were expired.", "一次性扣除所有客户超期积分（默认 12 个月），执行前确认，完成后显示扣除总数。"],
        tip: ["ย้อนกลับไม่ได้ — ก่อนกดให้ดูแท็บ \"แต้มใกล้หมดอายุ\" ในหน้า แต้มสะสม เพื่อชวนลูกค้ามาใช้แต้มก่อน", "Irreversible — first check the \"Expiring\" tab on the Loyalty page and nudge customers to use their points.", "不可撤销 — 先查看积分页「即将过期」标签，提醒客户使用积分。"],
      },
      {
        title: ["สรุปงานดูแลลูกค้า", "Customer admin recap", "客户管理小结"],
        body: ["ค้นก่อนสร้าง → ชื่อ (บังคับ) + เบอร์ตัวเลขล้วน → บันทึก · ปรับแต้มเลือกแบรนด์ + ใส่เหตุผล · ยินยอม PDPA เฉพาะเมื่อลูกค้าตกลง · รวมซ้ำตรวจชื่อก่อน (ย้อนไม่ได้)\nทุกการแก้ไขบันทึกในประวัติ ต่อไปลองบท \"ตั้งกฎแต้มสะสม\"", "Search first → name (required) + digits-only phone → Save · adjust points with brand + reason · PDPA consent only when agreed · check names before merging (irreversible).\nEvery change is logged. Next: \"Loyalty rules\".", "先搜索 → 姓名（必填）+ 纯数字电话 → 保存 · 调整积分选品牌并写原因 · 仅在同意时记录 PDPA · 合并前核对姓名（不可撤销）。\n所有修改均有记录。下一课：「积分规则」。"],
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
