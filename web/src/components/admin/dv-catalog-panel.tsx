"use client";
// =====================================================================
// Dataverse → แคตตาล็อก & แบรนด์: สภาพสินค้า (ปกติ/ตัวโชว์/ชำรุด/อะไหล่) · แบรนด์ + ที่มา (สร้างเอง / อัตโนมัติ) กรองได้
//   รายการที่ต้องแก้ต้นทาง (ส่งทีม Dataverse/JST) · สถานะ publish (กลุ่มสินค้า/หมวดหมู่) · ดึงใหม่ทั้งหมด
// =====================================================================
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Loader2, Tags, Boxes, AlertTriangle, CheckCircle2, Sparkles, Copy, Layers, Search } from "lucide-react";
import { Card } from "@/components/ui";
import { useToast } from "@/components/toast-host";
import { formatTHB, formatInt } from "@/lib/money";

type L3 = (th: string, en: string, zh: string) => string;
type Brand = { id: string; code: string; name: string; origin: "manual" | "dataverse_auto"; origin_note: string | null; dv: { id: string; source: string; note: string | null }[]; skus: number; normal: number; lark_lines: number; lark_amount: number };
type Data = {
  ready: boolean; total: number; logos: number; places: number;
  webhook: { configured: boolean; ready: boolean; last: { event_type: string; received_at: string; processed_at: string | null; result: string | null } | null; last24h: number; waiting: number; stuck: number } | null;
  conds: { cond: string; n: number; from_code: number; linked: number; grades: { g: string; n: number }[]; hints: { h: string; n: number }[] }[];
  brands: Brand[]; unmapped_brands: { dv: string; n: number }[];
  issues: { key: string; n: number; sample: (string | null)[] }[];
  runs: { id: string; kind: string; status: string; skus: number | null; request_id: string | null; error: string | null; started_at: string; finished_at: string | null; actor: string | null }[];
  publish: { merged_products: number; categories: number; multi_sku_products: number; with_category: number };
};

const COND_COLOR: Record<string, string> = { normal: "#10B981", display: "#7950D8", damaged: "#EF4444", spare: "#64748B", sample: "#F59E0B", unreviewed: "#CBD5E1" };

