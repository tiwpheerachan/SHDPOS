"use client";
// คำขออนุมัติในแชท — การ์ดสถานะสด + ตัดสินได้ทันที · กล่อง "คำขอ" · แถบ "ค้างอยู่กับคนนี้" · เลือกคำขอมาแนบ
//   ปุ่มอนุมัติเรียก API เดิมของแต่ละเรื่อง (ตรวจสิทธิ์/สาขา/ผู้ขอซ้ำที่นั่น) — การ์ดแสดงเฉพาะสิ่งที่คนดูมีสิทธิ์เห็น
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowLeftRight, ArrowRight, Check, ChevronDown, ClipboardCheck, ExternalLink, Loader2, Lock, RotateCcw, Search, Send, SlidersHorizontal, X } from "lucide-react";
import { useToast } from "@/components/toast-host";
import { tr } from "@/lib/i18n/tr";
import { formatTHB } from "@/lib/money";
import { pollWhileVisible } from "@/lib/poll";
import { chatGet, chatPost, useChat } from "@/lib/chat-store";
import { decideRequest, REJECT_MIN, reqKey, type ReqCard, type ReqKind, type ReqRef } from "@/lib/chat-requests";

export const kindLabel = (k: ReqKind, reason?: string) => k === "transfer" ? tr("ขอโอนสินค้า", "Stock transfer", "调拨申请") : k === "adjust" ? tr("ขอปรับสต๊อก", "Stock adjustment", "库存调整") : k === "count" ? tr("ผลนับสต๊อก", "Stock count", "盘点结果")
  : reason === "void" ? tr("ขอยกเลิกบิล", "Void bill", "作废单据") : reason === "exchange" ? tr("ขอเปลี่ยนสินค้า", "Exchange", "换货") : tr("ขอคืนสินค้า", "Return", "退货");
