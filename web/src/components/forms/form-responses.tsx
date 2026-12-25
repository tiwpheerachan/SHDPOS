"use client";
// คำตอบของแบบฟอร์ม — สรุปรายข้อ (แท่ง/ค่าเฉลี่ย/คำตอบล่าสุด) และตารางรายชุดส่งออกได้ · เจ้าของกรอกเองได้จากหน้านี้
import { useCallback, useEffect, useMemo, useState } from "react";
import { PencilLine, Trash2 } from "lucide-react";
import { Button, Drawer, Skeleton } from "@/components/ui";
import { StoreGrid, type StoreCol } from "@/components/pos/transfers-grid";
import { GlassTabs } from "@/components/work/count-shared";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { asks, given, missing, type Answers, type FormField, type FormResponse } from "@/lib/forms";
import { uuidv4 } from "@/lib/uuid";
import { FormBody } from "./form-body";
import { ResultCard } from "./result-sheet";
import { resultRows } from "@/lib/form-result";
import { answerText, api, errText, type Lx } from "./form-text";

type Data = { fields: FormField[]; rows: FormResponse[]; people: { id: string; name: string }[]; can: { hide: boolean; fill: boolean } };
const srcText = (s: FormResponse["source"], L: Lx) => ({ branch: L("งานของสาขา", "Store task", "门店任务"), public: L("ลิงก์สาธารณะ", "Public link", "公开链接"), self: L("กรอกเอง", "Filled in by owner", "自行填写") })[s];
const when = (iso: string) => new Date(iso).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });

