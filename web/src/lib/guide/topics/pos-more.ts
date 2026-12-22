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
    title: ["เข้าสู่ระบบหน้าร้าน (บัญชีกลาง) · สลับบัญชี และเลือกสาขา", "Store sign-in (central account) · switch account and branch", "门店登录（中央账号）· 切换账号与选择门店"],
    summary: ["เข้าด้วยบัญชีกลาง SHD → สลับบัญชี (PIN พนักงานเฉพาะเจ้าของกิจการ) → เลือกสาขาก่อนขาย", "Sign in with the SHD central account → switch account (staff PIN for owners only) → pick a branch before selling", "使用 SHD 中央账号登录 → 切换账号（员工 PIN 仅企业主可用）→ 销售前选择门店"],
    pages: ["/pos"],
    start: "/pos",
    minutes: 2,
    steps: [
      {
        title: ["หน้าเข้าสู่ระบบใช้บัญชีกลางอย่างเดียว", "The sign-in page uses the central account only", "登录页仅使用中央账号"],
        body: ["หน้า /pos คือหน้าเข้าสู่ระบบของหน้าร้าน เข้าได้ทางเดียวคือบัญชีกลาง SHD — ใช้บัญชีเดียวกับระบบอื่นของบริษัท\nรหัส PIN พนักงานไม่อยู่ที่หน้านี้แล้ว: เจ้าของกิจการเข้าสู่ระบบก่อน แล้วสลับให้พนักงานจากเมนู “สลับบัญชี” ในแอป\nตอนเข้าสู่ระบบยังไม่ต้องเลือกสาขา ไปเลือกที่หน้าขายก่อนเริ่มขาย", "/pos is the store sign-in page. The only way in is the SHD central account — the same account as other company systems.\nThe staff PIN is no longer on this page: an owner signs in first and switches to the staff member from “Switch account” in the app.\nYou don't pick a branch at sign-in; you pick it on the sell screen before selling.", "/pos 是门店登录页，唯一方式是 SHD 中央账号 — 与公司其他系统同一账号。\n员工 PIN 已不在此页：由企业主先登录，再在应用内「切换账号」中切换给员工。\n登录时无需选门店，开始销售前在销售页选择。"],
        tip: ["ถ้าเข้าสู่ระบบอยู่แล้ว หน้านี้จะแสดงชื่อคุณพร้อมปุ่ม “เข้าใช้งานต่อ” แทน", "If you're already signed in, this page shows your name and a “Continue” button instead.", "若已登录，此页会显示您的姓名和「继续使用」按钮。"],
      },
      {
        target: "posx-login-sso",
        title: ["เข้าด้วยบัญชีกลาง SHD", "Central SHD account", "SHD 中央账号"],
        body: ["กด “เข้าสู่ระบบด้วยบัญชีกลาง SHD” ระบบพาไปยืนยันตัวตนที่ระบบกลางแล้วกลับมาหน้านี้ จะเห็นชื่อ แผนก/สาขาของคุณ แล้วกด “เข้าสู่ระบบ”\nไม่ต้องใส่ PIN และไม่ต้องเลือกสาขาตอนนี้", "Tap “Sign in with SHD central account”: you verify at the central system and come back here showing your name and department/branch, then tap “Sign in”.\nNo PIN and no branch needed at this point.", "点击「使用 SHD 中央账号登录」，在中央系统验证后返回此页，显示您的姓名和部门/门店，再点「登录」。\n无需 PIN，此时也无需选门店。"],
        tip: ["ถ้าขึ้นกล่องสีเหลือง “บัญชีนี้ยังไม่ได้รับสิทธิ์ใช้งาน SHD POS” ให้ติดต่อแอดมินเพิ่มสิทธิ์ · ใช้เครื่องร่วมกัน กด “ออกจากบัญชีกลาง” เพื่อเปลี่ยนคน", "A yellow box “This account hasn't been granted access to SHD POS” means ask an admin for access. On shared devices use “Sign out of central account” to switch person.", "若出现黄色提示「此账号尚未获得 SHD POS 使用权限」，请联系管理员开通。共用设备可点「退出中央账号」换人。"],
      },
      {
        target: "posx-login-pin-note",
        title: ["พนักงานที่ใช้ PIN", "Staff who use a PIN", "使用 PIN 的员工"],
        body: ["หน้าเข้าสู่ระบบไม่มีปุ่ม PIN แล้ว ข้อความนี้บอกพนักงานที่เคยเข้าด้วย PIN ว่าให้เจ้าของกิจการเข้าสู่ระบบ แล้วสลับให้จากเมนู “สลับบัญชี”\nพนักงานที่มีบัญชีกลาง SHD ควรเข้าด้วยบัญชีกลางของตัวเองเสมอ", "The sign-in page has no PIN button any more. This note tells staff who used a PIN to ask an owner to sign in and switch to them from “Switch account”.\nStaff with an SHD central account should always sign in with their own account.", "登录页已没有 PIN 按钮。此提示告知原先用 PIN 登录的员工：请企业主登录后在「切换账号」中切换。\n有 SHD 中央账号的员工应始终用自己的账号登录。"],
        tip: ["ร้านที่ยังใช้ PIN เป็นหลัก: ขอบัญชีกลางให้พนักงาน (แอดมินเปิดสิทธิ์ที่หน้าผู้ใช้ & สิทธิ์) จะได้ไม่ต้องรอเจ้าของสลับให้", "Stores that still rely on PINs: get staff central accounts (an admin grants access under Users & permissions) so they don't need an owner to switch.", "仍主要使用 PIN 的门店：为员工申请中央账号（管理员在「用户与权限」开通），免去等企业主切换。"],
      },
      {
        path: "/pos/sell",
        target: "account-switch",
        title: ["สลับบัญชี (ปุ่มลูกศรสองทางแถบบน)", "Switch account (two-arrow button, top bar)", "切换账号（顶部双箭头按钮）"],
        body: ["กดปุ่ม “สลับบัญชี” ที่แถบบน มีให้เลือก:\n• เข้าด้วยบัญชีกลาง SHD อื่น — ออกจากบัญชีนี้แล้วให้อีกคนเข้าด้วยบัญชีของตัวเอง\n• เข้าด้วย PIN พนักงาน — เห็นเฉพาะเจ้าของกิจการ: ให้พนักงานใส่ PIN 4–6 หลักของตัวเอง เครื่องจะสลับไปเป็นชื่อพนักงานคนนั้นทันที\nพิมพ์ PIN จากคีย์บอร์ดได้: ตัวเลข = ใส่, Backspace = ลบ, Enter = ยืนยัน", "Tap “Switch account” in the top bar. Options:\n• Use another SHD central account — sign out so someone else signs in with their own account\n• Sign in with staff PIN — owners only: the staff member types their own 4–6 digit PIN and the device switches to them at once\nThe keyboard works for the PIN: digits type, Backspace deletes, Enter confirms.", "点顶部「切换账号」按钮，可选：\n• 使用其他 SHD 中央账号 — 退出后由他人用自己的账号登录\n• 使用员工 PIN 登录 — 仅企业主可见：员工输入自己的 4–6 位 PIN，设备立即切换为该员工\n可用键盘输入 PIN：数字输入、Backspace 删除、Enter 确认。"],
        tip: ["สลับด้วย PIN แล้ว เครื่องเป็นชื่อพนักงานคนนั้น (ไม่ใช่เจ้าของ) — จะสลับคนอีกครั้ง เจ้าของต้องเข้าด้วยบัญชีกลางของตัวเองก่อน · ระบบบันทึกว่าใครเป็นคนสลับให้ · PIN ผิดจุดเป็นสีแดง · โหมดสาธิตใช้ PIN 1234", "After a PIN switch the device is that staff member (not the owner) — to switch again the owner must sign in with their own central account first · the system records who switched · wrong PIN turns the dots red · demo mode uses 1234.", "PIN 切换后设备身份为该员工（非企业主）——再次切换需企业主先用自己的中央账号登录 · 系统记录由谁切换 · PIN 错误圆点变红 · 演示模式 PIN 为 1234。"],
      },
      {
        title: ["PIN ซ้ำกับคนอื่น → เลือกชื่อตัวเอง", "Shared PIN → pick your name", "PIN 重复 → 选择自己的名字"],
        body: ["(ตอนเจ้าของสลับด้วย PIN) ถ้า PIN ที่ใส่ตรงกับพนักงานหลายคน ระบบจะแสดงรายชื่อให้เลือกชื่อพนักงานให้ถูกคนก่อนเข้า\nต้องเลือกให้ถูกคน เพราะทุกบิล ทุกการคืน และบันทึกการใช้งานจะผูกกับชื่อที่เลือก", "(During an owner's PIN switch) if the PIN matches several employees, a list appears — pick the right person.\nPick carefully: every bill, return and audit log is tied to that name.", "（企业主用 PIN 切换时）若 PIN 匹配多名员工，会列出名单，请选对员工。\n务必选对，因为所有单据、退货和操作记录都绑定该名字。"],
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
        body: ["ก่อนส่งเครื่องให้เพื่อนร่วมงาน กด “ออกจากระบบ / สลับผู้ใช้” ทุกครั้ง แล้วให้อีกคนเข้าด้วยบัญชีกลางของตัวเอง (หรือให้เจ้าของกิจการสลับให้ด้วย PIN)\nถ้าไม่สลับ บิลที่เปิดต่อจะไปเป็นชื่อคนเดิม", "Before handing the device to a colleague, always tap “Log out / switch user” and let them sign in with their own central account (or have an owner switch them in by PIN).\nOtherwise new bills are recorded under the previous person.", "将设备交给同事前，务必点「退出 / 切换用户」，再由对方用自己的中央账号登录（或由企业主用 PIN 切换）。\n否则新开单据会记在前一人名下。"],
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
        body: ["• หน้าเข้าสู่ระบบ = บัญชีกลาง SHD อย่างเดียว\n• PIN พนักงาน = เมนู “สลับบัญชี” เฉพาะเจ้าของกิจการ · PIN ซ้ำ → เลือกชื่อให้ถูกคน\n• เปลี่ยนคน → “ออกจากระบบ / สลับผู้ใช้” ทุกครั้ง\n• เลือกสาขาที่หน้าขายก่อนรับเงิน", "• Sign-in page = SHD central account only\n• Staff PIN = “Switch account”, owners only · shared PIN → pick the right name\n• Changing person → always “Log out / switch user”\n• Pick the branch on the sell screen before taking payment", "• 登录页 = 仅 SHD 中央账号\n• 员工 PIN = 「切换账号」，仅企业主 · PIN 重复 → 选对名字\n• 换人 → 每次都「退出 / 切换用户」\n• 收款前在销售页选择门店"],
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
        tip: ["ใช้ได้เฉพาะระบบจริง · ไม่รองรับแต้ม คูปอง ของแถม โปรรายสินค้า และงานติดฟิล์ม — ถ้ามีของแถมหรือคูปองติดมา จะมีกรอบสีส้มพร้อมปุ่มแก้ให้", "Live mode only · points, coupons, gifts, item promotions and film jobs aren't supported — an orange box offers one-tap fixes for leftover gifts or coupons.", "仅正式系统可用 · 不支持积分、优惠券、赠品、单品促销和贴膜工单 — 若带有赠品或优惠券，橙色框会提供一键处理。"],
      },
      {
        path: "/pos/sell",
        target: "pos-later-options",
        title: ["เปิดโหมดที่หน้าขาย", "Turn it on at the sell screen", "在销售页开启"],
        body: ["ในแถวนี้กด “ขายก่อน” แล้วปุ่มชำระจะเปลี่ยนเป็น “ขายก่อน / บันทึกรอปิดบิล”\nในหน้าต่างที่ขึ้นมา: ตรวจราคาขายจริงต่อชิ้น เลือก “ได้ของแล้ว / ยังไม่ได้ของ” แตะเหตุผลที่ตรง (บังคับ) แล้วกด “บันทึก / รับชำระ” หรือ “เก็บไว้ก่อน”\nรับเงินครบแล้ว ใบรับเงิน (ชั่วคราว) ขึ้นบนจอและพิมพ์ให้ พร้อมบอกว่าเหลืออะไรก่อนปิดบิล", "In this row choose “Sell now” and the pay button becomes “Sell now / save pending bill”.\nIn the dialog: check the actual unit prices, choose “Handed over / Not yet”, tap the matching reason (required), then “Save / Take payment” or “Save for later”.\nOnce paid, the temporary receipt shows on screen and prints, with what is left before closing.", "在此行选择「先售」，收款按钮变为「先售 / 保存待结单」。\n弹窗中核对实际单价，选择「已交付 / 尚未交付」，点选原因（必填），再点「保存 / 收款」或「先保存」。\n收款后屏幕显示并打印临时收据，并列出结单前待办。"],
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
        title: ["ค้นหา + ชิปกรองด่วน + ประวัติ", "Search + quick filters + history", "搜索 + 快速筛选 + 历史"],
        body: ["ลองพิมพ์ SKU ชื่อลูกค้า เหตุผล หรือเลขรายการในช่องค้นหา (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ตารางด้านล่างกรองตาม\nชิปกรองด่วน (มีตัวเลข): ทั้งหมด · ค้างเกิน 24 ชม. · ขาด SN · ค้างรับเงิน · ยังไม่ส่งมอบ · ข้อมูลไม่ครบ\n“ดูประวัติที่ปิดแล้ว” = รายการที่ปิดบิล/ยกเลิกไปแล้ว · ปุ่มลูกศรวน = โหลดใหม่ · ข้อมูลอยู่บนเซิร์ฟเวอร์ เปิดต่อจากเครื่องอื่นในสาขาได้", "Try typing a SKU, customer, reason or ID (optional — press Next for a sample); the table below filters.\nQuick-filter chips (with counts): All · Over 24h · Missing SN · Unpaid · Not delivered · Data issues.\n“View closed history” = closed/cancelled items · circular arrow = reload · data lives on the server, so any device in the branch can continue.", "试着输入 SKU、客户、原因或编号（非必填——点下一步填入示例），下方表格随之筛选。\n快速筛选标签（带数量）：全部 · 超过 24 小时 · 缺 SN · 未收款 · 未交付 · 资料不全。\n「查看已结历史」= 已结单/已取消 · 循环箭头 = 重新加载 · 数据在服务器上，本门店任一设备都可继续。"],
        tip: ["SN เพิ่งเข้าระบบ? กดชิป “ขาด SN” เพื่อดึงทุกรายการที่รอ SN มาปิดทีเดียว · เพื่อนอีกเครื่องเพิ่งปิดบิล แต่ยังเห็นอยู่ ให้กดโหลดใหม่", "SNs just arrived in the system? Tap “Missing SN” to pull every item waiting for an SN and close them in one go · a colleague just closed one on another device but you still see it? Reload.", "SN 刚入系统？点「缺 SN」把所有等 SN 的项目一次找出并结单 · 同事在另一台设备刚结单但您仍看到？点重新加载。"],
      },
      {
        target: "ops-def-card",
        action: "click",
        title: ["อ่านตาราง แล้วกด “ปิดบิลต่อ”", "Read the grid, then “Continue closing”", "看表格后点「继续结单」"],
        body: ["คอลัมน์: อายุ (ป้ายสี: เกิน 4 ชม. ส้ม · เกิน 24 ชม. แดง) · เลขรายการ PEND-… · ลูกค้า · สินค้า · ขาดอะไร · รับเงินแล้ว · ยอด · ผู้ขาย\nคอลัมน์ “ขาดอะไร” บอกเป็นข้อ ๆ เช่น ค้างรับเงิน ฿… / ยังไม่ยืนยันส่งมอบ / ขาด SN — ครบแล้วจะขึ้น “ครบ พร้อมปิด”\nกดเลขรายการ แถว หรือปุ่ม “ปิดบิลต่อ” ท้ายแถว เพื่อเปิดรายละเอียด", "Columns: age (chip colour: over 4h amber · over 24h red) · PEND-… ref · customer · items · missing · received · total · seller.\n“Missing” lists what's left, e.g. unpaid ฿… / delivery not confirmed / missing SN — when complete it shows “Ready to close”.\nTap the ref, the row or “Continue closing” at its end to open details.", "列：时长（标签颜色：超过 4 小时橙 · 超过 24 小时红）· PEND-… 编号 · 客户 · 商品 · 缺少 · 已收 · 金额 · 销售。\n「缺少」列逐项列出，例如 未收 ฿… / 未确认交付 / 缺 SN——齐全时显示「可结单」。\n点编号、行或行尾「继续结单」打开详情。"],
        tip: ["คลิกขวาที่แถว: ปิดบิลต่อ · คัดลอกเลขรายการ · ปักหมุด · ส่งต่อให้เพื่อน — ใช้ส่งต่อเมื่อคุณจะออกกะแต่งานยังไม่จบ · ดาวน์โหลด Excel ได้จากแถบตาราง", "Right-click a row: continue closing · copy ref · pin · hand off — hand off when your shift ends before it's done · Excel download is in the table bar.", "右键行：继续结单 · 复制编号 · 置顶 · 转交同事——交班时未完成就转交 · 表格栏可下载 Excel。"],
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
        body: ["• เลือก “ขายก่อน” ที่หน้าขาย → กรอกเหตุผล → รับชำระ\n• พักบิล → ขายก่อน · รอปิดบิล → เติม SN → ยืนยันส่งมอบ → ตรวจและปิดบิล\n• ยกเลิกได้เฉพาะรายการที่ยังไม่รับเงินและยังไม่ส่งของ (ต้องใส่เหตุผล)\n• ส่งต่อให้เพื่อนทำต่อได้ด้วยปุ่ม “ส่งต่อ”", "• Choose “Sell now” at the sell screen → reason → take payment\n• Held orders → Sell now · close later → add SN → confirm delivery → verify & close\n• Cancel only if unpaid and not delivered (reason required)\n• Use “Hand off” to pass it to a colleague", "• 销售页选择「先售」→ 填原因 → 收款\n• 挂单 → 先售 · 待结单 → 补 SN → 确认交付 → 核对并结单\n• 仅未收款且未发货时可取消（须填原因）\n• 可用「转交」交给同事继续"],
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
        body: ["ก่อนกดรับเงิน เลือก “มารับทีหลัง” จะมีช่องวันที่ขึ้นมาให้เลือกวันนัดรับ (ไม่บังคับ เลือกย้อนหลังไม่ได้)\nจากนั้นรับเงินตามปกติ บิลนี้จะไปอยู่ในหน้า “รอรับของ” อัตโนมัติ", "Before taking payment, choose “Pick up later”; a date box appears for the pickup date (optional, no past dates).\nThen take payment as usual — the bill appears under “Pickups” automatically.", "收款前选择「稍后取货」，会出现日期框可选约定取货日（可选，不能选过去日期）。\n然后照常收款，该单据会自动出现在「待取货」页。"],
        tip: ["“ขายก่อน” กับ “มารับทีหลัง” ใช้พร้อมกันไม่ได้ — กดอันหนึ่ง อีกอันจะถูกยกเลิก", "“Sell now” and “Pick up later” can't be combined — choosing one switches the other off.", "「先售」与「稍后取货」不能同时使用——选择其一会取消另一个。"],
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
        title: ["กล่องสรุป (กดเพื่อกรอง)", "Summary tiles (tap to filter)", "汇总块（点击筛选）"],
        body: ["บิลค้างรับ · ชิ้นที่ยังอยู่ในร้าน (บอกว่ามี SN กี่ชิ้น) · นัดรับวันนี้ · เกินวันนัด (บอกว่านานสุดกี่วัน) · ลูกค้าจ่ายแล้ว รอรับของ (มูลค่า)\nกด “นัดรับวันนี้” หรือ “เกินวันนัด” เพื่อกรองตารางทันที", "Open bills · units still in store (with how many have SNs) · due today · overdue (with the longest wait) · paid, awaiting pickup (value).\nTap “Due today” or “Overdue” to filter the table at once.", "待取单据 · 店内待取件数（含 SN 件数）· 今日取货 · 已逾期（显示最长天数）· 已付款待取货（金额）。\n点「今日取货」或「已逾期」即可立即筛选表格。"],
        tip: ["เริ่มวันด้วย “นัดรับวันนี้” เพื่อเตรียมของไว้หน้าเคาน์เตอร์ แล้วกด “เกินวันนัด” เพื่อโทรตามลูกค้า (กดเบอร์ในตารางโทรได้เลย)", "Start the day with “Due today” to stage goods at the counter, then “Overdue” to call customers (tap the phone number in the table to dial).", "每天先点「今日取货」把货备到柜台，再点「已逾期」致电客户（点表格中的电话可直接拨打）。"],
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
        title: ["ค้างรับ / ปิดแล้ว / ทั้งหมด + ชิปความเร่งด่วน", "Open / Closed / All + urgency chips", "待取 / 已关闭 / 全部 + 紧急度标签"],
        body: ["ค่าเริ่มต้น “ค้างรับ” = รอรับและรับบางส่วน · “ปิดแล้ว” = รับครบหรือยกเลิก (คืนเงิน) · ลูกค้าบอกว่า “มารับแล้ว” แต่หาไม่เจอ ให้ลองเลือก “ทั้งหมด”\nข้าง ๆ มีชิปความเร่งด่วนพร้อมตัวเลข: เลยนัด · นัดวันนี้ · ภายใน 3 วัน · ไม่ได้นัด · รับบางส่วน (ขึ้นเฉพาะชิปที่มีรายการ)", "Default “Open” = waiting and partly picked · “Closed” = fully collected or cancelled (refunded) · customer says they already collected but you can't find it? Try “All”.\nNext to it are urgency chips with counts: Overdue · Due today · Within 3 days · No date · Partly picked (only chips with items appear).", "默认「待取」= 待取货与部分取货 ·「已关闭」= 已取齐或已取消（退款）· 顾客说「已取过」却找不到？试试「全部」。\n旁边有带数量的紧急度标签：已逾期 · 今日 · 3 天内 · 未约定 · 部分取货（仅显示有项目的标签）。"],
        tip: ["ชิป “ไม่ได้นัด” = บิลที่ไม่มีวันนัด — โทรถามลูกค้าแล้วนัดวันให้ชัด รายการจะไม่หลุดตามง่าย", "“No date” = bills without a pickup date — call the customer and agree a date so it doesn't slip.", "「未约定」= 没有取货日期的单据——致电顾客约定日期，避免遗漏。"],
      },
      {
        target: "posx-pickup-table",
        action: "click",
        title: ["อ่านตาราง แล้วกด “ส่งมอบ”", "Read the grid, then “Hand over”", "看表格后点「交付」"],
        body: ["คอลัมน์: วันนัดรับ (นับถอยหลัง: อีก n วัน / พรุ่งนี้ / วันนี้ / เลยนัด n วัน) · เลขบิล · ลูกค้า · เบอร์โทร · รายการค้างรับ · รับแล้ว/ทั้งหมด · ต้องทำก่อนส่งมอบ · ยอดบิล · สถานะ\nแถวเลยนัดเป็นพื้นแดง · นัดวันนี้เป็นพื้นส้ม · คอลัมน์ “ต้องทำก่อนส่งมอบ” บอกเช่น สแกน SN · หยิบของไม่มี SN\nกดแถวหรือปุ่ม “ส่งมอบ” ท้ายแถว เพื่อเปิดหน้าส่งมอบทางขวา", "Columns: pickup due (countdown: in n days / tomorrow / today / n days overdue) · bill no. · customer · phone · items pending · picked/total · to do before handover · bill total · status.\nOverdue rows are red · due-today rows amber · “To do before handover” says e.g. scan SN · pick non-SN items.\nTap the row or the “Hand over” button at its end to open the handover panel on the right.", "列：约定取货（倒计时：n 天后 / 明天 / 今天 / 逾期 n 天）· 单号 · 客户 · 电话 · 待取项目 · 已取/总数 · 交付前待办 · 单据金额 · 状态。\n逾期行为红色 · 今日到期为橙色 ·「交付前待办」列如 扫 SN · 取无 SN 商品。\n点该行或行尾「交付」按钮，在右侧打开交付面板。"],
        tip: ["คลิกขวาที่แถว: ส่งมอบของ · คัดลอกเลขบิล · ดูที่มาของบิล · ดาวน์โหลด Excel ได้ (ไม่รวมเบอร์โทร) และไม่มีลิงก์แชร์ เพราะมีข้อมูลลูกค้า", "Right-click a row: hand over · copy bill no. · bill trace · Excel download excludes phone numbers, and there's no share link because it holds customer data.", "右键行：交付 · 复制单号 · 查看账单来源 · 可下载 Excel（不含电话），因含客户信息不提供分享链接。"],
      },
      {
        target: "posx-pickup-items",
        title: ["แผงส่งมอบ: แท็บ “ส่งมอบ” และ “บิลและเอกสาร”", "Handover panel: “Hand over” and “Bill & documents” tabs", "交付面板：「交付」与「单据与文件」标签"],
        body: ["ด้านบนสรุป: ชำระแล้ว (ค้างจ่าย ฿0 · ไม่รับมัดจำ) · วันนัดรับ · รับแล้ว x/y ชิ้น และเช็กลิสต์ “ก่อนส่งมอบ” (ตรวจบัตร/ใบเสร็จ · สแกน SN ให้ตรงบิล · หยิบของไม่มี SN · กรอกชื่อผู้มารับ)\nแท็บ “ส่งมอบ”: แต่ละสินค้าบอก ซื้อ · รับแล้ว · คืนเงิน · ค้าง — SN เป็นป้าย: ส้ม = ยังไม่ส่งมอบ · เขียว = สแกนรอบนี้แล้ว · ขีดฆ่า = ส่งมอบไปแล้วครั้งก่อน\nแท็บ “บิลและเอกสาร”: ดูรายละเอียดบิลขายและเอกสาร (ใบเสร็จ/ใบกำกับ) โดยไม่ต้องออกจากหน้านี้", "The top sums up: paid (due ฿0 · no deposits) · pickup due · picked x/y pcs, plus a “Before handover” checklist (check ID/receipt · scan SNs matching the bill · pick non-SN items · enter receiver name).\n“Hand over” tab: each item shows bought · picked · refunded · pending — SNs are tags: orange = not yet handed over · green = scanned this time · struck through = handed over earlier.\n“Bill & documents” tab: the sales bill and its documents (receipt/tax invoice) without leaving the page.", "顶部汇总：已付（待付 ฿0 · 不收定金）· 约定取货 · 已取 x/y 件，以及「交付前」清单（核对证件/收据 · 扫与单据一致的 SN · 取无 SN 商品 · 填写取货人）。\n「交付」标签：每个商品显示 购买 · 已取 · 已退款 · 待取——SN 以标签显示：橙 = 未交付 · 绿 = 本次已扫 · 删除线 = 之前已交付。\n「单据与文件」标签：不离开本页即可查看销售单及其文件（小票/税票）。"],
        tip: ["ทำเช็กลิสต์ “ก่อนส่งมอบ” จากบนลงล่าง ข้อที่ต้องทำ (สีส้ม) ต้องครบก่อนปุ่มส่งมอบจะใช้ได้ · ลูกค้าขอใบกำกับตอนมารับ ใช้แท็บ “บิลและเอกสาร” ได้เลย", "Work the “Before handover” checklist top to bottom; the required (amber) items must be done before the handover button works · customer wants a tax invoice at pickup? Use the “Bill & documents” tab.", "按「交付前」清单自上而下完成，必做项（橙色）完成后交付按钮才可用 · 顾客取货时要税票，直接用「单据与文件」标签。"],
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
        body: ["ได้เลขที่ QT-ปีเดือนวัน-รหัส (ขึ้นในแจ้งเตือน) สถานะเริ่มเป็น “ส่งแล้ว” ทันที และขึ้นในตาราง พร้อมวันยืนราคาแบบนับถอยหลัง (เหลือ n วัน) และยอดรวม\nกดแถวเพื่อเปิดรายละเอียด ตรวจรายการอีกครั้งได้", "You get a number QT-YYMMDD-code (shown in the notification); the status starts as “Sent” and it appears in the table with a validity countdown (n days left) and total.\nTap the row to open and re-check the details.", "获得编号 QT-年月日-代码（通知中显示），状态直接为「已发送」，并显示在表格中，含有效期倒计时（剩 n 天）与合计。\n点行可打开详情再次核对。"],
        tip: ["ไม่เห็นใบที่เพิ่งบันทึก ตรวจว่าชิปสถานะเป็น “ทุกสถานะ” ช่องค้นหาว่าง และสาขาบนแถบด้านบนถูกต้อง", "Can't see the quote you just saved? Check the status chip is “All status”, the search box is empty and the branch in the top bar is right.", "看不到刚保存的报价？检查状态标签是否为「全部状态」、搜索框为空，以及顶部门店是否正确。"],
      },
      {
        target: "posx-quote-export",
        title: ["คัดลอกข้อความแจ้งลูกค้า + ดาวน์โหลด Excel", "Copy the customer message + Excel download", "复制客户消息 + 下载 Excel"],
        body: ["หน้านี้ไม่มีปุ่มพิมพ์ใบเสนอราคา ให้กด “คัดลอกข้อความแจ้งลูกค้า” (ในรายละเอียด หรือคลิกขวา/เมนู ⋯ ที่แถว) ระบบคัดลอกเลขที่ QT-… รายการ ยอดรวม และวันยืนราคาเป็นข้อความ แล้ววางใน LINE/SMS ส่งลูกค้าได้ทันที\nปุ่ม Excel ดาวน์โหลดรายการตามตัวกรองที่เลือกอยู่ ไว้ส่งหัวหน้าหรือเก็บสำรอง (ไม่มีลิงก์แชร์ เพราะมีข้อมูลลูกค้า)", "There's no print button for quotations. Use “Copy message for customer” (in the details, or right-click / ⋯ on the row): it copies the QT-… number, items, total and valid-until date as text to paste into LINE/SMS.\nThe Excel button downloads the currently filtered list for your supervisor or as a backup (no share link because it holds customer data).", "此页没有打印报价单的按钮。请使用「复制客户消息」（在详情中，或右键/⋯ 行菜单），系统会把 QT-… 编号、商品、合计和有效期复制成文字，可直接粘贴到 LINE/SMS 发给客户。\nExcel 按钮按当前筛选下载列表，可发给主管或备份（因含客户信息，不提供分享链接）。"],
        tip: ["ไฟล์ Excel ตามชิปสถานะที่เลือกอยู่ — อยากได้ทุกใบให้เลือก “ทุกสถานะ” ก่อน · ใบเสนอราคาเก็บในเครื่องนี้ ดาวน์โหลด Excel เก็บไว้เป็นระยะกันข้อมูลหาย", "The Excel follows the selected status chip — choose “All status” first for everything · quotations live on this device, so download Excel now and then as a backup.", "Excel 按当前状态标签导出——要全部请先选「全部状态」· 报价单只存本机，请定期下载 Excel 备份。"],
      },
      {
        title: ["ข้อผิดพลาดที่พบบ่อย", "Common mistakes", "常见错误"],
        body: ["• ออกใบที่เครื่องหนึ่ง แล้วไปหาที่อีกเครื่อง → ไม่เจอ (เก็บในเครื่อง ดาวน์โหลด Excel สำรองไว้)\n• เสนอราคาต่ำกว่าสิทธิ์ส่วนลดของตัวเอง → ตอนขายจริงให้ราคานั้นไม่ได้\n• ไม่ใส่ชื่อ/เบอร์ → ตามลูกค้าไม่ได้\n• ใส่วันยืนราคานานเกินวันจบโปร\n• หา SKU ของสินค้าในใบไม่เจอแล้ว (เช่น ถูกลบ/เปลี่ยน SKU) → ตอนแปลง สินค้านั้นจะไม่ถูกใส่ตะกร้า ต้องตรวจตะกร้าทุกครั้ง", "• Created on one till, searched on another → not found (device-local)\n• Quoted below your discount limit → can't honour it at the sale\n• No name/phone → can't follow up\n• Validity longer than the promotion\n• A quoted SKU no longer found (e.g. removed or re-coded) → it won't be added to the cart on conversion; always check the cart", "• 在一台设备开具，到另一台找 → 找不到（保存在本机）\n• 报价低于自己折扣权限 → 实际销售时给不了\n• 未填姓名/电话 → 无法跟进\n• 有效期长于促销期\n• 报价商品的 SKU 已找不到（如被删除或改编码）→ 转单时不会加入购物车，务必检查购物车"],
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
        title: ["กล่องสรุป 5 ช่อง", "Five summary tiles", "五个汇总块"],
        body: ["ใบเสนอราคา (จำนวนและมูลค่ารวม) · รอปิดการขาย (มูลค่าใบที่ยังเปิดอยู่) · ใกล้หมดอายุ (≤2 วัน) · แปลงเป็นบิล · อัตราปิดการขาย\nอัตราปิดการขาย = ใบที่แปลงเป็นบิล ÷ ใบที่ส่งออกไปแล้ว (ไม่นับร่าง) · กดกล่อง “ใบเสนอราคา” หรือ “แปลงเป็นบิล” เพื่อกรองตาราง", "Quotations (count and total value) · open pipeline (value still open) · expiring (≤2 days) · converted · conversion rate.\nConversion rate = converted ÷ sent (drafts excluded) · tap the “Quotations” or “Converted” tile to filter the table.", "报价单（数量与总额）· 待成交（未结金额）· 即将过期（≤2 天）· 已成交 · 成交率。\n成交率 = 已成交 ÷ 已发送（不含草稿）· 点「报价单」或「已成交」方块可筛选表格。"],
        tip: ["กล่อง “ใกล้หมดอายุ (≤2 วัน)” มีตัวเลขเมื่อไร ให้โทรตามลูกค้าวันนี้ — เลยวันแล้วต้องทำสำเนาเสนอราคาใหม่", "When “Expiring (≤2 days)” shows a number, call those customers today — once expired you'll need to duplicate and re-quote.", "「即将过期（≤2 天）」有数字时，今天就致电这些客户——过期后需复制重新报价。"],
      },
      {
        target: "posx-quote-status",
        action: "click",
        title: ["ชิปสถานะพร้อมตัวเลข", "Status chips with counts", "带数量的状态标签"],
        body: ["กดชิป: ทุกสถานะ · ร่าง · ส่งแล้ว · ตอบรับ · แปลงเป็นบิล · หมดอายุ · ยกเลิก — แต่ละชิปบอกจำนวนใบ (ไม่ใช่ช่องเลือกแบบเลื่อนลงแล้ว)\nเลือก “ส่งแล้ว” เพื่อตามลูกค้าที่ยังไม่ตอบ หรือ “หมดอายุ” เพื่อเสนอราคาใหม่ · ช่องค้นหาข้าง ๆ หาได้ทั้งเลขที่ ลูกค้า เบอร์ และ SKU", "Tap a chip: All status · Draft · Sent · Accepted · Converted · Expired · Cancelled — each shows its count (no longer a dropdown).\nPick “Sent” to chase customers who haven't replied, or “Expired” to re-quote · the search box beside it finds number, customer, phone and SKU.", "点标签：全部状态 · 草稿 · 已发送 · 已接受 · 已成交 · 已过期 · 已取消——每个都显示数量（不再是下拉框）。\n选「已发送」跟进未回复的客户，或「已过期」重新报价 · 旁边的搜索框可查编号、客户、电话和 SKU。"],
        tip: ["ลูกค้าโทรมาแต่จำเลขที่ไม่ได้ ให้ค้นด้วยเบอร์โทรหรือ SKU ของสินค้าที่เสนอ", "Customer calls but forgot the number? Search by their phone or the quoted SKU.", "顾客来电但忘了编号？用电话或报价商品的 SKU 搜索。"],
      },
      {
        target: "posx-quote-table",
        action: "click",
        title: ["อ่านตาราง: วันยืนราคานับถอยหลัง", "Read the grid: validity countdown", "看表格：有效期倒计时"],
        body: ["ตาราง: เลขที่ · วันที่ออก · ลูกค้า · โทรศัพท์ · สินค้า · ชิ้น · ยอด · ยืนราคาถึง (เหลือ n วัน / วันสุดท้าย / หมดอายุ n วันแล้ว) · สถานะ\nแถวที่เหลือ ≤2 วันเป็นพื้นส้ม · หมดอายุเป็นพื้นแดง · ยกเลิกเป็นตัวขีดฆ่า\nกดแถวเพื่อเปิดรายละเอียดทางขวา · คลิกขวา/⋯: ตอบรับ · ทำสำเนา · คัดลอกข้อความแจ้งลูกค้า · คัดลอกเลขที่ · ยกเลิก", "Grid: number · issued · customer · phone · items · qty · total · valid until (n days left / last day / expired n days ago) · status.\nRows with ≤2 days left are amber · expired rows red · cancelled rows struck through.\nTap a row to open details on the right · right-click / ⋯: accept · duplicate · copy customer message · copy number · cancel.", "表格：编号 · 开具日期 · 客户 · 电话 · 商品 · 件数 · 金额 · 有效至（剩 n 天 / 最后一天 / 已过期 n 天）· 状态。\n剩 ≤2 天的行为橙色 · 已过期为红色 · 已取消显示删除线。\n点行在右侧打开详情 · 右键/⋯：接受 · 复制 · 复制客户消息 · 复制编号 · 取消。"],
        tip: ["เรียงคอลัมน์ “ยืนราคาถึง” จากน้อยไปมาก จะเห็นใบที่ต้องรีบตามก่อน", "Sort “Valid until” ascending to see the quotes to chase first.", "将「有效至」列升序排序，先看到需尽快跟进的报价。"],
      },
      {
        target: "posx-quote-row-convert",
        title: ["ปุ่ม “แปลงเป็นบิล” ท้ายแถว", "The “To sale” button on each row", "行尾「转为销售」按钮"],
        body: ["ใบที่ยังเปิดอยู่มีปุ่ม “แปลงเป็นบิล” ท้ายแถว — กดแล้วไปหน้าขายพร้อมสินค้าและลูกค้าได้ทันที ไม่ต้องเปิดรายละเอียดก่อน\nใบที่แปลงแล้วขึ้น “ขายแล้ว” · ใบที่ยกเลิกมีปุ่ม “ทำสำเนา” แทน · ใบหมดอายุยังแปลงได้ (ปุ่มสีจาง) แต่ควรตรวจราคากับลูกค้าก่อน", "Open quotes have a “To sale” button at the end of the row — it goes straight to the sell screen with the items and customer, no need to open the details first.\nConverted rows show “Sold” · cancelled ones offer “Duplicate” instead · expired ones can still convert (faded button) but re-check the price with the customer first.", "未结报价行尾有「转为销售」按钮——点击直接带商品和客户进入销售页，无需先打开详情。\n已成交行显示「已售」· 已取消行改为「复制」按钮 · 已过期仍可转换（按钮变淡），但应先与客户确认价格。"],
        tip: ["ตะกร้าหน้าขายจะถูกล้างแล้วใส่ของตามใบ — มีลูกค้าอื่นค้างอยู่ ให้พักบิลก่อนกด", "The sell cart is cleared and refilled from the quote — if another customer's cart is open, hold it first.", "销售页购物车会被清空并按报价填入——若有其他顾客的购物车，请先挂单。"],
      },
      {
        target: "posx-quote-pipeline",
        title: ["ดูว่าอยู่ขั้นไหน + “ขั้นต่อไป”", "See the stage + “Next step”", "查看阶段 +「下一步」"],
        body: ["แถบขั้นตอนไฮไลต์ถึงขั้นปัจจุบัน และมีกล่อง “ขั้นต่อไป” บอกสิ่งที่ควรทำ เช่น “ตามลูกค้า → ตอบรับ” หรือ “แปลงเป็นบิลขาย” · ถ้าหมดอายุจะมีกรอบแดง “ใบเสนอราคานี้หมดอายุแล้ว”\nด้านล่างมีข้อมูลลูกค้า (กดเบอร์โทรได้) วันสร้าง รายการสินค้า และยอดสุทธิ", "The stage bar highlights the current step, and a “Next step” box tells you what to do, e.g. “Follow up → accept” or “Convert to sale” · expired quotes show a red “This quotation has expired” box.\nBelow are the customer (tap the phone to call), created date, items and net total.", "阶段条高亮当前步骤，并有「下一步」提示框，例如「跟进 → 接受」或「转为销售」· 过期时显示红框「此报价已过期」。\n下方有客户信息（可点电话拨打）、创建时间、商品和净额。"],
        tip: ["ถ้าเห็นป้ายเตือนว่าไม่พบ SKU ในระบบ สินค้านั้นจะไม่ถูกใส่ตะกร้าตอนแปลง — ทำสำเนาแล้วเลือกสินค้าใหม่", "If an item is flagged as SKU not found, it won't be added to the cart on conversion — duplicate and pick the product again.", "若商品提示找不到 SKU，转换时不会加入购物车——请复制后重新选择商品。"],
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
    summary: ["กล่องสรุป + ชิปกรอง (ใกล้หมด/หมด/ติดลบ/พักตรวจ/กำลังส่งเข้า) ค้นด้วย SKU/บาร์โค้ด/SN อ่านคอลัมน์คงเหลือ-จองแล้ว-พักตรวจ-พร้อมขาย และเปิดรายละเอียดรายสินค้า", "Filter low/out, search, read on hand vs held vs sellable, open item details", "筛选偏低/缺货、搜索商品、读懂现有/占用/可售并打开商品详情"],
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
        title: ["กล่องสรุป (บางกล่องกดกรองได้)", "Summary tiles (some filter on tap)", "汇总块（部分可点击筛选）"],
        body: ["ชิ้นคงเหลือ · พร้อมขาย (ชิ้น) · มูลค่า (ราคาขาย) · ใกล้หมด · หมด · มีของพักตรวจ · กำลังส่งเข้า\nกล่องเตือนเปลี่ยนสีเมื่อมีรายการ — กดกล่อง ใกล้หมด / หมด / มีของพักตรวจ / กำลังส่งเข้า เพื่อกรองตารางทันที กดซ้ำเพื่อยกเลิก", "Units on hand · sellable units · retail value · low stock · out of stock · with quarantine · incoming.\nWarning tiles change colour when they have items — tap Low / Out / With quarantine / Incoming to filter the table; tap again to clear.", "现有件数 · 可售件数 · 货值（售价）· 库存不足 · 缺货 · 有待检 · 在途调入。\n有项目时警示块会变色——点「库存不足 / 缺货 / 有待检 / 在途调入」即可筛选表格，再点一次取消。"],
        tip: ["“กำลังส่งเข้า” มีตัวเลข = มีของโอนมาแต่ยังรับไม่ครบ — ไปรับที่หน้าโอนสินค้าก่อน ของถึงจะขายได้", "“Incoming” has a number = goods are on the way but not fully received — receive them in Transfers before they can be sold.", "「在途调入」有数字 = 有调入货物尚未收齐——先到调拨页收货，才可销售。"],
      },
      {
        target: "posx-stock-view",
        action: "click",
        title: ["ชิปกรอง: ใกล้หมด · หมด · ติดลบ · พักตรวจ · กำลังส่งเข้า", "Chips: low · out · negative · quarantine · incoming", "标签：不足 · 缺货 · 负库存 · 待检 · 在途"],
        body: ["ทั้งหมด / ใกล้หมด / หมด / ติดลบ / พักตรวจ / กำลังส่งเข้า — แต่ละชิปมีตัวเลข · ตารางเรียงจากคงเหลือน้อยไปมาก ของที่ต้องรีบเติมจึงอยู่บนสุด\n“ติดลบ” (ป้ายแดง) = ยอดในระบบต่ำกว่า 0 แปลว่ามีการขาย/ตัดของที่ระบบไม่รู้ว่ามี — ต้องตรวจนับ", "All / Low / Out / Negative / Quarantine / Incoming — each chip shows a count · the table is sorted lowest stock first, so items to restock sit on top.\n“Negative” (red tag) = system qty below 0, meaning something was sold/deducted that the system didn't know it had — count it.", "全部 / 不足 / 缺货 / 负库存 / 待检 / 在途——每个标签都有数量 · 表格按库存从少到多排序，急需补货的在最上面。\n「负库存」（红色标签）= 系统数量小于 0，说明卖出/扣减了系统不知道存在的货——需要盘点。"],
        tip: ["เห็นรายการ “ติดลบ” ให้แจ้งหัวหน้าเปิดรอบนับเจาะจุด อย่าปล่อยไว้ — ยอดติดลบทำให้รายงานและการโอนเพี้ยน", "See a “Negative” item? Ask a supervisor to open a spot count — don't leave it; negative stock skews reports and transfers.", "看到「负库存」请通知主管开抽盘，不要放着——负库存会扭曲报表和调拨。"],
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
        title: ["ค้นหา SKU / ชื่อ / บาร์โค้ด / SN", "Search SKU / name / barcode / SN", "搜索 SKU / 名称 / 条码 / SN"],
        body: ["ลองพิมพ์ SKU ชื่อสินค้า (ไทย/อังกฤษ) หรือยิงบาร์โค้ด (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ตารางกรองทันที\nยิง SN/IMEI ของเครื่อง: ถ้าไม่ตรงชื่อหรือ SKU ระบบจะถามเซิร์ฟเวอร์แล้วขึ้นแถบ “SN … = สินค้า … · อยู่สาขานี้ / อยู่ที่สาขา … · สถานะ” พร้อมปุ่มเปิดสินค้านั้น", "Try a SKU, product name (Thai/English) or scan a barcode (optional — press Next for a sample); the table filters instantly.\nScan a unit's SN/IMEI: if it matches no name or SKU, the system asks the server and shows a bar “SN … = product … · at this branch / at branch … · status” with a button to open that product.", "试着输入 SKU、商品名（泰/英）或扫条码（非必填——点下一步填入示例），表格即时筛选。\n扫描机器的 SN/IMEI：若不匹配名称或 SKU，系统会查询服务器并显示「SN … = 商品 … · 在本店 / 在 … 门店 · 状态」，并有按钮打开该商品。"],
        tip: ["ลูกค้าถือกล่องมาถามว่าเครื่องนี้มาจากสาขาไหน ยิง SN ในช่องนี้ได้คำตอบทันที (อ่านอย่างเดียว ไม่เปลี่ยนสต๊อก)", "Customer brings a box and asks where the unit came from? Scan its SN here for an instant answer (read-only; stock isn't changed).", "顾客拿着包装问机器来自哪家店？在此扫 SN 立即得到答案（只读，不改变库存）。"],
      },
      {
        target: "posx-stock-table",
        title: ["อ่านคอลัมน์ให้ถูก", "Read the columns correctly", "正确理解各列"],
        body: ["คงเหลือ = ของที่อยู่ในสาขา · จองแล้ว = ใบโอนขาออกที่ยังไม่ถึงปลายทาง · พักตรวจ = ชำรุด/SN ผิด ขายไม่ได้ · พร้อมขาย (หัวสีเขียว) = คงเหลือ − จองแล้ว − พักตรวจ · กำลังส่งเข้า = ใบโอนเข้าที่ยังรับไม่ครบ\nคอลัมน์ซ่อนเพิ่มได้จากเมนูคอลัมน์: จองบิล · กันสต๊อก · มูลค่า · อายุสต๊อก (วัน) · บาร์โค้ด (ต้นทุนเห็นเฉพาะผู้มีสิทธิ์)", "On hand = in the branch · reserved = outgoing transfers not yet arrived · quarantine = damaged / wrong SN, not sellable · sellable (green header) = on hand − reserved − quarantine · incoming = transfers in, not fully received.\nMore columns via the column menu: order reserved · held · value · stock age (days) · barcode (cost only for permitted users).", "现有 = 门店实物 · 已预留 = 未到达的调出单 · 待检 = 损坏/SN 错误，不可售 · 可售（绿色表头）= 现有 − 已预留 − 待检 · 在途调入 = 尚未收齐的调入单。\n可从列菜单显示更多列：订单预留 · 保留 · 货值 · 库龄（天）· 条码（成本仅有权限者可见）。"],
        tip: ["ตอบลูกค้าด้วยคอลัมน์ “พร้อมขาย” เสมอ ไม่ใช่ “คงเหลือ” — ของที่จองหรือพักตรวจขายไม่ได้", "Always answer customers with “Sellable”, not “On hand” — reserved or quarantined goods can't be sold.", "回答顾客时一律看「可售」，不是「现有」——已预留或待检的货不能卖。"],
      },
      {
        target: "posx-stock-row",
        action: "click",
        title: ["เปิดรายละเอียดสินค้า · คลิกขวา = งานต่อ", "Open product details · right-click = next actions", "打开商品详情 · 右键 = 后续操作"],
        body: ["กดแถวสินค้าเพื่อเปิดแผงรายละเอียดทางขวา\nคลิกขวา (หรือ ⋯) ที่แถว: เปิดรายละเอียด · คัดลอก SKU · ขอโอนสินค้าเข้าสาขา · ตรวจนับสต๊อก · ขอปรับสต๊อก — ไปหน้าที่เกี่ยวข้องได้ในคลิกเดียว", "Tap a product row to open the details panel on the right.\nRight-click (or ⋯) a row: open details · copy SKU · request a transfer in · stock count · request adjustment — one click to the right page.", "点商品行在右侧打开详情面板。\n右键（或 ⋯）行：打开详情 · 复制 SKU · 申请调入 · 盘点 · 申请调整——一键跳到相应页面。"],
        tip: ["หน้านี้ดูอย่างเดียว ยอดเปลี่ยนจากขาย/รับ/โอน/นับ/ปรับเท่านั้น — ใช้เมนูคลิกขวาไปทำงานที่หน้านั้นแทน", "This page is view-only; quantities change only via sales/receipts/transfers/counts/adjustments — use the right-click menu to jump there.", "此页仅查看，数量只通过销售/入库/调拨/盘点/调整变化——用右键菜单跳转办理。"],
      },
      {
        target: "posx-stock-drawer",
        title: ["แผงรายละเอียด: แท็บต่าง ๆ", "Details panel: tabs", "详情面板：各标签"],
        body: ["• ภาพรวม — พร้อมขาย · ขาย/วัน · พอขายกี่วัน · แยกยอดสต๊อก (คงเหลือ/จองโอนออก/พักตรวจ/พร้อมขาย/จองบิล/กันสต๊อก/กำลังส่งออก/กำลังส่งเข้า) · รวมทุกสาขา · ขาย 30 วัน · รับประกัน\n• ตามสาขา — สาขาอื่นมีเท่าไร (คงเหลือ/จอง/พร้อมขาย)\n• Ledger — ความเคลื่อนไหว ขาย/คืน/โอน/นับ/ปรับ พร้อมยอดคงเหลือ\n• Serial — SN ของสินค้านี้ (เฉพาะสินค้ามี SN)\n• ใบโอน/รับเข้า — เอกสารที่เกี่ยวข้อง", "• Overview — sellable · sales/day · days of stock · stock breakdown (on hand/reserved out/quarantine/sellable/order reserved/held/on the way out/incoming) · all branches · sold 30d · warranty\n• By location — how many other branches have (on hand/reserved/sellable)\n• Ledger — sales/returns/transfers/counts/adjustments with balance\n• Serial — this product's SNs (serial items only)\n• Transfers/receipts — related documents", "• 概览 — 可售 · 日均销量 · 可售天数 · 库存明细（现有/调出预留/待检/可售/订单预留/保留/在途调出/在途调入）· 全门店 · 30 天销量 · 保修\n• 按门店 — 其他门店的数量（现有/预留/可售）\n• Ledger — 销售/退货/调拨/盘点/调整及余额\n• Serial — 此商品的 SN（仅序列号商品）\n• 调拨/入库 — 相关单据"],
        tip: ["ถ้าเห็น “คาดหมดภายใน ~n วัน” ให้แจ้งหัวหน้าเติมของ หรือดูแท็บ “ตามสาขา” แล้วขอโอนจากสาขาที่มีมากที่สุด", "Seeing “Est. stockout in ~n days”? Tell your supervisor to restock, or check “By location” and request a transfer from the branch with the most.", "看到「预计缺货 ~n 天」时，请通知主管补货，或在「按门店」查看并向库存最多的门店申请调拨。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• เริ่มที่ชิป “ใกล้หมด / หมด / ติดลบ” ทุกเช้า\n• ตอบลูกค้าด้วยคอลัมน์ “พร้อมขาย”\n• ยิง SN ในช่องค้นหา = รู้ทันทีว่าเครื่องอยู่ที่ไหน\n• ของหมด → แท็บ “ตามสาขา” ดูว่าสาขาไหนมี แล้วขอโอน (คลิกขวาที่แถว)\n• ยอดไม่ตรง/ติดลบ → ตรวจนับ / ปรับสต๊อก", "• Start each morning with the “Low / Out / Negative” chips\n• Answer customers with the “Sellable” column\n• Scan an SN in search = know where that unit is instantly\n• Out of stock → “By location” tab to find a branch, then request a transfer (right-click the row)\n• Wrong / negative qty → stock count / adjustment", "• 每天早上先看「不足 / 缺货 / 负库存」标签\n• 用「可售」列回答顾客\n• 在搜索框扫 SN = 立即知道机器在哪\n• 缺货 → 「按门店」找有货门店并申请调拨（右键行）\n• 数量不符/负库存 → 盘点 / 调整"],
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
        title: ["กล่องสรุป + ชิปสถานะ", "Summary tiles + status chips", "汇总块 + 状态标签"],
        body: ["กล่องสรุป: รออนุมัติ · อนุมัติแล้ว · ไม่อนุมัติ · มูลค่าที่อนุมัติ (ทุน) — กดกล่องเพื่อกรอง\nชิปสถานะ: รออนุมัติ · ทั้งหมด · อนุมัติแล้ว · ไม่อนุมัติ · ยกเลิก — เริ่มที่ “รออนุมัติ” เพื่อเคลียร์งาน · เลือก “ทั้งหมด” เมื่อต้องการดูย้อนหลังว่าใครอนุมัติหรือไม่อนุมัติอะไร", "Summary tiles: pending · approved · rejected · approved value (cost) — tap a tile to filter.\nStatus chips: Pending · All · Approved · Rejected · Cancelled — start with “Pending” to clear the queue · pick “All” to review who approved or rejected what.", "汇总块：待审批 · 已批准 · 未批准 · 已批准金额（成本）——点击方块筛选。\n状态标签：待审批 · 全部 · 已批准 · 未批准 · 已取消——先从「待审批」清理待办 · 选「全部」可回顾谁批准或拒绝了什么。"],
        tip: ["ตัวเลขอนุมัติแล้ว/ไม่อนุมัติ/มูลค่า จะแสดงเมื่อเลือก “ทั้งหมด” (ระบบโหลดย้อนหลังให้) · ตารางแสดงล่าสุด 100 ใบ", "Approved / rejected / value numbers show once you pick “All” (history is loaded then) · the table shows the latest 100 requests.", "选「全部」后才显示已批准/未批准/金额数字（届时加载历史）· 表格显示最近 100 张。"],
      },
      {
        target: "posx-adjust-list",
        title: ["อ่านใบขอปรับ", "Read the requests", "阅读调整申请"],
        body: ["คอลัมน์: เลขที่ · ขอเมื่อ · สถานะ · เหตุผล · หมายเหตุ · รายการ (SKU ±จำนวน) · ชิ้น ± · มูลค่า (ทุน — ลบ = เสียหาย) · ผู้ขอ · ผู้ตัดสิน · เหตุผลตัดสิน\nคลิกแถวเพื่อดูรายการและ SN ครบ · คลิกขวา: ดูรายละเอียด · คัดลอกเลขที่ · อนุมัติ / ไม่อนุมัติ · ยกเลิกใบขอ (ของตัวเอง) · ดาวน์โหลดได้เฉพาะ Excel", "Columns: no. · requested · status · reason · note · items (SKU ±qty) · units ± · value (cost — negative = loss) · requester · decided by · decision note.\nClick a row for full items and SNs · right-click: view details · copy number · approve / reject · cancel request (your own) · Excel download only.", "列：编号 · 申请时间 · 状态 · 原因 · 备注 · 项目（SKU ±数量）· 件数 ± · 金额（成本——负数 = 损失）· 申请人 · 审批人 · 审批意见。\n点行查看完整项目和 SN · 右键：查看详情 · 复制编号 · 批准 / 不批准 · 取消申请（本人）· 仅可下载 Excel。"],
        tip: ["เรียงคอลัมน์ “มูลค่า (ทุน)” จากน้อยไปมาก จะเห็นใบที่เสียหายมากที่สุดก่อน — ตรวจของจริงใบนั้นก่อนอนุมัติ", "Sort “Value (cost)” ascending to see the biggest losses first — inspect those physically before approving.", "将「金额（成本）」升序排序，先看到损失最大的申请——批准前先实地核查。"],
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
    summary: ["เน็ตหลุด/ปิดหน้าจอระหว่างรับเงิน → ตรวจสอบล่าสุด → ทำตามคอลัมน์ “สิ่งที่ต้องทำ” ในกลุ่ม “ต้องจัดการตอนนี้” → รับทราบบิลที่บันทึกแล้ว (ทีละแถวหรือหลายแถว) หรือปลดจองถ้ายังไม่ได้รับเงิน", "Connection lost or screen closed mid-payment → Refresh → follow the “Next step” column in the “Needs action now” group → acknowledge recorded sales (one or many) or release if unpaid", "收款中断网或关闭页面 → 刷新 → 按「需立即处理」组中「下一步」列操作 → 确认已记录单据（单条或批量），或在未收款时解除预留"],
    pages: ["/pos/recovery"],
    start: "/pos/recovery",
    minutes: 3,
    perm: "pos.sell",
    steps: [
      {
        title: ["ทำไมต้องตรวจก่อนรับเงินใหม่", "Why check before charging again", "为何重收前要先核查"],
        body: ["ทุกครั้งที่กดชำระเงิน ระบบจองรายการไว้ที่เซิร์ฟเวอร์กลาง ถ้าเน็ตหลุด เครื่องค้าง หรือปิดหน้าจอระหว่างรับเงิน บิลอาจถูกบันทึกไปแล้วหรือยังไม่บันทึกก็ได้\nหน้านี้เป็นตารางรายการรับชำระของคุณในสาขาปัจจุบัน ให้ตรวจผลก่อน จะได้ไม่เก็บเงินลูกค้าซ้ำ", "Each checkout is reserved on the central server. If the connection drops, the device freezes or the screen closes mid-payment, the bill may or may not have been recorded.\nThis page is a table of your checkouts in the current branch — check it before charging the customer again.", "每次收款都会在中央服务器预留。若收款中断网、设备卡住或页面关闭，单据可能已记录也可能未记录。\n此页以表格列出您在当前门店的收款项目，重收前先核查，避免重复收款。"],
        tip: ["ใช้กับระบบจริงเท่านั้น · เปิดได้จากเมนู “ตรวจรายการรับชำระ” บนแถบด้านบน", "Live mode only · open it from “Checkout recovery” in the top bar.", "仅正式系统可用 · 从顶部「收款核查」进入。"],
      },
      {
        target: "posx-recovery-refresh",
        action: "click",
        title: ["ตรวจสอบล่าสุด", "Refresh", "刷新"],
        body: ["กด “ตรวจสอบล่าสุด” เพื่อดึงสถานะล่าสุดจากเซิร์ฟเวอร์ก่อนตัดสินใจทุกครั้ง ข้าง ๆ บอกเวลา “ตรวจล่าสุด” และจุดสี (เขียว = ปกติ · ส้ม = กำลังตรวจ · แดง = ตรวจไม่สำเร็จ)\nปุ่ม “อัตโนมัติ 30 วิ” ให้ระบบตรวจซ้ำเองทุก 30 วินาที กดอีกครั้งเพื่อปิด", "Tap “Refresh” to pull the latest status before any decision. Next to it you see “Checked hh:mm” and a dot (green = fine · amber = checking · red = check failed).\n“Auto 30s” re-checks every 30 seconds; tap again to turn it off.", "做任何决定前先点「刷新」获取最新状态。旁边显示「最近核查 时:分」和圆点（绿=正常 · 橙=核查中 · 红=核查失败）。\n「自动 30 秒」每 30 秒自动重新核查，再点一次关闭。"],
        tip: ["กดซ้ำได้ไม่เสียอะไร — โดยเฉพาะตอนเน็ตเพิ่งกลับมา · จุดแดง/ขึ้นว่าตรวจไม่สำเร็จ = ห้ามรับเงินซ้ำจนกว่าจะตรวจได้", "Refreshing is harmless — do it especially right after the connection returns · red dot / check failed = never charge again until it checks.", "刷新无副作用——尤其在刚恢复网络时 · 红点/核查失败 = 核查成功前切勿重复收款。"],
      },
      {
        target: "posx-recovery-warning",
        action: "click",
        title: ["แถบสถานะ + “บันทึกกลาง ≠ เงินเข้าบัญชี”", "Status strip + “Recorded ≠ money in the bank”", "状态条 +「已记录 ≠ 已到账」"],
        body: ["แถบบนสุดสรุปให้ในประโยคเดียว เช่น “มี 2 รายการต้องจัดการก่อนรับเงินบิลใหม่” หรือ “ไม่มีรายการค้าง — รับเงินบิลใหม่ได้ตามปกติ”\nกดชิป “บันทึกกลาง ≠ เงินเข้าบัญชี” เพื่ออ่านคำอธิบาย: บันทึกกลางยืนยันแค่ว่ามีบิลใน POS ไม่ได้แปลว่าเงินเข้าธนาคารแล้ว", "The top strip sums it up in one line, e.g. “2 checkout(s) need action before taking a new payment” or “Nothing pending — you can take new payments as usual”.\nTap the “Recorded ≠ money in the bank” chip to read why: a central record confirms a POS bill, not bank settlement.", "顶部状态条一句话总结，例如「有 2 项需在新收款前处理」或「没有挂起项目 —— 可正常收取新单款项」。\n点「已记录 ≠ 已到账」标签查看说明：中央记录只确认 POS 有单据，不代表款项已到银行。"],
        tip: ["ลูกค้าถูกหักเงินแต่รายการยังไม่จบ → ตรวจสลิป/เครื่อง EDC และแจ้งหัวหน้า ห้ามเรียกเก็บใหม่โดยไม่ตรวจสอบ", "Customer charged but the checkout didn't finish → check the slip/EDC and tell a supervisor; never charge again unchecked.", "顾客已扣款但交易未完成 → 核对凭条/EDC 并通知主管，未经核查不得重新收款。"],
      },
      {
        target: "posx-recovery-kpi",
        action: "click",
        title: ["กล่องสรุป 4 ช่อง — กดเพื่อกรอง", "Four summary tiles — tap to filter", "四个汇总块 — 点击筛选"],
        body: ["• รอตรวจสอบ / กำลังรับชำระ = ยังไม่จบ ต้องจัดการ\n• บันทึกกลางแล้ว = มีบิลแล้ว (บอกว่ายังไม่รับทราบกี่รายการ)\n• ยกเลิกก่อนรับเงิน = ไม่มีบิล ไม่มีเงิน\n• บันทึกกลางวันนี้ = รายการล่าสุดทั้งหมด\nกดกล่องเพื่อกรองตาราง กดซ้ำเพื่อกลับไปดูทั้งหมด", "• Active / needs review = unfinished, needs action\n• Recorded centrally = bill exists (shows how many aren't acknowledged yet)\n• Released unpaid = no bill, no money\n• Recorded today = all latest checkouts\nTap a tile to filter the table; tap again to show everything.", "• 待核查 / 收款中 = 未完成，需处理\n• 已中央记录 = 已有单据（显示尚未确认的数量）\n• 收款前取消 = 无单据、无收款\n• 今日已记录 = 全部最近项目\n点击方块筛选表格，再点一次恢复全部。"],
        tip: ["ก่อนปิดกะ กล่อง “รอตรวจสอบ / กำลังรับชำระ” ควรเป็น 0 — ถ้ายังมี ให้จัดการให้จบหรือแจ้งหัวหน้า", "Before closing the shift, “Active / needs review” should be 0 — finish them or escalate.", "交班前「待核查 / 收款中」应为 0——请处理完毕或上报。"],
      },
      {
        target: "posx-recovery-search",
        action: "input",
        expect: { minLength: 3, example: ["1290", "1290", "1290"] },
        title: ["ค้นหา + ชิปกรอง", "Search + filter chips", "搜索 + 筛选标签"],
        body: ["ลองพิมพ์เลขบิล SKU SN หรือยอดเงินในช่องค้นหา (ไม่บังคับ — กดถัดไประบบใส่ตัวอย่างให้) ตารางกรองทันที\nชิปข้าง ๆ: ทั้งหมด · ต้องจัดการ · บันทึกแล้ว · ยกเลิก พร้อมตัวเลขจำนวน — ชิป “ต้องจัดการ” เป็นสีส้มเมื่อมีรายการค้าง", "Try typing a bill no., SKU, SN or amount (optional — press Next for a sample); the table filters instantly.\nChips beside it: All · Needs action · Recorded · Released, each with a count — “Needs action” turns amber when something is pending.", "试着输入单号、SKU、SN 或金额（非必填——点下一步填入示例），表格即时筛选。\n旁边的标签：全部 · 需处理 · 已记录 · 已取消，均带数量——有挂起项目时「需处理」显示为橙色。"],
        tip: ["ลูกค้าถือสลิปมา ให้ค้นด้วยยอดเงินบนสลิป จะเจอรายการที่ตรงเร็วที่สุด", "Customer holding a slip? Search by the amount on it — fastest way to find the matching checkout.", "顾客拿着凭条时，用凭条上的金额搜索最快找到对应项目。"],
      },
      {
        target: "posx-recovery-list",
        title: ["ตาราง: “ต้องจัดการตอนนี้” อยู่บนสุด", "Table: “Needs action now” pinned on top", "表格：「需立即处理」置顶"],
        body: ["ตารางแบ่งเป็นกลุ่ม: “ต้องจัดการตอนนี้” (ไฮไลต์ ปักไว้บนสุด) → “บันทึกกลางแล้ว · ขายสำเร็จ ไม่ต้องรับเงินซ้ำ” → “ยกเลิกก่อนรับเงิน”\nคอลัมน์: สถานะ · เวลา · เลขบิล · สินค้า · ช่องทางชำระ · ยอดที่บันทึก · ยอดบิล · สิ่งที่ต้องทำ · ปุ่ม\nอ่านคอลัมน์ “สิ่งที่ต้องทำ” ก่อนเสมอ — ระบบบอกว่ารายการนั้นต้องทำอะไรต่อ เช่น ตรวจสลิป/EDC แจ้งหัวหน้า หรือ “— ไม่ต้องทำอะไร”", "The table is grouped: “Needs action now” (highlighted, pinned on top) → “Recorded centrally · sold, don't charge again” → “Released unpaid · no bill, no money”.\nColumns: status · time · bill no. · items · payment · recorded · bill total · next step · action.\nAlways read the “Next step” column first — it tells you what to do with that checkout, e.g. check slip/EDC, escalate, or “— nothing to do”.", "表格分组：「需立即处理」（高亮置顶）→「已中央记录 · 已成交，请勿重复收款」→「收款前取消 · 无单据、无收款」。\n列：状态 · 时间 · 单号 · 商品 · 支付方式 · 已记录 · 单据金额 · 下一步 · 操作。\n务必先看「下一步」列——系统会说明该项目接下来要做什么，例如核对凭条/EDC、上报主管，或「— 无需操作」。"],
        tip: ["สถานะสีแดง “มีรับชำระค้าง · รอหัวหน้าตรวจ” = มีการบันทึกรับเงินไปบางส่วนแล้ว ห้ามปลดจองเอง ให้หัวหน้าตรวจ · เทียบยอดและเวลากับสลิป/ใบ EDC ก่อนตัดสินใจทุกครั้ง", "Red “Partly paid · supervisor review” = some payment was recorded — don't release it yourself; a supervisor must review · always match amount and time with the slip/EDC receipt first.", "红色「已部分收款 · 待主管核查」= 已记录部分收款，不能自行解除，须主管核查 · 决定前务必与凭条/EDC 单核对金额和时间。"],
      },
      {
        target: "posx-recovery-ack",
        title: ["บันทึกกลางแล้ว → “รับทราบ” (ทีละแถวหรือหลายแถว)", "Recorded → “Acknowledge” (one or many)", "已记录 →「确认」（单条或批量）"],
        body: ["แถวที่บันทึกกลางแล้วมีปุ่มสั้น “รับทราบ” กดแล้วระบบล้างการรับชำระที่ค้างในเครื่องนี้ (และตะกร้าถ้าเป็นรายการเดียวกัน) — บิลขายสำเร็จแล้ว ไม่ต้องรับเงินซ้ำ\nมีหลายบิล: ติ๊กช่องหน้าแถวแล้วกด “รับทราบที่เลือก (n)” หรือกด “รับทราบทั้งหมด (n)” ทีเดียว (ติ๊กได้เฉพาะบิลที่บันทึกกลางแล้วและยังไม่รับทราบ)", "Recorded rows have a short “Acknowledge” button — it clears the stuck checkout on this device (and the cart if it's the same one). The sale is done; don't collect again.\nSeveral bills? Tick the row boxes and tap “Acknowledge selected (n)”, or “Acknowledge all (n)” at once (only recorded, not-yet-acknowledged bills can be ticked).", "已记录的行有简短按钮「确认」，点后清除本机卡住的收款（若为同一单也会清空购物车）——该单已成交，请勿重复收款。\n多张单据：勾选行前复选框后点「确认所选（n）」，或一次点「全部确认（n）」（仅可勾选已中央记录且未确认的单据）。"],
        tip: ["ลูกค้าอยากได้ใบเสร็จ ให้แตะแถวแล้วพิมพ์/ส่งใบเสร็จจากรายละเอียดบิล แทนการขายใหม่ — ไม่เกิดบิลซ้ำ · “รับทราบ” จำไว้ในเครื่องนี้เพื่อจัดลำดับเท่านั้น ไม่เปลี่ยนบิล", "Customer wants a receipt? Tap the row and print/send it from the bill details instead of selling again — no duplicate bill · “Acknowledged” is remembered on this device for sorting only; it doesn't change the bill.", "顾客需要小票时，点该行并从单据详情打印/发送，而不是重新销售——不会产生重复单据 ·「已确认」仅保存在本机用于排序，不会改变单据。"],
      },
      {
        target: "posx-recovery-release",
        title: ["ยังไม่ได้รับเงิน → “ปลดจอง”", "Unpaid → “Release”", "未收款 →「解除预留」"],
        body: ["ถ้ามั่นใจว่ายังไม่ได้รับเงินเลย กดปุ่ม “ปลดจอง” ในแถว (ชื่อเต็ม: ยืนยันว่าไม่ได้รับเงิน / ปลดจอง) แล้วยืนยันอีกครั้ง ของที่จองไว้จะกลับมาขายได้ และรายการย้ายไปกลุ่ม “ยกเลิกก่อนรับเงิน”", "If you're sure no money was taken, tap the row's “Release” button (full name: Confirm unpaid / release) and confirm again. Reserved items become sellable and the row moves to “Released unpaid”.", "确定完全未收款时，点行内「解除预留」按钮（全称：确认未收款 / 解除预留）并再次确认。预留商品恢复可售，该行移至「收款前取消」。"],
        tip: ["มีการบันทึกรับชำระบางส่วนแล้ว ระบบไม่ให้ปลดจอง ต้องให้หัวหน้าตรวจก่อน · ไม่แน่ใจ = อย่าปลด ให้เก็บไว้แล้วแจ้งหัวหน้า", "If any payment was recorded, release is blocked until a supervisor reviews · unsure = don't release; keep it and escalate.", "若已记录部分收款，系统禁止解除，须主管核查 · 不确定就不要解除，保留并上报。"],
      },
      {
        target: "posx-recovery-list",
        title: ["แตะแถว = รายละเอียด/เอกสาร · คลิกขวา = เมนู", "Tap a row = details/documents · right-click = menu", "点行 = 详情/文档 · 右键 = 菜单"],
        body: ["แตะแถวเพื่อเปิดรายละเอียดบิล: ยอดบิล · บันทึกรับชำระแล้ว · คงเหลือ · สินค้า · การรับชำระที่บันทึก · ไทม์ไลน์สถานะ · เอกสาร (ใบเสร็จออกเมื่อบันทึกกลางสำเร็จเท่านั้น)\nคลิกขวา (หรือปุ่ม ⋯) ที่แถว: ดูรายละเอียด/เอกสาร · คัดลอกเลขบิล/ยอดบิล · ดูที่มาของบิล · รับทราบ / ปลดจอง\nกดหัวคอลัมน์เพื่อเรียง/กรอง/ซ่อน · ดาวน์โหลดได้เฉพาะ Excel (ไม่มีลิงก์แชร์ เพราะเป็นรายการส่วนตัวของคุณ)", "Tap a row for the bill details: bill total · recorded payments · outstanding · items · recorded payments list · status timeline · documents (receipts exist only once the sale is recorded centrally).\nRight-click (or ⋯) a row: view details/documents · copy bill no./total · open bill trace · acknowledge / release.\nTap a header to sort/filter/hide · Excel download only (no share link — it's your personal list).", "点行打开单据详情：单据金额 · 已记录收款 · 未收 · 商品 · 收款记录 · 状态时间线 · 文档（仅在中央记录成功后才有小票）。\n右键（或 ⋯）行：查看详情/文档 · 复制单号/金额 · 查看账单来源 · 确认 / 解除预留。\n点表头可排序/筛选/隐藏 · 仅可下载 Excel（无分享链接，此页为您的个人列表）。"],
        tip: ["บิลที่ขายจากอีกเครื่อง รายละเอียดจะแสดงเอกสารจากระบบกลางให้ — ไม่ต้องไปหาที่เครื่องเดิม", "Sold on another device? The details show documents from the central system — no need to go to that device.", "在其他设备售出的单据，详情会显示中央系统的文档——无需到原设备查找。"],
      },
      {
        title: ["สรุป", "Summary", "小结"],
        body: ["• รับเงินแล้วสะดุด → มาหน้านี้ก่อน → ตรวจสอบล่าสุด\n• ดูกลุ่ม “ต้องจัดการตอนนี้” ทำตามคอลัมน์ “สิ่งที่ต้องทำ”\n• บันทึกกลางแล้ว → รับทราบ (ทีละแถว / ที่เลือก / ทั้งหมด) ไม่เก็บเงินซ้ำ\n• ไม่ได้รับเงินแน่นอน → ปลดจอง\n• ไม่แน่ใจ/ลูกค้าถูกหักเงิน → ตรวจสลิป/EDC แล้วแจ้งหัวหน้า", "• Payment interrupted → come here first → Refresh\n• Check “Needs action now” and follow the “Next step” column\n• Recorded → acknowledge (row / selected / all), don't charge again\n• Definitely unpaid → release\n• Unsure / customer charged → check slip/EDC and escalate", "• 收款中断 → 先来此页 → 刷新\n• 查看「需立即处理」，按「下一步」列操作\n• 已记录 → 确认（单条 / 所选 / 全部），不重复收款\n• 确定未收款 → 解除预留\n• 不确定/顾客已扣款 → 核对凭条/EDC 并上报"],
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
  // ------------------------------------------------------------------
  // สินค้าที่ยังไม่มี SKU ในระบบ (0161) — หน้าร้านขาย → หลังบ้านผูก SKU → ปิดบิล
  // ------------------------------------------------------------------
  {
    id: "posx-pending-sku",
    group: "sales",
    title: ["ขายสินค้าที่ยังไม่มีในระบบ (รอผูก SKU)", "Sell items not yet in the system (SKU pending)", "销售系统中尚无的商品（待绑定 SKU）"],
    summary: ["ของมาถึงร้านแต่ยังไม่มีรหัสในระบบ → กรอกชื่อ/ราคา/แบรนด์ → รับเงิน+พิมพ์ใบรับเงิน → หลังบ้านผูก SKU → ปิดบิลจริง", "Goods arrived but have no code yet → enter name/price/brand → take payment + print a receipt → back office maps the SKU → close the real bill", "商品已到店但系统无编码 → 填写名称/价格/品牌 → 收款并打印收据 → 后台绑定 SKU → 正式结单"],
    pages: ["/pos/sell", "/pos/holds", "/admin/pending-sku"],
    start: "/pos/sell",
    minutes: 4,
    perm: "sale.pending_item",
    steps: [
      {
        title: ["ใช้เมื่อไร", "When to use it", "何时使用"],
        body: ["สินค้ามาถึงร้านแล้ว ลูกค้าจะซื้อ แต่สแกน/ค้นหาแล้ว “ไม่พบในระบบ” (ยังไม่รับเข้าคลัง หรือยังไม่มีรหัสสินค้าใน POS)\nขายได้เลยโดยไม่ต้องรอ: ระบบบันทึกเป็น “ขายก่อน · รอปิดบิล” รับเงินและพิมพ์ใบรับเงินให้ลูกค้าได้ทันที แล้วหลังบ้านผูก SKU จริงทีหลัง", "The goods are in the store and the customer wants them, but scanning/searching says “not found” (not yet received, or no product code in the POS).\nSell without waiting: it's saved as “Sell now · close later”; you take payment and print a receipt immediately, and the back office maps the real SKU later.", "商品已到店，顾客要买，但扫描/搜索显示“未找到”（尚未入库或 POS 中无商品编码）。\n无需等待即可销售：系统保存为“先售 · 待结单”，可立即收款并打印收据，后台稍后绑定真实 SKU。"],
        tip: ["ถ้าสินค้ามีในระบบแล้วแต่เครื่องยังไม่เห็น ให้ซิงก์แคตตาล็อกก่อน — ระบบจะไม่ยอมให้ใช้บาร์โค้ด/SN ที่มีอยู่แล้ว", "If the product exists but this device can't see it, sync the catalog first — the system rejects barcodes/SN that already exist.", "若商品已存在但本机看不到，请先同步目录 — 系统会拒绝已存在的条码/SN。"],
      },
      {
        target: "pos-pending-open",
        title: ["กดเพิ่มสินค้าที่ยังไม่มีในระบบ", "Tap “Add an item not yet in the system”", "点击“添加系统中尚无的商品”"],
        body: ["กดปุ่ม “นอกระบบ” (รูปกล่องมีเครื่องหมาย +) ข้างช่องค้นหา หรือเมื่อค้นหาแล้วไม่พบ จะมีปุ่ม “ขายเป็นสินค้าที่ยังไม่มีในระบบ” ใต้ข้อความไม่พบ (ระบบเติมบาร์โค้ด/ชื่อที่พิมพ์ไว้ให้)", "Tap “Not listed” (the box-with-plus button) next to the search field — or, when a search finds nothing, tap “Sell as an item not yet in the system” under the not-found message (what you typed is prefilled as barcode/name).", "点击搜索框旁的“未建档”（带 + 的盒子按钮）；或搜索无结果时，点击提示下方的“作为系统中尚无的商品销售”（已输入的条码/名称会自动填入）。"],
        tip: ["ต้องมีสิทธิ์ “ขายสินค้าที่ยังไม่มี SKU ในระบบ” · ถ้าตั้งเป็น “ต้องอนุมัติ” หรือพนักงานขายใส่ยอดเกิน 50,000 บาท ต้องให้หัวหน้าใส่ PIN", "Needs the “Sell items not yet in the system” permission · if it is set to “approval”, or a staff line exceeds ฿50,000, a supervisor enters a PIN.", "需“销售系统中尚无 SKU 的商品”权限 · 若设为“需审批”，或店员单行超过 50,000 泰铢，需主管输入 PIN。"],
      },
      {
        target: "pos-pending-form",
        title: ["กรอกข้อมูลสินค้า", "Fill in the item", "填写商品信息"],
        body: ["บังคับ: ชื่อสินค้า/รุ่น · ราคาขายจริงต่อชิ้น (รวม VAT) · จำนวน\nช่วยหลังบ้านหาสินค้าตรงตัว: แบรนด์ · บาร์โค้ดบนกล่อง · SN ที่ส่งมอบ · รูปถ่ายสินค้า/กล่อง · หมายเหตุ", "Required: product/model name · actual unit price (incl. VAT) · quantity.\nHelps the back office find the exact product: brand · barcode on the box · delivered SN · photo of the item/box · note.", "必填：商品/型号名称 · 实际单价（含税）· 数量。\n帮助后台准确匹配：品牌 · 包装条码 · 交付 SN · 商品/包装照片 · 备注。"],
      },
      {
        target: "pos-pending-badge",
        title: ["ในตะกร้าจะมีป้าย “ยังไม่มี SKU ในระบบ”", "The cart shows “No SKU in system yet”", "购物车显示“系统中尚无 SKU”"],
        body: ["ใส่สินค้าอื่นปนในบิลเดียวกันได้ · กดชำระเงินแล้วระบบพาไป “ขายก่อน · รอปิดบิล” อัตโนมัติ (เหตุผลเติมให้) → บันทึก/รับชำระ → พิมพ์ใบรับเงิน (ชั่วคราว) ให้ลูกค้า มีหมายเหตุ “รหัสสินค้ารอยืนยัน”", "You can mix other products in the same bill · pressing Pay takes you to “Sell now · close later” automatically (reason prefilled) → save/take payment → a temporary payment receipt prints with the note “SKU pending confirmation”.", "可与其他商品同单 · 点收款后自动进入“先售 · 待结单”（原因已填）→ 保存/收款 → 打印临时收据，并注明“商品编码待确认”。"],
        tip: ["ยังใช้คูปอง แต้ม ของแถม และการเปลี่ยนสินค้าในบิลนี้ไม่ได้ · ออฟไลน์: กด “พักบิล” ไว้ก่อน แล้วชำระเมื่อออนไลน์ · ใบกำกับภาษีออกเมื่อปิดบิลจริง", "Coupons, points, gifts and exchanges can't be used on this bill · offline: press “Hold” and pay once online · the tax invoice is issued when the real bill closes.", "此单暂不支持优惠券、积分、赠品和换货 · 离线时先“挂单”，联网后再收款 · 正式结单时开具税务发票。"],
      },
      {
        path: "/admin/pending-sku",
        target: "pending-sku-table",
        title: ["หลังบ้าน: สินค้ารอผูก SKU", "Back office: Pending SKU items", "后台：待绑定 SKU 商品"],
        body: ["หลังบ้าน → ยอดขาย → สินค้ารอผูก SKU รวมทุกบรรทัดที่หน้าร้านขายไป (รูป ชื่อที่กรอก บาร์โค้ด/SN ราคา สาขา พนักงาน รอมานานเท่าไร)\nกดแถว → ค้นหาสินค้าจริง (SKU/ชื่อ/บาร์โค้ด) → ใส่ SN → “ผูก SKU” · ชื่อซ้ำหลายบิล ติ๊กเลือก (หรือ “เลือกชื่อเดียวกันทั้งหมด”) แล้วผูกครั้งเดียว", "Back office → Sales → Pending SKU items lists every line stores sold (photo, typed name, barcode/SN, price, branch, staff, age).\nClick a row → search the real product (SKU/name/barcode) → add SN → “Map SKU”. Same name across bills: tick them (or “Select all with this name”) and map once.", "后台 → 销售 → 待绑定 SKU 商品列出门店售出的每一行（照片、填写名称、条码/SN、价格、门店、员工、等待时长）。\n点行 → 搜索真实商品（SKU/名称/条码）→ 填 SN →“绑定 SKU”。多单同名：勾选（或“选择同名全部”）后一次绑定。"],
        tip: ["ยังไม่มีสินค้าในระบบเลย → เพิ่มในคลังกลาง/Dataverse แล้วดึงแคตตาล็อกก่อน จากนั้นตรวจและเปิดขาย แล้วค่อยกลับมาผูก", "Product doesn't exist at all → add it in the central warehouse/Dataverse and pull the catalog, review & enable it, then come back to map.", "商品完全不存在 → 先在中央仓/Dataverse 新增并拉取目录，审核上架后再回来绑定。"],
      },
      {
        path: "/pos/holds",
        target: "ops-def-kpis",
        title: ["ผูกครบแล้ว → ปิดบิลจริง", "All mapped → close the real bill", "全部绑定 → 正式结单"],
        body: ["กลับไปที่ พักบิล → ขายก่อนรอปิดบิล (หรือ หลังบ้าน → บิลรอปิด) เปิดรายการ ตรวจ SN ติ๊กส่งมอบแล้ว กด “ตรวจและปิดบิล”\nตอนนี้ระบบจึงออกเลขบิลจริง ตัดสต๊อก ลง SN ส่งข้อมูลเข้า JST/คลังกลาง ให้แต้ม และนับยอดขาย (ลงวันที่ขายจริง)", "Go to Hold → Sell-now bills (or Back office → Pending bills), open the record, check SN, tick delivered and press “Verify & close bill”.\nOnly now does the system issue the real bill number, deduct stock, record SN, send to JST/central warehouse, award points and count the sale (on the actual sale date).", "前往 挂单 → 先售待结单（或 后台 → 待结单据），打开记录，核对 SN，勾选已交付并点“核对并结单”。\n此时系统才生成正式单号、扣库存、登记 SN、发送 JST/中央仓、发放积分并计入销售额（按实际销售日）。"],
        tip: ["ราคาที่ขายจริงต่างจากราคากลาง → ผู้ปิดบิลต้องมีสิทธิ์แก้ราคา · ยังไม่ผูกครบ ปุ่มปิดบิลจะกดไม่ได้", "If the actual price differs from list, the closer needs price-override permission · the close button stays disabled until every line is mapped.", "实际售价与标准价不同时，结单人需改价权限 · 未全部绑定前无法结单。"],
      },
    ],
  },
];
