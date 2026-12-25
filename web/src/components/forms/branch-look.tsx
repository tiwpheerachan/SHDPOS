"use client";
// ดูแบบฟอร์มในมุมของสาขาหนึ่งก่อนส่ง — เลือกสาขา/วัน แล้วเห็นทั้งหน้ากรอกและใบผลลัพธ์ด้วยข้อมูลของสาขานั้นจริง · ไม่มีอะไรถูกบันทึก
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Drawer, Skeleton } from "@/components/ui";
import { DropdownFilter } from "@/components/admin/dropdown-filter";
import { GlassTabs } from "@/components/work/count-shared";
import { lazyView } from "@/components/ui/lazy-view";
import { useL } from "@/lib/i18n/provider";
import { bkkToday, dayNum, dayStr } from "@/lib/count-schedule";
import type { BranchLook } from "@/lib/form-look";
import { api, errText } from "./form-text";
import { TryForm, useTry } from "./try-form";

const ResultPreview = lazyView(() => import("./result-preview").then((m) => m.ResultPreview));
type B = { id: string; name: string; brands: string[]; active: boolean };
export const sellsBrand = (b: B, brand: string | null | undefined) => !brand || !b.brands.length || b.brands.includes(brand);

/** โหลดข้อมูลของสาขา · form ว่าง = ร่างในหน้าสร้างฟอร์ม */
export function useBranchLook(form: string | null, branch: string, day: string) {
  const [look, setLook] = useState<BranchLook | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    setErr(""); if (!branch) { setLook(null); setBusy(false); return; } let on = true; setBusy(true);
    api<BranchLook>(`/api/forms/preview?branch_id=${branch}&day=${day}${form ? `&form_id=${form}` : ""}`).then((x) => { if (on) setLook(x); }).catch((e) => { if (on) { setErr(errText(e)); setLook(null); } }).finally(() => { if (on) setBusy(false); });
    return () => { on = false; };
  }, [form, branch, day]);
  return { look, err, busy };
}

export function LookBar({ branches, branch, setBranch, day, setDay, busy, err, look, sample }: { branches: B[]; branch: string; setBranch: (id: string) => void; day: string; setDay: (d: string) => void; busy: boolean; err: string; look: BranchLook | null; /** กลับไปใช้ข้อมูลสมมติได้ */ sample?: boolean }) {
  const L = useL(), today = bkkToday(), one = branches.length === 1 && !sample;
  return (
    <div className="space-y-1.5">
      <div data-guide="form-look" className="flex flex-wrap items-center gap-2 text-[13px]">
        {one ? <b className="font-medium">{branches[0].name}</b> : <DropdownFilter single label={L("ดูแบบของสาขา", "View as branch", "按门店查看")} options={branches.map((b) => ({ value: b.id, label: b.name }))} selected={branch ? [branch] : []} allLabel={L("ข้อมูลสมมติ", "sample data", "示例数据")} onChange={(v) => { const id = v[v.length - 1] ?? ""; if (id || sample) setBranch(id); }} width={320} />}
        {branch ? <input type="date" value={day} min={dayStr(dayNum(today) - 92)} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label={L("ข้อมูลของวันที่", "Data for", "数据日期")} className="input h-9 w-[150px] text-[13px]" /> : null}
        {branch && sample ? <Button size="sm" variant="ghost" onClick={() => setBranch("")}>{L("ใช้ข้อมูลสมมติ", "Use sample data", "使用示例数据")}</Button> : null}
        {busy ? <Loader2 size={15} className="animate-spin text-muted" aria-label={L("กำลังโหลด", "Loading", "加载中")} /> : null}
      </div>
      {err ? <p role="alert" className="text-[13px] text-danger">{err}</p> : null}
      {look && !busy && !look.money ? <p className="text-[12.5px] text-muted">{L("บัญชีนี้ไม่มีสิทธิ์ดูยอดขายของสาขา ช่องยอดขายจึงเป็นขีด", "Your account can't see this branch's sales, so those cells show a dash", "你的账号无权查看该门店销售额，相关单元格显示为横线")}</p> : null}
    </div>
  );
}

/** แผงขวา: ฟอร์มที่บันทึกแล้ว ในมุมของสาขาที่เลือก */
export function FormLookDrawer({ form, brand, branches, first, onClose, action }: { form: { id: string; name: string; brand_id: string | null }; /** ชื่อแบรนด์ของฟอร์ม */ brand: string; branches: B[]; first?: string; onClose: () => void; action?: React.ReactNode }) {
  const L = useL(), list = branches.filter((b) => b.active && sellsBrand(b, form.brand_id)), [branch, setBranch] = useState(() => (list.find((b) => b.id === first) ?? list[0])?.id ?? ""), [day, setDay] = useState(bkkToday()), [tab, setTab] = useState<"fill" | "result">("fill");
  const { look, err, busy } = useBranchLook(form.id, branch, day), t = useTry(), f = look?.form ?? null;
  return (
    <Drawer open onClose={onClose} width="xl" sizeKey="form-sheet" title={form.name} subtitle={L("ตัวอย่างก่อนส่ง ลองกรอกได้ ไม่มีอะไรถูกบันทึก", "Preview before sending. Try it; nothing is saved.", "发送前预览，可试填，不会保存")} footer={action ? <div className="flex w-full justify-end gap-2"><Button variant="ghost" onClick={onClose}>{L("ปิด", "Close", "关闭")}</Button>{action}</div> : undefined}>
      <div className="p-5 sm:p-7 space-y-5">
        {list.length ? <LookBar branches={list} branch={branch} setBranch={setBranch} day={day} setDay={setDay} busy={busy} err={err} look={look} /> : <p className="text-[13.5px] text-muted">{L("ไม่มีสาขาที่ใช้ฟอร์มนี้ได้", "No branch can use this form", "没有门店可使用此表单")}</p>}
        {f && look ? <>
          {look.to ? <p className="text-[13px]"><span className="text-muted">{L("ผลของสาขานี้ส่งให้", "This branch's result goes to", "该门店结果发送给")}</span> {[...look.to.names, ...(look.to.assigner ? [L("คนที่สั่งงาน", "whoever assigned it", "分派人")] : [])].join(", ") || L("ยังไม่ได้ตั้ง พนักงานเลือกเองได้ตอนกรอก", "nobody yet; staff can choose when filling in", "尚未设置，员工填写时可自行选择")}</p> : null}
          <GlassTabs size="sm" value={tab} onChange={setTab} items={[{ key: "fill", label: L("หน้าที่พนักงานกรอก", "What staff fill in", "员工填写页") }, { key: "result", label: L("ผลลัพธ์หลังส่ง", "Result after submitting", "提交后的结果") }]} />
          {tab === "fill" ? <TryForm d={f} t={t} look={look} brand={brand} /> : <ResultPreview d={f} answers={t.answers} files={t.files} brand={brand} look={look} />}
        </> : busy ? <div className="space-y-3"><Skeleton className="h-10" /><Skeleton className="h-64" /></div> : null}
      </div>
    </Drawer>
  );
}
