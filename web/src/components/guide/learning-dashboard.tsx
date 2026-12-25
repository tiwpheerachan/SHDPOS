"use client";
// ภาพรวมทีม (แดชบอร์ดการเรียน): ใครเห็นรายงานนี้ (หัวหน้าหลายคน) · กราฟ (กด = กรองตาราง) · ดาวน์โหลด PNG/PDF/Excel · แชร์ลิงก์ทีม/ลิงก์เว็บ
import { useEffect, useRef, useState } from "react";
import { Check, Crown, Globe2, Link2, Loader2, Share2, UserPlus, X, Trash2, ExternalLink, Copy, CheckCircle2, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Drawer } from "@/components/ui";
import { stampFilename } from "@/lib/export";
import { topicById } from "@/lib/guide/catalog";
import { summarize } from "@/lib/guide/report-stats";
import { useAttemptReview } from "@/components/guide/quiz-review-host";
import { LearningReport, type ReportRow } from "@/components/guide/learning-report";
import { LearningCharts, matchPick, useStatusLook, type Pick } from "@/components/guide/learning-charts";
import { DownloadMenu } from "@/components/admin/report-actions";
import { FaceStack, post, useTx, type Admin, type Group } from "@/components/guide/learning-shared";

const copyText = async (t: string) => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };

