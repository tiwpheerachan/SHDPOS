"use client";
// รายละเอียดรอบนับ (ใช้ร่วมหลังบ้าน/หน้าร้าน) — หัวรอบ · รูปหลักฐาน · ตารางรายสินค้า (ระบบ · คลังกลาง · นับได้ · ต่าง · ผู้นับ · SN)
//   admin: GET /api/admin/count-plans?run_id=   store: GET /api/pos/count-runs?run_id=   (+ &ow=1 ยอดคลังกลาง)
//   0146: แชร์ (ลิงก์ในระบบ + ลิงก์สาธารณะ) · แผง "สาเหตุที่เป็นไปได้" (AI สืบหาสาเหตุผลต่าง) · Excel มีสาเหตุรายสินค้า + สรุป AI
//   Blind ระหว่างนับ: เซิร์ฟเวอร์ไม่ส่งยอดระบบ/ผลต่าง (ยกเว้นผู้อนุมัติที่ไม่ได้นับเอง) → แสดง "ซ่อนจนกว่าจะส่งตรวจ"
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Camera, ExternalLink, Download, EyeOff, Search, Loader2, Play, Share2, HelpCircle } from "lucide-react";
import { Badge, Drawer, EmptyState, Skeleton, Button } from "@/components/ui";
import { ImageLightbox } from "@/components/image-lightbox";
import { downloadExcel, stampFilename } from "@/lib/export";
import type { CountRun, DetailLine, RunDetail } from "@/lib/server/count-runs";
import type { CountAi } from "@/lib/server/count-ai";
import { KindIcon } from "./count-plan-form";
import { CountAiPanel } from "./count-ai-panel";
import { CountShareDialog } from "./count-share";
import { baht, bdate, hm, useCountText } from "./count-shared";
import { OpenInSheetButton } from "@/components/admin/open-in-sheet-button";

type Central = { linked: boolean; ok?: boolean; hidden?: boolean; reason?: string; items: { product_id: string; central: number | null }[] };
type F = "all" | "diff" | "uncounted" | "skipped";

