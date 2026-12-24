"use client";
// =====================================================================
// มาตรฐานทุกหน้า: "มุมมอง" — บันทึกตัวกรอง/การตั้งค่าของหน้าไว้บนเซิร์ฟเวอร์ · สลับ · เปลี่ยนชื่อ · ลบ · แชร์ (ทีม/รายคน/ลิงก์สาธารณะ สด/ภาพนิ่ง + ประวัติ)
//   ใช้: <PageViews report="dashboard" state={state} onApply={setState} publicPath="/share/page/" snapshot={() => …} />
//   - เปิดลิงก์ ?view=<id> → ใช้มุมมองนั้นอัตโนมัติ · จุดสีบนปุ่ม = มีการเปลี่ยนที่ยังไม่บันทึก
//   - ไม่มี publicPath = แชร์ได้เฉพาะคนในระบบ (ลิงก์ภายใน ?view=)
// =====================================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, ChevronDown, Check, Save, Plus, Pencil, Trash2, Share2, Users, Globe, Link2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { ShareCenter } from "@/components/admin/share-center";
import { useToast } from "@/components/toast-host";

/** JSON เรียงคีย์ (jsonb ในฐานข้อมูลเรียงคีย์ใหม่ → เทียบตรง ๆ ไม่ได้) */
const stable = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Record<string, unknown>)[k]])) : x));
type View = { id: string; name: string; state: unknown; mine: boolean; owner: string; shared: boolean; shared_with: { id: string }[]; link: { active: boolean; count?: number } | null;
  links?: { label: string | null; expires_at: string | null; status: "active" | "disabled" | "expired"; views: number; mode: string }[] };

