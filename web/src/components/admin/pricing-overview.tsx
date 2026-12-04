"use client";
// =====================================================================
// ภาพรวมระบบราคา — ใช้บนแท็บ ราคาหลัก / ราคาช่วงเวลา / ประวัติ
//   1) แผนผัง "ราคาไหลไปที่ไหน แอคทีฟไหม": คลังกลาง Dataverse → ราคาหลัก → ราคาล่วงหน้า → กฎโปร → ตัวคิดราคากลาง → หน้าร้าน/ตรวจตอนชำระ/จอลูกค้า·ใบเสร็จ
//      + ด้านข้าง: AI ตรวจราคา · ตาราง Excel/ร่าง/ลิงก์แชร์ · ประวัติ/ตรวจสอบ — แต่ละจุดมีไฟสถานะ (ทำงาน/เฝ้าดู/มีปัญหา/ไม่ได้ใช้) + ตัวเลขจริง
//   2) ตัวชี้วัดสุขภาพราคา (กดเพื่อกรองตาราง)
// =====================================================================
import { useEffect, useState } from "react";
import { Database, Tag, CalendarClock, Percent, Cpu, Store, ShieldCheck, MonitorSmartphone, Sparkles, Sheet, History, ChevronDown, ChevronRight, RefreshCw, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { cachedJson, invalidateCache } from "@/lib/client-cache";
import { formatInt } from "@/lib/money";

export type Overview = {
  health: { total: number; active: number; priced: number; active_noprice: number; noprice: number; below_cost: number | null; promo_now: number; schedules: number; schedules_overdue: number; changes_7d: number; changes_30d: number };
  rules: { live: number; upcoming: number; paused: number; ended_30d: number; branch_only: number };
  schedules: { id: string; product_id: string; price: number; effective_at: string; reason: string; created_by: string | null }[];
  last_change: Record<string, { at: string; actor: string | null; kind: string; before: number | null; after: number | null; reason: string | null }>;
  connections: { catalog_at: string | null; catalog_status: string | null; stats_at: string | null; last_order_at: string | null; orders_7d: number; ai: string | null; drafts: number; share_links: number; now: string };
  names: Record<string, string>;
};
type Tone = "ok" | "warn" | "bad" | "idle";
const DOT: Record<Tone, string> = { ok: "bg-ok", warn: "bg-warn", bad: "bg-danger", idle: "bg-muted/40" };
const RING: Record<Tone, string> = { ok: "border-ok/30", warn: "border-warn/40", bad: "border-danger/40", idle: "border-line" };

export function useOverview(tick = 0) {
  const [d, setD] = useState<Overview | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    if (tick) invalidateCache("/api/admin/pricing?view=overview"); // กดรีเฟรช = ดึงใหม่ · สลับแท็บ = ใช้แคช 60 วิ
    void cachedJson<Overview>("/api/admin/pricing?view=overview", 60_000).then((j) => { if (alive) { setD(j); setErr(""); } }).catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, [tick]);
  return { d, err };
}