export function LearningDashboard({ d, group, roleL, onChanged, onManage, goTab }: { d: Admin; group: string; roleL: (r: string) => string; onChanged: () => void; onManage: (g: Group | null) => void; goTab: (t: "groups" | "assign") => void }) {
  const { L, locale } = useI18n();
  const tx = useTx();
  const look = useStatusLook();
  const [open, setOpen] = useState<ReportRow | null>(null), [sharing, setSharing] = useState(false), [pick, setPick] = useState<Pick | null>(null);
  const box = useRef<HTMLDivElement>(null), table = useRef<HTMLDivElement>(null);
  useEffect(() => { setPick(null); }, [group]);
  const g = group === "all" ? null : d.groups.find((x) => x.id === group) ?? null;
  const P = new Map([...(d.guests ?? []), ...d.people].map((p) => [p.key, p]));
  const leaders = [...new Set((g ? [g] : d.groups).flatMap((x) => x.members.filter((m) => m.role === "leader").map((m) => m.person_key)))].map((k) => ({ key: k, name: P.get(k)?.name ?? k, avatar: P.get(k)?.avatar }));
  const title = g ? g.name : d.manageAll && !d.brandScope ? L("ทั้งบริษัท", "Whole company", "全公司") : L("ทุกกลุ่มที่ฉันดูแล", "All my groups", "我管理的全部小组");
  const rows = pick ? d.report.rows.filter((r) => matchPick(r, pick)) : d.report.rows;
  const onPick = (p: Pick) => { setPick((c) => (c && c.kind === p.kind && c.id === p.id ? null : p)); setTimeout(() => table.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60); };
  const excel = () => {
    const s = summarize(d.report), a = L("ภาพรวม", "Overview", "总览");
    return { title: `${L("รายงานการเรียน", "Learning report", "学习报告")} · ${title}`, rows: [
      { section: a, label: L("ผู้เรียน", "Learners", "学员"), value: s.people }, { section: a, label: L("ความคืบหน้ารวม %", "Overall %", "总体 %"), value: s.pct ?? "—" }, { section: a, label: L("ครบ (คน × บท)", "Done (person × chapter)", "完成（人×章）"), value: `${s.done}/${s.required}` },
      ...(Object.keys(look) as (keyof typeof look)[]).map((k) => ({ section: L("สถานะรายคน", "Status", "状态"), label: look[k].t, value: s.status[k] })),
      ...s.byGroup.map((b) => ({ section: L("รายกลุ่ม %", "By group %", "按小组 %"), label: b.label, value: b.required ? b.pct : "—" })),
      ...s.byBranch.map((b) => ({ section: L("รายสาขา %", "By branch %", "按门店 %"), label: b.label, value: b.required ? b.pct : "—" })),
      ...s.topics.map((t) => ({ section: s.required ? L("รายบท (ครบ/ต้องเรียน)", "By chapter (done/required)", "按章节（完成/必修）") : L("รายบท (คนที่เรียนจบ)", "By chapter (finished)", "按章节（学完人数）"), label: tx(topicById(t.id)?.title) || t.id, value: s.required ? `${t.done}/${t.need}` : t.self })),
      ...s.scores.map((b) => ({ section: L("คะแนนสอบ", "Scores", "分数"), label: `${b.lo}–${b.hi}%`, value: b.n })),
    ] };
  };
  // เริ่มใช้งาน: กลุ่ม → หัวหน้า/สมาชิก → บทที่ต้องเรียน (หายไปเมื่อครบ)
  const steps = [
    { ok: d.groups.length > 0, t: L("สร้างกลุ่ม แล้วเลือกหัวหน้ากี่คนก็ได้", "Create a group with any number of leaders", "创建小组并选择任意数量组长"), go: () => goTab("groups") },
    { ok: d.groups.some((x) => x.members.some((m) => m.role === "member")), t: L("เพิ่มสมาชิก (ทีละคนหรือทั้งสาขา)", "Add members (one by one or a whole branch)", "添加成员（逐个或整个门店）"), go: () => goTab("groups") },
    { ok: d.assignments.length > 0, t: L("กำหนดบทที่ต้องเรียน", "Assign chapters", "分配必修章节"), go: () => goTab("assign") },
  ];
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-line bg-surface px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="min-w-0"><p className="text-[15px] font-semibold truncate">{title}</p><p className="text-[12px] text-muted">{g?.description || L("รายงานการเรียนล่าสุด", "Latest learning report", "最新学习报告")}</p></div>
        <span className="hidden sm:block h-8 w-px bg-line" />
        <button onClick={() => onManage(g)} data-guide="learn-viewers" className="flex items-center gap-2 rounded-xl px-2 py-1 -mx-2 hover:bg-surface2/70 text-left" title={L("จัดการหัวหน้า", "Manage leaders", "管理组长")}>
          {leaders.length ? <FaceStack people={leaders} /> : <Crown size={16} className="text-warn" />}
          <span className="text-[12px] leading-tight"><b className="block">{leaders.length ? L(`หัวหน้า ${leaders.length} คนเห็นรายงานนี้`, `${leaders.length} leader(s) see this report`, `${leaders.length} 位组长可查看`) : L("ยังไม่มีหัวหน้า", "No leaders yet", "暂无组长")}</b><span className="text-brand inline-flex items-center gap-1"><UserPlus size={11} />{g ? L("เพิ่ม/จัดการหัวหน้า", "Add / manage leaders", "添加/管理组长") : L("ไปที่กลุ่ม & หัวหน้า", "Go to groups & leaders", "前往小组与组长")}</span></span>
        </button>
        <span className="flex-1" />
        <span data-guide="learn-download"><DownloadMenu target={() => box.current} filename={() => stampFilename(`learning-${g?.name ?? "all"}`)} excel={excel} /></span>
        <button onClick={() => setSharing(true)} data-guide="learn-share-web" className="h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"><Share2 size={14} />{L("แชร์", "Share", "分享")}</button>
      </div>
      {steps.some((x) => !x.ok) && d.manageAll && !g ? (
        <div className="rounded-2xl border border-brand/25 bg-brand/[0.04] px-4 py-3">
          <p className="text-[12.5px] font-semibold mb-1.5">{L("เริ่มใช้กับทีมใน 3 ขั้น", "Set up your team in 3 steps", "三步开始团队学习")}</p>
          <div className="flex flex-wrap gap-2">{steps.map((x, i) => <button key={i} onClick={x.go} disabled={x.ok} className={`h-9 px-3 rounded-xl border text-[12.5px] inline-flex items-center gap-1.5 ${x.ok ? "border-ok/30 text-ok" : "border-line bg-surface hover:border-brand/50"}`}>{x.ok ? <CheckCircle2 size={14} /> : <Circle size={14} className="text-muted" />}{i + 1}. {x.t}</button>)}</div>
        </div>) : null}
      <div ref={box}><div data-export-only className="hidden pb-3"><p className="text-[18px] font-semibold">{L("รายงานการเรียน", "Learning report", "学习报告")} · {title}</p><p className="text-[12px] text-muted">{L("ข้อมูล ณ", "As of", "截至")} {new Date().toLocaleString(locale === "th" ? "th-TH" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}</p></div><LearningCharts rep={d.report} onPick={onPick} onPerson={setOpen} /></div>
      <div ref={table} className="space-y-2 scroll-mt-4">
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <p className="text-[14px] font-semibold">{L("รายคน", "People", "人员")}</p>
          {pick ? <button onClick={() => setPick(null)} className="h-7 pl-2.5 pr-1.5 rounded-full bg-brand/10 text-brand text-[12px] inline-flex items-center gap-1" title={L("ล้างตัวกรอง", "Clear filter", "清除筛选")}>{pick.label} · {L(`${rows.length} คน`, `${rows.length} people`, `${rows.length} 人`)}<X size={13} /></button> : <span className="text-[12px] text-muted">{L("กดส่วนใดของกราฟเพื่อกรอง · กดชื่อเพื่อดูรายละเอียด", "Click any part of a chart to filter · click a name for details", "点击图表可筛选 · 点击姓名查看详情")}</span>}
        </div>
        <LearningReport rep={{ ...d.report, rows }} roleL={roleL} onPerson={(r) => setOpen(r)} />
      </div>
      {open ? <PersonDrawer r={open} groups={d.groups} roleL={roleL} onClose={() => setOpen(null)} /> : null}
      {sharing ? <ShareDrawer d={d} g={g} title={title} onClose={() => setSharing(false)} onChanged={onChanged} /> : null}
    </div>
  );
}