export function DvCatalogPanel({ L }: { L: L3 }) {
  const toast = useToast();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [origin, setOrigin] = useState<"all" | "manual" | "dataverse_auto">("all");
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    setErr("");
    try { const r = await fetch("/api/admin/dataverse/catalog", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const post = async (body: object, key: string, ok: string) => {
    setBusy(key);
    try { const r = await fetch("/api/admin/dataverse/catalog", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw Error(j.error); toast.push({ tone: "ok", title: ok }); await load(); }
    catch (e) { toast.push({ tone: "danger", title: L("ทำรายการไม่สำเร็จ", "Failed", "操作失败"), body: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(null); }
  };
  const condName = (c: string) => ({ normal: L("ของใหม่ (ปกติ)", "New (normal)", "全新（正常）"), display: L("ตัวโชว์", "Display unit", "展示机"), damaged: L("ชำรุด", "Damaged", "残次"),
    spare: L("อะไหล่", "Spare part", "配件"), sample: L("ตัวอย่าง", "Sample", "样品"), unreviewed: L("ยังไม่ตรวจ", "Unreviewed", "未核查") } as Record<string, string>)[c] ?? c;
  const brands = useMemo(() => (d?.brands ?? []).filter((b) => (origin === "all" || b.origin === origin) && (!q || `${b.name} ${b.code} ${b.dv.map((x) => x.id).join(" ")}`.toLowerCase().includes(q.toLowerCase()))), [d, origin, q]);

  if (err) return <Card className="p-4 text-sm text-danger">{err}</Card>;
  if (!d) return <div className="h-60 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div>;
  const last = d.runs[0];
  const autoN = d.brands.filter((b) => b.origin === "dataverse_auto").length;

  return (
    <div className="space-y-4">
      {/* ดึง + สถานะ */}
      <Card data-guide="sys-dvc-head" className="p-4 flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <p className="font-semibold text-[14px]">{L("แคตตาล็อกสินค้าจาก Dataverse", "Product catalog from Dataverse", "来自 Dataverse 的商品目录")}</p>
          <p className="text-[12px] text-muted">{L(`${formatInt(d.total)} SKU · ผูกด้วย sku_id (ไม่เปลี่ยน) · ดึงอัตโนมัติทุก 6 ชั่วโมง`, `${formatInt(d.total)} SKUs · keyed by sku_id (never changes) · auto-sync every 6 hours`, `${formatInt(d.total)} 个 SKU · 以 sku_id 关联（不变）· 每 6 小时自动同步`)}
            {last ? ` · ${L("ล่าสุด", "last", "最近")} ${new Date(last.finished_at ?? last.started_at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} ${last.status === "ok" ? "✓" : last.status === "error" ? "✗" : "…"}` : ""}</p>
          {last?.status === "error" ? <p className="text-[12px] text-danger mt-0.5">{last.error}</p> : null}
        </div>
        <button data-guide="sys-dvc-sync" disabled={!!busy || !d.ready} onClick={() => void post({ action: "sync" }, "sync", L("ดึงแคตตาล็อกใหม่แล้ว", "Catalog re-synced", "目录已重新同步"))}
          className="h-9 px-4 rounded-xl bg-ink text-surface text-[12.5px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50">
          {busy === "sync" ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}{L("ดึงใหม่ทั้งหมด", "Full re-sync", "全量重新同步")}</button>
      </Card>

      {/* webhook + โลโก้ + สาขา */}
      <Card data-guide="sys-dvc-webhook" className="p-4 text-[12.5px]">
        <p className="font-semibold text-[14px]">{L("อัปเดตทันทีเมื่อ Dataverse แก้ข้อมูล (Webhook)", "Instant updates from Dataverse (webhook)", "Dataverse 变更即时更新（Webhook）")}</p>
        <p className={`mt-1 ${d.webhook?.stuck ? "text-danger" : "text-muted"}`}>
          {!d.webhook?.ready ? L("ยังไม่เปิดใช้ — ต้องอัปเดตฐานข้อมูล (0182) ก่อน", "Not enabled — database update (0182) needed", "未启用 — 需先更新数据库（0182）")
            : !d.webhook.configured ? L("เครื่องนี้ยังไม่ได้ตั้ง DATAVERSE_WEBHOOK_SECRET — ระหว่างนี้ใช้รอบดึงทุก 6 ชั่วโมง", "DATAVERSE_WEBHOOK_SECRET is not set on this server — the 6-hour sync covers it meanwhile", "本服务器未设置 DATAVERSE_WEBHOOK_SECRET — 期间由每 6 小时同步覆盖")
            : !d.webhook.last ? L("พร้อมรับ ยังไม่มีข้อความเข้ามา", "Ready, nothing received yet", "已就绪，尚未收到消息")
            : L(`ล่าสุด ${d.webhook.last.event_type} · ${d.webhook.last.result ?? "รอดำเนินการ"} · 24 ชม. ${formatInt(d.webhook.last24h)} ข้อความ · รอทำ ${formatInt(d.webhook.waiting)}`, `Last ${d.webhook.last.event_type} · ${d.webhook.last.result ?? "pending"} · ${formatInt(d.webhook.last24h)} in 24h · ${formatInt(d.webhook.waiting)} waiting`, `最近 ${d.webhook.last.event_type} · ${d.webhook.last.result ?? "待处理"} · 24 小时 ${formatInt(d.webhook.last24h)} 条 · 待处理 ${formatInt(d.webhook.waiting)}`)}
        </p>
        {d.webhook?.ready ? <p className="mt-1 text-muted">{L(`แบรนด์ที่มีโลโก้ใน MDM ${formatInt(d.logos)} · สาขาใน MDM ${formatInt(d.places)}`, `${formatInt(d.logos)} brands with an MDM logo · ${formatInt(d.places)} MDM branches`, `MDM 有 Logo 的品牌 ${formatInt(d.logos)} · MDM 门店 ${formatInt(d.places)}`)}</p> : null}
      </Card>

      {/* สภาพสินค้า */}
      <Card data-guide="sys-dvc-condition" className="p-4">
        <p className="font-semibold text-[14px] flex items-center gap-1.5"><Boxes size={15} className="text-muted" />{L("สภาพสินค้า", "Unit condition", "商品状态")}</p>
        <p className="text-[12px] text-muted mb-3">{L("ใช้ค่าจาก MDM ตรง ๆ — ขายเป็นของใหม่ได้เฉพาะ “ปกติ” · “ยังไม่ตรวจ” ห้ามถือเป็นของใหม่ (หน้าขายติดป้ายรอตรวจ) · คำใบ้จากรหัสแสดงไว้ให้รู้เท่านั้น ทีม Dataverse ตรวจและแมปใน MDM ให้",
          "Uses MDM values as-is — only “normal” is sold as new · “unreviewed” is never treated as new (POS shows a pending badge) · hints from SKU codes are informational; Dataverse reviews and maps them in MDM",
          "直接使用 MDM 值 — 仅“正常”可作为全新销售 ·“未核查”不得视为全新（收银页显示待核查）· 编码提示仅供参考，由 Dataverse 在 MDM 中核查映射")}</p>
        <div className="h-3 rounded-full overflow-hidden flex mb-3">{d.conds.filter((c) => c.n).map((c) => <span key={c.cond} style={{ width: `${(c.n / d.total) * 100}%`, background: COND_COLOR[c.cond] }} title={`${condName(c.cond)} ${formatInt(c.n)}`} />)}</div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {d.conds.map((c) => (
            <div key={c.cond} className="rounded-xl border border-line px-3 py-2.5">
              <p className="text-[11.5px] text-muted flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: COND_COLOR[c.cond] }} />{condName(c.cond)}{c.from_code ? "*" : ""}</p>
              <p className="text-[19px] font-semibold tnum">{formatInt(c.n)}</p>
              <p className="text-[11px] text-muted leading-snug">
                {c.grades.length ? c.grades.map((g) => `${g.g.toUpperCase()} ${formatInt(g.n)}`).join(" · ") : null}
                {c.hints?.length ? <span className="block">{L("คำใบ้จากรหัส: ", "Code hints: ", "编码提示：")}{c.hints.map((h) => `${condName(h.h)} ${formatInt(h.n)}`).join(" · ")}</span> : null}
                {c.cond !== "normal" && c.n ? <span className="block">{L(`ผูกรุ่น ${formatInt(c.linked)} (${Math.round((c.linked / c.n) * 100)}%)`, `linked ${formatInt(c.linked)} (${Math.round((c.linked / c.n) * 100)}%)`, `已关联 ${formatInt(c.linked)}（${Math.round((c.linked / c.n) * 100)}%）`)}</span> : null}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* แบรนด์ */}
      <Card data-guide="sys-dvc-brands" className="overflow-hidden">
        <div className="p-4 pb-2 flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <p className="font-semibold text-[14px] flex items-center gap-1.5"><Tags size={15} className="text-muted" />{L("แบรนด์ & การจับคู่", "Brands & mapping", "品牌与映射")}</p>
            <p className="text-[12px] text-muted">{L(`สร้างอัตโนมัติจาก Dataverse ${autoN} แบรนด์ — ยังไม่ได้ตรวจ กรองออกได้ · กด “ยืนยัน” เมื่อตรวจแล้ว`, `${autoN} brands auto-created from Dataverse — unreviewed, filterable · press “Confirm” once checked`, `从 Dataverse 自动创建 ${autoN} 个品牌 — 未审核，可筛选 · 审核后点“确认”`)}</p>
          </div>
          <div className="inline-flex rounded-xl border border-line bg-surface2/70 p-0.5 text-[12px]">
            {([["all", L("ทั้งหมด", "All", "全部")], ["manual", L("สร้างเอง/ยืนยันแล้ว", "Manual / confirmed", "手动/已确认")], ["dataverse_auto", L("อัตโนมัติ", "Auto-created", "自动创建")]] as const).map(([v, lb]) => (
              <button key={v} onClick={() => setOrigin(v)} className={`h-8 px-3 rounded-[10px] ${origin === v ? "bg-surface shadow-sm font-semibold" : "text-muted hover:text-ink"}`}>{lb}</button>
            ))}
          </div>
          <label className="h-9 px-2.5 rounded-xl border border-line inline-flex items-center gap-1.5 text-[12.5px]"><Search size={13} className="text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาแบรนด์", "Search brand", "搜索品牌")} className="bg-transparent outline-none w-32" /></label>
        </div>
        <div className="overflow-auto max-h-[520px]">
          <table className="w-full text-[12.5px]">
            <thead className="bg-surface2 text-[11px] text-muted sticky top-0"><tr>
              <th className="text-left font-medium px-4 py-2">{L("แบรนด์", "Brand", "品牌")}</th><th className="text-left font-medium px-3 py-2">{L("ที่มา", "Origin", "来源")}</th>
              <th className="text-left font-medium px-3 py-2">{L("รหัสใน Dataverse", "Dataverse id", "Dataverse 编码")}</th><th className="text-right font-medium px-3 py-2">SKU</th>
              <th className="text-right font-medium px-3 py-2">{L("ของใหม่", "New", "全新")}</th><th className="text-right font-medium px-3 py-2">{L("ยอด Lark", "Lark sales", "Lark 销售")}</th><th className="px-3 py-2" />
            </tr></thead>
            <tbody className="divide-y divide-line/60">
              {brands.map((b) => (
                <tr key={b.id} className="hover:bg-surface2/50">
                  <td className="px-4 py-2 font-medium" translate="no">{b.name} <span className="text-[10.5px] text-muted font-mono">{b.code}</span></td>
                  <td className="px-3 py-2">{b.origin === "dataverse_auto"
                    ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-warn/12 text-warn inline-flex items-center gap-1" title={b.origin_note ?? ""}><Sparkles size={11} />{L("อัตโนมัติ · ยังไม่ตรวจ", "Auto · unreviewed", "自动 · 未审核")}</span>
                    : <span className="text-[11px] px-2 py-0.5 rounded-full bg-ok/10 text-ok inline-flex items-center gap-1" title={b.origin_note ?? ""}><CheckCircle2 size={11} />{L("สร้างเอง/ยืนยัน", "Manual/confirmed", "手动/已确认")}</span>}</td>
                  <td className="px-3 py-2 font-mono text-[11.5px]" translate="no">{b.dv.length ? b.dv.map((x) => <span key={x.id} title={x.note ?? ""} className={`mr-1.5 ${x.source === "manual" ? "text-brand" : ""}`}>{x.id}{x.source === "manual" ? "*" : ""}</span>) : <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2 text-right tnum">{formatInt(b.skus)}</td><td className="px-3 py-2 text-right tnum">{formatInt(b.normal)}</td>
                  <td className="px-3 py-2 text-right tnum">{b.lark_amount ? formatTHB(b.lark_amount, false) : "—"}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {b.origin === "dataverse_auto"
                      ? <button disabled={!!busy} onClick={() => void post({ action: "brand_origin", brand_id: b.id, origin: "manual" }, b.id, L(`ยืนยันแบรนด์ ${b.name} แล้ว`, `${b.name} confirmed`, `已确认 ${b.name}`))} className="h-7 px-2.5 rounded-lg border border-line text-[11.5px] hover:border-ok/50 hover:text-ok disabled:opacity-40">{L("ยืนยัน", "Confirm", "确认")}</button>
                      : b.origin_note?.startsWith("ยืนยันโดย") ? <button disabled={!!busy} onClick={() => void post({ action: "brand_origin", brand_id: b.id, origin: "dataverse_auto" }, b.id, L("คืนเป็นอัตโนมัติแล้ว", "Reverted to auto", "已恢复为自动"))} className="h-7 px-2.5 rounded-lg text-[11.5px] text-muted hover:text-ink">{L("ยกเลิกยืนยัน", "Undo", "撤销")}</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.unmapped_brands.length ? <p className="px-4 py-3 text-[11.5px] text-muted border-t border-line">{L("รหัสแบรนด์ที่ไม่ได้ผูก (ตั้งใจ): ", "Unmapped brand ids (intentional): ", "未映射品牌编码（有意）：")}{d.unmapped_brands.map((u) => `${u.dv} (${formatInt(u.n)})`).join(" · ")}{L(" — แบรนด์ยึดตาม MDM (sku_id) · “other” คือบริการ/ติดฟิล์ม/อื่น ๆ ไม่ใช่แบรนด์ · ไม่มีแบรนด์ = รอทีม Dataverse map ใน MDM", " — brands follow MDM (by sku_id) · “other” is services/film/misc, not a brand · no brand = awaiting Dataverse MDM mapping", " — 品牌以 MDM（sku_id）为准 · “other” 为服务/贴膜等，非品牌 · 无品牌 = 待 Dataverse 在 MDM 映射")}</p> : null}
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* ต้องแก้ต้นทาง */}
        <Card data-guide="sys-dvc-fix" className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><AlertTriangle size={15} className="text-warn" />{L("ต้องแก้ที่ต้นทาง (Dataverse / JST)", "Fix at source (Dataverse / JST)", "需在源头修正（Dataverse / JST）")}</p>
          <p className="text-[12px] text-muted mb-3">{L("คัดลอกรายการส่งทีมที่ดูแลได้เลย", "Copy and send to the owning team", "复制后发送给负责团队")}</p>
          <div className="space-y-2">
            {d.issues.map((i) => {
              const label = ({
                no_brand: [L("SKU ไม่มีแบรนด์", "SKUs without brand", "无品牌 SKU"), L("ทีม Dataverse ต้อง map แบรนด์ใน MDM แล้ว release", "Dataverse must map brand in MDM and release", "需 Dataverse 在 MDM 映射品牌并发布")],
                unreviewed: [L("ยังแยกสภาพไม่ได้", "Condition still unknown", "状态仍未知"), L("รหัสไม่บอกว่าเป็นตัวโชว์/ชำรุด/อะไหล่ — รอทีมตรวจ", "Code doesn't say display/damaged/spare — awaiting review", "编码无法判断 — 待审核")],
                display_unlinked: [L("ตัวโชว์/ชำรุดที่หารุ่นของใหม่ไม่เจอ", "Display/damaged without matching new unit", "找不到对应全新品的展示/残次"), L("ชื่อรหัสไม่ตรงกับ SKU ของใหม่ — จะดีขึ้นเมื่อมีการจัดกลุ่มสินค้า", "Code doesn't match the new SKU — improves once products are grouped", "编码与全新 SKU 不一致 — 分组后会改善")],
                no_unit: [L("ไม่มีหน่วยนับ", "No unit", "无单位"), L("แก้ใน JST", "Fix in JST", "在 JST 修正")],
                serial_null: [L("“จัดการ SN” = ไม่ทราบ", "“Serial tracking” = unknown", "“SN 管理” = 未知"), L("ค่าว่าง = ไม่ทราบ (ไม่ใช่ไม่ต้องสแกน) — รอ OneWarehouse ขึ้น prod · ระหว่างนี้ใช้นโยบาย SN จากคลังกลางตอนนำเข้าสินค้า", "Empty = unknown (not “no scan”) — awaiting OneWarehouse prod · meanwhile SN policy comes from the central warehouse at import", "空 = 未知（非无需扫码）— 等待 OneWarehouse 上线 · 期间按导入时中央仓库的 SN 策略")],
              } as Record<string, [string, string]>)[i.key] ?? [i.key, ""];
              return (
                <div key={i.key} className="rounded-xl border border-line px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex-1 min-w-0"><span className="block text-[12.5px] font-medium">{label[0]}</span><span className="block text-[11px] text-muted">{label[1]}</span></span>
                    <span className="tnum font-semibold">{formatInt(i.n)}</span>
                    {i.sample.length ? <button title={L("คัดลอกรายการ", "Copy list", "复制清单")} onClick={() => { void navigator.clipboard.writeText(i.sample.filter(Boolean).join("\n")); toast.push({ tone: "ok", title: L("คัดลอกแล้ว", "Copied", "已复制") }); }} className="h-7 w-7 grid place-items-center rounded-lg border border-line hover:border-ink/40"><Copy size={12} /></button> : null}
                  </div>
                  {i.sample.length ? <p className="mt-1.5 text-[11px] text-muted font-mono truncate" translate="no">{i.sample.filter(Boolean).slice(0, 4).join(" · ")}{i.n > 4 ? " …" : ""}</p> : null}
                </div>
              );
            })}
          </div>
        </Card>

        {/* สถานะ publish */}
        <Card data-guide="sys-dvc-publish" className="p-4">
          <p className="font-semibold text-[14px] flex items-center gap-1.5"><Layers size={15} className="text-muted" />{L("รอ Dataverse publish (กลุ่มสินค้า · หมวดหมู่)", "Awaiting Dataverse publish (groups · categories)", "等待 Dataverse 发布（分组 · 分类）")}</p>
          <p className="text-[12px] text-muted mb-3">{L("เมื่อทีม Dataverse แจ้งว่า publish ครั้งแรกเสร็จ → กด “ดึงใหม่ทั้งหมด” 1 ครั้ง", "When Dataverse announces the first publish → press “Full re-sync” once", "Dataverse 通知首次发布后 → 点一次“全量重新同步”")}</p>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              [L("สินค้าที่รวมกลุ่มแล้ว (merged)", "Merged products", "已合并商品"), d.publish.merged_products],
              [L("สินค้าที่มีหลาย SKU", "Products with several SKUs", "多 SKU 商品"), d.publish.multi_sku_products],
              [L("หมวดหมู่ (shd_master)", "Categories (shd_master)", "分类（shd_master）"), d.publish.categories],
              [L("SKU ที่มีหมวดหมู่", "SKUs with a category", "有分类的 SKU"), d.publish.with_category],
            ].map(([lb, n]) => (
              <div key={String(lb)} className="rounded-xl border border-line px-3 py-2.5">
                <p className="text-[11.5px] text-muted">{lb}</p>
                <p className="text-[19px] font-semibold tnum">{formatInt(Number(n))}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] text-muted">{d.publish.categories > 1 || d.publish.merged_products > 0
            ? L("มีข้อมูล publish แล้ว — ดึงใหม่ทั้งหมดถ้ายังไม่ได้ทำ", "Publish data present — run a full re-sync if not done", "已有发布数据 — 如未同步请全量重新同步")
            : L("ยังไม่ publish: หมวดหมู่มีแค่ “Unmapped” และยังเป็น 1 สินค้า = 1 SKU", "Not published yet: only “Unmapped” category, still 1 product = 1 SKU", "尚未发布：仅“Unmapped”分类，仍为 1 商品 = 1 SKU")}</p>
          {d.runs.length ? (
            <div className="mt-3 text-[11.5px] space-y-1">{d.runs.slice(0, 5).map((r) => (
              <p key={r.id} className="flex justify-between gap-2"><span className="text-muted">{new Date(r.started_at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {r.kind === "auto" ? L("อัตโนมัติ", "auto", "自动") : L("กดเอง", "manual", "手动")}</span>
                <span className={r.status === "error" ? "text-danger" : ""}>{r.status === "ok" ? `${formatInt(r.skus ?? 0)} SKU` : r.status}</span></p>
            ))}</div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
