"use client";
// แชท: แผงลอยด้านขวา (ไม่บังหน้าที่ทำงานอยู่) หรือหน้าเต็ม /admin/chat · /pos/chat — รายชื่อห้อง · ห้องสนทนา · ส่งไฟล์/ชีต/ลิงก์หน้าปัจจุบัน
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertCircle, ArrowDown, Bookmark, CalendarDays, ChevronDown, Forward, Pin, PinOff, SquareArrowOutUpRight, ArrowLeft, Bell, BellOff, Check, CheckCheck, Clock, CornerUpLeft, Copy, Download, FileSpreadsheet, FileText, FolderOpen, Link2, Loader2, LogOut, Maximize2, MessageCircle, MessagesSquare, Minimize2, MoreHorizontal, Paperclip, Pencil, Plus, RotateCcw, Search, SendHorizontal, Settings2, Table2, Trash2, Undo2, UserPlus, Users, WifiOff, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import { Lightbox, type LightboxItem } from "@/components/ui/lightbox";
import { useToast } from "@/components/toast-host";
import { tr } from "@/lib/i18n/tr";
import { pollWhileVisible } from "@/lib/poll";
import { chatGet, chatPost, chatUpload, useChat, type Outgoing } from "@/lib/chat-store";
import { CHAT_ATT_MAX, CHAT_BODY_MAX, CHAT_EXT, CHAT_FILE_MAX, CHAT_FWD_MAX, CHAT_PIN_MAX, extOf, REACTIONS, type ChatAtt, type ChatMsg, type ChatPerson, type ChatTable, type ChatThread } from "@/lib/chat-types";
import { SheetPicker } from "./sheet-picker";
import { Atts, attName, clock, dayKey, dayLabel, fileUrl, Icon, isImg, MenuItem, Rich, sysText, when, type Act, type FileAtt } from "./chat-parts";
import { atOf, atPoint, PopMenu, type PopAt } from "./pop-menu";
import { ChatCalendar, Library } from "./room-side";
import { SoundButton } from "./sound-settings";
import { kindLabel, KindIcon, LiveRequest, PendingWith, RequestPicker, RequestsPane } from "./requests";

/** รูปย่อ ≤480px (แสดงเร็ว ไม่กินเน็ต) */
async function thumbOf(f: File): Promise<{ blob: Blob | null; w: number; h: number } | null> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return null;
  try { const b = await createImageBitmap(f), k = Math.min(1, 480 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); const out = { w: b.width, h: b.height }; b.close(); return { ...out, blob: await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.75)) }; } catch { return null; }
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

// ═════════════ แผงข้างห้อง: ข้อมูล · คลัง · ปฏิทิน ═════════════
type Side = "info" | "library" | "calendar";
function RoomSide({ t, me, act, tab, setTab, inline, organize, onJump, onBack, onAdd, onLeft, refresh }: { t: ChatThread; me: string; act: Act; tab: Side; setTab: (v: Side) => void; /** แสดงข้างห้อง (จอกว้าง) */ inline: boolean; organize: boolean; onJump: (thread: string, msg: number) => void; onBack: () => void; onAdd: () => void; onLeft: () => void; refresh: () => Promise<void> }) {
  const [name, setName] = useState(t.title), [sure, setSure] = useState(""), [err, setErr] = useState("");
  const run = async (b: Record<string, unknown>, done?: () => void) => { setErr(""); try { await chatPost({ thread: t.id, ...b }); setSure(""); if (done) done(); await refresh(); } catch (e) { setErr((e as Error).message); } };
  const tabs: [Side, string][] = [["info", tr("ข้อมูล", "Info", "信息")], ...(organize ? [["library", tr("คลัง", "Library", "资料库")], ["calendar", tr("ปฏิทิน", "Calendar", "日历")]] as [Side, string][] : [])];
  return (
    <div className={inline ? "w-[330px] shrink-0 border-l border-line flex flex-col min-h-0" : "absolute inset-0 z-20 bg-surface flex flex-col"}>
      <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0">{inline ? null : <Icon label={tr("กลับ", "Back", "返回")} onClick={onBack}><ArrowLeft size={17} /></Icon>}
        <div role="tablist" data-guide="chat-side" className="flex gap-1 flex-1 min-w-0">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={clsx("h-8 px-3 rounded-full text-[12.5px]", tab === k ? "bg-surface2 font-medium" : "text-muted hover:text-ink")}>{l}</button>)}</div>
        {inline ? <Icon label={tr("ปิดแผงนี้", "Close panel", "关闭面板")} onClick={onBack}><X size={16} /></Icon> : null}</header>
      {tab !== "info" ? <div className="flex-1 overflow-y-auto p-3">{tab === "library" ? <Library thread={t.id} threads={[t]} act={act} onJump={onJump} /> : <ChatCalendar thread={t.id} onJump={(m) => onJump(t.id, m)} />}</div> :
      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
        <button type="button" onClick={() => void run({ action: "mute", on: !t.muted })} className="w-full h-11 px-3 rounded-xl border border-line text-[13px] flex items-center gap-2.5 hover:bg-surface2">{t.muted ? <BellOff size={16} /> : <Bell size={16} />}{t.muted ? tr("ปิดเสียงอยู่ · กดเพื่อเปิดแจ้งเตือน", "Muted · click to unmute", "已静音 · 点击开启通知") : tr("แจ้งเตือนเปิดอยู่ · กดเพื่อปิดเสียง", "Notifications on · click to mute", "通知已开 · 点击静音")}</button>
        {t.kind === "group" && t.mine ? <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run({ action: "rename", title: name }); }}><input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} aria-label={tr("ชื่อกลุ่ม", "Group name", "群组名称")} className="flex-1 min-w-0 h-10 rounded-xl border border-line bg-surface px-3 text-[13px]" /><button disabled={!name.trim() || name === t.title} className="h-10 px-3 rounded-xl bg-brand text-brandInk text-[12.5px] disabled:opacity-40">{tr("เปลี่ยนชื่อ", "Rename", "重命名")}</button></form> : null}
        <section><div className="flex items-center mb-1.5"><p className="text-[13px] font-semibold">{tr("สมาชิก", "Members", "成员")} <span className="text-muted font-normal tnum">{t.members.length}</span></p>{t.kind === "group" ? <button type="button" onClick={onAdd} className="ml-auto h-8 px-2.5 rounded-lg text-[12.5px] hover:bg-surface2 inline-flex items-center gap-1.5"><UserPlus size={14} />{tr("เพิ่ม", "Add", "添加")}</button> : null}</div>
          <ul>{t.members.map((m) => <li key={m.pid} className="flex items-center gap-3 py-1.5"><Avatar name={m.name} src={m.avatar} size={32} /><span className="min-w-0 flex-1"><span className="block text-[13px] truncate" translate="no">{m.name}{m.pid === me ? ` (${tr("ฉัน", "me", "我")})` : ""}</span><span className="block text-[11.5px] text-muted truncate">{[t.kind === "group" && m.role === "owner" ? tr("ผู้ดูแลกลุ่ม", "Group admin", "群管理员") : "", m.title, m.branch].filter(Boolean).join(" · ")}</span></span>
            {t.kind === "group" && t.mine && m.pid !== me ? <button type="button" onClick={() => (sure === m.pid ? void run({ action: "remove", pid: m.pid }) : setSure(m.pid))} className={clsx("h-8 px-2.5 rounded-lg text-[12px]", sure === m.pid ? "bg-danger text-white" : "text-muted hover:bg-surface2")}>{sure === m.pid ? tr("ยืนยันนำออก", "Confirm", "确认移除") : tr("นำออก", "Remove", "移除")}</button> : null}</li>)}</ul></section>
        {t.kind === "group" ? <button type="button" onClick={() => (sure === "leave" ? void run({ action: "leave" }, onLeft) : setSure("leave"))} className="w-full h-11 rounded-xl border border-danger/40 text-danger text-[13px] inline-flex items-center justify-center gap-2 hover:bg-danger/5"><LogOut size={15} />{sure === "leave" ? tr("กดอีกครั้งเพื่อยืนยันออกจากกลุ่ม", "Click again to leave", "再次点击确认退出") : tr("ออกจากกลุ่ม", "Leave group", "退出群组")}</button> : null}
        {organize ? <button type="button" onClick={() => (sure === "clear" ? void useChat.getState().clear(t.id).catch((e) => setErr((e as Error).message)) : setSure("clear"))} className="w-full min-h-11 px-3 py-2 rounded-xl border border-danger/40 text-danger text-[13px] inline-flex items-center justify-center gap-2 hover:bg-danger/5"><Trash2 size={15} />{sure === "clear" ? tr("กดอีกครั้งเพื่อลบประวัติฝั่งคุณ", "Click again to delete your copy", "再次点击删除您这边的记录") : tr("ลบแชทนี้ (ฝั่งฉัน)", "Delete chat (for me)", "删除聊天（仅自己）")}</button> : null}
      </div>}
    </div>
  );
}

