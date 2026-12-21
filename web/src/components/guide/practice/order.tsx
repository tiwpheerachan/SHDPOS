"use client";
// แบบฝึก: ขอสินค้าเข้าสาขา (จำลอง) — ลูกค้าอยากได้ของที่สาขาไม่มี / ต้องเติมสต๊อก
//   ฝึกคิด ไม่ใช่แค่กด: ค้นสินค้าให้ถูกรุ่น · เลือกต้นทาง "ใกล้สุดที่มีของพอ" (ไม่ใช่ใกล้สุดเฉย ๆ) · คำนวณจำนวนจากโจทย์
//   · เหตุผลตรงสถานการณ์ · ถ้าลูกค้าจอง ต้องใส่ชื่อ/เบอร์ในหมายเหตุ · ความเร่งด่วนตามวันที่ลูกค้าจะมารับ
import { useMemo, useState } from "react";
import { Search, MapPin, Package, Send, Warehouse, Store } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { T3 } from "@/lib/guide/types";
import { Brief, pick, rng, useT, type SimProps, type Task } from "./shell";

type Prod = { sku: string; name: T3 };
const PRODUCTS: Prod[] = [
  { sku: "DRM-X40U", name: ["หุ่นยนต์ดูดฝุ่น Dreame X40 Ultra", "Dreame X40 Ultra robot vacuum", "Dreame X40 Ultra 扫地机器人"] },
  { sku: "DRM-X40", name: ["หุ่นยนต์ดูดฝุ่น Dreame X40", "Dreame X40 robot vacuum", "Dreame X40 扫地机器人"] },
  { sku: "DRM-H14", name: ["เครื่องล้างพื้น Dreame H14", "Dreame H14 wet & dry vacuum", "Dreame H14 洗地机"] },
  { sku: "DRM-H14P", name: ["เครื่องล้างพื้น Dreame H14 Pro", "Dreame H14 Pro wet & dry vacuum", "Dreame H14 Pro 洗地机"] },
  { sku: "DRM-AP10", name: ["เครื่องฟอกอากาศ Dreame AP10", "Dreame AP10 air purifier", "Dreame AP10 空气净化器"] },
];
const REASONS: { id: string; label: T3 }[] = [
  { id: "reserve", label: ["ลูกค้าจอง / รอรับที่สาขา", "Customer reservation / pickup", "客户预订 / 门店自提"] },
  { id: "restock", label: ["เติมสต๊อกขายหน้าร้าน", "Restock for the shop floor", "门店补货"] },
  { id: "display", label: ["ของโชว์ / เครื่องทดลอง", "Display / demo unit", "展示 / 试用机"] },
  { id: "swap", label: ["เปลี่ยนเครื่องให้ลูกค้า (เคลม)", "Replacement for a claim", "客户换机（索赔）"] },
];
const HOME = { th: "สาขาเซ็นทรัล เวสต์เกต", en: "Central Westgate", zh: "Central Westgate 店" };
type Src = { id: string; name: T3; km: number; wh?: boolean };
const SOURCES: Src[] = [
  { id: "rama2", name: ["สาขาเซ็นทรัล พระราม 2", "Central Rama 2", "Central Rama 2 店"], km: 6 },
  { id: "pinklao", name: ["สาขาเซ็นทรัล ปิ่นเกล้า", "Central Pinklao", "Central Pinklao 店"], km: 9 },
  { id: "ladprao", name: ["สาขาเซ็นทรัล ลาดพร้าว", "Central Ladprao", "Central Ladprao 店"], km: 21 },
  { id: "wh", name: ["คลังกลาง (บางนา)", "Central warehouse (Bangna)", "中央仓（Bangna）"], km: 38, wh: true },
];

