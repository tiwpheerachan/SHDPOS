"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, LogOut } from "lucide-react";
import { useSession } from "@/lib/store/session";
import { bootstrap, listBranches, getTerminalForBranch, writeAudit, currentShift } from "@/lib/data/repo";
import type { Employee } from "@/lib/types";
import { visibleBranchIds } from "@/lib/permissions";
import { useToast } from "@/components/toast-host";
import { useCentral } from "@/lib/sso/use-central";
import { buildSsoEmployee } from "@/lib/sso/map-employee";
import { MARK, OrbitScene, type OrbitLabel } from "@/components/login/orbit-scene";

/** แถบบาร์โค้ดบนการ์ดซ้าย (ความกว้างแต่ละเส้น px) */
const BARS = [3, 1, 2, 1, 1, 4, 1, 2, 3, 1, 1, 2, 4, 1, 2, 1, 3, 1, 1, 2, 3];

// หน้านี้เป็นภาษาอังกฤษล้วนตามที่เจ้าของระบบเลือก (หลังเข้าสู่ระบบยังใช้ภาษาที่ผู้ใช้ตั้งไว้)
const CARDS: OrbitLabel[] = [
  { title: "Sell", sub: "Checkout and receipts", from: "#e2fc94", to: "#acdf40", icon: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0" },
  { title: "Stock", sub: "Every store, live", from: "#b9d4ff", to: "#5e8ff0", icon: "M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7ZM3.3 7l8.7 5 8.7-5M12 22V12" },
  { title: "Transfers", sub: "Tracked by serial", from: "#ffc996", to: "#ff964a", icon: "M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" },
  { title: "Reports", sub: "Store forms and tasks", from: "#d2c3ff", to: "#9c84f4", icon: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" },
  { title: "Promos", sub: "Set for each brand", from: "#ffc0d2", to: "#ef6f98", icon: "M19 5 5 19M9 6.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M20 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0" },
  { title: "Customers", sub: "History and points", from: "#a8f0de", to: "#38c4a2", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" },
];
const MENU = [0, 1, 2, 3];

// ปลายทางหลังเข้าสู่ระบบ — ถ้ามาจากลิงก์แชร์ (/dashboard) ให้กลับไปหน้านั้น
function afterLoginDest(): string {
  try {
    const r = sessionStorage.getItem("shdpos.returnTo");
    if (r) { sessionStorage.removeItem("shdpos.returnTo"); if (r.startsWith("/") && !r.startsWith("//")) return r; }
  } catch { /* ignore */ }
  return "/";
}

export default function PosLoginPage() {
  const router = useRouter();
  const session = useSession();
  const toast = useToast();

  // ── SSO ระบบกลาง ──
  const central = useCentral();
  const [ssoBusy, setSsoBusy] = useState(false);
  useEffect(() => {
    void central.refresh();
    // แจ้ง error จาก callback (เช่น ?sso_error=verify_failed)
    const p = new URLSearchParams(window.location.search);
    const err = p.get("sso_error");
    if (err) toast.push({ tone: "danger", title: "Sign-in failed", body: err });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // กำลังเช็กว่าเคยยืนยันตัวตนไว้ไหม — รอไม่เกิน 2 วิ (เน็ตช้าก็ยังกดเข้าสู่ระบบได้)
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = setTimeout(() => setWaited(true), 2000); return () => clearTimeout(id); }, []);
  const checking = !central.loaded && !waited;

  // เมนูด้านบน = หมุนวงแหวนมาที่การ์ดนั้น 5 วิ แล้วหมุนเองต่อ
  const [focus, setFocus] = useState<number | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout>>();
  const show = (n: number) => { clearTimeout(focusTimer.current); setFocus(n); focusTimer.current = setTimeout(() => setFocus(null), 5000); };
  useEffect(() => () => clearTimeout(focusTimer.current), []);
  const [pinHelp, setPinHelp] = useState(false);

  // เวลา + สถานะเน็ตของเครื่อง (มุมขวาบน)
  const [clock, setClock] = useState<{ at: string; online: boolean } | null>(null);
  useEffect(() => {
    const read = () => setClock({ at: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), online: navigator.onLine });
    read();
    const id = setInterval(read, 15000);
    window.addEventListener("online", read); window.addEventListener("offline", read);
    return () => { clearInterval(id); window.removeEventListener("online", read); window.removeEventListener("offline", read); };
  }, []);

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
      toast.push({ tone: "ok", title: `Signed in · ${central.profile.name}` });
      router.push(afterLoginDest());
    } finally {
      setSsoBusy(false);
    }
  }

  const ring = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a4dff]";
  const primary = `group inline-flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-full bg-[#141414] px-6 text-[15px] font-medium tracking-[-.01em] text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,.5)] transition-colors hover:bg-[#2b2b2b] disabled:opacity-60 ${ring}`;
  const quiet = `inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 text-[13px] text-[#6b6a66] transition-colors hover:text-[#111] ${ring}`;
  const go = <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />;
  const who = (photo: string | null | undefined, name: string, sub: string) => (
    <div className="flex min-w-0 items-center gap-3 text-left">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ecebe6] text-sm font-semibold">{name.slice(0, 2).toUpperCase()}</span>
      )}
      <span className="min-w-0 max-w-[230px]">
        <span className="block truncate text-[15px] font-semibold">{name}</span>
        <span className="block truncate text-[12.5px] text-[#6b6a66]">{sub}</span>
      </span>
    </div>
  );
  const bar = "flex w-full max-w-[420px] flex-col gap-3 rounded-[30px] border border-[#e6e4de] bg-white p-2.5 shadow-[0_14px_36px_-20px_rgba(40,35,25,.35)] sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:gap-6 sm:rounded-full sm:p-2";
  // PIN ไม่อยู่หน้าล็อกอินแล้ว — ปุ่มนี้บอกวิธี: เจ้าของกิจการเข้าก่อน แล้วสลับให้จากเมนู "สลับบัญชี"
  const pinButton = (big: boolean) => (
    <span className="relative">
      <button type="button" data-guide="posx-login-pin-note" aria-expanded={pinHelp} onClick={() => setPinHelp((v) => !v)}
        className={big ? `inline-flex h-12 items-center gap-2.5 rounded-full border border-[#e6e4de] bg-[#fdfcfa] px-5 text-[15px] font-medium tracking-[-.01em] transition-colors hover:bg-[#f1efea] ${ring}` : quiet}>
        <KeyRound size={big ? 16 : 14} /> I use a PIN
      </button>
      {pinHelp ? (
        <span role="status" className="absolute left-1/2 top-[calc(100%+10px)] z-30 block w-[270px] -translate-x-1/2 rounded-[20px] border border-[#e6e4de] bg-white p-4 text-left text-[13px] leading-relaxed text-[#3a3936] shadow-[0_24px_50px_-18px_rgba(40,35,25,.4)]">
          Ask an owner to sign in first. They can then switch to you from “Switch account” in the top bar.
        </span>
      ) : null}
    </span>
  );
  const sideCard = "lg-float w-[206px] rounded-[24px] border border-black/[.04] bg-[#fdfdfc] p-7 shadow-[0_22px_40px_-22px_rgba(40,35,25,.3)]";

  return (
    <div lang="en" className="lg-root relative flex min-h-[100svh] flex-col overflow-hidden bg-[#fbfaf7] text-[#111] [color-scheme:light]">
      {/* ฟอนต์หัวเรื่องเฉพาะหน้านี้ (หน้าอื่นไม่ต้องโหลด) */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,72,500;1,72,400&display=swap" />
      <style>{`
        .lg-h1{font-family:Newsreader,Georgia,serif;font-variation-settings:"opsz" 72;letter-spacing:-.065em;word-spacing:.08em;line-height:.88;font-size:clamp(46px,min(13.4vw,10.6svh),108px)}
        .lg-in{animation:lg-in .9s cubic-bezier(.2,.8,.2,1) both}
        .lg-scene{animation:lg-fade 1.2s ease .1s both}
        .lg-float{animation:lg-float 7s ease-in-out infinite}
        .lg-line{fill:none;stroke:#cfcdc8;stroke-width:1.1;vector-effect:non-scaling-stroke}
        .lg-pulse{fill:none;stroke:#8f8d88;stroke-width:1.6;stroke-linecap:round;vector-effect:non-scaling-stroke;stroke-dasharray:.09 2;animation:lg-pulse 5.5s cubic-bezier(.45,0,.3,1) 2s infinite both}
        .lg-spin{animation:lg-spin 26s linear infinite}
        @keyframes lg-in{from{opacity:0;transform:translateY(16px)}}
        @keyframes lg-fade{from{opacity:0}}
        @keyframes lg-float{50%{transform:translateY(-9px)}}
        @keyframes lg-spin{to{transform:rotate(360deg)}}
        @keyframes lg-pulse{0%{stroke-dashoffset:.09;opacity:0}8%,55%{opacity:1}70%,100%{stroke-dashoffset:-1;opacity:0}}
        @media (prefers-reduced-motion:reduce){.lg-in,.lg-scene,.lg-float,.lg-spin{animation:none}.lg-pulse{display:none}}
      `}</style>

      <header className="lg-in relative z-20 flex h-[min(84px,10svh)] min-h-[60px] shrink-0 items-center justify-between px-5 sm:px-10 xl:px-[5.8%]">
        <div className="flex items-center gap-2.5">
          <svg viewBox="403 380 449 490" className="h-6 w-auto" aria-hidden>
            <defs><linearGradient id="lg-mark" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#3a22e0" /><stop offset=".4" stopColor="#0a4dff" /><stop offset="1" stopColor="#19f0ff" /></linearGradient></defs>
            <polygon points={MARK.map((p) => p.join(",")).join(" ")} fill="url(#lg-mark)" />
          </svg>
          <span className="text-[20px] font-semibold tracking-[-.035em]">SHD POS</span>
        </div>
        <div role="group" aria-label="What's inside" className="absolute left-1/2 hidden h-[42px] -translate-x-1/2 items-center rounded-full border border-[#ebe9e4] bg-[#fbfaf7] p-1 md:flex">
          {MENU.map((n) => (
            <button key={n} type="button" onClick={() => show(n)} aria-pressed={focus === n}
              className={`h-8 rounded-full px-[18px] text-[13.5px] font-medium tracking-[-.01em] transition-colors ${ring} ${focus === n ? "bg-white text-[#111] shadow-[0_1px_2px_rgba(0,0,0,.08),0_4px_10px_-4px_rgba(0,0,0,.12)]" : "text-[#1b1b1b] hover:bg-[#f1efea]"}`}>{CARDS[n].title}</button>
          ))}
        </div>
        <span className="inline-flex h-[38px] min-w-[118px] items-center justify-center gap-2 rounded-full bg-[#151515] px-4 text-[13.5px] font-medium tabular-nums text-white">
          {clock ? <><i className={`h-2 w-2 rounded-full ${clock.online ? "bg-[#7be08a]" : "bg-[#ffb454]"}`} />{clock.online ? "Online" : "Offline"} {clock.at}</> : null}
        </span>
      </header>

      <div className="relative z-20 flex shrink-0 flex-col items-center px-5 pt-[min(2svh,30px)] text-center">
        <h1 className="lg-h1">
          <span className="lg-in block font-medium" style={{ animationDelay: ".08s" }}>Every store,</span>
          <span className="lg-in block pb-[.08em] font-normal italic" style={{ animationDelay: ".18s" }}>in one place.</span>
        </h1>
        <p className="lg-in mt-3 max-w-[440px] text-balance text-[15px] leading-[1.35] tracking-[-.01em] text-[#74736f] min-[1200px]:max-w-none sm:text-[16.5px]" style={{ animationDelay: ".28s" }}>
          Sell, count stock and send store reports, all with your one SHD account.
        </p>

        <div className="lg-in relative z-30 mt-[min(2.6svh,24px)] flex min-h-[48px] w-full flex-col items-center" style={{ animationDelay: ".36s" }}>
          {session.employee ? (
            <>
              <div className={bar}>
                <div className="pl-1 pt-1 sm:pt-0">{who(session.employee.photo_url, session.employee.nickname ?? session.employee.first_name ?? "?", "Signed in")}</div>
                <button type="button" data-guide="posx-login-continue" className={primary} onClick={() => router.push(afterLoginDest())}>Continue {go}</button>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <button type="button" data-guide="posx-login-logout" className={quiet}
                  onClick={() => { session.logout(); window.location.href = "/sso/logout"; }}>
                  <LogOut size={14} /> Log out / switch user
                </button>
                {pinButton(false)}
              </div>
            </>
          ) : central.authenticated && central.profile ? (
            <div data-guide="posx-login-sso" className="flex w-full flex-col items-center">
              <div className={bar}>
                <div className="pl-1 pt-1 sm:pt-0 sm:pr-2">{who(central.profile.avatar_url, central.profile.name, [central.profile.department, central.profile.branch].filter(Boolean).join(" · ") || central.profile.email)}</div>
                {central.authz?.allowed ? (
                  <button type="button" className={primary} disabled={ssoBusy} onClick={() => void ssoLogin()}>
                    {ssoBusy ? "Signing in…" : "Sign in"} {go}
                  </button>
                ) : null}
              </div>
              {central.authz?.allowed ? null : (
                <p role="alert" className="mt-3 max-w-[460px] rounded-2xl bg-[#fdf0cf] px-4 py-2.5 text-[13px] leading-snug text-[#6b4700]">
                  This account can&apos;t use SHD POS yet. Ask an admin to give you access.
                </p>
              )}
              <div className="mt-1.5 flex items-center gap-2">
                <a href="/sso/logout" className={quiet}><LogOut size={14} /> Use another account</a>
                {pinButton(false)}
              </div>
            </div>
          ) : checking ? (
            <span role="status" className="inline-flex h-12 items-center rounded-full border border-[#e6e4de] px-7 text-[14px] text-[#6b6a66]">Checking your account…</span>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3.5">
              <a data-guide="posx-login-sso" href="/sso/login?next=/pos" className={primary}>Sign in with SHD {go}</a>
              {pinButton(true)}
            </div>
          )}
        </div>
      </div>

      {/* เส้นโค้งโยงการ์ดสองข้างเข้าหาวงแหวน */}
      <svg aria-hidden viewBox="0 0 1440 900" preserveAspectRatio="none" className="lg-scene pointer-events-none absolute inset-0 z-[5] hidden h-full w-full min-[1120px]:block">
        {["M212 380C212 500 258 622 382 646", "M1222 470C1220 560 1170 628 1062 646"].map((d, i) => (
          <g key={d}><path className="lg-line" d={d} /><path className="lg-pulse" pathLength={1} d={d} style={{ animationDelay: `${2 + i * 1.8}s` }} /></g>
        ))}
      </svg>

      {/* ฉากวงแหวน กินพื้นที่ที่เหลือของจอ */}
      <div className="relative z-10 min-h-[280px] flex-1">
        <OrbitScene labels={CARDS} focus={focus} className="lg-scene absolute inset-0 h-full w-full" />
      </div>

      {/* ของตกแต่งสองข้าง (จอกว้างเท่านั้น) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[15] hidden min-[1120px]:block">
        <div className="absolute left-[7.6%] top-[27%] -rotate-6">
          <div className={sideCard}>
            <div className="flex h-8 gap-[2px]">{BARS.map((w, i) => <i key={i} className="h-full bg-[#151515]" style={{ width: w }} />)}</div>
            <p className="mt-5 text-[17.5px] font-medium leading-[1.18] tracking-[-.025em]">Every serial<br />has a story.</p>
            <p className="mt-2 text-[13.5px] leading-[1.28] text-[#74736f]">See where each unit<br />has been.</p>
          </div>
        </div>
        <div className="absolute right-[8%] top-[37%] rotate-[8deg]">
          <div className={sideCard} style={{ animationDelay: "-3s" }}>
            <div className="flex">{["store", "robot", "headphones"].map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f} src={`/login/${f}.webp`} alt="" className="-mr-2 h-9 w-9 rounded-full object-cover ring-2 ring-[#fdfdfc]" />
            ))}</div>
            <p className="mt-5 text-[17.5px] font-medium leading-[1.18] tracking-[-.025em]">Any product,<br />any store.</p>
            <p className="mt-2 text-[13.5px] leading-[1.28] text-[#74736f]">Find it, move it,<br />sell it.</p>
          </div>
        </div>
        <div className="absolute right-[6%] top-[16.5%] h-[90px] w-[90px]">
          <svg viewBox="0 0 90 90" className="lg-spin h-full w-full">
            <defs><path id="lg-circ" d="M9 45a36 36 0 1 1 72 0a36 36 0 1 1 -72 0" /></defs>
            <text fill="#232323" fontSize="8.6" fontWeight="600"><textPath href="#lg-circ" textLength="222">SELL • COUNT • MOVE • REPORT • </textPath></text>
          </svg>
          <svg viewBox="-15 -15 30 30" className="absolute left-[30px] top-[30px] h-[30px] w-[30px]"><path d="M0-15C1-4 3-1.6 13 0C3 1.6 1 4 0 15C-1 4-3 1.6-13 0C-3-1.6-1-4 0-15Z" fill="#141414" /></svg>
        </div>
        <div className="absolute bottom-[6.5%] left-[5.8%]">
          <i className="block h-0.5 w-7 rounded bg-[#d9d7d2]" />
          <p className="mt-3.5 text-[15.5px] leading-[1.28] tracking-[-.01em] text-[#74736f]">The brands you sell,<br />side by side.</p>
          <div className="mt-4 flex">{["dreame", "mihome", "anker", "soundcore", "levoit"].map((f) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={`/login/${f}.webp`} alt="" className="-mr-2 h-9 w-9 rounded-full object-cover ring-2 ring-[#fbfaf7]" />
          ))}</div>
        </div>
        <div className="absolute bottom-[7.5%] right-[6%] flex gap-4">
          <i className="mt-2.5 block h-0.5 w-7 rounded bg-[#d9d7d2]" />
          <p className="text-[16px] leading-[1.2] tracking-[-.01em] text-[#74736f]">Less counting.<br />More selling.</p>
        </div>
      </div>
    </div>
  );
}
