"use client";
// แบนเนอร์ "สินค้าในใบโอนที่ยังไม่มีใน POS" (0169) — ใช้ทั้งหน้าร้าน (โอนสินค้า) และหลังบ้าน (ใบโอน)
//   ใบโอนจากคลังกลางเข้ามา แต่บาง SKU ยังไม่อยู่ในแคตตาล็อก POS → เตือนทันที + ปุ่ม "เพิ่มเข้า POS"
//   ระบบดึงชื่อ/บาร์โค้ด/การติดตาม SN จากคลังกลาง (ไม่ต้องพิมพ์เอง) แล้วผูกเข้าใบให้รับของได้เลย
//   สินค้าที่เพิ่มยังปิดขายอยู่ จนกว่าผู้ดูแลสินค้าจะตั้งราคาและเปิดขาย (ระบบส่งงานแจ้งให้แล้ว)
import { useState } from "react";
import { PackagePlus, Loader2, CheckCircle2, ScanLine, Info } from "lucide-react";
import type { Transfer } from "@/lib/types";
import { owAddMissingProduct } from "@/lib/onewarehouse";
import { useToast } from "@/components/toast-host";
import { useL } from "@/lib/i18n/provider";

export function MissingProductsBanner({ transfer, canAdd, incoming, onUpdated }: { transfer: Transfer; canAdd: boolean; incoming: boolean; onUpdated: (t: Transfer) => void | Promise<void> }) {
  const L = useL();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const missing = transfer.missing_items ?? [];
  if (!missing.length && !added.length) return null;

  async function add(skus: string[]) {
    let cur = transfer;
    for (const sku of skus) {
      setBusy(sku);
      try {
        const r = await owAddMissingProduct(cur, sku);
        cur = r.transfer;
        setAdded((a) => [...a, sku]);
        const hints = [
          r.product && r.product.brand_matched === false ? L("ยังไม่รู้แบรนด์", "brand not matched", "未匹配品牌") : "",
          r.product && r.product.category_matched === false ? L("ยังไม่รู้หมวด", "category not matched", "未匹配类别") : "",
          r.product?.barcode_note ?? "",
        ].filter(Boolean).join(" · ");
        toast.push({ tone: "ok", title: L(`เพิ่ม ${sku} เข้า POS แล้ว — รับของได้เลย`, `${sku} added — you can receive it now`, `已添加 ${sku}`),
          body: L("ยังขายไม่ได้จนกว่าผู้ดูแลสินค้าจะตั้งราคาและเปิดขาย (ส่งงานแจ้งแล้ว)", "Not sellable until priced & activated (task sent)", "定价并上架后才可销售（已通知）") + (hints ? ` · ${hints}` : "") });
      } catch (e) {
        toast.push({ tone: "danger", title: L(`เพิ่ม ${sku} ไม่สำเร็จ`, `Couldn't add ${sku}`, `添加 ${sku} 失败`), body: e instanceof Error ? e.message : String(e) });
        break;
      } finally { setBusy(null); }
    }
    await onUpdated(cur);
  }

  if (!missing.length) {
    return (
      <div className="rounded-xl border border-ok/30 bg-ok/5 px-3 py-2.5 text-xs flex items-start gap-2">
        <CheckCircle2 size={15} className="text-ok shrink-0 mt-0.5" />
        <span>{L(`เพิ่มสินค้าเข้า POS ครบแล้ว (${added.join(", ")}) — สแกน/กรอกจำนวนรับด้านล่างได้เลย · ขายได้หลังผู้ดูแลสินค้าตั้งราคาและเปิดขาย`, `All products added (${added.join(", ")}) — receive below; sellable after pricing`, "已全部添加")}</span>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-warn/40 bg-warn/[0.07] p-3 space-y-2.5">
      <div className="flex items-start gap-2">
        <PackagePlus size={16} className="text-warn shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{L(`มีสินค้า ${missing.length} รายการในใบนี้ที่ยังไม่มีใน POS`, `${missing.length} item(s) in this transfer aren't in POS yet`, `本单有 ${missing.length} 个商品尚未在 POS 中`)}</p>
          <p className="text-[11.5px] text-muted mt-0.5">
            {incoming
              ? L("ต้องเพิ่มเข้า POS ก่อนจึงจะรับของเข้าสต๊อกและขายได้ — ระบบดึงข้อมูลจากคลังกลางให้ ไม่ต้องพิมพ์เอง · ใบนี้จะยังไม่ปิดเป็น “รับครบ” จนกว่าจะเพิ่มและรับครบ", "Add them first so they can be received and sold — data comes from the central warehouse. This transfer can't complete until they're added and received.", "需先添加才能入库和销售")
              : L("สาขาปลายทางต้องเพิ่มสินค้าเหล่านี้ก่อนรับของ", "The receiving branch must add these before receiving", "收货门店需先添加")}
          </p>
        </div>
        {canAdd && missing.length > 1 ? (
          <button disabled={!!busy} onClick={() => void add(missing.map((m) => m.sku))} className="h-8 px-3 rounded-lg bg-brand text-brandInk text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <PackagePlus size={13} />}{L("เพิ่มทั้งหมด", "Add all", "全部添加")}
          </button>
        ) : null}
      </div>
      <div className="rounded-lg border border-line bg-surface divide-y divide-line">
        {missing.map((m) => (
          <div key={m.sku} className="flex items-center gap-2.5 px-2.5 py-2 text-xs">
            <span className="min-w-0 flex-1">
              <span className="block font-medium truncate">{m.name}</span>
              <span className="block text-[10.5px] text-muted font-mono truncate">{m.sku}
                {m.serialized ? <span className="ml-1.5 inline-flex items-center gap-0.5 font-sans"><ScanLine size={10} />{L("ติดตาม SN", "SN tracked", "追踪序列号")}</span> : null}
              </span>
            </span>
            <span className="tnum text-muted shrink-0">×{m.qty}</span>
            {canAdd ? (
              <button disabled={!!busy} onClick={() => void add([m.sku])} className="h-7 px-2.5 rounded-lg border border-brand/40 text-brand text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-brand/5 disabled:opacity-50 shrink-0">
                {busy === m.sku ? <Loader2 size={12} className="animate-spin" /> : <PackagePlus size={12} />}{L("เพิ่มเข้า POS", "Add to POS", "添加到 POS")}
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {!canAdd ? <p className="text-[11px] text-muted flex items-center gap-1"><Info size={12} />{L("ไม่มีสิทธิ์เพิ่มสินค้า — แจ้งหัวหน้าสาขา (ระบบส่งงานถึงหัวหน้าแล้ว)", "No permission to add — the branch lead has been notified", "无权限添加 — 已通知店长")}</p> : null}
    </div>
  );
}