export function FormResponses({ id, name, version, dirty }: { id: string; name: string; version: number; dirty: boolean }) {
  const L = useL(), toast = useToast(), [days, setDays] = useState(30), [d, setD] = useState<Data | null>(null), [err, setErr] = useState(""), [view, setView] = useState<"sum" | "rows">("sum"), [one, setOne] = useState<FormResponse | null>(null), [fill, setFill] = useState(false), [ask, setAsk] = useState(false), [photos, setPhotos] = useState<Record<string, string[]>>({});
  // รูปของคำตอบจากลิงก์สาธารณะ โหลดตอนเปิดดูทีละใบ
  useEffect(() => { setPhotos({}); if (one?.source !== "public" || !Object.values(one.answers).some((a) => a.files?.length)) return; let on = true; api<{ photos: Record<string, string[]> }>(`/api/forms/responses?form=${id}&photos=${one.id}`).then((j) => { if (on) setPhotos(j.photos); }).catch(() => undefined); return () => { on = false; }; }, [one, id]);
  const load = useCallback(async () => { try { setD(await api<Data>(`/api/forms/responses?form=${id}&days=${days}`)); setErr(""); } catch (e) { setErr(errText(e)); } }, [id, days]);
  useEffect(() => { void load(); }, [load, version]);
  const qs = useMemo(() => (d?.fields ?? []).filter((f) => asks(f) || given(f)), [d]);
  if (err && !d) return <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-[13.5px]"><p>{err}</p><Button size="sm" className="mt-3" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>;
  if (!d) return <Skeleton className="h-60" />;
  const cols: StoreCol<FormResponse>[] = [
    { key: "at", label: L("ส่งเมื่อ", "Sent", "提交时间"), w: 140, text: (r) => r.at, render: (r) => when(r.at) }, { key: "src", label: L("มาจาก", "From", "来源"), w: 130, text: (r) => srcText(r.source, L) },
    { key: "br", label: L("สาขา", "Branch", "门店"), w: 170, text: (r) => r.branch ?? "" }, { key: "by", label: L("คนกรอก", "Filled in by", "填写人"), w: 140, text: (r) => r.by ?? "" },
    ...(d.rows.some((r) => r.pct !== null) ? [{ key: "pct", label: L("คะแนน %", "Score %", "得分 %"), w: 95, type: "number" as const, right: true, text: (r: FormResponse) => (r.pct === null ? "" : String(r.pct)) }] : []),
    ...qs.map((f) => ({ key: `q${f.id}`, label: f.label, w: 190, text: (r: FormResponse) => answerText(f, r.answers[f.id], L) })),
  ];
  const hide = async () => { try { await api("/api/forms/responses", { action: "hide", id: one!.id }); setOne(null); setAsk(false); toast.push({ tone: "ok", title: L("เอาคำตอบออกแล้ว", "Answer removed", "已移除回复") }); await load(); } catch (e) { toast.push({ tone: "danger", title: L("เอาออกไม่สำเร็จ", "Couldn't remove it", "移除失败"), body: errText(e) }); } };
  return (
    <div data-guide="form-responses" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><p className="text-[17px] font-semibold tnum">{L(`${d.rows.length} คำตอบ`, `${d.rows.length} answers`, `${d.rows.length} 份回复`)}</p>
        <select aria-label={L("ช่วงเวลา", "Period", "时间范围")} value={days} onChange={(e) => setDays(Number(e.target.value))} className="input h-9 w-auto text-[13px]">{[7, 30, 90].map((n) => <option key={n} value={n}>{L(`${n} วันล่าสุด`, `Last ${n} days`, `最近 ${n} 天`)}</option>)}</select>
        <GlassTabs size="sm" value={view} onChange={setView} items={[{ key: "sum", label: L("สรุปรายข้อ", "By question", "按题汇总") }, { key: "rows", label: L("ทีละคำตอบ", "One by one", "逐份查看") }]} />
        {d.can.fill ? <Button size="sm" className="ml-auto" disabled={dirty} title={dirty ? L("บันทึกฟอร์มก่อน", "Save the form first", "请先保存表单") : undefined} onClick={() => setFill(true)}><PencilLine size={14} />{L("กรอกเอง", "Fill it in", "自行填写")}</Button> : null}</div>
      {!d.rows.length ? <p className="rounded-2xl border border-line bg-surface px-4 py-10 text-center text-[13.5px] text-muted">{L("ยังไม่มีคำตอบในช่วงนี้", "No answers in this period", "此期间暂无回复")}</p>
        : view === "rows" ? <StoreGrid<FormResponse> id="form-responses" cols={cols} rows={d.rows} rowKey={(r) => r.id} onRowClick={(r) => { setAsk(false); setOne(r); }} exportName="form-responses" exportTitle={name} />
          : <div className="grid lg:grid-cols-2 gap-3">{qs.map((f) => <Sum key={f.id} f={f} rows={d.rows} />)}</div>}
      <Drawer open={!!one} onClose={() => setOne(null)} width="lg" title={one ? one.by ?? srcText(one.source, L) : ""} subtitle={one ? `${when(one.at)} · ${one.branch ?? srcText(one.source, L)}${one.pct !== null ? ` · ${one.pct}%` : ""}` : ""}
        footer={one && one.source !== "branch" && d.can.hide ? <div className="flex w-full items-center justify-end gap-2 text-[13px]">{ask ? <><span className="mr-auto">{L("คำตอบนี้จะไม่ถูกนับในสรุป", "It won't be counted in the summary", "将不再计入汇总")}</span><Button size="sm" variant="ghost" onClick={() => setAsk(false)}>{L("ไม่เอาออก", "Keep it", "保留")}</Button><Button size="sm" variant="danger" onClick={() => void hide()}>{L("เอาออก", "Remove", "移除")}</Button></> : <Button size="sm" variant="ghost" onClick={() => setAsk(true)}><Trash2 size={14} />{L("เอาคำตอบนี้ออก", "Remove this answer", "移除此回复")}</Button>}</div> : undefined}>
        {one ? <div className="p-5 space-y-3">{one.run_id ? <a href={`/pos/forms/${one.run_id}`} className="text-[13px] text-brand hover:underline">{L("เปิดใบเต็มพร้อมรูป", "Open the full result with photos", "打开完整结果（含照片）")}</a> : null}{one.run_id ? <FormBody readOnly fields={d.fields} answers={one.answers} auto={givenOf(d.fields, one.answers)} />
          : <ResultCard min={0.42} r={{ form: name, branch: one.branch, brand: null, day: new Date(Date.parse(one.at) + 7 * 3600_000).toISOString().slice(0, 10), by: one.by, at: one.at, reviewed_by: null, score: null, rows: resultRows({ fields: d.fields.filter((f) => f.type !== "auto" && (f.type !== "photo" || one.source === "public")), answers: one.answers, photos, auto: givenOf(d.fields, one.answers) }) }} />}</div> : null}
      </Drawer>
      {fill ? <SelfFill id={id} name={name} version={version} d={d} close={() => setFill(false)} done={() => { setFill(false); void load(); }} /> : null}
    </div>
  );
}

