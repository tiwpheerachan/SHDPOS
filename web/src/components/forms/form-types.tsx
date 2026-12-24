"use client";
// ไอคอนและเมนูชนิดคำถาม (หน้าสร้างฟอร์ม)
import { useRef, useState } from "react";
import { AlignLeft, CalendarDays, Calculator, Camera, ChevronDown, CircleCheck, CircleDot, Clock, Hash, Heading, Image as ImageIcon, List, Sigma, SquareCheck, Star, Tag, Type, UserRound } from "lucide-react";
import { AnchoredPopover } from "@/components/ui/anchored-popover";
import { useL } from "@/lib/i18n/provider";
import { NOT_PUBLIC, type FieldType, type Visibility } from "@/lib/forms";
import { typeText, type Lx } from "./form-text";

const ICON: Record<FieldType, typeof Type> = { section: Heading, note: AlignLeft, image: ImageIcon, check: CircleCheck, score: Star, choice: CircleDot, multi: SquareCheck, number: Hash, text: Type, list: List, date: CalendarDays, time: Clock, person: UserRound, photo: Camera, auto: Calculator, fixed: Tag, calc: Sigma };
export function TypeIcon({ t, size = 16, className }: { t: FieldType; size?: number; className?: string }) { const I = ICON[t]; return <I size={size} className={className} aria-hidden />; }
export const TYPE_GROUPS: { key: string; name: (L: Lx) => string; types: FieldType[] }[] = [
  { key: "ask", name: (L) => L("คำถาม", "Questions", "问题"), types: ["text", "choice", "multi", "number", "date", "time", "person", "list"] },
  { key: "rate", name: (L) => L("ประเมินและหลักฐาน", "Checks and evidence", "评估与凭证"), types: ["check", "score", "photo"] },
  { key: "sys", name: (L) => L("พนักงานไม่ต้องกรอก", "Nothing for staff to fill in", "员工无需填写"), types: ["auto", "fixed", "calc"] },
  { key: "content", name: (L) => L("เนื้อหา", "Content", "内容"), types: ["section", "note", "image"] },
];
const typeHelp = (t: FieldType, L: Lx) => ({ text: L("สั้น ยาว เบอร์โทร อีเมล ลิงก์", "Short, long, phone, email, link", "短/长文字、电话、邮箱、链接"), choice: L("แสดงเป็นรายการเลื่อนลงได้", "Can show as a dropdown", "可显示为下拉列表"), person: L("เลือกจากรายชื่อในสาขา", "Pick from branch staff", "从门店员工中选择"), fixed: L("เช่น เป้า งบ ใส่ค่าต่างกันแต่ละสาขาได้", "e.g. a target or budget; can differ by branch", "如目标、预算，可按门店设置"), calc: L("คิดจากช่องอื่นตามสูตรของคุณ", "Worked out from other cells by your formula", "按您的公式由其他单元格计算"), auto: L("ยอดขาย บิล ลูกค้าเข้าร้าน", "Sales, bills, visitors", "销售额、单数、客流"), check: L("ให้คะแนนได้ บังคับรูปเมื่อไม่ผ่าน", "Scored; photo if it fails", "可计分，不合格须附照片") } as Partial<Record<FieldType, string>>)[t];

export function TypeMenu({ pick, vis, layout = "standard", now }: { pick: (t: FieldType) => void; vis: Visibility; layout?: string; now?: FieldType }) {
  const L = useL();
  return <div className="min-h-0 overflow-y-auto overscroll-contain p-1.5">{TYPE_GROUPS.map((g) => <div key={g.key} role="group" aria-label={g.name(L)}><p className="px-2.5 pt-2 pb-1 text-[11.5px] text-muted">{g.name(L)}</p>
    {g.types.map((t) => { const off = vis === "public" && NOT_PUBLIC.includes(t); return <button key={t} type="button" disabled={off} aria-current={now === t || undefined} onClick={() => pick(t)} className={`w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-left disabled:opacity-45 ${now === t ? "bg-brand/10" : "enabled:hover:bg-surface2"}`}><TypeIcon t={t} className="text-muted shrink-0" /><span className="min-w-0"><span className="block text-[13.5px]">{typeText(t, L)}</span>{off || typeHelp(t, L) ? <span className="block text-[11.5px] text-muted">{off ? L("ใช้กับฟอร์มสาธารณะไม่ได้", "Not available on public forms", "公开表单不可用") : typeHelp(t, L)}</span> : null}</span></button>; })}</div>)}</div>;
}
export function TypePicker({ value, onChange, vis }: { value: FieldType; onChange: (t: FieldType) => void; vis: Visibility }) {
  const L = useL(), ref = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false);
  return <><button ref={ref} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={L("ชนิดคำถาม", "Question type", "题型")} onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-2 h-10 rounded-xl border border-line bg-surface px-3 text-[13px] hover:bg-surface2"><TypeIcon t={value} className="text-brand" />{typeText(value, L)}<ChevronDown size={14} className="text-muted" /></button>
    <AnchoredPopover open={open} anchor={ref} onClose={() => setOpen(false)} width={270} label={L("ชนิดคำถาม", "Question type", "题型")}><TypeMenu now={value} vis={vis} pick={(t) => { setOpen(false); if (t !== value) onChange(t); }} /></AnchoredPopover></>;
}
