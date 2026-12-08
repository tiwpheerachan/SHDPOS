"use client";
// =====================================================================
// รายละเอียดรายการรับชำระ (/pos/recovery) — อ่านอย่างเดียว
//   บันทึกกลางแล้ว + มีบิลในเครื่อง → เปิด OrderDrawer เดิมของหน้าบิลขาย (ภาพรวม/รายการ/เอกสาร/Audit)
//   บันทึกกลางแล้ว แต่บิลไม่อยู่ในเครื่องนี้ → แผงรายละเอียดรายการ + เอกสารจากเซิร์ฟเวอร์ (OrderDocsPanel) + ที่มาของบิล
//   ยังไม่จบ / ยกเลิกก่อนรับเงิน → แผงรายละเอียดรายการ + ไทม์ไลน์สถานะ + บอกชัดว่ายังไม่มีเอกสาร
//   รหัสรายการรับชำระ = client_uuid ของบิล (pos_commit_checkout ใช้ h.id)
// =====================================================================
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CheckCircle2, Clock3, FileX2, Hourglass, Loader2, ShieldCheck, Unlock, Ban, Copy } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import { listOrders, getBranch } from "@/lib/data/repo";
import type { Branch, Order } from "@/lib/types";
import { Drawer, DetailRow, Badge, Button } from "@/components/ui";
import { OrderDrawer } from "@/components/pos/order-drawer";
import { OrderDocsPanel } from "@/components/order-docs";
import { OrderTraceButton } from "@/components/order-trace";
import { formatTHB } from "@/lib/money";
import { paymentLabel } from "@/lib/finance";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { receiptLink } from "@/lib/receipt-link";
import { buildReceipt } from "@/lib/printing/receipt";
import { printEscPos } from "@/lib/printing/bridge";
import { copyText } from "@/components/admin/xgrid";
import type { RecoveryHold, RecoveryKind, StepTone } from "@/components/pos/recovery-sheet";

// เหมือนหน้าบิลขาย (ใช้ตอนพิมพ์สำเนาใบเสร็จ)
const COMPANY = {
  name_th: "บริษัท เอส เอช ดี เทคโนโลยี จำกัด",
  tax_id: "0000000000000",
  address: "กรุงเทพมหานคร",
  phone: "02-000-0000",
};

