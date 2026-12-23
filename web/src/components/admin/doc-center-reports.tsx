"use client";
// ศูนย์เอกสาร › รายงานทั้งหมด — การ์ดรวมทุกรายงานที่ดาวน์โหลดได้ในแอป (Excel / เปิดใน Excel ของแอป / PDF)
//   แสดงเฉพาะรายงานที่ผู้ใช้มีสิทธิ์เปิด (สิทธิ์เดียวกับเมนูของหน้านั้น) · กดการ์ด = ไปหน้านั้น แล้วใช้ปุ่มดาวน์โหลดของหน้า
import { useMemo, useState } from "react";
import { TrendingUp, Landmark, CreditCard, CalendarCheck, Boxes, Activity, ScanLine, ArrowLeftRight, Contact, Ticket, BadgePercent, Star, Coins, Users, GitCompareArrows, GraduationCap, ClipboardCheck, Package, History, FileText, Sheet, Share2, Wand2, Search, ExternalLink } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { canAnyOf, type PermissionKey } from "@/lib/permissions";

type Fmt = "excel" | "sheet" | "pdf" | "share";
type Card = { key: string; href: string; perm: PermissionKey | PermissionKey[]; icon: typeof FileText; title: [string, string, string]; desc: [string, string, string]; fmts: Fmt[]; group: "sales" | "money" | "stock" | "crm" | "people" | "other" };

