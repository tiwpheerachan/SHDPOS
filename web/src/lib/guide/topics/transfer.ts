import type { GuideTopic } from "../types";

// โอนย้ายสินค้าระหว่างสาขา/คลัง — ขอของเข้า · เปิดใบโอน · อนุมัติ+สแกนออก · รับเข้า+ผลต่าง/ส่งคืน
export const TRANSFER: GuideTopic[] = [
  {
    id: "tf-overview",
    group: "transfer",
    title: ["รู้จักหน้าโอนย้ายสินค้า", "Transfers page tour", "认识调拨页面"],
    summary: ["ดูใบโอนทุกสาขา รู้ว่าใบไหนรอเรา และแต่ละใบอยู่ขั้นไหน ใครต้องทำต่อ", "See every transfer, which ones wait for you, and who acts next on each", "查看所有调拨单，哪些在等你，以及每张单下一步由谁处理"],
    pages: ["/admin/transfers"],
    start: "/admin/transfers",
    minutes: 3,
    perm: "transfer.request",
    steps: [
      {
        title: ["โอนย้ายสินค้า", "Stock transfers", "商品调拨"],
        body: ["ทุกการย้ายของระหว่างสาขา/คลังผ่านใบโอน 5 ขั้น: สร้างคำขอ → อนุมัติ → สแกนออก → จัดส่ง → รับเข้า\nสต๊อกจะตัด/เพิ่มตามขั้นจริง จึงนับของได้ถูกตลอดทาง", "Every move between branches/warehouses goes through 5 steps: Request → Approve → Scan out → Dispatch → Receive.\nStock moves only at the real step, so counts stay right along the way.", "门店/仓库间的每次调货都经过 5 步：申请 → 审批 → 扫描出库 → 发货 → 入库。\n库存按实际步骤增减，全程数量准确。"],
      },
      {
        target: "tf-buckets",
        title: ["กรองใบโอน", "Filter transfers", "筛选调拨单"],
        body: ["“รอฉันทำ” = ใบที่ขั้นตอนตอนนี้เป็นหน้าที่ของคุณ (ตัวเลขสีเขียวคือจำนวน) · เกินเวลา · กำลังดำเนินการ · มีปัญหา · เสร็จแล้ว · ทั้งหมด", "“My queue” = transfers whose current step is yours (number shows how many) · Overdue · Active · Issues · Done · All.", "「待我处理」= 当前步骤由你负责的单（数字为数量）· 逾期 · 进行中 · 异常 · 完成 · 全部。"],
        tip: ["เริ่มวันด้วยการกด “รอฉันทำ” ทุกเช้า จะไม่มีใบค้าง", "Start each morning with “My queue” so nothing gets stuck.", "每天早上先看「待我处理」，避免单据积压。"],
      },
      {
        target: "tf-list",
        title: ["รายการใบโอน", "Transfer list", "调拨单列表"],
        body: ["เห็นเลขใบ ต้นทาง → ปลายทาง จำนวน SN ที่สแกนแล้ว สถานะ และป้ายเตือน “ค้าง x วัน” หรือ “ผลต่างค้าง”", "See number, source → destination, serials scanned, status, and warnings like “x days overdue” or “Open issue”.", "可见单号、调出 → 调入、已扫 SN 数、状态，以及「逾期 x 天」「异常未结」等提示。"],
      },
      {
        target: "tf-row",
        action: "click",
        title: ["เปิดใบโอน", "Open a transfer", "打开调拨单"],
        body: ["กดแถวใบโอนสักใบเพื่อเปิดรายละเอียดด้านขวา", "Click a transfer row to open its details on the right.", "点击任一调拨单行，在右侧打开详情。"],
      },
      {
        target: "tf-stepper",
        title: ["ใบนี้อยู่ขั้นไหน", "Which step it's at", "当前所处步骤"],
        body: ["แถบขั้นตอนบอกสถานะปัจจุบันของใบโอนแบบเห็นภาพ", "The stepper shows the transfer's current stage at a glance.", "步骤条直观显示调拨单当前阶段。"],
      },
      {
        target: "tf-next-hint",
        title: ["ต้องทำอะไรต่อ", "What to do next", "下一步做什么"],
        body: ["กล่องนี้บอกเป็นภาษาง่าย ๆ ว่าขั้นนี้ใครต้องทำ และต้องกดปุ่มไหน", "This box says in plain words who acts now and which button to press.", "此框用通俗语言说明当前由谁处理、该点哪个按钮。"],
      },
      {
        target: "tf-steps-owner",
        title: ["ขั้นตอน & ผู้รับผิดชอบ", "Steps & ownership", "步骤与负责人"],
        body: ["แต่ละขั้นใครทำไปแล้ว (ชื่อ + เวลา) และขั้นที่ “ต้องทำต่อ” รอฝั่งไหนอยู่", "Who did each step (name + time) and which side the “Action due” step is waiting on.", "每步由谁完成（姓名 + 时间），以及「下一步」在等哪一方。"],
      },
      {
        target: "tf-actions",
        title: ["ปุ่มทำงาน", "Action buttons", "操作按钮"],
        body: ["ปุ่มที่กดได้จะขึ้นตามขั้นและสิทธิ์ของคุณ เช่น อนุมัติ/ปฏิเสธ · ยืนยันสแกนออก · ยืนยันส่งมอบ · ยืนยันรับเข้า ถ้าไม่ใช่ตาของเรา จะบอกว่ารออีกฝั่ง", "Buttons appear based on the step and your rights — Approve/Reject · Confirm scan-out · Confirm handover · Confirm receive. If it's not your turn it says who you're waiting for.", "按钮根据步骤与权限显示 — 批准/拒绝 · 确认出库 · 确认交付 · 确认入库。不是你的环节时会显示在等哪一方。"],
        tip: ["ด้านซ้ายมี “พิมพ์ใบ CO” และ “แชร์ฟอร์ม” ส่งใบนี้ให้คนขับรถหรือสาขาปลายทางได้", "On the left: Print CO and Share form — send this transfer to the driver or destination.", "左侧有「打印CO」和「分享」，可发给司机或调入门店。"],
      },
      {
        target: "tf-detail-tabs",
        title: ["ภาพรวม / Timeline", "Overview / Timeline", "概览 / 时间线"],
        body: ["แท็บ Timeline แสดงทุกเหตุการณ์ของใบนี้ตามเวลา ใช้ตรวจย้อนหลังเมื่อมีคำถาม", "The Timeline tab lists every event on this transfer in order — handy when questions come up.", "时间线标签按时间列出此单所有事件，便于事后核查。"],
      },
      {
        title: ["พร้อมโอนของแล้ว!", "Ready to transfer!", "可以调货了！"],
        body: ["ต่อไปลองดูเรื่อง “ขอสินค้าเข้าสาขา” “ส่งของ (สแกน SN ออก)” และ “รับของเข้าสาขา”", "Next, try “Request stock in”, “Ship goods (scan out)” and “Receive goods”.", "接下来可看「申请调入」「发货（扫描出库）」和「收货入库」。"],
      },
    ],
  },
  {
    id: "tf-request-stock",
    group: "transfer",
    title: ["ขอสินค้าเข้าสาขา", "Request stock into your branch", "申请调入商品"],
    summary: ["เลือกสินค้าที่ต้องการ ระบบแนะนำสาขาที่มีของและใกล้ที่สุดให้ แล้วส่งคำขอ", "Pick the product — the system suggests the nearest branch with stock — and send the request", "选择商品，系统推荐最近且有货的门店，然后发送申请"],
    pages: ["/admin/transfers"],
    start: "/admin/transfers",
    minutes: 2,
    perm: "transfer.request",
    steps: [
      {
        title: ["ของหมด ขอจากสาขาอื่น", "Out of stock? Ask another branch", "缺货？向其他门店申请"],
        body: ["สาขาปลายทางเป็นคนเปิดคำขอ ระบบจะหาสาขาที่มีของพร้อมโอนและเรียงจากใกล้สุดให้เอง", "The receiving branch opens the request; the system finds branches with available stock, nearest first.", "由调入门店发起申请，系统自动查找有可调库存的门店并按距离排序。"],
      },
      {
        target: "tf-request-stock",
        action: "click",
        title: ["กด “ขอสินค้าเข้า”", "Click “Request stock”", "点击「申请调入」"],
        body: ["ปุ่มนี้เปิดฟอร์มขอสินค้าด้านขวา", "This opens the request form on the right.", "此按钮会在右侧打开申请表单。"],
      },
      {
        target: "tf-req-dest",
        title: ["สาขาของฉัน", "My branch", "我的门店"],
        body: ["สาขาที่จะรับของเข้า ระบบเลือกสาขาที่คุณอยู่ให้ก่อน เปลี่ยนได้ถ้าดูแลหลายสาขา", "The branch receiving the goods — preset to your current branch; change it if you manage several.", "接收商品的门店，默认为你当前门店，管理多家门店时可更改。"],
      },
      {
        target: "tf-req-product",
        title: ["ค้นหาสินค้า", "Find the product", "搜索商品"],
        body: ["พิมพ์ชื่อหรือ SKU แล้วกดเลือก ด้านขวาของแต่ละสินค้าบอกว่ามีอยู่กี่สาขา", "Type a name or SKU and pick it. Each item shows how many branches have it.", "输入名称或 SKU 并选择，每个商品右侧显示有货门店数。"],
      },
      {
        target: "tf-req-sources",
        title: ["เลือกสาขาต้นทาง", "Choose the source branch", "选择调出门店"],
        body: ["เรียงจากใกล้ที่สุดที่มีของ (ป้าย “ใกล้สุด”) พร้อมระยะทางและจำนวนพร้อมโอน กดเลือก แล้วใส่จำนวนที่ขอ", "Sorted nearest-first among branches with stock (tagged “Nearest”), with distance and available qty. Pick one, then enter the quantity.", "按最近且有货排序（标记「最近」），显示距离与可调数量。选择后填写申请数量。"],
        tip: ["จำนวนขอได้ไม่เกินที่ต้นทางพร้อมโอน (ไม่รวมของที่กันไว้/พักตรวจ)", "You can't request more than the source has available (held/quarantined stock excluded).", "申请数量不能超过调出方可调库存（不含预留/暂扣）。"],
      },
      {
        target: "tf-req-send",
        title: ["ส่งคำขอ", "Send the request", "发送申请"],
        body: ["กด “ส่งคำขอ → รอต้นทางอนุมัติ” สาขาต้นทางจะเห็นใบนี้ใน “รอฉันทำ” และกดอนุมัติเพื่อเริ่มโอน", "Click “Send request”. The source branch sees it in “My queue” and approves to start the transfer.", "点击「发送申请」，调出门店会在「待我处理」中看到并审批后开始调拨。"],
      },
      {
        title: ["ส่งคำขอแล้ว!", "Request sent!", "申请已发送！"],
        body: ["ติดตามสถานะได้ในรายการใบโอน พอของถูกส่งมา ให้ทำตามเรื่อง “รับของเข้าสาขา”", "Track it in the transfer list. When goods arrive, follow “Receive goods”.", "可在调拨单列表跟踪状态。到货后请按「收货入库」操作。"],
      },
    ],
  },
  {
    id: "tf-create",
    group: "transfer",
    title: ["เปิดใบโอนย้ายสินค้า", "Create a transfer", "新建调拨单"],
    summary: ["เลือกต้นทาง/ปลายทาง เพิ่มสินค้าด้วยชื่อ บาร์โค้ด หรือสแกน SN แล้วส่งขออนุมัติ", "Choose source/destination, add items by name, barcode or SN scan, and submit for approval", "选择调出/调入，按名称、条码或扫描 SN 添加商品，然后提交审批"],
    pages: ["/admin/transfers"],
    start: "/admin/transfers",
    minutes: 2,
    perm: "transfer.request",
    steps: [
      {
        title: ["ส่งของออกไปสาขาอื่น", "Send goods to another branch", "向其他门店发货"],
        body: ["ใช้เมื่อฝั่งเราจะเป็นคนส่งของ เช่น เติมของให้สาขา หรือย้ายตามคำสั่งซื้อ", "Use this when your side is sending — restocking a branch or moving goods for an order.", "当你方为发货方时使用，如为门店补货或按订单调货。"],
      },
      {
        target: "tf-new",
        action: "click",
        title: ["กด “ขอโอน”", "Click “Request”", "点击「申请」"],
        body: ["ปุ่มนี้เปิดฟอร์มใบโอนด้านขวา", "This opens the transfer form on the right.", "此按钮会在右侧打开调拨表单。"],
      },
      {
        target: "tf-new-branches",
        title: ["ต้นทาง → ปลายทาง", "From → To", "调出 → 调入"],
        body: ["เลือกสาขา/คลังต้นทาง และปลายทาง (ต้องไม่ใช่ที่เดียวกัน)", "Choose the source and destination branch/warehouse (they must differ).", "选择调出与调入门店/仓库（不能相同）。"],
      },
      {
        target: "tf-new-add",
        title: ["เพิ่มสินค้า", "Add items", "添加商品"],
        body: ["พิมพ์ชื่อสินค้า ยิงบาร์โค้ด หรือสแกน SN แล้วกด Enter ระบบบอกจำนวนพร้อมโอนที่ต้นทางให้ด้วย", "Type a name, scan a barcode or SN, then Enter. It shows the qty available at the source.", "输入名称、扫条码或 SN 后回车，系统会显示调出方可调数量。"],
        tip: ["ขึ้นตัวแดง “ขอเกิน!” แปลว่าต้นทางมีไม่พอ ใบจะติดตอนสแกนออก", "Red “exceeds!” means the source doesn't have enough — it will block at scan-out.", "红色「超量!」表示调出方库存不足，出库时会受阻。"],
      },
      {
        target: "tf-new-scan",
        title: ["สินค้ามี SN = สแกนทีละเครื่อง", "Serial items: scan each unit", "有 SN 的商品逐台扫描"],
        body: ["สินค้าที่มีไอคอนบาร์โค้ดต้องสแกน SN จำนวน = จำนวน SN ที่ยิง สินค้าทั่วไปพิมพ์จำนวนได้เลย", "Items with a barcode icon need serials scanned — quantity = number of SNs. Other items just take a number.", "带条码图标的商品需扫描 SN，数量 = 扫描的 SN 数。普通商品直接填数量。"],
      },
      {
        target: "tf-new-submit",
        title: ["ส่งใบโอน", "Submit", "提交"],
        body: ["ใส่เหตุผล/หมายเหตุ แล้วกดปุ่มนี้ ใบจะไปรออนุมัติตามสายอนุมัติของสาขาต้นทาง", "Add a reason/note, then click here. It waits for approval by the source branch's approval line.", "填写原因/备注后点击，单据将按调出门店审批线等待审批。"],
      },
      {
        title: ["เปิดใบเรียบร้อย!", "Transfer created!", "调拨单已创建！"],
        body: ["หลังอนุมัติ ทำต่อตามเรื่อง “อนุมัติและส่งของ (สแกน SN ออก)”", "After approval, continue with “Approve & ship (scan SN out)”.", "审批后，请继续看「审批并发货（扫描 SN 出库）」。"],
      },
    ],
  },
  {
    id: "tf-ship",
    group: "transfer",
    title: ["อนุมัติและส่งของ (สแกน SN ออก)", "Approve & ship (scan SN out)", "审批并发货（扫描 SN 出库）"],
    summary: ["ฝั่งต้นทาง: อนุมัติ → สแกน SN ของที่ส่งจริง → เรียกรถ → ยืนยันส่งมอบ", "Source side: approve → scan the serials you actually send → call carrier → confirm handover", "调出方：审批 → 扫描实际发出的 SN → 叫车 → 确认交付"],
    pages: ["/admin/transfers"],
    start: "/admin/transfers",
    minutes: 3,
    perm: "transfer.request",
    steps: [
      {
        title: ["งานของสาขาต้นทาง", "The source branch's job", "调出门店的工作"],
        body: ["สแกน SN ตอนส่งออกช่วยยืนยันว่าเครื่องไหนออกไปจริง ปลายทางจะใช้รายการนี้ตรวจตอนรับ", "Scanning serials on the way out records exactly which units left; the destination checks against this list.", "出库扫描 SN 记录实际发出的设备，调入方收货时据此核对。"],
      },
      {
        target: "tf-buckets",
        title: ["หาใบที่รอเรา", "Find transfers waiting on you", "找到等你处理的单"],
        body: ["กด “รอฉันทำ” จะเห็นใบที่รออนุมัติหรือรอสแกนออกจากสาขาคุณ", "Click “My queue” to see transfers waiting for your approval or scan-out.", "点击「待我处理」查看等待你审批或出库的单据。"],
      },
      {
        target: "tf-row",
        action: "click",
        title: ["เปิดใบโอน", "Open the transfer", "打开调拨单"],
        body: ["กดแถวใบที่จะส่งของ", "Click the transfer you're shipping.", "点击要发货的调拨单。"],
      },
      {
        target: "tf-next-hint",
        title: ["ขั้นที่ 1 · อนุมัติ", "Step 1 · Approve", "第 1 步 · 审批"],
        body: ["ถ้าใบยังรออนุมัติ ตรวจรายการแล้วกด “อนุมัติ” มุมขวาล่าง (ใส่เหตุผลได้) หรือ “ปฏิเสธ” ถ้าไม่ถูกต้อง", "If it's awaiting approval, check the items and click Approve (you can add a note) — or Reject if wrong.", "若待审批，核对商品后点「批准」（可填备注），不对则点「拒绝」。"],
        tip: ["ปุ่มอนุมัติขึ้นเฉพาะคนที่อยู่ในสายอนุมัติของสาขาต้นทาง", "Only people on the source branch's approval line see Approve.", "只有调出门店审批线上的人才能看到「批准」。"],
      },
      {
        target: "tf-scan-sn",
        action: "click",
        title: ["ขั้นที่ 2 · สแกน SN", "Step 2 · Scan SN", "第 2 步 · 扫描 SN"],
        body: ["หลังอนุมัติ กด “สแกน SN” ที่สินค้าแต่ละรายการ ตัวเลขในวงเล็บคือสแกนแล้ว/ที่ต้องส่ง", "After approval, click “Scan SN” on each item; the brackets show scanned/required.", "审批后在每个商品上点「扫码」，括号内为已扫/应发数量。"],
      },
      {
        target: "tf-scan-input",
        title: ["ยิงบาร์โค้ด SN", "Scan the SN barcode", "扫描 SN 条码"],
        body: ["ยิงทีละเครื่องได้ต่อเนื่อง หรือพิมพ์แล้วกด Enter / ปุ่ม +", "Scan one unit after another, or type and press Enter / +.", "可连续逐台扫描，或输入后按回车 / +。"],
      },
      {
        target: "tf-scan-list",
        title: ["รายการที่สแกนแล้ว", "Scanned list", "已扫列表"],
        body: ["ยิงผิด กดถังขยะเพื่อลบออกได้ ต้องครบตามจำนวนก่อนบันทึก", "Scanned the wrong one? Remove it with the trash icon. You need the full count before saving.", "扫错可用垃圾桶删除，需扫满数量后再保存。"],
      },
      {
        target: "tf-scan-save",
        title: ["บันทึก", "Save", "保存"],
        body: ["กดบันทึกแล้วกลับไปที่ใบโอน ทำแบบเดียวกันจนครบทุกรายการ", "Save and return to the transfer; repeat for every item.", "保存后返回调拨单，对所有商品重复操作。"],
      },
      {
        target: "tf-actions",
        title: ["ขั้นที่ 3 · ส่งมอบ", "Step 3 · Hand over", "第 3 步 · 交付"],
        body: ["กด “ยืนยันสแกนออก” → เลือกขนส่ง → “เรียกรถ” → “รถมารับแล้ว” → “ยืนยันส่งมอบสินค้า” ตอนของออกจากร้านจริง", "Click Confirm scan-out → pick a carrier → Call carrier → Carrier arrived → Confirm handover when goods actually leave.", "点「确认出库」→ 选择承运 →「叫车」→「车已到」→ 货物真正离店时点「确认交付」。"],
        tip: ["สต๊อกต้นทางตัดตอนยืนยันส่งมอบ ไม่ใช่ตอนเรียกรถ — อย่ากดก่อนของออกจริง", "Source stock is deducted at handover, not when calling the carrier — don't confirm before goods leave.", "调出库存在确认交付时扣减，而非叫车时 — 货物未离开前不要确认。"],
      },
      {
        title: ["ของออกเดินทางแล้ว!", "Goods are on their way!", "货物已发出！"],
        body: ["ระหว่างทางอัปเดตสถานะขนส่งได้ในใบ และปลายทางจะเห็นใบใน “รอฉันทำ” เพื่อรับเข้า", "Update shipping status on the way; the destination sees it in “My queue” to receive.", "途中可在单内更新运输状态，调入方会在「待我处理」中看到并收货。"],
      },
    ],
  },
  {
    id: "tf-receive",
    group: "transfer",
    title: ["รับของเข้าสาขา (สแกน SN เข้า)", "Receive goods (scan SN in)", "收货入库（扫描 SN）"],
    summary: ["ฝั่งปลายทาง: ตรวจของ สแกน SN เทียบกับที่ส่งมา ยืนยันรับ และแจ้งของมีปัญหา", "Destination side: check goods, scan serials against what was sent, confirm, and report problems", "调入方：检查货物、按发出清单扫描 SN、确认收货并上报问题"],
    pages: ["/admin/transfers"],
    start: "/admin/transfers",
    minutes: 3,
    perm: "transfer.receive",
    steps: [
      {
        title: ["ของมาถึงแล้ว", "Goods have arrived", "货到了"],
        body: ["รับเข้าด้วยการสแกน SN ระบบจะเทียบกับรายการที่ต้นทางส่งมาให้ทันที ว่าตรง ขาด หรือมีเครื่องแปลกปลอม", "Scan serials as you receive — the system instantly compares them with what the source sent: matched, missing or unexpected.", "收货时扫描 SN，系统即时与调出清单比对：匹配、缺少或多出。"],
      },
      {
        target: "tf-buckets",
        title: ["หาใบที่รอรับ", "Find what's waiting", "找到待收货的单"],
        body: ["กด “รอฉันทำ” ใบที่ของกำลังเดินทางมาสาขาคุณจะอยู่ที่นี่", "Click “My queue” — transfers on their way to your branch are here.", "点击「待我处理」，正运往你门店的单据在这里。"],
      },
      {
        target: "tf-row",
        action: "click",
        title: ["เปิดใบโอน", "Open the transfer", "打开调拨单"],
        body: ["กดแถวใบที่ของมาถึง", "Click the transfer that arrived.", "点击已到货的调拨单。"],
      },
      {
        target: "tf-scan-sn",
        action: "click",
        title: ["สแกน SN รับเข้า", "Scan SN to receive", "扫描 SN 入库"],
        body: ["กด “สแกน SN” ที่สินค้าแต่ละรายการ (สินค้าไม่มี SN ใส่จำนวนที่ได้รับจริง)", "Click “Scan SN” on each item (for non-serial items, enter the quantity actually received).", "在每个商品上点「扫码」（无 SN 商品填写实收数量）。"],
      },
      {
        target: "tf-scan-recon",
        title: ["ผลเทียบ SN", "SN check result", "SN 比对结果"],
        body: ["คาด = ที่ส่งมา · พบจริง · ตรง · ขาด · นอกใบโอน · ซ้ำ\nขึ้น “ครบถูกต้อง ✓” = รับได้เลย", "Expected = sent · Scanned · Matched · Missing · Not in order · Duplicate.\n“All correct ✓” means you're good to receive.", "应收 = 已发 · 实收 · 匹配 · 缺 · 不在单 · 重复。\n显示「全部正确 ✓」即可收货。"],
        tip: ["SN นอกใบโอนจะถูกรับไว้ที่ “พักตรวจ” (ขายไม่ได้) และเปิดเคสพิสูจน์ที่มา · SN ที่ขาดจะค้างไว้ “ติดตาม” ไม่หายจากระบบ", "Not-in-order serials go to quarantine (not sellable) with a case opened · Missing serials stay tracked, never lost from the system.", "不在单的 SN 进入「暂扣」（不可售）并开案核查 · 缺少的 SN 保持「跟踪」，不会从系统消失。"],
      },
      {
        target: "tf-scan-save",
        title: ["บันทึกการสแกน", "Save the scan", "保存扫描"],
        body: ["บันทึกแล้วกลับไปที่ใบโอน ทำครบทุกรายการ", "Save and go back to the transfer; do every item.", "保存后返回调拨单，完成所有商品。"],
      },
      {
        target: "tf-actions",
        title: ["ยืนยันรับเข้า", "Confirm receive", "确认入库"],
        body: ["ตรวจครบแล้วกด “ยืนยันรับเข้า” สต๊อกจะเข้าสาขาคุณทันที รับไม่ครบรับเป็นรอบได้", "When everything's checked, click Confirm receive — stock lands in your branch immediately. You can receive in several rounds.", "核对完毕点「确认入库」，库存立即进入你的门店，也可分多次收货。"],
      },
      {
        target: "tf-report-issue",
        title: ["ของชำรุด / SN ผิด", "Damaged / wrong SN", "损坏 / SN 错误"],
        body: ["เจอของเสียหรือเครื่องไม่ตรง กดปุ่มแดงนี้ เลือกประเภท เลือก SN และจำนวน ของจะถูกพักไว้ ขายไม่ได้จนกว่าจะตรวจเสร็จ", "Found damage or a wrong unit? Press this red button, choose the type, SN and qty. The goods are held and can't be sold until checked.", "发现损坏或设备不符，点此红色按钮，选择类型、SN 和数量。货物会被暂扣，核查完成前不可销售。"],
        tip: ["แจ้งปัญหาก่อนกดยืนยันรับเข้า จะตามเรื่องได้ง่ายที่สุด", "Report problems before confirming receipt — it's easiest to follow up.", "在确认入库前上报问题最便于跟进。"],
      },
      {
        title: ["รับของเรียบร้อย!", "Received!", "收货完成！"],
        body: ["ถ้ามีของขาด/ชำรุด ดูเรื่อง “จัดการผลต่างและใบส่งคืน” เพื่อปิดเรื่องให้จบ", "If anything is missing/damaged, see “Handle discrepancies & returns” to close it out.", "如有缺货/损坏，请看「处理差异与退回单」以结案。"],
      },
    ],
  },
  {
    id: "tf-discrepancy",
    group: "transfer",
    title: ["จัดการผลต่างและใบส่งคืน", "Handle discrepancies & returns", "处理差异与退回单"],
    summary: ["ของขาด เกิน ชำรุด SN ผิด: ส่งคืน ส่งซ่อม ปล่อยขาย ส่งทดแทน หรือขออนุมัติปิดเคส", "Missing, extra, damaged or wrong SN: return, repair, release, replace, or request to close", "缺、多、损坏或 SN 错误：退回、维修、放行、补发或申请结案"],
    pages: ["/admin/transfers"],
    start: "/admin/transfers",
    minutes: 3,
    perm: "transfer.receive",
    steps: [
      {
        title: ["ผลต่างไม่ใช่เรื่องจบเมื่อปิดรับ", "Closing receipt ≠ closing the issue", "收货结束 ≠ 问题结束"],
        body: ["สถานะผลต่างแยกจากสถานะใบโอน: รอตรวจสอบ → กำลังจัดการ/รออนุมัติปิด → แก้ไขแล้ว ใบที่ยังมีผลต่างค้างจะอยู่ในกลุ่ม “มีปัญหา”", "Discrepancy status is separate from the transfer: Reviewing → Handling/Pending approval → Resolved. Transfers with open issues stay under “Issues”.", "差异状态独立于调拨单：待核 → 处理中/待批 → 已处理。仍有未结差异的单据归在「异常」。"],
      },
      {
        target: "tf-buckets",
        title: ["กลุ่ม “มีปัญหา”", "The “Issues” filter", "「异常」筛选"],
        body: ["กด “มีปัญหา” เพื่อดูใบที่มีผลต่างหรือใบส่งคืนค้างอยู่", "Click “Issues” to see transfers with open discrepancies or returns.", "点击「异常」查看有未结差异或退回的单据。"],
      },
      {
        target: "tf-row",
        action: "click",
        title: ["เปิดใบที่มีปัญหา", "Open a transfer with issues", "打开异常单据"],
        body: ["กดแถวใบที่มีป้าย “ผลต่างค้าง”", "Click a transfer tagged “Open issue”.", "点击带「异常未结」标记的单据。"],
      },
      {
        target: "tf-disc",
        title: ["ผลต่างการรับ", "Receipt discrepancy", "收货差异"],
        body: ["แต่ละรายการบอกชนิด (ขาด/เกิน/ชำรุด/SN ผิด) และปุ่มจัดการ:\n• ของพักตรวจ → ส่งคืนต้นทาง · ส่งซ่อม · ยอมรับที่ปลายทาง · ปล่อยขายหลังตรวจ\n• SN ไม่มา → ส่งทดแทน · พบที่ต้นทาง · ขออนุมัติปิด", "Each line shows the type (missing/extra/damaged/wrong SN) and actions:\n• Quarantined → Return to source · Repair · Accept here · Release to sale\n• Missing SN → Send replacement · Found at source · Request close", "每行显示类型（缺/多/损坏/SN 错误）及操作：\n• 暂扣 → 退回调出方 · 维修 · 此处接收 · 放行销售\n• SN 未到 → 补发 · 源门店找到 · 申请结案"],
        tip: ["ปิดเคสบางแบบต้องให้หัวหน้าอนุมัติ — ผู้รับกด “ขออนุมัติปิด” แล้วรอหัวหน้ากด", "Some closures need a supervisor — the receiver clicks “Request close” and waits.", "部分结案需主管批准 — 收货人点「申请结案」后等待审批。"],
      },
      {
        target: "tf-returns",
        title: ["ใบส่งคืน", "Return documents", "退回单"],
        body: ["เลือก “ส่งคืนต้นทาง” แล้วระบบเปิดใบส่งคืนให้: ร่าง → รออนุมัติ → อนุมัติ → ส่งคืน → รับคืน → ปิดงาน\nของมี SN ต้องสแกน SN ที่ส่งคืนให้ครบก่อนยืนยันส่ง", "Choosing “Return to source” opens a return doc: Draft → Approve → Approved → Ship → Receive → Closed.\nSerial items must have every returned SN scanned before shipping.", "选择「退回调出方」会生成退回单：草稿 → 待批 → 已批 → 退回 → 收回 → 结案。\n有 SN 的商品需扫描全部退回 SN 后才能发出。"],
      },
      {
        target: "tf-detail-tabs",
        title: ["ตามรอยทุกการกระทำ", "Every action is recorded", "全程留痕"],
        body: ["แท็บ Timeline บันทึกว่าใครตัดสินใจอะไรกับผลต่างแต่ละรายการ เมื่อไร", "The Timeline tab records who decided what on each discrepancy, and when.", "时间线标签记录了谁在何时对每项差异做了什么决定。"],
      },
      {
        title: ["ปิดเรื่องได้ครบ!", "All sorted!", "全部处理完毕！"],
        body: ["ของที่พักตรวจจะไม่ถูกขายอัตโนมัติ ต้องมีคนตัดสินใจทุกครั้ง — ช่วยให้สต๊อกและ SN ตรงกับของจริง", "Quarantined goods are never sold automatically — someone always decides. That keeps stock and serials true.", "暂扣货物不会自动销售，每次都需有人决定，确保库存与 SN 与实物一致。"],
      },
    ],
  },
];
