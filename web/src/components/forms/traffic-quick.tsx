"use client";
// บันทึกลูกค้าเข้าร้าน (หน้าร้าน) — แตะครั้งเดียว = 1 กลุ่ม แล้วค่อยเติมรายละเอียดของกลุ่มล่าสุดได้ (ไม่บังคับ)
//   เน็ตหลุดก็ไม่หาย: รายการค้างอยู่ในเครื่องและส่งซ้ำเอง (client_id กันนับซ้ำ) · บิลขายนับเป็นผู้ซื้อให้อัตโนมัติ
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Eye, Heart, Loader2, Minus, Pencil, Plus, ShoppingBag, Trash2, Wrench } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { uuidv4 } from "@/lib/uuid";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import { OUTCOMES, REASONS, SOURCES, dayCells, outcomeText, reasonText, sourceText, sumCells, type Outcome, type SalesCell, type TrafficRow } from "@/lib/traffic";
import { hm } from "@/components/work/count-shared";
import { NotReady, api, dayText, errText } from "./form-text";

type Entry = { client_id: string; branch_id: string; id?: string; at: string; groups: number; people: number; outcome: Outcome; source: string | null; reason: string | null; brand_id: string | null; interest: string; note: string };
type Payload = { ready: boolean; today: string; day: string; rows: TrafficRow[]; closed: { branch_id: string; day: string }[]; sales: SalesCell[] | null; brands: { id: string; name: string }[] };
const ICON: Record<Outcome, typeof Eye> = { bought: ShoppingBag, looking: Eye, interested: Heart, service: Wrench };
const net = (e: unknown) => { const s = (e as { status?: number }).status ?? 0; return s === 0 || s >= 500 || s === 429; };

