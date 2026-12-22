"use client";
// ระดับ SN ของแผงตามรอยสต๊อก — หัว (รูป/สถานะ/ประกัน) · สิ่งที่ควรรู้ · แผนภาพ 6 ขั้น | ไทม์ไลน์ | เอกสาร (รูปแบบเดียวกับ "ที่มาของบิล" ในหน้ายอดขาย)
//   ข้อมูล: /api/admin/stock-report?kind=serial (lib/server/serial-journey) · กฎวิเคราะห์: lib/serial-journey
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Check, CheckCircle2, CircleDot, ClipboardCheck, Clock3, Copy, Download, FileStack, FileText, GitBranch, Hand, Info, Loader2, PackagePlus, PencilLine, RefreshCw, RotateCcw, ShieldCheck, ShoppingCart, Store, Truck, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB } from "@/lib/money";
import { SkuImage } from "@/components/sku-image";
import { DocLink } from "@/components/admin/doc-link";
import { DocViewer } from "@/components/doc-viewer";
import { downloadExcel, stampFilename } from "@/lib/export";
import { activeSale, type Finding, type JEvent, type JSerial } from "@/lib/serial-journey";
import type { OrderDocItem } from "@/lib/doc-types";
import type { TraceTarget } from "@/components/admin/stock-trace-drawer";

type Ev = JEvent & { branch_code: string };
type Data = { serial: (JSerial & { serial_no: string; branch_id: string | null; branch_code: string; branch_name: string; product_id: string; first_seen: string; note: string | null; products: { sku: string; name_th: string; brand: string; warranty_months: number | null } | null }) | null;
  events: Ev[]; findings: Finding[]; docs: { ref: string; type: "order" | "transfer"; at: string; status: string; list: OrderDocItem[] }[] };
type Tone = "ok" | "info" | "warn" | "error" | "none";
const TONE: Record<Tone, { dot: string; ring: string; text: string; soft: string }> = {
  ok: { dot: "bg-ok", ring: "border-ok/40", text: "text-ok", soft: "bg-ok/[0.08]" }, info: { dot: "bg-sky-500", ring: "border-sky-500/40", text: "text-sky-600 dark:text-sky-400", soft: "bg-sky-500/8" },
  warn: { dot: "bg-warn", ring: "border-warn/50", text: "text-warn", soft: "bg-warn/10" }, error: { dot: "bg-danger", ring: "border-danger/50", text: "text-danger", soft: "bg-danger/[0.08]" }, none: { dot: "bg-line", ring: "border-line", text: "text-muted", soft: "bg-surface2/60" },
};

export function SnStatus({ s }: { s: string }) {
  const { L } = useI18n();
  const m: Record<string, [string, string]> = { in_stock: [L("อยู่ในคลัง", "In stock", "在库"), "bg-ok/[0.12] text-ok"], sold: [L("ขายแล้ว", "Sold", "已售"), "bg-surface2 text-muted"], defective: [L("ชำรุด/พักตรวจ", "Defective", "损坏"), "bg-danger/[0.12] text-danger"],
    transferred: [L("โอนออก/ระหว่างทาง", "Transferred", "已调出"), "bg-sky-100 text-sky-800"], returned: [L("รับคืน", "Returned", "已退"), "bg-warn/15 text-warn"], reserved: [L("จองแล้ว", "Reserved", "已预留"), "bg-lavender text-[#4B3A8C]"] };
  const [t, c] = m[s] ?? [s, "bg-surface2 text-muted"];
  return <span className={`px-1.5 py-0.5 rounded-full text-[11px] whitespace-nowrap ${c}`}>{t}</span>;
}

