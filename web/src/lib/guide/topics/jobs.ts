import type { GuideTopic } from "../types";

// งานสาขา: แบบฟอร์มประเมิน + ตารางงาน + ลูกค้าเข้าร้าน (0181)
export const JOBS: GuideTopic[] = [
  {
    id: "jobs-form-builder",
    group: "team",
    title: ["สร้างแบบฟอร์มประเมินของแบรนด์", "Build a brand evaluation form", "创建品牌评估表单"],
    summary: ["ตั้งหัวข้อ คำถาม คะแนน และข้อที่ต้องแนบรูป พร้อมลองตอบก่อนใช้จริง", "Set headings, questions, scores and photo rules, then try it before use", "设置标题、问题、评分和照片规则，并可先试答"],
    pages: ["/admin/work"], start: "/admin/work?view=jobs", minutes: 4, perm: "form.manage",
    steps: [
      { target: "jobs-new-form", title: ["เริ่มสร้าง", "Start a form", "开始创建"], body: ["กด \"สร้างแบบฟอร์ม\" แล้วเลือกแบบตั้งต้น: Daily Sales Report ประเมินมาตรฐานสาขา เช็กเปิดร้าน เช็กปิดร้าน หรือหน้าว่าง", "Press New form and pick a starter: Daily Sales Report, standards check, opening, closing, or blank.", "点击「新建表单」，选择模板：Daily Sales Report、标准评估、开店检查、闭店检查或空白。"], tip: ["คนที่ดูแลแบรนด์เดียวสร้างได้เฉพาะของแบรนด์ตัวเอง", "People who manage one brand can only build forms for that brand.", "只管理单一品牌的人只能创建该品牌的表单。"] },
      { target: "form-questions", open: ["jobs-new-form", "form-starters@0"], title: ["แก้คำถาม", "Edit questions", "编辑问题"], body: ["พิมพ์แก้ข้อความได้ทันที ปุ่มตั้งค่าของแต่ละข้อใช้กำหนดน้ำหนักคะแนน บังคับรูปเมื่อไม่ผ่าน และข้อสำคัญ\nไม่ผ่านข้อสำคัญข้อเดียว = ไม่ผ่านทั้งฟอร์ม แม้คะแนนรวมจะถึง", "Type to edit. Each question's settings set its weight, a required photo on failure, and whether it is critical.\nFailing one critical question fails the whole form even if the score is high enough.", "可直接修改文字。每题的设置可设权重、不合格时必须拍照、是否为关键项。\n任一关键项不合格，即使总分达标，整表也不合格。"] },
      { target: "form-access", open: ["jobs-new-form", "form-starters@0"], title: ["กำหนดคนกรอกและคนดู", "Choose who fills in and who sees results", "设定谁填写、谁查看"], body: ["เลือกตำแหน่งหรือระบุชื่อคนได้ทั้งสองฝั่ง ไม่เลือกเลย = ทุกคนที่มีสิทธิ์ในสาขานั้น\nคนกรอกที่ไม่อยู่ในรายชื่อคนดู เห็นเฉพาะใบที่ตัวเองส่ง", "Pick roles or names for each side. Picking none means everyone with permission at that branch.\nPeople who can fill in but not view see only what they sent.", "两侧都可选择职位或姓名；不选则为该门店所有有权限的人。\n可填写但不可查看的人只能看到自己提交的。"] },
      { target: "form-add", open: ["jobs-new-form", "form-starters@0"], title: ["เพิ่มข้อที่ระบบเติมให้", "Let the system fill in numbers", "让系统自动填写"], body: ["ชนิด \"ระบบเติมให้\" ดึงยอดขาย จำนวนบิล ลูกค้าเข้าร้าน หรืออัตราซื้อของวันนั้นมาใส่เอง พนักงานไม่ต้องพิมพ์", "\"Filled by system\" pulls in that day's sales, bills, visitors or conversion, so staff don't type them.", "「系统填写」会自动带入当天销售额、单数、客流或成交率，员工无需输入。"] },
      { target: "form-preview", open: ["jobs-new-form", "form-starters@0"], placement: "left", title: ["ลองตอบก่อนบันทึก", "Try it before saving", "保存前先试答"], body: ["ฝั่งขวาคือหน้าที่พนักงานเห็น ลองตอบแล้วดูคะแนนได้เลย คำตอบที่ลองไม่ถูกบันทึก", "The right side is what staff see. Answer it to check the score; test answers aren't saved.", "右侧是员工看到的画面，可试答查看得分；试答不会保存。"], tip: ["แก้แบบฟอร์มทีหลังได้ ผลที่ส่งแล้วไม่เปลี่ยน", "You can edit later; submitted results don't change.", "之后可修改，已提交的结果不变。"] },
    ],
  },
  {
    id: "jobs-schedule",
    group: "team",
    title: ["ตั้งตารางงานให้สาขาและตรวจผล", "Schedule store tasks and review results", "安排门店任务并审核结果"],
    summary: ["กำหนดสาขา วัน และเวลา แล้วดูความคืบหน้าทุกสาขาในตารางเดียว", "Choose branches, days and times, then follow every branch in one table", "设定门店、日期与时间，在一张表中查看所有门店进度"],
    pages: ["/admin/work"], start: "/admin/work?view=jobs", minutes: 4, perm: "form.plan",
    steps: [
      { target: "jobs-new-plan", title: ["ตั้งตารางงาน", "Schedule a task", "安排任务"], body: ["กดแล้วตอบ 5 ข้อ: แบบฟอร์มไหน สาขาไหน บ่อยแค่ไหน เวลาไหน และชื่องาน\nงานขึ้นที่หน้าร้านเองตามเวลา มีแบบครั้งเดียวด้วย", "Answer 5 steps: form, branches, how often, what time, and a name.\nTasks appear in stores on time. A one-time option is included.", "回答 5 步：表单、门店、频率、时间和名称。\n任务会按时出现在门店，也可设为仅一次。"] },
      { target: "jobs-tab-week", title: ["ตารางสัปดาห์", "Week table", "周计划表"], body: ["แต่ละแถวคือสาขา แต่ละช่องคือวัน รวมทั้งแบบฟอร์มและรอบนับสต๊อก สีบอกสถานะ จัดกลุ่มตามแบรนด์ และกรองเป็นแบรนด์ สาขา หรืองานได้\nกดงานเพื่อดูผล ขยายเวลา หรือยกเลิก", "Rows are branches grouped by brand, columns are days. Colour shows status, and you can filter by brand, branch or task.\nPress a task to see results, extend or cancel it.", "每行是门店并按品牌分组，每列是日期，颜色表示状态，可按品牌、门店或任务筛选。\n点击任务可查看结果、延长或取消。"] },
      { target: "jobs-day", title: ["ดูผลทั้งวัน", "See a whole day", "查看整天结果"], body: ["กดหัววันใดก็ได้ รวมถึงวันที่ผ่านมา จะเห็นผลของทุกสาขาแยกตามสถานะ\nจากตรงนั้นสร้างแบบฟอร์มใหม่ หรือกด \"ส่งแบบฟอร์มให้สาขา\" ได้ ย้อนหลังได้ไม่เกิน 31 วัน", "Press any day, past days included, to see every branch's results by status.\nFrom there you can build a form or send one to branches, up to 31 days back.", "点击任意日期（含过去）可按状态查看所有门店结果。\n还可在此新建表单或向门店发送表单，最多补 31 天。"] },
      { target: "jobs-tab-results", action: "click", title: ["ผลประเมิน", "Results", "评估结果"], body: ["งานที่รอตรวจอยู่บนสุด และมีสรุปข้อที่ไม่ผ่านบ่อยในทุกสาขา\nเปิดผลแล้วกดตรวจ ส่งกลับให้แก้ หรือสร้างงานแก้ไขให้พนักงานได้", "Tasks waiting for review come first, with a summary of the questions failed most often.\nOpen a result to approve it, send it back, or create a fix-up task.", "待审核任务排在最前，并汇总最常不合格的项目。\n打开结果可审核、退回，或创建整改任务。"], tip: ["ตรวจงานที่ตัวเองกรอกไม่ได้ ต้องให้คนอื่นตรวจ", "You can't review a form you filled in yourself.", "不能审核自己填写的表单。"] },
      { target: "jobs-tab-plans", action: "click", title: ["ส่งให้ทีมรู้", "Tell the team", "通知团队"], body: ["ในรายการที่ตั้งเวลาไว้ กด \"ส่งเข้าแชท\" หรือ \"คัดลอกลิงก์\" ได้ ผู้รับต้องล็อกอินและมีสิทธิ์ในสาขานั้น", "In Schedules, use Send in chat or Copy link. Recipients must log in and have access to the branch.", "在「计划」中可「发到聊天」或「复制链接」。接收人须登录并拥有该门店权限。"] },
    ],
  },
  {
    id: "daily-sales-report",
    group: "report",
    title: ["รายงานขายประจำวันและเป้าสาขา", "Daily sales report and branch targets", "每日销售报告与门店目标"],
    summary: ["ยอดขายและคาดการณ์มาเอง สาขากรอกลูกค้าและเหตุผล แล้วโหลดเป็นรูป PDF หรือ Excel", "Sales and forecast fill themselves in; branches add visitors and reasons; download as image, PDF or Excel", "销售与预测自动生成，门店填写客流与原因，可下载图片、PDF 或 Excel"],
    pages: ["/admin/work"], start: "/admin/work?view=traffic", minutes: 4, perm: "form.view",
    steps: [
      { target: "traffic-tab-targets", action: "click", title: ["ตั้งเป้าก่อน", "Set targets first", "先设目标"], body: ["ใส่เป้าของแต่ละสาขาเป็นรายเดือน วางหลายแถวจาก Excel ได้ ถ้ายังไม่ตั้ง ช่องที่เทียบกับเป้าจะเป็นขีด\nคนที่แก้เป้าได้ต้องมีสิทธิ์ \"ตั้งเป้ายอดขายรายสาขา\"", "Enter a monthly target per branch, or paste rows from Excel. Without a target, target cells show a dash.\nEditing needs the sales target permission.", "按月填写各门店目标，可从 Excel 粘贴多行。未设目标时相关单元格显示横线。\n编辑需「设置门店销售目标」权限。"] },
      { target: "traffic-tab-daily", action: "click", title: ["ดูใบของแต่ละสาขา", "Open each branch's report", "查看各门店报告"], body: ["ซ้ายคือสาขาพร้อมความคืบหน้าเทียบเป้า กดแล้วใบรายงานขึ้นด้านขวา เลือกวันย้อนหลังหรือช่วงวันได้\nWalk-in คือยอดหน้าร้าน ส่วน COL คือยอดจากช่องทางออนไลน์", "Branches are on the left with progress to target; press one to open its report. You can pick past days or a range.\nWalk-in is in-store sales; COL is sales from online channels.", "左侧为门店及目标进度，点击后右侧显示报告，可选过去日期或区间。\nWalk-in 为到店销售，COL 为线上渠道销售。"], tip: ["เป้าวันนี้ = ยอดที่ยังขาดก่อนวันนี้ ÷ จำนวนวันที่เหลือหลังวันนี้ ตามสูตรในใบเดิม", "Today's target = what was still missing before today ÷ days left after today, as in the original sheet.", "今日目标 = 今日之前的缺口 ÷ 今日之后剩余天数，与原表公式一致。"] },
      { target: "daily-excel-all", open: ["traffic-tab-daily"], title: ["ดาวน์โหลด", "Download", "下载"], body: ["ปุ่มนี้รวมทุกใบที่กรองไว้เป็น Excel ไฟล์เดียว มีแผ่นสรุปและใบละแผ่น ถ้าต้องการใบเดียวใช้ปุ่มรูปภาพ PDF หรือ Excel เหนือใบ", "This button puts every filtered report in one Excel file, with a summary and one sheet each. For a single report use Image, PDF or Excel above it.", "此按钮将筛选出的全部报告合成一个 Excel，含汇总和每份一页。单份请用报告上方的图片、PDF 或 Excel。"] },
    ],
  },
  {
    id: "jobs-store-fill",
    group: "pos",
    title: ["ทำงานสาขาตามตาราง", "Do your store's scheduled tasks", "完成门店计划任务"],
    summary: ["กรอกแบบฟอร์มและนับสต๊อกจากรายการเดียว ออกกลางคันได้คำตอบไม่หาย", "Fill in forms and count stock from one list; leave midway without losing answers", "在同一列表填写表单与盘点，中途离开答案不丢失"],
    pages: ["/pos/work", "/pos/forms/[id]"], start: "/pos/work?view=jobs", minutes: 3, perm: "form.fill",
    steps: [
      { target: "jobs-store", title: ["งานสาขาอยู่ที่เดียว", "All store tasks in one place", "门店任务集中一处"], body: ["ในหน้างานของฉัน แท็บ \"งานสาขา\" รวมแบบฟอร์มและรอบนับสต๊อก งานที่เลยเวลาอยู่บนสุด กดแถวเพื่อเริ่มทำ", "In My work, the Store tasks tab lists forms and stock counts, overdue first. Press a row to start.", "在「我的工作」的「门店任务」标签中，表单与盘点合并显示，逾期在前，点击即可开始。"] },
      { target: "jobs-adhoc", title: ["กรอกเองนอกตาราง", "Fill in one yourself", "计划外填写"], body: ["ต้องการประเมินตอนนี้โดยไม่มีตาราง กด \"กรอกแบบฟอร์มเอง\" แล้วเลือกแบบฟอร์ม\nถ้าเป็น Daily Sales Report ยอดขายมาเอง ส่งแล้วโหลดใบรายงานได้ทันที", "To run a check without a schedule, press Fill in a form and choose one.\nFor the Daily Sales Report, sales fill themselves in and you can download the report after submitting.", "无计划也可评估：点击「自行填写表单」并选择表单。\nDaily Sales Report 的销售额自动填写，提交后即可下载。"] },
      { title: ["ตอบ แนบรูป แล้วส่ง", "Answer, add photos, submit", "回答、附照片、提交"], body: ["แถบล่างบอกว่าเหลือกี่ข้อ คำตอบเก็บไว้ในเครื่องที่ใช้อยู่ ออกแล้วกลับมาทำต่อได้ จนกว่าจะกด \"ส่งผล\"\nถ้าหัวหน้าส่งกลับ คำตอบและรูปเดิมยังอยู่ แก้เฉพาะจุดแล้วส่งใหม่", "The bottom bar shows what's left. Answers stay on this device until you press Submit.\nIf it's sent back, your answers and photos are still there; fix and resend.", "底部显示剩余题数。提交前答案保存在本机，可稍后继续。\n若被退回，原答案与照片仍在，修改后重新提交即可。"], tip: ["เปลี่ยนเครื่องกลางคัน คำตอบที่ยังไม่ส่งจะไม่ตามไป", "Unsent answers don't move to another device.", "未提交的答案不会同步到其他设备。"] },
    ],
  },
  {
    id: "traffic-log",
    group: "pos",
    title: ["บันทึกลูกค้าเข้าร้าน", "Log store visitors", "登记进店客流"],
    summary: ["แตะครั้งเดียวต่อลูกค้า 1 กลุ่ม แล้วเติมเหตุผลได้ถ้ามีเวลา", "One tap per group of customers, with details if you have time", "每组顾客点一次，有空再补充原因"],
    pages: ["/pos/work"], start: "/pos/work?view=jobs", minutes: 2, perm: "traffic.log",
    steps: [
      { target: "traffic-add", title: ["แตะผลลัพธ์", "Tap the outcome", "点击结果"], body: ["ลูกค้ามา 1 กลุ่ม แตะ 1 ครั้ง: ซื้อ มาดู สนใจจะกลับมา หรือรับของ/บริการ\nลูกค้าที่มีบิลในระบบนับเป็นผู้ซื้อให้เอง ไม่ต้องกด", "Tap once per group: bought, looking, interested, or pickup/service.\nCustomers with a bill are counted as buyers automatically.", "每组点一次：购买、随便看看、有意向、取货/服务。\n已有销售单的顾客自动计为购买，无需再点。"] },
      { target: "traffic-quick", title: ["เติมรายละเอียด", "Add details", "补充详情"], body: ["หลังแตะ จะมีช่องให้เลือกว่ามาแบบไหน ทำไมยังไม่ซื้อ และถามหารุ่นไหน ข้ามได้ทุกช่อง\nเน็ตหลุดก็กดต่อได้ ระบบเก็บในเครื่องและส่งให้เมื่อเน็ตกลับมา", "After a tap you can pick how they came, why they didn't buy, and the model they wanted. All optional.\nIt keeps working offline and sends when you're back online.", "点击后可选择进店方式、未购买原因和询问型号，均可跳过。\n断网也能继续，恢复后自动发送。"] },
      { target: "traffic-close", title: ["ยืนยันว่าครบ", "Mark the day complete", "确认当日完成"], body: ["ก่อนปิดร้านกด \"วันนี้บันทึกครบแล้ว\" แม้ไม่มีลูกค้าเลย หัวหน้าจะรู้ว่าไม่ได้ลืม ย้อนหลังแก้ได้ 7 วัน", "Before closing, mark the day complete even if nobody came, so your manager knows it wasn't missed. You can edit up to 7 days back.", "闭店前请标记完成，即使没有顾客，主管也知道不是漏登。可补录或修改 7 天内的数据。"] },
    ],
  },
  {
    id: "traffic-report",
    group: "report",
    title: ["อ่านรายงานลูกค้าเข้าร้าน × ยอดขาย", "Read the traffic vs sales report", "解读客流与销售报表"],
    summary: ["ดูว่าคนเข้าแล้วซื้อกี่เปอร์เซ็นต์ เสียโอกาสเพราะอะไร และสาขาไหนควรช่วย", "See how many visitors buy, why others don't, and which branches need help", "查看成交率、流失原因以及需要帮助的门店"],
    pages: ["/admin/work"], start: "/admin/work?view=traffic", minutes: 3, perm: "traffic.view",
    steps: [
      { target: "traffic-kpis", title: ["อัตราซื้อ", "Conversion", "成交率"], body: ["อัตราซื้อ = กลุ่มที่ซื้อ ÷ ลูกค้าทั้งหมดที่มีโอกาสซื้อ ไม่รวมคนมารับของหรือใช้บริการ\nนับเฉพาะวันที่สาขาบันทึกคนเข้า วันที่ลืมบันทึกจะแจ้งแยกไว้", "Conversion = groups that bought ÷ groups that could have bought, excluding pickups and service.\nOnly days with logged visitors count; missed days are listed separately.", "成交率 = 购买组数 ÷ 有购买机会的组数，不含取货与服务。\n仅计算已登记客流的日期，漏登日期单独提示。"] },
      { target: "traffic-reasons", title: ["ทำไมยังไม่ซื้อ", "Why they didn't buy", "未购买原因"], body: ["ของหมดหรือไม่มีรุ่น แก้ได้ด้วยการโอนสินค้าเข้าสาขา ราคาสูงไปให้ดูโปรโมชั่น", "Stock and model gaps can be fixed with a transfer; for price, look at promotions.", "缺货或无型号可通过调拨解决；价格偏高可考虑促销。"] },
      { target: "traffic-branches", title: ["เทียบรายสาขา", "Compare branches", "门店对比"], body: ["กดสาขาเพื่อดูทีละวัน เห็นทั้งบิล ยอดขาย และสิ่งที่พนักงานบันทึก ดาวน์โหลดตารางเป็น Excel ได้", "Press a branch for a day-by-day view of bills, sales and entries. The table downloads to Excel.", "点击门店可逐日查看单据、销售额与登记内容，表格可下载为 Excel。"], tip: ["คนเข้าน้อยแต่อัตราซื้อสูง ต้องเพิ่มคนเข้า · คนเข้ามากแต่อัตราซื้อต่ำ ให้ดูการขายและสต๊อก", "Few visitors but high conversion: bring in more people. Many visitors but low conversion: look at selling and stock.", "客流少但成交率高：增加客流；客流多但成交率低：关注销售与库存。"] },
    ],
  },
];
