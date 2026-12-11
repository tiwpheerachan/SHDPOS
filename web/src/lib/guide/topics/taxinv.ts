import type { GuideTopic } from "../types";

// คำขอใบกำกับภาษี (0168) — หน้าร้านรับคำขอ (taxinv-request) · หลังบ้าน/ฝ่ายบัญชีจัดการคิว (taxinv-queue)
//   อ้างอิงโค้ด: src/components/tax-request.tsx · src/app/admin/tax-requests/page.tsx · src/lib/tax-request.ts
export const TAXINV: GuideTopic[] = [
  {
    id: "taxinv-request",
    group: "pos",
    title: ["รับคำขอใบกำกับภาษีจากลูกค้า", "Take a tax invoice request", "受理客户税票申请"],
    summary: ["เลือกบิล กรอกข้อมูลผู้ขอ ส่งให้ฝ่ายบัญชีออกใบภายใน 15 วันทำการ", "Pick the bill, fill in the recipient, send to accounting (delivered within 15 business days)", "选择账单、填写开票信息，提交会计（15个工作日内寄出）"],
    pages: ["/pos/orders", "/pos/sell"],
    start: "/pos/orders",
    minutes: 3,
    perm: "taxinv.request",
    steps: [
      {
        title: ["ใบกำกับภาษีออกโดยฝ่ายบัญชี", "Accounting issues the invoice", "税票由会计开具"],
        body: ["หน้าร้านแค่ “รับคำขอ” — ฝ่ายบัญชีออกใบกำกับจริงในระบบบัญชี แล้วส่งให้ลูกค้าทางอีเมล", "The store only takes the request — accounting issues the real invoice in its own system and emails it to the customer.", "门店只负责受理申请 — 会计在其系统开具正式税票并邮件寄给客户。"],
        tip: ["ลูกค้าต้องขอภายใน 7 วันนับวันสั่งซื้อเป็นวันแรก (รวมเสาร์–อาทิตย์) · ส่งเอกสารภายใน 15 วันทำการหลังวันสั่งซื้อ", "Customers must ask within 7 days counting the order date as day 1 (weekends included) · delivery within 15 business days of the order date.", "客户须在下单日起7天内申请（下单日为第1天，含周末）· 下单后15个工作日内寄出。"],
      },
      {
        target: "taxinv-orders-btn",
        title: ["เปิดฟอร์มขอใบกำกับ", "Open the request form", "打开申请表"],
        body: ["หน้ารายการบิล กด “ขอใบกำกับภาษี” แล้วค้นบิลด้วยเลขบิล เบอร์โทร วันที่ หรือ SN", "On the orders page press “Tax invoice request”, then search the bill by number, phone, date or SN.", "在订单页点「申请税票」，按单号、电话、日期或SN搜索账单。"],
        tip: ["เปิดจากลิ้นชักบิล หรือหน้าจอหลังชำระเงิน ก็ได้ — ระบบเลือกบิลให้เลย", "You can also start from the bill drawer or the screen right after payment — the bill is picked for you.", "也可从账单抽屉或付款后页面打开 — 自动选好账单。"],
      },
      {
        target: "taxinv-search",
        open: ["taxinv-orders-btn"],
        title: ["เลือกบิล", "Pick the bill", "选择账单"],
        body: ["ค่าเริ่มต้นแสดงบิล 14 วันล่าสุด บิลที่ขอแล้วมีป้ายสถานะ กดบิลเพื่อกรอกข้อมูล", "By default it lists the last 14 days; bills already requested show a status badge. Tap a bill to fill in details.", "默认显示近14天账单，已申请的有状态标签。点击账单填写信息。"],
      },
      {
        title: ["กรอกข้อมูลผู้ขอ", "Fill in the recipient", "填写开票信息"],
        body: ["บุคคล/นิติบุคคล · ชื่อ · เลขผู้เสียภาษี 13 หลัก (ระบบตรวจหลักตรวจสอบ) · สำนักงานใหญ่/สาขาที่ · ที่อยู่แยกช่อง · อีเมล (จำเป็น ใช้ส่งใบ) · เบอร์โทร", "Individual/company · name · 13-digit tax ID (checksum verified) · head office/branch no. · structured address · email (required, for delivery) · phone.", "个人/法人 · 名称 · 13位税号（校验位检查）· 总部/分支 · 分栏地址 · 邮箱（必填）· 电话。"],
        tip: ["ถ้าบิลผูกลูกค้าที่เคยให้ข้อมูลภาษี ระบบเติมให้ และติ๊ก “บันทึกไว้ที่โปรไฟล์ลูกค้า” เพื่อใช้ครั้งหน้า", "If the bill's customer has saved tax info it is prefilled; tick “Save to customer profile” for next time.", "若账单客户已有税务信息会自动填入；勾选「保存到客户档案」下次可用。"],
      },
      {
        title: ["วันสั่งซื้อและกำหนดเวลา", "Order date and deadlines", "下单日期与期限"],
        body: ["วันสั่งซื้อ ร้านค้า แพลตฟอร์ม เติมจากบิล (แก้ได้ · วันที่แบบ วว/ดด/ปปปป ค.ศ.) ระบบบอกเส้นตาย 7 วัน และวันที่ต้องส่งใบ (15 วันทำการ)", "Order date, store and platform come from the bill (editable · dates as dd/mm/yyyy). It shows the 7-day deadline and the 15-business-day due date.", "下单日期、店铺、平台取自账单（可改·日/月/年 公历），并显示7天截止与15个工作日寄出日期。"],
        tip: ["2 วันสุดท้ายขึ้นสีเหลือง · เกินกำหนดขึ้นสีแดง ต้องใส่เหตุผล (หรือส่งไม่ได้ ถ้าหลังบ้านตั้งให้บล็อก)", "Last 2 days turn amber · past the window turns red and needs a reason (or is blocked if the back office set that policy).", "最后2天显示黄色·超期显示红色，需填写原因（若后台设为禁止则不能提交）。"],
      },
      {
        title: ["ส่งคำขอ / แก้คำขอ", "Submit or correct", "提交或更正"],
        body: ["กด “แจ้งขอใบกำกับภาษี” — บิลละ 1 คำขอ ถ้าส่งซ้ำคือแก้คำขอเดิมและเก็บประวัติ บิลจะมีป้าย “ขอใบกำกับแล้ว” และ “ออกใบกำกับแล้ว” เมื่อฝ่ายบัญชีบันทึก", "Press “Submit request” — one request per bill; submitting again corrects it with history kept. The bill shows “Tax invoice requested”, then “Issued” once accounting records it.", "点「提交申请」— 每张账单一个申请，再次提交即更正并保留历史。账单显示「已申请税票」，会计登记后显示「已开具」。"],
      },
    ],
  },
  {
    id: "taxinv-queue",
    group: "sales",
    title: ["คิวคำขอใบกำกับภาษี (ฝ่ายบัญชี)", "Tax invoice request queue (accounting)", "税票申请队列（会计）"],
    summary: ["ติดตามคำขอ บันทึกเลขที่ใบที่ออก แนบ PDF ยกเลิกพร้อมเหตุผล และดูแลวันหยุด", "Track requests, record issued numbers, attach PDFs, cancel with reasons and maintain holidays", "跟踪申请、登记税票号、附加PDF、带原因取消并维护节假日"],
    pages: ["/admin/tax-requests"],
    start: "/admin/tax-requests",
    minutes: 4,
    perm: "taxinv.manage",
    steps: [
      {
        target: "taxinv-kpis",
        title: ["ภาพรวมคิว", "Queue at a glance", "队列概览"],
        body: ["ใหม่ · กำลังดำเนินการ · ใกล้ครบ 15 วันทำการ · เกินกำหนด · ออกแล้ว — กดกล่องเพื่อกรอง", "New · In progress · Near the 15-day SLA · Overdue · Issued — tap a tile to filter.", "新·处理中·临近15个工作日·逾期·已开具 — 点卡片筛选。"],
        tip: ["คำขอใหม่แจ้งเตือนผู้มีสิทธิ์จัดการคิว และเตือนซ้ำก่อนครบกำหนด 2 วัน ในกล่องแจ้งเตือนงาน", "New requests notify queue managers, with a reminder 2 days before the due date in work notifications.", "新申请会通知队列管理员，并在到期前2天在工作通知中提醒。"],
      },
      {
        target: "taxinv-queue",
        title: ["ตารางคำขอ", "Request table", "申请表格"],
        body: ["ดูสถานะ กำหนดส่ง บิล ชื่อ เลขผู้เสียภาษี วันสั่งซื้อ วันที่ขอ ร้านค้า แพลตฟอร์ม ผู้รับคำขอ · กดแถวเพื่อเปิดรายละเอียด", "See status, due state, bill, name, tax ID, order/request dates, store, platform, requester · click a row for details.", "查看状态、期限、账单、名称、税号、下单/申请日期、店铺、平台、受理人 · 点行查看详情。"],
        tip: ["ข้อมูลส่วนบุคคลถูกซ่อนตามสิทธิ์ข้อมูลลูกค้าของแต่ละคน", "Personal data is masked according to each person's customer-data access.", "个人信息按各人客户数据权限隐藏。"],
      },
      {
        title: ["บันทึกใบที่ออกแล้ว", "Record the issued invoice", "登记已开具税票"],
        body: ["ในรายละเอียด: “เริ่มดำเนินการ” → ออกใบในระบบบัญชี → กรอกเลขที่ใบ วันที่ออก อีเมลที่ส่ง → “บันทึกออกแล้ว/ส่งแล้ว” แล้วแนบ PDF", "In details: “Mark in progress” → issue in the accounting system → enter invoice no., issue date, sent-to email → “Mark issued / sent”, then attach the PDF.", "详情中：「开始处理」→ 在会计系统开具 → 填写税票号、开具日期、寄送邮箱 →「登记已开具/寄出」，再附加PDF。"],
        tip: ["ปุ่มคัดลอก/ส่งออก Excel จัดข้อมูลตามแบบฟอร์มบัญชีให้วางต่อได้ทันที · ยกเลิกต้องใส่เหตุผล และทุกการเปลี่ยนมีประวัติ", "Copy / Excel export formats data for the accounting form · cancelling needs a reason and every change is in history.", "复制/导出Excel按会计表格格式 · 取消需填写原因，所有变更有历史记录。"],
      },
      {
        target: "taxinv-export",
        title: ["ส่งออก Excel", "Export to Excel", "导出 Excel"],
        body: ["ส่งออกคำขอที่กรองอยู่เป็นไฟล์ Excel ตามหัวข้อแบบฟอร์มขอใบกำกับ", "Export the filtered requests to Excel using the request-form headings.", "按申请表格标题将筛选结果导出为Excel。"],
      },
      {
        title: ["วันหยุดและนโยบาย", "Holidays and policy", "节假日与政策"],
        body: ["แท็บ “วันหยุด” เพิ่ม/ลบวันหยุดนักขัตฤกษ์ที่ไม่นับเป็นวันทำการ · แท็บ “ตั้งค่า” เลือกว่าคำขอเกิน 7 วัน ให้เตือน+ติดธง หรือไม่รับ", "“Holidays” tab adds/removes public holidays (not business days) · “Settings” chooses whether late requests are warned+flagged or blocked.", "「节假日」标签增删法定假日（不计工作日）·「设置」选择超7天申请为提醒+标记或禁止。"],
      },
    ],
  },
];
