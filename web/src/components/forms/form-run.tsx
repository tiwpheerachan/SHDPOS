"use client";
// งานประเมิน 1 งาน — กรอก (คำตอบเก็บในเครื่องจนส่งสำเร็จ) · ดูผล · หัวหน้าตรวจ/ส่งกลับ/สร้างงานแก้ไข
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ClipboardList, RotateCcw, Check } from "lucide-react";
import { Badge, Button, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { uuidv4 } from "@/lib/uuid";
import { workWrite } from "@/lib/work";
import { asks, missing, photoNeed, visible, wantsPhoto, type Answer, type Answers, type FormFile, type FormRunDetail } from "@/lib/forms";
import { FormBody } from "./form-body";
import { DailyFill, belowSheet } from "./daily-fill";
import { compute } from "@/lib/form-calc";
import { DailySheetCard } from "./daily-sheet-view";
import { ResultCard } from "./result-sheet";
import { ShareResult } from "./share-result";
import { SendMore, SendTo, useSendInfo } from "./send-to";
import { GlassTabs } from "@/components/work/count-shared";
import { resultRows } from "@/lib/form-result";
import type { DailyReport } from "@/lib/daily-report";
import { PHASE_TONE, NotReady, ShareButtons, api, assetUrl, dayText, errText, phaseText, runLink, shrink, slotText, teamLink } from "./form-text";

type Detail = FormRunDetail & { ready: boolean };
export function FormRunView({ id, onChanged, sticky = true, page, link, who }: { id: string; onChanged?: () => void; sticky?: boolean; /** เปิดจากลิงก์ของทีม /f/… (นอกแอป) */ link?: boolean; /** รหัสคนกรอก (เครื่องที่ไม่ได้เปิดแอปไว้) */ who?: string; /** เปิดเต็มหน้า (ไม่ใช่แผงขวา): มีพื้นขาวและสารบัญด้านข้าง */ page?: boolean }) {
  const L = useL(), toast = useToast(), emp = useSession((s) => s.employee?.id), me = who ?? emp ?? "-", KEY = `shd:form:${me}:${id}`;
  const [d, setD] = useState<Detail | null>(null), [err, setErr] = useState(""), [ans, setAns] = useState<Answers>({}), [files, setFiles] = useState<FormFile[]>([]);
  const [busy, setBusy] = useState<string | null>(null), [upField, setUpField] = useState<string | null>(null), [lack, setLack] = useState(false), [note, setNote] = useState(""), [asked, setAsked] = useState(false), [task, setTask] = useState<"" | "done">("");
  const cid = useRef(uuidv4()), [saved, setSaved] = useState(false), [sheet, setSheet] = useState<DailyReport | null>(null), [filled, setFilled] = useState(false), [look, setLook] = useState<"answers" | "sheet">("answers"), [base, setBase] = useState<DailyReport | null>(null), [mode, setMode] = useState<"sheet" | "form">("form");

  const [to, setTo] = useState<string[]>([]), toRef = useRef(to), { info: sendInfo, reload: reloadSend } = useSendInfo(id, !!d?.ready && (!!d.submission || d.can.fill), d?.submission?.id ?? null);
  // คนที่เลือกไว้ในร่าง แต่ตอนนี้รับผลไม่ได้แล้ว: เอาออกให้ ไม่ให้การส่งติดขัด
  useEffect(() => { if (sendInfo?.ready) setTo((v) => { const ok = new Set(sendInfo.people.map((p) => p.id)), n = v.filter((x) => ok.has(x) && !sendInfo.fixed.includes(x)); return n.length === v.length ? v : n; }); }, [sendInfo]);
  toRef.current = to;
  const load = useCallback(async (keep = false) => {
    try {
      const j = await api<Detail>(`/api/forms?run=${id}`); setD(j); setErr("");
      if (!j.ready) return;
      setFiles(j.files);
      if (j.submission) { try { localStorage.removeItem(KEY); } catch { /* ไม่มีที่เก็บ */ } setAns(j.answers); if (j.run.layout === "daily_sales") api<{ reports: DailyReport[] }>(`/api/forms/report?run=${id}`).then((x) => setSheet(x.reports?.[0] ?? null)).catch(() => setSheet(null)); return; }
      setSheet(null);
      // กรอกบนใบ: จอแคบเริ่มที่แบบเรียงข้อ (สลับได้) · โหลดใบไม่ได้ก็กรอกแบบเรียงข้อ
      if (!keep && j.can.fill && j.run.layout === "daily_sales" && j.style === "sheet") { setMode(window.matchMedia("(min-width: 860px)").matches ? "sheet" : "form"); void api<{ reports: DailyReport[] }>(`/api/forms/report?run=${id}`).then((x) => setBase(x.reports?.[0] ?? null)).catch(() => setBase(null)); }
      let a = j.answers; const pre = Object.entries(j.prefill ?? {}); if (pre.length) { a = { ...Object.fromEntries(pre.map(([k, v]) => [k, { v }])), ...a }; setFilled(j.fields.some((f) => ["visits", "looking", "lost"].includes(f.prefill ?? "") && j.prefill?.[f.id] !== undefined)); }
      try { const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as { a: Answers; cid: string; to?: string[] } | null; if (x?.a) { a = x.a; if (!keep) setTo(x.to ?? []); setFilled(false); cid.current = x.cid; setSaved(true); } } catch { /* ร่างเสีย เริ่มใหม่ */ }
      const have = new Set(j.files.map((x) => x.id)); a = Object.fromEntries(Object.entries(a).map(([k, x]) => [k, x.files ? { ...x, files: x.files.filter((y) => have.has(y)) } : x])); // รูปที่ถูกลบจากเครื่องอื่น ไม่นับว่าแนบแล้ว
      if (!keep) setAns(a);
    } catch (e) { setErr(errText(e)); }
  }, [id, KEY]);
  useEffect(() => { void load(); }, [load]);

  const change = (f: (a: Answers) => Answers) => setAns((a) => { const n = f(a); try { localStorage.setItem(KEY, JSON.stringify({ a: n, cid: cid.current, to: toRef.current })); setSaved(true); } catch { setSaved(false); } return n; });
  const choose = (v: string[]) => { setTo(v); toRef.current = v; change((a) => a); };
  const upload = async (field: string, list: File[]) => {
    setUpField(field);
    for (const f of list) {
      try { const fd = new FormData(); fd.set("run_id", id); fd.set("field_id", field); fd.set("file", await shrink(f)); const j = await api<{ file: FormFile }>("/api/forms/files", fd); setFiles((x) => [...x, j.file]); change((a) => ({ ...a, [field]: { ...a[field], files: [...(a[field]?.files ?? []), j.file.id] } })); }
      catch (e) { toast.push({ tone: "danger", title: L("แนบรูปไม่สำเร็จ", "Couldn't add photo", "照片添加失败"), body: errText(e) }); break; }
    }
    setUpField(null);
  };
  const remove = async (f: FormFile) => {
    try { await api(`/api/forms/files?id=${f.id}`, undefined, "DELETE"); setFiles((x) => x.filter((y) => y.id !== f.id)); change((a) => ({ ...a, [f.field_id]: { ...a[f.field_id], files: (a[f.field_id]?.files ?? []).filter((y) => y !== f.id) } })); }
    catch (e) { toast.push({ tone: "danger", title: L("ลบรูปไม่สำเร็จ", "Couldn't remove photo", "删除失败"), body: errText(e) }); }
  };
  const auto = useMemo(() => (d?.metrics ? compute(d.fields, ans, { day: d.run.run_date, metrics: d.metrics }).out : d?.auto ?? {}), [d, ans]);
  if (err && !d) return <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-[13.5px]"><p>{err}</p><Button size="sm" className="mt-3" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>;
  if (!d) return <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>;
  if (!d.ready) return <NotReady />;
  const { run, submission: s } = d, qs = d.fields.filter((f) => asks(f) && visible(f, ans)), must = qs.filter((f) => f.required || missing(f, ans)), left = must.filter((f) => missing(f, ans)), fill = d.can.fill;
  const slotV = (k: string) => { const f = d.fields.find((x) => x.slot === k), v = f ? ans[f.id]?.v : null; return v === undefined || v === null || v === "" ? null : Number(v); }, wi = slotV("walkins"), as = slotV("assisted"), un = slotV("unassisted"), off = wi !== null && as !== null && un !== null && as + un !== wi;
  const pics = fill ? qs.filter(wantsPhoto) : [], heads = d.fields.flatMap((f, i) => { if (f.type !== "section") return []; const end = d.fields.findIndex((x, k) => k > i && x.type === "section"), in_ = d.fields.slice(i + 1, end < 0 ? undefined : end).filter((x) => must.includes(x)); return [{ id: f.id, label: f.label, all: in_.length, left: in_.filter((x) => missing(x, ans)).length }]; });
  const onSheet = fill && !!base && mode === "sheet", boxed = d.style === "sheet" && run.layout === "standard", nav = !!page && heads.length > 1 && !onSheet;
  const early = Date.now() < Date.parse(run.starts_at) - 12 * 3600_000;

  const photos: Record<string, string[]> = {}; for (const f of files) if (f.url) (photos[f.field_id] ??= []).push(f.url);
  const shareBtn = d.can.share ? <ShareResult runId={id} title={`${run.form_name} · ${run.branch_name} · ${dayText(run.run_date, L)}`} sales={run.layout === "daily_sales"} /> : null;
  const submit = async () => {
    if (left.length) { setLack(true); document.getElementById(`q-${left[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setBusy("submit");
    try { await api("/api/forms", { action: "submit", run_id: id, client_id: cid.current, form_version: d.form.version, answers: ans, ...(to.length ? { to } : {}) }); toast.push({ tone: "ok", title: L("ส่งแล้ว", "Submitted", "已提交") }); window.dispatchEvent(new Event("shd:work-changed")); await load(); window.scrollTo({ top: 0 }); onChanged?.(); }
    catch (e) { const st = (e as { status?: number }).status; toast.push({ tone: "danger", title: L("ยังส่งไม่ได้ คำตอบยังอยู่", "Not sent; your answers are kept", "未提交，答案已保留"), body: errText(e) }); if (st === 409) await load(true); }
    finally { setBusy(null); }
  };
  const review = async (result: "ok" | "return") => {
    setBusy(result);
    try { await api("/api/forms", { action: "review", run_id: id, result, note }); toast.push({ tone: "ok", title: result === "ok" ? L("ตรวจแล้ว", "Reviewed", "已审核") : L("ส่งกลับให้พนักงานแล้ว", "Sent back to staff", "已退回员工") }); setNote(""); setAsked(false); window.dispatchEvent(new Event("shd:work-changed")); await load(); onChanged?.(); }
    catch (e) { toast.push({ tone: "danger", title: L("บันทึกไม่สำเร็จ", "Couldn't save", "保存失败"), body: errText(e) }); } finally { setBusy(null); }
  };
  const makeTask = async () => {
    if (!s) return; setBusy("task");
    const bad = d.fields.filter((f) => s.failed.includes(f.id)), due = new Date(Date.now() + 24 * 3600_000).toISOString();
    try { await workWrite({ action: "save", id: uuidv4(), version: 0, patch: { branch_id: run.branch_id, title: L(`แก้ไขจากผลประเมิน: ${run.form_name}`, `Fix from ${run.form_name}`, `整改：${run.form_name}`).slice(0, 200), description: `${bad.map((f) => `• ${f.label}${ans[f.id]?.note ? ` (${ans[f.id]!.note})` : ""}`).join("\n")}\n\n${window.location.origin}${runLink(id)}`, assigned_to: s.filled_by_id, priority: s.passed === false ? "high" : "normal", due_at: due } }); setTask("done"); toast.push({ tone: "ok", title: L(`สร้างงานให้ ${run.by} แล้ว ครบกำหนดพรุ่งนี้`, `Task created for ${run.by}, due tomorrow`, `已为 ${run.by} 创建任务，明日到期`) }); }
    catch (e) { toast.push({ tone: "danger", title: L("สร้างงานไม่สำเร็จ", "Couldn't create task", "创建任务失败"), body: errText(e) }); } finally { setBusy(null); }
  };
  return (
    <div className={nav ? "lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10" : ""}>
      {nav ? <nav aria-label={L("หัวข้อในฟอร์ม", "Sections", "章节")} className="hidden lg:block"><ol className="sticky top-6 space-y-0.5 pt-1">{heads.map((h) => <li key={h.id}><button type="button" onClick={() => document.getElementById(`s-${h.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })} className="w-full flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13.5px] hover:bg-surface2/70"><span aria-hidden className={`mt-0.5 w-4 h-4 shrink-0 rounded-full grid place-items-center ${fill && h.all && !h.left ? "bg-ok text-white" : "ring-[1.5px] ring-inset ring-muted/40"}`}>{fill && h.all && !h.left ? <Check size={10} strokeWidth={3.5} /> : null}</span><span className="min-w-0 flex-1 leading-snug">{h.label}</span>{fill && h.left ? <span className="tnum text-[12px] text-muted pt-px" aria-label={L(`เหลือ ${h.left} ข้อ`, `${h.left} left`, `剩余 ${h.left} 题`)}>{h.left}</span> : null}</button></li>)}</ol></nav> : null}
    <div className={`min-w-0 space-y-5 ${page && !nav ? `mx-auto ${onSheet ? "max-w-[980px]" : boxed ? "max-w-[900px]" : "max-w-[760px]"}` : ""}`}>
      <header className="space-y-2.5">
        {d.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={assetUrl(d.cover)} alt="" className="w-full aspect-[4/1] object-cover rounded-2xl" /> : null}
        <div className="flex flex-wrap items-center gap-2"><h2 className={`${page ? "text-[26px] tracking-[-.015em]" : "text-[19px]"} font-semibold leading-tight`}>{run.form_name}</h2><Badge tone={PHASE_TONE[run.phase]}>{phaseText(run.phase, L)}</Badge>{run.late && run.phase !== "overdue" ? <Badge tone="warn">{L("ช้ากว่ากำหนด", "Late", "迟交")}</Badge> : null}</div>
        <p className="text-[13px] text-muted">{run.branch_name} · {dayText(run.run_date, L)} {slotText(run, L)}{run.plan_name && run.plan_name !== run.form_name ? ` · ${run.plan_name}` : ""}</p>
        {d.makers?.length || d.to?.length ? <p data-guide="run-people" className="flex flex-wrap gap-x-5 gap-y-0.5 text-[13px]">{d.makers?.length ? <span><span className="text-muted">{L("สั่งงานโดย", "Assigned by", "分派人")}</span> {d.makers.join(", ")}</span> : null}{run.people?.length ? <span><span className="text-muted">{L("ให้", "To", "给")}</span> {run.people.map((p) => p.name).join(", ")}</span> : null}{d.to?.length ? <span><span className="text-muted">{s ? L("ส่งผลให้แล้ว", "Result sent to", "结果已发送给") : L("ผลจะส่งให้", "Result goes to", "结果将发送给")}</span> {d.to.slice(0, 4).join(", ")}{d.to.length > 4 ? ` +${d.to.length - 4}` : ""}</span> : null}</p> : null}
        {d.form.description && !s ? <p className="text-[14px] whitespace-pre-wrap">{d.form.description}</p> : null}
        {pics.length ? <p className="text-[13px] flex items-center gap-1.5"><Camera size={14} aria-hidden />{L(`มี ${pics.length} ข้อที่ต้องถ่ายรูป รวมอย่างน้อย ${pics.reduce((n, f) => n + photoNeed(f, ans[f.id]), 0)} รูป`, `${pics.length} item(s) need photos, at least ${pics.reduce((n, f) => n + photoNeed(f, ans[f.id]), 0)} in total`, `${pics.length} 题需拍照，共至少 ${pics.reduce((n, f) => n + photoNeed(f, ans[f.id]), 0)} 张`)}</p> : null}
        {run.note && !s ? <p className="text-[13px] rounded-xl bg-surface2/70 px-3 py-2">{L("หัวหน้าบอกว่า", "From your manager", "主管留言")}: {run.note}</p> : null}
        {run.return_note ? <p className="text-[13.5px] rounded-xl border border-warn/30 bg-warn/10 px-3 py-2.5"><b>{L("ส่งกลับให้แก้", "Sent back", "退回修改")}:</b> {run.return_note}</p> : null}
        {run.phase === "cancelled" ? <p className="text-[13px] text-muted">{L("ยกเลิกเพราะ", "Cancelled because", "取消原因")}: {run.cancel_reason}</p> : null}
        <ShareButtons noChat={link} copy={teamLink(run.form_id, { run: id })} href={runLink(id)} label={`${run.form_name} · ${run.branch_name} · ${dayText(run.run_date, L)}`} />
      </header>
      {s ? (
        <section data-guide="form-result" className={`rounded-2xl border px-4 py-3.5 ${s.passed === false ? "border-danger/30 bg-danger/5" : "border-line bg-surface"}`}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {s.pct !== null ? <span className="text-[30px] leading-none font-semibold tnum">{s.pct}%</span> : null}
            <span className={`text-[14px] font-medium ${s.passed === false ? "text-danger" : s.passed ? "text-ok" : ""}`}>{s.passed === null ? L("ฟอร์มนี้ไม่มีคะแนน", "This form isn't scored", "此表单不计分") : s.passed ? L("ผ่าน", "Passed", "合格") : L("ไม่ผ่าน", "Not passed", "不合格")}</span>
            {s.pct !== null ? <span className="text-[12.5px] text-muted tnum">{L(`${s.score}/${s.max} คะแนน · เกณฑ์ ${d.form.pass_pct}%`, `${s.score}/${s.max} points · pass at ${d.form.pass_pct}%`, `${s.score}/${s.max} 分 · 合格线 ${d.form.pass_pct}%`)}</span> : null}
          </div>
          <p className="text-[12.5px] text-muted mt-1.5">{L("กรอกโดย", "Filled in by", "填写人")} {run.by} · {run.at ? new Date(run.at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}{s.reviewed_by ? ` · ${L("ตรวจโดย", "Reviewed by", "审核人")} ${s.reviewed_by}` : ""}</p>
          {s.review_note ? <p className="text-[13px] mt-1.5">{s.review_note}</p> : null}
          {s.failed.length ? <p className="text-[13px] mt-2">{L("ต้องแก้", "To fix", "需整改")}: {d.fields.filter((f) => s.failed.includes(f.id)).map((f) => f.label).join(" · ")}</p> : null}
          {d.can.review || (d.can.plan && s.failed.length) ? (
            <div data-guide="form-review" className="mt-3 pt-3 border-t border-line space-y-2.5">
              {asked ? <input autoFocus value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder={L("บอกพนักงานว่าต้องแก้อะไร", "Tell staff what to fix", "告诉员工需修改什么")} className="input h-10 w-full text-[13.5px]" /> : null}
              <div className="flex flex-wrap gap-2">
                {d.can.review ? <><Button variant="primary" size="sm" loading={busy === "ok"} disabled={!!busy || asked} onClick={() => void review("ok")}><Check size={14} />{L("ตรวจแล้ว ผลเรียบร้อย", "Mark as reviewed", "审核通过")}</Button>
                  <Button size="sm" loading={busy === "return"} disabled={!!busy || (asked && note.trim().length < 3)} onClick={() => (asked ? void review("return") : setAsked(true))}><RotateCcw size={14} />{asked ? L("ยืนยันส่งกลับ", "Confirm send back", "确认退回") : L("ส่งกลับให้แก้", "Send back", "退回修改")}</Button>
                  {asked ? <Button size="sm" variant="ghost" onClick={() => { setAsked(false); setNote(""); }}>{L("ยกเลิก", "Cancel", "取消")}</Button> : null}</> : null}
                {s.failed.length && !asked ? <Button size="sm" loading={busy === "task"} disabled={!!busy || task === "done"} onClick={() => void makeTask()}><ClipboardList size={14} />{task === "done" ? L("สร้างงานแล้ว", "Task created", "任务已创建") : L(`สร้างงานแก้ไข ${s.failed.length} ข้อ`, `Create a task for ${s.failed.length} item(s)`, `为 ${s.failed.length} 项创建任务`)}</Button> : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
      {s && sendInfo?.ready && sendInfo.can ? <SendMore run={id} info={sendInfo} branch={run.branch_id} branchName={run.branch_name} reload={reloadSend} done={() => void load(true)} /> : null}
      {s && sheet ? <DailySheetCard r={sheet} actions={shareBtn} /> : null}
      {s && run.layout !== "daily_sales" ? <GlassTabs size="sm" value={look} onChange={setLook} items={[{ key: "answers", label: L("คำตอบ", "Answers", "答案") }, { key: "sheet", label: L("ใบ A4", "A4 sheet", "A4 单据"), "data-guide": "result-a4" }]} /> : null}
      {s && look === "sheet" && run.layout !== "daily_sales" ? <ResultCard min={0.42} actions={shareBtn} r={{ form: run.form_name, branch: run.branch_name, brand: null, day: run.run_date, by: run.by, at: run.at, reviewed_by: s.reviewed_by, score: s.pct === null ? null : { pct: s.pct, score: s.score, max: s.max, passed: s.passed, pass_pct: d.form.pass_pct }, style: d.style, rows: resultRows({ fields: d.fields, answers: d.answers, auto: d.auto, failed: s.failed, photos }) }} /> : null}
      {fill && filled ? <p className="text-[12.5px] rounded-xl bg-surface2/70 px-3 py-2">{L("เติมจำนวนลูกค้าจากที่แตะบันทึกไว้วันนี้ให้แล้ว แก้ได้ทุกช่อง", "Visitor numbers are filled in from today's taps. You can change any of them.", "已根据今日登记自动填入客流，均可修改")}</p> : null}
      {fill && base ? <GlassTabs size="sm" value={mode} onChange={setMode} items={[{ key: "sheet", label: L("กรอกบนใบ", "Fill in on the sheet", "在单据上填写"), "data-guide": "fill-mode" }, { key: "form", label: L("กรอกทีละข้อ", "One question at a time", "逐题填写") }]} /> : null}
      {onSheet ? <DailyFill fields={d.fields} answers={ans} base={base!} showMissing={lack} onAnswer={(k, a) => change((x) => ({ ...x, [k]: a }))} /> : null}
      <div hidden={(!!s && look === "sheet" && run.layout !== "daily_sales") || (onSheet && !d.fields.some(belowSheet))} className={page ? "rounded-[26px] bg-surface px-5 py-7 sm:px-9 sm:py-9" : "pt-2"}><FormBody grid={boxed} fields={onSheet ? d.fields.filter(belowSheet) : d.fields} answers={ans} auto={auto} files={files} people={d.people} readOnly={!fill} failed={s?.failed} showMissing={lack} busyField={upField} onUpload={fill ? (f, l) => void upload(f, l) : undefined} onRemove={(f) => void remove(f)} onAnswer={(k: string, a: Answer) => change((x) => ({ ...x, [k]: a }))} /></div>
      {fill && off ? <p className="text-[13px] text-warn">{L(`ดูแลแล้ว ${as} + ไม่ได้ดูแล ${un} ไม่เท่ากับลูกค้าเข้าร้าน ${wi} ตรวจอีกครั้งก่อนส่ง`, `Assisted ${as} + unassisted ${un} doesn't match ${wi} visitors. Check before submitting.`, `已接待 ${as} + 未接待 ${un} 与客流 ${wi} 不一致，提交前请核对`)}</p> : null}
      {fill && sendInfo?.ready && sendInfo.can ? <SendTo info={sendInfo} branch={run.branch_id} branchName={run.branch_name} value={to} onChange={choose} reload={reloadSend} /> : null}
      {fill ? (
        <footer data-guide="form-submit" className={`${sticky ? "sticky bottom-3 z-10" : ""} rounded-[20px] bg-surface ring-1 ring-ink/[.06] shadow-[0_16px_40px_-18px_rgb(var(--c-ink)/.35)] px-4 py-3 flex items-center gap-3`}>
          <div className="min-w-0 flex-1"><p className="text-[13px] font-medium">{left.length ? L(`เหลือ ${left.length} จาก ${must.length} ข้อ`, `${left.length} of ${must.length} left`, `剩余 ${left.length}/${must.length} 题`) : L("ตอบครบแล้ว พร้อมส่ง", "All answered, ready to send", "已全部回答，可提交")}</p>
            <div className="h-1.5 mt-1.5 rounded-full bg-surface2 overflow-hidden"><div className="h-full bg-brand rounded-full transition-all" style={{ width: `${must.length ? ((must.length - left.length) / must.length) * 100 : 100}%` }} /></div>
            {saved ? <p className="text-[11px] text-muted mt-1">{L("เก็บคำตอบไว้ในเครื่องนี้แล้ว ออกแล้วกลับมาทำต่อได้", "Answers are kept on this device; you can come back", "答案已保存在本机，可稍后继续")}</p> : null}</div>
          <Button variant="primary" loading={busy === "submit"} disabled={!!upField || early} onClick={() => void submit()}>{early ? L("ยังไม่ถึงเวลา", "Too early", "未到时间") : L("ส่งผล", "Submit", "提交")}</Button>
        </footer>
      ) : !s && run.phase !== "cancelled" ? <p className="text-[12.5px] text-muted">{L("ดูอย่างเดียว ต้องมีสิทธิ์กรอกแบบฟอร์มในสาขานี้จึงจะส่งผลได้", "View only. You need the fill-in permission for this branch to submit.", "仅可查看，需拥有该门店的填写权限才能提交")}</p> : null}
    </div>
    </div>
  );
}
