"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { I18nProvider, useI18n } from "@/lib/i18n/provider";
import { refreshPriceBook } from "@/lib/pricing/price-book";
import { AutoTranslateMount } from "@/components/i18n/auto-translate";
import { ThemeProvider } from "@/lib/theme";
import { ToastHost } from "@/components/toast-host";
import { SheetLimitHost } from "@/components/admin/sheet-limit-dialog";
import { bootstrap, ensureCatalogAfterLogin } from "@/lib/data/repo";
import { loadWarehouseMap } from "@/lib/onewarehouse/warehouse-map";
import { refreshCatalogCache } from "@/lib/offline/catalog";
import { refreshBranchSnapshot } from "@/lib/offline/refresh";
import { startSyncWorker } from "@/lib/offline/sync";
import { AiLoader } from "@/components/ui/ai-loader";
import { CommandPalette } from "@/components/command-palette";
import { GuideHost } from "@/components/guide/lazy";
import { useSession } from "@/lib/store/session";
import { pollWhileVisible } from "@/lib/poll";

// แยกออกมาเป็นคอมโพเนนต์ลูกเพื่อให้เรียก useI18n ได้ (อยู่ภายใน I18nProvider แล้ว)
// หน้าที่ใช้ข้อมูลจาก API ล้วน (ไม่ต้องรอแคตตาล็อกหน้าร้านลงเครื่อง) — เปิดได้ทันที ส่วนการเตรียมข้อมูลยังทำต่อเบื้องหลัง
//   ชีตงาน + ค่าคอม + งานของฉัน + แชท ฯลฯ: เครื่องใหม่/เปิดครั้งแรกเคยต้องรอโหลดแคตตาล็อกทั้งร้าน (หลายสิบวินาที) ก่อนเห็นชีต
//   + หน้าเข้าสู่ระบบ (/pos): เห็นทันที แล้วค่อยรอข้อมูลตอนกดเข้าสู่ระบบ
//   + ลิงก์ฟอร์ม (/f/… และ /share/form/…): เปิดจากมือถือเครื่องไหนก็กรอกได้ทันที
const NO_BOOT_WAIT = /^(\/admin\/(sheets|commission|work|chat|system-status|periods|loyalty)(\/|$)|\/pos\/?$|\/f\/|\/share\/form\/)/;
function BootGate({ ready, error, children }: { ready: boolean; error: string | null; children: React.ReactNode }) {
  const { locale } = useI18n();
  const pathname = usePathname();
  // รอให้ประกอบหน้าเสร็จก่อน (หลัง hydrate) — ไม่งั้นรอบแรกยังเห็นค่าเริ่มต้นของ session (ไม่มีผู้ใช้) แล้วถูกพาไปหน้าขาย
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!ready && mounted && NO_BOOT_WAIT.test(pathname ?? "")) ready = true;
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  return (
    <>
      {ready ? (
        children
      ) : (
        <AiLoader text={L("กำลังเตรียมข้อมูล", "Preparing data", "正在准备数据")} />
      )}
      {error ? (
        <div className="fixed bottom-4 left-4 z-[70] text-xs text-danger bg-surface border border-danger/30 rounded-xl px-3 py-2">
          {L("เตรียมข้อมูลไม่สำเร็จ", "Failed to prepare data", "数据准备失败")}: {error}
        </div>
      ) : null}
      {ready ? <CommandPalette /> : null}
      {ready ? <GuideHost /> : null}
    </>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let unsub: (() => void) | null = null;
    bootstrap()
      .then(() => {
        if (!alive) return;
        startSyncWorker();
        // ดึง role/สิทธิ์ล่าสุดจาก DB (เผื่อแอดมินเปลี่ยน role หลัง login — เมนูจะอัปเดตเอง)
        void useSession.getState().refreshEmployee();
        // ล็อกอินด้วย PIN หลังเปิดแอป → โหลดแคตตาล็อกเต็มตอนนั้น (ก่อนล็อกอินโหลดได้แค่แบรนด์/สาขา)
        if (useSession.getState().employee) void ensureCatalogAfterLogin();
        unsub = useSession.subscribe((st, prev) => { if (st.employee && st.employee !== prev.employee) void ensureCatalogAfterLogin(); });
        setReady(true);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : String(e));
        setReady(true);
      });
    return () => {
      alive = false;
      unsub?.();
    };
  }, []);

  useEffect(() => {
    let lastBranch:string|null=null;
    const refresh=async()=>{
      const state_branch_changed=useSession.getState().branchId!==lastBranch; lastBranch=useSession.getState().branchId;
      if(!useSession.getState().employee)return;
      await useSession.getState().refreshEmployee();
      if(!useSession.getState().employee)return;
      await Promise.allSettled([loadWarehouseMap(),refreshCatalogCache(),refreshBranchSnapshot(),refreshPriceBook(state_branch_changed)]);
    };
    const visible=()=>{if(document.visibilityState==="visible")void refresh();};
    void refresh();
    const unsubscribe=useSession.subscribe((state,previous)=>{
      if(state.employee?.id!==previous.employee?.id || state.branchId!==previous.branchId)void refresh();
    });
    // ทุก 60 วิ เฉพาะตอนเห็นจอ · กลับมาเปิดแท็บหลังเกินรอบ = รีเฟรชทันที (lib/poll) · รอบก่อนยังไม่จบ = ไม่ซ้อน
    const stopPoll=pollWhileVisible(()=>refresh(),60_000);
    window.addEventListener("online",visible);
    return ()=>{unsubscribe();stopPoll();window.removeEventListener("online",visible);};
  },[]);

  return (
    <ThemeProvider>
      <I18nProvider>
        <BootGate ready={ready} error={error}>{children}</BootGate>
        <ToastHost />
        <SheetLimitHost />
        <AutoTranslateMount />
      </I18nProvider>
    </ThemeProvider>
  );
}
