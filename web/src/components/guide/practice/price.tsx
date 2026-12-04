"use client";
// แบบฝึก: ตั้งราคา — ราคาปกติ · ราคาโปรตามช่วงวัน (เริ่ม ≤ สิ้นสุด) · ห้ามต่ำกว่าทุน (ต้องแจ้งหัวหน้า) · เปิดขาย · ระบุเหตุผล
import { useMemo, useState } from "react";
import { Tag, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Brief, pick, rng, useT, type SimProps, type Task } from "./shell";
import type { T3 } from "@/lib/guide/types";

type Sc = { sku: string; name: T3; cost: number; old: number; price: number; promo: number | null; from: string | null; to: string | null; belowCost?: boolean; openSale: boolean };
function scenario(seed: number): Sc {
  const r = rng(seed);
  return pick(r, [
    { sku: "MOVA-K10", name: ["เครื่องดูดฝุ่นไร้สาย K10", "K10 cordless vacuum", "K10 无线吸尘器"], cost: 3900, old: 0, price: 5990, promo: 5490, from: "2026-12-10", to: "2026-12-31", openSale: true },
    { sku: "PAD-2", name: ["ผ้าถูพื้น (แพ็ค 2)", "Mop pads (2-pack)", "拖布（2片装）"], cost: 120, old: 290, price: 320, promo: null, from: null, to: null, openSale: true },
    { sku: "MOVA-X1", name: ["หุ่นยนต์ดูดฝุ่น X1", "X1 robot vacuum", "X1 扫地机器人"], cost: 9800, old: 12990, price: 12990, promo: 9500, from: "2026-12-12", to: "2026-12-12", belowCost: true, openSale: true },
    { sku: "FLT-1", name: ["ฟิลเตอร์เปลี่ยน", "Replacement filter", "替换滤网"], cost: 80, old: 0, price: 190, promo: 159, from: "2026-12-05", to: "2026-12-20", openSale: true },
  ] as Sc[]);
}
const n = (v: string) => Number(v.replace(/,/g, ""));

