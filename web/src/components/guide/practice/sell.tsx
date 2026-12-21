"use client";
// แบบฝึก: ออกบิลขาย (จำลองหน้าขาย) — โจทย์สุ่ม 1 ใน 4: พนักงานขาย · สินค้า+จำนวน · SN · ส่วนลดตามสิทธิ์ · ลูกค้า · วิธีจ่าย+เลขอ้างอิง+ยืนยันเงินเข้า · แจ้งยอดลูกค้า
import { useMemo, useState } from "react";
import { Search, Plus, Minus, Trash2, ScanLine, UserRound, CreditCard } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { T3 } from "@/lib/guide/types";
import { Brief, pick, rng, useT, type SimProps, type Task } from "./shell";

type P = { sku: string; name: T3; price: number; sn: boolean; stock: number; snOnBox?: string };
const CAT: P[] = [
  { sku: "MOVA-X1", name: ["หุ่นยนต์ดูดฝุ่น MOVA X1", "MOVA X1 robot vacuum", "MOVA X1 扫地机器人"], price: 12990, sn: true, stock: 4 },
  { sku: "MOVA-K10", name: ["เครื่องดูดฝุ่นไร้สาย MOVA K10", "MOVA K10 cordless vacuum", "MOVA K10 无线吸尘器"], price: 5990, sn: true, stock: 6 },
  { sku: "MOVA-Z200", name: ["เครื่องดูดฝุ่น MOVA Z200", "MOVA Z200 vacuum", "MOVA Z200 吸尘器"], price: 8990, sn: true, stock: 0 },
  { sku: "PAD-2", name: ["ผ้าถูพื้น (แพ็ค 2 ชิ้น)", "Mop pads (2-pack)", "拖布（2片装）"], price: 290, sn: false, stock: 40 },
  { sku: "FLT-1", name: ["ฟิลเตอร์เปลี่ยน", "Replacement filter", "替换滤网"], price: 190, sn: false, stock: 55 },
  { sku: "BRUSH-S", name: ["แปรงข้าง (ชุด 4)", "Side brushes (set of 4)", "边刷（4件套）"], price: 250, sn: false, stock: 30 },
];
const CUST = [{ phone: "0812345678", name: "คุณมานี ใจดี", points: 120 }, { phone: "0899999999", name: "คุณสมชาย รักดี", points: 15 }, { phone: "0861112222", name: "คุณวิไล สุขใจ", points: 640 }];
const STAFF = ["น้องเอ", "น้องบี", "น้องซี"];
const METHODS: { id: string; label: T3; ref: boolean }[] = [
  { id: "promptpay", label: ["QR พร้อมเพย์", "PromptPay QR", "PromptPay 扫码"], ref: true },
  { id: "card", label: ["บัตรเครดิต (EDC)", "Credit card (EDC)", "信用卡（EDC）"], ref: true },
  { id: "transfer", label: ["โอนเงิน", "Bank transfer", "银行转账"], ref: true },
];
const LIMIT = 5;