export function TrafficQuick({ branchId, canLog }: { branchId: string; canLog: boolean }) {
  const L = useL(), toast = useToast(), QK = `shd:traffic:${branchId}`;
  const [d, setD] = useState<Payload | null>(null), [err, setErr] = useState(""), [day, setDay] = useState(() => bkkToday()), [edit, setEdit] = useState<Entry | null>(null), [queue, setQueue] = useState<Entry[]>([]), [list, setList] = useState(false), [busy, setBusy] = useState(false);
  const saving = useRef(false), qRef = useRef<Entry[]>([]), timer = useRef<ReturnType<typeof setTimeout>>();
  const putQ = useCallback((q: Entry[]) => { qRef.current = q; setQueue(q); try { localStorage.setItem(QK, JSON.stringify(q)); } catch { /* ไม่มีที่เก็บ */ } }, [QK]);
  const load = useCallback(async () => { try { setD(await api<Payload>(`/api/traffic?branch_id=${branchId}&day=${day}`)); setErr(""); } catch (e) { setErr(errText(e)); } }, [branchId, day]);
  /** ส่งรายการที่ค้าง — แต่ละแถวมี client_id ส่งซ้ำได้ · ถูกปฏิเสธ (ไม่ใช่เน็ต) = บอกและเอาออก */
  const flush = useCallback(async () => {
    if (saving.current || !qRef.current.length) return; saving.current = true; let sent = false;
    try {
      for (let e = qRef.current[0]; e; e = qRef.current[0]) { // วนจนหมด รวมรายการที่กดเพิ่มระหว่างส่ง
        try {
          const r = await api<{ id: string }>("/api/traffic", { action: "add", ...e }); sent = true;
          const now = qRef.current.find((x) => x.client_id === e.client_id); // แก้รายละเอียดระหว่างส่ง → ส่งตามให้
          putQ(qRef.current.filter((x) => x.client_id !== e.client_id)); setEdit((c) => (c?.client_id === e.client_id ? { ...c, id: r.id } : c));
          if (now && JSON.stringify(now) !== JSON.stringify(e)) await api("/api/traffic", { action: "update", ...now, id: r.id });
        } catch (x) { if (net(x)) break; putQ(qRef.current.filter((y) => y.client_id !== e.client_id)); toast.push({ tone: "danger", title: L("บันทึกไม่ได้", "Not saved", "未保存"), body: errText(x) }); }
      }
    } finally { saving.current = false; }
    if (sent) await load();
  }, [putQ, load, L, toast]);
  useEffect(() => { setD(null); void load(); }, [load]);
  useEffect(() => {
    let q: Entry[] = []; try { q = JSON.parse(localStorage.getItem(QK) ?? "[]") as Entry[]; } catch { /* เสีย เริ่มใหม่ */ }
    putQ(Array.isArray(q) ? q : []); void flush();
    const t = setInterval(() => { if (!document.hidden) void flush(); }, 20_000), on = () => void flush(); window.addEventListener("online", on);
    return () => { clearInterval(t); window.removeEventListener("online", on); };
  }, [QK, putQ, flush]);

  const today = d?.today ?? bkkToday();
  const rows = useMemo(() => {
    const local = queue.map((q) => ({ ...q, id: q.client_id, day: bkkToday(Date.parse(q.at)), hr: 0, by: null, mine: true })) as unknown as TrafficRow[];
    return [...(d?.rows ?? []), ...local];
  }, [d, queue]);
  if (err && !d) return <div className="rounded-2xl border border-line bg-surface p-4 text-[13px]"><p className="text-danger">{err}</p><Button size="sm" className="mt-2" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>;
  if (!d) return <Skeleton className="h-44" />;
  if (!d.ready) return <NotReady />;
  const mine = rows.filter((r) => r.day === day).sort((a, b) => b.at.localeCompare(a.at)), cells = dayCells(rows, d.sales ?? [], d.closed), cell = cells.find((c) => c.day === day), s = sumCells(cells.filter((c) => c.day === day)), n = (o: Outcome) => (o === "bought" ? cell?.buyers ?? 0 : cell?.[o] ?? 0);
  const closed = d.closed.some((c) => c.day === day), days = Array.from({ length: 7 }, (_, i) => dayStr(dayNum(today) - i));

  const add = (outcome: Outcome) => {
    // วันย้อนหลังไม่รู้เวลาจริง → ใช้เที่ยงวันของวันนั้น (บอกไว้บนหน้า)
    const e: Entry = { client_id: uuidv4(), branch_id: branchId, at: day === today ? new Date().toISOString() : new Date(`${day}T12:00:00+07:00`).toISOString(), groups: 1, people: 1, outcome, source: null, reason: null, brand_id: null, interest: "", note: "" };
    putQ([...qRef.current, e]); setEdit(e); void flush();
  };
  const change = (p: Partial<Entry>) => {
    if (!edit) return; const e = { ...edit, ...p }; if (e.people < e.groups) e.people = e.groups; setEdit(e);
    if (qRef.current.some((x) => x.client_id === e.client_id)) { putQ(qRef.current.map((x) => (x.client_id === e.client_id ? e : x))); return; }
    if (!e.id) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void api("/api/traffic", { action: "update", ...e }).then(load).catch((x) => toast.push({ tone: "danger", title: L("แก้ไม่สำเร็จ", "Couldn't update", "修改失败"), body: errText(x) })), 500);
  };
  const remove = async (e: Entry) => {
    if (qRef.current.some((x) => x.client_id === e.client_id)) { putQ(qRef.current.filter((x) => x.client_id !== e.client_id)); setEdit(null); return; }
    if (!e.id) return; clearTimeout(timer.current);
    try { await api("/api/traffic", { action: "remove", id: e.id }); setEdit(null); await load(); } catch (x) { toast.push({ tone: "danger", title: L("ลบไม่สำเร็จ", "Couldn't delete", "删除失败"), body: errText(x) }); }
  };
  const close = async () => { setBusy(true); try { await api("/api/traffic", { action: closed ? "reopen" : "close", branch_id: branchId, day }); await load(); } catch (x) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Couldn't save", "保存失败"), body: errText(x) }); } finally { setBusy(false); } };
  const open = (r: TrafficRow) => setEdit(queue.find((q) => q.client_id === r.id) ?? { client_id: r.id, branch_id: branchId, id: r.id, at: r.at, groups: r.groups, people: r.people, outcome: r.outcome, source: r.source, reason: r.reason, brand_id: r.brand_id, interest: r.interest ?? "", note: r.note ?? "" });
  const chip = (on: boolean) => `h-9 px-3 rounded-full border text-[12.5px] whitespace-nowrap ${on ? "border-brand bg-brand text-brandInk" : "border-line bg-surface hover:bg-surface2"}`;
  const asks = edit && (edit.outcome === "looking" || edit.outcome === "interested");

  return (
    <section data-guide="traffic-quick" className="min-w-0 rounded-2xl border border-line bg-surface p-4 space-y-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-[15px] font-semibold">{L("ลูกค้าเข้าร้าน", "Store visitors", "进店客流")}</h2>
        <div className="flex gap-1 overflow-x-auto no-scrollbar max-w-full sm:ml-auto" role="group" aria-label={L("เลือกวัน", "Pick a day", "选择日期")}>
          {days.map((x) => { const c = cells.find((y) => y.day === x); return <button key={x} type="button" aria-pressed={x === day} onClick={() => { setDay(x); setEdit(null); }} className={`h-9 px-2.5 rounded-xl text-[12px] whitespace-nowrap inline-flex items-center gap-1 ${x === day ? "bg-brand text-brandInk" : "text-muted hover:bg-surface2"}`}>{x === today ? L("วันนี้", "Today", "今天") : dayText(x, L)}{c?.logged ? <Check size={12} aria-label={L("บันทึกแล้ว", "Logged", "已登记")} /> : c?.bills ? <span className="w-1.5 h-1.5 rounded-full bg-warn" title={L("มีบิลแต่ยังไม่ได้บันทึกคนเข้า", "Has bills but no visitors logged", "有单据但未登记客流")} /> : null}</button>; })}
        </div>
      </div>
      {canLog ? (
        <div data-guide="traffic-add" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {OUTCOMES.map((o) => { const I = ICON[o]; return <button key={o} type="button" onClick={() => add(o)} className="min-h-[72px] rounded-2xl border border-line bg-bg px-3 py-2.5 text-left hover:border-brand/50 active:scale-[.98] transition"><span className="flex items-center justify-between"><I size={18} className="text-brand" /><b className="text-[20px] leading-none tnum">{n(o)}</b></span><span className="block mt-2 text-[13px] font-medium">{outcomeText(o, L)}</span></button>; })}
        </div>
      ) : null}
      <p className="text-[12px] text-muted">{L("แตะ 1 ครั้ง = ลูกค้า 1 กลุ่ม บิลขายนับเป็นผู้ซื้อให้เอง ไม่ต้องกดซ้ำ", "One tap = one group. Sales bills count as buyers automatically.", "点一次 = 一组顾客。销售单自动计为购买，无需重复点。")}{day !== today ? ` · ${L("วันย้อนหลังจะลงเวลาเที่ยงวัน", "Past days are logged at noon", "补录按中午 12 点计")}` : ""}</p>
      {edit ? (
        <div data-guide="traffic-detail" className="rounded-2xl bg-surface2/60 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-2"><p className="text-[13.5px] font-medium">{outcomeText(edit.outcome, L)} · {hm(edit.at)}</p>
            <span className="inline-flex items-center gap-1 ml-auto text-[12.5px]"><button type="button" aria-label={L("ลดจำนวนคน", "Fewer people", "减少人数")} disabled={edit.people <= 1} onClick={() => change({ people: edit.people - 1 })} className="w-9 h-9 grid place-items-center rounded-lg border border-line bg-surface disabled:opacity-30"><Minus size={13} /></button><b className="tnum min-w-[56px] text-center">{edit.people} {L("คน", edit.people === 1 ? "person" : "people", "人")}</b><button type="button" aria-label={L("เพิ่มจำนวนคน", "More people", "增加人数")} onClick={() => change({ people: edit.people + 1 })} className="w-9 h-9 grid place-items-center rounded-lg border border-line bg-surface"><Plus size={13} /></button></span></div>
          <Row t={L("มาแบบไหน", "How they came", "如何进店")}>{SOURCES.map((x) => <button key={x} type="button" aria-pressed={edit.source === x} onClick={() => change({ source: edit.source === x ? null : x })} className={chip(edit.source === x)}>{sourceText(x, L)}</button>)}</Row>
          {asks ? <Row t={L("ทำไมยังไม่ซื้อ", "Why not today", "未购买原因")}>{REASONS.map((x) => <button key={x} type="button" aria-pressed={edit.reason === x} onClick={() => change({ reason: edit.reason === x ? null : x })} className={chip(edit.reason === x)}>{reasonText(x, L)}</button>)}</Row> : null}
          {d.brands.length > 1 ? <Row t={L("สนใจแบรนด์", "Interested in", "感兴趣的品牌")}>{d.brands.map((b) => <button key={b.id} type="button" aria-pressed={edit.brand_id === b.id} onClick={() => change({ brand_id: edit.brand_id === b.id ? null : b.id })} className={chip(edit.brand_id === b.id)}>{b.name}</button>)}</Row> : null}
          <input value={edit.interest} maxLength={120} onChange={(e) => change({ interest: e.target.value })} placeholder={L("ถามหารุ่นไหน (ไม่บังคับ)", "Model they asked about (optional)", "询问的型号（可选）")} aria-label={L("รุ่นที่ถามหา", "Model asked about", "询问的型号")} className="input h-10 w-full text-[13.5px]" />
          <div className="flex gap-2"><Button size="sm" variant="primary" onClick={() => setEdit(null)}><Check size={14} />{L("เสร็จ", "Done", "完成")}</Button><Button size="sm" variant="ghost" onClick={() => void remove(edit)}><Trash2 size={14} />{L("กดผิด ลบออก", "Mistake, remove", "误点，删除")}</Button></div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-line text-[13px]">
        <span>{d.sales ? (s.rate !== null ? <>{L("ซื้อ", "Bought", "购买")} <b className="tnum">{s.buyers}</b> {L("จาก", "of", "/")} <b className="tnum">{s.chances}</b> {L("กลุ่ม", "groups", "组")} = <b className="tnum">{Math.round(s.rate * 100)}%</b></> : <span className="text-muted">{L("ยังไม่มีบันทึกของวันนี้", "Nothing logged for this day", "当日暂无登记")}</span>) : <span className="text-muted">{L(`บันทึกแล้ว ${mine.reduce((a, r) => a + r.groups, 0)} กลุ่ม`, `${mine.reduce((a, r) => a + r.groups, 0)} groups logged`, `已登记 ${mine.reduce((a, r) => a + r.groups, 0)} 组`)}</span>}</span>
        {queue.length ? <span className="inline-flex items-center gap-1.5 text-warn text-[12.5px]"><Loader2 size={13} className="animate-spin" />{L(`รอส่ง ${queue.length} รายการ เก็บไว้ในเครื่องแล้ว`, `${queue.length} waiting to send, kept on this device`, `${queue.length} 条待发送，已保存在本机`)}</span> : null}
        <span className="ml-auto flex gap-2">{mine.length ? <Button size="sm" variant="ghost" onClick={() => setList((v) => !v)}>{list ? L("ซ่อนรายการ", "Hide entries", "收起") : L(`ดูที่บันทึก ${mine.length}`, `View ${mine.length} entries`, `查看 ${mine.length} 条`)}</Button> : null}
          {canLog ? <Button data-guide="traffic-close" size="sm" loading={busy} onClick={() => void close()}>{closed ? <Check size={14} className="text-ok" /> : null}{closed ? L("บันทึกครบแล้ว", "Day complete", "当日已完成") : L("วันนี้บันทึกครบแล้ว", "Mark day complete", "标记当日已完成")}</Button> : null}</span>
      </div>
      {list ? <ul className="divide-y divide-line">{mine.map((r) => <li key={r.id} className="flex items-center gap-3 py-2 text-[13px]"><span className="tnum text-muted w-11">{hm(r.at)}</span><span className="flex-1 min-w-0 truncate">{outcomeText(r.outcome, L)}{r.people > 1 ? ` · ${r.people} ${L("คน", "people", "人")}` : ""}{r.source ? ` · ${sourceText(r.source, L)}` : ""}{r.reason ? ` · ${reasonText(r.reason, L)}` : ""}{r.interest ? ` · ${r.interest}` : ""}</span>{canLog && r.mine ? <button type="button" aria-label={L("แก้รายการนี้", "Edit entry", "编辑")} onClick={() => open(r)} className="w-9 h-9 grid place-items-center rounded-lg text-muted hover:bg-surface2"><Pencil size={14} /></button> : null}</li>)}</ul> : null}
    </section>
  );
}
const Row = ({ t, children }: { t: string; children: React.ReactNode }) => <div><p className="text-[12px] text-muted mb-1.5">{t}</p><div className="flex flex-wrap gap-1.5">{children}</div></div>;