// ═════════════ ห้องสนทนา ═════════════
type Uploading = { key: string; name: string; error?: string; file: File };
/** ข้อความที่ปักหมุดในห้อง — แถบเดียวใต้หัวห้อง กดเพื่อดูทั้งหมด */
function PinBar({ thread, sig, onJump, onUnpin }: { thread: string; sig: string; onJump: (id: number) => void; onUnpin: (id: number) => void }) {
  const [list, setList] = useState<ChatMsg[]>([]), [open, setOpen] = useState(false);
  useEffect(() => { let on = true; chatGet<{ items: ChatMsg[] }>({ kind: "pins", thread }).then((j) => on && setList(j.items)).catch(() => undefined); return () => { on = false; }; }, [thread, sig]);
  if (!list.length) return null;
  const text = (m: ChatMsg) => m.body || attName(m.att[0]?.t ?? null);
  return <div className="border-b border-line shrink-0 text-[12.5px]">
    <button type="button" aria-expanded={open} onClick={() => (list.length > 1 ? setOpen(!open) : onJump(list[0].id))} className="w-full h-9 px-3.5 flex items-center gap-2 text-left hover:bg-surface2"><Pin size={13} className="text-violet-600 dark:text-violet-300 shrink-0" /><span className="min-w-0 flex-1 truncate"><b className="font-medium" translate="no">{list[0].name}</b> {text(list[0])}</span>{list.length > 1 ? <span className="text-muted tnum shrink-0 inline-flex items-center gap-1">{list.length}<ChevronDown size={14} className={clsx("transition-transform", open && "rotate-180")} /></span> : null}</button>
    {open ? <ul className="max-h-[40vh] overflow-y-auto pb-1.5">{list.map((m) => <li key={m.id} className="flex items-center gap-1 px-2"><button type="button" onClick={() => { setOpen(false); onJump(m.id); }} className="min-w-0 flex-1 text-left rounded-lg px-2 py-1.5 hover:bg-surface2"><span className="block text-[11.5px] text-muted truncate">{m.name} · {when(m.at)} · {tr("ปักโดย", "pinned by", "置顶者")} {m.pin}</span><span className="block truncate">{text(m)}</span></button><button type="button" aria-label={tr("เลิกปักหมุด", "Unpin", "取消置顶")} title={tr("เลิกปักหมุด", "Unpin", "取消置顶")} onClick={() => onUnpin(m.id)} className="h-8 w-8 grid place-items-center rounded-lg text-muted hover:bg-surface2"><PinOff size={13} /></button></li>)}</ul> : null}
  </div>;
}
/** ส่งต่อข้อความไปห้องอื่น */
function ForwardPicker({ m, onDone, onBack }: { m: ChatMsg; onDone: (n: number) => void; onBack: () => void }) {
  const { threads, me } = useChat(), [q, setQ] = useState(""), [to, setTo] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const k = q.trim().toLowerCase(), list = threads.filter((t) => !k || t.title.toLowerCase().includes(k));
  const go = async () => { setBusy(true); setErr(""); try { const j = await chatPost<{ n?: number }>({ action: "forward", id: m.id, threads: to }); if (!j.n) throw Error(tr("โหมดฝึก: ไม่ได้ส่งต่อจริง", "Practice mode: not actually forwarded", "练习模式：未实际转发")); onDone(j.n); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return <div className="absolute inset-0 z-20 bg-surface flex flex-col">
    <header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><Icon label={tr("กลับ", "Back", "返回")} onClick={onBack}><ArrowLeft size={17} /></Icon><p className="text-[14px] font-semibold">{tr("ส่งต่อไปที่", "Forward to", "转发到")}</p></header>
    <div className="p-3 space-y-2"><p className="rounded-xl bg-surface2 px-3 py-2 text-[12.5px] line-clamp-2 break-words"><b className="font-medium" translate="no">{m.name}</b> {m.body || attName(m.att[0]?.t ?? null)}</p><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาห้อง", "Search chats", "搜索聊天")} className="w-full h-10 rounded-xl bg-surface2 px-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" />{err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}</div>
    <ul className="flex-1 overflow-y-auto px-2">{list.map((t) => { const on = to.includes(t.id); return <li key={t.id}><button type="button" aria-pressed={on} disabled={!on && to.length >= CHAT_FWD_MAX} onClick={() => setTo(on ? to.filter((x) => x !== t.id) : [...to, t.id])} className="w-full flex items-center gap-3 text-left rounded-xl px-2.5 py-2 hover:bg-surface2 disabled:opacity-40"><ThreadIcon t={t} size={34} me={me} /><span className="min-w-0 flex-1 truncate text-[13px]" translate="no">{t.title}</span><span className={clsx("h-5 w-5 rounded-full border grid place-items-center", on ? "bg-brand border-brand text-brandInk" : "border-line")}>{on ? <Check size={12} /> : null}</span></button></li>; })}</ul>
    <footer className="p-3 border-t border-line"><button type="button" disabled={busy || !to.length} onClick={() => void go()} className="w-full h-11 rounded-xl bg-brand text-brandInk text-[13px] font-medium disabled:opacity-45">{to.length ? tr(`ส่งต่อ ${to.length} ห้อง`, `Forward to ${to.length}`, `转发到 ${to.length} 个聊天`) : tr("เลือกห้องก่อน", "Pick a chat", "请选择聊天")}</button></footer>
  </div>;
}
/** เมนูที่ต้องกดสองครั้ง (ลบ/ยกเลิก) */
function SureItem({ icon, label, sure, onClick }: { icon: ReactNode; label: string; sure: string; onClick: () => void }) { const [ask, setAsk] = useState(false); return <MenuItem icon={icon} danger onClick={() => (ask ? onClick() : setAsk(true))}>{ask ? sure : label}</MenuItem>; }

function Conversation({ t, wide, page, onBack, header }: { t: ChatThread; wide: boolean; /** หน้าแชทเต็ม */ page: boolean; onBack: () => void; header: ReactNode }) {
  const s = useChat(), room = s.rooms[t.id], router = useRouter(), path = usePathname(), toast = useToast((x) => x.push), admin = path.startsWith("/admin");
  const draftKey = `shd:chat:draft:${s.me}:${t.id}`;
  const [body, setBody] = useState(() => { try { return localStorage.getItem(draftKey) ?? ""; } catch { return ""; } });
  const [att, setAtt] = useState<ChatAtt[]>([]), [ups, setUps] = useState<Uploading[]>([]), [reply, setReply] = useState<ChatMsg | null>(null), [edit, setEdit] = useState<ChatMsg | null>(null), [menu, setMenu] = useState<{ m: ChatMsg; at: PopAt } | null>(null), [fwd, setFwd] = useState<ChatMsg | null>(null), [plus, setPlus] = useState(false), [pickReq, setPickReq] = useState(false), [find, setFind] = useState<string | null>(null), [hits, setHits] = useState<{ id: number; name: string; body: string; at: string }[] | null>(null), [flash, setFlash] = useState(0), [sheet, setSheet] = useState<{ id: string; title?: string } | true | null>(null);
  const [info, setInfo] = useState<"" | Side | "add">(""), roomy = useMedia("(min-width: 1280px)"), [err, setErr] = useState(""), [drag, setDrag] = useState(false), [away, setAway] = useState(false), [older, setOlder] = useState(false), [light, setLight] = useState<{ items: LightboxItem[]; i: number } | null>(null), [table, setTable] = useState("");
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
  // แถบปักหมุด/ช่องพิมพ์สูงขึ้น หรือรูปโหลดเสร็จ → ยังอยู่ที่ข้อความล่าสุด
  useEffect(() => { const el = box.current; if (!el) return; const f = () => { if (stick.current) el.scrollTop = el.scrollHeight; }, ro = new ResizeObserver(f); ro.observe(el); el.addEventListener("load", f, true); return () => { ro.disconnect(); el.removeEventListener("load", f, true); }; }, []);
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
  const jump = (thread: string, id: number) => { if (!(page && roomy)) setInfo(""); s.set({ active: thread, focus: { thread, id } }); };
  const go = (h: string) => { if (!page && window.innerWidth < 640) s.set({ open: false }); router.push(h); };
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
  const fail = (e: unknown) => toast({ tone: "danger", title: (e as Error).message });
  const touch = async (b: Record<string, unknown>) => { setMenu(null); try { const j = await chatPost<{ item?: ChatMsg }>(b); if (j.item) s.apply(t.id, j.item); } catch (e) { fail(e); } };
  const react = (m: ChatMsg, emoji: string) => void touch({ action: "react", id: m.id, emoji, on: !m.re?.find((x) => x.e === emoji)?.me });
  const hide = async (m: ChatMsg) => { setMenu(null); try { await chatPost({ action: "hide", id: m.id }); s.forget(t.id, m.id); } catch (e) { fail(e); } };
  const save = async (m: ChatMsg) => { setMenu(null); try { await chatPost({ action: "save", id: m.id, on: !m.saved }); s.apply(t.id, { ...m, saved: !m.saved }); toast({ tone: "ok", title: m.saved ? tr("เอาออกจากที่บันทึกแล้ว", "Removed from saved", "已取消收藏") : tr("บันทึกไว้แล้ว ดูได้ที่ตัวกรอง “บันทึกไว้”", "Saved — see the Saved filter", "已收藏，可在“收藏”中查看") }); } catch (e) { fail(e); } };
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
    <div className="relative flex-1 min-w-0 flex">
    <div className="relative flex-1 min-w-0 flex flex-col" onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrag(true); } }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }} onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles([...e.dataTransfer.files]); }}>
      <header className="flex items-center gap-1.5 px-2 h-14 border-b border-line shrink-0">
        {!wide ? <Icon label={tr("กลับไปรายการห้อง", "Back to chats", "返回聊天列表")} onClick={onBack}><ArrowLeft size={17} /></Icon> : null}
        <button type="button" onClick={() => setInfo(info === "info" ? "" : "info")} className="min-w-0 flex-1 flex items-center gap-2.5 text-left rounded-xl px-1.5 py-1 hover:bg-surface2"><ThreadIcon t={t} size={34} me={s.me} /><span className="min-w-0"><span className="block text-[13.5px] font-semibold truncate" translate="no">{t.title}</span><span className="block text-[11.5px] text-muted truncate">{t.kind === "group" ? `${t.members.length} ${tr("คน", "people", "人")}` : [t.members.find((m) => m.pid !== s.me)?.title, t.members.find((m) => m.pid !== s.me)?.branch].filter(Boolean).join(" · ") || tr("ข้อมูลและไฟล์", "Info & files", "信息与文件")}</span></span></button>
        <Icon label={tr("ค้นหาในห้องนี้", "Search this chat", "搜索此聊天")} active={find !== null} onClick={() => setFind(find === null ? "" : null)}><Search size={16} /></Icon>
        {s.can.organize ? <><Icon data-guide="chat-open-library" label={tr("คลังรูปและไฟล์", "Photos & files", "图片与文件")} active={info === "library"} onClick={() => setInfo(info === "library" ? "" : "library")}><FolderOpen size={16} /></Icon><Icon data-guide="chat-open-calendar" label={tr("ย้อนดูตามวันที่", "Go to a date", "按日期查看")} active={info === "calendar"} onClick={() => setInfo(info === "calendar" ? "" : "calendar")}><CalendarDays size={16} /></Icon></> : <Icon label={tr("สมาชิก", "Members", "成员")} onClick={() => setInfo("info")}><Settings2 size={16} /></Icon>}{header}
      </header>
      {find !== null ? <div className="border-b border-line p-2.5 shrink-0"><input autoFocus value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setFind(null); } }} placeholder={tr("คำที่อยากหาในห้องนี้", "Find in this chat", "在此聊天中查找")} className="w-full h-9 rounded-xl bg-surface2 px-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" />
        {hits ? <ul className="max-h-[230px] overflow-y-auto mt-1.5">{hits.map((m) => <li key={m.id}><button type="button" onClick={() => { setFind(null); s.set({ focus: { thread: t.id, id: m.id } }); }} className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-surface2"><span className="block text-[11.5px] text-muted">{m.name} · {when(m.at)}</span><span className="block text-[12.5px] truncate">{m.body}</span></button></li>)}{!hits.length ? <li className="text-[12.5px] text-muted px-2 py-2">{tr("ไม่พบในห้องนี้", "Not found in this chat", "未找到")}</li> : null}</ul> : null}</div> : null}
      {s.can.organize ? <PinBar thread={t.id} sig={items.filter((m) => m.pin !== undefined).map((m) => m.id).join()} onJump={(id) => jump(t.id, id)} onUnpin={(id) => void touch({ action: "pin", id, on: false })} /> : null}
      {t.kind === "dm" && s.can.requests ? (() => { const o = t.members.find((m) => m.pid !== s.me); return o ? <PendingWith pid={o.pid} name={o.name} onHref={go} onAttach={(c) => { setAtt((a) => [...a, { t: "req", kind: c.kind, id: c.id, no: c.no }]); input.current?.focus(); }} /> : null; })() : null}
      {s.offline ? <p role="status" className="px-3 py-1.5 bg-warn/10 text-[12px] flex items-center gap-1.5"><WifiOff size={13} />{tr("เชื่อมต่อไม่ได้ · ข้อความเก็บไว้ในเครื่อง จะส่งเองเมื่อกลับมาออนไลน์", "Offline · messages are kept on this device and will send automatically", "离线 · 消息已保存在本机，恢复后自动发送")}</p> : null}
      <div ref={box} onScroll={onScroll} data-guide="chat-messages" role="log" aria-live="polite" className="flex-1 overflow-y-auto py-3">
        {older ? <Loader2 size={16} className="mx-auto animate-spin text-muted" /> : null}
        {!room?.loaded ? (err ? <p className="text-center text-danger text-[13px] py-10">{err}</p> : <div className="h-full grid place-items-center"><Loader2 className="animate-spin text-muted" size={20} /></div>) : !items.length && !pending.length ? <div className="h-full grid place-items-center text-center px-8"><div><MessageCircle size={28} className="mx-auto text-muted/40" /><p className="text-[13px] mt-2">{tr("เริ่มคุยกันได้เลย", "Say hello", "开始聊天吧")}</p><p className="text-[12px] text-muted mt-1">{tr("ลากไฟล์มาวาง หรือกด + เพื่อส่งข้อมูลจากชีต", "Drop a file here, or press + to send sheet data", "拖入文件，或点 + 发送表格数据")}</p></div></div> : null}
        {items.map((m, i) => {
          const p = items[i - 1], newDay = !p || dayKey(p.at) !== dayKey(m.at), first = newDay || p.kind === "system" || p.from !== m.from || +new Date(m.at) - +new Date(p.at) > 300_000;
          const next = items[i + 1], end = !next || next.from !== m.from || next.kind === "system" || +new Date(next.at) - +new Date(m.at) > 300_000;
          const rd = m.me && m.id === lastMine ? readers(m.id) : [];
          return <div key={m.id} id={`chat-m-${m.id}`} onContextMenu={(e) => { if (m.kind !== "user" || m.deleted || (e.target as HTMLElement).closest("a,img") || window.getSelection()?.toString()) return; e.preventDefault(); setMenu({ m, at: atPoint(e.clientX, e.clientY) }); }} className={clsx("transition-colors duration-700", flash === m.id && "bg-violet-500/15")}>
            {newDay ? <p className="text-center my-3"><span className="text-[11.5px] text-muted bg-surface2 rounded-full px-3 py-1">{dayLabel(m.at)}</span></p> : null}
            {m.kind === "system" ? <p className="text-center text-[12px] text-muted my-2 px-6">{sysText(m.att[0], m.name)}</p> : bubble(String(m.id), m.me, first, m.name, t.members.find((x) => x.pid === m.from)?.avatar ?? null,
              m.deleted ? <p className="rounded-2xl border border-dashed border-line px-3 py-1.5 text-[12.5px] text-muted italic">{tr("ข้อความถูกยกเลิก", "Message removed", "消息已撤回")}</p> : <div className={clsx("space-y-1.5 max-w-full flex flex-col", m.me ? "items-end" : "items-start")}>{m.att.map((a, k) => (a.t === "fwd" ? <p key={k} className="text-[11.5px] text-muted px-1 inline-flex items-center gap-1"><Forward size={12} />{tr("ส่งต่อจาก", "Forwarded from", "转发自")} <span translate="no">{a.name}</span> · {when(a.at)}</p> : null))}{textBox(m.me, m.reply, m.body)}{m.att.some((a) => a.t !== "fwd") ? <div className="max-w-[300px]"><Atts list={m.att} act={act} /></div> : null}{m.re?.length ? <div className="flex flex-wrap gap-1">{m.re.map((x) => <button key={x.e} type="button" aria-pressed={x.me} title={x.who.join(", ")} aria-label={`${x.e} ${x.n} · ${x.who.join(", ")}`} onClick={() => react(m, x.e)} className={clsx("h-6 px-2 rounded-full border text-[12px] inline-flex items-center gap-1 tnum", x.me ? "border-violet-500/60 bg-violet-500/10" : "border-line hover:bg-surface2")}>{x.e}<span className="text-[11px]">{x.n}</span></button>)}</div> : null}</div>,
              end || m.id === lastMine ? <p className="text-[11px] text-muted mt-0.5 px-1 flex items-center gap-1 tnum">{m.pin !== undefined ? <Pin size={10} aria-label={tr("ปักหมุด", "Pinned", "已置顶")} /> : null}{m.saved ? <Bookmark size={10} aria-label={tr("บันทึกไว้", "Saved", "已收藏")} /> : null}{m.edited && !m.deleted ? <span>{tr("แก้ไขแล้ว", "edited", "已编辑")} ·</span> : null}{clock(m.at)}{m.me && !m.deleted ? (rd.length ? <span className="inline-flex items-center gap-0.5" title={rd.map((x) => x.name).join(", ")}><CheckCheck size={12} className="text-violet-600 dark:text-violet-300" />{t.kind === "group" ? tr(`อ่านแล้ว ${rd.length}`, `Read by ${rd.length}`, `${rd.length} 人已读`) : tr("อ่านแล้ว", "Read", "已读")}</span> : m.id === lastMine ? <Check size={12} /> : null) : null}</p> : null,
              m.deleted ? null : <div className="relative self-center flex opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-70">
                <button type="button" aria-label={tr("ตอบกลับ", "Reply", "回复")} title={tr("ตอบกลับ", "Reply", "回复")} onClick={() => { setReply(m); setEdit(null); input.current?.focus(); }} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><CornerUpLeft size={14} /></button>
                <button type="button" aria-label={tr("เพิ่มเติม", "More", "更多")} aria-expanded={menu?.m.id === m.id} onClick={(e) => setMenu(menu?.m.id === m.id ? null : { m, at: atOf(e.currentTarget) })} className="h-7 w-7 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><MoreHorizontal size={14} /></button>
              </div>)}
          </div>;
        })}
        {pending.map((o: Outgoing, i) => bubble(o.cid, true, i === 0, s.name, null, <div className="space-y-1.5 max-w-full flex flex-col items-end opacity-70">{textBox(true, o.reply, o.body)}{o.att.length ? <div className="max-w-[300px]"><Atts list={o.att} act={act} /></div> : null}</div>,
          o.error ? <p className="text-[11.5px] text-danger mt-0.5 flex flex-wrap items-center justify-end gap-x-2"><AlertCircle size={12} />{o.error}<button type="button" onClick={() => s.retry(o.cid)} className="underline inline-flex items-center gap-0.5"><RotateCcw size={11} />{tr("ส่งใหม่", "Retry", "重试")}</button><button type="button" onClick={() => s.drop(o.cid)} className="underline inline-flex items-center gap-0.5"><Trash2 size={11} />{tr("ลบ", "Discard", "删除")}</button></p>
            : <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1"><Clock size={11} />{s.offline ? tr("รอส่ง", "Waiting to send", "等待发送") : tr("กำลังส่ง", "Sending", "发送中")}</p>))}
      </div>
      {menu ? (() => { const m = menu.m, org = s.can.organize, rd = m.me ? readers(m.id) : []; return <PopMenu at={menu.at} end={m.me} up width={org ? 276 : 208} label={tr("จัดการข้อความ", "Message actions", "消息操作")} onClose={() => setMenu(null)}>
        {org ? <div className="flex justify-between px-1 py-1 mb-1 border-b border-line">{REACTIONS.map((e) => <button key={e} type="button" aria-label={e} onClick={() => react(m, e)} className={clsx("h-8 w-8 grid place-items-center rounded-lg text-[17px] hover:bg-surface2", m.re?.find((x) => x.e === e)?.me && "bg-violet-500/15")}>{e}</button>)}</div> : null}
        <MenuItem icon={<CornerUpLeft size={14} />} onClick={() => { setMenu(null); setEdit(null); setReply(m); setTimeout(() => input.current?.focus()); }}>{tr("ตอบกลับ", "Reply", "回复")}</MenuItem>
        {m.body ? <MenuItem icon={<Copy size={14} />} onClick={() => { setMenu(null); void navigator.clipboard.writeText(m.body).then(() => toast({ tone: "ok", title: tr("คัดลอกแล้ว", "Copied", "已复制") })).catch(() => undefined); }}>{tr("คัดลอกข้อความ", "Copy text", "复制文本")}</MenuItem> : null}
        {org ? <><MenuItem icon={<Forward size={14} />} onClick={() => { setMenu(null); setFwd(m); }}>{tr("ส่งต่อ", "Forward", "转发")}</MenuItem>
          <MenuItem icon={<Bookmark size={14} />} onClick={() => void save(m)}>{m.saved ? tr("เอาออกจากที่บันทึก", "Remove from saved", "取消收藏") : tr("บันทึกไว้ดูทีหลัง", "Save for later", "收藏")}</MenuItem>
          <MenuItem icon={m.pin !== undefined ? <PinOff size={14} /> : <Pin size={14} />} onClick={() => void touch({ action: "pin", id: m.id, on: m.pin === undefined })}>{m.pin !== undefined ? tr("เลิกปักหมุด", "Unpin", "取消置顶") : tr("ปักหมุดในห้อง (ทุกคนเห็น)", "Pin for everyone", "置顶（所有人可见）")}</MenuItem></> : null}
        {m.me && m.body ? <MenuItem icon={<Pencil size={14} />} onClick={() => { setMenu(null); setReply(null); setEdit(m); setBody(m.body); setTimeout(() => input.current?.focus()); }}>{tr("แก้ไข", "Edit", "编辑")}</MenuItem> : null}
        {org ? <SureItem icon={<Trash2 size={14} />} label={tr("ลบเฉพาะฉัน", "Delete for me", "仅为我删除")} sure={tr("กดอีกครั้งเพื่อลบฝั่งคุณ", "Click again to delete", "再次点击确认删除")} onClick={() => void hide(m)} /> : null}
        {m.me ? <SureItem icon={<Undo2 size={14} />} label={tr("ยกเลิกข้อความ (ทุกคน)", "Unsend for everyone", "撤回（所有人）")} sure={tr("กดอีกครั้งเพื่อยกเลิก", "Click again to unsend", "再次点击确认撤回")} onClick={() => void unsend(m)} /> : null}
        {m.me && t.kind === "group" ? <p className="border-t border-line mt-1 px-2.5 py-2 text-[11.5px] text-muted break-words">{rd.length ? `${tr("อ่านแล้ว", "Read by", "已读")}: ${rd.map((x) => x.name).join(", ")}` : tr("ยังไม่มีใครอ่าน", "No one has read this yet", "暂无人阅读")}</p> : null}
      </PopMenu>; })() : null}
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
              {page ? null : <MenuItem icon={<Link2 size={15} />} onClick={thisPage}>{tr("ลิงก์หน้าที่เปิดอยู่", "Link to this page", "当前页面链接")}</MenuItem>}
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
      {fwd ? <ForwardPicker m={fwd} onBack={() => setFwd(null)} onDone={(n) => { setFwd(null); toast({ tone: "ok", title: tr(`ส่งต่อแล้ว ${n} ห้อง`, `Forwarded to ${n}`, `已转发到 ${n} 个聊天`) }); void s.loadThreads().catch(() => undefined); }} /> : null}
      {info === "add" ? <PeoplePicker mode="add" exclude={t.members.map((m) => m.pid)} onBack={() => setInfo("info")} onDone={async (r) => { await chatPost({ action: "add", thread: t.id, pids: r.pids }); await s.loadThreads(); setInfo("info"); }} /> : null}
      {light ? createPortal(<Lightbox items={light.items} index={light.i} onIndex={(i) => setLight({ ...light, i })} onClose={() => setLight(null)} />, document.body) : null}
      {table ? <TableView id={table} canSheet={s.can.sheet} onClose={() => setTable("")} /> : null}
    </div>
    {info && info !== "add" ? <RoomSide key={t.title} t={t} me={s.me} act={act} tab={info} setTab={setInfo} inline={page && roomy} organize={s.can.organize} onJump={jump} onBack={() => setInfo("")} onAdd={() => setInfo("add")} onLeft={() => s.set({ active: null })} refresh={s.loadThreads} /> : null}
    </div>
  );
}
function ThreadIcon({ t, size, me }: { t: ChatThread; size: number; me: string }) {
  const on = t.kind === "dm" && t.members.find((m) => m.pid !== me)?.online;
  return <span className="relative shrink-0" style={{ width: size, height: size }}>{t.kind === "group" ? <span className="h-full w-full rounded-full grid place-items-center text-white" style={{ background: "linear-gradient(135deg, #1b64be, #6a4ce2)" }}><Users size={size * 0.45} /></span> : <Avatar name={t.title} src={t.avatar} size={size} />}{on ? <span title={tr("ออนไลน์", "Online", "在线")} className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-ok ring-2 ring-surface" /> : null}</span>;
}

// ═════════════ แผงหลัก ═════════════
function useMedia(q: string) { const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches); useEffect(() => { const m = window.matchMedia(q), f = () => setOn(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [q]); return on; }
const FOLD = "shd:chat:fold";
type SavedItem = { id: number; thread: string; name: string; me: boolean; body: string; at: string; att: ChatAtt[] };

/** แผงลอย */
export function ChatPanel() { const { open, page } = useChat(); return open && !page && typeof document !== "undefined" ? createPortal(<ChatWorkspace />, document.body) : null; }

export function ChatWorkspace({ page = false }: { /** หน้าแชทเต็ม */ page?: boolean }) {
  const md = useMedia("(min-width: 768px)"), sm = useMedia("(min-width: 640px)"), path = usePathname(), toast = useToast((x) => x.push);
  const s = useChat(), wide = page ? md : s.wide, { active, filter, threads, threadsReady, set, loadThreads } = s;
  const [q, setQ] = useState(""), [found, setFound] = useState<{ id: number; thread: string; name: string; me: boolean; body: string; at: string }[]>([]), [folk, setFolk] = useState<ChatPerson[]>([]), router = useRouter(), [make, setMake] = useState<null | "dm" | "group">(null), [err, setErr] = useState("");
  const load = useCallback(() => loadThreads().then(() => setErr("")).catch((e) => setErr((e as Error).message)), [loadThreads]);
  useEffect(() => pollWhileVisible(load, 10_000, { runNow: true }), [load]);
  const [menu, setMenu] = useState<{ t: ChatThread; at: PopAt } | null>(null), [lib, setLib] = useState(false), [table, setTable] = useState(""), [saved, setSaved] = useState<SavedItem[] | null>(null), [fold, setFoldS] = useState(() => { try { return localStorage.getItem(FOLD) !== "0"; } catch { return true; } });
  const setFold = (v: boolean) => { setFoldS(v); try { localStorage.setItem(FOLD, v ? "1" : "0"); } catch { /* ไม่มีที่เก็บ */ } };
  useEffect(() => { if (filter !== "saved") return; let on = true; setSaved(null); chatGet<{ items: SavedItem[] }>({ kind: "saved" }).then((j) => on && setSaved(j.items)).catch((e) => { if (on) { setSaved([]); setErr((e as Error).message); } }); return () => { on = false; }; }, [filter]);
  useEffect(() => { const t = q.trim(); if (t.length < 2 || filter === "requests" || filter === "saved") { setFound([]); setFolk([]); return; } let on = true; const h = setTimeout(() => chatGet<{ items: typeof found }>({ kind: "search", q: t }).then((j) => on && setFound(j.items)).catch(() => undefined), 300), h2 = setTimeout(() => chatGet<{ items: ChatPerson[] }>({ kind: "people", q: t }).then((j) => on && setFolk(j.items.slice(0, 6))).catch(() => undefined), 300); return () => { on = false; clearTimeout(h); clearTimeout(h2); }; }, [q, filter]);
  const cur = threads.find((t) => t.id === active) ?? null;
  const pick = (id: string, msg?: number) => { set({ active: id, ...(msg ? { focus: { thread: id, id: msg } } : {}) }); setMake(null); setLib(false); };
  const go = (h: string) => { if (!page && window.innerWidth < 640) set({ open: false }); router.push(h); };
  const waiting = s.pulse?.wait.length ?? 0;
  const fullHref = path.startsWith("/pos") ? "/pos/chat" : "/admin/chat";
  const tools = page ? null : <><Icon data-guide="chat-full" label={tr("เปิดหน้าแชทเต็ม", "Open full chat page", "打开完整聊天页")} onClick={() => router.push(fullHref)}><SquareArrowOutUpRight size={15} /></Icon><span className="hidden sm:block"><Icon label={wide ? tr("ย่อ", "Shrink", "缩小") : tr("ขยาย", "Expand", "展开")} onClick={() => set({ wide: !wide })}>{wide ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</Icon></span><Icon label={tr("ปิดแชท", "Close chat", "关闭聊天")} onClick={() => set({ open: false })}><X size={17} /></Icon></>;
  const rows = threads.filter((t) => (filter === "unread" ? t.unread > 0 : filter === "group" ? t.kind === "group" : true)).filter((t) => { const k = q.trim().toLowerCase(); return !k || t.title.toLowerCase().includes(k) || t.members.some((m) => m.name.toLowerCase().includes(k)); });
  const pinned = filter === "all" && !q.trim() ? rows.filter((t) => t.pinned) : [], rest = pinned.length ? rows.filter((t) => !t.pinned) : rows, folded = pinned.length > 0 && fold, shown = folded ? rest.filter((t) => t.unread || t.id === active) : rest;
  const act: Act = { href: go, table: setTable, sheet: s.can.sheet, view: () => undefined, excel: (a) => { window.open(fileUrl(a.id, "&dl=1"), "_blank", "noopener"); } };
  const doPin = (t: ChatThread) => { setMenu(null); void s.pinThread(t.id, !t.pinned).catch((e) => toast({ tone: "warn", title: (e as Error).message })); };
  const row = (t: ChatThread) => { const l = t.last, wait = s.outbox.filter((o) => o.thread === t.id).length; return (
    <div key={t.id} className="relative group/row" onContextMenu={(e) => { e.preventDefault(); setMenu({ t, at: atPoint(e.clientX, e.clientY) }); }}>
              <button type="button" onClick={() => pick(t.id)} className={clsx("w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2.5", t.id === active ? "bg-surface2" : "hover:bg-surface2/70")}>
                <ThreadIcon t={t} size={42} me={s.me} />
                <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><span className={clsx("text-[13.5px] truncate flex-1", t.unread ? "font-semibold" : "font-medium")} translate="no">{t.title}</span>{t.pinned ? <Pin size={11} className="text-muted shrink-0" /> : null}{t.muted ? <BellOff size={11} className="text-muted shrink-0" /> : null}{l ? <span className="text-[11px] text-muted tnum shrink-0">{when(t.at)}</span> : null}</span>
                  <span className="flex items-center gap-2"><span className={clsx("text-[12.5px] truncate flex-1", t.unread ? "text-ink" : "text-muted")}>{wait ? tr(`รอส่ง ${wait} ข้อความ`, `${wait} waiting to send`, `${wait} 条待发送`) : !l ? tr("ยังไม่มีข้อความ", "No messages yet", "暂无消息") : l.deleted ? tr("ข้อความถูกยกเลิก", "Message removed", "消息已撤回") : l.system ? tr("มีการเปลี่ยนแปลงในกลุ่ม", "Group updated", "群组已更新") : `${l.me ? `${tr("ฉัน", "You", "我")}: ` : t.kind === "group" ? `${l.name.split(" ")[0]}: ` : ""}${l.body || attName(l.att)}`}</span>{t.unread ? <span className={clsx("min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold grid place-items-center tnum text-white", t.muted ? "bg-muted" : "bg-rose-500")}>{t.unread > 99 ? "99+" : t.unread}</span> : null}</span></span>
              </button>
      <button type="button" aria-label={`${tr("จัดการห้อง", "Chat options", "聊天选项")} ${t.title}`} aria-expanded={menu?.t.id === t.id} onClick={(e) => setMenu(menu ? null : { t, at: atOf(e.currentTarget) })} className="absolute right-1.5 top-1.5 h-7 w-7 grid place-items-center rounded-lg bg-surface border border-line text-muted hover:text-ink opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:hidden"><MoreHorizontal size={14} /></button>
    </div>); };
  return (
    <aside role={page ? "region" : "dialog"} aria-label={tr("แชท", "Chat", "聊天")} data-guide="chat-panel" className={clsx("no-print bg-surface border-line flex overflow-hidden", page ? "h-full w-full sm:border sm:rounded-2xl" : clsx("fixed z-[55] border shadow-2xl inset-0 sm:inset-auto sm:right-4 sm:bottom-4 sm:rounded-2xl sm:h-[min(720px,calc(100dvh-90px))]", wide ? "sm:w-[min(980px,calc(100vw-32px))]" : "sm:w-[410px]"))}>
      {!cur || wide ? (
        <div className={clsx("relative flex flex-col min-w-0", wide ? "w-full sm:w-[320px] sm:border-r border-line shrink-0" : "flex-1", wide && cur && "hidden sm:flex")}>
          <header className="flex items-center gap-1 pl-4 pr-2 h-14 border-b border-line shrink-0"><p className="text-[15px] font-semibold flex-1 truncate">{tr("แชท", "Chat", "聊天")}</p><SoundButton />{s.can.organize ? <Icon data-guide="chat-all-library" label={tr("คลังของทุกห้อง", "Library of all chats", "全部聊天资料库")} active={lib} onClick={() => setLib(!lib)}><FolderOpen size={16} /></Icon> : null}<Icon data-guide="chat-new" label={tr("เริ่มแชทใหม่", "New chat", "新聊天")} onClick={() => setMake("dm")}><Pencil size={16} /></Icon><Icon data-guide="chat-make-group" label={tr("สร้างกลุ่ม", "New group", "新建群组")} onClick={() => setMake("group")}><UserPlus size={17} /></Icon>{!cur || !wide ? tools : null}</header>
          {s.intent ? <p className="mx-3 mt-3 rounded-xl bg-violet-500/10 px-3 py-2 text-[12.5px] flex items-center gap-2"><FileSpreadsheet size={14} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{tr("เลือกห้องที่จะส่ง", "Choose a chat for", "选择聊天发送")} “{s.intent.req ? `${kindLabel(s.intent.req.kind)} ${s.intent.req.no}` : s.intent.sheetTitle ?? s.intent.link?.label}”</span><button type="button" aria-label={tr("ยกเลิก", "Cancel", "取消")} onClick={() => set({ intent: null })}><X size={13} /></button></p> : null}
          <div className="p-3 relative shrink-0"><Search size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-muted" /><input data-guide="chat-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาคน ห้อง หรือข้อความ", "Search people, chats or messages", "搜索联系人、聊天或消息")} className="w-full h-10 rounded-xl bg-surface2 pl-9 pr-3 text-[13px] outline-none focus:ring-2 focus:ring-violet-500/50" /></div>
          <div data-guide="chat-filter" className="flex gap-1 px-3 pb-2 shrink-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{([["all", tr("ทั้งหมด", "All", "全部"), 0], ["unread", tr("ยังไม่อ่าน", "Unread", "未读"), threads.filter((t) => t.unread).length], ["group", tr("กลุ่ม", "Groups", "群组"), 0], ...(s.can.requests ? [["requests", tr("คำขอ", "Requests", "申请"), waiting] as const] : []), ...(s.can.organize ? [["saved", tr("บันทึกไว้", "Saved", "收藏"), 0] as const] : [])] as const).map(([k, l, n]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => set({ filter: k })} className={clsx("h-8 px-2.5 rounded-full text-[12.5px] whitespace-nowrap", filter === k ? "bg-ink text-surface" : "bg-surface2 text-muted hover:text-ink")}>{l}{n ? <span className="ml-1.5 tnum font-semibold">{n}</span> : null}</button>)}</div>
          <div className="flex-1 overflow-y-auto px-2 pb-3">
            {filter === "requests" ? <RequestsPane q={q} onHref={go} /> : filter === "saved" ? (!saved ? <div className="py-10 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></div> : saved.length ? <ul>{saved.filter((m) => { const k = q.trim().toLowerCase(); return !k || `${m.name} ${m.body}`.toLowerCase().includes(k); }).map((m) => <li key={m.id} className="flex items-start gap-1"><button type="button" onClick={() => pick(m.thread, m.id)} className="min-w-0 flex-1 text-left rounded-xl px-2.5 py-2 hover:bg-surface2"><span className="flex gap-2 text-[11.5px] text-muted"><span className="truncate flex-1">{threads.find((t) => t.id === m.thread)?.title} · {m.me ? tr("ฉัน", "You", "我") : m.name}</span><span className="tnum">{when(m.at)}</span></span><span className="block text-[12.5px] line-clamp-2 break-words">{m.body || attName(m.att[0]?.t ?? null)}</span></button><button type="button" aria-label={tr("เอาออกจากที่บันทึก", "Remove from saved", "取消收藏")} title={tr("เอาออกจากที่บันทึก", "Remove from saved", "取消收藏")} onClick={() => void chatPost({ action: "save", id: m.id, on: false }).then(() => { setSaved((x) => x!.filter((y) => y.id !== m.id)); const o = s.rooms[m.thread]?.items.find((y) => y.id === m.id); if (o) s.apply(m.thread, { ...o, saved: false }); }).catch((e) => toast({ tone: "danger", title: (e as Error).message }))} className="h-8 w-8 mt-2 grid place-items-center rounded-lg text-muted hover:bg-surface2 shrink-0"><X size={13} /></button></li>)}</ul> : <p className="text-center text-[12.5px] text-muted py-10 px-6">{tr("กด … ที่ข้อความ แล้วเลือก “บันทึกไว้ดูทีหลัง” ข้อความจะมาอยู่ที่นี่ เห็นเฉพาะคุณ", "Use … on a message and choose Save for later. Only you can see this list.", "在消息的 … 中选择“收藏”，仅您可见。")}</p>) : <>
            {err && !threadsReady ? <div className="text-center py-10"><p className="text-[13px] text-danger">{err}</p><button type="button" onClick={() => void load()} className="mt-2 text-[12.5px] underline">{tr("ลองใหม่", "Retry", "重试")}</button></div> : !threadsReady ? <div className="py-10 grid place-items-center"><Loader2 size={18} className="animate-spin text-muted" /></div> : null}
            {waiting && filter === "all" && !q.trim() ? <button type="button" onClick={() => set({ filter: "requests" })} className="w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2.5 hover:bg-surface2/70">
              <span className="h-[42px] w-[42px] rounded-full bg-ink text-surface grid place-items-center shrink-0"><KindIcon k={s.pulse!.wait[0].kind} size={18} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold truncate">{tr("คำขอรออนุมัติ", "Requests to approve", "待审批申请")}</span><span className="block text-[12.5px] text-muted truncate">{kindLabel(s.pulse!.wait[0].kind)} {s.pulse!.wait[0].no}{s.pulse!.wait[0].by ? ` · ${s.pulse!.wait[0].by}` : ""}</span></span><span className="bg-rose-500 text-white text-[11px] font-semibold min-w-5 h-5 px-1.5 rounded-full grid place-items-center tnum">{waiting}</span>
            </button> : null}
            {pinned.map(row)}
            {pinned.length ? <button type="button" data-guide="chat-fold" aria-expanded={!folded} onClick={() => setFold(!fold)} className="w-full h-9 mt-1 px-2.5 rounded-lg flex items-center gap-2 text-[12.5px] text-muted hover:bg-surface2"><ChevronDown size={14} className={clsx("transition-transform", folded && "-rotate-90")} /><span className="flex-1 text-left">{tr("แชทอื่น", "Other chats", "其他聊天")} <span className="tnum">{rest.length}</span></span>{folded && rest.length > shown.length ? <span>{tr(`พับไว้ ${rest.length - shown.length}`, `${rest.length - shown.length} folded`, `已折叠 ${rest.length - shown.length}`)}</span> : null}</button> : null}
            {shown.map(row)}
            {threadsReady && !threads.length ? <div className="text-center px-6 py-12"><MessagesSquare size={30} className="mx-auto text-muted/40" /><p className="text-[13.5px] font-medium mt-3">{tr("ยังไม่มีห้องแชท", "No chats yet", "暂无聊天")}</p><button type="button" onClick={() => setMake("dm")} className="mt-3 h-10 px-4 rounded-xl bg-brand text-brandInk text-[13px] font-medium">{tr("เริ่มคุยกับเพื่อนร่วมงาน", "Start a chat", "开始聊天")}</button></div> : null}
            {folk.length ? <><p className="px-2.5 pt-4 pb-1 text-[12px] text-muted">{tr("คน", "People", "联系人")}</p>{folk.map((p) => <button key={p.pid} type="button" onClick={() => void chatPost<{ id: string }>({ action: "dm", pid: p.pid }).then(async (j) => { await loadThreads(); setQ(""); pick(j.id); }).catch((e) => setErr((e as Error).message))} className="w-full text-left flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-surface2"><Avatar name={p.name} src={p.avatar} size={34} /><span className="min-w-0"><span className="block text-[13px] font-medium truncate" translate="no">{p.name}</span><span className="block text-[11.5px] text-muted truncate">{[p.title, p.branch].filter(Boolean).join(" · ")}</span></span></button>)}</> : null}
            {found.length ? <><p className="px-2.5 pt-4 pb-1 text-[12px] text-muted">{tr("ข้อความที่พบ", "Messages", "消息")}</p>{found.map((m) => <button key={m.id} type="button" onClick={() => pick(m.thread, m.id)} className="w-full text-left rounded-xl px-2.5 py-2 hover:bg-surface2"><span className="flex gap-2 text-[11.5px] text-muted"><span className="truncate flex-1">{threads.find((t) => t.id === m.thread)?.title} · {m.me ? tr("ฉัน", "You", "我") : m.name}</span><span className="tnum">{when(m.at)}</span></span><span className="block text-[12.5px] line-clamp-2 break-words">{m.body}</span></button>)}</> : null}
            {q.trim() && !rows.length && !found.length && !folk.length && threadsReady && threads.length ? <p className="text-center text-[12.5px] text-muted py-8">{tr("ไม่พบสิ่งที่ค้นหา", "Nothing found", "未找到")}</p> : null}
            </>}
          </div>
          {menu ? <PopMenu at={menu.at} end label={tr("จัดการห้อง", "Chat options", "聊天选项")} onClose={() => setMenu(null)}>
            {s.can.organize ? <MenuItem icon={menu.t.pinned ? <PinOff size={14} /> : <Pin size={14} />} onClick={() => doPin(menu.t)}>{menu.t.pinned ? tr("เลิกปักหมุด", "Unpin", "取消置顶") : `${tr("ปักหมุดไว้บนสุด", "Pin to top", "置顶")} (${threads.filter((t) => t.pinned).length}/${CHAT_PIN_MAX})`}</MenuItem> : null}
            <MenuItem icon={menu.t.muted ? <Bell size={14} /> : <BellOff size={14} />} onClick={() => { const t = menu.t; setMenu(null); void chatPost({ action: "mute", thread: t.id, on: !t.muted }).then(load).catch((e) => toast({ tone: "danger", title: (e as Error).message })); }}>{menu.t.muted ? tr("เปิดแจ้งเตือนห้องนี้", "Unmute", "取消静音") : tr("ปิดแจ้งเตือนห้องนี้", "Mute", "静音")}</MenuItem>
            {s.can.organize ? <><SureItem icon={<Trash2 size={14} />} label={tr("ลบแชท (ฝั่งฉัน)", "Delete chat (for me)", "删除聊天（仅自己）")} sure={tr("กดอีกครั้งเพื่อลบ", "Click again to delete", "再次点击删除")} onClick={() => { const id = menu.t.id; setMenu(null); void s.clear(id).then(() => toast({ tone: "ok", title: tr("ลบฝั่งคุณแล้ว", "Deleted on your side", "已在您这边删除") })).catch((e) => toast({ tone: "danger", title: (e as Error).message })); }} /><p className="px-2.5 pb-1.5 text-[11.5px] text-muted leading-snug">{tr("อีกฝ่ายยังเห็นประวัติ และห้องจะกลับมาเมื่อมีข้อความใหม่", "Others keep the history. The chat returns when a new message arrives.", "对方仍保留记录，有新消息时聊天会重新出现。")}</p></> : null}
          </PopMenu> : null}
          {lib ? <div className="absolute inset-0 z-20 bg-surface flex flex-col"><header className="flex items-center gap-2 px-3 h-14 border-b border-line shrink-0"><Icon label={tr("กลับ", "Back", "返回")} onClick={() => setLib(false)}><ArrowLeft size={17} /></Icon><p className="text-[14px] font-semibold">{tr("คลังของทุกห้อง", "Library of all chats", "全部聊天资料库")}</p></header><div className="flex-1 overflow-y-auto p-3"><Library threads={threads} act={act} onJump={pick} /></div></div> : null}
          {table ? <TableView id={table} canSheet={s.can.sheet} onClose={() => setTable("")} /> : null}
          {make ? <PeoplePicker key={make} mode="new" startGroup={make === "group"} onBack={() => setMake(null)} onDone={async (r) => { const j = await chatPost<{ id: string }>(r.pid ? { action: "dm", pid: r.pid } : { action: "group", pids: r.pids, title: r.title }); await loadThreads(); pick(j.id); }} /> : null}
        </div>
      ) : null}
      {cur ? <Conversation key={cur.id} t={cur} page={page} wide={wide && sm} onBack={() => { set({ active: null }); void load(); }} header={wide || page ? tools : <Icon label={tr("ปิดแชท", "Close chat", "关闭聊天")} onClick={() => set({ open: false })}><X size={17} /></Icon>} /> : wide ? <div className="hidden sm:grid flex-1 place-items-center text-[13px] text-muted">{tr("เลือกห้องทางซ้ายเพื่อเริ่มคุย", "Pick a chat on the left", "从左侧选择聊天")}</div> : null}
    </aside>);
}
