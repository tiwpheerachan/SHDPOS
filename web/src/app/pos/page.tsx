"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { bootstrap, listBranches, getTerminalForBranch, writeAudit, currentShift } from "@/lib/data/repo";
import type { Employee } from "@/lib/types";
import { visibleBranchIds } from "@/lib/permissions";
import { useToast } from "@/components/toast-host";
import { useCentral } from "@/lib/sso/use-central";
import { buildSsoEmployee } from "@/lib/sso/map-employee";
import { MARK, OrbitScene } from "@/components/login/orbit-scene";

const LANGS = [["th", "ไทย"], ["en", "EN"], ["zh", "中文"]] as const;
/** แถบบาร์โค้ดบนการ์ดซ้าย (ความกว้างแต่ละเส้น px) */
const BARS = [3, 1, 2, 1, 1, 4, 1, 2, 3, 1, 1, 2, 4, 1, 2, 1, 3, 1, 1, 2, 3];

// ปลายทางหลังเข้าสู่ระบบ — ถ้ามาจากลิงก์แชร์ (/dashboard) ให้กลับไปหน้านั้น
function afterLoginDest(): string {
  try {
    const r = sessionStorage.getItem("shdpos.returnTo");
    if (r) { sessionStorage.removeItem("shdpos.returnTo"); if (r.startsWith("/") && !r.startsWith("//")) return r; }
  } catch { /* ignore */ }
  return "/";
}

