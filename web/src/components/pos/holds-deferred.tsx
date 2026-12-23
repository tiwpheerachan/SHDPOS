"use client";
// มุมมอง "ขายก่อน · รอปิดบิล" สำหรับหน้าพักบิลหน้าร้าน (/pos/holds)
// พฤติกรรม/การบันทึก/สิทธิ์ เหมือน DeferredSalesPanel ทุกอย่าง (API เดียวกัน · กันรับเงินซ้ำ · version guard)
// ต่างกันแค่การแสดงผล: อายุรายการเด่น + สีความเร่งด่วน, "ขาดอะไร" รายข้อ, เรียงตามความเร่งด่วน, ตัวกรองด่วน
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Button, Badge, Input, Drawer } from "@/components/ui";
import {
  RefreshCw, CheckCircle2, Pin, UserRound, ArrowRight, Search, History, Info, AlertTriangle, Wallet, Hourglass, Copy,
} from "lucide-react";
import { deferredList, deferredRequest, paidTotal, issueLabels, type DeferredSale } from "@/lib/deferred-sales";
import { formatTHB } from "@/lib/money";
import { PaymentModal } from "./payment-modal";
import { workList, workWrite, personName, type WorkItem } from "@/lib/work";
import { WorkTaskDialog } from "@/components/work/task-dialog";
import { PostedReceipt, postedOrder } from "@/components/pos/posted-receipt";
import type { Order } from "@/lib/types";
import { refreshBranchSnapshot } from "@/lib/offline/refresh";
import { useL } from "@/lib/i18n/provider";
import { listEmployees } from "@/lib/data/repo";
import { AgeChip, MissingChecklist, FilterChip, relTime, useNow, HOUR, type CheckItem } from "./holds-shared";
import { PosGrid, MissingCell, type GridCol } from "./holds-grid";
import { copyText, type CtxItem } from "@/components/admin/xgrid";
import { pollWhileVisible } from "@/lib/poll";

type Filter = "all" | "overdue" | "sn" | "pay" | "deliver" | "data";
const DATA_CODES = ["inactive", "price_override", "master_data", "stock_uninitialized", "stock_short", "bundle", "sn_policy_unknown"];

/** วิเคราะห์ว่ารายการนี้ยังขาดอะไรก่อนปิดบิล (คำนวณจากข้อมูลจริงของรายการ) */
function analyse(d: DeferredSale) {
  const items: any[] = d.draft?.items ?? [];
  const snNeed = items.filter((i) => i.track_serial).reduce((s, i) => s + Number(i.qty || 0), 0);
  const snHave = items.filter((i) => i.track_serial).reduce((s, i) => s + Math.min((i.serials ?? []).length, Number(i.qty || 0)), 0);
  const total = Number(d.agreed_total);
  const paid = paidTotal(d);
  const dataCodes = [...new Set(d.issues.map((i) => i.code).filter((c) => DATA_CODES.includes(c)))];
  return {
    snNeed, snHave, snOk: snHave >= snNeed,
    paid, total, due: Math.max(0, Math.round((total - paid) * 100) / 100), payOk: paid === total,
    delivered: d.delivered, dataCodes, dataOk: dataCodes.length === 0,
  };
}

