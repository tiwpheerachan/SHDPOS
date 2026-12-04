"use client";
// =====================================================================
// ลิงก์ที่แชร์ทั้งหมด — ดูในที่เดียวว่าแชร์อะไรไปให้ใคร (ผู้ถือลิงก์) หมดอายุเมื่อไร เปิดไปกี่ครั้ง · ปิด/เปิด/เปลี่ยนวันหมดอายุ/ลบได้ทันที
//   ครอบคลุม: มุมมองตารางยอดขาย · มุมมองหน้า (แดชบอร์ด ฯลฯ) · แดชบอร์ด AI · ประวัติการแชร์ล่าสุด
//   สิทธิ์ report.share = เห็นลิงก์ของตัวเอง · audit.view = เห็นของทุกคน
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Share2, Search, Copy, Check, Power, Trash2, CalendarClock, Infinity as InfinityIcon, Radio, Camera, History, ExternalLink, Loader2, Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { tr } from "@/lib/i18n/tr";
import { useToast } from "@/components/toast-host";
import { Card, EmptyState } from "@/components/ui";

type LinkRow = { id: string; kind: string; item: string; page: string; href: string | null; label: string | null; mode: "live" | "snapshot"; expires_at: string | null; created_at: string;
  views: number; last_opened_at: string | null; created_by_name: string; can_edit: boolean; url: string | null; status: "active" | "disabled" | "expired" };
type Ev = { id: number; action: string; detail: Record<string, unknown> | null; actor: string; at: string; item: string };
const fmt = (s?: string | null, time = true) => (s ? new Date(s).toLocaleString(tr("th-TH", "en-GB", "zh-CN"), time ? { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "2-digit" }) : "—");
const dateInput = (s?: string | null) => (s ? new Date(new Date(s).getTime() + 7 * 3600_000).toISOString().slice(0, 10) : "");
const actLabel = (a: string): string | undefined => ({ link_created: tr("สร้างลิงก์", "created link", "创建链接"), link_disabled: tr("ปิดใช้ลิงก์", "disabled link", "停用链接"), link_enabled: tr("เปิดใช้ลิงก์อีกครั้ง", "re-enabled link", "重新启用链接"), link_expiry_changed: tr("เปลี่ยนวันหมดอายุ", "changed expiry", "更改到期"), link_renamed: tr("เปลี่ยนชื่อผู้ถือลิงก์", "renamed link holder", "重命名链接持有者"), link_deleted: tr("ลบลิงก์", "deleted link", "删除链接"), shared_team_on: tr("แชร์ให้ทีม", "shared with team", "共享给团队"), shared_team_off: tr("เลิกแชร์ทีม", "stopped team sharing", "取消团队共享"), people_added: tr("แชร์ให้", "shared with", "共享给"), people_removed: tr("เลิกแชร์", "unshared", "取消共享") } as Record<string, string>)[a];