type Sc = {
  sku: string; need: number; have: number; reason: string; urgent: boolean;
  cust?: { name: string; phone: string }; stock: Record<string, number>; brief: T3[];
};
export function scenario(seed: number): Sc {
  const r = rng(seed);
  const p = pick(r, PRODUCTS);
  const nm = (x: Prod) => x.name;
  const v = Math.floor(r() * 4);
  if (v === 0) {
    // ลูกค้าจอง 1 เครื่อง สาขาไม่มี · ใกล้สุดมี 0 → ต้องข้ามไปที่มีของ · มารับพรุ่งนี้ = ด่วน
    const cust = pick(r, [{ name: "คุณนิดา ใจงาม", phone: "0814567890" }, { name: "คุณภาคิน แสงทอง", phone: "0897771234" }]);
    return { sku: p.sku, need: 1, have: 0, reason: "reserve", urgent: true, cust, stock: { rama2: 0, pinklao: 2, ladprao: 5, wh: 40 }, brief: [
      [`ลูกค้า ${cust.name} (${cust.phone}) อยากได้ ${nm(p)[0]} 1 เครื่อง แต่สาขาคุณหมด`, `${cust.name} (${cust.phone}) wants 1 × ${nm(p)[1]} but your branch is out`, `${cust.name}（${cust.phone}）想要 1 台 ${nm(p)[2]}，本店缺货`],
      ["ลูกค้าจะมารับที่สาขาพรุ่งนี้", "The customer will pick it up here tomorrow", "客户明天来店自提"],
      ["กติกาบริษัท: ขอจากที่ใกล้ที่สุดที่มีของพอ (สาขาก่อนคลังกลาง)", "Company rule: request from the nearest source with enough stock (branches before the warehouse)", "公司规则：从库存足够的最近来源调货（先门店后中央仓）"],
    ] };
  }
  if (v === 1) {
    // ลูกค้าซื้อ 2 เครื่อง สาขามี 0 · ใกล้สุดมีแค่ 1 → ต้องเลือกที่มีพอ 2 · มารับสัปดาห์หน้า = ปกติ
    const cust = { name: "บริษัท ใบไม้ จำกัด (คุณต้น)", phone: "0921112233" };
    return { sku: p.sku, need: 2, have: 0, reason: "reserve", urgent: false, cust, stock: { rama2: 1, pinklao: 3, ladprao: 2, wh: 25 }, brief: [
      [`${cust.name} (${cust.phone}) สั่ง ${nm(p)[0]} 2 เครื่อง ไว้ใช้ที่ออฟฟิศ`, `${cust.name} (${cust.phone}) orders 2 × ${nm(p)[1]} for the office`, `${cust.name}（${cust.phone}）为办公室订购 2 台 ${nm(p)[2]}`],
      ["สาขาคุณไม่มีของ · ลูกค้ามารับสัปดาห์หน้า (ไม่รีบ)", "Your branch has none · pickup next week (not urgent)", "本店无货 · 下周来取（不急）"],
      ["กติกาบริษัท: ส่งจากที่เดียวให้ครบ ขอจากที่ใกล้ที่สุดที่มีของพอ", "Company rule: ship complete from one place — the nearest source with enough", "公司规则：一次从一个地点发齐 — 选库存足够的最近来源"],
    ] };
  }
  if (v === 2) {
    // เติมสต๊อกให้ครบเป้า 4 มีอยู่ 1 → ขอ 3 · ทุกสาขาใกล้มีไม่พอ → คลังกลาง · ปกติ
    return { sku: p.sku, need: 3, have: 1, reason: "restock", urgent: false, stock: { rama2: 2, pinklao: 1, ladprao: 2, wh: 30 }, brief: [
      [`หัวหน้าให้เติมสต๊อก ${nm(p)[0]} ที่สาขาให้มีครบ 4 เครื่อง`, `Your leader asks you to bring ${nm(p)[1]} up to 4 units`, `组长要求把 ${nm(p)[2]} 补到 4 台`],
      ["ตอนนี้สาขาคุณมีอยู่ 1 เครื่อง (ดูในตารางสต๊อก)", "Your branch currently has 1 unit (see the stock table)", "本店现有 1 台（见库存表）"],
      ["กติกาบริษัท: ห้ามดึงของจากสาขาอื่นจนเขาเหลือ 0 เพื่อเติมสต๊อก — ถ้าสาขาไหนมีไม่พอให้ใช้คลังกลาง", "Rule: never drain another branch to restock — if no branch has enough, use the warehouse", "规则：补货不得把其他门店抽空 — 门店不足时用中央仓"],
    ] };
  }
  // เครื่องโชว์เสีย ต้องขอใหม่ 1 · ใกล้สุดมีพอ · ปกติ
  return { sku: p.sku, need: 1, have: 0, reason: "display", urgent: false, stock: { rama2: 3, pinklao: 4, ladprao: 0, wh: 18 }, brief: [
    [`เครื่องโชว์ ${nm(p)[0]} หน้าร้านเสีย ต้องขอเครื่องใหม่มาตั้งโชว์ 1 เครื่อง`, `The ${nm(p)[1]} display unit broke — request 1 new display unit`, `${nm(p)[2]} 展示机坏了 — 申请 1 台新展示机`],
    ["ไม่มีลูกค้ารอ ไม่เร่งด่วน", "No customer waiting, not urgent", "无客户等待，不紧急"],
    ["กติกาบริษัท: ขอจากที่ใกล้ที่สุดที่มีของพอ", "Company rule: request from the nearest source with enough stock", "公司规则：从库存足够的最近来源调货"],
  ] };
}
/** ต้นทางที่ถูก: เรียงตามระยะ · สาขาก่อนคลัง · มีของพอ · เติมสต๊อกห้ามดึงจนสาขาต้นทางเหลือ 0 */
export function bestSource(sc: Sc): string {
  const ok = (s: Src) => { const q = sc.stock[s.id] ?? 0; return sc.reason === "restock" && !s.wh ? q - sc.need >= 1 : q >= sc.need; };
  return [...SOURCES].sort((a, b) => Number(!!a.wh) - Number(!!b.wh) || a.km - b.km).find(ok)?.id ?? "wh";
}