/** คำอ่านของรหัสในข้อมูล — ไม่แสดงรหัสดิบให้ผู้ใช้เห็น */
function useWords() {
  const { L, locale } = useI18n();
  return useMemo(() => {
    const st: Record<string, string> = { in_stock: L("อยู่ในคลัง", "in stock", "在库"), sold: L("ขายแล้ว", "sold", "已售"), defective: L("ชำรุด/พักตรวจ", "defective", "损坏"), transferred: L("โอนออก", "transferred out", "已调出"), returned: L("รับคืน", "returned", "已退"), reserved: L("จองแล้ว", "reserved", "已预留") };
    const doc: Record<string, string> = { completed: L("สำเร็จ", "Completed", "已完成"), voided: L("ยกเลิกแล้ว", "Voided", "已作废"), refunded: L("คืนครบ", "Refunded", "已全退"), partially_refunded: L("คืนบางส่วน", "Partly refunded", "部分退款"), pending_approval: L("รออนุมัติ", "Awaiting approval", "待审批"), approved: L("อนุมัติแล้ว", "Approved", "已批准"), rejected: L("ไม่อนุมัติ", "Rejected", "已拒绝"), cancelled: L("ยกเลิก", "Cancelled", "已取消"),
      draft: L("ร่าง", "Draft", "草稿"), picking: L("กำลังจัด", "Picking", "拣货中"), packed: L("แพ็กแล้ว", "Packed", "已打包"), shipped: L("ส่งแล้ว", "Shipped", "已发货"), in_transit: L("ระหว่างทาง", "In transit", "在途"), partial_received: L("รับบางส่วน", "Partly received", "部分收货"), received: L("รับครบ", "Received", "已收货"), counting: L("กำลังนับ", "Counting", "盘点中"), submitted: L("ส่งผลแล้ว", "Submitted", "已提交"), failed: L("ส่งไม่สำเร็จ", "Failed", "发送失败"), sending: L("กำลังส่ง", "Sending", "发送中") };
    const reason: Record<string, string> = { defective: L("สินค้าชำรุด", "Defective", "商品损坏"), void: L("ยกเลิกบิล", "Bill voided", "账单作废"), wrong_item: L("ผิดรุ่น/ผิดตัว", "Wrong item", "商品错误"), change_mind: L("เปลี่ยนใจ", "Changed mind", "改变主意"), other: L("อื่น ๆ", "Other", "其他") };
    const cond: Record<string, string> = { sellable: L("ขายต่อได้", "Sellable", "可再售"), defective: L("ชำรุด", "Defective", "损坏"), quarantine: L("พักตรวจ", "Quarantine", "待检") };
    const kind: Record<JEvent["kind"], [string, typeof Truck, string]> = {
      sync: [L("ยืนยันสถานะกับคลังกลาง (JST)", "Status confirmed with JST", "与JST核对状态"), RefreshCw, "bg-[#D9A53B] text-white"], in: [L("รับเข้าสาขา", "Received at branch", "入库"), ArrowDownLeft, "bg-ok text-white"], out: [L("ส่งออกจากสาขา", "Left branch", "出库"), ArrowUpRight, "bg-[#8E7CC3] text-white"],
      status: [L("เปลี่ยนสถานะ", "Status change", "状态变更"), CircleDot, "bg-surface2 text-muted"], sale: [L("ขาย", "Sold", "售出"), ShoppingCart, "bg-[#E26D5A] text-white"], void: [L("ยกเลิกบิล", "Bill voided", "作废"), XCircle, "bg-warn text-white"], return: [L("รับคืนจากลูกค้า", "Returned by customer", "顾客退货"), RotateCcw, "bg-warn text-white"],
      count: [L("ตรวจนับสต๊อก", "Stock count", "盘点"), ClipboardCheck, "bg-[#3A6EA5] text-white"], fix: [L("แก้ SN ในบิล", "Serial corrected on bill", "更正账单SN"), PencilLine, "bg-surface2 text-ink"], request: [L("ขอโอนชิ้นนี้", "Transfer requested", "申请调拨"), Hand, "bg-surface2 text-ink"],
    };
    const when = (iso?: string | null, time = true) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "2-digit", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "—");
    const w = (m: Record<string, string>) => (k?: string | null) => (k ? m[k] ?? k : "");
    /** รายละเอียดของเหตุการณ์ [หัวข้อ, ค่า] */
    const facts = (e: Ev): [string, string][] => ([
      e.kind === "sync" && e.status ? [L("ผล", "Result", "结果"), `${w(st)(e.status)}${(e.count ?? 1) > 1 ? L(` · ยืนยันซ้ำ ${e.count} ครั้ง ถึง ${when(e.until)}`, ` · confirmed ${e.count}× until ${when(e.until)}`, ` · 共核对 ${e.count} 次，至 ${when(e.until)}`) : ""}`] : null,
      (e.kind === "in" || e.kind === "out") && (e.from || e.to) ? [L("เส้นทาง", "Route", "路线"), `${e.from ?? "?"} → ${e.to ?? "?"}`] : null,
      e.kind === "request" && e.from ? [L("ขอจาก", "From", "来自"), e.from] : null,
      e.transfer_status ? [L("ใบโอน", "Transfer", "调拨单"), w(doc)(e.transfer_status)] : null,
      ["sale", "void", "return", "count", "request"].includes(e.kind) && e.status ? [L("สถานะเอกสาร", "Status", "单据状态"), w(doc)(e.status)] : null,
      e.found ? [L("ผลนับ", "Result", "盘点结果"), e.found === "found" ? L("พบของจริง", "Found", "已找到") : e.found === "missing" ? L("ไม่พบของจริง", "Not found", "未找到") : L("พบของ แต่ระบบไม่มีในสาขานี้", "Found, but not on this branch's books", "找到但系统无记录")] : null,
      e.side ? [e.side === "removed" ? L("ถูกเอาออกจากบิล แทนด้วย", "Removed, replaced by", "移出账单，替换为") : L("ถูกใส่เข้าบิล แทน", "Put on the bill, replacing", "写入账单，替换"), e.other || "—"] : null,
      (e.kind === "void" || e.kind === "return") && e.other ? [L("บิลเดิม", "Original bill", "原账单"), e.other] : null,
      e.amount != null ? [L("ราคาขาย", "Sold for", "售价"), formatTHB(e.amount)] : null,
      e.customer ? [L("ลูกค้า", "Customer", "客户"), e.customer] : null, e.seller ? [L("ผู้ขาย", "Sold by", "销售员"), e.seller] : null,
      e.reason ? [L("เหตุผล", "Reason", "原因"), w(reason)(e.reason)] : null, e.condition ? [L("สภาพ", "Condition", "状况"), w(cond)(e.condition)] : null,
      e.carrier ? [L("ขนส่ง", "Carrier", "承运"), `${e.carrier === "self" ? L("ส่งเอง", "Own delivery", "自送") : e.carrier}${e.tracking ? ` · ${e.tracking}` : ""}`] : null, e.jst_no ? [L("เลขจัดสรร JST", "JST allocation", "JST 分配号"), e.jst_no] : null,
      e.jst_state === "pending" ? ["JST", L("รอคลังกลางทำรับคืน", "Waiting for JST return", "等待JST退货处理")] : e.jst_state === "done" ? ["JST", L("รับคืนแล้ว", "Return done", "已退货")] : null,
      e.by ? [L("โดย", "By", "操作人"), e.by] : null, e.approved_by ? [L("ผู้อนุมัติ", "Approved by", "审批人"), e.approved_by] : null, e.note ? [L("หมายเหตุ", "Note", "备注"), e.note] : null,
    ] as ([string, string] | null)[]).filter((x): x is [string, string] => !!x);
    return { status: w(st), doc: w(doc), kind, when, facts };
  }, [L, locale]);
}

