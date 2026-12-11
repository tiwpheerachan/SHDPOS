"use client";

// สลับบัญชี (switch account) — ใช้ร่วมแถบบนหลังบ้าน + หน้าร้าน
//   • ทุกคน: ออกแล้วเข้าด้วยบัญชีกลาง SHD อื่น
//   • เฉพาะเจ้าของกิจการ/ผู้ดูแลสูงสุด (canPinSwitch): "เข้าด้วย PIN พนักงาน" — สลับเครื่องนี้ไปเป็นพนักงานคนนั้น
//     (PIN ถูกเอาออกจากหน้าล็อกอินแล้ว · เซิร์ฟเวอร์ /api/auth/pin ตรวจซ้ำว่า session ปัจจุบันเป็นเจ้าของ)
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ChevronRight, Delete, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { useSession } from "@/lib/store/session";
import { listBranches, listEmployees, getTerminalForBranch, writeAudit, currentShift } from "@/lib/data/repo";
import type { Branch, Employee } from "@/lib/types";
import { Button, Modal, Numpad } from "@/components/ui";
import { ROLE_LABEL, canPinSwitch, visibleBranchIds } from "@/lib/permissions";
import { isLiveMode } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-host";

// แปลง safe profile จาก RPC (pos_login_by_pin) → Employee สำหรับ session
function profileToEmployee(p: any): Employee {
  return {
    id: p.id,
    employee_code: p.employee_code,
    first_name: p.first_name,
    last_name: p.last_name ?? null,
    nickname: p.nickname ?? null,
    role: p.role,
    data_scope: p.data_scope,
    home_branch_id: p.home_branch_id ?? null,
    branch_ids: (p.branch_ids as string[] | null) ?? [],
    brand_ids: (p.brand_ids as string[] | null) ?? [],
    max_discount_percent: p.max_discount_percent ?? 0,
    can_open_drawer: p.can_open_drawer ?? false,
    status: p.status ?? "active",
    photo_url: p.photo_url ?? null,
  };
}

