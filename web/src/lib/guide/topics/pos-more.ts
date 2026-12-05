import type { GuideTopic } from "../types";

// หน้าร้านเพิ่มเติม (/pos/**) — เข้าสู่ระบบ · แดชบอร์ดสาขา · งานของฉัน · ขายก่อนรอปิดบิล · รอลูกค้ารับของ
//   ใบเสนอราคา · สต๊อกสาขา · ปรับสต๊อก (ขอ/อนุมัติ) · ตรวจรายการรับชำระ · ตั้งค่าเครื่อง
// จุดชี้ขึ้นต้นด้วย posx- (เพิ่มในหน้า/คอมโพเนนต์ของหน้าร้าน) + จุดเดิม pos-branch / pos-later-options / pos-nav
// งานของฉัน + บิลรอปิด ใช้จุดชี้ ops-work-… / ops-def-… ที่มีอยู่แล้วในคอมโพเนนต์ที่ใช้ร่วมกับหลังบ้าน
export const POS_MORE: GuideTopic[] = [
  // ------------------------------------------------------------------
  // 1) เข้าสู่ระบบหน้าร้าน
  // ------------------------------------------------------------------
  {
    id: "posx-login",
    group: "pos",
    title: ["เข้าสู่ระบบหน้าร้าน (บัญชีกลาง / PIN) และเลือกสาขา", "Store sign-in (central account / PIN) and branch", "门店登录（中央账号 / PIN）与选择门店"],
    summary: ["เข้าด้วยบัญชีกลาง SHD หรือรหัส PIN พนักงาน → สลับผู้ใช้ → เลือกสาขาก่อนขาย", "Sign in with the SHD central account or a staff PIN → switch user → pick a branch before selling", "使用 SHD 中央账号或员工 PIN 登录 → 切换用户 → 销售前选择门店"],
    pages: ["/pos"],
    start: "/pos",
    minutes: 2,
    steps: [
      {
        title: ["เข้าใช้งานหน้าร้านได้ 2 วิธี", "Two ways to sign in", "两种登录方式"],
        body: ["หน้า /pos คือหน้าเข้าสู่ระบบของหน้าร้าน มี 2 วิธี:\n1) บัญชีกลาง SHD (วิธีหลัก) — ใช้บัญชีเดียวกับระบบอื่นของบริษัท\n2) รหัส PIN พนักงาน (วิธีสำรอง) — ใส่ PIN แล้วระบบรู้เองว่าเป็นใคร\nตอนเข้าสู่ระบบยังไม่ต้องเลือกสาขา ไปเลือกที่หน้าขายก่อนเริ่มขาย", "/pos is the store sign-in page. Two options:\n1) SHD central account (main) — the same account as other company systems\n2) Staff PIN (backup) — enter a PIN and the system finds who you are\nYou don't pick a branch at sign-in; you pick it on the sell screen before selling.", "/pos 是门店登录页，有两种方式：\n1) SHD 中央账号（主要）— 与公司其他系统同一账号\n2) 员工 PIN（备用）— 输入 PIN 系统自动识别身份\n登录时无需选门店，开始销售前在销售页选择。"],
        tip: ["ถ้าเข้าสู่ระบบอยู่แล้ว หน้านี้จะแสดงชื่อคุณพร้อมปุ่ม “เข้าใช้งานต่อ” แทน", "If you're already signed in, this page shows your name and a “Continue” button instead.", "若已登录，此页会显示您的姓名和「继续使用」按钮。"],
      },
      {
        target: "posx-login-sso",
        title: ["เข้าด้วยบัญชีกลาง SHD", "Central SHD account", "SHD 中央账号"],
        body: ["กด “เข้าสู่ระบบด้วยบัญชีกลาง SHD” ระบบพาไปยืนยันตัวตนที่ระบบกลางแล้วกลับมาหน้านี้ จะเห็นชื่อ แผนก/สาขาของคุณ แล้วกด “เข้าสู่ระบบ”\nไม่ต้องใส่ PIN และไม่ต้องเลือกสาขาตอนนี้", "Tap “Sign in with SHD central account”: you verify at the central system and come back here showing your name and department/branch, then tap “Sign in”.\nNo PIN and no branch needed at this point.", "点击「使用 SHD 中央账号登录」，在中央系统验证后返回此页，显示您的姓名和部门/门店，再点「登录」。\n无需 PIN，此时也无需选门店。"],
        tip: ["ถ้าขึ้นกล่องสีเหลือง “บัญชีนี้ยังไม่ได้รับสิทธิ์ใช้งาน SHD POS” ให้ติดต่อแอดมินเพิ่มสิทธิ์ · ใช้เครื่องร่วมกัน กด “ออกจากบัญชีกลาง” เพื่อเปลี่ยนคน", "A yellow box “This account hasn't been granted access to SHD POS” means ask an admin for access. On shared devices use “Sign out of central account” to switch person.", "若出现黄色提示「此账号尚未获得 SHD POS 使用权限」，请联系管理员开通。共用设备可点「退出中央账号」换人。"],
      },
      {
        target: "posx-login-pin",
        title: ["เข้าด้วยรหัส PIN พนักงาน", "Staff PIN", "员工 PIN"],
        body: ["กด “เข้าด้วยรหัส PIN พนักงาน” จะมีแป้นตัวเลขขึ้นมา ใส่ PIN 4–6 หลักแล้วกด “เข้าสู่ระบบ”\nพิมพ์จากคีย์บอร์ดได้เลย: ตัวเลข = ใส่, Backspace = ลบ, Enter = ยืนยัน, Esc = ล้าง", "Tap “Sign in with staff PIN” to open the keypad. Enter your 4–6 digit PIN and tap “Sign in”.\nThe keyboard works too: digits type, Backspace deletes, Enter confirms, Esc clears.", "点击「使用员工 PIN 登录」打开数字键盘，输入 4–6 位 PIN 后点「登录」。\n也可用键盘：数字输入、Backspace 删除、Enter 确认、Esc 清空。"],
        tip: ["PIN ผิด จุดจะเป็นสีแดงแล้วล้างให้ใส่ใหม่ · โหมดสาธิตใช้ PIN 1234", "Wrong PIN turns the dots red and clears them · demo mode uses PIN 1234.", "PIN 错误时圆点变红并清空 · 演示模式 PIN 为 1234。"],
      },
      {
        title: ["PIN ซ้ำกับคนอื่น → เลือกชื่อตัวเอง", "Shared PIN → pick your name", "PIN 重复 → 选择自己的名字"],
        body: ["ถ้า PIN ที่ใส่ตรงกับพนักงานหลายคน ระบบจะแสดงรายชื่อให้เลือก “ชื่อของคุณ” ก่อนเข้า\nต้องเลือกให้ถูกคน เพราะทุกบิล ทุกการคืน และบันทึกการใช้งานจะผูกกับชื่อที่เลือก", "If the PIN matches several employees, a list appears — pick your own name.\nPick carefully: every bill, return and audit log is tied to that name.", "若 PIN 匹配多名员工，会列出名单，请选择自己的名字。\n务必选对，因为所有单据、退货和操作记录都绑定该名字。"],
        tip: ["ควรขอแอดมินตั้ง PIN ไม่ให้ซ้ำกัน จะได้ไม่ต้องเลือกชื่อทุกครั้งและกันการกดผิดคน", "Ask an admin for a unique PIN so you don't have to pick a name and can't pick the wrong one.", "建议请管理员设置不重复的 PIN，免去每次选名并避免选错人。"],
      },
      {
        target: "posx-login-continue",
        title: ["เข้าสู่ระบบอยู่แล้ว → เข้าใช้งานต่อ", "Already signed in → Continue", "已登录 → 继续使用"],
        body: ["ถ้าเครื่องนี้เข้าสู่ระบบค้างไว้ จะเห็นรูปและชื่อผู้ใช้ กด “เข้าใช้งานต่อ” เพื่อกลับไปทำงาน\nหลังเข้าสู่ระบบ ระบบพาไปหน้าแรก หรือกลับไปหน้าที่เปิดจากลิงก์ไว้ก่อนหน้า", "If this device is still signed in you'll see the user's photo and name — tap “Continue” to carry on.\nAfter sign-in you go to the home page, or back to the page you opened from a link.", "若本机仍保持登录，会显示用户头像和姓名，点「继续使用」即可。\n登录后进入首页，或返回之前通过链接打开的页面。"],
        tip: ["ถ้าชื่อที่ค้างอยู่ไม่ใช่คุณ ห้ามกด “เข้าใช้งานต่อ” — กด “ออกจากระบบ / สลับผู้ใช้” ด้านล่างแล้วเข้าด้วยบัญชีของตัวเอง ไม่อย่างนั้นบิลจะไปเป็นชื่อคนอื่น", "If the signed-in name isn't you, don't tap “Continue” — use “Log out / switch user” below and sign in as yourself, or your bills go under someone else's name.", "若显示的不是您本人，切勿点「继续使用」——请点下方「退出 / 切换用户」再用自己的账号登录，否则单据会记在别人名下。"],
      },
      {
        target: "posx-login-logout",
        title: ["เปลี่ยนคนใช้เครื่อง", "Switch user", "切换用户"],
        body: ["ก่อนส่งเครื่องให้เพื่อนร่วมงาน กด “ออกจากระบบ / สลับผู้ใช้” ทุกครั้ง แล้วให้อีกคนเข้าด้วยบัญชีหรือ PIN ของตัวเอง\nถ้าไม่สลับ บิลที่เปิดต่อจะไปเป็นชื่อคนเดิม", "Before handing the device to a colleague, always tap “Log out / switch user” and let them sign in with their own account or PIN.\nOtherwise new bills are recorded under the previous person.", "将设备交给同事前，务必点「退出 / 切换用户」，再由对方用自己的账号或 PIN 登录。\n否则新开单据会记在前一人名下。"],
        tip: ["ปุ่มนี้ออกทั้งจากหน้าร้านและบัญชีกลาง SHD (พาไปหน้าออกจากระบบกลาง) คนถัดไปจึงต้องเข้าใหม่ทั้งหมด — ลุกจากเครื่องนาน ๆ เช่น พักเที่ยง ก็ควรกดเหมือนกัน", "This signs out of both the store app and the SHD central account, so the next person signs in fresh — do it also when leaving the till for a while, e.g. lunch.", "此按钮会同时退出门店与 SHD 中央账号，下一位需重新登录——长时间离开收银台（如午休）也应点击。"],
      },
      {
        path: "/pos/sell",
        target: "pos-branch",
        title: ["เลือกสาขาก่อนเริ่มขาย", "Pick the branch before selling", "销售前选择门店"],
        body: ["ระบบเลือกสาขาให้อัตโนมัติเฉพาะคนที่ดูแลสาขาเดียว ถ้าดูแลหลายสาขา ให้กดตรงนี้เลือกสาขาที่ยืนขายอยู่จริง\nต้องเลือกสาขาก่อนชำระเงิน เพราะราคา สต๊อก โปร และกะ ผูกกับสาขา", "The branch is picked automatically only if you cover exactly one. If you cover several, tap here and choose the branch you're actually at.\nA branch is required before payment because prices, stock, promotions and shifts belong to it.", "仅负责单一门店时系统自动选择；负责多店请点此选择实际所在门店。\n收款前必须选门店，因为价格、库存、促销和班次都归属于门店。"],
        tip: ["เลือกสาขาแล้ว ถ้ายังไม่ได้เปิดกะ ให้เปิดกะก่อนขาย (ดูคู่มือ “เปิด/ปิดกะ”)", "After picking a branch, open a shift if none is open (see the shift guide).", "选好门店后如未开班，请先开班（见开班/交班指南）。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• บัญชีกลาง SHD = วิธีหลัก · PIN = วิธีสำรอง\n• PIN ซ้ำ → เลือกชื่อตัวเองให้ถูก\n• เปลี่ยนคน → “ออกจากระบบ / สลับผู้ใช้” ทุกครั้ง\n• เลือกสาขาที่หน้าขายก่อนรับเงิน", "• Central SHD account = main · PIN = backup\n• Shared PIN → pick your own name\n• Changing person → always “Log out / switch user”\n• Pick the branch on the sell screen before taking payment", "• SHD 中央账号=主要方式 · PIN=备用\n• PIN 重复 → 选对自己的名字\n• 换人 → 每次都「退出 / 切换用户」\n• 收款前在销售页选择门店"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 2) แดชบอร์ดสาขา
  // ------------------------------------------------------------------
  {
    id: "posx-dashboard",
    group: "pos",
    title: ["แดชบอร์ดสาขา (ภาพรวมหน้าร้าน)", "Branch dashboard", "门店仪表板"],
    summary: ["ดูยอดขาย บิล เงินสด ช่วงเวลาขายดี ช่องทางชำระ ของใกล้หมด และกะ ของสาขาที่เลือก", "See sales, bills, cash, peak hours, payment mix, low stock and the shift for the selected branch", "查看所选门店的销售、单据、现金、高峰时段、付款构成、低库存与班次"],
    pages: ["/pos/dashboard"],
    start: "/pos/dashboard",
    minutes: 3,
    steps: [
      {
        title: ["ภาพรวมของสาขาในหน้าเดียว", "Your branch at a glance", "一页掌握门店"],
        body: ["แดชบอร์ดนี้แสดงเฉพาะสาขาที่เลือกอยู่บนแถบด้านบน และรีเฟรชตัวเองทุก ~45 วินาที\nใช้เช็กระหว่างวันว่าขายได้เท่าไร เงินสดในลิ้นชักควรมีเท่าไร และมีของอะไรใกล้หมด", "This dashboard shows only the branch selected in the top bar and refreshes itself about every 45 seconds.\nUse it during the day to check sales, expected cash in the drawer and items running low.", "本仪表板只显示顶部所选门店，约每 45 秒自动刷新。\n白天可用来查看销售额、钱箱应有现金以及快缺货的商品。"],
        tip: ["มุมขวาบนมีปุ่ม “รีเฟรช” ถ้าอยากดูตัวเลขล่าสุดทันที", "Use “Refresh” at the top right to update right away.", "右上角「刷新」可立即更新。"],
      },
      {
        target: "posx-dash-range",
        title: ["เลือกช่วงเวลา", "Pick the period", "选择时间范围"],
        body: ["วันนี้ / เมื่อวาน / 7D (7 วันล่าสุด) / MTD (ต้นเดือนถึงวันนี้)\nตัวเลข % ในการ์ดเทียบกับช่วงก่อนหน้าที่ยาวเท่ากัน เช่น วันนี้เทียบกับช่วงเวลาเดียวกันก่อนหน้า", "Today / Yesterday / 7D (last 7 days) / MTD (month to date).\nThe % on each card compares with the previous period of the same length.", "今天 / 昨天 / 7D（近 7 天）/ MTD（本月至今）。\n卡片上的 % 与等长的上一时段比较。"],
        tip: ["เช้าเปิดร้านดู “เมื่อวาน” ทวนผล · ระหว่างวันดู “วันนี้” · คุยเป้ากับทีมใช้ “MTD” — สลับช่วงได้ตลอด ไม่กระทบข้อมูล", "Morning: check “Yesterday” · during the day: “Today” · team target talks: “MTD” — switching is view-only and changes nothing.", "早上看「昨天」复盘 · 白天看「今天」· 与团队谈目标用「MTD」——切换仅改变视图，不影响数据。"],
      },
      {
        target: "posx-dash-kpi",
        title: ["ตัวเลขหลัก 4 ตัว", "Four key numbers", "四个关键指标"],
        body: ["ยอดขาย · จำนวนบิล · ยอดเฉลี่ยต่อบิล · เงินสดรับ\nถ้าเปิดกะอยู่ การ์ดเงินสดจะบอก “เงินสดที่ควรมี” ในลิ้นชักด้วย ใช้เทียบก่อนปิดกะ", "Sales · bill count · average per bill · cash received.\nWith a shift open, the cash card also shows the expected cash in the drawer — compare before closing the shift.", "销售额 · 单据数 · 客单价 · 现金收入。\n开班中现金卡还显示钱箱「应有现金」，交班前可核对。"],
        tip: ["ก่อนปิดกะ นับเงินในลิ้นชักเทียบกับ “เงินสดที่ควรมี” ถ้าต่างกัน ให้หาสาเหตุ (ทอนผิด/รับโอนแต่กดเป็นเงินสด) ก่อนกรอกปิดกะ", "Before closing the shift, count the drawer against “expected cash”; if it differs, find out why (wrong change, transfer keyed as cash) before closing.", "交班前清点钱箱与「应有现金」核对；有差异先查原因（找错零、转账误录为现金）再交班。"],
      },
      {
        target: "posx-dash-stats",
        title: ["ตัวเลขรอง", "Secondary numbers", "次要指标"],
        body: ["จำนวนชิ้น · UPT (ชิ้นต่อบิล) · คืนสินค้า (จำนวนใบ · ยอดเงิน) · ส่วนลดรวม\nUPT ต่ำ = ลูกค้าซื้อทีละชิ้น ลองแนะนำอุปกรณ์เสริม · ส่วนลด/คืนสูงผิดปกติ ควรตรวจสอบ", "Units · UPT (units per bill) · returns (count · amount) · total discount.\nLow UPT = one item per bill, try suggesting accessories · unusually high discounts/returns deserve a check.", "件数 · UPT（每单件数）· 退货（单数 · 金额）· 折扣合计。\nUPT 低说明顾客多为单件购买，可推荐配件 · 折扣/退货异常偏高应核查。"],
        tip: ["UPT = จำนวนชิ้น ÷ จำนวนบิล เช่น 30 ชิ้นจาก 20 บิล = 1.5 · ตั้งเป้าเพิ่ม UPT ด้วยการเสนออุปกรณ์เสริมทุกบิล", "UPT = units ÷ bills, e.g. 30 units over 20 bills = 1.5 · raise it by offering an accessory on every bill.", "UPT = 件数 ÷ 单数，如 20 单 30 件 = 1.5 · 每单推荐配件可提升 UPT。"],
      },
      {
        target: "posx-dash-hourly",
        title: ["ยอดขายรายชั่วโมง", "Hourly sales", "每小时销售"],
        body: ["ดูว่าช่วงไหนขายดี ใช้จัดคนเข้ากะ พักเที่ยง หรือเติมของก่อนช่วงพีค\nกด “รายการบิล” มุมขวาเพื่อดูบิลทั้งหมด", "See which hours sell best — plan staffing, breaks and restocking before the peak.\nTap “Orders” at the right to see all bills.", "查看哪个时段卖得好，据此安排人手、休息和高峰前补货。\n点右侧「订单」链接查看全部单据。"],
        tip: ["ชั่วโมงไหนยอดเป็นศูนย์กลางวัน ลองดูว่าคนว่างหรือไม่มีใครอยู่หน้าร้าน — ใช้จัดเวลาพักให้สลับกัน ไม่ให้หน้าร้านว่างช่วงพีค", "An empty hour mid-day may mean nobody was on the floor — stagger breaks so the counter is never empty at peak.", "午间某小时为零，可能是无人在柜台——错开休息，避免高峰无人。"],
      },
      {
        target: "posx-dash-paymix",
        title: ["สัดส่วนช่องทางชำระ", "Payment mix", "付款方式构成"],
        body: ["แยกยอดตามวิธีรับเงิน เช่น เงินสด โอน/QR บัตร\nช่วยตรวจว่าเงินแต่ละช่องทางควรเข้าเท่าไร ก่อนกระทบยอดตอนปิดกะ", "Sales split by payment method — cash, transfer/QR, card and so on.\nHelps you know what each channel should total before reconciling at shift close.", "按收款方式拆分销售额，如现金、转账/二维码、刷卡。\n交班对账前可知各渠道应收多少。"],
        tip: ["ถ้าโอน/QR และบัตรมีสัดส่วนสูง ตอนปิดกะต้องเช็กสลิป/ใบ EDC ให้ครบด้วย ไม่ใช่นับแค่เงินสด", "If transfer/QR and card are a big share, check slips/EDC receipts at shift close too — not just the cash.", "若转账/二维码和刷卡占比高，交班时也要核对凭条/EDC 单，而不只是现金。"],
      },
      {
        target: "posx-dash-lowstock",
        title: ["สินค้าใกล้หมด", "Low stock", "库存偏低"],
        body: ["สินค้าที่คงเหลือถึงหรือต่ำกว่าจุดสั่งซื้อ (ตัวเลขแดง = หมดแล้ว)\nเห็นแล้วควรขอโอนจากสาขาอื่นหรือแจ้งหัวหน้า ก่อนลูกค้ามาแล้วไม่มีของ", "Items at or below the reorder point (red = out of stock).\nRequest a transfer or tell your supervisor before customers find the shelf empty.", "库存达到或低于补货点的商品（红色=已缺货）。\n应及时申请调拨或告知主管，避免顾客来时无货。"],
        tip: ["การ์ด “สินค้าขายดี” ข้าง ๆ มีลิงก์ไปหน้าสต๊อก ดูยอดคงเหลือละเอียดได้", "The “Top products” card next to it links to the stock page for full details.", "旁边的「热销商品」卡片可跳转库存页查看详情。"],
      },
      {
        target: "posx-dash-shift",
        title: ["กะและพนักงานยอดสูง", "Shift and top performers", "班次与业绩排行"],
        body: ["ถ้าเปิดกะ: เวลาเปิด · เงินทอนตั้งต้น · เงินสดขาย · เงินสดที่ควรมี\nถ้ายังไม่เปิดกะ จะมีปุ่ม “เปิดกะ” ให้กดได้ทันที · ด้านล่างเป็นพนักงานยอดขายสูงสุด 5 คนในช่วงที่เลือก", "With a shift open: opening time · opening cash · cash sales · expected cash.\nWithout one, an “Open shift” button appears · below are the top 5 sellers for the period.", "开班中：开班时间 · 备用金 · 现金销售 · 应有现金。\n未开班时会出现「开班」按钮 · 下方是所选时段业绩前 5 名员工。"],
        tip: ["ยังไม่เปิดกะแต่จะเริ่มขาย ให้กด “เปิดกะ” ตรงนี้ได้เลย — ขายโดยไม่เปิดกะ ตอนปิดวันจะกระทบยอดเงินสดไม่ได้", "Selling without an open shift? Tap “Open shift” here first — without a shift the cash can't be reconciled at day end.", "未开班就要销售？先在此点「开班」——没有班次，日结时现金无法对账。"],
      },
      {
        target: "posx-dash-quick",
        title: ["ทางลัด", "Shortcuts", "快捷入口"],
        body: ["ปุ่มไป “ขาย” · “กะ” · “คืนสินค้า” ได้ในคลิกเดียว", "One-tap buttons to Sell · Shift · Returns.", "一键前往「销售」·「班次」·「退货」。"],
        tip: ["ปุ่มเหล่านี้พาไปหน้าเดียวกับเมนูบนแถบด้านบน ใช้ตอนรีบ เช่น ลูกค้ามาคืนของระหว่างที่เปิดแดชบอร์ดอยู่", "These go to the same pages as the top-bar menu — handy when a customer walks in mid-check, e.g. for a return.", "与顶部菜单相同的页面，适合查看仪表板时顾客突然来退货等情况。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• เลือกช่วงเวลา → อ่านตัวเลขหลัก → ดู % เทียบช่วงก่อน\n• รายชั่วโมงใช้จัดคน · ช่องทางชำระใช้เตรียมกระทบยอด\n• ของใกล้หมด → ขอโอนก่อนขาด\n• การ์ด “รายการล่าสุด” แสดงบิลล่าสุดแบบเรียลไทม์ บิลยกเลิกมีป้ายแดง", "• Pick a period → read the key numbers → check the % change\n• Hourly for staffing · payment mix for reconciliation\n• Low stock → request a transfer early\n• “Live activity” lists the latest bills; voided bills get a red tag", "• 选时段 → 看关键指标 → 看环比 %\n• 小时图用于排班 · 付款构成用于对账\n• 库存偏低 → 提前申请调拨\n•「实时动态」列出最新单据，作废单有红色标签"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 3) งานของฉัน (หน้าร้าน)
  // ------------------------------------------------------------------
  {
    id: "posx-work",
    group: "pos",
    title: ["งานของฉัน: ปฏิทินขายและงานที่ได้รับมอบหมาย", "My work: sales calendar and assigned tasks", "我的工作：销售日历与分派任务"],
    summary: ["ดูยอดขายตามสิทธิ์ของคุณ ติดตามงานที่ต้องทำ สร้างงานและส่งต่อให้เพื่อนร่วมงาน", "See sales within your access, follow your tasks, create tasks and hand them off", "查看权限内的销售、跟进待办、创建并转交任务"],
    pages: ["/pos/work"],
    start: "/pos/work",
    minutes: 3,
    perm: "work.view",
    steps: [
      {
        title: ["พื้นที่ทำงานของคุณ", "Your workspace", "您的工作区"],
        body: ["เมนู “งานของฉัน” บนแถบด้านบนรวม 2 อย่าง: ยอดขายที่คุณมีสิทธิ์เห็น และงานที่ต้องทำ (ที่หัวหน้ามอบหมาย หรือที่ระบบสร้างให้อัตโนมัติ)\nไอคอนกระดิ่งบนแถบด้านบนจะแจ้งเมื่อมีงานใหม่", "“My work” in the top bar combines the sales you're allowed to see and the tasks you need to do (assigned by a supervisor or created automatically).\nThe bell icon in the top bar notifies you of new tasks.", "顶部「我的工作」汇总两部分：您有权查看的销售，以及待办任务（主管分派或系统自动生成）。\n顶部铃铛图标会提示新任务。"],
      },
      {
        target: "ops-work-tabs",
        title: ["4 แท็บ", "Four tabs", "四个标签页"],
        body: ["ปฏิทินขาย (เปิดมาเป็นหน้านี้) · ภาพรวม (สรุปงานวันนี้) · รายการงาน (แบบรายการหรือบอร์ด) · ปฏิทินงาน (ดูงานตามวันครบกำหนด)", "Sales calendar (default) · Overview (today's tasks) · Task list (list or board) · Task calendar (by due date).", "销售日历（默认）· 概览（今日任务）· 任务列表（列表或看板）· 任务日历（按到期日）。"],
        tip: ["จะดูกล่องสรุปงานในขั้นถัดไป ให้กดแท็บ “ภาพรวม” ก่อน · อยากเห็นงานเรียงตามวันครบกำหนด กด “ปฏิทินงาน”", "To see the summary boxes in the next step, tap “Overview” first · to see tasks by due date, tap “Task calendar”.", "下一步要看任务汇总，请先点「概览」· 想按到期日查看任务，点「任务日历」。"],
      },
      {
        title: ["ปฏิทินขาย = ยอดตามสิทธิ์ของคุณ", "Sales calendar = sales within your access", "销售日历 = 权限内的销售"],
        body: ["พนักงานขายเห็นเฉพาะ “ยอดของฉัน” ส่วนหัวหน้าเห็นตามสาขา/แบรนด์ที่ดูแล เลือกช่วงวันที่-เวลา และค้นสินค้า/SKU/เลขบิลได้\nยอดขาย = บิลที่ปิดแล้วรวม VAT · จำนวนบิลไม่รวมบิลยกเลิก/คืนเต็ม · จำนวนชิ้นรวมของแถม", "Sales staff see only “My sales”; supervisors see the branches/brands they manage. Choose a date-time range and search product/SKU/bill no.\nSales = closed bills incl. VAT · bill count excludes voided/fully returned · units include gifts.", "销售员只看到「我的业绩」，主管可看负责的门店/品牌。可选日期时间范围并搜索商品/SKU/单号。\n销售额=已结单据含增值税 · 单数不含作废/全额退货 · 件数含赠品。"],
        tip: ["บิล “ขายก่อน รอปิดบิล” แสดงแยก ยังไม่นับในยอดขายจนกว่าจะปิดบิล", "“Sell now, close later” bills are shown separately and don't count until closed.", "「先售待结单」单据单独显示，结单前不计入销售额。"],
      },
      {
        target: "ops-work-kpis",
        title: ["กล่องสรุปงาน (แท็บอื่นนอกจากปฏิทินขาย)", "Task summary boxes (non-sales tabs)", "任务汇总（销售日历以外的标签）"],
        body: ["งานที่ยังเปิด · เกินกำหนด · ครบกำหนดวันนี้ · เสร็จแล้ววันนี้ — กดกล่องเพื่อกระโดดไปดูรายการนั้นทันที\nกล่อง “เกินกำหนด” มีกรอบแดงเมื่อมีงานค้าง ให้ตามงานพวกนี้ก่อน", "Open · Overdue · Due today · Done today — tap a box to jump to that list.\nThe “Overdue” box gets a red ring when tasks are late; handle those first.", "未完成 · 已逾期 · 今日到期 · 今日已完成 — 点击即可跳到对应列表。\n有逾期任务时「已逾期」带红框，应优先处理。"],
        tip: ["ถ้ายังไม่เห็นกล่องนี้ ให้กดแท็บ “ภาพรวม” ก่อน", "If you don't see these boxes, tap the “Overview” tab first.", "若看不到这些方框，请先点「概览」标签。"],
      },
      {
        target: "ops-work-scope",
        title: ["ดูงานของใคร", "Whose tasks", "查看谁的任务"],
        body: ["ของฉัน = งานที่มอบให้คุณ · ส่งต่อโดยฉัน = งานที่คุณมอบให้คนอื่น · ทีมที่ดูแล = งานของทีม (เห็นเฉพาะหัวหน้า)\nข้าง ๆ เลือกสาขาของงาน และปุ่มโหลดใหม่ได้", "Mine = assigned to you · Assigned by me = tasks you gave others · My team = team tasks (supervisors only).\nNext to it: task branch filter and a reload button.", "我的 = 分派给您的 · 我分派的 = 您交给他人的 · 我管理的团队 = 团队任务（仅主管）。\n旁边可选任务门店并重新加载。"],
        tip: ["มอบงานให้เพื่อนแล้วอยากตามว่าเสร็จหรือยัง ใช้ “ส่งต่อโดยฉัน” · ไม่เห็นงานที่คาดไว้ ให้ตั้งสาขาเป็น “ทุกสาขาที่มีสิทธิ์” แล้วกดโหลดใหม่", "Gave a task to a colleague and want to chase it? Use “Assigned by me” · missing a task? Set the branch to “All permitted branches” and reload.", "交给同事的任务想跟进，用「我分派的」· 找不到任务时把门店设为「所有有权限的门店」再重新加载。"],
      },
      {
        target: "ops-work-new",
        action: "click",
        title: ["สร้างงาน", "New task", "新建任务"],
        body: ["กด “สร้างงาน” หน้าต่าง “สร้างงานใหม่” จะเปิดขึ้น ขั้นต่อไปจะพาไล่กรอกทีละช่อง\nโหมดพาทำ: กรอกได้ทุกช่องและกดบันทึกได้ ระบบจำลองให้ ไม่สร้างงานจริง", "Tap “New task” to open the “New task” window; the next steps walk you through each field.\nPractice mode: fill everything and even save — it's simulated, no real task is created.", "点「新建任务」打开「新建任务」窗口，接下来逐项填写。\n练习模式：可填写全部并保存——仅模拟，不会真正创建任务。"],
        tip: ["เขียนรายละเอียดให้คนรับงานต่อเข้าใจได้เองโดยไม่ต้องถามซ้ำ · ปุ่มนี้อยู่ทุกแท็บ รวมถึงปฏิทินขาย", "Write details so the next person can act without asking · this button is on every tab, including the sales calendar.", "详情要写到接手人无需再问 · 此按钮在每个标签页都有，包括销售日历。"],
      },
      {
        target: "ops-task-title",
        action: "input",
        expect: { minLength: 5, example: ["โทรนัดลูกค้ารับเครื่อง MOVA-Z200", "Call customer to collect MOVA-Z200", "致电客户领取 MOVA-Z200"] },
        title: ["① ชื่องาน", "① Title", "① 任务名称"],
        body: ["ลองพิมพ์ชื่องานสั้น ๆ ว่าต้องทำอะไร (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nชื่องานเป็นช่องบังคับ ถ้าว่าง ปุ่มบันทึกจะกดไม่ได้ ยาวได้ไม่เกิน 200 ตัวอักษร", "Try typing a short title saying what must be done (optional — press Next and we'll fill a sample).\nThe title is required; Save stays disabled while it's empty. Max 200 characters.", "试着输入简短的任务名称（非必填——点下一步自动填入示例）。\n任务名称必填，为空时无法保存，最多 200 字。"],
        tip: ["ขึ้นต้นด้วยคำกริยา เช่น โทร / ตรวจ / ส่ง / นับ และใส่ชื่อสินค้าหรือเลขบิล จะค้นเจอง่ายและรู้ทันทีว่าต้องทำอะไร", "Start with a verb (call / check / send / count) and include the product or bill no. — easy to search and instantly clear.", "以动词开头（致电/检查/发送/盘点）并写上商品或单号，便于搜索、一目了然。"],
      },
      {
        target: "ops-task-desc",
        action: "input",
        expect: { minLength: 10, example: ["ลูกค้า สมชาย ใจดี 0812345678 จ่ายครบแล้ว รอของเข้า — โทรนัดวันรับ แล้วบันทึกวันนัดในบิล", "Customer Somchai Jaidee 0812345678 has paid in full, waiting for stock — call to book a pickup day and note it on the bill.", "客户 Somchai Jaidee 0812345678 已全额付款，等待到货——致电约定取货日并记在单据上。"] },
        title: ["② รายละเอียด", "② Details", "② 详情"],
        body: ["ลองเขียนรายละเอียด: บริบท · สิ่งที่ยังขาด · ผลลัพธ์ที่ต้องการ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nช่องนี้ไม่บังคับ แต่งานที่ไม่มีรายละเอียด คนรับมักต้องย้อนมาถาม", "Try writing the details: context · what's missing · expected result (optional — press Next for a sample).\nNot required, but tasks without details usually bounce back with questions.", "试着填写详情：背景 · 缺什么 · 期望结果（非必填——点下一步填入示例）。\n此栏非必填，但没有详情的任务常被退回询问。"],
        tip: ["ใส่เลขบิล เบอร์ลูกค้า และกำหนดที่ลูกค้ารออยู่ — คนรับงานจะทำต่อได้ทันทีโดยไม่ต้องเปิดระบบอื่นหา", "Include the bill no., customer phone and any deadline the customer is waiting on — the assignee can act without hunting elsewhere.", "写上单号、客户电话和客户等待的期限——接手人无需到其他系统查找即可执行。"],
      },
      {
        target: "ops-task-assign",
        title: ["③ สาขาและผู้รับผิดชอบ", "③ Branch and assignee", "③ 门店与负责人"],
        body: ["เลือกสาขาของงาน แล้วเลือกผู้รับผิดชอบจากรายชื่อ (คนที่มีคำว่า “หัวหน้า” ต่อท้ายคือระดับหัวหน้า)\nต้องเลือกผู้รับผิดชอบก่อน ปุ่มบันทึกถึงจะกดได้", "Choose the task's branch, then the assignee from the list (names ending in “lead” are supervisors).\nSave stays disabled until an assignee is chosen.", "选择任务门店，再从名单选负责人（名字后带「主管」的是主管级）。\n未选负责人时无法保存。"],
        tip: ["สาขาเลือกได้ตอนสร้างเท่านั้น บันทึกแล้วเปลี่ยนสาขาไม่ได้ — ถ้าเลือกผิดต้องสร้างงานใหม่ · มอบให้ตัวเองก็ได้ ใช้เป็นรายการเตือนความจำ", "The branch can only be set when creating — it's locked after saving, so a wrong branch means a new task · you can assign yourself, as a reminder.", "门店只能在创建时选择，保存后不可更改——选错需重建 · 也可分派给自己当提醒。"],
      },
      {
        target: "ops-task-status",
        title: ["④ สถานะและความสำคัญ", "④ Status and priority", "④ 状态与优先级"],
        body: ["งานใหม่เริ่มที่สถานะ “รอทำ” เสมอ (ช่องสถานะเปลี่ยนได้หลังบันทึกแล้ว) · เลือกความสำคัญให้ตรงความเร่งด่วนจริง", "New tasks always start as “To do” (status can be changed after saving) · set the priority to the real urgency.", "新任务一律从「待办」开始（保存后才可改状态）· 按实际紧急程度选择优先级。"],
        tip: ["อย่าตั้ง “เร่งด่วน” ทุกงาน — ถ้าทุกอย่างด่วน ทีมจะแยกไม่ออกว่าอะไรต้องทำก่อน", "Don't mark everything urgent — if all is urgent, nobody knows what comes first.", "不要每项都设为紧急——全都紧急，团队就分不清先后。"],
      },
      {
        target: "ops-task-due",
        title: ["⑤ กำหนดเสร็จ", "⑤ Due date", "⑤ 截止时间"],
        body: ["กดเลือกวันและเวลาที่ต้องเสร็จจากปฏิทิน งานที่เลยเวลานี้จะไปอยู่ในกล่อง “เกินกำหนด”", "Pick the due date and time from the calendar; tasks past it move into the “Overdue” box.", "从日历选择截止日期和时间，超过后任务会进入「已逾期」。"],
        tip: ["ใส่เวลาที่ “ต้องเสร็จจริง” เช่น ก่อนลูกค้ามารับ 1 ชั่วโมง ไม่ใช่เวลาที่สะดวกเริ่มทำ", "Use when it truly must be done — e.g. an hour before the customer arrives — not when it's convenient to start.", "填写「必须完成」的时间，如客户到店前 1 小时，而不是方便开始的时间。"],
      },
      {
        target: "ops-task-note",
        action: "input",
        expect: { minLength: 5, example: ["ลูกค้าสะดวกรับเสาร์นี้หลัง 17:00", "Customer prefers pickup this Saturday after 17:00", "客户方便本周六 17:00 后取货"] },
        title: ["⑥ ข้อความอัปเดต / เหตุผลส่งต่อ", "⑥ Update note / hand-off reason", "⑥ 更新说明 / 转派原因"],
        body: ["ลองพิมพ์สิ่งที่คนรับงานต่อควรรู้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nข้อความนี้ลงในประวัติของงาน ใช้ทุกครั้งที่อัปเดตหรือส่งต่อ", "Try typing what the next person should know (optional — press Next for a sample).\nIt goes into the task history; use it every time you update or hand off.", "试着输入接手人需要知道的事（非必填——点下一步填入示例）。\n内容会记入任务历史，每次更新或转派都应填写。"],
        tip: ["เขียนสิ่งที่ทำไปแล้ว + สิ่งที่ยังค้าง เช่น “โทรแล้ว 2 ครั้งไม่รับ ฝากโทรอีกรอบหลัง 5 โมง”", "Write what's done + what's left, e.g. “called twice, no answer — please try again after 5 pm”.", "写明已做与待做，如「已打两次未接，请 5 点后再打」。"],
      },
      {
        target: "ops-task-save",
        action: "click",
        title: ["⑦ บันทึกงาน", "⑦ Save the task", "⑦ 保存任务"],
        body: ["กด “บันทึก” งานจะไปขึ้นในรายการของผู้รับผิดชอบ และกระดิ่งของเขาจะแจ้งเตือน\nโหมดพาทำ: กดได้เลย ระบบจำลองให้ดูเท่านั้น ไม่สร้างงานจริง (กด “ยกเลิก” เพื่อปิดหน้าต่าง)", "Tap “Save”: the task appears in the assignee's list and their bell notifies them.\nPractice mode: go ahead — it's only simulated, no real task is created (tap “Cancel” to close the window).", "点「保存」后任务出现在负责人列表中，并通过铃铛提醒对方。\n练习模式：可直接点——仅模拟，不会真正创建（点「取消」关闭窗口）。"],
        tip: ["ปุ่มบันทึกจางอยู่ = ยังขาดชื่องานหรือผู้รับผิดชอบ", "Save greyed out = the title or assignee is still missing.", "保存按钮变灰 = 还缺任务名称或负责人。"],
      },
      {
        title: ["อัปเดตและส่งต่องาน", "Update and hand off", "更新与转交"],
        body: ["กดชื่องานเพื่อเปิด เปลี่ยนสถานะ (รอทำ → กำลังทำ → ติดขัด → เสร็จ) เปลี่ยนผู้รับผิดชอบ และเขียน “ข้อความอัปเดต / เหตุผลส่งต่อ”\nกดหมุดเพื่อปักงานสำคัญไว้บนสุด", "Tap a task to open it: change status (to do → in progress → blocked → done), change the assignee and write an “update / hand-off reason”.\nUse the pin to keep important tasks at the top.", "点任务名打开：修改状态（待办 → 进行中 → 受阻 → 完成）、更换负责人并填写「更新说明 / 转交原因」。\n点图钉可将重要任务置顶。"],
        tip: ["งานที่ระบบสร้างเอง (ป้าย “บิลรอปิด”, “บิล → JST”, “ใบโอน ↔ JST”) จะปิดเองเมื่อรายการต้นทางเสร็จ ไม่ต้องกดเสร็จเอง", "System tasks (tags “Pending bill”, “Bill → JST”, “Transfer ↔ JST”) close themselves when the source is resolved.", "系统自动生成的任务（标签「待结单据」「单据 → JST」「调拨单 ↔ JST」）在来源处理完后自动关闭。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• ปฏิทินขาย = ยอดที่คุณมีสิทธิ์เห็น ตัวเลขตรงกับหน้ารายงาน\n• ตามงาน “เกินกำหนด” ก่อน\n• สร้างงาน/ส่งต่อพร้อมเหตุผลทุกครั้ง\n• งานจากระบบปิดเองตามรายการต้นทาง", "• Sales calendar = sales you may see, matching the reports\n• Handle “Overdue” first\n• Always give a reason when creating/handing off\n• System tasks close with their source", "• 销售日历 = 您有权查看的销售，与报表一致\n• 优先处理「已逾期」\n• 创建/转交务必写明原因\n• 系统任务随来源自动关闭"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 4) ขายก่อน รอปิดบิล (หน้าร้าน)
  // ------------------------------------------------------------------
  {
    id: "posx-deferred",
    group: "sales",
    title: ["ขายก่อน รอเติมข้อมูล แล้วปิดบิลภายหลัง", "Sell now, complete details, close the bill later", "先售后补资料再结单"],
    summary: ["ใช้เมื่อขายจริงแล้วแต่ข้อมูลยังไม่ครบ (SN ยังไม่เข้าระบบ/รอราคา) → เก็บเงินและหลักฐานไว้ → เติม SN แล้วปิดบิล", "For real sales with incomplete data (SN not in system / price pending) → keep payment and evidence → add SN and close the bill", "已实际销售但资料不全（SN 未入系统/待定价）→ 保存收款与凭证 → 补 SN 后结单"],
    pages: ["/pos/deferred-sales", "/pos/holds"],
    start: "/pos/holds",
    minutes: 4,
    perm: "pos.sell",
    steps: [
      {
        title: ["เมื่อไรต้องใช้ “ขายก่อน”", "When to use “Sell now”", "何时使用「先售」"],
        body: ["ลูกค้ารับของและจ่ายเงินไปแล้ว แต่ปิดบิลปกติไม่ได้ เช่น SN ยังไม่เข้าระบบ หรือรอยืนยันราคา\nระบบจะเก็บยอดเงินที่รับและเหตุผลไว้ที่เซิร์ฟเวอร์ (ยังไม่ใช่บิลขายที่ปิดสมบูรณ์) แล้วค่อยกลับมาเติมข้อมูลและปิดบิล", "The customer has paid and taken the goods, but a normal bill can't be closed — e.g. the SN isn't in the system or the price is pending.\nPayments and the reason are kept on the server (not yet a completed bill); you come back later to complete and close it.", "顾客已付款取货，但无法正常结单，例如 SN 未入系统或价格待确认。\n收款与原因保存在服务器（尚非完整结单），之后再补资料并结单。"],
        tip: ["ใช้ได้เฉพาะระบบจริง · ไม่รองรับแต้ม คูปอง ของแถม โปรรายสินค้า และงานติดฟิล์ม", "Live mode only · points, coupons, gifts, item promotions and film jobs aren't supported.", "仅正式系统可用 · 不支持积分、优惠券、赠品、单品促销和贴膜工单。"],
      },
      {
        path: "/pos/sell",
        target: "pos-later-options",
        title: ["เปิดโหมดที่หน้าขาย", "Turn it on at the sell screen", "在销售页开启"],
        body: ["เหนือแถวนี้มีช่องติ๊ก “ขายก่อน · รอเติม SN / ข้อมูล แล้วปิดบิลภายหลัง” ติ๊กแล้วปุ่มชำระจะเปลี่ยนเป็น “ขายก่อน / บันทึกรอปิดบิล”\nในหน้าต่างที่ขึ้นมา: ใส่วันเวลาขายจริง ราคาขายจริงต่อชิ้น ติ๊กว่าส่งมอบแล้วหรือยัง และกรอกเหตุผล (บังคับ) แล้วกด “บันทึก / รับชำระ” หรือ “เก็บไว้ก่อน”", "Just above this row is the checkbox “Sell now · add SN / details and close the bill later”. Tick it and the pay button becomes “Sell now / save pending bill”.\nIn the dialog: enter the actual sale date/time and actual unit prices, tick whether goods were handed over, write the reason (required), then “Save / Take payment” or “Save for later”.", "此行上方有勾选框「先售 · 稍后补充 SN/资料再结单」，勾选后收款按钮变为「先售 / 保存待结单」。\n弹窗中填写实际销售时间、实际单价，勾选是否已交付，填写原因（必填），再点「保存 / 收款」或「先保存」。"],
        tip: ["ระหว่างรอปิดบิล ระบบกันสต๊อกขายไว้ให้ ส่วนยอด On Hand จะตัดตอนปิดบิลสำเร็จ", "While pending, sellable stock is reserved; On Hand is deducted when the bill closes.", "待结单期间会预留可售库存，On Hand 在结单成功后扣减。"],
      },
      {
        path: "/pos/holds",
        target: "ops-def-kpis",
        title: ["ดูรายการรอปิดบิล", "See pending bills", "查看待结单据"],
        body: ["ที่หน้า “พักบิล” เลือก “ขายก่อน · รอปิดบิล” (ระบบจริงเปิดมุมมองนี้ให้ก่อน)\nกล่องสรุป: รอปิดบิล · รับเงินแล้ว รอลงบิล · ค้างเกิน 24 ชั่วโมง — รายการค้างนานควรรีบปิด", "On the “Held orders” page choose “Sell now · close later” (live mode opens it by default).\nSummary: awaiting close · paid, not yet billed · over 24 hours — close old items quickly.", "在「挂单」页选择「先售 · 待结单」（正式系统默认显示）。\n汇总：待结单 · 已收款待入单 · 超过 24 小时 — 拖久的应尽快结单。"],
        tip: ["เริ่มทุกเช้าที่กล่อง “ค้างเกิน 24 ชั่วโมง” — ยิ่งค้างนาน ยิ่งตาม SN และหลักฐานยาก", "Start each morning with “Over 24 hours” — the longer it waits, the harder SNs and evidence are to chase.", "每天早上先看「超过 24 小时」——拖得越久，SN 与凭证越难追。"],
      },
      {
        target: "ops-def-tools",
        action: "input",
        expect: { minLength: 2, example: ["MOVA", "MOVA", "MOVA"] },
        title: ["ค้นหาและดูประวัติ", "Search and history", "搜索与历史"],
        body: ["ลองพิมพ์ SKU ชื่อลูกค้า เหตุผล หรือเลขรายการในช่องค้นหา (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) การ์ดด้านล่างจะกรองตาม\n“ดูประวัติที่ปิดแล้ว” = ดูรายการที่ปิดบิล/ยกเลิกไปแล้ว · “โหลดใหม่” = ดึงล่าสุด · ข้อมูลอยู่บนเซิร์ฟเวอร์ เปิดต่อจากเครื่องอื่นในสาขาได้", "Try typing a SKU, customer, reason or ID in the search box (optional — press Next for a sample); the cards below filter.\n“View closed history” = closed/cancelled items · “Reload” = latest · data lives on the server, so any device in the branch can continue.", "试着在搜索框输入 SKU、客户、原因或编号（非必填——点下一步填入示例），下方卡片随之筛选。\n「查看已结历史」= 已结单/已取消 ·「重新加载」= 获取最新 · 数据在服务器上，本门店任一设备都可继续。"],
        tip: ["ลูกค้าโทรมาถาม ใช้ชื่อหรือเบอร์ค้นเร็วที่สุด · เพื่อนอีกเครื่องเพิ่งปิดบิล แต่ยังเห็นอยู่ ให้กด “โหลดใหม่”", "When a customer calls, searching by name is fastest · a colleague just closed it on another device but you still see it? Tap “Reload”.", "顾客来电时用姓名搜索最快 · 同事在另一台设备刚结单但您仍看到？点「重新加载」。"],
      },
      {
        target: "ops-def-card",
        action: "click",
        title: ["เปิดรายการ", "Open an item", "打开项目"],
        body: ["การ์ดแสดงเลข PEND-…, ลูกค้า, วันขายจริง, ยอดขาย กับยอดที่รับแล้ว และป้ายสิ่งที่ยังขาด กดการ์ดเพื่อเปิดรายละเอียด", "Each card shows PEND-…, customer, actual sale date, total vs received and tags for what's missing. Tap a card to open it.", "卡片显示 PEND-… 编号、客户、实际销售时间、销售额与已收金额，以及缺失项标签。点卡片打开详情。"],
        tip: ["เปิดรายการที่เก่าที่สุดก่อน และดูป้ายสิ่งที่ยังขาดบนการ์ด จะได้เตรียม SN หรือหลักฐานให้พร้อมก่อนเปิด", "Open the oldest first, and read the “missing” tags on the card so you have the SN or evidence ready.", "先打开最旧的，并看卡片上的缺失标签，提前准备好 SN 或凭证。"],
      },
      {
        target: "ops-def-summary",
        title: ["ตรวจข้อมูลรายการ", "Check the item", "核对项目"],
        body: ["ดูวันขายจริงกับวันบันทึกเข้าระบบ เหตุผล สถานะส่งมอบ และยอดขายเทียบยอดที่รับแล้ว\nวันขายจริงถูกเก็บแยกจากวันปิดบิล ยอดจึงไปตกวันที่ขายจริง", "Check the actual sale vs recorded time, reason, delivery status and total vs received.\nThe actual sale date is kept separately from the close date, so sales land on the real day.", "核对实际销售与录入时间、原因、交付状态，以及销售额与已收金额。\n实际销售日期与结单日期分开保存，业绩计入真实销售日。"],
        tip: ["ยอดที่รับแล้วต้องเท่ายอดขายพอดี ปุ่ม “ตรวจและปิดบิล” ถึงจะกดได้ — ดูตรงนี้ก่อนว่ายังขาดอยู่เท่าไร", "Received must equal the sale total exactly before “Verify & close bill” is enabled — check here how much is still missing.", "已收金额须与销售额完全相等，「核对并结单」才可点——先在此确认还差多少。"],
      },
      {
        target: "ops-def-items",
        action: "input",
        expect: { minLength: 5, example: ["MVZ200TH24A00123", "MVZ200TH24A00123", "MVZ200TH24A00123"] },
        title: ["เติม SN ที่ส่งมอบจริง", "Enter the delivered SNs", "填写实际交付的 SN"],
        body: ["ใต้แต่ละสินค้า มีช่อง “SN ที่ส่งมอบจริง” ลองพิมพ์ SN ตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) หนึ่งเลขต่อบรรทัด\nของจริง: สแกนจากกล่อง/ตัวเครื่องที่ลูกค้าได้ไป แล้วกด “บันทึกข้อมูล” เพื่อเก็บไว้ก่อนได้", "Under each item is “Delivered SN”. Try typing a sample SN (optional — press Next and we'll fill one), one per line.\nFor real: scan from the box/device the customer received, then “Save” to keep progress.", "每个商品下有「实际交付 SN」栏，试着输入示例 SN（非必填——点下一步自动填入），每行一个。\n正式操作：扫描顾客拿走的包装/机身 SN，可先点「保存资料」。"],
        tip: ["ใส่ SN ให้ครบตามจำนวนชิ้นของบรรทัดนั้น และต้องเป็นเครื่องที่ส่งให้ลูกค้าจริง ไม่ใช่เครื่องบนชั้น · ช่องนี้แก้ได้เฉพาะรายการที่ยังรอปิดบิล", "Enter one SN per unit on that line, and it must be the unit actually given — not one from the shelf · editable only while the item is still pending.", "按该行件数填齐 SN，且必须是实际交付给顾客的那台，而非货架上的 · 仅待结单状态可编辑。"],
      },
      {
        target: "ops-def-delivered",
        action: "click",
        title: ["ยืนยันว่าส่งมอบแล้ว", "Confirm delivery", "确认已交付"],
        body: ["ติ๊ก “ยืนยันว่าส่งมอบสินค้าแล้ว” เมื่อของอยู่ในมือลูกค้าแล้ว — เป็นเงื่อนไขหนึ่งของการปิดบิล\nถ้าติ๊กไว้ตั้งแต่ตอนขาย ช่องนี้จะติ๊กค้างและแก้ไม่ได้", "Tick “Confirm goods delivered” once the goods are with the customer — it's one of the conditions to close.\nIf it was ticked at the sale, it stays ticked and locked.", "商品交到顾客手中后勾选「确认已交付商品」——这是结单条件之一。\n若销售时已勾选，此处保持勾选且不可修改。"],
        tip: ["ของยังอยู่ที่ร้าน (ลูกค้ายังไม่รับ) ห้ามติ๊ก — ใช้คู่มือ “รอลูกค้ามารับของ” แทน", "Goods still in store (not collected)? Don't tick — use the “Customer pickups” guide instead.", "商品仍在店内（顾客未取）不要勾选——请改用「待客户取货」流程。"],
      },
      {
        target: "ops-def-pay",
        title: ["รับชำระส่วนที่ยังขาด", "Collect any balance", "收取差额"],
        body: ["ถ้ายังรับเงินไม่ครบ กด “รับชำระเพิ่ม” · ถ้าครบแล้วจะขึ้น “รับชำระครบแล้ว”\nติ๊ก “ยืนยันว่าส่งมอบสินค้าแล้ว” เมื่อของถึงมือลูกค้า", "If not fully paid, tap “Take more payment”; when complete it shows “Fully paid”.\nTick “Confirm goods delivered” once the customer has the goods.", "未收齐时点「追加收款」；收齐后显示「已全额收款」。\n商品交到顾客手中后勾选「确认已交付商品」。"],
        tip: ["ระบบเก็บเลขอ้างอิงการรับเงินเดิมไว้ ห้ามเก็บเงินซ้ำ", "Original payment references are kept — never collect twice.", "系统保留原收款参考号，切勿重复收款。"],
      },
      {
        target: "ops-def-close",
        action: "click",
        title: ["ตรวจและปิดบิล", "Verify & close the bill", "核对并结单"],
        body: ["ปุ่ม “ตรวจและปิดบิล” กดได้เมื่อยืนยันส่งมอบแล้วและรับเงินครบ ระบบจะตรวจสินค้าเปิดขาย ราคา สต๊อก และ SN จริง แล้วออกเป็นบิลขาย\nการปิดบิลไม่เรียกเก็บเงินใหม่ · โหมดพาทำ: กดได้ ระบบจำลองให้ดู ไม่ออกบิลจริง", "“Verify & close bill” is enabled once delivery is confirmed and payment is complete. The system checks product status, price, stock and real SNs, then issues the bill.\nClosing doesn't charge again · Practice mode: you can tap it — simulated, no real bill.", "确认交付且收齐款后才能点「核对并结单」。系统核对商品启用、价格、库存和真实 SN，然后生成销售单。\n结单不会重新收款 · 练习模式：可点击——仅模拟，不生成真实单据。"],
        tip: ["ราคาขายจริงต่างจากราคากลาง ต้องให้หัวหน้าที่มีสิทธิ์แก้ราคาเป็นคนปิดบิล · ถ้าขึ้นข้อความว่า SN ไม่ผ่าน ให้ตรวจเลขที่พิมพ์ (O กับ 0, I กับ 1) ก่อนแจ้งหัวหน้า", "If the actual price differs from the list price, a supervisor with price-override permission must close it · if an SN is rejected, check typos (O vs 0, I vs 1) before escalating.", "实际售价与标准价不同时须由有改价权限的主管结单 · 若 SN 未通过，先检查输入（O 与 0、I 与 1）再上报。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• ติ๊ก “ขายก่อน” ที่หน้าขาย → กรอกเหตุผล → รับชำระ\n• พักบิล → ขายก่อน · รอปิดบิล → เติม SN → ยืนยันส่งมอบ → ตรวจและปิดบิล\n• ยกเลิกได้เฉพาะรายการที่ยังไม่รับเงินและยังไม่ส่งของ (ต้องใส่เหตุผล)\n• ส่งต่อให้เพื่อนทำต่อได้ด้วยปุ่ม “ส่งต่อ”", "• Tick “Sell now” at the sell screen → reason → take payment\n• Held orders → Sell now · close later → add SN → confirm delivery → verify & close\n• Cancel only if unpaid and not delivered (reason required)\n• Use “Hand off” to pass it to a colleague", "• 销售页勾选「先售」→ 填原因 → 收款\n• 挂单 → 先售 · 待结单 → 补 SN → 确认交付 → 核对并结单\n• 仅未收款且未发货时可取消（须填原因）\n• 可用「转交」交给同事继续"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 5) รอลูกค้ารับของ
  // ------------------------------------------------------------------
  {
    id: "posx-pickups",
    group: "pos",
    title: ["รอลูกค้ามารับของ (จ่ายเต็มแล้ว มารับทีหลัง)", "Customer pickups (paid in full, collect later)", "待客户取货（已全额付款，稍后取货）"],
    summary: ["ตั้งบิลเป็นรอรับ (ตอนขายหรือจากเลขบิล) → ติดตามวันนัด → ตรวจตัวตน → สแกน SN ให้ตรง → บันทึกชื่อผู้รับ → ส่งมอบ (ครั้งเดียวหรือหลายครั้ง)", "Set a bill for pickup (at sale or by bill no.) → track due dates → check identity → scan matching SNs → record receiver → hand over (once or in parts)", "设为待取（销售时或按单号）→ 跟进约定日期 → 核对身份 → 扫对 SN → 记录取货人 → 交付（一次或分次）"],
    pages: ["/pos/pickups"],
    start: "/pos/pickups",
    minutes: 6,
    perm: "pos.sell",
    steps: [
      {
        target: "posx-pickup-policy",
        title: ["นโยบาย: ไม่รับมัดจำ", "Policy: no deposits", "政策：不收定金"],
        body: ["ลูกค้าต้องจ่ายเต็มจำนวนและออกบิลก่อน แล้วค่อยมารับของ — ร้านไม่รับมัดจำ\nของที่รอรับเป็นของลูกค้าแล้ว (ตัดสต๊อกตอนขาย) ให้แยกเก็บพร้อมติดเลขบิล ห้ามหยิบไปขายซ้ำ และไม่ต้องนับในรอบตรวจนับ", "The customer pays in full and the bill is issued first; goods are collected later — no deposits.\nGoods awaiting pickup already belong to the customer (stock deducted at sale): store them apart labelled with the bill no., never resell, and exclude them from counts.", "顾客须先全额付款并出单，之后再来取货——不收定金。\n待取商品已属于顾客（销售时已扣库存）：贴上单号单独存放，不得再售，盘点时不计入。"],
        tip: ["เมนูนี้ใช้กับระบบจริงเท่านั้น (ข้อมูลอยู่ที่เซิร์ฟเวอร์กลาง ทุกเครื่องในสาขาเห็นรายการเดียวกัน)", "Live mode only (data on the central server, so every device in the branch sees the same list).", "仅正式系统可用（数据在中央服务器，门店所有设备看到同一列表）。"],
      },
      {
        path: "/pos/sell",
        target: "pos-later-options",
        title: ["วิธีที่ 1: ตั้งรอรับตั้งแต่ตอนขาย", "Way 1: set it while selling", "方式一：销售时设置"],
        body: ["ก่อนกดรับเงิน ติ๊ก “ลูกค้ามารับของภายหลัง” จะมีช่องวันที่ขึ้นมาให้เลือกวันนัดรับ (ไม่บังคับ เลือกย้อนหลังไม่ได้)\nจากนั้นรับเงินตามปกติ บิลนี้จะไปอยู่ในหน้า “รอรับของ” อัตโนมัติ", "Before taking payment, tick “Customer picks up later”; a date box appears for the pickup date (optional, no past dates).\nThen take payment as usual — the bill appears under “Pickups” automatically.", "收款前勾选「顾客稍后取货」，会出现日期框可选约定取货日（可选，不能选过去日期）。\n然后照常收款，该单据会自动出现在「待取货」页。"],
        tip: ["ถ้าติ๊ก “ขายก่อน · รอเติม SN” อยู่ ช่องมารับทีหลังจะกดไม่ได้ — สองโหมดนี้ใช้พร้อมกันไม่ได้", "If “Sell now · add SN later” is ticked, the pickup box is disabled — the two modes can't be combined.", "若已勾选「先售 · 稍后补 SN」，稍后取货选项不可用——两种模式不能同时使用。"],
      },
      {
        path: "/pos/pickups",
        target: "posx-pickup-create",
        action: "click",
        title: ["วิธีที่ 2: ลืมติ๊ก? ตั้งจากเลขบิล", "Way 2: forgot to tick? Use the bill no.", "方式二：忘记勾选？按单号设置"],
        body: ["กด “ตั้งจากเลขบิล” เพื่อเปิดหน้าต่างตั้งรอรับให้บิลที่ขายไปแล้ว", "Tap “From bill no.” to open the form for a bill that's already sold.", "点「按单号设置」，为已售单据打开设置窗口。"],
        tip: ["ตั้งได้เฉพาะบิลของสาขาที่เลือกอยู่ — ตรวจสาขาบนแถบด้านบนก่อนกด · โหมดพาทำ: กรอกและกดบันทึกได้ ไม่มีอะไรถูกบันทึกจริง", "Only bills of the currently selected branch can be set — check the branch in the top bar first · Practice mode: fill and save freely, nothing is really saved.", "只能设置当前所选门店的单据——先确认顶部门店 · 练习模式：可填写并保存，不会真正保存。"],
      },
      {
        target: "posx-pickup-form",
        action: "input",
        expect: { pattern: "^[A-Za-z0-9]+(-[A-Za-z0-9]+)+$", example: "UAT-33856-261125-0011" },
        title: ["ฝึกพิมพ์เลขบิล", "Practise typing the bill no.", "练习输入单号"],
        body: ["ช่องแรกคือเลขบิล (บังคับ) ลองพิมพ์เลขบิลตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nของจริงพิมพ์ให้ตรงตามใบเสร็จทุกตัว รวมขีด - ด้วย ปุ่มบันทึกจะกดได้เมื่อช่องนี้ไม่ว่าง", "The first box is the bill no. (required). Try typing the sample bill no. (optional — press Next and we'll fill it).\nFor real, type it exactly as on the receipt, dashes included; Save is enabled once this box isn't empty.", "第一栏是单号（必填）。试着输入示例单号（非必填——点下一步自动填入）。\n正式操作须与小票完全一致，包括连字符；此栏不为空时才可保存。"],
        tip: ["คัดลอกเลขบิลจากหน้า “บิลขาย” มาวางจะไม่พิมพ์ผิด · ตัวอักษรในเลขบิลเป็นตัวพิมพ์ใหญ่ทั้งหมด", "Copy-paste the bill no. from the orders page to avoid typos · letters in bill numbers are all uppercase.", "从「销售单」页复制粘贴单号可避免输错 · 单号中的字母均为大写。"],
      },
      {
        target: "posx-pickup-note",
        action: "input",
        expect: { minLength: 3, example: ["ลูกค้าโอนแล้ว มารับวันเสาร์", "Paid by transfer, picking up Saturday", "客户已转账，周六取货"] },
        title: ["วันนัดรับ และหมายเหตุ", "Pickup date and note", "约定日期与备注"],
        body: ["ช่องกลาง “วันนัดรับ” กดเลือกจากปฏิทิน (ไม่บังคับ เลือกวันที่ผ่านมาแล้วไม่ได้) · ช่องล่าง “หมายเหตุ” ลองพิมพ์ข้อความถึงคนที่จะส่งมอบ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "The middle box, “Pickup date”, is picked from the calendar (optional, no past dates) · in “Note” below, try typing a message for whoever hands it over (optional — press Next for a sample).", "中间「取货日期」从日历选择（可选，不能选过去日期）· 下方「备注」试着写给交付同事的话（非必填——点下一步填入示例）。"],
        tip: ["ใส่วันนัดเสมอถ้ารู้ — รายการจะไปขึ้นในกล่อง “นัดรับวันนี้” ตรงวัน และขึ้น “เกินวันนัด” ถ้าลูกค้าไม่มา ทำให้ตามได้", "Always set the date if known — it then shows under “Due today” on the day and “Overdue” if they don't come, so you can chase.", "知道日期就一定填——当天会出现在「今日取货」，未来取则进入「已逾期」，便于跟进。"],
      },
      {
        target: "posx-pickup-save",
        title: ["บันทึก (หรือยกเลิกตอนฝึก)", "Save (or cancel while practising)", "保存（练习时可取消）"],
        body: ["ของจริงกด “บันทึก” บิลจะไปขึ้นในตาราง “ค้างรับ” ทันที\nโหมดพาทำ: กดบันทึกได้ ระบบจำลองให้ดูเท่านั้น หน้าต่างจะยังเปิดอยู่ — กด “ยกเลิก” ข้าง ๆ เพื่อปิด แล้วกดถัดไป", "For real, tap “Save” and the bill appears in the “Open” table right away.\nPractice mode: you can tap Save — it's only simulated and the window stays open; tap “Cancel” next to it to close, then Next.", "正式操作点「保存」，单据立即出现在「待取」表格中。\n练习模式：可点保存——仅模拟，窗口仍保持打开；点旁边「取消」关闭后再点下一步。"],
        tip: ["บันทึกไม่ผ่านที่พบบ่อย: “ไม่พบเลขบิลนี้” (พิมพ์ผิด) · “บิลนี้เป็นของสาขาอื่น” (ต้องตั้งที่สาขาที่ขาย) · “บิลนี้ถูกยกเลิก/คืนครบแล้ว” · “บิลนี้ไม่มีสินค้าที่ต้องส่งมอบ” (มีแต่บริการ) · ตั้งซ้ำ = ระบบแจ้ง “ตั้งรอรับไว้แล้ว” ไม่สร้างใหม่", "Common errors: “bill not found” (typo) · “bill belongs to another branch” (set it at the selling branch) · “bill voided/fully refunded” · “no goods to hand over” (services only) · setting twice just says “already set” — no duplicate.", "常见错误：「找不到此单号」（输错）·「此单属于其他门店」（须在销售门店设置）·「单据已作废/已全额退款」·「单据没有需交付的商品」（只有服务）· 重复设置只会提示「已设置」，不会重复创建。"],
      },
      {
        target: "posx-pickup-stats",
        title: ["ภาพรวมของที่รอรับ", "Pickup overview", "待取概览"],
        body: ["บิลค้างรับ · ชิ้นที่ยังอยู่ในร้าน · นัดรับวันนี้ · เกินวันนัด\nเริ่มวันด้วย “นัดรับวันนี้” เพื่อเตรียมของไว้หน้าเคาน์เตอร์ และโทรตามรายการ “เกินวันนัด”", "Open bills · units still in store · due today · overdue.\nStart the day with “Due today” to have goods ready at the counter, and call customers on the “Overdue” list.", "待取单据 · 店内待取件数 · 今日取货 · 已逾期。\n每天先看「今日取货」把商品备在柜台，并致电「已逾期」的顾客。"],
        tip: ["ตัวเลข “ชิ้นที่ยังอยู่ในร้าน” ควรตรงกับของที่แยกเก็บไว้จริงบนชั้นรอรับ — นับเทียบสัปดาห์ละครั้ง", "“Units still in store” should match what's actually on the pickup shelf — compare once a week.", "「店内待取件数」应与待取货架上的实物一致——每周核对一次。"],
      },
      {
        target: "posx-pickup-search",
        action: "input",
        expect: { minLength: 3, example: "0812345678" },
        title: ["ฝึกค้นหาบิลของลูกค้า", "Practise finding the customer's bill", "练习查找顾客单据"],
        body: ["ลูกค้ามาที่ร้าน ถามเลขบิลหรือเบอร์โทร แล้วพิมพ์ในช่องนี้ — ค้นได้ทั้งเลขบิล ชื่อ และเบอร์ ตารางกรองให้เองหลังหยุดพิมพ์ครู่หนึ่ง\nลองพิมพ์อย่างน้อย 3 ตัว (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)", "When the customer arrives, ask for the bill no. or phone and type it here — bill no., name and phone all work; the table filters shortly after you stop typing.\nTry at least 3 characters (optional — press Next for a sample).", "顾客到店时询问单号或电话并在此输入——单号、姓名、电话都可以；停止输入片刻后表格自动筛选。\n请至少输入 3 个字符（非必填——点下一步填入示例）。"],
        tip: ["ลูกค้าจำเลขบิลไม่ได้ ใช้เบอร์โทรค้นเร็วที่สุด · ค้นแล้วไม่เจอ ลองเปลี่ยนตัวกรองถัดไปเป็น “ทั้งหมด”", "Customer forgot the bill no.? The phone is fastest · nothing found? switch the next filter to “All”.", "顾客忘了单号？用电话搜索最快 · 搜不到时把下一个筛选改为「全部」。"],
      },
      {
        target: "posx-pickup-filter",
        title: ["ค้างรับ / ปิดแล้ว / ทั้งหมด", "Open / Closed / All", "待取 / 已关闭 / 全部"],
        body: ["ค่าเริ่มต้น “ค้างรับ” = รอรับและรับบางส่วน · “ปิดแล้ว” = รับครบหรือยกเลิก (คืนเงิน) · ลูกค้าบอกว่า “มารับแล้ว” แต่หาไม่เจอ ให้ลองเลือก “ทั้งหมด”", "Default “Open” = awaiting + partly picked up · “Closed” = fully picked up or cancelled (refunded) · if a customer says they already collected and you can't find it, switch to “All”.", "默认「待取」= 待取 + 部分取货 ·「已关闭」= 已取完或已取消（已退款）· 顾客说已取过但找不到时，切换到「全部」。"],
        tip: ["“ปิดแล้ว” ใช้ตรวจย้อนว่าใครส่งมอบไปเมื่อไร เวลาลูกค้าแย้งว่ายังไม่ได้ของ", "Use “Closed” to look back at who handed over what and when, if a customer disputes it.", "顾客声称未取货时，用「已关闭」回查谁在何时交付。"],
      },
      {
        target: "posx-pickup-table",
        action: "click",
        title: ["เปิดบิลที่ลูกค้ามารับ", "Open the customer's bill", "打开顾客单据"],
        body: ["แต่ละแถว: เลขบิลและวันขาย · ลูกค้า · รายการที่ยังค้าง (SKU ×จำนวน) · วันนัด · สถานะ · ยอดบิล\nแถวเกินนัดเป็นพื้นแดง วันนัดวันนี้เป็นตัวสีส้ม กดแถวเพื่อเปิดหน้าส่งมอบทางขวา", "Each row: bill no. and sale date · customer · items still pending (SKU ×qty) · due date · status · bill total.\nOverdue rows are tinted red, today's are orange. Tap a row to open the handover panel.", "每行：单号与销售日期 · 顾客 · 待取项目（SKU ×数量）· 约定日期 · 状态 · 单据金额。\n逾期行底色为红，今日到期为橙色。点行打开右侧交付面板。"],
        tip: ["สถานะ “รับบางส่วน” = เคยมารับไปแล้วบางชิ้น เปิดดูก่อนว่ายังเหลืออะไร อย่าเชื่อคำบอกเล่าอย่างเดียว · ตอนฝึกกดแถวไหนก็ได้", "“Partly picked up” means some units already went — open it to see what's left, don't rely on what you're told · while practising any row will do.", "「部分取货」表示已取走部分——先打开确认剩余，不要只听口述 · 练习时点任意一行即可。"],
      },
      {
        target: "posx-pickup-items",
        title: ["ดูว่าค้างอะไรบ้าง", "See what's still owed", "查看待取内容"],
        body: ["แต่ละสินค้าบอก ซื้อ · รับแล้ว · คืนเงิน · ค้าง\nสินค้ามี SN แสดงเลขเครื่องเป็นป้าย: สีส้ม = ยังไม่ส่งมอบ · สีเขียว = สแกนรอบนี้แล้ว · ขีดฆ่า = ส่งมอบไปแล้วครั้งก่อน", "Each item shows bought · picked up · refunded · remaining.\nSerial items list their SNs as chips: orange = not yet handed over · green = scanned this time · struck through = handed over earlier.", "每个商品显示 购买 · 已取 · 已退款 · 待取。\nSN 商品以标签显示：橙色=未交付 · 绿色=本次已扫 · 删除线=之前已交付。"],
        tip: ["ถ้าลูกค้าขอคืนเงินก่อนมารับ ให้ทำคืนสินค้าที่บิลตามปกติ ยอดค้างรับจะลดเอง ถ้าคืนครบ สถานะเป็น “ยกเลิก (คืนเงินแล้ว)”", "If the customer wants a refund before pickup, do a normal return on the bill — the remaining qty drops automatically; a full refund turns it “Cancelled (refunded)”.", "顾客取货前要求退款时，按正常流程对单据退货，待取数量会自动减少；全额退款后状态为「已取消（已退款）」。"],
      },
      {
        target: "posx-pickup-scan",
        action: "input",
        expect: { minLength: 5, example: ["MVZ200TH24A00123", "MVZ200TH24A00123", "MVZ200TH24A00123"] },
        title: ["สแกน SN ของเครื่องที่ส่งมอบ", "Scan the SN being handed over", "扫描交付机器的 SN"],
        body: ["หยิบเครื่องจากที่เก็บแล้วสแกน SN ที่กล่อง/ตัวเครื่อง (หรือพิมพ์แล้วกด “เพิ่ม”) — ลองพิมพ์ SN ตัวอย่าง (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ระบบเทียบกับ SN ในบิล:\n• ตรง → ป้ายเปลี่ยนเป็นสีเขียว จำนวนส่งมอบเพิ่มเอง\n• “ไม่ใช่เครื่องในบิลนี้ — ห้ามส่งมอบ” → หยิบผิดเครื่อง ไปหาเครื่องที่ตรงกับบิล (SN ตัวอย่างจะขึ้นข้อความนี้ถ้ากด “เพิ่ม”)\n• “ส่งมอบไปแล้ว” / “สแกนแล้ว” → ไม่ต้องสแกนซ้ำ", "Take the unit from storage and scan the SN on the box/device (or type it and tap “Add”) — try typing the sample SN (optional — press Next and we'll fill it). It's checked against the bill:\n• Match → chip turns green and the handover qty goes up\n• “Not a unit on this bill — do not hand over” → wrong unit, find the one on the bill (the sample SN shows this if you tap “Add”)\n• “Already handed over” / “already scanned” → no need to scan again", "从存放处取出机器，扫描包装/机身上的 SN（或输入后点「添加」）——试着输入示例 SN（非必填——点下一步自动填入）。系统与单据比对：\n• 相符 → 标签变绿，交付数量自动增加\n•「不是此单据中的机器 — 禁止交付」→ 拿错机器，请找单据上的那台（示例 SN 点「添加」会出现此提示）\n•「已交付」/「已扫描」→ 无需重复扫描"],
        tip: ["สินค้ามี SN ส่งมอบได้ด้วยการสแกนเท่านั้น พิมพ์จำนวนเองไม่ได้ · สแกนผิดกด × ที่ป้ายสีเขียวเพื่อเอาออก", "Serial items can only be handed over by scanning — you can't type a quantity · scanned the wrong one? Tap × on the green chip.", "SN 商品只能通过扫描交付，不能手填数量 · 扫错了可点绿色标签上的 × 移除。"],
      },
      {
        title: ["สินค้าไม่มี SN: ใส่จำนวน", "Non-serial items: enter the qty", "无 SN 商品：填写数量"],
        body: ["ของที่ไม่มี SN จะมีช่อง “ส่งมอบ” ท้ายรายการ ระบบใส่จำนวนที่ค้างทั้งหมดไว้ให้ก่อน\nถ้าลูกค้ารับไปแค่บางส่วน ให้ลดตัวเลขลง (ใส่เกินจำนวนที่ค้างไม่ได้) ใส่ 0 = ไม่ส่งมอบรายการนั้นรอบนี้", "Items without SNs have a “Hand over” box; it's pre-filled with the full remaining qty.\nIf the customer takes only part, lower it (it can't exceed what's remaining); 0 = not handing that item over this time.", "无 SN 商品末尾有「交付」数量框，默认填入全部待取数量。\n若顾客只取部分，请调低（不能超过待取数）；填 0 表示本次不交付该项。"],
        tip: ["ส่งมอบบางส่วนได้หลายครั้ง แต่ละครั้งลงประวัติแยก — ลูกค้ามารับครบเมื่อไร สถานะเปลี่ยนเป็น “รับครบแล้ว” เอง", "Partial handovers can happen several times, each logged separately — once everything's collected the status turns “Picked up” by itself.", "可分多次部分交付，每次单独记录——全部取完后状态自动变为「已全部取货」。"],
      },
      {
        target: "posx-pickup-handover",
        action: "input",
        expect: { minLength: 2, example: "สมชาย ใจดี" },
        title: ["ตรวจตัวตนแล้วกรอกชื่อผู้มารับ", "Check identity, then the receiver name", "核对身份并填写取货人"],
        body: ["ตรวจบัตรประชาชนหรือใบเสร็จของลูกค้าก่อนเสมอ ระบบใส่ชื่อลูกค้าในบิลไว้ให้ ถ้าคนมารับเป็นคนอื่น (เช่น ญาติ/คนส่งของ) ให้แก้เป็นชื่อคนที่มารับจริง อย่างน้อย 2 ตัวอักษร\nลองพิมพ์ชื่อในช่องนี้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ยังไม่มีอะไรถูกบันทึกจนกว่าจะกดปุ่มส่งมอบ", "Always check the customer's ID card or receipt first. The bill's customer name is pre-filled; if someone else is collecting (relative/courier), change it to the actual person — at least 2 characters.\nTry typing a name here (optional — press Next for a sample); nothing is saved until you tap the hand-over button.", "务必先核对顾客身份证或小票。系统已预填单据上的顾客姓名；若由他人代取（亲属/快递员），请改成实际取货人（至少 2 个字符）。\n可在此试着输入姓名（非必填——点下一步填入示例），点交付按钮前不会保存任何内容。"],
        tip: ["ชื่อสั้นกว่า 2 ตัวอักษร ปุ่มส่งมอบจะกดไม่ได้ · ใส่ชื่อ-นามสกุลจริงของคนที่ยืนอยู่ตรงหน้า ไม่ใช่ชื่อเล่น — ใช้เป็นหลักฐานถ้ามีข้อโต้แย้ง", "Under 2 characters keeps the hand-over button disabled · use the full real name of the person in front of you, not a nickname — it's your evidence in a dispute.", "姓名少于 2 个字符时交付按钮不可点 · 填写眼前取货人的真实全名而非昵称——发生争议时可作凭证。"],
      },
      {
        target: "posx-pickup-handover-note",
        action: "input",
        expect: { minLength: 3, example: ["ภรรยามารับแทน ดูบัตรแล้ว", "Wife collected on his behalf, ID checked", "妻子代取，已核对证件"] },
        title: ["หมายเหตุการส่งมอบ", "Handover note", "交付备注"],
        body: ["ช่องข้าง ๆ คือ “หมายเหตุ” ลองพิมพ์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ใช้บันทึกเรื่องที่คนอื่นควรรู้ เช่น มีคนมารับแทน หรือลูกค้ารับไปแค่บางชิ้น", "The box next to it is “Note”. Try typing (optional — press Next for a sample). Use it for anything others should know — someone collecting on the customer's behalf, or a partial pickup.", "旁边是「备注」栏，试着输入（非必填——点下一步填入示例），记录他人需知道的事，如代取或只取部分。"],
        tip: ["รับแทนทุกครั้ง ให้เขียนว่าใครมารับ ความสัมพันธ์กับลูกค้า และดูบัตรแล้ว — หมายเหตุนี้ขึ้นในประวัติด้านล่าง", "Whenever someone collects on the customer's behalf, note who, their relation and that the ID was checked — it shows in the history below.", "代取时务必写明取货人、与顾客关系及已核对证件——备注会显示在下方历史中。"],
      },
      {
        target: "posx-pickup-handover-btn",
        action: "click",
        title: ["ปุ่มส่งมอบปิดงาน", "The hand-over button finishes the job", "交付按钮完成操作"],
        body: ["ปุ่ม “ส่งมอบ … ชิ้น” บอกจำนวนที่จะส่งมอบรอบนี้ ของจริงกดเมื่อของอยู่ในมือลูกค้าแล้วเท่านั้น\nโหมดพาทำ: กดได้ ระบบจำลองให้ดู ไม่บันทึกการส่งมอบจริง\nกดไม่ได้ถ้ายังไม่ได้เลือก/สแกนรายการ หรือชื่อผู้รับสั้นกว่า 2 ตัวอักษร · ส่งบางส่วน → สถานะ “รับบางส่วน” · ครบ → “รับครบแล้ว”", "“Hand over … pcs” shows how many units go out this time. For real, tap it only when the goods are in the customer's hands.\nPractice mode: you can tap it — simulated, no real handover is saved.\nIt stays disabled until items are selected/scanned and the receiver name has 2+ characters · partial → “Partly picked up” · all → “Picked up”.", "「交付 … 件」显示本次交付件数。正式操作仅在商品已交到顾客手上时点击。\n练习模式：可点击——仅模拟，不会真正记录交付。\n未选择/扫描商品或取货人姓名少于 2 个字符时不可点 · 部分交付 →「部分取货」· 全部 →「已全部取货」。"],
        tip: ["ต้องมีสิทธิ์ “ส่งมอบสินค้าที่ลูกค้ามารับภายหลัง” ถ้าไม่มีจะเห็นข้อความแจ้งแทนปุ่ม · ถ้าขึ้น “มีคนส่งมอบรายการนี้ไปแล้วจากอีกเครื่อง” ให้ปิดแล้วเปิดบิลใหม่ ตรวจยอดค้างก่อนทำต่อ", "Requires the “Hand over customer pickups” permission; without it you see a notice instead · if it says someone already handed this over from another device, close and reopen the bill and recheck what's remaining.", "需要「交付客户稍后取货商品」权限，否则显示提示而非按钮 · 若提示「已有人在另一台设备交付」，请关闭并重新打开单据，核对待取数量后再继续。"],
      },
      {
        target: "posx-pickup-history",
        title: ["ประวัติการรับของ", "Pickup history", "取货历史"],
        body: ["ทุกครั้งที่ตั้งรอรับ ส่งมอบ หรือคืนเงินก่อนรับ จะลงประวัติพร้อมเวลา ผู้ทำ ชื่อผู้รับ และ SN — ใช้ตรวจย้อนหลังเมื่อลูกค้าแย้งว่ายังไม่ได้ของ\nถ้าบิลมีเบอร์ลูกค้า ด้านล่างมีลิงก์ “โทรหาลูกค้า”", "Every set-up, handover or refund-before-pickup is logged with time, staff, receiver and SNs — use it if a customer disputes receiving the goods.\nIf the bill has a phone number, a “Call customer” link sits below.", "每次设置待取、交付或取货前退款都会记录时间、操作人、取货人和 SN——顾客声称未取货时可追溯。\n若单据有电话，下方有「致电客户」链接。"],
        tip: ["ลูกค้าโทรมาแย้ง ให้เปิดบิลแล้วอ่านประวัติก่อนตอบ — มีชื่อผู้รับ เวลา และ SN ที่ส่งมอบ ตอบได้ทันทีโดยไม่ต้องเดาจากความจำ", "If a customer calls to dispute, open the bill and read the history before answering — receiver, time and SNs are all there.", "顾客来电争议时，先打开单据看历史再回答——取货人、时间和 SN 都有记录。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• จ่ายเต็ม → ออกบิล → ตั้งรอรับ (ติ๊กตอนขาย หรือ “ตั้งจากเลขบิล”)\n• แยกเก็บ ติดเลขบิล ไม่ขายซ้ำ ไม่นับสต๊อก\n• ลูกค้ามา → ค้นเลขบิล/เบอร์ → เปิดบิล → สแกน SN ให้ตรง / ใส่จำนวน\n• ตรวจบัตร → ชื่อผู้มารับจริง → กด “ส่งมอบ … ชิ้น”\n• คืนเงินก่อนมารับ = ยอดค้างรับลดเอง", "• Full payment → bill → set for pickup (tick at sale or “From bill no.”)\n• Store apart, labelled, never resell, don't count\n• Customer arrives → search bill/phone → open → scan matching SNs / enter qty\n• Check ID → actual receiver name → tap “Hand over … pcs”\n• Refund before pickup reduces the remaining qty automatically", "• 全额付款 → 出单 → 设为待取（销售时勾选或「按单号设置」）\n• 单独存放、贴单号、不再售、不计入盘点\n• 顾客到店 → 搜单号/电话 → 打开 → 扫对 SN / 填数量\n• 核对证件 → 实际取货人 → 点「交付 … 件」\n• 取货前退款会自动减少待取数量"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 6) ใบเสนอราคา — สร้าง
  // ------------------------------------------------------------------
  {
    id: "posx-quote-create",
    group: "sales",
    title: ["ออกใบเสนอราคาให้ลูกค้า", "Create a quotation", "开具报价单"],
    summary: ["กดเพิ่ม → ชื่อ/เบอร์ลูกค้า → จำนวนวันยืนราคา → เลือกสินค้า → ปรับจำนวน/ราคา → ตรวจยอด → บันทึก ได้เลข QT-… พร้อมแปลงเป็นบิลภายหลัง", "Add → customer name/phone → validity days → pick products → adjust qty/price → check total → save; you get a QT-… number to convert later", "新增 → 客户姓名/电话 → 有效天数 → 选商品 → 调整数量/价格 → 核对合计 → 保存，获得 QT-… 编号，之后可转单"],
    pages: ["/pos/quotations"],
    start: "/pos/quotations",
    minutes: 5,
    perm: "pos.quotation",
    steps: [
      {
        title: ["ใบเสนอราคาใช้ทำอะไร", "What quotations are for", "报价单的用途"],
        body: ["ใช้กับลูกค้าที่ยังไม่ตัดสินใจ หรือต้องเอาราคาไปขออนุมัติก่อนซื้อ (มักเป็นสินค้ามูลค่าสูง/ลูกค้าองค์กร) ออกใบให้ก่อน แล้วค่อย “แปลงเป็นบิลขาย” เมื่อลูกค้าตกลง\nใบเสนอราคาไม่ใช่บิลขาย: ไม่ตัดสต๊อก ไม่จองของ และไม่รับเงิน", "For customers who haven't decided or need to get the price approved first (often high-value or corporate). Issue a quote now and “Convert to sale” when they agree.\nA quotation is not a sale: it doesn't deduct or reserve stock and takes no money.", "适用于尚未决定或需先拿价格去审批的顾客（多为高价商品或企业客户）。先开报价，顾客同意后「转为销售单」。\n报价单不是销售单：不扣库存、不预留商品、不收款。"],
        tip: ["ใบเสนอราคาเก็บไว้ “ในเครื่องนี้” แยกตามสาขาที่เลือก — เครื่องอื่นจะไม่เห็น ให้ออกและแปลงที่เครื่องเดียวกัน และถ้ากด “ล้างข้อมูลในเครื่อง” ที่หน้าตั้งค่า ใบเสนอราคาจะหายด้วย ควรกดส่งออกเก็บไว้", "Quotations are stored “on this device”, per selected branch — other devices won't see them, so create and convert on the same till. “Clear local data” in Settings erases them too — export a copy.", "报价单保存在「本机」并按所选门店区分——其他设备看不到，请在同一台设备开具和转单。在设置中「清除本地数据」也会删除它们，请导出备份。"],
      },
      {
        target: "posx-quote-add",
        action: "click",
        title: ["กดเพิ่มใบเสนอราคา", "Add a quotation", "新增报价单"],
        body: ["กดปุ่ม “เพิ่ม” มุมขวาบน หน้าต่างสร้างใบเสนอราคาจะเปิดขึ้น (ตรวจก่อนว่าสาขาบนแถบด้านบนถูกต้อง เพราะใบจะผูกกับสาขานั้น)", "Tap “Add” at the top right to open the quotation form (check the branch in the top bar first — the quote belongs to it).", "点右上角「新增」打开报价单表单（先确认顶部门店正确，报价单归属该门店）。"],
        tip: ["ใบเสนอราคาแยกตามสาขาที่เลือก ถ้าออกผิดสาขา เปลี่ยนสาขาแล้วจะไม่เห็นใบนั้น · โหมดพาทำ: กรอกได้ทุกช่อง ไม่มีใบไหนถูกบันทึกจริง", "Quotations are kept per selected branch — issue one under the wrong branch and it disappears when you switch · Practice mode: fill every field, nothing is really saved.", "报价单按所选门店区分，开错门店切换后就看不到 · 练习模式：可填写所有栏位，不会真正保存。"],
      },
      {
        target: "posx-quote-customer",
        action: "input",
        expect: { minLength: 3, example: "บริษัท ตัวอย่าง จำกัด" },
        title: ["ฝึกพิมพ์ชื่อลูกค้า", "Practise typing the customer name", "练习输入客户姓名"],
        body: ["ช่องแรก “ลูกค้า” ใส่ชื่อคนหรือชื่อบริษัทที่จะรับใบเสนอราคา ลองพิมพ์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nระบบไม่บังคับช่องนี้ แต่ควรใส่ทุกครั้ง ไม่อย่างนั้นตารางจะขึ้น “—” และตามลูกค้าไม่ได้", "The first box, “Customer”, takes the person's or company's name. Try typing (optional — press Next for a sample).\nIt isn't required, but always fill it — otherwise the table shows “—” and you can't follow up.", "第一栏「客户」填写个人或公司名称，试着输入（非必填——点下一步填入示例）。\n此栏非必填，但务必填写，否则表格显示「—」，无法跟进。"],
        tip: ["ลูกค้าองค์กร ใส่ชื่อบริษัทให้ตรงกับที่จะขอใบกำกับภาษี จะได้ไม่ต้องแก้ตอนออกบิล", "For corporate customers, use the exact company name they'll want on the tax invoice — no fixing at billing time.", "企业客户请填写与税务发票一致的公司名称，开单时无需再改。"],
      },
      {
        target: "posx-quote-phone",
        action: "input",
        expect: { pattern: "^0\\d{8,9}$", example: "0812345678" },
        title: ["ฝึกพิมพ์เบอร์โทร", "Practise typing the phone", "练习输入电话"],
        body: ["ใส่เบอร์ติดต่อเป็นตัวเลขล้วน ขึ้นต้นด้วย 0 (9–10 หลัก) ไม่ต้องใส่ขีดหรือเว้นวรรค ลองพิมพ์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nเบอร์นี้ใช้โทรตามลูกค้า และตอนแปลงเป็นบิล ระบบจะใส่ชื่อ/เบอร์นี้ลงตะกร้าขายให้", "Enter the contact number as digits only, starting with 0 (9–10 digits), no dashes or spaces. Try it (optional — press Next for a sample).\nIt's used to follow up, and on conversion the name/phone are filled into the sale cart for you.", "输入纯数字联系电话，以 0 开头（9–10 位），不要加横线或空格。试着输入（非必填——点下一步填入示例）。\n用于跟进客户；转单时系统会把姓名/电话填入销售购物车。"],
        tip: ["อ่านเบอร์ทวนให้ลูกค้าฟังก่อนบันทึก — ผิดตัวเดียวก็ตามลูกค้าไม่ได้", "Read the number back to the customer before saving — one wrong digit and you can't reach them.", "保存前向客户复述号码——错一位就联系不上。"],
      },
      {
        target: "posx-quote-days",
        action: "input",
        expect: { pattern: "^\\d{1,3}$", example: "15" },
        title: ["จำนวนวันยืนราคา", "Days the price holds", "价格有效天数"],
        body: ["ใส่เป็น “จำนวนวัน” (ตัวเลขเท่านั้น) ลองพิมพ์ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ตั้งต้น 7 วัน ถ้าเว้นว่างระบบใช้ 7 วัน · “ยืนราคาถึง” = วันนี้ + จำนวนวัน\nพ้นวันนั้น ใบจะขึ้น “หมดอายุ” อัตโนมัติ", "Enter a number of days (digits only). Try it (optional — press Next for a sample). Default is 7; empty also means 7 · “Valid until” = today + days.\nAfter that the quote shows “Expired” automatically.", "填写天数（仅数字），试着输入（非必填——点下一步填入示例）。默认 7 天，留空也按 7 天 ·「有效期至」= 今天 + 天数。\n过期后自动显示「已过期」。"],
        tip: ["ช่วงโปรสั้นหรือราคาผันผวน อย่าให้วันยืนราคาเกินวันจบโปร · ช่องนี้รับแต่ตัวเลข พิมพ์ตัวอักษรระบบตัดทิ้งเอง", "During short promotions or volatile prices, don't let validity outlast the promotion · digits only — letters are stripped automatically.", "促销期短或价格波动时，有效期不要超过促销结束日 · 只接受数字，字母会被自动去除。"],
      },
      {
        target: "posx-quote-pick",
        title: ["เลือกสินค้าแล้วกด +", "Pick a product, then +", "选择商品后点 +"],
        body: ["กดช่องรายการ (แสดง SKU · ชื่อ) แล้วเลือกสินค้าที่ลูกค้าสนใจ ราคาเริ่มต้นจะดึงจากราคาขายปัจจุบันของสินค้า\nขั้นถัดไปจะกด + เพื่อใส่เป็นบรรทัด", "Open the list (SKU · name) and pick the product the customer wants; the starting price is its current selling price.\nNext you'll tap + to add it as a line.", "打开列表（SKU · 名称）选择客户想要的商品，初始价格为当前售价。\n下一步点 + 添加为一行。"],
        tip: ["เลือกสินค้าเดิมซ้ำ = ได้บรรทัดใหม่อีกบรรทัด ไม่ได้รวมจำนวน — ถ้าต้องการ 3 ชิ้น ให้แก้จำนวนในบรรทัดเดียว", "Picking the same product again adds another line rather than increasing qty — for 3 units, change the qty on one line.", "重复选择同一商品会新增一行而不是累加数量——需要 3 件请在同一行改数量。"],
      },
      {
        target: "posx-quote-pick-add",
        action: "click",
        title: ["กด + ใส่เป็นบรรทัด", "Tap + to add the line", "点 + 添加一行"],
        body: ["กดปุ่ม + สินค้าจะไปขึ้นในตารางด้านล่างพร้อมจำนวน 1 และราคาขายปัจจุบัน ทำซ้ำ (เลือก → +) จนครบทุกรายการ", "Tap +: the product appears in the table below with qty 1 and the current price. Repeat (pick → +) for every item.", "点 +，商品以数量 1 和当前售价出现在下方表格中。重复（选择 → +）直到添加完所有商品。"],
        tip: ["ปุ่ม + จางอยู่ = ยังไม่ได้เลือกสินค้าในรายการ · โหมดพาทำ: ถ้ายังไม่ได้เลือก ให้กดถัดไปเพื่ออ่านต่อได้", "+ greyed out = no product picked yet · practice mode: if you haven't picked one, just press Next to read on.", "+ 变灰 = 还没选商品 · 练习模式：若未选择，可直接点下一步继续阅读。"],
      },
      {
        target: "posx-quote-lines",
        action: "input",
        expect: { pattern: "^[1-9]\\d*$", example: ["2", "2", "2"] },
        title: ["ปรับจำนวน", "Adjust quantities", "调整数量"],
        body: ["ช่องแรกในบรรทัดคือจำนวน ลองแก้เป็น 2 (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ยอดรวมบรรทัดคำนวณให้ทันที กดถังขยะเพื่อลบบรรทัดที่ไม่ต้องการ\nตรวจว่าไม่มีบรรทัดจำนวน 0 ค้างอยู่ (ระบบไม่เตือน)", "The first box on a line is the quantity — try changing it to 2 (optional — press Next and we'll fill it). The line total updates instantly; tap the bin to delete unwanted lines.\nMake sure no line is left at qty 0 (there's no warning).", "行中第一个框是数量——试着改为 2（非必填——点下一步自动填入）。行合计即时更新；点垃圾桶删除不需要的行。\n确认没有数量为 0 的行（系统不会提醒）。"],
        tip: ["ช่องจำนวนรับเฉพาะตัวเลขเต็ม · ต้องการ 3 ชิ้นให้แก้เลขในบรรทัดเดียว อย่ากด + ซ้ำ 3 ครั้ง", "Whole numbers only · for 3 units change the number on one line — don't tap + three times.", "仅接受整数 · 需要 3 件就在同一行改数量，不要点 3 次 +。"],
      },
      {
        target: "posx-quote-price",
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d{1,2})?$", example: ["18990", "18990", "18990"] },
        title: ["ราคาพิเศษ: ระวังสิทธิ์ส่วนลด", "Special prices: mind your discount limit", "特价：注意折扣权限"],
        body: ["ช่องที่สองคือราคาต่อชิ้น ลองพิมพ์ราคาที่ตกลงกับลูกค้า (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nข้อควรรู้: ราคาที่แก้ในใบเสนอราคา “ไม่ตามไป” ในบิลตอนแปลง — ตะกร้าจะใช้ราคาขายปัจจุบัน แล้วต้องใส่ส่วนลดเองที่หน้าขาย ซึ่งจำกัดตามสิทธิ์ส่วนลดของคนขาย จึงห้ามเสนอราคาต่ำกว่าที่คุณ (หรือหัวหน้าที่อนุมัติได้) ให้ส่วนลดได้จริง", "The second box is the unit price — try typing the price agreed with the customer (optional — press Next for a sample).\nKeep in mind: edited prices do NOT carry into the bill on conversion — the cart uses the current selling price and you must add a discount at the sell screen, limited by the seller's discount permission. So never quote below what you (or an approving supervisor) can actually discount.", "第二个框是单价——试着输入与客户谈定的价格（非必填——点下一步填入示例）。\n注意：转单时报价中的改价「不会带入」——购物车使用当前售价，需在销售页自行加折扣，且受销售员折扣权限限制。因此报价不得低于您（或可审批的主管）实际能给的折扣。"],
        tip: ["ไม่ได้ต่อรองราคา ไม่ต้องแก้ช่องนี้ · ใส่ได้แค่ตัวเลขและจุดทศนิยม ไม่ต้องใส่ ฿ หรือจุลภาค", "No price negotiated? Leave it · digits and a decimal point only — no ฿ sign or commas.", "未议价就不用改 · 只能输入数字和小数点，不要加 ฿ 或逗号。"],
      },
      {
        target: "posx-quote-save",
        title: ["ตรวจยอดแล้วบันทึก", "Check the total, then save", "核对合计后保存"],
        body: ["ปุ่ม “บันทึก · ยอดรวม” แสดงยอดของทั้งใบ ตรวจชื่อ เบอร์ วันยืนราคา รายการ จำนวน และราคาให้ครบก่อนกด ปุ่มนี้กดไม่ได้ถ้ายังไม่มีสินค้าสักบรรทัด\nโหมดพาทำ: กดได้ ระบบจำลองให้ดู ไม่บันทึกใบจริง และหน้าต่างจะยังเปิดอยู่ — กด “ยกเลิก” เพื่อปิดก่อนไปขั้นถัดไป", "“Save · total” shows the whole quote's total. Check name, phone, validity, items, qty and prices before tapping; it's disabled until there's at least one line.\nPractice mode: you can tap it — simulated, no quote is saved and the window stays open; tap “Cancel” to close before the next step.", "「保存 · 合计」显示整单金额。点击前核对姓名、电话、有效期、商品、数量与价格；至少有一行商品才可点。\n练习模式：可点击——仅模拟，不会保存，窗口仍打开；进入下一步前请点「取消」关闭。"],
        tip: ["อ่านยอดบนปุ่มให้ลูกค้าฟังก่อนกด — ถ้ายอดไม่ตรงกับที่คุยไว้ มักเป็นเพราะจำนวนผิดหรือมีบรรทัดซ้ำ", "Read the total on the button to the customer before tapping — a mismatch usually means a wrong qty or a duplicate line.", "点击前向客户读出按钮上的合计——不一致通常是数量错误或重复行。"],
      },
      {
        target: "posx-quote-table",
        title: ["หลังบันทึก: เลขที่และสถานะ", "After saving: number and status", "保存后：编号与状态"],
        body: ["ได้เลขที่ QT-ปีเดือนวัน-รหัส (ขึ้นในแจ้งเตือน) สถานะเริ่มเป็น “ส่งแล้ว” ทันที และขึ้นบนสุดของตาราง พร้อมวันยืนราคาและยอดรวม\nกดแถวเพื่อเปิดรายละเอียด ตรวจรายการอีกครั้งได้", "You get a number QT-YYMMDD-code (shown in the notification); the status starts as “Sent” and the quote appears at the top of the table with validity and total.\nTap the row to open and re-check the details.", "获得编号 QT-年月日-代码（通知中显示），状态直接为「已发送」，并显示在表格最上方，含有效期与合计。\n点行可打开详情再次核对。"],
        tip: ["ไม่เห็นใบที่เพิ่งบันทึก ตรวจตัวกรองสถานะมุมขวาบนว่าเป็น “ทุกสถานะ” และสาขาบนแถบด้านบนถูกต้อง", "Can't see the quote you just saved? Check the status filter (top right) is “All status” and the branch in the top bar is right.", "看不到刚保存的报价？检查右上角状态筛选是否为「全部状态」及顶部门店是否正确。"],
      },
      {
        target: "posx-quote-export",
        title: ["แจ้งลูกค้าและส่งออก", "Tell the customer and export", "告知客户与导出"],
        body: ["หน้านี้ไม่มีปุ่มพิมพ์ใบเสนอราคา ให้แจ้งลูกค้า เลขที่ QT-… ยอดรวม รายการ และวันยืนราคา (ลูกค้าใช้เลขที่นี้อ้างอิงตอนกลับมาซื้อ)\nกด “ส่งออก” เพื่อดาวน์โหลด CSV ของรายการที่กรองอยู่ (เลขที่ ลูกค้า เบอร์ วันยืนราคา ยอด สถานะ วันที่สร้าง) ไว้ส่งหัวหน้าหรือเก็บสำรอง", "There's no print button for quotations here. Give the customer the QT-… number, total, items and valid-until date (they quote this number when they come back).\nTap “Export” to download a CSV of the filtered list (number, customer, phone, valid until, total, status, created) for your supervisor or as a backup.", "此页没有打印报价单的按钮。请告知客户 QT-… 编号、合计、商品和有效期（客户回来时凭此编号）。\n点「导出」下载当前筛选列表的 CSV（编号、客户、电话、有效期、金额、状态、创建时间），可发给主管或备份。"],
        tip: ["ไฟล์ส่งออกตามตัวกรองสถานะที่เลือกอยู่ — อยากได้ทุกใบให้เลือก “ทุกสถานะ” ก่อน · ปุ่มจางเมื่อไม่มีรายการ", "The export follows the current status filter — choose “All status” first for everything · the button is disabled when the list is empty.", "导出按当前状态筛选——要全部请先选「全部状态」· 列表为空时按钮不可用。"],
      },
      {
        title: ["ข้อผิดพลาดที่พบบ่อย", "Common mistakes", "常见错误"],
        body: ["• ออกใบที่เครื่องหนึ่ง แล้วไปหาที่อีกเครื่อง → ไม่เจอ (เก็บในเครื่อง)\n• เสนอราคาต่ำกว่าสิทธิ์ส่วนลดของตัวเอง → ตอนขายจริงให้ราคานั้นไม่ได้\n• ไม่ใส่ชื่อ/เบอร์ → ตามลูกค้าไม่ได้\n• ใส่วันยืนราคานานเกินวันจบโปร\n• หา SKU ของสินค้าในใบไม่เจอแล้ว (เช่น ถูกลบ/เปลี่ยน SKU) → ตอนแปลง สินค้านั้นจะไม่ถูกใส่ตะกร้า ต้องตรวจตะกร้าทุกครั้ง", "• Created on one till, searched on another → not found (device-local)\n• Quoted below your discount limit → can't honour it at the sale\n• No name/phone → can't follow up\n• Validity longer than the promotion\n• A quoted SKU no longer found (e.g. removed or re-coded) → it won't be added to the cart on conversion; always check the cart", "• 在一台设备开具，到另一台找 → 找不到（保存在本机）\n• 报价低于自己折扣权限 → 实际销售时给不了\n• 未填姓名/电话 → 无法跟进\n• 有效期长于促销期\n• 报价商品的 SKU 已找不到（如被删除或改编码）→ 转单时不会加入购物车，务必检查购物车"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• เพิ่ม → ชื่อ + เบอร์ (ตัวเลขล้วน) + จำนวนวันยืนราคา → เลือกสินค้า + → จำนวน/ราคา → ตรวจยอด → บันทึก\n• ได้เลข QT-… สถานะ “ส่งแล้ว” — แจ้งเลขที่ ยอด และวันยืนราคาให้ลูกค้า\n• ราคาพิเศษต้องอยู่ในสิทธิ์ส่วนลด เพราะตอนแปลงใช้ราคาขายปัจจุบัน\n• ต่อไปดูคู่มือ “ติดตามใบเสนอราคาและแปลงเป็นบิลขาย”", "• Add → name + phone (digits) + validity days → pick product + → qty/price → check total → save\n• You get QT-…, status “Sent” — give the customer the number, total and valid-until date\n• Special prices must fit your discount limit, since conversion uses current prices\n• Next: “Follow up quotations and convert to a sale”", "• 新增 → 姓名 + 电话（纯数字）+ 有效天数 → 选商品 + → 数量/价格 → 核对合计 → 保存\n• 获得 QT-…，状态「已发送」——告知客户编号、合计和有效期\n• 特价须在折扣权限内，因为转单使用当前售价\n• 接下来看「跟进报价并转为销售单」"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 7) ใบเสนอราคา — ติดตามและแปลงเป็นบิล
  // ------------------------------------------------------------------
  {
    id: "posx-quote-convert",
    group: "sales",
    title: ["ติดตามใบเสนอราคาและแปลงเป็นบิลขาย", "Follow up quotations and convert to a sale", "跟进报价并转为销售单"],
    summary: ["ดูสถานะ ร่าง → ส่งแล้ว → ตอบรับ → แปลงเป็นบิล, ทำสำเนาแก้ราคา, ยกเลิก, แปลงเป็นตะกร้าขาย", "Track Draft → Sent → Accepted → Converted, duplicate to revise, cancel, convert into the sale cart", "跟踪 草稿 → 已发送 → 已接受 → 已成交，复制改价、取消、转入销售购物车"],
    pages: ["/pos/quotations"],
    start: "/pos/quotations",
    minutes: 3,
    perm: "pos.quotation",
    steps: [
      {
        title: ["สถานะของใบเสนอราคา", "Quotation statuses", "报价状态"],
        body: ["ร่าง → ส่งแล้ว → ตอบรับ → แปลงเป็นบิล\nนอกจากนี้มี “หมดอายุ” (เลยวันยืนราคาแล้วแต่ยังไม่แปลง — ระบบตั้งให้เอง) และ “ยกเลิก”", "Draft → Sent → Accepted → Converted.\nPlus “Expired” (past the valid date and not converted — set automatically) and “Cancelled”.", "草稿 → 已发送 → 已接受 → 已成交。\n另有「已过期」（超过有效期且未转单，自动标记）和「已取消」。"],
      },
      {
        target: "posx-quote-stats",
        title: ["ตัวเลขสรุป", "Summary numbers", "汇总数字"],
        body: ["จำนวนใบ · มูลค่ารวม · แปลงเป็นบิลแล้ว · อัตราปิดการขาย\nอัตราปิดการขาย = ใบที่แปลงเป็นบิล ÷ ใบที่ส่งออกไปแล้ว (ไม่นับร่าง)", "Count · total value · converted · conversion rate.\nConversion rate = converted ÷ quotes already sent out (drafts excluded).", "报价数 · 总金额 · 已成交 · 成交率。\n成交率 = 已成交 ÷ 已发出的报价（不含草稿）。"],
        tip: ["อัตราปิดการขายต่ำ = ลองโทรตามใบ “ส่งแล้ว” ภายใน 1–2 วันหลังเสนอ ลูกค้ามักตัดสินใจในช่วงนั้น", "Low conversion? Call on “Sent” quotes within 1–2 days — that's when customers usually decide.", "成交率低？在报价后 1–2 天内跟进「已发送」的报价，客户通常在这段时间做决定。"],
      },
      {
        target: "posx-quote-status",
        title: ["กรองตามสถานะ", "Filter by status", "按状态筛选"],
        body: ["เลือก “ทุกสถานะ” หรือเฉพาะสถานะ เช่น “ส่งแล้ว” เพื่อตามลูกค้าที่ยังไม่ตอบ หรือ “หมดอายุ” เพื่อเสนอราคาใหม่", "Choose “All status” or one status — e.g. “Sent” to chase customers, “Expired” to re-quote.", "选择「全部状态」或单一状态，如「已发送」跟进未回复客户，「已过期」重新报价。"],
        tip: ["สถานะ “หมดอายุ” ระบบตั้งให้เองตามวันยืนราคา ไม่ต้องเปลี่ยนเอง · ใช้ตัวกรองนี้คู่กับปุ่มส่งออก เพื่อส่งรายการตามลูกค้าให้หัวหน้า", "“Expired” is set automatically from the valid date — no need to change it · combine this filter with Export to send a follow-up list to your supervisor.", "「已过期」根据有效期自动设置，无需手动 · 可配合导出，把跟进名单发给主管。"],
      },
      {
        target: "posx-quote-table",
        action: "click",
        title: ["เปิดใบเสนอราคา", "Open a quotation", "打开报价单"],
        body: ["ตารางแสดงเลขที่ ลูกค้า วันยืนราคา ยอด และสถานะ กดแถวเพื่อเปิดรายละเอียดทางขวา\nไอคอนลูกศรท้ายแถว = แปลงเป็นบิลได้ทันที", "The table shows number, customer, valid until, total and status. Tap a row to open details on the right.\nThe arrow icon at the end of a row converts it straight away.", "表格显示编号、客户、有效期、金额和状态，点行在右侧打开详情。\n行尾箭头图标可直接转单。"],
        tip: ["ไอคอนลูกศรท้ายแถวจะแปลงทันทีโดยไม่เปิดดู และล้างตะกร้าที่หน้าขายจริง — ตอนฝึกให้กดที่ตัวแถว อย่ากดลูกศร", "The arrow at the end of a row converts immediately without opening and clears the real sell-screen cart — while practising tap the row itself, not the arrow.", "行尾箭头会不打开直接转单，并清空销售页的真实购物车——练习时请点行本身，不要点箭头。"],
      },
      {
        target: "posx-quote-pipeline",
        title: ["ดูว่าอยู่ขั้นไหน", "See where it stands", "查看所处阶段"],
        body: ["แถบขั้นตอนด้านบนไฮไลต์ถึงขั้นปัจจุบัน ถ้าหมดอายุจะมีกรอบแดง “ใบเสนอราคานี้หมดอายุแล้ว”\nด้านล่างมีข้อมูลลูกค้า วันสร้าง รายการสินค้า และยอดสุทธิ", "The stepper highlights the current stage; an expired quote shows a red “This quotation has expired” box.\nBelow are customer info, created date, items and the grand total.", "顶部步骤条高亮当前阶段；过期会显示红框「此报价已过期」。\n下方为客户信息、创建时间、商品明细与应付金额。"],
        tip: ["ใบหมดอายุแล้วอย่าแปลงตรง ๆ — กด “ทำสำเนา” เพื่อยืนยันราคาและวันใหม่กับลูกค้าก่อน", "Don't convert an expired quote directly — “Duplicate” it to reconfirm price and dates with the customer first.", "过期报价不要直接转单——先「复制」并与客户重新确认价格和日期。"],
      },
      {
        target: "posx-quote-accept",
        title: ["ลูกค้าตกลง → ตอบรับ", "Customer agrees → Accepted", "客户同意 → 已接受"],
        body: ["เมื่อใบอยู่สถานะ “ส่งแล้ว” และลูกค้าตกลง กด “ตอบรับ” เพื่อบันทึกว่าลูกค้ายืนยันแล้ว รอแปลงเป็นบิล", "When a quote is “Sent” and the customer agrees, tap “Accepted” to record it, ready to convert.", "报价为「已发送」且客户同意时，点「已接受」记录，待转单。"],
        tip: ["ปุ่มนี้ขึ้นเฉพาะใบสถานะ “ส่งแล้ว” · กดตอบรับทันทีที่ลูกค้ายืนยัน จะได้รู้ว่าใบไหนรอแค่มาจ่ายเงิน · โหมดพาทำ: กดได้ ไม่บันทึกจริง", "Only shown on “Sent” quotes · mark it as soon as the customer confirms, so you know which ones just await payment · Practice mode: tap freely, nothing is saved.", "仅「已发送」的报价显示此按钮 · 客户确认后立即标记，便于知道哪些只等付款 · 练习模式：可点，不会保存。"],
      },
      {
        target: "posx-quote-duplicate",
        title: ["ทำสำเนาเพื่อแก้ราคา", "Duplicate to revise", "复制以修改"],
        body: ["ต้องเปลี่ยนราคาหรือใบหมดอายุ กด “ทำสำเนา” ได้ใบใหม่เลขใหม่ สถานะ “ร่าง” ยืนราคา 7 วันนับจากวันนี้ ใบเดิมยังอยู่เป็นหลักฐาน", "To change prices or renew an expired quote, tap “Duplicate”: a new number, status “Draft”, valid 7 days from today. The original stays as a record.", "需改价或续期时点「复制」：生成新编号、状态「草稿」、自今日起有效 7 天，原单保留备查。"],
        tip: ["ลูกค้าไม่เอาแล้ว กด “ยกเลิก” — ใบที่แปลงเป็นบิลหรือยกเลิกไปแล้วจะไม่มีปุ่มนี้", "If the customer drops out, tap “Cancel” — converted or cancelled quotes don't show this button.", "客户放弃时点「取消」；已成交或已取消的报价不显示此按钮。"],
      },
      {
        target: "posx-quote-convert",
        title: ["แปลงเป็นบิลขาย", "Convert to sale", "转为销售单"],
        body: ["กด “แปลงเป็นบิลขาย” ระบบจะล้างตะกร้าเดิม ใส่สินค้าตามจำนวนในใบ ใส่ชื่อ/เบอร์ลูกค้า ตั้งสถานะใบเป็น “แปลงเป็นบิล” แล้วพาไปหน้าขาย\nจากนั้นสแกน SN และรับเงินตามขั้นตอนขายปกติ\nโหมดพาทำ: อย่ากดปุ่มนี้ เพราะการล้างตะกร้าที่หน้าขายเกิดขึ้นจริง (อ่านแล้วกดถัดไป)", "Tap “Convert to sale”: the current cart is cleared, items are added with the quoted quantities, customer name/phone are filled, the quote is marked Converted and you go to the sell screen.\nThen scan SNs and take payment as usual.\nPractice mode: don't tap this — clearing the sell-screen cart really happens (just read and press Next).", "点「转为销售单」：清空当前购物车，按报价数量加入商品，填入客户姓名/电话，报价标为「已成交」并跳到销售页。\n之后照常扫 SN 并收款。\n练习模式：请勿点击——清空销售页购物车是真实发生的（阅读后点下一步）。"],
        tip: ["ตะกร้าเดิมจะถูกล้าง พักบิลก่อนถ้ามีของค้าง · ราคาในตะกร้าเป็นราคาขายปัจจุบัน ถ้าเคยเสนอราคาพิเศษต้องใส่ส่วนลดเอง", "The current cart is cleared — hold it first if needed · cart prices are current selling prices, so apply any special quoted price as a discount.", "当前购物车会被清空，如有商品请先挂单 · 购物车用当前售价，若报过特价需自行加折扣。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• กรองสถานะ “ส่งแล้ว” เพื่อตามลูกค้าทุกวัน\n• ลูกค้าตกลง → ตอบรับ → แปลงเป็นบิล → รับเงินที่หน้าขาย\n• ต้องแก้ราคา/หมดอายุ → ทำสำเนา\n• ดูอัตราปิดการขายเพื่อวัดผลการเสนอราคา", "• Filter “Sent” to chase customers daily\n• Agreed → Accepted → Convert → pay at the sell screen\n• Price change/expired → Duplicate\n• Watch the conversion rate to measure results", "• 每天筛选「已发送」跟进客户\n• 同意 → 已接受 → 转单 → 在销售页收款\n• 改价/过期 → 复制\n• 关注成交率衡量报价效果"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 8) สต๊อกสาขา
  // ------------------------------------------------------------------
  {
    id: "posx-stock",
    group: "stock",
    title: ["ดูสต๊อกสาขา (คงเหลือ / ขายได้ / ใกล้หมด)", "Branch stock (on hand / sellable / low)", "门店库存（现有 / 可售 / 偏低）"],
    summary: ["กรองของใกล้หมด/หมด ค้นสินค้า อ่านคอลัมน์คงเหลือ-จอง-ขายได้ และเปิดรายละเอียดรายสินค้า", "Filter low/out, search, read on hand vs held vs sellable, open item details", "筛选偏低/缺货、搜索商品、读懂现有/占用/可售并打开商品详情"],
    pages: ["/pos/stock"],
    start: "/pos/stock",
    minutes: 3,
    perm: "inventory.view",
    steps: [
      {
        title: ["สต๊อกของสาขาที่เลือก", "Stock of the selected branch", "所选门店库存"],
        body: ["หน้านี้ใช้ดูยอดอย่างเดียว ยอดจะเปลี่ยนจากการขาย คืน รับของ รับโอน นับสต๊อก และปรับสต๊อก\nถ้าเห็นยอดไม่ตรงกับของจริง ให้ใช้เมนู “ตรวจนับ” หรือ “ปรับสต๊อก” ไม่ใช่แก้ที่หน้านี้", "This page is view-only. Quantities change through sales, returns, goods receipts, transfers, counts and adjustments.\nIf numbers don't match the shelf, use “Stock count” or “Stock adjustment” — not this page.", "此页仅供查看。库存因销售、退货、入库、调拨、盘点和调整而变化。\n若与实物不符，请用「盘点」或「库存调整」，不要在此修改。"],
      },
      {
        target: "posx-stock-stats",
        title: ["สรุปจำนวน", "Counts", "数量汇总"],
        body: ["จำนวน SKU ที่สาขามี · ใกล้หมด (ถึงจุดสั่งซื้อ) · หมดแล้ว — กล่องเป็นสีเตือนเมื่อมีรายการ", "SKUs in this branch · low (at reorder point) · out — boxes turn to warning colours when there are items.", "本店 SKU 数 · 偏低（达到补货点）· 缺货 — 有数据时方框变为警示色。"],
        tip: ["ตัวเลขนับเฉพาะสาขาที่เลือกอยู่ — อยากรู้ว่าสาขาอื่นมีไหม ให้เปิดรายละเอียดสินค้าแล้วดูแท็บ “ตามสาขา”", "Counts cover only the selected branch — to see other branches, open an item and use the “By location” tab.", "只统计当前所选门店——想看其他门店，打开商品详情的「按门店」标签。"],
      },
      {
        target: "posx-stock-view",
        title: ["ดูเฉพาะของที่ต้องระวัง", "Focus on what matters", "只看需关注的"],
        body: ["ทั้งหมด / ใกล้หมด / หมด — ตารางเรียงจากคงเหลือน้อยไปมากเสมอ ของที่ต้องรีบเติมจึงอยู่บนสุด", "All / Low / Out — the table is always sorted from least to most on hand, so what needs restocking is on top.", "全部 / 偏低 / 缺货 — 表格始终按现有量从少到多排序，急需补货的在最上面。"],
        tip: ["ทุกเช้าเลือก “หมด” แล้วจดรายการส่งหัวหน้าขอโอน ก่อนลูกค้ามาถามหา", "Every morning pick “Out” and list them for your supervisor to request transfers — before customers ask.", "每天早上选「缺货」并把清单交给主管申请调拨——赶在顾客询问之前。"],
      },
      {
        target: "posx-stock-category",
        title: ["กรองตามหมวด", "Filter by category", "按分类筛选"],
        body: ["เลือกหมวดสินค้าเพื่อดูทีละกลุ่ม เช่น ตอนจัดชั้นหรือเช็กของก่อนโปรโมชัน", "Pick a category to check one group at a time — handy when arranging shelves or before a promotion.", "选择分类逐组查看，适合整理货架或促销前检查。"],
        tip: ["ตัวกรองหมวดกับช่องค้นหาทำงานพร้อมกัน — ค้นแล้วไม่เจอ ให้ตั้งหมวดกลับเป็น “ทั้งหมด” ก่อน", "The category filter and search combine — if a search finds nothing, set the category back to “All” first.", "分类筛选与搜索同时生效——搜不到时先把分类改回「全部」。"],
      },
      {
        target: "posx-stock-search",
        action: "input",
        expect: { minLength: 2, example: ["MOVA", "MOVA", "MOVA"] },
        title: ["ค้นหาสินค้า", "Search", "搜索商品"],
        body: ["ลองพิมพ์ SKU หรือชื่อสินค้า (ไทย/อังกฤษได้ทั้งคู่) ในช่องนี้ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ตารางกรองให้ทันที", "Try typing a SKU or product name (Thai or English) here (optional — press Next for a sample); the table filters instantly.", "试着输入 SKU 或商品名（泰文/英文均可）（非必填——点下一步填入示例），表格即时筛选。"],
        tip: ["ค้นด้วย SKU แม่นกว่าชื่อ เพราะชื่อรุ่นคล้ายกันหลายตัว · ลบคำค้นทิ้งเมื่อจะกลับไปดูทั้งหมด", "SKU searches are more precise than names, since model names look alike · clear the box to see everything again.", "用 SKU 搜索比名称更准确，因为型号名相近 · 清空搜索框即可看回全部。"],
      },
      {
        target: "posx-stock-table",
        title: ["อ่านคอลัมน์ให้ถูก", "Read the columns", "读懂各列"],
        body: ["คงเหลือ = ของที่อยู่ในสาขา · จอง/พักตรวจ = ของที่ถูกกันไว้ (ใบโอนขาออกที่ยังไม่ส่ง + ของพักตรวจ) · ขายได้ = คงเหลือ − จอง/พักตรวจ\nจุดสั่งซื้อ = ระดับที่ควรเติม · ต้นทุนแสดงเฉพาะคนที่มีสิทธิ์ดูต้นทุน", "On hand = units in the branch · Held = reserved (outgoing transfers not yet shipped + quarantine) · Sellable = on hand − held.\nReorder = level to restock at · Cost shows only with cost permission.", "现有 = 门店内数量 · 占用 = 被预留（未发出的调出单 + 待检）· 可售 = 现有 − 占用。\n补货点 = 应补货水平 · 成本仅有成本权限者可见。"],
        tip: ["บอกลูกค้าตามช่อง “ขายได้” ไม่ใช่ “คงเหลือ” เพราะของที่จองไว้ขายไม่ได้", "Quote customers the “Sellable” figure, not “On hand” — held units can't be sold.", "回答顾客时以「可售」为准，而非「现有」，被占用的不能卖。"],
      },
      {
        target: "posx-stock-row",
        action: "click",
        title: ["เปิดรายละเอียดสินค้า", "Open item details", "打开商品详情"],
        body: ["กดแถวสินค้าเพื่อเปิดแผงรายละเอียดทางขวา", "Tap a product row to open the details panel on the right.", "点商品行在右侧打开详情面板。"],
        tip: ["ตอนฝึกกดแถวบนสุดได้เลย — การเปิดดูไม่เปลี่ยนข้อมูลอะไร", "While practising, just tap the top row — viewing changes nothing.", "练习时点第一行即可——查看不会改变任何数据。"],
      },
      {
        target: "posx-stock-drawer",
        title: ["รายละเอียดรายสินค้า", "Item details", "商品详情"],
        body: ["แท็บด้านบน: ภาพรวม (คงเหลือ ขาย/วัน พอขายกี่วัน รวมทุกสาขา ขาย 30 วัน รับประกัน) · ตามสาขา (สาขาอื่นมีเท่าไร) · Ledger (ความเคลื่อนไหว) · Serial (SN ที่ขายไปแล้ว)\nถ้าคาดว่าจะหมดเร็ว ระบบแนะนำให้เติมหรือขอโอนจากสาขาที่มีมากที่สุด", "Tabs: Overview (on hand, sales/day, days of stock, all branches, sold 30d, warranty) · By location (other branches) · Ledger (movements) · Serial (sold SNs).\nIf a stockout is near, it suggests restocking or a transfer from the branch with the most.", "标签：概览（现有、日均、可售天数、全门店、30 天销量、保修）· 按门店（其他门店数量）· Ledger（流水）· Serial（已售 SN）。\n若预计很快缺货，会建议补货或从库存最多的门店调拨。"],
        tip: ["ลูกค้าอยากได้แต่สาขาเราหมด เปิดแท็บ “ตามสาขา” บอกลูกค้าได้ทันทีว่าสาขาไหนมี หรือขอโอนมาให้", "Customer wants it but you're out? “By location” tells you right away which branch has it, or request a transfer.", "顾客想要但本店缺货？「按门店」可立即告诉顾客哪家店有货，或申请调拨。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• เริ่มที่ “ใกล้หมด/หมด” ทุกเช้า\n• ตอบลูกค้าด้วยช่อง “ขายได้”\n• ของหมด → แท็บ “ตามสาขา” ดูว่าสาขาไหนมี แล้วขอโอน\n• ยอดไม่ตรง → ตรวจนับ / ปรับสต๊อก", "• Start each morning with Low/Out\n• Answer customers with “Sellable”\n• Out of stock → “By location” to find another branch, then request a transfer\n• Numbers wrong → count / adjust", "• 每天早上先看「偏低/缺货」\n• 用「可售」回答顾客\n• 缺货 →「按门店」找有货门店并申请调拨\n• 数量不符 → 盘点 / 调整"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 9) ปรับสต๊อก — ขอปรับ
  // ------------------------------------------------------------------
  {
    id: "posx-adjust-request",
    group: "stock",
    title: ["ขอปรับสต๊อก (ของเสีย / หาย / พบเพิ่ม / แก้ยอด)", "Request a stock adjustment", "申请库存调整"],
    summary: ["เลือกเหตุผล → เพิ่มสินค้าและจำนวน (สแกน SN ถ้าตัดออก) → ส่งขออนุมัติ — สต๊อกเปลี่ยนหลังอนุมัติเท่านั้น", "Pick a reason → add items and qty (scan SNs when deducting) → submit — stock changes only after approval", "选原因 → 添加商品与数量（扣减时扫 SN）→ 提交审批 — 审批后才变更库存"],
    pages: ["/pos/adjust"],
    start: "/pos/adjust",
    minutes: 3,
    perm: "inventory.adjust",
    steps: [
      {
        title: ["ปรับสต๊อกต้องมีคนอนุมัติ", "Adjustments need an approver", "库存调整需审批"],
        body: ["ใช้เมื่อยอดต้องเปลี่ยนโดยไม่มีการขาย/โอน เช่น ของตกแตก หาย หมดอายุ เอาไปเป็นตัวโชว์ หรือพบของเพิ่ม\nในระบบจริง: พนักงานส่ง “ใบขอปรับ” → หัวหน้าหรือผู้มีสิทธิ์ (ไม่ใช่คนขอ) อนุมัติ → สต๊อกเปลี่ยนครั้งเดียว", "Use it when stock must change without a sale/transfer — broken, lost, expired, taken as a display unit, or extra found.\nIn live mode: staff submit a request → a supervisor/approver (not the requester) approves → stock changes once.", "适用于无销售/调拨但库存需变动的情况：摔坏、丢失、过期、转作展示机或发现多余。\n正式系统：员工提交申请 → 主管/有权限者（非申请人）批准 → 库存变更一次。"],
        tip: ["สาขาที่ผูกคลังกลาง OneWarehouse ต้องปรับยอดที่ OneWarehouse (POS ไม่แก้ยอดเอง)", "Branches linked to OneWarehouse adjust in OneWarehouse — POS doesn't change their stock.", "绑定 OneWarehouse 中央仓的门店须在 OneWarehouse 调整（POS 不自行修改）。"],
      },
      {
        target: "posx-adjust-tabs",
        title: ["ขอปรับ / ใบขอปรับ", "Request / Requests", "申请调整 / 调整申请单"],
        body: ["แท็บ “ขอปรับ” = สร้างใบใหม่ · แท็บ “ใบขอปรับ” = ดูใบที่ส่งไปแล้ว ตัวเลขสีส้มคือใบที่ยังรออนุมัติ", "“Request” = create a new one · “Requests” = see submitted ones; the orange number counts those pending.", "「申请调整」= 新建 ·「调整申请单」= 查看已提交，橙色数字为待审批数量。"],
        tip: ["โหมดพาทำ: กรอกได้ทุกช่องและกดส่งได้ ใบขอปรับไม่ถูกส่งจริง สต๊อกไม่เปลี่ยน", "Practice mode: fill everything and even submit — no request is really sent and stock doesn't change.", "练习模式：可填写并提交——不会真正提交申请，库存不变。"],
      },
      {
        target: "posx-adjust-reason",
        title: ["เลือกเหตุผล", "Choose a reason", "选择原因"],
        body: ["ของเสีย/ชำรุด · สูญหาย · หมดอายุ/เสื่อมสภาพ · ใช้ภายใน/ตัวโชว์ = ตัดออก\nพบสินค้าเพิ่ม = เพิ่มเข้า · แก้ยอดผิด = เพิ่มหรือลดได้ (ใส่ + / −)\nใต้ช่องจะบอกผลของเหตุผลที่เลือก เช่น “ตัดออก · SN เป็นสถานะชำรุด”", "Damaged · Lost · Expired · Internal use/display = deduct.\nFound extra = add · Correct wrong count = add or deduct (+ / −).\nThe hint below explains the effect, e.g. “Deduct · SN marked damaged”.", "损坏 · 丢失 · 过期/变质 · 内部使用/展示机 = 扣减。\n发现多余 = 增加 · 更正错误数量 = 可增可减（+ / −）。\n下方提示会说明效果，如「扣减 · SN 标记为损坏」。"],
        tip: ["สินค้ามี SN ที่ “พบเพิ่ม” ให้ใช้การรับสินค้าเข้าแทน", "For serial items that turn up extra, use goods receipt instead.", "多出来的 SN 商品请改用入库。"],
      },
      {
        target: "posx-adjust-note",
        action: "input",
        expect: { minLength: 3, example: ["ตกแตกระหว่างจัดเรียง", "Dropped while shelving", "上架时摔坏"] },
        title: ["หมายเหตุ", "Note", "备注"],
        body: ["ลองพิมพ์สั้น ๆ ว่าเกิดอะไรขึ้น (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nช่องนี้บังคับกรอกเมื่อเลือก “แก้ยอดผิด” หรือ “ใช้ภายใน / ตัวโชว์” (หัวช่องจะมี * )", "Try briefly typing what happened (optional — press Next for a sample).\nIt's required for “Correct wrong count” and “Internal use / display unit” (the label shows *).", "试着简要说明经过（非必填——点下一步填入示例）。\n选择「更正错误数量」或「内部使用 / 展示机」时必填（标题带 *）。"],
        tip: ["เขียนให้คนอนุมัติเข้าใจโดยไม่ต้องถาม: เกิดอะไร เมื่อไร ใครพบ — เช่น “ตกแตกตอนจัดชั้น 3 ธ.ค. น้องเอพบ เก็บซากไว้หลังร้าน”", "Write so the approver needn't ask: what, when, who found it — e.g. “dropped while shelving on 3 Dec, found by A, remains kept in back room”.", "写到审批人无需追问：发生什么、何时、谁发现——如「12 月 3 日上架摔坏，A 发现，残件放在后仓」。"],
      },
      {
        target: "posx-adjust-search",
        action: "input",
        expect: { minLength: 2, example: ["MOVA", "MOVA", "MOVA"] },
        title: ["เพิ่มสินค้า", "Add items", "添加商品"],
        body: ["ลองพิมพ์ SKU หรือชื่อสินค้าในช่องค้นหา (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ผลค้นหาจะขึ้นด้านล่าง พร้อมยอดคงเหลือ และป้าย SN ถ้าเป็นสินค้ามี SN", "Try typing a SKU or name in the search box (optional — press Next for a sample). Results appear below with on-hand qty and an SN tag for serial items.", "试着在搜索框输入 SKU 或名称（非必填——点下一步填入示例），下方显示结果及现有数量，SN 商品带 SN 标签。"],
        tip: ["สินค้าที่อยู่ในรายการแล้วจะจางในผลค้นหา กดซ้ำไม่ได้ — ต้องการเพิ่มจำนวนให้แก้ในบรรทัดเดิม", "Items already on the list are greyed out in results — change the qty on the existing line instead.", "已在列表中的商品在结果中变灰，不能重复添加——请在原行修改数量。"],
      },
      {
        target: "posx-adjust-picks",
        action: "click",
        title: ["กดสินค้าจากผลค้นหา", "Tap a result to add it", "点结果添加"],
        body: ["กดแถวสินค้าที่ต้องการ สินค้าจะลงตารางด้านล่างและช่องค้นหาจะว่างให้ค้นตัวถัดไป", "Tap the product you want: it drops into the table below and the search clears for the next one.", "点所需商品，它会加入下方表格，搜索框清空以便搜下一个。"],
        tip: ["ดู SKU และยอดคงเหลือในแถวให้แน่ใจว่าเลือกถูกรุ่น (สี/ความจุต่างกันคือคนละ SKU) · ไม่มีผลค้นหาขึ้น ให้กดถัดไปเพื่ออ่านต่อ", "Check the SKU and on-hand qty to be sure it's the right variant (different colour/capacity = different SKU) · no results? Press Next to read on.", "核对 SKU 与现有数量，确认是正确型号（颜色/容量不同即不同 SKU）· 没有结果时点下一步继续。"],
      },
      {
        target: "posx-adjust-lines",
        action: "input",
        expect: { pattern: "^-?\\d+(\\.\\d+)?$", example: ["1", "1", "1"] },
        title: ["ใส่จำนวนและสแกน SN", "Enter qty and scan SNs", "填写数量并扫 SN"],
        body: ["ในบรรทัดสินค้า ลองใส่จำนวนที่ลด/เพิ่ม เช่น 1 (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) แล้วดูคอลัมน์ “หลังปรับ” และมูลค่าตามต้นทุน ถ้าหลังปรับติดลบจะเป็นสีแดง\nสินค้า SN ที่ตัดออก จะมีช่องสแกน SN ขึ้นใต้ชื่อสินค้า ต้องสแกนให้ครบจำนวน (คั่นด้วยเว้นวรรค)", "On the product line, try entering the qty to deduct/add, e.g. 1 (optional — press Next and we'll fill it), then check the “After” column and cost value; negative results show in red.\nFor serial items being deducted, an SN box appears under the name — scan one per unit (space-separated).", "在商品行试着填写扣减/增加数量，如 1（非必填——点下一步自动填入），再查看「调整后」和成本金额，负数显示红色。\n扣减 SN 商品时，名称下方会出现 SN 栏，须按数量扫齐（空格分隔）。"],
        tip: ["เหตุผล “แก้ยอดผิด” ใส่ − นำหน้าเพื่อลด ไม่ใส่ = เพิ่ม · เหตุผลอื่นใส่เลขบวกเสมอ ระบบรู้ทิศทางจากเหตุผลเอง · บรรทัดที่จำนวนเป็น 0 จะทำให้ปุ่มส่งกดไม่ได้", "With “Correct wrong count” put − in front to deduct, none = add · other reasons always take a positive number; the direction comes from the reason · any line at 0 keeps Submit disabled.", "「更正错误数量」前加 − 表示扣减，不加为增加 · 其他原因一律填正数，方向由原因决定 · 任一行为 0 时无法提交。"],
      },
      {
        target: "posx-adjust-submit",
        action: "click",
        title: ["ส่งขออนุมัติ", "Submit for approval", "提交审批"],
        body: ["กด “ส่งขออนุมัติ” จะได้เลขที่ใบขอปรับ แล้วระบบพาไปแท็บ “ใบขอปรับ”\nสต๊อกยังไม่เปลี่ยนจนกว่าจะอนุมัติ และระบบกันสต๊อกติดลบทั้งตอนขอและตอนอนุมัติ\nโหมดพาทำ: กดได้ ระบบจำลองให้ดู ไม่ส่งใบจริง", "Tap “Submit for approval” to get a request number; you're taken to “Requests”.\nStock doesn't change until approved, and negative stock is blocked at both request and approval.\nPractice mode: you can tap it — simulated, nothing is sent.", "点「提交审批」获得申请编号，并跳到「调整申请单」。\n批准前库存不变，申请和审批时都会防止负库存。\n练习模式：可点击——仅模拟，不会真正提交。"],
        tip: ["ปุ่มจาง = ยังไม่มีรายการ หรือมีบรรทัดที่จำนวนเป็น 0 · ดูกล่อง “มูลค่าที่ปรับ (ต้นทุน)” เหนือปุ่มก่อนส่ง ถ้าตัวเลขสูงผิดปกติ ให้ตรวจจำนวนอีกครั้ง", "Greyed out = no lines yet, or a line at 0 · check “Adjusted value (cost)” above the button — if it's unusually large, recheck the quantities.", "按钮变灰 = 尚无明细或有数量为 0 的行 · 提交前看按钮上方「调整金额（成本）」，若异常偏大请重查数量。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• เหตุผล → หมายเหตุ → เพิ่มสินค้า → จำนวน/SN → ส่งขออนุมัติ\n• ตามสถานะที่แท็บ “ใบขอปรับ” ยกเลิกใบของตัวเองได้ตอนยังรออนุมัติ\n• ห้ามอนุมัติใบของตัวเอง ต้องให้คนอื่นอนุมัติ", "• Reason → note → items → qty/SN → submit\n• Track it in “Requests”; you can cancel your own while pending\n• You can't approve your own — someone else must", "• 原因 → 备注 → 添加商品 → 数量/SN → 提交\n• 在「调整申请单」跟踪，待审批时可取消自己的申请\n• 不能审批自己的申请，须由他人审批"],
        tip: ["โหมดสาธิต (ไม่ใช่ระบบจริง) หน้านี้เป็นตารางปรับยอดแบบบันทึกทันทีโดยไม่ต้องอนุมัติ", "In demo mode this page is a direct adjustment table that saves immediately, without approval.", "演示模式下此页为直接调整表，保存即生效，无需审批。"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 10) ปรับสต๊อก — อนุมัติ
  // ------------------------------------------------------------------
  {
    id: "posx-adjust-approve",
    group: "stock",
    title: ["อนุมัติใบขอปรับสต๊อก (หัวหน้า)", "Approve stock adjustments (supervisor)", "审批库存调整（主管）"],
    summary: ["ตรวจใบที่รออนุมัติ → อนุมัติ (ปรับสต๊อกทันที) หรือไม่อนุมัติพร้อมเหตุผล", "Review pending requests → approve (stock changes now) or reject with a reason", "审核待审批申请 → 批准（立即调整库存）或填写原因驳回"],
    pages: ["/pos/adjust"],
    start: "/pos/adjust",
    minutes: 2,
    perm: "inventory.adjust_approve",
    steps: [
      {
        title: ["คนขอกับคนอนุมัติต้องเป็นคนละคน", "Requester and approver must differ", "申请人与审批人须不同"],
        body: ["การอนุมัติคือการยืนยันว่าของเสีย/หาย/พบเพิ่มจริง เพราะเมื่ออนุมัติ ระบบจะปรับสต๊อกและมูลค่าทันที\nใบที่คุณขอเอง จะอนุมัติไม่ได้ ต้องให้ผู้มีสิทธิ์คนอื่นอนุมัติ", "Approving confirms the damage/loss/extra is real — stock and value change immediately on approval.\nYou can't approve your own request; another approver must.", "批准即确认损坏/丢失/多余属实，批准后系统立即调整库存与金额。\n自己提交的申请不能自己批准，须由其他有权限者审批。"],
      },
      {
        target: "posx-adjust-tabs",
        action: "click",
        title: ["ไปที่ “ใบขอปรับ”", "Go to “Requests”", "进入「调整申请单」"],
        body: ["กดแท็บ “ใบขอปรับ” ตัวเลขสีส้มคือจำนวนใบที่รออนุมัติ", "Tap the “Requests” tab; the orange number is how many are pending.", "点「调整申请单」标签，橙色数字为待审批数量。"],
        tip: ["ตัวเลขสีส้มไม่ขึ้น = ไม่มีใบรออนุมัติ ตอนฝึกยังกดดูได้ แต่ขั้นอนุมัติจะแสดงเป็นคำอธิบาย", "No orange number = nothing pending; while practising you can still look, but the approve steps show as explanations.", "没有橙色数字 = 无待审批；练习时仍可查看，但审批步骤将以说明形式显示。"],
      },
      {
        target: "posx-adjust-filter",
        title: ["รออนุมัติ / ทั้งหมด", "Pending / All", "待审批 / 全部"],
        body: ["เริ่มที่ “รออนุมัติ” เพื่อเคลียร์งาน · เลือก “ทั้งหมด” เมื่อต้องการดูย้อนหลังว่าใครอนุมัติหรือไม่อนุมัติอะไร", "Start with “Pending” to clear the queue · choose “All” to review who approved or rejected what.", "先看「待审批」清理队列 · 选「全部」可回查谁批准或驳回了什么。"],
        tip: ["ใช้ “ทั้งหมด” ตรวจย้อนหลังเป็นประจำ ถ้าเหตุผลเดิม (เช่น สูญหาย) เกิดซ้ำที่สินค้าหรือคนเดิม ควรหาสาเหตุ", "Review “All” regularly — if the same reason (e.g. lost) keeps hitting the same product or person, look into why.", "定期查看「全部」——若同一原因（如丢失）反复出现在同一商品或人员，应查明原因。"],
      },
      {
        target: "posx-adjust-list",
        title: ["อ่านใบขอปรับ", "Read each request", "阅读申请单"],
        body: ["แต่ละแถว: เลขที่และเวลา · เหตุผลและหมายเหตุ · รายการ (SKU ±จำนวน และ SN) · มูลค่าตามต้นทุน (ลบ = เสียหาย) · ผู้ขอ/ผู้ตัดสิน · สถานะ", "Each row: number and time · reason and note · items (SKU ±qty and SNs) · value at cost (negative = loss) · requester/decider · status.", "每行：编号与时间 · 原因与备注 · 明细（SKU ±数量及 SN）· 成本金额（负数=损失）· 申请人/决定人 · 状态。"],
        tip: ["ก่อนอนุมัติ ควรดูของจริงหรือหลักฐาน โดยเฉพาะรายการมูลค่าสูงหรือ SN ที่หาย", "Check the physical goods or evidence first, especially for high value or missing SNs.", "批准前应查看实物或凭证，尤其是高价值或 SN 丢失的项目。"],
      },
      {
        target: "posx-adjust-approve",
        action: "click",
        title: ["อนุมัติ หรือ ไม่อนุมัติ", "Approve or reject", "批准或驳回"],
        body: ["ปุ่มเขียว “อนุมัติ” = ยอมรับ · ปุ่ม X = ไม่อนุมัติ — กดแล้วหน้าต่างยืนยันจะเปิดขึ้น (ยังไม่มีอะไรเปลี่ยน)\nใบของตัวเองจะไม่มีปุ่มนี้ (ขึ้นว่า “ให้คนอื่นอนุมัติ”) แต่กด “ยกเลิก” ใบของตัวเองได้", "Green “Approve” = accept · X = reject — either opens a confirm window (nothing changes yet).\nYour own requests don't show these buttons (“Needs another approver”), but you can “Cancel” them.", "绿色「批准」= 同意 · X = 驳回——点后会打开确认窗口（尚未生效）。\n自己的申请不显示这些按钮（显示「需由他人审批」），但可「取消」。"],
      },
      {
        target: "posx-adjust-decide",
        action: "input",
        expect: { minLength: 3, example: ["ตรวจของจริงแล้ว ตรงตามที่แจ้ง", "Goods checked, matches the request", "已核实实物，与申请一致"] },
        title: ["ยืนยันการตัดสิน", "Confirm the decision", "确认决定"],
        body: ["หน้าต่างยืนยันแสดงเหตุผล รายการ มูลค่า และผู้ขอ ลองพิมพ์หมายเหตุ (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้)\nอนุมัติ: หมายเหตุไม่บังคับ · ไม่อนุมัติ: ต้องใส่เหตุผลอย่างน้อย 3 ตัวอักษร", "The confirm window shows reason, items, value and requester. Try typing a note (optional — press Next for a sample).\nApprove: note optional · Reject: a reason of at least 3 characters is required.", "确认窗口显示原因、明细、金额和申请人。试着填写备注（非必填——点下一步填入示例）。\n批准：备注可选 · 驳回：须填写至少 3 个字符的原因。"],
        tip: ["ไม่อนุมัติ ให้เขียนว่าต้องแก้อะไร เช่น “แนบรูปของเสียก่อน” คนขอจะได้ส่งใบใหม่ได้ถูก", "When rejecting, say what to fix — e.g. “attach a photo of the damage first” — so the requester can resubmit correctly.", "驳回时写明需修改什么，如「请先附上损坏照片」，便于申请人正确重提。"],
      },
      {
        target: "posx-adjust-confirm",
        action: "click",
        title: ["กดยืนยัน", "Confirm", "确认"],
        body: ["อนุมัติ: กด “ยืนยันอนุมัติ + ปรับสต๊อก” สต๊อกและมูลค่าเปลี่ยนทันที · ไม่อนุมัติ: กด “ยืนยันไม่อนุมัติ” (กดได้เมื่อเหตุผลครบ 3 ตัวอักษร)\nโหมดพาทำ: กดได้ ระบบจำลองให้ดู สต๊อกไม่เปลี่ยนจริง", "Approve: tap “Confirm approve + adjust stock” — stock and value change immediately · Reject: tap “Confirm reject” (enabled once the reason has 3 characters).\nPractice mode: tap freely — simulated, stock doesn't really change.", "批准：点「确认批准并调整库存」，库存与金额立即变更 · 驳回：点「确认不批准」（原因满 3 个字符后可点）。\n练习模式：可点击——仅模拟，库存不会真正变更。"],
        tip: ["อนุมัติแล้วย้อนกลับไม่ได้ ถ้าอนุมัติผิด ต้องให้ส่งใบขอปรับใหม่ในทิศตรงข้าม · ระบบยังกันสต๊อกติดลบตอนอนุมัติ ถ้าขึ้นเตือนให้ตรวจยอดคงเหลือปัจจุบัน", "Approval can't be undone; a wrong one needs a new request in the opposite direction · negative stock is still blocked at approval — if warned, check the current on-hand.", "批准后无法撤销，批错需反向再提申请 · 审批时仍防止负库存，若提示请核对当前库存。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• ใบขอปรับ → รออนุมัติ → ตรวจของจริง → อนุมัติ/ไม่อนุมัติ\n• อนุมัติ = ปรับสต๊อกทันที และระบบยังกันสต๊อกติดลบ\n• ไม่อนุมัติต้องมีเหตุผล · ห้ามอนุมัติใบตัวเอง", "• Requests → Pending → check goods → approve/reject\n• Approve = stock changes now; negative stock is still blocked\n• Rejections need a reason · never approve your own", "• 调整申请单 → 待审批 → 核实实物 → 批准/驳回\n• 批准即刻调整库存，仍会防止负库存\n• 驳回须写原因 · 不得审批自己的申请"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 11) ตรวจรายการรับชำระ (กันเก็บเงินซ้ำ)
  // ------------------------------------------------------------------
  {
    id: "posx-recovery",
    group: "pos",
    title: ["ตรวจรายการรับชำระที่ค้าง (กันเก็บเงินซ้ำ)", "Checkout recovery (avoid double charging)", "收款核查（避免重复收款）"],
    summary: ["เน็ตหลุด/ปิดหน้าจอระหว่างรับเงิน → ตรวจผลเดิมก่อน → รับทราบบิลที่บันทึกแล้ว หรือปลดจองถ้ายังไม่ได้รับเงิน", "Connection lost or screen closed mid-payment → check the earlier result → acknowledge a recorded sale or release if unpaid", "收款中断网或关闭页面 → 先核查原结果 → 确认已记录单据，或在未收款时解除预留"],
    pages: ["/pos/recovery"],
    start: "/pos/recovery",
    minutes: 3,
    perm: "pos.sell",
    steps: [
      {
        title: ["ทำไมต้องตรวจก่อนรับเงินใหม่", "Why check before charging again", "为何重收前要先核查"],
        body: ["ทุกครั้งที่กดชำระเงิน ระบบจองรายการไว้ที่เซิร์ฟเวอร์กลาง ถ้าเน็ตหลุด เครื่องค้าง หรือปิดหน้าจอระหว่างรับเงิน บิลอาจถูกบันทึกไปแล้วหรือยังไม่บันทึกก็ได้\nหน้านี้แสดงรายการของคุณในสาขาปัจจุบัน ให้ตรวจผลก่อน จะได้ไม่เก็บเงินลูกค้าซ้ำ", "Each checkout is reserved on the central server. If the connection drops, the device freezes or the screen closes mid-payment, the bill may or may not have been recorded.\nThis page lists your checkouts in the current branch so you can check before charging the customer again.", "每次收款都会在中央服务器预留。若收款中断网、设备卡住或页面关闭，单据可能已记录也可能未记录。\n此页列出您在当前门店的项目，重收前先核查，避免重复收款。"],
        tip: ["ใช้กับระบบจริงเท่านั้น · เปิดได้จากเมนู “ตรวจรายการรับชำระ” บนแถบด้านบน", "Live mode only · open it from “Checkout recovery” in the top bar.", "仅正式系统可用 · 从顶部「收款核查」进入。"],
      },
      {
        target: "posx-recovery-refresh",
        title: ["ตรวจสอบล่าสุด", "Refresh", "刷新"],
        body: ["กด “ตรวจสอบล่าสุด” เพื่อดึงสถานะล่าสุดจากเซิร์ฟเวอร์ทุกครั้งก่อนตัดสินใจ", "Tap “Refresh” to pull the latest status from the server before deciding anything.", "做任何决定前先点「刷新」获取服务器最新状态。"],
        tip: ["กดซ้ำได้ไม่เสียอะไร — กดทุกครั้งก่อนตัดสินใจ โดยเฉพาะถ้าเพิ่งต่อเน็ตกลับมา", "Refreshing is harmless — do it every time before deciding, especially right after the connection comes back.", "刷新无副作用——每次决定前都刷新，尤其是刚恢复网络时。"],
      },
      {
        target: "posx-recovery-kpi",
        title: ["3 สถานะ", "Three statuses", "三种状态"],
        body: ["รอตรวจสอบ / กำลังรับชำระ = ยังไม่จบ ต้องตรวจ · บันทึกกลางแล้ว = มีบิลในระบบแล้ว · ยกเลิกก่อนรับเงิน = ปลดจองแล้ว ไม่มีบิล", "Active / needs review = unfinished, check it · Recorded centrally = the bill exists · Released unpaid = released, no bill.", "待核查 / 收款中 = 未完成需核查 · 已中央记录 = 已有单据 · 收款前取消 = 已解除预留、无单据。"],
        tip: ["ก่อนปิดกะ “รอตรวจสอบ / กำลังรับชำระ” ควรเหลือ 0 — ถ้ายังมี ให้จัดการให้จบหรือแจ้งหัวหน้า", "Before closing the shift, “needs review / in progress” should be 0 — finish them or escalate.", "交班前「待核查 / 收款中」应为 0——请处理完毕或上报。"],
      },
      {
        target: "posx-recovery-warning",
        title: ["บันทึกกลาง ≠ เงินเข้าบัญชี", "Recorded ≠ money in the bank", "已记录 ≠ 已到账"],
        body: ["“บันทึกกลางแล้ว” ยืนยันแค่ว่ามีบิลใน POS ไม่ได้แปลว่าเงินเข้าบัญชีธนาคารแล้ว\nถ้าลูกค้าถูกหักเงินแต่รายการยังไม่จบ ให้ตรวจสลิป/เครื่อง EDC และแจ้งหัวหน้า ห้ามเรียกเก็บใหม่โดยไม่ตรวจสอบ", "“Recorded centrally” confirms a POS bill, not bank settlement.\nIf the customer was charged but the checkout didn't finish, check the slip/EDC terminal and tell your supervisor — never charge again without checking.", "「已中央记录」只确认 POS 有单据，不代表款项已到银行。\n若顾客已被扣款但交易未完成，请核对凭条/EDC 并通知主管，未经核查不得重新收款。"],
      },
      {
        target: "posx-recovery-list",
        title: ["อ่านแต่ละรายการ", "Read each item", "阅读每个项目"],
        body: ["แต่ละการ์ดบอกสถานะ (กำลังรับชำระ / หมดเวลาจอง · รอตรวจผล / บันทึกกลางแล้ว / ยกเลิกก่อนรับเงิน) เลขบิลหรือรหัสรายการ เวลา สินค้า ยอดที่บันทึกรับชำระแล้ว SN และยอดรวม", "Each card shows status (in progress / expired · review / recorded / released), bill no. or ID, time, items, recorded payments, SNs and total.", "每张卡片显示状态（收款中 / 预留超时 · 待核查 / 已中央记录 / 收款前取消）、单号或编号、时间、商品、已记录收款、SN 和总额。"],
        tip: ["เทียบยอดและเวลาบนการ์ดกับสลิปโอน/ใบ EDC ที่ลูกค้าถืออยู่ เพื่อยืนยันว่าเป็นรายการเดียวกันก่อนตัดสินใจ", "Match the amount and time on the card with the customer's transfer slip/EDC receipt to confirm it's the same transaction before deciding.", "决定前将卡片上的金额与时间与顾客的转账凭证/EDC 单核对，确认是同一笔交易。"],
      },
      {
        target: "posx-recovery-ack",
        title: ["บันทึกกลางแล้ว → รับทราบ", "Recorded → acknowledge", "已记录 → 确认"],
        body: ["กด “รับทราบผลบันทึกบิล” ระบบจะล้างการรับชำระที่ค้างในเครื่องนี้ (และตะกร้าถ้าเป็นรายการเดียวกัน)\nบิลนี้ขายสำเร็จแล้ว ไม่ต้องรับเงินซ้ำ", "Tap “Acknowledge recorded sale” to clear the stuck checkout on this device (and the cart if it's the same one).\nThe sale is done — do not collect payment again.", "点「确认已记录单据」会清除本机卡住的收款（若为同一单也会清空购物车）。\n该单已成交，请勿重复收款。"],
        tip: ["ถ้าบิลบันทึกแล้ว ให้พิมพ์/ส่งใบเสร็จจากหน้าบิลขายแทนการขายใหม่ — ลูกค้าได้ใบเสร็จ และไม่เกิดบิลซ้ำ", "If the bill was recorded, reprint/send the receipt from the orders page instead of selling again — the customer gets a receipt with no duplicate bill.", "若单据已记录，请从销售单页重印/发送小票，而不是重新销售——顾客拿到小票且不会产生重复单据。"],
      },
      {
        target: "posx-recovery-release",
        title: ["ยังไม่ได้รับเงิน → ปลดจอง", "Unpaid → release", "未收款 → 解除预留"],
        body: ["ถ้ามั่นใจว่ายังไม่ได้รับเงินเลย กด “ยืนยันว่าไม่ได้รับเงิน / ปลดจอง” แล้วยืนยันอีกครั้ง ของที่จองไว้จะกลับมาขายได้", "If you're sure no money was taken, tap “Confirm unpaid / release” and confirm again; reserved items become sellable again.", "确定完全未收款时，点「确认未收款 / 解除预留」并再次确认，预留商品恢复可售。"],
        tip: ["ถ้ามีการบันทึกรับชำระบางส่วนแล้ว ระบบไม่ให้ปลดจอง ต้องให้หัวหน้าตรวจก่อน · ไม่แน่ใจ = อย่าปลด ให้เก็บไว้แล้วแจ้งหัวหน้า", "If any payment was recorded, release is blocked until a supervisor reviews · unsure = don't release; keep it and escalate.", "若已记录部分收款，系统禁止解除，须主管核查 · 不确定就不要解除，保留并上报。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• รับเงินแล้วสะดุด → มาหน้านี้ก่อน → ตรวจสอบล่าสุด\n• บันทึกกลางแล้ว → รับทราบ ไม่เก็บเงินซ้ำ\n• ไม่ได้รับเงินแน่นอน → ปลดจอง\n• ไม่แน่ใจ/ลูกค้าถูกหักเงิน → ตรวจสลิป/EDC แล้วแจ้งหัวหน้า", "• Payment interrupted → come here first → Refresh\n• Recorded → acknowledge, don't charge again\n• Definitely unpaid → release\n• Unsure / customer charged → check slip/EDC and escalate", "• 收款中断 → 先来此页 → 刷新\n• 已记录 → 确认，不重复收款\n• 确定未收款 → 解除预留\n• 不确定/顾客已扣款 → 核对凭条/EDC 并上报"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 12) ตั้งค่าเครื่อง — เครื่องพิมพ์ใบเสร็จ
  // ------------------------------------------------------------------
  {
    id: "posx-printer",
    group: "pos",
    title: ["ตั้งค่าเครื่องพิมพ์ใบเสร็จ", "Set up the receipt printer", "设置小票打印机"],
    summary: ["เลือกวิธีต่อ → เชื่อมต่อ → ขนาดกระดาษ → ทดสอบพิมพ์ + ดูตัวอย่างใบเสร็จ และวิธีแก้เมื่อพิมพ์ไม่ออก", "Choose connection → connect → paper size → test print + preview, and troubleshooting", "选择连接方式 → 连接 → 纸张 → 测试打印与预览，以及无法打印的排查"],
    pages: ["/pos/settings"],
    start: "/pos/settings",
    minutes: 3,
    steps: [
      {
        title: ["ตั้งค่าเฉพาะเครื่องนี้", "Settings for this device only", "仅本机设置"],
        body: ["หน้าตั้งค่า (ไอคอนเฟืองบนแถบด้านบน) เก็บค่าแยกตามเครื่อง ตั้งเครื่องหนึ่งแล้วไม่กระทบเครื่องอื่น\nทำครั้งแรกตอนติดตั้งเครื่องขาย หรือเมื่อเปลี่ยนเครื่องพิมพ์", "Settings (gear icon in the top bar) are stored per device — changing one device doesn't affect others.\nDo this when setting up a till or changing printers.", "设置（顶部齿轮图标）按设备保存，改一台不影响其他设备。\n在安装收银机或更换打印机时设置。"],
      },
      {
        target: "posx-settings-status",
        title: ["สถานะรวม", "Status at a glance", "状态总览"],
        body: ["มุมขวาบนบอกว่าเครื่องพิมพ์ “พร้อม/ยังไม่พร้อม” และข้อมูล “ออนไลน์/ออฟไลน์/รอซิงก์” เช็กตรงนี้ก่อนเปิดร้าน", "Top right shows printer Ready/Not ready and data Online/Offline/pending sync — check before opening.", "右上角显示打印机「就绪/未就绪」和数据「在线/离线/待同步」，开店前先看这里。"],
        tip: ["ไอคอนเหลือง = ยังไม่พร้อม กดหมวดนั้นในเมนูซ้ายเพื่อแก้ · เช็กทุกเช้าก่อนลูกค้าคนแรก", "Amber = not ready; tap that section in the menu to fix it · check every morning before the first customer.", "黄色 = 未就绪，点菜单中对应分类修复 · 每天早上第一位顾客前检查。"],
      },
      {
        target: "posx-settings-menu",
        title: ["หมวดการตั้งค่า", "Setting sections", "设置分类"],
        body: ["เครื่องพิมพ์ใบเสร็จ · จอลูกค้า · การแสดงผล · แหล่งข้อมูล — แต่ละหมวดมีไอคอนเขียว/เหลืองบอกความพร้อม\nคู่มือนี้อยู่ในหมวด “เครื่องพิมพ์ใบเสร็จ”", "Receipt printer · Customer display · Appearance · Data source — each has a green/amber readiness icon.\nThis guide covers “Receipt printer”.", "小票打印机 · 客显屏 · 外观 · 数据源 — 每项有绿/黄图标表示就绪情况。\n本指南讲「小票打印机」。"],
        tip: ["ทุกหมวดเก็บค่าแยกตามเครื่อง — ตั้งเครื่องใหม่ต้องไล่ตั้งทุกหมวดเอง ไม่ได้ดึงจากเครื่องอื่น", "Every section is per device — a new till must be set up section by section; nothing is copied from other devices.", "所有分类均按设备保存——新收银机需逐项设置，不会从其他设备复制。"],
      },
      {
        target: "posx-printer-method",
        title: ["1) เลือกวิธีต่อเครื่องพิมพ์", "1) How the printer connects", "1) 打印机连接方式"],
        body: ["USB ตรงจากเบราว์เซอร์ (แนะนำ — ไม่ต้องลงโปรแกรม ภาษาไทยออกถูก) · ไดรเวอร์ในเครื่อง (ผ่านหน้าต่างพิมพ์ของคอม) · Print Bridge (โปรแกรมตัวกลาง LAN/USB + ลิ้นชัก) · Serial\nถ้าเปิดในแอป SHD POS บนเครื่อง Sunmi จะมี “เครื่องพิมพ์ในตัว Sunmi” ให้เลือก", "USB from the browser (recommended — no install, Thai prints correctly) · System driver (computer print dialog) · Print Bridge (helper app, LAN/USB + cash drawer) · Serial.\nInside the SHD POS app on a Sunmi you also get “Sunmi built-in printer”.", "浏览器直连 USB（推荐，无需安装，泰文正确）· 系统驱动（电脑打印对话框）· Print Bridge（中转程序，LAN/USB + 钱箱）· 串口。\n在 Sunmi 的 SHD POS 应用中还可选「Sunmi 内置打印机」。"],
        tip: ["เปลี่ยนวิธีต่อแล้วต้องกดเชื่อมต่อใหม่ทุกครั้ง · มีลิ้นชักเงินสดที่ต่อผ่านเครื่องพิมพ์ ให้ใช้ Print Bridge หรือ Serial", "After changing the method, always connect again · for a cash drawer wired through the printer, use Print Bridge or Serial.", "更换连接方式后都要重新连接 · 钱箱经打印机连接时，请用 Print Bridge 或串口。"],
      },
      {
        target: "posx-printer-connect",
        title: ["2) เชื่อมต่อ", "2) Connect", "2) 连接"],
        body: ["USB: เสียบสายแล้วกด “เชื่อมต่อ USB” เลือกเครื่องพิมพ์ครั้งเดียว ครั้งต่อไประบบต่อให้เอง · Serial: กด “เชื่อมต่อ Serial” · Print Bridge: ใส่ที่อยู่ Bridge แล้วกด “ตรวจใหม่”\nสถานะต้องขึ้น “พร้อมพิมพ์” ก่อนใช้งาน", "USB: plug in, tap “Connect USB” and pick the printer once — it reconnects automatically later · Serial: “Connect serial” · Print Bridge: enter the Bridge address and “Re-check”.\nWait for “Ready to print”.", "USB：插线后点「连接 USB」选择一次，之后自动连接 · 串口：点「连接串口」· Print Bridge：填地址后点「重新检测」。\n状态需显示「可打印」。"],
        tip: ["Safari ใช้ USB ไม่ได้ ให้ใช้ Chrome หรือ Edge", "Safari can't use USB — use Chrome or Edge.", "Safari 不支持 USB，请用 Chrome 或 Edge。"],
      },
      {
        target: "posx-printer-paper",
        title: ["3) ขนาดกระดาษ", "3) Paper size", "3) 纸张尺寸"],
        body: ["เลือก 80 มม. หรือ 58 มม. ให้ตรงกับม้วนกระดาษจริง ถ้าใช้ Print Bridge/Serial จะเลือกขาลิ้นชักเงินสดได้ด้วย (ปกติ Pin 2)", "Pick 80 mm or 58 mm to match the actual roll. With Print Bridge/Serial you can also choose the cash-drawer pin (usually Pin 2).", "按实际纸卷选择 80 毫米或 58 毫米。使用 Print Bridge/串口时还可选钱箱引脚（通常 Pin 2）。"],
        tip: ["ตัวอย่างทางขวาเปลี่ยนตามทันที — ถ้าพิมพ์จริงแล้วตัวหนังสือล้นหรือเล็กผิดปกติ แปลว่าเลือกขนาดไม่ตรงม้วน", "The preview on the right updates instantly — if real prints overflow or look tiny, the size doesn't match the roll.", "右侧预览即时更新——若实际打印溢出或字体过小，说明尺寸与纸卷不符。"],
      },
      {
        target: "posx-printer-test",
        title: ["ทดสอบพิมพ์", "Test print", "测试打印"],
        body: ["กด “ทดสอบพิมพ์ใบเสร็จ” จะพิมพ์ใบตัวอย่างที่มีคำว่า “ทดสอบการพิมพ์ — ไม่ใช่ใบเสร็จจริง” ไม่ได้สร้างบิลขาย\nถ้าต่อลิ้นชัก กด “ทดสอบเปิดลิ้นชัก” ได้", "Tap “Print a test receipt” — it prints a sample marked “TEST PRINT — not a real receipt”; no sale is created.\nWith a drawer connected you can also test opening it.", "点「打印测试小票」会打印标有「打印测试 — 非正式小票」的样张，不会生成销售单。\n接了钱箱还可测试开钱箱。"],
        tip: ["ทดสอบทุกเช้าก่อนเปิดร้าน และทุกครั้งหลังเปลี่ยนม้วนกระดาษ จะไม่ต้องลุ้นตอนลูกค้ายืนรอ", "Test every morning before opening and after each paper change — no surprises with a customer waiting.", "每天开店前及每次换纸后测试，避免顾客等待时出问题。"],
      },
      {
        target: "posx-printer-preview",
        title: ["ตัวอย่างใบเสร็จ", "Receipt preview", "小票预览"],
        body: ["ภาพทางขวาคือหน้าตาที่จะพิมพ์จริง (ใบเสร็จส่งเป็นรูป ภาษาไทยจึงออกถูกทุกยี่ห้อ) เปลี่ยนขนาดกระดาษแล้วตัวอย่างเปลี่ยนตาม", "The image on the right is exactly what will print (receipts are sent as images, so Thai works on any brand). It follows the paper size.", "右侧图像就是实际打印效果（以图片发送，任何品牌泰文都正确），会随纸张尺寸变化。"],
        tip: ["ใช้ตัวอย่างนี้ตรวจโลโก้ ชื่อร้าน และข้อมูลภาษีก่อนพิมพ์จริง ถ้าข้อมูลร้านผิด แจ้งหลังบ้านให้แก้ที่ตั้งค่าสาขา", "Use it to check the logo, store name and tax details before printing for real; wrong store info is fixed by the back office in branch settings.", "打印前用预览核对标志、店名与税务信息；门店信息有误请后台在门店设置中修改。"],
      },
      {
        target: "posx-printer-help",
        title: ["พิมพ์ไม่ออก? วิธีแก้", "Nothing prints? Troubleshooting", "无法打印？排查方法"],
        body: ["กดเปิดดูรายการตรวจ: เครื่องเปิด ไฟเขียว มีกระดาษ ฝาปิดสนิท · ใช้ Chrome/Edge · ถอดเสียบสาย USB แล้ว “เปลี่ยนเครื่องพิมพ์” · Windows ต่อ USB ไม่ได้ ให้ลงไดรเวอร์แล้วเลือก “ไดรเวอร์ในเครื่อง”", "Open the checklist: printer on, green light, paper loaded, cover closed · use Chrome/Edge · replug USB then “Change printer” · on Windows, if USB fails install the driver and choose “System driver”.", "展开检查清单：打印机开机、绿灯、有纸、盖好 · 用 Chrome/Edge · 拔插 USB 后「更换打印机」· Windows 连不上 USB 时安装驱动并选「系统驱动」。"],
        tip: ["เว็บจริงกับ localhost ต้องกดเชื่อมต่อแยกกันอย่างละครั้ง", "The live site and localhost each need connecting once.", "正式网站与 localhost 需分别连接一次。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• เลือกวิธีต่อ (แนะนำ USB) → เชื่อมต่อ → ขนาดกระดาษ → ทดสอบพิมพ์\n• ดูตัวอย่างก่อนพิมพ์จริง\n• พิมพ์ไม่ออก → เปิด “วิธีแก้”", "• Choose method (USB recommended) → connect → paper → test print\n• Check the preview\n• Nothing prints → open “Troubleshooting”", "• 选连接方式（推荐 USB）→ 连接 → 纸张 → 测试打印\n• 先看预览\n• 打印不出 → 展开「排查方法」"],
      },
    ],
  },

  // ------------------------------------------------------------------
  // 13) ตั้งค่าเครื่อง — จอลูกค้า / การแสดงผล / ข้อมูลในเครื่อง
  // ------------------------------------------------------------------
  {
    id: "posx-device",
    group: "pos",
    title: ["จอลูกค้า ธีม ภาษา และข้อมูลในเครื่อง", "Customer display, theme, language and local data", "客显屏、主题、语言与本机数据"],
    summary: ["ดูตัวอย่างจอลูกค้าและแบนเนอร์ เลือกโหมดสี/ภาษาของเครื่อง ตรวจบิลรอซิงก์ และล้างข้อมูลในเครื่องอย่างปลอดภัย", "Preview the customer display and banners, set this device's theme/language, check unsynced bills and clear local data safely", "预览客显屏与横幅，设置本机主题/语言，检查待同步单据并安全清除本机数据"],
    pages: ["/pos/settings"],
    start: "/pos/settings",
    minutes: 3,
    steps: [
      {
        title: ["ตั้งค่าอื่นของเครื่องนี้", "Other device settings", "本机其他设置"],
        body: ["นอกจากเครื่องพิมพ์ หน้าตั้งค่ามีอีก 3 หมวด: จอลูกค้า · การแสดงผล · แหล่งข้อมูล ทุกค่ามีผลเฉพาะเครื่องนี้", "Besides the printer, Settings has three more sections: Customer display · Appearance · Data source. All apply to this device only.", "除打印机外，设置还有三类：客显屏 · 外观 · 数据源，均只影响本机。"],
      },
      {
        target: "posx-settings-menu",
        action: "click",
        title: ["เปิดหมวด “จอลูกค้า”", "Open “Customer display”", "打开「客显屏」"],
        body: ["กดหมวด “จอลูกค้า” ในเมนูนี้", "Tap the “Customer display” section in this menu.", "在此菜单中点「客显屏」。"],
      },
      {
        target: "posx-display-preview",
        title: ["ตัวอย่างจอลูกค้า", "Customer display preview", "客显屏预览"],
        body: ["สลับดู 3 ฉาก: ตอนว่าง (แบนเนอร์) · ตอนขาย · ตอนชำระเงิน (ตะกร้า ยอด และ QR ชำระเงิน) ตัวอย่างใช้ข้อมูลสมมุติ ไม่กระทบจอจริง\nกด “เปิดจอลูกค้าจริง” เพื่อเปิดเป็นหน้าต่างที่สองแล้วลากไปจอที่หันหาลูกค้า · เครื่อง Sunmi แสดงบนจอที่สองให้อัตโนมัติ", "Switch between three scenes: Idle (banners) · Selling · Payment (cart, total and payment QR). The preview uses sample data and doesn't affect the real display.\n“Open real display” opens a second window to drag onto the customer-facing screen · Sunmi devices show it on the second screen automatically.", "切换三个场景：空闲（横幅）· 销售中 · 付款（购物车、金额与付款二维码）。预览使用示例数据，不影响实际屏幕。\n点「打开客显屏」以第二窗口打开并拖到面向顾客的屏幕 · Sunmi 设备自动显示在副屏。"],
        tip: ["เปิดจอลูกค้าจริงแล้ว ลองหยิบสินค้าใส่ตะกร้าดู 1 ชิ้นเพื่อเช็กว่าจอฝั่งลูกค้าแสดงตาม", "After opening the real display, add one item to the cart to confirm the customer side follows.", "打开客显屏后，往购物车加一件商品，确认顾客端同步显示。"],
      },
      {
        target: "posx-display-media",
        title: ["รูป/วิดีโอบนจอลูกค้า", "Display images & videos", "客显屏图片与视频"],
        body: ["รายการรูป/วิดีโอที่หมุนแสดงตอนว่างของแบรนด์ กำหนดเวลาแสดงต่อรูปได้ วิดีโอเล่นจนจบ ไม่มีรูปเลยจอจะแสดงหน้าต้อนรับ\nเพิ่มแล้วเครื่องนี้อัปเดตทันที เครื่องอื่นภายใน 5 นาที", "Images/videos that rotate when idle for the brand; set seconds per image, videos play to the end. With none, a welcome page shows.\nNew media updates this device now and others within 5 minutes.", "品牌空闲时轮播的图片/视频，可设每张显示秒数，视频播放至结束；没有媒体时显示欢迎页。\n新增后本机即时更新，其他设备 5 分钟内更新。"],
        tip: ["เพิ่ม/แก้ได้เฉพาะคนที่มีสิทธิ์ “จอลูกค้า / แบนเนอร์” คนอื่นดูได้อย่างเดียว", "Adding/editing needs the “Customer display” permission; others can only view.", "仅有「客显屏」权限者可添加/编辑，其他人仅可查看。"],
      },
      {
        target: "posx-settings-menu",
        action: "click",
        title: ["เปิดหมวด “การแสดงผล”", "Open “Appearance”", "打开「外观」"],
        body: ["กดหมวด “การแสดงผล” ในเมนูนี้", "Tap the “Appearance” section in this menu.", "在此菜单中点「外观」。"],
      },
      {
        target: "posx-settings-theme",
        title: ["โหมดสีและภาษา", "Theme and language", "主题与语言"],
        body: ["โหมดสี: สว่าง / มืด / ตามระบบ · ด้านล่างเลือกภาษาของเครื่องนี้ ไทย / English / 中文\nเปลี่ยนแล้วมีผลทันที เหมาะกับเครื่องที่พนักงานต่างชาติใช้หรือร้านที่แสงน้อย", "Theme: Light / Dark / System · below, pick this device's language: Thai / English / Chinese.\nChanges apply instantly — useful for foreign staff or dim stores.", "主题：浅色 / 深色 / 跟随系统 · 下方选择本机语言：泰文 / English / 中文。\n即时生效，适合外籍员工或光线较暗的门店。"],
        tip: ["ภาษาที่เลือกที่นี่มีผลกับหน้าจอพนักงานในเครื่องนี้ — เครื่องอื่นในสาขายังเป็นภาษาเดิม", "The language here applies to this device's staff screens only — other tills keep theirs.", "此处语言只影响本机员工界面——店内其他设备保持原设置。"],
      },
      {
        target: "posx-settings-menu",
        action: "click",
        title: ["เปิดหมวด “แหล่งข้อมูล”", "Open “Data source”", "打开「数据源」"],
        body: ["กดหมวด “แหล่งข้อมูล” ในเมนูนี้", "Tap the “Data source” section in this menu.", "在此菜单中点「数据源」。"],
      },
      {
        target: "posx-settings-sync",
        title: ["บิลรอซิงก์", "Unsynced bills", "待同步单据"],
        body: ["บิลที่ขายตอนออฟไลน์จะเก็บในเครื่องแล้วส่งขึ้นเซิร์ฟเวอร์อัตโนมัติ ที่นี่บอก รอซิงก์ · ซิงก์ไม่สำเร็จ · สถานะออนไลน์\nถ้ามี “ซิงก์ไม่สำเร็จ” ให้แจ้งหัวหน้า อย่าปล่อยค้าง", "Bills made offline are kept on the device and synced automatically. Here you see pending · failed · online status.\nIf anything has failed, tell your supervisor — don't leave it.", "离线开单保存在本机并自动同步。此处显示 待同步 · 同步失败 · 在线状态。\n如有「同步失败」，请告知主管，不要搁置。"],
        tip: ["ห้ามล้างข้อมูลในเครื่องหรือถอนแอปขณะที่ยังมีบิลรอซิงก์ — บิลจะหาย · ต่อเน็ตให้ได้แล้วรอให้ตัวเลขเป็น 0", "Never clear local data or uninstall while bills are pending sync — they'd be lost · get online and wait for 0.", "仍有待同步单据时切勿清除本机数据或卸载应用——单据会丢失 · 连上网络并等待变为 0。"],
      },
      {
        target: "posx-settings-reset",
        title: ["ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据"],
        body: ["ใช้เมื่อข้อมูลในเครื่องค้างหรือแสดงผิด ระบบจะโหลดสินค้า ราคา และสต๊อกจากเซิร์ฟเวอร์ใหม่ทั้งหมด ต้องกดยืนยันอีกครั้ง", "Use it when local data is stale or wrong; products, prices and stock reload from the server. You must confirm again.", "本机数据异常时使用，将从服务器重新加载商品、价格与库存，需再次确认。"],
        tip: ["ถ้ายังมีบิลรอซิงก์ ปุ่มยืนยันจะกดไม่ได้ เพราะล้างแล้วบิลเหล่านั้นจะหาย — รอให้รอซิงก์เป็น 0 ก่อน · ใบเสนอราคาในเครื่องจะหายด้วย · ตอนฝึกอย่ากดปุ่มนี้", "With bills still pending sync the confirm button is disabled, since clearing would lose them — wait for 0 pending · local quotations are erased too · don't press it while practising.", "仍有待同步单据时确认按钮不可用，因为清除会丢失这些单据 — 请等待待同步为 0 · 本机报价单也会被删除 · 练习时请勿点击。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• จอลูกค้า: ดูตัวอย่าง 3 ฉาก · เปิดจอจริงเป็นหน้าต่างที่สอง\n• การแสดงผล: โหมดสี + ภาษาของเครื่องนี้\n• แหล่งข้อมูล: เช็กบิลรอซิงก์ · ล้างข้อมูลเฉพาะตอนรอซิงก์ = 0", "• Customer display: preview 3 scenes · open the real display as a second window\n• Appearance: theme + language for this device\n• Data source: check pending sync · clear data only when pending = 0", "• 客显屏：预览三个场景 · 以第二窗口打开实际屏幕\n• 外观：本机主题 + 语言\n• 数据源：检查待同步 · 仅在待同步为 0 时清除数据"],
      },
    ],
  },
];
