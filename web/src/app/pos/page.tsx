"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, LogOut, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { listBranches, getTerminalForBranch, writeAudit, currentShift } from "@/lib/data/repo";
import type { Branch, Employee } from "@/lib/types";
import { Button, Card } from "@/components/ui";
import { visibleBranchIds } from "@/lib/permissions";
import { useToast } from "@/components/toast-host";
import { useCentral } from "@/lib/sso/use-central";
import { buildSsoEmployee } from "@/lib/sso/map-employee";
import StickerSlapFooter from "@/components/ui/sticker-slap-footer";

// สติ๊กเกอร์แบรนด์ของเรา (ตัดจากชุด SHD) สำหรับหน้า login
const StImg = ({ src }: { src: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={src} alt="" style={{ width: "100%", height: "auto", display: "block" }} draggable={false} />
);
const LOGIN_STICKERS = [
  { node: <StImg src="/stickers/shd.png" />, label: "SHD", size: 20 },
  { node: <StImg src="/stickers/shr-run.png" />, label: "SHR team" },
  { node: <StImg src="/stickers/globe.png" />, label: "analytics" },
  { node: <StImg src="/stickers/sincere.png" />, label: "真诚 sincere" },
  { node: <StImg src="/stickers/mutual.png" />, label: "共赢 mutual benefit" },
  { node: <StImg src="/stickers/target.png" />, label: "target" },
];

// ปลายทางหลังเข้าสู่ระบบ — ถ้ามาจากลิงก์แชร์ (/dashboard) ให้กลับไปหน้านั้น
function afterLoginDest(): string {
  try {
    const r = sessionStorage.getItem("shdpos.returnTo");
    if (r) { sessionStorage.removeItem("shdpos.returnTo"); if (r.startsWith("/") && !r.startsWith("//")) return r; }
  } catch { /* ignore */ }
  return "/";
}

export default function PosLoginPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);

  const [branches, setBranches] = useState<Branch[]>([]);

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

  useEffect(() => {
    void (async () => {
      const b = await listBranches();
      const shops = b.filter((x) => x.branch_type !== "warehouse");
      setBranches(shops);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // หาสาขาเริ่มต้นหลัง login — เลือกให้อัตโนมัติเฉพาะคนที่มีสาขาเดียว
  // ส่วนคนที่เห็นหลายสาขา/ทุกสาขา → ปล่อยว่าง (null) ไปเลือกเองในหน้า POS ก่อนขาย
  function pickLoginBranch(emp: Employee): string | null {
    const visible = visibleBranchIds(emp, branches.map((b) => b.id));
    return visible.length === 1 ? visible[0] : null;
  }

  // เข้าสู่ระบบด้วย SSO — ไม่ต้องใส่ PIN และไม่ต้องเลือกสาขา (เลือกในหน้า POS ก่อนขาย)
  async function ssoLogin() {
    if (!central.authenticated || !central.profile || !central.authz?.allowed) return;
    setSsoBusy(true);
    try {
      const emp = buildSsoEmployee(central.profile, central.authz, "");
      const bid = pickLoginBranch(emp);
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

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f1ece4]">
      {/* พื้นหลัง sticker slap — wordmark "shdpos" + สติ๊กเกอร์ */}
      <StickerSlapFooter
        wordmark="shdpos"
        height="100svh"
        homeHref="/pos"
        navLabel=""
        chatHref=""
        jobs={[]}
        address={[]}
        email=""
        socials={[]}
        credits={[]}
        note=""
        mapLabel=""
        stickers={LOGIN_STICKERS}
        paper="#f1ece4"
        panel="#4a6cf0"
        ink="#141414"
        accent="#FF725E"
        className="absolute inset-0"
      />

      {/* การ์ดล็อกอิน ทับบนพาเนล */}
      <div className="absolute inset-0 z-20 flex items-center justify-center px-5 py-8 overflow-y-auto pointer-events-none">
        <div className="w-full max-w-md relative pointer-events-auto">
          {/* หัวข้อ */}
          <div className="flex flex-col items-center text-center mb-4">
            <h1 className="text-lg font-semibold tracking-tight text-white drop-shadow-sm">{L("ยินดีต้อนรับ", "Welcome", "欢迎")} 👋</h1>
            <p className="text-xs text-white/85 mt-1">{L("ยืนยันตัวตนเพื่อเข้าใช้งาน SHDPOS", "Verify your identity to use SHDPOS", "验证身份以使用 SHDPOS")}</p>
          </div>

        <Card className="p-6">
          {session.employee ? (
            /* ── เข้าสู่ระบบอยู่แล้ว ── */
            <div className="text-center">
              <div className="flex items-center justify-center gap-3 mb-4">
                {session.employee?.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={session.employee.photo_url} alt="" className="w-12 h-12 rounded-full object-cover ring-2 ring-brand/30" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-brand/15 grid place-items-center text-base font-semibold">
                    {(session.employee?.nickname ?? session.employee?.first_name ?? "?").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="text-left">
                  <p className="text-sm font-semibold">{session.employee?.nickname ?? session.employee?.first_name}</p>
                  <p className="text-[11px] text-muted">{L("เข้าสู่ระบบอยู่", "Signed in", "已登录")}</p>
                </div>
              </div>
              <Button data-guide="posx-login-continue" variant="primary" className="w-full" onClick={() => router.push(afterLoginDest())}>
                {L("เข้าใช้งานต่อ", "Continue", "继续使用")} <ArrowRight size={16} />
              </Button>
              <button
                data-guide="posx-login-logout"
                onClick={() => {
                  session.logout();
                  window.location.href = "/sso/logout";
                }}
                className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted hover:text-danger"
              >
                <LogOut size={14} /> {L("ออกจากระบบ / สลับผู้ใช้", "Log out / switch user", "退出 / 切换用户")}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* ── วิธีหลัก: บัญชีกลาง (SSO) ── */}
              {central.authenticated && central.profile ? (
                <div data-guide="posx-login-sso" className="rounded-2xl border border-brand/30 bg-brand/5 p-3.5">
                  <div className="flex items-center gap-3">
                    {central.profile.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={central.profile.avatar_url} alt="" className="w-11 h-11 rounded-full object-cover shrink-0 ring-2 ring-brand/30" />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-brand/15 grid place-items-center shrink-0">
                        <ShieldCheck size={18} className="text-brand" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-left">
                      <p className="text-sm font-semibold truncate">{central.profile.name}</p>
                      <p className="text-[11px] text-muted truncate">
                        {[central.profile.department, central.profile.branch].filter(Boolean).join(" · ") || central.profile.email}
                      </p>
                    </div>
                  </div>

                  {central.authz?.allowed ? (
                    <div className="mt-3">
                      <Button variant="primary" className="w-full" disabled={ssoBusy} onClick={() => void ssoLogin()}>
                        {ssoBusy ? L("กำลังเข้า…", "Signing in…", "登录中…") : L("เข้าสู่ระบบ", "Sign in", "登录")} <ArrowRight size={16} />
                      </Button>
                      <p className="mt-2 text-[11px] text-muted text-center leading-snug">{L("เลือกสาขาที่หน้าร้านก่อนเริ่มขาย", "Select a branch at the store before selling", "开始销售前请在门店选择分店")}</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-[11px] text-warn bg-warn/10 rounded-lg px-3 py-2 leading-snug">
                      {L("บัญชีนี้ยังไม่ได้รับสิทธิ์ใช้งาน SHD POS — กรุณาติดต่อแอดมินเพื่อเพิ่มสิทธิ์", "This account hasn't been granted access to SHD POS — please contact an admin to request access", "此账号尚未获得 SHD POS 使用权限 — 请联系管理员开通")}
                    </p>
                  )}
                  <div className="mt-2 text-center">
                    <a href="/sso/logout" className="text-[11px] text-muted hover:text-ink">{L("ออกจากบัญชีกลาง", "Sign out of central account", "退出中央账号")}</a>
                  </div>
                </div>
              ) : (
                <a
                  data-guide="posx-login-sso"
                  href="/sso/login?next=/pos"
                  className="flex items-center justify-center gap-2 rounded-2xl bg-brand text-brandInk hover:opacity-90 px-4 py-3.5 text-sm font-semibold transition-opacity"
                >
                  <ShieldCheck size={18} /> {L("เข้าสู่ระบบด้วยบัญชีกลาง SHD", "Sign in with SHD central account", "使用 SHD 中央账号登录")}
                </a>
              )}

              {/* PIN ไม่อยู่หน้าล็อกอินแล้ว — เจ้าของกิจการสลับให้พนักงานด้วย PIN ได้จากเมนู "สลับบัญชี" ในแอป */}
              <p data-guide="posx-login-pin-note" className="text-[11px] text-muted text-center leading-snug">
                {L("พนักงานที่ใช้ PIN: ให้เจ้าของกิจการเข้าสู่ระบบ แล้วสลับให้จากเมนู “สลับบัญชี”", "Staff who use a PIN: ask an owner to sign in and switch to you from “Switch account”", "使用 PIN 的员工：请企业主登录后在「切换账号」中切换")}
              </p>
            </div>
          )}
        </Card>
        </div>
      </div>

    </div>
  );
}
