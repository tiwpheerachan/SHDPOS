"use client";

import { useEffect, useMemo, useState } from "react";
import { IntegrationNotice, useOwBranchLink } from "@/components/pos/integration-notice";
import { ClipboardList, Search, Plus, ArrowLeft, Send, CheckCircle2, XCircle, EyeOff, Eye } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { useToast } from "@/components/toast-host";
import {
  listCategories, listBrands, createCountSession, listCountSessions, saveCountSession, approveCountSession,
} from "@/lib/data/repo";
import type { Brand, Category, CountType, StockCountSession } from "@/lib/types";
import { Button, Input, Select, EmptyState, Badge, Modal, Field, Skeleton } from "@/components/ui";
import { PosPage } from "@/components/pos/page-shell";
import { StoreGrid, RowAction, type StoreCol } from "@/components/pos/transfers-grid";
import { can } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { CountLive } from "@/components/pos/count-live";

const ZONES = ["Display Area", "Stock Room", "Counter", "Vending", "All"];

export default function StockCountPage() {
  // โหมดจริง: รอบนับอยู่บนเซิร์ฟเวอร์ (หลายเครื่อง/หลายคน · นับซ้ำ · freeze · อนุมัติแยกคน) — 0072
  if (typeof window !== "undefined" && isLiveMode()) return <CountLive />;
  return <LocalCountPage />;
}

