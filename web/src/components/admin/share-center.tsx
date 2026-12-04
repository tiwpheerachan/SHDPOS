"use client";
// =====================================================================
// ศูนย์แชร์ (มุมมองตาราง + แดชบอร์ด AI) — 3 แท็บ
//   ใครเห็นได้: เจ้าของ · ทีม · รายคน
//   ลิงก์สาธารณะ: หลายลิงก์ต่อรายการ · ชื่อผู้ถือลิงก์ · ข้อมูลสด/ภาพนิ่ง · หมดอายุวันไหน/ไม่หมด · ปิด-เปิดใช้ · เปิดกี่ครั้ง/ล่าสุด
//   ประวัติ: ใครสร้าง/ปิด/เปลี่ยนวันหมดอายุ/แชร์ให้ใคร เมื่อไร
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, Users, Globe, History, Lock, UserPlus, Copy, Check, Loader2, Trash2, Crown, Search, Power, CalendarClock, Infinity as InfinityIcon, Plus, Camera, Radio } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { PersonChip } from "@/components/admin/sheet-tags";

type Person = { id: string; name: string; photo: string | null };
type Link = { id: string; token?: string; label: string | null; mode: "live" | "snapshot"; snapshot_at: string | null; expires_at: string | null; disabled_at: string | null;
  created_at: string; created_by_name: string; views: number; last_opened_at: string | null; status: "active" | "disabled" | "expired" };
type Ev = { id: number; action: string; detail: Record<string, unknown> | null; actor: string; at: string };
type Data = { mine: boolean; can_link: boolean; name: string; owner: Person | null; shared: boolean; shared_with: Person[]; links: Link[]; events: Ev[] };
export type ShareKind = "sheet_view" | "ai_dashboard" | "page_view" | "price_sheet";