export function HoldsDeferred({ branchId, onCount }: { branchId: string; onCount?: (n: number) => void }) {
  const L = useL();
  const now = useNow();
  const [work, setWork] = useState<any>({ items: [], branches: [] }),
    [handoff, setHandoff] = useState<string | null>(null);
  const [items, setItems] = useState<DeferredSale[]>([]),
    [selected, setSelected] = useState<DeferredSale | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [pay, setPay] = useState(false),
    [search, setSearch] = useState(""),
    [history, setHistory] = useState(false),
    [truncated, setTruncated] = useState(false),
    [serials, setSerials] = useState<string[]>([]),
    [delivered, setDelivered] = useState(false),
    [cancelReason, setCancelReason] = useState(""),
    [filter, setFilter] = useState<Filter>("all"),
    [names, setNames] = useState<Record<string, string>>({}),
    [lastLoad, setLastLoad] = useState<number | null>(null);
  const current = useRef<DeferredSale | null>(null);
  const scopeRef = useRef(`${branchId}:${history}`);

  async function load() {
    const scope = `${branchId}:${history}`;
    try {
      const [r, h] = await Promise.all([
        deferredList(branchId),
        history ? deferredList(branchId, true) : Promise.resolve({ items: [], truncated: false }),
      ]);
      if (scopeRef.current !== scope) return;
      setItems([...r.items, ...h.items].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)));
      setTruncated(r.truncated || h.truncated);
      setError("");
      setLastLoad(Date.now());
    } catch (e) {
      if (scopeRef.current === scope) setError(e instanceof Error ? e.message : L("อ่านรายการไม่สำเร็จ", "Failed to load list", "读取列表失败"));
    } finally {
      if (scopeRef.current === scope) setLoading(false);
    }
  }
  useEffect(() => {
    scopeRef.current = `${branchId}:${history}`;
    setSelected(null);
    current.current = null;
    setItems([]);
    setLoading(true);
    void load();
    const stopPoll = pollWhileVisible(load, 30000);
    return () => {
      scopeRef.current = "";
      stopPoll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, history]);
  async function loadWork() {
    try {
      setWork(await workList({ branch_id: branchId, kind: "deferred_sale" }));
    } catch {
      /* Financial record remains usable if task service is unavailable. */
    }
  }
  useEffect(() => {
    void loadWork();
    const refresh = () => void loadWork();
    window.addEventListener("shd:work-changed", refresh);
    return () => window.removeEventListener("shd:work-changed", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);
  // ชื่อพนักงานจากข้อมูลในเครื่อง (ไม่ยิงเซิร์ฟเวอร์เพิ่ม) — ไม่พบ = ไม่แสดง
  useEffect(() => {
    void listEmployees().then((list) => {
      const m: Record<string, string> = {};
      for (const e of list) m[e.id] = e.nickname || [e.first_name, e.last_name].filter(Boolean).join(" ");
      setNames(m);
    }).catch(() => {});
  }, []);

  const workFor = (d: DeferredSale) => work.items.find((t: WorkItem) => t.source_id === d.id) as WorkItem | undefined;
  async function pinWork(t: WorkItem) {
    try {
      await workWrite({ action: "pin", id: t.id, pinned: !t.pinned });
      await loadWork();
    } catch (e) {
      setError(e instanceof Error ? e.message : L("ปักหมุดไม่สำเร็จ", "Pin failed", "置顶失败"));
    }
  }
  function taskActions(d: DeferredSale) {
    const t = workFor(d);
    return t ? (
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-[11px] text-muted truncate flex-1 inline-flex items-center gap-1">
          {t.pinned ? <Pin size={11} className="text-brand" fill="currentColor" /> : null}
          {personName(t.assignee)}
        </span>
        <Button
          size="icon"
          variant="soft"
          className="!h-10 !w-10"
          aria-label={t.pinned ? L("เลิกปักหมุดบิล", "Unpin bill", "取消置顶单据") : L("ปักหมุดบิล", "Pin bill", "置顶单据")}
          onClick={() => void pinWork(t)}
        >
          <Pin size={13} fill={t.pinned ? "currentColor" : "none"} />
        </Button>
        <Button variant="soft" className="!h-10 !px-3 !text-xs" onClick={() => setHandoff(t.id)}>
          <UserRound size={13} />
          {L("ส่งต่อ", "Hand off", "转交")}
        </Button>
      </div>
    ) : null;
  }
  function open(d: DeferredSale) {
    current.current = d;
    setSelected(d);
    setSerials(d.draft.items.map((i: any) => (i.serials ?? []).join("\n")));
    setDelivered(d.delivered);
    setError("");
    setCancelReason("");
  }
  function update(d: DeferredSale) {
    current.current = d;
    setSelected(d);
    setItems((old) => old.map((i) => (i.id === d.id ? d : i)));
  }

  const pending = items.filter((d) => d.state === "pending"),
    received = pending.reduce((s, d) => s + paidTotal(d), 0),
    overdue = pending.filter((d) => Date.now() - Date.parse(d.occurred_at) > 86400000).length;
  useEffect(() => { if (!history) onCount?.(pending.length); }, [pending.length, history, onCount]);

  const info = useMemo(() => new Map(items.map((d) => [d.id, analyse(d)])), [items]);
  const counts = useMemo(() => {
    const c = { overdue: 0, sn: 0, pay: 0, deliver: 0, data: 0 };
    for (const d of pending) {
      const a = info.get(d.id)!;
      if (now - Date.parse(d.occurred_at) > 24 * HOUR) c.overdue++;
      if (!a.snOk) c.sn++;
      if (!a.payOk) c.pay++;
      if (!a.delivered) c.deliver++;
      if (!a.dataOk) c.data++;
    }
    return c;
  }, [pending, info, now]);

  const rows = items
    .filter((d) => (history ? d.state !== "pending" : d.state === "pending"))
    .filter((d) =>
      JSON.stringify([d.id, d.reason, d.draft.customer_name, d.draft.customer_phone, d.draft.items.map((i: any) => [i.sku, i.name, i.serials])])
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
    )
    .filter((d) => {
      if (history || filter === "all") return true;
      const a = info.get(d.id)!;
      return filter === "overdue" ? now - Date.parse(d.occurred_at) > 24 * HOUR
        : filter === "sn" ? !a.snOk
        : filter === "pay" ? !a.payOk
        : filter === "deliver" ? !a.delivered
        : !a.dataOk;
    })
    // รอปิดบิล: ค้างนานสุดขึ้นก่อน (เร่งด่วนที่สุด) · ประวัติ: ล่าสุดก่อน
    .sort((a, b) => (history ? Date.parse(b.created_at) - Date.parse(a.created_at) : Date.parse(a.occurred_at) - Date.parse(b.occurred_at)));

  const parsed = () => serials.map((text) => text.split(/[\n,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean));
  const [posted, setPosted] = useState<Order | null>(null);
  async function action(kind: "update" | "post" | "cancel") {
    const d = current.current;
    if (!d) return;
    setBusy(true);
    setError("");
    try {
      const r = await deferredRequest(kind, d.id, branchId, { version: d.version, serials: parsed(), delivered, reason: cancelReason });
      if (kind === "post") {
        const no = r.result?.order_no;
        if (no) setPosted(postedOrder(d, String(no), parsed()));
        setSelected(null);
        current.current = null;
        await load();
      } else {
        update(r.item);
        if (kind === "cancel") setSelected(null);
      }
      await refreshBranchSnapshot();
    } catch (e) {
      setError(e instanceof Error ? e.message : L("บันทึกไม่สำเร็จ", "Save failed", "保存失败"));
    } finally {
      setBusy(false);
    }
  }

  function checklist(d: DeferredSale): CheckItem[] {
    const a = info.get(d.id) ?? analyse(d);
    const labels = issueLabels();
    return [
      { key: "pay", done: a.payOk, label: a.payOk ? L("รับเงินครบแล้ว", "Fully paid", "已全额收款") : L(`ค้างรับเงิน ${formatTHB(a.due)}`, `Unpaid ${formatTHB(a.due)}`, `未收 ${formatTHB(a.due)}`) },
      ...(a.snNeed > 0
        ? [{ key: "sn", done: a.snOk, label: a.snOk ? L(`SN ครบ ${a.snHave}/${a.snNeed}`, `SN complete ${a.snHave}/${a.snNeed}`, `SN 齐全 ${a.snHave}/${a.snNeed}`) : L(`SN ขาด ${a.snNeed - a.snHave} (มี ${a.snHave}/${a.snNeed})`, `SN missing ${a.snNeed - a.snHave} (${a.snHave}/${a.snNeed})`, `缺 SN ${a.snNeed - a.snHave} (${a.snHave}/${a.snNeed})`) }]
        : []),
      { key: "deliver", done: a.delivered, label: a.delivered ? L("ส่งมอบสินค้าแล้ว", "Goods delivered", "已交付") : L("ยังไม่ยืนยันส่งมอบ", "Delivery not confirmed", "未确认交付") },
      { key: "data", done: a.dataOk, label: a.dataOk ? L("ข้อมูลสินค้า/ราคาครบ", "Product data & price OK", "商品资料与价格齐全") : a.dataCodes.map((c) => labels[c] || c).join(" · ") },
    ];
  }

  const FILTERS: { v: Filter; label: string; n: number; tone?: "danger" | "warn" }[] = [
    { v: "all", label: L("ทั้งหมด", "All", "全部"), n: pending.length },
    { v: "overdue", label: L("ค้างเกิน 24 ชม.", "Over 24h", "超过 24 小时"), n: counts.overdue, tone: "danger" },
    { v: "sn", label: L("ขาด SN", "Missing SN", "缺 SN"), n: counts.sn, tone: "warn" },
    { v: "pay", label: L("ค้างรับเงิน", "Unpaid", "未收款"), n: counts.pay, tone: "warn" },
    { v: "deliver", label: L("ยังไม่ส่งมอบ", "Not delivered", "未交付"), n: counts.deliver, tone: "warn" },
    { v: "data", label: L("ข้อมูลไม่ครบ", "Data issues", "资料不全"), n: counts.data, tone: "warn" },
  ];

  const pendNo = (d: DeferredSale) => `PEND-${d.id.slice(0, 8).toUpperCase()}`;
  const missingOf = (d: DeferredSale) => checklist(d).filter((c) => !c.done).map((c) => c.label);
  const itemsText = (d: DeferredSale) => (d.draft.items ?? []).map((i: any) => `${i.qty}× ${i.name}`).join(", ");
  const whoOf = (d: DeferredSale) => names[d.draft.salesperson_id] || names[d.created_by] || "";
  const sumPaid = rows.reduce((s, d) => s + paidTotal(d), 0), sumTotal = rows.reduce((s, d) => s + Number(d.agreed_total), 0);
  const gridCols: GridCol<DeferredSale>[] = [
    { key: "age", label: L("อายุ", "Age", "时长"), w: 104, type: "number", right: false,
      text: (d) => String(Math.round((now - Date.parse(d.occurred_at)) / 60000)),
      render: (d) => (d.state === "pending" ? <AgeChip ageMs={now - Date.parse(d.occurred_at)} L={L} /> : (
        <Badge tone={d.state === "posted" ? "ok" : "neutral"}>{d.state === "posted" ? L("ปิดบิลแล้ว", "Closed", "已结单") : L("ยกเลิก", "Cancelled", "已取消")}</Badge>
      )) },
    { key: "id", label: L("เลขรายการ", "Ref no.", "编号"), w: 120, text: pendNo, render: (d) => <span className="font-mono text-[12px]">{pendNo(d)}</span> },
    { key: "customer", label: L("ลูกค้า", "Customer", "客户"), w: 140, text: (d) => d.draft.customer_name || L("ลูกค้าทั่วไป", "Walk-in customer", "散客") },
    { key: "items", label: L("สินค้า", "Items", "商品"), w: 220, text: itemsText, render: (d) => <span translate="no">{itemsText(d)}</span> },
    history
      ? { key: "result", label: L("เลขบิลที่ปิด", "Closed bill", "结单单号"), w: 150, text: (d) => d.result?.order_no ?? "", render: (d) => <span className="font-mono text-[12px]">{d.result?.order_no ?? "—"}</span> }
      : { key: "missing", label: L("ขาดอะไร", "Missing", "缺少"), w: 250, text: (d) => missingOf(d).join(" · ") || L("ครบ พร้อมปิด", "Ready", "齐全"),
        render: (d) => <MissingCell missing={missingOf(d)} okLabel={L("ครบ พร้อมปิด", "Ready to close", "可结单")} /> },
    { key: "paid", label: L("รับเงินแล้ว", "Received", "已收"), w: 100, type: "number", right: true, text: (d) => String(paidTotal(d)),
      render: (d) => <span className={paidTotal(d) === Number(d.agreed_total) ? "text-ok" : "text-warn"}>{formatTHB(paidTotal(d), false)}</span>, total: formatTHB(sumPaid, false) },
    { key: "total", label: L("ยอด", "Total", "金额"), w: 100, type: "number", right: true, text: (d) => String(Number(d.agreed_total)),
      render: (d) => <b>{formatTHB(Number(d.agreed_total), false)}</b>, total: formatTHB(sumTotal, false) },
    { key: "who", label: L("ผู้ขาย/ผู้บันทึก", "Seller", "销售"), w: 110, text: whoOf },
    { key: "task", label: L("ผู้รับงาน", "Assignee", "负责人"), w: 120, text: (d) => { const t = workFor(d); return t ? `${t.pinned ? "📌 " : ""}${personName(t.assignee)}` : ""; } },
    { key: "sold", label: L("ขายจริงเมื่อ", "Sold at", "实际销售"), w: 130, type: "date", text: (d) => d.occurred_at.slice(0, 16).replace("T", " "),
      render: (d) => <span className="text-muted">{new Date(d.occurred_at).toLocaleString("th-TH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span> },
    { key: "reason", label: L("เหตุผล", "Reason", "原因"), w: 200, text: (d) => d.reason ?? "" },
  ];
  const rowActions = (d: DeferredSale): CtxItem[] => {
    const t = workFor(d);
    return [
      { header: `${pendNo(d)} · ${d.draft.customer_name || L("ลูกค้าทั่วไป", "Walk-in customer", "散客")}` },
      { label: d.state === "pending" ? L("ปิดบิลต่อ", "Continue closing", "继续结单") : L("ดูรายละเอียด", "View details", "查看详情"), icon: <ArrowRight size={13} />, hint: L("ดับเบิลคลิก", "double-click", "双击"), onClick: () => open(d) },
      { label: L("คัดลอกเลขรายการ", "Copy ref no.", "复制编号"), icon: <Copy size={13} />, onClick: () => void copyText(pendNo(d)) },
      ...(t ? (["sep",
        { label: t.pinned ? L("เลิกปักหมุดบิล", "Unpin bill", "取消置顶单据") : L("ปักหมุดบิล", "Pin bill", "置顶单据"), icon: <Pin size={13} />, onClick: () => void pinWork(t) },
        { label: L("ส่งต่อ", "Hand off", "转交"), icon: <UserRound size={13} />, onClick: () => setHandoff(t.id) },
      ] as CtxItem[]) : []),
    ];
  };

  return (
    <div className="space-y-3">
      {/* แถบสรุปแถวเดียว — ช่อง "ค้างเกิน 24 ชม." กดเพื่อกรองได้ */}
      <div data-guide="ops-def-kpis" className="grid grid-cols-3 gap-2">
        <div className="card px-3 py-2 flex items-center gap-2.5 min-w-0">
          <span className="hidden sm:grid w-8 h-8 rounded-lg bg-lavender/25 place-items-center shrink-0"><Hourglass size={15} /></span>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
            <p className="text-[11px] text-muted truncate">{L("รอปิดบิล", "Awaiting close", "待结单")}</p>
            <p className="text-lg font-semibold tnum leading-tight">{pending.length}</p>
          </div>
        </div>
        <div className="card px-3 py-2 flex items-center gap-2.5 min-w-0">
          <span className="hidden sm:grid w-8 h-8 rounded-lg bg-mint/50 place-items-center shrink-0"><Wallet size={15} /></span>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
            <p className="text-[11px] text-muted truncate">{L("รับเงินแล้ว รอลงบิล", "Paid, not yet billed", "已收款 待入单")}</p>
            <p className="text-lg font-semibold tnum leading-tight truncate">{formatTHB(received, false)}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setHistory(false); setFilter(filter === "overdue" ? "all" : "overdue"); }}
          className={clsx(
            "card px-3 py-2 flex items-center gap-2.5 min-w-0 text-left transition-colors",
            overdue ? "!border-danger/40 hover:!border-danger" : "",
            filter === "overdue" && !history ? "ring-2 ring-danger/40" : "",
          )}
        >
          <span className={clsx("hidden sm:grid w-8 h-8 rounded-lg place-items-center shrink-0", overdue ? "bg-danger/12 text-danger" : "bg-surface2 text-muted")}><AlertTriangle size={15} /></span>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
            <p className="text-[11px] text-muted truncate">{L("ค้างเกิน 24 ชั่วโมง", "Over 24 hours", "超过 24 小时")}</p>
            <p className={clsx("text-lg font-semibold tnum leading-tight", overdue ? "text-danger" : "")}>{overdue}</p>
          </div>
        </button>
      </div>

      {error && !selected ? <p role="alert" className="text-danger text-sm">{error}</p> : null}
      {truncated ? (
        <p className="text-xs text-warn">
          {L("ข้อมูลมีจำนวนมากและยังอ่านไม่ครบ กรุณาตรวจรายการเพิ่มเติมก่อนใช้ยอดสรุป", "Too many records, not all loaded. Check more items before relying on the totals.", "数据量大且未完全读取，使用汇总前请检查更多项目")}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-1.5">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton rounded-lg h-10" />)}
        </div>
      ) : (
        <PosGrid<DeferredSale>
          id={history ? "holds-deferred-history" : "holds-deferred"}
          rows={rows}
          rowKey={(d) => d.id}
          cols={gridCols}
          openKey="id"
          firstGuide="ops-def-card"
          onOpen={open}
          actions={rowActions}
          defaultHidden={["task", "sold", "reason"]}
          primary={{
            label: L("ทำต่อ", "Next step", "下一步"), w: 136,
            render: (d) => (
              <Button variant={d.state === "pending" ? "primary" : "soft"} className="!h-10 w-full !px-2 !text-xs" onClick={() => open(d)}>
                {d.state === "pending" ? L("ปิดบิลต่อ", "Continue closing", "继续结单") : L("ดูรายละเอียด", "View details", "查看详情")}
                <ArrowRight size={13} />
              </Button>
            ),
          }}
          toolbar={
            <div data-guide="ops-def-tools" className="flex flex-wrap items-center gap-1.5 min-w-0 basis-full lg:basis-0 lg:flex-1">
              <div className="relative w-full sm:w-56">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <Input
                  className="!h-10 !text-[13px] pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={L("ค้นหา SKU ลูกค้า เหตุผล หรือเลขรายการ", "Search SKU, customer, reason or ID", "搜索 SKU、客户、原因或编号")}
                />
              </div>
              {!history ? FILTERS.map((f) => (
                <FilterChip key={f.v} active={filter === f.v} onClick={() => setFilter(f.v)} count={f.n} tone={f.tone}>{f.label}</FilterChip>
              )) : null}
              <Button variant={history ? "primary" : "soft"} className="!h-10 !px-3 !text-xs" onClick={() => setHistory(!history)}>
                <History size={14} />
                {history ? L("กลับไปรายการรอปิดบิล", "Back to pending list", "返回待结单列表") : L("ดูประวัติที่ปิดแล้ว", "View closed history", "查看已结历史")}
              </Button>
              <Button variant="soft" className="!h-10 !w-10 !px-0" onClick={() => void load()} aria-label={L("โหลดใหม่", "Reload", "重新加载")} title={`${L("โหลดใหม่", "Reload", "重新加载")}${lastLoad ? ` · ${relTime(new Date(lastLoad).toISOString(), now, L)}` : ""}`}>
                <RefreshCw size={14} />
              </Button>
            </div>
          }
          exportName={history ? "deferred-sales-history" : "deferred-sales-pending"}
          exportTitle={history ? L("ขายก่อน · ประวัติที่ปิดแล้ว", "Sell now · closed history", "先售 · 已结历史") : L("ขายก่อน · รอปิดบิล", "Sell now · close later", "先售 · 待结单")}
          share
          empty={!items.length || (!history && !pending.length)
            ? L("ไม่มีรายการในมุมมองนี้ — สร้างจากหน้าขาย โดยเลือกโหมดขายก่อน รอเติมข้อมูล", "No items in this view — create from the sell screen using \"Sell now, complete later\" mode", "此视图中没有项目 — 在销售页面选择“先售后补资料”模式创建")
            : L("ไม่มีรายการตรงตัวกรองนี้", "Nothing matches this filter", "没有符合此筛选的项目")}
        />
      )}
      <details className="group rounded-xl border border-line/60 bg-surface/60 px-3 py-2">
        <summary className="cursor-pointer list-none flex items-center gap-1.5 text-xs text-muted min-h-[28px]">
          <Info size={13} /> {L("รายการนี้คืออะไร · เก็บที่ไหน · ตัดสต๊อกเมื่อไร", "What is this · where it's stored · when stock is deducted", "这是什么 · 存在哪里 · 何时扣库存")}
        </summary>
        <p className="text-xs text-muted leading-relaxed mt-1.5">
          {L("บันทึกบนเซิร์ฟเวอร์ ใช้ต่อจากเครื่องอื่นในสาขาได้ ยอดรับเงินส่วนนี้ยังแยกจากบิลขายที่ปิดแล้ว สต๊อกขายถูกกันจำนวนในรายการที่มีสต๊อก ส่วน On Hand จะตัดเมื่อปิดบิลสำเร็จ", "Saved on the server; continue from any device in this branch. These payments are kept separate from closed bills. Sellable stock is reserved for stocked items; On Hand is deducted when the bill closes.", "保存在服务器，可在本门店其他设备继续。此部分收款与已结单据分开。有库存的项目会预留可售库存，On Hand 在结单成功后扣减。")}
        </p>
      </details>

      <Drawer
        width="md"
        footer={
          selected?.state === "pending" ? (
            <div className="flex w-full items-center justify-end gap-2">
              <Button variant="soft" className="!h-10" disabled={busy} onClick={() => void action("update")}>
                {L("บันทึกข้อมูล", "Save", "保存资料")}
              </Button>
              <Button
                data-guide="ops-def-close"
                variant="primary"
                className="!h-10"
                loading={busy}
                disabled={busy || !delivered || paidTotal(selected) !== Number(selected.agreed_total)}
                onClick={() => void action("post")}
              >
                <CheckCircle2 size={14} />
                {L("ตรวจและปิดบิล", "Verify & close bill", "核对并结单")}
              </Button>
            </div>
          ) : undefined
        }
        open={!!selected && !pay && !handoff}
        onClose={() => {
          setSelected(null);
          current.current = null;
        }}
        title={selected ? `PEND-${selected.id.slice(0, 8).toUpperCase()}` : L("รายละเอียด", "Details", "详情")}
        badge={selected && selected.state === "pending" ? <AgeChip ageMs={now - Date.parse(selected.occurred_at)} L={L} /> : null}
      >
        {selected ? (
          <div className="p-5 space-y-4">
            {error ? <p role="alert" className="text-danger text-sm rounded-xl bg-danger/5 p-3">{error}</p> : null}
            {selected.state === "pending" ? <MissingChecklist items={checklist(selected)} L={L} /> : null}
            <div data-guide="ops-def-summary" className="rounded-2xl bg-surface2/65 p-3.5 space-y-1.5 text-[11px] leading-relaxed">
              <p>{L("ขายจริง", "Sold", "实际销售")}: {new Date(selected.occurred_at).toLocaleString("th-TH")}</p>
              <p>{L("บันทึกเข้าระบบ", "Recorded", "录入系统")}: {new Date(selected.created_at).toLocaleString("th-TH")}</p>
              <p>{L("เหตุผล", "Reason", "原因")}: {selected.reason}</p>
              <p>
                {L("สถานะส่งมอบ", "Delivery", "交付状态")}:{" "}
                {selected.delivered ? L("ส่งมอบแล้ว", "Delivered", "已交付") : L("ยังไม่ยืนยันส่งมอบ", "Delivery not confirmed", "尚未确认交付")}
              </p>
              <p>
                {L("ยอดขาย", "Sale total", "销售额")} {formatTHB(Number(selected.agreed_total))} · {L("รับแล้ว", "Received", "已收")} {formatTHB(paidTotal(selected))}
              </p>
            </div>
            <div data-guide="ops-def-task" className="rounded-xl border border-line/60 p-2.5">
              {taskActions(selected) || <p className="work-caption">{L("รายการนี้ยังไม่มีงานที่คุณมีสิทธิ์จัดการ", "No task here that you can manage", "此项目暂无您有权处理的任务")}</p>}
            </div>
            <div className="flex flex-wrap gap-1">
              {[...new Set(selected.issues.map((i) => i.code))].map((code) => (
                <Badge key={code} tone="warn">{issueLabels()[code] || code}</Badge>
              ))}
            </div>
            {selected.draft.items.map((i: any, index: number) => {
              const have = (serials[index] ?? "").split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).length;
              return (
                <div data-guide="ops-def-items" key={index} className="rounded-xl border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium" translate="no">{i.name}</p>
                    {i.track_serial ? (
                      <Badge tone={have >= i.qty ? "ok" : "warn"}>SN {Math.min(have, i.qty)}/{i.qty}</Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted">
                    <span translate="no">{i.sku}</span> · {i.qty} {L("ชิ้น", "pcs", "件")} × {formatTHB(i.unit_price)}
                  </p>
                  <label className="block text-xs mt-3">
                    {L("SN ที่ส่งมอบจริง · หนึ่งเลขต่อบรรทัด", "Delivered SN · one per line", "实际交付 SN · 每行一个")}
                    <textarea
                      rows={Math.min(Math.max(i.qty, 2), 4)}
                      disabled={selected.state !== "pending"}
                      value={serials[index] ?? ""}
                      onChange={(e) => setSerials((old) => old.map((s, n) => (n === index ? e.target.value : s)))}
                      className="w-full mt-1 rounded-lg border border-line bg-surface2 p-2 text-xs font-mono"
                    />
                  </label>
                </div>
              );
            })}
            {selected.payments.length ? (
              <div className="rounded-xl border border-line p-3 space-y-2">
                <p className="text-sm font-medium">{L("รับชำระที่บันทึกแล้ว", "Recorded payments", "已记录收款")}</p>
                {selected.payments.map((p, index) => (
                  <p key={index} className="text-xs break-all">{p.method} · {formatTHB(p.amount)} · {p.reference_no}</p>
                ))}
                <p className="text-xs text-muted">{L("เก็บเลขอ้างอิงเดิม ห้ามรับเงินซ้ำ", "Original references kept — do not collect twice", "保留原参考号，禁止重复收款")}</p>
              </div>
            ) : null}
            {selected.state === "pending" ? (
              <>
                <label data-guide="ops-def-delivered" className="flex items-center gap-2.5 text-sm min-h-[40px] rounded-xl border border-line px-3">
                  <input type="checkbox" className="w-5 h-5" checked={delivered} disabled={selected.delivered} onChange={(e) => setDelivered(e.target.checked)} />
                  {L("ยืนยันว่าส่งมอบสินค้าแล้ว", "Confirm goods delivered", "确认已交付商品")}
                </label>
                <div data-guide="ops-def-pay" className="flex flex-wrap gap-2">
                  {paidTotal(selected) < Number(selected.agreed_total) ? (
                    <Button variant="soft" className="!h-10" disabled={busy} onClick={() => setPay(true)}>
                      {L("รับชำระเพิ่ม", "Take more payment", "追加收款")}
                    </Button>
                  ) : (
                    <Badge tone="ok">{L("รับชำระครบแล้ว", "Fully paid", "已全额收款")}</Badge>
                  )}
                </div>
                <p className="text-xs text-muted">
                  {L("ต้องเปิดใช้งานสินค้า ตรวจราคา สต๊อก และ SN ก่อนปิดบิล การปิดบิลไม่เรียกเก็บเงินใหม่ และเก็บวันขายจริงแยกจากวันที่ปิดบิล", "Products must be active and price, stock and SN verified before closing. Closing does not charge again, and the actual sale date is kept separate from the close date.", "结单前需启用商品并核对价格、库存和 SN。结单不会重新收款，实际销售日期与结单日期分开保存。")}
                </p>
                {!selected.delivered && !selected.payments.length ? (
                  <div className="pt-3 border-t border-line space-y-2">
                    <Input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder={L("เหตุผลยกเลิก (ยังไม่รับเงินและยังไม่ส่งของ)", "Cancel reason (not paid, not delivered)", "取消原因（未收款且未发货）")}
                    />
                    <Button variant="ghost" className="!h-10" disabled={busy || cancelReason.trim().length < 3} onClick={() => void action("cancel")}>
                      {L("ยกเลิกรายการ", "Cancel item", "取消项目")}
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-sm">
                {selected.state === "posted" ? L("ปิดบิลสำเร็จแล้ว", "Bill closed", "已成功结单") : L("ยกเลิกรายการแล้ว", "Item cancelled", "项目已取消")} · {selected.result?.order_no ?? ""}
              </p>
            )}
          </div>
        ) : null}
      </Drawer>
      <PostedReceipt order={posted} onClose={() => setPosted(null)} />
      <WorkTaskDialog
        open={!!handoff}
        id={handoff ?? undefined}
        branchId={branchId}
        branches={work.branches}
        onClose={() => setHandoff(null)}
        onSaved={() => void loadWork()}
      />
      <PaymentModal
        open={pay && !!selected}
        title={L("บันทึกเงินรับของรายการรอปิดบิล", "Record payment for pending bill", "记录待结单收款")}
        confirmLabel={L("เก็บเงินรับไว้กับรายการ", "Keep payment with item", "将收款保存到项目")}
        onClose={() => setPay(false)}
        checkoutId={selected?.id}
        grandTotal={Number(selected?.agreed_total ?? 0)}
        restoredPayments={selected?.payments}
        onRecordPayment={async (payment) => {
          const d = current.current;
          if (!d) throw Error(L("ไม่พบรายการ", "Item not found", "未找到项目"));
          const r = await deferredRequest("record", d.id, branchId, { version: d.version, payment });
          update(r.item);
        }}
        onConfirm={() => {
          setPay(false);
          void load();
        }}
      />
    </div>
  );
}
