"use client";
// =====================================================================
// ใครออนไลน์ / ใครกำลังดูหน้านี้ (แบบ Lark)
//   PresenceBeacon  — ตัวส่งสัญญาณตัวเดียวต่อหน้าจอ (หลังบ้าน: shell · หน้าร้าน: pos/layout)
//                     ส่งทุก 15 วิ + ตอนเปลี่ยนหน้า/เอกสาร · หยุดเมื่อแท็บซ่อน · ปิดแท็บ = ออก
//                     คำตอบของสัญญาณมีทั้ง "คนอื่นในหน้าเดียวกัน" (here) และรายชื่อทั้งหมด (people · เฉพาะ presence.view)
//                     → ทั้งสองวิดเจ็ตใช้คำขอเดียวกัน ไม่ยิงซ้ำ · ไม่มีบัญชี SSO (พนักงาน PIN) = หยุดเงียบ ๆ
//   OnlinePresence  — รูปซ้อนบนแถบด้านบน + รายชื่อว่าใครอยู่หน้าไหน (presence.view)
//   PagePeers       — แถบ "ใครกำลังดูหน้านี้" (ทุกคนที่เปิดหน้านั้นได้ · เห็นเฉพาะคนในหน้าเดียวกัน)
//   หน้าเดียวกัน = path + ?doc= / ?person= / … (lib/presence-key)
// =====================================================================
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Eye } from "lucide-react";
import { useSession } from "@/lib/store/session";
import { can } from "@/lib/permissions";
import { tr } from "@/lib/i18n/tr";
import { presenceKey } from "@/lib/presence-key";

type Person = { key: string; me: boolean; name: string; avatar_url: string | null; path: string; label: string | null; at: string };
export type Peer = { key: string; name: string; avatar_url: string | null; at: string };
const BEAT_MS = 15_000;

// ── ที่เก็บกลาง (ทุกวิดเจ็ตอ่านจากที่เดียว) ──────────────────────
type Snap = { key: string; here: Peer[]; people: Person[] };
let snap: Snap = { key: "", here: [], people: [] };
const subs = new Set<() => void>();
const setSnap = (p: Partial<Snap>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const EMPTY: Snap = { key: "", here: [], people: [] };
export const usePresence = () => useSyncExternalStore(subscribe, () => snap, () => EMPTY);
let blocked = false; // ไม่มี SSO / ไม่มีสิทธิ์เข้าแอป → ไม่ส่งอีกจนรีโหลด

// สีพื้นรูปย่อ (โทนนุ่มแบบ Lark) — เลือกตามชื่อให้คงที่
const TONES = ["#5B8DEF", "#9B6EE8", "#E8789B", "#3FB27F", "#F0A23B", "#34A9C8", "#7C83FD", "#D9795F"];
const tone = (s: string) => TONES[[...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
const initials = (n: string) => { const w = n.replace(/[-–—(].*$/, "").trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] ?? "?") + (w[1]?.[0] ?? "")).toUpperCase(); };

export function PresenceAvatar({ p, size = 32, ring = true, dot = true }: { p: { name: string; avatar_url: string | null; at?: string }; size?: number; ring?: boolean; dot?: boolean }) {
  const [broken, setBroken] = useState(false);
  const idle = p.at ? Date.now() - +new Date(p.at) > 45_000 : false;
  return (
    <span className={`relative inline-grid place-items-center rounded-full shrink-0 ${ring ? "ring-2 ring-surface" : ""}`} style={{ width: size, height: size, background: tone(p.name) }}>
      {p.avatar_url && !broken
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={p.avatar_url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="w-full h-full rounded-full object-cover" />
        : <span className="text-white font-semibold" style={{ fontSize: size * 0.36 }}>{initials(p.name)}</span>}
      {dot ? <span className={`absolute -bottom-0 -right-0 rounded-full ring-2 ring-surface ${idle ? "bg-warn" : "bg-ok"}`} style={{ width: Math.max(6, size * 0.3), height: Math.max(6, size * 0.3) }} /> : null}
    </span>
  );
}

export const presenceAgo = (iso: string) => { const s = Math.max(0, (Date.now() - +new Date(iso)) / 1000); return s < 45 ? tr("อยู่ตอนนี้", "Active now", "当前在线") : tr(`${Math.max(1, Math.round(s / 60))} นาทีที่แล้ว`, `${Math.max(1, Math.round(s / 60))} min ago`, `${Math.max(1, Math.round(s / 60))} 分钟前`); };

/** ตัวส่งสัญญาณ — วางครั้งเดียวต่อหน้าจอ (ห่อด้วย <Suspense> เพราะอ่าน query) */
export function PresenceBeacon({ pageLabel }: { pageLabel?: string }) {
  const { employee } = useSession();
  const pathname = usePathname();
  const search = useSearchParams()?.toString() ?? "";
  const labelRef = useRef(pageLabel);
  labelRef.current = pageLabel;
  const key = presenceKey(`${pathname}${search ? `?${search}` : ""}`);

  useEffect(() => {
    if (!employee || blocked) return;
    if (snap.key !== key) setSnap({ key, here: [] }); // หน้าใหม่ — ล้างของหน้าเดิมทันที
    let alive = true;
    const beat = async () => {
      if (blocked || document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/admin/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: window.location.pathname + window.location.search, label: labelRef.current ?? document.title }), keepalive: true, cache: "no-store" });
        if (r.status === 401 || r.status === 403) { blocked = true; setSnap({ here: [], people: [] }); return; }
        if (!r.ok || !alive) return;
        const j = await r.json();
        if (!alive) return;
        setSnap({ key, here: Array.isArray(j.here) ? j.here : [], ...(Array.isArray(j.people) ? { people: j.people } : {}) });
      } catch { /* เครือข่ายสะดุด — รอบหน้าลองใหม่ */ }
    };
    void beat();
    const id = setInterval(beat, BEAT_MS);
    const vis = () => { void beat(); };
    const leave = () => { if (!blocked) navigator.sendBeacon?.("/api/admin/presence", new Blob([JSON.stringify({ path: "/", leave: true })], { type: "application/json" })); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", leave);
    return () => { alive = false; clearInterval(id); document.removeEventListener("visibilitychange", vis); window.removeEventListener("pagehide", leave); };
  }, [employee, key]);
  return null;
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return { open, setOpen, box };
}