export default function SharesPage() {
  const { L } = useI18n();
  const toast = useToast();
  const [d, setD] = useState<{ all: boolean; links: LinkRow[]; events: Ev[] } | null>(null);
  const [q, setQ] = useState(""), [st, setSt] = useState<"all" | "active" | "disabled" | "expired">("active"), [copied, setCopied] = useState("");
  const load = useCallback(async () => { const r = await fetch("/api/admin/share-links?all=1", { cache: "no-store" }); const j = await r.json(); if (r.ok) setD(j); else toast.push({ tone: "danger", title: j.error }); }, [toast]);
  useEffect(() => { void load(); }, [load]);
  const act = async (body: unknown) => {
    const r = await fetch("/api/admin/share-links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) toast.push({ tone: "danger", title: j.error ?? tr("ไม่สำเร็จ", "Failed", "失败") }); await load();
  };
  const rows = useMemo(() => (d?.links ?? []).filter((l) => (st === "all" || l.status === st) && (!q || `${l.label ?? ""} ${l.item} ${l.page} ${l.created_by_name}`.toLowerCase().includes(q.toLowerCase()))), [d, st, q]);
  const count = (s: LinkRow["status"]) => (d?.links ?? []).filter((l) => l.status === s).length;
  const BADGE = { active: [L("ใช้งานอยู่", "Active", "使用中"), "bg-ok/12 text-ok"], disabled: [L("ปิดใช้แล้ว", "Disabled", "已停用"), "bg-surface2 text-muted"], expired: [L("หมดอายุ", "Expired", "已过期"), "bg-warn/15 text-warn"] } as const;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Share2 size={20} className="text-brand" />{L("ลิงก์ที่แชร์", "Shared links", "共享链接")}</h1>
          <p className="text-xs text-muted mt-0.5">{d?.all ? L("ลิงก์สาธารณะของทุกคน", "Everyone's public links", "所有人的公开链接") : L("ลิงก์สาธารณะที่คุณสร้าง", "Public links you created", "您创建的公开链接")} · {L("ใครถือลิงก์ · หมดอายุเมื่อไร · เปิดกี่ครั้ง · ปิดได้ทันที", "Who holds it · expiry · opens · disable instantly", "持有者 · 到期 · 打开次数 · 可立即停用")}</p>
        </div>
      </div>
      <div data-guide="shares-status" className="flex flex-wrap items-center gap-2">
        {(["active", "expired", "disabled", "all"] as const).map((k) => (
          <button key={k} onClick={() => setSt(k)} className={`h-9 px-3 rounded-xl border text-xs ${st === k ? "bg-ink text-surface border-ink" : "border-line bg-surface hover:border-ink/40"}`}>
            {k === "all" ? L("ทั้งหมด", "All", "全部") : BADGE[k][0]} <span className="opacity-60 tnum">{k === "all" ? d?.links.length ?? 0 : count(k)}</span></button>
        ))}
        <div data-guide="shares-search" className="relative ml-auto w-full sm:w-72">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาผู้ถือลิงก์ / รายการ / ผู้สร้าง", "Search holder / item / creator", "搜索")} className="w-full h-9 pl-8 pr-3 rounded-xl border border-line bg-surface text-sm" />
        </div>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <Card data-guide="shares-table" className="col-span-12 xl:col-span-8 p-0 overflow-hidden">
          {!d ? <div className="py-16 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : !rows.length ? <EmptyState icon={<Globe size={22} />} title={L("ไม่มีลิงก์ตามเงื่อนไข", "No links", "无链接")} /> : (
            <div className="overflow-auto">
              <table className="w-full text-xs">
                <thead className="bg-surface2/60"><tr className="text-muted">
                  <th className="text-left font-medium px-3 py-2">{L("ผู้ถือลิงก์", "Holder", "持有者")}</th><th className="text-left font-medium px-3 py-2">{L("แชร์อะไร", "Item", "内容")}</th>
                  <th className="text-left font-medium px-3 py-2">{L("หมดอายุ", "Expires", "到期")}</th><th className="text-right font-medium px-3 py-2">{L("เปิด", "Opens", "打开")}</th><th className="px-3 py-2" />
                </tr></thead>
                <tbody>{rows.map((l) => (
                  <tr key={l.id} className={`border-t border-line/60 align-top ${l.status !== "active" ? "bg-surface2/30" : ""}`}>
                    <td className="px-3 py-2.5 min-w-[160px]">
                      <p className="font-medium text-[13px]">{l.label || <span className="text-muted font-normal">{L("ไม่ระบุผู้ถือ", "No holder set", "未设置")}</span>}</p>
                      <p className="text-[10.5px] text-muted mt-0.5 inline-flex items-center gap-1">{l.mode === "snapshot" ? <Camera size={10} /> : <Radio size={10} />}{l.mode === "snapshot" ? L("ภาพนิ่ง", "Snapshot", "快照") : L("ข้อมูลสด", "Live", "实时")} · <span className={`px-1 rounded ${BADGE[l.status][1]}`}>{BADGE[l.status][0]}</span></p>
                    </td>
                    <td className="px-3 py-2.5 max-w-[240px]">
                      {l.href ? <Link href={l.href} className="font-medium hover:text-brand inline-flex items-center gap-1 truncate max-w-full" translate="no">{l.item}<ExternalLink size={10} /></Link> : <span className="text-muted">{l.item}</span>}
                      <p className="text-[10.5px] text-muted truncate">{l.page} · {L("โดย", "by", "由")} {l.created_by_name} {fmt(l.created_at, false)}</p>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {l.can_edit ? (
                        <div className="flex items-center gap-1">
                          <label className="h-7 px-2 rounded-lg border border-line inline-flex items-center gap-1"><CalendarClock size={11} className="text-muted" />
                            {l.expires_at ? <input type="date" defaultValue={dateInput(l.expires_at)} onChange={(e) => e.target.value && void act({ action: "update", link_id: l.id, expires_at: `${e.target.value}T23:59:59+07:00` })} className="bg-transparent outline-none text-[11px]" />
                              : <span className="inline-flex items-center gap-1"><InfinityIcon size={11} />{L("ไม่หมดอายุ", "Never", "永不")}</span>}</label>
                          <button onClick={() => void act({ action: "update", link_id: l.id, expires_at: l.expires_at ? null : new Date(Date.now() + 30 * 86400_000).toISOString() })} className="h-7 px-1.5 rounded-lg text-[10.5px] text-muted hover:text-ink">{l.expires_at ? "∞" : "+30d"}</button>
                        </div>
                      ) : <span>{l.expires_at ? fmt(l.expires_at, false) : L("ไม่หมดอายุ", "Never", "永不")}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right tnum">{l.views}<p className="text-[10px] text-muted">{l.last_opened_at ? fmt(l.last_opened_at) : L("ยังไม่เคยเปิด", "never", "未打开")}</p></td>
                    <td className="px-3 py-2.5">
                      {l.can_edit ? (
                        <div className="flex items-center justify-end gap-1">
                          {l.url && l.status === "active" ? <button title={L("คัดลอกลิงก์", "Copy", "复制")} onClick={() => void navigator.clipboard.writeText(`${window.location.origin}${l.url}`).then(() => { setCopied(l.id); setTimeout(() => setCopied(""), 1500); })} className="h-7 w-7 grid place-items-center rounded-lg border border-line">{copied === l.id ? <Check size={12} className="text-ok" /> : <Copy size={12} />}</button> : null}
                          <button title={l.status === "disabled" ? L("เปิดใช้อีกครั้ง", "Re-enable", "启用") : L("ปิดใช้", "Disable", "停用")} onClick={() => void act({ action: "update", link_id: l.id, disabled: l.status !== "disabled" })} className={`h-7 w-7 grid place-items-center rounded-lg border ${l.status === "disabled" ? "border-ok/50 text-ok" : "border-line text-muted hover:text-danger"}`}><Power size={12} /></button>
                          <button title={L("ลบ", "Delete", "删除")} onClick={() => void act({ action: "delete", link_id: l.id })} className="h-7 w-7 grid place-items-center rounded-lg text-muted hover:text-danger"><Trash2 size={12} /></button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card data-guide="shares-history" className="col-span-12 xl:col-span-4 p-5">
          <p className="text-sm font-semibold flex items-center gap-2 mb-3"><History size={15} />{L("ประวัติการแชร์ล่าสุด", "Recent share history", "最近共享记录")}</p>
          <ol className="relative border-l border-line ml-2 space-y-3 max-h-[560px] overflow-auto pr-1">
            {(d?.events ?? []).map((e) => (
              <li key={e.id} className="ml-4">
                <span className="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full bg-brand/60 ring-2 ring-surface" />
                <p className="text-[12.5px]"><b className="font-medium">{e.actor || "—"}</b> {actLabel(e.action) ?? e.action}{e.detail?.label ? ` “${e.detail.label}”` : ""}{Array.isArray(e.detail?.names) ? ` ${(e.detail!.names as string[]).join(", ")}` : ""}</p>
                <p className="text-[10.5px] text-muted"><span translate="no">{e.item}</span> · {fmt(e.at)}</p>
              </li>
            ))}
            {d && !d.events.length ? <li className="ml-4 text-xs text-muted">{L("ยังไม่มีประวัติ", "No history yet", "暂无记录")}</li> : null}
          </ol>
        </Card>
      </div>
    </div>
  );
}
