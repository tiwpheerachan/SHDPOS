"use client";
// กล่องแสดงข้อผิดพลาดของหน้า (ใช้ใน app/**/error.tsx) — หน้าหนึ่งพังไม่ทำให้ทั้งแอปขาว:
//   เมนู/แถบด้านบน (layout) ยังอยู่ · กด "ลองใหม่" = เรนเดอร์หน้านี้ใหม่ · ChunkLoadError (เพิ่ง deploy เวอร์ชันใหม่) = รีโหลดหน้าเองหนึ่งครั้ง
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { tr } from "@/lib/i18n/tr";

const RELOAD_KEY = "shdpos.chunk-reload";

function isChunkError(e: Error) {
  return e?.name === "ChunkLoadError" || /Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(e?.message ?? "");
}

export function RouteError({ error, reset, full = false }: { error: Error & { digest?: string }; reset: () => void; full?: boolean }) {
  useEffect(() => {
    console.error("[route-error]", error);
    if (!isChunkError(error)) return;
    // ไฟล์ของเวอร์ชันเก่าหายหลัง deploy → โหลดหน้าใหม่ครั้งเดียว (กันวนรีโหลดด้วยเวลา)
    try {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
      if (Date.now() - last > 60_000) { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); window.location.reload(); }
    } catch { /* storage ปิด — ให้ผู้ใช้กดเอง */ }
  }, [error]);
  return (
    <div className={full ? "min-h-screen grid place-items-center bg-bg p-6" : "p-4 sm:p-6 grid place-items-center min-h-[50vh]"}>
      <div className="max-w-md w-full rounded-[22px] border border-line bg-surface p-6 text-center">
        <AlertTriangle size={28} className="mx-auto text-warn" />
        <p className="mt-3 font-semibold">{tr("หน้านี้แสดงผลไม่สำเร็จ", "This page failed to load", "此页面加载失败")}</p>
        <p className="text-xs text-muted mt-1">{tr("ข้อมูลที่บันทึกแล้วไม่หาย — ลองใหม่อีกครั้ง หรือเปิดหน้าอื่นจากเมนู", "Saved data is safe — try again, or open another page from the menu", "已保存的数据不会丢失 — 请重试或从菜单打开其他页面")}</p>
        {error?.message ? <p className="mt-3 text-[11px] text-muted break-words font-mono opacity-80">{error.message.slice(0, 240)}{error.digest ? ` · ${error.digest}` : ""}</p> : null}
        <div className="mt-5 flex justify-center gap-2">
          <button onClick={() => reset()} className="inline-flex h-10 px-4 items-center gap-1.5 rounded-xl bg-brand text-brandInk text-sm"><RotateCcw size={15} />{tr("ลองใหม่", "Try again", "重试")}</button>
          <button onClick={() => window.location.reload()} className="inline-flex h-10 px-4 items-center rounded-xl border border-line text-sm hover:bg-surface2">{tr("โหลดหน้าใหม่", "Reload page", "重新加载")}</button>
        </div>
      </div>
    </div>
  );
}