export function PriceSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const sc = useMemo(() => scenario(seed), [seed]);
  const tx = useT();
  const [price, setPrice] = useState(sc.old ? String(sc.old) : ""), [promoOn, setPromoOn] = useState(false), [promo, setPromo] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [sale, setSale] = useState(sc.old > 0), [note, setNote] = useState(""), [escalate, setEscalate] = useState(false);
  const margin = (p: number) => (p > 0 ? Math.round(((p - sc.cost) / p) * 1000) / 10 : null);
  const submit = () => {
    const tasks: Task[] = [
      { label: ["ราคาปกติถูกต้อง", "Regular price correct", "常规价正确"], ok: n(price) === sc.price, hint: [`ราคาปกติที่ถูกคือ ${sc.price.toLocaleString()} บาท`, `Correct regular price: ${sc.price.toLocaleString()} THB`, `正确常规价：${sc.price.toLocaleString()} 泰铢`] },
      sc.belowCost
        ? { label: ["ราคาโปรต่ำกว่าทุน → ไม่ตั้ง และแจ้งหัวหน้า", "Promo below cost → not set, escalated", "促销价低于成本 → 不设置并上报"], ok: !promoOn && escalate, hint: [`ทุน ${sc.cost.toLocaleString()} แต่โปรสั่ง ${sc.promo?.toLocaleString()} = ขาดทุน ต้องไม่บันทึกเองและแจ้งหัวหน้ายืนยันก่อน`, `Cost ${sc.cost} vs promo ${sc.promo} = a loss; don't set it, escalate first`, `成本 ${sc.cost} 高于促销价 ${sc.promo}，须上报确认`] }
        : sc.promo
          ? { label: ["ราคาโปรถูกต้อง", "Promo price correct", "促销价正确"], ok: promoOn && n(promo) === sc.promo, hint: [`เปิด "ราคาช่วงเวลา" แล้วใส่ ${sc.promo.toLocaleString()} บาท`, `Turn on the period price and enter ${sc.promo}`, `开启时段价并填 ${sc.promo}`] }
          : { label: ["ไม่มีโปร → ไม่เปิดราคาช่วงเวลา", "No promo → no period price", "无促销 → 不开时段价"], ok: !promoOn, hint: ["โจทย์ไม่มีโปร อย่าตั้งราคาช่วงเวลาเกิน", "The scenario has no promo", "情景无促销"] },
      ...(sc.promo && !sc.belowCost ? [{ label: ["ช่วงวันโปรถูกต้อง (เริ่ม–สิ้นสุด)", "Promo dates correct", "促销日期正确"], ok: from === sc.from && to === sc.to, hint: [`เริ่ม ${sc.from} สิ้นสุด ${sc.to} — วันสิ้นสุดนับรวมทั้งวัน`, `From ${sc.from} to ${sc.to} (inclusive)`, `${sc.from} 至 ${sc.to}（含当天）`] } as Task] : []),
      { label: ["เปิดขายสินค้า", "Product enabled for sale", "商品已开启销售"], ok: sale === sc.openSale, hint: ["ตั้งราคาแล้วต้องเปิดขายด้วย ไม่อย่างนั้นหน้าร้านยังขายไม่ได้", "Setting a price alone isn't enough — enable it for sale", "设置价格后还需开启销售"] },
      { label: ["ระบุเหตุผล/ที่มาของราคา", "Reason / source noted", "填写价格原因"], ok: note.trim().length >= 4, hint: ["ใส่ที่มา เช่น \"ราคาตามใบแจ้งแบรนด์ ธ.ค.\" — ช่วยตรวจย้อนหลังได้", "Add a source, e.g. \"Brand price list Dec\"", "填写来源，如「品牌 12 月价目表」"] },
    ];
    onFinish(tasks);
  };
  const inp = "w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px] tnum";
  const pm = margin(n(price)), pp = margin(n(promo));
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <Brief title={["โจทย์: หัวหน้าสั่งตั้งราคา", "Scenario: your manager's pricing instruction", "情景：主管的定价指示"]} lines={[
          [`สินค้า ${sc.sku} — ${sc.name[0]} (ต้นทุน ${sc.cost.toLocaleString()} บาท)`, `Product ${sc.sku} — ${sc.name[1]} (cost ${sc.cost.toLocaleString()} THB)`, `商品 ${sc.sku} — ${sc.name[2]}（成本 ${sc.cost.toLocaleString()} 泰铢）`],
          [`ราคาปกติ ${sc.price.toLocaleString()} บาท${sc.old && sc.old !== sc.price ? ` (เดิม ${sc.old.toLocaleString()})` : ""}`, `Regular price ${sc.price.toLocaleString()} THB${sc.old && sc.old !== sc.price ? ` (was ${sc.old})` : ""}`, `常规价 ${sc.price.toLocaleString()} 泰铢`],
          sc.promo ? [`ราคาโปร ${sc.promo.toLocaleString()} บาท ช่วง ${sc.from} ถึง ${sc.to}`, `Promo ${sc.promo.toLocaleString()} THB from ${sc.from} to ${sc.to}`, `促销价 ${sc.promo.toLocaleString()} 泰铢，${sc.from} 至 ${sc.to}`] : ["ยังไม่มีโปร", "No promotion", "暂无促销"],
          ["ให้สินค้าขายได้ที่หน้าร้าน และบันทึกที่มาของราคา", "Make it sellable and note where the price came from", "开启销售并记录价格来源"],
        ]} />
        <div className="rounded-2xl border border-line bg-surface p-3.5 text-[12.5px] text-muted">{L("เคล็ดลับ: ดูกำไรขั้นต้น % ที่ขึ้นใต้ช่องราคา ถ้าติดลบ = ขายขาดทุน", "Tip: watch the gross margin % under each price — negative means a loss", "提示：留意价格下方的毛利率，负数即亏损")}</div>
      </div>
      <div className="space-y-3">
        <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-3">
          <p className="text-[13px] font-semibold flex items-center gap-1.5"><Tag size={14} className="text-brand" />{sc.sku} · {tx(sc.name)}</p>
          <label className="block text-[12px] text-muted">{L("ราคาปกติ (บาท)", "Regular price (THB)", "常规价（泰铢）")}<input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className={`${inp} mt-1`} /></label>
          {pm != null ? <p className={`text-[11.5px] ${pm < 0 ? "text-danger" : "text-muted"}`}>{L(`กำไรขั้นต้น ${pm}%`, `Gross margin ${pm}%`, `毛利率 ${pm}%`)}</p> : null}
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={promoOn} onChange={(e) => setPromoOn(e.target.checked)} />{L("ตั้งราคาช่วงเวลา (โปร)", "Set a period (promo) price", "设置时段（促销）价")}</label>
          {promoOn ? <div className="space-y-2 rounded-xl bg-surface2/60 p-2.5">
            <label className="block text-[12px] text-muted">{L("ราคาโปร (บาท)", "Promo price (THB)", "促销价（泰铢）")}<input value={promo} onChange={(e) => setPromo(e.target.value)} inputMode="decimal" className={`${inp} mt-1`} /></label>
            {pp != null && n(promo) > 0 ? <p className={`text-[11.5px] ${pp < 0 ? "text-danger font-semibold" : "text-muted"}`}>{pp < 0 ? <AlertTriangle size={11} className="inline mr-1" /> : null}{L(`กำไรขั้นต้น ${pp}%`, `Gross margin ${pp}%`, `毛利率 ${pp}%`)}</p> : null}
            <div className="grid grid-cols-2 gap-2"><label className="text-[12px] text-muted">{L("เริ่ม", "From", "开始")}<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${inp} mt-1`} /></label><label className="text-[12px] text-muted">{L("สิ้นสุด", "To", "结束")}<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${inp} mt-1`} /></label></div>
            {from && to && to < from ? <p className="text-[11.5px] text-danger">{L("วันสิ้นสุดก่อนวันเริ่ม", "End is before start", "结束早于开始")}</p> : null}
          </div> : null}
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={sale} onChange={(e) => setSale(e.target.checked)} />{L("เปิดขายที่หน้าร้าน", "Enabled for sale", "开启销售")}</label>
          <label className="block text-[12px] text-muted">{L("เหตุผล / ที่มาของราคา", "Reason / source", "原因/来源")}<input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px]" /></label>
          <label className="flex items-center gap-2 text-[12.5px] text-warn"><input type="checkbox" checked={escalate} onChange={(e) => setEscalate(e.target.checked)} />{L("พบราคาผิดปกติ — ไม่บันทึกส่วนนั้น และแจ้งหัวหน้าตรวจ", "Something's off — don't save that part, escalate to manager", "价格异常 — 不保存该部分并上报")}</label>
        </div>
        <button onClick={submit} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold">{L("บันทึกราคา & ส่งงาน", "Save prices & submit", "保存价格并提交")}</button>
      </div>
    </div>
  );
}
