"use client";
// =====================================================================
// คู่มือในแอป (Guided tour)
//   <GuideButton/>  ปุ่ม "คู่มือ" บนแถบหัว (หลังบ้าน + หน้าขาย) — จุดสีกระพริบเมื่อหน้านี้มีคู่มือที่ยังไม่เคยเปิด
//   <GuideHost/>    ติดตั้งครั้งเดียว: แผงเลือกเรื่อง (หน้านี้ / ทุกเรื่อง ค้นหาได้) + ตัวสอนทีละขั้น
//   ตัวสอน: ไฮไลต์จุดจริงบนจอ (data-guide="…") + กล่องคำอธิบาย ขั้นที่ n/N · ถัดไป/ย้อนกลับ/ออก · ← → Enter Esc
//           ขั้นที่ต้องอยู่หน้าอื่น → พาไปเอง · หาจุดไม่เจอ (ไม่มีสิทธิ์/ไม่มีข้อมูล) → การ์ดกลางจอพร้อมคำอธิบาย
//   เปิดจากลิงก์: ?guide=<topicId> · ความคืบหน้าจำในเครื่อง (เรียนแล้ว ✓)
// =====================================================================
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, X, ChevronLeft, ChevronRight, Check, Search, Lightbulb, RotateCcw, PlayCircle, Clock, ListChecks, GraduationCap } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { can, type PermissionKey } from "@/lib/permissions";
import { useGuide } from "@/lib/guide/store";
import { GUIDE_TOPICS, topicById, topicsForPage } from "@/lib/guide/registry";
import { GROUP_LABEL, type GuideTopic, type T3 } from "@/lib/guide/types";

function useT3() {
  const { locale } = useI18n();
  return useCallback((t: T3 | undefined) => (!t ? "" : locale === "en" ? t[1] || t[0] : locale === "zh" ? t[2] || t[1] || t[0] : t[0]), [locale]);
}
function useVisibleTopics() {
  const { employee } = useSession();
  return useMemo(() => GUIDE_TOPICS.filter((t) => !t.perm || can(employee, t.perm as PermissionKey)), [employee]);
}
const pageKey = (p: string) => p.split("?")[0].replace(/\/$/, "") || "/";