export function OrderSim({ seed, onFinish }: SimProps) {
  const { L, locale } = useI18n();
  const tx = useT();
  const sc = useMemo(() => scenario(seed), [seed]);
  const P = PRODUCTS.find((p) => p.sku === sc.sku)!;
  const [q, setQ] = useState(""), [sku, setSku] = useState(""), [src, setSrc] = useState(""), [qty, setQty] = useState(""), [reason, setReason] = useState(""), [note, setNote] = useState(""), [urgent, setUrgent] = useState<"" | "urgent" | "normal">("");
  const found = PRODUCTS.filter((p) => q.trim() && `${p.sku} ${tx(p.name)}`.toLowerCase().includes(q.trim().toLowerCase()));
  const chosen = PRODUCTS.find((p) => p.sku === sku);
  const home = locale === "en" ? HOME.en : locale === "zh" ? HOME.zh : HOME.th;
  const stockOf = (id: string) => (chosen ? (chosen.sku === sc.sku ? sc.stock[id] ?? 0 : 3) : 0);
  const srcName = (id: string) => tx(SOURCES.find((s) => s.id === id)?.name) || "—";
  const rLabel = (id: string) => tx(REASONS.find((x) => x.id === id)?.label) || "—";

  const submit = () => {
    const want = bestSource(sc), n = Number(qty) || 0, digits = note.replace(/\D/g, "");
    const noteOk = !sc.cust || digits.includes(sc.cust.phone) || note.includes(sc.cust.name.split(" ")[0].replace(/^คุณ/, ""));
    const tasks: Task[] = [
      { label: ["เลือกสินค้าถูกรุ่น", "Picked the exact model", "选择了正确型号"], ok: sku === sc.sku, answer: chosen ? `${chosen.sku}` : "—", expect: sc.sku,
        hint: ["ระวังรุ่นชื่อคล้ายกัน (เช่น X40 กับ X40 Ultra, H14 กับ H14 Pro) — ดู SKU ให้ตรง", "Watch look-alike models (X40 vs X40 Ultra, H14 vs H14 Pro) — check the SKU", "注意相似型号（X40 与 X40 Ultra、H14 与 H14 Pro）— 核对 SKU"] },
      { label: ["เลือกต้นทางถูก (ใกล้สุดที่มีของพอ)", "Right source (nearest with enough stock)", "来源正确（库存足够的最近处）"], ok: src === want, answer: src ? srcName(src) : "—", expect: srcName(want),
        hint: sc.reason === "restock"
          ? ["เติมสต๊อกห้ามดึงจนสาขาอื่นเหลือ 0 — ถ้าไม่มีสาขาไหนเหลือพอ ให้ขอคลังกลาง", "Restocking must not drain a branch to 0 — otherwise use the warehouse", "补货不得把门店抽空 — 否则用中央仓"]
          : ["เรียงตามระยะทาง แล้วเลือกที่แรกที่มีของ ≥ จำนวนที่ต้องการ (ไม่ใช่ที่ใกล้สุดเสมอไป)", "Sort by distance and take the first with stock ≥ what you need (not always the nearest)", "按距离排序，选第一个库存 ≥ 所需数量的（不一定是最近的）"] },
      { label: ["จำนวนที่ขอถูกต้อง", "Correct quantity", "数量正确"], ok: n === sc.need, answer: qty || "—", expect: String(sc.need),
        hint: sc.reason === "restock" ? [`ต้องการให้ครบ 4 มีอยู่ ${sc.have} → ขอ ${sc.need}`, `Target 4, have ${sc.have} → request ${sc.need}`, `目标 4，现有 ${sc.have} → 申请 ${sc.need}`] : ["ขอเท่าที่ลูกค้า/งานต้องการ ไม่ขอเผื่อ", "Request exactly what's needed — no extras", "按需申请，不多要"] },
      { label: ["เลือกเหตุผลตรงสถานการณ์", "Reason matches the situation", "原因符合情景"], ok: reason === sc.reason, answer: rLabel(reason), expect: rLabel(sc.reason),
        hint: ["เหตุผลใช้จัดลำดับงานของคลังและวัดผลสาขา — เลือกให้ตรงกับเหตุจริง", "Reasons drive warehouse priority and branch KPIs — pick the real one", "原因决定仓库优先级与门店考核 — 请选真实原因"] },
      { label: [sc.cust ? "หมายเหตุมีชื่อ/เบอร์ลูกค้า ให้ปลายทางติดต่อได้" : "ไม่ใส่ข้อมูลลูกค้าในหมายเหตุโดยไม่จำเป็น", sc.cust ? "Note includes the customer's name/phone" : "No unnecessary customer data in the note", sc.cust ? "备注含客户姓名/电话" : "备注不含不必要的客户信息"],
        ok: sc.cust ? noteOk && !!note.trim() : !/\d{9,}/.test(digits), answer: note.trim() || "—", expect: sc.cust ? `${sc.cust.name} ${sc.cust.phone}` : L("(ไม่ต้องใส่ข้อมูลลูกค้า)", "(no customer data)", "（无需客户信息）"),
        hint: sc.cust ? ["ของจอง ต้องระบุชื่อ+เบอร์ลูกค้า เพื่อให้คลัง/สาขาจองของถูกคนและแจ้งลูกค้าได้", "Reservations need the customer's name + phone so stock is held for the right person", "预订须注明客户姓名和电话，以便为正确的人留货"] : ["เติมสต๊อก/ของโชว์ไม่เกี่ยวกับลูกค้า — ไม่ต้องใส่เบอร์ใคร", "Restock/display isn't tied to a customer — don't add anyone's phone", "补货/展示与客户无关 — 无需填写电话"] },
      { label: ["ความเร่งด่วนเหมาะสม", "Appropriate urgency", "紧急程度合适"], ok: urgent === (sc.urgent ? "urgent" : "normal"), answer: urgent === "urgent" ? L("ด่วน", "Urgent", "紧急") : urgent === "normal" ? L("ปกติ", "Normal", "普通") : "—", expect: sc.urgent ? L("ด่วน", "Urgent", "紧急") : L("ปกติ", "Normal", "普通"),
        hint: ["ด่วนเฉพาะเมื่อลูกค้ารอรับในวันสองวัน — กดด่วนทุกใบทำให้งานด่วนจริงช้า", "Urgent only when a customer picks up within a day or two — marking everything urgent slows real urgent work", "仅在客户一两天内取货时标紧急 — 全标紧急会拖慢真正紧急的单"] },
    ];
    onFinish(tasks);
  };

  const box = "rounded-2xl border border-line bg-surface p-3.5";
  const sorted = [...SOURCES].sort((a, b) => Number(!!a.wh) - Number(!!b.wh) || a.km - b.km);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <Brief title={["โจทย์: ขอสินค้าเข้าสาขา", "Scenario: request stock into your branch", "情景：申请调货到本店"]} lines={[
          [`คุณประจำ ${HOME.th}`, `You work at ${HOME.en}`, `你在 ${HOME.zh} 工作`], ...sc.brief]} />
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-1.5 flex items-center gap-1"><Package size={13} />{L("1. ค้นหาสินค้า", "1. Find the product", "1. 查找商品")}</p>
          <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาชื่อหรือ SKU สินค้า", "Search product name or SKU", "搜索商品名称或 SKU")} className="w-full h-11 pl-9 pr-3 rounded-xl border border-line bg-bg text-[13px]" /></div>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">{(q.trim() ? found : []).map((p) => (
            <button key={p.sku} onClick={() => { setSku(p.sku); setQ(""); }} className={`text-left rounded-xl border px-3 py-2 ${sku === p.sku ? "border-brand bg-brand/[0.06]" : "border-line hover:border-brand/50"}`}>
              <p className="text-[13px] font-medium">{tx(p.name)}</p><p className="text-[11.5px] text-muted font-mono">{p.sku}</p>
            </button>))}</div>
          {chosen ? <p className="mt-2 text-[12.5px]">{L("เลือกแล้ว:", "Selected:", "已选：")} <b>{tx(chosen.name)}</b> <span className="font-mono text-muted">{chosen.sku}</span></p> : !q.trim() ? <p className="mt-2 text-[12px] text-muted">{L("เช่น X40, H14, AP10", "e.g. X40, H14, AP10", "如 X40、H14、AP10")}</p> : null}
        </div>
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-2 flex items-center gap-1"><MapPin size={13} />{L("2. สต๊อกตามสาขา — เลือกต้นทาง", "2. Stock by location — pick a source", "2. 各地库存 — 选择来源")}</p>
          {!chosen ? <p className="text-[12.5px] text-muted">{L("เลือกสินค้าก่อน จะเห็นสต๊อกทุกสาขา", "Pick a product to see stock everywhere", "先选商品以查看各地库存")}</p> : (
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="grid grid-cols-[1fr_70px_70px_80px] bg-surface2 px-3 py-1.5 text-[11.5px] text-muted"><span>{L("ที่", "Location", "地点")}</span><span className="text-right">{L("ระยะ", "Distance", "距离")}</span><span className="text-right">{L("คงเหลือ", "Stock", "库存")}</span><span /></div>
              <div className="grid grid-cols-[1fr_70px_70px_80px] px-3 py-2 text-[13px] border-t border-line bg-brand/[0.03]"><span className="flex items-center gap-1.5"><Store size={13} className="text-brand" />{home} <span className="text-[11px] text-muted">({L("สาขาคุณ", "yours", "本店")})</span></span><span className="text-right text-muted">—</span><span className="text-right tnum font-semibold">{chosen.sku === sc.sku ? sc.have : 0}</span><span /></div>
              {sorted.map((s) => { const n = stockOf(s.id); return (
                <div key={s.id} className={`grid grid-cols-[1fr_70px_70px_80px] items-center px-3 py-2 text-[13px] border-t border-line ${src === s.id ? "bg-brand/[0.07]" : ""}`}>
                  <span className="flex items-center gap-1.5">{s.wh ? <Warehouse size={13} className="text-muted" /> : <Store size={13} className="text-muted" />}{tx(s.name)}</span>
                  <span className="text-right tnum text-muted">{s.km} km</span>
                  <span className={`text-right tnum font-semibold ${n === 0 ? "text-danger" : ""}`}>{n}</span>
                  <span className="text-right"><button onClick={() => setSrc(s.id)} disabled={n === 0} className={`h-7 px-2.5 rounded-lg text-[12px] ${src === s.id ? "bg-brand text-white" : "border border-line disabled:opacity-35"}`}>{src === s.id ? L("เลือกแล้ว", "Chosen", "已选") : L("ขอจากที่นี่", "Request", "从这里调")}</button></span>
                </div>); })}
            </div>)}
        </div>
      </div>
      <div className="space-y-3">
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-1.5">{L("3. รายละเอียดคำขอ", "3. Request details", "3. 申请详情")}</p>
          <label className="block text-[12px] text-muted">{L("จำนวนที่ขอ", "Quantity", "数量")}
            <input value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" placeholder="0" className="mt-1 w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px] tnum" /></label>
          <label className="mt-2 block text-[12px] text-muted">{L("เหตุผล", "Reason", "原因")}
            <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full h-10 rounded-xl border border-line bg-bg px-2.5 text-[13px] text-ink"><option value="">{L("— เลือกเหตุผล —", "— choose —", "— 选择 —")}</option>{REASONS.map((x) => <option key={x.id} value={x.id}>{tx(x.label)}</option>)}</select></label>
          <p className="mt-2 text-[12px] text-muted">{L("ความเร่งด่วน", "Urgency", "紧急程度")}</p>
          <div className="mt-1 grid grid-cols-2 gap-1.5">{(["normal", "urgent"] as const).map((u) => <button key={u} onClick={() => setUrgent(u)} className={`h-9 rounded-xl border text-[13px] ${urgent === u ? "border-brand bg-brand/[0.07] font-semibold" : "border-line"}`}>{u === "urgent" ? L("ด่วน", "Urgent", "紧急") : L("ปกติ", "Normal", "普通")}</button>)}</div>
          <label className="mt-2 block text-[12px] text-muted">{L("หมายเหตุถึงต้นทาง", "Note to the source", "给来源的备注")}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={L("เช่น ข้อมูลที่ปลายทางต้องรู้", "e.g. what the other side needs to know", "如对方需要知道的信息")} className="mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2 text-[13px]" /></label>
        </div>
        <div className={`${box} text-[12.5px]`}>
          <p className="font-semibold text-muted mb-1">{L("สรุปคำขอ", "Summary", "摘要")}</p>
          <p>{L("สินค้า", "Item", "商品")}: <b>{chosen ? tx(chosen.name) : "—"}</b></p>
          <p>{L("จาก", "From", "来自")}: <b>{src ? srcName(src) : "—"}</b> → {home}</p>
          <p>{L("จำนวน", "Qty", "数量")}: <b className="tnum">{qty || "—"}</b> · {rLabel(reason)} · {urgent ? (urgent === "urgent" ? L("ด่วน", "Urgent", "紧急") : L("ปกติ", "Normal", "普通")) : "—"}</p>
        </div>
        <button onClick={submit} disabled={!sku || !src || !qty || !reason || !urgent} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"><Send size={16} />{L("ส่งคำขอ & ส่งงาน", "Send request & submit", "提交申请")}</button>
        <p className="text-[11.5px] text-muted text-center">{L("กรอกครบทุกช่องก่อนส่ง · ระบบตรวจหลังกดส่ง", "Fill everything first · checked after you submit", "填写完整后提交 · 提交后检查")}</p>
      </div>
    </div>
  );
}
