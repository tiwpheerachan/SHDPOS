"use client";
// =====================================================================
// รายละเอียดสินค้า 1 SKU (แคตตาล็อกเต็ม): แกลเลอรีรูป (ทุกแหล่ง · ดูเต็มจอ) · ราคา (POS / อ้างอิง Dataverse / ขายจริงเฉลี่ย)
//   ยอดขายรายเดือน 12 เดือน · สาขาที่ขาย 90 วัน · คุณภาพราคา · สต๊อกรายสาขา · รุ่นเดียวกัน (ของใหม่ ↔ ตัวโชว์/ชำรุด) · รหัสอ้างอิง
//   ปุ่มจัดการ (สินค้าที่อยู่ใน POS): แก้ราคาหลัก · ราคาช่วงเวลา · ตรวจ/เปิดขาย · ประวัติราคา · ยังไม่อยู่ใน POS → ไปนำเข้าจากคลังกลาง
// =====================================================================
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Loader2, Images, Tag, Pencil, ShieldCheck, History, Store, Boxes, Layers, Info, Download, ScanLine, ExternalLink } from "lucide-react";
import { Drawer } from "@/components/ui";
import { SkuImage } from "@/components/sku-image";
import { ImageLightbox } from "@/components/image-lightbox";
import { useI18n } from "@/lib/i18n/provider";
import { formatTHB, formatInt, formatCompact } from "@/lib/money";
import { pqLabel } from "@/components/admin/lark-bill-drawer";

type L3 = (th: string, en: string, zh: string) => string;
type Detail = {
  dv: Record<string, unknown> | null; dv_product: Record<string, unknown> | null; pos: Record<string, unknown> | null; stats: Record<string, number | string | null> | null;
  monthly: [string, number, number][]; by_branch: [string | null, string | null, number, number][]; price_quality: Record<string, number>;
  stock: [string, number, number][]; related: { sku_id: string; sku_code: string; cond: string; grade: string | null; hint: string | null }[]; show_cost: boolean;
};
export type PosPrice = { current_price: number; price: number; rule_id?: string | null; rule_name: string | null; rule_ends_at: string | null; branch_rules: number } | null;

export const condName = (L: L3, c: string | null | undefined, g?: string | null) => {
  const gr = g ? ` ${g.toUpperCase()}` : "";
  return ({ normal: L("ของใหม่", "New", "全新"), display: L(`ตัวโชว์${gr}`, `Display${gr}`, `展示机${gr}`), damaged: L("ชำรุด", "Damaged", "残次"), spare: L("อะไหล่", "Spare part", "配件"),
    sample: L("ตัวอย่าง", "Sample", "样品"), unreviewed: L("ยังไม่ตรวจสภาพ", "Unreviewed", "未核查") } as Record<string, string>)[c ?? ""] ?? (c ?? "—");
};
export const condTone = (c: string | null | undefined) => c === "normal" ? "bg-ok/10 text-ok" : c === "display" ? "bg-[#7950D8]/12 text-[#7950D8]" : c === "damaged" ? "bg-danger/10 text-danger" : c === "spare" ? "bg-ink/10 text-ink" : "bg-warn/12 text-warn";

