"use client";
// พนักงานเลือกเองว่าจะกรอกฟอร์มไหน — ค้นหา ดูแบบของสาขาตัวเองก่อน แล้วค่อยเริ่ม · งานที่มีอยู่ในตารางวันนี้พาไปงานเดิม ไม่เปิดซ้ำ
import { useState } from "react";
import { ChevronRight, Eye, Search } from "lucide-react";
import { Button, Drawer } from "@/components/ui";
import { useL } from "@/lib/i18n/provider";
import type { FormRun } from "@/lib/forms";
import { FormLookDrawer } from "./branch-look";
import { dayText } from "./form-text";

export type StoreForm = { id: string; name: string; description: string; brand_id: string | null; questions?: number; photos?: number; layout?: string };
export function FormPick({ forms, runs, today, branch, busy, start, open, onClose }: { forms: StoreForm[]; runs: FormRun[]; today: string; branch: { id: string; name: string }; busy: string; start: (id: string) => void; open: (run: string) => void; onClose: () => void }) {
  const L = useL(), [q, setQ] = useState(""), [see, setSee] = useState<StoreForm | null>(null);
  const info = (f: StoreForm) => { const mine = runs.filter((r) => r.form_id === f.id && r.by), last = mine.map((r) => r.run_date).sort().pop() ?? null; return { times: mine.length, last, due: runs.find((r) => r.form_id === f.id && r.run_date === today && ["open", "overdue", "returned", "upcoming"].includes(r.phase)) ?? null }; };
  // ฟอร์มที่สาขานี้ใช้บ่อยอยู่บน
  const rows = forms.map((f) => ({ f, x: info(f) })).filter(({ f }) => !q.trim() || `${f.name} ${f.description}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.x.times - a.x.times || a.f.name.localeCompare(b.f.name));
  const go = (f: StoreForm, due: FormRun | null) => (due ? open(due.id) : start(f.id)), label = (due: FormRun | null) => (due ? L("ทำงานของวันนี้", "Do today's task", "完成今日任务") : L("เริ่มกรอก", "Start", "开始填写"));
  return (
    <Drawer open onClose={onClose} width="lg" title={L("เลือกแบบฟอร์มที่จะกรอก", "Choose a form to fill in", "选择要填写的表单")} subtitle={branch.name}>
      <div className="p-5 space-y-4">
        {forms.length > 5 ? <label className="flex items-center gap-2 h-10 rounded-xl border border-line px-3 text-muted"><Search size={15} aria-hidden /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={L("ค้นหาแบบฟอร์ม", "Search forms", "搜索表单")} aria-label={L("ค้นหาแบบฟอร์ม", "Search forms", "搜索表单")} className="flex-1 bg-transparent outline-none text-[14px] text-ink" /></label> : null}
        <ul data-guide="form-pick-list" className="divide-y divide-line">{rows.map(({ f, x }) => (
          <li key={f.id} className="py-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex-1 min-w-[220px]"><p className="text-[14.5px] font-medium">{f.name}</p>{f.description ? <p className="text-[12.5px] text-muted line-clamp-2">{f.description}</p> : null}
              <p className="text-[12.5px] text-muted mt-0.5">{[L(`${f.questions ?? 0} ข้อ`, `${f.questions ?? 0} questions`, `${f.questions ?? 0} 题`), f.photos ? L(`ถ่ายรูป ${f.photos} ข้อ`, `${f.photos} with photos`, `${f.photos} 题需拍照`) : "", f.layout === "daily_sales" ? L("ยอดขายมาเอง", "sales filled in for you", "销售额自动填写") : "", x.last ? L(`กรอกล่าสุด ${dayText(x.last, L)}`, `last ${dayText(x.last, L)}`, `最近 ${dayText(x.last, L)}`) : ""].filter(Boolean).join(" · ")}</p>
              {x.due ? <p className="text-[12.5px] text-warn mt-0.5">{L("มีอยู่ในตารางวันนี้แล้ว", "Already on today's schedule", "今日计划中已有")}</p> : null}</div>
            <Button size="sm" variant="ghost" onClick={() => setSee(f)}><Eye size={14} />{L("ดูก่อน", "Preview", "预览")}</Button>
            <Button size="sm" variant="primary" loading={busy === f.id} disabled={!!busy} onClick={() => go(f, x.due)}>{label(x.due)}<ChevronRight size={14} /></Button>
          </li>))}{rows.length ? null : <li className="py-8 text-center text-[13.5px] text-muted">{L("ไม่พบแบบฟอร์มนี้", "No matching form", "未找到表单")}</li>}</ul>
      </div>
      {see ? <FormLookDrawer form={see} brand="" branches={[{ ...branch, brands: [], active: true }]} first={branch.id} onClose={() => setSee(null)} action={<Button variant="primary" loading={busy === see.id} disabled={!!busy} onClick={() => go(see, info(see).due)}>{label(info(see).due)}</Button>} /> : null}
    </Drawer>
  );
}
