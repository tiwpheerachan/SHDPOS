"use client";
// แบบฝึก: เพิ่มลูกค้า/สมาชิก — ค้นหาก่อนเสมอ · มีแล้ว = เลือกคนเดิม (ห้ามสร้างซ้ำ) · ใหม่ = กรอกเบอร์ 10 หลัก ชื่อ-นามสกุล วันเกิด ความยินยอม
import { useMemo, useState } from "react";
import { Search, UserPlus, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { Brief, pick, rng, type SimProps, type Task } from "./shell";

const DB = [{ phone: "0812345678", first: "มานี", last: "ใจดี" }, { phone: "0861112222", first: "วิไล", last: "สุขใจ" }];
type Sc = { exists: boolean; phoneSaid: string; phone: string; first: string; last: string; birth: string | null; consent: boolean };
function scenario(seed: number): Sc {
  const r = rng(seed);
  return pick(r, [
    { exists: false, phoneSaid: "081-555-0199", phone: "0815550199", first: "ปิยะ", last: "ศรีสุข", birth: "1995-04-12", consent: true },
    { exists: true, phoneSaid: "086 111 2222", phone: "0861112222", first: "วิไล", last: "สุขใจ", birth: null, consent: true },
    { exists: false, phoneSaid: "09-1234-5566", phone: "0912345566", first: "กมล", last: "พรหมดี", birth: null, consent: false },
    { exists: true, phoneSaid: "0812345678", phone: "0812345678", first: "มานี", last: "ใจดี", birth: null, consent: true },
  ] as Sc[]);
}

export function CustomerSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const sc = useMemo(() => scenario(seed), [seed]);
  const [q, setQ] = useState(""), [searched, setSearched] = useState(false), [mode, setMode] = useState<"" | "picked" | "new">(""), [picked, setPicked] = useState<string | null>(null);
  const [f, setF] = useState({ phone: "", first: "", last: "", birth: "", consent: false });
  const hit = DB.find((c) => c.phone === q.replace(/\D/g, ""));
  const doSearch = () => { setSearched(true); };
  const submit = () => {
    const ph = f.phone.replace(/\D/g, "");
    const tasks: Task[] = [
      { label: ["ค้นหาด้วยเบอร์โทรก่อนสร้างลูกค้าใหม่", "Searched by phone before creating", "新建前先按电话搜索"], ok: searched && q.replace(/\D/g, "") === sc.phone, hint: ["ค้นหาด้วยเบอร์ที่ลูกค้าบอกก่อนเสมอ (พิมพ์ขีด/เว้นวรรคได้ ระบบตัดให้) — กันรายชื่อซ้ำและแต้มแยกกัน", "Always search the phone the customer gives first — prevents duplicates and split points", "务必先搜索客户提供的电话 — 防止重复与积分分散"] },
      { label: [sc.exists ? "พบลูกค้าเดิม → เลือกคนเดิม ไม่สร้างใหม่" : "ไม่พบ → สร้างลูกค้าใหม่", sc.exists ? "Existing customer → selected, not duplicated" : "Not found → created a new customer", sc.exists ? "已有客户 → 选择而非重复创建" : "未找到 → 新建客户"], ok: sc.exists ? mode === "picked" && picked === sc.phone : mode === "new", hint: sc.exists ? ["ลูกค้ามีในระบบแล้ว การสร้างใหม่ทำให้ประวัติซื้อและแต้มแตกเป็น 2 คน", "They already exist; a new record splits history and points", "客户已存在，新建会拆分记录与积分"] : ["ค้นหาแล้วไม่พบ จึงกด \"เพิ่มลูกค้าใหม่\"", "Not found, so press \"New customer\"", "未找到，点击「新增客户」"] },
      ...(sc.exists ? [] : [
        { label: ["เบอร์โทร 10 หลัก ถูกต้อง", "Phone is the correct 10 digits", "电话为正确的 10 位"], ok: ph === sc.phone, hint: [`เบอร์ที่ถูกคือ ${sc.phone} (ขึ้นต้น 0 ครบ 10 หลัก)`, `Correct phone: ${sc.phone}`, `正确电话：${sc.phone}`] },
        { label: ["ชื่อ-นามสกุลถูกต้อง", "First and last name correct", "姓名正确"], ok: f.first.trim() === sc.first && f.last.trim() === sc.last, hint: [`ชื่อ ${sc.first} นามสกุล ${sc.last}`, `First ${sc.first}, last ${sc.last}`, `名 ${sc.first} 姓 ${sc.last}`] },
        { label: [sc.birth ? "ใส่วันเกิดตามที่ลูกค้าบอก" : "ไม่ใส่วันเกิดเมื่อลูกค้าไม่ได้ให้", sc.birth ? "Birthday entered as given" : "No birthday when not given", sc.birth ? "按客户提供填写生日" : "未提供则不填生日"], ok: sc.birth ? f.birth === sc.birth : !f.birth, hint: ["กรอกเฉพาะข้อมูลที่ลูกค้าให้จริง ห้ามเดา", "Enter only what the customer actually gave", "只填写客户实际提供的信息"] },
        { label: [sc.consent ? "ลูกค้ายินยอมรับข่าวสาร → ติ๊ก" : "ลูกค้าไม่ยินยอม → ไม่ติ๊ก", sc.consent ? "Customer consented → ticked" : "Customer declined → not ticked", sc.consent ? "客户同意 → 勾选" : "客户拒绝 → 不勾选"], ok: f.consent === sc.consent, hint: ["ความยินยอม (PDPA) ต้องตรงกับที่ลูกค้าบอกจริง", "Consent (PDPA) must match what the customer said", "同意（PDPA）须与客户意愿一致"] },
      ] as Task[]),
    ];
    onFinish(tasks);
  };
  const inp = "w-full h-10 rounded-xl border border-line bg-bg px-3 text-[13px]";
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-3">
        <Brief title={["โจทย์: ลูกค้าอยากสมัครสมาชิกสะสมแต้ม", "Scenario: customer wants to join the points program", "情景：客户想注册会员"]} lines={[
          [`ลูกค้าบอกเบอร์ "${sc.phoneSaid}"`, `Customer says their phone is "${sc.phoneSaid}"`, `客户提供电话「${sc.phoneSaid}」`],
          [`ชื่อ ${sc.first} นามสกุล ${sc.last}`, `Name: ${sc.first} ${sc.last}`, `姓名：${sc.first} ${sc.last}`],
          sc.birth ? [`วันเกิด ${sc.birth}`, `Birthday ${sc.birth}`, `生日 ${sc.birth}`] : ["ลูกค้าไม่สะดวกบอกวันเกิด", "Prefers not to give a birthday", "不愿提供生日"],
          sc.consent ? ["ยินยอมรับโปรโมชันทาง SMS/LINE", "Agrees to receive promotions", "同意接收促销"] : ["ไม่ต้องการรับข่าวสาร", "Does not want promotions", "不想接收促销"],
        ]} />
        <div className="rounded-2xl border border-line bg-surface p-3.5">
          <p className="text-[12.5px] font-semibold text-muted mb-1.5">{L("ค้นหาลูกค้า", "Find customer", "查找客户")}</p>
          <div className="flex gap-2"><input value={q} onChange={(e) => { setQ(e.target.value); setSearched(false); }} placeholder={L("เบอร์โทร", "Phone", "电话")} className={inp} /><button onClick={doSearch} className="h-10 px-3 rounded-xl border border-line inline-flex items-center gap-1 text-[13px]"><Search size={14} />{L("ค้นหา", "Search", "搜索")}</button></div>
          {searched ? (hit ? <button onClick={() => { setMode("picked"); setPicked(hit.phone); }} className={`mt-2 w-full text-left rounded-xl border px-3 py-2 text-[13px] ${picked === hit.phone ? "border-ok bg-ok/5" : "border-brand/40"}`}>{picked === hit.phone ? <Check size={13} className="inline text-ok mr-1" /> : null}{hit.first} {hit.last} · {hit.phone} — {L("เลือกลูกค้าคนนี้", "select this customer", "选择此客户")}</button>
            : <p className="mt-2 text-[12.5px] text-muted">{L("ไม่พบลูกค้าเบอร์นี้", "No customer with this phone", "未找到此电话")}</p>) : null}
          <button onClick={() => { setMode("new"); setPicked(null); }} className={`mt-2 h-9 w-full rounded-xl border text-[12.5px] inline-flex items-center justify-center gap-1.5 ${mode === "new" ? "border-brand bg-brand/[0.07]" : "border-line"}`}><UserPlus size={14} />{L("เพิ่มลูกค้าใหม่", "New customer", "新增客户")}</button>
        </div>
      </div>
      <div className="space-y-3">
        {mode === "new" ? (
          <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
            <p className="text-[12.5px] font-semibold text-muted">{L("ข้อมูลลูกค้าใหม่", "New customer details", "新客户信息")}</p>
            <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder={L("เบอร์โทร *", "Phone *", "电话 *")} className={inp} inputMode="tel" />
            <div className="grid grid-cols-2 gap-2"><input value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} placeholder={L("ชื่อ *", "First name *", "名 *")} className={inp} /><input value={f.last} onChange={(e) => setF({ ...f, last: e.target.value })} placeholder={L("นามสกุล", "Last name", "姓")} className={inp} /></div>
            <label className="block text-[12px] text-muted">{L("วันเกิด (ไม่บังคับ)", "Birthday (optional)", "生日（可选）")}<input type="date" value={f.birth} onChange={(e) => setF({ ...f, birth: e.target.value })} className={`${inp} mt-1`} /></label>
            <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />{L("ลูกค้ายินยอมรับข่าวสาร/โปรโมชัน", "Customer consents to promotions", "客户同意接收促销")}</label>
          </div>) : <div className="rounded-2xl border border-dashed border-line p-6 text-center text-[12.5px] text-muted">{mode === "picked" ? L("เลือกลูกค้าเดิมแล้ว — กดส่งงานได้", "Existing customer selected — submit", "已选现有客户 — 可提交") : L("ค้นหาก่อน แล้วเลือกลูกค้าเดิม หรือกด \"เพิ่มลูกค้าใหม่\"", "Search first, then pick the existing customer or press \"New customer\"", "先搜索，再选现有客户或新增")}</div>}
        <button onClick={submit} disabled={!mode} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold disabled:opacity-40">{L("บันทึก & ส่งงาน", "Save & submit", "保存并提交")}</button>
      </div>
    </div>
  );
}
