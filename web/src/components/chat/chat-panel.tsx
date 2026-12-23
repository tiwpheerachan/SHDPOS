"use client";
// แผงแชท (ลอยด้านขวา ไม่บังหน้าที่ทำงานอยู่) — รายชื่อห้อง · ห้องสนทนา · ส่งไฟล์/ชีต/ลิงก์หน้าปัจจุบัน
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, ArrowDown, ArrowLeft, Bell, BellOff, Check, CheckCheck, Clock, CornerUpLeft, Copy, Download, FileSpreadsheet, FileText, FolderOpen, Link2, Loader2, LogOut, Maximize2, MessageCircle, MessagesSquare, Minimize2, MoreHorizontal, Paperclip, Pencil, Plus, RotateCcw, Search, SendHorizontal, Settings2, Table2, Trash2, Undo2, UserPlus, Users, WifiOff, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import { Lightbox, type LightboxItem } from "@/components/ui/lightbox";
import { useToast } from "@/components/toast-host";
import { tr } from "@/lib/i18n/tr";
import { pollWhileVisible } from "@/lib/poll";
import { chatGet, chatPost, chatUpload, useChat, type Outgoing } from "@/lib/chat-store";
import { CHAT_ATT_MAX, CHAT_BODY_MAX, CHAT_EXT, CHAT_FILE_MAX, extOf, type ChatAtt, type ChatMsg, type ChatPerson, type ChatTable, type ChatThread } from "@/lib/chat-types";
import { SheetPicker } from "./sheet-picker";
import { kindLabel, KindIcon, LiveRequest, PendingWith, RequestPicker, RequestsPane } from "./requests";