function EventRow({ e, go, openDoc }: { e: Ev; go: (t: TraceTarget) => void; openDoc: (ref: string) => (() => void) | null }) {
  const W = useWords(), [t, I, c] = W.kind[e.kind], open = e.ref ? openDoc(e.ref) : null;
  return (
    <li className="relative pl-9 pb-4 last:pb-0">
      <span className="absolute left-[11px] top-6 bottom-0 w-0.5 bg-line" aria-hidden />
      <span className={`absolute left-0 top-0 h-6 w-6 rounded-full grid place-items-center ${c}`}><I size={13} /></span>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] min-h-6">
        <b>{t}</b>
        {e.branch_id && e.branch_code ? <button onClick={() => go({ kind: "branch", id: e.branch_id!, label: e.branch_code })} className="px-1.5 rounded-full border border-line text-[11.5px] hover:border-brand">{e.branch_code}</button> : null}
        {e.ref ? e.link ? <a href={e.link} className="font-mono text-[11.5px] text-brand hover:underline">{e.ref}</a>
          : (e.kind === "void" || e.kind === "return") && open ? <button onClick={open} className="inline-flex items-center gap-1 font-mono text-[11.5px] text-brand hover:underline"><FileText size={11} />{e.ref}</button>
          : <DocLink no={e.ref} table={e.kind === "sale" || e.kind === "fix" ? "orders" : null} /> : null}
        <span className="ml-auto text-[11.5px] text-muted tnum">{W.when(e.at)}</span>
      </div>
      <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px]">{W.facts(e).map(([k, v]) => <span key={k}><span className="text-muted">{k}</span> {v}</span>)}</p>
    </li>);
}

