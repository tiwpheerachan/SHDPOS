"use client";
// =====================================================================
// วิเคราะห์ CRM (แท็บในหน้าลูกค้า) — จากบิลทั้งหมด POS + Lark (pos_crm_insights)
//   1) ตัวเลขหลัก · 2) กลุ่มลูกค้า RFM 7 กลุ่ม + สิ่งที่ควรทำ + ดูรายชื่อ/สร้างงานติดตามทั้งกลุ่ม
//   3) การกลับมาซื้อตามเดือนที่ซื้อครั้งแรก · 4) ระยะเวลาถึงการซื้อครั้งที่ 2 · 5) ซื้อข้ามแบรนด์ · 6) ลูกค้าใหม่รายเดือน
//   7) อัตราเก็บข้อมูลลูกค้า รายสาขา/พนักงาน (90 วัน) · 8) รายชื่อพร้อมโทร: ดึงกลับ / ชวนซื้อครั้งที่ 2 / นิติบุคคล
// =====================================================================
import { useEffect, useState } from "react";
import { ArrowRight, Users, Repeat, Database, Building2, Layers, Crown, HeartPulse, Gem, Moon, AlertOctagon, Ghost, UserPlus, ListPlus, Phone, Check } from "lucide-react";
import { Card, SectionTitle, EmptyState } from "@/components/ui";
import { formatCompact, formatInt, formatTHB } from "@/lib/money";
import { useToast } from "@/components/toast-host";
import { useCountUp, useArmed } from "@/components/admin/motion";
import { tip, HowToRead, Legend, type TipContent } from "@/components/admin/chart-tip";
import { adminSrc, type DrillStart, type CustSrc } from "@/components/admin/customer-drill";
import { tr } from "@/lib/i18n/tr";

type L3 = (th: string, en: string, zh: string) => string;
type Person = { id: string; name: string; phone: string | null; spend: number; bills: number; rec: number; corp?: boolean };
type Crm = {
  kpi: { customers: number; bills: number; linked_bills: number; capture_90d: number | null; repeat: number; spend: number; corp: number; corp_spend: number; multi_brand: number };
  rfm: { segment: SegKey; n: number; spend: number; avg_rec: number; avg_bills: number; avg_spend: number }[];
  cohort: { m: string; size: number; ret: number[] }[];
  second: number[];
  brands: { id: string; name: string; customers: number }[];
  overlap: { a: string; b: string; n: number }[];
  new_monthly: { m: string; n: number; corp: number }[];
  capture_branch: { label: string; bills: number; linked: number; rate: number }[];
  capture_staff: { label: string; bills: number; linked: number; rate: number }[];
  winback: Person[]; nudge2: Person[]; corp_top: Person[];
};
type SegKey = "champions" | "new_recent" | "need_care" | "big_once" | "dormant" | "cant_lose" | "lost";

// ชื่อ/คำอธิบายแปลตามภาษา ณ เวลาเรียก · task = ชื่องานที่บันทึกลงระบบ (คงภาษาไทย)
const segs = (): Record<SegKey, { icon: typeof Crown; tone: string; th: string; desc: string; act: string; task: string; due: number }> => ({
  champions: { icon: Crown, tone: "#7950D8", th: tr("ลูกค้าชั้นดี", "Champions", "优质客户"), desc: tr("ซื้อซ้ำ และเพิ่งซื้อใน 90 วัน", "Repeat buyers, bought within 90 days", "复购且90天内有购买"), act: tr("ให้สิทธิ์พิเศษ ชวนรีวิว/แนะนำเพื่อน แจ้งสินค้าใหม่ก่อนใคร", "Give perks, ask for reviews/referrals, early access to new products", "给予专属权益，邀请评价/推荐好友，新品优先通知"), task: "ขอบคุณลูกค้าชั้นดี + แจ้งสิทธิ์พิเศษ", due: 7 },
  new_recent: { icon: UserPlus, tone: "#2EA88A", th: tr("ลูกค้าใหม่ล่าสุด", "New customers", "新客户"), desc: tr("ซื้อครั้งแรกใน 90 วัน", "First purchase within 90 days", "90天内首次购买"), act: tr("ขอบคุณ สอนใช้งาน แนะนำอุปกรณ์เสริม/บริการ ชวนซื้อครั้งที่ 2", "Thank them, onboard, suggest accessories/services, nudge a 2nd purchase", "致谢、指导使用、推荐配件/服务，促成第二次购买"), task: "โทรติดตามการใช้งาน + แนะนำอุปกรณ์เสริม", due: 7 },
  need_care: { icon: HeartPulse, tone: "#E0894F", th: tr("ต้องดูแล", "Need attention", "需关怀"), desc: tr("เคยซื้อซ้ำ แต่ห่างไป 3–12 เดือน", "Repeat buyers, inactive 3–12 months", "曾复购，但已3–12个月未购买"), act: tr("โทรถามการใช้งาน เสนอโปรเฉพาะคน ก่อนหายไป", "Call to check in, offer a personal deal before they leave", "电话回访，提供专属优惠，防止流失"), task: "โทรดูแลลูกค้าประจำที่ห่างหาย", due: 5 },
  big_once: { icon: Gem, tone: "#2F80ED", th: tr("ซื้อครั้งเดียวยอดสูง", "Big one-time buyers", "单次高额客户"), desc: tr("ซื้อ ≥ ฿20,000 ครั้งเดียว ไม่กลับมา >90 วัน", "One purchase ≥ ฿20,000, no return >90 days", "单次购买 ≥ ฿20,000，超过90天未回购"), act: tr("ดูแลหลังการขาย บริการ/ประกัน อุปกรณ์เสริมที่เข้ากับของที่ซื้อ", "After-sales care, service/warranty, matching accessories", "售后关怀、服务/保修、搭配配件"), task: "ดูแลหลังการขาย + เสนออุปกรณ์เสริม", due: 7 },
  dormant: { icon: Moon, tone: "#8F959E", th: tr("กำลังห่างหาย", "Drifting away", "渐流失"), desc: tr("ซื้อครั้งเดียว 3–12 เดือนก่อน", "One purchase 3–12 months ago", "3–12个月前仅购买一次"), act: tr("แคมเปญดึงกลับ (คูปอง/ของแถม) ผ่าน LINE/SMS", "Win-back campaign (coupon/gift) via LINE/SMS", "通过 LINE/短信发送挽回活动（优惠券/赠品）"), task: "ส่งข้อเสนอดึงกลับ", due: 14 },
  cant_lose: { icon: AlertOctagon, tone: "#D6454A", th: tr("ห้ามเสีย", "Can't lose", "不能流失"), desc: tr("เคยซื้อซ้ำ แต่หายไปเกิน 1 ปี", "Repeat buyers, gone over 1 year", "曾复购，但已超过1年未购买"), act: tr("โทรหาด้วยตัวเอง ถามเหตุผล ข้อเสนอพิเศษ", "Call personally, ask why, make a special offer", "亲自致电询问原因并提供特别优惠"), task: "โทรหาลูกค้าประจำที่หายไป + ข้อเสนอพิเศษ", due: 3 },
  lost: { icon: Ghost, tone: "#B0B5BC", th: tr("หายไปแล้ว", "Lost", "已流失"), desc: tr("ซื้อครั้งเดียว เกิน 1 ปี", "One purchase, over 1 year ago", "仅购买一次，已超过1年"), act: tr("แคมเปญวงกว้างต้นทุนต่ำ ไม่ต้องโทรรายคน", "Low-cost broad campaign, no individual calls", "低成本大范围活动，无需逐个致电"), task: "แคมเปญวงกว้าง", due: 30 },
});
const ORDER: SegKey[] = ["champions", "new_recent", "need_care", "big_once", "cant_lose", "dormant", "lost"];
const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mLabel = (m: string) => { const i = +m.slice(5) - 1; return `${tr(TH_M[i], EN_M[i], `${i + 1}月`)} ${m.slice(2, 4)}`; };
const due = (days: number) => new Date(Date.now() + 7 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);

