import type { GuideTopic } from "../types";

// งานหลังร้าน: ศูนย์เอกสาร · ประวัติส่วนลด · ปิดงวด/ยอดสุทธิ/VAT · รับชำระ EDC · บิลรอปิด · งานของฉัน · อนุมัติ · บันทึกการแก้ไข · audit log
export const OPS: GuideTopic[] = [
  // ───────────────────────── ศูนย์เอกสาร ─────────────────────────
  {
    id: "ops-documents",
    group: "finance",
    title: ["ค้นหาเอกสารในศูนย์เอกสาร", "Find documents in the Document Center", "在单据中心查找单据"],
    summary: ["รวมใบเสร็จ ใบลดหนี้ ใบเสนอราคา และใบโอนย้ายไว้ที่เดียว กรอง ค้นหา และดาวน์โหลดได้", "Receipts, credit notes, quotations and transfers in one list — filter, search and download", "小票、贷记单、报价单和调拨单集中一处，可筛选、搜索和下载"],
    pages: ["/admin/documents"],
    start: "/admin/documents",
    minutes: 2,
    perm: "document.view",
    steps: [
      {
        title: ["เอกสารทุกใบอยู่ที่นี่", "Every document in one place", "所有单据都在这里"],
        body: ["ศูนย์เอกสารดึงใบเสร็จ/ใบกำกับภาษี ใบลดหนี้/คืนสินค้า ใบเสนอราคา และใบโอนย้าย ของสาขาที่คุณมีสิทธิ์มาเรียงล่าสุดก่อน\nใช้เมื่อลูกค้าขอสำเนา หรือบัญชีถามหาเลขเอกสาร", "The Document Center pulls receipts/tax invoices, credit notes/returns, quotations and transfers for the branches you can access, newest first.\nUse it when a customer asks for a copy or accounting asks for a document number.", "单据中心汇总你有权限门店的小票/税票、贷记单/退货、报价单和调拨单，按最新排序。\n客户要副本或财务查单号时使用。"],
        tip: ["บิลขายแสดงย้อนหลังประมาณ 120 วัน", "Sales receipts cover roughly the last 120 days.", "销售小票约显示最近 120 天。"],
      },
      {
        target: "ops-doc-types",
        title: ["เลือกประเภทเอกสาร", "Pick a document type", "选择单据类型"],
        body: ["กดประเภทเพื่อกรอง: ทั้งหมด · ใบเสร็จ · ลดหนี้ · เสนอราคา · โอนย้าย ตัวเลขในวงเล็บคือจำนวนเอกสารของแต่ละประเภท", "Click a type to filter: All · Receipt · Credit · Quote · Transfer. The number in brackets is the count for each.", "点击类型筛选：全部 · 小票 · 贷记 · 报价 · 调拨。括号内为各类数量。"],
      },
      {
        target: "ops-doc-search",
        title: ["ค้นหาเลขเอกสารหรือลูกค้า", "Search by number or party", "按单号或客户搜索"],
        body: ["พิมพ์เลขเอกสาร ชื่อลูกค้า หรือชื่อสาขาปลายทาง (สำหรับใบโอน) รายการจะกรองทันที", "Type a document number, customer name, or destination branch (for transfers) — the list filters instantly.", "输入单号、客户名或调入门店（调拨单），列表即时筛选。"],
        tip: ["ใบลดหนี้ค้นด้วยเลขบิลขายเดิมได้ เพราะช่อง “ลูกค้า / ปลายทาง” เก็บเลขบิลต้นทางไว้", "Credit notes can be found by the original bill number — it's stored in the “Party” column.", "贷记单可用原销售单号搜索，因为「客户/目的」栏保存了原单号。"],
      },
      {
        target: "ops-doc-table",
        title: ["อ่านตารางเอกสาร", "Read the table", "查看单据表"],
        body: ["แต่ละแถวบอกประเภท เลขเอกสาร วันที่ สาขา ลูกค้า/ปลายทาง ยอดเงิน และสถานะ ใบโอนย้ายไม่มียอดเงินจึงแสดง “—”", "Each row shows type, number, date, branch, party, amount and status. Transfers have no amount, so they show “—”.", "每行显示类型、单号、日期、门店、客户/目的、金额和状态。调拨单没有金额，显示「—」。"],
      },
      {
        target: "ops-doc-export",
        title: ["เลือกคอลัมน์ & ดาวน์โหลด", "Columns & download", "选择列与下载"],
        body: ["“คอลัมน์” ซ่อน/แสดงคอลัมน์ได้ แล้วกด CSV หรือ PDF เพื่อดาวน์โหลดเฉพาะรายการที่กรองอยู่ ด้วยคอลัมน์ที่แสดงอยู่", "“Columns” hides/shows columns; CSV or PDF downloads only the filtered rows with the visible columns.", "「列」可隐藏/显示列，点 CSV 或 PDF 只下载当前筛选的行和可见列。"],
        tip: ["กรองให้แคบก่อนดาวน์โหลด ไฟล์จะเล็กและตรงกับที่บัญชีต้องการ", "Filter first so the file is small and exactly what accounting needs.", "先筛选再下载，文件更小也更符合财务需要。"],
      },
      {
        title: ["หาเอกสารได้แล้ว!", "You can find any document!", "可以查找任何单据了！"],
        body: ["ถ้าต้องดูที่มาของส่วนลดในบิล ลองเรื่อง “ตรวจประวัติส่วนลดรายบิล” ต่อ", "To see where a bill's discount came from, try “Check discount history per bill” next.", "想了解单据折扣来源，接着看「按单据查看折扣记录」。"],
      },
    ],
  },

  // ───────────────────────── ประวัติส่วนลด ─────────────────────────
  {
    id: "ops-discounts",
    group: "finance",
    title: ["ตรวจประวัติส่วนลดรายบิล", "Check discount history per bill", "按单据查看折扣记录"],
    summary: ["ดูว่าส่วนลดแต่ละบิลมาจากไหน ใครให้ และส่งไป JST ถูกต้องหรือไม่", "See where each bill's discount came from, who gave it, and whether JST received it correctly", "查看每张单据的折扣来源、给予人，以及 JST 是否正确接收"],
    pages: ["/admin/discounts"],
    start: "/admin/discounts",
    minutes: 3,
    perm: "report.discount",
    steps: [
      {
        title: ["ส่วนลดต้องตรวจย้อนได้", "Discounts must be traceable", "折扣必须可追溯"],
        body: ["หน้านี้แสดงเฉพาะบิลที่มีส่วนลด แยกที่มา: ส่วนลดรายการ (พนักงาน) · ส่วนลดท้ายบิล · โปรรายสินค้า · คูปอง/แคมเปญ · ใช้แต้ม · ของแถม\nช่วยหาบิลที่ลดเกินปกติ และเช็กว่ายอดที่ส่งเข้า JST ตรงกับระบบเรา", "This page lists only discounted bills, split by source: line discount (staff) · bill discount · product promo · coupon/campaign · points · gifts.\nUse it to spot unusual discounts and check JST got the same figures.", "此页只列出有折扣的单据，按来源区分：单品折扣（员工）· 整单折扣 · 商品促销 · 优惠券/活动 · 积分 · 赠品。\n用于发现异常折扣，并核对 JST 收到的金额与本系统一致。"],
      },
      {
        target: "ops-disc-range",
        title: ["เลือกช่วงเวลา", "Pick a period", "选择时间范围"],
        body: ["เลือก วันนี้ · 7 วัน · 30 วัน · 90 วัน ระบบโหลดข้อมูลใหม่ตามช่วงที่เลือก", "Choose Today · 7 · 30 · 90 days; data reloads for that range.", "选择 今天 · 7 · 30 · 90 天，系统按所选范围重新加载。"],
      },
      {
        target: "ops-disc-kpis",
        title: ["ภาพรวมส่วนลด", "Discount overview", "折扣概览"],
        body: ["จำนวนบิลที่มีส่วนลด ส่วนลดรวม แยกส่วนลดรายการ ส่วนลดท้ายบิล โปร/คูปอง + แต้ม และจำนวนบรรทัดของแถม", "Discounted bills, total discount, then line, bill, promo/coupon + points, and gift lines.", "有折扣的单据数、折扣总额，并拆分单品、整单、促销/优惠券 + 积分和赠品行数。"],
        tip: ["ถ้าส่วนลดท้ายบิลสูงผิดปกติ ให้เจาะดูว่าใครเป็นผู้ให้และใครอนุมัติ", "If bill discounts look unusually high, drill in to see who gave and who approved them.", "若整单折扣异常偏高，请查看给予人和审批人。"],
      },
      {
        target: "ops-disc-sources",
        title: ["กรองตามที่มา", "Filter by source", "按来源筛选"],
        body: ["กดที่มาที่สนใจ เช่น “คูปอง/แคมเปญ” หรือ “ส่วนลดท้ายบิล” ตารางจะเหลือเฉพาะบิลที่มีส่วนลดแบบนั้น", "Click a source such as “Coupon/campaign” or “Bill discount” to keep only bills with that kind of discount.", "点击来源，如「优惠券/活动」或「整单折扣」，只保留含该类折扣的单据。"],
      },
      {
        target: "ops-disc-search",
        title: ["ค้นเลขบิลหรือรหัสคูปอง", "Search bill or coupon code", "搜索单号或优惠码"],
        body: ["พิมพ์เลขบิล หรือรหัสคูปอง/รหัสโปร เพื่อดูทุกบิลที่ใช้โค้ดนั้น", "Type a bill number or coupon/promo code to see every bill that used it.", "输入单号或优惠码/促销码，查看使用该码的所有单据。"],
      },
      {
        target: "ops-disc-row",
        action: "click",
        title: ["เปิดรายละเอียดบิล", "Expand a bill", "展开单据"],
        body: ["กดแถวบิลเพื่อกางรายละเอียดด้านล่าง (กดซ้ำเพื่อพับ) คอลัมน์ “ผู้ให้ส่วนลด” บอกพนักงาน และผู้อนุมัติถ้ามี", "Click a bill row to expand details below (click again to collapse). “Given by” shows the cashier and approver if any.", "点击单据行在下方展开详情（再点收起）。「折扣给予人」显示收银员及审批人（如有）。"],
      },
      {
        target: "ops-disc-detail",
        title: ["ที่มาของส่วนลด (ระบบเรา)", "Discount sources (our system)", "折扣来源（本系统）"],
        body: ["ไล่จากยอดก่อนลด → ส่วนลดแต่ละก้อนพร้อม SKU/รหัสโปร/คูปอง/แต้ม → ของแถม (ราคา 0) → ยอดสุทธิ", "From the pre-discount amount → each discount with its SKU/promo/coupon/points → gifts (price 0) → net total.", "从折前金额 → 各项折扣（含 SKU/促销/优惠券/积分）→ 赠品（价格 0）→ 净额。"],
      },
      {
        target: "ops-disc-jst",
        title: ["เทียบกับที่ส่งไป JST", "Compare with what JST got", "与发送到 JST 的对比"],
        body: ["JST รับส่วนลดได้ 2 ระดับ: รายสินค้า (lineDiscount) และทั้งบิล (billDiscount) ช่องนี้แสดงค่าที่ส่งจริงเทียบกับ “ควรเป็น” ✓ เขียว = ตรง · ⚠ แดง = ไม่ตรง ต้องตาม", "JST accepts discounts at two levels: line (lineDiscount) and bill (billDiscount). This box shows what was sent vs “expected”: green ✓ = match · red ⚠ = mismatch, follow up.", "JST 接收两级折扣：单品（lineDiscount）和整单（billDiscount）。此处显示实际发送值与「应为」对比：绿色 ✓ = 一致 · 红色 ⚠ = 不一致需跟进。"],
        tip: ["ถ้าขึ้นว่า “ไม่ได้ส่งคลังกลาง” แปลว่าสาขานั้นยังไม่ผูกกับคลังกลาง ไม่ใช่บิลหาย", "“Not sent to central warehouse” means the branch isn't linked yet — the bill isn't lost.", "「未发送到中央仓」表示该门店尚未绑定，并非单据丢失。"],
      },
      {
        title: ["ตรวจส่วนลดเป็นแล้ว!", "You can audit discounts!", "会核查折扣了！"],
        body: ["ทำเป็นประจำทุกสัปดาห์ จะเห็นส่วนลดผิดปกติและบิลที่ JST รับไม่ตรงได้เร็ว", "Do this weekly to catch unusual discounts and JST mismatches early.", "每周检查一次，可及早发现异常折扣和 JST 不一致。"],
      },
    ],
  },

  // ───────────────────────── ปิดงวด ─────────────────────────
  {
    id: "ops-period-close",
    group: "finance",
    title: ["ปิดงวดบัญชีรายเดือน", "Close a monthly period", "按月结账"],
    summary: ["ตรวจรายการค้าง แล้วปิดงวดของสาขา เพื่อล็อกไม่ให้บันทึกย้อนหลังและเก็บรายงานเป็น version", "Clear open items, then close the branch's month to lock backdating and save a report version", "处理待办项后关闭门店当月期间，锁定补录并保存报告 version"],
    pages: ["/admin/periods"],
    start: "/admin/periods",
    minutes: 4,
    perm: "period.close",
    steps: [
      {
        title: ["ทำไมต้องปิดงวด", "Why close a period", "为什么要结账"],
        body: ["ปิดงวดแล้ว บิล การเคลื่อนไหวสต๊อก และเงินลิ้นชักที่ลงวันที่ในเดือนนั้น บันทึกเพิ่มไม่ได้อีก ตัวเลขที่ส่งบัญชีจึงไม่เปลี่ยนเองภายหลัง\nปิดทีละสาขา ทีละเดือน และปิดได้หลังสิ้นเดือนเท่านั้น", "Once closed, bills, stock movements and drawer cash dated in that month can't be added, so figures sent to accounting don't drift later.\nClose one branch and one month at a time, only after the month has ended.", "结账后，该月日期的单据、库存变动和钱箱现金不能再录入，交给财务的数字不会再变。\n按门店、按月逐一结账，且只能在月末之后。"],
      },
      {
        target: "ops-period-branch",
        title: ["เลือกสาขา", "Choose the branch", "选择门店"],
        body: ["เลือกสาขาที่จะปิดงวด ข้อมูลทั้งหน้าจะเปลี่ยนตามสาขานี้", "Pick the branch to close; the whole page switches to it.", "选择要结账的门店，整页数据随之切换。"],
      },
      {
        target: "ops-period-list",
        title: ["เลือกเดือน", "Choose the month", "选择月份"],
        body: ["ไอคอนกุญแจเขียว = ปิดแล้ว (มีเลข version) · สีส้ม = จบเดือนแล้วแต่ยังไม่ปิด · สีเทา = งวดปัจจุบัน (ยังปิดไม่ได้)", "Green lock = closed (with version) · orange = month ended, awaiting close · grey = current period (can't close yet).", "绿色锁 = 已结账（带 version）· 橙色 = 月份已结束待结账 · 灰色 = 当前期间（尚不能结账）。"],
      },
      {
        target: "ops-period-net",
        title: ["ตรวจยอดขายสุทธิ", "Check net sales", "核对销售净额"],
        body: ["ยอดขาย − เงินคืนจากการรับคืน − ใบลดหนี้ส่วนลด = ยอดขายสุทธิ พร้อมภาษีขายสุทธิ ตรวจว่าตรงกับยอดที่สาขารายงาน", "Sales − refunds from returns − discount credit notes = net sales, with net output VAT. Check it matches what the branch reported.", "销售额 − 退货退款 − 折扣贷项单 = 销售净额，并显示销项税净额。核对是否与门店上报一致。"],
      },
      {
        target: "ops-period-checks",
        title: ["ตรวจก่อนปิดงวด", "Pre-close checks", "结账前检查"],
        body: ["ต้องเป็น 0 ทุกข้อ: กะที่ยังไม่ปิด · คำขอคืน/ยกเลิกบิลที่รออนุมัติ · บิลค้างส่งที่ยังไม่ลงบัญชี · รอบนับสต๊อกที่ยังไม่ปิด ข้อที่เป็นสีส้มคือยังค้าง", "All must be 0: open shifts · return/void requests awaiting approval · deferred bills not yet posted · open stock counts. Orange items are still open.", "每项必须为 0：未关闭班次 · 待审批的退货/作废申请 · 未入账的待发货单据 · 未关闭的盘点。橙色项仍未处理。"],
        tip: ["ถ้ามีค้าง ปุ่ม “ยืนยันปิดงวด” จะกดไม่ได้ ต้องไปเคลียร์ที่หน้านั้น ๆ ก่อน", "If anything is open, “Confirm close” stays disabled — clear it on its own page first.", "有未处理项时「确认结账」无法点击，需先到相应页面处理。"],
      },
      {
        target: "ops-period-close-btn",
        title: ["กด “ปิดงวด”", "Click “Close period”", "点击「结账」"],
        body: ["หน้าต่างยืนยันแสดงยอดขายสุทธิและภาษีขายสุทธิอีกครั้ง ใส่หมายเหตุได้ (ไม่บังคับ) แล้วกด “ยืนยันปิดงวด”", "The confirm window repeats net sales and net VAT. Add an optional note, then click “Confirm close”.", "确认窗口再次显示销售净额和销项税净额，可填备注（可选），然后点「确认结账」。"],
        tip: ["ปุ่มนี้ขึ้นเฉพาะคนที่มีสิทธิ์ปิดงวด และกดได้หลังสิ้นเดือน", "Only people allowed to close periods see this button, and it works only after month end.", "只有有结账权限的人能看到此按钮，且月末后才能点击。"],
      },
      {
        target: "ops-period-versions",
        title: ["รายงานที่ปิดไว้", "Closed reports", "已结账报告"],
        body: ["ทุกครั้งที่ปิด ระบบเก็บภาพรายงาน ณ ตอนนั้นเป็น version (v1, v2 …) พร้อมชื่อผู้ปิดและเวลา", "Each close saves a snapshot as a version (v1, v2 …) with who closed it and when.", "每次结账都会把当时的报告保存为 version（v1、v2 …），并记录结账人和时间。"],
      },
      {
        target: "ops-period-excel",
        title: ["ส่งบัญชีเป็น Excel", "Export to Excel", "导出 Excel"],
        body: ["กด Excel เพื่อดาวน์โหลดสรุปงวด (ยอดขาย หักคืน/ลดหนี้ ยอดสุทธิ VAT รับชำระตามช่องทาง สต๊อก) ส่งให้ฝ่ายบัญชี", "Click Excel to download the period summary (sales, returns/credit notes, net, VAT, payments by method, stock) for accounting.", "点 Excel 下载期间汇总（销售、退货/贷项、净额、增值税、按方式收款、库存）交给财务。"],
      },
      {
        title: ["ปิดงวดเรียบร้อย!", "Period closed!", "结账完成！"],
        body: ["ถ้าต้องแก้ข้อมูลในงวดที่ปิดแล้ว ดูเรื่อง “เปิดงวดใหม่ & ดูรายงานแต่ละ version”", "To fix data in a closed period, see “Reopen a period & view report versions”.", "如需修改已结账期间的数据，请看「重新开启期间与查看各 version 报告」。"],
      },
    ],
  },
  {
    id: "ops-period-net-vat",
    group: "finance",
    title: ["อ่านยอดสุทธิ ภาษีขาย ใบลดหนี้ และสมการสต๊อก", "Read net sales, VAT, credit notes & stock equation", "读懂销售净额、销项税、贷项单与库存等式"],
    summary: ["เข้าใจว่าบิลยกเลิก การรับคืน และใบลดหนี้ถูกนับอย่างไรในงวด โดยไม่หักซ้ำ", "Understand how voids, returns and credit notes count in a period — without double deduction", "了解作废、退货和贷项单在期间中如何计算，避免重复扣减"],
    pages: ["/admin/periods"],
    start: "/admin/periods",
    minutes: 3,
    perm: "period.close",
    steps: [
      {
        title: ["ตัวเลขงวดมาจากไหน", "Where period figures come from", "期间数字从哪来"],
        body: ["รายงานงวดคำนวณจากบิลจริงของเดือนนั้น รายการคืน/ลดหนี้ที่ทำวันนี้จะลงงวดปัจจุบัน ไม่ย้อนกลับไปแก้เดือนที่ปิดแล้ว", "The period report is built from that month's real bills. Returns/credit notes made today go to the current period, not back into a closed month.", "期间报告基于该月实际单据计算。今天做的退货/贷项单计入当前期间，不会回改已结账月份。"],
      },
      {
        target: "ops-period-net",
        title: ["4 ช่องหลัก", "The 4 main tiles", "4 个主要数字"],
        body: ["ยอดขาย (จำนวนบิล ไม่รวมบิลยกเลิก) → หัก คืนเงินจากการรับคืน → หัก ใบลดหนี้ส่วนลด → ยอดขายสุทธิ และใต้ช่องนั้นคือภาษีขายสุทธิ (VAT) ที่ใช้ยื่นภาษี", "Sales (bill count, excluding voids) → less refunds from returns → less discount credit notes → net sales; below it is net output VAT for tax filing.", "销售额（单数，不含作废）→ 减 退货退款 → 减 折扣贷项单 → 销售净额，下方为报税用的销项税净额。"],
      },
      {
        target: "ops-period-detail",
        title: ["รายการที่ไม่ถูกหักซ้ำ", "Items not deducted twice", "不重复扣减的明细"],
        body: ["บิลยกเลิกแสดงแยก ไม่นับในยอดขายตั้งแต่ต้น · ใบลดหนี้จากการรับคืนแสดงไว้อ้างอิง เพราะเงินคืนอยู่ในใบรับคืนแล้ว จึงไม่หักอีกรอบ", "Voided bills are shown separately and never counted in sales · return credit notes are reference only, since the refund is already in the return doc — not deducted again.", "作废单据单列，从一开始就不计入销售 · 退货贷项单仅供参考，因退款已含在退货单中，不再扣减。"],
        tip: ["ถ้ายอดดูต่ำผิดปกติ ตรวจว่ามีการคืนเงินและออกใบลดหนี้ส่วนลดซ้ำสำหรับบิลเดียวกันหรือไม่", "If net looks too low, check whether the same bill got both a refund and a discount credit note.", "若净额异常偏低，检查同一单据是否既退款又开了折扣贷项单。"],
      },
      {
        target: "ops-period-detail",
        title: ["รับชำระตามช่องทาง", "Payments by method", "按方式收款"],
        body: ["ส่วนล่างของกล่องเดียวกันแยกเงินตามวิธีรับชำระ (เงินสด บัตร พร้อมเพย์ ฯลฯ) และเงินเข้า-ออกลิ้นชัก ใช้เทียบกับเงินเข้าบัญชีธนาคาร", "The lower part of the same box splits money by payment method (cash, card, PromptPay, etc.) and drawer cash in/out — compare with bank deposits.", "同一框下半部分按收款方式（现金、刷卡、PromptPay 等）及钱箱进出拆分，可与银行入账对比。"],
      },
      {
        target: "ops-period-stock",
        title: ["สมการสต๊อก", "Stock equation", "库存等式"],
        body: ["ยกมาต้นงวด ± การเคลื่อนไหวแต่ละประเภท (ขาย รับคืน โอนเข้า/ออก ปรับจากการนับ ฯลฯ) = คงเหลือปลายงวด ✓ สมดุล = เลขลงตัว · ✗ ไม่สมดุล = มีรายการที่ต้องตรวจ", "Opening ± each movement type (sales, returns, transfers in/out, count adjustments, etc.) = closing. ✓ Balanced = adds up · ✗ Out of balance = something to investigate.", "期初 ± 各类变动（销售、退货、调入/调出、盘点调整等）= 期末。✓ 平衡 = 数字吻合 · ✗ 不平衡 = 需核查。"],
        tip: ["ถ้ามีข้อความ SKU ไม่ตรงกับ stock card มักเกิดจากยอดตั้งต้น/ดึงจากคลังกลางที่ไม่มีรายการเคลื่อนไหว", "A note about SKUs not matching the stock card usually means opening/central-warehouse balances without movements.", "提示 SKU 与库存卡不符，通常是期初/中央仓同步余额没有变动记录。"],
      },
      {
        title: ["อ่านรายงานงวดเป็นแล้ว!", "You can read the period report!", "会看期间报告了！"],
        body: ["ตัวเลขชุดนี้คือชุดที่ถูกล็อกเก็บเป็น version เมื่อกดปิดงวด", "These are the figures that get locked into a version when you close the period.", "这些数字就是结账时锁定保存为 version 的数据。"],
      },
    ],
  },
  {
    id: "ops-period-reopen",
    group: "finance",
    title: ["เปิดงวดใหม่ & ดูรายงานแต่ละ version", "Reopen a period & view report versions", "重新开启期间与查看各 version 报告"],
    summary: ["แก้ข้อมูลตกหล่นในเดือนที่ปิดแล้วอย่างมีร่องรอย แล้วปิดใหม่เป็น version ถัดไป", "Fix a missed entry in a closed month with a full trail, then close again as the next version", "有记录地修正已结账月份的漏记，再结账生成下一个 version"],
    pages: ["/admin/periods"],
    start: "/admin/periods",
    minutes: 3,
    perm: "period.close",
    steps: [
      {
        title: ["เมื่อไหร่ต้องเปิดงวด", "When to reopen", "何时需要重新开启"],
        body: ["เช่น พบบิลวันที่ 28 ที่ลืมลง หลังปิดงวดไปแล้ว การเปิดงวดใหม่ทำให้บันทึกย้อนหลังเข้าเดือนนั้นได้ชั่วคราว รายงานเดิมยังเก็บไว้ครบ", "E.g. a bill from the 28th was missed after closing. Reopening temporarily allows backdated entries; the old report is kept intact.", "例如结账后发现 28 日的单据漏记。重新开启可暂时补录，原报告完整保留。"],
        tip: ["ต้องมีสิทธิ์ “เปิดงวดใหม่” แยกจากสิทธิ์ปิดงวด", "Requires the separate “reopen period” permission, not just close.", "需要单独的「重新开启期间」权限，而非仅结账权限。"],
      },
      {
        target: "ops-period-list",
        title: ["เลือกเดือนที่ปิดแล้ว", "Pick a closed month", "选择已结账月份"],
        body: ["กดเดือนที่มีกุญแจสีเขียว “ปิดแล้ว · vX”", "Click a month with the green lock “Closed · vX”.", "点击带绿色锁「已结账 · vX」的月份。"],
      },
      {
        target: "ops-period-head",
        title: ["ใครปิด เมื่อไร", "Who closed it, when", "谁何时结账"],
        body: ["หัวงวดบอกสถานะ ผู้ปิด และเวลา ถ้าเคยเปิดใหม่ จะเห็นชื่อผู้เปิดและเหตุผลด้วย", "The header shows status, who closed it and when; if it was reopened you'll also see who and why.", "期间标题显示状态、结账人和时间；若曾重新开启，也会显示开启人与原因。"],
      },
      {
        target: "ops-period-reopen-btn",
        title: ["กด “เปิดงวดใหม่”", "Click “Reopen period”", "点击「重新开启」"],
        body: ["ใส่เหตุผล (บังคับ อย่างน้อย 5 ตัวอักษร) เช่น “ลงบิลตกหล่นของวันที่ 28” แล้วกดยืนยัน เหตุผลจะถูกบันทึกใน log", "Enter a reason (required, at least 5 characters), e.g. “post a missed bill from the 28th”, then confirm. The reason is logged.", "填写原因（必填，至少 5 个字符），如「补录 28 日漏记的单据」，然后确认。原因会记入日志。"],
        tip: ["เปิดแล้วรีบลงรายการและปิดใหม่ในวันเดียวกัน อย่าปล่อยงวดค้างเปิด", "Post the fix and close again the same day — don't leave the period open.", "补录后当天重新结账，不要让期间一直开着。"],
      },
      {
        target: "ops-period-versions",
        title: ["ดูรายงาน version เก่า", "View an older version", "查看旧 version"],
        body: ["กด v1, v2 … เพื่อดูภาพรายงาน ณ ตอนปิดครั้งนั้น แถบสีฟ้าด้านบนบอกว่ากำลังดู version ไหน กด “กลับไปดูยอดสด” เพื่อกลับ", "Click v1, v2 … to see the report as it was at that close. A blue bar says which version you're viewing; click “Back to live figures” to return.", "点击 v1、v2 … 查看当次结账时的报告。上方蓝条提示正在查看的 version，点「返回实时数据」返回。"],
      },
      {
        target: "ops-period-net",
        title: ["ยอดสดต่างจากที่ปิดไว้", "Live differs from closed", "实时数据与已结账不同"],
        body: ["หลังเปิดงวดและลงรายการเพิ่ม จะมีแถบเตือนสีส้มบอกส่วนต่างยอดขายสุทธิเทียบ version ล่าสุด ให้ปิดงวดอีกครั้งเพื่อออก version ใหม่", "After reopening and posting, an orange warning shows the net-sales difference vs the latest version — close again to issue a new version.", "重新开启并补录后，橙色提示会显示与最新 version 的销售净额差异，需再次结账生成新 version。"],
      },
      {
        title: ["แก้งวดอย่างมีร่องรอย!", "Fixes with a full trail!", "修正有据可查！"],
        body: ["ทุก version เดิมยังอยู่ ฝ่ายบัญชีย้อนดูได้เสมอว่าตัวเลขเปลี่ยนเมื่อไร เพราะอะไร", "Every old version stays, so accounting can always see when and why figures changed.", "所有旧 version 都保留，财务随时可查数字何时、为何变化。"],
      },
    ],
  },

  // ───────────────────────── รับชำระ / EDC ─────────────────────────
  {
    id: "ops-edc-registry",
    group: "finance",
    title: ["ทะเบียนเครื่อง EDC", "EDC terminal registry", "EDC 终端登记"],
    summary: ["ดูว่าแต่ละสาขามีเครื่องรูดบัตรอะไร MID/TID อะไร นำเข้าไฟล์ธนาคาร และยืนยันเครื่อง", "See each branch's card terminals and MID/TID, import the bank file, and verify terminals", "查看各门店刷卡机及 MID/TID，导入银行文件并确认终端"],
    pages: ["/admin/payments"],
    start: "/admin/payments",
    minutes: 3,
    perm: "finance.view",
    steps: [
      {
        title: ["รู้จักเครื่อง EDC ทุกเครื่อง", "Know every terminal", "掌握每台终端"],
        body: ["ทะเบียนนี้บอกว่าเครื่องรูดบัตรแต่ละเครื่องเป็นของธนาคารไหน อยู่สาขาไหน เปิดบริการอะไร (บัตร ผ่อน QR …) ใช้ตรวจเงินเข้าและคิดค่าธรรมเนียมให้ถูกเครื่อง", "This registry records each card terminal's bank, branch and enabled services (card, installment, QR …) so deposits and fees match the right device.", "此登记记录每台刷卡机的银行、门店及启用服务（刷卡、分期、二维码 …），便于对账和按设备计算手续费。"],
      },
      {
        target: "ops-pay-tabs",
        title: ["แท็บ “ทะเบียนเครื่อง”", "The “Terminals” tab", "「设备」标签"],
        body: ["หน้านี้มี 4 แท็บ: ทะเบียนเครื่อง · อัตรา MDR · รายการชำระ · สรุปรายวัน เรื่องนี้อยู่ที่แท็บแรก", "This page has 4 tabs: Terminals · MDR rates · Transactions · Daily close. This topic uses the first one.", "此页有 4 个标签：设备 · 手续费率 · 交易 · 日结。本主题使用第一个。"],
      },
      {
        target: "ops-edc-kpis",
        title: ["ภาพรวมเครื่อง", "Terminal overview", "终端概览"],
        body: ["เครื่องที่ใช้อยู่ · สาขาที่มีเครื่อง (และเครื่องที่ยังไม่ผูกสาขา) · ยืนยันแล้วกี่เครื่อง · บริการที่ยังไม่มีอัตรา MDR", "Active terminals · branches with terminals (and unlinked ones) · how many verified · services without an MDR rate.", "使用中终端 · 有终端的门店（及未绑定的）· 已确认数量 · 未设 MDR 费率的服务。"],
        tip: ["บริการที่ยังไม่มีอัตรา MDR ค่าธรรมเนียมของบิลจะบันทึกเป็น 0 จนกว่าจะตั้ง", "Services without an MDR rate record fees as 0 until a rate is set.", "未设 MDR 费率的服务，单据手续费记为 0 直到设置为止。"],
      },
      {
        target: "ops-edc-filters",
        title: ["ค้นหา & กรอง", "Search & filter", "搜索与筛选"],
        body: ["ค้นด้วยสาขา TID หรือ MID กรองธนาคาร สาขา และสถานะ (ค่าเริ่มต้นซ่อนเครื่องที่เลิกใช้)", "Search by branch, TID or MID; filter by bank, branch and status (retired terminals hidden by default).", "按门店、TID 或 MID 搜索；按银行、门店和状态筛选（默认隐藏已停用终端）。"],
        tip: ["เลข MID/TID ถูกปิดบางส่วน คนที่มีสิทธิ์จัดการ EDC เท่านั้นที่กด “แสดงเลขเต็ม” ได้", "MID/TID numbers are masked; only people with EDC manage permission can click “Show full numbers”.", "MID/TID 号码部分遮蔽，只有有 EDC 管理权限的人能点「显示完整号码」。"],
      },
      {
        target: "ops-edc-import",
        action: "click",
        title: ["นำเข้าไฟล์ธนาคาร", "Import the bank file", "导入银行文件"],
        body: ["กดเพื่อเปิดหน้าต่างนำเข้าไฟล์ MID/TID (.xlsx ชีทแยกตามธนาคาร)", "Click to open the MID/TID import window (.xlsx, one sheet per bank).", "点击打开 MID/TID 导入窗口（.xlsx，按银行分表）。"],
      },
      {
        target: "ops-edc-import-file",
        title: ["เลือกไฟล์ & จับคู่สาขา", "Choose file & match branches", "选择文件并匹配门店"],
        body: ["เลือกไฟล์ ระบบอ่านในเครื่องนี้โดยไม่แก้ไฟล์ต้นฉบับ แล้วเดาสาขาจากชื่อในไฟล์ให้ ตรวจช่องที่ยังไม่ผูก (ขอบสีส้ม) แล้วกด “นำเข้า”", "Choose the file — it's read on this device without touching the original — and branches are guessed from file names. Check unlinked rows (orange border), then click “Import”.", "选择文件——在本机读取不修改原文件——系统按文件名称猜测门店。检查未绑定行（橙色边框），然后点「导入」。"],
        tip: ["เครื่องที่มีอยู่แล้ว (ธนาคาร+TID เดียวกัน) จะถูกอัปเดตและเติม MID ที่ขาด ไม่สร้างซ้ำ", "Existing terminals (same bank + TID) are updated with missing MIDs — no duplicates.", "已有终端（同银行+TID）会更新并补齐 MID，不会重复创建。"],
      },
      {
        target: "ops-edc-list",
        title: ["รายการตามสาขา", "List by branch", "按门店列表"],
        body: ["เครื่องจัดกลุ่มตามสาขา แต่ละแถวมีธนาคาร ชื่อเรียก TID บริการ·MID ซิม และสถานะ (ใช้งาน สำรอง ส่งซ่อม ไม่มียอดชำระ เลิกใช้)", "Terminals are grouped by branch. Each row: bank, label, TID, service·MID, SIM, and status (active, spare, in repair, no transactions, retired).", "终端按门店分组。每行：银行、名称、TID、服务·MID、SIM 及状态（使用中、备用、维修中、无交易、已停用）。"],
      },
      {
        target: "ops-edc-verify",
        title: ["ยืนยันเครื่อง", "Verify a terminal", "确认终端"],
        body: ["หลังตรวจเลขกับเอกสารธนาคารแล้ว กดโล่ให้เป็นสีเขียว (กดซ้ำเพื่อยกเลิก) ปุ่มดินสอท้ายแถวใช้แก้รายละเอียดเครื่องและ MID รายบริการ", "After checking numbers against bank documents, click the shield to turn it green (click again to undo). The pencil at row end edits the terminal and per-service MIDs.", "与银行文件核对后点击盾牌变绿（再点取消）。行尾铅笔可编辑终端及各服务 MID。"],
        tip: ["ทุกการแก้ไขถูกบันทึกประวัติไว้", "Every change is logged.", "所有修改都有记录。"],
      },
      {
        title: ["ทะเบียนพร้อมใช้!", "Registry ready!", "登记就绪！"],
        body: ["ต่อไปตั้ง “อัตรา MDR” ให้ครบทุกบริการ เพื่อให้คิดค่าธรรมเนียมบัตรได้ถูกต้อง", "Next, set MDR rates for every service so card fees are calculated correctly.", "接下来为所有服务设置 MDR 费率，确保刷卡手续费计算正确。"],
      },
    ],
  },
  {
    id: "ops-edc-mdr",
    group: "finance",
    title: ["ตั้งอัตราค่าธรรมเนียมบัตร (MDR)", "Set card fee rates (MDR)", "设置刷卡手续费率（MDR）"],
    summary: ["กรอกอัตรา % ค่าคงที่ และ VAT ตามสัญญาธนาคาร เพื่อคิดค่าธรรมเนียมแต่ละบิลให้ถูก", "Enter the bank contract's %, fixed fee and VAT so each bill's card fee is right", "按银行合同填写费率%、固定费和增值税，确保每单手续费准确"],
    pages: ["/admin/payments"],
    start: "/admin/payments",
    minutes: 3,
    perm: "finance.view",
    steps: [
      {
        title: ["ทำไมต้องตั้ง MDR", "Why set MDR", "为什么要设置 MDR"],
        body: ["ธนาคารหักค่าธรรมเนียมจากทุกยอดรูดบัตร ถ้าไม่ตั้งอัตรา ระบบจะบันทึกค่าธรรมเนียมเป็น 0 ทำให้กำไรสูงเกินจริง", "Banks deduct a fee from every card charge. Without a rate the fee records as 0, overstating profit.", "银行从每笔刷卡中扣手续费。未设费率时手续费记为 0，会高估利润。"],
        tip: ["ดูได้ทุกคนที่เข้าหน้านี้ แต่เพิ่ม/สิ้นสุดอัตราได้เฉพาะคนที่มีสิทธิ์ตั้งอัตรา MDR", "Anyone on this page can view; only people with the MDR-rate permission can add or end rates.", "进入此页的人都能查看，只有有 MDR 费率权限的人能添加/结束费率。"],
      },
      {
        target: "ops-pay-tabs",
        action: "click",
        title: ["ไปแท็บ “อัตรา MDR”", "Open “MDR rates”", "打开「手续费率」"],
        body: ["กดแท็บ “อัตรา MDR”", "Click the “MDR rates” tab.", "点击「手续费率」标签。"],
      },
      {
        target: "ops-mdr-needs",
        title: ["บริการที่ยังไม่มีอัตรา", "Services without a rate", "未设费率的服务"],
        body: ["ระบบไล่จากเครื่องที่ใช้งานอยู่ว่าธนาคาร+บริการ+แผนผ่อนไหนยังไม่มีอัตรา กดปุ่มรายการเพื่อเปิดฟอร์มที่กรอกธนาคาร/บริการไว้ให้แล้ว", "Built from active terminals: which bank + service + installment plan has no rate. Click one to open the form pre-filled.", "根据使用中终端列出哪些银行+服务+分期方案尚无费率。点击可打开已预填的表单。"],
        tip: ["ถ้ากล่องนี้ไม่ขึ้น แปลว่าทุกบริการมีอัตราแล้ว", "If this box doesn't appear, every service already has a rate.", "若此框未出现，说明所有服务都已设费率。"],
      },
      {
        target: "ops-mdr-table",
        title: ["ตารางอัตรา", "Rate table", "费率表"],
        body: ["แต่ละแถว: ธนาคาร บริการ ประเภทบัตร อัตรา % ค่าคงที่ +VAT และช่วงวันที่มีผล ติ๊ก “แสดงอัตราที่สิ้นสุดแล้ว” เพื่อดูอัตราเก่า", "Each row: bank, service, card type, rate %, fixed fee, +VAT and effective dates. Tick “Show ended rates” to see old ones.", "每行：银行、服务、卡类型、费率 %、固定费、+VAT 及生效日期。勾选「显示已结束费率」查看旧费率。"],
      },
      {
        target: "ops-mdr-add",
        action: "click",
        title: ["เพิ่มอัตรา", "Add a rate", "添加费率"],
        body: ["กด “เพิ่มอัตรา” เพื่อเปิดฟอร์ม", "Click “Add rate” to open the form.", "点击「添加费率」打开表单。"],
      },
      {
        target: "ops-mdr-form",
        title: ["กรอกตามสัญญา", "Fill per the contract", "按合同填写"],
        body: ["เลือกธนาคาร บริการ (ผ่อนต้องเลือกจำนวนเดือน) ประเภทบัตร ใส่อัตรา % ค่าคงที่ต่อรายการ วันที่มีผล และติ๊กถ้าธนาคารคิด VAT 7% บนค่าธรรมเนียม ช่องตัวอย่างคำนวณค่าธรรมเนียมจากยอด 10,000 บาทให้ดู", "Choose bank, service (installments need months), card type; enter rate %, fixed fee per transaction, effective date; tick if the bank adds 7% VAT on the fee. The example shows the fee on a 10,000 THB charge.", "选择银行、服务（分期需选月数）、卡类型；填写费率 %、每笔固定费、生效日期；若银行对手续费加收 7% VAT 请勾选。示例显示 10,000 泰铢的手续费。"],
        tip: ["บันทึกแล้ว อัตราเดิมของชุดเดียวกันจะถูกปิดก่อนวันเริ่มใหม่อัตโนมัติ ไม่ต้องลบเอง", "When saved, the previous rate for the same set ends automatically before the new start date — no need to delete it.", "保存后，同组旧费率会在新生效日前自动结束，无需手动删除。"],
      },
      {
        title: ["ค่าธรรมเนียมถูกต้องแล้ว!", "Fees are now accurate!", "手续费准确了！"],
        body: ["เมื่อธนาคารแจ้งเปลี่ยนอัตรา ให้เพิ่มอัตราใหม่พร้อมวันที่มีผล ประวัติอัตราเดิมจะยังอยู่", "When the bank changes rates, add a new rate with its effective date; old rates stay in history.", "银行调整费率时，添加带生效日期的新费率，旧费率保留在历史中。"],
      },
    ],
  },
  {
    id: "ops-edc-txns",
    group: "finance",
    title: ["บันทึกรายการชำระ EDC", "Record EDC transactions", "记录 EDC 交易"],
    summary: ["สร้างรายการรอผลก่อนรูดบัตร บันทึกผลจากสลิป และยกเลิกรายการที่ผิด", "Create a pending charge before swiping, record the slip result, and void mistakes", "刷卡前先建待处理交易，按小票记录结果，并作废错误交易"],
    pages: ["/admin/payments"],
    start: "/admin/payments",
    minutes: 3,
    perm: "finance.view",
    steps: [
      {
        title: ["รอผลก่อน แล้วค่อยบันทึกผล", "Pending first, then the result", "先待处理，再记录结果"],
        body: ["สร้างรายการเป็น “รอผล” ก่อนเรียกเก็บ ถ้าเน็ตหลุดหรือเครื่องค้างกลางทาง รายการจะยังอยู่ให้ตามต่อ และระบบกันเรียกเก็บซ้ำด้วยรหัสรายการ (op_key)", "Create the charge as “Pending” before collecting. If the network drops or the terminal hangs, it's still there to follow up, and an op_key prevents double charging.", "收款前先建「待处理」交易。网络中断或终端卡住时记录仍在可跟进，且以 op_key 防止重复收款。"],
      },
      {
        target: "ops-pay-tabs",
        action: "click",
        title: ["ไปแท็บ “รายการชำระ”", "Open “Transactions”", "打开「交易」"],
        body: ["กดแท็บ “รายการชำระ” ถ้ามีรายการค้างจะมีเลขพร้อม ⚠ ต่อท้าย", "Click the “Transactions” tab; a number with ⚠ means items are pending.", "点击「交易」标签；带 ⚠ 的数字表示有待处理项。"],
      },
      {
        target: "ops-pay-txn-kpis",
        title: ["สถานะรวม", "Status summary", "状态汇总"],
        body: ["อนุมัติ (พร้อมยอดรวม) · รอผล/ต้องกู้คืน · ปฏิเสธ · ยกเลิก (void) ช่อง “รอผล” ต้องเป็น 0 ก่อนปิดยอดวัน", "Approved (with total) · Pending/recover · Declined · Voided. “Pending” should be 0 before the daily close.", "已批准（含合计）· 待处理/需恢复 · 已拒绝 · 已作废。日结前「待处理」应为 0。"],
      },
      {
        target: "ops-pay-new",
        action: "click",
        title: ["เริ่มรายการชำระ", "New charge", "新收款"],
        body: ["กด “เริ่มรายการชำระ” เพื่อเปิดฟอร์ม", "Click “New charge” to open the form.", "点击「新收款」打开表单。"],
      },
      {
        target: "ops-pay-new-form",
        title: ["กรอกรายการ", "Fill in the charge", "填写交易"],
        body: ["เลือกเครื่อง (แสดงเฉพาะเครื่องที่ใช้งานและยืนยันแล้ว) วิธีชำระตามบริการของเครื่อง จำนวนเงิน เลขบิลถ้ามี และจำนวนเดือนถ้าผ่อน แล้วกด “สร้าง (รอผล)”", "Pick a terminal (only installed, verified ones), a method from its services, amount, bill number if any, and months for installments. Then click “Create · pending”.", "选择终端（仅显示使用中且已确认的）、该终端支持的方式、金额、单号（如有）及分期月数，然后点「创建」。"],
        tip: ["ถ้าสร้างซ้ำด้วยรหัสเดิม ระบบจะเตือน “รายการซ้ำ” และไม่สร้างใหม่", "Re-submitting with the same op_key shows “Duplicate blocked” and creates nothing.", "用同一 op_key 重复提交会提示「已防重复」且不新建。"],
      },
      {
        target: "ops-pay-record",
        title: ["บันทึกผลจากสลิป", "Record the slip result", "按小票记录结果"],
        body: ["แถวสีส้มคือรายการรอผล/ต้องตรวจสอบ กด “บันทึกผล” เลือก อนุมัติ · ปฏิเสธ · ตรวจสอบ ถ้าอนุมัติให้ใส่รหัสอนุมัติและเลขอ้างอิงจากสลิป", "Orange rows are pending/error. Click “Record”, choose Approved · Declined · Error; for approved, enter the approval code and reference from the slip.", "橙色行为待处理/需核查。点「记录」选择 批准 · 拒绝 · 核查；批准时填写小票上的批准码和参考号。"],
        tip: ["รหัสอนุมัติใช้จับคู่กับ statement ธนาคารในแท็บสรุปรายวัน กรอกให้ตรงสลิป", "The approval code is what matches the bank statement in Daily close — copy it exactly.", "批准码用于在日结中与银行对账单匹配，请按小票准确填写。"],
      },
      {
        target: "ops-pay-txn-table",
        title: ["ยกเลิกรายการ (void)", "Void a transaction", "作废交易"],
        body: ["รายการที่อนุมัติแล้วมีปุ่ม “ยกเลิก” ท้ายแถว ใช้เมื่อ void ที่เครื่องก่อนปิดยอด รายการจะเปลี่ยนเป็น “ยกเลิก” และไม่นับใน “ควรได้”", "Approved rows have a “Void” button at the end — use it after voiding on the terminal before settlement. It becomes “Voided” and leaves the expected total.", "已批准行末有「作废」按钮，在终端结算前作废后使用。状态变为「已作废」，不计入应收。"],
      },
      {
        title: ["บันทึกรายการครบ!", "Transactions recorded!", "交易已记录！"],
        body: ["ต่อไปดูเรื่อง “กระทบยอด EDC รายวันกับ statement ธนาคาร”", "Next: “Reconcile EDC daily with the bank statement”.", "接下来看「EDC 日结与银行对账单核对」。"],
      },
    ],
  },
  {
    id: "ops-edc-recon",
    group: "finance",
    title: ["กระทบยอด EDC รายวันกับ statement ธนาคาร", "Reconcile EDC daily with the bank statement", "EDC 日结与银行对账单核对"],
    summary: ["เทียบเงินที่ควรได้จาก EDC กับเงินเข้าจริงตาม statement แยกสาขา เครื่อง และพนักงาน", "Compare expected EDC money with actual statement deposits, by branch, terminal and staff", "按门店、终端和员工对比 EDC 应收与对账单实收"],
    pages: ["/admin/payments"],
    start: "/admin/payments",
    minutes: 3,
    perm: "finance.view",
    steps: [
      {
        title: ["ควรได้ vs ได้จริง", "Expected vs actual", "应收 vs 实收"],
        body: ["“ควรได้” = ผลรวมรายการ EDC ที่อนุมัติของวันนั้น (ไม่รวมยกเลิก/ปฏิเสธ/รอผล) · “เงินเข้าจริง” มาจาก statement ธนาคารที่อัปโหลด จับคู่ด้วยรหัสอนุมัติ + ยอด", "“Expected” = approved EDC transactions that day (no voids/declines/pending) · “Actual” comes from the uploaded bank statement, matched by approval code + amount.", "「应收」= 当天已批准的 EDC 交易（不含作废/拒绝/待处理）·「实收」来自上传的银行对账单，按批准码 + 金额匹配。"],
      },
      {
        target: "ops-pay-tabs",
        action: "click",
        title: ["ไปแท็บ “สรุปรายวัน”", "Open “Daily close”", "打开「日结」"],
        body: ["กดแท็บ “สรุปรายวัน”", "Click the “Daily close” tab.", "点击「日结」标签。"],
      },
      {
        target: "ops-pay-stmt",
        title: ["อัปโหลด statement", "Upload the statement", "上传对账单"],
        body: ["เลือก “ธนาคารของไฟล์” ก่อน แล้วกด “อัปโหลด CSV” (คอลัมน์: วันที่, ยอด, รหัสอนุมัติ, อ้างอิง) แถบนี้จะบอกจำนวนแถว จับคู่ได้ และไม่ตรง", "Choose the file's bank first, then “Upload CSV” (columns: date, amount, approval code, reference). The bar shows rows, matched and unmatched.", "先选择文件所属银行，再点「上传 CSV」（列：日期、金额、批准码、参考号）。此栏显示行数、已匹配和未匹配。"],
        tip: ["ถ้าไม่เลือกธนาคาร ระบบเตือน เพราะรหัสอนุมัติอาจซ้ำข้ามธนาคารและจับคู่ผิดได้", "Skipping the bank triggers a warning — approval codes can repeat across banks and mismatch.", "未选银行会有提示，因不同银行批准码可能重复导致误匹配。"],
      },
      {
        target: "ops-pay-recon-table",
        title: ["ตารางรายวันรายสาขา", "Daily table by branch", "按门店日表"],
        body: ["ทุกแถว = 1 สาขา 1 วัน: ควรได้ · เงินเข้าจริง · ส่วนต่าง · เครื่อง/พนักงาน และป้าย ตรง · รอ · ไม่ตรง · ยังไม่เชื่อม (ยังไม่มี statement)", "Each row = one branch, one day: expected · actual · diff · terminals/staff, tagged Matched · Wait · Diff · N/A (no statement yet).", "每行 = 一个门店一天：应收 · 实收 · 差额 · 终端/员工，标记 匹配 · 待 · 不符 · 未接（尚无对账单）。"],
      },
      {
        target: "ops-pay-recon-table",
        title: ["เจาะดูวันที่ไม่ตรง", "Drill into a mismatch", "查看不符的日期"],
        body: ["กดแถวเพื่อเปิดรายละเอียดด้านขวา: ยอดแยกตามเครื่อง EDC แยกตามกะ/พนักงาน และรายการทั้งหมดพร้อมเครื่องหมายว่าจับคู่ได้หรือยัง", "Click a row for details on the right: totals by terminal, by shift/staff, and every transaction marked matched or waiting.", "点击行在右侧查看详情：按终端、按班次/员工的合计，以及每笔交易是否已匹配。"],
      },
      {
        target: "ops-pay-unmatched",
        title: ["รายการที่จับคู่ไม่ได้", "Unmatched items", "未匹配项"],
        body: ["ซ้าย “ในธนาคาร แต่ไม่พบใน POS” = เงินเข้าแต่ไม่มีรายการในระบบ · ขวา “POS อนุมัติ แต่ธนาคารยังไม่มา” = รอเงินเข้า หรือรหัสอนุมัติกรอกผิด", "Left “In bank, not in POS” = money arrived with no record · right “Approved in POS, not yet in bank” = awaiting deposit or wrong approval code.", "左侧「银行有·POS无」= 已入账但系统无记录 · 右侧「POS已批·银行未到」= 待入账或批准码填错。"],
        tip: ["ส่วนต่างที่ค้างหลายวัน ให้ตรวจรหัสอนุมัติในสลิปเทียบกับที่บันทึกไว้ก่อน", "For differences lingering several days, first compare the slip's approval code with what was recorded.", "差额持续多天时，先核对小票批准码与记录是否一致。"],
      },
      {
        title: ["กระทบยอดเป็นแล้ว!", "You can reconcile!", "会对账了！"],
        body: ["ทำทุกวันหลังเงินเข้า จะจับเงินขาด/เกินได้ภายในวันเดียว", "Do it daily after deposits arrive to catch shortfalls within a day.", "每天入账后核对，一天内即可发现短款/长款。"],
      },
    ],
  },

  // ───────────────────────── บิลรอปิด ─────────────────────────
  {
    id: "ops-deferred",
    group: "sales",
    title: ["ปิดบิลที่ขายไปก่อน (บิลรอปิด)", "Close “sell now, complete later” bills", "结清「先售后补」单据"],
    summary: ["เติม SN ยืนยันส่งมอบ รับเงินที่ค้าง แล้วปิดเป็นบิลขายจริงโดยไม่เก็บเงินซ้ำ", "Fill in SNs, confirm delivery, collect any balance, then post as a real sale without charging twice", "补填 SN、确认交付、收齐余款，再过账为正式销售且不重复收款"],
    pages: ["/admin/deferred-sales"],
    start: "/admin/deferred-sales",
    minutes: 4,
    perm: "deferred_sale.manage",
    steps: [
      {
        title: ["บิลรอปิดคืออะไร", "What is a pending bill", "什么是待结单据"],
        body: ["เมื่อหน้าร้านต้องขายไปก่อนทั้งที่ข้อมูลยังไม่ครบ (เช่น สินค้ายังไม่เปิดขาย ยังไม่มี SN) จะใช้โหมด “ขายก่อน รอเติมข้อมูล” รายการจะมารอที่นี่\nเงินที่รับไว้แยกจากบิลขายที่ปิดแล้ว สต๊อกถูกกันไว้ และตัด On Hand เมื่อปิดบิลสำเร็จ", "When the store must sell before data is complete (e.g. product not active yet, no SN), it uses “Sell now, complete later”; the item waits here.\nMoney taken is kept separate from closed bills, stock is reserved, and On Hand is deducted when the bill closes.", "门店需在资料不全时先售（如商品未启用、无 SN），会用「先售后补」模式，记录在此等待。\n已收款项与已结单据分开，库存被预留，结单成功后扣减 On Hand。"],
      },
      {
        target: "ops-def-branch",
        title: ["เลือกสาขา", "Choose the branch", "选择门店"],
        body: ["เลือกสาขาที่จะตาม รายการบันทึกบนเซิร์ฟเวอร์ ทำต่อจากเครื่องไหนในสาขาก็ได้", "Pick the branch. Items live on the server, so any device in the branch can continue.", "选择门店。记录保存在服务器，本门店任意设备都能继续处理。"],
      },
      {
        target: "ops-def-kpis",
        title: ["ภาพรวมที่ค้าง", "What's outstanding", "待处理概览"],
        body: ["รอปิดบิลกี่รายการ · รับเงินแล้วแต่ยังไม่ลงบิลเท่าไร · ค้างเกิน 24 ชั่วโมงกี่รายการ", "How many await closing · how much is paid but not billed · how many are over 24 hours.", "待结单数量 · 已收款未入单金额 · 超过 24 小时的数量。"],
        tip: ["บิลค้างส่งที่ยังไม่ลงบัญชีจะทำให้ปิดงวดเดือนนั้นไม่ได้ ควรเคลียร์ให้หมดก่อนสิ้นเดือน", "Unposted deferred bills block that month's period close — clear them before month end.", "未入账的待结单据会阻止该月结账，请在月末前处理完。"],
      },
      {
        target: "ops-def-tools",
        title: ["ค้นหา & ดูประวัติ", "Search & history", "搜索与历史"],
        body: ["ค้นด้วย SKU ลูกค้า เหตุผล หรือเลขรายการ · “ดูประวัติที่ปิดแล้ว” สลับไปดูรายการที่ปิดบิลหรือยกเลิกแล้ว · “โหลดใหม่” ดึงข้อมูลล่าสุด", "Search by SKU, customer, reason or ID · “View closed history” switches to closed/cancelled items · “Reload” fetches the latest.", "按 SKU、客户、原因或编号搜索 ·「查看已结历史」切换到已结/已取消项 ·「重新加载」获取最新数据。"],
      },
      {
        target: "ops-def-card",
        action: "click",
        title: ["เปิดรายการ", "Open an item", "打开项目"],
        body: ["การ์ดแสดงยอดขาย ยอดที่รับแล้ว เหตุผล และป้ายสีส้มบอกข้อมูลที่ยังขาด กดการ์ดเพื่อเปิดรายละเอียด", "Each card shows sale total, amount received, reason, and orange tags for missing data. Click a card to open it.", "卡片显示销售额、已收金额、原因，橙色标签表示缺少的资料。点击卡片打开详情。"],
      },
      {
        target: "ops-def-summary",
        title: ["วันขายจริง vs วันบันทึก", "Sale date vs record date", "实际销售日 vs 录入日"],
        body: ["ระบบเก็บวันขายจริงแยกจากวันบันทึกและวันปิดบิล พร้อมเหตุผล สถานะส่งมอบ ยอดขาย และยอดที่รับแล้ว", "The actual sale date is kept separate from the record and close dates, alongside reason, delivery status, total and received.", "实际销售日期与录入日、结单日分开保存，并显示原因、交付状态、销售额和已收金额。"],
      },
      {
        target: "ops-def-items",
        title: ["เติม SN ที่ส่งมอบจริง", "Enter delivered SNs", "填写实际交付 SN"],
        body: ["ใส่ SN ของเครื่องที่ส่งให้ลูกค้าจริง หนึ่งเลขต่อบรรทัด ให้ครบตามจำนวนของแต่ละรายการ แล้วกด “บันทึกข้อมูล” เก็บไว้ก่อนได้", "Enter the SN of each unit actually handed over, one per line, matching each item's quantity. “Save” keeps progress.", "填写实际交给客户的 SN，每行一个，数量与各项一致。可先点「保存资料」。"],
      },
      {
        target: "ops-def-pay",
        title: ["รับชำระส่วนที่ขาด", "Collect any balance", "收取余款"],
        body: ["ถ้ายังรับเงินไม่ครบ กด “รับชำระเพิ่ม” เงินจะเก็บไว้กับรายการนี้ ถ้าครบแล้วจะขึ้น “รับชำระครบแล้ว”", "If not fully paid, click “Take more payment”; it's kept with this item. When complete it shows “Fully paid”.", "未收齐时点「追加收款」，款项保存在此项目中；收齐后显示「已全额收款」。"],
        tip: ["ระบบเก็บเลขอ้างอิงการชำระเดิมไว้ ห้ามรับเงินลูกค้าซ้ำ", "Original payment references are kept — never collect from the customer twice.", "原收款参考号已保留，禁止重复向客户收款。"],
      },
      {
        target: "ops-def-delivered",
        title: ["ยืนยันส่งมอบ แล้วปิดบิล", "Confirm delivery, then close", "确认交付后结单"],
        body: ["ติ๊ก “ยืนยันว่าส่งมอบสินค้าแล้ว” ปุ่ม “ตรวจและปิดบิล” จะกดได้เมื่อส่งมอบแล้วและรับเงินเท่ายอดขายพอดี ระบบตรวจสินค้าเปิดใช้งาน ราคา สต๊อก และ SN อีกครั้งก่อนปิด และไม่เรียกเก็บเงินใหม่", "Tick “Confirm goods delivered”. “Verify & close bill” enables only when delivered and paid equals the sale total. It re-checks product status, price, stock and SN, and doesn't charge again.", "勾选「确认已交付商品」。只有已交付且已收金额等于销售额时「核对并结单」才可点击。系统会再次核对商品启用、价格、库存和 SN，且不重新收款。"],
        tip: ["ยกเลิกรายการได้เฉพาะตอนที่ยังไม่รับเงินและยังไม่ส่งของ ต้องใส่เหตุผล", "Cancelling is only possible when nothing is paid or delivered, and needs a reason.", "只有未收款且未发货时才能取消，并需填写原因。"],
      },
      {
        target: "ops-def-task",
        title: ["ส่งต่องานให้คนอื่น", "Hand off to someone", "转交他人"],
        body: ["ถ้ารายการนี้มีงานผูกอยู่ กด “ส่งต่อ” เพื่อมอบให้คนที่ตามต่อ หรือกดหมุดเพื่อปักไว้บนสุด งานจะปิดเองเมื่อบิลถูกปิดหรือยกเลิก", "If a task is linked, click “Hand off” to assign whoever follows up, or pin it to the top. The task closes itself when the bill is closed or cancelled.", "若有关联任务，点「转交」指派跟进人，或置顶。单据结清或取消后任务自动关闭。"],
      },
      {
        title: ["ปิดบิลเรียบร้อย!", "Bill closed!", "结单完成！"],
        body: ["บิลจะไปอยู่ในยอดขายจริงตามวันขายจริง และหายจากรายการรอปิด", "The bill joins real sales on its actual sale date and leaves the pending list.", "单据按实际销售日计入正式销售，并从待结列表中移除。"],
      },
    ],
  },

  // ───────────────────────── งานของฉัน ─────────────────────────
  {
    id: "ops-work-create",
    group: "team",
    title: ["สร้างงานและส่งต่องาน", "Create and hand off tasks", "创建与转派任务"],
    summary: ["มอบหมายงานให้ทีมพร้อมกำหนดส่ง ความสำคัญ และข้อความส่งต่อ", "Assign work to the team with due time, priority and a hand-off note", "为团队分派任务，设定截止时间、优先级和转派说明"],
    pages: ["/admin/work"],
    start: "/admin/work",
    minutes: 3,
    perm: "work.view",
    steps: [
      {
        title: ["งานไม่หล่นหาย", "No task falls through", "任务不再遗漏"],
        body: ["งานที่สั่งปากเปล่าลืมง่าย สร้างเป็นงานในระบบ ผู้รับจะเห็นใน “งานของฉัน” มีกำหนดส่ง และทุกการส่งต่อถูกบันทึกไว้", "Verbal requests get forgotten. As a task, the assignee sees it in “My work” with a due time, and every hand-off is recorded.", "口头交代容易忘。建成任务后，负责人在「我的工作」中可见，有截止时间，每次转派都有记录。"],
      },
      {
        target: "ops-work-new",
        action: "click",
        title: ["กด “สร้างงาน”", "Click “New task”", "点击「新建任务」"],
        body: ["ปุ่มนี้อยู่มุมขวาบนทุกแท็บ", "This button is at the top right on every tab.", "此按钮在每个标签的右上角。"],
      },
      {
        target: "ops-task-title",
        title: ["ชื่องาน & รายละเอียด", "Title & details", "名称与详情"],
        body: ["ชื่องานสั้น ๆ ว่าต้องทำอะไรให้เสร็จ (บังคับ) และรายละเอียดบอกบริบท สิ่งที่ขาด และผลลัพธ์ที่ต้องการ", "A short title of what must be done (required) plus details: context, what's missing and the expected outcome.", "简短的任务名称（必填）及详情：背景、缺少的内容和期望结果。"],
      },
      {
        target: "ops-task-assign",
        title: ["สาขา & ผู้รับผิดชอบ", "Branch & assignee", "门店与负责人"],
        body: ["เลือกสาขา แล้วเลือกผู้รับผิดชอบ (ชื่อที่มี “· หัวหน้า” คือระดับหัวหน้า) ต้องเลือกผู้รับผิดชอบก่อนจึงบันทึกได้", "Choose the branch, then the assignee (names with “· lead” are supervisors). An assignee is required to save.", "选择门店，再选负责人（带「· 主管」的为主管级）。必须选负责人才能保存。"],
      },
      {
        target: "ops-task-status",
        title: ["ความสำคัญ (และสถานะ)", "Priority (and status)", "优先级（及状态）"],
        body: ["ตั้งความสำคัญ: เร่งด่วน · สูง · ปกติ · ต่ำ ช่องสถานะเปลี่ยนได้หลังสร้างงานแล้ว (รอทำ → กำลังทำ → ติดขัด → เสร็จ)", "Set priority: urgent · high · normal · low. Status can be changed once the task exists (to do → in progress → blocked → done).", "设定优先级：紧急 · 高 · 普通 · 低。任务建立后才能更改状态（待办 → 进行中 → 受阻 → 完成）。"],
      },
      {
        target: "ops-task-due",
        title: ["กำหนดเสร็จ", "Due time", "截止时间"],
        body: ["ใส่วันและเวลาที่ต้องเสร็จ งานที่เลยเวลาจะขึ้นสีแดง “เกินกำหนด” ทั้งในรายการและปฏิทิน", "Set the due date and time. Late tasks turn red “Overdue” in lists and the calendar.", "设定截止日期和时间。逾期任务在列表和日历中显示红色「已逾期」。"],
      },
      {
        target: "ops-task-note",
        title: ["ข้อความส่งต่อ", "Hand-off note", "转派说明"],
        body: ["เวลาเปลี่ยนผู้รับผิดชอบ ให้เขียนว่าผู้รับงานต่อควรรู้อะไร ข้อความจะอยู่ในประวัติงาน แล้วกด “บันทึก”", "When changing assignee, write what the next person should know — it stays in the task history. Then click “Save”.", "更换负责人时，写下接手人需要了解的内容，会保留在任务历史中。然后点「保存」。"],
      },
      {
        title: ["มอบหมายงานแล้ว!", "Task assigned!", "任务已分派！"],
        body: ["ดูเรื่อง “ติดตามงานของทีม” เพื่อตามงานด้วยรายการ บอร์ด และปฏิทิน", "See “Track the team's tasks” to follow up via list, board and calendar.", "请看「跟进团队任务」，用列表、看板和日历跟进。"],
      },
    ],
  },
  {
    id: "ops-work-track",
    group: "team",
    title: ["ติดตามงานของทีม", "Track the team's tasks", "跟进团队任务"],
    summary: ["ดูงานค้าง เกินกำหนด ภาระงานแต่ละคน และย้ายสถานะงานบนบอร์ด", "See open and overdue work, each person's load, and move tasks on the board", "查看未完成和逾期任务、每人工作量，并在看板上移动任务"],
    pages: ["/admin/work"],
    start: "/admin/work",
    minutes: 3,
    perm: "work.view",
    steps: [
      {
        title: ["งานของฉัน", "My work", "我的工作"],
        body: ["หน้านี้มี 4 แท็บ: ปฏิทินขาย (ยอดขายตามสิทธิ์ของคุณ) · ภาพรวม · รายการงาน · ปฏิทินงาน ข้อมูลงานรีเฟรชเองทุก 30 วินาที", "4 tabs: Sales calendar (sales within your access) · Overview · Task list · Task calendar. Tasks refresh every 30 seconds.", "4 个标签：销售日历（权限内销售额）· 概览 · 任务列表 · 任务日历。任务每 30 秒自动刷新。"],
      },
      {
        target: "ops-work-tabs",
        action: "click",
        title: ["เลือกแท็บ “ภาพรวม”", "Pick “Overview”", "选择「概览」"],
        body: ["กดแท็บ “ภาพรวม” จุดแดงข้างแท็บแปลว่ามีงานเกินกำหนด", "Click “Overview”; a red dot means something is overdue.", "点击「概览」；标签旁红点表示有逾期任务。"],
      },
      {
        target: "ops-work-scope",
        title: ["ของใคร", "Whose tasks", "谁的任务"],
        body: ["ของฉัน = งานที่มอบให้คุณ · ส่งต่อโดยฉัน = งานที่คุณสั่งให้คนอื่น · ทีมที่ดูแล = งานของทั้งทีม (ขึ้นเฉพาะหัวหน้า) ข้าง ๆ เลือกสาขาได้", "Mine = assigned to you · Assigned by me = tasks you gave others · My team = the whole team (leads only). Pick a branch beside it.", "我的 = 分派给你的 · 我分派的 = 你派给别人的 · 我管理的团队 = 全队任务（仅主管）。旁边可选门店。"],
      },
      {
        target: "ops-work-kpis",
        title: ["ตัวเลขที่กดได้", "Clickable counts", "可点击的数字"],
        body: ["งานที่ยังเปิด · เกินกำหนด · ครบกำหนดวันนี้ · เสร็จแล้ววันนี้ กดช่องไหนจะพาไปรายการ/ปฏิทินที่กรองไว้ให้", "Open · Overdue · Due today · Done today — click one to jump to the filtered list or calendar.", "未完成 · 已逾期 · 今日到期 · 今日已完成——点击跳转到已筛选的列表或日历。"],
        tip: ["ภาพรวมยังมี “ภาระงานของทีม” ด้านขวา เห็นว่าใครถืองานมากหรือเกินกำหนดเยอะ", "Overview also shows “Team workload” on the right — who holds the most or most overdue tasks.", "概览右侧还有「团队工作量」，可见谁任务最多或逾期最多。"],
      },
      {
        target: "ops-work-row",
        title: ["เปิดงาน", "Open a task", "打开任务"],
        body: ["กดชื่องานเพื่อดูรายละเอียด แก้สถานะ หรือส่งต่อ ปุ่มหมุดด้านขวาใช้ปักงานสำคัญไว้บนสุด ป้าย “บิลรอปิด” / “บิล → JST” คืองานที่ระบบสร้างและปิดให้เอง", "Click a task to view, change status or hand off. The pin keeps important tasks on top. Tags like “Pending bill” / “Bill → JST” are system tasks that close themselves.", "点击任务查看、改状态或转派。右侧图钉可将重要任务置顶。「待结单据」/「单据 → JST」标签为系统自动创建和关闭的任务。"],
      },
      {
        target: "ops-work-tabs",
        action: "click",
        title: ["ไปแท็บ “รายการงาน”", "Go to “Task list”", "进入「任务列表」"],
        body: ["กดแท็บ “รายการงาน”", "Click “Task list”.", "点击「任务列表」。"],
      },
      {
        target: "ops-work-status",
        title: ["กรองตามสถานะ", "Filter by status", "按状态筛选"],
        body: ["ยังเปิด · รอทำ · กำลังทำ · ติดขัด · เสร็จ · ยกเลิก · ทั้งหมด พร้อมจำนวนของแต่ละสถานะ ช่องด้านบนค้นชื่องาน/ผู้รับผิดชอบ และกรองความสำคัญได้", "Open · To do · In progress · Blocked · Done · Cancelled · All, each with a count. Above, search title/assignee and filter priority.", "未完成 · 待办 · 进行中 · 受阻 · 完成 · 取消 · 全部，各带数量。上方可搜索任务/负责人并筛选优先级。"],
      },
      {
        target: "ops-work-layout",
        title: ["มุมมองบอร์ด", "Board view", "看板视图"],
        body: ["สลับเป็น “บอร์ด” จะเห็นงานแยก 4 คอลัมน์ตามสถานะ เปลี่ยนสถานะได้จากช่องเลือกใต้การ์ดแต่ละใบ", "Switch to “Board” to see 4 status columns; change status from the selector under each card.", "切换到「看板」可见按状态分 4 列，可在每张卡片下方选择框更改状态。"],
      },
      {
        title: ["ตามงานได้ครบ!", "Fully on top of tasks!", "全面掌握任务！"],
        body: ["แท็บ “ปฏิทินงาน” แสดงงานตามวันกำหนดส่ง กดวันเพื่อดูงานของวันนั้นและสร้างงานเพิ่มได้", "The “Task calendar” tab shows tasks by due date; click a day to see them and add more.", "「任务日历」按截止日显示任务，点击日期可查看并新建任务。"],
      },
    ],
  },

  // ───────────────────────── อนุมัติ ─────────────────────────
  {
    id: "ops-approvals",
    group: "team",
    title: ["อนุมัติคำขอจากหน้าร้าน", "Approve store requests", "审批门店申请"],
    summary: ["ดูคำขอส่วนลดเกินสิทธิ์ ยกเลิกบิล คืนสินค้า ปรับสต๊อก แล้วอนุมัติหรือปฏิเสธ", "Review over-limit discounts, voids, returns and stock adjustments, then approve or reject", "查看超权限折扣、作废、退货和库存调整申请，然后批准或拒绝"],
    pages: ["/admin/approvals"],
    start: "/admin/approvals",
    minutes: 2,
    perm: "approval.view",
    steps: [
      {
        title: ["คำขออนุมัติมาจากไหน", "Where requests come from", "申请从哪里来"],
        body: ["เมื่อพนักงานทำสิ่งที่เกินสิทธิ์ เช่น ให้ส่วนลดเกินวงเงิน ยกเลิกบิล คืนสินค้า หรือปรับสต๊อก ระบบจะสร้างคำขอมาที่นี่ เห็นเฉพาะสาขาที่คุณดูแล", "When staff exceed their rights — over-limit discount, void, return, stock adjustment — a request comes here. You see only branches you manage.", "员工超出权限操作时——超额折扣、作废、退货、库存调整——申请会来到这里。只显示你负责的门店。"],
      },
      {
        target: "ops-appr-view",
        title: ["ทั้งหมด / รออนุมัติ", "All / Pending", "全部 / 待审批"],
        body: ["กด “รออนุมัติ” เพื่อเหลือเฉพาะคำขอที่ยังไม่มีใครตัดสิน", "Click “Pending” to keep only undecided requests.", "点「待审批」只保留尚未处理的申请。"],
      },
      {
        target: "ops-appr-row",
        title: ["อ่านคำขอ", "Read the request", "查看申请"],
        body: ["แต่ละแถวบอกเวลา ประเภทพร้อมเหตุผล สาขา ผู้ขอ ผู้อนุมัติ ยอดเงิน และสถานะ (รออนุมัติ/อนุมัติ/ปฏิเสธ)", "Each row: time, type with reason, branch, requester, approver, amount and status (pending/approved/rejected).", "每行：时间、类型及原因、门店、申请人、审批人、金额和状态（待审批/已批准/已拒绝）。"],
        tip: ["อ่านเหตุผลและยอดเงินก่อนตัดสินทุกครั้ง โดยเฉพาะส่วนลดและการยกเลิกบิล", "Always read the reason and amount before deciding, especially for discounts and voids.", "决定前务必看原因和金额，尤其是折扣和作废。"],
      },
      {
        target: "ops-appr-actions",
        title: ["อนุมัติ ✓ หรือ ปฏิเสธ ✕", "Approve ✓ or reject ✕", "批准 ✓ 或拒绝 ✕"],
        body: ["ปุ่มขึ้นเฉพาะคำขอที่รออนุมัติ กด ✓ เพื่ออนุมัติ หรือ ✕ เพื่อปฏิเสธ ชื่อคุณจะถูกบันทึกเป็นผู้อนุมัติ", "Buttons appear only on pending requests. Click ✓ to approve or ✕ to reject; your name is recorded as approver.", "按钮仅在待审批申请上出现。点 ✓ 批准或 ✕ 拒绝，你的名字会记录为审批人。"],
        tip: ["ไม่แน่ใจ ให้โทรถามหน้าร้านก่อน การตัดสินถูกบันทึกและย้อนดูได้", "If unsure, call the store first — every decision is recorded and reviewable.", "不确定时先致电门店，每个决定都有记录可查。"],
      },
      {
        title: ["อนุมัติเรียบร้อย!", "Done!", "审批完成！"],
        body: ["ใบโอนย้ายมีขั้นอนุมัติของตัวเองในหน้าโอนย้ายสินค้า ส่วนประวัติการตัดสินทั้งหมดดูได้ใน Audit log", "Transfers have their own approval step on the Transfers page; all decisions are also in the Audit log.", "调拨单在调拨页有自己的审批步骤；所有决定也可在审计日志中查看。"],
      },
    ],
  },

  // ───────────────────────── บันทึกการแก้ไข ─────────────────────────
  {
    id: "ops-activity",
    group: "team",
    title: ["ดูบันทึกการแก้ไขหลังบ้าน", "Review the backend activity log", "查看后台操作日志"],
    summary: ["ใครเพิ่ม/แก้/ลบอะไรในหลังบ้าน ฟิลด์ไหน จากค่าไหนเป็นค่าไหน เมื่อไร", "Who added, edited or deleted what in the backend — which field, from what to what, and when", "谁在后台新增/编辑/删除了什么——哪个字段、从何值改为何值、何时"],
    pages: ["/admin/activity"],
    start: "/admin/activity",
    minutes: 2,
    perm: "audit.view",
    steps: [
      {
        title: ["ทุกการแก้ไขมีร่องรอย", "Every edit leaves a trace", "每次修改都有痕迹"],
        body: ["เมื่อมีคนแก้ข้อมูลหลังบ้าน เช่น สาขา พนักงาน สิทธิ์ สินค้า แบรนด์ หรือเครื่อง EDC ระบบเก็บว่าใครแก้ แก้ฟิลด์ไหน ค่าก่อน-หลัง และเวลา", "When someone edits backend data — branches, staff, permissions, products, brands, EDC terminals — the system records who, which fields, before/after values and when.", "有人修改后台数据（门店、员工、权限、商品、品牌、EDC 终端）时，系统记录操作人、字段、修改前后值和时间。"],
        tip: ["คนที่มีสิทธิ์ดู audit เห็นของทุกคน คนอื่นเห็นเฉพาะของตัวเอง", "People with audit permission see everyone's; others see only their own.", "有审计权限的人可看全部，其他人只看自己的。"],
      },
      {
        target: "ops-act-filters",
        title: ["กรองบันทึก", "Filter the log", "筛选日志"],
        body: ["ค้นด้วยชื่อ ฟิลด์ หรือค่า แล้วกรองตามคน ประเภทข้อมูล และการกระทำ (เพิ่ม · แก้ไข · ลบ)", "Search by name, field or value, then filter by person, data type and action (Created · Edited · Deleted).", "按姓名、字段或值搜索，再按人员、数据类型和动作（新增 · 编辑 · 删除）筛选。"],
      },
      {
        target: "ops-act-row",
        action: "click",
        title: ["เปิดดูการเปลี่ยนแปลง", "Open the changes", "展开变更"],
        body: ["แต่ละแถวบอกผู้แก้ ป้ายการกระทำ ประเภท ชื่อรายการ เวลา และจำนวนฟิลด์ที่เปลี่ยน กดแถวเพื่อกางรายละเอียด", "Each row shows who, the action tag, type, item, time and number of fields changed. Click to expand.", "每行显示操作人、动作标签、类型、对象、时间和变更字段数。点击展开。"],
      },
      {
        target: "ops-act-diff",
        title: ["ค่าก่อน → ค่าหลัง", "Before → after", "修改前 → 修改后"],
        body: ["ค่าเดิมขีดฆ่าสีแดง ลูกศร แล้วค่าใหม่สีเขียว ถ้าเป็นการเพิ่มใหม่ จะเห็นแค่ค่าที่ตั้งไว้", "Old value struck through in red, an arrow, then the new value in green. For new items you see just the set values.", "旧值红色删除线，箭头，新值绿色。新增项只显示设定值。"],
      },
      {
        target: "ops-act-export",
        title: ["ดาวน์โหลด & แชร์", "Download & share", "下载与分享"],
        body: ["ดาวน์โหลดหรือแชร์รายการที่กรองอยู่ พร้อมคอลัมน์การเปลี่ยนแปลงแบบ ฟิลด์: เดิม→ใหม่", "Download or share the filtered rows, including a changes column as field: old→new.", "下载或分享当前筛选的记录，变更列格式为 字段: 旧→新。"],
      },
      {
        title: ["ตรวจย้อนได้เสมอ!", "Always traceable!", "随时可追溯！"],
        body: ["ถ้าต้องดูเหตุการณ์หน้าร้าน เช่น ขาย ยกเลิกบิล เปิดลิ้นชัก ให้ใช้ Audit log", "For store events like sales, voids or drawer opens, use the Audit log.", "门店事件（销售、作废、开钱箱）请用审计日志查看。"],
      },
    ],
  },

  // ───────────────────────── Audit log ─────────────────────────
  {
    id: "ops-audit",
    group: "team",
    title: ["ตรวจเหตุการณ์ใน Audit log", "Investigate with the Audit log", "用审计日志排查事件"],
    summary: ["ไล่ดูการขาย ยกเลิกบิล คืนเงิน เปิดลิ้นชัก ปรับราคา/สต๊อก ฯลฯ แบบแก้หรือลบไม่ได้", "Trace sales, voids, refunds, drawer opens, price/stock changes and more — records can't be edited or deleted", "追查销售、作废、退款、开钱箱、改价/库存等事件——记录不可修改或删除"],
    pages: ["/admin/audit"],
    start: "/admin/audit",
    minutes: 3,
    perm: "audit.view",
    steps: [
      {
        title: ["บันทึกที่แก้ไม่ได้", "A record no one can change", "不可更改的记录"],
        body: ["Audit log เก็บทุกเหตุการณ์สำคัญแบบเพิ่มอย่างเดียว (append-only) ไม่มีใครแก้หรือลบได้ ใช้ตอบคำถามว่า “ใครทำอะไร ที่สาขาไหน เมื่อไร”", "The Audit log stores every key event append-only — nobody can edit or delete it. Use it to answer “who did what, where, when”.", "审计日志以只增方式（append-only）保存所有关键事件，任何人都无法修改或删除。用于回答「谁、在哪、何时、做了什么」。"],
      },
      {
        target: "ops-audit-range",
        title: ["ช่วงเวลา", "Time range", "时间范围"],
        body: ["เลือก วันนี้ · 7D · 30D · ทั้งหมด (ค่าเริ่มต้น 7 วัน)", "Choose Today · 7D · 30D · All (default 7 days).", "选择 今天 · 7D · 30D · 全部（默认 7 天）。"],
      },
      {
        target: "ops-audit-action",
        title: ["ประเภทเหตุการณ์", "Event type", "事件类型"],
        body: ["กรองเฉพาะเหตุการณ์ที่สงสัย เช่น ยกเลิกบิล คืนเงิน ส่วนลด แก้ราคา เปิดลิ้นชัก ปรับเงิน ปรับสต๊อก หรือเปลี่ยนสิทธิ์ผู้ใช้", "Filter to the event you suspect: void, refund, discount, price override, drawer, cash adjust, stock adjust or user permission.", "筛选可疑事件：作废、退款、折扣、改价、开钱箱、现金调整、库存调整或用户权限。"],
        tip: ["ป้ายสีแดงคือเหตุการณ์เสี่ยง เช่น ยกเลิกบิล แก้ราคา ปรับเงิน เปลี่ยนสิทธิ์ ควรตรวจเป็นประจำ", "Red tags are risky events (void, price override, cash adjust, permission change) — review them regularly.", "红色标签为高风险事件（作废、改价、现金调整、权限变更），应定期检查。"],
      },
      {
        target: "ops-audit-search",
        title: ["ค้นเลขอ้างอิงหรือพนักงาน", "Search ref or employee", "搜索参考号或员工"],
        body: ["พิมพ์เลขบิล/เลขอ้างอิง หรือชื่อพนักงาน เพื่อดูทุกเหตุการณ์ที่เกี่ยวข้อง", "Type a bill/reference number or employee name to see every related event.", "输入单号/参考号或员工姓名，查看所有相关事件。"],
      },
      {
        target: "ops-audit-row",
        action: "click",
        title: ["เปิดรายละเอียด", "Open details", "打开详情"],
        body: ["แถวบอกเวลา (ถึงวินาที) การกระทำ พนักงาน สาขา Ref ยอดเงิน และสรุปสั้น ไอคอนไวไฟขีดฆ่า = ทำตอนออฟไลน์ กดแถวเพื่อดูเต็ม", "Rows show time (to the second), action, employee, branch, ref, amount and a short summary. A crossed Wi-Fi icon = done offline. Click for full details.", "行显示时间（精确到秒）、动作、员工、门店、参考号、金额和摘要。划线 Wi-Fi 图标 = 离线操作。点击查看完整详情。"],
      },
      {
        target: "ops-audit-detail",
        title: ["อ่านรายละเอียดเหตุการณ์", "Read the event details", "查看事件详情"],
        body: ["เห็นผู้ทำ สาขา เวลา อ้างอิง ยอดเงิน ค่าก่อน → หลัง (ถ้ามี) และข้อมูลประกอบ เช่น เหตุผล จำนวน วิธีชำระ", "See who, branch, time, reference, amount, before → after (if any) and supporting data like reason, quantity, payment methods.", "可见操作人、门店、时间、参考号、金额、修改前 → 后（如有）及原因、数量、支付方式等附加信息。"],
      },
      {
        target: "ops-audit-export",
        title: ["ส่งออกเป็นหลักฐาน", "Export as evidence", "导出为证据"],
        body: ["CSV หรือ PDF ดาวน์โหลดรายการที่กรองอยู่ ใช้แนบรายงานตรวจสอบหรือส่งฝ่ายบัญชี", "CSV or PDF downloads the filtered events — attach to an investigation or send to accounting.", "CSV 或 PDF 下载当前筛选的事件，可附在调查报告或交给财务。"],
      },
      {
        title: ["ตรวจสอบได้ทุกเหตุการณ์!", "Every event is checkable!", "每个事件都可核查！"],
        body: ["การแก้ข้อมูลหลังบ้านรายฟิลด์ (สาขา สินค้า สิทธิ์) ดูได้ละเอียดกว่าใน “บันทึกการแก้ไข”", "For field-level backend edits (branches, products, permissions), the “Activity log” shows more detail.", "后台字段级修改（门店、商品、权限）可在「操作日志」中查看更详细内容。"],
      },
    ],
  },
];