export function SerialJourneyView({ sn, go }: { sn: string; go: (t: TraceTarget) => void }) {
  const { L } = useI18n(), W = useWords();
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(""), [view, setView] = useState<"flow" | "timeline" | "docs">("flow"), [sel, setSel] = useState<string | null>(null);
  const [doc, setDoc] = useState<{ list: OrderDocItem[]; key: string } | null>(null), [copied, setCopied] = useState(false);
  useEffect(() => {
    let alive = true; setD(null); setErr("");
    void fetch(`/api/admin/stock-report?kind=serial&sn=${encodeURIComponent(sn)}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error || r.statusText); if (alive) setD(j); }).catch((e) => alive && setErr(e instanceof Error ? e.message : String(e)));
    return () => { alive = false; };
  }, [sn]);
  if (err) return <p role="alert" className="text-sm text-danger">{err}</p>;
  if (!d) return <p className="py-16 text-center text-muted"><Loader2 className="inline animate-spin" size={18} /></p>;
  if (!d.serial) return <p className="py-12 text-center text-sm text-muted">{L(`ไม่พบ SN “${sn}” ในระบบ (หรืออยู่นอกสาขาที่คุณดูแล)`, `Serial “${sn}” not found (or outside your branches)`, `未找到SN`)}</p>;

  const s = d.serial, p = s.products, ev = d.events, sale = activeSale(ev) as Ev | null;
  const allDocs = d.docs.flatMap((g) => g.list), ready = allDocs.filter((x) => x.available && x.url);
  const openDoc = (ref: string, kind?: OrderDocItem["kind"]) => { const x = ready.find((y) => y.doc_no === ref && y.kind === kind) ?? ready.find((y) => y.doc_no === ref); return x ? () => setDoc({ list: d.docs.find((g) => g.list.includes(x))!.list, key: x.key }) : null; };
  const of = (...k: JEvent["kind"][]) => ev.filter((e) => k.includes(e.kind)), last = (x: Ev[]) => x[x.length - 1] ?? null;
  const has = (...c: Finding["code"][]) => d.findings.find((f) => c.includes(f.code));
  const moves = of("in", "out", "request"), checks = of("sync", "count"), after = of("void", "return", "fix"), firstIn = of("in").find((e) => e.ref) ?? null, synced = ev[0]?.kind === "sync", here = ["in_stock", "reserved", "defective"].includes(s.status), wf = has("warranty_active", "warranty_ended", "warranty_missing");
  const warranty = !sale ? s.status === "sold" ? L("ไม่มีบิลที่มีผล", "No valid bill", "无有效账单") : L("เริ่มเมื่อขาย", "Starts when sold", "售出后开始") : s.warranty_end ? `${wf?.code === "warranty_active" ? L(`เหลือ ${wf.days} วัน`, `${wf.days} days left`, `剩 ${wf.days} 天`) : L("หมดแล้ว", "Expired", "已过保")} · ${L("ถึง", "until", "至")} ${W.when(s.warranty_end, false)}` : L("ไม่ได้บันทึก", "Not recorded", "未记录");

  type Stage = { key: string; title: string; icon: typeof Truck; tone: Tone; summary: string; kv: [string, string][]; ev: Ev[]; docs: OrderDocItem[] };
  const trDocs = d.docs.filter((g) => g.type === "transfer").flatMap((g) => g.list), orDocs = d.docs.filter((g) => g.type === "order").flatMap((g) => g.list);
  const stages: Stage[] = [
    { key: "origin", title: L("ที่มา", "Origin", "来源"), icon: PackagePlus, tone: firstIn ? "ok" : "info", summary: firstIn ? L("มีใบรับเข้า", "Has a receipt document", "有入库单") : synced ? L("มาจากการปรับยอดกับคลังกลาง", "Added by syncing with JST", "由JST同步录入") : L("ไม่มีเอกสารรับเข้า", "No receipt document", "无入库单据"),
      kv: [[L("พบในระบบครั้งแรก", "First seen", "首次出现"), W.when(s.first_seen)], [L("รับเข้าสาขาล่าสุด", "Last received", "最近入库"), W.when(s.received_at)], [L("เอกสารรับเข้า", "Receipt document", "入库单据"), firstIn?.ref ?? (!synced ? L("ไม่มี", "None", "无") : L("ไม่มี — คลังกลางแจ้งว่าอยู่ที่สาขานี้ตอนปรับยอด", "None — JST listed it at this branch during a sync", "无 — 同步时JST显示在本店"))]], ev: ev.slice(0, 1), docs: [] },
    { key: "move", title: L("โอนย้าย", "Transfers", "调拨"), icon: Truck, tone: has("lost_in_transfer") ? "error" : has("in_transit")?.tone ?? (moves.some((e) => e.ref) ? "ok" : "none"), summary: moves.some((e) => e.ref) ? L(`${new Set(moves.map((e) => e.ref).filter(Boolean)).size} ใบ`, `${new Set(moves.map((e) => e.ref).filter(Boolean)).size} document(s)`, `${new Set(moves.map((e) => e.ref).filter(Boolean)).size} 份`) : L("ไม่เคยโอน", "Never transferred", "未调拨"), kv: [], ev: moves, docs: trDocs },
    { key: "place", title: L("อยู่ที่ไหน", "Where now", "当前位置"), icon: Store, tone: has("defective", "aging", "lost_in_transfer", "stock_but_billed")?.tone ?? (here ? "ok" : "none"), summary: here ? `${s.branch_code} · ${W.status(s.status)}` : W.status(s.status),
      kv: [[L("สาขา", "Branch", "门店"), here ? `${s.branch_code} · ${s.branch_name}` : L("ไม่ได้อยู่ในสาขาแล้ว", "No longer at a branch", "已不在门店")], [L("สถานะ", "Status", "状态"), W.status(s.status)], ...(s.age_days != null ? [[L("อยู่มาแล้ว", "Been here", "库龄"), L(`${s.age_days} วัน`, `${s.age_days} days`, `${s.age_days} 天`)] as [string, string]] : []), ...(s.note ? [[L("หมายเหตุ", "Note", "备注"), s.note] as [string, string]] : [])], ev: [], docs: [] },
    { key: "check", title: L("ตรวจสอบ", "Checks", "核对"), icon: ClipboardCheck, tone: has("count_missing", "count_extra")?.tone ?? (checks.length ? "ok" : "none"), summary: checks.length ? L(`ล่าสุด ${W.when(last(checks)!.until ?? last(checks)!.at)}`, `Last ${W.when(last(checks)!.until ?? last(checks)!.at)}`, `最近 ${W.when(last(checks)!.until ?? last(checks)!.at)}`) : L("ยังไม่เคยนับหรือเทียบ", "Never counted or synced", "未核对"), kv: [], ev: checks, docs: [] },
    { key: "sale", title: L("ขาย", "Sale", "销售"), icon: ShoppingCart, tone: has("sold_no_bill", "void_pending", "void_still_sold", "stock_but_billed")?.tone ?? (sale ? "ok" : "none"), summary: sale ? sale.ref ?? "" : of("sale").length ? L("บิลที่เคยขายไม่มีผลแล้ว", "Earlier bill no longer valid", "原账单已失效") : L("ยังไม่ขาย", "Not sold", "未售"), kv: [], ev: of("sale"), docs: orDocs.filter((x) => x.stage === "payment") },
    { key: "after", title: L("หลังขาย", "After-sales", "售后"), icon: ShieldCheck, tone: has("void_pending")?.tone ?? (after.length ? "info" : sale ? "ok" : "none"), summary: after.length ? L(`${after.length} รายการ`, `${after.length} item(s)`, `${after.length} 项`) : sale ? warranty : L("ไม่มี", "None", "无"), kv: [[L("ประกัน", "Warranty", "保修"), warranty], ...(p?.warranty_months ? [[L("ประกันของรุ่น", "Model warranty", "型号保修"), L(`${p.warranty_months} เดือน`, `${p.warranty_months} months`, `${p.warranty_months} 个月`)] as [string, string]] : [])], ev: after, docs: orDocs.filter((x) => x.kind === "warranty" || x.stage === "after") },
  ];
  const bad = stages.find((x) => x.tone === "error") ?? stages.find((x) => x.tone === "warn"), stage = stages.find((x) => x.key === sel) ?? bad ?? (sale ? stages[4] : stages[2]);

  const say = (f: Finding): [string, string] => ({
    sold_no_bill: [L("คลังกลางแจ้งว่าขายแล้ว แต่ไม่พบบิลใน POS", "JST says sold, but POS has no bill", "JST显示已售，但POS无账单"), L("ตรวจว่าขายผ่านช่องทางอื่น หรือยังไม่ได้คีย์บิล", "Check if it sold on another channel or was never keyed in", "请核实是否其他渠道售出或漏录账单")],
    void_pending: [L("บิลถูกยกเลิกแล้ว แต่คลังกลางยังไม่รับคืน", "Bill reversed, but JST has not taken it back", "账单已撤销，但JST尚未退货"), L(`รอทำรับคืนใน JST ตามใบ ${f.ref ?? ""} ระหว่างนี้ยังขายชิ้นนี้ไม่ได้`, `Waiting for the JST return of ${f.ref ?? ""}; it cannot be sold until then`, `等待JST处理 ${f.ref ?? ""}，期间不可销售`)],
    void_still_sold: [L("บิลไม่มีผลแล้ว แต่สถานะยังเป็นขายแล้ว", "The bill is no longer valid, but the unit is still marked sold", "账单已失效，但仍标为已售"), L("ตรวจของจริงที่สาขา แล้วปรับยอดกับคลังกลาง", "Check the shelf, then sync with JST", "请核对实物并与JST同步")],
    stock_but_billed: [L("ระบบบอกว่าอยู่ในคลัง แต่มีบิลขายที่ยังมีผล", "Marked in stock, but it is on a valid bill", "显示在库，但存在有效账单"), L(`ตรวจบิล ${f.ref ?? ""} ก่อนขายซ้ำ`, `Check bill ${f.ref ?? ""} before selling it again`, `再次销售前请核对账单 ${f.ref ?? ""}`)],
    lost_in_transfer: [L("ใบโอนปิดแล้ว แต่ไม่พบว่ามีการรับชิ้นนี้", "The transfer is closed, but this unit was never received", "调拨单已关闭，但未收到此件"), L(`ออกตามใบ ${f.ref ?? ""}${f.days != null ? ` เมื่อ ${f.days} วันก่อน` : ""} — ตรวจกับปลายทางหรือดูรายงานผลต่าง`, `Left on ${f.ref ?? ""}${f.days != null ? ` ${f.days} days ago` : ""} — ask the destination or open the discrepancy report`, `随 ${f.ref ?? ""} 发出${f.days != null ? ` ${f.days} 天` : ""} — 请联系收货方或查看差异报告`)],
    in_transit: [L("อยู่ระหว่างทาง ปลายทางยังไม่รับ", "In transit, not received yet", "在途，尚未收货"), `${f.ref ?? ""}${f.days != null ? L(` · ออกมาแล้ว ${f.days} วัน`, ` · left ${f.days} days ago`, ` · 已发出 ${f.days} 天`) : ""}`],
    defective: [L("ชิ้นนี้ชำรุดหรือพักตรวจอยู่ ขายไม่ได้", "Defective or in quarantine — cannot be sold", "损坏或待检，不可销售"), s.note ?? L("ตรวจสภาพแล้วเลือกส่งซ่อม ส่งคืน หรือปล่อยขาย", "Inspect it, then repair, return or release", "检查后选择维修、退回或放行")],
    count_missing: [L("นับสต๊อกครั้งล่าสุดไม่พบชิ้นนี้", "Not found in the last stock count", "最近一次盘点未找到"), L(`ใบนับ ${f.ref ?? ""}`, `Count ${f.ref ?? ""}`, `盘点单 ${f.ref ?? ""}`)],
    count_extra: [L("นับเจอของ แต่ระบบไม่มีชิ้นนี้ในสาขาที่นับ", "Found in a count, but not on that branch's books", "盘点找到，但系统无记录"), L(`ใบนับ ${f.ref ?? ""}`, `Count ${f.ref ?? ""}`, `盘点单 ${f.ref ?? ""}`)],
    aging: [L(`ค้างในสาขา ${f.days} วัน`, `In the branch for ${f.days} days`, `已在店 ${f.days} 天`), L("ควรขายชิ้นนี้ก่อน หรือโอนไปสาขาที่ขายได้", "Sell this one first, or move it to a branch that sells it", "建议优先销售或调往畅销门店")],
    no_receipt_doc: [L("ไม่มีใบรับเข้าใน POS", "No receipt document in POS", "POS中无入库单"), synced ? L("เข้าระบบจากการปรับยอดกับคลังกลาง วันรับเข้าจึงเป็นวันที่ปรับยอด อาจไม่ใช่วันที่ของมาถึงจริง", "It was added by a JST sync, so the received date is the sync date and may not be when it really arrived", "由JST同步录入，入库日期为同步日期，可能不是实际到货日") : L("ไม่พบใบโอนหรือใบรับที่พาชิ้นนี้เข้าสาขา ควรตรวจที่มาก่อนขาย", "No transfer or receipt brought it to the branch — check where it came from before selling", "未找到对应调拨或收货单，销售前请核实来源")],
    warranty_active: [L(`อยู่ในประกัน เหลือ ${f.days} วัน`, `Under warranty, ${f.days} days left`, `保修中，剩 ${f.days} 天`), L(`ถึง ${W.when(f.date, false)}`, `Until ${W.when(f.date, false)}`, `至 ${W.when(f.date, false)}`)],
    warranty_ended: [L("หมดประกันแล้ว", "Warranty ended", "已过保"), W.when(f.date, false)], warranty_missing: [L("บิลนี้ไม่ได้บันทึกวันหมดประกัน", "No warranty end date recorded", "未记录保修截止日"), L("ดูวันที่ขายในบิลประกอบ", "Use the sale date on the bill", "请参考账单销售日期")],
    clean: [L("ไม่พบสิ่งผิดปกติ", "Nothing unusual found", "未发现异常"), L("สถานะไม่ขัดกับบิล ใบโอน และผลนับที่มีในระบบ", "The status does not conflict with any bill, transfer or count on file", "状态与系统中的账单、调拨及盘点无冲突")],
  } as Record<Finding["code"], [string, string]>)[f.code];
  const FI = { ok: CheckCircle2, info: Info, warn: AlertTriangle, error: XCircle };
  const xls = () => downloadExcel(stampFilename(`sn-${s.serial_no}`), [{ key: "at", label: L("เวลา", "Time", "时间"), map: (e: Ev) => W.when(e.at) }, { key: "kind", label: L("เหตุการณ์", "Event", "事件"), map: (e: Ev) => W.kind[e.kind][0] }, { key: "branch_code", label: L("สาขา", "Branch", "门店") }, { key: "ref", label: L("เอกสาร", "Document", "单据") }, { key: "detail", label: L("รายละเอียด", "Details", "详情"), map: (e: Ev) => W.facts(e).map(([k, v]) => `${k}: ${v}`).join(" · ") }], [...ev].reverse(), `SN ${s.serial_no} · ${p?.name_th ?? ""} · ${p?.sku ?? ""}`);
  const DocCard = ({ x, list }: { x: OrderDocItem; list: OrderDocItem[] }) => { const on = x.available && !!x.url; return (
    <button disabled={!on} onClick={() => setDoc({ list, key: x.key })} className={`w-full text-left rounded-xl border px-3 py-2 flex items-center gap-2.5 ${on ? "border-line bg-surface hover:border-brand/50" : "border-dashed border-line text-muted"}`}>
      <span className={`h-8 w-8 rounded-lg grid place-items-center shrink-0 ${on ? "bg-brand/10 text-brand" : "bg-surface2"}`}><FileText size={14} /></span>
      <span className="min-w-0"><span className="block text-[12.5px] font-medium truncate">{x.title}</span><span className="block text-[11px] text-muted truncate">{[x.doc_no, x.reason].filter(Boolean).join(" · ")}</span></span></button>); };
  const cell = (k: string, v: React.ReactNode) => <div className="min-w-0"><p className="text-[11px] text-muted">{k}</p><p className="text-[13px] font-medium truncate">{v}</p></div>;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <SkuImage sku={p?.sku} className="h-16 w-16 rounded-xl border border-line bg-white shrink-0" fit="contain" />
          <div className="min-w-0 mr-auto">
            <p className="flex flex-wrap items-center gap-2"><span className="text-[17px] font-mono font-semibold break-all" translate="no">{s.serial_no}</span>
              <button onClick={() => { void navigator.clipboard.writeText(s.serial_no).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {}); }} title={L("คัดลอก SN", "Copy serial", "复制SN")} aria-label={L("คัดลอก SN", "Copy serial", "复制SN")} className="h-7 w-7 grid place-items-center rounded-lg text-muted hover:bg-surface2">{copied ? <Check size={13} className="text-ok" /> : <Copy size={13} />}</button><SnStatus s={s.status} /></p>
            <button onClick={() => go({ kind: "product", id: s.product_id, label: p?.sku })} className="text-[12.5px] text-brand hover:underline text-left" translate="no">{[p?.name_th, p?.sku, p?.brand].filter(Boolean).join(" · ")}</button>
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-line grid grid-cols-2 sm:grid-cols-4 gap-3">
          {cell(L("อยู่ที่", "Location", "位置"), here && s.branch_id ? <button onClick={() => go({ kind: "branch", id: s.branch_id!, label: s.branch_code })} className="hover:underline text-brand">{s.branch_code}</button> : W.status(s.status))}
          {cell(L("รับเข้าล่าสุด", "Last received", "最近入库"), W.when(s.received_at))}
          {sale ? cell(L("ขายเมื่อ", "Sold on", "售出时间"), W.when(sale.at)) : cell(L("อยู่มาแล้ว", "Age", "库龄"), s.age_days != null ? L(`${s.age_days} วัน`, `${s.age_days} days`, `${s.age_days} 天`) : "—")}
          {cell(L("ประกัน", "Warranty", "保修"), warranty)}
        </div>
      </section>

      <section data-guide="stock-sn-findings" className="space-y-1.5">{d.findings.map((f) => { const [t, sub] = say(f), I = FI[f.tone], open = f.ref ? openDoc(f.ref, f.code === "lost_in_transfer" ? "transfer_diff" : undefined) : null; return (
        <div key={f.code} className={`rounded-xl px-3 py-2 flex items-start gap-2.5 text-[12.5px] ${TONE[f.tone].soft}`}><I size={15} className={`mt-0.5 shrink-0 ${TONE[f.tone].text}`} /><p className="min-w-0 mr-auto"><b>{t}</b> <span className="text-muted">{sub}</span></p>
          {open ? <button onClick={open} className="shrink-0 text-brand hover:underline text-[12px]">{L("เปิดเอกสาร", "Open document", "打开单据")}</button> : null}</div>); })}</section>

      <div className="flex flex-wrap items-center gap-2">
        <div data-guide="stock-sn-views" className="inline-flex rounded-xl bg-surface2 border border-line p-0.5 h-9">
          {([["flow", L("แผนภาพ", "Diagram", "流程图"), GitBranch, 0], ["timeline", L("ไทม์ไลน์", "Timeline", "时间线"), Clock3, ev.length], ["docs", L("เอกสาร", "Documents", "单据"), FileStack, ready.length]] as const).map(([k, l, I, n]) => (
            <button key={k} onClick={() => setView(k)} aria-pressed={view === k} className={`px-3 rounded-[10px] text-xs font-medium inline-flex items-center gap-1.5 ${view === k ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}><I size={13} />{l}{n ? <span className="tnum opacity-70">{n}</span> : null}</button>))}
        </div>
        <button onClick={xls} className="ml-auto h-9 px-3 rounded-xl border border-line text-xs inline-flex items-center gap-1.5 hover:border-brand/50"><Download size={13} />Excel</button>
      </div>

      {view === "flow" ? <>
        <div className="rounded-2xl border border-line bg-surface2/30 px-2 py-4 grid grid-cols-6">{stages.map((x, i) => { const T = TONE[x.tone], on = x.key === stage.key, n = x.docs.filter((y) => y.available).length; return (
          <button key={x.key} onClick={() => setSel(x.key)} aria-pressed={on} title={x.summary} className="relative flex flex-col items-center gap-1.5 px-0.5 group">
            {i < stages.length - 1 ? <span className="absolute top-[19px] left-1/2 w-full h-0.5 bg-line" /> : null}
            <span className={`relative z-[1] h-10 w-10 grid place-items-center rounded-full border-2 bg-surface ${T.ring} ${T.text} ${on ? "ring-4 ring-brand/15" : ""} ${x.tone === "none" ? "opacity-60" : ""}`}><x.icon size={16} /><span className={`absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface ${T.dot}`} />
              {n ? <span className="absolute -bottom-1 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-ink text-surface text-[9px] font-semibold grid place-items-center">{n}</span> : null}</span>
            <span className={`text-[11px] leading-tight text-center ${on ? "font-semibold" : "text-muted"}`}>{x.title}</span>
          </button>); })}</div>
        <section className={`rounded-2xl border overflow-hidden bg-surface ${TONE[stage.tone].ring}`}>
          <div className={`px-4 py-2.5 flex items-center gap-2 ${TONE[stage.tone].soft}`}><stage.icon size={15} className={TONE[stage.tone].text} /><p className="text-sm font-semibold">{stage.title}</p><span className="ml-auto text-xs text-muted truncate">{stage.summary}</span></div>
          {stage.kv.length ? <dl className="divide-y divide-line/60 px-4">{stage.kv.map(([k, v]) => <div key={k} className="py-2 grid grid-cols-[minmax(110px,32%)_1fr] gap-3 text-xs"><dt className="text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl> : null}
          {stage.ev.length ? <ol className={`p-4 ${stage.kv.length ? "border-t border-line/60" : ""}`}>{[...stage.ev].reverse().map((e, i) => <EventRow key={i} e={e} go={go} openDoc={openDoc} />)}</ol> : null}
          {!stage.kv.length && !stage.ev.length ? <p className="p-4 text-[12.5px] text-muted">{L("ไม่มีรายการในขั้นนี้", "Nothing at this step", "此环节无记录")}</p> : null}
          {stage.docs.length ? <div className="px-4 py-3 border-t border-line/60 bg-surface2/30"><p className="text-[11px] font-semibold text-muted mb-2">{L("เอกสารของขั้นนี้", "Documents for this step", "本环节单据")}</p><div className="grid sm:grid-cols-2 gap-2">{stage.docs.map((x) => <DocCard key={x.key} x={x} list={stage.docs} />)}</div></div> : null}
        </section>
      </> : null}

      {view === "timeline" ? <section className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-[11.5px] text-muted mb-3">{L("ล่าสุดอยู่บน", "Newest first", "最新在上")}</p>
        {ev.length ? <ol>{[...ev].reverse().map((e, i) => <EventRow key={i} e={e} go={go} openDoc={openDoc} />)}</ol> : <p className="text-[12px] text-muted">{L("ยังไม่มีบันทึกการเคลื่อนไหวของชิ้นนี้", "No recorded movements yet", "暂无记录")}</p>}
      </section> : null}

      {view === "docs" ? <div className="space-y-4">{d.docs.map((g) => (
        <section key={g.ref} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2 mb-2.5 text-[12.5px]"><b>{g.type === "order" ? L("บิลขาย", "Bill", "账单") : L("ใบโอน", "Transfer", "调拨单")}</b><DocLink no={g.ref} table={g.type === "order" ? "orders" : null} /><span className="text-[11px] text-muted">{W.doc(g.status)}</span><span className="ml-auto text-[11.5px] text-muted tnum">{W.when(g.at)}</span></div>
          <div className="grid sm:grid-cols-2 gap-2">{g.list.map((x) => <DocCard key={x.key} x={x} list={g.list} />)}</div>
        </section>))}
        {!d.docs.length ? <p className="rounded-2xl border border-dashed border-line p-6 text-center text-[12.5px] text-muted">{L("ยังไม่มีเอกสารที่เปิดดูได้ — จะขึ้นเมื่อชิ้นนี้ถูกโอนหรือขาย และคุณมีสิทธิ์ดูเอกสารนั้น", "No documents to open yet — they appear once this unit is transferred or sold and you have access", "暂无可查看的单据 — 调拨或售出且有权限后显示")}</p> : null}
      </div> : null}
      {doc ? <DocViewer docs={doc.list} startKey={doc.key} onClose={() => setDoc(null)} /> : null}
    </div>
  );
}