const REASON = (): Record<string, string> => ({ damage: tr("ของเสีย / ชำรุด", "Damaged", "损坏"), lost: tr("สูญหาย", "Lost", "丢失"), expired: tr("หมดอายุ", "Expired", "过期"), internal_use: tr("ใช้ภายใน", "Internal use", "内部使用"), found: tr("พบสินค้าเพิ่ม", "Found extra", "发现多余"), correction: tr("แก้ยอดผิด", "Correction", "更正") });
export const KindIcon = ({ k, size = 15 }: { k: ReqKind; size?: number }) => k === "transfer" ? <ArrowLeftRight size={size} /> : k === "adjust" ? <SlidersHorizontal size={size} /> : k === "count" ? <ClipboardCheck size={size} /> : <RotateCcw size={size} />;
const when = (s: string) => new Date(s).toLocaleString(tr("th-TH", "en-GB", "zh-CN"), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
const signed = (k: ReqKind, n: number) => (k === "transfer" || k === "return" ? `×${n.toLocaleString()}` : `${n > 0 ? "+" : ""}${n.toLocaleString()}`);
function Status({ c }: { c: ReqCard }) {
  const [t, cls] = c.status === "pending" ? [tr("รออนุมัติ", "Pending", "待审批"), "bg-warn/15 text-ink"] : c.status === "approved" ? [tr("อนุมัติแล้ว", "Approved", "已批准"), "bg-ok/12 text-ok"] : c.status === "rejected" ? [tr("ไม่อนุมัติ", "Rejected", "已拒绝"), "bg-danger/10 text-danger"] : [tr("ยกเลิกแล้ว", "Cancelled", "已取消"), "bg-surface2 text-muted"];
  return <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", cls)}>{t}</span>;
}

export function RequestCard({ r, card, onHref, onChanged, onShare, onChase }: { r: ReqRef & { no: string }; card: ReqCard | null | undefined; onHref: (h: string) => void; onChanged?: () => void; onShare?: (c: ReqCard) => void; onChase?: (c: ReqCard, pid: string) => void }) {
  const [act, setAct] = useState<"" | "yes" | "no">(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), toast = useToast((s) => s.push);
  const box = "w-full min-w-[230px] rounded-2xl border border-line bg-surface text-ink text-left";
  if (!card) return <div className={`${box} px-3 py-2.5 flex items-center gap-2.5`}>{card === undefined ? <Loader2 size={15} className="animate-spin text-muted" /> : <Lock size={15} className="text-muted shrink-0" />}<span className="min-w-0"><span className="block text-[12.5px] font-medium truncate">{kindLabel(r.kind)} <span className="font-mono">{r.no}</span></span>{card === null ? <span className="block text-[11.5px] text-muted">{tr("คุณไม่มีสิทธิ์ดูรายละเอียดคำขอนี้", "You don't have access to this request", "您无权查看此申请")}</span> : null}</span></div>;
  const c = card;
  async function run(approve: boolean) {
    if (busy) return; setBusy(true); setErr("");
    try {
      const d = decideRequest(c, approve, note), res = await fetch(d.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d.body), signal: AbortSignal.timeout(120_000) }), j = (await res.json().catch(() => ({}))) as { error?: string; warning?: string };
      if (!res.ok) throw Error(j.error ?? `HTTP ${res.status}`);
      setAct(""); setNote("");
      toast({ tone: j.warning ? "warn" : "ok", title: `${approve ? tr("อนุมัติแล้ว", "Approved", "已批准") : tr("ไม่อนุมัติแล้ว", "Rejected", "已拒绝")} · ${c.no}`, ...(j.warning ? { body: j.warning } : {}) });
    } catch (e) { setErr((e as Error).name === "TimeoutError" ? tr("ใช้เวลานานผิดปกติ — ดูสถานะล่าสุดก่อนกดซ้ำ", "Taking too long — check the latest status before retrying", "耗时过长 — 重试前请先查看最新状态") : (e as Error).message); }
    // ไม่ว่าสำเร็จหรือไม่ อ่านสถานะจริงกลับมาเสมอ (อาจมีคนอื่นตัดสินไปก่อน)
    await useChat.getState().loadCards([c]).catch(() => undefined); setBusy(false); onChanged?.();
  }
  const b = "h-9 rounded-xl text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-45";
  return (
    <div data-guide="chat-request-card" className={box}>
      <div className="px-3 pt-2.5 flex items-center gap-2"><span className="text-muted shrink-0"><KindIcon k={c.kind} /></span><span className="min-w-0 flex-1 text-[12.5px] font-semibold truncate">{kindLabel(c.kind, c.reason)}</span><Status c={c} /></div>
      <div className="px-3 pt-1 pb-2.5 space-y-1.5">
        <p className="text-[13px] leading-snug flex flex-wrap items-center gap-x-1.5" translate="no">{c.branch}{c.to ? <><ArrowRight size={13} className="text-muted" />{c.to}</> : null}</p>
        <p className="text-[11.5px] text-muted"><span className="font-mono">{c.no}</span> · {c.mine ? tr("ฉันขอ", "by me", "我申请") : c.by ?? "—"} · {when(c.at)}</p>
        {c.kind === "count" ? <p className="text-[12px]">{c.lines.length ? tr(`ต่าง ${c.lines.length + c.more} จาก ${c.counted ?? 0} รายการ`, `${c.lines.length + c.more} of ${c.counted ?? 0} items differ`, `${c.counted ?? 0} 项中 ${c.lines.length + c.more} 项有差异`) : tr(`ตรงทั้ง ${c.counted ?? 0} รายการ`, `All ${c.counted ?? 0} items match`, `${c.counted ?? 0} 项全部一致`)}</p> : null}
        {c.lines.length ? <ul className="border-t border-line pt-1.5 space-y-0.5">{c.lines.map((l, i) => <li key={i} className="flex gap-2 text-[12px]"><span className="min-w-0 flex-1 truncate" title={`${l.sku} ${l.name}`}>{l.name || l.sku}</span><b className="tnum font-semibold shrink-0">{signed(c.kind, l.qty)}</b></li>)}{c.more ? <li className="text-[11.5px] text-muted">{tr(`และอีก ${c.more} รายการ`, `and ${c.more} more`, `另有 ${c.more} 项`)}</li> : null}</ul> : null}
        {c.amount ? <p className="flex justify-between text-[12px] border-t border-line pt-1.5"><span className="text-muted">{c.kind === "return" ? tr("ยอดคืนเงิน", "Refund", "退款金额") : tr("มูลค่าที่ปรับ", "Value change", "调整金额")}</span><b className="tnum font-semibold">{formatTHB(c.amount, false)}</b></p> : null}
        {c.reason && c.kind === "adjust" ? <p className="text-[12px] text-muted">{tr("เหตุผล", "Reason", "原因")}: {REASON()[c.reason] ?? c.reason}</p> : null}
        {c.note ? <p className="text-[12px] text-muted break-words">“{c.note}”</p> : null}
        {c.status !== "pending" && (c.decidedBy || c.decidedNote) ? <p className="text-[12px] text-muted">{c.decidedBy ? <>{tr("โดย", "by", "由")} {c.decidedBy}{c.decidedAt ? ` · ${when(c.decidedAt)}` : ""}</> : null}{c.decidedNote ? <span className="block break-words">{tr("หมายเหตุ", "Note", "备注")}: {c.decidedNote}</span> : null}</p> : null}
        {c.status === "pending" && !c.can ? <div className="text-[12px] text-muted">{c.self ? <p>{tr("เรื่องของตัวเอง ต้องให้คนอื่นอนุมัติ", "Your own — someone else must approve", "本人事项须由他人审批")}</p> : null}
          {c.approvers.length ? <p className="leading-relaxed">{tr("อนุมัติได้โดย", "Can be approved by", "可审批人")} {c.approvers.map((p, i) => <span key={p.pid}>{i ? ", " : ""}{onChase ? <button type="button" onClick={() => onChase(c, p.pid)} className="text-ink underline underline-offset-2" title={tr("ส่งคำขอนี้ให้เขาในแชท", "Send this request to them in chat", "在聊天中发送给对方")}>{p.name}</button> : p.name}</span>)}{c.approversMore ? ` +${c.approversMore}` : ""}</p> : <p>{tr("ยังไม่มีใครมีสิทธิ์อนุมัติที่สาขานี้ — แจ้งผู้ดูแลระบบ", "No one can approve at this branch yet — tell an admin", "该门店尚无审批人 — 请联系管理员")}</p>}</div> : null}
        {err ? <p role="alert" className="text-[12px] text-danger">{err}</p> : null}
        {act ? <div className="space-y-2 pt-1">
          <input autoFocus value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder={act === "no" ? tr("เหตุผลที่ไม่อนุมัติ (จำเป็น)", "Reason (required)", "拒绝原因（必填）") : tr("หมายเหตุ (ไม่บังคับ)", "Note (optional)", "备注（可选）")} className="w-full h-9 rounded-xl bg-surface2 px-3 text-[12.5px] outline-none focus:ring-2 focus:ring-ink/20" />
          {act === "yes" && c.kind !== "transfer" ? <p className="text-[11.5px] text-muted">{c.kind === "return" ? tr("อนุมัติแล้วระบบคืนเงินและรับของเข้าทันที", "Approving refunds and restocks immediately", "批准后立即退款并入库") : tr("อนุมัติแล้วยอดสต๊อกเปลี่ยนทันที", "Approving changes stock immediately", "批准后立即更改库存")}</p> : null}
          <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => { setAct(""); setErr(""); }} className={clsx(b, "px-3 border border-line hover:bg-surface2")}>{tr("กลับ", "Back", "返回")}</button>
            <button type="button" disabled={busy || (act === "no" && note.trim().length < REJECT_MIN)} onClick={() => void run(act === "yes")} className={clsx(b, "flex-1", act === "yes" ? "bg-ink text-surface" : "bg-danger text-white")}>{busy ? <Loader2 size={14} className="animate-spin" /> : null}{act === "yes" ? tr("ยืนยันอนุมัติ", "Confirm approval", "确认批准") : tr("ยืนยันไม่อนุมัติ", "Confirm rejection", "确认拒绝")}</button></div>
        </div> : c.can ? <div className="flex gap-2 pt-1"><button type="button" onClick={() => setAct("no")} className={clsx(b, "px-3 border border-line hover:bg-surface2")}><X size={14} />{tr("ไม่อนุมัติ", "Reject", "拒绝")}</button><button type="button" onClick={() => setAct("yes")} className={clsx(b, "flex-1 bg-ink text-surface")}><Check size={14} />{tr("อนุมัติ", "Approve", "批准")}</button></div> : null}
      </div>
      <div className="flex border-t border-line text-[12px] text-muted divide-x divide-line">
        <button type="button" onClick={() => onHref(c.href)} className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 hover:text-ink"><ExternalLink size={13} />{tr("ดูฉบับเต็ม", "Open", "查看详情")}</button>
        {onShare ? <button type="button" data-guide="chat-request-share" onClick={() => onShare(c)} className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 hover:text-ink"><Send size={13} />{tr("ส่งเข้าแชท", "Send to chat", "发送到聊天")}</button> : null}
      </div>
    </div>
  );
}

