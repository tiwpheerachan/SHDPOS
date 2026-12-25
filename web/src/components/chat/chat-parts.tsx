"use client";
// ชิ้นส่วนที่ใช้ร่วมกันในแชท — เวลา/ข้อความ/ปุ่ม/สิ่งแนบ (ใช้ทั้งห้องสนทนา คลัง และรายการที่บันทึก)
import { Fragment, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Download, FileSpreadsheet, FileText, Link2, Table2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { extOf, type ChatAtt } from "@/lib/chat-types";
import { LiveRequest } from "./requests";

export const fileUrl = (id: string, q = "") => `/api/chat?kind=file&id=${id}${q}`;
export const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export type FileAtt = Extract<ChatAtt, { t: "file" }>;
export const isImg = (a: ChatAtt): boolean => a.t === "file" && a.mime.startsWith("image/") && !/hei[cf]/.test(a.mime);
export const loc = () => tr("th-TH", "en-GB", "zh-CN");
export const clock = (s: string) => new Date(s).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
export const dayKey = (s: string) => new Date(s).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
export function dayLabel(s: string) { const k = dayKey(s), now = Date.now(); if (k === dayKey(new Date(now).toISOString())) return tr("วันนี้", "Today", "今天"); if (k === dayKey(new Date(now - 86400_000).toISOString())) return tr("เมื่อวาน", "Yesterday", "昨天"); return new Date(s).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }); }
export const when = (s: string) => (dayKey(s) === dayKey(new Date().toISOString()) ? clock(s) : new Date(s).toLocaleDateString(loc(), { day: "numeric", month: "short", timeZone: "Asia/Bangkok" }));
export { attName } from "@/lib/chat-notify";
export function sysText(a: ChatAtt | undefined, who: string) {
  if (a?.t === "grp") { const n = (a.names ?? []).join(", "); return a.e === "photo" ? tr(`${who} เปลี่ยนรูปกลุ่ม`, `${who} changed the group photo`, `${who} 更换了群头像`) : a.e === "about" ? tr(`${who} แก้รายละเอียดกลุ่ม`, `${who} edited the group description`, `${who} 修改了群简介`) : a.e === "admin" ? tr(`${who} ตั้ง ${n} เป็นผู้ดูแลกลุ่ม`, `${who} made ${n} a group admin`, `${who} 将 ${n} 设为群管理员`) : a.e === "unadmin" ? tr(`${who} เอา ${n} ออกจากผู้ดูแลกลุ่ม`, `${who} removed ${n} as group admin`, `${who} 取消了 ${n} 的群管理员`) : tr(`${who} เปลี่ยนกติกาของกลุ่ม`, `${who} changed the group rules`, `${who} 修改了群规则`); }
  if (a?.t !== "sys") return tr("มีการเปลี่ยนแปลงในกลุ่ม", "Group updated", "群组已更新");
  const n = (a.names ?? []).join(", ");
  return a.e === "create" ? tr(`${who} สร้างกลุ่ม “${a.title}”`, `${who} created “${a.title}”`, `${who} 创建了“${a.title}”`) : a.e === "add" ? tr(`${who} เพิ่ม ${n}`, `${who} added ${n}`, `${who} 添加了 ${n}`)
    : a.e === "remove" ? tr(`${who} นำ ${n} ออก`, `${who} removed ${n}`, `${who} 移除了 ${n}`) : a.e === "rename" ? tr(`${who} เปลี่ยนชื่อกลุ่มเป็น “${a.title}”`, `${who} renamed the group to “${a.title}”`, `${who} 将群名改为“${a.title}”`) : tr(`${who} ออกจากกลุ่ม`, `${who} left`, `${who} 已退出`);
}
/** ลิงก์เว็บ + เลขบิล (สาขา-วันที่-ลำดับ) ในข้อความ กดได้ */
export function Rich({ text, onHref, admin }: { text: string; onHref: (h: string) => void; admin: boolean }) {
  const parts = text.split(/(https?:\/\/[^\s<>"]+|\b[A-Z0-9][A-Z0-9-]{1,24}-\d{6}-\d{3,5}\b)/g);
  return <>{parts.map((p, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{p}</Fragment>;
    if (p.startsWith("http")) { const inApp = p.startsWith(`${window.location.origin}/admin`) || p.startsWith(`${window.location.origin}/pos`); return inApp ? <button key={i} type="button" onClick={() => onHref(p.slice(window.location.origin.length))} className="underline underline-offset-2 break-all text-left">{p}</button> : <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2 break-all">{p}</a>; }
    if (!admin) return <Fragment key={i}>{p}</Fragment>;
    const d = /-(\d\d)(\d\d)(\d\d)-\d+$/.exec(p);
    return <button key={i} type="button" title={tr("เปิดบิลนี้", "Open this bill", "打开此单据")} onClick={() => onHref(`/admin/sales?tab=bills&q=${encodeURIComponent(p)}${d ? `&day=20${d[1]}-${d[2]}-${d[3]}` : ""}`)} className="font-mono underline underline-offset-2">{p}</button>;
  })}</>;
}
export const Icon = ({ label, onClick, children, active, disabled, "data-guide": guide }: { label: string; onClick: () => void; children: ReactNode; active?: boolean; "data-guide"?: string; disabled?: boolean }) => <button type="button" data-guide={guide} disabled={disabled} aria-label={label} title={label} onClick={onClick} className={clsx("h-9 w-9 grid place-items-center rounded-xl hover:bg-surface2 shrink-0 disabled:opacity-40", active ? "bg-surface2 text-ink" : "text-muted hover:text-ink")}>{children}</button>;

// ═════════════ สิ่งแนบ ═════════════
export type Act = { href: (h: string) => void; view: (id: string) => void; table: (id: string) => void; excel: (a: Extract<ChatAtt, { t: "file" }>) => void; sheet: boolean };
export function Atts({ list, act }: { list: ChatAtt[]; act: Act }) {
  const imgs = list.filter(isImg) as FileAtt[], rest = list.filter((a) => !isImg(a) && a.t !== "fwd");
  const card = "w-full min-w-[220px] max-w-full rounded-xl border border-line bg-surface text-ink text-left";
  return (
    <div className="space-y-1.5">
      {imgs.length ? <div className={clsx("grid gap-1", imgs.length > 1 && "grid-cols-2")}>{imgs.map((a) => (
        // eslint-disable-next-line @next/next/no-img-element -- ไฟล์ส่วนตัวผ่านลิงก์ชั่วคราว
        <button key={a.id} type="button" onClick={() => act.view(a.id)} className="overflow-hidden rounded-xl bg-surface2 border border-line/60"><img src={fileUrl(a.id, a.thumb ? "&thumb=1" : "")} alt={a.name} loading="lazy" className="w-full max-h-[240px] object-cover" style={{ aspectRatio: imgs.length > 1 ? "1" : a.w && a.h ? `${a.w}/${a.h}` : undefined, minWidth: imgs.length > 1 ? 110 : 160 }} /></button>))}</div> : null}
      {rest.map((a, i) => a.t === "file" ? (
        <div key={a.id} className={`${card} px-2.5 py-2 flex items-center gap-2.5`}>
          <span className={clsx("h-9 w-9 rounded-lg grid place-items-center shrink-0", /sheet|excel|csv/.test(a.mime) ? "bg-emerald-500/10 text-emerald-600" : /pdf/.test(a.mime) ? "bg-rose-500/10 text-rose-600" : "bg-sky-500/10 text-sky-600")}>{/sheet|excel|csv/.test(a.mime) ? <FileSpreadsheet size={17} /> : <FileText size={17} />}</span>
          <span className="min-w-0 flex-1"><a href={fileUrl(a.id)} target="_blank" rel="noopener" className="block text-[12.5px] font-medium truncate hover:underline" title={a.name}>{a.name}</a><span className="text-[11px] text-muted">{size(a.size)}{act.sheet && ["xlsx", "xls", "csv"].includes(extOf(a.name)) ? <> · <button type="button" onClick={() => act.excel(a)} className="text-emerald-700 dark:text-emerald-400 hover:underline">{tr("เปิดใน Excel ของแอป", "Open in app Excel", "在应用 Excel 中打开")}</button></> : null}</span></span>
          <a href={fileUrl(a.id, "&dl=1")} aria-label={tr("ดาวน์โหลด", "Download", "下载")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-surface2 text-muted"><Download size={15} /></a>
        </div>
      ) : a.t === "table" ? (
        <button key={a.id} type="button" onClick={() => act.table(a.id)} className={`${card} overflow-hidden hover:border-emerald-500/60`}>
          <span className="flex items-center gap-2 px-2.5 py-2"><Table2 size={15} className="text-emerald-600 shrink-0" /><span className="min-w-0"><span className="block text-[12.5px] font-medium truncate">{a.name}</span><span className="block text-[11px] text-muted truncate">{a.cols.length} {tr("คอลัมน์", "columns", "列")} · {a.rows.toLocaleString()} {tr("แถว", "rows", "行")}</span></span></span>
          <span className="block overflow-hidden border-t border-line"><table className="text-[10.5px] w-full"><thead className="bg-surface2"><tr>{a.cols.slice(0, 4).map((c, k) => <th key={k} className="px-2 py-1 text-left font-semibold max-w-[110px] truncate">{c}</th>)}</tr></thead><tbody>{a.preview.slice(0, 3).map((r, k) => <tr key={k} className="border-t border-line/70">{a.cols.slice(0, 4).map((_, j) => <td key={j} className="px-2 py-1 max-w-[110px] truncate tnum">{typeof r[j] === "number" ? (r[j] as number).toLocaleString() : r[j]}</td>)}</tr>)}</tbody></table></span>
          <span className="block px-2.5 py-1.5 text-[11.5px] text-emerald-700 dark:text-emerald-400 border-t border-line">{tr("ดูทั้งหมด", "View all", "查看全部")}</span>
        </button>
      ) : a.t === "stk" ? <img key={a.id} src={`/api/chat?kind=sticker&id=${a.id}`} alt={tr("สติกเกอร์", "Sticker", "贴纸")} loading="lazy" className="h-[132px] w-[132px] object-contain" />
      : a.t === "req" ? <LiveRequest key={`${a.kind}${a.id}`} r={a} onHref={act.href} />
      : a.t === "sheet" || a.t === "link" ? (
        <button key={i} type="button" onClick={() => act.href(a.t === "sheet" ? `/admin/sheets/${a.id}` : a.href)} className={`${card} px-2.5 py-2 flex items-center gap-2.5 hover:border-violet-500`}>
          <span className={clsx("h-9 w-9 rounded-lg grid place-items-center shrink-0", a.t === "sheet" ? "bg-emerald-500/10 text-emerald-600" : "bg-violet-500/20 text-ink")}>{a.t === "sheet" ? <FileSpreadsheet size={17} /> : <Link2 size={16} />}</span>
          <span className="min-w-0"><span className="block text-[12.5px] font-medium truncate">{a.t === "sheet" ? a.title : a.label}</span><span className="block text-[11px] text-muted">{a.t === "sheet" ? tr("ชีตงาน · กดเพื่อเปิด", "Sheet · click to open", "工作表 · 点击打开") : tr("หน้าในระบบ · กดเพื่อเปิด", "App page · click to open", "系统页面 · 点击打开")}</span></span>
        </button>
      ) : null)}
    </div>
  );
}

/** เมนูที่ต้องกดสองครั้ง (ลบ/ยกเลิก) */
export function SureItem({ icon, label, sure, onClick }: { icon: ReactNode; label: string; sure: string; onClick: () => void }) { const [ask, setAsk] = useState(false); return <MenuItem icon={icon} danger onClick={() => (ask ? onClick() : setAsk(true))}>{ask ? sure : label}</MenuItem>; }
export const MenuItem = ({ icon, children, onClick, danger, disabled }: { icon: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }) => <button type="button" role="menuitem" disabled={disabled} onClick={onClick} className={clsx("w-full flex items-center gap-2.5 text-left rounded-lg px-2.5 py-2 hover:bg-surface2 disabled:opacity-40", danger && "text-danger")}>{icon}<span className="min-w-0 truncate">{children}</span></button>;
