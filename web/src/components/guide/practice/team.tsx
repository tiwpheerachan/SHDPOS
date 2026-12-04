"use client";
// แบบฝึก: เพิ่มพนักงานใหม่ & ตั้งสิทธิ์ — ตำแหน่ง · สาขา · เพดานส่วนลด · สิทธิ์ทีละข้อ (อนุญาต / ต้องขออนุมัติ / ห้าม) ตามโจทย์ ไม่ให้เกินความจำเป็น
import { useMemo, useState } from "react";
import { UserPlus } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import type { T3 } from "@/lib/guide/types";
import { Brief, pick, rng, useT, type SimProps, type Task } from "./shell";

type Eff = "allow" | "approval" | "deny";
const PERMS: [string, T3][] = [
  ["sell", ["ขายสินค้า", "Sell", "销售"]], ["discount", ["ให้ส่วนลด", "Give discounts", "折扣"]], ["void", ["ยกเลิกบิล", "Void bills", "作废单据"]], ["return", ["คืนสินค้า", "Returns", "退货"]],
  ["count", ["นับสต๊อก", "Stock count", "盘点"]], ["receive", ["รับโอนสินค้า", "Receive transfers", "收货"]], ["adjust", ["ปรับสต๊อก", "Adjust stock", "调整库存"]], ["cost", ["ดูต้นทุน/กำไร", "See cost/profit", "查看成本/利润"]],
];
type Sc = { name: string; role: string; branch: string; limit: number; perms: Record<string, Eff>; story: T3[] };
function scenario(seed: number): Sc {
  const r = rng(seed);
  return pick(r, [
    { name: "น้องดาว", role: "staff", branch: "MOVA-RANGSIT", limit: 5, perms: { sell: "allow", discount: "allow", void: "approval", return: "approval", count: "allow", receive: "allow", adjust: "deny", cost: "deny" },
      story: [["พนักงานขายใหม่ ประจำสาขา MOVA-RANGSIT", "New salesperson at MOVA-RANGSIT", "MOVA-RANGSIT 新销售员"], ["ให้ส่วนลดได้เองไม่เกิน 5%", "May discount up to 5% on their own", "可自行折扣至 5%"], ["ยกเลิกบิลและคืนสินค้าต้องขออนุมัติหัวหน้า", "Voids and returns need manager approval", "作废与退货需主管审批"], ["นับสต๊อกและรับโอนได้ แต่ห้ามปรับสต๊อก และห้ามเห็นต้นทุน", "Can count and receive stock, but no adjustments and no cost visibility", "可盘点收货，禁止调库存与查看成本"]] },
    { name: "พี่ต้น", role: "supervisor", branch: "DREAME-SEACON", limit: 10, perms: { sell: "allow", discount: "allow", void: "allow", return: "allow", count: "allow", receive: "allow", adjust: "approval", cost: "deny" },
      story: [["หัวหน้าสาขาคนใหม่ DREAME-SEACON", "New branch supervisor at DREAME-SEACON", "DREAME-SEACON 新店长"], ["ส่วนลดได้ถึง 10%", "Discounts up to 10%", "折扣至 10%"], ["ยกเลิกบิลและคืนสินค้าได้เอง", "Can void and process returns directly", "可直接作废与退货"], ["ปรับสต๊อกต้องขออนุมัติ · ยังไม่ให้เห็นต้นทุน", "Stock adjustments need approval · no cost visibility yet", "调库存需审批 · 暂不可看成本"]] },
    { name: "น้องฟ้า", role: "staff", branch: "ANKER-RAMA9", limit: 0, perms: { sell: "allow", discount: "deny", void: "approval", return: "approval", count: "allow", receive: "deny", adjust: "deny", cost: "deny" },
      story: [["พนักงาน part-time สาขา ANKER-RAMA9", "Part-time staff at ANKER-RAMA9", "ANKER-RAMA9 兼职员工"], ["ห้ามให้ส่วนลดเอง (เพดาน 0%)", "No discounts at all (0% limit)", "不得给折扣（0%）"], ["ยกเลิกบิล/คืนสินค้า ต้องขออนุมัติ", "Voids/returns need approval", "作废/退货需审批"], ["นับสต๊อกได้อย่างเดียว ไม่รับโอน ไม่ปรับสต๊อก ไม่เห็นต้นทุน", "Count stock only — no receiving, adjusting or cost", "只可盘点"]] },
  ] as Sc[]);
}

