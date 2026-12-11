"use client";
// ตัวช่วยนับแบบ "มีรายการให้ตรวจ" (guided count · 0162) — ใช้ใน <CountLive/> (/pos/count)
//   · useCountGuide   โหลด /api/pos/count?id=&guide=1 (ยอดที่ควรมีตอนนี้ + ที่มาของตัวเลข + ความเคลื่อนไหวระหว่างนับ + SN ที่ควรเจอ)
//                     รีเฟรชทุก 30 วิ ระหว่างนับ (Cut-off: ขาย/รับ/โอนระหว่างนับ ปรับ "ควรมี" ให้เอง)
//   · ExpectedCell    ช่อง "ควรมี" + บรรทัดย่อย "ขายไประหว่างนับ n" / ถูกจอง / กำลังมา / ข้อมูลไม่ตรงสมุด
//   · ProvenanceDrawer "ที่มาของตัวเลข": รอบนับล่าสุด → ความเคลื่อนไหวแยกประเภท → ยอดในสมุด เทียบยอดระบบ + รายการบิล/ใบโอน (กดดูที่มาบิล)
//   · SnChecklist     รายการ SN ที่ควรเจอ: ✓ เจอแล้ว / ยังไม่เจอ / ไม่อยู่ในรายการ (ระบบว่าอยู่ที่ไหน) / ออกไประหว่างนับ / กำลังมา
//   · CountModePicker เลือกโหมดการนับ: มีรายการให้ตรวจ (guided) | ไม่เห็นยอด (blind) — ใช้ทั้งเปิดรอบเองและตั้งตารางนับ
//   Blind ระหว่างนับ: เซิร์ฟเวอร์ไม่ส่งข้อมูลเหล่านี้เลย ({ hidden: true }) — หลังส่งตรวจจึงเห็นเพื่อตรวจทาน
import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, History, AlertTriangle, CheckCircle2, Truck, Lock, CircleDashed, MapPin } from "lucide-react";
import { Drawer, Skeleton } from "@/components/ui";
import { OrderTraceButton } from "@/components/order-trace";

export type GuideLine = {
  product_id: string; on_hand: number; reserved: number; held: number; quarantine: number; ledger_total: number;
  anchor: { at: string; count_no: string; qty: number | null; ledger: number } | null;
  since_anchor: Record<string, number>; since_open: Record<string, number>; n_open: number;
  incoming: number; incoming_docs: string[];
  sns_now: { sn: string; st: string }[] | null; sns_left: { sn: string; st: string | null; order_no: string | null; branch: string | null; at: string | null }[] | null;
  sns_new: string[] | null; sns_incoming: { sn: string; doc: string }[] | null;
};
export type Guide = { hidden?: boolean; now?: string; opened_at?: string; lines?: GuideLine[] };
type LFn = (th: string, en: string, zh: string) => string;
const num = (v: unknown) => Number(v ?? 0) || 0;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("th-TH", { maximumFractionDigits: 3 }));

