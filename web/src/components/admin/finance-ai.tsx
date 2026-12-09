"use client";
// =====================================================================
// การเงิน → นักวิเคราะห์ AI: ส่งเฉพาะ "สรุปตัวเลข" (ไม่มีรายบิล/ลูกค้า) ไป /api/ai/finance
//   บทสรุปเทียบช่วง + เหตุผล + สิ่งที่ควรทำ + ความเสี่ยง · ถามต่อได้ · ตัวเลขเปลี่ยน (ตัวกรอง/ช่วง) = ต้องกดวิเคราะห์ใหม่
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, CheckCircle2, Lightbulb, RefreshCw, Sparkles } from "lucide-react";
import { VoicePoweredOrb } from "@/components/ui/voice-orb-lazy"; // โหลด WebGL ทีหลัง

type L3 = (th: string, en: string, zh: string) => string;
type Analysis = { headline: string; why: string[]; actions: string[]; risks: string[]; followups: string[] };
type Msg = { role: "user" | "assistant"; content: string };

export function FinanceAI({ L, lang, summary, sig, disabled }: { L: L3; lang: string; summary: () => unknown; sig: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [a, setA] = useState<Analysis | null>(null);
  const [provider, setProvider] = useState("");
  const [doneSig, setDoneSig] = useState("");
  const [chat, setChat] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const snap = useRef<unknown>(null);
  const stale = !!a && doneSig !== sig;

  const analyze = async () => {
    setBusy(true); setErr(""); setChat([]);
    try {
      snap.current = summary();
      const r = await fetch("/api/ai/finance", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "analyze", lang, summary: snap.current }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setA(j.analysis); setProvider(j.provider); setDoneSig(sig);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const ask = async (text: string) => {
    const t = text.trim(); if (!t || asking) return;
    const history = [...chat]; setChat([...history, { role: "user", content: t }]); setQ(""); setAsking(true);
    try {
      const r = await fetch("/api/ai/finance", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "chat", lang, summary: snap.current ?? summary(), history, question: t }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      setChat((c) => [...c, { role: "assistant", content: j.answer }]);
    } catch (e) { setChat((c) => [...c, { role: "assistant", content: `⚠ ${e instanceof Error ? e.message : String(e)}` }]); } finally { setAsking(false); }
  };
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [chat.length]);

  return (
    <section className="relative overflow-hidden rounded-[22px] border border-line/70 bg-surface">
      <div aria-hidden className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-violet-500/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute right-10 -bottom-24 h-48 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative h-11 w-11 shrink-0"><VoicePoweredOrb active={busy || asking} className="!absolute inset-0" /></div>
          <div className="mr-auto min-w-0">
            <p className="text-[12px] font-semibold tracking-wide bg-gradient-to-r from-violet-600 via-indigo-500 to-cyan-500 bg-clip-text text-transparent">{L("นักวิเคราะห์การเงิน AI", "AI finance analyst", "AI 财务分析师")}</p>
            <p className="text-[11.5px] text-muted">{busy ? L("กำลังอ่านตัวเลขทั้งหน้า เทียบสองช่วง และหาสาเหตุ…", "Reading every number, comparing both periods…", "正在读取全部数字并对比两期…")
              : L("ส่งเฉพาะตัวเลขสรุป ไม่มีรายบิลหรือข้อมูลลูกค้า · อ้างตัวเลขจากหน้านี้เท่านั้น", "Only summary numbers are sent — no bills or customer data", "仅发送汇总数字，不含单据或客户资料")}</p>
          </div>
          {stale ? <span className="text-[11px] px-2 py-1 rounded-full bg-warn/12 text-warn">{L("ตัวกรองเปลี่ยน — กดวิเคราะห์ใหม่", "Filters changed — re-run", "筛选已变 — 请重新分析")}</span> : null}
          <button data-guide="ai-fin-analyze" onClick={() => void analyze()} disabled={busy || disabled}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-500 text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 shadow-sm hover:opacity-95 disabled:opacity-50">
            {a ? <RefreshCw size={13} className={busy ? "animate-spin" : ""} /> : <Sparkles size={13} />}{a ? L("วิเคราะห์ใหม่", "Re-analyze", "重新分析") : L("วิเคราะห์ด้วย AI", "Analyze with AI", "AI 分析")}</button>
        </div>

        {err ? <p className="mt-3 text-[12.5px] text-danger flex items-center gap-1.5"><AlertTriangle size={14} />{err}</p> : null}
        {busy && !a ? <div className="mt-4 space-y-2">{[90, 75, 82].map((w, i) => <div key={i} className="h-3 rounded-full bg-surface2 animate-pulse" style={{ width: `${w}%` }} />)}</div> : null}

        {a ? (
          <div data-guide="ai-fin-result" className={`mt-4 space-y-4 transition ${busy ? "opacity-50" : ""}`}>
            <p className="text-[15px] font-semibold leading-snug">{a.headline}</p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <Block icon={<Lightbulb size={14} />} tone="text-indigo-500" title={L("ทำไมตัวเลขเป็นแบบนี้", "Why", "原因")} items={a.why} />
              <Block icon={<CheckCircle2 size={14} />} tone="text-ok" title={L("สิ่งที่ควรทำ", "What to do", "建议行动")} items={a.actions} />
              <Block icon={<AlertTriangle size={14} />} tone="text-warn" title={L("ความเสี่ยงเรื่องเงิน", "Money risks", "资金风险")} items={a.risks.length ? a.risks : [L("ไม่พบความเสี่ยงเด่นในช่วงนี้", "No notable risk found", "未发现明显风险")]} />
            </div>
            {chat.length ? (
              <div className="space-y-2 max-h-[320px] overflow-auto pr-1">
                {chat.map((m, i) => (
                  <div key={i} className={`flex ${m.role === "user" ? "justify-end" : ""}`}>
                    <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[12.5px] leading-relaxed whitespace-pre-wrap ${m.role === "user" ? "bg-ink text-surface" : "bg-surface2"}`}>{m.content}</div>
                  </div>
                ))}
                {asking ? <div className="flex"><div className="rounded-2xl px-3.5 py-2 bg-surface2 text-[12px] text-muted animate-pulse">{L("กำลังคิด…", "Thinking…", "思考中…")}</div></div> : null}
                <div ref={endRef} />
              </div>
            ) : null}
            <div className="space-y-2">
              {!chat.length && a.followups.length ? (
                <div className="flex flex-col gap-1">
                  {a.followups.map((f, i) => (
                    <button key={i} onClick={() => void ask(f)} className="group text-left text-[12px] rounded-xl px-3 py-2 border border-line hover:border-indigo-400/60 hover:bg-indigo-500/[0.04] flex items-start gap-2">
                      <span className="tnum text-[10.5px] text-muted mt-0.5">{i + 1}</span><span className="flex-1">{f}</span><ArrowUp size={13} className="rotate-45 text-muted opacity-0 group-hover:opacity-100 mt-0.5" />
                    </button>
                  ))}
                </div>
              ) : null}
              <form data-guide="ai-fin-ask" onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3 h-11 focus-within:border-indigo-400/70 focus-within:ring-2 focus-within:ring-indigo-400/15 transition">
                <Sparkles size={14} className="text-indigo-500 shrink-0" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ถามต่อ เช่น สาขาไหนเงินสดสูงผิดปกติ?", "Ask, e.g. which branch has unusual cash share?", "继续提问，如：哪家门店现金占比异常？")} className="flex-1 bg-transparent outline-none text-[13px]" />
                <button type="submit" disabled={!q.trim() || asking} className="h-8 w-8 rounded-xl bg-ink text-surface grid place-items-center disabled:opacity-30"><ArrowUp size={14} /></button>
              </form>
              <p className="text-[10.5px] text-muted text-right">{provider === "anthropic" ? "Claude" : provider === "deepseek" ? "DeepSeek" : ""}</p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Block({ icon, tone, title, items }: { icon: React.ReactNode; tone: string; title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-line bg-surface/70 p-3">
      <p className={`text-[12px] font-semibold flex items-center gap-1.5 mb-1.5 ${tone}`}>{icon}<span className="text-ink">{title}</span></p>
      <ul className="space-y-1.5">{items.map((x, i) => <li key={i} className="text-[12.5px] leading-relaxed flex gap-1.5"><span className={`mt-[7px] w-1.5 h-1.5 rounded-full shrink-0 bg-current ${tone}`} /><span>{x}</span></li>)}</ul>
    </div>
  );
}