/** ปุ่ม "สลับบัญชี" + หน้าต่างเลือกวิธี (บัญชีกลาง / PIN เฉพาะเจ้าของ) */
export function AccountSwitchButton({ className, size = 17 }: { className?: string; size?: number }) {
  const { locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const { employee, logout } = useSession();
  const [open, setOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  if (!employee) return null;
  const pinAllowed = canPinSwitch(employee);
  return (
    <>
      <button data-guide="account-switch" onClick={() => setOpen(true)} className={className ?? "p-2 rounded-xl hover:bg-surface2 text-muted hover:text-ink transition-colors"}
        title={L("สลับบัญชี", "Switch account", "切换账号")} aria-label={L("สลับบัญชี", "Switch account", "切换账号")}>
        <ArrowLeftRight size={size} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} size="sm" title={L("สลับบัญชี", "Switch account", "切换账号")}>
        <div className="space-y-2.5">
          <div className="rounded-xl bg-surface2 px-3 py-2.5 text-sm">
            <p className="text-[11px] text-muted">{L("กำลังใช้งานในชื่อ", "Currently signed in as", "当前登录身份")}</p>
            <p className="font-semibold truncate">{employee.nickname ?? employee.first_name} <span className="text-[11px] font-normal text-muted">· {ROLE_LABEL[employee.role]?.[locale] ?? employee.role}</span></p>
          </div>
          <button data-guide="account-switch-sso" onClick={() => { logout(); window.location.href = "/sso/logout"; }}
            className="w-full flex items-center gap-3 rounded-xl border border-line bg-surface hover:bg-surface2 px-3.5 py-3 text-left transition-colors">
            <ShieldCheck size={18} className="text-brand shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{L("เข้าด้วยบัญชีกลาง SHD อื่น", "Use another SHD central account", "使用其他 SHD 中央账号")}</span>
              <span className="block text-[11px] text-muted">{L("ออกจากบัญชีนี้ แล้วเข้าสู่ระบบด้วยบัญชีกลางของอีกคน", "Sign out, then sign in with someone else's central account", "退出当前账号，再用他人的中央账号登录")}</span>
            </span>
            <ChevronRight size={16} className="text-muted shrink-0" />
          </button>
          {pinAllowed ? (
            <button data-guide="account-switch-pin" onClick={() => { setOpen(false); setPinOpen(true); }}
              className="w-full flex items-center gap-3 rounded-xl border border-brand/30 bg-brand/5 hover:bg-brand/10 px-3.5 py-3 text-left transition-colors">
              <KeyRound size={18} className="text-brand shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{L("เข้าด้วย PIN พนักงาน", "Sign in with staff PIN", "使用员工 PIN 登录")}</span>
                <span className="block text-[11px] text-muted">{L("เฉพาะเจ้าของกิจการ — สลับเครื่องนี้ให้พนักงานใช้ด้วย PIN ของเขา", "Owners only — hand this device to a staff member using their PIN", "仅企业主 — 用员工 PIN 将此设备切换给该员工")}</span>
              </span>
              <ChevronRight size={16} className="text-muted shrink-0" />
            </button>
          ) : null}
          <button onClick={() => { logout(); window.location.href = "/sso/logout"; }} className="w-full inline-flex items-center justify-center gap-1.5 pt-1 text-xs text-muted hover:text-danger">
            <LogOut size={13} /> {L("ออกจากระบบ", "Log out", "退出")}
          </button>
        </div>
      </Modal>
      {pinAllowed ? <PinSwitchModal open={pinOpen} onClose={() => setPinOpen(false)} /> : null}
    </>
  );
}

/** หน้าต่างใส่ PIN (ย้ายมาจากหน้า /pos) — ใส่ PIN → ระบบรู้เองว่าเป็นใคร → สลับ session เป็นคนนั้น */
export function PinSwitchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const L = (th: string, en: string, zh: string) => (locale === "th" ? th : locale === "zh" ? zh : en);
  const router = useRouter();
  const session = useSession();
  const toast = useToast();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  // PIN ตรงกับหลายคน (เช่น PIN ซ้ำกัน) → ให้เลือกชื่อ
  const [matches, setMatches] = useState<Employee[] | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      const [b, e] = await Promise.all([listBranches(), isLiveMode() ? Promise.resolve([] as Employee[]) : listEmployees()]);
      setBranches(b.filter((x) => x.branch_type !== "warehouse"));
      setEmployees(e);
    })();
  }, [open]);

  function close() { setPin(""); setMatches(null); setError(false); onClose(); }
  function wrongPin() { setError(true); setPin(""); setTimeout(() => setError(false), 1200); }

  // พิมพ์ PIN จากคีย์บอร์ดได้
  useEffect(() => {
    if (!open || matches) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key >= "0" && ev.key <= "9") { ev.preventDefault(); setPin((p) => (p.length < 6 ? p + ev.key : p)); }
      else if (ev.key === "Backspace") { ev.preventDefault(); setPin((p) => p.slice(0, -1)); }
      else if (ev.key === "Enter") { ev.preventDefault(); void submitPin(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, matches, pin]);

  async function post(body: Record<string, string>) {
    const r = await fetch("/api/auth/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.status >= 500) throw new Error("login_unavailable");
    const data = await r.json().catch(() => ({}));
    if (data?.error === "owner_only" || data?.error === "owner_session_required") {
      toast.push({ tone: "danger", title: L("สลับด้วย PIN ได้เฉพาะเจ้าของกิจการ", "Only owners can switch by PIN", "仅企业主可用 PIN 切换") });
      close();
      return null;
    }
    if (data?.error === "too_many_attempts") {
      toast.push({ tone: "danger", title: L("ใส่ PIN ผิดหลายครั้ง พักสักครู่แล้วลองใหม่", "Too many wrong PINs — wait and retry", "PIN 错误次数过多，请稍后重试") });
      return null;
    }
    if (!r.ok) { wrongPin(); return null; } // 401 invalid_credentials = PIN ผิด
    return data;
  }

  async function submitPin() {
    if (pin.length < 4 || busy) return;
    setBusy(true);
    try {
      let found: Employee[] = [];
      if (isLiveMode()) {
        const data = await post({ pin });
        if (!data) return;
        found = (data.matches ?? []).map((p: unknown) => profileToEmployee(p));
      } else {
        // โหมดสาธิต: PIN 1234 ใช้ได้กับพนักงาน active ทุกคน
        found = pin === "1234" ? employees.filter((e) => e.status === "active") : [];
      }
      if (!found.length) { wrongPin(); return; }
      if (found.length === 1) { await finish(found[0]); return; }
      setMatches(found);
    } catch {
      toast.push({ tone: "danger", title: L("เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง", "Unable to reach the server. Please retry.", "无法连接，请重试") });
    } finally {
      setBusy(false);
    }
  }

  async function finish(emp: Employee) {
    const by = session.employee;
    if (isLiveMode()) {
      try {
        const data = await post({ pin, employee_id: emp.id });
        if (!data) { setMatches(null); return; }
        emp = { ...profileToEmployee(data.employee), permission_overrides: data.authz.permission_overrides };
      } catch {
        toast.push({ tone: "danger", title: L("สลับบัญชีไม่สำเร็จ กรุณาลองอีกครั้ง", "Unable to switch account. Please retry.", "切换账号失败，请重试") });
        return;
      }
    }
    // เลือกสาขาให้อัตโนมัติเฉพาะคนที่มีสาขาเดียว — ที่เหลือเลือกในหน้า POS ก่อนขาย
    const visible = visibleBranchIds(emp, branches.map((b) => b.id));
    const bid = visible.length === 1 ? visible[0] : null;
    const terminal = bid ? await getTerminalForBranch(bid) : null;
    session.login(emp, bid, terminal?.id ?? null);
    session.setShift(bid ? (await currentShift(bid)) ?? null : null);
    try {
      await writeAudit({
        action: "login", actor_id: emp.id, branch_id: bid, ref_table: null, ref_no: null, amount: null,
        after_data: { terminal: terminal?.code ?? null, via: "pin_switch", switched_by: by?.id ?? null, switched_by_name: by ? (by.nickname ?? by.first_name) : null },
        is_offline: typeof navigator !== "undefined" ? !navigator.onLine : false,
      });
    } catch { /* ไม่บล็อกการสลับ */ }
    toast.push({ tone: "ok", title: `${L("สลับเป็น", "Switched to", "已切换为")} ${emp.nickname ?? emp.first_name}` });
    close();
    router.push("/");
  }

  return (
    <Modal open={open} onClose={close} size="sm" title={L("เข้าด้วย PIN พนักงาน", "Sign in with staff PIN", "使用员工 PIN 登录")}>
      <div className="space-y-4">
        {matches ? (
          <div>
            <p className="text-sm font-medium text-center">{L("เลือกชื่อพนักงาน", "Select the employee", "选择员工")}</p>
            <p className="text-[11px] text-muted text-center mb-3">{L("PIN นี้ตรงกับพนักงานหลายคน (ควรตั้ง PIN ไม่ให้ซ้ำกัน)", "This PIN matches several employees (PINs should be unique)", "此 PIN 匹配多名员工（建议设置不重复的 PIN）")}</p>
            <div className="grid gap-2 max-h-[46vh] overflow-y-auto pr-1">
              {matches.map((e) => (
                <button key={e.id} onClick={() => void finish(e)} className="w-full text-left rounded-xl border border-line bg-surface hover:bg-surface2 px-3.5 py-3 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-surface2 grid place-items-center text-xs font-semibold shrink-0">{(e.nickname ?? e.first_name).slice(0, 2).toUpperCase()}</div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{e.nickname ?? e.first_name}</p>
                      <p className="text-[11px] text-muted truncate">{e.employee_code} · {ROLE_LABEL[e.role]?.[locale] ?? e.role}</p>
                    </div>
                    <ChevronRight size={16} className="ml-auto text-muted shrink-0" />
                  </div>
                </button>
              ))}
            </div>
            <button onClick={() => { setMatches(null); setPin(""); }} className="mt-3 w-full text-xs text-muted hover:text-ink">← {L("ใส่ PIN ใหม่", "Enter PIN again", "重新输入 PIN")}</button>
          </div>
        ) : (
          <div className="flex flex-col">
            <p className="text-xs text-muted text-center">{L("ให้พนักงานใส่ PIN 4–6 หลักของตัวเอง เครื่องนี้จะสลับไปใช้ชื่อเขา", "Let the staff member enter their own 4–6 digit PIN; this device switches to them", "请员工输入自己的 4–6 位 PIN，此设备将切换为该员工")}</p>
            <div className={`flex justify-center gap-3 my-5 ${error ? "animate-pop" : ""}`}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span key={i} className={`w-3 h-3 rounded-full transition-colors ${error ? "bg-danger" : i < pin.length ? "bg-brand" : "bg-line"}`} />
              ))}
            </div>
            {error ? <p className="text-xs text-danger text-center -mt-3 mb-3">{t.login.wrongPin}</p> : null}
            <Numpad
              onDigit={(d) => { if (d === ".") return; setPin((p) => (p.length < 6 ? p + d : p)); }}
              onBackspace={() => setPin((p) => p.slice(0, -1))}
              onClear={() => setPin("")}
              onEnter={() => void submitPin()}
              enterLabel={t.login.enter}
              extra={<button onClick={() => setPin("")} className="h-14 rounded-xl bg-surface2 border border-line grid place-items-center text-muted"><Delete size={18} /></button>}
            />
            <Button variant="primary" className="w-full mt-3" disabled={pin.length < 4 || busy} onClick={() => void submitPin()}>
              {busy ? L("กำลังตรวจสอบ…", "Verifying…", "验证中…") : L("สลับบัญชี", "Switch account", "切换账号")}
            </Button>
            {!isLiveMode() ? <p className="text-[11px] text-muted text-center mt-3">{t.login.demoHint}</p> : null}
          </div>
        )}
      </div>
    </Modal>
  );
}