export function CrmInsights({ L, brandId, branchId, onOpen, onDrill, src, preset, publicView, onData }: { L: L3; brandId?: string | null; branchId?: string | null; onOpen?: (id: string) => void; onDrill: (s: DrillStart) => void; src?: CustSrc; preset?: Crm | null; publicView?: boolean; onData?: (d: Crm) => void }) {
  const toast = useToast();
  const [d, setD] = useState<Crm | null>(null), [err, setErr] = useState("");
  const [made, setMade] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (preset) { setD(preset); return; }
    let alive = true; setD(null); setErr("");
    void fetch((src ?? adminSrc(brandId, branchId))("crm", {})).then(async (r) => { const j = await r.json(); if (!alive) return; if (r.ok) { setD(j.crm); onData?.(j.crm); } else setErr(j.error ?? L("โหลดไม่สำเร็จ", "Failed to load", "加载失败")); }).catch(() => alive && setErr(L("โหลดไม่สำเร็จ", "Failed to load", "加载失败")));
    return () => { alive = false; };
  }, [brandId, branchId, preset, src]); // eslint-disable-line react-hooks/exhaustive-deps

  const quickTask = async (p: Person, title: string, days: number) => {
    const r = await fetch("/api/admin/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "bulk", customer_ids: [p.id], title, due_date: due(days) }) });
    const j = await r.json(); if (r.ok) { setMade((s) => new Set(s).add(p.id)); toast.push({ tone: "ok", title: j.created ? L("เพิ่มงานติดตามแล้ว", "Task added", "已添加任务") : L("มีงานนี้อยู่แล้ว", "Already has this task", "已有任务") }); }
    else toast.push({ tone: "danger", title: j.error ?? "error" });
  };

  if (err) return <Card className="p-6 text-sm text-danger">{err}</Card>;
  if (!d) return <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">{Array.from({ length: 10 }, (_, i) => <div key={i} className="h-28 rounded-[22px] bg-surface2/60 animate-pulse" />)}</div>;

  const k = d.kpi;
  const segTotal = d.rfm.reduce((s, x) => s + x.n, 0) || 1, spendTotal = d.rfm.reduce((s, x) => s + Number(x.spend), 0) || 1;
  const secondTotal = d.second.reduce((a, b) => a + b, 0) || 1;
  const secLabels = [L("≤ 30 วัน", "≤30d", "≤30天"), L("31–90 วัน", "31–90d", "31–90天"), L("91–180 วัน", "91–180d", "91–180天"), L("181–365 วัน", "181–365d", "181–365天"), L("เกิน 1 ปี", ">1y", ">1年")];
  const peakSecond = d.second.indexOf(Math.max(...d.second));
  const ov = (a: string, b: string) => d.overlap.find((o) => o.a === a && o.b === b)?.n ?? 0;
  const ovMax = Math.max(1, ...d.overlap.map((o) => o.n));
  const nmMax = Math.max(1, ...d.new_monthly.map((x) => x.n));
  const rateTone = (r: number) => (r >= 70 ? "rgb(var(--c-ok))" : r >= 40 ? "rgb(var(--c-warn))" : "rgb(var(--c-danger))");

  return (
    <div className="space-y-4">
      {/* 1) ตัวเลขหลัก */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { def: L("ลูกค้าที่รู้ตัวตนและมีบิลอย่างน้อย 1 บิล (POS + Lark ไม่รวมบิลคืน)", "Identified customers with ≥1 bill", "至少有 1 张单据的已识别客户"), dr: { title: L("ลูกค้าที่ซื้อแล้วทั้งหมด", "All buyers", "全部已购"), f: {}, by: "rfm" }, icon: Users, l: L("ลูกค้าที่ซื้อแล้ว", "Customers who bought", "已购客户"), v: formatInt(k.customers), h: L(`ยอดรวม ${formatCompact(Number(k.spend))}`, `Spend ${formatCompact(Number(k.spend))}`, `消费 ${formatCompact(Number(k.spend))}`) },
          { def: L("% ของลูกค้าที่ซื้อตั้งแต่ 2 บิลขึ้นไป", "% of customers with 2+ bills", "购买 2 单以上的客户占比"), dr: { title: L("ลูกค้าที่ซื้อซ้ำ", "Repeat customers", "复购客户"), f: { repeat: "1" }, by: "bills_band" }, icon: Repeat, l: L("อัตราซื้อซ้ำ", "Repeat rate", "复购率"), v: `${k.customers ? ((k.repeat / k.customers) * 100).toFixed(1) : 0}%`, h: L(`${formatInt(k.repeat)} คนซื้อ ≥ 2 บิล`, `${k.repeat} with ≥2 bills`, `${formatInt(k.repeat)} 人 ≥2 单`) },
          { def: L("% ของบิลใน 90 วันที่เก็บเบอร์/อีเมลลูกค้าได้ — เป้า ≥ 70% (ต่ำ = ติดตามลูกค้าไม่ได้)", "% of bills (90d) with customer contact — target ≥70%", "90 天内留有客户联系方式的单据占比 — 目标 ≥70%"), dr: { title: L("ลูกค้าที่ซื้อใน 90 วัน แยกสาขา", "Customers active 90d by branch", "90天活跃客户"), f: { active_days: "90" }, by: "branch" }, icon: Database, l: L("เก็บข้อมูลลูกค้าได้ (90 วัน)", "Customer capture (90d)", "客户信息采集率"), v: k.capture_90d == null ? "—" : `${k.capture_90d}%`, h: L("บิลที่รู้ว่าใครซื้อ — ยิ่งสูงยิ่งทำ CRM ได้", "Bills with a known customer", "已知客户的单据 — 越高越便于做 CRM") },
          { def: L("ชื่อลูกค้ามีคำว่า บริษัท/บจก./หจก./จำกัด/Co.,Ltd — ยอดต่อรายมักสูง ควรดูแลแบบลูกค้าองค์กร", "Name contains company keywords", "名称含公司关键词（公司/有限/Co.,Ltd）"), dr: { title: L("ลูกค้านิติบุคคล", "Corporate customers", "企业客户"), f: { corp: "true" }, by: "brand", task: L("ดูแลลูกค้าองค์กร / เสนอราคาโครงการ", "Corporate account care", "企业客户维护 / 项目报价") }, icon: Building2, l: L("ลูกค้านิติบุคคล", "Corporate customers", "企业客户"), v: formatInt(k.corp), h: L(`${((Number(k.corp_spend) / Math.max(1, Number(k.spend))) * 100).toFixed(0)}% ของยอดลูกค้า`, `${((Number(k.corp_spend) / Math.max(1, Number(k.spend))) * 100).toFixed(0)}% of spend`, `占客户消费 ${((Number(k.corp_spend) / Math.max(1, Number(k.spend))) * 100).toFixed(0)}%`) },
          { def: L("ลูกค้าที่ซื้อตั้งแต่ 2 แบรนด์ขึ้นไป — โอกาสแนะนำแบรนด์อื่นในเครือ", "Customers who bought 2+ brands", "购买 2 个以上品牌的客户 — 交叉销售机会"), dr: { title: L("ลูกค้าแยกตามแบรนด์", "Customers by brand", "按品牌客户"), f: {}, by: "brand" }, icon: Layers, l: L("ซื้อหลายแบรนด์", "Multi-brand customers", "跨品牌客户"), v: formatInt(k.multi_brand), h: L("โอกาสขายข้ามแบรนด์", "Cross-sell opportunity", "交叉销售机会") },
        ].map((x) => (
          <button key={x.l} {...tip(`k-${x.l}`, { title: x.l, rows: [{ label: L("ค่า", "Value", "值"), value: x.v, strong: true }], note: `${x.def} · ${x.h}`, action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") }, () => onDrill(x.dr as DrillStart))} onClick={() => onDrill(x.dr as DrillStart)} className="text-left rounded-[22px] border border-line/70 bg-surface p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card"><p className="text-[11px] text-muted flex items-center gap-1.5"><x.icon size={13} />{x.l}</p><p className="text-2xl font-semibold tnum mt-1">{x.v}</p><p className="text-[11px] text-muted mt-0.5">{x.h}</p></button>
        ))}
      </div>

      {/* 2) กลุ่มลูกค้า RFM */}
      <Card className="p-5">
        <SectionTitle right={<span className="text-[11px] text-muted">{L("กดการ์ดเพื่อดูรายชื่อ / สร้างงานติดตามทั้งกลุ่ม", "Click a card to see members / create tasks", "点击查看名单/批量建任务")}</span>}>{L("กลุ่มลูกค้า และสิ่งที่ควรทำ", "Segments & next actions", "客户分群与行动")} <HowToRead id="rfm" title={L("กลุ่ม RFM — สีหมายถึง", "RFM groups — colours", "RFM 分组")} note={L("แบ่งจาก ซื้อล่าสุดเมื่อไร (R) · ซื้อกี่บิล (F) · ยอดเท่าไร (M) · ลูกค้า 1 คนอยู่กลุ่มเดียว · วงกลมบนการ์ด = % ของลูกค้าทั้งหมด", "Based on recency, frequency, monetary", "按最近购买 (R) · 频次 (F) · 金额 (M) 分组 · 每位客户只属一组 · 卡片圆环 = 占全部客户比例")} legend={ORDER.map((k) => ({ color: segs()[k].tone, label: segs()[k].th, meaning: segs()[k].desc }))} /></SectionTitle>
        <ShareBar parts={ORDER.flatMap((s) => { const x = d.rfm.find((r) => r.segment === s); return x ? [{ key: s, label: segs()[s].th, n: x.n, tone: segs()[s].tone, desc: segs()[s].desc }] : []; })} total={segTotal} L={L} />
        <div className="stagger grid sm:grid-cols-2 xl:grid-cols-4 gap-3 mt-4">
          {ORDER.map((s, i) => {
            const x = d.rfm.find((r) => r.segment === s); if (!x) return null;
            return <SegmentCard key={s} seg={s} x={x} share={x.n / segTotal} spendShare={Number(x.spend) / spendTotal} delay={i * 70} L={L} onClick={() => onDrill({ title: segs()[s].th, f: { rfm: s }, by: "brand", task: segs()[s].task })} />;
          })}
        </div>
      </Card>

      <div className="grid grid-cols-12 gap-3">
        {/* 3) cohort */}
        <Card className="col-span-12 xl:col-span-7 p-5">
          <SectionTitle>{L("ลูกค้ากลับมาซื้อซ้ำ (ตามเดือนที่ซื้อครั้งแรก)", "Return rate by first-purchase month", "按首购月复购率")} <HowToRead id="cohort" title={L("วิธีอ่านตารางนี้", "How to read", "如何阅读")} note={L("แต่ละแถว = ลูกค้าที่ซื้อครั้งแรกในเดือนนั้น · ช่อง \"เดือน N\" = % ที่กลับมาซื้ออีกครั้งในเดือนที่ N หลังซื้อครั้งแรก · สีม่วงเข้ม = กลับมาซื้อมาก · จุด · = ยังไม่ถึงเดือนนั้น", "Rows = first-purchase month; cells = % returning in month N", "每行 = 当月首次购买的客户 · \"第N月\" = 首购后第N月回购的比例 · 深紫 = 回购多 · 圆点 · = 尚未到该月")} legend={[{ color: "rgb(var(--c-brand) / .12)", label: L("อ่อน", "Light", "浅"), meaning: L("กลับมาน้อย", "Few return", "回购少") }, { color: "rgb(var(--c-brand) / .55)", label: L("เข้ม", "Dark", "深"), meaning: L("กลับมามาก", "Many return", "回购多") }]} /></SectionTitle>
          <div className="overflow-auto mt-3">
            <table className="w-full text-xs">
              <thead><tr className="text-muted"><th className="text-left font-medium py-1.5">{L("ซื้อครั้งแรก", "First buy", "首购")}</th><th className="text-right font-medium px-2">{L("ลูกค้า", "Customers", "客户")}</th>
                {[1, 2, 3, 4, 5, 6].map((m) => <th key={m} className="font-medium px-1 text-center">{L(`เดือน ${m}`, `M${m}`, `第${m}月`)}</th>)}</tr></thead>
              <tbody>{d.cohort.map((c) => (
                <tr key={c.m} className="border-t border-line/50">
                  <td className="py-1.5 whitespace-nowrap">{mLabel(c.m)}</td><td className="px-2 text-right tnum"><button onClick={() => onDrill({ title: L(`ซื้อครั้งแรก ${mLabel(c.m)}`, `First bought ${mLabel(c.m)}`, `首购 ${mLabel(c.m)}`), f: { cohort: c.m }, by: "month" })} className="hover:underline underline-offset-2">{formatInt(c.size)}</button></td>
                  {c.ret.map((v, i) => { const future = new Date(`${c.m}-01T00:00:00+07:00`).getTime() + (i + 1) * 31 * 86400_000 > Date.now();
                    const mm = (() => { const t = new Date(`${c.m}-01T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + i + 1); return t.toISOString().slice(0, 7); })();
                    const cell = () => onDrill({ title: L(`ซื้อครั้งแรก ${mLabel(c.m)} กลับมาซื้อ ${mLabel(mm)}`, `Cohort ${mLabel(c.m)} returned ${mLabel(mm)}`, `首购 ${mLabel(c.m)}，于 ${mLabel(mm)} 回购`), f: { cohort: c.m, month: mm }, by: "brand" });
                    return <td key={i} {...(future ? {} : tip(`co-${c.m}-${i}`, { title: L(`ซื้อครั้งแรก ${mLabel(c.m)} → เดือนที่ ${i + 1} (${mLabel(mm)})`, `${mLabel(c.m)} → month ${i + 1}`, `首购 ${mLabel(c.m)} → 第 ${i + 1} 个月（${mLabel(mm)}）`), color: `rgb(var(--c-brand) / ${Math.min(0.6, 0.05 + v / 12)})`, rows: [{ label: L("ลูกค้าเริ่มต้น", "Cohort size", "首购人数"), value: formatInt(c.size) }, { label: L("กลับมาซื้อ", "Returned", "回购"), value: `${v}% (~${formatInt(Math.round((v / 100) * c.size))} ${L("คน", "people", "人")})`, strong: true }], note: L(`ลูกค้าที่ซื้อครั้งแรกเดือน ${mLabel(c.m)} และกลับมาซื้ออีกในเดือน ${mLabel(mm)}`, `Customers who first bought in ${mLabel(c.m)} and came back in ${mLabel(mm)}`, `首购于 ${mLabel(c.m)} 的客户，在 ${mLabel(mm)} 再次购买`), action: v ? L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") : undefined }, v ? cell : undefined))} onClick={future || !v ? undefined : () => onDrill({ title: L(`ซื้อครั้งแรก ${mLabel(c.m)} กลับมาซื้อ ${mLabel(mm)}`, `Cohort ${mLabel(c.m)} returned ${mLabel(mm)}`, `首购 ${mLabel(c.m)}，于 ${mLabel(mm)} 回购`), f: { cohort: c.m, month: mm }, by: "brand" })} className={`px-1 py-1 text-center tnum text-[11px] ${future || !v ? "" : "cursor-pointer hover:outline hover:outline-1 hover:outline-ink/40 rounded"}`} style={{ background: future ? undefined : `rgb(var(--c-brand) / ${Math.min(0.6, 0.05 + v / 12)})` }}>{future ? <span className="text-muted">·</span> : `${v}%`}</td>; })}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted mt-2">{L("% ของลูกค้าแต่ละเดือนที่กลับมาซื้ออีกครั้งในเดือนที่ 1–6 หลังซื้อครั้งแรก · ยอด Lark ล่าสุดอาจช้ากว่าจริงไม่กี่วัน", "% returning in months 1–6 after first purchase", "首购后第 1–6 个月再次购买的客户占比 · Lark 最新数据可能延迟几天")}</p>
        </Card>
        {/* 4) time to 2nd */}
        <Card className="col-span-12 xl:col-span-5 p-5">
          <SectionTitle>{L("ซื้อครั้งที่ 2 หลังครั้งแรกนานแค่ไหน", "Time to second purchase", "到第二次购买的时间")} <HowToRead id="second" title={L("วิธีอ่าน", "How to read", "如何阅读")} note={L("นับเฉพาะลูกค้าที่ซื้อ ≥ 2 ครั้ง ว่าครั้งที่ 2 ห่างจากครั้งแรกกี่วัน · แถบม่วงเข้ม = ช่วงที่ลูกค้ากลับมามากที่สุด", "Only customers with 2+ purchases · dark = most common gap", "仅统计购买 2 次以上的客户：第 2 次距第 1 次多少天 · 深紫 = 最常见区间")} legend={[{ color: "rgb(var(--c-brand))", label: L("ม่วงเข้ม", "Dark purple", "深紫"), meaning: L("ช่วงที่มากที่สุด", "Most common", "最多") }, { color: "rgb(var(--chart-1) / 0.5)", label: L("ม่วงอ่อน", "Light", "浅"), meaning: L("ช่วงอื่น", "Others", "其他") }]} /></SectionTitle>
          <div className="mt-3 space-y-1">{d.second.map((n, i) => (
            <button key={i} {...tip(`sec-${i}`, { title: L(`ซื้อครั้งที่ 2 ห่างจากครั้งแรก ${secLabels[i]}`, `2nd purchase after ${secLabels[i]}`, `第 2 次购买距首购 ${secLabels[i]}`), color: i === peakSecond ? "rgb(var(--c-brand))" : "rgb(var(--chart-1) / 0.5)", rows: [{ label: L("ลูกค้า", "Customers", "客户"), value: formatInt(n), strong: true }, { label: L("ของลูกค้าที่ซื้อซ้ำ", "of repeat buyers", "占复购"), value: `${((n / secondTotal) * 100).toFixed(1)}%` }], note: i === peakSecond ? L("ช่วงที่ลูกค้ากลับมาซื้อมากที่สุด — ตั้งงานติดตามลูกค้าใหม่ก่อนถึงช่วงนี้", "Most common gap", "最常见区间 — 在此之前跟进新客户") : undefined, action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") }, () => onDrill({ title: L(`ซื้อครั้งที่ 2 ภายใน ${secLabels[i]}`, `2nd purchase ${secLabels[i]}`, `第 2 次购买在 ${secLabels[i]} 内`), f: { gap_band: String(i) }, by: "brand" }))} onClick={() => onDrill({ title: L(`ซื้อครั้งที่ 2 ภายใน ${secLabels[i]}`, `2nd purchase ${secLabels[i]}`, `第 2 次购买在 ${secLabels[i]} 内`), f: { gap_band: String(i) }, by: "brand" })} className="block w-full text-left rounded-lg px-1.5 py-1 -mx-1.5 hover:bg-surface2/70 transition-colors"><div className="flex justify-between text-xs mb-1"><span>{secLabels[i]}</span><span className="tnum"><b>{formatInt(n)}</b> <span className="text-muted">{((n / secondTotal) * 100).toFixed(0)}%</span></span></div>
              <div className="h-2 rounded-full bg-surface2 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${(n / Math.max(...d.second, 1)) * 100}%`, background: i === peakSecond ? "rgb(var(--c-brand))" : "rgb(var(--chart-1) / 0.5)" }} /></div></button>
          ))}</div>
          <p className="text-[12px] mt-3 rounded-lg bg-brand/[0.06] px-3 py-2">{L(`ลูกค้าที่กลับมาซื้อ ส่วนใหญ่กลับมาใน ${secLabels[peakSecond]} — ตั้งงานติดตามลูกค้าใหม่ก่อนช่วงนี้`, `Most repeat buyers return within ${secLabels[peakSecond]}`, `多数回购客户在 ${secLabels[peakSecond]} 内回来 — 在此之前安排新客户跟进`)}</p>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-3">
        {/* 5) cross-brand */}
        <Card className="col-span-12 xl:col-span-6 p-5">
          <SectionTitle>{L("ลูกค้าซื้อข้ามแบรนด์", "Cross-brand customers", "跨品牌客户")} <HowToRead id="cross" title={L("วิธีอ่านตารางนี้", "How to read", "如何阅读")} note={L("ตัวเลขในช่อง = จำนวนลูกค้าของแบรนด์ในแถว ที่ซื้อแบรนด์ในคอลัมน์ด้วย · สีเข้ม = ซื้อข้ามกันมาก → ควรแนะนำแบรนด์นั้นให้ลูกค้าแบรนด์นี้", "Cell = row-brand customers who also bought column-brand", "格内数字 = 行品牌的客户中也购买了列品牌的人数 · 越深 = 交叉越多 → 应向该品牌客户推荐")} legend={[{ color: "rgb(var(--c-brand) / .1)", label: L("อ่อน", "Light", "浅"), meaning: L("ซื้อข้ามน้อย", "Low overlap", "交叉少") }, { color: "rgb(var(--c-brand) / .5)", label: L("เข้ม", "Dark", "深"), meaning: L("ซื้อข้ามมาก", "High overlap", "交叉多") }]} /></SectionTitle>
          {d.brands.length > 1 ? (
            <div className="overflow-auto mt-3">
              <table className="text-xs border-separate border-spacing-1">
                <thead><tr><th /><th className="text-muted font-normal text-left px-1">{L("ลูกค้า", "Customers", "客户")}</th>{d.brands.map((b) => <th key={b.id} className="font-medium px-1">{b.name}</th>)}</tr></thead>
                <tbody>{d.brands.map((a) => (
                  <tr key={a.id}><td className="font-medium pr-2 whitespace-nowrap">{a.name}</td><td className="tnum text-muted px-1"><button onClick={() => onDrill({ title: L(`ลูกค้า ${a.name}`, `${a.name} customers`, `${a.name} 客户`), f: { brand: [a.id] }, by: "rfm" })} className="hover:underline underline-offset-2">{formatInt(a.customers)}</button></td>
                    {d.brands.map((b) => { const n = a.id === b.id ? 0 : ov(a.id, b.id); return <td key={b.id} onClick={a.id === b.id || !n ? undefined : () => onDrill({ title: L(`ซื้อทั้ง ${a.name} และ ${b.name}`, `Bought ${a.name} + ${b.name}`, `同时购买 ${a.name} 和 ${b.name}`), f: { brand: [a.id, b.id] }, by: "branch" })} {...(a.id === b.id ? {} : tip(`x-${a.id}-${b.id}`, { title: L(`${a.name} → ซื้อ ${b.name} ด้วย`, `${a.name} → also ${b.name}`, `${a.name} → 也买了 ${b.name}`), color: `rgb(var(--c-brand) / ${0.04 + (n / ovMax) * 0.5})`, rows: [{ label: L(`ลูกค้า ${a.name}`, `${a.name} customers`, `${a.name} 客户`), value: formatInt(a.customers) }, { label: L(`ซื้อ ${b.name} ด้วย`, `Also bought ${b.name}`, `也买了 ${b.name}`), value: `${formatInt(n)} (${a.customers ? ((n / a.customers) * 100).toFixed(1) : 0}%)`, strong: true }], action: n ? L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") : undefined }, n ? () => onDrill({ title: L(`ซื้อทั้ง ${a.name} และ ${b.name}`, `Bought ${a.name} + ${b.name}`, `同时购买 ${a.name} 和 ${b.name}`), f: { brand: [a.id, b.id] }, by: "branch" }) : undefined))}
                      className={`w-14 h-9 rounded-md text-center tnum ${a.id === b.id || !n ? "" : "cursor-pointer hover:outline hover:outline-1 hover:outline-ink/40"}`} style={{ background: a.id === b.id ? "rgb(var(--c-line) / 0.4)" : `rgb(var(--c-brand) / ${0.04 + (n / ovMax) * 0.5})` }}>{a.id === b.id ? "" : n}</td>; })}</tr>
                ))}</tbody>
              </table>
            </div>
          ) : <EmptyState title={L("ข้อมูลแบรนด์ไม่พอ", "Not enough brand data", "品牌数据不足")} />}
          <p className="text-[11px] text-muted mt-2">{L("จำนวนลูกค้าของแบรนด์ในแถว ที่ซื้อแบรนด์ในคอลัมน์ด้วย — ใช้เลือกแบรนด์ที่ควรแนะนำต่อ", "Row-brand customers who also bought column-brand", "行品牌的客户中也购买了列品牌的人数 — 用于选择推荐品牌")}</p>
        </Card>
        {/* 6) new customers */}
        <Card className="col-span-12 xl:col-span-6 p-5">
          <SectionTitle>{L("ลูกค้าใหม่รายเดือน", "New customers per month", "每月新客")} <HowToRead id="newm" title={L("สีหมายถึง", "Colours", "颜色")} note={L("ลูกค้าที่ซื้อครั้งแรกในแต่ละเดือน (12 เดือนล่าสุด) · ชี้/แตะแท่งเพื่อดูตัวเลข", "First-time customers per month", "每月首次购买的客户（近 12 个月）· 悬停/点按查看数字")} legend={[{ color: "rgb(var(--c-brand) / 0.7)", label: L("ม่วง", "Purple", "紫"), meaning: L("บุคคล", "Individual", "个人") }, { color: "#2F80ED", label: L("น้ำเงิน", "Blue", "蓝"), meaning: L("นิติบุคคล", "Corporate", "企业") }]} /></SectionTitle>
          <div className="mt-4 flex items-end gap-1.5 h-40">{d.new_monthly.map((x) => (
            <div key={x.m} role="button" onClick={() => onDrill({ title: L(`ลูกค้าใหม่ ${mLabel(x.m)}`, `New customers ${mLabel(x.m)}`, `${mLabel(x.m)} 新客户`), f: { cohort: x.m }, by: "branch" })} {...tip(`nm-${x.m}`, { title: L(`ลูกค้าใหม่ ${mLabel(x.m)}`, `New customers ${mLabel(x.m)}`, `${mLabel(x.m)} 新客户`), rows: [{ label: L("รวม", "Total", "合计"), value: formatInt(x.n), strong: true }, { label: L("บุคคล", "Individual", "个人"), value: formatInt(x.n - x.corp), color: "rgb(var(--c-brand) / 0.7)" }, { label: L("นิติบุคคล", "Corporate", "企业"), value: formatInt(x.corp), color: "#2F80ED" }], action: L("ดูรายชื่อและแยกย่อย", "View people & breakdown", "查看名单") }, () => onDrill({ title: L(`ลูกค้าใหม่ ${mLabel(x.m)}`, `New customers ${mLabel(x.m)}`, `${mLabel(x.m)} 新客户`), f: { cohort: x.m }, by: "branch" }))} className="flex-1 flex flex-col items-center gap-1 cursor-pointer rounded-md hover:bg-surface2/70 transition-colors">
              <span className="text-[9.5px] tnum text-muted">{formatInt(x.n)}</span>
              <div className="w-full rounded-t-md overflow-hidden flex flex-col justify-end" style={{ height: `${(x.n / nmMax) * 120}px` }}>
                <div style={{ height: `${x.n ? (x.corp / x.n) * 100 : 0}%`, background: "#2F80ED" }} /><div className="flex-1" style={{ background: "rgb(var(--c-brand) / 0.7)" }} />
              </div>
              <span className="text-[10px] text-muted">{mLabel(x.m)}</span>
            </div>
          ))}</div>
          <p className="text-[10.5px] text-muted mt-2 flex gap-3"><span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: "rgb(var(--c-brand) / 0.7)" }} />{L("บุคคล", "Individual", "个人")}</span><span className="inline-flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: "#2F80ED" }} />{L("นิติบุคคล", "Corporate", "企业")}</span></p>
        </Card>
      </div>

      {/* 7) capture rate */}
      <div className="grid grid-cols-12 gap-3">
        {([[L("เก็บข้อมูลลูกค้า รายสาขา (90 วัน)", "Capture by branch (90d)", "按门店采集率"), d.capture_branch], [L("เก็บข้อมูลลูกค้า รายพนักงานขาย (90 วัน)", "Capture by salesperson (90d)", "按销售员采集率"), d.capture_staff]] as const).map(([title, rows]) => (
          <Card key={title} className="col-span-12 xl:col-span-6 p-5">
            <SectionTitle>{title} <HowToRead id={`cap-${title}`} title={L("สีหมายถึง", "Colours", "颜色")} note={L("% ของบิลที่เก็บเบอร์/อีเมลลูกค้าได้ ใน 90 วันล่าสุด · ยิ่งสูงยิ่งติดตามลูกค้าได้", "% of bills with customer contact (90d)", "近 90 天留有客户电话/邮箱的单据占比 · 越高越便于跟进")} legend={[{ color: "rgb(var(--c-ok))", label: L("เขียว", "Green", "绿"), meaning: "≥ 70% " + L("ดี", "good", "好") }, { color: "rgb(var(--c-warn))", label: L("เหลือง", "Yellow", "黄"), meaning: "40–69% " + L("ควรปรับ", "improve", "需改进") }, { color: "rgb(var(--c-danger))", label: L("แดง", "Red", "红"), meaning: "< 40% " + L("ต้องแก้", "fix", "需修正") }]} /></SectionTitle>
            <div className="mt-3 space-y-0.5 max-h-[360px] overflow-auto pr-1">{rows.map((r) => (
              <button key={r.label} onClick={() => onDrill(rows === d.capture_staff ? { title: L(`ลูกค้าของ ${r.label} (90 วัน)`, `${r.label}'s customers (90d)`, `${r.label} 的客户（90 天）`), f: { staff: r.label, active_days: "90" }, by: "seg4" } : { title: L("ลูกค้าที่ซื้อใน 90 วัน แยกสาขา", "Customers active 90d by branch", "90 天内购买的客户（按门店）"), f: { active_days: "90" }, by: "branch" })} className="w-full grid grid-cols-[minmax(0,1fr)_120px_70px] gap-2 items-center text-xs text-left rounded-lg px-1.5 py-1 hover:bg-surface2/70 transition-colors">
                <span className="truncate" {...tip(`cp-${r.label}`, { title: r.label, color: rateTone(r.rate), rows: [{ label: L("เก็บข้อมูลลูกค้าได้", "Captured", "已采集"), value: `${r.rate}%`, strong: true }, { label: L("บิลที่รู้ว่าใครซื้อ", "Bills with customer", "可识别"), value: `${formatInt(r.linked)} / ${formatInt(r.bills)}` }, { label: L("บิลที่ไม่รู้", "Unknown bills", "未识别"), value: formatInt(r.bills - r.linked) }], note: r.rate >= 70 ? L("ดี — รักษาไว้", "Good", "良好 — 继续保持") : r.rate >= 40 ? L("ควรปรับ — ขอเบอร์ลูกค้าทุกบิล", "Ask every customer for a phone number", "需改进 — 每单都询问客户电话") : L("ต่ำมาก — ติดตามลูกค้ากลุ่มนี้ไม่ได้ ควรคุยกับหัวหน้าสาขา", "Very low — discuss with the branch lead", "过低 — 无法跟进这部分客户，应与店长沟通") })}>{r.label}</span>
                <span className="h-2 rounded-full bg-surface2 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${r.rate}%`, background: rateTone(r.rate) }} /></span>
                <span className="text-right tnum"><b>{r.rate}%</b> <span className="text-muted text-[10.5px]">{formatInt(r.linked)}/{formatInt(r.bills)}</span></span>
              </button>
            ))}{!rows.length ? <EmptyState title={L("ไม่มีข้อมูล", "No data", "无数据")} /> : null}</div>
            <p className="text-[11px] text-muted mt-2">{L("% บิลที่มีเบอร์/อีเมลลูกค้า · เขียว ≥ 70% · เหลือง 40–69% · แดง < 40% — ยิ่งเก็บได้มาก ยิ่งติดตามลูกค้าได้", "% of bills with customer contact", "留有客户联系方式的单据占比 · 绿 ≥70% · 黄 40–69% · 红 <40%")}</p>
          </Card>
        ))}
      </div>

      {/* 8) ready-to-call lists (มีชื่อ/เบอร์ลูกค้า — ไม่แสดงในลิงก์สาธารณะ) */}
      {publicView ? null : <div className="grid grid-cols-12 gap-3">
        {([
          ["winback", L("ดึงกลับ: ลูกค้ามูลค่าสูงที่หายไป 6–24 เดือน", "Win back: high-value, gone 6–24 months", "挽回"), d.winback, "โทรดึงลูกค้ามูลค่าสูงกลับ", 3],
          ["nudge2", L("ชวนซื้อครั้งที่ 2: ซื้อครั้งเดียว 1–4 เดือนก่อน", "Nudge 2nd purchase: bought once 1–4 months ago", "促二购"), d.nudge2, "ชวนซื้อครั้งที่ 2 / แนะนำอุปกรณ์เสริม", 5],
          ["corp", L("ลูกค้านิติบุคคลยอดสูง", "Top corporate customers", "企业大客户"), d.corp_top, "ดูแลลูกค้าองค์กร / เสนอราคาโครงการ", 7],
        ] as const).map(([key, title, rows, task, days]) => (
          <Card key={key} className="col-span-12 xl:col-span-4 p-5">
            <SectionTitle>{title}</SectionTitle>
            <ul className="mt-3 divide-y divide-line/60">{rows.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <button onClick={() => onOpen?.(p.id)} className="flex-1 min-w-0 text-left">
                  <p className="text-[12.5px] font-medium truncate">{p.name}</p>
                  <p className="text-[10.5px] text-muted tnum">{formatTHB(p.spend, false)} · {p.bills} {L("บิล", "bills", "单")} · {L(`ล่าสุด ${p.rec} วันก่อน`, `${p.rec}d ago`, `${p.rec}天前`)}</p>
                </button>
                {p.phone ? <a href={`tel:${p.phone}`} className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-ink" title={p.phone}><Phone size={12} /></a> : null}
                <button onClick={() => void quickTask(p, task, days)} disabled={made.has(p.id)} title={L("เพิ่มงานติดตาม", "Add follow-up", "添加跟进")} className="h-7 w-7 grid place-items-center rounded-lg border border-line text-muted hover:text-brand disabled:text-ok">{made.has(p.id) ? <Check size={12} /> : <ListPlus size={12} />}</button>
              </li>
            ))}{!rows.length ? <li className="py-6"><EmptyState title={L("ไม่มีรายชื่อ", "None", "无")} /></li> : null}</ul>
          </Card>
        ))}
      </div>}

    </div>
  );
}

// ── การ์ดกลุ่มลูกค้า: ตัวเลขนับขึ้น + วงสัดส่วนค่อย ๆ วาด + ยกขึ้นเมื่อชี้ ──
function ShareBar({ parts, total, L }: { parts: { key: string; label: string; n: number; tone: string; desc?: string }[]; total: number; L: L3 }) {
  const on = useArmed();
  return (
    <div className="mt-3 flex h-2 gap-[3px]">
      {parts.map((p, i) => (
        <div key={p.key} {...tip(`sb-${p.key}`, { title: p.label, color: p.tone, rows: [{ label: L("จำนวนลูกค้า", "Customers", "客户"), value: formatInt(p.n), strong: true }, { label: L("สัดส่วน", "Share", "占比"), value: `${((p.n / total) * 100).toFixed(1)}%` }], note: p.desc })} className="h-full rounded-full cursor-help"
          style={{ background: p.tone, opacity: 0.85, flexBasis: 0, flexGrow: on ? p.n : 0.0001, transition: `flex-grow 1s cubic-bezier(.22,1,.36,1) ${i * 60}ms` }} />
      ))}
    </div>
  );
}

function Ring({ pct, tone, delay, t }: { pct: number; tone: string; delay: number; t?: TipContent }) {
  const on = useArmed(delay); const r = 17, c = 2 * Math.PI * r;
  return (
    <div className="relative h-11 w-11 shrink-0" {...(t ? tip(`ring-${t.title}`, t) : {})}>
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-line/60" />
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" strokeLinecap="round" stroke={tone}
          strokeDasharray={c} strokeDashoffset={on ? c * (1 - Math.max(0.02, pct)) : c} style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[10px] font-semibold tnum">{Math.round(pct * 100)}%</span>
    </div>
  );
}

function SegmentCard({ seg, x, share, spendShare, delay, L, onClick }: {
  seg: SegKey; x: Crm["rfm"][number]; share: number; spendShare: number; delay: number; L: L3; onClick: () => void;
}) {
  const M = segs()[seg]; const I = M.icon;
  const n = useCountUp(x.n, delay);
  return (
    <button onClick={onClick}
      className="group relative text-left rounded-2xl border border-line/70 bg-surface p-4 flex flex-col transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-card hover:border-line active:translate-y-0 active:scale-[.99]">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold"><I size={14} className="text-muted transition-colors duration-300 group-hover:text-ink" />{M.th}</p>
          <p className="text-[11px] text-muted mt-0.5 leading-snug">{M.desc}</p>
        </div>
        <Ring pct={share} tone={M.tone} delay={delay} t={{ title: M.th, color: M.tone, rows: [{ label: L("% ของลูกค้าทั้งหมด", "% of all customers", "占全部客户"), value: `${(share * 100).toFixed(1)}%`, strong: true }, { label: L("% ของยอดสะสม", "% of lifetime spend", "占累计消费"), value: `${(spendShare * 100).toFixed(1)}%` }], note: M.desc }} />
      </div>
      <p className="mt-3 leading-none"><span className="text-[30px] font-semibold tnum tracking-tight">{formatInt(Math.round(n))}</span><span className="ml-1.5 text-xs text-muted">{L("คน", "people", "人")}</span></p>
      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-line/60 text-[11px]">
        <div><p className="text-muted">{L("ยอดสะสม", "Spend", "累计")}</p><p className="font-medium tnum mt-0.5">฿{formatCompact(Number(x.spend))} <span className="text-muted font-normal">{Math.round(spendShare * 100)}%</span></p></div>
        <div><p className="text-muted">{L("เฉลี่ย/คน", "Avg/person", "人均")}</p><p className="font-medium tnum mt-0.5">฿{formatInt(Number(x.avg_spend))}</p></div>
        <div><p className="text-muted">{L("บิล/คน", "Bills/person", "人均单")}</p><p className="font-medium tnum mt-0.5">{Number(x.avg_bills).toFixed(1)}</p></div>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-ink/75 flex-1">{M.act}</p>
      <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium text-muted transition-colors duration-300 group-hover:text-ink">
        {L("ดูรายชื่อ", "View list", "查看名单")}<ArrowRight size={13} className="transition-transform duration-300 group-hover:translate-x-1" />
      </span>
    </button>
  );
}
