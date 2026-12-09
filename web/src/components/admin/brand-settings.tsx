"use client";
// =====================================================================
// ผู้ตั้งค่ารายแบรนด์ + ที่มาของตัวเลขล่าสุด — ใช้ร่วม หน้าค่าคอม (แผน) และหน้าตั้งราคา
//   SettersDrawer : "แบรนด์นี้ใครตั้งค่าคอม/ราคาได้" (คำนวณจากสิทธิ์จริง /api/admin/brand-settings) + ลิงก์แก้ที่ ผู้ใช้ & สิทธิ์ (ผู้ดูแลสิทธิ์)
//   SourceBadge   : "ข้อมูลล่าสุดจาก <ชีต/ไฟล์> · อัปโหลดโดย <ชื่อ> · <เวลา> · เวอร์ชัน n" + ลิงก์ชีต/ประวัติ
//   PriceSourceBar: ราคาล่าสุดของแต่ละแบรนด์มาจากไหน (pos_price_provenance)
// =====================================================================
import { useEffect, useState } from "react";
import { ExternalLink, FileSpreadsheet, ShieldCheck, UserCog } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Badge, Drawer, Select, Skeleton } from "@/components/ui";

export type Source = { sheet_id: string | null; sheet_title: string | null; sheet_version?: number | null; by: string | null; at: string; version: number; reason?: string | null };

export function SourceBadge({ s, compact }: { s: Source | null | undefined; compact?: boolean }) {
  const { L } = useI18n();
  if (!s) return null;
  const when = new Date(s.at).toLocaleString();
  const what = s.sheet_title ?? L("แก้ในระบบ (ไม่ผ่านชีต)", "edited in the system (no sheet)", "系统内修改");
  return (
    <span data-guide="data-provenance" className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-surface2/70 px-2 py-1 text-[11px] text-muted ${compact ? "" : "w-full"}`} title={s.reason ?? undefined}>
      <FileSpreadsheet size={11} className="shrink-0" />{L("ข้อมูลล่าสุดจาก", "Latest from", "最新来源")}:
      {s.sheet_id ? <a href={`/admin/sheets/${s.sheet_id}`} className="text-brand hover:underline truncate max-w-[220px]">{what}{s.sheet_version ? ` (v${s.sheet_version})` : ""}</a> : <b className="font-medium text-ink">{what}</b>}
      <span>· {L("อัปโหลดโดย", "by", "上传")} {s.by ?? "—"}</span><span>· {when}</span><span>· {L("เวอร์ชัน", "version", "版本")} {s.version}</span>
    </span>
  );
}

type Setter = { email: string; name: string; role: string; keys: Record<string, "role" | "brand" | "superadmin"> };
export function SettersDrawer({ brands, initial, onClose }: { brands: { id: string; name: string }[]; initial?: string | null; onClose: () => void }) {
  const { L } = useI18n();
  const [brand, setBrand] = useState(initial ?? brands[0]?.id ?? "");
  const [d, setD] = useState<{ setters: Setter[]; can_edit: boolean; edit_href: string } | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    if (!brand) return; setD(null); setErr("");
    void fetch(`/api/admin/brand-settings?kind=setters&brand=${brand}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); }).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [brand]);
  const cols: [string, string][] = [["commission.manage", L("ตั้งค่าคอม", "Set commission", "设置佣金")], ["commission.view", L("ดูค่าคอม", "View commission", "查看佣金")], ["price.list", L("ตั้งราคาหลัก", "List price", "标价")], ["price.period", L("ราคาช่วงเวลา", "Period price", "时段价")]];
  const via = (v?: string) => (v === "brand" ? <Badge tone="brand">{L("เฉพาะแบรนด์", "this brand", "本品牌")}</Badge> : v === "superadmin" ? <Badge tone="info">{L("ผู้ดูแลสูงสุด", "superadmin", "超级管理员")}</Badge> : v ? <span className="text-ok">✓</span> : <span className="text-muted/50">—</span>);
  return (
    <Drawer open onClose={onClose} width="lg" title={<span className="inline-flex items-center gap-2"><UserCog size={16} />{L("ผู้ตั้งค่ารายแบรนด์", "Per-brand setters", "按品牌设置人")}</span>}
      subtitle={L("ใครตั้ง/ดูค่าคอม และตั้งราคาของแบรนด์นี้ได้ — คำนวณจากสิทธิ์จริงที่ระบบใช้ตรวจทุกครั้งที่บันทึก", "Who may set/view commission and set prices for this brand — computed from the same permissions enforced on every save", "谁可以设置/查看该品牌的佣金与价格")}>
      <div className="p-5 space-y-3 text-sm" data-guide="brand-setters">
        <Select value={brand} onChange={(e) => setBrand(e.target.value)} className="!h-9">{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        {err ? <p role="alert" className="text-danger text-[12.5px]">{err}</p> : null}
        {!d && !err ? <Skeleton className="h-40" /> : null}
        {d ? <div className="overflow-auto rounded-xl border border-line"><table className="w-full text-[12px] min-w-[520px]"><thead className="bg-surface2/70 text-[10.5px] text-muted"><tr><th className="text-left px-2 py-1.5 font-medium">{L("คน", "Person", "人员")}</th>{cols.map(([k, t]) => <th key={k} className="px-2 py-1.5 font-medium">{t}</th>)}</tr></thead>
          <tbody className="divide-y divide-line/60">{d.setters.map((s) => (
            <tr key={s.email}><td className="px-2 py-1.5"><span className="block font-medium" translate="no">{s.name}</span><span className="block text-[10.5px] text-muted" translate="no">{s.email} · {s.role}</span></td>{cols.map(([k]) => <td key={k} className="px-2 py-1.5 text-center">{via(s.keys[k])}</td>)}</tr>))}
            {!d.setters.length ? <tr><td colSpan={5} className="px-2 py-3 text-muted">{L("ยังไม่มีใครตั้งค่าแบรนด์นี้ได้", "Nobody can set this brand yet", "暂无人可设置")}</td></tr> : null}</tbody></table></div> : null}
        <p className="text-[11.5px] text-muted inline-flex items-start gap-1.5"><ShieldCheck size={13} className="mt-0.5 shrink-0" />{L("ให้สิทธิ์เฉพาะแบรนด์: ผู้ใช้ & สิทธิ์ › แก้ผู้ใช้ › สิทธิ์รายแบรนด์ › ติ๊ก “ตั้งค่าคอม / ตั้งราคาหลัก / ราคาช่วงเวลา” ของแบรนด์นั้น — คนที่ได้สิทธิ์แบรนด์ A นำแถวของแบรนด์ B ไปใช้ไม่ได้", "Per-brand grants: Users & permissions › edit user › Brand access › tick “Set commission / List price / Period price” for that brand — someone allowed for brand A can't apply rows for brand B", "按品牌授权：用户与权限 › 编辑用户 › 品牌权限")}</p>
        {d?.can_edit ? <a href={d.edit_href} className="inline-flex items-center gap-1 text-brand text-[12.5px] hover:underline"><ExternalLink size={12} />{L("แก้สิทธิ์ที่ ผู้ใช้ & สิทธิ์", "Edit in Users & permissions", "在用户与权限中编辑")}</a> : null}
      </div>
    </Drawer>
  );
}