export default function PosLoginPage() {
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  // ── SSO ระบบกลาง ──
  const central = useCentral();
  const [ssoBusy, setSsoBusy] = useState(false);
  useEffect(() => {
    void central.refresh();
    // แจ้ง error จาก callback (เช่น ?sso_error=verify_failed)
    const p = new URLSearchParams(window.location.search);
    const err = p.get("sso_error");
    if (err) toast.push({ tone: "danger", title: L("เข้าสู่ระบบ SSO ไม่สำเร็จ", "SSO sign-in failed", "SSO 登录失败"), body: err });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // กำลังเช็กว่าเคยยืนยันตัวตนไว้ไหม — รอไม่เกิน 2 วิ (เน็ตช้าก็ยังกดเข้าสู่ระบบได้)
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = setTimeout(() => setWaited(true), 2000); return () => clearTimeout(id); }, []);
  const checking = !central.loaded && !waited;

  // หาสาขาเริ่มต้นหลัง login — เลือกให้อัตโนมัติเฉพาะคนที่มีสาขาเดียว
  // ส่วนคนที่เห็นหลายสาขา/ทุกสาขา → ปล่อยว่าง (null) ไปเลือกเองในหน้า POS ก่อนขาย
  function pickLoginBranch(emp: Employee, branchIds: string[]): string | null {
    const visible = visibleBranchIds(emp, branchIds);
    return visible.length === 1 ? visible[0] : null;
  }

  // เข้าสู่ระบบด้วย SSO — ไม่ต้องใส่ PIN และไม่ต้องเลือกสาขา (เลือกในหน้า POS ก่อนขาย)
  async function ssoLogin() {
    if (!central.authenticated || !central.profile || !central.authz?.allowed) return;
    setSsoBusy(true);
    try {
      const emp = buildSsoEmployee(central.profile, central.authz, "");
      // หน้านี้เปิดได้ก่อนข้อมูลในเครื่องพร้อม → รอตรงนี้แทน เพื่อให้ได้สาขา/เครื่อง/กะที่ถูกต้อง
      try { await bootstrap(); } catch { /* เตรียมข้อมูลไม่สำเร็จ: ยังเข้าได้ แล้วไปเลือกสาขาเอง */ }
      const shops = (await listBranches()).filter((b) => b.branch_type !== "warehouse");
      const bid = pickLoginBranch(emp, shops.map((b) => b.id));
      const terminal = bid ? await getTerminalForBranch(bid) : null;
      session.login(emp, bid, terminal?.id ?? null);
      const shift = bid ? await currentShift(bid) : null;
      session.setShift(shift ?? null);
      try {
        await writeAudit({
          action: "login",
          actor_id: emp.id,
          branch_id: bid,
          ref_table: null,
          ref_no: null,
          amount: null,
          after_data: { via: "sso", email: central.profile.email },
          is_offline: typeof navigator !== "undefined" ? !navigator.onLine : false,
        });
      } catch {
        /* audit ผ่าน SSO id ที่ไม่ใช่ uuid อาจล้มในโหมดจริง — ไม่บล็อกการเข้าสู่ระบบ */
      }
      toast.push({ tone: "ok", title: `${t.login.enter} · ${central.profile.name}` });
      router.push(afterLoginDest());
    } finally {
      setSsoBusy(false);
    }
  }

  const cards: [string, string][] = [
    [L("ขายหน้าร้าน", "Point of sale", "门店收银"), L("เปิดกะ คิดเงิน ออกใบเสร็จ", "Shifts, checkout, receipts", "开班、收银、小票")],
    [L("สต๊อกทุกสาขา", "Stock everywhere", "全部门店库存"), L("นับ โอนย้าย ตามรอย SN", "Counts, transfers, serials", "盘点、调拨、序列号")],
    [L("งานของสาขา", "Store tasks", "门店任务"), L("ฟอร์ม ตารางงาน เป้าหมาย", "Forms, schedules, targets", "表单、排班、目标")],
    [L("ลูกค้า", "Customers", "客户"), L("ประวัติซื้อและแต้มสะสม", "Purchase history and points", "购买记录与积分")],
  ];
  const primary = "group inline-flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-full bg-white px-6 text-[15px] font-semibold text-[#07090f] shadow-[0_12px_40px_-10px_rgba(20,120,255,.75)] transition-colors hover:bg-[#dcebff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6db4ff] disabled:opacity-60";
  const quiet = "inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2 text-[13px] text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6db4ff]";
  const go = <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />;
  const who = (photo: string | null | undefined, name: string, sub: string) => (
    <div className="flex min-w-0 items-center gap-3 text-left">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-semibold">{name.slice(0, 2).toUpperCase()}</span>
      )}
      <span className="min-w-0 max-w-[230px]">
        <span className="block truncate text-[15px] font-semibold">{name}</span>
        <span className="block truncate text-[12.5px] text-white/60">{sub}</span>
      </span>
    </div>
  );
  const bar = "flex w-full max-w-[420px] flex-col gap-3 rounded-[30px] border border-white/15 bg-[#10141f] p-2.5 sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:gap-6 sm:rounded-full sm:p-2";

  return (
    <div className="lg-root relative flex min-h-[100svh] flex-col overflow-hidden bg-[#06070c] text-white [color-scheme:dark]">
      {/* ฟอนต์หัวเรื่องเฉพาะหน้านี้ (หน้าอื่นไม่ต้องโหลด) */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Trirong:ital,wght@0,500;1,400&display=swap" />
      <style>{`
        .lg-h1{font-family:Trirong,"Noto Serif Thai","Songti SC","Noto Serif SC",serif}
        .lg-h1:not(:lang(th)){letter-spacing:-.03em}
        .lg-in{animation:lg-in .9s cubic-bezier(.2,.8,.2,1) both}
        .lg-scene{animation:lg-fade 1.4s ease .15s both}
        .lg-float{animation:lg-float 7s ease-in-out infinite}
        @keyframes lg-in{from{opacity:0;transform:translateY(16px)}}
        @keyframes lg-fade{from{opacity:0}}
        @keyframes lg-float{50%{transform:translateY(-9px)}}
        @media (prefers-reduced-motion:reduce){.lg-in,.lg-scene,.lg-float{animation:none}}
      `}</style>

      <header className="lg-in relative z-20 flex h-[72px] shrink-0 items-center justify-between px-5 sm:px-10">
        <div className="flex items-center gap-3">
          <svg viewBox="403 380 449 490" className="h-7 w-auto" aria-hidden>
            <defs><linearGradient id="lg-mark" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#2a0fc4" /><stop offset=".4" stopColor="#0a4dff" /><stop offset="1" stopColor="#19f0ff" /></linearGradient></defs>
            <polygon points={MARK.map((p) => p.join(",")).join(" ")} fill="url(#lg-mark)" />
          </svg>
          <span className="text-[18px] font-semibold tracking-tight">SHD POS</span>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label={L("ภาษา", "Language", "语言")}>
          {LANGS.map(([id, name]) => (
            <button key={id} type="button" onClick={() => setLocale(id)} aria-pressed={locale === id}
              className={`h-9 rounded-full px-3 text-[13px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6db4ff] ${locale === id ? "bg-white/[.13] font-semibold text-white" : "text-white/60 hover:text-white"}`}>{name}</button>
          ))}
        </div>
      </header>

      <div className="relative z-20 flex shrink-0 flex-col items-center px-5 pt-[min(3svh,28px)] text-center">
        <h1 lang={locale} className="lg-h1 leading-[1.22]" style={{ fontSize: `clamp(30px, min(${locale === "en" ? "7.4vw" : "10.4vw"}, 9.6svh), 86px)` }}>
          <span className="lg-in block font-medium" style={{ animationDelay: ".08s" }}>{L("ทุกสาขา ทุกแบรนด์", "Every store, every brand,", "所有门店，所有品牌")}</span>
          <span className="lg-in block italic text-[#a9d2ff]" style={{ animationDelay: ".18s" }}>{L("ขายได้ในที่เดียว", "sold from one place.", "一处完成销售")}</span>
        </h1>
        <p className="lg-in mt-3 max-w-[460px] text-[15px] leading-relaxed text-white/65 sm:text-[16px]" style={{ animationDelay: ".28s" }}>
          {L("ระบบขายหน้าร้านของ SHD ขาย ดูสต๊อก และส่งงานสาขา ด้วยบัญชีเดียว", "SHD's store system. Sell, check stock and send store work with one account.", "SHD 门店系统：一个账号即可收银、查库存、提交门店任务。")}
        </p>

        <div className="lg-in mt-5 flex min-h-[92px] w-full flex-col items-center" style={{ animationDelay: ".36s" }}>
          {session.employee ? (
            <>
              <div className={bar}>
                <div className="pl-1 pt-1 sm:pt-0">{who(session.employee.photo_url, session.employee.nickname ?? session.employee.first_name ?? "?", L("เข้าสู่ระบบอยู่", "Signed in", "已登录"))}</div>
                <button type="button" data-guide="posx-login-continue" className={primary} onClick={() => router.push(afterLoginDest())}>{L("เข้าใช้งานต่อ", "Continue", "继续使用")} {go}</button>
              </div>
              <button type="button" data-guide="posx-login-logout" className={`${quiet} mt-2`}
                onClick={() => { session.logout(); window.location.href = "/sso/logout"; }}>
                <LogOut size={14} /> {L("ออกจากระบบ / สลับผู้ใช้", "Log out / switch user", "退出 / 切换用户")}
              </button>
            </>
          ) : central.authenticated && central.profile ? (
            <div data-guide="posx-login-sso" className="flex w-full flex-col items-center">
              <div className={bar}>
                <div className="pl-1 pt-1 sm:pt-0 sm:pr-2">{who(central.profile.avatar_url, central.profile.name, [central.profile.department, central.profile.branch].filter(Boolean).join(" · ") || central.profile.email)}</div>
                {central.authz?.allowed ? (
                  <button type="button" className={primary} disabled={ssoBusy} onClick={() => void ssoLogin()}>
                    {ssoBusy ? L("กำลังเข้า…", "Signing in…", "登录中…") : L("เข้าสู่ระบบ", "Sign in", "登录")} {go}
                  </button>
                ) : null}
              </div>
              {central.authz?.allowed ? null : (
                <p role="alert" className="mt-3 max-w-[460px] rounded-2xl bg-[#3a2a08] px-4 py-2.5 text-[13px] leading-snug text-[#ffd98a]">
                  {L("บัญชีนี้ยังไม่ได้รับสิทธิ์ใช้งาน SHD POS — กรุณาติดต่อแอดมินเพื่อเพิ่มสิทธิ์", "This account hasn't been granted access to SHD POS — please contact an admin to request access", "此账号尚未获得 SHD POS 使用权限 — 请联系管理员开通")}
                </p>
              )}
              <a href="/sso/logout" className={`${quiet} mt-2`}>{L("ออกจากบัญชีกลาง", "Sign out of central account", "退出中央账号")}</a>
            </div>
          ) : checking ? (
            <span role="status" className="inline-flex h-[52px] items-center rounded-full border border-white/15 px-7 text-[14px] text-white/60">{L("กำลังตรวจสอบบัญชี…", "Checking your account…", "正在检查账号…")}</span>
          ) : (
            <a data-guide="posx-login-sso" href="/sso/login?next=/pos" className={`${primary} !h-[52px] !px-7`}>
              <ShieldCheck size={18} /> {L("เข้าสู่ระบบด้วยบัญชีกลาง SHD", "Sign in with SHD central account", "使用 SHD 中央账号登录")} {go}
            </a>
          )}
        </div>
      </div>

      {/* ฉาก 3 มิติ กินพื้นที่ที่เหลือของจอ */}
      <div className="relative z-10 -mt-4 min-h-[280px] flex-1">
        <div aria-hidden className="absolute inset-x-0 -top-24 bottom-0 bg-[radial-gradient(ellipse_44%_52%_at_50%_58%,rgba(18,92,255,.34),rgba(18,60,200,.1)_58%,transparent_78%)]" />
        <OrbitScene labels={cards} className="lg-scene absolute inset-x-0 top-0 h-[calc(100%+40px)] w-full" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-10 h-24 bg-gradient-to-t from-[#06070c] from-35% to-transparent" />
      </div>

      {/* การ์ดเอียงสองข้าง (จอกว้างเท่านั้น) */}
      <div aria-hidden className="pointer-events-none absolute left-[6.5%] top-[33%] z-20 hidden -rotate-6 xl:block">
        <div className="lg-float w-[212px] rounded-[24px] border border-white/10 bg-[#10141f] p-6 shadow-[0_30px_60px_-24px_rgba(0,0,0,.9)]">
          <div className="flex h-8 gap-[2px]">{BARS.map((w, i) => <i key={i} className="h-full bg-white/85" style={{ width: w }} />)}</div>
          <p className="mt-5 text-[16.5px] font-medium leading-snug">{L("ตามรอยได้ ถึงเลข SN", "Track every serial number", "序列号全程可查")}</p>
          <p className="mt-1.5 text-[13px] leading-snug text-white/60">{L("รู้ว่าเครื่องไหน อยู่สาขาไหน", "Know which unit is in which store", "知道每台机器在哪家门店")}</p>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute right-[6.5%] top-[42%] z-20 hidden rotate-[7deg] xl:block">
        <div className="lg-float w-[212px] rounded-[24px] border border-white/10 bg-[#10141f] p-6 shadow-[0_30px_60px_-24px_rgba(0,0,0,.9)]" style={{ animationDelay: "-3s" }}>
          <div className="flex">{["dreame.png", "mihome.webp", "anker.jpg", "levoit.jpeg"].map((f) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={`/logos/${f}`} alt="" className="-mr-2 h-9 w-9 rounded-full object-cover ring-2 ring-[#10141f]" />
          ))}</div>
          <p className="mt-5 text-[16.5px] font-medium leading-snug">{L("หลายแบรนด์ ระบบเดียว", "Many brands, one system", "多个品牌，一套系统")}</p>
          <p className="mt-1.5 text-[13px] leading-snug text-white/60">{L("ราคาและโปร แยกตามแบรนด์", "Prices and promos per brand", "价格与促销按品牌设置")}</p>
        </div>
      </div>

      {/* PIN ไม่อยู่หน้าล็อกอินแล้ว — เจ้าของกิจการสลับให้พนักงานด้วย PIN ได้จากเมนู "สลับบัญชี" ในแอป */}
      <p data-guide="posx-login-pin-note" className="lg-in relative z-20 mx-auto max-w-[560px] shrink-0 px-5 pb-5 text-center text-[12.5px] leading-snug text-white/60" style={{ animationDelay: ".6s" }}>
        {L("พนักงานที่ใช้ PIN: ให้เจ้าของกิจการเข้าสู่ระบบ แล้วสลับให้จากเมนู “สลับบัญชี”", "Staff who use a PIN: ask an owner to sign in and switch to you from “Switch account”", "使用 PIN 的员工：请企业主登录后在「切换账号」中切换")}
      </p>
    </div>
  );
}
