"use client";
// /admin/sheets/<id>/preview?tab=current|after|diff — พรีวิวชีตแม่แบบแบบเต็มหน้า (เปิดแท็บที่สองวางเทียบ ปัจจุบัน / หลังแก้)
//   อ่านอย่างเดียว · สิทธิ์ตรวจที่เซิร์ฟเวอร์ (sheet.use + เปิดไฟล์ได้ + สิทธิ์ของระบบตามแม่แบบ) · นำไปใช้ทำในตัวแก้ชีต
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { TemplatePreview, type PreviewTab } from "@/components/sheets/template-preview";
import { parseBinding, resolveTemplate, templateFingerprint } from "@/lib/sheets/templates";
import type { Workbook } from "@/lib/sheets/model";

function PreviewPage() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const { L } = useI18n();
  const tab = (["current", "after", "diff"].includes(sp.get("tab") ?? "") ? sp.get("tab") : "diff") as PreviewTab;
  const [st, setSt] = useState<{ fp: string; name: string; ai: boolean } | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    void fetch(`/api/admin/sheets/ops?id=${id}&kind=state`, { cache: "no-store" }).then(async (r) => {
      const j = await r.json(); if (!r.ok) throw Error(j.error);
      const b = parseBinding(j.template), t = resolveTemplate(b);
      if (!b || !t) throw Error(L("ไฟล์นี้ไม่ได้ผูกแม่แบบ", "This file isn't bound to a template", "此文件未绑定模板"));
      setSt({ fp: templateFingerprint(j.data as Workbook, t, b), name: L(t.th, t.en, t.zh), ai: !!j.can_ai });
    }).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [id, L]);
  const tabName = tab === "current" ? L("ปัจจุบัน", "Current", "当前") : tab === "after" ? L("หลังแก้", "After", "修改后") : L("เฉพาะที่เปลี่ยน", "Changes", "变更");
  useEffect(() => { document.title = `${tabName} · ${L("พรีวิวชีต", "Sheet preview", "表格预览")}`; }, [tabName, L]);
  return (
    <div className="p-4 sm:p-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/admin/sheets/${id}`} className="h-8 px-2.5 rounded-lg border border-line inline-flex items-center gap-1.5 text-[12.5px] hover:bg-surface2"><ArrowLeft size={14} />{L("กลับไปที่ชีต", "Back to sheet", "返回表格")}</Link>
        <h1 className="text-[16px] font-semibold inline-flex items-center gap-2"><Eye size={17} className="text-brand" />{L("พรีวิว", "Preview", "预览")} · {st?.name ?? "…"} <span className="text-muted font-normal">({tabName})</span></h1>
      </div>
      {err ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-[12.5px] text-danger">{err}</p> : null}
      {st ? <TemplatePreview sheetId={id} templateName={st.name} mode="page" fp={st.fp} initialTab={tab} canAi={st.ai} /> : null}
    </div>
  );
}
export default function Page() { return <Suspense fallback={null}><PreviewPage /></Suspense>; }