function LocalCountPage() {
  const owLink = useOwBranchLink(); // ผูกคลังกลาง = นับเพื่อตรวจได้ แต่ไม่ปรับยอดใน POS
  const { t, locale, pick } = useI18n();
  const toast = useToast();
  const { employee, branchId } = useSession();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  const [sessions, setSessions] = useState<StockCountSession[]>([]);
  const [active, setActive] = useState<StockCountSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [zone, setZone] = useState(ZONES[0]);
  const [type, setType] = useState<CountType>("opening");
  const [blind, setBlind] = useState(true);
  const [catId, setCatId] = useState("");
  const [brandId, setBrandId] = useState("");

  const typeLabel: Record<CountType, string> = {
    opening: L("นับเปิดระบบ (ตั้งยอดตั้งต้น)", "Opening count", "开业盘点"),
    full: L("นับทั้งหมด", "Full Count", "全盘"), cycle: L("นับหมุนเวียน", "Cycle Count", "循环盘点"),
    category: L("ตามหมวด", "Category", "按品类"), brand: L("ตามแบรนด์", "Brand", "按品牌"),
    random: L("สุ่มนับ", "Random", "随机"), serial: L("นับ Serial", "Serial", "序列号"),
  };
  const statusMeta: Record<StockCountSession["status"], { label: string; tone: "neutral" | "info" | "warn" | "ok" | "danger" }> = {
    counting: { label: L("กำลังนับ", "Counting", "盘点中"), tone: "info" },
    submitted: { label: L("รอตรวจ/อนุมัติ", "Submitted", "待审"), tone: "warn" },
    completed: { label: L("เสร็จ + ปรับแล้ว", "Completed", "已完成"), tone: "ok" },
    cancelled: { label: L("ยกเลิก", "Cancelled", "已取消"), tone: "neutral" },
  };

  async function reload() {
    if (!branchId) return;
    setLoading(true);
    const [s, c, b] = await Promise.all([listCountSessions(branchId), listCategories(), listBrands()]);
    setSessions(s); setCategories(c); setBrands(b); setLoading(false);
  }
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [branchId]);

  async function create() {
    if (!branchId || !employee) return;
    setBusy(true);
    try {
      const s = await createCountSession(branchId, employee.id, { zone, type, blind, categoryId: catId || undefined, brandId: brandId || undefined });
      setCreateOpen(false);
      await reload();
      setActive(s);
    } finally { setBusy(false); }
  }

  const canApprove = employee ? can(employee, "inventory.adjust") : false;

  function setCounted(pid: string, v: string) {
    if (!active) return;
    const counted = v === "" ? null : Number(v.replace(/[^\d]/g, ""));
    setActive({ ...active, lines: active.lines.map((l) => (l.product_id === pid ? { ...l, counted } : l)) });
  }

  const diffLines = useMemo(() => active?.lines.filter((l) => l.counted != null && l.counted !== l.expected) ?? [], [active]);
  const countedN = useMemo(() => active?.lines.filter((l) => l.counted != null).length ?? 0, [active]);

  async function submit() {
    if (!active) return;
    setBusy(true);
    try {
      const next = { ...active, status: "submitted" as const, submitted_at: new Date().toISOString() };
      await saveCountSession(next); setActive(next); await reload();
      toast.push({ tone: "ok", title: t.inventory.submitCount, body: `${next.count_no} · ${diffLines.length} ${L("รายการต่าง", "diffs", "差异")}` });
    } finally { setBusy(false); }
  }
  async function approve() {
    if (!active || !employee || !canApprove) return;
    setBusy(true);
    try {
      await approveCountSession(active, employee.id);
      const next = { ...active, status: "completed" as const, approved_by: employee.id };
      setActive(next); await reload();
      toast.push({ tone: "ok", title: statusMeta.completed.label, body: `${L("ปรับ", "adjusted", "调整")} ${diffLines.length} ${L("รายการ", "items", "项")}` });
    } catch (error) {
      toast.push({ tone: "danger", title: L("อนุมัติไม่สำเร็จ", "Approval failed", "批准失败"), body: error instanceof Error ? error.message : String(error) });
    } finally { setBusy(false); }
  }
  async function cancel() {
    if (!active) return;
    const next = { ...active, status: "cancelled" as const };
    await saveCountSession(next); setActive(null); await reload();
  }

  if (!employee) return null;
  if (!can(employee, "inventory.count")) return <div className="p-8 text-center text-sm text-muted">{L("ไม่มีสิทธิ์นับสต๊อก", "No permission", "无权限")}</div>;

  // ===== active session view =====
  if (active) {
    const s = active;
    const hideExpected = s.blind && s.status === "counting";
    const rows = q.trim() ? s.lines.filter((l) => l.sku.toLowerCase().includes(q.toLowerCase()) || l.name.toLowerCase().includes(q.toLowerCase())) : s.lines;
    type CL = StockCountSession["lines"][number];
    const diffOf = (l: CL) => (l.counted == null ? null : l.counted - l.expected);
    // Blind ระหว่างนับ: ไม่มีคอลัมน์ยอดระบบ/ผลต่าง (ทั้งบนจอ ตัวกรอง และไฟล์ — ปิดดาวน์โหลดด้วย)
    const sessCols: StoreCol<CL>[] = [
      { key: "sku", label: "SKU", w: 150, text: (l) => l.sku, render: (l) => <span className="font-mono text-[11px] text-muted">{l.sku}</span> },
      { key: "name", label: t.admin.products, w: 360, text: (l) => l.name },
      ...(!hideExpected ? [{ key: "expected", label: t.inventory.expected, w: 110, type: "number" as const, right: true, text: (l: CL) => String(l.expected), total: String(rows.reduce((a, l) => a + l.expected, 0)) }] : []),
      { key: "counted", label: t.inventory.counted, w: 130, type: "number", center: true, interactive: s.status === "counting", text: (l) => (l.counted == null ? "" : String(l.counted)), total: String(rows.reduce((a, l) => a + (l.counted ?? 0), 0)),
        render: (l) => s.status === "counting"
          ? <Input value={l.counted ?? ""} inputMode="numeric" onChange={(e) => setCounted(l.product_id, e.target.value)} className="!h-9 w-20 text-center tnum" />
          : <span className="text-xs tnum font-medium">{l.counted ?? "—"}</span> },
      ...(!hideExpected ? [{ key: "diff", label: t.inventory.difference, w: 110, type: "number" as const, right: true, text: (l: CL) => { const d = diffOf(l); return d == null ? "" : String(d); },
        render: (l: CL) => { const d = diffOf(l); return <span className={`font-semibold ${d == null ? "text-muted" : d === 0 ? "text-ok" : d < 0 ? "text-danger" : "text-warn"}`}>{d == null ? "—" : d > 0 ? `+${d}` : d}</span>; },
        total: String(rows.reduce((a, l) => a + (diffOf(l) ?? 0), 0)) }] : []),
    ];
    return (
      <PosPage
        title={<span className="font-mono">{s.count_no}</span>}
        icon={<button onClick={() => setActive(null)} className="p-1 rounded-lg hover:bg-surface2"><ArrowLeft size={18} /></button>}
        actions={
          <>
            <Badge tone={statusMeta[s.status].tone}>{statusMeta[s.status].label}</Badge>
            {s.blind ? <Badge tone="neutral">{hideExpected ? <><EyeOff size={11} /> Blind</> : <><Eye size={11} /> Blind</>}</Badge> : null}
            <span className="text-xs text-muted tnum">{countedN}/{s.lines.length}</span>
            <div className="relative w-full sm:w-52">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.common.search} className="pl-9 h-9" />
            </div>
            {s.status === "counting" ? <Button variant="primary" loading={busy} onClick={() => void submit()}><Send size={15} /> {t.inventory.submitCount}</Button> : null}
            {s.status === "submitted" && canApprove ? <Button variant="ok" loading={busy} disabled={owLink !== "unlinked"} title={owLink === "linked" ? L("สาขานี้ใช้สต๊อกจากคลังกลาง — ปรับยอดที่ OneWarehouse", "This branch uses central warehouse stock — adjust in OneWarehouse", "本门店使用中央仓库存 — 请在 OneWarehouse 调整") : undefined} onClick={() => void approve()}><CheckCircle2 size={15} /> {L("อนุมัติ & ปรับสต๊อก", "Approve & Adjust", "批准并调整")}</Button> : null}
            {s.status !== "completed" && s.status !== "cancelled" ? <Button variant="ghost" onClick={() => void cancel()}><XCircle size={15} /></Button> : null}
          </>
        }
      >
        <div className="w-full px-4 sm:px-6 py-4 space-y-3">
          <div className="text-xs text-muted">{typeLabel[s.type]} · {L("โซน", "Zone", "区域")} {s.zone} · {L("ต่าง", "Diff", "差异")} {hideExpected ? "—" : diffLines.length}</div>
          <StoreGrid<StockCountSession["lines"][number]>
            id={`pos-count-local-${hideExpected ? "blind" : "open"}`}
            rows={rows}
            rowKey={(l) => l.product_id}
            cols={sessCols}
            sortable={s.status !== "counting"}
            rowClass={(l) => (!hideExpected && l.counted != null && l.counted !== l.expected ? (l.counted < l.expected ? "bg-danger/[0.05]" : "bg-warn/[0.06]") : "")}
            exportName={hideExpected ? undefined : `count-${s.count_no}`}
            exportTitle={`${s.count_no} · ${statusMeta[s.status].label}`}
          />
        </div>
      </PosPage>
    );
  }

  // ===== session list view =====
  // Blind ที่ยังนับอยู่: ไม่บอกจำนวนรายการต่าง (ผลต่างเห็นได้หลังส่งตรวจ)
  const diffsOf = (s: StockCountSession) => (s.blind && s.status === "counting" ? null : s.lines.filter((l) => l.counted != null && l.counted !== l.expected).length);
  const listCols: StoreCol<StockCountSession>[] = [
    { key: "no", label: L("เลขรอบนับ", "Count No.", "盘点单号"), w: 150, text: (r) => r.count_no, render: (r) => <span className="font-mono text-[12px]">{r.count_no}{r.blind ? <EyeOff size={11} className="inline ml-1.5 text-muted" /> : null}</span> },
    { key: "type", label: L("ประเภท", "Type", "类型"), w: 200, text: (r) => `${typeLabel[r.type]}${r.blind ? " · Blind" : ""}` },
    { key: "zone", label: L("โซน", "Zone", "区域"), w: 130, text: (r) => r.zone },
    { key: "progress", label: L("ความคืบหน้า", "Progress", "进度"), w: 160, type: "number", text: (r) => String(r.lines.length ? Math.round((r.lines.filter((l) => l.counted != null).length / r.lines.length) * 100) : 0),
      render: (r) => { const done = r.lines.filter((l) => l.counted != null).length, v = r.lines.length ? Math.round((done / r.lines.length) * 100) : 0;
        return <span className="flex items-center gap-2"><span className="flex-1 h-1.5 rounded-full bg-surface2 overflow-hidden"><span className={`block h-full rounded-full ${v >= 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${v}%` }} /></span><span className="tnum text-[11.5px]">{done}/{r.lines.length}</span></span>; } },
    { key: "diffs", label: L("รายการต่าง", "Diff lines", "差异行"), w: 100, type: "number", center: true, text: (r) => String(diffsOf(r) ?? ""),
      render: (r) => { const d = diffsOf(r); return d == null ? <EyeOff size={12} className="inline text-muted" /> : d ? <span className="text-[11px] font-semibold text-warn bg-warn/12 rounded-full px-2 py-0.5">{d}</span> : <span className="text-muted/60">—</span>; } },
    { key: "status", label: t.common.status, w: 140, text: (r) => statusMeta[r.status].label, render: (r) => <Badge tone={statusMeta[r.status].tone}>{statusMeta[r.status].label}</Badge> },
    { key: "date", label: t.common.date, w: 140, type: "date", text: (r) => r.created_at.slice(0, 10), render: (r) => <span className="text-muted">{new Date(r.created_at).toLocaleDateString(locale === "th" ? "th-TH" : "en-US", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span> },
  ];
  return (
    <PosPage
      title={t.inventory.count}
      icon={<ClipboardList size={18} />}
      actions={<Button data-guide="pos-count-new" variant="primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> {L("สร้างรอบนับ", "New count", "新建盘点")}</Button>}
    >
      <IntegrationNotice kind="stock" />
      <div className="w-full px-4 sm:px-6 py-4">
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : sessions.length ? (
          <StoreGrid<StockCountSession>
            id="pos-count-local-sessions"
            rows={[...sessions].sort((a, b) => (Number(b.status === "counting" || b.status === "submitted") - Number(a.status === "counting" || a.status === "submitted")) || b.created_at.localeCompare(a.created_at))}
            rowKey={(r) => r.id}
            cols={listCols}
            onRowClick={(r) => setActive(r)}
            primary={{ label: L("ทำต่อ", "Action", "操作"), w: 120, render: (r) => <RowAction strong={r.status === "counting" || (r.status === "submitted" && canApprove)} onClick={() => setActive(r)}>{r.status === "counting" ? L("นับต่อ", "Count", "继续") : r.status === "submitted" ? (canApprove ? L("อนุมัติ", "Approve", "批准") : L("รออนุมัติ", "Awaiting", "待审")) : L("ดูผล", "View", "查看")}</RowAction> }}
            exportName="pos-stock-counts"
            exportTitle={L("รอบตรวจนับสต๊อก", "Stock counts", "盘点")}
          />
        ) : (
          <EmptyState icon={<ClipboardList size={26} />} title={L("ยังไม่มีรอบนับ", "No count sessions", "暂无盘点")} body={L("สร้างรอบนับเพื่อควบคุมสต๊อกภายใน (รองรับ Blind Count)", "Create a count session for internal control (Blind Count supported)", "创建盘点会话")} />
        )}
      </div>

      {/* create modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={L("สร้างรอบนับ", "New Count Session", "新建盘点")} size="md"
        footer={<><Button variant="ghost" onClick={() => setCreateOpen(false)}>{t.common.cancel}</Button><Button variant="primary" loading={busy} onClick={() => void create()}>{L("เริ่มนับ", "Start", "开始")}</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={L("โซน", "Zone", "区域")}><Select value={zone} onChange={(e) => setZone(e.target.value)}>{ZONES.map((z) => <option key={z}>{z}</option>)}</Select></Field>
            <Field label={L("ประเภท", "Type", "类型")}><Select value={type} onChange={(e) => setType(e.target.value as CountType)}>{(Object.keys(typeLabel) as CountType[]).map((k) => <option key={k} value={k}>{typeLabel[k]}</option>)}</Select></Field>
          </div>
          {type === "opening" ? (
            <div className="rounded-xl border border-brand/30 bg-brand/5 px-3 py-2.5 text-[12px] text-ink/80 leading-relaxed">
              {L("นับสต๊อกจริงหน้าร้าน ณ ตอนเริ่มใช้ระบบ — รวมสินค้าทุกตัว (แม้ยอดในระบบยังเป็น 0) · ยอดที่นับได้จะกลายเป็น “ยอดตั้งต้น” ของสาขาหลังอนุมัติ",
                "Count physical stock at go-live — includes every product (even 0 in system). Counted qty becomes the branch opening balance after approval.",
                "开业实盘：含所有商品，审批后作为门店初始库存")}
            </div>
          ) : null}
          {type === "category" ? (
            <Field label={L("หมวดหมู่", "Category", "品类")}><Select value={catId} onChange={(e) => setCatId(e.target.value)}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{pick({ th: c.name_th, en: c.name_en, zh: c.name_zh })}</option>)}</Select></Field>
          ) : null}
          {type === "brand" ? (
            <Field label={t.common.brand}><Select value={brandId} onChange={(e) => setBrandId(e.target.value)}><option value="">—</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          ) : null}
          <label className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 cursor-pointer">
            <input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} className="w-4 h-4 accent-[rgb(var(--c-brand))]" />
            <div>
              <p className="text-sm font-medium flex items-center gap-1.5"><EyeOff size={14} /> Blind Count</p>
              <p className="text-[11px] text-muted">{L("ซ่อนจำนวนในระบบระหว่างนับ กันนับตามตัวเลข", "Hide expected qty while counting", "盘点时隐藏系统数量")}</p>
            </div>
          </label>
        </div>
      </Modal>
    </PosPage>
  );
}
