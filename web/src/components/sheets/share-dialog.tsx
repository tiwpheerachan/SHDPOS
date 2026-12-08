"use client";
// แชร์ชีตงาน: ส่วนตัว / ทั้งทีม (ทุกคนที่มีสิทธิ์ sheet.use) / เลือกคน + กลุ่ม · แก้ได้ หรือ ดูอย่างเดียว · คัดลอกลิงก์ภายใน
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, Loader2, Lock, Search, Users, UserPlus, X, History } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Button, Modal, Segmented } from "@/components/ui";

export type ShareState = { visibility: "private" | "team" | "people"; share_mode: "edit" | "view"; shared: { key: string; name: string }[]; groups: { id: string; name: string }[] };
type Found = { key: string; name: string; email: string | null; avatar: string | null; title: string | null; branch: string; in_app: boolean };

export function ShareDialog({ sheetId, initial, onClose, onSaved }: { sheetId: string; initial: ShareState; onClose: () => void; onSaved: (s: ShareState) => void }) {
  const { L } = useI18n();
  const [st, setSt] = useState<ShareState>(initial);
  const [q, setQ] = useState(""), [res, setRes] = useState<Found[]>([]), [searching, setSearching] = useState(false);
  const [allGroups, setAllGroups] = useState<{ id: string; name: string }[] | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [copied, setCopied] = useState(false);
  useEffect(() => { void fetch("/api/admin/sheets?kind=groups", { cache: "no-store" }).then((r) => r.json()).then((j) => setAllGroups(j.groups ?? [])).catch(() => setAllGroups([])); }, []);
  useEffect(() => {
    const t = q.trim(); if (t.length < 2) { setRes([]); return; }
    setSearching(true);
    const h = setTimeout(() => { void fetch(`/api/admin/sheets?kind=people&q=${encodeURIComponent(t)}`, { cache: "no-store" }).then((r) => r.json()).then((j) => setRes(j.items ?? [])).catch(() => setRes([])).finally(() => setSearching(false)); }, 300);
    return () => clearTimeout(h);
  }, [q]);
  const chosen = useMemo(() => new Set(st.shared.map((p) => p.key)), [st.shared]);
  const link = typeof window !== "undefined" ? `${window.location.origin}/admin/sheets/${sheetId}` : "";
  async function save() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/admin/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "share", id: sheetId, visibility: st.visibility, share_mode: st.share_mode, shared_with: st.shared.map((p) => p.key), shared_groups: st.groups.map((g) => g.id) }) });
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      onSaved(st); onClose();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} size="lg" title={<span className="inline-flex items-center gap-2"><Users size={16} />{L("แชร์ชีตงาน", "Share sheet", "共享工作表")}</span>}
      footer={<div className="flex w-full items-center justify-between gap-2">
        <button data-guide="sheet-share-link" onClick={() => { void navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }} className="h-9 px-3 rounded-xl border border-line text-sm inline-flex items-center gap-1.5 hover:bg-surface2">
          {copied ? <Check size={14} className="text-ok" /> : <Link2 size={14} />}{copied ? L("คัดลอกแล้ว", "Copied", "已复制") : L("คัดลอกลิงก์", "Copy link", "复制链接")}</button>
        <div className="flex gap-2"><Button variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button><Button variant="primary" loading={busy} onClick={() => void save()}><Check size={14} />{L("บันทึกการแชร์", "Save sharing", "保存共享")}</Button></div>
      </div>}>
      <div className="space-y-4 text-sm" data-guide="sheet-share-dialog">
        <Segmented value={st.visibility} onChange={(v) => setSt({ ...st, visibility: v })} options={[
          { value: "private", label: L("เฉพาะฉัน", "Only me", "仅自己") },
          { value: "team", label: L("ทั้งทีม", "Whole team", "整个团队") },
          { value: "people", label: L("เลือกคน / กลุ่ม", "Pick people / groups", "选择人员/小组") },
        ]} />
        <p className="text-[12px] text-muted inline-flex items-start gap-1.5">
          {st.visibility === "private" ? <><Lock size={13} className="mt-0.5 shrink-0" />{L("เห็นและแก้ได้เฉพาะคุณ", "Only you can see and edit", "仅您可查看和编辑")}</>
            : st.visibility === "team" ? <><Users size={13} className="mt-0.5 shrink-0" />{L("ทุกคนที่มีสิทธิ์ใช้ชีตงาน (sheet.use) เห็นไฟล์นี้ในรายการ", "Everyone with sheet access sees this file in their list", "所有拥有工作表权限的人都能在列表中看到")}</>
              : <><UserPlus size={13} className="mt-0.5 shrink-0" />{L("เฉพาะคนและกลุ่มที่เลือก (ต้องมีสิทธิ์ใช้ชีตงานด้วย)", "Only the people and groups you pick (they also need sheet access)", "仅选定的人员和小组（需有工作表权限）")}</>}
        </p>
        {st.visibility !== "private" ? (
          <label className="flex items-center gap-2 text-[13px]">
            <span className="text-muted">{L("คนที่แชร์ให้", "People you share with", "共享对象")}</span>
            <select value={st.share_mode} onChange={(e) => setSt({ ...st, share_mode: e.target.value as "edit" | "view" })} className="input h-9 w-auto">
              <option value="edit">{L("แก้ไขได้", "Can edit", "可编辑")}</option>
              <option value="view">{L("ดูอย่างเดียว", "View only", "仅查看")}</option>
            </select>
          </label>
        ) : null}
        {st.visibility === "people" ? (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-line">
              <div className="p-2 border-b border-line flex items-center gap-2"><Search size={14} className="text-muted" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("พิมพ์ชื่อ อีเมล หรือตำแหน่ง", "Type a name, email or job title", "输入姓名、邮箱或职位")} className="flex-1 bg-transparent text-[13px] outline-none" />
                {searching ? <Loader2 size={13} className="animate-spin text-muted" /> : null}</div>
              <div className="max-h-60 overflow-y-auto">
                {q.trim().length < 2 ? <p className="p-3 text-[12px] text-muted">{L("พิมพ์อย่างน้อย 2 ตัวอักษร", "Type at least 2 characters", "至少输入 2 个字符")}</p> : null}
                {q.trim().length >= 2 && !searching && !res.length ? <p className="p-3 text-[12px] text-muted">{L("ไม่พบชื่อ", "No match", "无匹配")}</p> : null}
                {res.filter((p) => !chosen.has(p.key)).map((p) => (
                  <button key={p.key} onClick={() => setSt({ ...st, shared: [...st.shared, { key: p.key, name: p.name }] })} className="w-full text-left flex items-center gap-2 px-3 py-2 hover:bg-surface2 border-b border-line/50 last:border-0">
                    <span className="h-7 w-7 rounded-full bg-brand/12 text-brand grid place-items-center text-[12px] font-semibold shrink-0">{p.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1"><span className="block text-[13px] truncate">{p.name}{!p.in_app ? <span className="ml-1 text-[10.5px] text-muted">({L("ยังไม่มีบัญชีในแอป", "not in app yet", "尚无账号")})</span> : null}</span>
                      <span className="block text-[11px] text-muted truncate">{[p.title, p.branch, p.email].filter(Boolean).join(" · ")}</span></span>
                    <UserPlus size={14} className="text-brand" />
                  </button>))}
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-[12px] font-semibold mb-1.5">{L(`คนที่เลือก (${st.shared.length})`, `People (${st.shared.length})`, `已选人员（${st.shared.length}）`)}</p>
                <div className="flex flex-wrap gap-1.5">{st.shared.length ? st.shared.map((p) => (
                  <span key={p.key} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-surface2 text-[12px]">{p.name}
                    <button onClick={() => setSt({ ...st, shared: st.shared.filter((x) => x.key !== p.key) })} className="h-5 w-5 grid place-items-center rounded-full hover:bg-line"><X size={12} /></button></span>))
                  : <span className="text-[12px] text-muted">—</span>}</div>
              </div>
              <div>
                <p className="text-[12px] font-semibold mb-1.5">{L("กลุ่ม (จากหน้าการเรียนรู้)", "Groups (from Learning)", "小组（来自学习中心）")}</p>
                {allGroups == null ? <Loader2 size={14} className="animate-spin text-muted" /> : !allGroups.length ? <p className="text-[12px] text-muted">{L("ยังไม่มีกลุ่ม", "No groups yet", "暂无小组")}</p> : (
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-line divide-y divide-line/60">{allGroups.map((g) => {
                    const on = st.groups.some((x) => x.id === g.id);
                    return <label key={g.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[12.5px] cursor-pointer hover:bg-surface2">
                      <input type="checkbox" checked={on} onChange={() => setSt({ ...st, groups: on ? st.groups.filter((x) => x.id !== g.id) : [...st.groups, g] })} className="accent-[rgb(var(--c-brand))]" />{g.name}</label>;
                  })}</div>)}
              </div>
            </div>
          </div>
        ) : null}
        <p className="text-[11.5px] text-muted rounded-xl bg-surface2 px-3 py-2 inline-flex items-start gap-1.5"><Copy size={12} className="mt-0.5 shrink-0" />{L("ลิงก์ใช้ได้เฉพาะคนที่ล็อกอินและได้รับแชร์ — ไม่มีลิงก์สาธารณะ (กันข้อมูลรั่ว)", "The link only works for signed-in people you've shared with — no public links", "链接仅对已登录且被共享的人有效 — 无公开链接")}</p>
        {err ? <p role="alert" className="text-[12.5px] text-danger">{err}</p> : null}
      </div>
    </Modal>
  );
}

