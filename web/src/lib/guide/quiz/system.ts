import type { QuizBank } from "./types";

// ข้อสอบท้ายบท — ตั้งค่า & เชื่อมระบบ (คู่กับ ../topics/system.ts)
export const BANK: QuizBank = {
  // นับแบบมีรายการให้ตรวจ (../topics/pos.ts · pos-count-guided · 0162)
  "pos-count-guided": [
    {
      q: ["กำลังนับแบบ Cut-off ช่อง \"ควรมี\" ของสินค้า A เคยเป็น 5 ตอนนี้เหลือ 4 และมีบรรทัด \"ขายไประหว่างนับ 1\" ควรทำอย่างไร", "During a cut-off count, product A's \"Expected\" was 5 and is now 4, with \"1 sold during count\". What should you do?", "截点盘点中商品 A 的「应有」由 5 变 4，并显示「盘点期间售出 1」。应怎么做？"],
      choices: [
        ["นับของที่อยู่บนชั้นจริงตามปกติ — ระบบหักชิ้นที่ขายออกให้แล้ว", "Count what's physically on the shelf as usual — the sold unit is already deducted", "照常盘点货架实物 — 售出的已自动扣除"],
        ["ตามลูกค้าไปนับชิ้นที่ขายไปด้วย", "Chase the customer to count the sold unit too", "追上顾客把售出的也算上"],
        ["กรอก 5 ให้ตรงยอดตอนเปิดรอบ", "Enter 5 to match the opening figure", "填 5 以符合开盘时数量"],
        ["ยกเลิกรอบแล้วเปิดใหม่", "Cancel the count and open a new one", "取消盘点重新开"],
      ],
      answer: 0,
      explain: ["Cut-off ใช้ยอด ณ วินาทีที่นับแต่ละรายการ การขายระหว่างนับจึงถูกหักจาก \"ควรมี\" อัตโนมัติ ให้นับของที่เห็นจริงเท่านั้น", "Cut-off uses the qty at the moment each line is counted, so sales during the count are deducted from \"Expected\" automatically — count only what you see.", "截点按每行盘点那一刻计数，盘点期间的销售自动从「应有」扣除，只需盘实物。"],
    },
    {
      q: ["สแกน SN แล้วขึ้นกลุ่ม \"ไม่อยู่ในรายการ\" พร้อมข้อความว่าอยู่สาขาอื่น ควรทำอะไร", "A scanned SN appears under \"Not on the list\" saying it belongs to another branch. What should you do?", "扫描的 SN 显示在「不在清单」，提示属于其他门店。应怎么做？"],
      choices: [
        ["ลบ SN ทิ้งให้ตัวเลขตรง", "Delete the SN so the numbers match", "删掉 SN 让数字一致"],
        ["เก็บไว้ในผลนับ แยกเครื่องไว้ แล้วแจ้งหัวหน้าตรวจที่มา (โอนไม่ได้กดรับ?)", "Keep it in the count, set the unit aside and ask a supervisor to trace it (transfer not received?)", "保留在盘点结果中，单独存放并请主管追查来源（调拨未收货？）"],
        ["ขายเครื่องนั้นทันที", "Sell that unit immediately", "立即卖掉那台"],
        ["เปลี่ยนเป็นโหมด Blind", "Switch to blind mode", "切换为盲盘"],
      ],
      answer: 1,
      explain: ["SN ที่ระบบคิดว่าอยู่ที่อื่นคือหลักฐานว่าข้อมูลไม่ตรง ต้องเก็บผลนับไว้ตามจริงแล้วให้หัวหน้าตรวจ เช่น ใบโอนที่ยังไม่กดรับ", "An SN the system places elsewhere is evidence of a data mismatch — keep the real count and have a supervisor trace it, e.g. a transfer not yet received.", "系统认为在别处的 SN 说明数据不一致 — 如实保留并由主管追查，如未收货的调拨。"],
    },
    {
      q: ["ช่อง \"ควรมี\" แสดง \"ถูกจอง 2 (ยังอยู่ในร้าน)\" และ \"กำลังมา 3 (ไม่นับ)\" ของที่ต้องนับรวมคืออะไร", "\"Expected\" shows \"2 reserved (still here)\" and \"3 incoming (don't count)\". What should be included in your count?", "「应有」显示「已预留 2（仍在店）」与「在途 3（不计）」。哪些要计入？"],
      choices: [
        ["นับรวมของที่ถูกจอง 2 ชิ้น แต่ไม่นับของกำลังมา 3 ชิ้น", "Include the 2 reserved units, not the 3 incoming", "计入已预留的 2 件，不计在途的 3 件"],
        ["ไม่นับของที่ถูกจอง แต่นับของกำลังมา", "Exclude reserved, include incoming", "不计预留，计入在途"],
        ["นับทั้งสองอย่าง", "Count both", "两者都计"],
        ["ไม่นับทั้งสองอย่าง", "Count neither", "都不计"],
      ],
      answer: 0,
      explain: ["ของที่ถูกจอง/กันไว้/พักตรวจ ยังอยู่ในร้านและรวมอยู่ในยอดระบบ ต้องนับ · ของกำลังมายังไม่ถึงร้าน ไม่อยู่ในยอดสาขา", "Reserved/held/quarantined units are still in the store and in the system qty — count them. Incoming hasn't arrived and isn't in the branch balance.", "预留/保留/待检仍在店且在系统数内需计入；在途尚未到店不在门店库存。"],
    },
    {
      q: ["ที่มาของตัวเลขขึ้นเตือนว่า \"ยอดในสมุดไม่เท่ายอดระบบ\" หมายความว่าอะไร", "\"Where the number comes from\" warns \"ledger ≠ system qty\". What does it mean?", "「数字来源」提示「账面 ≠ 系统数」，表示什么？"],
      choices: [
        ["มีการเปลี่ยนยอดสต๊อกนอกสมุด — นับตามจริงแล้วแจ้งหัวหน้า/ฝ่ายระบบ", "Stock was changed outside the ledger — count what's there and report it", "有绕过账面的库存变动 — 按实物盘并上报"],
        ["ลูกค้ายังไม่จ่ายเงิน", "A customer hasn't paid", "顾客未付款"],
        ["ต้องกรอกตามยอดในสมุด", "You must enter the ledger number", "必须填账面数"],
        ["เครื่องสแกนเสีย", "The scanner is broken", "扫描枪坏了"],
      ],
      answer: 0,
      explain: ["สมุดสต๊อกบันทึกทุกการเปลี่ยนยอด ถ้าผลรวมไม่เท่ายอดระบบแปลว่ามีการแก้ยอดนอกสมุด เป็นปัญหาข้อมูลที่ต้องแจ้ง ไม่ใช่ให้นับตามตัวเลข", "The ledger records every stock change; if its total differs from the system qty, something bypassed it — a data issue to report, not a number to copy.", "账面记录所有库存变动，合计不等于系统数说明有变动绕过账面 — 属数据问题需上报。"],
    },
    {
      q: ["พนักงานนับเปิดรอบแบบไม่เห็นยอด (Blind) อยากเห็น \"ควรมี\" ระหว่างนับ ทำได้อย่างไร", "A counter in a blind count wants to see \"Expected\" mid-count. How?", "盲盘中盘点员想在盘点时看到「应有」，怎么办？"],
      choices: [
        ["เปิด devtools ดูข้อมูล", "Open devtools to peek", "打开开发者工具查看"],
        ["ขอหัวหน้าที่มีสิทธิ์อนุมัติผลนับสลับเป็น \"มีรายการให้ตรวจ\" (ระบบบันทึกประวัติ) หรือรอเห็นหลังส่งตรวจ", "Ask a supervisor with count-approval rights to switch to Guided (logged), or see it after submitting", "请有盘点审批权限的主管切换为引导模式（留记录），或提交后查看"],
        ["ยกเลิกรอบเอง", "Cancel the count yourself", "自己取消盘点"],
        ["ไม่มีทางเห็นได้เลย", "It can never be seen", "永远看不到"],
      ],
      answer: 1,
      explain: ["Blind ระหว่างนับ เซิร์ฟเวอร์ไม่ส่งยอดมาที่เครื่องเลย มีแค่ผู้มีสิทธิ์อนุมัติที่สลับโหมดได้ (บันทึกประวัติ) ไม่งั้นจะเห็นหลังส่งตรวจ", "During a blind count the server never sends the figures; only approvers can switch the mode (logged); otherwise they appear after submission.", "盲盘中服务器不发送数字；仅审批人可切换模式（有记录），否则提交后可见。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนนับแบบมีรายการให้ตรวจ", "Order the steps of a guided count", "排列引导盘点步骤"],
      items: [
        ["กด \"เริ่มนับ\" ในรอบตามตาราง (หรือเปิดรอบนับเอง)", "Tap \"Start count\" on a scheduled round (or start one yourself)", "在排程轮次点「开始盘点」（或自行开盘）"],
        ["ยิง SN/SKU ในช่องสแกนใหญ่", "Scan SN/SKU in the big scan box", "在大扫描框扫 SN/SKU"],
        ["ดู \"ควรมี\" และตามหา SN ที่ \"ยังไม่เจอ\"", "Check \"Expected\" and hunt the \"Not found yet\" SNs", "查看「应有」并寻找「尚未找到」的 SN"],
        ["กรอง \"ต่าง\" ตรวจซ้ำรายการที่ไม่ตรง", "Filter \"Differs\" and re-check mismatches", "筛选「有差异」复查"],
        ["กด \"ส่งตรวจ\" ยืนยันชื่อผู้นับ", "Tap \"Submit\" and confirm the counter", "点「提交」确认盘点人"],
      ],
      explain: ["เริ่มรอบ → สแกน → ใช้รายการที่ควรมีตามหาของที่ขาด → ตรวจซ้ำที่ต่าง → ส่งตรวจ", "Start → scan → use the checklist to find missing units → re-check differences → submit.", "开始 → 扫描 → 依清单找缺失 → 复查差异 → 提交。"],
    },
  ],
  // ผลนับรายวัน · AI · แชร์เพื่ออนุมัติ (../topics/pos.ts · pos-count-daily · 0163–0164)
  "pos-count-daily": [
    {
      q: ["ผลนับที่หัวหน้าอนุมัติแล้วพบว่านับผิด ต้องทำอย่างไร", "An approved count turns out to be wrong. What now?", "已批准的盘点发现错误，怎么办？"],
      choices: [["แก้ตัวเลขในตารางได้เลย", "Edit the numbers in the grid", "直接改表格"], ["หัวหน้ากด “เปิดให้แก้ไข” พร้อมเหตุผล → ระบบสร้างรอบแก้ไขให้นับใหม่ อนุมัติแล้วปรับเฉพาะส่วนต่าง", "A supervisor presses “Reopen” with a reason → a correction count is created; approving it posts only the difference", "主管点「重开」并填原因 → 生成更正盘点，批准后仅调整差额"], ["ลบรอบนับเดิม", "Delete the original count", "删除原盘点"], ["ปรับสต๊อกเองที่หน้าสต๊อก", "Adjust stock manually", "手动调整库存"]],
      answer: 1,
      explain: ["รอบที่อนุมัติแล้วอาจปรับสต๊อกไปแล้ว จึงไม่แก้ของเดิม แต่สร้างรอบแก้ไขที่อิงยอดปัจจุบัน ระบบบันทึกผู้เปิดและเหตุผล", "An approved count may have already adjusted stock, so it isn't edited in place; a correction count based on current stock is created and the reopen is logged.", "已批准的盘点可能已调整库存，故生成基于当前库存的更正盘点并记录。"],
    },
    {
      q: ["พนักงานนับเองแล้วเปิดลิงก์แชร์สรุปวัน จะกดอนุมัติผลนับของตัวเองได้ไหม", "A counter opens the day-summary share link. Can they approve their own count?", "盘点人打开分享链接，能否审批自己的盘点？"],
      choices: [["ได้ ถ้ามีลิงก์", "Yes, if they have the link", "有链接就可以"], ["ไม่ได้ — ผู้นับอนุมัติเองไม่ได้ ระบบตรวจทั้งหน้าจอและเซิร์ฟเวอร์", "No — counters can't approve their own count; both the page and server enforce it", "不能 — 页面与服务器都会阻止"], ["ได้ถ้าเป็นหัวหน้า", "Yes if they are a supervisor", "主管可以"], ["ได้หลังเที่ยงคืน", "Yes after midnight", "午夜后可以"]],
      answer: 1,
      explain: ["อนุมัติได้ต้องครบ: ล็อกอิน · มีสิทธิ์อนุมัติผลนับ · สาขาอยู่ในขอบเขต · ไม่ได้เป็นผู้นับ · รอบรอตรวจทาน", "Approval needs all of: signed in · count-approval permission · branch in scope · not a counter · awaiting review.", "审批需：登录、有权限、门店在范围内、非盘点人、待审核。"],
    },
    {
      q: ["ยิงบาร์โค้ด SN ผิดเครื่องไป 1 ครั้ง ควรทำอย่างไร", "You scanned the wrong SN once. What should you do?", "扫错一个 SN，该怎么办？"],
      choices: [["ยกเลิกทั้งรอบ", "Cancel the whole count", "取消整轮"], ["กด ✕ ที่แถวนั้นในบันทึกการสแกน ยอดลดทันที", "Tap ✕ on that row in the scan log — the count drops immediately", "在扫描记录点 ✕，立即扣减"], ["ยิงซ้ำอีกครั้งเพื่อลบ", "Scan it again to remove", "再扫一次删除"], ["แจ้งหัวหน้าให้แก้ในฐานข้อมูล", "Ask a supervisor to fix the database", "请主管改数据库"]],
      answer: 1,
      explain: ["บันทึกการสแกนแสดงทุกชิ้น ลบทีละชิ้นได้ · ยิงซ้ำจะถูกจับเป็น \"ซ้ำ\" และไม่นับเพิ่ม", "The scan log lists every unit and each can be removed · scanning again is flagged as a duplicate and not counted.", "扫描记录可逐件删除；重复扫描不会重复计数。"],
    },
    {
      q: ["ช่องวันใดในตารางรายวันควรรีบเปิดดูก่อน", "Which daily-table row should you open first?", "每日表格中应先查看哪一行？"],
      choices: [["สถานะ \"รออนุมัติ\" หรือ \"พลาด\" และมีผลต่าง", "Status \"To approve\" or \"Missed\" with variances", "「待审批」或「漏盘」且有差异"], ["วันที่ครบทุกอย่างแล้ว", "Days where everything matches", "全部一致的日子"], ["วันหยุด", "Holidays", "假日"], ["วันที่ไม่มีไฟล์แนบ", "Days with no files", "无附件的日子"]],
      answer: 0,
      explain: ["รออนุมัติ = รอการตัดสิน · พลาด = รอบตามตารางไม่มีใครนับ · มีผลต่าง = ต้องดูเหตุผลและหลักฐาน", "To approve awaits a decision · Missed = a scheduled round wasn't counted · variances need reasons and evidence.", "待审批需决定；漏盘为排程未盘；有差异需看原因与证据。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนตั้งแต่นับจนหัวหน้าอนุมัติ", "Order the steps from counting to approval", "排列从盘点到审批的步骤"],
      items: [
        ["ยิงสแกนต่อเนื่องในหน้ารอบนับเต็มจอ", "Scan continuously on the full-page count", "在全屏盘点页连续扫描"],
        ["ใส่เหตุผล + แนบไฟล์ให้รายการที่ไม่ตรง", "Add reasons and files for mismatches", "为不符项填原因并附文件"],
        ["กด \"ส่งตรวจ\"", "Tap \"Submit\"", "点「提交」"],
        ["หัวหน้าได้แจ้งเตือน → เปิดสรุป/หน้าตรวจ", "Supervisor is notified → opens the summary/review", "主管收到通知并打开审核"],
        ["อนุมัติ / สั่งนับซ้ำ / ไม่อนุมัติ → ผู้นับได้รับแจ้ง", "Approve / recount / reject → counters notified", "批准/复盘/驳回 → 通知盘点人"],
      ],
      explain: ["นับ → อธิบายผลต่าง → ส่งตรวจ → หัวหน้าที่มีสิทธิ์ตัดสิน → ระบบแจ้งกลับ", "Count → explain variances → submit → an authorised supervisor decides → counters are notified.", "盘点 → 说明差异 → 提交 → 主管决定 → 通知。"],
    },
  ],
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
    {
      type: "order",
      q: ["เครื่องหน้าร้านมีปัญหา ต้อง \"ล้างข้อมูลในเครื่อง\" — เรียงขั้นตอนที่ปลอดภัย ไม่ให้บิลหาย", "A till has a problem and must \"Clear local data\" — put the safe steps in order so no bill is lost.", "门店设备出问题需「清除本机数据」— 请按不丢单的安全顺序排列。"],
      items: [
        ["เปิดหน้าตั้งค่า ดูตัวเลข \"รอส่ง\" และ \"ส่งไม่สำเร็จ\"", "Open Settings and check the \"pending\" and \"failed\" counts", "打开设置，查看「待上传」和「上传失败」数量"],
        ["กด \"ซิงก์ตอนนี้\"", "Press \"Sync now\"", "点「立即同步」"],
        ["รอจนตัวเลขรอส่งเป็น 0 (ถ้ามีส่งไม่สำเร็จ แจ้งผู้ดูแลก่อน)", "Wait until pending is 0 (report any failed items first)", "等待待上传归零（若有失败项先报告管理员）"],
        ["กด \"ล้างข้อมูลในเครื่อง\"", "Press \"Clear local data\"", "点「清除本机数据」"],
      ],
      explain: ["ล้างก่อนซิงก์ = บิลที่ค้างในเครื่องหายไปด้วย จึงต้องซิงก์และเห็นรอส่งเป็น 0 ก่อนเสมอ", "Clearing before syncing deletes bills still on the device, so always sync and see 0 pending first.", "同步前清除会丢失本机未上传单据，务必先同步并确认待上传为 0。"],
    },
    {
      q: ["ลูกค้าขอใบกำกับภาษีเต็มรูป แล้วพบว่าเลขผู้เสียภาษีของบริษัทบนหัวเอกสารพิมพ์ผิด ควรทำอย่างไร", "A customer's full tax invoice shows the company's tax ID wrongly in the header. What should happen?", "顾客的完整税票抬头上公司税号有误，应如何处理？"],
      choices: [
        ["ให้พนักงานแก้ตัวเลขในบิลนั้นเอง", "Have the cashier edit the number on that bill", "让店员在该单据上自行修改"],
        ["ให้ลูกค้าขีดแก้ด้วยปากกา", "Let the customer correct it with a pen", "让顾客用笔更正"],
        ["แจ้งผู้มีสิทธิ์ \"ตั้งค่าระบบ\" (ระดับ HQ) แก้ในส่วนข้อมูลบริษัทบนหัวเอกสาร แล้วบันทึก", "Ask someone with \"System settings\" rights (HQ) to fix it in the company header section and save", "请具「系统设置」权限者（总部）在公司抬头资料中修改并保存"],
        ["แก้ที่รายชื่อสาขาด้านล่างหน้าตั้งค่า", "Fix it in the branch list at the bottom of Settings", "在设置页底部门店列表中修改"],
      ],
      answer: 2,
      explain: ["หัวเอกสารใช้ข้อมูลบริษัทในหน้าตั้งค่า บันทึกได้เฉพาะคนที่มีสิทธิ์ตั้งค่าระบบ และเลขต้องตรงเอกสารจดทะเบียน 13 หลัก", "Document headers use the company info in Settings; only users with system-settings rights can save it, and the 13-digit ID must match registration.", "单据抬头取自设置中的公司资料，仅有系统设置权限者可保存，13 位税号须与登记一致。"],
    },
  ],

  "sys-stores": [
    {
      q: ["ในห้างเดียวกันมีสาขา Dreame และสาขา Xiaomi อยู่โซนเดียวกัน อยากดูรวมเป็นร้านเดียว ควรตั้งร้านอย่างไร", "A mall has a Dreame branch and a Xiaomi branch in the same zone and you want them as one store. How do you set it up?", "同一商场同一区域有 Dreame 和小米门店，想合并为一个店铺，应如何设置？"],
      choices: [
        ["สร้างร้านแบรนด์เดียว 2 ร้าน", "Create two single-brand stores", "创建两个单品牌店"],
        ["สร้างร้านประเภท \"ร้านรวมหลายแบรนด์\" แบรนด์หลักเว้นไว้ แล้วเลือกทั้ง 2 สาขา", "Create a \"Multi-brand store\", leave main brand empty and pick both branches", "创建「多品牌店」，主品牌留空，并选择两个门店"],
        ["สร้างเป็นแฟรนไชส์", "Create it as a franchise", "创建为加盟店"],
        ["ไม่ต้องสร้าง ระบบรวมให้เอง", "Nothing — the system groups them automatically", "无需创建，系统会自动合并"],
      ],
      answer: 1,
      explain: ["ร้านรวมหลายแบรนด์ใช้กับร้านที่มีหลายแบรนด์ในที่เดียว แบรนด์หลักเลือก \"— ไม่ระบุ —\" ได้ ส่วนโครงสร้างคือ บริษัท → แบรนด์ → ร้าน → สาขา", "A multi-brand store fits several brands in one place; the main brand can be \"— None —\". Hierarchy: Company → Brand → Store → Branch.", "多品牌店适用于同一地点多个品牌，主品牌可为「— 不指定 —」。层级：公司 → 品牌 → 店铺 → 门店。"],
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
    {
      type: "order",
      q: ["เรียงขั้นตอนสร้างร้านใหม่ให้ถูกต้อง", "Put the steps for creating a store in order.", "请按正确顺序排列创建店铺的步骤。"],
      items: [
        ["กด \"สร้างร้าน\"", "Click \"Create store\"", "点「创建店铺」"],
        ["ใส่ชื่อร้าน (จำเป็น) และรหัสร้าน", "Enter the store name (required) and code", "填写店铺名称（必填）和编号"],
        ["เลือกประเภทร้าน และแบรนด์หลักถ้าเป็นร้านแบรนด์เดียว", "Choose the type, and main brand if single-brand", "选择类型，单品牌店再选主品牌"],
        ["กดชื่อสาขาให้เป็นสีม่วงเพื่อผูกเข้าร้าน", "Tap branches so they turn purple", "点门店名使其变紫以关联"],
        ["กด \"บันทึก\"", "Press \"Save\"", "点「保存」"],
      ],
      explain: ["ข้อมูลในฟอร์มยังไม่ถูกบันทึกจนกว่าจะกด \"บันทึก\" ขั้นสุดท้าย", "Nothing in the form is saved until the final \"Save\".", "表单内容在最后按「保存」前不会保存。"],
    },
    {
      q: ["กรอกฟอร์มร้านอยู่ แต่ปุ่ม \"บันทึก\" จางกดไม่ได้ สาเหตุที่เป็นไปได้มากที่สุดคือ", "While filling the store form, the \"Save\" button is greyed out. The most likely cause?", "填写店铺表单时「保存」按钮变灰无法点击，最可能的原因是？"],
      choices: [
        ["ยังไม่ได้เลือกสาขา", "No branch picked yet", "尚未选择门店"],
        ["ยังไม่ได้ใส่รหัสร้าน", "No store code yet", "尚未填写编号"],
        ["ยังไม่ได้ใส่ชื่อร้าน", "The store name is empty", "店铺名称为空"],
        ["ยังไม่ได้เลือกแบรนด์หลัก", "No main brand chosen", "尚未选择主品牌"],
      ],
      answer: 2,
      explain: ["ชื่อร้านเป็นช่องเดียวที่จำเป็น ถ้าว่างปุ่มบันทึกจะกดไม่ได้ ช่องอื่นเว้นได้", "The store name is the only required field; Save is disabled while it's empty.", "店铺名称是唯一必填项，为空时保存按钮不可用。"],
    },
    {
      q: ["ต้องการย้ายสาขา A จากร้าน X ไปร้าน Y แต่เปิดฟอร์มร้าน Y แล้วไม่เห็นสาขา A ให้เลือก ควรทำอย่างไร", "You want to move branch A from store X to store Y, but branch A isn't listed in store Y's form. What do you do?", "想把门店 A 从店铺 X 移到店铺 Y，但 Y 的表单里看不到 A，应如何处理？"],
      choices: [
        ["เปิดร้าน X เอาสาขา A ออกแล้วบันทึก จากนั้นเปิดร้าน Y เพิ่มสาขา A", "Open store X, remove A and save, then add A in store Y", "打开店铺 X 移除 A 并保存，再在 Y 中加入 A"],
        ["ลบร้าน X ทั้งร้าน", "Delete store X entirely", "删除整个店铺 X"],
        ["สร้างสาขา A ใหม่อีกสาขา", "Create a second branch A", "再新建一个门店 A"],
        ["รีเฟรชหน้าจนกว่าจะขึ้น", "Refresh until it appears", "刷新直到出现"],
      ],
      answer: 0,
      explain: ["สาขาหนึ่งอยู่ได้ร้านเดียว ฟอร์มจึงแสดงเฉพาะสาขาที่ยังไม่มีร้าน ต้องปลดออกจากร้านเดิมก่อน (ไม่ต้องลบร้าน)", "A branch belongs to one store, so the form only lists free branches — detach it from the old store first (no need to delete it).", "一个门店只能属于一个店铺，表单只列出空闲门店 — 先从原店铺移除（无需删除店铺）。"],
    },
  ],

  "sys-receipt-templates": [
    {
      q: ["แบรนด์หนึ่งออกใบเสร็จในนามบริษัท Hashtag Selection ไม่ใช่ SHD ตั้งอย่างไรเร็วที่สุด", "A brand issues receipts as Hashtag Selection, not SHD. Fastest setup?", "某品牌以 Hashtag Selection 名义开票而非 SHD，最快怎么设置？"],
      choices: [
        ["พิมพ์ชื่อ ที่อยู่ เลขภาษีใหม่ทั้งหมดเอง", "Type the name, address and tax ID yourself", "自行输入名称、地址和税号"],
        ["เลือกแบรนด์นั้น แล้วกดการ์ดบริษัท Hashtag Selection ในหัวใบเสร็จ", "Pick the brand, then click the Hashtag Selection company card", "选择该品牌，点击 Hashtag Selection 公司卡片"],
        ["แก้ค่ากลางเป็น Hashtag", "Change the Default to Hashtag", "把默认改为 Hashtag"],
        ["ทำไม่ได้", "It can't be done", "无法设置"],
      ],
      answer: 1,
      explain: ["การ์ดบริษัทเติมชื่อไทย/อังกฤษ ที่อยู่ เลขภาษี โทร ให้ครบ · แก้ค่ากลางจะเปลี่ยนทุกแบรนด์ที่ไม่ได้ตั้งเอง", "The company card fills names, address, tax ID and phone · changing the Default affects every brand that didn't customise.", "公司卡片会自动填写名称、地址、税号与电话 · 改默认会影响所有未自定义的品牌。"],
    },
    {
      q: ["ใบเสร็จ A4 แบบทางการ อยากให้มีช่องเซ็น “ผู้รับเงิน” และ “ผู้ตรวจสอบ” ทำอย่างไร", "On the formal A4 receipt you want “Received by” and “Checked by” signature boxes. How?", "正式 A4 收据想要「收款人」和「审核人」签名栏，怎么做？"],
      choices: [
        ["แท็บ ออกแบบ › เปิดช่องเซ็น แล้วตั้งชื่อผู้เซ็น (เพิ่ม/ลบได้สูงสุด 4 ช่อง)", "Design tab › turn on signatures and name the signers (up to 4)", "设计标签 › 开启签名栏并设置签名人（最多 4 个）"],
        ["พิมพ์ใบเสร็จแล้วเขียนเพิ่มด้วยมือ", "Print it and write them in by hand", "打印后手写"],
        ["ส่งให้ไอทีแก้โค้ด", "Ask IT to change the code", "让 IT 改代码"],
        ["ใส่ไว้ในเงื่อนไขรับประกัน", "Put them in the warranty terms", "写进保修条款"],
      ],
      answer: 0,
      explain: ["ตั้งได้ว่ามีช่องเซ็นไหม ใครเซ็น และมีวันที่หรือไม่ · คลิกข้อความบนตัวอย่าง A4 เพื่อแก้ชื่อได้ทันทีด้วย", "Choose whether to have signatures, who signs and whether there's a date · you can also click the A4 preview text to edit it.", "可设置是否签名、签名人及是否含日期 · 也可点击 A4 预览上的文字直接修改。"],
    },
    {
      q: ["แบรนด์ที่ยังไม่ได้ตั้งแม่แบบใบเสร็จเอง จะพิมพ์ใบเสร็จแบบไหน", "What receipt does a brand without its own template print?", "未自定义模板的品牌打印什么样的收据？"],
      choices: [
        ["ไม่พิมพ์ใบเสร็จ", "No receipt", "不打印"],
        ["ใช้ค่ากลาง (ข้อมูลบริษัทและหน้าตาเริ่มต้น)", "The Default (company info and base look)", "使用默认（公司信息与基础样式）"],
        ["ใช้แม่แบบของแบรนด์ที่ขายดีที่สุด", "The best-selling brand's template", "使用最畅销品牌的模板"],
        ["ต้องเลือกเองทุกบิล", "Pick one every bill", "每单手动选择"],
      ],
      answer: 1,
      explain: ["แบรนด์เก็บเฉพาะส่วนที่ต่างจากค่ากลาง ที่เหลือตามค่ากลางเสมอ", "A brand stores only what differs; everything else follows the Default.", "品牌只保存与默认不同之处，其余始终跟随默认。"],
    },
    {
      q: ["อยากแก้เลขผู้เสียภาษีให้ทุกแบรนด์พร้อมกัน ควรแก้ที่ไหน", "Where do you change the tax ID for every brand at once?", "在哪里一次性修改所有品牌的税号？"],
      choices: [
        ["แก้ทีละแบรนด์", "Brand by brand", "逐个品牌修改"],
        ["หน้าจอลูกค้า", "Customer display page", "客显页"],
        ["ที่ “ค่ากลาง · ข้อมูลบริษัท”", "In “Default · company info”", "在「默认 · 公司信息」"],
        ["ที่เครื่องพิมพ์", "On the printer", "在打印机上"],
      ],
      answer: 2,
      explain: ["ช่องบริษัทในแบรนด์เว้นว่างได้ = ใช้ค่ากลาง จึงแก้ครั้งเดียวที่ค่ากลาง", "Brand company fields can stay empty to use the Default, so edit it once there.", "品牌的公司字段可留空以使用默认，因此只需在默认中改一次。"],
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
    {
      q: ["ตั้งเวลาเลื่อน 10 วินาที ให้วิดีโอโปรที่ยาว 30 วินาที บนจอลูกค้าจะเป็นอย่างไร", "A 30-second promo video is set to 10 seconds per slide. What happens on the customer display?", "30 秒的促销视频设为每张 10 秒，顾客屏会怎样？"],
      choices: [
        ["ตัดวิดีโอที่ 10 วินาที", "The video is cut at 10 seconds", "视频在 10 秒处被截断"],
        ["วิดีโอเล่นจนจบคลิปแล้วค่อยไปแบนเนอร์ถัดไป", "The video plays to the end, then moves on", "视频播完后再切换到下一张"],
        ["วิดีโอไม่แสดงเลย", "The video doesn't show", "视频不显示"],
        ["วิดีโอเล่นวนซ้ำไม่หยุด", "The video loops forever", "视频无限循环"],
      ],
      answer: 1,
      explain: ["เวลา 2–60 วินาทีใช้กับรูป ส่วนวิดีโอจะเล่นจนจบคลิปเสมอ", "The 2–60 s timing applies to images; videos always play to the end.", "2–60 秒设置用于图片，视频始终播放到结束。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนขึ้นแบนเนอร์โปรใหม่บนจอลูกค้าของแบรนด์หนึ่ง", "Put the steps for putting a new promo banner on one brand's customer display in order.", "请排列为某品牌顾客屏上新促销横幅的步骤。"],
      items: [
        ["เลือกแบรนด์ที่จะจัดการ", "Pick the brand", "选择品牌"],
        ["อัปโหลดรูป (แนวนอน 16:9) หรือวิดีโอ MP4/WebM ไม่เกิน 30MB", "Upload an image (16:9 landscape) or MP4/WebM video up to 30MB", "上传图片（16:9 横向）或不超过 30MB 的 MP4/WebM 视频"],
        ["ดูพรีวิวกรอบ 16:9 แล้วเลือกเต็มกรอบ/พอดี และเลื่อนจุดที่โชว์", "Check the 16:9 preview, choose Fill/Fit and adjust the focus point", "查看 16:9 预览，选择填满/适应并调整显示位置"],
        ["ตั้งเวลาต่อภาพและเรียงลำดับด้วยลูกศร", "Set seconds per slide and reorder with the arrows", "设置每张秒数并用箭头排序"],
        ["เปิดจอลูกค้าที่หน้าร้านดูผลจริง", "Check the real customer display in store", "在门店查看实际顾客屏效果"],
      ],
      explain: ["ทุกการเปลี่ยนบันทึกทันที ไม่มีปุ่มบันทึก — จบด้วยการดูผลบนจอจริง", "Every change saves instantly (no Save button) — finish by checking the real display.", "每次更改即时保存（无保存按钮）— 最后在实际屏幕确认。"],
    },
  ],

  "sys-pins": [
    {
      q: ["ตั้ง PIN ให้พนักงานใหม่ พิมพ์ไป 3 หลักแล้วกด \"บันทึก PIN\" จะเกิดอะไรขึ้น", "You type a 3-digit PIN for a new hire and press \"Save PIN\". What happens?", "为新员工输入 3 位 PIN 后点「保存 PIN」，会怎样？"],
      choices: [
        ["ระบบเตือน \"PIN ต้องเป็นตัวเลข 4-6 หลัก\" และไม่บันทึก", "A warning \"PIN must be 4-6 digits\" appears and nothing is saved", "提示「PIN 必须为 4-6 位数字」且不保存"],
        ["บันทึกได้ แต่ใช้ได้ 24 ชั่วโมง", "It saves but only works for 24 hours", "可保存但只能用 24 小时"],
        ["ระบบเติม 0 ให้ครบ 4 หลัก", "It pads with 0 to 4 digits", "系统自动补 0 至 4 位"],
        ["บันทึกได้ตามปกติ", "It saves normally", "正常保存"],
      ],
      answer: 0,
      explain: ["PIN ต้องเป็นตัวเลข 4–6 หลัก ตรวจทั้งบนหน้าจอและที่เซิร์ฟเวอร์ ถ้าไม่ผ่านจะไม่บันทึก", "PINs must be 4–6 digits — checked on screen and on the server; otherwise nothing is saved.", "PIN 须为 4–6 位数字，前端和服务器都会校验，不通过则不保存。"],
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
    {
      type: "order",
      q: ["พนักงานลืม PIN — เรียงขั้นตอนตั้ง PIN ใหม่ให้ถูกต้อง", "A staff member forgot their PIN — put the reset steps in order.", "员工忘记 PIN — 请按顺序排列重设步骤。"],
      items: [
        ["เลือกสาขาของคนนั้น (หรือ \"ทุกสาขา\")", "Pick their branch (or \"All branches\")", "选择其门店（或「所有门店」）"],
        ["กด \"ตั้ง PIN\" ที่แถวของคนนั้น", "Click \"Set PIN\" on their row", "点其所在行的「设置 PIN」"],
        ["ตรวจชื่อบนหัวหน้าต่างว่าถูกคน", "Check the name in the window title", "确认弹窗标题中的姓名"],
        ["พิมพ์ตัวเลข 4–6 หลัก แล้วกด \"บันทึก PIN\"", "Type 4–6 digits and press \"Save PIN\"", "输入 4–6 位数字并点「保存 PIN」"],
        ["บอกเจ้าตัวคนเดียว ให้เข้าด้วยรหัสพนักงาน + PIN ใหม่", "Tell only that person to log in with employee code + new PIN", "只告诉本人用员工编号 + 新 PIN 登录"],
      ],
      explain: ["ไม่ต้องรู้ PIN เดิม ตั้งใหม่ได้เลย PIN ใหม่ใช้ได้ทันที และควรรู้เฉพาะเจ้าตัว", "No need for the old PIN; the new one works immediately and should be known only to its owner.", "无需旧 PIN，新 PIN 立即生效，且只应本人知道。"],
    },
    {
      q: ["สงสัยว่ามีคนแอบเห็น PIN ของพนักงานคนหนึ่ง ควรทำอย่างไร", "You suspect someone saw a staff member's PIN. What should you do?", "怀疑某员工的 PIN 被人看到，应怎么办？"],
      choices: [
        ["รอดูว่ามีบิลแปลก ๆ ไหมก่อน", "Wait and watch for strange bills", "先观察是否有异常单据"],
        ["ปิดหน้า PIN แล้วล้างข้อมูลในเครื่อง", "Close the PIN page and clear local data", "关闭 PIN 页并清除本机数据"],
        ["ให้พนักงานเปลี่ยนรหัสพนักงาน", "Have the employee change their employee code", "让员工更改员工编号"],
        ["ตั้ง PIN ใหม่ให้คนนั้นทันที PIN เดิมจะใช้ไม่ได้อีก", "Set a new PIN for them right away — the old one stops working", "立即为其设置新 PIN，旧 PIN 随即失效"],
      ],
      answer: 3,
      explain: ["ตั้ง PIN ใหม่ = PIN เดิมถูกแทนที่ทันที ใครรู้ PIN เก่าก็เข้าขายในชื่อคนนั้นไม่ได้แล้ว", "Setting a new PIN replaces the old one immediately, so whoever saw it can no longer sell as that person.", "设新 PIN 会立即替换旧 PIN，看到旧 PIN 的人无法再以其名义销售。"],
    },
    {
      q: ["เลือก \"ทุกสาขา\" แล้วก็ยังหาชื่อพนักงานคนหนึ่งในหน้า PIN ไม่เจอ สาเหตุที่น่าเป็นที่สุดคือ", "Even with \"All branches\" selected, one employee isn't on the PIN page. Most likely why?", "选了「所有门店」仍找不到某员工，最可能的原因是？"],
      choices: [
        ["คนนั้นยังไม่มี PIN", "They have no PIN yet", "此人尚无 PIN"],
        ["คนนั้นถูกปิดใช้งาน — หน้านี้แสดงเฉพาะพนักงานที่ยังใช้งานอยู่", "They're deactivated — the page shows active staff only", "此人已停用 — 此页只显示在职员工"],
        ["ต้องกด \"แสดง PIN\" ก่อน", "You must click \"Show PIN\" first", "须先点「显示 PIN」"],
        ["คนนั้นเป็นหัวหน้ากะ", "They're a supervisor", "此人是主管"],
      ],
      answer: 1,
      explain: ["คนที่ยังไม่มี PIN ยังขึ้นในรายการ (ช่อง PIN เป็น —) แต่คนที่ถูกปิดใช้งานจะไม่แสดง", "People without a PIN still appear (PIN shows —); deactivated people are hidden.", "无 PIN 的人仍会显示（PIN 为 —），已停用者则不显示。"],
    },
  ],

  "sys-role-matrix": [
    {
      q: ["พนักงานขายต้องการยกเลิกบิล ในตารางสิทธิ์แถว \"ยกเลิกบิล\" ช่องพนักงานขายเป็นตัว A หมายความว่าอย่างไร", "A Staff member wants to void a bill. In the matrix, the \"Void bill\" row shows A for Staff. What does that mean?", "店员想作废单据，权限表「作废单据」行店员一栏为 A，代表什么？"],
      choices: [
        ["ยกเลิกเองได้ทันที", "They can void it right away", "可直接作废"],
        ["ยกเลิกไม่ได้เลย", "They can never void", "完全不能作废"],
        ["ทำได้ แต่ต้องให้คนที่มีสิทธิ์สูงกว่า เช่น หัวหน้ากะ อนุมัติ", "They can, but someone higher such as a supervisor must approve", "可以，但须由主管等更高权限者审批"],
        ["ต้องให้ลูกค้าเซ็นยืนยัน", "The customer must sign", "须顾客签字确认"],
      ],
      answer: 2,
      explain: ["A = ทำได้แต่ต้องขออนุมัติ · ✓ = ทำได้เลย · — = ไม่มีสิทธิ์ หัวหน้ากะยกเลิกบิลได้เลย (✓)", "A = allowed with approval · ✓ = allowed · — = none. Supervisors can void directly (✓).", "A = 需审批 · ✓ = 可直接 · — = 无权限。主管可直接作废（✓）。"],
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
    {
      q: ["หัวหน้ากะอยากให้ส่วนลดลูกค้า 15% (ไม่มีสิทธิ์รายคนพิเศษ) ต้องทำอย่างไร", "A Supervisor (no personal override) wants to give a 15% discount. What's needed?", "主管（无个人特殊设置）想给 15% 折扣，需要怎样？"],
      choices: [
        ["ให้ได้เลย เพราะหัวหน้ากะไม่มีเพดาน", "Just give it — supervisors have no ceiling", "直接给，主管没有上限"],
        ["ต้องให้ผู้จัดการร้าน (เพดาน 20%) หรือสูงกว่าอนุมัติ เพราะเพดานหัวหน้ากะคือ 10%", "A Store Manager (20% ceiling) or higher must approve — the supervisor ceiling is 10%", "须店长（上限 20%）或更高审批，因主管上限为 10%"],
        ["ต้องให้สำนักงานใหญ่อนุมัติเท่านั้น", "Only HQ can approve", "只能由总部审批"],
        ["ให้ไม่ได้ในทุกกรณี", "It's never allowed", "任何情况都不允许"],
      ],
      answer: 1,
      explain: ["เพดานตามบทบาท: พนักงานขาย 5% · หัวหน้ากะ 10% · ผู้จัดการร้าน 20% · HQ/เจ้าของ 100% — เกินเพดานต้องให้คนที่เพดานครอบคลุมอนุมัติ", "Ceilings: Staff 5% · Supervisor 10% · Store Manager 20% · HQ/Owner 100% — above yours, someone whose ceiling covers it must approve.", "上限：店员 5% · 主管 10% · 店长 20% · 总部/企业主 100% — 超出须由上限足够者审批。"],
    },
    {
      q: ["พนักงาน A เป็น \"พนักงานขาย\" แต่ให้ส่วนลด 8% ได้เองโดยไม่ต้องขออนุมัติ เป็นไปได้เพราะอะไร", "Employee A is \"Staff\" yet gives 8% discounts without approval. How is that possible?", "员工 A 是「店员」，却能不经审批给 8% 折扣，原因是？"],
      choices: [
        ["ระบบผิดพลาด ต้องแจ้งแก้", "It's a bug to report", "系统错误，需报修"],
        ["พนักงานขายทุกคนได้ 10%", "All Staff get 10%", "所有店员都有 10%"],
        ["เพราะเป็นช่วงโปร", "Because a promo is running", "因为正值促销"],
        ["มีการตั้ง \"ส่วนลดสูงสุด\" รายคนไว้ 8% ซึ่งใช้แทนเพดานของบทบาท", "A personal \"Max discount\" of 8% is set, which replaces the role ceiling", "设置了个人「最大折扣」8%，取代了角色上限"],
      ],
      answer: 3,
      explain: ["ตารางสิทธิ์คือค่าตั้งต้นของบทบาท ส่วนลดสูงสุดรายคน (และสิทธิ์รายคน) ทับค่าบทบาทเสมอ", "The matrix is the role default; a personal max discount (and personal grants) always override it.", "权限表是角色默认值；个人最大折扣（及个人授权）始终优先。"],
    },
    {
      q: ["ผู้ใช้บทบาท \"สำนักงานใหญ่\" บอกว่าเปิดหน้าการเงินไม่ได้ ทั้งที่ทำอย่างอื่นได้หมด เพราะอะไร", "An \"HQ\" user can do everything except open the Finance page. Why?", "「总部」用户其他都能做，唯独打不开财务页，为什么？"],
      choices: [
        ["\"ดูการเงิน / รับชำระ\" สงวนให้เจ้าของกิจการ คนอื่นต้องได้รับสิทธิ์นี้รายคน", "\"View finance / payments\" is reserved for the Owner; others need it granted individually", "「查看财务」仅限企业主，其他人须单独授权"],
        ["บัญชีถูกปิดใช้งาน", "The account is deactivated", "账号已停用"],
        ["ต้องเปิดหน้าการเงินจากมือถือเท่านั้น", "Finance only opens on mobile", "财务页只能在手机上打开"],
        ["ต้องล้างข้อมูลในเครื่องก่อน", "Local data must be cleared first", "须先清除本机数据"],
      ],
      answer: 0,
      explain: ["สำนักงานใหญ่ได้ทุกสิทธิ์ยกเว้นดูการเงิน ซึ่งเป็นของเจ้าของ หรือคนที่ติ๊กสิทธิ์นี้ให้รายคน", "HQ gets everything except finance, which belongs to the Owner or anyone granted it individually.", "总部拥有除财务外的所有权限，财务归企业主或单独授权者。"],
    },
  ],

  "sys-movement": [
    {
      q: ["ผู้จัดการอยากรู้ว่าเมื่อวานพนักงานเปิดกะกี่โมง แต่ตั้ง \"สต๊อก\" ไว้แล้วไม่เห็นรายการเปิดกะ ควรทำอย่างไร", "A manager wants to see when staff opened their shift yesterday, but with \"Stock\" selected no shift events show. What now?", "经理想看昨天员工何时开班，但选了「库存」看不到开班记录，怎么办？"],
      choices: [
        ["เปลี่ยนเป็น \"ทั้งหมด\" เพราะเปิด/ปิดกะและการเข้าระบบไม่ใช่เหตุการณ์สต๊อก", "Switch to \"All\" — shift open/close and logins aren't stock events", "切换为「全部」— 开关班和登录不属于库存事件"],
        ["เปลี่ยนช่วงเป็น \"วันนี้\"", "Change the range to \"Today\"", "把范围改为「今天」"],
        ["ส่งออก CSV แล้วหาเอง", "Export CSV and look there", "导出 CSV 自己找"],
        ["ข้อมูลเปิดกะไม่ถูกบันทึก", "Shift opens aren't recorded", "开班不会被记录"],
      ],
      answer: 0,
      explain: ["\"สต๊อก\" = เฉพาะเหตุการณ์ที่ยอดเปลี่ยน (ขาย ยกเลิก คืน เปลี่ยน โอน นับ ปรับ รับเข้า) · \"ทั้งหมด\" รวมเปิด/ปิดกะและการเข้าระบบ", "\"Stock\" = only balance-changing events; \"All\" also includes shift open/close and logins.", "「库存」只含改变结余的事件；「全部」还包括开关班和登录。"],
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
      q: ["หัวหน้าถามว่า \"เมื่อวานใครยกเลิกบิลบ้าง\" วิธีที่เร็วที่สุดในหน้านี้คือ", "Your boss asks \"who voided bills yesterday?\" The quickest way on this page?", "上级问「昨天谁作废了单据」，此页最快的方法是？"],
      choices: [
        ["เลือก \"วันนี้\" แล้วไล่ดูทีละแถว", "Pick \"Today\" and scan row by row", "选「今天」逐行查看"],
        ["ไปหน้าตั้งค่า", "Go to Settings", "去设置页"],
        ["ใช้ช่วง 7 วัน แล้วพิมพ์ void ในช่องค้นหา ดูคอลัมน์พนักงานและเวลา", "Use 7 days and type void in search, then read the staff and time columns", "选 7 天并在搜索框输入 void，查看员工和时间列"],
        ["ถามทุกสาขาทางแชต", "Ask every branch in chat", "在群里逐店询问"],
      ],
      answer: 2,
      explain: ["\"วันนี้\" ไม่รวมเมื่อวาน ช่วง 7 วัน (ค่าเริ่มต้น) ครอบคลุม และค้นด้วยรหัสชนิด void ได้", "\"Today\" excludes yesterday; 7 days (the default) covers it, and search matches the event code void.", "「今天」不含昨天；7 天（默认）可覆盖，且可按事件代码 void 搜索。"],
    },
    {
      q: ["เลือกช่วง \"ทั้งหมด\" แล้วหารายการเก่าของเดือนก่อนไม่เจอ ทั้งที่มั่นใจว่ามี ควรทำอย่างไร", "With range \"All\" you can't find an old entry from last month you're sure exists. What should you do?", "选「全部」后找不到上月某条确定存在的记录，应怎么办？"],
      choices: [
        ["รีเฟรชหลายครั้ง", "Refresh several times", "多次刷新"],
        ["ย่อช่วงเวลา หรือพิมพ์เลขเอกสาร/ชื่อพนักงานค้นหาให้แคบลง เพราะตารางแสดงสูงสุด 500 แถว", "Narrow the range or search by doc number/staff, since the table shows at most 500 rows", "缩小范围或按单号/员工搜索，因为表格最多显示 500 行"],
        ["ข้อมูลเกิน 30 วันถูกลบแล้ว", "Data older than 30 days is deleted", "超过 30 天的数据已删除"],
        ["ต้องขอสิทธิ์เพิ่ม", "You need more permissions", "需申请更多权限"],
      ],
      answer: 1,
      explain: ["ตารางแสดงสูงสุด 500 แถวล่าสุด รายการเก่ากว่านั้นต้องกรองให้แคบลงจึงจะขึ้นมา", "The table shows the latest 500 rows; older entries appear once you filter more narrowly.", "表格只显示最新 500 行，需缩小筛选才能看到更早的记录。"],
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
    {
      type: "order",
      q: ["ฝ่ายบัญชีขอรายการ \"ปรับสต๊อก\" ของ 30 วันล่าสุดเป็นไฟล์ Excel เรียงขั้นตอนให้ถูก", "Accounting wants the last 30 days of stock adjustments as a spreadsheet. Put the steps in order.", "财务要最近 30 天的库存调整记录表格，请排列步骤。"],
      items: [
        ["เลือกขอบเขต \"สต๊อก\"", "Choose the \"Stock\" scope", "选择「库存」范围"],
        ["เลือกช่วง 30 วัน", "Choose 30 days", "选择 30 天"],
        ["พิมพ์ adjustment ในช่องค้นหา", "Type adjustment in search", "在搜索框输入 adjustment"],
        ["กดบางแถวเพื่อตรวจรายละเอียดว่าถูกชุด", "Open a few rows to check they're the right ones", "展开几行确认无误"],
        ["กดส่งออก CSV", "Click Export CSV", "点导出 CSV"],
      ],
      explain: ["CSV ส่งออกเฉพาะรายการที่กรองอยู่ จึงต้องตั้งขอบเขต ช่วง และคำค้นให้ครบก่อนกดส่งออก", "CSV exports only the filtered rows, so set scope, range and search before exporting.", "CSV 只导出当前筛选的记录，导出前先设好范围、期间和关键词。"],
    },
    {
      q: ["ทุกเช้าคุณตั้ง \"สต๊อก · วันนี้ · void\" ซ้ำทุกวัน มีวิธีไหนประหยัดเวลา", "Every morning you set \"Stock · Today · void\" again. How can you save time?", "每天早上都重复设置「库存 · 今天 · void」，如何省时？"],
      choices: [
        ["จดไว้ในกระดาษ", "Write it on paper", "记在纸上"],
        ["เปิดแท็บเบราว์เซอร์ค้างไว้ทั้งคืน", "Leave the browser tab open overnight", "整夜保持浏览器标签打开"],
        ["ส่งออก PDF ทุกวัน", "Export a PDF daily", "每天导出 PDF"],
        ["บันทึกเป็นมุมมอง แล้วกดเรียกกลับได้ทันที", "Save it as a view and recall it in one click", "保存为视图，一键调用"],
      ],
      answer: 3,
      explain: ["มุมมองจำคำค้น ช่วง และขอบเขตไว้ให้ เปิดครั้งหน้ากดเดียวก็กลับมาแบบเดิม", "A saved view remembers search, range and scope so it's one click next time.", "视图会记住搜索、范围和类型，下次一键恢复。"],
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
    {
      q: ["SKU หนึ่งขึ้นสถานะ \"ยังไม่พบใน OW\" ทั้งที่รู้ว่ามีของอยู่ในคลังจริง สาเหตุที่น่าเป็นและควรทำอะไร", "A SKU shows \"Not in OW\" though you know the stock is physically there. Likely cause and next step?", "某 SKU 显示「未在 OW」，但你确定仓库有货。可能原因与下一步？"],
      choices: [
        ["OW ปิดปรับปรุงถาวร ไม่ต้องสนใจ", "OW is permanently down — ignore it", "OW 永久维护，不用理会"],
        ["ต้องลบสินค้านี้ออกจาก POS", "Delete the product from POS", "须从 POS 删除此商品"],
        ["SKU ในระบบเราสะกดไม่ตรงกับ OW หรือยังไม่ได้สร้างที่ OW — ใช้แท็บ \"ตรวจ SKU รายตัว\" ตรวจ แล้วแจ้งแก้ให้ตรง", "Our SKU is spelled differently from OW or not created there — check it in \"SKU lookup\" and get it aligned", "我方 SKU 与 OW 拼写不一致或 OW 尚未创建 — 用「单个 SKU 查询」核对并修正"],
        ["กดซิงค์ซ้ำ 10 ครั้ง", "Press Sync ten more times", "再按 10 次同步"],
      ],
      answer: 2,
      explain: ["การจับคู่ใช้ SKU — สะกดต่างกันหรือยังไม่มีที่ OW ก็จับคู่ไม่ได้ การกดซิงค์ซ้ำไม่ช่วย", "Matching uses the SKU — a spelling difference or a missing OW item can't match, and re-syncing won't help.", "匹配依据 SKU — 拼写不同或 OW 无此商品就无法匹配，重复同步无用。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนเทียบยอดสต๊อกของสาขากับคลังกลาง OW", "Put the steps for comparing a branch's stock with OW in order.", "请排列门店库存与 OW 对比的步骤。"],
      items: [
        ["ตรวจว่าสถานะเป็น \"เชื่อมต่อแล้ว (สด)\"", "Check the status shows \"Connected (live)\"", "确认状态为「已连接（实时）」"],
        ["เลือกคลัง OW ที่ผูกกับสาขาแล้ว", "Pick an OW warehouse already linked to the branch", "选择已与门店绑定的 OW 仓"],
        ["กดซิงค์เพื่อดึงยอดล่าสุด", "Press Sync for the latest figures", "点同步获取最新数据"],
        ["ค้นหา/กรอง SKU ที่สนใจ", "Search/filter the SKUs you care about", "搜索/筛选关注的 SKU"],
        ["อ่านสต๊อกเรา vs OW และดูแท็บ \"ตรวจความตรงกัน\" ประกอบก่อนสรุป", "Read ours vs OW and check \"Reconciliation\" before concluding", "对比我方与 OW 库存，并参考「核对」标签后再下结论"],
      ],
      explain: ["คลังต้องผูกสาขาก่อนจึงเทียบได้ และยอดไม่ตรงอาจเป็นบิลที่ JST ยังไม่ยืนยัน จึงต้องดูการตรวจความตรงกันประกอบ", "The warehouse must be linked first, and a gap may be bills JST hasn't confirmed — hence checking reconciliation.", "仓须先绑定门店才能对比；差异可能是 JST 未确认的单据，所以要参考核对结果。"],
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
    {
      type: "order",
      q: ["สาขาใหม่เพิ่งเปิด เรียงลำดับตั้งค่าคลังกลางให้บิลขายส่งถึง JST ได้ครบ", "A new branch just opened — order the OW setup so its sales reach JST.", "新门店刚开业 — 请排列让销售单送达 JST 的中央仓设置顺序。"],
      items: [
        ["ผูก \"คลัง OW\" และ \"สาขาขาย OW\" ให้สาขาในแท็บผูกสาขา", "Link the branch's \"OW warehouse\" and \"OW sales branch\" in Branch links", "在门店绑定标签中绑定「OW 仓」和「OW 销售门店」"],
        ["ผูกพนักงานขาย JST (บิลจะส่งชื่อคนขายไปด้วย)", "Link JST salespeople (bills carry the seller's name)", "绑定 JST 销售员（单据会附带销售人）"],
        ["ดูคิวส่งบิลขายให้ขึ้น \"ส่งสำเร็จ\"", "Watch the sales queue reach \"Sent\"", "确认销售推送队列显示「发送成功」"],
        ["กด \"ตรวจตอนนี้\" ในแท็บตรวจความตรงกันเป็นระยะ", "Run \"Check now\" in Reconciliation periodically", "定期在核对标签点「立即核对」"],
      ],
      explain: ["ถ้ายังไม่ผูกสาขาขาย OW บิลจะติด \"ติด (ต้องแก้)\" จึงต้องผูกก่อน แล้วค่อยตามดูคิวและตรวจความตรงกัน", "Without an OW sales branch, bills get \"Stuck (needs fix)\", so link first, then watch the queue and reconcile.", "未绑定 OW 销售门店时单据会「卡住（需处理）」，所以先绑定，再看队列并核对。"],
    },
    {
      q: ["บิลขึ้น \"รอแก้ SN\" พนักงานบอกว่าตอนขายสแกนผิดตัว ก่อนส่ง SN ใหม่ควรทำอะไร", "A bill is \"Waiting for SN fix\" — staff say they scanned the wrong unit. What before sending a new SN?", "单据显示「待修正 SN」— 店员说扫错了机器。发送新 SN 前应做什么？"],
      choices: [
        ["ยกเลิกบิลทันที", "Void the bill right away", "立即作废单据"],
        ["ตรวจ SN บนกล่อง/เครื่องจริงที่ลูกค้ารับไปก่อน แล้วส่ง SN ที่ถูกพร้อมเหตุผล", "Verify the SN on the actual box/unit the customer took, then send the correct SN with a reason", "先核对顾客拿走的实物/包装上的 SN，再发送正确 SN 并填写原因"],
        ["ใส่ SN อะไรก็ได้ให้ผ่านไปก่อน", "Enter any SN to get it through", "随便填一个 SN 先通过"],
        ["รอให้ OW แก้ให้เอง", "Wait for OW to fix it", "等 OW 自行修正"],
      ],
      answer: 1,
      explain: ["OW จะยังไม่ตัดสต๊อก/ไม่เปิดบิล JST จนได้ SN ที่ถูก และเหตุผลที่ใส่ถูกเก็บในประวัติ SN — ต้องตรวจของจริงก่อน", "OW won't deduct stock or open the JST bill until the right SN arrives, and your reason is logged in the SN history — check the real unit first.", "在收到正确 SN 前 OW 不扣库存也不开 JST 单，原因会记入 SN 历史 — 务必先核对实物。"],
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
      q: ["ขั้นตรวจ & นำเข้ามีรายการพร้อมนำเข้า 180 รายการ กด \"เลือกที่พร้อม\" ครั้งเดียวจะเป็นอย่างไร", "Review & import shows 180 ready items. What happens if you press \"Select ready\" once?", "审核导入有 180 条就绪项，点一次「选择就绪项」会怎样？"],
      choices: [
        ["เลือกครบ 180 รายการ", "All 180 are selected", "选中全部 180 条"],
        ["ระบบนำเข้าให้ทันทีโดยไม่ถาม", "They're imported immediately without asking", "立即导入且不确认"],
        ["เลือกได้สูงสุด 50 รายการ — นำเข้าแล้วทำชุดถัดไป", "Up to 50 are selected — import, then do the next batch", "最多选 50 条 — 导入后再处理下一批"],
        ["ปุ่มใช้ไม่ได้ถ้าเกิน 100", "The button fails above 100", "超过 100 条按钮失效"],
      ],
      answer: 2,
      explain: ["\"เลือกที่พร้อม\" เลือกได้ครั้งละไม่เกิน 50 รายการ และการนำเข้ายังต้องยืนยันขอบเขตในหน้าต่างก่อนเสมอ", "\"Select ready\" picks at most 50 at a time, and importing still asks you to confirm the scope.", "「选择就绪项」每次最多 50 条，导入前仍需在弹窗确认范围。"],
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
    {
      type: "order",
      q: ["เรียงขั้นตอนนำสินค้าใหม่จาก OneWarehouse เข้ามาจนขายได้", "Order the steps to bring new products from OneWarehouse in until they can be sold.", "请排列从 OneWarehouse 引入新商品直到可销售的步骤。"],
      items: [
        ["เลือกคลังแล้วสร้างรอบซิงก์ใหม่ (หรือทำรอบเดิมต่อ)", "Pick a warehouse and create a sync run (or resume one)", "选择仓库并新建同步轮次（或继续原轮次）"],
        ["กด \"ทำต่อจนพร้อมตรวจนำเข้า\"", "Press \"Continue until ready for review\"", "点「继续直到可审核导入」"],
        ["ไปขั้น 2 ตรวจทีละรายการ แล้วเลือกที่พร้อม", "In step 2, review items and select the ready ones", "在第 2 步逐项审核并选择就绪项"],
        ["กด \"ตรวจและนำเข้า\" แล้วยืนยันขอบเขต", "Press \"Review & import\" and confirm the scope", "点「审核并导入」并确认范围"],
        ["ขั้น 3 ผูกคลังกับสาขา", "Step 3: link the warehouse to a branch", "第 3 步：绑定仓库与门店"],
        ["ไปหน้าสินค้า ตรวจราคา/หมวด/SN แล้วเปิดขาย", "Go to Products, check price/category/SN and enable", "到商品页核对价格/类别/SN 后上架"],
      ],
      explain: ["สินค้าใหม่ที่นำเข้าถูกสร้างแบบปิดขายเสมอ งานจึงจบที่การตรวจและเปิดขายในหน้าสินค้า", "Imported new products are always created off sale, so the job ends with review and enable on the Products page.", "导入的新商品默认未上架，因此最后要在商品页审核并上架。"],
    },
    {
      q: ["นำเข้าสินค้าใหม่ 20 ตัวสำเร็จ แต่หน้าร้านสแกนขายไม่ได้สักตัว ควรทำอย่างไร", "You imported 20 new products successfully but none can be scanned at the till. What now?", "成功导入 20 个新商品，但门店一个都扫不出来，应怎么办？"],
      choices: [
        ["ไปหน้าสินค้า ตรวจราคา หมวด และ SN แล้วเปิดขาย เพราะสินค้าใหม่ถูกสร้างแบบปิดขาย", "Go to Products, check price, category and SN, then enable — new items are created off sale", "到商品页核对价格、类别和 SN 后上架 — 新商品创建时未上架"],
        ["นำเข้าซ้ำอีกรอบ", "Import them again", "再导入一次"],
        ["กด \"ปรับยอดจาก OW\"", "Press \"Adjust from OW\"", "点「按 OW 调整库存」"],
        ["รอให้ระบบเปิดขายเองพรุ่งนี้", "Wait for the system to enable them tomorrow", "等系统明天自动上架"],
      ],
      answer: 0,
      explain: ["การนำเข้าแคตตาล็อกเป็นข้อมูลสินค้า ไม่เปิดขายและไม่เพิ่มสต๊อก ต้องตรวจแล้วเปิดขายเอง", "Catalog import is product data only — it doesn't enable items or add stock; review and enable them yourself.", "目录导入只是商品资料，不会上架也不增加库存，需自行审核上架。"],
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
      q: ["อีก 10 นาทีจะประชุม หัวหน้าอยากได้ยอด Lark ของเดือนนี้ล่าสุดตอนนี้เลย ควรทำอย่างไร", "A meeting starts in 10 minutes and your boss wants this month's Lark sales up to now. What do you do?", "10 分钟后开会，上级要本月最新的 Lark 销售数据，应怎么做？"],
      choices: [
        ["รอรอบอัตโนมัติพรุ่งนี้เช้า", "Wait for tomorrow morning's run", "等明早的自动同步"],
        ["กด \"ดึงย้อนหลัง\" ทั้งปี", "Run a full-year backfill", "回填整年数据"],
        ["ตั้งวันเริ่มใช้ POS ใหม่", "Reset the POS go-live date", "重设 POS 启用日期"],
        ["กด \"ดึงเดือนนี้ใหม่\" (ปกติเดือนนี้ก็อัปเดตเองทุก 15 นาทีอยู่แล้ว)", "Press \"Re-fetch this month\" (it also auto-updates every 15 minutes)", "点「重新拉取本月」（本月本就每 15 分钟自动更新）"],
      ],
      answer: 3,
      explain: ["\"ดึงเดือนนี้ใหม่\" ใช้เมื่ออยากได้ตัวเลขล่าสุดทันที ไม่ต้องดึงย้อนหลังทั้งปีซึ่งนานและต้องเปิดหน้าค้าง", "\"Re-fetch this month\" gets the latest numbers now — no need for a slow full backfill that requires keeping the page open.", "「重新拉取本月」可立即获取最新数据，无需耗时且须保持页面打开的整年回填。"],
    },
    {
      q: ["สาขาหนึ่งเริ่มขายด้วย POS ตั้งแต่ 1 ธ.ค. แต่ยอด ธ.ค. ของสาขาในหน้ายอดขายสูงเกือบเท่าตัว สาเหตุน่าจะเป็น", "A branch switched to POS on 1 Dec, but its December sales look almost doubled. Likely cause?", "某门店 12 月 1 日起用 POS，但其 12 月销售额几乎翻倍，可能原因？"],
      choices: [
        ["ลูกค้าเยอะขึ้นจริง", "Genuinely more customers", "顾客确实变多"],
        ["ยังไม่ได้ตั้ง \"วันเริ่มใช้ POS\" ของสาขา ช่วงที่ใช้สองระบบคู่กันจึงนับยอดซ้ำ", "The branch's \"POS go-live date\" isn't set, so overlapping sales are counted twice", "未设置门店「POS 启用日期」，两套系统并用期间重复计算"],
        ["ราคาสินค้าเพิ่มขึ้น", "Prices went up", "商品涨价"],
        ["Lark ดึงข้อมูลไม่สำเร็จ", "Lark sync failed", "Lark 同步失败"],
      ],
      answer: 1,
      explain: ["ตั้งวันเริ่มใช้ POS แล้ว ตั้งแต่วันนั้นหน้ายอดขายนับจาก POS และไม่นับ Lark ของสาขานั้น (ข้อมูล Lark ยังเก็บไว้ครบ)", "Once the go-live date is set, sales from that day count from POS only, not Lark (Lark data is kept).", "设定启用日期后，自该日起只计 POS，不计该店 Lark（Lark 数据仍保留）。"],
    },
    {
      type: "order",
      q: ["สาขาย้ายจาก Lark มาใช้ POS แล้ว เรียงงานในหน้ายอดขายระบบเดิมให้ยอดถูกต้อง", "A branch moved from Lark to POS. Order the tasks on the legacy-sales page so figures are right.", "门店已从 Lark 迁移到 POS，请排列旧系统销售页的任务以确保数据正确。"],
      items: [
        ["ดึงย้อนหลังเดือนที่ต้องการ (เปิดหน้าค้างไว้จนเสร็จ)", "Backfill the months you need (keep the page open)", "回填所需月份（保持页面打开直至完成）"],
        ["จับคู่ร้านในระบบเดิม → สาขา ให้ครบ", "Map every legacy shop → branch", "将旧系统店铺全部对应到门店"],
        ["จับคู่พนักงานขายที่ยังไม่จับคู่", "Match unmatched salespeople", "匹配尚未对应的销售员"],
        ["ตั้งวันเริ่มใช้ POS ของสาขาที่ย้ายแล้ว", "Set the go-live date for the migrated branch", "设置已迁移门店的 POS 启用日期"],
      ],
      explain: ["มีข้อมูลก่อน จึงจับคู่ร้าน/พนักงานได้ แล้วตั้งวันเริ่มใช้ POS เพื่อกันยอดซ้ำ", "Data first, then mapping shops/people, then the go-live date to prevent double counting.", "先有数据才能对应店铺/人员，最后设启用日期防止重复计算。"],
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
    {
      q: ["พนักงานแก้ชื่อแบรนด์ของ SKU หนึ่งใน POS เอง วันรุ่งขึ้นกลับเป็นค่าเดิม เพราะอะไร และควรทำอย่างไร", "Someone fixed a SKU's brand in POS, but the next day it reverted. Why, and what should be done?", "有人在 POS 里改了某 SKU 的品牌，第二天又变回原值。为什么？应怎么做？"],
      choices: [
        ["มีคนแก้ทับ ต้องล็อกสินค้า", "Someone overwrote it — lock the product", "有人覆盖了 — 需锁定商品"],
        ["เป็นบั๊ก ให้แก้ซ้ำทุกวัน", "It's a bug — fix it again daily", "是 bug — 每天重改"],
        ["รอบดึงจาก Dataverse ดึงค่าต้นทางกลับมา — คัดลอกรายการส่งทีม Dataverse ให้แก้ใน MDM", "The Dataverse sync pulled the source value back — send the item to the Dataverse team to fix in MDM", "Dataverse 同步拉回了源头值 — 将该项发给 Dataverse 团队在 MDM 中修正"],
        ["ต้องลบ SKU แล้วสร้างใหม่", "Delete and recreate the SKU", "删除后重建 SKU"],
      ],
      answer: 2,
      explain: ["ข้อมูลจาก Dataverse อ่านอย่างเดียว ระบบดึงเองทุก 6 ชั่วโมง ต้องแก้ที่ต้นทางเท่านั้น", "Dataverse data is read-only and re-synced every 6 hours, so fixes must be made at the source.", "Dataverse 数据只读且每 6 小时同步，只能在源头修正。"],
    },
    {
      type: "order",
      q: ["เรียงขั้นตอนเคลียร์รายการ \"ต้องแก้ที่ต้นทาง\" ให้ถูกต้อง", "Order the steps for clearing the \"Fix at source\" list.", "请排列清理「需在源头修正」列表的步骤。"],
      items: [
        ["เปิดแท็บ \"แคตตาล็อก & แบรนด์\"", "Open the \"Catalog & brands\" tab", "打开「目录与品牌」标签"],
        ["ในกล่อง \"ต้องแก้ที่ต้นทาง\" กดไอคอนคัดลอกรายการ", "Copy the list from the \"Fix at source\" box", "在「需在源头修正」框中复制列表"],
        ["ส่งให้ทีม Dataverse/JST แมปใน MDM", "Send it to the Dataverse/JST team to map in MDM", "发给 Dataverse/JST 团队在 MDM 中映射"],
        ["เมื่อทีมแจ้งว่า publish เสร็จ กด \"ดึงใหม่ทั้งหมด\" 1 ครั้ง", "When they confirm publish, press \"Re-sync all\" once", "对方确认发布后点一次「全部重新拉取」"],
        ["ตรวจว่ารายการหายไปจากกล่อง", "Check the items left the box", "确认条目已从框中消失"],
      ],
      explain: ["แก้ใน POS เองไม่ได้ผล ต้องให้ต้นทางแก้แล้ว publish จากนั้นดึงใหม่ครั้งเดียวพอ", "Editing in POS doesn't stick — the source must fix and publish, then one re-sync is enough.", "在 POS 中修改无效 — 须源头修正并发布，然后重新拉取一次即可。"],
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
      q: ["กล่อง \"คลังกลาง Dataverse\" เป็นสีเหลือง ข้อความบอกว่าแคตตาล็อกดึงล่าสุด 14 ชม.ที่แล้ว หมายความว่าอะไร ควรทำอะไร", "The \"Dataverse catalog\" box is yellow and says the catalog was last pulled 14 h ago. What does it mean and what next?", "「Dataverse 目录」格为黄色，显示目录最近一次拉取在 14 小时前。代表什么？下一步？"],
      choices: [
        ["ปกติ ไม่ต้องทำอะไร", "Normal — do nothing", "正常，无需处理"],
        ["ราคาหน้าร้านผิดทั้งหมด", "All till prices are wrong", "门店价格全部错误"],
        ["ต้องล้างข้อมูลในเครื่อง", "Clear local data", "须清除本机数据"],
        ["ไม่ได้แคตตาล็อกใหม่เกิน 12 ชม. (ปกติทุก 6 ชม.) — ดูประวัติว่ารอบหลัง ๆ ล้มเหลวเพราะอะไร แล้วลองกดดึงตอนนี้", "No fresh catalog for over 12 h (normally every 6 h) — check why recent runs failed, then try Sync now", "超过 12 小时未获取新目录（通常每 6 小时）— 查看近期失败原因，再试立即同步"],
      ],
      answer: 3,
      explain: ["เหลือง = ไม่ได้แคตตาล็อกใหม่เกิน 12 ชั่วโมง แดง = รอบล่าสุดล้มเหลว ประวัติด้านล่างบอกสาเหตุเป็นภาษาคน", "Yellow = no new catalog for 12+ hours; red = last run failed. The history below explains why in plain language.", "黄 = 超 12 小时无新目录；红 = 最近一次失败。下方历史以通俗语言说明原因。"],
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
    {
      q: ["ตั้งราคาล่วงหน้าให้เริ่ม 00:00 วันนี้ ตอนสายแผนผังขึ้นแดง \"⚠ เลยเวลาแล้ว 3\" หน้าร้านตอนนี้ขายราคาอะไร", "Scheduled prices were due at 00:00 today; by mid-morning the map shows red \"⚠ 3 overdue\". Which price is the till using?", "预设价格应于今天 00:00 生效，上午流程图显示红色「⚠ 逾期 3」。门店现在用什么价格？"],
      choices: [
        ["ราคาเก่า จนกว่าจะแก้", "The old price until fixed", "修复前仍用旧价"],
        ["ราคาใหม่ถูกต้อง เพราะตัวคิดราคาใช้ราคาใหม่ทันทีเมื่อถึงเวลา — แต่ควรแจ้งผู้ดูแลตรวจงานเบื้องหลังที่เขียนลงราคาหลัก", "The new price — the engine applies it when due — but ask the admin to check the background job that writes the list price", "新价 — 价格引擎到时即生效 — 但应通知管理员检查写入标价的后台任务"],
        ["ราคา 0", "A price of 0", "价格为 0"],
        ["หน้าร้านขายไม่ได้", "The till can't sell", "门店无法销售"],
      ],
      answer: 1,
      explain: ["\"เลยเวลาแล้ว\" แปลว่าตัวเปลี่ยนอัตโนมัติ (ทุก 1 นาที) อาจไม่ได้รัน แต่หน้าร้านยังใช้ราคาใหม่ถูกต้อง", "\"Overdue\" means the every-minute job may be stopped, but the till still uses the new price correctly.", "「逾期」表示每分钟的自动任务可能未运行，但门店仍正确使用新价。"],
    },
    {
      q: ["กล่องราคาโปรเป็นสีเหลือง: \"⚠ มีกฎกำลังใช้แต่ไม่มีสินค้าได้ราคาโปร\" ควรตรวจอะไรก่อน", "The promo box is yellow: \"⚠ Live rules but no product gets them\". What should you check first?", "促销格为黄色：「⚠ 规则生效但无商品适用」。应先检查什么？"],
      choices: [
        ["SKU/หมวด/แบรนด์ และสาขาในกฎ ว่าตรงกับสินค้าที่มีราคาจริงไหม", "The rule's SKU/category/brand and branches — do they match real priced products?", "规则的 SKU/类别/品牌和门店是否匹配真实已定价商品"],
        ["เปลี่ยนภาษาเป็นอังกฤษ", "Switch the language to English", "把语言切换为英文"],
        ["ลบกฎทั้งหมด", "Delete all rules", "删除所有规则"],
        ["ล้างข้อมูลในเครื่องทุกสาขา", "Clear local data at every branch", "清除所有门店的本机数据"],
      ],
      answer: 0,
      explain: ["กฎเปิดอยู่แต่ไม่ตรงสินค้าใดเลย มักเพราะเลือก SKU/หมวด/แบรนด์หรือสาขาผิด หรือสินค้าราคาหลักเป็น 0 ซึ่งกฎโปรคิดไม่ได้", "The rule is on but matches nothing — usually a wrong SKU/category/brand or branch, or a list price of 0 that promos can't apply to.", "规则开启却无匹配 — 常因 SKU/类别/品牌或门店选错，或标价为 0 导致促销无法计算。"],
    },
    {
      type: "order",
      q: ["มีคนแจ้งว่า \"ราคาไม่อัปเดต\" เรียงขั้นตอนไล่ปัญหาในหน้าสถานะการเชื่อมต่อ", "Someone reports \"prices aren't updating\". Order the troubleshooting steps on the status page.", "有人反映「价格未更新」，请排列在连接状态页的排查步骤。"],
      items: [
        ["ดูป้ายหัวแผนผังว่ามีจุดแดง/เหลืองไหม", "Check the map header badge for red/yellow", "查看流程图标题徽标是否有红/黄"],
        ["หากล่องที่แดง/เหลือง แล้วอ่านบรรทัด ⚠", "Find the red/yellow box and read its ⚠ line", "找到红/黄格并阅读其 ⚠ 行"],
        ["ถ้าเกี่ยวกับการดึงข้อมูล ดูประวัติและสาเหตุที่ล้มเหลว", "If it's a sync issue, read the history and failure reason", "若属同步问题，查看历史与失败原因"],
        ["แก้ปัญหา (หรือแจ้งผู้ดูแล) แล้วกดรีเฟรชสถานะ", "Fix it (or tell the admin), then refresh the status", "修复（或通知管理员）后刷新状态"],
      ],
      explain: ["อ่านจากภาพรวมลงไปหาจุดที่ติด แล้วรีเฟรชเพื่อยืนยันว่าไฟกลับเป็นเขียว (สถานะจำไว้ราว 60 วินาที)", "Go from the overview down to the stuck point, then refresh to confirm it's green (status is cached ~60 s).", "从总览定位到卡点，修复后刷新确认变绿（状态缓存约 60 秒）。"],
    },
  ],
};