const CARDS: Card[] = [
  { key: "sales", href: "/admin/sales?tab=bills", perm: "sales.view", icon: TrendingUp, group: "sales", title: ["ยอดขาย (รายบิล/รายการ)", "Sales (bills / lines)", "销售（单据/明细）"], desc: ["บิลทุกใบตามตัวกรอง รายสินค้า รายสาขา รายแบรนด์", "Every bill by filter, per product, branch and brand", "按筛选的全部单据、商品、门店、品牌"], fmts: ["excel", "sheet", "share"] },
  { key: "staff", href: "/admin/sales?tab=staff", perm: "report.employee_perf", icon: Users, group: "people", title: ["ผลงานพนักงาน", "Staff performance", "员工业绩"], desc: ["ยอดขายรายคน สินค้าขายดี เทียบทีม", "Sales per person, top products, team comparison", "个人销售、畅销品、团队对比"], fmts: ["excel", "sheet"] },
  { key: "compare", href: "/admin/compare", perm: "report.compare", icon: GitCompareArrows, group: "sales", title: ["เปรียบเทียบ", "Compare", "对比"], desc: ["เทียบช่วงเวลา สาขา แบรนด์", "Compare periods, branches and brands", "对比时间段、门店、品牌"], fmts: ["excel", "sheet"] },
  { key: "discounts", href: "/admin/discounts", perm: "report.discount", icon: BadgePercent, group: "sales", title: ["ประวัติส่วนลด", "Discount history", "折扣记录"], desc: ["ส่วนลดรายบิลแยกที่มา", "Discounts per bill by source", "按来源的单据折扣"], fmts: ["excel", "sheet"] },
  { key: "finance", href: "/admin/finance", perm: "finance.view", icon: Landmark, group: "money", title: ["การเงิน", "Finance", "财务"], desc: ["เงินเข้าตามสาขา ช่องทาง วิธีรับเงิน", "Money in by branch, channel and payment method", "按门店、渠道、收款方式的收入"], fmts: ["excel", "sheet", "share"] },
  { key: "payments", href: "/admin/payments", perm: "finance.view", icon: CreditCard, group: "money", title: ["รับชำระ / EDC", "Payments / EDC", "收款 / EDC"], desc: ["รายการรับชำระ เครื่อง EDC ค่าธรรมเนียม MDR", "Payments, EDC terminals and MDR fees", "收款、EDC 终端、MDR 手续费"], fmts: ["excel", "sheet"] },
  { key: "periods", href: "/admin/periods", perm: ["period.close", "period.reopen", "finance.view"], icon: CalendarCheck, group: "money", title: ["ปิดงวด / VAT", "Period close / VAT", "期间结账 / 增值税"], desc: ["สรุปงวดรายเดือน รายสาขา ทุกฉบับ", "Monthly period summary per branch, every version", "按门店每月期间汇总（全部版本）"], fmts: ["excel", "sheet", "pdf"] },
  { key: "commission", href: "/admin/commission", perm: ["commission.view", "commission.manage", "commission.self"], icon: Coins, group: "people", title: ["ค่าคอมมิชชัน", "Commission", "佣金"], desc: ["แผนค่าคอม เป้า ขั้น ค่าคอมรายคน/รายสาขา", "Commission plans, targets, tiers, payouts per person/branch", "佣金计划、目标、档位、每人/门店佣金"], fmts: ["excel", "sheet"] },
  { key: "inventory", href: "/admin/inventory", perm: "inventory.view", icon: Boxes, group: "stock", title: ["สต๊อก", "Stock", "库存"], desc: ["ยอดคงเหลือรายสาขา คำแนะนำเติมของ", "On-hand per branch and restock advice", "各门店库存与补货建议"], fmts: ["excel", "sheet", "share"] },
  { key: "movement", href: "/admin/inventory?tab=ledger", perm: "inventory.view", icon: Activity, group: "stock", title: ["ความเคลื่อนไหวสต๊อก", "Stock movement", "库存变动"], desc: ["สมุดสต๊อกทุกการเปลี่ยนยอด", "Stock ledger of every change", "所有库存变动台账"], fmts: ["excel", "sheet"] },
  { key: "serials", href: "/admin/serials", perm: "inventory.view", icon: ScanLine, group: "stock", title: ["ตามรอย SN", "Serial tracking", "序列号追踪"], desc: ["เส้นทางรายเครื่องตั้งแต่รับเข้าถึงขาย", "Per-unit journey from receipt to sale", "单台从入库到销售的轨迹"], fmts: ["excel"] },
  { key: "transfers", href: "/admin/transfers", perm: "transfer.request", icon: ArrowLeftRight, group: "stock", title: ["โอนย้าย", "Transfers", "调拨"], desc: ["ใบโอนทุกสถานะ ผลต่าง ใบส่งคืน", "Transfers by status, discrepancies, returns", "各状态调拨单、差异、退回"], fmts: ["excel", "sheet", "pdf"] },
  { key: "counts", href: "/admin/work?view=counts", perm: ["inventory.count_plan", "inventory.count_approve"], icon: ClipboardCheck, group: "stock", title: ["ผลนับสต๊อก", "Stock count results", "盘点结果"], desc: ["ผลรอบนับรายสินค้า สาเหตุผลต่าง (AI)", "Count results per product, variance causes (AI)", "按商品盘点结果、差异原因（AI）"], fmts: ["excel", "sheet", "share"] },
  { key: "products", href: "/admin/products", perm: "product.view", icon: Package, group: "stock", title: ["สินค้า / ราคา", "Products / prices", "商品 / 价格"], desc: ["แคตตาล็อก ราคาหลัก ราคาช่วงเวลา", "Catalog, base and period prices", "目录、基础价与时段价"], fmts: ["excel", "sheet"] },
  { key: "customers", href: "/admin/customers", perm: "customer.view", icon: Contact, group: "crm", title: ["ลูกค้า (CRM)", "Customers (CRM)", "客户（CRM）"], desc: ["ลูกค้า RFM กลุ่ม ประวัติซื้อ", "Customers, RFM, segments, purchase history", "客户、RFM、分群、购买记录"], fmts: ["excel", "sheet", "share"] },
  { key: "campaigns", href: "/admin/campaigns", perm: "campaign.manage", icon: Ticket, group: "crm", title: ["แคมเปญ / คูปอง", "Campaigns / coupons", "活动 / 优惠券"], desc: ["การใช้แคมเปญ ส่วนลดที่ให้ ยอดที่เกิด", "Campaign usage, discount given, revenue", "活动使用、折扣、带来的销售"], fmts: ["excel", "sheet", "share"] },
  { key: "loyalty", href: "/admin/loyalty", perm: "loyalty.manage", icon: Star, group: "crm", title: ["แต้มสะสม", "Loyalty points", "积分"], desc: ["แต้มที่ได้/ใช้ รายแบรนด์", "Points earned / redeemed per brand", "按品牌的积分获得/使用"], fmts: ["excel", "sheet"] },
  { key: "learning", href: "/admin/learning", perm: "guide.view", icon: GraduationCap, group: "people", title: ["ผลการเรียน / ใบคะแนน", "Learning / score sheets", "学习成绩单"], desc: ["ความคืบหน้าคู่มือ คะแนนสอบรายคน", "Guide progress and quiz scores per person", "手册进度与个人考试成绩"], fmts: ["excel", "sheet", "share"] },
  { key: "deferred", href: "/admin/deferred-sales", perm: "deferred_sale.manage", icon: FileText, group: "sales", title: ["บิลขายย้อนหลัง", "Deferred sales", "补录销售"], desc: ["บิลค้างส่ง รอลงบัญชี", "Pending / to-be-posted sales", "待交货、待入账销售"], fmts: ["excel"] },
  { key: "activity", href: "/admin/activity", perm: "audit.view", icon: History, group: "other", title: ["บันทึกการแก้ไข", "Activity log", "修改记录"], desc: ["ใครแก้อะไร เมื่อไร รายฟิลด์", "Who changed what and when, per field", "谁在何时修改了什么"], fmts: ["excel", "sheet"] },
  { key: "insights", href: "/admin/insights", perm: "report.employee_perf", icon: Wand2, group: "other", title: ["ผู้ช่วย AI / แดชบอร์ด", "AI assistant / dashboards", "AI 助手 / 仪表板"], desc: ["แดชบอร์ดที่สร้างด้วย AI ดาวน์โหลด/แชร์ได้", "AI-built dashboards to download or share", "AI 仪表板，可下载/分享"], fmts: ["excel", "share"] },
  { key: "sheets", href: "/admin/sheets", perm: "sheet.use", icon: Sheet, group: "other", title: ["ชีตงาน (Excel ในแอป)", "Work sheets (in-app Excel)", "工作表（应用内 Excel）"], desc: ["ไฟล์ที่เปิดจากทุกรายงาน แก้ไข/แชร์/ดาวน์โหลด", "Sheets opened from any report — edit, share, download", "从各报表打开的工作表"], fmts: ["excel", "sheet", "share"] },
  { key: "shares", href: "/admin/shares", perm: "report.share", icon: Share2, group: "other", title: ["ลิงก์ที่แชร์", "Shared links", "分享链接"], desc: ["ทุกลิงก์ที่แชร์ออกไป วันหมดอายุ จำนวนเปิด", "Every shared link, expiry and opens", "全部分享链接、有效期、打开次数"], fmts: ["share"] },
];