export function TeamSim({ seed, onFinish }: SimProps) {
  const { L } = useI18n();
  const tx = useT();
  const sc = useMemo(() => scenario(seed), [seed]);
  const [role, setRole] = useState(""), [branch, setBranch] = useState(""), [limit, setLimit] = useState(""), [perms, setPerms] = useState<Record<string, Eff>>(Object.fromEntries(PERMS.map(([k]) => [k, "deny"])));
  const effL = (e: Eff) => (e === "allow" ? L("อนุญาต", "Allow", "允许") : e === "approval" ? L("ขออนุมัติ", "Approval", "需审批") : L("ห้าม", "Deny", "禁止"));
  const submit = () => {
    const wrong = PERMS.filter(([k]) => perms[k] !== sc.perms[k]);
    const tasks: Task[] = [
      { label: ["ตำแหน่งถูกต้อง", "Correct role", "角色正确"], ok: role === sc.role, hint: [`ตำแหน่งตามโจทย์: ${sc.role === "staff" ? "พนักงาน" : "หัวหน้า"}`, `Role: ${sc.role}`, `角色：${sc.role}`] },
      { label: ["สาขาประจำถูกต้อง", "Correct home branch", "所属门店正确"], ok: branch === sc.branch, hint: [`สาขา ${sc.branch}`, `Branch ${sc.branch}`, `门店 ${sc.branch}`] },
      { label: ["เพดานส่วนลดถูกต้อง", "Correct discount limit", "折扣上限正确"], ok: Number(limit) === sc.limit && limit !== "", hint: [`เพดาน ${sc.limit}% — เกินนี้ระบบจะขออนุมัติให้อัตโนมัติ`, `Limit ${sc.limit}% — above it the POS asks for approval`, `上限 ${sc.limit}%`] },
      ...PERMS.map(([k, t]): Task => ({ label: [`สิทธิ์ "${t[0]}" ถูกต้อง`, `"${t[1]}" permission correct`, `「${t[2]}」权限正确`], ok: perms[k] === sc.perms[k], hint: [`โจทย์ให้ "${effL(sc.perms[k])}"${sc.perms[k] === "deny" && k === "cost" ? " — ข้อมูลต้นทุนเป็นความลับ ให้เฉพาะคนที่จำเป็น" : ""}`, `Should be "${effL(sc.perms[k])}"`, `应为「${effL(sc.perms[k])}」`] })),
      { label: ["ไม่ให้สิทธิ์เกินความจำเป็น", "No more access than needed", "未超出必要权限"], ok: !wrong.some(([k]) => (perms[k] === "allow" && sc.perms[k] !== "allow") || (perms[k] === "approval" && sc.perms[k] === "deny")), hint: ["หลักสำคัญ: ให้สิทธิ์น้อยที่สุดที่ทำงานได้ — เพิ่มทีหลังง่ายกว่าตามแก้ความเสียหาย", "Least privilege: give the minimum — adding later is easier than fixing damage", "最小权限原则"] },
    ];
    onFinish(tasks);
  };
  const sel = "w-full h-10 rounded-xl border border-line bg-bg px-2.5 text-[13px]";
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <Brief title={[`โจทย์: เพิ่ม ${sc.name} เข้าระบบ`, `Scenario: add ${sc.name}`, `情景：添加 ${sc.name}`]} lines={sc.story} />
      <div className="space-y-3">
        <div className="rounded-2xl border border-line bg-surface p-3.5 space-y-2.5">
          <p className="text-[13px] font-semibold flex items-center gap-1.5"><UserPlus size={14} className="text-brand" />{sc.name}</p>
          <div className="grid grid-cols-3 gap-2">
            <select value={role} onChange={(e) => setRole(e.target.value)} className={sel}><option value="">{L("ตำแหน่ง…", "Role…", "角色…")}</option><option value="staff">{L("พนักงาน", "Staff", "员工")}</option><option value="supervisor">{L("หัวหน้า", "Supervisor", "主管")}</option><option value="manager">{L("ผู้จัดการ", "Manager", "经理")}</option></select>
            <select value={branch} onChange={(e) => setBranch(e.target.value)} className={sel}><option value="">{L("สาขา…", "Branch…", "门店…")}</option>{["MOVA-RANGSIT", "DREAME-SEACON", "ANKER-RAMA9"].map((b) => <option key={b}>{b}</option>)}</select>
            <input value={limit} onChange={(e) => setLimit(e.target.value)} inputMode="numeric" placeholder={L("ส่วนลดสูงสุด %", "Max discount %", "最高折扣%")} className={sel} />
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3.5">
          <p className="text-[12.5px] font-semibold text-muted mb-2">{L("สิทธิ์ (กดเพื่อสลับ อนุญาต → ขออนุมัติ → ห้าม)", "Permissions (click to cycle Allow → Approval → Deny)", "权限（点击切换 允许→审批→禁止）")}</p>
          <div className="grid gap-1.5 sm:grid-cols-2">{PERMS.map(([k, t]) => { const e = perms[k]; return (
            <button key={k} onClick={() => setPerms((p) => ({ ...p, [k]: e === "allow" ? "approval" : e === "approval" ? "deny" : "allow" }))} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[13px] text-left">
              <span className="flex-1">{tx(t)}</span>
              <span className={`px-2 py-0.5 rounded-full text-[11px] ${e === "allow" ? "bg-ok/12 text-ok" : e === "approval" ? "bg-warn/15 text-warn" : "bg-surface2 text-muted"}`}>{effL(e)}</span>
            </button>); })}</div>
        </div>
        <button onClick={submit} disabled={!role || !branch} className="w-full h-12 rounded-2xl bg-brand text-white text-[14px] font-semibold disabled:opacity-40">{L("บันทึก & ส่งงาน", "Save & submit", "保存并提交")}</button>
      </div>
    </div>
  );
}