export function PageViews<S>({ report, state, onApply, publicPath, snapshot, defaultLabel, normalize, shareButton, param = "view" }: {
  report: string; /** ชื่อพารามิเตอร์ใน URL — หน้าที่ใช้ ?view= บอกแท็บอยู่แล้ว (/admin/work) ต้องใช้ชื่ออื่น */ param?: string; state: S; onApply: (s: S) => void;
  /** หน้าที่มีหน้าแสดงผลสาธารณะ → แชร์ลิงก์สาธารณะได้ */ publicPath?: string;
  /** สร้างภาพนิ่ง (ตัวเลข ณ ตอนแชร์) */ snapshot?: () => unknown;
  defaultLabel?: string;
  /** ตัดส่วนที่ไม่ควรนับว่า "เปลี่ยน" ออกก่อนเทียบ (เช่น วันที่ของช่วงแบบสัมพัทธ์ "30 วัน") */
  normalize?: (s: S) => unknown;
  /** แสดงปุ่ม "แชร์" แยกข้างปุ่มมุมมอง (ยังไม่มีมุมมอง → บันทึกมุมมองปัจจุบันให้อัตโนมัติก่อนเปิดหน้าต่างแชร์) */ shareButton?: boolean;
}) {
  const toast = useToast();
  const [views, setViews] = useState<View[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState<null | { mode: "new" | "rename"; name: string }>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const applied = useRef(false);

  const load = useCallback(async () => {
    try { const r = await fetch(`/api/admin/report-views?report=${encodeURIComponent(report)}`, { cache: "no-store" }); const j = await r.json(); if (r.ok) setViews(j.views ?? []); return (j.views ?? []) as View[]; }
    catch { return []; }
  }, [report]);
  useEffect(() => {
    void load().then((vs) => {
      if (applied.current) return; applied.current = true;
      const id = new URLSearchParams(window.location.search).get(param);
      const v = id ? vs.find((x) => x.id === id) : null;
      if (v) { setActive(v.id); onApply(v.state as S); }
    });
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setOpen(false); setNaming(null); } };
    document.addEventListener("mousedown", out); return () => document.removeEventListener("mousedown", out);
  }, [open]);

  const cur = views.find((v) => v.id === active) ?? null;
  const norm = (x: unknown) => stable(normalize ? normalize(x as S) : x);
  const dirty = !!cur && norm(cur.state) !== norm(state);
  const setUrl = (id: string | null) => { const u = new URL(window.location.href); if (id) u.searchParams.set(param, id); else u.searchParams.delete(param); window.history.replaceState(null, "", u.toString()); };
  const pick = (v: View | null) => { setActive(v?.id ?? null); setUrl(v?.id ?? null); if (v) onApply(v.state as S); setOpen(false); };

  async function save(body: Record<string, unknown>) {
    const r = await fetch("/api/admin/report-views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ report, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast.push({ tone: "danger", title: j.error ?? tr("บันทึกไม่สำเร็จ", "Save failed", "保存失败") }); return null; }
    await load(); return (j.id as string) ?? (body.id as string);
  }
  const saveNew = async (name: string) => { const id = await save({ name, state }); if (id) { setActive(id); setUrl(id); toast.push({ tone: "ok", title: tr(`บันทึกมุมมอง “${name}” แล้ว`, `Saved “${name}”`, `已保存“${name}”`) }); } setNaming(null); };
  const saveOver = async () => { if (!cur) return; await save({ id: cur.id, name: cur.name, state, shared: cur.shared }); toast.push({ tone: "ok", title: tr("บันทึกทับแล้ว", "Saved", "已保存") }); };
  const rename = async (name: string) => { if (!cur) return; await save({ id: cur.id, name, state: cur.state, shared: cur.shared }); setNaming(null); };
  const remove = async (v: View) => { await fetch(`/api/admin/report-views?id=${v.id}`, { method: "DELETE" }); if (active === v.id) pick(null); await load(); };
  const startShare = async () => {
    if (cur?.mine && !dirty) { setSharing(cur.id); return; }
    if (cur?.mine && dirty) { await save({ id: cur.id, name: cur.name, state, shared: cur.shared }); setSharing(cur.id); return; }
    const name = `${defaultLabel ?? tr("มุมมอง", "View", "视图")} · ${new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
    const id = await save({ name, state });
    if (id) { setActive(id); setUrl(id); setSharing(id); toast.push({ tone: "ok", title: tr(`บันทึกเป็นมุมมอง “${name}” เพื่อแชร์`, `Saved as “${name}” for sharing`, `已保存为“${name}”`) }); }
  };
  const copyInternal = (v: View) => { const u = new URL(window.location.href); u.searchParams.set(param, v.id); void navigator.clipboard.writeText(u.toString()).then(() => toast.push({ tone: "ok", title: tr("คัดลอกลิงก์ภายในแล้ว (ต้องล็อกอินและได้รับแชร์)", "Internal link copied", "已复制内部链接") })); };

  return (
    <div ref={box} className="relative inline-flex items-center gap-1.5">
      <button type="button" data-guide="views-menu" onClick={() => setOpen((v) => !v)} className={`h-9 pl-3 pr-2 rounded-xl border text-xs inline-flex items-center gap-1.5 ${cur ? "border-brand/50 bg-brand/[0.06]" : "border-line bg-surface hover:border-ink/40"}`}>
        <Bookmark size={13} className={cur ? "text-brand" : "text-muted"} />
        <span className="text-muted">{tr("มุมมอง", "View", "视图")}</span>
        <span className="font-medium max-w-[160px] truncate" translate="no">{cur?.name ?? defaultLabel ?? tr("ค่าเริ่มต้น", "Default", "默认")}</span>
        {dirty ? <span className="w-1.5 h-1.5 rounded-full bg-warn" title={tr("มีการเปลี่ยนที่ยังไม่บันทึก", "Unsaved changes", "未保存")} /> : null}
        {cur?.link?.active ? <Globe size={12} className="text-brand" /> : cur?.shared || cur?.shared_with?.length ? <Users size={12} className="text-brand" /> : null}
        <ChevronDown size={13} className="text-muted" />
      </button>
      {shareButton ? (
        <button type="button" data-guide="share-button" onClick={() => void startShare()} className={`h-9 px-3 rounded-xl border text-xs inline-flex items-center gap-1.5 ${cur?.link?.active || cur?.shared || cur?.shared_with?.length ? "border-brand/50 bg-brand/[0.06] text-brand" : "border-line bg-surface hover:border-ink/40"}`}>
          <Share2 size={13} />{tr("แชร์", "Share", "分享")}
        </button>
      ) : null}
      {open ? (
        <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 z-50 w-[300px] bg-surface border border-line rounded-2xl shadow-pop p-1.5 text-xs">
          <button onClick={() => pick(null)} className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left">{!cur ? <Check size={13} /> : <span className="w-[13px]" />}{defaultLabel ?? tr("ค่าเริ่มต้น", "Default", "默认")}</button>
          <div className="max-h-[260px] overflow-auto">
            {views.map((v) => (
              <div key={v.id} className="group flex items-center gap-1 rounded-lg hover:bg-surface2">
                <button onClick={() => pick(v)} className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-left">
                  {active === v.id ? <Check size={13} /> : <span className="w-[13px]" />}
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium" translate="no">{v.name}</span>
                    <span className="block text-[10.5px] text-muted">{v.mine ? (v.link?.active ? tr("ของฉัน · มีลิงก์สาธารณะ", "Mine · public link", "我的 · 公开") : v.shared || v.shared_with.length ? tr("ของฉัน · แชร์แล้ว", "Mine · shared", "我的 · 已共享") : tr("ของฉัน", "Mine", "我的")) : `${tr("แชร์โดย", "Shared by", "共享者")} ${v.owner}`}</span></span>
                </button>
                <button title={tr("คัดลอกลิงก์ภายใน", "Copy internal link", "复制链接")} onClick={() => copyInternal(v)} className="p-1.5 rounded-md text-muted hover:text-ink opacity-0 group-hover:opacity-100"><Link2 size={12} /></button>
                {v.mine ? <button title={tr("แชร์", "Share", "共享")} onClick={() => { setSharing(v.id); setOpen(false); }} className="p-1.5 rounded-md text-muted hover:text-ink opacity-0 group-hover:opacity-100"><Share2 size={12} /></button> : null}
                {v.mine ? <button title={tr("ลบ", "Delete", "删除")} onClick={() => void remove(v)} className="p-1.5 rounded-md text-muted hover:text-danger opacity-0 group-hover:opacity-100"><Trash2 size={12} /></button> : null}
              </div>
            ))}
            {!views.length ? <p className="px-2.5 py-2 text-muted">{tr("ยังไม่มีมุมมองที่บันทึก", "No saved views yet", "暂无视图")}</p> : null}
          </div>
          <div className="border-t border-line mt-1 pt-1 space-y-0.5">
            {cur?.mine ? (
              <button onClick={() => { setSharing(cur.id); setOpen(false); }} className="w-full text-left rounded-lg px-2.5 py-2 hover:bg-surface2">
                <p className="text-[11px] text-muted mb-1 flex items-center gap-1"><Share2 size={11} />{tr("การแชร์มุมมองนี้", "Sharing of this view", "此视图的共享")}</p>
                <p className="text-[11.5px]">{cur.shared ? tr("ทีม ✓", "Team ✓", "团队 ✓") : ""}{cur.shared_with.length ? ` ${tr(`${cur.shared_with.length} คน`, `${cur.shared_with.length} people`, `${cur.shared_with.length} 人`)}` : ""}{!cur.shared && !cur.shared_with.length && !cur.links?.length ? tr("ยังไม่ได้แชร์ — กดเพื่อแชร์/สร้างลิงก์", "Not shared — click to share", "未共享") : ""}</p>
                {cur.links?.slice(0, 4).map((l, i) => (
                  <p key={i} className="text-[11px] flex items-center gap-1.5 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${l.status === "active" ? "bg-ok" : l.status === "expired" ? "bg-warn" : "bg-muted"}`} />
                    <span className="truncate flex-1">{l.label || tr("ไม่ระบุผู้ถือ", "No holder", "未设置")}</span>
                    <span className="text-muted shrink-0">{l.status === "disabled" ? tr("ปิดแล้ว", "off", "停用") : l.expires_at ? new Date(l.expires_at).toLocaleDateString("th-TH", { day: "numeric", month: "short" }) : "∞"} · {l.views}×</span>
                  </p>
                ))}
                {(cur.links?.length ?? 0) > 4 ? <p className="text-[10.5px] text-muted mt-0.5">+{(cur.links?.length ?? 0) - 4} {tr("ลิงก์", "links", "链接")}</p> : null}
              </button>
            ) : null}
            {naming ? (
              <form onSubmit={(e) => { e.preventDefault(); const n = naming.name.trim(); if (n) void (naming.mode === "new" ? saveNew(n) : rename(n)); }} className="flex gap-1 p-1">
                <input autoFocus value={naming.name} maxLength={80} onChange={(e) => setNaming({ ...naming, name: e.target.value })} placeholder={tr("ชื่อมุมมอง เช่น ‘Dreame เดือนนี้’", "View name", "视图名称")} className="flex-1 h-8 px-2 rounded-lg border border-line bg-surface" />
                <button className="h-8 px-3 rounded-lg bg-ink text-surface">{tr("บันทึก", "Save", "保存")}</button>
              </form>
            ) : (
              <>
                {cur?.mine && dirty ? <button onClick={() => void saveOver()} className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Save size={13} />{tr(`บันทึกทับ “${cur.name}”`, `Update “${cur.name}”`, "更新")}</button> : null}
                <button onClick={() => setNaming({ mode: "new", name: "" })} className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Plus size={13} />{tr("บันทึกเป็นมุมมองใหม่", "Save as new view", "另存为新视图")}</button>
                {cur?.mine ? <button onClick={() => setNaming({ mode: "rename", name: cur.name })} className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Pencil size={13} />{tr("เปลี่ยนชื่อ", "Rename", "重命名")}</button> : null}
                {cur?.mine ? <button onClick={() => { setSharing(cur.id); setOpen(false); }} className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-surface2 text-left"><Share2 size={13} />{tr("แชร์มุมมองนี้ · ลิงก์ · ประวัติ", "Share · links · history", "共享 · 链接 · 记录")}</button> : null}
              </>
            )}
          </div>
        </div>
      ) : null}
      {sharing ? <ShareCenter kind="page_view" id={sharing} publicPath={publicPath ?? ""} snapshot={publicPath && sharing === active ? snapshot : undefined} onClose={() => setSharing(null)} onChanged={() => void load()} /> : null}
    </div>
  );
}
