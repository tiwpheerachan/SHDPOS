"use client";
// ขอบเขตข้อผิดพลาดของหน้า — หน้าพังแล้วยังเห็นเมนู/กดลองใหม่ได้ (components/route-error)
import { RouteError } from "@/components/route-error";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} full />;
}
