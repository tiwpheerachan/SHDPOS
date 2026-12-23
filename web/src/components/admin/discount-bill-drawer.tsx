"use client";
// =====================================================================
// แผงขวา: รายละเอียดส่วนลดของบิล (เปิดจากหน้าประวัติส่วนลด)
//   ภาพรวมยอด (ก่อนลด → ส่วนลดแต่ละก้อน → สุทธิ) · ข้อสังเกตอัตโนมัติ · รายการสินค้า · ใครให้/อนุมัติ · ที่ส่งไป JST เทียบที่ควรเป็น
//   ปุ่ม: ติดตามออเดอร์ (แผนภาพที่มาของบิล) · เปิดในหน้ายอดขาย · บิลก่อน/ถัดไป (ปุ่ม ↑ ↓ บนคีย์บอร์ด)
// =====================================================================
import { useEffect } from "react";
import Link from "next/link";
import { ChevronUp, ChevronDown, CheckCircle2, AlertTriangle, ExternalLink, Gift, Lightbulb, UserRound, ShieldCheck, Store, StickyNote, Cloud, Package } from "lucide-react";
import clsx from "clsx";
import { Drawer } from "@/components/ui";
import { OrderTraceButton } from "@/components/order-trace";
import { OwSaleBadge } from "@/components/pos/ow-sale-badge";
import { useL } from "@/lib/i18n/provider";
import { formatTHB } from "@/lib/money";
import type { DiscountBreakdown } from "@/lib/discount-breakdown";

export type DiscRow = {
  order_no: string; client_uuid: string; branch_id: string; status: string; sale_at: string; grand_total: number; breakdown: DiscountBreakdown;
  cashier_id: string | null; cashier: string | null; salesperson: string | null; approved_by: string | null; channel: string | null; note: string | null;
  items: { sku: string; name: string; qty: number; unit_price: number; discount: number; gift: boolean }[];
  jst: { state: string; ow_status: string | null; sale_no: string | null; jst_order_no: string | null; sent_line_discount: number | null; sent_bill_discount: number | null; remark: string | null; consistent: boolean | null } | null;
};
export type SrcKey = "line" | "bill" | "promo" | "coupon" | "points" | "gift";
export type SrcMeta = Record<SrcKey, { color: string; th: string; en: string; zh: string }>;

