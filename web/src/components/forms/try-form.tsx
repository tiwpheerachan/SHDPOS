"use client";
// ลองตอบแบบฟอร์มโดยไม่บันทึก — ใช้ทั้งหน้าสร้างฟอร์มและตอนดูฟอร์มในมุมของสาขา
import { useEffect, useMemo, useRef, useState } from "react";
import { useL } from "@/lib/i18n/provider";
import { bkkToday } from "@/lib/count-schedule";
import { CONTENT, type Answer, type Answers, type FormFile } from "@/lib/forms";
import { sampleAuto, sampleFields, sampleReport } from "@/lib/form-result";
import { lookAnswers, lookAuto, lookFields, type BranchLook, type LookForm } from "@/lib/form-look";
import { uuidv4 } from "@/lib/uuid";
import { DailyFill, belowSheet } from "./daily-fill";
import { FormBody } from "./form-body";
import { assetUrl } from "./form-text";

export type TryState = { answers: Answers; files: FormFile[]; answer: (id: string, a: Answer) => void; upload: (id: string, l: File[]) => void; remove: (f: FormFile) => void; clear: () => void };
/** คำตอบและรูปที่ลองใส่ อยู่ในหน้านี้เท่านั้น */
export function useTry(): TryState {
  const [answers, setA] = useState<Answers>({}), [files, setF] = useState<FormFile[]>([]), urls = useRef(new Set<string>());
  const drop = (u: string | null) => { if (u) { URL.revokeObjectURL(u); urls.current.delete(u); } };
  useEffect(() => { const s = urls.current; return () => s.forEach((u) => URL.revokeObjectURL(u)); }, []);
  return { answers, files, answer: (id, a) => setA((x) => ({ ...x, [id]: a })),
    upload: (k, l) => { const x = l.map((f) => { const url = URL.createObjectURL(f); urls.current.add(url); return { id: uuidv4(), field_id: k, url, name: f.name, by: null, at: "", mine: true }; }); setF((y) => [...y, ...x]); setA((y) => ({ ...y, [k]: { ...y[k], files: [...(y[k]?.files ?? []), ...x.map((z) => z.id)] } })); },
    remove: (x) => { drop(x.url); setF((y) => y.filter((z) => z.id !== x.id)); setA((y) => ({ ...y, [x.field_id]: { ...y[x.field_id], files: y[x.field_id]?.files?.filter((z) => z !== x.id) } })); },
    clear: () => { files.forEach((x) => drop(x.url)); setF([]); setA({}); } };
}

/** look = ตัวเลขและค่าที่ตั้งไว้ของสาขาจริง · ไม่มี = ข้อมูลสมมติ */
export function TryForm({ d, t, look, brand, people }: { d: Omit<LookForm, "id" | "brand_id">; t: TryState; look: BranchLook | null; brand: string; people?: { id: string; name: string }[] }) {
  const L = useL(), day = look?.day ?? bkkToday(), pub = d.visibility === "public";
  const fields = useMemo(() => sampleFields(look ? lookFields(d.fields, look) : d.fields), [d.fields, look]), a = useMemo(() => (look ? lookAnswers(fields, look, t.answers) : t.answers), [look, fields, t.answers]);
  const auto = useMemo(() => (look ? lookAuto(fields, look, a) : sampleAuto(fields, a, day)), [look, fields, a, day]), base = useMemo(() => (look ? look.report && { ...look.report, brand: brand || look.report.brand } : sampleReport(day, brand, L)), [look, day, brand, L]);
  const sheet = d.layout === "daily_sales" && d.style === "sheet" && !!base;
  return (
    <div className="space-y-3">
      {d.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={assetUrl(d.cover)} alt="" className="w-full aspect-[4/1] object-cover rounded-2xl" /> : null}
      <p className="text-[19px] font-semibold">{d.name || "—"}</p>{look ? <p className="text-[13px] text-muted">{look.branch.name} · {day.slice(8, 10)}/{day.slice(5, 7)}/{day.slice(0, 4)}</p> : null}{d.description ? <p className="text-[13.5px] whitespace-pre-wrap">{d.description}</p> : null}
      <div className="pt-5 space-y-6">{sheet ? <DailyFill fields={fields} answers={a} base={base!} onAnswer={t.answer} /> : null}
        <FormBody auto={auto} grid={d.style === "sheet" && d.layout === "standard"} fields={(sheet ? fields.filter(belowSheet) : fields).map((f) => ({ ...f, label: f.label || (CONTENT.includes(f.type) ? "" : "…") }))} answers={a} files={t.files} people={look ? look.people : people} noNote={pub} onUpload={pub ? undefined : t.upload} onRemove={t.remove} onAnswer={t.answer} /></div>
    </div>
  );
}