/** ปุ่ม "คู่มือ" บนแถบหัว */
export function GuideButton({ compact, className = "" }: { compact?: boolean; className?: string }) {
  const { L } = useI18n();
  const { employee } = useSession();
  const pathname = usePathname() ?? "/";
  const { setPicker, seenPages } = useGuide();
  const vis = useVisibleTopics();
  const here = useMemo(() => topicsForPage(pathname, vis), [pathname, vis]);
  const fresh = here.length > 0 && !seenPages[pageKey(pathname)];
  if (!can(employee, "guide.view")) return null;
  return (
    <button onClick={() => setPicker(true)} data-guide="guide-button" title={L("คู่มือการใช้งาน — เลือกเรื่องที่อยากเรียน", "How-to guides — pick what to learn", "使用指南")}
      className={`relative inline-flex items-center gap-1.5 h-9 rounded-xl px-2.5 text-[12.5px] font-medium hover:bg-surface2 text-muted hover:text-ink ${className}`}>
      <GraduationCap size={17} />{compact ? null : <span className="hidden md:inline">{L("คู่มือ", "Guide", "指南")}</span>}
      {fresh ? <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-brand animate-ping" /> : null}
      {fresh ? <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-brand" /> : null}
    </button>
  );
}

/** ติดตั้งครั้งเดียว (providers) */
export function GuideHost() {
  const { topicId, pickerOpen } = useGuide();
  const pathname = usePathname();
  const { start } = useGuide();
  // ลิงก์ ?guide=<id> → เริ่มสอนเรื่องนั้น
  useEffect(() => {
    try {
      const u = new URL(window.location.href); const id = u.searchParams.get("guide");
      if (id && topicById(id)) { start(id, 0); u.searchParams.delete("guide"); window.history.replaceState(null, "", u.toString()); }
    } catch { /* ไม่มี URL */ }
  }, [pathname, start]);
  return <>{pickerOpen ? <GuidePicker /> : null}{topicId && topicById(topicId) ? <GuideTour key={topicId} /> : null}</>;
}

// ── แผงเลือกเรื่อง ─────────────────────────────────────────────────
function GuidePicker() {
  const { L } = useI18n();
  const tx = useT3();
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const { setPicker, start, done, markSeen, reset } = useGuide();
  const vis = useVisibleTopics();
  const here = useMemo(() => topicsForPage(pathname, vis), [pathname, vis]);
  const [q, setQ] = useState(""), [group, setGroup] = useState<GuideTopic["group"] | "all">("all");
  useEffect(() => { markSeen(pageKey(pathname)); }, [pathname, markSeen]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setPicker(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [setPicker]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return vis.filter((x) => (group === "all" || x.group === group) && (!t || [...x.title, ...x.summary, ...x.steps.flatMap((s) => [...s.title])].join(" ").toLowerCase().includes(t)));
  }, [vis, q, group]);
  const groups = [...new Set(vis.map((x) => x.group))];
  const begin = (t: GuideTopic) => {
    start(t.id, 0);
    if (pageKey(pathname) !== pageKey(t.start) || (t.start.includes("?") && !window.location.search.includes(t.start.split("?")[1]))) router.push(t.start);
  };
  const doneN = vis.filter((t) => done[t.id]).length;
  const card = (t: GuideTopic) => (
    <div key={t.id} className="rounded-2xl border border-line bg-surface p-3.5 hover:border-brand/40 transition-colors">
      <div className="flex items-start gap-3">
        <span className={`h-9 w-9 shrink-0 rounded-xl grid place-items-center ${done[t.id] ? "bg-ok/12 text-ok" : "bg-brand/10 text-brand"}`}>{done[t.id] ? <Check size={17} /> : <BookOpen size={16} />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold leading-snug">{tx(t.title)}</p>
          <p className="text-[12px] text-muted mt-0.5 leading-relaxed">{tx(t.summary)}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><ListChecks size={12} />{L(`${t.steps.length} ขั้นตอน`, `${t.steps.length} steps`, `${t.steps.length} 步`)}</span>
            {t.minutes ? <span className="inline-flex items-center gap-1"><Clock size={12} />{L(`~${t.minutes} นาที`, `~${t.minutes} min`, `约 ${t.minutes} 分钟`)}</span> : null}
            {done[t.id] ? <span className="text-ok">{L("เรียนแล้ว", "Completed", "已完成")}</span> : null}
          </p>
        </div>
        <button onClick={() => begin(t)} className={`shrink-0 h-9 px-3 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1.5 ${done[t.id] ? "border border-line" : "bg-brand text-white"}`}>
          {done[t.id] ? <RotateCcw size={13} /> : <PlayCircle size={14} />}{done[t.id] ? L("เรียนอีกครั้ง", "Again", "再学一次") : L("เริ่ม", "Start", "开始")}
        </button>
      </div>
    </div>);
  return (
    <div className="fixed inset-0 z-[90] flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={() => setPicker(false)} />
      <div className="relative w-full sm:w-[460px] h-full bg-bg border-l border-line shadow-2xl flex flex-col">
        <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-brand to-[#9B7BEA] text-white">
          <div className="flex items-start gap-3">
            <span className="h-11 w-11 rounded-2xl bg-white/15 grid place-items-center"><GraduationCap size={22} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-[18px] font-bold">{L("คู่มือการใช้งาน", "How-to guides", "使用指南")}</p>
              <p className="text-[12.5px] text-white/80">{L("เลือกเรื่องที่อยากเรียน แล้วระบบจะพาทำทีละขั้นบนหน้าจอจริง", "Pick a topic and we'll walk you through it step by step on the real screen", "选择主题，系统将在真实界面上逐步带你操作")}</p>
            </div>
            <button onClick={() => setPicker(false)} className="p-1.5 rounded-lg hover:bg-white/15" aria-label="close"><X size={18} /></button>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[12px]">
            <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-white rounded-full" style={{ width: `${vis.length ? (doneN / vis.length) * 100 : 0}%` }} /></div>
            <span className="tnum">{L(`เรียนแล้ว ${doneN}/${vis.length}`, `${doneN}/${vis.length} done`, `已完成 ${doneN}/${vis.length}`)}</span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {here.length && !q ? (
            <section>
              <p className="text-[12px] font-semibold text-brand mb-2">{L("สำหรับหน้านี้", "For this page", "本页相关")}</p>
              <div className="space-y-2">{here.map(card)}</div>
            </section>
          ) : null}
          <section>
            <p className="text-[12px] font-semibold text-muted mb-2">{L("ทุกเรื่อง", "All topics", "全部主题")}</p>
            <div className="relative mb-2"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหา เช่น เพิ่มสินค้า แชร์ โอน คืนสินค้า", "Search e.g. add product, share, transfer, return", "搜索，如 添加商品、分享、调拨")} className="w-full h-10 pl-9 pr-3 rounded-xl border border-line bg-surface text-[13px]" /></div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              <button onClick={() => setGroup("all")} className={`h-7 px-2.5 rounded-full text-[11.5px] ${group === "all" ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{L("ทั้งหมด", "All", "全部")}</button>
              {groups.map((g) => <button key={g} onClick={() => setGroup(g)} className={`h-7 px-2.5 rounded-full text-[11.5px] ${group === g ? "bg-brand text-white" : "bg-surface2 text-muted"}`}>{tx(GROUP_LABEL[g])}</button>)}
            </div>
            <div className="space-y-2">{list.map(card)}</div>
            {!list.length ? <p className="py-8 text-center text-[13px] text-muted">{L("ไม่พบเรื่องที่ค้นหา", "No matching topics", "没有匹配的主题")}</p> : null}
          </section>
        </div>
        <div className="px-4 py-2.5 border-t border-line flex items-center justify-between text-[11.5px] text-muted">
          <span>{L("ปุ่มลัดระหว่างสอน: ← → Enter Esc", "Shortcuts while guiding: ← → Enter Esc", "快捷键：← → Enter Esc")}</span>
          {doneN ? <button onClick={reset} className="hover:text-brand">{L("ล้างความคืบหน้า", "Reset progress", "重置进度")}</button> : null}
        </div>
      </div>
    </div>
  );
}

// ── ตัวสอนทีละขั้น ────────────────────────────────────────────────
type Rect = { x: number; y: number; w: number; h: number };
function findTarget(name: string): HTMLElement | null {
  const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-guide="${CSS.escape(name)}"]`));
  return els.find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) ?? null;
}
function pathMatches(want: string) {
  const [p, qs] = want.split("?");
  if (pageKey(window.location.pathname) !== pageKey(p)) return false;
  if (!qs) return true;
  const cur = new URLSearchParams(window.location.search);
  return [...new URLSearchParams(qs)].every(([k, v]) => cur.get(k) === v);
}

function GuideTour() {
  const { L } = useI18n();
  const tx = useT3();
  const router = useRouter();
  const pathname = usePathname();
  const { topicId, step, go, stop, setPicker } = useGuide();
  const topic = topicById(topicId!)!;
  const s = topic.steps[Math.min(step, topic.steps.length - 1)];
  const last = step >= topic.steps.length - 1;
  // หน้าที่ขั้นนี้ต้องอยู่ = path ของขั้นนี้ หรือขั้นก่อนหน้าล่าสุดที่ระบุ หรือหน้าเริ่มของเรื่อง
  const wantPath = useMemo(() => { for (let i = step; i >= 0; i--) if (topic.steps[i]?.path) return topic.steps[i].path!; return topic.start; }, [topic, step]);
  const [rect, setRect] = useState<Rect | null>(null), [missing, setMissing] = useState(false);
  const elRef = useRef<HTMLElement | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 360, h: 220 });

  // เข้าขั้นใหม่: อยู่ผิดหน้า → พาไป (ครั้งเดียวต่อขั้น)
  useEffect(() => { if (!pathMatches(wantPath)) router.push(wantPath); }, [step, wantPath]); // eslint-disable-line react-hooks/exhaustive-deps

  // หาจุดบนจอ (รอหน้าโหลดสูงสุด ~6 วิ) แล้วติดตามตำแหน่ง
  useEffect(() => {
    setRect(null); setMissing(false); elRef.current = null;
    if (!s.target) return;
    let tries = 0, alive = true, scrolled = false;
    const tick = () => {
      if (!alive) return;
      const el = findTarget(s.target!);
      if (el) {
        if (!scrolled) { el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }); scrolled = true; }
        elRef.current = el; const r = el.getBoundingClientRect();
        setRect((p) => (p && Math.abs(p.x - r.left) < 0.5 && Math.abs(p.y - r.top) < 0.5 && Math.abs(p.w - r.width) < 0.5 && Math.abs(p.h - r.height) < 0.5 ? p : { x: r.left, y: r.top, w: r.width, h: r.height }));
        setMissing(false);
      } else if (++tries > 20) { setMissing(true); setRect(null); }
    };
    tick(); const iv = setInterval(tick, 150);
    return () => { alive = false; clearInterval(iv); };
  }, [s, pathname]);

  // ขั้นแบบ "กดจริง" → กดจุดนั้นแล้วไปต่อ
  useEffect(() => {
    if (s.action !== "click" || !rect) return;
    const el = elRef.current; if (!el) return;
    const h = () => setTimeout(() => (last ? stop(true) : go(step + 1)), 250);
    el.addEventListener("click", h, { once: true });
    return () => el.removeEventListener("click", h);
  }, [s, rect, step, last, go, stop]);

  const next = useCallback(() => (last ? stop(true) : go(step + 1)), [last, step, go, stop]);
  const back = useCallback(() => step > 0 && go(step - 1), [step, go]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") { if (e.key === "Escape") stop(); return; }
      if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); next(); } else if (e.key === "ArrowLeft") back(); else if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [next, back, stop]);

  useLayoutEffect(() => { const b = boxRef.current; if (b) setBox({ w: b.offsetWidth, h: b.offsetHeight }); }, [step, rect, missing, s]);

  // ตำแหน่งกล่องคำอธิบาย
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200, vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const mobile = vw < 640, pad = 8, gap = 14;
  let pos: React.CSSProperties;
  if (mobile || !rect) pos = mobile ? { left: 12, right: 12, bottom: 12 } : { left: (vw - box.w) / 2, top: Math.max(16, (vh - box.h) / 2) };
  else {
    const r = { l: rect.x - pad, t: rect.y - pad, r: rect.x + rect.w + pad, b: rect.y + rect.h + pad };
    const fits = { bottom: vh - r.b - gap >= box.h, top: r.t - gap >= box.h, right: vw - r.r - gap >= box.w, left: r.l - gap >= box.w };
    const order = s.placement && s.placement !== "auto" ? [s.placement, "bottom", "top", "right", "left"] : ["bottom", "top", "right", "left"];
    const side = (order.find((o) => fits[o as keyof typeof fits]) ?? "bottom") as keyof typeof fits;
    const clampX = (x: number) => Math.max(12, Math.min(vw - box.w - 12, x)), clampY = (y: number) => Math.max(12, Math.min(vh - box.h - 12, y));
    const cx = rect.x + rect.w / 2 - box.w / 2, cy = rect.y + rect.h / 2 - box.h / 2;
    pos = side === "bottom" ? { left: clampX(cx), top: clampY(r.b + gap) } : side === "top" ? { left: clampX(cx), top: clampY(r.t - gap - box.h) }
      : side === "right" ? { left: clampX(r.r + gap), top: clampY(cy) } : { left: clampX(r.l - gap - box.w), top: clampY(cy) };
  }

  return (
    <div className="fixed inset-0 z-[95] pointer-events-none" aria-live="polite">
      {rect ? (
        <div className="absolute rounded-xl transition-all duration-300 ease-out" style={{ left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2, boxShadow: "0 0 0 9999px rgba(15,23,42,.55)" }}>
          <div className="absolute inset-0 rounded-xl ring-2 ring-white/90" />
          <div className="absolute inset-0 rounded-xl ring-4 ring-brand/60 animate-pulse" />
        </div>
      ) : <div className="absolute inset-0 bg-slate-900/45" />}
      <div ref={boxRef} className={`absolute pointer-events-auto ${mobile ? "" : "w-[360px]"} rounded-2xl bg-surface border border-line shadow-2xl transition-[left,top] duration-300`} style={pos} role="dialog" aria-label={tx(s.title)}>
        <div className="px-4 pt-3.5 flex items-center gap-2">
          <span className="text-[11px] font-semibold text-brand tnum">{L(`ขั้นที่ ${step + 1} / ${topic.steps.length}`, `Step ${step + 1} of ${topic.steps.length}`, `第 ${step + 1} / ${topic.steps.length} 步`)}</span>
          <span className="text-[11px] text-muted truncate flex-1">· {tx(topic.title)}</span>
          <button onClick={() => stop()} className="p-1 -mr-1 rounded-lg hover:bg-surface2 text-muted" title={L("ออกจากคู่มือ (Esc)", "Exit guide (Esc)", "退出指南 (Esc)")}><X size={15} /></button>
        </div>
        <div className="px-4 mt-1.5 flex gap-1">{topic.steps.map((_, i) => <button key={i} onClick={() => go(i)} className={`h-1.5 flex-1 rounded-full transition-colors ${i < step ? "bg-brand/50" : i === step ? "bg-brand" : "bg-surface2"}`} aria-label={`${i + 1}`} />)}</div>
        <div className="px-4 pt-3 pb-1">
          <p className="text-[15.5px] font-bold leading-snug flex items-start gap-2"><span className="h-6 min-w-6 px-1.5 rounded-full bg-brand text-white text-[12px] grid place-items-center tnum mt-[1px]">{step + 1}</span><span>{tx(s.title)}</span></p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink/85 whitespace-pre-line">{tx(s.body)}</p>
          {s.tip ? <p className="mt-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 px-3 py-2 text-[12px] leading-relaxed flex gap-2"><Lightbulb size={14} className="text-amber-500 shrink-0 mt-0.5" /><span>{tx(s.tip)}</span></p> : null}
          {s.action === "click" && rect ? <p className="mt-2 text-[12px] text-brand font-medium">👆 {L("ลองกดที่จุดที่ไฮไลต์ได้เลย", "Try clicking the highlighted spot", "试着点击高亮处")}</p> : null}
          {missing ? <p className="mt-2 text-[11.5px] text-muted">{L("ยังไม่เห็นจุดนี้บนหน้าจอ (อาจต้องมีข้อมูล/สิทธิ์ หรืออยู่ในเมนูที่ยังไม่เปิด) — อ่านคำอธิบายแล้วกดถัดไปได้", "This spot isn't on screen yet (may need data/permission or an open menu) — read and continue", "此处暂未显示（可能需要数据/权限或先打开菜单）— 阅读后可继续")}</p> : null}
        </div>
        <div className="px-4 py-3 flex items-center gap-2">
          <button onClick={() => { stop(); setPicker(true); }} className="text-[11.5px] text-muted hover:text-brand">{L("เลือกเรื่องอื่น", "Other topics", "其他主题")}</button>
          <span className="flex-1" />
          {step > 0 ? <button onClick={back} className="h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1"><ChevronLeft size={14} />{L("ย้อนกลับ", "Back", "上一步")}</button> : null}
          <button onClick={next} autoFocus className="h-9 px-4 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1">
            {last ? <><Check size={14} />{L("เสร็จสิ้น", "Finish", "完成")}</> : <>{L("ถัดไป", "Next", "下一步")}<ChevronRight size={14} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
