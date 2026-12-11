"use client";
// =====================================================================
// เพิ่ม "สินค้าที่ยังไม่มีในระบบ" ลงตะกร้า (0161)
//   หน้าร้านกรอก ชื่อ/รุ่น · ราคา (รวม VAT) · จำนวน · แบรนด์ · บาร์โค้ด/SN · รูป · หมายเหตุ
//   → บรรทัดติดป้าย "ยังไม่มี SKU ในระบบ" · ปิดการขายผ่าน "ขายก่อน · รอปิดบิล" (รับเงิน+พิมพ์ใบรับเงินได้ทันที)
//   → หลังบ้านผูก SKU จริงที่ "สินค้ารอผูก SKU" แล้วจึงปิดบิลจริง (ตัดสต๊อก/ส่ง JST ตอนนั้น)
//   ทำงานออฟไลน์ได้: อยู่ในตะกร้า/พักบิลในเครื่อง (รูปเก็บแบบย่อ) จนกว่าจะออนไลน์แล้วบันทึก
// =====================================================================
import { useEffect, useRef, useState } from "react";
import { Camera, PackagePlus, X } from "lucide-react";
import { Modal, Button, Input, Select, Field } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import { formatTHB, round2 } from "@/lib/money";
import type { PendingSku } from "@/lib/types";

export type PendingItemInput = { name: string; unit_price: number; qty: number; pending: PendingSku };
/** ราคาสูงกว่านี้ (ต่อบรรทัด) ต้องให้หัวหน้าอนุมัติ แม้ผู้ขายมีสิทธิ์ */
export const PENDING_APPROVAL_OVER = 50_000;