type Ev = { id: number; kind: string; actor_name: string | null; detail: Record<string, unknown> | null; created_at: string };
export function HistoryDialog({ sheetId, onClose }: { sheetId: string; onClose: () => void }) {
  const { L, locale } = useI18n();
  const [ev, setEv] = useState<Ev[] | null>(null), [err, setErr] = useState("");
  useEffect(() => { void fetch(`/api/admin/sheets?kind=events&id=${sheetId}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setEv(j.events); }).catch((e) => setErr(String(e instanceof Error ? e.message : e))); }, [sheetId]);
  const label: Record<string, string> = {
    created: L("สร้างไฟล์", "Created", "创建"), imported: L("นำเข้าไฟล์", "Imported", "导入"), edited: L("แก้ไข", "Edited", "编辑"),
    shared: L("เปลี่ยนการแชร์", "Sharing changed", "更改共享"), renamed: L("เปลี่ยนชื่อ", "Renamed", "重命名"), duplicated: L("ทำสำเนา", "Duplicated", "复制"),
    deleted: L("ลบ", "Deleted", "删除"), restored: L("กู้คืน", "Restored", "恢复"), applied: L("นำไปใช้กับระบบ", "Applied to system", "应用到系统"), downloaded: L("ดาวน์โหลด .xlsx", "Downloaded .xlsx", "下载 .xlsx"),
  };
  const detail = (e: Ev) => {
    const d = e.detail ?? {};
    if (e.kind === "applied") return [d.template === "price" ? L("ราคา", "Prices", "价格") : d.template === "cost" ? L("ต้นทุน", "Costs", "成本") : String(d.template ?? ""), d.changed != null ? L(`เปลี่ยน ${d.changed} รายการ`, `${d.changed} changed`, `变更 ${d.changed} 项`) : "", d.list_changed != null ? L(`ราคาหลัก ${d.list_changed} · ช่วงเวลา ${d.rules_created ?? 0}`, `list ${d.list_changed} · period ${d.rules_created ?? 0}`, `标价 ${d.list_changed} · 时段 ${d.rules_created ?? 0}`) : ""].filter(Boolean).join(" · ");
    if (e.kind === "renamed") return `${d.from ?? ""} → ${d.to ?? ""}`;
    if (e.kind === "shared") return String(d.visibility ?? "");
    if (d.cells != null) return L(`${d.cells} ช่อง`, `${d.cells} cells`, `${d.cells} 个单元格`);
    return "";
  };
  return (
    <Modal open onClose={onClose} size="md" title={<span className="inline-flex items-center gap-2"><History size={16} />{L("ประวัติไฟล์", "File history", "文件历史")}</span>}>
      {err ? <p className="text-danger text-sm">{err}</p> : ev == null ? <Loader2 className="animate-spin text-muted" size={16} /> : !ev.length ? <p className="text-sm text-muted">{L("ยังไม่มีประวัติ", "No history yet", "暂无历史")}</p> : (
        <ol className="space-y-1.5 text-[12.5px] max-h-[60vh] overflow-y-auto">{ev.map((e) => (
          <li key={e.id} className="flex items-start gap-2 rounded-lg px-2.5 py-1.5 hover:bg-surface2">
            <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${e.kind === "applied" ? "bg-warn" : e.kind === "shared" ? "bg-brand" : e.kind === "deleted" ? "bg-danger" : "bg-muted/50"}`} />
            <span className="flex-1 min-w-0"><b>{label[e.kind] ?? e.kind}</b> <span className="text-muted">{detail(e)}</span><span className="block text-[11px] text-muted">{e.actor_name ?? "?"} · {new Date(e.created_at).toLocaleString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB")}</span></span>
          </li>))}</ol>)}
    </Modal>
  );
}
