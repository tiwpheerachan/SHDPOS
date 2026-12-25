"use client";
// ลิงก์ของทีม /f/<ฟอร์ม> — พนักงานเปิดแล้วกรอกได้เลยเหมือนฟอร์มหนึ่งใบ ไม่ต้องผ่านเมนูของแอป
//   ผลลงที่เดียวกับที่กรอกใน "งานสาขา" (ใบเดียวกัน รูป คะแนน คนรับผล) · ?b= สาขาที่เปิดมาไว้ก่อน · ?run= ใบที่กำลังกรอก/ดูผล
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, Loader2, LogIn, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui";
import { FormRunView } from "@/components/forms/form-run";
import { api, assetUrl, errText } from "@/components/forms/form-text";
import { useL } from "@/lib/i18n/provider";
import type { FormOpen } from "@/lib/forms";

const LAST = "shd:form-link:branch";
const put = (run: string | null) => { const u = new URL(window.location.href); u.searchParams.delete("sso"); if (run) u.searchParams.set("run", run); else u.searchParams.delete("run"); window.history.replaceState(window.history.state, "", u); };
export default function TeamFormPage({ params }: { params: { id: string } }) {
  const L = useL(), [d, setD] = useState<FormOpen | null>(null), [err, setErr] = useState<{ status: number; text: string } | null>(null), [run, setRun] = useState<string | null>(null), [branch, setBranch] = useState(""), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [sent, setSent] = useState(false), [up, setUp] = useState(false);
  const load = useCallback(async () => {
    try { const j = await api<FormOpen>(`/api/forms/open?form=${params.id}`); setD(j); setErr(null); setBranch((v) => { let last = ""; try { last = localStorage.getItem(LAST) ?? ""; } catch { /* ไม่มีที่เก็บ */ } const want = [v, new URL(window.location.href).searchParams.get("b") ?? "", last].find((x) => x && j.branches.some((b) => b.id === x)); return want ?? (j.branches.length === 1 ? j.branches[0].id : ""); }); }
    catch (e) { setErr({ status: (e as { status?: number }).status ?? 0, text: errText(e) }); }
  }, [params.id]);
  useEffect(() => { const r = new URL(window.location.href).searchParams.get("run"); setRun(r); put(r); setUp(true); void load(); }, [load]);
  const at = d?.branches.find((b) => b.id === branch) ?? null, many = (d?.branches.length ?? 0) > 6, list = useMemo(() => (d?.branches ?? []).filter((b) => !q.trim() || b.name.toLowerCase().includes(q.trim().toLowerCase())), [d, q]);
  const show = (id: string | null) => { setRun(id); put(id); setSent(false); setMsg(""); window.scrollTo({ top: 0 }); };
  const start = async () => { if (!at) return; setBusy(true); setMsg(""); try { localStorage.setItem(LAST, at.id); } catch { /* ไม่มีที่เก็บ */ } try { show((await api<{ id: string }>("/api/forms/open", { form_id: params.id, branch_id: at.id })).id); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); } };
  const wrap = (c: React.ReactNode) => <main className="min-h-[100dvh] bg-bg px-3 py-5 sm:px-6 sm:py-10"><div className="mx-auto w-full max-w-[640px]">{c}</div></main>;
  const card = (title: string, text: string, act: React.ReactNode) => wrap(<div className="rounded-[26px] bg-surface px-6 py-14 text-center sm:px-12"><h1 className="text-[22px] font-semibold tracking-[-.01em]">{title}</h1><p className="mx-auto mt-2 max-w-[420px] text-[14.5px] text-muted">{text}</p><div className="mt-6 flex justify-center">{act}</div></div>);
  if (!up || (!d && !err)) return wrap(<Loader2 className="mx-auto mt-24 animate-spin text-muted" />);
  if (err?.status === 401) return card(L("เข้าสู่ระบบเพื่อกรอกฟอร์ม", "Sign in to fill in this form", "登录后填写表单"), L("ใช้บัญชี SHD ของคุณ เข้าเสร็จแล้วกลับมาที่ฟอร์มนี้เอง", "Use your SHD account. You'll come straight back to this form.", "使用您的 SHD 账号，登录后会自动返回此表单"),
    <a href={`/sso/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-[15px] font-medium text-brandInk hover:bg-brandHover"><LogIn size={17} aria-hidden />{L("เข้าสู่ระบบ", "Sign in", "登录")}</a>);
  // หัวหน้าที่ดูผลได้แต่กรอกไม่ได้ เปิดลิงก์ของใบที่ส่งแล้วได้ตามสิทธิ์เดิม
  if (run) return (
    <main className="min-h-[100dvh] bg-bg px-3 py-4 sm:px-6 sm:py-8"><div className="mx-auto max-w-[1080px] space-y-3">
      {d ? <div className="flex flex-wrap items-center justify-between gap-x-4 text-[13px] text-muted"><button type="button" onClick={() => { show(null); void load(); }} className="inline-flex h-9 items-center gap-1.5 hover:text-ink"><ArrowLeft size={15} aria-hidden />{d.branches.length > 1 ? L("เปลี่ยนสาขา", "Change branch", "更换门店") : L("กลับ", "Back", "返回")}</button><span>{L("กรอกในชื่อ", "Signed in as", "填写人")} {d.me.name}</span></div> : null}
      <FormRunView key={run} id={run} page link who={d?.me.id} onChanged={() => setSent(true)} />
      {sent && d ? <div className="flex justify-center pt-2"><Button onClick={() => { show(null); void load(); }}><Plus size={15} />{L("กรอกอีกใบ", "Fill in another", "再填写一份")}</Button></div> : null}
    </div></main>);
  if (err || !d) return card(L("เปิดฟอร์มนี้ไม่ได้", "This form can't be opened", "无法打开此表单"), err?.text ?? "", <Button onClick={() => void load()}>{L("ลองใหม่", "Try again", "重试")}</Button>);
  const f = d.form, hm = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
  const note = (b: FormOpen["branches"][number]) => (b.todo?.phase === "returned" ? L("ส่งกลับให้แก้", "Sent back to fix", "退回待修改") : b.todo ? (b.todo.mine ? L("มอบให้คุณ", "Assigned to you", "分派给您") : L("มีงานรอทำ", "Waiting to be done", "待完成")) : b.done ? L(`ส่งแล้ว ${hm(b.done.at)}`, `Sent at ${hm(b.done.at)}`, `${hm(b.done.at)} 已提交`) : "");
  return wrap(
    <div data-guide="form-link-start" className="overflow-hidden rounded-[26px] bg-surface">
      {f.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={assetUrl(f.cover)} alt="" className="aspect-[4/1] w-full object-cover" /> : null}
      <div className="px-5 pb-7 pt-8 sm:px-10 sm:pb-10 sm:pt-10">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-.02em]">{f.name}</h1>
        {f.description ? <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">{f.description}</p> : null}
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-muted"><span>{L(`${f.questions} ข้อ`, `${f.questions} questions`, `${f.questions} 题`)}</span>{f.photos ? <span className="inline-flex items-center gap-1.5"><Camera size={15} aria-hidden />{L(`ต้องมีรูปอย่างน้อย ${f.photos} รูป`, `At least ${f.photos} photo(s)`, `至少 ${f.photos} 张照片`)}</span> : null}<span>{L("กรอกในชื่อ", "Signed in as", "填写人")} {d.me.name}</span></p>
        {!d.branches.length ? <p className="mt-8 text-[14.5px]">{L("บัญชีนี้ยังไม่มีสาขาที่ใช้ฟอร์มนี้ได้ ให้หัวหน้าเพิ่มสาขาให้ก่อน", "Your account has no branch that uses this form. Ask your manager to add one.", "您的账号没有可使用此表单的门店，请联系主管添加")}</p> : <>
          <h2 className="mt-9 text-[15px] font-semibold">{d.branches.length === 1 ? L("สาขา", "Branch", "门店") : L("กรอกให้สาขาไหน", "Which branch is this for?", "为哪家门店填写？")}</h2>
          {many ? <label className="mt-3 flex h-11 items-center gap-2.5 rounded-xl bg-surface2/70 px-3.5 text-muted focus-within:ring-2 focus-within:ring-brand"><Search size={16} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาสาขา", "Search branches", "搜索门店")} aria-label={L("ค้นหาสาขา", "Search branches", "搜索门店")} className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none" /></label> : null}
          <ul role="radiogroup" aria-label={L("สาขา", "Branch", "门店")} className={`mt-2 divide-y divide-line ${many ? "max-h-[312px] overflow-y-auto overscroll-contain" : ""}`}>{list.map((b) => { const on = b.id === branch, t = note(b); return <li key={b.id}><button type="button" role="radio" aria-checked={on} onClick={() => setBranch(b.id)} className="flex min-h-[52px] w-full items-center gap-3 rounded-lg px-1 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand"><span aria-hidden className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full ${on ? "bg-brand text-brandInk" : "ring-[1.5px] ring-inset ring-muted/45"}`}>{on ? <Check size={13} strokeWidth={3} /> : null}</span><span className={`min-w-0 flex-1 text-[15px] ${on ? "font-medium" : ""}`}>{b.name}</span>{t ? <span className={`shrink-0 text-[13px] ${b.todo ? "text-warn" : "text-muted"}`}>{t}</span> : null}</button></li>; })}{list.length ? null : <li className="py-6 text-center text-[13.5px] text-muted">{L("ไม่พบสาขานี้", "No branch found", "未找到门店")}</li>}</ul>
          {msg ? <p role="alert" className="mt-4 text-[13.5px] text-danger">{msg}</p> : null}
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3"><Button variant="primary" loading={busy} disabled={!at} onClick={() => void start()} className="!h-12 !px-8 !text-[15px] max-sm:w-full">{at?.todo?.phase === "returned" ? L("แก้ใบที่ส่งกลับ", "Fix the returned form", "修改退回的表单") : at?.todo ? L("ทำงานนี้", "Do this task", "完成此任务") : at?.done ? L("กรอกอีกใบ", "Fill in another", "再填写一份") : L("เริ่มกรอก", "Start", "开始填写")}<ArrowRight size={17} aria-hidden /></Button>
            {at?.done ? <span className="text-[13.5px] text-muted">{L(`วันนี้ ${at.done.by ?? ""} ส่งแล้ว`, `${at.done.by ?? ""} already submitted today`, `${at.done.by ?? ""} 今日已提交`)} {at.done.id ? <button type="button" onClick={() => show(at.done!.id)} className="ml-1 text-brand hover:underline">{L("ดูใบที่ส่ง", "View it", "查看")}</button> : null}</span> : null}</div></>}
      </div>
    </div>);
}
