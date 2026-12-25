"use client";
// การ์ดโปรไฟล์ — กดที่รูปหรือชื่อในแชท · การ์ดของตัวเองมีปุ่มแก้ไข · กดชื่อหัวหน้า/ลูกทีมเพื่อดูคนนั้นต่อได้ในการ์ดเดิม
import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";
import { create } from "zustand";
import { ArrowLeft, Check, ChevronRight, Copy, MessageCircle, Pencil } from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { tr } from "@/lib/i18n/tr";
import { useI18n } from "@/lib/i18n/provider";
import { chatGet, chatPost, useChat } from "@/lib/chat-store";
import type { ChatPerson, ChatProfile } from "@/lib/chat-types";
import { ROLE_LABEL } from "@/lib/permissions";
import { positionLabel } from "@/lib/positions";
import { jobTitleToPositionCode } from "@/lib/sso/map-central";
import type { EmployeeRole } from "@/lib/types";
import { when } from "./chat-parts";
import { atOf, PopMenu, type PopAt } from "./pop-menu";

export type CardOf = { pid: string; name: string; avatar: string | null; at: PopAt };
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="flex gap-3 py-1.5 text-[13px]"><dt className="w-[86px] shrink-0 text-muted">{label}</dt><dd className="min-w-0 flex-1 break-words">{children}</dd></div>;
const Line = ({ p, sub, onClick }: { p: { name: string; avatar: string | null }; sub: string; onClick?: () => void }) => <button type="button" disabled={!onClick} onClick={onClick} className="-mx-1.5 flex w-[calc(100%+12px)] items-center gap-2.5 rounded-lg px-1.5 py-1 text-left enabled:hover:bg-surface2"><Avatar name={p.name} src={p.avatar} size={28} /><span className="min-w-0 flex-1"><span className="block truncate" translate="no">{p.name}</span>{sub ? <span className="block truncate text-[11.5px] text-muted">{sub}</span> : null}</span>{onClick ? <ChevronRight size={14} className="shrink-0 text-muted" /> : null}</button>;