const fileUrl = (id: string, q = "") => `/api/chat?kind=file&id=${id}${q}`;
const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
type FileAtt = Extract<ChatAtt, { t: "file" }>;
const isImg = (a: ChatAtt): boolean => a.t === "file" && a.mime.startsWith("image/") && !/hei[cf]/.test(a.mime);
const loc = () => tr("th-TH", "en-GB", "zh-CN");
const clock = (s: string) => new Date(s).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
const dayKey = (s: string) => new Date(s).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
function dayLabel(s: string) { const k = dayKey(s), now = Date.now(); if (k === dayKey(new Date(now).toISOString())) return tr("วันนี้", "Today", "今天"); if (k === dayKey(new Date(now - 86400_000).toISOString())) return tr("เมื่อวาน", "Yesterday", "昨天"); return new Date(s).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }); }
const when = (s: string) => (dayKey(s) === dayKey(new Date().toISOString()) ? clock(s) : new Date(s).toLocaleDateString(loc(), { day: "numeric", month: "short", timeZone: "Asia/Bangkok" }));
const attName = (t: string | null) => (t === "file" ? tr("ส่งไฟล์", "Sent a file", "发送了文件") : t === "table" ? tr("ส่งข้อมูลจากชีต", "Sent sheet data", "发送了表格数据") : t === "sheet" ? tr("ส่งชีต", "Sent a sheet", "发送了工作表") : t === "link" ? tr("ส่งลิงก์", "Sent a link", "发送了链接") : t === "req" ? tr("ส่งคำขออนุมัติ", "Sent an approval request", "发送了审批申请") : "");
function sysText(a: ChatAtt | undefined, who: string) {
  if (a?.t !== "sys") return tr("มีการเปลี่ยนแปลงในกลุ่ม", "Group updated", "群组已更新");
  const n = (a.names ?? []).join(", ");
  return a.e === "create" ? tr(`${who} สร้างกลุ่ม “${a.title}”`, `${who} created “${a.title}”`, `${who} 创建了“${a.title}”`) : a.e === "add" ? tr(`${who} เพิ่ม ${n}`, `${who} added ${n}`, `${who} 添加了 ${n}`)
    : a.e === "remove" ? tr(`${who} นำ ${n} ออก`, `${who} removed ${n}`, `${who} 移除了 ${n}`) : a.e === "rename" ? tr(`${who} เปลี่ยนชื่อกลุ่มเป็น “${a.title}”`, `${who} renamed the group to “${a.title}”`, `${who} 将群名改为“${a.title}”`) : tr(`${who} ออกจากกลุ่ม`, `${who} left`, `${who} 已退出`);
}
/** ลิงก์เว็บ + เลขบิล (สาขา-วันที่-ลำดับ) ในข้อความ กดได้ */
function Rich({ text, onHref, admin }: { text: string; onHref: (h: string) => void; admin: boolean }) {
  const parts = text.split(/(https?:\/\/[^\s<>"]+|\b[A-Z0-9][A-Z0-9-]{1,24}-\d{6}-\d{3,5}\b)/g);
  return <>{parts.map((p, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
    if (p.startsWith("http")) { const inApp = p.startsWith(`${window.location.origin}/admin`) || p.startsWith(`${window.location.origin}/pos`); return inApp ? <button key={i} type="button" onClick={() => onHref(p.slice(window.location.origin.length))} className="underline underline-offset-2 break-all text-left">{p}</button> : <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 break-all">{p}</a>; }
    if (!admin) return <Fragment key={i}>{p}</Fragment>;
    const d = /-(\d\d)(\d\d)(\d\d)-\d+$/.exec(p);
    return <button key={i} type="button" title={tr("เปิดบิลนี้", "Open this bill", "打开此单据")} onClick={() => onHref(`/admin/sales?tab=bills&q=${encodeURIComponent(p)}${d ? `&day=20${d[1]}-${d[2]}-${d[3]}` : ""}`)} className="font-mono underline underline-offset-2">{p}</button>;
  })}</>;
}
const Icon = ({ label, onClick, children, active, disabled, "data-guide": guide }: { label: string; onClick: () => void; children: ReactNode; active?: boolean; "data-guide"?: string; disabled?: boolean }) => <button type="button" data-guide={guide} disabled={disabled} aria-label={label} title={label} onClick={onClick} className={clsx("h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 shrink-0 disabled:opacity-40", active ? "bg-surface2 text-ink" : "text-muted hover:text-ink")}>{children}</button>;

/** รูปย่อ ≤480px (แสดงเร็ว ไม่กินเน็ต) */
async function thumbOf(f: File): Promise<{ blob: Blob | null; w: number; h: number } | null> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return null;
  try { const b = await createImageBitmap(f), k = Math.min(1, 480 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); const out = { w: b.width, h: b.height }; b.close(); return { ...out, blob: await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.75)) }; } catch { return null; }
}

// ═════════════ สิ่งแนบ ═════════════
type Act = { href: (h: string) => void; view: (id: string) => void; table: (id: string) => void; excel: (a: Extract<ChatAtt, { t: "file" }>) => void; sheet: boolean };
function Atts({ list, act }: { list: ChatAtt[]; act: Act }) {
  const imgs = list.filter(isImg) as FileAtt[], rest = list.filter((a) => !isImg(a));
  const card = "w-full min-w-[220px] max-w-full rounded-xl border border-line bg-surface text-ink text-left";
  return (
    <div className="space-y-1.5">
      {imgs.length ? <div className={clsx("grid gap-1", imgs.length > 1 && "grid-cols-2")}>{imgs.map((a) => (
        // eslint-disable-next-line @next/next/no-img-element -- ไฟล์ส่วนตัวผ่านลิงก์ชั่วคราว
        <button key={a.id} type="button" onClick={() => act.view(a.id)} className="overflow-hidden rounded-xl bg-surface2 border border-line/60"><img src={fileUrl(a.id, a.thumb ? "&thumb=1" : "")} alt={a.name} loading="lazy" className="w-full max-h-[240px] object-cover" style={{ aspectRatio: imgs.length > 1 ? "1" : a.w && a.h ? `${a.w}/${a.h}` : undefined, minWidth: imgs.length > 1 ? 110 : 160 }} /></button>))}</div> : null}
      {rest.map((a, i) => a.t === "file" ? (
        <div key={a.id} className={`${card} px-2.5 py-2 flex items-center gap-2.5`}>
          <span className={clsx("h-9 w-9 rounded-lg grid place-items-center shrink-0", /sheet|excel|csv/.test(a.mime) ? "bg-emerald-500/12 text-emerald-600" : /pdf/.test(a.mime) ? "bg-rose-500/12 text-rose-600" : "bg-sky-500/12 text-sky-600")}>{/sheet|excel|csv/.test(a.mime) ? <FileSpreadsheet size={17} /> : <FileText size={17} />}</span>
          <span className="min-w-0 flex-1"><a href={fileUrl(a.id)} target="_blank" rel="noopener" className="block text-[12.5px] font-medium truncate hover:underline" title={a.name}>{a.name}</a><span className="text-[11px] text-muted">{size(a.size)}{act.sheet && ["xlsx", "xls", "csv"].includes(extOf(a.name)) ? <> · <button type="button" onClick={() => act.excel(a)} className="text-emerald-700 dark:text-emerald-400 hover:underline">{tr("เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开")}</button></> : null}</span></span>
          <a href={fileUrl(a.id, "&dl=1")} aria-label={tr("ดาวน์โหลด", "Download", "下载")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><Download size={15} /></a>
        </div>
      ) : a.t === "table" ? (
        <button key={a.id} type="button" onClick={() => act.table(a.id)} className={`${card} overflow-hidden hover:border-emerald-500/60`}>
          <span className="flex items-center gap-2 px-2.5 py-2"><Table2 size={15} className="text-emerald-600 shrink-0" /><span className="min-w-0"><span className="block text-[12.5px] font-medium truncate">{a.name}</span><span className="block text-[11px] text-muted truncate">{a.cols.length} {tr("คอลัมน์", "columns", "列")} · {a.rows.toLocaleString()} {tr("แถว", "rows", "行")}</span></span></span>
          <span className="block overflow-hidden border-t border-line"><table className="text-[10.5px] w-full"><thead className="bg-surface2"><tr>{a.cols.slice(0, 4).map((c, k) => <th key={k} className="px-2 py-1 text-left font-semibold max-w-[110px] truncate">{c}</th>)}</tr></thead><tbody>{a.preview.slice(0, 3).map((r, k) => <tr key={k} className="border-t border-line/70">{a.cols.slice(0, 4).map((_, j) => <td key={j} className="px-2 py-1 max-w-[110px] truncate tnum">{typeof r[j] === "number" ? (r[j] as number).toLocaleString() : r[j]}</td>)}</tr>)}</tbody></table></span>
          <span className="block px-2.5 py-1.5 text-[11.5px] text-emerald-700 dark:text-emerald-400 border-t border-line">{tr("ดูทั้งหมด", "View all", "查看全部")}</span>
        </button>
      ) : a.t === "req" ? <LiveRequest key={`${a.kind}${a.id}`} r={a} onHref={act.href} />
      : a.t === "sheet" || a.t === "link" ? (
        <button key={i} type="button" onClick={() => act.href(a.t === "sheet" ? `/admin/sheets/${a.id}` : a.href)} className={`${card} px-2.5 py-2 flex items-center gap-2.5 hover:border-violet-500`}>
          <span className={clsx("h-9 w-9 rounded-lg grid place-items-center shrink-0", a.t === "sheet" ? "bg-emerald-500/12 text-emerald-600" : "bg-violet-500/20 text-ink")}>{a.t === "sheet" ? <FileSpreadsheet size={17} /> : <Link2 size={16} />}</span>
          <span className="min-w-0"><span className="block text-[12.5px] font-medium truncate">{a.t === "sheet" ? a.title : a.label}</span><span className="block text-[11px] text-muted">{a.t === "sheet" ? tr("ชีตงาน · กดเพื่อเปิด", "Sheet · click to open", "工作表 · 点击打开") : tr("หน้าในระบบ · กดเพื่อเปิด", "App page · click to open", "系统页面 · 点击打开")}</span></span>
        </button>
      ) : null)}
    </div>
  );
}

function TableView({ id, onClose, canSheet }: { id: string; onClose: () => void; canSheet: boolean }) {
  const [d, setD] = useState<(ChatTable & { name: string }) | null>(null), [err, setErr] = useState(""), [q, setQ] = useState(""), router = useRouter(), toast = useToast((s) => s.push);
  useEffect(() => { chatGet<ChatTable & { name: string }>({ kind: "table", id }).then(setD).catch((e) => setErr((e as Error).message)); }, [id]);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } }; window.addEventListener("keydown", h, true); return () => window.removeEventListener("keydown", h, true); }, [onClose]);
  const rows = useMemo(() => { const t = q.trim().toLowerCase(); return d ? (t ? d.rows.filter((r) => r.some((v) => String(v ?? "").toLowerCase().includes(t))) : d.rows) : []; }, [d, q]);
  const cols = () => d!.cols.map((label, i) => ({ key: `c${i}`, label })), objs = () => rows.map((r) => Object.fromEntries(r.map((v, i) => [`c${i}`, v ?? ""])));
  async function toSheet() { try { const { openExcelInSheet } = await import("@/components/admin/open-in-sheet-button"); if (await openExcelInSheet({ title: d!.name, source: "chat", columns: cols(), rows: objs(), navigate: (h) => router.push(h) })) onClose(); } catch (e) { toast({ tone: "danger", title: (e as Error).message }); } }
  async function xls() { const { downloadExcel } = await import("@/lib/export"); downloadExcel(d!.name, cols(), objs(), d!.name); }
  async function copy() { try { await navigator.clipboard.writeText([d!.cols, ...rows].map((r) => r.map((v) => String(v ?? "").replace(/[\t\n]/g, " ")).join("\t")).join("\n")); toast({ tone: "ok", title: tr("คัดลอกแล้ว วางใน Excel ได้เลย", "Copied — paste into Excel", "已复制，可粘贴到 Excel") }); } catch { toast({ tone: "danger", title: tr("คัดลอกไม่สำเร็จ", "Copy failed", "复制失败") }); } }
  const b = "h-9 px-3 rounded-xl border border-line text-[12.5px] inline-flex items-center gap-1.5 hover:bg-surface2 disabled:opacity-40";
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={d?.name ?? ""} className="fixed inset-0 z-[70] grid place-items-center p-2 sm:p-6"><div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative w-full max-w-[1000px] max-h-[88vh] rounded-2xl bg-surface border border-line shadow-2xl flex flex-col overflow-hidden">
        <header className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line"><div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{d?.name ?? "…"}</p><p className="text-[11.5px] text-muted truncate">{d ? `${d.from} · ${rows.length.toLocaleString()} ${tr("แถว", "rows", "行")} · ${tr("ค่า ณ ตอนส่ง", "values when sent", "发送时的值")}` : ""}</p></div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาในตาราง", "Search table", "搜索表格")} className="h-9 w-40 rounded-xl bg-surface2 px-3 text-[12.5px] outline-none" />
          <button type="button" className={b} disabled={!d} onClick={() => void copy()}><Copy size={14} />{tr("คัดลอก", "Copy", "复制")}</button><button type="button" className={b} disabled={!d} onClick={() => void xls()}><Download size={14} />Excel</button>
          {canSheet ? <button type="button" className={b} disabled={!rows.length} onClick={() => void toSheet()}><FileSpreadsheet size={14} />{tr("เปิดเป็นชีตของฉัน", "Open as my sheet", "作为我的工作表打开")}</button> : null}
          <Icon label={tr("ปิด", "Close", "关闭")} onClick={onClose}><X size={17} /></Icon></header>
        {err ? <p className="p-8 text-center text-danger text-sm">{err}</p> : !d ? <div className="p-12 grid place-items-center"><Loader2 className="animate-spin text-muted" /></div> : <div className="overflow-auto"><table className="text-[12px] min-w-full"><thead className="sticky top-0 bg-surface2"><tr><th className="px-2.5 py-2 text-muted font-normal">#</th>{d.cols.map((c, i) => <th key={i} className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">{c}</th>)}</tr></thead><tbody>{rows.slice(0, 500).map((r, i) => <tr key={i} className="border-t border-line"><td className="px-2.5 py-1.5 text-muted tnum">{i + 1}</td>{r.map((v, j) => <td key={j} className={clsx("px-2.5 py-1.5 whitespace-nowrap max-w-[320px] truncate", typeof v === "number" && "text-right tnum")}>{typeof v === "number" ? v.toLocaleString(undefined, { maximumFractionDigits: 6 }) : v}</td>)}</tr>)}</tbody></table>{rows.length > 500 ? <p className="p-3 text-center text-[12px] text-muted">{tr(`แสดง 500 จาก ${rows.length.toLocaleString()} แถว — เปิดเป็นชีตหรือดาวน์โหลดเพื่อดูครบ`, `Showing 500 of ${rows.length.toLocaleString()} rows — open or download for all`, `显示 500 / ${rows.length.toLocaleString()} 行 — 打开或下载查看全部`)}</p> : null}</div>}
      </div></div>, document.body);
}