export function CountRunDetail({ run, mode, onClose, onPrimary, extra }: { /** ส่วนเพิ่มบนสุด (เช่น คนทำ) */ extra?: React.ReactNode; run: CountRun | null; mode: "admin" | "store"; onClose: () => void; onPrimary?: (r: CountRun) => void }) {
  const { L, PH, fmtDT, dayLabel, kindText } = useCountText();
  const [d, setD] = useState<RunDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [central, setCentral] = useState<Central | null>(null);
  const [f, setF] = useState<F>("all");
  const [q, setQ] = useState("");
  const [lb, setLb] = useState<number | null>(null);
  const [ai, setAi] = useState<CountAi | null>(null);
  const [aiCan, setAiCan] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  const base = mode === "admin" ? "/api/admin/count-plans" : "/api/pos/count-runs";

  useEffect(() => {
    setD(null); setErr(null); setCentral(null); setF("all"); setQ(""); setAi(null); setAiErr(null); setFocus(null); setShare(false);
    if (!run) return;
    let dead = false;
    (async () => {
      try {
        const r = await fetch(`${base}?run_id=${run.id}`, { cache: "no-store" });
        const j = await r.json();
        if (!r.ok) throw Error(j.error || r.statusText);
        if (dead) return;
        setD(j);
        if (j.session && !j.hidden && ["review", "recount", "approved"].includes(j.session.status)) {
          void fetch(`${base}?run_id=${run.id}&ai=1`, { cache: "no-store" }).then((x) => x.json()).then((a) => { if (!dead && a && !a.error) { setAi(a.ai ?? null); setAiCan(!!a.can_run); } }).catch(() => null);
        }
        if (j.session?.ow_linked && !j.hidden) {
          const c = await fetch(`${base}?run_id=${run.id}&ow=1`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
          if (!dead && c) setCentral(c);
        }
      } catch (e) { if (!dead) setErr(e instanceof Error ? e.message : String(e)); }
    })();
    return () => { dead = true; };
  }, [run?.id, base]); // eslint-disable-line react-hooks/exhaustive-deps

  const C = useMemo(() => new Map((central?.items ?? []).map((x) => [x.product_id, x.central])), [central]);
  const showCentral = !!central?.linked && central.ok !== false && !central.hidden;
  const lines = d?.lines ?? [];
  const isUncounted = (l: DetailLine) => l.counted == null && !l.skipped;
  const counts = { all: lines.length, diff: lines.filter((l) => (l.diff ?? 0) !== 0).length, uncounted: lines.filter(isUncounted).length, skipped: lines.filter((l) => l.skipped).length };
  const shown = lines.filter((l) => (f === "all" || (f === "diff" ? (l.diff ?? 0) !== 0 : f === "uncounted" ? isUncounted(l) : l.skipped))
    && (!q.trim() || `${l.sku ?? ""} ${l.name ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())));
  const sum = (k: "sys" | "counted" | "diff" | "diff_value") => shown.reduce((s, l) => s + (Number(l[k]) || 0), 0);
  const anySn = lines.some((l) => l.sn);
  const r = d?.run ?? run;
  const s = d?.session;

  const runAi = async () => {
    if (!run) return;
    setAiBusy(true); setAiErr(null);
    try {
      const x = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "ai_analyze", run_id: run.id }) });
      const j = await x.json();
      if (!x.ok) throw Error(j.error || x.statusText);
      setAi(j.ai);
    } catch (e) { setAiErr(e instanceof Error ? e.message : String(e)); } finally { setAiBusy(false); }
  };
  const AI = useMemo(() => new Map((ai?.products ?? []).map((p) => [p.product_id, p])), [ai]);
  const submitted = !!s && !d?.hidden && ["review", "recount", "approved"].includes(s.status);
  const showAi = submitted && (counts.diff > 0 || !!ai || lines.some((l) => l.sn && (l.sn.missing || l.sn.sold || l.sn.other)));
  const causeOf = (l: DetailLine) => { const p = AI.get(l.product_id); return p ? `${L(p.cause[0], p.cause[1], p.cause[2])} (${Math.round(p.likelihood * 100)}%)` : ""; };
  const focusLine = (pid: string) => { setFocus(pid); setTimeout(() => document.getElementById(`count-ai-${pid}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50); };
  const exportX = () => downloadExcel(stampFilename(`count-${s?.count_no ?? r?.branch_name ?? "round"}`), [
    { key: "sku", label: "SKU", map: (l: DetailLine) => l.sku ?? "" },
    { key: "name", label: L("สินค้า", "Product", "商品"), map: (l: DetailLine) => l.name ?? "" },
    { key: "sys", label: L("ระบบ (POS)", "System (POS)", "系统 (POS)"), map: (l: DetailLine) => l.sys ?? "" },
    ...(showCentral ? [{ key: "central", label: L("คลังกลาง", "Central WH", "中央仓"), map: (l: DetailLine) => C.get(l.product_id) ?? "" }] : []),
    { key: "counted", label: L("นับได้", "Counted", "实盘"), map: (l: DetailLine) => l.skipped ? L("ข้าม", "skipped", "跳过") : l.counted ?? "" },
    { key: "diff", label: L("ต่าง (ชิ้น)", "Diff (qty)", "差异（件）"), map: (l: DetailLine) => l.diff ?? "" },
    { key: "value", label: L("ต่าง (บาท)", "Diff (฿)", "差异（฿）"), map: (l: DetailLine) => l.diff_value ?? "" },
    { key: "by", label: L("ผู้นับ", "Counted by", "盘点人"), map: (l: DetailLine) => l.by ?? "" },
    { key: "at", label: L("เวลา", "Time", "时间"), map: (l: DetailLine) => (l.at ? fmtDT(l.at) : "") },
    { key: "sn", label: "SN", map: (l: DetailLine) => (l.sn ? `${l.sn.match}/${l.sn.missing}/${l.sn.sold}/${l.sn.other}` : "") },
    { key: "note", label: L("หมายเหตุ", "Note", "备注"), map: (l: DetailLine) => l.skip_reason ?? "" },
    ...(ai ? [{ key: "cause", label: L("สาเหตุที่เป็นไปได้", "Possible cause", "可能原因"), map: causeOf }] : []),
  ], shown, `${r?.branch_name ?? ""} · ${r?.plan_name ?? ""} · ${r ? dayLabel(bdate(r.starts_at)) : ""}${ai ? ` — ${L(ai.summary[0], ai.summary[1], ai.summary[2])}` : ""}`);

  const fact = (k: string, v: React.ReactNode) => <div className="min-w-0"><p className="text-[11px] text-muted">{k}</p><p className="text-[13px] font-medium truncate">{v}</p></div>;
  const n = (v: number | null) => (v == null ? "—" : v.toLocaleString("th-TH", { maximumFractionDigits: 2 }));
  const sign = (v: number | null) => (v == null ? "—" : v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : "0");

  return (
    <Drawer open={!!run} onClose={onClose} width="xl" title={r ? `${r.branch_name}` : ""}
      subtitle={r ? `${r.plan_name} · ${dayLabel(bdate(r.starts_at))} ${hm(r.starts_at)}–${hm(r.due_at)}` : undefined}
      badge={r ? <Badge tone={PH[r.phase].tone}>{PH[r.phase].label}</Badge> : undefined}
      footer={<div className="flex items-center gap-2 w-full">
        {d && lines.length ? <Button variant="ghost" onClick={exportX}><Download size={14} />Excel</Button> : null}
        {d && lines.length ? <OpenInSheetButton size="sm" from={exportX} /> : null}
        {r ? <Button variant="ghost" data-guide="count-share-open" onClick={() => setShare(true)}><Share2 size={14} />{L("แชร์", "Share", "分享")}</Button> : null}
        <span className="ml-auto" />
        {mode === "store" && r && !r.session_id && onPrimary && (r.phase === "open" || r.phase === "overdue") ? <Button variant="primary" onClick={() => onPrimary(r)}><Play size={14} />{L("เริ่มนับ", "Start count", "开始盘点")}</Button> : null}
        {r?.session_id ? <a href={mode === "admin" ? `/admin/work/count/${r.session_id}` : `/pos/count/${r.session_id}`} target="_blank" rel="noreferrer" className="h-10 px-4 rounded-xl bg-brand text-brandInk text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90"><ExternalLink size={15} />{L("เปิดหน้ารอบนับ", "Open count page", "打开盘点页")}</a> : null}
      </div>}>
      <div className="p-4 sm:p-5 space-y-4" data-guide="count-run-detail">
        {extra}
        {err ? <EmptyState icon={<AlertTriangle size={24} />} title={L("โหลดรายละเอียดไม่สำเร็จ", "Couldn't load details", "加载详情失败")} body={err} /> : null}
        {r ? (
          <div className="rounded-2xl border border-line p-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {fact(L("แบบนับ", "Type", "类型"), <span className="inline-flex items-center gap-1"><KindIcon k={r.kind ?? r.kind_allowed} size={13} />{kindText(r.kind ?? r.kind_allowed)}</span>)}
            {fact(L("ช่วงเวลา", "Window", "时间窗"), `${fmtDT(r.starts_at)} – ${fmtDT(r.due_at)}`)}
            {fact(L("เลขที่รอบนับ", "Count no.", "盘点单号"), s?.count_no ?? "—")}
            {fact(L("ผู้เริ่มนับ", "Started by", "开始人"), r.claimed_by_name ? `${r.claimed_by_name} · ${fmtDT(r.claimed_at)}` : "—")}
            {fact(L("ส่งตรวจ", "Submitted", "提交"), s?.submitted_at ? `${s.submitted_by_name ?? ""} · ${fmtDT(s.submitted_at)}` : "—")}
            {fact(L("อนุมัติ", "Approved", "审批"), s?.approved_at ? `${s.approved_by_name ?? ""} · ${fmtDT(s.approved_at)}` : "—")}
            {fact(L("ความคืบหน้า", "Progress", "进度"), r.progress ? `${r.progress.done}/${r.progress.total}` : "—")}
            {fact(L("ตรงเวลาไหม", "On time", "是否准时"), r.late ? <span className="text-danger">{L("ช้า", "Late", "迟")}</span> : r.submitted_at ? <span className="text-ok">{L("ตรงเวลา", "On time", "准时")}</span> : "—")}
          </div>
        ) : null}
        {r && !r.session_id && !err ? (
          <div className="rounded-2xl border border-dashed border-line p-5 text-center">
            <p className="text-[14px] font-medium">{r.phase === "cancelled" ? L("รอบนี้ถูกยกเลิก", "This round was cancelled", "本轮已取消") : L("ยังไม่มีคนเริ่มนับ", "Nobody has started counting yet", "尚无人开始盘点")}</p>
            <p className="text-[12.5px] text-muted mt-1">{r.phase === "cancelled" ? r.cancel_reason ?? "" : L(`ช่วงเวลาที่ต้องนับ ${fmtDT(r.starts_at)} – ${fmtDT(r.due_at)}`, `Window ${fmtDT(r.starts_at)} – ${fmtDT(r.due_at)}`, `时间窗 ${fmtDT(r.starts_at)} – ${fmtDT(r.due_at)}`)}</p>
          </div>
        ) : null}
        {r?.session_id && !d && !err ? <div className="space-y-2"><Skeleton className="h-20" /><Skeleton className="h-64" /></div> : null}
        {d && s ? <>
          {d.hidden ? <p className="rounded-xl border border-info/30 bg-info/[0.06] px-3 py-2 text-[12.5px] flex items-center gap-2"><EyeOff size={14} />{L("Blind count — ยอดระบบ คลังกลาง และผลต่างจะแสดงหลังส่งตรวจ", "Blind count — system qty, central stock and variance show after submission", "盲盘 — 系统数、中央仓与差异在提交后显示")}</p> : null}
          {showAi ? <CountAiPanel ai={ai} canRun={aiCan} busy={aiBusy} err={aiErr} onRun={() => void runAi()} mode={mode} focus={focus} /> : null}
          {/* รูปหลักฐาน */}
          <section className="space-y-1.5">
            <p className="text-[12.5px] font-medium flex items-center gap-1.5"><Camera size={14} />{L(`รูปหลักฐาน (${d.photos.length})`, `Photo evidence (${d.photos.length})`, `照片证据（${d.photos.length}）`)}{r?.require_photo ? <Badge tone="info">{L("บังคับแนบ", "required", "必需")}</Badge> : null}</p>
            {d.photos.length ? <div className="flex gap-2 overflow-x-auto pb-1">
              {d.photos.map((p, i) => (
                <button key={p.id} type="button" onClick={() => setLb(i)} className="shrink-0 w-28 text-left">
                  {p.url ? <img src={p.url} alt={p.product_name ?? ""} className="w-28 h-28 object-cover rounded-xl border border-line" /> : <span className="w-28 h-28 rounded-xl border border-line grid place-items-center text-muted"><Camera size={18} /></span>}
                  <span className="block text-[10.5px] text-muted truncate mt-0.5">{p.sku ?? L("ทั้งรอบ", "Whole round", "整轮")} · {p.taken_by_name ?? ""} {hm(p.taken_at)}</span>
                </button>
              ))}
            </div> : <p className="text-[12px] text-muted">{L("ยังไม่มีรูป", "No photos yet", "暂无照片")}</p>}
          </section>
          {/* รายสินค้า */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {([["all", L("ทั้งหมด", "All", "全部")], ["diff", L("เฉพาะที่ต่าง", "Differences only", "仅差异")], ["uncounted", L("ยังไม่นับ", "Not counted", "未盘")], ["skipped", L("ข้าม", "Skipped", "跳过")]] as [F, string][]).map(([k, t]) => (
                <button key={k} type="button" onClick={() => setF(k)} className={`h-8 px-2.5 rounded-lg border text-[12px] ${f === k ? "border-brand bg-brand text-brandInk" : "border-line hover:bg-surface2"}`}>{t} <span className="tnum opacity-80">{counts[k]}</span></button>
              ))}
              <label className="ml-auto flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line text-[12px] w-full sm:w-56"><Search size={13} className="text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา SKU / ชื่อ", "Search SKU / name", "搜索 SKU / 名称")} className="flex-1 min-w-0 bg-transparent outline-none" /></label>
            </div>
            {s.ow_linked && !central && !d.hidden ? <p className="text-[11.5px] text-muted flex items-center gap-1"><Loader2 size={12} className="animate-spin" />{L("กำลังอ่านยอดคลังกลาง…", "Reading central stock…", "正在读取中央仓…")}</p> : null}
            {central?.linked && central.ok === false ? <p className="text-[11.5px] text-warn">{L("อ่านยอดคลังกลางไม่ได้", "Couldn't read central stock", "无法读取中央仓")}{central.reason ? ` — ${central.reason}` : ""}</p> : null}
            {/* มือถือ: รายการแบบการ์ด */}
            <ul className="sm:hidden rounded-2xl border border-line divide-y divide-line/60">
              {shown.map((l) => (
                <li key={l.product_id} className={`px-3 py-2 ${(l.diff ?? 0) !== 0 ? "bg-warn/[0.05]" : ""}`}>
                  <p className="text-[12.5px] font-medium truncate">{l.name}</p>
                  <p className="text-[11px] text-muted font-mono truncate">{l.sku}</p>
                  <p className="text-[12px] tnum mt-0.5 flex flex-wrap gap-x-3">
                    <span>{L("ระบบ", "Sys", "系统")} {d.hidden ? "—" : n(l.sys)}</span>
                    {showCentral ? <span>{L("คลังกลาง", "Central", "中央仓")} {n(C.get(l.product_id) ?? null)}</span> : null}
                    <span className="font-semibold">{L("นับ", "Counted", "实盘")} {l.skipped ? L("ข้าม", "skip", "跳过") : n(l.counted)}</span>
                    <span className={(l.diff ?? 0) < 0 ? "text-danger font-semibold" : (l.diff ?? 0) > 0 ? "text-warn font-semibold" : "text-muted"}>{L("ต่าง", "Diff", "差异")} {sign(l.diff)}{l.diff_value ? ` · ${baht(l.diff_value)}` : ""}</span>
                    {l.sn ? <span>SN {l.sn.match}/{l.sn.missing}/{l.sn.sold}/{l.sn.other}</span> : null}
                  </p>
                  {l.by ? <p className="text-[10.5px] text-muted truncate">{l.by}{l.at ? ` · ${fmtDT(l.at)}` : ""}</p> : null}
                  {AI.has(l.product_id) ? <button type="button" onClick={() => focusLine(l.product_id)} className="text-[11px] text-brand text-left">{causeOf(l)}</button> : null}
                </li>
              ))}
              {shown.length ? <li className="px-3 py-2 text-[12px] font-semibold tnum bg-surface2">{L(`รวม ${shown.length} รายการ`, `Total ${shown.length} items`, `合计 ${shown.length} 项`)} · {L("นับ", "Counted", "实盘")} {n(sum("counted"))}{d.hidden ? "" : ` · ${L("ต่าง", "Diff", "差异")} ${sign(sum("diff"))} · ${baht(sum("diff_value"))}`}</li> : null}
            </ul>
            <div className="hidden sm:block rounded-2xl border border-line overflow-auto max-h-[52vh]">
              <table className="w-full text-[12.5px] min-w-[760px]">
                <thead className="bg-surface2 sticky top-0 z-[1] text-[11.5px] text-muted">
                  <tr>
                    <th className="text-left font-medium px-2.5 py-2">SKU</th><th className="text-left font-medium px-2.5 py-2">{L("สินค้า", "Product", "商品")}</th>
                    <th className="text-right font-medium px-2.5 py-2">{L("ระบบ", "System", "系统")}</th>
                    {showCentral ? <th className="text-right font-medium px-2.5 py-2">{L("คลังกลาง", "Central", "中央仓")}</th> : null}
                    <th className="text-right font-medium px-2.5 py-2">{L("นับได้", "Counted", "实盘")}</th>
                    <th className="text-right font-medium px-2.5 py-2">{L("ต่าง", "Diff", "差异")}</th>
                    <th className="text-right font-medium px-2.5 py-2">฿</th>
                    <th className="text-left font-medium px-2.5 py-2">{L("ผู้นับ · เวลา", "By · time", "盘点人 · 时间")}</th>
                    {anySn ? <th className="text-left font-medium px-2.5 py-2">{L("SN ตรง/หาย/ขายแล้ว/อื่น", "SN match/missing/sold/other", "SN 一致/缺失/已售/其他")}</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {shown.map((l) => {
                    const c = C.get(l.product_id);
                    const cMis = showCentral && c != null && l.counted != null && c !== l.counted;
                    return (
                      <tr key={l.product_id} className={(l.diff ?? 0) !== 0 ? "bg-warn/[0.05]" : ""}>
                        <td className="px-2.5 py-1.5 font-mono text-[11.5px] max-w-[180px]"><span className="block truncate" title={l.sku ?? ""}>{l.sku}</span></td>
                        <td className="px-2.5 py-1.5 max-w-[260px]"><span className="block truncate" title={l.name ?? ""}>{l.name}</span>
                          {l.needs_recount ? <span className="text-[10.5px] text-warn">{L("ต้องนับซ้ำ", "Recount", "复盘")}</span> : null}{l.recounted ? <span className="text-[10.5px] text-muted">{L("นับซ้ำแล้ว", "Recounted", "已复盘")}</span> : null}</td>
                        <td className="px-2.5 py-1.5 text-right tnum">{d.hidden ? <EyeOff size={12} className="inline text-muted" /> : n(l.sys)}</td>
                        {showCentral ? <td className={`px-2.5 py-1.5 text-right tnum ${cMis ? "text-warn font-semibold" : ""}`}>{c == null ? "—" : n(c)}</td> : null}
                        <td className="px-2.5 py-1.5 text-right tnum font-semibold">{l.skipped ? <span className="text-muted font-normal" title={l.skip_reason ?? ""}>{L("ข้าม", "skip", "跳过")}</span> : n(l.counted)}</td>
                        <td className={`px-2.5 py-1.5 text-right tnum whitespace-nowrap ${(l.diff ?? 0) < 0 ? "text-danger font-semibold" : (l.diff ?? 0) > 0 ? "text-warn font-semibold" : "text-muted"}`}>
                          {AI.has(l.product_id) ? <button type="button" title={causeOf(l)} aria-label={L("ดูสาเหตุ", "See cause", "查看原因")} onClick={() => focusLine(l.product_id)} className="mr-1 align-middle text-brand hover:opacity-80"><HelpCircle size={13} /></button> : null}{sign(l.diff)}</td>
                        <td className={`px-2.5 py-1.5 text-right tnum ${(l.diff_value ?? 0) !== 0 ? "" : "text-muted"}`}>{l.diff_value ? baht(l.diff_value) : "—"}</td>
                        <td className="px-2.5 py-1.5 text-[11.5px] whitespace-nowrap max-w-[220px]"><span className="block truncate" title={l.by ?? ""}>{l.by ?? "—"}{l.at ? <span className="text-muted"> · {fmtDT(l.at)}</span> : null}</span></td>
                        {anySn ? <td className="px-2.5 py-1.5 text-[11.5px] whitespace-nowrap">{l.sn ? <><span className="text-ok">{l.sn.match}</span> / <span className={l.sn.missing ? "text-danger font-semibold" : ""}>{l.sn.missing}</span> / <span className={l.sn.sold ? "text-warn font-semibold" : ""}>{l.sn.sold}</span> / {l.sn.other}</> : "—"}</td> : null}
                      </tr>
                    );
                  })}
                  {!shown.length ? <tr><td colSpan={9} className="px-3 py-6 text-center text-muted">{L("ไม่มีรายการ", "No items", "无项目")}</td></tr> : null}
                </tbody>
                {shown.length ? (
                  <tfoot className="bg-surface2 font-semibold sticky bottom-0 shadow-[0_-1px_0_rgb(var(--c-line))]">
                    <tr>
                      <td className="px-2.5 py-2" colSpan={2}>{L(`รวม ${shown.length} รายการ`, `Total ${shown.length} items`, `合计 ${shown.length} 项`)}</td>
                      <td className="px-2.5 py-2 text-right tnum">{d.hidden ? "—" : n(sum("sys"))}</td>
                      {showCentral ? <td className="px-2.5 py-2 text-right tnum">{n(shown.reduce((a, l) => a + (C.get(l.product_id) ?? 0), 0))}</td> : null}
                      <td className="px-2.5 py-2 text-right tnum">{n(sum("counted"))}</td>
                      <td className="px-2.5 py-2 text-right tnum">{d.hidden ? "—" : sign(sum("diff"))}</td>
                      <td className="px-2.5 py-2 text-right tnum">{d.hidden ? "—" : baht(sum("diff_value"))}</td>
                      <td colSpan={anySn ? 2 : 1} />
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
            {d.run.result && Number((d.run.result as Record<string, unknown>).sn_lines_unposted ?? 0) ? <p className="text-[12px] text-warn">{L("สินค้ามี SN บางรายการมีผลต่างแต่ไม่ปรับยอด (นับแบบกล่อง) — ควรนับแบบ SN ต่อ", "Some serial lines differ but weren't posted (box count) — follow up with an SN count", "部分 SN 商品有差异但未调整（按箱）— 建议 SN 盘点")}</p> : null}
          </section>
        </> : null}
      </div>
      {r ? <CountShareDialog open={share} onClose={() => setShare(false)} mode={mode === "admin" ? "admin" : "store"} runId={r.id} title={`${r.branch_name} · ${r.plan_name} · ${dayLabel(bdate(r.starts_at))}`} canPublic={submitted} /> : null}
      {lb != null && d ? <ImageLightbox images={d.photos.filter((p) => p.url).map((p) => ({ url: p.url!, caption: `${p.sku ?? ""} ${p.product_name ?? ""} · ${p.taken_by_name ?? ""} ${fmtDT(p.taken_at)}`.trim() }))} start={lb} title={L("รูปหลักฐาน", "Photo evidence", "照片证据")} onClose={() => setLb(null)} /> : null}
    </Drawer>
  );
}
