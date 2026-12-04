import type { QuizBank } from "./types";

// ข้อสอบท้ายบท — ตั้งค่า & เชื่อมระบบ (คู่กับ ../topics/system.ts)
export const BANK: QuizBank = {
  "sys-settings": [
    {
      q: ["ตัวเลข \"ส่งไม่สำเร็จ\" ในหน้าตั้งค่าขึ้นสีแดง หมายความว่าอะไร", "The \"failed\" count on Settings is red. What does it mean?", "设置页「失败」数字显示红色，表示什么？"],
      choices: [
        ["สาขานั้นขายไม่ได้ทั้งวัน", "That branch can't sell all day", "该门店全天无法销售"],
        ["มีบิล/ข้อมูลในเครื่องนี้ที่ยังไปไม่ถึงเซิร์ฟเวอร์", "Some bills/data on this device haven't reached the server", "本机有单据/数据尚未到达服务器"],
        ["ราคาสินค้าผิด", "Product prices are wrong", "商品价格有误"],
        ["มีคนล็อกอินผิดรหัส", "Someone entered a wrong password", "有人输错密码"],
      ],
      answer: 1,
      explain: ["ตัวเลขนี้นับรายการในเครื่องที่ส่งขึ้นเซิร์ฟเวอร์ไม่สำเร็จ ต้องซิงก์ให้ผ่านก่อน", "It counts local items that failed to upload — get them synced first.", "该数字统计上传失败的本机项目，需先同步成功。"],
    },
    {
      q: ["ก่อนกด \"ล้างข้อมูลในเครื่อง\" ควรทำอะไรก่อน", "What should you do before \"Clear local data\"?", "点「清除本机数据」前应先做什么？"],
      choices: [
        ["ไม่ต้องทำอะไร ล้างได้เลย", "Nothing, just clear", "无需操作，直接清除"],
        ["ออกจากระบบ", "Sign out", "退出登录"],
        ["กดซิงก์ตอนนี้ และดูให้รายการรอส่งเป็น 0", "Press Sync now and make sure pending is 0", "点立即同步并确认待发送为 0"],
        ["เปลี่ยนภาษา", "Change language", "切换语言"],
      ],
      answer: 2,
      explain: ["ถ้ายังมีรายการค้าง การล้างข้อมูลจะทำให้บิลที่ยังไม่ส่งหายไป", "With items still pending, clearing would lose unsent bills.", "若仍有待发送项，清除会导致未发送单据丢失。"],
    },
    {
      q: ["ป้าย \"Demo\" ในการ์ดโหมดข้อมูลหมายถึงอะไร", "What does the \"Demo\" badge in Data mode mean?", "数据模式中的「Demo」标签表示什么？"],
      choices: [
        ["ข้อมูลอยู่ในเครื่องนี้เท่านั้น ไม่ได้ต่อฐานข้อมูลจริง", "Data lives only on this device, not the real database", "数据仅在本机，未连接真实数据库"],
        ["เชื่อมฐานข้อมูลจริงแล้ว", "Connected to the real database", "已连接真实数据库"],
        ["ระบบกำลังปิดปรับปรุง", "System under maintenance", "系统维护中"],
        ["ใช้ได้เฉพาะเจ้าของ", "Owner-only mode", "仅老板可用"],
      ],
      answer: 0,
      explain: ["Supabase = ฐานข้อมูลจริง · Demo = ข้อมูลอยู่ใน IndexedDB ของเครื่องนี้", "Supabase = real database · Demo = data in this device's IndexedDB.", "Supabase = 真实数据库 · Demo = 本机 IndexedDB 数据。"],
    },
    {
      q: ["ใครกดบันทึกข้อมูลบริษัท (หัวใบเสร็จ) ได้", "Who can save the company header info?", "谁可以保存公司抬头信息？"],
      choices: [
        ["พนักงานทุกคน", "Every staff member", "所有员工"],
        ["คนที่ล็อกอินด้วย PIN", "Anyone signed in with a PIN", "用 PIN 登录的人"],
        ["ลูกค้าที่ขอใบกำกับภาษี", "Customers asking for a tax invoice", "索取税务发票的客户"],
        ["คนที่มีสิทธิ์ \"ตั้งค่าระบบ\" (ระดับ HQ)", "People with the \"System settings\" permission (HQ)", "拥有「系统设置」权限者（总部级）"],
      ],
      answer: 3,
      explain: ["ปุ่มบันทึกถูกปิดสำหรับคนที่ไม่มีสิทธิ์ admin.settings และขึ้นข้อความแจ้งใต้ปุ่ม", "Save is disabled without admin.settings, with a note under the button.", "无 admin.settings 权限时保存按钮被禁用，并在下方提示。"],
    },
    {
      q: ["ทำไมเลขเอกสารไม่ชนกันแม้หลายเครื่องขายตอนออฟไลน์", "Why don't document numbers collide when several devices sell offline?", "为何多台设备离线销售时单号不冲突？"],
      choices: [
        ["เพราะห้ามขายตอนออฟไลน์", "Offline selling is blocked", "禁止离线销售"],
        ["เพราะเลขรันแยกรายสาขา/รายเครื่อง", "Numbers run separately per branch/device", "单号按门店/设备分别编号"],
        ["เพราะใช้เลขสุ่ม", "Random numbers are used", "使用随机号"],
        ["เพราะเซิร์ฟเวอร์ออกเลขให้ทีหลัง", "The server assigns numbers later", "服务器事后分配"],
      ],
      answer: 1,
      explain: ["แต่ละสาขา/เครื่องมีลำดับเลขของตัวเอง จึงไม่ซ้ำกันแม้ไม่ได้ต่อเน็ต", "Each branch/device has its own sequence, so numbers stay unique offline.", "每个门店/设备有独立序列，离线也不会重复。"],
    },
  ],

  "sys-stores": [
    {
      q: ["ลำดับโครงสร้างที่ถูกต้องคือข้อใด", "Which hierarchy is correct?", "哪个层级是正确的？"],
      choices: [
        ["บริษัท → สาขา → ร้าน → แบรนด์", "Company → Branch → Store → Brand", "公司 → 门店 → 店铺 → 品牌"],
        ["แบรนด์ → บริษัท → สาขา → ร้าน", "Brand → Company → Branch → Store", "品牌 → 公司 → 门店 → 店铺"],
        ["บริษัท → แบรนด์ → ร้าน → สาขา", "Company → Brand → Store → Branch", "公司 → 品牌 → 店铺 → 门店"],
        ["ร้าน → บริษัท → แบรนด์ → สาขา", "Store → Company → Brand → Branch", "店铺 → 公司 → 品牌 → 门店"],
      ],
      answer: 2,
      explain: ["ร้านอยู่ระหว่างแบรนด์กับสาขา และใต้สาขาคือเครื่อง POS", "Stores sit between brand and branch; POS devices are under branches.", "店铺位于品牌与门店之间，门店下是 POS 设备。"],
    },
    {
      q: ["ลบร้านแล้ว สาขาที่อยู่ในร้านจะเป็นอย่างไร", "After deleting a store, what happens to its branches?", "删除店铺后，其中门店会怎样？"],
      choices: [
        ["ถูกปลดออกจากร้าน แต่ไม่ถูกลบ", "They're detached but not deleted", "被解除关联但不会被删除"],
        ["ถูกลบไปด้วย", "They're deleted too", "一起被删除"],
        ["ย้ายไปร้านอื่นอัตโนมัติ", "Moved to another store automatically", "自动移到其他店铺"],
        ["ปิดขายทันที", "Stop selling immediately", "立即停售"],
      ],
      answer: 0,
      explain: ["การลบร้านแค่ปลดสาขาออก ข้อมูลสาขายังอยู่ครบ", "Deleting a store only detaches branches; branch data stays intact.", "删除店铺仅解除门店关联，门店数据完好。"],
    },
    {
      q: ["ทำไมบางสาขาไม่ขึ้นให้เลือกในฟอร์มร้าน", "Why don't some branches appear in the store form?", "为何部分门店未出现在店铺表单中？"],
      choices: [
        ["สาขานั้นปิดกะอยู่", "That branch's shift is closed", "该门店已关班"],
        ["สาขานั้นอยู่ในร้านอื่นแล้ว — สาขาหนึ่งอยู่ได้ร้านเดียว", "It already belongs to another store — one store per branch", "已属于其他店铺 — 每个门店只能属于一个店铺"],
        ["สาขานั้นไม่มีสต๊อก", "That branch has no stock", "该门店没有库存"],
        ["ต้องรีเฟรชหน้า", "You need to refresh", "需要刷新页面"],
      ],
      answer: 1,
      explain: ["ฟอร์มแสดงเฉพาะสาขาที่ยังไม่มีร้าน หรืออยู่ในร้านที่กำลังแก้", "The form lists only branches without a store or already in the one being edited.", "表单只列出尚无店铺或已在当前店铺的门店。"],
    },
    {
      q: ["ร้านที่จะเลิกใช้ชั่วคราว ควรทำอย่างไร", "A store is paused temporarily. What should you do?", "店铺暂时停用，应如何处理？"],
      choices: [
        ["ลบร้าน", "Delete it", "删除店铺"],
        ["ลบสาขาทั้งหมดในร้าน", "Delete all its branches", "删除其所有门店"],
        ["เปลี่ยนชื่อร้านเป็น \"ปิด\"", "Rename it \"closed\"", "改名为「关闭」"],
        ["เอาติ๊ก \"เปิดใช้งาน\" ออก", "Untick \"Active\"", "取消勾选「启用」"],
      ],
      answer: 3,
      explain: ["ปิดใช้งานแล้วการ์ดจะจางลงและกลับมาเปิดได้ ส่วนการลบกู้คืนไม่ได้", "Deactivating fades the card and is reversible; deletion can't be undone.", "停用后卡片变淡且可恢复，删除则无法恢复。"],
    },
  ],

  "sys-display-banners": [
    {
      q: ["แบนเนอร์จอลูกค้าแสดงตอนไหน", "When do customer display banners show?", "客显横幅何时显示？"],
      choices: [
        ["ตอนชำระเงินเสร็จ", "After payment", "付款完成后"],
        ["ตลอดเวลา ทับรายการสินค้า", "Always, over the cart", "始终显示，覆盖购物车"],
        ["ตอนจอว่าง ยังไม่มีสินค้าในตะกร้า", "When idle, with an empty cart", "空闲且购物车为空时"],
        ["เฉพาะตอนปิดกะ", "Only at shift close", "仅关班时"],
      ],
      answer: 2,
      explain: ["แบนเนอร์เลื่อนวนเมื่อยังไม่มีสินค้าในตะกร้า พอเริ่มขายจอจะแสดงรายการแทน", "Banners rotate while the cart is empty; once selling starts, the cart shows instead.", "购物车为空时轮播横幅，开始销售后改为显示购物车。"],
    },
    {
      q: ["อยากให้หน้าสินค้าในภาพไม่โดนตัดขอบ ในโหมดเต็มกรอบ ควรทำอย่างไร", "In Fill mode, how do you keep the product from being cropped?", "填满模式下如何避免商品被裁掉？"],
      choices: [
        ["ลากแถบแนวนอน/แนวตั้งเพื่อเลื่อนจุดที่โชว์", "Drag the horizontal/vertical sliders", "拖动水平/垂直滑块调整位置"],
        ["เพิ่มเวลาเลื่อนเป็น 60 วินาที", "Raise the time to 60 seconds", "把时长调到 60 秒"],
        ["อัปโหลดใหม่เป็นวิดีโอ", "Re-upload as a video", "改为上传视频"],
        ["กดปุ่มพาวเวอร์", "Press the power button", "点电源键"],
      ],
      answer: 0,
      explain: ["แถบ 0–100% เลือกว่าส่วนไหนของภาพอยู่กลางจอ (ใช้ได้เฉพาะโหมดเต็มกรอบ)", "The 0–100% sliders choose which part stays in view (Fill mode only).", "0–100% 滑块决定画面焦点（仅填满模式）。"],
    },
    {
      q: ["ไฟล์แบบไหนอัปโหลดไม่ได้", "Which file can't be uploaded?", "哪种文件无法上传？"],
      choices: [
        ["รูป JPG 2MB", "A 2MB JPG", "2MB 的 JPG"],
        ["วิดีโอ MP4 ขนาด 45MB", "A 45MB MP4 video", "45MB 的 MP4 视频"],
        ["วิดีโอ WebM 10MB", "A 10MB WebM video", "10MB 的 WebM 视频"],
        ["รูป PNG 5MB", "A 5MB PNG", "5MB 的 PNG"],
      ],
      answer: 1,
      explain: ["จำกัดไฟล์ละไม่เกิน 30MB", "Files are limited to 30MB each.", "每个文件最大 30MB。"],
    },
    {
      q: ["แบนเนอร์โปรที่หมดช่วงแล้ว แต่อาจใช้อีกปีหน้า ควรทำอย่างไร", "A promo banner has ended but may return next year. What's best?", "促销横幅已结束但明年可能再用，最好怎么做？"],
      choices: [
        ["ลบทิ้ง", "Delete it", "删除"],
        ["ย้ายไปลำดับสุดท้าย", "Move it to the end", "移到最后"],
        ["ตั้งเวลา 2 วินาที", "Set it to 2 seconds", "设为 2 秒"],
        ["กดปุ่มพาวเวอร์ปิดไว้", "Switch it off with the power button", "用电源键关闭"],
      ],
      answer: 3,
      explain: ["ปิดแล้วไม่แสดงบนจอ แต่ยังเก็บไว้เปิดใช้ซ้ำได้", "Switched off it won't show, but stays available to reuse.", "关闭后不显示，但保留可再次启用。"],
    },
    {
      q: ["หลังเปลี่ยนเวลาเลื่อนหรือโหมดกรอบ ต้องกดบันทึกที่ไหน", "After changing timing or framing, where do you press Save?", "修改时长或画面后在哪里保存？"],
      choices: [
        ["ปุ่มบันทึกมุมขวาบน", "The Save button top-right", "右上角保存按钮"],
        ["ต้องอัปโหลดไฟล์ใหม่", "You must re-upload", "必须重新上传"],
        ["ไม่ต้องกด — บันทึกทันทีที่เปลี่ยน", "No need — it saves instantly", "无需保存 — 修改即保存"],
        ["ไปกดที่หน้าขาย", "On the POS screen", "到收银页保存"],
      ],
      answer: 2,
      explain: ["ทุกการแก้บนการ์ดบันทึกทันที และหน้าขายในเครื่องจะโหลดแบนเนอร์ใหม่เอง", "Every change on a card saves immediately and POS screens reload the banners.", "卡片上的每次修改即时保存，收银端会自动重新加载横幅。"],
    },
  ],

  "sys-pins": [
    {
      q: ["PIN พนักงานต้องเป็นแบบไหน", "What format must a staff PIN be?", "员工 PIN 必须是什么格式？"],
      choices: [
        ["ตัวเลข 4–6 หลัก", "4–6 digits", "4–6 位数字"],
        ["ตัวอักษรผสมตัวเลข 8 หลัก", "8 alphanumeric characters", "8 位字母数字"],
        ["ตัวเลข 10 หลัก", "10 digits", "10 位数字"],
        ["อะไรก็ได้", "Anything", "任意"],
      ],
      answer: 0,
      explain: ["ช่องรับเฉพาะตัวเลข และต้องยาว 4–6 หลัก ไม่งั้นระบบเตือนและไม่บันทึก", "Only digits, 4–6 long — otherwise it warns and won't save.", "只接受数字且须 4–6 位，否则会提示且不保存。"],
    },
    {
      q: ["ช่อง PIN แสดง — หมายความว่าอะไร", "The PIN column shows —. What does it mean?", "PIN 列显示 —，表示什么？"],
      choices: [
        ["PIN ถูกซ่อนอยู่", "The PIN is hidden", "PIN 被隐藏"],
        ["คนนั้นยังไม่มี PIN", "That person has no PIN yet", "此人尚无 PIN"],
        ["PIN หมดอายุ", "The PIN expired", "PIN 已过期"],
        ["คนนั้นถูกปิดใช้งาน", "The person is deactivated", "此人已停用"],
      ],
      answer: 1,
      explain: ["PIN ที่ถูกซ่อนจะเป็น •••• ส่วน — คือยังไม่ได้ตั้ง", "Hidden PINs show ••••; — means none has been set.", "隐藏的 PIN 显示为 ••••，— 表示尚未设置。"],
    },
    {
      q: ["หลังตั้ง PIN ใหม่ พนักงานใช้อะไรเข้าหน้าขาย", "After a new PIN is set, what does the person sign in with?", "设置新 PIN 后员工用什么登录收银？"],
      choices: [
        ["อีเมลอย่างเดียว", "Email only", "仅邮箱"],
        ["PIN ของหัวหน้า", "The supervisor's PIN", "主管的 PIN"],
        ["รหัสพนักงานของตัวเอง + PIN ใหม่", "Their own staff code + the new PIN", "本人员工编号 + 新 PIN"],
        ["เบอร์โทรศัพท์", "Phone number", "电话号码"],
      ],
      answer: 2,
      explain: ["PIN ใช้คู่กับรหัสพนักงาน และใช้ได้ทันทีหลังบันทึก", "The PIN pairs with the staff code and works right after saving.", "PIN 与员工编号配合使用，保存后立即生效。"],
    },
    {
      q: ["ทำไมไม่ควรเปิด \"แสดง PIN\" ค้างไว้บนจอที่คนอื่นเห็น", "Why not leave \"Show PIN\" on where others can see?", "为何不应在他人可见处一直「显示 PIN」？"],
      choices: [
        ["เพราะทำให้เครื่องช้า", "It slows the device", "会让设备变慢"],
        ["เพราะ PIN จะถูกรีเซ็ต", "PINs get reset", "PIN 会被重置"],
        ["เพราะหน้าจะปิดเอง", "The page closes itself", "页面会自动关闭"],
        ["ใครรู้ PIN ก็ขายในชื่อคนนั้นได้", "Anyone who knows a PIN can sell as that person", "知道 PIN 的人可冒名销售"],
      ],
      answer: 3,
      explain: ["ทุกบิลบันทึกชื่อคนขายตาม PIN ที่ใช้ PIN จึงต้องเป็นความลับ", "Every bill records the seller by the PIN used, so PINs must stay secret.", "每张单据按所用 PIN 记录销售人，所以 PIN 必须保密。"],
    },
    {
      q: ["เปิดหน้า PIN แล้วขึ้นว่าต้องล็อกอินด้วยบัญชีกลาง (SSO) ควรทำอย่างไร", "The PIN page says you must sign in with the central account (SSO). What now?", "PIN 页提示需用中央账号（SSO）登录，怎么办？"],
      choices: [
        ["ล็อกอินด้วยบัญชี SSO ที่มีสิทธิ์จัดการพนักงาน", "Sign in with an SSO account that can manage employees", "用具管理员工权限的 SSO 账号登录"],
        ["ล็อกอินด้วย PIN ของตัวเอง", "Sign in with your own PIN", "用自己的 PIN 登录"],
        ["ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据"],
        ["รอ 1 ชั่วโมง", "Wait one hour", "等一小时"],
      ],
      answer: 0,
      explain: ["ระบบตรวจสิทธิ์จัดการ PIN ฝั่งเซิร์ฟเวอร์ผ่าน SSO เท่านั้น", "PIN management is authorised server-side through SSO only.", "PIN 管理仅通过 SSO 在服务器端校验权限。"],
    },
  ],

  "sys-role-matrix": [
    {
      q: ["ในตารางสิทธิ์ ตัว A หมายถึงอะไร", "In the matrix, what does A mean?", "权限表中的 A 表示什么？"],
      choices: [
        ["ทำได้เลย", "Allowed", "可直接操作"],
        ["ทำได้แต่ต้องขออนุมัติ", "Allowed with approval", "需审批"],
        ["ไม่มีสิทธิ์", "Not allowed", "无权限"],
        ["เฉพาะผู้ดูแลระบบ", "Admins only", "仅管理员"],
      ],
      answer: 1,
      explain: ["✓ = ทำได้ · A = ต้องขออนุมัติ · — = ไม่มีสิทธิ์", "✓ = allowed · A = needs approval · — = none.", "✓ = 可操作 · A = 需审批 · — = 无权限。"],
    },
    {
      q: ["ตัวเลข % ต่อท้ายเครื่องหมายถูกในแถว \"ให้ส่วนลด\" คืออะไร", "What is the % after the tick in the \"Give discount\" row?", "「折扣」行勾号后的 % 是什么？"],
      choices: [
        ["ค่าคอมมิชชัน", "Commission rate", "佣金比例"],
        ["VAT", "VAT", "增值税"],
        ["เพดานส่วนลดของบทบาทนั้น", "That role's discount ceiling", "该角色的折扣上限"],
        ["อัตรากำไร", "Profit margin", "利润率"],
      ],
      answer: 2,
      explain: ["ให้ส่วนลดเกินเพดานนี้ต้องให้คนที่สิทธิ์สูงกว่าอนุมัติ", "Discounts above it need approval from someone higher.", "超过上限的折扣需更高权限者审批。"],
    },
    {
      q: ["ถ้าต้องการให้สิทธิ์รายคนกับบัญชี SSO จริง ควรไปที่ไหน", "To set per-person access for real SSO accounts, where do you go?", "为真实 SSO 账号设置个人权限应去哪里？"],
      choices: [
        ["หน้าตั้งค่าระบบ", "System settings", "系统设置"],
        ["หน้า PIN พนักงาน", "Staff PINs page", "员工 PIN 页"],
        ["หน้าร้าน", "Stores page", "店铺页"],
        ["หน้าสิทธิ์การใช้งาน", "The Permissions page", "权限页"],
      ],
      answer: 3,
      explain: ["หน้าสิทธิ์การใช้งานคือที่ตั้งบทบาท ขอบเขต สาขา และสิทธิ์รายข้อให้แต่ละคน", "The Permissions page sets role, scope, branches and individual rights per person.", "权限页用于为每个人设置角色、范围、门店及逐项权限。"],
    },
    {
      q: ["สิทธิ์ในตารางนี้ถูกบังคับจริงที่ไหน", "Where are these permissions actually enforced?", "这些权限在哪里真正执行？"],
      choices: [
        ["ที่ฐานข้อมูล (RLS) ไม่ใช่แค่ซ่อนปุ่ม", "In the database (RLS), not just by hiding buttons", "在数据库（RLS），而非仅隐藏按钮"],
        ["แค่ซ่อนเมนูบนจอ", "Only by hiding menus", "仅隐藏菜单"],
        ["ไม่ได้บังคับ เป็นแค่คำแนะนำ", "Not enforced, just advice", "不强制，仅建议"],
        ["ที่เครื่องพิมพ์ใบเสร็จ", "At the receipt printer", "在小票打印机"],
      ],
      answer: 0,
      explain: ["หัวตารางระบุว่าบังคับจริงที่ Supabase RLS", "The header notes it's enforced by Supabase RLS.", "表头注明由 Supabase RLS 强制执行。"],
    },
  ],

  "sys-movement": [
    {
      q: ["ตัวเลือก \"สต๊อก\" ต่างจาก \"ทั้งหมด\" อย่างไร", "How does \"Stock\" differ from \"All\"?", "「库存」与「全部」有何不同？"],
      choices: [
        ["\"สต๊อก\" แสดงเฉพาะสินค้าที่มี SN", "\"Stock\" shows only serialised items", "「库存」只显示有 SN 的商品"],
        ["\"ทั้งหมด\" รวมเปิด/ปิดกะและการเข้าระบบด้วย", "\"All\" also includes shift open/close and logins", "「全部」另含开/关班和登录"],
        ["\"สต๊อก\" แสดงเฉพาะวันนี้", "\"Stock\" shows today only", "「库存」只显示今天"],
        ["ไม่ต่างกัน", "No difference", "没有区别"],
      ],
      answer: 1,
      explain: ["\"สต๊อก\" กรองเฉพาะเหตุการณ์ที่เปลี่ยนยอด เช่น ขาย คืน โอน นับ ปรับ รับเข้า", "\"Stock\" keeps only quantity-changing events: sale, return, transfer, count, adjustment, receipt.", "「库存」仅保留改变数量的事件：销售、退货、调拨、盘点、调整、入库。"],
    },
    {
      q: ["อยากรู้รายละเอียดเพิ่มของรายการหนึ่ง ต้องทำอย่างไร", "How do you see more about one row?", "如何查看某一行的更多详情？"],
      choices: [
        ["ส่งออก PDF", "Export PDF", "导出 PDF"],
        ["เปลี่ยนเป็น 30 วัน", "Switch to 30 days", "切换到 30 天"],
        ["กดที่แถวนั้นเพื่อกางรายละเอียด", "Click the row to expand it", "点击该行展开详情"],
        ["รีเฟรชหน้า", "Refresh the page", "刷新页面"],
      ],
      answer: 2,
      explain: ["กดแถวจะกางข้อมูลที่บันทึกไว้ รวมถึงบอกว่าทำตอนออฟไลน์หรือไม่", "Clicking expands the recorded data, including whether it was offline.", "点击会展开记录数据，包括是否离线操作。"],
    },
    {
      q: ["ช่วงเวลาเริ่มต้นของหน้านี้คือเท่าไร", "What is the default time range?", "默认时间范围是多少？"],
      choices: [
        ["วันนี้", "Today", "今天"],
        ["30 วัน", "30 days", "30 天"],
        ["ทั้งหมด", "All", "全部"],
        ["7 วัน", "7 days", "7 天"],
      ],
      answer: 3,
      explain: ["เปิดหน้ามาจะเป็น 7 วัน เปลี่ยนเป็นวันนี้/30 วัน/ทั้งหมดได้", "It opens at 7 days; switch to Today/30 days/All as needed.", "默认 7 天，可切换为今天/30 天/全部。"],
    },
    {
      q: ["ตารางแสดงรายการได้สูงสุดกี่แถว", "How many rows can the table show at most?", "表格最多显示多少行？"],
      choices: [
        ["500 แถว — มากกว่านั้นให้ย่อช่วงหรือค้นหา", "500 — narrow the range or search for more", "500 行 — 更多请缩小范围或搜索"],
        ["50 แถว", "50 rows", "50 行"],
        ["ไม่จำกัด", "Unlimited", "无限制"],
        ["10 แถว", "10 rows", "10 行"],
      ],
      answer: 0,
      explain: ["ตารางตัดที่ 500 แถวเพื่อให้เร็ว ใช้ตัวกรองให้แคบลงเพื่อหาสิ่งที่ต้องการ", "It caps at 500 rows for speed — filter to narrow down.", "为保证速度最多 500 行，请用筛选缩小范围。"],
    },
    {
      q: ["อยากส่งรายการที่กรองไว้ให้ฝ่ายบัญชีเปิดใน Excel ใช้ปุ่มไหน", "To send the filtered rows to accounting for Excel, which button?", "要把筛选结果发给财务用 Excel 打开，用哪个按钮？"],
      choices: [
        ["PDF", "PDF", "PDF"],
        ["CSV", "CSV", "CSV"],
        ["บันทึกมุมมอง", "Save view", "保存视图"],
        ["สต๊อก", "Stock", "库存"],
      ],
      answer: 1,
      explain: ["CSV เปิดใน Excel ได้ ส่วน PDF เหมาะแนบรายงาน", "CSV opens in Excel; PDF suits attaching to reports.", "CSV 可用 Excel 打开，PDF 适合附于报告。"],
    },
  ],

  "sys-ow-match": [
    {
      q: ["หน้าคลังกลางจับคู่สินค้าของเรากับ OneWarehouse ด้วยอะไร", "How does the OneWarehouse page match our products?", "中央仓页面用什么匹配我方商品？"],
      choices: [
        ["ชื่อสินค้า", "Product name", "商品名称"],
        ["ราคา", "Price", "价格"],
        ["SKU", "SKU", "SKU"],
        ["รูปสินค้า", "Product image", "商品图片"],
      ],
      answer: 2,
      explain: ["จับคู่ด้วย SKU ถ้าสะกดไม่ตรงจะขึ้น \"ยังไม่พบใน OW\"", "Matching is by SKU; spelling differences show as \"Not in OW\".", "按 SKU 匹配，拼写不一致会显示「未找到」。"],
    },
    {
      q: ["การกดซิงค์ในแท็บจับคู่สินค้า จะเปลี่ยนสต๊อก POS หรือไม่", "Does pressing Sync on the Matching tab change POS stock?", "在匹配标签点同步会修改 POS 库存吗？"],
      choices: [
        ["เปลี่ยน — ยอด POS จะเท่ากับ OW", "Yes — POS becomes equal to OW", "会 — POS 变为与 OW 一致"],
        ["ไม่เปลี่ยน — แค่ดึงมาเทียบ", "No — it only pulls for comparison", "不会 — 仅拉取对比"],
        ["เปลี่ยนเฉพาะราคา", "Only prices change", "只改价格"],
        ["ลบสินค้าที่ไม่พบ", "It deletes missing products", "删除未找到的商品"],
      ],
      answer: 1,
      explain: ["แท็บนี้ใช้ตรวจเทียบเท่านั้น ไม่แก้สต๊อกหรือราคาของ POS", "This tab is for checking only; it doesn't change POS stock or prices.", "此标签仅用于核对，不修改 POS 库存或价格。"],
    },
    {
      q: ["ขึ้นเตือน \"คลังนี้ยังไม่ผูกสาขา\" ผลคืออะไร", "What does the \"warehouse not mapped\" warning cause?", "「仓库未映射」提示会造成什么？"],
      choices: [
        ["เทียบยอดของเรากับ OW ไม่ได้", "Our qty can't be compared with OW", "无法对比我方与 OW 数量"],
        ["ขายสินค้าไม่ได้", "Products can't be sold", "商品无法销售"],
        ["OneWarehouse หลุดการเชื่อมต่อ", "OneWarehouse disconnects", "OneWarehouse 断开"],
        ["ราคาเป็น 0", "Prices become 0", "价格变为 0"],
      ],
      answer: 0,
      explain: ["ต้องรู้ว่าคลังนี้คือสาขาไหน จึงจะดึงสต๊อกของสาขานั้นมาเทียบได้", "The page must know which branch the warehouse is to compare that branch's stock.", "需知道仓库对应哪个门店，才能对比该门店库存。"],
    },
    {
      q: ["OW มีสินค้าที่ POS ยังไม่มี ควรทำอย่างไร", "OW has products POS doesn't. What should you do?", "OW 有 POS 没有的商品，应怎么做？"],
      choices: [
        ["พิมพ์สร้างสินค้าใหม่เองทีละตัว", "Type each product in by hand", "逐个手动新建"],
        ["กดซิงค์ซ้ำจนขึ้นมา", "Keep pressing Sync", "反复点同步"],
        ["ปล่อยไว้", "Leave it", "置之不理"],
        ["ใช้หน้า \"นำเข้าแคตตาล็อก\"", "Use \"Catalog import\"", "使用「目录导入」"],
      ],
      answer: 3,
      explain: ["หน้านำเข้าแคตตาล็อกดึงสินค้าเข้ามาอย่างปลอดภัย พร้อมให้ตรวจก่อนนำเข้า", "Catalog import brings products in safely with a review step.", "目录导入可安全导入商品并先审核。"],
    },
    {
      q: ["ยอด OW ไม่เท่ายอดเรา สาเหตุที่เป็นไปได้คืออะไร", "OW qty differs from ours. A possible cause?", "OW 数量与我方不同，可能原因是？"],
      choices: [
        ["ภาษาในระบบไม่ตรงกัน", "Different system language", "系统语言不同"],
        ["มีบิลที่ขายใน POS แล้วแต่ JST ยังไม่ยืนยัน", "Bills sold in POS not yet confirmed by JST", "POS 已售但 JST 尚未确认的单据"],
        ["รูปสินค้าไม่ตรงกัน", "Different product images", "商品图片不同"],
        ["เปิดหลายแท็บ", "Too many browser tabs", "打开了多个标签页"],
      ],
      answer: 1,
      explain: ["ยอดต่างไม่ได้ผิดเสมอ ควรดูแท็บ \"ตรวจความตรงกัน\" ประกอบ", "A difference isn't always an error — check the Reconciliation tab.", "数量不同不一定是错误，请结合「核对」标签查看。"],
    },
  ],

  "sys-ow-flows": [
    {
      q: ["บิลขายติดสถานะ \"ติด (ต้องแก้)\" เพราะสาขายังไม่ได้ผูกอะไร", "Bills are \"Blocked\" because the branch hasn't linked what?", "单据「受阻」是因为门店未绑定什么？"],
      choices: [
        ["เครื่องพิมพ์", "A printer", "打印机"],
        ["คลังสำหรับใบโอน", "A transfer warehouse", "调拨仓库"],
        ["สาขาขาย OW", "An OW sales branch", "OW 销售门店"],
        ["PIN พนักงาน", "Staff PINs", "员工 PIN"],
      ],
      answer: 2,
      explain: ["บิลขายส่ง OW ได้เมื่อสาขาผูก \"สาขาขาย OW\" แล้ว ไม่งั้นจะติดค้างจนผูก", "Sales bills reach OW only once the branch has an OW sales branch; until then they stay blocked.", "门店绑定「OW 销售门店」后单据才能推送，否则一直受阻。"],
    },
    {
      q: ["บิลสถานะ \"รอแก้ SN\" — OW ทำอะไรกับบิลนี้", "For an \"Awaiting SN fix\" bill, what does OW do?", "「待修正 SN」的单据，OW 会怎样处理？"],
      choices: [
        ["ยังไม่ตัดสต๊อกและไม่เปิดบิล JST จนกว่าจะได้ SN ที่ถูก", "Doesn't deduct stock or open the JST bill until the correct SN arrives", "收到正确 SN 前不扣库存也不开 JST 单"],
        ["ตัดสต๊อกตาม SN เดิมไปเลย", "Deducts using the old SN anyway", "按原 SN 直接扣库存"],
        ["ยกเลิกบิลอัตโนมัติ", "Voids the bill automatically", "自动作废单据"],
        ["ส่งอีเมลหาลูกค้า", "Emails the customer", "给客户发邮件"],
      ],
      answer: 0,
      explain: ["ต้องตรวจกล่องจริงแล้วส่ง SN ที่ถูกพร้อมเหตุผล ซึ่งถูกเก็บในประวัติ SN ของบิล", "Check the box, then send the correct SN with a reason — kept in the bill's SN history.", "核对实物后提交正确 SN 及原因，原因记入单据 SN 历史。"],
    },
    {
      q: ["ใบโอนจะวิ่งผ่าน OneWarehouse เมื่อใด", "When does a transfer run through OneWarehouse?", "调拨何时经过 OneWarehouse？"],
      choices: [
        ["เมื่อต้นทางผูกคลังอย่างเดียว", "When only the source has a warehouse link", "仅调出方绑定仓库时"],
        ["ทุกครั้ง", "Always", "始终"],
        ["เมื่อเปิดซิงก์อัตโนมัติ", "When auto sync is on", "开启自动同步时"],
        ["เมื่อทั้งต้นทางและปลายทางผูกคลัง OW แล้ว", "When both source and destination have OW warehouses linked", "调出方和调入方都绑定 OW 仓库时"],
      ],
      answer: 3,
      explain: ["ต้องผูกครบทั้งสองฝั่ง OW จึงเป็นตัวจริงของใบโอนนั้น", "Both ends must be linked for OW to be the source of truth for that transfer.", "两端都绑定后 OW 才是该调拨的主数据。"],
    },
    {
      q: ["ข้อใดถูกเกี่ยวกับปุ่ม \"ปรับยอดจาก OW\"", "Which is true about \"Reconcile from OW\"?", "关于「按 OW 调整库存」哪项正确？"],
      choices: [
        ["แค่ดูข้อมูล ไม่เปลี่ยนอะไร", "View-only, changes nothing", "仅查看，不做修改"],
        ["เปลี่ยนยอดสต๊อกจริงของสาขา และข้ามสินค้าที่เพิ่งโอน/รับภายใน 10 นาที", "Changes real branch stock and skips items moved in the last 10 minutes", "修改门店真实库存，并跳过 10 分钟内调拨/收货的商品"],
        ["ลบบิลที่ JST ยังไม่ยืนยัน", "Deletes bills JST hasn't confirmed", "删除 JST 未确认的单据"],
        ["เปลี่ยนราคาสินค้า", "Changes product prices", "修改商品价格"],
      ],
      answer: 1,
      explain: ["เป็นการแก้ยอดจริง จึงควรทำนอกเวลาขาย ยอดที่ได้หักบิลที่ JST ยังไม่ยืนยันให้แล้ว", "It edits real stock — do it outside selling hours; the result nets out bills JST hasn't confirmed.", "会修改真实库存，建议非营业时间操作；结果已扣除 JST 未确认的单据。"],
    },
    {
      q: ["แท็บซิงก์อัตโนมัติขึ้น \"Worker ยังไม่ติดต่อ\" หมายความว่าอะไร", "Auto sync shows \"Worker not connected\". What does it mean?", "自动同步显示「Worker 未连接」，表示什么？"],
      choices: [
        ["ทุกอย่างปกติ", "All is fine", "一切正常"],
        ["อินเทอร์เน็ตของเครื่องนี้หลุด", "This device's internet is down", "本机断网"],
        ["ตัวทำงานเบื้องหลังไม่ได้รัน บิลจะไม่ถูกส่งเอง", "The background worker isn't running, so bills won't send themselves", "后台进程未运行，单据不会自动发送"],
        ["JST ปิดปรับปรุง", "JST is under maintenance", "JST 维护中"],
      ],
      answer: 2,
      explain: ["ต้องแจ้งผู้ดูแลระบบให้เปิด worker ระหว่างนี้ใช้ \"ส่งคิวตอนนี้\" ได้", "Ask the admin to start the worker; meanwhile you can use \"Send queue now\".", "请管理员启动 worker；期间可用「立即发送队列」。"],
    },
    {
      q: ["แท็บ \"ตรวจความตรงกัน\" เก็บผลอย่างไร", "How does Reconciliation keep results?", "「核对」如何保存结果？"],
      choices: [
        ["เก็บทุกรอบเป็นหลักฐาน เลือกดูรอบเก่าได้", "Every run is kept as evidence and older runs can be viewed", "每轮留存为凭证，可查看旧轮次"],
        ["เก็บเฉพาะรอบล่าสุด", "Only the latest run", "仅保存最新一轮"],
        ["ไม่เก็บ ต้องจดเอง", "Not kept; write it down", "不保存，需手记"],
        ["ส่งเข้าอีเมลเท่านั้น", "Only emailed", "仅通过邮件发送"],
      ],
      answer: 0,
      explain: ["ผลแต่ละรอบเก็บไว้ เลือกรอบได้จากรายการข้างปุ่ม \"ตรวจตอนนี้\"", "Each run is stored; pick one from the list beside \"Check now\".", "每轮结果均保存，可从「立即核对」旁的列表选择。"],
    },
  ],

  "sys-catalog-import": [
    {
      q: ["สินค้าใหม่ที่นำเข้าจากแคตตาล็อก มีสถานะอย่างไร", "What status do newly imported products get?", "新导入的商品是什么状态？"],
      choices: [
        ["เปิดขายทันที", "On sale immediately", "立即在售"],
        ["ปิดขายไว้ก่อนเสมอ", "Always not-for-sale first", "始终先停售"],
        ["ถูกลบหลัง 7 วัน", "Deleted after 7 days", "7 天后删除"],
        ["ขายได้เฉพาะออนไลน์", "Online-only", "仅限线上"],
      ],
      answer: 1,
      explain: ["ต้องไปตรวจราคา/หมวด/SN แล้วเปิดขายในหน้าสินค้าเอง", "Check price/category/SN and activate them on the Products page.", "需在商品页核对价格/分类/SN 后启用。"],
    },
    {
      q: ["การนำเข้าแคตตาล็อกเพิ่มจำนวนสต๊อกหรือไม่", "Does catalog import add stock quantities?", "目录导入会增加库存数量吗？"],
      choices: [
        ["เพิ่มตามยอดคลัง OW", "Yes, by the OW quantity", "会，按 OW 数量增加"],
        ["เพิ่มทีละ 1", "Adds one each", "每个加 1"],
        ["ไม่เพิ่ม — เป็นข้อมูลสินค้า ไม่ใช่รับของเข้าคลัง", "No — it's product data, not goods receipt", "不会 — 是商品资料，不是入库"],
        ["เพิ่มเฉพาะสินค้าใหม่", "Only for new products", "仅新商品增加"],
      ],
      answer: 2,
      explain: ["ยอดคลังในหน้านี้เป็นข้อมูลสังเกต ไม่แก้สต๊อก POS", "Warehouse qty here is informational and doesn't change POS stock.", "此处的仓库数量仅供参考，不修改 POS 库存。"],
    },
    {
      q: ["ทำไมบางรายการติ๊กเลือกนำเข้าไม่ได้", "Why can't some items be ticked for import?", "为何部分项目无法勾选导入？"],
      choices: [
        ["เพราะยังไม่ได้ล็อกอิน", "You're not signed in", "未登录"],
        ["เพราะเลือกเกิน 500 รายการ", "Over 500 selected", "选择超过 500 项"],
        ["เพราะราคาเป็น 0", "Price is 0", "价格为 0"],
        ["เพราะขัดแย้ง ข้อมูลยังไม่ครบ หรือนำเข้าไปแล้ว", "They conflict, are incomplete, or already imported", "存在冲突、资料不全或已导入"],
      ],
      answer: 3,
      explain: ["เลือกได้เฉพาะรายการที่รายละเอียดครบ ไม่ขัดแย้ง และยังไม่นำเข้า", "Only complete, non-conflicting, not-yet-imported items are selectable.", "仅资料完整、无冲突且未导入的项目可勾选。"],
    },
    {
      q: ["ค่าเริ่มต้นของราคาสินค้าเดิมตอนนำเข้าคืออะไร", "By default, what happens to existing products' prices on import?", "导入时现有商品价格默认如何处理？"],
      choices: [
        ["เก็บราคาเดิมไว้ ยกเว้นติ๊กให้อัปเดตราคา", "Kept, unless you tick update prices", "保留原价，除非勾选更新价格"],
        ["ถูกทับด้วยราคา JST เสมอ", "Always overwritten by JST", "总被 JST 价格覆盖"],
        ["ถูกตั้งเป็น 0", "Set to 0", "设为 0"],
        ["ถูกลด 10%", "Reduced by 10%", "降价 10%"],
      ],
      answer: 0,
      explain: ["ค่าเริ่มต้นเก็บราคาเดิม และราคาว่างจากต้นทางจะไม่ทับค่าเดิม", "Existing prices are kept by default, and blank source prices never overwrite.", "默认保留原价，源端空价也不会覆盖。"],
    },
    {
      q: ["ปุ่ม \"เลือกที่พร้อม\" เลือกได้สูงสุดครั้งละกี่รายการ", "\"Select ready\" picks at most how many items at once?", "「选择就绪项」每次最多选多少项？"],
      choices: [
        ["10", "10", "10"],
        ["50", "50", "50"],
        ["100", "100", "100"],
        ["ไม่จำกัด", "Unlimited", "无限制"],
      ],
      answer: 1,
      explain: ["นำเข้าเป็นชุดละไม่เกิน 50 เพื่อให้ตรวจได้ทั่วถึงและปลอดภัย", "Imports go in batches of up to 50 so they can be reviewed safely.", "每批最多 50 项，便于审核且更安全。"],
    },
    {
      q: ["รอบอ่านแคตตาล็อกหยุดกลางทาง ต้องเริ่มใหม่ทั้งหมดไหม", "A catalog run stopped midway. Must you start over?", "目录读取中途停止，需要从头开始吗？"],
      choices: [
        ["ต้องเริ่มใหม่ทุกครั้ง", "Yes, always", "是，每次都要"],
        ["ต้องลบรอบเดิมก่อน", "Delete the old run first", "先删除旧轮次"],
        ["ไม่ต้อง — ข้อมูลและจุดทำต่อยังเก็บไว้ เลือกรอบเดิมแล้วทำต่อได้", "No — data and resume point are kept; pick the run and continue", "不需要 — 数据和续传点保留，选择原轮次继续即可"],
        ["ต้องติดต่อ JST", "Contact JST", "联系 JST"],
      ],
      answer: 2,
      explain: ["เลือกรอบเดิมใน \"ทำต่อจากรอบเดิม\" แล้วกด \"ทำต่อจนพร้อมตรวจนำเข้า\"", "Pick it under \"Resume previous run\" and press \"Continue until ready for review\".", "在「继续之前的轮次」中选择，再点「继续至可审核导入」。"],
    },
  ],

  "sys-legacy-sales": [
    {
      q: ["ตั้ง \"วันเริ่มใช้ POS\" ของสาขาไว้เพื่ออะไร", "What is a branch's POS go-live date for?", "门店「POS 上线日」用于什么？"],
      choices: [
        ["เพื่อเปิดกะอัตโนมัติ", "To open shifts automatically", "自动开班"],
        ["เพื่อลบข้อมูล Lark", "To delete Lark data", "删除 Lark 数据"],
        ["เพื่อนับคอมมิชชัน", "To compute commission", "计算佣金"],
        ["กันยอดซ้ำ — ตั้งแต่วันนั้นนับยอดจาก POS ไม่นับ Lark ของสาขานั้น", "Avoid double counting — from then, count POS and not that branch's Lark", "防重复计算 — 此后按 POS 计算，不计该门店 Lark"],
      ],
      answer: 3,
      explain: ["ข้อมูล Lark ยังเก็บไว้ครบ แค่หน้ายอดขายเลิกนับหลังวันนั้น", "Lark data stays stored; the Sales page simply stops counting it after that date.", "Lark 数据仍完整保留，只是销售页在该日后不再计入。"],
    },
    {
      q: ["ระหว่างกด \"ดึงย้อนหลัง\" หลายเดือน ต้องระวังอะไร", "During a multi-month backfill, what must you watch?", "多月回填期间需注意什么？"],
      choices: [
        ["ต้องเปิดหน้านี้ค้างไว้จนเสร็จ", "Keep this page open until done", "保持此页打开直到完成"],
        ["ห้ามขายสินค้า", "Stop all sales", "停止销售"],
        ["ต้องล็อกเอาต์ก่อน", "Sign out first", "先退出登录"],
        ["ต้องปิดเน็ต", "Turn off the internet", "断开网络"],
      ],
      answer: 0,
      explain: ["ระบบดึงทีละเดือนจากหน้านี้ ปิดหน้ากลางทางเดือนที่เหลือจะไม่ถูกดึง", "It pulls month by month from this page — closing it stops the rest.", "系统从此页逐月拉取，中途关闭会中断剩余月份。"],
    },
    {
      q: ["ร้านในระบบเดิมที่ยังไม่จับคู่สาขา ยอดจะเป็นอย่างไร", "What happens to sales of an unmatched legacy store?", "未匹配门店的旧系统销售会怎样？"],
      choices: [
        ["หายไปจากรายงาน", "They vanish from reports", "从报表消失"],
        ["ยังแสดงด้วยชื่อเดิม แต่เห็นเฉพาะคนที่ดูได้ทั้งบริษัท", "Still shown under the old name, but only to company-wide viewers", "仍以旧名显示，但仅全公司权限者可见"],
        ["ถูกนับรวมเข้าสาขาแรก", "Counted under the first branch", "计入第一个门店"],
        ["ถูกลบทุกคืน", "Deleted nightly", "每晚删除"],
      ],
      answer: 1,
      explain: ["ผู้จัดการสาขาจะไม่เห็นยอดนั้นจนกว่าจะจับคู่ร้านเข้ากับสาขา", "Branch managers won't see it until the store is mapped to a branch.", "在匹配门店前，门店经理看不到该销售。"],
    },
    {
      q: ["ถ้าแก้การจับคู่ร้าน → สาขาเอง ระบบจับคู่อัตโนมัติรอบถัดไปจะทำอะไร", "If you fix a store → branch match manually, what does the next auto-match do?", "手动修改门店匹配后，下一轮自动匹配会怎样？"],
      choices: [
        ["ทับค่าที่แก้", "Overwrite it", "覆盖手动值"],
        ["ลบการจับคู่", "Remove the match", "删除匹配"],
        ["ไม่ทับค่าที่แก้เอง", "Leave your manual choice alone", "不覆盖手动设置"],
        ["ถามยืนยันทุกครั้ง", "Ask to confirm each time", "每次询问确认"],
      ],
      answer: 2,
      explain: ["ค่าที่แก้เองถูกจำว่าเป็น \"แก้เอง\" และจะไม่ถูกทับ", "Manual choices are marked \"Manual\" and never overwritten.", "手动设置标记为「手动」，不会被覆盖。"],
    },
    {
      q: ["ยอดขายเดือนปัจจุบันจากระบบเดิมอัปเดตบ่อยแค่ไหน", "How often is the current month's legacy sales updated?", "本月旧系统销售多久更新一次？"],
      choices: [
        ["วันละครั้ง", "Once a day", "每天一次"],
        ["ทุกชั่วโมง", "Hourly", "每小时"],
        ["สัปดาห์ละครั้ง", "Weekly", "每周"],
        ["ทุก 15 นาที", "Every 15 minutes", "每 15 分钟"],
      ],
      answer: 3,
      explain: ["เดือนนี้ทุก 15 นาที ส่วนเดือนก่อนทุกชั่วโมง", "This month every 15 min; last month hourly.", "本月每 15 分钟，上月每小时。"],
    },
  ],

  "sys-dv-catalog": [
    {
      q: ["สภาพสินค้าแบบไหนขายเป็นของใหม่ได้", "Which condition can be sold as new?", "哪种状态可作为全新销售？"],
      choices: [
        ["ปกติ (ของใหม่) เท่านั้น", "Normal (new) only", "仅正常（全新）"],
        ["ยังไม่ตรวจ", "Unreviewed", "未核查"],
        ["ตัวโชว์", "Display unit", "展示机"],
        ["ทุกสภาพ", "Any condition", "任何状态"],
      ],
      answer: 0,
      explain: ["\"ยังไม่ตรวจ\" ห้ามถือเป็นของใหม่ หน้าขายจะติดป้ายรอตรวจ", "\"Unreviewed\" must not be treated as new; the POS tags it.", "「未核查」不得视为全新，收银时会打标签。"],
    },
    {
      q: ["พบ SKU ไม่มีแบรนด์ในรายการ \"ต้องแก้ที่ต้นทาง\" ควรทำอย่างไร", "SKUs without brand appear under \"Fix at source\". What should you do?", "「需源头修正」中出现无品牌 SKU，应怎么做？"],
      choices: [
        ["แก้แบรนด์ใน POS เอง", "Fix the brand in POS", "在 POS 中自行修改品牌"],
        ["คัดลอกรายการส่งทีม Dataverse ให้แมปใน MDM", "Copy the list to the Dataverse team to map in MDM", "复制清单交给 Dataverse 团队在 MDM 映射"],
        ["ลบ SKU เหล่านั้น", "Delete those SKUs", "删除这些 SKU"],
        ["ปิดขายทั้งแบรนด์", "Disable the whole brand", "停售整个品牌"],
      ],
      answer: 1,
      explain: ["ถ้าแก้ใน POS รอบดึงถัดไปจะดึงค่าจากต้นทางกลับมา ต้องแก้ที่ต้นทาง", "A POS patch gets overwritten by the next pull — fix it at the source.", "在 POS 修改会被下一轮拉取覆盖，必须在源头修正。"],
    },
    {
      q: ["แบรนด์ป้าย \"อัตโนมัติ · ยังไม่ตรวจ\" ควรทำอะไร", "A brand shows \"Auto · unreviewed\". What should you do?", "品牌显示「自动 · 未审核」，应怎么做？"],
      choices: [
        ["ลบทันที", "Delete it now", "立即删除"],
        ["ปล่อยไว้ตลอดไป", "Leave it forever", "永久不管"],
        ["ตรวจชื่อแล้วกดยืนยัน", "Check the name and confirm it", "核对名称后确认"],
        ["เปลี่ยนเป็นแบรนด์อื่น", "Rename it to another brand", "改成其他品牌"],
      ],
      answer: 2,
      explain: ["แบรนด์ที่ระบบสร้างเองต้องให้คนตรวจและยืนยัน และกดคืนเป็นอัตโนมัติได้ถ้ายืนยันผิด", "Auto-created brands need a human to check and confirm; you can revert if confirmed by mistake.", "自动创建的品牌需人工核对确认，误确认可恢复为自动。"],
    },
    {
      q: ["ควรกด \"ดึงใหม่ทั้งหมด\" เมื่อไร", "When should you press \"Full re-sync\"?", "何时应点「全量重新同步」？"],
      choices: [
        ["ทุก 5 นาที", "Every 5 minutes", "每 5 分钟"],
        ["ทุกครั้งที่เปิดหน้า", "Every time you open the page", "每次打开页面"],
        ["ไม่ต้องกดเลย", "Never", "从不"],
        ["เมื่อทีม Dataverse แจ้งว่า publish เสร็จ — กด 1 ครั้ง", "Once, when Dataverse announces a publish", "Dataverse 通知发布完成后点一次"],
      ],
      answer: 3,
      explain: ["ปกติระบบดึงเองทุก 6 ชั่วโมง กดเองเฉพาะหลังต้นทาง publish", "It auto-syncs every 6 hours; press manually only after a publish.", "系统每 6 小时自动同步，只在源端发布后手动点一次。"],
    },
    {
      q: ["ถ้าหมวดหมู่ยังมีแค่ \"Unmapped\" แปลว่าอะไร", "If the only category is \"Unmapped\", what does it mean?", "若只有「Unmapped」分类，表示什么？"],
      choices: [
        ["ต้นทาง Dataverse ยังไม่ publish", "Dataverse hasn't published yet", "Dataverse 尚未发布"],
        ["หมวดหมู่ถูกลบ", "Categories were deleted", "分类被删除"],
        ["POS ขัดข้อง", "POS is broken", "POS 故障"],
        ["สินค้าหมดสต๊อก", "Products are out of stock", "商品缺货"],
      ],
      answer: 0,
      explain: ["ก่อน publish ยังเป็น 1 สินค้า = 1 SKU และหมวดเดียวคือ Unmapped", "Before publishing it's still 1 product = 1 SKU with only \"Unmapped\".", "发布前仍是 1 商品 = 1 SKU，仅有「Unmapped」分类。"],
    },
  ],

  "sys-status": [
    {
      q: ["ไฟสีแดงในแผนผังระบบราคาหมายถึงอะไร", "What does a red light on the pricing flow map mean?", "价格流向图中的红灯表示什么？"],
      choices: [
        ["ไม่ได้ใช้", "Unused", "未使用"],
        ["มีปัญหา", "Problem", "有问题"],
        ["ทำงานปกติ", "Working", "正常"],
        ["ควรดู", "Watch", "需关注"],
      ],
      answer: 1,
      explain: ["เขียว = ทำงาน · เหลือง = ควรดู · แดง = มีปัญหา · เทา = ไม่ได้ใช้", "Green = working · yellow = watch · red = problem · grey = unused.", "绿 = 正常 · 黄 = 需关注 · 红 = 有问题 · 灰 = 未使用。"],
    },
    {
      q: ["แคตตาล็อกคลังกลาง (Dataverse) ถูกดึงอัตโนมัติบ่อยแค่ไหน", "How often is the Dataverse catalog synced automatically?", "Dataverse 目录多久自动同步一次？"],
      choices: [
        ["ทุก 15 นาที", "Every 15 min", "每 15 分钟"],
        ["วันละครั้ง", "Daily", "每天"],
        ["ทุก 6 ชั่วโมง", "Every 6 hours", "每 6 小时"],
        ["สัปดาห์ละครั้ง", "Weekly", "每周"],
      ],
      answer: 2,
      explain: ["แคตตาล็อกทุก 6 ชม. ส่วนยอดขาย Lark ทุก 15 นาที", "Catalog every 6 h; Lark sales every 15 min.", "目录每 6 小时；Lark 销售每 15 分钟。"],
    },
    {
      q: ["รอบดึงล้มเหลวเพราะ \"คีย์ Dataverse ไม่ถูกต้องหรือหมดอายุ\" ควรทำอย่างไร", "A run failed with \"Dataverse key invalid/expired\". What now?", "因「Dataverse 密钥无效/过期」失败，怎么办？"],
      choices: [
        ["กดดึงซ้ำหลาย ๆ ครั้ง", "Retry many times", "反复重试"],
        ["รอรอบถัดไป จะหายเอง", "Wait — it fixes itself", "等下一轮自行恢复"],
        ["ล้างข้อมูลในเครื่อง", "Clear local data", "清除本机数据"],
        ["แจ้งผู้ดูแลระบบให้แก้คีย์บนเซิร์ฟเวอร์", "Ask the admin to fix the key on the server", "请管理员在服务器修正密钥"],
      ],
      answer: 3,
      explain: ["ปัญหาคีย์ไม่หายเองและกดซ้ำก็ไม่ช่วย ต่างจากกรณีติดต่อไม่ได้ชั่วคราวที่รอบถัดไปลองใหม่เอง", "Key problems don't self-heal and retrying won't help — unlike temporary connection errors, which retry next run.", "密钥问题不会自愈、重试也无用 — 不同于临时连接错误会在下一轮自动重试。"],
    },
    {
      q: ["อยากได้แคตตาล็อกล่าสุดทันทีโดยไม่รอรอบ ทำได้ที่ไหนในหน้านี้", "Where on this page can you pull the catalog right now?", "在此页哪里可以立即拉取目录？"],
      choices: [
        ["ปุ่มดึงบนหัวตารางคลังกลาง (Dataverse)", "The pull button on the Dataverse table header", "Dataverse 表头的拉取按钮"],
        ["ปุ่มรีเฟรชของเบราว์เซอร์", "The browser refresh button", "浏览器刷新按钮"],
        ["ตาราง Lark", "The Lark table", "Lark 表"],
        ["ทำไม่ได้ ต้องรอ 6 ชม.", "Not possible — wait 6 h", "不行，需等 6 小时"],
      ],
      answer: 0,
      explain: ["ปุ่มบนหัวตารางคลังกลางสั่งดึงทันที แล้วแจ้งจำนวน SKU และรีเฟรชสถานะ", "That button pulls immediately, reports the SKU count and refreshes status.", "该按钮立即拉取，提示 SKU 数并刷新状态。"],
    },
    {
      q: ["ไฟ \"ราคาหลัก\" ขึ้นว่า \"เปิดขายแต่ไม่มีราคา\" ผลกระทบคืออะไร", "\"List prices\" warns \"on sale without price\". What's the impact?", "「标价」提示「在售无价」，影响是什么？"],
      choices: [
        ["ไม่มีผลอะไร", "No impact", "无影响"],
        ["ลูกค้าได้ของฟรี", "Customers get it free", "顾客免费获得"],
        ["หน้าร้านขายสินค้านั้นไม่ได้ และกฎโปรคิดไม่ได้", "The POS can't sell it and promo rules can't apply", "门店无法销售该商品，促销规则也无法计算"],
        ["ใบเสร็จพิมพ์ไม่ได้ทั้งร้าน", "No receipts can print store-wide", "全店无法打印小票"],
      ],
      answer: 2,
      explain: ["ราคาหลักเป็นฐานของทุกราคา ราคา 0 = ขายไม่ได้และโปรคิดไม่ได้", "The list price is the base of every price; 0 means unsellable and no promos.", "标价是所有价格的基础，为 0 则无法销售、促销也无法计算。"],
    },
  ],
};