export function DocCenterReports() {
  const { L } = useI18n();
  const { employee } = useSession();
  const [q, setQ] = useState("");
  const list = useMemo(() => CARDS.filter((c) => canAnyOf(employee, c.perm))
    .filter((c) => !q || [...c.title, ...c.desc].some((s) => s.toLowerCase().includes(q.toLowerCase()))), [employee, q]);
  const fmtLabel = (f: Fmt) => f === "excel" ? "Excel" : f === "sheet" ? L("Excel ของแอป", "App Excel", "应用 Excel") : f === "pdf" ? "PDF" : L("แชร์ลิงก์", "Share link", "分享链接");
  const groups: [Card["group"], string][] = [["sales", L("ยอดขาย", "Sales", "销售")], ["money", L("การเงิน", "Finance", "财务")], ["stock", L("สต๊อก / โอน / นับ", "Stock / transfer / count", "库存 / 调拨 / 盘点")], ["crm", L("ลูกค้า / แคมเปญ", "Customers / campaigns", "客户 / 活动")], ["people", L("พนักงาน / การเรียนรู้", "Staff / learning", "员工 / 学习")], ["other", L("อื่น ๆ", "Other", "其他")]];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[13px] text-muted mr-auto">{L("ทุกรายงานที่ดาวน์โหลดได้ในระบบ — กดการ์ดเพื่อเปิดหน้ารายงาน แล้วใช้ปุ่ม Excel / เปิดใน Excel ของแอป ของหน้านั้น (ข้อมูลตรงตามตัวกรองที่ตั้ง)", "Every downloadable report — click a card to open the report, then use its Excel / Open in app Excel buttons (data follows your filters)", "系统内全部可下载报表 — 点击卡片打开报表，再用该页的 Excel / 应用 Excel 按钮（按筛选导出）")}</p>
        <div className="relative w-full sm:w-64"><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหารายงาน", "Search reports", "搜索报表")} className="w-full h-9 pl-8 pr-2 rounded-xl border border-line bg-surface text-[12.5px]" /></div>
      </div>
      {groups.map(([g, label]) => {
        const cs = list.filter((c) => c.group === g);
        if (!cs.length) return null;
        return (
          <section key={g} className="space-y-2">
            <p className="text-[12px] font-semibold text-muted">{label}</p>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {cs.map((c) => { const I = c.icon; return (
                <a key={c.key} href={c.href} className="group rounded-2xl border border-line bg-surface p-3.5 flex gap-3 hover:border-brand/50 hover:shadow-sm transition">
                  <span className="h-10 w-10 shrink-0 grid place-items-center rounded-xl bg-brand/10 text-brand"><I size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[13.5px] font-semibold">{L(...c.title)}<ExternalLink size={12} className="text-muted opacity-0 group-hover:opacity-100" /></span>
                    <span className="block text-[11.5px] text-muted">{L(...c.desc)}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1">{c.fmts.map((f) => <span key={f} className="px-1.5 py-0.5 rounded-md bg-surface2 text-[10.5px] text-muted">{fmtLabel(f)}</span>)}</span>
                  </span>
                </a>); })}
            </div>
          </section>
        );
      })}
      {!list.length ? <p className="text-center text-sm text-muted py-10">{L("ไม่มีรายงานที่คุณมีสิทธิ์เปิด", "No reports you can open", "没有可打开的报表")}</p> : null}
    </div>
  );
}