type PriceProv = { brand_id: string; brand: string | null; at: string; kind: string; actor_name: string | null; batch: { title: string | null; file_name: string | null } | null; sheet: { sheet_id: string; sheet_version: number | null; by_name: string | null; title: string | null } | null; ver: number };
export function PriceSourceBar({ brands }: { brands: { id: string; name: string }[] }) {
  const { L } = useI18n();
  const [items, setItems] = useState<PriceProv[] | null>(null), [open, setOpen] = useState(false), [pick, setPick] = useState("");
  useEffect(() => { void fetch("/api/admin/brand-settings?kind=price_provenance", { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (r.ok) setItems(j.items); else setItems([]); }).catch(() => setItems([])); }, []);
  const list = (items ?? []).filter((x) => !pick || x.brand_id === pick);
  return (
    <div className="card px-3 py-2 flex flex-wrap items-center gap-2" data-guide="price-provenance">
      <span className="text-[12px] font-semibold">{L("ที่มาของราคาล่าสุด", "Latest price source", "最新价格来源")}</span>
      <Select value={pick} onChange={(e) => setPick(e.target.value)} className="!h-8 w-auto text-[12px]"><option value="">{L("ทุกแบรนด์", "All brands", "全部品牌")}</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
      <button onClick={() => setOpen(true)} className="ml-auto h-8 px-2.5 rounded-lg border border-line text-[12px] inline-flex items-center gap-1 hover:bg-surface2"><UserCog size={13} />{L("แบรนด์นี้ใครตั้งราคาได้", "Who can set prices", "谁可设置价格")}</button>
      <div className="w-full flex flex-col gap-1">
        {items == null ? <Skeleton className="h-6" /> : null}
        {list.slice(0, pick ? 1 : 4).map((x) => <SourceBadge key={x.brand_id} s={{ sheet_id: x.sheet?.sheet_id ?? null, sheet_title: x.sheet?.title ? `${x.brand ?? ""} · ${x.sheet.title}` : `${x.brand ?? ""} · ${x.batch?.title ?? x.batch?.file_name ?? (x.kind === "list_price" ? L("ตั้งราคาหลักในระบบ", "list price set in system", "系统内设置标价") : L("ราคาช่วงเวลาในระบบ", "period price in system", "系统内时段价"))}`, sheet_version: x.sheet?.sheet_version ?? null, by: x.sheet?.by_name ?? x.actor_name, at: x.at, version: x.ver }} />)}
        {items && !list.length ? <span className="text-[11.5px] text-muted">{L("ยังไม่มีประวัติการตั้งราคา", "No price history yet", "暂无定价记录")}</span> : null}
      </div>
      {open ? <SettersDrawer brands={brands} initial={pick || null} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
