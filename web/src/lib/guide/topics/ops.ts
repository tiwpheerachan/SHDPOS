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
        action: "input",
        expect: { minLength: 3, example: "POS" },
        title: ["ค้นหาเลขเอกสารหรือลูกค้า", "Search by number or party", "按单号或客户搜索"],
        body: ["พิมพ์เลขเอกสาร ชื่อลูกค้า หรือชื่อสาขาปลายทาง (สำหรับใบโอน) รายการจะกรองทันที\nลองพิมพ์ในช่องค้นหาเพื่อฝึก — แค่กรองรายการ ไม่เปลี่ยนข้อมูลใด ๆ", "Type a document number, customer name, or destination branch (for transfers) — the list filters instantly.\nTry typing in the search box to practise — it only filters, nothing is changed.", "输入单号、客户名或调入门店（调拨单），列表即时筛选。\n试着在搜索框输入练习——仅筛选，不会改动任何数据。"],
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
        action: "input",
        expect: { minLength: 3, example: "POS" },
        title: ["ค้นเลขบิลหรือรหัสคูปอง", "Search bill or coupon code", "搜索单号或优惠码"],
        body: ["พิมพ์เลขบิล หรือรหัสคูปอง/รหัสโปร เพื่อดูทุกบิลที่ใช้โค้ดนั้น\nลองพิมพ์ในช่องค้นหาเพื่อฝึก — แค่กรองรายการ ไม่เปลี่ยนข้อมูลใด ๆ", "Type a bill number or coupon/promo code to see every bill that used it.\nTry typing in the search box to practise — it only filters, nothing is changed.", "输入单号或优惠码/促销码，查看使用该码的所有单据。\n试着在搜索框输入练习——仅筛选，不会改动任何数据。"],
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
    summary: ["ไล่ตรวจตัวเลข เคลียร์รายการค้าง 4 อย่าง แล้วปิดงวดของสาขา เพื่อล็อกไม่ให้บันทึกย้อนหลังและเก็บรายงานเป็น version", "Check the figures, clear the 4 kinds of open items, then close the branch's month to lock backdating and save a report version", "核对数字、处理 4 类待办项，再关闭门店当月期间，锁定补录并保存报告 version"],
    pages: ["/admin/periods"],
    start: "/admin/periods",
    minutes: 7,
    perm: "period.close",
    steps: [
      {
        title: ["ทำไมต้องปิดงวด", "Why close a period", "为什么要结账"],
        body: ["ปิดงวดแล้ว บิล การเคลื่อนไหวสต๊อก และเงินเข้า-ออกลิ้นชัก ที่ลงวันที่ในเดือนนั้น บันทึกเพิ่มไม่ได้อีก ตัวเลขที่ส่งบัญชีจึงไม่เปลี่ยนเองภายหลัง\nปิดทีละสาขา ทีละเดือน และปิดได้หลังสิ้นเดือนแล้วเท่านั้น (เดือนปัจจุบันยังปิดไม่ได้)", "Once closed, bills, stock movements and drawer cash in/out dated in that month can't be added, so figures sent to accounting don't drift later.\nClose one branch and one month at a time, and only after the month has ended (the current month can't be closed).", "结账后，日期在该月的单据、库存变动和钱箱进出不能再录入，交给财务的数字不会再变。\n按门店、按月逐一结账，且只能在月末之后（当月不能结账）。"],
        tip: ["ลำดับที่แนะนำ: ① เคลียร์รายการค้าง ② ตรวจยอดและสมการสต๊อก ③ ดาวน์โหลด Excel ④ ปิดงวด", "Suggested order: ① clear open items ② check totals and the stock equation ③ download Excel ④ close.", "建议顺序：① 处理待办项 ② 核对金额与库存等式 ③ 下载 Excel ④ 结账。"],
      },
      {
        target: "ops-period-branch",
        title: ["① เลือกสาขา", "① Choose the branch", "① 选择门店"],
        body: ["เลือกสาขาที่จะปิดงวด ทั้งหน้า (รายการเดือน ตัวเลข และรายการค้าง) จะเปลี่ยนตามสาขานี้\nถ้าดูแลหลายสาขา ต้องปิดให้ครบทุกสาขาทีละสาขา", "Pick the branch to close; the whole page (months, figures, open items) switches to it.\nIf you manage several branches, close each one separately.", "选择要结账的门店，整页（月份、数字、待办项）随之切换。\n若负责多家门店，需逐一结账。"],
      },
      {
        target: "ops-period-list",
        title: ["② เลือกเดือน", "② Choose the month", "② 选择月份"],
        body: ["รายการแสดง 12 เดือนล่าสุด และเปิดมาที่เดือนที่แล้วให้อัตโนมัติ\nกุญแจเขียว “ปิดแล้ว · vX” = ปิดแล้ว · สีส้ม “จบเดือนแล้ว · รอปิด” = ต้องปิด · สีเทา “งวดปัจจุบัน” = ยังปิดไม่ได้", "The list shows the last 12 months and opens on last month automatically.\nGreen lock “Closed · vX” = closed · orange “Month ended · awaiting close” = to close · grey “Current period” = can't close yet.", "列表显示最近 12 个月，并自动打开上个月。\n绿色锁「已结账 · vX」= 已结 · 橙色「月份已结束 · 待结账」= 需结账 · 灰色「当前期间」= 尚不能结账。"],
        tip: ["เห็นเดือนเก่าสีส้มค้างหลายเดือน = งวดตกค้าง ควรไล่ปิดจากเดือนเก่าสุดก่อน", "Several old orange months = backlog; close the oldest first.", "若有多个旧月份为橙色 = 积压，应从最早的月份开始结账。"],
      },
      {
        target: "ops-period-head",
        title: ["③ ดูสถานะหัวงวด", "③ Check the period header", "③ 查看期间标题"],
        body: ["ป้าย “ยังไม่ปิด” = พร้อมให้ปิด · “ปิดแล้ว vX” พร้อมชื่อผู้ปิดและเวลา · ถ้าเคยเปิดใหม่ จะเห็นชื่อผู้เปิดและเหตุผลด้วย\nปุ่ม Excel และปุ่ม “ปิดงวด” อยู่ด้านขวาของแถบนี้", "“Not closed” = ready to close · “Closed vX” with who and when · if it was reopened you'll also see who and why.\nThe Excel and “Close period” buttons sit on the right of this bar.", "「未结账」= 可结账 ·「已结账 vX」及结账人、时间 · 若曾重新开启，也会显示开启人与原因。\nExcel 与「结账」按钮在此栏右侧。"],
      },
      {
        target: "ops-period-checks",
        title: ["④ ตรวจรายการค้าง (ต้องเป็น 0)", "④ Open items (must be 0)", "④ 待办项（须为 0）"],
        body: ["กล่องนี้ขึ้นเฉพาะเดือนที่จบแล้วและยังไม่ปิด มี 4 ข้อ:\n• กะที่ยังไม่ปิด → ให้สาขาปิดกะที่หน้าร้าน\n• คำขอคืน/ยกเลิกบิลที่รออนุมัติ → อนุมัติหรือปฏิเสธในหน้าคืนสินค้า\n• บิลค้างส่งที่ยังไม่ลงบัญชี → ปิดบิลที่หน้า “บิลรอปิด”\n• รอบนับสต๊อกที่ยังไม่ปิด → ปิดรอบนับให้เสร็จ\nเขียว ✓ = ผ่าน · ส้ม ⚠ = ยังค้าง", "This box shows only for ended, unclosed months. 4 checks:\n• Open shifts → have the store close the shift at the till\n• Return/void requests awaiting approval → approve or reject on the Returns page\n• Deferred bills not yet posted → close them on “Pending bills”\n• Open stock counts → finish the count\nGreen ✓ = OK · orange ⚠ = still open", "此框仅在已结束且未结账的月份显示，共 4 项：\n• 未关闭班次 → 让门店在收银端交班\n• 待审批的退货/作废申请 → 在退货页批准或拒绝\n• 未入账的待发货单据 → 在「待结单据」结单\n• 未关闭的盘点 → 完成盘点\n绿色 ✓ = 通过 · 橙色 ⚠ = 未处理"],
        tip: ["ระบบนับรายการค้างที่เกิดก่อนสิ้นเดือนนั้น ถ้ายังมีค้างแม้ข้อเดียว จะปิดไม่ได้ทั้งในหน้าจอและที่เซิร์ฟเวอร์", "Open items created before that month end are counted. Even one open item blocks closing, both on screen and on the server.", "系统统计该月末之前产生的待办项。只要有一项未处理，界面和服务器都不允许结账。"],
      },
      {
        target: "ops-period-net",
        title: ["⑤ ตรวจยอดขายสุทธิ", "⑤ Check net sales", "⑤ 核对销售净额"],
        body: ["ยอดขาย (จำนวนบิล ไม่รวมบิลยกเลิก) − คืนเงินจากการรับคืน − ใบลดหนี้ส่วนลด = ยอดขายสุทธิ ใต้ช่องสุดท้ายคือภาษีขายสุทธิ\nเทียบกับยอดที่สาขารายงานหรือรายงานยอดขายของเดือนเดียวกัน", "Sales (bill count, excluding voids) − refunds from returns − discount credit notes = net sales; net output VAT sits under the last tile.\nCompare with what the branch reported or the sales report for the same month.", "销售额（单数，不含作废）− 退货退款 − 折扣贷项单 = 销售净额，最后一格下方为销项税净额。\n与门店上报或同月销售报表对比。"],
        tip: ["ยอดขายนับตามวันขายจริงของบิล บิลขายก่อน-ปิดทีหลังจึงลงเดือนที่ขายจริง ไม่ใช่เดือนที่กดปิดบิล", "Sales count by each bill's actual sale date, so a sell-now-close-later bill lands in the month it was sold, not the month it was closed.", "销售按单据实际销售日期计算，先售后补的单据计入实际销售月份，而非结单月份。"],
      },
      {
        target: "ops-period-detail",
        title: ["⑥ ยอดที่ไม่หักซ้ำ & รับชำระตามช่องทาง", "⑥ No double deduction & payments by method", "⑥ 不重复扣减与按方式收款"],
        body: ["บิลยกเลิกแสดงแยก ไม่นับในยอดขาย · ใบลดหนี้จากการรับคืนเป็นแค่อ้างอิง (เงินคืนอยู่ในใบรับคืนแล้ว)\nด้านล่างแยกเงินตามวิธีรับชำระและเงินเข้า-ออกลิ้นชัก ใช้เทียบกับเงินเข้าบัญชี เช่น ยอดบัตรควรตรงกับการกระทบยอด EDC", "Voids are listed separately and not counted · return credit notes are reference only (the refund is already in the return doc).\nBelow, money is split by payment method and drawer cash in/out — compare with bank deposits, e.g. card totals vs the EDC reconciliation.", "作废单据单列不计入 · 退货贷项单仅供参考（退款已含在退货单）。\n下方按收款方式和钱箱进出拆分，可与银行入账对比，如刷卡合计应与 EDC 对账一致。"],
      },
      {
        target: "ops-period-stock",
        title: ["⑦ ตรวจสมการสต๊อก", "⑦ Check the stock equation", "⑦ 核对库存等式"],
        body: ["ยกมาต้นงวด ± การเคลื่อนไหวแต่ละประเภท = คงเหลือปลายงวด (หน่วยเป็นชิ้น) บรรทัดล่างขึ้น ✓ สมดุล หรือ ✗ ไม่สมดุล", "Opening ± each movement type = closing (in units). The bottom line shows ✓ Balanced or ✗ Out of balance.", "期初 ± 各类变动 = 期末（单位：件）。底行显示 ✓ 平衡 或 ✗ 不平衡。"],
        tip: ["ถ้ามีข้อความสีส้มเรื่อง SKU ไม่ตรง stock card มักมาจากยอดตั้งต้น/ยอดจากคลังกลางที่ไม่มีรายการเคลื่อนไหว ให้แจ้งทีมสต๊อกตรวจในสมุดสต๊อก", "An orange note about SKUs not matching the stock card usually comes from opening/central-warehouse balances without movements — ask the stock team to check the stock ledger.", "若出现 SKU 与库存卡不符的橙色提示，通常来自无变动记录的期初/中央仓余额，请库存团队在库存账本中核查。"],
      },
      {
        target: "ops-period-excel",
        title: ["⑧ ดาวน์โหลด Excel ไว้ก่อน", "⑧ Download Excel first", "⑧ 先下载 Excel"],
        body: ["กด Excel ได้ไฟล์สรุปงวด: สาขา งวด สถานะ ยอดขาย หักคืน/ลดหนี้ ยอดสุทธิ VAT บิลยกเลิก รับชำระตามช่องทาง และสต๊อกยกมา-คงเหลือ ส่งให้ฝ่ายบัญชีตรวจก่อนปิดได้", "Excel gives a period summary: branch, period, status, sales, returns/credit notes, net, VAT, voids, payments by method and opening/closing stock — send it to accounting to review before you close.", "点 Excel 获得期间汇总：门店、期间、状态、销售、退货/贷项、净额、增值税、作废、按方式收款及期初/期末库存，可在结账前交财务审核。"],
        tip: ["ไฟล์ที่ดาวน์โหลดตอนดู version เก่า ชื่อไฟล์จะมี -vX ต่อท้าย อย่าสับสนกับยอดสด", "When downloaded while viewing an old version, the file name ends with -vX — don't mix it up with live figures.", "查看旧 version 时下载的文件名末尾带 -vX，勿与实时数据混淆。"],
      },
      {
        target: "ops-period-close-btn",
        action: "click",
        title: ["⑨ กด “ปิดงวด”", "⑨ Click “Close period”", "⑨ 点击「结账」"],
        body: ["ปุ่มนี้ขึ้นเฉพาะคนที่มีสิทธิ์ปิดงวด และกดได้เมื่อเดือนนั้นจบแล้ว กดเพื่อเปิดหน้าต่างยืนยัน (ยังไม่ปิดจนกว่าจะกดยืนยัน)", "Only people allowed to close periods see this button, and it works only once the month has ended. Click to open the confirm window (nothing closes until you confirm).", "只有有结账权限的人能看到此按钮，且月份结束后才能点击。点击打开确认窗口（确认前不会结账）。"],
      },
      {
        target: "ops-period-close-form",
        action: "input",
        expect: { minLength: 5, example: "ตรวจยอดกับบัญชีแล้ว" },
        title: ["⑩ ฝึกพิมพ์หมายเหตุ", "⑩ Practise the note", "⑩ 练习填写备注"],
        body: ["หน้าต่างแสดงยอดขายสุทธิ ภาษีขายสุทธิ และเลข version ที่จะได้อีกครั้ง ลองพิมพ์หมายเหตุสั้น ๆ เช่น ผู้ตรวจหรือเลขเอกสารอ้างอิง (ไม่บังคับ)\nการพิมพ์ยังไม่ปิดงวด — ถ้าแค่ฝึก ให้กด “ยกเลิก”", "The window repeats net sales, net VAT and the version number you'll get. Try typing a short note, e.g. who checked it or a reference (optional).\nTyping doesn't close anything — if you're only practising, click “Cancel”.", "窗口再次显示销售净额、销项税净额和将生成的 version 号。试着填写简短备注，如核对人或参考单号（可选）。\n输入不会结账——仅练习时请点「取消」。"],
        tip: ["ถ้ายังมีรายการค้าง หน้าต่างจะบอกจำนวนและปุ่ม “ยืนยันปิดงวด” จะกดไม่ได้", "If anything is still open, the window shows the count and “Confirm close” stays disabled.", "若仍有待办项，窗口会显示数量，「确认结账」无法点击。"],
      },
      {
        title: ["⑪ กด “ยืนยันปิดงวด” เมื่อพร้อมจริง", "⑪ Click “Confirm close” when truly ready", "⑪ 真正就绪时点「确认结账」"],
        body: ["ปุ่ม “ยืนยันปิดงวด” คือปุ่มที่ปิดงวดจริง ระบบขึ้นข้อความ “ปิดงวด … แล้ว (version N)” เดือนนั้นเปลี่ยนเป็นกุญแจเขียว", "“Confirm close” is what really closes the period. You'll see “Closed … (version N)” and the month turns into a green lock.", "「确认结账」才会真正结账。系统提示「… 已结账（version N）」，该月份变为绿色锁。"],
        tip: ["ถ้าขึ้นว่าปิดไม่สำเร็จ ให้อ่านข้อความ: มักเป็นเดือนยังไม่จบ มีรายการค้าง หรือไม่มีสิทธิ์", "If closing fails, read the message — usually the month hasn't ended, items are open, or you lack permission.", "若结账失败请阅读提示：通常是月份未结束、有待办项或没有权限。"],
      },
      {
        target: "ops-period-versions",
        title: ["⑫ รายงานที่ปิดไว้", "⑫ Closed reports", "⑫ 已结账报告"],
        body: ["ทุกครั้งที่ปิด ระบบเก็บภาพรายงาน ณ ตอนนั้นเป็น version (v1, v2 …) พร้อมยอดขายสุทธิ ผู้ปิด เวลา และหมายเหตุ กดเพื่อดูย้อนหลังได้", "Each close saves a snapshot version (v1, v2 …) with net sales, who closed it, when and the note. Click one to view it.", "每次结账都把当时的报告保存为 version（v1、v2 …），含销售净额、结账人、时间与备注。点击即可查看。"],
      },
      {
        title: ["⑬ หลังปิดแล้วเกิดอะไรขึ้น", "⑬ What happens after closing", "⑬ 结账之后会怎样"],
        body: ["ถ้ามีใครพยายามบันทึกบิล/สต๊อก/เงินลิ้นชักที่ลงวันที่ในเดือนที่ปิด ระบบจะปฏิเสธพร้อมข้อความว่างวดนี้ปิดแล้ว\nทางเลือกคือ บันทึกเป็นรายการปรับปรุงในงวดปัจจุบัน หรือให้ผู้มีสิทธิ์ “เปิดงวดใหม่” (มีเหตุผลกำกับ)", "Anyone trying to save a bill, stock movement or drawer cash dated in the closed month is refused with a “period closed” message.\nOptions: record an adjustment in the current period, or have someone with permission reopen the period (with a reason).", "任何人尝试录入日期在已结账月份的单据/库存/钱箱记录都会被拒绝，并提示期间已结账。\n可选：在当前期间做调整记录，或由有权限者「重新开启」（需填原因）。"],
        tip: ["รายการคืน/ลดหนี้ที่ทำวันนี้ ลงงวดปัจจุบันเสมอ จึงไม่ติดล็อกของเดือนที่ปิดแล้ว", "Returns/credit notes made today always go to the current period, so they aren't blocked by the closed month.", "今天做的退货/贷项单总是计入当前期间，因此不受已结账月份锁定的影响。"],
      },
      {
        title: ["ปิดงวดเรียบร้อย!", "Period closed!", "结账完成！"],
        body: ["ทำซ้ำกับสาขาอื่นให้ครบ ถ้าต้องแก้ข้อมูลในงวดที่ปิดแล้ว ดูเรื่อง “เปิดงวดใหม่ & ดูรายงานแต่ละ version”", "Repeat for every other branch. To fix data in a closed period, see “Reopen a period & view report versions”.", "对其他门店重复操作。如需修改已结账期间的数据，请看「重新开启期间与查看各 version 报告」。"],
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
        title: ["สัญญาณว่างวดปิดแล้ว", "Sign that the period is closed", "期间已结账的信号"],
        body: ["ถ้าบันทึกบิล สต๊อก หรือเงินลิ้นชักที่ลงวันที่ในเดือนที่ปิด ระบบจะปฏิเสธพร้อมข้อความว่า “งวดนี้ปิดแล้ว — ขอเปิดงวดใหม่จากผู้มีสิทธิ์ หรือบันทึกเป็นรายการปรับปรุงในงวดปัจจุบัน”\nถ้าเป็นการแก้เล็กน้อยที่บัญชียอมให้ลงเดือนนี้ได้ ให้ลงงวดปัจจุบันแทน ไม่ต้องเปิดงวด", "Saving a bill, stock movement or drawer cash dated in a closed month is refused with “period closed — ask someone with permission to reopen it, or record an adjustment in the current period”.\nIf accounting accepts the fix in this month, record it in the current period instead — no reopen needed.", "录入日期在已结账月份的单据、库存或钱箱记录会被拒绝，并提示「期间已结账——请有权限者重新开启，或在当前期间做调整记录」。\n若财务同意在本月入账，直接记入当前期间即可，无需重新开启。"],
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
        target: "ops-period-reopen-form",
        action: "input",
        expect: { minLength: 5, example: "ลงบิลตกหล่นของวันที่ 28" },
        title: ["ฝึกเขียนเหตุผล", "Practise the reason", "练习填写原因"],
        body: ["ลองพิมพ์เหตุผลที่ชัดเจนว่าจะแก้อะไร อย่างน้อย 5 ตัวอักษร เช่น “ลงบิลตกหล่นของวันที่ 28” ปุ่ม “ยืนยันเปิดงวด” จะกดได้เมื่อเหตุผลยาวพอ\nการพิมพ์ยังไม่เปิดงวด — ถ้าแค่ฝึกให้กด “ยกเลิก”", "Try typing a clear reason for the fix, at least 5 characters, e.g. “post a missed bill from the 28th”. “Confirm reopen” enables once the reason is long enough.\nTyping doesn't reopen anything — click “Cancel” if only practising.", "试着填写清楚的修正原因，至少 5 个字符，如「补录 28 日漏记的单据」。原因够长后「确认重新开启」才可点击。\n输入不会重新开启——仅练习请点「取消」。"],
        tip: ["เหตุผลแบบ “แก้ไข” หรือ “ปรับ” สั้น ๆ ไม่ช่วยใครตรวจย้อน — บอกวันที่ เลขบิล หรือสิ่งที่ตกหล่น", "Vague reasons like “fix” help nobody later — name the date, bill number or what was missed.", "「修改」之类的模糊原因无助于追溯——请写明日期、单号或遗漏内容。"],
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
        action: "input",
        expect: { minLength: 2, example: "0453" },
        title: ["ค้นหา & กรอง", "Search & filter", "搜索与筛选"],
        body: ["ค้นด้วยสาขา TID หรือ MID กรองธนาคาร สาขา และสถานะ (ค่าเริ่มต้นซ่อนเครื่องที่เลิกใช้)\nลองพิมพ์ในช่องค้นหาเพื่อฝึก — แค่กรองรายการ ไม่เปลี่ยนข้อมูลใด ๆ", "Search by branch, TID or MID; filter by bank, branch and status (retired terminals hidden by default).\nTry typing in the search box to practise — it only filters, nothing is changed.", "按门店、TID 或 MID 搜索；按银行、门店和状态筛选（默认隐藏已停用终端）。\n试着在搜索框输入练习——仅筛选，不会改动任何数据。"],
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
        action: "input",
        expect: { pattern: "^\\d{1,2}(\\.\\d{1,2})?$", example: "1.60" },
        title: ["กรอกตามสัญญา", "Fill per the contract", "按合同填写"],
        body: ["เลือกธนาคาร บริการ (ผ่อนต้องเลือกจำนวนเดือน) ประเภทบัตร ใส่อัตรา % ค่าคงที่ต่อรายการ วันที่มีผล และติ๊กถ้าธนาคารคิด VAT 7% บนค่าธรรมเนียม ช่องตัวอย่างคำนวณค่าธรรมเนียมจากยอด 10,000 บาทให้ดู\nลองพิมพ์อัตรา % เช่น 1.60 เพื่อดูช่องตัวอย่างคำนวณเปลี่ยนตาม — ยังไม่บันทึกจนกว่าจะกด “บันทึก” (ถ้าแค่ฝึกให้กด “ยกเลิก”)", "Choose bank, service (installments need months), card type; enter rate %, fixed fee per transaction, effective date; tick if the bank adds 7% VAT on the fee. The example shows the fee on a 10,000 THB charge.\nTry typing a rate such as 1.60 and watch the example fee update — nothing is saved until you click “Save” (click “Cancel” if only practising).", "选择银行、服务（分期需选月数）、卡类型；填写费率 %、每笔固定费、生效日期；若银行对手续费加收 7% VAT 请勾选。示例显示 10,000 泰铢的手续费。\n试着输入费率如 1.60，示例手续费会随之变化——点「保存」前不会保存（仅练习请点「取消」）。"],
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
        action: "input",
        expect: { pattern: "^\\d+(\\.\\d{1,2})?$", example: "1990" },
        title: ["กรอกรายการ", "Fill in the charge", "填写交易"],
        body: ["เลือกเครื่อง (แสดงเฉพาะเครื่องที่ใช้งานและยืนยันแล้ว) วิธีชำระตามบริการของเครื่อง จำนวนเงิน เลขบิลถ้ามี และจำนวนเดือนถ้าผ่อน แล้วกด “สร้าง (รอผล)”\nลองพิมพ์จำนวนเงิน เช่น 1990 — รายการยังไม่ถูกสร้างจนกว่าจะกด “สร้าง (รอผล)” (ถ้าแค่ฝึกให้กด “ยกเลิก”)", "Pick a terminal (only installed, verified ones), a method from its services, amount, bill number if any, and months for installments. Then click “Create · pending”.\nTry typing an amount such as 1990 — nothing is created until you click “Create · pending” (click “Cancel” if only practising).", "选择终端（仅显示使用中且已确认的）、该终端支持的方式、金额、单号（如有）及分期月数，然后点「创建」。\n试着输入金额如 1990——点「创建」前不会建立交易（仅练习请点「取消」）。"],
        tip: ["ถ้าสร้างซ้ำด้วยรหัสเดิม ระบบจะเตือน “รายการซ้ำ” และไม่สร้างใหม่", "Re-submitting with the same op_key shows “Duplicate blocked” and creates nothing.", "用同一 op_key 重复提交会提示「已防重复」且不新建。"],
      },
      {
        target: "ops-pay-record",
        title: ["บันทึกผลจากสลิป", "Record the slip result", "按小票记录结果"],
        body: ["แถวสีส้มคือรายการรอผล/ต้องตรวจสอบ กด “บันทึกผล” เลือก อนุมัติ · ปฏิเสธ · ตรวจสอบ ถ้าอนุมัติให้ใส่รหัสอนุมัติและเลขอ้างอิงจากสลิป", "Orange rows are pending/error. Click “Record”, choose Approved · Declined · Error; for approved, enter the approval code and reference from the slip.", "橙色行为待处理/需核查。点「记录」选择 批准 · 拒绝 · 核查；批准时填写小票上的批准码和参考号。"],
        tip: ["รหัสอนุมัติใช้จับคู่กับ statement ธนาคารในแท็บสรุปรายวัน กรอกให้ตรงสลิป", "The approval code is what matches the bank statement in Daily close — copy it exactly.", "批准码用于在日结中与银行对账单匹配，请按小票准确填写。"],
      },
      {
        target: "ops-pay-resolve-form",
        action: "input",
        expect: { pattern: "^[A-Za-z0-9]{6}$", example: "123456" },
        title: ["ฝึกกรอกรหัสอนุมัติ", "Practise the approval code", "练习填写批准码"],
        body: ["ในหน้าต่างบันทึกผล เลือก “อนุมัติ” แล้วลองพิมพ์รหัสอนุมัติ 6 หลักตามสลิป (ช่องแรก) และเลขอ้างอิง (Ref) ถ้ามี\nผลยังไม่ถูกบันทึกจนกว่าจะกด “บันทึก” — ถ้าแค่ฝึกให้กด “ยกเลิก”", "In the Record window choose “Approved”, then try typing the slip's 6-character approval code (first box) and the reference if any.\nNothing is saved until you click “Save” — click “Cancel” if only practising.", "在记录窗口选「批准」，试着输入小票上 6 位批准码（第一个框）及参考号（如有）。\n点「保存」前不会保存——仅练习请点「取消」。"],
        tip: ["พิมพ์ผิดแม้ตัวเดียว รายการจะจับคู่กับ statement ไม่ได้ และไปค้างในกล่อง “ไม่ตรง” ตอนกระทบยอด", "One wrong character and it won't match the statement — it ends up in the unmatched lists at reconciliation.", "错一个字符就无法与对账单匹配，对账时会出现在未匹配列表中。"],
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
    summary: ["ปิดรายการรอผลให้หมด อัปโหลด statement ให้ถูกธนาคาร แล้วไล่ส่วนต่างรายสาขา/เครื่อง/พนักงานจนเหลือ 0", "Clear pending charges, upload the statement under the right bank, then chase differences by branch, terminal and staff down to 0", "处理完待处理交易，按正确银行上传对账单，再按门店/终端/员工追查差额直至为 0"],
    pages: ["/admin/payments"],
    start: "/admin/payments",
    minutes: 6,
    perm: "finance.view",
    steps: [
      {
        title: ["ควรได้ vs ได้จริง", "Expected vs actual", "应收 vs 实收"],
        body: ["“ควรได้” = ผลรวมรายการ EDC ที่ “อนุมัติ” ของสาขานั้นวันนั้น (ไม่รวมยกเลิก ปฏิเสธ และรอผล)\n“เงินเข้าจริง” = ยอดจาก statement ธนาคารที่อัปโหลด จับคู่กับรายการของเราด้วย “รหัสอนุมัติ” แล้วดูยอดเงิน", "“Expected” = the branch's “approved” EDC transactions that day (excluding voided, declined and pending).\n“Actual” = amounts from the uploaded bank statement, matched to our records by “approval code”, then amount.", "「应收」= 该门店当天「已批准」的 EDC 交易合计（不含作废、拒绝、待处理）。\n「实收」= 上传的银行对账单金额，按「批准码」与我方记录匹配，再比对金额。"],
        tip: ["ลำดับงานประจำวัน: ① ปิดรายการรอผล ② อัปโหลด statement ③ ไล่แถวที่ไม่ตรง ④ ส่งออกเก็บไว้", "Daily routine: ① clear pending ② upload statement ③ chase mismatched rows ④ export a copy.", "每日流程：① 处理待处理交易 ② 上传对账单 ③ 追查不符行 ④ 导出留存。"],
      },
      {
        target: "ops-pay-tabs",
        action: "click",
        title: ["① ไปแท็บ “รายการชำระ” ก่อน", "① Open “Transactions” first", "① 先打开「交易」"],
        body: ["กดแท็บ “รายการชำระ” ถ้าชื่อแท็บมีตัวเลขกับ ⚠ ต่อท้าย แปลว่ายังมีรายการรอผล/ต้องตรวจสอบค้างอยู่", "Click the “Transactions” tab. A number with ⚠ on the tab means pending/error items are still open.", "点击「交易」标签。标签带数字和 ⚠ 表示仍有待处理/需核查的交易。"],
      },
      {
        target: "ops-pay-txn-kpis",
        title: ["② “รอผล” ต้องเป็น 0", "② “Pending” must be 0", "② 「待处理」须为 0"],
        body: ["รายการที่ยังรอผลไม่ถูกนับใน “ควรได้” ถ้าไม่ปิดก่อน ยอดที่ควรได้จะต่ำกว่าเงินเข้าจริง\nแถวสีส้มในตาราง กด “บันทึกผล” แล้วใส่รหัสอนุมัติจากสลิปให้ครบก่อนกระทบยอด", "Pending items aren't counted in “Expected”, so if you skip them, expected comes out lower than the bank.\nFor orange rows in the table, click “Record” and enter the slip's approval code before reconciling.", "待处理交易不计入「应收」，未处理时应收会低于实际入账。\n表中橙色行请点「记录」并填好小票批准码，再进行对账。"],
        tip: ["รายการที่เคยรูดแล้ว void ที่เครื่อง ต้องกด “ยกเลิก” ในระบบด้วย ไม่อย่างนั้นจะค้างอยู่ใน “ควรได้”", "If a charge was voided on the terminal, also click “Void” here — otherwise it stays in “Expected”.", "若已在终端作废，也要在系统点「作废」，否则仍会计入「应收」。"],
      },
      {
        target: "ops-pay-tabs",
        action: "click",
        title: ["③ ไปแท็บ “สรุปรายวัน”", "③ Open “Daily close”", "③ 打开「日结」"],
        body: ["กดแท็บ “สรุปรายวัน”", "Click the “Daily close” tab.", "点击「日结」标签。"],
      },
      {
        target: "ops-pay-acquirers",
        title: ["④ เช็กผู้รับชำระ & ข้อมูลตัวอย่าง", "④ Check acquirers & demo data", "④ 检查收单行与示例数据"],
        body: ["แถบนี้บอกธนาคารที่ยืนยันแล้ว/ยังไม่ยืนยัน ถ้ามีกล่องเหลือง “มีข้อมูลตัวอย่าง … ปนอยู่” ให้กด “ล้างข้อมูลตัวอย่าง” ก่อนใช้งานจริง (งานจริงยังอยู่)", "This bar shows verified/unverified banks. If a yellow “demo items mixed in” box appears, click “Clear demo” before real use (real data stays).", "此栏显示已/未确认的银行。若出现黄色「混入演示项目」提示，正式使用前请点「清除示例」（真实数据保留）。"],
      },
      {
        target: "ops-pay-stmt-bank",
        title: ["⑤ เลือก “ธนาคารของไฟล์” ก่อนเสมอ", "⑤ Always pick the file's bank first", "⑤ 务必先选文件所属银行"],
        body: ["เลือกธนาคารเจ้าของ statement ระบบจะจับคู่เฉพาะรายการของธนาคารเดียวกัน กันรหัสอนุมัติที่บังเอิญซ้ำกันข้ามธนาคาร", "Choose the bank that issued the statement; matching is then limited to that bank's transactions, so approval codes repeated across banks can't mismatch.", "选择对账单所属银行，系统只与同一银行的交易匹配，避免不同银行批准码重复造成误配。"],
        tip: ["ถ้าลืมเลือก ข้อความหลังนำเข้าจะมี “⚠ ไม่ได้เลือกธนาคาร”", "If you forget, the import message ends with “⚠ no acquirer”.", "若忘记选择，导入提示末尾会显示「⚠ 无收单行」。"],
      },
      {
        target: "ops-pay-stmt-upload",
        title: ["⑥ อัปโหลด CSV", "⑥ Upload the CSV", "⑥ 上传 CSV"],
        body: ["ไฟล์ CSV ต้องมี 4 คอลัมน์: วันที่, ยอด, รหัสอนุมัติ, อ้างอิง ถ้ามีหัวตาราง ระบบหาคอลัมน์จากชื่อให้เอง (date/วันที่, amount/ยอด, approval/อนุมัติ, ref/อ้างอิง) ยอดที่มีจุลภาคหลักพันอ่านได้", "The CSV needs 4 columns: date, amount, approval code, reference. With a header row, columns are found by name (date, amount, approval, ref); amounts with thousand separators are fine.", "CSV 需 4 列：日期、金额、批准码、参考号。有表头时系统按列名识别（date、amount、approval、ref）；带千位分隔符的金额也可读取。"],
        tip: ["แถววันที่อ่านไม่ได้จะใช้วันนำเข้าแทนและขึ้นเตือนจำนวนแถว · แถวที่ไม่มีรหัสอนุมัติจะจับคู่ไม่ได้เลย", "Rows with unreadable dates use the import date and are counted in a warning · rows without an approval code can never match.", "日期无法读取的行会改用导入日期并提示数量 · 没有批准码的行永远无法匹配。"],
      },
      {
        target: "ops-pay-stmt",
        title: ["⑦ อ่านแถบผลนำเข้า", "⑦ Read the import bar", "⑦ 查看导入结果栏"],
        body: ["แถบบอก “นำเข้า statement X แถว · จับคู่ได้ Y · ไม่ตรง Z” ปุ่ม “สร้างตัวอย่าง” ใช้ฝึกกับข้อมูลสาธิต ส่วน “ล้าง” ลบ statement ที่นำเข้าทั้งหมด", "The bar reads “X statement rows · matched Y · unmatched Z”. “Sample” creates demo data to practise with; “Clear” deletes every imported statement.", "此栏显示「对账单 X 行 · 已匹配 Y · 未匹配 Z」。「示例」生成演示数据供练习；「清」会删除全部已导入对账单。"],
        tip: ["อย่ากด “ล้าง” บนข้อมูลจริงเพียงเพื่อแก้ไฟล์ผิดไฟล์เดียว — มันลบทุกไฟล์ที่นำเข้า", "Don't click “Clear” on real data just to undo one wrong file — it removes every imported statement.", "不要为撤销一个错误文件而在真实数据上点「清」——它会删除全部已导入对账单。"],
      },
      {
        target: "ops-pay-recon-table",
        title: ["⑧ อ่านป้ายแต่ละแถว", "⑧ Read each row's tag", "⑧ 查看每行标记"],
        body: ["1 แถว = 1 สาขา 1 วัน\n• ยังไม่เชื่อม = ยังไม่มี statement เลย\n• รอ = มี statement แล้วแต่ยังไม่พบเงินของวันนี้ (มักเข้าวันทำการถัดไป)\n• ตรง = ส่วนต่างน้อยกว่า 1 บาท\n• ไม่ตรง = มีส่วนต่าง (บวก = เงินเข้าน้อยกว่าที่ควรได้)", "1 row = 1 branch, 1 day.\n• N/A = no statement yet\n• Wait = statement loaded but none of today's money found (often arrives next business day)\n• Matched = difference under 1 THB\n• Diff = a difference (positive = less money than expected)", "1 行 = 1 门店 1 天。\n• 未接 = 尚无对账单\n• 待 = 已有对账单但未见当天款项（常于下个工作日入账）\n• 匹配 = 差额小于 1 泰铢\n• 不符 = 有差额（正数 = 实收少于应收）"],
      },
      {
        target: "ops-pay-recon-table",
        action: "click",
        title: ["⑨ กดแถวที่ “ไม่ตรง”", "⑨ Click a “Diff” row", "⑨ 点击「不符」行"],
        body: ["กดแถวสีแดงเพื่อเปิดรายละเอียดด้านขวา", "Click a red row to open its details on the right.", "点击红色行在右侧打开详情。"],
      },
      {
        target: "ops-pay-recon-detail",
        title: ["⑩ เจาะหาว่าเงินหายที่ไหน", "⑩ Find where the money went", "⑩ 找出差额在哪里"],
        body: ["ด้านบน: ควรได้ · เงินเข้าจริง · ส่วนต่าง\nแยกตามเครื่อง EDC (พร้อมธนาคาร/MID) → รู้ว่าเครื่องไหนขาด\nแยกตามกะ/พนักงาน พร้อมช่วงเวลา → รู้ว่ากะไหน\nรายการทั้งหมด: ✓ เขียว = จับคู่แล้ว · “รอ” สีส้ม = ยังไม่พบในธนาคาร", "Top: expected · actual · diff.\nBy EDC terminal (with bank/MID) → which device is short.\nBy shift/staff with time range → which shift.\nAll transactions: green ✓ = matched · orange “wait” = not found in the bank yet.", "上方：应收 · 实收 · 差额。\n按 EDC 终端（含银行/MID）→ 哪台设备短款。\n按班次/员工及时段 → 哪个班次。\n全部交易：绿色 ✓ = 已匹配 · 橙色「待」= 银行尚未出现。"],
      },
      {
        target: "ops-pay-unmatched",
        title: ["⑪ สองกล่องรายการจับคู่ไม่ได้", "⑪ The two unmatched lists", "⑪ 两个未匹配列表"],
        body: ["ซ้าย “ในธนาคาร แต่ไม่พบใน POS” = เงินเข้าแต่ไม่มีรายการอนุมัติที่รหัสตรง → มักลืมบันทึกผล หรือกรอกรหัสอนุมัติผิด\nขวา “POS อนุมัติ แต่ธนาคารยังไม่มา” = รอเงินเข้า หรือรหัสในระบบไม่ตรงสลิป", "Left “In bank, not in POS” = money arrived with no approved record carrying that code → usually a result wasn't recorded or the code was typed wrong.\nRight “Approved in POS, not yet in bank” = awaiting deposit, or our code doesn't match the slip.", "左侧「银行有·POS无」= 已入账但无对应批准码的已批交易 → 通常是漏记结果或批准码填错。\n右侧「POS已批·银行未到」= 等待入账，或系统批准码与小票不符。"],
        tip: ["รหัสอนุมัติตรงแต่ยอดต่าง ระบบยังจับคู่ให้ แต่แถวนั้นจะขึ้น “ไม่ตรง” พร้อมส่วนต่าง — ตรวจยอดในสลิปเทียบที่บันทึก", "Same approval code but a different amount still matches, but the row shows “Diff” with the gap — compare the slip amount with what was recorded.", "批准码相同但金额不同仍会匹配，但该行显示「不符」及差额——请对比小票金额与记录。"],
      },
      {
        title: ["⑫ วิธีจัดการส่วนต่างที่พบบ่อย", "⑫ Handling common differences", "⑫ 常见差额处理"],
        body: ["• สถานะ “รอ” วันเดียว → รอ statement วันถัดไปก่อน ยังไม่ต้องตกใจ\n• ค้างเกิน 2–3 วัน → เทียบรหัสอนุมัติในสลิปกับในระบบ\n• เงินเข้าแต่ไม่มีใน POS → หาสลิปของรายการนั้น แล้วตรวจว่าบันทึกผลครบหรือยัง\n• ยอดต่าง → ตรวจว่ากรอกยอดตอนเริ่มรายการตรงสลิปหรือไม่", "• “Wait” for one day → wait for the next statement first, no panic.\n• Lingering 2–3 days → compare the slip's approval code with the system.\n• In bank but not in POS → find that slip and check its result was recorded.\n• Amount differs → check the amount entered when the charge was created matches the slip.", "• 「待」仅一天 → 先等下一份对账单。\n• 持续 2–3 天 → 对比小票批准码与系统记录。\n• 银行有但 POS 无 → 找到该小票，检查是否已记录结果。\n• 金额不同 → 检查创建交易时输入的金额是否与小票一致。"],
      },
      {
        target: "ops-pay-export",
        title: ["⑬ ส่งออกเก็บเป็นหลักฐาน", "⑬ Export as evidence", "⑬ 导出留存"],
        body: ["ปุ่มดาวน์โหลด/แชร์ ส่งออกรายการชำระ EDC พร้อมเวลา บิล เครื่อง วิธี ยอด สถานะ รหัสอนุมัติ และ Ref ให้ฝ่ายบัญชี", "The download/share button exports EDC transactions with time, bill, terminal, method, amount, status, approval code and ref for accounting.", "下载/分享按钮导出 EDC 交易（时间、单号、终端、方式、金额、状态、批准码、Ref）交财务。"],
      },
      {
        title: ["กระทบยอดเป็นแล้ว!", "You can reconcile!", "会对账了！"],
        body: ["ทำทุกวันหลังเงินเข้า จะจับเงินขาด/เกินได้ภายในวันเดียว และยอดบัตรในรายงานปิดงวดจะตรงกับธนาคาร", "Do it daily after deposits arrive to catch shortfalls within a day — and card totals in the period close will match the bank.", "每天入账后核对，一天内即可发现短款/长款，结账报告中的刷卡合计也会与银行一致。"],
      },
    ],
  },

  // ───────────────────────── เช็กลิสต์สิ้นเดือน (ใหม่) ─────────────────────────
  {
    id: "ops-month-end",
    group: "finance",
    title: ["เช็กลิสต์สิ้นเดือน: เคลียร์ของค้าง → กระทบยอด → ปิดงวด", "Month-end checklist: clear → reconcile → close", "月末清单：清理 → 对账 → 结账"],
    summary: ["พาเดินครบวงจรสิ้นเดือนข้าม 3 หน้า: ปิดบิลรอปิด กระทบยอด EDC แล้วปิดงวดของสาขา", "The full month-end loop across 3 pages: close pending bills, reconcile EDC, then close the branch period", "跨 3 个页面的完整月末流程：结清待结单据、EDC 对账，再结账"],
    pages: ["/admin/periods", "/admin/deferred-sales", "/admin/payments"],
    start: "/admin/periods",
    minutes: 8,
    perm: "period.close",
    steps: [
      {
        title: ["สิ้นเดือนต้องทำอะไรบ้าง", "What month end involves", "月末要做什么"],
        body: ["ปิดงวดได้ก็ต่อเมื่อไม่มีของค้าง และตัวเลขตรงกับเงินจริง เช็กลิสต์นี้เรียงตามลำดับที่ควรทำ:\n① ดูว่ามีอะไรค้าง ② ปิดบิลรอปิด ③ กระทบยอด EDC ④ ตรวจยอดและปิดงวด", "You can close only when nothing is open and figures match real money. This checklist follows the right order:\n① see what's open ② close pending bills ③ reconcile EDC ④ check figures and close.", "只有没有待办项且数字与实际资金一致时才能结账。本清单按正确顺序进行：\n① 查看待办 ② 结清待结单据 ③ EDC 对账 ④ 核对并结账。"],
        tip: ["เริ่มวันที่ 1–3 ของเดือนถัดไป จะได้เคลียร์ทันก่อนบัญชีปิดเล่ม", "Start on the 1st–3rd of the next month so everything is clear before accounting closes the books.", "在次月 1–3 日开始，确保在财务关账前处理完毕。"],
      },
      {
        path: "/admin/periods",
        target: "ops-period-list",
        title: ["① เลือกเดือนที่จบแล้ว", "① Pick the ended month", "① 选择已结束的月份"],
        body: ["หน้าปิดงวดเปิดมาที่เดือนที่แล้วให้เอง ตรวจว่าเป็นสาขาที่ถูกต้อง และเดือนนั้นเป็นสีส้ม “จบเดือนแล้ว · รอปิด”", "The period page opens on last month. Make sure the branch is right and the month is orange “Month ended · awaiting close”.", "结账页默认打开上个月。确认门店正确，且该月为橙色「月份已结束 · 待结账」。"],
      },
      {
        target: "ops-period-checks",
        title: ["② จดรายการค้าง", "② Note the open items", "② 记下待办项"],
        body: ["ดู 4 ข้อ: กะที่ยังไม่ปิด · คำขอคืน/ยกเลิกรออนุมัติ · บิลค้างส่งที่ยังไม่ลงบัญชี · รอบนับสต๊อกที่ยังไม่ปิด ข้อไหนเป็นสีส้มต้องไปเคลียร์ก่อน", "Check the 4 items: open shifts · return/void requests awaiting approval · deferred bills not posted · open stock counts. Any orange item must be cleared first.", "查看 4 项：未关闭班次 · 待审批退货/作废 · 未入账待发货单据 · 未关闭盘点。橙色项须先处理。"],
        tip: ["กะค้างต้องให้หน้าร้านปิดกะที่เครื่อง POS · คำขอคืนรออนุมัติ ผู้อนุมัติจัดการที่หน้าคืนสินค้า", "Open shifts must be closed by the store on the POS · pending return requests are handled by an approver on the Returns page.", "未关班次需门店在 POS 上交班 · 待审批退货由审批人在退货页处理。"],
      },
      {
        path: "/admin/deferred-sales",
        target: "ops-def-kpis",
        title: ["③ ไปหน้าบิลรอปิด", "③ Go to Pending bills", "③ 前往待结单据"],
        body: ["ดูจำนวนที่รอปิดและที่ค้างเกิน 24 ชั่วโมง บิลค้างที่ยังไม่ลงบัญชีคือสาเหตุที่ปิดงวดไม่ได้บ่อยที่สุด", "See how many await closing and how many are over 24 hours. Unposted pending bills are the most common reason a period can't close.", "查看待结数量及超过 24 小时的数量。未入账的待结单据是无法结账最常见的原因。"],
      },
      {
        target: "ops-def-tools",
        action: "input",
        expect: { minLength: 2, example: "SN" },
        title: ["④ ฝึกค้นรายการค้าง", "④ Practise searching pending items", "④ 练习搜索待结项目"],
        body: ["ลองพิมพ์ SKU ชื่อลูกค้า หรือเหตุผลในช่องค้นหา เพื่อหารายการที่ต้องตาม (แค่ค้น ไม่เปลี่ยนข้อมูล)\nลองพิมพ์ในช่องค้นหาเพื่อฝึก — แค่กรองรายการ ไม่เปลี่ยนข้อมูลใด ๆ", "Try typing a SKU, customer name or reason in the search box to find items to chase (searching changes nothing).\nTry typing in the search box to practise — it only filters, nothing is changed.", "在搜索框输入 SKU、客户名或原因，找出需跟进的项目（仅搜索，不改数据）。\n试着在搜索框输入练习——仅筛选，不会改动任何数据。"],
      },
      {
        target: "ops-def-card",
        title: ["⑤ ปิดบิลทีละรายการ", "⑤ Close bills one by one", "⑤ 逐张结单"],
        body: ["เปิดการ์ด เติม SN ที่ส่งมอบจริง รับเงินส่วนที่ขาด ติ๊กยืนยันส่งมอบ แล้วกด “ตรวจและปิดบิล” (รายละเอียดอยู่ในเรื่อง “ปิดบิลที่ขายไปก่อน”)", "Open a card, enter the delivered SNs, collect any balance, tick delivery, then “Verify & close bill” (details in “Close sell-now-complete-later bills”).", "打开卡片，填写实际交付 SN，收取余款，勾选已交付，再点「核对并结单」（详见「结清先售后补单据」）。"],
        tip: ["บิลที่ปิดแล้วจะลงยอดขายตามวันขายจริง ถ้าวันขายจริงอยู่ในเดือนที่ปิดงวดไปแล้ว จะปิดบิลไม่ได้ — จึงต้องเคลียร์ก่อนปิดงวด", "A closed bill posts on its actual sale date; if that date falls in an already-closed month it can't be posted — so clear them before closing.", "结单后按实际销售日入账；若该日期所在月份已结账则无法入账——所以要在结账前处理。"],
      },
      {
        path: "/admin/payments",
        target: "ops-pay-tabs",
        title: ["⑥ กระทบยอด EDC ของวันท้าย ๆ เดือน", "⑥ Reconcile EDC for the last days", "⑥ 核对月末几天的 EDC"],
        body: ["ไปแท็บ “รายการชำระ” ปิดรายการรอผลให้เป็น 0 แล้วไปแท็บ “สรุปรายวัน” อัปโหลด statement ให้ครบถึงวันสุดท้ายของเดือน", "In “Transactions”, bring pending to 0, then in “Daily close” upload statements up to the month's last day.", "在「交易」中把待处理清零，再到「日结」上传截至月末最后一天的对账单。"],
        tip: ["เงินบัตรของวันสุดท้ายมักเข้าวันทำการถัดไป สถานะ “รอ” จึงเป็นเรื่องปกติจนกว่าจะได้ statement วันถัดไป", "Card money for the last day usually lands next business day, so “Wait” is normal until that statement arrives.", "月末最后一天的刷卡款通常下个工作日入账，因此在收到次日对账单前显示「待」属正常。"],
      },
      {
        target: "ops-pay-recon-table",
        title: ["⑦ ไล่แถว “ไม่ตรง” ให้หมด", "⑦ Clear every “Diff” row", "⑦ 处理所有「不符」行"],
        body: ["กดแถวสีแดงเพื่อดูว่าขาดที่เครื่องไหน กะไหน แล้วตามสลิป ใช้เรื่อง “กระทบยอด EDC รายวัน” เป็นแนวทาง", "Click red rows to see which terminal and shift are short, then chase the slips — follow “Reconcile EDC daily” for detail.", "点击红色行查看哪台终端、哪个班次短款，再追查小票——详见「EDC 日结对账」。"],
      },
      {
        path: "/admin/periods",
        target: "ops-period-detail",
        title: ["⑧ เทียบรับชำระตามช่องทาง", "⑧ Compare payments by method", "⑧ 对比按方式收款"],
        body: ["กลับมาหน้าปิดงวด ดู “รับชำระตามช่องทาง” ยอดบัตรควรสอดคล้องกับ EDC ที่กระทบแล้ว ส่วนเงินสดเทียบกับเงินฝากธนาคาร", "Back on the period page, check “Payments by method”: card totals should agree with the reconciled EDC, cash with bank deposits.", "回到结账页查看「按方式收款」：刷卡合计应与已对账的 EDC 一致，现金与银行存款对比。"],
      },
      {
        target: "ops-period-checks",
        title: ["⑨ รายการค้างเป็น 0 ทุกข้อ", "⑨ All open items at 0", "⑨ 所有待办项为 0"],
        body: ["กดเดือนเดิมอีกครั้งเพื่อโหลดใหม่ ทุกข้อควรเป็นเครื่องหมายถูกสีเขียว", "Click the same month again to reload; every item should show a green tick.", "再次点击同一月份重新加载，所有项目应显示绿色勾。"],
      },
      {
        target: "ops-period-excel",
        title: ["⑩ ดาวน์โหลด Excel แล้วปิดงวด", "⑩ Download Excel, then close", "⑩ 下载 Excel 后结账"],
        body: ["ดาวน์โหลดสรุปงวดส่งบัญชี แล้วกด “ปิดงวด” → “ยืนยันปิดงวด” (ขั้นละเอียดอยู่ในเรื่อง “ปิดงวดบัญชีรายเดือน”) ทำซ้ำให้ครบทุกสาขา", "Download the summary for accounting, then “Close period” → “Confirm close” (details in “Close a monthly period”). Repeat for every branch.", "下载期间汇总交财务，再点「结账」→「确认结账」（详见「按月结账」）。对每家门店重复。"],
      },
      {
        title: ["สิ้นเดือนเรียบร้อย!", "Month end done!", "月末完成！"],
        body: ["ทุกสาขาเป็นกุญแจเขียว ตัวเลขถูกล็อกเป็น version ถ้าพบของตกหล่นภายหลัง ใช้ “เปิดงวดใหม่” อย่างมีเหตุผลกำกับ", "Every branch shows a green lock and figures are locked as a version. If something turns up later, use “Reopen period” with a reason.", "所有门店都显示绿色锁，数字已锁定为 version。若之后发现遗漏，请填写原因「重新开启」。"],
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
        action: "input",
        expect: { minLength: 2, example: "SN" },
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
        action: "input",
        expect: { minLength: 5, example: "ตามใบรับประกันลูกค้า" },
        title: ["ชื่องาน & รายละเอียด", "Title & details", "名称与详情"],
        body: ["ชื่องานสั้น ๆ ว่าต้องทำอะไรให้เสร็จ (บังคับ) และรายละเอียดบอกบริบท สิ่งที่ขาด และผลลัพธ์ที่ต้องการ\nลองพิมพ์ชื่องานสั้น ๆ — งานยังไม่ถูกสร้างจนกว่าจะกด “บันทึก”", "A short title of what must be done (required) plus details: context, what's missing and the expected outcome.\nTry typing a short title — the task isn't created until you click “Save”.", "简短的任务名称（必填）及详情：背景、缺少的内容和期望结果。\n试着输入简短任务名——点「保存」前不会创建任务。"],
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
        title: ["หลักคิดก่อนกด", "How to decide", "决定前的思路"],
        body: ["• ส่วนลดเกินสิทธิ์: ยอดลดสมเหตุผลกับราคาและเหตุผลไหม มีโปรที่ใช้แทนได้หรือเปล่า\n• ยกเลิกบิล: เกิดจากคีย์ผิด/ลูกค้าเปลี่ยนใจจริงไหม เงินคืนลูกค้าครบหรือยัง\n• คืนสินค้า: สภาพสินค้าและ SN ตรงกับบิลเดิมไหม\n• ปรับสต๊อก: มีผลนับจริงรองรับหรือไม่", "• Over-limit discount: is the amount reasonable for the price and reason; is there a promo that fits instead?\n• Void: was it really a keying error/customer change of mind; has the customer been fully refunded?\n• Return: do the item condition and SN match the original bill?\n• Stock adjustment: is it backed by an actual count?", "• 超额折扣：金额与价格、原因是否合理；是否有可替代的促销？\n• 作废：是否确实为录入错误/客户改变主意；是否已全额退款？\n• 退货：商品状况与 SN 是否与原单一致？\n• 库存调整：是否有实际盘点支持？"],
        tip: ["คำขอที่ค้างนานทำให้ลูกค้ารอหน้าร้าน — ใช้ปุ่ม “รออนุมัติ” เช็กหลายครั้งต่อวัน", "Requests left waiting keep customers waiting at the till — check “Pending” several times a day.", "申请积压会让顾客在门店等待——每天多次查看「待审批」。"],
      },
      {
        target: "ops-appr-view",
        title: ["ตรวจผลหลังตัดสิน", "Check after deciding", "决定后核对"],
        body: ["กด “ทั้งหมด” จะเห็นคำขอที่ตัดสินแล้วพร้อมชื่อผู้อนุมัติและสถานะ ใช้ตรวจย้อนว่าใครอนุมัติอะไรไปบ้าง", "Click “All” to see decided requests with the approver's name and status — useful to review who approved what.", "点「全部」可查看已处理申请及审批人和状态，便于回顾谁批准了什么。"],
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
        action: "input",
        expect: { minLength: 2, example: "price" },
        title: ["กรองบันทึก", "Filter the log", "筛选日志"],
        body: ["ค้นด้วยชื่อ ฟิลด์ หรือค่า แล้วกรองตามคน ประเภทข้อมูล และการกระทำ (เพิ่ม · แก้ไข · ลบ)\nลองพิมพ์ในช่องค้นหาเพื่อฝึก — แค่กรองรายการ ไม่เปลี่ยนข้อมูลใด ๆ", "Search by name, field or value, then filter by person, data type and action (Created · Edited · Deleted).\nTry typing in the search box to practise — it only filters, nothing is changed.", "按姓名、字段或值搜索，再按人员、数据类型和动作（新增 · 编辑 · 删除）筛选。\n试着在搜索框输入练习——仅筛选，不会改动任何数据。"],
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
        action: "input",
        expect: { minLength: 2, example: "POS" },
        title: ["ค้นเลขอ้างอิงหรือพนักงาน", "Search ref or employee", "搜索参考号或员工"],
        body: ["พิมพ์เลขบิล/เลขอ้างอิง หรือชื่อพนักงาน เพื่อดูทุกเหตุการณ์ที่เกี่ยวข้อง\nลองพิมพ์ในช่องค้นหาเพื่อฝึก — แค่กรองรายการ ไม่เปลี่ยนข้อมูลใด ๆ", "Type a bill/reference number or employee name to see every related event.\nTry typing in the search box to practise — it only filters, nothing is changed.", "输入单号/参考号或员工姓名，查看所有相关事件。\n试着在搜索框输入练习——仅筛选，不会改动任何数据。"],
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