export function RecoveryDetail({
  hold,
  kindOf,
  kindLabel,
  nextStep,
  isAcked,
  busy,
  exactTime,
  onClose,
  onAck,
  onRelease,
}: {
  hold: RecoveryHold | null;
  kindOf: (r: RecoveryHold) => RecoveryKind;
  kindLabel: (k: RecoveryKind) => string;
  nextStep: (r: RecoveryHold, k: RecoveryKind) => { tone: StepTone; text: string };
  isAcked: (id: string) => boolean;
  busy: boolean;
  exactTime: (iso: string) => string;
  onClose: () => void;
  onAck: (r: RecoveryHold) => void;
  onRelease: (r: RecoveryHold) => void;
}) {
  const { locale, L, t } = useI18n();
  const session = useSession();
  const { employee, branchId } = session;
  const toast = useToast();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null),
    [branch, setBranch] = useState<Branch | undefined>(undefined),
    [looking, setLooking] = useState(false);

  // หาบิลในเครื่อง (อ่านอย่างเดียว — แหล่งเดียวกับหน้าบิลขาย)
  useEffect(() => {
    setOrder(null);
    if (!hold || hold.status !== "committed" || !branchId) return;
    let alive = true;
    setLooking(true);
    void (async () => {
      try {
        const [list, b] = await Promise.all([listOrders({ branchIds: [branchId] }), getBranch(branchId)]);
        if (!alive) return;
        setBranch(b ?? undefined);
        const no = hold.result?.order_no;
        setOrder(list.find((o) => o.client_uuid === hold.id || (!!no && o.order_no === no)) ?? null);
      } catch {
        /* ไม่มีในเครื่อง → ใช้แผงสำรอง */
      } finally {
        if (alive) setLooking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [hold, branchId]);

  async function reprint(o: Order) {
    const docUrl = isLiveMode() ? await receiptLink(o.client_uuid) : null;
    const res = await printEscPos(
      session.printer,
      buildReceipt({ docUrl, order: o, branch, cashier: employee ?? undefined, company: COMPANY, width: session.printer.width, copyLabel: L("สำเนา / REPRINT", "COPY / REPRINT", "副本 / 补打") }),
    );
    toast.push(res.ok ? { tone: "ok", title: t.pos.reprint } : { tone: "danger", title: t.pos.printFailed, body: res.error ?? undefined });
  }

  if (!hold) return null;
  if (hold.status === "committed" && looking) {
    return (
      <Drawer open onClose={onClose} title={<span className="font-mono">{hold.result?.order_no ?? hold.id.slice(0, 8)}</span>} width="lg">
        <div className="p-10 grid place-items-center text-muted">
          <Loader2 size={20} className="animate-spin" />
        </div>
      </Drawer>
    );
  }
  if (order) {
    return (
      <OrderDrawer
        order={order}
        branch={branch}
        employee={employee}
        showGp={can(employee, "report.gross_profit")}
        onClose={onClose}
        onReprint={(o) => void reprint(o)}
        onVoid={(o) => {
          // ยกเลิกบิลต้องผ่านขั้นตอน/สิทธิ์ของหน้าบิลขาย → พาไปที่บิลนั้น
          onClose();
          router.push(`/pos/orders?focus=${encodeURIComponent(o.order_no)}`);
        }}
      />
    );
  }

  const k = kindOf(hold);
  const step = nextStep(hold, k);
  const paid = (hold.payments ?? []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const committed = hold.status === "committed";
  const expired = new Date(hold.expires_at).getTime() < Date.now();
  const tone = k === "paid_partial" ? "danger" : k === "recorded" ? "ok" : k === "released" ? "neutral" : k === "stuck_recorded" ? "warn" : k === "expired" ? "warn" : "info";
  const stepCls: Record<StepTone, string> = {
    danger: "bg-danger/8 border-danger/25 text-danger",
    warn: "bg-warn/8 border-warn/25 text-warn",
    info: "bg-info/8 border-info/25 text-info",
    ok: "bg-ok/8 border-ok/25 text-ok",
    neutral: "bg-surface2 border-line text-muted",
  };
  const timeline: { icon: React.ReactNode; title: string; at?: string; tone: string }[] = [
    { icon: <Clock3 size={13} />, title: L("เริ่มรับชำระ · จองสินค้าที่เซิร์ฟเวอร์กลาง", "Checkout started · items reserved centrally", "开始收款 · 中央预留商品"), at: hold.created_at, tone: "text-info" },
    ...(hold.payments ?? []).map((p) => ({
      icon: <CheckCircle2 size={13} />,
      title: L(`บันทึกรับชำระ ${formatTHB(Number(p.amount))}`, `Payment recorded ${formatTHB(Number(p.amount))}`, `已记录收款 ${formatTHB(Number(p.amount))}`) + (p.method ? ` · ${paymentLabel(p.method, locale as "th" | "en" | "zh")}` : ""),
      tone: "text-ok",
    })),
    committed
      ? { icon: <ShieldCheck size={13} />, title: L(`บันทึกกลางแล้ว · ${hold.result?.order_no ?? ""}`, `Recorded centrally · ${hold.result?.order_no ?? ""}`, `已中央记录 · ${hold.result?.order_no ?? ""}`), tone: "text-ok" }
      : hold.status === "released"
        ? { icon: <Ban size={13} />, title: L("ปลดจองแล้ว · ไม่มีบิล ไม่มีการรับเงิน", "Released · no bill, no money", "已解除预留 · 无单据、无收款"), tone: "text-muted" }
        : {
            icon: <Hourglass size={13} />,
            title: expired ? L("หมดเวลาจอง · ยังไม่จบ รอตรวจผล", "Reservation expired · unfinished, review", "预留超时 · 未完成，待核查") : L("จองไว้ถึง", "Reserved until", "预留至"),
            at: hold.expires_at,
            tone: expired ? "text-warn" : "text-info",
          },
  ];
  const sns = hold.items.flatMap((i) => i.serials ?? []).filter(Boolean);

  return (
    <Drawer
      open
      onClose={onClose}
      width="lg"
      title={<span className="font-mono">{hold.result?.order_no ?? `#${hold.id.slice(0, 8).toUpperCase()}`}</span>}
      subtitle={exactTime(hold.created_at)}
      badge={<Badge tone={tone}>{kindLabel(k)}</Badge>}
      footer={
        <>
          <Button variant="soft" onClick={() => void copyText(hold.result?.order_no ?? hold.id).then((ok) => ok && toast.push({ tone: "ok", title: L("คัดลอกแล้ว", "Copied", "已复制") }))}>
            <Copy size={15} />
            {hold.result?.order_no ? L("คัดลอกเลขบิล", "Copy bill no.", "复制单号") : L("คัดลอกรหัสรายการ", "Copy checkout ID", "复制项目编号")}
          </Button>
          {committed ? <OrderTraceButton clientUuid={hold.id} orderNo={hold.result?.order_no} className="btn-soft" /> : null}
          {hold.status === "active" ? (
            <Button variant={k === "paid_partial" ? "ghost" : "soft"} className="ml-auto" disabled={busy} onClick={() => onRelease(hold)}>
              <Unlock size={15} />
              {L("ยืนยันว่าไม่ได้รับเงิน / ปลดจอง", "Confirm unpaid / release", "确认未收款 / 解除预留")}
            </Button>
          ) : committed && (!isAcked(hold.id) || k === "stuck_recorded") ? (
            <Button variant="ok" className="ml-auto" onClick={() => onAck(hold)}>
              <CheckCircle2 size={15} />
              {L("รับทราบผลบันทึกบิล", "Acknowledge recorded sale", "确认已记录单据")}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="p-5 space-y-5">
        {step.text ? (
          <div className={clsx("rounded-xl border px-3 py-2.5 text-[13px] font-medium leading-snug", stepCls[step.tone])}>{step.text}</div>
        ) : null}

        <section className="grid sm:grid-cols-3 gap-2">
          {[
            [L("ยอดบิล", "Bill total", "单据金额"), formatTHB(Number(hold.total) || 0), ""],
            [L("บันทึกรับชำระแล้ว", "Recorded payments", "已记录收款"), formatTHB(paid), !committed && paid ? "text-danger" : ""],
            [L("คงเหลือ", "Outstanding", "未收"), committed || hold.status === "released" ? "—" : formatTHB(Math.max(0, Number(hold.total) - paid)), ""],
          ].map(([a, b, c]) => (
            <div key={a} className="rounded-xl border border-line bg-surface2/50 px-3 py-2.5">
              <p className="text-[11px] text-muted">{a}</p>
              <p className={clsx("text-lg font-semibold tnum mt-0.5", c)}>{b}</p>
            </div>
          ))}
        </section>

        <section>
          <p className="eyebrow mb-2">{L("สินค้า", "Items", "商品")}</p>
          <div className="rounded-xl border border-line divide-y divide-line/70">
            {hold.items.map((i, idx) => (
              <div key={idx} className="px-3 py-2 flex items-start justify-between gap-3 text-[13px]">
                <div className="min-w-0">
                  <p translate="no" className="font-medium break-words">{i.sku}</p>
                  {i.serials?.length ? (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {i.serials.map((s) => (
                        <span key={s} translate="no" className="font-mono text-[11px] rounded bg-surface2 border border-line px-1">{s}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <span className="tnum shrink-0">× {i.qty}</span>
              </div>
            ))}
          </div>
          {sns.length ? <p className="text-[11px] text-muted mt-1">{L(`SN ทั้งหมด ${sns.length} ตัว`, `${sns.length} serials`, `共 ${sns.length} 个 SN`)}</p> : null}
        </section>

        <section>
          <p className="eyebrow mb-2">{L("การรับชำระที่บันทึก", "Recorded payments", "已记录收款")}</p>
          {(hold.payments ?? []).length ? (
            <div className="rounded-xl border border-line px-3 py-1">
              {(hold.payments ?? []).map((p, idx) => (
                <DetailRow key={idx} label={p.method ? paymentLabel(p.method, locale as "th" | "en" | "zh") : L("ไม่ระบุ", "Not specified", "未注明")}>
                  <span className="tnum">{formatTHB(Number(p.amount))}</span>
                  {p.reference_no ? <span translate="no" className="block text-[11px] text-muted font-mono">{p.reference_no}</span> : null}
                </DetailRow>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">{L("ยังไม่มีการบันทึกรับชำระ", "No payments recorded", "暂无收款记录")}</p>
          )}
        </section>

        <section>
          <p className="eyebrow mb-2">{L("ไทม์ไลน์สถานะ", "Status timeline", "状态时间线")}</p>
          <ol className="relative border-l border-line ml-2 space-y-3">
            {timeline.map((s, idx) => (
              <li key={idx} className="pl-4 relative">
                <span className={clsx("absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-surface grid place-items-center", s.tone)}>{s.icon}</span>
                <p className="text-[13px]">{s.title}</p>
                {s.at ? <p className="text-[11px] text-muted">{exactTime(s.at)}</p> : null}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <p className="eyebrow mb-2">{L("เอกสาร", "Documents", "文档")}</p>
          {committed ? (
            <>
              <p className="text-[11px] text-muted mb-2">
                {L("บิลนี้ไม่อยู่ในเครื่องนี้ (อาจขายจากเครื่องอื่น) — แสดงเอกสารจากระบบกลาง", "This bill isn't on this device (maybe sold elsewhere) — showing documents from the central system", "该单据不在本机（可能在其他设备销售）—— 显示中央系统文档")}
              </p>
              <OrderDocsPanel clientUuid={hold.id} orderNo={hold.result?.order_no} />
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-line px-4 py-5 flex items-start gap-3">
              <FileX2 size={18} className="text-muted shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium">{L("ยังไม่มีเอกสาร", "No documents yet", "暂无文档")}</p>
                <p className="text-xs text-muted mt-0.5">
                  {hold.status === "released"
                    ? L("รายการนี้ปลดจองก่อนรับเงิน จึงไม่มีบิล ใบเสร็จ หรือใบกำกับภาษี", "Released before payment — no bill, receipt or tax invoice.", "收款前已解除预留 —— 无单据、小票或发票")
                    : L("ใบเสร็จ/ใบกำกับภาษีจะออกเมื่อรายการบันทึกกลางสำเร็จเท่านั้น", "Receipts and tax invoices are issued only once the sale is recorded centrally.", "仅在中央记录成功后才会开具小票/发票")}
                </p>
              </div>
            </div>
          )}
        </section>

        <p className="text-[11px] text-muted">
          {L("รหัสรายการ", "Checkout ID", "项目编号")}: <span translate="no" className="font-mono">{hold.id}</span>
        </p>
      </div>
    </Drawer>
  );
}

