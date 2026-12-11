import type { QuizBank } from "./types";

// ข้อสอบ: คำขอใบกำกับภาษี (หน้าร้าน + คิวฝ่ายบัญชี)
export const BANK: QuizBank = {
  "taxinv-request": [
    { q: ["ลูกค้าซื้อวันที่ 1 ธ.ค. ขอใบกำกับได้ถึงวันไหน", "A customer bought on 1 Dec. Until when can they request a tax invoice?", "客户12月1日购买，最晚何时可申请税票？"],
      choices: [["5 ธ.ค.", "5 Dec", "12月5日"], ["7 ธ.ค.", "7 Dec", "12月7日"], ["8 ธ.ค.", "8 Dec", "12月8日"], ["15 วันทำการ", "15 business days", "15个工作日"]],
      answer: 1, explain: ["นับวันสั่งซื้อเป็นวันแรก รวมเสาร์–อาทิตย์ 7 วัน = 1–7 ธ.ค.", "Order date is day 1, weekends included: 1–7 Dec.", "下单日为第1天，含周末：12月1–7日。"] },
    { q: ["ใครเป็นผู้ออกใบกำกับภาษีจริง", "Who issues the actual tax invoice?", "谁开具正式税票？"],
      choices: [["พนักงานหน้าร้าน", "Store staff", "门店员工"], ["ฝ่ายบัญชีในระบบบัญชี", "Accounting, in its own system", "会计在其系统中"], ["ลูกค้าออกเอง", "The customer", "客户自己"], ["ระบบ POS อัตโนมัติ", "POS automatically", "POS自动"]],
      answer: 1, explain: ["หน้าร้านรับคำขอ ฝ่ายบัญชีออกใบนอกระบบ แล้วบันทึกเลขที่กลับมา", "The store takes the request; accounting issues it externally and records the number.", "门店受理，会计在外部开具后登记号码。"] },
    { q: ["ช่องไหนจำเป็นเพราะใช้ส่งใบกำกับให้ลูกค้า", "Which field is required because it is used to deliver the invoice?", "哪个字段必填，因为用于寄送税票？"],
      choices: [["เบอร์โทร", "Phone", "电话"], ["อีเมล", "Email", "邮箱"], ["หมายเหตุ", "Note", "备注"], ["ตำบล", "Subdistrict", "分区"]],
      answer: 1, explain: ["ใบกำกับจัดส่งทางอีเมล จึงต้องกรอกอีเมลที่ถูกต้อง", "Invoices are emailed, so a valid email is required.", "税票通过邮件寄送，需有效邮箱。"] },
    { q: ["บิลนี้มีคำขออยู่แล้ว แต่ลูกค้าแจ้งที่อยู่ผิด ต้องทำอย่างไร", "The bill already has a request but the address was wrong. What do you do?", "账单已有申请但地址填错，怎么办？"],
      choices: [["สร้างบิลใหม่", "Create a new bill", "新建账单"], ["เปิดฟอร์มของบิลเดิม แก้แล้วบันทึก (ระบบเก็บประวัติ)", "Open the same bill's form, fix and save (history kept)", "打开原账单表单修改保存（保留历史）"], ["ยกเลิกบิล", "Void the bill", "作废账单"], ["ไม่ต้องทำอะไร", "Do nothing", "无需处理"]],
      answer: 1, explain: ["บิลละ 1 คำขอ ส่งซ้ำ = แก้คำขอเดิม พร้อมประวัติการแก้", "One request per bill; resubmitting corrects it with history.", "每张账单一个申请，再次提交即更正并保留历史。"] },
    { type: "order", q: ["เรียงขั้นตอนรับคำขอใบกำกับภาษี", "Order the steps to take a tax invoice request", "排列受理税票申请的步骤"],
      items: [["ค้นและเลือกบิล", "Find and pick the bill", "查找并选择账单"], ["กรอกชื่อ เลขผู้เสียภาษี ที่อยู่", "Enter name, tax ID, address", "填写名称、税号、地址"], ["กรอกอีเมลสำหรับส่งใบ", "Enter the delivery email", "填写寄送邮箱"], ["ตรวจวันสั่งซื้อและกำหนดเวลา", "Check order date and deadlines", "核对下单日期与期限"], ["กดแจ้งขอใบกำกับภาษี", "Press Submit request", "点提交申请"]],
      explain: ["เลือกบิล → ข้อมูลผู้ขอ → อีเมล → ตรวจกำหนด → ส่ง", "Bill → recipient → email → deadlines → submit", "账单 → 开票信息 → 邮箱 → 期限 → 提交"] },
  ],
  "taxinv-queue": [
    { q: ["กำหนดส่งใบกำกับนับอย่างไร", "How is the invoice due date counted?", "税票寄出期限如何计算？"],
      choices: [["15 วันปฏิทิน", "15 calendar days", "15个自然日"], ["15 วันทำการหลังวันสั่งซื้อ ไม่นับ ส-อา และวันหยุดนักขัตฤกษ์", "15 business days after the order date, excluding weekends and public holidays", "下单后15个工作日，不含周末与法定假日"], ["7 วันรวมเสาร์–อาทิตย์", "7 days including weekends", "含周末7天"], ["นับจากวันที่ขอ", "From the request date", "从申请日起算"]],
      answer: 1, explain: ["ใช้วันหยุดในแท็บ “วันหยุด” คิดด้วย", "Holidays from the Holidays tab are excluded.", "会排除「节假日」标签中的假日。"] },
    { q: ["ยกเลิกคำขอต้องมีอะไร", "What is required to cancel a request?", "取消申请需要什么？"],
      choices: [["ไม่ต้องมีอะไร", "Nothing", "无需"], ["เหตุผล", "A reason", "原因"], ["รหัสผ่าน", "A password", "密码"], ["ไฟล์ PDF", "A PDF", "PDF文件"]],
      answer: 1, explain: ["ต้องระบุเหตุผล และระบบเก็บประวัติทุกการเปลี่ยนสถานะ", "A reason is required and every change is kept in history.", "须填写原因，所有变更都有记录。"] },
    { type: "order", q: ["เรียงขั้นตอนของฝ่ายบัญชี", "Order the accounting steps", "排列会计处理步骤"],
      items: [["เริ่มดำเนินการ", "Mark in progress", "开始处理"], ["ออกใบในระบบบัญชีและส่งอีเมล", "Issue in the accounting system and email it", "在会计系统开具并邮件寄出"], ["บันทึกเลขที่ วันที่ออก อีเมลที่ส่ง", "Record number, issue date, sent-to email", "登记号码、开具日期、寄送邮箱"], ["แนบไฟล์ PDF", "Attach the PDF", "附加PDF"]],
      explain: ["เริ่ม → ออกใบนอกระบบ → บันทึกกลับ → แนบ PDF", "Start → issue externally → record back → attach PDF", "开始 → 外部开具 → 回填 → 附PDF"] },
  ],
};