export function PricingFlowMap({ d, onReload, defaultOpen }: { d: Overview | null; onReload?: () => void; defaultOpen?: boolean }) {
  const { L, locale } = useI18n();
  const [open, setOpen] = useState(() => { if (defaultOpen) return true; try { return localStorage.getItem("pricing.flow.open") !== "0"; } catch { return true; } });
  const toggle = () => { setOpen(!open); try { localStorage.setItem("pricing.flow.open", open ? "0" : "1"); } catch { /* ไม่มีที่เก็บ */ } };
  const ago = (iso: string | null) => {
    if (!iso) return L("ไม่เคย", "never", "从未");
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (m < 60) return L(`${m} นาทีที่แล้ว`, `${m} min ago`, `${m} 分钟前`);
    if (m < 1440) return L(`${Math.round(m / 60)} ชม.ที่แล้ว`, `${Math.round(m / 60)} h ago`, `${Math.round(m / 60)} 小时前`);
    return new Date(iso).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  };
  if (!d) return <div className="card h-[120px] animate-pulse" />;
  const h = d.health, c = d.connections, hrs = (iso: string | null) => (iso ? (Date.now() - Date.parse(iso)) / 3600_000 : Infinity);
  // ไฟสถานะของแต่ละจุด (คิดจากข้อมูลจริง)
  const nodes: { k: string; icon: React.ReactNode; title: string; tone: Tone; main: string; sub: string; hint: string }[] = [
    { k: "dv", icon: <Database size={15} />, title: L("คลังกลาง Dataverse", "Dataverse catalog", "Dataverse 目录"),
      tone: c.catalog_status === "error" ? "bad" : hrs(c.catalog_at) > 12 ? "warn" : "ok",
      main: c.catalog_status === "error" ? L("ดึงรอบล่าสุดล้มเหลว", "Last sync failed", "上次同步失败") : L("ดึงข้อมูลปกติ", "Syncing", "同步正常"),
      sub: L(`แคตตาล็อก ${ago(c.catalog_at)} · ราคาอ้างอิง ${ago(c.stats_at)}`, `catalog ${ago(c.catalog_at)} · ref price ${ago(c.stats_at)}`, `目录 ${ago(c.catalog_at)}`),
      hint: L("ส่งชื่อ แบรนด์ สภาพ ราคาอ้างอิง และยอดขายย้อนหลัง → ใช้เทียบตอนตั้งราคา (ไม่เขียนกลับ)", "Provides names, brands, condition, reference prices, sales history — read only", "提供名称/品牌/参考价 — 只读") },
    { k: "list", icon: <Tag size={15} />, title: L("ราคาหลัก", "List prices", "标价"),
      tone: h.active_noprice ? "bad" : h.noprice ? "warn" : "ok",
      main: L(`มีราคา ${formatInt(h.priced)} / ${formatInt(h.total)}`, `${formatInt(h.priced)} / ${formatInt(h.total)} priced`, `已定价 ${formatInt(h.priced)} / ${formatInt(h.total)}`),
      sub: h.active_noprice ? L(`⚠ เปิดขายแต่ไม่มีราคา ${formatInt(h.active_noprice)}`, `⚠ ${formatInt(h.active_noprice)} on sale without price`, `⚠ 在售无价 ${formatInt(h.active_noprice)}`) : L(`เปิดขาย ${formatInt(h.active)}`, `${formatInt(h.active)} on sale`, `在售 ${formatInt(h.active)}`),
      hint: L("products.price — ฐานของทุกราคา · ราคา 0 = หน้าร้านขายไม่ได้และกฎโปรคิดไม่ได้", "Base of every price · 0 = can't sell, promos can't apply", "所有价格的基础") },
    { k: "sched", icon: <CalendarClock size={15} />, title: L("ราคาล่วงหน้า", "Scheduled prices", "预设价格"),
      tone: h.schedules_overdue ? "bad" : h.schedules ? "ok" : "idle",
      main: h.schedules ? L(`รอเปลี่ยน ${formatInt(h.schedules)}`, `${formatInt(h.schedules)} pending`, `待生效 ${formatInt(h.schedules)}`) : L("ไม่มีรายการรอ", "None pending", "无"),
      sub: h.schedules_overdue ? L(`⚠ เลยเวลาแล้ว ${h.schedules_overdue} — ตัวเปลี่ยนอัตโนมัติอาจไม่ได้รัน (หน้าร้านยังใช้ราคาใหม่ถูกต้อง)`, `⚠ ${h.schedules_overdue} overdue — auto job may be stopped`, `⚠ 逾期 ${h.schedules_overdue}`) : L("ตัวเปลี่ยนอัตโนมัติทุก 1 นาที", "Auto-applied every minute", "每分钟自动应用"),
      hint: L("price_list_schedules → ถึงเวลาแล้วตัวคิดราคาใช้ทันที + งานเบื้องหลังเขียนลงราคาหลัก", "Effective immediately at the time; background job writes to list price", "到时即生效") },
    { k: "rules", icon: <Percent size={15} />, title: L("ราคาโปร / ช่วงเวลา", "Promos / period prices", "促销价"),
      tone: d.rules.live ? (h.promo_now ? "ok" : "warn") : d.rules.upcoming ? "ok" : "idle",
      main: L(`กำลังใช้ ${d.rules.live} · รอเริ่ม ${d.rules.upcoming}`, `${d.rules.live} live · ${d.rules.upcoming} upcoming`, `生效 ${d.rules.live} · 待开始 ${d.rules.upcoming}`),
      sub: d.rules.live && !h.promo_now ? L("⚠ มีกฎกำลังใช้แต่ไม่มีสินค้าได้ราคาโปร", "⚠ Live rules but no product gets them", "⚠ 规则生效但无商品适用") : L(`สินค้าได้ราคาโปรตอนนี้ ${formatInt(h.promo_now)}${d.rules.paused ? ` · หยุด ${d.rules.paused}` : ""}`, `${formatInt(h.promo_now)} products on promo now${d.rules.paused ? ` · ${d.rules.paused} paused` : ""}`, `促销中 ${formatInt(h.promo_now)}${d.rules.paused ? ` · 暂停 ${d.rules.paused}` : ""}`),
      hint: L("pos_price_rules — ทับราคาหลักตามวัน/สาขา · SKU > หมวด > แบรนด์ · เริ่มทีหลังชนะ", "Override list price by date/branch · SKU > category > brand", "按日期/门店覆盖标价") },
    { k: "engine", icon: <Cpu size={15} />, title: L("ตัวคิดราคากลาง", "Price engine", "价格引擎"), tone: "ok",
      main: L("ทำงาน", "Running", "运行中"), sub: L("ใช้ตัวเดียวกันทั้งหน้าร้านและเซิร์ฟเวอร์", "Same engine for POS and server", "门店与服务器共用"),
      hint: L("pos_effective_prices — รวมราคาหลัก + ล่วงหน้า + โปร ณ เวลา/สาขา", "Combines list + scheduled + promo per time/branch", "合并标价/预设/促销") },
  ];
  const outs: { icon: React.ReactNode; title: string; tone: Tone; sub: string }[] = [
    { icon: <Store size={14} />, title: L("หน้าร้าน POS", "POS front store", "门店 POS"), tone: c.orders_7d ? "ok" : "idle", sub: c.orders_7d ? L(`บิล 7 วัน ${formatInt(c.orders_7d)} · ล่าสุด ${ago(c.last_order_at)}`, `${formatInt(c.orders_7d)} bills/7d`, `7 天 ${formatInt(c.orders_7d)} 单`) : L(`ยังไม่มีบิล POS 7 วัน · ล่าสุด ${ago(c.last_order_at)}`, `No POS bills in 7 days`, `7 天无单`) },
    { icon: <ShieldCheck size={14} />, title: L("ตรวจราคาตอนชำระเงิน", "Checkout price check", "结账核价"), tone: "ok", sub: L("เซิร์ฟเวอร์คิดซ้ำทุกบิล กันราคาไม่ตรง", "Server recomputes every bill", "服务器逐单复核") },
    { icon: <MonitorSmartphone size={14} />, title: L("จอลูกค้า · ใบเสร็จ", "Customer display · receipt", "顾客屏 · 小票"), tone: c.orders_7d ? "ok" : "idle", sub: L("แสดงราคาตามตะกร้า (ราคาโปร/ปกติ)", "Shows cart prices", "显示购物车价格") },
  ];
  const sides: { icon: React.ReactNode; title: string; tone: Tone; sub: string }[] = [
    { icon: <Sparkles size={14} />, title: L("AI ตรวจราคา", "AI price check", "AI 核价"), tone: c.ai ? "ok" : "warn", sub: c.ai ? L(`พร้อม (${c.ai})`, `Ready (${c.ai})`, `就绪 (${c.ai})`) : L("ไม่มีคีย์ AI — ตรวจด้วยกฎอย่างเดียว", "No AI key — rules only", "无 AI 密钥") },
    { icon: <Sheet size={14} />, title: L("ตาราง Excel · ร่าง · ลิงก์แชร์", "Excel sheet · drafts · links", "表格 · 草稿 · 链接"), tone: c.drafts ? "ok" : "idle", sub: L(`ร่าง ${c.drafts} · ลิงก์เปิดอยู่ ${c.share_links}`, `${c.drafts} drafts · ${c.share_links} live links`, `草稿 ${c.drafts} · 链接 ${c.share_links}`) },
    { icon: <History size={14} />, title: L("ประวัติ · ตรวจสอบ", "History · audit", "历史 · 审计"), tone: h.changes_7d ? "ok" : "idle", sub: L(`เปลี่ยนราคา 7 วัน ${formatInt(h.changes_7d)} · 30 วัน ${formatInt(h.changes_30d)}`, `${formatInt(h.changes_7d)} changes/7d`, `7 天 ${formatInt(h.changes_7d)} 次`) },
  ];
  const bad = nodes.filter((x) => x.tone === "bad").length, warn = nodes.filter((x) => x.tone === "warn").length + sides.filter((x) => x.tone === "warn").length;
  return (
    <div data-guide="sys-status-flow" className="card overflow-hidden">
      <button onClick={toggle} className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-surface2/50">
        {open ? <ChevronDown size={15} className="text-muted" /> : <ChevronRight size={15} className="text-muted" />}
        <span className="text-[13px] font-semibold">{L("ระบบราคาเชื่อมไปไหนบ้าง · ทำงานไหม", "Where prices flow · is it working", "价格流向 · 运行状态")}</span>
        <span className={`text-[11px] px-2 py-0.5 rounded-full ${bad ? "bg-danger/12 text-danger" : warn ? "bg-warn/15 text-warn" : "bg-ok/12 text-ok"}`}>{bad ? L(`มีปัญหา ${bad} จุด`, `${bad} problem(s)`, `${bad} 个问题`) : warn ? L(`ควรดู ${warn} จุด`, `${warn} to check`, `${warn} 项需关注`) : L("ทุกจุดทำงานปกติ", "All good", "全部正常")}</span>
        {onReload ? <span onClick={(e) => { e.stopPropagation(); onReload(); }} className="ml-auto h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted" title={L("รีเฟรชสถานะ", "Refresh", "刷新")}><RefreshCw size={13} /></span> : null}
      </button>
      {open ? (
        <div className="px-4 pb-4 space-y-3">
          <div className="flex flex-wrap items-stretch gap-1.5">
            {nodes.map((x, i) => (
              <div key={x.k} className="flex items-stretch gap-1.5 flex-1 min-w-[170px]">
                <div title={x.hint} className={`flex-1 rounded-xl border ${RING[x.tone]} bg-surface px-3 py-2`}>
                  <p className="flex items-center gap-1.5 text-[11.5px] text-muted"><span className="text-brand">{x.icon}</span>{x.title}<span className={`ml-auto h-2 w-2 rounded-full ${DOT[x.tone]}`} /></p>
                  <p className="text-[13px] font-semibold mt-0.5">{x.main}</p>
                  <p className={`text-[11px] ${x.sub.startsWith("⚠") ? (x.tone === "bad" ? "text-danger" : "text-warn") : "text-muted"}`}>{x.sub}</p>
                </div>
                {i < nodes.length - 1 ? <ArrowRight size={14} className="self-center text-muted/60 shrink-0" /> : null}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface2/50 p-2.5">
              <p className="text-[11px] font-semibold text-muted mb-1.5">{L("ราคาที่คิดได้ ไปใช้ที่", "Final price is used by", "最终价格用于")}</p>
              <div className="grid sm:grid-cols-3 gap-1.5">{outs.map((o) => <div key={o.title} className={`rounded-lg border ${RING[o.tone]} bg-surface px-2.5 py-1.5`}><p className="text-[12px] font-medium flex items-center gap-1.5"><span className="text-muted">{o.icon}</span>{o.title}<span className={`ml-auto h-2 w-2 rounded-full ${DOT[o.tone]}`} /></p><p className="text-[11px] text-muted">{o.sub}</p></div>)}</div>
            </div>
            <div className="rounded-xl bg-surface2/50 p-2.5">
              <p className="text-[11px] font-semibold text-muted mb-1.5">{L("เครื่องมือที่เกี่ยวข้อง", "Related tools", "相关工具")}</p>
              <div className="grid sm:grid-cols-3 gap-1.5">{sides.map((o) => <div key={o.title} className={`rounded-lg border ${RING[o.tone]} bg-surface px-2.5 py-1.5`}><p className="text-[12px] font-medium flex items-center gap-1.5"><span className="text-muted">{o.icon}</span>{o.title}<span className={`ml-auto h-2 w-2 rounded-full ${DOT[o.tone]}`} /></p><p className="text-[11px] text-muted">{o.sub}</p></div>)}</div>
            </div>
          </div>
          <p className="text-[10.5px] text-muted flex flex-wrap gap-3"><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-ok" />{L("ทำงาน", "working", "运行")}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warn" />{L("ควรดู", "check", "需关注")}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-danger" />{L("มีปัญหา", "problem", "有问题")}</span><span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted/40" />{L("ยังไม่ได้ใช้", "not in use", "未使用")}</span> · {L("ชี้ที่กล่องเพื่อดูว่าข้อมูลมาจากไหน", "Hover a box for its source", "悬停查看来源")}</p>
        </div>
      ) : null}
    </div>
  );
}