/** รูปซ้อนบนแถบด้านบน — ทุกคนที่ออนไลน์ + อยู่หน้าไหน (presence.view) */
export function OnlinePresence() {
  const { employee } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const allowed = !!employee && can(employee, "presence.view");
  const { people, key } = usePresence();
  const { open, setOpen, box } = usePopover();

  if (!allowed || !people.length) return null;
  const others = people.filter((p) => !p.me);
  const shown = people.slice(0, 4);
  const extra = people.length - shown.length;
  const samePage = (p: Person) => presenceKey(p.path) === (key || pathname);

  return (
    <div className="relative hidden md:block" ref={box}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        aria-label={tr(`ออนไลน์ ${people.length} คน`, `${people.length} online`, `${people.length} 人在线`)}
        className="flex items-center h-9 pl-1 pr-1.5 rounded-xl hover:bg-surface2 transition-colors">
        <span className="flex -space-x-2">
          {shown.map((p) => <span key={p.key} title={`${p.name} · ${p.label ?? p.path}`}><PresenceAvatar p={p} size={28} /></span>)}
          {extra > 0 ? <span className="w-7 h-7 rounded-full grid place-items-center bg-surface2 ring-2 ring-surface text-[10.5px] font-semibold text-muted">+{extra}</span> : null}
        </span>
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-50 w-80 rounded-2xl border border-line bg-surface shadow-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <span className="text-sm font-semibold inline-flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-ok" />{tr("ออนไลน์ตอนนี้", "Online now", "当前在线")}</span>
            <span className="text-xs text-muted tnum">{people.length} {tr("คน", "people", "人")}</span>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto py-1">
            {[...people.filter((p) => p.me), ...others].map((p) => (
              <li key={p.key}>
                <button type="button" disabled={p.me || samePage(p)} onClick={() => { setOpen(false); router.push(p.path); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-surface2 disabled:hover:bg-transparent disabled:cursor-default">
                  <PresenceAvatar p={p} size={34} ring={false} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium truncate" translate="no">{p.name}{p.me ? <span className="text-muted font-normal"> ({tr("คุณ", "you", "你")})</span> : null}</span>
                    <span className="block text-xs text-muted truncate">{p.label ?? p.path}{samePage(p) && !p.me ? ` · ${tr("หน้าเดียวกับคุณ", "same page", "同一页面")}` : ""}</span>
                  </span>
                  <span className="text-[10.5px] text-muted shrink-0">{presenceAgo(p.at)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="px-4 py-2 border-t border-line text-[10.5px] text-muted">{tr("กดชื่อเพื่อไปหน้าที่เขาเปิดอยู่", "Click a name to open their page", "点击姓名打开其所在页面")}</p>
        </div>
      ) : null}
    </div>
  );
}

/** รูปซ้อนเล็ก ๆ (ใช้ซ้ำในตาราง เช่น คอลัมน์ "กำลังเปิดอยู่" ของชีตงาน) */
export function PeerStack({ peers, max = 3, size = 22 }: { peers: Peer[]; max?: number; size?: number }) {
  if (!peers.length) return null;
  const shown = peers.slice(0, max), extra = peers.length - shown.length;
  return (
    <span className="inline-flex -space-x-1.5 align-middle" title={peers.map((p) => `${p.name} · ${presenceAgo(p.at)}`).join("\n")}>
      {shown.map((p) => <PresenceAvatar key={p.key} p={p} size={size} />)}
      {extra > 0 ? <span className="rounded-full grid place-items-center bg-surface2 ring-2 ring-surface text-[10px] font-semibold text-muted" style={{ width: size, height: size }}>+{extra}</span> : null}
    </span>
  );
}

/** แถบ "ใครกำลังดูหน้านี้" — คนอื่นที่อยู่หน้าเดียวกัน (ไม่รวมตัวเอง) · ไม่มีใคร = ไม่แสดง */
export function PagePeers({ className = "" }: { className?: string }) {
  const { here } = usePresence();
  const { open, setOpen, box } = usePopover();
  if (!here.length) return null;
  const shown = here.slice(0, 3), extra = here.length - shown.length;
  const label = tr(`${here.length} คนกำลังดูหน้านี้`, `${here.length} viewing this page`, `${here.length} 人正在查看此页`);
  return (
    <div className={`relative shrink-0 ${className}`} ref={box} data-guide="page-peers">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={label} title={label}
        className="flex items-center gap-1 h-8 px-0 sm:pl-1 sm:pr-1.5 rounded-full sm:border border-line/70 sm:bg-surface/70 hover:bg-surface2 transition-colors">
        <span className="flex -space-x-1.5">
          {shown.map((p, i) => <span key={p.key} className={i > 0 ? "hidden sm:inline-flex" : "inline-flex"}><PresenceAvatar p={p} size={22} /></span>)}
          {here.length > 1 ? <span className="sm:hidden w-[22px] h-[22px] rounded-full grid place-items-center bg-surface2 ring-2 ring-surface text-[9.5px] font-semibold text-muted">+{here.length - 1}</span> : null}
          {extra > 0 ? <span className="hidden sm:grid w-[22px] h-[22px] rounded-full place-items-center bg-surface2 ring-2 ring-surface text-[9.5px] font-semibold text-muted">+{extra}</span> : null}
        </span>
        <Eye size={13} className="text-muted hidden sm:block" />
      </button>
      {open ? (
        <div className="fixed left-3 right-3 top-16 sm:absolute sm:left-0 sm:right-auto sm:top-10 z-50 sm:w-64 rounded-2xl border border-line bg-surface shadow-xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-line text-[12.5px] font-semibold inline-flex items-center gap-1.5 w-full"><Eye size={13} className="text-brand" />{tr("กำลังดูหน้านี้อยู่", "Viewing this page", "正在查看此页")}</div>
          <ul className="max-h-[50vh] overflow-y-auto py-1">
            {here.map((p) => (
              <li key={p.key} className="flex items-center gap-2.5 px-3.5 py-2">
                <PresenceAvatar p={p} size={28} ring={false} />
                <span className="min-w-0 flex-1 text-[13px] font-medium truncate" translate="no">{p.name}</span>
                <span className="text-[10.5px] text-muted shrink-0">{presenceAgo(p.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