export function CatalogDetailDrawer({ itemKey, sku, title, branchName, posPrice, perms, onClose, onOpen, onListPrice, onRule, onReview, onHistory }: {
  itemKey: string; sku: string; title: string; branchName: (id: string) => string; posPrice: PosPrice;
  perms: { list: boolean; period: boolean; review: boolean }; onClose: () => void; onOpen: (key: string, sku: string, title: string) => void;
  onListPrice?: () => void; onRule?: () => void; onReview?: () => void; onHistory?: () => void;
}) {
  const { L, locale } = useI18n();
  const [d, setD] = useState<Detail | null>(null), [err, setErr] = useState("");
  const [imgs, setImgs] = useState<{ url: string; source: string }[] | null>(null);
  const [box, setBox] = useState<number | null>(null);
  useEffect(() => {
    setD(null); setErr(""); setImgs(null);
    void fetch(`/api/admin/catalog?key=${encodeURIComponent(itemKey)}`, { cache: "no-store" }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(j.error); setD(j); }).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
    // รูปทุกแหล่ง (ลิงก์ชั่วคราว ~15 นาที — ไม่เก็บ)
    void fetch("/api/img/sku", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ skus: [sku] }) })
      .then((r) => (r.ok ? r.json() : {})).then((j: Record<string, { url: string; source: string }[]>) => setImgs(j[sku.trim().toUpperCase()] ?? [])).catch(() => setImgs([]));
  }, [itemKey, sku]);
  const pos = d?.pos as (Record<string, unknown> & { id: string; price: number; is_active: boolean; image_url: string | null; cost: number | null; track_serial: boolean }) | null;
  const dv = d?.dv as (Record<string, unknown> & { cond: string; cond_grade: string | null; cond_hint: string | null; cond_hint_grade: string | null; serial_tracking: boolean | null; sku_code: string; jst_sku_id: string | null; variant_id: string | null; product_id: string | null; brand_dv: string | null }) | null;
  const st = d?.stats;
  const gallery = [...(pos?.image_url ? [{ url: pos.image_url as string, source: "pos" }] : []), ...(imgs ?? [])];
  const srcName = (s: string) => ({ pos: L("อัปโหลดใน POS", "Uploaded in POS", "POS 上传"), jst: "JST", feishu: "Feishu", shopee: "Shopee", tiktok_shop: "TikTok Shop", lazada: "Lazada" } as Record<string, string>)[s] ?? s;
  const ref = Number(st?.ref_price) || 0, avg = Number(st?.avg_price_90d) || 0, posP = Number(posPrice?.current_price ?? pos?.price) || 0;
  const mLabel = (m: string) => new Date(`${m}-15T00:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : locale === "zh" ? "zh-CN" : "en-GB", { month: "short", year: "2-digit" });
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid rgb(var(--c-line))", background: "rgb(var(--c-surface))", fontSize: 12 } };
  const totalPq = Object.values(d?.price_quality ?? {}).reduce((s, n) => s + n, 0);

  return (
    <Drawer open onClose={onClose} width="xl" title={<span translate="no">{title}</span>} subtitle={<span className="font-mono" translate="no">{sku}</span>}>
      <div className="p-5 space-y-5">
        {err ? <p className="text-sm text-danger">{err}</p> : null}
        {/* แกลเลอรี + ข้อมูลหลัก */}
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5">
          <div>
            <button onClick={() => gallery.length && setBox(0)} className="relative w-full aspect-square rounded-2xl border border-line overflow-hidden bg-white group" disabled={!gallery.length}>
              {imgs === null ? <div className="absolute inset-0 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div>
                : gallery.length ? (<>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={gallery[0].url} alt={title} className="w-full h-full object-contain p-2 transition-transform group-hover:scale-[1.03]" />
                  <span className="absolute bottom-2 right-2 text-[10.5px] px-2 py-1 rounded-full bg-black/60 text-white inline-flex items-center gap-1"><Images size={12} />{gallery.length} · {L("ดูเต็มจอ", "full view", "全屏")}</span>
                </>) : <SkuImage iconSize={40} className="w-full h-full" />}
            </button>
            {gallery.length > 1 ? (
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {gallery.slice(0, 10).map((g, k) => (
                  <button key={k} onClick={() => setBox(k)} className="aspect-square rounded-lg overflow-hidden border border-line bg-white hover:border-brand" title={srcName(g.source)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            ) : null}
            {gallery.length ? <p className="mt-1.5 text-[10.5px] text-muted">{L("แหล่งรูป: ", "Sources: ", "来源：")}{[...new Set(gallery.map((g) => srcName(g.source)))].join(" · ")}</p> : imgs ? <p className="mt-1.5 text-[11px] text-muted">{L("ยังไม่มีรูปในทุกแหล่ง", "No images in any source", "所有来源均无图片")}</p> : null}
          </div>

          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap gap-1.5">
              {dv ? <span className={`text-[11px] px-2 py-0.5 rounded-full ${condTone(dv.cond)}`}>{condName(L, dv.cond, dv.cond_grade)}</span> : null}
              {dv?.cond_hint ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface2 text-muted" title={L("อ่านจากรหัสสินค้า — ยังไม่ยืนยันใน MDM", "From SKU code — not confirmed in MDM", "由编码判断 — 未在 MDM 确认")}>{L("คำใบ้: ", "hint: ", "提示：")}{condName(L, dv.cond_hint, dv.cond_hint_grade)}</span> : null}
              {pos ? <span className={`text-[11px] px-2 py-0.5 rounded-full ${pos.is_active ? "bg-ok/10 text-ok" : "bg-surface2 text-muted"}`}>{pos.is_active ? L("เปิดขายใน POS", "On sale in POS", "POS 在售") : L("อยู่ใน POS · ปิดขาย/รอตรวจ", "In POS · off / pending", "POS · 未上架")}</span>
                : <span className="text-[11px] px-2 py-0.5 rounded-full bg-warn/12 text-warn">{L("ยังไม่นำเข้า POS", "Not in POS yet", "尚未导入 POS")}</span>}
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface2 text-muted inline-flex items-center gap-1"><ScanLine size={11} />SN: {pos ? (pos.track_serial ? L("ต้องสแกน", "required", "需扫码") : L("ไม่ต้อง", "not required", "不需要")) : dv?.serial_tracking == null ? L("ไม่ทราบ", "unknown", "未知") : dv.serial_tracking ? L("ต้องสแกน", "required", "需扫码") : L("ไม่ต้อง", "not required", "不需要")}</span>
            </div>

            {/* ราคา */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <PriceTile label={L("ราคาขาย POS", "POS price", "POS 售价")} value={posP ? formatTHB(posP, false) : pos ? L("ยังไม่ตั้ง", "Not set", "未设置") : "—"} warn={!!pos && !posP}
                sub={posPrice?.rule_name ? L(`ราคาช่วงเวลา: ${posPrice.rule_name}`, `Period: ${posPrice.rule_name}`, `时段价：${posPrice.rule_name}`) : posPrice?.branch_rules ? L(`+ ราคาเฉพาะสาขา ${posPrice.branch_rules} กฎ`, `+ ${posPrice.branch_rules} branch rules`, `+ ${posPrice.branch_rules} 条门店规则`) : undefined} />
              <PriceTile label={L("ราคาอ้างอิง (Dataverse)", "Reference (Dataverse)", "参考价 (Dataverse)")} value={ref ? formatTHB(ref, false) : "—"} sub={st?.ref_price_at ? L(`ณ ${st.ref_price_at}`, `as of ${st.ref_price_at}`, `截至 ${st.ref_price_at}`) : L("ค่าประมาณจากข้อมูลขาย", "estimated from sales", "根据销售估算")} />
              <PriceTile label={L("ขายจริงเฉลี่ย 90 วัน", "Avg sold (90d)", "90 天实售均价")} value={avg ? formatTHB(avg, false) : "—"} sub={avg && ref ? L(`${(((avg - ref) / ref) * 100).toFixed(1)}% เทียบราคาอ้างอิง`, `${(((avg - ref) / ref) * 100).toFixed(1)}% vs reference`, `较参考价 ${(((avg - ref) / ref) * 100).toFixed(1)}%`) : undefined} />
              {d?.show_cost ? <PriceTile label={L("ต้นทุน", "Cost", "成本")} value={pos?.cost != null ? formatTHB(Number(pos.cost), false) : "—"} sub={pos?.cost != null && posP ? `GP ${(((posP / 1.07 - Number(pos.cost)) / (posP / 1.07)) * 100).toFixed(1)}%` : undefined} /> : null}
            </div>

            {/* ยอดขาย */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <PriceTile label={L("ขาย 90 วัน", "Sold 90d", "90 天销量")} value={`${formatInt(Number(st?.units_90d) || 0)} ${L("ชิ้น", "pcs", "件")}`} sub={formatTHB(Number(st?.revenue_90d) || 0, false)} />
              <PriceTile label={L("บิล 90 วัน", "Bills 90d", "90 天单数")} value={formatInt(Number(st?.bills_90d) || 0)} sub={L(`${formatInt(Number(st?.branches_90d) || 0)} สาขา`, `${formatInt(Number(st?.branches_90d) || 0)} branches`, `${formatInt(Number(st?.branches_90d) || 0)} 家门店`)} />
              <PriceTile label={L("ขายทั้งหมด", "All-time", "累计")} value={`${formatInt(Number(st?.units_all) || 0)} ${L("ชิ้น", "pcs", "件")}`} sub={formatTHB(Number(st?.revenue_all) || 0, false)} />
              <PriceTile label={L("ขายล่าสุด", "Last sold", "最近售出")} value={st?.last_sold ? new Date(`${st.last_sold}T12:00:00+07:00`).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "2-digit" }) : "—"} />
            </div>

            {/* ปุ่มจัดการ */}
            <div className="flex flex-wrap gap-1.5">
              {pos ? <>
                {perms.list && onListPrice ? <Act onClick={onListPrice} icon={<Pencil size={13} />}>{L("แก้ราคาหลัก", "Edit list price", "修改标价")}</Act> : null}
                {perms.period && onRule ? <Act onClick={onRule} icon={<Tag size={13} />}>{L("ตั้งราคาช่วงเวลา", "Period price", "时段价")}</Act> : null}
                {perms.review && onReview ? <Act onClick={onReview} icon={<ShieldCheck size={13} />}>{pos.is_active ? L("ตรวจข้อมูลสินค้า", "Review product", "审核商品") : L("ตรวจ & เปิดขาย", "Review & activate", "审核并上架")}</Act> : null}
                {onHistory ? <Act onClick={onHistory} icon={<History size={13} />}>{L("ประวัติราคา", "Price history", "价格历史")}</Act> : null}
              </> : <Link href={`/admin/catalog-sync?q=${encodeURIComponent(dv?.jst_sku_id ?? sku)}`} className="h-8 px-3 rounded-lg bg-ink text-surface text-[12px] inline-flex items-center gap-1.5"><Download size={13} />{L("นำเข้าจากคลังกลาง", "Import from central warehouse", "从中央仓库导入")}</Link>}
            </div>
            {!perms.list && !perms.period && !perms.review && pos ? <p className="text-[11px] text-muted">{L("เปิด “โหมดแก้ไข” มุมขวาบนของหน้าเพื่อแก้ราคา/ตรวจสินค้า", "Turn on “Edit mode” (top right) to edit prices / review", "开启右上角“编辑模式”以修改价格/审核")}</p> : null}
          </div>
        </div>

        {!d && !err ? <div className="h-32 grid place-items-center text-muted"><Loader2 className="animate-spin" /></div> : null}
        {d ? <>
          {/* ยอดรายเดือน */}
          <section className="rounded-2xl border border-line p-4">
            <p className="text-[13px] font-semibold mb-2">{L("ยอดขายรายเดือน (12 เดือน)", "Monthly sales (12 months)", "月度销售（12 个月）")}</p>
            {d.monthly.length ? (
              <div className="h-[180px]">
                <ResponsiveContainer>
                  <BarChart data={d.monthly.map(([m, u, a]) => ({ m: mLabel(m), u: Number(u), a: Number(a) }))} margin={{ left: 0, right: 6, top: 4 }}>
                    <CartesianGrid vertical={false} stroke="rgb(var(--c-line))" strokeDasharray="3 3" />
                    <XAxis dataKey="m" tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} />
                    <YAxis tick={{ fontSize: 10.5, fill: "rgb(var(--c-muted))" }} tickFormatter={(n: number) => formatCompact(n)} width={48} />
                    <Tooltip {...tip} formatter={(v: number, n: string) => (n === "a" ? [formatTHB(v, false), L("ยอดขาย", "Sales", "销售额")] : [formatInt(v), L("ชิ้น", "Units", "件")])} />
                    <Bar dataKey="a" fill="rgb(var(--c-brand))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="text-sm text-muted py-4 text-center">{L("ยังไม่มียอดขายในระบบเดิม (Lark) ใน 12 เดือน", "No legacy (Lark) sales in 12 months", "12 个月内无旧系统销售")}</p>}
            {totalPq ? <div className="mt-2 flex flex-wrap gap-1.5">{Object.entries(d.price_quality).sort((a, b) => b[1] - a[1]).map(([q, n]) => <span key={q} className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-surface2 text-muted">{pqLabel(q)} {Math.round((n / totalPq) * 100)}%</span>)}</div> : null}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><Store size={14} className="text-muted" />{L("ขายที่สาขาไหน (90 วัน)", "Where it sold (90d)", "在哪些门店售出（90 天）")}</p>
              {d.by_branch.length ? <div className="space-y-1.5">{d.by_branch.map(([bid, place, u, a], k) => {
                const max = Number(d.by_branch[0][3]) || 1;
                return (<div key={k}><div className="flex justify-between text-[12px]"><span className="truncate mr-2" translate="no">{bid ? branchName(bid) : place ?? "—"}</span><span className="tnum shrink-0"><span className="text-muted mr-2">{formatInt(Number(u))} {L("ชิ้น", "pcs", "件")}</span>{formatTHB(Number(a), false)}</span></div>
                  <div className="h-1.5 rounded-full bg-surface2 overflow-hidden mt-0.5"><div className="h-full rounded-full bg-brand/70" style={{ width: `${(Number(a) / max) * 100}%` }} /></div></div>);
              })}</div> : <p className="text-sm text-muted py-3 text-center">—</p>}
            </section>
            <section className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><Boxes size={14} className="text-muted" />{L("สต๊อกใน POS รายสาขา", "POS stock by branch", "POS 各门店库存")}</p>
              {d.stock.length ? <table className="w-full text-[12px]"><tbody className="divide-y divide-line/60">{d.stock.map(([bid, oh, rs]) => (
                <tr key={bid}><td className="py-1.5" translate="no">{branchName(bid)}</td><td className="py-1.5 text-right tnum font-medium">{formatInt(Number(oh))}</td><td className="py-1.5 text-right tnum text-muted text-[11px]">{Number(rs) ? L(`จอง ${formatInt(Number(rs))}`, `res. ${formatInt(Number(rs))}`, `预留 ${formatInt(Number(rs))}`) : ""}</td></tr>
              ))}</tbody></table> : <p className="text-sm text-muted py-3 text-center">{pos ? L("ยังไม่มีสต๊อกในสาขาใด", "No stock in any branch", "各门店均无库存") : L("ยังไม่อยู่ใน POS", "Not in POS", "尚未导入 POS")}</p>}
            </section>
          </div>

          {d.related.length ? (
            <section className="rounded-2xl border border-line p-4">
              <p className="text-[13px] font-semibold mb-2 flex items-center gap-1.5"><Layers size={14} className="text-muted" />{L("รุ่นเดียวกัน (ของใหม่ / ตัวโชว์ / ชำรุด)", "Same model (new / display / damaged)", "同型号（全新/展示/残次）")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {d.related.map((r) => (
                  <button key={r.sku_id} onClick={() => onOpen(r.sku_id, r.sku_code, r.sku_code)} className="flex items-center gap-2 rounded-xl border border-line px-2 py-1.5 hover:border-brand/40 text-left">
                    <span className="w-9 h-9 rounded-lg overflow-hidden border border-line shrink-0"><SkuImage sku={r.sku_code} iconSize={13} className="w-full h-full" /></span>
                    <span className="min-w-0 flex-1 text-[11.5px] truncate" translate="no">{r.sku_code}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ${condTone(r.cond === "unreviewed" && r.hint ? r.hint : r.cond)}`}>{condName(L, r.cond === "unreviewed" && r.hint ? r.hint : r.cond, r.grade)}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <section className="rounded-2xl bg-surface2/60 p-3 text-[11.5px] text-muted grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
            <p className="flex items-center gap-1.5 sm:col-span-2 font-medium text-ink"><Info size={13} />{L("รหัสอ้างอิง", "Reference ids", "参考编码")}</p>
            <p>sku_id: <span className="font-mono" translate="no">{(dv?.sku_id as string) ?? "—"}</span></p>
            <p>JST: <span className="font-mono" translate="no">{dv?.jst_sku_id ?? "—"}</span></p>
            <p>product_id: <span className="font-mono" translate="no">{dv?.product_id ?? "—"}</span></p>
            <p>variant_id: <span className="font-mono" translate="no">{dv?.variant_id ?? "—"}</span></p>
            <p>{L("แบรนด์ใน MDM", "MDM brand", "MDM 品牌")}: <span translate="no">{dv?.brand_dv ?? "—"}</span></p>
            {pos ? <p>POS id: <span className="font-mono" translate="no">{pos.id}</span></p> : null}
            {dv ? <a href={`/admin/dataverse?tab=catalog`} className="text-brand inline-flex items-center gap-1 sm:col-span-2">{L("ดูแคตตาล็อก Dataverse", "Open Dataverse catalog", "查看 Dataverse 目录")}<ExternalLink size={11} /></a> : null}
          </section>
        </> : null}
      </div>
      {box != null && gallery.length ? <ImageLightbox images={gallery.map((g) => ({ url: g.url, caption: srcName(g.source) }))} start={box} title={title} onClose={() => setBox(null)} /> : null}
    </Drawer>
  );
}

function PriceTile({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className={`rounded-xl border px-3 py-2 ${warn ? "border-warn/40 bg-warn/[0.05]" : "border-line"}`}>
      <p className="text-[10.5px] text-muted leading-tight">{label}</p>
      <p className="text-[15px] font-semibold tnum mt-0.5">{value}</p>
      {sub ? <p className="text-[10.5px] text-muted leading-snug">{sub}</p> : null}
    </div>
  );
}
function Act({ children, icon, onClick }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} className="h-8 px-3 rounded-lg border border-line text-[12px] inline-flex items-center gap-1.5 hover:border-brand/50 hover:text-brand">{icon}{children}</button>;
}