/** ย่อรูปเป็น JPEG ด้านยาว ≤ 960px (~60–150KB) — เก็บในตะกร้า/พักบิลได้ ส่งขึ้นเซิร์ฟเวอร์ตอนบันทึก */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const scale = Math.min(1, 960 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    let q = 0.75, out = c.toDataURL("image/jpeg", q);
    while (out.length > 600_000 && q > 0.35) { q -= 0.15; out = c.toDataURL("image/jpeg", q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

export function PendingItemModal({ open, onClose, initial, brands, defaultBrandId, onAdd }: {
  open: boolean;
  onClose: () => void;
  initial?: { text?: string };
  brands: { id: string; name: string }[];
  defaultBrandId?: string | null;
  onAdd: (input: PendingItemInput) => void;
}) {
  const L = useL();
  const [name, setName] = useState(""), [price, setPrice] = useState(""), [qty, setQty] = useState("1");
  const [brandId, setBrandId] = useState(""), [barcode, setBarcode] = useState(""), [sns, setSns] = useState(""), [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const t = (initial?.text ?? "").trim();
    // สแกนแล้วไม่พบ: ข้อความไม่มีช่องว่างและยาว ≥ 6 = น่าจะเป็นบาร์โค้ด · อย่างอื่นเป็นชื่อ
    const looksCode = !!t && !/\s/.test(t) && t.length >= 6;
    setName(looksCode ? "" : t); setBarcode(looksCode ? t : ""); setPrice(""); setQty("1"); setSns(""); setNote(""); setPhoto(null); setErr("");
    setBrandId(defaultBrandId ?? "");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = Math.floor(Number(qty)), p = round2(Number(price));
  const serials = sns.split(/[\n,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);

  function submit() {
    if (name.trim().length < 2) return setErr(L("กรอกชื่อสินค้า/รุ่น อย่างน้อย 2 ตัวอักษร", "Enter the product/model name (2+ characters)", "请填写商品/型号名称（至少 2 个字）"));
    if (!Number.isFinite(p) || p <= 0) return setErr(L("กรอกราคาขายจริง (รวม VAT) มากกว่า 0", "Enter the actual price incl. VAT (> 0)", "请填写实际售价（含税，> 0）"));
    if (p > 1_000_000) return setErr(L("ราคาเกิน 1,000,000 บาท — ติดต่อหลังบ้าน", "Price over 1,000,000 — contact back office", "价格超过 1,000,000 — 请联系后台"));
    if (!Number.isInteger(q) || q < 1 || q > 1000) return setErr(L("จำนวนต้องเป็นจำนวนเต็ม 1–1000", "Quantity must be a whole number 1–1000", "数量须为 1–1000 的整数"));
    if (serials.length > q) return setErr(L("SN มากกว่าจำนวนสินค้า", "More SN than quantity", "SN 多于数量"));
    if (new Set(serials).size !== serials.length) return setErr(L("SN ซ้ำกัน", "Duplicate SN", "SN 重复"));
    const b = brands.find((x) => x.id === brandId);
    onAdd({ name: name.trim(), unit_price: p, qty: q, pending: {
      name: name.trim(), brand_id: b?.id ?? null, brand_name: b?.name ?? null, barcode: barcode.trim() || null, serials,
      note: note.trim() || null, photo_data: photo,
    } });
  }

  return (
    <Modal open={open} onClose={onClose} size="md"
      title={<span className="inline-flex items-center gap-2"><PackagePlus size={18} className="text-warn" />{L("เพิ่มสินค้าที่ยังไม่มีในระบบ", "Add an item not yet in the system", "添加系统中尚无的商品")}</span>}
      footer={<>
        <Button size="sm" variant="ghost" onClick={onClose}>{L("ยกเลิก", "Cancel", "取消")}</Button>
        <Button size="sm" variant="primary" data-guide="pos-pending-add" loading={busy} onClick={submit}>{L("ใส่ตะกร้า", "Add to cart", "加入购物车")}{p > 0 && q > 0 ? ` · ${formatTHB(p * q)}` : ""}</Button>
      </>}>
      <div className="space-y-3" data-guide="pos-pending-form">
        <p className="text-[12px] leading-relaxed rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-ink">
          {L("ใช้เมื่อสินค้ามาถึงร้านแล้วแต่ยังไม่มีรหัสในระบบ ระบบจะบันทึกเป็น “ขายก่อน · รอปิดบิล” รับเงินและพิมพ์ใบรับเงินให้ลูกค้าได้ทันที แล้วหลังบ้านผูก SKU จริงภายหลัง (ตัดสต๊อก/ส่งคลังกลางตอนผูกครบแล้วปิดบิล)",
             "Use when goods arrived but have no code in the system yet. It is saved as “Sell now · close later”: take payment and print a receipt now; the back office maps the real SKU later (stock and central-warehouse posting happen when the bill is closed).",
             "用于商品已到店但系统中尚无编码时。将保存为“先售 · 待结单”：可立即收款并打印收据，后台稍后绑定真实 SKU（结单时扣库存并同步中央仓）。")}
        </p>
        {err ? <p role="alert" className="text-sm text-danger">{err}</p> : null}
        <Field label={L("ชื่อสินค้า / รุ่น *", "Product / model name *", "商品 / 型号名称 *")}>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder={L("เช่น หุ่นยนต์ดูดฝุ่น X50 สีดำ", "e.g. Robot vacuum X50 black", "例如：扫地机器人 X50 黑色")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={L("ราคาขายจริง/ชิ้น (รวม VAT) *", "Actual price/unit (incl. VAT) *", "实际单价（含税）*")}>
            <Input type="number" inputMode="decimal" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label={L("จำนวน *", "Quantity *", "数量 *")}>
            <Input type="number" inputMode="numeric" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
        </div>
        <Field label={L("แบรนด์", "Brand", "品牌")}>
          <Select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
            <option value="">{L("— ไม่ทราบ / ไม่ระบุ —", "— Unknown —", "— 未知 —")}</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label={L("บาร์โค้ดบนกล่อง", "Barcode on the box", "包装条码")} hint={L("ถ้ามี — ช่วยหลังบ้านหาสินค้าที่ตรงกัน", "Optional — helps the back office find the match", "可选 — 帮助后台匹配商品")}>
          <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} maxLength={100} className="font-mono" />
        </Field>
        <Field label={L("SN ที่ส่งมอบ (หนึ่งเลขต่อบรรทัด)", "Delivered SN (one per line)", "交付 SN（每行一个）")} hint={L("ยังไม่ตรวจกับระบบ — ตรวจจริงตอนหลังบ้านผูก SKU", "Not checked yet — verified when the back office maps the SKU", "暂不校验 — 后台绑定 SKU 时校验")}>
          <textarea rows={2} value={sns} onChange={(e) => setSns(e.target.value)} className="input !h-auto py-2 font-mono text-xs" />
        </Field>
        <div>
          <label className="label">{L("รูปสินค้า / กล่อง", "Photo of item / box", "商品 / 包装照片")}</label>
          <div className="flex items-center gap-3">
            {photo ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="h-16 w-16 rounded-lg object-cover border border-line" />
                <button type="button" onClick={() => setPhoto(null)} className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-ink text-surface grid place-items-center" aria-label={L("ลบรูป", "Remove photo", "删除照片")}><X size={11} /></button>
              </div>
            ) : null}
            <Button size="sm" variant="soft" type="button" onClick={() => fileRef.current?.click()}><Camera size={14} />{photo ? L("ถ่ายใหม่", "Retake", "重拍") : L("ถ่าย/เลือกรูป", "Take / pick photo", "拍照/选图")}</Button>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
              setBusy(true); try { setPhoto(await shrink(f)); } catch { setErr(L("อ่านรูปไม่สำเร็จ", "Could not read the photo", "无法读取照片")); } finally { setBusy(false); }
            }} />
          </div>
        </div>
        <Field label={L("หมายเหตุ", "Note", "备注")}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={L("เช่น ล็อตใหม่ยังไม่รับเข้าคลัง / สีพิเศษ", "e.g. new lot not yet received / special colour", "例如：新批次未入库 / 特殊颜色")} />
        </Field>
      </div>
    </Modal>
  );
}