function Sum({ f, rows }: { f: FormField; rows: FormResponse[] }) {
  const L = useL(), got = rows.filter((r) => { const v = r.answers[f.id]?.v; return v !== undefined && v !== null && v !== ""; }), bars = ["check", "score", "choice", "multi", "person"].includes(f.type), k100 = f.pct && f.type === "calc" ? 100 : 1, nums = got.map((r) => Number(r.answers[f.id].v) * k100).filter(Number.isFinite);
  const tally = new Map<string, number>(); if (bars) { for (const o of f.type === "check" ? ["pass", "fail", "na"] : f.type === "score" ? Array.from({ length: f.max ?? 5 }, (_, i) => String(i + 1)) : f.options ?? []) tally.set(o, 0); for (const r of got) for (const v of f.type === "person" ? [r.answers[f.id].t ?? "—"] : String(r.answers[f.id].v).split("\n")) tally.set(v, (tally.get(v) ?? 0) + 1); }
  const list = [...tally], top = Math.max(1, ...list.map((x) => x[1])), avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null, name = (k: string) => (f.type === "check" ? answerText(f, { v: k }, L) : k), num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 min-w-0"><h4 className="text-[13.5px] font-medium leading-snug">{f.label}</h4><p className="text-[12px] text-muted tnum mb-2.5">{L(`ตอบ ${got.length} คน`, `${got.length} answered`, `${got.length} 人回答`)}{f.type === "score" && avg !== null ? ` · ${L("เฉลี่ย", "average", "平均")} ${num(avg)}/${f.max ?? 5}` : ""}</p>
      {!got.length ? <p className="text-[13px] text-muted">{f.type === "photo" ? L("ดูรูปได้ในแต่ละคำตอบ", "See photos in each answer", "请在各回复中查看照片") : L("ยังไม่มีคนตอบข้อนี้", "No one answered this", "无人回答此题")}</p>
        : bars ? <ul className="space-y-1.5">{list.slice(0, 12).map(([k, n]) => <li key={k} className="grid grid-cols-[minmax(70px,38%)_1fr_auto] items-center gap-2.5 text-[12.5px]"><span className="truncate" title={name(k)}>{name(k)}</span><span className="h-3.5"><span className="block h-full rounded-r" style={{ width: `${(n / top) * 100}%`, minWidth: n ? 3 : 0, background: "rgb(var(--viz-1))" }} /></span><span className="tnum text-muted">{n} <span className="text-[11.5px]">({Math.round((n / got.length) * 100)}%)</span></span></li>)}{list.length > 12 ? <li className="text-[12px] text-muted">{L(`และอีก ${list.length - 12} คำตอบ ดูในตาราง`, `${list.length - 12} more in the table`, `另有 ${list.length - 12} 项见表格`)}</li> : null}</ul>
          : f.type === "number" || (given(f) && !f.words) ? <dl className="flex gap-6 text-[13px]">{([[L("เฉลี่ย", "Average", "平均"), avg ?? 0], [L("ต่ำสุด", "Lowest", "最低"), Math.min(...nums)], [L("สูงสุด", "Highest", "最高"), Math.max(...nums)]] as [string, number][]).map(([k, v]) => <div key={k}><dt className="text-[12px] text-muted">{k}</dt><dd className="text-[17px] font-semibold tnum">{num(v)}{f.unit || f.pct ? <span className="text-[12px] font-normal text-muted"> {f.unit ?? "%"}</span> : null}</dd></div>)}</dl>
            : <ul className="divide-y divide-line max-h-[210px] overflow-y-auto">{got.slice(0, 20).map((r) => <li key={r.id} className="py-1.5 text-[13px]"><span className="whitespace-pre-wrap break-words">{answerText(f, r.answers[f.id], L)}</span><span className="text-[11.5px] text-muted"> · {r.branch ?? r.by ?? when(r.at)}</span></li>)}</ul>}
    </section>
  );
}

function SelfFill({ id, name, version, d, close, done }: { id: string; name: string; version: number; d: Data; close: () => void; done: () => void }) {
  const L = useL(), toast = useToast(), [a, setA] = useState<Answers>({}), [lack, setLack] = useState(false), [busy, setBusy] = useState(false), [cid] = useState(uuidv4);
  // ไม่ได้ผูกกับงานของสาขา: ไม่มียอดขายให้เติมและไม่มีที่เก็บรูป
  const fields = d.fields.filter((f) => !given(f) && f.type !== "photo").map((f) => (f.photo_on_fail || f.photo_must ? { ...f, photo_on_fail: undefined, photo_must: undefined } : f)), left = fields.find((f) => missing(f, a)), cut = d.fields.length - fields.length;
  const send = async () => { if (left) { setLack(true); document.getElementById(`q-${left.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; } setBusy(true); try { await api("/api/forms/responses", { action: "fill", form_id: id, client_id: cid, form_version: version, answers: a }); toast.push({ tone: "ok", title: L("บันทึกคำตอบแล้ว", "Answers saved", "已保存回复") }); done(); } catch (e) { toast.push({ tone: "danger", title: L("ยังส่งไม่ได้", "Not sent", "未提交"), body: errText(e) }); setBusy(false); } };
  return <Drawer open onClose={close} width="lg" title={name} subtitle={L("กรอกเอง ไม่ผูกกับสาขา", "Filled in by you, not tied to a branch", "自行填写，不关联门店")} footer={<div className="flex w-full justify-end gap-2"><Button variant="ghost" onClick={close}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={busy} onClick={() => void send()}>{L("บันทึกคำตอบ", "Save answers", "保存回复")}</Button></div>}><div className="p-5 space-y-3">{cut ? <p className="text-[12.5px] text-muted">{L(`ข้ามรูปถ่ายและตัวเลขจากระบบ ${cut} ข้อ มีเฉพาะตอนมอบเป็นงานให้สาขา`, `${cut} photo or system items are skipped; they only work in store tasks`, `已跳过 ${cut} 个照片或系统数据项，仅门店任务可用`)}</p> : null}<FormBody fields={fields} answers={a} people={d.people} showMissing={lack} onAnswer={(k, v) => setA((x) => ({ ...x, [k]: v }))} /></div></Drawer>;
}
/** ค่าของข้อที่พนักงานไม่ได้กรอก เก็บรวมอยู่ในคำตอบที่ส่งแล้ว */
const givenOf = (fields: FormField[], a: Answers) => Object.fromEntries(fields.filter(given).map((f) => [f.id, a[f.id]?.v ?? null]));