function ShareDrawer({ d, g, title, onClose, onChanged }: { d: Admin; g: Group | null; title: string; onClose: () => void; onChanged: () => void }) {
  const { L, locale } = useI18n();
  const [days, setDays] = useState(30), [copied, setCopied] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const shares = d.shares.filter((s) => (g ? s.group_id === g.id : true));
  const canWeb = !!g || d.manageAll;
  const webUrl = (t: string) => `${window.location.origin}/share/learning/${t}`;
  const teamUrl = () => { const u = new URL("/admin/learning", window.location.origin); u.searchParams.set("tab", "team"); if (g) u.searchParams.set("group", g.id); return u.toString(); };
  const copy = async (url: string, id: string) => { if (await copyText(url)) { setCopied(id); setErr(""); } else setErr(L(`คัดลอกอัตโนมัติไม่ได้ — คัดลอกจากที่นี่: ${url}`, `Couldn't copy automatically — copy from here: ${url}`, `无法自动复制 — 请手动复制：${url}`)); };
  const create = async () => {
    setErr(""); setBusy(true);
    try { const j = await post({ action: "report_share", group_id: g?.id ?? null, days: days || null, title: g ? g.name : L("ความคืบหน้าการเรียน", "Learning progress", "学习进度") }); await copy(webUrl(j.token), j.token); onChanged(); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const fmt = (s: string | null) => (s ? new Date(s).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : L("ไม่หมดอายุ", "never", "永不"));
  const btn = "h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:border-brand/50";
  return (
    <Drawer open onClose={onClose} width="md" title={L("แชร์รายงานการเรียน", "Share learning report", "分享学习报告")} subtitle={title}>
      <div className="p-5 space-y-5">
        {err ? <p className="rounded-xl bg-danger/10 text-danger text-[12.5px] px-3 py-2 break-all">{err}</p> : null}
        <section className="rounded-2xl border border-line p-4 space-y-2">
          <p className="text-[13.5px] font-semibold flex items-center gap-1.5"><Crown size={14} className="text-warn" />{L("ให้หัวหน้าหรือคนในทีม", "For leaders and teammates", "给组长或团队成员")}</p>
          <p className="text-[12.5px] text-muted">{L("เปิดหน้านี้ตรงกลุ่มที่เลือก ต้องล็อกอิน และเห็นได้เฉพาะหัวหน้ากลุ่มกับผู้ดูแล", "Opens this page on the chosen group. Login required; only the group's leaders and managers can see it.", "直接打开所选小组，需登录，仅组长与管理员可见")}</p>
          <button onClick={() => void copy(teamUrl(), "team")} className={btn}>{copied === "team" ? <Check size={13} className="text-ok" /> : <Link2 size={13} />}{copied === "team" ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกลิงก์ทีม", "Copy team link", "复制团队链接")}</button>
        </section>
        <section className="rounded-2xl border border-line p-4 space-y-3">
          <p className="text-[13.5px] font-semibold flex items-center gap-1.5"><Globe2 size={14} className="text-brand" />{L("ให้คนนอกระบบดู (หน้าเว็บ)", "For anyone without an account (web page)", "给无账号人员（网页）")}</p>
          <p className="text-[12.5px] text-muted">{L("เปิดได้โดยไม่ต้องล็อกอิน เห็นกราฟและตารางข้อมูลสด มีชื่อ สาขา บท และคะแนน ไม่มีอีเมล", "Opens without login: live charts and table with names, branches, chapters and scores — no emails.", "无需登录即可查看实时图表与表格（姓名、门店、章节、分数，不含邮箱）")}</p>
          {canWeb ? <div className="flex flex-wrap items-center gap-1.5">{([[7, L("7 วัน", "7 days", "7 天")], [30, L("30 วัน", "30 days", "30 天")], [90, L("90 วัน", "90 days", "90 天")], [0, L("ไม่หมดอายุ", "No expiry", "永久")]] as [number, string][]).map(([v, t]) => <button key={v} onClick={() => setDays(v)} aria-pressed={days === v} className={`h-8 px-3 rounded-lg border text-[12px] ${days === v ? "border-brand bg-brand/10 text-brand font-semibold" : "border-line"}`}>{t}</button>)}
            <button onClick={() => void create()} disabled={busy} className="ml-auto h-9 px-3.5 rounded-xl bg-brand text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">{busy ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}{L("สร้างลิงก์ + คัดลอก", "Create + copy", "创建并复制")}</button></div>
            : <p className="text-[12.5px]">{L("เลือกกลุ่มก่อน แล้วสร้างลิงก์ของกลุ่มนั้น", "Choose a group first, then create its link", "请先选择小组再创建链接")}</p>}
        </section>
        {shares.length ? <section><p className="text-[12.5px] font-semibold text-muted mb-1.5">{L(`ลิงก์ที่เปิดใช้อยู่ (${shares.length})`, `Active links (${shares.length})`, `有效链接（${shares.length}）`)}</p>
          <div className="space-y-1.5">{shares.map((s) => (
            <div key={s.token} className="flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[12.5px]">
              <span className="flex-1 min-w-0"><span className="block truncate font-medium">{s.title ?? "—"}</span><span className="block text-[11.5px] text-muted">{L("หมดอายุ", "Expires", "到期")} {fmt(s.expires_at)}</span></span>
              <button onClick={() => void copy(webUrl(s.token), s.token)} className={btn} aria-label={L("คัดลอก", "Copy", "复制")}>{copied === s.token ? <Check size={13} className="text-ok" /> : <Copy size={13} />}</button>
              <a href={webUrl(s.token)} target="_blank" rel="noreferrer" className={btn} aria-label={L("เปิด", "Open", "打开")}><ExternalLink size={13} /></a>
              <button onClick={() => void post({ action: "report_unshare", token: s.token }).then(onChanged).catch((e) => setErr(String(e instanceof Error ? e.message : e)))} className={`${btn} text-danger`} title={L("ปิดลิงก์", "Revoke", "停用")}><Trash2 size={13} />{L("ปิดลิงก์", "Revoke", "停用")}</button>
            </div>))}</div></section> : null}
      </div>
    </Drawer>);
}

function PersonDrawer({ r, groups, roleL, onClose }: { r: ReportRow; groups: Group[]; roleL: (r: string) => string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const tx = useTx();
  const [att, setAtt] = useState<{ id: string; topic_id: string; score: number; total: number; pct: number; pass_pct: number; passed: boolean; created_at: string; seconds: number | null }[] | null>(null), [copied, setCopied] = useState("");
  useEffect(() => { if (!r.key) return; void fetch(`/api/guide?kind=attempts&person=${encodeURIComponent(r.key)}`, { cache: "no-store" }).then((x) => x.json()).then((j) => setAtt(j.attempts ?? [])).catch(() => setAtt([])); }, [r.key]);
  const fmt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const share = async (id: string) => { try { const j = await post({ action: "share", attempt_id: id }); const u = `${window.location.origin}${j.path}`; if (!(await copyText(u))) window.open(u, "_blank", "noopener"); setCopied(id); setTimeout(() => setCopied(""), 2500); } catch { /* ไม่มีสิทธิ์ */ } };
  const gname = new Map(groups.map((g) => [g.id, g.name]));
  return (
    <Drawer open onClose={onClose} width="lg" title={r.name} subtitle={`${roleL(r.role)}${r.branch ? ` · ${r.branch}` : ""}${r.groups.length ? ` · ${r.groups.map((g) => gname.get(g)).filter(Boolean).join(", ")}` : ""}`}>
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-4 gap-2 text-center">
          {[[L("ครบ/ต้องเรียน", "Done", "完成"), `${r.done}/${r.required}`], [L("เรียนจบ", "Learned", "学完"), r.learned], [L("สอบผ่าน", "Passed", "通过"), r.passed], [L("เฉลี่ย", "Avg", "平均"), r.avg == null ? "—" : `${Math.round(r.avg)}%`]].map(([k, v]) => <div key={String(k)} className="rounded-2xl bg-surface2/70 py-3"><p className="text-[11px] text-muted">{k}</p><p className="text-[19px] font-bold tnum">{v}</p></div>)}
        </div>
        <LearningReport rep={{ groups: [], rows: [{ ...r, key: undefined }] }} roleL={roleL} compact />
        <div>
          <p className="text-[12.5px] font-semibold text-muted mb-2">{L("ประวัติการสอบทุกครั้ง", "Every quiz attempt", "全部测验记录")}</p>
          {!att ? <Loader2 size={16} className="animate-spin text-muted" /> : !att.length ? <p className="text-[12.5px] text-muted">—</p> : (
            <div className="space-y-1.5">{att.map((a) => (
              <div key={a.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[12.5px]">
                {a.passed ? <Check size={14} className="text-ok shrink-0" /> : <X size={14} className="text-danger shrink-0" />}
                <span className="flex-1 min-w-0 truncate">{tx(topicById(a.topic_id)?.title)}</span>
                <span className="tnum font-semibold">{Math.round(Number(a.pct))}%</span><span className="tnum text-muted">{a.score}/{a.total}</span>
                {a.seconds ? <span className="tnum text-muted">{Math.floor(a.seconds / 60)}:{String(a.seconds % 60).padStart(2, "0")}</span> : null}
                <span className="text-muted whitespace-nowrap">{fmt(a.created_at)}</span>
                <button onClick={() => useAttemptReview.getState().open(a.id, r.key ?? "me")} className="h-7 px-2 rounded-lg border border-line text-[11.5px] hover:border-brand/50 hover:text-brand">{L("เฉลย", "Review", "解析")}</button>
                <button onClick={() => void share(a.id)} title={L("คัดลอกลิงก์แชร์คะแนน", "Copy score link", "复制成绩链接")} className="p-1 rounded-md hover:bg-surface2 text-muted hover:text-brand">{copied === a.id ? <Check size={13} /> : <Share2 size={13} />}</button>
              </div>))}</div>)}
        </div>
      </div>
    </Drawer>
  );
}

