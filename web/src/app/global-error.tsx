"use client";
// ข้อผิดพลาดระดับ layout หลัก (กรณีหายาก) — ต้องมี <html>/<body> เอง
import { RouteError } from "@/components/route-error";
import "./globals.css";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="th" data-theme="light">
      <body>
        <RouteError error={error} reset={reset} full />
      </body>
    </html>
  );
}
