"use client";
// แบบฟอร์มสาธารณะ (ไม่ต้องล็อกอิน) — คำตอบเก็บในเครื่องจนส่งสำเร็จ · ส่งซ้ำด้วยรหัสเดิมไม่เบิ้ล
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui";
import { FormBody } from "@/components/forms/form-body";
import { api, assetUrl, errText, shrink } from "@/components/forms/form-text";
import { useI18n } from "@/lib/i18n/provider";
import { missing, type Answers, type FormField, type FormFile } from "@/lib/forms";
import { uuidv4 } from "@/lib/uuid";

type F = { name: string; description: string; cover: string | null; version: number; closed: "until" | "limit" | null; thanks: string | null; fields: FormField[] };
export default function PublicFormPage({ params }: { params: { token: string } }) {
  const { L } = useI18n(), KEY = `shd:pubform:${params.token}`, url = `/api/share/form/${params.token}`;
  const [d, setD] = useState<F | null>(null), [err, setErr] = useState(""), [a, setA] = useState<Answers>({}), [lack, setLack] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [done, setDone] = useState(false), [files, setFiles] = useState<FormFile[]>([]), [upField, setUpField] = useState<string | null>(null), cid = useRef(uuidv4());
  const load = useCallback(async () => { try { setD(await api<F>(url)); setErr(""); } catch (e) { setErr(errText(e)); } }, [url]);
  useEffect(() => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as { a: Answers; cid: string } | null; if (x?.a) { setA(x.a); cid.current = x.cid; if (Object.values(x.a).some((v) => v.files?.length)) api<{ files: FormFile[] }>(`${url}/files?cid=${x.cid}`).then((j) => { const have = new Set(j.files.map((f) => f.id)); setFiles(j.files); setA((y) => Object.fromEntries(Object.entries(y).map(([k, v]) => [k, v.files ? { ...v, files: v.files.filter((i) => have.has(i)) } : v]))); }).catch(() => undefined); } } catch { /* ร่างเสีย เริ่มใหม่ */ } void load(); }, [load, KEY, url]);
  const forget = () => { try { localStorage.removeItem(KEY); } catch { /* ไม่มีที่เก็บ */ } };
  const change = (k: string, v: Answers[string] | ((o: Answers[string]) => Answers[string])) => setA((x) => { const n = { ...x, [k]: typeof v === "function" ? v(x[k] ?? {}) : v }; try { localStorage.setItem(KEY, JSON.stringify({ a: n, cid: cid.current })); } catch { /* ไม่มีที่เก็บ */ } return n; });
  const upload = async (field: string, list: File[]) => {
    setUpField(field); setMsg("");
    for (const f of list) try { const fd = new FormData(); fd.set("client_id", cid.current); fd.set("field_id", field); fd.set("file", await shrink(f)); const j = await api<{ file: FormFile }>(`${url}/files`, fd); setFiles((x) => [...x, j.file]); change(field, (o) => ({ ...o, files: [...(o.files ?? []), j.file.id] })); } catch (e) { setMsg(`${L("แนบรูปไม่สำเร็จ", "Couldn't add the photo", "照片添加失败")}: ${errText(e)}`); break; }
    setUpField(null);
  };
  const removeFile = async (f: FormFile) => { try { await api(`${url}/files?cid=${cid.current}&id=${f.id}`, undefined, "DELETE"); setFiles((x) => x.filter((y) => y.id !== f.id)); change(f.field_id, (o) => ({ ...o, files: (o.files ?? []).filter((y) => y !== f.id) })); } catch (e) { setMsg(errText(e)); } };
  const wrap = (c: React.ReactNode) => <main className="min-h-[100dvh] bg-bg px-3 py-5 sm:py-10"><div className="mx-auto w-full max-w-[720px]">{c}</div></main>;
  if (err && !d) return wrap(<div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center"><XCircle size={30} className="mx-auto text-muted" /><p className="mt-3 text-[15px]">{err}</p><Button size="sm" className="mt-4" onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button></div>);
  if (!d) return wrap(<Loader2 className="mx-auto mt-24 animate-spin text-muted" />);
  const left = d.fields.filter((f) => missing(f, a));
  const send = async () => {
    if (left.length) { setLack(true); document.getElementById(`q-${left[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setBusy(true); setMsg("");
    try { await api(url, { client_id: cid.current, form_version: d.version, answers: a }); forget(); setDone(true); window.scrollTo({ top: 0 }); }
    catch (e) { setMsg(errText(e)); if ((e as { status?: number }).status === 409) await load(); } finally { setBusy(false); }
  };
  const again = () => { cid.current = uuidv4(); forget(); setA({}); setFiles([]); setLack(false); setDone(false); void load(); };
  return wrap(
    <div className="rounded-[26px] bg-surface overflow-hidden">
      <header>{d.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={assetUrl(d.cover, params.token)} alt="" className="w-full aspect-[4/1] object-cover" /> : null}
        <div className="px-5 pt-7 sm:px-9 sm:pt-9 pb-2"><h1 className="text-[27px] font-semibold tracking-[-.015em] leading-tight">{d.name}</h1>{d.description && !done ? <p className="mt-1.5 text-[14px] whitespace-pre-wrap">{d.description}</p> : null}
          {done ? <p role="status" className="mt-3 flex items-start gap-2 text-[15px]"><CheckCircle2 size={20} className="text-ok shrink-0 mt-0.5" /><span className="whitespace-pre-wrap">{d.thanks || L("ส่งแล้ว ขอบคุณที่ตอบแบบฟอร์ม", "Sent. Thank you for your answers.", "已提交，感谢您的填写")}</span></p> : d.closed ? <p className="mt-3 text-[14.5px]">{d.closed === "until" ? L("แบบฟอร์มนี้ปิดรับคำตอบแล้ว", "This form no longer accepts answers", "此表单已停止接收回复") : L("แบบฟอร์มนี้รับคำตอบครบจำนวนแล้ว", "This form has reached its limit", "此表单回复数已满")}</p> : null}</div></header>
      <div className="px-5 pb-7 pt-4 sm:px-9 sm:pb-9 space-y-5">
      {done ? <button type="button" onClick={again} className="h-10 text-[13.5px] text-brand hover:underline">{L("ส่งอีกคำตอบ", "Send another answer", "再填写一份")}</button> : d.closed ? null : <>
        <FormBody fields={d.fields} answers={a} token={params.token} showMissing={lack} files={files} busyField={upField} onUpload={(k, l) => void upload(k, l)} onRemove={(f) => void removeFile(f)} onAnswer={change} />
        {msg ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[13.5px] text-danger">{msg}</p> : null}
        <div className="flex items-center gap-3 pt-1"><Button variant="primary" loading={busy} disabled={!!upField} onClick={() => void send()} className="!h-12 !px-8">{L("ส่ง", "Send", "提交")}</Button><span className="text-[12.5px] text-muted">{left.length ? L(`ยังเหลือ ${left.length} ข้อที่ต้องตอบ`, `${left.length} required left`, `还有 ${left.length} 题必答`) : ""}</span></div>
        <p className="text-[12px] text-muted pt-2">{L("อย่าใส่รหัสผ่านหรือเลขบัตรในแบบฟอร์มนี้", "Don't enter passwords or card numbers in this form", "请勿在此表单中填写密码或卡号")}</p></>}
      </div>
    </div>);
}