export function PersonCard({ of, onClose, onRoom, onEdit }: { of: CardOf; onEdit: (d: ChatProfile) => void; onClose: () => void; onRoom: (thread: string) => void }) {
  const { locale } = useI18n(), [path, setPath] = useState<Pick<CardOf, "pid" | "name" | "avatar">[]>([of]), cur = path[path.length - 1], [d, setD] = useState<ChatProfile | null>(null), [err, setErr] = useState(""), [n, setN] = useState(0), [busy, setBusy] = useState(false), [ok, setOk] = useState(false), [all, setAll] = useState(false);
  useEffect(() => { let on = true; setD(null); setErr(""); setAll(false); chatGet<ChatProfile>({ kind: "profile", pid: cur.pid }).then((j) => on && setD(j)).catch((e) => on && setErr((e as Error).message)); return () => { on = false; }; }, [cur.pid, n]);
  const go = (p: { pid: string | null; name: string; avatar: string | null }) => p.pid && setPath((x) => [...x, { pid: p.pid!, name: p.name, avatar: p.avatar }]);
  const here = useChat((x) => { const t = x.threads.find((y) => y.id === x.active); return t?.kind === "dm" && t.members.some((m) => m.pid === cur.pid); });
  const say = async () => { setBusy(true); try { const j = await chatPost<{ id: string }>({ action: "dm", pid: cur.pid }); await useChat.getState().loadThreads(); onRoom(j.id); onClose(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  const job = (t: string | null) => { const c = jobTitleToPositionCode(t ?? undefined); return !t ? "" : c && t.length <= 3 ? positionLabel(c, locale) : t; }, sub = (p: Pick<ChatPerson, "title" | "branch">) => [job(p.title), p.branch].filter(Boolean).join(" · ");
  const none = <span className="text-muted">{tr("ยังไม่ระบุ", "Not set", "未填写")}</span>, online = d?.seen ? Date.now() - +new Date(d.seen) < 120_000 : false, team = d ? (all ? d.team : d.team.slice(0, 4)) : [];
  return <PopMenu at={of.at} role="dialog" width={332} label={`${tr("โปรไฟล์", "Profile", "个人资料")} ${cur.name}`} onClose={onClose} className="!p-0 max-h-[min(620px,calc(100dvh-24px))] overflow-y-auto" data-guide="chat-profile">
    <div className="p-4">
      {path.length > 1 ? <button type="button" onClick={() => setPath((x) => x.slice(0, -1))} className="mb-2 inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-ink"><ArrowLeft size={14} />{path[path.length - 2].name}</button> : null}
      <div className="flex items-center gap-3.5"><span className="relative shrink-0"><Avatar name={cur.name} src={d?.avatar ?? cur.avatar} size={64} />{online ? <span title={tr("ออนไลน์", "Online", "在线")} className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-ok ring-2 ring-surface" /> : null}</span>
        <div className="min-w-0"><p className="text-[16px] font-semibold leading-snug break-words" translate="no">{d?.name ?? cur.name}</p>{d?.en ? <p className="text-[12.5px] text-muted" translate="no">{d.en}</p> : null}
          {d ? <p className="mt-0.5 text-[13px]">{job(d.title) || <span className="text-muted">{tr("ยังไม่ระบุตำแหน่ง", "No job title yet", "未填写职位")}</span>}</p> : null}
          {d && !d.active ? <p className="text-[12px] text-danger">{tr("ไม่ได้ใช้งานบัญชีแล้ว", "Account inactive", "账号已停用")}</p> : d?.seen !== undefined ? <p className="text-[12px] text-muted">{online ? tr("ออนไลน์อยู่", "Online now", "在线") : d.seen ? `${tr("ใช้งานล่าสุด", "Last active", "最近活跃")} ${when(d.seen)}` : ""}</p> : null}</div></div>
      {err ? <p role="alert" className="mt-4 text-[13px] text-danger">{err} <button type="button" onClick={() => setN(n + 1)} className="underline">{tr("ลองใหม่", "Retry", "重试")}</button></p> : null}
      {!d && !err ? <div aria-busy className="mt-4 space-y-2.5">{[70, 88, 60, 80].map((w) => <div key={w} className="h-4 rounded bg-surface2 animate-pulse" style={{ width: `${w}%` }} />)}</div> : null}
      {d ? <>
        {d.me || !d.active || here ? null : <Button variant="primary" loading={busy} onClick={() => void say()} className="mt-4 w-full"><MessageCircle size={15} />{tr("ส่งข้อความ", "Message", "发消息")}</Button>}
        {d.mine ? <Button data-guide="chat-profile-edit" onClick={() => onEdit(d)} className="mt-4 w-full"><Pencil size={14} />{tr("แก้ไขโปรไฟล์", "Edit profile", "编辑资料")}</Button> : null}
        <dl className="mt-3 border-t border-line pt-2">
          <Row label={tr("หัวหน้า", "Manager", "上级")}>{d.boss ? <Line p={d.boss} sub={[sub(d.boss), d.boss.chart ? tr("จากผังองค์กร", "from the org chart", "来自组织架构") : ""].filter(Boolean).join(" · ")} onClick={d.boss.pid ? () => go(d.boss!) : undefined} /> : none}</Row>
          <Row label={tr("ประจำสาขา", "Branch", "所在门店")}>{d.home ? <>{d.home.name}{d.home.province ? <span className="text-muted"> · {d.home.province}</span> : null}</> : none}</Row>
          {d.care.length ? <Row label={tr("ดูแลสาขา", "Looks after", "负责门店")}>{d.care.slice(0, 6).join(", ")}{d.care.length > 6 ? <span className="text-muted"> {tr(`และอีก ${d.care.length - 6}`, `and ${d.care.length - 6} more`, `等 ${d.care.length} 家`)}</span> : null}</Row> : null}
          {d.brands.length ? <Row label={tr("แบรนด์", "Brands", "品牌")}><span translate="no">{d.brands.join(", ")}</span></Row> : null}
          <Row label={tr("แผนก", "Department", "部门")}>{d.departments.length ? d.departments.join(", ") : none}</Row>
          {d.company ? <Row label={tr("บริษัท", "Company", "公司")}>{d.company}</Row> : null}
          {d.city ? <Row label={tr("เมือง", "City", "城市")}>{d.city}</Row> : null}
          {d.role && ROLE_LABEL[d.role as EmployeeRole] ? <Row label={tr("บทบาทในแอป", "App role", "应用角色")}>{ROLE_LABEL[d.role as EmployeeRole][locale]}</Row> : null}
          {d.phone ? <Row label={tr("เบอร์ติดต่อ", "Phone", "电话")}><a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="hover:underline tnum">{d.phone}</a></Row> : null}
          {d.email ? <Row label={tr("อีเมล", "Email", "邮箱")}><span className="flex items-start gap-1.5"><span className="min-w-0 break-all" translate="no">{d.email}</span><button type="button" aria-label={tr("คัดลอกอีเมล", "Copy email", "复制邮箱")} onClick={() => void navigator.clipboard?.writeText(d.email!).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => undefined)} className="shrink-0 p-0.5 text-muted hover:text-ink">{ok ? <Check size={14} /> : <Copy size={14} />}</button></span></Row> : null}
          {d.team.length ? <Row label={`${tr("ลูกทีม", "Reports", "下属")} ${d.team.length}`}>{team.map((p) => <Line key={p.pid} p={p} sub={sub(p)} onClick={() => go(p)} />)}{d.team.length > team.length ? <button type="button" onClick={() => setAll(true)} className="mt-1 text-[12.5px] underline">{tr("ดูทั้งหมด", "Show all", "查看全部")}</button> : null}</Row> : null}
          {d.groups.length ? <Row label={tr("กลุ่มเดียวกัน", "Shared groups", "共同群组")}>{d.groups.slice(0, 6).map((g) => <button key={g.id} type="button" onClick={() => { onRoom(g.id); onClose(); }} className="block max-w-full truncate text-left hover:underline" translate="no">{g.title}</button>)}</Row> : null}
        </dl>
        <p className="mt-2 border-t border-line pt-2 text-[11.5px] leading-snug text-muted">{d.live ? tr("ตำแหน่ง แผนก และหัวหน้าจาก Feishu ส่วนสาขาจากทะเบียนพนักงาน", "Title, department and manager come from Feishu; branch comes from the staff list.", "职位、部门和上级来自飞书，门店来自员工档案。") : tr("ตอนนี้ดึงจาก Feishu ไม่ได้ แสดงข้อมูลที่บันทึกไว้ล่าสุด", "Feishu isn't reachable right now. Showing the last saved details.", "暂时无法连接飞书，显示最近保存的信息。")}</p>
      </> : null}
    </div>
  </PopMenu>;
}

/** เปิดการ์ดโปรไฟล์ (แผงหลักเป็นคนแสดง) */
export const useCard = create<{ of: CardOf | null; show: (of: CardOf | null) => void }>((set) => ({ of: null, show: (of) => set({ of }) }));
/** รูป/ชื่อที่กดแล้วเห็นโปรไฟล์ */
export function Who({ pid, name, avatar, children, className }: { pid: string; name: string; avatar: string | null; children: ReactNode; className?: string }) {
  const ok = useChat((x) => x.can.profile); if (!ok || !pid) return <span className={className}>{children}</span>;
  return <button type="button" title={tr("ดูโปรไฟล์", "View profile", "查看资料")} aria-label={`${tr("ดูโปรไฟล์", "View profile", "查看资料")} ${name}`} onClick={(e) => useCard.getState().show({ pid, name, avatar, at: atOf(e.currentTarget) })} className={clsx("rounded-full outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-violet-500", className)}>{children}</button>;
}
