"use client";
// แชร์ผลรอบนับ (0146) — ใช้ร่วมหลังบ้าน/หน้าร้าน
//   (ก) ลิงก์ในระบบ: /admin/work?view=counts&run=<id> หรือ &day=YYYY-MM-DD (หน้าร้าน /pos/work…) — คนที่มีสิทธิ์เปิดแล้วเจอรอบ/วันนั้นทันที
//   (ข) ลิงก์สาธารณะ (เฉพาะรอบเดียว · สิทธิ์ report.share): ชื่อผู้ถือ · สด/ภาพนิ่ง · หมดอายุ · ปิดใช้/ลบ — /share/count/<token>
//       ไม่มีต้นทุน/มูลค่า ฿ · ไม่มีข้อมูลลูกค้า · เปิดได้หลังส่งตรวจแล้วเท่านั้น
import { useEffect, useState } from "react";
import { Check, Copy, Globe, Link2, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Button, Modal } from "@/components/ui";
import { useCountText } from "./count-shared";

type LinkRow = { id: string; token?: string; label: string | null; mode: "live" | "snapshot"; expires_at: string | null; disabled_at: string | null; created_at: string; views: number; last_opened_at: string | null; created_by_name: string; mine: boolean; status: "active" | "disabled" | "expired" };

export function countInAppLink(mode: "admin" | "store", q: { run?: string; day?: string }) {
  const base = mode === "admin" ? "/admin/work" : "/pos/work";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}${base}?view=counts${q.run ? `&run=${q.run}` : ""}${q.day ? `&day=${q.day}` : ""}`;
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Button size="sm" variant="soft" onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }).catch(() => undefined); }}>
      {ok ? <Check size={13} className="text-ok" /> : <Copy size={13} />}{label}
    </Button>
  );
}

export function CountShareDialog({ open, onClose, mode, runId, day, title, canPublic = true }: {
  open: boolean; onClose: () => void; mode: "admin" | "store"; runId?: string | null; day?: string | null; title: string; canPublic?: boolean;
}) {
  const { L, fmtDT } = useCountText();
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [canLink, setCanLink] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [lmode, setLmode] = useState<"live" | "snapshot">("snapshot");
  const [days, setDays] = useState<string>("7");
  const inApp = countInAppLink(mode, runId ? { run: runId } : { day: day ?? undefined });
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const load = async () => {
    if (!runId) return;
    try {
      const r = await fetch(`/api/admin/count-share?run_id=${runId}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || r.statusText);
      setLinks(j.links); setCanLink(!!j.can_link); setErr("");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setLinks([]); }
  };
  useEffect(() => { if (open && runId && canPublic) void load(); else setLinks(null); }, [open, runId]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = async (body: Record<string, unknown>, key: string) => {
    setBusy(key);
    try {
      const r = await fetch("/api/admin/count-share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw Error(j.error || r.statusText);
      setErr(""); await load(); return j;
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); return null; } finally { setBusy(null); }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2"><Link2 size={17} />{L("แชร์ผลนับ", "Share count result", "分享盘点结果")}</span>}>
      <div className="space-y-4" data-guide="count-share">
        <p className="text-[12.5px] text-muted truncate">{title}</p>
        <section className="rounded-2xl border border-line p-3 space-y-2">
          <p className="text-[13px] font-semibold">{L("ลิงก์ในระบบ (ต้องล็อกอิน)", "In-app link (sign-in required)", "系统内链接（需登录）")}</p>
          <p className="text-[12px] text-muted">{runId ? L("คนที่มีสิทธิ์ดูรอบนับของสาขานี้ เปิดแล้วเจอรอบนี้ทันที", "Anyone allowed to see this branch's counts opens straight to this round", "有权限查看本店盘点者打开即见本轮") : L("เปิดแล้วเจอแผงรายวันของวันนี้ทันที", "Opens straight to this day's panel", "打开即见当日面板")}</p>
          <div className="flex items-center gap-2">
            <input readOnly value={inApp} className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-line bg-surface2/50 text-[12px] font-mono" onFocus={(e) => e.currentTarget.select()} />
            <CopyBtn text={inApp} label={L("คัดลอก", "Copy", "复制")} />
          </div>
        </section>
        {runId && canPublic ? (
          <section className="rounded-2xl border border-line p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Globe size={15} className="text-brand" />
              <p className="text-[13px] font-semibold">{L("ลิงก์สาธารณะ (ไม่ต้องล็อกอิน)", "Public link (no sign-in)", "公开链接（无需登录）")}</p>
              <span className="ml-auto text-[11px] text-muted inline-flex items-center gap-1"><ShieldCheck size={12} />{L("ไม่แสดงต้นทุน/มูลค่า ฿ และข้อมูลลูกค้า", "No cost, baht value or customer data", "不显示成本/金额与客户信息")}</span>
            </div>
            {links === null ? <Loader2 size={15} className="animate-spin text-muted" /> : null}
            {links && !canLink ? <p className="text-[12px] text-muted">{L("ต้องมีสิทธิ์ \"แชร์รายงาน\" จึงจะสร้างลิงก์สาธารณะได้", "Needs the \"Share reports\" permission to create public links", "需要「分享报表」权限才能创建公开链接")}</p> : null}
            {links && canLink ? (
              <div className="grid sm:grid-cols-[1fr_auto_auto_auto] gap-2 items-end">
                <label className="text-[11.5px] text-muted">{L("ผู้ถือลิงก์", "Link holder", "持有人")}
                  <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} placeholder={L("เช่น ผู้ตรวจสอบภายใน", "e.g. Internal audit", "如 内审")} className="mt-0.5 w-full h-9 px-2.5 rounded-lg border border-line bg-surface text-[13px] text-ink" /></label>
                <label className="text-[11.5px] text-muted">{L("ข้อมูล", "Data", "数据")}
                  <select value={lmode} onChange={(e) => setLmode(e.target.value as "live" | "snapshot")} className="mt-0.5 block h-9 px-2 rounded-lg border border-line bg-surface text-[13px] text-ink">
                    <option value="snapshot">{L("ภาพนิ่ง ณ ตอนแชร์", "Snapshot now", "当前快照")}</option>
                    <option value="live">{L("ข้อมูลสด", "Live", "实时")}</option>
                  </select></label>
                <label className="text-[11.5px] text-muted">{L("หมดอายุ", "Expires", "有效期")}
                  <select value={days} onChange={(e) => setDays(e.target.value)} className="mt-0.5 block h-9 px-2 rounded-lg border border-line bg-surface text-[13px] text-ink">
                    {["1", "7", "30", "90"].map((d) => <option key={d} value={d}>{L(`${d} วัน`, `${d} day(s)`, `${d} 天`)}</option>)}
                    <option value="">{L("ไม่หมดอายุ", "Never", "永不")}</option>
                  </select></label>
                <Button variant="primary" loading={busy === "create"} onClick={async () => { const j = await post({ action: "create", run_id: runId, label, mode: lmode, days: days ? Number(days) : null }, "create"); if (j?.url) { setLabel(""); void navigator.clipboard?.writeText(`${origin}${j.url}`).catch(() => undefined); } }}>
                  <Link2 size={14} />{L("สร้างลิงก์", "Create link", "创建链接")}
                </Button>
              </div>
            ) : null}
            {links?.length ? (
              <ul className="divide-y divide-line/70 rounded-xl border border-line">
                {links.map((l) => {
                  const url = l.token ? `${origin}/share/count/${l.token}` : "";
                  return (
                    <li key={l.id} className="px-3 py-2 flex flex-wrap items-center gap-2 text-[12.5px]">
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{l.label || L("ไม่ระบุผู้ถือ", "No holder name", "未指定持有人")}</span>
                        <span className="text-muted"> · {l.mode === "snapshot" ? L("ภาพนิ่ง", "Snapshot", "快照") : L("สด", "Live", "实时")} · {l.expires_at ? L(`ถึง ${fmtDT(l.expires_at)}`, `until ${fmtDT(l.expires_at)}`, `至 ${fmtDT(l.expires_at)}`) : L("ไม่หมดอายุ", "never expires", "永不过期")} · {L(`เปิด ${l.views} ครั้ง`, `${l.views} opens`, `打开 ${l.views} 次`)} · {l.created_by_name}</span>
                      </span>
                      <Badge tone={l.status === "active" ? "ok" : l.status === "expired" ? "warn" : "neutral"}>{l.status === "active" ? L("ใช้งาน", "Active", "有效") : l.status === "expired" ? L("หมดอายุ", "Expired", "已过期") : L("ปิดอยู่", "Disabled", "已停用")}</Badge>
                      {l.mine && url ? <>
                        <CopyBtn text={url} label={L("คัดลอก", "Copy", "复制")} />
                        <Button size="sm" variant="ghost" loading={busy === `t${l.id}`} onClick={() => void post({ action: "update", link_id: l.id, disabled: l.status !== "disabled" }, `t${l.id}`)}>{l.status === "disabled" ? L("เปิดใช้", "Enable", "启用") : L("ปิดใช้", "Disable", "停用")}</Button>
                        <Button size="sm" variant="ghost" className="text-danger" aria-label={L("ลบ", "Delete", "删除")} loading={busy === `d${l.id}`} onClick={() => void post({ action: "delete", link_id: l.id }, `d${l.id}`)}><Trash2 size={13} /></Button>
                      </> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {err ? <p className="text-[12px] text-danger">{err}</p> : null}
            <p className="text-[11px] text-muted">{L("จัดการลิงก์ทั้งหมดได้ที่ ผู้ใช้ & ประวัติ › ลิงก์ที่แชร์", "Manage all links under Users & history › Shared links", "在 用户与记录 › 已分享链接 管理所有链接")}</p>
          </section>
        ) : null}
      </div>
    </Modal>
  );
}