export function DiscountBillDrawer({ row, branch, avgRate, meta, onClose, onPrev, onNext, pos }: {
  row: DiscRow; branch: string; avgRate: number; meta: SrcMeta; onClose: () => void;
  onPrev?: () => void; onNext?: () => void; pos?: string;
}) {
  const L = useL();
  const b = row.breakdown;
  const rate = b.gross ? (b.total / b.gross) * 100 : 0;

  // ↑ ↓ = บิลก่อน/ถัดไป
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (e.key === "ArrowUp" && onPrev) { e.preventDefault(); onPrev(); }
      if (e.key === "ArrowDown" && onNext) { e.preventDefault(); onNext(); }
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onPrev, onNext]);

  // ก้อนส่วนลด (เรียงตามลำดับคิด: รายการ → โปร → ท้ายบิล → คูปอง → แต้ม)
  const steps: { key: SrcKey; label: string; amount: number; who: string }[] = [
    ...b.lines.map((l) => ({ key: "line" as const, label: `${L("ส่วนลดรายการ", "Line discount", "单品折扣")} · ${l.sku}`, amount: l.amount, who: L("พนักงานกด", "staff", "员工") })),
    ...(b.lineCampaigns ?? []).map((x) => ({ key: "promo" as const, label: `${x.code}${x.campaign ? ` · ${x.campaign}` : ""} (${x.sku})`, amount: x.amount, who: L("แคมเปญ", "campaign", "活动") })),
    ...(b.billManual ? [{ key: "bill" as const, label: L("ส่วนลดท้ายบิล", "Bill discount", "整单折扣"), amount: b.billManual, who: L("พนักงานกด", "staff", "员工") }] : []),
    ...(b.coupon ? [{ key: "coupon" as const, label: `${L("คูปอง", "Coupon", "优惠券")} ${b.coupon.code}${b.coupon.campaign ? ` · ${b.coupon.campaign}` : ""}`, amount: b.coupon.amount, who: L("ลูกค้าใช้", "customer", "顾客") }] : []),
    ...(b.points ? [{ key: "points" as const, label: L(`ใช้แต้ม ${b.points.points} แต้ม`, `${b.points.points} points`, `${b.points.points} 积分`), amount: b.points.value, who: L("ลูกค้าใช้", "customer", "顾客") }] : []),
  ];

  // ข้อสังเกตอัตโนมัติของบิลนี้
  const notes: { tone: "danger" | "warn" | "info" | "ok"; text: string }[] = [];
  const staffGiven = b.lineTotal + b.billManual;
  if (row.jst?.consistent === false) notes.push({ tone: "danger", text: L("ยอดส่วนลดที่ส่งไป JST ไม่ตรงกับที่ระบบคำนวณ — ตรวจหมายเหตุบิลใน JST", "Discount sent to JST differs from what we computed — check the JST remark", "发送到 JST 的折扣与系统计算不符") });
  if (row.jst && (["blocked", "dead"].includes(row.jst.state) || /fail|reject/i.test(row.jst.ow_status ?? ""))) notes.push({ tone: "danger", text: L("JST ยังไม่รับบิลนี้ — ดูสาเหตุใน “ติดตามออเดอร์”", "JST has not accepted this bill — see “Track order”", "JST 尚未接收此单 — 查看“追踪订单”") });
  if (staffGiven > 0 && !row.approved_by && b.billManual > 0) notes.push({ tone: "warn", text: L(`พนักงานให้ส่วนลดท้ายบิล ${formatTHB(b.billManual)} โดยไม่มีผู้อนุมัติ`, `Staff gave a ${formatTHB(b.billManual)} bill discount without approval`, `员工未经审批给予整单折扣 ${formatTHB(b.billManual)}`) });
  if (avgRate > 0 && rate >= avgRate * 2 && rate >= 10) notes.push({ tone: "warn", text: L(`ลด ${rate.toFixed(0)}% สูงกว่าค่าเฉลี่ยช่วงนี้ (${avgRate.toFixed(1)}%) เกิน 2 เท่า`, `${rate.toFixed(0)}% off — over 2× the period average (${avgRate.toFixed(1)}%)`, `折扣 ${rate.toFixed(0)}%，超过期间平均（${avgRate.toFixed(1)}%）2 倍`) });
  if (b.gifts.length) notes.push({ tone: "info", text: L(`มีของแถม ${b.gifts.reduce((a, g) => a + g.qty, 0)} ชิ้น ส่ง JST เป็นบรรทัดราคา 0`, `${b.gifts.reduce((a, g) => a + g.qty, 0)} gift pcs sent to JST as zero-price lines`, `赠品 ${b.gifts.reduce((a, g) => a + g.qty, 0)} 件，以 0 价行发送 JST`) });
  if (!notes.length && row.jst?.consistent) notes.push({ tone: "ok", text: L("ส่วนลดครบถ้วน ยอดที่ส่ง JST ตรงกับระบบ", "All good — JST amounts match", "一切正常 — JST 金额一致") });

  const match = (sent: number | null, want: number) => sent == null ? null : Math.abs(sent - want) < 0.01;
  const Section = ({ icon: I, title, children, "data-guide": guide }: { icon: typeof Store; title: string; children: React.ReactNode; "data-guide"?: string }) => (
    <section data-guide={guide} className="rounded-2xl border border-line bg-surface p-4">
      <h4 className="text-[12.5px] font-semibold flex items-center gap-1.5 mb-2.5"><I size={14} className="text-brand" />{title}</h4>
      {children}
    </section>
  );

  return (
    <Drawer open onClose={onClose} width="lg"
      title={<span className="font-mono" translate="no">{row.order_no}</span>}
      subtitle={`${new Date(row.sale_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" })} · ${branch}`}
      badge={<OwSaleBadge status={row.jst ? { state: row.jst.state, reason: null, ow_status: row.jst.ow_status, sale_no: row.jst.sale_no, jst_order_no: row.jst.jst_order_no, sent_at: null } : null} />}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <OrderTraceButton clientUuid={row.client_uuid} orderNo={row.order_no} label={L("ติดตามออเดอร์", "Track order", "追踪订单")}
            className="h-10 px-4 rounded-xl bg-brand text-brandInk text-[13px] font-semibold inline-flex items-center gap-1.5" />
          <Link href={`/admin/sales?tab=bills&q=${encodeURIComponent(row.order_no)}`} className="h-10 px-3 rounded-xl border border-line text-[13px] inline-flex items-center gap-1.5 hover:bg-surface2"><ExternalLink size={14} />{L("เปิดในหน้ายอดขาย", "Open in Sales", "在销售页打开")}</Link>
          <div className="ml-auto flex items-center gap-1">
            {pos ? <span className="text-[11px] text-muted mr-1 tnum">{pos}</span> : null}
            <button onClick={onPrev} disabled={!onPrev} title={L("บิลก่อนหน้า (↑)", "Previous (↑)", "上一单 (↑)")} className="h-10 w-10 grid place-items-center rounded-xl border border-line disabled:opacity-30 hover:bg-surface2"><ChevronUp size={16} /></button>
            <button onClick={onNext} disabled={!onNext} title={L("บิลถัดไป (↓)", "Next (↓)", "下一单 (↓)")} className="h-10 w-10 grid place-items-center rounded-xl border border-line disabled:opacity-30 hover:bg-surface2"><ChevronDown size={16} /></button>
          </div>
        </div>
      }>
      <div className="p-5 space-y-4">
        {/* ภาพรวมยอด */}
        <div className="rounded-2xl bg-gradient-to-br from-brand/10 via-surface to-surface border border-line p-4">
          <div className="grid grid-cols-3 gap-3">
            <div><p className="text-[11px] text-muted">{L("ยอดก่อนลด", "Before discount", "折前")}</p><p className="text-[17px] font-semibold tnum">{formatTHB(b.gross)}</p></div>
            <div><p className="text-[11px] text-muted">{L("ส่วนลดรวม", "Total discount", "折扣合计")}</p><p className="text-[17px] font-semibold tnum text-danger">-{formatTHB(b.total)}</p><p className="text-[11px] text-muted">{rate.toFixed(1)}%{avgRate ? ` · ${L("เฉลี่ยช่วงนี้", "period avg", "期间平均")} ${avgRate.toFixed(1)}%` : ""}</p></div>
            <div><p className="text-[11px] text-muted">{L("ยอดสุทธิ", "Net total", "净额")}</p><p className="text-[17px] font-bold tnum">{formatTHB(row.grand_total)}</p></div>
          </div>
          {/* แถบสัดส่วน: สุทธิ + ส่วนลดแต่ละก้อน = ยอดก่อนลด */}
          {b.gross > 0 ? (
            <div className="mt-3 h-3 rounded-full overflow-hidden flex bg-surface2" title={L("สัดส่วนจากยอดก่อนลด", "Share of gross", "占折前比例")}>
              <span className="h-full bg-ink/80" style={{ width: `${(row.grand_total / b.gross) * 100}%` }} />
              {steps.map((s, i) => <span key={i} className="h-full" style={{ width: `${(s.amount / b.gross) * 100}%`, background: meta[s.key].color }} />)}
            </div>
          ) : null}
        </div>

        {/* ข้อสังเกต */}
        <div className="space-y-1.5">
          {notes.map((n, i) => (
            <div key={i} className={clsx("flex items-start gap-2 rounded-xl px-3 py-2 text-[12.5px] border",
              n.tone === "danger" ? "bg-danger/8 border-danger/25 text-danger" : n.tone === "warn" ? "bg-warn/10 border-warn/30" : n.tone === "ok" ? "bg-ok/8 border-ok/25" : "bg-surface2/60 border-line")}>
              {n.tone === "ok" ? <CheckCircle2 size={14} className="text-ok mt-0.5 shrink-0" /> : n.tone === "info" ? <Lightbulb size={14} className="text-brand mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />}
              <span>{n.text}</span>
            </div>
          ))}
        </div>

        {/* ที่มาของส่วนลด */}
        <Section data-guide="ops-disc-detail" icon={Lightbulb} title={L("ส่วนลดมาจากไหน", "Where the discount came from", "折扣来源")}>
          {steps.length ? (
            <ol className="space-y-1.5">
              {steps.map((s, i) => (
                <li key={i} className="flex items-center gap-2 text-[12.5px]">
                  <span className="h-6 w-6 rounded-lg grid place-items-center text-white text-[10px] font-bold shrink-0" style={{ background: meta[s.key].color }}>{i + 1}</span>
                  <span className="flex-1 min-w-0"><span className="truncate block">{s.label}</span><span className="text-[10.5px] text-muted">{L(meta[s.key].th, meta[s.key].en, meta[s.key].zh)} · {s.who}</span></span>
                  <span className="tnum font-semibold text-danger">-{formatTHB(s.amount)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-[12px] text-muted">{L("ไม่มีส่วนลดเป็นเงิน (มีเฉพาะของแถม)", "No monetary discount (gifts only)", "无金额折扣（仅赠品）")}</p>}
          {b.giftsDeclined?.length ? <div data-guide="disc-gift-declined" className="mt-2 pt-2 border-t border-line/70 space-y-1 text-[11.5px] text-warn">{b.giftsDeclined.map((g, i) => <p key={i} className="flex items-center gap-1"><Gift size={11} />{L("ไม่ได้ให้", "Not given", "未赠送")} <span className="font-mono" translate="no">{g.sku}</span>×{g.qty} · {g.reason === "out" ? L("ของไม่พอ", "out of stock", "库存不足") : L("ลูกค้าไม่รับ", "customer declined", "顾客不要")}{g.campaign ? ` · ${g.campaign}` : ""}</p>)}</div> : null}
          {b.gifts.length ? <div className="mt-2 pt-2 border-t border-line/70 flex flex-wrap gap-1.5">{b.gifts.map((g, i) => <span key={i} className="inline-flex items-center gap-1 rounded-full bg-surface2 px-2 py-0.5 text-[11.5px]"><Gift size={11} className="text-brand" /><span className="font-mono" translate="no">{g.sku}</span>×{g.qty}{g.campaign ? ` · ${g.campaign}` : ""}</span>)}</div> : null}
        </Section>

        {/* รายการสินค้า */}
        <Section icon={Package} title={L(`รายการสินค้า (${row.items.length})`, `Items (${row.items.length})`, `商品（${row.items.length}）`)}>
          <div className="divide-y divide-line/60">
            {row.items.map((it, i) => (
              <div key={i} className="py-1.5 flex items-center gap-2 text-[12.5px]">
                <div className="flex-1 min-w-0">
                  <p className="truncate">{it.name}{it.gift ? <span className="ml-1.5 text-[10px] font-bold px-1.5 rounded bg-brand/15 text-brand">{L("ของแถม", "Gift", "赠品")}</span> : null}</p>
                  <p className="text-[10.5px] text-muted"><span className="font-mono" translate="no">{it.sku}</span> · {it.qty} × {formatTHB(it.unit_price)}</p>
                </div>
                {it.discount > 0 ? <span className="tnum text-[11.5px] text-danger">-{formatTHB(it.discount)}</span> : null}
                <span className="tnum font-medium w-24 text-right">{formatTHB(it.qty * it.unit_price - it.discount)}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* ใครเกี่ยวข้อง */}
        <Section icon={UserRound} title={L("ใครเกี่ยวข้อง", "People", "相关人员")}>
          <div className="grid grid-cols-2 gap-3 text-[12.5px]">
            <div><p className="text-[11px] text-muted">{L("แคชเชียร์ (ผู้ให้ส่วนลด)", "Cashier (giver)", "收银（给予人）")}</p><p className="font-medium">{row.cashier ?? "—"}</p></div>
            <div><p className="text-[11px] text-muted">{L("พนักงานขาย", "Salesperson", "销售员")}</p><p className="font-medium">{row.salesperson ?? "—"}</p></div>
            <div><p className="text-[11px] text-muted flex items-center gap-1"><ShieldCheck size={11} />{L("ผู้อนุมัติส่วนลด", "Approved by", "审批人")}</p><p className={clsx("font-medium", !row.approved_by && staffGiven > 0 && "text-warn")}>{row.approved_by ?? (staffGiven > 0 ? L("ไม่มี", "None", "无") : "—")}</p></div>
            <div><p className="text-[11px] text-muted flex items-center gap-1"><Store size={11} />{L("สาขา · ช่องทาง", "Branch · channel", "门店 · 渠道")}</p><p className="font-medium truncate">{branch}{row.channel ? ` · ${row.channel}` : ""}</p></div>
          </div>
          {row.note ? <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-surface2/70 px-2.5 py-1.5 text-[12px]"><StickyNote size={13} className="mt-0.5 shrink-0 text-muted" />{row.note}</p> : null}
        </Section>

        {/* JST */}
        <Section data-guide="ops-disc-jst" icon={Cloud} title={L("ส่งไป JST", "Sent to JST", "发送到 JST")}>
          {row.jst ? (
            <div className="space-y-2 text-[12.5px]">
              {([
                [L("ส่วนลดรายสินค้า", "Line discount", "单品折扣") + " (lineDiscount)", row.jst.sent_line_discount, b.jst.lineDiscount],
                [L("ส่วนลดทั้งบิล", "Bill discount", "整单折扣") + " (billDiscount)", row.jst.sent_bill_discount, b.jst.billDiscount],
              ] as const).map(([lab, sent, want]) => {
                const ok = match(sent, want);
                return (
                  <div key={lab} className="flex items-center gap-2">
                    {ok === null ? <span className="h-4 w-4" /> : ok ? <CheckCircle2 size={15} className="text-ok shrink-0" /> : <AlertTriangle size={15} className="text-danger shrink-0" />}
                    <span className="flex-1">{lab}</span>
                    <span className="tnum font-medium">{sent != null ? formatTHB(sent) : "—"}</span>
                    <span className="tnum text-[11px] text-muted w-28 text-right">{L("ควรเป็น", "expected", "应为")} {formatTHB(want)}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-2"><span className="h-4 w-4" /><span className="flex-1">{L("ของแถม (บรรทัดราคา 0)", "Gift lines (price 0)", "赠品（0 价行）")}</span><span className="tnum">{b.jst.freebieLines}</span></div>
              <div className="rounded-lg bg-surface2/70 px-2.5 py-2 text-[11.5px] space-y-0.5">
                <p><span className="text-muted">{L("หมายเหตุบิลใน JST", "JST remark", "JST 备注")}:</span> {row.jst.remark ?? "—"}</p>
                <p><span className="text-muted">{L("คลังกลาง", "Central WH", "中央仓")}:</span> <span className="font-mono" translate="no">{row.jst.sale_no ?? "—"}</span> · <span className="text-muted">JST:</span> <span className="font-mono" translate="no">{row.jst.jst_order_no ?? "—"}</span></p>
              </div>
            </div>
          ) : <p className="text-[12px] text-muted">{L("บิลนี้ไม่ได้ส่งคลังกลาง (สาขายังไม่ผูก OneWarehouse)", "Not sent to central warehouse (branch not linked)", "未发送到中央仓（门店未绑定）")}</p>}
        </Section>
      </div>
    </Drawer>
  );
}
