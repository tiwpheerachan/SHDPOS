"use client";
// /admin/sheets/<id> — ตัวแก้ชีตงาน (สิทธิ์ sheet.use · เซิร์ฟเวอร์ตรวจสิทธิ์ต่อไฟล์ซ้ำทุกครั้ง)
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { SheetEditor } from "@/components/sheets/sheet-editor";

export default function SheetPage() {
  const { id } = useParams<{ id: string }>();
  return <Suspense fallback={null}><SheetEditor key={id} id={id} /></Suspense>;
}