/** การ์ดในข้อความ: อ่านสถานะสด และตามต่อทุก 20 วินาทีระหว่างที่ยังรออนุมัติ */
export function LiveRequest({ r, onHref }: { r: ReqRef & { no: string }; onHref: (h: string) => void }) {
  const k = reqKey(r), card = useChat((s) => s.cards[k]), pending = card === undefined || card?.status === "pending";
  useEffect(() => { if (pending) return pollWhileVisible(() => useChat.getState().loadCards([r]).catch(() => undefined), 20_000, { runNow: true }); }, [k, pending]); // eslint-disable-line react-hooks/exhaustive-deps
  return <RequestCard r={r} card={card} onHref={onHref} />;
}

async function sendTo(pid: string, c: ReqCard) {
  const s = useChat.getState(), j = await chatPost<{ id: string }>({ action: "dm", pid });
  await s.loadThreads(); s.set({ active: j.id, intent: { req: { kind: c.kind, id: c.id, no: c.no } } });
}
/** กล่องคำขอ: รอฉันอนุมัติ / ที่ฉันขอ */
export function RequestsPane({ q, onHref }: { q: string; onHref: (h: string) => void }) {
  const { reqs, loadReqs, set } = useChat(), [tab, setTab] = useState<"wait" | "mine">("wait"), [err, setErr] = useState(""), toast = useToast((s) => s.push);
  const load = useCallback(() => loadReqs().then(() => setErr("")).catch((e) => setErr((e as Error).message)), [loadReqs]);
  useEffect(() => pollWhileVisible(load, 20_000, { runNow: true }), [load]);
  const t = q.trim().toLowerCase(), list = (reqs?.[tab] ?? []).filter((c) => !t || `${c.no} ${c.branch} ${c.to ?? ""} ${c.by ?? ""} ${kindLabel(c.kind, c.reason)} ${c.lines.map((l) => `${l.sku} ${l.name}`).join(" ")}`.toLowerCase().includes(t));
  return (
    <div data-guide="chat-requests" className="px-1.5 space-y-3">
      <div role="tablist" className="flex gap-4 border-b border-line text-[13px]">{([["wait", tr("รอฉันอนุมัติ", "Waiting for me", "待我审批")], ["mine", tr("ที่ฉันขอ", "My requests", "我的申请")]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={clsx("pb-2 -mb-px border-b-2", tab === k ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink")}>{l} <span className="tnum font-normal text-muted">{reqs?.[k].length ?? ""}</span></button>)}</div>
      {err ? <p className="text-[12.5px] text-danger text-center">{err} <button type="button" className="underline" onClick={() => void load()}>{tr("ลองใหม่", "Retry", "重试")}</button></p> : null}
      {!reqs && !err ? <div className="py-10 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></div> : null}
      {list.map((c) => <RequestCard key={reqKey(c)} r={c} card={c} onHref={onHref} onChanged={() => void load()} onShare={(x) => set({ intent: { req: { kind: x.kind, id: x.id, no: x.no } }, filter: "all" })} onChase={(x, pid) => void sendTo(pid, x).catch((e) => toast({ tone: "danger", title: (e as Error).message }))} />)}
      {reqs && !list.length ? <p className="text-center text-[12.5px] text-muted py-10 px-6">{t ? tr("ไม่พบคำขอที่ค้นหา", "No matching requests", "未找到申请") : tab === "wait" ? tr("ไม่มีคำขอที่รอคุณอนุมัติ", "Nothing is waiting for your approval", "没有待您审批的申请") : tr("ยังไม่มีคำขอของคุณใน 7 วันนี้", "You have no requests in the last 7 days", "近 7 天没有您的申请")}</p> : null}
    </div>
  );
}

/** ห้องคู่: เรื่องที่ค้างอยู่กับคนนี้ */
export function PendingWith({ pid, name, onHref, onAttach }: { pid: string; name: string; onHref: (h: string) => void; onAttach: (c: ReqCard) => void }) {
  const [items, setItems] = useState<ReqCard[]>([]), [open, setOpen] = useState(false);
  const load = useCallback(() => chatGet<{ items: ReqCard[] }>({ kind: "requests", with: pid }).then((j) => setItems(j.items)).catch(() => undefined), [pid]);
  useEffect(() => pollWhileVisible(load, 60_000, { runNow: true }), [load]);
  if (!items.length) return null;
  return (
    <div className="border-b border-line shrink-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full px-3.5 h-10 flex items-center gap-2 text-[12.5px] hover:bg-surface2"><span className="min-w-0 flex-1 text-left truncate">{tr("รอ", "Waiting for", "待")} <span translate="no">{name}</span> {tr("อนุมัติ", "to approve:", "审批")} <b className="tnum">{items.length}</b> {tr("เรื่อง", "", "项")}</span><ChevronDown size={14} className={clsx("text-muted transition-transform", open && "rotate-180")} /></button>
      {open ? <div className="max-h-[46vh] overflow-y-auto px-3 pb-3 space-y-2">{items.map((c) => <RequestCard key={reqKey(c)} r={c} card={c} onHref={onHref} onChanged={() => void load()} onShare={(x) => { onAttach(x); setOpen(false); }} />)}</div> : null}
    </div>
  );
}

/** เลือกคำขอมาแนบในห้อง */
export function RequestPicker({ onBack, onPick }: { onBack: () => void; onPick: (c: ReqCard) => void }) {
  const { reqs, loadReqs } = useChat(), [q, setQ] = useState(""), [err, setErr] = useState("");
  useEffect(() => { loadReqs().catch((e) => setErr((e as Error).message)); }, [loadReqs]);
  const list = useMemo(() => { const m = new Map([...(reqs?.wait ?? []), ...(reqs?.mine ?? [])].map((c) => [reqKey(c), c])), t = q.trim().toLowerCase(); return [...m.values()].filter((c) => !t || `${c.no} ${c.branch} ${c.to ?? ""} ${kindLabel(c.kind, c.reason)}`.toLowerCase().includes(t)); }, [reqs, q]);
  return (
    <div className="absolute inset-0 z-20 bg-surface flex flex-col">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><button type="button" aria-label={tr("กลับ", "Back", "返回")} onClick={onBack} className="h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2"><ArrowLeft size={17} /></button><p className="text-[14px] font-semibold">{tr("เลือกคำขอที่จะส่ง", "Choose a request to send", "选择要发送的申请")}</p></header>
      <div className="p-3 relative"><Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-muted" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("เลขที่ สาขา หรือประเภท", "Number, branch or type", "单号、门店或类型")} className="w-full h-10 rounded-xl bg-surface2 pl-9 pr-3 text-[13px] outline-none focus:ring-2 focus:ring-ink/20" /></div>
      <ul className="flex-1 overflow-y-auto px-2 pb-3">
        {err ? <li className="text-center text-danger text-[12.5px] py-6">{err}</li> : !reqs ? <li className="py-8 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></li> : null}
        {list.map((c) => <li key={reqKey(c)}><button type="button" onClick={() => onPick(c)} className="w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2.5 hover:bg-surface2"><span className="text-muted shrink-0"><KindIcon k={c.kind} size={17} /></span><span className="min-w-0 flex-1"><span className="block text-[13px] font-medium truncate">{kindLabel(c.kind, c.reason)} · {c.branch}{c.to ? ` → ${c.to}` : ""}</span><span className="block text-[11.5px] text-muted truncate"><span className="font-mono">{c.no}</span> · {when(c.at)}</span></span><Status c={c} /></button></li>)}
        {reqs && !list.length ? <li className="text-center text-[12.5px] text-muted py-8">{tr("ไม่มีคำขอให้ส่ง", "No requests to send", "没有可发送的申请")}</li> : null}
      </ul>
    </div>
  );
}