const fmt = (s?: string | null, time = true) => (s ? new Date(s).toLocaleString("th-TH", time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }) : "—");
const dateInput = (s?: string | null) => (s ? new Date(new Date(s).getTime() + 7 * 3600_000).toISOString().slice(0, 10) : "");
async function post(body: unknown) {
  const r = await fetch("/api/admin/share-links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(j.error ?? `HTTP ${r.status}`);
  return j;
}

export function ShareCenter({ kind, id, publicPath, snapshot, onClose, onChanged }: {
  kind: ShareKind; id: string; publicPath: string; snapshot?: () => unknown; onClose: () => void; onChanged?: () => void;
}) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(""), [tab, setTab] = useState<"people" | "links" | "history">("people");
  const load = useCallback(async () => {
    try { const r = await fetch(`/api/admin/share-links?kind=${kind}&id=${id}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [kind, id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const act = async (body: unknown) => { setErr(""); try { await post(body); await load(); onChanged?.(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } };
  const activeLinks = d?.links.filter((l) => l.status === "active").length ?? 0;

  const TABS = [
    { k: "people" as const, icon: Users, label: <span data-guide="share-tab-people">{tr("ใครเห็นได้", "Who can see", "可见人员")}</span> },
    { k: "links" as const, icon: Globe, label: <span data-guide="share-tab-links">{tr(`ลิงก์สาธารณะ${activeLinks ? ` (${activeLinks})` : ""}`, `Public links${activeLinks ? ` (${activeLinks})` : ""}`, "公开链接")}</span> },
    { k: "history" as const, icon: History, label: <span data-guide="share-tab-history">{tr("ประวัติการแชร์", "Share history", "共享记录")}</span> },
  ];
  return createPortal(
    <div className="fixed inset-0 z-[95] bg-black/30 grid place-items-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-[640px] max-h-[90vh] flex flex-col bg-surface rounded-2xl shadow-pop border border-line overflow-hidden">
        <div className="flex items-center gap-2 px-5 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold truncate">{tr("แชร์", "Share", "共享")} “<span translate="no">{d?.name ?? "…"}</span>”</p>
            <p className="text-xs text-muted">{kind === "price_sheet" ? tr("ตารางตั้งราคา (ไม่แสดงต้นทุน)", "Pricing sheet (cost hidden)", "定价表（隐藏成本）") : kind === "sheet_view" ? tr("มุมมองตารางยอดขาย", "Sales sheet view", "销售表视图") : kind === "page_view" ? tr("มุมมองหน้า (ตัวกรอง + การตั้งค่า)", "Page view (filters + settings)", "页面视图") : tr("แดชบอร์ด AI", "AI dashboard", "AI 仪表盘")}</p>
          </div>
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><X size={16} /></button>
        </div>
        <div data-guide="share-tabs" className="flex gap-1 px-4 border-b border-line">
          {TABS.map(({ k, icon: I, label }) => (
            <button key={k} onClick={() => setTab(k)} className={`h-9 px-3 inline-flex items-center gap-1.5 text-[12.5px] border-b-2 ${tab === k ? "border-brand text-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}><I size={13} />{label}</button>
          ))}
        </div>
        <div className="flex-1 overflow-auto p-5 text-sm">
          {!d ? <div className="py-10 grid place-items-center text-muted">{err ? <span className="text-danger">{err}</span> : <Loader2 className="animate-spin" />}</div>
            : tab === "people" ? <PeopleTab d={d} kind={kind} id={id} act={act} />
            : tab === "links" ? <LinksTab d={d} kind={kind} id={id} publicPath={publicPath} snapshot={snapshot} act={act} />
            : <HistoryTab events={d.events} />}
          {err && d ? <p className="text-xs text-danger mt-3">{err}</p> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function PeopleTab({ d, kind, id, act }: { d: Data; kind: ShareKind; id: string; act: (b: unknown) => Promise<void> }) {
  const [people, setPeople] = useState<Person[] | null>(null), [q, setQ] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { if (d.mine) void fetch("/api/admin/report-views?people=1").then((r) => r.json()).then((j) => setPeople(j.people ?? [])).catch(() => setPeople([])); }, [d.mine]);
  const opts = useMemo(() => (people ?? []).filter((p) => !d.shared_with.some((x) => x.id === p.id) && (!q || p.name.toLowerCase().includes(q.toLowerCase()))).slice(0, 8), [people, d.shared_with, q]);
  const save = async (shared: boolean, ids: string[]) => { setBusy(true); await act({ action: "people", kind, id, shared, shared_with: ids }); setBusy(false); };
  return (
    <div data-guide="share-people" className="space-y-4">
      <div className="rounded-xl border border-line divide-y divide-line/70">
        <Row left={<PersonChip name={d.owner?.name ?? "—"} photo={d.owner?.photo} />} right={<span className="inline-flex items-center gap-1 text-[11px] text-muted"><Crown size={11} />{tr("เจ้าของ", "Owner", "所有者")}</span>} />
        {d.shared ? <Row left={<span className="inline-flex items-center gap-2"><span className="h-[22px] w-[22px] rounded-full bg-brand/10 text-brand grid place-items-center"><Users size={12} /></span>{kind !== "ai_dashboard" ? tr("ทุกคนที่เปิดหน้านี้ได้", "Everyone with access to this page", "所有可访问此页者") : tr("ทุกคนที่ใช้ผู้ช่วย AI ได้", "Everyone with AI access", "所有有 AI 权限者")}</span>}
          right={d.mine ? <button disabled={busy} onClick={() => void save(false, d.shared_with.map((p) => p.id))} className="text-[11px] text-danger hover:underline">{tr("เลิกแชร์ทีม", "Stop team sharing", "取消团队共享")}</button> : null} /> : null}
        {d.shared_with.map((p) => <Row key={p.id} left={<PersonChip name={p.name} photo={p.photo} />}
          right={d.mine ? <button disabled={busy} onClick={() => void save(d.shared, d.shared_with.filter((x) => x.id !== p.id).map((x) => x.id))} className="h-6 w-6 grid place-items-center rounded-md text-muted hover:text-danger" aria-label={tr("เอาออก", "Remove", "移除")}><X size={12} /></button> : <span className="text-[11px] text-muted">{tr("ดูได้", "Can view", "可查看")}</span>} />)}
        {d.links.filter((l) => l.status === "active").length ? <Row left={<span className="inline-flex items-center gap-2"><span className="h-[22px] w-[22px] rounded-full bg-warn/15 text-warn grid place-items-center"><Globe size={12} /></span>{tr(`ผู้ถือลิงก์สาธารณะ ${d.links.filter((l) => l.status === "active").length} ลิงก์`, `Holders of ${d.links.filter((l) => l.status === "active").length} public link(s)`, "公开链接持有者")}</span>} /> : null}
      </div>
      {d.mine ? (
        <>
          {!d.shared ? <button disabled={busy} onClick={() => void save(true, d.shared_with.map((p) => p.id))} data-guide="share-team" className="w-full rounded-xl border border-line px-3 py-2.5 text-left hover:bg-surface2 inline-flex items-center gap-2"><Users size={14} className="text-brand" />{tr("แชร์ให้ทุกคนในทีมที่มีสิทธิ์เห็น", "Share with everyone who has access", "与所有有权限的人共享")}</button> : null}
          <div data-guide="share-add-person" className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("เพิ่มคน — พิมพ์ชื่อ", "Add people — type a name", "添加人员")} className="w-full h-9 pl-8 pr-3 rounded-xl border border-line bg-surface" />
          </div>
          {q ? (
            <div className="rounded-xl border border-line max-h-44 overflow-auto">
              {opts.map((p) => <button key={p.id} disabled={busy} onClick={() => { setQ(""); void save(d.shared, [...d.shared_with.map((x) => x.id), p.id]); }} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface2 text-left"><PersonChip name={p.name} photo={p.photo} /><UserPlus size={13} className="ml-auto text-muted" /></button>)}
              {people && !opts.length ? <p className="px-3 py-2 text-xs text-muted">{tr("ไม่พบชื่อ", "No match", "无匹配")}</p> : null}
            </div>
          ) : null}
        </>
      ) : <p className="text-xs text-muted">{tr("เฉพาะเจ้าของแก้การแชร์ได้", "Only the owner can change sharing", "仅所有者可更改")}</p>}
    </div>
  );
}

function LinksTab({ d, kind, id, publicPath, snapshot, act }: { d: Data; kind: ShareKind; id: string; publicPath: string; snapshot?: () => unknown; act: (b: unknown) => Promise<void> }) {
  const [label, setLabel] = useState(""), [mode, setMode] = useState<"live" | "snapshot">("live"), [exp, setExp] = useState<string>("30"), [busy, setBusy] = useState(false), [copied, setCopied] = useState("");
  const url = (t?: string) => (t ? `${window.location.origin}${publicPath}${t}` : "");
  const create = async () => {
    setBusy(true);
    const snap = mode === "snapshot" ? snapshot?.() : undefined;
    await act({ action: "create", kind, id, label, mode, days: exp === "never" ? null : Number(exp), snapshot: snap });
    setLabel(""); setBusy(false);
  };
  const STATUS = { active: [tr("ใช้งานอยู่", "Active", "使用中"), "bg-ok/12 text-ok"], disabled: [tr("ปิดใช้แล้ว", "Disabled", "已停用"), "bg-surface2 text-muted"], expired: [tr("หมดอายุ", "Expired", "已过期"), "bg-warn/15 text-warn"] } as const;
  return (
    <div className="space-y-4">
      {!publicPath ? <p className="text-xs text-muted rounded-xl bg-surface2 px-3 py-2.5">{tr("หน้านี้ยังไม่มีหน้าแสดงผลสาธารณะ — แชร์ให้คนในระบบได้ที่แท็บ “ใครเห็นได้” แล้วส่งลิงก์ภายใน (?view=)", "This page has no public renderer yet — share with people in the system instead", "此页暂无公开页面")}</p>
      : d.mine && d.can_link ? (
        <div data-guide="share-new-link" className="rounded-xl border border-line p-3 space-y-2.5">
          <p className="text-xs font-semibold text-muted flex items-center gap-1.5"><Plus size={13} />{tr("สร้างลิงก์ใหม่", "New link", "新建链接")}</p>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder={tr("ลิงก์นี้ให้ใคร? เช่น ‘คุณเอ ผู้จัดการเขต’ ‘ทีมการตลาด’ (ช่วยจำว่าใครถือลิงก์)", "Who is this link for? e.g. ‘Area manager A’", "此链接给谁？")}
            className="w-full h-9 px-3 rounded-lg border border-line bg-surface" />
          <div data-guide="share-live-snapshot" className="grid grid-cols-2 gap-2">
            <button onClick={() => setMode("live")} className={`rounded-lg border px-3 py-2 text-left ${mode === "live" ? "border-brand bg-brand/[0.06]" : "border-line hover:bg-surface2"}`}>
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium"><Radio size={13} />{tr("ข้อมูลสด", "Live", "实时")}</span>
              <span className="block text-[11px] text-muted">{tr("อัปเดตตลอด + ตามที่แก้", "Always current", "始终最新")}</span>
            </button>
            <button onClick={() => setMode("snapshot")} disabled={!snapshot} className={`rounded-lg border px-3 py-2 text-left disabled:opacity-50 ${mode === "snapshot" ? "border-brand bg-brand/[0.06]" : "border-line hover:bg-surface2"}`}>
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium"><Camera size={13} />{tr("ภาพนิ่ง ณ ตอนนี้", "Snapshot now", "当前快照")}</span>
              <span className="block text-[11px] text-muted">{snapshot ? tr("ตัวเลขคงที่ ไม่เปลี่ยน", "Numbers frozen", "数字固定") : tr("เปิดรายการนี้ก่อนจึงทำได้", "Open this item first", "请先打开")}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted inline-flex items-center gap-1"><CalendarClock size={12} />{tr("หมดอายุ", "Expires", "到期")}</span>
            <select data-guide="share-expiry" value={exp} onChange={(e) => setExp(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-xs">
              {[["1", tr("1 วัน", "1 day", "1 天")], ["7", tr("7 วัน", "7 days", "7 天")], ["30", tr("30 วัน", "30 days", "30 天")], ["90", tr("90 วัน", "90 days", "90 天")], ["365", tr("1 ปี", "1 year", "1 年")], ["never", tr("ไม่หมดอายุ", "Never", "永不过期")]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button data-guide="share-create" onClick={() => void create()} disabled={busy} className="ml-auto h-8 px-4 rounded-lg bg-brand text-brandInk text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60">{busy ? <Loader2 size={12} className="animate-spin" /> : <Globe size={12} />}{tr("สร้างลิงก์", "Create link", "创建链接")}</button>
          </div>
          <p className="text-[11px] text-muted">{tr("ผู้เปิดลิงก์ไม่ต้องล็อกอิน เห็นเฉพาะรายการนี้ ไม่มีเมนู/หน้าอื่น · ไม่มีต้นทุนและข้อมูลลูกค้า", "No login needed · this item only · no cost or customer data", "无需登录 · 仅此项 · 不含成本与顾客信息")}</p>
        </div>
      ) : d.mine ? <p className="text-xs text-warn">{tr("ต้องมีสิทธิ์ ‘แชร์รายงาน’ จึงสร้างลิงก์สาธารณะได้", "Requires the ‘share reports’ permission", "需要“共享报表”权限")}</p> : null}

      {d.links.length ? (
        <ul data-guide="share-link-list" className="space-y-2">
          {d.links.map((l) => {
            const [st, cls] = STATUS[l.status];
            return (
              <li key={l.id} className={`rounded-xl border px-3 py-2.5 space-y-2 ${l.status === "active" ? "border-line" : "border-line/60 bg-surface2/40"}`}>
                <div className="flex items-center gap-2 flex-wrap">
                  {l.mode === "snapshot" ? <Camera size={13} className="text-muted" /> : <Radio size={13} className="text-muted" />}
                  {d.mine ? <input defaultValue={l.label ?? ""} placeholder={tr("ยังไม่ระบุผู้ถือ", "Holder not set", "未设置持有者")} onBlur={(e) => { if (e.target.value !== (l.label ?? "")) void act({ action: "update", link_id: l.id, label: e.target.value }); }} className="flex-1 min-w-[120px] h-7 px-1.5 rounded-md border border-transparent hover:border-line focus:border-brand bg-transparent text-[13px] font-medium" />
                    : <span className="flex-1 text-[13px] font-medium">{l.label || tr("ลิงก์", "Link", "链接")}</span>}
                  <span className={`text-[10.5px] px-1.5 py-0.5 rounded font-medium ${cls}`}>{st}</span>
                </div>
                <p className="text-[11px] text-muted">
                  {l.mode === "snapshot" ? tr(`ภาพนิ่ง ณ ${fmt(l.snapshot_at)}`, `Snapshot of ${fmt(l.snapshot_at)}`, "快照") : tr("ข้อมูลสด", "Live", "实时")} · {tr("สร้างโดย", "by", "创建者")} {l.created_by_name} {fmt(l.created_at)} · {tr(`เปิดแล้ว ${l.views} ครั้ง`, `opened ${l.views}×`, `打开 ${l.views} 次`)}{l.last_opened_at ? tr(` · ล่าสุด ${fmt(l.last_opened_at)}`, ` · last ${fmt(l.last_opened_at)}`, ` · 最近 ${fmt(l.last_opened_at)}`) : ""}
                </p>
                {d.mine ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {l.token && l.status === "active" ? <>
                      <input readOnly value={url(l.token)} onFocus={(e) => e.currentTarget.select()} className="flex-1 min-w-[180px] h-8 px-2 rounded-lg border border-line bg-surface2 text-[11px] font-mono" />
                      <button onClick={() => { void navigator.clipboard.writeText(url(l.token)).then(() => { setCopied(l.id); setTimeout(() => setCopied(""), 1500); }); }} className="h-8 px-2.5 rounded-lg border border-line text-xs inline-flex items-center gap-1">{copied === l.id ? <Check size={12} className="text-ok" /> : <Copy size={12} />}{tr("คัดลอก", "Copy", "复制")}</button>
                    </> : null}
                    <label className="h-8 px-2 rounded-lg border border-line text-xs inline-flex items-center gap-1.5">
                      <CalendarClock size={12} className="text-muted" />
                      {l.expires_at ? <input type="date" defaultValue={dateInput(l.expires_at)} onChange={(e) => { if (e.target.value) void act({ action: "update", link_id: l.id, expires_at: `${e.target.value}T23:59:59+07:00` }); }} className="bg-transparent outline-none" />
                        : <span className="inline-flex items-center gap-1"><InfinityIcon size={12} />{tr("ไม่หมดอายุ", "No expiry", "永不过期")}</span>}
                    </label>
                    <button onClick={() => void act({ action: "update", link_id: l.id, expires_at: l.expires_at ? null : new Date(Date.now() + 30 * 86400_000).toISOString() })} className="h-8 px-2 rounded-lg border border-line text-[11px] text-muted hover:text-ink">{l.expires_at ? tr("ไม่หมดอายุ", "Never expire", "永不过期") : tr("ตั้งวันหมดอายุ", "Set expiry", "设置到期")}</button>
                    <button onClick={() => void act({ action: "update", link_id: l.id, disabled: l.status !== "disabled" })} className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1 ${l.status === "disabled" ? "border-ok/50 text-ok" : "border-line text-muted hover:text-danger"}`}><Power size={12} />{l.status === "disabled" ? tr("เปิดใช้อีกครั้ง", "Re-enable", "重新启用") : tr("ปิดใช้", "Disable", "停用")}</button>
                    <button onClick={() => void act({ action: "delete", link_id: l.id })} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:text-danger" aria-label={tr("ลบลิงก์", "Delete link", "删除链接")}><Trash2 size={13} /></button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-xs text-muted text-center py-4">{tr("ยังไม่มีลิงก์สาธารณะ", "No public links yet", "暂无公开链接")}</p>}
    </div>
  );
}

const ACTION: Record<string, (d: Record<string, unknown>) => string> = {
  link_created: (d) => tr(`สร้างลิงก์${d.label ? ` “${d.label}”` : ""} (${d.mode === "snapshot" ? "ภาพนิ่ง" : "ข้อมูลสด"} · ${d.expires_at ? `หมดอายุ ${fmt(String(d.expires_at), false)}` : "ไม่หมดอายุ"})`, `Created link${d.label ? ` “${d.label}”` : ""} (${d.mode === "snapshot" ? "snapshot" : "live data"} · ${d.expires_at ? `expires ${fmt(String(d.expires_at), false)}` : "no expiry"})`, `创建链接${d.label ? `“${d.label}”` : ""}（${d.mode === "snapshot" ? "快照" : "实时数据"} · ${d.expires_at ? `到期 ${fmt(String(d.expires_at), false)}` : "永不过期"}）`),
  link_disabled: (d) => tr(`ปิดใช้ลิงก์${d.label ? ` “${d.label}”` : ""}`, `Disabled link${d.label ? ` “${d.label}”` : ""}`, `停用链接${d.label ? `“${d.label}”` : ""}`),
  link_enabled: (d) => tr(`เปิดใช้ลิงก์${d.label ? ` “${d.label}”` : ""} อีกครั้ง`, `Re-enabled link${d.label ? ` “${d.label}”` : ""}`, `重新启用链接${d.label ? `“${d.label}”` : ""}`),
  link_expiry_changed: (d) => tr(`เปลี่ยนวันหมดอายุ${d.label ? ` “${d.label}”` : ""} → ${d.expires_at ? fmt(String(d.expires_at), false) : "ไม่หมดอายุ"}`, `Changed expiry${d.label ? ` “${d.label}”` : ""} → ${d.expires_at ? fmt(String(d.expires_at), false) : "never"}`, `更改到期${d.label ? `“${d.label}”` : ""} → ${d.expires_at ? fmt(String(d.expires_at), false) : "永不过期"}`),
  link_renamed: (d) => tr(`เปลี่ยนชื่อผู้ถือลิงก์ “${d.from ?? "-"}” → “${d.to ?? "-"}”`, `Renamed link holder “${d.from ?? "-"}” → “${d.to ?? "-"}”`, `重命名链接持有者“${d.from ?? "-"}” → “${d.to ?? "-"}”`),
  link_deleted: (d) => tr(`ลบลิงก์${d.label ? ` “${d.label}”` : ""}`, `Deleted link${d.label ? ` “${d.label}”` : ""}`, `删除链接${d.label ? `“${d.label}”` : ""}`),
  shared_team_on: () => tr("แชร์ให้ทีม", "Shared with team", "共享给团队"),
  shared_team_off: () => tr("เลิกแชร์ให้ทีม", "Stopped team sharing", "取消团队共享"),
  people_added: (d) => tr(`แชร์ให้ ${(d.names as string[] | undefined)?.join(", ") ?? ""}`, `Shared with ${(d.names as string[] | undefined)?.join(", ") ?? ""}`, "共享给"),
  people_removed: (d) => tr(`เลิกแชร์ ${(d.names as string[] | undefined)?.join(", ") ?? ""}`, `Unshared ${(d.names as string[] | undefined)?.join(", ") ?? ""}`, "取消共享"),
};
function HistoryTab({ events }: { events: Ev[] }) {
  if (!events.length) return <p className="text-xs text-muted text-center py-6">{tr("ยังไม่มีประวัติการแชร์", "No share history yet", "暂无共享记录")}</p>;
  return (
    <ol data-guide="share-history" className="relative border-l border-line ml-2 space-y-3">
      {events.map((e) => (
        <li key={e.id} className="ml-4">
          <span className="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full bg-brand/60 ring-2 ring-surface" />
          <p className="text-[13px]">{(ACTION[e.action] ?? (() => e.action))(e.detail ?? {})}</p>
          <p className="text-[11px] text-muted">{e.actor || "—"} · {fmt(e.at)}</p>
        </li>
      ))}
    </ol>
  );
}
function Row({ left, right }: { left: React.ReactNode; right?: React.ReactNode }) {
  return <div className="flex items-center gap-2 px-3 py-2">{left}<span className="ml-auto">{right}</span></div>;
}
export { Lock };