// ═════════════ เลือกคน (คุยใหม่ / สร้างกลุ่ม / เพิ่มสมาชิก) ═════════════
function PeoplePicker({ mode, startGroup = false, exclude = [], onDone, onBack }: { mode: "new" | "add"; startGroup?: boolean; exclude?: string[]; onDone: (r: { pid?: string; pids?: string[]; title?: string }) => Promise<void>; onBack: () => void }) {
  const [q, setQ] = useState(""), [list, setList] = useState<ChatPerson[] | null>(null), [pick, setPick] = useState<ChatPerson[]>([]), [group, setGroup] = useState(mode === "add" || startGroup), [teams, setTeams] = useState<{ key: string; name: string; kind: "branch" | "approvers"; people: ChatPerson[] }[]>([]), [title, setTitle] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { let on = true; const t = setTimeout(() => chatGet<{ items: ChatPerson[] }>({ kind: "people", q }).then((j) => on && setList(j.items)).catch((e) => on && setErr((e as Error).message)), q ? 220 : 0); return () => { on = false; clearTimeout(t); }; }, [q]);
  useEffect(() => { if (group) chatGet<{ items: typeof teams }>({ kind: "teams" }).then((j) => setTeams(j.items)).catch(() => undefined); }, [group]);
  const addTeam = (t: (typeof teams)[number]) => { setPick((x) => [...x, ...t.people.filter((p) => !exclude.includes(p.pid) && !x.some((y) => y.pid === p.pid))]); if (!title.trim() && mode === "new") setTitle(t.kind === "branch" ? `${tr("ทีม", "Team", "团队")} ${t.name}` : `${tr("ผู้อนุมัติ", "Approvers", "审批人")} ${t.name}`); };
  const go = async (r: Parameters<typeof onDone>[0]) => { setBusy(true); setErr(""); try { await onDone(r); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const has = (p: ChatPerson) => pick.some((x) => x.pid === p.pid), shown = list?.filter((p) => !exclude.includes(p.pid));
  return (
    <div className="absolute inset-0 z-20 bg-surface flex flex-col">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><Icon label={tr("กลับ", "Back", "返回")} onClick={onBack}><ArrowLeft size={17} /></Icon><p className="text-[14px] font-semibold flex-1">{mode === "add" ? tr("เพิ่มสมาชิก", "Add members", "添加成员") : group ? tr("สร้างกลุ่ม", "New group", "新建群组") : tr("คุยกับใคร", "New chat", "新聊天")}</p>
        {mode === "new" ? <button type="button" data-guide="chat-new-group" onClick={() => { setGroup(!group); setPick([]); }} className="h-9 px-3 rounded-xl text-[12.5px] border border-line hover:bg-surface2 inline-flex items-center gap-1.5"><Users size={14} />{group ? tr("คุยคนเดียว", "One person", "单人") : tr("สร้างกลุ่ม", "New group", "新建群组")}</button> : null}</header>
      <div className="p-3 space-y-2">
        {group && mode === "new" ? <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={tr("ชื่อกลุ่ม เช่น ทีม Dreame ภาคกลาง", "Group name", "群组名称")} className="w-full h-10 rounded-xl border border-line bg-surface px-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" /> : null}
        <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาชื่อ สาขา หรือตำแหน่ง", "Search name, branch or job title", "搜索姓名、门店或职位")} className="w-full h-10 rounded-xl bg-surface2 pl-9 pr-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
        {pick.length ? <div className="flex flex-wrap gap-1.5">{pick.map((p) => <button key={p.pid} type="button" onClick={() => setPick(pick.filter((x) => x !== p))} className="h-7 pl-1 pr-2 rounded-full bg-violet-500/15 text-[12px] inline-flex items-center gap-1"><Avatar name={p.name} src={p.avatar} size={20} />{p.name}<X size={11} /></button>)}</div> : null}
        {group && !q && teams.length ? <div><p className="text-[12px] text-muted mb-1.5">{tr("เพิ่มทั้งทีมในครั้งเดียว", "Add a whole team", "一次添加整个团队")}</p><div className="flex gap-1.5 overflow-x-auto pb-1">{teams.map((t) => <button key={t.key} type="button" onClick={() => addTeam(t)} className="h-8 px-3 rounded-full border border-line text-[12.5px] whitespace-nowrap hover:bg-surface2">{t.kind === "approvers" ? `${tr("ผู้อนุมัติ", "Approvers", "审批人")} ` : ""}{t.name} <span className="text-muted tnum">{t.people.length}</span></button>)}</div></div> : null}
        {mode === "add" ? <p className="text-[12px] text-muted">{tr("คนที่เพิ่มเข้ามาจะเห็นข้อความเก่าในกลุ่มด้วย", "New members can also see earlier messages", "新成员也能看到之前的消息")}</p> : null}
        {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
      </div>
      <ul className="flex-1 overflow-y-auto px-2 pb-2">
        {!list && !err ? <li className="py-8 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></li> : null}
        {shown?.map((p) => <li key={p.pid}><button type="button" disabled={busy} onClick={() => (group ? setPick(has(p) ? pick.filter((x) => x.pid !== p.pid) : [...pick, p]) : void go({ pid: p.pid }))} className="w-full flex items-center gap-3 text-left rounded-xl px-2.5 py-2 hover:bg-surface2"><Avatar name={p.name} src={p.avatar} size={36} /><span className="min-w-0 flex-1"><span className="block text-[13px] font-medium truncate" translate="no">{p.name}</span><span className="block text-[11.5px] text-muted truncate">{[p.title, p.branch].filter(Boolean).join(" · ") || "—"}</span></span>{group ? <span className={clsx("h-5 w-5 rounded-full border grid place-items-center", has(p) ? "bg-brand border-brand text-brandInk" : "border-line")}>{has(p) ? <Check size={12} /> : null}</span> : null}</button></li>)}
        {shown && !shown.length ? <li className="text-center text-[12.5px] text-muted py-8">{tr("ไม่พบคนที่ค้นหา", "No one found", "未找到")}</li> : null}
      </ul>
      {group ? <footer className="p-3 border-t border-line"><button type="button" disabled={busy || !pick.length || (mode === "new" && !title.trim())} onClick={() => void go({ pids: pick.map((p) => p.pid), title })} className="w-full h-11 rounded-xl bg-brand text-brandInk text-[13px] font-medium disabled:opacity-45">{mode === "add" ? tr(`เพิ่ม ${pick.length} คน`, `Add ${pick.length}`, `添加 ${pick.length} 人`) : tr(`สร้างกลุ่ม (${pick.length + 1} คน)`, `Create group (${pick.length + 1})`, `创建群组（${pick.length + 1} 人）`)}</button></footer> : null}
    </div>
  );
}

// ═════════════ ข้อมูลห้อง: สมาชิก + ไฟล์ทั้งหมด ═════════════
function RoomInfo({ t, me, act, onBack, onAdd, onLeft, refresh }: { t: ChatThread; me: string; act: Act; onBack: () => void; onAdd: () => void; onLeft: () => void; refresh: () => Promise<void> }) {
  const [files, setFiles] = useState<{ msg: number; name: string; at: string; a: ChatAtt }[] | null>(null), [name, setName] = useState(t.title), [sure, setSure] = useState(""), [err, setErr] = useState("");
  useEffect(() => { chatGet<{ items: NonNullable<typeof files> }>({ kind: "files", thread: t.id }).then((j) => setFiles(j.items)).catch((e) => setErr((e as Error).message)); }, [t.id]);
  const run = async (b: Record<string, unknown>, done?: () => void) => { setErr(""); try { await chatPost({ thread: t.id, ...b }); setSure(""); if (done) done(); await refresh(); } catch (e) { setErr((e as Error).message); } };
  return (
    <div className="absolute inset-0 z-20 bg-surface flex flex-col">
      <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><Icon label={tr("กลับ", "Back", "返回")} onClick={onBack}><ArrowLeft size={17} /></Icon><p className="text-[14px] font-semibold truncate">{t.title}</p></header>
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
        <button type="button" onClick={() => void run({ action: "mute", on: !t.muted })} className="w-full h-11 px-3 rounded-xl border border-line text-[13px] flex items-center gap-2.5 hover:bg-surface2">{t.muted ? <BellOff size={16} /> : <Bell size={16} />}{t.muted ? tr("ปิดเสียงอยู่ · กดเพื่อเปิดแจ้งเตือน", "Muted · click to unmute", "已静音 · 点击开启通知") : tr("แจ้งเตือนเปิดอยู่ · กดเพื่อปิดเสียง", "Notifications on · click to mute", "通知已开 · 点击静音")}</button>
        {t.kind === "group" && t.mine ? <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run({ action: "rename", title: name }); }}><input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} aria-label={tr("ชื่อกลุ่ม", "Group name", "群组名称")} className="flex-1 min-w-0 h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /><button disabled={!name.trim() || name === t.title} className="h-10 px-3 rounded-xl bg-brand text-brandInk text-[12.5px] disabled:opacity-40">{tr("เปลี่ยนชื่อ", "Rename", "重命名")}</button></form> : null}
        <section><div className="flex items-center mb-1.5"><p className="text-[13px] font-semibold">{tr("สมาชิก", "Members", "成员")} <span className="text-muted font-normal tnum">{t.members.length}</span></p>{t.kind === "group" ? <button type="button" onClick={onAdd} className="ml-auto h-8 px-2.5 rounded-lg text-[12.5px] hover:bg-surface2 inline-flex items-center gap-1.5"><UserPlus size={14} />{tr("เพิ่ม", "Add", "添加")}</button> : null}</div>
          <ul>{t.members.map((m) => <li key={m.pid} className="flex items-center gap-3 py-1.5"><Avatar name={m.name} src={m.avatar} size={32} /><span className="min-w-0 flex-1"><span className="block text-[13px] truncate" translate="no">{m.name}{m.pid === me ? ` (${tr("ฉัน", "me", "我")})` : ""}</span><span className="block text-[11.5px] text-muted truncate">{[t.kind === "group" && m.role === "owner" ? tr("ผู้ดูแลกลุ่ม", "Group admin", "群管理员") : "", m.title, m.branch].filter(Boolean).join(" · ")}</span></span>
            {t.kind === "group" && t.mine && m.pid !== me ? <button type="button" onClick={() => (sure === m.pid ? void run({ action: "remove", pid: m.pid }) : setSure(m.pid))} className={clsx("h-8 px-2.5 rounded-lg text-[12px]", sure === m.pid ? "bg-danger text-white" : "text-muted hover:bg-surface2")}>{sure === m.pid ? tr("ยืนยันนำออก", "Confirm", "确认移除") : tr("นำออก", "Remove", "移除")}</button> : null}</li>)}</ul></section>
        <section><p className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><FolderOpen size={14} />{tr("ไฟล์และข้อมูลที่ส่งในห้องนี้", "Files & data in this chat", "本聊天的文件与数据")}</p>
          {!files ? <Loader2 size={16} className="animate-spin text-muted" /> : files.length ? <ul className="space-y-3">{files.map((f, i) => <li key={i}><p className="text-[11.5px] text-muted mb-1">{f.name} · {when(f.at)}</p><div className="max-w-[320px]"><Atts list={[f.a]} act={act} /></div></li>)}</ul> : <p className="text-[12.5px] text-muted">{tr("ยังไม่มีไฟล์", "No files yet", "暂无文件")}</p>}</section>
        {t.kind === "group" ? <button type="button" onClick={() => (sure === "leave" ? void run({ action: "leave" }, onLeft) : setSure("leave"))} className="w-full h-11 rounded-xl border border-danger/40 text-danger text-[13px] inline-flex items-center justify-center gap-2 hover:bg-danger/5"><LogOut size={15} />{sure === "leave" ? tr("กดอีกครั้งเพื่อยืนยันออกจากกลุ่ม", "Click again to leave", "再次点击确认退出") : tr("ออกจากกลุ่ม", "Leave group", "退出群组")}</button> : null}
      </div>
    </div>
  );
}

// ═════════════ ห้องสนทนา ═════════════
type Uploading = { key: string; name: string; error?: string; file: File };
function Conversation({ t, wide, onBack, header }: { t: ChatThread; wide: boolean; onBack: () => void; header: ReactNode }) {
  const s = useChat(), room = s.rooms[t.id], router = useRouter(), path = usePathname(), toast = useToast((x) => x.push), admin = path.startsWith("/admin");
  const draftKey = `shd:chat:draft:${s.me}:${t.id}`;
  const [body, setBody] = useState(() => { try { return localStorage.getItem(draftKey) ?? ""; } catch { return ""; } });
  const [att, setAtt] = useState<ChatAtt[]>([]), [ups, setUps] = useState<Uploading[]>([]), [reply, setReply] = useState<ChatMsg | null>(null), [edit, setEdit] = useState<ChatMsg | null>(null), [menu, setMenu] = useState<number | null>(null), [plus, setPlus] = useState(false), [pickReq, setPickReq] = useState(false), [find, setFind] = useState<string | null>(null), [hits, setHits] = useState<{ id: number; name: string; body: string; at: string }[] | null>(null), [flash, setFlash] = useState(0), [sheet, setSheet] = useState<{ id: string; title?: string } | true | null>(null);
  const [info, setInfo] = useState<"" | "info" | "add">(""), [err, setErr] = useState(""), [drag, setDrag] = useState(false), [away, setAway] = useState(false), [older, setOlder] = useState(false), [light, setLight] = useState<{ items: LightboxItem[]; i: number } | null>(null), [table, setTable] = useState("");
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null), stick = useRef(true), keep = useRef<number | null>(null);
  const items = room?.items ?? [], pending = s.outbox.filter((o) => o.thread === t.id && !items.some((m) => m.me && m.cid === o.cid));

  // ข้อความใหม่: 3 วินาทีตอนคุยกันอยู่ · เงียบเกิน 2 นาที เหลือทุก 9 วินาที
  useEffect(() => {
    let last = Date.now(), skip = 0;
    const run = async () => { if (Date.now() - last > 120_000 && skip++ % 3) return; try { if (await useChat.getState().poll(t.id)) last = Date.now(); setErr(""); } catch (e) { const st = (e as { status?: number }).status ?? 0; if (st === 403 || st === 404) { setErr((e as Error).message); void useChat.getState().loadThreads().catch(() => undefined); } else useChat.getState().set({ offline: true }); } };
    return pollWhileVisible(run, 3000, { runNow: true });
  }, [t.id]);
  useEffect(() => { try { if (body && !edit) localStorage.setItem(draftKey, body); else if (!edit) localStorage.removeItem(draftKey); } catch { /* */ } }, [body, draftKey, edit]);
  const it = s.intent, setS = s.set;
  useEffect(() => { if (!it || useChat.getState().intent !== it) return; if (it.link) setAtt((a) => [...a, { t: "link", ...it.link! }]); if (it.req) setAtt((a) => [...a, { t: "req", ...it.req! }]); if (it.sheetId) setSheet({ id: it.sheetId, title: it.sheetTitle }); setS({ intent: null }); }, [it, setS]);
  // ค้นในห้องนี้ + เลื่อนไปข้อความที่พบ
  useEffect(() => { const k = (find ?? "").trim(); if (k.length < 2) { setHits(null); return; } let on = true; const h = setTimeout(() => chatGet<{ items: NonNullable<typeof hits> }>({ kind: "search", q: k, thread: t.id }).then((j) => on && setHits(j.items)).catch(() => undefined), 280); return () => { on = false; clearTimeout(h); }; }, [find, t.id]);
  const target = s.focus?.thread === t.id ? s.focus.id : 0;
  useEffect(() => {
    if (!target) return; stick.current = false; setS({ focus: null });
    void useChat.getState().locate(t.id, target).then((ok) => { if (!ok) return; setFlash(target); setTimeout(() => document.getElementById(`chat-m-${target}`)?.scrollIntoView({ block: "center" }), 60); setTimeout(() => setFlash(0), 2400); }).catch(() => undefined);
  }, [target, t.id, setS]);
  const lastId = items.at(-1)?.id;
  useLayoutEffect(() => { const el = box.current; if (!el) return; if (keep.current !== null) { el.scrollTop = el.scrollHeight - keep.current; keep.current = null; } else if (stick.current) el.scrollTop = el.scrollHeight; }, [items.length, lastId, pending.length, ups.length]);
  useEffect(() => { if (lastId && stick.current && document.visibilityState === "visible") s.markRead(t.id); }, [lastId, t.id, t.unread]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = input.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(140, el.scrollHeight)}px`; } }, [body]);
  const onScroll = () => { const el = box.current!; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; setAway(!stick.current); if (stick.current) s.markRead(t.id); if (el.scrollTop < 60 && room?.more && !older) { setOlder(true); keep.current = el.scrollHeight - el.scrollTop; void s.loadOlder(t.id).catch(() => { keep.current = null; }).finally(() => setOlder(false)); } };

  const upload = useCallback(async (u: Uploading) => {
    setUps((x) => [...x.filter((y) => y.key !== u.key), { ...u, error: undefined }]);
    try {
      const fd = new FormData(), th = await thumbOf(u.file); fd.set("thread", t.id); fd.set("file", u.file, u.file.name || "image.png");
      if (th) { fd.set("w", String(th.w)); fd.set("h", String(th.h)); if (th.blob && u.file.size > 80_000) fd.set("thumb", th.blob, "t.jpg"); }
      const j = await chatUpload(fd); setAtt((a) => [...a, j.item]); setUps((x) => x.filter((y) => y.key !== u.key));
    } catch (e) { setUps((x) => x.map((y) => (y.key === u.key ? { ...y, error: (e as Error).message } : y))); }
  }, [t.id]);
  const addFiles = (list: File[]) => {
    const room0 = CHAT_ATT_MAX - att.length - ups.length;
    if (list.length > room0) toast({ tone: "warn", title: tr(`แนบได้ไม่เกิน ${CHAT_ATT_MAX} รายการต่อข้อความ`, `Up to ${CHAT_ATT_MAX} attachments per message`, `每条消息最多 ${CHAT_ATT_MAX} 个附件`) });
    for (const f of list.slice(0, Math.max(0, room0))) {
      if (f.size > CHAT_FILE_MAX) { toast({ tone: "warn", title: tr(`“${f.name}” ใหญ่เกิน 20MB`, `“${f.name}” is over 20MB`, `“${f.name}”超过 20MB`) }); continue; }
      if (!CHAT_EXT[extOf(f.name)]) { toast({ tone: "warn", title: tr(`ส่งไฟล์ “${f.name}” ไม่ได้`, `Can't send “${f.name}”`, `无法发送“${f.name}”`), body: tr("รองรับรูป PDF Excel CSV Word PowerPoint วิดีโอ เสียง และ ZIP", "Images, PDF, Excel, CSV, Word, PowerPoint, video, audio and ZIP", "支持图片、PDF、Excel、CSV、Word、PPT、视频、音频和 ZIP") }); continue; }
      void upload({ key: crypto.randomUUID(), name: f.name, file: f });
    }
  };
  const ready = (body.trim() || att.length) && !ups.some((u) => !u.error);
  async function submit() {
    const text = body.trim();
    if (edit) { if (!text) return; try { const j = await chatPost<{ item: ChatMsg }>({ action: "edit", id: edit.id, body: text }); s.apply(t.id, j.item); setEdit(null); setBody(""); } catch (e) { toast({ tone: "danger", title: (e as Error).message }); } return; }
    if (!ready) return;
    stick.current = true;
    s.send({ thread: t.id, body: text, reply: reply ? { id: reply.id, name: reply.name, body: reply.body.slice(0, 160) } : null, att });
    setBody(""); setAtt([]); setReply(null); input.current?.focus();
  }
  const go = (h: string) => { if (window.innerWidth < 640) s.set({ open: false }); router.push(h); };
  const act: Act = {
    href: go, table: setTable, sheet: s.can.sheet,
    view: (id) => { const imgs = items.flatMap((m) => m.att).filter(isImg) as FileAtt[]; setLight({ items: (imgs.some((x) => x.id === id) ? imgs : [{ id, name: "", mime: "image/*", size: 0 }]).map((x) => ({ url: fileUrl(x.id), name: x.name, type: x.mime, size: x.size, downloadUrl: fileUrl(x.id, "&dl=1") })), i: Math.max(0, imgs.findIndex((x) => x.id === id)) }); },
    excel: async (a) => {
      toast({ tone: "info", title: tr("กำลังเปิดไฟล์เป็นชีต…", "Opening as a sheet…", "正在作为工作表打开…") });
      try {
        const { importFile } = await import("@/lib/sheets/io"), r = await fetch(fileUrl(a.id, "&dl=1")); if (!r.ok) throw Error(`HTTP ${r.status}`);
        const im = await importFile(new File([await r.blob()], a.name)), c = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", title: im.title, data: im.wb, source: a.name, imported: true }) }), j = await c.json();
        if (!c.ok) throw Error(j.error ?? j.msg?.th ?? `HTTP ${c.status}`);
        go(`/admin/sheets/${j.id}`);
      } catch (e) { toast({ tone: "danger", title: tr("เปิดเป็นชีตไม่สำเร็จ", "Couldn't open as a sheet", "无法作为工作表打开"), body: (e as Error).message }); }
    },
  };
  const unsend = async (m: ChatMsg) => { setMenu(null); try { const j = await chatPost<{ item: ChatMsg }>({ action: "unsend", id: m.id }); s.apply(t.id, j.item); } catch (e) { toast({ tone: "danger", title: (e as Error).message }); } };
  const readers = (id: number) => t.members.filter((m) => m.pid !== s.me && (room?.reads[m.pid] ?? m.read) >= id);
  const lastMine = [...items].reverse().find((m) => m.me && m.kind === "user" && !m.deleted)?.id;
  const thisPage = () => { const label = document.querySelector("h1")?.textContent?.trim() || document.title; setAtt((a) => [...a, { t: "link", href: `${window.location.pathname}${window.location.search}`.slice(0, 500), label }]); setPlus(false); };

  const bubble = (key: string, mine: boolean, first: boolean, who: string, avatar: string | null, inner: ReactNode, foot: ReactNode, tools?: ReactNode) => (
    <div key={key} className={clsx("group flex gap-2 px-3", mine ? "flex-row-reverse" : "", first ? "mt-3" : "mt-0.5")}>
      {!mine ? <span className="w-8 shrink-0">{first ? <Avatar name={who} src={avatar} size={32} /> : null}</span> : null}
      <div className={clsx("min-w-0 max-w-[80%] flex flex-col", mine ? "items-end" : "items-start")}>
        {first && !mine && t.kind === "group" ? <p className="text-[11.5px] text-muted mb-0.5 px-1" translate="no">{who}</p> : null}
        {inner}
        {foot}
      </div>
      {tools}
    </div>);
  const quote = (r: { name: string; body: string }, mine: boolean) => <span className={clsx("block border-l-2 pl-2 mb-1 text-[12px]", mine ? "border-brandInk/50 opacity-85" : "border-violet-500 text-muted")}><b className="block font-medium">{r.name}</b><span className="block truncate">{r.body || tr("ข้อความถูกยกเลิก", "Message removed", "消息已撤回")}</span></span>;
  const textBox = (mine: boolean, r: { name: string; body: string } | null, text: string) => (text || r ? <div className={clsx("rounded-2xl px-3 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words max-w-full [overflow-wrap:anywhere]", mine ? "bg-brand text-brandInk rounded-br-md" : "bg-surface2 rounded-bl-md")}>{r ? quote(r, mine) : null}<Rich text={text} onHref={go} admin={admin} /></div> : null);

  return (
    <div className="relative flex-1 min-w-0 flex flex-col" onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }} onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles([...e.dataTransfer.files]); }}>
      <header className="flex items-center gap-1.5 px-2 h-14 border-b border-line shrink-0">
        {!wide ? <Icon label={tr("กลับไปรายการห้อง", "Back to chats", "返回聊天列表")} onClick={onBack}><ArrowLeft size={17} /></Icon> : null}
        <button type="button" onClick={() => setInfo("info")} className="min-w-0 flex-1 flex items-center gap-2.5 text-left rounded-xl px-1.5 py-1 hover:bg-surface2"><ThreadIcon t={t} size={34} me={s.me} /><span className="min-w-0"><span className="block text-[13.5px] font-semibold truncate" translate="no">{t.title}</span><span className="block text-[11.5px] text-muted truncate">{t.kind === "group" ? `${t.members.length} ${tr("คน", "people", "人")}` : [t.members.find((m) => m.pid !== s.me)?.title, t.members.find((m) => m.pid !== s.me)?.branch].filter(Boolean).join(" · ") || tr("ข้อมูลและไฟล์", "Info & files", "信息与文件")}</span></span></button>
        <Icon label={tr("ค้นหาในห้องนี้", "Search this chat", "搜索此聊天")} active={find !== null} onClick={() => setFind(find === null ? "" : null)}><Search size={16} /></Icon>
        <Icon label={tr("สมาชิกและไฟล์", "Members & files", "成员与文件")} onClick={() => setInfo("info")}><Settings2 size={16} /></Icon>{header}
      </header>
      {find !== null ? <div className="border-b border-line p-2.5 shrink-0"><input autoFocus value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setFind(null); } }} placeholder={tr("คำที่อยากหาในห้องนี้", "Find in this chat", "在此聊天中查找")} className="w-full h-9 rounded-xl bg-surface2 px-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" />
        {hits ? <ul className="max-h-[230px] overflow-y-auto mt-1.5">{hits.map((m) => <li key={m.id}><button type="button" onClick={() => { setFind(null); s.set({ focus: { thread: t.id, id: m.id } }); }} className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-surface2"><span className="block text-[11.5px] text-muted">{m.name} · {when(m.at)}</span><span className="block text-[12.5px] truncate">{m.body}</span></button></li>)}{!hits.length ? <li className="text-[12.5px] text-muted px-2 py-2">{tr("ไม่พบในห้องนี้", "Not found in this chat", "未找到")}</li> : null}</ul> : null}</div> : null}
      {t.kind === "dm" && s.can.requests ? (() => { const o = t.members.find((m) => m.pid !== s.me); return o ? <PendingWith pid={o.pid} name={o.name} onHref={go} onAttach={(c) => { setAtt((a) => [...a, { t: "req", kind: c.kind, id: c.id, no: c.no }]); input.current?.focus(); }} /> : null; })() : null}
      {s.offline ? <p role="status" className="px-3 py-1.5 bg-warn/12 text-[12px] flex items-center gap-1.5"><WifiOff size={13} />{tr("เชื่อมต่อไม่ได้ · ข้อความเก็บไว้ในเครื่อง จะส่งเองเมื่อกลับมาออนไลน์", "Offline · messages are kept on this device and will send automatically", "离线 · 消息已保存在本机，恢复后自动发送")}</p> : null}
      <div ref={box} onScroll={onScroll} data-guide="chat-messages" role="log" aria-live="polite" className="flex-1 overflow-y-auto py-3">
        {older ? <Loader2 size={16} className="mx-auto animate-spin text-muted" /> : null}
        {!room?.loaded ? (err ? <p className="text-center text-danger text-[13px] py-10">{err}</p> : <div className="h-full grid place-items-center"><Loader2 className="animate-spin text-muted" size={20} /></div>) : !items.length && !pending.length ? <div className="h-full grid place-items-center text-center px-8"><div><MessageCircle size={28} className="mx-auto text-muted/40" /><p className="text-[13px] mt-2">{tr("เริ่มคุยกันได้เลย", "Say hello", "开始聊天吧")}</p><p className="text-[12px] text-muted mt-1">{tr("ลากไฟล์มาวาง หรือกด + เพื่อส่งข้อมูลจากชีต", "Drop a file here, or press + to send sheet data", "拖入文件，或点 + 发送表格数据")}</p></div></div> : null}
        {items.map((m, i) => {
          const p = items[i - 1], newDay = !p || dayKey(p.at) !== dayKey(m.at), first = newDay || p.kind === "system" || p.from !== m.from || +new Date(m.at) - +new Date(p.at) > 300_000;
          const next = items[i + 1], end = !next || next.from !== m.from || next.kind === "system" || +new Date(next.at) - +new Date(m.at) > 300_000;
          const rd = m.me && m.id === lastMine ? readers(m.id) : [];
          return <div key={m.id} id={`chat-m-${m.id}`} className={clsx("transition-colors duration-700", flash === m.id && "bg-violet-500/15")}>
            {newDay ? <p className="text-center my-3"><span className="text-[11.5px] text-muted bg-surface2 rounded-full px-3 py-1">{dayLabel(m.at)}</span></p> : null}
            {m.kind === "system" ? <p className="text-center text-[12px] text-muted my-2 px-6">{sysText(m.att[0], m.name)}</p> : bubble(String(m.id), m.me, first, m.name, t.members.find((x) => x.pid === m.from)?.avatar ?? null,
              m.deleted ? <p className="rounded-2xl border border-dashed border-line px-3 py-1.5 text-[12.5px] text-muted italic">{tr("ข้อความถูกยกเลิก", "Message removed", "消息已撤回")}</p> : <div className={clsx("space-y-1.5 max-w-full flex flex-col", m.me ? "items-end" : "items-start")}>{textBox(m.me, m.reply, m.body)}{m.att.length ? <div className="max-w-[300px]"><Atts list={m.att} act={act} /></div> : null}</div>,
              end || m.id === lastMine ? <p className="text-[11px] text-muted mt-0.5 px-1 flex items-center gap-1 tnum">{m.edited && !m.deleted ? <span>{tr("แก้ไขแล้ว", "edited", "已编辑")} ·</span> : null}{clock(m.at)}{m.me && !m.deleted ? (rd.length ? <span className="inline-flex items-center gap-0.5" title={rd.map((x) => x.name).join(", ")}><CheckCheck size={12} className="text-violet-600 dark:text-violet-300" />{t.kind === "group" ? tr(`อ่านแล้ว ${rd.length}`, `Read by ${rd.length}`, `${rd.length} 人已读`) : tr("อ่านแล้ว", "Read", "已读")}</span> : m.id === lastMine ? <Check size={12} /> : null) : null}</p> : null,
              m.deleted ? null : <div className="relative self-center flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-70">
                <button type="button" aria-label={tr("ตอบกลับ", "Reply", "回复")} title={tr("ตอบกลับ", "Reply", "回复")} onClick={() => { setReply(m); setEdit(null); input.current?.focus(); }} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><CornerUpLeft size={14} /></button>
                <button type="button" aria-label={tr("เพิ่มเติม", "More", "更多")} aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? null : m.id)} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><MoreHorizontal size={14} /></button>
                {menu === m.id ? <><span className="fixed inset-0 z-10" onClick={() => setMenu(null)} /><div role="menu" className={clsx("absolute z-20 bottom-8 w-44 rounded-xl border border-line bg-surface shadow-xl p-1 text-[12.5px]", m.me ? "right-0" : "left-0")}>
                  {m.body ? <MenuItem icon={<Copy size={14} />} onClick={() => { setMenu(null); void navigator.clipboard.writeText(m.body).then(() => toast({ tone: "ok", title: tr("คัดลอกแล้ว", "Copied", "已复制") })).catch(() => undefined); }}>{tr("คัดลอกข้อความ", "Copy text", "复制文本")}</MenuItem> : null}
                  {m.me && m.body ? <MenuItem icon={<Pencil size={14} />} onClick={() => { setMenu(null); setReply(null); setEdit(m); setBody(m.body); input.current?.focus(); }}>{tr("แก้ไข", "Edit", "编辑")}</MenuItem> : null}
                  {m.me ? <MenuItem icon={<Undo2 size={14} />} danger onClick={() => void unsend(m)}>{tr("ยกเลิกข้อความ", "Unsend", "撤回")}</MenuItem> : <MenuItem icon={<CornerUpLeft size={14} />} onClick={() => { setMenu(null); setReply(m); }}>{tr("ตอบกลับ", "Reply", "回复")}</MenuItem>}
                </div></> : null}
              </div>)}
          </div>;
        })}
        {pending.map((o: Outgoing, i) => bubble(o.cid, true, i === 0, s.name, null, <div className="space-y-1.5 max-w-full flex flex-col items-end opacity-70">{textBox(true, o.reply, o.body)}{o.att.length ? <div className="max-w-[300px]"><Atts list={o.att} act={act} /></div> : null}</div>,
          o.error ? <p className="text-[11.5px] text-danger mt-0.5 flex flex-wrap items-center justify-end gap-x-2"><AlertCircle size={12} />{o.error}<button type="button" onClick={() => s.retry(o.cid)} className="underline inline-flex items-center gap-0.5"><RotateCcw size={11} />{tr("ส่งใหม่", "Retry", "重试")}</button><button type="button" onClick={() => s.drop(o.cid)} className="underline inline-flex items-center gap-0.5"><Trash2 size={11} />{tr("ลบ", "Discard", "删除")}</button></p>
            : <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1"><Clock size={11} />{s.offline ? tr("รอส่ง", "Waiting to send", "等待发送") : tr("กำลังส่ง", "Sending", "发送中")}</p>))}
      </div>
      {away ? <button type="button" onClick={() => { const el = box.current!; stick.current = true; el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }} className="absolute right-4 bottom-24 h-9 px-3 rounded-full bg-surface border border-line shadow-lg text-[12px] inline-flex items-center gap-1.5"><ArrowDown size={14} />{t.unread ? tr("ข้อความใหม่", "New messages", "新消息") : tr("ล่าสุด", "Latest", "最新")}</button> : null}

      <footer className="border-t border-line p-2.5 space-y-2 shrink-0" data-guide="chat-composer">
        {reply || edit ? <div className="flex items-center gap-2 rounded-xl bg-surface2 px-3 py-1.5 text-[12px]"><span className="text-violet-600 dark:text-violet-300 shrink-0">{edit ? <Pencil size={13} /> : <CornerUpLeft size={13} />}</span><span className="min-w-0 flex-1 truncate"><b>{edit ? tr("แก้ไขข้อความ", "Editing", "编辑消息") : reply!.name}</b> {(edit ?? reply)!.body || attName((edit ?? reply)!.att[0]?.t ?? null)}</span><button type="button" aria-label={tr("ยกเลิก", "Cancel", "取消")} onClick={() => { if (edit) setBody(""); setEdit(null); setReply(null); }} className="h-6 w-6 grid place-items-center rounded-md hover:bg-surface"><X size={13} /></button></div> : null}
        {att.length || ups.length ? <div className="flex flex-wrap gap-1.5">
          {att.map((a, i) => <span key={i} className="h-8 max-w-[230px] pl-2.5 pr-1 rounded-lg bg-surface2 text-[12px] inline-flex items-center gap-1.5">{a.t === "file" ? <Paperclip size={12} /> : a.t === "table" ? <Table2 size={12} className="text-emerald-600" /> : a.t === "sheet" ? <FileSpreadsheet size={12} className="text-emerald-600" /> : a.t === "req" ? <KindIcon k={a.kind} size={12} /> : <Link2 size={12} />}<span className="truncate">{a.t === "req" ? `${kindLabel(a.kind)} ${a.no ?? ""}` : a.t === "file" ? a.name : a.t === "table" ? `${a.name} · ${a.cols.length} ${tr("คอลัมน์", "columns", "列")}` : a.t === "sheet" ? a.title : a.t === "link" ? a.label : ""}</span><button type="button" aria-label={tr("เอาออก", "Remove", "移除")} onClick={() => setAtt(att.filter((_, k) => k !== i))} className="h-6 w-6 grid place-items-center rounded-md hover:bg-surface shrink-0"><X size={12} /></button></span>)}
          {ups.map((u) => <span key={u.key} title={u.error} className={clsx("h-8 max-w-[260px] pl-2.5 pr-1 rounded-lg text-[12px] inline-flex items-center gap-1.5", u.error ? "bg-danger/10 text-danger" : "bg-surface2")}>{u.error ? <AlertCircle size={12} /> : <Loader2 size={12} className="animate-spin" />}<span className="truncate">{u.error ? `${u.name}: ${u.error}` : u.name}</span>{u.error ? <><button type="button" aria-label={tr("ลองใหม่", "Retry", "重试")} onClick={() => void upload(u)} className="h-6 w-6 grid place-items-center shrink-0"><RotateCcw size={12} /></button><button type="button" aria-label={tr("เอาออก", "Remove", "移除")} onClick={() => setUps(ups.filter((x) => x.key !== u.key))} className="h-6 w-6 grid place-items-center shrink-0"><X size={12} /></button></> : null}</span>)}
        </div> : null}
        <div className="flex items-end gap-1.5">
          <div className="relative">
            <Icon data-guide="chat-attach" label={tr("แนบไฟล์ / ข้อมูลจากชีต", "Attach file or sheet data", "附加文件/表格数据")} active={plus} disabled={!!edit} onClick={() => setPlus(!plus)}><Plus size={18} /></Icon>
            {plus ? <><span className="fixed inset-0 z-10" onClick={() => setPlus(false)} /><div role="menu" className="absolute z-20 bottom-11 left-0 w-60 rounded-xl border border-line bg-surface shadow-xl p-1 text-[13px]">
              <MenuItem icon={<Paperclip size={15} />} onClick={() => { setPlus(false); file.current?.click(); }}>{tr("ไฟล์หรือรูปจากเครื่อง", "File or photo", "文件或图片")}</MenuItem>
              {s.can.sheet ? <MenuItem icon={<Table2 size={15} />} onClick={() => { setPlus(false); setSheet(true); }}>{tr("จากชีตงาน (ทั้งไฟล์/เลือกคอลัมน์)", "From a sheet (file or columns)", "来自工作表（文件/列）")}</MenuItem> : null}
              <MenuItem icon={<Link2 size={15} />} onClick={thisPage}>{tr("ลิงก์หน้าที่เปิดอยู่", "Link to this page", "当前页面链接")}</MenuItem>
              {s.can.requests ? <MenuItem icon={<Check size={15} />} onClick={() => { setPlus(false); setPickReq(true); }}>{tr("คำขออนุมัติ", "Approval request", "审批申请")}</MenuItem> : null}
            </div></> : null}
          </div>
          <input ref={file} type="file" multiple hidden accept={Object.keys(CHAT_EXT).map((e) => `.${e}`).join(",")} onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
          <textarea ref={input} rows={1} value={body} maxLength={CHAT_BODY_MAX} aria-label={tr("พิมพ์ข้อความ", "Message", "输入消息")} placeholder={tr("พิมพ์ข้อความ…", "Write a message…", "输入消息…")} onChange={(e) => setBody(e.target.value)}
            onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addFiles(f.map((x) => (extOf(x.name) ? x : new File([x], `${x.name || "image"}.${x.type.split("/")[1] || "png"}`, { type: x.type })))); } }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover:hover)").matches) { e.preventDefault(); void submit(); } else if (e.key === "Escape" && (edit || reply)) { e.stopPropagation(); if (edit) setBody(""); setEdit(null); setReply(null); } }}
            className="flex-1 min-w-0 resize-none rounded-2xl bg-surface2 px-3.5 py-2 text-[13.5px] leading-snug outline-none focus:ring-2 focus:ring-violet-500/50" />
          <button type="button" aria-label={edit ? tr("บันทึกการแก้ไข", "Save edit", "保存编辑") : tr("ส่ง", "Send", "发送")} disabled={edit ? !body.trim() : !ready} onClick={() => void submit()} className="h-9 w-9 rounded-full bg-brand text-brandInk grid place-items-center shrink-0 disabled:opacity-35">{edit ? <Check size={16} /> : <SendHorizontal size={16} />}</button>
        </div>
      </footer>
      {drag ? <div className="absolute inset-2 z-30 rounded-2xl border-2 border-dashed border-violet-500 bg-surface/90 grid place-items-center pointer-events-none text-[13.5px] font-medium">{tr("วางไฟล์ที่นี่เพื่อแนบ", "Drop to attach", "拖放到此处附加")}</div> : null}
      {pickReq ? <RequestPicker onBack={() => setPickReq(false)} onPick={(c) => { setAtt((x) => [...x, { t: "req", kind: c.kind, id: c.id, no: c.no }]); setPickReq(false); input.current?.focus(); }} /> : null}
      {sheet ? <SheetPicker thread={t.id} preset={sheet === true ? undefined : sheet} canShare={s.can.share_sheet} onBack={() => setSheet(null)} onAttach={(a) => { setAtt((x) => [...x, a]); setSheet(null); input.current?.focus(); }} /> : null}
      {info === "info" ? <RoomInfo key={t.title} t={t} me={s.me} act={act} onBack={() => setInfo("")} onAdd={() => setInfo("add")} onLeft={() => s.set({ active: null })} refresh={s.loadThreads} /> : null}
      {info === "add" ? <PeoplePicker mode="add" exclude={t.members.map((m) => m.pid)} onBack={() => setInfo("info")} onDone={async (r) => { await chatPost({ action: "add", thread: t.id, pids: r.pids }); await s.loadThreads(); setInfo("info"); }} /> : null}
      {light ? createPortal(<Lightbox items={light.items} index={light.i} onIndex={(i) => setLight({ ...light, i })} onClose={() => setLight(null)} />, document.body) : null}
      {table ? <TableView id={table} canSheet={s.can.sheet} onClose={() => setTable("")} /> : null}
    </div>
  );
}
const MenuItem = ({ icon, children, onClick, danger }: { icon: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean }) => <button type="button" role="menuitem" onClick={onClick} className={clsx("w-full flex items-center gap-2.5 text-left rounded-lg px-2.5 py-2 hover:bg-surface2", danger && "text-danger")}>{icon}<span className="min-w-0 truncate">{children}</span></button>;
function ThreadIcon({ t, size, me }: { t: ChatThread; size: number; me: string }) {
  const on = t.kind === "dm" && t.members.find((m) => m.pid !== me)?.online;
  return <span className="relative shrink-0" style={{ width: size, height: size }}>{t.kind === "group" ? <span className="h-full w-full rounded-full grid place-items-center text-white" style={{ background: "linear-gradient(135deg, #1b64be, #6a4ce2)" }}><Users size={size * 0.45} /></span> : <Avatar name={t.title} src={t.avatar} size={size} />}{on ? <span title={tr("ออนไลน์", "Online", "在线")} className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-ok ring-2 ring-surface" /> : null}</span>;
}

// ═════════════ แผงหลัก ═════════════
export function ChatPanel() {
  const s = useChat(), { open, wide, active, filter, threads, threadsReady, set, loadThreads } = s;
  const [q, setQ] = useState(""), [found, setFound] = useState<{ id: number; thread: string; name: string; me: boolean; body: string; at: string }[]>([]), [folk, setFolk] = useState<ChatPerson[]>([]), router = useRouter(), [make, setMake] = useState<null | "dm" | "group">(null), [err, setErr] = useState("");
  const load = useCallback(() => loadThreads().then(() => setErr("")).catch((e) => setErr((e as Error).message)), [loadThreads]);
  useEffect(() => { if (open) return pollWhileVisible(load, 10_000, { runNow: true }); }, [open, load]);
  useEffect(() => { const t = q.trim(); if (t.length < 2 || filter === "requests") { setFound([]); setFolk([]); return; } let on = true; const h = setTimeout(() => chatGet<{ items: typeof found }>({ kind: "search", q: t }).then((j) => on && setFound(j.items)).catch(() => undefined), 300), h2 = setTimeout(() => chatGet<{ items: ChatPerson[] }>({ kind: "people", q: t }).then((j) => on && setFolk(j.items.slice(0, 6))).catch(() => undefined), 300); return () => { on = false; clearTimeout(h); clearTimeout(h2); }; }, [q, filter]);
  const cur = threads.find((t) => t.id === active) ?? null;
  if (!open || typeof document === "undefined") return null;
  const pick = (id: string, msg?: number) => { set({ active: id, ...(msg ? { focus: { thread: id, id: msg } } : {}) }); setMake(null); };
  const go = (h: string) => { if (window.innerWidth < 640) set({ open: false }); router.push(h); };
  const waiting = s.pulse?.wait.length ?? 0;
  const tools = <><span className="hidden sm:block"><Icon label={wide ? tr("ย่อ", "Shrink", "缩小") : tr("ขยาย", "Expand", "展开")} onClick={() => set({ wide: !wide })}>{wide ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</Icon></span><Icon label={tr("ปิดแชท", "Close chat", "关闭聊天")} onClick={() => set({ open: false })}><X size={17} /></Icon></>;
  const rows = threads.filter((t) => (filter === "unread" ? t.unread > 0 : filter === "group" ? t.kind === "group" : true)).filter((t) => { const k = q.trim().toLowerCase(); return !k || t.title.toLowerCase().includes(k) || t.members.some((m) => m.name.toLowerCase().includes(k)); });
  return createPortal(
    <aside role="dialog" aria-label={tr("แชท", "Chat", "聊天")} data-guide="chat-panel" className={clsx("no-print fixed z-[55] bg-surface border border-line shadow-2xl flex overflow-hidden inset-0 sm:inset-auto sm:right-4 sm:bottom-4 sm:rounded-2xl sm:h-[min(720px,calc(100dvh-90px))]", wide ? "sm:w-[min(980px,calc(100vw-32px))]" : "sm:w-[410px]")}>
      {!cur || wide ? (
        <div className={clsx("relative flex flex-col min-w-0", wide ? "w-full sm:w-[310px] sm:border-r border-line shrink-0" : "flex-1", wide && cur && "hidden sm:flex")}>
          <header className="flex items-center gap-1 pl-4 pr-2 h-14 border-b border-line shrink-0"><p className="text-[15px] font-semibold flex-1">{tr("แชท", "Chat", "聊天")}</p><Icon data-guide="chat-new" label={tr("เริ่มแชทใหม่", "New chat", "新聊天")} onClick={() => setMake("dm")}><Pencil size={16} /></Icon><Icon data-guide="chat-make-group" label={tr("สร้างกลุ่ม", "New group", "新建群组")} onClick={() => setMake("group")}><UserPlus size={17} /></Icon>{!cur || !wide ? tools : null}</header>
          {s.intent ? <p className="mx-3 mt-3 rounded-xl bg-violet-500/12 px-3 py-2 text-[12.5px] flex items-center gap-2"><FileSpreadsheet size={14} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{tr("เลือกห้องที่จะส่ง", "Choose a chat for", "选择聊天发送")} “{s.intent.req ? `${kindLabel(s.intent.req.kind)} ${s.intent.req.no}` : s.intent.sheetTitle ?? s.intent.link?.label}”</span><button type="button" aria-label={tr("ยกเลิก", "Cancel", "取消")} onClick={() => set({ intent: null })}><X size={13} /></button></p> : null}
          <div className="p-3 relative shrink-0"><Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-muted" /><input data-guide="chat-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาคน ห้อง หรือข้อความ", "Search people, chats or messages", "搜索联系人、聊天或消息")} className="w-full h-10 rounded-xl bg-surface2 pl-9 pr-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
          <div data-guide="chat-filter" className="flex gap-1.5 px-3 pb-2 shrink-0 overflow-x-auto">{([["all", tr("ทั้งหมด", "All", "全部"), 0], ["unread", tr("ยังไม่อ่าน", "Unread", "未读"), threads.filter((t) => t.unread).length], ["group", tr("กลุ่ม", "Groups", "群组"), 0], ...(s.can.requests ? [["requests", tr("คำขอ", "Requests", "申请"), waiting] as const] : [])] as const).map(([k, l, n]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => set({ filter: k })} className={clsx("h-8 px-3 rounded-full text-[12.5px] whitespace-nowrap", filter === k ? "bg-ink text-surface" : "bg-surface2 text-muted hover:text-ink")}>{l}{n ? <span className="ml-1.5 tnum font-semibold">{n}</span> : null}</button>)}</div>
          <div className="flex-1 overflow-y-auto px-2 pb-3">
            {filter === "requests" ? <RequestsPane q={q} onHref={go} /> : <>
            {err && !threadsReady ? <div className="text-center py-10"><p className="text-[13px] text-danger">{err}</p><button type="button" onClick={() => void load()} className="mt-2 text-[12.5px] underline">{tr("ลองใหม่", "Retry", "重试")}</button></div> : !threadsReady ? <div className="py-10 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></div> : null}
            {waiting && filter === "all" && !q.trim() ? <button type="button" onClick={() => set({ filter: "requests" })} className="w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2.5 hover:bg-surface2/70">
              <span className="h-[42px] w-[42px] rounded-full bg-ink text-surface grid place-items-center shrink-0"><KindIcon k={s.pulse!.wait[0].kind} size={18} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold truncate">{tr("คำขอรออนุมัติ", "Requests to approve", "待审批申请")}</span><span className="block text-[12.5px] text-muted truncate">{kindLabel(s.pulse!.wait[0].kind)} {s.pulse!.wait[0].no}{s.pulse!.wait[0].by ? ` · ${s.pulse!.wait[0].by}` : ""}</span></span><span className="bg-rose-500 text-white text-[11px] font-semibold min-w-5 h-5 px-1.5 rounded-full grid place-items-center tnum">{waiting}</span>
            </button> : null}
            {rows.map((t) => { const l = t.last, wait = s.outbox.filter((o) => o.thread === t.id).length; return (
              <button key={t.id} type="button" onClick={() => pick(t.id)} className={clsx("w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2.5", t.id === active ? "bg-surface2" : "hover:bg-surface2/70")}>
                <ThreadIcon t={t} size={42} me={s.me} />
                <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><span className={clsx("text-[13.5px] truncate flex-1", t.unread ? "font-semibold" : "font-medium")} translate="no">{t.title}</span>{t.muted ? <BellOff size={11} className="text-muted shrink-0" /> : null}{l ? <span className="text-[11px] text-muted tnum shrink-0">{when(t.at)}</span> : null}</span>
                  <span className="flex items-center gap-2"><span className={clsx("text-[12.5px] truncate flex-1", t.unread ? "text-ink" : "text-muted")}>{wait ? tr(`รอส่ง ${wait} ข้อความ`, `${wait} waiting to send`, `${wait} 条待发送`) : !l ? tr("ยังไม่มีข้อความ", "No messages yet", "暂无消息") : l.deleted ? tr("ข้อความถูกยกเลิก", "Message removed", "消息已撤回") : l.system ? tr("มีการเปลี่ยนแปลงในกลุ่ม", "Group updated", "群组已更新") : `${l.me ? `${tr("ฉัน", "You", "我")}: ` : t.kind === "group" ? `${l.name.split(" ")[0]}: ` : ""}${l.body || attName(l.att)}`}</span>{t.unread ? <span className={clsx("min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold grid place-items-center tnum text-white", t.muted ? "bg-muted" : "bg-rose-500")}>{t.unread > 99 ? "99+" : t.unread}</span> : null}</span></span>
              </button>); })}
            {threadsReady && !threads.length ? <div className="text-center px-6 py-12"><MessagesSquare size={30} className="mx-auto text-muted/40" /><p className="text-[13.5px] font-medium mt-3">{tr("ยังไม่มีห้องแชท", "No chats yet", "暂无聊天")}</p><button type="button" onClick={() => setMake("dm")} className="mt-3 h-10 px-4 rounded-xl bg-brand text-brandInk text-[13px] font-medium">{tr("เริ่มคุยกับเพื่อนร่วมงาน", "Start a chat", "开始聊天")}</button></div> : null}
            {folk.length ? <><p className="px-2.5 pt-4 pb-1 text-[12px] text-muted">{tr("คน", "People", "联系人")}</p>{folk.map((p) => <button key={p.pid} type="button" onClick={() => void chatPost<{ id: string }>({ action: "dm", pid: p.pid }).then(async (j) => { await loadThreads(); setQ(""); pick(j.id); }).catch((e) => setErr((e as Error).message))} className="w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-surface2"><Avatar name={p.name} src={p.avatar} size={34} /><span className="min-w-0"><span className="block text-[13px] font-medium truncate" translate="no">{p.name}</span><span className="block text-[11.5px] text-muted truncate">{[p.title, p.branch].filter(Boolean).join(" · ")}</span></span></button>)}</> : null}
            {found.length ? <><p className="px-2.5 pt-4 pb-1 text-[12px] text-muted">{tr("ข้อความที่พบ", "Messages", "消息")}</p>{found.map((m) => <button key={m.id} type="button" onClick={() => pick(m.thread, m.id)} className="w-full text-left rounded-xl px-2.5 py-2 hover:bg-surface2"><span className="flex gap-2 text-[11.5px] text-muted"><span className="truncate flex-1">{threads.find((t) => t.id === m.thread)?.title} · {m.me ? tr("ฉัน", "You", "我") : m.name}</span><span className="tnum">{when(m.at)}</span></span><span className="block text-[12.5px] line-clamp-2 break-words">{m.body}</span></button>)}</> : null}
            {q.trim() && !rows.length && !found.length && !folk.length && threadsReady && threads.length ? <p className="text-center text-[12.5px] text-muted py-8">{tr("ไม่พบสิ่งที่ค้นหา", "Nothing found", "未找到")}</p> : null}
            </>}
          </div>
          {make ? <PeoplePicker key={make} mode="new" startGroup={make === "group"} onBack={() => setMake(null)} onDone={async (r) => { const j = await chatPost<{ id: string }>(r.pid ? { action: "dm", pid: r.pid } : { action: "group", pids: r.pids, title: r.title }); await loadThreads(); pick(j.id); }} /> : null}
        </div>
      ) : null}
      {cur ? <Conversation key={cur.id} t={cur} wide={wide && window.innerWidth >= 640} onBack={() => { set({ active: null }); void load(); }} header={tools} /> : wide ? <div className="hidden sm:grid flex-1 place-items-center text-[13px] text-muted">{tr("เลือกห้องทางซ้ายเพื่อเริ่มคุย", "Pick a chat on the left", "从左侧选择聊天")}</div> : null}
    </aside>, document.body);
}
