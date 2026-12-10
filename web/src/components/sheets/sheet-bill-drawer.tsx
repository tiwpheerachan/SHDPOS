"use client";
// =====================================================================
// เปิดบิลจากช่องเลขบิลในชีตงาน (ไม่ออกจากชีต) — POS = แผนภาพที่มาของบิล (sales.trace) · Lark = รายละเอียดบิลระบบเดิม (sales.view)
//   ปุ่ม "เปิดในแท็บใหม่" → หน้ายอดขายที่บิลนั้น · เซิร์ฟเวอร์ตรวจสิทธิ์/สาขาซ้ำทุกครั้ง (ไม่มีสิทธิ์ = ข้อความแจ้ง)
// =====================================================================
import { useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { Drawer } from "@/components/ui";
import { OrderTraceDrawer } from "@/components/order-trace";
import { LarkBillDrawer } from "@/components/admin/lark-bill-drawer";
import { useL } from "@/lib/i18n/provider";
import { expandLegacy, type LegacyCompact } from "@/lib/legacy-expand";
import type { BillRef } from "@/lib/sheets/table-types";
import type { Order } from "@/lib/types";

/** หน้ายอดขายที่เปิดบิลนี้ */
export const billHref = (no: string, ref?: BillRef) => `/admin/sales?tab=bills&bill=${encodeURIComponent(no)}&q=${encodeURIComponent(no)}${ref?.d ? `&day=${ref.d}` : ""}`;

export function SheetBillDrawer({ no, bref, onClose }: { no: string; bref: BillRef; onClose: () => void }) {
  const L = useL();
  const newTab = (
    <a href={billHref(no, bref)} target="_blank" rel="noopener" data-guide="sheet-bill-newtab"
      className="h-8 px-3 rounded-lg border border-line text-xs font-medium inline-flex items-center gap-1.5 hover:border-brand/50 hover:bg-brand/5">
      <ExternalLink size={13} className="text-brand" />{L("เปิดในแท็บใหม่", "Open in new tab", "在新标签页打开")}
    </a>
  );
  if (bref.s === "pos") return <OrderTraceDrawer clientUuid={bref.u ?? null} orderNo={no} onClose={onClose} actions={newTab} />;
  return <LarkBill no={no} bref={bref} onClose={onClose} actions={newTab} />;
}

function LarkBill({ no, bref, onClose, actions }: { no: string; bref: BillRef; onClose: () => void; actions: React.ReactNode }) {
  const L = useL();
  const [d, setD] = useState<{ order: Order; branch?: string } | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    void fetch(`/api/admin/sales-data?bill=${encodeURIComponent(no)}${bref.d ? `&day=${bref.d}` : ""}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!alive) return;
        if (!r.ok) { setErr(j.error ?? L("เปิดบิลไม่สำเร็จ", "Couldn't open the bill", "无法打开账单")); return; }
        const ex = expandLegacy(j.legacy as LegacyCompact);
        const order = ex.orders.find((o) => o.order_no === no);
        if (!order) { setErr(L("ไม่พบบิลนี้", "Bill not found", "未找到账单")); return; }
        const br = [...((j.branches ?? []) as { id: string; name: string; name_th?: string | null }[]), ...ex.pseudoBranches].find((b) => b.id === order.branch_id);
        setD({ order, branch: br ? (br as { name_th?: string | null }).name_th ?? br.name : undefined });
      })
      .catch(() => alive && setErr(L("โหลดไม่สำเร็จ — ตรวจการเชื่อมต่อ", "Failed to load — check your connection", "加载失败 — 请检查网络连接")));
    return () => { alive = false; };
  }, [no, bref.d]); // eslint-disable-line react-hooks/exhaustive-deps
  if (d) return <LarkBillDrawer order={d.order} branchName={d.branch} onClose={onClose} actions={actions} />;
  return (
    <Drawer open onClose={onClose} title={<span className="inline-flex items-center gap-2"><span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#00B4A6]/12 text-[#00897B]">Lark</span><span className="font-mono" translate="no">{no}</span></span>}>
      <div className="p-5 space-y-4">
        <div className="flex justify-end">{actions}</div>
        {err ? <p role="alert" className="rounded-xl bg-red-500/8 text-red-600 dark:text-red-400 text-sm px-4 py-3">{err}</p>
          : <div className="py-16 grid place-items-center text-muted"><Loader2 className="animate-spin" size={20} /></div>}
      </div>
    </Drawer>
  );
}