/** everyMs: รอบใหญ่ (หลายพันรายการ) ควรรีเฟรชห่างขึ้น — ผู้เรียกกำหนด */
export function useCountGuide(sessionId: string, enabled: boolean, live: boolean, everyMs = 30000) {
  const [map, setMap] = useState<Record<string, GuideLine> | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const busy = useRef(false);
  const load = useCallback(async () => {
    if (!enabled || busy.current) return;
    busy.current = true;
    try {
      const r = await fetch(`/api/pos/count?id=${sessionId}&guide=1`, { cache: "no-store" });
      const j = (await r.json()) as Guide & { error?: string };
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      if (j.hidden) { setMap(null); return; }
      const m: Record<string, GuideLine> = {};
      for (const l of j.lines ?? []) m[l.product_id] = { ...l, on_hand: num(l.on_hand), reserved: num(l.reserved), held: num(l.held), quarantine: num(l.quarantine), ledger_total: num(l.ledger_total), incoming: num(l.incoming) };
      setMap(m); setAt(j.now ?? null); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { busy.current = false; }
  }, [sessionId, enabled]);
  useEffect(() => {
    if (!enabled) { setMap(null); return; }
    void load();
    if (!live) return;
    const t = setInterval(() => { if (!document.hidden) void load(); }, everyMs);
    return () => clearInterval(t);
  }, [enabled, live, load, everyMs]);
  return { map, at, err, reload: load };
}

export const MOVE_LABEL = (L: LFn): Record<string, string> => ({
  sale: L("ขาย", "Sold", "销售"), return: L("รับคืน", "Returned", "退货"), exchange_in: L("เปลี่ยน (รับเข้า)", "Exchange in", "换货入"), exchange_out: L("เปลี่ยน (ออก)", "Exchange out", "换货出"),
  receive: L("รับเข้า", "Received", "收货"), transfer_out: L("โอนออก", "Transferred out", "调出"), transfer_in: L("โอนเข้า", "Transferred in", "调入"),
  count_adjust: L("ปรับจากการนับ", "Count adjustment", "盘点调整"), damage: L("ชำรุด/ตัดจำหน่าย", "Damaged", "损坏"), claim_out: L("ส่งเคลม", "Claim out", "送修"),
  claim_in: L("รับเคลมกลับ", "Claim in", "返修"), manual_adjust: L("ปรับยอด", "Manual adjust", "手动调整"), opening: L("ยอดยกมา", "Opening", "期初"),
});

/** ยอดที่ "ควรมี" ของบรรทัด — นับแล้ว (บันทึก) = ยอดระบบ ณ วินาทีที่นับ (Cut-off) · ยังไม่นับ = ยอดสด ณ ตอนนี้ */
export function expectedOf(l: { count1: number | null; count2: number | null; sys1: number | null; sys2: number | null }, g: GuideLine | undefined, round2: boolean): { qty: number; basis: "at_count" | "live" } | null {
  const counted = round2 ? l.count2 : l.count1, sys = round2 ? l.sys2 : l.sys1;
  if (counted !== null && counted !== undefined && sys !== null && sys !== undefined) return { qty: num(sys), basis: "at_count" };
  if (!g) return null;
  return { qty: g.on_hand, basis: "live" };
}

/** ช่อง "ควรมี": ตัวเลขใหญ่ + เหตุผลสั้น ๆ */
export type Expected = { qty: number; basis: "at_count" | "live" | "sn" };
export function ExpectedCell({ exp, g, L, onWhy, compact }: { exp: Expected | null; g?: GuideLine; L: LFn; onWhy?: () => void; compact?: boolean }) {
  if (!exp) return <span className="text-muted/60 text-xs">—</span>;
  const sold = -num(g?.since_open?.sale);
  const otherOpen = g ? Object.entries(g.since_open ?? {}).filter(([k, v]) => k !== "sale" && num(v) !== 0) : [];
  const ledgerOff = g ? Math.abs(g.ledger_total - g.on_hand) > 0.0005 : false;
  const snOff = g?.sns_now ? g.sns_now.length !== g.on_hand : false;
  const net = otherOpen.reduce((s, [, v]) => s + num(v), 0);
  return (
    <span className={`flex flex-col ${compact ? "items-start" : "items-end"} leading-tight`}>
      <button type="button" onClick={onWhy} disabled={!onWhy} title={L("ดูที่มาของตัวเลข", "Where does this number come from?", "查看数字来源")}
        className={`tnum font-semibold text-[13px] inline-flex items-center gap-1 ${onWhy ? "hover:text-brand underline decoration-dotted underline-offset-2" : ""} ${ledgerOff || snOff ? "text-warn" : ""}`}>
        {fmt(exp.qty)}{ledgerOff || snOff ? <AlertTriangle size={11} /> : null}
      </button>
      {exp.basis === "at_count" ? <span className="text-[10px] text-muted">{L("ยอด ณ ตอนนับ", "at count time", "盘点时")}</span> : null}
      {exp.basis === "sn" ? <span className="text-[10px] text-muted">{L("ตามรายการ SN", "by SN list", "按 SN 清单")}{g && g.on_hand !== exp.qty ? L(` · ยอดสต๊อก ${fmt(g.on_hand)}`, ` · stock qty ${fmt(g.on_hand)}`, ` · 库存数 ${fmt(g.on_hand)}`) : ""}</span> : null}
      {sold > 0 ? <span className="text-[10px] text-info">{L(`ขายไประหว่างนับ ${fmt(sold)}`, `${fmt(sold)} sold during count`, `盘点期间售出 ${fmt(sold)}`)}</span> : null}
      {net !== 0 ? <span className="text-[10px] text-info">{L(`เข้า/ออกระหว่างนับ ${net > 0 ? "+" : ""}${fmt(net)}`, `${net > 0 ? "+" : ""}${fmt(net)} moved during count`, `盘点期间变动 ${net > 0 ? "+" : ""}${fmt(net)}`)}</span> : null}
      {g && g.reserved + g.held > 0 ? <span className="text-[10px] text-muted">{L(`ถูกจอง ${fmt(g.reserved + g.held)} (ยังอยู่ในร้าน)`, `${fmt(g.reserved + g.held)} reserved (still here)`, `已预留 ${fmt(g.reserved + g.held)}（仍在店）`)}</span> : null}
      {g && g.quarantine > 0 ? <span className="text-[10px] text-muted">{L(`พักตรวจ ${fmt(g.quarantine)} (นับรวม)`, `${fmt(g.quarantine)} quarantined (count them)`, `待检 ${fmt(g.quarantine)}（计入）`)}</span> : null}
      {g && g.incoming > 0 ? <span className="text-[10px] text-teal-600 dark:text-teal-400">{L(`กำลังมา ${fmt(g.incoming)} (ไม่นับ)`, `${fmt(g.incoming)} incoming (don't count)`, `在途 ${fmt(g.incoming)}（不计）`)}</span> : null}
      {snOff ? <span className="text-[10px] text-warn">{L(`SN ในระบบ ${g!.sns_now!.length} ≠ ยอด ${fmt(g!.on_hand)}`, `${g!.sns_now!.length} SN on file ≠ qty ${fmt(g!.on_hand)}`, `SN ${g!.sns_now!.length} ≠ 数量 ${fmt(g!.on_hand)}`)}</span> : null}
    </span>
  );
}

type Move = { id: string; type: string; qty_delta: number; qty_after: number | null; ref_table: string | null; ref_no: string | null; employee_id: string | null; note: string | null; occurred_at: string };

/** ที่มาของตัวเลข — อ้างอิงสมุดสต๊อก (ledger) ให้กระทบกับยอดระบบได้ */
export function ProvenanceDrawer({ sessionId, line, g, central, openedAt, L, onClose }: {
  sessionId: string; line: { product_id: string; sku: string; name: string; track_serial: boolean } | null; g?: GuideLine; central?: number | null; openedAt?: string; L: LFn; onClose: () => void;
}) {
  const [moves, setMoves] = useState<Move[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [trunc, setTrunc] = useState(false);
  const [err, setErr] = useState("");
  const pid = line?.product_id ?? null;
  useEffect(() => {
    setMoves(null); setErr("");
    if (!pid) return;
    let off = false;
    fetch(`/api/pos/count?id=${sessionId}&trace=${pid}`, { cache: "no-store" }).then(async (r) => {
      const j = await r.json();
      if (off) return;
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      if (j.hidden) { setErr(L("รอบนี้เป็นแบบไม่เห็นยอด — ดูได้หลังส่งตรวจ", "Blind count — available after submission", "盲盘 — 提交后可查看")); return; }
      setMoves(j.moves ?? []); setNames(j.names ?? {}); setTrunc(!!j.truncated);
    }).catch((e) => { if (!off) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { off = true; };
  }, [sessionId, pid]); // eslint-disable-line react-hooks/exhaustive-deps
  const ML = MOVE_LABEL(L);
  const dt = (s: string) => new Date(s).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const start = g?.anchor ? num(g.anchor.ledger) : 0;
  const parts = Object.entries(g?.since_anchor ?? {}).filter(([, v]) => num(v) !== 0).sort((a, b) => Math.abs(num(b[1])) - Math.abs(num(a[1])));
  const ledgerOff = g ? Math.abs(g.ledger_total - g.on_hand) > 0.0005 : false;
  const row = "flex items-center justify-between gap-3 px-3 py-2 text-[13px]";
  return (
    <Drawer open={!!line} onClose={onClose} width="md" title={<span className="inline-flex items-center gap-2"><History size={16} />{L("ที่มาของตัวเลข", "Where the number comes from", "数字来源")}</span>} subtitle={line ? `${line.sku} · ${line.name}` : undefined}>
      <div className="p-5 space-y-4">
        {!g ? <Skeleton className="h-32" /> : <>
          <div className="rounded-2xl border border-line divide-y divide-line overflow-hidden">
            <div className={row}>
              <span className="text-muted">{g.anchor ? L(`ยอดหลังนับครั้งล่าสุด (${g.anchor.count_no} · ${dt(g.anchor.at)})`, `After last count (${g.anchor.count_no} · ${dt(g.anchor.at)})`, `上次盘点后（${g.anchor.count_no} · ${dt(g.anchor.at)}）`) : L("ยังไม่เคยนับ — เริ่มจาก 0", "Never counted — starts at 0", "从未盘点 — 从 0 开始")}</span>
              <b className="tnum">{fmt(start)}</b>
            </div>
            {g.anchor && g.anchor.qty !== null && Math.abs(num(g.anchor.qty) - start) > 0.0005 ? (
              <p className="px-3 py-1.5 text-[11.5px] text-muted bg-surface2/50">{L(`ครั้งนั้นนับได้ ${fmt(num(g.anchor.qty))} แต่ยอดในสมุดหลังอนุมัติ = ${fmt(start)} (สาขาผูกคลังกลาง/รายการที่ไม่ปรับยอด)`, `Counted ${fmt(num(g.anchor.qty))} then, ledger after approval = ${fmt(start)} (central-warehouse branch / not posted)`, `当时盘点 ${fmt(num(g.anchor.qty))}，审批后账面 ${fmt(start)}`)}</p>
            ) : null}
            {parts.length ? parts.map(([k, v]) => (
              <div key={k} className={row}><span>{num(v) > 0 ? "+" : "−"} {ML[k] ?? k}</span><span className={`tnum font-medium ${num(v) < 0 ? "text-danger" : "text-ok"}`}>{num(v) > 0 ? "+" : ""}{fmt(num(v))}</span></div>
            )) : <p className="px-3 py-2 text-[12px] text-muted">{L("ไม่มีความเคลื่อนไหวหลังจากนั้น", "No movements since", "此后无变动")}</p>}
            <div className={`${row} bg-surface2/60`}><span className="font-medium">{L("= ยอดตามสมุดสต๊อก", "= Ledger balance", "= 账面余额")}</span><b className="tnum">{fmt(g.ledger_total)}</b></div>
            <div className={row}><span className="font-medium">{L("ยอดในระบบตอนนี้ (ควรมี)", "System qty now (expected)", "当前系统数（应有）")}</span><b className={`tnum ${ledgerOff ? "text-warn" : "text-ok"}`}>{fmt(g.on_hand)}</b></div>
            {typeof central === "number" ? <div className={row}><span className="text-muted">{L("คลังกลาง OneWarehouse/JST", "Central warehouse (OW/JST)", "中央仓")}</span><b className={`tnum ${central !== g.on_hand ? "text-warn" : ""}`}>{fmt(central)}</b></div> : null}
          </div>
          {ledgerOff ? (
            <p role="alert" className="rounded-xl border border-warn/40 bg-warn/8 px-3 py-2 text-[12.5px] text-warn flex items-start gap-1.5"><AlertTriangle size={14} className="shrink-0 mt-0.5" />
              {L(`ยอดในสมุด (${fmt(g.ledger_total)}) ไม่เท่ายอดระบบ (${fmt(g.on_hand)}) — มีการแก้ยอดนอกสมุด แจ้งหัวหน้า/ฝ่ายระบบตรวจ · ใช้ยอดระบบเป็น “ควรมี”`, `Ledger (${fmt(g.ledger_total)}) ≠ system qty (${fmt(g.on_hand)}) — something changed stock outside the ledger; report it. “Expected” uses the system qty.`, `账面 ${fmt(g.ledger_total)} ≠ 系统 ${fmt(g.on_hand)} — 请上报`)}</p>
          ) : <p className="text-[11.5px] text-ok flex items-center gap-1"><CheckCircle2 size={13} />{L("สมุดสต๊อกกระทบกับยอดระบบตรงกัน", "Ledger reconciles with the system qty", "账面与系统一致")}</p>}
          <div className="grid grid-cols-3 gap-2 text-center text-[11.5px]">
            <div className="rounded-xl bg-surface2/60 p-2"><p className="text-muted">{L("ถูกจอง/กันไว้", "Reserved/held", "预留")}</p><b className="tnum text-sm">{fmt(g.reserved + g.held)}</b></div>
            <div className="rounded-xl bg-surface2/60 p-2"><p className="text-muted">{L("พักตรวจ", "Quarantine", "待检")}</p><b className="tnum text-sm">{fmt(g.quarantine)}</b></div>
            <div className="rounded-xl bg-surface2/60 p-2"><p className="text-muted">{L("กำลังมา", "Incoming", "在途")}</p><b className="tnum text-sm">{fmt(g.incoming)}</b></div>
          </div>
          <p className="text-[11px] text-muted leading-relaxed">{L("ถูกจอง/กันไว้/พักตรวจ = ยังอยู่ในร้าน ต้องนับรวม · กำลังมา = ยังไม่ถึง ไม่ต้องนับ", "Reserved/held/quarantined units are still in the store — count them. Incoming hasn't arrived — don't count it.", "预留/待检仍在店内需计入；在途不计")}{g.incoming_docs?.length ? ` · ${g.incoming_docs.join(", ")}` : ""}</p>
        </>}
        <div>
          <p className="text-sm font-semibold mb-2">{L("รายการเคลื่อนไหว", "Movements", "变动明细")}{openedAt ? <span className="text-[11px] font-normal text-muted"> · {L("แถบฟ้า = ระหว่างรอบนับนี้", "blue = during this count", "蓝色 = 本次盘点期间")}</span> : null}</p>
          {err ? <p className="text-[12px] text-danger">{err}</p> : moves === null ? <Skeleton className="h-24" /> : moves.length ? (
            <div className="rounded-2xl border border-line divide-y divide-line overflow-hidden">
              {moves.map((m) => {
                const during = !!openedAt && m.occurred_at >= openedAt;
                return (
                  <div key={m.id} className={`px-3 py-2 flex items-center gap-2 text-[12.5px] ${during ? "bg-info/[0.07]" : ""}`}>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{ML[m.type] ?? m.type}</span>
                      <span className="block text-[11px] text-muted truncate">{dt(m.occurred_at)}{m.employee_id && names[m.employee_id] ? ` · ${names[m.employee_id]}` : ""}{m.ref_no ? ` · ${m.ref_no}` : ""}</span>
                    </span>
                    {m.ref_table === "orders" && m.ref_no ? <OrderTraceButton orderNo={m.ref_no} label={L("บิล", "Bill", "账单")} className="h-7 px-2 rounded-lg border border-line text-[11px] inline-flex items-center gap-1 hover:border-brand/50" /> : null}
                    <span className={`tnum font-semibold w-14 text-right ${num(m.qty_delta) < 0 ? "text-danger" : "text-ok"}`}>{num(m.qty_delta) > 0 ? "+" : ""}{fmt(num(m.qty_delta))}</span>
                    <span className="tnum text-muted w-12 text-right text-[11px]">{m.qty_after !== null ? `= ${fmt(num(m.qty_after))}` : ""}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-[12px] text-muted">{L("ไม่มีรายการ", "None", "无")}</p>}
          {trunc ? <p className="text-[11px] text-muted mt-1">{L("แสดง 200 รายการล่าสุด", "Showing latest 200", "显示最近 200 条")}</p> : null}
        </div>
      </div>
    </Drawer>
  );
}

export type SnLookup = { sn: string; found: boolean; hits: { status: string; branch: string | null; here: boolean; sku: string | null; product: string | null; product_id: string; order_no: string | null }[] };
export async function lookupSns(sessionId: string, sns: string[]): Promise<Record<string, SnLookup>> {
  if (!sns.length) return {};
  try {
    const r = await fetch(`/api/pos/count?id=${sessionId}&sn=${encodeURIComponent(sns.slice(0, 50).join(","))}`, { cache: "no-store" });
    const j = await r.json();
    if (!r.ok || j.hidden) return {};
    return Object.fromEntries(((j.serials ?? []) as SnLookup[]).map((x) => [x.sn, x]));
  } catch { return {}; }
}
export const SN_STATUS = (L: LFn): Record<string, string> => ({
  in_stock: L("อยู่ในสต๊อก", "In stock", "在库"), reserved: L("ถูกจอง", "Reserved", "已预留"), sold: L("ขายแล้ว", "Sold", "已售"), returned: L("รับคืน", "Returned", "已退"),
  transferred: L("โอนแล้ว", "Transferred", "已调拨"), defective: L("ชำรุด", "Defective", "损坏"), scrapped: L("ตัดจำหน่าย", "Scrapped", "报废"), missing: L("หาย", "Missing", "丢失"),
});
export function whereText(x: SnLookup | undefined, sku: string, L: LFn) {
  if (!x) return L("กำลังตรวจ…", "Checking…", "核对中…");
  if (!x.found) return L("ไม่มีในระบบ — ตรวจที่มา (รับเข้าไม่ได้บันทึก?)", "Not in system — check origin", "系统无此SN");
  const h = x.hits[0], ST = SN_STATUS(L);
  const prod = h.sku && h.sku.toUpperCase() !== sku.toUpperCase() ? L(` · เป็นของ ${h.sku}`, ` · belongs to ${h.sku}`, ` · 属于 ${h.sku}`) : "";
  return `${h.here ? L("สาขานี้", "This branch", "本店") : h.branch ?? L("ไม่ระบุสาขา", "No branch", "无门店")} · ${ST[h.status] ?? h.status}${h.order_no ? ` (${h.order_no})` : ""}${prod}`;
}

/** รายการ SN ที่ควรเจอ (โหมดมีรายการให้ตรวจ) — ติ๊กตามที่สแกน */
export function SnChecklist({ g, scanned, sku, lookups, L }: { g: GuideLine; scanned: string[]; sku: string; lookups: Record<string, SnLookup>; L: LFn }) {
  const now = (g.sns_now ?? []).map((x) => x.sn);
  const nowSet = new Set(now), sc = new Set(scanned);
  const found = now.filter((x) => sc.has(x)), missing = now.filter((x) => !sc.has(x));
  const left = new Map((g.sns_left ?? []).map((x) => [x.sn, x]));
  const inc = new Map((g.sns_incoming ?? []).map((x) => [x.sn, x]));
  const unexpected = scanned.filter((x) => !nowSet.has(x));
  const pct = now.length ? Math.round((found.length / now.length) * 100) : 100;
  const chip = "text-[11px] font-mono px-2 py-1 rounded-lg inline-flex items-center gap-1";
  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between text-[12.5px] mb-1"><span className="font-medium">{L(`เจอแล้ว ${found.length} / ควรมี ${now.length}`, `Found ${found.length} / expected ${now.length}`, `已找到 ${found.length} / 应有 ${now.length}`)}</span><span className="tnum text-muted">{pct}%</span></div>
        <span className="block h-2 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${pct >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${Math.min(100, pct)}%` }} /></span>
      </div>
      {missing.length ? (
        <div><p className="text-[11.5px] font-medium text-muted mb-1 flex items-center gap-1"><CircleDashed size={12} />{L(`ยังไม่เจอ (${missing.length})`, `Not found yet (${missing.length})`, `尚未找到 (${missing.length})`)}</p>
          <div className="flex flex-wrap gap-1.5">{missing.map((x) => <span key={x} className={`${chip} border border-dashed border-line text-muted`}>{x}{(g.sns_now ?? []).find((s) => s.sn === x)?.st === "reserved" ? <Lock size={10} /> : null}</span>)}</div></div>
      ) : null}
      {found.length ? (
        <div><p className="text-[11.5px] font-medium text-ok mb-1 flex items-center gap-1"><CheckCircle2 size={12} />{L(`เจอแล้ว (${found.length})`, `Found (${found.length})`, `已找到 (${found.length})`)}</p>
          <div className="flex flex-wrap gap-1.5">{found.map((x) => <span key={x} className={`${chip} bg-ok/12 text-ok`}>✓ {x}</span>)}</div></div>
      ) : null}
      {unexpected.length ? (
        <div><p className="text-[11.5px] font-medium text-warn mb-1 flex items-center gap-1"><AlertTriangle size={12} />{L(`ไม่อยู่ในรายการ (${unexpected.length})`, `Not on the list (${unexpected.length})`, `不在清单 (${unexpected.length})`)}</p>
          <div className="space-y-1">{unexpected.map((x) => {
            const lf = left.get(x), ic = inc.get(x);
            const why = lf ? L(`ระบบว่าออกไประหว่างนับ (${SN_STATUS(L)[lf.st ?? ""] ?? lf.st ?? "—"}${lf.order_no ? ` · ${lf.order_no}` : ""}) — ตรวจว่าลูกค้าได้เครื่องไหน`, `System says it left during the count (${lf.st ?? "—"}${lf.order_no ? ` · ${lf.order_no}` : ""}) — check which unit the customer got`, `系统显示盘点期间已出库`)
              : ic ? L(`กำลังมาจากใบโอน ${ic.doc} — ยังไม่ได้กดรับเข้า`, `Incoming on ${ic.doc} — not received yet`, `在途 ${ic.doc} — 尚未收货`)
              : whereText(lookups[x], sku, L);
            return <div key={x} className="rounded-lg bg-warn/10 px-2.5 py-1.5 text-[11.5px]"><span className="font-mono font-medium">{x}</span> <span className="text-ink/80"><MapPin size={10} className="inline -mt-0.5" /> {why}</span></div>;
          })}</div></div>
      ) : null}
      {g.sns_left?.length ? (
        <div><p className="text-[11.5px] font-medium text-info mb-1">{L(`ออกไประหว่างนับ — ไม่ต้องหา (${g.sns_left.length})`, `Left during the count — skip (${g.sns_left.length})`, `盘点期间已出库 — 无需查找 (${g.sns_left.length})`)}</p>
          <div className="flex flex-wrap gap-1.5">{g.sns_left.map((x) => <span key={x.sn} className={`${chip} bg-info/10 text-info line-through decoration-info/40`} title={x.order_no ?? ""}>{x.sn}{x.order_no ? <span className="no-underline"> · {x.order_no}</span> : null}</span>)}</div></div>
      ) : null}
      {g.sns_incoming?.length ? (
        <div><p className="text-[11.5px] font-medium text-teal-600 dark:text-teal-400 mb-1 flex items-center gap-1"><Truck size={12} />{L(`กำลังมา — ไม่ต้องนับ (${g.sns_incoming.length})`, `Incoming — don't count (${g.sns_incoming.length})`, `在途 — 不计 (${g.sns_incoming.length})`)}</p>
          <div className="flex flex-wrap gap-1.5">{g.sns_incoming.map((x) => <span key={x.sn} className={`${chip} bg-teal-500/10 text-teal-700 dark:text-teal-300`}>{x.sn} · {x.doc}</span>)}</div></div>
      ) : null}
    </div>
  );
}

/** โหมดการนับ — มีรายการให้ตรวจ (guided) | ไม่เห็นยอด (blind) */
export function CountModePicker({ blind, onChange, L, guide }: { blind: boolean; onChange: (blind: boolean) => void; L: LFn; guide?: string }) {
  const opts = [
    { b: false, icon: <Eye size={14} />, t: L("มีรายการให้ตรวจ (แนะนำหน้าร้าน)", "Guided (checklist)", "引导盘点（清单）"), d: L("เห็นยอดที่ควรมี + รายการ SN ที่ต้องเจอ ติ๊กตามที่สแกน — เร็ว ไม่พลาด ระบบปรับตามการขายระหว่างนับให้เอง", "Shows the expected qty and the SN checklist to tick off — fast, adjusts for sales during the count", "显示应有数量与 SN 清单，扫描打勾") },
    { b: true, icon: <EyeOff size={14} />, t: L("ไม่เห็นยอด (Blind)", "Blind", "盲盘"), d: L("ผู้นับไม่เห็นยอดระบบจนกว่าจะส่งตรวจ — กันนับตามตัวเลข เหมาะตรวจสอบประจำ", "Counters can't see system qty until they submit — avoids bias; good for audits", "提交前看不到系统数 — 避免偏差") },
  ];
  return (
    <div data-guide={guide} className="grid sm:grid-cols-2 gap-2">
      {opts.map((o) => (
        <button key={String(o.b)} type="button" onClick={() => onChange(o.b)} aria-pressed={blind === o.b}
          className={`text-left rounded-xl border px-3 py-2.5 transition ${blind === o.b ? "border-brand bg-brand/6 ring-1 ring-brand/30" : "border-line hover:bg-surface2"}`}>
          <p className="text-sm font-medium flex items-center gap-1.5">{o.icon}{o.t}</p>
          <p className="text-[11px] text-muted mt-0.5 leading-relaxed">{o.d}</p>
        </button>
      ))}
    </div>
  );
}