type Sc = { staff: string; phone: string | null; items: { sku: string; qty: number; sn?: string }[]; askOOS?: string; disc: number; askDisc?: number; method: string; ref: string };
function scenario(seed: number): Sc {
  const r = rng(seed); const ref = () => String(Math.floor(r() * 9e9) + 1e9);
  const sn = (p: string) => `${p.replace("MOVA-", "")}-${Math.floor(r() * 9e5 + 1e5)}`;
  return pick(r, [
    { staff: STAFF[0], phone: CUST[0].phone, items: [{ sku: "MOVA-X1", qty: 1, sn: sn("MOVA-X1") }, { sku: "PAD-2", qty: 2 }], disc: 3, method: "promptpay", ref: ref() },
    { staff: STAFF[1], phone: null, items: [{ sku: "MOVA-K10", qty: 1, sn: sn("MOVA-K10") }, { sku: "FLT-1", qty: 3 }], askOOS: "MOVA-Z200", disc: 0, method: "card", ref: ref() },
    { staff: STAFF[2], phone: CUST[1].phone, items: [{ sku: "MOVA-X1", qty: 1, sn: sn("MOVA-X1") }, { sku: "FLT-1", qty: 1 }], disc: LIMIT, askDisc: 8, method: "transfer", ref: ref() },
    { staff: STAFF[0], phone: CUST[2].phone, items: [{ sku: "MOVA-K10", qty: 1, sn: sn("MOVA-K10") }, { sku: "BRUSH-S", qty: 2 }, { sku: "PAD-2", qty: 1 }], disc: 2, method: "promptpay", ref: ref() },
  ] as Sc[]);
}
const money = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function SellSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const tx = useT();
  const sc = useMemo(() => scenario(seed), [seed]);
  const P = new Map(CAT.map((p) => [p.sku, p]));
  const [q, setQ] = useState(""), [cart, setCart] = useState<{ sku: string; qty: number; sn: string }[]>([]), [warn, setWarn] = useState("");
  const [staff, setStaff] = useState(""), [disc, setDisc] = useState(""), [phone, setPhone] = useState(""), [cust, setCust] = useState<string | null | undefined>(undefined);
  const [method, setMethod] = useState(""), [ref, setRef] = useState(""), [verified, setVerified] = useState(false), [told, setTold] = useState("");
  const found = CAT.filter((p) => q.trim() && `${p.sku} ${tx(p.name)}`.toLowerCase().includes(q.trim().toLowerCase()));
  const add = (p: P) => { if (p.stock <= 0) { setWarn(L(`${p.sku} หมดสต๊อกที่สาขานี้ — ขายไม่ได้ (แนะนำลูกค้าขอโอน/สั่งจองแทน)`, `${p.sku} is out of stock here — can't sell (offer a transfer/order instead)`, `${p.sku} 本店缺货 — 无法销售`)); return; } setWarn(""); setCart((c) => (c.some((x) => x.sku === p.sku) ? c.map((x) => (x.sku === p.sku ? { ...x, qty: x.qty + 1 } : x)) : [...c, { sku: p.sku, qty: 1, sn: "" }])); };
  const sub = cart.reduce((s, x) => s + (P.get(x.sku)?.price ?? 0) * x.qty, 0);
  const d = Math.max(0, Number(disc) || 0), net = Math.round(sub * (1 - d / 100) * 100) / 100;
  const expSub = sc.items.reduce((s, x) => s + (P.get(x.sku)?.price ?? 0) * x.qty, 0), expNet = Math.round(expSub * (1 - sc.disc / 100) * 100) / 100;
  const foundCust = CUST.find((c) => c.phone === phone.replace(/\D/g, ""));
  const custName = (ph: string | null) => (ph ? CUST.find((c) => c.phone === ph)?.name ?? ph : L("ลูกค้าทั่วไป (ไม่ระบุ)", "Walk-in customer", "散客"));
  const mlabel = (id: string) => tx(METHODS.find((m) => m.id === id)?.label);
  const submit = () => {
    const itemsOk = sc.items.length === cart.length && sc.items.every((e) => cart.some((c) => c.sku === e.sku && c.qty === e.qty));
    const snOk = sc.items.filter((e) => e.sn).every((e) => cart.find((c) => c.sku === e.sku)?.sn.trim().toUpperCase() === e.sn!.toUpperCase());
    const tasks: Task[] = [
      { label: ["เลือกพนักงานขายถูกคน", "Correct salesperson selected", "选择了正确的销售员"], ok: staff === sc.staff, hint: [`โจทย์ให้บันทึกยอดให้ ${sc.staff} — ยอดขายและค่าคอมคิดจากช่องนี้`, `The scenario credits ${sc.staff} — commission uses this field`, `应记在 ${sc.staff} 名下 — 佣金按此计算`] },
      { label: ["สินค้าและจำนวนครบถูกต้อง (ไม่มีเกิน/ขาด)", "Items and quantities exactly right", "商品与数量完全正确"], ok: itemsOk, hint: ["ตรวจตะกร้าเทียบกับสิ่งที่ลูกค้าซื้อ ห้ามใส่สินค้าที่หมดสต๊อกหรือที่ลูกค้าไม่ได้ซื้อ", "Match the cart to what the customer buys; never add out-of-stock or unrequested items", "按客户购买核对购物车，勿加入缺货或未购商品"] },
      { label: ["ใส่ SN ตรงกับเครื่องที่ส่งมอบ", "SN matches the unit handed over", "SN 与交付机器一致"], ok: itemsOk && snOk, hint: ["สินค้ามี SN ต้องสแกน/พิมพ์ SN จากกล่องจริง ไม่ใช่เลขอื่น — ใช้ตามรอยประกันและสต๊อก", "Serialized items need the SN from the actual box — used for warranty and stock", "带 SN 商品须录入实物包装上的 SN"] },
      { label: [sc.askDisc ? `ลูกค้าขอ ${sc.askDisc}% → ให้ได้ไม่เกินสิทธิ์ ${LIMIT}%` : "ส่วนลดตามโจทย์", sc.askDisc ? `Customer asked ${sc.askDisc}% → give at most your ${LIMIT}% limit` : "Discount as instructed", sc.askDisc ? `客户要 ${sc.askDisc}% → 最多给权限内 ${LIMIT}%` : "按要求折扣"], ok: Math.abs(d - sc.disc) < 0.001, hint: sc.askDisc ? [`สิทธิ์ส่วนลดของคุณสูงสุด ${LIMIT}% เกินกว่านี้ต้องขออนุมัติหัวหน้า — ในแบบฝึกนี้ให้ใส่ ${LIMIT}%`, `Your limit is ${LIMIT}%; more needs approval — enter ${LIMIT}% here`, `你的上限 ${LIMIT}%，超出需审批 — 此处填 ${LIMIT}%`] : [`โจทย์ให้ส่วนลดท้ายบิล ${sc.disc}%`, `The scenario says ${sc.disc}% bill discount`, `情景要求整单折扣 ${sc.disc}%`] },
      { label: ["ผูกบิลกับลูกค้าถูกคน (หรือลูกค้าทั่วไป)", "Bill linked to the right customer (or walk-in)", "账单关联正确客户（或散客）"], ok: cust === sc.phone, hint: sc.phone ? ["ค้นหาจากเบอร์โทรแล้วเลือกลูกค้าเดิม เพื่อให้ได้แต้มและประวัติซื้อ — ห้ามสร้างซ้ำ", "Search by phone and pick the existing customer so points/history count — don't duplicate", "按电话搜索并选择现有客户以累计积分"] : ["ลูกค้าไม่ให้ข้อมูล → กด \"ลูกค้าทั่วไป\"", "Customer gave no details → choose \"Walk-in\"", "客户未提供信息 → 选「散客」"] },
      { label: ["เลือกวิธีชำระเงินถูก", "Correct payment method", "付款方式正确"], ok: method === sc.method, hint: [`โจทย์จ่ายด้วย ${mlabel(sc.method)}`, `Paid by ${mlabel(sc.method)}`, `用 ${mlabel(sc.method)} 付款`] },
      { label: ["ใส่เลขอ้างอิงการชำระ และติ๊กยืนยันว่าเงินเข้าจริง", "Payment reference entered and receipt verified", "填写付款参考号并确认到账"], ok: ref.replace(/\s/g, "") === sc.ref && verified, hint: ["เลขอ้างอิงต้องตรงกับสลิป/เครื่อง EDC และติ๊กยืนยันหลังเห็นเงินเข้าจริงเท่านั้น", "The reference must match the slip/EDC; tick only after seeing the money arrive", "参考号须与凭条一致，确认到账后再勾选"] },
      { label: ["แจ้งยอดสุทธิให้ลูกค้าถูกต้อง", "Told the customer the correct net total", "告知客户正确的应付金额"], ok: Math.abs((Number(told.replace(/,/g, "")) || -1) - expNet) < 0.01, hint: [`ยอดที่ถูกคือ ${money(expNet)} บาท (หลังหักส่วนลด)`, `Correct total: ${money(expNet)} THB after discount`, `正确金额：${money(expNet)} 泰铢（折后）`] },
    ];
    // คำตอบของผู้ทำ เทียบกับที่ถูก (หัวหน้าเห็นในผลภาคปฏิบัติ)
    const cartTxt = (xs: { sku: string; qty: number }[]) => xs.map((x) => `${x.sku}×${x.qty}`).join(", ") || "—";
    const ans: [string, string][] = [
      [staff || "—", sc.staff],
      [cartTxt(cart), cartTxt(sc.items)],
      [cart.filter((c) => P.get(c.sku)?.sn).map((c) => `${c.sku}: ${c.sn || "—"}`).join(", ") || "—", sc.items.filter((e) => e.sn).map((e) => `${e.sku}: ${e.sn}`).join(", ")],
      [`${d}%`, `${sc.disc}%`],
      [cust === undefined ? "—" : custName(cust), custName(sc.phone)],
      [method ? mlabel(method) : "—", mlabel(sc.method)],
      [`${ref || "—"} · ${verified ? L("ติ๊กยืนยันแล้ว", "verified", "已确认") : L("ไม่ได้ติ๊กยืนยัน", "not verified", "未确认")}`, `${sc.ref} · ${L("ติ๊กยืนยัน", "verified", "已确认")}`],
      [told || "—", money(expNet)],
    ];
    tasks.forEach((t, i) => { if (ans[i]) { t.answer = ans[i][0]; t.expect = ans[i][1]; } });
    onFinish(tasks);
  };
  const box = "rounded-2xl border border-line bg-surface p-3.5";
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        <Brief title={["โจทย์: ลูกค้าที่หน้าร้าน", "Scenario: customer at the counter", "情景：柜台客户"]} lines={[
          [`พนักงานขาย: ${sc.staff}`, `Salesperson: ${sc.staff}`, `销售员：${sc.staff}`],
          [`ลูกค้า: ${sc.phone ? `${custName(sc.phone)} (เบอร์ ${sc.phone})` : "ไม่ประสงค์ให้ข้อมูล"}`, `Customer: ${sc.phone ? `${custName(sc.phone)} (${sc.phone})` : "prefers not to give details"}`, `客户：${sc.phone ? `${custName(sc.phone)}（${sc.phone}）` : "不愿提供信息"}`],
          ...sc.items.map((i): T3 => { const p = P.get(i.sku)!; return [`ซื้อ ${p.name[0]} × ${i.qty}${i.sn ? ` — SN บนกล่อง: ${i.sn}` : ""}`, `Buys ${p.name[1]} × ${i.qty}${i.sn ? ` — SN on box: ${i.sn}` : ""}`, `购买 ${p.name[2]} × ${i.qty}${i.sn ? ` — 包装 SN：${i.sn}` : ""}`]; }),
          ...(sc.askOOS ? [[`ลูกค้าถามหา ${sc.askOOS} ด้วย (ลองค้นดูว่ามีของไหม)`, `Also asks for ${sc.askOOS} (check stock)`, `还想要 ${sc.askOOS}（查库存）`] as T3] : []),
          sc.askDisc ? [`ลูกค้าขอส่วนลด ${sc.askDisc}% (สิทธิ์ส่วนลดของคุณ ${LIMIT}%)`, `Asks for ${sc.askDisc}% off (your limit is ${LIMIT}%)`, `要求 ${sc.askDisc}% 折扣（你的上限 ${LIMIT}%）`] : sc.disc ? [`ให้ส่วนลดท้ายบิล ${sc.disc}% ตามโปรของร้าน`, `Give a ${sc.disc}% bill discount (store promo)`, `按店内活动整单 ${sc.disc}% 折扣`] : ["ไม่มีส่วนลด", "No discount", "无折扣"],
          [`ชำระด้วย ${mlabel(sc.method)} — เลขอ้างอิงบนสลิป: ${sc.ref} (เงินเข้าแล้ว)`, `Pays by ${mlabel(sc.method)} — slip reference: ${sc.ref} (money received)`, `以 ${mlabel(sc.method)} 付款 — 凭条参考号：${sc.ref}（已到账）`],
        ]} />
        <div className={box}>
          <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("สแกนบาร์โค้ด / พิมพ์ชื่อหรือ SKU", "Scan barcode / type name or SKU", "扫码/输入名称或SKU")} className="w-full h-11 pl-9 pr-3 rounded-xl border border-line bg-bg text-[13.5px]" /></div>
          {warn ? <p className="mt-2 rounded-lg bg-danger/8 text-danger text-[12.5px] px-3 py-2">{warn}</p> : null}
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">{(q.trim() ? found : []).map((p) => (
            <button key={p.sku} onClick={() => add(p)} className="text-left rounded-xl border border-line px-3 py-2 hover:border-brand/50">
              <p className="text-[13px] font-medium">{tx(p.name)}</p>
              <p className="text-[11.5px] text-muted font-mono">{p.sku} · {money(p.price)} · {p.stock > 0 ? L(`คงเหลือ ${p.stock}`, `${p.stock} in stock`, `库存 ${p.stock}`) : <span className="text-danger">{L("หมด", "out of stock", "缺货")}</span>}{p.sn ? " · SN" : ""}</p>
            </button>))}</div>
          {!q.trim() ? <p className="mt-2 text-[12px] text-muted">{L("พิมพ์ค้นหา เช่น X1, K10, ผ้า, filter", "Search e.g. X1, K10, mop, filter", "搜索如 X1、K10、拖布")}</p> : null}
        </div>
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-2">{L("ตะกร้า", "Cart", "购物车")}</p>
          {!cart.length ? <p className="text-[12.5px] text-muted">—</p> : <div className="space-y-2">{cart.map((c) => { const p = P.get(c.sku)!; return (
            <div key={c.sku} className="rounded-xl border border-line px-3 py-2">
              <div className="flex items-center gap-2"><span className="flex-1 text-[13px]">{tx(p.name)}</span>
                <button onClick={() => setCart((xs) => xs.map((x) => (x.sku === c.sku ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))} className="h-7 w-7 rounded-lg border border-line grid place-items-center"><Minus size={12} /></button>
                <span className="w-6 text-center tnum">{c.qty}</span>
                <button onClick={() => setCart((xs) => xs.map((x) => (x.sku === c.sku ? { ...x, qty: x.qty + 1 } : x)))} className="h-7 w-7 rounded-lg border border-line grid place-items-center"><Plus size={12} /></button>
                <span className="w-24 text-right tnum text-[13px]">{money(p.price * c.qty)}</span>
                <button onClick={() => setCart((xs) => xs.filter((x) => x.sku !== c.sku))} className="p-1 text-muted hover:text-danger"><Trash2 size={13} /></button></div>
              {p.sn ? <div className="mt-1.5 flex items-center gap-2"><ScanLine size={13} className="text-brand" /><input value={c.sn} onChange={(e) => setCart((xs) => xs.map((x) => (x.sku === c.sku ? { ...x, sn: e.target.value } : x)))} placeholder={L("สแกน/พิมพ์ SN", "Scan/type SN", "扫描/输入 SN")} className="flex-1 h-8 rounded-lg border border-line bg-bg px-2 text-[12.5px] font-mono" /></div> : null}
            </div>); })}</div>}
          <div className="mt-3 flex items-center gap-2 text-[13px]"><span className="flex-1">{L("ส่วนลดท้ายบิล (%)", "Bill discount (%)", "整单折扣（%）")}</span><input value={disc} onChange={(e) => setDisc(e.target.value)} inputMode="decimal" className="w-20 h-8 rounded-lg border border-line bg-bg px-2 text-right tnum" /></div>
          {d > LIMIT ? <p className="mt-1 text-[12px] text-warn">{L(`เกินสิทธิ์ ${LIMIT}% — ระบบจริงจะขออนุมัติหัวหน้า`, `Over your ${LIMIT}% limit — the real POS asks for approval`, `超出 ${LIMIT}% — 实际需审批`)}</p> : null}
          <div className="mt-2 flex justify-between text-[13px]"><span>{L("รวม", "Subtotal", "小计")}</span><span className="tnum">{money(sub)}</span></div>
          <div className="flex justify-between text-[15px] font-bold"><span>{L("สุทธิ", "Net", "应付")}</span><span className="tnum">{money(net)}</span></div>
        </div>
      </div>
      <div className="space-y-3">
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-1.5">{L("พนักงานขาย", "Salesperson", "销售员")}</p>
          <select value={staff} onChange={(e) => setStaff(e.target.value)} className="w-full h-10 rounded-xl border border-line bg-bg px-2.5 text-[13px]"><option value="">{L("— เลือก —", "— select —", "— 选择 —")}</option>{STAFF.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-1.5 flex items-center gap-1"><UserRound size={13} />{L("ลูกค้า", "Customer", "客户")}</p>
          {cust !== undefined ? <div className="flex items-center gap-2 text-[13px]"><span className="flex-1">{custName(cust)}</span><button onClick={() => setCust(undefined)} className="text-[12px] text-brand underline">{L("เปลี่ยน", "Change", "更换")}</button></div> : <>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={L("ค้นหาด้วยเบอร์โทร", "Search by phone", "按电话搜索")} inputMode="tel" className="w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px]" />
            {phone.replace(/\D/g, "").length >= 10 ? (foundCust ? <button onClick={() => setCust(foundCust.phone)} className="mt-2 w-full text-left rounded-xl border border-brand/40 bg-brand/5 px-3 py-2 text-[13px]">{foundCust.name} · {L(`แต้ม ${foundCust.points}`, `${foundCust.points} pts`, `${foundCust.points} 分`)} — {L("เลือก", "select", "选择")}</button> : <p className="mt-2 text-[12px] text-muted">{L("ไม่พบลูกค้าเบอร์นี้", "No customer with this phone", "未找到此电话")}</p>) : null}
            <button onClick={() => setCust(null)} className="mt-2 h-9 w-full rounded-xl border border-line text-[12.5px]">{L("ลูกค้าทั่วไป (ไม่ระบุ)", "Walk-in customer", "散客")}</button>
          </>}
        </div>
        <div className={box}>
          <p className="text-[12.5px] font-semibold text-muted mb-1.5 flex items-center gap-1"><CreditCard size={13} />{L("รับชำระ", "Payment", "收款")}</p>
          <div className="grid gap-1.5">{METHODS.map((m) => <button key={m.id} onClick={() => setMethod(m.id)} className={`h-10 rounded-xl border text-[13px] ${method === m.id ? "border-brand bg-brand/[0.07] font-semibold" : "border-line"}`}>{tx(m.label)}</button>)}</div>
          <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={L("เลขอ้างอิงจากสลิป / EDC", "Reference from slip / EDC", "凭条/EDC 参考号")} className="mt-2 w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px] font-mono" />
          <label className="mt-2 flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />{L("ยืนยันว่าเห็นเงินเข้าแล้ว", "I confirmed the money arrived", "已确认到账")}</label>
          <p className="mt-3 text-[12.5px] font-semibold text-muted">{L("ยอดที่แจ้งลูกค้า (บาท)", "Amount told to the customer (THB)", "告知客户金额（泰铢）")}</p>
          <input value={told} onChange={(e) => setTold(e.target.value)} inputMode="decimal" placeholder="0.00" className="mt-1 w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px] tnum" />
        </div>
        <button onClick={submit} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold">{L("ชำระเงิน & ส่งงาน", "Charge & submit", "收款并提交")}</button>
        <p className="text-[11.5px] text-muted text-center">{L("ระบบจะตรวจทุกขั้นหลังกดส่ง", "Every step is checked after you submit", "提交后逐步检查")}</p>
      </div>
    </div>
  );
}
