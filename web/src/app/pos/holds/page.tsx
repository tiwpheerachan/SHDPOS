"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { PauseCircle, Play, Trash2, ShoppingCart, Search, Layers, AlertTriangle, Wallet, Copy } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useCart } from "@/lib/store/cart";
import { HoldsDeferred } from "@/components/pos/holds-deferred";
import { AgeChip, relTime, useNow, ageShort, HOUR, type CheckItem } from "@/components/pos/holds-shared";
import { PosGrid, MissingCell, type GridCol } from "@/components/pos/holds-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { isLiveMode } from "@/lib/supabase/client";
import { listHolds, removeHold } from "@/lib/data/repo";
import type { HeldBill } from "@/lib/offline/db";
import { PosPage } from "@/components/pos/page-shell";
import { Button, Badge, EmptyState, Skeleton, Segmented, Input } from "@/components/ui";
import { computeTotals, formatTHB } from "@/lib/money";

export default function HeldOrdersPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const cart = useCart();
  const { employee, branchId } = useSession();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const live = isLiveMode();
  const now = useNow();

  const [view, setView] = useState<"held" | "deferred">(live ? "deferred" : "held");
  const [holds, setHolds] = useState<HeldBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [deferredCount, setDeferredCount] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [confirmDrop, setConfirmDrop] = useState<string | null>(null);
  const [confirmResume, setConfirmResume] = useState<string | null>(null);
  const onDeferredCount = useCallback((n: number) => setDeferredCount(n), []);

  async function reload() {
    if (!branchId) return;
    setLoading(true);
    setHolds(await listHolds(branchId));
    setLoading(false);
  }
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [branchId]);

  async function resume(b: HeldBill) {
    // ตะกร้าหน้าขายมีของค้างอยู่ → ขอให้กดยืนยันอีกครั้งก่อนแทนที่ (กันตะกร้าลูกค้าอื่นหาย)
    if (cart.lines.length && confirmResume !== b.id) { setConfirmResume(b.id); return; }
    cart.clear();
    cart.loadLines(b.lines);
    if (b.customer_name) cart.setCustomer(b.customer_name, "");
    await removeHold(b.id);
    router.push("/pos/sell");
  }
  async function drop(id: string) {
    if (confirmDrop !== id) { setConfirmDrop(id); return; }
    setConfirmDrop(null);
    await removeHold(id);
    await reload();
  }

  // วิเคราะห์บิลพัก: อายุ · ยอด · ขาดอะไรก่อนขายต่อ
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return holds
      .map((b) => {
        const totals = computeTotals(b.lines);
        const snNeed = b.lines.filter((l) => l.track_serial).reduce((s, l) => s + l.qty, 0);
        const snHave = b.lines.filter((l) => l.track_serial).reduce((s, l) => s + Math.min(l.serials.length, l.qty), 0);
        const noPrice = b.lines.filter((l) => !l.is_gift && l.kind === "goods" && !(l.unit_price > 0)).length;
        return { b, totals, snNeed, snHave, noPrice, age: now - Date.parse(b.created_at) };
      })
      .filter(({ b }) => !needle || JSON.stringify([b.label, b.customer_name, b.lines.map((l) => [l.sku, l.name, l.serials])]).toLowerCase().includes(needle))
      .sort((a, b) => b.age - a.age); // ค้างนานสุดขึ้นก่อน (เรียงอื่นได้จากหัวคอลัมน์)
  }, [holds, q, now]);

  const heldSummary = useMemo(() => {
    let value = 0, over = 0, oldest = 0;
    for (const b of holds) {
      value += computeTotals(b.lines).grandTotal;
      const age = now - Date.parse(b.created_at);
      if (age > 24 * HOUR) over++;
      oldest = Math.max(oldest, age);
    }
    return { value, over, oldest };
  }, [holds, now]);

  if (!employee) return null;

  const checklist = (r: (typeof rows)[number]): CheckItem[] => [
    ...(r.snNeed > 0
      ? [{ key: "sn", done: r.snHave >= r.snNeed, label: r.snHave >= r.snNeed ? L(`SN ครบ ${r.snHave}/${r.snNeed}`, `SN complete ${r.snHave}/${r.snNeed}`, `SN 齐全 ${r.snHave}/${r.snNeed}`) : L(`ต้องสแกน SN อีก ${r.snNeed - r.snHave}`, `Scan ${r.snNeed - r.snHave} more SN`, `还需扫描 ${r.snNeed - r.snHave} 个 SN`) }]
      : []),
    ...(r.noPrice ? [{ key: "price", done: false, label: L(`ยังไม่มีราคา ${r.noPrice} รายการ`, `${r.noPrice} item(s) without price`, `${r.noPrice} 项无价格`) }] : []),
    { key: "cust", done: !!r.b.customer_name, soft: true, label: r.b.customer_name ? L(`ลูกค้า: ${r.b.customer_name}`, `Customer: ${r.b.customer_name}`, `客户：${r.b.customer_name}`) : L("ยังไม่ระบุลูกค้า (ไม่บังคับ)", "No customer yet (optional)", "未指定客户（可选）") },
    { key: "pay", done: false, soft: true, label: L("ยังไม่รับเงิน — รับที่หน้าขาย", "Not paid — take payment at sell screen", "未收款 — 在销售页收款") },
  ];

  type HeldRow = (typeof rows)[number];
  const missingOf = (r: HeldRow) => checklist(r).filter((c) => !c.done && !c.soft).map((c) => c.label);
  const linesText = (r: HeldRow) => r.b.lines.map((l) => `${l.qty}× ${l.name}`).join(", ");
  const heldCols: GridCol<HeldRow>[] = [
    { key: "age", label: L("อายุ", "Age", "时长"), w: 104, type: "number", text: (r) => String(Math.round(r.age / 60000)), render: (r) => <AgeChip ageMs={r.age} L={L} /> },
    { key: "label", label: L("ชื่อบิล", "Label", "名称"), w: 160, text: (r) => r.b.label || L("ไม่มีชื่อ", "Untitled", "未命名"), render: (r) => <span className="font-medium">{r.b.label || L("ไม่มีชื่อ", "Untitled", "未命名")}</span> },
    { key: "customer", label: L("ลูกค้า", "Customer", "客户"), w: 130, text: (r) => r.b.customer_name ?? "", render: (r) => r.b.customer_name || <span className="text-muted">—</span> },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 230, text: linesText, render: (r) => <span translate="no">{linesText(r)}</span> },
    { key: "qty", label: L("ชิ้น", "Qty", "件数"), w: 64, type: "number", right: true, text: (r) => String(r.totals.unitCount), total: String(rows.reduce((s, r) => s + r.totals.unitCount, 0)) },
    { key: "missing", label: L("ขาดอะไร", "Missing", "缺少"), w: 230, text: (r) => missingOf(r).join(" · ") || L("พร้อมขายต่อ", "Ready", "可继续"),
      render: (r) => <MissingCell missing={missingOf(r)} okLabel={L("พร้อมขายต่อ (รับเงินที่หน้าขาย)", "Ready (pay at sell screen)", "可继续（在销售页收款）")} /> },
    { key: "total", label: L("ยอด", "Total", "金额"), w: 110, type: "number", right: true, text: (r) => String(r.totals.grandTotal), render: (r) => <b>{formatTHB(r.totals.grandTotal, false)}</b>, total: formatTHB(rows.reduce((s, r) => s + r.totals.grandTotal, 0), false) },
    { key: "held", label: L("พักเมื่อ", "Held at", "挂单于"), w: 130, type: "date", text: (r) => r.b.created_at.slice(0, 16).replace("T", " "),
      render: (r) => <span className="text-muted">{relTime(r.b.created_at, now, L)}</span> },
  ];
  const heldActions = (r: HeldRow): CtxItem[] => [
    { header: r.b.label || L("ไม่มีชื่อ", "Untitled", "未命名") },
    { label: L("เรียกกลับมาขาย", "Resume sale", "恢复销售"), icon: <Play size={13} />, hint: L("ดับเบิลคลิก", "double-click", "双击"), onClick: () => void resume(r.b) },
    { label: L("คัดลอกชื่อบิล", "Copy label", "复制名称"), icon: <Copy size={13} />, onClick: () => void copyText(r.b.label) },
    "sep",
    { label: L("ลบบิลที่พัก", "Delete held bill", "删除挂单"), icon: <Trash2 size={13} />, danger: true, onClick: () => { if (window.confirm(L("ลบบิลที่พักนี้?", "Delete this held bill?", "删除此挂单？"))) { setConfirmDrop(r.b.id); void removeHold(r.b.id).then(reload); } } },
  ];

  const tabLabel = (text: string, n: number | null, alert = false) => (
    <span className="inline-flex items-center gap-1.5">
      {text}
      {n !== null ? (
        <span className={clsx("min-w-[20px] h-5 px-1.5 rounded-full grid place-items-center text-[10px] font-semibold tnum", alert && n ? "bg-danger/12 text-danger" : n ? "bg-warn/15 text-warn" : "bg-surface2 text-muted")}>{n}</span>
      ) : null}
    </span>
  );

  return (
    <PosPage
      title={t.cmd.heldOrders}
      icon={<PauseCircle size={18} />}
      actions={view === "deferred"
        ? <Badge tone="info">{L("รายการบนเซิร์ฟเวอร์", "On server", "服务器上的项目")}</Badge>
        : <Badge tone={holds.length ? "warn" : "neutral"}>{holds.length} {L("บิลที่พัก", "held", "挂单")}</Badge>}
    >
      <div className="p-4 sm:p-6 space-y-3">
        {live ? (
          <div data-guide="posx-holds-view" className="max-w-full overflow-x-auto">
            <Segmented
              value={view}
              onChange={(v) => { setView(v); setConfirmDrop(null); setConfirmResume(null); }}
              options={[
                { value: "deferred", label: tabLabel(L("ขายก่อน · รอปิดบิล", "Sell now · close later", "先售 · 待结单"), deferredCount) },
                { value: "held", label: tabLabel(L("พักตะกร้าทั่วไป", "Held carts", "挂单购物车"), holds.length, heldSummary.over > 0) },
              ]}
            />
          </div>
        ) : null}

        {!branchId ? (
          <EmptyState icon={<PauseCircle size={26} />} title={L("เลือกสาขาก่อน", "Select a branch first", "请先选择门店")} body={L("กดปุ่มเลือกสาขาด้านบน แล้วรายการพักบิลของสาขาจะขึ้นที่นี่", "Use the branch picker at the top to see this branch's held bills", "在顶部选择门店后即可看到挂单")} />
        ) : null}
        {live && branchId ? (
          <div className={view === "deferred" ? "" : "hidden"}>
            <HoldsDeferred key={branchId} branchId={branchId} onCount={onDeferredCount} />
          </div>
        ) : null}

        {view === "held" ? (
          <div className="space-y-3">
            {/* สรุปบิลพัก */}
            <div className="grid grid-cols-3 gap-2">
              <div className="card px-3 py-2 flex items-center gap-2.5 min-w-0">
                <span className="hidden sm:grid w-8 h-8 rounded-lg bg-lavender/25 place-items-center shrink-0"><Layers size={15} /></span>
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                  <p className="text-[11px] text-muted truncate">{L("บิลที่พัก", "Held bills", "挂单数")}</p>
                  <p className="text-lg font-semibold tnum leading-tight">{holds.length}</p>
                </div>
              </div>
              <div className="card px-3 py-2 flex items-center gap-2.5 min-w-0">
                <span className="hidden sm:grid w-8 h-8 rounded-lg bg-mint/50 place-items-center shrink-0"><Wallet size={15} /></span>
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                  <p className="text-[11px] text-muted truncate">{L("มูลค่ารอขาย", "Value waiting", "待售金额")}</p>
                  <p className="text-lg font-semibold tnum leading-tight truncate">{formatTHB(heldSummary.value, false)}</p>
                </div>
              </div>
              <div className={clsx("card px-3 py-2 flex items-center gap-2.5 min-w-0", heldSummary.over ? "!border-danger/40" : "")}>
                <span className={clsx("hidden sm:grid w-8 h-8 rounded-lg place-items-center shrink-0", heldSummary.over ? "bg-danger/12 text-danger" : "bg-surface2 text-muted")}><AlertTriangle size={15} /></span>
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                  <p className="text-[11px] text-muted truncate">{L("ค้างเกิน 24 ชม.", "Over 24h", "超过 24 小时")}</p>
                  <p className={clsx("text-lg font-semibold tnum leading-tight", heldSummary.over ? "text-danger" : "")}>
                    {heldSummary.over}
                    {holds.length ? <span className="text-[11px] font-normal text-muted ml-1.5">{L("นานสุด", "oldest", "最久")} {ageShort(heldSummary.oldest, L)}</span> : null}
                  </p>
                </div>
              </div>
            </div>

            {live && holds.length ? (
              <p className="text-[11px] text-muted">{L("บิลพักเก็บในเครื่องนี้เท่านั้น และยังไม่ได้กันสต๊อก — ถ้าพักนาน ของอาจถูกขายไปก่อน", "Held carts live on this device only and don't reserve stock — items may sell out if held too long.", "挂单仅保存在本机且不预留库存 — 挂单太久商品可能被售出。")}</p>
            ) : null}
            {confirmResume ? (
              <p className="text-xs text-warn rounded-xl bg-warn/10 px-3 py-2">{L(`ตะกร้าหน้าขายมีสินค้า ${cart.lines.length} รายการ — กด "ยืนยันแทนที่" อีกครั้งเพื่อแทนที่ตะกร้า`, `The sell cart has ${cart.lines.length} item(s) — tap "Replace cart" again to replace it`, `销售购物车有 ${cart.lines.length} 项 — 再点“确认替换”以替换`)}</p>
            ) : null}

            {loading ? (
              <div className="space-y-1.5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>
            ) : holds.length ? (
              <PosGrid<HeldRow>
                id="holds-held"
                rows={rows}
                rowKey={(r) => r.b.id}
                cols={heldCols}
                onOpen={(r) => void resume(r.b)}
                openKey="label"
                actions={heldActions}
                primary={{
                  label: L("ทำต่อ", "Next step", "下一步"), w: 200,
                  render: (r) => (
                    <span className="flex items-center gap-1">
                      <Button data-guide="pos-hold-resume" variant="primary" className="!h-10 flex-1 !px-2 !text-xs" onClick={() => void resume(r.b)}>
                        <Play size={13} /> {confirmResume === r.b.id ? L("ยืนยันแทนที่", "Replace cart", "确认替换") : L("เรียกกลับมาขาย", "Resume sale", "恢复销售")}
                      </Button>
                      <Button
                        variant={confirmDrop === r.b.id ? "danger" : "ghost"}
                        className={clsx("!h-10", confirmDrop === r.b.id ? "!px-2 !text-xs" : "!w-10 !px-0")}
                        onClick={() => void drop(r.b.id)}
                        onBlur={() => setConfirmDrop((c) => (c === r.b.id ? null : c))}
                        aria-label={L("ลบบิลที่พัก", "Delete held bill", "删除挂单")}
                      >
                        <Trash2 size={14} />{confirmDrop === r.b.id ? L("ลบ", "Delete", "删除") : null}
                      </Button>
                    </span>
                  ),
                }}
                toolbar={
                  <div className="relative flex-1 min-w-[200px] max-w-md">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <Input className="!h-10 !text-sm pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อบิล ลูกค้า SKU หรือ SN", "Search label, customer, SKU or SN", "搜索名称、客户、SKU 或 SN")} />
                  </div>
                }
                exportName="held-carts"
                exportTitle={L("บิลที่พักไว้ (เครื่องนี้)", "Held carts (this device)", "挂单（本机）")}
                share={false}
                empty={q ? L("ไม่พบบิลที่ตรงกับคำค้น", "No held bill matches", "没有匹配的挂单") : undefined}
              />
            ) : (
              <EmptyState
                icon={<ShoppingCart size={26} />}
                title={L("ยังไม่มีบิลที่พักไว้", "No held orders", "暂无挂单")}
                body={L("พักบิลจากหน้าขายเมื่อลูกค้าไปหยิบของเพิ่ม แล้วกลับมาเรียกที่นี่", "Hold a cart from the sell screen and resume it here", "在销售页挂单后可在此恢复")}
              />
            )}
          </div>
        ) : null}
      </div>
    </PosPage>
  );
}
