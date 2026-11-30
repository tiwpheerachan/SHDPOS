// =====================================================================
// แปลข้อความของผู้ช่วย AI (ชื่อแม่แบบ/การ์ด/ทักษะ + ค่าในข้อมูล เช่น วัน ช่องทาง วิธีชำระ สถานะ) — ข้อมูลเก็บเป็นไทย แปลตอนแสดงผล
//   tx("ยอดขาย") → "Sales" / "销售额" ตามภาษาปัจจุบัน · ไม่พบในพจนานุกรม = คืนค่าเดิม · "เงินสด + พร้อมเพย์" แปลทีละส่วน
//   สร้างจาก scripts (gen_tx) — เพิ่มแม่แบบใหม่ ให้เพิ่มคำที่นี่ด้วย (test-ai-studio ตรวจว่าทุกชื่อแม่แบบมีคำแปล)
// =====================================================================
import { currentLocale } from "@/lib/i18n/tr";

export const TX: Record<string, [string, string]> = {
"ภาพรวมผู้บริหาร": [
"Executive overview",
"高管概览"
],
"ยอดขาย บิล บิลเฉลี่ย ส่วนลด เทียบช่วงก่อน · สาขา/แบรนด์ใครโต-ใครหด · สินค้าทำยอด · แนวโน้ม · วันขายดี · สาขา × แบรนด์ · POS vs Lark": [
"Sales, bills, avg bill, discount vs previous · which branches/brands grew or shrank · top products · trend · best days · branch × brand · POS vs Lark",
"销售、单数、客单价、折扣对比上期 · 门店/品牌涨跌 · 热销商品 · 趋势 · 旺日 · 门店×品牌 · POS 对比 Lark"
],
"ยอดขายสุทธิ": [
"Net sales",
"净销售额"
],
"ยอดขาย": [
"Sales",
"销售额"
],
"จำนวนบิล": [
"Bills",
"单数"
],
"บิล": [
"Bills",
"单数"
],
"บิลเฉลี่ย": [
"Avg bill",
"客单价"
],
"อัตราส่วนลด": [
"Discount rate",
"折扣率"
],
"ส่วนลด": [
"Discount",
"折扣"
],
"ยอดก่อนส่วนลด": [
"Gross (before discount)",
"折前金额"
],
"% ส่วนลด": [
"% discount",
"折扣 %"
],
"สาขายอดขายสูงสุด": [
"Top branch",
"销售最高门店"
],
"แบรนด์นำ": [
"Leading brand",
"领先品牌"
],
"แนวโน้มยอดขายรายวัน": [
"Daily sales trend",
"每日销售趋势"
],
"สาขา: ใครโต ใครหด (เทียบช่วงก่อน)": [
"Branches: who grew, who shrank (vs previous)",
"门店：谁涨谁跌（对比上期）"
],
"ยอดขาย · บิล · บิลเฉลี่ย · สัดส่วน — คอลัมน์ขวาสุดคือการเปลี่ยนแปลง": [
"Sales · bills · avg bill · share — rightmost column is the change",
"销售 · 单数 · 客单价 · 占比 — 最右列为变化"
],
"แบรนด์: ใครโต ใครหด (เทียบช่วงก่อน)": [
"Brands: who grew, who shrank (vs previous)",
"品牌：谁涨谁跌（对比上期）"
],
"สินค้าทำยอดสูงสุด 10 อันดับ": [
"Top 10 products by sales",
"销售前 10 商品"
],
"สัดส่วน = ส่วนแบ่งยอดขายสินค้าทั้งหมด": [
"Share = share of all product sales",
"占比 = 占全部商品销售"
],
"ชิ้น": [
"Units",
"件数"
],
"วันไหนขายดี": [
"Which days sell best",
"哪天卖得好"
],
"ยอดขายรายสัปดาห์ แยกแบรนด์": [
"Weekly sales by brand",
"按品牌每周销售"
],
"อันดับสาขา": [
"Branch ranking",
"门店排名"
],
"สัดส่วนแบรนด์": [
"Brand share",
"品牌占比"
],
"สาขา × แบรนด์": [
"Branch × brand",
"门店 × 品牌"
],
"ระบบใหม่ (POS) vs ระบบเดิม (Lark)": [
"New system (POS) vs legacy (Lark)",
"新系统 (POS) 对比旧系统 (Lark)"
],
"ผลงานรายสาขา": [
"Branch performance",
"门店业绩"
],
"ตารางสาขา (ยอด/บิล/บิลเฉลี่ย/ชิ้น/สัดส่วน) · บิลน้อยแต่บิลใหญ่? · วันขายดีรายสาขา · วิธีชำระ · ช่องทาง": [
"Branch table (sales/bills/avg bill/units/share) · few but big bills? · best days per branch · payment · channel",
"门店表（销售/单数/客单价/件数/占比）· 单少但单大？· 各店旺日 · 支付 · 渠道"
],
"สาขายอดสูงสุด": [
"Top-selling branch",
"销售最高门店"
],
"สาขาบิลเฉลี่ยสูงสุด": [
"Highest avg bill branch",
"客单价最高门店"
],
"ตารางสาขา": [
"Branch table",
"门店表"
],
"ชิ้น/บิล": [
"Units/bill",
"件/单"
],
"สาขา: จำนวนบิล vs บิลเฉลี่ย": [
"Branches: bills vs avg bill",
"门店：单数 vs 客单价"
],
"อันดับสาขา (ยอดขาย)": [
"Branch ranking (sales)",
"门店排名（销售）"
],
"สาขา × วันในสัปดาห์": [
"Branch × weekday",
"门店 × 星期"
],
"สาขา × วิธีชำระ": [
"Branch × payment",
"门店 × 支付方式"
],
"สาขา × ช่องทาง": [
"Branch × channel",
"门店 × 渠道"
],
"ช่วงเวลาขาย": [
"Sales timing",
"销售时段"
],
"วันไหน/ชั่วโมงไหนขายดี · วัน × ชั่วโมง · แนวโน้มรายวันเทียบช่วงก่อน · รายเดือน (ใช้วางคนและโปร)": [
"Which days/hours sell best · day × hour · daily trend vs previous · monthly (for staffing & promos)",
"哪天/几点卖得好 · 日 × 时 · 每日趋势对比上期 · 每月（用于排班与促销）"
],
"วันขายดีที่สุด": [
"Best day",
"最旺日"
],
"ชั่วโมงขายดีที่สุด": [
"Best hour",
"最旺时段"
],
"วันในสัปดาห์ × ชั่วโมง (ยอดขาย)": [
"Weekday × hour (sales)",
"星期 × 小时（销售）"
],
"ยอดขายตามชั่วโมง": [
"Sales by hour",
"按小时销售"
],
"ยอดขายตามวันในสัปดาห์": [
"Sales by weekday",
"按星期销售"
],
"แนวโน้มรายวัน (เทียบช่วงก่อน)": [
"Daily trend (vs previous)",
"每日趋势（对比上期）"
],
"ยอดขายรายเดือน": [
"Monthly sales",
"每月销售"
],
"เจาะแบรนด์": [
"Brand deep dive",
"品牌深挖"
],
"ยอด/ชิ้น/บิลเฉลี่ยรายแบรนด์ เทียบช่วงก่อน · แบรนด์ตามเวลา · แบรนด์ × สาขา · แบรนด์ × หมวด · สินค้านำของแต่ละแบรนด์": [
"Sales/units/avg bill per brand vs previous · brand over time · brand × branch · brand × category · top products per brand",
"各品牌销售/件数/客单价对比上期 · 品牌趋势 · 品牌×门店 · 品牌×品类 · 各品牌热销"
],
"แบรนด์ขายชิ้นมากสุด": [
"Brand selling most units",
"销量最多品牌"
],
"ตารางแบรนด์": [
"Brand table",
"品牌表"
],
"แบรนด์รายสัปดาห์": [
"Brands by week",
"品牌每周"
],
"แบรนด์ × สาขา": [
"Brand × branch",
"品牌 × 门店"
],
"แบรนด์ × หมวดสินค้า": [
"Brand × category",
"品牌 × 品类"
],
"สินค้านำ 20 อันดับ (ทุกแบรนด์)": [
"Top 20 products (all brands)",
"前 20 商品（全部品牌）"
],
"สินค้าและหมวด": [
"Products & categories",
"商品与品类"
],
"สินค้าขายดี (ยอด/ชิ้น/สัดส่วน) · หมวด · ราคาเฉลี่ย · ของแถม · ประเภทการขาย · แบรนด์ × ประเภท": [
"Best sellers (sales/units/share) · category · avg price · gifts · sale type · brand × type",
"热销（销售/件数/占比）· 品类 · 均价 · 赠品 · 销售类型 · 品牌×类型"
],
"ยอดขายสินค้า": [
"Product sales",
"商品销售额"
],
"จำนวนชิ้น": [
"Units sold",
"销售件数"
],
"สินค้าขายดีที่สุด": [
"Best-selling product",
"最热销商品"
],
"หมวดนำ": [
"Leading category",
"领先品类"
],
"สินค้าขายดี 20 อันดับ": [
"Top 20 best sellers",
"热销前 20"
],
"ราคาเฉลี่ย/ชิ้น": [
"Avg price/unit",
"每件均价"
],
"ยอดขายตามหมวด": [
"Sales by category",
"按品类销售"
],
"ประเภทการขาย": [
"Sale type",
"销售类型"
],
"ขายชิ้นมากสุด 15 อันดับ": [
"Top 15 by units",
"销量前 15"
],
"ของแถมที่แจกมากสุด (ชิ้น)": [
"Most-given gifts (units)",
"赠送最多的赠品（件）"
],
"แบรนด์ × ประเภทการขาย": [
"Brand × sale type",
"品牌 × 销售类型"
],
"ส่วนลดและโปรโมชั่น": [
"Discounts & promotions",
"折扣与促销"
],
"ส่วนลดรวม/อัตรา% เทียบช่วงก่อน · สาขา/พนักงาน/แบรนด์ที่ลดหนักสุด · แนวโน้ม · ของแถม": [
"Total discount/rate vs previous · branches/staff/brands discounting most · trend · gifts",
"折扣总额/比率对比上期 · 折扣最多的门店/员工/品牌 · 趋势 · 赠品"
],
"ส่วนลดรวม": [
"Total discount",
"折扣总额"
],
"ของแถม (ชิ้น)": [
"Gifts (units)",
"赠品（件）"
],
"สาขาลดมากสุด (บาท)": [
"Branch discounting most (฿)",
"折扣最多门店（泰铢）"
],
"% ส่วนลดรายสาขา": [
"% discount by branch",
"各门店折扣 %"
],
"% ส่วนลดรายพนักงาน": [
"% discount by staff",
"各员工折扣 %"
],
"ส่วนลดรายวัน (เทียบช่วงก่อน)": [
"Daily discount (vs previous)",
"每日折扣（对比上期）"
],
"% ส่วนลดตามแบรนด์": [
"% discount by brand",
"各品牌折扣 %"
],
"สินค้าที่ให้ส่วนลดมากสุด": [
"Products with most discount",
"折扣最多的商品"
],
"ช่องทางและการชำระเงิน": [
"Channels & payments",
"渠道与支付"
],
"ช่องทางหลัก · วิธีชำระ · ช่องทางตามเวลา · สาขา × วิธีชำระ · POS vs Lark · ลูกค้าสมาชิก vs ทั่วไป": [
"Main channel · payment · channel over time · branch × payment · POS vs Lark · members vs walk-in",
"主要渠道 · 支付方式 · 渠道趋势 · 门店×支付 · POS 对比 Lark · 会员对比散客"
],
"ช่องทางยอดนิยม": [
"Top channel",
"最热门渠道"
],
"วิธีชำระยอดนิยม": [
"Top payment method",
"最常用支付方式"
],
"แหล่งข้อมูล": [
"Data source",
"数据来源"
],
"สมาชิก vs ทั่วไป": [
"Members vs walk-in",
"会员对比散客"
],
"ช่องทางขาย": [
"Sales channel",
"销售渠道"
],
"วิธีชำระเงิน": [
"Payment method",
"支付方式"
],
"ช่องทางรายสัปดาห์": [
"Channels by week",
"每周渠道"
],
"บิลเฉลี่ยตามวิธีชำระ": [
"Avg bill by payment",
"按支付方式客单价"
],
"พนักงานขาย": [
"Salespeople",
"销售人员"
],
"อันดับพนักงาน · บิล/บิลเฉลี่ย/ชิ้นต่อบิล/ส่วนลด · ใครขายสาขาไหน · ใครขายแบรนด์ไหน": [
"Staff ranking · bills/avg bill/units per bill/discount · who sells where · who sells which brand",
"员工排名 · 单数/客单价/每单件数/折扣 · 谁在哪店卖 · 谁卖哪个品牌"
],
"พนักงานยอดสูงสุด": [
"Top salesperson",
"销售最高员工"
],
"บิลเฉลี่ยสูงสุด": [
"Highest avg bill",
"最高客单价"
],
"ยอดขายรวม": [
"Total sales",
"销售总额"
],
"ชิ้นต่อบิล": [
"Units per bill",
"每单件数"
],
"ตารางพนักงาน": [
"Staff table",
"员工表"
],
"อันดับพนักงาน (15)": [
"Staff ranking (15)",
"员工排名（15）"
],
"พนักงาน: บิล vs บิลเฉลี่ย": [
"Staff: bills vs avg bill",
"员工：单数 vs 客单价"
],
"พนักงาน × สาขา": [
"Staff × branch",
"员工 × 门店"
],
"พนักงาน × แบรนด์": [
"Staff × brand",
"员工 × 品牌"
],
"ลูกค้า": [
"Customers",
"客户"
],
"จำนวนลูกค้า · กลุ่ม VIP/ซื้อซ้ำ/หายไป · ซื้อล่าสุด · แบรนด์หลัก · ยอด/บิลเฉลี่ยต่อกลุ่ม · ซื้อหลายแบรนด์": [
"Customer count · VIP/repeat/lost segments · last purchase · main brand · spend/avg bill per segment · multi-brand buyers",
"客户数 · VIP/回购/流失分组 · 最近购买 · 主要品牌 · 各组消费/客单价 · 跨品牌客户"
],
"จำนวนลูกค้า": [
"Customer count",
"客户数"
],
"ยอดซื้อเฉลี่ยต่อคน": [
"Avg spend per customer",
"人均消费"
],
"ยอดเฉลี่ย": [
"Avg spend",
"平均消费"
],
"บิลเฉลี่ยต่อคน": [
"Avg bills per customer",
"人均单数"
],
"บิล/คน": [
"Bills/customer",
"单/人"
],
"กลุ่มใหญ่สุด": [
"Largest segment",
"最大分组"
],
"กลุ่มลูกค้า": [
"Customer segments",
"客户分组"
],
"ซื้อล่าสุดเมื่อไร": [
"When did they last buy",
"最近购买时间"
],
"ตารางกลุ่มลูกค้า": [
"Segment table",
"分组表"
],
"ยอดซื้อรวม": [
"Total spend",
"消费总额"
],
"ยอดเฉลี่ย/คน": [
"Avg spend/customer",
"人均消费"
],
"ลูกค้าตามแบรนด์หลัก": [
"Customers by main brand",
"按主要品牌客户"
],
"ซื้อกี่แบรนด์": [
"How many brands bought",
"购买几个品牌"
],
"กลุ่มลูกค้า × แบรนด์หลัก (ยอดซื้อ)": [
"Segment × main brand (spend)",
"分组 × 主要品牌（消费）"
],
"ยอดซื้อ": [
"Spend",
"消费"
],
"สุขภาพสต๊อก": [
"Stock health",
"库存健康"
],
"มูลค่าสต๊อก · พร้อมขาย · ของหมด/ใกล้หมด · พอขายกี่วัน · ของไม่เคลื่อนไหว · สาขา × สถานะ · แบรนด์": [
"Stock value · sellable · out/low stock · days of cover · non-moving · branch × status · brand",
"库存价值 · 可售 · 缺货/低库存 · 可售天数 · 不动销 · 门店×状态 · 品牌"
],
"พร้อมขาย (ชิ้น)": [
"Sellable (units)",
"可售（件）"
],
"พร้อมขาย": [
"Sellable",
"可售"
],
"มูลค่าต้นทุน": [
"Cost value",
"成本价值"
],
"รายการหมด/ใกล้หมด": [
"Out / low stock items",
"缺货/低库存项"
],
"รายการ": [
"Items",
"项"
],
"ไม่เคลื่อนไหว 30 วัน": [
"Non-moving 30 days",
"30 天不动销"
],
"ต้องเติมด่วน (หมด / พอขาย < 7 วัน)": [
"Restock now (out / < 7 days cover)",
"急需补货（缺货 / 可售 < 7 天）"
],
"ขาย 30 วัน": [
"Sold 30 days",
"30 天销量"
],
"พอขาย (วัน)": [
"Days of cover",
"可售天数"
],
"สาขา × สถานะสต๊อก": [
"Branch × stock status",
"门店 × 库存状态"
],
"มูลค่าสต๊อกตามแบรนด์": [
"Stock value by brand",
"按品牌库存价值"
],
"มูลค่า": [
"Value",
"价值"
],
"ของไม่เคลื่อนไหว 30 วัน (มูลค่า)": [
"Non-moving 30 days (value)",
"30 天不动销（价值）"
],
"สาขาที่มีมูลค่าสต๊อกสูงสุด": [
"Branches with most stock value",
"库存价值最高门店"
],
"มูลค่าราคาขาย": [
"Retail value",
"零售价值"
],
"กำไรขั้นต้น": [
"Gross profit",
"毛利"
],
"กำไร/อัตรากำไรเทียบช่วงก่อน · สาขา/แบรนด์/สินค้าที่กำไรดีและแย่ · ยอดขาย vs %กำไร (เฉพาะบิล POS ที่มีต้นทุน)": [
"Profit/margin vs previous · best and worst branches/brands/products · sales vs margin % (POS bills with cost only)",
"利润/毛利率对比上期 · 最好与最差门店/品牌/商品 · 销售 vs 毛利率（仅含成本的 POS 单）"
],
"กำไร": [
"Profit",
"利润"
],
"อัตรากำไร": [
"Margin",
"毛利率"
],
"% กำไร": [
"% margin",
"毛利率 %"
],
"สาขากำไรสูงสุด": [
"Most profitable branch",
"利润最高门店"
],
"แบรนด์กำไรสูงสุด": [
"Most profitable brand",
"利润最高品牌"
],
"% กำไรรายสาขา": [
"% margin by branch",
"各门店毛利率"
],
"สินค้า: ยอดขาย vs % กำไร": [
"Products: sales vs % margin",
"商品：销售 vs 毛利率"
],
"สินค้ากำไรสูงสุด 15": [
"Top 15 most profitable products",
"利润前 15 商品"
],
"กำไรรายวัน (เทียบช่วงก่อน)": [
"Daily profit (vs previous)",
"每日利润（对比上期）"
],
"ยกเลิกและคืน": [
"Voids & returns",
"作废与退货"
],
"ยอด/จำนวนบิลยกเลิก-คืน · สาขาและพนักงานที่ยกเลิกบ่อย · แนวโน้ม · สถานะบิล": [
"Void/return amount & bills · branches and staff voiding often · trend · bill status",
"作废/退货金额与单数 · 经常作废的门店与员工 · 趋势 · 单据状态"
],
"ยอดบิลยกเลิก/คืน": [
"Void/return amount",
"作废/退货金额"
],
"ยอดยกเลิก": [
"Voided amount",
"作废金额"
],
"จำนวนบิลยกเลิก/คืน": [
"Void/return bills",
"作废/退货单数"
],
"สาขายกเลิกมากสุด": [
"Branch with most voids",
"作废最多门店"
],
"สถานะบิล": [
"Bill status",
"单据状态"
],
"ยกเลิก/คืน รายสาขา": [
"Voids/returns by branch",
"按门店作废/退货"
],
"ยกเลิก/คืน รายพนักงาน": [
"Voids/returns by staff",
"按员工作废/退货"
],
"ยกเลิก/คืน รายวัน": [
"Voids/returns by day",
"按日作废/退货"
],
"คนและลูกค้า": [
"People & customers",
"人员与客户"
],
"สต๊อกและการเงิน": [
"Stock & finance",
"库存与财务"
],
"ทำไมยอดขายช่วงนี้ต่างจากช่วงก่อน แยกตัวขับ (บิล × บิลเฉลี่ย)": [
"Why are sales different from the previous period? Decompose drivers (bills × avg bill)",
"为什么本期销售与上期不同？拆解驱动（单数 × 客单价）"
],
"สาขาไหนยอดตก และตกเพราะอะไร": [
"Which branches dropped and why",
"哪些门店下滑，原因是什么"
],
"ทำไมบิลเฉลี่ยลด": [
"Why did the average bill drop",
"客单价为何下降"
],
"แนวโน้มรายวันและวันที่ผิดปกติ": [
"Daily trend and unusual days",
"每日趋势与异常日"
],
"เทียบกำไรแทนยอดขาย": [
"Compare profit instead of sales",
"改看利润而非销售"
],
"สาขาและแบรนด์": [
"Branches & brands",
"门店与品牌"
],
"จัดอันดับสาขา พร้อมจุดเด่น/จุดอ่อนแต่ละสาขา": [
"Rank branches with each one's strengths/weaknesses",
"门店排名及各店优劣势"
],
"แบรนด์ไหนโต แบรนด์ไหนหด": [
"Which brands grow, which shrink",
"哪些品牌在增长，哪些在萎缩"
],
"สาขา × แบรนด์ ไหนควรผลักดัน": [
"Which branch × brand to push",
"应重点推动哪些门店 × 品牌"
],
"สินค้า": [
"Products",
"商品"
],
"สินค้าขายดี 10 อันดับ และเทียบช่วงก่อน": [
"Top 10 products vs previous",
"前 10 商品对比上期"
],
"สินค้าที่ขายตกแรงที่สุด": [
"Products falling hardest",
"下滑最严重的商品"
],
"หมวดไหนทำกำไร/ยอดดีที่สุด": [
"Which category has the best profit/sales",
"哪个品类利润/销售最好"
],
"พนักงาน": [
"Staff",
"员工"
],
"พนักงานคนไหนเก่ง/ต้องพัฒนา (บิลเฉลี่ย ชิ้นต่อบิล ส่วนลด)": [
"Who performs well / needs coaching (avg bill, units per bill, discount)",
"谁表现好/需辅导（客单价、每单件数、折扣）"
],
"ใครให้ส่วนลดสูงผิดปกติ": [
"Who gives unusually high discounts",
"谁的折扣异常高"
],
"ช่องทางและเวลา": [
"Channels & timing",
"渠道与时段"
],
"ช่วงเวลา/วันไหนขายดี ควรวางคนอย่างไร": [
"Which times/days sell best — how to staff",
"哪个时段/哪天卖得好 — 如何排班"
],
"สัดส่วนวิธีจ่ายและช่องทาง เปลี่ยนไปไหม": [
"Has the payment/channel mix changed",
"支付方式与渠道占比是否变化"
],
"สต๊อก": [
"Stock",
"库存"
],
"สินค้าที่ต้องเติมด่วนรายสาขา": [
"Items to restock urgently by branch",
"各门店急需补货商品"
],
"ของค้างไม่เคลื่อนไหว มูลค่าเท่าไร ควรโอนไปไหน": [
"Non-moving stock — how much value, where to transfer",
"不动销库存 — 价值多少，应调往哪里"
],
"กลุ่มลูกค้าไหนควรดูแล/ดึงกลับ": [
"Which customer segments to nurture/win back",
"应维护/挽回哪些客户分组"
],
"ลูกค้าซื้อซ้ำกี่ % และแบรนด์ไหนลูกค้าภักดี": [
"Repeat purchase % and which brands have loyal customers",
"回购率及哪些品牌客户忠诚"
],
"0-อา": [
"Sun",
"周日"
],
"1-จ": [
"Mon",
"周一"
],
"2-อ": [
"Tue",
"周二"
],
"3-พ": [
"Wed",
"周三"
],
"4-พฤ": [
"Thu",
"周四"
],
"5-ศ": [
"Fri",
"周五"
],
"6-ส": [
"Sat",
"周六"
],
"อา": [
"Sun",
"周日"
],
"จ": [
"Mon",
"周一"
],
"อ": [
"Tue",
"周二"
],
"พ": [
"Wed",
"周三"
],
"พฤ": [
"Thu",
"周四"
],
"ศ": [
"Fri",
"周五"
],
"ส": [
"Sat",
"周六"
],
"เงินสด": [
"Cash",
"现金"
],
"บัตรเครดิต": [
"Credit card",
"信用卡"
],
"บัตรเดบิต": [
"Debit card",
"借记卡"
],
"พร้อมเพย์": [
"PromptPay",
"PromptPay"
],
"โอนเงิน": [
"Bank transfer",
"银行转账"
],
"ผ่อนชำระ": [
"Installment",
"分期"
],
"บัตรของขวัญ": [
"Gift card",
"礼品卡"
],
"เครดิตร้าน": [
"Store credit",
"店铺余额"
],
"มาร์เก็ตเพลส": [
"Marketplace",
"电商平台"
],
"ชำระออนไลน์": [
"Online payment",
"在线支付"
],
"ไม่ระบุ": [
"Not specified",
"未注明"
],
"อื่น ๆ": [
"Other",
"其他"
],
"หน้าร้าน": [
"In-store",
"门店"
],
"เว็บไซต์": [
"Website",
"网站"
],
"อีเวนต์": [
"Event",
"活动"
],
"ขายส่ง": [
"Wholesale",
"批发"
],
"ขายแล้ว": [
"Sold",
"已售"
],
"คืนบางส่วน": [
"Partly refunded",
"部分退款"
],
"คืนครบ": [
"Refunded",
"全额退款"
],
"ยกเลิก": [
"Voided",
"已作废"
],
"สมาชิก": [
"Member",
"会员"
],
"ทั่วไป": [
"Walk-in",
"散客"
],
"หมด": [
"Out of stock",
"缺货"
],
"ต่ำกว่าจุดสั่งซื้อ": [
"Below reorder point",
"低于再订货点"
],
"เหลือน้อย (<7 วัน)": [
"Low (<7 days)",
"库存低（<7 天）"
],
"ปกติ": [
"Normal",
"正常"
],
"ลูกค้าใหม่": [
"New",
"新客户"
],
"ซื้อซ้ำ": [
"Returning",
"回头客"
],
"หายไป": [
"Lost",
"流失"
],
"ไม่เคยซื้อ": [
"Never bought",
"从未购买"
],
"≤30 วัน": [
"≤30 days",
"≤30 天"
],
"31–90 วัน": [
"31–90 days",
"31–90 天"
],
"91–180 วัน": [
"91–180 days",
"91–180 天"
],
">180 วัน": [
">180 days",
">180 天"
],
"บริการ": [
"Service",
"服务"
],
"ขายปกติ": [
"Regular sale",
"正常销售"
],
"ไม่ระบุสินค้า (ระบบเดิมไม่ส่งรหัส)": [
"Unspecified product (legacy sent no code)",
"未注明商品（旧系统未传代码）"
],
"(ไม่ระบุ)": [
"(not specified)",
"（未注明）"
],
"อื่นๆ": [
"Others",
"其他"
],
"SKU": [
"SKU",
"SKU"
],
"ของแถม": [
"Gift",
"赠品"
],
"คงเหลือ": [
"On hand",
"结存"
],
"จองไว้": [
"Reserved",
"预留"
],
"จำนวน": [
"Qty",
"数量"
],
"จำนวนรายการ": [
"Lines",
"行数"
],
"จำนวนแบรนด์ที่ซื้อ": [
"Brands bought",
"购买品牌数"
],
"จุดสั่งซื้อ": [
"Reorder point",
"再订货点"
],
"ชั่วโมง": [
"Hour",
"小时"
],
"ช่องทาง": [
"Channel",
"渠道"
],
"ซื้อล่าสุด": [
"Last purchase",
"最近购买"
],
"ต้นทุน": [
"Cost",
"成本"
],
"ที่มา": [
"Source",
"来源"
],
"นับเป็นยอดขาย": [
"Counts as sale",
"计入销售"
],
"ประเภทลูกค้า": [
"Customer type",
"客户类型"
],
"พอขายอีก (วัน)": [
"Days of cover",
"可售天数"
],
"พักตรวจ": [
"Quarantine",
"待检"
],
"ยอดซื้อสะสม": [
"Lifetime spend",
"累计消费"
],
"ยอดบิลยกเลิก": [
"Voided amount",
"作废金额"
],
"ยอดเฉลี่ยต่อบิล": [
"Avg per bill",
"客单价"
],
"ระดับ": [
"Tier",
"等级"
],
"ราคาต่อชิ้น": [
"Unit price",
"单价"
],
"วันที่": [
"Date",
"日期"
],
"วันในสัปดาห์": [
"Weekday",
"星期"
],
"วิธีชำระ": [
"Payment",
"支付方式"
],
"สถานะ": [
"Status",
"状态"
],
"สถานะสต๊อก": [
"Stock status",
"库存状态"
],
"สาขา": [
"Branch",
"门店"
],
"สาขา/คลัง": [
"Branch/warehouse",
"门店/仓库"
],
"หมวด": [
"Category",
"品类"
],
"หมวดสินค้า": [
"Category",
"品类"
],
"อายุสต๊อก (วัน)": [
"Stock age (days)",
"库龄（天）"
],
"เลขบิล": [
"Bill no.",
"单号"
],
"แต้ม": [
"Points",
"积分"
],
"แบรนด์": [
"Brand",
"品牌"
],
"แบรนด์สินค้า": [
"Product brand",
"商品品牌"
],
"แบรนด์หลัก": [
"Main brand",
"主要品牌"
],
"ไม่ได้ซื้อมา (วัน)": [
"Days since purchase",
"未购天数"
],
"ยอดขายรายบิล": [
"Sales by bill",
"按单销售"
],
"ยอดขายรายสินค้า": [
"Sales by product",
"按商品销售"
],
"สต๊อกปัจจุบัน": [
"Current stock",
"当前库存"
],
"ตัวเลข": [
"Number",
"数字"
],
"อันดับ 1": [
"Top 1",
"第 1 名"
],
"แท่ง": [
"Bar",
"柱状"
],
"แท่งนอน": [
"Horizontal bar",
"条形"
],
"เส้น": [
"Line",
"折线"
],
"พื้นที่": [
"Area",
"面积"
],
"วงกลม": [
"Donut",
"环形"
],
"ตาราง": [
"Table",
"表格"
],
"แท่งซ้อน": [
"Stacked bar",
"堆叠柱"
],
"แท่ง 100%": [
"100% bar",
"百分比柱"
],
"ตารางไขว้": [
"Pivot",
"透视表"
],
"ความร้อน": [
"Heatmap",
"热力图"
],
"กระจาย": [
"Scatter",
"散点"
],
"วัน": [
"Day",
"日"
],
"สัปดาห์": [
"Week",
"周"
],
"เดือน": [
"Month",
"月"
],
"ไตรมาส": [
"Quarter",
"季度"
]
};

export function tx(s: string | null | undefined): string {
  if (s == null) return "";
  const l = currentLocale();
  if (l === "th") return s;
  const i = l === "en" ? 0 : 1;
  const hit = TX[s];
  if (hit) return hit[i];
  if (s.includes(" + ")) return s.split(" + ").map((p) => TX[p]?.[i] ?? p).join(" + ");
  return s;
}
